# Logging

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
## Introduction

When something goes wrong in production, your logs are how you find out what happened. Laravel logs with `log/slog`, Go's structured logger, so you write log messages with the standard library and every Go package that logs with `slog` writes to the same place.

Laravel writes your logs to standard error, to a file for each day, or to both. Standard error is where your terminal shows them in development and where a host such as Laravel Cloud collects them in production. Laravel writes one line for each request and one for each error. It tags every line with the request, command, job, or scheduled task that wrote it, so you can follow one request through logs that many requests write at once.

<a name="configuration"></a>
## Configuration

You configure logging with environment variables in your `.env` file. A new application's `.env` writes `info` messages and above to your terminal, and keeps only warnings and errors in its daily log files:

```ini
LOG_CHANNEL=stderr,daily
LOG_LEVEL=info
LOG_DAILY_LEVEL=warning
```

Laravel reads these variables when it sets up logging:

| Variable | What it sets | Default |
| --- | --- | --- |
| `LOG_LEVEL` | The lowest [level](#log-levels) that is written | `info` |
| `LOG_FORMAT` | The [format](#formats): `text` or `json` | `text` |
| `LOG_CHANNEL` | The [channels](#channels) to write to, such as `stderr,daily` | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | A [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_FORMAT`, `LOG_STDERR_FORMAT`, `LOG_STDOUT_FORMAT` | A [channel's own format](#channel-levels-and-formats) | `LOG_FORMAT` |
| `LOG_DAILY_DAYS` | How many days of files the `daily` channel keeps, or `0` to keep them all | `14` |

<a name="log-levels"></a>
### Log levels

`LOG_LEVEL` sets the lowest level that Laravel writes, so `info` writes `info`, `warning`, and `error` messages and drops `debug` messages. Choose each message's level by what the message tells you:

| Level | Use it for |
| --- | --- |
| `debug` | Detail that helps while you develop, and that production doesn't need. Laravel also [logs each query](database.md#logging-queries) at this level. |
| `info` | Things that happened as they should, such as a request or a placed order. This is the default. |
| `warning` | Something unexpected that the application handled. |
| `error` | A failure that someone should look at. |

<a name="formats"></a>
### Formats

`LOG_FORMAT` is `text` or `json`. The `text` format, which is the default, writes each message as `key=value` pairs that you can read at a glance in your terminal:

```text
time=2026-11-10T03:53:15.478Z level=INFO msg="GET /api/version 200" status=200 duration_ms=0.309 request_id=ab42b08da41e7b2ddd21a1bf552b06d7
```

The `json` format writes each message as one JSON object. A log service parses each object into fields you can search, so use `json` in production when a service collects your logs:

```json
{"time":"2026-11-10T03:53:15.478Z","level":"INFO","msg":"GET /api/version 200","status":200,"duration_ms":0.309,"request_id":"ab42b08da41e7b2ddd21a1bf552b06d7"}
```

<a name="channels"></a>
### Channels

Channels decide where Laravel writes your logs:

| Channel | Destination |
| --- | --- |
| `stderr` | Standard error, where process managers and containers collect logs. The default. |
| `stdout` | Standard output. |
| `daily` | A file for each day in `storage/logs`, such as `laravel-2026-11-12.log`. |

To write to more than one channel at once, separate the channel names with commas, as a new application's `LOG_CHANNEL=stderr,daily` does. Each channel receives every message at or above its level.

The `daily` channel keeps `LOG_DAILY_DAYS` days of files and deletes older ones. On a host that collects standard error, such as [Laravel Cloud](https://laravel.com/cloud), you may leave `daily` out, because the host already keeps your logs.

<a name="channel-levels-and-formats"></a>
### Channel levels and formats

By default, `LOG_LEVEL` and `LOG_FORMAT` apply to every channel. To give one channel a different level or format, put the channel's name in the variable, as in `LOG_DAILY_LEVEL` or `LOG_DAILY_FORMAT`. For example, this `.env` shows `debug` messages in your terminal, while the daily files keep only errors, written as JSON:

```ini
LOG_CHANNEL=stderr,daily
LOG_LEVEL=debug
LOG_DAILY_LEVEL=error
LOG_DAILY_FORMAT=json
```

If you'd rather configure the channels in code, the variables fill [`cfg.Log`](configuration.md#the-built-in-settings), where each channel is a `config.LogChannel`.

<a name="writing-log-messages"></a>
## Writing log messages

You write log messages with the functions in `log/slog`. In a handler, use the functions that take a context, and pass the request `r` as the context, so each message carries the request's ID. For example, this handler logs each order a customer places:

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

There is a function for each level: `slog.DebugContext`, `slog.InfoContext`, `slog.WarnContext`, and `slog.ErrorContext`.

Code that your handlers call logs with the same functions, passing the `ctx` it receives. To learn more about passing the context down to that code, check out the [context guide](context.md).

<a name="structured-fields"></a>
### Structured fields

When a message refers to a specific record, such as an order, put the record's details in fields rather than in the message's text. A message whose text never changes is one you can search for and count, and the fields let you filter those messages, such as by one customer's email address. Compare these two lines in the handler above:

```go
// Every order makes a different message, so the messages can't be grouped.
slog.InfoContext(r, fmt.Sprintf("Order %d placed for %s.", order.ID, order.Email))

// One message, with the details in fields.
slog.InfoContext(r, "Order placed.", "order", order.ID, "email", order.Email)
```

Each field is a key followed by its value. To nest several fields that belong together under one key, such as a customer's ID and email address, use `slog.Group`:

```go
slog.InfoContext(r, "Order placed.",
	"order", order.ID,
	slog.Group("customer", "id", order.UserID, "email", order.Email),
)
```

Don't log secrets or personal data that you wouldn't store, such as passwords, tokens, and card numbers. Logs are often kept longer, and copied to more services, than the data they describe.

<a name="adding-context"></a>
### Adding context

When several messages in one function describe the same order, you may make a logger with `slog.With` that adds the order's fields to each message, then log through that logger:

```go
logger := slog.With("order", order.ID, "customer", order.UserID)

logger.InfoContext(ctx, "Payment authorized.")
logger.InfoContext(ctx, "Receipt sent.")
```

Sometimes every message a request writes should say who the request was for, such as the tenant in a multi-tenant application. A logger made with `slog.With` only reaches the code you hand that logger to. Instead, add the value to the request's context with `log.With` from Laravel's `log` package. A [middleware](middleware.md) is a good place to do this:

```go
return next(r.WithContext(log.With(r, "tenant", tenant)))
```

Every message logged with that context carries the value, including messages from the code the request calls, the error the request reports, and the [queued jobs](queues.md) the request dispatches. In each line, the `tenant` field comes after the message's own fields:

```text
level=INFO msg="Order placed." order=1042 request_id=ab42b08da41e7b2ddd21a1bf552b06d7 tenant=acme
```

To learn more about adding values to the context, check out the context guide's section on [values for log lines and jobs](context.md#values-for-log-lines-and-jobs).

The [request log](#the-request-log) line is the exception. Laravel writes that line with the context the request started with, so the line carries the request's ID but not a `tenant` or any other value that a middleware adds. To keep a value out of your logs but still pass it to queued jobs, add it with [`log.WithHidden`](context.md#hidden-values).

<a name="request-ids"></a>
## Request IDs

Laravel gives each request an ID and adds it, as `request_id`, to every message logged with that request's context. Searching your logs for one ID finds everything the request did, in order:

```text
level=INFO msg="Order placed." order=1042 request_id=ab42b08da41e7b2ddd21a1bf552b06d7
level=ERROR msg="sending the receipt for order 1042: connection refused" method=POST path=/orders request_id=ab42b08da41e7b2ddd21a1bf552b06d7
level=INFO msg="POST /orders 500" status=500 duration_ms=48.2 request_id=ab42b08da41e7b2ddd21a1bf552b06d7
```

A message logged without the request's context, such as with `slog.Info`, has no ID. To keep the ID, use the functions whose names end in `Context`.

When a request arrives with an `X-Request-Id` header, as it does behind most load balancers, Laravel keeps that ID, so one ID follows the request through every service that handles it. Otherwise, Laravel makes a new ID. In both cases, the response carries the ID in its `X-Request-Id` header. When a customer reports a problem, ask them for that header's value and search your logs for it.

To read the ID yourself, such as to show it on a support page, call `r.ID()` in a handler, or `web.RequestID(ctx)` in code that has only a context.

<a name="command-context"></a>
### Commands, jobs, and scheduled tasks

Laravel tags work outside a request too. Every line logged with a [command's](console.md) context names the command, and every line a [queued job](queues.md) logs names the job and its ID:

```text
level=INFO msg="Generating the monthly report." command=reports:generate
level=ERROR msg="the invoice couldn't be sent" attempt=3 job=app/jobs.SendInvoice job_id=019a7c41-6f0e-7b2a-9d1e-3c5b8f2a4e60 tenant=acme
```

When a command finishes, Laravel logs a `debug` line with the command's exit code and how long it took in milliseconds, such as `msg="command finished" exit_code=0 duration_ms=812.4 command=reports:generate`. When a command fails, Laravel reports its error at the `error` level, as it reports a request's.

Lines from a [scheduled task](scheduling.md) carry the task's name as `task`, and lines from a [tick](scheduling.md#ticks) carry `tick`. [Long-running commands](console.md#long-running-commands), such as `serve`, `queue:work`, and `schedule:work`, don't add their own name, so each line names only the request, job, or task that wrote it.

<a name="errors-and-panics"></a>
## Errors and panics

You don't need to log an error that a handler passes to `web.Fail`, because Laravel [reports](errors.md#reporting-errors) each server error for you. The error's log line, at the `error` level, holds the error's message and the request's method and path. Laravel reports a panic too, and the panic's log line has a `stack` field that shows where the panic happened. A status that you chose with `web.Abort`, such as a `403`, isn't a fault, so Laravel doesn't log it.

When you handle an error and carry on, report the error instead of logging it yourself. Call [`r.Report`](errors.md#reporting-and-carrying-on) in a handler, or `laravel.Report(ctx, err)` in other code. Both functions log the error and pass it to your error tracker.

Log an error or return it, and not both. An error that is logged at every level it passes through appears in your logs several times, and each copy looks like a separate failure.

<a name="the-request-log"></a>
## The request log

Laravel writes one `info` line when each request finishes. The line holds the method, the path, the status, and how long the response took in milliseconds:

```text
level=INFO msg="GET /users/7 200" status=200 duration_ms=1.482 request_id=3f9c2a6e5b1d4c7f8a0e9d2b6c4f1a3e
```

While you develop, with `APP_ENV=local` and the `text` format, Laravel shortens the request lines on standard error and standard output to the method, path, status, and duration. The daily files keep every field:

```text
GET     /users/7  200  1.5ms
```

If you'd like to hide the request lines, raise `LOG_LEVEL` to `warning`. You'll still see every reported error. Requests to the [health route](routing.md#the-health-route) are logged at the `debug` level, so a load balancer that checks every few seconds doesn't fill your logs.

<a name="sending-logs-elsewhere"></a>
## Sending logs elsewhere

Most applications only need the channels. If you'd like to send some of your logs to a service as well, such as your errors to an error tracker, add a handler beside the channels with the `LogHandler` option, as the [Sentry](#sentry) section shows. To replace the channels entirely with a handler from another package, give your application a logger of your own with the `Logger` option in `bootstrap/app.go`:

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

`web.LogHandler` wraps any `slog.Handler` and adds the request's ID, the command, job, or task, and the [context's values](#adding-context) to each message, so keep `web.LogHandler` around the handler you choose. A logger you supply replaces the channels and ignores the `LOG_` variables, because its handler carries its own settings.

When your application starts, Laravel makes your application's logger the default logger for `log/slog`, so the `slog` functions and Laravel write to the same place.

<a name="sentry"></a>
### Sentry

Your logs show you a failure once you go looking for it, while an error tracker such as [Sentry](https://sentry.io) alerts your team when the failure happens. To send your errors to Sentry, add Sentry's Go SDK and its `slog` handler to your application:

```shell
go get github.com/getsentry/sentry-go github.com/getsentry/sentry-go/slog
```

Then start Sentry with the `LogHandler` option in `bootstrap/app.go`, reading the DSN from your `.env` file. When `SENTRY_DSN` is empty, as in development and tests, Sentry sends nothing. The handler that `errorTracking` returns keeps writing to your channels, and also sends each `error` line and its attributes to Sentry as a Sentry log:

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

In this example, `next` is your application's own handler, which keeps writing every line to your channels. Wrapping Sentry's handler with `web.LogHandler` gives each line that Sentry receives the job, the job's ID, and the [values you added](#adding-context), such as `tenant`. A job or a scheduled task that fails doesn't call the report hook below, so the job's failure reaches Sentry only through this handler.

The sync transport sends each error before the report returns, so an error isn't lost when a deploy stops the server right after the error. A `SENTRY_DSN` that isn't valid stops your application from starting.

Start Sentry in `LogHandler`, as this example does, rather than in `services.New`. Laravel makes your logger before it builds your services, and Sentry's handler sends through the client that exists when the handler is made.

To get a Sentry issue with a stack for each server error, send the error from your [report hook](errors.md#reporting-errors) too. Laravel calls the hook with each server error that a request, `r.Report`, or `laravel.Report` reports. This hook tags the error with the request's ID and the [values you added](#adding-context) to the request's context:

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

Then set the hook in `bootstrap/app.go` with `Errors: web.Errors{Report: reportError}`. Each reported error reaches Sentry twice: once as an issue from the report hook, and once as a log line from the handler. To export traces to Sentry too, check out the tracing guide's section on [Sentry](tracing.md#sentry).

<a name="testing"></a>
## Testing

An application built with [`laraveltest.New`](testing.md#writing-tests) writes its request lines and its reported errors to the test's log. `go test` shows a test's log when the test fails, or always with `-v`, so a failing test's output includes the requests it sent and the errors that led up to the failure.

The messages your own code logs go to the default logger of `log/slog`. In a test, Laravel doesn't make the application's logger the default, so those messages go to standard error. To check what your code logged, make a logger that writes to a buffer, and set it as the default logger for the length of the test:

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

Every test in the package shares one default logger, so don't call `t.Parallel()` in a test that replaces the default logger.
