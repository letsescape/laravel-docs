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

Your application often needs to remember small things about a visitor between requests, such as the theme they picked or the product tour they dismissed. Cookies keep those values in the visitor's browser. You read cookies from the incoming `Request`, and you attach new ones to the response you return.

Routes in the `web` group encrypt their cookies, so visitors can't read or change the values. Routes outside it, such as your API's, send cookies as they are. For data that should stay on your server, use the [session](session.md) instead.

<a name="reading-cookies"></a>
## Reading cookies

To read a cookie in a handler, call `cookie` on the request. It returns `None` when the browser didn't send the cookie:

```rust
use laravel::prelude::*;

pub async fn show(request: Request) -> String {
    let theme = request.cookie("theme").unwrap_or_else(|| "light".to_owned());

    format!("Your theme is {theme}")
}
```

On routes in the `web` group, `cookie` returns the decrypted value.

<a name="sending-cookies"></a>
## Sending cookies

To send a cookie, attach it to the response with `with_cookie`. A `(name, value)` pair makes a cookie that lasts until the visitor closes their browser:

```rust
use laravel::prelude::*;

pub async fn update() -> Response {
    Response::new("Saved").with_cookie(("theme", "dark"))
}
```

Every response type has `with_cookie`, including redirects, views, and `Json`, so a handler that redirects after a form can set the cookie on the redirect:

```rust
Redirect::to("/settings").with_cookie(("theme", "dark"))
```

A cookie replaces any cookie on the response with the same name, path, and domain. Middleware may also attach cookies to the response that `next.run(request)` returns.

<a name="cookie-attributes"></a>
### Cookie attributes

To give a cookie a lifetime or other attributes, build it with `Cookie`. A lifetime is a [span](time.md), such as `30.days()`:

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

A cookie takes your session cookie's `Path`, `Domain`, `Secure`, and `SameSite` attributes unless you set them yourself, and it's `HttpOnly`. These defaults are right for most cookies, so you'll usually set only the lifetime.

<a name="deleting-cookies"></a>
### Deleting cookies

To remove a cookie from the browser, use `without_cookie`. It sends an expired cookie in its place:

```rust
use laravel::prelude::*;

pub async fn dismiss() -> Response {
    Response::new("Dismissed").without_cookie("tour")
}
```

If you set the cookie with a custom path or domain, the browser deletes it only when the expired cookie has the same ones. Pass a `Cookie` with them:

```rust
Response::new("Dismissed").without_cookie(Cookie::new("tour", "").path("/admin"))
```

<a name="cookies-and-encryption"></a>
## Cookies and encryption

The `EncryptCookies` middleware, the first in the `web` [middleware group](middleware.md#middleware-groups), encrypts the cookies on each response with your application's [encryption key](encryption.md#configuration). When the browser sends them back, the middleware decrypts them before your handler runs. If a value doesn't decrypt, such as one the visitor edited, the middleware drops it, and `cookie` returns `None` as if the browser hadn't sent it.

> [!WARNING]
> `EncryptCookies` encrypts only the cookies on the response that passes back through it. A middleware that runs outside it, such as a global middleware, sends its cookies unencrypted.

<a name="excluding-cookies-from-encryption"></a>
### Excluding cookies from encryption

Sometimes JavaScript or another application needs to read a cookie, such as a script that applies the visitor's theme before the page renders. To exclude the cookie from encryption, replace `EncryptCookies` in the `with_middleware` call in `src/app.rs`:

```rust
use laravel::cookie::EncryptCookies;

Application::configure()
    .with_middleware(|middleware, _| {
        middleware.replace(EncryptCookies::except(["theme"]));
    })
```

For JavaScript to read the cookie, also turn off `HttpOnly` when you attach it:

```rust
Response::new("Saved").with_cookie(Cookie::new("theme", "dark").http_only(false))
```

Exclude only cookies that hold nothing secret. Visitors can read and change an excluded cookie, so treat its value as untrusted input.

<a name="testing"></a>
## Testing

In tests, send a cookie with `cookie`, and check the cookies a response sets with `assert_cookie` and `assert_cookie_expired`. Both take plain values, so you don't need to encrypt or decrypt anything:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_theme_can_be_changed(app: Application) {
    app.get("/").cookie("theme", "dark").await.assert_see("Your theme is dark");

    app.post("/theme").await.assert_cookie("theme", "dark");

    app.post("/tour/dismiss").await.assert_cookie_expired("tour");
}
```

To send a response's cookies back with the next request, use `with_cookies_from`, as [Testing](testing.md#cookies-and-sessions) describes.
