<!-- # Service Providers -->
# Service Providers

<!--
- [Introduction](#introduction)
- [Writing service providers](#writing-service-providers)
    - [The config method](#the-config-method)
    - [The register method](#the-register-method)
    - [The boot method](#the-boot-method)
- [Registering providers](#registering-providers)
- [Your application doesn't need one](#your-application-doesnt-need-one)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Writing service providers](#writing-service-providers)
    - [The config method](#the-config-method)
    - [The register method](#the-register-method)
    - [The boot method](#the-boot-method)
- [Registering providers](#registering-providers)
- [Your application doesn't need one](#your-application-doesnt-need-one)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When you install a package, such as a Stripe billing integration or an admin panel, it needs a way to add its configuration, services, routes, and views to your application. A service provider does that. A package ships one provider, and your application installs everything the package offers by adding that provider in `src/app.rs`. -->
Stripe 결제 연동이나 관리자 패널 같은 패키지를 설치하면, 패키지의 설정, 서비스, 라우트, 뷰를 애플리케이션에 추가할 방법이 필요합니다. 서비스 프로바이더가 이 역할을 합니다. 패키지는 프로바이더 하나를 제공하며, 애플리케이션은 `src/app.rs`에 해당 프로바이더를 추가하여 패키지가 제공하는 모든 것을 설치합니다.

<!-- If you're building an application, you don't need a provider of your own, because `src/app.rs` has a builder callback for everything a provider can do. You'll write providers when you build a [package](packages.md), or when you'd like to keep one area of a large application, such as billing, in one place. -->
애플리케이션을 개발하는 경우에는 별도의 프로바이더가 필요하지 않습니다. `src/app.rs`에 프로바이더가 할 수 있는 모든 작업을 위한 빌더 콜백이 있기 때문입니다. [package](packages.md)를 만들거나, 결제처럼 규모가 큰 애플리케이션의 한 영역을 한곳에 모아 두고 싶을 때 프로바이더를 작성하게 됩니다.

<a name="writing-service-providers"></a>
<!-- ## Writing service providers -->
## Writing service providers

<!-- A service provider is a type that implements the `ServiceProvider` trait. The trait has three methods, `config`, `register`, and `boot`, and each has a default, so you implement only the ones you need. When the application is created, every provider's `config` runs, then every provider's `register`. When the application boots, every provider's `boot` runs. -->
서비스 프로바이더는 `ServiceProvider` 트레이트를 구현하는 타입입니다. 이 트레이트에는 `config`, `register`, `boot`의 세 가지 메서드가 있으며, 각각 기본 구현이 있으므로 필요한 메서드만 구현하면 됩니다. 애플리케이션이 생성되면 모든 프로바이더의 `config`가 실행되고, 그다음 모든 프로바이더의 `register`가 실행됩니다. 애플리케이션이 부팅되면 모든 프로바이더의 `boot`가 실행됩니다.

<!-- This provider, from a billing package, reads the package's config section, registers the package's services and listeners, and adds a webhook route when the config turns webhooks on: -->
결제 패키지의 이 프로바이더는 패키지의 설정 섹션을 읽고, 패키지의 서비스와 리스너를 등록하며, 설정에서 웹훅을 활성화하면 웹훅 라우트를 추가합니다:

```rust
use laravel::config::{Config, Env, Section};
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;
use laravel::prelude::*;

#[derive(Clone, Section)]
pub struct BillingConfig {
    #[env("STRIPE_KEY", required)]
    pub key: String,

    #[env("STRIPE_WEBHOOKS", default = true)]
    pub webhooks: bool,
}

pub struct BillingServiceProvider;

impl ServiceProvider for BillingServiceProvider {
    fn config(&self, config: &mut Config, env: &Env) {
        config.discover(env!("CARGO_CRATE_NAME"), env);
    }

    fn register(&self, app: &mut Registrar) {
        app.discover(env!("CARGO_CRATE_NAME"));

        if app.config().section::<BillingConfig>().webhooks {
            app.routing().api(|route| {
                route.post("/stripe/webhook", webhook);
            });
        }
    }
}

async fn webhook() -> StatusCode {
    StatusCode::OK
}
```

<a name="the-config-method"></a>
<!-- ### The config method -->
### The config method

<!-- The `config` method sets the defaults of the provider's config sections, usually from environment variables. A package that [derives its sections](configuration.md#your-own-config-sections) sets them all with `config.discover(env!("CARGO_CRATE_NAME"), env)`, as above. Your application's config files run after every provider's `config`, so they can change any value a package sets. -->
`config` 메서드는 일반적으로 환경 변수에서 값을 가져와 프로바이더의 설정 섹션에 기본값을 설정합니다. [derives its sections](configuration.md#your-own-config-sections)하는 패키지는 위와 같이 `config.discover(env!("CARGO_CRATE_NAME"), env)`로 모든 기본값을 설정합니다. 애플리케이션의 설정 파일은 모든 프로바이더의 `config`가 실행된 후에 실행되므로, 패키지가 설정한 어떤 값이든 변경할 수 있습니다.

<a name="the-register-method"></a>
<!-- ### The register method -->
### The register method

<!-- The `register` method declares the package's [services](container.md) and adds its routes, middleware, views, and everything else the package brings. The configuration is final by the time `register` runs, so you may read `app.config()` to decide what to register, as the webhook route above does. -->
`register` 메서드는 패키지의 [services](container.md)를 선언하고 라우트, 미들웨어, 뷰를 비롯해 패키지가 제공하는 모든 것을 추가합니다. `register`가 실행될 때는 설정이 확정되어 있으므로, 위의 웹훅 라우트처럼 `app.config()`를 읽어 무엇을 등록할지 결정할 수 있습니다.

<!-- `app.discover(env!("CARGO_CRATE_NAME"))` registers the package's [service functions](container.md#service-functions), derived services, `#[listener]` functions, commands, and scheduled tasks, the same way Laravel discovers your application's. You may also register services one at a time with [`instance` and `singleton`](container.md#registering-services-in-app). -->
`app.discover(env!("CARGO_CRATE_NAME"))`는 Laravel이 애플리케이션의 항목을 자동으로 탐색하는 것과 같은 방식으로 패키지의 [service functions](container.md#service-functions), 파생 서비스, `#[listener]` 함수, 명령어, 예약된 작업을 등록합니다. [`instance` and `singleton`](container.md#registering-services-in-app)를 사용해 서비스를 하나씩 등록할 수도 있습니다.

<!-- The `Registrar` can't resolve services, because Laravel hasn't built any yet. It builds each service the first time something uses it. When one of your services needs another, resolve the other one in the service's factory. -->
`Registrar`는 서비스를 해결할 수 없습니다. Laravel이 아직 어떤 서비스도 생성하지 않았기 때문입니다. 각 서비스는 처음 사용될 때 생성됩니다. 서비스에 다른 서비스가 필요하면 해당 서비스의 팩토리에서 다른 서비스를 해결하세요.

<a name="routes-commands-and-the-rest"></a>
<!-- #### Routes, commands, and the rest -->
#### Routes, commands, and the rest

<!-- The `Registrar` has a builder for each part of the application. Each builder works like the matching callback in `src/app.rs`, and the linked guide shows how to use it: -->
`Registrar`에는 애플리케이션의 각 부분을 위한 빌더가 있습니다. 각 빌더는 `src/app.rs`의 해당 콜백처럼 작동하며, 링크된 가이드에서 사용 방법을 설명합니다:

<!--
| Builder | Registers |
| --- | --- |
| `routing()` | [Routes](routing.md) in the `web` or `api` group, or in neither with `routes`, and embedded [assets](packages.md#assets) |
| `middleware()` | Global [middleware](middleware.md), or middleware for the `web` and `api` groups |
| `views()` | [View](views.md) namespaces, engines, and shared data |
| `events()` | [Event listeners](events.md) |
| `commands()` | [Console commands](console.md#writing-commands) |
| `schedule()` | [Scheduled tasks](scheduling.md) |
| `ticks()` | [Ticks](tasks.md#ticks), which repeat while the server runs |
| `exceptions()` | How the package's errors are [reported and rendered](errors.md#customizing-the-error-handler) |
| `logging()` | [`tracing` layers](logging.md#sending-logs-elsewhere), such as one for an error tracker |
| `head()` | Tags for the page's [`<head>`](head.md) |
| `sessions()`, `cache()`, `mail()`, `queue()`, `features()` | Drivers, such as a [session store](session.md#session-stores-of-your-own) or a [cache store](cache.md#custom-drivers) |
| `migrations()` | The package's [migrations](migrations.md) |
-->
| 빌더 | 등록 대상 |
| --- | --- |
| `routing()` | `web` 또는 `api` 그룹에 속하거나 `routes`를 사용해 어느 그룹에도 속하지 않는 [Routes](routing.md) 및 임베디드 [assets](packages.md#assets) |
| `middleware()` | 전역 [middleware](middleware.md) 또는 `web` 및 `api` 그룹의 미들웨어 |
| `views()` | [View](views.md) 네임스페이스, 엔진 및 공유 데이터 |
| `events()` | [Event listeners](events.md) |
| `commands()` | [Console commands](console.md#writing-commands) |
| `schedule()` | [Scheduled tasks](scheduling.md) |
| `ticks()` | 서버가 실행되는 동안 반복되는 [Ticks](tasks.md#ticks) |
| `exceptions()` | 패키지의 오류가 [reported and rendered](errors.md#customizing-the-error-handler)되는 방식 |
| `logging()` | 오류 추적기용 [`tracing` layers](logging.md#sending-logs-elsewhere) 등 |
| `head()` | 페이지의 [`<head>`](head.md)에 사용할 태그 |
| `sessions()`, `cache()`, `mail()`, `queue()`, `features()` | [session store](session.md#session-stores-of-your-own) 또는 [cache store](cache.md#custom-drivers) 등의 드라이버 |
| `migrations()` | 패키지의 [migrations](migrations.md) |

<!-- For example, a billing package may sync invoices from Stripe every morning and render its own views. `discover` already registers the `billing:sync-invoices` command, so `register` only schedules it and adds the views: -->
예를 들어, 결제 패키지는 매일 아침 Stripe에서 청구서를 동기화하고 자체 뷰를 렌더링할 수 있습니다. `discover`가 이미 `billing:sync-invoices` 명령어를 등록하므로, `register`에서는 해당 명령어의 실행 일정을 설정하고 뷰를 추가하기만 하면 됩니다:

```rust
use laravel::console::command;
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

/// Sync the latest invoices from Stripe.
#[command("billing:sync-invoices")]
pub async fn sync_invoices() -> laravel::Result<()> {
    // Fetch the invoices...

    Ok(())
}

pub struct BillingServiceProvider;

impl ServiceProvider for BillingServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.discover(env!("CARGO_CRATE_NAME"));

        app.schedule().command("billing:sync-invoices").daily_at("08:00");
        app.views().namespace("billing", laravel::embed!("resources/views"));
    }
}
```

<!-- `laravel::embed!` compiles the package's views into the binary, so a deployed application doesn't need the package's source files. Embed assets the same way. -->
`laravel::embed!`는 패키지의 뷰를 바이너리에 포함하여 컴파일하므로, 배포된 애플리케이션에는 패키지의 소스 파일이 필요하지 않습니다. 에셋도 같은 방식으로 임베드하세요.

<a name="the-boot-method"></a>
<!-- ### The boot method -->
### The boot method

<!-- Some packages can't run with a bad setting, and it's better to find out when the application starts than on the first request. The async `boot` method runs once, after every provider has registered and before the application serves its first request or runs a command. It receives the `Container`, so it may resolve services and check them. If `boot` returns an error, the application doesn't start: -->
일부 패키지는 설정이 잘못되면 실행할 수 없으며, 첫 요청을 처리할 때보다 애플리케이션이 시작될 때 이를 발견하는 편이 낫습니다. 비동기 `boot` 메서드는 모든 프로바이더가 등록을 마친 후, 애플리케이션이 첫 요청을 처리하거나 명령어를 실행하기 전에 한 번 실행됩니다. 이 메서드는 `Container`를 전달받으므로 서비스를 확인하고 해당 서비스의 인스턴스를 가져올 수 있습니다. `boot`가 오류를 반환하면 애플리케이션은 시작되지 않습니다:

```rust
use laravel::container::Container;
use laravel::foundation::ServiceProvider;

pub struct BillingServiceProvider;

impl ServiceProvider for BillingServiceProvider {
    async fn boot(&self, app: &Container) -> laravel::Result<()> {
        let config = app.config().section::<BillingConfig>();

        if !config.key.starts_with("sk_") {
            laravel::abort!(500, "STRIPE_KEY must be a secret key, which starts with `sk_`");
        }

        Ok(())
    }
}
```

<!-- Use `boot` only for checks like this one. Routes, views, and everything else a package adds belong in `register`. Services are shared once they're built, so set a service up in its factory instead of changing it in `boot`. -->
`boot`는 이와 같은 검사에만 사용하세요. 라우트, 뷰를 비롯해 패키지가 추가하는 모든 것은 `register`에 두어야 합니다. 서비스는 생성된 후 공유되므로, `boot`에서 서비스를 변경하는 대신 팩토리에서 설정하세요.

<a name="registering-providers"></a>
<!-- ## Registering providers -->
## Registering providers

<!-- Register providers in `src/app.rs` with `with_providers`: -->
`src/app.rs`에서 `with_providers`를 사용하여 프로바이더를 등록하세요:

```rust
use laravel::Application;
use laravel::foundation::ApplicationBuilder;

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_providers(|providers| {
            providers.add(example_package::InspireServiceProvider);
            providers.add(crate::billing::BillingServiceProvider);
        })
}
```

<!-- Providers run in the order you add them. When two providers register the same service, the later one wins, so add packages first and your own providers after them. Your application's callbacks in `src/app.rs` run after every provider, wherever `with_providers` appears in the builder, so your application can change or replace anything a package registers. -->
프로바이더는 추가한 순서대로 실행됩니다. 두 프로바이더가 같은 서비스를 등록하면 나중에 등록한 것이 우선하므로, 패키지를 먼저 추가하고 자체 프로바이더를 그 뒤에 추가하세요. `src/app.rs`에 있는 애플리케이션의 콜백은 빌더에서 `with_providers`가 어디에 있든 모든 프로바이더가 실행된 후에 실행되므로, 애플리케이션은 패키지가 등록한 무엇이든 변경하거나 교체할 수 있습니다.

<a name="your-application-doesnt-need-one"></a>
<!-- ## Your application doesn't need one -->
## Your application doesn't need one

<!-- Providers are for packages. Your application registers its own services, routes, and boot code in `src/app.rs`, where each provider method and `Registrar` builder has a matching callback on the application builder: -->
프로바이더는 패키지를 위한 것입니다. 애플리케이션은 자체 서비스, 라우트, 부트 코드를 `src/app.rs`에 등록하며, 각 프로바이더 메서드와 `Registrar` 빌더에 대응하는 콜백이 애플리케이션 빌더에 있습니다:

<!--
| Provider | In `src/app.rs` |
| --- | --- |
| `config` | `with_config` |
| `register` | `with_services` |
| `boot` | `booted` |
| `app.routing()` | `with_routing` |
| `app.middleware()` | `with_middleware` |
| `app.views()` | `with_views` |
| `app.events()` | `with_events` |
| `app.commands()` | `with_commands` |
| `app.schedule()` | `with_schedule` |
| `app.ticks()` | `with_ticks` |
| `app.exceptions()` | `with_exceptions` |
| `app.logging()` | `with_logging` |
| `app.head()` | `with_head` |
| `app.migrations()` | `with_migrations` |
-->
| 프로바이더 | `src/app.rs`에서 |
| --- | --- |
| `config` | `with_config` |
| `register` | `with_services` |
| `boot` | `booted` |
| `app.routing()` | `with_routing` |
| `app.middleware()` | `with_middleware` |
| `app.views()` | `with_views` |
| `app.events()` | `with_events` |
| `app.commands()` | `with_commands` |
| `app.schedule()` | `with_schedule` |
| `app.ticks()` | `with_ticks` |
| `app.exceptions()` | `with_exceptions` |
| `app.logging()` | `with_logging` |
| `app.head()` | `with_head` |
| `app.migrations()` | `with_migrations` |

<!-- Drivers for sessions, the cache, mail, queues, and feature flags have no callback of their own. Register them in `with_services`, such as with `app.cache().extend(..)`. Providers can't register [authentication guards](authentication.md#registering-a-guard). Only your application registers them, with `with_auth`. -->
세션, 캐시, 메일, 큐, 기능 플래그용 드라이버에는 자체 콜백이 없습니다. `app.cache().extend(..)` 등을 사용하여 `with_services`에서 등록하세요. 프로바이더는 [authentication guards](authentication.md#registering-a-guard)을 등록할 수 없습니다. 애플리케이션에서만 `with_auth`을 사용하여 등록할 수 있습니다.

<!-- When `src/app.rs` grows large, you may move one area of your application into a provider of its own, such as a `BillingServiceProvider` in `src/billing.rs`. Call the matching `Registrar` builders in its `register` method, read `app.config()` where the callbacks took a config argument, and add the provider with `with_providers`. -->
`src/app.rs`의 규모가 커지면 애플리케이션의 한 영역을 `src/billing.rs`의 `BillingServiceProvider`과 같은 별도의 프로바이더로 옮길 수 있습니다. 해당 프로바이더의 `register` 메서드에서 이에 대응하는 `Registrar` 빌더를 호출하고, 콜백이 config 인수를 받던 곳에서는 `app.config()`을 읽고, `with_providers`을 사용하여 프로바이더를 추가하세요.

<!-- [Package development](packages.md) builds a complete provider, with configuration, services, routes, middleware, embedded views, and tests. -->
[Package development](packages.md)에서는 설정, 서비스, 라우트, 미들웨어, 내장 뷰, 테스트를 갖춘 완전한 프로바이더를 만듭니다.
