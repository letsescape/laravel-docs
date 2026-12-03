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
多くのアプリケーションには、一度生成して各所で使う値があります。決済プロバイダーのクライアント、税率を知る計算器、データベースから読み込んだ設定のキャッシュなどです。ハンドラーごとに生成するのは無駄で、すべての関数を通して渡すのも手間がかかります。サービスコンテナはこうした値を保持します。一度登録すると、Laravel が初めて必要になったときに生成し、型を指定して要求するすべてのハンドラーが同じインスタンスを受け取ります。

<!-- Many Rust frameworks keep shared values in a single application state struct, such as Axum's `State`, which every handler receives whole. Laravel registers each service on its own instead. A handler asks for just the services it uses, such as `Inject<Stripe>`, and a service that nothing asks for is never built. -->
多くの Rust フレームワークは、Axum の `State` のような単一のアプリケーション状態構造体に共有値をまとめ、各ハンドラーが全体を受け取ります。Laravel ではサービスを個別に登録します。ハンドラーは `Inject<Stripe>` のように使用するサービスだけを要求し、どこからも要求されないサービスは生成されません。

<!-- A handler that takes `Inject<Stripe>` doesn't need to know where the API key comes from or how the client is built. And in tests, you may [swap the service](testing.md#swapping-services) for a fake without changing the handler. -->
`Inject<Stripe>` を受け取るハンドラーは、API キーの取得元やクライアントの生成方法を知る必要がありません。テストでは、ハンドラーを変更せずに [swap the service](testing.md#swapping-services) でサービスをフェイクに置き換えられます。

<!-- Laravel registers its own services, such as the database, the cache, and the mailer, and you reach them through helpers such as `laravel::mail::to(..)`. You'll use the container for the services your application adds. -->
Laravel はデータベース、キャッシュ、メーラーなどの独自サービスを登録し、`laravel::mail::to(..)` などのヘルパーから利用できます。アプリケーションで追加するサービスにはコンテナを使います。

<!-- Reserve the container for types that hold configuration, external clients, shared state, or a [trait contract](#trait-contracts) you want to swap in tests. Stateless domain logic, such as placing an order or building an export, doesn't need an empty struct registered as a singleton. Write plain `pub async fn` functions in a module such as `src/orders.rs` instead, and call your models, helpers such as `laravel::mail::to(..)`, or [`laravel::resolve`](#anywhere-else) directly from them. -->
コンテナは、設定、外部クライアント、共有状態、テストで差し替える [trait contract](#trait-contracts) を持つ型に使います。注文処理やエクスポート生成のような状態を持たないドメインロジックには、空の構造体をシングルトン登録する必要はありません。`src/orders.rs` などのモジュールに通常の `pub async fn` 関数を定義し、モデル、`laravel::mail::to(..)` などのヘルパー、[`laravel::resolve`](#anywhere-else) を直接呼び出してください。

<a name="registering-services"></a>
<!-- ## Registering services -->
## Registering services

<!-- Say your application charges cards through Stripe. The client needs your Stripe key, which a [configuration section](configuration.md#your-own-config-sections) reads from the environment. This file defines the client and its configuration section: -->
アプリケーションが Stripe でカード決済を処理するとします。クライアントには Stripe キーが必要で、[configuration section](configuration.md#your-own-config-sections) が環境から読み取ります。次のファイルでクライアントとその設定セクションを定義します。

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
`src/app.rs` の `with_services` でサービスを登録します。`singleton` は、サービスが初めて要求されたときに実行する非同期ファクトリーを登録します。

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
これで、どのハンドラーでも `Inject<Stripe>` を受け取れます。ファクトリーはコンテナを受け取るため、`app.config()` で設定を読み取れます。戻り値は `laravel::Result` なので `?` を使用できます。失敗すると要求元のコードにエラーが返され、次のリクエストで再試行されます。

<!-- When a service needs nothing from your configuration or other services, you may build it yourself and register the finished value with `instance`. This `Pricing` calculator only needs your tax rate: -->
サービスが設定や他のサービスを必要としない場合は、自分で生成した完成済みの値を `instance` で登録できます。次の `Pricing` 計算器には税率だけが必要です。

```rust
// src/app.rs
use crate::services::pricing::Pricing;

app.instance(Pricing::new(0.07));
```

<!-- Handlers then take `Inject<Pricing>`, the same as for a service built by a factory. To build a new service every time something asks for it, use `bind`, as [Building a fresh service each time](#building-a-fresh-service-each-time) describes. -->
ハンドラーでは、ファクトリーで生成したサービスと同様に `Inject<Pricing>` を受け取ります。要求するたびに新しいサービスを生成するには、[Building a fresh service each time](#building-a-fresh-service-each-time) で説明する `bind` を使用します。

> [!NOTE]
> `Arc<Stripe>` ではなく、`Stripe` のようにサービス自体を登録してください。コンテナがすでに一つのインスタンスを共有し、`Inject<Stripe>` は `Stripe` として登録された値を探します。`Arc<T>` は [depend on other services](#depending-on-other-services) のように他のサービスへ依存するサービスのフィールドで使います。

<a name="building-a-fresh-service-each-time"></a>
<!-- ### Building a fresh service each time -->
### Building a fresh service each time

<!-- `singleton` builds one service and shares it with every request, which suits a payment client or anything else that works the same for every request. When a service needs something from the current request, such as the tenant or the logged-in user, register it with `bind` instead. Its factory runs every time something asks for the service, inside the request that asks, so it may read that request's [context values](context.md#adding-to-the-context). This `TenantReports` service is built for the tenant the current request belongs to: -->
`singleton` は一つのサービスを生成して全リクエストで共有するため、決済クライアントなど、リクエストに関係なく同じ動作をするサービスに適しています。テナントやログインユーザーなど、現在のリクエストの情報が必要な場合は `bind` で登録します。要求されるたびに、そのリクエスト内でファクトリーが実行されるため、[context values](context.md#adding-to-the-context) を読み取れます。次の `TenantReports` サービスは、現在のリクエストが属するテナント向けに生成されます。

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
[trait contract](#trait-contracts) には `bind_as` を使います。毎回新規生成するサービスを `src/app.rs` ではなくそのコードの近くで登録するには、[`#[bind]` attribute](#service-functions) を使用します。

<a name="depending-on-other-services"></a>
<!-- ### Depending on other services -->
### Depending on other services

<!-- Services often need other services. A checkout, for example, needs Stripe to take payments. Keep the other service in an `Arc<T>` field: -->
サービスは他のサービスを必要とすることがよくあります。たとえば、チェックアウトでは決済のために Stripe が必要です。他のサービスは `Arc<T>` フィールドに保持します。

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
ファクトリー内でコンテナから他のサービスを解決します。`resolve` はフィールドにそのまま保持できる `Arc<T>` を返します。

```rust
// src/app.rs
app.singleton(async |app| {
    let stripe = app.resolve::<Stripe>().await?;

    Ok(Checkout::new(stripe))
});
```

<!-- `Checkout` shares the same `Stripe` as every handler that takes `Inject<Stripe>`. -->
`Checkout` は、`Inject<Stripe>` を受け取るすべてのハンドラーと同じ `Stripe` を共有します。

<a name="trait-contracts"></a>
<!-- ### Trait contracts -->
### Trait contracts

<!-- Sometimes you'd like code to use a service without naming its implementation. Say your application looks up addresses through a geocoder. It uses Mapbox today, but you might move to Google Maps later. Register the geocoder under a trait contract, and your handlers ask for `Inject<dyn Geocoder>`. Switching to Google Maps then changes one registration and no handlers. -->
実装名を指定せずにサービスを利用したい場合があります。ジオコーダーで住所を検索するアプリケーションが、現在は Mapbox を使い、将来 Google Maps に移行する可能性があるとします。トレイト契約でジオコーダーを登録し、ハンドラーは `Inject<dyn Geocoder>` を要求します。Google Maps への移行時には一つの登録を変更するだけで、ハンドラーの変更は不要です。

<!-- Rust can't call `async fn` trait methods through `dyn Trait`, so add the `async-trait` crate to your `Cargo.toml` and put `#[async_trait]` on the trait and on each implementation: -->
Rust は `dyn Trait` を通して `async fn` トレイトメソッドを呼べないため、`Cargo.toml` に `async-trait` クレートを追加し、トレイトと各実装に `#[async_trait]` を付けます。

```toml
[dependencies]
async-trait = "0.1"
```

<!-- Define the contract: -->
契約を定義します。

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
次に Mapbox 用の実装を定義します。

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
ファクトリーがサービスを `Arc<dyn Geocoder>` として返す `singleton_as` で登録します。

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
これでハンドラーは Mapbox 自体ではなく契約を要求できます。次のハンドラーは、どのサービスが応答するかを知らずに住所を検索します。

```rust
use laravel::prelude::*;

use crate::services::geocoder::Geocoder;

pub async fn show(geocoder: Inject<dyn Geocoder>) -> laravel::Result<String> {
    let place = geocoder.locate("1600 Pennsylvania Ave NW, Washington, DC").await?;

    Ok(format!("{}, {}", place.latitude, place.longitude))
}
```

<!-- To move to Google Maps, implement `Geocoder` for a `GoogleMaps` service and change the registration. The handlers stay as they are. If you also register `Mapbox` itself, register the contract separately: the container never binds a struct's traits on its own. For a value you've already built, use `instance_as`. -->
Google Maps に移行するには、`GoogleMaps` サービスに `Geocoder` を実装して登録を変更します。ハンドラーはそのまま使えます。`Mapbox` 自体も登録する場合、契約は別途登録してください。コンテナは構造体のトレイトを自動ではバインドしません。すでに生成した値には `instance_as` を使います。

<!-- Contracts make your tests simpler too. In a test, you may swap in a fake geocoder that returns fixed coordinates, so your tests never call Mapbox, and Mapbox needs no test-only code of its own. The testing guide's [swapping services](testing.md#swapping-services) section shows how, with `swap_as`. -->
契約を使うとテストも簡単になります。固定座標を返すフェイクのジオコーダーに差し替えることで、テストから Mapbox を呼ぶ必要がなくなり、Mapbox 自体にもテスト専用コードが不要になります。テストガイドの [swapping services](testing.md#swapping-services) では `swap_as` を使う方法を説明しています。

<a name="replacing-a-service"></a>
<!-- ### Replacing a service -->
### Replacing a service

<!-- Registering the same type again replaces the earlier registration. Your application's services register after every package's, so you may replace a package's service, such as a `Stripe` client from a billing package, with your own: -->
同じ型を再登録すると、以前の登録が置き換わります。アプリケーションのサービスはすべてのパッケージの後に登録されるため、課金パッケージの `Stripe` クライアントなど、パッケージのサービスを独自のものに置き換えられます。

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
`src/app.rs` にサービスを登録するたびにファクトリーが増え、ファイルが長くなります。`#[singleton]` と `#[bind]` 属性を使うと、サービスのコードの近くで登録できます。非同期関数に `#[singleton]` を付けると、その戻り値のサービスを生成するファクトリーになります。ハンドラーと同様に、必要な設定セクションを `Section<T>`、他のサービスを `Inject<T>` として引数に受け取ります。

<!-- This function registers the same `Stripe` service, from `src/services/stripe.rs`: -->
次の関数は、`src/services/stripe.rs` から同じ `Stripe` サービスを登録します。

```rust
// src/services/stripe.rs
use laravel::container::singleton;

#[singleton]
async fn stripe(config: Section<StripeConfig>) -> laravel::Result<Stripe> {
    Ok(Stripe::new(&config.key))
}
```

<!-- To [build a fresh service each time](#building-a-fresh-service-each-time) something asks for it, use `#[bind]` instead: -->
要求するたびに [build a fresh service each time](#building-a-fresh-service-each-time) のように新しいサービスを生成するには、`#[bind]` を使用します。

```rust
// src/services/reports.rs
use laravel::container::bind;

#[bind]
async fn tenant_reports() -> laravel::Result<TenantReports> {
    Ok(TenantReports::new(laravel::context::get("tenant")))
}
```

<!-- Laravel finds these services on its own, so you don't register them in `src/app.rs`. They may live in any module, as long as the module is declared, such as with `pub mod services;` in `src/lib.rs`. Rust only compiles declared modules, so Laravel never sees a service in a file you haven't declared. -->
Laravel はこれらのサービスを自動で見つけるため、`src/app.rs` への登録は不要です。`src/lib.rs` の `pub mod services;` のようにモジュールが宣言されていれば、どのモジュールに配置しても構いません。Rust は宣言されたモジュールだけをコンパイルするため、未宣言のファイル内のサービスは Laravel から見えません。

<!-- To register the service under a [trait contract](#trait-contracts) too, name the contract with `as`. This function registers the Mapbox geocoder from that section, in place of its `singleton_as` call in `src/app.rs`: -->
[trait contract](#trait-contracts) としても登録するには、`as` で契約名を指定します。次の関数は、その節の Mapbox ジオコーダーを登録し、`src/app.rs` の `singleton_as` 呼び出しを置き換えます。

```rust
// src/services/mapbox.rs
use laravel::container::singleton;

#[singleton(as = dyn Geocoder)]
async fn mapbox(config: Section<MapboxConfig>) -> laravel::Result<Mapbox> {
    Ok(Mapbox::new(&config.token))
}
```

<!-- Handlers that take `Inject<dyn Geocoder>` and handlers that take `Inject<Mapbox>` now share the same instance. -->
これで、`Inject<dyn Geocoder>` を受け取るハンドラーと `Inject<Mapbox>` を受け取るハンドラーは、同じインスタンスを共有します。

<a name="using-services"></a>
<!-- ## Using services -->
## Using services

<a name="in-handlers"></a>
<!-- ### In handlers -->
### In handlers

<!-- Handlers take an `Inject<T>` argument, which dereferences to the service: -->
ハンドラーは、サービスへ逆参照できる `Inject<T>` 引数を受け取ります。

```rust
use laravel::prelude::*;

use crate::services::stripe::Stripe;

pub async fn store(stripe: Inject<Stripe>) -> laravel::Result<Redirect> {
    stripe.charge(2_000).await?;

    Ok(Redirect::back())
}
```

<!-- [Middleware functions](middleware.md#middleware-arguments), [jobs](queues.md), [listeners](events.md), and [console commands](console.md) take services as `Inject<T>` arguments the same way. -->
[Middleware functions](middleware.md#middleware-arguments)、[jobs](queues.md)、[listeners](events.md)、[console commands](console.md) も、同じように `Inject<T>` 引数でサービスを受け取ります。

<a name="anywhere-else"></a>
<!-- ### Anywhere else -->
### Anywhere else

<!-- Code without handler arguments, such as a scheduled task or the closure given to [`once`](context.md#memoizing-with-once), can call `laravel::resolve`. Resolving may build the service, so `.await` it: -->
スケジュールタスクや [`once`](context.md#memoizing-with-once) に渡すクロージャーなど、ハンドラー引数を持たないコードからは `laravel::resolve` を呼べます。解決時にサービスを生成する可能性があるため、`.await` してください。

```rust
use crate::services::stripe::Stripe;

pub async fn charge_monthly_fee() -> laravel::Result<()> {
    let stripe = laravel::resolve::<Stripe>().await?;

    stripe.charge(1_000).await
}
```

<!-- `laravel::resolve` works anywhere your application runs: in requests, commands, jobs, boot hooks, and tests. -->
`laravel::resolve` は、リクエスト、コマンド、ジョブ、起動フック、テストなど、アプリケーションが動作するあらゆる場所で使えます。

<a name="when-the-application-boots"></a>
<!-- ### When the application boots -->
### When the application boots

<!-- Laravel builds each service the first time something uses it, not when the application boots. If a factory fails, such as when its server is down, the first request that needs the service fails. To build a service at boot instead, resolve it in a `booted` callback in `src/app.rs`. The callback runs once, after every package's provider boots, and an error from it stops the application from booting: -->
Laravel はアプリケーション起動時ではなく、最初に使うときに各サービスを生成します。サーバー停止などでファクトリーが失敗すると、そのサービスを必要とする最初のリクエストが失敗します。起動時に生成するには、`src/app.rs` の `booted` コールバックで解決します。コールバックは全パッケージのプロバイダーが起動した後に一度実行され、エラーが発生するとアプリケーションの起動が停止します。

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
シングルトンはアプリケーションの実行中ずっと全リクエストで使われ、`Inject<T>` は `Arc` と同様に各リクエストへ共有参照を渡します。そのため、サービスのフィールドには全リクエストで共有する値を保持し、一つのリクエスト固有の情報は保持しません。現在のユーザーなどのリクエスト単位の値は、メソッドに渡してください。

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
ハンドラーからログインユーザーを渡すため、二人の顧客が同時にチェックアウトしても、互いの情報が見えることはありません。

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
`orders` は、すべてのリクエストにわたってサービスが受け付けた注文を数えます。`pay` は `&self` しか持たないため、カウンターには共有参照から更新できる `AtomicU64` を使っています。実行中に変更するその他のデータには、スレッド間で共有する値と同様に `Mutex` を使用してください。

> [!NOTE]
> 標準の `Mutex` ロックを保持したまま `.await` をまたぐハンドラーはコンパイルできず、ルートに "this function can't handle requests" というエラーが表示されます。ハンドラーに [`#[laravel::routing::debug_handler]`](handlers.md#when-a-function-cant-handle-requests) を付けると、コンパイラーが該当するロックを示します。`.await` の前にロックを解放するか、保持する必要があれば `tokio::sync::Mutex` を使用してください。
