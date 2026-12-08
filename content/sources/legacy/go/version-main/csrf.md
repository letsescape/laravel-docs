# CSRF protection

- [Introduction](#introduction)
- [How Laravel protects your application](#how-laravel-protects-your-application)
- [Sending the token](#sending-the-token)
    - [Forms](#forms)
    - [JavaScript](#javascript)
- [Excluding URIs from protection](#excluding-uris-from-protection)
- [Accepting requests from subdomains](#accepting-requests-from-subdomains)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Cross-site request forgery (CSRF) is an attack in which another website makes a signed-in user's browser send a request to your application. For example, imagine your application has a `/user/email` route that accepts a `POST` request to change the user's email address. Without protection, a malicious site could include a form that posts the attacker's own email address to that route, and submit it as soon as the page loads:

```html
<form action="https://your-application.com/user/email" method="POST">
	<input type="email" name="email" value="malicious-email@example.com">
</form>

<script>
	document.forms[0].submit();
</script>
```

The user's browser sends their session cookie along with the request. So if the attacker lures one of your users to that page, your application changes the user's email address to the attacker's.

Laravel protects your application from these requests by default. The `web` [middleware group](middleware.md#middleware-groups) includes a middleware that checks every request except `GET`, `HEAD`, and `OPTIONS` requests. Since those three methods are never checked, make sure your routes that answer them don't change any data. Routes in `routes/api.go` aren't checked, because they don't use the session cookie.

<a name="how-laravel-protects-your-application"></a>
## How Laravel protects your application

The `middleware.ValidateCSRFToken` middleware in the `web` group checks each request in two steps:

1. If the browser's `Sec-Fetch-Site` header says the request comes from your application's own origin, the middleware lets the request through. Modern browsers send this header over HTTPS, so this step covers nearly every request from your own pages.
2. Otherwise, the request must carry the CSRF token stored in the user's [session](session.md). If the token is missing or doesn't match, the middleware rejects the request with a `419` response.

Another site can't read your user's token, so it can't forge a request that carries it. The token also changes each time you [regenerate the session](session.md#regenerating-the-session-id), which Laravel does when a user signs in or out.

If your application uses [Inertia](inertia.md), you may send users back to their form with a message instead of showing them the `419` page. To learn more, check out the Inertia guide's section on [expired pages](inertia.md#expired-pages).

<a name="sending-the-token"></a>
## Sending the token

Most requests from your own pages pass the `Sec-Fetch-Site` check, so `ValidateCSRFToken` never needs to look at their CSRF token. However, older browsers don't send the `Sec-Fetch-Site` header, and no browser sends it over plain HTTP, so those requests must carry the token instead. To make sure every request works, send the CSRF token from all of your forms and JavaScript requests.

<a name="forms"></a>
### Forms

An HTML form sends the token in a hidden `_token` field. You don't need to write the field yourself. In a [view](views.md), call `csrfField` inside the form, and Laravel renders the hidden field with the current token:

```html
<form method="POST" action="/profile">
    {{csrfField}}

    <!-- Renders <input type="hidden" name="_token" value="..."> -->
</form>
```

If you render HTML some other way, `r.Session().Token()` returns the token, and you may put it in the `_token` field yourself.

<a name="javascript"></a>
### JavaScript

JavaScript requests usually need no extra work. On every response from a route in the `web` group, the `ValidateCSRFToken` middleware puts the CSRF token in an `XSRF-TOKEN` cookie. HTTP clients such as Axios, and the [Inertia](inertia.md) client, read that cookie and send its value back in an `X-XSRF-TOKEN` header.

Some clients, such as the browser's built-in `fetch`, don't read the cookie. For those, send the token in an `X-CSRF-TOKEN` header instead. First, render the token in a `<meta>` tag in your layout view with `csrfToken`:

```html
<meta name="csrf-token" content="{{csrfToken}}">
```

Then read the tag each time you send a request, rather than once when the page loads, because the token changes when the user signs in:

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

A form that posts to a [standard handler](handlers.md#standard-handlers) must also send the token in a header. `ValidateCSRFToken` leaves that handler's body for the handler to read, so it never sees a `_token` field there.

<a name="excluding-uris-from-protection"></a>
## Excluding URIs from protection

Sometimes you may need to exclude a few URIs from CSRF protection. For example, if you process payments with Stripe and use its webhooks, Stripe's servers post to your application directly, and Stripe has no way of knowing your user's CSRF token. When applicable, verify those requests with the signature the provider sends instead.

A webhook rarely needs the session, so the best place for it is usually `routes/api.go`, which CSRF protection doesn't cover. If you'd like to keep a webhook in `routes/web.go`, you may exclude it from `ValidateCSRFToken` instead.

To exclude several URIs at once, such as every webhook route, replace the `ValidateCSRFToken` middleware in `bootstrap/app.go` with one that lists the URIs to skip. A `*` matches any part of a URI, so `stripe/*` excludes `/stripe/webhook`, `/stripe/refunds`, and every other URI under `/stripe`:

```go
import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.ValidateCSRFToken{Except: []string{"stripe/*", "webhooks/*"}})
},
```

To exclude a single route, you may instead chain `Without` onto the route's definition in your route file. This keeps the exclusion next to the route it applies to:

```go
import "github.com/laravel/go-framework/middleware"

route.Post("/stripe/webhook", webhooks.Stripe).Without(middleware.ValidateCSRFToken{})
```

<a name="accepting-requests-from-subdomains"></a>
## Accepting requests from subdomains

Some applications span several subdomains that post to each other. For example, a page on `dashboard.example.com` might post a form to `example.com`. The browser marks that request as coming from the same site rather than the same origin, so `ValidateCSRFToken` checks it for a CSRF token. To let requests from your other subdomains through without a token, replace the middleware in `bootstrap/app.go` with one that sets `AllowSameSite`:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.ValidateCSRFToken{AllowSameSite: true})
},
```

<a name="testing"></a>
## Testing

Your tests don't need CSRF tokens. Laravel's [test client](testing.md) marks each request as coming from your application's own origin, as a browser does for requests from your own pages, so every request passes the `Sec-Fetch-Site` check.
