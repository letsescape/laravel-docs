<!-- # Error Handling -->
# Error Handling

- [Introduction](#introduction)
- [Debug mode](#debug-mode)
- [Returning errors](#returning-errors)
    - [Defining your own errors](#defining-your-own-errors)
    - [Errors with their own status](#errors-with-their-own-status)
    - [Adding context](#adding-context)
- [HTTP errors](#http-errors)
    - [Aborting when a condition holds](#aborting-when-a-condition-holds)
    - [Headers](#headers)
- [Invalid input](#invalid-input)
- [Failures and expected outcomes](#failures-and-expected-outcomes)
    - [Reporting and carrying on](#reporting-and-carrying-on)
    - [Panics](#panics)
- [Error pages](#error-pages)
- [Customizing the error handler](#customizing-the-error-handler)
    - [Reporting errors](#reporting-errors)
    - [Ignoring errors by type](#ignoring-errors-by-type)
    - [Rendering errors](#rendering-errors)
    - [Adjusting every error response](#adjusting-every-error-response)
    - [Formatting JSON error responses](#formatting-json-error-responses)
    - [Keeping input out of old input](#keeping-input-out-of-old-input)
    - [Errors from packages](#errors-from-packages)
    - [Inspecting errors](#inspecting-errors)
- [Testing errors](#testing-errors)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When you create a new Laravel project, error handling is already configured for you. Whenever a handler returns an error (like a missing post or a failed database query), Laravel converts it into an HTTP response: JSON for API clients and an error page for browsers. When an error is a server [failure](#failures-and-expected-outcomes), Laravel also logs it so you can investigate what went wrong. -->
새 Laravel 프로젝트를 생성하면 오류 처리가 이미 구성되어 있습니다. 핸들러가 오류(예: 게시물 누락 또는 데이터베이스 쿼리 실패)를 반환할 때마다 Laravel은 이를 HTTP 응답으로 변환합니다. API 클라이언트에는 JSON을, 브라우저에는 오류 페이지를 반환합니다. 오류가 서버 [failure](#failures-and-expected-outcomes)인 경우 Laravel은 무엇이 잘못되었는지 조사할 수 있도록 로그도 남깁니다.

<!-- Whenever you need to customize how your application reports or renders errors, configure the error handler with `with_errors` in `src/app.rs`. -->
애플리케이션에서 오류를 보고하거나 렌더링하는 방식을 사용자 지정해야 할 때는 `src/app.rs`에서 `with_errors`를 사용하여 오류 핸들러를 구성하세요.

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- The `APP_DEBUG` environment variable controls how much detail Laravel exposes when a server failure occurs. When `APP_DEBUG=true`, browsers receive a detailed debug page showing the error, where it happened, its chain of causes, and the incoming request, while JSON responses include the error's type, file, and line. -->
`APP_DEBUG` 환경 변수는 서버 장애가 발생했을 때 Laravel이 얼마나 자세한 정보를 노출할지 제어합니다. `APP_DEBUG=true`이면 브라우저에는 오류, 발생 위치, 원인의 연쇄, 수신 요청을 보여 주는 상세한 디버그 페이지가 표시되고, JSON 응답에는 오류의 유형, 파일, 줄 번호가 포함됩니다.

<!-- When `APP_DEBUG=false`, Laravel replaces failure messages with `"Server Error"` so internal messages written for your logs never leak to users. The only exception is a failure raised intentionally for clients with `abort_with` (for example, `laravel::abort_with(503, "We're upgrading. Back in a minute.")`), which includes that message in JSON responses. -->
`APP_DEBUG=false`이면 Laravel은 로그용으로 작성된 내부 메시지가 사용자에게 절대 유출되지 않도록 장애 메시지를 `"Server Error"`로 대체합니다. 유일한 예외는 `abort_with`를 사용하여 클라이언트를 위해 의도적으로 발생시킨 장애(예: `laravel::abort_with(503, "We're upgrading. Back in a minute.")`)이며, 이 경우 JSON 응답에 해당 메시지가 포함됩니다.

<!-- New applications enable debug mode in `.env` for local development: -->
새 애플리케이션은 로컬 개발을 위해 `.env`에서 디버그 모드를 활성화합니다:

```ini
APP_DEBUG=true
```

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. The debug page exposes stack traces, request data, and internal error messages to your users.
-->
> [!WARNING]
> 프로덕션에서는 항상 `APP_DEBUG`를 `false`로 설정하세요. 디버그 페이지는 스택 트레이스, 요청 데이터, 내부 오류 메시지를 사용자에게 노출합니다.

<a name="returning-errors"></a>
<!-- ## Returning errors -->
## Returning errors

<!-- Handlers and middleware that can fail return `laravel::Result`. Using `?`, any type that implements `std::error::Error` converts automatically into `laravel::Error`, as does an `anyhow::Error` from a library. Unless the error specifies a status code, Laravel responds with `500 Internal Server Error`: -->
실패할 수 있는 핸들러와 미들웨어는 `laravel::Result`를 반환합니다. `?`를 사용하면 `std::error::Error`를 구현한 모든 타입과 라이브러리의 `anyhow::Error`가 자동으로 `laravel::Error`로 변환됩니다. 오류가 상태 코드를 지정하지 않으면 Laravel은 `500 Internal Server Error`로 응답합니다.

```rust
use laravel::prelude::*;

use crate::models::User;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<User>> {
    let user = User::find_or_fail(id).await?;

    Ok(Json(user))
}
```

<!-- If the database query fails, `find_or_fail` returns a `500` error. If no user matches the given ID, it returns a `404` because `ModelNotFound` carries a [status of `404`](#errors-with-their-own-status). -->
데이터베이스 쿼리가 실패하면 `find_or_fail`은 `500` 오류를 반환합니다. 주어진 ID와 일치하는 사용자가 없으면 `ModelNotFound`에 [status of `404`](#errors-with-their-own-status)가 있으므로 `404`를 반환합니다.

<!-- When you want to return a one-off error without defining a custom error type, create one from a message with `laravel::Error::msg`: -->
사용자 지정 오류 타입을 정의하지 않고 일회성 오류를 반환하려면 `laravel::Error::msg`로 메시지에서 오류를 생성합니다.

```rust
pub fn header_row(contents: &str) -> laravel::Result<&str> {
    let Some(header) = contents.lines().next() else {
        return Err(laravel::Error::msg("the import file has no header row"));
    };

    Ok(header)
}
```

<!-- Laravel treats this error as a `500` [failure](#failures-and-expected-outcomes), logging the message while showing `"Server Error"` to users outside debug mode. If you want the message returned to the client instead, use `laravel::abort_with(500, message)`. -->
Laravel은 이 오류를 `500` [failure](#failures-and-expected-outcomes)로 처리해 메시지를 기록하고, 디버그 모드가 아니면 사용자에게 `"Server Error"`를 표시합니다. 클라이언트에 메시지를 반환하려면 `laravel::abort_with(500, message)`를 사용합니다.

<a name="defining-your-own-errors"></a>
<!-- ### Defining your own errors -->
### Defining your own errors

<!-- An error type is any struct or enum that implements `std::error::Error`. New applications include the [thiserror](https://docs.rs/thiserror) crate, which derives the implementation for you. The `#[error("...")]` attribute defines the error's message and may interpolate fields by name or position: -->
오류 타입은 `std::error::Error`를 구현하는 구조체나 열거형입니다. 새 애플리케이션에는 구현을 파생해 주는 [thiserror](https://docs.rs/thiserror) 크레이트가 포함됩니다. `#[error("...")]` 속성으로 오류 메시지를 정의하고 이름이나 위치로 필드를 삽입할 수 있습니다.

```rust
#[derive(Debug, thiserror::Error)]
pub enum PaymentError {
    #[error("The card was declined: {reason}")]
    Declined { reason: String },

    #[error("The amount {0} is below the minimum")]
    BelowMinimum(u64),

    #[error("The receipt couldn't be saved")]
    Receipt(#[from] std::io::Error),
}
```

<!-- Adding `#[from]` lets `?` convert the inner error into your variant automatically, so an `std::io::Error` becomes `PaymentError::Receipt` and keeps the original `io::Error` as its cause: -->
`#[from]`을 추가하면 `?`가 내부 오류를 해당 변형으로 자동 변환합니다. 따라서 `std::io::Error`는 `PaymentError::Receipt`가 되고 원래 `io::Error`는 원인으로 유지됩니다.

```rust
pub fn save_receipt(path: &str, contents: &str) -> Result<(), PaymentError> {
    std::fs::write(path, contents)?;

    Ok(())
}
```

<a name="errors-with-their-own-status"></a>
<!-- ### Errors with their own status -->
### Errors with their own status

<!-- To associate an HTTP status code with an error type (like `409 Conflict` for a double booking), derive `Status` and add `#[status(..)]`. Returning that error from a handler with `?` then responds with that status: -->
HTTP 상태 코드를 오류 유형과 연결하려면(예: 중복 예약에 대한 `409 Conflict`) `Status`를 derive하고 `#[status(..)]`를 추가하세요. 그러면 핸들러에서 `?`를 사용하여 해당 오류를 반환할 때 그 상태 코드로 응답합니다:

```rust
use laravel::errors::Status;

#[derive(Debug, thiserror::Error, Status)]
#[error("This time slot is already booked")]
#[status(409)]
pub struct BookingConflict;
```

<!-- On an enum, you may give each variant its own status. Any variant without a `#[status(..)]` attribute defaults to `500`: -->
열거형에서는 변형마다 상태를 지정할 수 있습니다. `#[status(..)]` 속성이 없는 변형의 기본값은 `500`입니다.

```rust
use laravel::errors::Status;

#[derive(Debug, thiserror::Error, Status)]
pub enum PaymentError {
    #[error("The card was declined: {reason}")]
    #[status(402)]
    Declined { reason: String },

    #[error("The amount {0} is below the minimum")]
    #[status(422)]
    BelowMinimum(u64),

    #[error("The receipt couldn't be saved")]
    Receipt(#[from] std::io::Error),
}
```

<!-- The status may be a numeric code (`402`) or a `StatusCode` constant (`StatusCode::PAYMENT_REQUIRED`). -->
상태는 숫자 코드(`402`) 또는 `StatusCode` 상수(`StatusCode::PAYMENT_REQUIRED`)일 수 있습니다.

<!-- You can't derive `Status` on an error type defined in another crate. Instead, map its status inside `with_errors` in `src/app.rs`. Mapping a type there also overrides a derived status, like one from a package: -->
다른 크레이트에 정의된 오류 타입에는 `Status`을 derive할 수 없습니다. 대신 `src/app.rs`의 `with_errors` 안에서 해당 상태를 매핑합니다. 여기에서 타입을 매핑하면 패키지에서 제공하는 상태처럼 derive된 상태도 재정의합니다:

```rust
use laravel::prelude::*;

Application::configure()
    .with_errors(|errors, _| {
        errors.status::<laravel::db::DatabaseError>(503);
    })
```

<!-- To assign a status to a single error at the point you return it, wrap it with `laravel::Error::new`: -->
오류를 반환하는 시점에 해당 오류 하나에 상태를 할당하려면 `laravel::Error::new`으로 감쌉니다:

```rust
return Err(laravel::Error::new(409, BookingConflict));
```

<a name="adding-context"></a>
<!-- ### Adding context -->
### Adding context

<!-- Low-level errors such as `"No such file or directory"` rarely explain what your application was doing when they happened. To attach context for your logs, call `context` or `with_context` on any `Result`. The `ErrorContext` trait is included in the [prelude](prelude.md): -->
`"No such file or directory"` 같은 저수준 오류만으로는 발생 당시 애플리케이션이 무엇을 하고 있었는지 알기 어렵습니다. 로그에 컨텍스트를 추가하려면 `Result`에서 `context`나 `with_context`를 호출합니다. `ErrorContext` 트레이트는 [prelude](prelude.md)에 포함됩니다.

```rust
use laravel::prelude::*;

let license = tokio::fs::read_to_string("license.txt")
    .await
    .context("the license can't be read")?;

let post = Post::find_or_fail(id)
    .await
    .with_context(|| format!("the post `{id}` can't be loaded"))?;
```

<!-- The context becomes the outer message and the original error becomes its cause, so your logs read ``the post `42` can't be loaded: no such table: posts``. The error keeps its original type, caller location, and status code, so a `404` with context is still a `404` and JSON logs still report the underlying error type rather than `anyhow::Error`. -->
컨텍스트는 바깥쪽 메시지가 되고 원래 오류는 원인이 되므로 로그는 ``the post `42` can't be loaded: no such table: posts``처럼 표시됩니다. 오류의 원래 타입, 호출 위치, 상태 코드는 유지되므로 컨텍스트를 추가한 `404`도 여전히 `404`이며, JSON 로그도 `anyhow::Error` 대신 실제 오류 타입을 보고합니다.

<!-- Context is meant for developers, not end users. Laravel logs and reports it and displays it on the [debug page](#debug-mode), but omits it from normal responses so you can safely include IDs or tenant names. A `404` with context still responds with `"Not Found"`. To customize the message users see, customize your [error pages](#error-pages). -->
컨텍스트는 최종 사용자가 아닌 개발자를 위한 정보입니다. Laravel은 이를 기록하고 보고하며 [debug page](#debug-mode)에 표시하지만 일반 응답에서는 제외하므로 ID나 테넌트 이름을 안전하게 포함할 수 있습니다. 컨텍스트가 있는 `404`도 `"Not Found"`로 응답합니다. 사용자에게 표시할 메시지를 바꾸려면 [error pages](#error-pages)를 수정하세요.

<a name="http-errors"></a>
<!-- ## HTTP errors -->
## HTTP errors

<!-- Sometimes a handler needs to stop and return an HTTP status directly (`404 Not Found` or `403 Forbidden`, for example). The `abort!` macro returns from the handler immediately using the status code and optional message you provide. For example, if your `User` model has a `banned` field, this handler hides profiles of banned users: -->
때로는 핸들러가 처리를 중단하고 HTTP 상태 코드(예: `404 Not Found` 또는 `403 Forbidden`)를 직접 반환해야 합니다. `abort!` 매크로는 제공한 상태 코드와 선택적 메시지를 사용하여 핸들러에서 즉시 반환합니다. 예를 들어 `User` 모델에 `banned` 필드가 있다면, 다음 핸들러는 차단된 사용자의 프로필을 숨깁니다:

```rust
use laravel::prelude::*;

use crate::models::User;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<User>> {
    let user = User::find_or_fail(id).await?;

    if user.banned {
        laravel::abort!(404);
    }

    Ok(Json(user))
}
```

<!-- The status may be a number or a `StatusCode`, and the optional message accepts `format!` arguments: -->
상태는 숫자나 `StatusCode`로 지정할 수 있으며 선택적 메시지는 `format!` 인수를 받습니다.

```rust
laravel::abort!(StatusCode::FORBIDDEN);

laravel::abort!(409, "The name `{}` is taken.", user.name);
```

<!-- To turn an `Option::None` into an HTTP error, call `or_abort`. Its `OrAbort` trait is included in the [prelude](prelude.md): -->
`Option::None`을 HTTP 오류로 바꾸려면 `or_abort`를 호출합니다. `OrAbort` 트레이트는 [prelude](prelude.md)에 포함됩니다.

```rust
let user = User::find(id).await?.or_abort(404)?;
```

<a name="aborting-when-a-condition-holds"></a>
<!-- ### Aborting when a condition holds -->
### Aborting when a condition holds

<!-- You may abort conditionally with `abort_if` (which fails when the condition is `true`) and `abort_unless` (which fails when it's `false`). For example, if your `Post` model has a `user_id` field, this handler allows only the post's author to edit it: -->
`abort_if`(조건이 `true`이면 실패)와 `abort_unless`(조건이 `false`이면 실패)로 조건에 따라 중단할 수 있습니다. 예를 들어 `Post` 모델에 `user_id` 필드가 있다면 다음 핸들러는 게시물 작성자만 수정할 수 있도록 합니다.

```rust
use laravel::prelude::*;
use laravel::view::View;

use crate::models::{Post, User};

pub async fn edit(
    user: Authenticated<User>,
    Params(id): Params<i64>,
) -> laravel::Result<View> {
    let post = Post::find_or_fail(id).await?;

    laravel::abort_if(post.user_id != user.id, 403)?;

    Ok(view("posts.edit", data! { post }))
}
```

<!-- For reusable permission checks across multiple handlers, a [policy](authorization.md) is usually clearer than repeating conditions in each handler. -->
여러 핸들러에서 재사용하는 권한 검사는 각 핸들러에서 조건을 반복하는 것보다 [policy](authorization.md)를 사용하는 편이 보통 더 명확합니다.

<a name="headers"></a>
<!-- ### Headers -->
### Headers

<!-- Any error may carry response headers, such as `Retry-After` on a `429 Too Many Requests` response, and Laravel includes them whether the error renders as JSON or HTML. The `abort` and `abort_with` functions build an `Error` without returning it immediately, so you may attach headers before returning: -->
모든 오류에는 `429 Too Many Requests` 응답의 `Retry-After` 같은 응답 헤더를 포함할 수 있으며, Laravel은 JSON과 HTML 중 어떤 형식으로 렌더링하든 헤더를 포함합니다. `abort`와 `abort_with` 함수는 즉시 반환하지 않고 `Error`를 생성하므로 반환 전에 헤더를 붙일 수 있습니다.

```rust
return Err(laravel::abort(429).with_header("retry-after", "60"));
```

<a name="invalid-input"></a>
<!-- ## Invalid input -->
## Invalid input

<!-- Validation rules catch most invalid input before your handler runs. When your handler discovers a problem that rules can't express, such as an email address that has already been invited, return an `InvalidInput` error with a message for each invalid field using the `invalid!` macro: -->
유효성 검증 규칙은 핸들러 실행 전에 대부분의 잘못된 입력을 잡아냅니다. 이미 초대된 이메일 주소처럼 규칙으로 표현할 수 없는 문제를 핸들러가 발견했다면, `invalid!` 매크로로 잘못된 각 필드의 메시지를 담은 `InvalidInput` 오류를 반환합니다.

```rust
use laravel::validation::invalid;

invalid!(email => "That email is already invited.");
```

<!-- Laravel treats `InvalidInput` as a failed [validation](validation.md#adding-errors-after-validation). For browser form submissions, Laravel redirects back to the form with the errors and old input. For API requests, Laravel responds with `422 Unprocessable Content` and a JSON payload listing each field's errors: -->
Laravel은 `InvalidInput`을 [validation](validation.md#adding-errors-after-validation) 실패로 처리합니다. 브라우저 폼 제출에서는 오류와 이전 입력을 담아 폼으로 되돌려 보냅니다. API 요청에는 각 필드의 오류를 나열한 JSON 페이로드와 `422 Unprocessable Content`로 응답합니다.

```json
{
    "message": "That email is already invited.",
    "errors": {
        "email": ["That email is already invited."]
    }
}
```

<!-- To learn more about defining validation rules and returning validation errors, check out the [validation guide](validation.md). -->
유효성 검증 규칙 정의와 오류 반환에 관한 자세한 내용은 [validation guide](validation.md)를 참고하세요.

<a name="failures-and-expected-outcomes"></a>
<!-- ## Failures and expected outcomes -->
## Failures and expected outcomes

<!-- Laravel handles errors differently depending on their HTTP status code: -->
Laravel은 HTTP 상태 코드에 따라 오류를 다르게 처리합니다:

<!--
- **Failures** have a `5xx` server status (`500` or `503`, for example). Laravel reports them by logging the error and passing it to your [reporters](#reporting-errors), and hides their internal message from users unless you raised the error with `abort_with`.
- **Expected outcomes** have any non-`5xx` status, usually a `4xx` client status like `404`, `403`, or `422`. Laravel doesn't report them. JSON responses include the error's message, while HTML error pages display its status.

<a name="reporting-and-carrying-on"></a>
-->
- **실패**는 `5xx` 서버 상태 코드(예: `500` 또는 `503`)를 갖습니다. Laravel은 오류를 로그에 기록하고 [reporters](#reporting-errors)에 전달하여 보고하며, `abort_with`로 오류를 발생시킨 경우가 아니면 내부 메시지를 사용자에게 숨깁니다.
- **예상된 결과**는 `5xx`가 아닌 상태 코드를 가지며, 대개 `404`, `403`, `422`와 같은 `4xx` 클라이언트 상태 코드입니다. Laravel은 이를 보고하지 않습니다. JSON 응답에는 오류 메시지가 포함되며, HTML 오류 페이지에는 해당 상태가 표시됩니다.

<a name="reporting-and-carrying-on"></a>
<!-- ### Reporting and carrying on -->
### Reporting and carrying on

<!-- Sometimes a failure shouldn't break the entire request. For example, a product page can still render without its recommendations, even though you want to know that the recommendation service is down. Call `laravel::report` to log and report the error while your handler continues. -->
실패가 전체 요청을 중단시켜서는 안 되는 경우도 있습니다. 예를 들어 추천 서비스가 중단된 사실은 알아야 하지만 상품 페이지는 추천 없이도 렌더링할 수 있습니다. `laravel::report`를 호출하면 핸들러를 계속 실행하면서 오류를 기록하고 보고합니다.

<!-- This handler fetches recommendations with the [HTTP client](http-client.md). If the request fails, it reports the error and renders the page with an empty list: -->
다음 핸들러는 [HTTP client](http-client.md)로 추천을 가져옵니다. 요청이 실패하면 오류를 보고하고 빈 목록으로 페이지를 렌더링합니다.

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::view::View;

use crate::models::Product;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<View> {
    let product = Product::find_or_fail(id).await?;

    let recommendations = client::get(format!(
        "https://recommendations.example.com/products/{id}",
    ))
        .ensure_successful()
        .await
        .and_then(|response| response.json::<Vec<serde_json::Value>>())
        .unwrap_or_else(|error| {
            laravel::report(error);

            Vec::new()
        });

    Ok(view("products.show", data! { product, recommendations }))
}
```

<!-- `laravel::report` logs the error with the request's [context](logging.md#adding-context) and passes it to your reporters. It skips expected outcomes, so `laravel::report(laravel::abort(404))` does nothing. -->
`laravel::report`는 요청의 [context](logging.md#adding-context)와 함께 오류를 기록하고 리포터에 전달합니다. 예상 가능한 결과는 건너뛰므로 `laravel::report(laravel::abort(404))`는 아무 작업도 하지 않습니다.

<a name="panics"></a>
<!-- ### Panics -->
### Panics

<!-- If a handler panics, Laravel catches the panic, [logs](logging.md#errors-and-panics) the file and line where it happened, and renders a `500` response while your application continues serving other requests. Even so, return `Result` errors for failures you anticipate and reserve panics for bugs. -->
핸들러에서 패닉이 발생하면 Laravel이 이를 잡아 발생한 파일과 줄을 [logs](logging.md#errors-and-panics)에 기록하고 `500` 응답을 렌더링하며, 애플리케이션은 다른 요청을 계속 처리합니다. 그래도 예상 가능한 실패에는 `Result` 오류를 반환하고 패닉은 버그에만 사용하세요.

<a name="error-pages"></a>
<!-- ## Error pages -->
## Error pages

<!-- Requests that [want JSON](requests.md#content-negotiation), along with every request to a route in the `api` group, receive errors as JSON (`{ "message": "Not Found" }`). All other requests receive an HTML error page. -->
[want JSON](requests.md#content-negotiation) 요청과 `api` 그룹의 라우트로 보내는 모든 요청은 오류를 JSON(`{ "message": "Not Found" }`)으로 받습니다. 그 외의 모든 요청은 HTML 오류 페이지를 받습니다.

<!-- In JSON responses, `"message"` comes from the error that set the status code, whether passed to `abort!` or `abort_with`, or defined with `#[error("...")]` on an error type that [derives `Status`](#errors-with-their-own-status): -->
JSON 응답의 `"message"`은 상태 코드를 설정한 오류에서 가져옵니다. 이 오류는 `abort!` 또는 `abort_with`에 전달된 것이거나, [derives `Status`](#errors-with-their-own-status) 오류 타입에 `#[error("...")]`으로 정의된 것일 수 있습니다:

```rust
laravel::abort!(404, "That post doesn't exist.");
```

<!-- For example, returning `BookingConflict` (`409`) produces `"This time slot is already booked"`, even if you attached internal context. A missing model produces `ModelNotFound`'s message naming the model and key, while server failures return `"Server Error"` unless debug mode is enabled or you used `abort_with`. -->
예를 들어 `BookingConflict`(`409`)을 반환하면 내부 컨텍스트를 첨부했더라도 `"This time slot is already booked"`가 생성됩니다. 모델이 없으면 모델과 키를 명시하는 `ModelNotFound`의 메시지가 생성되며, 서버 장애는 디버그 모드가 활성화되어 있거나 `abort_with`를 사용한 경우가 아니면 `"Server Error"`를 반환합니다.

<!-- HTML error pages display the status code and reason phrase (`"404 Not Found"` or `"503 Service Unavailable"`), whether debug mode is on or off. A `403` page displays the error's message instead so a [policy's denial](authorization.md#denying-with-a-message) can explain why access was refused. When debug mode is on, server failures render the debug page instead. -->
HTML 오류 페이지는 디버그 모드의 활성화 여부와 관계없이 상태 코드와 사유 구문(`"404 Not Found"` 또는 `"503 Service Unavailable"`)을 표시합니다. `403` 페이지는 대신 오류 메시지를 표시하므로 [policy's denial](authorization.md#denying-with-a-message)에서 액세스가 거부된 이유를 설명할 수 있습니다. 디버그 모드가 활성화된 경우 서버 장애가 발생하면 대신 디버그 페이지를 렌더링합니다.

<!-- To customize your error pages, create a [view](views.md) named after the status code, like `resources/views/errors/404.html`. You may also create fallback views at `errors/4xx.html` and `errors/5xx.html` for any status without a dedicated view. Each view receives `status` and `message`: -->
오류 페이지를 사용자 지정하려면 `resources/views/errors/404.html`처럼 상태 코드의 이름을 딴 [view](views.md)를 생성합니다. 전용 뷰가 없는 상태에 대비해 `errors/4xx.html`와 `errors/5xx.html`에 폴백 뷰를 생성할 수도 있습니다. 각 뷰는 `status`와 `message`를 전달받습니다:

```html
{% extends "layouts.app" %}

{% block content %}
    <h1>{{ status }}</h1>
    <p>{{ message }}</p>
{% endblock %}
```

<!-- If your application uses [Inertia](inertia.md), you may render errors with a frontend page component instead. Return the component's name from your `HandleInertiaRequests` middleware's `error_page` method. The component receives an `error` prop holding `status` and `message`, along with your shared props. New applications include an `Error` page component you can customize: -->
[Inertia](inertia.md)를 사용하는 애플리케이션은 프런트엔드 페이지 컴포넌트로 오류를 렌더링할 수도 있습니다. `HandleInertiaRequests` 미들웨어의 `error_page` 메서드에서 컴포넌트 이름을 반환합니다. 컴포넌트는 공유 props와 함께 `status`, `message`가 담긴 `error` prop을 받습니다. 새 애플리케이션에는 수정할 수 있는 `Error` 페이지 컴포넌트가 포함됩니다.

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
```

<!-- To learn more about setting titles and other metadata on error pages, check out the head metadata guide's section on [error pages](head.md#error-pages). -->
오류 페이지의 제목과 다른 메타데이터 설정은 head 메타데이터 가이드의 [error pages](head.md#error-pages) 절을 참고하세요.

<a name="customizing-the-error-handler"></a>
<!-- ## Customizing the error handler -->
## Customizing the error handler

<!-- To customize how your application reports and renders errors, call `with_errors` in `src/app.rs`. Its closure receives the `Errors` builder and your application's configuration, so you may conditionally register reporters when an error tracker's key is configured: -->
오류 보고와 렌더링을 바꾸려면 `src/app.rs`에서 `with_errors`를 호출합니다. 클로저는 `Errors` 빌더와 애플리케이션 설정을 받으므로 오류 추적 서비스의 키가 설정되어 있을 때만 리포터를 등록할 수 있습니다.

```rust
use laravel::prelude::*;

Application::configure()
    .with_errors(|errors, config| {
        // ...
    })
```

<a name="reporting-errors"></a>
<!-- ### Reporting errors -->
### Reporting errors

<!-- Laravel logs every server failure automatically. To also send failures of a specific type to an external service, register a reporter for that type inside `with_errors`: -->
Laravel은 모든 서버 실패를 자동으로 기록합니다. 특정 타입의 실패를 외부 서비스에도 보내려면 `with_errors` 안에서 해당 타입의 리포터를 등록합니다.

```rust
errors.report(|error: &PaymentError| {
    // Send the error to your error tracker...
});
```

<!-- To report every failure regardless of its type, use `report_all`. Its closure receives `laravel::Error`, which you may [inspect](#inspecting-errors): -->
타입과 관계없이 모든 실패를 보고하려면 `report_all`을 사용합니다. 클로저는 [inspect](#inspecting-errors)할 수 있는 `laravel::Error`를 받습니다.

```rust
errors.report_all(|error| {
    // Send every failure to your error tracker...
});
```

<!-- By default, Laravel captures stack traces only when `APP_DEBUG=true`. If your error reporter needs stack traces in production, enable `capture_backtraces` inside `with_errors` and read the frames with `error.frames()`: -->
기본적으로 Laravel은 `APP_DEBUG=true`일 때만 스택 트레이스를 캡처합니다. 프로덕션에서 오류 리포터에 스택 트레이스가 필요한 경우 `with_errors` 안에서 `capture_backtraces`을 활성화하고 `error.frames()`으로 프레임을 읽습니다:

```rust
errors
    .capture_backtraces(true)
    .report_all(|error| {
        let frames = error.frames();

        // ...
    });
```

<!-- Laravel captures backtraces only for `5xx` failures and caught panics, skips `4xx` client errors, and keeps stack traces out of HTTP responses while `APP_DEBUG=false`. To include source file names and line numbers in release builds, add `debug = "line-tables-only"` under `[profile.release]` in your `Cargo.toml`. -->
Laravel은 `5xx` 장애와 포착된 패닉에 대해서만 백트레이스를 캡처하고, `4xx` 클라이언트 오류는 건너뛰며, `APP_DEBUG=false`인 동안 HTTP 응답에 스택 트레이스를 포함하지 않습니다. 릴리스 빌드에 소스 파일 이름과 줄 번호를 포함하려면 `Cargo.toml`의 `[profile.release]` 아래에 `debug = "line-tables-only"`을 추가합니다.

<!-- On Laravel Cloud, turning on error monitoring for an environment sets the `LARAVEL_CLOUD_ERROR_MONITORING` variable, which turns `capture_backtraces` on without any change to your application. It also sends every reported failure to the environment's Issues page, with its stack trace and what was running: a request's method, URL, route, and headers, or a command's name and command line. -->
Laravel Cloud에서 환경의 오류 모니터링을 켜면 `LARAVEL_CLOUD_ERROR_MONITORING` 변수가 설정되어 애플리케이션을 변경하지 않아도 `capture_backtraces`가 활성화됩니다. 또한 보고된 모든 실패를 스택 트레이스와 실행 중이던 작업의 정보와 함께 해당 환경의 Issues 페이지로 전송합니다. 요청의 경우 메서드, URL, 라우트, 헤더가 포함되고, 명령어의 경우 이름과 명령줄이 포함됩니다.

<a name="ignoring-errors-by-type"></a>
<!-- ### Ignoring errors by type -->
### Ignoring errors by type

<!-- To keep expected failures out of your logs and reporters, ignore their type with `dont_report`. For example, an application that already retries failed calls to a partner API might ignore [HTTP client](http-client.md) errors: -->
예상되는 실패를 로그와 리포터에서 제외하려면 `dont_report`로 타입을 무시합니다. 예를 들어 파트너 API 호출 실패를 이미 재시도하는 애플리케이션은 [HTTP client](http-client.md) 오류를 무시할 수 있습니다.

```rust
use laravel::http::client;

errors.dont_report::<client::Error>();
```

<!-- Ignored errors still render responses as usual. -->
무시한 오류도 평소처럼 응답을 렌더링합니다.

<a name="rendering-errors"></a>
<!-- ### Rendering errors -->
### Rendering errors

<!-- To render a specific error type your own way, register a renderer with `render`. Your closure receives the error, the request, and the error's status code, and returns `Option<Response>`. Returning `None` falls back to Laravel's default rendering. -->
특정 오류 타입을 원하는 방식으로 렌더링하려면 `render`로 렌더러를 등록합니다. 클로저는 오류, 요청, 오류 상태 코드를 받아 `Option<Response>`를 반환합니다. `None`을 반환하면 Laravel의 기본 렌더링을 사용합니다.

<!-- Laravel sends whatever response your renderer returns, so include the status code or the response will be `200 OK`. Check `request.wants_json()` when your renderer serves both API clients and browsers. For example, this renderer returns the decline reason as JSON for API clients and renders an [Inertia page](inertia.md#rendering-an-error-as-a-page) for browsers: -->
Laravel은 렌더러가 반환한 응답을 그대로 보내므로 상태 코드를 포함해야 합니다. 없으면 `200 OK`가 됩니다. API 클라이언트와 브라우저를 모두 처리하는 렌더러에서는 `request.wants_json()`을 확인하세요. 예를 들어 다음 렌더러는 API 클라이언트에 거부 이유를 JSON으로 반환하고 브라우저에는 [Inertia page](inertia.md#rendering-an-error-as-a-page)를 렌더링합니다.

```rust
use laravel::inertia::props;
use serde_json::json;

errors.render(|error: &PaymentError, request, status| {
    let PaymentError::Declined { reason } = error else {
        return None;
    };

    if request.wants_json() {
        let body = json!({
            "message": error.to_string(),
            "reason": reason,
        });

        return Some((status, Json(body)).into_response());
    }

    let page = request
        .inertia()?
        .render("Billing/CardDeclined", props! { reason => reason });

    Some((status, page).into_response())
});
```

<!-- If your application uses Inertia, you may also use `render` with `TokenMismatch` to redirect users back to their form with a message when a CSRF token expires. To learn more, check out the Inertia guide's section on [expired pages](inertia.md#expired-pages). -->
애플리케이션에서 Inertia를 사용한다면 CSRF 토큰이 만료될 때 `render`와 `TokenMismatch`를 함께 사용하여 사용자에게 메시지를 표시하고 폼으로 다시 리다이렉트할 수도 있습니다. 자세한 내용은 Inertia 가이드의 [expired pages](inertia.md#expired-pages) 섹션을 참고하세요.

<a name="adjusting-every-error-response"></a>
<!-- ### Adjusting every error response -->
### Adjusting every error response

<!-- To modify every rendered error response, register a callback with `respond`. It receives the rendered `Response`, the error, and the request, and returns the response to send. For example, this responder prevents browsers and proxies from caching error pages: -->
렌더링된 모든 오류 응답을 수정하려면 `respond`로 콜백을 등록합니다. 렌더링된 `Response`, 오류, 요청을 받아 전송할 응답을 반환합니다. 예를 들어 다음 응답 처리기는 브라우저와 프록시가 오류 페이지를 캐시하지 못하도록 합니다.

```rust
errors.respond(|response, _error, _request| {
    response.with_header("cache-control", "no-store")
});
```

<a name="formatting-json-error-responses"></a>
<!-- ### Formatting JSON error responses -->
### Formatting JSON error responses

<!-- If your API requires every error to follow a shared schema (such as RFC 7807 Problem Details), use `respond` with `errors::public_message` and `response.with_body`. Calling `public_message` gives you the client-safe message without developer context or internal failure details outside debug mode, and `with_body` replaces the body while keeping the status code and headers such as `Retry-After`: -->
API의 모든 오류가 공통 스키마(예: RFC 7807 Problem Details)를 따라야 한다면 `respond`를 `errors::public_message` 및 `response.with_body`와 함께 사용합니다. `public_message`를 호출하면 디버그 모드 외에는 개발자 컨텍스트나 내부 오류 세부 정보가 포함되지 않은 클라이언트에 안전한 메시지를 얻을 수 있으며, `with_body`는 상태 코드와 `Retry-After` 같은 헤더를 유지하면서 본문을 교체합니다:

```rust
use laravel::errors;
use laravel::validation::InvalidInput;
use serde_json::json;

errors.respond(|response, error, request| {
    if !request.expects_json() {
        return response;
    }

    let status = response.status();

    let mut body = json!({
        "type": "about:blank",
        "title": status.canonical_reason().unwrap_or("Error"),
        "status": status.as_u16(),
        "detail": errors::public_message(error),
    });

    if let Some(invalid) = error.downcast_ref::<InvalidInput>() {
        body["errors"] = json!(invalid);
    }

    response
        .with_body(Json(body))
        .with_header("content-type", "application/problem+json")
});
```

<!-- To inspect or reformat rendered errors only on specific routes, call `response.error()` inside a route middleware. It returns `Some(&laravel::Error)` when the error handler rendered the response, and `None` for normal responses. Unmatched `404` and `405` requests skip route middleware, so prefer `errors.respond` when you want one format across your entire API. -->
특정 라우트에서만 렌더링된 오류를 검사하거나 형식을 변경하려면 라우트 미들웨어 안에서 `response.error()`를 호출합니다. 오류 핸들러가 응답을 렌더링한 경우에는 `Some(&laravel::Error)`를, 일반 응답에는 `None`을 반환합니다. 일치하는 라우트가 없는 `404` 및 `405` 요청은 라우트 미들웨어를 건너뛰므로, API 전체에 하나의 형식을 적용하려면 `errors.respond`를 사용하는 것이 좋습니다.

<a name="keeping-input-out-of-old-input"></a>
<!-- ### Keeping input out of old input -->
### Keeping input out of old input

<!-- When an invalid form redirects back, Laravel flashes the submitted fields to the session as [old input](validation.md#errors-and-old-input). Laravel never flashes `password`, `password_confirmation`, or `current_password`. To exclude additional sensitive fields, list them with `dont_flash`, using "dot" notation for nested fields: -->
잘못된 폼이 되돌아갈 때 Laravel은 제출한 필드를 [old input](validation.md#errors-and-old-input)으로 세션에 플래시 저장합니다. `password`, `password_confirmation`, `current_password`는 절대 플래시 저장하지 않습니다. 다른 민감한 필드를 제외하려면 중첩 필드에 점 표기법을 사용해 `dont_flash`로 나열합니다.

```rust
errors.dont_flash(["ssn", "card.number", "card.cvc"]);
```

<a name="errors-from-packages"></a>
<!-- ### Errors from packages -->
### Errors from packages

<!-- Packages configure their own errors through `app.errors()` in their service provider's `register` method, using the same `Errors` builder as `with_errors`. Your application's `with_errors` runs after every service provider, so your status mappings override a package's for the same error type, and your renderers run first (returning `None` falls back to the package's renderer). To learn more about registering errors in a package, check out the package development guide's section on [errors](packages.md#errors). -->
패키지는 서비스 프로바이더의 `register` 메서드에서 `app.errors()`로 오류를 설정하며 `with_errors`와 같은 `Errors` 빌더를 사용합니다. 애플리케이션의 `with_errors`는 모든 서비스 프로바이더 이후에 실행되므로 같은 오류 타입에 대한 상태 매핑은 패키지 설정을 덮어쓰고 애플리케이션 렌더러가 먼저 실행됩니다(`None`을 반환하면 패키지 렌더러를 사용). 패키지의 오류 등록은 패키지 개발 가이드의 [errors](packages.md#errors) 절을 참고하세요.

<a name="inspecting-errors"></a>
<!-- ### Inspecting errors -->
### Inspecting errors

<!-- Inside reporters, responders, and tests, you may inspect a `laravel::Error` with these methods: -->
리포터, 응답자, 테스트 내부에서 다음 메서드를 사용하여 `laravel::Error`를 살펴볼 수 있습니다:

<!--
| Method | Returns |
| --- | --- |
| `status()` | Its status code (for example, `StatusCode::PAYMENT_REQUIRED`). |
| `is::<PaymentError>()` | Whether it's a `PaymentError`. |
| `downcast_ref::<PaymentError>()` | The underlying `PaymentError`, if it is one. |
| `chain()` | Its context messages, followed by the error and its causes. |
| `location()` | Where it was created (for example, `src/http/handlers/orders.rs:42:31`). |
| `frames()` | Structured stack `Frame` values (`function`, `file`, `line`, `column`, `in_app`), most recent call first, or a single frame from `location()`. |
-->
| 메서드 | 반환 값 |
| --- | --- |
| `status()` | 상태 코드(예: `StatusCode::PAYMENT_REQUIRED`). |
| `is::<PaymentError>()` | `PaymentError`인지 여부. |
| `downcast_ref::<PaymentError>()` | 해당하는 경우 내부의 `PaymentError`. |
| `chain()` | 컨텍스트 메시지와 그 뒤에 이어지는 오류 및 원인. |
| `location()` | 생성된 위치(예: `src/http/handlers/orders.rs:42:31`). |
| `frames()` | 가장 최근 호출부터 정렬된 구조화된 스택 `Frame` 값(`function`, `file`, `line`, `column`, `in_app`) 또는 `location()`의 단일 프레임. |

<a name="testing-errors"></a>
<!-- ## Testing errors -->
## Testing errors

<!-- In [HTTP tests](testing.md), each response retains the error it was rendered from, so you may assert directly on error types rather than matching HTML text. Use `assert_error` to check the rendered error's type, `assert_reported` and `assert_not_reported` to check whether a specific error type was reported (including via `laravel::report`), and `assert_nothing_reported` to verify that no failures were reported at all: -->
[HTTP tests](testing.md)에서 각 응답은 렌더링에 사용한 오류를 보관하므로 HTML 텍스트를 맞추는 대신 오류 타입을 직접 검증할 수 있습니다. `assert_error`는 렌더링된 오류 타입을 확인하고, `assert_reported`와 `assert_not_reported`는 특정 오류 타입의 보고 여부(`laravel::report`를 통한 보고 포함)를 확인하며, `assert_nothing_reported`는 보고된 실패가 전혀 없는지 검증합니다.

```rust
use laravel::http::client;
use laravel::model::create;
use laravel::testing::prelude::*;

use crate::models::Product;

#[laravel::test]
async fn a_declined_card_is_a_payment_error(app: Application) {
    app.post("/checkout")
        .await
        .assert_payment_required()
        .assert_error::<PaymentError>()
        .assert_nothing_reported();
}

#[laravel::test]
async fn products_show_without_recommendations(app: Application) -> laravel::Result<()> {
    let product = create!(Product { name: "Desk lamp" }).await?;

    let _http = client::fake()
        .with("recommendations.example.com/*", client::failed_connection());

    app.get(format!("/products/{}", product.id))
        .await
        .assert_ok()
        .assert_reported::<client::Error>();

    Ok(())
}
```
