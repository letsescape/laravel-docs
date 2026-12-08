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
## Introduction

To help you understand what's happening inside your application when something goes wrong, Laravel provides structured logging out of the box. You may write log messages to standard error, daily log files, or both, formatted as plain text or JSON. Laravel automatically tags every log line with the request, command, or job that wrote it, so you can trace a single operation through busy production logs.

You write log messages with `log/slog`, Go's structured logger. When your application starts, Laravel makes its logger the default `slog` logger, so every package you use that logs with `slog` writes to the same channels in the same format.

<a name="configuration"></a>
## Configuration

A new application's `.env` file configures Laravel to write `info` messages and above to standard error. Laravel doesn't write log files unless you enable the `daily` channel.

```ini
LOG_CHANNEL=stderr
LOG_LEVEL=info
```

Laravel reads these environment variables when configuring logging:

| Variable | What it sets | Default |
| --- | --- | --- |
| `LOG_LEVEL` | The [level](#log-levels) of messages to write, with optional per-package overrides like `info,sms=debug` | `info` |
| `LOG_FORMAT` | The [format](#formats): `text` or `json` | `text` |
| `LOG_CHANNEL` | The [channels](#channels) to write to (for example, `stderr,daily`) | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | A [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_FORMAT`, `LOG_STDERR_FORMAT`, `LOG_STDOUT_FORMAT` | A [channel's own format](#channel-levels-and-formats) | `LOG_FORMAT` |
| `LOG_DAILY_DAYS` | How many days of files the `daily` channel keeps, or `0` to keep all of them | `14` |

<a name="log-levels"></a>
### Log levels

The log level controls which messages Laravel records: `debug`, `info`, `warning`, or `error`. Laravel writes messages at the configured level and above, so `info` records `info`, `warning`, and `error` messages, and drops `debug` messages.

The level applies to your own messages and to Laravel's alike. For example, setting `LOG_LEVEL=debug` also shows each database query your application runs, along with the other [framework log lines](#framework-log-lines) that Laravel writes at the `debug` level.

You may also set a different level for specific packages by appending comma-separated `package=level` entries to `LOG_LEVEL`. Each package name matches either a full import path or its trailing path segments. For example, this setting keeps most logs at `info`, enables `debug` logs for `app/orders`, and raises `sms` to `warning`:

```ini
LOG_LEVEL=info,app/orders=debug,sms=warning
```

<a name="formats"></a>
### Formats

The `text` format writes each message as one line of `key=value` pairs, making it easy to read in your terminal during local development. The `json` format writes one JSON object per line, which works well in production when a log service collects and indexes your fields:

```ini
LOG_FORMAT=json
```

Each JSON line starts with the message's `time` in UTC, its lowercase `level` (`debug`, `info`, `warning`, or `error`), and its `message`, followed by the record's structured fields and any active request, command, job, or task tags. Values you [add to the context](#adding-context) with `log.With` appear under `context`. For example, a handler that logs an order during a request writes this JSON object on a single line (formatted across multiple lines here for readability):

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

On [Laravel Cloud](https://laravel.com/cloud), the `laravel-cloud-socket` channel sends these same JSON lines to Cloud's Logs page. When [tracing](tracing.md) is enabled and a span is active, JSON lines also include `trace_id` and `span_id` so you can jump between logs and traces.

<a name="channels"></a>
### Channels

Channels control where Laravel writes your logs:

| Channel | Destination |
| --- | --- |
| `stderr` | Standard error, where process managers and containers collect logs. The default. |
| `stdout` | Standard output. |
| `daily` | A file for each day in `storage/logs` (like `laravel-2026-11-12.log`). |

To write to more than one channel at once, separate the channel names with commas in `LOG_CHANNEL`.

<a name="channel-levels-and-formats"></a>
### Channel levels and formats

By default, `LOG_LEVEL` and `LOG_FORMAT` apply to every channel. To give a specific channel a different minimum level, set `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, or `LOG_STDOUT_LEVEL`.

If you want to keep a local copy of warnings and errors, add `daily` to `LOG_CHANNEL` in your `.env` file. This configuration keeps `info` messages and above on standard error but saves only warnings and errors to disk:

```ini
LOG_CHANNEL=stderr,daily
LOG_LEVEL=info
LOG_DAILY_LEVEL=warning
```

To give a channel its own format, set `LOG_DAILY_FORMAT`, `LOG_STDERR_FORMAT`, or `LOG_STDOUT_FORMAT`. For example, this configuration keeps `stderr` as text while writing daily files as JSON:

```ini
LOG_CHANNEL=stderr,daily
LOG_FORMAT=text
LOG_DAILY_FORMAT=json
```

<a name="writing-log-messages"></a>
## Writing log messages

You may write log messages from anywhere in your application using the functions in `log/slog`. There is one function for each log level:

```go
slog.DebugContext(ctx, "Looking up the user.")
slog.InfoContext(ctx, "Order placed.")
slog.WarnContext(ctx, "The mail provider is slow.")
slog.ErrorContext(ctx, "The welcome email couldn't be sent.")
```

Pass the request `r` as the context in a handler, and the `ctx` your code receives everywhere else. Each message then automatically includes the [context](#request-context) of the active request, command, or job, so you don't need to log the request ID manually. A message logged without a context (with `slog.Info`, for example) doesn't carry it, so always use the functions whose names end in `Context`.

<a name="structured-fields"></a>
### Structured fields

When a log message refers to a specific record such as an order or a user, pass its details as structured fields rather than formatting them into the message's text. A message whose text never changes is one you can search for and count. Each field is a key followed by its value. For example, this handler logs each order a customer places:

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

In `text` format, the fields appear after the message. In `json` format, each field becomes a JSON key, so your log service can search for every line related to order `1042`:

```text
time=2026-11-10T03:53:15.478Z level=INFO msg="Order placed." order=1042 total=4999 request_id=ab42b08da41e7b2ddd21a1bf552b06d7
```

To nest several fields that belong together under one key (like a customer's ID and email address), use `slog.Group`. In `text` format, the group's name prefixes each of its keys (`customer.id=7`):

```go
slog.InfoContext(r, "Order placed.",
	"order", order.ID,
	slog.Group("customer", "id", order.UserID, "email", order.Email),
)
```

<a name="request-context"></a>
## Request context

Because your application handles many requests concurrently, log lines from different requests are interleaved. To help you trace a single request, Laravel gives each request an ID and adds it, as `request_id`, to every message logged with the request's context, whether the message comes from your application or a package:

```text
time=2026-11-10T03:53:15.478Z level=INFO msg="Looking up the user." request_id=4bf92f3577b34da6a3ce929d0e0e4736
```

When the request finishes, Laravel also writes a line recording its [status and duration](#framework-log-lines).

<a name="request-ids"></a>
### Request IDs

Every response includes its request ID in the `X-Request-Id` header, so when a user reports an error, you can search your logs for that ID. If a request already arrives with an `X-Request-Id` header (for example, from a load balancer), Laravel preserves it. To read the request ID inside a handler, call `r.ID()`:

```go
func Show(r *web.Request) *web.Response {
	return web.Text("Your request was " + r.ID())
}
```

In code that receives only a context, like a service your handler calls, use `web.RequestID(ctx)` instead.

<a name="command-context"></a>
### Commands, jobs, and scheduled tasks

Work running outside an HTTP request is tagged too. Every line logged with a [console command's](console.md) context records the command's name:

```text
time=2026-11-10T04:00:00.112Z level=INFO msg="Generating the monthly report." command=reports:generate
```

[Long-running commands](console.md#long-running-commands) such as `serve`, `schedule:work`, and `queue:work` don't tag their lines with their own name. Instead, each individual request, [scheduled task](scheduling.md), [tick](tasks.md#ticks), [queued job](queues.md), or [workflow](workflows.md) they run tags its own lines: a scheduled task records its name as `task`, a tick records its name as `tick`, a job records its name and ID as `job` and `job_id`, and a workflow records its name and run ID as `workflow` and `workflow_run` (plus `step` and `attempt` while running a step).

<a name="adding-context"></a>
### Adding context

Sometimes every log line written during a request should include shared information, like the current tenant in a multi-tenant application. Any value you add to the request's context with `log.With`, from Laravel's `log` package, is automatically attached to every later line logged with that context. A [middleware](middleware.md) is a good place to add it:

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

The value reaches the lines of the code the request calls, the errors the request reports, and the [queued jobs](queues.md) the request dispatches. In `text` format, the value appears after the message's own fields, and in `json` format it appears under `context`:

```text
time=2026-11-10T03:53:15.478Z level=INFO msg="Order placed." order=1042 total=4999 request_id=ab42b08da41e7b2ddd21a1bf552b06d7 tenant=acme
```

Laravel writes the line for each finished request with the context the request started with, so that line carries the request's ID but not a value that a middleware adds. To store a value without writing it to your logs, use [`log.WithHidden`](context.md#hidden-values) instead. To learn more, check out the context guide's section on [values for log lines and jobs](context.md#adding-to-the-context).

<a name="errors-and-panics"></a>
## Errors and panics

The [error handler](errors.md) logs every `5xx` server failure at the `error` level, recording the error's message, the request's method and path, and the request context. Because a Go error carries no stack trace, the line also includes a `location` field with the file and line where your handler or middleware called `web.Fail`, and a `type` field with the error's Go type. When a handler panics, the `location` is the line that panicked, and the line includes the panic's `stack`, starting at that line:

```text
time=2026-11-10T03:53:15.478Z level=ERROR msg="charge declined" method=POST path=/orders location=/srv/app/handlers/orders/orders.go:42 type=*errors.errorString request_id=6f1c0a9d2b3e4f5a8c7d9e0f1a2b3c4d
time=2026-11-10T03:54:02.031Z level=ERROR msg="panic: runtime error: index out of range [3] with length 3" method=GET path=/reports location=/srv/app/handlers/reports/reports.go:27 type=*web.PanicError stack="goroutine 34 [running]:\n…" request_id=0b7e2d4c9a1f4e6b8d3c5a7f9e1b2d4c
```

The error handler only logs `5xx` failures. Client errors like a `404` or failed validation are expected outcomes and don't produce `error` lines. To exclude a specific server error from your logs as well, [ignore it](errors.md#ignoring-errors).

When you handle an error and carry on, report it rather than logging it yourself. Call [`r.Report`](errors.md#reporting-and-carrying-on) in a handler, or `laravel.Report(ctx, err)` in other code, and Laravel logs the error and passes it to your error tracker.

<a name="framework-log-lines"></a>
## Framework log lines

Laravel logs its own activity too. Most of these lines are written at the `debug` level, so they stay quiet under the default `info` level. To inspect them, set `LOG_LEVEL` to `debug`:

```ini
LOG_LEVEL=debug
```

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

While you develop, with `APP_ENV=local` and the `text` format, Laravel shortens the request lines on standard error and standard output to the method, status, path, and duration. The daily files keep every field:

```text
GET     200  /users/7  1.5ms
```

If you'd like to hide the request lines, raise `LOG_LEVEL` to `warning`. You'll still see every reported error.

Request lines log at `info` only while `APP_ENV` is `local`. In production, your hosting platform's access logs typically already record each request, so Laravel logs these lines at `debug` to avoid writing every request twice. If nothing in front of your application keeps access logs, you may turn the lines back on:

```ini
LOG_LEVEL=info,web=debug
```

<a name="sending-logs-elsewhere"></a>
## Sending logs elsewhere

While channels write to standard output or local files, you may also want to forward errors to an external tracker that alerts your team. Any service that provides a `slog.Handler` can receive your logs through the `LogHandler` option in `bootstrap/app.go`. Your function receives the application's own handler as `next`, and returns a handler that passes each record on to `next` as well as to the service, as the [Sentry](#sentry) example shows.

If you'd rather replace the channels entirely, give your application a logger of its own with the `Logger` option. Wrap its handler with `web.LogHandler`, which adds the request ID, the command, job, or task, and the [values you added](#adding-context) to each line. A logger you supply ignores the `LOG_` variables:

```go
Logger: slog.New(web.LogHandler(slog.NewJSONHandler(os.Stdout, nil))),
```

A [package](packages.md) may also add a handler with `app.LogHandler` in its `Register` method. To learn more about adding handlers from a package, check out the package development guide's section on [logging](packages.md#logging). If you'd like to export distributed traces instead of log messages, check out the [tracing guide](tracing.md).

<a name="sentry"></a>
### Sentry

To send errors to [Sentry](https://sentry.io), add Sentry's Go SDK and its `slog` handler to your application:

```shell
go get github.com/getsentry/sentry-go github.com/getsentry/sentry-go/slog
```

Then initialize Sentry and register its handler for errors with the `LogHandler` option in `bootstrap/app.go`:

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

Initialize Sentry in `LogHandler` rather than in `services.New`. Laravel builds your logger before your services, and Sentry's handler sends through the client that exists when the handler is made. The function receives your `.env` file's values, so `SENTRY_DSN` is read from there. When `SENTRY_DSN` is empty (in development and tests, for example), Sentry sends nothing, and a `SENTRY_DSN` that isn't valid stops your application from starting.

Because the error handler logs every server failure at the `error` level, failures arrive in Sentry as log lines alongside errors you log yourself. Wrapping Sentry's handler with `web.LogHandler` gives each line the request ID, the job or task, and the [values you added to the request context](#adding-context).

To also open a Sentry issue with a stack for each server error, send the error from your [report hook](errors.md#reporting-errors). Laravel calls the hook with each server error that a request, `r.Report`, or `laravel.Report` reports, and with the error that fails a command, a queued job, or a scheduled task. This hook tags the error with the request's ID and the values you added to the request's context:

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

Then set the hook in `bootstrap/app.go` with `Errors: web.Errors{Report: reportError}`. The sync transport sends each issue before the hook returns, so an error isn't lost when a deploy stops the server right after it. To export traces to Sentry too, check out the tracing guide's section on [Sentry](tracing.md#sentry).
