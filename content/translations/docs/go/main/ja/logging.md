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
    - [Adding context](#adding-context)
- [Request IDs](#request-ids)
    - [Commands, jobs, and scheduled tasks](#command-context)
- [Errors and panics](#errors-and-panics)
- [The request log](#the-request-log)
- [Sending logs elsewhere](#sending-logs-elsewhere)
    - [Sentry](#sentry)
- [Testing](#testing)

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
    - [Adding context](#adding-context)
- [Request IDs](#request-ids)
    - [Commands, jobs, and scheduled tasks](#command-context)
- [Errors and panics](#errors-and-panics)
- [The request log](#the-request-log)
- [Sending logs elsewhere](#sending-logs-elsewhere)
    - [Sentry](#sentry)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When something goes wrong in production, your logs are how you find out what happened. Laravel logs with `log/slog`, Go's structured logger, so you write log messages with the standard library and every Go package that logs with `slog` writes to the same place. -->
本番環境で問題が発生したとき、何が起きたのかを調べる手がかりになるのがログです。LaravelはGoの構造化ロガーである`log/slog`を使ってログを記録するため、標準ライブラリでログメッセージを記述でき、`slog`でログを記録するすべてのGoパッケージが同じ場所に出力します。

<!-- Laravel writes your logs to standard error, to a file for each day, or to both. Standard error is where your terminal shows them in development and where a host such as Laravel Cloud collects them in production. Laravel writes one line for each request and one for each error. It tags every line with the request, command, job, or scheduled task that wrote it, so you can follow one request through logs that many requests write at once. -->
Laravelはログを標準エラー出力、日ごとのファイル、またはその両方に書き込みます。標準エラー出力に書き込まれたログは、開発環境ではターミナルに表示され、本番環境ではLaravel Cloudなどのホストによって収集されます。Laravelはリクエストごとに1行、エラーごとに1行を書き込みます。各行には、その行を書き込んだリクエスト、コマンド、ジョブ、またはスケジュールされたタスクのタグが付くため、多くのリクエストが同時に書き込むログの中でも、1つのリクエストを追跡できます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- You configure logging with environment variables in your `.env` file. A new application's `.env` writes `info` messages and above to your terminal, and keeps only warnings and errors in its daily log files: -->
ログの設定は、`.env`ファイル内の環境変数で行います。新しいアプリケーションの`.env`は、`info`以上のレベルのメッセージをターミナルに出力し、日ごとのログファイルには警告とエラーだけを保存します。

```ini
LOG_CHANNEL=stderr,daily
LOG_LEVEL=info
LOG_DAILY_LEVEL=warning
```

<!-- Laravel reads these variables when it sets up logging: -->
Laravelはログの設定時に、次の変数を読み取ります。

<!--
| Variable | What it sets | Default |
| --- | --- | --- |
| `LOG_LEVEL` | The lowest [level](#log-levels) that is written | `info` |
| `LOG_FORMAT` | The [format](#formats): `text` or `json` | `text` |
| `LOG_CHANNEL` | The [channels](#channels) to write to, such as `stderr,daily` | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | A [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_FORMAT`, `LOG_STDERR_FORMAT`, `LOG_STDOUT_FORMAT` | A [channel's own format](#channel-levels-and-formats) | `LOG_FORMAT` |
| `LOG_DAILY_DAYS` | How many days of files the `daily` channel keeps, or `0` to keep them all | `14` |
-->
| 変数 | 設定する内容 | デフォルト |
| --- | --- | --- |
| `LOG_LEVEL` | 書き込まれる最低の[level](#log-levels) | `info` |
| `LOG_FORMAT` | [format](#formats): `text` または `json` | `text` |
| `LOG_CHANNEL` | 書き込み先の[channels](#channels)（`stderr,daily`など） | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_FORMAT`, `LOG_STDERR_FORMAT`, `LOG_STDOUT_FORMAT` | [channel's own format](#channel-levels-and-formats) | `LOG_FORMAT` |
| `LOG_DAILY_DAYS` | `daily` チャンネルが保持するファイルの日数。すべて保持する場合は `0` | `14` |

<a name="log-levels"></a>
<!-- ### Log levels -->
### Log levels

<!-- `LOG_LEVEL` sets the lowest level that Laravel writes, so `info` writes `info`, `warning`, and `error` messages and drops `debug` messages. Choose each message's level by what the message tells you: -->
`LOG_LEVEL` は Laravel が書き込む最低レベルを設定するため、`info` は `info`、`warning`、`error` のメッセージを書き込み、`debug` のメッセージを破棄します。各メッセージのレベルは、そのメッセージが伝える内容に応じて選択してください:

<!--
| Level | Use it for |
| --- | --- |
| `debug` | Detail that helps while you develop, and that production doesn't need. Laravel also [logs each query](database.md#logging-queries) at this level. |
| `info` | Things that happened as they should, such as a request or a placed order. This is the default. |
| `warning` | Something unexpected that the application handled. |
| `error` | A failure that someone should look at. |
-->
| レベル | 用途 |
| --- | --- |
| `debug` | 開発中に役立ち、本番環境では不要な詳細情報。Laravel はこのレベルで [logs each query](database.md#logging-queries) も行います。 |
| `info` | リクエストや注文の確定など、想定どおりに発生した事象。これがデフォルトです。 |
| `warning` | アプリケーションが処理した予期しない事象。 |
| `error` | 誰かが確認すべき障害。 |

<a name="formats"></a>
<!-- ### Formats -->
### Formats

<!-- `LOG_FORMAT` is `text` or `json`. The `text` format, which is the default, writes each message as `key=value` pairs that you can read at a glance in your terminal: -->
`LOG_FORMAT` は `text` または `json` です。デフォルトの `text` 形式では、各メッセージが `key=value` のペアとして書き込まれるため、ターミナルで一目で確認できます。

```text
time=2026-11-10T03:53:15.478Z level=INFO msg="GET /api/version 200" status=200 duration_ms=0.309 request_id=ab42b08da41e7b2ddd21a1bf552b06d7
```

<!-- The `json` format writes each message as one JSON object. A log service parses each object into fields you can search, so use `json` in production when a service collects your logs: -->
`json` 形式では、各メッセージが1つのJSONオブジェクトとして書き込まれます。ログサービスは各オブジェクトを解析し、検索可能なフィールドに分解するため、本番環境でサービスがログを収集する場合は `json` を使用してください。

```json
{"time":"2026-11-10T03:53:15.478Z","level":"INFO","msg":"GET /api/version 200","status":200,"duration_ms":0.309,"request_id":"ab42b08da41e7b2ddd21a1bf552b06d7"}
```

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- Channels decide where Laravel writes your logs: -->
チャネルは、Laravelがログを書き込む場所を決定します。

<!--
| Channel | Destination |
| --- | --- |
| `stderr` | Standard error, where process managers and containers collect logs. The default. |
| `stdout` | Standard output. |
| `daily` | A file for each day in `storage/logs`, such as `laravel-2026-11-12.log`. |
-->
| チャンネル | 出力先 |
| --- | --- |
| `stderr` | 標準エラー出力。プロセスマネージャーやコンテナはここからログを収集します。デフォルトです。 |
| `stdout` | 標準出力。 |
| `daily` | `storage/logs` 内の日ごとのファイル（`laravel-2026-11-12.log` など）。 |

<!-- To write to more than one channel at once, separate the channel names with commas, as a new application's `LOG_CHANNEL=stderr,daily` does. Each channel receives every message at or above its level. -->
複数のチャンネルに同時に書き込むには、新しいアプリケーションの `LOG_CHANNEL=stderr,daily` のように、チャンネル名をカンマで区切ります。各チャンネルは、そのチャンネルのレベル以上のすべてのメッセージを受け取ります。

<!-- The `daily` channel keeps `LOG_DAILY_DAYS` days of files and deletes older ones. On a host that collects standard error, such as [Laravel Cloud](https://laravel.com/cloud), you may leave `daily` out, because the host already keeps your logs. -->
`daily` チャンネルは `LOG_DAILY_DAYS` 日分のファイルを保持し、それより古いファイルを削除します。[Laravel Cloud](https://laravel.com/cloud) のように標準エラー出力を収集するホストでは、ホストがすでにログを保持しているため、`daily` を省略してもかまいません。

<a name="channel-levels-and-formats"></a>
<!-- ### Channel levels and formats -->
### Channel levels and formats

<!-- By default, `LOG_LEVEL` and `LOG_FORMAT` apply to every channel. To give one channel a different level or format, put the channel's name in the variable, as in `LOG_DAILY_LEVEL` or `LOG_DAILY_FORMAT`. For example, this `.env` shows `debug` messages in your terminal, while the daily files keep only errors, written as JSON: -->
デフォルトでは、`LOG_LEVEL` と `LOG_FORMAT` がすべてのチャンネルに適用されます。特定のチャンネルに異なるレベルや形式を設定するには、`LOG_DAILY_LEVEL` や `LOG_DAILY_FORMAT` のように、変数名にチャンネル名を含めます。たとえば、この `.env` では、ターミナルに `debug` メッセージを表示し、日別のファイルにはエラーのみを JSON 形式で記録します。

```ini
LOG_CHANNEL=stderr,daily
LOG_LEVEL=debug
LOG_DAILY_LEVEL=error
LOG_DAILY_FORMAT=json
```

<!-- If you'd rather configure the channels in code, the variables fill [`cfg.Log`](configuration.md#the-built-in-settings), where each channel is a `config.LogChannel`. -->
コードでチャンネルを設定したい場合、これらの変数は [`cfg.Log`](configuration.md#the-built-in-settings) に値を設定しており、そこでは各チャンネルが `config.LogChannel` になっています。

<a name="writing-log-messages"></a>
<!-- ## Writing log messages -->
## Writing log messages

<!-- You write log messages with the functions in `log/slog`. In a handler, use the functions that take a context, and pass the request `r` as the context, so each message carries the request's ID. For example, this handler logs each order a customer places: -->
ログメッセージは `log/slog` の関数で書き込みます。ハンドラー内では、コンテキストを受け取る関数を使い、リクエスト `r` をコンテキストとして渡してください。これにより、各メッセージにリクエスト ID が付与されます。たとえば、このハンドラーは顧客が行う各注文をログに記録します。

```go
package orders

import (
	"log/slog"

	"github.com/laravel/go-framework/web"

	"app/store"
)

func Store(r *web.Request) *web.Response {
	order, err := store.PlaceOrder(r, r.Int("product"))
	if err != nil {
		return web.Fail(err)
	}

	slog.InfoContext(r, "Order placed.", "order", order.ID, "total", order.Total)

	return web.Created(order)
}
```

<!-- There is a function for each level: `slog.DebugContext`, `slog.InfoContext`, `slog.WarnContext`, and `slog.ErrorContext`. -->
各レベルに対応する関数があります。`slog.DebugContext`、`slog.InfoContext`、`slog.WarnContext`、`slog.ErrorContext` です。

<!-- Code that your handlers call logs with the same functions, passing the `ctx` it receives. To learn more about passing the context down to that code, check out the [context guide](context.md). -->
ハンドラーが呼び出すコードでも、受け取った `ctx` を渡し、同じ関数でログを記録します。そのコードにコンテキストを渡す方法について詳しくは、[context guide](context.md) を参照してください。

<a name="structured-fields"></a>
<!-- ### Structured fields -->
### Structured fields

<!-- When a message refers to a specific record, such as an order, put the record's details in fields rather than in the message's text. A message whose text never changes is one you can search for and count, and the fields let you filter those messages, such as by one customer's email address. Compare these two lines in the handler above: -->
メッセージが注文などの特定のレコードに言及する場合は、レコードの詳細をメッセージ本文ではなくフィールドに入れてください。本文が変わらないメッセージは検索して数えることができ、フィールドを使えば、特定の顧客のメールアドレスなどでそれらのメッセージを絞り込めます。上記のハンドラーで使う次の 2 行を比較してください。

```go
// Every order makes a different message, so the messages can't be grouped.
slog.InfoContext(r, fmt.Sprintf("Order %d placed for %s.", order.ID, order.Email))

// One message, with the details in fields.
slog.InfoContext(r, "Order placed.", "order", order.ID, "email", order.Email)
```

<!-- Each field is a key followed by its value. To nest several fields that belong together under one key, such as a customer's ID and email address, use `slog.Group`: -->
各フィールドは、キーとそれに続く値で構成されます。顧客のIDとメールアドレスのように、関連する複数のフィールドを1つのキーの下にネストするには、`slog.Group`を使用します:

```go
slog.InfoContext(r, "Order placed.",
	"order", order.ID,
	slog.Group("customer", "id", order.UserID, "email", order.Email),
)
```

<!-- Don't log secrets or personal data that you wouldn't store, such as passwords, tokens, and card numbers. Logs are often kept longer, and copied to more services, than the data they describe. -->
パスワード、トークン、カード番号など、保存すべきでない秘密情報や個人データをログに記録しないでください。ログは、そこに記述されているデータよりも長く保持され、より多くのサービスにコピーされることがよくあります。

<a name="adding-context"></a>
<!-- ### Adding context -->
### Adding context

<!-- When several messages in one function describe the same order, you may make a logger with `slog.With` that adds the order's fields to each message, then log through that logger: -->
1つの関数内で複数のメッセージが同じ注文について記述する場合は、`slog.With`でロガーを作成し、各メッセージに注文のフィールドを追加して、そのロガーを通じてログを記録できます:

```go
logger := slog.With("order", order.ID, "customer", order.UserID)

logger.InfoContext(ctx, "Payment authorized.")
logger.InfoContext(ctx, "Receipt sent.")
```

<!-- Sometimes every message a request writes should say who the request was for, such as the tenant in a multi-tenant application. A logger made with `slog.With` only reaches the code you hand that logger to. Instead, add the value to the request's context with `log.With` from Laravel's `log` package. A [middleware](middleware.md) is a good place to do this: -->
マルチテナントアプリケーションのテナントなど、リクエストが誰のためのものかを、そのリクエストが書き込むすべてのメッセージに含めたい場合があります。`slog.With`で作成したロガーが使えるのは、そのロガーを渡したコードだけです。代わりに、Laravelの`log`パッケージの`log.With`を使って、リクエストのコンテキストに値を追加します。[middleware](middleware.md)は、この処理を行うのに適した場所です:

```go
return next(r.WithContext(log.With(r, "tenant", tenant)))
```

<!-- Every message logged with that context carries the value, including messages from the code the request calls, the error the request reports, and the [queued jobs](queues.md) the request dispatches. In each line, the `tenant` field comes after the message's own fields: -->
そのコンテキストで記録されるすべてのメッセージに、その値が含まれます。これには、リクエストが呼び出すコードからのメッセージ、リクエストが報告するエラー、リクエストがディスパッチする[queued jobs](queues.md)も含まれます。各行では、`tenant`フィールドはメッセージ固有のフィールドの後に続きます:

```text
level=INFO msg="Order placed." order=1042 request_id=ab42b08da41e7b2ddd21a1bf552b06d7 tenant=acme
```

<!-- To learn more about adding values to the context, check out the context guide's section on [values for log lines and jobs](context.md#values-for-log-lines-and-jobs). -->
コンテキストへの値の追加について詳しくは、コンテキストガイドの[values for log lines and jobs](context.md#values-for-log-lines-and-jobs)のセクションを参照してください。

<!-- The [request log](#the-request-log) line is the exception. Laravel writes that line with the context the request started with, so the line carries the request's ID but not a `tenant` or any other value that a middleware adds. To keep a value out of your logs but still pass it to queued jobs, add it with [`log.WithHidden`](context.md#hidden-values). -->
[request log](#the-request-log)の行は例外です。Laravelは、リクエスト開始時のコンテキストでその行を書き込むため、その行にはリクエストのIDが含まれますが、`tenant`やミドルウェアが追加するその他の値は含まれません。値をログに含めずに、キューに入れられたジョブには渡すには、[`log.WithHidden`](context.md#hidden-values)で追加します。

<a name="request-ids"></a>
<!-- ## Request IDs -->
## Request IDs

<!-- Laravel gives each request an ID and adds it, as `request_id`, to every message logged with that request's context. Searching your logs for one ID finds everything the request did, in order: -->
Laravelは各リクエストにIDを割り当て、そのリクエストのコンテキストで記録されるすべてのメッセージに`request_id`として追加します。ログを1つのIDで検索すると、そのリクエストが行ったすべての処理を順番に確認できます:

```text
level=INFO msg="Order placed." order=1042 request_id=ab42b08da41e7b2ddd21a1bf552b06d7
level=ERROR msg="sending the receipt for order 1042: connection refused" method=POST path=/orders request_id=ab42b08da41e7b2ddd21a1bf552b06d7
level=INFO msg="POST /orders 500" status=500 duration_ms=48.2 request_id=ab42b08da41e7b2ddd21a1bf552b06d7
```

<!-- A message logged without the request's context, such as with `slog.Info`, has no ID. To keep the ID, use the functions whose names end in `Context`. -->
`slog.Info` を使った場合など、リクエストのコンテキストなしで記録されたメッセージには ID がありません。ID を保持するには、名前が `Context` で終わる関数を使用してください。

<!-- When a request arrives with an `X-Request-Id` header, as it does behind most load balancers, Laravel keeps that ID, so one ID follows the request through every service that handles it. Otherwise, Laravel makes a new ID. In both cases, the response carries the ID in its `X-Request-Id` header. When a customer reports a problem, ask them for that header's value and search your logs for it. -->
多くのロードバランサーの背後で動作する場合のように、`X-Request-Id` ヘッダーを持つリクエストが届くと、Laravel はその ID を保持します。そのため、リクエストを処理するすべてのサービスで同じ ID が引き継がれます。それ以外の場合は、Laravel が新しい ID を作成します。どちらの場合も、レスポンスの `X-Request-Id` ヘッダーに ID が含まれます。顧客から問題の報告を受けたら、そのヘッダーの値を尋ね、その値でログを検索してください。

<!-- To read the ID yourself, such as to show it on a support page, call `r.ID()` in a handler, or `web.RequestID(ctx)` in code that has only a context. -->
サポートページに表示する場合など、ID を自分で読み取るには、ハンドラー内で `r.ID()` を呼び出すか、コンテキストしかないコードでは `web.RequestID(ctx)` を呼び出してください。

<a name="command-context"></a>
<!-- ### Commands, jobs, and scheduled tasks -->
### Commands, jobs, and scheduled tasks

<!-- Laravel tags work outside a request too. Every line logged with a [command's](console.md) context names the command, and every line a [queued job](queues.md) logs names the job and its ID: -->
Laravel はリクエスト外の処理にもタグを付けます。[command's](console.md) のコンテキストで記録されるすべての行にはコマンド名が含まれ、[queued job](queues.md) が記録するすべての行にはジョブ名とその ID が含まれます。

```text
level=INFO msg="Generating the monthly report." command=reports:generate
level=ERROR msg="the invoice couldn't be sent" attempt=3 job=app/jobs.SendInvoice job_id=019a7c41-6f0e-7b2a-9d1e-3c5b8f2a4e60 tenant=acme
```

<!-- When a command finishes, Laravel logs a `debug` line with the command's exit code and how long it took in milliseconds, such as `msg="command finished" exit_code=0 duration_ms=812.4 command=reports:generate`. When a command fails, Laravel reports its error at the `error` level, as it reports a request's. -->
コマンドが終了すると、Laravel は `msg="command finished" exit_code=0 duration_ms=812.4 command=reports:generate` のように、コマンドの終了コードと所要時間（ミリ秒）を含む `debug` レベルの行を記録します。コマンドが失敗すると、Laravel はリクエストの場合と同様に、そのエラーを `error` レベルで報告します。

<!-- Lines from a [scheduled task](scheduling.md) carry the task's name as `task`, and lines from a [tick](scheduling.md#ticks) carry `tick`. [Long-running commands](console.md#long-running-commands), such as `serve`, `queue:work`, and `schedule:work`, don't add their own name, so each line names only the request, job, or task that wrote it. -->
[scheduled task](scheduling.md) からの行にはタスク名が `task` として含まれ、[tick](scheduling.md#ticks) からの行には `tick` が含まれます。`serve`、`queue:work`、`schedule:work` などの [Long-running commands](console.md#long-running-commands) は自身の名前を追加しないため、各行にはその行を書き込んだリクエスト、ジョブ、またはタスクのみが示されます。

<a name="errors-and-panics"></a>
<!-- ## Errors and panics -->
## Errors and panics

<!-- You don't need to log an error that a handler passes to `web.Fail`, because Laravel [reports](errors.md#reporting-errors) each server error for you. The error's log line, at the `error` level, holds the error's message and the request's method and path. Laravel reports a panic too, and the panic's log line has a `stack` field that shows where the panic happened. A status that you chose with `web.Abort`, such as a `403`, isn't a fault, so Laravel doesn't log it. -->
Laravel が各サーバーエラーを [reports](errors.md#reporting-errors) するため、ハンドラーが `web.Fail` に渡すエラーをログに記録する必要はありません。`error` レベルのエラーログ行には、エラーメッセージとリクエストのメソッドおよびパスが含まれます。Laravel はパニックも報告し、そのログ行にはパニックの発生箇所を示す `stack` フィールドが含まれます。`403` など、`web.Abort` で選択したステータスは障害ではないため、Laravel はログに記録しません。

<!-- When you handle an error and carry on, report the error instead of logging it yourself. Call [`r.Report`](errors.md#reporting-and-carrying-on) in a handler, or `laravel.Report(ctx, err)` in other code. Both functions log the error and pass it to your error tracker. -->
エラーを処理して続行する場合は、自分でログに記録する代わりに、エラーを報告してください。ハンドラー内では [`r.Report`](errors.md#reporting-and-carrying-on) を、それ以外のコードでは `laravel.Report(ctx, err)` を呼び出してください。どちらの関数もエラーをログに記録し、エラートラッカーに渡します。

<!-- Log an error or return it, and not both. An error that is logged at every level it passes through appears in your logs several times, and each copy looks like a separate failure. -->
エラーはログに記録するか、返すかのどちらかにし、両方は行わないでください。エラーが通過するすべての階層でログに記録されると、同じエラーがログに何度も現れ、それぞれが別の障害のように見えてしまいます。

<a name="the-request-log"></a>
<!-- ## The request log -->
## The request log

<!-- Laravel writes one `info` line when each request finishes. The line holds the method, the path, the status, and how long the response took in milliseconds: -->
Laravel は、各リクエストの完了時に `info` の行を1行出力します。この行には、メソッド、パス、ステータス、レスポンスにかかった時間（ミリ秒）が含まれます。

```text
level=INFO msg="GET /users/7 200" status=200 duration_ms=1.482 request_id=3f9c2a6e5b1d4c7f8a0e9d2b6c4f1a3e
```

<!-- While you develop, with `APP_ENV=local` and the `text` format, Laravel shortens the request lines on standard error and standard output to the method, path, status, and duration. The daily files keep every field: -->
開発中に `APP_ENV=local` と `text` 形式を使用すると、Laravel は標準エラー出力と標準出力のリクエスト行を、メソッド、パス、ステータス、所要時間だけに短縮します。日次ファイルにはすべてのフィールドが保持されます。

```text
GET     /users/7  200  1.5ms
```

<!-- If you'd like to hide the request lines, raise `LOG_LEVEL` to `warning`. You'll still see every reported error. Requests to the [health route](routing.md#the-health-route) are logged at the `debug` level, so a load balancer that checks every few seconds doesn't fill your logs. -->
リクエスト行を非表示にしたい場合は、`LOG_LEVEL` を `warning` に引き上げてください。報告されたエラーは引き続きすべて表示されます。[health route](routing.md#the-health-route) へのリクエストは `debug` レベルで記録されるため、数秒ごとにチェックするロードバランサーによってログが埋め尽くされることはありません。

<a name="sending-logs-elsewhere"></a>
<!-- ## Sending logs elsewhere -->
## Sending logs elsewhere

<!-- Most applications only need the channels. If you'd like to send some of your logs to a service as well, such as your errors to an error tracker, add a handler beside the channels with the `LogHandler` option, as the [Sentry](#sentry) section shows. To replace the channels entirely with a handler from another package, give your application a logger of your own with the `Logger` option in `bootstrap/app.go`: -->
ほとんどのアプリケーションでは、チャネルだけで十分です。エラーをエラートラッカーに送るなど、一部のログをサービスにも送信したい場合は、[Sentry](#sentry) セクションで示すように、`LogHandler` オプションを使ってチャネルに加えてハンドラーを追加してください。チャネルを別のパッケージのハンドラーで完全に置き換えるには、`bootstrap/app.go` の `Logger` オプションで独自のロガーをアプリケーションに指定してください。

```go
package bootstrap

import (
	"log/slog"
	"os"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/web"
)

func Options() laravel.Options {
	handler := slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo})

	return laravel.Options{
		Logger: slog.New(web.LogHandler(handler)),

		// ...
	}
}
```

<!-- `web.LogHandler` wraps any `slog.Handler` and adds the request's ID, the command, job, or task, and the [context's values](#adding-context) to each message, so keep `web.LogHandler` around the handler you choose. A logger you supply replaces the channels and ignores the `LOG_` variables, because its handler carries its own settings. -->
`web.LogHandler` は任意の `slog.Handler` をラップし、各メッセージにリクエストの ID、コマンド、ジョブ、またはタスク、および [context's values](#adding-context) を追加するため、選択したハンドラーを `web.LogHandler` でラップしたままにしてください。指定したロガーはチャネルを置き換え、`LOG_` 変数を無視します。これは、そのハンドラーが独自の設定を持つためです。

<!-- When your application starts, Laravel makes your application's logger the default logger for `log/slog`, so the `slog` functions and Laravel write to the same place. -->
アプリケーションの起動時に、Laravel はアプリケーションのロガーを `log/slog` のデフォルトロガーに設定するため、`slog` の関数と Laravel は同じ場所に出力します。

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- Your logs show you a failure once you go looking for it, while an error tracker such as [Sentry](https://sentry.io) alerts your team when the failure happens. To send your errors to Sentry, add Sentry's Go SDK and its `slog` handler to your application: -->
ログでは、障害を探しに行って初めてそれを確認できますが、[Sentry](https://sentry.io) などのエラートラッカーは障害が発生した時点でチームに通知します。エラーを Sentry に送信するには、Sentry の Go SDK とその `slog` ハンドラーをアプリケーションに追加してください。

```shell
go get github.com/getsentry/sentry-go github.com/getsentry/sentry-go/slog
```

<!-- Then start Sentry with the `LogHandler` option in `bootstrap/app.go`, reading the DSN from your `.env` file. When `SENTRY_DSN` is empty, as in development and tests, Sentry sends nothing. The handler that `errorTracking` returns keeps writing to your channels, and also sends each `error` line and its attributes to Sentry as a Sentry log: -->
次に、`bootstrap/app.go` の `LogHandler` オプションで Sentry を起動し、`.env` ファイルから DSN を読み込みます。開発時やテスト時のように `SENTRY_DSN` が空の場合、Sentry は何も送信しません。`errorTracking` が返すハンドラーは、引き続きチャネルに書き込みながら、各 `error` 行とその属性を Sentry ログとして Sentry にも送信します。

```go
package bootstrap

import (
	"context"
	"log/slog"
	"time"

	"github.com/getsentry/sentry-go"
	sentryslog "github.com/getsentry/sentry-go/slog"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/web"
)

func Options() laravel.Options {
	return laravel.Options{
		LogHandler: errorTracking,

		// ...
	}
}

// errorTracking starts Sentry, and sends the application's errors to it.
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

	errors := sentryslog.Option{LogLevel: []slog.Level{slog.LevelError}}.NewSentryHandler(context.Background())

	return slog.NewMultiHandler(next, web.LogHandler(errors)), nil
}
```

<!-- In this example, `next` is your application's own handler, which keeps writing every line to your channels. Wrapping Sentry's handler with `web.LogHandler` gives each line that Sentry receives the job, the job's ID, and the [values you added](#adding-context), such as `tenant`. A job or a scheduled task that fails doesn't call the report hook below, so the job's failure reaches Sentry only through this handler. -->
この例では、`next` はアプリケーション独自のハンドラーであり、引き続きすべての行をチャネルに書き込みます。Sentry のハンドラーを `web.LogHandler` でラップすると、Sentry が受信する各行に、ジョブ、ジョブの ID、および `tenant` などの [values you added](#adding-context) が付与されます。失敗したジョブやスケジュールされたタスクは、以下のレポートフックを呼び出さないため、ジョブの失敗はこのハンドラーを通じてのみ Sentry に届きます。

<!-- The sync transport sends each error before the report returns, so an error isn't lost when a deploy stops the server right after the error. A `SENTRY_DSN` that isn't valid stops your application from starting. -->
同期トランスポートは、レポート処理が戻る前に各エラーを送信するため、エラーの直後にデプロイによってサーバーが停止しても、エラーは失われません。`SENTRY_DSN` が無効な場合、アプリケーションは起動できません。

<!-- Start Sentry in `LogHandler`, as this example does, rather than in `services.New`. Laravel makes your logger before it builds your services, and Sentry's handler sends through the client that exists when the handler is made. -->
この例のように、`services.New` ではなく `LogHandler` で Sentry を起動してください。Laravel はサービスを構築する前にロガーを作成し、Sentry のハンドラーは、ハンドラーの作成時に存在するクライアントを通じて送信します。

<!-- To get a Sentry issue with a stack for each server error, send the error from your [report hook](errors.md#reporting-errors) too. Laravel calls the hook with each server error that a request, `r.Report`, or `laravel.Report` reports. This hook tags the error with the request's ID and the [values you added](#adding-context) to the request's context: -->
各サーバーエラーについてスタック付きの Sentry イシューを取得するには、[report hook](errors.md#reporting-errors) からもエラーを送信してください。Laravel は、リクエスト、`r.Report`、または `laravel.Report` が報告する各サーバーエラーを渡して、このフックを呼び出します。このフックは、リクエストの ID と、リクエストのコンテキストに [values you added](#adding-context) をエラーのタグとして付けます。

```go
package bootstrap

import (
	"context"

	"github.com/getsentry/sentry-go"

	"github.com/laravel/go-framework/log"
	"github.com/laravel/go-framework/web"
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

<!-- Then set the hook in `bootstrap/app.go` with `Errors: web.Errors{Report: reportError}`. Each reported error reaches Sentry twice: once as an issue from the report hook, and once as a log line from the handler. To export traces to Sentry too, check out the tracing guide's section on [Sentry](tracing.md#sentry). -->
次に、`Errors: web.Errors{Report: reportError}` を使って `bootstrap/app.go` にフックを設定します。報告された各エラーは、レポートフックからイシューとして 1 回、ハンドラーからログ行として 1 回、合計 2 回 Sentry に届きます。トレースも Sentry にエクスポートするには、トレーシングガイドの [Sentry](tracing.md#sentry) に関するセクションを参照してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- An application built with [`laraveltest.New`](testing.md#writing-tests) writes its request lines and its reported errors to the test's log. `go test` shows a test's log when the test fails, or always with `-v`, so a failing test's output includes the requests it sent and the errors that led up to the failure. -->
[`laraveltest.New`](testing.md#writing-tests) で構築されたアプリケーションは、リクエスト行と報告されたエラーをテストのログに書き込みます。`go test` はテストが失敗したときにテストのログを表示し、`-v` を指定すると常に表示するため、失敗したテストの出力には、そのテストが送信したリクエストと、失敗に至るまでのエラーが含まれます。

<!-- The messages your own code logs go to the default logger of `log/slog`. In a test, Laravel doesn't make the application's logger the default, so those messages go to standard error. To check what your code logged, make a logger that writes to a buffer, and set it as the default logger for the length of the test: -->
独自のコードがログに記録するメッセージは、`log/slog` のデフォルトロガーに送られます。テストでは、Laravel はアプリケーションのロガーをデフォルトに設定しないため、これらのメッセージは標準エラー出力に送られます。コードがログに何を記録したかを確認するには、バッファーに書き込むロガーを作成し、テストの実行中はそれをデフォルトロガーに設定します。

```go
package feature_test

import (
	"bytes"
	"log/slog"
	"strings"
	"testing"

	"github.com/laravel/go-framework/web"

	"app/tests"
)

func TestPlacingAnOrderIsLogged(t *testing.T) {
	var logs bytes.Buffer

	previous := slog.Default()
	slog.SetDefault(slog.New(web.LogHandler(slog.NewTextHandler(&logs, nil))))
	t.Cleanup(func() { slog.SetDefault(previous) })

	tests.New(t).Post("/orders", nil).AssertCreated()

	if !strings.Contains(logs.String(), `msg="Order placed."`) {
		t.Errorf("the order wasn't logged:\n%s", logs.String())
	}
}
```

<!-- Every test in the package shares one default logger, so don't call `t.Parallel()` in a test that replaces the default logger. -->
パッケージ内のすべてのテストは1つのデフォルトロガーを共有するため、デフォルトロガーを置き換えるテストでは `t.Parallel()` を呼び出さないでください。
