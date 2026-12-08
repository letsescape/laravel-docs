<!-- # The context -->
# The context

<!--
- [Introduction](#introduction)
- [What the context carries](#what-the-context-carries)
    - [The application](#the-application)
    - [The context of each entry point](#the-context-of-each-entry-point)
    - [The request's ID](#the-requests-id)
    - [Values for log lines and jobs](#values-for-log-lines-and-jobs)
    - [Hidden values](#hidden-values)
    - [Adding values of your own](#adding-values-of-your-own)
- [Passing the context on](#passing-the-context-on)
- [When a request ends](#when-a-request-ends)
    - [Finding out why](#finding-out-why)
- [Running work after the response](#running-work-after-the-response)
- [Background work](#background-work)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [What the context carries](#what-the-context-carries)
    - [The application](#the-application)
    - [The context of each entry point](#the-context-of-each-entry-point)
    - [The request's ID](#the-requests-id)
    - [Values for log lines and jobs](#values-for-log-lines-and-jobs)
    - [Hidden values](#hidden-values)
    - [Adding values of your own](#adding-values-of-your-own)
- [Passing the context on](#passing-the-context-on)
- [When a request ends](#when-a-request-ends)
    - [Finding out why](#finding-out-why)
- [Running work after the response](#running-work-after-the-response)
- [Background work](#background-work)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- A handler rarely does all of its work itself. It might load a model, call another service, and write a log line, and each of those steps needs your application's database, configuration, or logger. Each step also needs to stop when nobody is waiting for the answer anymore. In Go, a `context.Context` carries this kind of information from one function to the next, so Laravel gives every piece of code it runs a context that carries your application. -->
핸들러가 모든 작업을 직접 처리하는 경우는 드뭅니다. 모델을 로드하고, 다른 서비스를 호출하고, 로그 한 줄을 기록할 수 있으며, 이러한 각 단계에는 애플리케이션의 데이터베이스, 설정 또는 로거가 필요합니다. 또한 더 이상 응답을 기다리는 사람이 없으면 각 단계를 중단해야 합니다. Go에서는 `context.Context`가 이러한 정보를 한 함수에서 다음 함수로 전달하므로, Laravel은 실행하는 모든 코드에 애플리케이션을 담은 컨텍스트를 제공합니다.

<!-- In a handler, the request is itself a context. For example, this handler passes `r` to `model.FromRoute`, which loads the user from your application's database: -->
핸들러에서는 요청 자체가 컨텍스트입니다. 예를 들어, 이 핸들러는 `r`을 `model.FromRoute`에 전달하여 애플리케이션의 데이터베이스에서 사용자를 로드합니다:

```go
package users

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(user)
}
```

<!-- Since `r` is a standard `context.Context`, the same one that `r.Context()` returns, you may also pass `r` to any other Go library that takes a context. -->
`r`은 `r.Context()`가 반환하는 것과 동일한 표준 `context.Context`이므로, 컨텍스트를 받는 다른 Go 라이브러리에도 `r`을 전달할 수 있습니다.

<a name="what-the-context-carries"></a>
<!-- ## What the context carries -->
## What the context carries

<a name="the-application"></a>
<!-- ### The application -->
### The application

<!-- Each of Laravel's packages reads what it needs from the `ctx` you pass it, so you never pass your application to a function as an argument of its own. For example: -->
Laravel의 각 패키지는 전달받은 `ctx`에서 필요한 정보를 읽으므로, 애플리케이션을 함수에 별도의 인수로 전달할 필요가 없습니다. 예를 들면 다음과 같습니다:

<!--
- `config.From(ctx)` returns the [configuration](configuration.md#accessing-configuration-values).
- `services.From(ctx)` returns your application's own [services](structure.md#the-services-directory).
- `model.Find[models.Post](ctx, id)` and the other [model](models.md) and [query](queries.md) functions run on the application's database. Inside [`db.Transaction`](database.md#transactions), they run in the transaction.
- `auth.User[models.User](ctx)` returns the [logged-in user](authentication.md#retrieving-the-logged-in-user), during a request.
- `laravel.Report(ctx, err)` [reports an error](errors.md#reporting-and-carrying-on) to your report hook and carries on, as `r.Report` does in a handler.
- `queue.Dispatch(ctx, job)`, `cache.Remember(ctx, ...)`, and `mail.To(user).Send(ctx, message)` use the application's queue, cache, and mailer. Every other part of the framework reads the application from `ctx` too.
-->
- `config.From(ctx)`는 [configuration](configuration.md#accessing-configuration-values)을 반환합니다.
- `services.From(ctx)`는 애플리케이션 자체의 [services](structure.md#the-services-directory)를 반환합니다.
- `model.Find[models.Post](ctx, id)`와 다른 [model](models.md) 및 [query](queries.md) 함수는 애플리케이션의 데이터베이스에서 실행됩니다. [`db.Transaction`](database.md#transactions) 내부에서는 해당 트랜잭션에서 실행됩니다.
- `auth.User[models.User](ctx)`는 요청 중에 [logged-in user](authentication.md#retrieving-the-logged-in-user)를 반환합니다.
- `laravel.Report(ctx, err)`는 핸들러의 `r.Report`처럼 보고 훅에 [reports an error](errors.md#reporting-and-carrying-on)하고 계속 진행합니다.
- `queue.Dispatch(ctx, job)`, `cache.Remember(ctx, ...)`, `mail.To(user).Send(ctx, message)`는 애플리케이션의 큐, 캐시, 메일러를 사용합니다. 프레임워크의 다른 모든 부분도 `ctx`에서 애플리케이션을 읽습니다.

<!-- You may write your own functions to take a `ctx context.Context` first, as Laravel's functions do. For example, this function builds the path where an invoice is stored, under your application's `storage` directory: -->
Laravel의 함수처럼 `ctx context.Context`를 첫 번째 인수로 받는 함수를 직접 작성할 수 있습니다. 예를 들어, 이 함수는 애플리케이션의 `storage` 디렉터리 아래에 청구서가 저장되는 경로를 만듭니다:

```go
package invoices

import (
	"context"

	"github.com/laravel/go-framework/config"
)

func Path(ctx context.Context, number string) string {
	return config.From(ctx).App.StoragePath("app", "invoices", number+".pdf")
}
```

<!-- A handler calls `invoices.Path(r, "1234")`, and a job or a command calls `invoices.Path` with the `ctx` it received. When one of your functions runs a query inside [`db.Transaction`](database.md#transactions), the query runs in the transaction, without a parameter for it. -->
핸들러는 `invoices.Path(r, "1234")`를 호출하고, 작업이나 명령은 전달받은 `ctx`로 `invoices.Path`를 호출합니다. 작성한 함수가 [`db.Transaction`](database.md#transactions) 내부에서 쿼리를 실행하면, 트랜잭션을 위한 매개변수 없이도 해당 트랜잭션에서 쿼리가 실행됩니다.

<a name="the-context-of-each-entry-point"></a>
<!-- ### The context of each entry point -->
### The context of each entry point

<!-- Laravel gives your code a context that carries the application wherever it runs your code. This table lists the context that each kind of code receives: -->
Laravel은 코드가 실행되는 곳마다 애플리케이션을 담고 있는 컨텍스트를 코드에 제공합니다. 다음 표는 각 종류의 코드가 받는 컨텍스트를 나열합니다:

<!--
| Your code | Its context |
| --- | --- |
| A handler or a middleware | The request, `r`. |
| [Background work](#background-work) | A copy of the request's context that outlives the response. |
| A [listener](events.md) | The context the event was dispatched with. |
| A [queued job](queues.md), its middleware, and its `Failed` method | The worker's, for one attempt of the job. |
| A [command](console.md) | The command's, which ends when the process is told to stop. |
| Your [schedule](scheduling.md#defining-schedules), its tasks, and a [tick](scheduling.md#ticks) | The scheduler's, or the server's for a tick. |
| A [seeder](seeding.md) | The `db:seed` run's, inside the run's transaction. |
| A model's [hook](models.md#hooks) | The context of the write that runs it. |
| A test | [`client.Context()`](testing.md#calling-your-code-directly). |
-->
| 작성한 코드 | 해당 코드의 컨텍스트 |
| --- | --- |
| 핸들러 또는 미들웨어 | 요청, `r`. |
| [Background work](#background-work) | 응답이 끝난 후에도 유지되는 요청 컨텍스트의 복사본. |
| [listener](events.md) | 이벤트가 디스패치될 때 사용된 컨텍스트. |
| [queued job](queues.md), 해당 미들웨어, 해당 `Failed` 메서드 | 작업의 한 번의 시도에 대한 워커의 컨텍스트. |
| [command](console.md) | 명령의 컨텍스트이며, 프로세스가 중지하라는 지시를 받으면 종료됩니다. |
| 작성한 [schedule](scheduling.md#defining-schedules), 해당 작업들, [tick](scheduling.md#ticks) | 스케줄러의 컨텍스트 또는 틱의 경우 서버의 컨텍스트. |
| [seeder](seeding.md) | `db:seed` 실행의 컨텍스트이며, 해당 실행의 트랜잭션 내부에 있습니다. |
| 모델의 [hook](models.md#hooks) | 이를 실행하는 쓰기 작업의 컨텍스트. |
| 테스트 | [`client.Context()`](testing.md#calling-your-code-directly). |

<!-- A queued job, a command, a scheduled task, and a seeder have no logged-in user. If a job's code reads the user or checks an ability, give the job the user in a [model field](queues.md#models-in-jobs), and log the user in with [`auth.WithUser`](authentication.md#retrieving-the-logged-in-user). -->
큐에 등록된 작업, 명령어, 예약된 태스크, 시더에는 로그인한 사용자가 없습니다. 작업 코드에서 사용자를 읽거나 권한을 확인한다면, [model field](queues.md#models-in-jobs)로 작업에 사용자를 전달하고 [`auth.WithUser`](authentication.md#retrieving-the-logged-in-user)로 사용자를 로그인시키세요.

<!-- If you pass a context that doesn't carry the application, such as `context.Background()` or `t.Context()`, Laravel's functions panic with a message that says which context to pass instead. In code that holds the application but runs outside all of these places, such as a `main` function of your own, `app.Context(ctx)` returns a context that carries the application. -->
`context.Background()`나 `t.Context()`처럼 애플리케이션을 담고 있지 않은 컨텍스트를 전달하면 Laravel 함수는 대신 어떤 컨텍스트를 전달해야 하는지 알려 주는 메시지와 함께 패닉을 발생시킵니다. 직접 작성한 `main` 함수처럼 애플리케이션을 가지고 있지만 이러한 모든 위치 밖에서 실행되는 코드에서는 `app.Context(ctx)`가 애플리케이션을 담은 컨텍스트를 반환합니다.

<a name="the-requests-id"></a>
<!-- ### The request's ID -->
### The request's ID

<!-- During a request, the context also holds the [request's ID](logging.md#request-ids), which `web.RequestID(ctx)` returns. When you log with one of `slog`'s context functions, such as `slog.InfoContext`, Laravel adds the ID to the log line for you: -->
요청 중에는 컨텍스트에 [request's ID](logging.md#request-ids)도 담겨 있으며, `web.RequestID(ctx)`가 이를 반환합니다. `slog.InfoContext`처럼 `slog`의 컨텍스트 함수 중 하나로 로그를 기록하면 Laravel이 로그 줄에 ID를 추가해 줍니다:

```go
slog.InfoContext(ctx, "Order placed.", "order", order.ID)
```

<!-- Everything else about a request stays on the request itself, such as its input, its session, its cookies, and its route. When a function that the handler calls needs one of these, read the value in the handler and pass it to the function as an argument. -->
입력, 세션, 쿠키, 라우트 등 요청에 관한 나머지 모든 정보는 요청 자체에 남아 있습니다. 핸들러가 호출하는 함수에 이러한 정보가 필요하면 핸들러에서 값을 읽어 함수에 인수로 전달하세요.

<a name="values-for-log-lines-and-jobs"></a>
<!-- ### Values for log lines and jobs -->
### Values for log lines and jobs

<!-- When you're reading logs, you often want to know which tenant or user a line came from. The `log` package adds values like these to the context, and every line logged with that context carries them, so you can find every line a tenant's request logged. A [middleware](middleware.md) is a good place to add them: -->
로그를 읽다 보면 어떤 테넌트나 사용자가 남긴 줄인지 알고 싶을 때가 많습니다. `log` 패키지는 이러한 값을 컨텍스트에 추가하며, 해당 컨텍스트로 기록된 모든 로그 줄에 이 값이 포함되므로 특정 테넌트의 요청이 기록한 모든 줄을 찾을 수 있습니다. [middleware](middleware.md)는 이러한 값을 추가하기에 좋은 위치입니다:

```go
package tenants

import (
	"strings"

	"github.com/laravel/go-framework/log"
	"github.com/laravel/go-framework/web"
)

// Identify adds the tenant that the request's subdomain names to its log lines.
func Identify(r *web.Request, next web.Next) *web.Response {
	// acme.example.com is the acme tenant...
	tenant, _, _ := strings.Cut(r.Host, ".")

	return next(r.WithContext(log.With(r, "tenant", tenant)))
}
```

<!-- `log.With` takes keys and values, or `slog.Attr` values, as `slog.With` does, and adding a key again replaces its value. Like `context.WithValue`, `log.With` returns a new context, so pass the new context on, as the `Identify` middleware does with `r.WithContext`. Code that runs later in the request may read a value back with `log.Value`, and `log.Without` returns a context without the key: -->
`log.With`는 `slog.With`처럼 키와 값 또는 `slog.Attr` 값을 받으며, 같은 키를 다시 추가하면 해당 값이 대체됩니다. `context.WithValue`처럼 `log.With`도 새 컨텍스트를 반환하므로, `Identify` 미들웨어가 `r.WithContext`로 하는 것처럼 새 컨텍스트를 다음으로 전달하세요. 요청에서 나중에 실행되는 코드는 `log.Value`로 값을 다시 읽을 수 있으며, `log.Without`는 해당 키가 없는 컨텍스트를 반환합니다:

```go
if tenant, ok := log.Value(ctx, "tenant"); ok {
	slog.InfoContext(ctx, "Tenant found.", "slug", tenant.String())
}
```

<!-- A [queued job](queues.md) starts with the log values of the context that dispatched it, so the job's log lines carry the same tenant as the request. A server error that the request reports carries the log values too. Your [report hook](errors.md#reporting-errors) may read them all with `log.Attrs(r)`, such as to tag the error in your error tracker. To see how log values look in your log lines, check out the logging guide's section on [adding context](logging.md#adding-context). -->
[queued job](queues.md)는 자신을 디스패치한 컨텍스트의 로그 값을 가지고 시작하므로 작업의 로그 줄에는 요청과 동일한 테넌트가 포함됩니다. 요청이 보고하는 서버 오류에도 로그 값이 포함됩니다. [report hook](errors.md#reporting-errors)에서는 `log.Attrs(r)`로 이 값을 모두 읽어 오류 추적기에서 오류에 태그를 지정하는 등의 용도로 사용할 수 있습니다. 로그 값이 로그 줄에 어떻게 표시되는지 알아보려면 로깅 가이드의 [adding context](logging.md#adding-context) 섹션을 확인하세요.

<a name="hidden-values"></a>
<!-- ### Hidden values -->
### Hidden values

<!-- Sometimes a queued job needs a value that shouldn't appear in your logs, such as the ID of an admin who is acting as another user. `log.WithHidden` adds a value that the context's queued jobs carry but its log lines don't show. Read the value back with `log.Hidden`, which returns it as the type you name: -->
때로는 큐에 등록된 작업에 다른 사용자로 활동 중인 관리자의 ID처럼 로그에 나타나면 안 되는 값이 필요합니다. `log.WithHidden`는 컨텍스트의 큐에 등록된 작업에는 전달되지만 로그 줄에는 표시되지 않는 값을 추가합니다. `log.Hidden`로 값을 다시 읽으면 지정한 타입으로 반환됩니다:

```go
ctx = log.WithHidden(ctx, "impersonator", admin.ID)

impersonator, ok := log.Hidden[int64](ctx, "impersonator")
```

<!-- A job receives hidden values as JSON, so give `log.Hidden` a type that the value's JSON decodes into, such as `int64` for an ID. `log.WithoutHidden` removes a hidden value. Use a hidden value only when a job needs it. For a value that only code in the same request reads, add it with a [key of your own](#adding-values-of-your-own) instead. -->
작업은 숨겨진 값을 JSON으로 받으므로, `log.Hidden`에는 ID의 경우 `int64`처럼 해당 값의 JSON을 디코딩할 수 있는 타입을 지정하세요. `log.WithoutHidden`는 숨겨진 값을 제거합니다. 작업에 필요한 경우에만 숨겨진 값을 사용하세요. 같은 요청 내의 코드만 읽는 값은 대신 [key of your own](#adding-values-of-your-own)로 추가하세요.

<a name="adding-values-of-your-own"></a>
<!-- ### Adding values of your own -->
### Adding values of your own

<!-- Sometimes a [middleware](middleware.md) works out something that the rest of the request needs, such as the team that a subdomain names. That middleware may put the value in the context and pass the request on with `r.WithContext`. -->
때로는 [middleware](middleware.md)가 하위 도메인이 가리키는 팀처럼 요청의 나머지 처리 과정에 필요한 정보를 알아냅니다. 이 미들웨어는 해당 값을 컨텍스트에 넣고 `r.WithContext`로 요청을 전달할 수 있습니다.

<!-- Keep the context key private to one package, and give that package a function that reads the value. Go packages follow this convention so that no other package can overwrite the value or read it as the wrong type. For example, this `teams` package loads the team in its `Resolve` middleware, and returns it from `FromContext`: -->
컨텍스트 키는 한 패키지 내부에서만 접근할 수 있도록 하고, 해당 패키지에 값을 읽는 함수를 제공하세요. Go 패키지는 다른 패키지가 값을 덮어쓰거나 잘못된 타입으로 읽을 수 없도록 이 관례를 따릅니다. 예를 들어, 다음 `teams` 패키지는 `Resolve` 미들웨어에서 팀을 불러오고 `FromContext`에서 반환합니다:

```go
package teams

import (
	"context"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type contextKey struct{}

// Resolve loads the team that the request's subdomain names.
func Resolve(r *web.Request, next web.Next) *web.Response {
	team, err := model.Query[models.Team]().
		Where("slug", "=", r.PathValue("team")).
		First(r)
	if err != nil {
		return web.Fail(err)
	}

	ctx := context.WithValue(r.Context(), contextKey{}, team)

	return next(r.WithContext(ctx))
}

// FromContext returns the team the request is for.
func FromContext(ctx context.Context) (models.Team, bool) {
	team, ok := ctx.Value(contextKey{}).(models.Team)

	return team, ok
}
```

<!-- A handler behind the `Resolve` middleware calls `teams.FromContext(r)`, and so does any function the handler passes its context to. -->
`Resolve` 미들웨어 뒤에서 실행되는 핸들러는 `teams.FromContext(r)`를 호출하며, 핸들러가 컨텍스트를 전달하는 모든 함수도 마찬가지입니다.

<!-- Use the context only for values that describe the whole request, such as the team. When only one function needs a value, pass the value as an argument. A function's signature can't show what the function reads from the context, so each value you add there is one more thing a caller has to know about. -->
컨텍스트는 팀처럼 요청 전체를 설명하는 값에만 사용하세요. 하나의 함수에만 필요한 값은 인자로 전달하세요. 함수 시그니처에는 함수가 컨텍스트에서 무엇을 읽는지 드러나지 않으므로, 컨텍스트에 값을 하나 추가할 때마다 호출자가 알아야 할 사항도 하나씩 늘어납니다.

<a name="passing-the-context-on"></a>
<!-- ## Passing the context on -->
## Passing the context on

<!-- Pass the context as the first argument to anything that waits or uses your application, such as a query, an HTTP call, or a function of your own that makes one. Your own functions should take a `ctx context.Context` first, and pass `ctx` to whatever they call. -->
쿼리, HTTP 호출 또는 이러한 작업을 수행하는 직접 작성한 함수처럼 대기하거나 애플리케이션을 사용하는 모든 대상에 컨텍스트를 첫 번째 인자로 전달하세요. 직접 작성하는 함수는 `ctx context.Context`를 첫 번째 매개변수로 받고, 호출하는 모든 대상에 `ctx`를 전달해야 합니다.

<!-- Declare the parameter as a `context.Context`, not a `*web.Request`. A function that takes a `*web.Request` can only run during a request, while a function that takes a context also runs from a job, a command, or a test. Read what you need from the request in the handler, and pass each value on as an argument. -->
매개변수는 `*web.Request`가 아닌 `context.Context`로 선언하세요. `*web.Request`를 받는 함수는 요청 중에만 실행될 수 있지만, 컨텍스트를 받는 함수는 작업, 명령 또는 테스트에서도 실행됩니다. 핸들러에서 요청으로부터 필요한 정보를 읽고 각 값을 인자로 전달하세요.

<a name="when-a-request-ends"></a>
<!-- ## When a request ends -->
## When a request ends

<!-- Laravel cancels a request's context when nobody needs the request's work anymore. That happens in these cases: -->
Laravel은 요청이 수행하는 작업을 더 이상 아무도 필요로 하지 않을 때 요청의 컨텍스트를 취소합니다. 다음과 같은 경우에 해당합니다:

<!--
- The visitor leaves, such as by closing the page or losing the connection.
- The route's [timeout](routing.md#timeouts) passes, and Laravel answers the visitor with a `503`.
- The server is [shutting down](lifecycle.md#shutting-down), the request is still running at the deadline, and Laravel answers the visitor with a `503`.
- Laravel has sent the response.
-->
- 방문자가 페이지를 닫거나 연결이 끊어지는 등의 이유로 떠납니다.
- 라우트의 [timeout](routing.md#timeouts)이 지나면 Laravel이 방문자에게 `503`으로 응답합니다.
- 서버가 [shutting down](lifecycle.md#shutting-down) 상태이고 종료 기한에도 요청이 계속 실행 중이면 Laravel이 방문자에게 `503`으로 응답합니다.
- Laravel이 응답을 보냈습니다.

<!-- Go can't stop a running function from outside, so canceling the context doesn't end your handler. Instead, it ends the work that watches the context. For example, a query that received `r` returns an error within moments, your handler fails with that error, and Laravel answers without reporting the error, because the handler did nothing wrong. So a handler that passes `r` to every query and call needs no other code to handle timeouts and shutdown. -->
Go는 실행 중인 함수를 외부에서 중지할 수 없으므로 컨텍스트를 취소해도 핸들러가 종료되지는 않습니다. 대신 컨텍스트를 감시하는 작업이 종료됩니다. 예를 들어 `r`을 전달받은 쿼리는 곧 오류를 반환하고, 핸들러는 그 오류로 실패하며, Laravel은 오류를 보고하지 않고 응답합니다. 핸들러가 잘못한 일은 없기 때문입니다. 따라서 모든 쿼리와 호출에 `r`을 전달하는 핸들러에는 타임아웃과 종료를 처리하기 위한 다른 코드가 필요하지 않습니다.

<!-- A loop that only computes, without waiting on a query or a call, never sees the cancellation. If the loop runs long, check the context yourself on each pass: -->
쿼리나 호출을 기다리지 않고 계산만 하는 루프는 취소를 전혀 감지하지 못합니다. 루프가 오래 실행된다면 반복할 때마다 직접 컨텍스트를 확인하세요:

```go
for _, row := range rows {
	if err := r.Err(); err != nil {
		return web.Fail(err)
	}

	total += score(row)
}
```

<a name="finding-out-why"></a>
<!-- ### Finding out why -->
### Finding out why

<!-- You rarely need to know why a context ended, since the right response to every reason is to stop. When you do, such as to log an export that the server cut off, `context.Cause` returns the reason. The reason is `web.ErrShutdown` at the shutdown deadline, an error that names the route when the route's timeout passes, and `context.Canceled` when the visitor left: -->
어떤 이유든 올바른 대응은 중지하는 것이므로 컨텍스트가 종료된 이유를 알아야 하는 경우는 드뭅니다. 서버가 중단한 내보내기 작업을 로그에 기록하는 등 이유를 알아야 할 때는 `context.Cause`이 그 이유를 반환합니다. 종료 기한에 도달했을 때는 `web.ErrShutdown`, 라우트의 타임아웃이 지났을 때는 라우트 이름을 명시하는 오류, 방문자가 떠났을 때는 `context.Canceled`입니다:

```go
import (
	"context"
	"errors"
	"log/slog"

	"github.com/laravel/go-framework/web"
)

if errors.Is(context.Cause(r), web.ErrShutdown) {
	slog.WarnContext(r, "The export stopped because the server shut down.")
}
```

<a name="running-work-after-the-response"></a>
<!-- ## Running work after the response -->
## Running work after the response

<!-- Some cleanup shouldn't make the visitor wait, such as removing a temporary file that a download sent. Register the cleanup with `r.OnFinish`, and Laravel runs it once the response has been sent, whether the request succeeded or failed: -->
다운로드로 전송한 임시 파일을 삭제하는 것과 같은 일부 정리 작업 때문에 방문자가 기다리게 해서는 안 됩니다. `r.OnFinish`으로 정리 작업을 등록하면 요청의 성공 여부와 관계없이 응답을 보낸 후 Laravel이 실행합니다:

```go
package reports

import (
	"os"

	"github.com/laravel/go-framework/web"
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

<!-- Here `build` stands for a function of your own that writes the report and returns its path. The request's context has ended by the time your `OnFinish` functions run, and the connection stays busy until they return, so a browser that reuses the connection waits for them before its next request starts. Keep `OnFinish` for quick cleanup like this, and run anything slower as [background work](#background-work). -->
여기서 `build`은 보고서를 작성하고 그 경로를 반환하는, 직접 작성한 함수를 나타냅니다. `OnFinish` 함수가 실행될 때는 요청의 컨텍스트가 이미 종료된 상태이며, 이 함수들이 반환할 때까지 연결은 계속 사용 중인 상태로 유지됩니다. 따라서 연결을 재사용하는 브라우저는 다음 요청을 시작하기 전에 이 함수들이 끝나기를 기다립니다. `OnFinish`은 이처럼 빠른 정리 작업에 사용하고, 더 오래 걸리는 작업은 [background work](#background-work)으로 실행하세요.

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- Some work doesn't need to hold up the response at all, such as telling a webhook that an order shipped. Start it with `r.Background`, and the handler returns without waiting for it: -->
주문이 배송되었음을 웹훅에 알리는 것과 같은 일부 작업은 응답을 전혀 지연시킬 필요가 없습니다. `r.Background`으로 시작하면 핸들러는 작업이 끝나기를 기다리지 않고 반환합니다:

```go
package orders

import (
	"context"

	"github.com/laravel/go-framework/web"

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

<!-- Here `app/webhooks` stands for code of your own that calls another service. The work starts right away, in a goroutine of its own. Its `ctx` carries the application and the request's ID, but not the request's cancellation or an open transaction, so the work keeps running after the response is sent. Pass that `ctx` to the work, not `r`. Read what the work needs from the request before you start it, as the handler loads `order` here, because Laravel closes the request's body and removes its uploaded files once the handler returns. -->
여기서 `app/webhooks`은 다른 서비스를 호출하는, 직접 작성한 코드를 나타냅니다. 작업은 별도의 고루틴에서 즉시 시작됩니다. 작업의 `ctx`에는 애플리케이션과 요청 ID가 담기지만 요청의 취소나 열린 트랜잭션은 포함되지 않으므로, 응답을 보낸 후에도 작업은 계속 실행됩니다. 작업에는 `r`이 아니라 해당 `ctx`을 전달하세요. 여기서 핸들러가 `order`을 불러오는 것처럼, 작업을 시작하기 전에 작업에 필요한 내용을 요청에서 읽으세요. 핸들러가 반환하면 Laravel이 요청 본문을 닫고 업로드된 파일을 삭제하기 때문입니다.

<!-- When the work returns an error, Laravel [reports](errors.md#reporting-errors) the error, as it reports a handler's. When the work panics, Laravel recovers and reports the panic, which would otherwise end the whole process. When the server [shuts down](lifecycle.md#shutting-down), it waits for background work, up to `SERVER_SHUTDOWN_TIMEOUT`, and cancels the context of any work still running at that deadline. -->
작업이 오류를 반환하면 Laravel은 핸들러의 오류와 마찬가지로 해당 오류를 [reports](errors.md#reporting-errors). 작업에서 패닉이 발생하면 Laravel은 이를 복구하고 보고합니다. 그렇지 않으면 패닉으로 인해 전체 프로세스가 종료됩니다. 서버가 [shuts down](lifecycle.md#shutting-down)하면 백그라운드 작업을 최대 `SERVER_SHUTDOWN_TIMEOUT` 동안 기다리고, 해당 기한에도 실행 중인 모든 작업의 컨텍스트를 취소합니다.

<!-- Code that has a `ctx` rather than a request, such as a [command](console.md#background-work), a job, or a [scheduled task](scheduling.md), starts background work with `laravel.Background`. Before the process exits, a command waits for the background work it started, up to the same timeout: -->
[command](console.md#background-work), 잡 또는 [scheduled task](scheduling.md)처럼 요청 대신 `ctx`를 가진 코드는 `laravel.Background`로 백그라운드 작업을 시작합니다. 프로세스가 종료되기 전에 명령은 자신이 시작한 백그라운드 작업을 동일한 제한 시간까지 기다립니다:

```go
laravel.Background(ctx, func(ctx context.Context) error {
	return webhooks.PostPublished(ctx, post.ID)
})
```

<!--
> [!WARNING]
> Background work isn't a [queue](queues.md). Nothing retries it, and a crash or a deploy that outlasts the shutdown timeout loses it. For work that must happen, such as charging a card or sending a receipt, dispatch a queued job instead.
-->
> [!WARNING]
> 백그라운드 작업은 [queue](queues.md)가 아닙니다. 이를 재시도하는 기능은 없으며, 비정상 종료가 발생하거나 배포가 종료 제한 시간을 초과하면 작업이 유실됩니다. 카드 결제나 영수증 발송처럼 반드시 수행해야 하는 작업은 대신 큐에 넣을 잡으로 디스패치하세요.

<!-- In your tests, a request returns only once the background work it started has finished, so your assertions see what the work did. -->
테스트에서는 요청이 시작한 백그라운드 작업이 완료된 후에만 요청이 반환되므로, 어설션에서 작업이 수행한 결과를 확인할 수 있습니다.
