<!-- # URL Generation -->
# URL Generation

- [Introduction](#introduction)
- [Configuration](#configuration)
- [URLs for routes](#urls-for-routes)
    - [Route parameters](#route-parameters)
    - [Domain parameters](#domain-parameters)
    - [Models and your own types](#models-and-your-own-types)
- [URLs for paths](#urls-for-paths)
    - [Package assets](#package-assets)
- [The current URL](#the-current-url)
- [Signed URLs](#signed-urls)
    - [Validating signed route requests](#validating-signed-route-requests)
    - [Responding to invalid signed routes](#responding-to-invalid-signed-routes)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- The `urls` package provides functions for generating absolute URLs to your application's routes and paths. For example, when you build an API response that links to a post's comments, or send a customer an email with an unsubscribe link, `urls` builds the full URL using the right scheme and host. -->
`urls` 패키지는 애플리케이션 라우트와 경로의 절대 URL을 생성합니다. 게시물 댓글 링크가 있는 API 응답이나 구독 취소 링크가 있는 이메일을 만들 때 `urls`가 올바른 스킴과 호스트로 전체 URL을 구성합니다.

<!-- You may also generate signed URLs that protect route and query parameters from tampering, or expire automatically after a period of time. -->
라우트와 쿼리 파라미터의 변조를 막거나 일정 시간 후 자동 만료되는 서명 URL도 생성할 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Every function in the `urls` package takes a `context.Context` as its first argument, which tells Laravel where the URL is being built. During an HTTP request, pass `r`, and generated URLs use the scheme and host that the request arrived with. Outside of a request (in a [queued job](queues.md) or a [console command](console.md), for example), pass the `ctx` that Laravel gave the job or command, and Laravel uses the `APP_URL` environment variable instead. Make sure to set `APP_URL` to your application's public URL in production so links sent from background jobs don't point to `http://localhost`: -->
`urls` 패키지의 모든 함수는 첫 번째 인수로 `context.Context`을 받으며, 이를 통해 Laravel은 URL이 생성되는 위치를 알 수 있습니다. HTTP 요청 중에는 `r`을 전달하면 생성되는 URL에 해당 요청의 스킴과 호스트가 사용됩니다. 요청 외부(예: [queued job](queues.md) 또는 [console command](console.md))에서는 Laravel이 작업이나 명령에 제공한 `ctx`을 전달하면 Laravel은 대신 `APP_URL` 환경 변수를 사용합니다. 백그라운드 작업에서 전송한 링크가 `http://localhost`을 가리키지 않도록 프로덕션에서는 반드시 `APP_URL`을 애플리케이션의 공개 URL로 설정하세요:

```ini
APP_URL=https://example.com
```

<a name="urls-for-routes"></a>
<!-- ## URLs for routes -->
## URLs for routes

<!-- You may generate a URL to any of your application's [named routes](routing.md#named-routes) by passing the route's name to `urls.Route`. Because links name the route rather than repeating its path, every generated URL updates automatically if you change the route's path later. -->
[named routes](routing.md#named-routes)의 이름을 `urls.Route`에 전달해 URL을 만들 수 있습니다. 경로를 반복하지 않고 이름을 사용하므로 나중에 경로를 바꾸면 생성되는 URL도 자동으로 바뀝니다.

<!-- For example, given a route registered as `route.Get("/users/{user}", users.Show).Name("users.show")`, a handler may generate the URL for user `1` like this: -->
예를 들어 `route.Get("/users/{user}", users.Show).Name("users.show")` 라우트에서 사용자 `1`의 URL은 다음과 같이 만듭니다.

```go
package users

import (
	"go.laravel.com/urls"
	"go.laravel.com/web"
)

func Store(r *web.Request) *web.Response {
	link, err := urls.Route(r, "users.show", 1) // "http://example.com/users/1"
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(map[string]string{"url": link})
}
```

<!-- `urls.Route` returns an error when no route has the name or a required parameter is missing. Pass the error to `web.Fail`, and Laravel responds with a `500` and [reports the error](errors.md). -->
`urls.Route`은 해당 이름의 라우트가 없거나 필수 매개변수가 누락된 경우 오류를 반환합니다. 이 오류를 `web.Fail`에 전달하면 Laravel은 `500`로 응답하고 [reports the error](errors.md).

<!-- In a template, pass the route's name and parameters to `route` instead (`{{route "users.show" "user" .ID}}`). To learn more about generating links in views, check out the templates guide's section on [URLs](templates.md#urls). If you'd like to redirect the user to a route from a handler, return [`web.RedirectRoute`](responses.md#redirecting-to-routes), which accepts the same parameters. -->
템플릿에서는 대신 라우트의 이름과 매개변수를 `route`에 전달하세요(`{{route "users.show" "user" .ID}}`). 뷰에서 링크를 생성하는 방법을 자세히 알아보려면 템플릿 가이드의 [URLs](templates.md#urls) 섹션을 확인하세요. 핸들러에서 사용자를 라우트로 리디렉션하려면 동일한 매개변수를 받는 [`web.RedirectRoute`](responses.md#redirecting-to-routes)을 반환하세요.

<a name="route-parameters"></a>
<!-- ### Route parameters -->
### Route parameters

<!-- For a route with one parameter, you may pass the value alone or give both the name and value. To pass several IDs, give each parameter's name followed by its value. Any extra names become query string parameters: -->
파라미터가 하나인 라우트에는 값만 전달하거나 이름과 값을 함께 전달할 수 있습니다. 여러 ID를 전달하려면 각 파라미터의 이름 다음에 값을 지정합니다. 추가로 지정한 이름은 쿼리 문자열 파라미터가 됩니다:

```go
urls.Route(r, "home")                                   // "http://example.com"
urls.Route(r, "users.show", 1)                          // "http://example.com/users/1"
urls.Route(r, "users.show", "user", 1)                  // "http://example.com/users/1"
urls.Route(r, "comments.show", "post", 1, "comment", 2) // "http://example.com/posts/1/comments/2"

// "http://example.com/users?page=2"
urls.Route(r, "users.index", "page", 2)

// "http://example.com/users/1?tab=posts"
urls.Route(r, "users.show", "user", 1, "tab", "posts")
```

<!-- If you already have the models, you may pass them directly. For example, to link to `/posts/{post}/comments/{comment}`, pass a `Post` and a `Comment`. Laravel matches the snake-case name of each model type to a parameter in the domain or path, so you may pass the models in either order: -->
모델이 이미 있다면 직접 전달할 수 있습니다. 예를 들어 `/posts/{post}/comments/{comment}`에 연결하려면 `Post`와 `Comment`를 전달합니다. Laravel은 각 모델 타입의 스네이크 케이스 이름을 도메인 또는 경로의 파라미터와 매칭하므로 모델을 어떤 순서로든 전달할 수 있습니다:

```go
link, err := urls.Route(r, "comments.show", &post, &comment)
```

<!-- If two models match the same parameter or a model matches none, `urls.Route` returns an error. You may always name the parameters explicitly, either in pairs or in a single `urls.Params` map: -->
두 모델이 같은 파라미터와 매칭되거나 모델이 어떤 파라미터와도 매칭되지 않으면 `urls.Route`이 오류를 반환합니다. 파라미터는 항상 이름과 값의 쌍으로 지정하거나 하나의 `urls.Params` 맵에서 명시적으로 지정할 수 있습니다:

```go
link, err := urls.Route(r, "comments.show", "post", &post, "comment", &comment)

link, err = urls.Route(r, "comments.show", urls.Params{
	"post":    &post,
	"comment": &comment,
})
```

<!-- A map is also useful when you decide which parameters to include as you build the link. For example, you may want to keep a search filter only when the user entered one: -->
링크를 생성하면서 포함할 파라미터를 결정할 때도 맵이 유용합니다. 예를 들어 사용자가 검색 필터를 입력한 경우에만 이를 유지할 수 있습니다:

```go
params := urls.Params{"page": 2}
if filters.Search != "" {
	params["search"] = filters.Search
}

link, err := urls.Route(r, "users.index", params)
```

<!-- To omit trailing [optional parameters](routing.md#optional-parameters), leave them out or pass an empty string. Because `r.PathValue` returns `""` for a parameter the request left out, you may forward the values your handler received directly to `urls.Route`. For a route at `/archive/{year?}/{month?}`: -->
끝의 [optional parameters](routing.md#optional-parameters)를 생략하려면 전달하지 않거나 빈 문자열을 전달하세요. `r.PathValue`는 생략한 파라미터에 `""`를 반환하므로 받은 값을 그대로 `urls.Route`에 전달할 수 있습니다. `/archive/{year?}/{month?}` 라우트의 예입니다.

```go
urls.Route(r, "archive")                            // "http://example.com/archive"
urls.Route(r, "archive", "year", 2026, "month", 10) // "http://example.com/archive/2026/10"

// For a request to /archive/2026: "http://example.com/archive/2026"
urls.Route(r, "archive", "year", r.PathValue("year"), "month", r.PathValue("month"))
```

<a name="domain-parameters"></a>
<!-- ### Domain parameters -->
### Domain parameters

<!-- When a route is defined inside a [domain group](routing.md#domain-routing), `urls.Route` builds the URL's host from that domain. Pass the domain parameters along with the path parameters. Laravel never takes them from the current request. -->
라우트가 [domain group](routing.md#domain-routing) 내부에 정의되어 있으면 `urls.Route`은 해당 도메인을 사용해 URL의 호스트를 생성합니다. 도메인 파라미터를 경로 파라미터와 함께 전달합니다. Laravel은 현재 요청에서 도메인 파라미터를 가져오지 않습니다.

<!-- For example, given a route named `users.show` at `/users/{user}` inside an `{account}.example.com` group: -->
예를 들어 `{account}.example.com` 그룹의 `/users/{user}`에 `users.show` 라우트가 있다면 다음과 같습니다.

```go
// "http://acme.example.com/users/42"
urls.Route(r, "users.show", "account", "acme", "user", 42)
```

<a name="models-and-your-own-types"></a>
<!-- ### Models and your own types -->
### Models and your own types

<!-- Since you'll often generate links for a [model](models.md), you may pass the model itself, or a pointer to it, as a route parameter. Laravel fills the parameter with the model's ID, the column its [`RouteKeyName` method](models.md#finding-a-model-from-a-route) returns, or the specific column named in the route's placeholder (like `slug` for `{post:slug}`). -->
[model](models.md)에 대한 링크를 자주 생성하게 되므로 모델 자체나 모델을 가리키는 포인터를 라우트 매개변수로 전달할 수 있습니다. Laravel은 모델의 ID, 모델의 [`RouteKeyName` method](models.md#finding-a-model-from-a-route)이 반환하는 열 또는 라우트의 플레이스홀더에 지정된 특정 열(예: `{post:slug}`의 `slug`)로 매개변수를 채웁니다.

<!-- For example, this API handler returns a post along with the URL to its comments: -->
예를 들어, 다음 API 핸들러는 게시물과 함께 해당 게시물의 댓글 URL을 반환합니다:

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/urls"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	// "http://example.com/posts/42/comments"
	comments, err := urls.Route(r, "posts.comments.index", &post)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{
		"title":        post.Title,
		"comments_url": comments,
	})
}
```

<!-- Strings, integers, and UUIDs all work as route parameters out of the box, because Laravel formats each value the way `fmt.Sprint` does. If you'd like to pass a type of your own (like a category enum), give the type a `String` method that returns the text the URL should hold: -->
Laravel은 각 값을 `fmt.Sprint`과 같은 방식으로 형식화하므로 문자열, 정수, UUID는 모두 별도 설정 없이 라우트 매개변수로 사용할 수 있습니다. 직접 정의한 타입(예: 카테고리 열거형)을 전달하려면 해당 타입에 URL에 들어갈 텍스트를 반환하는 `String` 메서드를 추가하세요:

```go
type Category int

const (
	Engineering Category = iota
	Design
	Product
)

func (c Category) String() string {
	return [...]string{"engineering", "design", "product"}[c]
}

// "http://example.com/articles/engineering"
link, err := urls.Route(r, "articles.category", Engineering)
```

<a name="urls-for-paths"></a>
<!-- ## URLs for paths -->
## URLs for paths

<!-- Sometimes you need an absolute URL for a path that has no named route, like a static file in your `public` directory. Pass the path to `urls.To`, and Laravel prepends your application's scheme and host. If you pass a full URL like `https://laravel.com`, `urls.To` returns it unchanged: -->
때로는 `public` 디렉터리의 정적 파일처럼 이름이 지정된 라우트가 없는 경로의 절대 URL이 필요할 수 있습니다. 경로를 `urls.To`에 전달하면 Laravel은 애플리케이션의 스킴과 호스트를 앞에 붙입니다. `https://laravel.com`와 같은 전체 URL을 전달하면 `urls.To`은 이를 변경 없이 반환합니다:

```go
import "go.laravel.com/urls"

link := urls.To(r, "/about") // "http://example.com/about"
```

<a name="package-assets"></a>
<!-- ### Package assets -->
### Package assets

<!-- A [package](packages.md#assets) may serve its own CSS, JavaScript, and images. To generate the URL for one of those files, call `view.VendorAsset` with the package's asset namespace and the file's path. Laravel appends a hash of the file to the query string so browsers automatically fetch a fresh copy whenever the file changes: -->
[package](packages.md#assets)는 자체 CSS, JavaScript, 이미지를 제공할 수 있습니다. `view.VendorAsset`에 자산 네임스페이스와 경로를 전달해 URL을 만드세요. Laravel이 쿼리에 파일 해시를 붙여 변경 시 브라우저가 새 사본을 받게 합니다.

```go
// "http://example.com/vendor/inspire/inspire.css?id=34b6aba934cd2bfe"
link := view.VendorAsset(r, "inspire", "inspire.css")
```

<a name="the-current-url"></a>
<!-- ## The current URL -->
## The current URL

<!-- To read the URL of the incoming request in a handler, call `r.FullURL`, or read the path from `r.URL.Path`. To read the last page the user visited, call `PreviousURL` on the [session](session.md), which returns `""` when the user hasn't visited another page yet: -->
핸들러에서 현재 URL은 `r.FullURL`, 경로는 `r.URL.Path`로 읽으세요. 마지막 방문 페이지는 [session](session.md)의 `PreviousURL`로 읽으며 아직 다른 페이지를 방문하지 않았으면 `""`를 반환합니다.

```go
func Show(r *web.Request) *web.Response {
	current := r.FullURL()                // "http://example.com/users?page=2"
	path := r.URL.Path                    // "/users"
	previous := r.Session().PreviousURL() // "http://example.com/dashboard"

	// ...
}
```

<!-- To learn more about building a link to the current page with query parameters added or removed, check out the requests guide's section on [request path, host, and method](requests.md#request-path-host-and-method). -->
현재 페이지의 쿼리 파라미터를 추가하거나 제거하는 링크는 [request path, host, and method](requests.md#request-path-host-and-method)를 참고하세요.

<a name="signed-urls"></a>
<!-- ## Signed URLs -->
## Signed URLs

<!-- Some links act on the user's behalf without asking them to log in, such as an unsubscribe link in a newsletter. Because the route is publicly accessible, you need to verify that nobody tampered with the user ID or other parameters in the URL. A signed URL appends a cryptographic `signature` hash to the query string so Laravel can detect if any part of the URL has been modified. -->
뉴스레터 구독 취소처럼 로그인 없이 사용자를 대신해 동작하는 링크도 있습니다. 공개 라우트이므로 사용자 ID나 파라미터가 변조되지 않았는지 확인해야 합니다. 서명 URL은 쿼리 문자열에 암호학적 `signature` 해시를 붙여 변경을 감지합니다.

<!-- To create a signed URL to a route, call `urls.SignedRoute`, which accepts the same parameters as `urls.Route`: -->
`urls.Route`와 같은 파라미터를 받는 `urls.SignedRoute`로 서명 URL을 만드세요.

```go
import "go.laravel.com/urls"

// "http://example.com/unsubscribe/1?signature=…"
link, err := urls.SignedRoute(r, "unsubscribe", 1)
```

<!-- If the link should expire after a period of time (like a temporary invoice download), use `urls.TemporarySignedRoute` with how long the link should work. If the link should instead stop working at a specific time (for example, a payment link that expires when the invoice falls due), use `urls.TemporarySignedRouteUntil` with that time: -->
일정 시간이 지난 후 링크가 만료되어야 하는 경우(예: 임시 청구서 다운로드), 링크의 유효 기간과 함께 `urls.TemporarySignedRoute`을 사용하세요. 특정 시각에 링크가 더 이상 작동하지 않아야 하는 경우(예: 청구서 납부 기한에 만료되는 결제 링크), 해당 시각과 함께 `urls.TemporarySignedRouteUntil`을 사용하세요:

```go
import "time"

download, err := urls.TemporarySignedRoute(r, "invoices.download", 30*time.Minute, 42)

payment, err := urls.TemporarySignedRouteUntil(r, "invoices.pay", invoice.DueAt, &invoice)
```

<!-- Laravel signs URLs using your application's `APP_KEY`, so signing fails if `APP_KEY` isn't set. Signed URLs also reserve the `signature` and `expires` query parameters, so avoid using those names for your own route or query parameters. -->
`APP_KEY`로 서명하므로 `APP_KEY`가 없으면 실패합니다. `signature`와 `expires` 쿼리 파라미터는 예약되어 있으므로 자체 라우트나 쿼리 파라미터로 사용하지 마세요.

<a name="validating-signed-route-requests"></a>
<!-- ### Validating signed route requests -->
### Validating signed route requests

<!-- To reject requests without a valid signature, assign the `ValidateSignature` [middleware](middleware.md#assigning-middleware-to-routes) to the route in `routes/web.go`. It responds with a `403` when the signature is missing, invalid, or expired: -->
유효한 서명 없는 요청을 거부하려면 `routes/web.go`에서 `ValidateSignature` [middleware](middleware.md#assigning-middleware-to-routes)를 할당하세요. 서명이 없거나 잘못되거나 만료되면 `403`을 반환합니다.

```go
import "go.laravel.com/middleware"

route.Get("/unsubscribe/{user}", newsletter.Unsubscribe).
	Name("unsubscribe").
	Middleware(middleware.ValidateSignature{})
```

<!-- If you'd rather verify the signature manually inside a handler, call `r.HasValidSignature`: -->
핸들러에서 직접 확인하려면 `r.HasValidSignature`를 호출하세요.

```go
func Unsubscribe(r *web.Request) *web.Response {
	if !r.HasValidSignature() {
		return web.Abort(http.StatusForbidden)
	}

	// Unsubscribe the user...

	return web.Redirect("/")
}
```

<!--
> [!WARNING]
> The signature covers the URL, not the request body. Read signed values from route parameters with `r.PathValue` or from the query string with `r.Query`, never from `r.Validate` or `r.Bind`.
-->
> [!WARNING]
> 서명은 요청 본문이 아닌 URL에 적용됩니다. 서명된 값은 `r.PathValue`를 사용하여 라우트 매개변수에서 읽거나 `r.Query`를 사용하여 쿼리 문자열에서 읽어야 하며, `r.Validate`나 `r.Bind`에서 읽어서는 안 됩니다.

<!-- Some email providers automatically append tracking parameters like `utm_source` to links in outgoing emails, which invalidates the signature. To allow specific query parameters on a single route, list them in the `Ignore` field of `ValidateSignature`: -->
일부 이메일 제공업체는 발신 이메일의 링크에 `utm_source`와 같은 추적 매개변수를 자동으로 추가하며, 이로 인해 서명이 무효화됩니다. 단일 라우트에서 특정 쿼리 매개변수를 허용하려면 `ValidateSignature`의 `Ignore` 필드에 해당 매개변수를 나열하세요:

```go
route.Get("/unsubscribe/{user}", newsletter.Unsubscribe).
	Name("unsubscribe").
	Middleware(middleware.ValidateSignature{Ignore: []string{"utm_source", "utm_campaign"}})
```

<!-- To ignore tracking parameters on every signed URL across your application, list them in the `APP_SIGNED_URL_IGNORE` environment variable instead. `r.HasValidSignature` ignores these parameters as well: -->
애플리케이션의 모든 서명 URL에서 추적 파라미터를 무시하려면 `APP_SIGNED_URL_IGNORE` 환경 변수에 지정하세요. `r.HasValidSignature`도 이를 무시합니다.

```ini
APP_SIGNED_URL_IGNORE=utm_source,utm_campaign,fbclid
```

<!-- Because ignored parameters aren't covered by the signature, anyone can modify them, so never trust their values. -->
무시한 파라미터는 서명 보호가 없어 누구나 변경할 수 있으므로 값을 신뢰하지 마세요.

<!-- If your application runs behind a load balancer that terminates TLS, [trust the load balancer](middleware.md#trusting-proxies). Otherwise every request appears to arrive over `http`, and a URL signed for `https` fails its signature check. -->
TLS를 종료하는 로드 밸런서 뒤에서 실행하면 [trust the load balancer](middleware.md#trusting-proxies) 설정으로 신뢰하세요. 그렇지 않으면 모든 요청이 `http`로 보여 `https` 서명 검증에 실패합니다.

<a name="responding-to-invalid-signed-routes"></a>
<!-- ### Responding to invalid signed routes -->
### Responding to invalid signed routes

<!-- When someone opens a signed link that has expired or been modified, Laravel responds with a `403` error page that says "This link has expired" or "Invalid signature". The error that the `ValidateSignature` middleware fails with wraps `urls.ErrExpired` for a temporary link that has run out, or `urls.ErrInvalidSignature` for a missing or invalid signature, so `errors.Is` tells the two apart. -->
누군가 만료되었거나 수정된 서명된 링크를 열면 Laravel은 "This link has expired" 또는 "Invalid signature"라는 메시지가 표시된 `403` 오류 페이지로 응답합니다. `ValidateSignature` 미들웨어가 실패할 때 발생하는 오류는 임시 링크가 만료된 경우 `urls.ErrExpired`를, 서명이 없거나 유효하지 않은 경우 `urls.ErrInvalidSignature`를 래핑하므로, `errors.Is`로 두 경우를 구분할 수 있습니다.

<!-- To render a custom response (offering to send a fresh link when one expires, for example), write a [`Render` function](errors.md#rendering-errors) in the `bootstrap` package and set it as `Render` in the `Errors` option of `bootstrap/app.go`: -->
사용자 정의 응답을 렌더링하려면(예를 들어 링크가 만료되면 새 링크 전송을 제안하는 응답), `bootstrap` 패키지에 [`Render` function](errors.md#rendering-errors)를 작성하고 이를 `bootstrap/app.go`의 `Errors` 옵션에서 `Render`로 설정하세요:

```go
package bootstrap

import (
	"errors"
	"net/http"

	"go.laravel.com/urls"
	"go.laravel.com/web"
)

func renderError(r *web.Request, err error) *web.Response {
	if errors.Is(err, urls.ErrExpired) {
		return web.Text("This link has expired. Please request a new one.").
			WithStatus(http.StatusForbidden)
	}

	return nil
}
```

<!-- Returning `nil` leaves every other error to Laravel. -->
`nil`을 반환하면 나머지 오류는 Laravel이 처리합니다.
