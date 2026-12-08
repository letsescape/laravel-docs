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
    - [Keeping input out of old input](#keeping-input-out-of-old-input)
    - [Errors from packages](#errors-from-packages)
    - [Inspecting errors](#inspecting-errors)
- [Testing errors](#testing-errors)

<a name="introduction"></a>
## Introduction

Every application runs into errors: a user asks for a post that doesn't exist, a visitor opens a page they aren't allowed to see, or the database stops answering. When you create a Laravel project, error handling for all of these is already set up. Return an error from a handler, and Laravel renders it as a response: JSON for clients that expect JSON, and an error page for everyone else. When the error is a [failure](#failures-and-expected-outcomes), such as a lost database connection, Laravel also logs it, so you can find out what went wrong.

To change how your application reports and renders errors, call `with_exceptions` in `src/app.rs`, as [Customizing the error handler](#customizing-the-error-handler) describes.

<a name="debug-mode"></a>
## Debug mode

The `APP_DEBUG` environment variable decides how much detail a failure shows. With `APP_DEBUG=true`, a failure renders a detailed page with the error, where it happened, the errors that caused it, and the request, and JSON responses gain the error's type, file, and line. Without debug mode, a failure's message shows as "Server Error", so a message written for your logs never reaches your users. Only a failure you raise for your users with `abort_with`, such as `laravel::abort_with(503, "We're upgrading. Back in a minute.")`, shows its message, and only as JSON.

New applications set `APP_DEBUG` to `true` in their `.env` file for local development:

```ini
APP_DEBUG=true
```

> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. The debug page shows your users stack traces, request data, and error messages written for your logs.

<a name="returning-errors"></a>
## Returning errors

Handlers and middleware that can fail return `laravel::Result`. With `?`, any type that implements `std::error::Error` converts into Laravel's `Error`, and so does an `anyhow::Error` from a library. Unless the error has a status of its own, the response is a `500 Internal Server Error`:

```rust
use laravel::prelude::*;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<User>> {
    let user = User::find_or_fail(id).await?;

    Ok(Json(user))
}
```

When the database fails, `find_or_fail` returns from the handler with a `500`. When there's no such user, it returns a `404`, because its `ModelNotFound` error [has that status](#errors-with-their-own-status).

<a name="defining-your-own-errors"></a>
### Defining your own errors

An error type is a struct or an enum that implements `std::error::Error`. New applications depend on the [thiserror](https://docs.rs/thiserror) crate, which derives the implementation for you. `#[error("...")]` sets the error's message, which may include the error's fields by name or by position:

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

`#[from]` lets `?` convert the field's type into the variant, so an `io::Error` becomes `PaymentError::Receipt`, with the `io::Error` as its cause.

<a name="errors-with-their-own-status"></a>
### Errors with their own status

To give an error type a status, such as `409` for a conflicting booking, derive `Status` and add `#[status(..)]`. A handler that returns the error with `?` then responds with that status:

```rust
use laravel::exceptions::Status;

#[derive(Debug, thiserror::Error, Status)]
#[error("This time slot is already booked")]
#[status(409)]
pub struct BookingConflict;
```

On an enum, give each variant its own status. A variant without one is a `500`:

```rust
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

The status may be a number, such as `402`, or a `StatusCode`, such as `StatusCode::PAYMENT_REQUIRED`.

You can't derive `Status` on an error type from another crate. To give one a status, map the type in `src/app.rs`. A mapping also overrides a derived status, such as a package's:

```rust
Application::configure()
    .with_exceptions(|exceptions, _| {
        exceptions.status::<laravel::db::sqlx::Error>(503);
    })
```

To give one error a status at the place you return it, wrap it with `Error::new`:

```rust
return Err(laravel::Error::new(409, BookingConflict));
```

<a name="adding-context"></a>
### Adding context

An error such as "No such file or directory" doesn't say what your application was doing. To record what it was doing, call `context` on the `laravel::Error`:

```rust
let post = Post::find_or_fail(id)
    .await
    .map_err(|error| error.context(format!("the post `{id}` can't be loaded")))?;
```

The context becomes the error's message, and the earlier message becomes its cause, so your logs read ``the post `42` can't be loaded: no such table: posts``. The error keeps its type and its status, so a `404` with context is still a `404`. Context that you add with anyhow's `Context` trait works the same way.

Context is for you, not your users. Laravel logs and reports it, and the [debug page](#debug-mode) shows it, but responses leave it out, so it may name IDs and tenants. A `404` with context still tells the user "Not Found". To write a message for users, see [Error pages](#error-pages).

<a name="http-errors"></a>
## HTTP errors

Sometimes a handler has to tell the client "that page doesn't exist" or "you're not allowed to do that". The `abort!` macro returns from the handler right away, with a status and an optional message. Say your `User` has a `banned` field. This handler hides the profiles of banned users:

```rust
use laravel::prelude::*;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<User>> {
    let user = User::find_or_fail(id).await?;

    if user.banned {
        laravel::abort!(404);
    }

    Ok(Json(user))
}
```

The status may be a number or a `StatusCode`. The message takes the same arguments as `format!`:

```rust
laravel::abort!(StatusCode::FORBIDDEN);

laravel::abort!(409, "The name `{}` is taken.", user.name);
```

To turn a missing value into an HTTP error, call `or_abort`. Its `OrAbort` trait is in the [prelude](prelude.md):

```rust
let user = User::find(id).await?.or_abort(404)?;
```

<a name="aborting-when-a-condition-holds"></a>
### Aborting when a condition holds

`abort_if` returns an error when a condition is true, and `abort_unless` returns one when it's false. Say your `Post` has a `user_id` field. This handler lets only a post's author edit it:

```rust
use laravel::auth::Authenticated;
use laravel::prelude::*;
use laravel::view::View;

pub async fn edit(user: Authenticated<User>, Params(id): Params<i64>) -> laravel::Result<View> {
    let post = Post::find_or_fail(id).await?;

    laravel::abort_if(post.user_id != user.id, 403)?;

    Ok(view("posts.edit", data! { post }))
}
```

To check whether a user may do something, a [policy](authorization.md) usually reads better than a condition in the handler.

<a name="headers"></a>
### Headers

Any error may carry headers, such as `Retry-After` on a `429`. Laravel sends them whether it renders the error as JSON or as a page. The `abort` and `abort_with` functions build the same error as `abort!` without returning it, so you may add headers first:

```rust
use laravel::http::header;

return Err(laravel::abort(429).with_header(header::RETRY_AFTER, "60"));
```

<a name="invalid-input"></a>
## Invalid input

Validation rules reject most invalid input before your handler runs. When your handler finds a problem that the rules can't check, such as an email address that's already invited, return an `InvalidInput` error with a message for each field that's wrong. The `invalid!` macro builds the error and returns it:

```rust
use laravel::validation::invalid;

invalid!(email => "That email is already invited.");
```

Laravel handles the error as a failed [validation](validation.md#adding-errors-after-validation). A browser form redirects back with the errors and its old input. Any other request gets a `422 Unprocessable Content`, and a JSON client gets a `message` with the messages for each field:

```json
{
    "message": "That email is already invited.",
    "errors": {
        "email": ["That email is already invited."]
    }
}
```

<a name="failures-and-expected-outcomes"></a>
## Failures and expected outcomes

Laravel treats an error according to its status:

- A **failure** has a server status, such as `500` or `503`. Laravel reports it, which means it logs the failure and passes it to your [reporters](#reporting-errors). It hides the failure's message from users, unless you raised the failure with `abort_with`.
- An **expected outcome** has any other status, usually a client status such as `404`, `403`, or the `422` of invalid input. Laravel doesn't report it. A JSON response shows its message, and an error page shows its status.

Each report includes where the error happened: the `?` that converted it, or the `abort` that created it.

<a name="reporting-and-carrying-on"></a>
### Reporting and carrying on

Sometimes a failure shouldn't fail the whole request. A product page can still render without its recommendations, but someone should know that the recommendation service is down. `laravel::report` reports an error, and your code carries on.

This handler fetches recommendations with the [HTTP client](http-client.md). When the request fails, it reports the error and renders the page without recommendations:

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::view::View;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<View> {
    let product = Product::find_or_fail(id).await?;

    let recommendations = client::get(format!("https://recommendations.example.com/products/{id}"))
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

Laravel logs the error with the request's [context](logging.md#adding-context) and passes it to your reporters. It doesn't report expected outcomes, so `laravel::report(laravel::abort(404))` does nothing.

<a name="panics"></a>
### Panics

When a handler panics, Laravel catches the panic and renders a `500`, as it does for a returned failure. It [logs](logging.md#errors-and-panics) the panic with the file and line where it happened, and your application carries on serving other requests. Still, return errors for failures you expect, and keep panics for bugs.

<a name="error-pages"></a>
## Error pages

Requests that [expect JSON](requests.md#content-negotiation), and every request to a route in the `api` group, get errors as JSON, such as `{ "message": "Not Found" }`. Every other request gets an error page.

A JSON response's message is the message of the error that set its status. You may write that message with `abort!` or `abort_with`, or with the `#[error("...")]` of an error type that [has its own status](#errors-with-their-own-status):

```rust
laravel::abort!(404, "That post doesn't exist.");
```

A `BookingConflict` [with a `409` status](#errors-with-their-own-status) gives the JSON message "This time slot is already booked", even with context added. A missing row gives the message of `ModelNotFound`, which names the model and the key. A failure gives "Server Error" unless debug mode is on or you raised it with `abort_with`.

An error page shows the status and its reason, such as "404 Not Found" or "419 Page Expired", whether debug mode is on or off. A `403` page shows the error's message instead, so a [policy's denial](authorization.md#denying-with-a-message) can tell the user why. With debug mode on, a failure renders the debug page instead.

To give your error pages your application's look, add a [view](views.md) named for a status, such as `resources/views/errors/404.html`. You may also add a view for a whole class of statuses, `errors/4xx.html` or `errors/5xx.html`, which renders when no view matches the exact status. The view receives the `status` and the `message` that the built-in page shows:

```html
{% extends "layouts.app" %}

{% block content %}
    <h1>{{ status }}</h1>
    <p>{{ message }}</p>
{% endblock %}
```

An [Inertia](inertia.md) application may render errors as a page component instead. Return the component's name from your `HandleInertiaRequests` middleware's `error_page` method. The component receives the `status` and `message` props, along with your shared props. The application skeleton includes an `Error` page that you may customize:

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
```

The error page replaces error views on every route that runs your Inertia middleware. To keep the error views of a server-rendered route, [exclude](middleware.md#excluding-middleware) the middleware from it with `without_middleware::<HandleInertiaRequests>()`. To give error pages a title and other metadata, see [Head metadata](head.md#error-pages).

<a name="customizing-the-error-handler"></a>
## Customizing the error handler

You configure error handling in `src/app.rs` with `with_exceptions`. Its closure receives the `Exceptions` builder and your application's configuration, so you may, for example, register a reporter only when an error tracker's key is set:

```rust
Application::configure()
    .with_exceptions(|exceptions, config| {
        // ...
    })
```

The examples in the rest of this section go inside this closure.

<a name="reporting-errors"></a>
### Reporting errors

Laravel logs every failure. To also send failures of one type somewhere else, such as an error tracker, register a reporter for that type:

```rust
exceptions.report(|error: &PaymentError| {
    // Send the error to your error tracker...
});
```

To report every failure, whatever its type, use `report_all`. It receives Laravel's `Error`, which you may [inspect](#inspecting-errors):

```rust
exceptions.report_all(|error| {
    // Send every failure to your error tracker...
});
```

If your error tracker integrates with `tracing`, as Sentry does, you don't need a reporter. Laravel logs every failure at the `error` level, so [adding the tracker's layer](logging.md#sentry) is enough.

<a name="ignoring-errors-by-type"></a>
### Ignoring errors by type

To keep failures that you expect and handle elsewhere out of your logs and reporters, ignore their type. For example, an application that retries failed calls to a partner's API may ignore the [HTTP client's](http-client.md) errors:

```rust
use laravel::http::client;

exceptions.dont_report::<client::Error>();
```

Ignored errors still render as usual.

<a name="rendering-errors"></a>
### Rendering errors

To render errors of a type your own way, register a renderer for the type. The renderer receives the error, the request, and the error's status. It returns any response, or `None` to fall back to the default rendering.

Laravel sends the renderer's response as it is, so include the status, or the response is a `200`. Your renderer also decides between JSON and a page, so check `expects_json` if it serves both. This renderer gives JSON clients the reason a card was declined, and renders an [Inertia page](inertia.md#rendering-an-error-as-a-page) for browsers:

```rust
use laravel::inertia::props;

exceptions.render(|error: &PaymentError, request, status| {
    let PaymentError::Declined { reason } = error else {
        return None;
    };

    if request.expects_json() {
        return Some((status, Json(json!({ "message": error.to_string(), "reason": reason }))).into_response());
    }

    let page = request.inertia()?.render("Billing/CardDeclined", props! { reason => reason });

    Some((status, page).into_response())
});
```

<a name="adjusting-every-error-response"></a>
### Adjusting every error response

To change every rendered error response, use `respond`. It receives the rendered response, the error, and the request, and returns the response to send. This responder keeps browsers and proxies from caching error responses, so a page that failed once doesn't keep showing its error after you fix it:

```rust
use laravel::http::{HeaderValue, header};

exceptions.respond(|mut response, _error, _request| {
    response.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));

    response
});
```

An Inertia application may also use a responder to send users whose page expired back to the form with a message, instead of showing the `419` page. See [Expired pages](inertia.md#expired-pages).

<a name="keeping-input-out-of-old-input"></a>
### Keeping input out of old input

When an invalid form redirects back, Laravel flashes its input to the session as [old input](validation.md#errors-and-old-input). It never flashes `password`, `password_confirmation`, or `current_password`. To keep other sensitive fields out of the session, list them with `dont_flash`. Use dots for nested fields:

```rust
exceptions.dont_flash(["ssn", "card.number", "card.cvc"]);
```

<a name="errors-from-packages"></a>
### Errors from packages

Packages configure their own errors through `app.exceptions()` in their service provider's `register` method. It's the same `Exceptions` builder that `with_exceptions` gives you. Your application's `with_exceptions` runs after every provider, so your status mappings win for the same error type, and your renderers run before a package's. A renderer of yours may return `None` to leave the error to the package. See [Package development](packages.md#errors).

<a name="inspecting-errors"></a>
### Inspecting errors

In renderers, reporters, and tests, you may look inside an `Error`:

| Method | Returns |
| --- | --- |
| `status()` | Its status, such as `StatusCode::PAYMENT_REQUIRED`. |
| `is::<PaymentError>()` | Whether it's a `PaymentError`. |
| `downcast_ref::<PaymentError>()` | The `PaymentError`, if it is one. |
| `chain()` | Its context, then the error and the errors that caused it. |
| `location()` | Where it was made, such as `src/http/handlers/orders.rs:42:31`. |

<a name="testing-errors"></a>
## Testing errors

In [HTTP tests](testing.md), a response keeps the error it was rendered from, so you may assert on the error itself rather than the page. Say your `/checkout` handler returns `PaymentError::Declined` for a declined card. `assert_error` checks the error's type, `assert_reported` checks that the request reported an error of a type, including with `laravel::report`, and `assert_nothing_reported` checks that it reported none:

```rust
use laravel::http::client;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn a_declined_card_is_a_payment_error(app: Application) {
    app.post("/checkout")
        .await
        .assert_status(402)
        .assert_error::<PaymentError>()
        .assert_nothing_reported();
}

#[laravel::test]
async fn products_show_without_recommendations(app: Application) -> laravel::Result<()> {
    let product = create!(Product { name: "Desk lamp" }).await?;
    let _http = client::fake().with("recommendations.example.com/*", client::failed_connection());

    app.get(format!("/products/{}", product.id))
        .await
        .assert_ok()
        .assert_reported::<client::Error>();

    Ok(())
}
```
