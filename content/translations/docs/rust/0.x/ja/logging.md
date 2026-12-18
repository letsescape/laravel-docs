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
問題が発生したときにアプリケーション内部で何が起きているかを把握できるよう、Laravelは構造化ログを標準で提供しています。ログメッセージは標準エラー出力、日別ログファイル、またはその両方に、プレーンテキストまたはJSON形式で書き込めます。Laravelは各ログエントリに、その生成元のリクエスト、コマンド、またはジョブを自動的にタグ付けするため、ログの多い本番環境でも個々の操作を追跡できます。

<!-- You write log messages using the [`tracing`](https://docs.rs/tracing) crate's macros. Because Laravel builds on `tracing`, every crate in your dependency tree that uses `tracing` (including packages and database drivers) writes to the same channels in the same format. -->
ログメッセージは[`tracing`](https://docs.rs/tracing)クレートのマクロを使って書き込みます。Laravelは`tracing`を基盤としているため、依存関係ツリー内で`tracing`を使うすべてのクレート（パッケージやデータベースドライバを含む）が、同じチャネルに同じ形式で書き込みます。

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
ログレベルは、Laravelが記録するメッセージを`trace`、`debug`、`info`、`warn`、`error`のいずれかで制御します。Laravelは設定されたレベル以上のメッセージを書き込むため、`info`では`info`、`warn`、`error`のメッセージが記録されます。ログを完全に無効にするには、レベルを`off`に設定します。

<!-- You may also set different levels per module using `tracing`'s filter syntax. For example, this filter enables `debug` logs for your application while keeping HTTP client logs at `warn`: -->
`tracing`のフィルタ構文を使って、モジュールごとに異なるレベルを設定することもできます。たとえば、次のフィルタはアプリケーションの`debug`ログを有効にし、HTTPクライアントのログは`warn`に保ちます。

```ini
LOG_LEVEL=info,app=debug,hyper=warn
```

<!-- `RUST_LOG` accepts the same filter syntax. If both variables are set, `RUST_LOG` takes precedence, so a `RUST_LOG` exported in your shell overrides the `LOG_LEVEL` in `.env`. -->
`RUST_LOG`にも同じフィルタ構文を使用できます。両方の変数が設定されている場合は`RUST_LOG`が優先されるため、シェルでエクスポートされた`RUST_LOG`は、`.env`内の`LOG_LEVEL`より優先されます。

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

<!-- Laravel logs its internal activity under `laravel::` targets. Most of these entries are emitted at the `debug` level, so they stay quiet under the default `info` level. To inspect them, raise a target's level in `LOG_LEVEL`. For example, this filter logs every cache and outgoing HTTP operation: -->
Laravelは内部の動作を`laravel::`ターゲットにログ出力します。これらのエントリのほとんどは`debug`レベルで出力されるため、デフォルトの`info`レベルでは表示されません。確認するには、`LOG_LEVEL`でターゲットのレベルを上げます。たとえば、次のフィルタはすべてのキャッシュ操作と送信HTTP操作をログに記録します。

```ini
LOG_LEVEL=info,laravel::cache=debug,laravel::http::client=debug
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
-->
| ターゲット | レベル | ログに記録される内容 |
| --- | --- | --- |
| `laravel::request` | ローカルでは`info`、それ以外では`debug` | 完了した各リクエスト。`status`と`duration_ms`を含みます |
| `laravel::console` | `debug` | 完了した各[console command](console.md)。`exit_code`と`duration_ms`を含みます |
| `laravel::queue` | `debug` | 処理された各[job](queues.md)。`outcome`と`duration_ms`を含みます |
| `laravel::workflow` | `warn` | 失敗して再試行される各[workflow](workflows.md)ステップの試行。`run`、`step`、`error`を含みます |
| `laravel::http::client` | `debug` | 完了した各[outgoing request](http-client.md)。`status`または`error`と、`duration_ms`を含みます |
| `laravel::cache` | `debug` | [cache](cache.md#logging)が読み取り、書き込み、または削除する各キー |
| `laravel::redis` | `debug` | 各[Redis](redis.md)コマンド。引数は含みません |
| `laravel::mail` | `debug` | [mailer](mail.md#tracing-and-logging)によって送信された各メール |
| `laravel::view` | `debug` | レンダリングされた各[view](views.md)。`duration_ms`を含みます |

<!-- Request lines log at `info` only while `APP_ENV` is `local`, so you can watch requests in your terminal as you develop. In production, your hosting platform's access logs typically already record each request, so Laravel logs these lines at `debug` to avoid writing every request twice. If nothing in front of your application keeps access logs, you may turn the lines back on: -->
リクエストのログ行は、`APP_ENV`が`local`の場合にのみ`info`で記録されるため、開発中にターミナルでリクエストを確認できます。本番環境では通常、ホスティングプラットフォームのアクセスログに各リクエストがすでに記録されるため、Laravelは各リクエストを二重に記録しないよう、これらの行を`debug`で記録します。アプリケーションの前段にアクセスログを保持するものがない場合は、これらの行を再び有効にできます。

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

<!-- To send errors, traces, and logs to [Sentry](https://sentry.io), add the `sentry` crate (with its `tracing` feature) and `tracing-subscriber` to your `Cargo.toml`: -->
エラー、トレース、ログを[Sentry](https://sentry.io)に送信するには、`sentry`クレートを`tracing`機能とともに、また`tracing-subscriber`を`Cargo.toml`に追加します。

```toml
[dependencies]
sentry = { version = "0.49", features = ["tracing"] }
tracing-subscriber = "0.3"
```

<!-- Then register Sentry's `tracing` layers and initialize Sentry in a boot hook in `src/app.rs`: -->
次に、`src/app.rs`の起動フックでSentryの`tracing`レイヤーを登録し、Sentryを初期化します。

```rust
// src/app.rs
use laravel::prelude::*;
use sentry::integrations::tracing::{ErrorLayer, LogLayer, SpanLayer};
use tracing_subscriber::Layer;
use tracing_subscriber::filter::LevelFilter;

Application::configure()
    .with_logging(|logging, _| {
        logging
            .layer(SpanLayer::new().with_filter(LevelFilter::DEBUG))
            .layer(LogLayer::new().with_filter(LevelFilter::INFO))
            .layer(ErrorLayer::new().with_filter(LevelFilter::ERROR));
    })
    .with_services(|app| {
        app.singleton(|_| async {
            Ok(sentry::init(sentry::ClientOptions::new().traces_sample_rate(1.0)))
        });
    })
    .booted(|app| async move { app.resolve::<sentry::ClientInitGuard>().await.map(drop) })
```

<!-- Each layer handles a different signal: -->
各レイヤーは異なるシグナルを処理します。

<!--
- `SpanLayer` records each request, console command, and queued job as a trace (named by route, like `GET /users/{user}`), with database queries, cache operations, and outgoing HTTP requests as child spans. The `DEBUG` filter includes database, cache, and Redis spans.
- `LogLayer` forwards log lines at `info` and above to Sentry's logs, linked to the active trace.
- `ErrorLayer` opens a Sentry issue for each line logged at `error`, capturing both unhandled server failures and errors you log yourself.
-->
- `SpanLayer`は各リクエスト、コンソールコマンド、キューに入れられたジョブをトレースとして記録します。トレースには`GET /users/{user}`のようにルートに基づいて名前が付けられ、データベースクエリ、キャッシュ操作、外部へのHTTPリクエストが子スパンとして記録されます。`DEBUG`フィルタにはデータベース、キャッシュ、Redisのスパンが含まれます。
- `LogLayer`は、`info`以上のログ行をアクティブなトレースに関連付けてSentryのログに転送します。
- `ErrorLayer`は、`error`で記録されたログ行ごとにSentryのissueを作成し、未処理のサーバ障害と自分でログに記録したエラーの両方を取得します。

<!-- A `traces_sample_rate` of `1.0` captures every trace; in production, lower it (for example, `0.1` for 10%) to control volume. -->
`traces_sample_rate`を`1.0`にすると、すべてのトレースが取得されます。本番環境では、量を制御するためにこの値を下げてください（例えば、10%の場合は`0.1`）。

<!-- Initialize Sentry in the boot hook rather than in `main`. Laravel loads `.env` into the process environment right before booting, so `sentry::init` picks up the `SENTRY_DSN` defined there. Storing the `ClientInitGuard` in the container ensures Sentry flushes any pending events when your application exits, which keeps errors from short-lived console commands from being dropped. -->
Sentryは`main`ではなく起動フックで初期化します。Laravelは起動の直前に`.env`をプロセス環境に読み込むため、`sentry::init`はそこで定義された`SENTRY_DSN`を取得します。`ClientInitGuard`をコンテナに保存することで、アプリケーションの終了時にSentryが保留中のイベントを確実にフラッシュし、短時間で終了するコンソールコマンドのエラーが失われるのを防ぎます。

<!-- Note that Sentry's layers don't automatically include values you [added to the request context](#adding-context). To include those context values (or forward failures to a service without a tracing layer), register an error [reporter](errors.md#reporting-errors) and read them with `context::all()`. -->
Sentryのレイヤーには、[added to the request context](#adding-context)値が自動的に含まれないことに注意してください。これらのコンテキスト値を含めるには（またはトレースレイヤーのないサービスに障害を転送するには）、エラーの[reporter](errors.md#reporting-errors)を登録し、`context::all()`で値を読み取ります。
