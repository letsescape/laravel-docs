# Concurrency and Tasks

- [Introduction](#introduction)
- [Running operations concurrently](#concurrent-operations)
- [Time limits and pauses](#time-limits-and-pauses)
- [Background work](#managed-background-work)
- [Spawned tasks](#spawned-tasks)
- [Blocking work](#blocking-work)
- [Ticks](#ticks)
    - [Testing ticks](#testing-ticks)

<a name="introduction"></a>
## Introduction

Sometimes a request needs to do several slow things that don't depend on one another, such as counting the users and the orders for a dashboard. Running them at the same time makes the response as slow as the slowest one, rather than all of them added together. Other work doesn't need to hold up the response at all, such as notifying a webhook after an order ships.

The `laravel::task` module runs work concurrently and in the background. Use its helpers rather than `tokio::spawn`. They carry the application's context and tracing span into the work, so `resolve`, `config`, the HTTP client, and logging keep working there.

<a name="concurrent-operations"></a>
## Running operations concurrently

To run a few operations at the same time and wait for all of them, use `try_join!`. It returns every value in the order you wrote the operations, or the first error. This dashboard handler counts the users and the orders at once:

```rust
use laravel::db;
use laravel::prelude::*;
use laravel::task;

pub async fn show() -> laravel::Result<Json<serde_json::Value>> {
    let (users, orders) = task::try_join!(db::table("users").count(), db::table("orders").count())?;

    Ok(Json(json!({ "users": users, "orders": orders })))
}
```

Pass the operations without `.await`, because the macro awaits them for you. When the operations don't return a `Result`, use `join!` instead, which takes the same arguments and waits for every one.

To wait for whichever of several operations finishes first, use `select!`. It runs the branch of the first operation to finish and drops the others, which cancels them. This handler asks two rate services and uses the first answer:

```rust
use laravel::http::client;
use laravel::task;

pub async fn rates() -> laravel::Result<String> {
    let response = task::select! {
        response = client::get("https://rates.example.com/latest") => response?,
        response = client::get("https://backup-rates.example.com/latest") => response?,
    };

    Ok(response.text().into_owned())
}
```

These are Tokio's own macros. They run the operations within the current task, so the operations may borrow the handler's local values. The operations share one thread, and one runs while the others wait, which suits database queries and HTTP requests. Code that blocks the thread blocks the other operations too, so move it to [`spawn_blocking`](#blocking-work).

<a name="time-limits-and-pauses"></a>
## Time limits and pauses

A handler that calls another service waits as long as that service takes, and a slow service can hold up your response for a long time. To give an operation a time limit, pass the limit and the operation to `timeout`. The operation's own `Result` comes back inside the timeout's, so write `??`:

```rust
use laravel::http::client;
use laravel::task;
use laravel::time::ToSpan;

pub async fn rates() -> laravel::Result<String> {
    let response = task::timeout(3.seconds(), client::get("https://rates.example.com/latest")).await??;

    Ok(response.text().into_owned())
}
```

When the operation doesn't finish in time, `timeout` cancels it and fails with `task::TimedOut`, which responds with a `504`. The outer `Result` fails only when time runs out, so you may match on it to fall back instead, such as to the last rates you cached:

```rust
use laravel::cache;
use laravel::http::client;
use laravel::task;
use laravel::time::ToSpan;

pub async fn rates() -> laravel::Result<String> {
    match task::timeout(3.seconds(), client::get("https://rates.example.com/latest")).await {
        Ok(response) => Ok(response?.text().into_owned()),
        Err(_) => Ok(cache::get::<String>("rates").await?.unwrap_or_default()),
    }
}
```

To pause, such as between calls to an API that limits how often you may call it, await `sleep`. It doesn't block the thread, so other requests keep running while it waits:

```rust
task::sleep(500.milliseconds()).await;
```

<a name="managed-background-work"></a>
## Background work

When the user doesn't need to wait for some work, run it with `background`. The work starts right away, and the handler returns without waiting for it. This handler marks an order as shipped, then notifies a webhook in the background:

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::task;

pub async fn ship(Params(id): Params<u64>) -> laravel::Result<Redirect> {
    // Mark the order as shipped...

    task::background(async move {
        client::post("https://example.com/webhooks/shipped")
            .json(json!({ "order_id": id }))
            .ensure_successful()
            .await?;

        Ok(())
    })?;

    Ok(Redirect::back())
}
```

The work returns a `laravel::Result<()>`, and Laravel [reports](errors.md#reporting-errors) its errors and panics as it does a handler's. Capture what the work needs, such as IDs, with `async move`. Don't read the request or the session inside the work, because it may still be running after the response is sent. `background` itself fails only once the application has begun to shut down, so pass its error on with `?`.

When the server stops, it waits for background work to finish, up to `SERVER_SHUTDOWN_TIMEOUT`. Console commands wait the same way once they finish, so you may start background work from a [command](console.md#background-work) or a [scheduled](scheduling.md) callback too.

> [!WARNING]
> Background work isn't a [queue](queues.md). It doesn't retry, and work that hasn't finished is lost when the process exits. For work that must happen, such as charging a card or sending a receipt, dispatch a queued job instead.

<a name="spawned-tasks"></a>
## Spawned tasks

Sometimes you want to start an operation, do other work, and collect the result later in the same handler. `spawn` starts the operation as a task of its own, which may run on another thread, and gives you a handle to await. Like the other helpers, it carries the current context and tracing span into the task. This handler starts counting the orders, then counts the users while the task runs:

```rust
use laravel::db;
use laravel::prelude::*;
use laravel::task;

pub async fn show() -> laravel::Result<Json<serde_json::Value>> {
    let orders = task::spawn(async { db::table("orders").count().await });

    let users = db::table("users").count().await?;
    let orders = orders.await??;

    Ok(Json(json!({ "users": users, "orders": orders })))
}
```

The task must own what it uses, so capture values with `async move`. Awaiting the handle fails if the task panicked, and otherwise gives you the task's output. When that output is a `Result` too, `??` unwraps both. Nothing reports a spawned task's errors for you, so return them from your handler or [report](errors.md#reporting-errors) them.

Dropping the handle doesn't stop the task. It keeps running, but when the server stops, it doesn't wait for the task. Use [`background`](#managed-background-work) for work that shutdown should wait for.

<a name="blocking-work"></a>
## Blocking work

Some code blocks its thread until it's done, such as a synchronous library that resizes images, or a long computation. While it runs, the other requests on that thread wait. Run it with `spawn_blocking`, which moves it to a thread set aside for blocking work. Like `spawn`, it carries the context and tracing span, and returns a handle. This handler builds a CSV export:

```rust
use laravel::task;

pub async fn export() -> laravel::Result<String> {
    let csv = task::spawn_blocking(move || {
        // Build a large CSV report with a synchronous library...
        String::from("id,total\n1,100\n")
    })
    .await?;

    Ok(csv)
}
```

Database queries and HTTP requests are already async, so they don't need `spawn_blocking`. Once blocking work starts, it runs to the end. A `timeout` around the handle stops the wait, not the work.

<a name="ticks"></a>
## Ticks

Some state lives in each server's memory, such as view counts you buffer so that you don't write to the database on every request. A tick runs a callback at an interval inside each server process, which lets you flush that state on a schedule. Define ticks with `with_ticks` in `src/app.rs`:

```rust
use laravel::container::Inject;
use laravel::prelude::*;

async fn flush_view_counts(counts: Inject<ViewCounts>) -> laravel::Result<()> {
    counts.flush().await
}

Application::configure()
    .with_ticks(|ticks, _| {
        ticks.every(10.seconds(), flush_view_counts).name("flush-view-counts").run_on_shutdown();
    })
```

`ViewCounts` stands for a [service](container.md) of your own. A tick's callback is an async function or closure that returns `()` or `laravel::Result<()>`, and may take `Inject<T>` services and `Section<T>` [config sections](configuration.md#your-own-config-sections). Each tick runs in its own context, where `resolve`, `config`, and `once` work as they do in a request. Laravel reports a tick's errors and panics, and the next tick runs as usual. A [service provider](providers.md) adds ticks with `app.ticks()` in `register`.

The interval counts from when the previous tick finishes, so ticks never overlap. You may adjust a tick with these methods:

| Method | Effect |
| --- | --- |
| `name("flush-view-counts")` | Names the tick for its log lines and for [testing](#testing-ticks) |
| `immediately()` | Runs the first tick as soon as the server starts, rather than one interval later |
| `jitter(2.seconds())` | Waits up to 2 seconds longer or shorter than the interval, at random, so servers started together don't tick at once |
| `run_on_shutdown()` | Runs the tick once more when the server stops, after the requests in progress finish, so what they buffered isn't lost |

Only `serve` runs ticks. Console commands, the scheduler, and tests don't.

> [!NOTE]
> Every server process runs every tick. For work that should run once across all your servers, or at a time of day, use the [scheduler](scheduling.md) instead.

<a name="testing-ticks"></a>
### Testing ticks

Tests don't run ticks on their own. To run one, call `tick` with its name. It returns the callback's result:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn flushing_saves_view_counts(app: Application) -> laravel::Result<()> {
    app.tick("flush-view-counts").await?;

    // Assert on what the tick saved...

    Ok(())
}
```
