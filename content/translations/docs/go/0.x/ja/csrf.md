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

<!-- Cross-site request forgery (CSRF) is an attack in which another website makes a signed-in user's browser send a request to your application. For example, imagine your application has a `/user/email` route that accepts a `POST` request to change the user's email address. Without protection, a malicious site could include a form that posts the attacker's own email address to that route, and submit it as soon as the page loads: -->
クロスサイトリクエストフォージェリ（CSRF）は、別サイトがログイン中のユーザーのブラウザーからアプリケーションへリクエストを送らせる攻撃です。メール変更の `POST` を受け付ける `/user/email` があるとします。保護されていなければ、攻撃者のメールアドレスをそのルートへ送るフォームを悪意あるサイトに置き、読み込み直後に送信できます。

```html
<form action="https://your-application.com/user/email" method="POST">
	<input type="email" name="email" value="malicious-email@example.com">
</form>

<script>
	document.forms[0].submit();
</script>
```

<!-- The user's browser sends their session cookie along with the request. So if the attacker lures one of your users to that page, your application changes the user's email address to the attacker's. -->
ユーザーのブラウザはリクエストとともにセッションCookieを送信します。そのため、攻撃者がユーザーをそのページへ誘導すると、アプリケーションはユーザーのメールアドレスを攻撃者のものに変更してしまいます。

<!-- Laravel protects your application from these requests by default. The `web` [middleware group](middleware.md#middleware-groups) includes a middleware that checks every request except `GET`, `HEAD`, and `OPTIONS` requests. Since those three methods are never checked, make sure your routes that respond to them don't change any data. -->
Laravelはデフォルトでこのようなリクエストからアプリケーションを保護します。`web` [middleware group](middleware.md#middleware-groups)には、`GET`、`HEAD`、`OPTIONS` 以外のすべてのリクエストを検査するミドルウェアが含まれます。この3つのメソッドは検査されないため、それらに応答するルートではデータを変更しないようにしてください。

<a name="how-laravel-protects-your-application"></a>
<!-- ## How Laravel protects your application -->
## How Laravel protects your application

<!-- The `ValidateCSRFToken` middleware in the `web` group checks each request in two steps: -->
`web`グループの`ValidateCSRFToken`ミドルウェアは、各リクエストを2段階でチェックします。

<!--
1. If the browser's `Sec-Fetch-Site` header says the request comes from your application's own origin, the middleware lets the request through. Modern browsers send this header over HTTPS, so this step covers nearly every request from your own pages.
2. Otherwise, the request must carry the CSRF token stored in the user's [session](session.md). If the token is missing or doesn't match, the middleware rejects the request with a `403` response carrying an `X-CSRF-Error: token-mismatch` header.
-->
1. ブラウザの`Sec-Fetch-Site`ヘッダが、リクエストの送信元がアプリケーション自身のオリジンであることを示している場合、ミドルウェアはリクエストを通過させます。最新のブラウザはHTTPS経由でこのヘッダを送信するため、このステップで自分のページからのほぼすべてのリクエストを処理できます。
2. それ以外の場合、リクエストにはユーザーの[session](session.md)に保存されたCSRFトークンが含まれている必要があります。トークンがないか一致しない場合、ミドルウェアは`X-CSRF-Error: token-mismatch`ヘッダを含む`403`レスポンスを返してリクエストを拒否します。

<!-- Another site can't read your user's token, so it can't forge a request that carries it. Laravel also changes the token each time the user signs in or out. -->
別のサイトはユーザーのトークンを読み取れないため、そのトークンを含むリクエストを偽造できません。Laravelは、ユーザーがサインインまたはサインアウトするたびにトークンを変更します。

<!-- If your application uses [Inertia](inertia.md), you may send users back to their form with a message instead of showing them the `403` page. To learn more, check out the Inertia guide's section on [expired pages](inertia.md#expired-pages). -->
アプリケーションで[Inertia](inertia.md)を使用している場合は、`403`ページを表示する代わりに、メッセージとともにユーザーをフォームに戻すことができます。詳しくは、Inertiaガイドの[expired pages](inertia.md#expired-pages)に関するセクションを参照してください。

<a name="sending-the-token"></a>
<!-- ## Sending the token -->
## Sending the token

<!-- Most requests from your own pages pass the `Sec-Fetch-Site` check, so `ValidateCSRFToken` never needs to look at their CSRF token. However, older browsers don't send the `Sec-Fetch-Site` header, and no browser sends it over plain HTTP, so those requests must carry the token instead. To make sure every request works, send the CSRF token from all of your forms and JavaScript requests. -->
自サイトからの大半は `Sec-Fetch-Site` 検査を通るため、`ValidateCSRFToken` はトークンを確認する必要がありません。ただし古いブラウザーは `Sec-Fetch-Site` を送らず、通常の HTTP ではどのブラウザーも送りません。その場合はトークンが必要です。全リクエストを機能させるため、すべてのフォームと JavaScript リクエストで送信してください。

<a name="forms"></a>
<!-- ### Forms -->
### Forms

<!-- An HTML form sends the token in a hidden `_token` field. You don't need to write the field yourself. In a [view](templates.md#forms-and-csrf), call `csrfField` inside the form, and Laravel renders the hidden field with the current token: -->
HTML フォームは hidden の `_token` で送ります。フィールドを手書きする必要はなく、[view](templates.md#forms-and-csrf) のフォーム内で `csrfField` を呼ぶと現在のトークンを持つ hidden フィールドを生成します。

```html
<form method="POST" action="/profile">
    {{csrfField}}

    <!-- Renders <input type="hidden" name="_token" value="..."> -->
</form>
```

<a name="javascript-and-inertia"></a>
<!-- ### JavaScript and Inertia -->
### JavaScript and Inertia

<!-- The `ValidateCSRFToken` middleware in the `web` group puts the CSRF token in an `XSRF-TOKEN` cookie. Axios and [Inertia](inertia.md) read that cookie and automatically send its value back in an `X-XSRF-TOKEN` header. -->
`web`グループの`ValidateCSRFToken`ミドルウェアは、CSRFトークンを`XSRF-TOKEN` Cookieに格納します。Axiosと[Inertia](inertia.md)はそのCookieを読み取り、その値を`X-XSRF-TOKEN`ヘッダに入れて自動的に送り返します。

<!-- Some clients, such as the browser's built-in `fetch`, don't read the cookie. For those, send the token in an `X-CSRF-TOKEN` header instead. First, render the token in a `<meta>` tag in your layout view with `csrfToken`: -->
ブラウザー標準の `fetch` などは Cookie を読みません。その場合は `X-CSRF-TOKEN` ヘッダーで送ります。まずレイアウトで `csrfToken` を使い `<meta>` にトークンを出力します。

```html
<meta name="csrf-token" content="{{csrfToken}}">
```

<!-- Then read the tag each time you send a request, rather than once when the page loads, because the token changes when the user signs in: -->
ログイン時に変わるため、ページ読み込み時の一度だけでなく、送信のたびにタグを読み取ります。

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
一部のURIをCSRF保護から除外する必要が生じる場合もあります。たとえば、Stripeで決済を処理してWebhookを使用する場合、Stripeのサーバーはアプリケーションへ直接POSTリクエストを送信し、ユーザーのCSRFトークンを知ることはできません。該当する場合は、プロバイダーが送信する署名でこれらのリクエストを検証してください。

<!-- A webhook rarely needs the session, so the best place for it is usually `routes/api.go`. Laravel skips CSRF checks on stateless API requests, even when you [enable sessions for your frontend](api-authentication.md#single-page-apps). If you'd like to keep a webhook in `routes/web.go`, you may exclude it from `ValidateCSRFToken` instead. -->
Webhook がセッションを必要とすることはほとんどないため、通常は `routes/api.go` に配置するのが最適です。Laravel は、フロントエンドでセッションを有効にした場合（[enable sessions for your frontend](api-authentication.md#single-page-apps)）でも、ステートレスな API リクエストの CSRF チェックをスキップします。Webhook を `routes/web.go` に残したい場合は、代わりに `ValidateCSRFToken` から除外できます。

<!-- To exclude several URIs at once, such as every webhook route, replace the `ValidateCSRFToken` middleware in `bootstrap/app.go` with one that lists the URIs to skip. A `*` matches any part of a URI, so `stripe/*` excludes `/stripe/webhook`, `/stripe/refunds`, and every other URI under `/stripe`: -->
複数の URI を除外するには、`bootstrap/app.go` の `ValidateCSRFToken` を除外リスト付きに置き換えます。`*` は URI の任意部分に一致するため、`stripe/*` は `/stripe/webhook`、`/stripe/refunds` と `/stripe` 以下の全 URI を除外します。

```go
import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.ValidateCSRFToken{Except: []string{"stripe/*", "webhooks/*"}})
},
```

<!-- To exclude a single route, you may instead chain `Without` onto the route's definition in your route file. This keeps the exclusion next to the route it applies to: -->
一つのルートなら、ルートファイルの定義へ `Without` をつなぐこともできます。これにより除外指定を対象ルートの隣に置けます。

```go
import "go.laravel.com/middleware"

route.Post("/stripe/webhook", webhooks.Stripe).Without(middleware.ValidateCSRFToken{})
```

<a name="accepting-requests-from-subdomains"></a>
<!-- ## Accepting requests from subdomains -->
## Accepting requests from subdomains

<!-- Some applications span several subdomains that post to each other. For example, a page on `dashboard.example.com` might post a form to `example.com`. The browser marks that request as coming from the same site rather than the same origin, so `ValidateCSRFToken` checks it for a CSRF token. To let requests from your other subdomains through without a token, replace the middleware in `bootstrap/app.go` with one that sets `AllowSameSite`: -->
アプリケーションによっては、相互にPOSTリクエストを送信する複数のサブドメインにまたがるものがあります。たとえば、`dashboard.example.com`上のページから`example.com`にフォームをPOSTする場合があります。ブラウザは、そのリクエストを同一オリジンではなく同一サイトからのものとして扱うため、`ValidateCSRFToken`はそのリクエストのCSRFトークンを検証します。他のサブドメインからのリクエストをトークンなしで通過させるには、`bootstrap/app.go`内のミドルウェアを、`AllowSameSite`を設定したものに置き換えます。

```go
import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.ValidateCSRFToken{AllowSameSite: true})
},
```
