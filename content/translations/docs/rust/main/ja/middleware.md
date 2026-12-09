<!-- # Middleware -->
# Middleware

<!--
- [Introduction](#introduction)
- [Defining middleware](#defining-middleware)
    - [Middleware arguments](#middleware-arguments)
    - [Middleware and responses](#middleware-and-responses)
    - [Middleware are types](#middleware-are-types)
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
- [Limits](#limits)
    - [Body size](#body-size)
    - [Timeouts](#timeouts)
- [Rate limiting](#rate-limiting)
- [Cache headers](#cache-headers)
- [Tower layers](#tower-layers)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Defining middleware](#defining-middleware)
    - [Middleware arguments](#middleware-arguments)
    - [Middleware and responses](#middleware-and-responses)
    - [Middleware are types](#middleware-are-types)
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
- [Limits](#limits)
    - [Body size](#body-size)
    - [Timeouts](#timeouts)
- [Rate limiting](#rate-limiting)
- [Cache headers](#cache-headers)
- [Tower layers](#tower-layers)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Middleware inspect and filter the HTTP requests that enter your application. For example, the `Authenticate` middleware sends guests to your login page, and lets logged-in users through to your handler. -->
ミドルウェアは、アプリケーションに入ってくる HTTP リクエストを検査し、フィルタリングします。たとえば、`Authenticate` ミドルウェアはゲストをログインページに送り、ログイン済みのユーザーはハンドラーに通します。

<!-- Each middleware wraps the rest of your application. It sees the request on the way in, may turn it away, and sees the response on the way out. Laravel's sessions, encrypted cookies, and CSRF protection are middleware too, and most applications [use them unchanged](#laravels-default-middleware). You may write your own as a single async function. -->
各ミドルウェアは、アプリケーションの残りの部分を包み込みます。入ってくるリクエストを確認し、場合によっては拒否し、出ていくレスポンスを確認します。Laravel のセッション、暗号化された Cookie、CSRF 保護もミドルウェアであり、ほとんどのアプリケーションは[use them unchanged](#laravels-default-middleware)。独自のミドルウェアを単一の非同期関数として記述できます。

<a name="defining-middleware"></a>
<!-- ## Defining middleware -->
## Defining middleware

<!-- A middleware is an async function marked with `#[middleware]`. It receives the request and `next`, the rest of the application, and returns the response. You may keep your middleware in `src/http/middleware`: -->
ミドルウェアは、`#[middleware]` が付いた非同期関数です。リクエストと、アプリケーションの残りの部分を表す `next` を受け取り、レスポンスを返します。ミドルウェアは `src/http/middleware` に配置できます。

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

<!-- If the token doesn't match, the middleware aborts with a [rendered](errors.md) `403`. Otherwise, `next.run(request)` passes the request deeper into the application. A middleware that never fails may return `Response` instead of `laravel::Result<Response>`. -->
トークンが一致しない場合、ミドルウェアは [rendered](errors.md) `403` で処理を中断します。それ以外の場合、`next.run(request)` がリクエストをアプリケーションのさらに奥へ渡します。失敗することのないミドルウェアは、`laravel::Result<Response>` の代わりに `Response` を返すことができます。

<!--
> [!NOTE]
> This example only reads a header. To read body input in middleware, [load it first](requests.md#input-in-middleware).
-->
> [!NOTE]
> この例ではヘッダーのみを読み取ります。ミドルウェアでボディの入力を読み取るには、[load it first](requests.md#input-in-middleware)。

<a name="middleware-arguments"></a>
<!-- ### Middleware arguments -->
### Middleware arguments

<!-- A middleware may ask for the same arguments a handler does: [services](container.md), [config sections](configuration.md#your-own-config-sections), [route parameters](routing.md#route-parameters), or the logged-in user. Put these arguments before `request`. This middleware logs which user made each request: -->
ミドルウェアは、ハンドラーと同じ引数を要求できます。[services](container.md)、[config sections](configuration.md#your-own-config-sections)、[route parameters](routing.md#route-parameters)、またはログイン済みのユーザーです。これらの引数は `request` の前に配置してください。このミドルウェアは、各リクエストを行ったユーザーをログに記録します。

```rust
use laravel::auth::Auth;
use laravel::http::{Next, Request, Response, middleware};

#[middleware]
pub async fn log_user(auth: Auth<User>, request: Request, next: Next) -> laravel::Result<Response> {
    if let Some(user) = auth.user().await? {
        tracing::info!(user.id = user.id, path = request.path(), "Handling request");
    }

    Ok(next.run(request).await)
}
```

<!-- Global middleware run before routing and before the session starts, so they can't ask for route parameters or the logged-in user. Attach a middleware like `log_user` to routes, or append it to the `web` group, as [Ordering](#ordering) explains. -->
グローバルミドルウェアはルーティング前かつセッション開始前に実行されるため、ルートパラメーターやログイン済みのユーザーを要求できません。[Ordering](#ordering) の説明に従って、`log_user` のようなミドルウェアをルートに割り当てるか、`web` グループの末尾に追加してください。

<a name="middleware-and-responses"></a>
<!-- ### Middleware and responses -->
### Middleware and responses

<!-- Code before `next.run` runs before your handler, and code after it runs once the response is ready. This middleware measures how long handling took, and adds a `Server-Timing` header to the response: -->
`next.run` より前のコードはハンドラーの前に実行され、その後のコードはレスポンスの準備ができてから実行されます。このミドルウェアは処理にかかった時間を計測し、レスポンスに `Server-Timing` ヘッダーを追加します:

```rust
use std::time::Instant;

use laravel::http::{HeaderValue, Next, Request, Response, middleware};

#[middleware]
pub async fn add_server_timing(request: Request, next: Next) -> laravel::Result<Response> {
    let started = Instant::now();

    let mut response = next.run(request).await;

    let timing = format!("app;dur={}", started.elapsed().as_millis());

    response.headers_mut().insert("server-timing", HeaderValue::try_from(timing)?);

    Ok(response)
}
```

<a name="middleware-are-types"></a>
<!-- ### Middleware are types -->
### Middleware are types

<!-- `#[middleware]` turns the function into a type of the same name. You attach `ensure_token_is_valid` by that name, and also [exclude](#excluding-middleware) it by that name, as in `without_middleware::<ensure_token_is_valid>()`. -->
`#[middleware]` は関数を同じ名前の型に変換します。`ensure_token_is_valid` はその名前で適用し、`without_middleware::<ensure_token_is_valid>()` のように、その名前で [exclude](#excluding-middleware) することもできます。

<!-- A middleware may also be a struct that implements the `Middleware` trait. Its `handle` method works like a `#[middleware]` function, and the struct's fields hold its settings. The framework's own middleware, such as `Throttle`, are structs, so they can offer builder methods: -->
ミドルウェアは、`Middleware` トレイトを実装する構造体にすることもできます。その `handle` メソッドは `#[middleware]` 関数と同じように動作し、構造体のフィールドに設定を保持します。`Throttle` など、フレームワーク自体のミドルウェアは構造体なので、ビルダーメソッドを提供できます:

```rust
use laravel::http::{Middleware, Next, Request, Response};

pub struct EnsureTokenIsValid {
    pub token: String,
}

impl Middleware for EnsureTokenIsValid {
    async fn handle(&self, request: Request, next: Next) -> laravel::Result<Response> {
        laravel::abort_unless(request.header("x-api-token") == Some(self.token.as_str()), 403)?;

        Ok(next.run(request).await)
    }
}
```

<a name="registering-middleware"></a>
<!-- ## Registering middleware -->
## Registering middleware

<a name="global-middleware"></a>
<!-- ### Global middleware -->
### Global middleware

<!-- To run a middleware on every HTTP request to your application, append it to the global middleware in `src/app.rs`: -->
アプリケーションへのすべての HTTP リクエストでミドルウェアを実行するには、`src/app.rs` でグローバルミドルウェアに追加します:

```rust
use crate::http::middleware::ensure_token_is_valid;

Application::configure()
    .with_middleware(|middleware, _| {
        middleware.append(ensure_token_is_valid);
    })
```

<!-- `append` adds the middleware to the end of the global middleware, and `prepend` adds it to the beginning. The closure's second argument is your application's configuration, so you may add a middleware only in some environments: -->
`append` はグローバルミドルウェアの末尾にミドルウェアを追加し、`prepend` は先頭に追加します。クロージャの第2引数はアプリケーションの設定なので、特定の環境でのみミドルウェアを追加できます:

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
ほとんどのミドルウェアは、すべてのルートではなく一部のルートに適用するものです。ルートまたは [route group](routing.md#route-groups) にミドルウェアを割り当てるには、ルートファイルで `middleware` を呼び出します:

```rust
use laravel::auth::Authenticate;

route.get("/profile", profile::show).middleware(Authenticate);

route.middleware(Authenticate).group(|route| {
    route.get("/settings", settings::show);
});
```

<!-- To assign several middleware at once, pass a tuple. They run in the order you list them: -->
複数のミドルウェアを一度に割り当てるには、タプルを渡します。ミドルウェアは指定した順序で実行されます:

```rust
use laravel::auth::{Authenticate, EnsureEmailIsVerified};

route.get("/billing", billing::show).middleware((Authenticate, EnsureEmailIsVerified));
```

<a name="middleware-groups"></a>
<!-- ### Middleware groups -->
### Middleware groups

<!-- A `MiddlewareGroup` bundles several middleware into one value. Build it in a function, and attach it anywhere middleware go: -->
`MiddlewareGroup` は複数のミドルウェアを1つの値にまとめます。関数内で構築すれば、ミドルウェアを適用できる任意の場所に適用できます:

```rust
use laravel::auth::{Authenticate, EnsureEmailIsVerified};
use laravel::http::MiddlewareGroup;

pub fn verified() -> MiddlewareGroup {
    MiddlewareGroup::new().with(Authenticate).with(EnsureEmailIsVerified)
}

pub fn routes(route: &mut Router) {
    route.prefix("/billing").middleware(verified()).group(|route| {
        // ...
    });
}
```

<!-- Laravel has two groups of its own, `web` and `api`, which run for the routes in your web and API route files. You may add to them in `src/app.rs`: -->
Laravel には独自のグループとして `web` と `api` の 2 つがあり、web と API のルートファイル内のルートに対して実行されます。`src/app.rs` でこれらにミドルウェアを追加できます。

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

<!-- To keep a group's middleware from running on one route, use `without_middleware`. It works for middleware from the `web` and `api` groups too, such as CSRF protection on a webhook: -->
グループのミドルウェアを特定のルートで実行しないようにするには、`without_middleware` を使用します。これは `web` グループと `api` グループのミドルウェアにも使えます。たとえば、Webhook の CSRF 保護を除外できます。

```rust
use laravel::http::middleware::PreventRequestForgery;

route
    .post("/webhooks/stripe", webhooks::stripe)
    .without_middleware::<PreventRequestForgery>();
```

<!-- To exclude a middleware from every route in a route group, including nested groups, call `without_middleware` before `group`: -->
ネストされたグループも含め、ルートグループ内のすべてのルートからミドルウェアを除外するには、`group` の前に `without_middleware` を呼び出します。

```rust
route.prefix("/webhooks").without_middleware::<PreventRequestForgery>().group(|route| {
    route.post("/stripe", webhooks::stripe);
    route.post("/github", webhooks::github);
});
```

<!-- `without_middleware` can't exclude global middleware, because they run before routing. To change a global middleware, [replace or remove](#customizing-the-defaults) it. -->
グローバルミドルウェアはルーティングの前に実行されるため、`without_middleware` では除外できません。グローバルミドルウェアを変更するには、そのミドルウェアを [replace or remove](#customizing-the-defaults) します。

<a name="ordering"></a>
<!-- ### Ordering -->
### Ordering

<!-- Global middleware run first, then the route file's group, `web` or `api`, then the middleware of the route's groups, outermost first, and last the route's own. Within each of these, middleware run in the order you added them, and they see the response in reverse order on the way out. -->
最初にグローバルミドルウェアが実行され、次にルートファイルのグループである `web` または `api`、続いてルートが属するグループのミドルウェアが最も外側から順に実行され、最後にルート自体のミドルウェアが実行されます。それぞれの中では、ミドルウェアは追加した順に実行され、戻りの処理では逆の順序でレスポンスを受け取ります。

<!-- Global middleware run before routing, so they also run for requests that match no route. A middleware that needs the logged-in user or the session belongs on routes, or in the `web` group, where it runs after `StartSession`. -->
グローバルミドルウェアはルーティングの前に実行されるため、どのルートにも一致しないリクエストに対しても実行されます。ログイン中のユーザーやセッションを必要とするミドルウェアは、ルートまたは `web` グループに配置し、`StartSession` の後に実行されるようにします。

<a name="middleware-parameters"></a>
<!-- ## Middleware parameters -->
## Middleware parameters

<!-- Some middleware need a value from the route that uses them, such as the role a user must have. Put these parameters after `next`. Say each `User` has a `role`: -->
ミドルウェアによっては、ユーザーが持つ必要のあるロールなど、そのミドルウェアを使用するルートからの値を必要とします。これらのパラメーターは `next` の後に配置します。各 `User` が `role` を持つとします。

```rust
use laravel::auth::Auth;
use laravel::http::{Next, Request, Response, middleware};

#[derive(Clone, Copy, PartialEq)]
pub enum Role {
    Editor,
    Admin,
}

#[middleware]
pub async fn ensure_role(auth: Auth<User>, request: Request, next: Next, role: Role) -> laravel::Result<Response> {
    let user = auth.user().await?;

    laravel::abort_unless(user.is_some_and(|user| user.role == role), 403)?;

    Ok(next.run(request).await)
}
```

<!-- Pass the parameters when you attach the middleware. `auth` comes from the request, like a handler's arguments, and `role` comes from the route: -->
ミドルウェアを割り当てるときにパラメーターを渡します。`auth` はハンドラーの引数と同様にリクエストから取得され、`role` はルートから取得されます。

```rust
route.put("/posts/{post}", posts::update).middleware(ensure_role(Role::Editor));
route.delete("/posts/{post}", posts::destroy).middleware(ensure_role(Role::Admin));
```

<!-- Each request gets its own clone of the parameters, so their types must implement `Clone`. To [exclude](#excluding-middleware) the middleware from a route, name it without its parameters: `without_middleware::<ensure_role>()`. -->
各リクエストはパラメータの独自のクローンを取得するため、パラメータの型は `Clone` を実装する必要があります。ルートからミドルウェアを [exclude](#excluding-middleware) するには、パラメータを付けずに名前を指定します: `without_middleware::<ensure_role>()`。

<a name="laravels-default-middleware"></a>
<!-- ## Laravel's default middleware -->
## Laravel's default middleware

<!-- Laravel sets up the middleware most applications need, so sessions, cookies, and CSRF protection work from the first request: -->
Laravel はほとんどのアプリケーションで必要なミドルウェアを設定するため、セッション、Cookie、CSRF 保護は最初のリクエストから機能します:

<!--
| Middleware | Where | What it does |
| --- | --- | --- |
| Trusted proxies | Before all others | Removes `X-Forwarded-*` headers unless the request came through a [trusted proxy](#trusting-proxies). |
| `TrustHosts` | Global | Rejects requests for hosts your application doesn't serve. See [Trusting hosts](#trusting-hosts). |
| `HandleCors` | Global | Answers cross-origin requests to your API. See [CORS](routing.md#cors). |
| `SpoofMethods` | Global | Lets HTML forms send `PUT`, `PATCH`, and `DELETE`. See [Form method spoofing](routing.md#form-method-spoofing). |
| `TrimStrings` | Global | Trims whitespace from string input, except passwords. |
| `ConvertEmptyStringsToNull` | Global | Turns empty string input into `null`. |
| `EncryptCookies` | `web` | Encrypts the cookies you set and decrypts them when they come back. See [Cookies](cookies.md). |
| `StartSession` | `web` | Loads the [session](session.md) before the request and saves it after. |
| `PreventRequestForgery` | `web` | Rejects cross-site requests that change state. See [CSRF protection](csrf.md). |
-->
| ミドルウェア | 場所 | 機能 |
| --- | --- | --- |
| 信頼されたプロキシ | 他のすべてのミドルウェアより前 | リクエストが [trusted proxy](#trusting-proxies) を経由していない場合、`X-Forwarded-*` ヘッダーを削除します。 |
| `TrustHosts` | グローバル | アプリケーションがサービスを提供していないホストへのリクエストを拒否します。[Trusting hosts](#trusting-hosts)を参照してください。 |
| `HandleCors` | グローバル | API へのクロスオリジンリクエストに応答します。[CORS](routing.md#cors)を参照してください。 |
| `SpoofMethods` | グローバル | HTML フォームで `PUT`、`PATCH`、`DELETE` を送信できるようにします。[Form method spoofing](routing.md#form-method-spoofing) を参照してください。 |
| `TrimStrings` | グローバル | パスワードを除き、文字列入力の前後の空白を削除します。 |
| `ConvertEmptyStringsToNull` | グローバル | 空文字列の入力を`null`に変換します。 |
| `EncryptCookies` | `web` | 設定した Cookie を暗号化し、それらが戻ってきたときに復号します。[Cookies](cookies.md)を参照してください。 |
| `StartSession` | `web` | リクエストの前に[session](session.md)を読み込み、リクエストの後に保存します。 |
| `PreventRequestForgery` | `web` | 状態を変更するクロスサイトリクエストを拒否します。[CSRF protection](csrf.md)を参照してください。 |

<a name="customizing-the-defaults"></a>
<!-- ### Customizing the defaults -->
### Customizing the defaults

<!-- You may replace a default middleware with one configured differently, or remove it. `replace` and `remove` find the middleware wherever it is, in the global middleware or the `web` and `api` groups, and a replacement keeps the original's position: -->
デフォルトのミドルウェアを異なる設定のものに置き換えたり、削除したりできます。`replace` と `remove` は、グローバルミドルウェア内でも `web` グループや `api` グループ内でも、ミドルウェアがどこにあっても見つけます。置き換えたミドルウェアは元の位置を維持します:

```rust
use laravel::http::middleware::{ConvertEmptyStringsToNull, PreventRequestForgery, TrimStrings};

.with_middleware(|middleware, _| {
    middleware.replace(PreventRequestForgery::new().except(["webhooks/*"]));
    middleware.replace(TrimStrings::except(["secret"]));
    middleware.remove::<ConvertEmptyStringsToNull>();
})
```

<!-- Your `with_middleware` closure runs after every [service provider](providers.md) adds its middleware, so it may also remove a package's middleware. -->
`with_middleware` クロージャは、すべての [service provider](providers.md) がそれぞれのミドルウェアを追加した後に実行されるため、パッケージのミドルウェアも削除できます。

<a name="trusting-proxies"></a>
<!-- ### Trusting proxies -->
### Trusting proxies

<!-- When your application runs behind a load balancer that terminates TLS, the load balancer describes the original request in `X-Forwarded-*` headers: the client's IP address, and whether it used HTTPS. Any client can send those headers, so Laravel ignores them unless the request came through a proxy you trust. Without a trusted proxy, `request.ip()` is your load balancer's address, and URLs start with `http://`. -->
TLS を終端するロードバランサーの背後でアプリケーションを実行する場合、ロードバランサーは `X-Forwarded-*` ヘッダーに元のリクエストの情報、つまりクライアントの IP アドレスと HTTPS を使用したかどうかを記述します。これらのヘッダーはどのクライアントでも送信できるため、Laravel は、信頼するプロキシを経由したリクエストでない限り、それらを無視します。信頼するプロキシがない場合、`request.ip()` はロードバランサーのアドレスになり、URL は `http://` で始まります。

<!-- List your load balancer's IP addresses or networks in `src/app.rs`: -->
ロードバランサーの IP アドレスまたはネットワークを `src/app.rs` に列挙します:

```rust
.with_middleware(|middleware, _| {
    middleware.trust_proxies(["10.0.0.0/8"]);
})
```

<!-- If you don't know your load balancer's address, you may trust every proxy with `"*"`. The client's IP address is then the first one in `X-Forwarded-For`. -->
ロードバランサーのアドレスがわからない場合は、`"*"` を使ってすべてのプロキシを信頼できます。その場合、クライアントの IP アドレスは `X-Forwarded-For` の最初のアドレスになります。

<!--
> [!WARNING]
> Trust `"*"` only when your load balancer replaces any `X-Forwarded-For` header the client sent. Otherwise, the first address is whatever the client claims.
-->
> [!WARNING]
> ロードバランサーが、クライアントの送信したすべての `X-Forwarded-For` ヘッダーを置き換える場合にのみ、`"*"` を信頼してください。そうでなければ、最初のアドレスはクライアントが申告した任意のアドレスになります。

<!-- On [Laravel Cloud](https://cloud.laravel.com), you don't need to configure anything. Unless you list proxies yourself, Laravel trusts every proxy there. -->
[Laravel Cloud](https://cloud.laravel.com) では、何も設定する必要はありません。自分でプロキシを列挙しない限り、Laravel はそこでのすべてのプロキシを信頼します。

<a name="trusting-hosts"></a>
<!-- ### Trusting hosts -->
### Trusting hosts

<!-- Laravel builds absolute URLs, such as password reset links, from the request's host, so a forged `Host` header could point those links at another site. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, and other hosts get a `400 Bad Request`. In the `local` and `testing` environments, it doesn't check hosts. -->
Laravel は、パスワードリセットリンクなどの絶対 URL をリクエストのホストから構築するため、`Host` ヘッダーが偽造されると、それらのリンクが別のサイトを指す可能性があります。本番環境では、Laravel は `APP_URL` に含まれるホストとそのサブドメインへのリクエストにのみ応答し、その他のホストには `400 Bad Request` を返します。`local` 環境と `testing` 環境では、ホストをチェックしません。

<!-- If your application also serves other hosts, list them. The list replaces the default, so include your `APP_URL`'s host too. `*.example.com` means every subdomain of `example.com`, but not `example.com` itself: -->
アプリケーションがほかのホストでもリクエストを受け付ける場合は、それらをリストに指定してください。このリストはデフォルトの設定を置き換えるため、`APP_URL` のホストも含めてください。`*.example.com` は `example.com` のすべてのサブドメインを意味しますが、`example.com` 自体は含みません:

```rust
.with_middleware(|middleware, _| {
    middleware.trust_hosts(["example.com", "*.example.com", "example.org"]);
})
```

<a name="limits"></a>
<!-- ## Limits -->
## Limits

<!-- Every route limits how large a request's body may be, and how long handling the request may take. The defaults suit most routes. Raise them on the routes that need more, such as an upload or an export. Each limit is a middleware that you may set globally, on a group, or on a single route, and the one closest to the route wins. -->
すべてのルートには、リクエストボディのサイズとリクエストの処理時間に制限があります。デフォルト値はほとんどのルートに適しています。アップロードやエクスポートなど、より大きな値が必要なルートでは上限を引き上げてください。各制限はミドルウェアであり、グローバル、グループ、または個別のルートに設定できます。ルートに最も近い設定が優先されます。

<a name="body-size"></a>
<!-- ### Body size -->
### Body size

<!-- A body read into memory, such as JSON or a form, may be up to 2 MB. A multipart form, whose files stream to disk, may be up to 16 MB. A larger body gets a `413 Content Too Large` response before the route's middleware and handler run, even when nothing reads it. A form may also have at most 1,000 fields and upload at most 20 files, which you may raise with `SERVER_MAX_INPUT_VARS` and `SERVER_MAX_FILE_UPLOADS`. -->
JSON やフォームなど、メモリに読み込まれるボディの上限は 2 MB です。ファイルがディスクにストリーミングされるマルチパートフォームの上限は 16 MB です。これを超えるボディには、ボディが一切読み込まれない場合でも、ルートのミドルウェアとハンドラーが実行される前に `413 Content Too Large` レスポンスが返されます。また、フォームには最大 1,000 個のフィールドを含めることができ、最大 20 個のファイルをアップロードできます。これらの上限は `SERVER_MAX_INPUT_VARS` と `SERVER_MAX_FILE_UPLOADS` で引き上げることができます。

<!-- `LimitBody` sets the limit for bodies read into memory, and `LimitUploads` sets the limit for multipart forms: -->
`LimitBody` はメモリに読み込まれるボディの上限を設定し、`LimitUploads` はマルチパートフォームの上限を設定します:

```rust
use laravel::http::middleware::{LimitBody, LimitUploads};

route.post("/videos", videos::store).middleware(LimitUploads::megabytes(500));
route.post("/imports", imports::store).middleware(LimitBody::megabytes(10));
```

<!-- Both have `bytes(..)` for an exact size, and `none()` to remove the limit, such as for a route that streams its body itself. To change the limits for every route, append them to the global middleware in `src/app.rs`: -->
どちらにも、正確なサイズを指定する `bytes(..)` と、制限を解除する `none()` があります。制限の解除は、ボディを自身でストリーミングするルートなどに使用できます。すべてのルートの制限を変更するには、`src/app.rs` のグローバルミドルウェアにこれらを追加してください:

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

<!-- `Timeout::none()` removes the limit, such as for a long poll. The timeout stops once your handler returns, so a [streamed response](responses.md#streamed-responses) may keep streaming past it. -->
`Timeout::none()` は制限を解除し、ロングポーリングなどに使用できます。タイムアウトの計測はハンドラーが戻ると終了するため、[streamed response](responses.md#streamed-responses) は制限時間を超えてストリーミングを続けることができます。

<a name="rate-limiting"></a>
<!-- ## Rate limiting -->
## Rate limiting

<!-- To limit how many requests each client may make to a route, add a `Throttle`. Requests over the limit get a `429 Too Many Requests`: -->
各クライアントがルートに送信できるリクエスト数を制限するには、`Throttle` を追加してください。上限を超えるリクエストには `429 Too Many Requests` が返されます:

```rust
use laravel::http::middleware::Throttle;
use laravel::rate_limit::Limit;

route.post("/messages", messages::store).middleware(Throttle::new(Limit::per_minute(60)));
```

<!-- [Rate limiting](rate-limiting.md) covers who a throttle counts, several limits, and limits chosen for each request. -->
[Rate limiting](rate-limiting.md)では、スロットリングのカウント対象、複数の制限、リクエストごとに選択される制限について説明しています。

<a name="cache-headers"></a>
<!-- ## Cache headers -->
## Cache headers

<!-- Some pages look the same to every visitor, such as a pricing page. To let browsers and CDNs cache a route's responses, add `CacheHeaders` to the route or a group. Its methods are the `Cache-Control` directives: `public`, `private`, `no_cache`, `no_store`, `must_revalidate`, `immutable`, `max_age`, and `s_maxage`. With `etag`, a browser that already has a response's contents gets a `304 Not Modified` without the body: -->
料金ページのように、どの訪問者にも同じ内容を表示するページがあります。ブラウザーやCDNがルートのレスポンスをキャッシュできるようにするには、ルートまたはグループに`CacheHeaders`を追加します。そのメソッドは、`Cache-Control`ディレクティブに対応しています。`public`、`private`、`no_cache`、`no_store`、`must_revalidate`、`immutable`、`max_age`、`s_maxage`です。`etag`を使用すると、レスポンスの内容をすでに保持しているブラウザーは、本文のない`304 Not Modified`を受け取ります。

```rust
use laravel::http::middleware::CacheHeaders;

route
    .get("/pricing", pages::pricing)
    .middleware(CacheHeaders::new().public().max_age(5.minutes()).etag());
```

<!-- `CacheHeaders` changes only successful responses to `GET` and `HEAD` requests, so error pages are never cached. -->
`CacheHeaders`が変更するのは、`GET`リクエストと`HEAD`リクエストに対する成功レスポンスだけなので、エラーページがキャッシュされることはありません。

<!--
> [!WARNING]
> The `web` group sets cookies, such as the session cookie, on its responses, and shared caches shouldn't keep a response that sets cookies. Use `public` only on routes outside the `web` group, such as your API's.
-->
> [!WARNING]
> `web`グループは、レスポンスにセッションCookieなどのCookieを設定します。共有キャッシュは、Cookieを設定するレスポンスを保持すべきではありません。`public`は、APIのルートなど、`web`グループの外にあるルートでのみ使用してください。

<a name="tower-layers"></a>
<!-- ## Tower layers -->
## Tower layers

<!-- Laravel is built on Axum, so any Tower layer may be a middleware. Add the layer's crate to your `Cargo.toml`, such as `tower-http` with its `compression-gzip` feature, and wrap the layer with `layer`: -->
LaravelはAxum上に構築されているため、どのTowerレイヤーもミドルウェアとして使用できます。`compression-gzip`機能を有効にした`tower-http`など、レイヤーのクレートを`Cargo.toml`に追加し、`layer`でレイヤーをラップします。

```rust
use laravel::http::layer;
use tower_http::compression::CompressionLayer;

.with_middleware(|middleware, _| {
    middleware.append(layer(CompressionLayer::new()));
})
```

<!-- A wrapped layer keeps its own type, so `middleware.remove::<CompressionLayer>()` removes it. -->
ラップされたレイヤーは自身の型を保持するため、`middleware.remove::<CompressionLayer>()`で削除できます。
