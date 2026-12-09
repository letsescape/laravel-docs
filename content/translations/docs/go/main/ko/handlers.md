<!-- # Handlers -->
# Handlers

<!--
- [Introduction](#introduction)
- [Writing handlers](#writing-handlers)
    - [Basic handlers](#basic-handlers)
    - [Handlers and routes](#handlers-and-routes)
    - [Returning errors](#returning-errors)
- [Handlers with dependencies](#handlers-with-dependencies)
- [Standard handlers](#standard-handlers)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Writing handlers](#writing-handlers)
    - [Basic handlers](#basic-handlers)
    - [Handlers and routes](#handlers-and-routes)
    - [Returning errors](#returning-errors)
- [Handlers with dependencies](#handlers-with-dependencies)
- [Standard handlers](#standard-handlers)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Instead of writing all of your request handling as function literals in your route files, you may organize it in handlers. A handler is a function that takes a request and returns a response, and related handlers live together in a package. For example, a `posts` package might hold the handlers that list, show, and update blog posts. Your application keeps these packages in the `handlers` directory. -->
라우트 파일에서 모든 요청 처리 로직을 함수 리터럴로 작성하는 대신, 핸들러로 구성할 수 있습니다. 핸들러는 요청을 받아 응답을 반환하는 함수이며, 서로 관련된 핸들러는 하나의 패키지에 모아 둡니다. 예를 들어, `posts` 패키지에는 블로그 게시물의 목록 조회, 개별 조회, 수정을 처리하는 핸들러를 둘 수 있습니다. 애플리케이션은 이러한 패키지를 `handlers` 디렉터리에 보관합니다.

<a name="writing-handlers"></a>
<!-- ## Writing handlers -->
## Writing handlers

<a name="basic-handlers"></a>
<!-- ### Basic handlers -->
### Basic handlers

<!-- A handler reads what it needs from the [request](requests.md) and returns a [response](responses.md). For example, here's a `posts` package in `handlers/posts/posts.go`. Its `Index` handler lists every post, `Show` displays a single post, and `Update` changes a post's title from a submitted form: -->
핸들러는 [request](requests.md)에서 필요한 정보를 읽고 [response](responses.md)을 반환합니다. 예를 들어, 다음은 `handlers/posts/posts.go`에 있는 `posts` 패키지입니다. 이 패키지의 `Index` 핸들러는 모든 게시물의 목록을 보여 주고, `Show`는 단일 게시물을 표시하며, `Update`는 제출된 폼을 통해 게시물의 제목을 변경합니다:

```go
// handlers/posts/posts.go
package posts

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type UpdatePost struct {
	Title string `json:"title"`
}

func (UpdatePost) Rules() validation.Rules {
	return validation.Rules{
		"title": {rule.Required, rule.Max(255)},
	}
}

func Index(r *web.Request) *web.Response {
	posts, err := model.Query[models.Post]().Latest("created_at").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(posts)
}

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}

func Update(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	var form UpdatePost
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &post, db.Values{"title": form.Title}); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", "post", post.ID)
}
```

<!-- Each handler reads only what it needs from the request: -->
각 핸들러는 요청에서 필요한 정보만 읽습니다:

<!--
- `Show` finds the [post that the route's path names](routing.md#models-in-route-parameters), such as post 42 for `/posts/42`. If no post has that ID, `model.FromRoute` returns an error, and `web.Fail` responds with a `404` page.
- `Update` [validates](validation.md) the form's input into an `UpdatePost`. If the title is missing or too long, `web.Fail` sends the user back to the form with the errors. Otherwise, `Update` saves the new title and redirects to the post's page.
-->
- `Show`는 [post that the route's path names](routing.md#models-in-route-parameters)을 찾습니다. 예를 들어 `/posts/42`의 경우 게시물 42를 찾습니다. 해당 ID를 가진 게시물이 없으면 `model.FromRoute`가 오류를 반환하고, `web.Fail`는 `404` 페이지로 응답합니다.
- `Update`는 폼 입력을 `UpdatePost`에 담아 [validates](validation.md)합니다. 제목이 없거나 너무 길면 `web.Fail`이 오류와 함께 사용자를 폼으로 돌려보냅니다. 그렇지 않으면 `Update`가 새 제목을 저장하고 게시물 페이지로 리디렉션합니다.

<!-- Every handler has the same signature, `func(r *web.Request) *web.Response`. The request embeds Go's `*http.Request`, so `r.Header`, `r.URL`, and `r.PathValue` are the standard ones you already know. The request is also a [context](context.md), so pass `r` to anything that waits, such as a database query. Then the query stops [when the request ends](context.md#when-a-request-ends), such as when the visitor closes the page. -->
모든 핸들러는 `func(r *web.Request) *web.Response`라는 동일한 시그니처를 가집니다. 요청은 Go의 `*http.Request`를 임베딩하므로, `r.Header`, `r.URL`, `r.PathValue`는 이미 익숙한 표준 요소입니다. 요청은 [context](context.md)이기도 하므로 데이터베이스 쿼리처럼 대기가 발생하는 작업에 `r`을 전달하세요. 그러면 방문자가 페이지를 닫는 경우처럼 [when the request ends](context.md#when-a-request-ends) 쿼리가 중단됩니다.

<a name="handlers-and-routes"></a>
<!-- ### Handlers and routes -->
### Handlers and routes

<!-- Once you've written a handler, point a route at it in a route file, such as `routes/web.go`. Import the handler's package and pass its functions to the router: -->
핸들러를 작성한 후에는 `routes/web.go`와 같은 라우트 파일에서 라우트가 해당 핸들러를 가리키도록 설정하세요. 핸들러의 패키지를 임포트하고 해당 함수들을 라우터에 전달하세요:

```go
// routes/web.go
package routes

import (
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/routing"

	"app/handlers/posts"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/posts", posts.Index).Name("posts.index")
	route.Get("/posts/{post}", posts.Show).Name("posts.show")
	route.Put("/posts/{post}", posts.Update).Name("posts.update")
}
```

<!-- Name each package in the plural for what it handles, and each function for its action, so your routes read `posts.Show` and `orders.Store`. To learn how to link to these routes by their names, check out the routing guide's section on [named routes](routing.md#named-routes). -->
각 패키지에는 처리 대상의 복수형으로 이름을 붙이고, 각 함수에는 수행하는 동작으로 이름을 붙이세요. 그러면 라우트가 `posts.Show`와 `orders.Store`처럼 읽힙니다. 이름을 사용하여 이러한 라우트로 연결하는 방법을 알아보려면 라우팅 가이드의 [named routes](routing.md#named-routes) 섹션을 확인하세요.

<!-- Some handlers should only run for certain users, such as a handler that updates posts, which only signed-in users should reach. To check the request before the handler runs, attach a [middleware](middleware.md#assigning-middleware-to-routes) to the handler's route. For example, `auth.Authenticate` redirects guests to your login page: -->
일부 핸들러는 특정 사용자에게만 실행되어야 합니다. 예를 들어 게시물을 수정하는 핸들러에는 로그인한 사용자만 접근할 수 있어야 합니다. 핸들러가 실행되기 전에 요청을 확인하려면 핸들러의 라우트에 [middleware](middleware.md#assigning-middleware-to-routes)를 연결하세요. 예를 들어 `auth.Authenticate`는 게스트를 로그인 페이지로 리디렉션합니다:

```go
import "github.com/laravel/go-framework/auth"

route.Put("/posts/{post}", posts.Update).Middleware(auth.Authenticate{})
```

<!-- Many packages hold the same set of handlers: `Index`, `Create`, `Store`, `Show`, `Edit`, `Update`, and `Destroy`, which list, create, show, change, and delete a model. Rather than register a route for each of them, you may register them all at once with `route.Resource`. To learn more, check out the routing guide's section on [resource routes](routing.md#resource-routes). -->
많은 패키지에는 동일한 핸들러 집합인 `Index`, `Create`, `Store`, `Show`, `Edit`, `Update`, `Destroy`가 있으며, 이 핸들러들은 모델의 목록 조회, 생성, 조회, 수정, 삭제를 수행합니다. 각각의 라우트를 등록하는 대신 `route.Resource`로 한 번에 모두 등록할 수 있습니다. 자세한 내용은 라우팅 가이드의 [resource routes](routing.md#resource-routes) 섹션을 참고하세요.

<a name="returning-errors"></a>
<!-- ### Returning errors -->
### Returning errors

<!-- When something goes wrong, pass the error to `web.Fail` and return the response it makes. Laravel turns the error into an error page or JSON, logs the error when it's a server error, and shows the details only in [debug mode](errors.md#debug-mode). An error that Laravel doesn't recognize becomes a `500`. -->
문제가 발생하면 오류를 `web.Fail`에 전달하고 생성된 응답을 반환하세요. Laravel은 오류를 오류 페이지나 JSON으로 변환하고, 서버 오류인 경우 오류를 기록하며, [debug mode](errors.md#debug-mode)에서만 세부 정보를 표시합니다. Laravel이 인식하지 못하는 오류는 `500`가 됩니다.

<!-- Sometimes a handler needs to answer with a status of its own, such as a `404` for a post that hasn't been published yet. Return `web.Abort` with the status code, or `web.Abortf` to add a message for the visitor: -->
아직 게시되지 않은 게시물에 대해 `404`로 응답하는 경우처럼, 핸들러가 직접 정한 상태로 응답해야 할 때가 있습니다. 상태 코드를 지정하여 `web.Abort`를 반환하거나, 방문자에게 표시할 메시지를 추가하려면 `web.Abortf`를 반환하세요:

```go
import (
	"net/http"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	if post.PublishedAt == nil {
		return web.Abort(http.StatusNotFound)
	}

	return web.JSON(post)
}
```

<!-- Your own error types may choose their status too, so you don't repeat the same check in every handler. To learn how, check out the error handling guide's section on [errors with their own status](errors.md#errors-with-their-own-status). -->
직접 정의한 오류 타입도 자체적으로 상태를 정할 수 있으므로 모든 핸들러에서 같은 검사를 반복할 필요가 없습니다. 방법은 오류 처리 가이드의 [errors with their own status](errors.md#errors-with-their-own-status) 섹션을 참고하세요.

<a name="handlers-with-dependencies"></a>
<!-- ## Handlers with dependencies -->
## Handlers with dependencies

<!-- Many handlers need something that lives longer than a request, such as a payment provider's client or a search index. These are your application's [services](structure.md#the-services-directory). Laravel builds them from [your settings](configuration.md#your-own-settings) when your application starts, and a handler reaches them with `services.From(r)`. For example, this handler lists the user's invoices from your billing service: -->
많은 핸들러에는 결제 제공업체의 클라이언트나 검색 인덱스처럼 요청보다 오래 유지되는 것이 필요합니다. 이것들이 애플리케이션의 [services](structure.md#the-services-directory)입니다. Laravel은 애플리케이션이 시작될 때 [your settings](configuration.md#your-own-settings)에서 이를 생성하며, 핸들러는 `services.From(r)`로 이에 접근합니다. 예를 들어 다음 핸들러는 청구 서비스에서 사용자의 청구서 목록을 조회합니다:

```go
// handlers/invoices/invoices.go
package invoices

import (
	"github.com/laravel/go-framework/web"

	"app/services"
)

func Index(r *web.Request) *web.Response {
	invoices, err := services.From(r).Billing.Invoices(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(invoices)
}
```

<!-- Middleware call `services.From(r)` too, on the request they receive. Functions below your handlers take a `ctx context.Context` and call `services.From(ctx)`, so they work from a job or a command too. -->
미들웨어도 전달받은 요청에 대해 `services.From(r)`를 호출합니다. 핸들러 하위에서 호출되는 함수들은 `ctx context.Context`를 받아 `services.From(ctx)`를 호출하므로 작업이나 명령에서도 사용할 수 있습니다.

<!-- In a test, you may replace one service, such as the billing client, with a fake. Each application your tests build has its own services, so you have nothing to swap back afterward. To learn how, check out the testing guide's section on [replacing dependencies](testing.md#replacing-dependencies). -->
테스트에서는 청구 클라이언트 같은 서비스 하나를 가짜 구현으로 대체할 수 있습니다. 테스트에서 생성하는 각 애플리케이션은 자체 서비스를 가지므로 나중에 원래대로 되돌릴 것이 없습니다. 방법은 테스트 가이드의 [replacing dependencies](testing.md#replacing-dependencies) 섹션을 참고하세요.

<!-- A package's services come from the package instead, such as `inspire.From(r)`. To learn more, check out the packages guide's section on [services](packages.md#services). -->
패키지의 서비스는 `inspire.From(r)`처럼 해당 패키지에서 가져옵니다. 자세한 내용은 패키지 가이드의 [services](packages.md#services) 섹션을 확인하세요.

<!-- A value that belongs to a single request, such as the signed-in user, isn't a service. The request's context carries the user, which [`auth.User`](authentication.md#retrieving-the-logged-in-user) returns. Middleware may also add values of your own, such as the team that a subdomain names. To learn how, check out the context guide's section on [adding values of your own](context.md#adding-values-of-your-own). -->
로그인한 사용자처럼 단일 요청에 속하는 값은 서비스가 아닙니다. 요청의 컨텍스트에는 사용자가 담겨 있으며, [`auth.User`](authentication.md#retrieving-the-logged-in-user)가 이 사용자를 반환합니다. 미들웨어에서 하위 도메인이 가리키는 팀처럼 직접 정의한 값을 추가할 수도 있습니다. 방법은 컨텍스트 가이드의 [adding values of your own](context.md#adding-values-of-your-own) 섹션을 확인하세요.

<a name="standard-handlers"></a>
<!-- ## Standard handlers -->
## Standard handlers

<!-- Much of Go's ecosystem is written for `net/http`, and many libraries give you an `http.Handler`, such as a Prometheus metrics endpoint or a reverse proxy. To serve one from your application, mount it with `route.Handle`. The handler then answers every method on its path: -->
Go 생태계의 상당 부분은 `net/http`를 기반으로 작성되며, 많은 라이브러리가 Prometheus 메트릭 엔드포인트나 리버스 프록시 같은 `http.Handler`를 제공합니다. 애플리케이션에서 이를 제공하려면 `route.Handle`로 마운트하세요. 그러면 핸들러가 해당 경로의 모든 메서드에 응답합니다:

```go
import (
	"github.com/prometheus/client_golang/prometheus/promhttp"

	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/routing"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Handle("/metrics", promhttp.Handler())
}
```

<!-- The route still runs its middleware, so you may put a standard handler behind `auth.Authenticate`. Laravel leaves the request's body unread, so the standard handler can read the body itself. -->
라우트는 여전히 미들웨어를 실행하므로, `auth.Authenticate` 뒤에 표준 핸들러를 배치할 수 있습니다. Laravel은 요청 본문을 읽지 않은 상태로 두므로, 표준 핸들러가 본문을 직접 읽을 수 있습니다.

<!-- To mount a standard handler for one method, start the pattern with the method, as you would for an `http.ServeMux`. For example, a payment provider's library might give you a `webhook` handler for its `POST` requests: -->
특정 메서드에 대해 표준 핸들러를 마운트하려면 `http.ServeMux`에서처럼 패턴을 해당 메서드로 시작하세요. 예를 들어 결제 서비스 제공업체의 라이브러리는 `POST` 요청을 처리하는 `webhook` 핸들러를 제공할 수 있습니다:

```go
route.Handle("POST /webhooks/stripe", webhook)
```

<!-- Use `route.Handle` rather than `route.Post` for a standard handler, because a `route.Post` route reads a form's body before its handler runs. If you'd like to use standard middleware too, check out the middleware guide's section on [standard middleware](middleware.md#standard-middleware). -->
표준 핸들러에는 `route.Post` 대신 `route.Handle`를 사용하세요. `route.Post` 라우트는 핸들러가 실행되기 전에 폼 본문을 읽기 때문입니다. 표준 미들웨어도 사용하려면 미들웨어 가이드의 [standard middleware](middleware.md#standard-middleware) 섹션을 확인하세요.

<!-- Your application is itself an `http.Handler`. So you may serve the value that `laravel.New` returns with your own `http.Server`, or mount your application inside a larger program. -->
애플리케이션 자체가 `http.Handler`입니다. 따라서 `laravel.New`가 반환하는 값을 직접 구성한 `http.Server`로 서빙하거나, 더 큰 프로그램 안에 애플리케이션을 마운트할 수 있습니다.
