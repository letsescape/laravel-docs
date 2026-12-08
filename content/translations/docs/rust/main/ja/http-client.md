<!-- # HTTP Client -->
# HTTP Client

<!--
- [Introduction](#introduction)
- [Making requests](#making-requests)
    - [Responses](#responses)
    - [Request data](#request-data)
    - [Attaching files](#attaching-files)
    - [Headers](#headers)
    - [Authentication](#authentication)
    - [Base URLs and reusable requests](#base-urls-and-reusable-requests)
    - [URL parameters](#url-parameters)
    - [Timeouts](#timeouts)
    - [Retries](#retries)
    - [Error handling](#error-handling)
- [Concurrent requests](#concurrent-requests)
- [Streaming responses](#streaming-responses)
    - [Server-sent events](#server-sent-events)
- [Configuring the client](#configuring-the-client)
    - [Transport options](#transport-options)
    - [Dedicated clients](#dedicated-clients)
- [Logging](#logging)
- [Testing](#testing)
    - [Faking responses](#faking-responses)
    - [Response sequences](#response-sequences)
    - [Fake callbacks](#fake-callbacks)
    - [Faking streamed responses](#faking-streamed-responses)
    - [Inspecting requests](#inspecting-requests)
    - [Stray requests](#stray-requests)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Making requests](#making-requests)
    - [Responses](#responses)
    - [Request data](#request-data)
    - [Attaching files](#attaching-files)
    - [Headers](#headers)
    - [Authentication](#authentication)
    - [Base URLs and reusable requests](#base-urls-and-reusable-requests)
    - [URL parameters](#url-parameters)
    - [Timeouts](#timeouts)
    - [Retries](#retries)
    - [Error handling](#error-handling)
- [Concurrent requests](#concurrent-requests)
- [Streaming responses](#streaming-responses)
    - [Server-sent events](#server-sent-events)
- [Configuring the client](#configuring-the-client)
    - [Transport options](#transport-options)
    - [Dedicated clients](#dedicated-clients)
- [Logging](#logging)
- [Testing](#testing)
    - [Faking responses](#faking-responses)
    - [Response sequences](#response-sequences)
    - [Fake callbacks](#fake-callbacks)
    - [Faking streamed responses](#faking-streamed-responses)
    - [Inspecting requests](#inspecting-requests)
    - [Stray requests](#stray-requests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most applications call other services' APIs, to fetch a user's GitHub profile, charge a card through a payment provider, or post to a customer's webhook. Laravel's HTTP client gives every request a timeout, retries a request when you ask it to, and turns failures into errors you can return with `?`. In your tests, you may fake every response so that your test suite never touches the network. -->
ほとんどのアプリケーションは、ユーザーの GitHub プロフィールの取得、決済プロバイダーを通じたカードへの請求、顧客の Webhook への投稿などのために、他のサービスの API を呼び出します。Laravel の HTTP クライアントは、すべてのリクエストにタイムアウトを設定し、指定に応じてリクエストを再試行し、失敗を `?` で返せるエラーに変換します。テストでは、すべてのレスポンスを偽装することで、テストスイートがネットワークに一切アクセスしないようにできます。

<!-- The client is in the `laravel::http::client` module, and is built on [reqwest](https://docs.rs/reqwest). -->
クライアントは `laravel::http::client` モジュールにあり、[reqwest](https://docs.rs/reqwest) を基盤として構築されています。

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- To make a request, start it with `get`, `post`, `put`, `patch`, `delete`, or `head`, chain any options, and await it: -->
リクエストを行うには、`get`、`post`、`put`、`patch`、`delete`、または `head` で開始し、必要なオプションをチェーンして、await します。

```rust
use laravel::http::client;

let response = client::get("https://example.com/users").await?;
```

<!-- Awaiting sends the request and reads the whole response. You get the response back whatever its status, so a `404` isn't an error. The `?` fails only when the request couldn't be sent or never got a response. [Error handling](#error-handling) shows how to treat a failed status as an error. -->
await すると、リクエストが送信され、レスポンス全体が読み込まれます。ステータスにかかわらずレスポンスが返されるため、`404` はエラーではありません。`?` が失敗するのは、リクエストを送信できなかった場合、またはレスポンスがまったく得られなかった場合だけです。失敗を示すステータスをエラーとして扱う方法は、[Error handling](#error-handling) で説明しています。

<!-- You may send requests anywhere your application's code runs, such as handlers, commands, jobs, and listeners. In a task you start yourself, start it with [`laravel::task::spawn`](tasks.md#spawned-tasks) rather than `tokio::spawn`, so that the request can find your application's client. Without it, the request panics. -->
ハンドラー、コマンド、ジョブ、リスナーなど、アプリケーションのコードが実行される場所であれば、どこからでもリクエストを送信できます。自分で開始するタスクでは、リクエストがアプリケーションのクライアントを見つけられるように、`tokio::spawn` ではなく [`laravel::task::spawn`](tasks.md#spawned-tasks) でタスクを開始してください。そうしないと、リクエストはパニックを起こします。

<a name="responses"></a>
<!-- ### Responses -->
### Responses

<!-- A `Response` has these methods for inspecting it: -->
`Response` には、その内容を調べるための次のメソッドがあります。

<!--
| Method | Returns |
| --- | --- |
| `status()` | The `StatusCode`, which compares with numbers, as in `response.status() == 404` |
| `successful()` | Whether the status is 2xx |
| `redirect()` | Whether the status is 3xx |
| `failed()` | Whether the status is 4xx or 5xx |
| `client_error()`, `server_error()` | Whether the status is 4xx, or 5xx |
| `header("x-name")` | The header's value, as an `Option<&str>` |
| `headers()` | Every header, as a `&HeaderMap` |
| `url()` | The URL, after any redirects |
| `bytes()`, `text()` | The body, as `&Bytes` or as text |
| `json::<T>()` | The body decoded as JSON, as a `Result<T, Error>` |
-->
| メソッド | 戻り値 |
| --- | --- |
| `status()` | `response.status() == 404` のように数値と比較できる `StatusCode` |
| `successful()` | ステータスが 2xx かどうか |
| `redirect()` | ステータスが 3xx かどうか |
| `failed()` | ステータスが 4xx または 5xx かどうか |
| `client_error()`, `server_error()` | ステータスが 4xx または 5xx かどうか |
| `header("x-name")` | `Option<&str>` としてのヘッダーの値 |
| `headers()` | すべてのヘッダー（`&HeaderMap` として） |
| `url()` | リダイレクト後の URL |
| `bytes()`, `text()` | `&Bytes` またはテキストとしての本文 |
| `json::<T>()` | JSON としてデコードされた本文（`Result<T, Error>`） |

<!-- The client has already read the body, so `json` and `text` don't need an `.await`. You may decode JSON into a type of your own, or into a `serde_json::Value` when you need only a field or two: -->
クライアントはすでにボディを読み込んでいるため、`json` と `text` に `.await` は必要ありません。JSON は独自の型にデコードできます。また、必要なフィールドが 1 つか 2 つだけの場合は、`serde_json::Value` にデコードすることもできます:

```rust
use laravel::http::client;

#[derive(Deserialize)]
pub struct GitHubUser {
    pub login: String,
    pub name: String,
}

let user: GitHubUser = client::get("https://api.github.com/users/taylorotwell").await?.json()?;

let user: serde_json::Value = client::get("https://api.github.com/users/taylorotwell").await?.json()?;
let name = &user["name"];
```

<a name="request-data"></a>
<!-- ### Request data -->
### Request data

<!-- To send a JSON body, use `json`, which takes anything Serde can serialize: -->
JSON ボディを送信するには、Serde でシリアライズできるものなら何でも受け取れる `json` を使用します:

```rust
use laravel::http::client;

client::post("https://example.com/users")
    .json(json!({ "name": "Steve", "role": "Network Administrator" }))
    .await?;
```

<!-- To add query parameters, pass `query` a list of pairs, or a struct that derives `Serialize`. The client leaves out a struct's `None` fields: -->
クエリパラメータを追加するには、ペアのリスト、または `Serialize` を derive した構造体を `query` に渡します。クライアントは構造体の `None` フィールドを省略します:

```rust
client::get("https://example.com/users")
    .query([("name", "Taylor"), ("role", "admin")])
    .await?;

#[derive(Serialize)]
struct Search {
    q: String,
    page: u32,
    sort: Option<String>,
}

client::get("https://example.com/search")
    .query(Search { q: "laravel".into(), page: 2, sort: None })
    .await?;
```

<!-- A list's pairs must all have the same type, so `("page", 2)` can't share a list with `("name", "Taylor")`. Call `query` once for each instead, since each call adds to the parameters: `.query([("name", "Taylor")]).query([("page", 2)])`. -->
リスト内のペアはすべて同じ型でなければならないため、`("page", 2)` と `("name", "Taylor")` を同じリストに含めることはできません。呼び出すたびにパラメータが追加されるので、代わりにそれぞれについて `query` を 1 回ずつ呼び出します: `.query([("name", "Taylor")]).query([("page", 2)])`。

<!-- To send a form instead of JSON, use `form`, which takes the same pairs and structs. For a raw body of any content type, use `body`. To send a file from disk without reading it into memory, use `body_file`: -->
JSON の代わりにフォームを送信するには、同じペアや構造体を受け取る `form` を使用します。任意のコンテンツタイプの生のボディには、`body` を使用します。ディスク上のファイルをメモリに読み込まずに送信するには、`body_file` を使用します:

```rust
client::post("https://example.com/users")
    .form([("name", "Sara"), ("role", "Privacy Consultant")])
    .await?;

client::put("https://example.com/notes/1").body("Remember the milk.", "text/plain").await?;

client::put("https://example.com/backups/latest")
    .body_file("storage/app/backup.zip", "application/zip")
    .await?;
```

<a name="attaching-files"></a>
<!-- ### Attaching files -->
### Attaching files

<!-- To upload files as a multipart form, give `attach` the form field's name and an `Attachment`. The client sends any `form` fields alongside the files: -->
ファイルをマルチパートフォームとしてアップロードするには、フォームフィールドの名前と `Attachment` を `attach` に渡します。クライアントは `form` の各フィールドをファイルと一緒に送信します:

```rust
use laravel::http::client::{self, Attachment};

client::post("https://example.com/reports")
    .attach("report", Attachment::from_path("storage/app/reports/q3.pdf"))
    .form([("quarter", "Q3")])
    .await?;
```

<!-- `Attachment::from_path` streams a file from disk, and resolves a relative path against your application's base path. `Attachment::from_data(bytes, "avatar.png")` sends contents you already have in memory, with the file name to send. The client guesses each file's content type from its name. To send another name or content type, use `named` and `mime`: -->
`Attachment::from_path` はディスク上のファイルをストリーミングし、相対パスをアプリケーションのベースパスに対して解決します。`Attachment::from_data(bytes, "avatar.png")` は、すでにメモリ内にある内容を、送信時のファイル名とともに送信します。クライアントは各ファイルの名前からコンテンツタイプを推測します。別の名前やコンテンツタイプで送信するには、`named` と `mime` を使用します:

```rust
Attachment::from_path("storage/app/exports/1234.tmp").named("export.csv").mime("text/csv")
```

<!-- To forward a file that a user uploaded, attach it as it is. This handler passes an uploaded photo on to a storage service: -->
ユーザーがアップロードしたファイルを転送するには、そのまま添付します。このハンドラは、アップロードされた写真をストレージサービスに転送します:

```rust
use laravel::http::client;
use laravel::prelude::*;

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let photo = request.file("photo").or_abort(422)?;

    client::post("https://storage.example.com/photos").attach("photo", photo).await?;

    Ok(Redirect::back())
}
```

<!-- Send the file while you handle the request it came with, not from a job or a spawned task, because Laravel [deletes uploads](requests.md#keeping-uploaded-files) once that request is done. -->
ファイルは、ジョブや生成したタスクからではなく、そのファイルを受け取ったリクエストの処理中に送信してください。そのリクエストが完了すると、Laravel が[deletes uploads](requests.md#keeping-uploaded-files)ためです。

<a name="headers"></a>
<!-- ### Headers -->
### Headers

<!-- To add a header, use `header`. To add several at once, use `headers`. Each header replaces any earlier header with the same name: -->
ヘッダーを追加するには、`header`を使います。複数のヘッダーを一度に追加するには、`headers`を使います。各ヘッダーは、それより前に設定された同じ名前のヘッダーを置き換えます。

```rust
use laravel::http::client;

client::post("https://example.com/users")
    .headers([("x-tenant", "acme"), ("x-locale", "en")])
    .header("idempotency-key", "user-1234")
    .json(json!({ "name": "Taylor" }))
    .await?;
```

<!-- To say what content type you expect back, use `accept`, or `accept_json` for JSON: -->
レスポンスに期待するコンテンツタイプを指定するには、`accept`を使います。JSON の場合は`accept_json`を使います。

```rust
client::get("https://example.com/users").accept_json().await?;
```

<a name="authentication"></a>
<!-- ### Authentication -->
### Authentication

<!-- Most APIs ask for a key or a token with each request. Keep these out of your code, in [a config section of your own](configuration.md#your-own-config-sections). This section reads a GitHub token from the `GITHUB_TOKEN` environment variable: -->
ほとんどの API は、リクエストごとにキーまたはトークンを要求します。これらはコードに含めず、[a config section of your own](configuration.md#your-own-config-sections)に保存してください。このセクションは、環境変数`GITHUB_TOKEN`から GitHub トークンを読み取ります。

```rust
// src/config/services.rs
use laravel::config::Section;

#[derive(Clone, Section)]
pub struct GitHub {
    #[env("GITHUB_TOKEN", required)]
    pub token: String,
}
```

<!-- To send a bearer token, use `token`. This handler accepts the section as an argument and sends its token to GitHub: -->
Bearer トークンを送信するには、`token`を使います。このハンドラーはセクションを引数として受け取り、そのトークンを GitHub に送信します。

```rust
use laravel::config::Section;
use laravel::http::client;

pub async fn show(github: Section<GitHub>) -> laravel::Result<String> {
    let response = client::get("https://api.github.com/user").token(&github.token).await?;

    Ok(response.text().into_owned())
}
```

<!-- For HTTP basic authentication, use `basic_auth`: -->
HTTP Basic 認証には、`basic_auth`を使います。

```rust
client::get("https://example.com/user")
    .basic_auth("taylor@laravel.com", "secret")
    .await?;
```

<a name="base-urls-and-reusable-requests"></a>
<!-- ### Base URLs and reusable requests -->
### Base URLs and reusable requests

<!-- When you call the same API from several places, configure it once. A request without a URL is a template. Set its base URL, token, and other options, then start each request from it with a verb. The client resolves relative URLs against the base URL: -->
複数の場所から同じ API を呼び出す場合は、設定を一度だけ行います。URL のないリクエストはテンプレートです。ベース URL、トークン、その他のオプションを設定してから、HTTP メソッドを使って、そのテンプレートから各リクエストを開始します。クライアントは、ベース URL を基準に相対 URL を解決します。

```rust
use laravel::config::Section;
use laravel::http::client::{self, PendingRequest};

fn github(config: &GitHub) -> PendingRequest {
    client::base_url("https://api.github.com")
        .token(&config.token)
        .accept_json()
        .ensure_successful()
}

pub async fn show(config: Section<GitHub>) -> laravel::Result<Json<serde_json::Value>> {
    let github = github(&config);

    let user: serde_json::Value = github.get("/user").await?.json()?;
    let repositories: serde_json::Value = github.get("/user/repos").query([("per_page", 100)]).await?.json()?;

    Ok(Json(json!({ "user": user, "repositories": repositories })))
}
```

<!-- To give an API methods of its own, keep a template in one of your [services](container.md). `client::fake()` still answers the template's requests in your [tests](#testing). -->
API に独自のメソッドを持たせるには、[services](container.md)のいずれかにテンプレートを保持します。[tests](#testing)では、引き続き`client::fake()`がテンプレートのリクエストに応答します。

<a name="url-parameters"></a>
<!-- ### URL parameters -->
### URL parameters

<!-- Don't build a URL from user input with `format!`, because a value such as `../admin` changes the path you request. Write `{name}` placeholders in the URL instead, and give their values to `url_parameters`. The client encodes each value as a single path segment: -->
`format!` を使ってユーザー入力から URL を組み立てないでください。`../admin` のような値が、リクエスト先のパスを変えてしまうためです。代わりに、URL に `{name}` プレースホルダーを記述し、その値を `url_parameters` に渡してください。クライアントは各値を単一のパスセグメントとしてエンコードします。

```rust
use laravel::http::client;

client::get("https://api.github.com/repos/{owner}/{repo}")
    .url_parameters([("owner", "laravel"), ("repo", "framework")])
    .await?;
```

<!-- `url_parameters` takes pairs or a struct, as `query` does. To insert a value without encoding it, such as a whole base URL, write `{+name}`. -->
`url_parameters` は、`query` と同様に、ペアまたは構造体を受け取ります。ベース URL 全体など、値をエンコードせずに挿入するには、`{+name}` と記述します。

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- By default, a request waits up to 30 seconds for its whole response, and up to 10 seconds to connect. To change one request's limit, use `timeout`: -->
デフォルトでは、リクエストはレスポンス全体の受信を最大 30 秒、接続を最大 10 秒待ちます。個々のリクエストの制限を変更するには、`timeout` を使います。

```rust
use laravel::http::client;
use laravel::prelude::*;

client::get("https://example.com").timeout(3.seconds()).await?;
```

<!-- A request that times out returns an `Error::Connection`, whose `is_timeout()` method returns `true`. To change either default for every request, [configure the client](#configuring-the-client). -->
タイムアウトしたリクエストは `Error::Connection` を返し、その `is_timeout()` メソッドは `true` を返します。すべてのリクエストでいずれかのデフォルト値を変更するには、[configure the client](#configuring-the-client)。

<a name="retries"></a>
<!-- ### Retries -->
### Retries

<!-- Services sometimes fail for a moment, such as during a deploy or under heavy load, and the same request succeeds a second later. To try a request again when it can't connect, or when it gets a status outside `2xx`, use `retry`. Give it the number of attempts to make, and how long to wait between them: -->
デプロイ中や高負荷時など、サービスが一時的に失敗しても、1 秒後には同じリクエストが成功することがあります。接続できない場合や、`2xx` の範囲外のステータスを受け取った場合にリクエストを再試行するには、`retry` を使います。試行回数と、試行の間に待機する時間を指定してください。

```rust
use laravel::http::client::{self, Backoff};
use laravel::prelude::*;

client::post("https://example.com/webhooks")
    .json(json!({ "event": "order.shipped" }))
    .retry(3, 100.milliseconds())
    .await?;

client::get("https://example.com")
    .retry(5, Backoff::exponential(100.milliseconds())) // 100ms, 200ms, 400ms, 800ms
    .await?;
```

<!-- When every attempt fails, the request returns the last attempt's error. -->
すべての試行が失敗すると、リクエストは最後の試行のエラーを返します。

<!-- A rate-limited or overloaded service often says when to come back. When a `429` or `503` response has a `Retry-After` header, the client waits at least that long before the next attempt, whether the header gives a number of seconds or a date. The client waits only when the wait fits: within the request's [timeout](#timeouts), or, with a `total_timeout`, before the total time runs out. Otherwise it stops retrying and returns that response's error, so you may read the header and try again later, such as from a queued job. A request without a timeout never waits longer than its backoff would. -->
レート制限中や過負荷状態のサービスは、いつ再試行すべきかを示すことがよくあります。`429` または `503` のレスポンスに `Retry-After` ヘッダーがある場合、ヘッダーが秒数と日時のどちらを示していても、クライアントは次の試行まで少なくともその時間だけ待機します。クライアントが待機するのは、待機時間がリクエストの [timeout](#timeouts) 内に収まる場合、または `total_timeout` がある場合は合計時間を使い切る前に待機が終わる場合だけです。それ以外の場合は再試行を停止し、そのレスポンスのエラーを返すため、ヘッダーを読み取り、キューに入れたジョブから実行するなどして後で再試行できます。タイムアウトのないリクエストは、バックオフで定められた時間を超えて待機することはありません。

<!-- Each attempt has its own [timeout](#timeouts), so five attempts that each take up to 10 seconds, plus the waits between them, can keep a page waiting for over a minute. To limit the attempts and the waits together, use `total_timeout`. Each attempt then gets the time that's left when that's shorter than its timeout, and the request stops retrying when the next wait wouldn't end in time: -->
各試行にはそれぞれ [timeout](#timeouts) があるため、最大 10 秒かかる試行を 5 回行い、その間の待機時間も加わると、ページが 1 分以上待たされることがあります。試行と待機を合わせた時間を制限するには、`total_timeout` を使います。すると、残り時間が各試行のタイムアウトより短い場合は、その残り時間が試行に割り当てられ、次の待機が制限時間内に終わらない場合はリクエストの再試行が停止します。

```rust
use laravel::http::client::{self, Backoff};
use laravel::prelude::*;

client::get("https://api.github.com/users/taylorotwell")
    .timeout(2.seconds())
    .retry(5, Backoff::exponential(200.milliseconds()))
    .total_timeout(5.seconds())
    .await?;
```

<!-- With `total_timeout(5.seconds())`, a `Retry-After` of 3 seconds is honored when 3 seconds are left, even though each attempt may take only 2, and a `Retry-After` of 24 hours returns the error at once. -->
`total_timeout(5.seconds())` を指定すると、各試行にかけられる時間が 2 だけであっても、残り時間が 3 秒あれば 3 秒の `Retry-After` が尊重され、24 時間の `Retry-After` では即座にエラーが返されます。

<!--
> [!WARNING]
> A retry sends the same request again. Retry only requests that are safe to repeat, such as a payment with an idempotency key.
-->
> [!WARNING]
> リトライは同じリクエストを再度送信します。冪等性キーを持つ支払いなど、安全に繰り返せるリクエストのみをリトライしてください。

<!-- To choose which failures to retry, use `retry_when`. Its closure receives the failed attempt's error and the attempt's number, counting from 1. This request retries only when it can't connect: -->
リトライする失敗を選択するには、`retry_when` を使用します。そのクロージャは、失敗した試行のエラーと、1 から数えた試行番号を受け取ります。このリクエストは、接続できない場合にのみリトライします。

```rust
use laravel::http::client::{self, Error};

client::get("https://example.com")
    .retry(3, 100.milliseconds())
    .retry_when(|error, _attempt| matches!(error, Error::Connection(_)))
    .await?;
```

<a name="error-handling"></a>
<!-- ### Error handling -->
### Error handling

<!-- A `4xx` or `5xx` response isn't an error by itself. To treat one as an error, call `ensure_successful` on the request. Awaiting the request then returns an `Error::Status` for any status outside `2xx`: -->
`4xx` または `5xx` のレスポンスは、それ自体ではエラーではありません。これらをエラーとして扱うには、リクエストで `ensure_successful` を呼び出します。すると、リクエストを await した際に、`2xx` 以外のステータスに対して `Error::Status` が返されます。

```rust
use laravel::http::client;

let user: serde_json::Value = client::get("https://api.github.com/users/taylorotwell")
    .ensure_successful()
    .await?
    .json()?;
```

<!-- You may also call `ensure_successful()?` on a response you already have. -->
すでに取得したレスポンスで `ensure_successful()?` を呼び出すこともできます。

<!-- The client's `Error` tells you why a request failed: -->
クライアントの `Error` は、リクエストが失敗した理由を示します。

<!--
| Variant | When |
| --- | --- |
| `Error::Connection` | No response arrived, because the host couldn't be reached, TLS failed, or the request timed out |
| `Error::Status` | The status was outside `2xx`, with `ensure_successful` or `retry`. `error.response()` returns the response |
| `Error::Decode` | `json` couldn't decode the body as the type you asked for |
| `Error::Invalid` | The request couldn't be sent, such as for an invalid URL or header |
-->
| バリアント | 発生条件 |
| --- | --- |
| `Error::Connection` | ホストに到達できなかった、TLS が失敗した、またはリクエストがタイムアウトしたため、レスポンスが届かなかった |
| `Error::Status` | ステータスが`2xx`の範囲外で、`ensure_successful`または`retry`でした。`error.response()`はレスポンスを返します |
| `Error::Decode` | `json` がボディを指定された型としてデコードできなかった場合 |
| `Error::Invalid` | URL やヘッダーが無効であるなどの理由で、リクエストを送信できなかった場合 |

<!-- To handle particular failures, match on the error: -->
特定の失敗を処理するには、エラーに対してパターンマッチを行います:

```rust
use laravel::http::client::{self, Error};

match client::get("https://api.github.com/users/taylorotwell").ensure_successful().await {
    Ok(response) => {
        // ...
    }
    Err(Error::Connection(error)) if error.is_timeout() => {
        // ...
    }
    Err(Error::Status(response)) if response.status() == 404 => {
        // ...
    }
    Err(error) => return Err(error.into()),
}
```

<!-- With `?`, the error converts into a `laravel::Error`. When one reaches a handler, Laravel [reports](errors.md) it and responds with a `500`. The report names the URL and the start of the body: -->
`?`を使うと、エラーは`laravel::Error`に変換されます。それがハンドラーに到達すると、Laravelは[reports](errors.md)し、`500`を返します。レポートにはURLとボディの先頭部分が含まれます:

```text
the HTTP request to https://api.example.com/users returned 404 Not Found: {"message":"Not found"}
```

<a name="concurrent-requests"></a>
<!-- ## Concurrent requests -->
## Concurrent requests

<!-- Sometimes you need several responses that don't depend on each other, such as a repository and its latest release. Sending them one after another makes your user wait for each in turn. Requests are futures, so you may send them at once with [`task::try_join!`](tasks.md#concurrent-operations). Call `send()` to get each request's future: -->
リポジトリとその最新リリースなど、互いに依存しない複数のレスポンスが必要になることがあります。リクエストを順番に送信すると、ユーザーはそれぞれの完了を順に待つことになります。リクエストはFutureなので、[`task::try_join!`](tasks.md#concurrent-operations)で一度に送信できます。各リクエストのFutureを取得するには、`send()`を呼び出します:

```rust
use laravel::http::client;
use laravel::task;

let (repository, release) = task::try_join!(
    client::get("https://api.github.com/repos/laravel/framework").send(),
    client::get("https://api.github.com/repos/laravel/framework/releases/latest").send(),
)?;
```

<!-- To send many requests with a limit on how many run at once, turn them into a stream and use `buffered`. The responses come back in the order of the stream: -->
同時に実行する数を制限しながら多数のリクエストを送信するには、リクエストをストリームに変換して`buffered`を使います。レスポンスはストリームの順序で返されます:

```rust
use laravel::stream::{self, StreamExt};

let responses: Vec<_> = stream::iter(["laravel", "symfony", "rust-lang"])
    .map(|org| client::get("https://api.github.com/orgs/{org}").url_parameters([("org", org)]).send())
    .buffered(5)
    .collect()
    .await;
```

<a name="streaming-responses"></a>
<!-- ## Streaming responses -->
## Streaming responses

<!-- Awaiting a request reads the whole body into memory. For a large download, or an API that answers in pieces, such as an AI model that streams its reply, end the request with `stream()` instead. You get a `StreamedResponse` as soon as the headers arrive, and read its body as it comes in. This writes a large export to your [`local` disk](filesystem.md) without holding all of it in memory: -->
リクエストをawaitすると、ボディ全体がメモリに読み込まれます。大きなファイルのダウンロードや、返信をストリーミングするAIモデルのように部分ごとに応答するAPIでは、代わりにリクエストを`stream()`で終えます。ヘッダーが届くとすぐに`StreamedResponse`を取得でき、ボディを受信するたびに読み込めます。次の例では、大きなエクスポート全体をメモリに保持することなく、[`local` disk](filesystem.md)に書き込みます:

```rust
use laravel::http::client;
use laravel::storage;
use laravel::stream::TryStreamExt;

let response = client::get("https://example.com/exports/orders.csv").ensure_successful().stream().await?;

let chunks = response.chunks().map_err(laravel::Error::from);

storage::disk("local")?.write_stream("exports/orders.csv", Box::pin(chunks)).await?;
```

<!-- `StreamedResponse` has the same `status`, `header`, and status checks as `Response`. You may read its body once, with `chunks()` for raw bytes, `events()` for [server-sent events](#server-sent-events), or `into_response()` to read the rest into an ordinary `Response`. -->
`StreamedResponse`には、`Response`と同じ`status`、`header`、ステータスチェックがあります。ボディは一度だけ読み込めます。生のバイト列には`chunks()`、[server-sent events](#server-sent-events)には`events()`を使い、残りを通常の`Response`に読み込むには`into_response()`を使います。

<!-- When you stream, the [timeout](#timeouts) limits each wait for more of the body rather than the whole body, so a long stream that keeps sending never times out. -->
ストリーミング時の[timeout](#timeouts)は、ボディ全体ではなく、ボディの続きが届くまでの各待機時間を制限します。そのため、送信が続く長いストリームはタイムアウトしません。

<a name="server-sent-events"></a>
<!-- ### Server-sent events -->
### Server-sent events

<!-- Many AI APIs stream their replies as [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events). `events()` gives you each event once it's complete. Each event has its `data()`, and `json()` decodes the data. -->
多くのAI APIは、返信を[server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)としてストリーミングします。`events()`は、各イベントが完成するとそのイベントを返します。各イベントには`data()`があり、`json()`でデータをデコードします。

<!-- This handler passes a reply from OpenAI on to the browser as an [`EventStream`](responses.md) response. It reads the API key from an `OpenAi` config section with a `key` field, which you define as you did the [GitHub section](#authentication): -->
このハンドラーは、OpenAI からの応答を [`EventStream`](responses.md) レスポンスとしてブラウザーに渡します。API キーは、`key` フィールドを持つ `OpenAi` 設定セクションから読み取ります。このセクションは、[GitHub section](#authentication) と同じように定義します。

```rust
use laravel::config::Section;
use laravel::http::client;
use laravel::http::sse::EventStream;
use laravel::stream::StreamExt;

pub async fn chat(openai: Section<OpenAi>) -> laravel::Result<EventStream> {
    let events = client::post("https://api.openai.com/v1/chat/completions")
        .token(&openai.key)
        .json(json!({
            "model": "gpt-4o-mini",
            "stream": true,
            "messages": [{ "role": "user", "content": "Write a haiku about Rust." }],
        }))
        .ensure_successful()
        .stream()
        .await?
        .events();

    let pieces = events
        .take_while(|event| std::future::ready(!matches!(event, Ok(event) if event.data() == "[DONE]")))
        .filter_map(async |event| {
            let delta: serde_json::Value = event.ok()?.json().ok()?;

            delta["choices"][0]["delta"]["content"].as_str().map(str::to_owned)
        });

    Ok(EventStream::new(pieces))
}
```

<a name="configuring-the-client"></a>
<!-- ## Configuring the client -->
## Configuring the client

<!-- Requests that you start with `client::get`, `client::post`, and the other module functions use your application's `Client`. The `Client` holds the request defaults, the hooks that see each request, and the connections that requests share. Its defaults are fine for most applications: -->
`client::get`、`client::post`、その他のモジュール関数で開始するリクエストは、アプリケーションの `Client` を使用します。`Client` は、リクエストのデフォルト設定、各リクエストを参照するフック、リクエスト間で共有する接続を保持します。デフォルト設定は、ほとんどのアプリケーションに適しています。

<!--
| Setting | Default |
| --- | --- |
| `timeout` | 30 seconds |
| `connect_timeout` | 10 seconds |
| `user_agent` | `Laravel-Rust/` and the framework's version |
-->
| 設定 | デフォルト |
| --- | --- |
| `timeout` | 30 秒 |
| `connect_timeout` | 10 秒 |
| `user_agent` | `Laravel-Rust/` とフレームワークのバージョン |

<!-- To change them, register your own client with `app.instance` in `src/app.rs`. It replaces the framework's client: -->
これらを変更するには、`src/app.rs`で`app.instance`を使って独自のクライアントを登録します。これにより、フレームワークのクライアントが置き換えられます:

```rust
use laravel::http::client::Client;
use laravel::prelude::*;

Application::configure()
    .with_services(|app| {
        app.instance(
            Client::new()
                .timeout(10.seconds())
                .user_agent("Acme/1.0")
                .before_sending(|request| request.header("x-tenant", "acme"))
                .after_response(|response| tracing::debug!(status = %response.status(), "API response")),
        );
    })
```

<!-- Register the client with `instance`, not `singleton`, so that requests work in other services' factories too. -->
他のサービスのファクトリ内でもリクエストが機能するように、`singleton`ではなく`instance`でクライアントを登録してください。

<!-- A `before_sending` hook may change every request before the client sends it, and an `after_response` hook sees every response, including each retried attempt's. To limit a hook to one API, such as a hook that adds credentials, check the request's `url()`: -->
`before_sending`フックは、クライアントが送信する前に各リクエストを変更でき、`after_response`フックは、再試行ごとのレスポンスを含むすべてのレスポンスを受け取ります。認証情報を追加するフックなど、フックの適用先を1つのAPIに限定するには、リクエストの`url()`を確認してください:

```rust
Client::new().before_sending(|request| {
    if request.url().is_ok_and(|url| url.host_str() == Some("api.example.com")) {
        request.token("secret")
    } else {
        request
    }
})
```

<a name="transport-options"></a>
<!-- ### Transport options -->
### Transport options

<!-- For options such as a private certificate authority, mutual TLS, a proxy, or a redirect policy, use `configure_transport`. Its closure receives reqwest's `ClientBuilder`. Name reqwest's types through `laravel::http::client::reqwest`, so that they match the client's version of reqwest: -->
プライベート認証局、相互TLS、プロキシ、リダイレクトポリシーなどのオプションには、`configure_transport`を使用します。そのクロージャはreqwestの`ClientBuilder`を受け取ります。クライアントが使用するreqwestのバージョンと一致するように、reqwestの型は`laravel::http::client::reqwest`を通じて指定してください:

```rust
use laravel::http::client::{Client, reqwest};

Client::new().configure_transport(|transport| {
    transport.redirect(reqwest::redirect::Policy::none())
})
```

<!-- You may also call `configure_transport` on one request. That request then gets connections of its own, and the client's shared connections stay as they are. -->
個別のリクエストで`configure_transport`を呼び出すこともできます。そのリクエストには専用の接続が割り当てられ、クライアントの共有接続はそのまま維持されます。

<a name="dedicated-clients"></a>
<!-- ### Dedicated clients -->
### Dedicated clients

<!-- To give one integration its own settings and connections without changing the application's client, build a `Client` and start requests from it. It has the same `get`, `post`, and other methods, and its `base_url` starts a [template](#base-urls-and-reusable-requests): -->
アプリケーションのクライアントを変更せずに、特定の連携先に専用の設定と接続を用意するには、`Client`を構築し、そこからリクエストを開始します。同じ`get`、`post`などのメソッドを備えており、その`base_url`は[template](#base-urls-and-reusable-requests)を開始します:

```rust
use laravel::http::client::Client;

let reports = Client::new().user_agent("Acme Reports/1.0");

let response = reports.get("https://reports.example.com/monthly").await?;
```

<!-- Keep a dedicated client in one of your [services](container.md), so that its requests reuse their connections. `client::fake()` still answers its requests in your tests. -->
リクエストで接続を再利用できるように、専用のクライアントを[services](container.md)のいずれかに保持してください。テストでは、そのクライアントのリクエストにも引き続き`client::fake()`が応答します。

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- Each request logs a `debug` line on the `laravel::http::client` target, with its method, URL, status, and `duration_ms`, or the reason it failed. To see these lines, set `RUST_LOG=laravel::http::client=debug`. URLs in logs and error messages leave out credentials and the query string, where API keys often appear. -->
各リクエストは、`laravel::http::client`ターゲットに`debug`のログ行を出力し、メソッド、URL、ステータス、`duration_ms`、または失敗した理由を記録します。これらのログ行を表示するには、`RUST_LOG=laravel::http::client=debug`を設定してください。ログとエラーメッセージ内のURLでは、認証情報と、APIキーが含まれることの多いクエリ文字列が省略されます。

<!-- When you [export traces](tracing.md#traces-across-services), each request runs in an `http_client` span and sends the W3C `traceparent` header, so that the service you call can join the trace. -->
[export traces](tracing.md#traces-across-services)すると、各リクエストは `http_client` スパン内で実行され、W3C の `traceparent` ヘッダーを送信します。これにより、呼び出し先のサービスがトレースに参加できます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<a name="faking-responses"></a>
<a name="fake-lifetime-and-isolation"></a>
<!-- ### Faking responses -->
### Faking responses

<!-- Your tests shouldn't wait on another service, or charge a real card. `client::fake()` answers your application's requests with fake responses, and records each request for your assertions. By default, every request gets an empty `200`: -->
テストで別のサービスの応答を待ったり、実際のカードに請求したりするべきではありません。`client::fake()` は、アプリケーションのリクエストに偽のレスポンスを返し、アサーションに使えるように各リクエストを記録します。デフォルトでは、すべてのリクエストに空の `200` が返されます:

```rust
use laravel::http::client;
use laravel::testing::prelude::*;

#[laravel::test]
async fn shows_a_github_profile(app: Application) {
    let http = client::fake();

    app.get("/profile").await.assert_ok();

    http.assert_sent_count(1);
}
```

<!-- Keep the handle that `client::fake()` returns alive while you exercise your application. When you drop it, requests reach the network again. Each test's fake covers only its own application, so tests that run at the same time never share a fake. -->
アプリケーションを動作させている間は、`client::fake()` が返すハンドルを保持してください。ハンドルをドロップすると、リクエストは再びネットワークに送信されるようになります。各テストのフェイクは、そのテストのアプリケーションにのみ適用されるため、同時に実行されるテスト間でフェイクが共有されることはありません。

<!-- To fake specific URLs, pass URL patterns to `with`. A pattern may match anywhere in the URL, and `*` matches anything. Each request gets the fake of the first pattern that matches it. A fake may be a status number, a string body, a JSON value, or a response built with `client::response()`: -->
特定の URL に対するレスポンスを偽装するには、`with` に URL パターンを渡します。パターンは URL 内のどの位置にもマッチでき、`*` はあらゆる文字列にマッチします。各リクエストには、最初にマッチしたパターンのフェイクが使われます。フェイクには、ステータス番号、文字列の本文、JSON 値、または `client::response()` で構築したレスポンスを指定できます:

```rust
let http = client::fake()
    .with("api.github.com/users/*", json!({ "login": "taylorotwell", "name": "Taylor Otwell" }))
    .with("api.stripe.com/*", client::response().status(402).json(json!({ "error": "card_declined" })))
    .with("example.com/health", 503)
    .with("*", "Hello World");
```

<!-- To test what happens when a host can't be reached, use `client::failed_connection()`. Requests that match its pattern return an `Error::Connection`: -->
ホストに到達できない場合の動作をテストするには、`client::failed_connection()` を使います。そのパターンにマッチするリクエストは `Error::Connection` を返します:

```rust
let http = client::fake().with("api.github.com/*", client::failed_connection());
```

<!-- Faked requests go through the client's hooks and retries as real requests do, but don't wait between retries. -->
偽装されたリクエストも、実際のリクエストと同じようにクライアントのフックやリトライ処理を通りますが、リトライの間に待機はしません。

<!--
> [!NOTE]
> The fake answers requests sent with `laravel::http::client`. It doesn't fake libraries that make their own requests, such as an SDK with its own HTTP client. Give those libraries a fake of their own, or point them at a local server.
-->
> [!NOTE]
> フェイクは、`laravel::http::client` で送信されたリクエストに応答します。独自の HTTP クライアントを持つ SDK など、独自にリクエストを送信するライブラリは偽装しません。そのようなライブラリには専用のフェイクを用意するか、ローカルサーバーを接続先に指定してください。

<a name="response-sequences"></a>
<!-- ### Response sequences -->
### Response sequences

<!-- To give a URL different responses in turn, such as failing twice and then succeeding, use a `client::sequence()`. Each request gets the next response: -->
2 回失敗してから成功するなど、ある URL に対して順に異なるレスポンスを返すには、`client::sequence()` を使います。各リクエストには、次のレスポンスが返されます:

```rust
use laravel::http::client;

let http = client::fake().with(
    "api.github.com/*",
    client::sequence()
        .push(client::failed_connection())
        .push(503)
        .push(json!({ "login": "taylorotwell" })),
);
```

<!-- Once a sequence runs out, its requests fail with `Error::Invalid`. To keep returning a response instead, use `when_empty`, as in `client::sequence().push("Hello World").when_empty(404)`. -->
シーケンスを使い切ると、それ以降のリクエストは `Error::Invalid` で失敗します。代わりにレスポンスを返し続けるには、`client::sequence().push("Hello World").when_empty(404)` のように `when_empty` を使用します。

<a name="fake-callbacks"></a>
<!-- ### Fake callbacks -->
### Fake callbacks

<!-- When the response depends on the request, pass a closure. It receives the request and returns any fake that `with` accepts: -->
レスポンスがリクエストに依存する場合は、クロージャを渡します。このクロージャはリクエストを受け取り、`with` が受け付ける任意のフェイクを返します。

```rust
use laravel::http::client::{self, Request};

let http = client::fake().with("api.example.com/*", |request: &Request| {
    if request.has_header("authorization", "Bearer secret") { 200 } else { 401 }
});
```

<a name="faking-streamed-responses"></a>
<!-- ### Faking streamed responses -->
### Faking streamed responses

<!-- When your code calls `stream()`, a fake response's body arrives one line at a time. To fake a stream of server-sent events, give the response a body in the event stream format. This test fakes OpenAI's reply for the [chat handler](#server-sent-events): -->
コードが `stream()` を呼び出すと、フェイクレスポンスのボディは1行ずつ届きます。サーバー送信イベントのストリームをフェイクするには、イベントストリーム形式のボディをレスポンスに設定します。このテストでは、[chat handler](#server-sent-events) に対する OpenAI の応答をフェイクします。

```rust
use laravel::http::client;
use laravel::testing::prelude::*;

#[laravel::test]
async fn chat_replies_stream(app: Application) {
    let http = client::fake().with(
        "api.openai.com/*",
        client::response().header("content-type", "text/event-stream").body(concat!(
            "data: {\"choices\":[{\"delta\":{\"content\":\"Hel\"}}]}\n\n",
            "data: {\"choices\":[{\"delta\":{\"content\":\"lo!\"}}]}\n\n",
            "data: [DONE]\n\n",
        )),
    );

    app.get("/chat").await.assert_ok().assert_see("data: Hel").assert_see("data: lo!");
}
```

<a name="inspecting-requests"></a>
<!-- ### Inspecting requests -->
### Inspecting requests

<!-- The fake records every request your application sends while the fake is active, including each retry. `assert_sent` takes a closure that receives each request, and passes when the closure returns `true` for one of them: -->
フェイクは、有効になっている間にアプリケーションが送信するすべてのリクエストを、各リトライも含めて記録します。`assert_sent` は各リクエストを受け取るクロージャを引数に取り、いずれかのリクエストに対してクロージャが `true` を返すと成功します。

```rust
use laravel::http::Method;

http.assert_sent(|request| {
    request.method() == Method::POST
        && request.url() == "https://example.com/users"
        && request.has_header("x-tenant", "acme")
        && request.data()["name"] == "Taylor"
});

http.assert_not_sent(|request| request.url().contains("/posts"));
http.assert_sent_count(5);
http.assert_nothing_sent();
```

<!-- A request's `url` is the full URL, with its base URL and query string. `data` returns a JSON or form body as a `serde_json::Value`. To decode the body as your own type, use `json::<T>()`. To check an attached file, use `has_file` with the field and file name: -->
リクエストの `url` は、ベース URL とクエリ文字列を含む完全な URL です。`data` は JSON またはフォームのボディを `serde_json::Value` として返します。ボディを独自の型にデコードするには、`json::<T>()` を使用します。添付ファイルを確認するには、フィールド名とファイル名を指定して `has_file` を使用します。

```rust
http.assert_sent(|request| request.has_file("report", "q3.pdf"));
```

<!-- For other checks, `sent()` returns every request, and `recorded()` pairs each one with its response: -->
その他の確認には、`sent()` がすべてのリクエストを返し、`recorded()` が各リクエストとそのレスポンスのペアを返します。

```rust
let [(request, response)] = http.recorded().try_into().unwrap();

assert_eq!(response.status(), 500);
```

<a name="stray-requests"></a>
<!-- ### Stray requests -->
### Stray requests

<!-- A request that no pattern matches gets an empty `200`. To make sure your test fakes every request it expects, call `prevent_stray_requests`. A request that no pattern matches then fails with an `Error::Invalid` that names its method and URL: -->
どのパターンにも一致しないリクエストには、空の `200` が返されます。テストで想定するすべてのリクエストがフェイクされるようにするには、`prevent_stray_requests` を呼び出します。これにより、どのパターンにも一致しないリクエストは、そのメソッドと URL を示す `Error::Invalid` で失敗します。

```rust
let http = client::fake()
    .with("api.github.com/*", json!({ "login": "taylorotwell" }))
    .prevent_stray_requests();
```

<!-- To let some requests through to the network, such as requests to a server that your test starts, allow their URL patterns: -->
テストが起動するサーバーへのリクエストなど、一部のリクエストをネットワークに送信できるようにするには、その URL パターンを許可します。

```rust
let http = client::fake()
    .with("api.github.com/*", json!({ "login": "taylorotwell" }))
    .allow_stray_requests(["http://127.0.0.1:5000/*"]);
```
