<!-- # Requests -->
# Requests

<!--
- [Introduction](#introduction)
- [Typed, validated input](#typed-validated-input)
- [Accessing the request](#accessing-the-request)
- [Request path, host, and method](#request-path-host-and-method)
- [Request headers](#request-headers)
- [Content negotiation](#content-negotiation)
- [Cookies](#cookies)
- [Input](#input)
    - [Retrieving input](#retrieving-input)
    - [Determining if input is present](#determining-if-input-is-present)
    - [Typed input values](#typed-input-values)
    - [Binding input to a struct](#binding-input-to-a-struct)
    - [The raw body and JSON lists](#the-raw-body)
    - [Old input](#old-input)
- [Files](#files)
    - [Retrieving uploaded files](#retrieving-uploaded-files)
    - [File names, types, and extensions](#file-names-types-and-extensions)
    - [Keeping uploaded files](#keeping-uploaded-files)
- [Input in middleware](#input-in-middleware)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Typed, validated input](#typed-validated-input)
- [Accessing the request](#accessing-the-request)
- [Request path, host, and method](#request-path-host-and-method)
- [Request headers](#request-headers)
- [Content negotiation](#content-negotiation)
- [Cookies](#cookies)
- [Input](#input)
    - [Retrieving input](#retrieving-input)
    - [Determining if input is present](#determining-if-input-is-present)
    - [Typed input values](#typed-input-values)
    - [Binding input to a struct](#binding-input-to-a-struct)
    - [The raw body and JSON lists](#the-raw-body)
    - [Old input](#old-input)
- [Files](#files)
    - [Retrieving uploaded files](#retrieving-uploaded-files)
    - [File names, types, and extensions](#file-names-types-and-extensions)
    - [Keeping uploaded files](#keeping-uploaded-files)
- [Input in middleware](#input-in-middleware)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel's `web.Request` lets you work with the HTTP request your application is currently handling. Through it, you may read the request's URL, headers, and cookies, as well as the input and files the client submitted. For example, a sign-up form's handler might read the name and email address the user typed, a search page might read its terms from the query string, and an API endpoint might read the JSON its client sent. -->
Laravel의 `web.Request`를 사용하면 애플리케이션이 현재 처리 중인 HTTP 요청을 다룰 수 있습니다. 이를 통해 요청의 URL, 헤더, 쿠키뿐 아니라 클라이언트가 제출한 입력과 파일도 읽을 수 있습니다. 예를 들어, 회원 가입 폼의 핸들러는 사용자가 입력한 이름과 이메일 주소를 읽고, 검색 페이지는 쿼리 문자열에서 검색어를 읽고, API 엔드포인트는 클라이언트가 보낸 JSON을 읽을 수 있습니다.

<!-- You read every kind of input with the same methods, so `r.String("email")` returns the email address whether it arrived in a form, a query string, or a JSON body. For most forms and API endpoints, you won't read fields one at a time. Instead, you may describe the input you expect as a struct and let Laravel validate it. -->
모든 종류의 입력을 동일한 메서드로 읽으므로, `r.String("email")`는 이메일 주소가 폼, 쿼리 문자열, JSON 본문 중 어디로 전달되었든 해당 주소를 반환합니다. 대부분의 폼과 API 엔드포인트에서는 필드를 하나씩 읽지 않습니다. 대신 예상하는 입력을 구조체로 정의하고 Laravel이 유효성을 검사하도록 할 수 있습니다.

<a name="typed-validated-input"></a>
<!-- ## Typed, validated input -->
## Typed, validated input

<!-- To receive a form's input as a type of your own, describe the fields in a struct with `json` tags, give the struct a `Rules` method, and call `r.Validate` in your handler. For example, this handler receives a new user's name and email address: -->
폼의 입력을 직접 정의한 타입으로 받으려면, `json` 태그를 사용해 구조체의 필드를 정의하고, 구조체에 `Rules` 메서드를 추가한 다음, 핸들러에서 `r.Validate`를 호출하세요. 예를 들어, 다음 핸들러는 새 사용자의 이름과 이메일 주소를 받습니다:

```go
package users

import (
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type NewUser struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (NewUser) Rules() validation.Rules {
	return validation.Rules{
		"name":  {rule.Required, rule.Max(100)},
		"email": {rule.Required, rule.Email},
	}
}

func Store(r *web.Request) *web.Response {
	var user NewUser
	if err := r.Validate(&user); err != nil {
		return web.Fail(err)
	}

	// Store the user...

	return web.RedirectRoute("users.index")
}
```

<!-- When the input passes its rules, `Validate` fills the struct and your handler carries on. Otherwise, pass the error to `web.Fail` as it is. Laravel redirects a browser back to the form with the errors and the input the user typed, and gives an API client a `422` JSON response that lists the errors. To learn more about the rules you may use, check out the [validation guide](validation.md). -->
입력이 규칙을 통과하면 `Validate`가 구조체를 채우고 핸들러가 계속 실행됩니다. 그렇지 않으면 오류를 그대로 `web.Fail`에 전달하세요. Laravel은 오류와 사용자가 입력한 값을 함께 전달하며 브라우저를 폼으로 다시 리디렉션하고, API 클라이언트에는 오류 목록이 담긴 `422` JSON 응답을 제공합니다. 사용할 수 있는 규칙에 대해 자세히 알아보려면 [validation guide](validation.md)를 확인하세요.

<a name="accessing-the-request"></a>
<!-- ## Accessing the request -->
## Accessing the request

<!-- Sometimes a handler needs more than a form's fields, such as a header, a cookie, or input that no struct describes. Every [handler](handlers.md) and [middleware](middleware.md) receives the current request as its first argument, so you read these values from `r`: -->
때로는 핸들러에 폼의 필드 외에도 헤더, 쿠키 또는 어떤 구조체에도 정의되지 않은 입력이 필요합니다. 모든 [handler](handlers.md)와 [middleware](middleware.md)는 현재 요청을 첫 번째 인수로 받으므로, `r`에서 이러한 값을 읽을 수 있습니다:

```go
package users

import "github.com/laravel/go-framework/web"

func Index(r *web.Request) *web.Response {
	search := r.String("search")

	// ...
}
```

<!-- A `web.Request` embeds Go's `*http.Request`, so the fields and methods you know from `net/http` keep their usual names, such as `r.Method`, `r.URL`, `r.Header`, and `r.PathValue`. If a library takes a standard request, you may pass it `r.Request`. -->
`web.Request`는 Go의 `*http.Request`를 임베딩하므로, `net/http`에서 익숙하게 사용하던 필드와 메서드는 `r.Method`, `r.URL`, `r.Header`, `r.PathValue`처럼 기존 이름을 그대로 유지합니다. 라이브러리가 표준 요청을 받는다면 `r.Request`를 전달할 수 있습니다.

<!-- The request is also a `context.Context`. When you run a query, call the cache, or call a function of your own that takes a `ctx`, pass `r` itself. -->
요청은 `context.Context`이기도 합니다. 쿼리를 실행하거나, 캐시를 호출하거나, `ctx`를 받는 직접 작성한 함수를 호출할 때는 `r` 자체를 전달하세요.

<a name="request-path-host-and-method"></a>
<!-- ## Request path, host, and method -->
## Request path, host, and method

<!-- Your handlers will often need to know where a request was sent. For example, you might highlight the current page in your navigation based on the request's path. The path and the method are fields of the standard request, and `r.Is` checks the path against patterns where `*` matches any text, so `admin/*` matches `/admin/users` and `/admin/users/1`: -->
핸들러에서는 요청이 어디로 전송되었는지 알아야 할 때가 많습니다. 예를 들어, 요청 경로를 기반으로 탐색 메뉴에서 현재 페이지를 강조 표시할 수 있습니다. 경로와 메서드는 표준 요청의 필드이며, `r.Is`는 경로가 패턴과 일치하는지 확인합니다. 이 패턴에서 `*`는 모든 텍스트와 일치하므로, `admin/*`는 `/admin/users` 및 `/admin/users/1`와 일치합니다:

```go
import "net/http"

path := r.URL.Path // "/admin/users"

if r.Is("admin/*") {
	// ...
}

if r.Method == http.MethodPost {
	// ...
}
```

<!-- If you'd rather check which named route matched the request, use `r.RouteIs`. To learn more, check out the routing guide's section on [accessing the current route](routing.md#accessing-the-current-route). -->
요청과 일치한 이름 있는 라우트를 확인하고 싶다면 `r.RouteIs`를 사용하세요. 자세한 내용은 라우팅 가이드의 [accessing the current route](routing.md#accessing-the-current-route) 섹션을 참고하세요.

<!-- To build a link from the request's URL, or to check how the client reached your application, the request offers these methods and fields: -->
요청 URL로 링크를 만들거나 클라이언트가 애플리케이션에 어떻게 접근했는지 확인할 수 있도록, 요청은 다음 메서드와 필드를 제공합니다:

<!--
| Method or field | Returns |
| --- | --- |
| `r.Root()` | The scheme and host, such as `https://example.com`. |
| `r.FullURL()` | The whole URL, including the query string. |
| `r.Host` | The host, including the port when the URL has one. |
| `r.Hostname()` | The host without its port. |
| `r.IsSecure()` | Whether the request arrived over HTTPS. |
| `r.IP()` | The client's IP address, such as `203.0.113.5`. |
-->
| 메서드 또는 필드 | 반환값 |
| --- | --- |
| `r.Root()` | `https://example.com`과 같은 스킴과 호스트. |
| `r.FullURL()` | 쿼리 문자열을 포함한 전체 URL. |
| `r.Host` | 호스트. URL에 포트가 있으면 포트도 포함합니다. |
| `r.Hostname()` | 포트를 제외한 호스트. |
| `r.IsSecure()` | 요청이 HTTPS를 통해 도착했는지 여부. |
| `r.IP()` | `203.0.113.5`과 같은 클라이언트의 IP 주소. |

<!-- If your application runs behind a load balancer, these methods describe the load balancer's request to your application, not the client's original request. So every request looks like it came from the load balancer over plain HTTP. Once you [trust the load balancer as a proxy](middleware.md#trusting-proxies), Laravel reads the client's scheme, host, and IP address from the load balancer's `X-Forwarded-*` headers. -->
애플리케이션이 로드 밸런서 뒤에서 실행되는 경우, 이 메서드들은 클라이언트의 원래 요청이 아니라 로드 밸런서가 애플리케이션에 보내는 요청을 나타냅니다. 따라서 모든 요청이 로드 밸런서에서 일반 HTTP로 전송된 것처럼 보입니다. [trust the load balancer as a proxy](middleware.md#trusting-proxies)하면 Laravel은 로드 밸런서의 `X-Forwarded-*` 헤더에서 클라이언트의 스킴, 호스트, IP 주소를 읽습니다.

<!-- Sometimes you'll want to link to the current page with a different query string, such as for sorting a list or moving between pages. Use `r.FullURLWithQuery` to add or replace query parameters, and `r.FullURLWithoutQuery` to remove them. For example, on `https://example.com/users?page=2`: -->
목록을 정렬하거나 페이지 사이를 이동할 때처럼, 쿼리 문자열을 바꿔 현재 페이지로 연결하는 링크가 필요할 때가 있습니다. 쿼리 매개변수를 추가하거나 교체하려면 `r.FullURLWithQuery`를 사용하고, 제거하려면 `r.FullURLWithoutQuery`를 사용하세요. 예를 들어 `https://example.com/users?page=2`에서는 다음과 같이 사용합니다:

```go
import "net/url"

r.FullURLWithQuery(url.Values{"sort": {"name"}}) // "https://example.com/users?page=2&sort=name"
r.FullURLWithoutQuery("page")                    // "https://example.com/users"
```

<!-- To read a route parameter, such as the `{user}` in `/users/{user}`, use `r.PathValue` or `r.PathInt`. To learn more, check out the routing guide's section on [route parameters](routing.md#route-parameters). -->
`/users/{user}`의 `{user}`와 같은 라우트 매개변수를 읽으려면 `r.PathValue` 또는 `r.PathInt`를 사용하세요. 자세한 내용은 라우팅 가이드의 [route parameters](routing.md#route-parameters) 섹션을 참고하세요.

<a name="request-headers"></a>
<!-- ## Request headers -->
## Request headers

<!-- To read a header the client sent, such as the `User-Agent` of the browser that made the request, use the standard `r.Header.Get`. It returns `""` when the client didn't send the header. If your API authenticates clients with tokens, `r.BearerToken` reads the token from an `Authorization: Bearer` header, and also returns `""` when there is none: -->
요청을 보낸 브라우저의 `User-Agent`처럼 클라이언트가 보낸 헤더를 읽으려면 표준 `r.Header.Get`를 사용하세요. 클라이언트가 해당 헤더를 보내지 않았다면 `""`를 반환합니다. API에서 토큰으로 클라이언트를 인증하는 경우, `r.BearerToken`는 `Authorization: Bearer` 헤더에서 토큰을 읽으며, 토큰이 없을 때도 `""`를 반환합니다:

```go
agent := r.Header.Get("User-Agent")

token := r.BearerToken()
```

<a name="content-negotiation"></a>
<!-- ## Content negotiation -->
## Content negotiation

<!-- Sometimes one URL serves several kinds of clients, such as a browser that wants an HTML page and a script that wants JSON. Each client lists the types of response it can handle in its `Accept` header, and the request offers a few methods for reading that list. -->
하나의 URL이 HTML 페이지를 원하는 브라우저와 JSON을 원하는 스크립트처럼 여러 종류의 클라이언트에 응답할 때가 있습니다. 각 클라이언트는 처리할 수 있는 응답 유형을 `Accept` 헤더에 나열하며, 요청 객체는 이 목록을 읽는 몇 가지 메서드를 제공합니다.

<!-- To check whether the client accepts a type at all, use `r.Accepts`. For example, before you offer a CSV export of a report, you might check that the client can receive CSV: -->
클라이언트가 특정 유형을 수용하는지 확인하려면 `r.Accepts`를 사용하세요. 예를 들어 보고서를 CSV로 내보내는 기능을 제공하기 전에 클라이언트가 CSV를 받을 수 있는지 확인할 수 있습니다:

```go
if r.Accepts("text/csv") {
	// Offer the CSV export...
}
```

<!-- To respond in whichever format the client prefers, pass the types you offer to `r.Prefers`. It follows the order and quality values in the client's `Accept` header, and returns `""` when the client accepts none of your types. A request without an `Accept` header prefers the first type you list. For example, this handler returns a user as JSON to clients that prefer JSON, and as a page to browsers: -->
클라이언트가 선호하는 형식으로 응답하려면 제공하는 유형들을 `r.Prefers`에 전달하세요. 이 메서드는 클라이언트의 `Accept` 헤더에 지정된 순서와 품질 값을 따르며, 클라이언트가 제공된 유형 중 어느 것도 수용하지 않으면 `""`를 반환합니다. `Accept` 헤더가 없는 요청은 나열한 첫 번째 유형을 선호합니다. 예를 들어 다음 핸들러는 JSON을 선호하는 클라이언트에는 사용자를 JSON으로 반환하고, 브라우저에는 페이지로 반환합니다:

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

	if r.Prefers("text/html", "application/json") == "application/json" {
		return web.JSON(user)
	}

	return web.View("users.show", user)
}
```

<!-- If you only need to know whether the client wants JSON, use `r.WantsJSON`. It returns `true` when the type the client prefers most is JSON, such as for an API client that sends `Accept: application/json`: -->
클라이언트가 JSON을 원하는지만 확인하면 되는 경우에는 `r.WantsJSON`를 사용하세요. `Accept: application/json`를 보내는 API 클라이언트의 경우처럼 클라이언트가 가장 선호하는 유형이 JSON이면 `true`를 반환합니다:

```go
if r.WantsJSON() {
	return web.JSON(user)
}
```

<!-- You don't need these methods to choose how errors look. When a handler fails, Laravel gives routes in the `api` group and clients that ask for JSON a [JSON error](errors.md), and gives browsers an error page. -->
오류가 표시되는 방식을 선택하는 데 이러한 메서드는 필요하지 않습니다. 핸들러가 실패하면 Laravel은 `api` 그룹의 라우트와 JSON을 요청하는 클라이언트에 [JSON error](errors.md)를 제공하고, 브라우저에는 오류 페이지를 제공합니다.

<!-- Browsers and some frontend libraries, including Inertia, can load a page before the user clicks a link to it, so the page appears instantly when they do. `r.IsPrefetch` returns `true` for these requests. The user may never see a prefetched page, so skip side effects such as counting a page view: -->
브라우저와 Inertia를 비롯한 일부 프런트엔드 라이브러리는 사용자가 페이지 링크를 클릭하기 전에 페이지를 로드할 수 있어, 클릭하는 즉시 페이지가 표시됩니다. `r.IsPrefetch`는 이러한 요청에 대해 `true`를 반환합니다. 사용자가 미리 가져온 페이지를 전혀 보지 않을 수도 있으므로, 페이지 조회 수 집계와 같은 부수 효과는 건너뛰세요:

```go
if !r.IsPrefetch() {
	// Count the page view...
}
```

<a name="cookies"></a>
<!-- ## Cookies -->
## Cookies

<!-- To read a cookie the browser sent, such as the color theme a user picked, use `r.Cookie`. Like the standard request's method, it returns `http.ErrNoCookie` when the browser didn't send the cookie: -->
사용자가 선택한 색상 테마처럼 브라우저가 보낸 쿠키를 읽으려면 `r.Cookie`를 사용하세요. 표준 요청의 메서드와 마찬가지로, 브라우저가 쿠키를 보내지 않았다면 `http.ErrNoCookie`를 반환합니다:

```go
theme := "light"
if c, err := r.Cookie("theme"); err == nil {
	theme = c.Value
}
```

<!-- On routes in the `web` middleware group, Laravel encrypts your cookies, so `c.Value` holds the decrypted value. If the browser changed the cookie's value, `r.Cookie` returns `http.ErrNoCookie` as if the browser hadn't sent it. To learn more about setting and deleting cookies, check out the cookies guide's section on [sending cookies](cookies.md#sending-cookies). -->
`web` 미들웨어 그룹의 라우트에서는 Laravel이 쿠키를 암호화하므로, `c.Value`에는 복호화된 값이 들어 있습니다. 브라우저가 쿠키 값을 변경했다면 `r.Cookie`는 브라우저가 쿠키를 보내지 않은 것처럼 `http.ErrNoCookie`를 반환합니다. 쿠키 설정 및 삭제에 대해 자세히 알아보려면 쿠키 가이드의 [sending cookies](cookies.md#sending-cookies) 섹션을 참고하세요.

<a name="input"></a>
<!-- ## Input -->
## Input

<a name="retrieving-input"></a>
<!-- ### Retrieving input -->
### Retrieving input

<!-- A request's input combines the query string with the fields of a JSON, URL-encoded, or `multipart/form-data` body. So you read input with the same methods, whichever HTTP method or content type the client used. Use `r.All` to retrieve every field as a `map[string]any`, or `r.Input` to retrieve one: -->
요청의 입력은 쿼리 문자열과 JSON, URL 인코딩 또는 `multipart/form-data` 본문의 필드를 결합한 것입니다. 따라서 클라이언트가 어떤 HTTP 메서드나 콘텐츠 유형을 사용했든 동일한 메서드로 입력을 읽을 수 있습니다. 모든 필드를 `map[string]any`로 가져오려면 `r.All`를, 하나의 필드를 가져오려면 `r.Input`를 사용하세요:

```go
input := r.All()

name := r.Input("name")
```

<!-- To reach nested input, use "dot" notation. For example, `user.name` reads the `name` field inside a JSON body's `user` object, or a form field named `user[name]`, and `tags.0` reads the first value of a form's `tags[]` fields: -->
중첩된 입력에 접근하려면 "점" 표기법을 사용하세요. 예를 들어, `user.name`는 JSON 본문의 `user` 객체 안에 있는 `name` 필드나 이름이 `user[name]`인 폼 필드를 읽고, `tags.0`는 폼의 `tags[]` 필드 중 첫 번째 값을 읽습니다:

```go
name := r.Input("user.name")

firstTag := r.Input("tags.0")
```

<!-- Form fields with numbered keys, such as `items[0][description]` and `items[1][description]`, arrive as a list, the same as a JSON array. So `r.Input("items")` returns the form's rows as a `[]any`: -->
`items[0][description]`와 `items[1][description]`처럼 숫자 키가 있는 폼 필드는 JSON 배열과 마찬가지로 리스트로 전달됩니다. 따라서 `r.Input("items")`는 폼의 행들을 `[]any`로 반환합니다:

```go
items, _ := r.Input("items").([]any)
```

<!-- To retrieve some of the input's top-level fields, use `r.Only` to keep the fields you list, or `r.Except` to drop them. Both return a new map, which you might pass on to a function that stores the data: -->
입력의 최상위 필드 중 일부를 가져오려면 `r.Only`를 사용하여 나열한 필드를 유지하거나, `r.Except`를 사용하여 해당 필드를 제외하세요. 둘 다 새 맵을 반환하며, 이 맵을 데이터를 저장하는 함수에 전달할 수 있습니다:

```go
credentials := r.Only("email", "password")

profile := r.Except("_token", "_method")
```

<!-- To read only the query string, ignoring the body, use `r.Query`. It takes "dot" notation too, and returns `""` when the query string doesn't have the key: -->
본문을 무시하고 쿼리 문자열만 읽으려면 `r.Query`를 사용하세요. "점" 표기법도 지원하며, 쿼리 문자열에 해당 키가 없으면 `""`를 반환합니다:

```go
page := r.Query("page")

author := r.Query("filter.author")
```

<!-- Laravel's default middleware trim whitespace from every string of input and turn empty strings into `nil`, so a field the user left blank reads as missing. To learn more about exempting a field, check out the middleware guide's section on [customizing the defaults](middleware.md#customizing-the-defaults). -->
Laravel의 기본 미들웨어는 모든 입력 문자열의 앞뒤 공백을 제거하고 빈 문자열을 `nil`로 변환하므로, 사용자가 비워 둔 필드는 누락된 것으로 읽힙니다. 특정 필드를 예외로 지정하는 방법은 미들웨어 가이드의 [customizing the defaults](middleware.md#customizing-the-defaults) 섹션을 참고하세요.

<a name="determining-if-input-is-present"></a>
<!-- ### Determining if input is present -->
### Determining if input is present

<!-- To check whether the client sent a field, use `r.Has`. It returns `true` even when the field's value is empty. If you pass several fields, `r.Has` returns `true` only when the client sent all of them: -->
클라이언트가 필드를 보냈는지 확인하려면 `r.Has`를 사용하세요. 필드 값이 비어 있어도 `true`를 반환합니다. 여러 필드를 전달하면 클라이언트가 해당 필드를 모두 보낸 경우에만 `r.Has`가 `true`를 반환합니다:

```go
if r.Has("name") {
	// ...
}

if r.Has("name", "email") {
	// ...
}
```

<!-- To also require a value, use `r.Filled`, which returns `false` for a field that's `nil`, blank, or an empty list. To check whether the client sent any of several fields, use `r.HasAny`. To check whether a field is absent, use `r.Missing`: -->
값도 있어야 하는 경우에는 `r.Filled`를 사용하세요. 이 메서드는 필드가 `nil`이거나, 비어 있거나, 빈 목록이면 `false`를 반환합니다. 클라이언트가 여러 필드 중 하나라도 보냈는지 확인하려면 `r.HasAny`를 사용하세요. 필드가 없는지 확인하려면 `r.Missing`를 사용하세요:

```go
if r.Filled("coupon") {
	// ...
}

if r.HasAny("phone", "email") {
	// ...
}

if r.Missing("newsletter") {
	// ...
}
```

<a name="typed-input-values"></a>
<!-- ### Typed input values -->
### Typed input values

<!-- `r.Input` returns an `any`, which holds a string for a form or query string field, and the value's JSON type for a field of a JSON body. Most of the time you know the type you want, so the request has a method for each common type. Each method returns the type's zero value when the field is missing or can't be read as that type: -->
`r.Input`는 `any`를 반환하며, 여기에는 폼이나 쿼리 문자열의 필드인 경우 문자열이, JSON 본문의 필드인 경우 해당 값의 JSON 타입이 담깁니다. 대부분 원하는 타입을 알고 있으므로 요청에는 일반적으로 쓰이는 각 타입에 해당하는 메서드가 있습니다. 각 메서드는 필드가 없거나 해당 타입으로 읽을 수 없으면 그 타입의 제로 값을 반환합니다:

```go
name := r.String("name")
quantity := r.Int("quantity")
price := r.Float("price")
remember := r.Bool("remember")
```

<!-- `r.Int` and `r.Float` parse the text that forms send, so `quantity=3` reads as `3`. -->
`r.Int`와 `r.Float`는 폼에서 보내는 텍스트를 파싱하므로, `quantity=3`는 `3`로 읽힙니다.

<!-- The `r.Bool` method is especially useful for checkboxes. A checked checkbox usually sends a value such as `"on"`, and an unchecked checkbox sends nothing at all. So `r.Bool` returns `true` for `true`, `1`, `"1"`, `"true"`, `"on"`, and `"yes"`, and `false` for any other value, including a missing field. -->
`r.Bool` 메서드는 체크박스에 특히 유용합니다. 선택된 체크박스는 보통 `"on"` 같은 값을 보내고, 선택되지 않은 체크박스는 아무것도 보내지 않습니다. 따라서 `r.Bool`는 `true`, `1`, `"1"`, `"true"`, `"on"`, `"yes"`에 대해 `true`를 반환하고, 필드가 없는 경우를 포함한 그 밖의 모든 값에 대해 `false`를 반환합니다.

<!-- If you'd like a default for a missing field, use Go's `cmp.Or`, which returns the first of its arguments that isn't the zero value: -->
누락된 필드에 기본값을 사용하려면 Go의 `cmp.Or`를 사용하세요. 이 함수는 인수 중 제로 값이 아닌 첫 번째 값을 반환합니다:

```go
import "cmp"

perPage := cmp.Or(r.Int("per_page"), 15)
```

<!-- For any other type, such as a date or a list, [bind the input to a struct](#binding-input-to-a-struct). -->
날짜나 목록 같은 다른 타입의 경우, [bind the input to a struct](#binding-input-to-a-struct).

<a name="binding-input-to-a-struct"></a>
<!-- ### Binding input to a struct -->
### Binding input to a struct

<!-- When a handler needs several fields but no validation rules, you may fill a struct of your own with `r.Bind`. It matches fields by their `json` tags and reads the same input as the other methods, so one struct works for a form, a JSON body, and a query string: -->
핸들러에 여러 필드가 필요하지만 유효성 검사 규칙은 필요하지 않다면, `r.Bind`로 직접 정의한 구조체를 채울 수 있습니다. `json` 태그로 필드를 매칭하고 다른 메서드와 동일한 입력을 읽으므로, 하나의 구조체를 폼, JSON 본문, 쿼리 문자열에 모두 사용할 수 있습니다:

```go
package users

import "github.com/laravel/go-framework/web"

type newUser struct {
	Name   string      `json:"name"`
	Email  string      `json:"email"`
	Age    int         `json:"age"`
	Roles  []string    `json:"roles"`
	Avatar *web.Upload `json:"avatar"`
}

func Store(r *web.Request) *web.Response {
	var input newUser
	if err := r.Bind(&input); err != nil {
		return web.Fail(err)
	}

	// Store the user...
}
```

<!-- If the request doesn't send a field, the struct's field keeps its zero value. If a value doesn't fit the field's type, such as `age=abc`, `Bind` returns an error that names the field. Pass the error to `web.Fail` as it is, and Laravel responds as it does to failed validation: it redirects a browser back to the form, and gives other clients a `422` response. -->
요청에서 필드를 보내지 않으면 구조체의 해당 필드는 제로 값을 유지합니다. `age=abc`처럼 값이 필드의 타입에 맞지 않으면 `Bind`는 해당 필드의 이름이 포함된 오류를 반환합니다. 이 오류를 `web.Fail`에 그대로 전달하면 Laravel은 유효성 검사 실패 시와 동일하게 응답합니다. 브라우저는 폼으로 다시 리디렉션하고, 다른 클라이언트에는 `422` 응답을 반환합니다.

<!-- `Bind` only checks types. To check input against rules, such as a required field or a maximum length, use [`r.Validate`](#typed-validated-input) instead. If you'd like to reject input for a reason of your own, return `web.Invalid` with the field and its message, and Laravel responds as it does to failed validation: -->
`Bind`는 타입만 검사합니다. 필수 필드나 최대 길이 같은 규칙에 따라 입력을 검사하려면 대신 [`r.Validate`](#typed-validated-input)를 사용하세요. 직접 정한 이유로 입력을 거부하려면 필드와 해당 메시지를 지정하여 `web.Invalid`를 반환하세요. 그러면 Laravel은 유효성 검사 실패 시와 동일하게 응답합니다:

```go
if input.Email == "" {
	return web.Invalid("email", "The email field is required.")
}
```

<a name="the-raw-body"></a>
<!-- ### The raw body and JSON lists -->
### The raw body and JSON lists

<!-- Input is always a map of fields. So a JSON body that's a list or a single value, such as `[{"sku": "A-1", "quantity": 2}]`, gives the request no input. To decode the whole body into any type, read `r.Body` with `encoding/json/v2`: -->
입력은 항상 필드의 맵입니다. 따라서 JSON 본문이 목록이거나 `[{"sku": "A-1", "quantity": 2}]` 같은 단일 값이면 요청에 입력이 없습니다. 본문 전체를 원하는 타입으로 디코딩하려면 `encoding/json/v2`로 `r.Body`를 읽으세요:

```go
package orders

import (
	"encoding/json/v2"
	"net/http"

	"github.com/laravel/go-framework/web"
)

type item struct {
	SKU      string `json:"sku"`
	Quantity int    `json:"quantity"`
}

func Import(r *web.Request) *web.Response {
	var items []item
	if err := json.UnmarshalRead(r.Body, &items); err != nil {
		return web.Abortf(http.StatusBadRequest, "Send the items as a JSON list.")
	}

	// Import the items...
}
```

<!-- Sometimes you need the exact bytes the client sent, such as to verify the signature on a webhook from Stripe. Laravel reads a form or JSON body before your handler runs, but leaves the body's bytes in place, so you may read `r.Body` as you would in any Go program: -->
Stripe에서 보낸 웹훅의 서명을 검증할 때처럼 클라이언트가 보낸 바이트가 정확히 필요한 경우가 있습니다. Laravel은 핸들러가 실행되기 전에 폼이나 JSON 본문을 읽지만 본문의 바이트를 그대로 유지하므로, 일반적인 Go 프로그램에서처럼 `r.Body`를 읽을 수 있습니다:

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

<!-- When a form fails validation, Laravel flashes the form's input to the [session](session.md#flash-data), so the form can show the user what they typed. Your views usually read this old input with `old`. To learn more, check out the templates guide's section on [validation errors and old input](templates.md#validation-errors-and-old-input). -->
폼의 유효성 검사가 실패하면 Laravel은 폼의 입력을 [session](session.md#flash-data)에 플래시 데이터로 저장하여, 폼에서 사용자가 입력한 내용을 보여줄 수 있도록 합니다. 뷰에서는 보통 `old`로 이 이전 입력을 읽습니다. 자세한 내용은 템플릿 가이드의 [validation errors and old input](templates.md#validation-errors-and-old-input) 섹션을 참고하세요.

<!-- If you'd like to read old input in a handler instead, use the session's `OldInput` method. It returns the field's value and whether the old input had the field: -->
대신 핸들러에서 이전 입력을 읽으려면 세션의 `OldInput` 메서드를 사용하세요. 이 메서드는 필드의 값과 이전 입력에 해당 필드가 있었는지 여부를 반환합니다:

```go
email, ok := r.Session().OldInput("email")
```

<!-- To flash input yourself, such as after a check of your own fails, redirect back with the request's input. Laravel never keeps the `password`, `password_confirmation`, and `current_password` fields in old input, so you may flash the whole input: -->
직접 수행한 검사가 실패한 경우처럼 입력을 직접 플래시하려면 요청의 입력과 함께 이전 페이지로 리디렉션하세요. Laravel은 이전 입력에 `password`, `password_confirmation`, `current_password` 필드를 절대 보관하지 않으므로 전체 입력을 플래시해도 됩니다:

```go
return web.Back().WithInput(r.All())
```

<!--
> [!NOTE]
> If your application uses [Inertia](inertia.md), you don't need old input. Inertia forms keep the user's input in the browser.
-->
> [!NOTE]
> 애플리케이션에서 [Inertia](inertia.md)을 사용한다면 이전 입력이 필요하지 않습니다. Inertia 폼은 사용자의 입력을 브라우저에 유지합니다.

<a name="files"></a>
<!-- ## Files -->
## Files

<a name="retrieving-uploaded-files"></a>
<!-- ### Retrieving uploaded files -->
### Retrieving uploaded files

<!-- When a user uploads an avatar or attaches photos to a post, the files arrive in a `multipart/form-data` body, so the form needs `enctype="multipart/form-data"`. You read the form's other fields as ordinary input. To retrieve an uploaded file, use `r.File`, which returns a `*web.Upload`, or `nil` when the request has no file under that name: -->
사용자가 아바타를 업로드하거나 게시물에 사진을 첨부하면 파일은 `multipart/form-data` 본문으로 전달되므로 폼에 `enctype="multipart/form-data"`이 필요합니다. 폼의 다른 필드는 일반 입력으로 읽습니다. 업로드된 파일을 가져오려면 `r.File`를 사용하세요. 이 메서드는 `*web.Upload`을 반환하며, 요청에 해당 이름의 파일이 없으면 `nil`을 반환합니다:

```go
import "net/http"

avatar := r.File("avatar")
if avatar == nil {
	return web.Abortf(http.StatusUnprocessableEntity, "Choose a photo to upload.")
}
```

<!-- You may also check whether the user uploaded a file with `r.HasFile`. If the user didn't choose a file before submitting the form, `r.HasFile` returns `false`: -->
`r.HasFile`으로 사용자가 파일을 업로드했는지 확인할 수도 있습니다. 사용자가 파일을 선택하지 않고 폼을 제출했다면 `r.HasFile`은 `false`를 반환합니다:

```go
if r.HasFile("avatar") {
	// ...
}
```

<!-- For a field that uploads several files, such as `<input type="file" name="photos[]" multiple>`, use `r.Files` to retrieve all of them at once: -->
`<input type="file" name="photos[]" multiple>`처럼 여러 파일을 업로드하는 필드의 경우, `r.Files`을 사용하여 모든 파일을 한 번에 가져오세요:

```go
for _, photo := range r.Files("photos") {
	// ...
}
```

<!-- To check a file's type and size before you use it, declare it as a `*web.Upload` field of a [validated struct](validation.md#files). -->
파일을 사용하기 전에 유형과 크기를 확인하려면 [validated struct](validation.md#files)의 `*web.Upload` 필드로 선언하세요.

<!-- By default, a request may be up to 16 MiB and upload at most 20 files. To learn more about allowing larger uploads on a route, check out the routing guide's section on [request limits](routing.md#request-limits). -->
기본적으로 요청의 크기는 최대 16 MiB이며, 최대 20개의 파일을 업로드할 수 있습니다. 라우트에서 더 큰 업로드를 허용하는 방법은 라우팅 가이드의 [request limits](routing.md#request-limits) 섹션을 참조하세요.

<a name="file-names-types-and-extensions"></a>
<!-- ### File names, types, and extensions -->
### File names, types, and extensions

<!-- A `*web.Upload` tells you about the file the user uploaded, such as its size and type: -->
`*web.Upload`은 크기와 유형 등 사용자가 업로드한 파일에 대한 정보를 제공합니다:

```go
avatar.Name          // "holiday photo.PNG"
avatar.Size          // 482113, in bytes
avatar.ContentType() // "image/png"
avatar.Extension()   // "png"
```

<!-- Laravel determines `ContentType` and `Extension` by reading the file's own bytes, not by trusting the name the user gave it. So decide what to accept from `ContentType`. -->
Laravel은 사용자가 지정한 이름을 신뢰하는 대신 파일 자체의 바이트를 읽어 `ContentType` 및 `Extension`을 결정합니다. 따라서 `ContentType`을 기준으로 허용할 파일을 결정하세요.

<!--
> [!WARNING]
> `Name` is the name the user's browser sent, with any directory removed. Never trust it to decide what a file is, and never use it as a path.
-->
> [!WARNING]
> `Name`은 사용자의 브라우저가 보낸 이름에서 디렉터리를 모두 제거한 것입니다. 파일이 무엇인지 판단할 때 이 이름을 절대 신뢰하지 말고, 경로로도 절대 사용하지 마세요.

<!-- Sometimes you'll want to read an uploaded file's contents yourself, such as to import the contacts in a CSV file. Laravel saves each upload to a temporary file, and `Path` returns where that file is. For a small file, you may read the whole file with `os.ReadFile`. For a large file, pass the path to a library that reads the file itself, such as a CSV parser: -->
CSV 파일의 연락처를 가져오는 경우처럼 업로드된 파일의 내용을 직접 읽고 싶을 때가 있습니다. Laravel은 각 업로드를 임시 파일로 저장하며, `Path`은 해당 파일의 위치를 반환합니다. 작은 파일은 `os.ReadFile`로 파일 전체를 읽어도 됩니다. 큰 파일은 CSV 파서처럼 파일을 직접 읽는 라이브러리에 경로를 전달하세요:

```go
import "os"

contents, err := os.ReadFile(avatar.Path())
```

<a name="keeping-uploaded-files"></a>
<!-- ### Keeping uploaded files -->
### Keeping uploaded files

<!-- Laravel deletes each upload's temporary file once the response has been sent. To keep an upload, store it on one of your [storage disks](filesystem.md) with `Store` before your handler returns. Pass the disk and the directory to store the file in, and Laravel gives the file a random name with the right extension. For example, this handler stores a user's new avatar on the `public` disk: -->
Laravel은 응답을 보낸 후 각 업로드의 임시 파일을 삭제합니다. 업로드한 파일을 보관하려면 핸들러가 반환하기 전에 `Store`을 사용해 [storage disks](filesystem.md) 중 하나에 저장하세요. 디스크와 파일을 저장할 디렉터리를 전달하면 Laravel이 올바른 확장자를 붙인 임의의 파일 이름을 지정합니다. 예를 들어, 다음 핸들러는 사용자의 새 아바타를 `public` 디스크에 저장합니다:

```go
package avatars

import (
	"net/http"

	"github.com/laravel/go-framework/storage"
	"github.com/laravel/go-framework/web"
)

func Store(r *web.Request) *web.Response {
	avatar := r.File("avatar")
	if avatar == nil || avatar.ContentType() != "image/png" {
		return web.Abortf(http.StatusUnprocessableEntity, "Upload a PNG image.")
	}

	path, err := avatar.Store(r, storage.Use("public"), "avatars")
	if err != nil {
		return web.Fail(err)
	}

	// Save the path on the user...

	return web.Back().With("status", "Photo saved.")
}
```

<!-- `Store` returns the file's path on the disk, which you may save in your database to find the file again later. If you'd like to choose the file's name yourself, use `StoreAs` and pass the name after the directory: -->
`Store`은 디스크에 저장된 파일의 경로를 반환합니다. 나중에 파일을 다시 찾을 수 있도록 이 경로를 데이터베이스에 저장할 수 있습니다. 파일 이름을 직접 지정하려면 `StoreAs`을 사용하고 디렉터리 다음에 이름을 전달하세요:

```go
path, err := avatar.StoreAs(r, storage.Use("public"), "avatars", "profile.png")
```

<!-- To learn more about storing uploads, check out the file storage guide's section on [file uploads](filesystem.md#file-uploads). -->
업로드한 파일을 저장하는 방법에 관한 자세한 내용은 파일 스토리지 가이드의 [file uploads](filesystem.md#file-uploads) 섹션을 참고하세요.

<a name="input-in-middleware"></a>
<!-- ## Input in middleware -->
## Input in middleware

<!-- A [middleware](middleware.md) may change the input that the rest of your application sees, such as to add a field that every handler behind it reads. Use `r.Merge` to add fields, which replaces any fields with the same names, or `r.Replace` to replace all of the input: -->
[middleware](middleware.md)는 그 뒤에 실행되는 모든 핸들러가 읽는 필드를 추가하는 것처럼, 애플리케이션의 나머지 부분에서 보게 되는 입력을 변경할 수 있습니다. 필드를 추가하려면 `r.Merge`을 사용하세요. 이름이 같은 기존 필드는 대체됩니다. 입력 전체를 대체하려면 `r.Replace`를 사용하세요:

```go
r.Merge(map[string]any{"source": "api"})

r.Replace(map[string]any{"source": "api"})
```

<!-- Sometimes a middleware should change a field's value wherever it appears, such as lowercasing every email address. For that, use `r.Transform`. Laravel calls your function with each value's "dot" notation key and the value, and uses the value your function returns. For example, this middleware lowercases the `email` field before a handler reads it: -->
모든 이메일 주소를 소문자로 변환하는 경우처럼, 미들웨어에서 필드가 나타나는 모든 위치의 값을 변경해야 할 때가 있습니다. 이때는 `r.Transform`을 사용하세요. Laravel은 각 값의 "점" 표기법 키와 값을 인수로 함수를 호출하고, 함수가 반환하는 값을 사용합니다. 예를 들어, 다음 미들웨어는 핸들러가 `email` 필드를 읽기 전에 해당 필드의 값을 소문자로 변환합니다:

```go
package input

import (
	"strings"

	"github.com/laravel/go-framework/web"
)

func LowercaseEmails(r *web.Request, next web.Next) *web.Response {
	r.Transform(func(key string, value any) any {
		if email, ok := value.(string); ok && key == "email" {
			return strings.ToLower(email)
		}

		return value
	})

	return next(r)
}
```

<!-- `r.Merge`, `r.Replace`, and the methods that read input read the body as soon as you call them, while `r.Transform` waits until something reads the body. A [global middleware](middleware.md#global-middleware) runs before Laravel has read the route's [request limits](routing.md#request-limits), so use `r.Transform` there. -->
`r.Merge`, `r.Replace` 및 입력을 읽는 메서드는 호출하는 즉시 본문을 읽지만, `r.Transform`는 무언가가 본문을 읽을 때까지 기다립니다. [global middleware](middleware.md#global-middleware)는 Laravel이 라우트의 [request limits](routing.md#request-limits)를 읽기 전에 실행되므로, 그 안에서는 `r.Transform`를 사용하세요.
