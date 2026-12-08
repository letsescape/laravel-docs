<!-- # Concurrency and Tasks -->
# Concurrency and Tasks

<!--
- [Introduction](#introduction)
- [Running operations concurrently](#concurrent-operations)
- [Time limits and pauses](#time-limits-and-pauses)
- [Background work](#managed-background-work)
- [Spawned tasks](#spawned-tasks)
- [Blocking work](#blocking-work)
- [Ticks](#ticks)
    - [Testing ticks](#testing-ticks)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Running operations concurrently](#concurrent-operations)
- [Time limits and pauses](#time-limits-and-pauses)
- [Background work](#managed-background-work)
- [Spawned tasks](#spawned-tasks)
- [Blocking work](#blocking-work)
- [Ticks](#ticks)
    - [Testing ticks](#testing-ticks)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sometimes a request needs to do several slow things that don't depend on one another, such as counting the users and the orders for a dashboard. Running them at the same time makes the response as slow as the slowest one, rather than all of them added together. Other work doesn't need to hold up the response at all, such as notifying a webhook after an order ships. -->
リクエストでは、ダッシュボード用にユーザー数と注文数を数えるなど、互いに依存しない時間のかかる処理を複数行う必要がある場合があります。それらを同時に実行すると、応答にかかる時間は各処理の所要時間の合計ではなく、最も遅い処理の所要時間になります。一方、注文の発送後に Webhook に通知するなど、応答を待たせる必要がまったくない処理もあります。

<!-- The `laravel::task` module runs work concurrently and in the background. Use its helpers rather than `tokio::spawn`. They carry the application's context and tracing span into the work, so `resolve`, `config`, the HTTP client, and logging keep working there. -->
`laravel::task` モジュールは、処理を並行して、またバックグラウンドで実行します。`tokio::spawn` ではなく、このモジュールのヘルパーを使用してください。ヘルパーはアプリケーションのコンテキストとトレーシングスパンを処理に引き継ぐため、その処理内でも `resolve`、`config`、HTTP クライアント、ログ出力が引き続き機能します。

<a name="concurrent-operations"></a>
<!-- ## Running operations concurrently -->
## Running operations concurrently

<!-- To run a few operations at the same time and wait for all of them, use `try_join!`. It returns every value in the order you wrote the operations, or the first error. This dashboard handler counts the users and the orders at once: -->
複数の処理を同時に実行し、すべての完了を待つには、`try_join!` を使用します。処理を記述した順序ですべての値を返すか、最初のエラーを返します。このダッシュボードのハンドラーは、ユーザー数と注文数を同時に数えます。

```rust
use laravel::db;
use laravel::prelude::*;
use laravel::task;

pub async fn show() -> laravel::Result<Json<serde_json::Value>> {
    let (users, orders) = task::try_join!(db::table("users").count(), db::table("orders").count())?;

    Ok(Json(json!({ "users": users, "orders": orders })))
}
```

<!-- Pass the operations without `.await`, because the macro awaits them for you. When the operations don't return a `Result`, use `join!` instead, which takes the same arguments and waits for every one. -->
マクロが代わりに await するため、処理は `.await` を付けずに渡してください。処理が `Result` を返さない場合は、代わりに `join!` を使用します。同じ引数を受け取り、すべての処理の完了を待ちます。

<!-- To wait for whichever of several operations finishes first, use `select!`. It runs the branch of the first operation to finish and drops the others, which cancels them. This handler asks two rate services and uses the first answer: -->
複数の処理のうち、いずれかが最初に完了するのを待つには、`select!` を使用します。最初に完了した処理の分岐を実行し、残りの処理をドロップすることでキャンセルします。このハンドラーは 2 つのレートサービスに問い合わせ、最初の応答を使用します。

```rust
use laravel::http::client;
use laravel::task;

pub async fn rates() -> laravel::Result<String> {
    let response = task::select! {
        response = client::get("https://rates.example.com/latest") => response?,
        response = client::get("https://backup-rates.example.com/latest") => response?,
    };

    Ok(response.text().into_owned())
}
```

<!-- These are Tokio's own macros. They run the operations within the current task, so the operations may borrow the handler's local values. The operations share one thread, and one runs while the others wait, which suits database queries and HTTP requests. Code that blocks the thread blocks the other operations too, so move it to [`spawn_blocking`](#blocking-work). -->
これらは Tokio 自体のマクロです。現在のタスク内で処理を実行するため、処理はハンドラーのローカル値を借用できます。処理は 1 つのスレッドを共有し、ほかの処理が待機している間に 1 つの処理が実行されるため、データベースクエリや HTTP リクエストに適しています。スレッドをブロックするコードはほかの処理もブロックするため、[`spawn_blocking`](#blocking-work) に移してください。

<a name="time-limits-and-pauses"></a>
<!-- ## Time limits and pauses -->
## Time limits and pauses

<!-- A handler that calls another service waits as long as that service takes, and a slow service can hold up your response for a long time. To give an operation a time limit, pass the limit and the operation to `timeout`. The operation's own `Result` comes back inside the timeout's, so write `??`: -->
別のサービスを呼び出すハンドラーは、そのサービスの処理が終わるまで待機するため、サービスが遅いと応答が長時間遅れることがあります。処理に制限時間を設けるには、制限時間と処理を `timeout` に渡します。処理自体の `Result` はタイムアウト側のものに包まれて返されるため、`??` と記述してください。

```rust
use laravel::http::client;
use laravel::task;
use laravel::time::ToSpan;

pub async fn rates() -> laravel::Result<String> {
    let response = task::timeout(3.seconds(), client::get("https://rates.example.com/latest")).await??;

    Ok(response.text().into_owned())
}
```

<!-- When the operation doesn't finish in time, `timeout` cancels it and fails with `task::TimedOut`, which responds with a `504`. The outer `Result` fails only when time runs out, so you may match on it to fall back instead, such as to the last rates you cached: -->
処理が時間内に完了しない場合、`timeout` は処理をキャンセルし、`task::TimedOut` で失敗します。これは `504` を返します。外側の `Result` は時間切れになった場合にのみ失敗するため、これに対してマッチすることで、最後にキャッシュしたレートなどにフォールバックできます。

```rust
use laravel::cache;
use laravel::http::client;
use laravel::task;
use laravel::time::ToSpan;

pub async fn rates() -> laravel::Result<String> {
    match task::timeout(3.seconds(), client::get("https://rates.example.com/latest")).await {
        Ok(response) => Ok(response?.text().into_owned()),
        Err(_) => Ok(cache::get::<String>("rates").await?.unwrap_or_default()),
    }
}
```

<!-- To pause, such as between calls to an API that limits how often you may call it, await `sleep`. It doesn't block the thread, so other requests keep running while it waits: -->
呼び出し頻度を制限する API の呼び出し間などで一時停止するには、`sleep` を await します。スレッドをブロックしないため、待機中もほかのリクエストの処理は続きます。

```rust
task::sleep(500.milliseconds()).await;
```

<a name="managed-background-work"></a>
<!-- ## Background work -->
## Background work

<!-- When the user doesn't need to wait for some work, run it with `background`. The work starts right away, and the handler returns without waiting for it. This handler marks an order as shipped, then notifies a webhook in the background: -->
ユーザーが完了を待つ必要のない処理は、`background` で実行します。処理はすぐに開始され、ハンドラーはその完了を待たずに戻ります。このハンドラーは注文を発送済みにし、その後バックグラウンドで Webhook に通知します。

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::task;

pub async fn ship(Params(id): Params<u64>) -> laravel::Result<Redirect> {
    // Mark the order as shipped...

    task::background(async move {
        client::post("https://example.com/webhooks/shipped")
            .json(json!({ "order_id": id }))
            .ensure_successful()
            .await?;

        Ok(())
    })?;

    Ok(Redirect::back())
}
```

<!-- The work returns a `laravel::Result<()>`, and Laravel [reports](errors.md#reporting-errors) its errors and panics as it does a handler's. Capture what the work needs, such as IDs, with `async move`. Don't read the request or the session inside the work, because it may still be running after the response is sent. `background` itself fails only once the application has begun to shut down, so pass its error on with `?`. -->
処理は `laravel::Result<()>` を返し、Laravel はハンドラーの場合と同様に、そのエラーとパニックを [reports](errors.md#reporting-errors) します。ID など、処理に必要なものは `async move` でキャプチャしてください。レスポンスの送信後も処理が実行されている可能性があるため、処理内でリクエストやセッションを読み取らないでください。`background` 自体が失敗するのは、アプリケーションがシャットダウンを開始した後だけなので、`?` でそのエラーを伝播させてください。

<!-- When the server stops, it waits for background work to finish, up to `SERVER_SHUTDOWN_TIMEOUT`. Console commands wait the same way once they finish, so you may start background work from a [command](console.md#background-work) or a [scheduled](scheduling.md) callback too. -->
サーバーの停止時には、バックグラウンド処理が完了するまで、最大 `SERVER_SHUTDOWN_TIMEOUT` 待機します。コンソールコマンドも終了時に同様に待機するため、[command](console.md#background-work) や [scheduled](scheduling.md) コールバックからバックグラウンド処理を開始することもできます。

<!--
> [!WARNING]
> Background work isn't a [queue](queues.md). It doesn't retry, and work that hasn't finished is lost when the process exits. For work that must happen, such as charging a card or sending a receipt, dispatch a queued job instead.
-->
> [!WARNING]
> バックグラウンド処理は [queue](queues.md) ではありません。再試行は行われず、未完了の処理はプロセスの終了時に失われます。カードへの請求や領収書の送信など、必ず実行する必要がある処理には、代わりにキューに入れるジョブをディスパッチしてください。

<a name="spawned-tasks"></a>
<!-- ## Spawned tasks -->
## Spawned tasks

<!-- Sometimes you want to start an operation, do other work, and collect the result later in the same handler. `spawn` starts the operation as a task of its own, which may run on another thread, and gives you a handle to await. Like the other helpers, it carries the current context and tracing span into the task. This handler starts counting the orders, then counts the users while the task runs: -->
処理を開始してから別の作業を行い、同じハンドラー内で後から結果を取得したい場合があります。`spawn` は処理を独立したタスクとして開始し、await できるハンドルを返します。このタスクは別のスレッドで実行される場合があります。ほかのヘルパーと同様に、現在のコンテキストとトレーシングスパンをタスクに引き継ぎます。このハンドラーは注文数のカウントを開始し、そのタスクの実行中にユーザー数をカウントします。

```rust
use laravel::db;
use laravel::prelude::*;
use laravel::task;

pub async fn show() -> laravel::Result<Json<serde_json::Value>> {
    let orders = task::spawn(async { db::table("orders").count().await });

    let users = db::table("users").count().await?;
    let orders = orders.await??;

    Ok(Json(json!({ "users": users, "orders": orders })))
}
```

<!-- The task must own what it uses, so capture values with `async move`. Awaiting the handle fails if the task panicked, and otherwise gives you the task's output. When that output is a `Result` too, `??` unwraps both. Nothing reports a spawned task's errors for you, so return them from your handler or [report](errors.md#reporting-errors) them. -->
タスクは使用するものを所有している必要があるため、`async move` で値をキャプチャしてください。ハンドルの await は、タスクがパニックを起こした場合には失敗し、それ以外の場合はタスクの出力を返します。その出力も `Result` である場合、`??` が両方をアンラップします。生成されたタスクのエラーを自動的に報告する仕組みはないため、ハンドラーから返すか、[report](errors.md#reporting-errors) してください。

<!-- Dropping the handle doesn't stop the task. It keeps running, but when the server stops, it doesn't wait for the task. Use [`background`](#managed-background-work) for work that shutdown should wait for. -->
ハンドルをドロップしてもタスクは停止しません。タスクは実行を続けますが、サーバーの停止時にそのタスクの完了は待機されません。シャットダウン時に完了を待つ必要がある処理には、[`background`](#managed-background-work)を使用してください。

<a name="blocking-work"></a>
<!-- ## Blocking work -->
## Blocking work

<!-- Some code blocks its thread until it's done, such as a synchronous library that resizes images, or a long computation. While it runs, the other requests on that thread wait. Run it with `spawn_blocking`, which moves it to a thread set aside for blocking work. Like `spawn`, it carries the context and tracing span, and returns a handle. This handler builds a CSV export: -->
画像のサイズを変更する同期ライブラリや時間のかかる計算など、完了するまでスレッドをブロックするコードがあります。その実行中は、同じスレッド上のほかのリクエストが待機します。こうしたコードは`spawn_blocking`で実行してください。ブロッキング処理用に確保されたスレッドに処理が移されます。`spawn`と同様に、コンテキストとトレーシングスパンを引き継ぎ、ハンドルを返します。次のハンドラーはエクスポート用のCSVを作成します:

```rust
use laravel::task;

pub async fn export() -> laravel::Result<String> {
    let csv = task::spawn_blocking(move || {
        // Build a large CSV report with a synchronous library...
        String::from("id,total\n1,100\n")
    })
    .await?;

    Ok(csv)
}
```

<!-- Database queries and HTTP requests are already async, so they don't need `spawn_blocking`. Once blocking work starts, it runs to the end. A `timeout` around the handle stops the wait, not the work. -->
データベースクエリとHTTPリクエストはすでに非同期なので、`spawn_blocking`は必要ありません。ブロッキング処理は開始すると最後まで実行されます。ハンドルを`timeout`で囲むと、処理ではなく待機が停止します。

<a name="ticks"></a>
<!-- ## Ticks -->
## Ticks

<!-- Some state lives in each server's memory, such as view counts you buffer so that you don't write to the database on every request. A tick runs a callback at an interval inside each server process, which lets you flush that state on a schedule. Define ticks with `with_ticks` in `src/app.rs`: -->
リクエストのたびにデータベースへ書き込まないようにバッファリングする閲覧数など、各サーバーのメモリ内に保持される状態があります。ティックは各サーバープロセス内で一定の間隔でコールバックを実行するため、その状態を定期的にフラッシュできます。`src/app.rs`内で`with_ticks`を使ってティックを定義します:

```rust
use laravel::container::Inject;
use laravel::prelude::*;

async fn flush_view_counts(counts: Inject<ViewCounts>) -> laravel::Result<()> {
    counts.flush().await
}

Application::configure()
    .with_ticks(|ticks, _| {
        ticks.every(10.seconds(), flush_view_counts).name("flush-view-counts").run_on_shutdown();
    })
```

<!-- `ViewCounts` stands for a [service](container.md) of your own. A tick's callback is an async function or closure that returns `()` or `laravel::Result<()>`, and may take `Inject<T>` services and `Section<T>` [config sections](configuration.md#your-own-config-sections). Each tick runs in its own context, where `resolve`, `config`, and `once` work as they do in a request. Laravel reports a tick's errors and panics, and the next tick runs as usual. A [service provider](providers.md) adds ticks with `app.ticks()` in `register`. -->
`ViewCounts`は、独自の[service](container.md)を表します。ティックのコールバックは、`()`または`laravel::Result<()>`を返す非同期関数またはクロージャで、`Inject<T>`サービスや`Section<T>`の[config sections](configuration.md#your-own-config-sections)を受け取ることができます。各ティックは独自のコンテキスト内で実行され、その中では`resolve`、`config`、`once`がリクエスト内と同じように動作します。Laravelはティックのエラーやパニックを報告し、次のティックは通常どおり実行されます。[service provider](providers.md)は、`register`内で`app.ticks()`を使ってティックを追加します。

<!-- The interval counts from when the previous tick finishes, so ticks never overlap. You may adjust a tick with these methods: -->
間隔は前のティックが終了した時点から数えるため、ティックの実行が重なることはありません。次のメソッドでティックを調整できます:

<!--
| Method | Effect |
| --- | --- |
| `name("flush-view-counts")` | Names the tick for its log lines and for [testing](#testing-ticks) |
| `immediately()` | Runs the first tick as soon as the server starts, rather than one interval later |
| `jitter(2.seconds())` | Waits up to 2 seconds longer or shorter than the interval, at random, so servers started together don't tick at once |
| `run_on_shutdown()` | Runs the tick once more when the server stops, after the requests in progress finish, so what they buffered isn't lost |
-->
| メソッド | 効果 |
| --- | --- |
| `name("flush-view-counts")` | ログ行および [testing](#testing-ticks) で使用するティックの名前を設定します |
| `immediately()` | 1 間隔分待つのではなく、サーバーの起動直後に最初のティックを実行します |
| `jitter(2.seconds())` | 同時に起動したサーバーが一斉にティックを実行しないように、間隔より最大 2 秒長い、または短い時間をランダムに待機する |
| `run_on_shutdown()` | サーバーの停止時に、処理中のリクエストが完了した後でティックをもう一度実行し、それらがバッファリングした内容が失われないようにします |

<!-- Only `serve` runs ticks. Console commands, the scheduler, and tests don't. -->
tick を実行するのは `serve` だけです。コンソールコマンド、スケジューラ、テストでは実行されません。

<!--
> [!NOTE]
> Every server process runs every tick. For work that should run once across all your servers, or at a time of day, use the [scheduler](scheduling.md) instead.
-->
> [!NOTE]
> すべてのサーバープロセスがすべての tick を実行します。すべてのサーバー全体で一度だけ実行する必要がある処理や、特定の時刻に実行する必要がある処理には、代わりに [scheduler](scheduling.md) を使用してください。

<a name="testing-ticks"></a>
<!-- ### Testing ticks -->
### Testing ticks

<!-- Tests don't run ticks on their own. To run one, call `tick` with its name. It returns the callback's result: -->
テストは自動では tick を実行しません。tick を実行するには、その名前を指定して `tick` を呼び出します。コールバックの結果が返されます。

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn flushing_saves_view_counts(app: Application) -> laravel::Result<()> {
    app.tick("flush-view-counts").await?;

    // Assert on what the tick saved...

    Ok(())
}
```
