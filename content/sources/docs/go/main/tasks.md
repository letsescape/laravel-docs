# Concurrency and tasks

- [Introduction](#introduction)
- [Running work concurrently](#running-work-concurrently)
    - [Taking the first result](#taking-the-first-result)
- [Time limits and pauses](#time-limits-and-pauses)
- [Starting a task](#starting-a-task)
- [Tasks in a transaction](#tasks-in-a-transaction)
- [Background work](#background-work)
- [Ticks](#ticks)

<a name="introduction"></a>
## Introduction

Requests often need several independent pieces of data, such as the number of users and the number of orders for a dashboard. If you load them concurrently, the response is only as slow as the slowest query, rather than the sum of them all. Other work, such as telling a webhook that an order shipped, doesn't need to hold up the response at all.

The `task` package runs work concurrently, gives work a time limit, and starts work in a goroutine whose result you collect later. Prefer it to a bare `go` statement. Each function you pass receives a context that carries the caller's application, logged-in user, and trace, so queries, the cache, the HTTP client, and logging work in it as they do in your handler. A panic in the function comes back to you as an error that responds with a `500`, where a panic in a goroutine of your own ends the whole process.

<a name="running-work-concurrently"></a>
## Running work concurrently

To run several functions at once and wait for all of them, pass them to `task.Run`. Each function writes its own result, and `Run` returns once every function has returned, so the handler may read the results after it. For example, this dashboard handler counts users and orders concurrently:

```go
package dashboard

import (
	"context"

	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/task"
	"github.com/laravel/go-framework/web"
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

<a name="taking-the-first-result"></a>
### Taking the first result

Sometimes two services can answer the same question, and you only need whichever answers first, such as two exchange-rate providers. `task.First` runs the functions concurrently and returns the result of the first one to finish. For example, this handler takes the faster of two providers:

```go
package rates

import (
	"context"

	"github.com/laravel/go-framework/httpclient"
	"github.com/laravel/go-framework/task"
	"github.com/laravel/go-framework/web"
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

The first function to return wins, even when it returns an error. Once one function wins, `First` ends the other functions' contexts and returns without waiting for them, so their requests are canceled and their results are dropped.

<a name="time-limits-and-pauses"></a>
## Time limits and pauses

An outgoing request waits as long as the remote service takes, which ties up your handler if the service hangs. To give work a deadline, pass a limit and a function to `task.Timeout`. The function's context ends at the limit, and `Timeout` returns the function's result, or a `*task.TimeoutError` when the limit passes first:

```go
res, err := task.Timeout(r, 3*time.Second, func(ctx context.Context) (*httpclient.Response, error) {
	return httpclient.Get(ctx, "https://rates.example.com/latest")
})
if err != nil {
	return web.Fail(err)
}
```

A handler that fails with a `*task.TimeoutError` responds with a `504 Gateway Timeout`. When the work has a fallback, check for the error and use the fallback instead, such as the rates you last stored in the [cache](cache.md):

```go
if _, ok := errors.AsType[*task.TimeoutError](err); ok {
	// Return the cached rates...
}
```

`Timeout` returns as soon as the limit passes, even if the function ignores its context. The `*task.TimeoutError` also matches `context.DeadlineExceeded` with `errors.Is`.

To pause, such as between calls to an API that limits how often you may call it, use `task.Sleep`. Unlike `time.Sleep`, it returns early with an error when its context ends, such as when the visitor leaves or the server shuts down, so a long pause doesn't keep work running that nobody needs:

```go
for _, order := range orders {
	if err := shipping.Notify(ctx, order); err != nil {
		return err
	}
	if err := task.Sleep(ctx, 500*time.Millisecond); err != nil {
		return err
	}
}
```

Here `shipping.Notify` stands for code of your own that calls another service.

<a name="starting-a-task"></a>
## Starting a task

Sometimes you want to start some work, do something else in the meantime, and collect the work's result later in the same handler. `task.Go` starts a function in a goroutine of its own and returns a `*task.Task` at once. Its `Wait` method waits for the function and returns its result. A method value such as `db.Table("orders").Count` is already a function of a context, so you may pass it directly:

```go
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

`Wait` returns the function's error, or a panic in it as an error, and nothing else reports them, so return them from your handler or [report](errors.md#reporting-errors) them yourself. The function's context ends when the request does. If you never call `Wait`, the function still runs, but the server doesn't wait for it when it shuts down. For work that shutdown should wait for, use [background work](#background-work).

<a name="tasks-in-a-transaction"></a>
## Tasks in a transaction

A transaction runs one query at a time. Inside one, such as inside `db.Transaction` or in a test that uses [`RefreshDatabase`](testing.md#refreshing-the-database), the functions you pass to the `task` package run one after another in your goroutine, in the order you pass them. `task.Go` runs its function before it returns, and `task.First` returns the first function's result. Your code gets the same results as it does outside a transaction, so a handler that loads its data with `task.Run` works the same in your tests.

<a name="background-work"></a>
## Background work

When nobody needs to wait for some work, such as telling a webhook that an order shipped, start it with `r.Background` in a handler, or with `laravel.Background` in a command or a job. The handler returns its response right away, while the work keeps running with a context that carries the application but not the request's cancellation or transaction:

```go
r.Background(func(ctx context.Context) error {
	return webhooks.OrderShipped(ctx, order.ID)
})
```

Laravel reports the work's error or panic, and the server waits for the work when it shuts down, up to `SERVER_SHUTDOWN_TIMEOUT`. To learn more, check out the context guide's section on [background work](context.md#background-work).

> [!WARNING]
> Background work isn't a [queue](queues.md). Nothing retries it, and a crash loses it. For work that must happen, such as charging a card or sending a receipt, dispatch a queued job instead.

<a name="ticks"></a>
## Ticks

Some state lives in each server's memory, such as view counts that you buffer so that you don't write to the database on every request. A tick runs a function at an interval inside each server process, so you may flush that state every few seconds. List your ticks in `Options.Ticks` in `bootstrap/app.go`:

```go
Ticks: []laravel.Tick{
	{Name: "flush-view-counts", Every: 10 * time.Second, Run: counts.Flush, RunOnShutdown: true},
},
```

Only `serve` runs ticks. In a test, run a tick by its name with the client's `Tick` method, then assert on what it did:

```go
if err := client.Tick("flush-view-counts"); err != nil {
	t.Fatal(err)
}
```

To learn about a tick's other fields, such as `Immediately` and `Jitter`, check out the scheduling guide's section on [ticks](scheduling.md#ticks).
