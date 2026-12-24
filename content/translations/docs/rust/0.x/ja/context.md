<!-- # The Context -->
# The Context

- [Introduction](#introduction)
- [Adding to the context](#adding-to-the-context)
    - [Hidden values](#hidden-values)
- [Memoizing with once](#memoizing-with-once)
    - [Keyed values](#keyed-values)
    - [Once closures](#once-closures)
- [Finish callbacks](#finish-callbacks)
- [Spawned tasks](#spawned-tasks)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every request and console command your application handles runs in its own context, a [Tokio task-local](https://docs.rs/tokio/latest/tokio/macro.task_local.html) value that holds your application along with the values that belong to that request or command. -->
アプリケーションが処理するリクエストとコンソールコマンドは、それぞれ独自のコンテキスト内で実行されます。コンテキストは、アプリケーションと、そのリクエストやコマンドに属する値を保持する [Tokio task-local](https://docs.rs/tokio/latest/tokio/macro.task_local.html) 値です。

<!-- Deep inside your application, a function often needs a configuration value, a route's URL, or a service. Instead of passing the application down to every function that might need it, you may call helpers like `laravel::config`, `laravel::url::route`, and `laravel::resolve` from any function, and they read what they need from the context. -->
アプリケーションの奥深くにある関数では、設定値やルートの URL、サービスが必要になることがよくあります。アプリケーションを必要とする可能性のあるすべての関数に引き渡す代わりに、どの関数からでも `laravel::config`、`laravel::url::route`、`laravel::resolve` などのヘルパーを呼び出せます。これらのヘルパーは、必要なものをコンテキストから読み取ります。

<!-- For example, any function in your application may build a user's profile URL without taking the application as an argument: -->
たとえば、アプリケーション内のどの関数でも、アプリケーションを引数として受け取ることなく、ユーザーのプロフィール URL を生成できます。

```rust
use crate::http::handlers::users;
use crate::models::User;

pub fn profile_url(user: &User) -> laravel::Result<String> {
    laravel::url::route(users::show, user.id)
}
```

<!-- Queued jobs, [queued listeners](events.md#queued-listeners), and scheduled tasks each run in a context of their own too, and so do your [tests](testing.md#unit-and-application-tests), when they take an `Application` argument. -->
キュージョブ、[queued listeners](events.md#queued-listeners)、スケジュールされたタスクも、それぞれ独自のコンテキストで実行されます。`Application` 引数を受け取る [tests](testing.md#unit-and-application-tests) も同様です。

<a name="adding-to-the-context"></a>
<!-- ## Adding to the context -->
## Adding to the context

<!-- When you're reading logs, you often want to know which tenant or user a line came from. The context can hold values like these for you. Every log line written in the context carries them, so you can find every line a tenant's request logged. A [middleware](middleware.md) is a good place to add them: -->
ログを読む際には、各行がどのテナントやユーザーに由来するかを知りたいことがあります。コンテキストにはこうした値を保持できます。そのコンテキストで記録されるすべてのログ行に値が付くため、あるテナントのリクエストが記録した全行を探せます。値を追加する場所には [middleware](middleware.md) が適しています。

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

<!-- Adding a key again replaces its value. Any code that runs later in the request may read a value back with `get`, which returns `None` when the key has no value: -->
同じキーを再び追加すると、その値が置き換わります。リクエストの後続処理では `get` で値を読み取れます。キーに値がなければ `None` が返されます。

```rust
use laravel::context;

let tenant: Option<String> = context::get("tenant");
```

<!-- You may also check for a key with `context::has("tenant")`, and remove it with `context::forget("tenant")`. -->
`context::has("tenant")` でキーの存在を確認し、`context::forget("tenant")` で削除することもできます。

<!-- When the request ends, Laravel removes the values you added to its context. A [queued job](queues.md) starts with the values of the code that dispatched it, so its log lines carry the same tenant as the request. When the job fails, its error is reported with those values and the ones the job added. To see how the values look in your log files, whether as plain text or JSON, check out the logging guide's section on [adding context](logging.md#adding-context). -->
リクエストが終了すると、Laravel はそのコンテキストに追加された値を削除します。[queued job](queues.md) はディスパッチ元のコードの値を引き継いで開始するため、そのログ行にもリクエストと同じテナントが含まれます。ジョブが失敗すると、それらの値とジョブが追加した値を添えてエラーが報告されます。プレーンテキストや JSON のログファイルでの表示例は、ロギングガイドの [adding context](logging.md#adding-context) を参照してください。

<a name="hidden-values"></a>
<!-- ### Hidden values -->
### Hidden values

<!-- For a value that only your own code needs, use `add_hidden`, which keeps the value out of the logs. Read it back with `get_hidden`, and remove it with `forget_hidden`: -->
自分のコードだけで必要な値には `add_hidden` を使うと、ログに含めずに保持できます。`get_hidden` で読み取り、`forget_hidden` で削除します。

```rust
use laravel::context;

context::add_hidden("plan", "pro");

let plan: Option<String> = context::get_hidden("plan");
```

<a name="memoizing-with-once"></a>
<!-- ## Memoizing with once -->
## Memoizing with once

<!-- Sometimes several parts of a request need the same value, such as a count that both the handler and a shared Inertia prop show. Rather than query it twice, mark an async function with `#[laravel::once]`. Its body runs once per request, and later calls get a clone of the first result. You may put these functions in any module, for example in `src/models/mod.rs` next to your models: -->
ハンドラーと共有 Inertia プロパティの両方で表示する件数など、リクエストの複数の箇所で同じ値が必要になることがあります。2 回クエリを実行する代わりに、非同期関数に `#[laravel::once]` を付けます。その本体はリクエストごとに 1 回実行され、それ以降の呼び出しでは最初の結果のクローンが返されます。これらの関数は任意のモジュールに配置できます。たとえば、`src/models/mod.rs` にモデルと並べて配置できます。

```rust
use crate::models::User;

#[laravel::once]
pub async fn user_count() -> laravel::Result<u64> {
    User::query().count().await
}
```

<!-- The body runs once even when several callers ask at the same time. The result is only remembered for the current request, so the next request runs the body again. `once` remembers an error like any other result, so a failed query isn't retried until the next request. -->
複数の呼び出し元が同時に呼び出した場合でも、本体は 1 回だけ実行されます。結果が記憶されるのは現在のリクエストの間だけなので、次のリクエストでは本体が再び実行されます。`once` はエラーもほかの結果と同様に記憶するため、失敗したクエリは次のリクエストまで再試行されません。

<!-- Each caller gets a clone of the result, so the value must implement `Clone`. When it doesn't, or when it's large (for example, a report built from thousands of rows), return it in an `Arc`. Every caller then shares the one value, and cloning the `Arc` only copies a pointer: -->
各呼び出し元は結果のクローンを受け取るため、その値は `Clone` を実装している必要があります。実装していない場合や、値が大きい場合（たとえば、数千行から作成したレポート）は、`Arc` に包んで返してください。そうすると、すべての呼び出し元が 1 つの値を共有し、`Arc` のクローンではポインターだけがコピーされます。

```rust
use std::sync::Arc;

use crate::reports::SalesReport;

#[laravel::once]
pub async fn sales_report() -> laravel::Result<Arc<SalesReport>> {
    Ok(Arc::new(SalesReport::build().await?))
}
```

<a name="keyed-values"></a>
<!-- ### Keyed values -->
### Keyed values

<!-- When the function takes arguments, `once` remembers a separate result for each set of arguments. Calling `find_user(1)` twice in a request queries the database once, while `find_user(2)` runs its own query and remembers its own result: -->
関数に引数がある場合、`once` は引数の組み合わせごとに別の結果を保持します。一つのリクエストで `find_user(1)` を二度呼ぶとデータベースへの問い合わせは一度だけ行われ、`find_user(2)` は独自のクエリを実行して別の結果を保持します。

```rust
use crate::models::User;

#[laravel::once]
pub async fn find_user(id: i64) -> laravel::Result<Option<User>> {
    User::find(id).await
}
```

<!-- Arguments must be owned values that implement `Hash`, like an `i64` ID or a `String`. For example, pass `user.id` rather than a whole `User`, and `slug.to_owned()` rather than a `&str`. -->
引数は、`i64` の ID や `String` のように、`Hash` を実装する所有された値である必要があります。たとえば、`User` 全体ではなく `user.id` を渡し、`&str` ではなく `slug.to_owned()` を渡してください。

<a name="once-closures"></a>
<!-- ### Once closures -->
### Once closures

<!-- To memoize a value in the middle of a function, call `laravel::once` with a closure, or `laravel::once_for` with a key and a closure that receives it: -->
関数の途中で値をメモ化するには、クロージャーを渡して `laravel::once` を呼び出すか、キーとそのキーを受け取るクロージャーを渡して `laravel::once_for` を呼び出します。

```rust
use crate::models::User;

pub async fn find_user(id: i64) -> laravel::Result<Option<User>> {
    laravel::once_for(id, async |id| User::find(id).await).await
}
```

<!-- The closure can't capture variables, so pass whatever the value depends on as the key instead. -->
クロージャーは変数をキャプチャできないため、値が依存するデータはキーとして渡してください。

<a name="finish-callbacks"></a>
<!-- ## Finish callbacks -->
## Finish callbacks

<!-- Sometimes you need to run async cleanup or flush buffered work when a request, command, or queued job wraps up. For example, a file import might create a temporary directory that should be removed even if an error interrupts the import. Register a callback with `context::on_finish`: -->
リクエスト、コマンド、またはキューに投入されたジョブの終了時に、非同期のクリーンアップを実行したり、バッファリングされた処理をフラッシュしたりする必要がある場合があります。たとえば、ファイルのインポートで一時ディレクトリが作成された場合、エラーによってインポートが中断されても、そのディレクトリを削除する必要があります。`context::on_finish`でコールバックを登録します:

```rust
use std::path::PathBuf;

use laravel::context;

pub async fn import_contacts(working_dir: PathBuf) -> laravel::Result<()> {
    context::on_finish(async move || {
        tokio::fs::remove_dir_all(&working_dir).await?;

        Ok(())
    });

    // Read and import the contacts...

    Ok(())
}
```

<!-- Laravel runs each callback in registration order within the same context, even if the handler returns an error. If a callback fails or panics, Laravel reports it and continues running the remaining callbacks without affecting the response or exit code. -->
ハンドラがエラーを返した場合でも、Laravelは同じコンテキスト内で各コールバックを登録順に実行します。コールバックが失敗またはパニックした場合、Laravelはそれを報告し、レスポンスや終了コードに影響を与えることなく、残りのコールバックを引き続き実行します。

<!-- For HTTP requests, finish callbacks run before the response is sent. If you don't want a callback to delay the response, spawn a [background task](tasks.md#managed-background-work) instead. -->
HTTPリクエストでは、終了時のコールバックはレスポンスが送信される前に実行されます。コールバックによってレスポンスが遅延しないようにするには、代わりに[background task](tasks.md#managed-background-work)を起動してください。

<a name="deduplicating-callbacks"></a>
<!-- #### Deduplicating callbacks -->
#### Deduplicating callbacks

<!-- When code runs repeatedly within a single request or job (such as a model listener buffering writes during a bulk import), pass a key to `context::on_finish_for` so Laravel only keeps one pending callback for that key: -->
単一のリクエストやジョブ内でコードが繰り返し実行される場合（一括インポート中にモデルのリスナが書き込みをバッファリングする場合など）は、`context::on_finish_for`にキーを渡すことで、Laravelがそのキーに対して保留中のコールバックを1つだけ保持するようにします:

```rust
use laravel::context;

context::on_finish_for("bulk-ops", async || {
    // Flush buffered changes...

    Ok(())
});
```

<!-- Calling `on_finish_for` again with the same key replaces the earlier pending callback in place. -->
同じキーで`on_finish_for`を再度呼び出すと、以前の保留中のコールバックがその位置で置き換えられます。

<a name="spawned-tasks"></a>
<!-- ## Spawned tasks -->
## Spawned tasks

<!-- A task you spawn with `tokio::spawn` starts without the context, because task-local values don't carry over to a new task. A helper inside it panics with a message that names the helper: -->
`tokio::spawn` で生成したタスクは、コンテキストを持たずに開始します。タスクローカルの値は新しいタスクに引き継がれないためです。その中でヘルパーを呼ぶと、ヘルパー名を含むメッセージでパニックが発生します。

```text
`laravel::url::to()` can only be used inside the application: while it handles a request or runs a command, in `Application::scope`, or in a task spawned with `laravel::task::spawn`
```

<!-- Use [`laravel::task::spawn`](tasks.md#spawned-tasks) instead. It carries the current context and tracing span into the new task: -->
代わりに [`laravel::task::spawn`](tasks.md#spawned-tasks) を使用します。現在のコンテキストとトレーシングスパンを新しいタスクへ引き継ぎます。

```rust
use laravel::task;

let handle = task::spawn(async { laravel::url::to("/users") });

let url = handle.await?;
```

<!-- The task shares the context, so `once` still computes each value only once, and the task's log lines carry the values you've [added](#adding-to-the-context). When you're ready to run more work at once, the [concurrency and tasks guide](tasks.md) shows how to run several operations at once, and how to run work in the background without making the user wait. -->
タスクはコンテキストを共有するため、`once` は引き続き各値を一度だけ計算し、タスクのログ行には [added](#adding-to-the-context) で追加した値が含まれます。さらに多くの処理を並行して実行するには、[concurrency and tasks guide](tasks.md) を参照してください。複数の処理を同時に実行する方法や、ユーザーを待たせずバックグラウンドで処理する方法を説明しています。
