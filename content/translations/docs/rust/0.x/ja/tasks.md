<!-- # Concurrency and Tasks -->
# Concurrency and Tasks

- [Introduction](#introduction)
- [Running operations concurrently](#concurrent-operations)
    - [Limiting concurrency](#limiting-concurrency)
- [Time limits and pauses](#time-limits-and-pauses)
    - [Testing pauses](#testing-pauses)
- [Background work](#managed-background-work)
- [Spawned tasks](#spawned-tasks)
- [Blocking work](#blocking-work)
- [Ticks](#ticks)
    - [Choosing where ticks run](#choosing-where-ticks-run)
    - [Testing ticks](#testing-ticks)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Requests often need to perform several independent operations, such as counting both users and orders for a dashboard. Running those operations concurrently makes the response only as slow as the slowest query rather than the sum of all of them. Other work, like notifying a webhook after an order ships, doesn't need to delay the HTTP response at all. -->
リクエストでは、ダッシュボード用にユーザー数と注文数の両方を数えるなど、複数の独立した処理を実行する必要がよくあります。これらの処理を並行して実行すると、レスポンスにかかる時間はすべてのクエリの合計時間ではなく、最も遅いクエリの時間で済みます。注文の発送後に Webhook に通知するような処理では、HTTP レスポンスを遅らせる必要はまったくありません。

<!-- The `laravel::task` module provides helpers for running work concurrently and in the background. Prefer these helpers over `tokio::spawn`: they propagate the application's context and tracing span into the spawned work so `resolve`, `config`, the HTTP client, and logging continue working as expected. -->
`laravel::task` モジュールは、処理を並行して実行したり、バックグラウンドで実行したりするためのヘルパーを提供します。`tokio::spawn` よりもこれらのヘルパーを優先して使用してください。アプリケーションのコンテキストとトレーシングスパンを起動された処理に伝播するため、`resolve`、`config`、HTTP クライアント、ログ出力が引き続き期待どおりに動作します。

<a name="concurrent-operations"></a>
<!-- ## Running operations concurrently -->
## Running operations concurrently

<!-- To run multiple operations concurrently and wait for all of them to finish, use `task::try_join!`. It returns each output in the order you passed the operations, or short-circuits on the first error. For example, this dashboard handler counts users and orders in parallel: -->
複数の処理を並行実行してすべての完了を待つには、`task::try_join!` を使います。渡した順序で各結果を返し、最初のエラーで処理を打ち切ります。たとえば次のダッシュボードハンドラーはユーザー数と注文数を並行して数えます。

```rust
use laravel::db;
use laravel::prelude::*;
use laravel::task;
use serde_json::json;

pub async fn show() -> laravel::Result<Json<serde_json::Value>> {
    let (users, orders) = task::try_join!(
        db::table("users").count(),
        db::table("orders").count(),
    )?;

    Ok(Json(json!({ "users": users, "orders": orders })))
}
```

<!-- Pass the futures without `.await`, since the macro awaits them for you. When the operations do not return a `Result`, use `task::join!` instead. -->
マクロが待機するため、future は `.await` を付けずに渡してください。処理が `Result` を返さない場合は `task::join!` を使います。

<!-- To race several operations and continue as soon as the first one finishes, use `task::select!`. It executes the winning branch and drops the remaining futures, cancelling them. For example, this handler queries two exchange-rate providers and returns whichever responds first: -->
複数の処理を競合させ、最初の処理が終わり次第続行するには、`task::select!` を使います。勝った分岐を実行し、残りの future を破棄してキャンセルします。たとえば次のハンドラーは 2 つの為替レート提供元に問い合わせ、先に返った結果を返します。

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

<!-- These are re-exports of Tokio's macros. Because they run within the current task, the operations can borrow local variables from your handler. They share one thread and interleave while waiting on I/O, which works well for database queries and HTTP requests. Code that blocks the thread stalls the other operations too, so move blocking work to [`spawn_blocking`](#blocking-work). -->
これらは Tokio のマクロを再エクスポートしたものです。現在のタスク内で実行するため、処理はハンドラーのローカル変数を借用できます。1 つのスレッドを共有して I/O 待機中に交互に進むので、データベースクエリや HTTP リクエストに適しています。スレッドをブロックするコードはほかの処理も止めるため、ブロッキング処理は [`spawn_blocking`](#blocking-work) へ移してください。

<a name="limiting-concurrency"></a>
<!-- ### Limiting concurrency -->
### Limiting concurrency

<!-- Sometimes you have a list of items to process (for example, fetching the GitHub profile of each organization on a user's account) and the upstream API limits how many requests you may send at once. Pass the collection, the maximum number of operations to run at the same time, and an async closure to `task::map`: -->
処理する項目のリストがあり（たとえば、ユーザーのアカウントにある各組織の GitHub プロフィールを取得する場合）、上流の API が同時に送信できるリクエスト数を制限していることがあります。コレクション、同時に実行する処理の最大数、非同期クロージャを `task::map` に渡してください。

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::task;
use serde_json::Value;

pub async fn index() -> laravel::Result<Json<Vec<Value>>> {
    let orgs = ["laravel", "rust-lang", "tokio-rs"];

    let profiles = task::map(orgs, 5, async |org| {
        client::get("https://api.github.com/orgs/{org}")
            .url_parameters([("org", org)])
            .await?
            .json::<Value>()
    })
    .await?;

    Ok(Json(profiles))
}
```

<!-- `task::map` returns the results in the order of the input items, so `profiles[0]` is always the profile for `laravel` regardless of which request finished first. If any call returns an error, `task::map` stops starting remaining items, drops the other in-flight futures to cancel them, and returns that error. -->
`task::map` は入力項目の順序で結果を返すため、どのリクエストが先に終わっても `profiles[0]` は常に `laravel` のプロフィールです。いずれかの呼び出しがエラーを返すと、`task::map` は残りの項目の開始を止め、実行中のほかの future を破棄してキャンセルし、そのエラーを返します。

<a name="time-limits-and-pauses"></a>
<!-- ## Time limits and pauses -->
## Time limits and pauses

<!-- An outgoing request waits as long as the remote service takes, which can tie up your handler if an upstream service hangs. To enforce a deadline, pass a duration and a future to `task::timeout`. Because the operation's own `Result` is nested inside the timeout's `Result`, unwrap both with `??`: -->
外向きのリクエストはリモートサービスの処理時間だけ待つため、上流サービスが停止するとハンドラーが待ち続ける場合があります。期限を設けるには、時間と future を `task::timeout` に渡します。処理自体の `Result` がタイムアウトの `Result` に入れ子になるため、`??` で両方を展開してください。

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::task;

pub async fn rates() -> laravel::Result<String> {
    let response = task::timeout(
        3.seconds(),
        client::get("https://rates.example.com/latest"),
    )
    .await??;

    Ok(response.text().into_owned())
}
```

<!-- If the operation does not finish in time, `timeout` cancels it and returns a `task::TimedOut` error, which Laravel renders as a `504 Gateway Timeout` response. Since the outer `Result` only fails on timeout, you can match on it to fall back cleanly, for example by returning cached rates: -->
処理が制限時間内に完了しない場合、`timeout` はその処理をキャンセルして `task::TimedOut` エラーを返し、Laravel はこれを `504 Gateway Timeout` レスポンスとして返します。外側の `Result` はタイムアウト時にのみ失敗するため、それに対してパターンマッチを行うことで、たとえばキャッシュされたレートを返すといったフォールバックを簡潔に実装できます。

```rust
use laravel::cache;
use laravel::http::client;
use laravel::prelude::*;
use laravel::task;

pub async fn rates() -> laravel::Result<String> {
    let request = client::get("https://rates.example.com/latest");

    match task::timeout(3.seconds(), request).await {
        Ok(response) => Ok(response?.text().into_owned()),
        Err(_) => Ok(cache::get::<String>("rates").await?.unwrap_or_default()),
    }
}
```

<!-- To pause execution without blocking the thread (for example, between rate-limited API calls), await `task::sleep`. Other requests continue running while the task sleeps: -->
スレッドをブロックせずに実行を一時停止するには（レート制限のある API 呼び出しの間など）、`task::sleep` を await します。タスクのスリープ中もほかのリクエストは実行され続けます。

```rust
use laravel::prelude::*;
use laravel::task;

task::sleep(500.milliseconds()).await;
```

<a name="testing-pauses"></a>
<!-- ### Testing pauses -->
### Testing pauses

<!-- A pause that protects a rate limit in production only slows down your tests. For example, suppose `import_products` fetches three pages of products from a supplier's API and sleeps for one second after each page. Call `task::fake_sleep()` before you run the import, and every `task::sleep` in your application returns at once. The fake records each duration, so your test can still check that the import paces its requests: -->
本番環境でレート制限を守るための待機は、テストを遅くするだけです。たとえば、`import_products`が仕入先のAPIから商品の3ページを取得し、各ページの取得後に1秒間スリープするとします。インポートを実行する前に`task::fake_sleep()`を呼び出すと、アプリケーション内のすべての`task::sleep`がすぐに返ります。フェイクは各待機時間を記録するため、テストではインポートがリクエストの間隔を調整していることを引き続き確認できます。

```rust
use app::services::suppliers::import_products;
use laravel::http::client;
use laravel::task;
use laravel::testing::prelude::*;

#[laravel::test]
async fn imports_pace_their_requests(app: Application) -> laravel::Result<()> {
    let _http = client::fake();
    let sleeps = task::fake_sleep();

    import_products().await?;

    assert_eq!(sleeps.slept(), [1.seconds(), 1.seconds(), 1.seconds()]);

    Ok(())
}
```

<!-- Bind the fake to a variable, because dropping it restores real pauses. -->
フェイクがドロップされると実際の待機に戻るため、変数にバインドしてください。

<!-- Faked sleeps leave your application's clock alone. If your code sleeps and then reads [`laravel::now()`](time.md#the-current-time), such as a loop that polls a payment's status until a deadline passes, chain `and_travel` to also move the clock forward by each sleep: -->
フェイク化されたスリープは、アプリケーションの時計には影響しません。期限が過ぎるまで支払いのステータスをポーリングするループのように、コードがスリープした後に[`laravel::now()`](time.md#the-current-time)を読み取る場合は、`and_travel`をチェーンして、スリープのたびに時計も進めます。

```rust
let sleeps = task::fake_sleep().and_travel();
```

<!-- As with [time travel](testing.md#time-travel), the clock then stands still between sleeps until you call `app.travel_back()`. -->
[time travel](testing.md#time-travel)と同様に、`app.travel_back()`を呼び出すまで、スリープとスリープの間は時計が止まったままになります。

<a name="managed-background-work"></a>
<!-- ## Background work -->
## Background work

<!-- When the user does not need to wait for an operation to finish, run it with `task::background`. The task starts immediately while your handler returns its response. For example, this handler marks an order as shipped and notifies a webhook in the background: -->
ユーザーが処理の完了を待つ必要がない場合は、`task::background` で実行します。ハンドラーがレスポンスを返す間にタスクがすぐ始まります。たとえば次のハンドラーは注文を発送済みにし、バックグラウンドで Webhook へ通知します。

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::task;
use serde_json::json;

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

<!-- The future returns `laravel::Result<()>`, and Laravel [reports](errors.md#reporting-errors) any errors or panics as it does for handlers. Capture owned values like IDs with `async move`, and avoid reading the request or session inside the task since it may outlive the HTTP response. `background` itself only returns an error if the application has already started shutting down, so propagate it with `?`. -->
Future は `laravel::Result<()>` を返し、Laravel はハンドラーの場合と同様に、エラーやパニックを [reports](errors.md#reporting-errors) します。ID などの所有権を持つ値は `async move` でキャプチャしてください。また、タスクは HTTP レスポンスの後も存続する可能性があるため、タスク内でリクエストやセッションを読み取ることは避けてください。`background` 自体がエラーを返すのは、アプリケーションがすでにシャットダウンを開始している場合のみなので、`?` で伝播してください。

<!-- During graceful shutdown, the server waits for in-flight background work to complete, up to `SERVER_SHUTDOWN_TIMEOUT`. Console commands also wait for background work before exiting, so you may use `task::background` inside [commands](console.md#background-work) and [scheduled](scheduling.md) callbacks as well. -->
グレースフルシャットダウン中、サーバーは実行中のバックグラウンド処理が完了するまで、最大 `SERVER_SHUTDOWN_TIMEOUT` 待機します。コンソールコマンドも終了前にバックグラウンド処理を待機するため、[commands](console.md#background-work) や [scheduled](scheduling.md) コールバック内でも `task::background` を使用できます。

<!--
> [!WARNING]
> Background work is not a replacement for a [queue](queues.md). Tasks are not retried on failure and any unfinished work is lost if the process exits unexpectedly. For work that must succeed reliably, such as charging a card or sending a receipt, dispatch a queued job instead.
-->
> [!WARNING]
> バックグラウンド処理は [queue](queues.md) の代わりにはなりません。タスクは失敗しても再試行されず、プロセスが予期せず終了すると、未完了の処理はすべて失われます。カードへの請求や領収書の送信など、確実に成功させる必要がある処理には、代わりにキューに入れるジョブをディスパッチしてください。

<a name="spawned-tasks"></a>
<!-- ## Spawned tasks -->
## Spawned tasks

<!-- Sometimes you want to kick off an operation, perform other work in the meantime, and collect its output later in the same handler. `task::spawn` starts the future as an independent task that may run on another worker thread and returns a handle you can await. Like the other helpers in `laravel::task`, it carries the current application context and tracing span into the new task: -->
処理を開始して、その間に別の作業を行い、同じハンドラーで後から結果を受け取りたい場合があります。`task::spawn` は別のワーカースレッドで実行できる独立したタスクとして future を開始し、await できるハンドルを返します。`laravel::task` のほかのヘルパと同様に、現在のアプリケーションコンテキストとトレーシングスパンを新しいタスクへ伝えます。

```rust
use laravel::db;
use laravel::prelude::*;
use laravel::task;
use serde_json::json;

pub async fn show() -> laravel::Result<Json<serde_json::Value>> {
    let orders = task::spawn(async { db::table("orders").count().await });

    let users = db::table("users").count().await?;
    let orders = orders.await??;

    Ok(Json(json!({ "users": users, "orders": orders })))
}
```

<!-- A spawned task must own any data it uses, so capture values with `async move`. Awaiting the handle fails if the task panicked; otherwise it returns the task's output. When that output is itself a `Result`, `??` unwraps both layers. Spawned task errors are not reported automatically, so return them from your handler or [report](errors.md#reporting-errors) them directly. -->
生成したタスクは使用するデータを所有する必要があるため、`async move` で値をキャプチャしてください。タスクがパニックを起こすとハンドルの await は失敗し、それ以外ではタスクの出力を返します。出力自体が `Result` の場合は `??` で両方を展開します。生成したタスクのエラーは自動報告されないため、ハンドラーから返すか、直接 [report](errors.md#reporting-errors) してください。

<!-- Dropping the handle does not cancel the task; it continues running in the background, though server shutdown will not wait for it. Use [`task::background`](#managed-background-work) for work that graceful shutdown should wait for. -->
ハンドルを破棄してもタスクはキャンセルされず、バックグラウンドで続きます。ただしサーバー終了時には待機しません。グレースフルシャットダウンで待つべき処理には [`task::background`](#managed-background-work) を使ってください。

<a name="blocking-work"></a>
<!-- ## Blocking work -->
## Blocking work

<!-- CPU-intensive work or synchronous libraries (like image resizing or building a large export) block their OS thread until finished, delaying other requests sharing that thread. Offload blocking code with `task::spawn_blocking`, which runs the closure on a dedicated blocking thread pool while preserving your application context and tracing span: -->
CPU 負荷の高い処理や同期ライブラリ（画像のリサイズや大規模なエクスポートの作成など）は、完了するまで実行先の OS スレッドをブロックし、そのスレッドを共有するほかのリクエストを遅延させます。`task::spawn_blocking` を使用してブロッキングコードを別のスレッドに移してください。アプリケーションのコンテキストとトレーシングスパンを保持しながら、ブロッキング処理専用のスレッドプールでクロージャを実行します。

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

<!-- Database queries and HTTP client requests are already async and do not need `spawn_blocking`. Once a blocking closure starts running, it cannot be cancelled mid-flight; wrapping its handle in `task::timeout` stops waiting for the output, but the closure itself still runs to completion. -->
データベースクエリや HTTP クライアントのリクエストはすでに非同期なので、`spawn_blocking` は不要です。ブロッキングクロージャは実行開始後に途中キャンセルできません。ハンドルを `task::timeout` で包むと出力の待機は止まりますが、クロージャ自体は最後まで実行されます。

<a name="ticks"></a>
<!-- ## Ticks -->
## Ticks

<!-- Sometimes each process of your application maintains in-memory state, like buffered view counts that you flush periodically instead of writing to the database on every request. A tick runs an async callback on a repeating interval inside each server process and each queue worker. Register ticks with `with_ticks` in `src/app.rs`: -->
アプリケーションの各プロセスが、リクエストごとにデータベースへ書き込む代わりに定期的にフラッシュする、バッファリングされた閲覧数のようなインメモリの状態を保持することがあります。tick は、各サーバープロセスと各キューワーカー内で、一定の間隔で非同期コールバックを実行します。`src/app.rs` 内で `with_ticks` を使って tick を登録します:

```rust
use laravel::prelude::*;

use crate::services::ViewCounts;

async fn flush_view_counts(counts: Inject<ViewCounts>) -> laravel::Result<()> {
    counts.flush().await
}

Application::configure()
    .with_ticks(|ticks, _| {
        ticks
            .every(10.seconds(), flush_view_counts)
            .name("flush-view-counts")
            .when(|host| host.is_server())
            .run_on_shutdown();
    })
```

<!-- A tick callback is an async function or closure returning `()` or `laravel::Result<()>`, and may inject `Inject<T>` [services](container.md) and `Section<T>` [config sections](configuration.md#your-own-config-sections). Each tick runs in its own application context where `resolve`, `config`, and `once` work like they do in a request. Laravel reports any errors or panics from a tick and continues scheduling future ticks. A [service provider](packages.md#service-providers) can register ticks via `app.ticks()` inside `register`. -->
ティックコールバックは `()` または `laravel::Result<()>` を返す非同期関数かクロージャで、`Inject<T>` [services](container.md) と `Section<T>` [config sections](configuration.md#your-own-config-sections) を注入できます。各ティックは専用のアプリケーションコンテキストで実行され、`resolve`、`config`、`once` はリクエスト内と同じように動作します。Laravel はエラーやパニックを報告し、その後のティックも引き続き予定します。[service provider](packages.md#service-providers) は `register` 内の `app.ticks()` でティックを登録できます。

<!-- Each interval starts after the previous tick finishes, so ticks never overlap. You may configure a tick with the following methods: -->
各間隔は前のティックの終了後に始まるため、ティックが重複することはありません。次のメソッドで設定できます。

<!--
| Method | Effect |
| --- | --- |
| `name("flush-view-counts")` | Names the tick for log output and [testing](#testing-ticks). |
| `immediately()` | Runs the first tick as soon as the process starts instead of waiting one interval. |
| `jitter(2.seconds())` | Randomizes each wait by up to the given duration so processes started together don't tick in lockstep. |
| `run_on_shutdown()` | Runs the tick one final time during shutdown after in-flight requests or jobs finish, flushing any remaining buffered state. |
| `when(\|host\| host.is_server())` | Runs the tick only in the processes the closure accepts. |
-->
| メソッド | 効果 |
| --- | --- |
| `name("flush-view-counts")` | ログ出力と[testing](#testing-ticks)で使用するティックの名前を設定します。 |
| `immediately()` | 1回分の間隔を待つ代わりに、プロセスの起動直後に最初のティックを実行します。 |
| `jitter(2.seconds())` | 各待機時間を指定された期間の範囲内でランダムに変化させ、同時に起動されたプロセスのティックが足並みをそろえて実行されないようにします。 |
| `run_on_shutdown()` | シャットダウン時に、処理中のリクエストまたはジョブが完了した後、ティックを最後にもう一度実行し、バッファーに残っている状態をすべてフラッシュします。 |
| `when(\|host\| host.is_server())` | クロージャが受け入れるプロセスでのみティックを実行します。 |

<!-- Ticks run in the HTTP server (`serve`) and in every [queue worker](queues.md#running-the-worker) (`queue:work`). Other console commands, the scheduler, and tests do not run them automatically. -->
ティックは HTTP サーバー（`serve`）とすべての [queue worker](queues.md#running-the-worker)（`queue:work`）で実行されます。ほかのコンソールコマンド、スケジューラー、テストでは自動実行されません。

<a name="choosing-where-ticks-run"></a>
<!-- ### Choosing where ticks run -->
### Choosing where ticks run

<!-- Some ticks only apply to a specific type of process. For example, if only HTTP requests increment your buffered view counts, queue workers have nothing to flush. Pass a closure to `when` to inspect the current `Host` and return `true` when the tick should run (Laravel evaluates the closure before each tick, so you may also check configuration values): -->
特定種類のプロセスだけに適用するティックもあります。たとえば HTTP リクエストだけがバッファの閲覧数を増やす場合、キューワーカーには保存するものがありません。`when` にクロージャを渡して現在の `Host` を調べ、実行すべき場合に `true` を返してください（Laravel は毎回実行前に評価するため、設定値の確認も可能です）。

```rust
use laravel::foundation::Host;
use laravel::prelude::*;

Application::configure()
    .with_ticks(|ticks, _| {
        ticks
            .every(10.seconds(), flush_view_counts)
            .when(|host| host.is_server());

        ticks
            .every(10.seconds(), flush_job_metrics)
            .when(|host| host.is_worker());

        ticks
            .every(10.seconds(), flush_priority_metrics)
            .when(|host| match host {
                Host::Worker { queues, .. } => queues.iter().any(|queue| queue == "high"),
                _ => false,
            });
    })
```

<!-- `Host::Server` represents the HTTP server, while `Host::Worker` represents a queue worker and carries the connection and queue names it processes. To run ticks inside your own [long-running console commands](console.md#long-running-commands), add `with_ticks` to `#[command]` (for example, `#[command("feeds:watch", long_running, with_ticks)]`), which sets the host to `Host::Command` containing the command's name. -->
`Host::Server` は HTTP サーバーを表し、`Host::Worker` はキューワーカーを表し、そのワーカーが処理する接続名とキュー名を保持します。独自の [long-running console commands](console.md#long-running-commands) 内でティックを実行するには、`#[command]` に `with_ticks` を追加します（例：`#[command("feeds:watch", long_running, with_ticks)]`）。これにより、ホストはコマンド名を含む `Host::Command` に設定されます。

<!-- You may also inspect the current process host anywhere in your application (inside a job or service, for instance) by calling `foundation::host()`. It returns `None` in one-off console commands and tests: -->
`foundation::host()` を呼び出すことで、アプリケーション内のどこからでも（たとえばジョブやサービス内から）現在のプロセスのホストを確認することもできます。単発のコンソールコマンドやテストでは `None` を返します：

```rust
use laravel::foundation;

if foundation::host().is_some_and(|host| host.is_worker()) {
    // Running in a queue worker...
}
```

<!--
> [!NOTE]
> Every server process and queue worker runs its matching ticks independently. For work that should run once across your entire fleet or at a specific time of day, use the [scheduler](scheduling.md) instead.
-->
> [!NOTE]
> 各サーバープロセスとキューワーカーは、それぞれに一致するティックを独立して実行します。フリート全体で一度だけ、または一日の特定の時刻に実行すべき処理には、代わりに [scheduler](scheduling.md) を使用してください。

<a name="testing-ticks"></a>
<!-- ### Testing ticks -->
### Testing ticks

<!-- Tests do not run ticks on a timer. To execute a named tick inside a test, call `app.tick` (which invokes the tick directly without evaluating its `when` closure) and assert on its effects: -->
テストではタイマーによるティックの実行は行いません。テスト内で名前付きティックを実行するには、`app.tick` を呼び出して結果を検証してください。この呼び出しは `when` クロージャを評価せず、ティックを直接実行します。

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn flushing_saves_view_counts(app: Application) -> laravel::Result<()> {
    app.tick("flush-view-counts").await?;

    // Assert on what the tick saved...

    Ok(())
}
```
