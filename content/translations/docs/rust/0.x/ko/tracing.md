<!-- # Tracing -->
# Tracing

- [Introduction](#introduction)
- [Exporting traces](#exporting-traces)
    - [Sentry](#sentry)
    - [Sampling](#sampling)
- [What's traced](#whats-traced)
- [Your own spans](#your-own-spans)
- [Traces across services](#traces-across-services)
- [Exporting another way](#exporting-another-way)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When a page or API endpoint is slow, a trace shows you exactly where the time went. Each request produces a timeline made up of timed spans for every database query, cache lookup, and outgoing HTTP request, making it easy to spot bottlenecks. Laravel exports traces using [OpenTelemetry](https://opentelemetry.io) to any tool that accepts OTLP, such as Sentry or Grafana. -->
페이지나 API 엔드포인트가 느릴 때 트레이스는 시간이 어디에 쓰였는지 정확히 보여줍니다. 각 요청은 데이터베이스 쿼리, 캐시 조회, 외부 HTTP 요청마다 소요 시간을 기록한 스팬으로 구성된 타임라인을 생성하므로 병목을 쉽게 찾을 수 있습니다. Laravel은 [OpenTelemetry](https://opentelemetry.io)를 사용해 Sentry나 Grafana 등 OTLP를 수신하는 도구로 트레이스를 내보냅니다.

<!-- You don't need to instrument your application manually to get started. Requests, console commands, queued jobs, database queries, and everything else listed in [What's traced](#whats-traced) already emit spans, so once you enable the exporter, traces begin flowing immediately. -->
시작하기 위해 애플리케이션에 직접 계측 코드를 넣을 필요는 없습니다. 요청, 콘솔 명령어, 큐 잡, 데이터베이스 쿼리와 [What's traced](#whats-traced)의 모든 항목이 이미 스팬을 생성하므로 내보내기를 활성화하면 즉시 트레이스가 전송됩니다.

<a name="exporting-traces"></a>
<!-- ## Exporting traces -->
## Exporting traces

<!-- To export traces, add Laravel's `opentelemetry` feature to `laravel-rust` in your `Cargo.toml`: -->
트레이스를 내보내려면 `Cargo.toml`의 `laravel-rust`에 Laravel의 `opentelemetry` 기능을 추가하세요.

```toml
[dependencies]
laravel-rust = { version = "0.1", features = ["database-postgres", "opentelemetry"] }
```

<!-- Then configure OpenTelemetry's standard environment variables in your `.env` file. Laravel starts exporting traces as soon as an endpoint is configured: -->
그런 다음 `.env` 파일에 OpenTelemetry 표준 환경 변수를 설정합니다. 엔드포인트를 설정하는 즉시 Laravel이 트레이스를 내보내기 시작합니다.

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
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | Request headers to include, like an API key (`x-api-key=secret`). |
| `OTEL_SERVICE_NAME` | The service name your tracing tool groups traces under. Defaults to `APP_NAME`. |
| `OTEL_RESOURCE_ATTRIBUTES` | Additional service attributes (for example, `deployment.environment.name=production`). |
| `OTEL_SDK_DISABLED` | Set to `true` to disable exporting without removing your endpoint configuration. |
-->
| 변수 | 기능 |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | 트레이스를 전송할 기본 URL입니다. Laravel은 `/v1/traces`을 덧붙입니다. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | 기본 URL에 `/v1/traces`을 추가하는 대신 트레이스를 전송할 전체 URL입니다. |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | API 키(`x-api-key=secret`) 등 포함할 요청 헤더입니다. |
| `OTEL_SERVICE_NAME` | 트레이싱 도구에서 트레이스를 그룹화할 때 사용하는 서비스 이름입니다. 기본값은 `APP_NAME`입니다. |
| `OTEL_RESOURCE_ATTRIBUTES` | 추가 서비스 속성(예: `deployment.environment.name=production`). |
| `OTEL_SDK_DISABLED` | 엔드포인트 설정을 제거하지 않고 내보내기를 비활성화하려면 `true`로 설정하세요. |

<!-- Laravel batches and exports spans in the background so incoming requests never wait on your tracing tool. If the collector is unreachable, your application keeps running and logs the error. Before a console command exits or the server shuts down, Laravel flushes any buffered spans. -->
Laravel은 백그라운드에서 스팬을 일괄 처리하고 내보내므로 수신 요청이 트레이싱 도구를 기다리는 일이 없습니다. 수집기에 연결할 수 없는 경우에도 애플리케이션은 계속 실행되며 오류를 로그에 기록합니다. 콘솔 명령이 종료되거나 서버가 종료되기 전에 Laravel은 버퍼에 저장된 모든 스팬을 내보냅니다.

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- [Sentry](https://sentry.io) accepts traces over OTLP. Find your project's OTLP traces endpoint and public key under **Client Keys (DSN)** in your project settings, then add them to `.env`: -->
[Sentry](https://sentry.io)는 OTLP로 트레이스를 수신합니다. 프로젝트 설정의 **Client Keys (DSN)** 항목에서 OTLP 트레이스 엔드포인트와 공개 키를 찾아 `.env`에 추가하세요.

```ini
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://o123456.ingest.us.sentry.io/api/7891011/integration/otlp/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS="x-sentry-auth=sentry sentry_key=your-public-key"
```

<!-- If you'd rather send traces, errors, and logs through Sentry's own SDK without enabling the `opentelemetry` feature, check out the logging guide's section on [Sentry](logging.md#sentry). -->
`opentelemetry` 기능을 활성화하지 않고 Sentry 자체 SDK를 통해 트레이스, 오류, 로그를 전송하려면 로깅 가이드의 [Sentry](logging.md#sentry) 섹션을 참고하세요.

<a name="sampling"></a>
<!-- ### Sampling -->
### Sampling

<!-- By default, Laravel exports every trace. On a busy production application, exporting 100% of traces can get expensive, so you may configure a sampler to keep a percentage of them: -->
Laravel은 기본적으로 모든 트레이스를 내보냅니다. 트래픽이 많은 운영 애플리케이션에서 100%를 내보내면 비용이 커질 수 있으므로 샘플러를 설정해 일부만 유지할 수 있습니다.

```ini
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

<!-- With these settings, Laravel keeps 10% of traces that originate in your service. When a request continues an existing trace from another service, Laravel follows that upstream sampling decision instead so traces are never split in half. -->
이 설정은 해당 서비스에서 시작한 트레이스의 10%를 유지합니다. 다른 서비스에서 시작한 트레이스를 요청이 이어받으면 상위 서비스의 샘플링 결정을 따르므로 트레이스가 중간에서 잘리지 않습니다.

<!-- `OTEL_TRACES_SAMPLER` accepts `always_on`, `always_off`, `traceidratio`, `parentbased_always_on` (the default), `parentbased_always_off`, and `parentbased_traceidratio`. -->
`OTEL_TRACES_SAMPLER`에는 `always_on`, `always_off`, `traceidratio`, `parentbased_always_on`(기본값), `parentbased_always_off`, `parentbased_traceidratio`를 사용할 수 있습니다.

<a name="whats-traced"></a>
<!-- ## What's traced -->
## What's traced

<!-- Laravel names each span and attaches attributes following OpenTelemetry's semantic conventions: -->
Laravel은 OpenTelemetry의 시맨틱 규약에 따라 각 스팬의 이름을 지정하고 속성을 추가합니다:

<!--
| Span | Name |
| --- | --- |
| Each HTTP request, except the [health route](routing.md#the-health-route) | The method and route (`GET /users/{user}`), with `HTTP` in place of non-standard methods like `PURGE` |
| Each [console command](console.md), except [long-running commands](console.md#long-running-commands) | The command's name (`reports:generate`) |
| Each attempt of a [queued job](queues.md) | The job's name |
| Each [scheduled task](scheduling.md) | The task's description |
| Each [tick](tasks.md#ticks) | The tick's name |
| Each [background task](tasks.md#managed-background-work) started with `task::background` | `background` |
| Each advance of a [workflow run](workflows.md#events) | `workflow` and the workflow's name (`workflow users.onboard`) |
| Each attempt of a [workflow step](workflows.md#steps) | `step` and the step's name (`step charge card`) |
| Each attempt of an [outgoing HTTP request](http-client.md) | The HTTP method (`GET`), or `HTTP` for a non-standard method |
| Each [database](database.md) query | The SQL operation and table (`SELECT orders`), or the operation alone when no table applies |
| Each [database transaction](database.md#transactions) begun, committed, or rolled back | `BEGIN`, `COMMIT`, or `ROLLBACK`, and `SAVEPOINT` or `RELEASE` for a nested transaction |
| Each [cache](cache.md) operation | The operation name (`cache.get`) |
| Each [Redis](redis.md) command or pipeline | The command name (`GET`) or `PIPELINE` |
| Each [email](mail.md#tracing-and-logging) rendered and sent | `mail.render` or `mail.send` |
| Each [SMS](sms.md) sent | `sms.send` |
-->
| 스팬 | 이름 |
| --- | --- |
| [health route](routing.md#the-health-route)을 제외한 각 HTTP 요청 | 메서드와 라우트(`GET /users/{user}`). `PURGE` 같은 비표준 메서드는 `HTTP`로 대체 |
| [long-running commands](console.md#long-running-commands)을 제외한 각 [console command](console.md) | 명령 이름(`reports:generate`) |
| [queued job](queues.md)의 각 시도 | 작업 이름 |
| 각 [scheduled task](scheduling.md) | 작업의 설명 |
| 각 [tick](tasks.md#ticks) | 틱의 이름 |
| `task::background`로 시작된 각 [background task](tasks.md#managed-background-work) | `background` |
| [workflow run](workflows.md#events)의 각 진행 | `workflow` 및 워크플로 이름(`workflow users.onboard`) |
| [workflow step](workflows.md#steps)의 각 시도 | `step` 및 단계 이름(`step charge card`) |
| [outgoing HTTP request](http-client.md)의 각 시도 | HTTP 메서드(`GET`), 비표준 메서드인 경우 `HTTP` |
| 각 [database](database.md) 쿼리 | SQL 작업 및 테이블(`SELECT orders`), 또는 해당하는 테이블이 없으면 작업만 |
| 시작, 커밋 또는 롤백된 각 [database transaction](database.md#transactions) | `BEGIN`, `COMMIT` 또는 `ROLLBACK`, 중첩 트랜잭션의 경우 `SAVEPOINT` 또는 `RELEASE` |
| 각 [cache](cache.md) 작업 | 작업 이름(`cache.get`) |
| 각 [Redis](redis.md) 명령 또는 파이프라인 | 명령 이름(`GET`) 또는 `PIPELINE` |
| 렌더링되어 전송된 각 [email](mail.md#tracing-and-logging) | `mail.render` 또는 `mail.send` |
| 전송된 각 [SMS](sms.md) | `sms.send` |

<!-- Laravel marks a span as failed when a request returns a `5xx` status, a command exits with an error, a job attempt, scheduled task, tick, background task, workflow run, or workflow step fails, or a database query, cache operation, Redis command, outgoing request, mail send, or SMS send fails. -->
Laravel은 요청이 `5xx` 상태를 반환하거나, 명령이 오류와 함께 종료되거나, 작업 시도, 예약된 작업, 틱, 백그라운드 작업, 워크플로 실행 또는 워크플로 단계가 실패하거나, 데이터베이스 쿼리, 캐시 작업, Redis 명령, 외부로 보내는 요청, 메일 전송 또는 SMS 전송이 실패하면 스팬을 실패로 표시합니다.

<!-- When your own code fails a span (for example, a handler returning `laravel::Error::msg("the payment gateway timed out")`), the span shows your error's message, so your tracing tool tells you why it failed. When the error came from Laravel, the span shows a short summary instead, because the error's message can quote your users' data. For example, a PostgreSQL error that quotes the value it couldn't cast shows `database error 22P02`, a rejected outgoing request shows `HTTP 404` without the response body, and a Resend rejection shows `Resend rejected the email with HTTP 422` without Resend's message, and a value Laravel couldn't decode or encode as JSON shows `JSON error` without quoting the value. The summary wins even when your code adds context to Laravel's error. Every failed span also records `error.type` (`22P02`, `404`, or `timeout`), so you can group failures in your tracing tool. Your logs and error reports still receive the full error. -->
자체 코드에서 스팬을 실패 처리하면(예: 핸들러가 `laravel::Error::msg("the payment gateway timed out")`을 반환하는 경우) 스팬에 오류 메시지가 표시되므로 트레이싱 도구에서 실패 원인을 확인할 수 있습니다. Laravel에서 발생한 오류라면 오류 메시지에 사용자의 데이터가 인용될 수 있으므로 대신 짧은 요약이 표시됩니다. 예를 들어 cast할 수 없는 값을 인용하는 PostgreSQL 오류는 `database error 22P02`로 표시되고, 거부된 발신 요청은 응답 본문 없이 `HTTP 404`로 표시되며, Resend의 거부는 Resend의 메시지 없이 `Resend rejected the email with HTTP 422`으로 표시됩니다. 또한 Laravel이 JSON으로 디코딩하거나 인코딩하지 못한 값은 해당 값을 인용하지 않고 `JSON error`로 표시됩니다. 코드에서 Laravel 오류에 컨텍스트를 추가하더라도 요약이 우선 적용됩니다. 실패한 모든 스팬에는 `error.type`(`22P02`, `404` 또는 `timeout`)도 기록되므로 트레이싱 도구에서 실패를 그룹화할 수 있습니다. 로그와 오류 보고서에는 여전히 전체 오류가 전달됩니다.

<!-- Spans never include bound query parameters, Redis command arguments, phone numbers, or email addresses, subjects, and bodies. Laravel replaces every literal in a query's SQL with `?`, so `where email = 'taylor@laravel.com'` is exported as `where email = ?`. An outgoing request's URL keeps its query string's parameter names but replaces their values with `REDACTED`. Requests sent with [`redact_url`](http-client.md#authentication) (including Slack webhooks and interaction replies) keep only the scheme and host. -->
스팬에는 바인딩된 쿼리 파라미터, Redis 명령어 인수, 전화번호, 이메일 주소, 이메일 제목 및 본문이 포함되지 않습니다. Laravel은 쿼리의 SQL에서 모든 리터럴을 `?`로 대체하므로 `where email = 'taylor@laravel.com'`은 `where email = ?`로 내보냅니다. 발신 요청 URL의 쿼리 문자열에서는 파라미터 이름을 유지하지만 값은 `REDACTED`로 대체합니다. [`redact_url`](http-client.md#authentication)로 전송한 요청은(Slack 웹훅과 인터랙션 응답 포함) 스킴과 호스트만 유지합니다.

<!-- When the HTTP client retries a request, each attempt is a span of its own, and each retry records `http.request.resend_count`. A request that gets a `503` and then succeeds shows as one failed span followed by one successful span. -->
HTTP 클라이언트가 요청을 재시도하면 각 시도가 별도의 스팬이 되며, 재시도할 때마다 `http.request.resend_count`을 기록합니다. `503`을 받은 후 성공한 요청은 실패한 스팬 하나와 그 뒤에 이어지는 성공한 스팬 하나로 표시됩니다.

<!--
> [!WARNING]
> Laravel exports a request's path (like `/reset-password/8f2c...`) and each cache key as written, and it exports the messages you log inside a span as they are. Don't put secrets in paths, cache keys, or your own log messages.
-->
> [!WARNING]
> Laravel은 요청 경로(예: `/reset-password/8f2c...`)와 각 캐시 키를 작성된 그대로 내보내며, 스팬 안에서 로그로 기록한 메시지도 그대로 내보냅니다. 경로, 캐시 키 또는 직접 작성한 로그 메시지에 비밀 정보를 넣지 마세요.

<!-- When OpenTelemetry tracing is enabled, JSON log lines also include the active span's `trace_id` and `span_id` so log tools can link directly to the trace. -->
OpenTelemetry 트레이싱이 활성화되면 JSON 로그 줄에도 활성 스팬의 `trace_id`와 `span_id`가 포함되므로 로그 도구에서 트레이스로 직접 연결할 수 있습니다.

<a name="your-own-spans"></a>
<!-- ## Your own spans -->
## Your own spans

<!-- Laravel's built-in spans show you which query was slow, but not which part of your own code triggered it. To see your own functions in a trace, wrap them in custom spans using the [`tracing`](https://docs.rs/tracing) crate, which your application already depends on. Your span becomes a child of the active request or command span, and any queries or outgoing requests inside it become children of your span. -->
Laravel 내장 스팬은 느린 쿼리를 보여주지만 직접 작성한 코드의 어느 부분이 이를 실행했는지는 보여주지 않습니다. 함수를 트레이스에 표시하려면 애플리케이션이 이미 의존하는 [`tracing`](https://docs.rs/tracing) 크레이트로 사용자 정의 스팬을 만드세요. 이 스팬은 활성 요청이나 명령어 스팬의 자식이 되고, 그 안의 쿼리와 외부 요청은 해당 스팬의 자식이 됩니다.

<!-- The `#[tracing::instrument]` attribute wraps an entire function in a span named after it. For example, this function finds a user's most popular posts for a weekly digest email: -->
`#[tracing::instrument]` 속성은 함수 전체를 함수 이름의 스팬으로 감쌉니다. 예를 들어 다음 함수는 주간 요약 이메일에 넣을 사용자의 인기 게시물을 찾습니다.

```rust
use laravel::prelude::*;

use crate::models::{Post, User};

#[tracing::instrument(skip_all, fields(user.id = user.id))]
pub async fn popular_posts(user: &User) -> laravel::Result<Vec<Post>> {
    let posts = Post::query()
        .filter(Post::user_id.eq(user.id) & Post::votes.gt(100))
        .order_by(Post::votes.desc())
        .limit(5)
        .get()
        .await?;

    Ok(posts)
}
```

<!-- By default, `#[tracing::instrument]` records every function argument as a span attribute. Passing `skip_all` keeps sensitive fields like the user's email address out of your traces, while `fields(user.id = user.id)` records only the user's ID. -->
`#[tracing::instrument]`는 기본적으로 모든 함수 인수를 스팬 속성으로 기록합니다. `skip_all`을 전달하면 이메일 주소 같은 민감한 필드가 트레이스에 포함되지 않고, `fields(user.id = user.id)`는 사용자 ID만 기록합니다.

<!-- To wrap a single future in a span instead of an entire function, import `tracing::Instrument` and call `.instrument(...)`: -->
함수 전체 대신 future 하나만 스팬으로 감싸려면 `tracing::Instrument`를 가져오고 `.instrument(...)`를 호출하세요.

```rust
use tracing::Instrument;

let posts = load_posts(&user)
    .instrument(tracing::info_span!("popular_posts", user.id = user.id))
    .await?;
```

<!-- Laravel exports spans at the `debug` level and above, so `trace_span!` stays out of exported traces. Any messages you [log](logging.md) inside a span at or above your configured log level are attached to that span as events. Laravel's own log lines are attached with only their IDs, counts, durations, and names, and a line about an error shows the error's summary, as a failed span does. The `log` mailer's and SMS sender's previews of a message stay in your local log, and so do lines that other libraries log, such as raw driver debug lines. -->
Laravel은 `debug` 레벨 이상의 스팬을 내보내므로 `trace_span!`은 내보낸 트레이스에 포함되지 않습니다. 스팬 내에서 설정된 로그 레벨 이상으로 [log](logging.md) 메시지는 모두 해당 스팬에 이벤트로 첨부됩니다. Laravel 자체 로그 라인은 ID, 개수, 지속 시간, 이름만 포함하여 첨부되며, 오류에 관한 라인은 실패한 스팬과 마찬가지로 오류 요약을 표시합니다. `log` 메일러와 SMS 발신자의 메시지 미리보기는 로컬 로그에 남으며, 드라이버의 원시 디버그 라인처럼 다른 라이브러리가 기록하는 라인도 마찬가지입니다.

<!-- A background task spawned with [`task::spawn`](tasks.md#spawned-tasks) inherits the active span automatically. A task spawned with `tokio::spawn` does not, so its queries appear in separate traces. -->
[`task::spawn`](tasks.md#spawned-tasks)으로 생성한 백그라운드 작업은 활성 스팬을 자동으로 상속합니다. `tokio::spawn`으로 생성한 작업은 상속하지 않으므로 해당 작업의 쿼리는 별도의 트레이스에 표시됩니다.

<a name="traces-across-services"></a>
<!-- ## Traces across services -->
## Traces across services

<!-- When one service calls another, Laravel propagates traces automatically using W3C Trace Context headers. An incoming request carrying a `traceparent` header continues that upstream trace, and every [outgoing HTTP request](http-client.md) sends a `traceparent` header so downstream services can join your trace. -->
한 서비스가 다른 서비스를 호출할 때 Laravel은 W3C Trace Context 헤더로 트레이스를 자동 전파합니다. `traceparent` 헤더가 있는 수신 요청은 상위 트레이스를 이어받고, 모든 [outgoing HTTP request](http-client.md)는 `traceparent` 헤더를 보내 하위 서비스가 같은 트레이스에 참여할 수 있게 합니다.

<!-- If your application serves untrusted clients directly and shouldn't adopt caller-supplied `traceparent` or `tracestate` headers (which would otherwise let clients choose trace IDs, influence `parentbased_*` sampling, or forward `tracestate` to downstream services), disable incoming trace continuation inside `with_logging` in `src/app.rs`: -->
애플리케이션이 신뢰할 수 없는 클라이언트에 직접 서비스를 제공하고 호출자가 제공한 `traceparent` 또는 `tracestate` 헤더를 받아들이지 않아야 한다면(받아들일 경우 클라이언트가 추적 ID를 선택하거나 `parentbased_*` 샘플링에 영향을 주거나 `tracestate`를 다운스트림 서비스로 전달할 수 있습니다), `src/app.rs`의 `with_logging` 안에서 수신 추적 이어가기를 비활성화합니다:

```rust
Application::configure()
    .with_logging(|logging, _| {
        logging.continue_incoming_traces(false);
    })
```

<!-- A [queued job](queues.md) also continues the trace of the request or command that dispatched it, even when a worker on another server processes the job. Likewise, when the [scheduler](scheduling.md) runs a scheduled console command, Laravel links the command's span beneath the scheduled task so the entire `schedule:run` appears in a single trace. Because Laravel passes the trace context through the `TRACEPARENT` and `TRACESTATE` environment variables, external programs run via `exec` or `shell` that read those variables join the same trace automatically. -->
[queued job](queues.md)도 다른 서버의 워커가 처리하더라도 해당 잡을 전달한 요청이나 명령어의 트레이스를 이어받습니다. 마찬가지로 [scheduler](scheduling.md)가 예약된 콘솔 명령어를 실행하면 Laravel은 명령어 스팬을 예약 태스크 아래에 연결해 `schedule:run` 전체를 하나의 트레이스로 표시합니다. Laravel은 `TRACEPARENT`와 `TRACESTATE` 환경 변수로 트레이스 문맥을 전달하므로 `exec`나 `shell`로 실행한 외부 프로그램이 이 변수를 읽으면 자동으로 같은 트레이스에 참여합니다.

<a name="exporting-another-way"></a>
<!-- ## Exporting another way -->
## Exporting another way

<!-- The `OTEL_*` environment variables configure an OTLP-over-HTTP exporter. If you need a different exporter, such as one from a vendor crate or a stdout exporter for local debugging, build your own OpenTelemetry tracer provider. First, add the OpenTelemetry crates to `Cargo.toml` using the same version Laravel uses so your provider's type matches what `tracer_provider` expects: -->
`OTEL_*` 환경 변수는 HTTP 기반 OTLP 내보내기를 설정합니다. 공급업체 크레이트의 내보내기나 로컬 디버깅용 stdout 내보내기 등 다른 방식이 필요하면 직접 OpenTelemetry 트레이서 프로바이더를 구성하세요. 먼저 프로바이더 타입이 `tracer_provider`에서 기대하는 타입과 일치하도록 Laravel과 같은 버전의 OpenTelemetry 크레이트를 `Cargo.toml`에 추가합니다.

```toml
opentelemetry_sdk = "0.33"
opentelemetry-stdout = "0.33"
```

<!-- Then register the provider with `tracer_provider` inside `with_logging` in `src/app.rs`. For example, this provider prints each span to your terminal while you inspect span attributes locally: -->
그런 다음 `src/app.rs`의 `with_logging` 안에서 `tracer_provider`로 프로바이더를 등록합니다. 예를 들어 다음 프로바이더는 로컬에서 스팬 속성을 검사할 때 각 스팬을 터미널에 출력합니다.

```rust
use laravel::prelude::*;
use opentelemetry_sdk::trace::SdkTracerProvider;

Application::configure()
    .with_logging(|logging, _| {
        let provider = SdkTracerProvider::builder()
            .with_batch_exporter(opentelemetry_stdout::SpanExporter::default())
            .build();

        logging.tracer_provider(provider);
    })
```

<!-- When a custom provider is registered, Laravel uses it instead of the `OTEL_*` exporter and shuts it down cleanly when your application exits. Because Laravel installs the provider before the Tokio runtime starts, exporters that require an active Tokio runtime during initialization (like OTLP over gRPC) will panic. -->
사용자 정의 프로바이더가 등록되면 Laravel은 `OTEL_*` 익스포터 대신 해당 프로바이더를 사용하고, 애플리케이션이 종료될 때 이를 정상적으로 종료합니다. Laravel은 Tokio 런타임이 시작되기 전에 프로바이더를 설치하므로, 초기화 중에 활성 Tokio 런타임이 필요한 익스포터(예: gRPC를 통한 OTLP)는 패닉을 일으킵니다.
