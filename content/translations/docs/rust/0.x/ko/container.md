<!-- # Service Container -->
# Service Container

- [Introduction](#introduction)
- [Registering services](#registering-services)
    - [Registering services in `src/app.rs`](#registering-services-in-app)
    - [Building a fresh service each time](#building-a-fresh-service-each-time)
    - [Depending on other services](#depending-on-other-services)
    - [Trait contracts](#trait-contracts)
    - [Replacing a service](#replacing-a-service)
    - [Registering services with attributes](#service-functions)
- [Using services](#using-services)
    - [In handlers](#in-handlers)
    - [Anywhere else](#anywhere-else)
    - [When the application boots](#when-the-application-boots)
- [Singletons and shared state](#services-are-shared)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most applications have values they build once and use everywhere: a client for your payment provider, a calculator that knows your tax rates, or a cache of settings loaded from the database. Building one in every handler is wasteful, and passing it through every function is tedious. The service container holds values like these. You register a service once, Laravel builds it the first time something needs it, and every handler that asks for it by type gets the same instance. -->
대부분의 애플리케이션에는 한 번 만들고 여러 곳에서 사용하는 값이 있습니다. 결제 프로바이더 클라이언트, 세율을 아는 계산기, 데이터베이스에서 불러온 설정 캐시 등이 그 예입니다. 핸들러마다 만들면 낭비가 되고, 모든 함수를 거쳐 전달하기도 번거롭습니다. 서비스 컨테이너는 이런 값을 보관합니다. 서비스를 한 번 등록하면 Laravel은 처음 필요할 때 생성하고, 타입으로 요청하는 모든 핸들러에 같은 인스턴스를 제공합니다.

<!-- Many Rust frameworks keep shared values in a single application state struct, such as Axum's `State`, which every handler receives whole. Laravel registers each service on its own instead. A handler asks for just the services it uses, such as `Inject<Stripe>`, and a service that nothing asks for is never built. -->
많은 Rust 프레임워크는 Axum의 `State`처럼 하나의 애플리케이션 상태 구조체에 공유 값을 넣고 모든 핸들러가 이를 통째로 받게 합니다. Laravel에서는 각 서비스를 개별적으로 등록합니다. 핸들러는 `Inject<Stripe>`처럼 사용하는 서비스만 요청하며, 요청하지 않는 서비스는 생성하지 않습니다.

<!-- A handler that takes `Inject<Stripe>` doesn't need to know where the API key comes from or how the client is built. And in tests, you may [swap the service](testing.md#swapping-services) for a fake without changing the handler. -->
`Inject<Stripe>`를 받는 핸들러는 API 키의 출처나 클라이언트 생성 방법을 알 필요가 없습니다. 테스트에서는 핸들러를 변경하지 않고 [swap the service](testing.md#swapping-services)를 통해 서비스를 가짜 구현으로 바꿀 수 있습니다.

<!-- Laravel registers its own services, such as the database, the cache, and the mailer, and you reach them through helpers such as `laravel::mail::to(..)`. You'll use the container for the services your application adds. -->
Laravel은 데이터베이스, 캐시, 메일러 같은 자체 서비스를 등록하며, `laravel::mail::to(..)` 같은 헬퍼로 접근합니다. 컨테이너는 애플리케이션에서 추가하는 서비스에 사용합니다.

<!-- Reserve the container for types that hold configuration, external clients, shared state, or a [trait contract](#trait-contracts) you want to swap in tests. Stateless domain logic, such as placing an order or building an export, doesn't need an empty struct registered as a singleton. Write plain `pub async fn` functions in a module such as `src/orders.rs` instead, and call your models, helpers such as `laravel::mail::to(..)`, or [`laravel::resolve`](#anywhere-else) directly from them. -->
컨테이너는 설정, 외부 클라이언트, 공유 상태 또는 테스트에서 교체할 [trait contract](#trait-contracts)를 보관하는 타입에 사용하세요. 주문 처리나 내보내기 생성처럼 상태가 없는 도메인 로직에는 빈 구조체를 싱글턴으로 등록할 필요가 없습니다. `src/orders.rs` 같은 모듈에 일반 `pub async fn` 함수를 작성하고, 그 안에서 모델, `laravel::mail::to(..)` 같은 헬퍼 또는 [`laravel::resolve`](#anywhere-else)를 직접 호출하세요.

<a name="registering-services"></a>
<!-- ## Registering services -->
## Registering services

<!-- Say your application charges cards through Stripe. The client needs your Stripe key, which a [configuration section](configuration.md#your-own-config-sections) reads from the environment. This file defines the client and its configuration section: -->
애플리케이션이 Stripe로 카드 결제를 처리한다고 가정해 보겠습니다. 클라이언트에는 Stripe 키가 필요하며, [configuration section](configuration.md#your-own-config-sections)이 환경에서 이를 읽습니다. 다음 파일은 클라이언트와 해당 설정 섹션을 정의합니다.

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

<a name="registering-services-in-app"></a>
<!-- ### Registering services in `src/app.rs` -->
### Registering services in `src/app.rs`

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

<!-- Any handler can now take an `Inject<Stripe>`. The factory receives the container, so it may read your configuration with `app.config()`. It returns a `laravel::Result`, so you may use `?`. If it fails, the code that asked gets the error, and the next request tries again. -->
이제 모든 핸들러가 `Inject<Stripe>`를 받을 수 있습니다. 팩토리는 컨테이너를 받으므로 `app.config()`로 설정을 읽을 수 있습니다. `laravel::Result`를 반환하므로 `?`도 사용할 수 있습니다. 실패하면 요청한 코드에 오류가 전달되고 다음 요청에서 다시 시도합니다.

<!-- When a service needs nothing from your configuration or other services, you may build it yourself and register the finished value with `instance`. This `Pricing` calculator only needs your tax rate: -->
서비스가 설정이나 다른 서비스를 필요로 하지 않으면 직접 생성하고 완성된 값을 `instance`로 등록할 수 있습니다. 다음 `Pricing` 계산기는 세율만 필요합니다.

```rust
// src/app.rs
use crate::services::pricing::Pricing;

app.instance(Pricing::new(0.07));
```

<!-- Handlers then take `Inject<Pricing>`, the same as for a service built by a factory. To build a new service every time something asks for it, use `bind`, as [Building a fresh service each time](#building-a-fresh-service-each-time) describes. -->
핸들러는 팩토리로 만든 서비스와 동일하게 `Inject<Pricing>`을 받습니다. 요청할 때마다 새 서비스를 만들려면 [Building a fresh service each time](#building-a-fresh-service-each-time)에서 설명하는 `bind`를 사용하세요.

> [!NOTE]
> `Arc<Stripe>` 대신 `Stripe`처럼 서비스 자체를 등록하세요. 컨테이너가 이미 하나의 인스턴스를 공유하고, `Inject<Stripe>`는 `Stripe`로 등록된 서비스를 찾습니다. `Arc<T>`는 [depend on other services](#depending-on-other-services)처럼 다른 서비스에 의존하는 서비스의 필드에 사용하세요.

<a name="building-a-fresh-service-each-time"></a>
<!-- ### Building a fresh service each time -->
### Building a fresh service each time

<!-- `singleton` builds one service and shares it with every request, which suits a payment client or anything else that works the same for every request. When a service needs something from the current request, such as the tenant or the logged-in user, register it with `bind` instead. Its factory runs every time something asks for the service, inside the request that asks, so it may read that request's [context values](context.md#adding-to-the-context). This `TenantReports` service is built for the tenant the current request belongs to: -->
`singleton`은 서비스 하나를 생성해 모든 요청과 공유하므로 결제 클라이언트나 요청마다 동일하게 동작하는 서비스에 적합합니다. 테넌트나 로그인한 사용자처럼 현재 요청의 값이 필요한 서비스는 `bind`로 등록하세요. 서비스를 요청할 때마다 요청한 컨텍스트 안에서 팩토리가 실행되므로 해당 요청의 [context values](context.md#adding-to-the-context)를 읽을 수 있습니다. 다음 `TenantReports` 서비스는 현재 요청에 속하는 테넌트용으로 생성됩니다.

```rust
// src/app.rs
use laravel::context;

use crate::services::reports::TenantReports;

app.bind(async |_app| {
    let tenant: Option<String> = context::get("tenant");

    Ok(TenantReports::new(tenant))
});
```

<!-- For a [trait contract](#trait-contracts), use `bind_as`. To register a fresh-each-time service next to its code instead of in `src/app.rs`, use the [`#[bind]` attribute](#service-functions). -->
[trait contract](#trait-contracts)에는 `bind_as`를 사용하세요. 매번 새로 생성하는 서비스를 `src/app.rs` 대신 서비스 코드 옆에서 등록하려면 [`#[bind]` attribute](#service-functions)를 사용합니다.

<a name="depending-on-other-services"></a>
<!-- ### Depending on other services -->
### Depending on other services

<!-- Services often need other services. A checkout, for example, needs Stripe to take payments. Keep the other service in an `Arc<T>` field: -->
서비스에는 다른 서비스가 필요한 경우가 많습니다. 예를 들어 결제 처리는 Stripe가 필요합니다. 다른 서비스는 `Arc<T>` 필드에 보관하세요.

```rust
// src/services/checkout.rs
use std::sync::Arc;

use crate::services::stripe::Stripe;

pub struct Checkout {
    stripe: Arc<Stripe>,
}

impl Checkout {
    pub fn new(stripe: Arc<Stripe>) -> Self {
        Self { stripe }
    }

    pub async fn pay(&self, cents: u64) -> laravel::Result<()> {
        self.stripe.charge(cents).await
    }
}
```

<!-- In the factory, resolve the other service from the container. `resolve` returns it as an `Arc<T>`, ready to keep in a field: -->
팩토리에서 컨테이너에서 다른 서비스를 조회하세요. `resolve`는 필드에 바로 보관할 수 있는 `Arc<T>`를 반환합니다.

```rust
// src/app.rs
app.singleton(async |app| {
    let stripe = app.resolve::<Stripe>().await?;

    Ok(Checkout::new(stripe))
});
```

<!-- `Checkout` shares the same `Stripe` as every handler that takes `Inject<Stripe>`. -->
`Checkout`은 `Inject<Stripe>`를 받는 모든 핸들러와 같은 `Stripe`를 공유합니다.

<a name="trait-contracts"></a>
<!-- ### Trait contracts -->
### Trait contracts

<!-- Sometimes you'd like code to use a service without naming its implementation. Say your application looks up addresses through a geocoder. It uses Mapbox today, but you might move to Google Maps later. Register the geocoder under a trait contract, and your handlers ask for `Inject<dyn Geocoder>`. Switching to Google Maps then changes one registration and no handlers. -->
구현 이름을 지정하지 않고 서비스를 사용하게 하고 싶을 때가 있습니다. 애플리케이션이 지오코더로 주소를 조회한다고 가정해 보겠습니다. 지금은 Mapbox를 사용하지만 나중에 Google Maps로 바꿀 수 있습니다. 트레이트 컨트랙트으로 지오코더를 등록하고 핸들러에서 `Inject<dyn Geocoder>`를 요청하게 하세요. 그러면 Google Maps로 전환할 때 등록 한 곳만 바꾸면 되고 핸들러는 수정할 필요가 없습니다.

<!-- Rust can't call `async fn` trait methods through `dyn Trait`, so add the `async-trait` crate to your `Cargo.toml` and put `#[async_trait]` on the trait and on each implementation: -->
Rust는 `dyn Trait`를 통해 `async fn` 트레이트 메서드를 호출할 수 없으므로, `Cargo.toml`에 `async-trait` 크레이트를 추가하고 트레이트와 각 구현에 `#[async_trait]`를 붙이세요.

```toml
[dependencies]
async-trait = "0.1"
```

<!-- Define the contract: -->
컨트랙트를 정의하세요.

```rust
// src/services/geocoder.rs
use async_trait::async_trait;

pub struct Coordinates {
    pub latitude: f64,
    pub longitude: f64,
}

#[async_trait]
pub trait Geocoder: Send + Sync {
    async fn locate(&self, address: &str) -> laravel::Result<Coordinates>;
}
```

<!-- Then implement it for Mapbox: -->
그다음 Mapbox용으로 구현하세요.

```rust
// src/services/mapbox.rs
use async_trait::async_trait;
use laravel::config::Section;

use crate::services::geocoder::{Coordinates, Geocoder};

#[derive(Clone, Section)]
pub struct MapboxConfig {
    #[env("MAPBOX_TOKEN", required)]
    pub token: String,
}

pub struct Mapbox {
    token: String,
}

impl Mapbox {
    pub fn new(token: &str) -> Self {
        Self { token: token.to_owned() }
    }
}

#[async_trait]
impl Geocoder for Mapbox {
    async fn locate(&self, address: &str) -> laravel::Result<Coordinates> {
        // Fetch the address's coordinates from Mapbox's API...
    }
}
```

<!-- Register it with `singleton_as`, whose factory returns the service as an `Arc<dyn Geocoder>`: -->
팩토리가 서비스를 `Arc<dyn Geocoder>`로 반환하는 `singleton_as`로 등록하세요.

```rust
// src/app.rs
use std::sync::Arc;

use crate::services::geocoder::Geocoder;
use crate::services::mapbox::{Mapbox, MapboxConfig};

app.singleton_as(async |app| {
    let token = &app.config().section::<MapboxConfig>().token;

    Ok(Arc::new(Mapbox::new(token)) as Arc<dyn Geocoder>)
});
```

<!-- Now your handlers can ask for the contract instead of Mapbox itself. This one looks up an address without knowing which service answers: -->
이제 핸들러는 Mapbox 자체 대신 컨트랙트를 요청할 수 있습니다. 다음 핸들러는 어느 서비스가 응답하는지 몰라도 주소를 조회합니다.

```rust
use laravel::prelude::*;

use crate::services::geocoder::Geocoder;

pub async fn show(geocoder: Inject<dyn Geocoder>) -> laravel::Result<String> {
    let place = geocoder.locate("1600 Pennsylvania Ave NW, Washington, DC").await?;

    Ok(format!("{}, {}", place.latitude, place.longitude))
}
```

<!-- To move to Google Maps, implement `Geocoder` for a `GoogleMaps` service and change the registration. The handlers stay as they are. If you also register `Mapbox` itself, register the contract separately: the container never binds a struct's traits on its own. For a value you've already built, use `instance_as`. -->
Google Maps로 바꾸려면 `GoogleMaps` 서비스에 `Geocoder`를 구현하고 등록을 변경하세요. 핸들러는 그대로 사용할 수 있습니다. `Mapbox` 자체도 등록하는 경우 컨트랙트는 별도로 등록해야 합니다. 컨테이너가 구조체의 트레이트를 자동으로 바인딩하지는 않습니다. 이미 만든 값은 `instance_as`를 사용하세요.

<!-- Contracts make your tests simpler too. In a test, you may swap in a fake geocoder that returns fixed coordinates, so your tests never call Mapbox, and Mapbox needs no test-only code of its own. The testing guide's [swapping services](testing.md#swapping-services) section shows how, with `swap_as`. -->
컨트랙트는 테스트도 단순하게 만듭니다. 테스트에서는 고정 좌표를 반환하는 가짜 지오코더로 바꿀 수 있으므로 Mapbox를 호출하지 않으며, Mapbox에 테스트 전용 코드도 필요하지 않습니다. 테스트 가이드의 [swapping services](testing.md#swapping-services)에서 `swap_as`를 사용하는 방법을 설명합니다.

<a name="replacing-a-service"></a>
<!-- ### Replacing a service -->
### Replacing a service

<!-- Registering the same type again replaces the earlier registration. Your application's services register after every package's, so you may replace a package's service, such as a `Stripe` client from a billing package, with your own: -->
같은 타입을 다시 등록하면 이전 등록을 교체합니다. 애플리케이션의 서비스는 모든 패키지 다음에 등록되므로, 결제 패키지의 `Stripe` 클라이언트 같은 패키지 서비스를 직접 구현한 서비스로 교체할 수 있습니다.

```rust
// src/app.rs
Application::configure().with_services(|app| {
    app.instance(Stripe::new("sk_test_..."));
})
```

<a name="service-functions"></a>
<!-- ### Registering services with attributes -->
### Registering services with attributes

<!-- Each service you register in `src/app.rs` adds another factory to that file, so it can get long. The `#[singleton]` and `#[bind]` attributes let you register a service next to its code instead. Mark an async function with `#[singleton]`, and it becomes the factory for the service it returns. The function takes what the service needs as arguments, the same way a handler does: configuration sections as `Section<T>`, and other services as `Inject<T>`. -->
`src/app.rs`에 서비스를 등록할 때마다 팩토리가 추가되어 파일이 길어질 수 있습니다. `#[singleton]`과 `#[bind]` 속성을 사용하면 서비스 코드 옆에서 등록할 수 있습니다. 비동기 함수에 `#[singleton]`을 붙이면 반환하는 서비스의 팩토리가 됩니다. 함수는 핸들러와 마찬가지로 필요한 값을 인수로 받습니다. 설정 섹션은 `Section<T>`, 다른 서비스는 `Inject<T>`로 받습니다.

<!-- This function registers the same `Stripe` service, from `src/services/stripe.rs`: -->
다음 함수는 `src/services/stripe.rs`에서 같은 `Stripe` 서비스를 등록합니다.

```rust
// src/services/stripe.rs
use laravel::container::singleton;

#[singleton]
async fn stripe(config: Section<StripeConfig>) -> laravel::Result<Stripe> {
    Ok(Stripe::new(&config.key))
}
```

<!-- To [build a fresh service each time](#building-a-fresh-service-each-time) something asks for it, use `#[bind]` instead: -->
요청할 때마다 [build a fresh service each time](#building-a-fresh-service-each-time) 방식으로 새 서비스를 생성하려면 `#[bind]`를 사용하세요.

```rust
// src/services/reports.rs
use laravel::container::bind;

#[bind]
async fn tenant_reports() -> laravel::Result<TenantReports> {
    Ok(TenantReports::new(laravel::context::get("tenant")))
}
```

<!-- Laravel finds these services on its own, so you don't register them in `src/app.rs`. They may live in any module, as long as the module is declared, such as with `pub mod services;` in `src/lib.rs`. Rust only compiles declared modules, so Laravel never sees a service in a file you haven't declared. -->
Laravel이 이 서비스를 자동으로 찾으므로 `src/app.rs`에 등록할 필요가 없습니다. `src/lib.rs`의 `pub mod services;`처럼 모듈이 선언되어 있다면 어디에든 둘 수 있습니다. Rust는 선언된 모듈만 컴파일하므로, 선언하지 않은 파일에 있는 서비스는 Laravel이 찾을 수 없습니다.

<!-- To register the service under a [trait contract](#trait-contracts) too, name the contract with `as`. This function registers the Mapbox geocoder from that section, in place of its `singleton_as` call in `src/app.rs`: -->
[trait contract](#trait-contracts)로도 등록하려면 `as`로 컨트랙트 이름을 지정하세요. 다음 함수는 앞서 설명한 Mapbox 지오코더를 등록하며, `src/app.rs`의 `singleton_as` 호출을 대신합니다.

```rust
// src/services/mapbox.rs
use laravel::container::singleton;

#[singleton(as = dyn Geocoder)]
async fn mapbox(config: Section<MapboxConfig>) -> laravel::Result<Mapbox> {
    Ok(Mapbox::new(&config.token))
}
```

<!-- Handlers that take `Inject<dyn Geocoder>` and handlers that take `Inject<Mapbox>` now share the same instance. -->
이제 `Inject<dyn Geocoder>`를 받는 핸들러와 `Inject<Mapbox>`를 받는 핸들러가 같은 인스턴스를 공유합니다.

<a name="using-services"></a>
<!-- ## Using services -->
## Using services

<a name="in-handlers"></a>
<!-- ### In handlers -->
### In handlers

<!-- Handlers take an `Inject<T>` argument, which dereferences to the service: -->
핸들러는 서비스로 역참조되는 `Inject<T>` 인수를 받습니다.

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

<!-- `laravel::resolve` works anywhere your application runs: in requests, commands, jobs, boot hooks, and tests. -->
`laravel::resolve`는 요청, 명령어, 잡, 부팅 훅, 테스트 등 애플리케이션이 실행되는 모든 곳에서 작동합니다.

<a name="when-the-application-boots"></a>
<!-- ### When the application boots -->
### When the application boots

<!-- Laravel builds each service the first time something uses it, not when the application boots. If a factory fails, such as when its server is down, the first request that needs the service fails. To build a service at boot instead, resolve it in a `booted` callback in `src/app.rs`. The callback runs once, after every package's provider boots, and an error from it stops the application from booting: -->
Laravel은 애플리케이션 부팅 시점이 아니라 서비스가 처음 사용될 때 생성합니다. 서버 중단 등으로 팩토리가 실패하면 해당 서비스가 필요한 첫 요청이 실패합니다. 부팅할 때 서비스를 생성하려면 `src/app.rs`의 `booted` 콜백에서 조회하세요. 콜백은 모든 패키지 프로바이더의 부팅 후 한 번 실행되고, 오류가 발생하면 애플리케이션 부팅이 중단됩니다.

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
<!-- ## Singletons and shared state -->
## Singletons and shared state

<!-- A singleton serves every request for as long as your application runs, and `Inject<T>` gives each request a shared reference to it, as an `Arc` would. So a service's fields hold what every request shares, never anything about one request. Pass the current user and other per-request values to its methods instead: -->
싱글턴은 애플리케이션 실행 동안 모든 요청을 처리하며, `Inject<T>`는 `Arc`처럼 각 요청에 공유 참조를 제공합니다. 따라서 서비스 필드에는 모든 요청이 공유하는 값만 보관하고 개별 요청의 정보를 넣지 마세요. 현재 사용자와 요청별 값은 메서드에 전달합니다.

```rust
// src/services/checkout.rs
use std::sync::Arc;
use std::sync::atomic::{AtomicU64, Ordering};

use crate::models::User;
use crate::services::stripe::Stripe;

pub struct Checkout {
    stripe: Arc<Stripe>,
    orders: AtomicU64,
}

impl Checkout {
    pub fn new(stripe: Arc<Stripe>) -> Self {
        Self { stripe, orders: AtomicU64::new(0) }
    }

    pub async fn pay(&self, user: &User, cents: u64) -> laravel::Result<()> {
        self.stripe.charge(cents).await?;
        self.orders.fetch_add(1, Ordering::Relaxed);

        tracing::info!(user.id = user.id, cents, "Checkout complete");

        Ok(())
    }
}
```

<!-- The handler passes in the logged-in user, so two customers checking out at the same moment never see each other's details: -->
핸들러가 로그인한 사용자를 전달하므로 두 고객이 동시에 결제하더라도 서로의 정보를 볼 일이 없습니다.

```rust
use laravel::prelude::*;

use crate::models::User;
use crate::services::checkout::Checkout;

pub async fn store(
    user: Authenticated<User>,
    checkout: Inject<Checkout>,
) -> laravel::Result<Redirect> {
    checkout.pay(&user, 2_000).await?;

    Ok(Redirect::back())
}
```

<!-- `orders` counts every order the service takes, across all requests. `pay` only has `&self`, so the count is an `AtomicU64`, which it can update through a shared reference. For other data a service changes as it runs, use a `Mutex`, as you would for any value shared between threads. -->
`orders`는 모든 요청에 걸쳐 서비스가 처리한 주문 수를 셉니다. `pay`는 `&self`만 받으므로 카운터는 공유 참조를 통해 갱신할 수 있는 `AtomicU64`입니다. 실행 중 변경하는 다른 데이터에는 스레드 사이에서 공유하는 값과 마찬가지로 `Mutex`를 사용하세요.

> [!NOTE]
> 표준 `Mutex` 잠금을 가진 채 `.await`를 넘기는 핸들러는 컴파일되지 않으며, 라우트에 "this function can't handle requests" 오류가 표시됩니다. 핸들러에 [`#[laravel::routing::debug_handler]`](handlers.md#when-a-function-cant-handle-requests)를 추가하면 컴파일러가 잠금 이름을 알려 줍니다. `.await` 전에 잠금을 해제하거나, 유지해야 한다면 `tokio::sync::Mutex`를 사용하세요.
