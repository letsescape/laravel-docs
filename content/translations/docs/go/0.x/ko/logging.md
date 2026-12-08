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
문제가 발생했을 때 애플리케이션 내부에서 어떤 일이 일어나는지 파악할 수 있도록 Laravel은 구조화된 로깅을 기본으로 제공합니다. 로그 메시지를 일반 텍스트나 JSON 형식으로 표준 오류, 일별 로그 파일 또는 둘 다에 기록할 수 있습니다. Laravel은 각 로그 줄에 해당 로그를 기록한 요청, 명령어 또는 잡을 자동으로 태그하므로, 많은 로그가 쌓이는 프로덕션 환경에서도 하나의 작업을 추적할 수 있습니다.

<!-- You write log messages with `log/slog`, Go's structured logger. When your application starts, Laravel makes its logger the default `slog` logger, so every package you use that logs with `slog` writes to the same channels in the same format. -->
로그 메시지는 Go의 구조화된 로거인 `log/slog`로 기록합니다. 애플리케이션이 시작되면 Laravel은 자체 로거를 기본 `slog` 로거로 설정합니다. 따라서 사용하는 모든 패키지 중 `slog`로 로그를 기록하는 패키지는 같은 채널에 같은 형식으로 기록합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- A new application's `.env` file configures Laravel to write `info` messages and above to standard error. Laravel doesn't write log files unless you enable the `daily` channel. -->
새 애플리케이션의 `.env` 파일은 Laravel이 `info` 이상 수준의 메시지를 표준 오류에 기록하도록 설정합니다. `daily` 채널을 활성화하지 않으면 Laravel은 로그 파일을 기록하지 않습니다.

```ini
LOG_CHANNEL=stderr
LOG_LEVEL=info
```

<!-- Laravel reads these environment variables when configuring logging: -->
Laravel은 로깅을 구성할 때 다음 환경 변수를 읽습니다:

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
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `LOG_LEVEL` | 기록할 메시지의 [level](#log-levels). `info,sms=debug`와 같은 패키지별 재정의를 선택적으로 지정할 수 있음 | `info` |
| `LOG_FORMAT` | [format](#formats): `text` 또는 `json` | `text` |
| `LOG_CHANNEL` | 로그를 기록할 [channels](#channels)(예: `stderr,daily`) | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_FORMAT`, `LOG_STDERR_FORMAT`, `LOG_STDOUT_FORMAT` | [channel's own format](#channel-levels-and-formats) | `LOG_FORMAT` |
| `LOG_DAILY_DAYS` | `daily` 채널에서 파일을 보관할 일수. 모든 파일을 보관하려면 `0` | `14` |

<a name="log-levels"></a>
<!-- ### Log levels -->
### Log levels

<!-- The log level controls which messages Laravel records: `debug`, `info`, `warning`, or `error`. Laravel writes messages at the configured level and above, so `info` records `info`, `warning`, and `error` messages, and drops `debug` messages. -->
로그 수준은 Laravel이 기록할 메시지를 `debug`, `info`, `warning`, `error` 중에서 결정합니다. Laravel은 설정한 수준 이상의 메시지를 기록하므로, `info`로 설정하면 `info`, `warning`, `error` 메시지를 기록하고 `debug` 메시지는 버립니다.

<!-- The level applies to your own messages and to Laravel's alike. For example, setting `LOG_LEVEL=debug` also shows each database query your application runs, along with the other [framework log lines](#framework-log-lines) that Laravel writes at the `debug` level. -->
이 수준은 직접 작성한 메시지와 Laravel의 메시지 모두에 적용됩니다. 예를 들어 `LOG_LEVEL=debug`를 설정하면 Laravel이 `debug` 수준으로 기록하는 다른 [framework log lines](#framework-log-lines)와 함께 애플리케이션이 실행하는 각 데이터베이스 쿼리도 표시됩니다.

<!-- You may also set a different level for specific packages by appending comma-separated `package=level` entries to `LOG_LEVEL`. Each package name matches either a full import path or its trailing path segments. For example, this setting keeps most logs at `info`, enables `debug` logs for `app/orders`, and raises `sms` to `warning`: -->
`LOG_LEVEL`에 쉼표로 구분한 `package=level` 항목을 추가하여 특정 패키지에 다른 수준을 설정할 수도 있습니다. 패키지 이름은 전체 임포트 경로나 경로 끝부분과 일치합니다. 예를 들어 다음 설정은 대부분의 로그를 `info`로 유지하면서 `app/orders`의 `debug` 로그를 활성화하고 `sms`의 수준을 `warning`으로 높입니다:

```ini
LOG_LEVEL=info,app/orders=debug,sms=warning
```

<a name="formats"></a>
<!-- ### Formats -->
### Formats

<!-- The `text` format writes each message as one line of `key=value` pairs, making it easy to read in your terminal during local development. The `json` format writes one JSON object per line, which works well in production when a log service collects and indexes your fields: -->
`text` 형식은 각 메시지를 `key=value` 쌍으로 이루어진 한 줄로 기록하여 로컬 개발 중 터미널에서 쉽게 읽을 수 있게 합니다. `json` 형식은 한 줄에 JSON 객체 하나를 기록하므로, 로그 서비스가 필드를 수집하고 인덱싱하는 프로덕션 환경에 적합합니다:

```ini
LOG_FORMAT=json
```

<!-- Each JSON line starts with the message's `time` in UTC, its lowercase `level` (`debug`, `info`, `warning`, or `error`), and its `message`, followed by the record's structured fields and any active request, command, job, or task tags. Values you [add to the context](#adding-context) with `log.With` appear under `context`. For example, a handler that logs an order during a request writes this JSON object on a single line (formatted across multiple lines here for readability): -->
각 JSON 줄은 UTC 기준 메시지 `time`, 소문자 `level`(`debug`, `info`, `warning`, `error`), `message`로 시작하며, 레코드의 구조화된 필드와 활성 요청, 명령어, 잡 또는 작업의 태그가 뒤따릅니다. `log.With`로 [add to the context](#adding-context)한 값은 `context` 아래에 표시됩니다. 예를 들어 요청 중 주문을 로깅하는 핸들러는 다음 JSON 객체를 한 줄로 기록합니다(여기서는 읽기 쉽도록 여러 줄로 표시했습니다):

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
[Laravel Cloud](https://laravel.com/cloud)에서는 `laravel-cloud-socket` 채널이 같은 JSON 줄을 Cloud의 Logs 페이지로 전송합니다. [tracing](tracing.md)이 활성화되어 있고 활성 스팬이 있으면 JSON 줄에 `trace_id`와 `span_id`도 포함되므로 로그와 트레이스 사이를 이동할 수 있습니다.

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- Channels control where Laravel writes your logs: -->
채널은 Laravel이 로그를 기록할 위치를 제어합니다:

<!--
| Channel | Destination |
| --- | --- |
| `stderr` | Standard error, where process managers and containers collect logs. The default. |
| `stdout` | Standard output. |
| `daily` | A file for each day in `storage/logs` (like `laravel-2026-11-12.log`). |
-->
| 채널 | 대상 |
| --- | --- |
| `stderr` | 프로세스 관리자와 컨테이너가 로그를 수집하는 표준 오류. 기본값. |
| `stdout` | 표준 출력. |
| `daily` | `storage/logs`에 날짜별로 생성되는 파일(예: `laravel-2026-11-12.log`). |

<!-- To write to more than one channel at once, separate the channel names with commas in `LOG_CHANNEL`. -->
여러 채널에 동시에 기록하려면 `LOG_CHANNEL`에서 채널 이름을 쉼표로 구분하세요.

<a name="channel-levels-and-formats"></a>
<!-- ### Channel levels and formats -->
### Channel levels and formats

<!-- By default, `LOG_LEVEL` and `LOG_FORMAT` apply to every channel. To give a specific channel a different minimum level, set `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, or `LOG_STDOUT_LEVEL`. -->
기본적으로 `LOG_LEVEL`과 `LOG_FORMAT`은 모든 채널에 적용됩니다. 특정 채널에 다른 최소 수준을 지정하려면 `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL` 또는 `LOG_STDOUT_LEVEL`을 설정하세요.

<!-- If you want to keep a local copy of warnings and errors, add `daily` to `LOG_CHANNEL` in your `.env` file. This configuration keeps `info` messages and above on standard error but saves only warnings and errors to disk: -->
경고와 오류의 로컬 복사본을 보관하려면 `.env` 파일의 `LOG_CHANNEL`에 `daily`를 추가하세요. 다음 설정은 표준 오류에 `info` 이상의 메시지를 유지하면서 디스크에는 경고와 오류만 저장합니다:

```ini
LOG_CHANNEL=stderr,daily
LOG_LEVEL=info
LOG_DAILY_LEVEL=warning
```

<!-- To give a channel its own format, set `LOG_DAILY_FORMAT`, `LOG_STDERR_FORMAT`, or `LOG_STDOUT_FORMAT`. For example, this configuration keeps `stderr` as text while writing daily files as JSON: -->
채널별 형식을 지정하려면 `LOG_DAILY_FORMAT`, `LOG_STDERR_FORMAT` 또는 `LOG_STDOUT_FORMAT`을 설정하세요. 예를 들어 다음 설정은 `stderr`를 텍스트 형식으로 유지하면서 일별 파일은 JSON으로 기록합니다:

```ini
LOG_CHANNEL=stderr,daily
LOG_FORMAT=text
LOG_DAILY_FORMAT=json
```

<a name="writing-log-messages"></a>
<!-- ## Writing log messages -->
## Writing log messages

<!-- You may write log messages from anywhere in your application using the functions in `log/slog`. There is one function for each log level: -->
`log/slog`의 함수를 사용하면 애플리케이션 어디서든 로그 메시지를 기록할 수 있습니다. 각 로그 수준에 해당하는 함수가 하나씩 있습니다:

```go
slog.DebugContext(ctx, "Looking up the user.")
slog.InfoContext(ctx, "Order placed.")
slog.WarnContext(ctx, "The mail provider is slow.")
slog.ErrorContext(ctx, "The welcome email couldn't be sent.")
```

<!-- Pass the request `r` as the context in a handler, and the `ctx` your code receives everywhere else. Each message then automatically includes the [context](#request-context) of the active request, command, or job, so you don't need to log the request ID manually. A message logged without a context (with `slog.Info`, for example) doesn't carry it, so always use the functions whose names end in `Context`. -->
핸들러에서는 요청 `r`을 컨텍스트로 전달하고, 그 외의 모든 곳에서는 코드가 전달받은 `ctx`을 전달하세요. 그러면 각 메시지에 현재 활성 요청, 명령 또는 작업의 [context](#request-context)이 자동으로 포함되므로 요청 ID를 직접 기록할 필요가 없습니다. 컨텍스트 없이 기록한 메시지(예: `slog.Info` 사용)에는 이 값이 포함되지 않으므로 항상 이름이 `Context`로 끝나는 함수를 사용하세요.

<a name="structured-fields"></a>
<!-- ### Structured fields -->
### Structured fields

<!-- When a log message refers to a specific record such as an order or a user, pass its details as structured fields rather than formatting them into the message's text. A message whose text never changes is one you can search for and count. Each field is a key followed by its value. For example, this handler logs each order a customer places: -->
로그 메시지가 주문이나 사용자 같은 특정 레코드를 가리키면, 세부 정보를 메시지 문자열에 넣지 말고 구조화된 필드로 전달하세요. 텍스트가 바뀌지 않는 메시지는 검색하고 개수를 셀 수 있습니다. 각 필드는 키 다음에 값을 전달합니다. 예를 들어 다음 핸들러는 고객이 생성한 각 주문을 기록합니다:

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
`text` 형식에서는 필드가 메시지 뒤에 표시됩니다. `json` 형식에서는 각 필드가 JSON 키가 되므로 로그 서비스에서 주문 `1042`와 관련된 모든 줄을 검색할 수 있습니다:

```text
time=2026-11-10T03:53:15.478Z level=INFO msg="Order placed." order=1042 total=4999 request_id=ab42b08da41e7b2ddd21a1bf552b06d7
```

<!-- To nest several fields that belong together under one key (like a customer's ID and email address), use `slog.Group`. In `text` format, the group's name prefixes each of its keys (`customer.id=7`): -->
고객의 ID와 이메일 주소처럼 서로 관련된 여러 필드를 하나의 키 아래에 중첩하려면 `slog.Group`을 사용하세요. `text` 형식에서는 그룹 이름이 각 키의 접두사로 붙습니다(`customer.id=7`):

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
애플리케이션은 여러 요청을 동시에 처리하므로 서로 다른 요청의 로그 줄이 섞입니다. 하나의 요청을 추적할 수 있도록 Laravel은 각 요청에 ID를 부여하고, 애플리케이션이나 패키지가 요청 컨텍스트로 기록하는 모든 메시지에 `request_id`로 추가합니다:

```text
time=2026-11-10T03:53:15.478Z level=INFO msg="Looking up the user." request_id=4bf92f3577b34da6a3ce929d0e0e4736
```

<!-- When the request finishes, Laravel also writes a line recording its [status and duration](#framework-log-lines). -->
요청이 끝나면 Laravel은 [status and duration](#framework-log-lines)을 기록하는 줄도 작성합니다.

<a name="request-ids"></a>
<!-- ### Request IDs -->
### Request IDs

<!-- Every response includes its request ID in the `X-Request-Id` header, so when a user reports an error, you can search your logs for that ID. If a request already arrives with an `X-Request-Id` header (for example, from a load balancer), Laravel preserves it. To read the request ID inside a handler, call `r.ID()`: -->
모든 응답은 `X-Request-Id` 헤더에 요청 ID를 포함하므로, 사용자가 오류를 신고하면 로그에서 해당 ID를 검색할 수 있습니다. 요청이 이미 `X-Request-Id` 헤더를 포함한 채 도착하면(예: 로드 밸런서에서 전달한 경우) Laravel은 그 값을 유지합니다. 핸들러에서 요청 ID를 읽으려면 `r.ID()`를 호출하세요:

```go
func Show(r *web.Request) *web.Response {
	return web.Text("Your request was " + r.ID())
}
```

<!-- In code that receives only a context, like a service your handler calls, use `web.RequestID(ctx)` instead. -->
핸들러가 호출하는 서비스처럼 컨텍스트만 전달받는 코드에서는 대신 `web.RequestID(ctx)`을 사용하세요.

<a name="command-context"></a>
<!-- ### Commands, jobs, and scheduled tasks -->
### Commands, jobs, and scheduled tasks

<!-- Work running outside an HTTP request is tagged too. Every line logged with a [console command's](console.md) context records the command's name: -->
HTTP 요청 밖에서 실행되는 작업에도 태그가 붙습니다. [console command's](console.md) 컨텍스트로 기록한 모든 줄에는 명령어 이름이 기록됩니다:

```text
time=2026-11-10T04:00:00.112Z level=INFO msg="Generating the monthly report." command=reports:generate
```

<!-- [Long-running commands](console.md#long-running-commands) such as `serve`, `schedule:work`, and `queue:work` don't tag their lines with their own name. Instead, each individual request, [scheduled task](scheduling.md), [tick](tasks.md#ticks), [queued job](queues.md), or [workflow](workflows.md) they run tags its own lines: a scheduled task records its name as `task`, a tick records its name as `tick`, a job records its name and ID as `job` and `job_id`, and a workflow records its name and run ID as `workflow` and `workflow_run` (plus `step` and `attempt` while running a step). -->
`serve`, `schedule:work`, `queue:work` 같은 [Long-running commands](console.md#long-running-commands)는 로그 줄에 자신의 이름을 태그하지 않습니다. 대신 실행하는 개별 요청, [scheduled task](scheduling.md), [tick](tasks.md#ticks), [queued job](queues.md), [workflow](workflows.md)가 각자의 줄에 태그를 붙입니다. 예약 작업은 이름을 `task`로, 틱은 이름을 `tick`으로, 잡은 이름과 ID를 `job`과 `job_id`로 기록합니다. 워크플로는 이름과 실행 ID를 `workflow`와 `workflow_run`으로 기록하며, 단계를 실행하는 동안에는 `step`과 `attempt`도 기록합니다.

<a name="adding-context"></a>
<!-- ### Adding context -->
### Adding context

<!-- Sometimes every log line written during a request should include shared information, like the current tenant in a multi-tenant application. Any value you add to the request's context with `log.With`, from Laravel's `log` package, is automatically attached to every later line logged with that context. A [middleware](middleware.md) is a good place to add it: -->
멀티테넌트 애플리케이션의 현재 테넌트처럼, 요청 처리 중 기록되는 모든 로그 줄에 공통 정보를 포함해야 할 때가 있습니다. Laravel의 `log` 패키지에 있는 `log.With`으로 요청 컨텍스트에 추가한 값은 이후 해당 컨텍스트로 기록되는 모든 로그 줄에 자동으로 첨부됩니다. [middleware](middleware.md)에서 이 정보를 추가하면 좋습니다:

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
이 값은 요청이 호출하는 코드의 로그 줄, 요청이 보고하는 오류, 요청이 디스패치하는 [queued jobs](queues.md)까지 전달됩니다. `text` 형식에서는 메시지 자체 필드 뒤에 표시되고, `json` 형식에서는 `context` 아래에 표시됩니다:

```text
time=2026-11-10T03:53:15.478Z level=INFO msg="Order placed." order=1042 total=4999 request_id=ab42b08da41e7b2ddd21a1bf552b06d7 tenant=acme
```

<!-- Laravel writes the line for each finished request with the context the request started with, so that line carries the request's ID but not a value that a middleware adds. To store a value without writing it to your logs, use [`log.WithHidden`](context.md#hidden-values) instead. To learn more, check out the context guide's section on [values for log lines and jobs](context.md#adding-to-the-context). -->
Laravel은 완료된 각 요청의 로그 줄을 요청 시작 시점의 컨텍스트로 기록합니다. 따라서 해당 줄에는 요청 ID가 있지만 미들웨어가 추가한 값은 없습니다. 로그에 기록하지 않고 값을 저장하려면 대신 [`log.WithHidden`](context.md#hidden-values)을 사용하세요. 자세한 내용은 컨텍스트 가이드의 [values for log lines and jobs](context.md#adding-to-the-context) 절을 참고하세요.

<a name="errors-and-panics"></a>
<!-- ## Errors and panics -->
## Errors and panics

<!-- The [error handler](errors.md) logs every `5xx` server failure at the `error` level, recording the error's message, the request's method and path, and the request context. Because a Go error carries no stack trace, the line also includes a `location` field with the file and line where your handler or middleware called `web.Fail`, and a `type` field with the error's Go type. When a handler panics, the `location` is the line that panicked, and the line includes the panic's `stack`, starting at that line: -->
[error handler](errors.md)는 모든 `5xx` 서버 실패를 `error` 수준으로 기록하며, 오류 메시지, 요청 메서드와 경로, 요청 컨텍스트를 포함합니다. Go 오류에는 스택 트레이스가 없으므로 로그 줄에는 핸들러나 미들웨어가 `web.Fail`을 호출한 파일과 줄을 담은 `location` 필드와 오류의 Go 타입을 담은 `type` 필드도 포함됩니다. 핸들러에서 패닉이 발생하면 `location`은 패닉이 발생한 줄을 나타내며, 해당 줄부터 시작하는 패닉의 `stack`도 포함됩니다:

```text
time=2026-11-10T03:53:15.478Z level=ERROR msg="charge declined" method=POST path=/orders location=/srv/app/handlers/orders/orders.go:42 type=*errors.errorString request_id=6f1c0a9d2b3e4f5a8c7d9e0f1a2b3c4d
time=2026-11-10T03:54:02.031Z level=ERROR msg="panic: runtime error: index out of range [3] with length 3" method=GET path=/reports location=/srv/app/handlers/reports/reports.go:27 type=*web.PanicError stack="goroutine 34 [running]:\n…" request_id=0b7e2d4c9a1f4e6b8d3c5a7f9e1b2d4c
```

<!-- The error handler only logs `5xx` failures. Client errors like a `404` or failed validation are expected outcomes and don't produce `error` lines. To exclude a specific server error from your logs as well, [ignore it](errors.md#ignoring-errors). -->
오류 핸들러는 `5xx` 실패만 기록합니다. `404`이나 유효성 검사 실패 같은 클라이언트 오류는 예상되는 결과이므로 `error` 로그 줄을 생성하지 않습니다. 특정 서버 오류도 로그에서 제외하려면 [ignore it](errors.md#ignoring-errors).

<!-- When you handle an error and carry on, report it rather than logging it yourself. Call [`r.Report`](errors.md#reporting-and-carrying-on) in a handler, or `laravel.Report(ctx, err)` in other code, and Laravel logs the error and passes it to your error tracker. -->
오류를 처리하고 계속 진행할 때는 직접 로그를 기록하는 대신 오류를 보고하세요. 핸들러에서는 [`r.Report`](errors.md#reporting-and-carrying-on)을, 다른 코드에서는 `laravel.Report(ctx, err)`을 호출하면 Laravel이 오류를 기록하고 오류 추적기로 전달합니다.

<a name="framework-log-lines"></a>
<!-- ## Framework log lines -->
## Framework log lines

<!-- Laravel logs its own activity too. Most of these lines are written at the `debug` level, so they stay quiet under the default `info` level. To inspect them, set `LOG_LEVEL` to `debug`: -->
Laravel은 자체 동작도 로깅합니다. 대부분의 줄은 `debug` 수준으로 기록되므로 기본 `info` 수준에서는 표시되지 않습니다. 확인하려면 `LOG_LEVEL`을 `debug`로 설정하세요:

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
| 메시지 | 수준 | 기록하는 내용 |
| --- | --- | --- |
| 메서드, 경로 및 상태(예: `GET /users/7 200`) | 로컬에서는 `info`, 그 외에는 `debug` | `status` 및 `duration_ms`를 포함한 각 완료된 요청. [health route](routing.md#the-health-route)에 대한 요청은 항상 `debug` 수준으로 기록됩니다. |
| `command finished` | `debug` | `exit_code` 및 `duration_ms`을 포함한 완료된 각 [console command](console.md) |
| 작업 또는 태스크의 오류 | `error` | `attempt`을 포함한 [queued job](queues.md)의 각 실패한 시도와 실패한 각 [scheduled task](scheduling.md) |
| `a workflow step failed and will be tried again` | `warning` | 재시도 예정인 각 실패한 [workflow](workflows.md) 단계 시도. `workflow`, `workflow_run`, `step`, `attempt`, `error` 포함 |
| 메서드, URL 및 상태(예: `GET https://api.example.com/rates 200`) | `debug` | `status` 또는 `error` 및 `duration_ms`를 포함한 완료된 각 [outgoing request](http-client.md#logging) |
| `cache hit`, `cache missed`, `cache written`, `cache forgotten` | `debug` | [cache](cache.md#logging)이 읽거나 쓰거나 제거하는 각 키 |
| `mail sent` | `debug` | [mailer](mail.md#tracing-and-logging)에서 보낸 각 이메일. `mailer`, `id`, `mailable` 포함 |
| `SMS sent` | `debug` | [SMS](sms.md) 발신자가 보낸 각 텍스트 메시지(`sender` 및 `id` 포함) |
| `Slack message posted` | `debug` | 게시된 각 [Slack](slack.md) 메시지(`route` 포함) |
| `process finished` | `debug` | `program`, `exit_code`, `duration_ms`을(를) 포함하여 애플리케이션이 실행하는 각 [process](processes.md) |
| `query` | `debug` | `sql` 및 `duration_ms`을 포함한 각 [database](database.md#logging-queries) 문 |

<!-- While you develop, with `APP_ENV=local` and the `text` format, Laravel shortens the request lines on standard error and standard output to the method, status, path, and duration. The daily files keep every field: -->
개발 중 `APP_ENV=local`과 `text` 형식을 사용하면 Laravel은 표준 오류와 표준 출력의 요청 로그 줄을 메서드, 상태, 경로, 소요 시간으로 줄여 표시합니다. 일별 파일에는 모든 필드를 유지합니다:

```text
GET     200  /users/7  1.5ms
```

<!-- If you'd like to hide the request lines, raise `LOG_LEVEL` to `warning`. You'll still see every reported error. -->
요청 로그 줄을 숨기려면 `LOG_LEVEL`을 `warning`으로 높이세요. 보고된 오류는 계속 모두 표시됩니다.

<!-- Request lines log at `info` only while `APP_ENV` is `local`. In production, your hosting platform's access logs typically already record each request, so Laravel logs these lines at `debug` to avoid writing every request twice. If nothing in front of your application keeps access logs, you may turn the lines back on: -->
요청 로그 줄은 `APP_ENV`가 `local`일 때만 `info`로 기록됩니다. 프로덕션에서는 일반적으로 호스팅 플랫폼의 액세스 로그가 각 요청을 이미 기록하므로, Laravel은 모든 요청을 두 번 기록하지 않도록 해당 줄을 `debug`로 기록합니다. 애플리케이션 앞단에서 액세스 로그를 기록하는 구성 요소가 없다면 다시 활성화할 수 있습니다:

```ini
LOG_LEVEL=info,web=debug
```

<a name="sending-logs-elsewhere"></a>
<!-- ## Sending logs elsewhere -->
## Sending logs elsewhere

<!-- While channels write to standard output or local files, you may also want to forward errors to an external tracker that alerts your team. Any service that provides a `slog.Handler` can receive your logs through the `LogHandler` option in `bootstrap/app.go`. Your function receives the application's own handler as `next`, and returns a handler that passes each record on to `next` as well as to the service, as the [Sentry](#sentry) example shows. -->
채널은 표준 출력이나 로컬 파일에 기록하지만, 팀에 알림을 보내는 외부 추적기로 오류를 전달하고 싶을 수도 있습니다. `slog.Handler`를 제공하는 서비스라면 `bootstrap/app.go`의 `LogHandler` 옵션을 통해 로그를 받을 수 있습니다. 작성한 함수는 애플리케이션의 자체 핸들러를 `next`로 받고, [Sentry](#sentry) 예제처럼 각 레코드를 서비스와 `next` 양쪽으로 전달하는 핸들러를 반환합니다.

<!-- If you'd rather replace the channels entirely, give your application a logger of its own with the `Logger` option. Wrap its handler with `web.LogHandler`, which adds the request ID, the command, job, or task, and the [values you added](#adding-context) to each line. A logger you supply ignores the `LOG_` variables: -->
채널을 완전히 교체하려면 `Logger` 옵션으로 애플리케이션에 자체 로거를 제공하세요. 핸들러를 `web.LogHandler`로 감싸면 각 줄에 요청 ID, 명령어, 잡 또는 작업, [values you added](#adding-context)가 추가됩니다. 직접 제공한 로거는 `LOG_` 변수를 무시합니다:

```go
Logger: slog.New(web.LogHandler(slog.NewJSONHandler(os.Stdout, nil))),
```

<!-- A [package](packages.md) may also add a handler with `app.LogHandler` in its `Register` method. To learn more about adding handlers from a package, check out the package development guide's section on [logging](packages.md#logging). If you'd like to export distributed traces instead of log messages, check out the [tracing guide](tracing.md). -->
[package](packages.md)도 `Register` 메서드에서 `app.LogHandler`로 핸들러를 추가할 수 있습니다. 패키지에서 핸들러를 추가하는 방법은 패키지 개발 가이드의 [logging](packages.md#logging) 절을 참고하세요. 로그 메시지 대신 분산 트레이스를 내보내려면 [tracing guide](tracing.md)를 참고하세요.

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- To send errors to [Sentry](https://sentry.io), add Sentry's Go SDK and its `slog` handler to your application: -->
[Sentry](https://sentry.io)로 오류를 보내려면 애플리케이션에 Sentry의 Go SDK와 `slog` 핸들러를 추가하세요:

```shell
go get github.com/getsentry/sentry-go github.com/getsentry/sentry-go/slog
```

<!-- Then initialize Sentry and register its handler for errors with the `LogHandler` option in `bootstrap/app.go`: -->
그런 다음 Sentry를 초기화하고 `bootstrap/app.go`의 `LogHandler` 옵션으로 오류용 핸들러를 등록하세요:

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
Sentry는 `services.New` 대신 `LogHandler`에서 초기화하세요. Laravel은 서비스보다 먼저 로거를 생성하며, Sentry 핸들러는 핸들러가 생성될 때 존재하는 클라이언트를 통해 전송합니다. 이 함수는 `.env` 파일의 값을 전달받으므로 `SENTRY_DSN`는 해당 파일에서 읽습니다. `SENTRY_DSN`가 비어 있으면(예: 개발 및 테스트 환경) Sentry는 아무것도 전송하지 않으며, `SENTRY_DSN`가 유효하지 않으면 애플리케이션이 시작되지 않습니다.

<!-- Because the error handler logs every server failure at the `error` level, failures arrive in Sentry as log lines alongside errors you log yourself. Wrapping Sentry's handler with `web.LogHandler` gives each line the request ID, the job or task, and the [values you added to the request context](#adding-context). -->
오류 핸들러가 모든 서버 실패를 `error` 수준으로 기록하므로, 실패는 직접 기록한 오류와 함께 로그 줄로 Sentry에 전달됩니다. Sentry 핸들러를 `web.LogHandler`로 감싸면 각 로그 줄에 요청 ID, 작업 또는 태스크, 그리고 [values you added to the request context](#adding-context)가 포함됩니다.

<!-- To also open a Sentry issue with a stack for each server error, send the error from your [report hook](errors.md#reporting-errors). Laravel calls the hook with each server error that a request, `r.Report`, or `laravel.Report` reports, and with the error that fails a command, a queued job, or a scheduled task. This hook tags the error with the request's ID and the values you added to the request's context: -->
각 서버 오류에 대해 스택이 포함된 Sentry 이슈도 생성하려면 [report hook](errors.md#reporting-errors)에서 오류를 보내세요. Laravel은 요청, `r.Report`, `laravel.Report`가 보고한 각 서버 오류와 명령어, 큐에 넣은 잡, 예약 작업을 실패하게 한 오류로 이 훅을 호출합니다. 다음 훅은 오류에 요청 ID와 요청 컨텍스트에 추가한 값을 태그합니다:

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
그런 다음 `bootstrap/app.go`에서 `Errors: web.Errors{Report: reportError}`로 훅을 설정하세요. 동기 전송 방식은 훅이 반환되기 전에 각 이슈를 전송하므로, 직후 배포로 서버가 중지되어도 오류가 유실되지 않습니다. 트레이스도 Sentry로 내보내려면 트레이싱 가이드의 [Sentry](tracing.md#sentry) 절을 참고하세요.
