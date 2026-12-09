<!-- # URL Generation -->
# URL Generation

<!--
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
-->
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

<!-- Your application links to itself all the time: a "View post" link in a template, a `Location` header in an API response, an unsubscribe link in an email, a redirect after a form submission. The `laravel::url` module builds these links as absolute URLs. -->
アプリケーションでは、テンプレート内の「投稿を表示」リンク、APIレスポンスの`Location`ヘッダー、メール内の配信停止リンク、フォーム送信後のリダイレクトなど、自身へのリンクを頻繁に使用します。`laravel::url`モジュールは、これらのリンクを絶対URLとして構築します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- During a request, URLs start with the scheme and host the request arrived with. A [queued job](queues.md) or a [console command](console.md) has no request, so its URLs start with `APP_URL` instead. Set it to your application's public URL, or the links in emails that your jobs send point to `http://localhost`: -->
リクエストの処理中は、URLは受信したリクエストのスキームとホストで始まります。[queued job](queues.md)や[console command](console.md)にはリクエストがないため、URLは代わりに`APP_URL`で始まります。これをアプリケーションの公開URLに設定してください。そうしないと、ジョブが送信するメール内のリンクは`http://localhost`を指します。

```ini
APP_URL=https://example.com
```

<a name="urls-for-routes"></a>
<!-- ## URLs for routes -->
## URLs for routes

<!-- Routes in Laravel don't have names. Instead, you generate a route's URL from its handler with `url::route`. When you change the route's URI, every link follows it, and when you rename or remove the handler, every link to it fails to compile. For a route registered as `route.get("/users/{user}", users::show)`, a handler may link to user `1` like this: -->
Laravelのルートには名前がありません。代わりに、`url::route`を使ってハンドラーからルートのURLを生成します。ルートのURIを変更すると、すべてのリンクがその変更に追従し、ハンドラーの名前を変更したり削除したりすると、そのハンドラーへのすべてのリンクがコンパイルに失敗します。`route.get("/users/{user}", users::show)`として登録されたルートの場合、ハンドラーから次のようにユーザー`1`へのリンクを生成できます。

```rust
use laravel::url;

let url = url::route(users::show, 1)?; // "http://example.com/users/1"
```

<!-- `route` returns a `laravel::Result`, because the handler might not handle any route, or a parameter might be missing. In a handler, `?` turns the failure into an [error](errors.md) response. -->
ハンドラーがどのルートも処理しない場合や、パラメーターが不足している場合があるため、`route`は`laravel::Result`を返します。ハンドラー内では、`?`が失敗を[error](errors.md)レスポンスに変換します。

<!-- Templates can't name a Rust function, so they name the handler's path instead: `{{ route("users::show", user) }}`. See [Templates](templates.md#urls). To redirect to a route, return [`Redirect::route`](responses.md#redirecting-to-routes), which takes the same parameters. -->
テンプレートではRustの関数を名前で指定できないため、代わりにハンドラーのパスを指定します：`{{ route("users::show", user) }}`。[Templates](templates.md#urls)を参照してください。ルートにリダイレクトするには、同じパラメーターを受け取る[`Redirect::route`](responses.md#redirecting-to-routes)を返します。

<a name="route-parameters"></a>
<!-- ### Route parameters -->
### Route parameters

<!-- Parameters fill the route's `{placeholders}` in order. Pass a single value, a tuple of values, or `()` when the route has none. You may also pass parameters by name, and any named parameter that doesn't match a placeholder goes into the query string: -->
パラメーターは、ルートの`{placeholders}`を順番に埋めます。単一の値、値のタプル、またはルートにパラメーターがない場合は`()`を渡します。パラメーターを名前で渡すこともでき、プレースホルダーに一致しない名前付きパラメーターはクエリ文字列に入ります。

```rust
url::route(home::show, ())?;                                 // "http://example.com"
url::route(users::show, 1)?;                                 // "http://example.com/users/1"
url::route(comments::show, (1, 2))?;                         // "http://example.com/posts/1/comments/2"
url::route(users::index, [("page", 2)])?;                    // "http://example.com/users?page=2"
url::route(users::show, [("user", "1"), ("tab", "posts")])?; // "http://example.com/users/1?tab=posts"
```

<!-- To leave out trailing [optional parameters](routing.md#optional-parameters), don't pass them. A `None` leaves out its parameter too, so you may pass along the `Option` values your handler received. For a route at `/archive/{year?}/{month?}`: -->
末尾の[optional parameters](routing.md#optional-parameters)を省略するには、それらを渡さないようにします。`None`もそのパラメーターを省略するため、ハンドラーが受け取った`Option`の値をそのまま渡せます。`/archive/{year?}/{month?}`にあるルートの場合：

```rust
url::route(archive::show, ())?;                 // "http://example.com/archive"
url::route(archive::show, (2026, 10))?;         // "http://example.com/archive/2026/10"
url::route(archive::show, (2026, None::<u8>))?; // "http://example.com/archive/2026"
```

<a name="domain-parameters"></a>
<!-- ### Domain parameters -->
### Domain parameters

<!-- A route in a [domain group](routing.md#domain-routing) takes the URL's host from its domain. Always pass the domain's parameters, because Laravel never takes them from the current request. Positional parameters fill the domain first, then the path. For a route at `/users/{user}` in a `{account}.example.com` group: -->
[domain group](routing.md#domain-routing)内のルートは、そのドメインから URL のホストを取得します。Laravel はドメインのパラメータを現在のリクエストから取得することはないため、必ず渡してください。位置指定パラメータは、まずドメインに、次にパスに割り当てられます。`{account}.example.com`グループ内の`/users/{user}`にあるルートの場合:

```rust
url::route(users::show, ("acme", 42))?;                          // "http://acme.example.com/users/42"
url::route(users::show, [("account", "acme"), ("user", "42")])?; // "http://acme.example.com/users/42"
```

<a name="models-and-your-own-types"></a>
<!-- ### Models and your own types -->
### Models and your own types

<!-- You'll often link to a [model](models.md), so you may pass the model itself. It fills the parameter with its key, with the field its `route_key` names, or with the field the placeholder names, such as the slug for `{post:slug}`. This API handler returns a post with a link to its comments: -->
[model](models.md)へのリンクを作成することはよくあるため、モデル自体を渡すことができます。そのキー、`route_key`で指定されたフィールド、または`{post:slug}`の slug のようにプレースホルダーで指定されたフィールドの値が、パラメータに設定されます。この API ハンドラーは、コメントへのリンクを含む投稿を返します:

```rust
use laravel::prelude::*;
use laravel::url;

pub async fn show(post: Post) -> laravel::Result<Json<serde_json::Value>> {
    Ok(Json(json!({
        "title": post.title,
        "comments_url": url::route(comments::index, &post)?, // "http://example.com/posts/42/comments"
    })))
}
```

<!-- Strings, integers, UUIDs, and ULIDs work as parameters too. To pass another type of your own, implement `RouteParam`: -->
文字列、整数、UUID、ULID もパラメータとして使用できます。独自の別の型を渡すには、`RouteParam`を実装してください:

```rust
use laravel::url::{self, RouteParam};

pub struct Slug(pub String);

impl RouteParam for Slug {
    fn to_route_param(&self) -> String {
        self.0.clone()
    }
}

let url = url::route(posts::show, &Slug("hello-world".to_owned()))?; // "http://example.com/posts/hello-world"
```

<a name="urls-for-paths"></a>
<!-- ## URLs for paths -->
## URLs for paths

<!-- For a page that isn't a route of yours, such as a static file, `url::to` turns a path into an absolute URL. A full URL, such as `https://laravel.com`, comes back unchanged: -->
静的ファイルなど、自分のルートではないページの場合、`url::to`はパスを絶対 URL に変換します。`https://laravel.com`のような完全な URL は、そのまま返されます:

```rust
use laravel::url;

let url = url::to("/about"); // "http://example.com/about"
```

<a name="package-assets"></a>
<!-- ### Package assets -->
### Package assets

<!-- A [package](packages.md#assets) may serve its own CSS, JavaScript, and images. `vendor_asset` generates the URL of one of those files, with a hash of the file in the query string. The URL changes whenever the file does, so browsers never use a stale copy: -->
[package](packages.md#assets)は、独自の CSS、JavaScript、画像を配信できます。`vendor_asset`は、これらのファイルのいずれかの URL を生成し、クエリ文字列にファイルのハッシュを含めます。ファイルが変更されるたびに URL も変わるため、ブラウザーが古いコピーを使用することはありません:

```rust
let url = url::vendor_asset("inspire", "inspire.css"); // "http://example.com/vendor/inspire/inspire.css?id=34b6aba934cd2bfe"
```

<a name="the-current-url"></a>
<!-- ## The current URL -->
## The current URL

<!-- The request knows its own URL. A handler may read it with `url` or `full_url`, and the [session](session.md) remembers the last page the user visited: -->
リクエストは自身の URL を把握しています。ハンドラーは`url`または`full_url`でそれを読み取ることができ、[session](session.md)はユーザーが最後に訪れたページを記憶しています:

```rust
use laravel::prelude::*;

pub async fn show(request: Request, session: Session) -> String {
    let current = request.url();            // "http://example.com/users"
    let with_query = request.full_url();    // "http://example.com/users?page=2"
    let previous = session.previous_url();  // Some("http://example.com/dashboard")

    // ...
}
```

<!-- To link to the current page with one query parameter changed, such as a sort order, see [Requests](requests.md#request-path-host-and-method). To redirect the user to the page they came from, return [`Redirect::back()`](responses.md#redirecting-back). -->
並べ替え順序など、クエリパラメータを 1 つ変更して現在のページにリンクするには、[Requests](requests.md#request-path-host-and-method)を参照してください。ユーザーを直前にいたページへリダイレクトするには、[`Redirect::back()`](responses.md#redirecting-back)を返してください。

<a name="signed-urls"></a>
<!-- ## Signed URLs -->
## Signed URLs

<!-- Some links act on the user's behalf without asking them to log in, such as an unsubscribe link in a newsletter. Anyone who receives the link may change the user ID in it, so you need to know that the URL is the one you created. A signed URL carries a signature in its query string, and changing any part of the URL breaks the signature. -->
ニュースレターの購読解除リンクのように、ユーザーにログインを求めずにユーザーの代理で操作を行うリンクもあります。リンクを受け取った人は誰でも、その中のユーザー ID を変更できるため、その URL が自分の作成したものであることを確認する必要があります。署名付き URL はクエリ文字列に署名を含んでおり、URL のどの部分を変更しても署名は無効になります。

<!-- To create a signed URL, use `signed_route`. It takes the same parameters as `route`: -->
署名付きURLを作成するには、`signed_route`を使用します。`route`と同じパラメータを受け取ります。

```rust
use laravel::url;

let url = url::signed_route(newsletter::unsubscribe, 1)?; // "http://example.com/unsubscribe/1?signature=…"
```

<!-- For a link that should stop working after a while, such as an invoice download, use `temporary_signed_route`. Give it a span from now, or the [moment](time.md) when the link expires: -->
請求書のダウンロードなど、一定時間が経過すると使えなくなるリンクには、`temporary_signed_route`を使用します。現在からの期間、またはリンクの有効期限となる[moment](time.md)を指定します。

```rust
use laravel::prelude::*;
use laravel::url;

let url = url::temporary_signed_route(invoices::download, 30.minutes(), 42)?;
```

<!-- Laravel signs URLs with your application's `APP_KEY`, so signing fails without one. Signed URLs use the `signature` and `expires` query parameters, so don't give your own parameters those names. -->
Laravelはアプリケーションの`APP_KEY`を使用してURLに署名するため、これがないと署名に失敗します。署名付きURLは`signature`と`expires`のクエリパラメータを使用するため、独自のパラメータにこれらの名前を付けないでください。

<a name="validating-signed-route-requests"></a>
<!-- ### Validating signed route requests -->
### Validating signed route requests

<!-- To reject requests without a valid signature, assign the `ValidateSignature` [middleware](middleware.md#assigning-middleware-to-routes) to the route in your route file. It responds with a `403` when the signature is missing, wrong, or expired: -->
有効な署名のないリクエストを拒否するには、ルートファイル内のルートに`ValidateSignature` [middleware](middleware.md#assigning-middleware-to-routes)を割り当てます。署名がない場合、正しくない場合、または有効期限が切れている場合は、`403`を返します。

```rust
use laravel::http::middleware::ValidateSignature;

route.get("/unsubscribe/{user}", newsletter::unsubscribe).middleware(ValidateSignature::new());
```

<!-- You may also check the signature yourself in a handler, with the request's `has_valid_signature` method: -->
リクエストの`has_valid_signature`メソッドを使用して、ハンドラ内で署名を自分で確認することもできます。

```rust
use laravel::prelude::*;

pub async fn unsubscribe(request: Request) -> laravel::Result<Redirect> {
    laravel::abort_unless(request.has_valid_signature(), 403)?;

    // Unsubscribe the user...

    Ok(Redirect::to("/"))
}
```

<!--
> [!WARNING]
> The signature covers the URL, not the request body. A form or JSON field with the same name as a query parameter replaces it in `request.input`, so read signed values from route parameters or with `request.query`.
-->
> [!WARNING]
> 署名の対象はURLであり、リクエストボディではありません。クエリパラメータと同じ名前のフォームフィールドやJSONフィールドがあると、`request.input`ではその値が置き換えられるため、署名された値はルートパラメータから、または`request.query`を使用して読み取ってください。

<!-- Some email providers add tracking parameters, such as `utm_source`, to every link, which breaks the signature. To let the middleware ignore them on one route, list them with `ignore`: -->
一部のメールプロバイダは、`utm_source`などのトラッキングパラメータをすべてのリンクに追加するため、署名が無効になります。特定のルートでミドルウェアがこれらを無視するようにするには、`ignore`で列挙します。

```rust
ValidateSignature::new().ignore(["utm_source", "utm_campaign"])
```

<!-- To ignore them on every signed URL, list them in `APP_SIGNED_URL_IGNORE` instead. `has_valid_signature` ignores them too: -->
すべての署名付きURLでこれらを無視するには、代わりに`APP_SIGNED_URL_IGNORE`に列挙します。`has_valid_signature`もこれらを無視します。

```ini
APP_SIGNED_URL_IGNORE=utm_source,utm_campaign,fbclid
```

<!-- Anyone may change an ignored parameter, so don't trust its value. -->
無視されるパラメータは誰でも変更できるため、その値を信頼しないでください。

<!-- If your application runs behind a load balancer that terminates TLS, [trust the load balancer](middleware.md#trusting-proxies). Otherwise every request appears to arrive over `http`, and a URL signed for `https` fails its check. -->
アプリケーションがTLSを終端するロードバランサーの背後で動作している場合は、[trust the load balancer](middleware.md#trusting-proxies)。そうしないと、すべてのリクエストが`http`経由で届いたように見え、`https`用に署名されたURLは検証に失敗します。

<a name="responding-to-invalid-signed-routes"></a>
<!-- ### Responding to invalid signed routes -->
### Responding to invalid signed routes

<!-- When someone opens a signed link that has expired or been changed, they see the generic `403` error page. The error is an `InvalidSignature`: `InvalidSignature::Expired` when a temporary link has run out, and `InvalidSignature::Incorrect` otherwise. To offer a fresh link instead, register a [renderer](errors.md#rendering-errors) in `src/app.rs`: -->
有効期限が切れた、または変更された署名付きリンクを開くと、汎用の`403`エラーページが表示されます。このエラーは`InvalidSignature`で、一時リンクの有効期限が切れた場合は`InvalidSignature::Expired`、それ以外の場合は`InvalidSignature::Incorrect`です。代わりに新しいリンクを提供するには、`src/app.rs`に[renderer](errors.md#rendering-errors)を登録します：

```rust
use laravel::url::InvalidSignature;

.with_exceptions(|exceptions, _| {
    exceptions.render(|invalid: &InvalidSignature, _request, status| {
        (*invalid == InvalidSignature::Expired).then_some((status, "This link has expired. Please request a new one."))
    });
})
```
