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
クロスサイトリクエストフォージェリ（CSRF）は、別のWebサイトがログイン済みユーザーのブラウザからアプリケーションへリクエストを送信させる攻撃です。たとえば、ユーザーのメールアドレスを変更する `POST` リクエストを受け付ける `/user/email` ルートがあるとします。保護がなければ、悪意のあるサイトは攻撃者自身のメールアドレスをそのルートへ送るフォームを埋め込み、ページの読み込み直後に送信できます。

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

<!-- The `PreventRequestForgery` middleware in the `web` group checks each request in two steps: -->
`web` グループの `PreventRequestForgery` ミドルウェアは、各リクエストを2段階でチェックします。

<!--
1. If the browser's `Sec-Fetch-Site` header says the request comes from your application's own origin, the middleware lets it through. Modern browsers send this header over HTTPS, so this step covers nearly every request from your own pages.
2. Otherwise, the request must carry the CSRF token stored in the user's [session](session.md). If the token is missing or doesn't match, the middleware rejects the request with a `403` response carrying an `X-CSRF-Error: token-mismatch` header.
-->
1. ブラウザの `Sec-Fetch-Site` ヘッダが、リクエストの送信元はアプリケーション自身のオリジンであることを示している場合、ミドルウェアはリクエストを通過させます。最新のブラウザは HTTPS 経由でこのヘッダを送信するため、このステップで自サイトのページからのほぼすべてのリクエストをカバーできます。
2. それ以外の場合、リクエストにはユーザーの[session](session.md)に保存されている CSRF トークンを含める必要があります。トークンがない場合や一致しない場合、ミドルウェアは `X-CSRF-Error: token-mismatch` ヘッダを含む `403` レスポンスを返してリクエストを拒否します。

<!-- Another site can't read your user's token, so it can't forge a request that carries it. Laravel also changes the token each time the user logs in or out. -->
他のサイトはユーザーのトークンを読み取れないため、そのトークンを含むリクエストを偽造できません。また、Laravel はユーザーがログインまたはログアウトするたびにトークンを変更します。

<!-- If your application uses [Inertia](inertia.md), you may send users back to their form with a message instead of showing them the `403` page. To learn more, check out the Inertia guide's section on [expired pages](inertia.md#expired-pages). -->
アプリケーションで [Inertia](inertia.md) を使用している場合は、`403` ページを表示する代わりに、メッセージを添えてユーザーをフォームに戻すことができます。詳しくは、Inertia ガイドの[expired pages](inertia.md#expired-pages)のセクションを参照してください。

<a name="sending-the-token"></a>
<!-- ## Sending the token -->
## Sending the token

<!-- Most requests from your own pages pass the `Sec-Fetch-Site` check, so `PreventRequestForgery` never needs to look at their CSRF token. However, older browsers don't send the `Sec-Fetch-Site` header, and no browser sends it over plain HTTP, so those requests must carry the token instead. To make sure every request works, send the CSRF token from all of your forms and JavaScript requests. -->
自分のページからのリクエストのほとんどは `Sec-Fetch-Site` の検査を通過するため、`PreventRequestForgery` がCSRFトークンを確認する必要はありません。ただし、古いブラウザは `Sec-Fetch-Site` ヘッダーを送信せず、通常のHTTPではどのブラウザも送信しないため、これらのリクエストにはトークンが必要です。すべてのリクエストが動作するよう、すべてのフォームとJavaScriptリクエストからCSRFトークンを送信してください。

<a name="forms"></a>
<!-- ### Forms -->
### Forms

<!-- An HTML form sends the token in a hidden `_token` field. You don't need to write the field yourself. In a [view](templates.md#forms-and-csrf), call `csrf_field()` inside the form, and Laravel renders the hidden field with the current token: -->
HTMLフォームは非表示の `_token` フィールドでトークンを送信します。このフィールドを自分で記述する必要はありません。[view](templates.md#forms-and-csrf) のフォーム内で `csrf_field()` を呼び出すと、Laravelが現在のトークンを含む非表示フィールドを描画します。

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
`web`グループの`PreventRequestForgery`ミドルウェアは、CSRFトークンを`XSRF-TOKEN` Cookieに格納します。Axiosと[Inertia](inertia.md)はそのCookieを読み取り、その値を`X-XSRF-TOKEN`ヘッダで自動的に送り返します。

<!-- Some clients, such as the browser's built-in `fetch`, don't read the cookie. For those, send the token in an `X-CSRF-TOKEN` header instead. First, render the token in a `<meta>` tag in your layout view with `csrf_token()`: -->
ブラウザ組み込みの `fetch` など、一部のクライアントはCookieを読み取りません。その場合は `X-CSRF-TOKEN` ヘッダーでトークンを送信します。まず、レイアウトビューで `csrf_token()` を使用し、トークンを `<meta>` タグに描画します。

```html
<meta name="csrf-token" content="{{ csrf_token() }}">
```

<!-- Then read the tag each time you send a request, rather than once when the page loads, because the token changes when the user logs in: -->
ログイン時にトークンが変更されるため、ページの読み込み時に一度だけ読み取るのではなく、リクエストを送信するたびにそのタグを読み取ってください。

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
一部のURIをCSRF保護から除外する必要が生じる場合もあります。たとえば、Stripeで決済を処理してWebhookを使用する場合、Stripeのサーバーはアプリケーションへ直接POSTリクエストを送信し、ユーザーのCSRFトークンを知ることはできません。該当する場合は、プロバイダが送信する署名でこれらのリクエストを検証してください。

<!-- A webhook rarely needs the session, so the best place for it is usually `src/routes/api.rs`. Laravel skips CSRF checks on stateless API requests, even when you [enable sessions for your frontend](api-authentication.md#single-page-apps). If you'd like to keep a webhook in `src/routes/web.rs`, you may exclude it from `PreventRequestForgery` instead. -->
Webhook がセッションを必要とすることはほとんどないため、通常は `src/routes/api.rs` に配置するのが最適です。Laravel は、フロントエンドでセッションを有効にした（[enable sessions for your frontend](api-authentication.md#single-page-apps)）場合でも、ステートレスな API リクエストの CSRF チェックをスキップします。Webhook を `src/routes/web.rs` に置いたままにしたい場合は、代わりに `PreventRequestForgery` の対象から除外できます。

<!-- To exclude several URIs at once, such as every webhook route, replace the `PreventRequestForgery` middleware in `src/app.rs` with one that lists the URIs to skip. A `*` matches any part of a URI, so `stripe/*` excludes `/stripe/webhook`, `/stripe/refunds`, and every other URI under `/stripe`: -->
すべてのWebhookルートなど、複数のURIを一度に除外するには、`src/app.rs` の `PreventRequestForgery` ミドルウェアを、除外するURIを列挙したものに置き換えます。`*` はURIの任意の部分に一致するため、`stripe/*` は `/stripe/webhook`、`/stripe/refunds`、その他の `/stripe` 配下のすべてのURIを除外します。

```rust
use laravel::http::middleware::PreventRequestForgery;

.with_middleware(|middleware, _| {
    middleware.replace(
        PreventRequestForgery::new().except(["stripe/*", "webhooks/*"]),
    );
})
```

<!-- To exclude a single route, you may instead call `without_middleware` on the route's definition in your route file. This keeps the exclusion next to the route it applies to: -->
単一のルートを除外する場合は、ルートファイルのルート定義で `without_middleware` を呼び出すこともできます。これにより、除外設定を対象のルートのそばに配置できます。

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
アプリケーションが複数のサブドメインにまたがり、互いにPOSTリクエストを送信する場合があります。たとえば、`dashboard.example.com` のページから `example.com` へフォームを送信する場合です。ブラウザはこれを同一オリジンではなく同一サイトからのリクエストとするため、`PreventRequestForgery` はCSRFトークンを検査します。別のサブドメインからのリクエストをトークンなしで許可するには、`src/app.rs` のミドルウェアを `allow_same_site` を呼び出すものに置き換えてください。

```rust
use laravel::http::middleware::PreventRequestForgery;

.with_middleware(|middleware, _| {
    middleware.replace(PreventRequestForgery::new().allow_same_site());
})
```
