<!-- # Handlers -->
# Handlers

- [Introduction](#introduction)
- [Writing handlers](#writing-handlers)
    - [Basic handlers](#basic-handlers)
    - [Handlers and routes](#handlers-and-routes)
- [Reading the request](#reading-the-request)
- [Handlers with dependencies](#handlers-with-dependencies)
- [Standard handlers](#standard-handlers)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Instead of writing all of your request handling as function literals in your route files, you may organize it in handlers. A handler is a function that takes a request and returns a response, and related handlers live together in a package. For example, a `posts` package might hold the handlers that list, show, and create blog posts. Your application keeps these packages in the `handlers` directory. -->
라우트 파일의 함수 리터럴로 모든 요청 처리를 작성하는 대신 핸들러로 구성할 수 있습니다. 핸들러는 요청을 받아 응답을 반환하는 함수이며 관련 핸들러를 한 패키지에 모읍니다. 예를 들어 `posts` 패키지는 게시물을 나열하고 표시하고 생성하는 핸들러를 담을 수 있습니다. 이 패키지들은 `handlers` 디렉터리에 둡니다.

<a name="writing-handlers"></a>
<!-- ## Writing handlers -->
## Writing handlers

<a name="basic-handlers"></a>
<!-- ### Basic handlers -->
### Basic handlers

<!-- A handler reads what it needs from the [request](requests.md) and returns a [response](responses.md). For example, here's a `posts` package in `handlers/posts/posts.go`. Its `Index` handler lists every post, `Show` displays a single post, and `Store` creates a post from a submitted form: -->
핸들러는 [request](requests.md)에서 필요한 정보를 읽고 [response](responses.md)를 반환합니다. 다음은 `handlers/posts/posts.go`의 `posts` 패키지 예시입니다. `Index`는 모든 게시물을 나열하고, `Show`는 하나를 표시하며, `Store`는 제출된 폼으로 게시물을 생성합니다.

```go
package posts

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type NewPost struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

func (f *NewPost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Body, rule.Required),
	)
}

func Index(r *web.Request) *web.Response {
	posts, err := model.Query[models.Post]().Latest("created_at").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Index", inertia.Props{"posts": posts})
}

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{"post": post})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[NewPost]()
	if err != nil {
		return web.Fail(err)
	}

	post := models.Post{Title: form.Title, Body: form.Body}
	if err := model.Create(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", "post", &post)
}
```

<!-- Each handler reads only what it needs from the request: -->
각 핸들러는 요청에서 필요한 정보만 읽습니다.

<!--
- `Show` finds the [post that the route's path names](models.md#finding-a-model-from-a-route), such as post 42 for `/posts/42`. If no post has that ID, `model.FromRoute` returns an error, and `web.Fail` responds with a `404` page.
- `Store` [validates](validation.md) the form's input into a `NewPost`. If the input is invalid, `web.Fail` sends the user back to the form with the errors. Otherwise, `Store` creates the post and redirects to the new post's page.
-->
- `Show`는 `/posts/42`의 게시물 42처럼 [post that the route's path names](models.md#finding-a-model-from-a-route)를 찾습니다. 해당 ID의 게시물이 없으면 `model.FromRoute`가 오류를 반환하고 `web.Fail`이 `404` 페이지로 응답합니다.
- `Store`는 폼 입력을 `NewPost`로 [validates](validation.md)하여 유효성을 검증합니다. 입력이 잘못되면 `web.Fail`이 오류와 함께 폼으로 돌려보냅니다. 유효하면 `Store`가 게시물을 만들고 새 게시물 페이지로 리다이렉트합니다.

<!-- When a handler gets an error back, such as from a failed database query, it returns `web.Fail(err)`. Laravel [renders](errors.md) the error as a response, such as an error page, and reports it when it's a server error. If a handler needs to answer with a status of its own, such as a `403` for a user who may not see a post, it returns `web.Abort(http.StatusForbidden)`. To learn more, check out the error handling guide's section on [HTTP errors](errors.md#http-errors). -->
데이터베이스 쿼리 실패 등 오류를 받으면 핸들러는 `web.Fail(err)`를 반환합니다. Laravel은 오류를 오류 페이지 같은 응답으로 [renders](errors.md)하며 서버 오류이면 보고합니다. 게시물을 볼 수 없는 사용자에게 `403`을 보내는 것처럼 직접 상태를 지정하려면 `web.Abort(http.StatusForbidden)`을 반환합니다. 자세한 내용은 오류 처리 가이드의 [HTTP errors](errors.md#http-errors)를 참고하세요.

<a name="handlers-and-routes"></a>
<!-- ### Handlers and routes -->
### Handlers and routes

<!-- Once you've written a handler, point a route at it in a route file, such as `routes/web.go`. When a request matches the route's path, Laravel reads the request's body and calls the handler: -->
핸들러를 작성한 다음 `routes/web.go` 같은 라우트 파일에서 연결하세요. 요청이 라우트 경로와 일치하면 Laravel이 요청 본문을 읽고 핸들러를 호출합니다.

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/posts"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/posts", posts.Index).Name("posts.index")
	route.Get("/posts/{post}", posts.Show).Name("posts.show")
	route.Post("/posts", posts.Store).Name("posts.store")
}
```

<!-- A route's name lets the rest of your application link to it without repeating its path. For example, `urls.Route(r, "posts.show", "post", &post)` returns the post's URL, such as `http://example.com/posts/42`. To learn more, check out the routing guide's section on [named routes](routing.md#named-routes). -->
라우트 이름이 있으면 애플리케이션의 다른 부분에서 경로를 반복하지 않고 링크를 만들 수 있습니다. 예를 들어 `urls.Route(r, "posts.show", "post", &post)`는 `http://example.com/posts/42` 같은 게시물 URL을 반환합니다. 자세한 내용은 라우팅 가이드의 [named routes](routing.md#named-routes)를 참고하세요.

<!-- Some handlers should only run for certain users, such as a handler that creates posts, which only logged-in users should reach. To check the request before the handler runs, attach a [middleware](middleware.md#assigning-middleware-to-routes) to the handler's route. For example, `auth.Authenticate` redirects guests to your login page: -->
게시물 생성처럼 일부 핸들러는 로그인 사용자 등 특정 사용자만 실행해야 합니다. 실행 전에 요청을 검사하려면 라우트에 [middleware](middleware.md#assigning-middleware-to-routes)를 지정하세요. 예를 들어 `auth.Authenticate`는 비로그인 사용자를 로그인 페이지로 보냅니다.

```go
import "go.laravel.com/auth"

route.Post("/posts", posts.Store).Name("posts.store").Middleware(auth.Authenticate{})
```

<!-- Many packages hold the same set of handlers: `Index`, `Create`, `Store`, `Show`, `Edit`, `Update`, and `Destroy`, which list, create, show, change, and delete a model. Rather than register a route for each of them, you may register them all at once with `route.Resource`. To learn more, check out the routing guide's section on [resource routes](routing.md#resource-routes). -->
많은 패키지가 모델을 나열하고 생성하고 표시하고 변경하고 삭제하는 `Index`, `Create`, `Store`, `Show`, `Edit`, `Update`, `Destroy` 핸들러 집합을 가집니다. 각각 라우트를 등록하는 대신 `route.Resource`로 한 번에 등록할 수 있습니다. 자세한 내용은 [resource routes](routing.md#resource-routes)를 참고하세요.

<a name="reading-the-request"></a>
<!-- ## Reading the request -->
## Reading the request

<!-- Every handler has the same signature, `func(r *web.Request) *web.Response`, and reads what it needs from `r`. The request embeds Go's `*http.Request`, so `r.Header`, `r.URL`, and `r.PathValue` are the standard ones you already know. The request is also a [context](context.md), so pass `r` to anything that waits, such as a database query. Then the query stops [when the request ends](context.md#when-a-request-ends), such as when the visitor closes the page. -->
모든 핸들러의 시그니처는 `func(r *web.Request) *web.Response`이며 `r`에서 필요한 정보를 읽습니다. 요청은 Go의 `*http.Request`를 포함하므로 `r.Header`, `r.URL`, `r.PathValue`는 익숙한 표준 기능입니다. 요청은 [context](context.md)이기도 하므로 데이터베이스 쿼리처럼 대기하는 작업에 `r`을 전달하세요. 그러면 방문자가 페이지를 닫는 등 [when the request ends](context.md#when-a-request-ends)의 조건에서 쿼리가 중지됩니다.

<!-- These are the calls handlers make most often: -->
핸들러에서 자주 사용하는 호출은 다음과 같습니다.

| 호출 | 반환값 |
| --- | --- |
| `model.FromRoute[models.Post](r, "post")` | [route parameter](models.md#finding-a-model-from-a-route)가 지정하는 모델 또는 `404`로 응답하는 오류 |
| `r.User[models.User]()` | [logged-in user](authentication.md#retrieving-the-logged-in-user) 또는 비로그인 사용자라면 nil |
| `r.Validate[NewPost]()` | 구조체로 [validated](validation.md)한 요청 본문 입력 |
| `r.Query[PostFilters]()` | 구조체로 파싱한 [query string](requests.md#query-string-input) |
| `r.PathValue("post")` | 문자열 형식의 [route parameter](routing.md#route-parameters) |
| `r.Session()` | `web` 그룹 라우트의 요청 [session](session.md) |
| `services.From(r)` | 애플리케이션의 [services](#handlers-with-dependencies) |

<!-- Laravel reads the request's body before your handler runs, so a body that's malformed or too large fails before your code sees it. A handler may then read the user, the route's model, and the input in any order, and as often as it likes. For example, this handler, on a route behind `auth.Authenticate`, updates the logged-in user's profile from a validated form, then sends them back to the page they came from: -->
Laravel은 핸들러 실행 전에 요청 본문을 읽으므로 잘못된 형식이나 너무 큰 본문은 코드에 도달하기 전에 실패합니다. 이후 핸들러는 사용자, 라우트 모델, 입력을 원하는 순서로 원하는 만큼 읽을 수 있습니다. 예를 들어 `auth.Authenticate`가 적용된 다음 핸들러는 검증한 폼으로 로그인한 사용자의 프로필을 갱신하고 이전 페이지로 돌려보냅니다.

```go
package profile

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type EditProfile struct {
	Name string `json:"name"`
}

func (f *EditProfile) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
	)
}

func Update(r *web.Request) *web.Response {
	user := r.User[models.User]()

	form, err := r.Validate[EditProfile]()
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, user, db.Values{"name": form.Name}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- Because the request embeds `*http.Request`, you may also call its standard methods, such as `r.FormValue`. However, prefer `r.Validate` and the input methods above to `r.FormValue` and to decoding `r.Body` yourself. The standard methods return an empty value or an error your handler must turn into a response, so a user with invalid input never sees what went wrong. With `r.Validate`, a form gets its errors back after a redirect, and a JSON client gets them as JSON. -->
요청이 `*http.Request`를 포함하므로 `r.FormValue` 같은 표준 메서드도 호출할 수 있습니다. 그러나 `r.FormValue`나 `r.Body` 직접 디코딩보다 `r.Validate`와 위의 입력 메서드를 권장합니다. 표준 메서드는 빈 값이나 핸들러에서 응답으로 변환해야 하는 오류를 반환하므로 잘못된 입력을 보낸 사용자가 원인을 알 수 없습니다. `r.Validate`는 폼 리다이렉트 후 오류를 돌려주고 JSON 클라이언트에는 JSON으로 반환합니다.

<a name="handlers-with-dependencies"></a>
<!-- ## Handlers with dependencies -->
## Handlers with dependencies

<!-- Many handlers need something that lives longer than a request, such as a payment provider's client or a search index. These are your application's [services](services.md). Laravel builds them from [your settings](configuration.md#your-own-settings) when your application starts, and a handler reaches them with `services.From(r)`. For example, this handler lists the user's invoices from your billing service: -->
많은 핸들러는 결제 프로바이더 클라이언트나 검색 인덱스처럼 요청보다 오래 유지되는 요소를 필요로 합니다. 이는 애플리케이션의 [services](services.md)입니다. Laravel이 시작 시 [your settings](configuration.md#your-own-settings)에서 구성하며 핸들러는 `services.From(r)`로 접근합니다. 다음 예시는 결제 서비스에서 사용자의 청구서를 나열합니다.

```go
package invoices

import (
	"go.laravel.com/web"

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

<!-- Middleware call `services.From(r)` too, on the request they receive. Functions below your handlers take a `ctx context.Context` and call `services.From(ctx)`, so they work from a job or a command too. A package's services come from the package instead, such as `inspire.From(r)`. To learn more, check out the packages guide's section on [services](packages.md#services). -->
미들웨어도 받은 요청으로 `services.From(r)`를 호출합니다. 핸들러 하위 함수는 `ctx context.Context`를 받아 `services.From(ctx)`를 호출하므로 잡이나 명령어에서도 동작합니다. 패키지의 서비스는 `inspire.From(r)`처럼 해당 패키지에서 가져옵니다. 자세한 내용은 패키지 가이드의 [services](packages.md#services)를 참고하세요.

<!-- In a test, you may replace one service with a fake, such as a billing client that never charges a card. Each application your tests build has its own services, so you have nothing to swap back afterward. To learn how, check out the testing guide's section on [replacing dependencies](testing.md#replacing-dependencies). -->
테스트에서는 요금을 청구하지 않는 결제 클라이언트처럼 서비스를 fake로 바꿀 수 있습니다. 테스트가 구성하는 애플리케이션마다 서비스가 독립적이므로 이후 복구할 필요가 없습니다. 방법은 테스트 가이드의 [replacing dependencies](testing.md#replacing-dependencies)를 참고하세요.

<!-- A value that belongs to a single request, such as the logged-in user, isn't a service. The request's context carries it instead. If you'd like a middleware to add a value of your own, such as the team that a subdomain names, check out the context guide's section on [adding values of your own](context.md#adding-values-of-your-own). -->
로그인 사용자처럼 한 요청에 속하는 값은 서비스가 아닙니다. 요청 컨텍스트에 보관합니다. 서브도메인이 가리키는 팀처럼 미들웨어에서 자체 값을 추가하려면 [adding values of your own](context.md#adding-values-of-your-own)을 참고하세요.

<a name="standard-handlers"></a>
<!-- ## Standard handlers -->
## Standard handlers

<!-- Much of Go's ecosystem is written for `net/http`, and many libraries give you an `http.Handler`, such as a Prometheus metrics endpoint or a reverse proxy. To serve one from your application, mount it with `route.Handle`. The handler then answers every method on its path: -->
Go 생태계의 많은 부분은 `net/http`를 사용하며 Prometheus 메트릭 엔드포인트나 리버스 프록시처럼 `http.Handler`를 제공하는 라이브러리가 많습니다. 애플리케이션에서 제공하려면 `route.Handle`로 마운트하세요. 그러면 해당 경로의 모든 메서드에 응답합니다.

```go
import (
	"github.com/prometheus/client_golang/prometheus/promhttp"

	"go.laravel.com/config"
	"go.laravel.com/routing"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Handle("/metrics", promhttp.Handler())
}
```

<!-- The route still runs its middleware, so you may put a standard handler behind `auth.Authenticate`. Laravel leaves the request's body unread, so the standard handler can read the body itself. -->
라우트는 여전히 미들웨어를 실행하므로 표준 핸들러에도 `auth.Authenticate`를 적용할 수 있습니다. Laravel은 요청 본문을 읽지 않으므로 표준 핸들러가 직접 읽을 수 있습니다.

<!-- To mount a standard handler for one method, start the pattern with the method, as you would for an `http.ServeMux`. For example, a payment provider's library might give you a `webhook` handler for its `POST` requests: -->
표준 핸들러를 한 메서드에만 마운트하려면 `http.ServeMux`처럼 패턴 앞에 메서드를 지정하세요. 예를 들어 결제 라이브러리가 `POST` 요청용 `webhook` 핸들러를 제공할 수 있습니다.

```go
route.Handle("POST /webhooks/stripe", webhook)
```

<!-- Use `route.Handle` rather than `route.Post` for a standard handler, because a `route.Post` route reads a form's body before its handler runs. If you'd like to use standard middleware too, check out the middleware guide's section on [standard middleware](middleware.md#standard-middleware). -->
`route.Post` 라우트는 핸들러 전에 폼 본문을 읽으므로 표준 핸들러에는 `route.Post` 대신 `route.Handle`을 사용하세요. 표준 미들웨어도 사용하려면 [standard middleware](middleware.md#standard-middleware)를 참고하세요.

<!-- Your application is itself an `http.Handler`. So you may serve the value that `laravel.New` returns with your own `http.Server`, or mount your application inside a larger program. -->
애플리케이션 자체도 `http.Handler`입니다. 따라서 `laravel.New`가 반환한 값을 자체 `http.Server`로 제공하거나 더 큰 프로그램 안에 마운트할 수 있습니다.
