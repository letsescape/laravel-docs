<!-- # The Context -->
# The Context

<!--
- [Introduction](#introduction)
- [What needs a request](#what-needs-a-request)
- [Memoizing with once](#memoizing-with-once)
    - [Keyed values](#keyed-values)
    - [Once closures](#once-closures)
- [Context values](#adding-values)
    - [Hidden values](#hidden-values)
- [Spawned tasks](#spawned-tasks)
- [Working outside a request](#working-outside-a-request)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [What needs a request](#what-needs-a-request)
- [Memoizing with once](#memoizing-with-once)
    - [Keyed values](#keyed-values)
    - [Once closures](#once-closures)
- [Context values](#adding-values)
    - [Hidden values](#hidden-values)
- [Spawned tasks](#spawned-tasks)
- [Working outside a request](#working-outside-a-request)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Deep inside your application, a function often needs a configuration value, a route's URL, or a service, even though nothing passed it the application. Laravel keeps these in a context, so helpers such as `laravel::config`, `laravel::url::route`, and `laravel::resolve` can find them. The context holds the application's configuration, routes, and services, along with the values that belong to the current request or command. -->
アプリケーションの奥深くにある関数は、アプリケーション自体を渡されていなくても、設定値やルートの URL、サービスを必要とすることがよくあります。Laravel はこれらをコンテキストに保持するため、`laravel::config`、`laravel::url::route`、`laravel::resolve` などのヘルパーがそれらを見つけられます。コンテキストは、アプリケーションの設定、ルート、サービスに加えて、現在のリクエストやコマンドに属する値を保持します。

<!-- For example, any function in your application may build a user's profile URL without taking the application as an argument: -->
たとえば、アプリケーション内のどの関数でも、アプリケーションを引数として受け取らずに、ユーザーのプロフィール URL を組み立てることができます。

```rust
use crate::http::handlers::users;
use crate::models::User;

pub fn profile_url(user: &User) -> laravel::Result<String> {
    laravel::url::route(users::show, user.id)
}
```

<!-- Each request and console command runs in its own context, and so does each job, listener, and scheduled task. Tests and other code outside the application may enter one with [`app.scope(..)`](#working-outside-a-request). -->
各リクエストとコンソールコマンドはそれぞれ独自のコンテキストで実行され、各ジョブ、リスナー、スケジュールされたタスクも同様です。テストやアプリケーション外のその他のコードは、[`app.scope(..)`](#working-outside-a-request) を使ってコンテキストに入ることができます。

<a name="what-needs-a-request"></a>
<!-- ## What needs a request -->
## What needs a request

<!-- Most helpers need only the application, so they work in a request, a command, a job, or a test alike. The session and cookies belong to a request, so `laravel::session::csrf_token` and `laravel::session::csrf_field` fail outside the routes of the `web` group, which start the session. -->
ほとんどのヘルパーはアプリケーションだけを必要とするため、リクエスト、コマンド、ジョブ、テストのいずれでも同じように動作します。セッションと Cookie はリクエストに属するため、`laravel::session::csrf_token` と `laravel::session::csrf_field` は、セッションを開始する `web` グループのルート外では失敗します。

<!-- A few helpers fall back on the application's settings when there's no request: -->
一部のヘルパーは、リクエストがない場合、アプリケーションの設定にフォールバックします。

<!--
| Helper | In a request | Outside a request |
| --- | --- | --- |
| `laravel::url::route`, `laravel::url::to` | URLs start with the request's host | URLs start with `APP_URL` |
| `Redirect::back` | Goes to the previous page | Goes to the home page |
-->
| ヘルパー | リクエスト内 | リクエスト外 |
| --- | --- | --- |
| `laravel::url::route`, `laravel::url::to` | URL はリクエストのホストで始まる | URL は `APP_URL` で始まる |
| `Redirect::back` | 前のページに移動 | ホームページに移動 |

<a name="memoizing-with-once"></a>
<!-- ## Memoizing with once -->
## Memoizing with once

<!-- Sometimes several parts of a request need the same value, such as a count that both the handler and a shared Inertia prop show. Rather than query it twice, mark an async function with `#[laravel::once]`. Its body runs once per request, and later calls get a clone of the first result. You may put these functions in any module, such as `src/models/mod.rs`, next to your models: -->
リクエストの複数の箇所で同じ値が必要になることがあります。たとえば、ハンドラーと共有の Inertia prop の両方で表示する件数などです。2 回クエリを実行する代わりに、非同期関数に `#[laravel::once]` を付けます。その本体はリクエストごとに 1 回実行され、それ以降の呼び出しでは最初の結果のクローンが返されます。これらの関数は、モデルと同じ場所にある `src/models/mod.rs` など、任意のモジュールに配置できます:

```rust
use crate::models::User;

#[laravel::once]
pub async fn user_count() -> laravel::Result<u64> {
    User::query().count().await
}
```

<!-- The body runs once even when several callers ask at the same time, and the next request starts fresh. Each caller gets a clone, so the value must implement `Clone`. Return an `Arc` when the value is large. `once` remembers an error like any other result, so a failed query isn't retried until the next request. -->
複数の呼び出し元が同時に要求しても、本体は 1 回だけ実行され、次のリクエストでは新たに実行されます。各呼び出し元はクローンを受け取るため、値は `Clone` を実装している必要があります。値が大きい場合は `Arc` を返してください。`once` はエラーもほかの結果と同様に記憶するため、失敗したクエリは次のリクエストまで再試行されません。

<a name="keyed-values"></a>
<!-- ### Keyed values -->
### Keyed values

<!-- When the value depends on arguments, the arguments are its key, and each distinct argument gets its own value: -->
値が引数に依存する場合、引数がそのキーとなり、異なる引数ごとに個別の値が保持されます:

```rust
use crate::models::User;

#[laravel::once]
pub async fn find_user(id: i64) -> laravel::Result<Option<User>> {
    User::find(id).await
}
```

<!-- Arguments must be owned values that implement `Hash`, such as an `i64` or a `String`, not a `&str`. The function can't be generic or take `self`. -->
引数は、`i64` や `String` のように `Hash` を実装する所有された値である必要があり、`&str` は使用できません。この関数はジェネリックにすることも、`self` を受け取ることもできません。

<a name="once-closures"></a>
<!-- ### Once closures -->
### Once closures

<!-- To memoize a value in the middle of a function, call `laravel::once` with a closure, or `laravel::once_for` with a key and a closure that receives it: -->
関数の途中で値をメモ化するには、クロージャを渡して `laravel::once` を呼び出すか、キーとそのキーを受け取るクロージャを渡して `laravel::once_for` を呼び出します:

```rust
use crate::models::User;

pub async fn find_user(id: i64) -> laravel::Result<Option<User>> {
    laravel::once_for(id, async |id| User::find(id).await).await
}
```

<!-- The closure can't capture variables, and one that does won't compile. Pass whatever the value depends on as the key instead. -->
クロージャは変数をキャプチャできず、キャプチャするものはコンパイルできません。代わりに、値が依存するものをすべてキーとして渡してください。

<a name="adding-values"></a>
<!-- ## Context values -->
## Context values

<!-- When you're reading logs, you often want to know which tenant or user a line came from. The context can hold values like these for you. Every log line written in the context carries them, so you can find every line a tenant's request logged. A [middleware](middleware.md) is a good place to add them: -->
ログを読むとき、ある行がどのテナントやユーザーに由来するのかを知りたいことがよくあります。コンテキストには、このような値を保持できます。コンテキスト内で書き込まれるすべてのログ行にそれらの値が含まれるため、あるテナントのリクエストが記録したすべての行を見つけられます。[middleware](middleware.md) は、これらの値を追加するのに適した場所です:

```rust
use laravel::http::{Next, middleware};
use laravel::prelude::*;

#[middleware]
pub async fn identify_tenant(request: Request, next: Next) -> Response {
    // `acme.example.com` is the `acme` tenant...
    let tenant = request.host().split('.').next().unwrap_or_default().to_owned();

    laravel::context::add("tenant", tenant);

    next.run(request).await
}
```

<!-- Adding a key again replaces its value. Any code that runs later in the request may read a value back with `get`, which returns `None` when the key has no value. You may also check for a key with `has`, and remove it with `forget`: -->
同じキーを再度追加すると、その値が置き換えられます。リクエスト内で後から実行されるコードは、`get` で値を読み出せます。キーに値がない場合は `None` が返されます。また、`has` でキーの存在を確認し、`forget` で削除することもできます:

```rust
use laravel::context;

let tenant: Option<String> = context::get("tenant");

if context::has("tenant") {
    context::forget("tenant");
}
```

<!-- The values belong to the context, so they're gone when the request ends. A [queued job](queues.md) starts with the values of the code that dispatched it, so its log lines carry the same tenant as the request. When the job fails, its error is reported with those values and the ones the job added. [Adding context](logging.md#adding-context) in the logging guide shows how the values appear in each log format. -->
値はコンテキストに属するため、リクエストが終了すると失われます。[queued job](queues.md)は、それをディスパッチしたコードの値を引き継いで開始するため、そのログ行にはリクエストと同じテナントが含まれます。ジョブが失敗すると、そのエラーはこれらの値とジョブが追加した値とともに報告されます。ログガイドの[Adding context](logging.md#adding-context)では、各ログ形式で値がどのように表示されるかを示しています。

<a name="hidden-values"></a>
<!-- ### Hidden values -->
### Hidden values

<!-- For a value that only your own code needs, use `add_hidden`, which keeps the value out of the logs. Read it back with `get_hidden`, and remove it with `forget_hidden`: -->
自分のコードだけが必要とする値には、`add_hidden`を使用します。これにより、値がログに含まれなくなります。`get_hidden`で読み出し、`forget_hidden`で削除します。

```rust
use laravel::context;

context::add_hidden("plan", "pro");

let plan: Option<String> = context::get_hidden("plan");
```

<a name="spawned-tasks"></a>
<!-- ## Spawned tasks -->
## Spawned tasks

<!-- A task you spawn with `tokio::spawn` has no context, so a helper inside it panics with a message that names the helper: -->
`tokio::spawn`で生成したタスクにはコンテキストがないため、その中のヘルパーは、ヘルパー名を示すメッセージとともにパニックを起こします。

```text
`laravel::url::to()` can only be used inside the application: while it handles a request or runs a command, in `Application::scope`, or in a task spawned with `laravel::task::spawn`
```

<!-- Use [`laravel::task::spawn`](tasks.md#spawned-tasks) instead. It carries the current context and tracing span into the new task: -->
代わりに[`laravel::task::spawn`](tasks.md#spawned-tasks)を使用してください。現在のコンテキストとトレーシングスパンを新しいタスクに引き継ぎます。

```rust
use laravel::task;

let handle = task::spawn(async { laravel::url::to("/users") });

let url = handle.await?;
```

<!-- The task shares the context, so `once` still computes each value only once, and the task's log lines carry the values you've [added](#adding-values). If you need `tokio::spawn` itself, wrap the task's future with `Context::scope`. See [Concurrency and tasks](tasks.md) for running work concurrently and in the background. -->
タスクはコンテキストを共有するため、`once`は引き続き各値を一度だけ計算し、タスクのログ行には[added](#adding-values)した値が含まれます。`tokio::spawn`自体が必要な場合は、タスクのフューチャーを`Context::scope`でラップしてください。処理を並行して実行する方法やバックグラウンドで実行する方法については、[Concurrency and tasks](tasks.md)を参照してください。

<a name="working-outside-a-request"></a>
<!-- ## Working outside a request -->
## Working outside a request

<!-- Code that holds the application but runs outside a request, such as a test, may enter a context with `app.scope(..)`. It boots the application if needed, then runs an async closure in a fresh context. Inside the scope, URLs start with `APP_URL`, and `once` remembers values until the scope ends. -->
テストなど、アプリケーションを保持しながらリクエストの外で実行されるコードは、`app.scope(..)`でコンテキストに入ることができます。必要に応じてアプリケーションを起動し、その後、新しいコンテキストで非同期クロージャを実行します。スコープ内では、URLは`APP_URL`で始まり、`once`はスコープが終了するまで値を記憶します。

<!-- [Application tests](testing.md#unit-and-application-tests) with an `Application` argument already run in a scope, so they may call the `find_user` function from [Keyed values](#keyed-values) directly: -->
`Application`引数を持つ[Application tests](testing.md#unit-and-application-tests)は、すでにスコープ内で実行されるため、[Keyed values](#keyed-values)の`find_user`関数を直接呼び出すことができます。

```rust
use app::models::User;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_are_found_by_id(_app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    let found = app::models::find_user(user.id).await?;

    assert_eq!(found.map(|found| found.email), Some(user.email));

    Ok(())
}
```

<!-- A test without an `Application` argument has no context. If the code it calls uses these helpers, give the test an `Application` argument. -->
`Application`引数を持たないテストにはコンテキストがありません。テストが呼び出すコードでこれらのヘルパーを使用する場合は、テストに`Application`引数を追加してください。
