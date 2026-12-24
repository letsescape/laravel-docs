# Error Handling

- [Introduction](#introduction)
- [Debug mode](#debug-mode)
- [Returning errors](#returning-errors)
    - [Defining your own errors](#defining-your-own-errors)
    - [Errors with their own status](#errors-with-their-own-status)
    - [Adding context](#adding-context)
- [HTTP errors](#http-errors)
    - [Aborting when a condition holds](#aborting-when-a-condition-holds)
    - [Headers](#headers)
- [Invalid input](#invalid-input)
- [Failures and expected outcomes](#failures-and-expected-outcomes)
    - [Reporting and carrying on](#reporting-and-carrying-on)
    - [Panics](#panics)
- [Error pages](#error-pages)
- [Customizing the error handler](#customizing-the-error-handler)
    - [Reporting errors](#reporting-errors)
    - [Ignoring errors by type](#ignoring-errors-by-type)
    - [Rendering errors](#rendering-errors)
    - [Adjusting every error response](#adjusting-every-error-response)
    - [Formatting JSON error responses](#formatting-json-error-responses)
    - [Keeping input out of old input](#keeping-input-out-of-old-input)
    - [Errors from packages](#errors-from-packages)
    - [Inspecting errors](#inspecting-errors)
- [Testing errors](#testing-errors)

<a name="introduction"></a>
## Introduction

When you create a new Laravel project, error handling is already configured for you. Whenever a handler returns an error (like a missing post or a failed database query), Laravel converts it into an HTTP response: JSON for API clients and an error page for browsers. When an error is a server [failure](#failures-and-expected-outcomes), Laravel also logs it so you can investigate what went wrong.

Whenever you need to customize how your application reports or renders errors, configure the error handler with `with_errors` in `src/app.rs`.

<a name="debug-mode"></a>
## Debug mode

The `APP_DEBUG` environment variable controls how much detail Laravel exposes when a server failure occurs. When `APP_DEBUG=true`, browsers receive a detailed debug page showing the error, where it happened, its chain of causes, and the incoming request, while JSON responses include the error's type, file, and line.

When `APP_DEBUG=false`, Laravel replaces failure messages with `"Server Error"` so internal messages written for your logs never leak to users. The only exception is a failure raised intentionally for clients with `abort_with` (for example, `laravel::abort_with(503, "We're upgrading. Back in a minute.")`), which includes that message in JSON responses.

New applications enable debug mode in `.env` for local development:

```ini
APP_DEBUG=true
```

> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. The debug page exposes stack traces, request data, and internal error messages to your users.

<a name="returning-errors"></a>
## Returning errors

Handlers and middleware that can fail return `laravel::Result`. Using `?`, any type that implements `std::error::Error` converts automatically into `laravel::Error`, as does an `anyhow::Error` from a library. Unless the error specifies a status code, Laravel responds with `500 Internal Server Error`:

```rust
use laravel::prelude::*;

use crate::models::User;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<User>> {
    let user = User::find_or_fail(id).await?;

    Ok(Json(user))
}
```

If the database query fails, `find_or_fail` returns a `500` error. If no user matches the given ID, it returns a `404` because `ModelNotFound` carries a [status of `404`](#errors-with-their-own-status).

When you want to return a one-off error without defining a custom error type, create one from a message with `laravel::Error::msg`:

```rust
pub fn header_row(contents: &str) -> laravel::Result<&str> {
    let Some(header) = contents.lines().next() else {
        return Err(laravel::Error::msg("the import file has no header row"));
    };

    Ok(header)
}
```

Laravel treats this error as a `500` [failure](#failures-and-expected-outcomes), logging the message while showing `"Server Error"` to users outside debug mode. If you want the message returned to the client instead, use `laravel::abort_with(500, message)`.

<a name="defining-your-own-errors"></a>
### Defining your own errors

An error type is any struct or enum that implements `std::error::Error`. New applications include the [thiserror](https://docs.rs/thiserror) crate, which derives the implementation for you. The `#[error("...")]` attribute defines the error's message and may interpolate fields by name or position:

```rust
#[derive(Debug, thiserror::Error)]
pub enum PaymentError {
    #[error("The card was declined: {reason}")]
    Declined { reason: String },

    #[error("The amount {0} is below the minimum")]
    BelowMinimum(u64),

    #[error("The receipt couldn't be saved")]
    Receipt(#[from] std::io::Error),
}
```

Adding `#[from]` lets `?` convert the inner error into your variant automatically, so an `std::io::Error` becomes `PaymentError::Receipt` and keeps the original `io::Error` as its cause:

```rust
pub fn save_receipt(path: &str, contents: &str) -> Result<(), PaymentError> {
    std::fs::write(path, contents)?;

    Ok(())
}
```

<a name="errors-with-their-own-status"></a>
### Errors with their own status

To associate an HTTP status code with an error type (like `409 Conflict` for a double booking), derive `Status` and add `#[status(..)]`. Returning that error from a handler with `?` then responds with that status:

```rust
use laravel::errors::Status;

#[derive(Debug, thiserror::Error, Status)]
#[error("This time slot is already booked")]
#[status(409)]
pub struct BookingConflict;
```

On an enum, you may give each variant its own status. Any variant without a `#[status(..)]` attribute defaults to `500`:

```rust
use laravel::errors::Status;

#[derive(Debug, thiserror::Error, Status)]
pub enum PaymentError {
    #[error("The card was declined: {reason}")]
    #[status(402)]
    Declined { reason: String },

    #[error("The amount {0} is below the minimum")]
    #[status(422)]
    BelowMinimum(u64),

    #[error("The receipt couldn't be saved")]
    Receipt(#[from] std::io::Error),
}
```

The status may be a numeric code (`402`) or a `StatusCode` constant (`StatusCode::PAYMENT_REQUIRED`).

You can't derive `Status` on an error type defined in another crate. Instead, map its status inside `with_errors` in `src/app.rs`. Mapping a type there also overrides a derived status, like one from a package:

```rust
use laravel::prelude::*;

Application::configure()
    .with_errors(|errors, _| {
        errors.status::<laravel::db::DatabaseError>(503);
    })
```

To assign a status to a single error at the point you return it, wrap it with `laravel::Error::new`:

```rust
return Err(laravel::Error::new(409, BookingConflict));
```

<a name="adding-context"></a>
### Adding context

Low-level errors such as `"No such file or directory"` rarely explain what your application was doing when they happened. To attach context for your logs, call `context` or `with_context` on any `Result`. The `ErrorContext` trait is included in the [prelude](prelude.md):

```rust
use laravel::prelude::*;

let license = tokio::fs::read_to_string("license.txt")
    .await
    .context("the license can't be read")?;

let post = Post::find_or_fail(id)
    .await
    .with_context(|| format!("the post `{id}` can't be loaded"))?;
```

The context becomes the outer message and the original error becomes its cause, so your logs read ``the post `42` can't be loaded: no such table: posts``. The error keeps its original type, caller location, and status code, so a `404` with context is still a `404` and JSON logs still report the underlying error type rather than `anyhow::Error`.

Context is meant for developers, not end users. Laravel logs and reports it and displays it on the [debug page](#debug-mode), but omits it from normal responses so you can safely include IDs or tenant names. A `404` with context still responds with `"Not Found"`. To customize the message users see, customize your [error pages](#error-pages).

<a name="http-errors"></a>
## HTTP errors

Sometimes a handler needs to stop and return an HTTP status directly (`404 Not Found` or `403 Forbidden`, for example). The `abort!` macro returns from the handler immediately using the status code and optional message you provide. For example, if your `User` model has a `banned` field, this handler hides profiles of banned users:

```rust
use laravel::prelude::*;

use crate::models::User;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<User>> {
    let user = User::find_or_fail(id).await?;

    if user.banned {
        laravel::abort!(404);
    }

    Ok(Json(user))
}
```

The status may be a number or a `StatusCode`, and the optional message accepts `format!` arguments:

```rust
laravel::abort!(StatusCode::FORBIDDEN);

laravel::abort!(409, "The name `{}` is taken.", user.name);
```

To turn an `Option::None` into an HTTP error, call `or_abort`. Its `OrAbort` trait is included in the [prelude](prelude.md):

```rust
let user = User::find(id).await?.or_abort(404)?;
```

<a name="aborting-when-a-condition-holds"></a>
### Aborting when a condition holds

You may abort conditionally with `abort_if` (which fails when the condition is `true`) and `abort_unless` (which fails when it's `false`). For example, if your `Post` model has a `user_id` field, this handler allows only the post's author to edit it:

```rust
use laravel::prelude::*;
use laravel::view::View;

use crate::models::{Post, User};

pub async fn edit(
    user: Authenticated<User>,
    Params(id): Params<i64>,
) -> laravel::Result<View> {
    let post = Post::find_or_fail(id).await?;

    laravel::abort_if(post.user_id != user.id, 403)?;

    Ok(view("posts.edit", data! { post }))
}
```

For reusable permission checks across multiple handlers, a [policy](authorization.md) is usually clearer than repeating conditions in each handler.

<a name="headers"></a>
### Headers

Any error may carry response headers, such as `Retry-After` on a `429 Too Many Requests` response, and Laravel includes them whether the error renders as JSON or HTML. The `abort` and `abort_with` functions build an `Error` without returning it immediately, so you may attach headers before returning:

```rust
return Err(laravel::abort(429).with_header("retry-after", "60"));
```

<a name="invalid-input"></a>
## Invalid input

Validation rules catch most invalid input before your handler runs. When your handler discovers a problem that rules can't express, such as an email address that has already been invited, return an `InvalidInput` error with a message for each invalid field using the `invalid!` macro:

```rust
use laravel::validation::invalid;

invalid!(email => "That email is already invited.");
```

Laravel treats `InvalidInput` as a failed [validation](validation.md#adding-errors-after-validation). For browser form submissions, Laravel redirects back to the form with the errors and old input. For API requests, Laravel responds with `422 Unprocessable Content` and a JSON payload listing each field's errors:

```json
{
    "message": "That email is already invited.",
    "errors": {
        "email": ["That email is already invited."]
    }
}
```

To learn more about defining validation rules and returning validation errors, check out the [validation guide](validation.md).

<a name="failures-and-expected-outcomes"></a>
## Failures and expected outcomes

Laravel handles errors differently depending on their HTTP status code:

- **Failures** have a `5xx` server status (`500` or `503`, for example). Laravel reports them by logging the error and passing it to your [reporters](#reporting-errors), and hides their internal message from users unless you raised the error with `abort_with`.
- **Expected outcomes** have any non-`5xx` status, usually a `4xx` client status like `404`, `403`, or `422`. Laravel doesn't report them. JSON responses include the error's message, while HTML error pages display its status.

<a name="reporting-and-carrying-on"></a>
### Reporting and carrying on

Sometimes a failure shouldn't break the entire request. For example, a product page can still render without its recommendations, even though you want to know that the recommendation service is down. Call `laravel::report` to log and report the error while your handler continues.

This handler fetches recommendations with the [HTTP client](http-client.md). If the request fails, it reports the error and renders the page with an empty list:

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::view::View;

use crate::models::Product;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<View> {
    let product = Product::find_or_fail(id).await?;

    let recommendations = client::get(format!(
        "https://recommendations.example.com/products/{id}",
    ))
        .ensure_successful()
        .await
        .and_then(|response| response.json::<Vec<serde_json::Value>>())
        .unwrap_or_else(|error| {
            laravel::report(error);

            Vec::new()
        });

    Ok(view("products.show", data! { product, recommendations }))
}
```

`laravel::report` logs the error with the request's [context](logging.md#adding-context) and passes it to your reporters. It skips expected outcomes, so `laravel::report(laravel::abort(404))` does nothing.

<a name="panics"></a>
### Panics

If a handler panics, Laravel catches the panic, [logs](logging.md#errors-and-panics) the file and line where it happened, and renders a `500` response while your application continues serving other requests. Even so, return `Result` errors for failures you anticipate and reserve panics for bugs.

<a name="error-pages"></a>
## Error pages

Requests that [want JSON](requests.md#content-negotiation), along with every request to a route in the `api` group, receive errors as JSON (`{ "message": "Not Found" }`). All other requests receive an HTML error page.

In JSON responses, `"message"` comes from the error that set the status code, whether passed to `abort!` or `abort_with`, or defined with `#[error("...")]` on an error type that [derives `Status`](#errors-with-their-own-status):

```rust
laravel::abort!(404, "That post doesn't exist.");
```

For example, returning `BookingConflict` (`409`) produces `"This time slot is already booked"`, even if you attached internal context. A missing model produces `ModelNotFound`'s message naming the model and key, while server failures return `"Server Error"` unless debug mode is enabled or you used `abort_with`.

HTML error pages display the status code and reason phrase (`"404 Not Found"` or `"503 Service Unavailable"`), whether debug mode is on or off. A `403` page displays the error's message instead so a [policy's denial](authorization.md#denying-with-a-message) can explain why access was refused. When debug mode is on, server failures render the debug page instead.

To customize your error pages, create a [view](views.md) named after the status code, like `resources/views/errors/404.html`. You may also create fallback views at `errors/4xx.html` and `errors/5xx.html` for any status without a dedicated view. Each view receives `status` and `message`:

```html
{% extends "layouts.app" %}

{% block content %}
    <h1>{{ status }}</h1>
    <p>{{ message }}</p>
{% endblock %}
```

If your application uses [Inertia](inertia.md), you may render errors with a frontend page component instead. Return the component's name from your `HandleInertiaRequests` middleware's `error_page` method. The component receives an `error` prop holding `status` and `message`, along with your shared props. New applications include an `Error` page component you can customize:

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
```

To learn more about setting titles and other metadata on error pages, check out the head metadata guide's section on [error pages](head.md#error-pages).

<a name="customizing-the-error-handler"></a>
## Customizing the error handler

To customize how your application reports and renders errors, call `with_errors` in `src/app.rs`. Its closure receives the `Errors` builder and your application's configuration, so you may conditionally register reporters when an error tracker's key is configured:

```rust
use laravel::prelude::*;

Application::configure()
    .with_errors(|errors, config| {
        // ...
    })
```

<a name="reporting-errors"></a>
### Reporting errors

Laravel logs every server failure automatically. To also send failures of a specific type to an external service, register a reporter for that type inside `with_errors`:

```rust
errors.report(|error: &PaymentError| {
    // Send the error to your error tracker...
});
```

To report every failure regardless of its type, use `report_all`. Its closure receives `laravel::Error`, which you may [inspect](#inspecting-errors):

```rust
errors.report_all(|error| {
    // Send every failure to your error tracker...
});
```

By default, Laravel captures stack traces only when `APP_DEBUG=true`. If your error reporter needs stack traces in production, enable `capture_backtraces` inside `with_errors` and read the frames with `error.frames()`:

```rust
errors
    .capture_backtraces(true)
    .report_all(|error| {
        let frames = error.frames();

        // ...
    });
```

Laravel captures backtraces only for `5xx` failures and caught panics, skips `4xx` client errors, and keeps stack traces out of HTTP responses while `APP_DEBUG=false`. To include source file names and line numbers in release builds, add `debug = "line-tables-only"` under `[profile.release]` in your `Cargo.toml`.

On Laravel Cloud, turning on error monitoring for an environment sets the `LARAVEL_CLOUD_ERROR_MONITORING` variable, which turns `capture_backtraces` on without any change to your application. It also sends every reported failure to the environment's Issues page, with its stack trace and what was running: a request's method, URL, route, and headers, or a command's name and command line.

<a name="ignoring-errors-by-type"></a>
### Ignoring errors by type

To keep expected failures out of your logs and reporters, ignore their type with `dont_report`. For example, an application that already retries failed calls to a partner API might ignore [HTTP client](http-client.md) errors:

```rust
use laravel::http::client;

errors.dont_report::<client::Error>();
```

Ignored errors still render responses as usual.

<a name="rendering-errors"></a>
### Rendering errors

To render a specific error type your own way, register a renderer with `render`. Your closure receives the error, the request, and the error's status code, and returns `Option<Response>`. Returning `None` falls back to Laravel's default rendering.

Laravel sends whatever response your renderer returns, so include the status code or the response will be `200 OK`. Check `request.wants_json()` when your renderer serves both API clients and browsers. For example, this renderer returns the decline reason as JSON for API clients and renders an [Inertia page](inertia.md#rendering-an-error-as-a-page) for browsers:

```rust
use laravel::inertia::props;
use serde_json::json;

errors.render(|error: &PaymentError, request, status| {
    let PaymentError::Declined { reason } = error else {
        return None;
    };

    if request.wants_json() {
        let body = json!({
            "message": error.to_string(),
            "reason": reason,
        });

        return Some((status, Json(body)).into_response());
    }

    let page = request
        .inertia()?
        .render("Billing/CardDeclined", props! { reason => reason });

    Some((status, page).into_response())
});
```

If your application uses Inertia, you may also use `render` with `TokenMismatch` to redirect users back to their form with a message when a CSRF token expires. To learn more, check out the Inertia guide's section on [expired pages](inertia.md#expired-pages).

<a name="adjusting-every-error-response"></a>
### Adjusting every error response

To modify every rendered error response, register a callback with `respond`. It receives the rendered `Response`, the error, and the request, and returns the response to send. For example, this responder prevents browsers and proxies from caching error pages:

```rust
errors.respond(|response, _error, _request| {
    response.with_header("cache-control", "no-store")
});
```

<a name="formatting-json-error-responses"></a>
### Formatting JSON error responses

If your API requires every error to follow a shared schema (such as RFC 7807 Problem Details), use `respond` with `errors::public_message` and `response.with_body`. Calling `public_message` gives you the client-safe message without developer context or internal failure details outside debug mode, and `with_body` replaces the body while keeping the status code and headers such as `Retry-After`:

```rust
use laravel::errors;
use laravel::validation::InvalidInput;
use serde_json::json;

errors.respond(|response, error, request| {
    if !request.expects_json() {
        return response;
    }

    let status = response.status();

    let mut body = json!({
        "type": "about:blank",
        "title": status.canonical_reason().unwrap_or("Error"),
        "status": status.as_u16(),
        "detail": errors::public_message(error),
    });

    if let Some(invalid) = error.downcast_ref::<InvalidInput>() {
        body["errors"] = json!(invalid);
    }

    response
        .with_body(Json(body))
        .with_header("content-type", "application/problem+json")
});
```

To inspect or reformat rendered errors only on specific routes, call `response.error()` inside a route middleware. It returns `Some(&laravel::Error)` when the error handler rendered the response, and `None` for normal responses. Unmatched `404` and `405` requests skip route middleware, so prefer `errors.respond` when you want one format across your entire API.

<a name="keeping-input-out-of-old-input"></a>
### Keeping input out of old input

When an invalid form redirects back, Laravel flashes the submitted fields to the session as [old input](validation.md#errors-and-old-input). Laravel never flashes `password`, `password_confirmation`, or `current_password`. To exclude additional sensitive fields, list them with `dont_flash`, using "dot" notation for nested fields:

```rust
errors.dont_flash(["ssn", "card.number", "card.cvc"]);
```

<a name="errors-from-packages"></a>
### Errors from packages

Packages configure their own errors through `app.errors()` in their service provider's `register` method, using the same `Errors` builder as `with_errors`. Your application's `with_errors` runs after every service provider, so your status mappings override a package's for the same error type, and your renderers run first (returning `None` falls back to the package's renderer). To learn more about registering errors in a package, check out the package development guide's section on [errors](packages.md#errors).

<a name="inspecting-errors"></a>
### Inspecting errors

Inside reporters, responders, and tests, you may inspect a `laravel::Error` with these methods:

| Method | Returns |
| --- | --- |
| `status()` | Its status code (for example, `StatusCode::PAYMENT_REQUIRED`). |
| `is::<PaymentError>()` | Whether it's a `PaymentError`. |
| `downcast_ref::<PaymentError>()` | The underlying `PaymentError`, if it is one. |
| `chain()` | Its context messages, followed by the error and its causes. |
| `location()` | Where it was created (for example, `src/http/handlers/orders.rs:42:31`). |
| `frames()` | Structured stack `Frame` values (`function`, `file`, `line`, `column`, `in_app`), most recent call first, or a single frame from `location()`. |

<a name="testing-errors"></a>
## Testing errors

In [HTTP tests](testing.md), each response retains the error it was rendered from, so you may assert directly on error types rather than matching HTML text. Use `assert_error` to check the rendered error's type, `assert_reported` and `assert_not_reported` to check whether a specific error type was reported (including via `laravel::report`), and `assert_nothing_reported` to verify that no failures were reported at all:

```rust
use laravel::http::client;
use laravel::model::create;
use laravel::testing::prelude::*;

use crate::models::Product;

#[laravel::test]
async fn a_declined_card_is_a_payment_error(app: Application) {
    app.post("/checkout")
        .await
        .assert_payment_required()
        .assert_error::<PaymentError>()
        .assert_nothing_reported();
}

#[laravel::test]
async fn products_show_without_recommendations(app: Application) -> laravel::Result<()> {
    let product = create!(Product { name: "Desk lamp" }).await?;

    let _http = client::fake()
        .with("recommendations.example.com/*", client::failed_connection());

    app.get(format!("/products/{}", product.id))
        .await
        .assert_ok()
        .assert_reported::<client::Error>();

    Ok(())
}
```
