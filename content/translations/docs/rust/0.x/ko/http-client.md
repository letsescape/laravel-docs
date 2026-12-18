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
Laravel은 외부 API와 웹 서비스에 요청을 보내는 [reqwest](https://docs.rs/reqwest) 기반의 표현력 있는 HTTP 클라이언트를 제공합니다. 합리적인 타임아웃, 설정 가능한 재시도, 일관된 오류 처리를 제공하며 테스트에서 응답을 fake로 대체해 네트워크에 접근하지 않도록 할 수 있습니다.

<!-- All client functions and types live in the `laravel::http::client` module. -->
모든 클라이언트 함수와 타입은 `laravel::http::client` 모듈에 있습니다.

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- Start a request with `get`, `post`, `put`, `patch`, `delete`, or `head`, chain any options, and await it: -->
`get`, `post`, `put`, `patch`, `delete`, `head`로 요청을 시작하고 옵션을 연결한 뒤 await하세요.

```rust
use laravel::http::client;

let response = client::get("https://example.com/users").await?;
```

<!-- Awaiting sends the request and reads the entire response body. HTTP error statuses like `404` or `500` still return `Ok(response)`; `?` fails only when the request could not be sent or timed out. To turn non-2xx statuses into errors automatically, see [error handling](#error-handling). -->
await하면 요청을 보내고 응답 본문 전체를 읽습니다. `404` 또는 `500` 같은 HTTP 오류 상태도 `Ok(response)`를 반환합니다. `?`는 요청을 보내지 못했거나 시간이 초과된 경우에만 실패합니다. 2xx가 아닌 상태를 자동으로 오류로 변환하려면 [error handling](#error-handling)을 참조하세요.

<!-- You may send requests from handlers, console commands, queued jobs, and listeners. Inside tasks you spawn yourself, use [`laravel::task::spawn`](tasks.md#spawned-tasks) rather than `tokio::spawn` so the task inherits your application's HTTP client context. -->
핸들러, 콘솔 명령, 큐에 등록된 작업, 리스너에서 요청을 보낼 수 있습니다. 직접 생성하는 태스크 안에서는 태스크가 애플리케이션의 HTTP 클라이언트 컨텍스트를 상속하도록 `tokio::spawn` 대신 [`laravel::task::spawn`](tasks.md#spawned-tasks)를 사용하세요.

<a name="responses"></a>
<!-- ### Responses -->
### Responses

<!-- `Response` provides the following methods for inspecting the server's reply: -->
`Response`는 서버 응답을 조사하는 다음 메서드를 제공합니다.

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
| 메서드 | 반환값 |
| --- | --- |
| `status()` | 정수와 직접 비교할 수 있는 `StatusCode`(`response.status() == 404`). |
| `successful()` | 2xx 상태 코드의 경우 `true`. |
| `redirect()` | 3xx 상태 코드의 경우 `true`. |
| `failed()` | 상태 코드가 4xx 또는 5xx인 경우 `true`. |
| `client_error()`, `server_error()` | 각각 4xx 또는 5xx 상태 코드에 대해 `true`. |
| `header("x-name")` | `Option<&str>` 형식의 헤더 값. |
| `headers()` | 모든 응답 헤더를 `&HeaderMap` 형식으로 반환합니다. |
| `url()` | 리디렉션을 따른 후의 최종 URL. |
| `bytes()`, `text()` | `&Bytes` 또는 `&str` 형식의 응답 본문. |
| `json::<T>()` | JSON에서 `Result<T, Error>` 타입으로 역직렬화된 본문. |

<!-- Because the body is already buffered when the request resolves, `json()` and `text()` are synchronous. Decode JSON into your own struct or into `serde_json::Value` when you only need a few fields: -->
요청이 완료될 때 본문이 이미 버퍼링되어 있으므로 `json()`과 `text()`는 동기 메서드입니다. 자체 구조체로 JSON을 디코딩하거나 일부 필드만 필요하면 `serde_json::Value`로 디코딩하세요.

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
`Serialize` 값을 JSON 요청 본문으로 보내려면 `json`을 사용하세요.

```rust
use laravel::http::client;
use serde_json::json;

client::post("https://example.com/users")
    .json(json!({ "name": "Steve", "role": "Network Administrator" }))
    .await?;
```

<!-- Use `query` to append query string parameters from key-value pairs, a `json!` object, or a `Serialize` struct (omitting `None` fields automatically): -->
키-값 쌍, `json!` 객체 또는 `Serialize` 구조체에서 쿼리 문자열 파라미터를 추가하려면 `query`를 사용하세요(`None` 필드는 자동으로 생략).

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
Rust 배열은 요소 타입이 같아야 하므로 값의 타입을 섞으려면 `json!`이나 `Serialize` 구조체를 사용하거나 여러 `.query(..)` 호출을 연결하세요.

<!-- Use `form` to send URL-encoded form bodies, `body` to send a raw body with an explicit content type, or `body_file` to stream a file directly from disk without buffering it in memory: -->
URL 인코딩 폼 본문에는 `form`, 명시적 콘텐츠 타입이 있는 원시 본문에는 `body`, 메모리에 버퍼링하지 않고 디스크 파일을 직접 스트리밍할 때는 `body_file`을 사용하세요.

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
멀티파트 파일을 업로드하려면 `attach`에 폼 필드 이름과 `Attachment`를 전달하세요. `form` 필드도 첨부 파일과 함께 포함됩니다.

```rust
use laravel::http::client::{self, Attachment};

client::post("https://example.com/reports")
    .attach("report", Attachment::from_path("storage/app/reports/q3.pdf"))
    .form([("quarter", "Q3")])
    .await?;
```

<!-- `Attachment::from_path` streams a file from disk, resolving relative paths against your application's base path. `Attachment::from_data(bytes, "avatar.png")` sends in-memory bytes under the given filename. Content types are inferred from the filename unless you override the filename or MIME type using `named` and `mime`: -->
`Attachment::from_path`는 디스크 파일을 스트리밍하며 상대 경로를 애플리케이션 기본 경로 기준으로 해석합니다. `Attachment::from_data(bytes, "avatar.png")`는 지정한 파일명으로 메모리의 바이트를 전송합니다. `named`와 `mime`으로 이름이나 MIME 타입을 재정의하지 않으면 콘텐츠 타입은 파일명에서 추론합니다.

```rust
Attachment::from_path("storage/app/exports/1234.tmp")
    .named("export.csv")
    .mime("text/csv")
```

<!-- You can also forward an incoming `UploadedFile` directly from a handler: -->
들어온 `UploadedFile`을 핸들러에서 직접 전달할 수도 있습니다.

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
Laravel이 요청 완료 후 임시 업로드를 정리하므로([cleans up temporary uploads](requests.md#keeping-uploaded-files)), 큐 잡이나 백그라운드 태스크 대신 요청 핸들러 자체에서 업로드 파일을 전달하세요.

<a name="headers"></a>
<!-- ### Headers -->
### Headers

<!-- Add individual headers with `header` or multiple headers at once with `headers`. Setting a header replaces any earlier header of the same name: -->
단일 헤더는 `header`로, 여러 헤더는 `headers`로 추가하세요. 같은 이름의 기존 헤더는 대체됩니다.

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
`accept`나 축약형 `accept_json`으로 `Accept` 헤더를 설정하세요.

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
보내는 요청에 bearer 토큰이나 HTTP 기본 인증을 사용할 수 있습니다. `Authorization` 헤더(`Authorization: Bearer <token>`)에 bearer 토큰을 첨부하려면 `token` 메서드를 사용하세요.

```rust
use laravel::http::client;

let response = client::get("https://api.github.com/user")
    .token("your-token")
    .await?;
```

<!-- You may specify HTTP basic authentication credentials using the `basic_auth` method, which Base64-encodes the username and password into an `Authorization: Basic` header: -->
`basic_auth` 메서드로 HTTP 기본 인증 자격 증명을 지정할 수 있습니다. 사용자명과 비밀번호를 Base64로 인코딩해 `Authorization: Basic` 헤더에 넣습니다.

```rust
use laravel::http::client;

let response = client::get("https://example.com/user")
    .basic_auth("taylor@laravel.com", "secret")
    .await?;
```

<!-- For APIs that expect a custom authentication scheme or an API key header, pass the header directly with `header`: -->
사용자 정의 인증 방식이나 API 키 헤더가 필요한 API에는 `header`로 직접 헤더를 전달하세요.

```rust
use laravel::http::client;

let response = client::get("https://api.example.com/events")
    .header("x-api-key", "your-api-key")
    .await?;
```

<!-- Some services put a secret directly in the URL path, such as Discord or Slack incoming webhooks. Call `redact_url` so traces, debug logs, debug output, and error messages keep only the URL's scheme and host (such as `https://discord.com`) instead of recording the path: -->
Discord 또는 Slack 수신 웹훅처럼 일부 서비스는 URL 경로에 비밀 정보를 직접 포함합니다. 추적 정보, 디버그 로그, 디버그 출력 및 오류 메시지에 경로를 기록하는 대신 URL의 스킴과 호스트(예: `https://discord.com`)만 남기도록 `redact_url`를 호출합니다:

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
운영 애플리케이션에서는 API 키와 토큰을 [custom config section](configuration.md#your-own-config-sections)에 저장하고 해당 섹션을 핸들러 또는 서비스에 주입하여 소스 코드에 포함되지 않도록 합니다:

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
Laravel은 `Authorization`, `Proxy-Authorization`, `Cookie` 헤더 값을 민감한 정보로 자동 표시해 디버그 출력에서 가립니다.

<a name="base-urls-and-reusable-requests"></a>
<!-- ### Base URLs and reusable requests -->
### Base URLs and reusable requests

<!-- When calling the same API from multiple places, build a reusable `PendingRequest` template with `client::base_url`. Configure shared headers, tokens, and error handling once, then call `get`, `post`, and other verb methods with relative paths: -->
여러 곳에서 같은 API를 호출한다면 `client::base_url`로 재사용 가능한 `PendingRequest` 템플릿을 만드세요. 공통 헤더, 토큰, 오류 처리를 한 번 설정한 뒤 상대 경로로 `get`, `post` 등 HTTP 메서드를 호출하세요.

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
`../admin` 같은 값이 대상 경로를 바꿀 수 있으므로 `format!`으로 사용자 입력을 URL에 삽입하지 마세요. `{name}` 자리 표시자와 `url_parameters`를 사용하면 각 파라미터를 단일 경로 세그먼트로 퍼센트 인코딩합니다.

```rust
use laravel::http::client;

client::get("https://api.github.com/repos/{owner}/{repo}")
    .url_parameters([("owner", "laravel"), ("repo", "framework")])
    .await?;
```

<!-- `url_parameters` accepts pairs or a `Serialize` struct like `query`. Use `{+name}` to expand a parameter without path-segment encoding (for example, a full base URL). -->
`url_parameters`는 쌍 또는 `query`와 같은 `Serialize` 구조체를 받습니다. 경로 세그먼트 인코딩 없이 매개변수를 확장하려면 `{+name}`를 사용하세요(예: 전체 기본 URL).

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- By default, requests wait up to 30 seconds for the full response and 10 seconds to establish a connection. Override the limit on a single request with `timeout`: -->
기본적으로 전체 응답은 최대 30초, 연결 수립은 최대 10초 기다립니다. 단일 요청의 제한은 `timeout`으로 변경하세요.

```rust
use laravel::http::client;
use laravel::prelude::*;

client::get("https://example.com").timeout(3.seconds()).await?;
```

<!-- A timed-out request returns `Error::Connection` where `error.is_timeout()` is `true`. To change defaults application-wide, [configure the client](#configuring-the-client). -->
시간 초과 요청은 `error.is_timeout()`이 `true`인 `Error::Connection`을 반환합니다. 애플리케이션 전체 기본값은 [configure the client](#configuring-the-client)를 참고해 설정하세요.

<a name="retries"></a>
<!-- ### Retries -->
### Retries

<!-- If you would like the HTTP client to automatically retry a request when a connection or non-2xx error occurs, use the `retry` method. Pass the maximum number of attempts along with either a fixed delay or a `Backoff::exponential` delay between attempts: -->
연결 오류나 2xx가 아닌 오류에서 자동 재시도하려면 `retry`를 사용하세요. 최대 시도 횟수와 시도 간 고정 지연 또는 `Backoff::exponential` 지연을 전달합니다.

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
모든 시도가 실패하면 마지막 시도의 오류를 반환합니다.

<!-- When a `429` or `503` response includes a `Retry-After` header (either seconds or an HTTP date), Laravel waits at least that long before retrying, provided the wait fits within the request's [timeout](#timeouts) or `total_timeout`. If the requested delay exceeds the remaining budget, the client stops retrying immediately and returns the error so you can handle it or re-queue the work. -->
`429`나 `503` 응답에 `Retry-After` 헤더(초 또는 HTTP 날짜)가 있으면, 요청의 [timeout](#timeouts)이나 `total_timeout` 안에 들어가는 한 최소한 그 시간만큼 기다립니다. 필요한 지연이 남은 시간을 넘으면 즉시 재시도를 중단하고 오류를 반환하므로 직접 처리하거나 잡을 다시 큐에 넣을 수 있습니다.

<!-- Because each attempt uses its own [timeout](#timeouts), multiple retries can exceed your handler's latency budget. Use `total_timeout` to cap the combined duration of all attempts and backoff delays: -->
각 시도에는 자체 [timeout](#timeouts)이 적용되므로 여러 번 재시도하면 핸들러의 지연 한도를 넘을 수 있습니다. 모든 시도와 백오프 지연의 합계를 제한하려면 `total_timeout`을 사용하세요.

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
`total_timeout(5.seconds())`이면 각 시도가 2초로 제한돼도 남은 시간이 3초일 때 3초짜리 `Retry-After`를 따릅니다. 24시간짜리 `Retry-After`는 즉시 실패합니다.

<!-- To retry only specific errors, pass a predicate to `retry_when` (attempts are 1-indexed): -->
특정 오류만 재시도하려면 `retry_when`에 조건 함수를 전달하세요(시도 번호는 1부터 시작).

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
> 재시도하면 동일한 HTTP 요청을 다시 전송합니다. 멱등 연산이나 멱등성 키로 보호된 요청만 재시도하세요.

<a name="error-handling"></a>
<!-- ### Error handling -->
### Error handling

<!-- By default, 4xx and 5xx responses return `Ok(response)`. Call `ensure_successful` to convert any non-2xx status into `Error::Status`: -->
기본적으로 4xx와 5xx 응답은 `Ok(response)`를 반환합니다. `ensure_successful`을 호출하면 2xx가 아닌 상태를 `Error::Status`로 변환합니다.

```rust
use laravel::http::client;

let user: serde_json::Value = client::get("https://api.github.com/users/taylorotwell")
    .ensure_successful()
    .await?
    .json()?;
```

<!-- You may also call `response.ensure_successful()?` after inspecting a response. -->
응답을 조사한 뒤 `response.ensure_successful()?`를 호출할 수도 있습니다.

<!-- `client::Error` classifies failures into four variants: -->
`client::Error`는 실패를 네 가지 변형으로 구분합니다.

<!--
| Variant | Cause |
| --- | --- |
| `Error::Connection` | No response arrived (unreachable host, TLS failure, or timeout). |
| `Error::Status` | Non-2xx status returned with `ensure_successful` or `retry`. Call `error.response()` to inspect it. |
| `Error::Decode` | `json()` could not deserialize the body into the target type. |
| `Error::Invalid` | Request could not be constructed (invalid URL or header). |
-->
| 변형 | 원인 |
| --- | --- |
| `Error::Connection` | 응답이 도착하지 않았습니다(호스트에 연결할 수 없음, TLS 실패 또는 시간 초과). |
| `Error::Status` | `ensure_successful` 또는 `retry`에서 2xx가 아닌 상태가 반환되었습니다. `error.response()`를 호출하여 확인하세요. |
| `Error::Decode` | `json()`이(가) 본문을 대상 타입으로 역직렬화하지 못했습니다. |
| `Error::Invalid` | 요청을 구성할 수 없습니다(잘못된 URL 또는 헤더). |

<!-- Match on `client::Error` to handle specific failure cases: -->
특정 실패를 처리하려면 `client::Error`를 패턴 매칭하세요.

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
`?`로 `laravel::Error`로 변환해 핸들러에서 반환하면 Laravel은 실패를 보고하고([reports](errors.md)) `500`으로 응답하며 URL과 응답 본문의 앞부분을 기록합니다.

```text
the HTTP request to https://api.example.com/users returned 404 Not Found: {"message":"Not found"}
```

<a name="concurrent-requests"></a>
<!-- ## Concurrent requests -->
## Concurrent requests

<!-- When you need responses from multiple independent endpoints, send them concurrently with [`task::try_join!`](tasks.md#concurrent-operations) by calling `.send()` to obtain each request's future: -->
독립적인 여러 엔드포인트의 응답이 필요하면 `.send()`로 각 요청의 future를 얻고 [`task::try_join!`](tasks.md#concurrent-operations)으로 동시에 보내세요.

```rust
use laravel::http::client;
use laravel::task;

let (repository, release) = task::try_join!(
    client::get("https://api.github.com/repos/laravel/framework").send(),
    client::get("https://api.github.com/repos/laravel/framework/releases/latest").send(),
)?;
```

<!-- To bound concurrency across many requests, wrap them in a stream with `.buffered(limit)`, which preserves input order: -->
많은 요청의 동시 실행 수를 제한하려면 입력 순서를 유지하는 `.buffered(limit)` 스트림으로 감싸세요.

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
대용량 다운로드나 스트리밍 API(예: AI 채팅 완성)의 경우, 전체 본문이 메모리에 로드될 때까지 기다리는 대신 `stream()`을 호출하세요. `stream()`은 응답 헤더가 도착하는 즉시 `StreamedResponse`로 완료됩니다.

<!-- Call `chunks()` to iterate over the response body one chunk of bytes at a time: -->
`chunks()`을 호출하여 응답 본문을 바이트 청크 단위로 순회하세요:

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
다운로드를 메모리에 버퍼링하지 않고 `chunks()`를 [file storage](filesystem.md#streaming-large-files)로 직접 전달할 수도 있습니다.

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
`StreamedResponse`는 `Response`와 같은 `status()`, `header()`, 상태 헬퍼를 제공합니다. 본문은 한 번 소비할 수 있으며 원시 바이트에는 `chunks()`, [server-sent events](#server-sent-events)에는 `events()`, 남은 내용을 일반 `Response`로 버퍼링하려면 `into_response()`를 사용하세요.

<!-- While streaming, the request [timeout](#timeouts) applies per chunk read rather than to the entire stream, so active long-lived streams do not time out. -->
스트리밍 중 요청 [timeout](#timeouts)은 전체 스트림이 아닌 각 청크 읽기에 적용되므로 활동 중인 장기 스트림은 시간 초과되지 않습니다.

<a name="server-sent-events"></a>
<!-- ### Server-sent events -->
### Server-sent events

<!-- Many AI and realtime APIs stream responses as [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events). Calling `events()` yields each completed event, exposing `data()` and `json()`. -->
많은 AI·실시간 API는 [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)로 응답을 스트리밍합니다. `events()`는 완성된 이벤트를 하나씩 내보내며 `data()`와 `json()`을 제공합니다.

<!-- For example, this handler proxies a streaming OpenAI completion to the browser as an [`EventStream`](responses.md#event-streams) response: -->
예를 들어 다음 핸들러는 OpenAI의 스트리밍 완성을 [`EventStream`](responses.md#event-streams) 응답으로 브라우저에 프록시합니다.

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
`laravel::http::client`의 모든 최상위 헬퍼(`client::get`, `client::post`, `client::base_url` 등)는 애플리케이션이 관리하는 하나의 공유 `Client`로 요청을 보냅니다. 하나의 `Client`를 공유하면 애플리케이션 전체에서 풀링된 TCP·TLS 연결, 기본 타임아웃, 요청 훅을 재사용할 수 있습니다.

<!-- Out of the box, the shared client uses the following defaults: -->
공유 클라이언트는 다음 기본값을 사용합니다.

<!--
| Setting | Default |
| --- | --- |
| `timeout` | 30 seconds |
| `connect_timeout` | 10 seconds |
| `user_agent` | `Laravel-Rust/<version>` |
-->
| 설정 | 기본값 |
| --- | --- |
| `timeout` | 30초 |
| `connect_timeout` | 10초 |
| `user_agent` | `Laravel-Rust/<version>` |

<!-- To customize these defaults across your entire application, construct a `Client` and register it with `app.instance` inside `.with_services` in `src/app.rs`: -->
애플리케이션 전체의 기본값을 변경하려면 `Client`를 만들어 `src/app.rs`의 `.with_services` 안에서 `app.instance`로 등록하세요.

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
지연 생성하는 `singleton` 대신 `app.instance`로 등록하면 애플리케이션 부팅 중 다른 서비스가 HTTP 요청을 보낼 때 이미 클라이언트를 사용할 수 있습니다.

<!-- Lifecycle hooks let you inspect or transform every outgoing request and response passing through a client. `before_sending` hooks run in the order they were registered before each request is dispatched, and `after_response` hooks observe every response that comes back, including each retry attempt and faked responses in tests. -->
생명주기 훅으로 클라이언트를 통과하는 모든 요청과 응답을 조사하거나 변환할 수 있습니다. `before_sending` 훅은 요청 전송 전에 등록 순서대로 실행됩니다. `after_response` 훅은 재시도마다의 응답과 테스트의 fake 응답을 포함해 돌아오는 모든 응답을 관찰합니다.

<!-- If a `before_sending` hook should only apply to a specific API, inspect `request.url()` before modifying the request: -->
`before_sending` 훅을 특정 API에만 적용하려면 수정 전에 `request.url()`을 확인하세요.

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
사용자 정의 CA 인증서, 상호 TLS, HTTP 프록시, 리디렉션 정책 등 기반 `reqwest` 전송 계층을 직접 설정하려면 `configure_transport`에 클로저를 전달하세요. 클로저는 reqwest의 `ClientBuilder`를 받아 설정된 빌더를 반환합니다.

<!-- Import reqwest types from `laravel::http::client::reqwest` so your code always matches the version of reqwest bundled with Laravel: -->
Laravel에 포함된 reqwest 버전과 항상 일치하도록 `laravel::http::client::reqwest`에서 타입을 가져오세요.

```rust
use laravel::http::client::{Client, reqwest};

let client = Client::new().configure_transport(|transport| {
    transport.redirect(reqwest::redirect::Policy::none())
});
```

<!-- You may also call `configure_transport` on an individual request instead of the shared `Client`. Doing so creates an isolated connection pool for that request without affecting any other requests in your application. -->
공유 `Client` 대신 개별 요청에서 `configure_transport`를 호출할 수도 있습니다. 해당 요청만의 연결 풀을 만들어 다른 요청에 영향을 주지 않습니다.

<a name="dedicated-clients"></a>
<!-- ### Dedicated clients -->
### Dedicated clients

<!-- Sometimes a single third-party integration needs its own `User-Agent`, stricter timeouts, custom TLS certificates, or a different redirect policy that you do not want applied to every outgoing request. In those cases, you can construct a dedicated `Client` and call `get`, `post`, `base_url`, and other request methods directly on it. -->
특정 외부 서비스 연동만 자체 `User-Agent`, 더 엄격한 타임아웃, 사용자 정의 TLS 인증서, 별도 리디렉션 정책이 필요할 수 있습니다. 이때 전용 `Client`를 만들어 `get`, `post`, `base_url` 등 요청 메서드를 직접 호출할 수 있습니다.

<!-- Because each `Client` maintains its own connection pool, avoid constructing a new one inside every request handler. Instead, wrap the dedicated `Client` in a [service](container.md), register it once in `src/app.rs`, and inject it wherever it is needed: -->
각 `Client`는 자체 연결 풀을 유지하므로 요청 핸들러마다 새로 만들지 마세요. 전용 `Client`를 [service](container.md)로 감싸 `src/app.rs`에 한 번 등록하고 필요한 곳에 주입하세요.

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
`src/app.rs`에 서비스를 등록한 뒤 핸들러에서 `Inject`로 해결하세요.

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
전용 `Client`로 보내는 요청도 [tests](#testing)에서 `client::fake()`가 자동으로 가로챕니다.

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- The HTTP client emits a `debug` log entry on the `laravel::http::client` target for every outgoing request, recording the method, URL, status, and `duration_ms` (or failure reason). Enable it with `LOG_LEVEL=info,laravel::http::client=debug`. Credentials and query strings are automatically stripped from logged URLs and error messages so API keys are never leaked. -->
HTTP 클라이언트는 각 요청에 대해 `laravel::http::client` 대상에 `debug` 로그를 남겨 메서드, URL, 상태, `duration_ms` 또는 실패 이유를 기록합니다. `LOG_LEVEL=info,laravel::http::client=debug`로 활성화하세요. 로그 URL과 오류 메시지에서는 자격 증명과 쿼리 문자열을 자동 제거해 API 키가 유출되지 않도록 합니다.

<!-- When [distributed tracing](tracing.md#traces-across-services) is enabled, each attempt of a request creates a span of its own and sends its own W3C `traceparent` header, so a retried request shows one span per attempt. -->
[distributed tracing](tracing.md#traces-across-services)이 활성화되면 각 시도마다 자체 span을 만들고 W3C `traceparent` 헤더를 보내므로 재시도 요청에는 시도별 span이 표시됩니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<a name="faking-responses"></a>
<!-- ### Faking responses -->
### Faking responses

<!-- Call `client::fake()` in your tests to intercept outgoing requests and return fake responses without touching the network. By default, every request receives an empty `200` response: -->
테스트에서 `client::fake()`를 호출하면 네트워크에 접근하지 않고 요청을 가로채 fake 응답을 반환합니다. 기본적으로 모든 요청은 빈 `200` 응답을 받습니다.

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
애플리케이션을 실행해 보는 동안 반환된 fake 핸들을 유지하세요. 핸들을 버리면 실제 네트워크 요청이 복원됩니다. 각 테스트의 fake는 자체 애플리케이션에 격리되므로 동시 테스트가 간섭하지 않습니다.

<!-- Pass URL patterns to `.with(..)` to return custom responses. Patterns match anywhere in the URL and support `*` wildcards, matching in registration order. Responses can be status codes, strings, JSON values, or `client::response()` builders: -->
사용자 정의 응답을 반환하려면 `.with(..)`에 URL 패턴을 전달하세요. URL의 어느 위치에서나 일치하며 `*` 와일드카드를 지원하고 등록 순서대로 매칭합니다. 응답에는 상태 코드, 문자열, JSON 값, `client::response()` 빌더를 사용할 수 있습니다.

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
`Error::Connection`을 반환하는 `client::failed_connection()`으로 네트워크 실패를 모의하세요.

```rust
let http = client::fake().with("api.github.com/*", client::failed_connection());
```

<!-- Faked requests still execute client hooks and retry logic, without sleeping between retries. -->
fake 요청도 클라이언트 훅과 재시도 로직을 실행하지만 재시도 사이에 대기하지 않습니다.

<!--
> [!NOTE]
> `client::fake()` intercepts requests sent through `laravel::http::client`. Third-party SDKs that create their own internal HTTP client bypass this fake.
-->
> [!NOTE]
> `client::fake()`은 `laravel::http::client`를 통해 전송되는 요청을 가로챕니다. 자체 내부 HTTP 클라이언트를 생성하는 서드파티 SDK는 이 가짜 응답 처리를 우회합니다.

<a name="response-sequences"></a>
<!-- ### Response sequences -->
### Response sequences

<!-- Return a sequence of different responses for the same URL pattern using `client::sequence()`, which is useful for testing retries: -->
`client::sequence()`로 같은 URL 패턴에 서로 다른 응답을 순서대로 반환하면 재시도 테스트에 유용합니다.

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
시퀀스를 소진하면 `when_empty`로 대체 응답을 설정하지 않은 한 이후 요청은 `Error::Invalid`로 실패합니다. `push`와 마찬가지로 `when_empty`는 상태 코드, 문자열, JSON 값, `client::response()` 빌더, `client::failed_connection()`, [callback closure](#fake-callbacks) 같은 모든 fake 응답 값을 받습니다.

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
들어온 요청에 따라 fake 응답이 달라지면 `with`에 클로저를 전달하세요. `&Request`를 받고 상태 코드, 문자열, JSON 값, `client::response()` 빌더 중 어떤 fake 응답이든 반환할 수 있습니다.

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
콜백에서 어설션에 쓰는 것과 같은 [`Request` methods](#inspecting-requests)로 요청의 모든 부분을 조사할 수 있습니다.

<a name="faking-streamed-responses"></a>
<!-- ### Faking streamed responses -->
### Faking streamed responses

<!-- When code calls `stream()`, fake response bodies arrive line by line. For example, this test fakes an OpenAI server-sent events stream for the [chat handler](#server-sent-events): -->
코드가 `stream()`을 호출하면 fake 본문이 줄 단위로 도착합니다. 다음 테스트는 [chat handler](#server-sent-events)용 OpenAI server-sent events 스트림을 모의합니다.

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
fake는 활성화 중 재시도를 포함한 모든 요청을 기록합니다. `assert_sent`로 하나 이상의 기록이 조건에 일치하는지 검증하세요.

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
`Request`는 `assert_sent` 조건 함수와 [fake callbacks](#fake-callbacks) 모두에서 전체 요청을 제공합니다.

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
| 메서드 | 설명 |
| --- | --- |
| `method()` | HTTP `Method`(`GET`, `POST` 등) |
| `url()` | 기본 URL과 쿼리 문자열을 포함한 완전히 해석된 URL |
| `header(name)` | 헤더의 텍스트 값을 `Option<&str>`로 반환 |
| `has_header(name, value)` | 헤더가 지정된 값으로 전송되었는지 여부 |
| `headers()` | 모든 발신 헤더를 `HeaderMap` 형식으로 반환 |
| `body()` | 원시 본문 바이트(`&[u8]`) |
| `data()` | `serde_json::Value` 형식으로 파싱된 JSON, 폼 또는 멀티파트 텍스트 필드 |
| `json::<T>()` | JSON 본문을 타입이 지정된 구조체로 역직렬화합니다 |
| `files()` | 첨부된 멀티파트 파일(`&[SentFile]`) |
| `has_file(name, file_name)` | 지정된 필드와 파일 이름으로 멀티파트 파일이 첨부되었는지 여부 |

<!-- For example, check multipart uploads with `has_file`: -->
예를 들어 `has_file`로 멀티파트 업로드를 확인하세요.

```rust
http.assert_sent(|request| request.has_file("report", "q3.pdf"));
```

<!-- For custom assertions, `sent()` returns all recorded requests and `recorded()` returns `(Request, Response)` pairs: -->
사용자 정의 어설션에는 모든 요청을 반환하는 `sent()`와 `(Request, Response)` 쌍을 반환하는 `recorded()`를 사용하세요.

```rust
let [(request, response)] = http.recorded().try_into().unwrap();

assert_eq!(response.status(), 500);
```

<a name="stray-requests"></a>
<!-- ### Stray requests -->
### Stray requests

<!-- Unmatched requests receive an empty `200` by default. Call `prevent_stray_requests` to fail any unexpected request with `Error::Invalid`: -->
일치하지 않는 요청은 기본적으로 빈 `200`을 받습니다. `prevent_stray_requests`를 호출하면 예상 밖의 요청을 `Error::Invalid`로 실패시킵니다.

```rust
use serde_json::json;

let http = client::fake()
    .with("api.github.com/*", json!({ "login": "taylorotwell" }))
    .prevent_stray_requests();
```

<!-- To allow specific live hosts (for example, a local test server) while still blocking all other stray requests, use `allow_stray_requests`: -->
다른 모든 의도치 않은 요청은 계속 차단하면서 특정 실제 호스트(예: 로컬 테스트 서버)를 허용하려면 `allow_stray_requests`을 사용하세요:

```rust
use serde_json::json;

let http = client::fake()
    .with("api.github.com/*", json!({ "login": "taylorotwell" }))
    .allow_stray_requests(["http://127.0.0.1:5000/*"]);
```
