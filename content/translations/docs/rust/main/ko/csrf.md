<!-- # CSRF Protection -->
# CSRF Protection

<!--
- [Introduction](#introduction)
- [How Laravel protects your application](#how-laravel-protects-your-application)
- [Sending the token](#sending-the-token)
    - [Forms](#forms)
    - [JavaScript and Inertia](#javascript-and-inertia)
- [Excluding URIs from protection](#excluding-uris-from-protection)
- [Checking only the origin](#checking-only-the-origin)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [How Laravel protects your application](#how-laravel-protects-your-application)
- [Sending the token](#sending-the-token)
    - [Forms](#forms)
    - [JavaScript and Inertia](#javascript-and-inertia)
- [Excluding URIs from protection](#excluding-uris-from-protection)
- [Checking only the origin](#checking-only-the-origin)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Cross-site request forgery (CSRF) is an attack in which another website makes a logged-in user's browser send a request to your application. Imagine your application has a `/user/email` route that accepts a `POST` request to change the user's email address. Without protection, a malicious site could include a form that posts the attacker's own email address to that route, and submit it as soon as the page loads: -->
크로스 사이트 요청 위조(CSRF)는 다른 웹사이트가 로그인한 사용자의 브라우저에서 애플리케이션으로 요청을 보내도록 하는 공격입니다. 애플리케이션에 사용자의 이메일 주소를 변경하기 위해 `POST` 요청을 받는 `/user/email` 라우트가 있다고 가정해 보겠습니다. 보호 기능이 없으면 악성 사이트는 공격자 자신의 이메일 주소를 해당 라우트로 전송하는 폼을 포함하고, 페이지가 로드되자마자 이를 제출할 수 있습니다:

```html
<form action="https://your-application.com/user/email" method="POST">
    <input type="email" name="email" value="malicious-email@example.com">
</form>

<script>
    document.forms[0].submit();
</script>
```

<!-- The user's browser sends their session cookie with the request, so if the attacker lures one of your users to that page, your application changes the user's email address. -->
사용자의 브라우저는 요청과 함께 세션 쿠키를 전송하므로, 공격자가 사용자 중 한 명을 해당 페이지로 유인하면 애플리케이션이 그 사용자의 이메일 주소를 변경하게 됩니다.

<!-- Laravel protects your application from these requests by default. The `web` [middleware group](middleware.md#middleware-groups) checks every request except `GET`, `HEAD`, and `OPTIONS` requests, so don't change data in a route that responds to those methods. Routes in your `api` route file aren't checked, because they don't use the session cookie. -->
Laravel은 기본적으로 이러한 요청으로부터 애플리케이션을 보호합니다. `web` [middleware group](middleware.md#middleware-groups)은 `GET`, `HEAD`, `OPTIONS` 요청을 제외한 모든 요청을 검사하므로, 이러한 메서드에 응답하는 라우트에서는 데이터를 변경하지 마세요. `api` 라우트 파일의 라우트는 세션 쿠키를 사용하지 않으므로 검사하지 않습니다.

<a name="how-laravel-protects-your-application"></a>
<!-- ## How Laravel protects your application -->
## How Laravel protects your application

<!-- The `PreventRequestForgery` middleware in the `web` group checks each request in two steps: -->
`web` 그룹의 `PreventRequestForgery` 미들웨어는 각 요청을 두 단계로 검사합니다:

<!--
1. If the browser's `Sec-Fetch-Site` header says the request comes from the same origin, the middleware lets it through. Modern browsers send this header over HTTPS, so it covers nearly every request from your own pages.
2. Otherwise, the request must carry the CSRF token from the user's [session](session.md). The middleware rejects a request without a valid token with a `419` response.
-->
1. 브라우저의 `Sec-Fetch-Site` 헤더가 요청이 동일한 출처에서 왔음을 나타내면 미들웨어는 요청을 통과시킵니다. 최신 브라우저는 HTTPS를 통해 이 헤더를 전송하므로, 자체 페이지에서 발생하는 거의 모든 요청에 이 검사가 적용됩니다.
2. 그렇지 않으면 요청에 사용자의 [session](session.md)에 있는 CSRF 토큰이 포함되어야 합니다. 미들웨어는 유효한 토큰이 없는 요청을 `419` 응답으로 거부합니다.

<!-- Another site can't read your user's token, so it can't forge a request that carries it. The token changes each time the user logs in or out. -->
다른 사이트는 사용자의 토큰을 읽을 수 없으므로 해당 토큰이 포함된 요청을 위조할 수 없습니다. 토큰은 사용자가 로그인하거나 로그아웃할 때마다 변경됩니다.

<!-- In an Inertia application, you may send users back to the form with a message instead of showing the `419` page, as [Expired pages](inertia.md#expired-pages) describes. -->
Inertia 애플리케이션에서는 [Expired pages](inertia.md#expired-pages)에 설명된 대로 `419` 페이지를 표시하는 대신 메시지와 함께 사용자를 폼으로 돌려보낼 수 있습니다.

<a name="sending-the-token"></a>
<!-- ## Sending the token -->
## Sending the token

<!-- The token matters only for requests that fail the origin check, such as those from older browsers or over plain HTTP. Send it from every form and JavaScript request anyway, so those requests work too. -->
토큰은 구형 브라우저에서 보내거나 일반 HTTP로 보내는 요청처럼 출처 검사를 통과하지 못하는 요청에만 필요합니다. 이러한 요청도 정상적으로 작동하도록 모든 폼과 JavaScript 요청에서 토큰을 보내세요.

<a name="forms"></a>
<!-- ### Forms -->
### Forms

<!-- An HTML form sends the token in a hidden `_token` field. In a [view](templates.md#forms-and-csrf), `csrf_field()` renders the field for you: -->
HTML 폼은 숨겨진 `_token` 필드로 토큰을 전송합니다. [view](templates.md#forms-and-csrf)에서는 `csrf_field()`가 이 필드를 렌더링해 줍니다:

```html
<form method="POST" action="/profile">
    {{ csrf_field() }}

    <!-- ... -->
</form>
```

<!-- To get the token alone, call `csrf_token()` in a view, or `laravel::session::csrf_token()` in Rust. Both read the session, so in Rust the function returns an error on routes outside the `web` group. -->
토큰만 가져오려면 뷰에서 `csrf_token()`를 호출하거나 Rust에서 `laravel::session::csrf_token()`를 호출하세요. 둘 다 세션을 읽으므로 Rust에서는 `web` 그룹에 속하지 않는 라우트에서 이 함수가 오류를 반환합니다.

<a name="javascript-and-inertia"></a>
<!-- ### JavaScript and Inertia -->
### JavaScript and Inertia

<!-- JavaScript requests usually need no extra work. The middleware puts the token in an `XSRF-TOKEN` cookie on every response from a `web` route. HTTP clients such as Axios and the [Inertia](inertia.md) client read that cookie and send its value back in an `X-XSRF-TOKEN` header on their own. -->
JavaScript 요청에는 일반적으로 추가 작업이 필요하지 않습니다. 미들웨어는 `web` 라우트의 모든 응답에서 `XSRF-TOKEN` 쿠키에 토큰을 넣습니다. Axios와 [Inertia](inertia.md) 클라이언트 같은 HTTP 클라이언트는 이 쿠키를 읽고 해당 값을 `X-XSRF-TOKEN` 헤더에 담아 자동으로 다시 전송합니다.

<!-- If your client doesn't read the cookie, you may send the token in an `X-CSRF-TOKEN` header instead. For example, your layout may render it in a `<meta>` tag: -->
클라이언트가 쿠키를 읽지 않는다면 대신 `X-CSRF-TOKEN` 헤더로 토큰을 보낼 수 있습니다. 예를 들어 레이아웃에서 `<meta>` 태그에 토큰을 렌더링할 수 있습니다:

```html
<meta name="csrf-token" content="{{ csrf_token() }}">
```

<!-- Then read the tag each time you send a request, not once when the page loads, because logging in changes the token: -->
그런 다음 페이지가 로드될 때 한 번만 태그를 읽지 말고 요청을 보낼 때마다 읽으세요. 로그인하면 토큰이 변경되기 때문입니다:

```js
fetch("/messages", {
    method: "POST",
    headers: {
        "Content-Type": "application/json",
        "X-CSRF-TOKEN": document.querySelector('meta[name="csrf-token"]').content,
    },
    body: JSON.stringify({ body: "Hello!" }),
});
```

<a name="excluding-uris-from-protection"></a>
<!-- ## Excluding URIs from protection -->
## Excluding URIs from protection

<!-- Some routes receive requests that no browser sends. If you process payments with Stripe, for example, its webhooks post to your application from Stripe's servers, and Stripe can't know your user's CSRF token. Verify those requests with the provider's signature instead. -->
일부 라우트는 브라우저에서 보내지 않는 요청을 받습니다. 예를 들어 Stripe로 결제를 처리하는 경우, Stripe의 웹훅은 Stripe 서버에서 애플리케이션으로 POST 요청을 보내며 Stripe는 사용자의 CSRF 토큰을 알 수 없습니다. 이러한 요청은 대신 제공업체의 서명으로 검증하세요.

<!-- A webhook rarely needs the session, so the best place for it is usually your `api` route file, which CSRF protection doesn't cover. To keep a webhook among your `web` routes, exclude it from the middleware. You may list the URIs to exclude by replacing the middleware in `src/app.rs`, where `*` is a wildcard: -->
웹훅에는 세션이 필요한 경우가 드물므로 일반적으로 CSRF 보호가 적용되지 않는 `api` 라우트 파일에 두는 것이 가장 좋습니다. 웹훅을 `web` 라우트에 유지하려면 미들웨어에서 제외하세요. `src/app.rs`에서 미들웨어를 교체하여 제외할 URI를 나열할 수 있으며, 여기서 `*`는 와일드카드입니다:

```rust
use laravel::http::middleware::PreventRequestForgery;

.with_middleware(|middleware, _| {
    middleware.replace(PreventRequestForgery::new().except(["stripe/*", "webhooks/*"]));
})
```

<!-- Or exclude a single route in your route file with `without_middleware`: -->
또는 라우트 파일에서 `without_middleware`을 사용하여 단일 라우트를 제외할 수 있습니다:

```rust
use laravel::http::middleware::PreventRequestForgery;

route
    .post("/stripe/webhook", webhooks::stripe)
    .without_middleware::<PreventRequestForgery>();
```

<a name="checking-only-the-origin"></a>
<!-- ## Checking only the origin -->
## Checking only the origin

<!-- If you serve your application only over HTTPS and support only modern browsers, you may rely on the `Sec-Fetch-Site` header alone. With `origin_only`, the middleware stops checking tokens and setting the `XSRF-TOKEN` cookie, and it rejects every request that the browser doesn't mark as same-origin with a `403` response. Configure it in `src/app.rs`: -->
애플리케이션을 HTTPS로만 제공하고 최신 브라우저만 지원한다면 `Sec-Fetch-Site` 헤더만 사용할 수 있습니다. `origin_only`을 사용하면 미들웨어는 토큰 확인과 `XSRF-TOKEN` 쿠키 설정을 중단하고, 브라우저가 동일 출처로 표시하지 않은 모든 요청을 `403` 응답으로 거부합니다. `src/app.rs`에서 설정하세요:

```rust
use laravel::http::middleware::PreventRequestForgery;

.with_middleware(|middleware, _| {
    middleware.replace(PreventRequestForgery::new().origin_only());
})
```

<!--
> [!WARNING]
> Browsers send `Sec-Fetch-Site` only over HTTPS. With `origin_only`, every form and JavaScript request to an application served over plain HTTP fails.
-->
> [!WARNING]
> 브라우저는 HTTPS에서만 `Sec-Fetch-Site`을 전송합니다. `origin_only`을 사용하면 일반 HTTP로 제공되는 애플리케이션에 대한 모든 폼 요청과 JavaScript 요청이 실패합니다.

<!-- If your application spans several subdomains that post to each other, such as `dashboard.example.com` posting to `example.com`, you may also accept requests from the same site with `allow_same_site`. It works with or without `origin_only`: -->
애플리케이션이 `dashboard.example.com`에서 `example.com`로 POST 요청을 보내는 것처럼 서로 POST 요청을 보내는 여러 하위 도메인에 걸쳐 있다면, `allow_same_site`을 사용하여 동일 사이트의 요청도 허용할 수 있습니다. 이 기능은 `origin_only` 사용 여부와 관계없이 작동합니다:

```rust
middleware.replace(PreventRequestForgery::new().allow_same_site());
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Laravel's [test client](testing.md) marks each request as same-origin, as a browser does for your own pages, so your tests don't need tokens. To test the protection itself, send the request as if it came from another site: -->
Laravel의 [test client](testing.md)은 브라우저가 자체 페이지에 대해 하는 것처럼 각 요청을 동일 출처로 표시하므로 테스트에 토큰이 필요하지 않습니다. 보호 기능 자체를 테스트하려면 다른 사이트에서 온 것처럼 요청을 보내세요:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn forged_requests_are_rejected(app: Application) {
    app.post("/profile")
        .header("sec-fetch-site", "cross-site")
        .await
        .assert_status(419);
}
```
