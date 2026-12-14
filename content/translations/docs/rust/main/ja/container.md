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
ほとんどのアプリケーションは、決済プロバイダーなどの外部と通信します。そのプロバイダーのクライアントには設定から取得したAPIキーが必要であり、各リクエストは独自にクライアントを構築するのではなく、1つのクライアントを共有するべきです。サービスコンテナは、このような値を保持します。サービスを一度登録すると、Laravelはそのサービスが初めて必要になったときに構築し、型を指定してそのサービスを要求するすべてのハンドラーに同じインスタンスを渡します。

<!-- A handler that takes `Inject<Stripe>` doesn't need to know where the API key comes from or how the client is built. In tests, you may [swap the service](#swapping-services-in-tests) for a fake without changing the handler. -->
`Inject<Stripe>`を受け取るハンドラーは、APIキーの取得元やクライアントの構築方法を知る必要がありません。テストでは、ハンドラーを変更せずに[swap the service](#swapping-services-in-tests)して、フェイクに置き換えることができます。

<!-- Laravel registers its own services, such as the database, the cache, and the mailer, and you reach them through helpers such as `laravel::mail::to(..)`. You'll use the container for the services your application adds. -->
Laravelは、データベース、キャッシュ、メーラーなどの独自のサービスを登録し、`laravel::mail::to(..)`などのヘルパーを通じてそれらにアクセスできるようにしています。コンテナは、アプリケーションで追加するサービスに使用します。

<a name="registering-services"></a>
<!-- ## Registering services -->
## Registering services

<a name="registering-services-in-app"></a>
<!-- ### Registering services in `src/app.rs` -->
### Registering services in `src/app.rs`

<!-- Say your application charges cards through Stripe. The client needs your Stripe key, which a [config section](configuration.md#your-own-config-sections) reads from the environment. This file defines the client and its config section: -->
アプリケーションがStripeを通じてカードに課金するとします。クライアントにはStripeキーが必要で、[config section](configuration.md#your-own-config-sections)が環境から読み取ります。このファイルでは、クライアントとその設定セクションを定義します。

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

<!-- Any handler can now take an `Inject<Stripe>`. The factory receives the container, which holds the application's final configuration, and returns a `laravel::Result`, so you may use `?`. If it fails, the code that asked gets the error, and the next request runs the factory again, so a client that couldn't connect during a brief outage recovers on its own. -->
これで、どのハンドラーでも`Inject<Stripe>`を受け取れるようになります。ファクトリーは、アプリケーションの最終的な設定を保持するコンテナを受け取り、`laravel::Result`を返すため、`?`を使用できます。失敗した場合、要求元のコードがエラーを受け取り、次のリクエストでファクトリーが再び実行されるので、一時的な障害で接続できなかったクライアントは自動的に復旧します。

<!-- To depend on another service, resolve it from the container, as in `app.resolve::<Stripe>().await?`. `instance` registers a value that's already built, such as `app.instance(Stripe::new("sk_test_..."))`, and `bind` registers a factory that builds the service anew each time something asks for it. -->
別のサービスに依存するには、`app.resolve::<Stripe>().await?`のようにコンテナからそのサービスを解決します。`instance`は、`app.instance(Stripe::new("sk_test_..."))`のように、すでに構築された値を登録します。`bind`は、サービスが要求されるたびに新しく構築するファクトリーを登録します。

<!-- Register the service itself, such as `Stripe`, rather than an `Arc<Stripe>`. The container already shares one instance, and `Inject<Stripe>` looks for it under `Stripe`. Keep `Arc<T>` for the fields of services that [depend on other services](#depending-on-other-services). -->
`Arc<Stripe>`ではなく、`Stripe`などのサービス自体を登録してください。コンテナはすでに1つのインスタンスを共有しており、`Inject<Stripe>`は`Stripe`としてそのインスタンスを探します。`Arc<T>`は、[depend on other services](#depending-on-other-services)するサービスのフィールドに使用してください。

<a name="service-functions"></a>
<!-- ### Service functions -->
### Service functions

<!-- As your application adds services, `src/app.rs` grows with a factory for each one. A service function keeps the factory next to the service instead. Mark an async function with `#[singleton]`, and it becomes the factory of the service it returns. The function takes what the service needs as arguments, the same way a handler does: config sections as `Section<T>`, and other services as `Inject<T>`. -->
アプリケーションにサービスを追加するにつれて、`src/app.rs`には各サービスのファクトリが増えていきます。サービス関数を使うと、ファクトリをサービスのそばに置けます。非同期関数に`#[singleton]`を付けると、その関数が返すサービスのファクトリになります。この関数はハンドラと同じように、サービスに必要なものを引数として受け取ります。設定セクションは`Section<T>`として、ほかのサービスは`Inject<T>`として受け取ります。

<!-- This function in `src/services/stripe.rs` replaces the `singleton` call above: -->
`src/services/stripe.rs`にあるこの関数が、上記の`singleton`呼び出しを置き換えます。

```rust
// src/services/stripe.rs
use laravel::container::singleton;

#[singleton]
async fn stripe(config: Section<StripeConfig>) -> laravel::Result<Stripe> {
    Ok(Stripe::new(&config.key))
}
```

<!-- Laravel finds every service function in your application, so you don't add anything to `src/app.rs`. Declare the module with `mod`, such as `pub mod services;` in `src/lib.rs`, or Rust won't compile it and Laravel won't find the function. -->
Laravelはアプリケーション内のすべてのサービス関数を検出するため、`src/app.rs`に何も追加する必要はありません。`src/lib.rs`内の`pub mod services;`のように、`mod`でモジュールを宣言してください。そうしないと、Rustはそのモジュールをコンパイルせず、Laravelも関数を検出できません。

<a name="depending-on-other-services"></a>
<!-- ### Depending on other services -->
### Depending on other services

<!-- Services often need other services. A checkout, for example, needs Stripe to take payments. Take the other service as an `Inject<T>` argument and keep it in an `Arc<T>` field. `.into()` converts one to the other: -->
サービスはほかのサービスを必要とすることがよくあります。たとえば、チェックアウトには支払いを受け付けるためにStripeが必要です。ほかのサービスを`Inject<T>`引数として受け取り、`Arc<T>`フィールドに保持します。`.into()`で前者を後者に変換できます。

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
`Checkout`は、`Inject<Stripe>`を受け取るすべてのハンドラと同じ`Stripe`を共有します。[trait contract](#trait-contracts)として登録された依存関係も、`Arc<dyn Billing>`フィールドで同じように動作します。

<!-- Sometimes a factory doesn't know which services it needs until it runs, such as when only some configurations turn on a fraud check. Take a `Container` argument as well, and call `container.resolve::<T>().await?` for each service you need. It returns the service as an `Arc<T>`, ready to keep in a field, and a service that's never resolved is never built. -->
一部の設定でのみ不正チェックが有効になる場合など、ファクトリが実行されるまで必要なサービスがわからないことがあります。`Container`引数も受け取り、必要なサービスごとに`container.resolve::<T>().await?`を呼び出してください。サービスはフィールドにそのまま保持できる`Arc<T>`として返され、一度も解決されないサービスは構築されません。

<a name="services-built-from-their-fields"></a>
<!-- ### Services built from their fields -->
### Services built from their fields

<!-- When a service only holds other services and config, you may skip the function. Derive `Service`, and the container builds the struct from its fields. It resolves each `Arc<T>` field as a service and reads each `Section<T>` field from your configuration: -->
サービスがほかのサービスと設定だけを保持する場合は、関数を省略できます。`Service`を導出すると、コンテナがフィールドから構造体を構築します。各`Arc<T>`フィールドをサービスとして解決し、各`Section<T>`フィールドを設定から読み取ります。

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
`#[service(default)]` が付いたフィールドは、その型の `Default` で初期化されます。これは、この注文数のように、サービスが [changes as it's used](#changing-a-services-state) 状態に適しています。Laravel は、サービス関数と同じ方法で、導出されたサービスを検出します。

<!-- Services are singletons by default: the container builds one and shares it. To build a fresh service each time something asks for it, such as a report that collects its own rows, add `#[service(transient)]` to the struct. A transient service is built in the request that asks for it, so it may read the request's [context](context.md) and URL. A singleton serves every request, so its factory runs in a context of its own and can't see any one request. -->
サービスはデフォルトでシングルトンです。コンテナはインスタンスを1つ構築し、それを共有します。独自に行を収集するレポートなど、要求されるたびに新しいサービスを構築するには、構造体に `#[service(transient)]` を追加します。トランジェントサービスは、それを要求するリクエスト内で構築されるため、そのリクエストの [context](context.md) と URL を読み取れます。シングルトンはすべてのリクエストに対応するため、そのファクトリは独自のコンテキストで実行され、個々のリクエストを参照できません。

<a name="trait-contracts"></a>
<!-- ### Trait contracts -->
### Trait contracts

<!-- When you'd like code to use a service without naming its implementation, register the service under a trait contract. Code that uses it asks for `Inject<dyn Billing>`, so moving from Stripe to Paddle changes one registration and no handlers. -->
実装名を指定せずにコードからサービスを使用したい場合は、トレイトの契約としてサービスを登録します。利用側のコードは `Inject<dyn Billing>` を要求するため、Stripe から Paddle に移行する際は登録を1か所変更するだけで、ハンドラーを変更する必要はありません。

<!-- Rust can't call `async fn` trait methods through `dyn Trait`, so add the `async-trait` crate to your `Cargo.toml` and put `#[async_trait]` on the trait and on each implementation: -->
Rust は `dyn Trait` を通して `async fn` トレイトメソッドを呼べないため、`Cargo.toml` に `async-trait` クレートを追加し、トレイトと各実装に `#[async_trait]` を付けます。

```toml
[dependencies]
async-trait = "0.1"
```

<!-- Define the trait, and implement it for `Stripe`: -->
トレイトを定義し、`Stripe` に対して実装します。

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
次に、Stripe のサービス関数で `as` を使って契約を指定します。これで、`Inject<Stripe>` と `Inject<dyn Billing>` は同じインスタンスを共有します。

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
導出されたサービスも、`#[service(as = dyn Billing)]` という形で同じオプションを受け取ります。`src/app.rs` では、`Arc<dyn Billing>` にキャストした値を指定して `singleton_as` または `instance_as` を使用します。コンテナが構造体のトレイトを自動でバインドすることはないため、`Stripe` だけを登録しても契約は登録されません。

<a name="replacing-a-service"></a>
<!-- ### Replacing a service -->
### Replacing a service

<!-- Registering the same type again replaces the earlier registration. Packages register their services first, then Laravel registers your service functions and derived services, and then your `with_services` callbacks run. So when a package registers a service, such as a `Stripe` client from a billing package, your application can replace it with its own: -->
同じ型を再度登録すると、以前の登録が置き換えられます。まずパッケージがサービスを登録し、次に Laravel がアプリケーションのサービス関数と導出されたサービスを登録し、その後に `with_services` コールバックが実行されます。そのため、課金パッケージの `Stripe` クライアントなど、パッケージがサービスを登録する場合、アプリケーションはそれを独自のものに置き換えられます。

```rust
// src/app.rs
Application::configure().with_services(|app| {
    app.instance(Stripe::new("sk_test_..."));
})
```

<!-- Give each type one service function or derived service. If two register the same type, the application doesn't start, and the startup error lists each conflict. -->
各型には、サービス関数または derive で生成したサービスを1つだけ指定してください。2つが同じ型を登録すると、アプリケーションは起動せず、起動エラーに各競合が一覧表示されます。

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

<!-- `laravel::resolve` works anywhere your application runs: in requests, commands, jobs, boot hooks, and [`Application::scope`](context.md#working-outside-a-request). -->
`laravel::resolve` は、リクエスト、コマンド、ジョブ、起動フック、[`Application::scope`](context.md#working-outside-a-request) など、アプリケーションが実行されるどこでも機能します。

<a name="when-the-application-boots"></a>
<!-- ### When the application boots -->
### When the application boots

<!-- Laravel builds each service the first time something uses it, not when the application boots. If a factory fails, such as when its server is down, the first request that needs the service fails. To build a service at boot instead, resolve it in a `booted` callback in `src/app.rs`. The callback runs once, after every package's provider boots, and an error from it stops the application from booting: -->
Laravel は、アプリケーションの起動時ではなく、各サービスが初めて使われたときにそのサービスを構築します。サーバーがダウンしている場合など、ファクトリが失敗すると、そのサービスを必要とする最初のリクエストが失敗します。代わりに起動時にサービスを構築するには、`src/app.rs` 内の `booted` コールバックでサービスを解決してください。このコールバックは、すべてのパッケージのプロバイダーが起動した後に1回実行され、そこでエラーが発生するとアプリケーションの起動が停止します。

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
シングルトンはすべてのリクエストで共有され、リクエストは多数のスレッドで同時に実行されます。`Inject<T>` は共有参照を提供するため、サービスのフィールドを読み取ることはできますが、代入することはできません。現在のユーザーやその他のリクエストごとの値は、サービスのフィールドに保存するのではなく、サービスのメソッドに渡してください。

<a name="changing-a-services-state"></a>
<!-- ### Changing a service's state -->
### Changing a service's state

<!-- When a service needs state that changes, give it fields you can change through a shared reference. Use an atomic for a number, and put anything else behind a `Mutex`: -->
サービスが変化する状態を必要とする場合は、共有参照を通じて変更できるフィールドを用意してください。数値にはアトミック型を使用し、それ以外のものは `Mutex` で包んでください。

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
`record` は `&mut self` ではなく `&self` を受け取るため、どのリクエストからでも呼び出せます。データベースプールと HTTP クライアントはすでに並行利用に対応しているため、それらを保持するサービスに追加の対応は必要ありません。

<a name="locks-and-await"></a>
<!-- ### Locks and `.await` -->
### Locks and `.await`

<!-- Release a `Mutex` lock before you `.await`. A handler that holds the standard library's lock across an `.await` doesn't compile, and the error points at the route that registers it: "this function can't handle requests". If you see that error, add [`#[laravel::routing::debug_handler]`](handlers.md#when-a-function-cant-handle-requests) to the handler, and the compiler names the lock and the `.await` it's held across. To fix it, move the lock into a block of its own: -->
`.await` する前に `Mutex` のロックを解放してください。`.await` をまたいで標準ライブラリのロックを保持するハンドラはコンパイルできず、エラーはそのハンドラを登録するルートを指します：「this function can't handle requests」。このエラーが表示されたら、ハンドラに [`#[laravel::routing::debug_handler]`](handlers.md#when-a-function-cant-handle-requests) を追加すると、コンパイラがロックと、そのロックを保持したまままたいでいる `.await` を示します。修正するには、ロックを専用のブロック内に移動します：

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
ロックを保持したまま `.await` する必要がある場合は、代わりに `tokio::sync::Mutex` などの非同期ロックを使用してください。

<a name="when-something-goes-wrong"></a>
<!-- ## When something goes wrong -->
## When something goes wrong

<!-- When the container can't build a service, its error says why: -->
コンテナがサービスを構築できない場合、エラーにその理由が示されます：

<!--
- **A service is missing.** "there's no `Database` service, which `Orders` needs: register it with a `#[singleton]` function, `app.singleton(..)` or `app.instance(..)`". Check that the module holding the service is declared in `src/lib.rs`.
- **Services depend on each other in a cycle.** "`A` depends on itself: A → B → A".
- **A factory fails or panics.** The error names the service, and keeps the factory's own error and [status](errors.md#errors-with-their-own-status).
-->
- **サービスが見つからない。** 「there's no `Database` service, which `Orders` needs: register it with a `#[singleton]` function, `app.singleton(..)` or `app.instance(..)`」。サービスを含むモジュールが `src/lib.rs` で宣言されていることを確認してください。
- **サービス間に循環依存がある。** 「`A` depends on itself: A → B → A」。
- **ファクトリが失敗するか、パニックを起こす。** エラーにはサービス名が示され、ファクトリ自体のエラーと [status](errors.md#errors-with-their-own-status) が保持されます。

<!-- For an `Inject<T>` argument, the request responds with a server error, and Laravel [reports](errors.md#reporting-errors) the error. `laravel::resolve` returns the error, and a boot hook that fails stops the application from booting. -->
`Inject<T>` 引数の場合、リクエストに対してサーバーエラーが返され、Laravel がそのエラーを [reports](errors.md#reporting-errors) します。`laravel::resolve` はエラーを返し、起動フックが失敗するとアプリケーションの起動が停止します。

<a name="swapping-services-in-tests"></a>
<!-- ## Swapping services in tests -->
## Swapping services in tests

<!-- In a test, you'll often want a fake in place of a real service, such as a billing service that records charges instead of making them. `swap` registers a fake in place of the application's service and returns a handle for your assertions. For a [trait contract](#trait-contracts), keep your own handle to the fake and swap it in with `swap_as`. [Swapping services](testing.md#swapping-services) shows both. -->
テストでは、実際に課金する代わりに課金を記録する請求サービスなど、実際のサービスの代わりにフェイクを使いたいことがよくあります。`swap` はアプリケーションのサービスの代わりにフェイクを登録し、アサーション用のハンドルを返します。[trait contract](#trait-contracts) の場合は、フェイクへのハンドルを自分で保持し、`swap_as` で差し替えてください。[Swapping services](testing.md#swapping-services) では両方の方法を示しています。

<!-- Everything that resolves the service from then on receives the fake, so swap a service before the requests that use it. -->
それ以降にそのサービスを解決するすべての箇所でフェイクが返されるため、そのサービスを使用するリクエストより前に差し替えてください。
