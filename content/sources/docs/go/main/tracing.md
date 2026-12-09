# Tracing

- [Introduction](#introduction)
- [Exporting traces](#exporting-traces)
    - [Sentry](#sentry)
    - [Sampling](#sampling)
- [What's traced](#whats-traced)
- [Your own spans](#your-own-spans)
    - [Spans in long-running commands](#spans-in-long-running-commands)
- [Traces across services](#traces-across-services)
- [Exporting another way](#exporting-another-way)

<a name="introduction"></a>
## Introduction

When a page or API endpoint is slow, a trace shows you where the time went. A trace is a timeline of one request. Each database query, cache read, and outgoing request is a timed span inside the request's span, so you can see which step took the longest. Laravel exports traces with [OpenTelemetry](https://opentelemetry.io) to any tool that accepts OTLP, such as Sentry, Honeycomb, Grafana Tempo, or Jaeger.

You don't need to add any code to get started. Laravel already records spans for requests, console commands, queued jobs, queries, and the rest of the work listed in [What's traced](#whats-traced). Once you set an exporter's endpoint, your traces appear in your tracing tool.

<a name="exporting-traces"></a>
## Exporting traces

To export traces, set OpenTelemetry's standard environment variables in your `.env` file. Laravel starts exporting as soon as you set an endpoint:

```ini
OTEL_SERVICE_NAME=storefront
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
```

To try tracing on your own machine, you may run [Jaeger](https://www.jaegertracing.io) in Docker. Jaeger accepts traces at the endpoint above and shows them at `http://localhost:16686`:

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

Laravel exports spans in batches in the background, so a request never waits for your tracing tool. If the tool is unreachable, your application keeps running and logs a warning. Before a console command exits or the server stops, Laravel exports the spans that are still waiting. Until you set an endpoint, Laravel doesn't record spans at all, so tracing adds no cost to your application.

<a name="sentry"></a>
### Sentry

[Sentry](https://sentry.io) accepts traces over OTLP. You'll find your project's OTLP traces endpoint and public key under **Client Keys (DSN)** in the project's settings. Add the endpoint and key to your `.env` file:

```ini
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://o123456.ingest.us.sentry.io/api/7891011/integration/otlp/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS="x-sentry-auth=sentry sentry_key=your-public-key"
```

To send your application's errors to Sentry as well, check out the logging guide's section on [Sentry](logging.md#sentry).

<a name="sampling"></a>
### Sampling

By default, Laravel exports every trace. A busy production application can produce more traces than you want to pay to store, so you may configure a sampler that keeps a share of them:

```ini
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

With these settings, Laravel keeps one in ten of the traces that start in your service. When a request continues a trace from another service, Laravel follows that service's decision instead, so each trace is either kept whole or dropped whole.

<a name="whats-traced"></a>
## What's traced

Laravel records a span for each kind of work in the table below. It names each span the way tracing tools expect, and gives each span the attributes from OpenTelemetry's semantic conventions:

| Span | Name |
| --- | --- |
| Each request | The method and route, such as `GET /users/{user}` |
| Each [console command](console.md), except [long-running commands](console.md#long-running-commands) | The command's name, such as `reports:generate` |
| Each attempt of a [queued job](queues.md) | The job's name |
| Each [workflow](workflows.md) advance and step | `workflow NAME` and `step NAME` |
| Each [outgoing request](http-client.md) | The method, such as `GET` |
| Each [database](database.md) query | The statement, such as `SELECT` |
| Each [cache](cache.md) operation | The operation, such as `cache.get` |
| Each [email](mail.md) render and send | `mail.render` and `mail.send` |
| Each [SMS](sms.md) send | `sms.send` |

Laravel marks a span as failed when its request responds with a `5xx` status, its command or job attempt fails, its query fails, or its outgoing request gets a `4xx` or `5xx` response or none. Spans never include a query's bound parameters or the data you store in the cache.

Laravel finds the current span through the `context.Context` you pass. A query, cache operation, or outgoing request appears in a trace only when you call it with the context of a request, command, job, or [span of your own](#your-own-spans). So pass `r`, or the `ctx` your command or job receives, down to the code that does the work. A new `context.Background()` carries neither the span nor your application.

<a name="your-own-spans"></a>
## Your own spans

Laravel's spans tell you which query was slow, but not which part of your own code ran it. To see your own functions in a trace, start a span of your own with `tracing.Start`. Your span becomes a child of the current request's or command's span. The queries and outgoing requests that you run with the context `tracing.Start` returns become children of your span.

For example, this function finds a user's most popular posts for a weekly digest email:

```go
package digest

import (
	"context"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/tracing"
	"go.opentelemetry.io/otel/attribute"

	"app/models"
)

func PopularPosts(ctx context.Context, user models.User) ([]models.Post, error) {
	ctx, span := tracing.Start(ctx, "PopularPosts", attribute.Int64("user.id", user.ID))
	defer span.End()

	return model.Query[models.Post]().
		Where("user_id", "=", user.ID).
		Where("votes", ">", 100).
		OrderByDesc("votes").
		Limit(5).
		Get(ctx)
}
```

A span records only the attributes you give it. This span records the user's ID, so their email address stays out of your traces. The span is OpenTelemetry's own `trace.Span`, so you may add attributes as you go with `span.SetAttributes`, or mark the span as failed with `span.SetStatus(codes.Error, err.Error())`.

When you [log](logging.md) a message with a span's context, at or above your log level, Laravel attaches the message to the span as an event. [Background work](context.md#background-work) that you start with `r.Background` or `laravel.Background` stays in the span that started it.

<a name="spans-in-long-running-commands"></a>
### Spans in long-running commands

A [long-running command](console.md#long-running-commands) has no span of its own, so Laravel doesn't trace its queries. Inside a long-running command, `tracing.Start` begins a new trace instead of a child span. Start one span for each pass through the work, and each pass becomes a trace of its own. For example, this `WatchFeeds` command refreshes your feeds every five minutes, and each refresh appears as its own trace:

```go
package commands

import (
	"context"
	"time"

	"github.com/laravel/go-framework/console"
	"github.com/laravel/go-framework/tracing"
)

func (*WatchFeeds) LongRunning() bool { return true }

func (*WatchFeeds) Run(ctx context.Context, c *console.Console) error {
	ticker := time.NewTicker(5 * time.Minute)
	defer ticker.Stop()

	for {
		if err := refresh(ctx); err != nil {
			return err
		}

		select {
		case <-ctx.Done():
			return nil
		case <-ticker.C:
		}
	}
}

func refresh(ctx context.Context) error {
	ctx, span := tracing.Start(ctx, "feeds:refresh")
	defer span.End()

	return refreshFeeds(ctx)
}
```

In this example, `refreshFeeds` stands for your application's own code that fetches each feed and stores its new posts.

<a name="traces-across-services"></a>
## Traces across services

When one of your services calls another, you'll want a single trace that follows the request through both services. Laravel connects them with W3C Trace Context headers. A request that arrives with a `traceparent` header continues the trace that the header names. Each [outgoing request](http-client.md) sends the header too, so the services you call can continue your trace.

A [queued job](queues.md) continues the trace of the request or command that dispatched it, even when a worker on another server runs the job. Each job in a [chain](queues.md#job-chains) continues the trace of the job before it.

<a name="exporting-another-way"></a>
## Exporting another way

The `OTEL_*` variables configure an exporter that sends traces over HTTP. If you need a different exporter, such as one from your tracing vendor's Go module, build your own OpenTelemetry tracer provider. First, add OpenTelemetry's SDK and the exporter to your module:

```shell
go get go.opentelemetry.io/otel/sdk go.opentelemetry.io/otel/exporters/stdout/stdouttrace
```

Then set your provider as the `TracerProvider` option in `main.go`. For example, this provider prints each span to your terminal while you check a span's attributes on your own machine:

```go
package main

import (
	"log"

	laravel "github.com/laravel/go-framework"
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

Laravel then uses your provider instead of the exporter that the `OTEL_*` variables configure, and shuts your provider down when your application exits. Setting the provider in `main.go` rather than `bootstrap/app.go` keeps your tests from printing spans.

Because `main` builds your provider before Laravel reads `.env`, OpenTelemetry's SDK reads variables such as `OTEL_SERVICE_NAME` and `OTEL_TRACES_SAMPLER` only from the process's environment, not from your `.env` file. To name your service in code instead, pass the provider a resource with `sdktrace.WithResource`.
