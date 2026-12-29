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
パッケージは、再利用可能な機能でLaravelを拡張するための主要な手段です。決済プロバイダーのクライアントから、独自のルート、ビュー、データベーステーブルを備えた本格的な管理パネルまで、さまざまな機能を提供できます。

<!-- General-purpose Rust crates like `reqwest` and `chrono` work in any application by adding them to `Cargo.toml`. Laravel packages go further: they are standard Rust library crates that depend on `laravel-rust` and integrate with an application through a [service provider](#service-providers), adding configuration, services, routes, views, assets, and migrations. -->
`reqwest`や`chrono`のような汎用Rustクレートは、`Cargo.toml`に追加するだけで、どのアプリケーションでも利用できます。Laravelパッケージは、さらに踏み込んだ機能を提供します。これらは`laravel-rust`に依存する標準のRustライブラリクレートであり、[service provider](#service-providers)を通じてアプリケーションと統合し、設定、サービス、ルート、ビュー、アセット、マイグレーションを追加します。

<!-- To illustrate each piece, we'll build `example-package`, a package that serves inspiring quotes with its own configuration, service, routes, middleware, views, and stylesheet. -->
各要素を説明するために、独自の設定、サービス、ルート、ミドルウェア、ビュー、スタイルシートを備え、心を奮い立たせる名言を配信するパッケージ`example-package`を作成します。

<a name="creating-a-package"></a>
<!-- ## Creating a package -->
## Creating a package

<!-- Create a library crate with `cargo new --lib`, then add `laravel-rust` with default features disabled: -->
`cargo new --lib` でライブラリクレートを作り、既定の機能を無効にして `laravel-rust` を追加します。

```shell
cargo add laravel-rust --no-default-features
```

<!-- Because Cargo unifies enabled features across the dependency graph, keeping default features enabled in a package would force Inertia and MiniJinja onto every application that installs it. Enable `inertia` only if your package uses `laravel::inertia`, `minijinja` only if it calls the MiniJinja engine directly, and `database` if it ships [migrations](#migrations): -->
Cargo は依存関係全体で有効な機能を統合するため、パッケージで既定の機能を有効にしたままだと、導入する全アプリケーションに Inertia と MiniJinja が追加されます。`laravel::inertia` を使う場合だけ `inertia`、MiniJinja エンジンを直接呼ぶ場合だけ `minijinja`、[migrations](#migrations) を含む場合は `database` を有効にしてください。

```shell
cargo add laravel-rust --no-default-features --features database
```

<!-- Let the application choose its [database driver](database.md#drivers). To run your package's tests with SQLite, enable the driver as a development dependency: -->
アプリケーション側で[database driver](database.md#drivers)を選択できるようにします。SQLite でパッケージのテストを実行するには、ドライバを開発用の依存関係として有効にします。

```shell
cargo add --dev laravel-rust --no-default-features --features database-sqlite
```

<a name="service-providers"></a>
<!-- ## Service providers -->
## Service providers

<!-- A service provider is a struct that implements `ServiceProvider` and acts as the entry point for everything your package registers: -->
サービスプロバイダは、`ServiceProvider`を実装する構造体で、パッケージが登録するすべてのもののエントリポイントとして機能します。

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
4つのメソッドはすべて任意です。Laravelはこれらを順に呼び出します。

<!--
1. **`providers`** registers [additional service providers](#registering-additional-providers) that your package brings along. Laravel runs each added provider's `config`, `register`, and `boot` methods right after its parent's.
2. **`config`** runs on every provider to register default [configuration](#configuration). Application configuration runs afterward so application settings override package defaults.
3. **`register`** runs on every provider to bind services, routes, views, commands, and other hooks. Configuration is final at this stage, so you can inspect `app.config()` to decide what to register.
4. **`boot`** runs once during application startup, before serving requests or running commands. Use it to resolve services and perform [startup checks](#checks-at-boot).
-->
1. **`providers`** は、パッケージに含まれる[additional service providers](#registering-additional-providers)を登録します。Laravelは、追加された各プロバイダの`config`、`register`、`boot`メソッドを、それぞれの親のメソッドの直後に実行します。
2. **`config`** は、デフォルトの[configuration](#configuration)を登録するために、すべてのプロバイダで実行されます。その後にアプリケーションの設定が実行されるため、アプリケーションの設定がパッケージのデフォルト設定を上書きします。
3. **`register`** は、サービス、ルート、ビュー、コマンド、その他のフックをバインドするために、すべてのプロバイダで実行されます。この段階では設定が確定しているため、`app.config()`を確認して登録するものを決定できます。
4. **`boot`** は、アプリケーションの起動時に、リクエストの処理やコマンドの実行に先立って一度実行されます。サービスの解決と[startup checks](#checks-at-boot)の実行に使用します。

<!-- `register` cannot resolve services directly because services are constructed lazily on first use. When one service depends on another, resolve the dependency inside the service's factory, or in `boot`, which runs after every provider has finished registering. -->
サービスは初めて使用されるときに遅延生成されるため、`register`はサービスを直接解決できません。あるサービスが別のサービスに依存する場合は、そのサービスのファクトリ内、またはすべてのプロバイダの登録が完了した後に実行される`boot`で依存関係を解決します。

<a name="what-a-provider-can-add"></a>
<!-- ### What a provider can add -->
### What a provider can add

<!-- Inside `register`, `Registrar` exposes builders corresponding to the callbacks in an application's `src/app.rs`: -->
`register` 内では、`Registrar` がアプリケーションの `src/app.rs` のコールバックに対応するビルダを提供します。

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
| ビルダ | 登録するもの | `src/app.rs`での対応物 |
| --- | --- | --- |
| `routing()` | [Routes](#routes)と埋め込まれた[assets](#assets) | `with_routing` |
| `middleware()` | グローバル、`web`、`api`の[middleware](#middleware) | `with_middleware` |
| `views()` | [View](#views)の名前空間、エンジン、共有データ | `with_views` |
| `events()` | [Event listeners](events.md) | `with_events` |
| `commands()` | [Console commands](#commands) | `with_commands` |
| `schedule()` | [Scheduled tasks](#commands) | `with_schedule` |
| `ticks()` | サーバとキューワーカーで繰り返される[Ticks](tasks.md#ticks) | `with_ticks` |
| `errors()` | カスタム[error](#errors)ステータスとレンダラ | `with_errors` |
| `logging()` | カスタム[`tracing` layers](#logging) | `with_logging` |
| `head()` | デフォルトの[`<head>` tags](head.md) | `with_head` |
| `migrations()` | パッケージの[migrations](#migrations) | `with_migrations` |
| `sessions()`、`cache()`、`storage()`、`mail()`、`queue()`、`features()` | [session store](session.md#session-stores-of-your-own)、[cache store](cache.md#custom-drivers)、[storage driver](filesystem.md#custom-drivers)などのカスタムドライバ | `with_services` |

<!-- Packages cannot register [authentication guards](authentication.md#registering-a-guard); only the application registers guards via `with_auth`. -->
パッケージは[authentication guards](authentication.md#registering-a-guard)を登録できません。ガードを`with_auth`経由で登録するのはアプリケーションのみです。

<a name="registering-additional-providers"></a>
<!-- ### Registering additional providers -->
### Registering additional providers

<!-- Large packages are often split into smaller service providers by feature, or bundle supporting providers that an application shouldn't have to wire up one by one. For example, a monitoring package might split its health checks and uptime tracking into separate providers while exposing a single entry point for applications to register. You may attach those child providers from your package's `providers` method: -->
大規模なパッケージは、機能ごとに小さなサービスプロバイダに分割されたり、アプリケーション側で一つずつ設定する必要がないように、補助的なプロバイダを同梱したりすることがよくあります。たとえば、監視パッケージでは、ヘルスチェックと稼働時間の追跡を別々のプロバイダに分割しながら、アプリケーションが登録するためのエントリポイントを一つだけ公開することがあります。これらの子プロバイダは、パッケージの`providers`メソッドから追加できます。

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
利用側のアプリケーションは、`src/app.rs`に`MonitoringServiceProvider`を登録するだけで済みます。Laravelは設定が実行される前に追加されたすべてのプロバイダを収集し、追加された各プロバイダの`config`、`register`、`boot`メソッドを、それぞれの親のメソッドの直後に、追加された順序で呼び出します。子プロバイダも追加のプロバイダを登録でき、`app.providers()`には登録されたすべてのプロバイダが実行順に一覧表示されます。Laravelは、型がすでに登録されている追加プロバイダをスキップするため、2つのパッケージが同じ共有プロバイダを同梱している場合や、アプリケーションもそれを登録している場合でも、そのプロバイダは一度だけ実行されます。

<a name="custom-registrar-builders"></a>
<!-- ### Custom registrar builders -->
### Custom registrar builders

<!-- Sometimes you're building a package that other packages or the consuming application need to extend during startup. For example, a health-check package might let the application and other packages register their own checks, as Laravel lets packages add routes through `app.routing()` or commands through `app.commands()`. -->
他のパッケージや利用側のアプリケーションが起動時に拡張する必要のあるパッケージを構築する場合があります。たとえば、Laravelがパッケージに`app.routing()`を通じたルートの追加や`app.commands()`を通じたコマンドの追加を許可するように、ヘルスチェックパッケージでは、アプリケーションや他のパッケージが独自のチェックを登録できるようにすることがあります。

<!-- Inside `register` or `with_services`, calling `app.builder::<T>()` returns a mutable reference to a builder of type `T`, creating it with `T::default()` on the first call. The builder type must implement `Default + Send + Sync + 'static`. To give callers a readable method name on `Registrar`, define an extension trait in your package: -->
`register`または`with_services`内で`app.builder::<T>()`を呼び出すと、型`T`のビルダへの可変参照が返されます。初回の呼び出し時には、`T::default()`でビルダが作成されます。ビルダの型は`Default + Send + Sync + 'static`を実装する必要があります。呼び出し側が`Registrar`上で読みやすいメソッド名を使えるようにするには、パッケージ内で拡張トレイトを定義します。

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
他のパッケージや利用側のアプリケーションは、`RegistersHealthChecks`をインポートし、`register`メソッドまたは`with_services`コールバック内でチェックを登録できます。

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
すべてのサービスプロバイダと`with_services`コールバックの実行が完了すると、Laravelは各ビルダをその型のシングルトンサービスとしてコンテナに登録します（アプリケーションが`app.instance`、`app.singleton`、または`app.bind`でその型を明示的に置き換えた場合を除きます）。サービスファクトリまたは`boot`内で解決するか、`Inject<HealthChecks>`を使用してルートハンドラに注入できます。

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
> Laravelは、登録中に何かが`app.builder::<T>()`を呼び出した場合にのみビルダをバインドします。アプリケーションがチェックを登録していない場合でも、コンテナで`HealthChecks`を利用できるようにするには、パッケージ自体の`register`メソッド内で`app.health_checks()`を呼び出してください。

<a name="installing-a-package"></a>
<!-- ## Installing a package -->
## Installing a package

<!-- Installing a Laravel package into an application takes two explicit steps: adding the crate to your `Cargo.toml` and registering its service provider in `src/app.rs`. Registering providers explicitly keeps your application's startup sequence transparent and lets you see every package your application loads in one place. -->
Laravel パッケージの導入は、`Cargo.toml` へのクレート追加と `src/app.rs` でのサービスプロバイダ登録という 2 段階です。明示的な登録により起動順序が明確になり、読み込まれる全パッケージを 1 か所で確認できます。

<a name="adding-the-crate"></a>
<!-- ### Adding the crate -->
### Adding the crate

<!-- From your application's root directory, add the package using `cargo add`: -->
アプリケーションのルートディレクトリで `cargo add` を使ってパッケージを追加します。

```shell
cargo add example-package
```

<!-- Cargo resolves the latest compatible version and adds the crate under `[dependencies]` in your `Cargo.toml`: -->
Cargo は互換性のある最新バージョンを解決し、`Cargo.toml` の `[dependencies]` に追加します。

```toml
[dependencies]
example-package = "0.1.0"
```

<!-- When developing a package locally alongside an application, you can point Cargo directly at your local checkout instead using `cargo add --path ../example-package`. -->
アプリケーションと並行してローカルで開発する場合は、`cargo add --path ../example-package` でローカルのチェックアウトを直接指定できます。

<a name="enabling-package-features"></a>
<!-- ### Enabling package features -->
### Enabling package features

<!-- To keep compile times fast and binaries small, packages often place optional capabilities (for example, a `pdf` feature for exporting quotes as PDFs) behind Cargo features so applications only compile what they actually use. You can enable optional features when adding the package: -->
コンパイル時間を短く、バイナリを小さく保つために、パッケージではオプションの機能（たとえば、引用をPDFとしてエクスポートするための`pdf`機能）をCargoのフィーチャーで有効化する形にして、アプリケーションが実際に使用するものだけをコンパイルできるようにすることがよくあります。パッケージを追加するときに、オプションのフィーチャーを有効にできます。

```shell
cargo add example-package --features pdf
```

<!-- Or enable them directly in `Cargo.toml`: -->
または `Cargo.toml` で直接有効にします。

```toml
[dependencies]
example-package = { version = "0.1.0", features = ["pdf"] }
```

<!-- You do not need to manually enable any `laravel-rust` features that a package depends on; Cargo merges the package's required features with your application's automatically during compilation. -->
パッケージが依存する `laravel-rust` の機能を手動で有効にする必要はありません。Cargo はコンパイル時、必要な機能をアプリケーション側と自動統合します。

<a name="registering-the-provider"></a>
<!-- ### Registering the provider -->
### Registering the provider

<!-- Adding a crate to `Cargo.toml` makes its types available to import, but it does not wire anything into your application yet. To activate the package's configuration defaults, services, routes, views, middleware, and migrations, register its service provider in `src/app.rs` using `with_providers`: -->
`Cargo.toml` への追加により型をインポートできるようになりますが、まだアプリには組み込まれません。既定設定、サービス、ルート、ビュー、ミドルウェア、マイグレーションを有効にするには、`src/app.rs` で `with_providers` にサービスプロバイダを登録します。

```rust
use laravel::Application;

Application::configure()
    .with_providers(|providers| {
        providers.add(example_package::InspireServiceProvider);
    })
```

<!-- Providers execute in the order they are added, so if two providers bind the same service or setting, the later provider overrides the earlier one. Regardless of where `with_providers` appears in your `Application::configure()` chain, your application's own callbacks (`with_config`, `with_services`, `with_routing`, `with_middleware`, and so on) always run after all providers, ensuring your application can always customize or replace any package default. -->
プロバイダは追加順に実行され、同じサービスや設定を登録すると後のプロバイダが上書きします。`Application::configure()` チェーン内の `with_providers` の位置にかかわらず、アプリ自身のコールバック（`with_config`、`with_services`、`with_routing`、`with_middleware` など）は全プロバイダの後に実行されるため、パッケージの既定値を常に変更・置換できます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Most packages need to expose configurable settings such as API keys, feature toggles, or default behaviors. Inside your package, define a public [configuration section](configuration.md#your-own-config-sections) struct by deriving `Section`, and annotate its fields with `#[env(..)]` attributes so applications can configure them through environment variables: -->
多くのパッケージは API キー、機能の切り替え、既定動作などの設定を公開します。パッケージ内で `Section` を derive する公開 [configuration section](configuration.md#your-own-config-sections) 構造体を定義し、フィールドに `#[env(..)]` を付けると、アプリから環境変数で設定できます。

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
Laravel はアプリの `app` クレート内の `#[derive(Section)]` を自動検出しますが、パッケージではサービスプロバイダの `config` から有効にします。`ServiceProvider::config` 内で `config.discover(env!("CARGO_CRATE_NAME"), env)` を呼ぶと、パッケージ内の全 derive セクションを環境から読み込みます。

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
`Section` の derive を使わず Rust で設定セクションを組み立てる場合は、プロバイダの `config` 内で `config.set(..)` に直接登録できます。

<!-- Because every package provider's `config` method runs before the application's own `with_config` callback, an application that installs your package can override individual fields in `src/app.rs` while keeping the rest of your package's defaults intact. Derive `Clone` on your section struct so consuming applications can mutate it with `section_mut`: -->
全パッケージプロバイダの `config` はアプリの `with_config` より先に動くため、アプリは他の既定値を保ったまま `src/app.rs` で個別フィールドを上書きできます。`section_mut` で変更できるよう、セクション構造体で `Clone` を derive してください。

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
パッケージの [services](container.md) は `register` 内に登録します。次は `InspireConfig` で初期化した `Quotes` シングルトンを登録します。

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
シングルトンのファクトリは初回解決時に遅延実行されるため、常に最終的なアプリ設定を参照します。

<!-- You may also define services using [`#[singleton]` or `#[bind]`](container.md#service-functions) and call `app.discover` to register all attribute-based services, command functions, listeners, and scheduled tasks in your crate at once: -->
[`#[singleton]` or `#[bind]`](container.md#service-functions) でサービスを定義し、`app.discover` を呼んで、クレート内の属性ベースのサービス、コマンド関数、リスナ、予約タスクをまとめて登録することもできます。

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
アプリは `Inject<Quotes>` でサービスを注入し、または `with_services` で置換できます。

<a name="routes"></a>
<!-- ## Routes -->
## Routes

<!-- Register routes in the `web` or `api` group through `app.routing()`: -->
`app.routing()` を使い、`web` または `api` グループにルートを登録します。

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
ルートハンドラーを`pub`にしてください。[routes are identified by their handlers](routing.md#routes-are-identified-by-their-handlers)のため、アプリケーションはハンドラーのパス（たとえば、`route!(example_package::inspire)?`）を介してパッケージのルートにリンクします。

<a name="middleware"></a>
<!-- ## Middleware -->
## Middleware

<!-- Your package can add global, `web`, or `api` [middleware](middleware.md) through `app.middleware()` inside its service provider's `register` method. Because every provider's `config` method and the application's `with_config` callback have already run by the time `register` executes, you can inspect the final `InspireConfig` and attach `AddInspiration` only when `header` is enabled: -->
パッケージはプロバイダの `register` 内で `app.middleware()` を使い、グローバル、`web`、`api` の [middleware](middleware.md) を追加できます。`register` が実行される時点では全プロバイダの `config` とアプリの `with_config` が完了しているため、最終的な `InspireConfig` を調べ、`header` が有効な場合だけ `AddInspiration` を付加できます。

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
利用するアプリの `with_middleware` は全プロバイダの後に実行されるため、`src/app.rs` で `web.remove::<AddInspiration>()` を使いパッケージのミドルウェアを削除することもできます。

<a name="views"></a>
<!-- ## Views -->
## Views

<!-- Because a deployed Laravel application is a single binary without your package's source tree, embed package templates using `laravel::embed!` (resolved relative to your package's `Cargo.toml`) and register them under a namespace: -->
デプロイした Laravel アプリはパッケージのソースツリーを持たない単一バイナリなので、`laravel::embed!` でテンプレートを埋め込み、名前空間に登録します。パスはパッケージの `Cargo.toml` を基準に解決します。

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.views().namespace("inspire", laravel::embed!("resources/views"));
}
```

<!-- Render namespaced views with `view("inspire::quote", data! { quote })`. Applications can override any package view by placing a file at `resources/views/vendor/inspire/quote.html`. -->
名前空間付きビューは `view("inspire::quote", data! { quote })` で描画します。アプリは `resources/views/vendor/inspire/quote.html` にファイルを置いて上書きできます。

<!-- Your package does not need to enable the `minijinja` feature for `.html` views in production, since the application provides the engine. Enable it in dev-dependencies for your package's own tests: -->
本番の `.html` ビューはアプリがエンジンを提供するため、パッケージ側で `minijinja` 機能を有効にする必要はありません。パッケージ自身のテストでは開発依存関係として有効にしてください。

```shell
cargo add --dev laravel-rust --no-default-features --features minijinja
```

<!-- In debug builds, Laravel reads embedded files directly from your package directory so template edits appear without recompiling (adding a new file still requires a rebuild). -->
デバッグビルドではパッケージのディレクトリから埋め込みファイルを直接読むため、テンプレート編集は再コンパイルせず反映されます。新しいファイルの追加には再ビルドが必要です。

<a name="assets"></a>
<!-- ## Assets -->
## Assets

<!-- Embed stylesheets, scripts, and images with `laravel::embed!` and register them via `app.routing().assets(..)`. Laravel serves them under `/vendor/<namespace>/<path>`: -->
スタイルシート、スクリプト、画像を `laravel::embed!` で埋め込み、`app.routing().assets(..)` で登録します。Laravel は `/vendor/<namespace>/<path>` で配信します。

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.routing().assets("inspire", laravel::embed!("public"));
}
```

<!-- Reference package assets using [`vendor_asset`](urls.md#package-assets) in Rust or templates: -->
Rust やテンプレートから [`vendor_asset`](urls.md#package-assets) でパッケージのアセットを参照します。

```html
<link rel="stylesheet" href="{{ vendor_asset("inspire", "inspire.css") }}">
```

<!-- Laravel appends a content hash query string (`/vendor/inspire/inspire.css?id=34b6aba9…`) for cache busting. Applications can override any asset by placing a replacement file in `public/vendor/inspire/`. -->
Laravel はキャッシュ更新のため、内容のハッシュをクエリ文字列（`/vendor/inspire/inspire.css?id=34b6aba9…`）として追加します。アプリは `public/vendor/inspire/` に代替ファイルを置いてアセットを上書きできます。

<a name="building-assets-with-vite"></a>
<!-- ### Building assets with Vite -->
### Building assets with Vite

<!-- If your package compiles JavaScript or CSS with Vite, build the assets before publishing, include the built directory in your published crate, and embed it with `laravel::embed!` so consuming applications do not need Node or Vite. -->
Vite で JavaScript や CSS をコンパイルする場合、公開前にアセットをビルドし、公開するクレートにビルド先ディレクトリを含めて `laravel::embed!` で埋め込んでください。利用側のアプリで Node や Vite が不要になります。

<!-- For a single entry point, this Vite 8 configuration outputs deterministic filenames (`dist/app.js` and `dist/style.css`): -->
エントリーポイントが 1 つの場合、次の Vite 8 設定は固定名（`dist/app.js` と `dist/style.css`）で出力します。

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
JavaScript のエントリーポイントで CSS をインポートし（`import '../css/app.css'`）、フォントと画像の相対 URL を正しく解決するよう `base` を `/vendor/<namespace>/` に設定します。ビルドディレクトリを登録し、ビューからアセットにリンクします。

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
`embed!` はアプリがパッケージをコンパイルする際にビルド済みファイルを読むため、`.gitignore` で除外していても、`Cargo.toml` には `dist/**` を明示的に含めてください。

```toml
[package]
include = ["src/**", "resources/views/**", "dist/**", "Cargo.toml", "README.md", "LICENSE"]
```

<!-- Before running `cargo publish`, build your frontend bundle with `npx vite build` and run `cargo package --list` to print every file Cargo will include in the published `.crate` archive. Confirm that `dist/app.js`, `dist/style.css`, and your views appear in the output (and that `node_modules/` does not): -->
`cargo publish` の前に `npx vite build` でフロントエンドをビルドし、`cargo package --list` で公開する `.crate` アーカイブの全ファイルを確認します。`dist/app.js`、`dist/style.css`、ビューがあり、`node_modules/` がないことを確認してください。

```shell
npx vite build
cargo package --list
```

<a name="migrations"></a>
<!-- ## Migrations -->
## Migrations

<!-- Packages that store database tables can ship [migrations](migrations.md) and register them via `app.migrations()`. Running `migrate` in an application executes package and application migrations together in filename order: -->
データベーステーブルを保存するパッケージは、[migrations](migrations.md)を同梱し、`app.migrations()`経由で登録できます。アプリケーションで`migrate`を実行すると、パッケージとアプリケーションのマイグレーションがファイル名順にまとめて実行されます。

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
`laravel::db::migrations!`はコンパイル時に`database/migrations`ディレクトリをスキャンするため、そのディレクトリを監視するよう指示しない限り、Cargoは新しく追加されたマイグレーションファイルを自動的に検出しません。マイグレーションファイルが追加、編集、または名前変更されるたびにCargoが再コンパイルするよう、パッケージクレートのルートに`build.rs`ファイルを追加してください。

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
パッケージは独自の [console commands](console.md#writing-commands) を登録し、プロバイダの導入と同時に CLI コマンドを提供できます。`#[command]` でコマンド関数を定義し、必要なサービスを `Inject<T>` で注入します。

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
`#[command]` 関数の登録にはプロバイダの `register` で `app.discover(env!("CARGO_CRATE_NAME"))` を呼びます。または `app.commands().add::<ListQuotes>()` で [command structs](console.md#command-structs) を明示登録します。アプリが同名のコマンドを定義すると、パッケージ側のコマンドを上書きします。

<!-- If your package needs to run recurring background work, you can also register [scheduled tasks](scheduling.md) inside your service provider's `register` method via `app.schedule()`: -->
定期的なバックグラウンド処理が必要なら、プロバイダの `register` 内で `app.schedule()` を使い [scheduled tasks](scheduling.md) も登録できます。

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
予約したパッケージタスクは、利用するアプリのスケジューラ実行時に自動で実行されます。

<a name="errors"></a>
<!-- ## Errors -->
## Errors

<!-- Attach HTTP status codes to your package's domain errors using [`#[derive(Status)]`](errors.md#errors-with-their-own-status) so consuming applications do not have to map each error manually: -->
[`#[derive(Status)]`](errors.md#errors-with-their-own-status) でパッケージのドメインエラーに HTTP ステータスを付けると、利用するアプリで各エラーを手動対応付けする必要がなくなります。

```rust
use laravel::errors::Status;

#[derive(Debug, thiserror::Error, Status)]
#[error("The card was declined.")]
#[status(402)]
pub struct CardDeclined;
```

<!-- For additional error handling, use `app.errors()` inside your service provider's `register` method (which exposes the same `Errors` builder as an application's `with_errors`). For example, a billing package might suppress logging for expected declines, keep sensitive payment fields out of flashed old input, and render a structured JSON response for API requests: -->
追加のエラー処理にはプロバイダの `register` 内で `app.errors()` を使います。アプリの `with_errors` と同じ `Errors` ビルダです。たとえば決済パッケージは、想定内の拒否を記録せず、フラッシュされる以前の入力から機密決済フィールドを除き、API リクエストに構造化 JSON を返せます。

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
アプリの `with_errors` は全プロバイダの後に動くため、同じエラー型ではアプリのステータスマッピングとレンダラーが常に優先します。

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- Packages can attach custom `tracing` layers (like an error tracker or telemetry exporter) through `app.logging()`: -->
パッケージは、`app.logging()`を通じてカスタムの`tracing`レイヤー（エラートラッカーやテレメトリーエクスポーターなど）を追加できます。

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    if app.config().section::<TelemetryConfig>().enabled {
        app.logging().layer(telemetry_layer());
    }
}
```

<!-- To learn how to build and filter custom `tracing` layers, check out [sending logs elsewhere](logging.md#sending-logs-elsewhere) in the logging guide. -->
独自 `tracing` レイヤーの作成とフィルタリングについては、ログガイドの [sending logs elsewhere](logging.md#sending-logs-elsewhere) を参照してください。

<a name="checks-at-boot"></a>
<!-- ## Checks at boot -->
## Checks at boot

<!-- Returning an error from `boot` prevents the application from starting, catching misconfigurations at deploy time rather than on the first request: -->
`boot` がエラーを返すとアプリの起動を止め、最初のリクエストではなくデプロイ時に設定ミスを発見できます。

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
起動エラーにはプロバイダ名が含まれ、問題のパッケージをすぐ特定できます。`boot` はこのような起動時チェックに使い、登録は `register`、サービス初期化はサービスファクトリで行ってください。

<a name="testing-packages"></a>
<!-- ## Testing packages -->
## Testing packages

<!-- Place your package's integration tests in the `tests/` directory at the root of your package crate (for example, `tests/package.rs`). Because Cargo compiles files in `tests/` as separate crates, your tests exercise your package through its public API as a consuming application will. -->
パッケージの統合テストは、パッケージクレートのルートにある`tests/`ディレクトリに配置してください（たとえば、`tests/package.rs`）。Cargoは`tests/`内のファイルを個別のクレートとしてコンパイルするため、テストでは、パッケージを利用するアプリケーションと同じように、公開APIを通じてパッケージを検証します。

<!-- If only your tests need a Laravel feature, enable it with `--dev` so applications that install your package don't have to compile it. For example, to render `.html` views in your tests, enable `minijinja`: -->
Laravelの機能がテストでのみ必要な場合は、`--dev`を使って有効にすることで、パッケージをインストールするアプリケーションがその機能をコンパイルせずに済みます。例えば、テストで`.html`ビューをレンダリングするには、`minijinja`を有効にします：

```shell
cargo add --dev laravel-rust --no-default-features --features minijinja
```

<!-- Unlike an application, a package does not have a `src/app.rs` or `src/testing.rs`. Instead, define `configure` and `create` helpers in `tests/package.rs` that build a minimal test application with `for_testing(env!("CARGO_MANIFEST_DIR"))` and register your service provider, then pass `create` to `#[laravel::test(app = create)]`: -->
パッケージには `src/app.rs` や `src/testing.rs` がありません。代わりに `tests/package.rs` に `configure` と `create` ヘルパを定義し、`for_testing(env!("CARGO_MANIFEST_DIR"))` で最小のテストアプリを構築してプロバイダを登録し、`#[laravel::test(app = create)]` に `create` を渡します。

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
`#[laravel::test(app = create)]` はテストごとに `create()` を呼び、新しい暗号鍵と未設定項目のメモリ内フォールバックで `testing` 環境の独立したアプリを起動します。単一の起動済み `Application` を共有せず、ヘルパを抽出してください。各テストに専用アプリを与えることで、セッション、キャッシュ、時計、フェイク、設定変更を隔離して安全に並列実行できます。

<!-- Returning an `ApplicationBuilder` from `configure()` gives you one place to set shared test defaults, such as `.with_envs(..)` for test environment variables, `.refresh_database()` for packages that ship [migrations](#migrations), or host application routes via `.with_routing(..)` to verify package middleware and injected services: -->
`configure()` が `ApplicationBuilder` を返せば、環境変数用の `.with_envs(..)`、[migrations](#migrations) を提供するパッケージ向けの `.refresh_database()`、ミドルウェアやサービスを検証するホスト側ルート用の `.with_routing(..)` など、共通の既定値を 1 か所に設定できます。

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
テストが `tests/` の複数ファイルに増えると、それぞれが独立したクレートになります。`configure()` と `create()` を `tests/common/mod.rs` の `pub` 関数に移し、各ファイルに `mod common;` を宣言して `#[laravel::test]` に `common::create` を渡します。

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
単一のテストで環境変数や設定を変える場合は、`#[laravel::test]` の `Application` 引数を省略し、テスト内で `configure()` から専用のアプリを作ります。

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
同様に、不正な設定を拒否する [boot check](#checks-at-boot) は、`.create().boot().await` を直接呼んで起動が失敗することを検証します。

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
`cargo test` でパッケージのテストを実行します。追加の HTTP アサーション、認証ヘルパ、サブシステムのフェイクについては [testing guide](testing.md) を参照してください。
