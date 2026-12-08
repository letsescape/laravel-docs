# The Context

- [Introduction](#introduction)
- [What needs a request](#what-needs-a-request)
- [Memoizing with once](#memoizing-with-once)
    - [Keyed values](#keyed-values)
    - [Once closures](#once-closures)
- [Context values](#adding-values)
    - [Hidden values](#hidden-values)
- [Spawned tasks](#spawned-tasks)
- [Working outside a request](#working-outside-a-request)

<a name="introduction"></a>
## Introduction

Deep inside your application, a function often needs a configuration value, a route's URL, or a service, even though nothing passed it the application. Laravel keeps these in a context, so helpers such as `laravel::config`, `laravel::url::route`, and `laravel::resolve` can find them. The context holds the application's configuration, routes, and services, along with the values that belong to the current request or command.

For example, any function in your application may build a user's profile URL without taking the application as an argument:

```rust
use crate::http::handlers::users;
use crate::models::User;

pub fn profile_url(user: &User) -> laravel::Result<String> {
    laravel::url::route(users::show, user.id)
}
```

Each request and console command runs in its own context, and so does each job, listener, and scheduled task. Tests and other code outside the application may enter one with [`app.scope(..)`](#working-outside-a-request).

<a name="what-needs-a-request"></a>
## What needs a request

Most helpers need only the application, so they work in a request, a command, a job, or a test alike. The session and cookies belong to a request, so `laravel::session::csrf_token` and `laravel::session::csrf_field` fail outside the routes of the `web` group, which start the session.

A few helpers fall back on the application's settings when there's no request:

| Helper | In a request | Outside a request |
| --- | --- | --- |
| `laravel::url::route`, `laravel::url::to` | URLs start with the request's host | URLs start with `APP_URL` |
| `Redirect::back` | Goes to the previous page | Goes to the home page |

<a name="memoizing-with-once"></a>
## Memoizing with once

Sometimes several parts of a request need the same value, such as a count that both the handler and a shared Inertia prop show. Rather than query it twice, mark an async function with `#[laravel::once]`. Its body runs once per request, and later calls get a clone of the first result. You may put these functions in any module, such as `src/models/mod.rs`, next to your models:

```rust
use crate::models::User;

#[laravel::once]
pub async fn user_count() -> laravel::Result<u64> {
    User::query().count().await
}
```

The body runs once even when several callers ask at the same time, and the next request starts fresh. Each caller gets a clone, so the value must implement `Clone`. Return an `Arc` when the value is large. `once` remembers an error like any other result, so a failed query isn't retried until the next request.

<a name="keyed-values"></a>
### Keyed values

When the value depends on arguments, the arguments are its key, and each distinct argument gets its own value:

```rust
use crate::models::User;

#[laravel::once]
pub async fn find_user(id: i64) -> laravel::Result<Option<User>> {
    User::find(id).await
}
```

Arguments must be owned values that implement `Hash`, such as an `i64` or a `String`, not a `&str`. The function can't be generic or take `self`.

<a name="once-closures"></a>
### Once closures

To memoize a value in the middle of a function, call `laravel::once` with a closure, or `laravel::once_for` with a key and a closure that receives it:

```rust
use crate::models::User;

pub async fn find_user(id: i64) -> laravel::Result<Option<User>> {
    laravel::once_for(id, async |id| User::find(id).await).await
}
```

The closure can't capture variables, and one that does won't compile. Pass whatever the value depends on as the key instead.

<a name="adding-values"></a>
## Context values

When you're reading logs, you often want to know which tenant or user a line came from. The context can hold values like these for you. Every log line written in the context carries them, so you can find every line a tenant's request logged. A [middleware](middleware.md) is a good place to add them:

```rust
use laravel::http::{Next, middleware};
use laravel::prelude::*;

#[middleware]
pub async fn identify_tenant(request: Request, next: Next) -> Response {
    // `acme.example.com` is the `acme` tenant...
    let tenant = request.host().split('.').next().unwrap_or_default().to_owned();

    laravel::context::add("tenant", tenant);

    next.run(request).await
}
```

Adding a key again replaces its value. Any code that runs later in the request may read a value back with `get`, which returns `None` when the key has no value. You may also check for a key with `has`, and remove it with `forget`:

```rust
use laravel::context;

let tenant: Option<String> = context::get("tenant");

if context::has("tenant") {
    context::forget("tenant");
}
```

The values belong to the context, so they're gone when the request ends. A [queued job](queues.md) starts with the values of the code that dispatched it, so its log lines carry the same tenant as the request. When the job fails, its error is reported with those values and the ones the job added. [Adding context](logging.md#adding-context) in the logging guide shows how the values appear in each log format.

<a name="hidden-values"></a>
### Hidden values

For a value that only your own code needs, use `add_hidden`, which keeps the value out of the logs. Read it back with `get_hidden`, and remove it with `forget_hidden`:

```rust
use laravel::context;

context::add_hidden("plan", "pro");

let plan: Option<String> = context::get_hidden("plan");
```

<a name="spawned-tasks"></a>
## Spawned tasks

A task you spawn with `tokio::spawn` has no context, so a helper inside it panics with a message that names the helper:

```text
`laravel::url::to()` can only be used inside the application: while it handles a request or runs a command, in `Application::scope`, or in a task spawned with `laravel::task::spawn`
```

Use [`laravel::task::spawn`](tasks.md#spawned-tasks) instead. It carries the current context and tracing span into the new task:

```rust
use laravel::task;

let handle = task::spawn(async { laravel::url::to("/users") });

let url = handle.await?;
```

The task shares the context, so `once` still computes each value only once, and the task's log lines carry the values you've [added](#adding-values). If you need `tokio::spawn` itself, wrap the task's future with `Context::scope`. See [Concurrency and tasks](tasks.md) for running work concurrently and in the background.

<a name="working-outside-a-request"></a>
## Working outside a request

Code that holds the application but runs outside a request, such as a test, may enter a context with `app.scope(..)`. It boots the application if needed, then runs an async closure in a fresh context. Inside the scope, URLs start with `APP_URL`, and `once` remembers values until the scope ends.

[Application tests](testing.md#unit-and-application-tests) with an `Application` argument already run in a scope, so they may call the `find_user` function from [Keyed values](#keyed-values) directly:

```rust
use app::models::User;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_are_found_by_id(_app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    let found = app::models::find_user(user.id).await?;

    assert_eq!(found.map(|found| found.email), Some(user.email));

    Ok(())
}
```

A test without an `Application` argument has no context. If the code it calls uses these helpers, give the test an `Application` argument.
