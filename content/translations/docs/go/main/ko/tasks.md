<!-- # Concurrency and tasks -->
# Concurrency and tasks

<!--
- [Introduction](#introduction)
- [Running work concurrently](#running-work-concurrently)
    - [Taking the first result](#taking-the-first-result)
- [Time limits and pauses](#time-limits-and-pauses)
- [Starting a task](#starting-a-task)
- [Tasks in a transaction](#tasks-in-a-transaction)
- [Background work](#background-work)
- [Ticks](#ticks)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Running work concurrently](#running-work-concurrently)
    - [Taking the first result](#taking-the-first-result)
- [Time limits and pauses](#time-limits-and-pauses)
- [Starting a task](#starting-a-task)
- [Tasks in a transaction](#tasks-in-a-transaction)
- [Background work](#background-work)
- [Ticks](#ticks)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Requests often need several independent pieces of data, such as the number of users and the number of orders for a dashboard. If you load them concurrently, the response is only as slow as the slowest query, rather than the sum of them all. Other work, such as telling a webhook that an order shipped, doesn't need to hold up the response at all. -->
요청에는 대시보드의 사용자 수와 주문 수처럼 서로 독립적인 여러 데이터가 필요한 경우가 많습니다. 이를 동시에 불러오면 응답 시간은 모든 쿼리의 실행 시간을 합한 값이 아니라 가장 느린 쿼리의 실행 시간만큼만 걸립니다. 주문이 배송되었음을 웹훅에 알리는 등의 다른 작업은 응답을 전혀 지연시킬 필요가 없습니다.

<!-- The `task` package runs work concurrently, gives work a time limit, and starts work in a goroutine whose result you collect later. Prefer it to a bare `go` statement. Each function you pass receives a context that carries the caller's application, logged-in user, and trace, so queries, the cache, the HTTP client, and logging work in it as they do in your handler. A panic in the function comes back to you as an error that responds with a `500`, where a panic in a goroutine of your own ends the whole process. -->
`task` 패키지는 작업을 동시에 실행하고, 작업에 시간 제한을 설정하며, 나중에 결과를 수집할 수 있도록 고루틴에서 작업을 시작합니다. `go` 문을 직접 사용하는 것보다 이 패키지를 사용하는 것이 좋습니다. 전달하는 각 함수는 호출자의 애플리케이션, 로그인한 사용자, 트레이스가 담긴 컨텍스트를 받으므로 쿼리, 캐시, HTTP 클라이언트, 로깅이 핸들러에서와 동일하게 작동합니다. 함수에서 발생한 패닉은 `500` 응답을 반환하는 오류로 전달되지만, 직접 만든 고루틴에서 발생한 패닉은 전체 프로세스를 종료합니다.

<a name="running-work-concurrently"></a>
<!-- ## Running work concurrently -->
## Running work concurrently

<!-- To run several functions at once and wait for all of them, pass them to `task.Run`. Each function writes its own result, and `Run` returns once every function has returned, so the handler may read the results after it. For example, this dashboard handler counts users and orders concurrently: -->
여러 함수를 한꺼번에 실행하고 모두 완료될 때까지 기다리려면 `task.Run`에 전달하세요. 각 함수는 자신의 결과를 기록하고, `Run`은 모든 함수가 반환된 후에 반환되므로 핸들러는 그 이후에 결과를 읽을 수 있습니다. 예를 들어 다음 대시보드 핸들러는 사용자 수와 주문 수를 동시에 집계합니다:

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

<!-- Pass each function's `ctx` to its work, not `r`. When one function fails, `Run` returns that function's error, and the other functions' contexts end with it as the cause, so a query or HTTP request still in flight stops early rather than doing work nobody will read. -->
각 함수의 작업에는 `r`이 아니라 해당 함수의 `ctx`을 전달하세요. 함수 하나가 실패하면 `Run`은 해당 함수의 오류를 반환하고, 다른 함수들의 컨텍스트도 그 오류를 원인으로 종료됩니다. 따라서 아직 진행 중인 쿼리나 HTTP 요청은 아무도 읽지 않을 결과를 위한 작업을 계속하는 대신 일찍 중단됩니다.

<a name="taking-the-first-result"></a>
<!-- ### Taking the first result -->
### Taking the first result

<!-- Sometimes two services can answer the same question, and you only need whichever answers first, such as two exchange-rate providers. `task.First` runs the functions concurrently and returns the result of the first one to finish. For example, this handler takes the faster of two providers: -->
두 환율 제공업체처럼 두 서비스가 같은 질문에 답할 수 있고, 먼저 도착하는 응답만 필요한 경우가 있습니다. `task.First`은 함수들을 동시에 실행하고 가장 먼저 완료된 함수의 결과를 반환합니다. 예를 들어 다음 핸들러는 두 제공업체 중 더 빠른 쪽의 결과를 사용합니다:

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

<!-- The first function to return wins, even when it returns an error. Once one function wins, `First` ends the other functions' contexts and returns without waiting for them, so their requests are canceled and their results are dropped. -->
가장 먼저 반환하는 함수가 선택되며, 오류를 반환하더라도 마찬가지입니다. 함수 하나가 선택되면 `First`은 다른 함수들의 컨텍스트를 종료하고 해당 함수들을 기다리지 않고 반환하므로, 해당 요청들은 취소되고 결과는 버려집니다.

<a name="time-limits-and-pauses"></a>
<!-- ## Time limits and pauses -->
## Time limits and pauses

<!-- An outgoing request waits as long as the remote service takes, which ties up your handler if the service hangs. To give work a deadline, pass a limit and a function to `task.Timeout`. The function's context ends at the limit, and `Timeout` returns the function's result, or a `*task.TimeoutError` when the limit passes first: -->
외부로 보내는 요청은 원격 서비스가 응답할 때까지 기다리므로, 서비스가 멈추면 핸들러도 묶여 있게 됩니다. 작업에 기한을 설정하려면 제한 시간과 함수를 `task.Timeout`에 전달하세요. 함수의 컨텍스트는 제한 시간에 도달하면 종료되며, `Timeout`은 함수의 결과를 반환하거나 제한 시간이 먼저 지나면 `*task.TimeoutError`을 반환합니다:

```go
res, err := task.Timeout(r, 3*time.Second, func(ctx context.Context) (*httpclient.Response, error) {
	return httpclient.Get(ctx, "https://rates.example.com/latest")
})
if err != nil {
	return web.Fail(err)
}
```

<!-- A handler that fails with a `*task.TimeoutError` responds with a `504 Gateway Timeout`. When the work has a fallback, check for the error and use the fallback instead, such as the rates you last stored in the [cache](cache.md): -->
`*task.TimeoutError` 오류로 실패하는 핸들러는 `504 Gateway Timeout`로 응답합니다. 작업에 대체 수단이 있다면 오류를 확인하고 대신 대체 수단을 사용하세요. 예를 들어 [cache](cache.md)에 마지막으로 저장한 환율을 사용할 수 있습니다:

```go
if _, ok := errors.AsType[*task.TimeoutError](err); ok {
	// Return the cached rates...
}
```

<!-- `Timeout` returns as soon as the limit passes, even if the function ignores its context. The `*task.TimeoutError` also matches `context.DeadlineExceeded` with `errors.Is`. -->
`Timeout`는 함수가 자신의 컨텍스트를 무시하더라도 제한 시간이 지나면 즉시 반환합니다. `*task.TimeoutError`는 `errors.Is`를 사용할 때 `context.DeadlineExceeded`와도 일치합니다.

<!-- To pause, such as between calls to an API that limits how often you may call it, use `task.Sleep`. Unlike `time.Sleep`, it returns early with an error when its context ends, such as when the visitor leaves or the server shuts down, so a long pause doesn't keep work running that nobody needs: -->
호출 빈도를 제한하는 API의 호출 사이처럼 잠시 대기해야 할 때는 `task.Sleep`를 사용하세요. `time.Sleep`와 달리, 방문자가 페이지를 떠나거나 서버가 종료되는 등 컨텍스트가 종료되면 오류와 함께 일찍 반환하므로, 대기 시간이 길어도 아무도 필요로 하지 않는 작업이 계속 실행되지 않습니다:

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

<!-- Here `shipping.Notify` stands for code of your own that calls another service. -->
여기서 `shipping.Notify`는 다른 서비스를 호출하는 여러분의 코드를 나타냅니다.

<a name="starting-a-task"></a>
<!-- ## Starting a task -->
## Starting a task

<!-- Sometimes you want to start some work, do something else in the meantime, and collect the work's result later in the same handler. `task.Go` starts a function in a goroutine of its own and returns a `*task.Task` at once. Its `Wait` method waits for the function and returns its result. A method value such as `db.Table("orders").Count` is already a function of a context, so you may pass it directly: -->
때로는 작업을 시작하고 그동안 다른 일을 한 다음, 같은 핸들러에서 나중에 작업 결과를 받아야 할 수 있습니다. `task.Go`는 별도의 고루틴에서 함수를 시작하고 즉시 `*task.Task`를 반환합니다. 이 값의 `Wait` 메서드는 함수가 끝날 때까지 기다린 후 그 결과를 반환합니다. `db.Table("orders").Count`와 같은 메서드 값은 이미 컨텍스트를 인자로 받는 함수이므로 직접 전달할 수 있습니다:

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

<!-- `Wait` returns the function's error, or a panic in it as an error, and nothing else reports them, so return them from your handler or [report](errors.md#reporting-errors) them yourself. The function's context ends when the request does. If you never call `Wait`, the function still runs, but the server doesn't wait for it when it shuts down. For work that shutdown should wait for, use [background work](#background-work). -->
`Wait`는 함수의 오류를 반환하거나 함수에서 발생한 패닉을 오류로 반환하며, 이를 보고하는 다른 수단은 없으므로 핸들러에서 반환하거나 직접 [report](errors.md#reporting-errors) 처리하세요. 함수의 컨텍스트는 요청이 끝날 때 종료됩니다. `Wait`를 한 번도 호출하지 않아도 함수는 계속 실행되지만, 서버는 종료할 때 이 함수를 기다리지 않습니다. 서버 종료 시 기다려야 하는 작업에는 [background work](#background-work)를 사용하세요.

<a name="tasks-in-a-transaction"></a>
<!-- ## Tasks in a transaction -->
## Tasks in a transaction

<!-- A transaction runs one query at a time. Inside one, such as inside `db.Transaction` or in a test that uses [`RefreshDatabase`](testing.md#refreshing-the-database), the functions you pass to the `task` package run one after another in your goroutine, in the order you pass them. `task.Go` runs its function before it returns, and `task.First` returns the first function's result. Your code gets the same results as it does outside a transaction, so a handler that loads its data with `task.Run` works the same in your tests. -->
트랜잭션은 한 번에 쿼리 하나를 실행합니다. `db.Transaction` 내부나 [`RefreshDatabase`](testing.md#refreshing-the-database)를 사용하는 테스트처럼 트랜잭션 안에서는 `task` 패키지에 전달한 함수가 전달한 순서대로 현재 고루틴에서 차례로 실행됩니다. `task.Go`는 반환하기 전에 함수를 실행하고, `task.First`는 첫 번째 함수의 결과를 반환합니다. 코드는 트랜잭션 밖에서와 동일한 결과를 얻으므로, `task.Run`로 데이터를 불러오는 핸들러는 테스트에서도 동일하게 동작합니다.

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- When nobody needs to wait for some work, such as telling a webhook that an order shipped, start it with `r.Background` in a handler, or with `laravel.Background` in a command or a job. The handler returns its response right away, while the work keeps running with a context that carries the application but not the request's cancellation or transaction: -->
주문이 배송되었음을 웹훅에 알리는 일처럼 아무도 작업이 끝나기를 기다릴 필요가 없다면, 핸들러에서는 `r.Background`로, 명령이나 작업에서는 `laravel.Background`로 시작하세요. 핸들러는 즉시 응답을 반환하고, 작업은 애플리케이션을 포함하지만 요청의 취소나 트랜잭션은 포함하지 않는 컨텍스트로 계속 실행됩니다:

```go
r.Background(func(ctx context.Context) error {
	return webhooks.OrderShipped(ctx, order.ID)
})
```

<!-- Laravel reports the work's error or panic, and the server waits for the work when it shuts down, up to `SERVER_SHUTDOWN_TIMEOUT`. To learn more, check out the context guide's section on [background work](context.md#background-work). -->
Laravel은 작업의 오류나 패닉을 보고하며, 서버는 종료 시 최대 `SERVER_SHUTDOWN_TIMEOUT` 동안 작업이 끝나기를 기다립니다. 자세한 내용은 컨텍스트 가이드의 [background work](context.md#background-work) 섹션을 참고하세요.

<!--
> [!WARNING]
> Background work isn't a [queue](queues.md). Nothing retries it, and a crash loses it. For work that must happen, such as charging a card or sending a receipt, dispatch a queued job instead.
-->
> [!WARNING]
> 백그라운드 작업은 [queue](queues.md)가 아닙니다. 재시도되지 않으며, 비정상 종료 시 유실됩니다. 카드 결제나 영수증 전송처럼 반드시 수행해야 하는 작업은 대신 큐 작업으로 디스패치하세요.

<a name="ticks"></a>
<!-- ## Ticks -->
## Ticks

<!-- Some state lives in each server's memory, such as view counts that you buffer so that you don't write to the database on every request. A tick runs a function at an interval inside each server process, so you may flush that state every few seconds. List your ticks in `Options.Ticks` in `bootstrap/app.go`: -->
요청마다 데이터베이스에 쓰지 않도록 버퍼링하는 조회 수처럼, 일부 상태는 각 서버의 메모리에 저장됩니다. 틱은 각 서버 프로세스 내에서 일정 간격으로 함수를 실행하므로, 몇 초마다 해당 상태를 플러시할 수 있습니다. `bootstrap/app.go`의 `Options.Ticks`에 틱을 나열하세요:

```go
Ticks: []laravel.Tick{
	{Name: "flush-view-counts", Every: 10 * time.Second, Run: counts.Flush, RunOnShutdown: true},
},
```

<!-- Only `serve` runs ticks. In a test, run a tick by its name with the client's `Tick` method, then assert on what it did: -->
`serve`만 틱을 실행합니다. 테스트에서는 클라이언트의 `Tick` 메서드로 이름을 지정해 틱을 실행한 다음, 수행 결과를 검증하세요:

```go
if err := client.Tick("flush-view-counts"); err != nil {
	t.Fatal(err)
}
```

<!-- To learn about a tick's other fields, such as `Immediately` and `Jitter`, check out the scheduling guide's section on [ticks](scheduling.md#ticks). -->
`Immediately` 및 `Jitter` 같은 틱의 다른 필드에 관해 알아보려면 스케줄링 가이드의 [ticks](scheduling.md#ticks) 섹션을 참고하세요.
