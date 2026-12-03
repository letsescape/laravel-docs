<!-- # The Context -->
# The Context

- [Introduction](#introduction)
    - [Where each context comes from](#where-each-context-comes-from)
- [Adding to the context](#adding-to-the-context)
    - [Hidden values](#hidden-values)
    - [Adding values of your own](#adding-values-of-your-own)
- [Memoizing with Once](#memoizing-with-once)
    - [Keyed values](#keyed-values)
- [When a request ends](#when-a-request-ends)
- [Running work after the response](#running-work-after-the-response)
- [Background work](#background-work)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every request and console command your application handles runs in its own context, a standard Go `context.Context` that holds your application along with the values that belong to that request or command. In a handler, the request `r` is that context. -->
애플리케이션이 처리하는 모든 요청과 콘솔 명령어는 각자의 컨텍스트에서 실행됩니다. 이 컨텍스트는 애플리케이션과 해당 요청이나 명령어에 속하는 값을 담는 표준 Go `context.Context`입니다. 핸들러에서는 요청 `r`이 그 컨텍스트입니다.

<!-- Deep inside your application, a function often needs a configuration value, a route's URL, or a service. Instead of passing the application down to every function that might need it, give the function a `ctx context.Context` as its first parameter. Laravel's functions, such as `config.From`, `urls.Route`, and `services.From`, read what they need from that context. -->
애플리케이션 내부 깊숙한 함수에서도 설정값, 라우트 URL 또는 서비스가 필요한 경우가 많습니다. 애플리케이션이 필요할 수 있는 모든 함수에 이를 전달하는 대신 첫 번째 파라미터로 `ctx context.Context`를 받도록 하세요. `config.From`, `urls.Route`, `services.From` 같은 Laravel 함수는 이 컨텍스트에서 필요한 값을 읽습니다.

<!-- For example, a method on your `User` model in `models/user.go` may build the user's profile URL without taking the application as an argument: -->
예를 들어 `models/user.go`에 있는 `User` 모델의 메서드는 애플리케이션을 인수로 받지 않고 사용자의 프로필 URL을 만들 수 있습니다.

```go
package models

import (
	"context"

	"go.laravel.com/urls"
)

func (u *User) ProfileURL(ctx context.Context) (string, error) {
	return urls.Route(ctx, "users.show", "user", u.ID)
}
```

<!-- A handler calls `user.ProfileURL(r)`, and code that runs outside a request passes the `ctx` it received. Since `r` is the same context that `r.Context()` returns, you may also pass `r` to any other Go library that takes a context, such as an HTTP client. -->
핸들러는 `user.ProfileURL(r)`을 호출하고 요청 외부에서 실행되는 코드는 자신이 받은 `ctx`를 전달합니다. `r`은 `r.Context()`가 반환하는 것과 같은 컨텍스트이므로 HTTP 클라이언트처럼 컨텍스트를 받는 다른 Go 라이브러리에도 `r`을 전달할 수 있습니다.

<a name="where-each-context-comes-from"></a>
<!-- ### Where each context comes from -->
### Where each context comes from

<!-- Laravel hands your code a context that carries the application wherever it runs that code. A handler and a [middleware](middleware.md) receive the request, `r`. A [queued job](queues.md), a [listener](events.md), a [command](console.md), and a [scheduled task](scheduling.md) each receive a `ctx` of their own, and so do your [tests](testing.md#calling-your-code-directly), through `client.Context()`. A job, a command, or a scheduled task has no logged-in user, so give a job the user it acts for in a [model field](queues.md#models-in-jobs). -->
Laravel은 코드를 실행하는 모든 곳에서 애플리케이션이 담긴 컨텍스트를 전달합니다. 핸들러와 [middleware](middleware.md)는 요청 `r`을 받습니다. [queued job](queues.md), [listener](events.md), [command](console.md), [scheduled task](scheduling.md)는 각자의 `ctx`를 받으며, [tests](testing.md#calling-your-code-directly)도 `client.Context()`를 통해 컨텍스트를 받습니다. 잡, 명령어, 예약된 태스크에는 로그인한 사용자가 없으므로 잡이 대신 작업할 사용자를 [model field](queues.md#models-in-jobs)로 전달하세요.

<!-- Declare your own functions' parameter as a `context.Context`, not a `*web.Request`. A function that takes a `*web.Request` can only run during a request, while a function that takes a context also runs from a job, a command, or a test. Everything else about a request stays on the request itself, such as its input, its session, and its route, so read the values you need in the handler and pass them on as arguments. -->
직접 작성하는 함수의 파라미터는 `*web.Request` 대신 `context.Context`로 선언하세요. `*web.Request`를 받는 함수는 요청 중에만 실행할 수 있지만 컨텍스트를 받는 함수는 잡, 명령어, 테스트에서도 실행할 수 있습니다. 입력, 세션, 라우트 같은 요청의 나머지 정보는 요청 자체에 있으므로 핸들러에서 필요한 값을 읽고 인수로 전달하세요.

<!-- If you pass a context that doesn't carry the application, such as `context.Background()` or `t.Context()`, Laravel's functions panic with a message that names the function and says which context to pass instead: -->
`context.Background()`나 `t.Context()`처럼 애플리케이션이 담기지 않은 컨텍스트를 전달하면 Laravel 함수는 함수명과 대신 전달해야 할 컨텍스트를 안내하는 메시지와 함께 패닉을 발생시킵니다.

```text
urls.Route needs the application's context, but ctx doesn't carry it: pass the request, the ctx that your job, listener, or command received, or client.Context() in a test, not context.Background() or t.Context()
```

<!-- In code that holds the application but runs outside all of these places, such as a `main` function of your own, `app.Context(ctx)` returns a context that carries the application. -->
직접 작성한 `main` 함수처럼 애플리케이션을 가지고 있지만 앞서 나열한 모든 위치의 외부에서 실행되는 코드에서는 `app.Context(ctx)`가 애플리케이션이 담긴 컨텍스트를 반환합니다.

<a name="adding-to-the-context"></a>
<!-- ## Adding to the context -->
## Adding to the context

<!-- When you're reading logs, you often want to know which tenant or user a line came from. The `log` package adds values like these to the context, and every line you log with that context carries them, so you can find every line a tenant's request logged. A [middleware](middleware.md) is a good place to add them: -->
로그를 읽을 때 각 줄이 어떤 테넌트나 사용자에게서 발생했는지 알아야 할 때가 많습니다. `log` 패키지는 이런 값을 컨텍스트에 추가하며 해당 컨텍스트로 기록하는 모든 로그 줄에 값이 포함되므로 테넌트의 요청이 남긴 모든 줄을 찾을 수 있습니다. [middleware](middleware.md)는 이런 값을 추가하기 좋은 위치입니다.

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

<!-- Like `context.WithValue`, `log.With` returns a new context rather than changing the one you pass it, so the `Identify` middleware passes the request on with `r.WithContext`. Adding a key again replaces its value. Log with one of `slog`'s context functions, such as `slog.InfoContext`, so the line carries the log values, along with the [request's ID](logging.md#request-ids) that Laravel adds for you: -->
`context.WithValue`처럼 `log.With`는 전달받은 컨텍스트를 변경하지 않고 새 컨텍스트를 반환하므로 `Identify` 미들웨어는 `r.WithContext`를 사용해 요청을 전달합니다. 같은 키를 다시 추가하면 값이 교체됩니다. Laravel이 추가하는 [request's ID](logging.md#request-ids)와 로그 값이 로그 줄에 포함되도록 `slog.InfoContext` 같은 `slog`의 컨텍스트 함수를 사용하세요.

```go
slog.InfoContext(ctx, "Order placed.", "order", order.ID)
```

<!-- Any code that runs later in the request may read a value back with `log.Value`, which reports whether the context carries the key. You may remove a key with `log.Without`, which returns a new context too: -->
요청에서 이후에 실행되는 모든 코드는 `log.Value`로 값을 읽을 수 있으며 이 함수는 해당 키가 컨텍스트에 있는지도 알려줍니다. 키는 `log.Without`으로 제거할 수 있고, 이 함수도 새 컨텍스트를 반환합니다.

```go
if tenant, ok := log.Value(ctx, "tenant"); ok {
	slog.InfoContext(ctx, "Tenant found.", "slug", tenant.String())
}
```

<!-- A [queued job](queues.md) starts with the log values of the context that dispatched it, so the job's log lines carry the same tenant as the request. When the request reports a server error, the report carries the log values too, and your [report hook](errors.md#reporting-errors) may read them with `log.Attrs(r)`, such as to tag the error in your error tracker. To see how log values look in your log files, check out the logging guide's section on [adding context](logging.md#adding-context). -->
[queued job](queues.md)은 자신을 디스패치한 컨텍스트의 로그 값을 가지고 시작하므로 잡의 로그 줄에도 요청과 동일한 테넌트가 포함됩니다. 요청이 서버 오류를 보고할 때도 로그 값이 포함되며, [report hook](errors.md#reporting-errors)에서 `log.Attrs(r)`로 값을 읽어 오류 추적 도구에 태그를 붙이는 등의 작업을 할 수 있습니다. 로그 파일에 이 값들이 표시되는 방식은 로깅 가이드의 [adding context](logging.md#adding-context)를 참고하세요.

<a name="hidden-values"></a>
<!-- ### Hidden values -->
### Hidden values

<!-- Sometimes a queued job needs a value that shouldn't appear in your logs, such as the ID of an admin who is acting as another user. Add it with `log.WithHidden`, which the context's jobs carry but its log lines don't show. Read the value back with `log.Hidden`, which returns it as the type you name, and remove it with `log.WithoutHidden`: -->
다른 사용자로 작업 중인 관리자의 ID처럼 큐에 들어간 잡에 필요하지만 로그에 표시하면 안 되는 값이 있을 수 있습니다. `log.WithHidden`으로 추가하면 해당 컨텍스트의 잡에는 전달되지만 로그 줄에는 표시되지 않습니다. `log.Hidden`으로 지정한 타입의 값을 읽고 `log.WithoutHidden`으로 제거하세요.

```go
ctx = log.WithHidden(ctx, "impersonator", admin.ID)

impersonator, ok := log.Hidden[int64](ctx, "impersonator")
```

<!-- A job receives hidden values as JSON, so name a type that the value's JSON decodes into, such as `int64` for an ID. -->
잡은 숨겨진 값을 JSON으로 받으므로 ID의 `int64`처럼 해당 JSON을 디코딩할 수 있는 타입을 지정하세요.

<a name="adding-values-of-your-own"></a>
<!-- ### Adding values of your own -->
### Adding values of your own

<!-- For a value that only code in the same request needs, such as the team that a subdomain names, add it to the context with `context.WithValue` instead. Keep the context key private to one package, and give that package a function that reads the value, so no other package can overwrite the value or read it as the wrong type. For example, this `teams` package loads the team in its `Resolve` middleware, and returns it from `FromContext`: -->
서브도메인이 나타내는 팀처럼 같은 요청 내의 코드에만 필요한 값은 `context.WithValue`로 컨텍스트에 추가하세요. 컨텍스트 키를 하나의 패키지 안에서만 사용하도록 비공개로 두고 그 패키지에 값을 읽는 함수를 제공하면 다른 패키지가 값을 덮어쓰거나 잘못된 타입으로 읽을 수 없습니다. 예를 들어 다음 `teams` 패키지는 `Resolve` 미들웨어에서 팀을 불러오고 `FromContext`에서 반환합니다.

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

<!-- A handler behind the `Resolve` middleware calls `teams.FromContext(r)`, and so does any function the handler passes its context to. Use the context only for values that describe the whole request, such as the team. When only one function needs a value, pass the value as an argument, since a function's signature can't show what the function reads from the context. -->
`Resolve` 미들웨어 뒤의 핸들러는 `teams.FromContext(r)`을 호출하며 핸들러가 컨텍스트를 전달한 함수에서도 동일하게 호출할 수 있습니다. 컨텍스트에는 팀처럼 요청 전체를 설명하는 값만 넣으세요. 함수 시그니처만으로는 함수가 컨텍스트에서 무엇을 읽는지 알 수 없으므로 한 함수에서만 필요한 값은 인수로 전달하세요.

<a name="memoizing-with-once"></a>
<!-- ## Memoizing with Once -->
## Memoizing with Once

<!-- Sometimes several parts of a request need the same value, such as a count of users that both the handler and a shared Inertia prop show. Rather than query it twice, wrap the function that loads the value with `laravel.Once`. The function runs once per request, and later calls in the same request get the first call's result. Declare the wrapped function as a package variable, such as in `models/user.go`, next to your `User` model: -->
핸들러와 공유 Inertia prop에서 모두 표시하는 사용자 수처럼 요청의 여러 부분에서 같은 값이 필요할 수 있습니다. 두 번 쿼리하는 대신 값을 불러오는 함수를 `laravel.Once`로 감싸세요. 이 함수는 요청당 한 번 실행되며 같은 요청의 이후 호출은 첫 호출의 결과를 받습니다. `models/user.go`의 `User` 모델 옆과 같은 위치에 감싼 함수를 패키지 변수로 선언하세요.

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

<!-- A handler calls `models.UserCount(r)`. The function runs once even when several goroutines ask at the same time. The result is only remembered for the current request, so the next request runs the function again, and each job attempt, command, and run of a scheduled task remembers results of its own. `Once` remembers an error like any other result, so a failed query isn't run again until the next request. A call that panics, or that fails because its context ended, isn't remembered. -->
핸들러는 `models.UserCount(r)`을 호출합니다. 여러 고루틴이 동시에 호출하더라도 함수는 한 번만 실행됩니다. 결과는 현재 요청 동안만 기억되므로 다음 요청에서는 함수를 다시 실행하며, 잡의 각 시도, 명령어, 예약된 태스크의 각 실행도 결과를 따로 기억합니다. `Once`는 오류도 다른 결과처럼 기억하므로 실패한 쿼리는 다음 요청까지 다시 실행되지 않습니다. 패닉을 일으키거나 컨텍스트가 종료되어 실패한 호출은 기억하지 않습니다.

<!-- Every caller gets the same result, so when the function returns a pointer, a slice, or a map, every caller shares what it points to. Don't change that value in one caller, or copy it before you change it. -->
모든 호출자는 같은 결과를 받으므로 함수가 포인터, 슬라이스 또는 맵을 반환하면 모두가 그 참조 대상을 공유합니다. 한 호출자에서 이 값을 변경하지 말고, 변경해야 한다면 먼저 복사하세요.

<a name="keyed-values"></a>
<!-- ### Keyed values -->
### Keyed values

<!-- When the function takes an argument, such as a user's ID, use `laravel.OnceFor`, which remembers a separate result for each argument. Calling `models.FindUser(r, 1)` twice in a request queries the database once, while `models.FindUser(r, 2)` runs its own query and remembers its own result: -->
사용자 ID처럼 함수가 인수를 받는 경우에는 인수마다 별도의 결과를 기억하는 `laravel.OnceFor`를 사용하세요. 한 요청에서 `models.FindUser(r, 1)`을 두 번 호출하면 데이터베이스를 한 번만 쿼리하지만 `models.FindUser(r, 2)`는 자체 쿼리를 실행하고 결과를 따로 기억합니다.

```go
var FindUser = laravel.OnceFor(func(ctx context.Context, id int64) (User, error) {
	return model.Find[User](ctx, id)
})
```

<!-- The argument must be a value Go can compare with `==`, such as an `int64` ID or a `string`. For example, pass `user.ID` rather than a whole `User`. -->
인수는 `int64` ID나 `string`처럼 Go에서 `==`로 비교할 수 있는 값이어야 합니다. 예를 들어 `User` 전체 대신 `user.ID`를 전달하세요.

<a name="when-a-request-ends"></a>
<!-- ## When a request ends -->
## When a request ends

<!-- A request's context carries one more thing: whether anybody still needs the request's work. Laravel cancels the context when the visitor leaves, such as by closing the page, when the route's [timeout](routing.md#timeouts) passes, when the server is [shutting down](lifecycle.md#shutting-down) and the request is still running at the deadline, and once Laravel has sent the response. For a timeout or a shutdown, Laravel answers the visitor with a `503`. -->
요청의 컨텍스트는 요청의 작업이 여전히 필요한지도 담고 있습니다. 방문자가 페이지를 닫는 등으로 떠나거나 라우트의 [timeout](routing.md#timeouts)이 지나거나 서버가 [shutting down](lifecycle.md#shutting-down) 중인데 기한까지 요청이 실행 중인 경우, 그리고 응답 전송이 끝나면 Laravel은 컨텍스트를 취소합니다. 타임아웃이나 서버 종료의 경우 방문자에게 `503`으로 응답합니다.

<!-- Go can't stop a running function from outside, so canceling the context doesn't end your handler. Instead, it ends the work that watches the context. A query that received `r` returns an error within moments, your handler fails with that error, and Laravel answers without reporting it, because the handler did nothing wrong. So a handler that passes `r` to every query and HTTP call needs no other code to handle timeouts and shutdown. -->
Go는 실행 중인 함수를 외부에서 중지할 수 없으므로 컨텍스트를 취소해도 핸들러는 종료되지 않습니다. 대신 컨텍스트를 감시하는 작업이 종료됩니다. `r`을 전달받은 쿼리가 잠시 후 오류를 반환하면 핸들러가 그 오류로 실패하며, 핸들러 자체의 잘못은 아니므로 Laravel은 오류를 보고하지 않고 응답합니다. 따라서 모든 쿼리와 HTTP 호출에 `r`을 전달하는 핸들러는 타임아웃과 종료를 처리하기 위한 추가 코드가 필요하지 않습니다.

<!-- A loop that only computes, without waiting on a query or a call, never sees the cancellation. If the loop runs long, check the context yourself on each pass: -->
쿼리나 호출을 기다리지 않고 계산만 하는 루프는 취소를 감지하지 못합니다. 오래 실행되는 루프라면 반복할 때마다 직접 컨텍스트를 확인하세요.

```go
for _, row := range rows {
	if err := r.Err(); err != nil {
		return web.Fail(err)
	}

	total += score(row)
}
```

<a name="running-work-after-the-response"></a>
<!-- ## Running work after the response -->
## Running work after the response

<!-- Some cleanup shouldn't make the visitor wait, such as removing a temporary file that a download sent. Register the cleanup with `r.OnFinish`, and Laravel runs it once the response has been sent, whether the request succeeded or failed: -->
다운로드로 전송한 임시 파일을 삭제하는 등의 정리 작업 때문에 방문자를 기다리게 해서는 안 됩니다. `r.OnFinish`에 정리 작업을 등록하면 요청의 성공 여부와 관계없이 응답 전송 후 Laravel이 실행합니다.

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

	r.OnFinish(func() { os.Remove(path) })

	return web.Download(path, "report.pdf")
}
```

<!-- Here `build` stands for a function of your own that writes the report and returns its path. The request's context has ended by the time your `OnFinish` functions run, and the connection stays busy until they return, so keep `OnFinish` for quick cleanup like this, and run anything slower as [background work](#background-work). -->
여기서 `build`는 보고서를 작성하고 경로를 반환하는 직접 작성한 함수를 나타냅니다. `OnFinish` 함수가 실행될 때는 요청의 컨텍스트가 이미 종료됐으며 함수가 반환할 때까지 연결은 사용 중인 상태로 유지됩니다. 따라서 `OnFinish`는 이런 빠른 정리 작업에 사용하고 느린 작업은 [background work](#background-work)로 실행하세요.

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- A goroutine you start with `go` gets only the context you pass it. If you pass `r`, the goroutine's queries fail as soon as the response is sent, because the request's context has ended by then, and a panic in the goroutine ends your whole application. To run work that doesn't need to hold up the response, such as telling a webhook that an order shipped, start it with `r.Background` instead, and the handler returns without waiting for it: -->
`go`로 시작하는 고루틴은 전달한 컨텍스트만 받습니다. `r`을 전달하면 응답을 보낼 때 요청의 컨텍스트가 종료되므로 고루틴의 쿼리가 즉시 실패하며, 고루틴에서 패닉이 발생하면 애플리케이션 전체가 종료됩니다. 주문 배송을 웹훅에 알리는 것처럼 응답을 지연시킬 필요가 없는 작업은 `r.Background`로 시작하세요. 핸들러는 작업 완료를 기다리지 않고 반환합니다.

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

<!-- Here `app/store` and `app/webhooks` stand for code of your own. The work's `ctx` carries the application and the values you've [added](#adding-to-the-context), and it shares the request's `Once` results, but it doesn't end when the response is sent, so pass that `ctx` to the work, not `r`. If you start the work inside a [transaction](database.md#transactions), it starts once the transaction commits, and a rollback discards it. Read what the work needs from the request before you start it, as the handler loads `order` here, because Laravel closes the request's body and removes its uploaded files once the handler returns. -->
여기서 `app/store`와 `app/webhooks`는 직접 작성한 코드를 나타냅니다. 작업의 `ctx`는 애플리케이션과 [added](#adding-to-the-context)한 값을 담고 요청의 `Once` 결과를 공유하지만 응답을 전송해도 종료되지 않으므로 작업에는 `r` 대신 이 `ctx`를 전달하세요. [transaction](database.md#transactions) 안에서 작업을 시작하면 트랜잭션이 커밋된 후 실행되며 롤백되면 폐기됩니다. 핸들러가 반환되면 Laravel이 요청 본문을 닫고 업로드된 파일을 삭제하므로, 여기서 핸들러가 `order`를 불러오는 것처럼 작업을 시작하기 전에 요청에서 필요한 값을 읽으세요.

<!-- When the work returns an error or panics, Laravel [reports](errors.md#reporting-errors) it, as it reports a handler's. When the server [shuts down](lifecycle.md#shutting-down), it waits for background work, up to `SERVER_SHUTDOWN_TIMEOUT`. In your tests, a request returns only once the background work it started has finished, so your assertions see what the work did. -->
작업이 오류를 반환하거나 패닉을 일으키면 Laravel은 핸들러에서 발생한 경우와 마찬가지로 [reports](errors.md#reporting-errors)합니다. 서버가 [shuts down](lifecycle.md#shutting-down)할 때는 `SERVER_SHUTDOWN_TIMEOUT`까지 백그라운드 작업을 기다립니다. 테스트에서는 요청이 시작한 백그라운드 작업이 완료된 후에만 요청이 반환되므로 단언에서 작업 결과를 확인할 수 있습니다.

<!-- Code that has a `ctx` rather than a request, such as a [command](console.md#background-work), a job, or a scheduled task, starts background work with `laravel.Background`. A command waits for the background work it started before the process exits: -->
[command](console.md#background-work), 잡, 예약된 태스크처럼 요청 대신 `ctx`를 가진 코드는 `laravel.Background`로 백그라운드 작업을 시작합니다. 명령어는 자신이 시작한 백그라운드 작업이 끝날 때까지 기다린 후 프로세스를 종료합니다.

```go
laravel.Background(ctx, func(ctx context.Context) error {
	return webhooks.PostPublished(ctx, post.ID)
})
```

<!-- When you need the work's result later in the same handler, or want to run several operations at once, check out the [concurrency and tasks guide](tasks.md). -->
같은 핸들러에서 나중에 작업 결과가 필요하거나 여러 작업을 동시에 실행하려면 [concurrency and tasks guide](tasks.md)를 참고하세요.

> [!WARNING]
> 백그라운드 작업은 [queue](queues.md)가 아닙니다. 자동으로 재시도하지 않으며 충돌이 발생하거나 배포가 종료 제한 시간을 넘기면 작업이 유실됩니다. 카드 결제나 영수증 전송처럼 반드시 실행해야 하는 작업은 큐 잡으로 디스패치하세요.
