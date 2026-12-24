# The Context

- [Introduction](#introduction)
    - [Where each context comes from](#where-each-context-comes-from)
- [Adding to the context](#adding-to-the-context)
    - [Hidden values](#hidden-values)
    - [Adding values of your own](#adding-values-of-your-own)
- [Memoizing with Once](#memoizing-with-once)
    - [Keyed values](#keyed-values)
- [Finish callbacks](#finish-callbacks)
    - [Deduplicating callbacks](#deduplicating-callbacks)
- [When a request ends](#when-a-request-ends)
- [Running work after the response](#running-work-after-the-response)
- [Background work](#background-work)

<a name="introduction"></a>
## Introduction

Every request and console command your application handles runs in its own context, a standard Go `context.Context` that holds your application along with the values that belong to that request or command. In a handler, the request `r` is that context.

Deep inside your application, a function often needs a configuration value, a route's URL, or a service. Instead of passing the application down to every function that might need it, give the function a `ctx context.Context` as its first parameter. Laravel's functions (including `config.From`, `urls.Route`, and `services.From`) read what they need from that context.

For example, a method on your `User` model in `models/user.go` may build the user's profile URL without taking the application as an argument:

```go
package models

import (
	"context"

	"go.laravel.com/urls"
)

func (u *User) ProfileURL(ctx context.Context) (string, error) {
	return urls.Route(ctx, "users.show", u)
}
```

A handler calls `user.ProfileURL(r)`, and code that runs outside a request passes the `ctx` it received. Since `r` is the same context that `r.Context()` returns, you may also pass `r` to any other Go library that takes a context, like an HTTP client.

<a name="where-each-context-comes-from"></a>
### Where each context comes from

Laravel hands your code a context that carries the application wherever it runs that code. A handler and a [middleware](middleware.md) receive the request, `r`. A [queued job](queues.md), a [listener](events.md), a [command](console.md), and a [scheduled task](scheduling.md) each receive a `ctx` of their own, and so do your [tests](testing.md#calling-your-code-directly), through `client.Context()`. A job, a command, or a scheduled task has no logged-in user, so give a job the user it acts for in a [model field](queues.md#models-in-jobs).

Declare your own functions' parameter as a `context.Context`, not a `*web.Request`. A function that takes a `*web.Request` can only run during a request, while a function that takes a context also runs from a job, a command, or a test. Everything else about a request stays on the request itself, such as its input, its session, and its route, so read the values you need in the handler and pass them on as arguments.

If you pass a context that doesn't carry the application (like `context.Background()` or `t.Context()`), Laravel's functions panic with a message that names the function and says which context to pass instead:

```text
urls.Route needs the application's context, but ctx doesn't carry it: pass the request, the ctx that your job, listener, or command received, or client.Context() in a test, not context.Background() or t.Context()
```

In code that holds the application but runs outside all of these places, like a `main` function of your own, `app.Context(ctx)` returns a context that carries the application.

<a name="adding-to-the-context"></a>
## Adding to the context

When you're reading logs, you often want to know which tenant or user a line came from. The `log` package adds values like these to the context, and every line you log with that context carries them, so you can find every line a tenant's request logged. A [middleware](middleware.md) is a good place to add them:

```go
package tenants

import (
	"strings"

	"go.laravel.com/log"
	"go.laravel.com/web"
)

func Identify(r *web.Request, next web.Next) *web.Response {
	// acme.example.com is the acme tenant...
	tenant, _, _ := strings.Cut(r.Host, ".")

	return next(r.WithContext(log.With(r, "tenant", tenant)))
}
```

Like `context.WithValue`, `log.With` returns a new context rather than changing the one you pass it, so the `Identify` middleware passes the request on with `r.WithContext`. Adding a key again replaces its value. Log with one of `slog`'s context functions (`slog.InfoContext`, for example) so the line carries the log values, along with the [request's ID](logging.md#request-ids) that Laravel adds for you:

```go
slog.InfoContext(ctx, "Order placed.", "order", order.ID)
```

Any code that runs later in the request may read a value back with `log.Value`, which reports whether the context carries the key. You may remove a key with `log.Without`, which returns a new context too:

```go
if tenant, ok := log.Value(ctx, "tenant"); ok {
	slog.InfoContext(ctx, "Tenant found.", "slug", tenant.String())
}
```

A [queued job](queues.md) starts with the log values of the context that dispatched it, so the job's log lines carry the same tenant as the request. When the request reports a server error, the report carries the log values too, and your [report hook](errors.md#reporting-errors) may read them with `log.Attrs(r)`, for example to tag the error in your error tracker. To see how log values look in your log files, check out the logging guide's section on [adding context](logging.md#adding-context).

<a name="hidden-values"></a>
### Hidden values

Sometimes a queued job needs a value that shouldn't appear in your logs, like the ID of an admin who is acting as another user. Add it with `log.WithHidden`, which the context's jobs carry but its log lines don't show. Read the value back with `log.Hidden`, which returns it as the type you name, and remove it with `log.WithoutHidden`:

```go
ctx = log.WithHidden(ctx, "impersonator", admin.ID)

impersonator, ok := log.Hidden[int64](ctx, "impersonator")
```

A job receives hidden values as JSON, so name a type that the value's JSON decodes into (for example, `int64` for an ID).

<a name="adding-values-of-your-own"></a>
### Adding values of your own

For a value that only code in the same request needs, such as the team that a subdomain names, add it to the context with `context.WithValue` instead. Keep the context key private to one package, and give that package a function that reads the value, so no other package can overwrite the value or read it as the wrong type. For example, this `teams` package loads the team in its `Resolve` middleware, and returns it from `FromContext`:

```go
package teams

import (
	"context"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

type contextKey struct{}

func Resolve(r *web.Request, next web.Next) *web.Response {
	team, err := model.Query[models.Team]().
		WhereEq("slug", r.PathValue("team")).
		First(r)
	if err != nil {
		return web.Fail(err)
	}

	ctx := context.WithValue(r.Context(), contextKey{}, team)

	return next(r.WithContext(ctx))
}

func FromContext(ctx context.Context) (models.Team, bool) {
	team, ok := ctx.Value(contextKey{}).(models.Team)

	return team, ok
}
```

A handler behind the `Resolve` middleware calls `teams.FromContext(r)`, and so does any function the handler passes its context to. Use the context only for values that describe the whole request, like the team. When only one function needs a value, pass the value as an argument, since a function's signature can't show what the function reads from the context.

<a name="memoizing-with-once"></a>
## Memoizing with Once

Sometimes several parts of a request need the same value, like a count of users that both the handler and a shared Inertia prop show. Rather than query it twice, wrap the function that loads the value with `laravel.Once`. The function runs once per request, and later calls in the same request get the first call's result. Declare the wrapped function as a package variable (for example, in `models/user.go`, next to your `User` model):

```go
package models

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/model"
)

var UserCount = laravel.Once(func(ctx context.Context) (int, error) {
	return model.Query[User]().Count(ctx)
})
```

A handler calls `models.UserCount(r)`. The function runs once even when several goroutines ask at the same time. The result is only remembered for the current request, so the next request runs the function again, and each job attempt, command, and run of a scheduled task remembers results of its own. `Once` remembers an error like any other result, so a failed query isn't run again until the next request. A call that panics, or that fails because its context ended, isn't remembered.

Every caller gets the same result, so when the function returns a pointer, a slice, or a map, every caller shares what it points to. Don't change that value in one caller, or copy it before you change it.

<a name="keyed-values"></a>
### Keyed values

When the function takes an argument (a user's ID, for instance), use `laravel.OnceFor`, which remembers a separate result for each argument. Calling `models.FindUser(r, 1)` twice in a request queries the database once, while `models.FindUser(r, 2)` runs its own query and remembers its own result:

```go
var FindUser = laravel.OnceFor(func(ctx context.Context, id int64) (User, error) {
	return model.Find[User](ctx, id)
})
```

The argument must be a value Go can compare with `==`, like an `int64` ID or a `string`. For example, pass `user.ID` rather than a whole `User`.

<a name="finish-callbacks"></a>
## Finish callbacks

Sometimes you need to run cleanup or flush buffered work when a request, command, or queued job wraps up. For example, a file import might create a temporary directory that should be removed even if an error interrupts the import. Register a callback with `laravel.OnFinish`:

```go
package contacts

import (
	"context"
	"os"

	laravel "go.laravel.com"
)

func Import(ctx context.Context, workingDir string) error {
	laravel.OnFinish(ctx, func(ctx context.Context) error {
		return os.RemoveAll(workingDir)
	})

	// Read and import the contacts...

	return nil
}
```

Laravel runs each callback in registration order with the same context values, even if the handler returns an error. If a callback returns an error or panics, Laravel reports it and continues running the remaining callbacks without affecting the response or exit code.

For HTTP requests, finish callbacks run before the response is sent. If you don't want a callback to delay the response, run it as [background work](#background-work) instead.

<a name="deduplicating-callbacks"></a>
### Deduplicating callbacks

When code runs repeatedly within a single request or job (such as a listener buffering writes during a bulk import), pass a key to `laravel.OnFinishFor` so Laravel keeps at most one pending callback for that key:

```go
laravel.OnFinishFor(ctx, "bulk-ops", func(ctx context.Context) error {
	// Flush buffered changes...

	return nil
})
```

Calling `laravel.OnFinishFor` again with the same key replaces the earlier pending callback in place. Any comparable Go value works as a key, so packages may use an unexported struct type to avoid colliding with other callers.

<a name="when-a-request-ends"></a>
## When a request ends

A request's context carries one more thing: whether anybody still needs the request's work. Laravel cancels the context when the visitor leaves (by closing the page, for example), when the route's [timeout](routing.md#timeouts) passes, when the server is [shutting down](lifecycle.md#shutting-down) and the request is still running at the deadline, and once Laravel has sent the response. For a timeout or a shutdown, Laravel answers the visitor with a `503`.

Go can't stop a running function from outside, so canceling the context doesn't end your handler. Instead, it ends the work that watches the context. A query that received `r` returns an error within moments, your handler fails with that error, and Laravel answers without reporting it, because the handler did nothing wrong. So a handler that passes `r` to every query and HTTP call needs no other code to handle timeouts and shutdown.

A loop that only computes, without waiting on a query or a call, never sees the cancellation. If the loop runs long, check the context yourself on each pass:

```go
for _, row := range rows {
	if err := r.Err(); err != nil {
		return web.Fail(err)
	}

	total += score(row)
}
```

<a name="running-work-after-the-response"></a>
## Running work after the response

Some cleanup must wait until the response has finished sending, such as removing a temporary file that a download sent. Register the cleanup with `r.AfterResponse`, and Laravel runs it once the response has been flushed, whether the request succeeded or failed:

```go
package reports

import (
	"os"

	"go.laravel.com/web"
)

func Download(r *web.Request) *web.Response {
	path, err := build(r, r.PathValue("report"))
	if err != nil {
		return web.Fail(err)
	}

	r.AfterResponse(func() { os.Remove(path) })

	return web.Download(path, "report.pdf")
}
```

Here `build` stands for a function of your own that writes the report and returns its path. The request's context has ended by the time your `AfterResponse` functions run, and the connection stays busy until they return, so keep `AfterResponse` for quick cleanup like this, and run anything slower as [background work](#background-work).

<a name="background-work"></a>
## Background work

A goroutine you start with `go` gets only the context you pass it. If you pass `r`, the goroutine's queries fail as soon as the response is sent, because the request's context has ended by then, and a panic in the goroutine ends your whole application. To run work that doesn't need to hold up the response, like telling a webhook that an order shipped, start it with `r.Background` instead, and the handler returns without waiting for it:

```go
package orders

import (
	"context"

	"go.laravel.com/web"

	"app/store"
	"app/webhooks"
)

func Ship(r *web.Request) *web.Response {
	order, err := store.ShipOrder(r, r.PathValue("order"))
	if err != nil {
		return web.Fail(err)
	}

	r.Background(func(ctx context.Context) error {
		return webhooks.OrderShipped(ctx, order.ID)
	})

	return web.Back()
}
```

Here `app/store` and `app/webhooks` stand for code of your own. The work's `ctx` carries the application and the values you've [added](#adding-to-the-context), and it shares the request's `Once` results, but it doesn't end when the response is sent, so pass that `ctx` to the work, not `r`. If you start the work inside a [transaction](database.md#transactions), it starts once the transaction commits, and a rollback discards it. Read what the work needs from the request before you start it, as the handler loads `order` here, because Laravel closes the request's body and removes its uploaded files once the handler returns.

When the work returns an error or panics, Laravel [reports](errors.md#reporting-errors) it, as it reports a handler's. When the server [shuts down](lifecycle.md#shutting-down), it waits for background work, up to `SERVER_SHUTDOWN_TIMEOUT`. In your tests, a request returns only once the background work it started has finished, so your assertions see what the work did.

Code that has a `ctx` rather than a request (a [command](console.md#background-work), a job, or a scheduled task) starts background work with `laravel.Background`. A command waits for the background work it started before the process exits:

```go
laravel.Background(ctx, func(ctx context.Context) error {
	return webhooks.PostPublished(ctx, post.ID)
})
```

When you need the work's result later in the same handler, or want to run several operations at once, check out the [concurrency and tasks guide](tasks.md).

> [!WARNING]
> Background work isn't a [queue](queues.md). Nothing retries it, and a crash or a deploy that outlasts the shutdown timeout loses it. For work that must happen, such as charging a card or sending a receipt, dispatch a queued job instead.
