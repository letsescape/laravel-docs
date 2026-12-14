<!-- # Requests -->
# Requests

<!--
- [Introduction](#introduction)
- [Typed, validated input](#typed-validated-input)
- [Accessing the request](#accessing-the-request)
- [Request path, host, and method](#request-path-host-and-method)
- [Request headers](#request-headers)
- [Content negotiation](#content-negotiation)
- [Cookies](#cookies)
- [Input](#input)
    - [Retrieving input](#retrieving-input)
    - [Determining if input is present](#determining-if-input-is-present)
    - [Typed input values](#typed-input-values)
    - [Deserializing input](#deserializing-input)
    - [The raw body and JSON](#the-raw-body-and-json)
    - [Old input](#old-input)
- [Files](#files)
    - [Retrieving uploaded files](#retrieving-uploaded-files)
    - [File names, types, and extensions](#file-names-types-and-extensions)
    - [Keeping uploaded files](#keeping-uploaded-files)
- [Input in middleware](#input-in-middleware)
    - [Changing input](#changing-input)
    - [Transforming input](#transforming-input)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Typed, validated input](#typed-validated-input)
- [Accessing the request](#accessing-the-request)
- [Request path, host, and method](#request-path-host-and-method)
- [Request headers](#request-headers)
- [Content negotiation](#content-negotiation)
- [Cookies](#cookies)
- [Input](#input)
    - [Retrieving input](#retrieving-input)
    - [Determining if input is present](#determining-if-input-is-present)
    - [Typed input values](#typed-input-values)
    - [Deserializing input](#deserializing-input)
    - [The raw body and JSON](#the-raw-body-and-json)
    - [Old input](#old-input)
- [Files](#files)
    - [Retrieving uploaded files](#retrieving-uploaded-files)
    - [File names, types, and extensions](#file-names-types-and-extensions)
    - [Keeping uploaded files](#keeping-uploaded-files)
- [Input in middleware](#input-in-middleware)
    - [Changing input](#changing-input)
    - [Transforming input](#transforming-input)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every handler answers something the client sent: a sign-up form's fields, an API client's JSON, an uploaded avatar, or an `Accept` header that asks for JSON instead of HTML. Laravel's `Request` holds all of it. -->
どのハンドラーも、クライアントから送信された何かに応答します。ユーザー登録フォームのフィールド、APIクライアントのJSON、アップロードされたアバター、あるいはHTMLではなくJSONを要求する`Accept`ヘッダーなどです。Laravelの`Request`は、そのすべてを保持します。

<!-- For most forms and API endpoints, you won't need the `Request` itself. Describe the input as a struct instead, and Laravel validates it before your handler runs. -->
ほとんどのフォームやAPIエンドポイントでは、`Request`自体は必要ありません。代わりに入力を構造体として定義すると、ハンドラーが実行される前にLaravelが検証します。

<a name="typed-validated-input"></a>
<!-- ## Typed, validated input -->
## Typed, validated input

<!-- Describe the input you expect as a type, and take a `Valid<T>` argument in your handler: -->
想定する入力を型として定義し、ハンドラーで`Valid<T>`引数を受け取ります:

```rust
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(anyone)]
pub struct NewUser {
    #[validate(required, max_length = 100)]
    name: String,
    #[validate(required, email)]
    email: String,
}

pub async fn store(Valid(user): Valid<NewUser>) -> Redirect {
    // Store the user...

    Redirect::route(users::index, ())
}
```

<!-- Your handler runs only when the input fits its type and passes its rules. Otherwise, Laravel redirects a browser form back with its errors and old input, and API clients get a `422` JSON response. `Valid<T>` reads the request body, so it must be the handler's last argument. [Validation](validation.md) lists the available rules. -->
ハンドラーは、入力がその型に適合し、ルールを満たした場合にのみ実行されます。それ以外の場合、Laravelはブラウザーのフォームをエラーと以前の入力とともに元のページへリダイレクトし、APIクライアントには`422`のJSONレスポンスを返します。`Valid<T>`はリクエストボディを読み取るため、ハンドラーの最後の引数でなければなりません。利用可能なルールは[Validation](validation.md)に記載されています。

<!-- When you need headers, cookies, or input that no struct describes, take a `Request` instead. -->
ヘッダー、Cookie、またはどの構造体でも定義されていない入力が必要な場合は、代わりに`Request`を受け取ります。

<a name="accessing-the-request"></a>
<!-- ## Accessing the request -->
## Accessing the request

<!-- To get the current request in a handler, take a `Request` argument: -->
ハンドラーで現在のリクエストを取得するには、`Request`引数を受け取ります:

```rust
use laravel::prelude::*;

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let name = request.string("name").or_abort(422)?;

    // Store the user...

    Ok(Redirect::route(users::index, ()))
}
```

<!-- A handler's `Request` has already read the body, so JSON and form input are ready to use. Like `Valid<T>`, it must be the handler's last argument, so put route parameters and any other arguments before it: -->
ハンドラーの`Request`はすでにボディを読み取っているため、JSONとフォーム入力はすぐに使用できます。`Valid<T>`と同様に、ハンドラーの最後の引数でなければならないため、ルートパラメーターやその他の引数はその前に配置します:

```rust
use laravel::prelude::*;

pub async fn update(Params(id): Params<u64>, request: Request) -> laravel::Result<Redirect> {
    // Update user `id`...

    Ok(Redirect::route(users::index, ()))
}
```

<!-- The examples on the rest of this page call methods on this `request`. -->
このページの以降の例では、この`request`のメソッドを呼び出します。

<a name="request-path-host-and-method"></a>
<!-- ## Request path, host, and method -->
## Request path, host, and method

<!-- These methods describe where the request was sent: -->
これらのメソッドは、リクエストの送信先を示します。

```rust
use laravel::http::Method;

request.path();      // "/users/1"
request.url();       // "https://example.com/users/1", without the query string
request.full_url();  // "https://example.com/users/1?tab=posts"
request.root();      // "https://example.com"
request.host();      // "example.com"
request.is_secure(); // Whether it was made over HTTPS
request.ip();        // The client's IP address

if request.resembles("admin/*") {
    // The path matches the pattern...
}

if request.method() == Method::POST {
    // ...
}
```

<!-- Behind a load balancer, `ip`, `host`, and `is_secure` describe the client's original request only after you [trust the load balancer as a proxy](middleware.md#trusting-proxies). Until then, every request seems to come from the load balancer over plain HTTP. -->
ロードバランサーの背後では、[trust the load balancer as a proxy](middleware.md#trusting-proxies)して初めて、`ip`、`host`、`is_secure`がクライアントの元のリクエストを示すようになります。それまでは、すべてのリクエストがロードバランサーから通常のHTTP経由で送られてきたように見えます。

<!-- To link to the current page with its query string changed, such as for sorting or pagination, use `full_url_with_query` to add or replace parameters, and `full_url_without_query` to remove them. On `https://example.com/users?page=2`: -->
並べ替えやページネーションなどのために、クエリ文字列を変更した現在のページへのリンクを作成するには、`full_url_with_query`でパラメータを追加または置換し、`full_url_without_query`で削除します。`https://example.com/users?page=2`の場合:

```rust
request.full_url_with_query([("sort", "name")]); // "https://example.com/users?page=2&sort=name"
request.full_url_without_query(["page"]);        // "https://example.com/users"
```

<!-- To read a route parameter or check which route matched, such as in middleware, see [Accessing the current route](routing.md#accessing-the-current-route). -->
ミドルウェア内などでルートパラメータを読み取ったり、どのルートに一致したかを確認したりするには、[Accessing the current route](routing.md#accessing-the-current-route)を参照してください。

<a name="request-headers"></a>
<!-- ## Request headers -->
## Request headers

<!-- `header` returns a header's value, or `None` when the client didn't send it. For an API that authenticates with tokens, `bearer_token` reads the token from an `Authorization: Bearer` header: -->
`header`はヘッダーの値を返し、クライアントがそのヘッダーを送信しなかった場合は`None`を返します。トークンで認証するAPIでは、`bearer_token`が`Authorization: Bearer`ヘッダーからトークンを読み取ります。

```rust
let agent = request.header("user-agent"); // Option<&str>
let token = request.bearer_token();       // Option<&str>
let headers = request.headers();          // Every header, as a `HeaderMap`
```

<a name="content-negotiation"></a>
<!-- ## Content negotiation -->
## Content negotiation

<!-- One URL may serve a browser that wants HTML and a script that wants JSON. These methods tell you which kind of response the client wants: -->
1つのURLが、HTMLを求めるブラウザーとJSONを求めるスクリプトに対応することがあります。これらのメソッドは、クライアントがどの種類のレスポンスを求めているかを示します。

```rust
request.expects_json(); // An `api` route, a client that asked for JSON, or an AJAX request
request.wants_json();   // The client's preferred type is JSON
request.ajax();         // An `X-Requested-With: XMLHttpRequest` request
request.prefetch();     // The browser is prefetching the page
```

<!-- The [error handler](errors.md) uses `expects_json` to choose between a JSON error and an HTML page, so clients of `api` routes get JSON errors even without an `Accept` header. -->
[error handler](errors.md)は`expects_json`を使用してJSONエラーとHTMLページのどちらを返すかを選択するため、`api`ルートのクライアントは、`Accept`ヘッダーがなくてもJSONエラーを受け取ります。

<!-- To respond in whichever format the client prefers, pass the types you offer to `prefers`. It follows the `Accept` header's order and quality values, accepts short names such as `"json"`, and returns `None` when the client accepts none of them. This handler serves a docs page as Markdown to AI agents that ask for it, and as HTML to browsers: -->
クライアントが希望する形式で応答するには、提供する型を `prefers` に渡します。これは `Accept` ヘッダーの順序と品質値に従い、`"json"` などの短い名前を受け付け、クライアントがいずれの型も受け入れない場合は `None` を返します。このハンドラーは、Markdown を要求する AI エージェントにはドキュメントページを Markdown として、ブラウザーには HTML として提供します:

```rust
use laravel::http::header;
use laravel::prelude::*;

pub async fn show(request: Request) -> Response {
    let markdown = "# Installation\n\nRun `cargo install laravel-rust-cli`.";

    match request.prefers(&["text/html", "text/markdown"]) {
        Some("text/markdown") => ([(header::CONTENT_TYPE, "text/markdown")], markdown).into_response(),
        _ => view("docs.page", data! { markdown }).into_response(),
    }
}
```

<!-- To check whether the client accepts a type at all, such as before you offer a CSV export, use `accepts(&["text/csv"])`. -->
CSV エクスポートを提供する前などに、クライアントがある型を受け入れるかどうかを確認するには、`accepts(&["text/csv"])` を使用します。

<a name="cookies"></a>
<!-- ## Cookies -->
## Cookies

<!-- To read a cookie the browser sent, such as the theme a user picked, use `cookie`. On routes in the `web` group, Laravel encrypts cookies, so `cookie` returns the decrypted value, and `None` for a cookie the browser changed: -->
ユーザーが選択したテーマなど、ブラウザーが送信した Cookie を読み取るには、`cookie` を使用します。`web` グループのルートでは Laravel が Cookie を暗号化するため、`cookie` は復号された値を返し、ブラウザーが変更した Cookie に対しては `None` を返します:

```rust
let theme = request.cookie("theme"); // Option<String>
```

<!-- To set or delete cookies, attach them to the response, as [Cookies](cookies.md#sending-cookies) describes. -->
Cookie を設定または削除するには、[Cookies](cookies.md#sending-cookies) の説明に従ってレスポンスに Cookie を添付します。

<a name="input"></a>
<!-- ## Input -->
## Input

<a name="retrieving-input"></a>
<!-- ### Retrieving input -->
### Retrieving input

<!-- Input merges the query string with a JSON, URL-encoded, or `multipart/form-data` body, so you read it the same way whichever HTTP method or content type the request used: -->
入力はクエリ文字列と JSON、URL エンコード形式、または `multipart/form-data` のボディを統合するため、リクエストで使用された HTTP メソッドやコンテンツタイプにかかわらず、同じ方法で読み取れます:

```rust
let all = request.all();          // &Map<String, Value>
let name = request.input("name"); // Option<&Value>
```

<!-- Use "dot" notation to reach nested input, whether from a JSON body or form fields such as `user[name]` and `tags[]`: -->
JSON ボディからの入力でも、`user[name]` や `tags[]` などのフォームフィールドからの入力でも、ネストされた入力にアクセスするには「ドット」記法を使用します:

```rust
let name = request.input("user.name");
let first_tag = request.input("tags.0");
```

<!-- To read only the query string, ignoring the body, use `query`: -->
ボディを無視してクエリ文字列だけを読み取るには、`query` を使用します:

```rust
let search = request.query("search"); // Option<String>
```

<!-- To retrieve some of the top-level fields, use `only` or `except`. Both return a new map: -->
最上位のフィールドの一部を取得するには、`only` または `except` を使用します。どちらも新しいマップを返します:

```rust
let credentials = request.only(&["email", "password"]);
let everything_else = request.except(&["password"]);
```

<!-- The default middleware trim whitespace from input, except passwords, and turn empty strings into `null`, in the query string and the body alike. You may turn either off, or exempt a field, as [Customizing the defaults](middleware.md#customizing-the-defaults) shows. A body over the route's [size limit](middleware.md#body-size) gets a `413 Content Too Large` response before your handler runs. -->
デフォルトのミドルウェアは、クエリ文字列とボディの両方で、パスワードを除く入力の前後の空白を取り除き、空文字列を`null`に変換します。[Customizing the defaults](middleware.md#customizing-the-defaults)で示すように、どちらかの処理を無効にしたり、フィールドを対象外にしたりできます。ボディがルートの[size limit](middleware.md#body-size)を超える場合、ハンドラーが実行される前に`413 Content Too Large`レスポンスが返されます。

<a name="determining-if-input-is-present"></a>
<!-- ### Determining if input is present -->
### Determining if input is present

<!-- `has` tells you whether a field is present, even when its value is empty. `filled` also requires a value that isn't `null`, blank, or an empty list: -->
`has`は、値が空であっても、フィールドが存在するかどうかを示します。`filled`ではさらに、値が`null`、空白、空のリストのいずれでもないことが必要です。

```rust
if request.has("name") {
    // ...
}

if request.filled("name") {
    // ...
}
```

<!-- `has_any` checks whether any of several fields is present, and `missing` whether a field is absent: -->
`has_any`は複数のフィールドのいずれかが存在するかどうかを確認し、`missing`はフィールドが存在しないかどうかを確認します。

```rust
if request.has_any(&["name", "email"]) {
    // ...
}

if request.missing("name") {
    // ...
}
```

<a name="typed-input-values"></a>
<!-- ### Typed input values -->
### Typed input values

<!-- Input values are JSON, and a form sends every value as text. These methods retrieve a value as the type you want: -->
入力値はJSONで、フォームはすべての値をテキストとして送信します。次のメソッドは、必要な型で値を取得します。

```rust
let name = request.string("name");            // Option<&str>
let age = request.integer("age");             // Option<i64>, parsing strings from forms
let subscribe = request.boolean("subscribe"); // bool
```

<!-- `boolean` suits checkboxes. It returns `true` for `true`, `1`, `"1"`, `"true"`, `"on"`, and `"yes"`, and `false` for everything else, including missing input. -->
`boolean`はチェックボックスに適しています。`true`、`1`、`"1"`、`"true"`、`"on"`、`"yes"`に対しては`true`を返し、入力がない場合も含め、それ以外のすべてに対して`false`を返します。

<!-- For any other type, such as a date, an enum, a float, or a list, use `get`. It parses numbers and booleans from form and query string text, and returns `None` for missing input. A value that doesn't fit the type is a `422` error that names the field: -->
日付、列挙型、浮動小数点数、リストなど、その他の型には`get`を使用します。フォームやクエリ文字列のテキストから数値と真偽値を解析し、入力がない場合は`None`を返します。値が型に適合しない場合は、フィールド名を示す`422`エラーになります。

```rust
use laravel::time::civil::Date;

#[derive(Deserialize)]
#[serde(rename_all = "snake_case")]
enum Status {
    Active,
    Archived,
}

let status: Option<Status> = request.get("status")?;
let max_price: f64 = request.get("max_price")?.unwrap_or(100.0);
let since: Option<Date> = request.get("since")?;
```

<a name="deserializing-input"></a>
<!-- ### Deserializing input -->
### Deserializing input

<!-- When a handler needs several fields, deserialize the input into a type of your own with `parse`. Unlike `Valid<T>`, `parse` only decodes the input, and doesn't run validation rules: -->
ハンドラーで複数のフィールドが必要な場合は、`parse`を使って入力を独自の型にデシリアライズします。`Valid<T>`とは異なり、`parse`は入力のデコードのみを行い、バリデーションルールは実行しません。

```rust
use laravel::prelude::*;

#[derive(Deserialize)]
pub struct NewUser {
    name: String,
    email: String,
    #[serde(default)]
    subscribe: bool,
}

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let user: NewUser = request.parse()?;

    // Store the user...

    Ok(Redirect::route(users::index, ()))
}
```

<!-- `parse` reads form text as whatever type the field asks for, so `age=42` becomes a `u32`, and a checked checkbox's `on` becomes `true`. Nested fields such as `address[city]` or `items[0][sku]` deserialize into nested structs and lists. -->
`parse`はフォームのテキストをフィールドが要求する型として読み取るため、`age=42`は`u32`になり、チェックされたチェックボックスの`on`は`true`になります。`address[city]`や`items[0][sku]`などのネストされたフィールドは、ネストされた構造体やリストにデシリアライズされます。

<!-- If the input doesn't fit, `parse` fails with [`InvalidInput`](errors.md#invalid-input), which names every wrong field with a message such as "The email field is required." As with a failed validation, Laravel redirects a browser form back, and gives other requests a `422`. -->
入力が型に適合しない場合、`parse` は [`InvalidInput`](errors.md#invalid-input) で失敗します。これには、問題のあるすべてのフィールド名と、「The email field is required.」などのメッセージが含まれます。バリデーションに失敗した場合と同様に、Laravel はブラウザのフォームを元のページにリダイレクトし、それ以外のリクエストには `422` を返します。

<a name="the-raw-body-and-json"></a>
<!-- ### The raw body and JSON -->
### The raw body and JSON

<!-- Input is always a map of fields, so a JSON body that's a list or a single value, such as `[{"sku": "A"}]`, isn't available as input. Deserialize the whole body into any type with `json` instead: -->
入力は常にフィールドのマップなので、`[{"sku": "A"}]` のようなリストや単一の値である JSON ボディは、入力として利用できません。代わりに `json` を使って、ボディ全体を任意の型にデシリアライズします。

```rust
use laravel::prelude::*;

#[derive(Deserialize)]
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

<!-- A body that isn't JSON is a `400` error. JSON that doesn't fit the type is a `422` error that names the field, such as "The 1.sku field is required." -->
JSON ではないボディは `400` エラーになります。型に適合しない JSON は、「The 1.sku field is required.」のようにフィールド名を示す `422` エラーになります。

<!-- When you need the exact bytes the client sent, such as to verify a webhook's signature, use `content`. It returns `None` for `multipart/form-data` bodies: -->
Webhook の署名を検証する場合など、クライアントが送信した正確なバイト列が必要なときは、`content` を使います。`multipart/form-data` のボディに対しては `None` を返します。

```rust
let payload = request.content().or_abort(400)?;
let signature = request.header("stripe-signature").or_abort(400)?;

// Verify the signature against the payload...
```

<a name="old-input"></a>
<!-- ### Old input -->
### Old input

<!-- When a form fails validation, Laravel flashes its input to the session, so you can refill the form with what the user typed. Templates read it with `old`, as [Displaying errors and old input](validation.md#errors-and-old-input) shows. In a handler, call `old` on the request with the type you expect: -->
フォームのバリデーションに失敗すると、Laravel はその入力をフラッシュデータとしてセッションに保存するため、ユーザーが入力した内容をフォームに再設定できます。テンプレートでは、[Displaying errors and old input](validation.md#errors-and-old-input) に示すように `old` で読み取ります。ハンドラでは、想定する型を指定してリクエストの `old` を呼び出します。

```rust
let name: Option<String> = request.old("name");
let tags = request.old::<Vec<String>>("tags").unwrap_or_default();
```

<!-- `old` returns `None` when the field is absent, its value isn't the type you asked for, or the request has no session. To flash input yourself, such as after a check of your own fails, redirect with `Redirect::back().with_input(request.all())`. [Inertia](inertia.md) forms keep their own input, so they don't need `old`. -->
`old` は、フィールドが存在しない場合、その値が指定した型ではない場合、またはリクエストにセッションがない場合に `None` を返します。独自のチェックに失敗した後などに、自分で入力をフラッシュデータとして保存するには、`Redirect::back().with_input(request.all())` を使ってリダイレクトします。[Inertia](inertia.md) フォームは自身の入力を保持するため、`old` は必要ありません。

<a name="files"></a>
<!-- ## Files -->
## Files

<a name="retrieving-uploaded-files"></a>
<!-- ### Retrieving uploaded files -->
### Retrieving uploaded files

<!-- When a user uploads an avatar or attaches photos to a post, the files arrive in a `multipart/form-data` body, and you read the form's other fields as ordinary input. Retrieve an uploaded file with `file`, which returns an `UploadedFile`: -->
ユーザーがアバターをアップロードしたり、投稿に写真を添付したりすると、ファイルは `multipart/form-data` のボディで届き、フォームの他のフィールドは通常の入力として読み取ります。アップロードされたファイルは、`UploadedFile` を返す `file` で取得します。

```rust
use laravel::prelude::*;

pub async fn update(request: Request) -> laravel::Result<Redirect> {
    if let Some(avatar) = request.file("avatar") {
        // ...
    }

    Ok(Redirect::back())
}
```

<!-- `has_file("avatar")` checks for a file. A file input left empty uploads nothing, so `has_file` is `false` for it. -->
`has_file("avatar")` はファイルの有無を確認します。空のままのファイル入力からは何もアップロードされないため、その入力の `has_file` は `false` になります。

<!-- File fields use "dot" notation like input, so a `multiple` input named `photos[]` gives you `photos.0`, `photos.1`, and so on. `files` returns all of them at once: -->
ファイルフィールドは入力と同じように「ドット」記法を使うため、`photos[]` という名前の `multiple` 入力からは、`photos.0`、`photos.1` などを取得できます。`files` はそれらをすべて一度に返します:

```rust
for photo in request.files("photos") {
    // ...
}
```

<!-- To check a file's type and size before you use it, declare it as an `UploadedFile` field of a [validated struct](validation.md#files). -->
ファイルを使用する前に種類とサイズを確認するには、[validated struct](validation.md#files) の `UploadedFile` フィールドとして宣言します。

<!-- A form with uploads may be up to 16 MB, and may upload at most 20 files. Give routes that accept large files a [`LimitUploads`](middleware.md#body-size) of their own, such as `.middleware(LimitUploads::megabytes(100))`, and set `SERVER_MAX_FILE_UPLOADS` to allow more files. A form over a limit gets a `413` response. -->
アップロードを含むフォームのサイズは最大 16 MB で、アップロードできるファイル数は最大 20 個です。大きなファイルを受け付けるルートには、`.middleware(LimitUploads::megabytes(100))` のように専用の [`LimitUploads`](middleware.md#body-size) を指定し、より多くのファイルを許可するには `SERVER_MAX_FILE_UPLOADS` を設定してください。制限を超えたフォームには `413` レスポンスが返されます。

<a name="file-names-types-and-extensions"></a>
<!-- ### File names, types, and extensions -->
### File names, types, and extensions

<!-- An `UploadedFile` describes the uploaded file: -->
`UploadedFile` はアップロードされたファイルの情報を表します:

```rust
let name = avatar.client_name();          // "Taylor's photo.PNG"
let size = avatar.size();                 // In bytes
let content_type = avatar.content_type(); // Some("image/png")
let extension = avatar.extension();       // Some("png")
```

<!-- Laravel detects `content_type` and `extension` from the file's bytes, not from the name the user gave it. They're `None` for formats it doesn't recognize, such as plain text. -->
Laravel は、ユーザーが付けた名前ではなく、ファイルのバイト列から `content_type` と `extension` を検出します。プレーンテキストなど、認識できない形式では、これらは `None` になります。

<!--
> [!WARNING]
> `client_name`, `client_extension`, and `client_content_type` return what the user's browser claimed. Never trust them to decide what a file is, and never use the client name as a path.
-->
> [!WARNING]
> `client_name`、`client_extension`、`client_content_type` は、ユーザーのブラウザーが申告した情報を返します。ファイルが何であるかを判断する際にこれらを決して信用せず、クライアント側の名前をパスとして決して使用しないでください。

<!-- To read the file yourself, such as to import a CSV, `bytes` returns its contents, and `path` returns where the temporary file is: -->
CSV のインポートなどでファイルを自分で読み取る場合、`bytes` はその内容を返し、`path` は一時ファイルの場所を返します:

```rust
let contents = avatar.bytes().await?; // Vec<u8>
```

<a name="keeping-uploaded-files"></a>
<!-- ### Keeping uploaded files -->
### Keeping uploaded files

<!-- Laravel saves uploads in a temporary directory, and deletes each one once the request is done with it. To keep an upload, copy it to a [filesystem disk](filesystem.md): -->
Laravel はアップロードされたファイルを一時ディレクトリに保存し、リクエストが各ファイルを使い終わると削除します。アップロードされたファイルを保持するには、[filesystem disk](filesystem.md) にコピーしてください:

```rust
let path = avatar.store("avatars").disk("public").await?;
let path = avatar.store_as("avatars", "profile.png").disk("public").await?;
```

<!-- `store` generates a filename, and `store_as` uses yours. Both return the file's path on the disk, which you may save in your database. Leave out `.disk(..)` to use the default disk. -->
`store` はファイル名を生成し、`store_as` は指定したファイル名を使用します。どちらもディスク上のファイルのパスを返し、そのパスをデータベースに保存できます。デフォルトのディスクを使用するには、`.disk(..)` を省略してください。

<a name="input-in-middleware"></a>
<!-- ## Input in middleware -->
## Input in middleware

<!-- [Middleware](middleware.md) receive a `Request` too, with the query string already in its input. The request doesn't read its body until something asks for it, though, so fields from a form or JSON body aren't there yet. To read body input in middleware, load it first: -->
[Middleware](middleware.md) も `Request` を受け取り、その入力にはすでにクエリ文字列が含まれています。ただし、リクエストは何かがボディを要求するまでボディを読み込まないため、フォームや JSON ボディのフィールドはまだ含まれていません。ミドルウェアでボディの入力を読み取るには、まず読み込んでください:

```rust
use laravel::http::{Next, Request, Response, middleware};

#[middleware]
pub async fn log_login_attempts(mut request: Request, next: Next) -> laravel::Result<Response> {
    request.load_input().await?;

    tracing::info!(email = request.string("email"), "Login attempt");

    Ok(next.run(request).await)
}
```

<a name="changing-input"></a>
<!-- ### Changing input -->
### Changing input

<!-- Middleware may change the input the rest of your application sees, such as to add a field that every handler behind it reads. `merge` adds input, replacing any fields with the same names, and `replace` replaces all input. Both read the body first, so they're `async`: -->
ミドルウェアは、後続のすべてのハンドラーが読み取るフィールドを追加するなど、アプリケーションの残りの部分が参照する入力を変更できます。`merge` は入力を追加し、同じ名前のフィールドがあれば置き換えます。`replace` はすべての入力を置き換えます。どちらも最初にボディを読み込むため、`async` です:

```rust
request.merge(json!({ "source": "api" })).await?;
```

<a name="transforming-input"></a>
<!-- ### Transforming input -->
### Transforming input

<!-- To change input whenever it's read, without forcing the body to load, use `transform_input`. The transform runs on the input the request has so far, and again on the body when the request reads it. `TrimStrings` and `ConvertEmptyStringsToNull` work this way. This middleware lowercases the `email` field: -->
ボディを強制的に読み込まずに、入力が読み取られるたびに変更するには、`transform_input` を使用します。この変換は、リクエストがその時点で保持している入力に対して実行され、リクエストがボディを読み取る際に、ボディに対して再び実行されます。`TrimStrings` と `ConvertEmptyStringsToNull` はこのように動作します。このミドルウェアは `email` フィールドを小文字に変換します:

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
