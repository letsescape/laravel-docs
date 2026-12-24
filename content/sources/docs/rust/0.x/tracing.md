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

When a page or API endpoint is slow, a trace shows you exactly where the time went. Each request produces a timeline made up of timed spans for every database query, cache lookup, and outgoing HTTP request, making it easy to spot bottlenecks. Laravel exports traces using [OpenTelemetry](https://opentelemetry.io) to any tool that accepts OTLP, such as Sentry or Grafana.

You don't need to instrument your application manually to get started. Requests, console commands, queued jobs, database queries, and everything else listed in [What's traced](#whats-traced) already emit spans, so once you enable the exporter, traces begin flowing immediately.

<a name="exporting-traces"></a>
## Exporting traces

To export traces, add Laravel's `opentelemetry` feature to `laravel-rust` in your `Cargo.toml`:

```toml
[dependencies]
laravel-rust = { version = "0.1", features = ["database-postgres", "opentelemetry"] }
```

Then configure OpenTelemetry's standard environment variables in your `.env` file. Laravel starts exporting traces as soon as an endpoint is configured:

```ini
OTEL_SERVICE_NAME=storefront
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
```

To try tracing locally, you may run [Jaeger](https://www.jaegertracing.io) in Docker. It accepts traces at the endpoint above and serves its UI at `http://localhost:16686`:

```shell
docker run --rm -p 4318:4318 -p 16686:16686 jaegertracing/jaeger
```

These are the environment variables most applications configure:

| Variable | What it does |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | The base URL to send traces to. Laravel appends `/v1/traces`. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | The full URL to send traces to, instead of appending `/v1/traces` to the base URL. |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | Request headers to include, like an API key (`x-api-key=secret`). |
| `OTEL_SERVICE_NAME` | The service name your tracing tool groups traces under. Defaults to `APP_NAME`. |
| `OTEL_RESOURCE_ATTRIBUTES` | Additional service attributes (for example, `deployment.environment.name=production`). |
| `OTEL_SDK_DISABLED` | Set to `true` to disable exporting without removing your endpoint configuration. |

Laravel batches and exports spans in the background so incoming requests never wait on your tracing tool. If the collector is unreachable, your application keeps running and logs the error. Before a console command exits or the server shuts down, Laravel flushes any buffered spans.

<a name="sentry"></a>
### Sentry

[Sentry](https://sentry.io) accepts traces over OTLP. Find your project's OTLP traces endpoint and public key under **Client Keys (DSN)** in your project settings, then add them to `.env`:

```ini
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://o123456.ingest.us.sentry.io/api/7891011/integration/otlp/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS="x-sentry-auth=sentry sentry_key=your-public-key"
```

If you'd rather send traces, errors, and logs through Sentry's own SDK without enabling the `opentelemetry` feature, check out the logging guide's section on [Sentry](logging.md#sentry).

<a name="sampling"></a>
### Sampling

By default, Laravel exports every trace. On a busy production application, exporting 100% of traces can get expensive, so you may configure a sampler to keep a percentage of them:

```ini
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

With these settings, Laravel keeps 10% of traces that originate in your service. When a request continues an existing trace from another service, Laravel follows that upstream sampling decision instead so traces are never split in half.

`OTEL_TRACES_SAMPLER` accepts `always_on`, `always_off`, `traceidratio`, `parentbased_always_on` (the default), `parentbased_always_off`, and `parentbased_traceidratio`.

<a name="whats-traced"></a>
## What's traced

Laravel names each span and attaches attributes following OpenTelemetry's semantic conventions:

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

Laravel marks a span as failed when a request returns a `5xx` status, a command exits with an error, a job attempt, scheduled task, tick, background task, workflow run, or workflow step fails, or a database query, cache operation, Redis command, outgoing request, mail send, or SMS send fails.

When your own code fails a span (for example, a handler returning `laravel::Error::msg("the payment gateway timed out")`), the span shows your error's message, so your tracing tool tells you why it failed. When the error came from Laravel, the span shows a short summary instead, because the error's message can quote your users' data. For example, a PostgreSQL error that quotes the value it couldn't cast shows `database error 22P02`, a rejected outgoing request shows `HTTP 404` without the response body, and a Resend rejection shows `Resend rejected the email with HTTP 422` without Resend's message, and a value Laravel couldn't decode or encode as JSON shows `JSON error` without quoting the value. The summary wins even when your code adds context to Laravel's error. Every failed span also records `error.type` (`22P02`, `404`, or `timeout`), so you can group failures in your tracing tool. Your logs and error reports still receive the full error.

Spans never include bound query parameters, Redis command arguments, phone numbers, or email addresses, subjects, and bodies. Laravel replaces every literal in a query's SQL with `?`, so `where email = 'taylor@laravel.com'` is exported as `where email = ?`. An outgoing request's URL keeps its query string's parameter names but replaces their values with `REDACTED`. Requests sent with [`redact_url`](http-client.md#authentication) (including Slack webhooks and interaction replies) keep only the scheme and host.

When the HTTP client retries a request, each attempt is a span of its own, and each retry records `http.request.resend_count`. A request that gets a `503` and then succeeds shows as one failed span followed by one successful span.

> [!WARNING]
> Laravel exports a request's path (like `/reset-password/8f2c...`) and each cache key as written, and it exports the messages you log inside a span as they are. Don't put secrets in paths, cache keys, or your own log messages.

When OpenTelemetry tracing is enabled, JSON log lines also include the active span's `trace_id` and `span_id` so log tools can link directly to the trace.

<a name="your-own-spans"></a>
## Your own spans

Laravel's built-in spans show you which query was slow, but not which part of your own code triggered it. To see your own functions in a trace, wrap them in custom spans using the [`tracing`](https://docs.rs/tracing) crate, which your application already depends on. Your span becomes a child of the active request or command span, and any queries or outgoing requests inside it become children of your span.

The `#[tracing::instrument]` attribute wraps an entire function in a span named after it. For example, this function finds a user's most popular posts for a weekly digest email:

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

By default, `#[tracing::instrument]` records every function argument as a span attribute. Passing `skip_all` keeps sensitive fields like the user's email address out of your traces, while `fields(user.id = user.id)` records only the user's ID.

To wrap a single future in a span instead of an entire function, import `tracing::Instrument` and call `.instrument(...)`:

```rust
use tracing::Instrument;

let posts = load_posts(&user)
    .instrument(tracing::info_span!("popular_posts", user.id = user.id))
    .await?;
```

Laravel exports spans at the `debug` level and above, so `trace_span!` stays out of exported traces. Any messages you [log](logging.md) inside a span at or above your configured log level are attached to that span as events. Laravel's own log lines are attached with only their IDs, counts, durations, and names, and a line about an error shows the error's summary, as a failed span does. The `log` mailer's and SMS sender's previews of a message stay in your local log, and so do lines that other libraries log, such as raw driver debug lines.

A background task spawned with [`task::spawn`](tasks.md#spawned-tasks) inherits the active span automatically. A task spawned with `tokio::spawn` does not, so its queries appear in separate traces.

<a name="traces-across-services"></a>
## Traces across services

When one service calls another, Laravel propagates traces automatically using W3C Trace Context headers. An incoming request carrying a `traceparent` header continues that upstream trace, and every [outgoing HTTP request](http-client.md) sends a `traceparent` header so downstream services can join your trace.

If your application serves untrusted clients directly and shouldn't adopt caller-supplied `traceparent` or `tracestate` headers (which would otherwise let clients choose trace IDs, influence `parentbased_*` sampling, or forward `tracestate` to downstream services), disable incoming trace continuation inside `with_logging` in `src/app.rs`:

```rust
Application::configure()
    .with_logging(|logging, _| {
        logging.continue_incoming_traces(false);
    })
```

A [queued job](queues.md) also continues the trace of the request or command that dispatched it, even when a worker on another server processes the job. Likewise, when the [scheduler](scheduling.md) runs a scheduled console command, Laravel links the command's span beneath the scheduled task so the entire `schedule:run` appears in a single trace. Because Laravel passes the trace context through the `TRACEPARENT` and `TRACESTATE` environment variables, external programs run via `exec` or `shell` that read those variables join the same trace automatically.

<a name="exporting-another-way"></a>
## Exporting another way

The `OTEL_*` environment variables configure an OTLP-over-HTTP exporter. If you need a different exporter, such as one from a vendor crate or a stdout exporter for local debugging, build your own OpenTelemetry tracer provider. First, add the OpenTelemetry crates to `Cargo.toml` using the same version Laravel uses so your provider's type matches what `tracer_provider` expects:

```toml
opentelemetry_sdk = "0.33"
opentelemetry-stdout = "0.33"
```

Then register the provider with `tracer_provider` inside `with_logging` in `src/app.rs`. For example, this provider prints each span to your terminal while you inspect span attributes locally:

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

When a custom provider is registered, Laravel uses it instead of the `OTEL_*` exporter and shuts it down cleanly when your application exits. Because Laravel installs the provider before the Tokio runtime starts, exporters that require an active Tokio runtime during initialization (like OTLP over gRPC) will panic.
