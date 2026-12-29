<!-- # Package Development -->
# Package Development

- [Introduction](#introduction)
- [Creating a package](#creating-a-package)
- [Service providers](#service-providers)
    - [What a provider can add](#what-a-provider-can-add)
    - [Registering additional providers](#registering-additional-providers)
    - [Custom registrar builders](#custom-registrar-builders)
- [Installing a package](#installing-a-package)
    - [Adding the crate](#adding-the-crate)
    - [Enabling package features](#enabling-package-features)
    - [Registering the provider](#registering-the-provider)
- [Configuration](#configuration)
- [Services](#services)
- [Routes](#routes)
- [Middleware](#middleware)
- [Views](#views)
- [Assets](#assets)
    - [Building assets with Vite](#building-assets-with-vite)
- [Migrations](#migrations)
- [Commands and scheduled tasks](#commands)
- [Errors](#errors)
- [Logging](#logging)
- [Checks at boot](#checks-at-boot)
- [Testing packages](#testing-packages)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Packages are the primary way to extend Laravel with reusable functionality, from a payment provider client to a full admin panel with its own routes, views, and database tables. -->
패키지는 결제 제공업체 클라이언트부터 자체 라우트, 뷰, 데이터베이스 테이블을 갖춘 완전한 관리 패널까지, 재사용 가능한 기능으로 Laravel을 확장하는 주요 방법입니다.

<!-- General-purpose Rust crates like `reqwest` and `chrono` work in any application by adding them to `Cargo.toml`. Laravel packages go further: they are standard Rust library crates that depend on `laravel-rust` and integrate with an application through a [service provider](#service-providers), adding configuration, services, routes, views, assets, and migrations. -->
`reqwest` 및 `chrono` 같은 범용 Rust 크레이트는 `Cargo.toml`에 추가하면 어떤 애플리케이션에서든 사용할 수 있습니다. Laravel 패키지는 여기서 더 나아갑니다. `laravel-rust`에 의존하는 표준 Rust 라이브러리 크레이트로, [service provider](#service-providers)를 통해 애플리케이션과 통합되어 설정, 서비스, 라우트, 뷰, 에셋, 마이그레이션을 추가합니다.

<!-- To illustrate each piece, we'll build `example-package`, a package that serves inspiring quotes with its own configuration, service, routes, middleware, views, and stylesheet. -->
각 구성 요소를 설명하기 위해 자체 설정, 서비스, 라우트, 미들웨어, 뷰, 스타일시트를 갖추고 영감을 주는 명언을 제공하는 패키지인 `example-package`를 만들어 보겠습니다.

<a name="creating-a-package"></a>
<!-- ## Creating a package -->
## Creating a package

<!-- Create a library crate with `cargo new --lib`, then add `laravel-rust` with default features disabled: -->
`cargo new --lib`로 라이브러리 크레이트를 만든 뒤 기본 기능을 비활성화하여 `laravel-rust`를 추가합니다.

```shell
cargo add laravel-rust --no-default-features
```

<!-- Because Cargo unifies enabled features across the dependency graph, keeping default features enabled in a package would force Inertia and MiniJinja onto every application that installs it. Enable `inertia` only if your package uses `laravel::inertia`, `minijinja` only if it calls the MiniJinja engine directly, and `database` if it ships [migrations](#migrations): -->
Cargo는 의존성 그래프 전체에서 활성화된 기능을 합치므로 패키지의 기본 기능을 켜 두면 설치하는 모든 애플리케이션에 Inertia와 MiniJinja를 강제합니다. `laravel::inertia`를 사용할 때만 `inertia`를, MiniJinja 엔진을 직접 호출할 때만 `minijinja`를, [migrations](#migrations)를 포함할 때 `database`를 활성화하세요.

```shell
cargo add laravel-rust --no-default-features --features database
```

<!-- Let the application choose its [database driver](database.md#drivers). To run your package's tests with SQLite, enable the driver as a development dependency: -->
애플리케이션에서 사용할 [database driver](database.md#drivers)를 선택하도록 합니다. SQLite로 패키지 테스트를 실행하려면 드라이버를 개발 의존성으로 활성화합니다:

```shell
cargo add --dev laravel-rust --no-default-features --features database-sqlite
```

<a name="service-providers"></a>
<!-- ## Service providers -->
## Service providers

<!-- A service provider is a struct that implements `ServiceProvider` and acts as the entry point for everything your package registers: -->
서비스 프로바이더는 `ServiceProvider`를 구현하는 구조체로, 패키지가 등록하는 모든 항목의 진입점 역할을 합니다:

```rust
use laravel::config::{Config, Env};
use laravel::container::{Container, Registrar};
use laravel::foundation::{Providers, ServiceProvider};

pub struct InspireServiceProvider;

impl ServiceProvider for InspireServiceProvider {
    fn providers(&self, providers: &mut Providers) {
        // Register additional providers bundled with your package...
    }

    fn config(&self, config: &mut Config, env: &Env) {
        // Register your package's default configuration...
    }

    fn register(&self, app: &mut Registrar) {
        // Register services, routes, views, commands, and more...
    }

    async fn boot(&self, app: &Container) -> laravel::Result<()> {
        // Validate configuration or run startup checks...

        Ok(())
    }
}
```

<!-- All four methods are optional. Laravel invokes them in order: -->
네 메서드는 모두 선택 사항입니다. Laravel은 다음 순서로 메서드를 호출합니다:

<!--
1. **`providers`** registers [additional service providers](#registering-additional-providers) that your package brings along. Laravel runs each added provider's `config`, `register`, and `boot` methods right after its parent's.
2. **`config`** runs on every provider to register default [configuration](#configuration). Application configuration runs afterward so application settings override package defaults.
3. **`register`** runs on every provider to bind services, routes, views, commands, and other hooks. Configuration is final at this stage, so you can inspect `app.config()` to decide what to register.
4. **`boot`** runs once during application startup, before serving requests or running commands. Use it to resolve services and perform [startup checks](#checks-at-boot).
-->
1. **`providers`는** 패키지에 포함된 [additional service providers](#registering-additional-providers)를 등록합니다. Laravel은 추가된 각 프로바이더의 `config`, `register`, `boot` 메서드를 부모 프로바이더의 해당 메서드 직후에 실행합니다.
2. **`config`는** 모든 프로바이더에서 실행되어 기본 [configuration](#configuration)을 등록합니다. 이후 애플리케이션 설정이 실행되므로 애플리케이션 설정이 패키지 기본값보다 우선합니다.
3. **`register`는** 모든 프로바이더에서 실행되어 서비스, 라우트, 뷰, 명령어 및 기타 훅을 바인딩합니다. 이 단계에서는 설정이 확정되므로 `app.config()`를 확인하여 등록할 항목을 결정할 수 있습니다.
4. **`boot`는** 애플리케이션 시작 중에 요청을 처리하거나 명령어를 실행하기 전에 한 번 실행됩니다. 이를 사용해 서비스를 해결하고 [startup checks](#checks-at-boot)를 수행합니다.

<!-- `register` cannot resolve services directly because services are constructed lazily on first use. When one service depends on another, resolve the dependency inside the service's factory, or in `boot`, which runs after every provider has finished registering. -->
서비스는 처음 사용될 때 지연 생성되므로 `register`는 서비스를 직접 해결할 수 없습니다. 한 서비스가 다른 서비스에 의존하는 경우 해당 서비스의 팩토리 내부나 모든 프로바이더의 등록이 끝난 후 실행되는 `boot`에서 의존성을 해결합니다.

<a name="what-a-provider-can-add"></a>
<!-- ### What a provider can add -->
### What a provider can add

<!-- Inside `register`, `Registrar` exposes builders corresponding to the callbacks in an application's `src/app.rs`: -->
`register` 안에서 `Registrar`는 애플리케이션의 `src/app.rs` 콜백에 대응하는 빌더를 제공합니다.

<!--
| Builder | Registers | Counterpart in `src/app.rs` |
| --- | --- | --- |
| `routing()` | [Routes](#routes) and embedded [assets](#assets) | `with_routing` |
| `middleware()` | Global, `web`, and `api` [middleware](#middleware) | `with_middleware` |
| `views()` | [View](#views) namespaces, engines, and shared data | `with_views` |
| `events()` | [Event listeners](events.md) | `with_events` |
| `commands()` | [Console commands](#commands) | `with_commands` |
| `schedule()` | [Scheduled tasks](#commands) | `with_schedule` |
| `ticks()` | [Ticks](tasks.md#ticks) that repeat in the server and queue workers | `with_ticks` |
| `errors()` | Custom [error](#errors) statuses and renderers | `with_errors` |
| `logging()` | Custom [`tracing` layers](#logging) | `with_logging` |
| `head()` | Default [`<head>` tags](head.md) | `with_head` |
| `migrations()` | Package [migrations](#migrations) | `with_migrations` |
| `sessions()`, `cache()`, `storage()`, `mail()`, `queue()`, `features()` | Custom drivers, like a [session store](session.md#session-stores-of-your-own), [cache store](cache.md#custom-drivers), or [storage driver](filesystem.md#custom-drivers) | `with_services` |
-->
| 빌더 | 등록 대상 | `src/app.rs`의 대응 항목 |
| --- | --- | --- |
| `routing()` | [Routes](#routes) 및 내장 [assets](#assets) | `with_routing` |
| `middleware()` | 전역, `web` 및 `api` [middleware](#middleware) | `with_middleware` |
| `views()` | [View](#views) 네임스페이스, 엔진 및 공유 데이터 | `with_views` |
| `events()` | [Event listeners](events.md) | `with_events` |
| `commands()` | [Console commands](#commands) | `with_commands` |
| `schedule()` | [Scheduled tasks](#commands) | `with_schedule` |
| `ticks()` | 서버와 큐 워커에서 반복되는 [Ticks](tasks.md#ticks) | `with_ticks` |
| `errors()` | 커스텀 [error](#errors) 상태 및 렌더러 | `with_errors` |
| `logging()` | 커스텀 [`tracing` layers](#logging) | `with_logging` |
| `head()` | 기본 [`<head>` tags](head.md) | `with_head` |
| `migrations()` | 패키지 [migrations](#migrations) | `with_migrations` |
| `sessions()`, `cache()`, `storage()`, `mail()`, `queue()`, `features()` | [session store](session.md#session-stores-of-your-own), [cache store](cache.md#custom-drivers) 또는 [storage driver](filesystem.md#custom-drivers) 같은 커스텀 드라이버 | `with_services` |

<!-- Packages cannot register [authentication guards](authentication.md#registering-a-guard); only the application registers guards via `with_auth`. -->
패키지는 [authentication guards](authentication.md#registering-a-guard)을 등록할 수 없습니다. 애플리케이션만 `with_auth`을 통해 가드를 등록합니다.

<a name="registering-additional-providers"></a>
<!-- ### Registering additional providers -->
### Registering additional providers

<!-- Large packages are often split into smaller service providers by feature, or bundle supporting providers that an application shouldn't have to wire up one by one. For example, a monitoring package might split its health checks and uptime tracking into separate providers while exposing a single entry point for applications to register. You may attach those child providers from your package's `providers` method: -->
대규모 패키지는 기능별로 더 작은 서비스 프로바이더로 나뉘거나, 애플리케이션이 일일이 연결할 필요가 없도록 지원 프로바이더를 함께 포함하는 경우가 많습니다. 예를 들어 모니터링 패키지는 상태 검사와 가동 시간 추적을 별도의 프로바이더로 분리하면서 애플리케이션이 등록할 단일 진입점을 제공할 수 있습니다. 패키지의 `providers` 메서드에서 이러한 자식 프로바이더를 추가할 수 있습니다:

```rust
use laravel::foundation::{Providers, ServiceProvider};

pub struct MonitoringServiceProvider;

impl ServiceProvider for MonitoringServiceProvider {
    fn providers(&self, providers: &mut Providers) {
        providers.add(HealthServiceProvider);
        providers.add(UptimeServiceProvider);
    }
}
```

<!-- Consuming applications only need to register `MonitoringServiceProvider` in `src/app.rs`. Laravel collects every added provider before configuration runs, then invokes each added provider's `config`, `register`, and `boot` methods right after its parent's, in the order they were added. Child providers may register additional providers too, and `app.providers()` lists every registered provider in execution order. Laravel skips an added provider whose type is already registered, so if two packages bundle the same shared provider, or the application registers it too, it runs only once. -->
패키지를 사용하는 애플리케이션은 `src/app.rs`에 `MonitoringServiceProvider`만 등록하면 됩니다. Laravel은 설정이 실행되기 전에 추가된 모든 프로바이더를 수집한 다음, 추가된 각 프로바이더의 `config`, `register`, `boot` 메서드를 추가된 순서대로 부모 프로바이더의 해당 메서드 직후에 호출합니다. 자식 프로바이더도 추가 프로바이더를 등록할 수 있으며, `app.providers()`에는 등록된 모든 프로바이더가 실행 순서대로 나열됩니다. Laravel은 이미 등록된 타입의 프로바이더가 추가되면 이를 건너뛰므로, 두 패키지가 동일한 공유 프로바이더를 포함하거나 애플리케이션도 해당 프로바이더를 등록하더라도 한 번만 실행됩니다.

<a name="custom-registrar-builders"></a>
<!-- ### Custom registrar builders -->
### Custom registrar builders

<!-- Sometimes you're building a package that other packages or the consuming application need to extend during startup. For example, a health-check package might let the application and other packages register their own checks, as Laravel lets packages add routes through `app.routing()` or commands through `app.commands()`. -->
다른 패키지나 해당 패키지를 사용하는 애플리케이션이 시작 중에 확장해야 하는 패키지를 개발할 때가 있습니다. 예를 들어 Laravel이 패키지에서 `app.routing()`을 통해 라우트를 추가하거나 `app.commands()`를 통해 명령어를 추가하도록 허용하는 것처럼, 상태 검사 패키지는 애플리케이션과 다른 패키지가 자체 검사를 등록하도록 허용할 수 있습니다.

<!-- Inside `register` or `with_services`, calling `app.builder::<T>()` returns a mutable reference to a builder of type `T`, creating it with `T::default()` on the first call. The builder type must implement `Default + Send + Sync + 'static`. To give callers a readable method name on `Registrar`, define an extension trait in your package: -->
`register` 또는 `with_services` 내부에서 `app.builder::<T>()`를 호출하면 `T` 타입의 빌더에 대한 가변 참조가 반환되며, 첫 호출 시 `T::default()`로 빌더가 생성됩니다. 빌더 타입은 `Default + Send + Sync + 'static`을 구현해야 합니다. 호출자가 `Registrar`에서 읽기 쉬운 메서드 이름을 사용할 수 있도록 패키지에 확장 트레이트를 정의합니다:

```rust
use laravel::container::Registrar;

pub struct HealthCheck {
    pub name: String,
    check: Box<dyn Fn() -> bool + Send + Sync>,
}

#[derive(Default)]
pub struct HealthChecks {
    checks: Vec<HealthCheck>,
}

impl HealthChecks {
    pub fn add(
        &mut self,
        name: impl Into<String>,
        check: impl Fn() -> bool + Send + Sync + 'static,
    ) -> &mut Self {
        self.checks.push(HealthCheck {
            name: name.into(),
            check: Box::new(check),
        });

        self
    }

    pub fn failing(&self) -> Vec<&str> {
        self.checks
            .iter()
            .filter(|entry| !(entry.check)())
            .map(|entry| entry.name.as_str())
            .collect()
    }
}

pub trait RegistersHealthChecks {
    fn health_checks(&mut self) -> &mut HealthChecks;
}

impl RegistersHealthChecks for Registrar {
    fn health_checks(&mut self) -> &mut HealthChecks {
        self.builder()
    }
}
```

<!-- Other packages and consuming applications can import `RegistersHealthChecks` and register checks inside their `register` method or `with_services` callback: -->
다른 패키지와 이를 사용하는 애플리케이션은 `RegistersHealthChecks`를 가져와 `register` 메서드 또는 `with_services` 콜백 안에서 검사를 등록할 수 있습니다:

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

impl ServiceProvider for QueueServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.health_checks().add("queue", || true);
    }
}
```

```rust
// src/app.rs (in the consuming application)
use laravel::Application;

Application::configure()
    .with_services(|app| {
        app.health_checks().add("disk", || true);
    })
```

<!-- Once every service provider and `with_services` callback has finished running, Laravel registers each builder in the container as a singleton service of its type (unless the application explicitly replaced that type with `app.instance`, `app.singleton`, or `app.bind`). You can resolve it inside a service factory or `boot`, or inject it into a route handler with `Inject<HealthChecks>`: -->
모든 서비스 프로바이더와 `with_services` 콜백의 실행이 끝나면 Laravel은 각 빌더를 해당 타입의 싱글턴 서비스로 컨테이너에 등록합니다. 단, 애플리케이션이 `app.instance`, `app.singleton` 또는 `app.bind`로 해당 타입을 명시적으로 교체한 경우는 제외합니다. 서비스 팩토리나 `boot` 안에서는 컨테이너를 통해 빌더를 가져올 수 있습니다. `Inject<HealthChecks>`로 라우트 핸들러에 주입할 수도 있습니다:

```rust
use laravel::prelude::*;

pub async fn health(checks: Inject<HealthChecks>) -> laravel::Result<&'static str> {
    if !checks.failing().is_empty() {
        return Err(laravel::abort(503));
    }

    Ok("OK")
}
```

<!--
> [!NOTE]
> Laravel only binds a builder if something calls `app.builder::<T>()` during registration. Call `app.health_checks()` inside your package's own `register` method so `HealthChecks` is still available in the container when an application hasn't registered any checks.
-->
> [!NOTE]
> Laravel은 등록 과정에서 `app.builder::<T>()`가 호출된 경우에만 빌더를 바인딩합니다. 애플리케이션이 검사를 등록하지 않았더라도 컨테이너에서 `HealthChecks`를 사용할 수 있도록 패키지 자체의 `register` 메서드 안에서 `app.health_checks()`를 호출하세요.

<a name="installing-a-package"></a>
<!-- ## Installing a package -->
## Installing a package

<!-- Installing a Laravel package into an application takes two explicit steps: adding the crate to your `Cargo.toml` and registering its service provider in `src/app.rs`. Registering providers explicitly keeps your application's startup sequence transparent and lets you see every package your application loads in one place. -->
Laravel 패키지는 `Cargo.toml`에 크레이트 추가와 `src/app.rs`에 서비스 프로바이더 등록이라는 명시적인 두 단계로 설치합니다. 프로바이더를 명시적으로 등록하면 시작 순서가 투명해지고 앱이 불러오는 모든 패키지를 한곳에서 확인할 수 있습니다.

<a name="adding-the-crate"></a>
<!-- ### Adding the crate -->
### Adding the crate

<!-- From your application's root directory, add the package using `cargo add`: -->
애플리케이션 루트 디렉터리에서 `cargo add`로 패키지를 추가합니다.

```shell
cargo add example-package
```

<!-- Cargo resolves the latest compatible version and adds the crate under `[dependencies]` in your `Cargo.toml`: -->
Cargo는 호환되는 최신 버전을 확인하고 `Cargo.toml`의 `[dependencies]`에 크레이트를 추가합니다.

```toml
[dependencies]
example-package = "0.1.0"
```

<!-- When developing a package locally alongside an application, you can point Cargo directly at your local checkout instead using `cargo add --path ../example-package`. -->
애플리케이션과 함께 로컬에서 패키지를 개발한다면 `cargo add --path ../example-package`로 로컬 체크아웃을 직접 가리킬 수 있습니다.

<a name="enabling-package-features"></a>
<!-- ### Enabling package features -->
### Enabling package features

<!-- To keep compile times fast and binaries small, packages often place optional capabilities (for example, a `pdf` feature for exporting quotes as PDFs) behind Cargo features so applications only compile what they actually use. You can enable optional features when adding the package: -->
컴파일 시간을 짧게 유지하고 바이너리 크기를 작게 유지하기 위해, 패키지는 선택적 기능(예: 인용문을 PDF로 내보내는 `pdf` 기능)을 Cargo 기능으로 제공하여 애플리케이션이 실제로 사용하는 것만 컴파일하도록 하는 경우가 많습니다. 패키지를 추가할 때 선택적 기능을 활성화할 수 있습니다:

```shell
cargo add example-package --features pdf
```

<!-- Or enable them directly in `Cargo.toml`: -->
또는 `Cargo.toml`에서 직접 활성화합니다.

```toml
[dependencies]
example-package = { version = "0.1.0", features = ["pdf"] }
```

<!-- You do not need to manually enable any `laravel-rust` features that a package depends on; Cargo merges the package's required features with your application's automatically during compilation. -->
패키지가 의존하는 `laravel-rust` 기능을 수동으로 활성화할 필요는 없습니다. Cargo가 컴파일 중 패키지에 필요한 기능과 애플리케이션 기능을 자동으로 합칩니다.

<a name="registering-the-provider"></a>
<!-- ### Registering the provider -->
### Registering the provider

<!-- Adding a crate to `Cargo.toml` makes its types available to import, but it does not wire anything into your application yet. To activate the package's configuration defaults, services, routes, views, middleware, and migrations, register its service provider in `src/app.rs` using `with_providers`: -->
`Cargo.toml`에 크레이트를 추가하면 해당 타입을 가져올 수 있지만 아직 앱에 연결되지는 않습니다. 패키지의 기본 설정, 서비스, 라우트, 뷰, 미들웨어, 마이그레이션을 활성화하려면 `src/app.rs`에서 `with_providers`로 서비스 프로바이더를 등록합니다.

```rust
use laravel::Application;

Application::configure()
    .with_providers(|providers| {
        providers.add(example_package::InspireServiceProvider);
    })
```

<!-- Providers execute in the order they are added, so if two providers bind the same service or setting, the later provider overrides the earlier one. Regardless of where `with_providers` appears in your `Application::configure()` chain, your application's own callbacks (`with_config`, `with_services`, `with_routing`, `with_middleware`, and so on) always run after all providers, ensuring your application can always customize or replace any package default. -->
프로바이더는 추가한 순서대로 실행되므로 같은 서비스나 설정을 바인딩하면 나중 프로바이더가 앞선 것을 재정의합니다. `Application::configure()` 체인에서 `with_providers`의 위치와 관계없이 앱 자체의 콜백(`with_config`, `with_services`, `with_routing`, `with_middleware` 등)은 모든 프로바이더 뒤에서 실행되어 앱이 패키지 기본값을 언제나 수정하거나 교체할 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Most packages need to expose configurable settings such as API keys, feature toggles, or default behaviors. Inside your package, define a public [configuration section](configuration.md#your-own-config-sections) struct by deriving `Section`, and annotate its fields with `#[env(..)]` attributes so applications can configure them through environment variables: -->
대부분의 패키지는 API 키, 기능 토글, 기본 동작 같은 설정을 제공해야 합니다. 패키지에서 `Section`을 파생한 공개 [configuration section](configuration.md#your-own-config-sections) 구조체를 정의하고 필드에 `#[env(..)]`를 지정하면 앱이 환경 변수로 설정할 수 있습니다.

```rust
use laravel::config::Section;

#[derive(Debug, Clone, Section)]
pub struct InspireConfig {
    #[env("INSPIRE_HEADER", default = true)]
    pub header: bool,
    #[env("INSPIRE_QUOTES", separator = "|")]
    pub quotes: Vec<String>,
}
```

<!-- While Laravel discovers `#[derive(Section)]` structs in an application's own `app` crate automatically, packages opt in from their service provider's `config` method. Calling `config.discover(env!("CARGO_CRATE_NAME"), env)` inside your package's `ServiceProvider::config` method loads every derived section in your package crate from the environment: -->
Laravel은 앱의 `app` 크레이트에서 `#[derive(Section)]` 구조체를 자동 발견하지만 패키지는 서비스 프로바이더의 `config` 메서드에서 명시적으로 참여합니다. 패키지의 `ServiceProvider::config` 안에서 `config.discover(env!("CARGO_CRATE_NAME"), env)`를 호출하면 패키지 크레이트의 모든 파생 섹션을 환경에서 불러옵니다.

```rust
use laravel::config::{Config, Env};
use laravel::foundation::ServiceProvider;

impl ServiceProvider for InspireServiceProvider {
    fn config(&self, config: &mut Config, env: &Env) {
        config.discover(env!("CARGO_CRATE_NAME"), env);
    }
}
```

<!-- If you need to construct a configuration section in Rust rather than deriving `Section`, you may register it directly with `config.set(..)` inside your package provider's `config` method instead. -->
`Section`을 파생하지 않고 Rust에서 설정 섹션을 구성해야 한다면 패키지 프로바이더의 `config` 안에서 `config.set(..)`으로 직접 등록할 수 있습니다.

<!-- Because every package provider's `config` method runs before the application's own `with_config` callback, an application that installs your package can override individual fields in `src/app.rs` while keeping the rest of your package's defaults intact. Derive `Clone` on your section struct so consuming applications can mutate it with `section_mut`: -->
모든 패키지 프로바이더의 `config`가 앱의 `with_config`보다 먼저 실행되므로 앱은 다른 기본값을 유지하면서 `src/app.rs`에서 개별 필드를 재정의할 수 있습니다. 사용하는 앱이 `section_mut`으로 변경할 수 있도록 섹션 구조체에 `Clone`을 파생하세요.

```rust
// src/app.rs (in the consuming application)
use example_package::InspireConfig;
use laravel::Application;

Application::configure()
    .with_config(|config, _| {
        config.section_mut::<InspireConfig>().header = false;
    })
```

<a name="services"></a>
<!-- ## Services -->
## Services

<!-- Register your package's [services](container.md) inside `register`. For example, this registers a `Quotes` singleton initialized from `InspireConfig`: -->
패키지의 [services](container.md)는 `register` 안에 등록합니다. 다음은 `InspireConfig`로 초기화하는 `Quotes` 싱글턴을 등록합니다.

```rust
use laravel::container::Registrar;

#[derive(Clone)]
pub struct Quotes {
    quotes: Vec<String>,
}

impl Quotes {
    pub fn new(quotes: Vec<String>) -> Self {
        Self { quotes }
    }

    pub fn all(&self) -> &[String] {
        &self.quotes
    }
}

fn register(&self, app: &mut Registrar) {
    app.singleton(async |app| {
        let config = app.config().section::<InspireConfig>();

        Ok(Quotes::new(config.quotes.clone()))
    });
}
```

<!-- Because singleton factories run lazily on first resolution, they always see the application's final configuration. -->
싱글턴 팩토리는 처음 확인할 때 지연 실행되므로 항상 앱의 최종 설정을 봅니다.

<!-- You may also define services using [`#[singleton]` or `#[bind]`](container.md#service-functions) and call `app.discover` to register all attribute-based services, command functions, listeners, and scheduled tasks in your crate at once: -->
[`#[singleton]` or `#[bind]`](container.md#service-functions)로 서비스를 정의하고 `app.discover`를 호출하여 크레이트의 속성 기반 서비스, 명령어 함수, 리스너, 예약 작업을 한 번에 등록할 수도 있습니다.

```rust
use laravel::config::Section;
use laravel::container::singleton;

#[singleton]
async fn quotes(config: Section<InspireConfig>) -> laravel::Result<Quotes> {
    Ok(Quotes::new(config.quotes.clone()))
}

fn register(&self, app: &mut Registrar) {
    app.discover(env!("CARGO_CRATE_NAME"));
}
```

<!-- Applications can inject your service with `Inject<Quotes>` or replace it in `with_services`. -->
앱은 `Inject<Quotes>`로 서비스를 주입하거나 `with_services`에서 교체할 수 있습니다.

<a name="routes"></a>
<!-- ## Routes -->
## Routes

<!-- Register routes in the `web` or `api` group through `app.routing()`: -->
`app.routing()`으로 `web` 또는 `api` 그룹에 라우트를 등록합니다.

```rust
use laravel::container::{Inject, Registrar};

fn register(&self, app: &mut Registrar) {
    app.routing().web(|route| {
        route.get("/inspire", inspire);
    });
}

/// `GET /inspire`: every quote, one per line.
pub async fn inspire(quotes: Inject<Quotes>) -> String {
    quotes.all().join("\n")
}
```

<!-- Make your route handlers `pub`. Because [routes are identified by their handlers](routing.md#routes-are-identified-by-their-handlers), applications link to package routes via the handler path (for example, `route!(example_package::inspire)?`). -->
라우트 핸들러를 `pub`으로 만드세요. [routes are identified by their handlers](routing.md#routes-are-identified-by-their-handlers)이므로 애플리케이션은 핸들러 경로(예: `route!(example_package::inspire)?`)를 통해 패키지 라우트에 연결합니다.

<a name="middleware"></a>
<!-- ## Middleware -->
## Middleware

<!-- Your package can add global, `web`, or `api` [middleware](middleware.md) through `app.middleware()` inside its service provider's `register` method. Because every provider's `config` method and the application's `with_config` callback have already run by the time `register` executes, you can inspect the final `InspireConfig` and attach `AddInspiration` only when `header` is enabled: -->
패키지는 서비스 프로바이더의 `register`에서 `app.middleware()`로 전역, `web`, `api` [middleware](middleware.md)를 추가할 수 있습니다. `register` 실행 시 모든 프로바이더의 `config`와 앱의 `with_config`가 끝난 상태이므로 최종 `InspireConfig`를 확인하여 `header`가 활성화된 경우에만 `AddInspiration`을 연결할 수 있습니다.

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

impl ServiceProvider for InspireServiceProvider {
    fn register(&self, app: &mut Registrar) {
        if app.config().section::<InspireConfig>().header {
            app.middleware().web(|web| {
                web.append(AddInspiration);
            });
        }
    }
}
```

<!-- Consuming applications run their own `with_middleware` callback after all providers, so an application can also remove a package's middleware in `src/app.rs` using `web.remove::<AddInspiration>()`. -->
사용하는 앱의 `with_middleware`는 모든 프로바이더 뒤에서 실행되므로 `src/app.rs`에서 `web.remove::<AddInspiration>()`으로 패키지 미들웨어를 제거할 수도 있습니다.

<a name="views"></a>
<!-- ## Views -->
## Views

<!-- Because a deployed Laravel application is a single binary without your package's source tree, embed package templates using `laravel::embed!` (resolved relative to your package's `Cargo.toml`) and register them under a namespace: -->
배포된 Laravel 앱은 패키지 소스 트리가 없는 단일 바이너리이므로 `laravel::embed!`로 템플릿을 포함하고 네임스페이스에 등록합니다. 경로는 패키지 `Cargo.toml`을 기준으로 확인합니다.

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.views().namespace("inspire", laravel::embed!("resources/views"));
}
```

<!-- Render namespaced views with `view("inspire::quote", data! { quote })`. Applications can override any package view by placing a file at `resources/views/vendor/inspire/quote.html`. -->
네임스페이스 뷰는 `view("inspire::quote", data! { quote })`로 렌더링합니다. 앱은 `resources/views/vendor/inspire/quote.html`에 파일을 두어 패키지 뷰를 재정의할 수 있습니다.

<!-- Your package does not need to enable the `minijinja` feature for `.html` views in production, since the application provides the engine. Enable it in dev-dependencies for your package's own tests: -->
프로덕션의 `.html` 뷰에는 앱이 엔진을 제공하므로 패키지에서 `minijinja` 기능을 활성화할 필요가 없습니다. 패키지 자체 테스트에는 개발 의존성으로 활성화하세요.

```shell
cargo add --dev laravel-rust --no-default-features --features minijinja
```

<!-- In debug builds, Laravel reads embedded files directly from your package directory so template edits appear without recompiling (adding a new file still requires a rebuild). -->
디버그 빌드에서 Laravel은 패키지 디렉터리의 내장 파일을 직접 읽으므로 재컴파일 없이 템플릿 수정이 반영됩니다. 새 파일 추가에는 여전히 재빌드가 필요합니다.

<a name="assets"></a>
<!-- ## Assets -->
## Assets

<!-- Embed stylesheets, scripts, and images with `laravel::embed!` and register them via `app.routing().assets(..)`. Laravel serves them under `/vendor/<namespace>/<path>`: -->
스타일시트, 스크립트, 이미지를 `laravel::embed!`로 포함하고 `app.routing().assets(..)`로 등록합니다. Laravel은 `/vendor/<namespace>/<path>`에서 제공합니다.

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.routing().assets("inspire", laravel::embed!("public"));
}
```

<!-- Reference package assets using [`vendor_asset`](urls.md#package-assets) in Rust or templates: -->
Rust나 템플릿에서 [`vendor_asset`](urls.md#package-assets)으로 패키지 에셋을 참조합니다.

```html
<link rel="stylesheet" href="{{ vendor_asset("inspire", "inspire.css") }}">
```

<!-- Laravel appends a content hash query string (`/vendor/inspire/inspire.css?id=34b6aba9…`) for cache busting. Applications can override any asset by placing a replacement file in `public/vendor/inspire/`. -->
Laravel은 캐시 무효화를 위해 콘텐츠 해시 쿼리 문자열(`/vendor/inspire/inspire.css?id=34b6aba9…`)을 추가합니다. 앱은 `public/vendor/inspire/`에 대체 파일을 두어 에셋을 재정의할 수 있습니다.

<a name="building-assets-with-vite"></a>
<!-- ### Building assets with Vite -->
### Building assets with Vite

<!-- If your package compiles JavaScript or CSS with Vite, build the assets before publishing, include the built directory in your published crate, and embed it with `laravel::embed!` so consuming applications do not need Node or Vite. -->
패키지가 Vite로 JavaScript나 CSS를 컴파일한다면 게시 전에 에셋을 빌드하고, 게시하는 크레이트에 빌드 디렉터리를 포함한 뒤 `laravel::embed!`로 넣으세요. 그러면 사용하는 앱에서 Node나 Vite가 필요하지 않습니다.

<!-- For a single entry point, this Vite 8 configuration outputs deterministic filenames (`dist/app.js` and `dist/style.css`): -->
진입점이 하나라면 다음 Vite 8 설정은 고정된 파일명(`dist/app.js`, `dist/style.css`)으로 출력합니다.

```js
import { defineConfig } from 'vite';

export default defineConfig({
    base: '/vendor/dashboard/',
    publicDir: false,
    build: {
        outDir: 'dist',
        cssCodeSplit: false,
        rolldownOptions: {
            input: 'resources/js/app.js',
            output: {
                entryFileNames: 'app.js',
                assetFileNames: '[name][extname]',
                codeSplitting: false,
            },
        },
    },
});
```

<!-- Import your CSS from the JavaScript entry point (`import '../css/app.css'`) and set `base` to `/vendor/<namespace>/` so relative font and image URLs resolve properly. Register the build directory and link the assets from your views: -->
JavaScript 진입점에서 CSS를 가져오고(`import '../css/app.css'`), 상대 폰트·이미지 URL이 올바르게 확인되도록 `base`를 `/vendor/<namespace>/`로 설정합니다. 빌드 디렉터리를 등록하고 뷰에서 에셋을 연결합니다.

```rust
fn register(&self, app: &mut Registrar) {
    app.routing().assets("dashboard", laravel::embed!("dist"));
}
```

```html
<link rel="stylesheet" href="{{ vendor_asset("dashboard", "style.css") }}">
<script type="module" src="{{ vendor_asset("dashboard", "app.js") }}"></script>
```

<a name="including-the-build-in-the-published-crate"></a>
<!-- #### Including the build in the published crate -->
#### Including the build in the published crate

<!-- Because `embed!` reads built files when an application compiles your package, explicitly include `dist/**` in `Cargo.toml` even if `.gitignore` ignores it: -->
`embed!`는 앱이 패키지를 컴파일할 때 빌드 파일을 읽으므로 `.gitignore`에서 제외하더라도 `Cargo.toml`에는 `dist/**`를 명시적으로 포함해야 합니다.

```toml
[package]
include = ["src/**", "resources/views/**", "dist/**", "Cargo.toml", "README.md", "LICENSE"]
```

<!-- Before running `cargo publish`, build your frontend bundle with `npx vite build` and run `cargo package --list` to print every file Cargo will include in the published `.crate` archive. Confirm that `dist/app.js`, `dist/style.css`, and your views appear in the output (and that `node_modules/` does not): -->
`cargo publish` 전에 `npx vite build`로 프런트엔드 번들을 빌드하고 `cargo package --list`로 공개할 `.crate` 아카이브의 모든 파일을 출력합니다. `dist/app.js`, `dist/style.css`, 뷰가 포함되고 `node_modules/`는 없는지 확인하세요.

```shell
npx vite build
cargo package --list
```

<a name="migrations"></a>
<!-- ## Migrations -->
## Migrations

<!-- Packages that store database tables can ship [migrations](migrations.md) and register them via `app.migrations()`. Running `migrate` in an application executes package and application migrations together in filename order: -->
데이터베이스 테이블을 저장하는 패키지는 [migrations](migrations.md)을 포함하여 배포하고 `app.migrations()`을 통해 등록할 수 있습니다. 애플리케이션에서 `migrate`을 실행하면 패키지와 애플리케이션의 마이그레이션이 파일 이름 순서로 함께 실행됩니다:

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

laravel::db::migrations!(fn migrations = "database/migrations");

impl ServiceProvider for InspireServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.migrations().add(migrations());
    }
}
```

<!-- Because `laravel::db::migrations!` scans your `database/migrations` directory at compile time, Cargo will not automatically detect newly added migration files unless you instruct it to watch the directory. Add a `build.rs` file at the root of your package crate so Cargo recompiles whenever a migration file is added, edited, or renamed: -->
`laravel::db::migrations!`은 컴파일 시점에 `database/migrations` 디렉터리를 스캔하므로, Cargo에 해당 디렉터리를 감시하도록 지시하지 않으면 새로 추가된 마이그레이션 파일을 자동으로 감지하지 못합니다. 마이그레이션 파일이 추가되거나 수정되거나 이름이 변경될 때마다 Cargo가 다시 컴파일하도록 패키지 크레이트의 루트에 `build.rs` 파일을 추가하세요:

```rust
// build.rs
fn main() {
    println!("cargo::rerun-if-changed=database/migrations");
}
```

<a name="commands"></a>
<!-- ## Commands and scheduled tasks -->
## Commands and scheduled tasks

<!-- Packages can register their own [console commands](console.md#writing-commands) so applications gain new CLI commands as soon as the package's service provider is installed. Define a command function in your package with `#[command]`, injecting any services it needs with `Inject<T>`: -->
패키지는 자체 [console commands](console.md#writing-commands)를 등록하여 서비스 프로바이더 설치 즉시 앱에 CLI 명령어를 제공할 수 있습니다. `#[command]`로 명령어 함수를 정의하고 필요한 서비스는 `Inject<T>`로 주입합니다.

```rust
use laravel::console::{Console, command};
use laravel::container::Inject;

/// List every inspiring quote.
#[command("inspire:list")]
pub async fn list_quotes(console: &mut Console, quotes: Inject<Quotes>) {
    for quote in quotes.all() {
        console.line(quote);
    }
}
```

<!-- To register your package's `#[command]` functions, call `app.discover(env!("CARGO_CRATE_NAME"))` inside your service provider's `register` method (or register [command structs](console.md#command-structs) explicitly with `app.commands().add::<ListQuotes>()`). If a consuming application defines a command with the same name, the application's command overrides the package's. -->
`#[command]` 함수를 등록하려면 서비스 프로바이더의 `register`에서 `app.discover(env!("CARGO_CRATE_NAME"))`를 호출합니다. 또는 `app.commands().add::<ListQuotes>()`로 [command structs](console.md#command-structs)를 명시적으로 등록합니다. 앱이 같은 이름의 명령어를 정의하면 앱 명령어가 패키지 명령어를 재정의합니다.

<!-- If your package needs to run recurring background work, you can also register [scheduled tasks](scheduling.md) inside your service provider's `register` method via `app.schedule()`: -->
반복하는 백그라운드 처리가 필요하면 서비스 프로바이더의 `register`에서 `app.schedule()`로 [scheduled tasks](scheduling.md)를 등록할 수도 있습니다.

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

impl ServiceProvider for BillingServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.schedule()
            .command("billing:sync-invoices")
            .daily_at("08:00");
    }
}
```

<!-- Scheduled package tasks run automatically whenever the consuming application runs its scheduler. -->
패키지의 예약 작업은 사용하는 앱이 스케줄러를 실행할 때 자동 실행됩니다.

<a name="errors"></a>
<!-- ## Errors -->
## Errors

<!-- Attach HTTP status codes to your package's domain errors using [`#[derive(Status)]`](errors.md#errors-with-their-own-status) so consuming applications do not have to map each error manually: -->
[`#[derive(Status)]`](errors.md#errors-with-their-own-status)로 패키지 도메인 오류에 HTTP 상태 코드를 지정하면 사용하는 앱이 각 오류를 수동 매핑할 필요가 없습니다.

```rust
use laravel::errors::Status;

#[derive(Debug, thiserror::Error, Status)]
#[error("The card was declined.")]
#[status(402)]
pub struct CardDeclined;
```

<!-- For additional error handling, use `app.errors()` inside your service provider's `register` method (which exposes the same `Errors` builder as an application's `with_errors`). For example, a billing package might suppress logging for expected declines, keep sensitive payment fields out of flashed old input, and render a structured JSON response for API requests: -->
추가 오류 처리는 서비스 프로바이더의 `register` 안에서 `app.errors()`를 사용합니다. 앱의 `with_errors`와 같은 `Errors` 빌더를 제공합니다. 예를 들어 결제 패키지는 예상되는 거절을 로깅하지 않고, 플래시된 이전 입력에서 민감한 결제 필드를 제외하며, API 요청에는 구조화된 JSON을 렌더링할 수 있습니다.

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;
use laravel::prelude::*;
use serde_json::json;

impl ServiceProvider for BillingServiceProvider {
    fn register(&self, app: &mut Registrar) {
        let errors = app.errors();

        errors.dont_report::<CardDeclined>();
        errors.dont_flash(["card.number", "card.cvc"]);

        errors.render(|error: &CardDeclined, request, status| {
            if !request.wants_json() {
                return None;
            }

            let body = json!({
                "error": "card_declined",
                "message": error.to_string(),
            });

            Some((status, Json(body)).into_response())
        });
    }
}
```

<!-- Consuming applications run their own `with_errors` callback after all providers, so application status mappings and renderers always take precedence over a package's defaults for the same error type. -->
앱의 `with_errors`는 모든 프로바이더 뒤에서 실행되므로 같은 오류 타입에 대한 앱의 상태 매핑과 렌더러가 항상 패키지 기본값보다 우선합니다.

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- Packages can attach custom `tracing` layers (like an error tracker or telemetry exporter) through `app.logging()`: -->
패키지는 `app.logging()`을 통해 사용자 정의 `tracing` 레이어(예: 오류 추적기 또는 텔레메트리 내보내기 도구)를 연결할 수 있습니다:

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    if app.config().section::<TelemetryConfig>().enabled {
        app.logging().layer(telemetry_layer());
    }
}
```

<!-- To learn how to build and filter custom `tracing` layers, check out [sending logs elsewhere](logging.md#sending-logs-elsewhere) in the logging guide. -->
사용자 지정 `tracing` 계층을 만들고 필터링하는 방법은 로깅 가이드의 [sending logs elsewhere](logging.md#sending-logs-elsewhere)를 참고하세요.

<a name="checks-at-boot"></a>
<!-- ## Checks at boot -->
## Checks at boot

<!-- Returning an error from `boot` prevents the application from starting, catching misconfigurations at deploy time rather than on the first request: -->
`boot`에서 오류를 반환하면 앱의 시작이 중단되어 첫 요청 시점이 아닌 배포 시점에 잘못된 설정을 발견할 수 있습니다.

```rust
use laravel::container::Container;
use laravel::http::HeaderValue;

async fn boot(&self, app: &Container) -> laravel::Result<()> {
    if !app.config().section::<InspireConfig>().header {
        return Ok(());
    }

    let quotes = app.resolve::<Quotes>().await?;

    if let Some(quote) = quotes
        .all()
        .iter()
        .find(|quote| HeaderValue::from_str(quote).is_err())
    {
        return Err(laravel::abort_with(
            500,
            format!("The quote `{quote}` can't be sent in a header."),
        ));
    }

    Ok(())
}
```

<!-- The startup error names your provider so developers can immediately identify the failing package. Reserve `boot` for startup checks like this; keep registrations in `register` and service initialization in service factories. -->
시작 오류에는 프로바이더 이름이 포함되어 개발자가 실패한 패키지를 바로 식별할 수 있습니다. `boot`는 이런 시작 검사에만 사용하고 등록은 `register`, 서비스 초기화는 서비스 팩토리에서 처리하세요.

<a name="testing-packages"></a>
<!-- ## Testing packages -->
## Testing packages

<!-- Place your package's integration tests in the `tests/` directory at the root of your package crate (for example, `tests/package.rs`). Because Cargo compiles files in `tests/` as separate crates, your tests exercise your package through its public API as a consuming application will. -->
패키지의 통합 테스트를 패키지 크레이트 루트의 `tests/` 디렉터리에 배치하세요(예: `tests/package.rs`). Cargo는 `tests/`에 있는 파일을 별도의 크레이트로 컴파일하므로, 테스트는 패키지를 사용하는 애플리케이션과 마찬가지로 패키지의 공개 API를 통해 패키지를 테스트합니다.

<!-- If only your tests need a Laravel feature, enable it with `--dev` so applications that install your package don't have to compile it. For example, to render `.html` views in your tests, enable `minijinja`: -->
테스트에서만 Laravel 기능이 필요하다면 `--dev`로 해당 기능을 활성화하여 패키지를 설치하는 애플리케이션이 해당 기능을 컴파일하지 않도록 합니다. 예를 들어 테스트에서 `.html` 뷰를 렌더링하려면 `minijinja`를 활성화합니다:

```shell
cargo add --dev laravel-rust --no-default-features --features minijinja
```

<!-- Unlike an application, a package does not have a `src/app.rs` or `src/testing.rs`. Instead, define `configure` and `create` helpers in `tests/package.rs` that build a minimal test application with `for_testing(env!("CARGO_MANIFEST_DIR"))` and register your service provider, then pass `create` to `#[laravel::test(app = create)]`: -->
패키지에는 앱과 달리 `src/app.rs`나 `src/testing.rs`가 없습니다. 대신 `tests/package.rs`에 `configure`와 `create` 헬퍼를 정의하여 `for_testing(env!("CARGO_MANIFEST_DIR"))`로 최소 테스트 앱을 만들고 프로바이더를 등록한 뒤 `#[laravel::test(app = create)]`에 `create`를 전달합니다.

```rust
// tests/package.rs
use example_package::{InspireConfig, InspireServiceProvider};
use laravel::foundation::ApplicationBuilder;
use laravel::testing::prelude::*;

fn configure() -> ApplicationBuilder {
    Application::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_providers(|providers| {
            providers.add(InspireServiceProvider);
        })
}

fn create() -> Application {
    configure().create()
}

#[laravel::test(app = create)]
async fn the_package_route_and_assets_work(app: Application) {
    let response = app.get("/inspire").await;

    response.assert_ok();
    assert!(response.header("x-inspiration").is_some());

    app.get("/vendor/inspire/inspire.css")
        .await
        .assert_ok()
        .assert_header("content-type", "text/css");
}
```

<!-- `#[laravel::test(app = create)]` calls `create()` for every test so each test boots an isolated application in the `testing` environment with a fresh encryption key and in-memory fallbacks for unset settings. Extract the helper rather than sharing a single booted `Application` across tests: giving each test its own application keeps sessions, caches, clocks, fakes, and configuration overrides isolated so tests run safely in parallel. -->
`#[laravel::test(app = create)]`는 각 테스트에서 `create()`를 호출하여 새로운 암호화 키와 미설정 항목의 메모리 대체값으로 `testing` 환경의 격리된 앱을 시작합니다. 시작한 `Application` 하나를 공유하지 말고 헬퍼를 추출하세요. 테스트마다 앱을 만들면 세션, 캐시, 시계, 페이크, 설정 재정의가 격리되어 안전한 병렬 실행이 가능합니다.

<!-- Returning an `ApplicationBuilder` from `configure()` gives you one place to set shared test defaults, such as `.with_envs(..)` for test environment variables, `.refresh_database()` for packages that ship [migrations](#migrations), or host application routes via `.with_routing(..)` to verify package middleware and injected services: -->
`configure()`에서 `ApplicationBuilder`를 반환하면 테스트 환경 변수용 `.with_envs(..)`, [migrations](#migrations)를 제공하는 패키지의 `.refresh_database()`, 미들웨어와 주입 서비스를 검증할 호스트 라우트용 `.with_routing(..)` 등 공통 기본값을 한곳에서 설정할 수 있습니다.

```rust
use example_package::{InspireServiceProvider, Quotes};
use laravel::container::Inject;
use laravel::foundation::ApplicationBuilder;
use laravel::testing::prelude::*;

fn configure() -> ApplicationBuilder {
    Application::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_providers(|providers| {
            providers.add(InspireServiceProvider);
        })
        .with_routing(|routing, _| {
            routing.web(|route| {
                route.get("/host", async |quotes: Inject<Quotes>| {
                    quotes.all().join("\n")
                });
            });
        })
}
```

<!-- When your test suite grows across multiple files under `tests/`, Cargo compiles each file as its own crate. Move `configure()` and `create()` into `tests/common/mod.rs` as `pub` functions, declare `mod common;` in each test file, and pass `common::create` to `#[laravel::test]`: -->
테스트가 `tests/` 아래 여러 파일로 늘어나면 Cargo는 각 파일을 독립 크레이트로 컴파일합니다. `configure()`와 `create()`를 `tests/common/mod.rs`의 `pub` 함수로 옮기고, 각 파일에 `mod common;`을 선언한 뒤 `#[laravel::test]`에 `common::create`를 전달합니다.

```rust
// tests/middleware.rs
mod common;

use laravel::testing::prelude::*;

#[laravel::test(app = common::create)]
async fn web_responses_include_the_inspiration_header(app: Application) {
    let response = app.get("/host").await;

    response.assert_ok();
    assert!(response.header("x-inspiration").is_some());
}
```

<!-- When a single test needs custom environment variables or configuration overrides, omit the `Application` argument on `#[laravel::test]` and build the customized application from `configure()` inside the test: -->
특정 테스트에만 환경 변수나 설정 재정의가 필요하면 `#[laravel::test]`의 `Application` 인수를 생략하고 테스트 안에서 `configure()`로 맞춤 앱을 구성합니다.

```rust
#[laravel::test]
async fn disabling_the_header_skips_the_middleware() {
    let response = configure()
        .with_envs([("INSPIRE_HEADER", "false")])
        .create()
        .get("/inspire")
        .await;

    response.assert_ok();
    assert_eq!(response.header("x-inspiration"), None);
}
```

<!-- Similarly, to test a [boot check](#checks-at-boot) that should reject invalid configuration, call `.create().boot().await` directly and assert that booting fails: -->
마찬가지로 잘못된 설정을 거부하는 [boot check](#checks-at-boot)를 테스트하려면 `.create().boot().await`를 직접 호출하고 시작 실패를 검증합니다.

```rust
#[laravel::test]
async fn invalid_quotes_stop_the_application_from_booting() {
    let error = configure()
        .with_config(|config, _| {
            config.set(InspireConfig {
                header: true,
                quotes: vec!["Line one\nLine two".to_owned()],
            });
        })
        .create()
        .boot()
        .await
        .expect_err("booting should fail")
        .to_string();

    assert!(error.contains("can't be sent in a header"));
}
```

<!-- Run your package's test suite with `cargo test`. To explore additional HTTP assertions, authentication helpers, and subsystem fakes, check out the [testing guide](testing.md). -->
`cargo test`로 패키지 테스트를 실행합니다. 추가 HTTP 검증, 인증 헬퍼, 하위 시스템 페이크는 [testing guide](testing.md)를 참고하세요.
