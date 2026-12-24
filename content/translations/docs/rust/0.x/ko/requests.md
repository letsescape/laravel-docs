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
Laravel의 `Request` 타입으로 애플리케이션이 현재 처리하는 HTTP 요청을 다룰 수 있습니다. 요청의 URL, 헤더, 쿠키와 클라이언트가 제출한 입력 및 파일을 읽을 수 있습니다. 예를 들어 가입 폼의 핸들러는 사용자가 입력한 이름과 이메일 주소를, API 엔드포인트는 클라이언트가 보낸 JSON을 읽을 수 있습니다.

<!-- For most forms and API endpoints, you won't need the `Request` itself. Instead, you may describe the input you expect as a struct, and Laravel validates the input before your handler runs. -->
대부분의 폼과 API 엔드포인트에는 `Request` 자체가 필요하지 않습니다. 예상하는 입력을 구조체로 정의하면 Laravel이 핸들러 실행 전에 유효성을 검증합니다.

<a name="accessing-the-request"></a>
<!-- ## Accessing the request -->
## Accessing the request

<!-- Sometimes a handler needs more than a form's fields, such as a header, a cookie, or the request's URL. To get the current request in a handler, take a `Request` argument: -->
핸들러에 폼 필드 외에 헤더, 쿠키, 요청 URL 등이 필요할 때가 있습니다. 현재 요청을 받으려면 `Request` 인수를 사용하세요.

```rust
use laravel::prelude::*;

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let locale = request.header("accept-language").unwrap_or("en");

    // Store the user...

    Ok(redirect!(users::index))
}
```

<!-- Laravel reads the request's body before your handler runs, so JSON and form input are ready to use. Because it reads the body, a `Request` argument must be the handler's last argument. If your handler also takes route parameters or other arguments, put them before the request: -->
Laravel은 핸들러 실행 전에 본문을 읽으므로 JSON과 폼 입력을 바로 사용할 수 있습니다. 본문을 읽기 때문에 `Request`는 핸들러의 마지막 인수여야 합니다. 라우트 파라미터나 다른 인수도 받는다면 요청보다 앞에 두세요.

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
핸들러에서는 요청이 어디로 전송됐는지 알아야 하는 경우가 많습니다. 예를 들어 경로에 따라 탐색 메뉴에서 현재 페이지를 강조하거나 전체 URL로 링크를 만들 수 있습니다. 요청에는 경로, URL, 호스트, 메서드를 읽는 여러 메서드가 있습니다.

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
경로가 패턴과 일치하는지 확인하려면 `resembles`를 사용하세요. `*`는 경로의 어떤 부분과도 일치하므로 `admin/*`는 `/admin/users`와 `/admin/users/1`에 일치합니다.

```rust
if request.resembles("admin/*") {
    // ...
}
```

<!-- If your application runs behind a load balancer, `ip`, `host`, and `is_secure` describe the load balancer's request to your application, not the client's original request. Once you [trust the load balancer as a proxy](middleware.md#trusting-proxies), they describe the client's request instead. -->
애플리케이션이 로드 밸런서 뒤에서 실행되는 경우, `ip`, `host`, `is_secure`는 클라이언트의 원래 요청이 아니라 로드 밸런서가 애플리케이션에 보내는 요청을 나타냅니다. [trust the load balancer as a proxy](middleware.md#trusting-proxies)하면 이들은 대신 클라이언트의 요청을 나타냅니다.

<!-- Sometimes you'll want to link to the current page with a different query string (for sorting a list or moving between pages, for example). Use `full_url_with_query` to add or replace query parameters, and `full_url_without_query` to remove them. For example, on `https://example.com/users?page=2`: -->
때로는 다른 쿼리 문자열을 사용해 현재 페이지로 연결되는 링크를 만들고 싶을 수 있습니다(예를 들어 목록을 정렬하거나 페이지 사이를 이동할 때). 쿼리 매개변수를 추가하거나 바꾸려면 `full_url_with_query`를 사용하고, 제거하려면 `full_url_without_query`를 사용하세요. 예를 들어 `https://example.com/users?page=2`에서는 다음과 같이 사용합니다:

```rust
// "https://example.com/users?page=2&sort=name"
request.full_url_with_query([("sort", "name")]);
request.full_url_without_query(["page"]);        // "https://example.com/users"
```

<!-- To learn more about reading a route parameter or checking which route matched the request (for example, in a middleware), check out the routing guide's section on [accessing the current route](routing.md#accessing-the-current-route). -->
라우트 매개변수를 읽거나 요청과 일치한 라우트를 확인하는 방법(예를 들어 미들웨어에서)에 대해 자세히 알아보려면 라우팅 가이드의 [accessing the current route](routing.md#accessing-the-current-route) 섹션을 참고하세요.

<a name="request-headers"></a>
<!-- ## Request headers -->
## Request headers

<!-- To read a header the client sent (like the `User-Agent` of the browser that made the request), use `header`. It returns `None` when the client didn't send the header. If your API authenticates clients with tokens, `bearer_token` reads the token from an `Authorization: Bearer` header: -->
클라이언트가 보낸 헤더(예: 요청을 보낸 브라우저의 `User-Agent`)를 읽으려면 `header`를 사용하세요. 클라이언트가 해당 헤더를 보내지 않았다면 `None`를 반환합니다. API에서 토큰으로 클라이언트를 인증하는 경우, `bearer_token`는 `Authorization: Bearer` 헤더에서 토큰을 읽습니다:

```rust
let agent = request.header("user-agent"); // Option<&str>
let token = request.bearer_token();       // Option<&str>
```

<!-- Sometimes you'll need every header the client sent, for example to log what a webhook provider sends you while you set up its integration. For that, use `headers`, which returns the request's `HeaderMap`. You may loop over the map to read each header's name and value. A header's value may contain bytes that aren't text, so convert it with `to_str`, which fails for those values: -->
때로는 클라이언트가 보낸 모든 헤더가 필요할 수 있습니다. 예를 들어 웹훅 제공업체와의 연동을 설정하면서 해당 업체가 보내는 내용을 기록할 때가 그렇습니다. 이때는 요청의 `HeaderMap`를 반환하는 `headers`를 사용하세요. 맵을 순회하여 각 헤더의 이름과 값을 읽을 수 있습니다. 헤더 값에는 텍스트가 아닌 바이트가 포함될 수 있으므로 `to_str`로 변환하세요. 이러한 값은 변환에 실패합니다:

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
맵에는 하나의 헤더 이름에 여러 값이 들어 있을 수도 있습니다(예를 들어 클라이언트가 `Accept` 헤더를 두 번 이상 보내는 경우). 이 값을 모두 읽으려면 `get_all`를 사용하세요:

```rust
for value in request.headers().get_all("accept") {
    // ...
}
```

<a name="content-negotiation"></a>
<!-- ## Content negotiation -->
## Content negotiation

<!-- Sometimes one URL serves several kinds of clients, such as a browser that wants an HTML page and a script that wants JSON. Each client lists the types of response it can handle in its `Accept` header, and the request offers a few methods for reading that list. -->
하나의 URL이 HTML 페이지를 원하는 브라우저와 JSON을 원하는 스크립트 등 여러 종류의 클라이언트를 지원할 수 있습니다. 각 클라이언트는 처리 가능한 응답 타입을 `Accept` 헤더에 나열하며, 요청에는 이 목록을 읽는 메서드가 있습니다.

<!-- To check whether the client accepts a type at all, use `accepts`. For example, before you offer a CSV export of a report, you might check that the client can receive CSV: -->
클라이언트가 어떤 타입을 수락하는지 확인하려면 `accepts`를 사용하세요. 예를 들어 CSV 보고서를 내보내기 전에 클라이언트가 CSV를 받을 수 있는지 확인할 수 있습니다.

```rust
if request.accepts(&["text/csv"]) {
    // Offer the CSV export...
}
```

<!-- To respond in whichever format the client prefers, pass the types you offer to `prefers`. It follows the order and quality values in the client's `Accept` header, and returns `None` when the client accepts none of your types. For example, this handler serves a documentation page as Markdown to AI agents that ask for Markdown, and as HTML to browsers: -->
클라이언트가 선호하는 형식으로 응답하려면 제공할 타입을 `prefers`에 전달하세요. 클라이언트의 `Accept` 헤더 순서와 품질 값을 따르며 어떤 타입도 수락하지 않으면 `None`을 반환합니다. 예를 들어 다음 핸들러는 Markdown을 요청한 AI 에이전트에는 Markdown을, 브라우저에는 HTML 문서 페이지를 제공합니다.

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
클라이언트가 JSON을 원하는지만 확인하면 되는 경우에는 `wants_json`를 사용하세요. 클라이언트가 가장 선호하는 유형이 JSON이면 `true`를 반환합니다(예: `Accept: application/json`를 보내는 API 클라이언트). 예를 들어 다음 핸들러는 API 클라이언트에는 게시물을 JSON으로 반환하고, 그 외에는 페이지로 반환합니다:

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
브라우저와 Inertia 같은 일부 프런트엔드 라이브러리는 사용자가 링크를 클릭하기 전에 페이지를 미리 불러와 클릭 시 즉시 표시할 수 있습니다. 이런 요청에는 `Sec-Purpose: prefetch` 또는 `Purpose: prefetch` 헤더가 있으며 `prefetch`가 `true`를 반환합니다. 사용자가 미리 가져온 페이지를 보지 않을 수도 있으므로 페이지 조회 수 집계 같은 부수 효과는 건너뛰세요.

```rust
if !request.prefetch() {
    // Count the page view...
}
```

<a name="cookies"></a>
<!-- ## Cookies -->
## Cookies

<!-- To read a cookie the browser sent, like the color theme a user picked, use `cookie`. On routes in the `web` group, Laravel encrypts your cookies, so `cookie` returns the decrypted value. If the browser changed the cookie's value, `cookie` returns `None`: -->
사용자가 선택한 색상 테마처럼 브라우저가 보낸 쿠키를 읽으려면 `cookie`를 사용하세요. `web` 그룹의 라우트에서는 Laravel이 쿠키를 암호화하므로 `cookie`는 복호화된 값을 반환합니다. 브라우저가 쿠키 값을 변경했다면 `cookie`는 `None`를 반환합니다:

```rust
let theme = request.cookie("theme"); // Option<String>
```

<!-- To learn more about setting and deleting cookies, check out the cookies guide's section on [sending cookies](cookies.md#sending-cookies). -->
쿠키 설정과 삭제는 쿠키 가이드의 [sending cookies](cookies.md#sending-cookies) 절을 참고하세요.

<a name="input"></a>
<!-- ## Input -->
## Input

<a name="retrieving-input"></a>
<!-- ### Retrieving input -->
### Retrieving input

<!-- To read input from a submitted form or JSON request body, define a struct for the fields your handler expects. Defining a struct keeps your handler focused on the fields it asks for and prevents query string parameters from bleeding into form or JSON payloads. When those fields need validation rules such as a maximum length, use [`Valid<T>`](#typed-validated-input). When you don't need validation rules, mark the struct with `#[laravel::input]` and deserialize the body directly with `parse`: -->
제출된 폼이나 JSON 요청 본문의 입력을 읽으려면 핸들러가 기대하는 필드를 구조체로 정의하세요. 구조체를 정의하면 핸들러는 필요한 필드에 집중하고 쿼리 문자열 파라미터가 폼이나 JSON 페이로드에 섞이는 것을 방지할 수 있습니다. 최대 길이 같은 유효성 검증 규칙이 필요하면 [`Valid<T>`](#typed-validated-input)를 사용하세요. 규칙이 필요하지 않다면 `#[laravel::input]`을 지정하고 `parse`로 본문을 직접 역직렬화하세요.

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
HTML 폼 제출 데이터를 읽을 때 `parse`는 텍스트 필드를 구조체에 정의된 타입으로 자동 변환하여, `age=42`를 `u32`로 바꾸거나 선택된 체크박스의 `"on"` 값을 `true`로 바꿉니다. 브라우저는 폼 제출 시 선택되지 않은 체크박스를 생략하므로, 체크박스의 `bool` 필드에 `#[serde(default)]`를 지정하여 기본값이 `false`가 되도록 하세요. 생략되거나 `null`일 수 있는 선택적 필드는 해당 필드의 타입을 `Option`으로 감싸세요.

<!-- Nested form fields deserialize into nested structs and lists, as JSON objects and arrays do. So `address[city]` fills the `city` field of an `address` struct, and `items[0][sku]` fills the `sku` of the first item in an `items` list. -->
중첩된 폼 필드는 JSON 객체 및 배열과 마찬가지로 중첩된 구조체 및 리스트로 역직렬화됩니다. 따라서 `address[city]`는 `address` 구조체의 `city` 필드를 채우고, `items[0][sku]`는 `items` 리스트의 첫 번째 항목에 있는 `sku`를 채웁니다.

<!-- If the input doesn't fit your type, `parse` fails with an [`InvalidInput`](errors.md#invalid-input) error, which names every wrong field with a message like "The email field is required." Laravel responds to this error as it does to failed validation: it redirects a browser back to the form, and gives other clients a `422` response. These are the same English messages Laravel's validation rules use. If you'd like to change a message, or give a field a friendlier name, use `Valid<T>` instead. To learn more, check out the validation guide's section on [custom messages and labels](validation.md#custom-messages-and-labels). -->
입력이 지정한 타입에 맞지 않으면 `parse`는 [`InvalidInput`](errors.md#invalid-input) 오류와 함께 실패하며, 이 오류는 "The email field is required."와 같은 메시지로 잘못된 필드를 모두 명시합니다. Laravel은 유효성 검사 실패와 동일하게 이 오류에 응답합니다. 브라우저는 폼으로 다시 리디렉션하고, 다른 클라이언트에는 `422` 응답을 보냅니다. 이 메시지들은 Laravel의 유효성 검사 규칙에서 사용하는 것과 동일한 영어 메시지입니다. 메시지를 변경하거나 필드에 더 친숙한 이름을 지정하려면 대신 `Valid<T>`를 사용하세요. 자세한 내용은 유효성 검사 가이드의 [custom messages and labels](validation.md#custom-messages-and-labels) 섹션을 참고하세요.

<!-- Laravel's default middleware trim whitespace from every input value except passwords, and turn empty strings into `null`. They do this for the query string and the body alike. To learn more about turning either one off or exempting a field, check out the middleware guide's section on [customizing the defaults](middleware.md#customizing-the-defaults). -->
Laravel의 기본 미들웨어는 비밀번호를 제외한 모든 입력값의 앞뒤 공백을 제거하고, 빈 문자열을 `null`로 변환합니다. 쿼리 문자열과 본문 모두에 동일하게 적용됩니다. 둘 중 하나를 끄거나 특정 필드를 제외하는 방법에 대한 자세한 내용은 미들웨어 가이드의 [customizing the defaults](middleware.md#customizing-the-defaults) 섹션을 참고하세요.

<a name="query-string-input"></a>
<!-- ### Query string input -->
### Query string input

<!-- A search or listing page usually reads its filters from the query string, like `/products?status=archived&max_price=50`. Mark a struct with `#[laravel::query]` and take a `Query<T>` argument in your handler. It reads only the query string, ignoring any body the request has, and parses text into dates, enums, numbers, and other typed fields: -->
검색 페이지나 목록 페이지에서는 일반적으로 `/products?status=archived&max_price=50`처럼 쿼리 문자열에서 필터를 읽습니다. 구조체에 `#[laravel::query]`을 표시하고 핸들러에서 `Query<T>` 인수를 받습니다. 요청 본문은 무시하고 쿼리 문자열만 읽어 텍스트를 날짜, 열거형, 숫자 및 기타 타입이 지정된 필드로 파싱합니다:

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
`#[laravel::query]`는 대체값이 있는 모든 필드(`Option<T>`, `#[default]` 또는 `#[default = value]`)를 관대하게 처리합니다. 사용자가 빈 검색 폼(`?q=&page=`)을 제출하거나 오래된 북마크(`?status=deleted&page=abc`)를 열면, Laravel은 페이지를 실패 처리하는 대신 잘못된 매개변수를 버리고 `None` 또는 해당 필드의 기본값을 사용합니다. 위의 `#[validate(min_value(1))]`와 같은 `#[validate(..)]` 규칙을 추가하여 `?page=0`가 `1`으로 대체되도록 할 수도 있습니다.

<!-- A field without `Option` or `#[default]` is required, such as `code: String` on an OAuth callback. If a required parameter is missing, blank, or invalid, Laravel returns `400 Bad Request` with an [`InvalidInput`](errors.md#invalid-input) error. On a route in the `web` group, a browser receives an HTML error page rather than a redirect. Requests that expect JSON and all requests to routes in the `api` group receive a JSON response that lists each field's errors. -->
OAuth 콜백의 `code: String`처럼 `Option`이나 `#[default]`이 없는 필드는 필수입니다. 필수 매개변수가 누락되거나 비어 있거나 유효하지 않으면 Laravel은 [`InvalidInput`](errors.md#invalid-input) 오류와 함께 `400 Bad Request`를 반환합니다. `web` 그룹에 속한 라우트에서는 브라우저가 리디렉션 대신 HTML 오류 페이지를 받습니다. JSON을 기대하는 요청과 `api` 그룹의 라우트에 대한 모든 요청은 각 필드의 오류를 나열하는 JSON 응답을 받습니다.

<!-- Because `Query<T>` doesn't read the request body, it may appear in any position in your handler's arguments, including before `Valid<T>` or `Request`. When your handler already takes `Request`, you may also call `request.query::<ProductFilters>().await?` directly. -->
`Query<T>`는 본문을 읽지 않으므로 `Valid<T>`나 `Request` 앞을 포함한 핸들러 인수의 어느 위치에나 둘 수 있습니다. 이미 `Request`를 받는다면 `request.query::<ProductFilters>().await?`를 직접 호출해도 됩니다.

<a name="the-raw-body-and-json"></a>
<!-- ### The raw body and JSON -->
### The raw body and JSON

<!-- `Valid<T>` and `request.parse()` only read named fields, so they can't read a JSON body whose top level is an array or a single value (`[{"sku": "A"}]`). To deserialize the JSON body directly into a list or a single value, use `request.json()` instead: -->
`Valid<T>`와 `request.parse()`는 이름이 있는 필드만 읽으므로, 최상위가 배열이나 단일 값(`[{"sku": "A"}]`)인 JSON 본문은 읽을 수 없습니다. JSON 본문을 리스트나 단일 값으로 직접 역직렬화하려면 대신 `request.json()`를 사용하세요:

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
본문이 JSON이 아니면 `json`은 `400` 오류로 실패합니다. JSON이 지정한 타입에 맞지 않으면 필드 이름이 명시된 `422` 오류로 실패합니다(예를 들어 두 번째 항목에 `sku`가 없으면 "The 1.sku field is required.").

<!-- Sometimes you need the exact bytes the client sent, for example to verify the signature on a webhook from Stripe. For that, use `content`. It returns the body exactly as the client sent it, before Laravel parses it or trims any whitespace. For a JSON body, that's the JSON text (`{"name":"  Taylor  "}`). For a URL-encoded form, it's the encoded text (`name=++Taylor++`). A request without a body gives you an empty value. For a `multipart/form-data` body, `content` returns `None`, because Laravel saves uploaded files to disk rather than keeping the body in memory: -->
Stripe에서 보낸 웹훅의 서명을 검증하는 경우처럼 클라이언트가 보낸 정확한 바이트가 필요할 때가 있습니다. 이때는 `content`를 사용하세요. Laravel이 본문을 파싱하거나 공백을 제거하기 전, 클라이언트가 보낸 그대로의 본문을 반환합니다. JSON 본문의 경우 JSON 텍스트(`{"name":"  Taylor  "}`)가 반환됩니다. URL 인코딩된 폼의 경우 인코딩된 텍스트(`name=++Taylor++`)가 반환됩니다. 본문이 없는 요청은 빈 값을 반환합니다. `multipart/form-data` 본문의 경우 `content`는 `None`을 반환합니다. Laravel이 본문을 메모리에 유지하는 대신 업로드된 파일을 디스크에 저장하기 때문입니다:

```rust
let payload = request.content().or_abort(400)?;
let signature = request.header("stripe-signature").or_abort(400)?;

// Verify the signature against the payload...
```

<a name="old-input"></a>
<!-- ### Old input -->
### Old input

<!-- When a form fails validation, Laravel flashes the form's input to the session, so you can fill the form back in with what the user typed. Your templates usually read this old input with `old`. To learn more, check out the validation guide's section on [displaying errors and old input](validation.md#errors-and-old-input). -->
폼 유효성 검증에 실패하면 Laravel은 세션에 입력을 일시 저장해 사용자가 입력한 내용을 폼에 다시 채울 수 있게 합니다. 템플릿에서는 보통 `old`로 이전 입력을 읽습니다. 자세한 내용은 [displaying errors and old input](validation.md#errors-and-old-input)을 참고하세요.

<!-- If you'd like to read old input in a handler instead, call `old` on the request with the type you expect. It returns `None` when the field is absent, when its value isn't the type you asked for, or when the request has no session: -->
핸들러에서 이전 입력을 읽으려면 예상하는 타입으로 요청의 `old`를 호출하세요. 필드가 없거나 타입이 다르거나 요청에 세션이 없으면 `None`을 반환합니다.

```rust
let name: Option<String> = request.old("name");
let tags = request.old::<Vec<String>>("tags").unwrap_or_default();
```

<!-- To flash input yourself (for example, after a check of your own fails), redirect back with the request's input: -->
입력을 직접 플래시하려면(예를 들어 직접 수행한 검사에 실패한 경우) 요청의 입력과 함께 이전 페이지로 리다이렉트하세요:

```rust
return Ok(Redirect::back().with_input(&request));
```

<!--
> [!NOTE]
> If your application uses [Inertia](inertia.md), you don't need old input. Inertia forms keep the user's input in the browser.
-->
> [!NOTE]
> 애플리케이션에서 [Inertia](inertia.md)를 사용한다면 이전 입력이 필요하지 않습니다. Inertia 폼은 사용자의 입력을 브라우저에 유지합니다.

<a name="files"></a>
<!-- ## Files -->
## Files

<a name="retrieving-uploaded-files"></a>
<!-- ### Retrieving uploaded files -->
### Retrieving uploaded files

<!-- When a user uploads an avatar or attaches photos to a post, the files arrive in a `multipart/form-data` body. Receive each upload as an `UploadedFile` field on a [validated struct](validation.md#files) alongside the form's other fields, and place the file's validation rules directly on that field: -->
사용자가 아바타를 업로드하거나 게시물에 사진을 첨부하면 파일이 `multipart/form-data` 본문으로 전달됩니다. 폼의 다른 필드와 함께 [validated struct](validation.md#files)의 `UploadedFile` 필드로 각 파일을 받고 그 필드에 직접 유효성 검증 규칙을 지정하세요.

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
사용자가 생략할 수 있는 파일에는 `Option<UploadedFile>`을 사용하세요. 사용자가 파일을 선택하지 않고 폼을 제출하면 해당 필드는 `None`입니다. 이름이 `photos[]`인 `multiple` 파일 입력에는 `Vec<UploadedFile>`를 사용하세요. 사용자가 선택한 순서대로 파일이 저장됩니다.

<!-- By default, a form with uploads may be up to 16 MB, and may upload at most 20 files. If a route accepts larger files, give it a [`LimitUploads`](middleware.md#body-size) middleware of its own (`.middleware(LimitUploads::megabytes(100))`). To allow more files, set the `SERVER_MAX_FILE_UPLOADS` environment variable. A form over either limit gets a `413` response before your handler runs. -->
기본적으로 업로드가 포함된 폼의 크기는 최대 16 MB이며, 최대 20개의 파일을 업로드할 수 있습니다. 라우트에서 더 큰 파일을 허용하려면 해당 라우트에 별도의 [`LimitUploads`](middleware.md#body-size) 미들웨어를 지정하세요(`.middleware(LimitUploads::megabytes(100))`). 더 많은 파일을 허용하려면 `SERVER_MAX_FILE_UPLOADS` 환경 변수를 설정하세요. 어느 한도든 초과하는 폼은 핸들러가 실행되기 전에 `413` 응답을 받습니다.

<a name="file-names-types-and-extensions"></a>
<!-- ### File names, types, and extensions -->
### File names, types, and extensions

<!-- An `UploadedFile` tells you about the file the user uploaded, including its size and type: -->
`UploadedFile`은 크기와 타입을 비롯해 사용자가 업로드한 파일에 대한 정보를 제공합니다:

```rust
let name = avatar.client_name();          // "Taylor's photo.PNG"
let size = avatar.size();                 // In bytes
let content_type = avatar.content_type(); // Some("image/png")
let extension = avatar.extension();       // Some("png")
```

<!-- Laravel determines `content_type` and `extension` by reading the first few bytes of the file, not by trusting the name the user gave it. Most formats, such as PNG images and PDFs, begin with a recognizable signature. Text formats like CSV and plain text files don't have one, so both methods return `None` for them. To accept a CSV upload, check its name with the `extensions` rule instead, as the validation guide's section on [files](validation.md#files) shows. -->
Laravel은 사용자가 지정한 이름을 신뢰하는 대신 파일의 처음 몇 바이트를 읽어 `content_type`과 `extension`을 결정합니다. PNG 이미지와 PDF 같은 대부분의 형식은 식별 가능한 시그니처로 시작합니다. CSV와 일반 텍스트 파일 같은 텍스트 형식에는 이러한 시그니처가 없으므로 두 메서드 모두 해당 파일에 대해 `None`을 반환합니다. CSV 업로드를 허용하려면 유효성 검사 가이드의 [files](validation.md#files) 섹션에 나와 있는 것처럼, 대신 `extensions` 규칙으로 이름을 확인하세요.

<!--
> [!WARNING]
> `client_name`, `client_extension`, and `client_content_type` return what the user's browser claimed. Never trust them to decide what a file is, and never use the client name as a path.
-->
> [!WARNING]
> `client_name`, `client_extension`, `client_content_type`은 사용자의 브라우저가 주장한 값을 반환합니다. 파일이 무엇인지 판단할 때 이 값을 절대 신뢰하지 말고, 클라이언트 이름을 경로로 절대 사용하지 마세요.

<!-- Sometimes you'll want to read an uploaded file's contents yourself, for example to import the contacts in a CSV file. For a small file, `bytes` reads the whole file into memory. For example, this handler reads each row of an uploaded CSV: -->
CSV 파일의 연락처를 가져오는 경우처럼 업로드된 파일의 내용을 직접 읽고 싶을 때가 있습니다. 작은 파일의 경우 `bytes`는 파일 전체를 메모리로 읽어 들입니다. 예를 들어 다음 핸들러는 업로드된 CSV의 각 행을 읽습니다:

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
큰 파일의 경우 파일 전체를 한 번에 메모리에 로드하고 싶지 않을 수 있습니다. Laravel은 업로드된 각 파일을 임시 파일로 저장하고, `path`는 해당 파일의 위치를 반환하므로 파일을 직접 읽는 라이브러리(예: CSV 파서)에 이 위치를 전달할 수 있습니다:

```rust
let path = form.contacts.path(); // &Path
```

<a name="keeping-uploaded-files"></a>
<!-- ### Keeping uploaded files -->
### Keeping uploaded files

<!-- Laravel saves each upload in a temporary directory, and deletes it once the request is done. To keep an upload, store it on one of your [filesystem disks](filesystem.md) with `store`. Pass the directory to store the file in, and Laravel gives the file a unique, randomly generated name: -->
Laravel은 업로드를 임시 디렉터리에 저장하고 요청이 끝나면 삭제합니다. 유지하려면 `store`로 [filesystem disks](filesystem.md)에 저장하세요. 저장할 디렉터리를 전달하면 Laravel이 고유한 무작위 이름을 지정합니다.

```rust
let path = avatar.store("avatars").disk("public").await?;
```

<!-- `store` returns the file's path on the disk, which you may save in your database to find the file again later. If you leave out `.disk(..)`, Laravel stores the file on your default disk. -->
`store`는 나중에 파일을 찾도록 데이터베이스에 저장할 수 있는 디스크 내 경로를 반환합니다. `.disk(..)`를 생략하면 기본 디스크에 저장합니다.

<!-- If you'd like to choose the file's name yourself, use `store_as` and pass the name after the directory: -->
파일명을 직접 정하려면 `store_as`를 사용하고 디렉터리 다음에 이름을 전달하세요.

```rust
let path = avatar.store_as("avatars", "profile.png").disk("public").await?;
```

<!-- To learn more about storing uploads, including validating an upload first, check out the file storage guide's section on [file uploads](filesystem.md#file-uploads). -->
업로드된 파일을 먼저 검증하는 방법을 포함하여 업로드된 파일을 저장하는 방법을 자세히 알아보려면 파일 저장 가이드의 [file uploads](filesystem.md#file-uploads) 섹션을 확인하세요.

<a name="typed-validated-input"></a>
<!-- ## Typed, validated input -->
## Typed, validated input

<!-- To receive a form's fields or a JSON body as a type of your own, describe them in a struct marked with `#[laravel::input]`, and take a `Valid<T>` argument in your handler. For example, this handler receives a new user's name and email address: -->
폼 필드나 JSON 본문을 사용자 정의 타입으로 받으려면 `#[laravel::input]` 구조체로 정의하고 핸들러에서 `Valid<T>` 인수를 받으세요. 예를 들어 다음 핸들러는 새 사용자의 이름과 이메일 주소를 받습니다.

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
입력이 구조체와 규칙에 맞을 때만 핸들러가 실행됩니다. 그렇지 않으면 Laravel은 오류와 입력을 가지고 브라우저를 폼으로 돌려보내고, API 클라이언트에는 오류 목록을 담은 `422` JSON을 반환합니다. `Valid<T>`는 요청 본문을 읽으므로 마지막 인수여야 합니다. 사용 가능한 규칙은 [validation guide](validation.md)를 참고하세요.

<a name="input-in-middleware"></a>
<!-- ## Input in middleware -->
## Input in middleware

<!-- [Middleware](middleware.md) receive a `Request` too. The request doesn't read its body until something asks for it, so a middleware won't see the fields of a form or JSON body at first. To read body input in a middleware, call `load_input` first and then deserialize the fields you need with `parse`. For example, this middleware logs the email address of every login attempt: -->
[Middleware](middleware.md)도 `Request`를 받습니다. 요청은 필요할 때까지 본문을 읽지 않으므로 미들웨어는 처음에는 폼이나 JSON 본문 필드를 볼 수 없습니다. 읽으려면 먼저 `load_input`을 호출하고 `parse`로 필요한 필드를 역직렬화하세요. 다음 미들웨어는 모든 로그인 시도의 이메일 주소를 기록합니다.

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
본문을 강제로 읽지 않으면서 모든 라우트에서 필드를 읽을 때마다 변경해야 한다면 `transform_input`을 사용하세요. Laravel은 요청이 읽는 시점에 쿼리 문자열과 본문 필드에 변환을 적용합니다. 기본 `TrimStrings`와 `ConvertEmptyStringsToNull`도 이 방식으로 작동합니다. 다음 예는 `email` 필드를 소문자로 만듭니다.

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
입력이나 쿼리 구조체의 특정 필드만 소문자나 대문자로 바꾸려면 미들웨어를 작성하지 않고 `#[transform(lowercase)]`나 `#[transform(uppercase)]`를 필드에 직접 지정할 수 있습니다. 자세한 내용은 [transforming input fields](validation.md#transforming-input-fields)를 참고하세요.
