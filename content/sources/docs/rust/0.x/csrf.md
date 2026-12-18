# CSRF Protection

- [Introduction](#introduction)
- [How Laravel protects your application](#how-laravel-protects-your-application)
- [Sending the token](#sending-the-token)
    - [Forms](#forms)
    - [JavaScript and Inertia](#javascript-and-inertia)
- [Excluding URIs from protection](#excluding-uris-from-protection)
- [Accepting requests from subdomains](#accepting-requests-from-subdomains)

<a name="introduction"></a>
## Introduction

Cross-site request forgery (CSRF) is an attack in which another website makes a logged-in user's browser send a request to your application. For example, imagine your application has a `/user/email` route that accepts a `POST` request to change the user's email address. Without protection, a malicious site could include a form that posts the attacker's own email address to that route, and submit it as soon as the page loads:

```html
<form action="https://your-application.com/user/email" method="POST">
    <input type="email" name="email" value="malicious-email@example.com">
</form>

<script>
    document.forms[0].submit();
</script>
```

The user's browser sends their session cookie along with the request. So if the attacker lures one of your users to that page, your application changes the user's email address to the attacker's.

Laravel protects your application from these requests by default. The `web` [middleware group](middleware.md#middleware-groups) includes a middleware that checks every request except `GET`, `HEAD`, and `OPTIONS` requests. Since those three methods are never checked, make sure your routes that respond to them don't change any data.

<a name="how-laravel-protects-your-application"></a>
## How Laravel protects your application

The `PreventRequestForgery` middleware in the `web` group checks each request in two steps:

1. If the browser's `Sec-Fetch-Site` header says the request comes from your application's own origin, the middleware lets it through. Modern browsers send this header over HTTPS, so this step covers nearly every request from your own pages.
2. Otherwise, the request must carry the CSRF token stored in the user's [session](session.md). If the token is missing or doesn't match, the middleware rejects the request with a `403` response carrying an `X-CSRF-Error: token-mismatch` header.

Another site can't read your user's token, so it can't forge a request that carries it. Laravel also changes the token each time the user logs in or out.

If your application uses [Inertia](inertia.md), you may send users back to their form with a message instead of showing them the `403` page. To learn more, check out the Inertia guide's section on [expired pages](inertia.md#expired-pages).

<a name="sending-the-token"></a>
## Sending the token

Most requests from your own pages pass the `Sec-Fetch-Site` check, so `PreventRequestForgery` never needs to look at their CSRF token. However, older browsers don't send the `Sec-Fetch-Site` header, and no browser sends it over plain HTTP, so those requests must carry the token instead. To make sure every request works, send the CSRF token from all of your forms and JavaScript requests.

<a name="forms"></a>
### Forms

An HTML form sends the token in a hidden `_token` field. You don't need to write the field yourself. In a [view](templates.md#forms-and-csrf), call `csrf_field()` inside the form, and Laravel renders the hidden field with the current token:

```html
<form method="POST" action="/profile">
    {{ csrf_field() }}

    <!-- Renders <input type="hidden" name="_token" value="..."> -->
</form>
```

<a name="javascript-and-inertia"></a>
### JavaScript and Inertia

JavaScript requests usually need no extra work. On every response from a route in the `web` group, the `PreventRequestForgery` middleware puts the CSRF token in an `XSRF-TOKEN` cookie. HTTP clients such as Axios, and the [Inertia](inertia.md) client, read that cookie and automatically send its value back in an `X-XSRF-TOKEN` header.

Some clients, such as the browser's built-in `fetch`, don't read the cookie. For those, send the token in an `X-CSRF-TOKEN` header instead. First, render the token in a `<meta>` tag in your layout view with `csrf_token()`:

```html
<meta name="csrf-token" content="{{ csrf_token() }}">
```

Then read the tag each time you send a request, rather than once when the page loads, because the token changes when the user logs in:

```js
fetch("/messages", {
    method: "POST",
    headers: {
        "Content-Type": "application/json",
        "X-CSRF-TOKEN": document.querySelector('meta[name="csrf-token"]').content,
    },
    body: JSON.stringify({ body: "Hello!" }),
});
```

<a name="excluding-uris-from-protection"></a>
## Excluding URIs from protection

Sometimes you may need to exclude a few URIs from CSRF protection. For example, if you process payments with Stripe and use its webhooks, Stripe's servers post to your application directly, and Stripe has no way of knowing your user's CSRF token. When applicable, verify those requests with the signature the provider sends instead.

A webhook rarely needs the session, so the best place for it is usually `src/routes/api.rs`, which CSRF protection doesn't cover. If you'd like to keep a webhook in `src/routes/web.rs`, you may exclude it from `PreventRequestForgery` instead.

To exclude several URIs at once, such as every webhook route, replace the `PreventRequestForgery` middleware in `src/app.rs` with one that lists the URIs to skip. A `*` matches any part of a URI, so `stripe/*` excludes `/stripe/webhook`, `/stripe/refunds`, and every other URI under `/stripe`:

```rust
use laravel::http::middleware::PreventRequestForgery;

.with_middleware(|middleware, _| {
    middleware.replace(
        PreventRequestForgery::new().except(["stripe/*", "webhooks/*"]),
    );
})
```

To exclude a single route, you may instead call `without_middleware` on the route's definition in your route file. This keeps the exclusion next to the route it applies to:

```rust
use laravel::http::middleware::PreventRequestForgery;

route
    .post("/stripe/webhook", webhooks::stripe)
    .without_middleware::<PreventRequestForgery>();
```

<a name="accepting-requests-from-subdomains"></a>
## Accepting requests from subdomains

Some applications span several subdomains that post to each other. For example, a page on `dashboard.example.com` might post a form to `example.com`. The browser marks that request as coming from the same site rather than the same origin, so `PreventRequestForgery` checks it for a CSRF token. To let requests from your other subdomains through without a token, replace the middleware in `src/app.rs` with one that calls `allow_same_site`:

```rust
use laravel::http::middleware::PreventRequestForgery;

.with_middleware(|middleware, _| {
    middleware.replace(PreventRequestForgery::new().allow_same_site());
})
```
