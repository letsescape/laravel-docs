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
クロスサイトリクエストフォージェリ（CSRF）は、別のWebサイトが、サインイン済みのユーザーのブラウザにアプリケーションへのリクエストを送信させる攻撃です。たとえば、アプリケーションに、ユーザーのメールアドレスを変更するための`POST`リクエストを受け付ける`/user/email`ルートがあるとします。保護がなければ、悪意のあるサイトに、攻撃者自身のメールアドレスをそのルートに送信するフォームを設置し、ページが読み込まれるとすぐに送信することが可能です。

```html
<form action="https://your-application.com/user/email" method="POST">
	<input type="email" name="email" value="malicious-email@example.com">
</form>

<script>
	document.forms[0].submit();
</script>
```

<!-- The user's browser sends their session cookie along with the request. So if the attacker lures one of your users to that page, your application changes the user's email address to the attacker's. -->
ユーザーのブラウザは、リクエストとともにセッションCookieを送信します。そのため、攻撃者がユーザーの一人をそのページに誘導すると、アプリケーションはそのユーザーのメールアドレスを攻撃者のものに変更してしまいます。

<!-- Laravel protects your application from these requests by default. The `web` [middleware group](middleware.md#middleware-groups) includes a middleware that checks every request except `GET`, `HEAD`, and `OPTIONS` requests. Since those three methods are never checked, make sure your routes that answer them don't change any data. Routes in `routes/api.go` aren't checked, because they don't use the session cookie. -->
Laravelは、デフォルトでこれらのリクエストからアプリケーションを保護します。`web`[middleware group](middleware.md#middleware-groups)には、`GET`、`HEAD`、`OPTIONS`リクエストを除くすべてのリクエストをチェックするミドルウェアが含まれています。これら3つのメソッドは一切チェックされないため、それらに応答するルートがデータを変更しないようにしてください。`routes/api.go`内のルートは、セッションCookieを使用しないため、チェックされません。

<a name="how-laravel-protects-your-application"></a>
<!-- ## How Laravel protects your application -->
## How Laravel protects your application

<!-- The `middleware.ValidateCSRFToken` middleware in the `web` group checks each request in two steps: -->
`web`グループの`middleware.ValidateCSRFToken`ミドルウェアは、各リクエストを2つのステップでチェックします。

<!--
1. If the browser's `Sec-Fetch-Site` header says the request comes from your application's own origin, the middleware lets the request through. Modern browsers send this header over HTTPS, so this step covers nearly every request from your own pages.
2. Otherwise, the request must carry the CSRF token stored in the user's [session](session.md). If the token is missing or doesn't match, the middleware rejects the request with a `419` response.
-->
1. ブラウザの`Sec-Fetch-Site`ヘッダーが、リクエストがアプリケーション自身のオリジンから送信されたことを示している場合、ミドルウェアはリクエストを通過させます。最新のブラウザはHTTPS経由でこのヘッダーを送信するため、このステップで自身のページからのほぼすべてのリクエストを処理できます。
2. それ以外の場合、リクエストにはユーザーの[session](session.md)に保存されているCSRFトークンが含まれている必要があります。トークンがないか、一致しない場合、ミドルウェアは`419`レスポンスでリクエストを拒否します。

<!-- Another site can't read your user's token, so it can't forge a request that carries it. The token also changes each time you [regenerate the session](session.md#regenerating-the-session-id), which Laravel does when a user signs in or out. -->
別のサイトはユーザーのトークンを読み取れないため、そのトークンを含むリクエストを偽造することはできません。また、トークンは[regenerate the session](session.md#regenerating-the-session-id)たびに変更されます。Laravelは、ユーザーがサインインまたはサインアウトするときにこれを行います。

<!-- If your application uses [Inertia](inertia.md), you may send users back to their form with a message instead of showing them the `419` page. To learn more, check out the Inertia guide's section on [expired pages](inertia.md#expired-pages). -->
アプリケーションで[Inertia](inertia.md)を使用している場合は、`419`ページを表示する代わりに、メッセージとともにユーザーをフォームに戻すことができます。詳しくは、Inertiaガイドの[expired pages](inertia.md#expired-pages)に関するセクションを参照してください。

<a name="sending-the-token"></a>
<!-- ## Sending the token -->
## Sending the token

<!-- Most requests from your own pages pass the `Sec-Fetch-Site` check, so `ValidateCSRFToken` never needs to look at their CSRF token. However, older browsers don't send the `Sec-Fetch-Site` header, and no browser sends it over plain HTTP, so those requests must carry the token instead. To make sure every request works, send the CSRF token from all of your forms and JavaScript requests. -->
自分のページからのリクエストのほとんどは `Sec-Fetch-Site` チェックに合格するため、`ValidateCSRFToken` がそれらの CSRF トークンを確認する必要はありません。ただし、古いブラウザーは `Sec-Fetch-Site` ヘッダーを送信せず、どのブラウザーも通常の HTTP ではこのヘッダーを送信しないため、それらのリクエストには代わりにトークンを含める必要があります。すべてのリクエストが機能するように、すべてのフォームと JavaScript リクエストから CSRF トークンを送信してください。

<a name="forms"></a>
<!-- ### Forms -->
### Forms

<!-- An HTML form sends the token in a hidden `_token` field. You don't need to write the field yourself. In a [view](views.md), call `csrfField` inside the form, and Laravel renders the hidden field with the current token: -->
HTML フォームは、非表示の `_token` フィールドでトークンを送信します。このフィールドを自分で記述する必要はありません。[view](views.md) でフォーム内から `csrfField` を呼び出すと、Laravel が現在のトークンを含む非表示フィールドをレンダリングします。

```html
<form method="POST" action="/profile">
    {{csrfField}}

    <!-- Renders <input type="hidden" name="_token" value="..."> -->
</form>
```

<!-- If you render HTML some other way, `r.Session().Token()` returns the token, and you may put it in the `_token` field yourself. -->
別の方法で HTML をレンダリングする場合は、`r.Session().Token()` がトークンを返すので、自分で `_token` フィールドに設定できます。

<a name="javascript"></a>
<!-- ### JavaScript -->
### JavaScript

<!-- JavaScript requests usually need no extra work. On every response from a route in the `web` group, the `ValidateCSRFToken` middleware puts the CSRF token in an `XSRF-TOKEN` cookie. HTTP clients such as Axios, and the [Inertia](inertia.md) client, read that cookie and send its value back in an `X-XSRF-TOKEN` header. -->
JavaScript リクエストでは、通常、追加の作業は必要ありません。`web` グループ内のルートからのすべてのレスポンスで、`ValidateCSRFToken` ミドルウェアが CSRF トークンを `XSRF-TOKEN` Cookie に設定します。Axios などの HTTP クライアントや [Inertia](inertia.md) クライアントは、その Cookie を読み取り、その値を `X-XSRF-TOKEN` ヘッダーで送り返します。

<!-- Some clients, such as the browser's built-in `fetch`, don't read the cookie. For those, send the token in an `X-CSRF-TOKEN` header instead. First, render the token in a `<meta>` tag in your layout view with `csrfToken`: -->
ブラウザー組み込みの `fetch` など、一部のクライアントは Cookie を読み取りません。そのようなクライアントでは、代わりに `X-CSRF-TOKEN` ヘッダーでトークンを送信してください。まず、`csrfToken` を使って、レイアウトビュー内の `<meta>` タグにトークンをレンダリングします。

```html
<meta name="csrf-token" content="{{csrfToken}}">
```

<!-- Then read the tag each time you send a request, rather than once when the page loads, because the token changes when the user signs in: -->
次に、ページの読み込み時に一度だけ読み取るのではなく、リクエストを送信するたびにタグを読み取ります。ユーザーがサインインするとトークンが変わるためです。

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
[standard handler](handlers.md#standard-handlers) に POST するフォームも、ヘッダーでトークンを送信する必要があります。`ValidateCSRFToken` は、そのハンドラーのリクエストボディをハンドラー自身が読み取れるように残すため、そこにある `_token` フィールドを確認することはありません。

<a name="excluding-uris-from-protection"></a>
<!-- ## Excluding URIs from protection -->
## Excluding URIs from protection

<!-- Sometimes you may need to exclude a few URIs from CSRF protection. For example, if you process payments with Stripe and use its webhooks, Stripe's servers post to your application directly, and Stripe has no way of knowing your user's CSRF token. When applicable, verify those requests with the signature the provider sends instead. -->
一部の URI を CSRF 保護から除外する必要がある場合があります。たとえば、Stripe で支払いを処理し、その Webhook を使用する場合、Stripe のサーバーはアプリケーションに直接 POST しますが、Stripe にはユーザーの CSRF トークンを知る手段がありません。適用できる場合は、代わりにプロバイダーが送信する署名を使って、それらのリクエストを検証してください。

<!-- A webhook rarely needs the session, so the best place for it is usually `routes/api.go`, which CSRF protection doesn't cover. If you'd like to keep a webhook in `routes/web.go`, you may exclude it from `ValidateCSRFToken` instead. -->
Webhookがセッションを必要とすることはほとんどないため、通常はCSRF保護の対象外である`routes/api.go`に配置するのが最適です。Webhookを`routes/web.go`に残したい場合は、代わりに`ValidateCSRFToken`の対象から除外できます。

<!-- To exclude several URIs at once, such as every webhook route, replace the `ValidateCSRFToken` middleware in `bootstrap/app.go` with one that lists the URIs to skip. A `*` matches any part of a URI, so `stripe/*` excludes `/stripe/webhook`, `/stripe/refunds`, and every other URI under `/stripe`: -->
すべてのWebhookルートなど、複数のURIを一度に除外するには、`bootstrap/app.go`内の`ValidateCSRFToken`ミドルウェアを、スキップするURIを列挙したものに置き換えます。`*`はURIの任意の部分に一致するため、`stripe/*`は`/stripe/webhook`、`/stripe/refunds`、および`/stripe`配下のその他すべてのURIを除外します。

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
単一のルートを除外するには、代わりにルートファイル内のルート定義に`Without`をチェーンできます。これにより、除外設定を適用対象のルートのすぐそばに記述できます。

```go
import "github.com/laravel/go-framework/middleware"

route.Post("/stripe/webhook", webhooks.Stripe).Without(middleware.ValidateCSRFToken{})
```

<a name="accepting-requests-from-subdomains"></a>
<!-- ## Accepting requests from subdomains -->
## Accepting requests from subdomains

<!-- Some applications span several subdomains that post to each other. For example, a page on `dashboard.example.com` might post a form to `example.com`. The browser marks that request as coming from the same site rather than the same origin, so `ValidateCSRFToken` checks it for a CSRF token. To let requests from your other subdomains through without a token, replace the middleware in `bootstrap/app.go` with one that sets `AllowSameSite`: -->
アプリケーションによっては、相互にPOSTリクエストを送信する複数のサブドメインにまたがるものがあります。たとえば、`dashboard.example.com`上のページから`example.com`にフォームをPOSTする場合があります。ブラウザは、そのリクエストを同一オリジンではなく同一サイトからのものとして扱うため、`ValidateCSRFToken`はそのリクエストのCSRFトークンを検証します。他のサブドメインからのリクエストをトークンなしで通過させるには、`bootstrap/app.go`内のミドルウェアを、`AllowSameSite`を設定したものに置き換えます。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.ValidateCSRFToken{AllowSameSite: true})
},
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Your tests don't need CSRF tokens. Laravel's [test client](testing.md) marks each request as coming from your application's own origin, as a browser does for requests from your own pages, so every request passes the `Sec-Fetch-Site` check. -->
テストにCSRFトークンは必要ありません。Laravelの[test client](testing.md)は、ブラウザがアプリケーション自身のページからのリクエストに対して行うように、各リクエストをアプリケーション自身のオリジンからのものとして扱うため、すべてのリクエストが`Sec-Fetch-Site`のチェックを通過します。
