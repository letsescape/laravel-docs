<!-- # CSRF Protection -->
# CSRF Protection

- [Introduction](#introduction)
- [How Laravel protects your application](#how-laravel-protects-your-application)
- [Sending the token](#sending-the-token)
    - [Forms](#forms)
    - [JavaScript and Inertia](#javascript-and-inertia)
- [Excluding URIs from protection](#excluding-uris-from-protection)
- [Accepting requests from subdomains](#accepting-requests-from-subdomains)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Cross-site request forgery (CSRF) is an attack in which another website makes a logged-in user's browser send a request to your application. For example, imagine your application has a `/user/email` route that accepts a `POST` request to change the user's email address. Without protection, a malicious site could include a form that posts the attacker's own email address to that route, and submit it as soon as the page loads: -->
크로스 사이트 요청 위조(CSRF)는 다른 웹사이트가 로그인한 사용자의 브라우저에서 애플리케이션으로 요청을 보내게 하는 공격입니다. 예를 들어 애플리케이션에 사용자의 이메일 주소를 변경하는 `POST` 요청을 받는 `/user/email` 라우트가 있다고 가정해 보겠습니다. 보호 장치가 없다면 악성 사이트는 공격자 자신의 이메일 주소를 해당 라우트로 전송하는 폼을 포함하고 페이지가 로드되자마자 제출할 수 있습니다.

```html
<form action="https://your-application.com/user/email" method="POST">
    <input type="email" name="email" value="malicious-email@example.com">
</form>

<script>
    document.forms[0].submit();
</script>
```

<!-- The user's browser sends their session cookie along with the request. So if the attacker lures one of your users to that page, your application changes the user's email address to the attacker's. -->
사용자의 브라우저는 요청에 세션 쿠키를 함께 보냅니다. 따라서 공격자가 사용자를 해당 페이지로 유인하면 애플리케이션은 사용자의 이메일 주소를 공격자의 주소로 변경하게 됩니다.

<!-- Laravel protects your application from these requests by default. The `web` [middleware group](middleware.md#middleware-groups) includes a middleware that checks every request except `GET`, `HEAD`, and `OPTIONS` requests. Since those three methods are never checked, make sure your routes that respond to them don't change any data. -->
Laravel은 기본적으로 이러한 요청으로부터 애플리케이션을 보호합니다. `web` [middleware group](middleware.md#middleware-groups)에는 `GET`, `HEAD`, `OPTIONS`를 제외한 모든 요청을 검사하는 미들웨어가 포함됩니다. 이 세 메서드는 전혀 검사하지 않으므로 해당 메서드에 응답하는 라우트에서 데이터를 변경하지 않도록 하세요.

<a name="how-laravel-protects-your-application"></a>
<!-- ## How Laravel protects your application -->
## How Laravel protects your application

<!-- The `PreventRequestForgery` middleware in the `web` group checks each request in two steps: -->
`web` 그룹의 `PreventRequestForgery` 미들웨어는 각 요청을 두 단계로 검사합니다:

<!--
1. If the browser's `Sec-Fetch-Site` header says the request comes from your application's own origin, the middleware lets it through. Modern browsers send this header over HTTPS, so this step covers nearly every request from your own pages.
2. Otherwise, the request must carry the CSRF token stored in the user's [session](session.md). If the token is missing or doesn't match, the middleware rejects the request with a `403` response carrying an `X-CSRF-Error: token-mismatch` header.
-->
1. 브라우저의 `Sec-Fetch-Site` 헤더가 요청이 애플리케이션 자체 출처에서 온 것임을 나타내면 미들웨어가 요청을 통과시킵니다. 최신 브라우저는 HTTPS를 통해 이 헤더를 전송하므로, 이 단계에서 자체 페이지에서 발생하는 거의 모든 요청을 처리합니다.
2. 그렇지 않으면 요청에 사용자의 [session](session.md)에 저장된 CSRF 토큰이 포함되어야 합니다. 토큰이 없거나 일치하지 않으면 미들웨어는 `X-CSRF-Error: token-mismatch` 헤더가 포함된 `403` 응답으로 요청을 거부합니다.

<!-- Another site can't read your user's token, so it can't forge a request that carries it. Laravel also changes the token each time the user logs in or out. -->
다른 사이트는 사용자의 토큰을 읽을 수 없으므로 토큰이 포함된 요청을 위조할 수 없습니다. Laravel은 사용자가 로그인하거나 로그아웃할 때마다 토큰을 변경합니다.

<!-- If your application uses [Inertia](inertia.md), you may send users back to their form with a message instead of showing them the `403` page. To learn more, check out the Inertia guide's section on [expired pages](inertia.md#expired-pages). -->
애플리케이션에서 [Inertia](inertia.md)를 사용하는 경우, 사용자에게 `403` 페이지를 표시하는 대신 메시지와 함께 양식으로 돌려보낼 수 있습니다. 자세한 내용은 Inertia 가이드의 [expired pages](inertia.md#expired-pages) 섹션을 참조하세요.

<a name="sending-the-token"></a>
<!-- ## Sending the token -->
## Sending the token

<!-- Most requests from your own pages pass the `Sec-Fetch-Site` check, so `PreventRequestForgery` never needs to look at their CSRF token. However, older browsers don't send the `Sec-Fetch-Site` header, and no browser sends it over plain HTTP, so those requests must carry the token instead. To make sure every request works, send the CSRF token from all of your forms and JavaScript requests. -->
자체 페이지에서 보낸 요청 대부분은 `Sec-Fetch-Site` 검사를 통과하므로 `PreventRequestForgery`가 CSRF 토큰을 확인할 필요가 없습니다. 그러나 이전 브라우저는 `Sec-Fetch-Site` 헤더를 보내지 않고 일반 HTTP에서는 어떤 브라우저도 이 헤더를 보내지 않으므로 이러한 요청에는 토큰이 있어야 합니다. 모든 요청이 작동하도록 모든 폼과 JavaScript 요청에서 CSRF 토큰을 보내세요.

<a name="forms"></a>
<!-- ### Forms -->
### Forms

<!-- An HTML form sends the token in a hidden `_token` field. You don't need to write the field yourself. In a [view](templates.md#forms-and-csrf), call `csrf_field()` inside the form, and Laravel renders the hidden field with the current token: -->
HTML 폼은 숨겨진 `_token` 필드로 토큰을 보냅니다. 이 필드를 직접 작성할 필요는 없습니다. [view](templates.md#forms-and-csrf)의 폼 안에서 `csrf_field()`를 호출하면 Laravel이 현재 토큰을 포함한 숨김 필드를 렌더링합니다.

```html
<form method="POST" action="/profile">
    {{ csrf_field() }}

    <!-- Renders <input type="hidden" name="_token" value="..."> -->
</form>
```

<a name="javascript-and-inertia"></a>
<!-- ### JavaScript and Inertia -->
### JavaScript and Inertia

<!-- The `PreventRequestForgery` middleware in the `web` group puts the CSRF token in an `XSRF-TOKEN` cookie. Axios and [Inertia](inertia.md) read that cookie and automatically send its value back in an `X-XSRF-TOKEN` header. -->
`web` 그룹의 `PreventRequestForgery` 미들웨어는 CSRF 토큰을 `XSRF-TOKEN` 쿠키에 저장합니다. Axios와 [Inertia](inertia.md)는 해당 쿠키를 읽고 그 값을 `X-XSRF-TOKEN` 헤더에 담아 자동으로 다시 보냅니다.

<!-- Some clients, such as the browser's built-in `fetch`, don't read the cookie. For those, send the token in an `X-CSRF-TOKEN` header instead. First, render the token in a `<meta>` tag in your layout view with `csrf_token()`: -->
브라우저에 내장된 `fetch` 등 일부 클라이언트는 쿠키를 읽지 않습니다. 이러한 클라이언트에서는 `X-CSRF-TOKEN` 헤더로 토큰을 보내세요. 먼저 레이아웃 뷰에서 `csrf_token()`을 사용해 토큰을 `<meta>` 태그로 렌더링합니다.

```html
<meta name="csrf-token" content="{{ csrf_token() }}">
```

<!-- Then read the tag each time you send a request, rather than once when the page loads, because the token changes when the user logs in: -->
로그인할 때 토큰이 변경되므로 페이지 로드 시 한 번만 읽지 말고 요청을 보낼 때마다 해당 태그를 읽으세요.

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

<!-- Sometimes you may need to exclude a few URIs from CSRF protection. For example, if you process payments with Stripe and use its webhooks, Stripe's servers post to your application directly, and Stripe has no way of knowing your user's CSRF token. When applicable, verify those requests with the signature the provider sends instead. -->
일부 URI를 CSRF 보호에서 제외해야 할 때도 있습니다. 예를 들어 Stripe로 결제를 처리하고 웹훅을 사용한다면 Stripe 서버가 애플리케이션에 직접 POST 요청을 보내며 Stripe는 사용자 CSRF 토큰을 알 수 없습니다. 해당하는 경우 프로바이더가 보내는 서명으로 이러한 요청을 검증하세요.

<!-- A webhook rarely needs the session, so the best place for it is usually `src/routes/api.rs`. Laravel skips CSRF checks on stateless API requests, even when you [enable sessions for your frontend](api-authentication.md#single-page-apps). If you'd like to keep a webhook in `src/routes/web.rs`, you may exclude it from `PreventRequestForgery` instead. -->
웹훅에는 세션이 필요한 경우가 드물기 때문에 보통 `src/routes/api.rs`에 두는 것이 가장 좋습니다. 프런트엔드에서 세션을 활성화하더라도([enable sessions for your frontend](api-authentication.md#single-page-apps)) Laravel은 상태 비저장 API 요청에 대해 CSRF 검사를 건너뜁니다. 웹훅을 `src/routes/web.rs`에 유지하려면 대신 `PreventRequestForgery`에서 제외할 수 있습니다.

<!-- To exclude several URIs at once, such as every webhook route, replace the `PreventRequestForgery` middleware in `src/app.rs` with one that lists the URIs to skip. A `*` matches any part of a URI, so `stripe/*` excludes `/stripe/webhook`, `/stripe/refunds`, and every other URI under `/stripe`: -->
모든 웹훅 라우트처럼 여러 URI를 한꺼번에 제외하려면 `src/app.rs`의 `PreventRequestForgery` 미들웨어를 제외할 URI 목록이 있는 인스턴스로 교체하세요. `*`는 URI의 모든 부분과 일치하므로 `stripe/*`는 `/stripe/webhook`, `/stripe/refunds` 및 `/stripe` 아래의 다른 모든 URI를 제외합니다.

```rust
use laravel::http::middleware::PreventRequestForgery;

.with_middleware(|middleware, _| {
    middleware.replace(
        PreventRequestForgery::new().except(["stripe/*", "webhooks/*"]),
    );
})
```

<!-- To exclude a single route, you may instead call `without_middleware` on the route's definition in your route file. This keeps the exclusion next to the route it applies to: -->
단일 라우트를 제외하려면 라우트 파일의 라우트 정의에서 `without_middleware`를 호출해도 됩니다. 이렇게 하면 제외 설정을 해당 라우트 옆에 둘 수 있습니다.

```rust
use laravel::http::middleware::PreventRequestForgery;

route
    .post("/stripe/webhook", webhooks::stripe)
    .without_middleware::<PreventRequestForgery>();
```

<a name="accepting-requests-from-subdomains"></a>
<!-- ## Accepting requests from subdomains -->
## Accepting requests from subdomains

<!-- Some applications span several subdomains that post to each other. For example, a page on `dashboard.example.com` might post a form to `example.com`. The browser marks that request as coming from the same site rather than the same origin, so `PreventRequestForgery` checks it for a CSRF token. To let requests from your other subdomains through without a token, replace the middleware in `src/app.rs` with one that calls `allow_same_site`: -->
일부 애플리케이션은 서로 POST 요청을 보내는 여러 서브도메인에 걸쳐 있습니다. 예를 들어 `dashboard.example.com`의 페이지가 `example.com`으로 폼을 전송할 수 있습니다. 브라우저는 이를 같은 출처가 아닌 같은 사이트의 요청으로 표시하므로 `PreventRequestForgery`가 CSRF 토큰을 검사합니다. 다른 서브도메인의 요청을 토큰 없이 통과시키려면 `src/app.rs`의 미들웨어를 `allow_same_site`를 호출하는 것으로 교체하세요.

```rust
use laravel::http::middleware::PreventRequestForgery;

.with_middleware(|middleware, _| {
    middleware.replace(PreventRequestForgery::new().allow_same_site());
})
```
