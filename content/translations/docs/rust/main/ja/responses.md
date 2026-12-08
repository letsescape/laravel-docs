<!-- # Responses -->
# Responses

<!--
- [Creating responses](#creating-responses)
    - [Strings and JSON](#strings-and-json)
    - [HTML](#html)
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

<a name="creating-responses"></a>
-->
- [Creating responses](#creating-responses)
    - [Strings and JSON](#strings-and-json)
    - [HTML](#html)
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

<a name="creating-responses"></a>
<!-- ## Creating responses -->
## Creating responses

<a name="strings-and-json"></a>
<!-- ### Strings and JSON -->
### Strings and JSON

<!-- Every route and handler returns a response for the user's browser or API client. You rarely build one by hand, because Laravel turns the value your handler returns into a response. The most basic response is a string, which Laravel sends as plain text: -->
すべてのルートとハンドラーは、ユーザーのブラウザーや API クライアントに対するレスポンスを返します。Laravel がハンドラーの戻り値をレスポンスに変換するため、レスポンスを手動で組み立てることはほとんどありません。最も基本的なレスポンスは文字列で、Laravel はこれをプレーンテキストとして送信します。

```rust
use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route.get("/", async || "Hello World");
}
```

<!-- To return JSON, wrap any `Serialize` value in `Json`. Models are `Serialize`, so a handler may return them as they are: -->
JSON を返すには、任意の `Serialize` 値を `Json` でラップします。モデルは `Serialize` なので、ハンドラーはそのまま返すことができます。

```rust
use laravel::prelude::*;

use crate::models::User;

pub async fn index() -> laravel::Result<Json<Vec<User>>> {
    let users = User::all().await?;

    Ok(Json(users))
}
```

<!-- Fields marked `#[serde(skip)]` stay out of the JSON. The skeleton's `User` model skips its `password` and `remember_token` this way. -->
`#[serde(skip)]` が付いたフィールドは JSON に含まれません。スケルトンの `User` モデルは、この方法で `password` と `remember_token` を除外しています。

<a name="html"></a>
<!-- ### HTML -->
### HTML

<!-- To send HTML, render a [view](views.md), which escapes every value you pass it: -->
HTML を送信するには、[view](views.md) をレンダリングします。渡した値はすべてエスケープされます。

```rust
use laravel::prelude::*;
use laravel::view::View;

pub async fn about() -> View {
    view("about", data! { company => "Laravel" })
}
```

<!-- To send markup you already have and trust, such as a page your build step renders from Markdown, wrap it with `Html::raw`, which doesn't escape it: -->
ビルド工程で Markdown からレンダリングしたページなど、すでに手元にある信頼できるマークアップを送信するには、`Html::raw` でラップします。これによるエスケープは行われません。

```rust
use laravel::view::Html;

pub async fn terms() -> Html {
    Html::raw(include_str!("../../../resources/terms.html"))
}
```

<!-- Applications built on the skeleton render most pages with [Inertia](inertia.md) instead. -->
スケルトンを基に構築されたアプリケーションでは、代わりに [Inertia](inertia.md) を使ってほとんどのページをレンダリングします。

<a name="created-and-no-content"></a>
<!-- ### Created and no content -->
### Created and no content

<!-- A JSON API usually answers a new resource with `201 Created` and a deletion with `204 No Content`. `Created` sends its value as JSON with a `201`, and `NoContent` sends an empty `204`. In this `posts` module, `NewPost` is the post's [fill struct](models.md#fill-structs), `store` creates the post for the logged-in user, and `destroy` takes the post that the route names: -->
JSON API は通常、新しいリソースに対しては `201 Created` で、削除に対しては `204 No Content` で応答します。`Created` はその値を JSON として `201` とともに送信し、`NoContent` は空の `204` を送信します。この `posts` モジュールでは、`NewPost` は投稿の [fill struct](models.md#fill-structs) であり、`store` はログイン中のユーザーの投稿を作成し、`destroy` はルートで指定された投稿を受け取ります。

```rust
use laravel::auth::Authenticated;
use laravel::http::{Created, NoContent};
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::{Post, User};

#[laravel::form(fills = Post)]
#[validate(authenticated)]
pub struct NewPost {
    #[validate(required, max_length = 255)]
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

<!-- To tell the client where the new post lives, add a `Location` header with its URL. Adding a header turns the `Created` into a `Response`: -->
新しい投稿の場所をクライアントに伝えるには、その URL を指定した `Location` ヘッダーを追加します。ヘッダーを追加すると、`Created` は `Response` に変わります:

```rust
use laravel::http::header;
use laravel::url;

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Response> {
    let post = create!(Post { user: &user, ..input }).await?;

    let location = url::route(show, &post)?;

    Ok(Created(post).with_header(header::LOCATION, location))
}
```

<a name="status-codes-and-headers"></a>
<!-- ### Status codes and headers -->
### Status codes and headers

<!-- To give a response another status code or extra headers, return it in a tuple with them: -->
レスポンスに別のステータスコードや追加のヘッダーを設定するには、それらをレスポンスとともにタプルで返します:

```rust
use laravel::http::header;
use laravel::prelude::*;

pub async fn export() -> (StatusCode, &'static str) {
    // Queue the export...

    (StatusCode::ACCEPTED, "Your export is being prepared.")
}

pub async fn feed() -> impl IntoResponse {
    ([(header::CONTENT_TYPE, "application/rss+xml")], view("feed", data! {}))
}
```

<!-- You may also call `with_header` on any response, or `with_headers` to add several at once. A header replaces any header of the same name, including one the response sets itself, such as a file's `Content-Type`: -->
任意のレスポンスで `with_header` を呼び出すことも、`with_headers` で複数のヘッダーを一度に追加することもできます。ヘッダーは、ファイルの `Content-Type` のようにレスポンス自体が設定するものも含め、同じ名前のヘッダーを置き換えます:

```rust
pub async fn show() -> impl IntoResponse {
    view("reports.show", data! {}).with_header("cache-control", "no-store")
}
```

<!-- To set `Cache-Control` for a group of routes, add the [`CacheHeaders`](middleware.md#cache-headers) middleware instead. -->
ルートのグループに `Cache-Control` を設定するには、代わりに [`CacheHeaders`](middleware.md#cache-headers) ミドルウェアを追加します。

<!-- A handler whose branches return different kinds of responses must return one type, so return `Response` and call `.into_response()` on each branch. When the handler also uses `?`, return `laravel::Result<Response>` and wrap each branch in `Ok(..)`: -->
分岐ごとに異なる種類のレスポンスを返すハンドラーでも、返す型は1つでなければならないため、`Response` を返し、各分岐で `.into_response()` を呼び出します。ハンドラーで `?` も使用する場合は、`laravel::Result<Response>` を返し、各分岐を `Ok(..)` で包みます:

```rust
use laravel::prelude::*;

pub async fn show(request: Request) -> Response {
    let report = json!({ "title": "Q3 Sales", "total": 1_200 });

    if request.expects_json() {
        return Json(report).into_response();
    }

    view("reports.show", data! { report }).into_response()
}
```

<!-- To change the status of a `Response`, call `with_status`, as in `.with_status(StatusCode::GONE)`. -->
`Response` のステータスを変更するには、`.with_status(StatusCode::GONE)` のように `with_status` を呼び出します。

<a name="cookies"></a>
<!-- ### Cookies -->
### Cookies

<!-- To set a cookie, call `with_cookie` on the response. To delete one, call `without_cookie`: -->
Cookie を設定するには、レスポンスで `with_cookie` を呼び出します。削除するには、`without_cookie` を呼び出します:

```rust
use laravel::prelude::*;

pub async fn update_theme() -> Redirect {
    Redirect::back().with_cookie(("theme", "dark"))
}

pub async fn forget_theme() -> Redirect {
    Redirect::back().without_cookie("theme")
}
```

<!-- See [Cookies](cookies.md) for lifetimes, attributes, and encryption. -->
有効期間、属性、暗号化については、[Cookies](cookies.md) を参照してください。

<a name="redirects"></a>
<a name="redirecting-back"></a>
<!-- ## Redirects -->
## Redirects

<!-- After a form saves, you'll usually send the user to another page rather than render one. To redirect to a path or a full URL, such as a payment provider's checkout page, return `Redirect::to`. To send the user back to the page they came from, return `Redirect::back()`: -->
フォームを保存した後は、通常、ページをレンダリングするのではなく、ユーザーを別のページに移動させます。パスや、決済プロバイダーの決済ページなどの完全なURLにリダイレクトするには、`Redirect::to`を返します。ユーザーを元のページに戻すには、`Redirect::back()`を返します:

```rust
use laravel::prelude::*;

pub async fn dashboard() -> Redirect {
    Redirect::to("/home/dashboard")
}

pub async fn dismiss_banner() -> Redirect {
    // Dismiss the banner...

    Redirect::back()
}
```

<!-- You don't need to redirect back when a form's input is invalid. [Validation](validation.md#validation-responses) does it for you, with the errors and the old input. -->
フォームの入力が無効な場合、自分で元のページにリダイレクトする必要はありません。[Validation](validation.md#validation-responses)が、エラーと以前の入力を伴ってリダイレクトします。

<a name="redirecting-to-routes"></a>
<!-- ### Redirecting to routes -->
### Redirecting to routes

<!-- To redirect to one of your application's routes, name the route by [its handler](routing.md#routes-are-identified-by-their-handlers). `Redirect::route` takes parameters the same way as [`url::route`](urls.md#route-parameters), so you may pass a model for its ID. This handler stores a post from the [`NewPost`](#created-and-no-content) form, then redirects to the page that shows it: -->
アプリケーションのルートのいずれかにリダイレクトするには、[its handler](routing.md#routes-are-identified-by-their-handlers)でルートを指定します。`Redirect::route`は[`url::route`](urls.md#route-parameters)と同じ方法でパラメーターを受け取るため、IDの代わりにモデルを渡すことができます。このハンドラーは、[`NewPost`](#created-and-no-content)フォームから投稿を保存し、その投稿を表示するページにリダイレクトします:

```rust
use laravel::auth::Authenticated;
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::{Post, User};

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Redirect> {
    let post = create!(Post { user: &user, ..input }).await?;

    Ok(Redirect::route(posts::show, &post))
}
```

<!-- To send the user to a section of the page, such as the comment they just posted, add a fragment with `with_fragment`: -->
ユーザーがたった今投稿したコメントなど、ページ内の特定のセクションにユーザーを移動させるには、`with_fragment`でフラグメントを追加します:

```rust
Redirect::route(posts::show, &post).with_fragment(format!("comment-{}", comment.id))
```

<a name="redirecting-with-flashed-session-data"></a>
<!-- ### Redirecting with flashed session data -->
### Redirecting with flashed session data

<!-- You'll often redirect and [flash data](session.md#flash-data) to the session at the same time, such as a message that confirms the form was saved. Call `with` on the redirect: -->
フォームが保存されたことを確認するメッセージなど、リダイレクトと同時にセッションへの[flash data](session.md#flash-data)を行うことがよくあります。リダイレクトで`with`を呼び出します:

```rust
use laravel::prelude::*;

pub async fn update() -> Redirect {
    // Update the user's profile...

    Redirect::back().with("status", "Profile updated!")
}
```

<!-- The next page reads the message once. A view reads it with [`session("status")`](templates.md#session-data), and an Inertia page receives it in its [flash data](inertia.md#flash-data). Flash data needs a session, so `with` works only on routes in the `web` middleware group. -->
次のページでメッセージを一度だけ読み取ります。ビューでは[`session("status")`](templates.md#session-data)で読み取り、Inertiaページでは[flash data](inertia.md#flash-data)で受け取ります。フラッシュデータにはセッションが必要なため、`with`は`web`ミドルウェアグループ内のルートでのみ機能します。

<a name="redirecting-to-the-intended-page"></a>
<!-- ### Redirecting to the intended page -->
### Redirecting to the intended page

<!-- When a guest visits a page that needs a login, [`Authenticate`](authentication.md#redirecting-guests) sends them to the login page first. After they log in, `Redirect::intended` sends them on to the page they wanted. If there isn't one, it redirects to the route you give it: -->
ゲストがログインを必要とするページにアクセスすると、[`Authenticate`](authentication.md#redirecting-guests)がまずログインページに移動させます。ログイン後、`Redirect::intended`が目的のページに移動させます。目的のページがない場合は、指定したルートにリダイレクトします:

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

<!-- Redirects use `302 Found` by default. To use another status, pass a number or a `StatusCode` to `status`, or call `permanent` for a `301`: -->
リダイレクトはデフォルトで`302 Found`を使用します。別のステータスを使用するには、数値または`StatusCode`を`status`に渡すか、`301`にするために`permanent`を呼び出します:

```rust
Redirect::to("/login").status(303);
Redirect::to("/new-home").permanent();
```

<!-- Inertia needs a `303` after a `PUT`, `PATCH`, or `DELETE` request, and Laravel [changes the status for you](inertia.md#redirects). -->
Inertia では、`PUT`、`PATCH`、または `DELETE` リクエストの後に `303` が必要で、Laravel は [changes the status for you](inertia.md#redirects)。

<a name="files"></a>
<!-- ## Files -->
## Files

<!-- Some files shouldn't be public, such as invoices and reports that only their owner may see. Return them from a handler as a `File`, after any checks the route needs. -->
所有者だけが閲覧できる請求書やレポートなど、公開すべきでないファイルもあります。ルートで必要なチェックを行った後、ハンドラーから `File` として返します。

<a name="file-downloads"></a>
<!-- ### File downloads -->
### File downloads

<!-- To make the user's browser download a file, return `File::download` with the file's path. The browser saves it under the file's name on disk, unless you give it another with `name`: -->
ユーザーのブラウザーにファイルをダウンロードさせるには、ファイルのパスを指定して `File::download` を返します。`name` で別の名前を指定しない限り、ブラウザーはディスク上のファイル名で保存します。

```rust
use laravel::http::File;

pub async fn report() -> File {
    File::download("storage/reports/q3.pdf").name("Q3 Report.pdf")
}
```

<a name="file-responses"></a>
<!-- ### File responses -->
### File responses

<!-- To show a file in the browser instead of downloading it, such as an image or a PDF, return `File::new`: -->
画像や PDF などのファイルを、ダウンロードする代わりにブラウザーで表示するには、`File::new` を返します。

```rust
use laravel::http::File;
use laravel::prelude::*;

pub async fn invoice(Params(id): Params<u64>) -> File {
    File::new(format!("storage/invoices/{id}.pdf"))
}
```

<!-- For both kinds of file, the content type comes from the file's extension, and browsers may cache the file and resume a download. A missing file is a `404`. Relative paths resolve against your application's [base path](configuration.md#the-base-path), not the working directory. -->
どちらの種類のファイルでも、コンテンツタイプはファイルの拡張子から決まり、ブラウザーはファイルをキャッシュしたり、ダウンロードを再開したりすることがあります。ファイルが存在しない場合は `404` になります。相対パスは、作業ディレクトリではなく、アプリケーションの [base path](configuration.md#the-base-path) を基準に解決されます。

<!-- If a file has no extension, give it a content type with `content_type`: -->
ファイルに拡張子がない場合は、`content_type` でコンテンツタイプを指定します。

```rust
pub async fn avatar(Params(id): Params<u64>) -> File {
    File::new(format!("storage/avatars/{id}")).content_type("image/png")
}
```

<!-- For a file you wrote only for this response, such as a temporary export, call `delete_after_send()`, and Laravel deletes the file once it's sent. -->
一時的なエクスポートなど、このレスポンスのためだけに書き込んだファイルの場合は、`delete_after_send()` を呼び出すと、送信後に Laravel がファイルを削除します。

<!--
> [!NOTE]
> Laravel serves the files in your `public` directory without a route. `File` is for files that your routes decide to serve.
-->
> [!NOTE]
> Laravel は、`public` ディレクトリ内のファイルをルートなしで配信します。`File` は、ルートが配信するかどうかを決めるファイルに使用します。

<a name="downloads-of-generated-content"></a>
<!-- ### Downloads of generated content -->
### Downloads of generated content

<!-- To offer content your application generates as a download, such as a CSV export, you don't need to write it to disk first. Return a `Download` with a name and the content. The content type comes from the name: -->
CSVエクスポートなど、アプリケーションが生成するコンテンツをダウンロードとして提供する場合、先にディスクに書き込む必要はありません。名前とコンテンツを指定した`Download`を返します。コンテンツタイプは名前から決まります。

```rust
use laravel::http::Download;

pub async fn export() -> laravel::Result<Download> {
    let users = User::all().await?;

    let mut csv = String::from("name,email\n");

    for user in users {
        csv.push_str(&format!("{},{}\n", user.name, user.email));
    }

    Ok(Download::new("users.csv", csv))
}
```

<!-- For a large export, pass `Download::stream` a [stream](#streamed-responses) of chunks. Laravel sends each chunk as it's made, so the whole file never needs to fit in memory. For chunks made from a query that can fail part way, such as rows from a model's `cursor`, use `Download::try_stream`. -->
大規模なエクスポートでは、チャンクの[stream](#streamed-responses)を`Download::stream`に渡します。Laravelは各チャンクが生成されるたびに送信するため、ファイル全体をメモリに収める必要はありません。モデルの`cursor`から取得する行など、途中で失敗する可能性があるクエリからチャンクを生成する場合は、`Download::try_stream`を使用します。

<a name="streamed-responses"></a>
<!-- ## Streamed responses -->
## Streamed responses

<!-- Some responses take a while to make, such as an AI model's answer, which arrives token by token. A streamed response sends each chunk as soon as you have it, so the user sees the answer grow instead of waiting for all of it. Return `Streamed::channel` with a producer. The producer starts once the handler returns, and sends chunks with `sender.send`: -->
AIモデルの回答がトークンごとに届く場合など、生成に時間がかかるレスポンスもあります。ストリーミングレスポンスは、各チャンクが用意でき次第送信するため、ユーザーは回答全体を待つことなく、回答が徐々に表示される様子を見ることができます。プロデューサーを指定して`Streamed::channel`を返します。プロデューサーはハンドラーが処理を返すと開始し、`sender.send`でチャンクを送信します。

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

<!-- `send` fails once the client disconnects, so `?` stops the producer. Laravel [reports](errors.md#reporting-errors) any other error the producer returns, and ends the response abruptly, so the client can tell it was cut short. Streamed responses are `text/plain` unless you set a `content_type`. -->
クライアントが切断すると`send`が失敗するため、`?`によってプロデューサーが停止します。プロデューサーが返すその他のエラーはLaravelが[reports](errors.md#reporting-errors)し、レスポンスを突然終了するため、クライアントはレスポンスが途中で途切れたことを認識できます。`content_type`を設定しない限り、ストリーミングレスポンスは`text/plain`になります。

<!-- Laravel saves the session before it sends the body. Change the [session](session.md) in the handler, before you return the response, not in the producer. -->
Laravelは本文を送信する前にセッションを保存します。[session](session.md)の変更はプロデューサー内ではなく、ハンドラー内でレスポンスを返す前に行ってください。

<!-- If you already have a stream of chunks, return `Streamed::new(chunks)` instead. The `laravel::stream` module has the stream utilities. Import `StreamExt` for methods such as `map` and `filter`, and call `stream::iter(..)` to make a stream from values you already have. -->
チャンクのストリームがすでにある場合は、代わりに`Streamed::new(chunks)`を返します。`laravel::stream`モジュールにはストリーム用のユーティリティがあります。`map`や`filter`などのメソッドを使用するには`StreamExt`をインポートし、すでにある値からストリームを作成するには`stream::iter(..)`を呼び出します。

<!-- On the frontend, the `useStream` hook of `@laravel/stream-react` and `@laravel/stream-vue` reads a streamed response as it arrives. Install the package for your frontend: -->
フロントエンドでは、`@laravel/stream-react`と`@laravel/stream-vue`の`useStream`フックが、ストリーミングレスポンスを到着するたびに読み取ります。使用するフロントエンドに対応するパッケージをインストールしてください。

```shell
npm install @laravel/stream-react
```

<!-- `useStream` sends a `POST` request, so register the route with `route.post` in your `web` routes, such as `route.post("/deploy", deploys::deploy)`. The hook sends the CSRF token from the `XSRF-TOKEN` cookie that the `web` group sets. Call `send` to start the request, and `data` grows as each chunk arrives: -->
`useStream`は`POST`リクエストを送信するため、`route.post("/deploy", deploys::deploy)`などの`web`ルートで、`route.post`を使用してルートを登録してください。このフックは、`web`グループが設定する`XSRF-TOKEN` CookieからCSRFトークンを送信します。`send`を呼び出してリクエストを開始すると、各チャンクが到着するたびに`data`が増えていきます。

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

<!-- To send a large list as JSON without holding it all in memory, such as every user, return a `JsonStream`. `try_new` takes a stream that can fail, such as a model query's `cursor`, which reads one row at a time. `key` wraps the list in an object: -->
すべてのユーザーなどの大きなリストを、全体をメモリに保持せずにJSONとして送信するには、`JsonStream`を返します。`try_new`は、モデルクエリの`cursor`のように失敗する可能性のあるストリームを受け取ります。これは一度に1行ずつ読み取ります。`key`はリストをオブジェクトでラップします:

```rust
use laravel::http::JsonStream;

use crate::models::User;

pub async fn users() -> JsonStream {
    JsonStream::try_new(User::query().cursor()).key("users") // {"users":[{"id":1,...},...]}
}
```

<!-- If the query fails part way, Laravel [reports](errors.md#reporting-errors) the error and ends the response abruptly, so the client sees broken JSON rather than a list that looks complete. For a stream that can't fail, use `JsonStream::new`. -->
クエリが途中で失敗すると、Laravelはエラーを[reports](errors.md#reporting-errors)し、レスポンスを突然終了します。そのため、クライアントには完全に見えるリストではなく、壊れたJSONが届きます。失敗する可能性のないストリームには、`JsonStream::new`を使用します。

<!-- On the frontend, the `useJsonStream` hook reads the response as `useStream` does, and parses the JSON once the stream finishes. -->
フロントエンドでは、`useJsonStream`フックが`useStream`と同様にレスポンスを読み取り、ストリームが終了するとJSONを解析します。

<a name="event-streams"></a>
<!-- ### Event streams -->
### Event streams

<!-- To update a page as things happen on the server, such as adding each new task to a list, send server-sent events. The browser reads them with its `EventSource` API. Return an `EventStream` with a stream of events. Each event has a name, which the page listens for, and data. The data may be text, `Html`, `Json`, or a view, which Laravel renders as it sends the event: -->
新しいタスクをリストに1つずつ追加するなど、サーバー上で何かが起きるたびにページを更新するには、サーバー送信イベントを送信します。ブラウザは`EventSource` APIでこれらを読み取ります。イベントのストリームを持つ`EventStream`を返します。各イベントには、ページがリッスンする名前とデータがあります。データにはテキスト、`Html`、`Json`、またはビューを使用でき、ビューはLaravelがイベントを送信するときにレンダリングします:

```rust
use laravel::http::sse::{Event, EventStream};
use laravel::prelude::*;
use laravel::stream::{self, StreamExt};

pub async fn tasks() -> EventStream {
    let tasks = stream::iter(["Write the docs", "Ship it"]);

    EventStream::new(tasks.map(|task| Event::new("task-added", view("tasks.index", data! { task }).fragment("row"))))
}
```

<!-- Data sent on its own, instead of as an `Event`, becomes an `update` event, which the `useEventStream` hook of `@laravel/stream-react` and `@laravel/stream-vue` listens for: -->
`Event`としてではなく単独で送信されたデータは、`update`イベントになります。これは、`@laravel/stream-react`と`@laravel/stream-vue`の`useEventStream`フックがリッスンするイベントです:

```rust
EventStream::new(stream::iter(1..=3).map(|done| Json(json!({ "done": done }))))
```

<!-- When its events run out, a stream sends an `update` event of `</stream>`, which tells the `@laravel/stream` hooks that it's finished. Use `end_with(..)` to send a different event, or `without_end_event()` to send none. While no events arrive, the stream sends a comment every 15 seconds, so proxies don't close the connection. -->
イベントがなくなると、ストリームは`</stream>`という内容の`update`イベントを送信し、`@laravel/stream`フックに終了したことを伝えます。別のイベントを送信するには`end_with(..)`を、何も送信しない場合は`without_end_event()`を使用します。イベントが届かない間、ストリームは15秒ごとにコメントを送信し、プロキシが接続を閉じないようにします。

<!--
> [!NOTE]
> If you use a plain `EventSource`, close it when the end event arrives. Otherwise, the browser reconnects, as it would after a dropped connection.
-->
> [!NOTE]
> 通常の`EventSource`を使用する場合は、終了イベントが届いたらそれを閉じてください。そうしないと、ブラウザは接続が切断されたときと同様に再接続します。

<a name="responses-of-your-own"></a>
<!-- ## Responses of your own -->
## Responses of your own

<!-- When several handlers build the same kind of response, you may give it a type of its own by implementing `IntoResponse`. Handlers then return the type: -->
複数のハンドラーが同じ種類のレスポンスを構築する場合、`IntoResponse`を実装して、そのレスポンス専用の型を定義できます。すると、ハンドラーはその型を返します:

```rust
use laravel::http::{IntoResponse, Json, Response, StatusCode};

pub struct Accepted<T>(pub T);

impl<T: Serialize> IntoResponse for Accepted<T> {
    fn into_response(self) -> Response {
        (StatusCode::ACCEPTED, Json(self.0)).into_response()
    }
}
```

<!-- The type also gets `with_header`, `with_cookie`, and the other response methods. -->
この型では、`with_header`、`with_cookie`、その他のレスポンスメソッドも使えるようになります。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a response, request its route in a test and assert what came back. These tests check the `feed` and `dashboard` handlers from earlier on this page, registered at `/feed` and `/dashboard`: -->
レスポンスをテストするには、テスト内でそのルートにリクエストを送り、返された内容をアサートします。これらのテストでは、このページで先ほど紹介した、`/feed`と`/dashboard`に登録されている`feed`ハンドラーと`dashboard`ハンドラーを確認します。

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

<!-- [Available assertions](testing.md#available-assertions) lists the assertions for statuses, headers, cookies, redirects, and JSON. To check the page a redirect leads to, [follow the redirect](testing.md#following-redirects). -->
[Available assertions](testing.md#available-assertions)には、ステータス、ヘッダー、Cookie、リダイレクト、JSONに関するアサーションが一覧で記載されています。リダイレクト先のページを確認するには、[follow the redirect](testing.md#following-redirects)。
