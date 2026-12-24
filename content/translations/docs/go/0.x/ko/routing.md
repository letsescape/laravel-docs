<!-- # Routing -->
# Routing

- [Basic routing](#basic-routing)
    - [The default route files](#the-default-route-files)
    - [Available router methods](#available-router-methods)
    - [Redirect routes](#redirect-routes)
    - [View and Inertia routes](#view-and-inertia-routes)
    - [Listing your routes](#listing-your-routes)
- [Route parameters](#route-parameters)
    - [Optional parameters](#optional-parameters)
    - [Restricting parameter values](#restricting-parameter-values)
    - [Models in route parameters](#models-in-route-parameters)
- [Named routes](#named-routes)
- [Route groups](#route-groups)
    - [Prefixes](#prefixes)
    - [Middleware](#middleware)
    - [Route name prefixes](#route-name-prefixes)
    - [Domain routing](#domain-routing)
    - [Head metadata](#head-metadata)
- [Resource routes](#resource-routes)
    - [Nested resources](#nested-resources)
    - [Singleton resources](#singleton-resources)
    - [Middleware on some actions](#resource-middleware)
- [Fallback routes](#fallback-routes)
- [Form method spoofing](#form-method-spoofing)
- [Accessing the current route](#accessing-the-current-route)
- [Request limits](#request-limits)
- [Timeouts](#timeouts)
- [CORS](#cors)
- [The health route](#the-health-route)

<a name="basic-routing"></a>
<!-- ## Basic routing -->
## Basic routing

<!-- When someone visits a page in your application or submits a form, Laravel looks at the request's method and path, such as `GET /greeting`, and finds the route that matches it. The route tells Laravel which function should answer the request. The most basic route pairs a path with a function literal that returns the response: -->
사용자가 애플리케이션의 페이지를 열거나 폼을 제출하면 Laravel은 `GET /greeting`처럼 요청의 메서드와 경로를 보고 일치하는 라우트를 찾습니다. 라우트는 요청에 응답할 함수를 지정합니다. 가장 간단한 라우트는 경로와 응답을 반환하는 함수 리터럴을 연결합니다.

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/greeting", func(r *web.Request) *web.Response {
		return web.Text("Hello World")
	})
}
```

<!-- Function literals are handy for a quick page, but as your application grows, a route file full of them gets hard to read, because every page's logic sits in one place. So most routes point at a [handler](handlers.md) instead: a named function in a package under `handlers/`. The route file stays a short list of paths, and each handler holds the code for one page. A handler receives the [request](requests.md), which holds the route's [parameters](#route-parameters), and returns a [response](responses.md): -->
간단한 페이지에는 함수 리터럴이 편리합니다. 그러나 애플리케이션이 커지면 모든 페이지의 로직이 하나의 라우트 파일에 모여 읽기 어려워집니다. 그래서 대부분의 라우트는 [handler](handlers.md)를 가리킵니다. 이는 `handlers/` 아래 패키지에 정의한 이름 있는 함수입니다. 라우트 파일에는 짧은 경로 목록만 남고, 각 핸들러가 한 페이지의 코드를 담당합니다. 핸들러는 라우트의 [parameters](#route-parameters)를 담은 [request](requests.md)를 받아 [response](responses.md)를 반환합니다.

```go
import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/users"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/users", users.Index)
	route.Get("/users/{user}", users.Show)
	route.Post("/users", users.Store)
}
```

<a name="the-default-route-files"></a>
<!-- ### The default route files -->
### The default route files

<!-- Your routes live in two functions in the `routes` package, `Web` and `API`. Your application passes both functions to Laravel in `bootstrap/app.go`: -->
라우트는 `routes` 패키지의 `Web` 함수와 `API` 함수에 정의합니다. 애플리케이션은 `bootstrap/app.go`에서 두 함수를 Laravel에 전달합니다.

```go
package bootstrap

import (
	laravel "go.laravel.com"

	"app/routes"
)

func Options() laravel.Options {
	return laravel.Options{
		Routes: laravel.Routes{
			Web:    routes.Web,
			API:    routes.API,
			Health: "/up",
		},
	}
}
```

<!-- For most applications, you'll start by defining routes in `routes/web.go`. These are the pages that browsers visit, and they run within the `web` [middleware group](middleware.md#middleware-groups), which gives them encrypted cookies, a [session](session.md), and [CSRF protection](csrf.md). -->
대부분의 애플리케이션은 `routes/web.go`에 라우트를 정의하는 것부터 시작합니다. 브라우저가 방문하는 이 페이지들은 `web` [middleware group](middleware.md#middleware-groups)에서 실행되며 암호화된 쿠키, [session](session.md), [CSRF protection](csrf.md)를 사용합니다.

<!-- If other applications, scripts, or services will call your application's API, define those routes in `routes/api.go`. Routes in the `api` middleware group are stateless by default. You may [authenticate API requests](api-authentication.md) with personal access tokens or let your own frontend use its session cookie. -->
다른 애플리케이션, 스크립트 또는 서비스가 애플리케이션의 API를 호출한다면 해당 라우트를 `routes/api.go`에 정의합니다. `api` 미들웨어 그룹의 라우트는 기본적으로 상태를 유지하지 않습니다. 개인 액세스 토큰으로 API 요청을 인증하거나([authenticate API requests](api-authentication.md)) 자체 프론트엔드에서 세션 쿠키를 사용하도록 할 수 있습니다.

<!-- Laravel adds `/api` to the start of every path in `routes/api.go`, so a `/users` route defined in that file answers at `/api/users`. The [errors](errors.md) of these routes are always JSON. If your application has no API, leave `API` out of the options. -->
Laravel은 `routes/api.go`의 모든 경로 앞에 `/api`를 추가하므로, 해당 파일에 정의된 `/users` 라우트는 `/api/users`에서 응답합니다. 이 라우트의 [errors](errors.md)는 항상 JSON입니다. 애플리케이션에 API가 없다면 옵션에서 `API`를 제외합니다.

<!-- You may put your API under another prefix, like one with a version number. Set `APIPrefix` beside your route functions in `bootstrap/app.go`: -->
버전 번호가 포함된 접두사처럼 다른 접두사 아래에 API를 배치할 수 있습니다. `bootstrap/app.go`에서 라우트 함수와 함께 `APIPrefix`를 설정하세요:

```go
Routes: laravel.Routes{
	Web:       routes.Web,
	API:       routes.API,
	APIPrefix: "/api/v1",
},
```

<!-- By default, [CORS](#cors) only lets other origins call paths under `/api`. If your prefix starts somewhere else (like `/v1`), add its paths to the CORS middleware's `Paths` too. -->
기본적으로 [CORS](#cors)는 다른 출처에서 `/api` 아래의 경로만 호출할 수 있도록 허용합니다. 접두사가 다른 곳에서 시작한다면(예: `/v1`), 해당 경로를 CORS 미들웨어의 `Paths`에도 추가하세요.

<!-- Sometimes you need routes that belong in neither file, such as a payment provider's webhooks. Webhooks don't come from a browser, so they need no session or CSRF check, and the provider expects them at a path you choose (for example, `/webhooks/stripe`), rather than under `/api`. Register these routes in a function of their own, and pass it to Laravel as `Bare`. Its routes get no session, no CSRF check, and no prefix, so you choose their middleware yourself: -->
결제 제공업체의 웹훅처럼 어느 파일에도 속하지 않는 라우트가 필요할 때가 있습니다. 웹훅은 브라우저에서 오는 요청이 아니므로 세션이나 CSRF 검사가 필요하지 않으며, 제공업체는 `/api` 아래가 아니라 여러분이 선택한 경로(예: `/webhooks/stripe`)에 웹훅이 있을 것으로 기대합니다. 이 라우트를 별도의 함수에 등록하고 Laravel에 `Bare`로 전달하세요. 이 함수의 라우트에는 세션, CSRF 검사, 접두사가 적용되지 않으므로 미들웨어를 직접 선택해야 합니다:

```go
// bootstrap/app.go
Routes: laravel.Routes{
	Web:    routes.Web,
	API:    routes.API,
	Bare:   routes.Webhooks,
	Health: "/up",
},
```

```go
// routes/webhooks.go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/webhooks"
	"app/stripe"
)

func Webhooks(route *routing.Router, cfg *config.Config) {
	route.Middleware(stripe.VerifySignature{}).Post("/webhooks/stripe", webhooks.Stripe)
}
```

<!-- Each route function receives your application's [configuration](configuration.md), so you may register some routes only in some environments. For example, a page that previews your emails is useful while you work on them, but it shouldn't exist in production: -->
각 라우트 함수는 애플리케이션의 [configuration](configuration.md)을 전달받으므로 특정 환경에서만 라우트를 등록할 수 있습니다. 예를 들어 이메일 미리보기 페이지는 이메일을 개발하는 동안에는 유용하지만 운영 환경에는 없어야 합니다.

```go
// routes/web.go
func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", welcome.Show)

	if cfg.App.Env == config.Local {
		route.Get("/previews/welcome-email", previews.WelcomeEmail)
	}
}
```

<a name="available-router-methods"></a>
<!-- ### Available router methods -->
### Available router methods

<!-- The router has a method for each HTTP method: -->
라우터는 HTTP 메서드별로 메서드를 제공합니다.

```go
route.Get(uri, handler)
route.Post(uri, handler)
route.Put(uri, handler)
route.Patch(uri, handler)
route.Delete(uri, handler)
route.Options(uri, handler)
```

<!-- A `Get` route also answers `HEAD` requests. To answer several methods, use `Match`. To answer every method, use `Any`: -->
`Get` 라우트는 `HEAD` 요청에도 응답합니다. 여러 메서드를 지정하려면 `Match`를, 모든 메서드에 응답하려면 `Any`를 사용하세요.

```go
import "net/http"

route.Match([]string{http.MethodGet, http.MethodPost}, "/search", search.Show)

route.Any("/webhooks/stripe", webhooks.Stripe)
```

<!-- Some libraries give you a standard `http.Handler` (like a metrics endpoint), rather than a Laravel handler. To learn how to mount one with `route.Handle`, check out the handlers guide's section on [standard handlers](handlers.md#standard-handlers). -->
일부 라이브러리는 Laravel 핸들러 대신 표준 `http.Handler`를 제공합니다(예: 메트릭 엔드포인트). `route.Handle`로 이를 마운트하는 방법은 핸들러 가이드의 [standard handlers](handlers.md#standard-handlers) 섹션을 참고하세요.

<a name="redirect-routes"></a>
<!-- ### Redirect routes -->
### Redirect routes

<!-- A route that only redirects to another URI doesn't need a handler. Use `Redirect` for a `302`, or `PermanentRedirect` for a `301`: -->
다른 URI로 리디렉션만 하는 라우트에는 핸들러가 필요 없습니다. `302` 응답에는 `Redirect`를, `301` 응답에는 `PermanentRedirect`를 사용하세요.

```go
route.Redirect("/here", "/there")

route.PermanentRedirect("/here", "/there")
```

<!-- Redirects are especially handy when you rename part of your site. Say your blog's posts moved from `/posts` to `/articles`. Visitors and search engines still have the old links, so redirect them to the new ones. The destination may use the same parameters as the old URI: -->
리디렉션은 사이트 일부의 이름을 바꿀 때 특히 유용합니다. 블로그 게시물 경로가 `/posts`에서 `/articles`로 바뀌었다고 가정해 보세요. 방문자와 검색 엔진은 여전히 이전 링크를 사용하므로 새 경로로 리디렉션합니다. 목적지에는 이전 URI와 같은 파라미터를 사용할 수 있습니다.

```go
route.PermanentRedirect("/posts/{post}", "/articles/{post}")

route.PermanentRedirect("/blog/{slug...}", "https://blog.example.com/{slug...}")
```

<!-- The second redirect uses a [wildcard parameter](#wildcard-parameters), `{slug...}`, which captures the rest of the path, slashes and all. So `/blog/2026/hello-world` redirects to `https://blog.example.com/2026/hello-world`, which is handy when you move a whole section of your site to another domain. -->
두 번째 리디렉션의 [wildcard parameter](#wildcard-parameters)인 `{slug...}`은 슬래시를 포함해 경로의 나머지 부분을 담습니다. 따라서 `/blog/2026/hello-world`는 `https://blog.example.com/2026/hello-world`로 리디렉션됩니다. 사이트의 한 영역 전체를 다른 도메인으로 옮길 때 유용합니다.

<a name="view-and-inertia-routes"></a>
<!-- ### View and Inertia routes -->
### View and Inertia routes

<!-- Some pages have no logic behind them, such as an about page or a pricing page whose content lives entirely in its template. A handler that only renders the page would be a function with nothing in it, so the route may render a [view](views.md) or an [Inertia page component](inertia.md) itself. Use `View` with the view's name and its data, or `Inertia` with the name of the page component: -->
소개 페이지나 템플릿에 모든 내용이 들어 있는 요금 안내 페이지처럼 별도 로직이 없는 페이지도 있습니다. 페이지를 렌더링하기만 하는 핸들러는 실질적으로 할 일이 없으므로 라우트가 직접 [view](views.md)나 [Inertia page component](inertia.md)를 렌더링할 수 있습니다. `View`에는 뷰 이름과 데이터를, `Inertia`에는 페이지 컴포넌트 이름을 전달하세요.

```go
route.View("/about", "about", nil)

route.Inertia("/pricing", "Pricing")
```

<!-- The view receives the data you pass, here `nil`, along with the data [shared with every view](views.md#sharing-data-with-all-views). The page component receives only your [shared props](inertia.md#shared-data). When a page needs data from the database or the request, write a handler. -->
뷰는 [shared with every view](views.md#sharing-data-with-all-views) 데이터와 함께 호출 시 전달한 데이터(여기서는 `nil`)를 받습니다. 페이지 컴포넌트는 [shared props](inertia.md#shared-data)만 받습니다. 데이터베이스나 요청에서 데이터를 가져와야 하는 페이지는 핸들러를 작성하세요.

<a name="listing-your-routes"></a>
<!-- ### Listing your routes -->
### Listing your routes

<!-- The `route:list` [console command](console.md) gives you an overview of every route your application defines. It lists each route's method, URI, handler, and [name](#named-routes): -->
`route:list` [console command](console.md)는 애플리케이션에 정의된 모든 라우트를 보여 줍니다. 각 라우트의 메서드, URI, 핸들러, [name](#named-routes)을 나열합니다.

```shell
laravel route:list
```

<!-- You may also add a few options to the command. `--middleware` (or `-v`) shows each route's middleware, and `--json` prints the list as JSON for scripts and other tools. To see only some of your routes, filter the list by URI with `--path=admin`, by name with `--name=users`, by handler with `--handler=photos`, or by method with `--method=POST`. -->
명령어에 옵션을 추가할 수도 있습니다. `--middleware` 또는 `-v`은 라우트별 미들웨어를 표시하고, `--json`은 스크립트나 다른 도구에서 사용할 수 있도록 목록을 JSON으로 출력합니다. 일부 라우트만 보려면 `--path=admin`로 URI를, `--name=users`로 이름을, `--handler=photos`로 핸들러를, `--method=POST`로 메서드를 필터링하세요.

<a name="route-parameters"></a>
<!-- ## Route parameters -->
## Route parameters

<!-- To capture a segment of the path (like a user's ID), define a route parameter in braces. Each parameter fills a whole segment, so `/users/user-{id}` isn't a valid path: -->
경로의 세그먼트(예: 사용자 ID)를 캡처하려면 중괄호 안에 라우트 매개변수를 정의하세요. 각 매개변수는 세그먼트 전체를 차지하므로 `/users/user-{id}`는 유효한 경로가 아닙니다:

```go
route.Get("/users/{user}", users.Show)
route.Get("/posts/{post}/comments/{comment}", comments.Show)
```

<!-- Handlers read each parameter by its name with `r.PathValue`, which returns the segment as a string. When you need the parameter as a number, call `r.PathInt` instead, which returns an `int64`. If the segment isn't an integer (for example, `/users/taylor`), `PathInt` returns an error, and passing that error to `web.Fail` responds with a `404`: -->
핸들러는 `r.PathValue`를 사용하여 각 매개변수를 이름으로 읽으며, 이 메서드는 세그먼트를 문자열로 반환합니다. 매개변수가 숫자로 필요하면 대신 `r.PathInt`를 호출하세요. 이 메서드는 `int64`를 반환합니다. 세그먼트가 정수가 아니면(예: `/users/taylor`) `PathInt`는 오류를 반환하며, 이 오류를 `web.Fail`에 전달하면 `404`로 응답합니다:

```go
package comments

import (
	"fmt"

	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	post, err := r.PathInt("post")
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(fmt.Sprintf("Comment %s on post %d", r.PathValue("comment"), post))
}
```

<a name="wildcard-parameters"></a>
<!-- A wildcard parameter, written with `...` after its name, captures the rest of the path, including its slashes. The wildcard must be the path's last segment. For example, a request for `/files/reports/2026/summary.pdf` reaches this route, and `r.PathValue("path")` returns `reports/2026/summary.pdf`: -->
이름 뒤에 `...`을 붙인 와일드카드 파라미터는 슬래시를 포함해 경로의 나머지 부분을 담습니다. 와일드카드는 마지막 구간에만 올 수 있습니다. 예를 들어 `/files/reports/2026/summary.pdf` 요청은 다음 라우트에 도달하며, `r.PathValue("path")`는 `reports/2026/summary.pdf`를 반환합니다.

```go
route.Get("/files/{path...}", files.Show)
```

<!-- When several routes match a path, Laravel chooses the most specific route, not the first one you registered. A fixed segment (`create`) is more specific than a parameter (`{user}`), and a parameter is more specific than a wildcard (`{path...}`). So `/users/create` reaches a `/users/create` route even if you registered `/users/{user}` first. If neither of two routes is more specific (for example, `/teams/{team}/new` and `/teams/all/{view}`, which both match `/teams/all/new`), your application refuses to start, and Laravel names the file and line that registered each route. -->
여러 라우트가 한 경로와 일치하면 Laravel은 처음 등록한 라우트가 아니라 가장 구체적인 라우트를 선택합니다. 고정 세그먼트(`create`)는 매개변수(`{user}`)보다 구체적이고, 매개변수는 와일드카드(`{path...}`)보다 구체적입니다. 따라서 `/users/{user}`를 먼저 등록했더라도 `/users/create`는 `/users/create` 라우트로 연결됩니다. 두 라우트 중 어느 쪽도 더 구체적이지 않으면(예: 둘 다 `/teams/all/new`와 일치하는 `/teams/{team}/new`와 `/teams/all/{view}`), 애플리케이션은 시작을 거부하고 Laravel은 각 라우트가 등록된 파일과 줄을 알려 줍니다.

<!--
> [!WARNING]
> A wildcard may hold `..`, which climbs out of a directory. If you open a file that a wildcard names, open it with `os.OpenInRoot`, which refuses a path outside its directory.
-->
> [!WARNING]
> 와일드카드에는 디렉터리를 벗어나 상위로 이동하는 `..`이 포함될 수 있습니다. 와일드카드가 가리키는 파일을 열 때는 해당 디렉터리 밖의 경로를 거부하는 `os.OpenInRoot`로 여세요.

<a name="optional-parameters"></a>
<!-- ### Optional parameters -->
### Optional parameters

<!-- Add `?` to a parameter's name to make its segment optional. Optional parameters must come at the end of the path: -->
파라미터 이름에 `?`를 붙이면 해당 구간을 생략할 수 있습니다. 선택적 파라미터는 경로 끝에 두어야 합니다.

```go
route.Get("/archive/{year?}/{month?}", archive.Show)
```

<!-- This route matches `/archive`, `/archive/2026`, and `/archive/2026/10`. When the request leaves a parameter out, `PathValue` returns `""`, so your handler chooses what a missing parameter means: -->
이 라우트는 `/archive`, `/archive/2026`, `/archive/2026/10`와 일치합니다. 요청에서 파라미터를 생략하면 `PathValue`가 `""`를 반환하므로 누락된 값의 의미는 핸들러에서 정합니다.

```go
func Show(r *web.Request) *web.Response {
	year := r.PathValue("year")
	if year == "" {
		return web.Text("All archives")
	}

	return web.Text("Archive for " + year + ", month " + r.PathValue("month"))
}
```

<a name="restricting-parameter-values"></a>
<!-- ### Restricting parameter values -->
### Restricting parameter values

<!-- A parameter matches any text in its segment, but many routes only make sense for some values. For example, a user's ID is a number, so `/users/taylor` should be a `404` rather than reach your handler. Chain `Where` onto the route with the parameter's name and a constraint from the `routing` package: -->
파라미터는 구간 내 모든 텍스트와 일치하지만 특정 값만 받아야 하는 라우트도 많습니다. 예를 들어 사용자 ID가 숫자라면 `/users/taylor`은 핸들러까지 전달하지 말고 `404`를 반환해야 합니다. 라우트에 `Where`를 체이닝하고 파라미터 이름과 `routing` 패키지의 제약 조건을 전달하세요.

```go
import "go.laravel.com/routing"

route.Get("/users/{user}", users.Show).Where("user", routing.Number)
```

<!-- A request whose parameter doesn't fit gets a `404`, before the route's middleware and handler run. An optional parameter that the request leaves out isn't checked. These are the constraints the `routing` package provides: -->
파라미터가 제약 조건에 맞지 않는 요청은 라우트의 미들웨어와 핸들러가 실행되기 전에 `404`을 받습니다. 요청에서 생략한 선택적 파라미터는 검사하지 않습니다. `routing` 패키지가 제공하는 제약 조건은 다음과 같습니다:

<!--
| Constraint | Accepts |
| --- | --- |
| `routing.Number` | Digits (`42`) |
| `routing.Alpha` | Letters (`taylor`) |
| `routing.AlphaNumeric` | Letters and digits (`abc123`) |
| `routing.UUID` | A UUID (`9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d`) |
| `routing.ULID` | A ULID (`01ARZ3NDEKTSV4RRFFQ69G5FAV`) |
| `routing.In(values...)` | Only the values you list |
| `routing.Matches(pattern)` | Text that the regular expression matches as a whole |
-->
| 제약 조건 | 허용하는 값 |
| --- | --- |
| `routing.Number` | 숫자(`42`) |
| `routing.Alpha` | 문자(`taylor`) |
| `routing.AlphaNumeric` | 문자와 숫자(`abc123`) |
| `routing.UUID` | UUID 형식의 값(`9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d`) |
| `routing.ULID` | ULID 형식의 값(`01ARZ3NDEKTSV4RRFFQ69G5FAV`) |
| `routing.In(values...)` | 나열한 값만 |
| `routing.Matches(pattern)` | 정규 표현식과 전체가 일치하는 텍스트 |

<!-- For example, a store may sell only movies, songs, and paintings, and its posts may have slugs of lowercase letters, digits, and dashes: -->
예를 들어, 상점에서는 영화, 노래, 그림만 판매하고, 게시물의 슬러그는 소문자, 숫자, 대시로 구성될 수 있습니다:

```go
route.Get("/categories/{category}", categories.Show).
	Where("category", routing.In("movies", "songs", "paintings"))

route.Get("/posts/{slug}", posts.Show).Where("slug", routing.Matches(`[a-z0-9-]+`))
```

<!-- With these routes, `/categories/songs` reaches the store's songs and `/categories/podcasts` is a `404`. A constraint is a `func(string) bool`, so you may also pass a function of your own. -->
이 라우트에서 `/categories/songs`는 상점의 노래에 접근하고, `/categories/podcasts`는 `404`가 됩니다. 제약 조건은 `func(string) bool`이므로 직접 만든 함수를 전달할 수도 있습니다.

<!-- If many routes share a parameter (for example, an `id` in every admin route), call `Where` on the router instead. The routes you register on the router it returns restrict the parameter, and routes without the parameter are unaffected. A route's own `Where` replaces the router's for the same parameter: -->
여러 라우트가 매개변수를 공유한다면(예: 모든 관리자 라우트의 `id`), 대신 라우터에서 `Where`를 호출하세요. 반환된 라우터에 등록하는 라우트는 해당 매개변수를 제한하며, 해당 매개변수가 없는 라우트는 영향을 받지 않습니다. 라우트 자체의 `Where`는 동일한 매개변수에 대한 라우터의 제약 조건을 대체합니다:

```go
admin := route.Prefix("/admin").Where("id", routing.Number)

admin.Get("/users/{id}", adminusers.Show)
admin.Get("/teams/{id}", adminteams.Show)
```

<!-- `Where` restricts a [domain](#domain-routing) parameter too, like the `{account}` in `{account}.example.com`. -->
`Where`는 `{account}.example.com`의 `{account}`처럼 [domain](#domain-routing) 매개변수도 제한합니다.

<a name="models-in-route-parameters"></a>
<!-- ### Models in route parameters -->
### Models in route parameters

<!-- When a parameter holds a [model](models.md)'s ID (like the post's ID in `/posts/{post}`), call `model.FromRoute` in your handler to find the model. If no post has that ID, or the value isn't an ID at all, `FromRoute` returns an error that responds with a `404`: -->
매개변수에 [model](models.md)의 ID가 들어 있다면(예: `/posts/{post}`의 게시물 ID), 핸들러에서 `model.FromRoute`를 호출하여 모델을 찾으세요. 해당 ID를 가진 게시물이 없거나 값이 ID가 아니라면, `FromRoute`는 `404`로 응답하는 오류를 반환합니다:

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

<!-- `FromRoute` looks for the snake-case name of the model type, so `Post` reads `{post}` and `BlogPost` reads `{blog_post}`. If your route uses another name, such as `/articles/{article}`, pass it explicitly: -->
`FromRoute`는 모델 타입의 스네이크 케이스 이름을 찾으므로, `Post`은 `{post}`를 읽고 `BlogPost`은 `{blog_post}`를 읽습니다. 라우트에서 `/articles/{article}`처럼 다른 이름을 사용한다면 해당 이름을 명시적으로 전달합니다:

```go
post, err := model.FromRoute[models.Post](r, "article")
```

<!-- To find the post by another column (like its slug), name the column after a colon, as in `/blog/{post:slug}`, and `model.FromRoute` looks the post up by that column. `FromRoute` works in [middleware](middleware.md) too, because it only needs the request. In a nested route like `/users/{user}/posts/{post}`, find the post through its user, so one user's post never shows under another user's URL. To learn more, check out the models guide's section on [finding a model from a route](models.md#finding-a-model-from-a-route). -->
다른 열(예: 슬러그)로 게시물을 찾으려면 `/blog/{post:slug}`처럼 콜론 뒤에 열 이름을 지정하세요. 그러면 `model.FromRoute`가 해당 열로 게시물을 조회합니다. `FromRoute`는 요청만 필요하므로 [middleware](middleware.md)에서도 작동합니다. `/users/{user}/posts/{post}`와 같은 중첩 라우트에서는 해당 사용자를 통해 게시물을 찾아, 한 사용자의 게시물이 다른 사용자의 URL에 표시되는 일이 없도록 하세요. 자세한 내용은 모델 가이드의 [finding a model from a route](models.md#finding-a-model-from-a-route) 섹션을 참고하세요.

<a name="named-routes"></a>
<!-- ## Named routes -->
## Named routes

<!-- A name lets the rest of your application link to a route without repeating its path. To name a route, chain `Name` onto its definition: -->
라우트에 이름을 붙이면 애플리케이션의 다른 곳에서 경로를 반복하지 않고 링크할 수 있습니다. 정의할 때 `Name`을 체이닝해 이름을 지정하세요.

```go
route.Get("/users/{user}", users.Show).Name("users.show")
```

<!-- In a handler or middleware, pass the route's name to `urls.Route` to build its URL or to `web.RedirectRoute` to redirect to it. If the route has one parameter, pass its value after the name: -->
핸들러나 미들웨어에서 라우트의 URL을 생성하려면 `urls.Route`에, 해당 라우트로 리디렉션하려면 `web.RedirectRoute`에 라우트 이름을 전달합니다. 라우트에 파라미터가 하나 있으면 이름 뒤에 그 값을 전달합니다:

```go
import (
	"go.laravel.com/urls"
	"go.laravel.com/web"
)

link, err := urls.Route(r, "users.show", 7) // http://localhost/users/7

return web.RedirectRoute("users.show", 7)
```

<!-- You may also name the parameter explicitly. Both forms generate the same URL for `/users/{user}`: -->
파라미터 이름을 명시적으로 지정할 수도 있습니다. 두 형식 모두 `/users/{user}`에 대해 동일한 URL을 생성합니다:

```go
link, err := urls.Route(r, "users.show", "user", 7)

return web.RedirectRoute("users.show", "user", 7)
```

<!-- You may pass a model in place of its ID. Laravel fills the parameter with the model's route key, which is its ID unless the model sets another column with [`RouteKeyName`](models.md#finding-a-model-from-a-route), or with the column that the route names, such as the slug for `/blog/{post:slug}`: -->
ID 대신 모델을 전달할 수 있습니다. Laravel은 모델의 라우트 키로 파라미터를 채웁니다. 기본 키는 ID입니다. 모델에서 [`RouteKeyName`](models.md#finding-a-model-from-a-route)으로 다른 컬럼을 지정하면 그 컬럼을 사용합니다. 라우트에 컬럼을 명시한 경우에는 `/blog/{post:slug}`의 슬러그처럼 라우트에 지정한 컬럼을 사용합니다.

```go
link, err := urls.Route(r, "posts.show", &post) // http://localhost/posts/42

return web.RedirectRoute("blog.show", &post) // http://localhost/blog/hello-world
```

<!-- For a nested route like `/posts/{post}/comments/{comment}`, you may pass both models directly. Laravel matches each model to the parameter with its snake-case name, just as [`model.FromRoute`](models.md#finding-a-model-from-a-route) does. For example, `Post` matches `{post}` and `Comment` matches `{comment}`, so the order doesn't matter: -->
`/posts/{post}/comments/{comment}`와 같은 중첩 라우트에는 두 모델을 직접 전달할 수 있습니다. Laravel은 [`model.FromRoute`](models.md#finding-a-model-from-a-route)과 마찬가지로 각 모델을 해당 모델의 스네이크 케이스 이름을 가진 파라미터에 매칭합니다. 예를 들어 `Post`는 `{post}`에, `Comment`는 `{comment}`에 매칭되므로 순서는 중요하지 않습니다:

```go
// http://localhost/posts/42/comments/7
link, err := urls.Route(r, "comments.show", &post, &comment)

return web.RedirectRoute("comments.show", &post, &comment)
```

<!-- You may also name each parameter explicitly. Pass the names and values in pairs or use a `urls.Params` map. Both calls generate the same URL: -->
각 파라미터의 이름을 명시적으로 지정할 수도 있습니다. 이름과 값을 쌍으로 전달하거나 `urls.Params` 맵을 사용합니다. 두 호출은 동일한 URL을 생성합니다:

```go
link, err := urls.Route(r, "comments.show", "post", &post, "comment", &comment)

link, err = urls.Route(r, "comments.show", urls.Params{
	"post":    &post,
	"comment": &comment,
})
```

<!-- Use explicit names when you pass IDs, when the parameter names differ from the model names, or when two parameters take the same model type. For example, Laravel can't tell which `User` is the sender and which is the recipient: -->
ID를 전달할 때, 파라미터 이름이 모델 이름과 다를 때, 또는 두 파라미터가 같은 모델 타입을 받을 때는 이름을 명시적으로 지정합니다. 예를 들어 Laravel은 어느 `User`가 발신자이고 어느 쪽이 수신자인지 구분할 수 없습니다:

```go
return web.RedirectRoute("messages.show", "sender", &sender, "recipient", &recipient)
```

<!-- If you need to link to a route in a [view](templates.md#urls), pass `route` the route's name, followed by its parameters as names and values: -->
[view](templates.md#urls)에서 라우트에 링크하려면 `route`에 라우트 이름을 전달하고 이어서 파라미터의 이름과 값을 전달하세요.

```html
<a href="{{route "posts.show" "post" .Post.ID}}">{{.Post.Title}}</a>
```

<!-- To learn more about generating URLs, including adding query strings and creating signed URLs, check out the [URL generation guide](urls.md). -->
쿼리 문자열 추가와 서명된 URL 생성을 비롯한 URL 생성 방법은 [URL generation guide](urls.md)를 참고하세요.

<a name="route-groups"></a>
<!-- ## Route groups -->
## Route groups

<!-- Routes often share a prefix, middleware, or a domain. For example, every route in an admin area may start with `/admin` and need a signed-in user. Rather than repeat those settings on each route, ask the router for another router that has them. `Prefix`, `Name`, `Middleware`, and `Domain` each return a new router that registers routes into the same application, so you may keep a group of routes in a variable. Here, [`auth.Authenticate`](authentication.md#protecting-routes) sends visitors who haven't signed in to the login page: -->
여러 라우트가 접두사나 미들웨어, 도메인을 공유하는 경우가 많습니다. 예를 들어 모든 관리자 라우트는 `/admin`으로 시작하고 로그인이 필요할 수 있습니다. 각 라우트에서 이 설정을 반복하는 대신 같은 설정을 적용한 라우터를 얻으세요. `Prefix`, `Name`, `Middleware`, `Domain`은 각각 같은 애플리케이션에 라우트를 등록하는 새 라우터를 반환하므로 이를 변수에 담아 그룹을 관리할 수 있습니다. 여기서 [`auth.Authenticate`](authentication.md#protecting-routes)는 로그인하지 않은 방문자를 로그인 페이지로 보냅니다.

```go
import "go.laravel.com/auth"

admin := route.Prefix("/admin").Middleware(auth.Authenticate{})

admin.Get("/", dashboard.Show)
admin.Get("/users", adminusers.Index)
```

<!-- The original router doesn't change, so the routes you register on `route` afterward have neither the prefix nor the middleware. -->
기존 라우터는 바뀌지 않으므로 이후 `route`에 등록하는 라우트에는 그룹의 접두사와 미들웨어가 적용되지 않습니다.

<!-- If you'd like the group's routes indented under their settings, call `Group` with a function that receives the new router. This example registers the same routes as the previous example: -->
그룹의 설정 아래에 라우트를 들여쓰기해 모아 두려면 새 라우터를 받는 함수를 `Group`에 전달하세요. 다음 예제는 앞의 예제와 같은 라우트를 등록합니다.

```go
route.Prefix("/admin").Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/", dashboard.Show)
	route.Get("/users", adminusers.Index)
})
```

<!-- You may also place a group inside another group. The inner group's prefix is added after the outer group's, and the inner group's routes run the middleware from both groups. -->
그룹 안에 다른 그룹을 중첩할 수도 있습니다. 안쪽 그룹의 접두사는 바깥쪽 그룹의 접두사 다음에 붙고, 안쪽 그룹의 라우트에서는 두 그룹의 미들웨어가 모두 실행됩니다.

<a name="prefixes"></a>
<!-- ### Prefixes -->
### Prefixes

<!-- The `Prefix` method adds a path to the start of every route in the group. For example, you may want every admin route to start with `/admin`: -->
`Prefix` 메서드는 그룹 내 모든 라우트의 경로 앞에 지정한 경로를 붙입니다. 예를 들어 모든 관리자 라우트가 `/admin`으로 시작하도록 지정할 수 있습니다.

```go
admin := route.Prefix("/admin")

admin.Get("/users", adminusers.Index) // Answers /admin/users.
```

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- To run [middleware](middleware.md) on every route in a group, call `Middleware`. You may combine it with other settings, like a prefix. Laravel runs the middleware in the order you list them: -->
그룹의 모든 라우트에서 [middleware](middleware.md)를 실행하려면 `Middleware`를 호출하세요. 접두사 같은 다른 설정과 함께 사용할 수 있습니다. Laravel은 나열한 순서대로 미들웨어를 실행합니다:

```go
admin := route.Prefix("/admin").Middleware(auth.Authenticate{})

admin.Get("/", dashboard.Show)
admin.Get("/reports", reports.Index)
```

<!-- You may also assign middleware to a single route. Inside a group, the route runs its own middleware after the group's middleware. Here, every admin page requires a signed-in user, and the billing page also requires a verified email address: -->
미들웨어를 라우트 하나에만 지정할 수도 있습니다. 그룹 안에서는 그룹의 미들웨어 다음에 개별 라우트의 미들웨어를 실행합니다. 다음 예제에서 모든 관리자 페이지는 로그인이 필요하고, 결제 페이지는 이메일 주소 인증도 필요합니다.

```go
admin := route.Prefix("/admin").Middleware(auth.Authenticate{})

admin.Get("/", dashboard.Show)
admin.Get("/billing", billing.Show).Middleware(auth.RequireVerifiedEmail{})
```

<!-- Sometimes one route in a group shouldn't run one of the group's middleware. Call `Without` on that route. This status page lives under `/admin`, but anyone may see it: -->
그룹 안의 특정 라우트에서 그룹 미들웨어 일부를 제외하려면 해당 라우트에 `Without`을 호출하세요. 다음 상태 페이지는 `/admin` 아래에 있지만 누구나 열 수 있습니다.

```go
admin := route.Prefix("/admin").Middleware(auth.Authenticate{})

admin.Get("/", dashboard.Show)
admin.Get("/status", status.Show).Without(auth.Authenticate{})
```

<!-- `Without` also works on middleware from the `web` and `api` groups, such as CSRF protection, and on a whole group when you call it on a router with `route.Without(middleware.ValidateCSRFToken{})`. To learn more, check out the middleware guide's section on [excluding middleware](middleware.md#excluding-middleware). -->
`Without`는 CSRF 보호와 같이 `web` 및 `api` 그룹에 속한 미들웨어에도 작동하며, `route.Without(middleware.ValidateCSRFToken{})`를 사용하여 라우터에서 호출하면 그룹 전체에도 작동합니다. 자세한 내용은 미들웨어 가이드의 [excluding middleware](middleware.md#excluding-middleware) 섹션을 참고하세요.

<a name="route-name-prefixes"></a>
<!-- ### Route name prefixes -->
### Route name prefixes

<!-- An admin area often has routes that mirror your public ones (like a list of users in each), and their names would collide. The `Name` method adds a prefix to the name of every route in the group. Laravel adds the prefix exactly as you write it, so end the prefix with a `.`: -->
관리자 영역에는 공개 영역의 라우트와 유사한 라우트(예: 각 영역의 사용자 목록)가 있는 경우가 많아 이름이 충돌할 수 있습니다. `Name` 메서드는 그룹에 속한 모든 라우트의 이름에 접두사를 추가합니다. Laravel은 작성한 그대로 접두사를 추가하므로 접두사 끝에 `.`을 붙이세요:

```go
admin := route.Prefix("/admin").Name("admin.")

admin.Get("/users", adminusers.Index).Name("users.index") // Named admin.users.index.
```

<a name="domain-routing"></a>
<!-- ### Domain routing -->
### Domain routing

<!-- Use `Domain` to restrict a group to a host. A domain may capture a part of the host as a parameter, like each customer's account in a multi-tenant application: -->
그룹을 특정 호스트로 제한하려면 `Domain`을 사용하세요. 도메인은 멀티테넌트 애플리케이션의 각 고객 계정처럼 호스트의 일부를 매개변수로 캡처할 수 있습니다:

```go
route.Domain("admin.example.com").Group(func(route *routing.Router) {
	route.Get("/dashboard", admin.Dashboard)
})

route.Domain("{account}.example.com").Group(func(route *routing.Router) {
	route.Get("/users/{user}", users.Show)
})
```

<!-- The second group matches `acme.example.com/users/42`. Its handler reads the account from the domain with `r.PathValue`, the same method that reads the user from the path: -->
두 번째 그룹은 `acme.example.com/users/42`과 일치합니다. 핸들러는 경로에서 사용자를 읽을 때와 같은 `r.PathValue` 메서드로 도메인에서 계정을 읽습니다.

```go
func Show(r *web.Request) *web.Response {
	account, user := r.PathValue("account"), r.PathValue("user")

	return web.Text("User " + user + " on the " + account + " account")
}
```

<!-- A domain parameter matches one part of the host, so `{account}.example.com` matches `acme.example.com` but not `eu.acme.example.com`. Routes with a domain take precedence over routes without one, and a domain with fewer parameters takes precedence over one with more, so `admin.example.com` reaches its own routes whichever group you register first. -->
도메인 매개변수는 호스트의 한 부분과 일치하므로 `{account}.example.com`은 `acme.example.com`과 일치하지만 `eu.acme.example.com`과는 일치하지 않습니다. 도메인이 있는 라우트는 도메인이 없는 라우트보다 우선하며, 매개변수가 적은 도메인은 매개변수가 많은 도메인보다 우선합니다. 따라서 어느 그룹을 먼저 등록하든 `admin.example.com`은 해당 도메인의 라우트로 연결됩니다.

<!--
> [!WARNING]
> In production, Laravel only answers requests for the host in your `APP_URL` and its subdomains. If a domain route uses another host (for example, `example.org` when your `APP_URL` is `https://example.com`), add that host to your [trusted hosts](middleware.md#trusting-hosts). Otherwise, Laravel rejects its requests with a `400`.
-->
> [!WARNING]
> 프로덕션 환경에서 Laravel은 `APP_URL`에 지정된 호스트와 그 하위 도메인에 대한 요청에만 응답합니다. 도메인 라우트가 다른 호스트를 사용한다면(예: `APP_URL`이 `https://example.com`일 때 `example.org`을 사용하는 경우), 해당 호스트를 [trusted hosts](middleware.md#trusting-hosts)에 추가하세요. 그렇지 않으면 Laravel은 해당 호스트에 대한 요청을 `400`으로 거부합니다.

<!-- When you link to a route on one of these domains, pass the domain's parameters along with the path's: -->
이러한 도메인 중 하나에 있는 라우트로 링크할 때는 경로 매개변수와 함께 도메인 매개변수도 전달하세요:

```go
// http://acme.example.com/users/42
link, err := urls.Route(r, "users.show", "account", "acme", "user", 42)
```

<!-- To learn more, check out the URL generation guide's section on [domain parameters](urls.md#domain-parameters). -->
자세한 내용은 URL 생성 가이드의 [domain parameters](urls.md#domain-parameters) 항목을 참고하세요.

<a name="head-metadata"></a>
<!-- ### Head metadata -->
### Head metadata

<!-- `WithHead` gives a route or a group its [head metadata](head.md#metadata-for-routes), such as a page title or a robots rule. For example, search engines shouldn't index an admin area, and its dashboard needs a title: -->
`WithHead`는 라우트나 그룹에 페이지 제목, 검색 로봇 규칙 등의 [head metadata](head.md#metadata-for-routes)를 지정합니다. 예를 들어 검색 엔진은 관리자 영역을 색인하지 않아야 하고, 관리자 대시보드에는 제목이 필요합니다.

```go
import "go.laravel.com/head"

admin := route.Prefix("/admin").WithHead(head.Head{Robots: "noindex, nofollow"})

admin.Get("/dashboard", dashboard.Show).WithHead(head.Head{Title: "Dashboard"})
```

<!-- When a route and its group both set the same tag (like the title), Laravel uses the route's value. A handler can still change any tag for its own page by calling [`head.Merge`](head.md#metadata-for-a-page). -->
라우트와 해당 그룹이 동일한 태그(예: 제목)를 설정하면 Laravel은 라우트의 값을 사용합니다. 핸들러는 여전히 [`head.Merge`](head.md#metadata-for-a-page)을 호출하여 자신의 페이지에 대한 모든 태그를 변경할 수 있습니다.

<a name="resource-routes"></a>
<!-- ## Resource routes -->
## Resource routes

<!-- Most applications have models that need the same set of create, read, update, and delete (CRUD) routes. A photo gallery, for example, needs a page that lists your photos, a form to upload a new one, a page that shows a single photo, and routes to edit and delete it. Registering those seven routes for every model gets repetitive, so Laravel can register them all at once. Pass `Resource` the resource's name and the [handlers](handlers.md) for its actions: -->
대부분의 애플리케이션에는 같은 생성·조회·수정·삭제(CRUD) 라우트가 필요한 모델들이 있습니다. 예를 들어 사진 갤러리에는 사진 목록 페이지, 새 사진 업로드 폼, 사진 한 장을 보여 주는 페이지, 수정 및 삭제 라우트가 필요합니다. 각 모델마다 일곱 라우트를 반복해서 등록할 필요 없이 Laravel이 한 번에 등록할 수 있습니다. `Resource`에 리소스 이름과 각 동작의 [handlers](handlers.md)를 전달하세요.

```go
import (
	"go.laravel.com/routing"

	"app/handlers/photos"
)

route.Resource("photos", routing.Resource{
	Index:   photos.Index,
	Create:  photos.Create,
	Store:   photos.Store,
	Show:    photos.Show,
	Edit:    photos.Edit,
	Update:  photos.Update,
	Destroy: photos.Destroy,
})
```

<!-- Each field you set gets its action's route and name: -->
설정한 각 필드에 해당 동작의 라우트와 이름이 지정됩니다.

<!--
| Field | Method | URI | Route name |
| --- | --- | --- | --- |
| `Index` | `GET` | `/photos` | `photos.index` |
| `Create` | `GET` | `/photos/create` | `photos.create` |
| `Store` | `POST` | `/photos` | `photos.store` |
| `Show` | `GET` | `/photos/{photo}` | `photos.show` |
| `Edit` | `GET` | `/photos/{photo}/edit` | `photos.edit` |
| `Update` | `PUT` or `PATCH` | `/photos/{photo}` | `photos.update` |
| `Destroy` | `DELETE` | `/photos/{photo}` | `photos.destroy` |
-->
| 필드 | 메서드 | URI | 라우트 이름 |
| --- | --- | --- | --- |
| `Index` | `GET` | `/photos` | `photos.index` |
| `Create` | `GET` | `/photos/create` | `photos.create` |
| `Store` | `POST` | `/photos` | `photos.store` |
| `Show` | `GET` | `/photos/{photo}` | `photos.show` |
| `Edit` | `GET` | `/photos/{photo}/edit` | `photos.edit` |
| `Update` | `PUT` 또는 `PATCH` | `/photos/{photo}` | `photos.update` |
| `Destroy` | `DELETE` | `/photos/{photo}` | `photos.destroy` |

<!-- A field that you leave out gets no route. For example, an API that only lists and shows photos sets `Index` and `Show`. -->
생략한 필드에는 라우트가 생성되지 않습니다. 예를 들어 사진 목록과 상세 정보만 제공하는 API는 `Index`와 `Show`만 설정합니다.

<!-- The routes are ordinary routes, so their handlers may find the photo as a [model](#models-in-route-parameters). `model.FromRoute` finds the photo by the `{photo}` parameter, or returns an error that responds with a `404`, and you may link to the route with the model itself: -->
일반 라우트와 같으므로 핸들러는 사진을 [model](#models-in-route-parameters)로 조회할 수 있습니다. `model.FromRoute`는 `{photo}` 파라미터로 사진을 찾습니다. 찾지 못하면 `404` 응답에 해당하는 오류를 반환합니다. 모델 자체를 사용해 이 라우트에 링크할 수도 있습니다.

```go
// handlers/photos/photos.go
func Show(r *web.Request) *web.Response {
	photo, err := model.FromRoute[models.Photo](r)
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(photo.Title)
}
```

```go
link, err := urls.Route(r, "photos.show", &photo) // http://localhost/photos/42
```

<!-- The parameter is the singular of the resource's name, with dashes written as underscores. So `photos` has `{photo}`, and `blog-posts` has `{blog_post}`, which a handler reads with `r.PathValue("blog_post")`. If you'd like another name, set the `Parameter` field: -->
파라미터 이름은 리소스 이름을 단수형으로 바꾸고 하이픈을 밑줄로 바꾼 값입니다. 따라서 `photos`에는 `{photo}`, `blog-posts`에는 `{blog_post}`가 사용됩니다. 핸들러는 `r.PathValue("blog_post")`로 값을 읽습니다. 다른 이름을 쓰려면 `Parameter` 필드를 설정하세요.

```go
route.Resource("categories", routing.Resource{
	Show:      categories.Show,
	Parameter: "slug",
})
```

<!-- To give a resource a prefix or middleware, register the resource on a [group](#route-groups). -->
리소스에 접두사나 미들웨어를 적용하려면 해당 리소스를 [group](#route-groups)에 등록하세요.

<a name="nested-resources"></a>
<!-- ### Nested resources -->
### Nested resources

<!-- Some resources only make sense inside another one. For example, every comment in a photo gallery is posted on a photo. You'd list the comments on photo 42 at `/photos/42/comments`, and show a single comment at `/photos/42/comments/7`. To nest a resource like this, register it on a group with the parent's path as its prefix and a [name prefix](#route-name-prefixes). The comment handlers then read both the `photo` and `comment` parameters: -->
다른 리소스 안에서만 의미가 있는 리소스도 있습니다. 예를 들어 사진 갤러리에서 댓글은 항상 특정 사진에 달립니다. 사진 42의 댓글 목록은 `/photos/42/comments`, 댓글 하나는 `/photos/42/comments/7`에 표시할 수 있습니다. 이런 리소스를 중첩하려면 상위 경로를 접두사로 지정하고 [name prefix](#route-name-prefixes)를 설정한 그룹에 등록하세요. 댓글 핸들러는 `photo`와 `comment` 파라미터를 모두 읽을 수 있습니다.

```go
route.Prefix("/photos/{photo}").Name("photos.").Resource("comments", routing.Resource{
	Index: comments.Index, // GET /photos/{photo}/comments, named photos.comments.index.
	Store: comments.Store,
	Show:  comments.Show, // GET /photos/{photo}/comments/{comment}, named photos.comments.show.
})
```

<!-- Once a comment exists, its own ID is often enough to find it, without the photo's ID in front. If you'd like shorter URIs in that case, register the actions on a single comment as a resource of their own. The routes for listing and storing comments stay under the photo, because they need to know which photo the comments belong to: -->
이미 존재하는 댓글은 앞에 사진 ID가 없어도 댓글 ID만으로 찾을 수 있는 경우가 많습니다. 이때 URI를 짧게 하려면 개별 댓글에 대한 동작을 별도 리소스로 등록하세요. 댓글 목록 조회 및 저장 라우트는 어느 사진에 달린 댓글인지 알아야 하므로 사진 아래에 둡니다.

```go
route.Prefix("/photos/{photo}").Name("photos.").Resource("comments", routing.Resource{
	Index: comments.Index, // GET /photos/{photo}/comments
	Store: comments.Store, // POST /photos/{photo}/comments
})

route.Resource("comments", routing.Resource{
	Show:    comments.Show,    // GET /comments/{comment}
	Update:  comments.Update,  // PUT /comments/{comment}
	Destroy: comments.Destroy, // DELETE /comments/{comment}
})
```

<a name="singleton-resources"></a>
<!-- ### Singleton resources -->
### Singleton resources

<!-- Some resources aren't a list of things. Each user has exactly one profile, so there's no need for an ID in its URIs: `/profile` shows the signed-in user's profile, and `/profile/edit` shows the form to change it. To register a resource like this, call `Singleton`. A singleton may have any action except `Index`, because there's only one of it to list: -->
모든 리소스가 여러 항목의 목록을 이루는 것은 아닙니다. 사용자는 프로필을 하나만 가지므로 URI에 ID를 넣을 필요가 없습니다. `/profile`은 로그인한 사용자의 프로필을, `/profile/edit`은 수정 폼을 보여 줍니다. 이런 리소스는 `Singleton`으로 등록하세요. 나열할 대상이 하나뿐이므로 싱글턴은 `Index`를 제외한 모든 동작을 사용할 수 있습니다.

```go
route.Singleton("profile", routing.Singleton{
	Show:   profile.Show,   // GET /profile, named profile.show.
	Edit:   profile.Edit,   // GET /profile/edit
	Update: profile.Update, // PUT or PATCH /profile
})
```

<!-- A singleton may also belong to another resource. For example, each user has one avatar at `/users/{user}/avatar`: -->
싱글턴이 다른 리소스에 속할 수도 있습니다. 예를 들어 사용자마다 `/users/{user}/avatar`에 아바타 하나가 있을 수 있습니다.

```go
route.Prefix("/users/{user}").Name("users.").Singleton("avatar", routing.Singleton{
	Show:   avatars.Show, // GET /users/{user}/avatar, named users.avatar.show.
	Update: avatars.Update,
})
```

<a name="resource-middleware"></a>
<!-- ### Middleware on some actions -->
### Middleware on some actions

<!-- Sometimes only some of a resource's actions need a middleware. Each action is an ordinary route, so you may register some actions through one router and the rest through another. In this example, any signed-in user may list and show photos, but only a user who has [verified their email address](verification.md#requiring-a-verified-email) may store, change, or delete one: -->
리소스 동작 중 일부에만 미들웨어가 필요한 경우도 있습니다. 각 동작은 일반 라우트이므로 일부 동작은 한 라우터로, 나머지는 다른 라우터로 등록할 수 있습니다. 다음 예제에서 로그인한 사용자는 누구나 사진 목록과 상세 정보를 볼 수 있지만 사진을 저장하거나 수정하거나 삭제하려면 [verified their email address](verification.md#requiring-a-verified-email) 절차를 마쳐야 합니다.

```go
signedIn := route.Middleware(auth.Authenticate{})

signedIn.Resource("photos", routing.Resource{
	Index: photos.Index,
	Show:  photos.Show,
})

signedIn.Middleware(auth.RequireVerifiedEmail{}).Resource("photos", routing.Resource{
	Store:   photos.Store,
	Update:  photos.Update,
	Destroy: photos.Destroy,
})
```

<!-- Every route keeps its conventional path and name (`photos.store`, for example). To keep some actions from running one of the group's middleware, register those actions on a router from `Without`. -->
모든 라우트는 관례에 따른 경로와 이름(예: `photos.store`)을 유지합니다. 일부 액션에서 그룹의 미들웨어 중 하나가 실행되지 않도록 하려면 `Without`의 라우터에 해당 액션을 등록하세요.

<a name="fallback-routes"></a>
<!-- ## Fallback routes -->
## Fallback routes

<!-- Without a fallback, a request that matches no route gets a `404` page. The `Fallback` method defines a route that handles those requests instead: -->
폴백이 없으면 일치하는 라우트가 없는 요청에 `404` 페이지를 반환합니다. `Fallback` 메서드로 이러한 요청을 처리할 라우트를 정의할 수 있습니다.

```go
route.Fallback(pages.NotFound)
```

<!-- New applications end `routes/web.go` with a fallback that returns `web.Abort(http.StatusNotFound)`. A fallback in `routes/web.go` runs the `web` middleware group like the file's other routes, so unknown pages render as your Inertia [error page](inertia.md#error-pages). A fallback handles only paths under its group's prefix. For example, a fallback registered on `route.Prefix("/v2")` handles unknown paths under `/v2`, and the fallback at the end of `routes/web.go` handles everything else. You don't need to write an API fallback yourself: Laravel already answers unknown paths under `/api` with a JSON `404`. -->
새 애플리케이션의 `routes/web.go`는 `web.Abort(http.StatusNotFound)`을 반환하는 폴백으로 끝납니다. `routes/web.go`의 폴백은 해당 파일의 다른 라우트와 마찬가지로 `web` 미들웨어 그룹을 실행하므로, 알 수 없는 페이지는 Inertia [error page](inertia.md#error-pages)로 렌더링됩니다. 폴백은 해당 그룹의 접두사 아래에 있는 경로만 처리합니다. 예를 들어 `route.Prefix("/v2")`에 등록된 폴백은 `/v2` 아래의 알 수 없는 경로를 처리하고, `routes/web.go` 끝의 폴백은 나머지 모든 경로를 처리합니다. API 폴백을 직접 작성할 필요는 없습니다. Laravel이 이미 `/api` 아래의 알 수 없는 경로에 JSON `404`으로 응답합니다.

<!-- A fallback handles `GET` and `HEAD` requests. Any other request to an unknown path, such as a form posted to a page that doesn't exist, gets a `404` without running the fallback or its middleware. That way, a `POST` to a missing page gets a `404` rather than a `403` from CSRF protection. Under `/api`, that `404` is JSON too. -->
폴백은 `GET` 및 `HEAD` 요청을 처리합니다. 존재하지 않는 페이지에 폼을 전송하는 경우처럼 알 수 없는 경로에 대한 그 밖의 요청에는 폴백이나 해당 미들웨어를 실행하지 않고 `404`을 반환합니다. 따라서 존재하지 않는 페이지에 대한 `POST` 요청에는 CSRF 보호에 따른 `403` 대신 `404`을 반환합니다. `/api` 아래에서는 이 `404`도 JSON 형식입니다.

<!-- Before a request reaches your fallback, Laravel serves a matching file from your application's `public` directory, if there is one. For example, a request for `/robots.txt` gets `public/robots.txt`. -->
요청이 폴백에 도달하기 전에 Laravel은 애플리케이션의 `public` 디렉터리에 일치하는 파일이 있으면 해당 파일을 제공합니다. 예를 들어 `/robots.txt` 요청에는 `public/robots.txt`을 반환합니다.

<a name="form-method-spoofing"></a>
<!-- ## Form method spoofing -->
## Form method spoofing

<!-- HTML forms can only send `GET` and `POST` requests. To call a `PUT`, `PATCH`, or `DELETE` route from a form, add a hidden `_method` field. Laravel uses the field's value as the request's method. In a view, `methodField` writes the field for you: -->
HTML 폼은 `GET`과 `POST` 요청만 보낼 수 있습니다. 폼에서 `PUT`, `PATCH` 또는 `DELETE` 라우트를 호출하려면 숨겨진 `_method` 필드를 추가하세요. Laravel은 필드 값을 요청 메서드로 사용합니다. 뷰에서는 `methodField`가 이 필드를 작성해 줍니다.

```html
<form action="/photos/7" method="POST">
    {{methodField "DELETE"}}
    {{csrfField}}

    <button>Delete photo</button>
</form>
```

<!-- In a form that uploads files, put the `_method` field before your file inputs, because Laravel only looks for the field at the start of the body. [Inertia](inertia.md) and other JavaScript clients send real `PUT`, `PATCH`, and `DELETE` requests, so they don't need `_method`. -->
파일을 업로드하는 폼에서는 Laravel이 본문 시작 부분에서만 `_method` 필드를 찾으므로 파일 입력보다 앞에 두세요. [Inertia](inertia.md)와 다른 JavaScript 클라이언트는 실제 `PUT`, `PATCH`, `DELETE` 요청을 보낼 수 있으므로 `_method` 필드가 필요 없습니다.

<a name="accessing-the-current-route"></a>
<!-- ## Accessing the current route -->
## Accessing the current route

<!-- Sometimes code other than the handler needs to know which route matched, such as a [middleware](middleware.md) that only applies to some pages. A route middleware reads a domain or path parameter with `r.PathValue`, as a handler does, and gets `""` when the route has no such parameter: -->
일부 페이지에만 적용하는 [middleware](middleware.md)처럼 핸들러 외부에서도 어떤 라우트가 일치했는지 알아야 할 때가 있습니다. 라우트 미들웨어도 핸들러와 마찬가지로 `r.PathValue`로 도메인이나 경로 파라미터를 읽습니다. 해당 파라미터가 없으면 `""`를 받습니다.

```go
if account := r.PathValue("account"); account != "" {
	slog.InfoContext(r, "Serving an account page", "account", account)
}
```

<!-- `r.Route()` returns the route that matched the request. Its fields hold the route's name, URI, domain, methods, and handler: -->
`r.Route()`는 요청과 일치한 라우트를 반환합니다. 필드에는 라우트 이름, URI, 도메인, 메서드, 핸들러가 들어 있습니다.

```go
current := r.Route()

current.Name    // "users.show"
current.URI     // "/users/{user}"
current.Handler // "app/handlers/users.Show"
```

<!-- To check the route's name against one or more patterns, call `r.RouteIs`. A `*` in a pattern stands for any text: -->
하나 이상의 패턴과 라우트 이름을 비교하려면 `r.RouteIs`를 호출하세요. 패턴에서 `*`는 임의의 텍스트를 뜻합니다.

```go
if r.RouteIs("admin.*") {
	// ...
}
```

<!-- [Global middleware](middleware.md#global-middleware) runs before routing, so `r.Route()` returns an empty route there. Route middleware and handlers see the route that matched. -->
[Global middleware](middleware.md#global-middleware)는 라우팅 전에 실행되므로 그 안에서 `r.Route()`를 호출하면 빈 라우트가 반환됩니다. 라우트 미들웨어와 핸들러에서는 일치한 라우트를 확인할 수 있습니다.

<a name="request-limits"></a>
<!-- ## Request limits -->
## Request limits

<!-- A server that accepts request bodies of any size lets one client fill its memory or disk. So Laravel limits every request body, and responds with a `413 Content Too Large` when a request goes over a limit: -->
크기에 제한 없이 요청 본문을 허용하는 서버는 클라이언트 하나가 메모리나 디스크를 가득 채울 수 있게 합니다. 따라서 Laravel은 모든 요청 본문에 제한을 적용하고, 요청이 제한을 초과하면 `413 Content Too Large`로 응답합니다:

<!--
| Limit | Default | What it limits |
| --- | --- | --- |
| `Body` | 2 MiB | The size of a JSON or form body, plus a cumulative JSON key budget of ten times `Body` (20 MiB by default). |
| `Uploads` | 16 MiB | The size of a multipart body, including its files. |
| `Fields` | 1000 | The number of fields in a JSON body, form body, or query string. |
| `Files` | 20 | The number of files in a body. |
-->
| 제한 | 기본값 | 제한 대상 |
| --- | --- | --- |
| `Body` | 2 MiB | JSON 또는 폼 본문의 크기와, `Body`의 10배인 누적 JSON 키 허용량(기본값 20 MiB). |
| `Uploads` | 16 MiB | 파일을 포함한 멀티파트 본문의 크기. |
| `Fields` | 1000 | JSON 본문, 폼 본문 또는 쿼리 문자열의 필드 수. |
| `Files` | 20 | 본문에 포함된 파일 수. |

<!-- The defaults suit most routes, but some routes need more room, like a video upload. Call `Limits` on that route to raise its limit, and the rest of your application keeps the defaults. Pass `web.NoLimit` to remove a limit on a route that streams its own request body: -->
기본값은 대부분의 라우트에 적합하지만, 동영상 업로드처럼 더 큰 한도가 필요한 라우트도 있습니다. 해당 라우트에서 `Limits`를 호출하면 한도를 높일 수 있으며, 애플리케이션의 나머지 부분은 기본값을 유지합니다. 요청 본문을 직접 스트리밍하는 라우트의 한도를 없애려면 `web.NoLimit`를 전달하세요:

```go
import "go.laravel.com/web"

route.Post("/videos", videos.Store).Limits(web.Limits{Uploads: 512 << 20})
route.Post("/streams", streams.Ingest).Limits(web.Limits{Body: web.NoLimit})
```

<!-- You may also call `Limits` on a router (`route.Prefix("/imports").Limits(...)`) to change the limits of every route in the group. A field that you leave at zero keeps the limit the route already had. To change the default number of fields and files for your whole application, set `SERVER_MAX_INPUT_VARS` and `SERVER_MAX_FILE_UPLOADS` in your `.env` file. -->
라우터(`route.Prefix("/imports").Limits(...)`)에서 `Limits`를 호출하여 그룹에 속한 모든 라우트의 한도를 변경할 수도 있습니다. 필드를 0으로 두면 해당 라우트의 기존 한도가 유지됩니다. 애플리케이션 전체의 기본 필드 수와 파일 수를 변경하려면 `.env` 파일에서 `SERVER_MAX_INPUT_VARS`와 `SERVER_MAX_FILE_UPLOADS`를 설정하세요.

<a name="timeouts"></a>
<!-- ## Timeouts -->
## Timeouts

<!-- A handler that waits forever on a slow query holds a connection open, and enough of them leave no room for other visitors. So each route has 30 seconds to answer. If a route takes longer, the visitor gets a `503 Service Unavailable`, and Laravel reports an error that names the route. -->
느린 쿼리를 무한정 기다리는 핸들러는 연결을 열린 상태로 유지하며, 이런 핸들러가 많아지면 다른 방문자를 위한 여유가 없어집니다. 따라서 각 라우트에는 응답할 시간이 30초 주어집니다. 라우트가 이보다 오래 걸리면 방문자는 `503 Service Unavailable` 응답을 받고, Laravel은 해당 라우트의 이름이 포함된 오류를 보고합니다.

<!-- Some routes need more time, like one that builds a large report. Call `Timeout` on a route or a group to change its timeout. A timeout of zero lets the route take as long as it needs: -->
대용량 보고서를 생성하는 라우트처럼 시간이 더 필요한 라우트도 있습니다. 라우트나 그룹에서 `Timeout`를 호출하여 타임아웃을 변경하세요. 타임아웃을 0으로 설정하면 라우트가 필요한 만큼 시간을 사용할 수 있습니다:

```go
import "time"

route.Post("/reports", reports.Store).Timeout(2 * time.Minute)

exports := route.Prefix("/exports").Timeout(5 * time.Minute)
```

<!-- The timeout covers the route's middleware and handler, but not sending the response, so a [streamed response](responses.md#streamed-responses) or a large download may keep going past it. -->
제한 시간은 라우트 미들웨어와 핸들러에 적용됩니다. 응답 전송에는 적용되지 않으므로 [streamed response](responses.md#streamed-responses)나 대용량 다운로드는 제한 시간이 지난 뒤에도 계속될 수 있습니다.

<!--
> [!WARNING]
> At the deadline, Laravel answers the visitor and cancels the [request's context](context.md#when-a-request-ends), but it can't stop your handler. Pass `r` to every query and HTTP call, so their work stops too.
-->
> [!WARNING]
> 제한 시간에 도달하면 Laravel은 방문자에게 응답하고 [request's context](context.md#when-a-request-ends)를 취소하지만, 핸들러를 중지할 수는 없습니다. 모든 쿼리와 HTTP 호출에 `r`를 전달하여 해당 작업도 중지되도록 하세요.

<a name="cors"></a>
<!-- ## CORS -->
## CORS

<!-- When JavaScript on another origin calls your application, such as a single-page app on `app.example.com` calling your API, the browser first asks whether you allow it. Laravel's `HandleCORS` middleware answers these cross-origin resource sharing (CORS) requests for you. By default, any origin may call the paths under `/api`, and no other paths. -->
`app.example.com`에서 실행되는 단일 페이지 앱이 API를 호출하는 경우처럼 다른 출처의 JavaScript가 애플리케이션을 호출할 때 브라우저는 먼저 허용 여부를 확인합니다. Laravel의 `HandleCORS` 미들웨어가 이러한 출처 간 리소스 공유(CORS) 요청에 응답합니다. 기본 설정에서는 모든 출처가 `/api` 아래의 경로만 호출할 수 있습니다.

<!-- To change who may call your application, replace the middleware in the `Middleware` option of `bootstrap/app.go`. This example allows only `https://app.example.com`, lets its requests carry cookies, and lets browsers remember the answer for an hour: -->
호출을 허용할 출처를 바꾸려면 `bootstrap/app.go`의 `Middleware` 옵션에서 미들웨어를 교체하세요. 다음 예제는 `https://app.example.com`만 허용하며 해당 출처의 요청에 쿠키를 포함하도록 합니다. 브라우저는 응답을 한 시간 동안 기억할 수 있습니다.

```go
import (
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.HandleCORS{
		Paths:            []string{"api/*"},
		AllowedOrigins:   []string{"https://app.example.com"},
		AllowCredentials: true,
		MaxAge:           time.Hour,
	})
},
```

<!-- These are the settings `HandleCORS` takes: -->
`HandleCORS`에서 받는 설정은 다음과 같습니다:

<!--
| Field | What it allows | When empty |
| --- | --- | --- |
| `Paths` | The paths that answer other origins, where `*` stands for any text | `api/*` |
| `AllowedOrigins` | The origins that may call your application (for example, `https://*.example.com`) | Every origin, unless you set `AllowedOriginPatterns` |
| `AllowedOriginPatterns` | Regular expressions for other origins that may call your application | None |
| `AllowedMethods` | The methods other origins may use | Every method |
| `AllowedHeaders` | The request headers other origins may send | Every header |
| `ExposedHeaders` | The response headers their JavaScript may read | None |
| `MaxAge` | How long a browser may remember a preflight's answer | The browser's default |
| `AllowCredentials` | Whether requests may carry the visitor's cookies | `false` |
-->
| 필드 | 허용하는 항목 | 비어 있을 때 |
| --- | --- | --- |
| `Paths` | 다른 출처에 응답하는 경로. `*`는 임의의 텍스트를 나타냅니다 | `api/*` |
| `AllowedOrigins` | 애플리케이션을 호출할 수 있는 출처(예: `https://*.example.com`) | `AllowedOriginPatterns`를 설정하지 않으면 모든 출처 |
| `AllowedOriginPatterns` | 애플리케이션을 호출할 수 있는 다른 출처에 대한 정규 표현식 | 없음 |
| `AllowedMethods` | 다른 출처에서 사용할 수 있는 메서드 | 모든 메서드 |
| `AllowedHeaders` | 다른 출처에서 보낼 수 있는 요청 헤더 | 모든 헤더 |
| `ExposedHeaders` | 해당 JavaScript에서 읽을 수 있는 응답 헤더 | 없음 |
| `MaxAge` | 브라우저가 프리플라이트 요청의 응답을 기억할 수 있는 시간 | 브라우저의 기본값 |
| `AllowCredentials` | 요청에 방문자의 쿠키를 포함할 수 있는지 여부 | `false` |

<!-- When you need to allow origins that follow a pattern a `*` can't express (like a preview deployment for each pull request at `https://pr-42.preview.example.com`), list a regular expression for them in `AllowedOriginPatterns`. Laravel allows an origin when the expression matches any part of it, so start the expression with `^` and end it with `$` to match the whole origin: -->
`*`로 표현할 수 없는 패턴을 따르는 출처(예: `https://pr-42.preview.example.com`에 있는 각 풀 리퀘스트의 미리보기 배포)를 허용해야 한다면, 해당 출처에 대한 정규식을 `AllowedOriginPatterns`에 나열하세요. Laravel은 정규식이 출처의 어느 부분과든 일치하면 해당 출처를 허용하므로, 출처 전체와 일치하도록 정규식을 `^`로 시작하고 `$`로 끝내세요:

```go
m.Replace(middleware.HandleCORS{
	AllowedOrigins: []string{"https://app.example.com"},
	AllowedOriginPatterns: []*regexp.Regexp{
		regexp.MustCompile(`^https://pr-\d+\.preview\.example\.com$`),
	},
})
```

<!-- If you set `AllowCredentials`, also list the origins you trust in `AllowedOrigins` or `AllowedOriginPatterns`. Otherwise, any site may call your application as the signed-in visitor. -->
`AllowCredentials`를 설정한다면 신뢰하는 출처를 `AllowedOrigins` 또는 `AllowedOriginPatterns`에도 지정하세요. 지정하지 않으면 어느 사이트든 로그인한 방문자의 권한으로 애플리케이션을 호출할 수 있습니다.

<a name="the-health-route"></a>
<!-- ## The health route -->
## The health route

<!-- Load balancers, container platforms, and uptime monitors ask your application whether it's up before they send it traffic. New applications answer them at `/up`, which the `Health` option sets in `bootstrap/app.go`: -->
로드 밸런서, 컨테이너 플랫폼, 가동 상태 모니터는 트래픽을 보내기 전에 애플리케이션이 실행 중인지 확인합니다. 새 애플리케이션은 `/up`에서 응답합니다. 이 경로는 `bootstrap/app.go`에서 `Health` 옵션으로 설정합니다.

```go
Routes: laravel.Routes{
	Web:    routes.Web,
	Health: "/up",
},
```

<!-- The health route answers `GET` requests with a `200` before any middleware runs, so a check needs no session and works on any host. If you'd rather have no health route, leave `Health` empty. -->
상태 확인 라우트는 미들웨어를 실행하기 전에 `GET` 요청에 `200`으로 응답합니다. 따라서 세션 없이 모든 호스트에서 확인할 수 있습니다. 상태 확인 라우트가 필요 없다면 `Health`를 비워 두세요.
