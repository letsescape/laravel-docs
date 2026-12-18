<!-- # Responses -->
# Responses

- [Introduction](#introduction)
- [Creating responses](#creating-responses)
    - [Strings and JSON](#strings-and-json)
    - [HTML](#html)
    - [Inertia](#inertia)
    - [Created and no content](#created-and-no-content)
    - [Status codes and headers](#status-codes-and-headers)
    - [Cookies](#cookies)
- [Redirects](#redirects)
    - [Redirecting to routes](#redirecting-to-routes)
    - [Redirecting with flashed session data](#redirecting-with-flashed-session-data)
    - [Redirecting to the intended page](#redirecting-to-the-intended-page)
    - [Redirect status codes](#redirect-status-codes)
- [Files](#files)
    - [File downloads](#file-downloads)
    - [File responses](#file-responses)
    - [Downloads of generated content](#downloads-of-generated-content)
- [Streamed responses](#streamed-responses)
    - [Streamed JSON responses](#streamed-json-responses)
    - [Event streams](#event-streams)
- [Responses of your own](#responses-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every route and handler in your application returns an HTTP response to send back to the user's browser or API client. You rarely need to build an HTTP response by hand, because Laravel converts any value that implements `IntoResponse` into a full response. -->
アプリケーションのすべてのルートとハンドラーは、ブラウザーや API クライアントに返す HTTP レスポンスを返します。Laravel は `IntoResponse` を実装する値を完全なレスポンスに変換するため、手作業で組み立てる必要はほとんどありません。

<!-- Whether a handler returns plain text, JSON, a rendered view, a redirect, a file download, or a live stream, Laravel takes care of the status code, headers, and body for you. -->
プレーンテキスト、JSON、レンダリングしたビュー、リダイレクト、ファイルダウンロード、ライブストリームのいずれを返しても、Laravel がステータスコード、ヘッダー、ボディを処理します。

<a name="creating-responses"></a>
<!-- ## Creating responses -->
## Creating responses

<a name="strings-and-json"></a>
<!-- ### Strings and JSON -->
### Strings and JSON

<!-- The most basic response is a string, which Laravel sends as plain text: -->
最も基本的なレスポンスは文字列で、Laravel はプレーンテキストとして送ります。

```rust
use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route.get("/", async || "Hello World");
}
```

<!-- When building an API or returning structured data, wrap any `Serialize` value in `Json`. Laravel serializes the value and sets the `Content-Type` header to `application/json`: -->
API を構築する場合や構造化データを返す場合は、任意の `Serialize` 値を `Json` でラップします。Laravel は値をシリアライズし、`Content-Type` ヘッダを `application/json` に設定します。

```rust
use laravel::prelude::*;
use serde::Serialize;

#[derive(Serialize)]
pub struct Health {
    pub status: &'static str,
    pub version: &'static str,
}

pub async fn health() -> Json<Health> {
    Json(Health {
        status: "ok",
        version: "1.0.0",
    })
}
```

<!-- For quick, ad-hoc JSON payloads where defining a struct feels like overkill, you may use `serde_json::json!` instead: -->
構造体を定義するほどではない、その場限りの JSON ペイロードには、代わりに `serde_json::json!` を使用できます。

```rust
use laravel::prelude::*;
use serde_json::{Value, json};

pub async fn status() -> Json<Value> {
    Json(json!({
        "status": "ok",
        "version": "1.0.0",
    }))
}
```

<!-- Since [models](models.md) implement `Serialize`, you may also return a model or a list of models wrapped in `Json`: -->
[models](models.md) は `Serialize` を実装しているため、モデルやモデルのリストも `Json` で包んで返せます。

```rust
use laravel::prelude::*;

use crate::models::User;

pub async fn index() -> laravel::Result<Json<Vec<User>>> {
    let users = User::all().await?;

    Ok(Json(users))
}
```

<!-- Any field marked `#[serde(skip)]` is left out of the JSON output. Your application's `User` model skips its `password` and `remember_token` fields this way, so they aren't exposed in JSON responses. -->
`#[serde(skip)]` を付けたフィールドは JSON 出力から除外されます。アプリケーションの `User` モデルはこの方法で `password` と `remember_token` を除外し、JSON レスポンスに露出しないようにしています。

<a name="html"></a>
<!-- ### HTML -->
### HTML

<!-- When you want to render an HTML page on the server, return a [view](views.md): -->
サーバーで HTML ページをレンダリングするには [view](views.md) を返します。

```rust
use laravel::prelude::*;
use laravel::view::View;

pub async fn about() -> View {
    view("about", data! { company => "Laravel" })
}
```

<!-- Sometimes you already have HTML that you trust, like a terms of service page that your build step generates from Markdown. Wrap it in `Html::raw` to send it as HTML without escaping it: -->
ビルドステップで Markdown から生成する利用規約ページのように、信頼できる HTML がすでにある場合もあります。エスケープせずに HTML として送信するには、`Html::raw` でラップします:

```rust
use laravel::view::Html;

pub async fn terms() -> Html {
    Html::raw(include_str!("../../../resources/terms.html"))
}
```

<a name="inertia"></a>
<!-- ### Inertia -->
### Inertia

<!-- If you'd like to build your frontend in React, Vue, or Svelte without building and maintaining a separate API, you may return an [Inertia](inertia.md) response instead of a server-rendered view. Pass the name of your frontend page component and its props to `inertia::render`: -->
独立した API を構築・保守せずに React、Vue、Svelte でフロントエンドを作りたい場合は、サーバーレンダリングのビューの代わりに [Inertia](inertia.md) レスポンスを返せます。ページコンポーネント名と props を `inertia::render` に渡します。

```rust
use laravel::inertia::{self, Page, props};

use crate::models::Post;

pub async fn show(post: Post) -> Page {
    inertia::render("Posts/Show", props! { post })
}
```

<!-- To learn more about rendering Inertia pages, sharing data, and handling forms on the frontend, check out the [Inertia guide](inertia.md). -->
Inertia ページのレンダリング、データ共有、フロントエンドのフォーム処理は [Inertia guide](inertia.md) を参照してください。

<a name="created-and-no-content"></a>
<!-- ### Created and no content -->
### Created and no content

<!-- When building a JSON API, you'll usually respond with `201 Created` after creating a resource and `204 No Content` after deleting one. Laravel provides `Created` to serialize a value as JSON with a `201` status, and `NoContent` to send an empty `204` response. -->
JSON API では通常、リソース作成後に `201 Created`、削除後に `204 No Content` を返します。Laravel は値を JSON にシリアライズして `201` を返す `Created` と、空の `204` レスポンスを送る `NoContent` を提供します。

<!-- In this `posts` handler module, `NewPost` is the post's [fill struct](models.md#fill-structs), `store` creates the post for the logged-in user, and `destroy` deletes the post that the route names: -->
次の `posts` ハンドラーモジュールでは、`NewPost` が投稿の [fill struct](models.md#fill-structs)、`store` がログインユーザーの投稿作成、`destroy` がルートで指定された投稿の削除を担当します。

```rust
use laravel::http::{Created, NoContent};
use laravel::model::create;
use laravel::prelude::*;

use crate::models::{Post, User};

#[laravel::input(fills = Post)]
#[validate(authenticated)]
pub struct NewPost {
    #[validate(required, max_length(255))]
    pub title: String,
    #[validate(required)]
    pub body: String,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Created<Post>> {
    let post = create!(Post { user: &user, ..input }).await?;

    Ok(Created(post))
}

pub async fn destroy(post: Post) -> laravel::Result<NoContent> {
    post.delete().await?;

    Ok(NoContent)
}
```

<!-- If you'd also like to tell the client where the new resource lives, attach a `Location` header with its URL. Calling `with_header` on `Created` turns it into a `Response`, so the handler returns `laravel::Result<Response>`: -->
新しいリソースの場所も伝えるには、URL を持つ `Location` ヘッダーを追加します。`Created` で `with_header` を呼ぶと `Response` になるため、ハンドラーは `laravel::Result<Response>` を返します。

```rust
pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Response> {
    let post = create!(Post { user: &user, ..input }).await?;

    let location = route!(posts::show, &post)?;

    Ok(Created(post).with_header("location", location))
}
```

<a name="status-codes-and-headers"></a>
<!-- ### Status codes and headers -->
### Status codes and headers

<!-- Sometimes a handler needs to respond with a status code other than `200 OK`, like `202 Accepted` after queuing a background export. To set a status code, return it in a tuple with your response body: -->
バックグラウンドでのエクスポートをキューに追加した後に `202 Accepted` を返す場合など、ハンドラーが `200 OK` 以外のステータスコードで応答する必要があることもあります。ステータスコードを設定するには、レスポンスボディとともにタプルで返します:

```rust
use laravel::prelude::*;

pub async fn export() -> (StatusCode, &'static str) {
    // Queue the export...

    (StatusCode::ACCEPTED, "Your export is being prepared.")
}
```

<!-- You may also change the status code of any response with `with_status`, passing either a `StatusCode` or a numeric status code. On `View` and `Page`, `with_status` keeps the concrete type: -->
`with_status` に `StatusCode` または数値を渡して変更することもできます。`View` と `Page` では `with_status` が具体的な型を維持します。

```rust
pub async fn readiness() -> Response {
    "Database unavailable".with_status(StatusCode::SERVICE_UNAVAILABLE)
}
```

<!-- To attach a header to any response, call `with_header`, or call `with_headers` to attach several headers at once. A header you attach replaces any existing header of the same name, including defaults like a view's `Content-Type`: -->
任意のレスポンスにヘッダーを付加するには `with_header` を呼び出し、複数のヘッダーを一度に付加するには `with_headers` を呼び出します。付加したヘッダーは、ビューの `Content-Type` などのデフォルト値も含め、同じ名前の既存のヘッダーを置き換えます:

```rust
use laravel::prelude::*;
use laravel::view::View;

pub async fn feed() -> View {
    view("feed", data! {}).with_header("content-type", "application/rss+xml")
}

pub async fn show() -> View {
    view("reports.show", data! {}).with_headers([
        ("cache-control", "no-store"),
        ("x-frame-options", "DENY"),
    ])
}
```

<!-- When different branches of a handler return different kinds of responses, Rust requires the handler to return a single type. Return `Response` and call `.into_response()` on each branch. If the handler also uses `?`, return `laravel::Result<Response>` and wrap each branch in `Ok(..)`: -->
ハンドラーの分岐ごとに異なるレスポンスを返す場合も、Rust では返却型を一つにする必要があります。`Response` を返し、各分岐で `.into_response()` を呼びます。`?` も使う場合は `laravel::Result<Response>` を返し、各分岐を `Ok(..)` で包みます。

```rust
use laravel::prelude::*;

pub async fn show(request: Request) -> Response {
    let report = json!({ "title": "Q3 Sales", "total": 1_200 });

    if request.wants_json() {
        return Json(report).into_response();
    }

    view("reports.show", data! { report }).into_response()
}
```

<a name="cookies"></a>
<!-- ### Cookies -->
### Cookies

<!-- Sometimes a handler needs to store a small value in the user's browser, like their preferred color theme. You may attach a cookie to any outgoing response with `with_cookie`, and expire a cookie early with `without_cookie`: -->
ハンドラーで、好みのカラーテーマなどの小さな値をユーザーのブラウザーに保存する必要があることもあります。`with_cookie` を使うと任意の送信レスポンスに Cookie を付加でき、`without_cookie` を使うと Cookie を期限前に失効させることができます:

```rust
use laravel::prelude::*;

pub async fn update_theme() -> Redirect {
    Redirect::back().with_cookie(("theme", "dark"))
}

pub async fn forget_theme() -> Redirect {
    Redirect::back().without_cookie("theme")
}
```

<!-- To learn more about cookie lifetimes, attributes, and how Laravel encrypts cookies, check out the [cookies guide](cookies.md). -->
Cookie の有効期間、属性、Laravel の暗号化については [cookies guide](cookies.md) を参照してください。

<a name="redirects"></a>
<!-- ## Redirects -->
## Redirects

<!-- After saving a form or completing an action, you'll usually send the user to another page rather than render one directly. To redirect to a path or a full URL (for example, a payment provider's checkout page), return `Redirect::to`. To send the user back to the page they came from, return `Redirect::back()`: -->
フォームを保存したりアクションを完了したりした後は、通常、ページを直接レンダリングするのではなく、ユーザーを別のページに移動させます。パスまたは完全な URL（たとえば、決済プロバイダーのチェックアウトページ）にリダイレクトするには、`Redirect::to` を返します。ユーザーを元のページに戻すには、`Redirect::back()` を返します:

```rust
use laravel::prelude::*;

pub async fn dashboard() -> Redirect {
    Redirect::to("/home/dashboard")
}

pub async fn update() -> Redirect {
    // Save the user's settings...

    Redirect::back()
}
```

<!-- You don't need to redirect back yourself when a submitted form is invalid. [Validation](validation.md#validation-responses) handles that for you by redirecting the user back to the form with the validation errors and their previous input. -->
送信フォームが無効な場合、自分で戻す処理を書く必要はありません。[Validation](validation.md#validation-responses) がエラーと前回の入力を伴ってフォームへリダイレクトします。

<a name="redirecting-to-routes"></a>
<!-- ### Redirecting to routes -->
### Redirecting to routes

<!-- To redirect to one of your application's routes, pass [its handler](routing.md#routes-are-identified-by-their-handlers) to `redirect!` (available in the [prelude](prelude.md)). Route parameters work as they do in [`route!`](urls.md#route-parameters): pass the handler alone when the route has no parameters, pass positional parameters like a model, or pass named `key = value` pairs. This handler creates a post from the [`NewPost`](#created-and-no-content) form and redirects to the new post's page: -->
アプリケーションのルートのいずれかにリダイレクトするには、[its handler](routing.md#routes-are-identified-by-their-handlers) を `redirect!`（[prelude](prelude.md) で利用可能）に渡します。ルートパラメーターは [`route!`](urls.md#route-parameters) と同じように機能します。ルートにパラメーターがない場合はハンドラーのみを渡し、モデルなどの位置パラメーターを渡すか、名前付きの `key = value` ペアを渡します。このハンドラーは [`NewPost`](#created-and-no-content) フォームから投稿を作成し、新しい投稿のページにリダイレクトします:

```rust
use laravel::model::create;
use laravel::prelude::*;

use crate::models::{Post, User};

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Redirect> {
    let post = create!(Post { user: &user, ..input }).await?;

    Ok(redirect!(posts::show, &post))
}
```

<!-- To attach query parameters to a redirect (the active tab or a filter, for example), pass named parameters directly or chain `with_query` with any `Serialize` value (key-value pairs or a struct). To scroll the user to a specific section of the destination page, like the comments section of a post, chain `with_fragment`. For example, this redirects to `/posts/42?tab=comments#reply`: -->
リダイレクトにクエリパラメーター（アクティブなタブやフィルターなど）を付加するには、名前付きパラメーターを直接渡すか、任意の `Serialize` 値（キーと値のペアまたは構造体）を指定して `with_query` をチェーンします。投稿のコメント欄など、移動先ページの特定のセクションまでスクロールさせるには、`with_fragment` をチェーンします。たとえば、次の例では `/posts/42?tab=comments#reply` にリダイレクトします:

```rust
redirect!(posts::show, &post)
    .with_query([("tab", "comments")])
    .with_fragment("reply")
```

<!-- When you need a function rather than a macro, call `Redirect::route(handler, params)` directly. -->
マクロではなく関数が必要なら `Redirect::route(handler, params)` を直接呼びます。

<a name="redirecting-with-flashed-session-data"></a>
<!-- ### Redirecting with flashed session data -->
### Redirecting with flashed session data

<!-- Redirecting to a new page and [flashing data to the session](session.md#flash-data) often go together, like showing a banner that confirms a form was saved. To flash a value for the next request, chain `with` onto the redirect: -->
フォームが保存されたことを確認するバナーを表示する場合など、新しいページへのリダイレクトと [flashing data to the session](session.md#flash-data) はよく組み合わせて使われます。次のリクエスト用に値をフラッシュするには、リダイレクトに `with` をチェーンします:

```rust
use laravel::prelude::*;

pub async fn update() -> Redirect {
    // Update the user's profile...

    Redirect::back().with("status", "Profile updated!")
}
```

<!-- The flashed value is available only for the next request. A view may read it with [`session("status")`](templates.md#session-data). Because `with` stores the value in the session, it only works on routes in the `web` middleware group. -->
フラッシュ値は次のリクエストだけで利用できます。ビューでは [`session("status")`](templates.md#session-data) で読みます。`with` はセッションに保存するため、`web` グループのルートでのみ動作します。

<!-- When redirecting from an Inertia handler, use [`inertia::flash`](inertia.md#flash-data) so the destination page receives the message in its `flash` field. An Inertia page can read a value from `Redirect::with` only if you pass it as a prop, for example by [sharing a session key](inertia.md#expired-pages). -->
Inertia ハンドラーからのリダイレクトでは [`inertia::flash`](inertia.md#flash-data) を使うと、移動先の `flash` フィールドでメッセージを受け取れます。`Redirect::with` の値を読むには、[sharing a session key](inertia.md#expired-pages) などで prop として渡す必要があります。

<a name="redirecting-to-the-intended-page"></a>
<!-- ### Redirecting to the intended page -->
### Redirecting to the intended page

<!-- When a guest visits a page that requires authentication, [`Authenticate`](authentication.md#redirecting-guests) stores that URL in the session and sends them to your login page. After they log in, `Redirect::intended` sends them on to the page they originally requested. If no intended URL was stored in the session, it falls back to the route you pass it: -->
ゲストが認証の必要なページへアクセスすると、[`Authenticate`](authentication.md#redirecting-guests) が URL をセッションに保存してログインへ送ります。ログイン後、`Redirect::intended` は最初に要求したページへ移動させます。保存 URL がなければ、渡したルートを使います。

```rust
use laravel::prelude::*;

pub async fn store() -> Redirect {
    // Log the user in...

    Redirect::intended(dashboard::show, ())
}
```

<a name="redirect-status-codes"></a>
<!-- ### Redirect status codes -->
### Redirect status codes

<!-- By default, redirects respond with a `302 Found` status code. If you need a different status code, pass a number or a `StatusCode` to `status`, or call `permanent` for a `301 Moved Permanently` redirect: -->
リダイレクトのデフォルトは `302 Found` です。別のコードは `status` に数値や `StatusCode` を渡して指定し、`301 Moved Permanently` には `permanent` を呼びます。

```rust
Redirect::to("/login").status(303);
Redirect::to("/new-home").permanent();
```

<!-- If your application uses Inertia, Laravel [automatically turns `302` redirects into `303`](inertia.md#redirects) after `PUT`, `PATCH`, and `DELETE` requests, so you don't need to set the status yourself. -->
Inertia を使用する場合、`PUT`、`PATCH`、`DELETE` の後は Laravel が自動で 302 を 303 に変更するため（[automatically turns `302` redirects into `303`](inertia.md#redirects)）、自分で設定する必要はありません。

<a name="files"></a>
<!-- ## Files -->
## Files

<!-- Some files shouldn't be publicly accessible, such as invoices and reports that only their owner should see. After checking that the user has access, you may return a file on disk from your handler as a `File`. -->
所有者だけが閲覧できる請求書やレポートなどは公開すべきではありません。アクセス権を確認してから、ディスク上のファイルを `File` として返せます。

<a name="file-downloads"></a>
<!-- ### File downloads -->
### File downloads

<!-- To prompt the user's browser to download a file, return `File::download` with the file's path. The browser saves the file under its name on disk unless you specify another name with `name`: -->
ブラウザーにダウンロードさせるには、パスを渡した `File::download` を返します。`name` で別名を指定しない限り、ディスク上のファイル名で保存されます。

```rust
use laravel::http::File;

pub async fn report() -> File {
    File::download("storage/reports/q3.pdf").name("Q3 Report.pdf")
}
```

<a name="file-responses"></a>
<!-- ### File responses -->
### File responses

<!-- To display a file directly in the browser instead of downloading it (an image or a PDF, for example), return `File::new`: -->
ファイルをダウンロードするのではなく、ブラウザに直接表示する場合（画像や PDF など）は、`File::new` を返します:

```rust
use laravel::http::File;
use laravel::prelude::*;

pub async fn invoice(Params(id): Params<u64>) -> File {
    File::new(format!("storage/invoices/{id}.pdf"))
}
```

<!-- For both `File::download` and `File::new`, Laravel sets the `Content-Type` header from the file's extension and supports conditional and range requests, so browsers can cache the file and resume interrupted downloads. If the file doesn't exist on disk, Laravel responds with a `404`. Relative paths resolve against your application's [base path](configuration.md#the-base-path) rather than the process's working directory. -->
`File::download` と `File::new` はどちらも拡張子から `Content-Type` を決め、条件付き・範囲リクエストをサポートするため、キャッシュや中断したダウンロードの再開が可能です。ファイルがなければ `404` になります。相対パスはプロセスの作業ディレクトリではなく、アプリケーションの [base path](configuration.md#the-base-path) から解決します。

<!--
> [!WARNING]
> Never build a `File` path directly from untrusted user input, such as a raw filename from the request. A path containing `..` or a leading `/` could allow a user to read arbitrary files on disk. Use a typed ID, look up the path from your database, or serve files through a [filesystem disk](filesystem.md) instead.
-->
> [!WARNING]
> リクエストから受け取った未加工のファイル名など、信頼できないユーザー入力から `File` のパスを直接組み立てないでください。`..` を含むパスや `/` で始まるパスは、ユーザーがディスク上の任意のファイルを読み取れるようにしてしまう可能性があります。代わりに、型付きの ID を使用するか、データベースからパスを取得するか、[filesystem disk](filesystem.md) を通じてファイルを配信してください。

<!-- If a file is stored without an extension, specify its content type explicitly with `content_type`: -->
拡張子のないファイルは `content_type` でコンテンツタイプを明示します。

```rust
pub async fn avatar(Params(id): Params<u64>) -> File {
    File::new(format!("storage/avatars/{id}")).content_type("image/png")
}
```

<!-- If you generated a temporary file on disk solely for this response (a one-off export, for example), call `delete_after_send` so Laravel removes the file once it's sent: -->
このレスポンスのためだけにディスク上に一時ファイルを生成した場合（1 回限りのエクスポートなど）は、`delete_after_send` を呼び出すと、送信後に Laravel がファイルを削除します:

```rust
pub async fn export() -> File {
    File::download("storage/exports/tmp-users.csv")
        .name("users.csv")
        .delete_after_send()
}
```

<!--
> [!NOTE]
> Laravel serves static files in your `public` directory without a route. Use `File` for private files that your routes decide whether to serve.
-->
> [!NOTE]
> Laravel は、`public` ディレクトリ内の静的ファイルをルートなしで配信します。配信するかどうかをルートで判断する非公開ファイルには、`File` を使用してください。

<a name="downloads-of-generated-content"></a>
<!-- ### Downloads of generated content -->
### Downloads of generated content

<!-- Sometimes you want to offer generated content as a download, like a CSV export, without writing a temporary file to disk first. Return a `Download` with the filename and contents, and Laravel sets the content type from the filename: -->
CSV エクスポートなど、生成したコンテンツを、先にディスクへ一時ファイルを書き込まずにダウンロードとして提供したい場合があります。ファイル名と内容を指定した `Download` を返すと、Laravel がファイル名からコンテンツタイプを設定します:

```rust
use laravel::http::Download;

use crate::models::User;

pub async fn export() -> laravel::Result<Download> {
    let users = User::all().await?;

    let mut csv = String::from("name,email\n");

    for user in users {
        csv.push_str(&format!("{},{}\n", user.name, user.email));
    }

    Ok(Download::new("users.csv", csv))
}
```

<!-- For a large export, holding the entire file in memory isn't practical. Instead, pass a [stream](#streamed-responses) of chunks to `Download::try_stream` when producing chunks can fail (like reading rows with a model's `cursor`). Laravel sends each chunk as it's produced: -->
大規模なエクスポートでは、ファイル全体をメモリに保持するのは現実的ではありません。チャンクの生成が失敗する可能性がある場合（モデルの `cursor` で行を読み取る場合など）は、代わりにチャンクの [stream](#streamed-responses) を `Download::try_stream` に渡します。Laravel は各チャンクが生成されるたびに送信します:

```rust
use laravel::http::Download;
use laravel::stream::StreamExt;

use crate::models::User;

pub async fn export() -> Download {
    let rows = User::query()
        .cursor()
        .map(|row| row.map(|user| format!("{},{}\n", user.name, user.email)));

    Download::try_stream("users.csv", rows)
}
```

<!-- If your stream of chunks can't fail, use `Download::stream` instead. -->
失敗しないチャンクストリームなら `Download::stream` を使います。

<a name="streamed-responses"></a>
<!-- ## Streamed responses -->
## Streamed responses

<!-- Some responses take a while to produce, such as an AI model's reply that arrives token by token or the live output of a deployment. Instead of waiting until the entire response is ready, a streamed response sends each chunk to the client as soon as it's available. -->
AI のトークン単位の返答やデプロイのライブ出力など、生成に時間がかかるレスポンスがあります。ストリーミングでは全体を待たず、各チャンクが準備でき次第クライアントへ送ります。

<!-- To stream chunks from an async closure, return `Streamed::channel`. The closure starts running once your handler returns, and sends chunks with `sender.send`: -->
非同期クロージャからチャンクを送るには `Streamed::channel` を返します。ハンドラーが返った後にクロージャが実行され、`sender.send` で送信します。

```rust
use laravel::http::Streamed;

pub async fn deploy() -> Streamed {
    Streamed::channel(async |sender| {
        for step in ["Building", "Migrating", "Done"] {
            // Run the step...

            sender.send(format!("{step}\n")).await?;
        }

        Ok(())
    })
}
```

<!-- When the client disconnects, Laravel drops the closure at its current `.await` and `sender.send` fails without reporting an error, so `?` stops the closure cleanly. If you need async cleanup to run after a client leaves, move `sender` into `laravel::task::background` and wait on `sender.closed()`. If the closure returns any other error, Laravel [reports](errors.md#reporting-errors) it and closes the response abruptly, so the client can tell the stream was cut short. -->
クライアントが切断されると、Laravel はその時点の `.await` でクロージャを破棄し、`sender.send` はエラーを報告せずに失敗します。そのため、`?` はクロージャを正常に停止します。クライアントの切断後に非同期のクリーンアップを実行する必要がある場合は、`sender` を `laravel::task::background` に移動し、`sender.closed()` を待機します。クロージャがそれ以外のエラーを返した場合、Laravel はそのエラーを[reports](errors.md#reporting-errors)、レスポンスを突然閉じるため、クライアントはストリームが途中で切断されたことを検知できます。

<!-- Streamed responses use `text/plain` by default. To send another content type, chain `content_type` onto the response: -->
ストリーミングレスポンスは、デフォルトで `text/plain` を使用します。別のコンテンツタイプを送信するには、レスポンスに `content_type` をチェーンします。

```rust
pub async fn answer() -> Streamed {
    Streamed::channel(async |sender| {
        sender.send("# Summary\n\n").await?;
        sender.send("Here is the streamed Markdown reply.").await?;

        Ok(())
    })
    .content_type("text/markdown")
}
```

<!--
> [!NOTE]
> Laravel saves the session after your handler returns and before it sends the response body. Make any [session](session.md) changes in the handler before returning the streamed response, not inside the producer closure.
-->
> [!NOTE]
> Laravel は、ハンドラーが戻った後、レスポンスボディを送信する前にセッションを保存します。[session](session.md) への変更は、生成用クロージャの内部ではなく、ストリーミングレスポンスを返す前にハンドラー内で行ってください。

<!-- If you already have an infallible `Stream` of bytes or strings (or build one with `stream!`), pass it directly to `Streamed::new`. The `laravel::stream` module re-exports the stream utilities you'll need, including `StreamExt` for methods like `map` and `filter` and the `stream!` and `try_stream!` macros for building async streams with `yield`. -->
失敗しないバイト列や文字列の `Stream` がある場合（`stream!` で作った場合も含む）は `Streamed::new` に直接渡します。`laravel::stream` は、`map` や `filter` 用の `StreamExt`、`yield` で非同期ストリームを作る `stream!` と `try_stream!` など、必要なユーティリティを再エクスポートします。

<!-- On the frontend, you may consume a streamed response with the `useStream` hook from `@laravel/stream-react` or `@laravel/stream-vue`. Install the package for your frontend: -->
フロントエンドでは `@laravel/stream-react` または `@laravel/stream-vue` の `useStream` で読み取れます。対応するパッケージをインストールします。

```shell
npm install @laravel/stream-react
```

<!-- `useStream` sends a `POST` request, so register the route with `route.post` in `src/routes/web.rs` (`route.post("/deploy", deploys::deploy)`). The hook reads the CSRF token from the `XSRF-TOKEN` cookie that the `web` group sets. Once you invoke `send`, the hook automatically appends each incoming chunk to `data`: -->
`useStream` は `POST` リクエストを送信するため、`src/routes/web.rs` で `route.post` を使ってルートを登録してください（`route.post("/deploy", deploys::deploy)`）。このフックは、`web` グループが設定する `XSRF-TOKEN` Cookie から CSRF トークンを読み取ります。`send` を呼び出すと、フックは受信した各チャンクを自動的に `data` に追加します:

```tsx
import { useStream } from "@laravel/stream-react";

export default function Deploy() {
    const { data, isFetching, isStreaming, send } = useStream("/deploy");

    return (
        <div>
            <pre>{data}</pre>
            {isFetching && <p>Connecting...</p>}
            <button onClick={() => send({})} disabled={isStreaming}>
                Deploy
            </button>
        </div>
    );
}
```

<a name="streamed-json-responses"></a>
<!-- ### Streamed JSON responses -->
### Streamed JSON responses

<!-- When you need to return a large list as JSON (every user in your database, for example), loading the entire list into memory at once can be slow and expensive. Instead, return a `JsonStream`, which serializes and sends each item as it arrives. -->
大きなリスト（たとえば、データベース内のすべてのユーザー）をJSONとして返す必要がある場合、リスト全体を一度にメモリに読み込むと、時間とコストがかかることがあります。代わりに、各項目が到着するたびにシリアライズして送信する`JsonStream`を返します。

<!-- Use `JsonStream::try_new` with a stream that can fail, like a model query's `cursor`, which reads one row at a time from the database. By default, `JsonStream` sends the items as a JSON array: -->
データベースから一度に1行ずつ読み取るモデルクエリの`cursor`など、失敗する可能性があるストリームには`JsonStream::try_new`を使用します。デフォルトでは、`JsonStream`は項目をJSON配列として送信します。

```rust
use laravel::http::JsonStream;

use crate::models::User;

pub async fn users() -> JsonStream {
    JsonStream::try_new(User::query().cursor()) // [{"id":1,...},...]
}
```

<!-- If you'd rather wrap the array in a JSON object under a top-level key, chain `key` onto the stream: -->
配列を JSON オブジェクトの最上位キーの下に置くには、`key` をつなぎます。

```rust
pub async fn users() -> JsonStream {
    JsonStream::try_new(User::query().cursor()).key("users") // {"users":[{"id":1,...},...]}
}
```

<!-- If the query fails part way, Laravel [reports](errors.md#reporting-errors) the error and ends the response abruptly, so the client sees incomplete JSON rather than a list that looks finished. If your stream can't fail, use `JsonStream::new` instead. To build a fallible stream yourself instead of using a query cursor, use `try_stream!` from `laravel::stream`, which lets you use `?` inside the stream body and `yield` each item as it becomes ready. -->
途中でクエリが失敗するとエラーを報告し（[reports](errors.md#reporting-errors)）、レスポンスを突然終えるため、クライアントは完了したように見えるリストではなく不完全な JSON を受け取ります。失敗しない場合は `JsonStream::new` を使います。クエリカーソルを使わず自作するには、`laravel::stream` の `try_stream!` を使い、内部で `?` を使って準備できた項目を `yield` します。

<!-- On the frontend, the `useJsonStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` reads the streamed response and parses the JSON once the stream finishes: -->
フロントエンドの `@laravel/stream-react` または `@laravel/stream-vue` の `useJsonStream` は、レスポンスを読み、完了後に JSON を解析します。

```tsx
import { useJsonStream } from "@laravel/stream-react";

type User = {
    id: number;
    name: string;
    email: string;
};

export default function Users() {
    const { data, send } = useJsonStream<{ users: User[] }>("/users");

    return (
        <div>
            <ul>
                {data?.users.map((user) => (
                    <li key={user.id}>{user.name}</li>
                ))}
            </ul>
            <button onClick={() => send({})}>Load Users</button>
        </div>
    );
}
```

<a name="event-streams"></a>
<!-- ### Event streams -->
### Event streams

<!-- When you want to push updates to a page as things happen on the server, such as live job progress or new tasks added to a list, return an `EventStream` to send server-sent events (`text/event-stream`). Pass an async closure to `EventStream::channel`, call `sender.send(...)` for each event, and use `?` for errors. Each value you send may be text, `Json`, `Html`, or a view, and Laravel sends it as an `update` event by default: -->
ジョブの進捗やリストへの新タスク追加など、サーバーの変化をページへ送るには `EventStream` で Server-Sent Events（`text/event-stream`）を送信します。`EventStream::channel` に非同期クロージャを渡し、イベントごとに `sender.send(...)` を呼び、エラーには `?` を使います。テキスト、`Json`、`Html`、ビューを送れ、デフォルトでは `update` イベントになります。

```rust
use laravel::http::sse::EventStream;
use laravel::prelude::*;
use laravel::task;
use serde_json::json;

use crate::models::Export;

pub async fn progress(mut export: Export) -> EventStream {
    EventStream::channel(async move |sender| {
        loop {
            sender.send(Json(json!({ "percent": export.percent }))).await?;

            if export.percent >= 100 {
                break;
            }

            task::sleep(1.seconds()).await;

            let Some(updated) = Export::find(export.id).await? else {
                break;
            };

            export = updated;
        }

        Ok(())
    })
}
```

<!-- When the client disconnects, Laravel drops the closure at its current `.await` and `sender.send` fails without reporting an error, so `?` stops the closure cleanly. If you need async cleanup to run after a client leaves, move `sender` into `laravel::task::background` and wait on `sender.closed()`. If the closure returns any other error, Laravel [reports](errors.md#reporting-errors) it and ends the stream without sending the final `</stream>` event. -->
クライアントが切断されると、Laravel はその時点の `.await` でクロージャを破棄し、`sender.send` はエラーを報告せずに失敗します。そのため、`?` はクロージャを正常に停止します。クライアントの切断後に非同期のクリーンアップを実行する必要がある場合は、`sender` を `laravel::task::background` に移動し、`sender.closed()` を待機します。クロージャがそれ以外のエラーを返した場合、Laravel はそのエラーを[reports](errors.md#reporting-errors)、最後の `</stream>` イベントを送信せずにストリームを終了します。

<!-- If you'd like to give an event a custom name that the browser can listen for separately, wrap its data in an `Event`: -->
ブラウザが個別にリッスンできるカスタム名をイベントに付けるには、そのデータを `Event` でラップします。

```rust
use laravel::http::sse::Event;

sender.send(Event::new("export-progress", Json(json!({ "percent": export.percent })))).await?;
```

<!-- If you already have an infallible `Stream`, like a [Redis subscription](redis.md#pubsub) transformed with `StreamExt::map`, pass it directly to `EventStream::new`. -->
`StreamExt::map`で変換した[Redis subscription](redis.md#pubsub)など、失敗することのない`Stream`がすでにある場合は、それを`EventStream::new`に直接渡します。

<!-- On the frontend, the `useEventStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` listens for `update` events and updates `message` as each one arrives: -->
フロントエンドでは、`@laravel/stream-react`または`@laravel/stream-vue`の`useEventStream`フックが`update`イベントをリッスンし、各イベントが到着するたびに`message`を更新します。

```tsx
import { useEventStream } from "@laravel/stream-react";

export default function Progress() {
    const { message } = useEventStream("/progress");

    return <div>{message}</div>;
}
```

<!-- When the stream runs out of events, Laravel sends a final `update` event containing `</stream>` so the `@laravel/stream` hooks know the stream has finished. If you consume the stream manually with the browser's `EventSource` API, close the connection when `</stream>` arrives so the browser doesn't reconnect automatically: -->
イベントが尽きると、Laravel は `</stream>` を含む最後の `update` イベントを送り、`@laravel/stream` に終了を知らせます。ブラウザーの `EventSource` API で直接読む場合は、`</stream>` が届いた時点で接続を閉じ、自動再接続を防いでください。

```js
const source = new EventSource("/progress");

source.addEventListener("update", (event) => {
    if (event.data === "</stream>") {
        source.close();

        return;
    }

    console.log(event.data);
});
```

<!-- You may customize the final event with `end_with`, or omit it with `without_end_event`: -->
最後のイベントは `end_with` で変更、`without_end_event` で省略できます。

```rust
EventStream::new(events).end_with(Event::new("done", "complete"));

EventStream::new(events).without_end_event();
```

<!-- While no events arrive, Laravel sends a comment every 15 seconds so proxies don't close the connection. -->
イベントがない間は、プロキシが接続を閉じないよう 15 秒ごとにコメントを送ります。

<a name="responses-of-your-own"></a>
<!-- ## Responses of your own -->
## Responses of your own

<!-- If several handlers in your application return the same kind of response, you may wrap it in a type of your own that implements `IntoResponse`. For example, an API that queues background work might define an `Accepted` type that serializes a payload as JSON with a `202 Accepted` status: -->
アプリケーション内の複数のハンドラが同じ種類のレスポンスを返す場合、`IntoResponse` を実装する独自の型でレスポンスをラップできます。例えば、バックグラウンド処理をキューに投入する API では、ペイロードを JSON にシリアライズし、ステータスを `202 Accepted` に設定する `Accepted` 型を定義できます。

```rust
use laravel::prelude::*;
use serde::Serialize;

pub struct Accepted<T>(pub T);

impl<T: Serialize> IntoResponse for Accepted<T> {
    fn into_response(self) -> Response {
        (StatusCode::ACCEPTED, Json(self.0)).into_response()
    }
}
```

<!-- Handlers may now return `Accepted(job)` directly, and because `Accepted` implements `IntoResponse`, it also gains `with_header`, `with_headers`, `with_cookie`, and `without_cookie`. -->
これでハンドラは `Accepted(job)` を直接返せます。また、`Accepted` は `IntoResponse` を実装しているため、`with_header`、`with_headers`、`with_cookie`、`without_cookie` も利用できるようになります。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test the responses your routes return, send requests through the test `Application` and chain assertions onto the response. For example, these tests verify that `/feed` returns an RSS content type and that `/dashboard` redirects to `/home/dashboard`: -->
ルートのレスポンスをテストするには、テスト用 `Application` でリクエストを送り、アサーションをつなぎます。次の例は `/feed` の RSS コンテンツタイプと、`/dashboard` から `/home/dashboard` へのリダイレクトを検証します。

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_feed_is_rss(app: Application) {
    app.get("/feed")
        .await
        .assert_ok()
        .assert_header("content-type", "application/rss+xml");
}

#[laravel::test]
async fn the_old_dashboard_redirects(app: Application) {
    app.get("/dashboard").await.assert_redirect_to("/home/dashboard");
}
```

<!-- To learn more about asserting status codes, headers, cookies, redirects, and JSON responses, check out the testing guide's section on [available assertions](testing.md#available-assertions). If you'd like to inspect the page a redirect leads to, check out [following redirects](testing.md#following-redirects). -->
ステータスコード、ヘッダー、Cookie、リダイレクト、JSON のアサーションは [available assertions](testing.md#available-assertions) を参照してください。移動先ページを検査する場合は [following redirects](testing.md#following-redirects) を参照してください。
