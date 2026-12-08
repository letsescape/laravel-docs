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
프로덕션 환경에서 문제가 발생하면 로그를 통해 어떤 일이 있었는지 파악할 수 있습니다. Laravel은 Go의 구조화된 로거인 `log/slog`로 로그를 기록하므로, 표준 라이브러리로 로그 메시지를 작성할 수 있으며 `slog`로 로그를 기록하는 모든 Go 패키지는 같은 위치에 로그를 기록합니다.

<!-- Laravel writes your logs to standard error, to a file for each day, or to both. Standard error is where your terminal shows them in development and where a host such as Laravel Cloud collects them in production. Laravel writes one line for each request and one for each error. It tags every line with the request, command, job, or scheduled task that wrote it, so you can follow one request through logs that many requests write at once. -->
Laravel은 로그를 표준 오류, 날짜별 파일 또는 두 곳 모두에 기록합니다. 표준 오류는 개발 환경에서 터미널이 로그를 표시하는 곳이자, 프로덕션 환경에서 Laravel Cloud 같은 호스트가 로그를 수집하는 곳입니다. Laravel은 요청마다 한 줄, 오류마다 한 줄을 기록합니다. 각 줄에는 해당 줄을 기록한 요청, 명령, 작업 또는 예약된 작업을 나타내는 태그가 붙으므로, 여러 요청이 동시에 기록하는 로그에서도 하나의 요청을 추적할 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- You configure logging with environment variables in your `.env` file. A new application's `.env` writes `info` messages and above to your terminal, and keeps only warnings and errors in its daily log files: -->
`.env` 파일의 환경 변수로 로깅을 구성합니다. 새 애플리케이션의 `.env`는 `info` 이상의 메시지를 터미널에 기록하고, 일별 로그 파일에는 경고와 오류만 보관합니다:

```ini
LOG_CHANNEL=stderr,daily
LOG_LEVEL=info
LOG_DAILY_LEVEL=warning
```

<!-- Laravel reads these variables when it sets up logging: -->
Laravel은 로깅을 설정할 때 다음 변수를 읽습니다:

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
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `LOG_LEVEL` | 기록되는 가장 낮은 [level](#log-levels) | `info` |
| `LOG_FORMAT` | [format](#formats): `text` 또는 `json` | `text` |
| `LOG_CHANNEL` | 기록할 [channels](#channels)(예: `stderr,daily`) | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_FORMAT`, `LOG_STDERR_FORMAT`, `LOG_STDOUT_FORMAT` | [channel's own format](#channel-levels-and-formats) | `LOG_FORMAT` |
| `LOG_DAILY_DAYS` | `daily` 채널에서 파일을 보관할 일수. 모두 보관하려면 `0` | `14` |

<a name="log-levels"></a>
<!-- ### Log levels -->
### Log levels

<!-- `LOG_LEVEL` sets the lowest level that Laravel writes, so `info` writes `info`, `warning`, and `error` messages and drops `debug` messages. Choose each message's level by what the message tells you: -->
`LOG_LEVEL`는 Laravel이 기록하는 최소 레벨을 설정하므로, `info`는 `info`, `warning`, `error` 메시지를 기록하고 `debug` 메시지는 버립니다. 각 메시지의 레벨은 메시지가 전달하는 내용에 따라 선택하세요:

<!--
| Level | Use it for |
| --- | --- |
| `debug` | Detail that helps while you develop, and that production doesn't need. Laravel also [logs each query](database.md#logging-queries) at this level. |
| `info` | Things that happened as they should, such as a request or a placed order. This is the default. |
| `warning` | Something unexpected that the application handled. |
| `error` | A failure that someone should look at. |
-->
| 수준 | 용도 |
| --- | --- |
| `debug` | 개발 중에 도움이 되지만 프로덕션에서는 필요하지 않은 세부 정보. Laravel은 이 수준에서 [logs each query](database.md#logging-queries)도 수행합니다. |
| `info` | 요청이나 주문 접수처럼 정상적으로 발생한 일. 기본값입니다. |
| `warning` | 애플리케이션이 처리한 예상치 못한 상황. |
| `error` | 누군가 확인해야 하는 실패. |

<a name="formats"></a>
<!-- ### Formats -->
### Formats

<!-- `LOG_FORMAT` is `text` or `json`. The `text` format, which is the default, writes each message as `key=value` pairs that you can read at a glance in your terminal: -->
`LOG_FORMAT`은 `text` 또는 `json`입니다. 기본 형식인 `text` 형식은 각 메시지를 터미널에서 한눈에 읽을 수 있는 `key=value` 쌍으로 기록합니다:

```text
time=2026-11-10T03:53:15.478Z level=INFO msg="GET /api/version 200" status=200 duration_ms=0.309 request_id=ab42b08da41e7b2ddd21a1bf552b06d7
```

<!-- The `json` format writes each message as one JSON object. A log service parses each object into fields you can search, so use `json` in production when a service collects your logs: -->
`json` 형식은 각 메시지를 하나의 JSON 객체로 기록합니다. 로그 서비스는 각 객체를 검색 가능한 필드로 파싱하므로, 프로덕션 환경에서 서비스가 로그를 수집하는 경우 `json`을 사용하세요:

```json
{"time":"2026-11-10T03:53:15.478Z","level":"INFO","msg":"GET /api/version 200","status":200,"duration_ms":0.309,"request_id":"ab42b08da41e7b2ddd21a1bf552b06d7"}
```

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- Channels decide where Laravel writes your logs: -->
채널은 Laravel이 로그를 기록할 위치를 결정합니다:

<!--
| Channel | Destination |
| --- | --- |
| `stderr` | Standard error, where process managers and containers collect logs. The default. |
| `stdout` | Standard output. |
| `daily` | A file for each day in `storage/logs`, such as `laravel-2026-11-12.log`. |
-->
| 채널 | 대상 |
| --- | --- |
| `stderr` | 프로세스 관리자와 컨테이너가 로그를 수집하는 표준 오류. 기본값. |
| `stdout` | 표준 출력. |
| `daily` | `storage/logs`에 있는 일별 파일(예: `laravel-2026-11-12.log`). |

<!-- To write to more than one channel at once, separate the channel names with commas, as a new application's `LOG_CHANNEL=stderr,daily` does. Each channel receives every message at or above its level. -->
여러 채널에 동시에 기록하려면 새 애플리케이션의 `LOG_CHANNEL=stderr,daily`처럼 채널 이름을 쉼표로 구분하세요. 각 채널은 해당 채널의 레벨 이상인 모든 메시지를 수신합니다.

<!-- The `daily` channel keeps `LOG_DAILY_DAYS` days of files and deletes older ones. On a host that collects standard error, such as [Laravel Cloud](https://laravel.com/cloud), you may leave `daily` out, because the host already keeps your logs. -->
`daily` 채널은 `LOG_DAILY_DAYS`일 동안의 파일을 보관하고 그보다 오래된 파일은 삭제합니다. [Laravel Cloud](https://laravel.com/cloud)처럼 표준 오류를 수집하는 호스트에서는 호스트가 이미 로그를 보관하므로 `daily`을 제외해도 됩니다.

<a name="channel-levels-and-formats"></a>
<!-- ### Channel levels and formats -->
### Channel levels and formats

<!-- By default, `LOG_LEVEL` and `LOG_FORMAT` apply to every channel. To give one channel a different level or format, put the channel's name in the variable, as in `LOG_DAILY_LEVEL` or `LOG_DAILY_FORMAT`. For example, this `.env` shows `debug` messages in your terminal, while the daily files keep only errors, written as JSON: -->
기본적으로 `LOG_LEVEL`과 `LOG_FORMAT`은 모든 채널에 적용됩니다. 특정 채널에 다른 레벨이나 형식을 지정하려면 `LOG_DAILY_LEVEL` 또는 `LOG_DAILY_FORMAT`처럼 변수에 채널 이름을 넣으세요. 예를 들어, 이 `.env`은 터미널에 `debug` 메시지를 표시하고, 일별 파일에는 오류만 JSON으로 기록하여 보관합니다:

```ini
LOG_CHANNEL=stderr,daily
LOG_LEVEL=debug
LOG_DAILY_LEVEL=error
LOG_DAILY_FORMAT=json
```

<!-- If you'd rather configure the channels in code, the variables fill [`cfg.Log`](configuration.md#the-built-in-settings), where each channel is a `config.LogChannel`. -->
코드에서 채널을 구성하고 싶다면, 변수들이 [`cfg.Log`](configuration.md#the-built-in-settings)을 채우며 여기서 각 채널은 `config.LogChannel`입니다.

<a name="writing-log-messages"></a>
<!-- ## Writing log messages -->
## Writing log messages

<!-- You write log messages with the functions in `log/slog`. In a handler, use the functions that take a context, and pass the request `r` as the context, so each message carries the request's ID. For example, this handler logs each order a customer places: -->
`log/slog`의 함수로 로그 메시지를 작성합니다. 핸들러에서는 컨텍스트를 받는 함수를 사용하고 요청 `r`을 컨텍스트로 전달하여 각 메시지에 요청 ID가 포함되도록 하세요. 예를 들어, 이 핸들러는 고객이 접수하는 각 주문을 로그로 기록합니다:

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
각 레벨에 해당하는 함수가 있습니다: `slog.DebugContext`, `slog.InfoContext`, `slog.WarnContext`, `slog.ErrorContext`.

<!-- Code that your handlers call logs with the same functions, passing the `ctx` it receives. To learn more about passing the context down to that code, check out the [context guide](context.md). -->
핸들러가 호출하는 코드에서도 전달받은 `ctx`을 넘겨 동일한 함수로 로그를 기록합니다. 해당 코드로 컨텍스트를 전달하는 방법에 대해 자세히 알아보려면 [context guide](context.md)를 확인하세요.

<a name="structured-fields"></a>
<!-- ### Structured fields -->
### Structured fields

<!-- When a message refers to a specific record, such as an order, put the record's details in fields rather than in the message's text. A message whose text never changes is one you can search for and count, and the fields let you filter those messages, such as by one customer's email address. Compare these two lines in the handler above: -->
메시지가 주문과 같은 특정 레코드를 가리킬 때는 레코드의 세부 정보를 메시지 텍스트 대신 필드에 넣으세요. 텍스트가 변하지 않는 메시지는 검색하고 개수를 셀 수 있으며, 필드를 사용하면 특정 고객의 이메일 주소 등으로 해당 메시지를 필터링할 수 있습니다. 위 핸들러에서 다음 두 줄을 비교해 보세요:

```go
// Every order makes a different message, so the messages can't be grouped.
slog.InfoContext(r, fmt.Sprintf("Order %d placed for %s.", order.ID, order.Email))

// One message, with the details in fields.
slog.InfoContext(r, "Order placed.", "order", order.ID, "email", order.Email)
```

<!-- Each field is a key followed by its value. To nest several fields that belong together under one key, such as a customer's ID and email address, use `slog.Group`: -->
각 필드는 키와 그 뒤에 오는 값으로 구성됩니다. 고객의 ID와 이메일 주소처럼 서로 관련된 여러 필드를 하나의 키 아래에 중첩하려면 `slog.Group`를 사용하세요:

```go
slog.InfoContext(r, "Order placed.",
	"order", order.ID,
	slog.Group("customer", "id", order.UserID, "email", order.Email),
)
```

<!-- Don't log secrets or personal data that you wouldn't store, such as passwords, tokens, and card numbers. Logs are often kept longer, and copied to more services, than the data they describe. -->
비밀번호, 토큰, 카드 번호처럼 저장하지 않을 비밀 정보나 개인 데이터를 로그에 기록하지 마세요. 로그는 로그에 담긴 데이터보다 더 오래 보관되고 더 많은 서비스로 복사되는 경우가 많습니다.

<a name="adding-context"></a>
<!-- ### Adding context -->
### Adding context

<!-- When several messages in one function describe the same order, you may make a logger with `slog.With` that adds the order's fields to each message, then log through that logger: -->
한 함수의 여러 메시지가 동일한 주문을 설명하는 경우, `slog.With`로 각 메시지에 주문 필드를 추가하는 로거를 만든 다음 해당 로거를 통해 로그를 기록할 수 있습니다:

```go
logger := slog.With("order", order.ID, "customer", order.UserID)

logger.InfoContext(ctx, "Payment authorized.")
logger.InfoContext(ctx, "Receipt sent.")
```

<!-- Sometimes every message a request writes should say who the request was for, such as the tenant in a multi-tenant application. A logger made with `slog.With` only reaches the code you hand that logger to. Instead, add the value to the request's context with `log.With` from Laravel's `log` package. A [middleware](middleware.md) is a good place to do this: -->
멀티테넌트 애플리케이션의 테넌트처럼, 요청이 기록하는 모든 메시지에 요청의 대상이 누구인지 표시해야 할 때가 있습니다. `slog.With`로 만든 로거는 해당 로거를 전달한 코드에서만 사용할 수 있습니다. 대신 Laravel의 `log` 패키지에서 제공하는 `log.With`로 요청의 컨텍스트에 값을 추가하세요. [middleware](middleware.md)는 이 작업을 수행하기에 적합한 곳입니다:

```go
return next(r.WithContext(log.With(r, "tenant", tenant)))
```

<!-- Every message logged with that context carries the value, including messages from the code the request calls, the error the request reports, and the [queued jobs](queues.md) the request dispatches. In each line, the `tenant` field comes after the message's own fields: -->
해당 컨텍스트로 기록되는 모든 메시지에는 이 값이 포함됩니다. 여기에는 요청이 호출하는 코드의 메시지, 요청이 보고하는 오류, 요청이 디스패치하는 [queued jobs](queues.md)도 포함됩니다. 각 줄에서 `tenant` 필드는 메시지 자체의 필드 뒤에 옵니다:

```text
level=INFO msg="Order placed." order=1042 request_id=ab42b08da41e7b2ddd21a1bf552b06d7 tenant=acme
```

<!-- To learn more about adding values to the context, check out the context guide's section on [values for log lines and jobs](context.md#values-for-log-lines-and-jobs). -->
컨텍스트에 값을 추가하는 방법을 자세히 알아보려면 컨텍스트 가이드의 [values for log lines and jobs](context.md#values-for-log-lines-and-jobs) 섹션을 확인하세요.

<!-- The [request log](#the-request-log) line is the exception. Laravel writes that line with the context the request started with, so the line carries the request's ID but not a `tenant` or any other value that a middleware adds. To keep a value out of your logs but still pass it to queued jobs, add it with [`log.WithHidden`](context.md#hidden-values). -->
[request log](#the-request-log) 줄은 예외입니다. Laravel은 요청이 시작될 때의 컨텍스트로 해당 줄을 기록하므로, 이 줄에는 요청의 ID가 포함되지만 `tenant`나 미들웨어가 추가하는 다른 값은 포함되지 않습니다. 값을 로그에서 제외하면서도 대기열에 있는 작업에 전달하려면 [`log.WithHidden`](context.md#hidden-values)로 추가하세요.

<a name="request-ids"></a>
<!-- ## Request IDs -->
## Request IDs

<!-- Laravel gives each request an ID and adds it, as `request_id`, to every message logged with that request's context. Searching your logs for one ID finds everything the request did, in order: -->
Laravel은 각 요청에 ID를 부여하고, 해당 요청의 컨텍스트로 기록되는 모든 메시지에 이를 `request_id`로 추가합니다. 로그에서 하나의 ID를 검색하면 해당 요청이 수행한 모든 작업을 순서대로 찾을 수 있습니다:

```text
level=INFO msg="Order placed." order=1042 request_id=ab42b08da41e7b2ddd21a1bf552b06d7
level=ERROR msg="sending the receipt for order 1042: connection refused" method=POST path=/orders request_id=ab42b08da41e7b2ddd21a1bf552b06d7
level=INFO msg="POST /orders 500" status=500 duration_ms=48.2 request_id=ab42b08da41e7b2ddd21a1bf552b06d7
```

<!-- A message logged without the request's context, such as with `slog.Info`, has no ID. To keep the ID, use the functions whose names end in `Context`. -->
`slog.Info`를 사용하는 경우처럼 요청의 컨텍스트 없이 기록된 메시지에는 ID가 없습니다. ID를 유지하려면 이름이 `Context`로 끝나는 함수를 사용하세요.

<!-- When a request arrives with an `X-Request-Id` header, as it does behind most load balancers, Laravel keeps that ID, so one ID follows the request through every service that handles it. Otherwise, Laravel makes a new ID. In both cases, the response carries the ID in its `X-Request-Id` header. When a customer reports a problem, ask them for that header's value and search your logs for it. -->
대부분의 로드 밸런서 뒤에서처럼 요청이 `X-Request-Id` 헤더와 함께 들어오면 Laravel은 해당 ID를 유지하므로, 요청을 처리하는 모든 서비스에서 하나의 ID가 요청을 따라갑니다. 그렇지 않으면 Laravel이 새 ID를 만듭니다. 두 경우 모두 응답의 `X-Request-Id` 헤더에 ID가 포함됩니다. 고객이 문제를 보고하면 해당 헤더의 값을 요청하고 로그에서 그 값을 검색하세요.

<!-- To read the ID yourself, such as to show it on a support page, call `r.ID()` in a handler, or `web.RequestID(ctx)` in code that has only a context. -->
지원 페이지에 표시하는 등의 목적으로 ID를 직접 읽으려면 핸들러에서 `r.ID()`를 호출하거나, 컨텍스트만 있는 코드에서 `web.RequestID(ctx)`를 호출하세요.

<a name="command-context"></a>
<!-- ### Commands, jobs, and scheduled tasks -->
### Commands, jobs, and scheduled tasks

<!-- Laravel tags work outside a request too. Every line logged with a [command's](console.md) context names the command, and every line a [queued job](queues.md) logs names the job and its ID: -->
Laravel은 요청 외부의 작업에도 태그를 붙입니다. [command's](console.md) 컨텍스트로 기록된 모든 로그 줄에는 명령 이름이 포함되고, [queued job](queues.md)가 기록한 모든 로그 줄에는 작업 이름과 ID가 포함됩니다:

```text
level=INFO msg="Generating the monthly report." command=reports:generate
level=ERROR msg="the invoice couldn't be sent" attempt=3 job=app/jobs.SendInvoice job_id=019a7c41-6f0e-7b2a-9d1e-3c5b8f2a4e60 tenant=acme
```

<!-- When a command finishes, Laravel logs a `debug` line with the command's exit code and how long it took in milliseconds, such as `msg="command finished" exit_code=0 duration_ms=812.4 command=reports:generate`. When a command fails, Laravel reports its error at the `error` level, as it reports a request's. -->
명령이 완료되면 Laravel은 `msg="command finished" exit_code=0 duration_ms=812.4 command=reports:generate`처럼 명령의 종료 코드와 소요 시간(밀리초)이 포함된 `debug` 로그 줄을 기록합니다. 명령이 실패하면 Laravel은 요청의 오류를 보고할 때처럼 `error` 수준으로 오류를 보고합니다.

<!-- Lines from a [scheduled task](scheduling.md) carry the task's name as `task`, and lines from a [tick](scheduling.md#ticks) carry `tick`. [Long-running commands](console.md#long-running-commands), such as `serve`, `queue:work`, and `schedule:work`, don't add their own name, so each line names only the request, job, or task that wrote it. -->
[scheduled task](scheduling.md)에서 기록된 로그 줄에는 작업 이름이 `task`로 포함되고, [tick](scheduling.md#ticks)에서 기록된 로그 줄에는 `tick`가 포함됩니다. `serve`, `queue:work`, `schedule:work` 같은 [Long-running commands](console.md#long-running-commands)는 자신의 이름을 추가하지 않으므로, 각 로그 줄에는 해당 줄을 기록한 요청, 작업 또는 태스크만 명시됩니다.

<a name="errors-and-panics"></a>
<!-- ## Errors and panics -->
## Errors and panics

<!-- You don't need to log an error that a handler passes to `web.Fail`, because Laravel [reports](errors.md#reporting-errors) each server error for you. The error's log line, at the `error` level, holds the error's message and the request's method and path. Laravel reports a panic too, and the panic's log line has a `stack` field that shows where the panic happened. A status that you chose with `web.Abort`, such as a `403`, isn't a fault, so Laravel doesn't log it. -->
Laravel이 각 서버 오류를 대신 [reports](errors.md#reporting-errors)하므로, 핸들러가 `web.Fail`에 전달하는 오류를 직접 기록할 필요는 없습니다. `error` 수준으로 기록되는 오류 로그 줄에는 오류 메시지와 요청의 메서드 및 경로가 포함됩니다. Laravel은 패닉도 보고하며, 패닉 로그 줄에는 패닉이 발생한 위치를 보여 주는 `stack` 필드가 있습니다. `web.Abort`로 선택한 `403` 같은 상태는 장애가 아니므로 Laravel은 이를 기록하지 않습니다.

<!-- When you handle an error and carry on, report the error instead of logging it yourself. Call [`r.Report`](errors.md#reporting-and-carrying-on) in a handler, or `laravel.Report(ctx, err)` in other code. Both functions log the error and pass it to your error tracker. -->
오류를 처리한 뒤 계속 진행할 때는 오류를 직접 로그에 기록하는 대신 보고하세요. 핸들러에서는 [`r.Report`](errors.md#reporting-and-carrying-on)를 호출하고, 그 외 코드에서는 `laravel.Report(ctx, err)`를 호출하세요. 두 함수 모두 오류를 로그에 기록하고 오류 추적기에 전달합니다.

<!-- Log an error or return it, and not both. An error that is logged at every level it passes through appears in your logs several times, and each copy looks like a separate failure. -->
오류를 로그에 기록하거나 반환하되, 둘 다 하지는 마세요. 오류가 거치는 모든 계층에서 로그에 기록되면 같은 오류가 로그에 여러 번 나타나고, 각각 별개의 실패처럼 보입니다.

<a name="the-request-log"></a>
<!-- ## The request log -->
## The request log

<!-- Laravel writes one `info` line when each request finishes. The line holds the method, the path, the status, and how long the response took in milliseconds: -->
Laravel은 각 요청이 완료될 때 `info` 로그 한 줄을 기록합니다. 이 줄에는 메서드, 경로, 상태, 응답에 걸린 시간(밀리초)이 포함됩니다:

```text
level=INFO msg="GET /users/7 200" status=200 duration_ms=1.482 request_id=3f9c2a6e5b1d4c7f8a0e9d2b6c4f1a3e
```

<!-- While you develop, with `APP_ENV=local` and the `text` format, Laravel shortens the request lines on standard error and standard output to the method, path, status, and duration. The daily files keep every field: -->
개발 중에 `APP_ENV=local`와 `text` 형식을 사용하면 Laravel은 표준 오류와 표준 출력의 요청 로그를 메서드, 경로, 상태, 소요 시간만 표시하도록 줄입니다. 일별 파일에는 모든 필드가 유지됩니다:

```text
GET     /users/7  200  1.5ms
```

<!-- If you'd like to hide the request lines, raise `LOG_LEVEL` to `warning`. You'll still see every reported error. Requests to the [health route](routing.md#the-health-route) are logged at the `debug` level, so a load balancer that checks every few seconds doesn't fill your logs. -->
요청 로그를 숨기려면 `LOG_LEVEL`를 `warning`로 높이세요. 보고된 모든 오류는 계속 표시됩니다. [health route](routing.md#the-health-route)에 대한 요청은 `debug` 수준으로 기록되므로, 몇 초마다 확인하는 로드 밸런서가 로그를 가득 채우지 않습니다.

<a name="sending-logs-elsewhere"></a>
<!-- ## Sending logs elsewhere -->
## Sending logs elsewhere

<!-- Most applications only need the channels. If you'd like to send some of your logs to a service as well, such as your errors to an error tracker, add a handler beside the channels with the `LogHandler` option, as the [Sentry](#sentry) section shows. To replace the channels entirely with a handler from another package, give your application a logger of your own with the `Logger` option in `bootstrap/app.go`: -->
대부분의 애플리케이션에는 채널만 있으면 됩니다. 오류를 오류 추적기에 보내는 것처럼 로그 일부를 서비스에도 보내려면, [Sentry](#sentry) 섹션에 나온 대로 `LogHandler` 옵션을 사용해 채널과 함께 핸들러를 추가하세요. 채널을 다른 패키지의 핸들러로 완전히 대체하려면 `bootstrap/app.go`의 `Logger` 옵션으로 애플리케이션에 자체 로거를 제공하세요:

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
`web.LogHandler`는 모든 `slog.Handler`를 감싸고 각 메시지에 요청 ID, 명령, 작업 또는 태스크, 그리고 [context's values](#adding-context)를 추가하므로, 선택한 핸들러를 `web.LogHandler`로 계속 감싸 두세요. 직접 제공한 로거는 채널을 대체하고 `LOG_` 변수를 무시합니다. 해당 핸들러가 자체 설정을 가지고 있기 때문입니다.

<!-- When your application starts, Laravel makes your application's logger the default logger for `log/slog`, so the `slog` functions and Laravel write to the same place. -->
애플리케이션이 시작되면 Laravel은 애플리케이션의 로거를 `log/slog`의 기본 로거로 설정하므로, `slog` 함수와 Laravel은 같은 위치에 기록합니다.

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- Your logs show you a failure once you go looking for it, while an error tracker such as [Sentry](https://sentry.io) alerts your team when the failure happens. To send your errors to Sentry, add Sentry's Go SDK and its `slog` handler to your application: -->
로그는 직접 찾아봐야 실패를 확인할 수 있지만, [Sentry](https://sentry.io) 같은 오류 추적기는 실패가 발생하면 팀에 알림을 보냅니다. 오류를 Sentry로 보내려면 Sentry의 Go SDK와 `slog` 핸들러를 애플리케이션에 추가하세요:

```shell
go get github.com/getsentry/sentry-go github.com/getsentry/sentry-go/slog
```

<!-- Then start Sentry with the `LogHandler` option in `bootstrap/app.go`, reading the DSN from your `.env` file. When `SENTRY_DSN` is empty, as in development and tests, Sentry sends nothing. The handler that `errorTracking` returns keeps writing to your channels, and also sends each `error` line and its attributes to Sentry as a Sentry log: -->
그런 다음 `bootstrap/app.go`의 `LogHandler` 옵션으로 Sentry를 시작하고, `.env` 파일에서 DSN을 읽어옵니다. 개발 및 테스트 환경에서처럼 `SENTRY_DSN`가 비어 있으면 Sentry는 아무것도 전송하지 않습니다. `errorTracking`가 반환하는 핸들러는 채널에 계속 기록하면서, 각 `error` 줄과 그 속성을 Sentry 로그로 Sentry에 전송합니다:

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
이 예제에서 `next`는 애플리케이션 자체 핸들러로, 모든 줄을 채널에 계속 기록합니다. Sentry 핸들러를 `web.LogHandler`로 감싸면 Sentry가 수신하는 각 줄에 작업, 작업 ID, 그리고 `tenant` 같은 [values you added](#adding-context)가 포함됩니다. 실패한 작업이나 예약된 작업은 아래의 보고 훅을 호출하지 않으므로, 작업 실패는 이 핸들러를 통해서만 Sentry에 전달됩니다.

<!-- The sync transport sends each error before the report returns, so an error isn't lost when a deploy stops the server right after the error. A `SENTRY_DSN` that isn't valid stops your application from starting. -->
동기 전송은 보고가 반환되기 전에 각 오류를 전송하므로, 오류 직후 배포로 인해 서버가 중지되더라도 오류가 유실되지 않습니다. `SENTRY_DSN`가 유효하지 않으면 애플리케이션이 시작되지 않습니다.

<!-- Start Sentry in `LogHandler`, as this example does, rather than in `services.New`. Laravel makes your logger before it builds your services, and Sentry's handler sends through the client that exists when the handler is made. -->
이 예제처럼 `services.New` 대신 `LogHandler`에서 Sentry를 시작하세요. Laravel은 서비스를 구성하기 전에 로거를 생성하며, Sentry 핸들러는 핸들러 생성 시점에 존재하는 클라이언트를 통해 전송합니다.

<!-- To get a Sentry issue with a stack for each server error, send the error from your [report hook](errors.md#reporting-errors) too. Laravel calls the hook with each server error that a request, `r.Report`, or `laravel.Report` reports. This hook tags the error with the request's ID and the [values you added](#adding-context) to the request's context: -->
각 서버 오류에 대해 스택이 포함된 Sentry 이슈를 생성하려면 [report hook](errors.md#reporting-errors)에서도 오류를 전송하세요. Laravel은 요청, `r.Report` 또는 `laravel.Report`가 보고하는 각 서버 오류에 대해 해당 오류를 전달하여 훅을 호출합니다. 이 훅은 요청 ID와 요청 컨텍스트에 [values you added](#adding-context)를 오류의 태그로 지정합니다:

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
그런 다음 `bootstrap/app.go`에서 `Errors: web.Errors{Report: reportError}`로 훅을 설정하세요. 보고된 각 오류는 Sentry에 두 번 전달됩니다. 보고 훅에서 이슈로 한 번, 핸들러에서 로그 줄로 한 번 전달됩니다. 트레이스도 Sentry로 내보내려면 트레이싱 가이드의 [Sentry](tracing.md#sentry) 섹션을 확인하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- An application built with [`laraveltest.New`](testing.md#writing-tests) writes its request lines and its reported errors to the test's log. `go test` shows a test's log when the test fails, or always with `-v`, so a failing test's output includes the requests it sent and the errors that led up to the failure. -->
[`laraveltest.New`](testing.md#writing-tests)로 만든 애플리케이션은 요청 줄과 보고된 오류를 테스트 로그에 기록합니다. `go test`는 테스트가 실패하면 테스트 로그를 표시하고, `-v`를 사용하면 항상 표시하므로, 실패한 테스트의 출력에는 해당 테스트가 보낸 요청과 실패에 이르기까지 발생한 오류가 포함됩니다.

<!-- The messages your own code logs go to the default logger of `log/slog`. In a test, Laravel doesn't make the application's logger the default, so those messages go to standard error. To check what your code logged, make a logger that writes to a buffer, and set it as the default logger for the length of the test: -->
직접 작성한 코드가 기록하는 메시지는 `log/slog`의 기본 로거로 전달됩니다. 테스트에서는 Laravel이 애플리케이션의 로거를 기본 로거로 설정하지 않으므로, 이 메시지는 표준 오류로 출력됩니다. 코드가 기록한 내용을 확인하려면 버퍼에 기록하는 로거를 만들고, 테스트가 실행되는 동안 기본 로거로 설정하세요:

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
패키지의 모든 테스트는 하나의 기본 로거를 공유하므로, 기본 로거를 교체하는 테스트에서는 `t.Parallel()`를 호출하지 마세요.
