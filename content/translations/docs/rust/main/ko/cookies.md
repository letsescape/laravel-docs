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

<!-- Your application often needs to remember small things about a visitor between requests, such as the theme they picked or the product tour they dismissed. Cookies keep those values in the visitor's browser. You read cookies from the incoming `Request`, and you attach new ones to the response you return. -->
애플리케이션은 방문자가 선택한 테마나 닫은 제품 둘러보기 안내처럼 방문자에 관한 작은 정보들을 요청 사이에 기억해야 할 때가 많습니다. 쿠키는 이러한 값을 방문자의 브라우저에 보관합니다. 들어오는 `Request`에서 쿠키를 읽고, 반환하는 응답에 새 쿠키를 첨부합니다.

<!-- Routes in the `web` group encrypt their cookies, so visitors can't read or change the values. Routes outside it, such as your API's, send cookies as they are. For data that should stay on your server, use the [session](session.md) instead. -->
`web` 그룹의 라우트는 쿠키를 암호화하므로 방문자가 값을 읽거나 변경할 수 없습니다. API 라우트처럼 이 그룹에 속하지 않는 라우트는 쿠키를 그대로 전송합니다. 서버에 보관해야 하는 데이터에는 대신 [session](session.md)을 사용하세요.

<a name="reading-cookies"></a>
<!-- ## Reading cookies -->
## Reading cookies

<!-- To read a cookie in a handler, call `cookie` on the request. It returns `None` when the browser didn't send the cookie: -->
핸들러에서 쿠키를 읽으려면 요청에서 `cookie`를 호출하세요. 브라우저가 쿠키를 보내지 않은 경우 `None`을 반환합니다:

```rust
use laravel::prelude::*;

pub async fn show(request: Request) -> String {
    let theme = request.cookie("theme").unwrap_or_else(|| "light".to_owned());

    format!("Your theme is {theme}")
}
```

<!-- On routes in the `web` group, `cookie` returns the decrypted value. -->
`web` 그룹의 라우트에서 `cookie`는 복호화된 값을 반환합니다.

<a name="sending-cookies"></a>
<!-- ## Sending cookies -->
## Sending cookies

<!-- To send a cookie, attach it to the response with `with_cookie`. A `(name, value)` pair makes a cookie that lasts until the visitor closes their browser: -->
쿠키를 보내려면 `with_cookie`를 사용해 응답에 첨부하세요. `(name, value)` 쌍은 방문자가 브라우저를 닫을 때까지 유지되는 쿠키를 만듭니다:

```rust
use laravel::prelude::*;

pub async fn update() -> Response {
    Response::new("Saved").with_cookie(("theme", "dark"))
}
```

<!-- Every response type has `with_cookie`, including redirects, views, and `Json`, so a handler that redirects after a form can set the cookie on the redirect: -->
리다이렉트, 뷰, `Json`을 포함한 모든 응답 유형에는 `with_cookie`가 있으므로, 폼 처리 후 리다이렉트하는 핸들러는 리다이렉트 응답에 쿠키를 설정할 수 있습니다:

```rust
Redirect::to("/settings").with_cookie(("theme", "dark"))
```

<!-- A cookie replaces any cookie on the response with the same name, path, and domain. Middleware may also attach cookies to the response that `next.run(request)` returns. -->
쿠키는 응답에 있는 이름, 경로, 도메인이 같은 쿠키를 대체합니다. 미들웨어도 `next.run(request)`가 반환하는 응답에 쿠키를 첨부할 수 있습니다.

<a name="cookie-attributes"></a>
<!-- ### Cookie attributes -->
### Cookie attributes

<!-- To give a cookie a lifetime or other attributes, build it with `Cookie`. A lifetime is a [span](time.md), such as `30.days()`: -->
쿠키에 수명이나 다른 속성을 지정하려면 `Cookie`을 사용하여 쿠키를 생성하세요. 수명은 `30.days()`와 같은 [span](time.md)입니다:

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

<!--
| Method | Attribute | Effect |
| --- | --- | --- |
| `max_age(span)` | `Max-Age` | Keeps the cookie for this long. |
| `expires(time)` | `Expires` | Keeps the cookie until a time, such as `laravel::now().end_of_day()?`. |
| `forever()` | `Max-Age` | Keeps the cookie for 400 days, the longest that browsers allow. |
| `path(path)`, `domain(domain)` | `Path`, `Domain` | Where the browser sends the cookie. |
| `secure(bool)` | `Secure` | Sends the cookie only over HTTPS. |
| `http_only(bool)` | `HttpOnly` | Hides the cookie from JavaScript. Pass `false` to let scripts read it. |
| `same_site(SameSite)` | `SameSite` | Whether the browser sends the cookie with requests from other sites: `Lax`, `Strict`, or `None`. |
-->
| 메서드 | 속성 | 효과 |
| --- | --- | --- |
| `max_age(span)` | `Max-Age` | 지정한 기간 동안 쿠키를 유지합니다. |
| `expires(time)` | `Expires` | `laravel::now().end_of_day()?` 등의 시각까지 쿠키를 유지합니다. |
| `forever()` | `Max-Age` | 브라우저에서 허용하는 최대 기간인 400일 동안 쿠키를 유지합니다. |
| `path(path)`, `domain(domain)` | `Path`, `Domain` | 브라우저가 쿠키를 보내는 위치. |
| `secure(bool)` | `Secure` | HTTPS를 통해서만 쿠키를 전송합니다. |
| `http_only(bool)` | `HttpOnly` | JavaScript에서 쿠키에 접근할 수 없게 합니다. 스크립트에서 쿠키를 읽을 수 있게 하려면 `false`을 전달하세요. |
| `same_site(SameSite)` | `SameSite` | 브라우저가 다른 사이트에서 보내는 요청에 쿠키를 포함할지 여부: `Lax`, `Strict` 또는 `None`. |

<!-- A cookie takes your session cookie's `Path`, `Domain`, `Secure`, and `SameSite` attributes unless you set them yourself, and it's `HttpOnly`. These defaults are right for most cookies, so you'll usually set only the lifetime. -->
쿠키의 `Path`, `Domain`, `Secure`, `SameSite` 속성은 직접 설정하지 않으면 세션 쿠키의 속성을 따르며, 쿠키는 `HttpOnly`입니다. 이러한 기본값은 대부분의 쿠키에 적합하므로 보통은 수명만 설정하면 됩니다.

<a name="deleting-cookies"></a>
<!-- ### Deleting cookies -->
### Deleting cookies

<!-- To remove a cookie from the browser, use `without_cookie`. It sends an expired cookie in its place: -->
브라우저에서 쿠키를 제거하려면 `without_cookie`을 사용하세요. 기존 쿠키 대신 만료된 쿠키를 보냅니다:

```rust
use laravel::prelude::*;

pub async fn dismiss() -> Response {
    Response::new("Dismissed").without_cookie("tour")
}
```

<!-- If you set the cookie with a custom path or domain, the browser deletes it only when the expired cookie has the same ones. Pass a `Cookie` with them: -->
쿠키를 사용자 지정 경로나 도메인으로 설정했다면, 브라우저는 만료된 쿠키의 경로나 도메인이 동일한 경우에만 해당 쿠키를 삭제합니다. 해당 값이 설정된 `Cookie`을 전달하세요:

```rust
Response::new("Dismissed").without_cookie(Cookie::new("tour", "").path("/admin"))
```

<a name="cookies-and-encryption"></a>
<!-- ## Cookies and encryption -->
## Cookies and encryption

<!-- The `EncryptCookies` middleware, the first in the `web` [middleware group](middleware.md#middleware-groups), encrypts the cookies on each response with your application's [encryption key](encryption.md#configuration). When the browser sends them back, the middleware decrypts them before your handler runs. If a value doesn't decrypt, such as one the visitor edited, the middleware drops it, and `cookie` returns `None` as if the browser hadn't sent it. -->
`web` [middleware group](middleware.md#middleware-groups)의 첫 번째 미들웨어인 `EncryptCookies` 미들웨어는 애플리케이션의 [encryption key](encryption.md#configuration)를 사용하여 각 응답의 쿠키를 암호화합니다. 브라우저가 쿠키를 다시 보내면 미들웨어는 핸들러가 실행되기 전에 쿠키를 복호화합니다. 방문자가 수정한 값처럼 복호화되지 않는 값이 있으면 미들웨어는 해당 값을 버리고, `cookie`는 브라우저가 해당 쿠키를 보내지 않은 것처럼 `None`을 반환합니다.

<!--
> [!WARNING]
> `EncryptCookies` encrypts only the cookies on the response that passes back through it. A middleware that runs outside it, such as a global middleware, sends its cookies unencrypted.
-->
> [!WARNING]
> `EncryptCookies`는 자신을 다시 통과하는 응답의 쿠키만 암호화합니다. 전역 미들웨어처럼 그 바깥에서 실행되는 미들웨어는 자신의 쿠키를 암호화하지 않고 보냅니다.

<a name="excluding-cookies-from-encryption"></a>
<!-- ### Excluding cookies from encryption -->
### Excluding cookies from encryption

<!-- Sometimes JavaScript or another application needs to read a cookie, such as a script that applies the visitor's theme before the page renders. To exclude the cookie from encryption, replace `EncryptCookies` in the `with_middleware` call in `src/app.rs`: -->
페이지가 렌더링되기 전에 방문자의 테마를 적용하는 스크립트처럼, JavaScript나 다른 애플리케이션이 쿠키를 읽어야 하는 경우가 있습니다. 쿠키를 암호화에서 제외하려면 `src/app.rs`의 `with_middleware` 호출에서 `EncryptCookies`를 교체하세요:

```rust
use laravel::cookie::EncryptCookies;

Application::configure()
    .with_middleware(|middleware, _| {
        middleware.replace(EncryptCookies::except(["theme"]));
    })
```

<!-- For JavaScript to read the cookie, also turn off `HttpOnly` when you attach it: -->
JavaScript가 쿠키를 읽을 수 있도록 쿠키를 첨부할 때 `HttpOnly`도 끄세요:

```rust
Response::new("Saved").with_cookie(Cookie::new("theme", "dark").http_only(false))
```

<!-- Exclude only cookies that hold nothing secret. Visitors can read and change an excluded cookie, so treat its value as untrusted input. -->
비밀 정보가 전혀 들어 있지 않은 쿠키만 제외하세요. 방문자는 제외된 쿠키를 읽고 변경할 수 있으므로 해당 값을 신뢰할 수 없는 입력으로 취급하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, send a cookie with `cookie`, and check the cookies a response sets with `assert_cookie` and `assert_cookie_expired`. Both take plain values, so you don't need to encrypt or decrypt anything: -->
테스트에서는 `cookie`로 쿠키를 보내고, `assert_cookie` 및 `assert_cookie_expired`로 응답이 설정하는 쿠키를 확인합니다. 둘 다 일반 값을 받으므로 암호화하거나 복호화할 필요가 없습니다:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_theme_can_be_changed(app: Application) {
    app.get("/").cookie("theme", "dark").await.assert_see("Your theme is dark");

    app.post("/theme").await.assert_cookie("theme", "dark");

    app.post("/tour/dismiss").await.assert_cookie_expired("tour");
}
```

<!-- To send a response's cookies back with the next request, use `with_cookies_from`, as [Testing](testing.md#cookies-and-sessions) describes. -->
응답의 쿠키를 다음 요청에 담아 다시 보내려면 [Testing](testing.md#cookies-and-sessions)에 설명된 대로 `with_cookies_from`를 사용하세요.
