<!-- # Tracing -->
# Tracing

- [Introduction](#introduction)
- [Exporting traces](#exporting-traces)
    - [Sentry](#sentry)
    - [Sampling](#sampling)
- [What's traced](#whats-traced)
    - [What spans export](#what-spans-export)
- [Your own spans](#your-own-spans)
- [Traces across services](#traces-across-services)
- [Exporting another way](#exporting-another-way)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When a page or API endpoint is slow, a trace shows you exactly where the time went. Each request produces a timeline made up of timed spans for every database query, cache operation, and outgoing HTTP request, so you can see which step took the longest. Laravel exports traces using [OpenTelemetry](https://opentelemetry.io) to any tool that accepts OTLP, like Sentry or Grafana. -->
페이지나 API 엔드포인트가 느릴 때 트레이스는 정확히 어디에서 시간이 소요되었는지 보여 줍니다. 각 요청은 모든 데이터베이스 쿼리, 캐시 작업, 외부로 나가는 HTTP 요청에 대해 소요 시간을 측정한 스팬으로 구성된 타임라인을 생성하므로, 어떤 단계가 가장 오래 걸렸는지 확인할 수 있습니다. Laravel은 [OpenTelemetry](https://opentelemetry.io)을 사용하여 Sentry나 Grafana처럼 OTLP를 지원하는 모든 도구로 트레이스를 내보냅니다.

<!-- You don't need to instrument your application by hand to get started. Requests, console commands, queued jobs, database queries, and everything else listed in [What's traced](#whats-traced) already record spans, so once you set an exporter's endpoint, your traces begin arriving in your tracing tool. -->
시작하기 위해 애플리케이션에 계측 코드를 직접 추가할 필요는 없습니다. 요청, 콘솔 명령, 대기열에 있는 작업, 데이터베이스 쿼리 및 [What's traced](#whats-traced)에 나열된 다른 모든 항목은 이미 스팬을 기록하므로, 익스포터의 엔드포인트를 설정하면 트레이싱 도구에 트레이스가 도착하기 시작합니다.

<a name="exporting-traces"></a>
<!-- ## Exporting traces -->
## Exporting traces

<!-- To export traces, configure OpenTelemetry's standard environment variables in your `.env` file. Laravel starts exporting traces as soon as an endpoint is configured: -->
트레이스를 내보내려면 `.env` 파일에 OpenTelemetry의 표준 환경 변수를 설정하세요. Laravel은 엔드포인트가 설정되는 즉시 트레이스를 내보내기 시작합니다.

```ini
OTEL_SERVICE_NAME=storefront
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
```

<!-- To try tracing locally, you may run [Jaeger](https://www.jaegertracing.io) in Docker. It accepts traces at the endpoint above and serves its UI at `http://localhost:16686`: -->
로컬에서 트레이싱을 사용해 보려면 Docker로 [Jaeger](https://www.jaegertracing.io)를 실행할 수 있습니다. 위 엔드포인트에서 트레이스를 수신하며 `http://localhost:16686`에서 UI를 제공합니다.

```shell
docker run --rm -p 4318:4318 -p 16686:16686 jaegertracing/jaeger
```

<!-- These are the environment variables most applications configure: -->
대부분의 애플리케이션에서 설정하는 환경 변수는 다음과 같습니다:

<!--
| Variable | What it does |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | The base URL to send traces to. Laravel appends `/v1/traces`. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | The full URL to send traces to, instead of appending `/v1/traces` to the base URL. |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | Request headers to include (for example, an API key: `x-api-key=secret`). |
| `OTEL_SERVICE_NAME` | The service name your tracing tool groups traces under. Defaults to `APP_NAME`. |
| `OTEL_RESOURCE_ATTRIBUTES` | Additional service attributes (for example, `deployment.environment.name=production`). |
| `OTEL_SDK_DISABLED` | Set to `true` to disable exporting without removing your endpoint configuration. |
-->
| 변수 | 기능 |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | 트레이스를 보낼 기본 URL입니다. Laravel은 `/v1/traces`을 덧붙입니다. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | 기본 URL에 `/v1/traces`을 추가하는 대신 사용할, 트레이스를 전송할 전체 URL입니다. |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | 포함할 요청 헤더(예: API 키: `x-api-key=secret`). |
| `OTEL_SERVICE_NAME` | 추적 도구에서 트레이스를 그룹화할 때 사용하는 서비스 이름입니다. 기본값은 `APP_NAME`입니다. |
| `OTEL_RESOURCE_ATTRIBUTES` | 추가 서비스 속성(예: `deployment.environment.name=production`). |
| `OTEL_SDK_DISABLED` | 엔드포인트 설정을 제거하지 않고 내보내기를 비활성화하려면 `true`로 설정하세요. |

<!-- Laravel batches and exports spans in the background, so incoming requests never wait on your tracing tool. If the tool is unreachable, your application keeps running and logs a warning. Before a console command exits or the server shuts down, Laravel exports any spans that are still waiting. Until you configure an endpoint, Laravel doesn't record spans at all, so tracing costs your application nothing. -->
Laravel은 백그라운드에서 스팬을 일괄 처리하고 내보내므로, 들어오는 요청은 트레이싱 도구를 기다리지 않습니다. 도구에 연결할 수 없으면 애플리케이션은 계속 실행되며 경고를 로그에 기록합니다. 콘솔 명령이 종료되거나 서버가 종료되기 전에 Laravel은 아직 대기 중인 스팬을 모두 내보냅니다. 엔드포인트를 구성하기 전까지 Laravel은 스팬을 전혀 기록하지 않으므로, 트레이싱으로 인한 애플리케이션의 부담은 없습니다.

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- [Sentry](https://sentry.io) accepts traces over OTLP. Find your project's OTLP traces endpoint and public key under **Client Keys (DSN)** in your project settings, then add them to your `.env` file: -->
[Sentry](https://sentry.io)는 OTLP로 트레이스를 받습니다. 프로젝트 설정의 **Client Keys (DSN)** 항목에서 프로젝트의 OTLP 트레이스 엔드포인트와 공개 키를 찾아 `.env` 파일에 추가하세요.

```ini
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://o123456.ingest.us.sentry.io/api/7891011/integration/otlp/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS="x-sentry-auth=sentry sentry_key=your-public-key"
```

<!-- To forward errors to Sentry as well, check out the logging guide's section on [Sentry](logging.md#sentry). -->
오류도 Sentry에 전송하려면 로깅 안내의 [Sentry](logging.md#sentry) 절을 확인하세요.

<a name="sampling"></a>
<!-- ### Sampling -->
### Sampling

<!-- By default, Laravel exports every trace. On a busy production application, exporting every trace can get expensive, so you may configure a sampler to keep a percentage of them: -->
Laravel은 기본적으로 모든 트레이스를 내보냅니다. 트래픽이 많은 프로덕션 애플리케이션에서는 모든 트레이스를 내보내는 비용이 커질 수 있으므로 샘플러를 설정하여 일부 비율만 보관할 수 있습니다.

```ini
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

<!-- With these settings, Laravel keeps 10% of the traces that originate in your service. When a request continues an existing trace from another service, Laravel follows that service's sampling decision instead, so traces are never split in half. -->
이 설정으로 Laravel은 서비스에서 시작된 트레이스의 10%를 보관합니다. 요청이 다른 서비스의 기존 트레이스를 이어 간다면 해당 서비스의 샘플링 결정을 따르므로 트레이스가 중간에서 나뉘지 않습니다.

<a name="whats-traced"></a>
<!-- ## What's traced -->
## What's traced

<!-- Laravel names each span and attaches attributes following OpenTelemetry's semantic conventions: -->
Laravel은 OpenTelemetry의 시맨틱 규약에 따라 각 스팬에 이름을 지정하고 속성을 첨부합니다:

<!--
| Span | Name |
| --- | --- |
| Each HTTP request, except the [health route](routing.md#the-health-route) | The method and route (`GET /users/{user}`), or `HTTP` and the route for a method outside the standard ones |
| Each [console command](console.md), except [long-running commands](console.md#long-running-commands) | The command's name (`reports:generate`) |
| Each attempt of a [queued job](queues.md) | The job's name |
| Each [scheduled task](scheduling.md) | The task's name |
| Each [tick](tasks.md#ticks) | The tick's name |
| Each [background task](tasks.md#background-work) started with `r.Background` or `laravel.Background` | `background` |
| Each advance of a [workflow run](workflows.md#how-a-run-advances) | `workflow` and the workflow's name (`workflow orders.checkout`) |
| Each try of a [workflow step](workflows.md#steps) | `step` and the step's name (`step charge card`) |
| Each attempt of an [outgoing HTTP request](http-client.md) | The HTTP method (`GET`), or `HTTP` |
| Each [database](database.md) query | The SQL operation and table (`SELECT orders`), or the operation alone when no table applies |
| Each [database transaction](database.md#transactions) begun, committed, or rolled back | `BEGIN`, `COMMIT`, or `ROLLBACK` |
| Each [cache](cache.md) operation | The operation name (`cache.get`) |
| Each [Redis](redis.md) command, pipeline, or transaction | The command name (`GET`), or `PIPELINE` or `MULTI` |
| Each [email](mail.md#tracing-and-logging) rendered and sent | `mail.render` or `mail.send` |
| Each [text message](notifications.md#sms-notifications) sent | `sms.send` |
-->
| 스팬 | 이름 |
| --- | --- |
| [health route](routing.md#the-health-route)를 제외한 각 HTTP 요청 | 메서드와 라우트(`GET /users/{user}`), 또는 표준 메서드가 아닌 경우 `HTTP`와 라우트 |
| [long-running commands](console.md#long-running-commands)를 제외한 각 [console command](console.md) | 명령어 이름(`reports:generate`) |
| [queued job](queues.md)의 각 시도 | 잡 이름 |
| 각 [scheduled task](scheduling.md) | 작업 이름 |
| 각 [tick](tasks.md#ticks) | 틱 이름 |
| `r.Background` 또는 `laravel.Background`로 시작된 각 [background task](tasks.md#background-work) | `background` |
| [workflow run](workflows.md#how-a-run-advances)의 각 진행 | `workflow`와 워크플로 이름(`workflow orders.checkout`) |
| [workflow step](workflows.md#steps)의 각 시도 | `step`과 단계 이름(`step charge card`) |
| [outgoing HTTP request](http-client.md)의 각 시도 | HTTP 메서드(`GET`) 또는 `HTTP` |
| 각 [database](database.md) 쿼리 | SQL 연산과 테이블(`SELECT orders`), 또는 해당하는 테이블이 없으면 연산만 |
| 시작, 커밋 또는 롤백된 각 [database transaction](database.md#transactions) | `BEGIN`, `COMMIT` 또는 `ROLLBACK` |
| 각 [cache](cache.md) 연산 | 연산 이름(`cache.get`) |
| 각 [Redis](redis.md) 명령어, 파이프라인 또는 트랜잭션 | 명령어 이름(`GET`), `PIPELINE` 또는 `MULTI` |
| 렌더링하고 전송한 각 [email](mail.md#tracing-and-logging) | `mail.render` 또는 `mail.send` |
| 전송한 각 [text message](notifications.md#sms-notifications) | `sms.send` |

<!-- Laravel marks a span as failed when a request returns a `5xx` status, a command exits with an error, a job attempt, scheduled task, tick, background task, workflow run, or workflow step fails, a database query, cache operation, Redis command, email send, or SMS send fails, or an outgoing request gets a `4xx` or `5xx` response or no response at all. A cache read whose value doesn't decode as the type you asked for fails too. -->
요청이 `5xx` 상태를 반환하거나, 명령이 오류와 함께 종료되거나, 작업 시도, 예약된 작업, 틱, 백그라운드 작업, 워크플로 실행 또는 워크플로 단계가 실패하거나, 데이터베이스 쿼리, 캐시 작업, Redis 명령, 이메일 전송 또는 SMS 전송이 실패하거나, 외부로 보내는 요청이 `4xx` 또는 `5xx` 응답을 받거나 응답을 전혀 받지 못하면 Laravel은 스팬을 실패로 표시합니다. 캐시 읽기에서 값을 요청한 타입으로 디코딩할 수 없는 경우에도 실패로 처리됩니다.

<!-- When an outgoing request is retried, each attempt is a span of its own, and each one sends its own `traceparent`. For example, a request that gets a `503` and then a `200` on its retry shows as a failed `GET` span followed by a successful one, and the second records `http.request.resend_count` as `1`. -->
외부 요청을 재시도하면 각 시도가 별도의 스팬이 되며, 각각 자체 `traceparent`를 보냅니다. 예를 들어 `503`을 받은 뒤 재시도에서 `200`을 받는 요청은 실패한 `GET` 스팬 다음에 성공한 스팬으로 표시됩니다. 두 번째 스팬은 `http.request.resend_count`를 `1`로 기록합니다.

<a name="what-spans-export"></a>
<!-- ### What spans export -->
### What spans export

<!-- Traces often leave your infrastructure for a hosted tool, so Laravel keeps your users' data out of them. Spans never include bound query parameters, Redis command arguments, cached values, email addresses, subjects, and bodies, the phone numbers and text of SMS messages, or the bodies of outgoing requests' responses: -->
트레이스는 호스팅된 툴로 전송되면서 인프라 외부로 나가는 경우가 많으므로, Laravel은 트레이스에 사용자의 데이터가 포함되지 않도록 합니다. 스팬에는 바인딩된 쿼리 파라미터, Redis 명령어 인수, 캐시된 값, 이메일 주소, 제목과 본문, SMS 메시지의 전화번호와 텍스트, 아웃바운드 요청에 대한 응답의 본문이 포함되지 않습니다:

<!--
- A query's `db.query.text` is its SQL with each literal replaced by `?`, so `where email = 'taylor@laravel.com'` exports as `where email = ?`. Placeholders like `$1` stay as you wrote them.
- An outgoing request's `url.full` leaves out any user name and password, and replaces each query string value with `REDACTED`, so `?token=abc` exports as `?token=REDACTED`. Requests sent with [`httpclient.RedactURL`](http-client.md#authentication) (including Slack webhooks and interaction replies) keep only the scheme and host.
- When one of Laravel's own operations fails, the span records the failure's kind as `error.type` and a short description that holds no data, such as `database error 22P02` for a value PostgreSQL couldn't cast, `redis error WRONGTYPE`, `HTTP 404`, `timeout`, `cache decode failed`, or `Resend rejected the email with HTTP 422`. The same description replaces the error's message on a request, command, or job span whose error wraps one of these failures (for example, an error you return as `fmt.Errorf("charge: %w", err)`).
- A JSON error, which can quote the value it couldn't handle, is recorded as `JSON error`, with `error.type` set to `json`. That includes a queued job whose payload no longer decodes, a JSON response that can't encode, and any `encoding/json` error your own code wraps.
- Any other error from your own code keeps its message (like `the payment gateway timed out`), with `error.type` set to `_OTHER`, because you wrote the message.
-->
- 쿼리의 `db.query.text`은 각 리터럴을 `?`로 바꾼 SQL이므로, `where email = 'taylor@laravel.com'`는 `where email = ?`로 내보냅니다. `$1` 같은 플레이스홀더는 작성한 그대로 유지됩니다.
- 아웃바운드 요청의 `url.full`은 사용자 이름과 비밀번호를 제외하고 각 쿼리 문자열 값을 `REDACTED`로 바꾸므로, `?token=abc`은 `?token=REDACTED`로 내보냅니다. [`httpclient.RedactURL`](http-client.md#authentication)로 보낸 요청은 Slack 웹훅과 인터랙션 응답을 포함해 스킴과 호스트만 유지합니다.
- Laravel 자체 작업 중 하나가 실패하면 스팬은 실패 종류를 `error.type`로 기록하고, 데이터가 포함되지 않은 짧은 설명을 기록합니다. 예를 들어 PostgreSQL이 cast하지 못한 값에 대해서는 `database error 22P02`을, 그 외에는 `redis error WRONGTYPE`, `HTTP 404`, `timeout`, `cache decode failed` 또는 `Resend rejected the email with HTTP 422`을 기록합니다. 요청, 명령어 또는 잡 스팬의 오류가 이러한 실패 중 하나를 감싸는 경우에도 오류 메시지가 동일한 설명으로 대체됩니다. 예를 들어 `fmt.Errorf("charge: %w", err)`로 반환하는 오류가 여기에 해당합니다.
- 처리하지 못한 값을 인용할 수 있는 JSON 오류는 `JSON error`로 기록되며, `error.type`은 `json`로 설정됩니다. 여기에는 더 이상 디코딩되지 않는 페이로드를 가진 큐에 등록된 잡, 인코딩할 수 없는 JSON 응답, 자체 코드에서 감싸는 모든 `encoding/json` 오류가 포함됩니다.
- 자체 코드에서 발생한 그 밖의 오류는 직접 작성한 메시지이므로 `the payment gateway timed out` 같은 메시지를 유지하며, `error.type`은 `_OTHER`로 설정됩니다.

<!-- The full error still reaches your logs and your [error reporting](errors.md#reporting-errors), so you can see exactly what went wrong there. -->
전체 오류는 여전히 로그와 [error reporting](errors.md#reporting-errors)에 전달되므로, 그곳에서 무엇이 잘못되었는지 정확히 확인할 수 있습니다.

<!-- Laravel's own log lines export only IDs, counts, durations, statuses, names, and errors as their short descriptions to span events, and the log mail and SMS transports' previews of each message stay in your logs alone. Lines that third-party packages log through `slog` stay in your logs too, since Laravel can't tell what they quote. Lines you log yourself are exported as you write them, as are URL paths, route parameters, and cache keys, so keep secrets out of them. -->
Laravel 자체 로그 줄은 ID, 개수, 소요 시간, 상태, 이름, 그리고 짧은 설명 형태의 오류만 스팬 이벤트로 내보내며, 로그 메일 및 SMS 전송 방식에서 제공하는 각 메시지의 미리보기는 로그에만 남습니다. 타사 패키지가 `slog`를 통해 기록하는 줄도 Laravel이 어떤 내용을 인용하는지 알 수 없으므로 로그에만 남습니다. 직접 기록하는 로그 줄은 URL 경로, 라우트 매개변수, 캐시 키와 마찬가지로 작성한 그대로 내보내지므로 비밀 정보를 포함하지 마세요.

<!-- When a query returns rows (with `QueryContext`, for example), its span stays open until the rows are closed so the span covers the time spent reading them. Redis spans also record the server's address, port, and database number so you can tell which server ran a slow command. -->
쿼리가 행을 반환하면(예: `QueryContext` 사용 시), 행을 읽는 데 걸린 시간이 스팬에 포함되도록 행이 닫힐 때까지 스팬이 열린 상태로 유지됩니다. Redis 스팬은 서버의 주소, 포트 및 데이터베이스 번호도 기록하므로 어떤 서버에서 느린 명령을 실행했는지 알 수 있습니다.

<!-- When OpenTelemetry tracing is enabled, JSON log lines also include the active span's `trace_id` and `span_id` so log tools can link directly to the trace. -->
OpenTelemetry 트레이싱을 활성화하면 JSON 로그 줄에도 활성 스팬의 `trace_id`와 `span_id`가 포함되므로 로그 도구에서 트레이스로 직접 연결할 수 있습니다.

<!-- Laravel finds the current span through the `context.Context` you pass, so a query, cache operation, or outgoing request appears in a trace only when you call it with the context of a request, command, job, or [span of your own](#your-own-spans). Pass `r`, or the `ctx` your command or job receives, down to the code that does the work. A new `context.Background()` carries neither the span nor your application, so its queries appear in no trace. -->
Laravel은 전달한 `context.Context`에서 현재 스팬을 찾습니다. 따라서 쿼리, 캐시 연산, 외부 요청은 요청, 명령어, 잡 또는 [span of your own](#your-own-spans)의 컨텍스트로 호출할 때만 트레이스에 나타납니다. `r` 또는 명령어·잡이 받은 `ctx`를 실제 작업 코드까지 전달하세요. 새로운 `context.Background()`에는 스팬과 애플리케이션이 모두 없으므로 해당 쿼리는 어느 트레이스에도 나타나지 않습니다.

<a name="your-own-spans"></a>
<!-- ## Your own spans -->
## Your own spans

<!-- Laravel's built-in spans show you which query was slow, but not which part of your own code triggered it. To see your own functions in a trace, wrap them in custom spans using `tracing.Start`. Your span becomes a child of the active request or command span, and any queries or outgoing requests that you run with the context `tracing.Start` returns become children of your span. -->
Laravel의 내장 스팬은 어떤 쿼리가 느린지 보여 주지만 직접 작성한 코드의 어느 부분에서 실행했는지는 보여 주지 않습니다. 트레이스에 직접 작성한 함수를 표시하려면 `tracing.Start`로 커스텀 스팬을 만들어 감싸세요. 이 스팬은 활성 요청이나 명령어 스팬의 자식이 됩니다. `tracing.Start`가 반환한 컨텍스트로 실행하는 쿼리나 외부 요청은 해당 스팬의 자식이 됩니다.

<!-- For example, this function finds a user's most popular posts for a weekly digest email: -->
예를 들어 다음 함수는 주간 요약 이메일에 넣을 사용자의 가장 인기 있는 게시글을 찾습니다.

```go
package digest

import (
	"context"

	"go.laravel.com/model"
	"go.laravel.com/tracing"

	"app/models"
)

func PopularPosts(ctx context.Context, user models.User) ([]models.Post, error) {
	ctx, span := tracing.Start(ctx, "PopularPosts", "user.id", user.ID)
	defer span.End()

	return model.Query[models.Post]().
		WhereEq("user_id", user.ID).
		WhereGt("votes", 100).
		OrderByDesc("votes").
		Limit(5).
		Get(ctx)
}
```

<!-- A span records only the attributes you pass to `tracing.Start`. You may pass key-value pairs like `slog` (`"user.id", user.ID`), `slog.Attr` values, or OpenTelemetry `attribute.KeyValue` values. This span records the user's ID, while sensitive fields like the user's email address stay out of your traces. The returned `tracing.Span` is an alias for OpenTelemetry's `trace.Span`, so you may add attributes as the work goes on with `span.SetAttributes`, or mark the span as failed with `span.SetStatus(codes.Error, err.Error())`. -->
스팬은 `tracing.Start`에 전달한 속성만 기록합니다. `slog`(`"user.id", user.ID`) 같은 키-값 쌍, `slog.Attr` 값 또는 OpenTelemetry `attribute.KeyValue` 값을 전달할 수 있습니다. 이 스팬은 사용자의 ID를 기록하며, 사용자의 이메일 주소와 같은 민감한 필드는 트레이스에 포함되지 않습니다. 반환된 `tracing.Span`는 OpenTelemetry의 `trace.Span`에 대한 별칭이므로, 작업이 진행되는 동안 `span.SetAttributes`로 속성을 추가하거나 `span.SetStatus(codes.Error, err.Error())`로 스팬을 실패로 표시할 수 있습니다.

<!-- Any messages you [log](logging.md) with a span's context, at or above your configured log level, are attached to that span as events. Work you run with the [`task` package](tasks.md), and [background work](context.md#background-work) you start with `r.Background` or `laravel.Background`, stays inside the span that started it. -->
스팬의 컨텍스트로 [log](logging.md)하는 메시지 중 설정된 로그 레벨 이상의 메시지는 모두 해당 스팬에 이벤트로 첨부됩니다. [`task` package](tasks.md)로 실행하는 작업과 `r.Background` 또는 `laravel.Background`로 시작하는 [background work](context.md#background-work)는 이를 시작한 스팬 안에 유지됩니다.

<!-- A [long-running command](console.md#long-running-commands) has no span of its own, so Laravel doesn't trace its queries. Inside a long-running command, `tracing.Start` begins a new trace instead of a child span, so you may start one span for each pass through the work. For example, if your `feeds:watch` command refreshes your feeds every five minutes, the function it calls on each pass may start a span, and each refresh then appears as a trace of its own: -->
[long-running command](console.md#long-running-commands)는 자체 스팬이 없으므로 Laravel은 해당 쿼리를 추적하지 않습니다. 오래 실행되는 명령어 안에서 `tracing.Start`는 자식 스팬 대신 새 트레이스를 시작하므로 반복 처리마다 스팬 하나를 시작할 수 있습니다. 예를 들어 `feeds:watch` 명령어가 5분마다 피드를 갱신한다면, 각 반복에서 호출하는 함수가 스팬을 시작하여 갱신마다 별도의 트레이스로 나타나게 할 수 있습니다.

```go
func refresh(ctx context.Context) error {
	ctx, span := tracing.Start(ctx, "feeds:refresh")
	defer span.End()

	return refreshFeeds(ctx)
}
```

<!-- In this example, `refreshFeeds` stands for your application's own code that fetches each feed and stores its new posts. -->
이 예제의 `refreshFeeds`는 각 피드를 가져와 새 게시글을 저장하는 애플리케이션의 자체 코드를 나타냅니다.

<a name="traces-across-services"></a>
<!-- ## Traces across services -->
## Traces across services

<!-- When one service calls another, Laravel propagates traces automatically using W3C Trace Context headers. An incoming request carrying a `traceparent` header continues that upstream trace, and every [outgoing HTTP request](http-client.md) sends a `traceparent` header so downstream services can join your trace. -->
한 서비스가 다른 서비스를 호출할 때 Laravel은 W3C Trace Context 헤더로 트레이스를 자동 전파합니다. `traceparent` 헤더가 있는 수신 요청은 상위 트레이스를 이어받고, 모든 [outgoing HTTP request](http-client.md)는 `traceparent` 헤더를 보내 하위 서비스가 같은 트레이스에 참여할 수 있게 합니다.

<!-- If your application serves public traffic directly, clients can choose trace IDs and influence which requests Laravel samples. To ignore incoming `traceparent` and `tracestate` headers, set `IgnoreIncomingTraces` in the `Configure` callback in `bootstrap/app.go`: -->
애플리케이션이 공개 트래픽을 직접 처리하는 경우, 클라이언트가 추적 ID를 선택하고 Laravel이 샘플링할 요청에 영향을 줄 수 있습니다. 들어오는 `traceparent` 및 `tracestate` 헤더를 무시하려면 `bootstrap/app.go`의 `Configure` 콜백에서 `IgnoreIncomingTraces`를 설정합니다:

```go
Configure: func(cfg *config.Config, _ *config.Env) {
	cfg.Tracing.IgnoreIncomingTraces = true
},
```

<!-- Laravel still uses any span already in the request context. Otherwise, it starts a new trace. Outgoing requests continue that trace. -->
Laravel은 요청 컨텍스트에 이미 있는 span은 그대로 사용합니다. span이 없으면 새 추적을 시작합니다. 나가는 요청은 해당 추적을 이어갑니다.

<!-- A [queued job](queues.md) also continues the trace of the request or command that dispatched it, even when a worker on another server processes the job. Each job in a [chain](queues.md#job-chains) continues the trace of the job before it. Likewise, when the [scheduler](scheduling.md) runs a scheduled console command, Laravel links the command's span beneath the scheduled task so the entire `schedule:run` appears in a single trace. Because `schedule:work` is a long-running command with no span of its own, each task it executes starts its own trace with the task's command linked beneath it. Laravel passes the trace context through the `TRACEPARENT` and `TRACESTATE` environment variables, so external programs or shell commands that read those variables join the same trace automatically. -->
[queued job](queues.md)도 다른 서버의 워커에서 처리하더라도 이를 디스패치한 요청이나 명령어의 트레이스를 이어 갑니다. [chain](queues.md#job-chains)의 각 잡은 앞선 잡의 트레이스를 이어 갑니다. 마찬가지로 [scheduler](scheduling.md)가 예약된 콘솔 명령어를 실행하면 Laravel은 명령어 스팬을 예약 작업 아래에 연결하여 전체 `schedule:run`이 하나의 트레이스에 나타나게 합니다. `schedule:work`는 자체 스팬이 없는 장시간 실행 명령어이므로 각 작업이 자체 트레이스를 시작하고 작업의 명령어를 그 아래에 연결합니다. Laravel은 `TRACEPARENT`와 `TRACESTATE` 환경 변수로 트레이스 컨텍스트를 전달하므로, 이 변수를 읽는 외부 프로그램이나 셸 명령어도 자동으로 같은 트레이스에 참여합니다.

<a name="exporting-another-way"></a>
<!-- ## Exporting another way -->
## Exporting another way

<!-- The `OTEL_*` environment variables configure an OTLP-over-HTTP exporter. If you need a different exporter, such as one from your tracing vendor's Go module or a stdout exporter for local debugging, build your own OpenTelemetry tracer provider. First, add OpenTelemetry's SDK and the exporter to your module: -->
`OTEL_*` 환경 변수는 HTTP를 통한 OTLP 내보내기를 설정합니다. 추적 서비스 업체의 Go 모듈이나 로컬 디버깅용 표준 출력 내보내기처럼 다른 방식이 필요하다면 자체 OpenTelemetry 트레이서 프로바이더를 만드세요. 먼저 모듈에 OpenTelemetry SDK와 내보내기 패키지를 추가하세요.

```shell
go get go.opentelemetry.io/otel/sdk go.opentelemetry.io/otel/exporters/stdout/stdouttrace
```

<!-- Then set your provider as the `TracerProvider` option in `main.go`. For example, this provider prints each span to your terminal while you inspect span attributes locally: -->
그다음 `main.go`의 `TracerProvider` 옵션에 프로바이더를 설정하세요. 예를 들어 다음 프로바이더는 로컬에서 스팬 속성을 확인할 수 있도록 각 스팬을 터미널에 출력합니다.

```go
package main

import (
	"log"

	laravel "go.laravel.com"
	"go.opentelemetry.io/otel/exporters/stdout/stdouttrace"
	sdktrace "go.opentelemetry.io/otel/sdk/trace"

	"app/bootstrap"
)

func main() {
	options := bootstrap.Options()

	exporter, err := stdouttrace.New(stdouttrace.WithPrettyPrint())
	if err != nil {
		log.Fatal(err)
	}
	options.TracerProvider = sdktrace.NewTracerProvider(sdktrace.WithBatcher(exporter))

	laravel.Run(options)
}
```

<!-- When you set a provider, Laravel uses it instead of the `OTEL_*` exporter and shuts it down cleanly when your application exits. Setting the provider in `main.go` rather than `bootstrap/app.go` keeps your tests from printing spans. -->
프로바이더를 설정하면 Laravel은 `OTEL_*` 내보내기 대신 이를 사용하고 애플리케이션 종료 시 정상적으로 종료합니다. `bootstrap/app.go` 대신 `main.go`에서 프로바이더를 설정하면 테스트에서 스팬을 출력하지 않습니다.

<!-- Because `main` builds your provider before Laravel reads `.env`, OpenTelemetry's SDK reads variables such as `OTEL_SERVICE_NAME` and `OTEL_TRACES_SAMPLER` only from the process's environment, not from your `.env` file. To name your service in code instead, pass the provider a resource with `sdktrace.WithResource`. -->
Laravel이 `.env`를 읽기 전에 `main`이 프로바이더를 생성하므로 OpenTelemetry SDK는 `OTEL_SERVICE_NAME`, `OTEL_TRACES_SAMPLER` 같은 변수를 `.env` 파일이 아닌 프로세스 환경에서만 읽습니다. 코드에서 서비스 이름을 지정하려면 `sdktrace.WithResource`로 프로바이더에 리소스를 전달하세요.
