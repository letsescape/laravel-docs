# URL generation

- [Introduction](#introduction)
- [Configuration](#configuration)
- [URLs for routes](#urls-for-routes)
    - [Route parameters](#route-parameters)
    - [Domain parameters](#domain-parameters)
    - [Parameter values](#parameter-values)
- [URLs for paths](#urls-for-paths)
    - [Package assets](#package-assets)
- [URLs outside a request](#urls-outside-a-request)
- [The current URL](#the-current-url)
- [Signed URLs](#signed-urls)
    - [Validating signed route requests](#validating-signed-route-requests)
    - [Responding to invalid signed routes](#responding-to-invalid-signed-routes)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

The `urls` package provides functions for generating absolute URLs to your application's routes and paths. For example, when you build an API response that links to a post's comments, or send a customer an email with an unsubscribe link, `urls` builds the full URL with the right scheme and host.

You may also generate signed URLs that protect route and query parameters from tampering, or that expire after a period of time. Each function takes a `ctx` as its first argument. In a handler, pass `r`. In a job or a command, pass the `ctx` that Laravel gave it.

<a name="configuration"></a>
## Configuration

During an HTTP request, generated URLs use the scheme and host that the request arrived with, so a link made while serving `https://example.com` points to `https://example.com`. Outside of a request, such as in a [queued job](queues.md) or a [console command](console.md), Laravel uses the `APP_URL` environment variable instead. Set `APP_URL` to your application's public URL in production, so links sent from background jobs don't point to `http://localhost`:

```ini
APP_URL=https://example.com
```

If your application runs behind a load balancer, each request arrives from the load balancer over plain HTTP, so your links would start with `http`. Once you [trust the load balancer as a proxy](middleware.md#trusting-proxies), Laravel uses the scheme and host that the user's browser used.

<a name="urls-for-routes"></a>
## URLs for routes

You may generate a URL to any of your application's [named routes](routing.md#named-routes) by passing the route's name to `urls.Route`. Because the link names the route rather than repeating its path, every generated URL follows the route if you change its path later.

For example, given a route registered as `route.Get("/users/{user}", users.Show).Name("users.show")`, a handler links to user `1` like this:

```go
package users

import (
	"github.com/laravel/go-framework/urls"
	"github.com/laravel/go-framework/web"
)

func Store(r *web.Request) *web.Response {
	link, err := urls.Route(r, "users.show", "user", 1)
	if err != nil {
		return web.Fail(err)
	}

	// link is "http://example.com/users/1"

	return web.Created(map[string]string{"url": link})
}
```

`Route` returns an error when no route has the name or a parameter is missing. Pass the error to `web.Fail`, and Laravel answers with a `500` and [reports it](errors.md).

To redirect to a route, return [`web.RedirectRoute`](responses.md#redirecting-to-routes), which takes the same name and parameters.

<a name="route-parameters"></a>
### Route parameters

Give a route's parameters after its name, as names and values in pairs. A route without parameters takes only its name. A value whose name matches no parameter goes into the query string, and a `nil` value is left out, as if you hadn't passed it:

```go
urls.Route(r, "home")                                   // "http://example.com"
urls.Route(r, "users.show", "user", 1)                  // "http://example.com/users/1"
urls.Route(r, "comments.show", "post", 1, "comment", 2) // "http://example.com/posts/1/comments/2"
urls.Route(r, "users.index", "page", 2)                 // "http://example.com/users?page=2"
urls.Route(r, "users.show", "user", 1, "tab", "posts")  // "http://example.com/users/1?tab=posts"
```

When your code builds the parameters as it runs, such as a filter form's chosen values, pass one `urls.Params`, a map from each name to its value, in place of the pairs:

```go
params := urls.Params{"page": 2}
if search != "" {
	params["search"] = search
}

link, err := urls.Route(r, "users.index", params)
```

To leave out an [optional parameter](routing.md#optional-parameters), don't pass it. For a route at `/archive/{year?}`:

```go
urls.Route(r, "archive")               // "http://example.com/archive"
urls.Route(r, "archive", "year", 2026) // "http://example.com/archive/2026"
```

A [wildcard parameter](routing.md#wildcard-parameters) keeps the slashes in its value. For a route at `/files/{path...}`:

```go
urls.Route(r, "files.show", "path", "reports/2026/q3.pdf") // "http://example.com/files/reports/2026/q3.pdf"
```

<a name="domain-parameters"></a>
### Domain parameters

When a route has a [domain](routing.md#domain-routing), its URL uses that domain in place of the request's host, and keeps the request's scheme and port. Parameters in the domain take their values from the same pairs. For a route named `users.show` at `/users/{user}` on `{account}.example.com`:

```go
urls.Route(r, "users.show", "account", "acme", "user", 1) // "http://acme.example.com/users/1"
```

<a name="parameter-values"></a>
### Parameter values

Laravel formats each value as `fmt.Sprint` does, so numbers, strings, and UUIDs need no conversion, and a type of your own decides how it appears with a `String` method. Pass the value the route reads, such as `post.ID`, and not the model itself, which would print all of its fields:

```go
urls.Route(r, "posts.show", "post", post.ID) // "http://example.com/posts/7"
```

<a name="urls-for-paths"></a>
## URLs for paths

When you have a path and no route name, such as a file in your `public` directory, `To` turns the path into a URL:

```go
urls.To(r, "/images/logo.png") // "http://example.com/images/logo.png"
```

`To` returns a value that is already a URL, such as `https://laravel.com/docs`, unchanged, so you may pass it a link from your data without checking which kind it is.

To build URLs for another host, such as a link from your application to your marketing site, make a generator with that root:

```go
marketing := &urls.Generator{Root: "https://laravel.com"}

marketing.To("/pricing") // "https://laravel.com/pricing"
```

<a name="package-assets"></a>
### Package assets

A [package](packages.md#assets) may serve its own CSS, JavaScript, and images. To generate the URL for one of those files, call `view.VendorAsset` with the package's asset namespace and the file's path. Laravel adds a hash of the file to the query string, so browsers fetch a fresh copy whenever the file changes:

```go
view.VendorAsset(r, "inspire", "inspire.css") // "http://example.com/vendor/inspire/inspire.css?id=34b6aba934cd2bfe"
```

Outside a request, such as in a mail view, the URL starts at `APP_URL`.

<a name="urls-outside-a-request"></a>
## URLs outside a request

Sometimes you'll generate a link where there is no request to take a host from, such as in a [console command](console.md) that prints a link to this month's report for your support team, or a [queued job](queues.md) that emails one. Pass the `ctx` that the command or job received, and the URL starts at `APP_URL`. For example, this command prints a signed link to the current month's report:

```go
package commands

import (
	"context"

	"github.com/laravel/go-framework/console"
	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/urls"
)

// ReportLink prints a signed link to this month's report.
type ReportLink struct{}

func (ReportLink) Name() string        { return "reports:link" }
func (ReportLink) Description() string { return "Print a link to this month's report" }

func (ReportLink) Run(ctx context.Context, c *console.Console) error {
	link, err := urls.SignedRoute(ctx, "reports.show", "month", date.Now(ctx).Format("2006-01"))
	if err != nil {
		return err
	}

	c.Line(link)

	return nil
}
```

<a name="the-current-url"></a>
## The current URL

To read the URL of the incoming request in a handler, call `r.Root` or `r.FullURL`. If you're building a link that changes one thing about the current page, such as a pagination link or a filter, use `r.FullURLWithQuery` to add or replace query parameters and `r.FullURLWithoutQuery` to remove them:

```go
// For a request to http://example.com/posts?page=2&sort=new

r.Root()    // "http://example.com"
r.FullURL() // "http://example.com/posts?page=2&sort=new"

r.FullURLWithQuery(url.Values{"page": {"3"}}) // "http://example.com/posts?page=3&sort=new"
r.FullURLWithoutQuery("page")                 // "http://example.com/posts?sort=new"
```

To learn more about reading the request's path, host, and scheme, check out the requests guide's section on [request path, host, and method](requests.md#request-path-host-and-method).

<a name="signed-urls"></a>
## Signed URLs

Some links act on the user's behalf without asking them to log in, such as an unsubscribe link in a newsletter. Because the route is public, you need to know that nobody changed the user ID or other parameters in the URL. A signed URL carries a signature made with your [application key](encryption.md#configuration), so your application can tell whether anyone has changed the URL since your application made it.

To create a signed URL to a route, call `urls.SignedRoute`, which takes the same arguments as `urls.Route`:

```go
link, err := urls.SignedRoute(r, "unsubscribe", "user", 1)

// "http://example.com/unsubscribe/1?signature=6f1e..."
```

If the link should expire after a period of time, such as a temporary invoice download, use `urls.TemporarySignedRoute` with the link's lifetime. Laravel adds the time the link expires to the URL and signs that time too:

```go
import "time"

link, err := urls.TemporarySignedRoute(r, "invoices.download", 30*time.Minute, "invoice", 7)

// "http://example.com/invoices/7/download?expires=1794268800&signature=9b3c..."
```

When the link should stop working at a known time rather than after a lifetime, such as a payment link that expires when the invoice falls due, use `TemporarySignedRouteUntil` with that time:

```go
link, err := urls.TemporarySignedRouteUntil(r, "invoices.pay", invoice.DueAt, "invoice", invoice.ID)
```

To sign a path that has no named route, use `urls.TemporarySignedURL` with the path, a lifetime, and any query parameters, or `urls.TemporarySignedURLUntil` with a time instead of a lifetime. [Storage disks](filesystem.md#temporary-urls) use `TemporarySignedURL` for their temporary URLs.

The signature proves that your application made the link, but anyone who has the link can still read its parameters. So don't put a secret in a signed URL.

> [!NOTE]
> The signature covers the URL's scheme. If your application runs behind a load balancer that terminates TLS, [trust the load balancer](middleware.md#trusting-proxies). Otherwise every request appears to arrive over `http`, and a URL signed for `https` fails its signature check.

<a name="validating-signed-route-requests"></a>
### Validating signed route requests

To reject requests without a valid signature, add the `ValidateSignature` [middleware](middleware.md) to the route in `routes/web.go`. It responds with a `403` when the signature is missing, doesn't match the URL, or has expired, so your handler only runs for a link your application made:

```go
package routes

import (
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/middleware"
	"github.com/laravel/go-framework/routing"

	"app/handlers/newsletter"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Middleware(middleware.ValidateSignature{}).
		Get("/unsubscribe/{user}", newsletter.Unsubscribe).
		Name("unsubscribe")
}
```

Some email providers add tracking parameters, such as `utm_source`, to the links in the emails you send, which breaks the signature. To allow specific query parameters on a single route, list them in the middleware's `Ignore` field:

```go
route.Middleware(middleware.ValidateSignature{Ignore: []string{"utm_source", "utm_medium"}}).
	Get("/unsubscribe/{user}", newsletter.Unsubscribe).
	Name("unsubscribe")
```

To ignore tracking parameters on every signed URL across your application, list them in the `APP_SIGNED_URL_IGNORE` environment variable instead:

```ini
APP_SIGNED_URL_IGNORE=utm_source,utm_medium,fbclid
```

Because the signature doesn't cover ignored parameters, anyone can change them, so never trust their values.

If you'd rather check the signature inside a handler, such as on a page that shows more to a visitor with a signed link, call `r.HasValidSignature`:

```go
if !r.HasValidSignature() {
	return web.Abort(http.StatusForbidden)
}
```

When you [rotate your application key](encryption.md#rotating-your-encryption-key), links signed with a previous key keep working for as long as that key stays in `APP_PREVIOUS_KEYS`.

> [!WARNING]
> The signature covers the URL, not the request body. A form or JSON field with the same name as a query parameter replaces it in `r.Input` and `r.String`, so read signed values from route parameters with `r.PathValue`, or from the query string with `r.Query`.

<a name="responding-to-invalid-signed-routes"></a>
### Responding to invalid signed routes

A visitor who follows an expired link sees the `403` page, which says "This link has expired." To show a page of your own, such as one that offers to send a new link, [render the error yourself](errors.md#customizing-the-error-handler). The `ValidateSignature` middleware's error wraps `urls.ErrExpired` or `urls.ErrInvalidSignature`, so `errors.Is` tells the two apart:

```go
package bootstrap

import (
	"errors"

	"github.com/laravel/go-framework/urls"
	"github.com/laravel/go-framework/web"
)

func renderError(r *web.Request, err error) *web.Response {
	if errors.Is(err, urls.ErrExpired) {
		return web.RedirectRoute("links.expired")
	}

	return nil
}
```

Set the function as `Render` in the `web.Errors` that your `bootstrap.Options` returns. Returning `nil` leaves every other error to Laravel.

<a name="testing"></a>
## Testing

A test makes a signed URL with `client.Context()`, which carries the test's application, so the URL starts at `APP_URL`. Follow the link with the [test client](testing.md), then check that a changed one fails:

```go
package feature_test

import (
	"strings"
	"testing"

	"github.com/laravel/go-framework/urls"

	"app/tests"
)

func TestUnsubscribeLinksAreSigned(t *testing.T) {
	client := tests.New(t)

	link, err := urls.SignedRoute(client.Context(), "unsubscribe", "user", 1)
	if err != nil {
		t.Fatal(err)
	}

	client.Get(link).AssertOK()
	client.Get(strings.Replace(link, "/unsubscribe/1", "/unsubscribe/2", 1)).AssertForbidden()
}
```

To test that a link from `TemporarySignedRoute` expires, [travel](testing.md#time-travel) past its lifetime, and the next request with the link gets the `403`:

```go
link, err := urls.TemporarySignedRoute(client.Context(), "invitations.accept", 24*time.Hour, "event", 7)
if err != nil {
	t.Fatal(err)
}

client.Get(link).AssertOK()
client.Travel(25 * time.Hour).Get(link).AssertForbidden()
```
