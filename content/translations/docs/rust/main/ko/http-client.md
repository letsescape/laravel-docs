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
대부분의 애플리케이션은 사용자의 GitHub 프로필을 가져오거나, 결제 서비스 제공업체를 통해 카드 결제를 처리하거나, 고객의 웹훅으로 데이터를 전송하기 위해 다른 서비스의 API를 호출합니다. Laravel의 HTTP 클라이언트는 모든 요청에 타임아웃을 설정하고, 지정한 경우 요청을 재시도하며, 실패를 `?`로 반환할 수 있는 오류로 변환합니다. 테스트에서는 모든 응답을 가짜로 만들어 테스트 모음이 네트워크에 전혀 접근하지 않도록 할 수 있습니다.

<!-- The client is in the `laravel::http::client` module, and is built on [reqwest](https://docs.rs/reqwest). -->
클라이언트는 `laravel::http::client` 모듈에 있으며, [reqwest](https://docs.rs/reqwest)를 기반으로 만들어졌습니다.

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- To make a request, start it with `get`, `post`, `put`, `patch`, `delete`, or `head`, chain any options, and await it: -->
요청을 보내려면 `get`, `post`, `put`, `patch`, `delete` 또는 `head`로 시작하고, 필요한 옵션을 체이닝한 다음 await합니다:

```rust
use laravel::http::client;

let response = client::get("https://example.com/users").await?;
```

<!-- Awaiting sends the request and reads the whole response. You get the response back whatever its status, so a `404` isn't an error. The `?` fails only when the request couldn't be sent or never got a response. [Error handling](#error-handling) shows how to treat a failed status as an error. -->
await하면 요청을 보내고 응답 전체를 읽습니다. 상태와 관계없이 응답을 받으므로 `404`는 오류가 아닙니다. `?`는 요청을 보내지 못했거나 응답을 전혀 받지 못했을 때만 실패합니다. [Error handling](#error-handling)에서는 실패 상태를 오류로 처리하는 방법을 설명합니다.

<!-- You may send requests anywhere your application's code runs, such as handlers, commands, jobs, and listeners. In a task you start yourself, start it with [`laravel::task::spawn`](tasks.md#spawned-tasks) rather than `tokio::spawn`, so that the request can find your application's client. Without it, the request panics. -->
핸들러, 명령어, 작업, 리스너 등 애플리케이션 코드가 실행되는 곳이라면 어디서든 요청을 보낼 수 있습니다. 직접 시작하는 태스크에서는 요청이 애플리케이션의 클라이언트를 찾을 수 있도록 `tokio::spawn` 대신 [`laravel::task::spawn`](tasks.md#spawned-tasks)로 태스크를 시작하세요. 이를 사용하지 않으면 요청에서 패닉이 발생합니다.

<a name="responses"></a>
<!-- ### Responses -->
### Responses

<!-- A `Response` has these methods for inspecting it: -->
`Response`에는 내용을 확인할 수 있는 다음 메서드가 있습니다:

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
| 메서드 | 반환값 |
| --- | --- |
| `status()` | `response.status() == 404`에서처럼 숫자와 비교할 수 있는 `StatusCode` |
| `successful()` | 상태 코드가 2xx인지 여부 |
| `redirect()` | 상태가 3xx인지 여부 |
| `failed()` | 상태가 4xx 또는 5xx인지 여부 |
| `client_error()`, `server_error()` | 상태 코드가 4xx 또는 5xx인지 여부 |
| `header("x-name")` | `Option<&str>` 형식의 헤더 값 |
| `headers()` | 모든 헤더를 `&HeaderMap` 형식으로 반환 |
| `url()` | 리디렉션을 거친 후의 URL |
| `bytes()`, `text()` | `&Bytes` 또는 텍스트 형식의 본문 |
| `json::<T>()` | JSON으로 디코딩된 본문(`Result<T, Error>` 형식) |

<!-- The client has already read the body, so `json` and `text` don't need an `.await`. You may decode JSON into a type of your own, or into a `serde_json::Value` when you need only a field or two: -->
클라이언트가 이미 본문을 읽었으므로 `json` 및 `text`에는 `.await`가 필요하지 않습니다. JSON을 직접 정의한 타입으로 디코딩하거나, 필드 한두 개만 필요한 경우 `serde_json::Value`로 디코딩할 수 있습니다:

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
JSON 본문을 보내려면 Serde가 직렬화할 수 있는 모든 값을 받는 `json`을 사용하세요:

```rust
use laravel::http::client;

client::post("https://example.com/users")
    .json(json!({ "name": "Steve", "role": "Network Administrator" }))
    .await?;
```

<!-- To add query parameters, pass `query` a list of pairs, or a struct that derives `Serialize`. The client leaves out a struct's `None` fields: -->
쿼리 매개변수를 추가하려면 `query`에 쌍의 목록이나 `Serialize`를 파생하는 구조체를 전달하세요. 클라이언트는 구조체의 `None` 필드를 제외합니다:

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
목록의 쌍은 모두 같은 타입이어야 하므로 `("page", 2)`과 `("name", "Taylor")`을 같은 목록에 넣을 수 없습니다. 호출할 때마다 매개변수가 추가되므로, 대신 각각에 대해 `query`를 한 번씩 호출하세요: `.query([("name", "Taylor")]).query([("page", 2)])`.

<!-- To send a form instead of JSON, use `form`, which takes the same pairs and structs. For a raw body of any content type, use `body`. To send a file from disk without reading it into memory, use `body_file`: -->
JSON 대신 폼을 보내려면 동일한 쌍과 구조체를 받는 `form`을 사용하세요. 콘텐츠 타입에 관계없이 원시 본문을 보내려면 `body`를 사용하세요. 디스크의 파일을 메모리로 읽어 들이지 않고 보내려면 `body_file`을 사용하세요:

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
파일을 멀티파트 폼으로 업로드하려면 `attach`에 폼 필드 이름과 `Attachment`를 전달하세요. 클라이언트는 모든 `form` 필드를 파일과 함께 보냅니다:

```rust
use laravel::http::client::{self, Attachment};

client::post("https://example.com/reports")
    .attach("report", Attachment::from_path("storage/app/reports/q3.pdf"))
    .form([("quarter", "Q3")])
    .await?;
```

<!-- `Attachment::from_path` streams a file from disk, and resolves a relative path against your application's base path. `Attachment::from_data(bytes, "avatar.png")` sends contents you already have in memory, with the file name to send. The client guesses each file's content type from its name. To send another name or content type, use `named` and `mime`: -->
`Attachment::from_path`는 디스크에서 파일을 스트리밍하며, 애플리케이션의 기본 경로를 기준으로 상대 경로를 해석합니다. `Attachment::from_data(bytes, "avatar.png")`는 이미 메모리에 있는 내용을 전송할 파일 이름과 함께 보냅니다. 클라이언트는 각 파일의 이름으로 콘텐츠 타입을 추정합니다. 다른 이름이나 콘텐츠 타입으로 보내려면 `named`와 `mime`를 사용하세요:

```rust
Attachment::from_path("storage/app/exports/1234.tmp").named("export.csv").mime("text/csv")
```

<!-- To forward a file that a user uploaded, attach it as it is. This handler passes an uploaded photo on to a storage service: -->
사용자가 업로드한 파일을 전달하려면 그대로 첨부하세요. 이 핸들러는 업로드된 사진을 스토리지 서비스로 전달합니다:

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
파일은 작업이나 별도로 생성한 태스크에서 보내지 말고, 파일이 포함된 요청을 처리하는 동안 보내세요. 해당 요청이 완료되면 Laravel이 [deletes uploads](requests.md#keeping-uploaded-files)하기 때문입니다.

<a name="headers"></a>
<!-- ### Headers -->
### Headers

<!-- To add a header, use `header`. To add several at once, use `headers`. Each header replaces any earlier header with the same name: -->
헤더를 추가하려면 `header`를 사용하세요. 여러 헤더를 한 번에 추가하려면 `headers`를 사용하세요. 각 헤더는 이름이 같은 기존 헤더를 대체합니다:

```rust
use laravel::http::client;

client::post("https://example.com/users")
    .headers([("x-tenant", "acme"), ("x-locale", "en")])
    .header("idempotency-key", "user-1234")
    .json(json!({ "name": "Taylor" }))
    .await?;
```

<!-- To say what content type you expect back, use `accept`, or `accept_json` for JSON: -->
응답으로 받을 콘텐츠 유형을 지정하려면 `accept`를 사용하고, JSON의 경우 `accept_json`를 사용하세요:

```rust
client::get("https://example.com/users").accept_json().await?;
```

<a name="authentication"></a>
<!-- ### Authentication -->
### Authentication

<!-- Most APIs ask for a key or a token with each request. Keep these out of your code, in [a config section of your own](configuration.md#your-own-config-sections). This section reads a GitHub token from the `GITHUB_TOKEN` environment variable: -->
대부분의 API는 요청마다 키나 토큰을 요구합니다. 이러한 값은 코드에 넣지 말고 [a config section of your own](configuration.md#your-own-config-sections)에 보관하세요. 이 섹션에서는 `GITHUB_TOKEN` 환경 변수에서 GitHub 토큰을 읽습니다:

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
Bearer 토큰을 보내려면 `token`를 사용하세요. 이 핸들러는 섹션을 인수로 받아 해당 섹션의 토큰을 GitHub에 보냅니다:

```rust
use laravel::config::Section;
use laravel::http::client;

pub async fn show(github: Section<GitHub>) -> laravel::Result<String> {
    let response = client::get("https://api.github.com/user").token(&github.token).await?;

    Ok(response.text().into_owned())
}
```

<!-- For HTTP basic authentication, use `basic_auth`: -->
HTTP 기본 인증에는 `basic_auth`를 사용하세요:

```rust
client::get("https://example.com/user")
    .basic_auth("taylor@laravel.com", "secret")
    .await?;
```

<a name="base-urls-and-reusable-requests"></a>
<!-- ### Base URLs and reusable requests -->
### Base URLs and reusable requests

<!-- When you call the same API from several places, configure it once. A request without a URL is a template. Set its base URL, token, and other options, then start each request from it with a verb. The client resolves relative URLs against the base URL: -->
여러 곳에서 같은 API를 호출한다면 한 번만 설정하세요. URL이 없는 요청은 템플릿입니다. 기본 URL, 토큰 및 기타 옵션을 설정한 다음, HTTP 메서드를 사용해 이 템플릿에서 각 요청을 시작하세요. 클라이언트는 기본 URL을 기준으로 상대 URL을 해석합니다:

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
API에 전용 메서드를 제공하려면 [services](container.md) 중 하나에 템플릿을 보관하세요. `client::fake()`는 [tests](#testing)에서도 해당 템플릿의 요청에 계속 응답합니다.

<a name="url-parameters"></a>
<!-- ### URL parameters -->
### URL parameters

<!-- Don't build a URL from user input with `format!`, because a value such as `../admin` changes the path you request. Write `{name}` placeholders in the URL instead, and give their values to `url_parameters`. The client encodes each value as a single path segment: -->
`format!`를 사용해 사용자 입력으로 URL을 만들지 마세요. `../admin` 같은 값은 요청하는 경로를 바꾸기 때문입니다. 대신 URL에 `{name}` 자리 표시자를 작성하고 그 값을 `url_parameters`에 전달하세요. 클라이언트는 각 값을 단일 경로 세그먼트로 인코딩합니다:

```rust
use laravel::http::client;

client::get("https://api.github.com/repos/{owner}/{repo}")
    .url_parameters([("owner", "laravel"), ("repo", "framework")])
    .await?;
```

<!-- `url_parameters` takes pairs or a struct, as `query` does. To insert a value without encoding it, such as a whole base URL, write `{+name}`. -->
`url_parameters`는 `query`처럼 쌍 또는 구조체를 받습니다. 전체 기본 URL처럼 인코딩하지 않고 값을 삽입하려면 `{+name}`를 작성하세요.

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- By default, a request waits up to 30 seconds for its whole response, and up to 10 seconds to connect. To change one request's limit, use `timeout`: -->
기본적으로 요청은 전체 응답을 받기까지 최대 30초, 연결하기까지 최대 10초를 기다립니다. 개별 요청의 제한을 변경하려면 `timeout`를 사용하세요:

```rust
use laravel::http::client;
use laravel::prelude::*;

client::get("https://example.com").timeout(3.seconds()).await?;
```

<!-- A request that times out returns an `Error::Connection`, whose `is_timeout()` method returns `true`. To change either default for every request, [configure the client](#configuring-the-client). -->
시간이 초과된 요청은 `Error::Connection`를 반환하며, 이 값의 `is_timeout()` 메서드는 `true`를 반환합니다. 모든 요청에 대해 두 기본값 중 하나를 변경하려면 [configure the client](#configuring-the-client).

<a name="retries"></a>
<!-- ### Retries -->
### Retries

<!-- Services sometimes fail for a moment, such as during a deploy or under heavy load, and the same request succeeds a second later. To try a request again when it can't connect, or when it gets a status outside `2xx`, use `retry`. Give it the number of attempts to make, and how long to wait between them: -->
서비스는 배포 중이거나 부하가 높을 때처럼 일시적으로 실패하기도 하며, 같은 요청이 1초 후에는 성공하기도 합니다. 연결할 수 없거나 `2xx` 범위 밖의 상태를 받았을 때 요청을 다시 시도하려면 `retry`를 사용하세요. 시도 횟수와 시도 사이의 대기 시간을 전달하세요:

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
모든 시도가 실패하면 요청은 마지막 시도의 오류를 반환합니다.

<!-- A rate-limited or overloaded service often says when to come back. When a `429` or `503` response has a `Retry-After` header, the client waits at least that long before the next attempt, whether the header gives a number of seconds or a date. The client waits only when the wait fits: within the request's [timeout](#timeouts), or, with a `total_timeout`, before the total time runs out. Otherwise it stops retrying and returns that response's error, so you may read the header and try again later, such as from a queued job. A request without a timeout never waits longer than its backoff would. -->
요청 빈도가 제한되거나 과부하 상태인 서비스는 다시 요청할 시점을 알려 주는 경우가 많습니다. `429` 또는 `503` 응답에 `Retry-After` 헤더가 있으면, 헤더가 초 단위 시간과 날짜 중 어느 것을 지정하든 클라이언트는 다음 시도 전에 최소한 그만큼 기다립니다. 클라이언트는 대기 시간이 요청의 [timeout](#timeouts) 이내에 들어가거나, `total_timeout`가 있을 경우 전체 시간이 소진되기 전에 대기를 마칠 수 있을 때만 기다립니다. 그렇지 않으면 재시도를 중단하고 해당 응답의 오류를 반환하므로, 헤더를 읽고 나중에 큐에 등록된 작업 등에서 다시 시도할 수 있습니다. 타임아웃이 없는 요청은 백오프에 따른 대기 시간보다 오래 기다리지 않습니다.

<!-- Each attempt has its own [timeout](#timeouts), so five attempts that each take up to 10 seconds, plus the waits between them, can keep a page waiting for over a minute. To limit the attempts and the waits together, use `total_timeout`. Each attempt then gets the time that's left when that's shorter than its timeout, and the request stops retrying when the next wait wouldn't end in time: -->
각 시도에는 자체 [timeout](#timeouts)가 있으므로, 각각 최대 10초가 걸리는 다섯 번의 시도에 시도 사이의 대기 시간까지 더해지면 페이지가 1분 넘게 기다릴 수 있습니다. 시도와 대기 시간을 함께 제한하려면 `total_timeout`를 사용하세요. 그러면 남은 시간이 각 시도의 타임아웃보다 짧을 경우 해당 시도에는 남은 시간이 할당되며, 다음 대기를 제한 시간 내에 마칠 수 없으면 요청은 재시도를 중단합니다:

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
`total_timeout(5.seconds())`을 사용하면 각 시도에 2만 허용되더라도 3초가 남아 있을 때 3초의 `Retry-After`이 적용되며, 24시간의 `Retry-After`는 즉시 오류를 반환합니다.

<!--
> [!WARNING]
> A retry sends the same request again. Retry only requests that are safe to repeat, such as a payment with an idempotency key.
-->
> [!WARNING]
> 재시도는 동일한 요청을 다시 전송합니다. 멱등성 키가 있는 결제처럼 반복해도 안전한 요청만 재시도하세요.

<!-- To choose which failures to retry, use `retry_when`. Its closure receives the failed attempt's error and the attempt's number, counting from 1. This request retries only when it can't connect: -->
재시도할 실패를 선택하려면 `retry_when`을 사용하세요. 이 클로저는 실패한 시도의 오류와 1부터 세는 시도 번호를 받습니다. 다음 요청은 연결할 수 없을 때만 재시도합니다:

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
`4xx` 또는 `5xx` 응답 자체는 오류가 아닙니다. 이러한 응답을 오류로 처리하려면 요청에서 `ensure_successful`을 호출하세요. 그러면 요청을 await할 때 `2xx` 범위를 벗어나는 모든 상태에 대해 `Error::Status`를 반환합니다:

```rust
use laravel::http::client;

let user: serde_json::Value = client::get("https://api.github.com/users/taylorotwell")
    .ensure_successful()
    .await?
    .json()?;
```

<!-- You may also call `ensure_successful()?` on a response you already have. -->
이미 받은 응답에서도 `ensure_successful()?`을 호출할 수 있습니다.

<!-- The client's `Error` tells you why a request failed: -->
클라이언트의 `Error`는 요청이 실패한 이유를 알려줍니다:

<!--
| Variant | When |
| --- | --- |
| `Error::Connection` | No response arrived, because the host couldn't be reached, TLS failed, or the request timed out |
| `Error::Status` | The status was outside `2xx`, with `ensure_successful` or `retry`. `error.response()` returns the response |
| `Error::Decode` | `json` couldn't decode the body as the type you asked for |
| `Error::Invalid` | The request couldn't be sent, such as for an invalid URL or header |
-->
| 변형 | 발생 시점 |
| --- | --- |
| `Error::Connection` | 호스트에 연결할 수 없거나, TLS가 실패하거나, 요청 시간이 초과되어 응답이 도착하지 않음 |
| `Error::Status` | 상태가 `2xx` 범위를 벗어났으며, `ensure_successful` 또는 `retry`인 경우. `error.response()`는 응답을 반환함 |
| `Error::Decode` | `json`이 본문을 요청한 타입으로 디코딩하지 못한 경우 |
| `Error::Invalid` | URL이나 헤더가 유효하지 않은 경우 등 요청을 보낼 수 없었을 때 |

<!-- To handle particular failures, match on the error: -->
특정 실패를 처리하려면 오류에 대해 패턴 매칭을 사용하세요:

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
`?`를 사용하면 오류가 `laravel::Error`로 변환됩니다. 이 오류가 핸들러에 도달하면 Laravel은 [reports](errors.md)하고 `500`로 응답합니다. 보고 내용에는 URL과 본문의 시작 부분이 포함됩니다:

```text
the HTTP request to https://api.example.com/users returned 404 Not Found: {"message":"Not found"}
```

<a name="concurrent-requests"></a>
<!-- ## Concurrent requests -->
## Concurrent requests

<!-- Sometimes you need several responses that don't depend on each other, such as a repository and its latest release. Sending them one after another makes your user wait for each in turn. Requests are futures, so you may send them at once with [`task::try_join!`](tasks.md#concurrent-operations). Call `send()` to get each request's future: -->
저장소와 최신 릴리스처럼 서로 의존하지 않는 여러 응답이 필요할 때가 있습니다. 요청을 하나씩 순서대로 보내면 사용자는 각 요청을 차례로 기다려야 합니다. 요청은 퓨처이므로 [`task::try_join!`](tasks.md#concurrent-operations)를 사용해 한꺼번에 보낼 수 있습니다. 각 요청의 퓨처를 얻으려면 `send()`를 호출하세요:

```rust
use laravel::http::client;
use laravel::task;

let (repository, release) = task::try_join!(
    client::get("https://api.github.com/repos/laravel/framework").send(),
    client::get("https://api.github.com/repos/laravel/framework/releases/latest").send(),
)?;
```

<!-- To send many requests with a limit on how many run at once, turn them into a stream and use `buffered`. The responses come back in the order of the stream: -->
동시에 실행되는 요청 수를 제한하면서 많은 요청을 보내려면 요청을 스트림으로 변환하고 `buffered`를 사용하세요. 응답은 스트림의 순서대로 반환됩니다:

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
요청을 await하면 전체 본문을 메모리로 읽어 들입니다. 대용량 다운로드나 응답을 스트리밍하는 AI 모델처럼 응답을 여러 조각으로 나누어 보내는 API의 경우에는 대신 `stream()`로 요청을 마무리하세요. 헤더가 도착하는 즉시 `StreamedResponse`를 받고, 본문은 도착하는 대로 읽습니다. 다음은 대용량 내보내기 데이터를 메모리에 전부 보관하지 않고 [`local` disk](filesystem.md)에 쓰는 예입니다:

```rust
use laravel::http::client;
use laravel::storage;
use laravel::stream::TryStreamExt;

let response = client::get("https://example.com/exports/orders.csv").ensure_successful().stream().await?;

let chunks = response.chunks().map_err(laravel::Error::from);

storage::disk("local")?.write_stream("exports/orders.csv", Box::pin(chunks)).await?;
```

<!-- `StreamedResponse` has the same `status`, `header`, and status checks as `Response`. You may read its body once, with `chunks()` for raw bytes, `events()` for [server-sent events](#server-sent-events), or `into_response()` to read the rest into an ordinary `Response`. -->
`StreamedResponse`에는 `Response`와 동일한 `status`, `header` 및 상태 확인 기능이 있습니다. 본문은 한 번 읽을 수 있으며, 원시 바이트에는 `chunks()`를, [server-sent events](#server-sent-events)에는 `events()`를 사용하거나, `into_response()`를 사용해 나머지를 일반 `Response`로 읽어 들일 수 있습니다.

<!-- When you stream, the [timeout](#timeouts) limits each wait for more of the body rather than the whole body, so a long stream that keeps sending never times out. -->
스트리밍할 때 [timeout](#timeouts)는 전체 본문을 기다리는 시간이 아니라 본문의 다음 부분을 기다리는 각각의 시간을 제한하므로, 데이터를 계속 보내는 긴 스트림은 시간 초과가 발생하지 않습니다.

<a name="server-sent-events"></a>
<!-- ### Server-sent events -->
### Server-sent events

<!-- Many AI APIs stream their replies as [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events). `events()` gives you each event once it's complete. Each event has its `data()`, and `json()` decodes the data. -->
많은 AI API는 응답을 [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)로 스트리밍합니다. `events()`는 각 이벤트가 완성되면 해당 이벤트를 제공합니다. 각 이벤트에는 `data()`가 있으며, `json()`는 데이터를 디코딩합니다.

<!-- This handler passes a reply from OpenAI on to the browser as an [`EventStream`](responses.md) response. It reads the API key from an `OpenAi` config section with a `key` field, which you define as you did the [GitHub section](#authentication): -->
이 핸들러는 OpenAI의 응답을 [`EventStream`](responses.md) 응답으로 브라우저에 전달합니다. API 키는 `key` 필드가 있는 `OpenAi` 설정 섹션에서 읽으며, 이 섹션은 [GitHub section](#authentication)을 정의했던 것과 같은 방식으로 정의합니다:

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
`client::get`, `client::post` 및 기타 모듈 함수로 시작하는 요청은 애플리케이션의 `Client`을 사용합니다. `Client`에는 요청 기본값, 각 요청을 확인하는 훅, 요청 간에 공유하는 연결이 들어 있습니다. 기본값은 대부분의 애플리케이션에 적합합니다:

<!--
| Setting | Default |
| --- | --- |
| `timeout` | 30 seconds |
| `connect_timeout` | 10 seconds |
| `user_agent` | `Laravel-Rust/` and the framework's version |
-->
| 설정 | 기본값 |
| --- | --- |
| `timeout` | 30초 |
| `connect_timeout` | 10초 |
| `user_agent` | `Laravel-Rust/` 및 프레임워크 버전 |

<!-- To change them, register your own client with `app.instance` in `src/app.rs`. It replaces the framework's client: -->
이 설정을 변경하려면 `src/app.rs`에서 `app.instance`로 직접 만든 클라이언트를 등록하세요. 이 클라이언트가 프레임워크의 클라이언트를 대체합니다:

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
다른 서비스의 팩토리에서도 요청이 작동하도록 클라이언트를 `singleton`이 아닌 `instance`로 등록하세요.

<!-- A `before_sending` hook may change every request before the client sends it, and an `after_response` hook sees every response, including each retried attempt's. To limit a hook to one API, such as a hook that adds credentials, check the request's `url()`: -->
`before_sending` 훅은 클라이언트가 전송하기 전에 모든 요청을 변경할 수 있으며, `after_response` 훅은 각 재시도의 응답을 포함한 모든 응답을 확인합니다. 자격 증명을 추가하는 훅처럼 훅을 하나의 API에만 적용하려면 요청의 `url()`를 확인하세요:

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
사설 인증 기관, 상호 TLS, 프록시, 리디렉션 정책 등의 옵션에는 `configure_transport`를 사용하세요. 이 메서드의 클로저는 reqwest의 `ClientBuilder`를 받습니다. 클라이언트의 reqwest 버전과 일치하도록 `laravel::http::client::reqwest`를 통해 reqwest의 타입을 참조하세요:

```rust
use laravel::http::client::{Client, reqwest};

Client::new().configure_transport(|transport| {
    transport.redirect(reqwest::redirect::Policy::none())
})
```

<!-- You may also call `configure_transport` on one request. That request then gets connections of its own, and the client's shared connections stay as they are. -->
개별 요청에서 `configure_transport`를 호출할 수도 있습니다. 그러면 해당 요청은 자체 연결을 사용하며, 클라이언트의 공유 연결은 그대로 유지됩니다.

<a name="dedicated-clients"></a>
<!-- ### Dedicated clients -->
### Dedicated clients

<!-- To give one integration its own settings and connections without changing the application's client, build a `Client` and start requests from it. It has the same `get`, `post`, and other methods, and its `base_url` starts a [template](#base-urls-and-reusable-requests): -->
애플리케이션의 클라이언트를 변경하지 않고 특정 연동에 고유한 설정과 연결을 제공하려면 `Client`를 만들고 여기에서 요청을 시작하세요. 이 클라이언트에는 동일한 `get`, `post` 및 기타 메서드가 있으며, 이 클라이언트의 `base_url`는 [template](#base-urls-and-reusable-requests)를 시작합니다:

```rust
use laravel::http::client::Client;

let reports = Client::new().user_agent("Acme Reports/1.0");

let response = reports.get("https://reports.example.com/monthly").await?;
```

<!-- Keep a dedicated client in one of your [services](container.md), so that its requests reuse their connections. `client::fake()` still answers its requests in your tests. -->
요청에서 연결을 재사용할 수 있도록 [services](container.md) 중 하나에 전용 클라이언트를 보관하세요. 테스트에서는 `client::fake()`가 이 클라이언트의 요청에도 계속 응답합니다.

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- Each request logs a `debug` line on the `laravel::http::client` target, with its method, URL, status, and `duration_ms`, or the reason it failed. To see these lines, set `RUST_LOG=laravel::http::client=debug`. URLs in logs and error messages leave out credentials and the query string, where API keys often appear. -->
각 요청은 `laravel::http::client` 대상에 메서드, URL, 상태 및 `duration_ms` 또는 실패 이유를 담은 `debug` 로그 한 줄을 기록합니다. 이 로그를 보려면 `RUST_LOG=laravel::http::client=debug`를 설정하세요. 로그와 오류 메시지의 URL에서는 자격 증명과 API 키가 자주 포함되는 쿼리 문자열이 제외됩니다.

<!-- When you [export traces](tracing.md#traces-across-services), each request runs in an `http_client` span and sends the W3C `traceparent` header, so that the service you call can join the trace. -->
[export traces](tracing.md#traces-across-services)하면 각 요청이 `http_client` 스팬에서 실행되고 W3C `traceparent` 헤더를 전송하므로, 호출하는 서비스가 트레이스에 참여할 수 있습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<a name="faking-responses"></a>
<a name="fake-lifetime-and-isolation"></a>
<!-- ### Faking responses -->
### Faking responses

<!-- Your tests shouldn't wait on another service, or charge a real card. `client::fake()` answers your application's requests with fake responses, and records each request for your assertions. By default, every request gets an empty `200`: -->
테스트가 다른 서비스를 기다리거나 실제 카드로 결제해서는 안 됩니다. `client::fake()`는 애플리케이션의 요청에 가짜 응답을 반환하고, 어설션에 사용할 수 있도록 각 요청을 기록합니다. 기본적으로 모든 요청은 빈 `200`을 받습니다:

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
애플리케이션을 테스트하는 동안 `client::fake()`가 반환하는 핸들을 유지하세요. 핸들을 드롭하면 요청이 다시 네트워크로 전송됩니다. 각 테스트의 가짜 응답은 해당 테스트의 애플리케이션에만 적용되므로, 동시에 실행되는 테스트끼리는 가짜 응답을 공유하지 않습니다.

<!-- To fake specific URLs, pass URL patterns to `with`. A pattern may match anywhere in the URL, and `*` matches anything. Each request gets the fake of the first pattern that matches it. A fake may be a status number, a string body, a JSON value, or a response built with `client::response()`: -->
특정 URL에 가짜 응답을 반환하려면 `with`에 URL 패턴을 전달하세요. 패턴은 URL의 어느 위치에서든 일치할 수 있으며, `*`는 무엇이든 일치시킵니다. 각 요청에는 처음으로 일치하는 패턴의 가짜 응답이 반환됩니다. 가짜 응답은 상태 코드 숫자, 문자열 본문, JSON 값 또는 `client::response()`로 만든 응답일 수 있습니다:

```rust
let http = client::fake()
    .with("api.github.com/users/*", json!({ "login": "taylorotwell", "name": "Taylor Otwell" }))
    .with("api.stripe.com/*", client::response().status(402).json(json!({ "error": "card_declined" })))
    .with("example.com/health", 503)
    .with("*", "Hello World");
```

<!-- To test what happens when a host can't be reached, use `client::failed_connection()`. Requests that match its pattern return an `Error::Connection`: -->
호스트에 연결할 수 없을 때 어떤 일이 일어나는지 테스트하려면 `client::failed_connection()`를 사용하세요. 해당 패턴과 일치하는 요청은 `Error::Connection`를 반환합니다:

```rust
let http = client::fake().with("api.github.com/*", client::failed_connection());
```

<!-- Faked requests go through the client's hooks and retries as real requests do, but don't wait between retries. -->
가짜 응답을 사용하는 요청도 실제 요청처럼 클라이언트의 훅과 재시도를 거치지만, 재시도 사이에 대기하지는 않습니다.

<!--
> [!NOTE]
> The fake answers requests sent with `laravel::http::client`. It doesn't fake libraries that make their own requests, such as an SDK with its own HTTP client. Give those libraries a fake of their own, or point them at a local server.
-->
> [!NOTE]
> 가짜 응답은 `laravel::http::client`로 전송한 요청에 응답합니다. 자체 HTTP 클라이언트를 사용하는 SDK처럼 직접 요청을 보내는 라이브러리에는 가짜 응답을 제공하지 않습니다. 이러한 라이브러리에는 별도의 가짜 응답을 제공하거나 로컬 서버로 요청을 보내도록 설정하세요.

<a name="response-sequences"></a>
<!-- ### Response sequences -->
### Response sequences

<!-- To give a URL different responses in turn, such as failing twice and then succeeding, use a `client::sequence()`. Each request gets the next response: -->
두 번 실패한 뒤 성공하는 경우처럼 한 URL에 서로 다른 응답을 차례로 반환하려면 `client::sequence()`를 사용하세요. 각 요청은 순서대로 다음 응답을 받습니다:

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
시퀀스가 소진되면 해당 요청은 `Error::Invalid`로 실패합니다. 대신 응답을 계속 반환하려면 `client::sequence().push("Hello World").when_empty(404)`처럼 `when_empty`을 사용하세요.

<a name="fake-callbacks"></a>
<!-- ### Fake callbacks -->
### Fake callbacks

<!-- When the response depends on the request, pass a closure. It receives the request and returns any fake that `with` accepts: -->
응답이 요청에 따라 달라지는 경우 클로저를 전달하세요. 클로저는 요청을 받아 `with`이 허용하는 페이크를 반환합니다:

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
코드에서 `stream()`을 호출하면 가짜 응답의 본문이 한 번에 한 줄씩 도착합니다. 서버 전송 이벤트 스트림을 모방하려면 응답에 이벤트 스트림 형식의 본문을 지정하세요. 이 테스트는 [chat handler](#server-sent-events)에 대한 OpenAI의 응답을 모방합니다:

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
페이크는 활성화된 동안 애플리케이션이 보내는 모든 요청을 각 재시도를 포함하여 기록합니다. `assert_sent`은 각 요청을 받는 클로저를 인수로 받으며, 클로저가 요청 중 하나에 대해 `true`를 반환하면 통과합니다:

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
요청의 `url`은 기본 URL과 쿼리 문자열을 포함하는 전체 URL입니다. `data`은 JSON 또는 폼 본문을 `serde_json::Value`로 반환합니다. 본문을 사용자 정의 타입으로 디코딩하려면 `json::<T>()`을 사용하세요. 첨부 파일을 확인하려면 필드 이름과 파일 이름을 지정하여 `has_file`를 사용하세요:

```rust
http.assert_sent(|request| request.has_file("report", "q3.pdf"));
```

<!-- For other checks, `sent()` returns every request, and `recorded()` pairs each one with its response: -->
그 밖의 확인 작업을 위해 `sent()`은 모든 요청을 반환하고, `recorded()`은 각 요청을 해당 응답과 쌍으로 묶습니다:

```rust
let [(request, response)] = http.recorded().try_into().unwrap();

assert_eq!(response.status(), 500);
```

<a name="stray-requests"></a>
<!-- ### Stray requests -->
### Stray requests

<!-- A request that no pattern matches gets an empty `200`. To make sure your test fakes every request it expects, call `prevent_stray_requests`. A request that no pattern matches then fails with an `Error::Invalid` that names its method and URL: -->
어떤 패턴과도 일치하지 않는 요청은 빈 `200`을 받습니다. 테스트가 예상하는 모든 요청을 모방하도록 하려면 `prevent_stray_requests`을 호출하세요. 그러면 어떤 패턴과도 일치하지 않는 요청은 해당 메서드와 URL을 명시하는 `Error::Invalid`로 실패합니다:

```rust
let http = client::fake()
    .with("api.github.com/*", json!({ "login": "taylorotwell" }))
    .prevent_stray_requests();
```

<!-- To let some requests through to the network, such as requests to a server that your test starts, allow their URL patterns: -->
테스트가 시작하는 서버에 대한 요청처럼 일부 요청이 네트워크로 전달되도록 하려면 해당 URL 패턴을 허용하세요:

```rust
let http = client::fake()
    .with("api.github.com/*", json!({ "login": "taylorotwell" }))
    .allow_stray_requests(["http://127.0.0.1:5000/*"]);
```
