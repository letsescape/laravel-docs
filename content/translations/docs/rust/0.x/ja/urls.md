<!-- # URL Generation -->
# URL Generation

- [Introduction](#introduction)
- [Configuration](#configuration)
- [URLs for routes](#urls-for-routes)
    - [Route parameters](#route-parameters)
    - [Domain parameters](#domain-parameters)
    - [Models and your own types](#models-and-your-own-types)
- [URLs for paths](#urls-for-paths)
    - [Package assets](#package-assets)
- [The current URL](#the-current-url)
- [Signed URLs](#signed-urls)
    - [Validating signed route requests](#validating-signed-route-requests)
    - [Responding to invalid signed routes](#responding-to-invalid-signed-routes)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- The `laravel::url` module provides helpers for generating absolute URLs to your application's routes, paths, and package assets. For example, when you build an API response that links to a post's comments, or send a customer an email with an unsubscribe link, `laravel::url` builds the full URL using the right scheme and host. -->
`laravel::url` モジュールは、アプリケーションのルート、パス、パッケージアセットへの絶対URLを生成するヘルパを提供します。たとえば、投稿のコメントへのリンクを含むAPIレスポンスを作成するときや、配信停止リンクを含むメールを顧客へ送信するときに、`laravel::url` は適切なスキームとホストを使用して完全なURLを構築します。

<!-- You may also generate signed URLs that protect route and query parameters from tampering, or expire automatically after a period of time. -->
ルートやクエリパラメータの改ざんを防ぐ署名付きURLや、一定時間後に自動的に期限切れになるURLも生成できます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- During an HTTP request, generated URLs use the scheme and host that the request arrived with. Outside of a request, such as in a [queued job](queues.md) or a [console command](console.md), Laravel uses the `APP_URL` environment variable instead. Make sure to set `APP_URL` to your application's public URL in production so links sent from background jobs don't point to `http://localhost`: -->
HTTPリクエスト中に生成されるURLは、そのリクエストのスキームとホストを使用します。[queued job](queues.md) や [console command](console.md) など、リクエストの外側では代わりに `APP_URL` 環境変数を使用します。本番環境では、バックグラウンドジョブから送るリンクが `http://localhost` を指さないように、`APP_URL` をアプリケーションの公開URLに設定してください。

```ini
APP_URL=https://example.com
```

<a name="urls-for-routes"></a>
<!-- ## URLs for routes -->
## URLs for routes

<!-- You may generate a URL to any of your application's routes by passing its handler function to `route!` (available in the [prelude](prelude.md)). Because links reference the handler directly, every generated URL updates automatically if you change the route's URI, and renaming or removing a handler produces a compile-time error instead of a broken link. -->
ハンドラー関数を [prelude](prelude.md) で利用できる `route!` に渡すと、アプリケーションの任意のルートへのURLを生成できます。リンクはハンドラーを直接参照するため、ルートのURIを変更すると生成されるすべてのURLが自動的に更新されます。ハンドラーの名前を変更したり削除したりすると、リンク切れになる代わりにコンパイル時エラーが発生します。

<!-- For example, given a route registered as `route.get("/users/{user}", users::show)`, you may generate the URL for user `1` like this: -->
たとえば、`route.get("/users/{user}", users::show)` として登録したルートがある場合、ユーザー `1` のURLを次のように生成できます。

```rust
use laravel::prelude::*;

let url = route!(users::show, 1)?; // "http://example.com/users/1"
```

<!-- `route!` returns a `laravel::Result` because the handler might not be registered on a route, or a required parameter might be missing. In a handler, `?` turns that failure into an [error](errors.md) response. When you need a function rather than a macro, such as inside generic code, call `url::route(handler, params)` directly. -->
ハンドラーがルートに登録されていなかったり、必須パラメータが欠けていたりする可能性があるため、`route!` は `laravel::Result` を返します。ハンドラー内では `?` がこの失敗を [error](errors.md) レスポンスに変換します。ジェネリックなコード内などでマクロの代わりに関数が必要な場合は、`url::route(handler, params)` を直接呼び出してください。

<!-- In a template, pass the handler's path as a string instead, such as `{{ route("users::show", user) }}`. To learn more about generating links in views, check out the templates guide's section on [URLs](templates.md#urls). If you'd like to redirect the user to a route from a handler, return [`redirect!`](responses.md#redirecting-to-routes), which accepts the same parameters. -->
テンプレートでは、`{{ route("users::show", user) }}` のようにハンドラーのパスを文字列として渡します。ビューでのリンク生成については、テンプレートガイドの [URLs](templates.md#urls) を参照してください。ハンドラーからルートへリダイレクトするには、同じパラメータを受け取る [`redirect!`](responses.md#redirecting-to-routes) を返します。

<a name="route-parameters"></a>
<!-- ### Route parameters -->
### Route parameters

<!-- When a route has no parameters, pass its handler alone. For routes with `{placeholders}`, pass positional arguments in order: -->
ルートにパラメータがない場合はハンドラーだけを渡します。`{placeholders}` があるルートには、位置引数を順番に渡してください。

```rust
route!(home::show)?;           // "http://example.com"
route!(users::show, 1)?;       // "http://example.com/users/1"
route!(comments::show, 1, 2)?; // "http://example.com/posts/1/comments/2"
```

<!-- You may also pass parameters by name with `key = value`. Named parameters may mix models, numbers, and strings in the same call, and any named parameter that doesn't match a route placeholder is appended to the URL's query string: -->
`key = value` を使ってパラメータを名前で渡すこともできます。名前付きパラメータでは、1回の呼び出しにモデル、数値、文字列を混在させられます。ルートのプレースホルダーに一致しない名前付きパラメータは、URLのクエリ文字列に追加されます。

```rust
// "http://example.com/users?page=2"
route!(users::index, page = 2)?;

// "http://example.com/users/1?tab=posts"
route!(users::show, user = 1, tab = "posts")?;
```

<!-- For query parameter names that aren't Rust identifiers, quote the key, such as `route!(users::index, "utm-source" = "newsletter")?`. -->
Rustの識別子として使えないクエリパラメータ名は、`route!(users::index, "utm-source" = "newsletter")?` のようにキーを引用符で囲んでください。

<!-- To omit trailing [optional parameters](routing.md#optional-parameters), leave them out or pass `None`. Passing `None` lets you forward `Option` values that your handler received directly to `route!`. For a route at `/archive/{year?}/{month?}`: -->
末尾の [optional parameters](routing.md#optional-parameters) を省略するには、渡さないか `None` を渡します。`None` を渡せるため、ハンドラーが受け取った `Option` 値をそのまま `route!` に渡せます。`/archive/{year?}/{month?}` というルートの場合は次のようになります。

```rust
route!(archive::show)?;                 // "http://example.com/archive"
route!(archive::show, 2026, 10)?;       // "http://example.com/archive/2026/10"
route!(archive::show, 2026, None::<u8>)?; // "http://example.com/archive/2026"
```

<a name="domain-parameters"></a>
<!-- ### Domain parameters -->
### Domain parameters

<!-- When a route is defined inside a [domain group](routing.md#domain-routing), `route!` builds the URL's host from that domain. You must always pass the domain's parameters explicitly, because Laravel never infers them from the current request. Positional parameters fill the domain placeholders first, followed by the path placeholders. -->
[domain group](routing.md#domain-routing) 内で定義したルートでは、`route!` がそのドメインからURLのホストを構築します。Laravelは現在のリクエストからドメインパラメータを推測しないため、必ず明示的に渡す必要があります。位置パラメータはドメインのプレースホルダーを先に埋め、その後にパスのプレースホルダーを埋めます。

<!-- For example, given a route at `/users/{user}` inside a `{account}.example.com` group: -->
たとえば、`{account}.example.com` グループ内に `/users/{user}` ルートがある場合は次のようになります。

```rust
// "http://acme.example.com/users/42"
route!(users::show, "acme", 42)?;

// "http://acme.example.com/users/42"
route!(users::show, account = "acme", user = 42)?;
```

<a name="models-and-your-own-types"></a>
<!-- ### Models and your own types -->
### Models and your own types

<!-- Since you'll often generate links for a [model](models.md), you may pass a reference to the model itself as a route parameter. Laravel automatically extracts the model's primary key, its custom `route_key`, or the specific column named in the route's placeholder (such as `slug` for `{post:slug}`). -->
[model](models.md) へのリンクは頻繁に生成するため、モデル自体への参照をルートパラメータとして渡せます。Laravelはモデルの主キー、カスタム `route_key`、またはルートのプレースホルダーに指定した列（`{post:slug}` の `slug` など）を自動的に取り出します。

<!-- For example, this API handler returns a post along with the URL to its comments: -->
たとえば、このAPIハンドラーは投稿と、そのコメントへのURLを返します。

```rust
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::models::Post;

pub async fn show(post: Post) -> laravel::Result<Json<Value>> {
    Ok(Json(json!({
        "title": post.title,
        // "http://example.com/posts/42/comments"
        "comments_url": route!(comments::index, &post)?,
    })))
}
```

<!-- Strings, integers, UUIDs, and ULIDs all work as route parameters out of the box. If you'd like to pass a custom type of your own, such as an enum, implement the `RouteParam` trait: -->
文字列、整数、UUID、ULIDは、すべて追加設定なしでルートパラメータとして使用できます。列挙型などの独自の型を渡すには、`RouteParam` トレイトを実装してください。

```rust
use laravel::prelude::*;
use laravel::url::RouteParam;

pub enum Category {
    Engineering,
    Design,
    Product,
}

impl RouteParam for Category {
    fn to_route_param(&self) -> String {
        match self {
            Self::Engineering => "engineering",
            Self::Design => "design",
            Self::Product => "product",
        }
        .to_owned()
    }
}

// "http://example.com/articles/engineering"
let url = route!(articles::by_category, Category::Engineering)?;
```

<a name="urls-for-paths"></a>
<!-- ## URLs for paths -->
## URLs for paths

<!-- Sometimes you need an absolute URL for a path that isn't backed by a route handler, such as a static file in your `public` directory. Pass the path to `url::to`, and Laravel prepends your application's scheme and host. If you pass a full URL such as `https://laravel.com`, `url::to` returns it unchanged: -->
`public` ディレクトリの静的ファイルなど、ルートハンドラーを持たないパスへの絶対URLが必要な場合もあります。そのパスを `url::to` に渡すと、Laravelがアプリケーションのスキームとホストを先頭に付けます。`https://laravel.com` のような完全なURLを渡した場合、`url::to` はそのまま返します。

```rust
use laravel::url;

let url = url::to("/about"); // "http://example.com/about"
```

<a name="package-assets"></a>
<!-- ### Package assets -->
### Package assets

<!-- A [package](packages.md#assets) may serve its own CSS, JavaScript, and images. To generate the URL for one of those files, call `url::vendor_asset` with the package's asset namespace and the file's path. Laravel appends a hash of the file to the query string so browsers automatically fetch a fresh copy whenever the file changes: -->
[package](packages.md#assets) は独自のCSS、JavaScript、画像を配信できます。これらのファイルのURLを生成するには、パッケージのアセット名前空間とファイルのパスを渡して `url::vendor_asset` を呼び出します。Laravelはファイルのハッシュをクエリ文字列に追加するため、ファイルが変更されるたびにブラウザが新しい内容を自動的に取得します。

```rust
// "http://example.com/vendor/inspire/inspire.css?id=34b6aba934cd2bfe"
let url = url::vendor_asset("inspire", "inspire.css");
```

<a name="the-current-url"></a>
<!-- ## The current URL -->
## The current URL

<!-- To read the URL of the incoming request in a handler, call `url` or `full_url` on the `Request`. To read the last page the user visited, call `previous_url` on the [session](session.md): -->
ハンドラーで受信したリクエストのURLを取得するには、`Request` の `url` または `full_url` を呼び出します。ユーザーが最後に訪問したページを取得するには、[session](session.md) の `previous_url` を呼び出してください。

```rust
use laravel::prelude::*;

pub async fn show(request: Request) -> laravel::Result<String> {
    let current = request.url();                       // "http://example.com/users"
    let with_query = request.full_url();               // "http://example.com/users?page=2"
    let previous = request.session()?.previous_url();  // Some("http://example.com/dashboard")

    // ...
}
```

<!-- To learn more about building a link to the current page with query parameters added or removed, check out the requests guide's section on [request path, host, and method](requests.md#request-path-host-and-method). -->
現在のページへのリンクにクエリパラメータを追加または削除する方法は、リクエストガイドの [request path, host, and method](requests.md#request-path-host-and-method) を参照してください。

<a name="signed-urls"></a>
<!-- ## Signed URLs -->
## Signed URLs

<!-- Some links act on the user's behalf without asking them to log in, such as an unsubscribe link in a newsletter. Because the route is publicly accessible, you need to verify that nobody tampered with the user ID or other parameters in the URL. A signed URL appends a cryptographic `signature` hash to the query string so Laravel can detect if any part of the URL has been modified. -->
ニュースレターの配信停止リンクなど、ログインを求めずにユーザーの代わりに操作するリンクもあります。このようなルートには誰でもアクセスできるため、URL内のユーザーIDやその他のパラメータが改ざんされていないことを検証する必要があります。署名付きURLはクエリ文字列に暗号学的な `signature` ハッシュを追加し、URLの一部が変更された場合にLaravelが検出できるようにします。

<!-- To create a signed URL to a route, call `url::signed_route`, which accepts the same parameters as `url::route`: -->
ルートへの署名付きURLを生成するには、`url::route` と同じパラメータを受け取る `url::signed_route` を呼び出します。

```rust
use laravel::url;

// "http://example.com/unsubscribe/1?signature=…"
let url = url::signed_route(newsletter::unsubscribe, 1)?;
```

<!-- If the link should expire after a period of time, such as a temporary invoice download, use `url::temporary_signed_route`. Pass a duration from now (such as `30.minutes()`) or a specific [moment](time.md) when the link should stop working: -->
一時的な請求書ダウンロードなど、一定時間後にリンクを失効させるには `url::temporary_signed_route` を使用します。現在からの期間（`30.minutes()` など）、またはリンクを失効させる具体的な [moment](time.md) を渡してください。

```rust
use laravel::prelude::*;
use laravel::url;

let url = url::temporary_signed_route(invoices::download, 30.minutes(), 42)?;
```

<!-- Laravel signs URLs using your application's `APP_KEY`, so signing fails if `APP_KEY` isn't set. Signed URLs also reserve the `signature` and `expires` query parameters, so avoid using those names for your own route or query parameters. -->
Laravelはアプリケーションの `APP_KEY` でURLに署名するため、`APP_KEY` が未設定の場合は署名に失敗します。また、署名付きURLでは `signature` と `expires` のクエリパラメータが予約されているため、独自のルートやクエリパラメータにはこれらの名前を使用しないでください。

<a name="validating-signed-route-requests"></a>
<!-- ### Validating signed route requests -->
### Validating signed route requests

<!-- To reject requests without a valid signature, assign the `ValidateSignature` [middleware](middleware.md#assigning-middleware-to-routes) to the route in your route file. It responds with a `403` when the signature is missing, invalid, or expired: -->
有効な署名のないリクエストを拒否するには、ルートファイルでそのルートに `ValidateSignature` [middleware](middleware.md#assigning-middleware-to-routes) を割り当てます。署名が存在しない、無効、または期限切れの場合は `403` を返します。

```rust
use laravel::http::middleware::ValidateSignature;

route
    .get("/unsubscribe/{user}", newsletter::unsubscribe)
    .middleware(ValidateSignature);
```

<!-- If you'd rather verify the signature manually inside a handler, call `has_valid_signature` on the `Request`: -->
ハンドラー内で署名を手動検証する場合は、`Request` の `has_valid_signature` を呼び出してください。

```rust
use laravel::prelude::*;

pub async fn unsubscribe(request: Request) -> laravel::Result<Redirect> {
    laravel::abort_unless(request.has_valid_signature(), 403)?;

    // Unsubscribe the user...

    Ok(Redirect::to("/"))
}
```

> [!WARNING]
> 署名が対象とするのはURLであり、リクエストボディは対象外です。署名された値はルートパラメータから、または [`Query<T>`](requests.md#query-string-input) や `request.query()` を使ってクエリ文字列から取得してください。`Valid<T>` や `request.parse()` からは決して取得しないでください。

<!-- Some email providers automatically append tracking parameters, such as `utm_source`, to links in outgoing emails, which invalidates the signature. To allow specific query parameters on a single route, pass them to `ValidateSignature::ignore(...)`: -->
メールプロバイダによっては、送信メールのリンクに `utm_source` などの追跡パラメータを自動追加し、署名を無効にしてしまう場合があります。1つのルートで特定のクエリパラメータを許可するには、`ValidateSignature::ignore(...)` に渡してください。

```rust
route
    .get("/unsubscribe/{user}", newsletter::unsubscribe)
    .middleware(ValidateSignature::ignore(["utm_source", "utm_campaign"]));
```

<!-- To ignore tracking parameters on every signed URL across your application, list them in the `APP_SIGNED_URL_IGNORE` environment variable instead. `request.has_valid_signature()` ignores these parameters as well: -->
アプリケーション全体の署名付きURLで追跡パラメータを無視するには、`APP_SIGNED_URL_IGNORE` 環境変数に列挙します。`request.has_valid_signature()` もこれらのパラメータを無視します。

```ini
APP_SIGNED_URL_IGNORE=utm_source,utm_campaign,fbclid
```

<!-- Because ignored parameters aren't covered by the signature, anyone can modify them, so never trust their values. -->
無視したパラメータは署名の対象外で誰でも変更できるため、その値は決して信頼しないでください。

<!-- If your application runs behind a load balancer that terminates TLS, [trust the load balancer](middleware.md#trusting-proxies). Otherwise every request appears to arrive over `http`, and a URL signed for `https` fails its signature check. -->
TLSを終端するロードバランサーの背後でアプリケーションを実行する場合は、[trust the load balancer](middleware.md#trusting-proxies) の設定を行ってください。そうしないと、すべてのリクエストが `http` 経由で到着したように見え、`https` 用に署名したURLの検証に失敗します。

<a name="responding-to-invalid-signed-routes"></a>
<!-- ### Responding to invalid signed routes -->
### Responding to invalid signed routes

<!-- When someone opens a signed link that has expired or been modified, Laravel responds with a generic `403` error page. The underlying error is an `InvalidSignature`, which distinguishes between `InvalidSignature::Expired` for a temporary link that has run out and `InvalidSignature::Incorrect` for a missing or invalid signature. -->
期限切れ、または変更された署名付きリンクを開くと、Laravelは一般的な `403` エラーページを返します。内部のエラーは `InvalidSignature` で、期限切れの一時リンクを示す `InvalidSignature::Expired` と、署名が存在しないか無効なことを示す `InvalidSignature::Incorrect` を区別します。

<!-- To render a custom response, such as offering to send a fresh link when one expires, register an error [renderer](errors.md#rendering-errors) in `src/app.rs`: -->
リンクの期限が切れたときに新しいリンクの送信を案内するなど、独自のレスポンスを描画するには、`src/app.rs` にエラーの [renderer](errors.md#rendering-errors) を登録してください。

```rust
use laravel::url::InvalidSignature;

.with_errors(|errors, _| {
    errors.render(|invalid: &InvalidSignature, _request, status| {
        if *invalid == InvalidSignature::Expired {
            return Some((status, "This link has expired. Please request a new one."));
        }

        None
    });
})
```
