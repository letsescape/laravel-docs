<!-- # Middleware -->
# Middleware

- [Introduction](#introduction)
- [Defining middleware](#defining-middleware)
    - [Middleware arguments](#middleware-arguments)
    - [Middleware and responses](#middleware-and-responses)
- [Registering middleware](#registering-middleware)
    - [Global middleware](#global-middleware)
    - [Assigning middleware to routes](#assigning-middleware-to-routes)
    - [Middleware groups](#middleware-groups)
    - [Excluding middleware](#excluding-middleware)
    - [Ordering](#ordering)
- [Middleware parameters](#middleware-parameters)
- [Laravel's default middleware](#laravels-default-middleware)
    - [Customizing the defaults](#customizing-the-defaults)
    - [Trusting proxies](#trusting-proxies)
    - [Trusting hosts](#trusting-hosts)
    - [Security headers](#security-headers)
- [Limits](#limits)
    - [Body size](#body-size)
    - [Timeouts](#timeouts)
- [Rate limiting](#rate-limiting)
- [Cache headers](#cache-headers)
- [Tower layers](#tower-layers)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Middleware let you inspect and filter the HTTP requests that enter your application. For example, Laravel includes a middleware that checks whether the user is logged in. If they aren't, the middleware redirects them to your application's login page. If they are, the middleware lets the request continue on to your handler. -->
ミドルウェアを使うと、アプリケーションに入ってくるHTTPリクエストを検査し、フィルタリングできます。たとえば、Laravelにはユーザーがログインしているかどうかを確認するミドルウェアが含まれています。ログインしていない場合、ミドルウェアはユーザーをアプリケーションのログインページにリダイレクトします。ログインしている場合、ミドルウェアはリクエストをハンドラへ進めます。

<!-- You may write middleware of your own for all kinds of tasks besides authentication. For example, a logging middleware might record every request your application receives, and another might add a header to every response. Laravel includes several middleware of its own, including the ones that start the session and protect your forms from cross-site request forgery. Your own middleware usually live in your application's `src/http/middleware` directory. -->
認証以外にも、さまざまな処理のために独自のミドルウェアを作成できます。たとえば、ログ記録用のミドルウェアでアプリケーションが受信するすべてのリクエストを記録したり、別のミドルウェアですべてのレスポンスにヘッダーを追加したりできます。Laravelには、セッションを開始するものや、クロスサイトリクエストフォージェリからフォームを保護するものなど、いくつかのミドルウェアが組み込まれています。独自のミドルウェアは通常、アプリケーションの`src/http/middleware`ディレクトリに配置します。

<a name="defining-middleware"></a>
<!-- ## Defining middleware -->
## Defining middleware

<!-- A middleware is an async function marked with `#[middleware]`. It receives the request and `next`, which passes the request on to the rest of your application, and it returns the response. You may keep your middleware in `src/http/middleware`. For example, this middleware only lets a request through when it carries the right API token: -->
ミドルウェアは `#[middleware]` を付けた非同期関数です。リクエストと、それをアプリケーションの残りの処理へ渡す `next` を受け取り、応答を返します。`src/http/middleware` に配置できます。たとえば、次のミドルウェアは正しい API トークンを持つリクエストだけを通します。

```rust
use laravel::http::{Next, Request, Response, middleware};

#[middleware]
pub async fn ensure_token_is_valid(request: Request, next: Next) -> laravel::Result<Response> {
    if request.header("x-api-token") != Some("my-secret-token") {
        laravel::abort!(403);
    }

    Ok(next.run(request).await)
}
```

<!-- If the token doesn't match, the middleware stops the request with a `403` [error page](errors.md). Otherwise, `next.run(request)` passes the request deeper into your application, and the middleware returns the response that comes back. A middleware that never fails may return `Response` instead of `laravel::Result<Response>`. -->
トークンが一致しなければ、`403` の [error page](errors.md) でリクエストを停止します。一致すれば `next.run(request)` が次の処理へ渡し、ミドルウェアは返ってきた応答を返します。失敗しないミドルウェアは `laravel::Result<Response>` の代わりに `Response` を返せます。

<!--
> [!NOTE]
> This example only reads a header. Laravel doesn't read a request's body until something asks for it, so a middleware that needs form or JSON input has to load the body first. To learn more, check out the requests guide's section on [input in middleware](requests.md#input-in-middleware).
-->
> [!NOTE]
> この例ではヘッダーのみを読み取ります。Laravelは、必要とされるまでリクエストボディを読み取らないため、フォームやJSONの入力を必要とするミドルウェアは、まずボディを読み込む必要があります。詳しくは、リクエストガイドの[input in middleware](requests.md#input-in-middleware)に関するセクションを参照してください。

<a name="middleware-arguments"></a>
<!-- ### Middleware arguments -->
### Middleware arguments

<!-- A middleware may ask for the same arguments a handler does: a [service](container.md), a [configuration section](configuration.md#your-own-config-sections), a [route parameter](routing.md#route-parameters), or the logged-in user. Put these arguments before `request`. For example, this middleware logs which user made each request: -->
ミドルウェアは、ハンドラと同じ引数を要求できます。[service](container.md)、[configuration section](configuration.md#your-own-config-sections)、[route parameter](routing.md#route-parameters)、またはログイン中のユーザーです。これらの引数は`request`の前に配置してください。たとえば、次のミドルウェアは、各リクエストを行ったユーザーをログに記録します。

```rust
use laravel::auth::Auth;
use laravel::http::{Next, Request, Response, middleware};

#[middleware]
pub async fn log_user(
    auth: Auth<User>,
    request: Request,
    next: Next,
) -> laravel::Result<Response> {
    if let Some(user) = auth.user().await? {
        tracing::info!(user.id = user.id, path = request.path(), "Handling request");
    }

    Ok(next.run(request).await)
}
```

<!-- Keep in mind that `log_user` can only find the logged-in user after the session has started, and global middleware run before that happens. So instead of registering a middleware like this globally, attach it to your routes or add it to the `web` middleware group. -->
`log_user` がログインユーザーを取得できるのはセッション開始後ですが、グローバルミドルウェアはそれより先に実行されます。そのため、この種のミドルウェアはルートに付けるか `web` グループへ追加してください。

<a name="middleware-and-responses"></a>
<!-- ### Middleware and responses -->
### Middleware and responses

<!-- Some middleware do their work after the handler, like adding a header to every response. Code before `next.run` runs before your handler, and code after it runs once the response is ready. For example, this middleware measures how long the request took, and adds a `Server-Timing` header to the response: -->
すべてのレスポンスにヘッダーを追加するなど、ハンドラの後で処理を行うミドルウェアもあります。`next.run`より前のコードはハンドラの前に実行され、その後のコードはレスポンスの準備ができてから実行されます。たとえば、次のミドルウェアはリクエストにかかった時間を測定し、レスポンスに`Server-Timing`ヘッダーを追加します。

```rust
use std::time::Instant;

use laravel::http::{Next, Request, Response, middleware};

#[middleware]
pub async fn add_server_timing(request: Request, next: Next) -> Response {
    let started = Instant::now();

    let response = next.run(request).await;

    response.with_header("server-timing", format!("app;dur={}", started.elapsed().as_millis()))
}
```

<!-- When a middleware needs to replace a response's body without dropping its status code or headers such as `Retry-After` and `Set-Cookie`, call `with_body`. It strips stale headers about the old body (such as `Content-Length`, `Content-Type`, and `ETag`) and applies the new body's headers instead: -->
ミドルウェアで、レスポンスのステータスコードや`Retry-After`、`Set-Cookie`などのヘッダを失わずにボディを置き換える必要がある場合は、`with_body`を呼び出します。これにより、古いボディに関する不要なヘッダ（`Content-Length`、`Content-Type`、`ETag`など）が削除され、代わりに新しいボディのヘッダが適用されます。

```rust
use laravel::http::{Next, middleware};
use laravel::prelude::*;
use serde_json::json;

#[middleware]
pub async fn wrap_not_found(request: Request, next: Next) -> Response {
    let response = next.run(request).await;

    if response.status() != StatusCode::NOT_FOUND {
        return response;
    }

    response
        .with_body(Json(json!({ "error": "Not found" })))
        .with_header("content-type", "application/problem+json")
}
```

<!-- To inspect or reformat responses produced by Laravel's error handler inside middleware, call `response.error()`. To learn more about customizing error responses, check out the [error handling guide](errors.md#formatting-json-error-responses). -->
ミドルウェア内でLaravelのエラーハンドラが生成したレスポンスを確認したり、形式を変更したりするには、`response.error()`を呼び出します。エラーレスポンスのカスタマイズについて詳しくは、[error handling guide](errors.md#formatting-json-error-responses)を参照してください。

<a name="registering-middleware"></a>
<!-- ## Registering middleware -->
## Registering middleware

<a name="global-middleware"></a>
<!-- ### Global middleware -->
### Global middleware

<!-- To run a middleware on every HTTP request to your application (like `add_server_timing` above), append it to the global middleware in `src/app.rs`: -->
アプリケーションへのすべてのHTTPリクエストでミドルウェアを実行するには（上記の`add_server_timing`など）、`src/app.rs`のグローバルミドルウェアの末尾に追加します。

```rust
use crate::http::middleware::add_server_timing;

Application::configure()
    .with_middleware(|middleware, _| {
        middleware.append(add_server_timing);
    })
```

<!-- `append` adds the middleware to the end of the global middleware, and `prepend` adds it to the beginning. The closure's second argument is your application's configuration, so you may add a middleware only in some environments. For example, this adds the timing header only while debug mode is on: -->
`append` は末尾へ、`prepend` は先頭へグローバルミドルウェアを追加します。クロージャーの二番目の引数はアプリケーション設定なので、特定の環境だけで追加できます。次の例はデバッグモード時だけ計測用ヘッダーを追加します。

```rust
.with_middleware(|middleware, config| {
    if config.app.debug {
        middleware.append(add_server_timing);
    }
})
```

<a name="assigning-middleware-to-routes"></a>
<!-- ### Assigning middleware to routes -->
### Assigning middleware to routes

<!-- Most middleware belong on some routes rather than all of them. To assign middleware to a route or a [route group](routing.md#route-groups), call `middleware` in your route file: -->
多くのミドルウェアは一部のルートに適用します。ルートや [route group](routing.md#route-groups) に割り当てるには、ルートファイルで `middleware` を呼び出します。

```rust
use laravel::auth::Authenticate;

route.get("/profile", profile::show).middleware(Authenticate);

route.middleware(Authenticate).group(|route| {
    route.get("/settings", settings::show);
});
```

<!-- To assign several middleware at once, pass a tuple. Laravel runs them in the order you list them, so in this example, `Authenticate` makes sure the user is logged in before `RequireVerifiedEmail` checks their email address: -->
複数のミドルウェアを一度に割り当てるにはタプルを渡します。Laravel は記述順に実行するので、この例では `Authenticate` がログインを確認した後に `RequireVerifiedEmail` がメールアドレスを確認します。

```rust
use laravel::auth::{Authenticate, RequireVerifiedEmail};

route.get("/billing", billing::show).middleware((Authenticate, RequireVerifiedEmail));
```

<a name="middleware-groups"></a>
<!-- ### Middleware groups -->
### Middleware groups

<!-- When several routes share the same set of middleware (for example, billing pages that need a logged-in user with a verified email address), you may bundle the middleware into a `MiddlewareGroup`. Build the group in a function, then attach it to your routes as you would a single middleware: -->
複数のルートで同じ一連のミドルウェアを共有する場合（たとえば、メールアドレスの確認が済んでいるログイン中のユーザーを必要とする請求ページ）、ミドルウェアを`MiddlewareGroup`にまとめることができます。関数内でグループを構築し、単一のミドルウェアと同じようにルートに適用します。

```rust
use laravel::auth::{Authenticate, RequireVerifiedEmail};
use laravel::http::MiddlewareGroup;

pub fn verified() -> MiddlewareGroup {
    MiddlewareGroup::new().with(Authenticate).with(RequireVerifiedEmail)
}

pub fn routes(route: &mut Router) {
    route.prefix("/billing").middleware(verified()).group(|route| {
        // ...
    });
}
```

<!-- Laravel also has two groups of its own. Routes in `src/routes/web.rs` run within the `web` group, and routes in `src/routes/api.rs` run within the `api` group. To add a middleware to either group, call `web` or `api` in `src/app.rs`. Here, every web page gets the timing header, and every API request must carry a valid token: -->
Laravel には二つの標準グループもあります。`src/routes/web.rs` のルートは `web`、`src/routes/api.rs` のルートは `api` グループで実行されます。追加するには `src/app.rs` で `web` または `api` を呼びます。次の例は全 Web ページに計測ヘッダーを付け、全 API リクエストに有効なトークンを要求します。

```rust
.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(add_server_timing);
    });

    middleware.api(|api| {
        api.prepend(ensure_token_is_valid);
    });
})
```

<a name="excluding-middleware"></a>
<!-- ### Excluding middleware -->
### Excluding middleware

<!-- Sometimes a route shouldn't run one of its group's middleware. For example, Stripe can't send a CSRF token with its webhook requests, so your webhook route needs to skip the `web` group's CSRF protection. Call `without_middleware` with the middleware's type: -->
ルートでグループ内の特定のミドルウェアを実行すべきでない場合もあります。たとえば Stripe は Webhook に CSRF トークンを送れないため、そのルートでは `web` グループの CSRF 保護を省く必要があります。ミドルウェアの型を指定して `without_middleware` を呼び出します。

```rust
use laravel::http::middleware::PreventRequestForgery;

route
    .post("/webhooks/stripe", webhooks::stripe)
    .without_middleware::<PreventRequestForgery>();
```

<!-- If several routes need the same exception, like all of your webhooks, call `without_middleware` before `group` instead. The routes in nested groups skip the middleware too: -->
すべてのWebhookなど、複数のルートで同じ除外が必要な場合は、代わりに`group`の前に`without_middleware`を呼び出してください。ネストしたグループ内のルートでも、そのミドルウェアがスキップされます。

```rust
route.prefix("/webhooks").without_middleware::<PreventRequestForgery>().group(|route| {
    route.post("/stripe", webhooks::stripe);
    route.post("/github", webhooks::github);
});
```

<!-- To exclude a middleware you wrote with `#[middleware]`, pass its function as the type argument: `without_middleware::<ensure_token_is_valid>()`. -->
`#[middleware]` で作成したミドルウェアを除外するには、その関数を型引数として渡します: `without_middleware::<ensure_token_is_valid>()`。

<!-- `without_middleware` can't exclude a global middleware, because global middleware run before Laravel knows which route matched. To change a global middleware, [replace or remove](#customizing-the-defaults) it. -->
グローバルミドルウェアは、Laravel がどのルートに一致したかを把握する前に実行されるため、`without_middleware` では除外できません。グローバルミドルウェアを変更するには、[replace or remove](#customizing-the-defaults)してください。

<a name="ordering"></a>
<!-- ### Ordering -->
### Ordering

<!-- When a request reaches a route, its middleware run in this order: -->
リクエストがルートに到達すると、そのミドルウェアは次の順序で実行されます:

<!--
1. The global middleware, which run on every request.
2. The `web` or `api` middleware group, depending on whether the route is defined in `src/routes/web.rs` or `src/routes/api.rs`.
3. Any middleware you assigned to a [route group](routing.md#route-groups) that contains the route. When groups are nested, the outer group's middleware run before the inner group's.
4. Any middleware attached directly to the route's definition (`route.get(..).middleware(Authenticate)`).
-->
1. すべてのリクエストで実行されるグローバルミドルウェア。
2. ルートが `src/routes/web.rs` と `src/routes/api.rs` のどちらで定義されているかに応じて、`web` または `api` ミドルウェアグループ。
3. そのルートを含む [route group](routing.md#route-groups) に割り当てたミドルウェア。グループがネストされている場合、外側のグループのミドルウェアが内側のグループのミドルウェアより先に実行されます。
4. ルートの定義に直接追加されたミドルウェア（`route.get(..).middleware(Authenticate)`）。

<!-- Within each step, middleware run in the order you added them. On the way out, they see the response in the reverse order. -->
各ステップ内では、ミドルウェアは追加した順序で実行されます。レスポンスが戻る際には、逆の順序でレスポンスを受け取ります。

<!-- Global middleware run before Laravel matches a route, so they also run for requests that match no route. They also run before the `web` group starts the session, so they can't see the session or the logged-in user. A middleware that needs either one belongs on your routes, or in the `web` group, where it runs after `StartSession`. -->
グローバルミドルウェアはルート照合前に実行されるため、一致するルートがないリクエストでも動作します。また `web` グループのセッション開始前なので、セッションやログインユーザーにはアクセスできません。それらが必要ならルートまたは `web` グループへ配置し、`StartSession` の後に実行します。

<a name="middleware-parameters"></a>
<!-- ## Middleware parameters -->
## Middleware parameters

<!-- Some middleware need a value from the route that uses them, like the role a user must have to see a page. Put these parameters after `next`. For example, say each `User` has a `role`, and some routes are only for editors or admins: -->
ミドルウェアによっては、ページを閲覧するためにユーザーが持っている必要のあるロールなど、そのミドルウェアを使用するルートからの値が必要です。これらのパラメータは `next` の後に配置します。たとえば、各 `User` が `role` を持ち、一部のルートは編集者または管理者専用であるとします:

```rust
use laravel::auth::Auth;
use laravel::http::{Next, Request, Response, middleware};

#[derive(Clone, Copy, PartialEq)]
pub enum Role {
    Editor,
    Admin,
}

#[middleware]
pub async fn ensure_role(
    auth: Auth<User>,
    request: Request,
    next: Next,
    role: Role,
) -> laravel::Result<Response> {
    let user = auth.user().await?;

    laravel::abort_unless(user.is_some_and(|user| user.role == role), 403)?;

    Ok(next.run(request).await)
}
```

<!-- To use `ensure_role` on a route, call it with the role the route requires (`ensure_role(Role::Admin)`). You don't pass `auth`, `request`, or `next` yourself, because Laravel provides those when the request comes in. In this example, editors may update posts, but only admins may delete them: -->
ルートで `ensure_role` を使用するには、そのルートが要求するロールを指定して呼び出します（`ensure_role(Role::Admin)`）。`auth`、`request`、`next` はリクエストが届いたときに Laravel が提供するため、自分で渡す必要はありません。この例では、編集者は投稿を更新できますが、削除できるのは管理者だけです:

```rust
route.put("/posts/{post}", posts::update).middleware(ensure_role(Role::Editor));
route.delete("/posts/{post}", posts::destroy).middleware(ensure_role(Role::Admin));
```

<!-- Laravel clones the parameters for each request, so their types must implement `Clone`. -->
Laravel はリクエストごとにパラメーターを複製するため、その型は `Clone` を実装する必要があります。

<a name="laravels-default-middleware"></a>
<!-- ## Laravel's default middleware -->
## Laravel's default middleware

<!-- A new Laravel application comes with several middleware already registered. Some run on every request, such as the ones that trim whitespace from form input and answer cross-origin requests to your API. Others run only for routes in the `web` group, where they start the session, encrypt your cookies, and protect your forms from cross-site request forgery. You don't need to set any of them up yourself, but it helps to know what each one does. They run in the order listed: -->
新しい Laravel アプリケーションには複数のミドルウェアが登録済みです。フォーム入力の空白除去や API へのクロスオリジンリクエストへの応答など、全リクエストで実行されるものがあります。そのほかは `web` グループだけでセッション開始、Cookie 暗号化、CSRF 保護を行います。自分で設定する必要はありませんが、役割を知っておくと役立ちます。次の順に実行されます。

<!--
| Middleware | Where | What it does |
| --- | --- | --- |
| Trusted proxies | Before all others | Removes `X-Forwarded-*` headers unless the request came through a [trusted proxy](#trusting-proxies). |
| `SecurityHeaders` | Global | Adds [security headers](#security-headers) to every response. |
| `TrustHosts` | Global | Rejects requests for [hosts your application doesn't serve](#trusting-hosts). |
| `HandleCors` | Global | Answers [cross-origin requests](routing.md#cors) to your API. |
| `SpoofMethods` | Global | Lets [HTML forms](routing.md#form-method-spoofing) send `PUT`, `PATCH`, and `DELETE` requests. |
| `TrimStrings` | Global | Trims whitespace from string input, except passwords. |
| `ConvertEmptyStringsToNull` | Global | Turns empty string input into `null`. |
| `EncryptCookies` | `web` | Encrypts the [cookies](cookies.md) you set, and decrypts them when they come back. |
| `StartSession` | `web` | Loads the [session](session.md) before the request and saves it after. |
| `PreventRequestForgery` | `web` | Rejects cross-site requests that change state, as [CSRF protection](csrf.md) explains. |
-->
| ミドルウェア | 実行場所 | 機能 |
| --- | --- | --- |
| 信頼済みプロキシ | 他のすべてのミドルウェアより前 | リクエストが [trusted proxy](#trusting-proxies) を経由していない限り、`X-Forwarded-*` ヘッダーを削除します。 |
| `SecurityHeaders` | グローバル | すべてのレスポンスに [security headers](#security-headers) を追加します。 |
| `TrustHosts` | グローバル | [hosts your application doesn't serve](#trusting-hosts)へのリクエストを拒否します。 |
| `HandleCors` | グローバル | API への [cross-origin requests](routing.md#cors) に応答します。 |
| `SpoofMethods` | グローバル | [HTML forms](routing.md#form-method-spoofing) が `PUT`、`PATCH`、`DELETE` リクエストを送信できるようにします。 |
| `TrimStrings` | グローバル | パスワードを除く文字列入力の前後の空白を削除します。 |
| `ConvertEmptyStringsToNull` | グローバル | 空文字列の入力を `null` に変換します。 |
| `EncryptCookies` | `web` | 設定した[cookies](cookies.md)を暗号化し、戻ってきたときに復号します。 |
| `StartSession` | `web` | リクエストの前に[session](session.md)を読み込み、リクエストの後に保存します。 |
| `PreventRequestForgery` | `web` | [CSRF protection](csrf.md)で説明されているように、状態を変更するクロスサイトリクエストを拒否します。 |

<a name="customizing-the-defaults"></a>
<!-- ### Customizing the defaults -->
### Customizing the defaults

<!-- Sometimes a default middleware needs a different setting, or isn't needed at all. For example, you may want CSRF protection everywhere except your webhooks, keep a `secret` field from being trimmed, or keep empty strings as strings. `replace` swaps in a middleware configured differently, in the original's place, and `remove` takes one out. Both look through the global middleware and the `web` and `api` groups. If the middleware appears in more than one of them (in both the `web` and `api` groups, for example), it's replaced or removed in each: -->
デフォルトのミドルウェアに別の設定が必要になったり、ミドルウェア自体が不要になったりすることがあります。たとえば、Webhook 以外のすべての場所で CSRF 保護を有効にする、`secret` フィールドがトリミングされないようにする、空文字列を文字列のまま保持する、といった場合です。`replace` は元のミドルウェアを異なる設定のミドルウェアに置き換え、`remove` はミドルウェアを削除します。どちらもグローバルミドルウェアと `web` および `api` グループを検索します。ミドルウェアがこれらの複数の場所に存在する場合（たとえば、`web` と `api` の両方のグループにある場合）、それぞれで置き換えまたは削除されます:

```rust
use laravel::http::middleware::{ConvertEmptyStringsToNull, PreventRequestForgery, TrimStrings};

.with_middleware(|middleware, _| {
    middleware.replace(PreventRequestForgery::new().except(["webhooks/*"]));
    middleware.replace(TrimStrings::except(["secret"]));
    middleware.remove::<ConvertEmptyStringsToNull>();
})
```

<!-- Your `with_middleware` closure runs after every [package](packages.md#service-providers) adds its middleware, so you may use `replace` and `remove` on a package's middleware too. -->
`with_middleware` クロージャーはすべての [package](packages.md#service-providers) がミドルウェアを追加した後で実行されるため、パッケージのミドルウェアにも `replace` と `remove` を使えます。

<a name="trusting-proxies"></a>
<!-- ### Trusting proxies -->
### Trusting proxies

<!-- When your application runs behind a load balancer that terminates TLS, the load balancer describes the original request in `X-Forwarded-*` headers: the client's IP address, and whether it used HTTPS. Any client can send those headers, so Laravel ignores them unless the request came through a proxy you trust. Without a trusted proxy, `request.ip()` is your load balancer's address, and URLs start with `http://`. -->
TLS を終端するロードバランサーの背後で動作する場合、元のリクエストのクライアント IP と HTTPS 使用有無を `X-Forwarded-*` ヘッダーで伝えます。任意のクライアントが送れるため、Laravel は信頼するプロキシ経由の場合だけ使用します。信頼するプロキシがなければ `request.ip()` はロードバランサーのアドレスになり、URL は `http://` で始まります。

<!-- List your load balancer's IP addresses or networks in `src/app.rs`: -->
`src/app.rs` にロードバランサーの IP アドレスまたはネットワークを列挙します。

```rust
.with_middleware(|middleware, _| {
    middleware.trust_proxies(["10.0.0.0/8"]);
})
```

<!-- If you don't know your load balancer's address, you may trust whichever proxy calls your application with `"*"`. The client's IP address is then the one that proxy saw, the last address in `X-Forwarded-For` that isn't the proxy's own. Addresses before it may have come from the client, so Laravel ignores them. -->
ロードバランサーのアドレスがわからない場合は、`"*"` を使って、アプリケーションを呼び出す任意のプロキシを信頼できます。この場合、クライアントの IP アドレスは、そのプロキシが認識したアドレス、つまり `X-Forwarded-For` に含まれるプロキシ自身のものではない最後のアドレスになります。それより前のアドレスはクライアントから送られた可能性があるため、Laravel は無視します。

<!-- On [Laravel Cloud](https://laravel.com/cloud), you don't need to configure anything. Unless you list proxies yourself, Laravel trusts the proxy that calls your application there, as `"*"` does. -->
[Laravel Cloud](https://laravel.com/cloud) では、何も設定する必要はありません。プロキシを自分で列挙しない限り、Laravel は `"*"` と同様に、そこでアプリケーションを呼び出すプロキシを信頼します。

<!-- By default, Laravel believes every `X-Forwarded-*` header that a trusted proxy sends, including `X-Forwarded-Host`, which replaces the request's host. Some proxies set `X-Forwarded-For` themselves but pass `X-Forwarded-Host` along exactly as the client sent it, so a client could choose the host in the URLs your application generates. If your proxy does this, list the headers it sets with `trust_forwarded_headers`: -->
デフォルトでは、Laravelは信頼されたプロキシが送信するすべての`X-Forwarded-*`ヘッダを信頼します。これには、リクエストのホストを置き換える`X-Forwarded-Host`も含まれます。一部のプロキシは`X-Forwarded-For`を自ら設定しますが、`X-Forwarded-Host`はクライアントが送信したとおりにそのまま転送するため、クライアントがアプリケーションの生成するURLのホストを選択できる可能性があります。プロキシがこのように動作する場合は、`trust_forwarded_headers`でプロキシが設定するヘッダを列挙してください。

```rust
.with_middleware(|middleware, _| {
    middleware.trust_proxies(["10.0.0.0/8"]);
    middleware.trust_forwarded_headers(["X-Forwarded-For", "X-Forwarded-Proto"]);
})
```

<!-- Laravel removes the forwarded headers you leave out from every request. In this example, `request.ip()` still returns the client's address, while `request.origin()` uses the host your proxy sent in the `Host` header. -->
Laravelは、列挙しなかった転送ヘッダをすべてのリクエストから削除します。この例では、`request.ip()`は引き続きクライアントのアドレスを返し、`request.origin()`はプロキシが`Host`ヘッダで送信したホストを使用します。

<!--
> [!WARNING]
> If requests pass through more than one proxy, such as a CDN in front of your load balancer, `"*"` reports the address of the proxy before the last one. List the networks of every proxy instead, so Laravel skips them all and finds the client.
-->
> [!WARNING]
> ロードバランサーの前段に CDN がある場合など、リクエストが複数のプロキシを通過する場合、`"*"` は最後のプロキシの直前にあるプロキシのアドレスを返します。代わりに、すべてのプロキシのネットワークを列挙してください。そうすることで、Laravel はそれらをすべてスキップしてクライアントを見つけます。

<a name="trusting-hosts"></a>
<!-- ### Trusting hosts -->
### Trusting hosts

<!-- Laravel builds absolute URLs (like password reset links) from the request's host, so a forged `Host` header could point those links at another site. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, and other hosts get a `400 Bad Request`. In the `local` and `testing` environments, it doesn't check hosts. -->
Laravel はリクエストのホストから絶対 URL（パスワードリセットリンクなど）を生成するため、偽造された `Host` ヘッダーによって、それらのリンクが別のサイトを指す可能性があります。本番環境では、Laravel は `APP_URL` に指定されたホストとそのサブドメインへのリクエストにのみ応答し、それ以外のホストへのリクエストには `400 Bad Request` を返します。`local` および `testing` 環境では、ホストをチェックしません。

<!-- If your application also serves other hosts, list them. The list replaces the default, so include your `APP_URL`'s host too. `*.example.com` means every subdomain of `example.com`, but not `example.com` itself: -->
アプリケーションがほかのホストでもリクエストを処理する場合は、それらを列挙してください。このリストはデフォルトを置き換えるため、`APP_URL` のホストも含めてください。`*.example.com` は `example.com` のすべてのサブドメインを意味しますが、`example.com` 自体は含みません:

```rust
.with_middleware(|middleware, _| {
    middleware.trust_hosts(["example.com", "*.example.com", "example.org"]);
})
```

<a name="security-headers"></a>
<!-- ### Security headers -->
### Security headers

<!-- Laravel automatically adds two security headers to every response, including error pages and static files in `public/`, to protect your users against clickjacking and MIME-type sniffing: -->
Laravel はクリックジャッキングと MIME タイプスニッフィングからユーザーを守るため、エラーページと `public/` の静的ファイルを含む全応答へ二つのセキュリティヘッダーを追加します。

<!--
| Header | What it does |
| --- | --- |
| `X-Frame-Options: SAMEORIGIN` | Prevents other sites from embedding your pages in an `<iframe>`, while still allowing framing from your own origin. |
| `X-Content-Type-Options: nosniff` | Tells browsers to honor the `Content-Type` header you send instead of guessing a response's type from its content. |
-->
| ヘッダー | 機能 |
| --- | --- |
| `X-Frame-Options: SAMEORIGIN` | 同一オリジンからのフレーム表示を許可しつつ、他のサイトがあなたのページを `<iframe>` に埋め込むことを防ぎます。 |
| `X-Content-Type-Options: nosniff` | レスポンスの内容から種類を推測するのではなく、送信された `Content-Type` ヘッダーに従うようブラウザーに指示します。 |

<!-- If a response already sets either header, Laravel keeps the value you provided. If your reverse proxy or CDN already manages security headers for you, you may disable `SecurityHeaders` globally with `middleware.remove::<SecurityHeaders>()`. -->
レスポンスにいずれかのヘッダーがすでに設定されている場合、Laravel は指定された値を保持します。リバースプロキシや CDN がすでにセキュリティヘッダーを管理している場合は、`middleware.remove::<SecurityHeaders>()` で `SecurityHeaders` をグローバルに無効化できます。

<!-- Sometimes a specific page, like a public widget, needs to be embedded on other sites. Because `SecurityHeaders` is global middleware, an individual route can't skip it with `without_middleware`. Instead, move `SecurityHeaders` from the global stack into the `web` group (and `api` if you'd like API responses to keep the headers) in `src/app.rs`: -->
公開ウィジェットなど、特定のページを他のサイトに埋め込む必要がある場合があります。`SecurityHeaders` はグローバルミドルウェアなので、個別のルートで `without_middleware` を使ってスキップすることはできません。代わりに、`src/app.rs` で `SecurityHeaders` をグローバルスタックから `web` グループ（API レスポンスでもヘッダーを保持したい場合は `api` にも）に移動してください。

```rust
// src/app.rs
use laravel::http::middleware::SecurityHeaders;

.with_middleware(|middleware, _| {
    middleware
        .remove::<SecurityHeaders>()
        .web(|web| {
            web.prepend(SecurityHeaders);
        })
        .api(|api| {
            api.prepend(SecurityHeaders);
        });
})
```

<!-- Then exclude `SecurityHeaders` from the embeddable route in `src/routes/web.rs`: -->
その後、`src/routes/web.rs` の埋め込み用ルートから `SecurityHeaders` を除外します。

```rust
// src/routes/web.rs
route.get("/widget", widget::show).without_middleware::<SecurityHeaders>();
```

<!-- Keep in mind that moving `SecurityHeaders` out of global middleware means static files from `public/` and `404` responses for unmatched routes will no longer include these headers. -->
`SecurityHeaders` をグローバルから外すと、`public/` の静的ファイルとルートに一致しない `404` 応答には、これらのヘッダーが付かなくなります。

<a name="limits"></a>
<!-- ## Limits -->
## Limits

<!-- Every route limits how large a request's body may be, and how long handling the request may take. The defaults suit most routes, but some may need more room, such as a video upload or a large export. Each limit is a middleware, so you may set it globally, on a group, or on a single route. When you set the same limit in more than one place, Laravel uses the setting closest to the route. -->
すべてのルートはリクエストボディの大きさと処理時間を制限します。通常はデフォルトで十分ですが、動画アップロードや大規模なエクスポートでは余裕が必要です。各制限はミドルウェアなので、グローバル、グループ、単一ルートに設定できます。複数箇所に同じ制限を指定すると、ルートに最も近い設定が使われます。

<a name="body-size"></a>
<!-- ### Body size -->
### Body size

<!-- A body read into memory (JSON or a form, for example) may be up to 2 MB. A multipart form, whose files stream to disk, may be up to 16 MB. A larger body gets a `413 Content Too Large` response before the route's middleware and handler run, even when nothing reads it. A form may also have at most 1,000 fields and upload at most 20 files, which you may raise with the `SERVER_MAX_INPUT_VARS` and `SERVER_MAX_FILE_UPLOADS` environment variables. For a JSON body, the cumulative length of all keys (each counted with the keys it's nested in) is capped at ten times the route's `LimitBody` (20 MB by default), returning `413` if exceeded. -->
メモリに読み込むボディ（JSON やフォームなど）のサイズは、最大 2 MB です。ファイルがディスクにストリーミングされるマルチパートフォームのサイズは、最大 16 MB です。これを超えるボディには、読み取りが一切行われない場合でも、ルートのミドルウェアとハンドラーが実行される前に `413 Content Too Large` レスポンスが返されます。また、フォームのフィールド数は最大 1,000 個、アップロードできるファイル数は最大 20 個で、これらの上限は環境変数 `SERVER_MAX_INPUT_VARS` と `SERVER_MAX_FILE_UPLOADS` で引き上げることができます。JSON ボディでは、すべてのキーの累積長（各キーについて、そのキーを内包するキーも含めて数えます）の上限はルートの `LimitBody` の 10 倍（デフォルトでは 20 MB）で、超過すると `413` が返されます。

<!-- `LimitBody` sets the limit for bodies read into memory, and `LimitUploads` sets the limit for multipart forms: -->
`LimitBody` はメモリに読み込むボディの上限を設定し、`LimitUploads` はマルチパートフォームの上限を設定します。

```rust
use laravel::http::middleware::{LimitBody, LimitUploads};

route.post("/videos", videos::store).middleware(LimitUploads::megabytes(500));
route.post("/imports", imports::store).middleware(LimitBody::megabytes(10));
```

<!-- Both have `bytes(..)` for an exact size, and `none()` to remove the limit on routes that stream their body themselves. To change the limits for every route, append them to the global middleware in `src/app.rs`: -->
どちらにも、正確なサイズを指定する `bytes(..)` と、ボディを自らストリーミングするルートの上限を解除する `none()` があります。すべてのルートの上限を変更するには、`src/app.rs` のグローバルミドルウェアにこれらを追加してください。

```rust
.with_middleware(|middleware, _| {
    middleware
        .append(LimitBody::megabytes(8))
        .append(LimitUploads::megabytes(64));
})
```

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- Handling a request may take up to 30 seconds. A slower request gets a `503 Service Unavailable` response. To give a route more time, set a `Timeout`: -->
リクエストの処理時間の上限は 30 秒です。それより時間がかかるリクエストには `503 Service Unavailable` レスポンスが返されます。ルートの処理時間の上限を延ばすには、`Timeout` を設定してください:

```rust
use laravel::http::middleware::Timeout;

route.get("/reports/export", reports::export).middleware(Timeout::after(2.minutes()));
```

<!-- `Timeout::none()` removes the limit for routes like a long poll. The timeout stops once your handler returns, so a [streamed response](responses.md#streamed-responses) may keep streaming past it. -->
`Timeout::none()` は、ロングポーリングなどのルートの制限を解除します。ハンドラーが戻るとタイムアウトの計測は停止するため、[streamed response](responses.md#streamed-responses) はその時間を超えてストリーミングを続けることができます。

<a name="rate-limiting"></a>
<!-- ## Rate limiting -->
## Rate limiting

<!-- Some routes are easy to abuse, such as a contact form that sends you an email or an API endpoint that does expensive work. To protect them, you may limit how many requests each client can make by adding a `Throttle` middleware to the route. Once a client goes over the limit, Laravel responds with a `429 Too Many Requests` until enough time has passed. For example, this route accepts up to 60 messages a minute from each client: -->
メールを送るお問い合わせフォームや高コスト処理の API は悪用されやすい場合があります。保護するには `Throttle` を付け、クライアントごとのリクエスト数を制限します。超過すると一定時間が経つまで `429 Too Many Requests` を返します。次のルートは各クライアントから毎分最大 60 件のメッセージを受け付けます。

```rust
use laravel::http::middleware::Throttle;

route.post("/messages", messages::store).middleware(Throttle::per_minute(60));
```

<!-- To learn more, including how to limit each user separately and how to choose a limit for each request, check out the [rate limiting documentation](rate-limiting.md). -->
ユーザーごとの制限やリクエストごとの上限の選択については、[rate limiting documentation](rate-limiting.md) を参照してください。

<a name="cache-headers"></a>
<!-- ## Cache headers -->
## Cache headers

<!-- Some pages look the same to every visitor, like a pricing page. To let browsers and CDNs cache a route's responses, add `CacheHeaders` to the route or a group. Its methods are the `Cache-Control` directives: `public`, `private`, `no_cache`, `no_store`, `must_revalidate`, `immutable`, `max_age`, and `s_maxage`. With `etag`, a browser that already has a response's contents gets a `304 Not Modified` without the body: -->
料金ページなど、どの訪問者にも同じ内容を表示するページがあります。ブラウザーや CDN がルートのレスポンスをキャッシュできるようにするには、ルートまたはグループに `CacheHeaders` を追加します。そのメソッドは `Cache-Control` ディレクティブに対応しており、`public`、`private`、`no_cache`、`no_store`、`must_revalidate`、`immutable`、`max_age`、`s_maxage` があります。`etag` を使うと、レスポンスの内容をすでに持っているブラウザーには、ボディなしの `304 Not Modified` が返されます。

```rust
use laravel::http::middleware::CacheHeaders;

route
    .get("/pricing", pages::pricing)
    .middleware(CacheHeaders::new().public().max_age(5.minutes()).etag());
```

<!-- `CacheHeaders` changes only successful responses to `GET` and `HEAD` requests, so error pages are never cached. -->
`CacheHeaders` は `GET` リクエストと `HEAD` リクエストに対する成功レスポンスのみを変更するため、エラーページがキャッシュされることはありません。

<!--
> [!WARNING]
> The `web` group sets cookies (including the session cookie) on its responses, and shared caches shouldn't keep a response that sets cookies. Use `public` only on routes outside the `web` group, like your API's.
-->
> [!WARNING]
> `web` グループはレスポンスに Cookie（セッション Cookie を含む）を設定します。共有キャッシュは、Cookie を設定するレスポンスを保存すべきではありません。`public` は、API のルートなど、`web` グループ外のルートでのみ使用してください。

<a name="tower-layers"></a>
<!-- ## Tower layers -->
## Tower layers

<!-- Laravel is built on Axum, so any Tower layer may be a middleware. Add the layer's crate to your `Cargo.toml`, such as `tower-http` with its `compression-gzip` feature, and wrap the layer with `layer`: -->
Laravel は Axum ベースなので、任意の Tower レイヤーをミドルウェアにできます。`compression-gzip` を有効にした `tower-http` などのクレートを `Cargo.toml` に追加し、`layer` で包みます。

```rust
use laravel::http::layer;
use tower_http::compression::CompressionLayer;

.with_middleware(|middleware, _| {
    middleware.append(layer(CompressionLayer::new()));
})
```

<!-- To remove a layer you added this way, name the layer's type: `middleware.remove::<CompressionLayer>()`. -->
この方法で追加したレイヤーを削除するには、レイヤーの型を指定します: `middleware.remove::<CompressionLayer>()`。
