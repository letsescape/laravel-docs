# Error handling

- [Introduction](#introduction)
- [Debug mode](#debug-mode)
- [Returning errors](#returning-errors)
    - [Adding context](#adding-context)
    - [Errors with their own status](#errors-with-their-own-status)
    - [Errors that build their own response](#errors-that-build-their-own-response)
- [HTTP errors](#http-errors)
    - [Headers](#headers)
- [Invalid input](#invalid-input)
- [Failures and expected outcomes](#failures-and-expected-outcomes)
    - [Reporting and carrying on](#reporting-and-carrying-on)
    - [Panics](#panics)
- [Error pages](#error-pages)
- [Customizing the error handler](#customizing-the-error-handler)
    - [Reporting errors](#reporting-errors)
    - [Ignoring errors](#ignoring-errors)
    - [Rendering errors](#rendering-errors)
    - [Adjusting every error response](#adjusting-every-error-response)
    - [Keeping input out of old input](#keeping-input-out-of-old-input)
- [Testing errors](#testing-errors)

<a name="introduction"></a>
## Introduction

Things go wrong in every application. A database goes away, a visitor asks for a post that doesn't exist, or a form arrives half filled in. When something goes wrong in a handler or a middleware, return `web.Fail(err)`. Laravel turns the error into a response, such as an error page for a browser or JSON for an API client. When the fault is your application's, Laravel also logs the error and keeps its details away from visitors.

The code your handlers call returns errors as ordinary Go code does. Only the handler, which answers the request, turns an error into a response. New applications handle errors this way with no setup. When you need to change how your application reports or renders errors, use the `Errors` option in `bootstrap/app.go`.

<a name="debug-mode"></a>
## Debug mode

The `APP_DEBUG` variable in your `.env` file decides how much an error response tells the visitor. With debug mode on, a server error's response shows the error's message and its Go type, and a panic's response shows its stack. With debug mode off, the response says only "Server Error":

```ini
APP_DEBUG=true
```

Debug mode is off unless you turn it on. Whatever the setting, Laravel [logs](logging.md) the full error.

> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. An error's message can reveal a query, a file path, or a credential to your visitors.

<a name="returning-errors"></a>
## Returning errors

When a handler gets an error back from the code it calls, such as a failed database query, the handler passes the error to `web.Fail`. An error that doesn't choose an HTTP status is a server error, so Laravel answers with a `500` and reports the error:

```go
package users

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	users, err := model.Query[models.User]().OrderBy("name").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(users)
}
```

Failing with the error is better than building an error response yourself. Laravel answers a browser with a page and an API client with JSON, sends the error to your log and your error tracker, and passes every failure through your application's [error handler](#customizing-the-error-handler).

<a name="adding-context"></a>
### Adding context

A bare error such as `connection refused` doesn't say what your application was doing when it happened. To add that context for your logs, wrap the error with `fmt.Errorf` and `%w` before you return it:

```go
users, err := model.Query[models.User]().OrderBy("name").Get(r)
if err != nil {
	return web.Fail(fmt.Errorf("listing users for the directory: %w", err))
}
```

`errors.Is` and `errors.As` still find the original error inside the wrapped one, and the wrapped error keeps the original error's status.

Context is for you, not your visitors. Laravel logs the whole message, but a response shows only the message of the error that chose the status. So a wrapped `404` still tells the visitor "Not Found", and your context may safely name IDs and tenants.

<a name="errors-with-their-own-status"></a>
### Errors with their own status

When a failure is the visitor's to see, such as a record that doesn't exist, the response should carry a status other than `500`. The [database](database.md#handling-errors) handles the most common case for you. A query that finds no row returns a `*db.NotFoundError`, which responds with a `404`, so a handler that loads a model from its route passes the error on as it is:

```go
user, err := model.FromRoute[models.User](r, "user")
if err != nil {
	return web.Fail(err) // a 404 when no user has the ID
}
```

An error of your own chooses its status with a `StatusCode` method. For example, a store's checkout code might return an error for an expired coupon. Give that error a `StatusCode` method, and every handler that passes it to `web.Fail` answers with your status, without translating the error itself:

```go
package store

import "net/http"

// ErrCouponExpired means the coupon's end date has passed.
var ErrCouponExpired = couponExpired{}

type couponExpired struct{}

func (couponExpired) Error() string   { return "This coupon has expired." }
func (couponExpired) StatusCode() int { return http.StatusUnprocessableEntity }
```

A response with a status below `500` shows the message of the error that chose the status, so write that message for the visitor.

<a name="errors-that-build-their-own-response"></a>
### Errors that build their own response

Some failures always send the visitor to the same place. For example, when a feature requires a subscription, you might send a browser to the plans page and give an API client a `402`. An error may build its whole response by implementing `web.Responder`, so every handler that fails with the error sends the same response:

```go
package billing

import (
	"net/http"

	"github.com/laravel/go-framework/web"
)

// ErrSubscriptionRequired sends the visitor to the plans page.
var ErrSubscriptionRequired = subscriptionRequired{}

type subscriptionRequired struct{}

func (subscriptionRequired) Error() string { return "a subscription is required" }

func (subscriptionRequired) Respond(r *web.Request) *web.Response {
	if r.ExpectsJSON() {
		return web.Abort(http.StatusPaymentRequired)
	}

	return web.RedirectRoute("billing.plans")
}
```

<a name="http-errors"></a>
## HTTP errors

Sometimes a handler needs to stop and answer with a status directly, such as `403 Forbidden`. `web.Abort` returns the error response for a status code. For example, this handler lets only a post's author delete it:

```go
package posts

import (
	"net/http"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Destroy(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	if post.UserID != r.User[models.User]().ID {
		return web.Abort(http.StatusForbidden)
	}

	// Delete the post...

	return web.RedirectRoute("posts.index")
}
```

The visitor sees the status's standard text, such as "Forbidden". To show a message of your own instead, use `web.Abortf`, which formats the message as `fmt.Errorf` does:

```go
return web.Abortf(http.StatusForbidden, "Only the author of %q may delete it.", post.Title)
```

If you pass an error with `%w`, Laravel keeps that error as the cause, so `errors.Is` and your log can find it.

`web.Abort` and `web.Abortf` return a response, so only a handler or a middleware can return them. Code below the handler, such as a function in your [business logic](structure.md#business-logic) that a job also calls, returns an `error`. For example, resolving a ticket that's already resolved is a conflict. Return `web.Errorf`, which takes the same status and message as `web.Abortf`:

```go
func Resolve(ctx context.Context, agent *models.User, ticket *models.Ticket) error {
	if ticket.Status == models.StatusResolved {
		return web.Errorf(http.StatusConflict, "Ticket #%d is already resolved.", ticket.ID)
	}

	// Resolve the ticket...

	return nil
}
```

The handler passes the error to `web.Fail`, as it passes any other error, and the visitor gets a `409` with the message. The error keeps its status when you wrap it with `fmt.Errorf` and `%w`. A job that calls `Resolve` gets an ordinary error, whose text is the message.

An HTTP error is a status you chose, not a fault, so Laravel doesn't report it, even a `503`. When something went wrong behind the status, give the HTTP error its cause with `%w` or with a `web.Error`'s `Err` field, and Laravel reports the server error with its cause.

The `Err` field also gives a status to an error from a library, which has no `StatusCode` method of its own. For example, this handler answers with a `503` when the search service is down:

```go
results, err := store.SearchPosts(r, r.String("q"))
if err != nil {
	return web.Fail(&web.Error{Status: http.StatusServiceUnavailable, Err: err})
}
```

<a name="headers"></a>
### Headers

When you answer with a `503` during maintenance, you may want to tell clients when to try again with a `Retry-After` header. Chain `WithHeader` onto the error's response, and Laravel sends the header with the error page or JSON:

```go
return web.Abort(http.StatusServiceUnavailable).WithHeader("Retry-After", "60")
```

Code below the handler returns an error rather than a response, so that code puts the header on the error itself. For example, an export function might limit how often a user may export their data. Build a `web.Error` and set its `Header` field, and the handler passes the error to `web.Fail` as usual:

```go
return &web.Error{
	Status:  http.StatusTooManyRequests,
	Message: "You've already exported your data this minute. Try again shortly.",
	Header:  http.Header{"Retry-After": {"60"}},
}
```

Outside debug mode, a server error's response always says "Server Error", so give a `Message` only to an error with a status below `500`.

<a name="invalid-input"></a>
## Invalid input

When input fails [validation](validation.md), or is the wrong type for [`r.Bind`](requests.md#binding-input-to-a-struct), you get a `web.InputError` that names each field and what is wrong with it. Pass the error to `web.Fail` as you would any other error.

Sometimes your handler finds a problem that rules can't express, such as an email address that's already registered with another team. To reject the field yourself, return `web.Invalid` with the field's name and its message:

```go
return web.Invalid("email", "That email is already registered.")
```

A client that expects JSON receives a `422` with the messages by field, in the shape that Laravel's frontend libraries read:

```json
{
    "message": "That email is already registered.",
    "errors": {
        "email": ["That email is already registered."]
    }
}
```

A browser form on a route with a session redirects back to the page it came from. Laravel puts the errors and the form's input in the session, so the form can [show the errors and old input](validation.md#errors-and-old-input). To learn more about rejecting input from a handler, check out the validation guide's section on [adding errors after validation](validation.md#adding-errors-after-validation).

<a name="failures-and-expected-outcomes"></a>
## Failures and expected outcomes

Return an error only when your application can't answer the request. An outcome your application expects, such as a search with no results or an empty cart, is a normal response, so build that response and return it.

Laravel treats errors differently depending on their status:

- An error whose status is `5xx`, such as `500` or `503`, is a failure. Laravel reports the failure, and outside debug mode it hides the failure's message from visitors.
- An error with any other status, usually a `4xx` client status such as `404`, `403`, or `422`, is an expected outcome. Laravel doesn't report the error, and shows its message to the visitor.

<a name="reporting-and-carrying-on"></a>
### Reporting and carrying on

Sometimes a failure shouldn't fail the whole request. For example, if the search index can't be updated, the post is still saved, but you want to know that indexing failed. `r.Report` logs the error and passes it to your [report hook](#reporting-errors), and then the handler carries on. `r.Report` reports only the errors that `web.Fail` would report, so reporting a `404` does nothing:

```go
if err := store.IndexPost(r, post); err != nil {
	r.Report(fmt.Errorf("indexing post %d for search: %w", post.ID, err))
}

return web.Created(post)
```

Code below the handler, such as a job or a function that a handler and a command both call, has a `ctx` rather than a request. That code reports with `laravel.Report`, which works in a request, a job, a command, a listener, or a scheduled task:

```go
package store

import (
	"context"
	"fmt"

	laravel "github.com/laravel/go-framework"

	"app/models"
)

func Publish(ctx context.Context, post *models.Post) error {
	// Publish the post...

	if err := IndexPost(ctx, post); err != nil {
		laravel.Report(ctx, fmt.Errorf("indexing post %d for search: %w", post.ID, err))
	}

	return nil
}
```

<a name="panics"></a>
### Panics

Laravel recovers a panic in a handler or a middleware, answers with a `500`, and reports a `*web.PanicError` that holds the panic's value and its stack. The server keeps serving other requests.

Laravel doesn't recover a panic in a goroutine that you start yourself, so that panic ends the process. Recover in any goroutine whose work may panic, or start the work with [`r.Background`](context.md#background-work).

Even so, panic only for a bug, such as an index that can't be out of range. For anything that can happen while your application runs correctly, return an error.

<a name="error-pages"></a>
## Error pages

Laravel renders each error in the form the client asked for. A request that [expects JSON](requests.md#content-negotiation) receives an object with a `message`:

```json
{
    "message": "Not Found"
}
```

Every other request receives a small HTML page with the status and the message. For a server error outside debug mode, both forms say "Server Error" and nothing more.

To show error pages in your application's own design, add a view for a status in `resources/views/errors`, such as `errors/404.html`, or a view for a whole class of statuses, such as `errors/5xx.html`. To learn more, check out the views guide's section on [error pages](views.md#error-pages).

If your application uses Inertia, you may render errors as a page component instead, by naming the component in the Inertia middleware's `ErrorPage` field. To learn more, check out the Inertia guide's section on [error pages](inertia.md#error-pages). For any other change, [render errors yourself](#rendering-errors).

<a name="customizing-the-error-handler"></a>
## Customizing the error handler

To customize how your application reports and renders errors, set the `Errors` option in `bootstrap/app.go`. Each field of `web.Errors` is optional, and you may set only the ones you need. This example sets all four of its functions:

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/web"
)

func Options() laravel.Options {
	return laravel.Options{
		Errors: web.Errors{
			Ignore:  ignoreError,
			Report:  reportError,
			Render:  renderError,
			Respond: finishError,
		},

		// ...
	}
}
```

The sections below define each function in the `bootstrap` package.

<a name="reporting-errors"></a>
### Reporting errors

Laravel reports server errors, which are those with a status of `500` or above, and doesn't report client errors such as a `404`. Laravel also skips an [HTTP error](#http-errors) without a cause, because the handler chose that status on purpose, and an error caused by the visitor leaving, such as a query that [stopped with the request](context.md#when-a-request-ends).

To report an error, Laravel logs it at the `error` level, then calls your `Report` function with the error and the context it was reported in. Your `Report` function is where you send the error to an error tracker. During a request, the context is the `*web.Request` itself, so you may read the request's route. An error that `laravel.Report` reports from a job or a command has no request, and neither does the error that a [command](console.md#exit-status) fails with, which Laravel reports too:

```go
func reportError(ctx context.Context, err error) {
	if r, ok := ctx.(*web.Request); ok {
		// Tag the error with r.Route().Name...
	}

	// Send err to your error tracker, tagged with web.RequestID(ctx)...
}
```

A Go error carries no stack trace. To help you find where a failure happened, Laravel adds a `location` field to the log line, holding the file and line where a handler or middleware called `web.Fail`, `web.Abort`, or `web.Abortf`. A panic's log line has its whole stack instead:

```text
level=ERROR msg="charge declined" method=POST path=/orders location=/srv/app/handlers/orders/orders.go:42 request_id=6f1c0a9d2b3e4f5a8c7d9e0f1a2b3c4d
```

<a name="ignoring-errors"></a>
### Ignoring errors

Sometimes you may want to keep a server error out of your logs and your error tracker, such as a failure from a search service that you already monitor elsewhere. Return `true` from `Ignore` for each error that Laravel shouldn't report. The visitor still receives the error response:

```go
func ignoreError(err error) bool {
	return errors.Is(err, store.ErrSearchUnavailable)
}
```

<a name="rendering-errors"></a>
### Rendering errors

`Render` returns the response for an error, or `nil` to let Laravel render the error. Laravel calls `Render` for every error, including a `404` for a path that no route matches. For example, say your blog moved to its own domain. This function redirects the old `/blog/` addresses to the new domain and leaves every other error to Laravel:

```go
import (
	"net/http"
	"strings"
)

func renderError(r *web.Request, err error) *web.Response {
	if web.StatusOf(err) == http.StatusNotFound && strings.HasPrefix(r.URL.Path, "/blog/") {
		return web.Redirect("https://blog.example.com" + strings.TrimPrefix(r.URL.Path, "/blog"))
	}

	return nil
}
```

`web.StatusOf` returns the status an error responds with, such as `404` for a missing record or `500` for a plain error. When `Render` builds a page of its own, show `web.PublicMessage(r, err)` rather than `err.Error()`. Like Laravel's own error page, `web.PublicMessage` leaves out the context you wrapped around the error, and returns "Server Error" for a server error outside debug mode.

<a name="adjusting-every-error-response"></a>
### Adjusting every error response

Laravel calls `Respond` with every error response, whether `Render` built the response or Laravel did, and sends the response that `Respond` returns. Use `Respond` for a change that applies to every error response. For example, this function adds a header that keeps browsers and proxies from caching error pages:

```go
func finishError(r *web.Request, res *web.Response, err error) *web.Response {
	return res.WithHeader("Cache-Control", "no-store")
}
```

`Respond` may also return a new response, such as a redirect. If that response fails to finish, such as a redirect to a URL that isn't valid, Laravel sends the error's own response instead.

If your application uses Inertia, you may also use `Respond` to send visitors whose page expired back to their form with a message, instead of showing the `419` page. To learn more, check out the Inertia guide's section on [expired pages](inertia.md#expired-pages).

<a name="keeping-input-out-of-old-input"></a>
### Keeping input out of old input

When an invalid form redirects back, Laravel flashes the submitted fields to the session as [old input](validation.md#errors-and-old-input). Laravel never flashes `password`, `password_confirmation`, or `current_password`. To keep other sensitive fields out of the session, such as a card number, list them in the `Errors` option's `DontFlash` field. Name a nested field with dots between its levels:

```go
Errors: web.Errors{
	DontFlash: []string{"ssn", "card.number", "card.cvc"},
},
```

When you flash input yourself with `WithInput` on a [redirect](responses.md#redirecting-with-flashed-session-data), Laravel leaves out the same fields.

<a name="testing-errors"></a>
## Testing errors

The [test client](testing.md) returns an error response as it returns any other response, so you may assert on its status and body. The application under test runs in debug mode and logs to the test, so when a request fails with a `500` you didn't expect, the test's output shows the error that caused it:

```go
package feature_test

import (
	"net/http"
	"net/url"
	"testing"

	"github.com/laravel/go-framework/laraveltest"

	"app/bootstrap"
	"app/store"
	"app/tests"
)

func TestAMissingUserIsNotFound(t *testing.T) {
	client := tests.New(t)

	client.Get("/users/999").AssertNotFound()

	client.GetJSON("/api/users/999").
		AssertNotFound().
		AssertJSON(map[string]any{"message": "Not Found"})
}

func TestARegisteredEmailIsRejected(t *testing.T) {
	client := tests.New(t)

	client.PostJSON("/api/users", map[string]string{"email": "taylor@example.com"}).
		AssertInvalid("email")
}
```

A test response also keeps the error it was rendered from and the errors its request reported, so you may assert on the error itself rather than on the page's text. For example, say your `/checkout` handler fails with `store.ErrCardDeclined` when a card is declined. `AssertError` checks the response's error with `errors.Is`. `AssertReported` checks that the request reported a matching error, including one passed to `r.Report`, and `AssertNothingReported` checks that the request reported no errors at all:

```go
func TestADeclinedCardIsAPaymentError(t *testing.T) {
	client := tests.New(t)

	client.Post("/checkout", url.Values{"card": {"4000000000000002"}}).
		AssertStatus(http.StatusPaymentRequired).
		AssertError(store.ErrCardDeclined).
		AssertNothingReported()
}
```

When `laravel.Report` reports an error outside a request, such as from a job that the test runs with `client.Attempt`, no response holds that error. Check for the error on the client instead, which records every error the application reported during the test:

```go
client.Attempt(jobs.PublishPost{PostID: post.ID}).AssertSucceeded()
client.AssertReported(search.ErrUnavailable)
```

To check an error's type and fields, use `AssertErrorWhere`, which finds the error as `errors.AsType` does. For example, if the handler wraps the declined card in a `*store.DeclinedError` with a `Reason` field, this test checks the reason. `AssertNotReported` checks that the request didn't report a matching error, such as an error your application handles as an expected outcome:

```go
client.Post("/checkout", url.Values{"card": {"4000000000000002"}}).
	AssertErrorWhere(func(err *store.DeclinedError) bool { return err.Reason == "insufficient funds" }).
	AssertNotReported(store.ErrCardDeclined)
```

`AssertReportedWhere` checks the type and fields of a reported error, as `AssertErrorWhere` does for the response's error. If you'd like to write a check of your own, the response's `Cause` field holds the error it was rendered from, and its `Reported` field holds every error the request reported.

To test what visitors see in production, turn debug mode off in the test's [configuration](configuration.md#configuration-in-tests):

```go
func TestServerErrorsHideTheirDetails(t *testing.T) {
	options := bootstrap.Options()
	options.Config = laraveltest.Config()
	options.Config.App.Debug = false

	client := laraveltest.New(t, options)

	client.Get("/reports/broken").
		AssertStatus(500).
		AssertSee("Server Error").
		AssertDontSee("connection refused")
}
```
