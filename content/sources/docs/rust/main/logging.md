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
- [Installing the logger yourself](#installing-the-logger-yourself)

<a name="introduction"></a>
## Introduction

When a user reports that something went wrong, your logs tell you what your application was doing at the time. Laravel writes your log messages to standard error, to a file per day, or to both, as readable text or as JSON. It tags each message with the request or command that wrote it, so you can follow one request through logs that many requests write at once.

You write log messages with the [`tracing`](https://docs.rs/tracing) crate's macros. Every crate that logs with `tracing`, such as your packages and SQLx, writes to the same channels in the same format.

<a name="configuration"></a>
## Configuration

Environment variables configure logging. A new application's `.env` writes `info` messages and above to your terminal, and keeps only warnings and errors in its daily files:

```ini
LOG_CHANNEL=stderr,daily
LOG_LEVEL=info
LOG_DAILY_LEVEL=warn
```

Logging reads these variables:

| Variable | What it sets | Default |
| --- | --- | --- |
| `LOG_LEVEL`, or `RUST_LOG` | The [level](#log-levels) of messages to write | `info` |
| `LOG_FORMAT` | The [format](#formats): `text` or `json` | `text` |
| `LOG_CHANNEL` | The [channels](#channels) to write to, such as `stderr,daily` | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | A [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_DAYS` | How many days of files the `daily` channel keeps, or `0` to keep them all | `14` |

<a name="log-levels"></a>
### Log levels

The level decides which messages Laravel writes: `trace`, `debug`, `info`, `warn`, or `error`. Laravel writes messages at the given level and above, so `info` writes `info`, `warn`, and `error` messages. To write nothing, use `off`.

You may also give each module its own level, with `tracing`'s filter syntax. This filter writes `debug` messages from your application, and only warnings from SQLx:

```ini
LOG_LEVEL=info,app=debug,sqlx=warn
```

`RUST_LOG` takes the same syntax. When you set both, `RUST_LOG` wins, so a `RUST_LOG` left in your shell overrides the `LOG_LEVEL` in your `.env`.

<a name="formats"></a>
### Formats

The `text` format writes one readable line per message, which suits your terminal. The `json` format writes one JSON object per line. Use it in production when a log aggregator collects your logs, so that it can index each field:

```ini
LOG_FORMAT=json
```

<a name="channels"></a>
### Channels

Channels decide where Laravel writes your logs:

| Channel | Where |
| --- | --- |
| `stderr` | Standard error, where process managers and containers collect logs. The default. |
| `stdout` | Standard output. |
| `daily` | A file per day in `storage/logs`, such as `laravel.2026-10-04.log`. |

To write to more than one channel, list them with commas, as a new application's `LOG_CHANNEL=stderr,daily` does.

<a name="channel-levels-and-formats"></a>
### Channel levels and formats

The level and format apply to every channel, unless a channel has its own. `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, and `LOG_STDOUT_LEVEL` give a channel its own level. A new application sets `LOG_DAILY_LEVEL=warn`, so its files skip the `info` lines your terminal shows.

To give a channel its own format, list your channels in a `src/config/logging.rs` [config file](configuration.md#config-files). This one writes the daily files as JSON:

```rust
// src/config/logging.rs
use laravel::config::logging::{LogChannel, LogFormat, Logging};
use laravel::config::{self, Env};

#[config::section]
fn logging(env: &Env) -> Logging {
    Logging {
        channels: vec![
            LogChannel::stderr(),
            LogChannel::daily().level("warn").format(LogFormat::Json),
        ],
        ..Logging::from_env(env)
    }
}
```

Then declare the file in `src/config/mod.rs` with `mod logging;`. Channels listed in code replace `LOG_CHANNEL`, and ignore the `LOG_<CHANNEL>_LEVEL` variables, so give a channel its level with `level`, as the daily channel above does.

<a name="writing-log-messages"></a>
## Writing log messages

You may write a log message from anywhere in your application with `tracing`'s macros. There's one for each level:

```rust
tracing::trace!("Checking the post's tags");
tracing::debug!("Looking up the user");
tracing::info!("Post published");
tracing::warn!("The mail provider is slow");
tracing::error!("The welcome email couldn't be sent");
```

Each message carries the [context](#request-context) of the request or command that wrote it, so you don't need to log the request's ID or path yourself.

<a name="structured-fields"></a>
### Structured fields

When a message is about a particular post or user, pass their IDs as fields instead of formatting them into the message. This handler logs each post that a user publishes:

```rust
use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{Post, User};

pub async fn publish(Authenticated(user): Authenticated<User>, mut post: Post) -> laravel::Result<Redirect> {
    update!(post { published_at: laravel::now() }).await?;

    tracing::info!(post.id = post.id, user.id = user.id, "Post published");

    Ok(Redirect::back())
}
```

The `text` format writes the fields after the message. The `json` format writes each field as a key, so your log aggregator can find every line about post `42`:

```text
INFO request{id=4bf92f… method=POST path=/posts/42/publish route=/posts/{post}/publish}: app::http::handlers::posts: Post published post.id=42 user.id=7
```

A field holds a number, a string, or a `bool`. To log another value with its `Display` or `Debug` implementation, prefix it with `%` or `?`. Without a prefix, a value such as a `Timestamp` doesn't compile:

```rust
tracing::warn!(%user.email, ?user.email_verified_at, "The welcome email bounced");
```

<a name="request-context"></a>
## Request context

Your application handles many requests at once, so your logs mix their messages together. To tell them apart, every request runs inside a `request` span with the request's ID, method, path, and route. Each message written while Laravel handles the request carries these fields, whether your code or a package writes it:

```text
INFO request{id=4bf92f3577b34da6a3ce929d0e0e4736 method=GET path=/users/1 route=/users/{user}}: app::users: Looking up the user
```

As each request finishes, Laravel writes a line with its [status and duration](#framework-log-lines).

<a name="request-ids"></a>
### Request IDs

Each response includes its request's ID in the `X-Request-Id` header, so when a user reports a failed request, you may search your logs for its ID. A request that arrives with an `X-Request-Id` header, such as from a load balancer, keeps that ID. To use the ID yourself, take a `RequestId` argument in your handler:

```rust
use laravel::http::RequestId;

pub async fn show(id: RequestId) -> String {
    format!("Your request was {id}")
}
```

<a name="command-context"></a>
### Commands, jobs, and scheduled tasks

Work outside a request gets a span of its own. Every console command runs inside a `command` span, with the command's name:

```text
INFO command{command=reports:generate}: app::reports: Generating the monthly report
```

[Long-running commands](console.md#long-running-commands), such as `serve`, `schedule:work`, and `queue:work`, have no span of their own. Instead, each request, [scheduled task](scheduling.md), and [queued job](queues.md) they run has its own span. A scheduled task's `scheduled_task` span carries its description, and a job's `job` span carries its ID, name, connection, queue, and attempt.

<a name="adding-context"></a>
### Adding context

Sometimes every message a request writes should say who it was for, such as the tenant in a multi-tenant application. Laravel attaches the values you add with [`laravel::context::add`](context.md#adding-values) to every message written afterward in the request, including any failure it reports. In the `text` format, the values follow the message's own fields. In the `json` format, they're the line's `context` object:

```text
INFO request{id=4bf92f… method=POST path=/posts/42/publish route=/posts/{post}/publish}: app::http::handlers::posts: Post published post.id=42 user.id=7 tenant="acme"
```

To keep a value out of the logs, add it with [`add_hidden`](context.md#hidden-values) instead.

<a name="errors-and-panics"></a>
## Errors and panics

The [error handler](errors.md) logs each server error at the `error` level, with its type, where it happened, the errors that caused it, and the request's context. When a handler panics, the line includes the file and line where it panicked:

```text
ERROR request{id=… method=GET path=/reports}: error reported error=No such file or directory (os error 2) type="core::io::error::Error" location=src/http/handlers/reports.rs:42:31 causes=[]
ERROR request{id=… method=GET path=/reports}: error reported error=panic at src/http/handlers/reports.rs:42:9: the disk is full type="laravel::exceptions::panic::Panic" causes=[]
```

The error handler logs only errors whose response has a `5xx` status. A `404` or a failed validation is an expected outcome, so it writes no `error` line. To keep a server error out of your logs too, [ignore its type](errors.md#ignoring-errors-by-type).

<a name="framework-log-lines"></a>
## Framework log lines

Laravel logs its own work under `laravel::` targets. Most of these lines are at the `debug` level, so the default `info` level hides them. To see them, raise a target's level. This filter shows every database query and cache operation:

```ini
LOG_LEVEL=info,laravel::cache=debug,sqlx::query=debug
```

| Target | Level | What it logs |
| --- | --- | --- |
| `laravel::request` | `info` | Each request as it finishes, with its `status` and `duration_ms` |
| `laravel::console` | `debug` | Each [console command](console.md) as it finishes, with its `exit_code` and `duration_ms` |
| `laravel::queue` | `debug` | Each [job](queues.md) a worker processes, with its `outcome` and `duration_ms` |
| `laravel::http::client` | `debug` | Each [outgoing request](http-client.md) as it finishes, with its `status` or `error`, and its `duration_ms` |
| `laravel::cache` | `debug` | Each key the [cache](cache.md#logging) reads, writes, or removes |
| `laravel::redis` | `debug` | Each [Redis](redis.md) command, without its arguments |
| `laravel::mail` | `debug` | Each email that a [mailer](mail.md#tracing-and-logging) sends |
| `laravel::view` | `debug` | Each [view](views.md) rendered, with its `duration_ms` |
| `sqlx::query` | `debug` | Each [database](database.md) statement. Statements slower than a second log at `warn` |

<a name="sending-logs-elsewhere"></a>
## Sending logs elsewhere

Your channels write to your server, but you may also want your errors in an error tracker, where your team gets notified. Any service that receives `tracing` events can receive your logs through its `tracing` layer. Add the layer alongside your channels with `with_logging` in `src/app.rs`, as the [Sentry](#sentry) example below does. A layer receives every message at every level, so filter it with `with_filter` from the `tracing_subscriber` crate.

A [service provider](providers.md) may add a layer too, through `app.logging()` in its `register` method. [Packages](packages.md#logging) shows how. To export traces instead of log messages, see [Tracing](tracing.md).

<a name="sentry"></a>
### Sentry

To send errors to [Sentry](https://sentry.io), add the `sentry` crate with its `tracing` feature, and the `tracing-subscriber` crate. Then, in `src/app.rs`, add Sentry's `tracing` layer for errors, and start Sentry in a boot hook:

```rust
// src/app.rs
use laravel::Application;
use tracing_subscriber::Layer;
use tracing_subscriber::filter::LevelFilter;

Application::configure()
    .with_logging(|logging, _| {
        logging.layer(sentry::integrations::tracing::layer().with_filter(LevelFilter::ERROR));
    })
    .with_services(|app| {
        app.singleton(|_| async { Ok(sentry::init(sentry::ClientOptions::new())) });
    })
    .booted(|app| async move { app.resolve::<sentry::ClientInitGuard>().await.map(drop) })
```

Start Sentry in the boot hook, not in `main`. Your application loads `.env` into the process environment just before it boots, so `sentry::init` reads the `SENTRY_DSN` you set there. The container keeps the guard that `sentry::init` returns, and when your application exits, dropping the guard sends the events that are still waiting. Console commands often fail just before they exit, so without the guard, their last errors could be lost.

The error handler logs every server error at the `error` level, so failures arrive in Sentry along with the errors you log yourself. Sentry's layer doesn't include the values you [add to the context](#adding-context). To send failures with those values, or to send failures somewhere a layer can't reach, register a [reporter](errors.md#reporting-errors), which may read the values with `context::all()`.

<a name="installing-the-logger-yourself"></a>
## Installing the logger yourself

Your application's binary installs the logger for every [console command](console.md), including `serve`. If you serve your application from your own `main` function instead, install the logger yourself, and keep the guard it returns until your application stops. Dropping the guard writes any lines still waiting, and exports any waiting [spans](tracing.md):

```rust
let app = app::create();
let _logs = app.init_logging()?;
```
