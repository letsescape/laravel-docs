<!-- # Cookies -->
# Cookies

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

<!-- Cookies let your application store small pieces of data in a visitor's browser and read them back on later requests, such as their preferred color theme or whether they dismissed a product tour. You read incoming cookies from the request and attach outgoing cookies to the response your handler returns. Each cookie is a standard `*http.Cookie`, and the `cookie` package builds one with the attributes most cookies need. -->
쿠키를 사용하면 방문자의 브라우저에 선호하는 색상 테마나 제품 안내를 닫았는지 여부처럼 작은 데이터를 저장하고 이후 요청에서 다시 읽을 수 있습니다. 수신 쿠키는 요청에서 읽고, 전송할 쿠키는 핸들러가 반환하는 응답에 첨부합니다. 각 쿠키는 표준 `*http.Cookie`이며, `cookie` 패키지는 대부분의 쿠키에 필요한 속성을 갖춘 쿠키를 만듭니다.

<!-- Routes in the `web` middleware group automatically encrypt and sign cookies so visitors can't read or tamper with them. Routes outside the `web` group, such as those in `routes/api.go`, send cookies unencrypted. For data that should stay on your server, use the [session](session.md) instead. -->
`web` 미들웨어 그룹의 라우트는 방문자가 쿠키를 읽거나 변조하지 못하도록 자동으로 암호화하고 서명합니다. `routes/api.go`의 라우트처럼 `web` 그룹 밖의 라우트는 쿠키를 암호화하지 않고 전송합니다. 서버에 보관해야 하는 데이터에는 [session](session.md)을 사용하세요.

<a name="reading-cookies"></a>
<!-- ## Reading cookies -->
## Reading cookies

<!-- To retrieve a cookie from an incoming request, call `Cookie` on the request. It returns the `*http.Cookie`, or `http.ErrNoCookie` if the browser didn't send that cookie: -->
수신 요청에서 쿠키를 가져오려면 요청의 `Cookie`를 호출하세요. `*http.Cookie`를 반환하며, 브라우저가 해당 쿠키를 보내지 않았다면 `http.ErrNoCookie`를 반환합니다.

```go
package settings

import "go.laravel.com/web"

func Show(r *web.Request) *web.Response {
	theme := "light"
	if c, err := r.Cookie("theme"); err == nil {
		theme = c.Value
	}

	return web.Text("Your theme is " + theme)
}
```

<!-- On routes in the `web` middleware group, `c.Value` automatically holds the decrypted value. If the client modified a cookie's value and it fails decryption, `r.Cookie` returns `http.ErrNoCookie`. To retrieve every cookie the request sent, call `r.Cookies`. -->
`web` 미들웨어 그룹의 라우트에서는 `c.Value`에 자동으로 복호화된 값이 들어갑니다. 클라이언트가 쿠키 값을 변경하여 복호화에 실패하면 `r.Cookie`는 `http.ErrNoCookie`를 반환합니다. 요청에서 보낸 모든 쿠키를 가져오려면 `r.Cookies`를 호출하세요.

<a name="sending-cookies"></a>
<!-- ## Sending cookies -->
## Sending cookies

<!-- To attach a cookie to an outgoing response, call `WithCookie`. Pass `cookie.New` the cookie's name, value, and lifetime as a [`time.Duration`](time.md#lengths-of-time), such as `30*24*time.Hour`: -->
전송할 응답에 쿠키를 첨부하려면 `WithCookie`를 호출하세요. `cookie.New`에 쿠키 이름, 값, 수명을 전달합니다. 수명은 `30*24*time.Hour`와 같은 [`time.Duration`](time.md#lengths-of-time)으로 지정합니다.

```go
package settings

import (
	"time"

	"go.laravel.com/cookie"
	"go.laravel.com/web"
)

func Update(r *web.Request) *web.Response {
	return web.Text("Saved").WithCookie(cookie.New("theme", "dark", 30*24*time.Hour))
}
```

<!-- Every response supports `WithCookie`, including redirects, views, and JSON. For example, a handler that redirects after updating settings may attach the cookie directly to the redirect: -->
리다이렉트, 뷰, JSON을 포함한 모든 응답은 `WithCookie`를 지원합니다. 예를 들어 설정을 갱신한 뒤 리다이렉트하는 핸들러는 리다이렉트에 직접 쿠키를 첨부할 수 있습니다.

```go
func Update(r *web.Request) *web.Response {
	return web.Redirect("/settings").WithCookie(cookie.New("theme", "dark", 30*24*time.Hour))
}
```

<!-- Attaching a cookie replaces any cookie already on the response with the same name, path, and domain. [Middleware](middleware.md#middleware-and-responses) may also attach cookies to the response that `next` returns. -->
쿠키를 첨부하면 응답에 이미 있는 쿠키 중 이름, 경로, 도메인이 같은 쿠키를 대체합니다. [Middleware](middleware.md#middleware-and-responses)에서도 `next`가 반환하는 응답에 쿠키를 첨부할 수 있습니다.

<a name="cookie-attributes"></a>
<!-- ### Cookie attributes -->
### Cookie attributes

<!-- To keep a cookie only until the visitor closes their browser, build it with `cookie.Session`, or pass `0` as the lifetime to `cookie.New`. To keep a cookie for as long as browsers allow, use `cookie.Forever`. Each `cookie` function returns a standard `*http.Cookie`, so you may customize any other attribute by setting its fields: -->
방문자가 브라우저를 닫을 때까지만 쿠키를 유지하려면 `cookie.Session`으로 만들거나 `cookie.New`의 수명에 `0`을 전달하세요. 브라우저가 허용하는 한 최대한 오래 유지하려면 `cookie.Forever`를 사용하세요. 각 `cookie` 함수는 표준 `*http.Cookie`를 반환하므로 필드를 설정하여 다른 속성도 사용자 정의할 수 있습니다.

```go
package settings

import (
	"net/http"
	"time"

	"go.laravel.com/cookie"
	"go.laravel.com/web"
)

func Update(r *web.Request) *web.Response {
	embed := cookie.Session("embed", "1")
	embed.SameSite = http.SameSiteNoneMode
	embed.Secure = true

	return web.Text("Saved").
		WithCookie(cookie.New("theme", "dark", 30*24*time.Hour)).
		WithCookie(cookie.Forever("cookie_consent", "accepted")).
		WithCookie(embed)
}
```

| 함수 또는 필드 | 속성 | 효과 |
| --- | --- | --- |
| `cookie.New(name, value, lifetime)` | `Max-Age` | 지정한 기간 동안 쿠키 유지. 세션 쿠키에는 `0` 전달. |
| `cookie.Session(name, value)` | | 방문자가 브라우저를 닫을 때까지 쿠키 유지. |
| `cookie.Forever(name, value)` | `Max-Age` | 브라우저가 허용하는 최장 기간인 400일 동안 쿠키 유지. |
| `Expires` | `Expires` | `date.EndOfDay(date.Now(r))`와 같은 시점까지 쿠키 유지. |
| `Path`, `Domain` | `Path`, `Domain` | 브라우저가 쿠키를 보내는 대상. |
| `Secure` | `Secure` | HTTPS로만 쿠키 전송. |
| `HttpOnly` | `HttpOnly` | JavaScript에서 쿠키에 접근하지 못하도록 설정. 스크립트에서 읽으려면 `false`로 설정. |
| `SameSite` | `SameSite` | 다른 사이트에서 오는 요청에 쿠키를 보낼지 결정: `http.SameSiteLaxMode`, `http.SameSiteStrictMode`, `http.SameSiteNoneMode`. |

<!-- Unless you set them yourself, cookies inherit the `Path`, `Domain`, `Secure`, and `SameSite` defaults from your [session configuration](session.md#configuration), and the `cookie` functions enable `HttpOnly`. Those defaults are safe for most cookies, so you'll usually only need to choose a lifetime. -->
직접 설정하지 않으면 쿠키는 [session configuration](session.md#configuration)의 `Path`, `Domain`, `Secure`, `SameSite` 기본값을 상속하며, `cookie` 함수는 `HttpOnly`를 활성화합니다. 이 기본값은 대부분의 쿠키에 안전하므로 일반적으로 수명만 선택하면 됩니다.

<a name="deleting-cookies"></a>
<!-- ### Deleting cookies -->
### Deleting cookies

<!-- To remove a cookie from the browser, call `WithoutCookie` on the response. Laravel sends an expired cookie in its place so the browser deletes it: -->
브라우저에서 쿠키를 제거하려면 응답의 `WithoutCookie`를 호출하세요. Laravel은 해당 쿠키 대신 만료된 쿠키를 보내 브라우저가 삭제하도록 합니다.

```go
func Dismiss(r *web.Request) *web.Response {
	return web.Text("Dismissed").WithoutCookie("tour")
}
```

<!-- If the cookie was originally set with a custom path or domain, the browser only deletes it when the removal cookie specifies the same path and domain. In that case, build the removal cookie with `cookie.Forget`, set those fields, and attach it with `WithCookie`: -->
원래 쿠키에 커스텀 경로나 도메인을 설정했다면, 삭제용 쿠키에도 같은 경로와 도메인을 지정해야 브라우저가 삭제합니다. 이 경우 `cookie.Forget`으로 삭제용 쿠키를 만들고 해당 필드를 설정한 뒤 `WithCookie`로 첨부하세요.

```go
tour := cookie.Forget("tour")
tour.Path = "/admin"

return web.Text("Dismissed").WithCookie(tour)
```

<a name="cookies-and-encryption"></a>
<!-- ## Cookies and encryption -->
## Cookies and encryption

<!-- The `EncryptCookies` middleware runs first in the `web` [middleware group](middleware.md#middleware-groups) and encrypts every outgoing cookie using your application's [encryption key](encryption.md#configuration). When the browser sends those cookies back on later requests, `EncryptCookies` decrypts them before your handler runs. If a cookie fails decryption because a visitor tampered with it, `EncryptCookies` discards it, and `r.Cookie` returns `http.ErrNoCookie` as if the browser hadn't sent it. -->
`EncryptCookies` 미들웨어는 `web` [middleware group](middleware.md#middleware-groups)에서 가장 먼저 실행되며, 애플리케이션의 [encryption key](encryption.md#configuration)로 전송할 모든 쿠키를 암호화합니다. 이후 요청에서 브라우저가 쿠키를 다시 보내면 `EncryptCookies`가 핸들러 실행 전에 복호화합니다. 방문자가 쿠키를 변조하여 복호화에 실패하면 `EncryptCookies`는 해당 쿠키를 버리고, `r.Cookie`는 브라우저가 쿠키를 보내지 않은 것처럼 `http.ErrNoCookie`를 반환합니다.

> [!WARNING]
> `EncryptCookies`는 자신을 다시 통과하는 응답의 쿠키만 암호화합니다. 전역 미들웨어처럼 `web` 그룹 밖에서 실행되는 미들웨어는 쿠키를 암호화하지 않고 전송합니다.

<a name="excluding-cookies-from-encryption"></a>
<!-- ### Excluding cookies from encryption -->
### Excluding cookies from encryption

<!-- Sometimes JavaScript or another application needs to read a cookie, such as a script that applies the visitor's color theme before the page renders. To exclude specific cookies from encryption, replace `EncryptCookies` in the [`Middleware` option](middleware.md#customizing-the-defaults) in `bootstrap/app.go`: -->
페이지가 렌더링되기 전에 방문자의 색상 테마를 적용하는 스크립트처럼, JavaScript나 다른 애플리케이션에서 쿠키를 읽어야 할 때가 있습니다. 특정 쿠키를 암호화에서 제외하려면 `bootstrap/app.go`의 [`Middleware` option](middleware.md#customizing-the-defaults)에서 `EncryptCookies`를 교체하세요.

```go
import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.EncryptCookies{Except: []string{"theme"}})
},
```

<!-- For JavaScript to read the cookie in the browser, also clear its `HttpOnly` field when you build it: -->
브라우저의 JavaScript에서 쿠키를 읽으려면 쿠키를 만들 때 `HttpOnly` 필드도 비활성화하세요.

```go
theme := cookie.Forever("theme", "dark")
theme.HttpOnly = false

return web.Text("Saved").WithCookie(theme)
```

> [!WARNING]
> 민감한 데이터가 없는 쿠키만 제외하세요. 방문자는 암호화되지 않은 쿠키를 읽고 수정할 수 있으므로 항상 해당 값을 신뢰할 수 없는 입력으로 취급해야 합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, send an incoming cookie with the client's `WithCookie`, and assert outgoing cookies with `AssertCookie` and `AssertCookieExpired`. Both work with plain values, so you don't need to encrypt or decrypt cookies yourself: -->
테스트에서는 클라이언트의 `WithCookie`로 수신 쿠키를 보내고, `AssertCookie`와 `AssertCookieExpired`로 전송된 쿠키를 검증하세요. 양쪽 모두 평문 값으로 동작하므로 쿠키를 직접 암호화하거나 복호화할 필요가 없습니다.

```go
package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheThemeCanBeChanged(t *testing.T) {
	client := tests.New(t)

	client.WithCookie("theme", "dark").Get("/").AssertSee("Your theme is dark")

	client.Post("/theme", nil).AssertCookie("theme", "dark")

	client.Post("/tour/dismiss", nil).AssertCookieExpired("tour")
}
```

<!-- To learn more about how the test client carries cookies from one response to the next request, check out the testing guide's section on [cookies and sessions](testing.md#cookies-and-sessions). -->
테스트 클라이언트가 한 응답의 쿠키를 다음 요청으로 전달하는 방법은 테스트 가이드의 [cookies and sessions](testing.md#cookies-and-sessions) 절을 참고하세요.
