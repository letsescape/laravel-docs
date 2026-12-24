# Concurrency and Tasks

- [Introduction](#introduction)
- [Running work concurrently](#running-work-concurrently)
    - [Taking the first result](#taking-the-first-result)
    - [Limiting how many run at once](#limiting-how-many-run-at-once)
- [Time limits and pauses](#time-limits-and-pauses)
- [Background work](#background-work)
- [Starting a task](#starting-a-task)
- [Tasks in a transaction](#tasks-in-a-transaction)
- [Ticks](#ticks)
    - [Choosing where ticks run](#choosing-where-ticks-run)
    - [Testing ticks](#testing-ticks)

<a name="introduction"></a>
## Introduction

Requests often need several independent pieces of data, such as the number of users and the number of orders for a dashboard. If you load them concurrently, the response is only as slow as the slowest query, rather than the sum of them all. Other work, like telling a webhook that an order shipped, doesn't need to hold up the response at all.

The `task` package runs work concurrently, gives work a time limit, and starts work in a goroutine whose result you collect later. Prefer it to a bare `go` statement. Each function you pass receives a context that carries the caller's application, logged-in user, and trace, so queries, the cache, the HTTP client, and logging work in it as they do in your handler. A panic in the function comes back to you as an error that responds with a `500`, where a panic in a goroutine of your own ends the whole process.

<a name="running-work-concurrently"></a>
## Running work concurrently

To run several functions at once and wait for all of them, pass them to `task.Run`. Each function writes its own result, and `Run` returns once every function has returned, so the handler may read the results after it. For example, this dashboard handler counts users and orders concurrently:

```go
package dashboard

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/task"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	var users, orders int

	err := task.Run(r,
		func(ctx context.Context) (err error) {
			users, err = db.Table("users").Count(ctx)
			return err
		},
		func(ctx context.Context) (err error) {
			orders, err = db.Table("orders").Count(ctx)
			return err
		},
	)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]int{"users": users, "orders": orders})
}
```

Pass each function's `ctx` to its work, not `r`. When one function fails, `Run` returns that function's error, and the other functions' contexts end with it as the cause, so a query or HTTP request still in flight stops early rather than doing work nobody will read.

When you have two functions that each return a value, `task.Both` runs them concurrently and returns both values without declaring outer variables:

```go
users, orders, err := task.Both(r,
	func(ctx context.Context) (int, error) { return db.Table("users").Count(ctx) },
	func(ctx context.Context) (int, error) { return db.Table("orders").Count(ctx) },
)
```

When the set of tasks is decided dynamically (in a loop or behind conditionals, for example), create a group with `task.NewGroup`, start each function with `g.Go`, and wait for all of them with `g.Wait`:

```go
g := task.NewGroup(r)
g.Go(func(ctx context.Context) error { return syncContacts(ctx) })
if includeBilling {
	g.Go(func(ctx context.Context) error { return syncInvoices(ctx) })
}
if err := g.Wait(); err != nil {
	return web.Fail(err)
}
```

<a name="taking-the-first-result"></a>
### Taking the first result

Sometimes two services can answer the same question, and you only need whichever answers first. To race several functions and continue as soon as one finishes, pass them to `task.First`, which returns the result of the first function to return. For example, this handler queries two exchange-rate providers and responds with whichever answers first:

```go
package rates

import (
	"context"

	"go.laravel.com/httpclient"
	"go.laravel.com/task"
	"go.laravel.com/web"
)

func Latest(r *web.Request) *web.Response {
	res, err := task.First(r,
		func(ctx context.Context) (*httpclient.Response, error) {
			return httpclient.Get(ctx, "https://rates.example.com/latest")
		},
		func(ctx context.Context) (*httpclient.Response, error) {
			return httpclient.Get(ctx, "https://backup-rates.example.com/latest")
		},
	)
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

The first function to return wins, even when it returns an error. Once one function wins, `First` ends the other functions' contexts and returns without waiting for them, so their requests are canceled and their results are dropped. Queries and HTTP requests stop when their context ends, but a function of your own should check its `ctx` too, so it doesn't keep running after it has lost.

<a name="limiting-how-many-run-at-once"></a>
### Limiting how many run at once

Sometimes you have a list of things to fetch, like the profile of each organization a user belongs to, and the API you call limits how many requests you may send at once. `task.Map` calls a function for each item, with at most the number of calls you give it running at the same time, and returns the results in the order of the items. For example, this handler fetches each organization's profile, five at a time:

```go
package organizations

import (
	"context"

	"go.laravel.com/httpclient"
	"go.laravel.com/task"
	"go.laravel.com/web"
)

func Index(r *web.Request) *web.Response {
	orgs := []string{"laravel", "golang", "kubernetes"}

	responses, err := task.Map(
		r,
		orgs,
		5,
		func(ctx context.Context, org string) (*httpclient.Response, error) {
			return httpclient.URLParameters("org", org).Get(ctx, "https://api.github.com/orgs/{org}")
		},
	)
	if err != nil {
		return web.Fail(err)
	}

	profiles := make([]map[string]any, len(responses))
	for i, res := range responses {
		profile, err := res.JSON[map[string]any]()
		if err != nil {
			return web.Fail(err)
		}
		profiles[i] = profile
	}

	return web.JSON(profiles)
}
```

`responses[0]` is the response for `laravel`, whichever request finished first. When one call fails, `Map` returns that call's error, starts no more calls, and ends the context of the calls still running, as `task.Run` does.

When you don't need a result from each call, use `task.Each` instead. For example, you may send a welcome [mailable](mail.md) to a list of email addresses, sending up to five messages at a time:

```go
err := task.Each(r, emails, 5, func(ctx context.Context, email string) error {
	return mail.To(mail.Addr(email)).Send(ctx, welcome)
})
```

<a name="time-limits-and-pauses"></a>
## Time limits and pauses

An outgoing request waits as long as the remote service takes, which can tie up your handler if the service hangs. To enforce a deadline, pass a limit and a function to `task.Timeout`. The function's context ends at the limit, and `Timeout` returns the function's result, or a `*task.TimeoutError` when the limit passes first:

```go
package rates

import (
	"context"
	"time"

	"go.laravel.com/httpclient"
	"go.laravel.com/task"
	"go.laravel.com/web"
)

func Latest(r *web.Request) *web.Response {
	res, err := task.Timeout(r, 3*time.Second, func(ctx context.Context) (*httpclient.Response, error) {
		return httpclient.Get(ctx, "https://rates.example.com/latest")
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

`Timeout` returns as soon as the limit passes, even if the function ignores its context, and a handler that fails with a `*task.TimeoutError` responds with a `504 Gateway Timeout`. When the work has a fallback, check for the error with `errors.AsType` and use the fallback instead (like the rates you last stored in the [cache](cache.md)):

```go
func Latest(r *web.Request) *web.Response {
	res, err := task.Timeout(r, 3*time.Second, func(ctx context.Context) (*httpclient.Response, error) {
		return httpclient.Get(ctx, "https://rates.example.com/latest")
	})
	if _, ok := errors.AsType[*task.TimeoutError](err); ok {
		rates, _, err := cache.Get[string](r, "rates")
		if err != nil {
			return web.Fail(err)
		}

		return web.Text(rates)
	}
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

To pause (for instance, between calls to a rate-limited API), use `task.Sleep`. Unlike `time.Sleep`, it returns early with an error when its context ends, like when the visitor leaves or the server shuts down, so a long pause doesn't keep work running that nobody needs:

```go
if err := task.Sleep(ctx, 500*time.Millisecond); err != nil {
	return err
}
```

<a name="background-work"></a>
## Background work

When the user doesn't need to wait for some work to finish, start it with `r.Background`. The work starts right away in a goroutine of its own while your handler returns its response. For example, this handler marks an order as shipped and tells a webhook in the background:

```go
package orders

import (
	"context"

	"go.laravel.com/httpclient"
	"go.laravel.com/web"
)

func Ship(r *web.Request) *web.Response {
	id, err := r.PathInt("order")
	if err != nil {
		return web.Fail(err)
	}

	// Mark the order as shipped...

	r.Background(func(ctx context.Context) error {
		_, err := httpclient.JSON(map[string]int64{"order_id": id}).
			EnsureSuccessful().
			Post(ctx, "https://example.com/webhooks/shipped")

		return err
	})

	return web.Back()
}
```

The work's context carries the application, but not the request's cancellation or transaction, so the work carries on once the response has been sent. Read what the work needs from the request before you start it (like the order's ID above), since the request's body and uploads are gone once the handler returns. Laravel [reports](errors.md#reporting-errors) the work's error or panic as it reports a handler's. Inside a transaction, the work starts once the transaction commits, so a webhook never hears about an order that was rolled back.

During a graceful shutdown, the server waits for background work in progress, up to `SERVER_SHUTDOWN_TIMEOUT`. Commands and jobs start background work by passing their `ctx` to `laravel.Background`, and a command waits for its background work before the process exits. To learn more, check out the console guide's section on [background work](console.md#background-work).

> [!WARNING]
> Background work isn't a replacement for a [queue](queues.md). Nothing retries it when it fails, and a crash loses the work that hasn't finished. For work that must succeed, such as charging a card or sending a receipt, dispatch a queued job instead.

<a name="starting-a-task"></a>
## Starting a task

Sometimes you want to start some work, do something else in the meantime, and collect the work's result later in the same handler. `task.Go` starts a function in a goroutine of its own and returns a `*task.Task` at once, and the task's `Wait` method waits for the function and returns its result. A method value like `db.Table("orders").Count` is already a function of a context, so you may pass it directly:

```go
package dashboard

import (
	"go.laravel.com/db"
	"go.laravel.com/task"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	orders := task.Go(r, db.Table("orders").Count)

	users, err := db.Table("users").Count(r)
	if err != nil {
		return web.Fail(err)
	}

	orderCount, err := orders.Wait()
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]int{"users": users, "orders": orderCount})
}
```

`Wait` returns the function's error, or a panic in it as an error. Laravel doesn't report a task's error on its own, so return it from your handler or [report](errors.md#reporting-errors) it yourself.

The function's context ends when the request does. If you never call `Wait`, the function still runs, but the server doesn't wait for it when it shuts down. For work that a graceful shutdown should wait for, use [background work](#background-work).

<a name="tasks-in-a-transaction"></a>
## Tasks in a transaction

Inside a transaction (inside `db.Transaction`, or in a test that uses [`RefreshDatabase`](testing.md#refreshing-the-database)), the functions you pass to the `task` package still run at the same time, and their queries run in the transaction. A transaction runs one query at a time, so the functions' queries take turns on its connection, while their other work, like HTTP requests, runs at once. This means a handler that loads its data with `task.Run` works the same in your tests as it does in production. To run goroutines of your own inside a transaction, check out the database guide's section on [concurrent work in a transaction](database.md#concurrent-work-in-a-transaction).

<a name="ticks"></a>
## Ticks

Sometimes each process of your application keeps state in memory, such as view counts that you buffer and flush every few seconds, rather than writing to the database on every request. A tick runs a function at an interval inside each running server process and each [queue worker](queues.md#running-the-worker). List your ticks in `Options.Ticks` in `bootstrap/app.go`:

```go
func Options() laravel.Options {
	return laravel.Options{
		// ...
		Ticks: []laravel.Tick{
			{
				Name:          "flush-view-counts",
				Every:         10 * time.Second,
				When:          func(host laravel.Host) bool { return host.IsServer() },
				Run:           flushViewCounts,
				RunOnShutdown: true,
			},
		},
	}
}

func flushViewCounts(ctx context.Context) error {
	return services.From(ctx).ViewCounts.Flush(ctx)
}
```

Here `ViewCounts` stands for a service of your own that buffers the counts in memory. A tick's `Run` function receives a context that carries the application, so your services, configuration, queries, and logging work in it as they do in a handler. Laravel [reports](errors.md#reporting-errors) a tick's error or panic, as it reports a handler's, and the next tick runs as usual. A [package](packages.md) adds ticks with `app.Ticks` in its `Register` method.

The interval counts from when the previous tick finishes, so ticks never overlap. You may configure a tick with these fields:

| Field | Effect |
| --- | --- |
| `Name` | Names the tick in its log lines and in [tests](#testing-ticks). Every tick needs a name of its own. |
| `Immediately` | Runs the first tick as soon as the process starts, rather than one interval later. |
| `Jitter` | Waits up to this much longer or shorter than the interval, at random, so processes started together don't tick in lockstep. It must be shorter than `Every`. |
| `RunOnShutdown` | Runs the tick one final time when the process stops, after the requests, jobs, and background work in progress finish, so what they buffered isn't lost. |
| `When` | Runs the tick only in the [hosts](#choosing-where-ticks-run) for which the function returns `true`. |

Ticks run in `serve`, in every [queue worker](queues.md#running-the-worker) (`queue:work`), and in [long-running console commands](console.md#long-running-commands) that implement `WithTicks() bool`. Other commands, the scheduler, and tests don't run them on their own.

> [!NOTE]
> Every matching process runs every tick independently. For work that should run once across all your servers, or at a time of day, use the [scheduler](scheduling.md) instead.

<a name="choosing-where-ticks-run"></a>
### Choosing where ticks run

Some ticks only apply to one kind of process. For example, if only HTTP requests increment your buffered view counts, queue workers have nothing to flush. Set `When` on a tick to inspect the current `laravel.Host` and return `true` when the tick should run (Laravel calls `When` before each tick, so you may also check configuration values):

```go
Ticks: []laravel.Tick{
	{
		Name:  "flush-view-counts",
		Every: 10 * time.Second,
		When:  func(host laravel.Host) bool { return host.IsServer() },
		Run:   flushViewCounts,
	},
	{
		Name:  "flush-job-metrics",
		Every: 10 * time.Second,
		When:  func(host laravel.Host) bool { return host.IsWorker() },
		Run:   flushJobMetrics,
	},
	{
		Name:  "flush-priority-metrics",
		Every: 10 * time.Second,
		When: func(host laravel.Host) bool {
			return host.IsWorker() && slices.Contains(host.Queues, "high")
		},
		Run: flushPriorityMetrics,
	},
}
```

`host.IsServer()` matches the HTTP server, `host.IsWorker()` matches `queue:work` (with `host.Connection` and `host.Queues`), and `host.IsCommand()` matches a [long-running command](console.md#long-running-commands) that enables ticks (with `host.Command`).

You may also inspect the current host anywhere in your application (inside a job or service, for example) by calling `laravel.CurrentHost(ctx)`. It returns `false` in one-off console commands and tests:

```go
if host, ok := laravel.CurrentHost(ctx); ok && host.IsWorker() {
	// Running in a queue worker...
}
```

<a name="testing-ticks"></a>
### Testing ticks

Tests don't run ticks on a timer. To run a tick in a test, call the client's `Tick` method with the tick's name, then assert on what the tick did. With [`RefreshDatabase`](testing.md#refreshing-the-database), the tick's queries run in the client's transaction:

```go
func TestFlushingSavesViewCounts(t *testing.T) {
	client := tests.New(t)

	if err := client.Tick("flush-view-counts"); err != nil {
		t.Fatal(err)
	}

	// Assert on what the tick saved...
}
```
