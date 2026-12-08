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

Cookies let your application store small pieces of data in a visitor's browser and read them back on later requests, such as their preferred color theme or whether they dismissed a product tour. You read incoming cookies from the `Request` and attach outgoing cookies to the response your handler returns.

Routes in the `web` middleware group automatically encrypt and sign cookies so visitors can't read or tamper with them. Routes outside the `web` group, such as those in `src/routes/api.rs`, send cookies unencrypted. For data that should stay on your server, use the [session](session.md) instead.

<a name="reading-cookies"></a>
## Reading cookies

To retrieve a cookie from an incoming request, call `cookie` on the `Request`. It returns `Option<String>`, or `None` if the browser didn't send that cookie:

```rust
use laravel::prelude::*;

pub async fn show(request: Request) -> String {
    let theme = request.cookie("theme").unwrap_or_else(|| "light".to_owned());

    format!("Your theme is {theme}")
}
```

On routes in the `web` middleware group, `request.cookie(...)` automatically returns the decrypted value. If a cookie's value was modified by the client and fails decryption, `cookie` returns `None`.

<a name="sending-cookies"></a>
## Sending cookies

To attach a cookie to an outgoing response, call `with_cookie`. Passing a `(name, value)` tuple creates a session-scoped cookie that lasts until the user closes their browser:

```rust
use laravel::prelude::*;

pub async fn update() -> Response {
    Response::new("Saved").with_cookie(("theme", "dark"))
}
```

Every response type supports `with_cookie`, including redirects, views, and `Json`. For example, a handler that redirects after updating settings may attach the cookie directly to the `Redirect`:

```rust
pub async fn update() -> Redirect {
    Redirect::to("/settings").with_cookie(("theme", "dark"))
}
```

Attaching a cookie replaces any cookie already on the response with the same name, path, and domain. [Middleware](middleware.md) may also attach cookies to the response returned by `next.run(request)`.

<a name="cookie-attributes"></a>
### Cookie attributes

To give a cookie a lifetime or customize its attributes, build a `Cookie` instead of passing a tuple. Lifetimes are passed as a [span](time.md), such as `30.days()`:

```rust
use laravel::cookie::{Cookie, SameSite};
use laravel::prelude::*;

pub async fn update() -> Response {
    Response::new("Saved")
        .with_cookie(Cookie::new("theme", "dark").max_age(30.days()))
        .with_cookie(Cookie::new("cookie_consent", "accepted").forever())
        .with_cookie(Cookie::new("embed", "1").same_site(SameSite::None).secure(true))
}
```

| Method | Attribute | Effect |
| --- | --- | --- |
| `max_age(span)` | `Max-Age` | Keeps the cookie for this long. |
| `expires(time)` | `Expires` | Keeps the cookie until a time, such as `laravel::now().end_of_day()?`. |
| `forever()` | `Max-Age` | Keeps the cookie for 400 days, the longest that browsers allow. |
| `path(path)`, `domain(domain)` | `Path`, `Domain` | Where the browser sends the cookie. |
| `secure(bool)` | `Secure` | Sends the cookie only over HTTPS. |
| `http_only(bool)` | `HttpOnly` | Hides the cookie from JavaScript. Pass `false` to let scripts read it. |
| `same_site(SameSite)` | `SameSite` | Whether the browser sends the cookie with requests from other sites: `Lax`, `Strict`, or `None`. |

Unless you override them, new cookies inherit the `Path`, `Domain`, `Secure`, and `SameSite` defaults from your [session configuration](session.md#configuration), and have `HttpOnly` enabled. Those defaults are safe for most cookies, so you'll usually only need to set a lifetime.

<a name="deleting-cookies"></a>
### Deleting cookies

To remove a cookie from the browser, call `without_cookie` on the response. Laravel sends an expired cookie in its place so the browser deletes it:

```rust
use laravel::prelude::*;

pub async fn dismiss() -> Response {
    Response::new("Dismissed").without_cookie("tour")
}
```

If the cookie was originally set with a custom path or domain, the browser only deletes it when the removal cookie specifies the same path and domain. In that case, pass a `Cookie` with those attributes:

```rust
use laravel::cookie::Cookie;

Response::new("Dismissed").without_cookie(Cookie::new("tour", "").path("/admin"))
```

<a name="cookies-and-encryption"></a>
## Cookies and encryption

The `EncryptCookies` middleware runs first in the `web` [middleware group](middleware.md#middleware-groups) and encrypts every outgoing cookie using your application's [encryption key](encryption.md#configuration). When the browser sends those cookies back on subsequent requests, `EncryptCookies` decrypts them before your handler runs. If a cookie fails decryption because a visitor tampered with it, `EncryptCookies` discards it and `request.cookie(...)` returns `None`.

> [!WARNING]
> `EncryptCookies` encrypts only the cookies on responses that pass back through it. A middleware that runs outside the `web` group, such as a global middleware, sends its cookies unencrypted.

<a name="excluding-cookies-from-encryption"></a>
### Excluding cookies from encryption

Sometimes JavaScript or another application needs to read a cookie, such as a script that applies the visitor's color theme before the page renders. To exclude specific cookies from encryption, replace `EncryptCookies` inside `with_middleware` in `src/app.rs`:

```rust
use laravel::cookie::EncryptCookies;
use laravel::prelude::*;

Application::configure()
    .with_middleware(|middleware, _| {
        middleware.replace(EncryptCookies::except(["theme"]));
    })
```

For JavaScript to read the cookie in the browser, also disable `HttpOnly` when you attach it:

```rust
Response::new("Saved").with_cookie(Cookie::new("theme", "dark").http_only(false))
```

> [!WARNING]
> Only exclude cookies that don't contain sensitive data. Visitors can read and modify an unencrypted cookie, so always treat its value as untrusted input.

<a name="testing"></a>
## Testing

In tests, send an incoming cookie with `cookie`, and assert outgoing cookies with `assert_cookie` and `assert_cookie_expired`. Both work with plain values, so you don't need to encrypt or decrypt cookies yourself:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_theme_can_be_changed(app: Application) {
    app.get("/").cookie("theme", "dark").await.assert_see("Your theme is dark");

    app.post("/theme").await.assert_cookie("theme", "dark");

    app.post("/tour/dismiss").await.assert_cookie_expired("tour");
}
```

To learn more about carrying cookies from one response to the next request with `with_cookies_from`, check out the testing guide's section on [cookies and sessions](testing.md#cookies-and-sessions).
