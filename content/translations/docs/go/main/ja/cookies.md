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
Cookie を使うと、アプリケーションは訪問者のブラウザに少量のデータを保存し、後続のリクエストで読み取ることができます。たとえば、好みのカラーテーマや、製品ツアーを閉じたかどうかなどを保存できます。受信した Cookie はリクエストから読み取り、送信する Cookie はハンドラが返すレスポンスに追加します。Laravel の Cookie は Go 標準の `http.Cookie` であり、`cookie` パッケージを使うと、ほとんどの Cookie に必要な属性を備えた Cookie を作成できます。

<!-- Routes in the `web` [middleware group](middleware.md#middleware-groups) encrypt their cookies, so visitors can't read or change the cookies' values. Routes outside the `web` group, such as those in `routes/api.go`, send cookies unencrypted. For data that should stay on your server, use the [session](session.md) instead. -->
`web` [middleware group](middleware.md#middleware-groups) 内のルートでは Cookie が暗号化されるため、訪問者は Cookie の値を読み取ったり変更したりできません。`routes/api.go` 内のルートなど、`web` グループ外のルートでは、Cookie は暗号化されずに送信されます。サーバー上に保持すべきデータには、代わりに [session](session.md) を使用してください。

<a name="reading-cookies"></a>
<!-- ## Reading cookies -->
## Reading cookies

<!-- To retrieve a cookie from an incoming request, call `r.Cookie`. Like the standard request's method, it returns `http.ErrNoCookie` when the browser didn't send the cookie: -->
受信したリクエストから Cookie を取得するには、`r.Cookie` を呼び出します。標準のリクエストのメソッドと同様に、ブラウザがその Cookie を送信しなかった場合は `http.ErrNoCookie` を返します。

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
`web` ミドルウェアグループ内のルートでは、`c.Value` に復号された値が格納されます。リクエストで送信されたすべての Cookie を取得するには、`r.Cookies` を呼び出します。

<a name="sending-cookies"></a>
<!-- ## Sending cookies -->
## Sending cookies

<!-- To attach a cookie to an outgoing response, call `WithCookie`. The `cookie.New` function builds a cookie that lasts until the visitor closes their browser: -->
送信するレスポンスに Cookie を追加するには、`WithCookie` を呼び出します。`cookie.New` 関数は、訪問者がブラウザを閉じるまで有効な Cookie を作成します。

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
リダイレクト、ビュー、JSON を含むすべてのレスポンスに `WithCookie` があります。たとえば、設定の更新後にリダイレクトするハンドラでは、リダイレクトに Cookie を追加できます。

```go
return web.Redirect("/settings").WithCookie(cookie.New("theme", "dark"))
```

<!-- Attaching a cookie replaces any cookie already on the response with the same name, path, and domain. [Middleware](middleware.md#middleware-and-responses) may also attach cookies to the response that `next` returns. -->
Cookie を追加すると、レスポンスにすでに存在する、名前、パス、ドメインが同じ Cookie が置き換えられます。[Middleware](middleware.md#middleware-and-responses) も、`next` が返すレスポンスに Cookie を追加できます。

<a name="cookie-attributes"></a>
<!-- ### Cookie attributes -->
### Cookie attributes

<!-- Most cookies should outlive the browser window. To give a cookie a lifetime, build it with `cookie.Lasting`. To keep a cookie for 400 days, the longest that browsers allow, use `cookie.Forever`: -->
ほとんどのクッキーは、ブラウザーのウィンドウを閉じた後も保持されるべきです。クッキーに有効期間を設定するには、`cookie.Lasting` で作成します。ブラウザーが許可する最長の 400 日間クッキーを保持するには、`cookie.Forever` を使用します。

```go
import "time"

return web.Text("Saved").
	WithCookie(cookie.Lasting("theme", "dark", 30*24*time.Hour)).
	WithCookie(cookie.Forever("cookie_consent", "accepted"))
```

<!-- The `cookie` package builds `HttpOnly` cookies, so JavaScript can't read them. Unless you set them yourself, Laravel gives each cookie the `Path`, `Domain`, `Secure`, and `SameSite` attributes of your [session cookie](session.md#configuration). Those defaults are safe for most cookies, so you'll usually choose only the name, the value, and the lifetime. -->
`cookie` パッケージは `HttpOnly` クッキーを作成するため、JavaScript からは読み取れません。自分で設定しない限り、Laravel は各クッキーに [session cookie](session.md#configuration) の `Path`、`Domain`、`Secure`、`SameSite` 属性を設定します。これらのデフォルト値はほとんどのクッキーで安全に使えるため、通常は名前、値、有効期間だけを選択します。

<!-- Each function returns a standard `*http.Cookie`, so you may set any other attribute on its fields. For example, a page that other sites embed in a frame needs a cookie with `SameSite=None` that's sent only over HTTPS: -->
各関数は標準の `*http.Cookie` を返すため、そのフィールドに他の属性を設定できます。たとえば、他のサイトがフレーム内に埋め込むページには、HTTPS 経由でのみ送信される、`SameSite=None` を指定したクッキーが必要です。

```go
import "net/http"

embed := cookie.New("embed", "1")
embed.SameSite = http.SameSiteNoneMode
embed.Secure = true

return web.Text("Saved").WithCookie(embed)
```

<!-- Browsers ignore a cookie larger than 4 KB, so keep values short. A cookie past that limit fails the request in [debug mode](errors.md#debug-mode) and in tests, and Laravel reports the error otherwise. -->
ブラウザーは 4 KB を超えるクッキーを無視するため、値は短くしてください。この制限を超えるクッキーがあると、[debug mode](errors.md#debug-mode) およびテストではリクエストが失敗し、それ以外では Laravel がエラーを報告します。

<a name="deleting-cookies"></a>
<!-- ### Deleting cookies -->
### Deleting cookies

<!-- To remove a cookie from the browser, attach the cookie that `cookie.Forget` builds. It's an expired cookie with the same name, so the browser deletes its copy: -->
ブラウザーからクッキーを削除するには、`cookie.Forget` が作成するクッキーを付加します。これは同じ名前の有効期限切れのクッキーなので、ブラウザーは保持しているクッキーを削除します。

```go
func Dismiss(r *web.Request) *web.Response {
	return web.Text("Dismissed").WithCookie(cookie.Forget("tour"))
}
```

<!-- If you set the cookie with a path or a domain of its own, the browser deletes the cookie only when the expired cookie has the same path and domain: -->
クッキーに独自のパスやドメインを設定した場合、ブラウザーがそのクッキーを削除するのは、有効期限切れのクッキーのパスとドメインが同じ場合だけです。

```go
tour := cookie.Forget("tour")
tour.Path = "/admin"

return web.Text("Dismissed").WithCookie(tour)
```

<a name="cookies-and-encryption"></a>
<!-- ## Cookies and encryption -->
## Cookies and encryption

<!-- The `EncryptCookies` middleware, the first in the `web` middleware group, encrypts the cookies on each response with your application's [encryption key](encryption.md#configuration). When the browser sends those cookies back, `EncryptCookies` decrypts them before your handler runs. If a cookie doesn't decrypt, such as one the visitor edited, `EncryptCookies` drops the cookie, and `r.Cookie` returns `http.ErrNoCookie` as if the browser hadn't sent it. -->
`web` ミドルウェアグループの先頭にある `EncryptCookies` ミドルウェアは、アプリケーションの [encryption key](encryption.md#configuration) を使って各レスポンスのクッキーを暗号化します。ブラウザーがそれらのクッキーを送り返すと、ハンドラーが実行される前に `EncryptCookies` が復号します。訪問者が編集したクッキーなど、復号できないクッキーがある場合、`EncryptCookies` はそのクッキーを破棄し、`r.Cookie` はブラウザーがそのクッキーを送信しなかったかのように `http.ErrNoCookie` を返します。

<!-- Encryption makes a value about twice as long, so an encrypted cookie reaches the [4 KB limit](#cookie-attributes) of browsers sooner. -->
暗号化すると値の長さが約 2 倍になるため、暗号化されたクッキーはブラウザーの [4 KB limit](#cookie-attributes) により早く達します。

<!--
> [!WARNING]
> `EncryptCookies` encrypts only the cookies on the response that passes back through it. A middleware that runs outside it, such as a global middleware, sends its cookies unencrypted.
-->
> [!WARNING]
> `EncryptCookies` は、自身を通って戻るレスポンスの Cookie のみを暗号化します。グローバルミドルウェアなど、その外側で実行されるミドルウェアは、Cookie を暗号化せずに送信します。

<a name="excluding-cookies-from-encryption"></a>
<!-- ### Excluding cookies from encryption -->
### Excluding cookies from encryption

<!-- Sometimes JavaScript or another application needs to read a cookie, such as a script that applies the visitor's theme before the page renders. To leave the cookie out of encryption, replace `EncryptCookies` in your application's [`Middleware` option](middleware.md#customizing-the-defaults), in `bootstrap/app.go`: -->
ページが描画される前に訪問者のテーマを適用するスクリプトなど、JavaScript や別のアプリケーションが Cookie を読み取る必要がある場合があります。Cookie を暗号化の対象から除外するには、`bootstrap/app.go` にあるアプリケーションの [`Middleware` option](middleware.md#customizing-the-defaults) で `EncryptCookies` を置き換えます。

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
ブラウザで JavaScript が Cookie を読み取れるようにするには、Cookie の作成時に `HttpOnly` フィールドも無効にします。

```go
theme := cookie.Forever("theme", "dark")
theme.HttpOnly = false
```

<!-- Visitors can read and change a cookie that isn't encrypted, so only exclude cookies that hold nothing sensitive, and treat the cookie's value as untrusted input. -->
訪問者は暗号化されていない Cookie を読み取ったり変更したりできるため、機密情報を含まない Cookie だけを除外し、Cookie の値は信頼できない入力として扱ってください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- The [test client](testing.md) keeps the cookies it receives and sends them with its later requests, as a browser does. `WithCookie` returns a client that also sends a cookie of your choosing, and the response's assertions read cookies as your application set them, so a test never handles an encrypted value: -->
[test client](testing.md) は、ブラウザと同じように、受信した Cookie を保持し、以降のリクエストで送信します。`WithCookie` は、指定した Cookie も送信するクライアントを返します。また、レスポンスのアサーションは、アプリケーションが設定したとおりの Cookie を読み取るため、テストで暗号化された値を扱うことはありません。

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
レスポンスが Cookie をまったく設定しないことを確認するには、`AssertCookieMissing` を使用します。有効期間など、Cookie のその他の情報を確認するには、レスポンスが設定した `*http.Cookie` を返す `res.Cookie` を使用します。
