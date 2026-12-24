<!-- # Responses -->
# Responses

- [Introduction](#introduction)
- [Creating responses](#creating-responses)
    - [Text and JSON](#text-and-json)
    - [HTML](#html)
    - [Inertia](#inertia)
    - [Created and no content](#created-and-no-content)
    - [Status codes and headers](#status-codes-and-headers)
    - [Cookies](#cookies)
- [Redirects](#redirects)
    - [Redirecting to routes](#redirecting-to-routes)
    - [Redirecting with flashed session data](#redirecting-with-flashed-session-data)
    - [Redirecting to the intended page](#redirecting-to-the-intended-page)
    - [Redirect status codes](#redirect-status-codes)
- [Files](#files)
    - [File downloads](#file-downloads)
    - [File responses](#file-responses)
    - [Downloads of generated content](#downloads-of-generated-content)
- [Streamed responses](#streamed-responses)
    - [Streamed JSON responses](#streamed-json-responses)
    - [Event streams](#event-streams)
- [Responses of your own](#responses-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every route and handler in your application returns an HTTP response to send back to the user's browser or API client. In Laravel, every [handler](handlers.md) returns a `*web.Response`, and the `web` package has a function for each kind of response, including `web.JSON`, `web.View`, and `web.Redirect`. -->
애플리케이션의 모든 라우트와 핸들러는 사용자의 브라우저나 API 클라이언트로 보낼 HTTP 응답을 반환합니다. Laravel에서는 모든 [handler](handlers.md)가 `*web.Response`를 반환하며, `web` 패키지는 `web.JSON`, `web.View`, `web.Redirect`를 비롯해 각 응답 유형에 맞는 함수를 제공합니다.

<!-- Whether a handler returns plain text, JSON, a rendered view, a redirect, a file download, or a live stream, Laravel takes care of the status code, headers, and body for you. Each function returns a response that you may keep changing before you return it, for example by setting its status code or attaching a header. -->
핸들러가 일반 텍스트, JSON, 렌더링된 뷰, 리다이렉트, 파일 다운로드, 실시간 스트림 중 무엇을 반환하든 Laravel이 상태 코드, 헤더, 본문을 처리합니다. 각 함수는 응답을 반환하며, 이 응답을 최종적으로 반환하기 전까지 상태 코드를 설정하거나 헤더를 추가하는 등의 변경을 계속할 수 있습니다.

<a name="creating-responses"></a>
<!-- ## Creating responses -->
## Creating responses

<a name="text-and-json"></a>
<!-- ### Text and JSON -->
### Text and JSON

<!-- The most basic response is plain text, which you return with `web.Text`: -->
가장 기본적인 응답은 일반 텍스트이며, `web.Text`로 반환합니다.

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", func(r *web.Request) *web.Response {
		return web.Text("Hello World")
	})
}
```

<!-- When building an API or returning structured data, pass any value to `web.JSON`. Laravel encodes the value as JSON and sets the `Content-Type` header to `application/json`. Structs are encoded by their `json` tags: -->
API를 만들거나 구조화된 데이터를 반환할 때는 `web.JSON`에 값을 전달합니다. Laravel은 값을 JSON으로 인코딩하고 `Content-Type` 헤더를 `application/json`으로 설정합니다. 구조체는 `json` 태그에 따라 인코딩합니다.

```go
package health

import "go.laravel.com/web"

type Health struct {
	Status  string `json:"status"`
	Version string `json:"version"`
}

func Show(r *web.Request) *web.Response {
	return web.JSON(Health{Status: "ok", Version: "1.0.0"})
}
```

<!-- For a small payload where defining a struct would add nothing, you may pass a map instead: -->
구조체를 정의해도 이점이 없는 작은 페이로드라면 맵을 대신 전달할 수 있습니다.

```go
return web.JSON(map[string]any{"status": "ok", "version": "1.0.0"})
```

<!-- Since [models](models.md) are structs with `json` tags, you may also return a model or a slice of models: -->
[models](models.md)는 `json` 태그가 있는 구조체이므로, 모델이나 모델 슬라이스도 반환할 수 있습니다.

```go
package users

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	users, err := model.Query[models.User]().Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(users)
}
```

<!-- Any field tagged `json:"-"` is left out of the JSON. Your application's `User` model tags its `Password` and `RememberToken` fields this way, so they aren't exposed in JSON responses. -->
`json:"-"` 태그가 있는 필드는 JSON에서 제외됩니다. 애플리케이션의 `User` 모델은 `Password`와 `RememberToken` 필드에 이 태그를 지정하므로 JSON 응답에 노출되지 않습니다.

<a name="html"></a>
<!-- ### HTML -->
### HTML

<!-- When you want to render an HTML page on the server, return a [view](views.md) with `web.View`. Pass the view's name and the data it renders: -->
서버에서 HTML 페이지를 렌더링하려면 `web.View`로 [view](views.md)를 반환합니다. 뷰 이름과 렌더링할 데이터를 전달합니다.

```go
package pages

import "go.laravel.com/web"

func About(r *web.Request) *web.Response {
	return web.View("about", map[string]any{"Company": "Laravel"})
}
```

<!-- Sometimes you already have HTML that you trust, like a terms of service page that your build step generates from Markdown. Pass it to `web.HTML` to send it as an HTML page. `web.HTML` sends the string exactly as you give it, without escaping it, so never put a value from your users in it. In this example, the generated `terms.html` sits beside the handler's file, and `//go:embed` builds it into your application: -->
빌드 단계에서 Markdown으로 생성한 서비스 이용약관 페이지처럼, 신뢰할 수 있는 HTML이 이미 있는 경우도 있습니다. 이를 `web.HTML`에 전달하면 HTML 페이지로 보낼 수 있습니다. `web.HTML`는 문자열을 이스케이프하지 않고 전달한 그대로 보내므로, 사용자가 제공한 값을 절대로 넣지 마세요. 이 예제에서는 생성된 `terms.html`가 핸들러 파일과 같은 디렉터리에 있으며, `//go:embed`가 이를 애플리케이션에 포함하여 빌드합니다:

```go
package legal

import (
	_ "embed"

	"go.laravel.com/web"
)

//go:embed terms.html
var terms string

func Terms(r *web.Request) *web.Response {
	return web.HTML(terms)
}
```

<a name="inertia"></a>
<!-- ### Inertia -->
### Inertia

<!-- If you'd like to build your frontend in React, Vue, or Svelte without building and maintaining a separate API, you may return an [Inertia](inertia.md) response instead of a server-rendered view. Pass the name of your frontend page component and its props to `inertia.Render`: -->
별도 API를 만들고 유지하지 않으면서 React, Vue, Svelte로 프런트엔드를 만들고 싶다면, 서버 렌더링 뷰 대신 [Inertia](inertia.md) 응답을 반환할 수 있습니다. 프런트엔드 페이지 컴포넌트 이름과 props를 `inertia.Render`에 전달합니다.

```go
package posts

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{"post": post})
}
```

<!-- To learn more about rendering Inertia pages, sharing data, and handling forms on the frontend, check out the [Inertia guide](inertia.md). -->
Inertia 페이지 렌더링, 데이터 공유, 프런트엔드의 폼 처리에 관한 자세한 내용은 [Inertia guide](inertia.md)를 참고하세요.

<a name="created-and-no-content"></a>
<!-- ### Created and no content -->
### Created and no content

<!-- When building a JSON API, you'll usually respond with `201 Created` after creating a resource and `204 No Content` after deleting one. Laravel provides `web.Created` to encode a value as JSON with a `201` status, and `web.NoContent` to send an empty `204` response. -->
JSON API를 만들 때는 보통 리소스를 생성한 뒤 `201 Created`, 삭제한 뒤 `204 No Content`로 응답합니다. Laravel은 값을 JSON으로 인코딩하여 `201` 상태로 보내는 `web.Created`와, 빈 `204` 응답을 보내는 `web.NoContent`를 제공합니다.

<!-- In this `posts` handler package, `StorePost` is the post's [validated input](validation.md#defining-the-input), `Store` creates the post for the logged-in user, and `Destroy` deletes the post that the route names: -->
다음 `posts` 핸들러 패키지에서 `StorePost`는 게시물의 [validated input](validation.md#defining-the-input)입니다. `Store`는 로그인한 사용자의 게시물을 만들고, `Destroy`는 라우트에서 지정한 게시물을 삭제합니다.

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type StorePost struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

func (f *StorePost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Body, rule.Required),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StorePost]()
	if err != nil {
		return web.Fail(err)
	}

	post := models.Post{UserID: models.CurrentUser(r).ID, Title: form.Title, Body: &form.Body}
	if err := model.Create(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.Created(post)
}

func Destroy(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
```

<!-- If you'd also like to tell the client where the new post lives, attach a `Location` header with the post's URL. [`urls.Route`](urls.md#models-and-your-own-types) builds the URL from the route's name and the post: -->
새 게시물의 위치도 클라이언트에 알려주려면, 게시물 URL을 담은 `Location` 헤더를 추가합니다. [`urls.Route`](urls.md#models-and-your-own-types)는 라우트 이름과 게시물로 URL을 만듭니다.

```go
link, err := urls.Route(r, "posts.show", &post)
if err != nil {
	return web.Fail(err)
}

return web.Created(post).WithHeader("Location", link)
```

<a name="status-codes-and-headers"></a>
<!-- ### Status codes and headers -->
### Status codes and headers

<!-- Sometimes a handler needs to respond with a status code other than `200 OK`, like `202 Accepted` after queuing a background export. To set the status code, chain `WithStatus` onto any response: -->
백그라운드 내보내기 작업을 큐에 추가한 후 `202 Accepted`로 응답하는 경우처럼, 핸들러가 `200 OK` 이외의 상태 코드로 응답해야 할 때도 있습니다. 상태 코드를 설정하려면 어떤 응답에든 `WithStatus`를 체이닝하세요:

```go
package exports

import (
	"net/http"

	"go.laravel.com/web"
)

func Store(r *web.Request) *web.Response {
	// Queue the export...

	return web.Text("Your export is being prepared.").WithStatus(http.StatusAccepted)
}
```

<!-- To attach a header to any response, chain `WithHeader`, once for each header. A header you attach replaces any existing header of the same name, including defaults like a view's `Content-Type`: -->
응답에 헤더를 추가하려면 헤더마다 한 번씩 `WithHeader`를 체이닝하세요. 추가한 헤더는 뷰의 `Content-Type` 같은 기본값을 포함하여 이름이 같은 기존 헤더를 대체합니다:

```go
func Feed(r *web.Request) *web.Response {
	return web.View("feed", nil).WithHeader("Content-Type", "application/rss+xml")
}

func Report(r *web.Request) *web.Response {
	return web.View("reports.show", nil).
		WithHeader("Cache-Control", "no-store").
		WithHeader("X-Frame-Options", "DENY")
}
```

<!-- If you'd like to add a second value to a header instead of replacing it, use the response's `Header` field, which is a standard `http.Header` (for example, `res.Header.Add("Link", next)`). To set caching headers on a whole route, use the [`CacheHeaders` middleware](middleware.md#cache-headers). -->
헤더를 대체하는 대신 두 번째 값을 추가하려면 표준 `http.Header`인 응답의 `Header` 필드를 사용하세요(예: `res.Header.Add("Link", next)`). 라우트 전체에 캐싱 헤더를 설정하려면 [`CacheHeaders` middleware](middleware.md#cache-headers)를 사용하세요.

<!-- Since every kind of response is a `*web.Response`, different branches of a handler may return different kinds of responses. For example, this handler answers an API client with JSON and a browser with a view: -->
모든 유형의 응답이 `*web.Response`이므로, 핸들러의 각 분기에서 서로 다른 유형의 응답을 반환할 수 있습니다. 예를 들어 다음 핸들러는 API 클라이언트에는 JSON으로, 브라우저에는 뷰로 응답합니다:

```go
func Show(r *web.Request) *web.Response {
	report := map[string]any{"title": "Q3 Sales", "total": 1200}

	if r.ExpectsJSON() {
		return web.JSON(report)
	}

	return web.View("reports.show", report)
}
```

<!-- To respond with an error status, return `web.Abort` with the status, or `web.Fail` with an error. Laravel renders the [error](errors.md) as a page for browsers and as JSON for API clients, and sends any headers and cookies you chain onto the error response along with it: -->
오류 상태로 응답하려면 상태 코드를 전달한 `web.Abort`나 오류를 전달한 `web.Fail`을 반환합니다. Laravel은 [error](errors.md)를 브라우저에는 페이지로, API 클라이언트에는 JSON으로 렌더링하며, 오류 응답에 연결한 헤더와 쿠키도 함께 전송합니다.

```go
return web.Abort(http.StatusServiceUnavailable).WithHeader("Retry-After", "60")
```

<a name="cookies"></a>
<!-- ### Cookies -->
### Cookies

<!-- Sometimes a handler needs to store a small value in the user's browser, like their preferred color theme. You may attach a cookie to any outgoing response with `WithCookie`, and remove a cookie from the browser with `WithoutCookie`. The `cookie` package builds the cookie, and `cookie.Forever` makes one that the browser keeps for as long as browsers allow: -->
사용자가 선호하는 색상 테마처럼, 핸들러가 사용자의 브라우저에 작은 값을 저장해야 할 때도 있습니다. `WithCookie`로 전송할 응답에 쿠키를 추가하고, `WithoutCookie`로 브라우저에서 쿠키를 삭제할 수 있습니다. `cookie` 패키지는 쿠키를 생성하며, `cookie.Forever`는 브라우저가 허용하는 최대 기간 동안 보관하는 쿠키를 만듭니다:

```go
package settings

import (
	"go.laravel.com/cookie"
	"go.laravel.com/web"
)

func UpdateTheme(r *web.Request) *web.Response {
	return web.Back().WithCookie(cookie.Forever("theme", "dark"))
}

func ForgetTheme(r *web.Request) *web.Response {
	return web.Back().WithoutCookie("theme")
}
```

<!-- To learn more about cookie lifetimes, attributes, and how Laravel encrypts cookies, check out the [cookies guide](cookies.md). -->
쿠키 수명, 속성, Laravel의 쿠키 암호화 방식에 관한 자세한 내용은 [cookies guide](cookies.md)를 참고하세요.

<a name="redirects"></a>
<!-- ## Redirects -->
## Redirects

<!-- After saving a form or completing an action, you'll usually send the user to another page rather than render one directly. To redirect to a path or a full URL (like a payment provider's checkout page), return `web.Redirect`. To send the user back to the page they came from, return `web.Back`: -->
폼을 저장하거나 작업을 완료한 후에는 보통 페이지를 직접 렌더링하는 대신 사용자를 다른 페이지로 보냅니다. 경로나 전체 URL(예: 결제 서비스 제공업체의 결제 페이지)로 리디렉션하려면 `web.Redirect`을 반환하세요. 사용자를 이전 페이지로 돌려보내려면 `web.Back`을 반환하세요:

```go
func Dashboard(r *web.Request) *web.Response {
	return web.Redirect("/home/dashboard")
}

func Update(r *web.Request) *web.Response {
	// Save the user's settings...

	return web.Back()
}
```

<!-- You don't need to redirect back yourself when a submitted form is invalid. When you pass a validation error to `web.Fail`, Laravel redirects the user back to the form with the errors and their input. To learn more, check out the validation guide's section on [validation responses](validation.md#validation-responses). -->
제출한 폼이 유효하지 않을 때 직접 이전 페이지로 리다이렉트할 필요는 없습니다. 유효성 검증 오류를 `web.Fail`에 전달하면 Laravel이 오류와 입력값을 함께 전달하며 사용자를 폼으로 돌려보냅니다. 자세한 내용은 유효성 검증 가이드의 [validation responses](validation.md#validation-responses)를 참고하세요.

<a name="redirecting-to-routes"></a>
<!-- ### Redirecting to routes -->
### Redirecting to routes

<!-- To redirect to one of your application's [named routes](routing.md#named-routes), return `web.RedirectRoute` with the route's name. If you change the route's path later, the redirect follows it. For example, a handler that creates a post may redirect to the new post's page: -->
애플리케이션의 [named routes](routing.md#named-routes) 중 하나로 리디렉션하려면 라우트 이름과 함께 `web.RedirectRoute`을 반환합니다. 나중에 라우트 경로를 변경하면 리디렉션도 변경된 경로를 따릅니다. 예를 들어 게시물을 생성하는 핸들러는 새 게시물의 페이지로 리디렉션할 수 있습니다:

```go
return web.RedirectRoute("posts.show", &post)
```

<!-- You may also name the parameter explicitly: `return web.RedirectRoute("posts.show", "post", &post)`. Laravel fills the `post` parameter with the post's ID, or with its slug when the route names the slug (for example, `/posts/{post:slug}`). To learn more, check out the URL generation guide's section on [models and your own types](urls.md#models-and-your-own-types). -->
파라미터 이름을 명시적으로 지정할 수도 있습니다: `return web.RedirectRoute("posts.show", "post", &post)`. Laravel은 `post` 파라미터를 게시물의 ID로 채웁니다. 라우트에 슬러그가 지정되어 있으면(예: `/posts/{post:slug}`) 게시물의 슬러그로 채웁니다. 자세한 내용은 URL 생성 가이드의 [models and your own types](urls.md#models-and-your-own-types) 섹션을 확인하세요.

<!-- To redirect to `/posts/{post}/comments/{comment}`, you may pass a `Post` and a `Comment` directly: -->
`/posts/{post}/comments/{comment}`로 리디렉션하려면 `Post`과 `Comment`를 직접 전달할 수 있습니다:

```go
return web.RedirectRoute("comments.show", &post, &comment)
```

<!-- If you'd rather name the parameters, pass each name followed by its value: -->
파라미터 이름을 지정하려면 각 이름 다음에 해당 값을 전달합니다:

```go
return web.RedirectRoute("comments.show", "post", &post, "comment", &comment)
```

<!-- Like `urls.Route`, `web.RedirectRoute` also accepts a [`urls.Params` map](urls.md#route-parameters): -->
`urls.Route`와 마찬가지로 `web.RedirectRoute`도 [`urls.Params` map](urls.md#route-parameters)를 받습니다:

```go
return web.RedirectRoute("comments.show", urls.Params{
	"post":    &post,
	"comment": &comment,
})
```

<!-- To attach query parameters to a redirect (like the active tab or a filter), chain `WithQuery` with a `url.Values`. To scroll the user to a specific section of the destination page, like a post's comments section, chain `WithFragment`. For example, this redirects to `/posts/42?tab=comments#reply`: -->
리디렉션에 쿼리 매개변수(예: 활성 탭이나 필터)를 추가하려면 `url.Values`을 전달하여 `WithQuery`을 체이닝하세요. 사용자가 대상 페이지의 특정 섹션(예: 게시물의 댓글 섹션)으로 스크롤하도록 하려면 `WithFragment`을 체이닝하세요. 예를 들어, 다음은 `/posts/42?tab=comments#reply`로 리디렉션합니다:

```go
return web.RedirectRoute("posts.show", &post).
	WithQuery(url.Values{"tab": {"comments"}}).
	WithFragment("reply")
```

<a name="redirecting-with-flashed-session-data"></a>
<!-- ### Redirecting with flashed session data -->
### Redirecting with flashed session data

<!-- Redirecting to a new page and [flashing data to the session](session.md#flash-data) often go together, for example showing a banner that confirms a form was saved. To flash a value for the next request, chain `With` onto the redirect: -->
새 페이지로 리디렉션하는 작업과 [flashing data to the session](session.md#flash-data)은 함께 사용되는 경우가 많습니다. 예를 들어 폼이 저장되었음을 확인하는 배너를 표시할 때 그렇습니다. 다음 요청을 위해 값을 플래시하려면 리디렉션에 `With`을 체이닝하세요:

```go
func Update(r *web.Request) *web.Response {
	// Update the user's profile...

	return web.Back().With("status", "Profile saved.")
}
```

<!-- The flashed value is available only for the next request. A view may read it with [`session "status"`](templates.md#session-data). If your application uses Inertia, flash the value with [`inertia.Flash`](inertia.md#flash-data) instead, so the next page receives it in its flash data. -->
플래시된 값은 다음 요청에서만 사용할 수 있습니다. 뷰에서는 [`session "status"`](templates.md#session-data)으로 이 값을 읽을 수 있습니다. 애플리케이션에서 Inertia를 사용한다면 대신 [`inertia.Flash`](inertia.md#flash-data)으로 값을 플래시하여 다음 페이지가 플래시 데이터로 이 값을 받도록 하세요.

<!-- If a check in your handler fails (like an expired coupon), you may send the user back with an error next to that field. Chain `WithError` onto the redirect with the field name and message, and chain `WithInput` so the form can [fill itself back in](requests.md#old-input): -->
핸들러의 검사에서 실패한 경우(예: 만료된 쿠폰), 해당 필드 옆에 오류를 표시하면서 사용자를 이전 페이지로 돌려보낼 수 있습니다. 필드 이름과 메시지를 전달하여 리디렉션에 `WithError`을 체이닝하고, 폼이 [fill itself back in](requests.md#old-input)할 수 있도록 `WithInput`을 체이닝하세요:

```go
return web.Back().WithError("coupon", "That coupon has expired.").WithInput()
```

<!-- Chain additional `WithError` calls to attach errors to more fields, or pass a `*web.InputError` to `WithErrors` when redirecting after a failed [form validation](validation.md). Because flash data is stored in the session, `With`, `WithInput`, `WithError`, and `WithErrors` on redirects only work on routes in the `web` middleware group. -->
더 많은 필드에 오류를 추가하려면 `WithError`를 추가로 연결합니다. [form validation](validation.md)에 실패한 뒤 리다이렉트할 때는 `WithErrors`에 `*web.InputError`를 전달할 수도 있습니다. 플래시 데이터는 세션에 저장하므로, 리다이렉트의 `With`, `WithInput`, `WithError`, `WithErrors`는 `web` 미들웨어 그룹의 라우트에서만 동작합니다.

<a name="redirecting-to-the-intended-page"></a>
<!-- ### Redirecting to the intended page -->
### Redirecting to the intended page

<!-- When a guest visits a page that requires authentication, the [`Authenticate`](authentication.md#redirecting-guests) middleware stores the page's URL in the session and sends the guest to your login page. After they log in, `auth.RedirectIntended` sends them on to the page they originally requested. If the session holds no such page, it redirects to the path you pass it (or use `auth.RedirectIntendedRoute` to fall back to a named route): -->
비로그인 사용자가 인증이 필요한 페이지를 방문하면 [`Authenticate`](authentication.md#redirecting-guests) 미들웨어가 해당 URL을 세션에 저장하고 로그인 페이지로 보냅니다. 로그인 후 `auth.RedirectIntended`는 사용자를 원래 요청한 페이지로 보냅니다. 세션에 저장된 페이지가 없으면 전달한 경로로 리다이렉트합니다. 이름이 있는 라우트를 대체 목적지로 쓰려면 `auth.RedirectIntendedRoute`를 사용합니다.

```go
package login

import (
	"go.laravel.com/auth"
	"go.laravel.com/web"
)

func Store(r *web.Request) *web.Response {
	// Log the user in...

	return auth.RedirectIntendedRoute("dashboard")
}
```

<a name="redirect-status-codes"></a>
<!-- ### Redirect status codes -->
### Redirect status codes

<!-- By default, redirects respond with a `302 Found` status code. If you need a different status code, chain `WithStatus` onto the redirect, for example `http.StatusSeeOther` for a `303`, or `http.StatusMovedPermanently` for a page that has moved for good: -->
기본적으로 리디렉션은 `302 Found` 상태 코드로 응답합니다. 다른 상태 코드가 필요하면 리디렉션에 `WithStatus`을 체이닝하세요. 예를 들어 `303`에는 `http.StatusSeeOther`을, 영구적으로 이동한 페이지에는 `http.StatusMovedPermanently`을 사용하세요:

```go
return web.Redirect("/login").WithStatus(http.StatusSeeOther)

return web.Redirect("/pricing").WithStatus(http.StatusMovedPermanently)
```

<!-- If the old address needs no handler of its own, you may register a [redirect route](routing.md#redirect-routes) instead. -->
이전 주소에 별도 핸들러가 필요 없다면 [redirect route](routing.md#redirect-routes)를 대신 등록할 수 있습니다.

<!-- If your application uses Inertia, Laravel [automatically turns `302` redirects into `303`](inertia.md#redirects) after `PUT`, `PATCH`, and `DELETE` requests, so you don't need to set the status yourself. -->
Inertia를 사용하면 Laravel은 `PUT`, `PATCH`, `DELETE` 요청 후 [automatically turns `302` redirects into `303`](inertia.md#redirects) 처리를 하므로 상태 코드를 직접 설정할 필요가 없습니다.

<a name="files"></a>
<!-- ## Files -->
## Files

<!-- Some files shouldn't be publicly accessible, such as invoices and reports that only their owner should see. After checking that the user has access, you may return a file on disk from your handler. -->
소유자만 볼 수 있어야 하는 청구서나 보고서처럼 일부 파일은 공개 접근을 허용하면 안 됩니다. 사용자에게 접근 권한이 있는지 확인한 뒤 핸들러에서 디스크의 파일을 반환할 수 있습니다.

<a name="file-downloads"></a>
<!-- ### File downloads -->
### File downloads

<!-- To prompt the user's browser to download a file, return `web.Download` with the file's path and the name the browser should save it under. Pass `""` as the name to keep the file's own name: -->
브라우저에 파일 다운로드를 요청하려면 파일 경로와 브라우저가 저장할 이름을 전달한 `web.Download`를 반환합니다. 원래 파일 이름을 유지하려면 이름으로 `""`를 전달합니다.

```go
func Report(r *web.Request) *web.Response {
	return web.Download("storage/reports/q3.pdf", "Q3 Report.pdf")
}
```

<a name="file-responses"></a>
<!-- ### File responses -->
### File responses

<!-- To display a file directly in the browser instead of downloading it (like an image or a PDF), return `web.File`. For example, this handler shows the invoice for a route like `/invoices/{invoice}`: -->
파일(예: 이미지나 PDF)을 다운로드하는 대신 브라우저에 직접 표시하려면 `web.File`을 반환하세요. 예를 들어, 다음 핸들러는 `/invoices/{invoice}`과 같은 라우트에서 청구서를 표시합니다:

```go
package invoices

import (
	"fmt"

	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	id, err := r.PathInt("invoice")
	if err != nil {
		return web.Fail(err)
	}

	return web.File(fmt.Sprintf("storage/invoices/%d.pdf", id))
}
```

<!-- For both `web.Download` and `web.File`, Laravel sets the `Content-Type` header from the file's extension and answers conditional and range requests, so browsers can cache the file and resume interrupted downloads. If the file doesn't exist, Laravel responds with a `404`. Relative paths resolve against your application's [base path](configuration.md#the-base-path) rather than the process's working directory. -->
`web.Download`와 `web.File` 모두 Laravel이 확장자로 `Content-Type` 헤더를 설정하고 조건부 요청과 범위 요청에 응답하므로, 브라우저가 파일을 캐시하고 중단된 다운로드를 재개할 수 있습니다. 파일이 없으면 `404`로 응답합니다. 상대 경로는 프로세스의 작업 디렉터리가 아니라 애플리케이션의 [base path](configuration.md#the-base-path)를 기준으로 해석합니다.

<!--
> [!WARNING]
> Never build a file's path directly from untrusted user input, such as a raw filename from `r.PathValue`. A path containing `..` or a leading `/` could allow a user to read any file your application can read. Use an integer ID, as `r.PathInt` returns, look up the path in your database, or serve the file from a [storage disk](filesystem.md) instead.
-->
> [!WARNING]
> `r.PathValue`에서 받은 원시 파일 이름처럼 신뢰할 수 없는 사용자 입력으로 파일 경로를 직접 만들지 마세요. `..`가 포함되거나 `/`로 시작하는 경로를 사용하면 사용자가 애플리케이션에서 읽을 수 있는 모든 파일을 읽게 될 수 있습니다. 대신 `r.PathInt`가 반환하는 것과 같은 정수 ID를 사용하거나, 데이터베이스에서 경로를 조회하거나, [storage disk](filesystem.md)에서 파일을 제공하세요.

<!-- If a file is stored without an extension, set its content type yourself with `WithHeader`: -->
확장자 없이 저장한 파일은 `WithHeader`로 콘텐츠 타입을 직접 설정합니다.

```go
return web.File(fmt.Sprintf("storage/avatars/%d", id)).WithHeader("Content-Type", "image/png")
```

<!-- If you generated a temporary file on disk only for this response (like a one-off export), register a function with `r.AfterResponse` that removes the file. Laravel calls the function once the response has been sent: -->
이 응답에만 사용할 임시 파일을 디스크에 생성했다면(예: 일회성 내보내기 파일), 파일을 삭제하는 함수를 `r.AfterResponse`으로 등록합니다. Laravel은 응답을 전송한 후 이 함수를 호출합니다:

```go
path := "storage/exports/tmp-users.csv"

// Write the export...

r.AfterResponse(func() { os.Remove(path) })

return web.Download(path, "users.csv")
```

<!-- For a file on one of your [storage disks](filesystem.md), like an S3 bucket, use `web.DiskFile` and `web.DiskDownload`. Both take the disk and the file's path on the disk, and `storage.From` returns your application's default disk: -->
S3 버킷과 같은 [storage disks](filesystem.md) 중 하나에 있는 파일에는 `web.DiskFile`와 `web.DiskDownload`를 사용하세요. 둘 다 디스크와 해당 디스크의 파일 경로를 받으며, `storage.From`는 애플리케이션의 기본 디스크를 반환합니다:

```go
return web.DiskDownload(storage.From(r), "invoices/2026-11.pdf", "invoice.pdf")
```

<!--
> [!NOTE]
> Laravel serves the files in your `public` directory without a route. Use `web.File` and `web.Download` for private files that your handlers decide whether to serve.
-->
> [!NOTE]
> Laravel은 라우트 없이 `public` 디렉터리의 파일을 제공합니다. 핸들러에서 제공 여부를 결정하는 비공개 파일에는 `web.File`와 `web.Download`를 사용하세요.

<a name="downloads-of-generated-content"></a>
<!-- ### Downloads of generated content -->
### Downloads of generated content

<!-- Sometimes you want to offer generated content as a download, like a CSV export, without writing a temporary file to disk first. Return `web.Attachment` with the file's name and any `io.Reader`, and Laravel sets the content type from the name: -->
때로는 디스크에 임시 파일을 먼저 쓰지 않고 CSV 내보내기처럼 생성된 콘텐츠를 다운로드로 제공하고 싶을 수 있습니다. 파일 이름과 임의의 `io.Reader`를 전달하여 `web.Attachment`를 반환하면 Laravel이 이름을 기반으로 콘텐츠 유형을 설정합니다:

```go
package users

import (
	"encoding/csv"
	"strings"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Export(r *web.Request) *web.Response {
	users, err := model.Query[models.User]().Get(r)
	if err != nil {
		return web.Fail(err)
	}

	var export strings.Builder

	rows := csv.NewWriter(&export)
	rows.Write([]string{"name", "email"})
	for _, user := range users {
		rows.Write([]string{user.Name, user.Email})
	}
	rows.Flush()

	return web.Attachment("users.csv", strings.NewReader(export.String()))
}
```

<!-- `web.Attachment` sends the content as it reads it, so you may also pass on a download from another service without holding it in memory. For example, this handler sends an invoice PDF that a billing service returns. Laravel closes the billing service's response body once the download has been sent: -->
`web.Attachment`는 읽는 대로 전송하므로 다른 서비스의 다운로드를 메모리에 보관하지 않고 전달할 수도 있습니다. 예를 들어 다음 핸들러는 결제 서비스가 반환한 청구서 PDF를 전송합니다. Laravel은 다운로드 전송이 끝나면 결제 서비스의 응답 본문을 닫습니다.

```go
package invoices

import (
	"net/http"

	"go.laravel.com/httpclient"
	"go.laravel.com/web"
)

func Download(r *web.Request) *web.Response {
	invoice, err := httpclient.EnsureSuccessful().
		Stream(r, http.MethodGet, "https://billing.example.com/invoices/7.pdf")
	if err != nil {
		return web.Fail(err)
	}

	return web.Attachment("invoice.pdf", invoice.Body)
}
```

<!-- For a large export, holding the entire file in memory isn't practical. Instead, return a [`web.StreamDownload`](#streamed-responses), which sends each row as your code writes it. -->
대용량 내보내기에서는 파일 전체를 메모리에 보관하는 것이 현실적이지 않습니다. 대신 코드가 각 행을 쓸 때마다 전송하는 [`web.StreamDownload`](#streamed-responses)를 반환합니다.

<a name="streamed-responses"></a>
<!-- ## Streamed responses -->
## Streamed responses

<!-- Some responses take a while to produce, such as an AI model's reply that arrives token by token or the live output of a deployment. Instead of waiting until the entire response is ready, a streamed response sends each piece to the client as soon as your code writes it. -->
토큰 단위로 도착하는 AI 모델의 답변이나 배포의 실시간 출력처럼 생성에 시간이 걸리는 응답이 있습니다. 스트리밍 응답은 전체 응답이 준비될 때까지 기다리지 않고, 코드가 각 부분을 쓰는 즉시 클라이언트에 보냅니다.

<!-- To stream a response, return `web.Stream` with a function that writes the body. Laravel calls the function once your handler returns, and sends each write to the client right away: -->
응답을 스트리밍하려면 본문을 쓰는 함수를 전달한 `web.Stream`을 반환합니다. Laravel은 핸들러가 반환한 뒤 함수를 호출하고, 각 쓰기 내용을 즉시 클라이언트에 전송합니다.

```go
package deploys

import (
	"fmt"
	"io"

	"go.laravel.com/web"
)

func Deploy(r *web.Request) *web.Response {
	return web.Stream(func(w io.Writer) error {
		for _, step := range []string{"Building", "Migrating", "Done"} {
			// Run the step...

			if _, err := fmt.Fprintln(w, step); err != nil {
				return err
			}
		}

		return nil
	})
}
```

<!-- A write fails once the client disconnects, so returning the write's error stops your function. If your function returns any other error, Laravel [reports](errors.md#reporting-errors) the error and ends the response abruptly, so the client can tell the stream was cut short. By the time your function runs, Laravel has already sent the status and headers, so an error can't become an error page. Check what you can (like whether the user may see the deployment) in the handler before you return the stream. -->
클라이언트의 연결이 끊기면 쓰기가 실패하므로, 쓰기 오류를 반환하면 함수가 중지됩니다. 함수가 다른 오류를 반환하면 Laravel은 해당 오류를 [reports](errors.md#reporting-errors)하고 응답을 갑자기 종료하므로, 클라이언트는 스트림이 도중에 끊겼음을 알 수 있습니다. 함수가 실행될 때는 Laravel이 이미 상태와 헤더를 전송한 뒤이므로, 오류가 발생해도 오류 페이지로 전환할 수 없습니다. 스트림을 반환하기 전에 핸들러에서 확인할 수 있는 사항(예: 사용자가 배포를 볼 수 있는지)을 확인하세요.

<!-- Streamed responses use `text/plain` by default. To send another content type, chain `WithHeader` onto the response: -->
스트리밍 응답은 기본적으로 `text/plain`를 사용합니다. 다른 콘텐츠 유형을 전송하려면 응답에 `WithHeader`를 체이닝하세요:

```go
func Answer(r *web.Request) *web.Response {
	return web.Stream(func(w io.Writer) error {
		_, err := io.WriteString(w, "# Summary\n\nHere is the streamed Markdown reply.")

		return err
	}).WithHeader("Content-Type", "text/markdown")
}
```

<!-- If you'd like the browser to save the stream as a file, return `web.StreamDownload` instead. It takes the file's name and the same kind of function, and sets the content type from the name. For example, this handler streams every post as a CSV row, reading the posts from the database 1,000 at a time with [`LazyByID`](models.md#chunking-and-streaming): -->
브라우저가 스트림을 파일로 저장하게 하려면 `web.StreamDownload`를 대신 반환합니다. 파일 이름과 같은 종류의 함수를 받으며 이름으로 콘텐츠 타입을 설정합니다. 예를 들어 다음 핸들러는 [`LazyByID`](models.md#chunking-and-streaming)로 데이터베이스에서 게시물을 1,000개씩 읽고, 모든 게시물을 CSV 행으로 스트리밍합니다.

```go
package posts

import (
	"encoding/csv"
	"io"
	"strconv"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Export(r *web.Request) *web.Response {
	posts := model.Query[models.Post]().LazyByID(r, 1000)

	return web.StreamDownload("posts.csv", func(w io.Writer) error {
		rows := csv.NewWriter(w)
		for post, err := range posts {
			if err != nil {
				return err
			}
			if err := rows.Write([]string{strconv.FormatInt(post.ID, 10), post.Title}); err != nil {
				return err
			}
		}

		rows.Flush()

		return rows.Error()
	})
}
```

<!-- The route's [timeout](routing.md#timeouts) covers the handler but not the stream, so a stream may run for as long as it has something to send. -->
라우트의 [timeout](routing.md#timeouts)은 핸들러에만 적용되고 스트림에는 적용되지 않으므로, 스트림은 전송할 내용이 있는 동안 계속 실행할 수 있습니다.

<!--
> [!NOTE]
> Laravel saves the session after your handler returns and before it sends the response body. Make any [session](session.md) changes in the handler before returning the stream, not inside the function that writes it.
-->
> [!NOTE]
> Laravel은 핸들러가 반환된 후, 응답 본문을 전송하기 전에 세션을 저장합니다. [session](session.md) 변경은 스트림을 쓰는 함수 내부가 아니라, 스트림을 반환하기 전 핸들러에서 수행하세요.

<!-- On the frontend, you may consume a streamed response with the `useStream` hook from `@laravel/stream-react` or `@laravel/stream-vue`. Install the package for your frontend: -->
프런트엔드에서는 `@laravel/stream-react`나 `@laravel/stream-vue`의 `useStream` 훅으로 스트리밍 응답을 사용할 수 있습니다. 프런트엔드에 맞는 패키지를 설치합니다.

```shell
npm install @laravel/stream-react
```

<!-- `useStream` sends a `POST` request, so register the route with `route.Post` in `routes/web.go`, for example `route.Post("/deploy", deploys.Deploy)`. The hook reads the CSRF token from the `XSRF-TOKEN` cookie that the `web` group sets. Once you invoke `send`, the hook automatically appends each incoming chunk to `data`: -->
`useStream`은 `POST` 요청을 보내므로 `routes/web.go`에서 `route.Post`를 사용하여 라우트를 등록하세요. 예를 들면 `route.Post("/deploy", deploys.Deploy)`입니다. 이 훅은 `web` 그룹이 설정하는 `XSRF-TOKEN` 쿠키에서 CSRF 토큰을 읽습니다. `send`을 호출하면 훅이 수신되는 각 청크를 `data`에 자동으로 추가합니다:

```tsx
import { useStream } from "@laravel/stream-react";

export default function Deploy() {
    const { data, isFetching, isStreaming, send } = useStream("/deploy");

    return (
        <div>
            <pre>{data}</pre>
            {isFetching && <p>Connecting...</p>}
            <button onClick={() => send({})} disabled={isStreaming}>
                Deploy
            </button>
        </div>
    );
}
```

<a name="streamed-json-responses"></a>
<!-- ### Streamed JSON responses -->
### Streamed JSON responses

<!-- When you need to return a large list as JSON, such as every user in your database, loading the entire list into memory at once can be slow and expensive. Instead, return `web.StreamJSON`, which encodes and sends each item as it arrives. -->
데이터베이스의 모든 사용자와 같이 큰 목록을 JSON으로 반환해야 할 때, 전체 목록을 한 번에 메모리에 로드하면 속도가 느리고 비용이 많이 들 수 있습니다. 대신 각 항목이 도착하는 대로 인코딩하여 전송하는 `web.StreamJSON`을 반환하세요.

<!-- Pass `web.StreamJSON` an iterator like a model query's [`LazyByID`](models.md#chunking-and-streaming), which reads the rows from the database in batches. Laravel sends the items as a JSON array: -->
`web.StreamJSON`에 모델 쿼리의 [`LazyByID`](models.md#chunking-and-streaming)처럼 데이터베이스에서 행을 배치 단위로 읽는 이터레이터를 전달하세요. Laravel은 항목들을 JSON 배열로 전송합니다:

```go
package users

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	return web.StreamJSON(model.Query[models.User]().LazyByID(r, 500)) // [{"id":1,...},...]
}
```

<!-- If you'd rather wrap the array in a JSON object under a top-level key, build a `web.JSONStream` with a `Key` and call its `Response` method: -->
배열을 JSON 객체의 최상위 키 아래에 넣으려면, `Key`를 지정한 `web.JSONStream`을 만들고 `Response` 메서드를 호출합니다.

```go
return web.JSONStream[models.User]{
	Items: model.Query[models.User]().LazyByID(r, 500),
	Key:   "users",
}.Response() // {"users":[{"id":1,...},...]}
```

<!-- If the query fails part way, Laravel [reports](errors.md#reporting-errors) the error and ends the response abruptly, so the client sees incomplete JSON rather than a list that looks finished. -->
쿼리가 도중에 실패하면 Laravel은 오류를 [reports](errors.md#reporting-errors)하고 응답을 갑자기 끝냅니다. 따라서 클라이언트는 완료된 것처럼 보이는 목록 대신 불완전한 JSON을 받습니다.

<!-- On the frontend, the `useJsonStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` reads the streamed response and parses the JSON once the stream finishes: -->
프런트엔드에서는 `@laravel/stream-react`나 `@laravel/stream-vue`의 `useJsonStream` 훅이 스트리밍 응답을 읽고, 스트림이 끝난 뒤 JSON을 파싱합니다.

```tsx
import { useJsonStream } from "@laravel/stream-react";

type User = {
    id: number;
    name: string;
    email: string;
};

export default function Users() {
    const { data, send } = useJsonStream<{ users: User[] }>("/users");

    return (
        <div>
            <ul>
                {data?.users.map((user) => (
                    <li key={user.id}>{user.name}</li>
                ))}
            </ul>
            <button onClick={() => send({})}>Load Users</button>
        </div>
    );
}
```

<a name="event-streams"></a>
<!-- ### Event streams -->
### Event streams

<!-- When you want to push updates to a page as things happen on the server, such as a dashboard that shows how many posts there are as writers publish them, send server-sent events (`text/event-stream`) over one long-lived connection. Return `web.StreamEvents` with a function that calls `send` for each `web.Event` and returns any error. An event without a `Name` is sent as an `update` event. For example, this handler sends the number of posts every five seconds: -->
작성자가 글을 발행할 때마다 게시물 수를 보여주는 대시보드처럼 서버에서 일어나는 변경을 페이지에 전달하려면, 오래 유지되는 연결 하나로 서버 전송 이벤트(`text/event-stream`)를 보냅니다. 각 `web.Event`에 대해 `send`를 호출하고 발생한 오류를 반환하는 함수를 `web.StreamEvents`에 전달하여 반환합니다. `Name`이 없는 이벤트는 `update` 이벤트로 보냅니다. 예를 들어 다음 핸들러는 5초마다 게시물 수를 전송합니다.

```go
package posts

import (
	"time"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Count(r *web.Request) *web.Response {
	return web.StreamEvents(func(send func(web.Event) error) error {
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()

		for {
			count, err := model.Query[models.Post]().Count(r)
			if err != nil {
				return err
			}
			if err := send(web.Event{Data: count}); err != nil {
				return err
			}

			select {
			case <-r.Done():
				return nil
			case <-ticker.C:
			}
		}
	})
}
```

<!-- `send` fails once the client disconnects, so returning its error stops the function cleanly. If your function returns any other error, Laravel [reports](errors.md#reporting-errors) it and ends the stream without sending the final `</stream>` event. Make the function stop when the request ends, as the example does with `r.Done()`, or it keeps running after the user leaves the page. If you already have an `iter.Seq[web.Event]` that can't fail, pass it to `web.Events` instead. -->
클라이언트의 연결이 끊기면 `send`이 실패하므로, 해당 오류를 반환하면 함수가 깔끔하게 종료됩니다. 함수가 다른 오류를 반환하면 Laravel은 해당 오류를 [reports](errors.md#reporting-errors)하고 마지막 `</stream>` 이벤트를 보내지 않은 채 스트림을 종료합니다. 예제에서 `r.Done()`을 사용하는 것처럼 요청이 끝나면 함수도 종료되도록 하세요. 그렇지 않으면 사용자가 페이지를 떠난 후에도 함수가 계속 실행됩니다. 실패할 수 없는 `iter.Seq[web.Event]`이 이미 있다면 대신 `web.Events`에 전달하세요.

<!-- Laravel sends an event's `Data` as it is when the data is a string or a `[]byte`, and as JSON otherwise. If you'd like to give an event a custom name that the browser can listen for separately, set its `Name`. To send HTML (for example, a table row for each post as it's published), pass a `web.Partial` with a view's name and its data, and Laravel renders the view for the event: -->
Laravel은 데이터가 문자열이나 `[]byte`이면 이벤트의 `Data`을 그대로 보내고, 그 외에는 JSON으로 보냅니다. 브라우저가 별도로 수신할 수 있도록 이벤트에 사용자 지정 이름을 부여하려면 `Name`을 설정하세요. HTML을 보내려면(예를 들어, 각 게시물이 게시될 때마다 해당 게시물의 테이블 행을 보내려면) 뷰 이름과 해당 데이터가 담긴 `web.Partial`을 전달하세요. 그러면 Laravel이 해당 이벤트에 사용할 뷰를 렌더링합니다:

```go
if err := send(web.Event{
	Name: "post-published",
	Data: web.Partial{View: "posts.row", Data: post},
}); err != nil {
	return err
}
```

<!-- On the frontend, the `useEventStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` listens for `update` events and updates `message` as each one arrives: -->
프런트엔드에서는 `@laravel/stream-react`나 `@laravel/stream-vue`의 `useEventStream` 훅이 `update` 이벤트를 수신하고, 이벤트가 도착할 때마다 `message`를 갱신합니다.

```tsx
import { useEventStream } from "@laravel/stream-react";

export default function PostCount() {
    const { message } = useEventStream("/posts/count");

    return <div>{message}</div>;
}
```

<!-- When the iterator runs out of events, Laravel sends a final `update` event containing `</stream>` so the `@laravel/stream` hooks know the stream has finished. If you consume the stream manually with the browser's `EventSource` API, close the connection when `</stream>` arrives so the browser doesn't reconnect automatically: -->
이터레이터의 이벤트가 모두 소진되면 Laravel은 `</stream>`을 담은 마지막 `update` 이벤트를 보내, `@laravel/stream` 훅이 스트림 종료를 알 수 있게 합니다. 브라우저의 `EventSource` API로 직접 스트림을 처리한다면, 자동 재연결을 막도록 `</stream>`이 도착했을 때 연결을 닫습니다.

```js
const source = new EventSource("/posts/count");

source.addEventListener("update", (event) => {
    if (event.data === "</stream>") {
        source.close();

        return;
    }

    console.log(event.data);
});
```

<!-- If you'd like to send a different final event, or omit it altogether, build a `web.EventStream` and call its `Response` method: -->
다른 마지막 이벤트를 보내거나 마지막 이벤트를 생략하려면, `web.EventStream`을 만들고 `Response` 메서드를 호출합니다.

```go
return web.EventStream{
	Events: events,
	End:    &web.Event{Name: "done", Data: "complete"},
}.Response()

return web.EventStream{
	Events:          events,
	WithoutEndEvent: true,
}.Response()
```

<!-- While no events arrive, Laravel sends a comment every 15 seconds so proxies don't close the connection. -->
이벤트가 도착하지 않는 동안 Laravel은 프록시가 연결을 닫지 않도록 15초마다 주석을 전송합니다.

<a name="responses-of-your-own"></a>
<!-- ## Responses of your own -->
## Responses of your own

<!-- If several handlers in your application return the same kind of response, you may give it a function of its own that returns a `*web.Response`. For example, an API that queues background work might define an `Accepted` function that encodes a payload as JSON with a `202 Accepted` status: -->
여러 핸들러가 같은 종류의 응답을 반환한다면 `*web.Response`를 반환하는 별도 함수를 만들 수 있습니다. 예를 들어 백그라운드 작업을 큐에 넣는 API에서는 페이로드를 JSON으로 인코딩하고 `202 Accepted` 상태로 보내는 `Accepted` 함수를 정의할 수 있습니다.

```go
package responses

import (
	"net/http"

	"go.laravel.com/web"
)

// Accepted answers a request whose work was queued.
func Accepted(value any) *web.Response {
	return web.JSON(value).WithStatus(http.StatusAccepted)
}
```

<!-- Handlers may now return `responses.Accepted(job)`, and because it returns a `*web.Response`, they may chain `WithHeader`, `WithCookie`, and `WithoutCookie` onto it as they would onto any other response. -->
이제 핸들러는 `responses.Accepted(job)`을 반환할 수 있습니다. 반환 타입이 `*web.Response`이므로 다른 응답처럼 `WithHeader`, `WithCookie`, `WithoutCookie`를 연결할 수 있습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test the responses your routes return, send requests with the [test client](testing.md) and chain assertions onto each response. For example, these tests check that `/feed` returns an RSS content type and that saving the profile redirects back with a status message. `From` sets the page the request comes from, and `AssertRedirectBack` checks that the response redirected to that page: -->
라우트가 반환하는 응답을 테스트하려면 [test client](testing.md)로 요청하고 각 응답에 단언을 연결합니다. 예를 들어 다음 테스트는 `/feed`가 RSS 콘텐츠 타입을 반환하는지, 프로필을 저장하면 상태 메시지와 함께 이전 페이지로 리다이렉트하는지 확인합니다. `From`은 요청을 시작한 페이지를 설정하고, `AssertRedirectBack`은 해당 페이지로 리다이렉트했는지 확인합니다.

```go
package feature_test

import (
	"net/url"
	"testing"

	"app/tests"
)

func TestTheFeedIsRSS(t *testing.T) {
	tests.New(t).Get("/feed").
		AssertOK().
		AssertHeader("Content-Type", "application/rss+xml")
}

func TestSavingTheProfileRedirectsBack(t *testing.T) {
	tests.New(t).From("/profile").Post("/profile", url.Values{"name": {"Taylor"}}).
		AssertRedirectBack().
		AssertSessionHas("status", "Profile saved.")
}
```

<!-- The test client reads a streamed response to its end before it returns, so `AssertSee` checks the stream's whole body. To learn more about asserting status codes, headers, cookies, redirects, and JSON responses, check out the testing guide's section on [available assertions](testing.md#available-assertions). If you'd like to inspect the page a redirect leads to, check out [following redirects](testing.md#following-redirects). -->
테스트 클라이언트는 반환하기 전에 스트리밍 응답을 끝까지 읽으므로, `AssertSee`는 전체 본문을 검사합니다. 상태 코드, 헤더, 쿠키, 리다이렉트, JSON 응답 단언에 관한 자세한 내용은 테스트 가이드의 [available assertions](testing.md#available-assertions)를 참고하세요. 리다이렉트가 도달하는 페이지를 확인하려면 [following redirects](testing.md#following-redirects)를 참고하세요.
