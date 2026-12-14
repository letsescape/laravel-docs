<!-- # Service Container -->
# Service Container

<!--
- [Introduction](#introduction)
- [Registering services](#registering-services)
    - [Registering services in `src/app.rs`](#registering-services-in-app)
    - [Service functions](#service-functions)
    - [Depending on other services](#depending-on-other-services)
    - [Services built from their fields](#services-built-from-their-fields)
    - [Trait contracts](#trait-contracts)
    - [Replacing a service](#replacing-a-service)
- [Using services](#using-services)
    - [In handlers](#in-handlers)
    - [Anywhere else](#anywhere-else)
    - [When the application boots](#when-the-application-boots)
- [Services are shared](#services-are-shared)
    - [Changing a service's state](#changing-a-services-state)
    - [Locks and `.await`](#locks-and-await)
- [When something goes wrong](#when-something-goes-wrong)
- [Swapping services in tests](#swapping-services-in-tests)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Registering services](#registering-services)
    - [Registering services in `src/app.rs`](#registering-services-in-app)
    - [Service functions](#service-functions)
    - [Depending on other services](#depending-on-other-services)
    - [Services built from their fields](#services-built-from-their-fields)
    - [Trait contracts](#trait-contracts)
    - [Replacing a service](#replacing-a-service)
- [Using services](#using-services)
    - [In handlers](#in-handlers)
    - [Anywhere else](#anywhere-else)
    - [When the application boots](#when-the-application-boots)
- [Services are shared](#services-are-shared)
    - [Changing a service's state](#changing-a-services-state)
    - [Locks and `.await`](#locks-and-await)
- [When something goes wrong](#when-something-goes-wrong)
- [Swapping services in tests](#swapping-services-in-tests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most applications talk to something outside themselves, such as a payment provider. The client for that provider needs an API key from your configuration, and every request should share one client instead of building its own. The service container holds values like this. You register a service once, Laravel builds it the first time something needs it, and every handler that asks for it by type gets the same instance. -->
대부분의 애플리케이션은 결제 제공업체 같은 외부 대상과 통신합니다. 해당 제공업체의 클라이언트에는 설정에 있는 API 키가 필요하며, 모든 요청은 각자 클라이언트를 생성하는 대신 하나의 클라이언트를 공유해야 합니다. 서비스 컨테이너는 이러한 값을 보관합니다. 서비스를 한 번 등록하면 Laravel이 해당 서비스가 처음 필요할 때 생성하고, 타입으로 해당 서비스를 요청하는 모든 핸들러가 동일한 인스턴스를 받습니다.

<!-- A handler that takes `Inject<Stripe>` doesn't need to know where the API key comes from or how the client is built. In tests, you may [swap the service](#swapping-services-in-tests) for a fake without changing the handler. -->
`Inject<Stripe>`를 받는 핸들러는 API 키가 어디에서 오는지, 클라이언트가 어떻게 생성되는지 알 필요가 없습니다. 테스트에서는 핸들러를 변경하지 않고도 [swap the service](#swapping-services-in-tests)하여 가짜 구현으로 대체할 수 있습니다.

<!-- Laravel registers its own services, such as the database, the cache, and the mailer, and you reach them through helpers such as `laravel::mail::to(..)`. You'll use the container for the services your application adds. -->
Laravel은 데이터베이스, 캐시, 메일러 같은 자체 서비스를 등록하며, `laravel::mail::to(..)` 같은 헬퍼를 통해 이러한 서비스에 접근할 수 있습니다. 애플리케이션에서 추가하는 서비스에는 컨테이너를 사용하게 됩니다.

<a name="registering-services"></a>
<!-- ## Registering services -->
## Registering services

<a name="registering-services-in-app"></a>
<!-- ### Registering services in `src/app.rs` -->
### Registering services in `src/app.rs`

<!-- Say your application charges cards through Stripe. The client needs your Stripe key, which a [config section](configuration.md#your-own-config-sections) reads from the environment. This file defines the client and its config section: -->
애플리케이션이 Stripe를 통해 카드 결제를 처리한다고 가정해 보겠습니다. 클라이언트에는 Stripe 키가 필요하며, [config section](configuration.md#your-own-config-sections)가 환경에서 이 키를 읽습니다. 다음 파일은 클라이언트와 해당 설정 섹션을 정의합니다:

```rust
// src/services/stripe.rs
use laravel::config::Section;
use laravel::http::client;

#[derive(Clone, Section)]
pub struct StripeConfig {
    #[env("STRIPE_KEY", required)]
    pub key: String,
}

pub struct Stripe {
    key: String,
}

impl Stripe {
    pub fn new(key: &str) -> Self {
        Self { key: key.to_owned() }
    }

    pub async fn charge(&self, cents: u64) -> laravel::Result<()> {
        client::post("https://api.stripe.com/v1/payment_intents")
            .token(&self.key)
            .form([("amount", cents.to_string()), ("currency", "usd".to_owned())])
            .await?;

        Ok(())
    }
}
```

<!-- Register the service in `src/app.rs` with `with_services`. `singleton` registers an async factory that runs the first time something asks for the service: -->
`src/app.rs`에서 `with_services`로 서비스를 등록하세요. `singleton`은 서비스가 처음 요청될 때 실행되는 비동기 팩토리를 등록합니다.

```rust
// src/app.rs
use laravel::Application;
use laravel::foundation::ApplicationBuilder;

use crate::services::stripe::{Stripe, StripeConfig};

pub fn configure() -> ApplicationBuilder {
    Application::configure().with_services(|app| {
        app.singleton(async |app| {
            let key = &app.config().section::<StripeConfig>().key;

            Ok(Stripe::new(key))
        });
    })
}
```

<!-- Any handler can now take an `Inject<Stripe>`. The factory receives the container, which holds the application's final configuration, and returns a `laravel::Result`, so you may use `?`. If it fails, the code that asked gets the error, and the next request runs the factory again, so a client that couldn't connect during a brief outage recovers on its own. -->
이제 모든 핸들러가 `Inject<Stripe>`를 받을 수 있습니다. 팩토리는 애플리케이션의 최종 설정을 보관하는 컨테이너를 받아 `laravel::Result`를 반환하므로 `?`를 사용할 수 있습니다. 팩토리가 실패하면 요청한 코드가 오류를 받고, 다음 요청에서 팩토리를 다시 실행하므로 일시적인 장애 중에 연결하지 못했던 클라이언트가 스스로 복구됩니다.

<!-- To depend on another service, resolve it from the container, as in `app.resolve::<Stripe>().await?`. `instance` registers a value that's already built, such as `app.instance(Stripe::new("sk_test_..."))`, and `bind` registers a factory that builds the service anew each time something asks for it. -->
다른 서비스에 의존하려면 `app.resolve::<Stripe>().await?`처럼 컨테이너에서 해당 서비스를 가져옵니다. `instance`는 `app.instance(Stripe::new("sk_test_..."))`처럼 이미 생성된 값을 등록하고, `bind`는 서비스가 요청될 때마다 새로 생성하는 팩토리를 등록합니다.

<!-- Register the service itself, such as `Stripe`, rather than an `Arc<Stripe>`. The container already shares one instance, and `Inject<Stripe>` looks for it under `Stripe`. Keep `Arc<T>` for the fields of services that [depend on other services](#depending-on-other-services). -->
`Arc<Stripe>` 대신 `Stripe` 같은 서비스 자체를 등록하세요. 컨테이너는 이미 하나의 인스턴스를 공유하며, `Inject<Stripe>`는 `Stripe`에서 해당 인스턴스를 찾습니다. `Arc<T>`는 [depend on other services](#depending-on-other-services)하는 서비스의 필드에 사용하세요.

<a name="service-functions"></a>
<!-- ### Service functions -->
### Service functions

<!-- As your application adds services, `src/app.rs` grows with a factory for each one. A service function keeps the factory next to the service instead. Mark an async function with `#[singleton]`, and it becomes the factory of the service it returns. The function takes what the service needs as arguments, the same way a handler does: config sections as `Section<T>`, and other services as `Inject<T>`. -->
애플리케이션에 서비스를 추가할수록 `src/app.rs`에는 각 서비스의 팩터리가 늘어납니다. 서비스 함수를 사용하면 팩터리를 서비스 옆에 둘 수 있습니다. 비동기 함수에 `#[singleton]`를 지정하면 해당 함수가 자신이 반환하는 서비스의 팩터리가 됩니다. 이 함수는 핸들러와 같은 방식으로 서비스에 필요한 것을 인자로 받습니다. 설정 섹션은 `Section<T>`로, 다른 서비스는 `Inject<T>`로 받습니다.

<!-- This function in `src/services/stripe.rs` replaces the `singleton` call above: -->
`src/services/stripe.rs`에 있는 이 함수는 위의 `singleton` 호출을 대체합니다:

```rust
// src/services/stripe.rs
use laravel::container::singleton;

#[singleton]
async fn stripe(config: Section<StripeConfig>) -> laravel::Result<Stripe> {
    Ok(Stripe::new(&config.key))
}
```

<!-- Laravel finds every service function in your application, so you don't add anything to `src/app.rs`. Declare the module with `mod`, such as `pub mod services;` in `src/lib.rs`, or Rust won't compile it and Laravel won't find the function. -->
Laravel은 애플리케이션의 모든 서비스 함수를 찾으므로 `src/app.rs`에 아무것도 추가할 필요가 없습니다. `src/lib.rs`의 `pub mod services;`처럼 `mod`로 모듈을 선언하세요. 그렇지 않으면 Rust가 모듈을 컴파일하지 않으며 Laravel도 함수를 찾지 못합니다.

<a name="depending-on-other-services"></a>
<!-- ### Depending on other services -->
### Depending on other services

<!-- Services often need other services. A checkout, for example, needs Stripe to take payments. Take the other service as an `Inject<T>` argument and keep it in an `Arc<T>` field. `.into()` converts one to the other: -->
서비스에는 다른 서비스가 필요한 경우가 많습니다. 예를 들어 체크아웃에는 결제를 받기 위해 Stripe가 필요합니다. 다른 서비스를 `Inject<T>` 인자로 받아 `Arc<T>` 필드에 저장하세요. `.into()`가 전자를 후자로 변환합니다:

```rust
// src/services/checkout.rs
use std::sync::Arc;

use laravel::container::{Inject, singleton};

use crate::services::stripe::Stripe;

pub struct Checkout {
    stripe: Arc<Stripe>,
}

impl Checkout {
    pub async fn pay(&self, cents: u64) -> laravel::Result<()> {
        self.stripe.charge(cents).await
    }
}

#[singleton]
async fn checkout(stripe: Inject<Stripe>) -> laravel::Result<Checkout> {
    Ok(Checkout { stripe: stripe.into() })
}
```

<!-- `Checkout` shares the same `Stripe` as every handler that takes `Inject<Stripe>`. A dependency registered as a [trait contract](#trait-contracts) works the same way, in an `Arc<dyn Billing>` field. -->
`Checkout`는 `Inject<Stripe>`를 받는 모든 핸들러와 동일한 `Stripe`를 공유합니다. [trait contract](#trait-contracts)으로 등록된 의존성도 `Arc<dyn Billing>` 필드에서 같은 방식으로 동작합니다.

<!-- Sometimes a factory doesn't know which services it needs until it runs, such as when only some configurations turn on a fraud check. Take a `Container` argument as well, and call `container.resolve::<T>().await?` for each service you need. It returns the service as an `Arc<T>`, ready to keep in a field, and a service that's never resolved is never built. -->
일부 설정에서만 사기 검사를 활성화하는 경우처럼, 팩터리가 실행되기 전까지 어떤 서비스가 필요한지 알 수 없는 경우도 있습니다. `Container` 인자도 함께 받고, 필요한 각 서비스에 대해 `container.resolve::<T>().await?`를 호출하세요. 이 호출은 필드에 바로 저장할 수 있도록 서비스를 `Arc<T>`로 반환하며, 한 번도 확인(resolve)하지 않은 서비스는 생성되지 않습니다.

<a name="services-built-from-their-fields"></a>
<!-- ### Services built from their fields -->
### Services built from their fields

<!-- When a service only holds other services and config, you may skip the function. Derive `Service`, and the container builds the struct from its fields. It resolves each `Arc<T>` field as a service and reads each `Section<T>` field from your configuration: -->
서비스가 다른 서비스와 설정만 보유한다면 함수를 생략해도 됩니다. `Service`를 derive하면 컨테이너가 필드를 바탕으로 구조체를 생성합니다. 각 `Arc<T>` 필드를 서비스로 확인(resolve)하고 각 `Section<T>` 필드를 설정에서 읽습니다:

```rust
// src/services/checkout.rs
use std::sync::Arc;
use std::sync::atomic::AtomicU64;

use laravel::container::Service;

use crate::services::stripe::Stripe;

#[derive(Service)]
pub struct Checkout {
    stripe: Arc<Stripe>,
    #[service(default)]
    orders: AtomicU64,
}
```

<!-- A field marked `#[service(default)]` starts from its type's `Default`, which suits state the service [changes as it's used](#changing-a-services-state), such as this order count. Laravel finds derived services the same way it finds service functions. -->
`#[service(default)]`로 표시된 필드는 해당 타입의 `Default`로 초기화되므로, 이 주문 수처럼 서비스가 [changes as it's used](#changing-a-services-state) 상태에 적합합니다. Laravel은 서비스 함수를 찾는 것과 같은 방식으로 파생 서비스를 찾습니다.

<!-- Services are singletons by default: the container builds one and shares it. To build a fresh service each time something asks for it, such as a report that collects its own rows, add `#[service(transient)]` to the struct. A transient service is built in the request that asks for it, so it may read the request's [context](context.md) and URL. A singleton serves every request, so its factory runs in a context of its own and can't see any one request. -->
서비스는 기본적으로 싱글턴입니다. 컨테이너가 하나를 생성하고 공유합니다. 자체적으로 행을 수집하는 보고서처럼 요청될 때마다 새 서비스를 생성하려면 구조체에 `#[service(transient)]`를 추가하세요. 트랜지언트 서비스는 해당 서비스를 요청하는 요청 안에서 생성되므로, 그 요청의 [context](context.md) 및 URL을 읽을 수 있습니다. 싱글턴은 모든 요청을 처리하므로, 팩토리는 자체 컨텍스트에서 실행되며 개별 요청을 볼 수 없습니다.

<a name="trait-contracts"></a>
<!-- ### Trait contracts -->
### Trait contracts

<!-- When you'd like code to use a service without naming its implementation, register the service under a trait contract. Code that uses it asks for `Inject<dyn Billing>`, so moving from Stripe to Paddle changes one registration and no handlers. -->
코드에서 구현체를 명시하지 않고 서비스를 사용하려면 트레이트 계약으로 서비스를 등록하세요. 이를 사용하는 코드는 `Inject<dyn Billing>`를 요청하므로, Stripe에서 Paddle로 전환할 때 등록 하나만 변경하면 되고 핸들러는 변경할 필요가 없습니다.

<!-- Rust can't call `async fn` trait methods through `dyn Trait`, so add the `async-trait` crate to your `Cargo.toml` and put `#[async_trait]` on the trait and on each implementation: -->
Rust는 `dyn Trait`를 통해 `async fn` 트레이트 메서드를 호출할 수 없으므로, `Cargo.toml`에 `async-trait` 크레이트를 추가하고 트레이트와 각 구현에 `#[async_trait]`를 붙이세요.

```toml
[dependencies]
async-trait = "0.1"
```

<!-- Define the trait, and implement it for `Stripe`: -->
트레이트를 정의하고 `Stripe`에 대해 구현하세요:

```rust
// src/services/billing.rs
use async_trait::async_trait;

use crate::services::stripe::Stripe;

#[async_trait]
pub trait Billing: Send + Sync {
    async fn charge(&self, cents: u64) -> laravel::Result<()>;
}

#[async_trait]
impl Billing for Stripe {
    async fn charge(&self, cents: u64) -> laravel::Result<()> {
        Stripe::charge(self, cents).await
    }
}
```

<!-- Then name the contract with `as` on Stripe's service function. `Inject<Stripe>` and `Inject<dyn Billing>` now share the same instance: -->
그런 다음 Stripe의 서비스 함수에 `as`로 계약을 지정하세요. 이제 `Inject<Stripe>`와 `Inject<dyn Billing>`는 같은 인스턴스를 공유합니다:

```rust
// src/services/stripe.rs
use laravel::config::Section;
use laravel::container::singleton;

use crate::services::billing::Billing;

#[singleton(as = dyn Billing)]
async fn stripe(config: Section<StripeConfig>) -> laravel::Result<Stripe> {
    Ok(Stripe::new(&config.key))
}
```

<!-- A derived service takes the same option, as `#[service(as = dyn Billing)]`. In `src/app.rs`, use `singleton_as` or `instance_as` with a value cast to `Arc<dyn Billing>`. Registering `Stripe` alone doesn't register the contract, because the container never binds a struct's traits on its own. -->
파생 서비스도 `#[service(as = dyn Billing)]` 형식으로 같은 옵션을 받습니다. `src/app.rs`에서는 `Arc<dyn Billing>`로 캐스팅한 값과 함께 `singleton_as` 또는 `instance_as`를 사용하세요. 컨테이너는 구조체의 트레이트를 자체적으로 바인딩하지 않으므로, `Stripe`만 등록하면 계약은 등록되지 않습니다.

<a name="replacing-a-service"></a>
<!-- ### Replacing a service -->
### Replacing a service

<!-- Registering the same type again replaces the earlier registration. Packages register their services first, then Laravel registers your service functions and derived services, and then your `with_services` callbacks run. So when a package registers a service, such as a `Stripe` client from a billing package, your application can replace it with its own: -->
같은 타입을 다시 등록하면 이전 등록을 대체합니다. 패키지가 먼저 서비스를 등록하고, 그다음 Laravel이 여러분의 서비스 함수와 파생 서비스를 등록한 뒤, `with_services` 콜백이 실행됩니다. 따라서 패키지가 결제 패키지의 `Stripe` 클라이언트 같은 서비스를 등록하면, 애플리케이션에서 자체 서비스로 대체할 수 있습니다:

```rust
// src/app.rs
Application::configure().with_services(|app| {
    app.instance(Stripe::new("sk_test_..."));
})
```

<!-- Give each type one service function or derived service. If two register the same type, the application doesn't start, and the startup error lists each conflict. -->
각 타입에는 서비스 함수나 파생된 서비스를 하나만 지정하세요. 두 개가 같은 타입을 등록하면 애플리케이션이 시작되지 않으며, 시작 오류에 각 충돌이 나열됩니다.

<a name="using-services"></a>
<!-- ## Using services -->
## Using services

<a name="in-handlers"></a>
<!-- ### In handlers -->
### In handlers

<!-- Handlers take an `Inject<T>` argument, which dereferences to the service: -->
핸들러는 `Inject<T>` 인자를 받으며, 이 인자를 역참조하면 서비스에 접근할 수 있습니다:

```rust
use laravel::prelude::*;

use crate::services::stripe::Stripe;

pub async fn store(stripe: Inject<Stripe>) -> laravel::Result<Redirect> {
    stripe.charge(2_000).await?;

    Ok(Redirect::back())
}
```

<!-- [Middleware functions](middleware.md#middleware-arguments), [jobs](queues.md), [listeners](events.md), and [console commands](console.md) take services as `Inject<T>` arguments the same way. -->
[Middleware functions](middleware.md#middleware-arguments), [jobs](queues.md), [listeners](events.md), [console commands](console.md)도 같은 방식으로 `Inject<T>` 인수를 받아 서비스를 사용합니다.

<a name="anywhere-else"></a>
<!-- ### Anywhere else -->
### Anywhere else

<!-- Code without handler arguments, such as a scheduled task or the closure given to [`once`](context.md#memoizing-with-once), can call `laravel::resolve`. Resolving may build the service, so `.await` it: -->
예약된 작업이나 [`once`](context.md#memoizing-with-once)에 전달된 클로저처럼 핸들러 인자가 없는 코드에서는 `laravel::resolve`을 호출할 수 있습니다. 서비스를 확인하는 과정에서 서비스가 생성될 수 있으므로 `.await`하세요:

```rust
use crate::services::stripe::Stripe;

pub async fn charge_monthly_fee() -> laravel::Result<()> {
    let stripe = laravel::resolve::<Stripe>().await?;

    stripe.charge(1_000).await
}
```

<!-- `laravel::resolve` works anywhere your application runs: in requests, commands, jobs, boot hooks, and [`Application::scope`](context.md#working-outside-a-request). -->
`laravel::resolve`은 요청, 명령, 작업, 부팅 훅, [`Application::scope`](context.md#working-outside-a-request) 등 애플리케이션이 실행되는 모든 곳에서 작동합니다.

<a name="when-the-application-boots"></a>
<!-- ### When the application boots -->
### When the application boots

<!-- Laravel builds each service the first time something uses it, not when the application boots. If a factory fails, such as when its server is down, the first request that needs the service fails. To build a service at boot instead, resolve it in a `booted` callback in `src/app.rs`. The callback runs once, after every package's provider boots, and an error from it stops the application from booting: -->
Laravel은 애플리케이션이 부팅될 때가 아니라 각 서비스가 처음 사용될 때 해당 서비스를 생성합니다. 서버가 다운된 경우처럼 팩터리가 실패하면 해당 서비스를 필요로 하는 첫 번째 요청이 실패합니다. 대신 부팅 시 서비스를 생성하려면 `src/app.rs`의 `booted` 콜백에서 서비스를 확인하세요. 이 콜백은 모든 패키지의 프로바이더가 부팅된 후 한 번 실행되며, 콜백에서 오류가 발생하면 애플리케이션 부팅이 중단됩니다:

```rust
// src/app.rs
use laravel::Application;

use crate::services::stripe::Stripe;

Application::configure().booted(async |app| {
    app.resolve::<Stripe>().await?;

    Ok(())
})
```

<a name="services-are-shared"></a>
<!-- ## Services are shared -->
## Services are shared

<!-- A singleton is shared by every request, and requests run on many threads at once. `Inject<T>` gives you a shared reference, so you can read a service's fields but not assign them. Pass the current user and other per-request values to a service's methods instead of storing them in its fields. -->
싱글턴은 모든 요청이 공유하며, 요청은 여러 스레드에서 동시에 실행됩니다. `Inject<T>`은 공유 참조를 제공하므로 서비스의 필드를 읽을 수는 있지만 값을 할당할 수는 없습니다. 현재 사용자와 그 밖의 요청별 값은 서비스의 필드에 저장하는 대신 서비스의 메서드에 전달하세요.

<a name="changing-a-services-state"></a>
<!-- ### Changing a service's state -->
### Changing a service's state

<!-- When a service needs state that changes, give it fields you can change through a shared reference. Use an atomic for a number, and put anything else behind a `Mutex`: -->
서비스에 변경되는 상태가 필요하면 공유 참조를 통해 변경할 수 있는 필드를 사용하세요. 숫자에는 원자적 타입을 사용하고, 그 밖의 값은 `Mutex`으로 감싸세요:

```rust
// src/services/visits.rs
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};

use laravel::container::Service;

#[derive(Service)]
pub struct Visits {
    #[service(default)]
    count: AtomicU64,
    #[service(default)]
    pub recent: Mutex<Vec<String>>,
}

impl Visits {
    pub fn record(&self, path: &str) {
        self.count.fetch_add(1, Ordering::Relaxed);

        self.recent.lock().unwrap().push(path.to_owned());
    }
}
```

<!-- `record` takes `&self`, not `&mut self`, so any request can call it. Database pools and HTTP clients already handle concurrent use, so services that hold them need nothing extra. -->
`record`는 `&mut self`가 아니라 `&self`를 받으므로 어떤 요청에서든 호출할 수 있습니다. 데이터베이스 풀과 HTTP 클라이언트는 이미 동시 사용을 처리하므로 이를 보유한 서비스에는 추가 조치가 필요하지 않습니다.

<a name="locks-and-await"></a>
<!-- ### Locks and `.await` -->
### Locks and `.await`

<!-- Release a `Mutex` lock before you `.await`. A handler that holds the standard library's lock across an `.await` doesn't compile, and the error points at the route that registers it: "this function can't handle requests". If you see that error, add [`#[laravel::routing::debug_handler]`](handlers.md#when-a-function-cant-handle-requests) to the handler, and the compiler names the lock and the `.await` it's held across. To fix it, move the lock into a block of its own: -->
`.await`하기 전에 `Mutex` 잠금을 해제하세요. `.await` 동안 표준 라이브러리의 잠금을 유지하는 핸들러는 컴파일되지 않으며, 오류는 해당 핸들러를 등록하는 라우트를 가리킵니다: "this function can't handle requests". 이 오류가 표시되면 핸들러에 [`#[laravel::routing::debug_handler]`](handlers.md#when-a-function-cant-handle-requests)를 추가하세요. 그러면 컴파일러가 잠금과 해당 잠금이 유지되는 `.await`를 알려줍니다. 이 문제를 해결하려면 잠금을 별도의 블록으로 옮기세요:

```rust
use laravel::http::client;
use laravel::prelude::*;

use crate::services::visits::Visits;

pub async fn show(visits: Inject<Visits>, request: Request) -> laravel::Result<Redirect> {
    {
        let mut recent = visits.recent.lock().unwrap();
        recent.push(request.path().to_owned());
    } // The lock is released here, before anything is awaited.

    client::post("https://analytics.example.com/visits")
        .json(json!({ "path": request.path() }))
        .await?;

    Ok(Redirect::back())
}
```

<!-- If you need to `.await` while you hold the lock, use an async lock such as `tokio::sync::Mutex` instead. -->
잠금을 유지한 상태에서 `.await`해야 한다면 대신 `tokio::sync::Mutex` 같은 비동기 잠금을 사용하세요.

<a name="when-something-goes-wrong"></a>
<!-- ## When something goes wrong -->
## When something goes wrong

<!-- When the container can't build a service, its error says why: -->
컨테이너가 서비스를 생성할 수 없으면 오류에 그 이유가 표시됩니다:

<!--
- **A service is missing.** "there's no `Database` service, which `Orders` needs: register it with a `#[singleton]` function, `app.singleton(..)` or `app.instance(..)`". Check that the module holding the service is declared in `src/lib.rs`.
- **Services depend on each other in a cycle.** "`A` depends on itself: A → B → A".
- **A factory fails or panics.** The error names the service, and keeps the factory's own error and [status](errors.md#errors-with-their-own-status).
-->
- **서비스가 없습니다.** "there's no `Database` service, which `Orders` needs: register it with a `#[singleton]` function, `app.singleton(..)` or `app.instance(..)`". 서비스가 있는 모듈이 `src/lib.rs`에 선언되어 있는지 확인하세요.
- **서비스 간에 순환 의존성이 있습니다.** "`A` depends on itself: A → B → A".
- **팩토리가 실패하거나 패닉을 일으킵니다.** 오류에는 서비스 이름이 표시되며, 팩토리 자체의 오류와 [status](errors.md#errors-with-their-own-status)가 유지됩니다.

<!-- For an `Inject<T>` argument, the request responds with a server error, and Laravel [reports](errors.md#reporting-errors) the error. `laravel::resolve` returns the error, and a boot hook that fails stops the application from booting. -->
`Inject<T>` 인수의 경우 요청에 서버 오류로 응답하고, Laravel은 해당 오류를 [reports](errors.md#reporting-errors)합니다. `laravel::resolve`는 오류를 반환하며, 부팅 훅이 실패하면 애플리케이션이 부팅되지 않습니다.

<a name="swapping-services-in-tests"></a>
<!-- ## Swapping services in tests -->
## Swapping services in tests

<!-- In a test, you'll often want a fake in place of a real service, such as a billing service that records charges instead of making them. `swap` registers a fake in place of the application's service and returns a handle for your assertions. For a [trait contract](#trait-contracts), keep your own handle to the fake and swap it in with `swap_as`. [Swapping services](testing.md#swapping-services) shows both. -->
테스트에서는 실제로 요금을 청구하는 대신 청구 내역을 기록하는 결제 서비스처럼, 실제 서비스 대신 가짜 구현을 사용하고 싶을 때가 많습니다. `swap`는 애플리케이션의 서비스 대신 가짜 구현을 등록하고 검증에 사용할 핸들을 반환합니다. [trait contract](#trait-contracts)의 경우 가짜 구현의 핸들을 직접 보관하고 `swap_as`로 교체하세요. [Swapping services](testing.md#swapping-services)에서 두 가지 방법을 모두 보여줍니다.

<!-- Everything that resolves the service from then on receives the fake, so swap a service before the requests that use it. -->
그 이후에 해당 서비스를 조회하는 모든 곳에서 가짜 구현을 받게 되므로, 서비스를 사용하는 요청이 실행되기 전에 서비스를 교체하세요.
