<!-- # Tracing -->
# Tracing

<!--
- [Introduction](#introduction)
- [Exporting traces](#exporting-traces)
    - [Sentry](#sentry)
    - [Sampling](#sampling)
- [What's traced](#whats-traced)
- [Your own spans](#your-own-spans)
- [Traces across services](#traces-across-services)
- [Exporting another way](#exporting-another-way)

<a name="introduction"></a>
-->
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

<!-- When a page is slow, a trace shows you where the time went. A trace is a timeline of one request. Each query, cache read, and outgoing request is a timed span inside the request's span, so you can see which one took the longest. Laravel exports traces with [OpenTelemetry](https://opentelemetry.io) to any tool that accepts OTLP, such as Sentry, Honeycomb, Grafana Tempo, or Jaeger. -->
페이지가 느릴 때 트레이스는 어디에서 시간이 소요되었는지 보여줍니다. 트레이스는 하나의 요청에 대한 타임라인입니다. 각 쿼리, 캐시 읽기, 외부로 보내는 요청은 해당 요청의 스팬 안에서 소요 시간이 측정되는 스팬이므로, 어떤 작업이 가장 오래 걸렸는지 확인할 수 있습니다. Laravel은 [OpenTelemetry](https://opentelemetry.io)를 사용하여 Sentry, Honeycomb, Grafana Tempo, Jaeger 등 OTLP를 지원하는 모든 도구로 트레이스를 내보냅니다.

<!-- You don't add any code to get these spans. Requests, console commands, queued jobs, queries, and the rest of the work in [What's traced](#whats-traced) are already spans, so you may turn on the exporter and start reading traces. -->
이러한 스팬을 얻기 위해 코드를 추가할 필요는 없습니다. 요청, 콘솔 명령, 대기열에 추가된 작업, 쿼리, 그리고 [What's traced](#whats-traced)에 나오는 나머지 작업은 이미 스팬으로 구성되어 있으므로, 익스포터를 켜고 트레이스를 확인하기 시작하면 됩니다.

<a name="exporting-traces"></a>
<!-- ## Exporting traces -->
## Exporting traces

<!-- To export traces, enable Laravel's `opentelemetry` feature in your `Cargo.toml`: -->
트레이스를 내보내려면 `Cargo.toml`에서 Laravel의 `opentelemetry` 기능을 활성화하세요:

```toml
laravel-rust = { path = "../rust-framework", features = ["opentelemetry"] }
```

<!-- Then set OpenTelemetry's standard environment variables in your `.env`. Laravel starts exporting once you set an endpoint: -->
그런 다음 `.env`에 OpenTelemetry의 표준 환경 변수를 설정하세요. 엔드포인트를 설정하면 Laravel이 내보내기를 시작합니다:

```ini
OTEL_SERVICE_NAME=storefront
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
```

<!-- To try tracing on your own machine, you may run [Jaeger](https://www.jaegertracing.io) in Docker. It accepts traces at the endpoint above, and shows them at `http://localhost:16686`: -->
로컬 컴퓨터에서 트레이싱을 사용해 보려면 Docker에서 [Jaeger](https://www.jaegertracing.io)를 실행할 수 있습니다. 위의 엔드포인트에서 트레이스를 수신하고 `http://localhost:16686`에서 표시합니다:

```shell
docker run --rm -p 4318:4318 -p 16686:16686 jaegertracing/jaeger
```

<!-- These are the variables most applications set: -->
대부분의 애플리케이션에서 설정하는 변수는 다음과 같습니다:

<!--
| Variable | What it does |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | The base URL to send traces to. Laravel adds `/v1/traces`. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | The full URL to send traces to, instead of the base URL. |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | Headers to send, such as an API key: `x-api-key=secret`. |
| `OTEL_SERVICE_NAME` | The name your tracing tool groups your traces under. Your `APP_NAME` by default. |
| `OTEL_RESOURCE_ATTRIBUTES` | More attributes for your service, such as `deployment.environment.name=production`. |
| `OTEL_SDK_DISABLED` | Set to `true` to stop exporting without removing the endpoint. |
-->
| 변수 | 기능 |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | 트레이스를 전송할 기본 URL입니다. Laravel이 `/v1/traces`을 추가합니다. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | 기본 URL 대신 트레이스를 전송할 전체 URL입니다. |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | API 키 등 전송할 헤더: `x-api-key=secret`. |
| `OTEL_SERVICE_NAME` | 트레이싱 도구에서 트레이스를 그룹화할 때 사용하는 이름입니다. 기본값은 `APP_NAME`입니다. |
| `OTEL_RESOURCE_ATTRIBUTES` | `deployment.environment.name=production` 등의 서비스 추가 속성입니다. |
| `OTEL_SDK_DISABLED` | 엔드포인트를 제거하지 않고 내보내기를 중지하려면 `true`로 설정하세요. |

<!-- Laravel exports spans in batches in the background, so a request never waits for your tracing tool. If the tool is unreachable, your application keeps running and logs the error. Before a console command exits or the server stops, Laravel exports the spans that are still waiting. -->
Laravel은 백그라운드에서 스팬을 배치로 내보내므로 요청이 트레이싱 도구를 기다리는 일은 없습니다. 도구에 연결할 수 없으면 애플리케이션은 계속 실행되며 오류를 로그에 기록합니다. 콘솔 명령이 종료되거나 서버가 중지되기 전에 Laravel은 아직 대기 중인 스팬을 내보냅니다.

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- [Sentry](https://sentry.io) accepts traces over OTLP. You'll find your project's OTLP traces endpoint and public key under **Client Keys (DSN)** in the project's settings. Set them in your `.env`: -->
[Sentry](https://sentry.io)은 OTLP를 통해 트레이스를 수신합니다. 프로젝트 설정의 **Client Keys (DSN)** 항목에서 프로젝트의 OTLP 트레이스 엔드포인트와 공개 키를 확인할 수 있습니다. 이를 `.env`에 설정하세요:

```ini
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://o123456.ingest.us.sentry.io/api/7891011/integration/otlp/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS="x-sentry-auth=sentry sentry_key=your-public-key"
```

<!-- To send errors to Sentry too, add Sentry's `tracing` layer, as [Logging](logging.md#sentry) shows. -->
오류도 Sentry로 보내려면 [Logging](logging.md#sentry)에 나온 대로 Sentry의 `tracing` 레이어를 추가하세요.

<a name="sampling"></a>
<!-- ### Sampling -->
### Sampling

<!-- By default, Laravel exports every trace. A busy application can produce more traces than you want to pay to store, so you may keep a share of them with a sampler: -->
기본적으로 Laravel은 모든 트레이스를 내보냅니다. 트래픽이 많은 애플리케이션은 저장 비용을 지불하려는 양보다 더 많은 트레이스를 생성할 수 있으므로, 샘플러를 사용해 일부만 보관할 수 있습니다:

```ini
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

<!-- With these settings, Laravel keeps one in ten of the traces that start in your service. A request that continues another service's trace follows that service's decision instead, so a trace is either kept whole or dropped whole. -->
이 설정을 사용하면 Laravel은 서비스에서 시작되는 트레이스 10개 중 1개를 보관합니다. 다른 서비스의 트레이스를 이어가는 요청은 해당 서비스의 결정을 따르므로, 트레이스는 전체가 보관되거나 전체가 삭제됩니다.

<a name="whats-traced"></a>
<!-- ## What's traced -->
## What's traced

<!-- Laravel names each span the way tracing tools expect, and gives it the attributes from OpenTelemetry's semantic conventions: -->
Laravel은 트레이싱 도구가 기대하는 방식으로 각 스팬의 이름을 지정하고, OpenTelemetry의 시맨틱 규약에 따른 속성을 부여합니다:

<!--
| Span | Name |
| --- | --- |
| Each request | The method and route, such as `GET /users/{user}` |
| Each [console command](console.md), except [long-running commands](console.md#long-running-commands) | The command's name, such as `reports:generate` |
| Each attempt of a [queued job](queues.md) | The job's name |
| Each [scheduled task](scheduling.md) | The task's description |
| Each [outgoing request](http-client.md) | The method, such as `GET` |
| Each [database](database.md) query | The statement, such as `SELECT` |
| Each [cache](cache.md) operation | The operation, such as `cache.get` |
| Each [Redis](redis.md) command | The command, such as `GET` |
| Each [email](mail.md#tracing-and-logging) rendered and sent | `mail.render` or `mail.send` |
-->
| 스팬 | 이름 |
| --- | --- |
| 각 요청 | `GET /users/{user}`와 같은 메서드 및 라우트 |
| [long-running commands](console.md#long-running-commands)을 제외한 각 [console command](console.md) | `reports:generate`와 같은 명령어 이름 |
| [queued job](queues.md)의 각 시도 | 작업 이름 |
| 각 [scheduled task](scheduling.md) | 작업 설명 |
| 각 [outgoing request](http-client.md) | `GET` 등의 메서드 |
| 각 [database](database.md) 쿼리 | `SELECT` 등의 구문 |
| 각 [cache](cache.md) 작업 | `cache.get`과 같은 작업 |
| 각 [Redis](redis.md) 명령 | `GET` 등의 명령 |
| 렌더링되어 전송되는 각 [email](mail.md#tracing-and-logging) | `mail.render` 또는 `mail.send` |

<!-- Laravel marks a span as failed when its request responds with a `5xx` status, its command exits with an error, or its job attempt fails. Spans never include the values bound to a query, the arguments of a Redis command, or an email's addresses and body. -->
Laravel은 요청이 `5xx` 상태로 응답하거나, 명령이 오류로 종료되거나, 작업 시도가 실패하면 해당 스팬을 실패로 표시합니다. 스팬에는 쿼리에 바인딩된 값, Redis 명령의 인수, 이메일의 주소와 본문이 절대 포함되지 않습니다.

<a name="your-own-spans"></a>
<!-- ## Your own spans -->
## Your own spans

<!-- The framework's spans tell you which query was slow, but not which part of your own code ran it. To see that, wrap your code in a span of its own with the [`tracing`](https://docs.rs/tracing) crate, which the skeleton already depends on. Your span becomes a child of the current request's or command's span, and the queries and outgoing requests inside it become its children. -->
프레임워크의 스팬은 어떤 쿼리가 느렸는지는 알려 주지만, 여러분의 코드 중 어느 부분에서 해당 쿼리를 실행했는지는 알려 주지 않습니다. 이를 확인하려면 스켈레톤이 이미 의존하는 [`tracing`](https://docs.rs/tracing) 크레이트를 사용해 코드를 별도의 스팬으로 감싸세요. 이 스팬은 현재 요청 또는 명령의 스팬에 속한 자식이 되며, 그 안의 쿼리와 외부로 보내는 요청은 이 스팬의 자식이 됩니다.

<!-- The `#[tracing::instrument]` attribute runs a whole function in a span named after it. This function, from an application's weekly email, finds a user's most popular posts: -->
`#[tracing::instrument]` 속성은 함수 이름을 딴 스팬 안에서 함수 전체를 실행합니다. 애플리케이션의 주간 이메일에 사용되는 이 함수는 사용자의 가장 인기 있는 게시물을 찾습니다:

```rust
use laravel::prelude::*;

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

<!-- By default, the attribute records each argument in the span. `skip_all` leaves the user, and their email address, out of your traces, and `fields` records only their ID. -->
기본적으로 이 속성은 각 인수를 스팬에 기록합니다. `skip_all`은 사용자와 사용자의 이메일 주소를 트레이스에서 제외하고, `fields`는 사용자의 ID만 기록합니다.

<!-- To run a single future in a span instead of a whole function, call `instrument` on it from the `tracing::Instrument` trait, as in `.instrument(tracing::info_span!("popular_posts"))`. -->
함수 전체 대신 단일 퓨처를 스팬 안에서 실행하려면 `.instrument(tracing::info_span!("popular_posts"))`처럼 해당 퓨처에서 `tracing::Instrument` 트레이트의 `instrument`을 호출하세요.

<!-- Laravel exports spans at the `debug` level and above, so a `trace_span!` stays out of your traces. Messages you [log](logging.md) inside a span, at or above your log level, become the span's events. -->
Laravel은 `debug` 수준 이상의 스팬을 내보내므로 `trace_span!`은 트레이스에서 제외됩니다. 스팬 안에서 설정된 로그 수준 이상으로 [log](logging.md)하는 메시지는 해당 스팬의 이벤트가 됩니다.

<!-- A task you start with [`task::spawn`](tasks.md) stays in the span that started it. A task you start with `tokio::spawn` doesn't, so its queries show up in traces of their own. -->
[`task::spawn`](tasks.md)으로 시작한 태스크는 해당 태스크를 시작한 스팬 안에 유지됩니다. `tokio::spawn`으로 시작한 태스크는 그렇지 않으므로, 해당 태스크의 쿼리는 별도의 트레이스에 나타납니다.

<a name="traces-across-services"></a>
<!-- ## Traces across services -->
## Traces across services

<!-- When one of your services calls another, you'll want a single trace that follows the request through both. Laravel uses W3C Trace Context headers for this. A request that arrives with a `traceparent` header continues the trace the header names, and each [outgoing request](http-client.md) sends the header, so the services you call can continue your trace. -->
서비스 하나가 다른 서비스를 호출할 때는 두 서비스를 모두 거치는 요청을 따라가는 단일 트레이스가 필요할 것입니다. Laravel은 이를 위해 W3C Trace Context 헤더를 사용합니다. `traceparent` 헤더와 함께 들어온 요청은 해당 헤더가 지정하는 트레이스를 이어가며, 각 [outgoing request](http-client.md)는 이 헤더를 전송하므로 호출된 서비스도 트레이스를 이어갈 수 있습니다.

<!-- A [queued job](queues.md) continues the trace of the request or command that dispatched it, even when a worker on another server runs the job. -->
[queued job](queues.md)은 다른 서버의 워커가 작업을 실행하더라도 자신을 디스패치한 요청이나 명령의 트레이스를 이어갑니다.

<a name="exporting-another-way"></a>
<!-- ## Exporting another way -->
## Exporting another way

<!-- The `OTEL_*` variables configure an exporter that sends traces over HTTP. To export spans another way, such as with an exporter from your tracing vendor's crate, build your own OpenTelemetry tracer provider. First, add the OpenTelemetry crates to your `Cargo.toml`. Use the same version as Laravel, or your provider's type won't match the one Laravel takes: -->
`OTEL_*` 변수는 HTTP로 트레이스를 전송하는 익스포터를 구성합니다. 트레이싱 공급업체의 크레이트에서 제공하는 익스포터를 사용하는 등 다른 방식으로 스팬을 내보내려면 자체 OpenTelemetry 트레이서 프로바이더를 만드세요. 먼저 `Cargo.toml`에 OpenTelemetry 크레이트를 추가하세요. Laravel과 동일한 버전을 사용하세요. 그렇지 않으면 프로바이더의 타입이 Laravel에서 받는 타입과 일치하지 않습니다:

```toml
opentelemetry_sdk = "0.33"
opentelemetry-stdout = "0.33"
```

<!-- Then pass the provider to `tracer_provider` in `with_logging`, in `src/app.rs`. This provider prints each span to your terminal, which helps while you debug a span's attributes: -->
그런 다음 `src/app.rs`의 `with_logging`에서 `tracer_provider`에 프로바이더를 전달하세요. 이 프로바이더는 각 스팬을 터미널에 출력하므로 스팬의 속성을 디버깅할 때 도움이 됩니다:

```rust
use opentelemetry_sdk::trace::SdkTracerProvider;

Application::configure()
    .with_logging(|logging, _| {
        let provider = SdkTracerProvider::builder()
            .with_batch_exporter(opentelemetry_stdout::SpanExporter::default())
            .build();

        logging.tracer_provider(provider);
    })
```

<!-- Laravel then uses your provider instead of the exporter that the `OTEL_*` variables configure, and shuts it down when your application exits. Laravel installs the provider before the Tokio runtime starts, so an exporter that needs a runtime, such as OTLP over gRPC, panics. -->
그러면 Laravel은 `OTEL_*` 변수가 구성하는 익스포터 대신 사용자가 제공한 프로바이더를 사용하고, 애플리케이션이 종료될 때 이 프로바이더도 종료합니다. Laravel은 Tokio 런타임이 시작되기 전에 프로바이더를 설치하므로, gRPC를 통한 OTLP처럼 런타임이 필요한 익스포터는 패닉을 일으킵니다.
