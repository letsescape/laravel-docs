# URL Generation

- [Introduction](#introduction)
- [Configuration](#configuration)
- [URLs for routes](#urls-for-routes)
    - [Route parameters](#route-parameters)
    - [Domain parameters](#domain-parameters)
    - [Models and your own types](#models-and-your-own-types)
- [URLs for paths](#urls-for-paths)
    - [Package assets](#package-assets)
- [The current URL](#the-current-url)
- [Signed URLs](#signed-urls)
    - [Validating signed route requests](#validating-signed-route-requests)
    - [Responding to invalid signed routes](#responding-to-invalid-signed-routes)

<a name="introduction"></a>
## Introduction

Your application links to itself all the time: a "View post" link in a template, a `Location` header in an API response, an unsubscribe link in an email, a redirect after a form submission. The `laravel::url` module builds these links as absolute URLs.

<a name="configuration"></a>
## Configuration

During a request, URLs start with the scheme and host the request arrived with. A [queued job](queues.md) or a [console command](console.md) has no request, so its URLs start with `APP_URL` instead. Set it to your application's public URL, or the links in emails that your jobs send point to `http://localhost`:

```ini
APP_URL=https://example.com
```

<a name="urls-for-routes"></a>
## URLs for routes

Routes in Laravel don't have names. Instead, you generate a route's URL from its handler with `url::route`. When you change the route's URI, every link follows it, and when you rename or remove the handler, every link to it fails to compile. For a route registered as `route.get("/users/{user}", users::show)`, a handler may link to user `1` like this:

```rust
use laravel::url;

let url = url::route(users::show, 1)?; // "http://example.com/users/1"
```

`route` returns a `laravel::Result`, because the handler might not handle any route, or a parameter might be missing. In a handler, `?` turns the failure into an [error](errors.md) response.

Templates can't name a Rust function, so they name the handler's path instead: `{{ route("users::show", user) }}`. See [Templates](templates.md#urls). To redirect to a route, return [`Redirect::route`](responses.md#redirecting-to-routes), which takes the same parameters.

<a name="route-parameters"></a>
### Route parameters

Parameters fill the route's `{placeholders}` in order. Pass a single value, a tuple of values, or `()` when the route has none. You may also pass parameters by name, and any named parameter that doesn't match a placeholder goes into the query string:

```rust
url::route(home::show, ())?;                                 // "http://example.com"
url::route(users::show, 1)?;                                 // "http://example.com/users/1"
url::route(comments::show, (1, 2))?;                         // "http://example.com/posts/1/comments/2"
url::route(users::index, [("page", 2)])?;                    // "http://example.com/users?page=2"
url::route(users::show, [("user", "1"), ("tab", "posts")])?; // "http://example.com/users/1?tab=posts"
```

To leave out trailing [optional parameters](routing.md#optional-parameters), don't pass them. A `None` leaves out its parameter too, so you may pass along the `Option` values your handler received. For a route at `/archive/{year?}/{month?}`:

```rust
url::route(archive::show, ())?;                 // "http://example.com/archive"
url::route(archive::show, (2026, 10))?;         // "http://example.com/archive/2026/10"
url::route(archive::show, (2026, None::<u8>))?; // "http://example.com/archive/2026"
```

<a name="domain-parameters"></a>
### Domain parameters

A route in a [domain group](routing.md#domain-routing) takes the URL's host from its domain. Always pass the domain's parameters, because Laravel never takes them from the current request. Positional parameters fill the domain first, then the path. For a route at `/users/{user}` in a `{account}.example.com` group:

```rust
url::route(users::show, ("acme", 42))?;                          // "http://acme.example.com/users/42"
url::route(users::show, [("account", "acme"), ("user", "42")])?; // "http://acme.example.com/users/42"
```

<a name="models-and-your-own-types"></a>
### Models and your own types

You'll often link to a [model](models.md), so you may pass the model itself. It fills the parameter with its key, with the field its `route_key` names, or with the field the placeholder names, such as the slug for `{post:slug}`. This API handler returns a post with a link to its comments:

```rust
use laravel::prelude::*;
use laravel::url;

pub async fn show(post: Post) -> laravel::Result<Json<serde_json::Value>> {
    Ok(Json(json!({
        "title": post.title,
        "comments_url": url::route(comments::index, &post)?, // "http://example.com/posts/42/comments"
    })))
}
```

Strings, integers, UUIDs, and ULIDs work as parameters too. To pass another type of your own, implement `RouteParam`:

```rust
use laravel::url::{self, RouteParam};

pub struct Slug(pub String);

impl RouteParam for Slug {
    fn to_route_param(&self) -> String {
        self.0.clone()
    }
}

let url = url::route(posts::show, &Slug("hello-world".to_owned()))?; // "http://example.com/posts/hello-world"
```

<a name="urls-for-paths"></a>
## URLs for paths

For a page that isn't a route of yours, such as a static file, `url::to` turns a path into an absolute URL. A full URL, such as `https://laravel.com`, comes back unchanged:

```rust
use laravel::url;

let url = url::to("/about"); // "http://example.com/about"
```

<a name="package-assets"></a>
### Package assets

A [package](packages.md#assets) may serve its own CSS, JavaScript, and images. `vendor_asset` generates the URL of one of those files, with a hash of the file in the query string. The URL changes whenever the file does, so browsers never use a stale copy:

```rust
let url = url::vendor_asset("inspire", "inspire.css"); // "http://example.com/vendor/inspire/inspire.css?id=34b6aba934cd2bfe"
```

<a name="the-current-url"></a>
## The current URL

The request knows its own URL. A handler may read it with `url` or `full_url`, and the [session](session.md) remembers the last page the user visited:

```rust
use laravel::prelude::*;

pub async fn show(request: Request, session: Session) -> String {
    let current = request.url();            // "http://example.com/users"
    let with_query = request.full_url();    // "http://example.com/users?page=2"
    let previous = session.previous_url();  // Some("http://example.com/dashboard")

    // ...
}
```

To link to the current page with one query parameter changed, such as a sort order, see [Requests](requests.md#request-path-host-and-method). To redirect the user to the page they came from, return [`Redirect::back()`](responses.md#redirecting-back).

<a name="signed-urls"></a>
## Signed URLs

Some links act on the user's behalf without asking them to log in, such as an unsubscribe link in a newsletter. Anyone who receives the link may change the user ID in it, so you need to know that the URL is the one you created. A signed URL carries a signature in its query string, and changing any part of the URL breaks the signature.

To create a signed URL, use `signed_route`. It takes the same parameters as `route`:

```rust
use laravel::url;

let url = url::signed_route(newsletter::unsubscribe, 1)?; // "http://example.com/unsubscribe/1?signature=…"
```

For a link that should stop working after a while, such as an invoice download, use `temporary_signed_route`. Give it a span from now, or the [moment](time.md) when the link expires:

```rust
use laravel::prelude::*;
use laravel::url;

let url = url::temporary_signed_route(invoices::download, 30.minutes(), 42)?;
```

Laravel signs URLs with your application's `APP_KEY`, so signing fails without one. Signed URLs use the `signature` and `expires` query parameters, so don't give your own parameters those names.

<a name="validating-signed-route-requests"></a>
### Validating signed route requests

To reject requests without a valid signature, assign the `ValidateSignature` [middleware](middleware.md#assigning-middleware-to-routes) to the route in your route file. It responds with a `403` when the signature is missing, wrong, or expired:

```rust
use laravel::http::middleware::ValidateSignature;

route.get("/unsubscribe/{user}", newsletter::unsubscribe).middleware(ValidateSignature::new());
```

You may also check the signature yourself in a handler, with the request's `has_valid_signature` method:

```rust
use laravel::prelude::*;

pub async fn unsubscribe(request: Request) -> laravel::Result<Redirect> {
    laravel::abort_unless(request.has_valid_signature(), 403)?;

    // Unsubscribe the user...

    Ok(Redirect::to("/"))
}
```

> [!WARNING]
> The signature covers the URL, not the request body. A form or JSON field with the same name as a query parameter replaces it in `request.input`, so read signed values from route parameters or with `request.query`.

Some email providers add tracking parameters, such as `utm_source`, to every link, which breaks the signature. To let the middleware ignore them on one route, list them with `ignore`:

```rust
ValidateSignature::new().ignore(["utm_source", "utm_campaign"])
```

To ignore them on every signed URL, list them in `APP_SIGNED_URL_IGNORE` instead. `has_valid_signature` ignores them too:

```ini
APP_SIGNED_URL_IGNORE=utm_source,utm_campaign,fbclid
```

Anyone may change an ignored parameter, so don't trust its value.

If your application runs behind a load balancer that terminates TLS, [trust the load balancer](middleware.md#trusting-proxies). Otherwise every request appears to arrive over `http`, and a URL signed for `https` fails its check.

<a name="responding-to-invalid-signed-routes"></a>
### Responding to invalid signed routes

When someone opens a signed link that has expired or been changed, they see the generic `403` error page. The error is an `InvalidSignature`: `InvalidSignature::Expired` when a temporary link has run out, and `InvalidSignature::Incorrect` otherwise. To offer a fresh link instead, register a [renderer](errors.md#rendering-errors) in `src/app.rs`:

```rust
use laravel::url::InvalidSignature;

.with_exceptions(|exceptions, _| {
    exceptions.render(|invalid: &InvalidSignature, _request, status| {
        (*invalid == InvalidSignature::Expired).then_some((status, "This link has expired. Please request a new one."))
    });
})
```
