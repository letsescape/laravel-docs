<!-- # Logging -->
# Logging

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Log levels](#log-levels)
    - [Formats](#formats)
    - [Channels](#channels)
    - [Channel levels and formats](#channel-levels-and-formats)
- [Writing log messages](#writing-log-messages)
    - [Structured fields](#structured-fields)
- [Request context](#request-context)
    - [Request IDs](#request-ids)
    - [Commands, jobs, and scheduled tasks](#command-context)
    - [Adding context](#adding-context)
- [Errors and panics](#errors-and-panics)
- [Framework log lines](#framework-log-lines)
- [Sending logs elsewhere](#sending-logs-elsewhere)
    - [Sentry](#sentry)
- [Installing the logger yourself](#installing-the-logger-yourself)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Log levels](#log-levels)
    - [Formats](#formats)
    - [Channels](#channels)
    - [Channel levels and formats](#channel-levels-and-formats)
- [Writing log messages](#writing-log-messages)
    - [Structured fields](#structured-fields)
- [Request context](#request-context)
    - [Request IDs](#request-ids)
    - [Commands, jobs, and scheduled tasks](#command-context)
    - [Adding context](#adding-context)
- [Errors and panics](#errors-and-panics)
- [Framework log lines](#framework-log-lines)
- [Sending logs elsewhere](#sending-logs-elsewhere)
    - [Sentry](#sentry)
- [Installing the logger yourself](#installing-the-logger-yourself)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When a user reports that something went wrong, your logs tell you what your application was doing at the time. Laravel writes your log messages to standard error, to a file per day, or to both, as readable text or as JSON. It tags each message with the request or command that wrote it, so you can follow one request through logs that many requests write at once. -->
ユーザーから何か問題が起きたと報告されたとき、ログを見れば、その時点でアプリケーションが何をしていたかがわかります。Laravelは、ログメッセージを読みやすいテキストまたはJSONとして、標準エラー出力、日ごとのファイル、またはその両方に書き込みます。各メッセージには、それを書き込んだリクエストやコマンドを示すタグが付けられるため、多数のリクエストが同時に書き込むログの中でも、1つのリクエストを追跡できます。

<!-- You write log messages with the [`tracing`](https://docs.rs/tracing) crate's macros. Every crate that logs with `tracing`, such as your packages and SQLx, writes to the same channels in the same format. -->
ログメッセージは、[`tracing`](https://docs.rs/tracing)クレートのマクロを使って書き込みます。自分のパッケージやSQLxなど、`tracing`でログを記録するすべてのクレートは、同じチャネルに同じ形式で書き込みます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Environment variables configure logging. A new application's `.env` writes `info` messages and above to your terminal, and keeps only warnings and errors in its daily files: -->
ログの設定には環境変数を使います。新しいアプリケーションの`.env`は、`info`以上のレベルのメッセージをターミナルに書き込み、日ごとのファイルには警告とエラーのみを保存します。

```ini
LOG_CHANNEL=stderr,daily
LOG_LEVEL=info
LOG_DAILY_LEVEL=warn
```

<!-- Logging reads these variables: -->
ログ機能は次の変数を読み取ります。

<!--
| Variable | What it sets | Default |
| --- | --- | --- |
| `LOG_LEVEL`, or `RUST_LOG` | The [level](#log-levels) of messages to write | `info` |
| `LOG_FORMAT` | The [format](#formats): `text` or `json` | `text` |
| `LOG_CHANNEL` | The [channels](#channels) to write to, such as `stderr,daily` | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | A [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_DAYS` | How many days of files the `daily` channel keeps, or `0` to keep them all | `14` |
-->
| 変数 | 設定内容 | デフォルト |
| --- | --- | --- |
| `LOG_LEVEL`、または `RUST_LOG` | 書き込むメッセージの [level](#log-levels) | `info` |
| `LOG_FORMAT` | [format](#formats): `text` または `json` | `text` |
| `LOG_CHANNEL` | 書き込み先の[channels](#channels)（`stderr,daily`など） | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_DAYS` | `daily` チャネルが保持するファイルの日数。すべて保持する場合は `0` | `14` |

<a name="log-levels"></a>
<!-- ### Log levels -->
### Log levels

<!-- The level decides which messages Laravel writes: `trace`, `debug`, `info`, `warn`, or `error`. Laravel writes messages at the given level and above, so `info` writes `info`, `warn`, and `error` messages. To write nothing, use `off`. -->
レベルは、Laravel が書き込むメッセージを決定します。`trace`、`debug`、`info`、`warn`、または `error` を指定できます。Laravel は指定されたレベル以上のメッセージを書き込むため、`info` を指定すると、`info`、`warn`、`error` のメッセージが書き込まれます。何も書き込まない場合は、`off` を使用してください。

<!-- You may also give each module its own level, with `tracing`'s filter syntax. This filter writes `debug` messages from your application, and only warnings from SQLx: -->
`tracing` のフィルター構文を使用して、モジュールごとにレベルを設定することもできます。このフィルターは、アプリケーションからの `debug` メッセージと、SQLx からの警告のみを書き込みます。

```ini
LOG_LEVEL=info,app=debug,sqlx=warn
```

<!-- `RUST_LOG` takes the same syntax. When you set both, `RUST_LOG` wins, so a `RUST_LOG` left in your shell overrides the `LOG_LEVEL` in your `.env`. -->
`RUST_LOG` は同じ構文を受け付けます。両方を設定すると `RUST_LOG` が優先されるため、シェルに残っている `RUST_LOG` が、`.env` 内の `LOG_LEVEL` を上書きします。

<a name="formats"></a>
<!-- ### Formats -->
### Formats

<!-- The `text` format writes one readable line per message, which suits your terminal. The `json` format writes one JSON object per line. Use it in production when a log aggregator collects your logs, so that it can index each field: -->
`text` 形式は、メッセージごとに読みやすい 1 行を書き込むため、ターミナルに適しています。`json` 形式は、1 行につき 1 つの JSON オブジェクトを書き込みます。本番環境でログ集約ツールがログを収集する場合は、各フィールドにインデックスを付けられるように、この形式を使用してください。

```ini
LOG_FORMAT=json
```

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- Channels decide where Laravel writes your logs: -->
チャネルは、Laravel がログを書き込む場所を決定します。

<!--
| Channel | Where |
| --- | --- |
| `stderr` | Standard error, where process managers and containers collect logs. The default. |
| `stdout` | Standard output. |
| `daily` | A file per day in `storage/logs`, such as `laravel.2026-10-04.log`. |
-->
| チャンネル | 出力先 |
| --- | --- |
| `stderr` | プロセスマネージャーやコンテナがログを収集する標準エラー出力。デフォルト。 |
| `stdout` | 標準出力。 |
| `daily` | `storage/logs` 内の日ごとのファイル（`laravel.2026-10-04.log` など）。 |

<!-- To write to more than one channel, list them with commas, as a new application's `LOG_CHANNEL=stderr,daily` does. -->
複数のチャンネルに書き込むには、新しいアプリケーションの`LOG_CHANNEL=stderr,daily`と同じように、チャンネルをカンマ区切りで列挙します。

<a name="channel-levels-and-formats"></a>
<!-- ### Channel levels and formats -->
### Channel levels and formats

<!-- The level and format apply to every channel, unless a channel has its own. `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, and `LOG_STDOUT_LEVEL` give a channel its own level. A new application sets `LOG_DAILY_LEVEL=warn`, so its files skip the `info` lines your terminal shows. -->
レベルと形式は、チャンネルに独自の設定がない限り、すべてのチャンネルに適用されます。`LOG_DAILY_LEVEL`、`LOG_STDERR_LEVEL`、`LOG_STDOUT_LEVEL`は、チャンネル固有のレベルを設定します。新しいアプリケーションでは`LOG_DAILY_LEVEL=warn`が設定されるため、ターミナルに表示される`info`の行はファイルには記録されません。

<!-- To give a channel its own format, list your channels in a `src/config/logging.rs` [config file](configuration.md#config-files). This one writes the daily files as JSON: -->
チャンネルに独自の形式を設定するには、`src/config/logging.rs`の[config file](configuration.md#config-files)にチャンネルを列挙します。この例では、日別のファイルをJSONで書き込みます。

```rust
// src/config/logging.rs
use laravel::config::logging::{LogChannel, LogFormat, Logging};
use laravel::config::{self, Env};

#[config::section]
fn logging(env: &Env) -> Logging {
    Logging {
        channels: vec![
            LogChannel::stderr(),
            LogChannel::daily().level("warn").format(LogFormat::Json),
        ],
        ..Logging::from_env(env)
    }
}
```

<!-- Then declare the file in `src/config/mod.rs` with `mod logging;`. Channels listed in code replace `LOG_CHANNEL`, and ignore the `LOG_<CHANNEL>_LEVEL` variables, so give a channel its level with `level`, as the daily channel above does. -->
次に、`src/config/mod.rs`で`mod logging;`を使ってファイルを宣言します。コード内に列挙したチャンネルは`LOG_CHANNEL`を置き換え、`LOG_<CHANNEL>_LEVEL`変数を無視するため、上記の日別チャンネルのように、`level`でチャンネルのレベルを設定してください。

<a name="writing-log-messages"></a>
<!-- ## Writing log messages -->
## Writing log messages

<!-- You may write a log message from anywhere in your application with `tracing`'s macros. There's one for each level: -->
`tracing`のマクロを使うと、アプリケーション内のどこからでもログメッセージを書き込めます。各レベルに対応するマクロがあります。

```rust
tracing::trace!("Checking the post's tags");
tracing::debug!("Looking up the user");
tracing::info!("Post published");
tracing::warn!("The mail provider is slow");
tracing::error!("The welcome email couldn't be sent");
```

<!-- Each message carries the [context](#request-context) of the request or command that wrote it, so you don't need to log the request's ID or path yourself. -->
各メッセージには、それを書き込んだリクエストまたはコマンドの[context](#request-context)が含まれるため、リクエストのIDやパスを自分でログに記録する必要はありません。

<a name="structured-fields"></a>
<!-- ### Structured fields -->
### Structured fields

<!-- When a message is about a particular post or user, pass their IDs as fields instead of formatting them into the message. This handler logs each post that a user publishes: -->
メッセージが特定の投稿やユーザーに関するものである場合は、そのIDをメッセージに埋め込む代わりに、フィールドとして渡します。このハンドラーは、ユーザーが公開する各投稿をログに記録します。

```rust
use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{Post, User};

pub async fn publish(Authenticated(user): Authenticated<User>, mut post: Post) -> laravel::Result<Redirect> {
    update!(post { published_at: laravel::now() }).await?;

    tracing::info!(post.id = post.id, user.id = user.id, "Post published");

    Ok(Redirect::back())
}
```

<!-- The `text` format writes the fields after the message. The `json` format writes each field as a key, so your log aggregator can find every line about post `42`: -->
`text`形式では、メッセージの後にフィールドを書き込みます。`json`形式では、各フィールドをキーとして書き込むため、ログ集約ツールで投稿`42`に関するすべての行を見つけられます。

```text
INFO request{id=4bf92f… method=POST path=/posts/42/publish route=/posts/{post}/publish}: app::http::handlers::posts: Post published post.id=42 user.id=7
```

<!-- A field holds a number, a string, or a `bool`. To log another value with its `Display` or `Debug` implementation, prefix it with `%` or `?`. Without a prefix, a value such as a `Timestamp` doesn't compile: -->
フィールドには、数値、文字列、または `bool` を格納できます。ほかの値をその `Display` または `Debug` の実装でログに記録するには、先頭に `%` または `?` を付けます。接頭辞がないと、`Timestamp` などの値はコンパイルできません:

```rust
tracing::warn!(%user.email, ?user.email_verified_at, "The welcome email bounced");
```

<a name="request-context"></a>
<!-- ## Request context -->
## Request context

<!-- Your application handles many requests at once, so your logs mix their messages together. To tell them apart, every request runs inside a `request` span with the request's ID, method, path, and route. Each message written while Laravel handles the request carries these fields, whether your code or a package writes it: -->
アプリケーションは多数のリクエストを同時に処理するため、ログにはそれぞれのメッセージが混在します。それらを区別できるように、すべてのリクエストは、リクエストの ID、メソッド、パス、ルートを持つ `request` スパン内で実行されます。Laravel がリクエストを処理している間に書き込まれる各メッセージには、自分のコードとパッケージのどちらが書き込んだかにかかわらず、これらのフィールドが含まれます:

```text
INFO request{id=4bf92f3577b34da6a3ce929d0e0e4736 method=GET path=/users/1 route=/users/{user}}: app::users: Looking up the user
```

<!-- As each request finishes, Laravel writes a line with its [status and duration](#framework-log-lines). -->
各リクエストが完了すると、Laravel はその [status and duration](#framework-log-lines) を含む行を書き込みます。

<a name="request-ids"></a>
<!-- ### Request IDs -->
### Request IDs

<!-- Each response includes its request's ID in the `X-Request-Id` header, so when a user reports a failed request, you may search your logs for its ID. A request that arrives with an `X-Request-Id` header, such as from a load balancer, keeps that ID. To use the ID yourself, take a `RequestId` argument in your handler: -->
各レスポンスの `X-Request-Id` ヘッダーには、そのリクエストの ID が含まれるため、ユーザーからリクエストの失敗が報告された際に、その ID でログを検索できます。ロードバランサーからのリクエストなど、`X-Request-Id` ヘッダーを持つリクエストは、その ID を保持します。自分で ID を使用するには、ハンドラーで `RequestId` 引数を受け取ります:

```rust
use laravel::http::RequestId;

pub async fn show(id: RequestId) -> String {
    format!("Your request was {id}")
}
```

<a name="command-context"></a>
<!-- ### Commands, jobs, and scheduled tasks -->
### Commands, jobs, and scheduled tasks

<!-- Work outside a request gets a span of its own. Every console command runs inside a `command` span, with the command's name: -->
リクエスト外の処理には、独自のスパンが割り当てられます。すべてのコンソールコマンドは、コマンド名を持つ `command` スパン内で実行されます:

```text
INFO command{command=reports:generate}: app::reports: Generating the monthly report
```

<!-- [Long-running commands](console.md#long-running-commands), such as `serve`, `schedule:work`, and `queue:work`, have no span of their own. Instead, each request, [scheduled task](scheduling.md), and [queued job](queues.md) they run has its own span. A scheduled task's `scheduled_task` span carries its description, and a job's `job` span carries its ID, name, connection, queue, and attempt. -->
`serve`、`schedule:work`、`queue:work` などの [Long-running commands](console.md#long-running-commands) には、独自のスパンがありません。代わりに、それらが実行する各リクエスト、[scheduled task](scheduling.md)、[queued job](queues.md) が独自のスパンを持ちます。スケジュールされたタスクの `scheduled_task` スパンにはその説明が含まれ、ジョブの `job` スパンにはその ID、名前、接続、キュー、試行回数が含まれます。

<a name="adding-context"></a>
<!-- ### Adding context -->
### Adding context

<!-- Sometimes every message a request writes should say who it was for, such as the tenant in a multi-tenant application. Laravel attaches the values you add with [`laravel::context::add`](context.md#adding-values) to every message written afterward in the request, including any failure it reports. In the `text` format, the values follow the message's own fields. In the `json` format, they're the line's `context` object: -->
マルチテナントアプリケーションのテナントなど、リクエストが誰を対象としていたかを、そのリクエストが書き込むすべてのメッセージに示す必要がある場合があります。Laravel は、[`laravel::context::add`](context.md#adding-values) で追加した値を、その後リクエスト内で書き込まれるすべてのメッセージに付加します。これには、報告される失敗も含まれます。`text` 形式では、値はメッセージ自体のフィールドの後に続きます。`json` 形式では、値はその行の `context` オブジェクトになります:

```text
INFO request{id=4bf92f… method=POST path=/posts/42/publish route=/posts/{post}/publish}: app::http::handlers::posts: Post published post.id=42 user.id=7 tenant="acme"
```

<!-- To keep a value out of the logs, add it with [`add_hidden`](context.md#hidden-values) instead. -->
値をログに含めないようにするには、代わりに [`add_hidden`](context.md#hidden-values) で追加します。

<a name="errors-and-panics"></a>
<!-- ## Errors and panics -->
## Errors and panics

<!-- The [error handler](errors.md) logs each server error at the `error` level, with its type, where it happened, the errors that caused it, and the request's context. When a handler panics, the line includes the file and line where it panicked: -->
[error handler](errors.md)は、各サーバーエラーを`error`レベルで記録し、その型、発生箇所、原因となったエラー、リクエストのコンテキストを含めます。ハンドラーがパニックを起こすと、ログ行にはパニックが発生したファイルと行が含まれます。

```text
ERROR request{id=… method=GET path=/reports}: error reported error=No such file or directory (os error 2) type="core::io::error::Error" location=src/http/handlers/reports.rs:42:31 causes=[]
ERROR request{id=… method=GET path=/reports}: error reported error=panic at src/http/handlers/reports.rs:42:9: the disk is full type="laravel::exceptions::panic::Panic" causes=[]
```

<!-- The error handler logs only errors whose response has a `5xx` status. A `404` or a failed validation is an expected outcome, so it writes no `error` line. To keep a server error out of your logs too, [ignore its type](errors.md#ignoring-errors-by-type). -->
エラーハンドラーは、レスポンスのステータスが`5xx`であるエラーのみを記録します。`404`やバリデーションの失敗は想定内の結果なので、`error`のログ行は出力しません。サーバーエラーもログに記録しないようにするには、[ignore its type](errors.md#ignoring-errors-by-type)。

<a name="framework-log-lines"></a>
<!-- ## Framework log lines -->
## Framework log lines

<!-- Laravel logs its own work under `laravel::` targets. Most of these lines are at the `debug` level, so the default `info` level hides them. To see them, raise a target's level. This filter shows every database query and cache operation: -->
Laravelは、自身の処理を`laravel::`ターゲットで記録します。これらのログ行の大半は`debug`レベルなので、デフォルトの`info`レベルでは表示されません。表示するには、ターゲットのレベルを上げます。このフィルターは、すべてのデータベースクエリとキャッシュ操作を表示します。

```ini
LOG_LEVEL=info,laravel::cache=debug,sqlx::query=debug
```

<!--
| Target | Level | What it logs |
| --- | --- | --- |
| `laravel::request` | `info` | Each request as it finishes, with its `status` and `duration_ms` |
| `laravel::console` | `debug` | Each [console command](console.md) as it finishes, with its `exit_code` and `duration_ms` |
| `laravel::queue` | `debug` | Each [job](queues.md) a worker processes, with its `outcome` and `duration_ms` |
| `laravel::http::client` | `debug` | Each [outgoing request](http-client.md) as it finishes, with its `status` or `error`, and its `duration_ms` |
| `laravel::cache` | `debug` | Each key the [cache](cache.md#logging) reads, writes, or removes |
| `laravel::redis` | `debug` | Each [Redis](redis.md) command, without its arguments |
| `laravel::mail` | `debug` | Each email that a [mailer](mail.md#tracing-and-logging) sends |
| `laravel::view` | `debug` | Each [view](views.md) rendered, with its `duration_ms` |
| `sqlx::query` | `debug` | Each [database](database.md) statement. Statements slower than a second log at `warn` |
-->
| ターゲット | レベル | 記録される内容 |
| --- | --- | --- |
| `laravel::request` | `info` | 各リクエストの完了時に、その`status`と`duration_ms`を記録 |
| `laravel::console` | `debug` | 各[console command](console.md)の完了時に、その`exit_code`と`duration_ms`を含めて記録 |
| `laravel::queue` | `debug` | ワーカーが処理する各[job](queues.md)と、その`outcome`および`duration_ms` |
| `laravel::http::client` | `debug` | 各[outgoing request](http-client.md)の完了時に、その`status`または`error`、および`duration_ms`を記録 |
| `laravel::cache` | `debug` | [cache](cache.md#logging) が読み取り、書き込み、または削除する各キー |
| `laravel::redis` | `debug` | 各 [Redis](redis.md) コマンド（引数を除く） |
| `laravel::mail` | `debug` | [mailer](mail.md#tracing-and-logging) が送信する各メール |
| `laravel::view` | `debug` | レンダリングされた各[view](views.md)とその`duration_ms` |
| `sqlx::query` | `debug` | 各 [database](database.md) ステートメント。1 秒より長くかかるステートメントは `warn` で記録されます |

<a name="sending-logs-elsewhere"></a>
<!-- ## Sending logs elsewhere -->
## Sending logs elsewhere

<!-- Your channels write to your server, but you may also want your errors in an error tracker, where your team gets notified. Any service that receives `tracing` events can receive your logs through its `tracing` layer. Add the layer alongside your channels with `with_logging` in `src/app.rs`, as the [Sentry](#sentry) example below does. A layer receives every message at every level, so filter it with `with_filter` from the `tracing_subscriber` crate. -->
チャネルはサーバーにログを書き込みますが、チームに通知が届くエラートラッカーにもエラーを送信したい場合があります。`tracing`イベントを受信するサービスなら、その`tracing`レイヤーを通じてログを受信できます。以下の[Sentry](#sentry)の例のように、`src/app.rs`で`with_logging`を使い、チャネルとともにレイヤーを追加します。レイヤーはすべてのレベルのすべてのメッセージを受信するため、`tracing_subscriber`クレートの`with_filter`でフィルタリングしてください。

<!-- A [service provider](providers.md) may add a layer too, through `app.logging()` in its `register` method. [Packages](packages.md#logging) shows how. To export traces instead of log messages, see [Tracing](tracing.md). -->
[service provider](providers.md)も、`register`メソッド内で`app.logging()`を通じてレイヤーを追加できます。その方法は[Packages](packages.md#logging)で説明しています。ログメッセージの代わりにトレースをエクスポートするには、[Tracing](tracing.md)を参照してください。

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- To send errors to [Sentry](https://sentry.io), add the `sentry` crate with its `tracing` feature, and the `tracing-subscriber` crate. Then, in `src/app.rs`, add Sentry's `tracing` layer for errors, and start Sentry in a boot hook: -->
[Sentry](https://sentry.io)にエラーを送信するには、`tracing`フィーチャーを有効にして`sentry`クレートを追加し、`tracing-subscriber`クレートも追加します。次に、`src/app.rs`でエラー用のSentryの`tracing`レイヤーを追加し、ブートフックでSentryを起動します。

```rust
// src/app.rs
use laravel::Application;
use tracing_subscriber::Layer;
use tracing_subscriber::filter::LevelFilter;

Application::configure()
    .with_logging(|logging, _| {
        logging.layer(sentry::integrations::tracing::layer().with_filter(LevelFilter::ERROR));
    })
    .with_services(|app| {
        app.singleton(|_| async { Ok(sentry::init(sentry::ClientOptions::new())) });
    })
    .booted(|app| async move { app.resolve::<sentry::ClientInitGuard>().await.map(drop) })
```

<!-- Start Sentry in the boot hook, not in `main`. Your application loads `.env` into the process environment just before it boots, so `sentry::init` reads the `SENTRY_DSN` you set there. The container keeps the guard that `sentry::init` returns, and when your application exits, dropping the guard sends the events that are still waiting. Console commands often fail just before they exit, so without the guard, their last errors could be lost. -->
Sentryは`main`ではなく、ブートフックで起動してください。アプリケーションは起動直前に`.env`をプロセス環境に読み込むため、`sentry::init`はそこで設定した`SENTRY_DSN`を読み取ります。コンテナは`sentry::init`が返すガードを保持し、アプリケーションの終了時にガードがドロップされると、まだ待機中のイベントが送信されます。コンソールコマンドは終了直前に失敗することが多いため、ガードがないと最後のエラーが失われる可能性があります。

<!-- The error handler logs every server error at the `error` level, so failures arrive in Sentry along with the errors you log yourself. Sentry's layer doesn't include the values you [add to the context](#adding-context). To send failures with those values, or to send failures somewhere a layer can't reach, register a [reporter](errors.md#reporting-errors), which may read the values with `context::all()`. -->
エラーハンドラーはすべてのサーバーエラーを`error`レベルで記録するため、障害は自分で記録したエラーとともにSentryに届きます。Sentryのレイヤーには、[add to the context](#adding-context)値は含まれません。それらの値とともに障害を送信する場合や、レイヤーでは到達できない場所に障害を送信する場合は、[reporter](errors.md#reporting-errors)を登録してください。これは`context::all()`で値を読み取ることができます。

<a name="installing-the-logger-yourself"></a>
<!-- ## Installing the logger yourself -->
## Installing the logger yourself

<!-- Your application's binary installs the logger for every [console command](console.md), including `serve`. If you serve your application from your own `main` function instead, install the logger yourself, and keep the guard it returns until your application stops. Dropping the guard writes any lines still waiting, and exports any waiting [spans](tracing.md): -->
アプリケーションのバイナリは、`serve`を含むすべての[console command](console.md)にロガーをインストールします。代わりに独自の`main`関数からアプリケーションを提供する場合は、自分でロガーをインストールし、返されたガードをアプリケーションが停止するまで保持してください。ガードをドロップすると、まだ待機中の行がすべて書き込まれ、待機中の[spans](tracing.md)がすべてエクスポートされます。

```rust
let app = app::create();
let _logs = app.init_logging()?;
```
