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
アプリケーションでは、訪問者が選んだテーマや閉じた製品ツアーなど、訪問者に関するちょっとした情報をリクエスト間で記憶しておく必要がよくあります。Cookie は、こうした値を訪問者のブラウザに保存します。Cookie は受信した `Request` から読み取り、新しい Cookie は返すレスポンスに追加します。

<!-- Routes in the `web` group encrypt their cookies, so visitors can't read or change the values. Routes outside it, such as your API's, send cookies as they are. For data that should stay on your server, use the [session](session.md) instead. -->
`web` グループ内のルートでは Cookie が暗号化されるため、訪問者はその値を読み取ったり変更したりできません。API のルートなど、このグループに属さないルートでは Cookie がそのまま送信されます。サーバー上に保持すべきデータには、代わりに [session](session.md) を使用してください。

<a name="reading-cookies"></a>
<!-- ## Reading cookies -->
## Reading cookies

<!-- To read a cookie in a handler, call `cookie` on the request. It returns `None` when the browser didn't send the cookie: -->
ハンドラーで Cookie を読み取るには、リクエストの `cookie` を呼び出します。ブラウザがその Cookie を送信しなかった場合は、`None` が返されます。

```rust
use laravel::prelude::*;

pub async fn show(request: Request) -> String {
    let theme = request.cookie("theme").unwrap_or_else(|| "light".to_owned());

    format!("Your theme is {theme}")
}
```

<!-- On routes in the `web` group, `cookie` returns the decrypted value. -->
`web` グループ内のルートでは、`cookie` は復号された値を返します。

<a name="sending-cookies"></a>
<!-- ## Sending cookies -->
## Sending cookies

<!-- To send a cookie, attach it to the response with `with_cookie`. A `(name, value)` pair makes a cookie that lasts until the visitor closes their browser: -->
Cookie を送信するには、`with_cookie` を使ってレスポンスに追加します。`(name, value)` のペアを使うと、訪問者がブラウザを閉じるまで有効な Cookie が作成されます。

```rust
use laravel::prelude::*;

pub async fn update() -> Response {
    Response::new("Saved").with_cookie(("theme", "dark"))
}
```

<!-- Every response type has `with_cookie`, including redirects, views, and `Json`, so a handler that redirects after a form can set the cookie on the redirect: -->
リダイレクト、ビュー、`Json` を含むすべてのレスポンス型には `with_cookie` があるため、フォームの後にリダイレクトするハンドラーでは、リダイレクトに Cookie を設定できます。

```rust
Redirect::to("/settings").with_cookie(("theme", "dark"))
```

<!-- A cookie replaces any cookie on the response with the same name, path, and domain. Middleware may also attach cookies to the response that `next.run(request)` returns. -->
Cookie は、レスポンス上にある名前、パス、ドメインが同じ Cookie を置き換えます。ミドルウェアも、`next.run(request)` が返すレスポンスに Cookie を追加することがあります。

<a name="cookie-attributes"></a>
<!-- ### Cookie attributes -->
### Cookie attributes

<!-- To give a cookie a lifetime or other attributes, build it with `Cookie`. A lifetime is a [span](time.md), such as `30.days()`: -->
Cookie に有効期間やその他の属性を設定するには、`Cookie` を使って構築します。有効期間は [span](time.md) で、たとえば `30.days()` です:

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
| メソッド | 属性 | 効果 |
| --- | --- | --- |
| `max_age(span)` | `Max-Age` | 指定した期間、Cookie を保持します。 |
| `expires(time)` | `Expires` | `laravel::now().end_of_day()?` などの指定した時刻まで Cookie を保持します。 |
| `forever()` | `Max-Age` | ブラウザが許可する最長期間である 400 日間、Cookie を保持します。 |
| `path(path)`, `domain(domain)` | `Path`, `Domain` | ブラウザーが Cookie を送信する宛先。 |
| `secure(bool)` | `Secure` | HTTPS 経由でのみ Cookie を送信します。 |
| `http_only(bool)` | `HttpOnly` | JavaScript から Cookie を隠します。スクリプトから読み取れるようにするには、`false` を渡します。 |
| `same_site(SameSite)` | `SameSite` | 他のサイトからのリクエストでブラウザーが Cookie を送信するかどうか：`Lax`、`Strict`、または `None`。 |

<!-- A cookie takes your session cookie's `Path`, `Domain`, `Secure`, and `SameSite` attributes unless you set them yourself, and it's `HttpOnly`. These defaults are right for most cookies, so you'll usually set only the lifetime. -->
Cookie の `Path`、`Domain`、`Secure`、`SameSite` 属性は、自分で設定しない限りセッション Cookie のものが使われ、Cookie は `HttpOnly` です。これらのデフォルト値はほとんどの Cookie に適しているため、通常は有効期間だけを設定します。

<a name="deleting-cookies"></a>
<!-- ### Deleting cookies -->
### Deleting cookies

<!-- To remove a cookie from the browser, use `without_cookie`. It sends an expired cookie in its place: -->
ブラウザーから Cookie を削除するには、`without_cookie` を使います。これは、元の Cookie の代わりに期限切れの Cookie を送信します。

```rust
use laravel::prelude::*;

pub async fn dismiss() -> Response {
    Response::new("Dismissed").without_cookie("tour")
}
```

<!-- If you set the cookie with a custom path or domain, the browser deletes it only when the expired cookie has the same ones. Pass a `Cookie` with them: -->
独自のパスやドメインを指定して Cookie を設定した場合、ブラウザーがそれを削除するのは、期限切れの Cookie にも同じパスやドメインが指定されているときだけです。それらを指定した `Cookie` を渡します。

```rust
Response::new("Dismissed").without_cookie(Cookie::new("tour", "").path("/admin"))
```

<a name="cookies-and-encryption"></a>
<!-- ## Cookies and encryption -->
## Cookies and encryption

<!-- The `EncryptCookies` middleware, the first in the `web` [middleware group](middleware.md#middleware-groups), encrypts the cookies on each response with your application's [encryption key](encryption.md#configuration). When the browser sends them back, the middleware decrypts them before your handler runs. If a value doesn't decrypt, such as one the visitor edited, the middleware drops it, and `cookie` returns `None` as if the browser hadn't sent it. -->
`web` [middleware group](middleware.md#middleware-groups) の先頭にある `EncryptCookies` ミドルウェアは、アプリケーションの [encryption key](encryption.md#configuration) を使って各レスポンスの Cookie を暗号化します。ブラウザーがそれらを送り返すと、ミドルウェアはハンドラーが実行される前に復号します。訪問者が編集した値など、復号できない値がある場合、ミドルウェアはその値を破棄し、`cookie` はブラウザーがその Cookie を送信しなかったかのように `None` を返します。

<!--
> [!WARNING]
> `EncryptCookies` encrypts only the cookies on the response that passes back through it. A middleware that runs outside it, such as a global middleware, sends its cookies unencrypted.
-->
> [!WARNING]
> `EncryptCookies` が暗号化するのは、それを通って戻るレスポンス上の Cookie だけです。グローバルミドルウェアなど、その外側で実行されるミドルウェアは、自身の Cookie を暗号化せずに送信します。

<a name="excluding-cookies-from-encryption"></a>
<!-- ### Excluding cookies from encryption -->
### Excluding cookies from encryption

<!-- Sometimes JavaScript or another application needs to read a cookie, such as a script that applies the visitor's theme before the page renders. To exclude the cookie from encryption, replace `EncryptCookies` in the `with_middleware` call in `src/app.rs`: -->
ページが描画される前に訪問者のテーマを適用するスクリプトなど、JavaScript や別のアプリケーションが Cookie を読み取る必要がある場合があります。Cookie を暗号化の対象から除外するには、`src/app.rs` 内の `with_middleware` 呼び出しで `EncryptCookies` を置き換えます。

```rust
use laravel::cookie::EncryptCookies;

Application::configure()
    .with_middleware(|middleware, _| {
        middleware.replace(EncryptCookies::except(["theme"]));
    })
```

<!-- For JavaScript to read the cookie, also turn off `HttpOnly` when you attach it: -->
JavaScript が Cookie を読み取れるようにするには、Cookie を付加するときに `HttpOnly` も無効にします。

```rust
Response::new("Saved").with_cookie(Cookie::new("theme", "dark").http_only(false))
```

<!-- Exclude only cookies that hold nothing secret. Visitors can read and change an excluded cookie, so treat its value as untrusted input. -->
除外するのは、秘密情報を一切含まない Cookie だけにしてください。訪問者は除外された Cookie を読み取ったり変更したりできるため、その値は信頼できない入力として扱ってください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, send a cookie with `cookie`, and check the cookies a response sets with `assert_cookie` and `assert_cookie_expired`. Both take plain values, so you don't need to encrypt or decrypt anything: -->
テストでは、`cookie`でCookieを送信し、`assert_cookie`と`assert_cookie_expired`でレスポンスが設定するCookieを確認します。どちらも平文の値を受け取るため、暗号化や復号を行う必要はありません:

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
レスポンスのCookieを次のリクエストで送り返すには、[Testing](testing.md#cookies-and-sessions)で説明されているように、`with_cookies_from`を使用します。
