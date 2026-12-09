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

<!-- Cookies let your application store small pieces of data in a visitor's browser and read them back on later requests, such as their preferred color theme or whether they dismissed a product tour. You read incoming cookies from the `Request` and attach outgoing cookies to the response your handler returns. -->
쿠키를 사용하면 방문자가 선호하는 색상 테마나 제품 안내를 닫았는지 여부처럼 작은 데이터를 방문자의 브라우저에 저장하고 이후 요청에서 다시 읽을 수 있습니다. 수신한 쿠키는 `Request`에서 읽고, 전송할 쿠키는 핸들러가 반환하는 응답에 첨부합니다.

<!-- Routes in the `web` middleware group automatically encrypt and sign cookies so visitors can't read or tamper with them. Routes outside the `web` group, such as those in `src/routes/api.rs`, send cookies unencrypted. For data that should stay on your server, use the [session](session.md) instead. -->
`web` 미들웨어 그룹의 라우트는 쿠키를 자동으로 암호화하고 서명하므로 방문자가 내용을 읽거나 변조할 수 없습니다. `src/routes/api.rs`의 라우트처럼 `web` 그룹 밖에 있는 라우트는 쿠키를 암호화하지 않고 전송합니다. 서버에 보관해야 하는 데이터에는 [session](session.md)을 사용하세요.

<a name="reading-cookies"></a>
<!-- ## Reading cookies -->
## Reading cookies

<!-- To retrieve a cookie from an incoming request, call `cookie` on the `Request`. It returns `Option<String>`, or `None` if the browser didn't send that cookie: -->
수신 요청에서 쿠키를 가져오려면 `Request`의 `cookie`를 호출합니다. 반환 타입은 `Option<String>`이며, 브라우저가 해당 쿠키를 보내지 않았다면 `None`을 반환합니다.

```rust
use laravel::prelude::*;

pub async fn show(request: Request) -> String {
    let theme = request.cookie("theme").unwrap_or_else(|| "light".to_owned());

    format!("Your theme is {theme}")
}
```

<!-- On routes in the `web` middleware group, `request.cookie(...)` automatically returns the decrypted value. If a cookie's value was modified by the client and fails decryption, `cookie` returns `None`. -->
`web` 미들웨어 그룹의 라우트에서 `request.cookie(...)`는 복호화된 값을 자동으로 반환합니다. 클라이언트가 쿠키 값을 수정하여 복호화에 실패하면 `cookie`는 `None`을 반환합니다.

<a name="sending-cookies"></a>
<!-- ## Sending cookies -->
## Sending cookies

<!-- To attach a cookie to an outgoing response, call `with_cookie`. Passing a `(name, value)` tuple creates a session-scoped cookie that lasts until the user closes their browser: -->
전송할 응답에 쿠키를 첨부하려면 `with_cookie`를 호출합니다. `(name, value)` 튜플을 전달하면 사용자가 브라우저를 닫을 때까지 유지되는 세션 범위 쿠키가 생성됩니다.

```rust
use laravel::prelude::*;

pub async fn update() -> Response {
    Response::new("Saved").with_cookie(("theme", "dark"))
}
```

<!-- Every response type supports `with_cookie`, including redirects, views, and `Json`. For example, a handler that redirects after updating settings may attach the cookie directly to the `Redirect`: -->
리다이렉트, 뷰, `Json`을 포함한 모든 응답 타입은 `with_cookie`를 지원합니다. 예를 들어 설정을 변경한 뒤 리다이렉트하는 핸들러는 `Redirect`에 직접 쿠키를 첨부할 수 있습니다.

```rust
pub async fn update() -> Redirect {
    Redirect::to("/settings").with_cookie(("theme", "dark"))
}
```

<!-- Attaching a cookie replaces any cookie already on the response with the same name, path, and domain. [Middleware](middleware.md) may also attach cookies to the response returned by `next.run(request)`. -->
쿠키를 첨부하면 응답에 이미 있는 쿠키 중 이름, 경로, 도메인이 같은 쿠키를 교체합니다. [Middleware](middleware.md)도 `next.run(request)`가 반환한 응답에 쿠키를 첨부할 수 있습니다.

<a name="cookie-attributes"></a>
<!-- ### Cookie attributes -->
### Cookie attributes

<!-- To give a cookie a lifetime or customize its attributes, build a `Cookie` instead of passing a tuple. Lifetimes are passed as a [span](time.md), such as `30.days()`: -->
쿠키의 수명을 지정하거나 속성을 변경하려면 튜플을 전달하는 대신 `Cookie`를 생성합니다. 수명은 `30.days()` 같은 [span](time.md)으로 전달합니다.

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

| 메서드 | 속성 | 효과 |
| --- | --- | --- |
| `max_age(span)` | `Max-Age` | 지정한 기간 동안 쿠키를 유지합니다. |
| `expires(time)` | `Expires` | `laravel::now().end_of_day()?` 같은 지정 시각까지 쿠키를 유지합니다. |
| `forever()` | `Max-Age` | 브라우저가 허용하는 최대 기간인 400일 동안 쿠키를 유지합니다. |
| `path(path)`, `domain(domain)` | `Path`, `Domain` | 브라우저가 쿠키를 전송할 대상을 지정합니다. |
| `secure(bool)` | `Secure` | HTTPS로만 쿠키를 전송합니다. |
| `http_only(bool)` | `HttpOnly` | JavaScript에서 쿠키를 읽지 못하게 합니다. 스크립트가 읽도록 허용하려면 `false`를 전달합니다. |
| `same_site(SameSite)` | `SameSite` | 다른 사이트에서 시작된 요청에 쿠키를 포함할지 지정합니다. 값은 `Lax`, `Strict`, `None`입니다. |

<!-- Unless you override them, new cookies inherit the `Path`, `Domain`, `Secure`, and `SameSite` defaults from your [session configuration](session.md#configuration), and have `HttpOnly` enabled. Those defaults are safe for most cookies, so you'll usually only need to set a lifetime. -->
직접 재정의하지 않으면 새 쿠키는 [session configuration](session.md#configuration)의 `Path`, `Domain`, `Secure`, `SameSite` 기본값을 상속하고 `HttpOnly`가 활성화됩니다. 이 기본값은 대부분의 쿠키에 안전하므로 보통 수명만 설정하면 됩니다.

<a name="deleting-cookies"></a>
<!-- ### Deleting cookies -->
### Deleting cookies

<!-- To remove a cookie from the browser, call `without_cookie` on the response. Laravel sends an expired cookie in its place so the browser deletes it: -->
브라우저에서 쿠키를 삭제하려면 응답의 `without_cookie`를 호출합니다. Laravel은 만료된 쿠키를 대신 전송하여 브라우저가 해당 쿠키를 삭제하게 합니다.

```rust
use laravel::prelude::*;

pub async fn dismiss() -> Response {
    Response::new("Dismissed").without_cookie("tour")
}
```

<!-- If the cookie was originally set with a custom path or domain, the browser only deletes it when the removal cookie specifies the same path and domain. In that case, pass a `Cookie` with those attributes: -->
쿠키를 처음 설정할 때 사용자 지정 경로나 도메인을 사용했다면, 삭제용 쿠키에도 같은 경로와 도메인을 지정해야 브라우저가 삭제합니다. 이 경우 해당 속성을 지정한 `Cookie`를 전달합니다.

```rust
use laravel::cookie::Cookie;

Response::new("Dismissed").without_cookie(Cookie::new("tour", "").path("/admin"))
```

<a name="cookies-and-encryption"></a>
<!-- ## Cookies and encryption -->
## Cookies and encryption

<!-- The `EncryptCookies` middleware runs first in the `web` [middleware group](middleware.md#middleware-groups) and encrypts every outgoing cookie using your application's [encryption key](encryption.md#configuration). When the browser sends those cookies back on subsequent requests, `EncryptCookies` decrypts them before your handler runs. If a cookie fails decryption because a visitor tampered with it, `EncryptCookies` discards it and `request.cookie(...)` returns `None`. -->
`EncryptCookies` 미들웨어는 `web` [middleware group](middleware.md#middleware-groups)에서 가장 먼저 실행되며 애플리케이션의 [encryption key](encryption.md#configuration)로 모든 송신 쿠키를 암호화합니다. 브라우저가 이후 요청에서 쿠키를 다시 보내면 `EncryptCookies`는 핸들러 실행 전에 복호화합니다. 방문자의 변조로 쿠키 복호화에 실패하면 `EncryptCookies`가 쿠키를 버리고 `request.cookie(...)`는 `None`을 반환합니다.

> [!WARNING]
> `EncryptCookies`는 자신을 다시 통과하는 응답의 쿠키만 암호화합니다. 전역 미들웨어처럼 `web` 그룹 밖에서 실행되는 미들웨어는 쿠키를 암호화하지 않고 전송합니다.

<a name="excluding-cookies-from-encryption"></a>
<!-- ### Excluding cookies from encryption -->
### Excluding cookies from encryption

<!-- Sometimes JavaScript or another application needs to read a cookie, such as a script that applies the visitor's color theme before the page renders. To exclude specific cookies from encryption, replace `EncryptCookies` inside `with_middleware` in `src/app.rs`: -->
페이지가 렌더링되기 전에 방문자의 색상 테마를 적용하는 스크립트처럼 JavaScript나 다른 애플리케이션이 쿠키를 읽어야 할 때도 있습니다. 특정 쿠키를 암호화 대상에서 제외하려면 `src/app.rs`의 `with_middleware`에서 `EncryptCookies`를 교체합니다.

```rust
use laravel::cookie::EncryptCookies;
use laravel::prelude::*;

Application::configure()
    .with_middleware(|middleware, _| {
        middleware.replace(EncryptCookies::except(["theme"]));
    })
```

<!-- For JavaScript to read the cookie in the browser, also disable `HttpOnly` when you attach it: -->
브라우저에서 JavaScript가 쿠키를 읽도록 하려면 쿠키를 첨부할 때 `HttpOnly`도 비활성화해야 합니다.

```rust
Response::new("Saved").with_cookie(Cookie::new("theme", "dark").http_only(false))
```

> [!WARNING]
> 민감한 데이터가 없는 쿠키만 제외하세요. 방문자는 암호화되지 않은 쿠키를 읽고 수정할 수 있으므로 항상 해당 값을 신뢰할 수 없는 입력으로 취급해야 합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, send an incoming cookie with `cookie`, and assert outgoing cookies with `assert_cookie` and `assert_cookie_expired`. Both work with plain values, so you don't need to encrypt or decrypt cookies yourself: -->
테스트에서는 `cookie`로 수신 쿠키를 보내고, `assert_cookie`와 `assert_cookie_expired`로 송신 쿠키를 검증합니다. 양쪽 모두 평문 값을 사용하므로 직접 쿠키를 암호화하거나 복호화할 필요가 없습니다.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_theme_can_be_changed(app: Application) {
    app.get("/").cookie("theme", "dark").await.assert_see("Your theme is dark");

    app.post("/theme").await.assert_cookie("theme", "dark");

    app.post("/tour/dismiss").await.assert_cookie_expired("tour");
}
```

<!-- To learn more about carrying cookies from one response to the next request with `with_cookies_from`, check out the testing guide's section on [cookies and sessions](testing.md#cookies-and-sessions). -->
`with_cookies_from`으로 한 응답의 쿠키를 다음 요청에 전달하는 자세한 방법은 테스트 가이드의 [cookies and sessions](testing.md#cookies-and-sessions)를 참고하세요.
