<!-- # CSRF protection -->
# CSRF protection

<!--
- [Introduction](#introduction)
- [How Laravel protects your application](#how-laravel-protects-your-application)
- [Sending the token](#sending-the-token)
    - [Forms](#forms)
    - [JavaScript](#javascript)
- [Excluding URIs from protection](#excluding-uris-from-protection)
- [Accepting requests from subdomains](#accepting-requests-from-subdomains)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [How Laravel protects your application](#how-laravel-protects-your-application)
- [Sending the token](#sending-the-token)
    - [Forms](#forms)
    - [JavaScript](#javascript)
- [Excluding URIs from protection](#excluding-uris-from-protection)
- [Accepting requests from subdomains](#accepting-requests-from-subdomains)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Cross-site request forgery (CSRF) is an attack in which another website makes a signed-in user's browser send a request to your application. For example, imagine your application has a `/user/email` route that accepts a `POST` request to change the user's email address. Without protection, a malicious site could include a form that posts the attacker's own email address to that route, and submit it as soon as the page loads: -->
사이트 간 요청 위조(CSRF)는 다른 웹사이트가 로그인한 사용자의 브라우저로 하여금 애플리케이션에 요청을 보내도록 하는 공격입니다. 예를 들어, 애플리케이션에 사용자의 이메일 주소를 변경하기 위해 `POST` 요청을 받는 `/user/email` 라우트가 있다고 가정해 보겠습니다. 보호 조치가 없다면 악성 사이트는 공격자 자신의 이메일 주소를 해당 라우트로 전송하는 폼을 포함하고, 페이지가 로드되자마자 폼을 제출할 수 있습니다:

```html
<form action="https://your-application.com/user/email" method="POST">
	<input type="email" name="email" value="malicious-email@example.com">
</form>

<script>
	document.forms[0].submit();
</script>
```

<!-- The user's browser sends their session cookie along with the request. So if the attacker lures one of your users to that page, your application changes the user's email address to the attacker's. -->
사용자의 브라우저는 요청과 함께 세션 쿠키를 전송합니다. 따라서 공격자가 사용자를 해당 페이지로 유인하면 애플리케이션은 사용자의 이메일 주소를 공격자의 이메일 주소로 변경합니다.

<!-- Laravel protects your application from these requests by default. The `web` [middleware group](middleware.md#middleware-groups) includes a middleware that checks every request except `GET`, `HEAD`, and `OPTIONS` requests. Since those three methods are never checked, make sure your routes that answer them don't change any data. Routes in `routes/api.go` aren't checked, because they don't use the session cookie. -->
Laravel은 기본적으로 이러한 요청으로부터 애플리케이션을 보호합니다. `web` [middleware group](middleware.md#middleware-groups)에는 `GET`, `HEAD`, `OPTIONS` 요청을 제외한 모든 요청을 검사하는 미들웨어가 포함되어 있습니다. 이 세 메서드는 전혀 검사하지 않으므로, 해당 메서드에 응답하는 라우트가 어떤 데이터도 변경하지 않도록 해야 합니다. `routes/api.go`의 라우트는 세션 쿠키를 사용하지 않으므로 검사하지 않습니다.

<a name="how-laravel-protects-your-application"></a>
<!-- ## How Laravel protects your application -->
## How Laravel protects your application

<!-- The `middleware.ValidateCSRFToken` middleware in the `web` group checks each request in two steps: -->
`web` 그룹의 `middleware.ValidateCSRFToken` 미들웨어는 각 요청을 두 단계로 검사합니다:

<!--
1. If the browser's `Sec-Fetch-Site` header says the request comes from your application's own origin, the middleware lets the request through. Modern browsers send this header over HTTPS, so this step covers nearly every request from your own pages.
2. Otherwise, the request must carry the CSRF token stored in the user's [session](session.md). If the token is missing or doesn't match, the middleware rejects the request with a `419` response.
-->
1. 브라우저의 `Sec-Fetch-Site` 헤더가 요청이 애플리케이션 자체의 출처에서 왔음을 나타내면 미들웨어는 요청을 통과시킵니다. 최신 브라우저는 HTTPS를 통해 이 헤더를 전송하므로, 이 단계는 애플리케이션 자체 페이지에서 발생하는 거의 모든 요청에 적용됩니다.
2. 그렇지 않으면 요청에 사용자의 [session](session.md)에 저장된 CSRF 토큰이 포함되어야 합니다. 토큰이 없거나 일치하지 않으면 미들웨어는 `419` 응답으로 요청을 거부합니다.

<!-- Another site can't read your user's token, so it can't forge a request that carries it. The token also changes each time you [regenerate the session](session.md#regenerating-the-session-id), which Laravel does when a user signs in or out. -->
다른 사이트는 사용자의 토큰을 읽을 수 없으므로 해당 토큰이 포함된 요청을 위조할 수 없습니다. 또한 [regenerate the session](session.md#regenerating-the-session-id)할 때마다 토큰이 변경되며, Laravel은 사용자가 로그인하거나 로그아웃할 때 이 작업을 수행합니다.

<!-- If your application uses [Inertia](inertia.md), you may send users back to their form with a message instead of showing them the `419` page. To learn more, check out the Inertia guide's section on [expired pages](inertia.md#expired-pages). -->
애플리케이션에서 [Inertia](inertia.md)를 사용한다면 사용자에게 `419` 페이지를 표시하는 대신 메시지와 함께 폼으로 돌려보낼 수 있습니다. 자세한 내용은 Inertia 가이드의 [expired pages](inertia.md#expired-pages) 섹션을 확인하세요.

<a name="sending-the-token"></a>
<!-- ## Sending the token -->
## Sending the token

<!-- Most requests from your own pages pass the `Sec-Fetch-Site` check, so `ValidateCSRFToken` never needs to look at their CSRF token. However, older browsers don't send the `Sec-Fetch-Site` header, and no browser sends it over plain HTTP, so those requests must carry the token instead. To make sure every request works, send the CSRF token from all of your forms and JavaScript requests. -->
자체 페이지에서 보내는 대부분의 요청은 `Sec-Fetch-Site` 검사를 통과하므로 `ValidateCSRFToken`는 해당 요청의 CSRF 토큰을 확인할 필요가 없습니다. 하지만 오래된 브라우저는 `Sec-Fetch-Site` 헤더를 보내지 않으며, 어떤 브라우저도 일반 HTTP에서는 이 헤더를 보내지 않으므로 이러한 요청에는 대신 토큰을 포함해야 합니다. 모든 요청이 정상적으로 작동하도록 모든 폼과 JavaScript 요청에서 CSRF 토큰을 보내세요.

<a name="forms"></a>
<!-- ### Forms -->
### Forms

<!-- An HTML form sends the token in a hidden `_token` field. You don't need to write the field yourself. In a [view](views.md), call `csrfField` inside the form, and Laravel renders the hidden field with the current token: -->
HTML 폼은 숨겨진 `_token` 필드로 토큰을 보냅니다. 이 필드를 직접 작성할 필요는 없습니다. [view](views.md)에서 폼 내부에 `csrfField`를 호출하면 Laravel이 현재 토큰을 담은 숨겨진 필드를 렌더링합니다:

```html
<form method="POST" action="/profile">
    {{csrfField}}

    <!-- Renders <input type="hidden" name="_token" value="..."> -->
</form>
```

<!-- If you render HTML some other way, `r.Session().Token()` returns the token, and you may put it in the `_token` field yourself. -->
다른 방식으로 HTML을 렌더링하는 경우, `r.Session().Token()`가 토큰을 반환하므로 직접 `_token` 필드에 넣을 수 있습니다.

<a name="javascript"></a>
<!-- ### JavaScript -->
### JavaScript

<!-- JavaScript requests usually need no extra work. On every response from a route in the `web` group, the `ValidateCSRFToken` middleware puts the CSRF token in an `XSRF-TOKEN` cookie. HTTP clients such as Axios, and the [Inertia](inertia.md) client, read that cookie and send its value back in an `X-XSRF-TOKEN` header. -->
JavaScript 요청에는 일반적으로 추가 작업이 필요하지 않습니다. `web` 그룹에 속한 라우트의 모든 응답에서 `ValidateCSRFToken` 미들웨어는 CSRF 토큰을 `XSRF-TOKEN` 쿠키에 넣습니다. Axios 같은 HTTP 클라이언트와 [Inertia](inertia.md) 클라이언트는 이 쿠키를 읽고 그 값을 `X-XSRF-TOKEN` 헤더에 담아 다시 보냅니다.

<!-- Some clients, such as the browser's built-in `fetch`, don't read the cookie. For those, send the token in an `X-CSRF-TOKEN` header instead. First, render the token in a `<meta>` tag in your layout view with `csrfToken`: -->
브라우저에 내장된 `fetch` 같은 일부 클라이언트는 쿠키를 읽지 않습니다. 이러한 클라이언트에서는 대신 `X-CSRF-TOKEN` 헤더에 토큰을 담아 보내세요. 먼저 레이아웃 뷰에서 `csrfToken`를 사용하여 `<meta>` 태그에 토큰을 렌더링하세요:

```html
<meta name="csrf-token" content="{{csrfToken}}">
```

<!-- Then read the tag each time you send a request, rather than once when the page loads, because the token changes when the user signs in: -->
그런 다음 페이지가 로드될 때 한 번만 태그를 읽는 대신 요청을 보낼 때마다 읽으세요. 사용자가 로그인하면 토큰이 변경되기 때문입니다:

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

<!-- A form that posts to a [standard handler](handlers.md#standard-handlers) must also send the token in a header. `ValidateCSRFToken` leaves that handler's body for the handler to read, so it never sees a `_token` field there. -->
[standard handler](handlers.md#standard-handlers)에 POST 요청을 보내는 폼도 토큰을 헤더에 담아 보내야 합니다. `ValidateCSRFToken`는 해당 핸들러가 본문을 읽도록 그대로 두므로 본문에 있는 `_token` 필드를 전혀 확인하지 않습니다.

<a name="excluding-uris-from-protection"></a>
<!-- ## Excluding URIs from protection -->
## Excluding URIs from protection

<!-- Sometimes you may need to exclude a few URIs from CSRF protection. For example, if you process payments with Stripe and use its webhooks, Stripe's servers post to your application directly, and Stripe has no way of knowing your user's CSRF token. When applicable, verify those requests with the signature the provider sends instead. -->
때로는 일부 URI를 CSRF 보호에서 제외해야 할 수도 있습니다. 예를 들어 Stripe로 결제를 처리하고 웹훅을 사용하는 경우, Stripe 서버는 애플리케이션에 직접 POST 요청을 보내며 Stripe는 사용자의 CSRF 토큰을 알 방법이 없습니다. 해당하는 경우에는 대신 제공업체가 보내는 서명으로 이러한 요청을 검증하세요.

<!-- A webhook rarely needs the session, so the best place for it is usually `routes/api.go`, which CSRF protection doesn't cover. If you'd like to keep a webhook in `routes/web.go`, you may exclude it from `ValidateCSRFToken` instead. -->
웹훅에는 세션이 필요한 경우가 드물기 때문에, 일반적으로 CSRF 보호가 적용되지 않는 `routes/api.go`에 두는 것이 가장 좋습니다. 웹훅을 `routes/web.go`에 유지하려면 대신 `ValidateCSRFToken`에서 제외할 수 있습니다.

<!-- To exclude several URIs at once, such as every webhook route, replace the `ValidateCSRFToken` middleware in `bootstrap/app.go` with one that lists the URIs to skip. A `*` matches any part of a URI, so `stripe/*` excludes `/stripe/webhook`, `/stripe/refunds`, and every other URI under `/stripe`: -->
모든 웹훅 라우트처럼 여러 URI를 한 번에 제외하려면 `bootstrap/app.go`의 `ValidateCSRFToken` 미들웨어를 건너뛸 URI 목록이 지정된 미들웨어로 교체하세요. `*`는 URI의 어떤 부분과도 일치하므로, `stripe/*`는 `/stripe/webhook`, `/stripe/refunds` 및 `/stripe` 아래의 다른 모든 URI를 제외합니다:

```go
import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.ValidateCSRFToken{Except: []string{"stripe/*", "webhooks/*"}})
},
```

<!-- To exclude a single route, you may instead chain `Without` onto the route's definition in your route file. This keeps the exclusion next to the route it applies to: -->
단일 라우트를 제외하려면 대신 라우트 파일의 라우트 정의에 `Without`를 체이닝할 수 있습니다. 이렇게 하면 제외 설정을 해당 설정이 적용되는 라우트 바로 옆에 둘 수 있습니다:

```go
import "github.com/laravel/go-framework/middleware"

route.Post("/stripe/webhook", webhooks.Stripe).Without(middleware.ValidateCSRFToken{})
```

<a name="accepting-requests-from-subdomains"></a>
<!-- ## Accepting requests from subdomains -->
## Accepting requests from subdomains

<!-- Some applications span several subdomains that post to each other. For example, a page on `dashboard.example.com` might post a form to `example.com`. The browser marks that request as coming from the same site rather than the same origin, so `ValidateCSRFToken` checks it for a CSRF token. To let requests from your other subdomains through without a token, replace the middleware in `bootstrap/app.go` with one that sets `AllowSameSite`: -->
일부 애플리케이션은 서로 POST 요청을 보내는 여러 하위 도메인에 걸쳐 있습니다. 예를 들어, `dashboard.example.com`의 페이지에서 `example.com`로 폼을 전송할 수 있습니다. 브라우저는 해당 요청을 동일 출처가 아닌 동일 사이트에서 온 것으로 표시하므로, `ValidateCSRFToken`는 이 요청의 CSRF 토큰을 확인합니다. 다른 하위 도메인에서 온 요청을 토큰 없이 통과시키려면 `bootstrap/app.go`의 미들웨어를 `AllowSameSite`를 설정하는 미들웨어로 교체하세요:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.ValidateCSRFToken{AllowSameSite: true})
},
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Your tests don't need CSRF tokens. Laravel's [test client](testing.md) marks each request as coming from your application's own origin, as a browser does for requests from your own pages, so every request passes the `Sec-Fetch-Site` check. -->
테스트에는 CSRF 토큰이 필요하지 않습니다. Laravel의 [test client](testing.md)는 브라우저가 애플리케이션 자체 페이지에서 보낸 요청에 대해 하는 것처럼 각 요청을 애플리케이션 자체 출처에서 온 것으로 표시하므로, 모든 요청이 `Sec-Fetch-Site` 검사를 통과합니다.
