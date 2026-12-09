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
## Introduction

Cookies let your application store small pieces of data in a visitor's browser and read them back on later requests, such as their preferred color theme or whether they dismissed a product tour. You read incoming cookies from the request and attach outgoing cookies to the response your handler returns. A cookie in Laravel is Go's own `http.Cookie`, and the `cookie` package builds one with the attributes most cookies need.

Routes in the `web` [middleware group](middleware.md#middleware-groups) encrypt their cookies, so visitors can't read or change the cookies' values. Routes outside the `web` group, such as those in `routes/api.go`, send cookies unencrypted. For data that should stay on your server, use the [session](session.md) instead.

<a name="reading-cookies"></a>
## Reading cookies

To retrieve a cookie from an incoming request, call `r.Cookie`. Like the standard request's method, it returns `http.ErrNoCookie` when the browser didn't send the cookie:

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

On routes in the `web` middleware group, `c.Value` holds the decrypted value. To retrieve every cookie the request sent, call `r.Cookies`.

<a name="sending-cookies"></a>
## Sending cookies

To attach a cookie to an outgoing response, call `WithCookie`. The `cookie.New` function builds a cookie that lasts until the visitor closes their browser:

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

Every response has `WithCookie`, including redirects, views, and JSON. For example, a handler that redirects after updating settings may attach the cookie to the redirect:

```go
return web.Redirect("/settings").WithCookie(cookie.New("theme", "dark"))
```

Attaching a cookie replaces any cookie already on the response with the same name, path, and domain. [Middleware](middleware.md#middleware-and-responses) may also attach cookies to the response that `next` returns.

<a name="cookie-attributes"></a>
### Cookie attributes

Most cookies should outlive the browser window. To give a cookie a lifetime, build it with `cookie.Lasting`. To keep a cookie for 400 days, the longest that browsers allow, use `cookie.Forever`:

```go
import "time"

return web.Text("Saved").
	WithCookie(cookie.Lasting("theme", "dark", 30*24*time.Hour)).
	WithCookie(cookie.Forever("cookie_consent", "accepted"))
```

The `cookie` package builds `HttpOnly` cookies, so JavaScript can't read them. Unless you set them yourself, Laravel gives each cookie the `Path`, `Domain`, `Secure`, and `SameSite` attributes of your [session cookie](session.md#configuration). Those defaults are safe for most cookies, so you'll usually choose only the name, the value, and the lifetime.

Each function returns a standard `*http.Cookie`, so you may set any other attribute on its fields. For example, a page that other sites embed in a frame needs a cookie with `SameSite=None` that's sent only over HTTPS:

```go
import "net/http"

embed := cookie.New("embed", "1")
embed.SameSite = http.SameSiteNoneMode
embed.Secure = true

return web.Text("Saved").WithCookie(embed)
```

Browsers ignore a cookie larger than 4 KB, so keep values short. A cookie past that limit fails the request in [debug mode](errors.md#debug-mode) and in tests, and Laravel reports the error otherwise.

<a name="deleting-cookies"></a>
### Deleting cookies

To remove a cookie from the browser, attach the cookie that `cookie.Forget` builds. It's an expired cookie with the same name, so the browser deletes its copy:

```go
func Dismiss(r *web.Request) *web.Response {
	return web.Text("Dismissed").WithCookie(cookie.Forget("tour"))
}
```

If you set the cookie with a path or a domain of its own, the browser deletes the cookie only when the expired cookie has the same path and domain:

```go
tour := cookie.Forget("tour")
tour.Path = "/admin"

return web.Text("Dismissed").WithCookie(tour)
```

<a name="cookies-and-encryption"></a>
## Cookies and encryption

The `EncryptCookies` middleware, the first in the `web` middleware group, encrypts the cookies on each response with your application's [encryption key](encryption.md#configuration). When the browser sends those cookies back, `EncryptCookies` decrypts them before your handler runs. If a cookie doesn't decrypt, such as one the visitor edited, `EncryptCookies` drops the cookie, and `r.Cookie` returns `http.ErrNoCookie` as if the browser hadn't sent it.

Encryption makes a value about twice as long, so an encrypted cookie reaches the [4 KB limit](#cookie-attributes) of browsers sooner.

> [!WARNING]
> `EncryptCookies` encrypts only the cookies on the response that passes back through it. A middleware that runs outside it, such as a global middleware, sends its cookies unencrypted.

<a name="excluding-cookies-from-encryption"></a>
### Excluding cookies from encryption

Sometimes JavaScript or another application needs to read a cookie, such as a script that applies the visitor's theme before the page renders. To leave the cookie out of encryption, replace `EncryptCookies` in your application's [`Middleware` option](middleware.md#customizing-the-defaults), in `bootstrap/app.go`:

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

For JavaScript to read the cookie in the browser, also clear its `HttpOnly` field when you build it:

```go
theme := cookie.Forever("theme", "dark")
theme.HttpOnly = false
```

Visitors can read and change a cookie that isn't encrypted, so only exclude cookies that hold nothing sensitive, and treat the cookie's value as untrusted input.

<a name="testing"></a>
## Testing

The [test client](testing.md) keeps the cookies it receives and sends them with its later requests, as a browser does. `WithCookie` returns a client that also sends a cookie of your choosing, and the response's assertions read cookies as your application set them, so a test never handles an encrypted value:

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

To check that a response doesn't set a cookie at all, use `AssertCookieMissing`. To check anything else about a cookie, such as its lifetime, `res.Cookie` returns the `*http.Cookie` the response set.
