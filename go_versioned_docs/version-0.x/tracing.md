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

<!-- When a page or API endpoint is slow, a trace shows you exactly where the time went. Each request produces a timeline made up of timed spans for every database query, cache operation, and outgoing HTTP request, so you can see which step took the longest. Laravel exports traces using [OpenTelemetry](https://opentelemetry.io) to any tool that accepts OTLP, such as Sentry or Grafana. -->
페이지나 API 엔드포인트가 느릴 때 트레이스는 어디에 시간이 걸렸는지 정확히 보여 줍니다. 각 요청은 데이터베이스 쿼리, 캐시 연산, 외부 HTTP 요청마다 측정한 스팬으로 구성된 타임라인을 생성하므로 가장 오래 걸린 단계를 알 수 있습니다. Laravel은 [OpenTelemetry](https://opentelemetry.io)를 통해 Sentry나 Grafana처럼 OTLP를 지원하는 도구로 트레이스를 내보냅니다.

<!-- You don't need to instrument your application by hand to get started. Requests, console commands, queued jobs, database queries, and everything else listed in [What's traced](#whats-traced) already record spans, so once you set an exporter's endpoint, your traces begin arriving in your tracing tool. -->
시작하기 위해 애플리케이션에 계측 코드를 직접 넣을 필요는 없습니다. 요청, 콘솔 명령어, 큐에 넣은 잡, 데이터베이스 쿼리 등 [What's traced](#whats-traced)에 나열된 항목은 이미 스팬을 기록합니다. 따라서 내보내기 엔드포인트를 설정하면 추적 도구에 트레이스가 도착하기 시작합니다.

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
대부분의 애플리케이션에서 설정하는 환경 변수는 다음과 같습니다.

| 변수 | 역할 |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | 트레이스를 전송할 기본 URL입니다. Laravel이 `/v1/traces`를 붙입니다. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | 기본 URL에 `/v1/traces`를 붙이는 대신 사용하는 전체 트레이스 전송 URL입니다. |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | `x-api-key=secret` 같은 API 키 등 포함할 요청 헤더입니다. |
| `OTEL_SERVICE_NAME` | 트레이싱 도구에서 트레이스를 묶는 서비스 이름입니다. 기본값은 `APP_NAME`입니다. |
| `OTEL_RESOURCE_ATTRIBUTES` | `deployment.environment.name=production` 같은 추가 서비스 속성입니다. |
| `OTEL_SDK_DISABLED` | 엔드포인트 설정을 삭제하지 않고 내보내기를 끄려면 `true`로 설정합니다. |

<!-- Laravel batches and exports spans in the background, so incoming requests never wait on your tracing tool. If the tool is unreachable, your application keeps running and logs a warning. Before a console command exits or the server shuts down, Laravel exports any spans that are still waiting. Until you configure an endpoint, Laravel doesn't record spans at all, so tracing costs your application nothing. -->
Laravel은 백그라운드에서 스팬을 묶어 내보내므로 수신 요청이 추적 도구를 기다리지 않습니다. 도구에 연결할 수 없어도 애플리케이션은 계속 실행되며 경고를 기록합니다. 콘솔 명령어가 종료되거나 서버가 중지되기 전에 Laravel은 대기 중인 스팬을 모두 내보냅니다. 엔드포인트를 설정하기 전에는 스팬을 전혀 기록하지 않으므로 추적으로 인한 비용이 없습니다.

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- [Sentry](https://sentry.io) accepts traces over OTLP. Find your project's OTLP traces endpoint and public key under **Client Keys (DSN)** in your project settings, then add them to your `.env` file: -->
[Sentry](https://sentry.io)는 OTLP로 트레이스를 받습니다. 프로젝트 설정의 **Client Keys (DSN)**에서 프로젝트의 OTLP 트레이스 엔드포인트와 공개 키를 찾아 `.env` 파일에 추가하세요.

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
Laravel은 OpenTelemetry의 의미 규약에 따라 각 스팬에 이름과 속성을 지정합니다.

| 스팬 | 이름 |
| --- | --- |
| [health route](routing.md#the-health-route)를 제외한 각 HTTP 요청 | `GET /users/{user}` 같은 메서드와 라우트. 표준 외의 메서드라면 `HTTP`와 라우트 |
| [long-running commands](console.md#long-running-commands)를 제외한 각 [console command](console.md) | `reports:generate` 같은 명령어 이름 |
| [queued job](queues.md)의 각 시도 | 잡 이름 |
| 각 [scheduled task](scheduling.md) | 작업 이름 |
| 각 [tick](tasks.md#ticks) | 틱 이름 |
| `r.Background` 또는 `laravel.Background`로 시작한 각 [background task](tasks.md#background-work) | `background` |
| [workflow run](workflows.md#how-a-run-advances)의 각 진행 | `workflow orders.checkout`처럼 `workflow`와 워크플로 이름 |
| [workflow step](workflows.md#steps)의 각 시도 | `step charge card`처럼 `step`과 단계 이름 |
| [outgoing HTTP request](http-client.md)의 각 시도 | `GET` 같은 HTTP 메서드 또는 `HTTP` |
| 각 [database](database.md) 쿼리 | `SELECT orders` 같은 SQL 연산과 테이블. 해당 테이블이 없으면 연산만 사용 |
| 각 [database transaction](database.md#transactions)의 시작, 커밋 또는 롤백 | `BEGIN`, `COMMIT` 또는 `ROLLBACK` |
| 각 [cache](cache.md) 연산 | `cache.get` 같은 연산 이름 |
| 각 [Redis](redis.md) 명령어, 파이프라인 또는 트랜잭션 | `GET` 같은 명령어 이름 또는 `PIPELINE`, `MULTI` |
| 각 [email](mail.md#tracing-and-logging)의 렌더링과 전송 | `mail.render` 또는 `mail.send` |
| 각 [text message](sms.md) 전송 | `sms.send` |

<!-- Laravel marks a span as failed when a request returns a `5xx` status, a command exits with an error, a job attempt, scheduled task, tick, background task, workflow run, or workflow step fails, a database query, cache operation, Redis command, email send, or SMS send fails, or an outgoing request gets a `4xx` or `5xx` response or no response at all. A cache read whose value doesn't decode as the type you asked for fails too. -->
Laravel은 요청이 `5xx` 상태를 반환하거나 명령어가 오류로 종료되면 스팬을 실패로 표시합니다. 잡 시도, 예약 작업, 틱, 백그라운드 작업, 워크플로 실행 또는 단계가 실패한 경우도 같습니다. 데이터베이스 쿼리, 캐시 연산, Redis 명령어, 이메일 또는 SMS 전송이 실패하거나, 외부 요청이 `4xx` 또는 `5xx` 응답을 받거나 응답을 전혀 받지 못한 경우에도 실패로 표시합니다. 캐시에서 읽은 값을 요청한 타입으로 디코딩할 수 없는 경우도 실패입니다.

<!-- When an outgoing request is retried, each attempt is a span of its own, and each one sends its own `traceparent`. For example, a request that gets a `503` and then a `200` on its retry shows as a failed `GET` span followed by a successful one, and the second records `http.request.resend_count` as `1`. -->
외부 요청을 재시도하면 각 시도가 별도의 스팬이 되며, 각각 자체 `traceparent`를 보냅니다. 예를 들어 `503`을 받은 뒤 재시도에서 `200`을 받는 요청은 실패한 `GET` 스팬 다음에 성공한 스팬으로 표시됩니다. 두 번째 스팬은 `http.request.resend_count`를 `1`로 기록합니다.

<a name="what-spans-export"></a>
<!-- ### What spans export -->
### What spans export

<!-- Traces often leave your infrastructure for a hosted tool, so Laravel keeps your users' data out of them. Spans never include bound query parameters, Redis command arguments, cached values, email addresses, subjects, and bodies, the phone numbers and text of SMS messages, or the bodies of outgoing requests' responses: -->
트레이스는 호스팅된 도구로 전송되어 인프라 밖으로 나가는 경우가 많으므로 Laravel은 사용자 데이터를 제외합니다. 스팬에는 바인딩된 쿼리 파라미터, Redis 명령어 인수, 캐시 값, 이메일 주소·제목·본문, SMS 전화번호·텍스트, 외부 요청의 응답 본문이 포함되지 않습니다.

<!--
- A query's `db.query.text` is its SQL with each literal replaced by `?`, so `where email = 'taylor@laravel.com'` exports as `where email = ?`. Placeholders such as `$1` stay as you wrote them.
- An outgoing request's `url.full` leaves out any user name and password, and replaces each query string value with `REDACTED`, so `?token=abc` exports as `?token=REDACTED`.
- When one of Laravel's own operations fails, the span records the failure's kind as `error.type` and a short description that holds no data, such as `database error 22P02` for a value PostgreSQL couldn't cast, `redis error WRONGTYPE`, `HTTP 404`, `timeout`, `cache decode failed`, or `Resend rejected the email with HTTP 422`. The same description replaces the error's message on a request, command, or job span whose error wraps one of these failures, such as an error you return as `fmt.Errorf("charge: %w", err)`.
- A JSON error, which can quote the value it couldn't handle, is recorded as `JSON error`, with `error.type` set to `json`. That includes a queued job whose payload no longer decodes, a JSON response that can't encode, and any `encoding/json` error your own code wraps.
- Any other error from your own code keeps its message, such as `the payment gateway timed out`, with `error.type` set to `_OTHER`, because you wrote the message.
-->
- 쿼리의 `db.query.text`는 각 리터럴을 `?`로 바꾼 SQL입니다. 따라서 `where email = 'taylor@laravel.com'`은 `where email = ?`로 내보냅니다. `$1` 같은 플레이스홀더는 작성한 그대로 유지합니다.
- 외부 요청의 `url.full`에서는 사용자 이름과 비밀번호를 제외하고, 각 쿼리 문자열 값을 `REDACTED`로 바꿉니다. 따라서 `?token=abc`는 `?token=REDACTED`로 내보냅니다.
- Laravel의 자체 연산이 실패하면 스팬은 실패 종류를 `error.type`으로 기록하고 데이터가 없는 짧은 설명을 남깁니다. 예를 들어 PostgreSQL이 값을 형 변환하지 못하면 `database error 22P02`를 기록합니다. 다른 예로는 `redis error WRONGTYPE`, `HTTP 404`, `timeout`, `cache decode failed`, `Resend rejected the email with HTTP 422`가 있습니다. `fmt.Errorf("charge: %w", err)`로 반환한 오류처럼 요청, 명령어, 잡의 오류가 이 실패를 감싸고 있으면 해당 스팬의 오류 메시지도 같은 설명으로 대체합니다.
- 처리할 수 없었던 값을 인용할 수 있는 JSON 오류는 `JSON error`로 기록하고 `error.type`을 `json`으로 설정합니다. 더 이상 페이로드를 디코딩할 수 없는 큐 잡, 인코딩할 수 없는 JSON 응답, 직접 작성한 코드가 감싼 모든 `encoding/json` 오류가 여기에 포함됩니다.
- 직접 작성한 코드의 다른 오류는 직접 작성한 메시지이므로 `the payment gateway timed out` 같은 메시지를 유지하며, `error.type`은 `_OTHER`로 설정합니다.

<!-- The full error still reaches your logs and your [error reporting](errors.md#reporting-errors), so you can see exactly what went wrong there. -->
전체 오류는 로그와 [error reporting](errors.md#reporting-errors)에 그대로 전달되므로 그곳에서 무엇이 잘못되었는지 정확히 확인할 수 있습니다.

<!-- Laravel's own log lines export only IDs, counts, durations, statuses, names, and errors as their short descriptions to span events, and the log mail and SMS transports' previews of each message stay in your logs alone. Lines that third-party packages log through `slog` stay in your logs too, since Laravel can't tell what they quote. Lines you log yourself are exported as you write them, as are URL paths, route parameters, and cache keys, so keep secrets out of them. -->
Laravel 자체 로그는 ID, 개수, 기간, 상태, 이름, 짧은 설명 형태의 오류만 스팬 이벤트로 내보냅니다. 로그 메일 및 SMS 전송 방식이 제공하는 메시지 미리보기는 로그에만 남습니다. 서드파티 패키지가 `slog`로 기록한 줄도 무엇을 인용하는지 Laravel이 알 수 없으므로 로그에만 남습니다. 직접 기록한 줄은 작성한 그대로 내보내며, URL 경로, 라우트 파라미터, 캐시 키도 그대로 전송합니다. 따라서 여기에 비밀 정보를 넣지 마세요.

<!-- When a query returns rows (such as with `QueryContext`), its span stays open until the rows are closed so the span covers the time spent reading them. Redis spans also record the server's address, port, and database number so you can tell which server ran a slow command. -->
`QueryContext` 등으로 쿼리가 행을 반환하면, 행을 닫을 때까지 스팬을 열어 두어 읽기에 걸린 시간도 포함합니다. Redis 스팬은 서버 주소, 포트, 데이터베이스 번호도 기록하므로 느린 명령어를 어느 서버에서 실행했는지 알 수 있습니다.

<!-- When OpenTelemetry tracing is enabled, JSON log lines also include the active span's `trace_id` and `span_id` so log tools can link directly to the trace. -->
OpenTelemetry 트레이싱을 활성화하면 JSON 로그에도 활성 스팬의 `trace_id`와 `span_id`가 포함되므로 로그 도구에서 트레이스로 직접 연결할 수 있습니다.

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

<!-- A span records only the attributes you pass to `tracing.Start`. You may pass key-value pairs as in `slog` (`"user.id", user.ID`), `slog.Attr` values, or OpenTelemetry `attribute.KeyValue` values. This span records the user's ID, while sensitive fields like the user's email address stay out of your traces. The returned `tracing.Span` is an alias for OpenTelemetry's `trace.Span`, so you may add attributes as the work goes on with `span.SetAttributes`, or mark the span as failed with `span.SetStatus(codes.Error, err.Error())`. -->
스팬은 `tracing.Start`에 전달한 속성만 기록합니다. `slog`처럼 키-값 쌍(`"user.id", user.ID`), `slog.Attr` 값 또는 OpenTelemetry의 `attribute.KeyValue` 값을 전달할 수 있습니다. 이 스팬은 사용자 ID를 기록하지만 이메일 주소 같은 민감한 필드는 트레이스에서 제외합니다. 반환되는 `tracing.Span`은 OpenTelemetry의 `trace.Span` 별칭이므로, 작업 중 `span.SetAttributes`로 속성을 추가하거나 `span.SetStatus(codes.Error, err.Error())`로 실패를 표시할 수 있습니다.

<!-- Any messages you [log](logging.md) with a span's context, at or above your configured log level, are attached to that span as events. Work you run with the [`task` package](tasks.md), and [background work](context.md#background-work) you start with `r.Background` or `laravel.Background`, stays inside the span that started it. -->
스팬의 컨텍스트로 설정한 로그 레벨 이상에서 [log](logging.md)를 남긴 메시지는 해당 스팬에 이벤트로 연결됩니다. [`task` package](tasks.md)로 실행하는 작업과 `r.Background` 또는 `laravel.Background`로 시작하는 [background work](context.md#background-work)는 이를 시작한 스팬 안에 유지됩니다.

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
