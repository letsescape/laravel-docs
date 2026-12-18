<!-- # HTTP Client -->
# HTTP Client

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

<!-- Laravel provides an expressive HTTP client built on [reqwest](https://docs.rs/reqwest) for making outgoing requests to external APIs and web services. It comes with sensible timeouts, configurable retries, and first-class error handling, and lets you fake outgoing responses in tests so your suite never touches the network. -->
Laravelは、外部APIやWebサービスへのリクエストに使える [reqwest](https://docs.rs/reqwest) ベースの表現力豊かなHTTPクライアントを提供します。適切なタイムアウト、設定可能な再試行、充実したエラー処理を備え、テストではレスポンスをfakeにしてネットワークへアクセスせずに検証できます。

<!-- All client functions and types live in the `laravel::http::client` module. -->
クライアントのすべての関数と型は `laravel::http::client` モジュールにあります。

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- Start a request with `get`, `post`, `put`, `patch`, `delete`, or `head`, chain any options, and await it: -->
`get`、`post`、`put`、`patch`、`delete`、`head` でリクエストを開始し、オプションをチェーンしてawaitしてください。

```rust
use laravel::http::client;

let response = client::get("https://example.com/users").await?;
```

<!-- Awaiting sends the request and reads the entire response body. HTTP error statuses like `404` or `500` still return `Ok(response)`; `?` fails only when the request could not be sent or timed out. To turn non-2xx statuses into errors automatically, see [error handling](#error-handling). -->
await すると、リクエストが送信され、レスポンスボディ全体が読み込まれます。`404` や `500` のような HTTP エラーステータスでも `Ok(response)` が返されます。`?` が失敗するのは、リクエストを送信できなかった場合、またはタイムアウトした場合のみです。2xx 以外のステータスを自動的にエラーに変換するには、[error handling](#error-handling) を参照してください。

<!-- You may send requests from handlers, console commands, queued jobs, and listeners. Inside tasks you spawn yourself, use [`laravel::task::spawn`](tasks.md#spawned-tasks) rather than `tokio::spawn` so the task inherits your application's HTTP client context. -->
ハンドラー、コンソールコマンド、キューに登録されたジョブ、リスナーからリクエストを送信できます。自分で生成するタスク内では、タスクがアプリケーションの HTTP クライアントコンテキストを継承するように、`tokio::spawn` ではなく [`laravel::task::spawn`](tasks.md#spawned-tasks) を使用してください。

<a name="responses"></a>
<!-- ### Responses -->
### Responses

<!-- `Response` provides the following methods for inspecting the server's reply: -->
`Response` はサーバーの応答を確認する次のメソッドを提供します。

<!--
| Method | Returns |
| --- | --- |
| `status()` | The `StatusCode`, which compares directly with integers (`response.status() == 404`). |
| `successful()` | `true` for 2xx status codes. |
| `redirect()` | `true` for 3xx status codes. |
| `failed()` | `true` for 4xx or 5xx status codes. |
| `client_error()`, `server_error()` | `true` for 4xx or 5xx status codes respectively. |
| `header("x-name")` | The header value as `Option<&str>`. |
| `headers()` | All response headers as `&HeaderMap`. |
| `url()` | The final URL after following redirects. |
| `bytes()`, `text()` | The response body as `&Bytes` or `&str`. |
| `json::<T>()` | The body deserialized from JSON as `Result<T, Error>`. |
-->
| メソッド | 戻り値 |
| --- | --- |
| `status()` | 整数と直接比較できる `StatusCode`（`response.status() == 404`）。 |
| `successful()` | ステータスコードが 2xx の場合は `true`。 |
| `redirect()` | ステータスコードが 3xx の場合は `true`。 |
| `failed()` | ステータスコードが4xxまたは5xxの場合は`true`。 |
| `client_error()`, `server_error()` | それぞれ 4xx または 5xx のステータスコードの場合に `true`。 |
| `header("x-name")` | `Option<&str>` としてのヘッダー値。 |
| `headers()` | すべてのレスポンスヘッダーを `&HeaderMap` として返します。 |
| `url()` | リダイレクトをたどった後の最終的な URL。 |
| `bytes()`, `text()` | `&Bytes` または `&str` としてのレスポンスボディ。 |
| `json::<T>()` | JSON から `Result<T, Error>` としてデシリアライズされたボディ。 |

<!-- Because the body is already buffered when the request resolves, `json()` and `text()` are synchronous. Decode JSON into your own struct or into `serde_json::Value` when you only need a few fields: -->
リクエスト完了時には本文がバッファリング済みのため、`json()` と `text()` は同期メソッドです。独自の構造体へ、または少数のフィールドだけが必要なら `serde_json::Value` へデコードしてください。

```rust
use laravel::http::client;
use serde::Deserialize;

#[derive(Deserialize)]
pub struct GitHubUser {
    pub login: String,
    pub name: String,
}

let user: GitHubUser = client::get("https://api.github.com/users/taylorotwell")
    .await?
    .json()?;

let raw: serde_json::Value = client::get("https://api.github.com/users/taylorotwell")
    .await?
    .json()?;

let name = &raw["name"];
```

<a name="request-data"></a>
<!-- ### Request data -->
### Request data

<!-- Use `json` to send any `Serialize` value as a JSON request body: -->
任意の `Serialize` 値をJSON本文で送るには `json` を使います。

```rust
use laravel::http::client;
use serde_json::json;

client::post("https://example.com/users")
    .json(json!({ "name": "Steve", "role": "Network Administrator" }))
    .await?;
```

<!-- Use `query` to append query string parameters from key-value pairs, a `json!` object, or a `Serialize` struct (omitting `None` fields automatically): -->
キーと値のペア、`json!` オブジェクト、`Serialize` 構造体からクエリパラメータを追加するには `query` を使います（`None` フィールドは自動で省略されます）。

```rust
use laravel::http::client;
use serde::Serialize;
use serde_json::json;

client::get("https://example.com/users")
    .query([("name", "Taylor"), ("role", "admin")])
    .await?;

client::get("https://example.com/users")
    .query(json!({ "name": "Taylor", "page": 2 }))
    .await?;

#[derive(Serialize)]
struct Search {
    q: String,
    page: u32,
    sort: Option<String>,
}

client::get("https://example.com/search")
    .query(Search {
        q: "laravel".into(),
        page: 2,
        sort: None,
    })
    .await?;
```

<!-- Because Rust arrays require uniform element types, use `json!` or a `Serialize` struct when mixing value types, or chain multiple `.query(..)` calls. -->
Rustの配列は要素が同じ型である必要があります。型が混在する場合は `json!` や `Serialize` 構造体を使うか、複数の `.query(..)` をチェーンしてください。

<!-- Use `form` to send URL-encoded form bodies, `body` to send a raw body with an explicit content type, or `body_file` to stream a file directly from disk without buffering it in memory: -->
URLエンコード形式には `form`、明示したコンテンツ型の生の本文には `body`、ディスクから直接ストリーミングするには `body_file` を使います。

```rust
client::post("https://example.com/users")
    .form([("name", "Sara"), ("role", "Privacy Consultant")])
    .await?;

client::put("https://example.com/notes/1")
    .body("Remember the milk.", "text/plain")
    .await?;

client::put("https://example.com/backups/latest")
    .body_file("storage/app/backup.zip", "application/zip")
    .await?;
```

<a name="attaching-files"></a>
<!-- ### Attaching files -->
### Attaching files

<!-- Send multipart file uploads with `attach`, passing the form field name and an `Attachment`. Any `form` fields are included alongside the attached files: -->
マルチパートアップロードには、`attach` にフォームのフィールド名と `Attachment` を渡します。`form` のフィールドもファイルと一緒に含まれます。

```rust
use laravel::http::client::{self, Attachment};

client::post("https://example.com/reports")
    .attach("report", Attachment::from_path("storage/app/reports/q3.pdf"))
    .form([("quarter", "Q3")])
    .await?;
```

<!-- `Attachment::from_path` streams a file from disk, resolving relative paths against your application's base path. `Attachment::from_data(bytes, "avatar.png")` sends in-memory bytes under the given filename. Content types are inferred from the filename unless you override the filename or MIME type using `named` and `mime`: -->
`Attachment::from_path` はディスクからストリーミングし、相対パスをアプリケーションのベースパス基準で解決します。`Attachment::from_data(bytes, "avatar.png")` はメモリ内のバイトを指定名で送信します。`named` と `mime` で名前やMIMEタイプを上書きしなければ、ファイル名からコンテンツ型を推定します。

```rust
Attachment::from_path("storage/app/exports/1234.tmp")
    .named("export.csv")
    .mime("text/csv")
```

<!-- You can also forward an incoming `UploadedFile` directly from a handler: -->
受信した `UploadedFile` をハンドラーから直接転送することもできます。

```rust
use laravel::http::{UploadedFile, client};
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct StorePhoto {
    #[validate(required, image)]
    photo: UploadedFile,
}

pub async fn store(Valid(form): Valid<StorePhoto>) -> laravel::Result<Redirect> {
    client::post("https://storage.example.com/photos")
        .attach("photo", &form.photo)
        .await?;

    Ok(Redirect::back())
}
```

<!-- Forward uploaded files inside the request handler itself rather than in a queued job or background task, because Laravel [cleans up temporary uploads](requests.md#keeping-uploaded-files) once the request completes. -->
Laravelはリクエスト完了後に一時アップロードを削除するため（[cleans up temporary uploads](requests.md#keeping-uploaded-files)）、キュージョブやバックグラウンドタスクではなく、ハンドラー内で転送してください。

<a name="headers"></a>
<!-- ### Headers -->
### Headers

<!-- Add individual headers with `header` or multiple headers at once with `headers`. Setting a header replaces any earlier header of the same name: -->
単一ヘッダーは `header`、複数なら `headers` で追加します。同じ名前の既存ヘッダーは置き換わります。

```rust
use laravel::http::client;
use serde_json::json;

client::post("https://example.com/users")
    .headers([("x-tenant", "acme"), ("x-locale", "en")])
    .header("idempotency-key", "user-1234")
    .json(json!({ "name": "Taylor" }))
    .await?;
```

<!-- Set the `Accept` header using `accept` or the `accept_json` shorthand: -->
`accept` または短縮形の `accept_json` で `Accept` ヘッダーを設定します。

```rust
client::get("https://example.com/users").accept_json().await?;

client::get("https://example.com/reports/monthly")
    .accept("text/csv")
    .await?;
```

<a name="authentication"></a>
<!-- ### Authentication -->
### Authentication

<!-- You may authenticate outgoing requests using bearer tokens or HTTP basic authentication. To attach a bearer token to the request's `Authorization` header (`Authorization: Bearer <token>`), use the `token` method: -->
送信するリクエストにはBearerトークンやHTTP基本認証を使えます。`Authorization` ヘッダー（`Authorization: Bearer <token>`）へトークンを付けるには `token` を使います。

```rust
use laravel::http::client;

let response = client::get("https://api.github.com/user")
    .token("your-token")
    .await?;
```

<!-- You may specify HTTP basic authentication credentials using the `basic_auth` method, which Base64-encodes the username and password into an `Authorization: Basic` header: -->
`basic_auth` でHTTP基本認証の認証情報を指定できます。ユーザー名とパスワードをBase64でエンコードし、`Authorization: Basic` ヘッダーに設定します。

```rust
use laravel::http::client;

let response = client::get("https://example.com/user")
    .basic_auth("taylor@laravel.com", "secret")
    .await?;
```

<!-- For APIs that expect a custom authentication scheme or an API key header, pass the header directly with `header`: -->
独自の認証方式やAPIキーヘッダーが必要なAPIには、`header` で直接渡してください。

```rust
use laravel::http::client;

let response = client::get("https://api.example.com/events")
    .header("x-api-key", "your-api-key")
    .await?;
```

<!-- Some services put a secret directly in the URL path, such as Discord or Slack incoming webhooks. Call `redact_url` so traces, debug logs, debug output, and error messages keep only the URL's scheme and host (such as `https://discord.com`) instead of recording the path: -->
Discord や Slack の受信 Webhook のように、URL のパスに直接シークレットを含めるサービスもあります。`redact_url` を呼び出すと、トレース、デバッグログ、デバッグ出力、エラーメッセージには、パスを記録せず、URL のスキームとホスト（`https://discord.com` など）だけが残ります。

```rust
use laravel::http::client;
use serde_json::json;

client::post(webhook_url)
    .redact_url()
    .json(json!({ "content": "Deployed to production." }))
    .ensure_successful()
    .await?;
```

<!-- In production applications, keep API keys and tokens out of your source code by storing them in a [custom config section](configuration.md#your-own-config-sections) and injecting that section into your handler or service: -->
本番アプリケーションでは、API キーやトークンを [custom config section](configuration.md#your-own-config-sections) に保存し、そのセクションをハンドラやサービスに注入することで、ソースコードに含めないようにします。

```rust
// src/config/services.rs
use laravel::config::Section;

#[derive(Clone, Section)]
pub struct GitHub {
    #[env("GITHUB_TOKEN", required)]
    pub token: String,
}
```

```rust
use laravel::config::Section;
use laravel::http::client;

use crate::config::services::GitHub;

pub async fn show(github: Section<GitHub>) -> laravel::Result<String> {
    let response = client::get("https://api.github.com/user")
        .token(&github.token)
        .await?;

    Ok(response.text().into_owned())
}
```

<!-- Laravel automatically marks `Authorization`, `Proxy-Authorization`, and `Cookie` header values as sensitive so they are redacted from debug output. -->
Laravelは `Authorization`、`Proxy-Authorization`、`Cookie` の値を機密情報に指定し、デバッグ出力で伏せ字にします。

<a name="base-urls-and-reusable-requests"></a>
<!-- ### Base URLs and reusable requests -->
### Base URLs and reusable requests

<!-- When calling the same API from multiple places, build a reusable `PendingRequest` template with `client::base_url`. Configure shared headers, tokens, and error handling once, then call `get`, `post`, and other verb methods with relative paths: -->
複数箇所から同じAPIを呼ぶ場合は、`client::base_url` で再利用可能な `PendingRequest` テンプレートを作ります。共通ヘッダー、トークン、エラー処理を一度設定し、相対パスで `get`、`post` などを呼び出してください。

```rust
use laravel::config::Section;
use laravel::http::client::{self, PendingRequest};
use laravel::prelude::*;
use serde_json::json;

use crate::config::services::GitHub;

fn github(config: &GitHub) -> PendingRequest {
    client::base_url("https://api.github.com")
        .token(&config.token)
        .accept_json()
        .ensure_successful()
}

pub async fn show(config: Section<GitHub>) -> laravel::Result<Json<serde_json::Value>> {
    let github = github(&config);

    let user: serde_json::Value = github.get("/user").await?.json()?;

    let repositories: serde_json::Value = github
        .get("/user/repos")
        .query([("per_page", 100)])
        .await?
        .json()?;

    Ok(Json(json!({ "user": user, "repositories": repositories })))
}
```

<a name="url-parameters"></a>
<!-- ### URL parameters -->
### URL parameters

<!-- Avoid interpolating user input into URLs with `format!`, since values like `../admin` can alter the target path. Instead, use `{name}` placeholders and pass values via `url_parameters`, which percent-encodes each parameter as a single path segment: -->
`../admin` などが対象パスを変えるため、`format!` でユーザー入力をURLへ埋め込まないでください。`{name}` と `url_parameters` を使うと、各パラメータが単一パスセグメントとしてパーセントエンコードされます。

```rust
use laravel::http::client;

client::get("https://api.github.com/repos/{owner}/{repo}")
    .url_parameters([("owner", "laravel"), ("repo", "framework")])
    .await?;
```

<!-- `url_parameters` accepts pairs or a `Serialize` struct like `query`. Use `{+name}` to expand a parameter without path-segment encoding (for example, a full base URL). -->
`url_parameters` は、ペアまたは `query` のような `Serialize` 構造体を受け取ります。パスセグメントのエンコーディングを行わずにパラメータを展開するには、`{+name}` を使用します（たとえば、完全なベース URL）。

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- By default, requests wait up to 30 seconds for the full response and 10 seconds to establish a connection. Override the limit on a single request with `timeout`: -->
デフォルトでは全レスポンスを最大30秒、接続確立を最大10秒待ちます。個別の制限は `timeout` で変更できます。

```rust
use laravel::http::client;
use laravel::prelude::*;

client::get("https://example.com").timeout(3.seconds()).await?;
```

<!-- A timed-out request returns `Error::Connection` where `error.is_timeout()` is `true`. To change defaults application-wide, [configure the client](#configuring-the-client). -->
タイムアウトすると、`error.is_timeout()` が `true` の `Error::Connection` を返します。全体の既定値変更は [configure the client](#configuring-the-client) を参照してください。

<a name="retries"></a>
<!-- ### Retries -->
### Retries

<!-- If you would like the HTTP client to automatically retry a request when a connection or non-2xx error occurs, use the `retry` method. Pass the maximum number of attempts along with either a fixed delay or a `Backoff::exponential` delay between attempts: -->
接続エラーや2xx以外のエラーを自動再試行するには `retry` を使います。最大試行回数と、固定遅延または `Backoff::exponential` による待ち時間を渡します。

```rust
use laravel::http::client::{self, Backoff};
use laravel::prelude::*;
use serde_json::json;

client::post("https://example.com/webhooks")
    .json(json!({ "event": "order.shipped" }))
    .retry(3, 100.milliseconds())
    .await?;

client::get("https://example.com")
    .retry(5, Backoff::exponential(100.milliseconds())) // 100ms, 200ms, 400ms, 800ms
    .await?;
```

<!-- If every attempt fails, the client returns the final attempt's error. -->
全試行が失敗すると、最後のエラーを返します。

<!-- When a `429` or `503` response includes a `Retry-After` header (either seconds or an HTTP date), Laravel waits at least that long before retrying, provided the wait fits within the request's [timeout](#timeouts) or `total_timeout`. If the requested delay exceeds the remaining budget, the client stops retrying immediately and returns the error so you can handle it or re-queue the work. -->
`429` や `503` に `Retry-After`（秒またはHTTP日時）が含まれる場合、[timeout](#timeouts) または `total_timeout` に収まる限り、少なくともその時間を待ちます。残り時間を超える場合は直ちに再試行をやめ、処理や再キュー登録のためにエラーを返します。

<!-- Because each attempt uses its own [timeout](#timeouts), multiple retries can exceed your handler's latency budget. Use `total_timeout` to cap the combined duration of all attempts and backoff delays: -->
各試行に独自の [timeout](#timeouts) があるため、複数回の再試行でハンドラーの許容遅延を超える場合があります。全試行とバックオフの合計には `total_timeout` を使ってください。

```rust
use laravel::http::client::{self, Backoff};
use laravel::prelude::*;

client::get("https://api.github.com/users/taylorotwell")
    .timeout(2.seconds())
    .retry(5, Backoff::exponential(200.milliseconds()))
    .total_timeout(5.seconds())
    .await?;
```

<!-- With `total_timeout(5.seconds())`, a 3-second `Retry-After` is honored when 3 seconds remain even though each individual attempt is capped at 2 seconds, while a 24-hour `Retry-After` fails immediately. -->
`total_timeout(5.seconds())` では、各試行の上限が2秒でも残り3秒なら3秒の `Retry-After` を尊重します。24時間の `Retry-After` は即座に失敗します。

<!-- To retry only specific errors, pass a predicate to `retry_when` (attempts are 1-indexed): -->
特定のエラーだけを再試行するには、`retry_when` に条件関数を渡します（試行番号は1始まりです）。

```rust
use laravel::http::client::{self, Error};
use laravel::prelude::*;

client::get("https://example.com")
    .retry(3, 100.milliseconds())
    .retry_when(|error, _attempt| matches!(error, Error::Connection(_)))
    .await?;
```

<!--
> [!WARNING]
> Retrying resends the same HTTP request. Only retry idempotent operations or requests protected by an idempotency key.
-->
> [!WARNING]
> 再試行すると、同じ HTTP リクエストが再送信されます。冪等な操作、または冪等性キーで保護されたリクエストのみを再試行してください。

<a name="error-handling"></a>
<!-- ### Error handling -->
### Error handling

<!-- By default, 4xx and 5xx responses return `Ok(response)`. Call `ensure_successful` to convert any non-2xx status into `Error::Status`: -->
通常4xx、5xxも `Ok(response)` を返します。`ensure_successful` を呼ぶと2xx以外を `Error::Status` に変換します。

```rust
use laravel::http::client;

let user: serde_json::Value = client::get("https://api.github.com/users/taylorotwell")
    .ensure_successful()
    .await?
    .json()?;
```

<!-- You may also call `response.ensure_successful()?` after inspecting a response. -->
応答を調べてから `response.ensure_successful()?` を呼ぶこともできます。

<!-- `client::Error` classifies failures into four variants: -->
`client::Error` は失敗を4種類に分類します。

<!--
| Variant | Cause |
| --- | --- |
| `Error::Connection` | No response arrived (unreachable host, TLS failure, or timeout). |
| `Error::Status` | Non-2xx status returned with `ensure_successful` or `retry`. Call `error.response()` to inspect it. |
| `Error::Decode` | `json()` could not deserialize the body into the target type. |
| `Error::Invalid` | Request could not be constructed (invalid URL or header). |
-->
| バリアント | 原因 |
| --- | --- |
| `Error::Connection` | レスポンスが届かなかった（ホストに到達できない、TLS の失敗、またはタイムアウト）。 |
| `Error::Status` | `ensure_successful` または `retry` で 2xx 以外のステータスが返されました。`error.response()` を呼び出して確認してください。 |
| `Error::Decode` | `json()` がボディを対象の型にデシリアライズできませんでした。 |
| `Error::Invalid` | リクエストを構築できませんでした（URL またはヘッダーが無効）。 |

<!-- Match on `client::Error` to handle specific failure cases: -->
個別の失敗を処理するには `client::Error` をパターンマッチしてください。

```rust
use laravel::http::client::{self, Error};

let request = client::get("https://api.github.com/users/taylorotwell")
    .ensure_successful();

match request.await {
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

<!-- When converted via `?` into `laravel::Error` and returned from a handler, Laravel [reports](errors.md) the failure and responds with `500`, logging the URL and beginning of the response body: -->
`?` で `laravel::Error` に変換して返すと、Laravelは失敗を報告し（[reports](errors.md)）、`500` を返してURLと本文冒頭を記録します。

```text
the HTTP request to https://api.example.com/users returned 404 Not Found: {"message":"Not found"}
```

<a name="concurrent-requests"></a>
<!-- ## Concurrent requests -->
## Concurrent requests

<!-- When you need responses from multiple independent endpoints, send them concurrently with [`task::try_join!`](tasks.md#concurrent-operations) by calling `.send()` to obtain each request's future: -->
独立した複数の応答が必要なら、`.send()` で各futureを取得し、[`task::try_join!`](tasks.md#concurrent-operations) で並行送信します。

```rust
use laravel::http::client;
use laravel::task;

let (repository, release) = task::try_join!(
    client::get("https://api.github.com/repos/laravel/framework").send(),
    client::get("https://api.github.com/repos/laravel/framework/releases/latest").send(),
)?;
```

<!-- To bound concurrency across many requests, wrap them in a stream with `.buffered(limit)`, which preserves input order: -->
多数のリクエストの並行数を制限するには、入力順を保つ `.buffered(limit)` のストリームで包んでください。

```rust
use laravel::http::client;
use laravel::stream::{self, StreamExt};

let responses: Vec<_> = stream::iter(["laravel", "symfony", "rust-lang"])
    .map(|org| {
        client::get("https://api.github.com/orgs/{org}")
            .url_parameters([("org", org)])
            .send()
    })
    .buffered(5)
    .collect()
    .await;
```

<a name="streaming-responses"></a>
<!-- ## Streaming responses -->
## Streaming responses

<!-- For large downloads or streaming APIs (like AI chat completions), call `stream()` instead of awaiting the full body into memory. `stream()` resolves to a `StreamedResponse` as soon as response headers arrive. -->
大容量のダウンロードやストリーミング API（AI チャット補完など）では、本文全体がメモリに読み込まれるのを待つ代わりに、`stream()` を呼び出します。`stream()` は、レスポンスヘッダーが到着するとすぐに `StreamedResponse` に解決されます。

<!-- Call `chunks()` to iterate over the response body one chunk of bytes at a time: -->
`chunks()` を呼び出すと、レスポンス本文をバイトのチャンク単位で反復処理できます:

```rust
use laravel::http::client;
use laravel::stream::TryStreamExt;

let mut chunks = client::get("https://example.com/exports/orders.csv")
    .ensure_successful()
    .stream()
    .await?
    .chunks();

while let Some(chunk) = chunks.try_next().await? {
    // Process each chunk of bytes...
}
```

<!-- You can also pipe `chunks()` directly into [file storage](filesystem.md#streaming-large-files) without buffering the download in memory: -->
メモリに保持せず、`chunks()` を [file storage](filesystem.md#streaming-large-files) へ直接渡せます。

```rust
use laravel::http::client;
use laravel::storage;

let response = client::get("https://example.com/exports/orders.csv")
    .ensure_successful()
    .stream()
    .await?;

storage::disk("local")?
    .write_stream("exports/orders.csv", response.chunks())
    .await?;
```

<!-- `StreamedResponse` exposes the same `status()`, `header()`, and status helpers as `Response`. Consume its body once using `chunks()` for raw bytes, `events()` for [server-sent events](#server-sent-events), or `into_response()` to buffer the remainder into a regular `Response`. -->
`StreamedResponse` は `Response` と同じ `status()`、`header()`、状態ヘルパーを提供します。本文は一度だけ消費でき、生バイトなら `chunks()`、[server-sent events](#server-sent-events) なら `events()`、残りを通常の `Response` にバッファリングするなら `into_response()` を使います。

<!-- While streaming, the request [timeout](#timeouts) applies per chunk read rather than to the entire stream, so active long-lived streams do not time out. -->
ストリーミング中の [timeout](#timeouts) は全体ではなく各チャンク読み取りに適用されるため、活動中の長時間ストリームはタイムアウトしません。

<a name="server-sent-events"></a>
<!-- ### Server-sent events -->
### Server-sent events

<!-- Many AI and realtime APIs stream responses as [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events). Calling `events()` yields each completed event, exposing `data()` and `json()`. -->
多くのAI、リアルタイムAPIは [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events) で配信します。`events()` は完了したイベントを順に生成し、`data()` と `json()` を提供します。

<!-- For example, this handler proxies a streaming OpenAI completion to the browser as an [`EventStream`](responses.md#event-streams) response: -->
次の例はOpenAIのストリーミング補完を [`EventStream`](responses.md#event-streams) としてブラウザーへ中継します。

```rust
use laravel::config::Section;
use laravel::http::client;
use laravel::http::sse::EventStream;
use laravel::stream::TryStreamExt;
use serde_json::json;

use crate::config::services::OpenAi;

pub async fn chat(openai: Section<OpenAi>) -> laravel::Result<EventStream> {
    let mut events = client::post("https://api.openai.com/v1/chat/completions")
        .token(&openai.key)
        .json(json!({
            "model": "gpt-6.2-sol",
            "stream": true,
            "messages": [{ "role": "user", "content": "Write a haiku about Rust." }],
        }))
        .ensure_successful()
        .stream()
        .await?
        .events();

    Ok(EventStream::channel(async move |sender| {
        while let Some(event) = events.try_next().await? {
            if event.data() == "[DONE]" {
                break;
            }

            let delta: serde_json::Value = event.json()?;

            if let Some(content) = delta["choices"][0]["delta"]["content"].as_str() {
                sender.send(content).await?;
            }
        }

        Ok(())
    }))
}
```

<a name="configuring-the-client"></a>
<!-- ## Configuring the client -->
## Configuring the client

<!-- All top-level helpers in `laravel::http::client` (`client::get`, `client::post`, `client::base_url`, and so on) dispatch requests through a single shared `Client` managed by your application. Sharing one `Client` lets requests across your application reuse pooled TCP and TLS connections, default timeouts, and request hooks. -->
`laravel::http::client` の全トップレベルヘルパー（`client::get`、`client::post`、`client::base_url` など）は、アプリケーション管理の共有 `Client` を使います。1つの `Client` を共有することで、プールされたTCP/TLS接続、既定タイムアウト、リクエストフックを再利用できます。

<!-- Out of the box, the shared client uses the following defaults: -->
共有クライアントは次の既定値を使います。

<!--
| Setting | Default |
| --- | --- |
| `timeout` | 30 seconds |
| `connect_timeout` | 10 seconds |
| `user_agent` | `Laravel-Rust/<version>` |
-->
| 設定 | デフォルト |
| --- | --- |
| `timeout` | 30 秒 |
| `connect_timeout` | 10 秒 |
| `user_agent` | `Laravel-Rust/<version>` |

<!-- To customize these defaults across your entire application, construct a `Client` and register it with `app.instance` inside `.with_services` in `src/app.rs`: -->
全体の既定値を変更するには `Client` を作り、`src/app.rs` の `.with_services` 内で `app.instance` に登録します。

```rust
use laravel::http::client::Client;
use laravel::prelude::*;

Application::configure()
    .with_services(|app| {
        app.instance(
            Client::new()
                .timeout(10.seconds())
                .connect_timeout(5.seconds())
                .user_agent("Acme/1.0")
                .before_sending(|request| request.header("x-tenant", "acme"))
                .after_response(|response| {
                    tracing::debug!(status = %response.status(), "API response");
                }),
        );
    })
```

<!-- Registering the client with `app.instance` (rather than a lazy `singleton`) ensures it is already available if other services send HTTP requests while your application boots. -->
遅延生成する `singleton` ではなく `app.instance` に登録すると、起動中に他サービスがHTTPを送る時点で利用可能になります。

<!-- Lifecycle hooks let you inspect or transform every outgoing request and response passing through a client. `before_sending` hooks run in the order they were registered before each request is dispatched, and `after_response` hooks observe every response that comes back, including each retry attempt and faked responses in tests. -->
ライフサイクルフックは、クライアントを通る全リクエストとレスポンスを検査、変換できます。`before_sending` は送信前に登録順で実行され、`after_response` は再試行やテストのfakeを含む全レスポンスを観察します。

<!-- If a `before_sending` hook should only apply to a specific API, inspect `request.url()` before modifying the request: -->
`before_sending` を特定APIにだけ適用するには、変更前に `request.url()` を確認してください。

```rust
use laravel::http::client::Client;

let client = Client::new().before_sending(|request| {
    if request
        .url()
        .is_ok_and(|url| url.host_str() == Some("api.example.com"))
    {
        request.token("secret")
    } else {
        request
    }
});
```

<a name="transport-options"></a>
<!-- ### Transport options -->
### Transport options

<!-- When you need to configure the underlying `reqwest` transport directly (such as adding custom CA certificates, configuring mutual TLS or an HTTP proxy, or changing the redirect policy), pass a closure to `configure_transport`. The closure receives reqwest's `ClientBuilder` and returns the configured builder. -->
独自CA証明書、相互TLS、HTTPプロキシ、リダイレクト方針など、基盤の `reqwest` を直接設定するには `configure_transport` へクロージャを渡します。reqwestの `ClientBuilder` を受け、設定済みビルダーを返します。

<!-- Import reqwest types from `laravel::http::client::reqwest` so your code always matches the version of reqwest bundled with Laravel: -->
同梱のreqwestと常にバージョンを合わせるため、型は `laravel::http::client::reqwest` からインポートしてください。

```rust
use laravel::http::client::{Client, reqwest};

let client = Client::new().configure_transport(|transport| {
    transport.redirect(reqwest::redirect::Policy::none())
});
```

<!-- You may also call `configure_transport` on an individual request instead of the shared `Client`. Doing so creates an isolated connection pool for that request without affecting any other requests in your application. -->
共有 `Client` ではなく個別リクエストでも `configure_transport` を呼べます。そのリクエスト専用の接続プールを作り、他には影響しません。

<a name="dedicated-clients"></a>
<!-- ### Dedicated clients -->
### Dedicated clients

<!-- Sometimes a single third-party integration needs its own `User-Agent`, stricter timeouts, custom TLS certificates, or a different redirect policy that you do not want applied to every outgoing request. In those cases, you can construct a dedicated `Client` and call `get`, `post`, `base_url`, and other request methods directly on it. -->
特定の外部連携だけに独自の `User-Agent`、厳しいタイムアウト、TLS証明書、別のリダイレクト方針が必要な場合、専用 `Client` を作り、`get`、`post`、`base_url` などを直接呼べます。

<!-- Because each `Client` maintains its own connection pool, avoid constructing a new one inside every request handler. Instead, wrap the dedicated `Client` in a [service](container.md), register it once in `src/app.rs`, and inject it wherever it is needed: -->
各 `Client` は独自の接続プールを持つため、毎回ハンドラーで作らないでください。専用 `Client` を [service](container.md) で包み、`src/app.rs` に一度登録して必要な場所に注入します。

```rust
// src/services/reports.rs
use laravel::http::client::Client;
use laravel::prelude::*;

pub struct ReportsClient {
    http: Client,
}

impl ReportsClient {
    pub fn new() -> Self {
        Self {
            http: Client::new()
                .timeout(60.seconds())
                .user_agent("Acme Reports/1.0"),
        }
    }

    pub async fn monthly(&self) -> laravel::Result<String> {
        let response = self
            .http
            .get("https://reports.example.com/monthly")
            .ensure_successful()
            .await?;

        Ok(response.text().into_owned())
    }
}
```

<!-- Register the service in `src/app.rs`, then resolve it in a handler with `Inject`: -->
`src/app.rs` に登録し、ハンドラーで `Inject` により解決します。

```rust
// src/app.rs
use laravel::prelude::*;

use crate::services::reports::ReportsClient;

Application::configure()
    .with_services(|app| {
        app.instance(ReportsClient::new());
    })
```

```rust
use laravel::prelude::*;

use crate::services::reports::ReportsClient;

pub async fn show(reports: Inject<ReportsClient>) -> laravel::Result<String> {
    reports.monthly().await
}
```

<!-- Even when requests are sent through a dedicated `Client`, `client::fake()` still intercepts them automatically in your [tests](#testing). -->
専用 `Client` でも、[tests](#testing) では `client::fake()` が自動で捕捉します。

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- The HTTP client emits a `debug` log entry on the `laravel::http::client` target for every outgoing request, recording the method, URL, status, and `duration_ms` (or failure reason). Enable it with `LOG_LEVEL=info,laravel::http::client=debug`. Credentials and query strings are automatically stripped from logged URLs and error messages so API keys are never leaked. -->
HTTPクライアントは送信ごとに `laravel::http::client` ターゲットへ `debug` ログを出し、メソッド、URL、状態、`duration_ms` または失敗理由を記録します。`LOG_LEVEL=info,laravel::http::client=debug` で有効化します。ログURLやエラーから認証情報とクエリ文字列を自動除去し、APIキー漏洩を防ぎます。

<!-- When [distributed tracing](tracing.md#traces-across-services) is enabled, each attempt of a request creates a span of its own and sends its own W3C `traceparent` header, so a retried request shows one span per attempt. -->
[distributed tracing](tracing.md#traces-across-services) が有効なら、各試行が独自のspanとW3C `traceparent` ヘッダーを作るため、再試行では試行ごとのspanが表示されます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<a name="faking-responses"></a>
<!-- ### Faking responses -->
### Faking responses

<!-- Call `client::fake()` in your tests to intercept outgoing requests and return fake responses without touching the network. By default, every request receives an empty `200` response: -->
テストで `client::fake()` を呼ぶと、ネットワークを使わず捕捉してfake応答を返します。デフォルトではすべて空の `200` です。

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

<!-- Keep the returned fake handle alive while exercising your application; dropping it restores live network requests. Each test's fake is isolated to its application, so concurrent tests never interfere. -->
検証中は返されたfakeハンドルを保持してください。破棄すると実ネットワークに戻ります。各fakeはアプリケーション単位に分離され、同時テストで干渉しません。

<!-- Pass URL patterns to `.with(..)` to return custom responses. Patterns match anywhere in the URL and support `*` wildcards, matching in registration order. Responses can be status codes, strings, JSON values, or `client::response()` builders: -->
カスタム応答には `.with(..)` へURLパターンを渡します。URL内の任意の箇所に一致し、`*` をサポートして登録順に照合します。状態コード、文字列、JSON、`client::response()` ビルダーを返せます。

```rust
use serde_json::json;

let http = client::fake()
    .with(
        "api.github.com/users/*",
        json!({ "login": "taylorotwell", "name": "Taylor Otwell" }),
    )
    .with(
        "api.stripe.com/*",
        client::response()
            .status(402)
            .json(json!({ "error": "card_declined" })),
    )
    .with("example.com/health", 503)
    .with("*", "Hello World");
```

<!-- Simulate network failures with `client::failed_connection()`, which returns `Error::Connection`: -->
`Error::Connection` を返す `client::failed_connection()` で通信失敗を模擬できます。

```rust
let http = client::fake().with("api.github.com/*", client::failed_connection());
```

<!-- Faked requests still execute client hooks and retry logic, without sleeping between retries. -->
fakeでもフックと再試行ロジックは実行されますが、試行間では待機しません。

<!--
> [!NOTE]
> `client::fake()` intercepts requests sent through `laravel::http::client`. Third-party SDKs that create their own internal HTTP client bypass this fake.
-->
> [!NOTE]
> `client::fake()` は、`laravel::http::client` を通じて送信されるリクエストをインターセプトします。独自の内部 HTTP クライアントを作成するサードパーティ製 SDK は、このフェイクを迂回します。

<a name="response-sequences"></a>
<!-- ### Response sequences -->
### Response sequences

<!-- Return a sequence of different responses for the same URL pattern using `client::sequence()`, which is useful for testing retries: -->
同じURLパターンに順番に異なる応答を返す `client::sequence()` は再試行テストに便利です。

```rust
use laravel::http::client;
use serde_json::json;

let http = client::fake().with(
    "api.github.com/*",
    client::sequence()
        .push(client::failed_connection())
        .push(503)
        .push(json!({ "login": "taylorotwell" })),
);
```

<!-- Once a sequence is exhausted, further requests fail with `Error::Invalid` unless you configure a fallback with `when_empty`. Like `push`, `when_empty` accepts any fake response value: a status code, string, JSON value, `client::response()` builder, `client::failed_connection()`, or a [callback closure](#fake-callbacks): -->
シーケンスを使い切ると、`when_empty` にフォールバックがなければ `Error::Invalid` になります。`push` と同じく `when_empty` は状態コード、文字列、JSON、`client::response()`、`client::failed_connection()`、[callback closure](#fake-callbacks) を受け付けます。

```rust
let http = client::fake().with(
    "api.github.com/*",
    client::sequence().push("Hello World").when_empty(
        client::response()
            .status(404)
            .json(json!({ "error": "not_found" })),
    ),
);
```

<a name="fake-callbacks"></a>
<!-- ### Fake callbacks -->
### Fake callbacks

<!-- When the fake response depends on the incoming request, pass a closure to `with`. The closure receives a `&Request` and may return any fake response value (a status code, string, JSON value, or `client::response()` builder): -->
受け取ったリクエストに依存するfakeには、`with` にクロージャを渡します。`&Request` を受け、状態コード、文字列、JSON、`client::response()` などを返せます。

```rust
use laravel::http::client::{self, Request};

let http = client::fake().with("api.example.com/*", |request: &Request| {
    if request.has_header("authorization", "Bearer secret") {
        200
    } else {
        401
    }
});
```

<!-- You can inspect any part of the outgoing request inside the callback using the same [`Request` methods](#inspecting-requests) available in assertions. -->
コールバック内でも、アサーションと同じ [`Request` methods](#inspecting-requests) で送信内容の任意の部分を調べられます。

<a name="faking-streamed-responses"></a>
<!-- ### Faking streamed responses -->
### Faking streamed responses

<!-- When code calls `stream()`, fake response bodies arrive line by line. For example, this test fakes an OpenAI server-sent events stream for the [chat handler](#server-sent-events): -->
`stream()` が呼ばれるとfake本文は行ごとに届きます。次の例は [chat handler](#server-sent-events) 用のOpenAI server-sent eventsストリームを模擬します。

```rust
use laravel::http::client;
use laravel::testing::prelude::*;

#[laravel::test]
async fn chat_replies_stream(app: Application) {
    let http = client::fake().with(
        "api.openai.com/*",
        client::response()
            .header("content-type", "text/event-stream")
            .body(concat!(
                "data: {\"choices\":[{\"delta\":{\"content\":\"Hel\"}}]}\n\n",
                "data: {\"choices\":[{\"delta\":{\"content\":\"lo!\"}}]}\n\n",
                "data: [DONE]\n\n",
            )),
    );

    app.get("/chat")
        .await
        .assert_ok()
        .assert_see("data: Hel")
        .assert_see("data: lo!");
}
```

<a name="inspecting-requests"></a>
<!-- ### Inspecting requests -->
### Inspecting requests

<!-- The fake records every outgoing request while active, including retries. Use `assert_sent` to verify that at least one recorded request matches a predicate: -->
fakeは有効な間、再試行を含む全送信を記録します。`assert_sent` で少なくとも1件が条件に合うことを確認できます。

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

<!-- `Request` exposes the full outgoing request inside both `assert_sent` predicates and [fake callbacks](#fake-callbacks): -->
`Request` は `assert_sent` の条件関数と [fake callbacks](#fake-callbacks) の両方で、送信全体を公開します。

<!--
| Method | Description |
| --- | --- |
| `method()` | The HTTP `Method` (`GET`, `POST`, etc.) |
| `url()` | The full resolved URL, including base URL and query string |
| `header(name)` | A header's text value as `Option<&str>` |
| `has_header(name, value)` | Whether the header was sent with the given value |
| `headers()` | All outgoing headers as a `HeaderMap` |
| `body()` | The raw body bytes (`&[u8]`) |
| `data()` | Parsed JSON, form, or multipart text fields as `serde_json::Value` |
| `json::<T>()` | Deserializes a JSON body into a typed struct |
| `files()` | Attached multipart files (`&[SentFile]`) |
| `has_file(name, file_name)` | Whether a multipart file was attached with the given field and filename |
-->
| メソッド | 説明 |
| --- | --- |
| `method()` | HTTP の `Method`（`GET`、`POST` など） |
| `url()` | ベース URL とクエリ文字列を含む、解決済みの完全な URL |
| `header(name)` | `Option<&str>` としてのヘッダーのテキスト値 |
| `has_header(name, value)` | 指定された値でヘッダーが送信されたかどうか |
| `headers()` | すべての送信ヘッダーを `HeaderMap` として取得 |
| `body()` | 生のボディバイト列（`&[u8]`） |
| `data()` | `serde_json::Value` として解析された JSON、フォーム、またはマルチパートのテキストフィールド |
| `json::<T>()` | JSON ボディを型付き構造体にデシリアライズします |
| `files()` | 添付されたマルチパートファイル（`&[SentFile]`） |
| `has_file(name, file_name)` | 指定されたフィールド名とファイル名でマルチパートファイルが添付されているかどうか |

<!-- For example, check multipart uploads with `has_file`: -->
たとえば `has_file` でマルチパートのアップロードを確認します。

```rust
http.assert_sent(|request| request.has_file("report", "q3.pdf"));
```

<!-- For custom assertions, `sent()` returns all recorded requests and `recorded()` returns `(Request, Response)` pairs: -->
独自アサーションには、全記録を返す `sent()` や `(Request, Response)` ペアを返す `recorded()` を使えます。

```rust
let [(request, response)] = http.recorded().try_into().unwrap();

assert_eq!(response.status(), 500);
```

<a name="stray-requests"></a>
<!-- ### Stray requests -->
### Stray requests

<!-- Unmatched requests receive an empty `200` by default. Call `prevent_stray_requests` to fail any unexpected request with `Error::Invalid`: -->
一致しないリクエストは通常空の `200` を受け取ります。`prevent_stray_requests` を呼ぶと、予期しない要求を `Error::Invalid` にします。

```rust
use serde_json::json;

let http = client::fake()
    .with("api.github.com/*", json!({ "login": "taylorotwell" }))
    .prevent_stray_requests();
```

<!-- To allow specific live hosts (for example, a local test server) while still blocking all other stray requests, use `allow_stray_requests`: -->
他のすべての意図しないリクエストを引き続きブロックしながら、特定の実際のホスト（たとえば、ローカルのテストサーバー）へのリクエストを許可するには、`allow_stray_requests` を使用します:

```rust
use serde_json::json;

let http = client::fake()
    .with("api.github.com/*", json!({ "login": "taylorotwell" }))
    .allow_stray_requests(["http://127.0.0.1:5000/*"]);
```
