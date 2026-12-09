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
Cookieを使うと、好みのカラーテーマや製品ツアーを閉じたかどうかなどの小さなデータを訪問者のブラウザに保存し、後のリクエストで読み取れます。受信したCookieはリクエストから読み取り、送信するCookieはハンドラーが返すレスポンスに付加します。各Cookieは標準の`*http.Cookie`であり、`cookie`パッケージは、多くのCookieに必要な属性を備えたCookieを作成します。

<!-- Routes in the `web` middleware group automatically encrypt and sign cookies so visitors can't read or tamper with them. Routes outside the `web` group, such as those in `routes/api.go`, send cookies unencrypted. For data that should stay on your server, use the [session](session.md) instead. -->
`web`ミドルウェアグループのルートは、訪問者によるCookieの読み取りや改ざんを防ぐため、自動で暗号化と署名を行います。`routes/api.go`のルートなど、`web`グループ外のルートは、Cookieを暗号化せずに送信します。サーバーに保持すべきデータには、[session](session.md)を使用してください。

<a name="reading-cookies"></a>
<!-- ## Reading cookies -->
## Reading cookies

<!-- To retrieve a cookie from an incoming request, call `Cookie` on the request. It returns the `*http.Cookie`, or `http.ErrNoCookie` if the browser didn't send that cookie: -->
受信リクエストからCookieを取得するには、リクエストの`Cookie`を呼び出してください。`*http.Cookie`を返し、ブラウザがそのCookieを送信していない場合は`http.ErrNoCookie`を返します。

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
`web`ミドルウェアグループのルートでは、`c.Value`に復号済みの値が自動で入ります。クライアントがCookieの値を変更し、復号に失敗すると、`r.Cookie`は`http.ErrNoCookie`を返します。リクエストで送信されたすべてのCookieを取得するには、`r.Cookies`を呼び出してください。

<a name="sending-cookies"></a>
<!-- ## Sending cookies -->
## Sending cookies

<!-- To attach a cookie to an outgoing response, call `WithCookie`. Pass `cookie.New` the cookie's name, value, and lifetime as a [`time.Duration`](time.md#lengths-of-time), such as `30*24*time.Hour`: -->
送信するレスポンスにCookieを付加するには、`WithCookie`を呼び出してください。`cookie.New`にCookieの名前、値、有効期間を渡します。有効期間は`30*24*time.Hour`などの[`time.Duration`](time.md#lengths-of-time)で指定します。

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
リダイレクト、ビュー、JSONを含むすべてのレスポンスは`WithCookie`をサポートします。たとえば、設定の更新後にリダイレクトするハンドラーは、リダイレクトに直接Cookieを付加できます。

```go
func Update(r *web.Request) *web.Response {
	return web.Redirect("/settings").WithCookie(cookie.New("theme", "dark", 30*24*time.Hour))
}
```

<!-- Attaching a cookie replaces any cookie already on the response with the same name, path, and domain. [Middleware](middleware.md#middleware-and-responses) may also attach cookies to the response that `next` returns. -->
Cookieを付加すると、レスポンスにすでに存在する、名前、パス、ドメインが同じCookieを置き換えます。[Middleware](middleware.md#middleware-and-responses)でも、`next`が返すレスポンスにCookieを付加できます。

<a name="cookie-attributes"></a>
<!-- ### Cookie attributes -->
### Cookie attributes

<!-- To keep a cookie only until the visitor closes their browser, build it with `cookie.Session`, or pass `0` as the lifetime to `cookie.New`. To keep a cookie for as long as browsers allow, use `cookie.Forever`. Each `cookie` function returns a standard `*http.Cookie`, so you may customize any other attribute by setting its fields: -->
訪問者がブラウザを閉じるまでCookieを保持するには、`cookie.Session`で作成するか、`cookie.New`の有効期間に`0`を渡してください。ブラウザが許可する最長期間保持するには、`cookie.Forever`を使用してください。各`cookie`関数は標準の`*http.Cookie`を返すため、フィールドを設定して他の属性もカスタマイズできます。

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

| 関数またはフィールド | 属性 | 効果 |
| --- | --- | --- |
| `cookie.New(name, value, lifetime)` | `Max-Age` | 指定した期間Cookieを保持する。セッションCookieには`0`を渡す。 |
| `cookie.Session(name, value)` | | 訪問者がブラウザを閉じるまでCookieを保持する。 |
| `cookie.Forever(name, value)` | `Max-Age` | ブラウザが許可する最長期間の400日間Cookieを保持する。 |
| `Expires` | `Expires` | `date.EndOfDay(date.Now(r))`などの時刻までCookieを保持する。 |
| `Path`, `Domain` | `Path`, `Domain` | ブラウザがCookieを送信する対象。 |
| `Secure` | `Secure` | HTTPSでのみCookieを送信する。 |
| `HttpOnly` | `HttpOnly` | JavaScriptからCookieを隠す。スクリプトで読み取るには`false`に設定する。 |
| `SameSite` | `SameSite` | 他のサイトからのリクエストでCookieを送信するかを指定する。`http.SameSiteLaxMode`、`http.SameSiteStrictMode`、`http.SameSiteNoneMode`。 |

<!-- Unless you set them yourself, cookies inherit the `Path`, `Domain`, `Secure`, and `SameSite` defaults from your [session configuration](session.md#configuration), and the `cookie` functions enable `HttpOnly`. Those defaults are safe for most cookies, so you'll usually only need to choose a lifetime. -->
自分で設定しない場合、Cookieは[session configuration](session.md#configuration)の`Path`、`Domain`、`Secure`、`SameSite`のデフォルト値を継承し、`cookie`関数は`HttpOnly`を有効にします。これらのデフォルト値は多くのCookieで安全なため、通常は有効期間だけを選べば十分です。

<a name="deleting-cookies"></a>
<!-- ### Deleting cookies -->
### Deleting cookies

<!-- To remove a cookie from the browser, call `WithoutCookie` on the response. Laravel sends an expired cookie in its place so the browser deletes it: -->
ブラウザからCookieを削除するには、レスポンスの`WithoutCookie`を呼び出してください。Laravelは代わりに期限切れのCookieを送信し、ブラウザに削除させます。

```go
func Dismiss(r *web.Request) *web.Response {
	return web.Text("Dismissed").WithoutCookie("tour")
}
```

<!-- If the cookie was originally set with a custom path or domain, the browser only deletes it when the removal cookie specifies the same path and domain. In that case, build the removal cookie with `cookie.Forget`, set those fields, and attach it with `WithCookie`: -->
元のCookieにカスタムのパスやドメインを設定した場合、削除用Cookieにも同じパスとドメインを指定したときだけ、ブラウザは削除します。その場合は、`cookie.Forget`で削除用Cookieを作成し、それらのフィールドを設定して`WithCookie`で付加してください。

```go
tour := cookie.Forget("tour")
tour.Path = "/admin"

return web.Text("Dismissed").WithCookie(tour)
```

<a name="cookies-and-encryption"></a>
<!-- ## Cookies and encryption -->
## Cookies and encryption

<!-- The `EncryptCookies` middleware runs first in the `web` [middleware group](middleware.md#middleware-groups) and encrypts every outgoing cookie using your application's [encryption key](encryption.md#configuration). When the browser sends those cookies back on later requests, `EncryptCookies` decrypts them before your handler runs. If a cookie fails decryption because a visitor tampered with it, `EncryptCookies` discards it, and `r.Cookie` returns `http.ErrNoCookie` as if the browser hadn't sent it. -->
`EncryptCookies`ミドルウェアは`web`[middleware group](middleware.md#middleware-groups)の最初に実行され、アプリケーションの[encryption key](encryption.md#configuration)で送信するすべてのCookieを暗号化します。後のリクエストでブラウザがCookieを送り返すと、`EncryptCookies`はハンドラーの実行前に復号します。訪問者が改ざんしたために復号に失敗すると、`EncryptCookies`はCookieを破棄し、`r.Cookie`はブラウザが送信しなかった場合と同様に`http.ErrNoCookie`を返します。

> [!WARNING]
> `EncryptCookies` が暗号化するのは、自身を再び通過するレスポンスの Cookie だけです。グローバルミドルウェアなど、`web` グループ外で実行されるミドルウェアは Cookie を暗号化せずに送信します。

<a name="excluding-cookies-from-encryption"></a>
<!-- ### Excluding cookies from encryption -->
### Excluding cookies from encryption

<!-- Sometimes JavaScript or another application needs to read a cookie, such as a script that applies the visitor's color theme before the page renders. To exclude specific cookies from encryption, replace `EncryptCookies` in the [`Middleware` option](middleware.md#customizing-the-defaults) in `bootstrap/app.go`: -->
ページのレンダリング前に訪問者のカラーテーマを適用するスクリプトなど、JavaScriptや別のアプリケーションでCookieを読み取る必要がある場合があります。特定のCookieを暗号化から除外するには、`bootstrap/app.go`の[`Middleware` option](middleware.md#customizing-the-defaults)で`EncryptCookies`を置き換えてください。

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
ブラウザのJavaScriptでCookieを読み取るには、作成時に`HttpOnly`フィールドも無効にしてください。

```go
theme := cookie.Forever("theme", "dark")
theme.HttpOnly = false

return web.Text("Saved").WithCookie(theme)
```

> [!WARNING]
> 機密データを含まない Cookie だけを除外してください。訪問者は暗号化されていない Cookie を読み取って変更できるため、その値は常に信頼できない入力として扱ってください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, send an incoming cookie with the client's `WithCookie`, and assert outgoing cookies with `AssertCookie` and `AssertCookieExpired`. Both work with plain values, so you don't need to encrypt or decrypt cookies yourself: -->
テストでは、クライアントの`WithCookie`で受信Cookieを送信し、`AssertCookie`と`AssertCookieExpired`で送信されたCookieを検証してください。いずれも平文の値を扱うため、Cookieを自分で暗号化、復号する必要はありません。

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
テストクライアントがレスポンスのCookieを次のリクエストへ引き継ぐ仕組みについては、テストガイドの[cookies and sessions](testing.md#cookies-and-sessions)を参照してください。
