<!-- # Cookies -->
# Cookies

<!--
- [Introduction](#introduction)
- [Reading cookies](#reading-cookies)
- [Sending cookies](#sending-cookies)
    - [Cookie attributes](#cookie-attributes)
    - [Deleting cookies](#deleting-cookies)
- [Cookies and encryption](#cookies-and-encryption)
    - [Excluding cookies from encryption](#excluding-cookies-from-encryption)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Reading cookies](#reading-cookies)
- [Sending cookies](#sending-cookies)
    - [Cookie attributes](#cookie-attributes)
    - [Deleting cookies](#deleting-cookies)
- [Cookies and encryption](#cookies-and-encryption)
    - [Excluding cookies from encryption](#excluding-cookies-from-encryption)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Cookies let your application store small pieces of data in a visitor's browser and read them back on later requests, such as their preferred color theme or whether they dismissed a product tour. You read incoming cookies from the request and attach outgoing cookies to the response your handler returns. A cookie in Laravel is Go's own `http.Cookie`, and the `cookie` package builds one with the attributes most cookies need. -->
쿠키를 사용하면 애플리케이션에서 방문자가 선호하는 색상 테마나 제품 둘러보기를 닫았는지 여부와 같은 작은 데이터를 방문자의 브라우저에 저장하고 이후 요청에서 다시 읽을 수 있습니다. 수신 쿠키는 요청에서 읽고, 발신 쿠키는 핸들러가 반환하는 응답에 추가합니다. Laravel의 쿠키는 Go 자체의 `http.Cookie`이며, `cookie` 패키지는 대부분의 쿠키에 필요한 속성을 갖춘 쿠키를 생성합니다.

<!-- Routes in the `web` [middleware group](middleware.md#middleware-groups) encrypt their cookies, so visitors can't read or change the cookies' values. Routes outside the `web` group, such as those in `routes/api.go`, send cookies unencrypted. For data that should stay on your server, use the [session](session.md) instead. -->
`web` [middleware group](middleware.md#middleware-groups)에 속한 라우트는 쿠키를 암호화하므로 방문자가 쿠키 값을 읽거나 변경할 수 없습니다. `routes/api.go`에 있는 라우트처럼 `web` 그룹 외부의 라우트는 쿠키를 암호화하지 않고 전송합니다. 서버에 보관해야 하는 데이터에는 대신 [session](session.md)을 사용하세요.

<a name="reading-cookies"></a>
<!-- ## Reading cookies -->
## Reading cookies

<!-- To retrieve a cookie from an incoming request, call `r.Cookie`. Like the standard request's method, it returns `http.ErrNoCookie` when the browser didn't send the cookie: -->
수신 요청에서 쿠키를 가져오려면 `r.Cookie`을 호출하세요. 표준 요청의 메서드와 마찬가지로, 브라우저가 해당 쿠키를 보내지 않았으면 `http.ErrNoCookie`를 반환합니다:

```go
package settings

import "github.com/laravel/go-framework/web"

func Show(r *web.Request) *web.Response {
	theme := "light"
	if c, err := r.Cookie("theme"); err == nil {
		theme = c.Value
	}

	return web.Text("Your theme is " + theme)
}
```

<!-- On routes in the `web` middleware group, `c.Value` holds the decrypted value. To retrieve every cookie the request sent, call `r.Cookies`. -->
`web` 미들웨어 그룹에 속한 라우트에서 `c.Value`에는 복호화된 값이 들어 있습니다. 요청으로 전송된 모든 쿠키를 가져오려면 `r.Cookies`를 호출하세요.

<a name="sending-cookies"></a>
<!-- ## Sending cookies -->
## Sending cookies

<!-- To attach a cookie to an outgoing response, call `WithCookie`. The `cookie.New` function builds a cookie that lasts until the visitor closes their browser: -->
발신 응답에 쿠키를 추가하려면 `WithCookie`를 호출하세요. `cookie.New` 함수는 방문자가 브라우저를 닫을 때까지 유지되는 쿠키를 생성합니다:

```go
package settings

import (
	"github.com/laravel/go-framework/cookie"
	"github.com/laravel/go-framework/web"
)

func Update(r *web.Request) *web.Response {
	return web.Text("Saved").WithCookie(cookie.New("theme", "dark"))
}
```

<!-- Every response has `WithCookie`, including redirects, views, and JSON. For example, a handler that redirects after updating settings may attach the cookie to the redirect: -->
리디렉션, 뷰, JSON을 포함한 모든 응답에는 `WithCookie`가 있습니다. 예를 들어, 설정을 업데이트한 후 리디렉션하는 핸들러는 리디렉션 응답에 쿠키를 추가할 수 있습니다:

```go
return web.Redirect("/settings").WithCookie(cookie.New("theme", "dark"))
```

<!-- Attaching a cookie replaces any cookie already on the response with the same name, path, and domain. [Middleware](middleware.md#middleware-and-responses) may also attach cookies to the response that `next` returns. -->
쿠키를 첨부하면 응답에 이미 있는 쿠키 중 이름, 경로, 도메인이 같은 쿠키를 대체합니다. [Middleware](middleware.md#middleware-and-responses)에서도 `next`가 반환하는 응답에 쿠키를 첨부할 수 있습니다.

<a name="cookie-attributes"></a>
<!-- ### Cookie attributes -->
### Cookie attributes

<!-- Most cookies should outlive the browser window. To give a cookie a lifetime, build it with `cookie.Lasting`. To keep a cookie for 400 days, the longest that browsers allow, use `cookie.Forever`: -->
대부분의 쿠키는 브라우저 창이 닫힌 후에도 유지되어야 합니다. 쿠키에 유효 기간을 지정하려면 `cookie.Lasting`으로 생성하세요. 브라우저에서 허용하는 최대 기간인 400일 동안 쿠키를 유지하려면 `cookie.Forever`를 사용하세요:

```go
import "time"

return web.Text("Saved").
	WithCookie(cookie.Lasting("theme", "dark", 30*24*time.Hour)).
	WithCookie(cookie.Forever("cookie_consent", "accepted"))
```

<!-- The `cookie` package builds `HttpOnly` cookies, so JavaScript can't read them. Unless you set them yourself, Laravel gives each cookie the `Path`, `Domain`, `Secure`, and `SameSite` attributes of your [session cookie](session.md#configuration). Those defaults are safe for most cookies, so you'll usually choose only the name, the value, and the lifetime. -->
`cookie` 패키지는 `HttpOnly` 쿠키를 생성하므로 JavaScript에서 읽을 수 없습니다. 직접 설정하지 않으면 Laravel은 각 쿠키에 [session cookie](session.md#configuration)의 `Path`, `Domain`, `Secure`, `SameSite` 속성을 부여합니다. 이러한 기본값은 대부분의 쿠키에 안전하므로 일반적으로 이름, 값, 유효 기간만 선택하면 됩니다.

<!-- Each function returns a standard `*http.Cookie`, so you may set any other attribute on its fields. For example, a page that other sites embed in a frame needs a cookie with `SameSite=None` that's sent only over HTTPS: -->
각 함수는 표준 `*http.Cookie`를 반환하므로 해당 필드에 다른 속성을 설정할 수 있습니다. 예를 들어 다른 사이트에서 프레임에 삽입하는 페이지에는 HTTPS를 통해서만 전송되는 `SameSite=None` 쿠키가 필요합니다:

```go
import "net/http"

embed := cookie.New("embed", "1")
embed.SameSite = http.SameSiteNoneMode
embed.Secure = true

return web.Text("Saved").WithCookie(embed)
```

<!-- Browsers ignore a cookie larger than 4 KB, so keep values short. A cookie past that limit fails the request in [debug mode](errors.md#debug-mode) and in tests, and Laravel reports the error otherwise. -->
브라우저는 4 KB보다 큰 쿠키를 무시하므로 값을 짧게 유지하세요. 이 제한을 초과하는 쿠키는 [debug mode](errors.md#debug-mode) 및 테스트에서 요청을 실패하게 하며, 그 외의 경우에는 Laravel이 오류를 보고합니다.

<a name="deleting-cookies"></a>
<!-- ### Deleting cookies -->
### Deleting cookies

<!-- To remove a cookie from the browser, attach the cookie that `cookie.Forget` builds. It's an expired cookie with the same name, so the browser deletes its copy: -->
브라우저에서 쿠키를 제거하려면 `cookie.Forget`이 생성한 쿠키를 첨부하세요. 이름이 같고 만료된 쿠키이므로 브라우저는 저장된 쿠키를 삭제합니다:

```go
func Dismiss(r *web.Request) *web.Response {
	return web.Text("Dismissed").WithCookie(cookie.Forget("tour"))
}
```

<!-- If you set the cookie with a path or a domain of its own, the browser deletes the cookie only when the expired cookie has the same path and domain: -->
쿠키에 고유한 경로나 도메인을 설정했다면, 만료된 쿠키의 경로와 도메인이 같을 때만 브라우저가 쿠키를 삭제합니다:

```go
tour := cookie.Forget("tour")
tour.Path = "/admin"

return web.Text("Dismissed").WithCookie(tour)
```

<a name="cookies-and-encryption"></a>
<!-- ## Cookies and encryption -->
## Cookies and encryption

<!-- The `EncryptCookies` middleware, the first in the `web` middleware group, encrypts the cookies on each response with your application's [encryption key](encryption.md#configuration). When the browser sends those cookies back, `EncryptCookies` decrypts them before your handler runs. If a cookie doesn't decrypt, such as one the visitor edited, `EncryptCookies` drops the cookie, and `r.Cookie` returns `http.ErrNoCookie` as if the browser hadn't sent it. -->
`web` 미들웨어 그룹의 첫 번째 미들웨어인 `EncryptCookies`는 애플리케이션의 [encryption key](encryption.md#configuration)를 사용하여 각 응답의 쿠키를 암호화합니다. 브라우저가 해당 쿠키를 다시 보내면 `EncryptCookies`가 핸들러 실행 전에 복호화합니다. 방문자가 수정한 쿠키처럼 복호화되지 않는 쿠키가 있으면 `EncryptCookies`가 해당 쿠키를 버리고, `r.Cookie`는 브라우저가 쿠키를 보내지 않은 것처럼 `http.ErrNoCookie`를 반환합니다.

<!-- Encryption makes a value about twice as long, so an encrypted cookie reaches the [4 KB limit](#cookie-attributes) of browsers sooner. -->
암호화하면 값의 길이가 약 두 배가 되므로 암호화된 쿠키는 브라우저의 [4 KB limit](#cookie-attributes)에 더 빨리 도달합니다.

<!--
> [!WARNING]
> `EncryptCookies` encrypts only the cookies on the response that passes back through it. A middleware that runs outside it, such as a global middleware, sends its cookies unencrypted.
-->
> [!WARNING]
> `EncryptCookies`는 자신을 다시 통과하는 응답의 쿠키만 암호화합니다. 전역 미들웨어처럼 그 바깥에서 실행되는 미들웨어는 자신의 쿠키를 암호화하지 않은 상태로 전송합니다.

<a name="excluding-cookies-from-encryption"></a>
<!-- ### Excluding cookies from encryption -->
### Excluding cookies from encryption

<!-- Sometimes JavaScript or another application needs to read a cookie, such as a script that applies the visitor's theme before the page renders. To leave the cookie out of encryption, replace `EncryptCookies` in your application's [`Middleware` option](middleware.md#customizing-the-defaults), in `bootstrap/app.go`: -->
페이지가 렌더링되기 전에 방문자의 테마를 적용하는 스크립트처럼, JavaScript나 다른 애플리케이션에서 쿠키를 읽어야 할 때가 있습니다. 쿠키를 암호화 대상에서 제외하려면 `bootstrap/app.go`에 있는 애플리케이션의 [`Middleware` option](middleware.md#customizing-the-defaults)에서 `EncryptCookies`를 교체하세요:

```go
import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.EncryptCookies{Except: []string{"theme"}})
},
```

<!-- For JavaScript to read the cookie in the browser, also clear its `HttpOnly` field when you build it: -->
JavaScript가 브라우저에서 쿠키를 읽을 수 있도록 하려면 쿠키를 생성할 때 `HttpOnly` 필드도 해제하세요:

```go
theme := cookie.Forever("theme", "dark")
theme.HttpOnly = false
```

<!-- Visitors can read and change a cookie that isn't encrypted, so only exclude cookies that hold nothing sensitive, and treat the cookie's value as untrusted input. -->
방문자는 암호화되지 않은 쿠키를 읽고 변경할 수 있으므로, 민감한 정보가 전혀 없는 쿠키만 암호화 대상에서 제외하고 쿠키의 값을 신뢰할 수 없는 입력으로 취급하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- The [test client](testing.md) keeps the cookies it receives and sends them with its later requests, as a browser does. `WithCookie` returns a client that also sends a cookie of your choosing, and the response's assertions read cookies as your application set them, so a test never handles an encrypted value: -->
[test client](testing.md)는 브라우저처럼 수신한 쿠키를 보관하고 이후 요청에 함께 전송합니다. `WithCookie`는 지정한 쿠키도 함께 전송하는 클라이언트를 반환하며, 응답의 어설션은 애플리케이션에서 설정한 그대로 쿠키를 읽으므로 테스트에서는 암호화된 값을 다룰 일이 없습니다:

```go
package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheThemeIsRemembered(t *testing.T) {
	client := tests.New(t)

	client.Post("/settings/theme", nil).AssertCookie("theme", "dark")
	client.Get("/settings").AssertSee("Your theme is dark")

	client.WithCookie("theme", "solarized").Get("/settings").AssertSee("Your theme is solarized")

	client.Post("/tour/dismiss", nil).AssertCookieExpired("tour")
}
```

<!-- To check that a response doesn't set a cookie at all, use `AssertCookieMissing`. To check anything else about a cookie, such as its lifetime, `res.Cookie` returns the `*http.Cookie` the response set. -->
응답이 쿠키를 아예 설정하지 않는지 확인하려면 `AssertCookieMissing`를 사용하세요. 쿠키의 수명 등 다른 속성을 확인할 때는 `res.Cookie`가 응답에서 설정한 `*http.Cookie`를 반환합니다.
