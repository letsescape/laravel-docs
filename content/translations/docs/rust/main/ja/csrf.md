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
クロスサイトリクエストフォージェリ（CSRF）は、別のウェブサイトがログイン済みユーザーのブラウザに、アプリケーションへのリクエストを送信させる攻撃です。アプリケーションに、ユーザーのメールアドレスを変更するための `POST` リクエストを受け付ける `/user/email` ルートがあるとします。保護されていなければ、悪意のあるサイトは、攻撃者自身のメールアドレスをそのルートに送信するフォームを設置し、ページが読み込まれた直後に送信できます。

```html
<form action="https://your-application.com/user/email" method="POST">
    <input type="email" name="email" value="malicious-email@example.com">
</form>

<script>
    document.forms[0].submit();
</script>
```

<!-- The user's browser sends their session cookie with the request, so if the attacker lures one of your users to that page, your application changes the user's email address. -->
ユーザーのブラウザはリクエストとともにセッションクッキーを送信するため、攻撃者がユーザーの一人をそのページに誘導すると、アプリケーションはそのユーザーのメールアドレスを変更してしまいます。

<!-- Laravel protects your application from these requests by default. The `web` [middleware group](middleware.md#middleware-groups) checks every request except `GET`, `HEAD`, and `OPTIONS` requests, so don't change data in a route that responds to those methods. Routes in your `api` route file aren't checked, because they don't use the session cookie. -->
Laravelは、デフォルトでこれらのリクエストからアプリケーションを保護します。`web` [middleware group](middleware.md#middleware-groups) は、`GET`、`HEAD`、`OPTIONS` リクエストを除くすべてのリクエストをチェックするため、これらのメソッドに応答するルートではデータを変更しないでください。`api` ルートファイル内のルートは、セッションクッキーを使用しないため、チェックされません。

<a name="how-laravel-protects-your-application"></a>
<!-- ## How Laravel protects your application -->
## How Laravel protects your application

<!-- The `PreventRequestForgery` middleware in the `web` group checks each request in two steps: -->
`web` グループ内の `PreventRequestForgery` ミドルウェアは、各リクエストを2つの手順でチェックします。

<!--
1. If the browser's `Sec-Fetch-Site` header says the request comes from the same origin, the middleware lets it through. Modern browsers send this header over HTTPS, so it covers nearly every request from your own pages.
2. Otherwise, the request must carry the CSRF token from the user's [session](session.md). The middleware rejects a request without a valid token with a `419` response.
-->
1. ブラウザの `Sec-Fetch-Site` ヘッダーが、リクエストが同一オリジンから送信されたことを示している場合、ミドルウェアはそのリクエストを通過させます。最新のブラウザはHTTPS経由でこのヘッダーを送信するため、自分のページからのほぼすべてのリクエストが対象になります。
2. それ以外の場合、リクエストにはユーザーの [session](session.md) のCSRFトークンを含める必要があります。ミドルウェアは、有効なトークンがないリクエストを `419` レスポンスで拒否します。

<!-- Another site can't read your user's token, so it can't forge a request that carries it. The token changes each time the user logs in or out. -->
別のサイトはユーザーのトークンを読み取れないため、そのトークンを含むリクエストを偽造できません。トークンは、ユーザーがログインまたはログアウトするたびに変更されます。

<!-- In an Inertia application, you may send users back to the form with a message instead of showing the `419` page, as [Expired pages](inertia.md#expired-pages) describes. -->
Inertiaアプリケーションでは、[Expired pages](inertia.md#expired-pages) で説明されているように、`419` ページを表示する代わりに、メッセージを添えてユーザーをフォームに戻すことができます。

<a name="sending-the-token"></a>
<!-- ## Sending the token -->
## Sending the token

<!-- The token matters only for requests that fail the origin check, such as those from older browsers or over plain HTTP. Send it from every form and JavaScript request anyway, so those requests work too. -->
トークンが必要になるのは、古いブラウザーからのリクエストや通常の HTTP 経由のリクエストなど、オリジンチェックに失敗するリクエストだけです。そうしたリクエストも動作するように、すべてのフォームと JavaScript リクエストでトークンを送信してください。

<a name="forms"></a>
<!-- ### Forms -->
### Forms

<!-- An HTML form sends the token in a hidden `_token` field. In a [view](templates.md#forms-and-csrf), `csrf_field()` renders the field for you: -->
HTML フォームは、非表示の `_token` フィールドでトークンを送信します。[view](templates.md#forms-and-csrf) では、`csrf_field()` がこのフィールドを出力します:

```html
<form method="POST" action="/profile">
    {{ csrf_field() }}

    <!-- ... -->
</form>
```

<!-- To get the token alone, call `csrf_token()` in a view, or `laravel::session::csrf_token()` in Rust. Both read the session, so in Rust the function returns an error on routes outside the `web` group. -->
トークンだけを取得するには、ビューで `csrf_token()` を呼び出すか、Rust で `laravel::session::csrf_token()` を呼び出します。どちらもセッションを読み取るため、Rust では、`web` グループに属さないルートでこの関数を呼び出すとエラーが返されます。

<a name="javascript-and-inertia"></a>
<!-- ### JavaScript and Inertia -->
### JavaScript and Inertia

<!-- JavaScript requests usually need no extra work. The middleware puts the token in an `XSRF-TOKEN` cookie on every response from a `web` route. HTTP clients such as Axios and the [Inertia](inertia.md) client read that cookie and send its value back in an `X-XSRF-TOKEN` header on their own. -->
JavaScript リクエストでは、通常、追加の作業は必要ありません。ミドルウェアは、`web` ルートからのすべてのレスポンスで、`XSRF-TOKEN` Cookie にトークンを設定します。Axios や [Inertia](inertia.md) クライアントなどの HTTP クライアントは、この Cookie を読み取り、その値を `X-XSRF-TOKEN` ヘッダーで自動的に送り返します。

<!-- If your client doesn't read the cookie, you may send the token in an `X-CSRF-TOKEN` header instead. For example, your layout may render it in a `<meta>` tag: -->
クライアントが Cookie を読み取らない場合は、代わりに `X-CSRF-TOKEN` ヘッダーでトークンを送信できます。たとえば、レイアウトで `<meta>` タグにトークンを出力できます:

```html
<meta name="csrf-token" content="{{ csrf_token() }}">
```

<!-- Then read the tag each time you send a request, not once when the page loads, because logging in changes the token: -->
その後、ページの読み込み時に一度だけタグを読み取るのではなく、リクエストを送信するたびに読み取ってください。ログインするとトークンが変わるためです:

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
一部のルートは、ブラウザーからは送信されないリクエストを受け取ります。たとえば、Stripe で決済を処理する場合、Stripe の Webhook は Stripe のサーバーからアプリケーションに POST リクエストを送信しますが、Stripe はユーザーの CSRF トークンを知ることができません。代わりに、プロバイダーの署名を使ってこれらのリクエストを検証してください。

<!-- A webhook rarely needs the session, so the best place for it is usually your `api` route file, which CSRF protection doesn't cover. To keep a webhook among your `web` routes, exclude it from the middleware. You may list the URIs to exclude by replacing the middleware in `src/app.rs`, where `*` is a wildcard: -->
Webhook がセッションを必要とすることはほとんどないため、通常、最適な配置先は CSRF 保護の対象外である `api` ルートファイルです。Webhook を `web` ルート内に保持するには、ミドルウェアの対象から除外してください。`src/app.rs` でミドルウェアを置き換えることで、除外する URI を列挙できます。ここで、`*` はワイルドカードです:

```rust
use laravel::http::middleware::PreventRequestForgery;

.with_middleware(|middleware, _| {
    middleware.replace(PreventRequestForgery::new().except(["stripe/*", "webhooks/*"]));
})
```

<!-- Or exclude a single route in your route file with `without_middleware`: -->
または、ルートファイルで `without_middleware` を使用して単一のルートを除外します:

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
アプリケーションを HTTPS 経由でのみ提供し、モダンブラウザのみをサポートする場合は、`Sec-Fetch-Site` ヘッダーだけに依存することもできます。`origin_only` を使用すると、ミドルウェアはトークンの検証と `XSRF-TOKEN` Cookie の設定を停止し、ブラウザが同一オリジンとしてマークしていないすべてのリクエストを `403` レスポンスで拒否します。`src/app.rs` で設定します:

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
> ブラウザは HTTPS 経由でのみ `Sec-Fetch-Site` を送信します。`origin_only` を使用すると、通常の HTTP 経由で提供されるアプリケーションへのフォームおよび JavaScript からのすべてのリクエストが失敗します。

<!-- If your application spans several subdomains that post to each other, such as `dashboard.example.com` posting to `example.com`, you may also accept requests from the same site with `allow_same_site`. It works with or without `origin_only`: -->
`dashboard.example.com` から `example.com` への POST のように、アプリケーションが相互に POST を行う複数のサブドメインにまたがる場合は、`allow_same_site` を使用して同一サイトからのリクエストも受け入れることができます。これは `origin_only` の有無にかかわらず機能します:

```rust
middleware.replace(PreventRequestForgery::new().allow_same_site());
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Laravel's [test client](testing.md) marks each request as same-origin, as a browser does for your own pages, so your tests don't need tokens. To test the protection itself, send the request as if it came from another site: -->
Laravel の [test client](testing.md) は、ブラウザが自サイトのページに対して行うのと同様に、各リクエストを同一オリジンとしてマークするため、テストでトークンは必要ありません。保護機能自体をテストするには、別のサイトから送信されたかのようにリクエストを送信します:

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
