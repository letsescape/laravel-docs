<!-- # Concurrency and Tasks -->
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
<!-- ## Introduction -->
## Introduction

<!-- Requests often need several independent pieces of data, such as the number of users and the number of orders for a dashboard. If you load them concurrently, the response is only as slow as the slowest query, rather than the sum of them all. Other work, such as telling a webhook that an order shipped, doesn't need to hold up the response at all. -->
요청에는 대시보드의 사용자 수와 주문 수처럼 서로 독립적인 여러 데이터가 필요한 경우가 많습니다. 이를 동시에 로드하면 응답 시간은 모든 쿼리의 소요 시간을 합한 만큼이 아니라 가장 느린 쿼리만큼만 걸립니다. 주문이 발송됐음을 웹훅에 알리는 등의 다른 작업은 응답을 전혀 지연시킬 필요가 없습니다.

<!-- The `task` package runs work concurrently, gives work a time limit, and starts work in a goroutine whose result you collect later. Prefer it to a bare `go` statement. Each function you pass receives a context that carries the caller's application, logged-in user, and trace, so queries, the cache, the HTTP client, and logging work in it as they do in your handler. A panic in the function comes back to you as an error that responds with a `500`, where a panic in a goroutine of your own ends the whole process. -->
`task` 패키지는 작업을 동시에 실행하고, 실행 시간을 제한하며, 나중에 결과를 받을 고루틴에서 작업을 시작합니다. 단독 `go` 문보다 이 패키지를 우선 사용하세요. 전달하는 각 함수는 호출자의 애플리케이션, 로그인한 사용자, 트레이스를 담은 컨텍스트를 받으므로, 쿼리, 캐시, HTTP 클라이언트, 로깅이 핸들러에서와 동일하게 작동합니다. 함수의 패닉은 `500` 응답을 만드는 오류로 돌아오지만, 직접 만든 고루틴의 패닉은 프로세스 전체를 종료합니다.

<a name="running-work-concurrently"></a>
<!-- ## Running work concurrently -->
## Running work concurrently

<!-- To run several functions at once and wait for all of them, pass them to `task.Run`. Each function writes its own result, and `Run` returns once every function has returned, so the handler may read the results after it. For example, this dashboard handler counts users and orders concurrently: -->
여러 함수를 동시에 실행하고 모두 끝날 때까지 기다리려면 `task.Run`에 전달하세요. 각 함수는 자신의 결과를 기록하며, `Run`은 모든 함수가 반환한 뒤 반환하므로 핸들러는 그 후 결과를 읽을 수 있습니다. 예를 들어 다음 대시보드 핸들러는 사용자 수와 주문 수를 동시에 계산합니다:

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

<!-- Pass each function's `ctx` to its work, not `r`. When one function fails, `Run` returns that function's error, and the other functions' contexts end with it as the cause, so a query or HTTP request still in flight stops early rather than doing work nobody will read. -->
각 함수의 작업에는 `r` 대신 해당 함수의 `ctx`를 전달하세요. 한 함수가 실패하면 `Run`은 해당 오류를 반환하고, 다른 함수의 컨텍스트도 그 오류를 원인으로 종료됩니다. 따라서 아직 실행 중인 쿼리나 HTTP 요청은 아무도 읽지 않을 결과를 계속 만드는 대신 일찍 중단됩니다.

<!-- When you have two functions that each return a value, `task.Both` runs them concurrently and returns both values without declaring outer variables: -->
각각 값을 반환하는 함수가 두 개 있다면, `task.Both`로 동시에 실행하고 외부 변수를 선언하지 않고도 두 값을 반환받을 수 있습니다:

```go
users, orders, err := task.Both(r,
	func(ctx context.Context) (int, error) { return db.Table("users").Count(ctx) },
	func(ctx context.Context) (int, error) { return db.Table("orders").Count(ctx) },
)
```

<!-- When the set of tasks is decided dynamically, such as in a loop or behind conditionals, create a group with `task.NewGroup`, start each function with `g.Go`, and wait for all of them with `g.Wait`: -->
반복문이나 조건문처럼 태스크 집합을 동적으로 결정한다면 `task.NewGroup`으로 그룹을 만들고, `g.Go`로 각 함수를 시작한 뒤 `g.Wait`로 모두 끝날 때까지 기다리세요:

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
<!-- ### Taking the first result -->
### Taking the first result

<!-- Sometimes two services can answer the same question, and you only need whichever answers first. To race several functions and continue as soon as one finishes, pass them to `task.First`, which returns the result of the first function to return. For example, this handler queries two exchange-rate providers and responds with whichever answers first: -->
두 서비스가 같은 질문에 답할 수 있고 먼저 오는 응답만 필요한 경우가 있습니다. 여러 함수를 경쟁시켜 하나가 끝나자마자 계속 진행하려면 `task.First`에 전달하세요. 가장 먼저 반환한 함수의 결과를 반환합니다. 예를 들어 다음 핸들러는 환율 프로바이더 두 곳에 쿼리하고 먼저 도착한 응답을 반환합니다:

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

<!-- The first function to return wins, even when it returns an error. Once one function wins, `First` ends the other functions' contexts and returns without waiting for them, so their requests are canceled and their results are dropped. Queries and HTTP requests stop when their context ends, but a function of your own should check its `ctx` too, so it doesn't keep running after it has lost. -->
가장 먼저 반환하는 함수가 오류를 반환하더라도 그 결과를 채택합니다. 함수 하나가 먼저 끝나면 `First`는 다른 함수의 컨텍스트를 종료하고 기다리지 않은 채 반환하므로, 나머지 요청은 취소되고 결과는 버려집니다. 쿼리와 HTTP 요청은 컨텍스트가 종료되면 중단되지만, 직접 작성한 함수도 `ctx`를 확인해 경쟁에서 뒤처진 뒤 계속 실행되지 않게 해야 합니다.

<a name="limiting-how-many-run-at-once"></a>
<!-- ### Limiting how many run at once -->
### Limiting how many run at once

<!-- Sometimes you have a list of things to fetch, such as the profile of each organization a user belongs to, and the API you call limits how many requests you may send at once. `task.Map` calls a function for each item, with at most the number of calls you give it running at the same time, and returns the results in the order of the items. For example, this handler fetches each organization's profile, five at a time: -->
사용자가 속한 각 조직의 프로필처럼 가져올 대상이 여러 개 있고, 호출할 API가 동시 요청 수를 제한하는 경우가 있습니다. `task.Map`은 각 항목마다 함수를 호출하되, 동시에 실행되는 호출 수를 지정한 개수 이하로 제한하고 항목 순서대로 결과를 반환합니다. 예를 들어 다음 핸들러는 각 조직의 프로필을 한 번에 다섯 개씩 가져옵니다:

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

<!-- `responses[0]` is the response for `laravel`, whichever request finished first. When one call fails, `Map` returns that call's error, starts no more calls, and ends the context of the calls still running, as `task.Run` does. -->
어떤 요청이 먼저 끝나든 `responses[0]`은 `laravel`의 응답입니다. 한 호출이 실패하면 `Map`은 해당 오류를 반환하고 더 이상 새 호출을 시작하지 않으며, `task.Run`처럼 아직 실행 중인 호출의 컨텍스트를 종료합니다.

<!-- When the work produces no result slice, such as sending notifications to a list of recipients, use `task.Each` instead: -->
수신자 목록에 알림을 보내는 것처럼 결과 슬라이스를 만들지 않는 작업에는 `task.Each`를 사용하세요:

```go
err := task.Each(r, emails, 5, func(ctx context.Context, email string) error {
	return mail.Send(ctx, email, welcome)
})
```

<a name="time-limits-and-pauses"></a>
<!-- ## Time limits and pauses -->
## Time limits and pauses

<!-- An outgoing request waits as long as the remote service takes, which can tie up your handler if the service hangs. To enforce a deadline, pass a limit and a function to `task.Timeout`. The function's context ends at the limit, and `Timeout` returns the function's result, or a `*task.TimeoutError` when the limit passes first: -->
외부로 보내는 요청은 원격 서비스가 걸리는 시간만큼 기다리므로, 서비스가 멈추면 핸들러도 계속 대기할 수 있습니다. 시간 제한을 적용하려면 제한 시간과 함수를 `task.Timeout`에 전달하세요. 제한 시간에 도달하면 함수의 컨텍스트가 종료되고, `Timeout`은 함수 결과를 반환하거나 제한 시간이 먼저 지나면 `*task.TimeoutError`를 반환합니다:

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

<!-- `Timeout` returns as soon as the limit passes, even if the function ignores its context, and a handler that fails with a `*task.TimeoutError` responds with a `504 Gateway Timeout`. When the work has a fallback, check for the error with `errors.AsType` and use the fallback instead, such as the rates you last stored in the [cache](cache.md): -->
함수가 컨텍스트를 무시하더라도 `Timeout`은 제한 시간이 지나면 즉시 반환하며, `*task.TimeoutError`로 실패한 핸들러는 `504 Gateway Timeout`으로 응답합니다. 대체 수단이 있는 작업이라면 `errors.AsType`으로 오류를 확인한 뒤 [cache](cache.md)에 마지막으로 저장한 환율처럼 대체 값을 사용하세요:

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

<!-- To pause, such as between calls to an API that limits how often you may call it, use `task.Sleep`. Unlike `time.Sleep`, it returns early with an error when its context ends, such as when the visitor leaves or the server shuts down, so a long pause doesn't keep work running that nobody needs: -->
호출 빈도를 제한하는 API에 요청하는 사이처럼 잠시 멈추려면 `task.Sleep`을 사용하세요. `time.Sleep`과 달리 방문자가 페이지를 떠나거나 서버가 종료되는 등 컨텍스트가 끝나면 오류와 함께 일찍 반환하므로, 긴 대기 시간 때문에 필요 없는 작업이 계속 실행되지 않습니다:

```go
if err := task.Sleep(ctx, 500*time.Millisecond); err != nil {
	return err
}
```

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- When the user doesn't need to wait for some work to finish, start it with `r.Background`. The work starts right away in a goroutine of its own while your handler returns its response. For example, this handler marks an order as shipped and tells a webhook in the background: -->
사용자가 완료를 기다릴 필요가 없는 작업은 `r.Background`로 시작하세요. 핸들러가 응답을 반환하는 동안 작업은 독립된 고루틴에서 즉시 시작됩니다. 예를 들어 다음 핸들러는 주문을 발송한 것으로 표시하고 백그라운드에서 웹훅에 알립니다:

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

<!-- The work's context carries the application, but not the request's cancellation or transaction, so the work carries on once the response has been sent. Read what the work needs from the request before you start it, such as the order's ID above, since the request's body and uploads are gone once the handler returns. Laravel [reports](errors.md#reporting-errors) the work's error or panic as it reports a handler's. Inside a transaction, the work starts once the transaction commits, so a webhook never hears about an order that was rolled back. -->
작업의 컨텍스트는 애플리케이션을 담지만 요청의 취소나 트랜잭션은 포함하지 않으므로, 응답 전송 후에도 작업이 계속됩니다. 핸들러가 반환되면 요청 본문과 업로드가 사라지므로, 앞의 주문 ID처럼 작업에 필요한 값은 시작 전에 요청에서 읽으세요. Laravel은 핸들러와 마찬가지로 작업의 오류나 패닉을 보고([reports](errors.md#reporting-errors))합니다. 트랜잭션 안에서는 커밋 이후에 작업을 시작하므로, 롤백된 주문이 웹훅에 전달되는 일은 없습니다.

<!-- During a graceful shutdown, the server waits for background work in progress, up to `SERVER_SHUTDOWN_TIMEOUT`. Commands and jobs start background work by passing their `ctx` to `laravel.Background`, and a command waits for its background work before the process exits. To learn more, check out the console guide's section on [background work](console.md#background-work). -->
정상 종료 중 서버는 `SERVER_SHUTDOWN_TIMEOUT`까지 진행 중인 백그라운드 작업을 기다립니다. 명령어와 잡은 자신의 `ctx`를 `laravel.Background`에 전달해 백그라운드 작업을 시작하며, 명령어는 프로세스가 종료되기 전에 해당 작업을 기다립니다. 자세한 내용은 콘솔 가이드의 [background work](console.md#background-work)를 참고하세요.

> [!WARNING]
> 백그라운드 작업은 [queue](queues.md)를 대체하지 않습니다. 실패해도 재시도하지 않으며, 프로세스가 비정상 종료되면 완료되지 않은 작업이 사라집니다. 카드 결제나 영수증 발송처럼 반드시 성공해야 하는 작업은 대신 큐에 잡을 디스패치하세요.

<a name="starting-a-task"></a>
<!-- ## Starting a task -->
## Starting a task

<!-- Sometimes you want to start some work, do something else in the meantime, and collect the work's result later in the same handler. `task.Go` starts a function in a goroutine of its own and returns a `*task.Task` at once, and the task's `Wait` method waits for the function and returns its result. A method value such as `db.Table("orders").Count` is already a function of a context, so you may pass it directly: -->
작업을 시작한 후 다른 일을 하다가 같은 핸들러에서 나중에 결과를 받아야 할 때가 있습니다. `task.Go`는 독립된 고루틴에서 함수를 시작하고 즉시 `*task.Task`를 반환하며, 태스크의 `Wait` 메서드는 함수가 끝날 때까지 기다린 뒤 결과를 반환합니다. `db.Table("orders").Count` 같은 메서드 값은 이미 컨텍스트를 받는 함수이므로 직접 전달할 수 있습니다:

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

<!-- `Wait` returns the function's error, or a panic in it as an error. Laravel doesn't report a task's error on its own, so return it from your handler or [report](errors.md#reporting-errors) it yourself. -->
`Wait`는 함수의 오류를 반환하며, 함수 안의 패닉도 오류로 반환합니다. Laravel은 태스크의 오류를 스스로 보고하지 않으므로 핸들러에서 반환하거나 직접 보고([report](errors.md#reporting-errors))하세요.

<!-- The function's context ends when the request does. If you never call `Wait`, the function still runs, but the server doesn't wait for it when it shuts down. For work that a graceful shutdown should wait for, use [background work](#background-work). -->
함수의 컨텍스트는 요청이 끝나면 종료됩니다. `Wait`를 호출하지 않아도 함수는 실행되지만 서버는 종료 시 기다리지 않습니다. 정상 종료 시 기다려야 하는 작업에는 [background work](#background-work)를 사용하세요.

<a name="tasks-in-a-transaction"></a>
<!-- ## Tasks in a transaction -->
## Tasks in a transaction

<!-- Inside a transaction, such as inside `db.Transaction` or in a test that uses [`RefreshDatabase`](testing.md#refreshing-the-database), the functions you pass to the `task` package still run at the same time, and their queries run in the transaction. A transaction runs one query at a time, so the functions' queries take turns on its connection, while their other work, such as HTTP requests, runs at once. This means a handler that loads its data with `task.Run` works the same in your tests as it does in production. To run goroutines of your own inside a transaction, check out the database guide's section on [concurrent work in a transaction](database.md#concurrent-work-in-a-transaction). -->
`db.Transaction` 안이나 [`RefreshDatabase`](testing.md#refreshing-the-database)를 사용하는 테스트 같은 트랜잭션 내부에서도, `task` 패키지에 전달한 함수들은 동시에 실행되고 쿼리는 트랜잭션 안에서 실행됩니다. 트랜잭션은 한 번에 쿼리 하나만 실행하므로 함수들의 쿼리는 해당 연결을 번갈아 사용하며, HTTP 요청 등 나머지 작업은 동시에 실행됩니다. 따라서 `task.Run`으로 데이터를 로드하는 핸들러는 테스트에서도 운영 환경과 똑같이 작동합니다. 트랜잭션 안에서 직접 고루틴을 실행하려면 데이터베이스 가이드의 [concurrent work in a transaction](database.md#concurrent-work-in-a-transaction)을 참고하세요.

<a name="ticks"></a>
<!-- ## Ticks -->
## Ticks

<!-- Sometimes each process of your application keeps state in memory, such as view counts that you buffer and flush every few seconds, rather than writing to the database on every request. A tick runs a function at an interval inside each running server process and each [queue worker](queues.md#running-the-worker). List your ticks in `Options.Ticks` in `bootstrap/app.go`: -->
애플리케이션의 각 프로세스가 요청마다 데이터베이스에 쓰는 대신, 조회 수를 버퍼에 모았다가 몇 초마다 저장하는 등 메모리에 상태를 유지하는 경우가 있습니다. 틱은 실행 중인 각 서버 프로세스와 각 [queue worker](queues.md#running-the-worker) 안에서 일정 간격으로 함수를 실행합니다. `bootstrap/app.go`의 `Options.Ticks`에 틱을 나열하세요:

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

<!-- Here `ViewCounts` stands for a service of your own that buffers the counts in memory. A tick's `Run` function receives a context that carries the application, so your services, configuration, queries, and logging work in it as they do in a handler. Laravel [reports](errors.md#reporting-errors) a tick's error or panic, as it reports a handler's, and the next tick runs as usual. A [package](packages.md) adds ticks with `app.Ticks` in its `Register` method. -->
여기서 `ViewCounts`는 메모리에 개수를 버퍼링하는 자체 서비스를 가리킵니다. 틱의 `Run` 함수는 애플리케이션을 담은 컨텍스트를 받으므로, 서비스, 설정, 쿼리, 로깅이 핸들러에서와 똑같이 작동합니다. Laravel은 핸들러와 마찬가지로 틱의 오류나 패닉을 보고([reports](errors.md#reporting-errors))하며, 다음 틱은 정상적으로 실행됩니다. [package](packages.md)는 `Register` 메서드에서 `app.Ticks`로 틱을 추가합니다.

<!-- The interval counts from when the previous tick finishes, so ticks never overlap. You may configure a tick with these fields: -->
간격은 이전 틱이 끝난 시점부터 계산하므로 틱이 겹쳐 실행되지 않습니다. 다음 필드로 틱을 설정할 수 있습니다:

| 필드 | 효과 |
| --- | --- |
| `Name` | 로그 행과 [tests](#testing-ticks)에서 틱의 이름을 지정합니다. 모든 틱에는 고유한 이름이 필요합니다. |
| `Immediately` | 한 간격을 기다리지 않고 프로세스가 시작되자마자 첫 틱을 실행합니다. |
| `Jitter` | 함께 시작된 프로세스의 틱이 동시에 실행되지 않도록, 간격보다 이 시간만큼 길거나 짧게 무작위로 기다립니다. `Every`보다 짧아야 합니다. |
| `RunOnShutdown` | 프로세스가 멈출 때 진행 중인 요청, 잡, 백그라운드 작업이 끝난 후 틱을 마지막으로 한 번 실행해, 버퍼링한 내용이 사라지지 않게 합니다. |
| `When` | 함수가 `true`를 반환하는 [hosts](#choosing-where-ticks-run)에서만 틱을 실행합니다. |

<!-- Ticks run in `serve`, in every [queue worker](queues.md#running-the-worker) (`queue:work`), and in [long-running console commands](console.md#long-running-commands) that implement `WithTicks() bool`. Other commands, the scheduler, and tests don't run them on their own. -->
틱은 `serve`, 모든 [queue worker](queues.md#running-the-worker)(`queue:work`), `WithTicks() bool`을 구현한 [long-running console commands](console.md#long-running-commands)에서 실행됩니다. 다른 명령어, 스케줄러, 테스트에서는 자동으로 실행되지 않습니다.

> [!NOTE]
> 조건에 맞는 모든 프로세스가 각 틱을 독립적으로 실행합니다. 모든 서버에서 한 번만 실행하거나 하루 중 정해진 시각에 실행해야 하는 작업에는 [scheduler](scheduling.md)를 사용하세요.

<a name="choosing-where-ticks-run"></a>
<!-- ### Choosing where ticks run -->
### Choosing where ticks run

<!-- Some ticks only apply to one kind of process. For example, if only HTTP requests increment your buffered view counts, queue workers have nothing to flush. Set `When` on a tick to inspect the current `laravel.Host` and return `true` when the tick should run (Laravel calls `When` before each tick, so you may also check configuration values): -->
일부 틱은 한 종류의 프로세스에만 적용됩니다. 예를 들어 HTTP 요청만 버퍼링된 조회 수를 늘린다면 큐 워커에는 저장할 내용이 없습니다. 틱의 `When`을 설정해 현재 `laravel.Host`를 확인하고, 실행해야 할 때 `true`를 반환하세요(Laravel은 각 틱 전에 `When`을 호출하므로 설정 값도 확인할 수 있습니다):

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

<!-- `host.IsServer()` matches the HTTP server, `host.IsWorker()` matches `queue:work` (with `host.Connection` and `host.Queues`), and `host.IsCommand()` matches a [long-running command](console.md#long-running-commands) that enables ticks (with `host.Command`). -->
`host.IsServer()`는 HTTP 서버에, `host.IsWorker()`는 `queue:work`에(`host.Connection`, `host.Queues`와 함께), `host.IsCommand()`는 틱을 활성화한 [long-running command](console.md#long-running-commands)에(`host.Command`와 함께) 해당합니다.

<!-- You may also inspect the current host anywhere in your application, such as inside a job or service, by calling `laravel.CurrentHost(ctx)`. It returns `false` in one-off console commands and tests: -->
잡이나 서비스 내부 등 애플리케이션 어디서든 `laravel.CurrentHost(ctx)`를 호출해 현재 호스트를 확인할 수 있습니다. 일회성 콘솔 명령어나 테스트에서는 `false`를 반환합니다:

```go
if host, ok := laravel.CurrentHost(ctx); ok && host.IsWorker() {
	// Running in a queue worker...
}
```

<a name="testing-ticks"></a>
<!-- ### Testing ticks -->
### Testing ticks

<!-- Tests don't run ticks on a timer. To run a tick in a test, call the client's `Tick` method with the tick's name, then assert on what the tick did. With [`RefreshDatabase`](testing.md#refreshing-the-database), the tick's queries run in the client's transaction: -->
테스트에서는 타이머로 틱을 실행하지 않습니다. 테스트에서 틱을 실행하려면 틱 이름을 전달해 클라이언트의 `Tick` 메서드를 호출한 다음, 틱이 수행한 내용을 검증하세요. [`RefreshDatabase`](testing.md#refreshing-the-database)를 사용하면 틱의 쿼리는 클라이언트의 트랜잭션 안에서 실행됩니다:

```go
func TestFlushingSavesViewCounts(t *testing.T) {
	client := tests.New(t)

	if err := client.Tick("flush-view-counts"); err != nil {
		t.Fatal(err)
	}

	// Assert on what the tick saved...
}
```
