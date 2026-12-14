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
모든 핸들러는 클라이언트가 보낸 무언가에 응답합니다. 회원 가입 폼의 필드, API 클라이언트의 JSON, 업로드된 아바타, HTML 대신 JSON을 요청하는 `Accept` 헤더 등이 여기에 해당합니다. Laravel의 `Request`에는 이 모든 것이 담겨 있습니다.

<!-- For most forms and API endpoints, you won't need the `Request` itself. Describe the input as a struct instead, and Laravel validates it before your handler runs. -->
대부분의 폼과 API 엔드포인트에서는 `Request` 자체가 필요하지 않습니다. 대신 입력을 구조체로 정의하면 Laravel이 핸들러를 실행하기 전에 유효성을 검사합니다.

<a name="typed-validated-input"></a>
<!-- ## Typed, validated input -->
## Typed, validated input

<!-- Describe the input you expect as a type, and take a `Valid<T>` argument in your handler: -->
예상하는 입력을 타입으로 정의하고, 핸들러에서 `Valid<T>` 인자를 받으세요:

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
입력이 해당 타입에 맞고 규칙을 통과한 경우에만 핸들러가 실행됩니다. 그렇지 않으면 Laravel은 브라우저 폼을 오류 및 이전 입력과 함께 이전 페이지로 리다이렉트하고, API 클라이언트에는 `422` JSON 응답을 반환합니다. `Valid<T>`는 요청 본문을 읽으므로 핸들러의 마지막 인자여야 합니다. 사용 가능한 규칙은 [Validation](validation.md)에 나와 있습니다.

<!-- When you need headers, cookies, or input that no struct describes, take a `Request` instead. -->
헤더, 쿠키 또는 어떤 구조체로도 정의되지 않은 입력이 필요하면 대신 `Request`를 받으세요.

<a name="accessing-the-request"></a>
<!-- ## Accessing the request -->
## Accessing the request

<!-- To get the current request in a handler, take a `Request` argument: -->
핸들러에서 현재 요청을 가져오려면 `Request` 인자를 받으세요:

```rust
use laravel::prelude::*;

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let name = request.string("name").or_abort(422)?;

    // Store the user...

    Ok(Redirect::route(users::index, ()))
}
```

<!-- A handler's `Request` has already read the body, so JSON and form input are ready to use. Like `Valid<T>`, it must be the handler's last argument, so put route parameters and any other arguments before it: -->
핸들러의 `Request`는 이미 본문을 읽은 상태이므로 JSON과 폼 입력을 바로 사용할 수 있습니다. `Valid<T>`와 마찬가지로 핸들러의 마지막 인자여야 하므로, 라우트 매개변수와 다른 모든 인자는 그 앞에 배치하세요:

```rust
use laravel::prelude::*;

pub async fn update(Params(id): Params<u64>, request: Request) -> laravel::Result<Redirect> {
    // Update user `id`...

    Ok(Redirect::route(users::index, ()))
}
```

<!-- The examples on the rest of this page call methods on this `request`. -->
이 페이지의 나머지 예제에서는 이 `request`의 메서드를 호출합니다.

<a name="request-path-host-and-method"></a>
<!-- ## Request path, host, and method -->
## Request path, host, and method

<!-- These methods describe where the request was sent: -->
다음 메서드는 요청이 전송된 위치를 알려줍니다:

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
로드 밸런서 뒤에서는 [trust the load balancer as a proxy](middleware.md#trusting-proxies)한 후에만 `ip`, `host`, `is_secure`가 클라이언트의 원래 요청을 나타냅니다. 그전까지는 모든 요청이 로드 밸런서에서 일반 HTTP를 통해 들어오는 것처럼 보입니다.

<!-- To link to the current page with its query string changed, such as for sorting or pagination, use `full_url_with_query` to add or replace parameters, and `full_url_without_query` to remove them. On `https://example.com/users?page=2`: -->
정렬이나 페이지네이션 등을 위해 쿼리 문자열을 변경한 현재 페이지로 연결하려면, `full_url_with_query`를 사용하여 매개변수를 추가하거나 교체하고 `full_url_without_query`를 사용하여 제거합니다. `https://example.com/users?page=2`에서:

```rust
request.full_url_with_query([("sort", "name")]); // "https://example.com/users?page=2&sort=name"
request.full_url_without_query(["page"]);        // "https://example.com/users"
```

<!-- To read a route parameter or check which route matched, such as in middleware, see [Accessing the current route](routing.md#accessing-the-current-route). -->
미들웨어 등에서 라우트 매개변수를 읽거나 어떤 라우트가 일치했는지 확인하려면 [Accessing the current route](routing.md#accessing-the-current-route)를 참고하세요.

<a name="request-headers"></a>
<!-- ## Request headers -->
## Request headers

<!-- `header` returns a header's value, or `None` when the client didn't send it. For an API that authenticates with tokens, `bearer_token` reads the token from an `Authorization: Bearer` header: -->
`header`는 헤더의 값을 반환하며, 클라이언트가 해당 헤더를 보내지 않았다면 `None`를 반환합니다. 토큰으로 인증하는 API에서는 `bearer_token`가 `Authorization: Bearer` 헤더에서 토큰을 읽습니다:

```rust
let agent = request.header("user-agent"); // Option<&str>
let token = request.bearer_token();       // Option<&str>
let headers = request.headers();          // Every header, as a `HeaderMap`
```

<a name="content-negotiation"></a>
<!-- ## Content negotiation -->
## Content negotiation

<!-- One URL may serve a browser that wants HTML and a script that wants JSON. These methods tell you which kind of response the client wants: -->
하나의 URL이 HTML을 원하는 브라우저와 JSON을 원하는 스크립트 모두에 응답할 수 있습니다. 다음 메서드는 클라이언트가 어떤 종류의 응답을 원하는지 알려줍니다:

```rust
request.expects_json(); // An `api` route, a client that asked for JSON, or an AJAX request
request.wants_json();   // The client's preferred type is JSON
request.ajax();         // An `X-Requested-With: XMLHttpRequest` request
request.prefetch();     // The browser is prefetching the page
```

<!-- The [error handler](errors.md) uses `expects_json` to choose between a JSON error and an HTML page, so clients of `api` routes get JSON errors even without an `Accept` header. -->
[error handler](errors.md)는 `expects_json`를 사용하여 JSON 오류와 HTML 페이지 중 하나를 선택하므로, `api` 라우트의 클라이언트는 `Accept` 헤더가 없어도 JSON 오류를 받습니다.

<!-- To respond in whichever format the client prefers, pass the types you offer to `prefers`. It follows the `Accept` header's order and quality values, accepts short names such as `"json"`, and returns `None` when the client accepts none of them. This handler serves a docs page as Markdown to AI agents that ask for it, and as HTML to browsers: -->
클라이언트가 선호하는 형식으로 응답하려면 제공하는 타입을 `prefers`에 전달하세요. 이 메서드는 `Accept` 헤더의 순서와 품질 값을 따르고, `"json"` 같은 짧은 이름을 허용하며, 클라이언트가 어떤 타입도 허용하지 않으면 `None`을 반환합니다. 이 핸들러는 문서 페이지를 Markdown으로 요청하는 AI 에이전트에는 Markdown으로, 브라우저에는 HTML로 제공합니다:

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
CSV 내보내기를 제공하기 전과 같이 클라이언트가 특정 타입을 허용하는지 확인하려면 `accepts(&["text/csv"])`을 사용하세요.

<a name="cookies"></a>
<!-- ## Cookies -->
## Cookies

<!-- To read a cookie the browser sent, such as the theme a user picked, use `cookie`. On routes in the `web` group, Laravel encrypts cookies, so `cookie` returns the decrypted value, and `None` for a cookie the browser changed: -->
사용자가 선택한 테마처럼 브라우저가 보낸 쿠키를 읽으려면 `cookie`을 사용하세요. `web` 그룹의 라우트에서는 Laravel이 쿠키를 암호화하므로, `cookie`은 복호화된 값을 반환하고 브라우저가 변경한 쿠키에 대해서는 `None`을 반환합니다:

```rust
let theme = request.cookie("theme"); // Option<String>
```

<!-- To set or delete cookies, attach them to the response, as [Cookies](cookies.md#sending-cookies) describes. -->
쿠키를 설정하거나 삭제하려면 [Cookies](cookies.md#sending-cookies)에 설명된 대로 응답에 쿠키를 첨부하세요.

<a name="input"></a>
<!-- ## Input -->
## Input

<a name="retrieving-input"></a>
<!-- ### Retrieving input -->
### Retrieving input

<!-- Input merges the query string with a JSON, URL-encoded, or `multipart/form-data` body, so you read it the same way whichever HTTP method or content type the request used: -->
입력은 쿼리 문자열을 JSON, URL 인코딩 또는 `multipart/form-data` 본문과 병합하므로, 요청에 사용된 HTTP 메서드나 콘텐츠 타입에 관계없이 같은 방식으로 읽을 수 있습니다:

```rust
let all = request.all();          // &Map<String, Value>
let name = request.input("name"); // Option<&Value>
```

<!-- Use "dot" notation to reach nested input, whether from a JSON body or form fields such as `user[name]` and `tags[]`: -->
JSON 본문에서든 `user[name]` 및 `tags[]` 같은 폼 필드에서든 중첩된 입력에 접근하려면 "점" 표기법을 사용하세요:

```rust
let name = request.input("user.name");
let first_tag = request.input("tags.0");
```

<!-- To read only the query string, ignoring the body, use `query`: -->
본문을 무시하고 쿼리 문자열만 읽으려면 `query`을 사용하세요:

```rust
let search = request.query("search"); // Option<String>
```

<!-- To retrieve some of the top-level fields, use `only` or `except`. Both return a new map: -->
최상위 필드 중 일부를 가져오려면 `only` 또는 `except`을 사용하세요. 둘 다 새 맵을 반환합니다:

```rust
let credentials = request.only(&["email", "password"]);
let everything_else = request.except(&["password"]);
```

<!-- The default middleware trim whitespace from input, except passwords, and turn empty strings into `null`, in the query string and the body alike. You may turn either off, or exempt a field, as [Customizing the defaults](middleware.md#customizing-the-defaults) shows. A body over the route's [size limit](middleware.md#body-size) gets a `413 Content Too Large` response before your handler runs. -->
기본 미들웨어는 쿼리 문자열과 본문 모두에서 비밀번호를 제외한 입력의 앞뒤 공백을 제거하고 빈 문자열을 `null`으로 변환합니다. [Customizing the defaults](middleware.md#customizing-the-defaults)에 나온 것처럼 두 기능 중 하나를 끄거나 특정 필드를 제외할 수 있습니다. 본문이 라우트의 [size limit](middleware.md#body-size)을 초과하면 핸들러가 실행되기 전에 `413 Content Too Large` 응답이 반환됩니다.

<a name="determining-if-input-is-present"></a>
<!-- ### Determining if input is present -->
### Determining if input is present

<!-- `has` tells you whether a field is present, even when its value is empty. `filled` also requires a value that isn't `null`, blank, or an empty list: -->
`has`는 값이 비어 있어도 필드가 존재하는지 알려 줍니다. `filled`는 여기에 더해 값이 `null`, 공백 또는 빈 목록이 아니어야 합니다:

```rust
if request.has("name") {
    // ...
}

if request.filled("name") {
    // ...
}
```

<!-- `has_any` checks whether any of several fields is present, and `missing` whether a field is absent: -->
`has_any`는 여러 필드 중 하나라도 존재하는지 확인하고, `missing`는 필드가 없는지 확인합니다:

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
입력 값은 JSON이며, 폼은 모든 값을 텍스트로 전송합니다. 다음 메서드는 원하는 타입으로 값을 가져옵니다:

```rust
let name = request.string("name");            // Option<&str>
let age = request.integer("age");             // Option<i64>, parsing strings from forms
let subscribe = request.boolean("subscribe"); // bool
```

<!-- `boolean` suits checkboxes. It returns `true` for `true`, `1`, `"1"`, `"true"`, `"on"`, and `"yes"`, and `false` for everything else, including missing input. -->
`boolean`는 체크박스에 적합합니다. `true`, `1`, `"1"`, `"true"`, `"on"`, `"yes"`에 대해서는 `true`를 반환하고, 입력이 없는 경우를 포함한 나머지 모든 경우에는 `false`를 반환합니다.

<!-- For any other type, such as a date, an enum, a float, or a list, use `get`. It parses numbers and booleans from form and query string text, and returns `None` for missing input. A value that doesn't fit the type is a `422` error that names the field: -->
날짜, 열거형, 부동소수점 수, 목록 등 다른 타입에는 `get`를 사용하세요. 폼과 쿼리 문자열의 텍스트에서 숫자와 불리언을 파싱하고, 입력이 없으면 `None`을 반환합니다. 값이 타입에 맞지 않으면 해당 필드의 이름을 명시하는 `422` 오류가 발생합니다:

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
핸들러에 여러 필드가 필요하면 `parse`를 사용해 입력을 직접 정의한 타입으로 역직렬화하세요. `Valid<T>`와 달리 `parse`는 입력을 디코딩하기만 하며 유효성 검사 규칙을 실행하지 않습니다:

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
`parse`는 폼 텍스트를 필드가 요구하는 타입으로 읽으므로 `age=42`는 `u32`가 되고, 선택된 체크박스의 `on`는 `true`가 됩니다. `address[city]` 또는 `items[0][sku]`와 같은 중첩 필드는 중첩 구조체와 목록으로 역직렬화됩니다.

<!-- If the input doesn't fit, `parse` fails with [`InvalidInput`](errors.md#invalid-input), which names every wrong field with a message such as "The email field is required." As with a failed validation, Laravel redirects a browser form back, and gives other requests a `422`. -->
입력이 맞지 않으면 `parse`는 [`InvalidInput`](errors.md#invalid-input)로 실패하며, "The email field is required."와 같은 메시지로 잘못된 모든 필드를 명시합니다. 유효성 검사에 실패했을 때와 마찬가지로, Laravel은 브라우저 폼을 이전 페이지로 리디렉션하고 다른 요청에는 `422`를 반환합니다.

<a name="the-raw-body-and-json"></a>
<!-- ### The raw body and JSON -->
### The raw body and JSON

<!-- Input is always a map of fields, so a JSON body that's a list or a single value, such as `[{"sku": "A"}]`, isn't available as input. Deserialize the whole body into any type with `json` instead: -->
입력은 항상 필드의 맵이므로, `[{"sku": "A"}]`처럼 리스트나 단일 값인 JSON 본문은 입력으로 사용할 수 없습니다. 대신 `json`로 본문 전체를 원하는 타입으로 역직렬화하세요:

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
본문이 JSON이 아니면 `400` 오류가 발생합니다. JSON이 타입에 맞지 않으면 "The 1.sku field is required."처럼 필드를 명시하는 `422` 오류가 발생합니다.

<!-- When you need the exact bytes the client sent, such as to verify a webhook's signature, use `content`. It returns `None` for `multipart/form-data` bodies: -->
웹훅의 서명을 검증할 때처럼 클라이언트가 보낸 정확한 바이트가 필요하면 `content`를 사용하세요. `multipart/form-data` 본문에 대해서는 `None`를 반환합니다:

```rust
let payload = request.content().or_abort(400)?;
let signature = request.header("stripe-signature").or_abort(400)?;

// Verify the signature against the payload...
```

<a name="old-input"></a>
<!-- ### Old input -->
### Old input

<!-- When a form fails validation, Laravel flashes its input to the session, so you can refill the form with what the user typed. Templates read it with `old`, as [Displaying errors and old input](validation.md#errors-and-old-input) shows. In a handler, call `old` on the request with the type you expect: -->
폼의 유효성 검사에 실패하면 Laravel은 입력을 세션에 플래시 데이터로 저장하므로, 사용자가 입력한 내용으로 폼을 다시 채울 수 있습니다. 템플릿에서는 [Displaying errors and old input](validation.md#errors-and-old-input)에 나와 있듯이 `old`로 이 데이터를 읽습니다. 핸들러에서는 예상하는 타입을 지정하여 요청의 `old`를 호출하세요:

```rust
let name: Option<String> = request.old("name");
let tags = request.old::<Vec<String>>("tags").unwrap_or_default();
```

<!-- `old` returns `None` when the field is absent, its value isn't the type you asked for, or the request has no session. To flash input yourself, such as after a check of your own fails, redirect with `Redirect::back().with_input(request.all())`. [Inertia](inertia.md) forms keep their own input, so they don't need `old`. -->
`old`는 필드가 없거나, 값이 요청한 타입이 아니거나, 요청에 세션이 없으면 `None`를 반환합니다. 직접 수행한 검사에 실패했을 때처럼 입력을 직접 플래시 데이터로 저장하려면 `Redirect::back().with_input(request.all())`로 리디렉션하세요. [Inertia](inertia.md) 폼은 자체적으로 입력을 유지하므로 `old`가 필요하지 않습니다.

<a name="files"></a>
<!-- ## Files -->
## Files

<a name="retrieving-uploaded-files"></a>
<!-- ### Retrieving uploaded files -->
### Retrieving uploaded files

<!-- When a user uploads an avatar or attaches photos to a post, the files arrive in a `multipart/form-data` body, and you read the form's other fields as ordinary input. Retrieve an uploaded file with `file`, which returns an `UploadedFile`: -->
사용자가 아바타를 업로드하거나 게시물에 사진을 첨부하면 파일은 `multipart/form-data` 본문으로 전달되며, 폼의 다른 필드는 일반 입력으로 읽습니다. 업로드된 파일은 `file`로 가져오며, `UploadedFile`를 반환합니다:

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
`has_file("avatar")`는 파일이 있는지 확인합니다. 비워 둔 파일 입력은 아무것도 업로드하지 않으므로, 해당 입력의 `has_file`는 `false`입니다.

<!-- File fields use "dot" notation like input, so a `multiple` input named `photos[]` gives you `photos.0`, `photos.1`, and so on. `files` returns all of them at once: -->
파일 필드는 입력과 마찬가지로 "점" 표기법을 사용하므로, 이름이 `photos[]`인 `multiple` 입력에서 `photos.0`, `photos.1` 등을 얻을 수 있습니다. `files`는 이들을 한 번에 모두 반환합니다:

```rust
for photo in request.files("photos") {
    // ...
}
```

<!-- To check a file's type and size before you use it, declare it as an `UploadedFile` field of a [validated struct](validation.md#files). -->
파일을 사용하기 전에 유형과 크기를 확인하려면, [validated struct](validation.md#files)의 `UploadedFile` 필드로 선언하세요.

<!-- A form with uploads may be up to 16 MB, and may upload at most 20 files. Give routes that accept large files a [`LimitUploads`](middleware.md#body-size) of their own, such as `.middleware(LimitUploads::megabytes(100))`, and set `SERVER_MAX_FILE_UPLOADS` to allow more files. A form over a limit gets a `413` response. -->
업로드가 포함된 폼은 최대 16 MB까지 허용되며, 파일을 최대 20개까지 업로드할 수 있습니다. 대용량 파일을 받는 라우트에는 `.middleware(LimitUploads::megabytes(100))`과 같이 별도의 [`LimitUploads`](middleware.md#body-size)를 지정하고, 더 많은 파일을 허용하려면 `SERVER_MAX_FILE_UPLOADS`를 설정하세요. 제한을 초과하는 폼에는 `413` 응답이 반환됩니다.

<a name="file-names-types-and-extensions"></a>
<!-- ### File names, types, and extensions -->
### File names, types, and extensions

<!-- An `UploadedFile` describes the uploaded file: -->
`UploadedFile`는 업로드된 파일에 대한 정보를 제공합니다:

```rust
let name = avatar.client_name();          // "Taylor's photo.PNG"
let size = avatar.size();                 // In bytes
let content_type = avatar.content_type(); // Some("image/png")
let extension = avatar.extension();       // Some("png")
```

<!-- Laravel detects `content_type` and `extension` from the file's bytes, not from the name the user gave it. They're `None` for formats it doesn't recognize, such as plain text. -->
Laravel은 사용자가 지정한 이름이 아니라 파일의 바이트에서 `content_type`와 `extension`를 감지합니다. 일반 텍스트처럼 인식하지 못하는 형식의 경우 두 값은 `None`입니다.

<!--
> [!WARNING]
> `client_name`, `client_extension`, and `client_content_type` return what the user's browser claimed. Never trust them to decide what a file is, and never use the client name as a path.
-->
> [!WARNING]
> `client_name`, `client_extension`, `client_content_type`는 사용자의 브라우저가 주장한 값을 반환합니다. 파일이 무엇인지 판단할 때 이 값을 절대 신뢰하지 말고, 클라이언트 파일 이름을 경로로 절대 사용하지 마세요.

<!-- To read the file yourself, such as to import a CSV, `bytes` returns its contents, and `path` returns where the temporary file is: -->
CSV를 가져오는 등의 목적으로 파일을 직접 읽으려는 경우, `bytes`는 파일 내용을 반환하고 `path`는 임시 파일의 위치를 반환합니다:

```rust
let contents = avatar.bytes().await?; // Vec<u8>
```

<a name="keeping-uploaded-files"></a>
<!-- ### Keeping uploaded files -->
### Keeping uploaded files

<!-- Laravel saves uploads in a temporary directory, and deletes each one once the request is done with it. To keep an upload, copy it to a [filesystem disk](filesystem.md): -->
Laravel은 업로드된 파일을 임시 디렉터리에 저장하고, 요청에서 각 파일을 더 이상 사용하지 않으면 삭제합니다. 업로드된 파일을 보관하려면 [filesystem disk](filesystem.md)에 복사하세요:

```rust
let path = avatar.store("avatars").disk("public").await?;
let path = avatar.store_as("avatars", "profile.png").disk("public").await?;
```

<!-- `store` generates a filename, and `store_as` uses yours. Both return the file's path on the disk, which you may save in your database. Leave out `.disk(..)` to use the default disk. -->
`store`은 파일 이름을 생성하고, `store_as`은 지정한 파일 이름을 사용합니다. 둘 다 디스크에 저장된 파일의 경로를 반환하며, 이 경로를 데이터베이스에 저장할 수 있습니다. 기본 디스크를 사용하려면 `.disk(..)`를 생략하세요.

<a name="input-in-middleware"></a>
<!-- ## Input in middleware -->
## Input in middleware

<!-- [Middleware](middleware.md) receive a `Request` too, with the query string already in its input. The request doesn't read its body until something asks for it, though, so fields from a form or JSON body aren't there yet. To read body input in middleware, load it first: -->
[Middleware](middleware.md)도 `Request`을 받으며, 그 입력에는 이미 쿼리 문자열이 포함되어 있습니다. 하지만 요청은 본문이 필요해질 때까지 본문을 읽지 않으므로, 폼이나 JSON 본문의 필드는 아직 입력에 없습니다. 미들웨어에서 본문 입력을 읽으려면 먼저 로드하세요:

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
미들웨어는 애플리케이션의 나머지 부분에서 사용하는 입력을 변경할 수 있습니다. 예를 들어, 해당 미들웨어 뒤의 모든 핸들러가 읽는 필드를 추가할 수 있습니다. `merge`은 입력을 추가하면서 이름이 같은 필드를 대체하고, `replace`은 모든 입력을 대체합니다. 둘 다 먼저 본문을 읽으므로 `async`입니다:

```rust
request.merge(json!({ "source": "api" })).await?;
```

<a name="transforming-input"></a>
<!-- ### Transforming input -->
### Transforming input

<!-- To change input whenever it's read, without forcing the body to load, use `transform_input`. The transform runs on the input the request has so far, and again on the body when the request reads it. `TrimStrings` and `ConvertEmptyStringsToNull` work this way. This middleware lowercases the `email` field: -->
본문을 강제로 로드하지 않고 입력을 읽을 때마다 변경하려면 `transform_input`을 사용하세요. 변환은 요청이 현재까지 가지고 있는 입력에 실행되며, 요청이 본문을 읽을 때 본문에도 다시 실행됩니다. `TrimStrings`과 `ConvertEmptyStringsToNull`는 이 방식으로 작동합니다. 이 미들웨어는 `email` 필드를 소문자로 변환합니다:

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
