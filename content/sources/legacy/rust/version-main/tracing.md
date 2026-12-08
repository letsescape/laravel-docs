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
## Introduction

When a page is slow, a trace shows you where the time went. A trace is a timeline of one request. Each query, cache read, and outgoing request is a timed span inside the request's span, so you can see which one took the longest. Laravel exports traces with [OpenTelemetry](https://opentelemetry.io) to any tool that accepts OTLP, such as Sentry, Honeycomb, Grafana Tempo, or Jaeger.

You don't add any code to get these spans. Requests, console commands, queued jobs, queries, and the rest of the work in [What's traced](#whats-traced) are already spans, so you may turn on the exporter and start reading traces.

<a name="exporting-traces"></a>
## Exporting traces

To export traces, enable Laravel's `opentelemetry` feature in your `Cargo.toml`:

```toml
laravel-rust = { path = "../rust-framework", features = ["opentelemetry"] }
```

Then set OpenTelemetry's standard environment variables in your `.env`. Laravel starts exporting once you set an endpoint:

```ini
OTEL_SERVICE_NAME=storefront
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
```

To try tracing on your own machine, you may run [Jaeger](https://www.jaegertracing.io) in Docker. It accepts traces at the endpoint above, and shows them at `http://localhost:16686`:

```shell
docker run --rm -p 4318:4318 -p 16686:16686 jaegertracing/jaeger
```

These are the variables most applications set:

| Variable | What it does |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | The base URL to send traces to. Laravel adds `/v1/traces`. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | The full URL to send traces to, instead of the base URL. |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | Headers to send, such as an API key: `x-api-key=secret`. |
| `OTEL_SERVICE_NAME` | The name your tracing tool groups your traces under. Your `APP_NAME` by default. |
| `OTEL_RESOURCE_ATTRIBUTES` | More attributes for your service, such as `deployment.environment.name=production`. |
| `OTEL_SDK_DISABLED` | Set to `true` to stop exporting without removing the endpoint. |

Laravel exports spans in batches in the background, so a request never waits for your tracing tool. If the tool is unreachable, your application keeps running and logs the error. Before a console command exits or the server stops, Laravel exports the spans that are still waiting.

<a name="sentry"></a>
### Sentry

[Sentry](https://sentry.io) accepts traces over OTLP. You'll find your project's OTLP traces endpoint and public key under **Client Keys (DSN)** in the project's settings. Set them in your `.env`:

```ini
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://o123456.ingest.us.sentry.io/api/7891011/integration/otlp/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS="x-sentry-auth=sentry sentry_key=your-public-key"
```

To send errors to Sentry too, add Sentry's `tracing` layer, as [Logging](logging.md#sentry) shows.

<a name="sampling"></a>
### Sampling

By default, Laravel exports every trace. A busy application can produce more traces than you want to pay to store, so you may keep a share of them with a sampler:

```ini
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

With these settings, Laravel keeps one in ten of the traces that start in your service. A request that continues another service's trace follows that service's decision instead, so a trace is either kept whole or dropped whole.

<a name="whats-traced"></a>
## What's traced

Laravel names each span the way tracing tools expect, and gives it the attributes from OpenTelemetry's semantic conventions:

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

Laravel marks a span as failed when its request responds with a `5xx` status, its command exits with an error, or its job attempt fails. Spans never include the values bound to a query, the arguments of a Redis command, or an email's addresses and body.

<a name="your-own-spans"></a>
## Your own spans

The framework's spans tell you which query was slow, but not which part of your own code ran it. To see that, wrap your code in a span of its own with the [`tracing`](https://docs.rs/tracing) crate, which the skeleton already depends on. Your span becomes a child of the current request's or command's span, and the queries and outgoing requests inside it become its children.

The `#[tracing::instrument]` attribute runs a whole function in a span named after it. This function, from an application's weekly email, finds a user's most popular posts:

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

By default, the attribute records each argument in the span. `skip_all` leaves the user, and their email address, out of your traces, and `fields` records only their ID.

To run a single future in a span instead of a whole function, call `instrument` on it from the `tracing::Instrument` trait, as in `.instrument(tracing::info_span!("popular_posts"))`.

Laravel exports spans at the `debug` level and above, so a `trace_span!` stays out of your traces. Messages you [log](logging.md) inside a span, at or above your log level, become the span's events.

A task you start with [`task::spawn`](tasks.md) stays in the span that started it. A task you start with `tokio::spawn` doesn't, so its queries show up in traces of their own.

<a name="traces-across-services"></a>
## Traces across services

When one of your services calls another, you'll want a single trace that follows the request through both. Laravel uses W3C Trace Context headers for this. A request that arrives with a `traceparent` header continues the trace the header names, and each [outgoing request](http-client.md) sends the header, so the services you call can continue your trace.

A [queued job](queues.md) continues the trace of the request or command that dispatched it, even when a worker on another server runs the job.

<a name="exporting-another-way"></a>
## Exporting another way

The `OTEL_*` variables configure an exporter that sends traces over HTTP. To export spans another way, such as with an exporter from your tracing vendor's crate, build your own OpenTelemetry tracer provider. First, add the OpenTelemetry crates to your `Cargo.toml`. Use the same version as Laravel, or your provider's type won't match the one Laravel takes:

```toml
opentelemetry_sdk = "0.33"
opentelemetry-stdout = "0.33"
```

Then pass the provider to `tracer_provider` in `with_logging`, in `src/app.rs`. This provider prints each span to your terminal, which helps while you debug a span's attributes:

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

Laravel then uses your provider instead of the exporter that the `OTEL_*` variables configure, and shuts it down when your application exits. Laravel installs the provider before the Tokio runtime starts, so an exporter that needs a runtime, such as OTLP over gRPC, panics.
