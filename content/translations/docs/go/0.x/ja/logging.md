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

<!-- To help you understand what's happening inside your application when something goes wrong, Laravel provides structured logging out of the box. You may write log messages to standard error, daily log files, or both, formatted as plain text or JSON. Laravel automatically tags every log line with the request, command, or job that wrote it, so you can trace a single operation through busy production logs. -->
問題が発生したときにアプリケーション内部の状況を把握できるよう、Laravel は構造化ログを標準で提供します。ログメッセージをプレーンテキストまたは JSON 形式で、標準エラー出力、日別ログファイル、またはその両方に書き込めます。Laravel は各ログ行に、その行を書き込んだリクエスト、コマンド、ジョブのタグを自動的に付けるため、大量の本番ログの中でも一つの処理を追跡できます。

<!-- You write log messages with `log/slog`, Go's structured logger. When your application starts, Laravel makes its logger the default `slog` logger, so every package you use that logs with `slog` writes to the same channels in the same format. -->
ログメッセージは Go の構造化ロガーである `log/slog` で書き込みます。アプリケーションの起動時に Laravel は自身のロガーをデフォルトの `slog` ロガーに設定します。そのため、使用するすべてのパッケージのうち `slog` でログを出力するものは、同じチャネルに同じ形式で書き込みます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- A new application's `.env` file configures Laravel to write `info` messages and above to standard error. Laravel doesn't write log files unless you enable the `daily` channel. -->
新しいアプリケーションの `.env` ファイルでは、Laravel が `info` 以上のメッセージを標準エラー出力に書き込むよう設定されています。`daily` チャネルを有効にしない限り、Laravel はログファイルを書き込みません。

```ini
LOG_CHANNEL=stderr
LOG_LEVEL=info
```

<!-- Laravel reads these environment variables when configuring logging: -->
Laravel は、ログを設定する際に次の環境変数を読み取ります。

<!--
| Variable | What it sets | Default |
| --- | --- | --- |
| `LOG_LEVEL` | The [level](#log-levels) of messages to write, with optional per-package overrides like `info,sms=debug` | `info` |
| `LOG_FORMAT` | The [format](#formats): `text` or `json` | `text` |
| `LOG_CHANNEL` | The [channels](#channels) to write to (for example, `stderr,daily`) | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | A [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_FORMAT`, `LOG_STDERR_FORMAT`, `LOG_STDOUT_FORMAT` | A [channel's own format](#channel-levels-and-formats) | `LOG_FORMAT` |
| `LOG_DAILY_DAYS` | How many days of files the `daily` channel keeps, or `0` to keep all of them | `14` |
-->
| 変数 | 設定内容 | デフォルト |
| --- | --- | --- |
| `LOG_LEVEL` | 書き込むメッセージの[level](#log-levels)。`info,sms=debug`のようにパッケージごとのオーバーライドを任意で指定可能 | `info` |
| `LOG_FORMAT` | [format](#formats): `text` または `json` | `text` |
| `LOG_CHANNEL` | 書き込み先の[channels](#channels)（例：`stderr,daily`） | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_FORMAT`, `LOG_STDERR_FORMAT`, `LOG_STDOUT_FORMAT` | [channel's own format](#channel-levels-and-formats) | `LOG_FORMAT` |
| `LOG_DAILY_DAYS` | `daily` チャンネルがファイルを保持する日数。すべて保持する場合は `0` | `14` |

<a name="log-levels"></a>
<!-- ### Log levels -->
### Log levels

<!-- The log level controls which messages Laravel records: `debug`, `info`, `warning`, or `error`. Laravel writes messages at the configured level and above, so `info` records `info`, `warning`, and `error` messages, and drops `debug` messages. -->
ログレベルは Laravel が記録するメッセージを `debug`、`info`、`warning`、`error` から決定します。Laravel は設定したレベル以上のメッセージを書き込むため、`info` では `info`、`warning`、`error` のメッセージを記録し、`debug` のメッセージを破棄します。

<!-- The level applies to your own messages and to Laravel's alike. For example, setting `LOG_LEVEL=debug` also shows each database query your application runs, along with the other [framework log lines](#framework-log-lines) that Laravel writes at the `debug` level. -->
このレベルは自分のメッセージにも Laravel のメッセージにも適用されます。例えば `LOG_LEVEL=debug` を設定すると、Laravel が `debug` レベルで書き込む他の [framework log lines](#framework-log-lines) とともに、アプリケーションが実行する各データベースクエリも表示されます。

<!-- You may also set a different level for specific packages by appending comma-separated `package=level` entries to `LOG_LEVEL`. Each package name matches either a full import path or its trailing path segments. For example, this setting keeps most logs at `info`, enables `debug` logs for `app/orders`, and raises `sms` to `warning`: -->
`LOG_LEVEL` にカンマ区切りの `package=level` エントリを追加して、特定のパッケージに別のレベルを設定することもできます。各パッケージ名は完全なインポートパス、またはその末尾のパス部分に一致します。例えば次の設定では、大部分のログを `info` に保ちながら、`app/orders` の `debug` ログを有効にし、`sms` のレベルを `warning` に上げます：

```ini
LOG_LEVEL=info,app/orders=debug,sms=warning
```

<a name="formats"></a>
<!-- ### Formats -->
### Formats

<!-- The `text` format writes each message as one line of `key=value` pairs, making it easy to read in your terminal during local development. The `json` format writes one JSON object per line, which works well in production when a log service collects and indexes your fields: -->
`text` 形式では、各メッセージを `key=value` のペアからなる一行として書き込み、ローカル開発中にターミナルで読みやすくします。`json` 形式では一行に一つの JSON オブジェクトを書き込むため、ログサービスがフィールドを収集してインデックス化する本番環境に適しています：

```ini
LOG_FORMAT=json
```

<!-- Each JSON line starts with the message's `time` in UTC, its lowercase `level` (`debug`, `info`, `warning`, or `error`), and its `message`, followed by the record's structured fields and any active request, command, job, or task tags. Values you [add to the context](#adding-context) with `log.With` appear under `context`. For example, a handler that logs an order during a request writes this JSON object on a single line (formatted across multiple lines here for readability): -->
各 JSON 行は UTC のメッセージ `time`、小文字の `level`（`debug`、`info`、`warning`、`error`）、`message` で始まり、その後にレコードの構造化フィールドと、アクティブなリクエスト、コマンド、ジョブ、タスクのタグが続きます。`log.With` で [add to the context](#adding-context) した値は `context` の下に表示されます。例えば、リクエスト中に注文を記録するハンドラーは、次の JSON オブジェクトを一行で書き込みます（ここでは読みやすさのため複数行で表示しています）：

```json
{
    "time": "2026-11-10T03:53:15.478213Z",
    "level": "info",
    "message": "Order placed.",
    "order": 1042,
    "total": 4999,
    "request_id": "ab42b08da41e7b2ddd21a1bf552b06d7",
    "context": {
        "tenant": "acme"
    }
}
```

<!-- On [Laravel Cloud](https://laravel.com/cloud), the `laravel-cloud-socket` channel sends these same JSON lines to Cloud's Logs page. When [tracing](tracing.md) is enabled and a span is active, JSON lines also include `trace_id` and `span_id` so you can jump between logs and traces. -->
[Laravel Cloud](https://laravel.com/cloud) では、`laravel-cloud-socket` チャネルが同じ JSON 行を Cloud の Logs ページへ送信します。[tracing](tracing.md) が有効でアクティブなスパンがある場合、JSON 行に `trace_id` と `span_id` も含まれるため、ログとトレースの間を移動できます。

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- Channels control where Laravel writes your logs: -->
チャンネルは、Laravel がログを書き込む場所を制御します。

<!--
| Channel | Destination |
| --- | --- |
| `stderr` | Standard error, where process managers and containers collect logs. The default. |
| `stdout` | Standard output. |
| `daily` | A file for each day in `storage/logs` (like `laravel-2026-11-12.log`). |
-->
| チャンネル | 出力先 |
| --- | --- |
| `stderr` | プロセスマネージャーやコンテナがログを収集する標準エラー出力。デフォルト。 |
| `stdout` | 標準出力。 |
| `daily` | `storage/logs` 内の日ごとのファイル（`laravel-2026-11-12.log` など）。 |

<!-- To write to more than one channel at once, separate the channel names with commas in `LOG_CHANNEL`. -->
複数のチャンネルに同時に書き込むには、`LOG_CHANNEL`でチャンネル名をカンマで区切ります。

<a name="channel-levels-and-formats"></a>
<!-- ### Channel levels and formats -->
### Channel levels and formats

<!-- By default, `LOG_LEVEL` and `LOG_FORMAT` apply to every channel. To give a specific channel a different minimum level, set `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, or `LOG_STDOUT_LEVEL`. -->
デフォルトでは `LOG_LEVEL` と `LOG_FORMAT` がすべてのチャネルに適用されます。特定のチャネルに別の最低レベルを指定するには、`LOG_DAILY_LEVEL`、`LOG_STDERR_LEVEL`、`LOG_STDOUT_LEVEL` を設定します。

<!-- If you want to keep a local copy of warnings and errors, add `daily` to `LOG_CHANNEL` in your `.env` file. This configuration keeps `info` messages and above on standard error but saves only warnings and errors to disk: -->
警告とエラーのローカルコピーを保持するには、`.env` ファイルの `LOG_CHANNEL` に `daily` を追加します。次の設定では、標準エラー出力には `info` 以上のメッセージを書き込み、ディスクには警告とエラーだけを保存します：

```ini
LOG_CHANNEL=stderr,daily
LOG_LEVEL=info
LOG_DAILY_LEVEL=warning
```

<!-- To give a channel its own format, set `LOG_DAILY_FORMAT`, `LOG_STDERR_FORMAT`, or `LOG_STDOUT_FORMAT`. For example, this configuration keeps `stderr` as text while writing daily files as JSON: -->
チャネル独自の形式を指定するには、`LOG_DAILY_FORMAT`、`LOG_STDERR_FORMAT`、`LOG_STDOUT_FORMAT` を設定します。例えば次の設定では `stderr` をテキストのままにし、日別ファイルを JSON で書き込みます：

```ini
LOG_CHANNEL=stderr,daily
LOG_FORMAT=text
LOG_DAILY_FORMAT=json
```

<a name="writing-log-messages"></a>
<!-- ## Writing log messages -->
## Writing log messages

<!-- You may write log messages from anywhere in your application using the functions in `log/slog`. There is one function for each log level: -->
`log/slog` の関数を使用すると、アプリケーションのどこからでもログメッセージを書き込めます。ログレベルごとに関数があります：

```go
slog.DebugContext(ctx, "Looking up the user.")
slog.InfoContext(ctx, "Order placed.")
slog.WarnContext(ctx, "The mail provider is slow.")
slog.ErrorContext(ctx, "The welcome email couldn't be sent.")
```

<!-- Pass the request `r` as the context in a handler, and the `ctx` your code receives everywhere else. Each message then automatically includes the [context](#request-context) of the active request, command, or job, so you don't need to log the request ID manually. A message logged without a context (with `slog.Info`, for example) doesn't carry it, so always use the functions whose names end in `Context`. -->
ハンドラではリクエスト`r`をコンテキストとして渡し、それ以外の場所ではコードが受け取る`ctx`を渡します。各メッセージには、実行中のリクエスト、コマンド、またはジョブの[context](#request-context)が自動的に含まれるため、リクエストIDを手動でログに記録する必要はありません。コンテキストなしで（たとえば`slog.Info`で）記録されたメッセージにはこれが含まれないため、名前が`Context`で終わる関数を常に使用してください。

<a name="structured-fields"></a>
<!-- ### Structured fields -->
### Structured fields

<!-- When a log message refers to a specific record such as an order or a user, pass its details as structured fields rather than formatting them into the message's text. A message whose text never changes is one you can search for and count. Each field is a key followed by its value. For example, this handler logs each order a customer places: -->
ログメッセージが注文やユーザーなどの特定のレコードを指す場合、その詳細をメッセージ本文に埋め込むのではなく、構造化フィールドとして渡してください。本文が変わらないメッセージは検索や集計ができます。各フィールドはキーの後に値を指定します。例えば次のハンドラーは、顧客が行う各注文を記録します：

```go
package orders

import (
	"log/slog"

	"go.laravel.com/web"

	"app/store"
)

func Store(r *web.Request) *web.Response {
	var form struct {
		Product int `json:"product"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}

	order, err := store.PlaceOrder(r, form.Product)
	if err != nil {
		return web.Fail(err)
	}

	slog.InfoContext(r, "Order placed.", "order", order.ID, "total", order.Total)

	return web.Created(order)
}
```

<!-- In `text` format, the fields appear after the message. In `json` format, each field becomes a JSON key, so your log service can search for every line related to order `1042`: -->
`text` 形式ではフィールドがメッセージの後に表示されます。`json` 形式では各フィールドが JSON キーになるため、ログサービスで注文 `1042` に関連するすべての行を検索できます：

```text
time=2026-11-10T03:53:15.478Z level=INFO msg="Order placed." order=1042 total=4999 request_id=ab42b08da41e7b2ddd21a1bf552b06d7
```

<!-- To nest several fields that belong together under one key (like a customer's ID and email address), use `slog.Group`. In `text` format, the group's name prefixes each of its keys (`customer.id=7`): -->
関連する複数のフィールド（顧客のIDとメールアドレスなど）を1つのキーの下にネストするには、`slog.Group`を使用します。`text`形式では、グループ内の各キーにグループ名が接頭辞として付加されます（`customer.id=7`）。

```go
slog.InfoContext(r, "Order placed.",
	"order", order.ID,
	slog.Group("customer", "id", order.UserID, "email", order.Email),
)
```

<a name="request-context"></a>
<!-- ## Request context -->
## Request context

<!-- Because your application handles many requests concurrently, log lines from different requests are interleaved. To help you trace a single request, Laravel gives each request an ID and adds it, as `request_id`, to every message logged with the request's context, whether the message comes from your application or a package: -->
アプリケーションは多数のリクエストを並行処理するため、異なるリクエストのログ行が混在します。一つのリクエストを追跡できるよう、Laravel は各リクエストに ID を割り当て、アプリケーションとパッケージのどちらからのメッセージでも、そのリクエストのコンテキストで記録するすべてのメッセージに `request_id` として追加します：

```text
time=2026-11-10T03:53:15.478Z level=INFO msg="Looking up the user." request_id=4bf92f3577b34da6a3ce929d0e0e4736
```

<!-- When the request finishes, Laravel also writes a line recording its [status and duration](#framework-log-lines). -->
リクエストが完了すると、Laravel は [status and duration](#framework-log-lines) を記録する行も書き込みます。

<a name="request-ids"></a>
<!-- ### Request IDs -->
### Request IDs

<!-- Every response includes its request ID in the `X-Request-Id` header, so when a user reports an error, you can search your logs for that ID. If a request already arrives with an `X-Request-Id` header (for example, from a load balancer), Laravel preserves it. To read the request ID inside a handler, call `r.ID()`: -->
すべてのレスポンスには `X-Request-Id` ヘッダーにリクエスト ID が含まれるため、ユーザーからエラーの報告があったら、その ID でログを検索できます。リクエストがすでに `X-Request-Id` ヘッダーを持って届いた場合（例えばロードバランサー経由の場合）、Laravel はその値を保持します。ハンドラー内でリクエスト ID を読むには `r.ID()` を呼び出します：

```go
func Show(r *web.Request) *web.Response {
	return web.Text("Your request was " + r.ID())
}
```

<!-- In code that receives only a context, like a service your handler calls, use `web.RequestID(ctx)` instead. -->
ハンドラが呼び出すサービスなど、コンテキストのみを受け取るコードでは、代わりに`web.RequestID(ctx)`を使用します。

<a name="command-context"></a>
<!-- ### Commands, jobs, and scheduled tasks -->
### Commands, jobs, and scheduled tasks

<!-- Work running outside an HTTP request is tagged too. Every line logged with a [console command's](console.md) context records the command's name: -->
HTTP リクエストの外で実行する処理にもタグが付きます。[console command's](console.md) コンテキストで記録するすべての行にはコマンド名が記録されます：

```text
time=2026-11-10T04:00:00.112Z level=INFO msg="Generating the monthly report." command=reports:generate
```

<!-- [Long-running commands](console.md#long-running-commands) such as `serve`, `schedule:work`, and `queue:work` don't tag their lines with their own name. Instead, each individual request, [scheduled task](scheduling.md), [tick](tasks.md#ticks), [queued job](queues.md), or [workflow](workflows.md) they run tags its own lines: a scheduled task records its name as `task`, a tick records its name as `tick`, a job records its name and ID as `job` and `job_id`, and a workflow records its name and run ID as `workflow` and `workflow_run` (plus `step` and `attempt` while running a step). -->
`serve`、`schedule:work`、`queue:work` などの [Long-running commands](console.md#long-running-commands) は、自分の名前をログ行に付けません。代わりに、実行する個々のリクエスト、[scheduled task](scheduling.md)、[tick](tasks.md#ticks)、[queued job](queues.md)、[workflow](workflows.md) がそれぞれの行にタグを付けます。スケジュールタスクは名前を `task`、ティックは名前を `tick`、ジョブは名前と ID を `job` と `job_id` として記録します。ワークフローは名前と実行 ID を `workflow` と `workflow_run` として記録し、ステップ実行中は `step` と `attempt` も記録します。

<a name="adding-context"></a>
<!-- ### Adding context -->
### Adding context

<!-- Sometimes every log line written during a request should include shared information, like the current tenant in a multi-tenant application. Any value you add to the request's context with `log.With`, from Laravel's `log` package, is automatically attached to every later line logged with that context. A [middleware](middleware.md) is a good place to add it: -->
マルチテナントアプリケーションの現在のテナントなど、リクエスト中に書き込まれるすべてのログ行に共通の情報を含めたい場合があります。Laravelの`log`パッケージにある`log.With`を使ってリクエストのコンテキストに追加した値は、その後、そのコンテキストで記録されるすべてのログ行に自動的に付加されます。これを追加する場所としては[middleware](middleware.md)が適しています。

```go
package middleware

import (
	"strings"

	"go.laravel.com/log"
	"go.laravel.com/web"
)

func IdentifyTenant(r *web.Request, next web.Next) *web.Response {
	tenant, _, _ := strings.Cut(r.Host, ".")

	return next(r.WithContext(log.With(r, "tenant", tenant)))
}
```

<!-- The value reaches the lines of the code the request calls, the errors the request reports, and the [queued jobs](queues.md) the request dispatches. In `text` format, the value appears after the message's own fields, and in `json` format it appears under `context`: -->
この値は、リクエストが呼び出すコードのログ行、リクエストが報告するエラー、リクエストがディスパッチする [queued jobs](queues.md) にも届きます。`text` 形式ではメッセージ自体のフィールドの後に表示され、`json` 形式では `context` の下に表示されます：

```text
time=2026-11-10T03:53:15.478Z level=INFO msg="Order placed." order=1042 total=4999 request_id=ab42b08da41e7b2ddd21a1bf552b06d7 tenant=acme
```

<!-- Laravel writes the line for each finished request with the context the request started with, so that line carries the request's ID but not a value that a middleware adds. To store a value without writing it to your logs, use [`log.WithHidden`](context.md#hidden-values) instead. To learn more, check out the context guide's section on [values for log lines and jobs](context.md#adding-to-the-context). -->
Laravel は各リクエストの完了行を、リクエスト開始時のコンテキストで書き込みます。そのため、その行にはリクエスト ID は含まれますが、ミドルウェアが追加した値は含まれません。ログに書き込まずに値を保存するには、代わりに [`log.WithHidden`](context.md#hidden-values) を使用します。詳しくはコンテキストガイドの [values for log lines and jobs](context.md#adding-to-the-context) を参照してください。

<a name="errors-and-panics"></a>
<!-- ## Errors and panics -->
## Errors and panics

<!-- The [error handler](errors.md) logs every `5xx` server failure at the `error` level, recording the error's message, the request's method and path, and the request context. Because a Go error carries no stack trace, the line also includes a `location` field with the file and line where your handler or middleware called `web.Fail`, and a `type` field with the error's Go type. When a handler panics, the `location` is the line that panicked, and the line includes the panic's `stack`, starting at that line: -->
[error handler](errors.md) はすべての `5xx` サーバーエラーを `error` レベルで記録し、エラーメッセージ、リクエストのメソッドとパス、リクエストコンテキストを含めます。Go のエラーにはスタックトレースがないため、ログ行にはハンドラーやミドルウェアが `web.Fail` を呼んだファイルと行を示す `location` フィールドと、エラーの Go 型を示す `type` フィールドも含まれます。ハンドラーでパニックが発生した場合、`location` はパニックの発生行となり、その行から始まるパニックの `stack` も含まれます：

```text
time=2026-11-10T03:53:15.478Z level=ERROR msg="charge declined" method=POST path=/orders location=/srv/app/handlers/orders/orders.go:42 type=*errors.errorString request_id=6f1c0a9d2b3e4f5a8c7d9e0f1a2b3c4d
time=2026-11-10T03:54:02.031Z level=ERROR msg="panic: runtime error: index out of range [3] with length 3" method=GET path=/reports location=/srv/app/handlers/reports/reports.go:27 type=*web.PanicError stack="goroutine 34 [running]:\n…" request_id=0b7e2d4c9a1f4e6b8d3c5a7f9e1b2d4c
```

<!-- The error handler only logs `5xx` failures. Client errors like a `404` or failed validation are expected outcomes and don't produce `error` lines. To exclude a specific server error from your logs as well, [ignore it](errors.md#ignoring-errors). -->
エラーハンドラは`5xx`の失敗のみをログに記録します。`404`やバリデーションの失敗などのクライアントエラーは想定内の結果であり、`error`のログ行は生成されません。特定のサーバーエラーもログから除外するには、[ignore it](errors.md#ignoring-errors)。

<!-- When you handle an error and carry on, report it rather than logging it yourself. Call [`r.Report`](errors.md#reporting-and-carrying-on) in a handler, or `laravel.Report(ctx, err)` in other code, and Laravel logs the error and passes it to your error tracker. -->
エラーを処理して続行する場合は、自分でログに記録するのではなく、報告してください。ハンドラでは[`r.Report`](errors.md#reporting-and-carrying-on)を、それ以外のコードでは`laravel.Report(ctx, err)`を呼び出すと、Laravelがエラーをログに記録し、エラートラッカーに渡します。

<a name="framework-log-lines"></a>
<!-- ## Framework log lines -->
## Framework log lines

<!-- Laravel logs its own activity too. Most of these lines are written at the `debug` level, so they stay quiet under the default `info` level. To inspect them, set `LOG_LEVEL` to `debug`: -->
Laravel は自身の動作も記録します。これらの行の大部分は `debug` レベルで書き込まれるため、デフォルトの `info` レベルでは表示されません。確認するには `LOG_LEVEL` を `debug` に設定します：

```ini
LOG_LEVEL=debug
```

<!--
| Message | Level | What it logs |
| --- | --- | --- |
| The method, path, and status (for example, `GET /users/7 200`) | `info` locally, `debug` otherwise | Each completed request, including `status` and `duration_ms`. Requests to the [health route](routing.md#the-health-route) always log at `debug`. |
| `command finished` | `debug` | Each completed [console command](console.md), including `exit_code` and `duration_ms` |
| The job's or task's error | `error` | Each failed attempt of a [queued job](queues.md), including `attempt`, and each failed [scheduled task](scheduling.md) |
| `a workflow step failed and will be tried again` | `warning` | Each failed [workflow](workflows.md) step attempt that will be retried, including `workflow`, `workflow_run`, `step`, `attempt`, and `error` |
| The method, URL, and status (for example, `GET https://api.example.com/rates 200`) | `debug` | Each completed [outgoing request](http-client.md#logging), including `status` or `error` and `duration_ms` |
| `cache hit`, `cache missed`, `cache written`, `cache forgotten` | `debug` | Each key the [cache](cache.md#logging) reads, writes, or removes |
| `mail sent` | `debug` | Each email sent by a [mailer](mail.md#tracing-and-logging), including `mailer`, `id`, and `mailable` |
| `SMS sent` | `debug` | Each text message sent by an [SMS](sms.md) sender, including `sender` and `id` |
| `Slack message posted` | `debug` | Each [Slack](slack.md) message posted, including `route` |
| `process finished` | `debug` | Each [process](processes.md) your application runs, including `program`, `exit_code`, and `duration_ms` |
| `query` | `debug` | Each [database](database.md#logging-queries) statement, including `sql` and `duration_ms` |
-->
| メッセージ | レベル | 記録する内容 |
| --- | --- | --- |
| メソッド、パス、ステータス（例：`GET /users/7 200`） | ローカルでは`info`、それ以外では`debug` | 完了した各リクエスト（`status`と`duration_ms`を含む）。[health route](routing.md#the-health-route)へのリクエストは常に`debug`でログに記録されます。 |
| `command finished` | `debug` | 完了した各[console command](console.md)（`exit_code`と`duration_ms`を含む） |
| ジョブまたはタスクのエラー | `error` | `attempt`を含む[queued job](queues.md)の各失敗試行、および失敗した各[scheduled task](scheduling.md) |
| `a workflow step failed and will be tried again` | `warning` | 再試行される、失敗した各 [workflow](workflows.md) ステップの試行。`workflow`、`workflow_run`、`step`、`attempt`、`error` を含む |
| メソッド、URL、ステータス（例：`GET https://api.example.com/rates 200`） | `debug` | 完了した各[outgoing request](http-client.md#logging)。`status`または`error`、および`duration_ms`を含む |
| `cache hit`, `cache missed`, `cache written`, `cache forgotten` | `debug` | [cache](cache.md#logging) が読み取り、書き込み、または削除する各キー |
| `mail sent` | `debug` | [mailer](mail.md#tracing-and-logging) によって送信された各メール。`mailer`、`id`、`mailable` を含む |
| `SMS sent` | `debug` | [SMS](sms.md) 送信者が送信した各テキストメッセージ（`sender` と `id` を含む） |
| `Slack message posted` | `debug` | 投稿された各[Slack](slack.md)メッセージ（`route`を含む） |
| `process finished` | `debug` | アプリケーションが実行する各[process](processes.md)（`program`、`exit_code`、`duration_ms`を含む） |
| `query` | `debug` | `sql` と `duration_ms` を含む各 [database](database.md#logging-queries) 文 |

<!-- While you develop, with `APP_ENV=local` and the `text` format, Laravel shortens the request lines on standard error and standard output to the method, status, path, and duration. The daily files keep every field: -->
開発中に `APP_ENV=local` と `text` 形式を使用すると、Laravel は標準エラー出力と標準出力のリクエスト行をメソッド、ステータス、パス、所要時間だけに短縮します。日別ファイルではすべてのフィールドを保持します：

```text
GET     200  /users/7  1.5ms
```

<!-- If you'd like to hide the request lines, raise `LOG_LEVEL` to `warning`. You'll still see every reported error. -->
リクエスト行を非表示にするには、`LOG_LEVEL` を `warning` に上げます。報告されたエラーは引き続きすべて表示されます。

<!-- Request lines log at `info` only while `APP_ENV` is `local`. In production, your hosting platform's access logs typically already record each request, so Laravel logs these lines at `debug` to avoid writing every request twice. If nothing in front of your application keeps access logs, you may turn the lines back on: -->
リクエスト行が `info` で記録されるのは `APP_ENV` が `local` の場合だけです。本番では通常、ホスティングプラットフォームのアクセスログが各リクエストをすでに記録しているため、Laravel は全リクエストの二重記録を避けるためにこれらの行を `debug` で記録します。アプリケーションの前段でアクセスログを保持していない場合は、再び有効にできます：

```ini
LOG_LEVEL=info,web=debug
```

<a name="sending-logs-elsewhere"></a>
<!-- ## Sending logs elsewhere -->
## Sending logs elsewhere

<!-- While channels write to standard output or local files, you may also want to forward errors to an external tracker that alerts your team. Any service that provides a `slog.Handler` can receive your logs through the `LogHandler` option in `bootstrap/app.go`. Your function receives the application's own handler as `next`, and returns a handler that passes each record on to `next` as well as to the service, as the [Sentry](#sentry) example shows. -->
チャネルは標準出力やローカルファイルに書き込みますが、チームに通知する外部トラッカーにもエラーを転送したい場合があります。`slog.Handler` を提供するサービスは、`bootstrap/app.go` の `LogHandler` オプションを通じてログを受け取れます。関数はアプリケーション自身のハンドラーを `next` として受け取り、[Sentry](#sentry) の例のように、各レコードをサービスと `next` の両方に渡すハンドラーを返します。

<!-- If you'd rather replace the channels entirely, give your application a logger of its own with the `Logger` option. Wrap its handler with `web.LogHandler`, which adds the request ID, the command, job, or task, and the [values you added](#adding-context) to each line. A logger you supply ignores the `LOG_` variables: -->
チャネルを完全に置き換えたい場合は、`Logger` オプションで独自のロガーをアプリケーションに指定します。そのハンドラーを `web.LogHandler` でラップすると、各行にリクエスト ID、コマンド、ジョブ、タスク、および [values you added](#adding-context) が追加されます。指定したロガーは `LOG_` 変数を無視します：

```go
Logger: slog.New(web.LogHandler(slog.NewJSONHandler(os.Stdout, nil))),
```

<!-- A [package](packages.md) may also add a handler with `app.LogHandler` in its `Register` method. To learn more about adding handlers from a package, check out the package development guide's section on [logging](packages.md#logging). If you'd like to export distributed traces instead of log messages, check out the [tracing guide](tracing.md). -->
[package](packages.md) も `Register` メソッドで `app.LogHandler` を使用してハンドラーを追加できます。詳しくはパッケージ開発ガイドの [logging](packages.md#logging) を参照してください。ログメッセージではなく分散トレースをエクスポートしたい場合は、[tracing guide](tracing.md) を参照してください。

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- To send errors to [Sentry](https://sentry.io), add Sentry's Go SDK and its `slog` handler to your application: -->
[Sentry](https://sentry.io) にエラーを送信するには、Sentry の Go SDK とその `slog` ハンドラーをアプリケーションに追加します：

```shell
go get github.com/getsentry/sentry-go github.com/getsentry/sentry-go/slog
```

<!-- Then initialize Sentry and register its handler for errors with the `LogHandler` option in `bootstrap/app.go`: -->
次に Sentry を初期化し、`bootstrap/app.go` の `LogHandler` オプションでエラー用ハンドラーを登録します：

```go
package bootstrap

import (
	"context"
	"log/slog"
	"time"

	"github.com/getsentry/sentry-go"
	sentryslog "github.com/getsentry/sentry-go/slog"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/web"
)

func Options() laravel.Options {
	return laravel.Options{
		LogHandler: errorTracking,

		// ...
	}
}

func errorTracking(next slog.Handler, env *config.Env) (slog.Handler, error) {
	transport := sentry.NewHTTPSyncTransport()
	transport.Timeout = 3 * time.Second

	err := sentry.Init(sentry.ClientOptions{
		Dsn:         env.String("SENTRY_DSN", ""),
		Environment: env.String("APP_ENV", "production"),
		Transport:   transport,
	})
	if err != nil {
		return nil, err
	}

	errors := sentryslog.Option{
		LogLevel: []slog.Level{slog.LevelError},
	}.NewSentryHandler(context.Background())

	return slog.NewMultiHandler(next, web.LogHandler(errors)), nil
}
```

<!-- Initialize Sentry in `LogHandler` rather than in `services.New`. Laravel builds your logger before your services, and Sentry's handler sends through the client that exists when the handler is made. The function receives your `.env` file's values, so `SENTRY_DSN` is read from there. When `SENTRY_DSN` is empty (in development and tests, for example), Sentry sends nothing, and a `SENTRY_DSN` that isn't valid stops your application from starting. -->
Sentry は `services.New` ではなく `LogHandler` で初期化してください。Laravel はサービスより先にロガーを構築し、Sentry のハンドラーは、そのハンドラーが作成された時点で存在するクライアントを通じて送信します。この関数は `.env` ファイルの値を受け取るため、`SENTRY_DSN` はそこから読み取られます。`SENTRY_DSN` が空の場合（たとえば開発時やテスト時）、Sentry は何も送信せず、`SENTRY_DSN` が無効な場合はアプリケーションが起動しなくなります。

<!-- Because the error handler logs every server failure at the `error` level, failures arrive in Sentry as log lines alongside errors you log yourself. Wrapping Sentry's handler with `web.LogHandler` gives each line the request ID, the job or task, and the [values you added to the request context](#adding-context). -->
エラーハンドラーはすべてのサーバー障害を `error` レベルでログに記録するため、障害は、自分でログに記録したエラーとともにログ行として Sentry に届きます。Sentry のハンドラーを `web.LogHandler` でラップすると、各行にリクエスト ID、ジョブまたはタスク、および [values you added to the request context](#adding-context) が付与されます。

<!-- To also open a Sentry issue with a stack for each server error, send the error from your [report hook](errors.md#reporting-errors). Laravel calls the hook with each server error that a request, `r.Report`, or `laravel.Report` reports, and with the error that fails a command, a queued job, or a scheduled task. This hook tags the error with the request's ID and the values you added to the request's context: -->
サーバーエラーごとにスタック付きの Sentry イシューも作成するには、[report hook](errors.md#reporting-errors) からエラーを送信します。Laravel はリクエスト、`r.Report`、`laravel.Report` が報告した各サーバーエラーと、コマンド、キュージョブ、スケジュールタスクを失敗させたエラーを渡してこのフックを呼び出します。このフックは、リクエスト ID とリクエストコンテキストに追加した値をエラーにタグ付けします：

```go
package bootstrap

import (
	"context"

	"github.com/getsentry/sentry-go"

	"go.laravel.com/log"
	"go.laravel.com/web"
)

func reportError(ctx context.Context, err error) {
	sentry.WithScope(func(scope *sentry.Scope) {
		if id := web.RequestID(ctx); id != "" {
			scope.SetTag("request_id", id)
		}
		for _, attr := range log.Attrs(ctx) {
			scope.SetTag(attr.Key, attr.Value.String())
		}

		sentry.CaptureException(err)
	})
}
```

<!-- Then set the hook in `bootstrap/app.go` with `Errors: web.Errors{Report: reportError}`. The sync transport sends each issue before the hook returns, so an error isn't lost when a deploy stops the server right after it. To export traces to Sentry too, check out the tracing guide's section on [Sentry](tracing.md#sentry). -->
次に `bootstrap/app.go` で `Errors: web.Errors{Report: reportError}` を指定してフックを設定します。同期トランスポートはフックが戻る前に各イシューを送信するため、直後にデプロイでサーバーが停止してもエラーが失われません。トレースも Sentry にエクスポートするには、トレーシングガイドの [Sentry](tracing.md#sentry) を参照してください。
