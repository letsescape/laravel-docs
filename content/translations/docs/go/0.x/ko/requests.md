<!-- # Requests -->
# Requests

- [Introduction](#introduction)
- [Accessing the request](#accessing-the-request)
- [Request path, host, and method](#request-path-host-and-method)
- [Request headers](#request-headers)
- [Content negotiation](#content-negotiation)
- [Cookies](#cookies)
- [Input](#input)
    - [Retrieving input](#retrieving-input)
    - [Query string input](#query-string-input)
    - [The raw body and JSON](#the-raw-body-and-json)
    - [Old input](#old-input)
- [Files](#files)
    - [Retrieving uploaded files](#retrieving-uploaded-files)
    - [File names, types, and extensions](#file-names-types-and-extensions)
    - [Keeping uploaded files](#keeping-uploaded-files)
- [Typed, validated input](#typed-validated-input)
- [Input in middleware](#input-in-middleware)
    - [Transforming input](#transforming-input)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel's `web.Request` lets you work with the HTTP request your application is currently handling. Through it, you may read the request's URL, headers, and cookies, as well as the input and files the client submitted. For example, a sign-up form's handler might read the name and email address the user typed, and an API endpoint might read the JSON its client sent. -->
Laravel의 `web.Request`를 사용하면 애플리케이션이 현재 처리하는 HTTP 요청을 다룰 수 있습니다. 요청의 URL, 헤더, 쿠키와 클라이언트가 제출한 입력 및 파일을 읽을 수 있습니다. 예를 들어 회원 가입 폼의 핸들러는 사용자가 입력한 이름과 이메일 주소를 읽고, API 엔드포인트는 클라이언트가 보낸 JSON을 읽을 수 있습니다.

<!-- For most forms and API endpoints, you won't need to read fields one at a time. Instead, you may describe the input you expect as a struct, and Laravel fills the struct and validates the input for you. -->
대부분의 폼과 API 엔드포인트에서는 필드를 하나씩 읽을 필요가 없습니다. 대신 예상하는 입력을 구조체로 정의하면 Laravel이 구조체를 채우고 입력의 유효성을 검증합니다.

<a name="accessing-the-request"></a>
<!-- ## Accessing the request -->
## Accessing the request

<!-- Every [handler](handlers.md) and [middleware](middleware.md) receives the current request as its first argument, so you read headers, cookies, route parameters, and input from `r`: -->
모든 [handler](handlers.md)와 [middleware](middleware.md)는 첫 번째 인수로 현재 요청을 받으므로, `r`에서 헤더, 쿠키, 라우트 파라미터, 입력을 읽습니다:

```go
package users

import (
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	id := r.PathValue("user")
	agent := r.Header.Get("User-Agent")

	// ...
	return web.Text(id + " (" + agent + ")")
}
```

<!-- Laravel reads the request's body before your handler runs, so JSON and form input are ready to use. A `web.Request` embeds Go's `*http.Request`, so the fields and methods you know from `net/http` keep their usual names, including `r.Method`, `r.URL`, `r.Header`, and `r.PathValue`. If a library takes a standard request, you may pass it `r.Request`. -->
Laravel은 핸들러가 실행되기 전에 요청 본문을 읽으므로 JSON과 폼 입력을 바로 사용할 수 있습니다. `web.Request`는 Go의 `*http.Request`를 임베드하므로, `r.Method`, `r.URL`, `r.Header`, `r.PathValue` 등 `net/http`에서 익숙한 필드와 메서드의 이름이 그대로 유지됩니다. 라이브러리가 표준 요청을 받는다면 `r.Request`를 전달할 수 있습니다.

<!-- The request is also a `context.Context`. When you run a query, call the cache, or call a function of your own that takes a `ctx`, pass `r` itself. -->
요청은 `context.Context`이기도 합니다. 쿼리를 실행하거나, 캐시를 호출하거나, `ctx`를 받는 직접 작성한 함수를 호출할 때는 `r` 자체를 전달하세요.

<a name="request-path-host-and-method"></a>
<!-- ## Request path, host, and method -->
## Request path, host, and method

<!-- Your handlers will often need to know where a request was sent. For example, you might highlight the current page in your navigation based on the request's path, or build a link from its full URL. The path and the method are fields of the standard request, and the request provides several methods for reading its URL and host: -->
핸들러에서는 요청이 어디로 전송되었는지 알아야 할 때가 많습니다. 예를 들어 요청 경로를 기준으로 탐색 메뉴에서 현재 페이지를 강조하거나 전체 URL로 링크를 만들 수 있습니다. 경로와 메서드는 표준 요청의 필드이며, 요청은 URL과 호스트를 읽는 여러 메서드를 제공합니다:

```go
import "net/http"

r.URL.Path     // "/users/1"
r.FullURL()    // "https://example.com/users/1?tab=posts"
r.Root()       // "https://example.com"
r.Host         // "example.com", with the port when the URL has one
r.Hostname()   // "example.com", without the port
r.IsSecure()   // Whether it was made over HTTPS
r.IP()         // The client's IP address, such as "203.0.113.5"
r.IPNetwork()  // The IPv4 address or IPv6 network, such as "2001:db8::/64"

if r.Method == http.MethodPost {
	// ...
}
```

<!-- To check whether the path matches a pattern, use `r.Is`. A `*` matches any part of the path, so `admin/*` matches `/admin/users` and `/admin/users/1`. If you pass several patterns, `r.Is` returns `true` when the path matches any of them: -->
경로가 패턴과 일치하는지 확인하려면 `r.Is`를 사용하세요. `*`는 경로의 어떤 부분과도 일치하므로, `admin/*`는 `/admin/users` 및 `/admin/users/1`과 일치합니다. 여러 패턴을 전달하면 `r.Is`는 경로가 하나라도 일치할 때 `true`를 반환합니다:

```go
if r.Is("admin/*") {
	// ...
}
```

<!-- If your application runs behind a load balancer, `r.IP`, `r.Host`, and `r.IsSecure` describe the load balancer's request to your application, not the client's original request. Once you [trust the load balancer as a proxy](middleware.md#trusting-proxies), they describe the client's request instead. -->
애플리케이션이 로드 밸런서 뒤에서 실행된다면 `r.IP`, `r.Host`, `r.IsSecure`는 클라이언트의 원래 요청이 아니라 로드 밸런서가 애플리케이션에 보내는 요청을 나타냅니다. [trust the load balancer as a proxy](middleware.md#trusting-proxies)하면 이 값들은 대신 클라이언트의 요청을 나타냅니다.

<!-- Sometimes you'll want to link to the current page with a different query string, for example when sorting a list or moving between pages. Use `r.FullURLWithQuery` to add or replace query parameters, and `r.FullURLWithoutQuery` to remove them. For example, on `https://example.com/users?page=2`: -->
목록을 정렬하거나 페이지 사이를 이동할 때처럼, 현재 페이지에 다른 쿼리 문자열을 사용한 링크를 만들고 싶을 때가 있습니다. 쿼리 매개변수를 추가하거나 바꾸려면 `r.FullURLWithQuery`를, 제거하려면 `r.FullURLWithoutQuery`를 사용하세요. 예를 들어 `https://example.com/users?page=2`에서는 다음과 같습니다:

```go
import "net/url"

r.FullURLWithQuery(url.Values{"sort": {"name"}}) // "https://example.com/users?page=2&sort=name"
r.FullURLWithoutQuery("page")                    // "https://example.com/users"
```

<!-- To read a route parameter like `{user}` in `/users/{user}`, use `r.PathValue` or `r.PathInt`. To learn more about route parameters, or about checking which route matched the request with `r.RouteIs`, check out the routing guide's sections on [route parameters](routing.md#route-parameters) and [accessing the current route](routing.md#accessing-the-current-route). -->
`/users/{user}`의 `{user}` 같은 라우트 매개변수를 읽으려면 `r.PathValue` 또는 `r.PathInt`를 사용하세요. 라우트 매개변수나 `r.RouteIs`로 요청과 일치한 라우트를 확인하는 방법에 대해 자세히 알아보려면 라우팅 가이드의 [route parameters](routing.md#route-parameters) 및 [accessing the current route](routing.md#accessing-the-current-route) 섹션을 참고하세요.

<a name="request-headers"></a>
<!-- ## Request headers -->
## Request headers

<!-- To read a header the client sent, like the browser's `User-Agent`, use the standard `r.Header.Get`. It returns `""` when the client didn't send the header. If your API authenticates clients with tokens, `r.BearerToken` reads the token from an `Authorization: Bearer` header, and also returns `""` when there is none: -->
브라우저의 `User-Agent`처럼 클라이언트가 보낸 헤더를 읽으려면 표준 `r.Header.Get`를 사용하세요. 클라이언트가 해당 헤더를 보내지 않았다면 `""`를 반환합니다. API가 토큰으로 클라이언트를 인증한다면 `r.BearerToken`는 `Authorization: Bearer` 헤더에서 토큰을 읽으며, 토큰이 없을 때도 `""`를 반환합니다:

```go
agent := r.Header.Get("User-Agent")

token := r.BearerToken()
```

<!-- Sometimes you'll need every header the client sent, such as to log what a webhook provider sends you while you set up its integration. `r.Header` is a standard `http.Header`, a map from each header's name to its values, so you may loop over it: -->
웹훅 연동을 설정하면서 웹훅 프로바이더가 보내는 내용을 기록할 때처럼, 클라이언트가 보낸 모든 헤더가 필요할 수 있습니다. `r.Header`는 각 헤더 이름을 값에 연결하는 맵인 표준 `http.Header`이므로 반복문으로 순회할 수 있습니다:

```go
import "log/slog"

for name, values := range r.Header {
	slog.InfoContext(r, "Webhook header.", "header", name, "values", values)
}
```

<!-- A client may send several values for one header name, like an `Accept` header sent more than once. `r.Header.Get` returns only the first value. To read all of them, use `r.Header.Values`: -->
클라이언트는 `Accept` 헤더를 여러 번 보내는 것처럼 하나의 헤더 이름에 여러 값을 보낼 수 있습니다. `r.Header.Get`는 첫 번째 값만 반환합니다. 모든 값을 읽으려면 `r.Header.Values`를 사용하세요:

```go
for _, value := range r.Header.Values("Accept") {
	// ...
}
```

<a name="content-negotiation"></a>
<!-- ## Content negotiation -->
## Content negotiation

<!-- Sometimes one URL serves several kinds of clients, such as a browser that wants an HTML page and a script that wants JSON. Each client lists the types of response it can handle in its `Accept` header, and the request offers a few methods for reading that list. -->
하나의 URL이 HTML 페이지를 원하는 브라우저와 JSON을 원하는 스크립트 등 여러 종류의 클라이언트를 지원할 수 있습니다. 각 클라이언트는 처리 가능한 응답 타입을 `Accept` 헤더에 나열하며, 요청에는 이 목록을 읽는 메서드가 있습니다.

<!-- To check whether the client accepts a type at all, use `r.Accepts`. For example, before you offer a CSV export of a report, you might check that the client can receive CSV: -->
클라이언트가 특정 타입을 수용하는지 확인하려면 `r.Accepts`를 사용하세요. 예를 들어 보고서의 CSV 내보내기를 제공하기 전에 클라이언트가 CSV를 받을 수 있는지 확인할 수 있습니다:

```go
if r.Accepts("text/csv") {
	// Offer the CSV export...
}
```

<!-- To respond in whichever format the client prefers, pass the types you offer to `r.Prefers`. It follows the order and quality values in the client's `Accept` header, and returns `""` when the client accepts none of your types. A request without an `Accept` header prefers the first type you list. For example, this handler serves a documentation page as Markdown to AI agents that ask for Markdown, and as HTML to browsers: -->
클라이언트가 선호하는 형식으로 응답하려면 제공하는 타입들을 `r.Prefers`에 전달하세요. 이 메서드는 클라이언트의 `Accept` 헤더에 있는 순서와 품질 값을 따르며, 클라이언트가 제공된 타입을 하나도 수용하지 않으면 `""`를 반환합니다. `Accept` 헤더가 없는 요청은 목록의 첫 번째 타입을 선호합니다. 예를 들어 다음 핸들러는 Markdown을 요청하는 AI 에이전트에는 문서 페이지를 Markdown으로, 브라우저에는 HTML로 제공합니다:

```go
package docs

import "go.laravel.com/web"

func Show(r *web.Request) *web.Response {
	markdown := "# Installation\n\nRun `laravel new example-app`."

	if r.Prefers("text/html", "text/markdown") == "text/markdown" {
		return web.Text(markdown).WithHeader("Content-Type", "text/markdown")
	}

	return web.View("docs.page", map[string]any{"markdown": markdown})
}
```

<!-- If you only need to know whether to answer with JSON, use `r.ExpectsJSON`. It returns `true` for every request to a route in `routes/api.go`, even when an API client like `curl` sends no `Accept` header, and for any request whose `Accept` header prefers JSON. Laravel makes the same check when it decides whether to render an error as JSON, so use `ExpectsJSON` for a handler that you register in both `routes/web.go` and `routes/api.go`. For example, this handler returns the posts as JSON to API clients, and as a page to everyone else: -->
JSON으로 응답할지 여부만 확인하면 된다면 `r.ExpectsJSON`를 사용하세요. 이 메서드는 `routes/api.go`에 있는 라우트로 들어오는 모든 요청에 대해, `curl` 같은 API 클라이언트가 `Accept` 헤더를 보내지 않더라도, 그리고 `Accept` 헤더가 JSON을 선호하는 모든 요청에 대해 `true`를 반환합니다. Laravel은 오류를 JSON으로 렌더링할지 결정할 때도 동일한 검사를 수행하므로, `routes/web.go`와 `routes/api.go` 양쪽에 등록하는 핸들러에서는 `ExpectsJSON`를 사용하세요. 예를 들어 다음 핸들러는 API 클라이언트에는 게시물을 JSON으로 반환하고, 나머지 모든 클라이언트에는 페이지로 반환합니다:

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	posts, err := model.Query[models.Post]().Get(r)
	if err != nil {
		return web.Fail(err)
	}

	if r.ExpectsJSON() {
		return web.JSON(posts)
	}

	return web.View("posts.index", posts)
}
```

<!-- Browsers and some frontend libraries, including Inertia, can load a page before the user clicks a link to it, so the page appears instantly when they do. These requests carry a `Sec-Purpose: prefetch` or `Purpose: prefetch` header, and `r.IsPrefetch` returns `true` for them. The user may never see a prefetched page, so skip side effects like counting a page view: -->
브라우저와 Inertia를 비롯한 일부 프런트엔드 라이브러리는 사용자가 링크를 클릭하기 전에 페이지를 로드할 수 있으므로, 클릭하는 즉시 페이지가 표시됩니다. 이러한 요청에는 `Sec-Purpose: prefetch` 또는 `Purpose: prefetch` 헤더가 포함되며, `r.IsPrefetch`는 이러한 요청에 대해 `true`를 반환합니다. 사용자가 미리 가져온 페이지를 전혀 보지 않을 수도 있으므로 페이지 조회수 집계와 같은 부수 효과는 건너뛰세요:

```go
if !r.IsPrefetch() {
	// Count the page view...
}
```

<a name="cookies"></a>
<!-- ## Cookies -->
## Cookies

<!-- To read a cookie's value (for example, the color theme a user picked), use `r.CookieValue`. It returns `""` when the browser didn't send the cookie, so you may pair it with `cmp.Or` for a default: -->
쿠키 값(예: 사용자가 선택한 색상 테마)을 읽으려면 `r.CookieValue`를 사용하세요. 브라우저가 쿠키를 보내지 않으면 `""`를 반환하므로, `cmp.Or`와 함께 사용하여 기본값을 지정할 수 있습니다:

```go
theme := cmp.Or(r.CookieValue("theme"), "light")
```

<!-- To inspect the `*http.Cookie` itself or tell an empty cookie from a missing one, use `r.Cookie`, which returns `http.ErrNoCookie` when the browser didn't send the cookie: -->
`*http.Cookie` 자체를 살펴보거나 값이 빈 쿠키와 없는 쿠키를 구분하려면 `r.Cookie`를 사용하세요. 브라우저가 쿠키를 보내지 않았다면 `http.ErrNoCookie`를 반환합니다:

```go
if c, err := r.Cookie("theme"); err == nil {
	// ...
}
```

<!-- On routes in the `web` middleware group, Laravel encrypts your cookies, so `r.CookieValue` and `c.Value` hold the decrypted value. If the browser changed the cookie's value, `r.CookieValue` returns `""` and `r.Cookie` returns `http.ErrNoCookie` as if the browser hadn't sent it. To learn more about setting and deleting cookies, check out the cookies guide's section on [sending cookies](cookies.md#sending-cookies). -->
`web` 미들웨어 그룹의 라우트에서는 Laravel이 쿠키를 암호화하므로, `r.CookieValue`와 `c.Value`에는 복호화된 값이 들어 있습니다. 브라우저가 쿠키 값을 변경했다면, 쿠키를 보내지 않은 것처럼 `r.CookieValue`는 `""`를, `r.Cookie`는 `http.ErrNoCookie`를 반환합니다. 쿠키를 설정하고 삭제하는 방법은 쿠키 가이드의 [sending cookies](cookies.md#sending-cookies) 절을 참고하세요.

<a name="input"></a>
<!-- ## Input -->
## Input

<a name="retrieving-input"></a>
<!-- ### Retrieving input -->
### Retrieving input

<!-- A request's body input comes from a JSON object, a URL-encoded form, or a `multipart/form-data` body. You read body input by defining a struct with `json` tags for the fields you expect, so your handler only sees what it asks for and query string parameters can't bleed into form or JSON bodies. When those fields need validation rules such as a maximum length, use [`r.Validate`](#typed-validated-input). When you don't need validation rules, decode the body directly with `r.Bind`: -->
요청 본문 입력은 JSON 객체, URL 인코딩된 폼, 또는 `multipart/form-data` 본문에서 가져옵니다. 예상하는 필드에 `json` 태그를 붙인 구조체를 정의하여 본문 입력을 읽습니다. 따라서 핸들러는 요청한 필드만 보며 쿼리 문자열 파라미터가 폼이나 JSON 본문에 섞이지 않습니다. 필드에 최대 길이 등의 유효성 검증 규칙이 필요하다면 [`r.Validate`](#typed-validated-input)를 사용하세요. 유효성 검증 규칙이 필요하지 않다면 `r.Bind`로 본문을 직접 디코딩하세요:

```go
package users

import "go.laravel.com/web"

type newUser struct {
	Name      string   `json:"name"`
	Email     string   `json:"email"`
	Roles     []string `json:"roles"`
	Subscribe bool     `json:"subscribe"`
}

func Store(r *web.Request) *web.Response {
	input, err := r.Bind[newUser]()
	if err != nil {
		return web.Fail(err)
	}

	// Store the user...

	return web.RedirectRoute("users.index")
}
```

<!-- `r.Bind` reads form text as whatever type the field asks for. For example, `age=42` fills an `int`, and a checked checkbox's `on` fills a `bool` with `true`. Nested form fields fill nested structs and slices, so `address[city]` fills the `City` field of an `Address` struct, and `items[0][sku]` fills the `SKU` of the first item in an `Items` slice. If the request doesn't send a field, the struct's field keeps its zero value. If you need to bind into an already-populated struct, call `r.BindInto(&input)`. -->
`r.Bind`는 폼 텍스트를 필드가 요구하는 타입으로 읽습니다. 예를 들어, `age=42`는 `int`를 채우고, 선택된 체크박스의 `on`은 `bool`를 `true`로 채웁니다. 중첩된 폼 필드는 중첩된 구조체와 슬라이스를 채우므로, `address[city]`는 `Address` 구조체의 `City` 필드를 채우고, `items[0][sku]`는 `Items` 슬라이스의 첫 번째 항목에 있는 `SKU`를 채웁니다. 요청에서 필드를 보내지 않으면 구조체의 해당 필드는 제로 값을 유지합니다. 이미 값이 채워진 구조체에 바인딩해야 한다면 `r.BindInto(&input)`를 호출하세요.

<!-- If a value doesn't fit the field's type (like `age=abc`), `r.Bind` returns an [invalid input](errors.md#invalid-input) error that names every wrong field with a message like "The age field must be an integer." Pass the error to `web.Fail` as it is, and Laravel responds as it does to failed validation: it redirects a browser back to the form, and gives other clients a `422` response. To change a message or give a field a friendlier name, use [`r.Validate`](#typed-validated-input) instead. -->
값이 필드 타입에 맞지 않으면(예: `age=abc`), `r.Bind`는 잘못된 모든 필드를 명시하고 "The age field must be an integer."와 같은 메시지를 제공하는 [invalid input](errors.md#invalid-input) 오류를 반환합니다. 이 오류를 그대로 `web.Fail`에 전달하면 Laravel은 유효성 검사 실패 시와 동일하게 응답합니다. 브라우저는 폼으로 다시 리디렉션하고, 다른 클라이언트에는 `422` 응답을 보냅니다. 메시지를 변경하거나 필드에 더 친숙한 이름을 지정하려면 대신 [`r.Validate`](#typed-validated-input)를 사용하세요.

<!-- Laravel's default middleware trim whitespace from every string of input except passwords, and turn empty strings into `nil`, so a field the user left blank reads as missing. They do this for the query string and the body alike. To learn more about turning either one off or exempting a field, check out the middleware guide's section on [customizing the defaults](middleware.md#customizing-the-defaults). -->
Laravel의 기본 미들웨어는 비밀번호를 제외한 모든 입력 문자열의 앞뒤 공백을 제거하고 빈 문자열을 `nil`로 변환하므로, 사용자가 비워 둔 필드는 누락된 것으로 읽힙니다. 쿼리 문자열과 본문 모두에 동일하게 적용됩니다. 둘 중 하나를 비활성화하거나 특정 필드를 제외하는 방법에 대한 자세한 내용은 미들웨어 가이드의 [customizing the defaults](middleware.md#customizing-the-defaults) 섹션을 참고하세요.

<a name="query-string-input"></a>
<!-- ### Query string input -->
### Query string input

<!-- A search or listing page usually reads its filters from the query string, like `/products?status=archived&max_price=50`. Describe the parameters as a struct with `json` tags and call `r.Query` or `r.QueryInto`. They read only the query string, ignoring any body the request has, and parse text into dates, numbers, slices, and other typed fields: -->
검색 또는 목록 페이지는 일반적으로 `/products?status=archived&max_price=50`와 같은 쿼리 문자열에서 필터를 읽습니다. 매개변수를 `json` 태그가 있는 구조체로 정의하고 `r.Query` 또는 `r.QueryInto`를 호출하세요. 이들은 요청에 포함된 본문을 무시하고 쿼리 문자열만 읽으며, 텍스트를 날짜, 숫자, 슬라이스 및 기타 타입이 지정된 필드로 파싱합니다:

```go
package products

import (
	"fmt"

	"go.laravel.com/date"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type ProductFilters struct {
	Q        string     `json:"q"`
	Page     int        `json:"page"`
	Status   string     `json:"status"`
	MaxPrice *float64   `json:"max_price"`
	Since    *date.Date `json:"since"`
}

func (f *ProductFilters) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Page, rule.Min(1)),
		rule.Field(&f.Status, rule.In("active", "archived")),
	)
}

func Index(r *web.Request) *web.Response {
	filters := ProductFilters{Page: 1}
	if err := r.QueryInto(&filters); err != nil {
		return web.Fail(err)
	}

	// List the products...

	return web.Text(fmt.Sprintf("Page %d for %q", filters.Page, filters.Q))
}
```

<!-- `r.Query` and `r.QueryInto` are lenient for optional fields. When a visitor submits a blank search form (`?q=&page=`) or opens a stale bookmark (`?status=deleted&page=abc&page=0`), Laravel drops the bad parameter and keeps the field's zero value (or its starting value in `r.QueryInto`, like `Page: 1` above) instead of failing the page. -->
`r.Query`와 `r.QueryInto`는 선택적 필드를 관대하게 처리합니다. 방문자가 빈 검색 폼(`?q=&page=`)을 제출하거나 오래된 북마크(`?status=deleted&page=abc&page=0`)를 열면, Laravel은 페이지를 실패로 처리하는 대신 잘못된 매개변수를 버리고 필드의 제로 값(또는 위의 `Page: 1`처럼 `r.QueryInto`에서의 초기값)을 유지합니다.

<!-- When a query parameter is required (like `code` and `state` on an OAuth callback), add `rule.Required` in `Rules()`. If a required parameter is missing, blank, or invalid, `r.Query` returns a `400 Bad Request` error wrapping `*web.InputError`: API clients receive a `400` JSON response listing each field's errors, and browsers receive a `400` error page rather than a redirect: -->
쿼리 매개변수가 필수인 경우(OAuth 콜백의 `code`와 `state` 등), `Rules()`에 `rule.Required`를 추가하세요. 필수 매개변수가 누락되거나 비어 있거나 유효하지 않으면, `r.Query`는 `*web.InputError`를 감싸는 `400 Bad Request` 오류를 반환합니다. API 클라이언트는 각 필드의 오류가 나열된 `400` JSON 응답을 받고, 브라우저는 리디렉션 대신 `400` 오류 페이지를 받습니다:

```go
type OAuthCallback struct {
	Code  string `json:"code"`
	State string `json:"state"`
}

func (f *OAuthCallback) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Code, rule.Required),
		rule.Field(&f.State, rule.Required),
	)
}

func Callback(r *web.Request) *web.Response {
	params, err := r.Query[OAuthCallback]()
	if err != nil {
		return web.Fail(err)
	}

	// Exchange params.Code and verify params.State...
	return web.Redirect("/")
}
```

<a name="the-raw-body-and-json"></a>
<!-- ### The raw body and JSON -->
### The raw body and JSON

<!-- `r.Validate` and `r.Bind` only read named fields, so they can't read a JSON body whose top level is an array or a single value, for example `[{"sku": "A-1", "quantity": 2}]`. To decode the JSON body directly into any type, call `r.JSON[T]()`, which returns a `400` error for empty or malformed JSON and leaves `r.Body` readable again (use `r.JSONInto(&dst)` to decode into an existing value): -->
`r.Validate` 및 `r.Bind`은 이름이 있는 필드만 읽으므로 최상위 수준이 배열이나 단일 값인 JSON 본문(예: `[{"sku": "A-1", "quantity": 2}]`)은 읽을 수 없습니다. JSON 본문을 원하는 타입으로 직접 디코딩하려면 `r.JSON[T]()`을 호출하세요. JSON이 비어 있거나 형식이 잘못된 경우 `400` 오류를 반환하며, `r.Body`을 다시 읽을 수 있는 상태로 둡니다(기존 값에 디코딩하려면 `r.JSONInto(&dst)` 사용):

```go
package orders

import (
	"fmt"

	"go.laravel.com/web"
)

type item struct {
	SKU      string `json:"sku"`
	Quantity int    `json:"quantity"`
}

func Import(r *web.Request) *web.Response {
	items, err := r.JSON[[]item]()
	if err != nil {
		return web.Fail(err)
	}

	// Import the items...

	return web.Text(fmt.Sprintf("Imported %d items", len(items)))
}
```

<!-- Sometimes you need the exact bytes the client sent, for example to verify the signature on a webhook from Stripe. Laravel reads a form or JSON body before your handler runs, but leaves the body's bytes in place, so you may read `r.Body` as you would in any Go program. It holds the body exactly as the client sent it, before Laravel trims any whitespace. For a JSON body, that's the JSON text (`{"name":"  Taylor  "}`). For a URL-encoded form, it's the encoded text (`name=++Taylor++`). For a `multipart/form-data` body, `r.Body` is empty, because Laravel saves uploaded files to disk as it reads the body rather than keeping the body in memory: -->
Stripe 웹훅의 서명을 검증하는 경우처럼 클라이언트가 보낸 정확한 바이트가 필요할 때가 있습니다. Laravel은 핸들러가 실행되기 전에 폼 또는 JSON 본문을 읽지만 본문의 바이트를 그대로 남겨 두므로, 일반적인 Go 프로그램에서처럼 `r.Body`을 읽을 수 있습니다. 여기에는 Laravel이 공백을 제거하기 전, 클라이언트가 보낸 그대로의 본문이 담겨 있습니다. JSON 본문이라면 JSON 텍스트(`{"name":"  Taylor  "}`)입니다. URL 인코딩된 폼이라면 인코딩된 텍스트(`name=++Taylor++`)입니다. `multipart/form-data` 본문의 경우 Laravel이 본문을 메모리에 보관하는 대신 본문을 읽으면서 업로드된 파일을 디스크에 저장하므로 `r.Body`은 비어 있습니다:

```go
import "io"

payload, err := io.ReadAll(r.Body)
if err != nil {
	return web.Fail(err)
}

signature := r.Header.Get("Stripe-Signature")

// Verify the signature against the payload...
```

<a name="old-input"></a>
<!-- ### Old input -->
### Old input

<!-- When a form fails validation, Laravel flashes the form's input to the [session](session.md#flash-data), so you can fill the form back in with what the user typed. Your views usually read this old input with `old`. To learn more, check out the templates guide's section on [validation errors and old input](templates.md#validation-errors-and-old-input). -->
폼의 유효성 검증이 실패하면 Laravel은 폼 입력을 [session](session.md#flash-data)에 플래시 데이터로 저장하여, 사용자가 입력한 값으로 폼을 다시 채울 수 있게 합니다. 뷰에서는 보통 `old`로 이전 입력을 읽습니다. 자세한 내용은 템플릿 가이드의 [validation errors and old input](templates.md#validation-errors-and-old-input) 절을 참고하세요.

<!-- If you'd like to read old input in a handler instead, use the session's `OldInput` method. It returns the field's value and whether the old input had the field: -->
핸들러에서 이전 입력을 읽으려면 세션의 `OldInput` 메서드를 사용하세요. 이 메서드는 필드의 값과 이전 입력에 해당 필드가 있었는지를 반환합니다:

```go
email, ok := r.Session().OldInput("email")
```

<!-- To flash input yourself (for example, after a check of your own fails), redirect back with the request's input. Laravel never keeps the `password`, `password_confirmation`, and `current_password` fields in old input: -->
직접 입력값을 플래시하려면(예: 자체 검사에 실패한 경우), 요청의 입력값과 함께 이전 페이지로 리디렉션하세요. Laravel은 이전 입력값에 `password`, `password_confirmation`, `current_password` 필드를 절대 보관하지 않습니다:

```go
return web.Back().WithInput()
```

<!--
> [!NOTE]
> If your application uses [Inertia](inertia.md), you don't need old input. Inertia forms keep the user's input in the browser.
-->
> [!NOTE]
> 애플리케이션에서 [Inertia](inertia.md)을 사용한다면 이전 입력값이 필요하지 않습니다. Inertia 폼은 사용자의 입력값을 브라우저에 보관합니다.

<a name="files"></a>
<!-- ## Files -->
## Files

<a name="retrieving-uploaded-files"></a>
<!-- ### Retrieving uploaded files -->
### Retrieving uploaded files

<!-- When a user uploads an avatar or attaches photos to a post, the files arrive in a `multipart/form-data` body, so the form needs `enctype="multipart/form-data"`. Declare each upload as a `*web.Upload` field (or `[]*web.Upload` for a multi-file input like `<input type="file" name="photos[]" multiple>`) on your input struct and read it with `r.Validate` or `r.Bind`. A `*web.Upload` field is `nil` when the user didn't choose a file: -->
사용자가 아바타를 업로드하거나 게시물에 사진을 첨부하면 파일이 `multipart/form-data` 본문으로 전달되므로 폼에 `enctype="multipart/form-data"`이 필요합니다. 입력 구조체에서 각 업로드를 `*web.Upload` 필드로 선언하고(`<input type="file" name="photos[]" multiple>` 같은 다중 파일 입력의 경우 `[]*web.Upload`), `r.Validate` 또는 `r.Bind`으로 읽으세요. 사용자가 파일을 선택하지 않으면 `*web.Upload` 필드는 `nil`입니다:

```go
package avatars

import "go.laravel.com/web"

type UpdateAvatar struct {
	Avatar *web.Upload   `json:"avatar"`
	Photos []*web.Upload `json:"photos"`
}

func Update(r *web.Request) *web.Response {
	form, err := r.Bind[UpdateAvatar]()
	if err != nil {
		return web.Fail(err)
	}

	if form.Avatar != nil {
		// ...
	}

	for _, photo := range form.Photos {
		// ...
	}

	return web.Back()
}
```

<!-- To check a file's type and size before you use it, add file rules in `Rules()` and call `r.Validate`. To learn more, check out the validation guide's section on [validating files](validation.md#files). -->
파일을 사용하기 전에 타입과 크기를 확인하려면 `Rules()`에 파일 규칙을 추가하고 `r.Validate`을 호출하세요. 자세한 내용은 유효성 검사 가이드의 [validating files](validation.md#files) 섹션을 참고하세요.

<!-- By default, a form with uploads may be up to 16 MiB, and may upload at most 20 files. If a route accepts larger files, raise its limit with `Limits`, for example `.Limits(web.Limits{Uploads: 100 << 20})` for 100 MiB. To allow more files, set the `SERVER_MAX_FILE_UPLOADS` environment variable. A form over either limit gets a `413` response before your handler runs. To learn more, check out the routing guide's section on [request limits](routing.md#request-limits). -->
기본적으로 업로드를 포함한 폼의 크기는 최대 16 MiB이며, 최대 20개의 파일을 업로드할 수 있습니다. 라우트에서 더 큰 파일을 허용한다면 `Limits`로 제한을 늘리세요. 예를 들어 100 MiB를 허용하려면 `.Limits(web.Limits{Uploads: 100 << 20})`을 사용합니다. 더 많은 파일을 허용하려면 `SERVER_MAX_FILE_UPLOADS` 환경 변수를 설정하세요. 두 제한 중 하나라도 초과하는 폼은 핸들러가 실행되기 전에 `413` 응답을 받습니다. 자세한 내용은 라우팅 가이드의 [request limits](routing.md#request-limits) 섹션을 참고하세요.

<a name="file-names-types-and-extensions"></a>
<!-- ### File names, types, and extensions -->
### File names, types, and extensions

<!-- A `*web.Upload` tells you about the file the user uploaded, including its size and type: -->
`*web.Upload`은 크기와 타입을 비롯해 사용자가 업로드한 파일에 관한 정보를 제공합니다:

```go
avatar.Name          // "Taylor's photo.PNG"
avatar.Size          // In bytes
avatar.ContentType() // "image/png"
avatar.Extension()   // "png"
```

<!-- Laravel determines `ContentType` and `Extension` by reading the file's own bytes, not by trusting the name the user gave it. So decide what to accept from `ContentType`. When Laravel can't recognize a file's type, `ContentType` returns `application/octet-stream` and `Extension` returns `""`. -->
Laravel은 사용자가 지정한 이름을 신뢰하지 않고 파일 자체의 바이트를 읽어 `ContentType`과 `Extension`을 결정합니다. 따라서 허용할 파일은 `ContentType`으로 판단하세요. Laravel이 파일 타입을 인식할 수 없으면 `ContentType`은 `application/octet-stream`을, `Extension`은 `""`를 반환합니다.

<!--
> [!WARNING]
> `Name` is the name the user's browser sent, with any directory removed. Never trust it to decide what a file is, and never use it as a path.
-->
> [!WARNING]
> `Name`은 사용자의 브라우저가 보낸 이름에서 디렉터리를 모두 제거한 이름입니다. 파일이 무엇인지 판단할 때 절대 이 이름을 신뢰하지 말고, 경로로도 절대 사용하지 마세요.

<!-- Sometimes you'll want to read an uploaded file's contents yourself, such as to import the contacts in a CSV file. Laravel saves each upload to a temporary file, and `Open` opens that file for reading. For example, this handler reads an uploaded CSV file one row at a time, so even a large file never sits in memory all at once, and adds each row to a `contacts` table: -->
CSV 파일의 연락처를 가져오는 경우처럼 업로드 파일의 내용을 직접 읽어야 할 수 있습니다. Laravel은 각 업로드를 임시 파일에 저장하며, `Open`은 해당 파일을 읽기용으로 엽니다. 예를 들어 다음 핸들러는 업로드된 CSV 파일을 한 행씩 읽어 각 행을 `contacts` 테이블에 추가합니다. 따라서 파일이 커도 전체 내용을 한 번에 메모리에 올리지 않습니다:

```go
package contacts

import (
	"encoding/csv"
	"errors"
	"io"
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/web"
)

func Import(r *web.Request) *web.Response {
	var form struct {
		Contacts *web.Upload `json:"contacts"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	if form.Contacts == nil {
		return web.Abortf(http.StatusUnprocessableEntity, "Choose a CSV file to import.")
	}

	file, err := form.Contacts.Open()
	if err != nil {
		return web.Fail(err)
	}
	defer file.Close()

	rows := csv.NewReader(file)
	rows.FieldsPerRecord = 2

	for {
		row, err := rows.Read()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return web.Abortf(
				http.StatusUnprocessableEntity,
				"Each row needs a name and an email address.",
			)
		}

		contact := db.Values{"name": row[0], "email": row[1]}
		if err := db.Table("contacts").Insert(r, contact); err != nil {
			return web.Fail(err)
		}
	}

	return web.Back()
}
```

<!-- If a library reads the file itself, such as an image processor that takes a file name, pass it `Path`, which returns where the temporary file is: -->
파일 이름을 받는 이미지 처리기처럼 라이브러리가 파일을 직접 읽는다면, 임시 파일의 위치를 반환하는 `Path`를 전달하세요:

```go
path := upload.Path()
```

<a name="keeping-uploaded-files"></a>
<!-- ### Keeping uploaded files -->
### Keeping uploaded files

<!-- Laravel saves each upload in a temporary file, and deletes it once the response has been sent. To keep an upload, store it on one of your [storage disks](filesystem.md) with `Store` before your handler returns. Pass the request, the disk, and the directory to store the file in, and Laravel gives the file a unique, randomly generated name with the right extension: -->
Laravel은 각 업로드를 임시 파일에 저장하고 응답 전송이 끝나면 삭제합니다. 업로드를 보관하려면 핸들러가 반환하기 전에 `Store`로 [storage disks](filesystem.md) 중 하나에 저장하세요. 요청, 디스크, 파일을 저장할 디렉터리를 전달하면 Laravel이 올바른 확장자를 가진 고유한 임의 이름을 파일에 지정합니다:

```go
import "go.laravel.com/storage"

path, err := avatar.Store(r, storage.Use("public"), "avatars")
```

<!-- `Store` returns the file's path on the disk, which you may save in your database to find the file again later. -->
`Store`는 디스크에서 파일의 경로를 반환합니다. 이 경로를 데이터베이스에 저장해 나중에 파일을 다시 찾을 수 있습니다.

<!-- If you'd like to choose the file's name yourself, use `StoreAs` and pass the name after the directory: -->
파일 이름을 직접 지정하려면 `StoreAs`를 사용하고 디렉터리 뒤에 이름을 전달하세요:

```go
path, err := avatar.StoreAs(r, storage.Use("public"), "avatars", "profile.png")
```

<!-- To learn more about storing uploads, including validating an upload first, check out the file storage guide's section on [file uploads](filesystem.md#file-uploads). -->
업로드한 파일을 먼저 검증하는 방법을 비롯해 업로드한 파일을 저장하는 방법을 자세히 알아보려면 파일 스토리지 가이드의 [file uploads](filesystem.md#file-uploads) 섹션을 확인하세요.

<a name="typed-validated-input"></a>
<!-- ## Typed, validated input -->
## Typed, validated input

<!-- To receive a form's input as a type of your own, describe the fields in a struct with `json` tags, give the struct a `Rules` method, and call `r.Validate` in your handler. For example, this handler receives a new user's name and email address: -->
폼 입력을 자체 타입으로 받으려면 `json` 태그를 사용한 구조체에 필드를 정의하고, 구조체에 `Rules` 메서드를 추가한 뒤 핸들러에서 `r.Validate`를 호출하세요. 예를 들어 다음 핸들러는 새 사용자의 이름과 이메일 주소를 받습니다:

```go
package users

import (
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type NewUser struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (f *NewUser) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(100)),
		rule.Field(&f.Email, rule.Required, rule.Email),
	)
}

func Store(r *web.Request) *web.Response {
	user, err := r.Validate[NewUser]()
	if err != nil {
		return web.Fail(err)
	}

	// Store the user...

	return web.RedirectRoute("users.index")
}
```

<!-- When the input passes its rules, `Validate` fills the struct and your handler carries on. Otherwise, pass the error to `web.Fail` as it is. Laravel redirects a browser back to the form with the errors and the input the user typed, and gives an API client a `422` JSON response that lists the errors. To learn more about the rules you may use, check out the [validation guide](validation.md). -->
입력이 규칙을 통과하면 `Validate`가 구조체를 채우고 핸들러가 계속 실행됩니다. 그렇지 않으면 오류를 그대로 `web.Fail`에 전달하세요. Laravel은 오류와 사용자가 입력한 값과 함께 브라우저를 폼으로 리다이렉트하며, API 클라이언트에는 오류 목록이 있는 `422` JSON 응답을 보냅니다. 사용할 수 있는 규칙은 [validation guide](validation.md)를 참고하세요.

<a name="input-in-middleware"></a>
<!-- ## Input in middleware -->
## Input in middleware

<!-- [Middleware](middleware.md) receive the request too, and read input with the same methods as handlers. The first call to `r.Bind` or `r.Validate` reads the body, so a route middleware sees the fields of a form or JSON body as a handler does. For example, this middleware logs the email address of every login attempt: -->
[Middleware](middleware.md)도 요청을 받으며, 핸들러와 같은 메서드로 입력을 읽습니다. `r.Bind` 또는 `r.Validate`의 첫 호출이 본문을 읽으므로 라우트 미들웨어도 핸들러처럼 폼이나 JSON 본문의 필드를 볼 수 있습니다. 예를 들어 다음 미들웨어는 모든 로그인 시도의 이메일 주소를 기록합니다:

```go
package auth

import (
	"log/slog"

	"go.laravel.com/web"
)

type LogLoginAttempts struct{}

func (LogLoginAttempts) Handle(r *web.Request, next web.Next) *web.Response {
	var form struct {
		Email string `json:"email"`
	}
	if err := r.BindInto(&form); err == nil && form.Email != "" {
		slog.InfoContext(r, "Login attempt.", "email", form.Email)
	}

	return next(r)
}
```

<!-- Read body input only in middleware you attach to routes or groups. A [global middleware](middleware.md#global-middleware) runs before Laravel applies the route's [request limits](routing.md#request-limits), so reading body input there would hold every route to the default limits. To normalize input in a global middleware without forcing the body to load, use [`r.Transform`](#transforming-input). -->
본문 입력은 라우트나 그룹에 연결한 미들웨어에서만 읽으세요. [global middleware](middleware.md#global-middleware)는 Laravel이 라우트의 [request limits](routing.md#request-limits)를 적용하기 전에 실행되므로, 이곳에서 본문 입력을 읽으면 모든 라우트에 기본 제한이 적용됩니다. 전역 미들웨어에서 본문 로드를 강제하지 않고 입력을 정규화하려면 [`r.Transform`](#transforming-input)을 사용하세요.

<a name="transforming-input"></a>
<!-- ### Transforming input -->
### Transforming input

<!-- Sometimes a middleware should change a field whenever it's read across every route, without forcing the body to load. For that, use `r.Transform`. Laravel calls your function with each value's "dot" notation key and the value, and uses the value your function returns. It runs your function on the input the request has so far, and again on the body's fields once the request reads them. Laravel's own `TrimStrings` and `ConvertEmptyStrings` middleware work this way. For example, this middleware lowercases the `email` field: -->
미들웨어가 본문 로드를 강제하지 않으면서, 모든 라우트에서 필드를 읽을 때마다 그 값을 바꿔야 할 수 있습니다. 이때는 `r.Transform`을 사용하세요. Laravel은 각 값의 점 표기법 키와 값을 함수에 전달하고, 함수가 반환한 값을 사용합니다. 현재 요청에 있는 입력에 함수를 실행하고, 요청이 본문 필드를 읽으면 그 필드에 다시 실행합니다. Laravel 자체의 `TrimStrings` 및 `ConvertEmptyStrings` 미들웨어도 이렇게 작동합니다. 예를 들어 다음 미들웨어는 `email` 필드를 소문자로 바꿉니다:

```go
package input

import (
	"strings"

	"go.laravel.com/web"
)

type LowercaseEmails struct{}

func (LowercaseEmails) Handle(r *web.Request, next web.Next) *web.Response {
	r.Transform(func(key string, value any) any {
		if email, ok := value.(string); ok && key == "email" {
			return strings.ToLower(email)
		}

		return value
	})

	return next(r)
}
```

<!-- If you only need to lowercase or uppercase specific fields on an input struct, you may tag those fields directly with `transform:"lowercase"` or `transform:"uppercase"` instead of writing a middleware. To learn more, check out the validation guide's section on [transforming input fields](validation.md#transforming-input-fields). -->
입력 구조체의 특정 필드만 소문자나 대문자로 바꾸려면 미들웨어를 작성하는 대신 해당 필드에 `transform:"lowercase"` 또는 `transform:"uppercase"` 태그를 직접 붙일 수 있습니다. 자세한 내용은 유효성 검증 가이드의 [transforming input fields](validation.md#transforming-input-fields) 절을 참고하세요.
