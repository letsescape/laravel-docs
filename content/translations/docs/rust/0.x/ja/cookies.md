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
Cookie を使うと、好みのカラーテーマや製品ツアーを閉じたかどうかなどの小さなデータを訪問者のブラウザーに保存し、後のリクエストで読み取れます。受信した Cookie は `Request` から読み取り、送信する Cookie はハンドラーが返すレスポンスに付加します。

<!-- Routes in the `web` middleware group automatically encrypt and sign cookies so visitors can't read or tamper with them. Routes outside the `web` group, such as those in `src/routes/api.rs`, send cookies unencrypted. For data that should stay on your server, use the [session](session.md) instead. -->
`web` ミドルウェアグループのルートは Cookie を自動的に暗号化して署名するため、訪問者は内容の読み取りや改ざんができません。`src/routes/api.rs` のルートなど、`web` グループ外のルートは Cookie を暗号化せずに送信します。サーバー側に保存する必要があるデータには [session](session.md) を使用してください。

<a name="reading-cookies"></a>
<!-- ## Reading cookies -->
## Reading cookies

<!-- To retrieve a cookie from an incoming request, call `cookie` on the `Request`. It returns `Option<String>`, or `None` if the browser didn't send that cookie: -->
受信したリクエストから Cookie を取得するには、`Request` の `cookie` を呼び出します。戻り値は `Option<String>` で、ブラウザーがその Cookie を送信していなければ `None` を返します。

```rust
use laravel::prelude::*;

pub async fn show(request: Request) -> String {
    let theme = request.cookie("theme").unwrap_or_else(|| "light".to_owned());

    format!("Your theme is {theme}")
}
```

<!-- On routes in the `web` middleware group, `request.cookie(...)` automatically returns the decrypted value. If a cookie's value was modified by the client and fails decryption, `cookie` returns `None`. -->
`web` ミドルウェアグループのルートでは、`request.cookie(...)` が復号済みの値を自動的に返します。クライアントが Cookie の値を変更して復号に失敗すると、`cookie` は `None` を返します。

<a name="sending-cookies"></a>
<!-- ## Sending cookies -->
## Sending cookies

<!-- To attach a cookie to an outgoing response, call `with_cookie`. Passing a `(name, value)` tuple creates a session-scoped cookie that lasts until the user closes their browser: -->
送信するレスポンスに Cookie を付加するには、`with_cookie` を呼び出します。`(name, value)` タプルを渡すと、ユーザーがブラウザーを閉じるまで有効なセッション Cookie が作成されます。

```rust
use laravel::prelude::*;

pub async fn update() -> Response {
    Response::new("Saved").with_cookie(("theme", "dark"))
}
```

<!-- Every response type supports `with_cookie`, including redirects, views, and `Json`. For example, a handler that redirects after updating settings may attach the cookie directly to the `Redirect`: -->
リダイレクト、ビュー、`Json` を含むすべてのレスポンス型が `with_cookie` をサポートします。たとえば、設定の更新後にリダイレクトするハンドラーでは、`Redirect` に Cookie を直接付加できます。

```rust
pub async fn update() -> Redirect {
    Redirect::to("/settings").with_cookie(("theme", "dark"))
}
```

<!-- Attaching a cookie replaces any cookie already on the response with the same name, path, and domain. [Middleware](middleware.md) may also attach cookies to the response returned by `next.run(request)`. -->
Cookie を付加すると、レスポンスにある同じ名前、パス、ドメインの Cookie が置き換わります。[Middleware](middleware.md) でも、`next.run(request)` が返したレスポンスに Cookie を付加できます。

<a name="cookie-attributes"></a>
<!-- ### Cookie attributes -->
### Cookie attributes

<!-- To give a cookie a lifetime or customize its attributes, build a `Cookie` instead of passing a tuple. Lifetimes are passed as a [span](time.md), such as `30.days()`: -->
Cookie の有効期間や属性を設定するには、タプルを渡す代わりに `Cookie` を作成します。有効期間は `30.days()` などの [span](time.md) で指定します。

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

| メソッド | 属性 | 効果 |
| --- | --- | --- |
| `max_age(span)` | `Max-Age` | 指定した期間 Cookie を保持します。 |
| `expires(time)` | `Expires` | `laravel::now().end_of_day()?` などの指定時刻まで Cookie を保持します。 |
| `forever()` | `Max-Age` | ブラウザーが許可する最長期間の 400 日間 Cookie を保持します。 |
| `path(path)`, `domain(domain)` | `Path`, `Domain` | ブラウザーが Cookie を送信する宛先を指定します。 |
| `secure(bool)` | `Secure` | HTTPS 経由でのみ Cookie を送信します。 |
| `http_only(bool)` | `HttpOnly` | JavaScript から Cookie を隠します。スクリプトによる読み取りを許可するには `false` を渡します。 |
| `same_site(SameSite)` | `SameSite` | 他のサイトからのリクエストに Cookie を含めるかを指定します。値は `Lax`、`Strict`、`None` です。 |

<!-- Unless you override them, new cookies inherit the `Path`, `Domain`, `Secure`, and `SameSite` defaults from your [session configuration](session.md#configuration), and have `HttpOnly` enabled. Those defaults are safe for most cookies, so you'll usually only need to set a lifetime. -->
上書きしなければ、新しい Cookie は [session configuration](session.md#configuration) の `Path`、`Domain`、`Secure`、`SameSite` の既定値を継承し、`HttpOnly` が有効になります。この既定値はほとんどの Cookie に対して安全なので、通常は有効期間の設定だけで十分です。

<a name="deleting-cookies"></a>
<!-- ### Deleting cookies -->
### Deleting cookies

<!-- To remove a cookie from the browser, call `without_cookie` on the response. Laravel sends an expired cookie in its place so the browser deletes it: -->
ブラウザーから Cookie を削除するには、レスポンスの `without_cookie` を呼び出します。Laravel は代わりに期限切れの Cookie を送信し、ブラウザーに削除させます。

```rust
use laravel::prelude::*;

pub async fn dismiss() -> Response {
    Response::new("Dismissed").without_cookie("tour")
}
```

<!-- If the cookie was originally set with a custom path or domain, the browser only deletes it when the removal cookie specifies the same path and domain. In that case, pass a `Cookie` with those attributes: -->
Cookie の設定時に独自のパスやドメインを使用した場合、削除用の Cookie に同じパスとドメインを指定した場合にのみブラウザーは削除します。その場合は、これらの属性を指定した `Cookie` を渡します。

```rust
use laravel::cookie::Cookie;

Response::new("Dismissed").without_cookie(Cookie::new("tour", "").path("/admin"))
```

<a name="cookies-and-encryption"></a>
<!-- ## Cookies and encryption -->
## Cookies and encryption

<!-- The `EncryptCookies` middleware runs first in the `web` [middleware group](middleware.md#middleware-groups) and encrypts every outgoing cookie using your application's [encryption key](encryption.md#configuration). When the browser sends those cookies back on subsequent requests, `EncryptCookies` decrypts them before your handler runs. If a cookie fails decryption because a visitor tampered with it, `EncryptCookies` discards it and `request.cookie(...)` returns `None`. -->
`EncryptCookies` ミドルウェアは `web` [middleware group](middleware.md#middleware-groups) の最初に実行され、アプリケーションの [encryption key](encryption.md#configuration) で送信するすべての Cookie を暗号化します。その後のリクエストでブラウザーが Cookie を返すと、ハンドラーの実行前に `EncryptCookies` が復号します。訪問者の改ざんによって復号に失敗した Cookie は `EncryptCookies` によって破棄され、`request.cookie(...)` は `None` を返します。

> [!WARNING]
> `EncryptCookies` が暗号化するのは、自身を再び通過するレスポンスの Cookie だけです。グローバルミドルウェアなど、`web` グループ外で実行されるミドルウェアは Cookie を暗号化せずに送信します。

<a name="excluding-cookies-from-encryption"></a>
<!-- ### Excluding cookies from encryption -->
### Excluding cookies from encryption

<!-- Sometimes JavaScript or another application needs to read a cookie, such as a script that applies the visitor's color theme before the page renders. To exclude specific cookies from encryption, replace `EncryptCookies` inside `with_middleware` in `src/app.rs`: -->
ページの描画前に訪問者のカラーテーマを適用するスクリプトなど、JavaScript や別のアプリケーションで Cookie を読み取る必要がある場合があります。特定の Cookie を暗号化から除外するには、`src/app.rs` の `with_middleware` 内で `EncryptCookies` を置き換えます。

```rust
use laravel::cookie::EncryptCookies;
use laravel::prelude::*;

Application::configure()
    .with_middleware(|middleware, _| {
        middleware.replace(EncryptCookies::except(["theme"]));
    })
```

<!-- For JavaScript to read the cookie in the browser, also disable `HttpOnly` when you attach it: -->
ブラウザー内の JavaScript で Cookie を読み取るには、付加するときに `HttpOnly` も無効にしてください。

```rust
Response::new("Saved").with_cookie(Cookie::new("theme", "dark").http_only(false))
```

> [!WARNING]
> 機密データを含まない Cookie だけを除外してください。訪問者は暗号化されていない Cookie を読み取って変更できるため、その値は常に信頼できない入力として扱ってください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, send an incoming cookie with `cookie`, and assert outgoing cookies with `assert_cookie` and `assert_cookie_expired`. Both work with plain values, so you don't need to encrypt or decrypt cookies yourself: -->
テストでは、`cookie` で受信する Cookie を送り、`assert_cookie` と `assert_cookie_expired` で送信された Cookie を検証します。どちらも平文の値で動作するので、自分で Cookie を暗号化や復号する必要はありません。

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
`with_cookies_from` でレスポンスの Cookie を次のリクエストに引き継ぐ方法は、テストガイドの [cookies and sessions](testing.md#cookies-and-sessions) を参照してください。
