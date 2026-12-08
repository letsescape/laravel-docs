<!-- # Logging -->
# Logging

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

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- To help you understand what's happening inside your application when something goes wrong, Laravel provides structured logging out of the box. You may write log messages to standard error, daily log files, or both, formatted as plain text or JSON. Laravel automatically tags every log entry with the request, command, or job that produced it so you can trace a single operation through busy production logs. -->
Laravelは問題が起きたときにアプリケーション内部の状況を把握できるよう、構造化ロギングを標準で提供します。ログメッセージは標準エラー出力、日別ログファイル、またはその両方へ、プレーンテキストやJSON形式で書き込めます。Laravelは各ログ項目に生成元のリクエスト、コマンド、ジョブを自動的に付加するため、大量の本番ログの中でも1つの処理を追跡できます。

<!-- You write log messages using the [`tracing`](https://docs.rs/tracing) crate's macros. Because Laravel builds on `tracing`, every crate in your dependency tree that uses `tracing` (including packages and SQLx) writes to the same channels in the same format. -->
ログメッセージは [`tracing`](https://docs.rs/tracing) クレートのマクロで記述します。Laravelは `tracing` を基盤とするため、依存関係ツリー内で `tracing` を利用するすべてのクレート（パッケージやSQLxを含む）が同じチャネルへ同じ形式で書き込みます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- A new application's `.env` file configures Laravel to write `info` messages and above to standard error. Laravel doesn't write log files unless you enable the `daily` channel. -->
新しいアプリケーションの `.env` ファイルでは、`info` 以上のメッセージを標準エラー出力に書くよう設定されています。`daily` チャネルを有効にするまで、Laravelはログファイルを書きません。

```ini
LOG_CHANNEL=stderr
LOG_LEVEL=info
```

<!-- Laravel reads these environment variables when configuring logging: -->
Laravel は、ログを設定する際に次の環境変数を読み取ります:

<!--
| Variable | What it sets | Default |
| --- | --- | --- |
| `LOG_LEVEL`, or `RUST_LOG` | The [level](#log-levels) of messages to write | `info` |
| `LOG_FORMAT` | The [format](#formats): `text` or `json` | `text` |
| `LOG_CHANNEL` | The [channels](#channels) to write to (for example, `stderr,daily`) | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | A [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_DAYS` | How many days of files the `daily` channel keeps, or `0` to keep all of them | `14` |
-->
| 変数 | 設定内容 | デフォルト |
| --- | --- | --- |
| `LOG_LEVEL`、または `RUST_LOG` | 書き込むメッセージの [level](#log-levels) | `info` |
| `LOG_FORMAT` | [format](#formats): `text` または `json` | `text` |
| `LOG_CHANNEL` | 書き込み先の[channels](#channels)（例：`stderr,daily`） | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_DAYS` | `daily` チャンネルが保持するファイルの日数。すべて保持する場合は `0` | `14` |

<a name="log-levels"></a>
<!-- ### Log levels -->
### Log levels

<!-- The log level controls which messages Laravel records: `trace`, `debug`, `info`, `warn`, or `error`. Laravel writes messages at the configured level and above, so `info` records `info`, `warn`, and `error` messages. To disable logging entirely, set the level to `off`. -->
ログレベルはLaravelが記録するメッセージを制御し、`trace`、`debug`、`info`、`warn`、`error` があります。設定したレベル以上のメッセージを記録するため、`info` では `info`、`warn`、`error` が記録されます。ロギングを完全に無効にするには、レベルを `off` に設定します。

<!-- You may also set different levels per module using `tracing`'s filter syntax. For example, this filter enables `debug` logs for your application while keeping SQLx at `warn`: -->
`tracing` のフィルター構文でモジュールごとに異なるレベルも設定できます。たとえば、このフィルターはアプリケーションの `debug` ログを有効にし、SQLxは `warn` に保ちます。

```ini
LOG_LEVEL=info,app=debug,sqlx=warn
```

<!-- `RUST_LOG` accepts the same filter syntax. If both variables are set, `RUST_LOG` takes precedence, so a `RUST_LOG` exported in your shell overrides the `LOG_LEVEL` in `.env`. -->
`RUST_LOG` も同じフィルター構文を使います。両方が設定されている場合は `RUST_LOG` が優先されるため、シェルでエクスポートした `RUST_LOG` は `.env` の `LOG_LEVEL` を上書きします。

<a name="formats"></a>
<!-- ### Formats -->
### Formats

<!-- The `text` format writes one human-readable line per message, making it easy to read in your terminal during local development. The `json` format writes one JSON object per line, which works well in production when a log aggregator collects and indexes your fields: -->
`text` 形式はメッセージごとに読みやすい1行を書き込むため、ローカル開発中のターミナルで読みやすくなります。`json` 形式は1行にJSONオブジェクトを1つ書き込み、本番環境でログ集約ツールがフィールドを収集、索引化する場合に適しています。

```ini
LOG_FORMAT=json
```

<!-- Each JSON log entry is written on a single line. It starts with the entry's `time` in UTC, its `level` (`trace`, `debug`, `info`, `warning`, or `error`), its `message`, and its `target`, the module that logged it. The request, command, scheduled task, tick, job, or workflow that wrote the entry follows as an object of its own (`request`, `job`, and so on) so log aggregators can query paths like `request.path`, `job.queue`, or `workflow.step`. The entry's own fields are under `fields`, and the [context values](#adding-context) you add are under `context`. This example is formatted across multiple lines for readability: -->
各 JSON ログエントリは 1 行で書き込まれます。先頭には、エントリの UTC での `time`、`level`（`trace`、`debug`、`info`、`warning`、または `error`）、`message`、そしてログを記録したモジュールである `target` が並びます。続いて、エントリを書き込んだリクエスト、コマンド、スケジュールされたタスク、tick、ジョブ、またはワークフローが、それぞれ独立したオブジェクト（`request`、`job` など）として記録されるため、ログ集約ツールは `request.path`、`job.queue`、`workflow.step` などのパスをクエリできます。エントリ自体のフィールドは `fields` の下に、追加した [context values](#adding-context) は `context` の下に格納されます。この例は、読みやすくするために複数行に整形されています:

```json
{
    "time": "2026-11-25T15:02:58.476885Z",
    "level": "info",
    "message": "Order shipped",
    "target": "app::orders",
    "request": {
        "id": "4bf92f…",
        "method": "POST",
        "path": "/orders/42/ship",
        "route": "/orders/{order}/ship"
    },
    "fields": {
        "order.id": 42
    }
}
```

<!-- A command, scheduled task, tick, job, or workflow names itself with `name`, for example `"job": {"name": "podcasts.process", "queue": "podcasts", …}` or `"workflow": {"name": "orders.fulfil", "run": "…", "step": "charge", "attempt": 1}`. On [Laravel Cloud](https://laravel.com/cloud), the `laravel-cloud-socket` channel sends these same lines to Cloud's Logs page, and a request's object also carries Cloud's request ID as `cloud_request_id`. When [OpenTelemetry tracing](tracing.md) is enabled, JSON lines also include `trace_id` and `span_id`. -->
コマンド、スケジュールされたタスク、tick、ジョブ、またはワークフローは、`name` を使って自身の名前を示します。たとえば、`"job": {"name": "podcasts.process", "queue": "podcasts", …}` や `"workflow": {"name": "orders.fulfil", "run": "…", "step": "charge", "attempt": 1}` です。[Laravel Cloud](https://laravel.com/cloud) では、`laravel-cloud-socket` チャネルがこれらと同じ行を Cloud の Logs ページに送信し、リクエストのオブジェクトには Cloud のリクエスト ID も `cloud_request_id` として含まれます。[OpenTelemetry tracing](tracing.md) が有効な場合、JSON 行には `trace_id` と `span_id` も含まれます。

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- Channels control where Laravel writes your logs: -->
チャネルは、Laravel がログを書き込む場所を制御します:

<!--
| Channel | Destination |
| --- | --- |
| `stderr` | Standard error, where process managers and containers collect logs. The default. |
| `stdout` | Standard output. |
| `daily` | A daily rotating file in `storage/logs` (for example, `laravel.2026-10-04.log`). |
-->
| チャンネル | 出力先 |
| --- | --- |
| `stderr` | 標準エラー出力。プロセスマネージャーやコンテナはここからログを収集します。デフォルトです。 |
| `stdout` | 標準出力。 |
| `daily` | `storage/logs` 内の日次ローテーションファイル（例：`laravel.2026-10-04.log`）。 |

<!-- To write to more than one channel at once, separate the channel names with commas in `LOG_CHANNEL`. -->
複数のチャネルに同時に書き込むには、`LOG_CHANNEL`でチャネル名をカンマ区切りで指定します。

<a name="channel-levels-and-formats"></a>
<!-- ### Channel levels and formats -->
### Channel levels and formats

<!-- By default, `LOG_LEVEL` and `LOG_FORMAT` apply to every channel. To give a specific channel a different minimum level, set `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, or `LOG_STDOUT_LEVEL`. -->
デフォルトでは `LOG_LEVEL` と `LOG_FORMAT` がすべてのチャネルに適用されます。特定のチャネルで最小レベルを変えるには、`LOG_DAILY_LEVEL`、`LOG_STDERR_LEVEL`、`LOG_STDOUT_LEVEL` を設定します。

<!-- If you want to keep a local copy of warnings and errors, add `daily` to `LOG_CHANNEL` in your `.env` file. This configuration keeps `info` messages and above on standard error but saves only warnings and errors to disk: -->
警告とエラーのローカルコピーを保存するには、`.env` ファイルの `LOG_CHANNEL` に `daily` を追加します。次の設定は標準エラー出力に `info` 以上を記録し、ディスクには警告とエラーだけを保存します。

```ini
LOG_CHANNEL=stderr,daily
LOG_LEVEL=info
LOG_DAILY_LEVEL=warn
```

<!-- To give a channel its own format, configure your channels in a `src/config/logging.rs` [config file](configuration.md#config-files). For example, this configuration keeps `stderr` as text while writing daily files as JSON: -->
チャネルごとに形式を指定するには、`src/config/logging.rs` の [config file](configuration.md#config-files) でチャネルを設定します。たとえば、次の設定は `stderr` をテキストに保ち、日別ファイルにはJSONを書き込みます。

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

<!-- Declare the module in `src/config/mod.rs` with `mod logging;`. Channels configured in code replace `LOG_CHANNEL` and ignore the `LOG_<CHANNEL>_LEVEL` variables, so specify each channel's level with `.level(...)` as shown above. -->
`src/config/mod.rs` に `mod logging;` でモジュールを宣言します。コードで設定したチャネルは `LOG_CHANNEL` を置き換え、`LOG_<CHANNEL>_LEVEL` 変数を無視するため、上の例のように `.level(...)` で各チャネルのレベルを指定してください。

<a name="writing-log-messages"></a>
<!-- ## Writing log messages -->
## Writing log messages

<!-- You may write log messages from anywhere in your application using `tracing`'s macros. There is one macro for each log level: -->
アプリケーションのどこからでも `tracing` のマクロでログメッセージを書けます。ログレベルごとにマクロが1つあります。

```rust
tracing::trace!("Checking the post's tags");
tracing::debug!("Looking up the user");
tracing::info!("Post published");
tracing::warn!("The mail provider is slow");
tracing::error!("The welcome email couldn't be sent");
```

<!-- Each message automatically includes the [context](#request-context) of the active request, command, or job, so you don't need to log the request ID or path manually. -->
各メッセージには処理中のリクエスト、コマンド、ジョブの [context](#request-context) が自動的に含まれるため、リクエストIDやパスを手動で記録する必要はありません。

<a name="structured-fields"></a>
<!-- ### Structured fields -->
### Structured fields

<!-- When a log message refers to a specific record, like a post or user, pass its IDs as structured fields rather than interpolating them into the message string. For example, this handler logs each post a user publishes: -->
ログメッセージが投稿やユーザーなどの特定のレコードに言及する場合は、そのIDをメッセージ文字列に埋め込むのではなく、構造化フィールドとして渡します。たとえば、次のハンドラーはユーザーが公開する各投稿をログに記録します。

```rust
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{Post, User};

pub async fn publish(
    Authenticated(user): Authenticated<User>,
    mut post: Post,
) -> laravel::Result<Redirect> {
    update!(post { published_at: laravel::now() }).await?;

    tracing::info!(post.id = post.id, user.id = user.id, "Post published");

    Ok(Redirect::back())
}
```

<!-- In `text` format, the fields appear after the message. In `json` format, each field becomes a key of the entry's `fields` object so your log aggregator can search for every event related to post `42`: -->
`text` 形式ではフィールドがメッセージの後に表示されます。`json` 形式では各フィールドが項目の `fields` オブジェクトのキーになるため、ログ集約ツールで投稿 `42` に関するすべてのイベントを検索できます。

```text
INFO request{id=4bf92f… method=POST path=/posts/42/publish route=/posts/{post}/publish}: app::http::handlers::posts: Post published post.id=42 user.id=7
```

<!-- Structured fields accept numbers, strings, and booleans directly. To log another type using its `Display` or `Debug` implementation, prefix the field with `%` (for `Display`) or `?` (for `Debug`). Without a prefix, types like `Timestamp` won't compile: -->
構造化フィールドには、数値、文字列、真偽値をそのまま渡せます。他の型をその`Display`または`Debug`の実装を使ってログに記録するには、フィールドの前に`%`（`Display`の場合）または`?`（`Debug`の場合）を付けます。接頭辞がないと、`Timestamp`などの型はコンパイルできません。

```rust
tracing::warn!(%user.email, ?user.email_verified_at, "The welcome email bounced");
```

<a name="request-context"></a>
<!-- ## Request context -->
## Request context

<!-- Because your application handles many requests concurrently, log lines from different requests are interleaved. To help you trace a single request, Laravel runs every request inside a `request` span containing the request's `id`, `method`, `path`, and `route`. Every log line written during that request inherits those fields, whether it comes from your application or a package: -->
アプリケーションは多数のリクエストを同時に処理するため、異なるリクエストのログ行が混在します。1つのリクエストを追跡できるよう、Laravelは `id`、`method`、`path`、`route` を含む `request` スパン内で各リクエストを実行します。そのリクエスト中に書かれるログ行は、アプリケーションとパッケージのどちらが生成しても、これらのフィールドを継承します。

```text
INFO request{id=4bf92f3577b34da6a3ce929d0e0e4736 method=GET path=/users/1 route=/users/{user}}: app::users: Looking up the user
```

<!-- When the request finishes, Laravel also writes a summary line recording its [status and duration](#framework-log-lines). For a [streamed response](responses.md#streamed-responses), download, or [event stream](responses.md#event-streams), Laravel writes that line after the last chunk is sent so the duration covers the entire response. If the client disconnects before the response finishes, Laravel logs the status as `499`. -->
リクエストが完了すると、Laravelは [status and duration](#framework-log-lines) を含む要約行も書き込みます。[streamed response](responses.md#streamed-responses)、ダウンロード、[event stream](responses.md#event-streams) では最後のチャンク送信後に記録するため、所要時間にはレスポンス全体が含まれます。完了前にクライアントが切断した場合は、ステータスを `499` として記録します。

<a name="request-ids"></a>
<!-- ### Request IDs -->
### Request IDs

<!-- Every response includes its request ID in the `X-Request-Id` header, so when a user reports an error, you can search your logs for that ID. If a request already arrives with an `X-Request-Id` header (for example, from a load balancer), Laravel preserves it. To read the request ID inside a handler, take a `RequestId` argument: -->
すべてのレスポンスは `X-Request-Id` ヘッダーにリクエストIDを含むため、ユーザーがエラーを報告したときに、そのIDでログを検索できます。ロードバランサーなどからすでに `X-Request-Id` ヘッダー付きのリクエストが届いた場合、Laravelはその値を保持します。ハンドラー内でリクエストIDを読むには、`RequestId` 引数を受け取ります。

```rust
use laravel::http::RequestId;

pub async fn show(id: RequestId) -> String {
    format!("Your request was {id}")
}
```

<a name="command-context"></a>
<!-- ### Commands, jobs, and scheduled tasks -->
### Commands, jobs, and scheduled tasks

<!-- Work running outside an HTTP request also receives a span. Every console command runs inside a `command` span that records the command's name: -->
HTTPリクエストの外で実行する処理にもスパンが付与されます。各コンソールコマンドは、コマンド名を記録する `command` スパン内で実行されます。

```text
INFO command{command=reports:generate}: app::reports: Generating the monthly report
```

<!-- [Long-running commands](console.md#long-running-commands) such as `serve`, `schedule:work`, and `queue:work` don't wrap their entire lifetime in a single `command` span. Instead, each individual request, [scheduled task](scheduling.md), or [queued job](queues.md) they execute runs in its own span: a `scheduled_task` span records the task's description, and a `job` span records the job's ID, name, connection, queue, and attempt. -->
`serve`、`schedule:work`、`queue:work` などの [Long-running commands](console.md#long-running-commands) は、全実行期間を1つの `command` スパンで囲みません。実行する各リクエスト、[scheduled task](scheduling.md)、[queued job](queues.md) がそれぞれ独自のスパン内で実行されます。`scheduled_task` スパンはタスクの説明を記録し、`job` スパンはジョブのID、名前、接続、キュー、試行回数を記録します。

<a name="adding-context"></a>
<!-- ### Adding context -->
### Adding context

<!-- Sometimes every log entry written during a request should include shared information, such as the current tenant in a multi-tenant application. Any context value you add with [`laravel::context::add`](context.md#adding-to-the-context) is automatically attached to every subsequent log entry in that request, including reported errors. In `text` format, context fields appear after the message's fields; in `json` format, they appear under the entry's `context` object: -->
マルチテナントアプリケーションの現在のテナントなど、リクエスト中のすべてのログ項目に共通情報を含めたい場合があります。[`laravel::context::add`](context.md#adding-to-the-context) で追加したコンテキスト値は、報告されたエラーを含め、そのリクエストの以降のすべてのログ項目に自動的に付加されます。`text` 形式ではメッセージのフィールドの後に、`json` 形式では項目の `context` オブジェクト内に表示されます。

```text
INFO request{id=4bf92f… method=POST path=/posts/42/publish route=/posts/{post}/publish}: app::http::handlers::posts: Post published post.id=42 user.id=7 tenant="acme"
```

<!-- To store a context value without writing it to your logs, use [`add_hidden`](context.md#hidden-values) instead. -->
コンテキスト値をログに書かずに保存するには、[`add_hidden`](context.md#hidden-values) を使います。

<a name="errors-and-panics"></a>
<!-- ## Errors and panics -->
## Errors and panics

<!-- The [error handler](errors.md) logs every `5xx` server failure at the `error` level. The entry's message is the error's own message, and its fields record the error's type, source location, and request context, along with its chain of causes when it has any. When a handler panics, the log entry includes the file and line where the panic occurred: -->
[error handler](errors.md) はすべての `5xx` サーバー障害を `error` レベルで記録します。項目のメッセージはエラー自身のメッセージで、フィールドにはエラーの型、ソース位置、リクエストコンテキスト、存在する場合は原因の連鎖も記録されます。ハンドラーがパニックした場合、ログ項目には発生したファイルと行が含まれます。

```text
ERROR request{id=… method=GET path=/reports}: laravel::errors: No such file or directory (os error 2) type="core::io::error::Error" location=src/http/handlers/reports.rs:42:31
ERROR request{id=… method=GET path=/reports}: laravel::errors: panic at src/http/handlers/reports.rs:42:9: the disk is full type="laravel::errors::panic::Panic" location=src/http/handlers/reports.rs:42:9
```

<!-- In `json` format, the error's type, location, and causes are under the entry's `error` object instead of its `fields`: -->
`json` 形式では、エラーの型、位置、原因は `fields` ではなく項目の `error` オブジェクトに入ります。

```json
{"time": "2026-11-25T15:02:58.476885Z", "level": "error", "message": "the report couldn't be read", "target": "laravel::errors", "error": {"type": "core::io::error::Error", "location": "src/http/handlers/reports.rs:42:31", "causes": ["No such file or directory (os error 2)"]}, "request": {"id": "4bf92f…", "method": "GET", "path": "/reports", "route": "/reports"}}
```

<!-- The error handler only logs `5xx` failures. Client errors like `404` or failed validation are expected outcomes and don't produce `error` log entries. To exclude a specific server error from your logs as well, [ignore its type](errors.md#ignoring-errors-by-type). -->
エラーハンドラーは`5xx`の失敗のみをログに記録します。`404`やバリデーションの失敗などのクライアントエラーは想定される結果であり、`error`のログエントリは生成されません。特定のサーバーエラーもログから除外するには、[ignore its type](errors.md#ignoring-errors-by-type)。

<a name="framework-log-lines"></a>
<!-- ## Framework log lines -->
## Framework log lines

<!-- Laravel logs its internal activity under `laravel::` targets. Most of these entries are emitted at the `debug` level, so they stay quiet under the default `info` level. To inspect them, raise a target's level in `LOG_LEVEL`. For example, this filter logs every database query and cache operation: -->
Laravelは内部動作を `laravel::` ターゲットに記録します。多くは `debug` レベルのため、デフォルトの `info` では表示されません。調べるには `LOG_LEVEL` でターゲットのレベルを上げます。たとえば、次のフィルターはすべてのデータベースクエリとキャッシュ操作を記録します。

```ini
LOG_LEVEL=info,laravel::cache=debug,sqlx::query=debug
```

<!--
| Target | Level | What it logs |
| --- | --- | --- |
| `laravel::request` | `info` locally, `debug` otherwise | Each completed request, including `status` and `duration_ms` |
| `laravel::console` | `debug` | Each completed [console command](console.md), including `exit_code` and `duration_ms` |
| `laravel::queue` | `debug` | Each processed [job](queues.md), including `outcome` and `duration_ms` |
| `laravel::workflow` | `warn` | Each failed [workflow](workflows.md) step attempt that will be retried, including `run`, `step`, and `error` |
| `laravel::http::client` | `debug` | Each completed [outgoing request](http-client.md), including `status` or `error` and `duration_ms` |
| `laravel::cache` | `debug` | Each key the [cache](cache.md#logging) reads, writes, or removes |
| `laravel::redis` | `debug` | Each [Redis](redis.md) command, without its arguments |
| `laravel::mail` | `debug` | Each email sent by a [mailer](mail.md#tracing-and-logging) |
| `laravel::view` | `debug` | Each rendered [view](views.md), including `duration_ms` |
| `sqlx::query` | `debug` | Each [database](database.md) statement (statements slower than one second log at `warn`) |
-->
| ターゲット | レベル | 記録する内容 |
| --- | --- | --- |
| `laravel::request` | ローカルでは`info`、それ以外では`debug` | 完了した各リクエスト（`status`と`duration_ms`を含む） |
| `laravel::console` | `debug` | 完了した各[console command](console.md)（`exit_code`と`duration_ms`を含む） |
| `laravel::queue` | `debug` | 処理された各[job](queues.md)（`outcome`と`duration_ms`を含む） |
| `laravel::workflow` | `warn` | 再試行される、失敗した各 [workflow](workflows.md) ステップの試行。`run`、`step`、`error` を含む |
| `laravel::http::client` | `debug` | 完了した各[outgoing request](http-client.md)（`status`または`error`、および`duration_ms`を含む） |
| `laravel::cache` | `debug` | [cache](cache.md#logging)が読み取り、書き込み、または削除する各キー |
| `laravel::redis` | `debug` | 各[Redis](redis.md)コマンド（引数を除く） |
| `laravel::mail` | `debug` | [mailer](mail.md#tracing-and-logging) によって送信された各メール |
| `laravel::view` | `debug` | レンダリングされた各[view](views.md)（`duration_ms`を含む） |
| `sqlx::query` | `debug` | 各 [database](database.md) ステートメント（実行に1秒を超える時間がかかるステートメントは `warn` でログに記録されます） |

<!-- Request lines log at `info` only while `APP_ENV` is `local`, so you can watch requests in your terminal as you develop. In production, your hosting platform's access logs typically already record each request, so Laravel logs these lines at `debug` to avoid writing every request twice. If nothing in front of your application keeps access logs, you may turn the lines back on: -->
リクエスト行は `APP_ENV` が `local` のときだけ `info` で記録され、開発中にターミナルで確認できます。本番ではホスティング基盤のアクセスログが通常すでに各リクエストを記録するため、Laravelは二重記録を避けるよう `debug` にします。アプリケーションの前段でアクセスログを保存していない場合は、これらの行を再び有効にできます。

```ini
LOG_LEVEL=info,laravel::request=debug
```

<a name="sending-logs-elsewhere"></a>
<!-- ## Sending logs elsewhere -->
## Sending logs elsewhere

<!-- While channels write to standard output or local files, you may also want to forward errors to an external tracker that alerts your team. Any service that integrates with `tracing` can receive your logs through a `tracing` layer registered with `with_logging` in `src/app.rs`. Custom layers receive events at every level by default, so attach a filter with `with_filter` from `tracing_subscriber`. -->
チャネルは標準出力やローカルファイルに書き込みますが、チームに通知する外部追跡サービスへエラーを転送したい場合もあります。`tracing` と連携するサービスは、`src/app.rs` の `with_logging` で登録した `tracing` レイヤーを通してログを受信できます。カスタムレイヤーはデフォルトですべてのレベルのイベントを受け取るため、`tracing_subscriber` の `with_filter` でフィルターを付けてください。

<!-- A [service provider](packages.md#service-providers) may also register a layer via `app.logging()` in its `register` method. To learn more about registering layers from a package, check out the package development guide's section on [logging](packages.md#logging). If you'd like to export distributed traces instead of log messages, check out the [tracing guide](tracing.md). -->
[service provider](packages.md#service-providers) は `register` メソッドの `app.logging()` からレイヤーを登録することもできます。パッケージからの登録については、パッケージ開発ガイドの [logging](packages.md#logging) を参照してください。ログメッセージではなく分散トレースをエクスポートする場合は、[tracing guide](tracing.md) を参照してください。

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- To send errors to [Sentry](https://sentry.io), add the `sentry` crate (with its `tracing` feature) and `tracing-subscriber` to your `Cargo.toml`. Then register Sentry's `tracing` layer for errors and initialize Sentry in a boot hook in `src/app.rs`: -->
[Sentry](https://sentry.io) にエラーを送るには、`Cargo.toml` に `sentry` クレート（`tracing` 機能付き）と `tracing-subscriber` を追加します。次にエラー用のSentryの `tracing` レイヤーを登録し、`src/app.rs` の起動フックでSentryを初期化します。

```rust
// src/app.rs
use laravel::prelude::*;
use tracing_subscriber::Layer;
use tracing_subscriber::filter::LevelFilter;

Application::configure()
    .with_logging(|logging, _| {
        logging.layer(
            sentry::integrations::tracing::layer().with_filter(LevelFilter::ERROR),
        );
    })
    .with_services(|app| {
        app.singleton(|_| async { Ok(sentry::init(sentry::ClientOptions::new())) });
    })
    .booted(|app| async move { app.resolve::<sentry::ClientInitGuard>().await.map(drop) })
```

<!-- Initialize Sentry in the boot hook rather than in `main`. Laravel loads `.env` into the process environment right before booting, so `sentry::init` picks up the `SENTRY_DSN` defined there. Storing the `ClientInitGuard` in the container ensures Sentry flushes any pending events when your application exits, which keeps errors from short-lived console commands from being dropped. -->
Sentryは `main` ではなく起動フックで初期化してください。Laravelは起動直前に `.env` をプロセス環境に読み込むため、`sentry::init` はそこで定義した `SENTRY_DSN` を取得します。`ClientInitGuard` をコンテナに保持すると、アプリケーション終了時にSentryが保留中のイベントを送信し、短時間で終了するコンソールコマンドのエラーが失われるのを防げます。

<!-- Because the error handler logs every server failure at the `error` level, failures arrive in Sentry alongside errors you log yourself. Note that Sentry's tracing layer doesn't automatically include values you [added to the request context](#adding-context). To include those context values (or forward failures to a service without a tracing layer), register an error [reporter](errors.md#reporting-errors) and read them with `context::all()`. -->
エラーハンドラーはすべてのサーバー障害を `error` レベルで記録するため、自分で記録したエラーとともにSentryへ届きます。Sentryのtracingレイヤーは [added to the request context](#adding-context) の値を自動では含めません。これらの値を含める場合や、tracingレイヤーを持たないサービスへ障害を転送する場合は、エラー [reporter](errors.md#reporting-errors) を登録し、`context::all()` で値を取得してください。
