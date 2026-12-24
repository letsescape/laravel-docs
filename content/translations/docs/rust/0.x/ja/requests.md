<!-- # Requests -->
# Requests

- [Introduction](#introduction)
- [Accessing the request](#accessing-the-request)
- [Request path, host, and method](#request-path-host-and-method)
- [Request headers](#request-headers)
- [Content negotiation](#content-negotiation)
- [Cookies](#cookies)
- [Input](#input)
    - [Retrieving input](#retrieving-input)
    - [Query string input](#query-string-input)
    - [The raw body and JSON](#the-raw-body-and-json)
    - [Old input](#old-input)
- [Files](#files)
    - [Retrieving uploaded files](#retrieving-uploaded-files)
    - [File names, types, and extensions](#file-names-types-and-extensions)
    - [Keeping uploaded files](#keeping-uploaded-files)
- [Typed, validated input](#typed-validated-input)
- [Input in middleware](#input-in-middleware)
    - [Transforming input](#transforming-input)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel's `Request` type lets you work with the HTTP request your application is currently handling. Through it, you may read the request's URL, headers, and cookies, as well as the input and files the client submitted. For example, a sign-up form's handler might read the name and email address the user typed, and an API endpoint might read the JSON its client sent. -->
Laravelの `Request` 型では、アプリケーションが現在処理しているHTTPリクエストを扱えます。URL、ヘッダー、Cookieに加え、クライアントが送った入力やファイルも読み取れます。たとえば、登録フォームのハンドラーは入力された名前とメールアドレスを、APIエンドポイントは送られたJSONを読み取れます。

<!-- For most forms and API endpoints, you won't need the `Request` itself. Instead, you may describe the input you expect as a struct, and Laravel validates the input before your handler runs. -->
ほとんどのフォームやAPIエンドポイントでは `Request` 自体は必要ありません。期待する入力を構造体として定義すると、Laravelがハンドラー実行前にバリデーションします。

<a name="accessing-the-request"></a>
<!-- ## Accessing the request -->
## Accessing the request

<!-- Sometimes a handler needs more than a form's fields, such as a header, a cookie, or the request's URL. To get the current request in a handler, take a `Request` argument: -->
ハンドラーでは、フォームのフィールド以外にヘッダー、Cookie、URLなどが必要になる場合があります。現在のリクエストを取得するには `Request` 引数を受け取ってください。

```rust
use laravel::prelude::*;

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let locale = request.header("accept-language").unwrap_or("en");

    // Store the user...

    Ok(redirect!(users::index))
}
```

<!-- Laravel reads the request's body before your handler runs, so JSON and form input are ready to use. Because it reads the body, a `Request` argument must be the handler's last argument. If your handler also takes route parameters or other arguments, put them before the request: -->
Laravelはハンドラー実行前に本文を読み取るため、JSONやフォーム入力をすぐに利用できます。本文を読み取る `Request` 引数は、ハンドラーの最後に置く必要があります。ルートパラメータなど他の引数は、その前に置いてください。

```rust
use laravel::prelude::*;

pub async fn update(Params(id): Params<u64>, request: Request) -> laravel::Result<Redirect> {
    // Update the user with the given ID...

    Ok(redirect!(users::index))
}
```

<a name="request-path-host-and-method"></a>
<!-- ## Request path, host, and method -->
## Request path, host, and method

<!-- Your handlers will often need to know where a request was sent. For example, you might highlight the current page in your navigation based on the request's path, or build a link from its full URL. The request provides several methods for reading its path, URL, host, and method: -->
ハンドラーでは、リクエストの送信先を知る必要がよくあります。パスに基づいてナビゲーションの現在ページを強調したり、完全なURLからリンクを作ったりできます。リクエストには、パス、URL、ホスト、メソッドを取得する複数のメソッドがあります。

```rust
use laravel::http::Method;

request.path();      // "/users/1"
request.url();       // "https://example.com/users/1", without the query string
request.full_url();  // "https://example.com/users/1?tab=posts"
request.origin();    // "https://example.com"
request.host();      // "example.com"
request.is_secure(); // Whether it was made over HTTPS
request.ip();        // The client's IP address, as an `IpAddr`, such as 203.0.113.5
request.ip_network(); // The IPv4 address or IPv6 network, such as "2001:db8::/64"

if request.method() == Method::POST {
    // ...
}
```

<!-- To check whether the path matches a pattern, use `resembles`. A `*` matches any part of the path, so `admin/*` matches `/admin/users` and `/admin/users/1`: -->
パスがパターンに一致するか確認するには `resembles` を使います。`*` はパスの任意の部分に一致するため、`admin/*` は `/admin/users` と `/admin/users/1` に一致します。

```rust
if request.resembles("admin/*") {
    // ...
}
```

<!-- If your application runs behind a load balancer, `ip`, `host`, and `is_secure` describe the load balancer's request to your application, not the client's original request. Once you [trust the load balancer as a proxy](middleware.md#trusting-proxies), they describe the client's request instead. -->
アプリケーションがロードバランサーの背後で動作している場合、`ip`、`host`、`is_secure` は、クライアントの元のリクエストではなく、ロードバランサーからアプリケーションへのリクエストを表します。[trust the load balancer as a proxy](middleware.md#trusting-proxies)と、これらは代わりにクライアントのリクエストを表すようになります。

<!-- Sometimes you'll want to link to the current page with a different query string (for sorting a list or moving between pages, for example). Use `full_url_with_query` to add or replace query parameters, and `full_url_without_query` to remove them. For example, on `https://example.com/users?page=2`: -->
別のクエリ文字列で現在のページにリンクしたい場合があります（たとえば、リストの並べ替えやページ間の移動など）。クエリパラメーターを追加または置換するには `full_url_with_query` を、削除するには `full_url_without_query` を使用します。たとえば、`https://example.com/users?page=2` では次のようになります。

```rust
// "https://example.com/users?page=2&sort=name"
request.full_url_with_query([("sort", "name")]);
request.full_url_without_query(["page"]);        // "https://example.com/users"
```

<!-- To learn more about reading a route parameter or checking which route matched the request (for example, in a middleware), check out the routing guide's section on [accessing the current route](routing.md#accessing-the-current-route). -->
ルートパラメーターの読み取りや、リクエストにマッチしたルートの確認（たとえば、ミドルウェア内で行う場合）について詳しくは、ルーティングガイドの [accessing the current route](routing.md#accessing-the-current-route) のセクションを参照してください。

<a name="request-headers"></a>
<!-- ## Request headers -->
## Request headers

<!-- To read a header the client sent (like the `User-Agent` of the browser that made the request), use `header`. It returns `None` when the client didn't send the header. If your API authenticates clients with tokens, `bearer_token` reads the token from an `Authorization: Bearer` header: -->
クライアントが送信したヘッダー（リクエストを送信したブラウザーの `User-Agent` など）を読み取るには、`header` を使用します。クライアントがそのヘッダーを送信しなかった場合は、`None` を返します。API がトークンでクライアントを認証する場合、`bearer_token` は `Authorization: Bearer` ヘッダーからトークンを読み取ります。

```rust
let agent = request.header("user-agent"); // Option<&str>
let token = request.bearer_token();       // Option<&str>
```

<!-- Sometimes you'll need every header the client sent, for example to log what a webhook provider sends you while you set up its integration. For that, use `headers`, which returns the request's `HeaderMap`. You may loop over the map to read each header's name and value. A header's value may contain bytes that aren't text, so convert it with `to_str`, which fails for those values: -->
クライアントが送信したすべてのヘッダーが必要になる場合があります。たとえば、Webhook プロバイダーとの連携を設定している間に、プロバイダーから送信される内容をログに記録する場合です。その場合は、リクエストの `HeaderMap` を返す `headers` を使用します。マップをループ処理して、各ヘッダーの名前と値を読み取れます。ヘッダーの値にはテキストではないバイトが含まれることがあるため、`to_str` で変換してください。この変換は、そのような値に対しては失敗します。

```rust
for (name, value) in request.headers() {
    tracing::info!(
        header = %name,
        value = value.to_str().unwrap_or("(not text)"),
        "Webhook header",
    );
}
```

<!-- The map may also hold several values for one header name (for example, when a client sends an `Accept` header more than once). To read all of them, use `get_all`: -->
マップには、1 つのヘッダー名に対して複数の値が格納されることもあります（たとえば、クライアントが `Accept` ヘッダーを複数回送信した場合）。それらをすべて読み取るには、`get_all` を使用します。

```rust
for value in request.headers().get_all("accept") {
    // ...
}
```

<a name="content-negotiation"></a>
<!-- ## Content negotiation -->
## Content negotiation

<!-- Sometimes one URL serves several kinds of clients, such as a browser that wants an HTML page and a script that wants JSON. Each client lists the types of response it can handle in its `Accept` header, and the request offers a few methods for reading that list. -->
1つのURLで、HTMLを求めるブラウザーやJSONを求めるスクリプトなど複数種のクライアントに対応する場合があります。各クライアントは処理可能なレスポンス型を `Accept` ヘッダーに列挙し、リクエストにはその一覧を読むメソッドがあります。

<!-- To check whether the client accepts a type at all, use `accepts`. For example, before you offer a CSV export of a report, you might check that the client can receive CSV: -->
クライアントがある型を受け付けるか確認するには `accepts` を使います。たとえばCSVレポートの提供前に、クライアントがCSVを受信できるか確認できます。

```rust
if request.accepts(&["text/csv"]) {
    // Offer the CSV export...
}
```

<!-- To respond in whichever format the client prefers, pass the types you offer to `prefers`. It follows the order and quality values in the client's `Accept` header, and returns `None` when the client accepts none of your types. For example, this handler serves a documentation page as Markdown to AI agents that ask for Markdown, and as HTML to browsers: -->
クライアントの希望する形式で応答するには、提供可能な型を `prefers` に渡します。`Accept` ヘッダーの順序と品質値に従い、どの型も受け付けなければ `None` を返します。次の例ではMarkdownを求めるAIエージェントにMarkdownを、ブラウザーにはHTMLの文書ページを返します。

```rust
use laravel::http::header;
use laravel::prelude::*;

pub async fn show(request: Request) -> Response {
    let markdown = "# Installation\n\nRun `cargo install laravel-rust-cli`.";

    match request.prefers(&["text/html", "text/markdown"]) {
        Some("text/markdown") => {
            ([(header::CONTENT_TYPE, "text/markdown")], markdown).into_response()
        }
        _ => view("docs.page", data! { markdown }).into_response(),
    }
}
```

<!-- If you only need to know whether the client wants JSON, use `wants_json`. It returns `true` when the type the client prefers most is JSON (like an API client that sends `Accept: application/json`). For example, this handler returns the posts as JSON to API clients, and as a page to everyone else: -->
クライアントが JSON を求めているかどうかだけを知りたい場合は、`wants_json` を使用します。クライアントが最も優先する型が JSON の場合（`Accept: application/json` を送信する API クライアントなど）、`true` を返します。たとえば、このハンドラーは API クライアントには投稿を JSON として返し、それ以外にはページとして返します。

```rust
use laravel::prelude::*;

use crate::models::Post;

pub async fn index(request: Request) -> laravel::Result<Response> {
    let posts = Post::all().await?;

    if request.wants_json() {
        return Ok(Json(posts).into_response());
    }

    Ok(view("posts.index", data! { posts }).into_response())
}
```

<!-- Browsers and some frontend libraries, including Inertia, can load a page before the user clicks a link to it, so the page appears instantly when they do. These requests carry a `Sec-Purpose: prefetch` or `Purpose: prefetch` header, and `prefetch` returns `true` for them. The user may never see a prefetched page, so skip side effects such as counting a page view: -->
ブラウザーやInertiaなど一部のライブラリは、リンクをクリックする前にページを読み込み、クリック時に即座に表示できます。このリクエストには `Sec-Purpose: prefetch` または `Purpose: prefetch` が含まれ、`prefetch` が `true` を返します。実際にはページを見ない可能性もあるため、閲覧数の加算などの副作用は省いてください。

```rust
if !request.prefetch() {
    // Count the page view...
}
```

<a name="cookies"></a>
<!-- ## Cookies -->
## Cookies

<!-- To read a cookie the browser sent, like the color theme a user picked, use `cookie`. On routes in the `web` group, Laravel encrypts your cookies, so `cookie` returns the decrypted value. If the browser changed the cookie's value, `cookie` returns `None`: -->
ユーザーが選択したカラーテーマなど、ブラウザーが送信した Cookie を読み取るには、`cookie` を使用します。`web` グループ内のルートでは、Laravel が Cookie を暗号化するため、`cookie` は復号された値を返します。ブラウザーが Cookie の値を変更した場合、`cookie` は `None` を返します。

```rust
let theme = request.cookie("theme"); // Option<String>
```

<!-- To learn more about setting and deleting cookies, check out the cookies guide's section on [sending cookies](cookies.md#sending-cookies). -->
Cookieの設定や削除は、Cookieガイドの [sending cookies](cookies.md#sending-cookies) を参照してください。

<a name="input"></a>
<!-- ## Input -->
## Input

<a name="retrieving-input"></a>
<!-- ### Retrieving input -->
### Retrieving input

<!-- To read input from a submitted form or JSON request body, define a struct for the fields your handler expects. Defining a struct keeps your handler focused on the fields it asks for and prevents query string parameters from bleeding into form or JSON payloads. When those fields need validation rules such as a maximum length, use [`Valid<T>`](#typed-validated-input). When you don't need validation rules, mark the struct with `#[laravel::input]` and deserialize the body directly with `parse`: -->
フォームやJSON本文の入力を読むには、必要なフィールドを構造体で定義します。これにより必要なフィールドに集中でき、クエリ文字列のパラメータがフォームやJSONペイロードに混入するのを防げます。最大長などのバリデーションには [`Valid<T>`](#typed-validated-input) を使います。ルールが不要なら `#[laravel::input]` を付け、`parse` で本文を直接デシリアライズしてください。

```rust
use laravel::prelude::*;

#[laravel::input]
pub struct NewUser {
    name: String,
    email: String,
    #[serde(default)]
    subscribe: bool,
}

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let user: NewUser = request.parse()?;

    // Store the user...

    Ok(redirect!(users::index))
}
```

<!-- When reading HTML form submissions, `parse` automatically converts text fields into the types on your struct, turning `age=42` into a `u32` or a checked checkbox's `"on"` value into `true`. Because browsers omit unchecked checkboxes from form submissions, mark checkbox `bool` fields with `#[serde(default)]` so they default to `false`. For optional fields that may be omitted or `null`, wrap the field's type in `Option`. -->
HTMLフォームの送信データを読み取る際、`parse` はテキストフィールドを構造体で指定された型に自動的に変換します。たとえば、`age=42` を `u32` に、チェックされたチェックボックスの `"on"` 値を `true` に変換します。ブラウザーはチェックされていないチェックボックスをフォームの送信データから省略するため、チェックボックスの `bool` フィールドには `#[serde(default)]` を付けて、デフォルト値が `false` になるようにしてください。省略される場合や `null` になる場合がある任意のフィールドでは、フィールドの型を `Option` でラップしてください。

<!-- Nested form fields deserialize into nested structs and lists, as JSON objects and arrays do. So `address[city]` fills the `city` field of an `address` struct, and `items[0][sku]` fills the `sku` of the first item in an `items` list. -->
ネストされたフォームフィールドは、JSONオブジェクトや配列と同様に、ネストされた構造体やリストにデシリアライズされます。そのため、`address[city]` は `address` 構造体の `city` フィールドに値を設定し、`items[0][sku]` は `items` リストの最初の要素の `sku` に値を設定します。

<!-- If the input doesn't fit your type, `parse` fails with an [`InvalidInput`](errors.md#invalid-input) error, which names every wrong field with a message like "The email field is required." Laravel responds to this error as it does to failed validation: it redirects a browser back to the form, and gives other clients a `422` response. These are the same English messages Laravel's validation rules use. If you'd like to change a message, or give a field a friendlier name, use `Valid<T>` instead. To learn more, check out the validation guide's section on [custom messages and labels](validation.md#custom-messages-and-labels). -->
入力が指定した型に適合しない場合、`parse` は [`InvalidInput`](errors.md#invalid-input) エラーで失敗します。このエラーは、「The email field is required.」のようなメッセージで、問題のあるすべてのフィールドを示します。Laravelはこのエラーに対して、バリデーションの失敗時と同じように応答します。ブラウザーをフォームにリダイレクトして戻し、その他のクライアントには `422` レスポンスを返します。これらは、Laravelのバリデーションルールで使用されるものと同じ英語のメッセージです。メッセージを変更したり、フィールドによりわかりやすい名前を付けたりするには、代わりに `Valid<T>` を使用してください。詳しくは、バリデーションガイドの [custom messages and labels](validation.md#custom-messages-and-labels) のセクションを参照してください。

<!-- Laravel's default middleware trim whitespace from every input value except passwords, and turn empty strings into `null`. They do this for the query string and the body alike. To learn more about turning either one off or exempting a field, check out the middleware guide's section on [customizing the defaults](middleware.md#customizing-the-defaults). -->
Laravelのデフォルトのミドルウェアは、パスワードを除くすべての入力値から前後の空白を取り除き、空文字列を `null` に変換します。これはクエリ文字列とボディの両方に適用されます。どちらかを無効にする方法や、フィールドを対象外にする方法について詳しくは、ミドルウェアガイドの [customizing the defaults](middleware.md#customizing-the-defaults) のセクションを参照してください。

<a name="query-string-input"></a>
<!-- ### Query string input -->
### Query string input

<!-- A search or listing page usually reads its filters from the query string, like `/products?status=archived&max_price=50`. Mark a struct with `#[laravel::query]` and take a `Query<T>` argument in your handler. It reads only the query string, ignoring any body the request has, and parses text into dates, enums, numbers, and other typed fields: -->
検索ページや一覧ページでは、通常、`/products?status=archived&max_price=50`のようにクエリ文字列からフィルタを読み取ります。構造体に`#[laravel::query]`を付け、ハンドラで`Query<T>`引数を受け取ります。これはクエリ文字列のみを読み取り、リクエストにボディがあっても無視し、テキストを日付、列挙型、数値などの型付きフィールドにパースします。

```rust
use laravel::prelude::*;
use laravel::time::civil::Date;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Status {
    Active,
    Archived,
}

#[laravel::query]
pub struct ProductFilters {
    #[default]
    q: String,
    #[default = 1]
    #[validate(min_value(1))]
    page: u32,
    status: Option<Status>,
    max_price: Option<f64>,
    since: Option<Date>,
}

pub async fn index(Query(filters): Query<ProductFilters>) -> String {
    let max_price = filters.max_price.unwrap_or(100.0);

    // List the products...

    format!("Page {} for '{}' up to {max_price}", filters.page, filters.q)
}
```

<!-- `#[laravel::query]` is lenient for every field with a fallback (`Option<T>`, `#[default]`, or `#[default = value]`). When a user submits a blank search form (`?q=&page=`) or opens a stale bookmark (`?status=deleted&page=abc`), Laravel drops the bad parameter and uses `None` or the field's default instead of failing the page. You may also attach `#[validate(..)]` rules, like `#[validate(min_value(1))]` above, so `?page=0` falls back to `1`. -->
`#[laravel::query]` は、フォールバック（`Option<T>`、`#[default]`、または `#[default = value]`）があるすべてのフィールドを寛容に処理します。ユーザーが空の検索フォーム（`?q=&page=`）を送信した場合や、古いブックマーク（`?status=deleted&page=abc`）を開いた場合、Laravelは不正なパラメーターを破棄し、ページをエラーにする代わりに `None` またはフィールドのデフォルト値を使用します。また、上記の `#[validate(min_value(1))]` のような `#[validate(..)]` ルールを付けることで、`?page=0` が `1` にフォールバックするようにできます。

<!-- A field without `Option` or `#[default]` is required, such as `code: String` on an OAuth callback. If a required parameter is missing, blank, or invalid, Laravel returns `400 Bad Request` with an [`InvalidInput`](errors.md#invalid-input) error. On a route in the `web` group, a browser receives an HTML error page rather than a redirect. Requests that expect JSON and all requests to routes in the `api` group receive a JSON response that lists each field's errors. -->
`Option` も `#[default]` もないフィールドは、OAuthコールバックの `code: String` のように必須となります。必須パラメーターが欠落している、空である、または無効である場合、Laravelは [`InvalidInput`](errors.md#invalid-input) エラーとともに `400 Bad Request` を返します。`web` グループのルートでは、ブラウザーはリダイレクトの代わりにHTMLエラーページを受け取ります。JSONを期待するリクエストと、`api` グループのルートへのすべてのリクエストは、各フィールドのエラーを一覧にしたJSONレスポンスを受け取ります。

<!-- Because `Query<T>` doesn't read the request body, it may appear in any position in your handler's arguments, including before `Valid<T>` or `Request`. When your handler already takes `Request`, you may also call `request.query::<ProductFilters>().await?` directly. -->
`Query<T>` は本文を読まないため、`Valid<T>` や `Request` の前を含む任意の位置に置けます。すでに `Request` がある場合は `request.query::<ProductFilters>().await?` を直接呼ぶこともできます。

<a name="the-raw-body-and-json"></a>
<!-- ### The raw body and JSON -->
### The raw body and JSON

<!-- `Valid<T>` and `request.parse()` only read named fields, so they can't read a JSON body whose top level is an array or a single value (`[{"sku": "A"}]`). To deserialize the JSON body directly into a list or a single value, use `request.json()` instead: -->
`Valid<T>` と `request.parse()` は名前付きフィールドのみを読み取るため、最上位が配列または単一の値（`[{"sku": "A"}]`）であるJSONボディは読み取れません。JSONボディをリストまたは単一の値に直接デシリアライズするには、代わりに `request.json()` を使用してください。

```rust
use laravel::prelude::*;

#[laravel::input]
pub struct Item {
    sku: String,
    quantity: u32,
}

pub async fn import(request: Request) -> laravel::Result<String> {
    let items: Vec<Item> = request.json()?;

    // Import the items...

    Ok(format!("Imported {} items", items.len()))
}
```

<!-- If the body isn't JSON, `json` fails with a `400` error. If the JSON doesn't fit your type, it fails with a `422` error that names the field (for example, "The 1.sku field is required." for a second item with no `sku`). -->
本文が JSON でない場合、`json` は `400` エラーで失敗します。JSON が指定した型に適合しない場合は、フィールド名を示す `422` エラーで失敗します（たとえば、2 番目の項目に `sku` がない場合は「The 1.sku field is required.」）。

<!-- Sometimes you need the exact bytes the client sent, for example to verify the signature on a webhook from Stripe. For that, use `content`. It returns the body exactly as the client sent it, before Laravel parses it or trims any whitespace. For a JSON body, that's the JSON text (`{"name":"  Taylor  "}`). For a URL-encoded form, it's the encoded text (`name=++Taylor++`). A request without a body gives you an empty value. For a `multipart/form-data` body, `content` returns `None`, because Laravel saves uploaded files to disk rather than keeping the body in memory: -->
Stripe からの Webhook の署名を検証する場合など、クライアントが送信した正確なバイト列が必要になることがあります。その場合は `content` を使用します。これは、Laravel が解析したり空白を取り除いたりする前の、クライアントが送信したとおりの本文を返します。JSON の本文の場合は JSON テキスト（`{"name":"  Taylor  "}`）です。URL エンコードされたフォームの場合は、エンコードされたテキスト（`name=++Taylor++`）です。本文のないリクエストでは空の値が返されます。`multipart/form-data` の本文の場合、`content` は `None` を返します。これは、Laravel が本文をメモリに保持するのではなく、アップロードされたファイルをディスクに保存するためです。

```rust
let payload = request.content().or_abort(400)?;
let signature = request.header("stripe-signature").or_abort(400)?;

// Verify the signature against the payload...
```

<a name="old-input"></a>
<!-- ### Old input -->
### Old input

<!-- When a form fails validation, Laravel flashes the form's input to the session, so you can fill the form back in with what the user typed. Your templates usually read this old input with `old`. To learn more, check out the validation guide's section on [displaying errors and old input](validation.md#errors-and-old-input). -->
フォームのバリデーションに失敗すると、Laravelは入力をセッションへフラッシュし、フォームへ再表示できるようにします。テンプレートでは通常 `old` で読み取ります。詳細は [displaying errors and old input](validation.md#errors-and-old-input) を参照してください。

<!-- If you'd like to read old input in a handler instead, call `old` on the request with the type you expect. It returns `None` when the field is absent, when its value isn't the type you asked for, or when the request has no session: -->
ハンドラーで以前の入力を読むには、期待する型を指定してリクエストの `old` を呼んでください。フィールドがない、型が違う、セッションがない場合は `None` を返します。

```rust
let name: Option<String> = request.old("name");
let tags = request.old::<Vec<String>>("tags").unwrap_or_default();
```

<!-- To flash input yourself (for example, after a check of your own fails), redirect back with the request's input: -->
入力を自分でフラッシュするには（たとえば、独自のチェックに失敗した場合）、リクエストの入力を伴って元のページにリダイレクトします。

```rust
return Ok(Redirect::back().with_input(&request));
```

<!--
> [!NOTE]
> If your application uses [Inertia](inertia.md), you don't need old input. Inertia forms keep the user's input in the browser.
-->
> [!NOTE]
> アプリケーションで [Inertia](inertia.md) を使用している場合、以前の入力は必要ありません。Inertia のフォームはユーザーの入力をブラウザに保持します。

<a name="files"></a>
<!-- ## Files -->
## Files

<a name="retrieving-uploaded-files"></a>
<!-- ### Retrieving uploaded files -->
### Retrieving uploaded files

<!-- When a user uploads an avatar or attaches photos to a post, the files arrive in a `multipart/form-data` body. Receive each upload as an `UploadedFile` field on a [validated struct](validation.md#files) alongside the form's other fields, and place the file's validation rules directly on that field: -->
アバターのアップロードや投稿への写真添付では、ファイルは `multipart/form-data` 本文として届きます。他のフィールドとともに [validated struct](validation.md#files) の `UploadedFile` フィールドで受け取り、そのフィールドにバリデーションルールを指定してください。

```rust
use laravel::http::UploadedFile;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, max_length(255))]
    name: String,
    #[validate(image, max_kilobytes(2048))]
    avatar: Option<UploadedFile>,
}

pub async fn update(Valid(form): Valid<UpdateProfile>) -> laravel::Result<Redirect> {
    if let Some(avatar) = form.avatar {
        // ...
    }

    Ok(Redirect::back())
}
```

<!-- Use `Option<UploadedFile>` for a file the user may leave out. If the user doesn't choose a file before submitting the form, the field is `None`. For a `multiple` file input named `photos[]`, use `Vec<UploadedFile>`, which holds the files in the order the user chose them. -->
ユーザーが省略できるファイルには `Option<UploadedFile>` を使用します。ユーザーがファイルを選択せずにフォームを送信した場合、そのフィールドは `None` になります。`photos[]` という名前の `multiple` ファイル入力には `Vec<UploadedFile>` を使用します。これは、ユーザーが選択した順序でファイルを保持します。

<!-- By default, a form with uploads may be up to 16 MB, and may upload at most 20 files. If a route accepts larger files, give it a [`LimitUploads`](middleware.md#body-size) middleware of its own (`.middleware(LimitUploads::megabytes(100))`). To allow more files, set the `SERVER_MAX_FILE_UPLOADS` environment variable. A form over either limit gets a `413` response before your handler runs. -->
デフォルトでは、アップロードを含むフォームのサイズは最大 16 MB で、アップロードできるファイル数は最大 20 個です。ルートがより大きなファイルを受け付ける場合は、そのルート専用の [`LimitUploads`](middleware.md#body-size) ミドルウェアを設定します（`.middleware(LimitUploads::megabytes(100))`）。より多くのファイルを許可するには、`SERVER_MAX_FILE_UPLOADS` 環境変数を設定します。いずれかの制限を超えるフォームには、ハンドラーが実行される前に `413` レスポンスが返されます。

<a name="file-names-types-and-extensions"></a>
<!-- ### File names, types, and extensions -->
### File names, types, and extensions

<!-- An `UploadedFile` tells you about the file the user uploaded, including its size and type: -->
`UploadedFile` は、サイズや種類など、ユーザーがアップロードしたファイルに関する情報を提供します。

```rust
let name = avatar.client_name();          // "Taylor's photo.PNG"
let size = avatar.size();                 // In bytes
let content_type = avatar.content_type(); // Some("image/png")
let extension = avatar.extension();       // Some("png")
```

<!-- Laravel determines `content_type` and `extension` by reading the first few bytes of the file, not by trusting the name the user gave it. Most formats, such as PNG images and PDFs, begin with a recognizable signature. Text formats like CSV and plain text files don't have one, so both methods return `None` for them. To accept a CSV upload, check its name with the `extensions` rule instead, as the validation guide's section on [files](validation.md#files) shows. -->
Laravel は、ユーザーが付けた名前を信頼するのではなく、ファイルの先頭数バイトを読み取って `content_type` と `extension` を判定します。PNG 画像や PDF など、ほとんどの形式は識別可能なシグネチャで始まります。CSV やプレーンテキストファイルなどのテキスト形式にはシグネチャがないため、どちらのメソッドもこれらに対して `None` を返します。CSV のアップロードを受け付けるには、バリデーションガイドの [files](validation.md#files) の節で示すように、代わりに `extensions` ルールで名前をチェックします。

<!--
> [!WARNING]
> `client_name`, `client_extension`, and `client_content_type` return what the user's browser claimed. Never trust them to decide what a file is, and never use the client name as a path.
-->
> [!WARNING]
> `client_name`、`client_extension`、`client_content_type` は、ユーザーのブラウザが申告した情報を返します。ファイルの正体を判断する際にこれらを決して信用せず、クライアント名をパスとして使用することも絶対に避けてください。

<!-- Sometimes you'll want to read an uploaded file's contents yourself, for example to import the contacts in a CSV file. For a small file, `bytes` reads the whole file into memory. For example, this handler reads each row of an uploaded CSV: -->
CSV ファイル内の連絡先をインポートする場合など、アップロードされたファイルの内容を自分で読み取りたいことがあります。小さなファイルの場合、`bytes` はファイル全体をメモリに読み込みます。例えば、次のハンドラーはアップロードされた CSV の各行を読み取ります。

```rust
use laravel::http::UploadedFile;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct ImportContacts {
    #[validate(required, extensions("csv"), max_kilobytes(1024))]
    contacts: UploadedFile,
}

pub async fn import(Valid(form): Valid<ImportContacts>) -> laravel::Result<Redirect> {
    let bytes = form.contacts.bytes().await?;
    let contents = String::from_utf8_lossy(&bytes);

    for row in contents.lines() {
        // Import the contact...
    }

    Ok(Redirect::back())
}
```

<!-- For a large file, you may not want to load it all into memory at once. Laravel saves each upload to a temporary file, and `path` returns where that file is, so you may pass it to a library that reads the file itself (like a CSV parser): -->
大きなファイルの場合、一度に全体をメモリに読み込みたくないこともあります。Laravel はアップロードごとに一時ファイルに保存し、`path` はそのファイルの場所を返すため、ファイルを自ら読み取るライブラリ（CSV パーサーなど）に渡すことができます。

```rust
let path = form.contacts.path(); // &Path
```

<a name="keeping-uploaded-files"></a>
<!-- ### Keeping uploaded files -->
### Keeping uploaded files

<!-- Laravel saves each upload in a temporary directory, and deletes it once the request is done. To keep an upload, store it on one of your [filesystem disks](filesystem.md) with `store`. Pass the directory to store the file in, and Laravel gives the file a unique, randomly generated name: -->
Laravelはアップロードを一時ディレクトリへ保存し、リクエスト終了時に削除します。保持するには `store` で [filesystem disks](filesystem.md) に保存してください。ディレクトリを指定すると、一意のランダム名が付けられます。

```rust
let path = avatar.store("avatars").disk("public").await?;
```

<!-- `store` returns the file's path on the disk, which you may save in your database to find the file again later. If you leave out `.disk(..)`, Laravel stores the file on your default disk. -->
`store` はディスク内のパスを返すため、後で探せるようデータベースに保存できます。`.disk(..)` を省略するとデフォルトディスクを使います。

<!-- If you'd like to choose the file's name yourself, use `store_as` and pass the name after the directory: -->
名前を指定するには `store_as` を使い、ディレクトリの後に名前を渡してください。

```rust
let path = avatar.store_as("avatars", "profile.png").disk("public").await?;
```

<!-- To learn more about storing uploads, including validating an upload first, check out the file storage guide's section on [file uploads](filesystem.md#file-uploads). -->
アップロードを先に検証する方法など、アップロードされたファイルの保存について詳しくは、ファイルストレージガイドの [file uploads](filesystem.md#file-uploads) のセクションを参照してください。

<a name="typed-validated-input"></a>
<!-- ## Typed, validated input -->
## Typed, validated input

<!-- To receive a form's fields or a JSON body as a type of your own, describe them in a struct marked with `#[laravel::input]`, and take a `Valid<T>` argument in your handler. For example, this handler receives a new user's name and email address: -->
フォームやJSONを独自の型で受け取るには、`#[laravel::input]` 構造体で定義し、ハンドラーで `Valid<T>` 引数を受け取ってください。次の例は新規ユーザーの名前とメールアドレスを受け取ります。

```rust
use laravel::prelude::*;

#[laravel::input]
#[validate(anyone)]
pub struct NewUser {
    #[validate(required, max_length(100))]
    name: String,
    #[validate(required, email)]
    email: String,
}

pub async fn store(Valid(user): Valid<NewUser>) -> Redirect {
    // Store the user...

    redirect!(users::index)
}
```

<!-- Your handler only runs when the input fits the struct and passes its rules. Otherwise, Laravel redirects a browser back to the form with the errors and the input the user typed, and an API client gets a `422` JSON response that lists the errors. `Valid<T>` reads the request's body, so it must be the handler's last argument. To learn more about the rules you may use, check out the [validation guide](validation.md). -->
入力が構造体に適合しルールを通過した場合にだけハンドラーが実行されます。それ以外はブラウザーをエラーと入力付きでフォームへ戻し、APIクライアントにはエラー一覧の `422` JSONを返します。`Valid<T>` は本文を読むため最後の引数に置きます。利用できるルールは [validation guide](validation.md) を参照してください。

<a name="input-in-middleware"></a>
<!-- ## Input in middleware -->
## Input in middleware

<!-- [Middleware](middleware.md) receive a `Request` too. The request doesn't read its body until something asks for it, so a middleware won't see the fields of a form or JSON body at first. To read body input in a middleware, call `load_input` first and then deserialize the fields you need with `parse`. For example, this middleware logs the email address of every login attempt: -->
[Middleware](middleware.md) も `Request` を受け取ります。要求されるまで本文を読まないため、最初はフォームやJSONのフィールドを参照できません。`load_input` を先に呼び、`parse` で必要なフィールドを変換してください。次の例はログイン試行のメールアドレスを記録します。

```rust
use laravel::http::{Next, Request, Response, middleware};

#[laravel::input]
struct LoginAttempt {
    email: Option<String>,
}

#[middleware]
pub async fn log_login_attempts(
    mut request: Request,
    next: Next,
) -> laravel::Result<Response> {
    request.load_input().await?;

    let attempt: LoginAttempt = request.parse()?;
    tracing::info!(email = attempt.email, "Login attempt");

    Ok(next.run(request).await)
}
```

<a name="transforming-input"></a>
<!-- ### Transforming input -->
### Transforming input

<!-- Sometimes a middleware should change a field whenever it's read across every route, without forcing the body to load. For that, use `transform_input`. Laravel runs your transform on the query string and on the body's fields once the request reads them. Laravel's own `TrimStrings` and `ConvertEmptyStringsToNull` middleware work this way. For example, this middleware lowercases the `email` field: -->
本文を強制的に読み込まず、どのルートでもフィールドを読むたびに変換したい場合は `transform_input` を使います。Laravelは読み取り時にクエリ文字列と本文のフィールドへ変換を適用します。標準の `TrimStrings` と `ConvertEmptyStringsToNull` もこの仕組みです。次の例は `email` を小文字にします。

```rust
use laravel::http::{Next, Request, Response, middleware};
use serde_json::Value;

#[middleware]
pub async fn lowercase_emails(mut request: Request, next: Next) -> Response {
    request.transform_input(|input| {
        if let Some(Value::String(email)) = input.get_mut("email") {
            *email = email.to_lowercase();
        }
    });

    next.run(request).await
}
```

<!-- If you only need to lowercase or uppercase specific fields on an input or query struct, you may annotate those fields directly with `#[transform(lowercase)]` or `#[transform(uppercase)]` instead of writing a middleware. To learn more, check out the validation guide's section on [transforming input fields](validation.md#transforming-input-fields). -->
入力やクエリ構造体の特定フィールドだけを小文字、大文字にするなら、ミドルウェアを作らず `#[transform(lowercase)]` または `#[transform(uppercase)]` を直接付けられます。詳細は [transforming input fields](validation.md#transforming-input-fields) を参照してください。
