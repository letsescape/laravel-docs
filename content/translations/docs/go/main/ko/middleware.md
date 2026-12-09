<!-- # Middleware -->
# Middleware

<!--
- [Introduction](#introduction)
- [Defining middleware](#defining-middleware)
    - [Middleware with settings](#middleware-with-settings)
    - [Middleware and responses](#middleware-and-responses)
- [Registering middleware](#registering-middleware)
    - [Global middleware](#global-middleware)
    - [Assigning middleware to routes](#assigning-middleware-to-routes)
    - [Middleware groups](#middleware-groups)
    - [Excluding middleware](#excluding-middleware)
    - [Ordering](#ordering)
- [Laravel's default middleware](#laravels-default-middleware)
    - [Customizing the defaults](#customizing-the-defaults)
    - [Trusting proxies](#trusting-proxies)
    - [Trusting hosts](#trusting-hosts)
    - [Security headers](#security-headers)
- [Rate limiting](#rate-limiting)
- [Cache headers](#cache-headers)
- [Standard middleware](#standard-middleware)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Defining middleware](#defining-middleware)
    - [Middleware with settings](#middleware-with-settings)
    - [Middleware and responses](#middleware-and-responses)
- [Registering middleware](#registering-middleware)
    - [Global middleware](#global-middleware)
    - [Assigning middleware to routes](#assigning-middleware-to-routes)
    - [Middleware groups](#middleware-groups)
    - [Excluding middleware](#excluding-middleware)
    - [Ordering](#ordering)
- [Laravel's default middleware](#laravels-default-middleware)
    - [Customizing the defaults](#customizing-the-defaults)
    - [Trusting proxies](#trusting-proxies)
    - [Trusting hosts](#trusting-hosts)
    - [Security headers](#security-headers)
- [Rate limiting](#rate-limiting)
- [Cache headers](#cache-headers)
- [Standard middleware](#standard-middleware)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Middleware let you inspect and filter the HTTP requests that enter your application. For example, Laravel includes a middleware that checks whether the user is signed in. If they aren't, the middleware redirects them to your application's login page. If they are, the middleware lets the request continue on to your handler. -->
미들웨어를 사용하면 애플리케이션으로 들어오는 HTTP 요청을 검사하고 필터링할 수 있습니다. 예를 들어 Laravel에는 사용자의 로그인 여부를 확인하는 미들웨어가 포함되어 있습니다. 사용자가 로그인하지 않았다면 미들웨어는 사용자를 애플리케이션의 로그인 페이지로 리디렉션합니다. 로그인했다면 요청이 핸들러로 계속 진행되도록 합니다.

<!-- You may write middleware of your own for all kinds of tasks besides authentication. For example, one middleware might check that the user has a paid subscription, and another might add a header to every response. Laravel includes several middleware of its own, such as the ones that start the session and protect your forms from cross-site request forgery. Each request's body size and running time also have limits, which you set on the route rather than with middleware. To learn more, check out the routing guide's sections on [request limits](routing.md#request-limits) and [timeouts](routing.md#timeouts). -->
인증 외에도 다양한 작업을 위한 미들웨어를 직접 작성할 수 있습니다. 예를 들어 어떤 미들웨어는 사용자가 유료 구독을 보유하고 있는지 확인하고, 다른 미들웨어는 모든 응답에 헤더를 추가할 수 있습니다. Laravel에는 세션을 시작하거나 폼을 크로스 사이트 요청 위조로부터 보호하는 미들웨어 등 여러 자체 미들웨어가 포함되어 있습니다. 각 요청의 본문 크기와 실행 시간에도 제한이 있으며, 이는 미들웨어가 아닌 라우트에서 설정합니다. 자세한 내용은 라우팅 가이드의 [request limits](routing.md#request-limits) 및 [timeouts](routing.md#timeouts) 섹션을 참고하세요.

<a name="defining-middleware"></a>
<!-- ## Defining middleware -->
## Defining middleware

<!-- A middleware is a type with a `Handle` method. `Handle` receives the request and `next`, a function that passes the request on to the rest of your application, and it returns the response. Put each middleware in the package of the feature it belongs to, such as `billing`, so a route reads `billing.Subscribed{}`. For example, this middleware sends users without a subscription to the pricing page: -->
미들웨어는 `Handle` 메서드가 있는 타입입니다. `Handle`는 요청과 함께 애플리케이션의 나머지 부분으로 요청을 전달하는 함수인 `next`를 받아 응답을 반환합니다. 각 미들웨어는 `billing`처럼 해당 미들웨어가 속한 기능의 패키지에 두어 라우트에서 `billing.Subscribed{}`로 표현되도록 하세요. 예를 들어 다음 미들웨어는 구독이 없는 사용자를 요금 안내 페이지로 보냅니다:

```go
package billing

import (
	"github.com/laravel/go-framework/web"

	"app/models"
	"app/store"
)

// Subscribed sends users without an active subscription to the pricing page.
type Subscribed struct{}

func (Subscribed) Handle(r *web.Request, next web.Next) *web.Response {
	user := r.User[models.User]()

	subscribed, err := store.HasSubscription(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}
	if !subscribed {
		return web.Redirect("/pricing")
	}

	return next(r)
}
```

<!-- If the user has no subscription, the middleware answers with a redirect and never calls `next`, so the handler doesn't run. If the lookup fails, `web.Fail(err)` turns the error into an [error response](errors.md), as it does in a handler. Otherwise, `next(r)` passes the request deeper into your application, and the middleware returns the response that comes back. -->
사용자에게 구독이 없으면 미들웨어는 리디렉션으로 응답하고 `next`를 호출하지 않으므로 핸들러가 실행되지 않습니다. 조회에 실패하면 `web.Fail(err)`는 핸들러에서와 마찬가지로 오류를 [error response](errors.md)로 변환합니다. 그 외에는 `next(r)`가 요청을 애플리케이션 내부로 더 깊이 전달하고, 미들웨어는 돌아온 응답을 반환합니다.

<!-- `Subscribed` reads the signed-in user, so it must run on routes behind `auth.Authenticate`. To hand a value to the handler, such as the account that a subdomain names, put the value in the request's context. To learn how, check out the context guide's section on [adding values of your own](context.md#adding-values-of-your-own). -->
`Subscribed`는 로그인한 사용자를 읽으므로 `auth.Authenticate`를 거치는 라우트에서 실행되어야 합니다. 하위 도메인이 가리키는 계정과 같은 값을 핸들러에 전달하려면 해당 값을 요청의 컨텍스트에 넣으세요. 방법은 컨텍스트 가이드의 [adding values of your own](context.md#adding-values-of-your-own) 섹션을 참고하세요.

<!-- Some middleware are short enough that a type of their own would be clutter. You may write such a middleware as a function and convert it with `web.MiddlewareFunc`. For example, this middleware asks search engines not to index a preview page: -->
일부 미들웨어는 코드가 짧아 별도의 타입을 만들면 오히려 코드가 번잡해집니다. 이런 미들웨어는 함수로 작성한 뒤 `web.MiddlewareFunc`를 사용해 변환할 수 있습니다. 예를 들어 다음 미들웨어는 검색 엔진에 미리 보기 페이지를 색인에 추가하지 않도록 요청합니다:

```go
func noIndex(r *web.Request, next web.Next) *web.Response {
	return next(r).WithHeader("X-Robots-Tag", "noindex")
}

route.Middleware(web.MiddlewareFunc(noIndex)).Get("/preview", preview.Show)
```

<a name="middleware-with-settings"></a>
<!-- ### Middleware with settings -->
### Middleware with settings

<!-- Some middleware need a value from the route that uses them, such as the plan a user must have to see a page. Hold these settings in the middleware's fields. For example, this middleware answers with a `403` unless the signed-in user's plan is the one in its `Name` field: -->
일부 미들웨어에는 페이지를 보려면 사용자가 보유해야 하는 요금제처럼, 해당 미들웨어를 사용하는 라우트에서 제공하는 값이 필요합니다. 이러한 설정은 미들웨어의 필드에 저장하세요. 예를 들어 다음 미들웨어는 로그인한 사용자의 요금제가 `Name` 필드의 요금제와 일치하지 않으면 `403`로 응답합니다:

```go
package billing

import (
	"net/http"

	"github.com/laravel/go-framework/web"

	"app/models"
	"app/store"
)

// Plan forbids users whose plan isn't Name.
type Plan struct {
	Name string
}

func (m Plan) Handle(r *web.Request, next web.Next) *web.Response {
	user := r.User[models.User]()

	plan, err := store.PlanOf(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}
	if plan != m.Name {
		return web.Abort(http.StatusForbidden)
	}

	return next(r)
}
```

<!-- The route sets the fields where it uses the middleware. In this example, only users on the team plan may see the team's members. `Plan` reads the signed-in user, so it comes after `auth.Authenticate`: -->
라우트는 미들웨어를 사용하는 곳에서 필드를 설정합니다. 이 예제에서는 team 요금제를 사용하는 사용자만 팀 구성원을 볼 수 있습니다. `Plan`는 로그인한 사용자를 읽으므로 `auth.Authenticate` 뒤에 옵니다:

```go
import "github.com/laravel/go-framework/auth"

route.Middleware(auth.Authenticate{}, billing.Plan{Name: "team"}).Get("/team/members", members.Index)
```

<a name="middleware-and-responses"></a>
<!-- ### Middleware and responses -->
### Middleware and responses

<!-- Some middleware do their work after the handler, such as adding a header to every response. Code before `next` runs before your handler, and code after it runs once the response is ready. For example, this middleware measures how long the request took, and adds a `Server-Timing` header to the response: -->
일부 미들웨어는 모든 응답에 헤더를 추가하는 것처럼 핸들러 실행 후에 작업을 수행합니다. `next` 앞의 코드는 핸들러보다 먼저 실행되고, 뒤의 코드는 응답이 준비되면 실행됩니다. 예를 들어, 이 미들웨어는 요청에 걸린 시간을 측정하고 응답에 `Server-Timing` 헤더를 추가합니다:

```go
package metrics

import (
	"fmt"
	"time"

	"github.com/laravel/go-framework/web"
)

// Timing reports how long the application took in the Server-Timing header.
type Timing struct{}

func (Timing) Handle(r *web.Request, next web.Next) *web.Response {
	start := time.Now()

	res := next(r)
	res.Header.Set("Server-Timing", fmt.Sprintf("app;dur=%d", time.Since(start).Milliseconds()))

	return res
}
```

<!-- `next` always returns a response, even when the handler fails. By then, Laravel has already turned the handler's error into an error page, so your middleware sees a status such as `404` or `500` in `res.Status`, and the headers it adds reach error pages too. -->
`next`는 핸들러가 실패하더라도 항상 응답을 반환합니다. 이 시점에는 Laravel이 이미 핸들러의 오류를 오류 페이지로 변환했으므로, 미들웨어는 `res.Status`에서 `404` 또는 `500` 같은 상태를 확인하며, 미들웨어가 추가하는 헤더도 오류 페이지에 적용됩니다.

<!-- To do something after the response has been sent, such as removing a temporary file, register a function with `r.OnFinish`. To learn more, check out the context guide's section on [running work after the response](context.md#running-work-after-the-response). -->
임시 파일 삭제처럼 응답이 전송된 후에 작업을 수행하려면 `r.OnFinish`에 함수를 등록하세요. 자세한 내용은 컨텍스트 가이드의 [running work after the response](context.md#running-work-after-the-response) 섹션을 확인하세요.

<a name="registering-middleware"></a>
<!-- ## Registering middleware -->
## Registering middleware

<a name="global-middleware"></a>
<!-- ### Global middleware -->
### Global middleware

<!-- To run a middleware on every HTTP request to your application, such as a middleware that adds security headers, append it to the global middleware. Use the `Middleware` option in `bootstrap/app.go`, whose function receives Laravel's default middleware: -->
보안 헤더를 추가하는 미들웨어처럼 애플리케이션으로 들어오는 모든 HTTP 요청에 미들웨어를 실행하려면 전역 미들웨어 끝에 추가하세요. `bootstrap/app.go`의 `Middleware` 옵션을 사용하세요. 이 옵션의 함수는 Laravel의 기본 미들웨어를 전달받습니다:

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"

	"app/security"
)

func Options() laravel.Options {
	return laravel.Options{
		// ...

		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Global.Append(security.Headers{})
		},
	}
}
```

<!-- `Append` adds the middleware to the end of the global middleware, closest to the handler, and `Prepend` adds it to the beginning. The function's second argument is your application's [configuration](configuration.md), so you may add a middleware only in some environments. -->
`Append`는 전역 미들웨어의 끝, 즉 핸들러와 가장 가까운 위치에 미들웨어를 추가하고, `Prepend`는 맨 앞에 추가합니다. 함수의 두 번째 인수는 애플리케이션의 [configuration](configuration.md)이므로 특정 환경에서만 미들웨어를 추가할 수 있습니다.

<!-- Global middleware run before Laravel chooses a route, so they also run for requests that match no route. That's what you want for a security header. It also means global middleware can't read the [current route](routing.md#accessing-the-current-route) or the session. A middleware that needs either one belongs on your routes or in the `web` group. -->
전역 미들웨어는 Laravel이 라우트를 선택하기 전에 실행되므로 일치하는 라우트가 없는 요청에서도 실행됩니다. 이는 보안 헤더에 필요한 동작입니다. 또한 전역 미들웨어가 [current route](routing.md#accessing-the-current-route) 또는 세션을 읽을 수 없다는 뜻이기도 합니다. 둘 중 하나가 필요한 미들웨어는 라우트나 `web` 그룹에 배치해야 합니다.

<a name="assigning-middleware-to-routes"></a>
<!-- ### Assigning middleware to routes -->
### Assigning middleware to routes

<!-- Most middleware belong on some routes rather than all of them. To assign a middleware to a single route, chain `Middleware` onto the route's definition in your route file: -->
대부분의 미들웨어는 모든 라우트가 아닌 일부 라우트에 배치하는 것이 적절합니다. 단일 라우트에 미들웨어를 할당하려면 라우트 파일의 라우트 정의에 `Middleware`를 체이닝하세요:

```go
import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/routing"

	"app/handlers/profile"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/profile", profile.Show).Middleware(auth.Authenticate{})
}
```

<!-- To assign a middleware to several routes, call `Middleware` on the router. It returns a [route group](routing.md#route-groups) whose routes all run the middleware: -->
여러 라우트에 미들웨어를 할당하려면 라우터에서 `Middleware`를 호출하세요. 이 메서드는 모든 라우트에서 해당 미들웨어를 실행하는 [route group](routing.md#route-groups)를 반환합니다:

```go
account := route.Middleware(auth.Authenticate{})

account.Get("/profile", profile.Show)
account.Get("/invoices", invoices.Index)
```

<a name="middleware-groups"></a>
<!-- ### Middleware groups -->
### Middleware groups

<!-- Laravel has two middleware groups of its own, one for each [route file](routing.md#the-default-route-files). Routes in `routes/web.go` run within the `web` group, and routes in `routes/api.go` run within the `api` group. To add a middleware to either group, append it in the `Middleware` option of `bootstrap/app.go`. Here, every web page reads the visitor's language from the session, and every API request must carry an API key: -->
Laravel에는 자체 미들웨어 그룹이 두 개 있으며, 각 [route file](routing.md#the-default-route-files)마다 하나씩 있습니다. `routes/web.go`의 라우트는 `web` 그룹 내에서 실행되고, `routes/api.go`의 라우트는 `api` 그룹 내에서 실행됩니다. 어느 그룹이든 미들웨어를 추가하려면 `bootstrap/app.go`의 `Middleware` 옵션에서 해당 미들웨어를 추가하세요. 여기서는 모든 웹 페이지가 세션에서 방문자의 언어를 읽고, 모든 API 요청에 API 키가 포함되어야 합니다:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(locale.FromSession{})
	m.API.Append(apikeys.Required{})
},
```

<!-- When several routes share the same set of middleware, such as reports that need a signed-in, verified subscriber, you may bundle the middleware in a function of your own. A group like this needs no registration. Return the list from the function, and pass it to `Middleware`: -->
로그인하고 인증을 마친 구독자가 필요한 보고서처럼, 여러 라우트가 동일한 미들웨어 집합을 공유하는 경우 직접 만든 함수로 미들웨어를 묶을 수 있습니다. 이러한 그룹은 등록할 필요가 없습니다. 함수에서 목록을 반환하고 `Middleware`에 전달하세요:

```go
func subscribers() []web.Middleware {
	return []web.Middleware{auth.Authenticate{}, auth.EnsureEmailIsVerified{}, billing.Subscribed{}}
}

route.Prefix("/reports").Middleware(subscribers()...).Group(func(route *routing.Router) {
	// ...
})
```

<a name="excluding-middleware"></a>
<!-- ### Excluding middleware -->
### Excluding middleware

<!-- Sometimes a route shouldn't run one of its group's middleware. For example, a user whose subscription has lapsed still needs to reach the billing page to renew it. Chain `Without` onto that route: -->
때로는 라우트가 자신이 속한 그룹의 미들웨어 중 하나를 실행하지 않아야 할 수 있습니다. 예를 들어 구독이 만료된 사용자도 구독을 갱신하려면 결제 페이지에 접근할 수 있어야 합니다. 해당 라우트에 `Without`를 체이닝하세요:

```go
account := route.Middleware(auth.Authenticate{}, billing.Subscribed{})

account.Get("/invoices", invoices.Index)
account.Get("/billing", subscriptions.Edit).Without(billing.Subscribed{})
```

<!-- If several routes need the same exception, call `Without` on the router instead, and every route you register on the router it returns skips the middleware. `Without` also removes middleware from the `web` and `api` groups. For example, `route.Without(middleware.ValidateCSRFToken{})` gives you routes without [CSRF protection](csrf.md#excluding-uris-from-protection). -->
여러 라우트에 동일한 예외가 필요하다면 라우터에서 `Without`를 호출하세요. 그러면 반환된 라우터에 등록하는 모든 라우트가 해당 미들웨어를 건너뜁니다. `Without`는 `web` 및 `api` 그룹에서도 미들웨어를 제거합니다. 예를 들어 `route.Without(middleware.ValidateCSRFToken{})`를 사용하면 [CSRF protection](csrf.md#excluding-uris-from-protection)가 없는 라우트를 만들 수 있습니다.

<!-- `Without` matches middleware by type, so `Without(billing.Plan{})` excludes a `billing.Plan` whatever its `Name` is. -->
`Without`는 타입으로 미들웨어를 일치시키므로, `Without(billing.Plan{})`는 `Name` 값에 관계없이 `billing.Plan`를 제외합니다.

<!-- `Without` can't exclude a global middleware, because global middleware run before Laravel matches a route. To change a global middleware, [replace or remove](#customizing-the-defaults) it. -->
전역 미들웨어는 Laravel이 라우트를 매칭하기 전에 실행되므로 `Without`로는 전역 미들웨어를 제외할 수 없습니다. 전역 미들웨어를 변경하려면 해당 미들웨어를 [replace or remove](#customizing-the-defaults)하세요.

<a name="ordering"></a>
<!-- ### Ordering -->
### Ordering

<!-- When a request reaches a route, its middleware run in this order: -->
요청이 라우트에 도달하면 해당 라우트의 미들웨어는 다음 순서로 실행됩니다:

<!--
1. The global middleware, which run on every request.
2. The `web` or `api` middleware group, depending on whether the route is defined in `routes/web.go` or `routes/api.go`.
3. Any middleware you assigned to a [route group](routing.md#route-groups) that contains the route. When groups are nested, the outer group's middleware run before the inner group's.
4. Any middleware attached directly to the route's definition, such as `route.Get(...).Middleware(auth.Authenticate{})`.
-->
1. 모든 요청에서 실행되는 전역 미들웨어.
2. 라우트가 `routes/web.go`에 정의되어 있는지 `routes/api.go`에 정의되어 있는지에 따라 `web` 또는 `api` 미들웨어 그룹.
3. 해당 라우트를 포함하는 [route group](routing.md#route-groups)에 할당한 모든 미들웨어. 그룹이 중첩된 경우 바깥쪽 그룹의 미들웨어가 안쪽 그룹의 미들웨어보다 먼저 실행됩니다.
4. `route.Get(...).Middleware(auth.Authenticate{})`처럼 라우트 정의에 직접 연결된 모든 미들웨어.

<!-- Within each step, middleware run in the order you added them. On the way out, they see the response in the reverse order. -->
각 단계에서 미들웨어는 추가한 순서대로 실행됩니다. 응답이 나갈 때는 역순으로 응답을 확인합니다.

<!-- A middleware that reads the session or the signed-in user must run after `StartSession` and `auth.Session`. Middleware on your routes always do. If you append a middleware to the `web` group, append it after the lines in `bootstrap/app.go` that add `auth.Session`. -->
세션이나 로그인한 사용자를 읽는 미들웨어는 `StartSession` 및 `auth.Session` 이후에 실행되어야 합니다. 라우트에 지정한 미들웨어는 항상 이 조건을 충족합니다. `web` 그룹에 미들웨어를 추가한다면 `bootstrap/app.go`에서 `auth.Session`을 추가하는 줄 뒤에 추가하세요.

<!-- To check the order on your routes, list them with their middleware. Each route's middleware appear under its handler, in the order they run, without the global middleware: -->
라우트의 실행 순서를 확인하려면 미들웨어와 함께 라우트 목록을 표시하세요. 각 라우트의 미들웨어는 전역 미들웨어를 제외하고 실행 순서대로 해당 핸들러 아래에 표시됩니다:

```shell
go run . route:list --middleware
```

<a name="laravels-default-middleware"></a>
<!-- ## Laravel's default middleware -->
## Laravel's default middleware

<!-- A new Laravel application comes with several middleware already registered. Some run on every request, such as the ones that trim whitespace from form input and answer cross-origin requests to your API. Others run only for routes in the `web` group, where they start the session, encrypt your cookies, and protect your forms from cross-site request forgery. You don't need to set any of them up yourself, but it helps to know what each one does. They run in the order listed, and each is a type in the `middleware` package: -->
새 Laravel 애플리케이션에는 여러 미들웨어가 이미 등록되어 있습니다. 폼 입력에서 공백을 제거하고 API에 대한 교차 출처 요청에 응답하는 미들웨어처럼 일부는 모든 요청에서 실행됩니다. 다른 미들웨어는 `web` 그룹의 라우트에서만 실행되며, 세션을 시작하고 쿠키를 암호화하며 교차 사이트 요청 위조로부터 폼을 보호합니다. 이러한 미들웨어를 직접 설정할 필요는 없지만, 각각 어떤 역할을 하는지 알아두면 도움이 됩니다. 미들웨어는 나열된 순서대로 실행되며, 각각은 `middleware` 패키지에 있는 타입입니다:

<!--
| Middleware | Where | What it does |
| --- | --- | --- |
| Trusted proxies | Before all others | Removes `X-Forwarded-*` headers unless the request came through a [trusted proxy](#trusting-proxies). |
| `SecurityHeaders` | Global | Adds [security headers](#security-headers) to every response. |
| `TrustHosts` | Global | Rejects requests for [hosts your application doesn't serve](#trusting-hosts). |
| `HandleCORS` | Global | Answers [cross-origin requests](routing.md#cors) to your API. |
| `PreventRequestsDuringMaintenance` | Global | Answers with a `503` while your application is [down for maintenance](deployment.md#maintenance-mode). |
| `SpoofMethods` | Global | Lets [HTML forms](routing.md#form-method-spoofing) send `PUT`, `PATCH`, and `DELETE` requests. |
| `TrimStrings` | Global | Trims whitespace from string input, except passwords. |
| `ConvertEmptyStrings` | Global | Turns empty string input into `nil`, so a blank field reads as missing. |
| `EncryptCookies` | `web` | Encrypts the [cookies](cookies.md) you set, and decrypts them when they come back. |
| `StartSession` | `web` | Loads the [session](session.md) before the request and saves it after. |
| `ValidateCSRFToken` | `web` | Rejects cross-site requests that change state, as [CSRF protection](csrf.md) explains. |
-->
| 미들웨어 | 실행 위치 | 역할 |
| --- | --- | --- |
| 신뢰할 수 있는 프록시 | 다른 모든 미들웨어보다 먼저 | 요청이 [trusted proxy](#trusting-proxies)을 거쳐 온 경우가 아니면 `X-Forwarded-*` 헤더를 제거합니다. |
| `SecurityHeaders` | 전역 | 모든 응답에 [security headers](#security-headers)을 추가합니다. |
| `TrustHosts` | 전역 | [hosts your application doesn't serve](#trusting-hosts)에 대한 요청을 거부합니다. |
| `HandleCORS` | 전역 | API에 대한 [cross-origin requests](routing.md#cors)에 응답합니다. |
| `PreventRequestsDuringMaintenance` | 전역 | 애플리케이션이 [down for maintenance](deployment.md#maintenance-mode)인 동안 `503`로 응답합니다. |
| `SpoofMethods` | 전역 | [HTML forms](routing.md#form-method-spoofing)이 `PUT`, `PATCH` 및 `DELETE` 요청을 보낼 수 있게 합니다. |
| `TrimStrings` | 전역 | 비밀번호를 제외한 문자열 입력의 앞뒤 공백을 제거합니다. |
| `ConvertEmptyStrings` | 전역 | 빈 문자열 입력을 `nil`로 변환하여 빈 필드가 누락된 것으로 처리되게 합니다. |
| `EncryptCookies` | `web` | 설정한 [cookies](cookies.md)을 암호화하고, 다시 돌아오면 복호화합니다. |
| `StartSession` | `web` | 요청 전에 [session](session.md)을 로드하고 요청 후에 저장합니다. |
| `ValidateCSRFToken` | `web` | [CSRF protection](csrf.md)에서 설명하는 대로, 상태를 변경하는 교차 사이트 요청을 거부합니다. |

<!-- The `api` group is empty. New applications also append two middleware to the `web` group in `bootstrap/app.go`. [`auth.Session`](authentication.md#the-session-middleware) finds the signed-in user, and [`inertia.Middleware`](inertia.md#the-inertia-middleware) renders your Inertia pages. -->
`api` 그룹은 비어 있습니다. 새 애플리케이션은 `bootstrap/app.go`의 `web` 그룹 끝에 미들웨어 두 개도 추가합니다. [`auth.Session`](authentication.md#the-session-middleware)는 로그인한 사용자를 찾고, [`inertia.Middleware`](inertia.md#the-inertia-middleware)는 Inertia 페이지를 렌더링합니다.

<a name="customizing-the-defaults"></a>
<!-- ### Customizing the defaults -->
### Customizing the defaults

<!-- Sometimes a default middleware needs a different setting, or isn't needed at all. For example, you may want CSRF protection everywhere except your webhooks, keep a user's bio from being trimmed, or keep empty strings as strings. `m.Replace` swaps in a middleware with other settings, in the original's place, and `m.Remove` takes one out. Both look through the global middleware and the `web` and `api` groups, so you don't need to name the group: -->
기본 미들웨어의 설정을 바꿔야 하거나 미들웨어가 아예 필요하지 않을 때도 있습니다. 예를 들어 웹훅을 제외한 모든 곳에 CSRF 보호를 적용하거나, 사용자의 자기소개에서 앞뒤 공백이 제거되지 않도록 하거나, 빈 문자열을 문자열로 유지하고 싶을 수 있습니다. `m.Replace`는 기존 미들웨어를 다른 설정의 미들웨어로 교체하고, `m.Remove`는 미들웨어를 제거합니다. 둘 다 전역 미들웨어와 `web` 및 `api` 그룹을 검색하므로 그룹 이름을 지정할 필요가 없습니다:

```go
import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.ValidateCSRFToken{Except: []string{"webhooks/*"}})
	m.Replace(middleware.TrimStrings{Except: []string{"profile.bio"}})

	m.Remove(middleware.ConvertEmptyStrings{})
},
```

<!-- `TrimStrings` and `ConvertEmptyStrings` take the fields to leave alone in `Except`. Name a nested field with dots, so `profile.bio` is the `bio` field inside `profile`. -->
`TrimStrings`와 `ConvertEmptyStrings`는 그대로 둘 필드를 `Except`로 받습니다. 중첩된 필드는 점으로 구분하여 지정합니다. 따라서 `profile.bio`는 `profile` 안의 `bio` 필드입니다.

<a name="trusting-proxies"></a>
<!-- ### Trusting proxies -->
### Trusting proxies

<!-- When your application runs behind a load balancer that terminates TLS, the load balancer describes the original request in `X-Forwarded-*` headers: the visitor's IP address, and whether they used HTTPS. Any client can send those headers, so Laravel ignores them unless the request came through a proxy you trust. Without a trusted proxy, `r.IP()` returns your load balancer's address, and the URLs your application generates start with `http://`. -->
애플리케이션이 TLS를 종료하는 로드 밸런서 뒤에서 실행되면 로드 밸런서는 `X-Forwarded-*` 헤더에 원래 요청의 정보, 즉 방문자의 IP 주소와 HTTPS 사용 여부를 담습니다. 어떤 클라이언트든 이 헤더를 보낼 수 있으므로, Laravel은 신뢰하는 프록시를 거쳐 온 요청이 아니면 이 헤더를 무시합니다. 신뢰하는 프록시가 없으면 `r.IP()`는 로드 밸런서의 주소를 반환하고, 애플리케이션이 생성하는 URL은 `http://`로 시작합니다.

<!-- List your load balancer's IP addresses or networks in the `Middleware` option of `bootstrap/app.go`: -->
`bootstrap/app.go`의 `Middleware` 옵션에 로드 밸런서의 IP 주소나 네트워크를 나열하세요:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Proxies = []string{"10.0.0.0/8"}
},
```

<!-- If you don't know your load balancer's address, such as behind a cloud load balancer whose address changes, you may trust every proxy with `"*"`. The visitor's IP address is then the first one in `X-Forwarded-For`. -->
주소가 바뀌는 클라우드 로드 밸런서 뒤에 있는 경우처럼 로드 밸런서의 주소를 모른다면, `"*"`로 모든 프록시를 신뢰할 수 있습니다. 이때 방문자의 IP 주소는 `X-Forwarded-For`의 첫 번째 주소가 됩니다.

<!-- On [Laravel Cloud](https://laravel.com/cloud), you don't need to configure anything. Unless you list proxies yourself, Laravel trusts every proxy there. -->
[Laravel Cloud](https://laravel.com/cloud)에서는 아무것도 설정할 필요가 없습니다. 프록시를 직접 나열하지 않으면 Laravel은 그곳의 모든 프록시를 신뢰합니다.

<!--
> [!WARNING]
> Trust `"*"` only when your load balancer replaces any `X-Forwarded-For` header the visitor sent. Otherwise, the first address is whatever the visitor claims, and the visitor may choose the address that [rate limits](rate-limiting.md) count.
-->
> [!WARNING]
> 로드 밸런서가 방문자가 보낸 모든 `X-Forwarded-For` 헤더를 교체하는 경우에만 `"*"`를 신뢰하세요. 그렇지 않으면 첫 번째 주소는 방문자가 주장하는 주소가 되며, 방문자가 [rate limits](rate-limiting.md)에서 집계하는 주소를 선택할 수 있습니다.

<a name="trusting-hosts"></a>
<!-- ### Trusting hosts -->
### Trusting hosts

<!-- Laravel builds absolute URLs, such as password reset links, from the request's host, so a forged `Host` header could point those links at another site. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, and other hosts get a `400 Bad Request`. In the `local` and `testing` environments, Laravel doesn't check hosts, so you may develop on any address. -->
Laravel은 요청의 호스트를 기반으로 비밀번호 재설정 링크와 같은 절대 URL을 생성하므로, 위조된 `Host` 헤더로 인해 이러한 링크가 다른 사이트를 가리킬 수 있습니다. 프로덕션 환경에서 Laravel은 `APP_URL`에 지정된 호스트와 그 하위 도메인에 대한 요청에만 응답하며, 다른 호스트에 대한 요청에는 `400 Bad Request`를 반환합니다. `local` 및 `testing` 환경에서는 Laravel이 호스트를 검사하지 않으므로 어떤 주소에서든 개발할 수 있습니다.

<!-- If your application also serves other hosts, replace `TrustHosts` with one that lists them. The list replaces the default, so include your `APP_URL`'s host too. `*.example.com` means every subdomain of `example.com`, but not `example.com` itself: -->
애플리케이션이 다른 호스트에서도 서비스를 제공한다면, 해당 호스트를 나열한 것으로 `TrustHosts`를 교체하세요. 이 목록은 기본 목록을 대체하므로 `APP_URL`의 호스트도 포함해야 합니다. `*.example.com`는 `example.com`의 모든 하위 도메인을 의미하지만, `example.com` 자체는 포함하지 않습니다:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.TrustHosts{
		Hosts: []string{"example.com", "*.example.com", "example.org"},
	})
},
```

<a name="security-headers"></a>
<!-- ### Security headers -->
### Security headers

<!-- Laravel adds two security headers to every response, including error pages and the files in your `public` directory, to protect your visitors against clickjacking and content sniffing: -->
Laravel은 클릭재킹과 콘텐츠 스니핑으로부터 방문자를 보호하기 위해 오류 페이지와 `public` 디렉터리의 파일을 포함한 모든 응답에 두 가지 보안 헤더를 추가합니다:

<!--
| Header | What it does |
| --- | --- |
| `X-Frame-Options: SAMEORIGIN` | Stops other sites from showing your pages in an `<iframe>`, while your own pages still may. |
| `X-Content-Type-Options: nosniff` | Tells browsers to use the `Content-Type` you send instead of guessing a response's type from its content. |
-->
| 헤더 | 기능 |
| --- | --- |
| `X-Frame-Options: SAMEORIGIN` | 다른 사이트가 `<iframe>` 안에 사용자의 페이지를 표시하지 못하게 하지만, 사용자 자신의 페이지에서는 여전히 표시할 수 있습니다. |
| `X-Content-Type-Options: nosniff` | 브라우저가 응답의 내용으로 유형을 추측하는 대신 전송된 `Content-Type`을 사용하도록 지시합니다. |

<!-- If a response already sets either header, Laravel keeps your value. If your load balancer or CDN already adds these headers, you may remove the middleware with `m.Remove(middleware.SecurityHeaders{})`. -->
응답에 이미 두 헤더 중 하나가 설정되어 있으면 Laravel은 해당 값을 유지합니다. 로드 밸런서나 CDN이 이미 이러한 헤더를 추가한다면 `m.Remove(middleware.SecurityHeaders{})`로 미들웨어를 제거할 수 있습니다.

<!-- Sometimes one page needs to appear on other sites, such as a widget that your customers embed. `SecurityHeaders` is global middleware, so a route can't skip it with `Without`. Instead, move `SecurityHeaders` into the `web` group in `bootstrap/app.go`: -->
고객이 삽입하는 위젯처럼 특정 페이지를 다른 사이트에 표시해야 할 때가 있습니다. `SecurityHeaders`는 전역 미들웨어이므로 라우트에서 `Without`로 건너뛸 수 없습니다. 대신 `SecurityHeaders`를 `bootstrap/app.go`의 `web` 그룹으로 옮기세요:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Remove(middleware.SecurityHeaders{})
	m.Web.Prepend(middleware.SecurityHeaders{})
},
```

<!-- Then exclude `SecurityHeaders` from the widget's route in `routes/web.go`: -->
그런 다음 `routes/web.go`에서 위젯의 라우트에 적용되는 `SecurityHeaders`를 제외하세요:

```go
route.Get("/widget", widget.Show).Without(middleware.SecurityHeaders{})
```

<!-- Once `SecurityHeaders` runs in the `web` group, the files in `public` and the `404` pages for paths that match no route no longer carry these headers. -->
`SecurityHeaders`가 `web` 그룹에서 실행되면 `public`의 파일과 어떤 라우트에도 일치하지 않는 경로의 `404` 페이지에는 더 이상 이러한 헤더가 포함되지 않습니다.

<a name="rate-limiting"></a>
<!-- ## Rate limiting -->
## Rate limiting

<!-- Some routes are easy to abuse, such as a contact form that sends you an email or an API endpoint that does expensive work. To protect them, you may limit how many requests each client can make by adding a `Throttle` middleware to the route. Once a client goes over the limit, Laravel responds with a `429 Too Many Requests` until enough time has passed. For example, this route accepts up to 60 messages a minute from each client: -->
이메일을 보내는 문의 양식이나 처리 비용이 큰 작업을 수행하는 API 엔드포인트처럼 악용하기 쉬운 라우트가 있습니다. 이러한 라우트를 보호하려면 라우트에 `Throttle` 미들웨어를 추가하여 각 클라이언트가 보낼 수 있는 요청 수를 제한할 수 있습니다. 클라이언트가 제한을 초과하면 Laravel은 충분한 시간이 지날 때까지 `429 Too Many Requests`로 응답합니다. 예를 들어, 이 라우트는 각 클라이언트로부터 분당 최대 60개의 메시지를 받습니다:

```go
import (
	"github.com/laravel/go-framework/middleware"
	"github.com/laravel/go-framework/rate"
)

route.Post("/messages", messages.Store).Middleware(middleware.Throttle{Limit: rate.PerMinute(60)})
```

<!-- To learn more, including how to limit each user separately and how to set several limits on one route, check out the [rate limiting documentation](rate-limiting.md). -->
사용자별로 제한을 적용하는 방법과 하나의 라우트에 여러 제한을 설정하는 방법을 비롯한 자세한 내용은 [rate limiting documentation](rate-limiting.md)를 참고하세요.

<a name="cache-headers"></a>
<!-- ## Cache headers -->
## Cache headers

<!-- Some responses look the same to every visitor, such as the list of plans your pricing page shows. Your application doesn't need to build such a response for each request. To let browsers and CDNs cache a route's responses, add `CacheHeaders` to the route or a group. `CacheHeaders` sets the `Cache-Control` header on successful responses to `GET` and `HEAD` requests, so error pages are never cached. For example, this route in `routes/api.go` lets any cache keep the plans for an hour: -->
요금 페이지에 표시되는 요금제 목록처럼 모든 방문자에게 동일하게 보이는 응답이 있습니다. 애플리케이션은 요청마다 이러한 응답을 생성할 필요가 없습니다. 브라우저와 CDN이 라우트의 응답을 캐시하도록 하려면 라우트나 그룹에 `CacheHeaders`를 추가하세요. `CacheHeaders`는 `GET` 및 `HEAD` 요청에 대한 성공 응답에 `Cache-Control` 헤더를 설정하므로 오류 페이지는 캐시되지 않습니다. 예를 들어, `routes/api.go`의 이 라우트는 모든 캐시가 요금제 정보를 한 시간 동안 보관할 수 있도록 합니다:

```go
import (
	"time"

	"github.com/laravel/go-framework/middleware"
)

route.Get("/plans", plans.Index).Middleware(middleware.CacheHeaders{
	Public: true,
	MaxAge: time.Hour,
	ETag:   true,
})
```

<!-- `Public` lets shared caches such as a CDN store the response, and `Private` lets only the visitor's browser store it. Don't mark a response public when it shows anything about the signed-in user. `MaxAge` is how long the response stays fresh. The other fields, such as `NoStore` and `SharedMaxAge`, set the rest of the `Cache-Control` directives. -->
`Public`는 CDN 같은 공유 캐시가 응답을 저장할 수 있도록 하고, `Private`는 방문자의 브라우저만 응답을 저장할 수 있도록 합니다. 로그인한 사용자에 관한 내용이 조금이라도 표시되는 응답은 공개로 지정하지 마세요. `MaxAge`는 응답이 최신 상태로 유지되는 시간입니다. `NoStore` 및 `SharedMaxAge` 같은 다른 필드는 나머지 `Cache-Control` 지시어를 설정합니다.

<!-- With `ETag`, a browser that already has the current version of a response gets an empty `304 Not Modified` instead of the body. Your handler still runs, so an ETag saves bandwidth, but not the work of building the response. -->
`ETag`를 사용하면 응답의 현재 버전을 이미 가지고 있는 브라우저는 본문 대신 비어 있는 `304 Not Modified`를 받습니다. 핸들러는 여전히 실행되므로 ETag는 대역폭을 절약하지만, 응답을 생성하는 작업은 줄여 주지 않습니다.

<!--
> [!WARNING]
> The `web` group sets cookies, such as the session cookie, on its responses, and shared caches shouldn't keep a response that sets cookies. Use `Public` only on routes outside the `web` group, such as your API's.
-->
> [!WARNING]
> `web` 그룹은 응답에 세션 쿠키 등의 쿠키를 설정하며, 공유 캐시는 쿠키를 설정하는 응답을 보관해서는 안 됩니다. `Public`는 API 라우트처럼 `web` 그룹에 속하지 않는 라우트에서만 사용하세요.

<a name="standard-middleware"></a>
<!-- ## Standard middleware -->
## Standard middleware

<!-- Much of Go's middleware is written for `net/http`, as a function that takes an `http.Handler` and returns another one. To use one of these functions as a Laravel middleware, wrap it with `web.WrapMiddleware`. You may then use the wrapped middleware anywhere this page uses a middleware. For example, this adds the `unrolled/secure` package's security headers to every response: -->
Go의 미들웨어 상당수는 `net/http`용으로 작성되며, `http.Handler`를 받아 다른 하나를 반환하는 함수 형태입니다. 이러한 함수를 Laravel 미들웨어로 사용하려면 `web.WrapMiddleware`로 감싸세요. 이렇게 감싼 미들웨어는 이 페이지에서 미들웨어를 사용하는 모든 곳에서 사용할 수 있습니다. 예를 들어, 다음 코드는 모든 응답에 `unrolled/secure` 패키지의 보안 헤더를 추가합니다:

```go
import (
	"github.com/unrolled/secure"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/web"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	headers := secure.New(secure.Options{
		FrameDeny:          true,
		ContentTypeNosniff: true,
	})

	m.Global.Append(web.WrapMiddleware(headers.Handler))
},
```

<!-- Laravel tells wrapped middleware apart by the function you wrapped. To [exclude](#excluding-middleware) or [remove](#customizing-the-defaults) a wrapped middleware, wrap the same function again, as in `Without(web.WrapMiddleware(headers.Handler))`. -->
Laravel은 감싼 함수를 기준으로 래핑된 미들웨어를 구분합니다. 래핑된 미들웨어를 [exclude](#excluding-middleware)하거나 [remove](#customizing-the-defaults)하려면 `Without(web.WrapMiddleware(headers.Handler))`처럼 동일한 함수를 다시 감싸세요.

<!-- If you'd like to serve a standard `http.Handler` from a route instead, check out the handlers guide's section on [standard handlers](handlers.md#standard-handlers). -->
대신 라우트에서 표준 `http.Handler`를 제공하려면 핸들러 가이드의 [standard handlers](handlers.md#standard-handlers) 섹션을 참고하세요.
