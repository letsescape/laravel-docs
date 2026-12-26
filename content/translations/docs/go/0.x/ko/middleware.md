<!-- # Middleware -->
# Middleware

- [Introduction](#introduction)
- [Defining middleware](#defining-middleware)
    - [Middleware and responses](#middleware-and-responses)
- [Registering middleware](#registering-middleware)
    - [Global middleware](#global-middleware)
    - [Assigning middleware to routes](#assigning-middleware-to-routes)
    - [Middleware groups](#middleware-groups)
    - [Excluding middleware](#excluding-middleware)
    - [Ordering](#ordering)
- [Middleware with settings](#middleware-with-settings)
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
미들웨어를 사용하면 애플리케이션으로 들어오는 HTTP 요청을 검사하고 필터링할 수 있습니다. 예를 들어, Laravel에는 사용자가 로그인했는지 확인하는 미들웨어가 포함되어 있습니다. 로그인하지 않았다면 미들웨어가 사용자를 애플리케이션의 로그인 페이지로 리디렉션합니다. 로그인했다면 요청이 핸들러로 계속 전달되도록 합니다.

<!-- You may write middleware of your own for all kinds of tasks besides authentication. For example, one middleware might check that the user has a paid subscription, and another might add a header to every response. Laravel includes several middleware of its own, including the ones that start the session and protect your forms from cross-site request forgery. Your own middleware usually live in the package of the feature they belong to, like a `billing` package for subscription checks. -->
인증 외에도 다양한 작업을 위한 미들웨어를 직접 작성할 수 있습니다. 예를 들어, 어떤 미들웨어는 사용자가 유료 구독 중인지 확인하고, 다른 미들웨어는 모든 응답에 헤더를 추가할 수 있습니다. Laravel에는 세션을 시작하거나 크로스 사이트 요청 위조로부터 폼을 보호하는 미들웨어를 비롯해 여러 미들웨어가 내장되어 있습니다. 직접 작성한 미들웨어는 보통 구독 확인을 위한 `billing` 패키지처럼 해당 기능의 패키지에 둡니다.

<!-- Laravel also limits how large each request's body may be and how long each request may take. You set these limits on your routes rather than with middleware. To learn more, check out the routing guide's sections on [request limits](routing.md#request-limits) and [timeouts](routing.md#timeouts). -->
Laravel은 각 요청의 본문 크기와 처리 시간도 제한합니다. 이러한 제한은 미들웨어 대신 라우트에서 설정합니다. 자세한 내용은 라우팅 가이드의 [request limits](routing.md#request-limits) 및 [timeouts](routing.md#timeouts) 섹션을 참고하세요.

<a name="defining-middleware"></a>
<!-- ## Defining middleware -->
## Defining middleware

<!-- A middleware is a type with a `Handle` method. `Handle` receives the request and `next`, a function that passes the request on to the rest of your application, and it returns the response. Because each middleware lives in its feature's package, a route that uses it reads clearly: `billing.Subscribed{}`. For example, this middleware sends users without a subscription to the pricing page: -->
미들웨어는 `Handle` 메서드가 있는 타입입니다. `Handle`는 요청과, 요청을 애플리케이션의 나머지 부분으로 전달하는 함수인 `next`를 받아 응답을 반환합니다. 각 미들웨어가 해당 기능의 패키지에 있으므로 이를 사용하는 라우트는 `billing.Subscribed{}`처럼 명확하게 읽힙니다. 예를 들어, 다음 미들웨어는 구독하지 않은 사용자를 요금 안내 페이지로 보냅니다:

```go
package billing

import (
	"go.laravel.com/web"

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
사용자가 구독하지 않았다면 미들웨어는 리디렉션으로 응답하고 `next`를 호출하지 않으므로 핸들러가 실행되지 않습니다. 조회에 실패하면 `web.Fail(err)`가 핸들러에서와 마찬가지로 오류를 [error response](errors.md)으로 변환합니다. 그 외의 경우에는 `next(r)`가 요청을 애플리케이션의 더 안쪽으로 전달하고, 미들웨어는 돌아온 응답을 반환합니다.

<!-- A middleware reads what it needs from `r`, as a handler does: headers and input, a route parameter with `r.PathValue`, the signed-in user with `r.User`, and your application's [services](services.md) with `services.From(r)`. Keep in mind that `Subscribed` reads the signed-in user, so it must run on routes behind `auth.Authenticate`. To hand a value to the handler (like the account that a subdomain names), put the value in the request's context. To learn how, check out the context guide's section on [adding values of your own](context.md#adding-values-of-your-own). -->
미들웨어는 핸들러와 마찬가지로 `r`에서 필요한 정보를 읽습니다. 헤더와 입력을 읽고, `r.PathValue`로 라우트 매개변수를, `r.User`로 로그인한 사용자를, `services.From(r)`로 애플리케이션의 [services](services.md)를 읽습니다. `Subscribed`는 로그인한 사용자를 읽으므로 반드시 `auth.Authenticate`를 거친 라우트에서 실행되어야 한다는 점을 기억하세요. 핸들러에 값(예: 하위 도메인이 가리키는 계정)을 전달하려면 요청의 컨텍스트에 해당 값을 넣으세요. 방법은 컨텍스트 가이드의 [adding values of your own](context.md#adding-values-of-your-own) 섹션을 참고하세요.

<!--
> [!NOTE]
> This example only reads the user. Reading body input (for example, with `r.Bind`) reads the request's body, and a global middleware runs before Laravel has read the route's request limits. To learn how to read and transform input safely, check out the requests guide's section on [input in middleware](requests.md#input-in-middleware).
-->
> [!NOTE]
> 이 예제는 사용자만 읽습니다. 본문 입력을 읽으면(예: `r.Bind` 사용) 요청 본문을 읽게 되며, 전역 미들웨어는 Laravel이 라우트의 요청 제한을 읽기 전에 실행됩니다. 입력을 안전하게 읽고 변환하는 방법은 요청 가이드의 [input in middleware](requests.md#input-in-middleware) 섹션을 참고하세요.

<!-- Some middleware are short enough that a type of their own would be clutter. You may write such a middleware as a function and convert it with `web.MiddlewareFunc`. For example, this middleware asks search engines not to index a preview page: -->
일부 미들웨어는 코드가 짧아 별도의 타입을 만들면 오히려 코드가 번잡해집니다. 이런 미들웨어는 함수로 작성하고 `web.MiddlewareFunc`로 변환할 수 있습니다. 예를 들어, 다음 미들웨어는 검색 엔진에 미리보기 페이지를 색인하지 않도록 요청합니다:

```go
func noIndex(r *web.Request, next web.Next) *web.Response {
	return next(r).WithHeader("X-Robots-Tag", "noindex")
}

route.Get("/preview", preview.Show).Middleware(web.MiddlewareFunc(noIndex))
```

<a name="middleware-and-responses"></a>
<!-- ### Middleware and responses -->
### Middleware and responses

<!-- Some middleware do their work after the handler, like adding a header to every response. Code before `next` runs before your handler, and code after it runs once the response is ready. For example, this middleware measures how long the request took, and adds a `Server-Timing` header to the response: -->
일부 미들웨어는 모든 응답에 헤더를 추가하는 것처럼 핸들러가 실행된 후에 작업을 수행합니다. `next` 앞의 코드는 핸들러보다 먼저 실행되고, 그 뒤의 코드는 응답이 준비되면 실행됩니다. 예를 들어, 다음 미들웨어는 요청에 걸린 시간을 측정하고 응답에 `Server-Timing` 헤더를 추가합니다:

```go
package metrics

import (
	"fmt"
	"time"

	"go.laravel.com/web"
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

<!-- `next` always returns a response, even when the handler fails. By then, Laravel has already turned the handler's error into an error page, so your middleware sees a status like `404` or `500` in `res.Status`, and the headers it adds reach error pages too. -->
`next`는 핸들러가 실패하더라도 항상 응답을 반환합니다. 이 시점에는 Laravel이 이미 핸들러의 오류를 오류 페이지로 변환했으므로, 미들웨어는 `res.Status`에서 `404` 또는 `500` 같은 상태를 확인하게 되며, 미들웨어가 추가하는 헤더는 오류 페이지에도 적용됩니다.

<!-- When a middleware needs to replace a response's body without dropping its status code or headers such as `Retry-After` and `Set-Cookie`, call `WithBody`. It strips stale headers about the old body (such as `Content-Length`, `Content-Type`, and `ETag`) and applies the new body's headers instead: -->
미들웨어에서 응답의 상태 코드나 `Retry-After`, `Set-Cookie` 등의 헤더를 유지하면서 본문을 교체해야 한다면 `WithBody`를 호출합니다. 이 메서드는 이전 본문에 관한 오래된 헤더(`Content-Length`, `Content-Type`, `ETag` 등)를 제거하고 새 본문의 헤더를 적용합니다:

```go
func wrapNotFound(r *web.Request, next web.Next) *web.Response {
	res := next(r)
	if res.Status != http.StatusNotFound {
		return res
	}

	return res.WithBody(web.JSON(map[string]any{"error": "Not found"})).
		WithHeader("Content-Type", "application/problem+json")
}
```

<!-- To inspect or reformat responses produced by Laravel's error handler inside middleware, call `res.Cause()`. To learn more about customizing error responses, check out the [error handling guide](errors.md#formatting-json-error-responses). -->
미들웨어에서 Laravel의 오류 핸들러가 생성한 응답을 살펴보거나 형식을 변경하려면 `res.Cause()`를 호출합니다. 오류 응답을 커스터마이징하는 방법은 [error handling guide](errors.md#formatting-json-error-responses)를 참고하세요.

<!-- To do something after the response has been sent (for example, removing a temporary file), register a function with `r.AfterResponse`. To learn more, check out the context guide's section on [running work after the response](context.md#running-work-after-the-response). -->
응답을 보낸 후 작업을 수행하려면(예: 임시 파일 삭제) `r.AfterResponse`에 함수를 등록합니다. 자세한 내용은 context 가이드의 [running work after the response](context.md#running-work-after-the-response) 섹션을 참고하세요.

<a name="registering-middleware"></a>
<!-- ## Registering middleware -->
## Registering middleware

<a name="global-middleware"></a>
<!-- ### Global middleware -->
### Global middleware

<!-- To run a middleware on every HTTP request to your application, like the `metrics.Timing` middleware above, append it to the global middleware. Use the `Middleware` option in `bootstrap/app.go`, whose function receives Laravel's default middleware: -->
위의 `metrics.Timing` 미들웨어처럼 애플리케이션으로 들어오는 모든 HTTP 요청에서 미들웨어를 실행하려면 전역 미들웨어에 추가하세요. `bootstrap/app.go`의 `Middleware` 옵션을 사용하세요. 이 옵션의 함수는 Laravel의 기본 미들웨어를 전달받습니다:

```go
package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/metrics"
)

func Options() laravel.Options {
	return laravel.Options{
		// ...

		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Global.Append(metrics.Timing{})
		},
	}
}
```

<!-- `Append` adds the middleware to the end of the global middleware, closest to the handler, and `Prepend` adds it to the beginning. The function's second argument is your application's [configuration](configuration.md), so you may add a middleware only in some environments. For example, this adds the timing header only while debug mode is on: -->
`Append`는 전역 미들웨어의 끝, 즉 핸들러에 가장 가까운 위치에 추가하고 `Prepend`는 맨 앞에 추가합니다. 함수의 두 번째 인수는 애플리케이션의 [configuration](configuration.md)이므로 특정 환경에서만 미들웨어를 추가할 수 있습니다. 다음 예제는 디버그 모드가 켜진 경우에만 시간 측정 헤더를 추가합니다.

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	if cfg.App.Debug {
		m.Global.Append(metrics.Timing{})
	}
},
```

<a name="assigning-middleware-to-routes"></a>
<!-- ### Assigning middleware to routes -->
### Assigning middleware to routes

<!-- Most middleware belong on some routes rather than all of them. To assign a middleware to a single route, chain `Middleware` onto the route's definition in your route file: -->
대부분의 미들웨어는 모든 라우트가 아닌 일부 라우트에 적용합니다. 하나의 라우트에 지정하려면 라우트 파일의 라우트 정의에 `Middleware`를 연결합니다.

```go
import (
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/profile"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/profile", profile.Show).Middleware(auth.Authenticate{})
}
```

<!-- To assign a middleware to several routes, call `Middleware` on the router. It returns a [route group](routing.md#route-groups) whose routes all run the middleware: -->
여러 라우트에 지정하려면 라우터에서 `Middleware`를 호출합니다. 해당 미들웨어를 모두 실행하는 [route group](routing.md#route-groups)을 반환합니다.

```go
account := route.Middleware(auth.Authenticate{})

account.Get("/profile", profile.Show)
account.Get("/invoices", invoices.Index)
```

<!-- To assign several middleware at once, pass them all to `Middleware`. Laravel runs them in the order you list them, so in this example, `auth.Authenticate` makes sure the user is signed in before `auth.RequireVerifiedEmail` checks their email address: -->
여러 미들웨어를 한 번에 지정하려면 `Middleware`에 모두 전달합니다. Laravel은 나열한 순서대로 실행하므로 다음 예제에서는 `auth.Authenticate`가 로그인을 확인한 뒤 `auth.RequireVerifiedEmail`이 이메일 주소를 확인합니다.

```go
route.Get("/billing", subscriptions.Edit).Middleware(auth.Authenticate{}, auth.RequireVerifiedEmail{})
```

<a name="middleware-groups"></a>
<!-- ### Middleware groups -->
### Middleware groups

<!-- When several routes share the same set of middleware, such as reports that need a signed-in, verified subscriber, you may bundle the middleware in a function of your own. A group like this needs no registration. Return the list from the function, and pass it to `Middleware`: -->
로그인과 이메일 인증을 마친 구독자만 볼 수 있는 보고서처럼 여러 라우트가 같은 미들웨어 구성을 공유한다면 직접 만든 함수로 묶을 수 있습니다. 이런 그룹은 별도 등록이 필요하지 않습니다. 함수에서 목록을 반환하고 `Middleware`에 전달합니다.

```go
func subscribers() []web.Middleware {
	return []web.Middleware{auth.Authenticate{}, auth.RequireVerifiedEmail{}, billing.Subscribed{}}
}

route.Prefix("/reports").Middleware(subscribers()...).Group(func(route *routing.Router) {
	// ...
})
```

<!-- Laravel also has two middleware groups of its own, one for each [route file](routing.md#the-default-route-files). Routes in `routes/web.go` run within the `web` group, and routes in `routes/api.go` run within the `api` group. To add a middleware to either group, append it in the `Middleware` option of `bootstrap/app.go`. Here, every web page gets the timing header, and every API request must carry an API key, which an `apikeys.Required` middleware of your own checks: -->
Laravel에는 각 [route file](routing.md#the-default-route-files)에 대응하는 두 미들웨어 그룹도 있습니다. `routes/web.go`의 라우트는 `web` 그룹에서, `routes/api.go`의 라우트는 `api` 그룹에서 실행됩니다. 어느 그룹이든 미들웨어를 추가하려면 `bootstrap/app.go`의 `Middleware` 옵션에서 추가합니다. 다음 예제는 모든 웹 페이지에 시간 측정 헤더를 추가하고 모든 API 요청에 API 키를 요구하며, 직접 만든 `apikeys.Required` 미들웨어로 확인합니다.

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(metrics.Timing{})
	m.API.Append(apikeys.Required{})
},
```

<a name="excluding-middleware"></a>
<!-- ### Excluding middleware -->
### Excluding middleware

<!-- Sometimes a route shouldn't run one of its group's middleware. For example, a user whose subscription has lapsed still needs to reach the billing page to renew it. Chain `Without` onto that route: -->
라우트에서 소속 그룹의 특정 미들웨어를 실행하면 안 되는 경우가 있습니다. 예를 들어 구독이 만료된 사용자도 갱신을 위해 결제 페이지에는 접근할 수 있어야 합니다. 해당 라우트에 `Without`을 연결합니다.

```go
account := route.Middleware(auth.Authenticate{}, billing.Subscribed{})

account.Get("/invoices", invoices.Index)
account.Get("/billing", subscriptions.Edit).Without(billing.Subscribed{})
```

<!-- `Without` also removes middleware from the `web` and `api` groups. For example, Stripe can't send a CSRF token with its webhook requests, so your webhook routes need to skip the `web` group's [CSRF protection](csrf.md#excluding-uris-from-protection). If several routes need the same exception (like all of your webhooks), call `Without` on the router instead. Every route you register on the router it returns skips the middleware: -->
`Without`는 `web` 및 `api` 그룹에서도 미들웨어를 제거합니다. 예를 들어, Stripe는 웹훅 요청에 CSRF 토큰을 보낼 수 없으므로 웹훅 라우트는 `web` 그룹의 [CSRF protection](csrf.md#excluding-uris-from-protection)를 건너뛰어야 합니다. 여러 라우트에 동일한 예외가 필요하다면(예: 모든 웹훅), 대신 라우터에서 `Without`를 호출하세요. 반환된 라우터에 등록하는 모든 라우트는 해당 미들웨어를 건너뜁니다:

```go
import "go.laravel.com/middleware"

hooks := route.Prefix("/webhooks").Without(middleware.ValidateCSRFToken{})

hooks.Post("/stripe", webhooks.Stripe)
hooks.Post("/github", webhooks.GitHub)
```

<!-- `Without` matches middleware by type, so `Without(billing.Plan{})` excludes a [`billing.Plan`](#middleware-with-settings) whatever its `Name` is. To exclude a middleware you wrote as a function, convert the same function again: `Without(web.MiddlewareFunc(noIndex))`. -->
`Without`는 타입으로 미들웨어를 일치시키므로, `Without(billing.Plan{})`는 `Name` 값에 관계없이 [`billing.Plan`](#middleware-with-settings)를 제외합니다. 함수로 작성한 미들웨어를 제외하려면 동일한 함수를 다시 변환하세요: `Without(web.MiddlewareFunc(noIndex))`.

<!-- `Without` can't exclude a global middleware, because global middleware run before Laravel matches a route. To change a global middleware, [replace or remove](#customizing-the-defaults) it. -->
전역 미들웨어는 Laravel이 라우트를 매칭하기 전에 실행되므로 `Without`로는 전역 미들웨어를 제외할 수 없습니다. 전역 미들웨어를 변경하려면 해당 미들웨어를 [replace or remove](#customizing-the-defaults)하세요.

<a name="ordering"></a>
<!-- ### Ordering -->
### Ordering

<!-- When a request reaches a route, its middleware run in this order: -->
요청이 라우트에 도달하면 해당 라우트의 미들웨어는 다음 순서로 실행됩니다:

<!--
1. The global middleware, which run on every request.
2. The `web` or `api` middleware group, depending on whether the route is defined in `routes/web.go` or `routes/api.go`. [Bare routes](routing.md#the-default-route-files) skip this step.
3. Any middleware you assigned to a [route group](routing.md#route-groups) that contains the route. When groups are nested, the outer group's middleware run before the inner group's.
4. Any middleware attached directly to the route's definition, like `route.Get(...).Middleware(auth.Authenticate{})`.
-->
1. 모든 요청에서 실행되는 전역 미들웨어.
2. 라우트가 `routes/web.go` 또는 `routes/api.go` 중 어디에 정의되어 있는지에 따라 `web` 또는 `api` 미들웨어 그룹. [Bare routes](routing.md#the-default-route-files)은 이 단계를 건너뜁니다.
3. 해당 라우트를 포함하는 [route group](routing.md#route-groups)에 할당한 미들웨어. 그룹이 중첩된 경우 바깥쪽 그룹의 미들웨어가 안쪽 그룹의 미들웨어보다 먼저 실행됩니다.
4. `route.Get(...).Middleware(auth.Authenticate{})`처럼 라우트 정의에 직접 연결한 미들웨어.

<!-- Within each step, middleware run in the order you added them. On the way out, they see the response in the reverse order. -->
각 단계에서 미들웨어는 추가한 순서대로 실행됩니다. 응답이 나갈 때는 역순으로 응답을 확인합니다.

<!-- Global middleware run before Laravel matches a route, so they also run for requests that match no route. They also run before the `web` group starts the session, so they can't read the [current route](routing.md#accessing-the-current-route), the session, or the signed-in user. A middleware that needs any of these belongs on your routes, or in the `web` group. Middleware on your routes always run after `StartSession` and `auth.Session`. If you append a middleware to the `web` group, append it after the line in `bootstrap/app.go` that adds `auth.Session`. -->
전역 미들웨어는 Laravel이 라우트를 찾기 전에 실행되므로 일치하는 라우트가 없는 요청에서도 실행됩니다. `web` 그룹이 세션을 시작하기 전이므로 [current route](routing.md#accessing-the-current-route), 세션, 로그인한 사용자를 읽을 수 없습니다. 이런 정보가 필요한 미들웨어는 라우트나 `web` 그룹에 둡니다. 라우트의 미들웨어는 항상 `StartSession`과 `auth.Session` 이후에 실행됩니다. `web` 그룹에 추가한다면 `bootstrap/app.go`에서 `auth.Session`을 추가하는 줄 뒤에 추가합니다.

<!-- To check the order on your routes, list them with their middleware. Each route's middleware appear under its handler, in the order they run, without the global middleware: -->
라우트의 실행 순서를 확인하려면 미들웨어와 함께 목록을 표시합니다. 전역 미들웨어를 제외한 각 라우트의 미들웨어가 핸들러 아래에 실행 순서대로 표시됩니다.

```shell
laravel route:list --middleware
```

<a name="middleware-with-settings"></a>
<!-- ## Middleware with settings -->
## Middleware with settings

<!-- Some middleware need a value from the route that uses them, like the plan a user must have to see a page. Hold these settings in the middleware's fields. For example, this middleware answers with a `403` unless the signed-in user's plan is the one in its `Name` field: -->
일부 미들웨어에는 페이지를 보려면 사용자가 가입해야 하는 요금제처럼, 해당 미들웨어를 사용하는 라우트에서 제공하는 값이 필요합니다. 이러한 설정은 미들웨어의 필드에 저장하세요. 예를 들어 다음 미들웨어는 로그인한 사용자의 요금제가 `Name` 필드에 지정된 요금제가 아니면 `403`으로 응답합니다:

```go
package billing

import (
	"net/http"

	"go.laravel.com/web"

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

<!-- To use `Plan` on a route, set its `Name` to the plan the route requires, for example `billing.Plan{Name: "team"}`. `Plan` reads the signed-in user, so list it after `auth.Authenticate`. In this example, users on the team plan may see the team's members, but only users on the enterprise plan may see its audit log: -->
라우트에서 `Plan`을 사용하려면 `Name`을 해당 라우트에서 요구하는 요금제로 설정하세요. 예를 들면 `billing.Plan{Name: "team"}`입니다. `Plan`은 로그인한 사용자를 읽으므로 `auth.Authenticate` 뒤에 나열하세요. 이 예제에서는 team 요금제 사용자가 팀 구성원을 볼 수 있지만, 감사 로그는 enterprise 요금제 사용자만 볼 수 있습니다:

```go
import "go.laravel.com/auth"

team := route.Middleware(auth.Authenticate{})

team.Get("/team/members", members.Index).Middleware(billing.Plan{Name: "team"})
team.Get("/team/audit-log", auditlog.Index).Middleware(billing.Plan{Name: "enterprise"})
```

<a name="laravels-default-middleware"></a>
<!-- ## Laravel's default middleware -->
## Laravel's default middleware

<!-- A new Laravel application comes with several middleware already registered. Some run on every request, such as the ones that trim whitespace from form input and answer cross-origin requests to your API. Others run only for routes in the `web` group, where they start the session, encrypt your cookies, and protect your forms from cross-site request forgery. You don't need to set any of them up yourself, but it helps to know what each one does. They run in the order listed, and each is a type in the `middleware` package: -->
새 Laravel 애플리케이션에는 여러 미들웨어가 등록되어 있습니다. 폼 입력의 앞뒤 공백을 제거하거나 API에 대한 교차 출처 요청에 응답하는 미들웨어는 모든 요청에서 실행됩니다. 다른 미들웨어는 `web` 그룹의 라우트에서만 실행하며 세션을 시작하고 쿠키를 암호화하며 사이트 간 요청 위조로부터 폼을 보호합니다. 직접 설정할 필요는 없지만 각각의 역할을 알아 두면 유용합니다. 아래 순서대로 실행되며 모두 `middleware` 패키지의 타입입니다.

<!--
| Middleware | Where | What it does |
| --- | --- | --- |
| Trusted proxies | Before all others | Removes `X-Forwarded-*` headers unless the request came through a [trusted proxy](#trusting-proxies). |
| `SecurityHeaders` | Global | Adds [security headers](#security-headers) to every response. |
| `TrustHosts` | Global | Rejects requests for [hosts your application doesn't serve](#trusting-hosts). |
| `HandleCORS` | Global | Answers [cross-origin requests](routing.md#cors) to your API. |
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
| `SpoofMethods` | 전역 | [HTML forms](routing.md#form-method-spoofing)이 `PUT`, `PATCH` 및 `DELETE` 요청을 보낼 수 있게 합니다. |
| `TrimStrings` | 전역 | 비밀번호를 제외한 문자열 입력의 앞뒤 공백을 제거합니다. |
| `ConvertEmptyStrings` | 전역 | 빈 문자열 입력을 `nil`로 변환하여 빈 필드가 누락된 것으로 처리되게 합니다. |
| `EncryptCookies` | `web` | 설정한 [cookies](cookies.md)을 암호화하고, 다시 돌아오면 복호화합니다. |
| `StartSession` | `web` | 요청 전에 [session](session.md)을 로드하고 요청 후에 저장합니다. |
| `ValidateCSRFToken` | `web` | [CSRF protection](csrf.md)에서 설명하는 대로, 상태를 변경하는 크로스 사이트 요청을 거부합니다. |

<!-- New applications also append two middleware to the `web` group in `bootstrap/app.go`. [`auth.Session`](authentication.md#the-session-middleware) finds the signed-in user, and [`inertia.Middleware`](inertia.md#the-inertia-middleware) renders your Inertia pages. -->
새 애플리케이션은 `bootstrap/app.go`의 `web` 그룹에도 두 개의 미들웨어를 추가합니다. [`auth.Session`](authentication.md#the-session-middleware)은 로그인한 사용자를 찾고, [`inertia.Middleware`](inertia.md#the-inertia-middleware)는 Inertia 페이지를 렌더링합니다.

<a name="customizing-the-defaults"></a>
<!-- ### Customizing the defaults -->
### Customizing the defaults

<!-- Sometimes a default middleware needs a different setting, or isn't needed at all. For example, you may want CSRF protection everywhere except your webhooks, keep a user's bio from being trimmed, or keep empty strings as strings. `m.Replace` swaps in a middleware with other settings, in the original's place, and `m.Remove` takes one out. Both look through the global middleware and the `web` and `api` groups, so you don't need to name the group. If the middleware appears in more than one of them, it's replaced or removed in each: -->
기본 미들웨어에 다른 설정이 필요하거나 전혀 필요하지 않을 때가 있습니다. 예를 들어 웹훅을 제외한 모든 곳에 CSRF 보호를 적용하거나 사용자 소개의 공백을 유지하거나 빈 문자열을 그대로 유지할 수 있습니다. `m.Replace`는 원래 위치에 다른 설정의 미들웨어를 넣고 `m.Remove`는 제거합니다. 둘 다 전역 미들웨어와 `web`, `api` 그룹을 모두 검색하므로 그룹 이름을 지정할 필요가 없습니다. 여러 곳에 있는 미들웨어는 각 위치에서 교체하거나 제거합니다.

```go
import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.ValidateCSRFToken{Except: []string{"webhooks/*"}})
	m.Replace(middleware.TrimStrings{Except: []string{"profile.bio"}})

	m.Remove(middleware.ConvertEmptyStrings{})
},
```

<!-- `TrimStrings` and `ConvertEmptyStrings` take the fields to leave alone in `Except`. Name a nested field with dots, so `profile.bio` is the `bio` field inside `profile`. -->
`TrimStrings`와 `ConvertEmptyStrings`는 변경하지 않을 필드를 `Except`로 받습니다. 중첩 필드는 점으로 구분하므로 `profile.bio`는 `profile` 안의 `bio` 필드입니다.

<!-- Your `Middleware` function runs after every [package](packages.md#middleware) adds its middleware, so you may use `m.Replace` and `m.Remove` on a package's middleware too. -->
`Middleware` 함수는 모든 [package](packages.md#middleware)가 미들웨어를 추가한 뒤 실행되므로 패키지 미들웨어에도 `m.Replace`와 `m.Remove`를 사용할 수 있습니다.

<a name="trusting-proxies"></a>
<!-- ### Trusting proxies -->
### Trusting proxies

<!-- When your application runs behind a load balancer that terminates TLS, the load balancer describes the original request in `X-Forwarded-*` headers: the visitor's IP address, and whether they used HTTPS. Any client can send those headers, so Laravel ignores them unless the request came through a proxy you trust. Without a trusted proxy, `r.IP()` returns your load balancer's address, and the URLs your application generates start with `http://`. -->
TLS를 종료하는 로드 밸런서 뒤에서 애플리케이션을 실행하면 로드 밸런서는 방문자의 IP 주소와 HTTPS 사용 여부 같은 원래 요청 정보를 `X-Forwarded-*` 헤더에 담습니다. 어떤 클라이언트든 이 헤더를 보낼 수 있으므로 Laravel은 신뢰하는 프록시를 거친 요청이 아니면 무시합니다. 신뢰하는 프록시가 없으면 `r.IP()`는 로드 밸런서 주소를 반환하고 생성하는 URL은 `http://`로 시작합니다.

<!-- List your load balancer's IP addresses or networks in the `Middleware` option of `bootstrap/app.go`: -->
`bootstrap/app.go`의 `Middleware` 옵션에 로드 밸런서의 IP 주소나 네트워크를 나열합니다.

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.TrustedProxies = []string{"10.0.0.0/8"}
},
```

<!-- If you don't know your load balancer's address (for example, behind a cloud load balancer whose address changes), you may trust whichever proxy calls your application with `"*"`. The visitor's IP address is then the last one in `X-Forwarded-For` that isn't that proxy's own. Laravel ignores the addresses before it, since the visitor may have sent them. -->
로드 밸런서의 주소를 모르는 경우(예를 들어, 주소가 변경되는 클라우드 로드 밸런서 뒤에 있는 경우), `"*"`를 사용하여 애플리케이션을 호출하는 모든 프록시를 신뢰할 수 있습니다. 이때 방문자의 IP 주소는 `X-Forwarded-For`에서 해당 프록시 자체의 주소가 아닌 마지막 주소가 됩니다. Laravel은 그 앞에 있는 주소들은 방문자가 보냈을 수 있으므로 무시합니다.

<!-- On [Laravel Cloud](https://laravel.com/cloud), you don't need to configure anything. Unless you list proxies yourself, Laravel trusts the proxy that calls your application there, as `"*"` does. -->
[Laravel Cloud](https://laravel.com/cloud)에서는 아무것도 구성할 필요가 없습니다. 프록시를 직접 나열하지 않는 한, Laravel은 `"*"`와 마찬가지로 해당 환경에서 애플리케이션을 호출하는 프록시를 신뢰합니다.

<!-- By default, Laravel believes every `X-Forwarded-*` header that a trusted proxy sends, including `X-Forwarded-Host`, which replaces the request's host. Some proxies set `X-Forwarded-For` themselves but pass `X-Forwarded-Host` along exactly as the visitor sent it, so a visitor could choose the host in the URLs your application generates. If your proxy does this, list the headers it sets in `m.TrustedHeaders`: -->
기본적으로 Laravel은 신뢰할 수 있는 프록시가 보내는 모든 `X-Forwarded-*` 헤더를 신뢰하며, 여기에는 요청의 호스트를 대체하는 `X-Forwarded-Host`도 포함됩니다. 일부 프록시는 `X-Forwarded-For`를 직접 설정하지만 `X-Forwarded-Host`는 방문자가 보낸 그대로 전달하므로, 방문자가 애플리케이션이 생성하는 URL의 호스트를 선택할 수 있습니다. 프록시가 이처럼 동작한다면 프록시가 설정하는 헤더를 `m.TrustedHeaders`에 나열하세요:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.TrustedProxies = []string{"10.0.0.0/8"}
	m.TrustedHeaders = []string{"X-Forwarded-For", "X-Forwarded-Proto"}
},
```

<!-- Laravel removes the forwarded headers you leave out from every request. In this example, `r.IP()` still returns the visitor's address, while `r.Host` stays the host your proxy sent in the `Host` header. -->
Laravel은 나열하지 않은 전달 헤더를 모든 요청에서 제거합니다. 이 예제에서 `r.IP()`는 여전히 방문자의 주소를 반환하고, `r.Host`는 프록시가 `Host` 헤더로 보낸 호스트를 유지합니다.

<!--
> [!WARNING]
> If requests pass through more than one proxy, such as a CDN in front of your load balancer, `"*"` reports the CDN's address. List the networks of every proxy instead, so Laravel skips them all and finds the visitor.
-->
> [!WARNING]
> 로드 밸런서 앞에 CDN이 있는 경우처럼 요청이 둘 이상의 프록시를 거치면, `"*"`는 CDN의 주소를 반환합니다. 대신 모든 프록시의 네트워크를 나열하면 Laravel이 해당 프록시를 모두 건너뛰고 방문자를 찾습니다.

<a name="trusting-hosts"></a>
<!-- ### Trusting hosts -->
### Trusting hosts

<!-- Laravel builds absolute URLs (like password reset links) from the request's host, so a forged `Host` header could point those links at another site. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, and other hosts get a `400 Bad Request`. In the `local` and `testing` environments, Laravel doesn't check hosts, so you may develop on any address. -->
Laravel은 요청의 호스트를 기반으로 절대 URL(예: 비밀번호 재설정 링크)을 생성하므로, 위조된 `Host` 헤더로 인해 해당 링크가 다른 사이트를 가리킬 수 있습니다. 프로덕션에서 Laravel은 `APP_URL`에 지정된 호스트와 그 하위 도메인에 대한 요청에만 응답하며, 다른 호스트에는 `400 Bad Request`를 반환합니다. `local` 및 `testing` 환경에서는 Laravel이 호스트를 확인하지 않으므로 어떤 주소에서든 개발할 수 있습니다.

<!-- If your application also serves other hosts, replace `TrustHosts` with one that lists them. The list replaces the default, so include your `APP_URL`'s host too. `*.example.com` means every subdomain of `example.com`, but not `example.com` itself: -->
애플리케이션이 다른 호스트에서도 서비스를 제공한다면, `TrustHosts`를 해당 호스트가 나열된 것으로 교체하세요. 이 목록은 기본값을 대체하므로 `APP_URL`의 호스트도 포함하세요. `*.example.com`는 `example.com`의 모든 하위 도메인을 의미하지만, `example.com` 자체는 포함하지 않습니다:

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
Laravel은 클릭재킹과 콘텐츠 스니핑으로부터 방문자를 보호하기 위해 오류 페이지와 `public` 디렉터리 파일을 포함한 모든 응답에 두 보안 헤더를 추가합니다.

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

<!-- Sometimes one page needs to appear on other sites, like a widget that your customers embed. `SecurityHeaders` is global middleware, so a route can't skip it with `Without`. Instead, move `SecurityHeaders` into the `web` group in `bootstrap/app.go`, and into the `api` group too if you'd like your API's responses to keep the headers: -->
고객이 삽입하는 위젯처럼 페이지가 다른 사이트에 표시되어야 할 때가 있습니다. `SecurityHeaders`는 전역 미들웨어이므로 라우트에서 `Without`로 건너뛸 수 없습니다. 대신 `SecurityHeaders`를 `bootstrap/app.go`의 `web` 그룹으로 옮기고, API 응답에도 헤더를 유지하려면 `api` 그룹으로도 옮기세요:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Remove(middleware.SecurityHeaders{})

	m.Web.Prepend(middleware.SecurityHeaders{})
	m.API.Prepend(middleware.SecurityHeaders{})
},
```

<!-- Then exclude `SecurityHeaders` from the widget's route in `routes/web.go`: -->
그런 다음 `routes/web.go`의 위젯 라우트에서 `SecurityHeaders`를 제외합니다.

```go
route.Get("/widget", widget.Show).Without(middleware.SecurityHeaders{})
```

<!-- Keep in mind that once `SecurityHeaders` runs in the `web` and `api` groups, the files in `public` and the `404` pages for paths that match no route no longer carry these headers. -->
`SecurityHeaders`를 `web`과 `api` 그룹에서 실행하면 `public`의 파일과 일치하는 라우트가 없는 경로의 `404` 페이지에는 더 이상 이 헤더가 포함되지 않습니다.

<a name="rate-limiting"></a>
<!-- ## Rate limiting -->
## Rate limiting

<!-- Some routes are easy to abuse, such as a contact form that sends you an email or an API endpoint that does expensive work. To protect them, you may limit how many requests each client can make by adding a `Throttle` middleware to the route. Once a client goes over the limit, Laravel responds with a `429 Too Many Requests` until enough time has passed. For example, this route accepts up to 60 messages a minute from each client: -->
이메일을 보내는 문의 양식이나 처리 비용이 큰 작업을 수행하는 API 엔드포인트처럼 악용하기 쉬운 라우트가 있습니다. 이러한 라우트를 보호하려면 라우트에 `Throttle` 미들웨어를 추가하여 각 클라이언트가 보낼 수 있는 요청 수를 제한할 수 있습니다. 클라이언트가 제한을 초과하면 Laravel은 충분한 시간이 지날 때까지 `429 Too Many Requests`로 응답합니다. 예를 들어, 이 라우트는 각 클라이언트로부터 분당 최대 60개의 메시지를 받습니다:

```go
import "go.laravel.com/middleware"

route.Post("/messages", messages.Store).Middleware(middleware.ThrottlePerMinute(60))
```

<!-- To learn more, including how to limit each user separately and how to set several limits on one route, check out the [rate limiting documentation](rate-limiting.md). -->
사용자별 제한과 하나의 라우트에 여러 제한을 설정하는 방법 등은 [rate limiting documentation](rate-limiting.md)을 참고하세요.

<a name="cache-headers"></a>
<!-- ## Cache headers -->
## Cache headers

<!-- Some responses look the same to every visitor, such as the list of plans your pricing page shows. To let browsers and CDNs cache a route's responses, add `CacheHeaders` to the route or a group. `CacheHeaders` sets the `Cache-Control` header on successful responses to `GET` and `HEAD` requests, so error pages are never cached. For example, this route in `routes/api.go` lets any cache keep the plans for an hour: -->
요금제 페이지의 요금제 목록처럼 모든 방문자에게 같은 응답도 있습니다. 브라우저와 CDN이 라우트 응답을 캐시하도록 하려면 라우트나 그룹에 `CacheHeaders`를 추가합니다. `CacheHeaders`는 `GET`과 `HEAD` 요청의 성공 응답에 `Cache-Control` 헤더를 설정하므로 오류 페이지는 캐시하지 않습니다. 다음 `routes/api.go` 라우트는 모든 캐시가 요금제를 한 시간 동안 보관하도록 허용합니다.

```go
import (
	"time"

	"go.laravel.com/middleware"
)

route.Get("/plans", plans.Index).Middleware(middleware.CacheHeaders{
	Public: true,
	MaxAge: time.Hour,
	ETag:   true,
})
```

<!-- `Public` lets shared caches like a CDN store the response, and `Private` lets only the visitor's browser store it. `MaxAge` is how long the response stays fresh. The other fields (`NoStore`, `SharedMaxAge`, and others) set the rest of the `Cache-Control` directives. -->
`Public`는 CDN 같은 공유 캐시가 응답을 저장할 수 있게 하고, `Private`는 방문자의 브라우저만 응답을 저장할 수 있게 합니다. `MaxAge`는 응답이 최신 상태로 유지되는 시간입니다. 다른 필드(`NoStore`, `SharedMaxAge` 등)는 나머지 `Cache-Control` 지시문을 설정합니다.

<!-- With `ETag`, a browser that already has the current version of a response gets an empty `304 Not Modified` instead of the body. Your handler still runs, so an ETag saves bandwidth, but not the work of building the response. -->
`ETag`를 사용하면 현재 버전의 응답을 이미 가지고 있는 브라우저는 본문 대신 빈 `304 Not Modified`를 받습니다. 핸들러는 여전히 실행되므로 ETag는 대역폭을 절약하지만 응답을 생성하는 작업까지 줄여 주지는 않습니다.

<!--
> [!WARNING]
> The `web` group sets cookies (like the session cookie) on its responses, and shared caches shouldn't keep a response that sets cookies. Use `Public` only on routes outside the `web` group, such as your API's, and never on a response that shows anything about the signed-in user.
-->
> [!WARNING]
> `web` 그룹은 응답에 쿠키(예: 세션 쿠키)를 설정하며, 공유 캐시는 쿠키를 설정하는 응답을 보관해서는 안 됩니다. `Public`는 API 라우트처럼 `web` 그룹 외부에 있는 라우트에서만 사용하고, 로그인한 사용자에 관한 정보를 조금이라도 표시하는 응답에는 절대 사용하지 마세요.

<a name="standard-middleware"></a>
<!-- ## Standard middleware -->
## Standard middleware

<!-- Much of Go's middleware is written for `net/http`, as a function that takes an `http.Handler` and returns another one. To use one of these functions as a Laravel middleware, wrap it with `web.WrapMiddleware`. You may then use the wrapped middleware anywhere this page uses a middleware. For example, this uses the `unrolled/secure` package to add `Referrer-Policy` and `Permissions-Policy` headers to every response: -->
Go의 많은 미들웨어는 `http.Handler`를 받아 다른 핸들러를 반환하는 `net/http`용 함수로 작성됩니다. Laravel 미들웨어로 사용하려면 `web.WrapMiddleware`로 감쌉니다. 감싼 미들웨어는 이 페이지에서 미들웨어를 사용하는 모든 곳에 사용할 수 있습니다. 다음 예제는 `unrolled/secure` 패키지로 모든 응답에 `Referrer-Policy`와 `Permissions-Policy` 헤더를 추가합니다.

```go
import (
	"github.com/unrolled/secure"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/web"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	headers := secure.New(secure.Options{
		ReferrerPolicy:    "strict-origin-when-cross-origin",
		PermissionsPolicy: "camera=(), microphone=(), geolocation=()",
	})

	m.Global.Append(web.WrapMiddleware(headers.Handler))
},
```

<!-- Laravel tells wrapped middleware apart by the function you wrapped. To [exclude](#excluding-middleware) or [remove](#customizing-the-defaults) a wrapped middleware, wrap the same function again: `Without(web.WrapMiddleware(headers.Handler))`. -->
Laravel은 래핑한 함수를 기준으로 래핑된 미들웨어를 구분합니다. 래핑된 미들웨어를 [exclude](#excluding-middleware) 또는 [remove](#customizing-the-defaults)하려면 같은 함수를 다시 래핑하세요: `Without(web.WrapMiddleware(headers.Handler))`.

<!--
> [!NOTE]
> A wrapped middleware can change the body of a response that your handler builds in memory, and it can change the headers of a file or streamed response.
-->
> [!NOTE]
> 래핑된 미들웨어는 핸들러가 메모리에서 생성하는 응답의 본문을 변경할 수 있으며, 파일 응답이나 스트리밍 응답의 헤더도 변경할 수 있습니다.

<!-- If you'd like to serve a standard `http.Handler` from a route instead, check out the handlers guide's section on [standard handlers](handlers.md#standard-handlers). -->
대신 라우트에서 표준 `http.Handler`를 제공하려면 핸들러 가이드의 [standard handlers](handlers.md#standard-handlers)를 참고하세요.
