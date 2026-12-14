<!-- # Error Handling -->
# Error Handling

<!--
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
    - [Keeping input out of old input](#keeping-input-out-of-old-input)
    - [Errors from packages](#errors-from-packages)
    - [Inspecting errors](#inspecting-errors)
- [Testing errors](#testing-errors)

<a name="introduction"></a>
-->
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
    - [Keeping input out of old input](#keeping-input-out-of-old-input)
    - [Errors from packages](#errors-from-packages)
    - [Inspecting errors](#inspecting-errors)
- [Testing errors](#testing-errors)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every application runs into errors: a user asks for a post that doesn't exist, a visitor opens a page they aren't allowed to see, or the database stops answering. When you create a Laravel project, error handling for all of these is already set up. Return an error from a handler, and Laravel renders it as a response: JSON for clients that expect JSON, and an error page for everyone else. When the error is a [failure](#failures-and-expected-outcomes), such as a lost database connection, Laravel also logs it, so you can find out what went wrong. -->
모든 애플리케이션에는 오류가 발생합니다. 사용자가 존재하지 않는 게시물을 요청하거나, 방문자가 접근 권한이 없는 페이지를 열거나, 데이터베이스가 응답하지 않을 수 있습니다. Laravel 프로젝트를 생성하면 이러한 모든 상황에 대한 오류 처리가 이미 설정되어 있습니다. 핸들러에서 오류를 반환하면 Laravel은 이를 응답으로 렌더링합니다. JSON을 기대하는 클라이언트에는 JSON을, 그 외에는 오류 페이지를 반환합니다. 데이터베이스 연결 끊김처럼 오류가 [failure](#failures-and-expected-outcomes)인 경우, Laravel은 무엇이 잘못되었는지 파악할 수 있도록 로그도 기록합니다.

<!-- To change how your application reports and renders errors, call `with_exceptions` in `src/app.rs`, as [Customizing the error handler](#customizing-the-error-handler) describes. -->
애플리케이션이 오류를 보고하고 렌더링하는 방식을 변경하려면 [Customizing the error handler](#customizing-the-error-handler)의 설명에 따라 `src/app.rs`에서 `with_exceptions`를 호출하세요.

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- The `APP_DEBUG` environment variable decides how much detail a failure shows. With `APP_DEBUG=true`, a failure renders a detailed page with the error, where it happened, the errors that caused it, and the request, and JSON responses gain the error's type, file, and line. Without debug mode, a failure's message shows as "Server Error", so a message written for your logs never reaches your users. Only a failure you raise for your users with `abort_with`, such as `laravel::abort_with(503, "We're upgrading. Back in a minute.")`, shows its message, and only as JSON. -->
`APP_DEBUG` 환경 변수는 실패 시 표시할 정보의 상세 수준을 결정합니다. `APP_DEBUG=true`이면 실패 시 오류, 발생 위치, 원인이 된 오류, 요청이 포함된 상세 페이지를 렌더링하며, JSON 응답에는 오류의 타입, 파일, 줄 정보가 추가됩니다. 디버그 모드를 사용하지 않으면 실패 메시지가 "Server Error"로 표시되므로 로그용으로 작성한 메시지가 사용자에게 전달되지 않습니다. `laravel::abort_with(503, "We're upgrading. Back in a minute.")`처럼 `abort_with`를 사용하여 사용자를 위해 발생시킨 실패만 메시지를 표시하며, 이 경우에도 JSON으로만 표시합니다.

<!-- New applications set `APP_DEBUG` to `true` in their `.env` file for local development: -->
새 애플리케이션은 로컬 개발을 위해 `.env` 파일에서 `APP_DEBUG`를 `true`로 설정합니다:

```ini
APP_DEBUG=true
```

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. The debug page shows your users stack traces, request data, and error messages written for your logs.
-->
> [!WARNING]
> 프로덕션에서는 항상 `APP_DEBUG`를 `false`로 설정하세요. 디버그 페이지는 스택 트레이스, 요청 데이터, 로그용으로 작성한 오류 메시지를 사용자에게 보여 줍니다.

<a name="returning-errors"></a>
<!-- ## Returning errors -->
## Returning errors

<!-- Handlers and middleware that can fail return `laravel::Result`. With `?`, any type that implements `std::error::Error` converts into Laravel's `Error`, and so does an `anyhow::Error` from a library. Unless the error has a status of its own, the response is a `500 Internal Server Error`: -->
실패할 수 있는 핸들러와 미들웨어는 `laravel::Result`를 반환합니다. `?`를 사용하면 `std::error::Error`를 구현하는 모든 타입이 Laravel의 `Error`로 변환되며, 라이브러리의 `anyhow::Error`도 마찬가지입니다. 오류에 자체 상태가 없으면 응답은 `500 Internal Server Error`입니다:

```rust
use laravel::prelude::*;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<User>> {
    let user = User::find_or_fail(id).await?;

    Ok(Json(user))
}
```

<!-- When the database fails, `find_or_fail` returns from the handler with a `500`. When there's no such user, it returns a `404`, because its `ModelNotFound` error [has that status](#errors-with-their-own-status). -->
데이터베이스에 장애가 발생하면 `find_or_fail`는 핸들러에서 `500`와 함께 반환됩니다. 해당 사용자가 없으면 `404`를 반환하는데, 이는 해당 `ModelNotFound` 오류가 [has that status](#errors-with-their-own-status)이기 때문입니다.

<a name="defining-your-own-errors"></a>
<!-- ### Defining your own errors -->
### Defining your own errors

<!-- An error type is a struct or an enum that implements `std::error::Error`. New applications depend on the [thiserror](https://docs.rs/thiserror) crate, which derives the implementation for you. `#[error("...")]` sets the error's message, which may include the error's fields by name or by position: -->
오류 타입은 `std::error::Error`를 구현하는 구조체 또는 열거형입니다. 새 애플리케이션은 구현을 자동으로 파생해 주는 [thiserror](https://docs.rs/thiserror) 크레이트에 의존합니다. `#[error("...")]`는 오류 메시지를 설정하며, 이 메시지에는 이름이나 위치로 오류의 필드를 포함할 수 있습니다:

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

<!-- `#[from]` lets `?` convert the field's type into the variant, so an `io::Error` becomes `PaymentError::Receipt`, with the `io::Error` as its cause. -->
`#[from]`는 `?`가 필드의 타입을 해당 배리언트로 변환할 수 있게 하므로, `io::Error`는 `io::Error`를 원인으로 갖는 `PaymentError::Receipt`가 됩니다.

<a name="errors-with-their-own-status"></a>
<!-- ### Errors with their own status -->
### Errors with their own status

<!-- To give an error type a status, such as `409` for a conflicting booking, derive `Status` and add `#[status(..)]`. A handler that returns the error with `?` then responds with that status: -->
예약 충돌에 대한 `409`와 같이 오류 타입에 상태를 지정하려면 `Status`를 파생하고 `#[status(..)]`를 추가하세요. 그러면 `?`로 오류를 반환하는 핸들러는 해당 상태로 응답합니다:

```rust
use laravel::exceptions::Status;

#[derive(Debug, thiserror::Error, Status)]
#[error("This time slot is already booked")]
#[status(409)]
pub struct BookingConflict;
```

<!-- On an enum, give each variant its own status. A variant without one is a `500`: -->
열거형에서는 각 배리언트에 고유한 상태를 지정하세요. 상태가 없는 배리언트는 `500`입니다:

```rust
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

<!-- The status may be a number, such as `402`, or a `StatusCode`, such as `StatusCode::PAYMENT_REQUIRED`. -->
상태는 `402`와 같은 숫자이거나 `StatusCode::PAYMENT_REQUIRED`와 같은 `StatusCode`일 수 있습니다.

<!-- You can't derive `Status` on an error type from another crate. To give one a status, map the type in `src/app.rs`. A mapping also overrides a derived status, such as a package's: -->
다른 크레이트의 오류 타입에는 `Status`를 파생할 수 없습니다. 해당 타입에 상태를 지정하려면 `src/app.rs`에서 타입을 매핑하세요. 매핑은 패키지의 상태와 같이 파생된 상태도 재정의합니다:

```rust
Application::configure()
    .with_exceptions(|exceptions, _| {
        exceptions.status::<laravel::db::sqlx::Error>(503);
    })
```

<!-- To give one error a status at the place you return it, wrap it with `Error::new`: -->
오류를 반환하는 위치에서 해당 오류에 상태를 지정하려면 `Error::new`로 감싸세요:

```rust
return Err(laravel::Error::new(409, BookingConflict));
```

<a name="adding-context"></a>
<!-- ### Adding context -->
### Adding context

<!-- An error such as "No such file or directory" doesn't say what your application was doing. To record what it was doing, call `context` on the `laravel::Error`: -->
"No such file or directory"와 같은 오류는 애플리케이션이 무엇을 하고 있었는지 알려 주지 않습니다. 무엇을 하고 있었는지 기록하려면 `laravel::Error`에서 `context`를 호출하세요:

```rust
let post = Post::find_or_fail(id)
    .await
    .map_err(|error| error.context(format!("the post `{id}` can't be loaded")))?;
```

<!-- The context becomes the error's message, and the earlier message becomes its cause, so your logs read ``the post `42` can't be loaded: no such table: posts``. The error keeps its type and its status, so a `404` with context is still a `404`. Context that you add with anyhow's `Context` trait works the same way. -->
컨텍스트는 오류 메시지가 되고, 이전 메시지는 그 원인이 되므로 로그에는 ``the post `42` can't be loaded: no such table: posts``가 표시됩니다. 오류의 타입과 상태는 유지되므로 컨텍스트가 있는 `404`도 여전히 `404`입니다. anyhow의 `Context` 트레이트로 추가한 컨텍스트도 같은 방식으로 작동합니다.

<!-- Context is for you, not your users. Laravel logs and reports it, and the [debug page](#debug-mode) shows it, but responses leave it out, so it may name IDs and tenants. A `404` with context still tells the user "Not Found". To write a message for users, see [Error pages](#error-pages). -->
컨텍스트는 사용자가 아닌 개발자를 위한 것입니다. Laravel은 컨텍스트를 로그에 기록하고 보고하며, [debug page](#debug-mode)에도 표시하지만 응답에서는 제외하므로 ID와 테넌트를 명시해도 됩니다. 컨텍스트가 있는 `404`도 사용자에게는 여전히 "Not Found"라고 알려줍니다. 사용자에게 보여줄 메시지를 작성하려면 [Error pages](#error-pages)를 참조하세요.

<a name="http-errors"></a>
<!-- ## HTTP errors -->
## HTTP errors

<!-- Sometimes a handler has to tell the client "that page doesn't exist" or "you're not allowed to do that". The `abort!` macro returns from the handler right away, with a status and an optional message. Say your `User` has a `banned` field. This handler hides the profiles of banned users: -->
때로는 핸들러가 클라이언트에게 "해당 페이지가 존재하지 않습니다" 또는 "해당 작업을 수행할 권한이 없습니다"라고 알려야 합니다. `abort!` 매크로는 상태와 선택적 메시지를 반환하며 핸들러를 즉시 종료합니다. `User`에 `banned` 필드가 있다고 가정해 보겠습니다. 이 핸들러는 차단된 사용자의 프로필을 숨깁니다:

```rust
use laravel::prelude::*;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<User>> {
    let user = User::find_or_fail(id).await?;

    if user.banned {
        laravel::abort!(404);
    }

    Ok(Json(user))
}
```

<!-- The status may be a number or a `StatusCode`. The message takes the same arguments as `format!`: -->
상태는 숫자 또는 `StatusCode`일 수 있습니다. 메시지는 `format!`와 동일한 인수를 받습니다:

```rust
laravel::abort!(StatusCode::FORBIDDEN);

laravel::abort!(409, "The name `{}` is taken.", user.name);
```

<!-- To turn a missing value into an HTTP error, call `or_abort`. Its `OrAbort` trait is in the [prelude](prelude.md): -->
값이 없는 경우를 HTTP 오류로 바꾸려면 `or_abort`를 호출하세요. 해당 `OrAbort` 트레이트는 [prelude](prelude.md)에 있습니다:

```rust
let user = User::find(id).await?.or_abort(404)?;
```

<a name="aborting-when-a-condition-holds"></a>
<!-- ### Aborting when a condition holds -->
### Aborting when a condition holds

<!-- `abort_if` returns an error when a condition is true, and `abort_unless` returns one when it's false. Say your `Post` has a `user_id` field. This handler lets only a post's author edit it: -->
`abort_if`는 조건이 참일 때 오류를 반환하고, `abort_unless`는 조건이 거짓일 때 오류를 반환합니다. `Post`에 `user_id` 필드가 있다고 가정해 보겠습니다. 이 핸들러는 게시물 작성자만 해당 게시물을 수정할 수 있도록 합니다:

```rust
use laravel::auth::Authenticated;
use laravel::prelude::*;
use laravel::view::View;

pub async fn edit(user: Authenticated<User>, Params(id): Params<i64>) -> laravel::Result<View> {
    let post = Post::find_or_fail(id).await?;

    laravel::abort_if(post.user_id != user.id, 403)?;

    Ok(view("posts.edit", data! { post }))
}
```

<!-- To check whether a user may do something, a [policy](authorization.md) usually reads better than a condition in the handler. -->
사용자가 어떤 작업을 수행할 수 있는지 확인할 때는 일반적으로 핸들러에 조건을 넣는 것보다 [policy](authorization.md)를 사용하는 편이 더 읽기 쉽습니다.

<a name="headers"></a>
<!-- ### Headers -->
### Headers

<!-- Any error may carry headers, such as `Retry-After` on a `429`. Laravel sends them whether it renders the error as JSON or as a page. The `abort` and `abort_with` functions build the same error as `abort!` without returning it, so you may add headers first: -->
모든 오류에는 헤더를 포함할 수 있습니다. 예를 들어 `429`에 `Retry-After`를 포함할 수 있습니다. Laravel은 오류를 JSON으로 렌더링하든 페이지로 렌더링하든 이 헤더를 전송합니다. `abort` 및 `abort_with` 함수는 `abort!`와 동일한 오류를 생성하되 반환하지 않으므로, 먼저 헤더를 추가할 수 있습니다:

```rust
use laravel::http::header;

return Err(laravel::abort(429).with_header(header::RETRY_AFTER, "60"));
```

<a name="invalid-input"></a>
<!-- ## Invalid input -->
## Invalid input

<!-- Validation rules reject most invalid input before your handler runs. When your handler finds a problem that the rules can't check, such as an email address that's already invited, return an `InvalidInput` error with a message for each field that's wrong. The `invalid!` macro builds the error and returns it: -->
유효성 검사 규칙은 핸들러가 실행되기 전에 대부분의 잘못된 입력을 거부합니다. 핸들러에서 이미 초대된 이메일 주소처럼 규칙으로 확인할 수 없는 문제를 발견하면, 잘못된 각 필드에 대한 메시지를 담은 `InvalidInput` 오류를 반환하세요. `invalid!` 매크로는 오류를 생성하고 반환합니다:

```rust
use laravel::validation::invalid;

invalid!(email => "That email is already invited.");
```

<!-- Laravel handles the error as a failed [validation](validation.md#adding-errors-after-validation). A browser form redirects back with the errors and its old input. Any other request gets a `422 Unprocessable Content`, and a JSON client gets a `message` with the messages for each field: -->
Laravel은 이 오류를 실패한 [validation](validation.md#adding-errors-after-validation)로 처리합니다. 브라우저 폼은 오류와 이전 입력을 포함하여 이전 페이지로 리디렉션됩니다. 그 밖의 모든 요청은 `422 Unprocessable Content`을 받고, JSON 클라이언트는 각 필드의 메시지가 담긴 `message`를 받습니다:

```json
{
    "message": "That email is already invited.",
    "errors": {
        "email": ["That email is already invited."]
    }
}
```

<a name="failures-and-expected-outcomes"></a>
<!-- ## Failures and expected outcomes -->
## Failures and expected outcomes

<!-- Laravel treats an error according to its status: -->
Laravel은 상태에 따라 오류를 처리합니다:

<!--
- A **failure** has a server status, such as `500` or `503`. Laravel reports it, which means it logs the failure and passes it to your [reporters](#reporting-errors). It hides the failure's message from users, unless you raised the failure with `abort_with`.
- An **expected outcome** has any other status, usually a client status such as `404`, `403`, or the `422` of invalid input. Laravel doesn't report it. A JSON response shows its message, and an error page shows its status.
-->
- **실패**는 `500` 또는 `503` 같은 서버 상태를 가집니다. Laravel은 이를 보고합니다. 즉, 실패를 로그에 기록하고 [reporters](#reporting-errors)에 전달합니다. `abort_with`로 실패를 발생시킨 경우가 아니면 사용자에게 실패 메시지를 숨깁니다.
- **예상된 결과**는 그 밖의 상태를 가지며, 일반적으로 `404`, `403` 또는 잘못된 입력의 `422` 같은 클라이언트 상태입니다. Laravel은 이를 보고하지 않습니다. JSON 응답은 메시지를 표시하고, 오류 페이지는 상태를 표시합니다.

<!-- Each report includes where the error happened: the `?` that converted it, or the `abort` that created it. -->
각 보고에는 오류가 발생한 위치가 포함됩니다. 즉, 오류를 변환한 `?` 또는 오류를 생성한 `abort`의 위치입니다.

<a name="reporting-and-carrying-on"></a>
<!-- ### Reporting and carrying on -->
### Reporting and carrying on

<!-- Sometimes a failure shouldn't fail the whole request. A product page can still render without its recommendations, but someone should know that the recommendation service is down. `laravel::report` reports an error, and your code carries on. -->
때로는 하나의 실패가 전체 요청을 실패하게 해서는 안 됩니다. 상품 페이지는 추천 항목 없이도 렌더링할 수 있지만, 누군가는 추천 서비스가 중단되었다는 사실을 알아야 합니다. `laravel::report`는 오류를 보고하고, 코드는 계속 실행됩니다.

<!-- This handler fetches recommendations with the [HTTP client](http-client.md). When the request fails, it reports the error and renders the page without recommendations: -->
이 핸들러는 [HTTP client](http-client.md)로 추천 항목을 가져옵니다. 요청이 실패하면 오류를 보고하고 추천 항목 없이 페이지를 렌더링합니다:

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::view::View;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<View> {
    let product = Product::find_or_fail(id).await?;

    let recommendations = client::get(format!("https://recommendations.example.com/products/{id}"))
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

<!-- Laravel logs the error with the request's [context](logging.md#adding-context) and passes it to your reporters. It doesn't report expected outcomes, so `laravel::report(laravel::abort(404))` does nothing. -->
Laravel은 요청의 [context](logging.md#adding-context)와 함께 오류를 로그에 기록하고 리포터에 전달합니다. 예상된 결과는 보고하지 않으므로 `laravel::report(laravel::abort(404))`는 아무 작업도 하지 않습니다.

<a name="panics"></a>
<!-- ### Panics -->
### Panics

<!-- When a handler panics, Laravel catches the panic and renders a `500`, as it does for a returned failure. It [logs](logging.md#errors-and-panics) the panic with the file and line where it happened, and your application carries on serving other requests. Still, return errors for failures you expect, and keep panics for bugs. -->
핸들러에서 패닉이 발생하면 Laravel은 반환된 실패를 처리할 때와 마찬가지로 패닉을 잡아 `500`을 렌더링합니다. 패닉이 발생한 파일과 줄 번호를 함께 [logs](logging.md#errors-and-panics)하며, 애플리케이션은 계속해서 다른 요청을 처리합니다. 그래도 예상되는 실패에는 오류를 반환하고, 패닉은 버그에만 사용하세요.

<a name="error-pages"></a>
<!-- ## Error pages -->
## Error pages

<!-- Requests that [expect JSON](requests.md#content-negotiation), and every request to a route in the `api` group, get errors as JSON, such as `{ "message": "Not Found" }`. Every other request gets an error page. -->
[expect JSON](requests.md#content-negotiation) 요청과 `api` 그룹의 라우트로 보내는 모든 요청은 `{ "message": "Not Found" }`와 같은 JSON 형식으로 오류를 받습니다. 그 외의 모든 요청은 오류 페이지를 받습니다.

<!-- A JSON response's message is the message of the error that set its status. You may write that message with `abort!` or `abort_with`, or with the `#[error("...")]` of an error type that [has its own status](#errors-with-their-own-status): -->
JSON 응답의 메시지는 해당 응답의 상태를 설정한 오류의 메시지입니다. `abort!` 또는 `abort_with`으로 메시지를 작성하거나, [has its own status](#errors-with-their-own-status) 오류 타입의 `#[error("...")]`으로 작성할 수 있습니다:

```rust
laravel::abort!(404, "That post doesn't exist.");
```

<!-- A `BookingConflict` [with a `409` status](#errors-with-their-own-status) gives the JSON message "This time slot is already booked", even with context added. A missing row gives the message of `ModelNotFound`, which names the model and the key. A failure gives "Server Error" unless debug mode is on or you raised it with `abort_with`. -->
[with a `409` status](#errors-with-their-own-status) `BookingConflict`은 컨텍스트가 추가되어도 "This time slot is already booked"라는 JSON 메시지를 반환합니다. 행이 없으면 모델과 키를 명시하는 `ModelNotFound`의 메시지를 반환합니다. 실패 시에는 디버그 모드가 켜져 있거나 `abort_with`으로 실패를 발생시킨 경우가 아니면 "Server Error"를 반환합니다.

<!-- An error page shows the status and its reason, such as "404 Not Found" or "419 Page Expired", whether debug mode is on or off. A `403` page shows the error's message instead, so a [policy's denial](authorization.md#denying-with-a-message) can tell the user why. With debug mode on, a failure renders the debug page instead. -->
오류 페이지는 디버그 모드가 켜져 있는지와 관계없이 "404 Not Found" 또는 "419 Page Expired"와 같이 상태와 그 사유를 표시합니다. `403` 페이지는 대신 오류 메시지를 표시하므로 [policy's denial](authorization.md#denying-with-a-message)를 통해 사용자에게 이유를 알려줄 수 있습니다. 디버그 모드가 켜져 있으면 실패 시 대신 디버그 페이지를 렌더링합니다.

<!-- To give your error pages your application's look, add a [view](views.md) named for a status, such as `resources/views/errors/404.html`. You may also add a view for a whole class of statuses, `errors/4xx.html` or `errors/5xx.html`, which renders when no view matches the exact status. The view receives the `status` and the `message` that the built-in page shows: -->
오류 페이지에 애플리케이션의 디자인을 적용하려면 `resources/views/errors/404.html`과 같이 상태에 따라 이름을 지정한 [view](views.md)를 추가하세요. 상태 범주 전체를 위한 뷰인 `errors/4xx.html` 또는 `errors/5xx.html`을 추가할 수도 있으며, 정확히 일치하는 상태의 뷰가 없을 때 이 뷰가 렌더링됩니다. 뷰는 기본 제공 페이지에 표시되는 `status`와 `message`를 전달받습니다:

```html
{% extends "layouts.app" %}

{% block content %}
    <h1>{{ status }}</h1>
    <p>{{ message }}</p>
{% endblock %}
```

<!-- An [Inertia](inertia.md) application may render errors as a page component instead. Return the component's name from your `HandleInertiaRequests` middleware's `error_page` method. The component receives the `status` and `message` props, along with your shared props. The application skeleton includes an `Error` page that you may customize: -->
[Inertia](inertia.md) 애플리케이션은 대신 오류를 페이지 컴포넌트로 렌더링할 수 있습니다. `HandleInertiaRequests` 미들웨어의 `error_page` 메서드에서 컴포넌트 이름을 반환하세요. 컴포넌트는 공유 props와 함께 `status` 및 `message` props를 전달받습니다. 애플리케이션 스켈레톤에는 사용자 지정할 수 있는 `Error` 페이지가 포함되어 있습니다:

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
```

<!-- The error page replaces error views on every route that runs your Inertia middleware. To keep the error views of a server-rendered route, [exclude](middleware.md#excluding-middleware) the middleware from it with `without_middleware::<HandleInertiaRequests>()`. To give error pages a title and other metadata, see [Head metadata](head.md#error-pages). -->
오류 페이지는 Inertia 미들웨어를 실행하는 모든 라우트에서 오류 뷰를 대체합니다. 서버에서 렌더링되는 라우트의 오류 뷰를 유지하려면 `without_middleware::<HandleInertiaRequests>()`을 사용하여 해당 라우트에서 미들웨어를 [exclude](middleware.md#excluding-middleware)하세요. 오류 페이지에 제목과 기타 메타데이터를 지정하려면 [Head metadata](head.md#error-pages)를 참고하세요.

<a name="customizing-the-error-handler"></a>
<!-- ## Customizing the error handler -->
## Customizing the error handler

<!-- You configure error handling in `src/app.rs` with `with_exceptions`. Its closure receives the `Exceptions` builder and your application's configuration, so you may, for example, register a reporter only when an error tracker's key is set: -->
`src/app.rs`에서 `with_exceptions`을 사용해 오류 처리를 설정합니다. 이 클로저는 `Exceptions` 빌더와 애플리케이션의 설정을 받으므로, 예를 들어 오류 추적기의 키가 설정된 경우에만 리포터를 등록할 수 있습니다:

```rust
Application::configure()
    .with_exceptions(|exceptions, config| {
        // ...
    })
```

<!-- The examples in the rest of this section go inside this closure. -->
이 섹션의 나머지 예제는 이 클로저 안에 작성합니다.

<a name="reporting-errors"></a>
<!-- ### Reporting errors -->
### Reporting errors

<!-- Laravel logs every failure. To also send failures of one type somewhere else, such as an error tracker, register a reporter for that type: -->
Laravel은 모든 실패를 로그에 기록합니다. 특정 타입의 실패를 오류 추적기 같은 다른 곳에도 보내려면 해당 타입의 리포터를 등록하세요:

```rust
exceptions.report(|error: &PaymentError| {
    // Send the error to your error tracker...
});
```

<!-- To report every failure, whatever its type, use `report_all`. It receives Laravel's `Error`, which you may [inspect](#inspecting-errors): -->
타입에 관계없이 모든 실패를 보고하려면 `report_all`을 사용하세요. 이는 Laravel의 `Error`을 받으며, 이를 [inspect](#inspecting-errors)할 수 있습니다:

```rust
exceptions.report_all(|error| {
    // Send every failure to your error tracker...
});
```

<!-- If your error tracker integrates with `tracing`, as Sentry does, you don't need a reporter. Laravel logs every failure at the `error` level, so [adding the tracker's layer](logging.md#sentry) is enough. -->
오류 추적기가 Sentry처럼 `tracing`과 통합된다면 리포터가 필요하지 않습니다. Laravel은 모든 실패를 `error` 수준으로 로그에 기록하므로 [adding the tracker's layer](logging.md#sentry)이면 충분합니다.

<a name="ignoring-errors-by-type"></a>
<!-- ### Ignoring errors by type -->
### Ignoring errors by type

<!-- To keep failures that you expect and handle elsewhere out of your logs and reporters, ignore their type. For example, an application that retries failed calls to a partner's API may ignore the [HTTP client's](http-client.md) errors: -->
예상된 실패를 다른 곳에서 처리하고 로그와 리포터에서 제외하려면 해당 타입을 무시하세요. 예를 들어 파트너 API 호출이 실패하면 재시도하는 애플리케이션은 [HTTP client's](http-client.md) 오류를 무시할 수 있습니다:

```rust
use laravel::http::client;

exceptions.dont_report::<client::Error>();
```

<!-- Ignored errors still render as usual. -->
무시된 오류도 평소와 같이 렌더링됩니다.

<a name="rendering-errors"></a>
<!-- ### Rendering errors -->
### Rendering errors

<!-- To render errors of a type your own way, register a renderer for the type. The renderer receives the error, the request, and the error's status. It returns any response, or `None` to fall back to the default rendering. -->
특정 타입의 오류를 원하는 방식으로 렌더링하려면 해당 타입의 렌더러를 등록하세요. 렌더러는 오류, 요청, 오류의 상태를 받습니다. 렌더러는 어떤 응답이든 반환할 수 있으며, 기본 렌더링으로 대체하려면 `None`을 반환합니다.

<!-- Laravel sends the renderer's response as it is, so include the status, or the response is a `200`. Your renderer also decides between JSON and a page, so check `expects_json` if it serves both. This renderer gives JSON clients the reason a card was declined, and renders an [Inertia page](inertia.md#rendering-an-error-as-a-page) for browsers: -->
Laravel은 렌더러의 응답을 그대로 전송하므로 상태 코드를 포함해야 합니다. 그렇지 않으면 응답은 `200`가 됩니다. 렌더러는 JSON과 페이지 중 무엇을 반환할지도 결정하므로, 둘 다 제공한다면 `expects_json`을 확인하세요. 이 렌더러는 JSON 클라이언트에 카드가 거절된 이유를 제공하고, 브라우저에는 [Inertia page](inertia.md#rendering-an-error-as-a-page)을 렌더링합니다:

```rust
use laravel::inertia::props;

exceptions.render(|error: &PaymentError, request, status| {
    let PaymentError::Declined { reason } = error else {
        return None;
    };

    if request.expects_json() {
        return Some((status, Json(json!({ "message": error.to_string(), "reason": reason }))).into_response());
    }

    let page = request.inertia()?.render("Billing/CardDeclined", props! { reason => reason });

    Some((status, page).into_response())
});
```

<a name="adjusting-every-error-response"></a>
<!-- ### Adjusting every error response -->
### Adjusting every error response

<!-- To change every rendered error response, use `respond`. It receives the rendered response, the error, and the request, and returns the response to send. This responder keeps browsers and proxies from caching error responses, so a page that failed once doesn't keep showing its error after you fix it: -->
렌더링된 모든 오류 응답을 변경하려면 `respond`을 사용하세요. 렌더링된 응답, 오류, 요청을 받아 전송할 응답을 반환합니다. 이 응답 처리기는 브라우저와 프록시가 오류 응답을 캐싱하지 못하게 하므로, 한 번 실패한 페이지가 문제를 수정한 후에도 계속 오류를 표시하는 일을 방지합니다:

```rust
use laravel::http::{HeaderValue, header};

exceptions.respond(|mut response, _error, _request| {
    response.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));

    response
});
```

<!-- An Inertia application may also use a responder to send users whose page expired back to the form with a message, instead of showing the `419` page. See [Expired pages](inertia.md#expired-pages). -->
Inertia 애플리케이션에서도 응답 처리기를 사용하여 페이지가 만료된 사용자에게 `419` 페이지를 보여 주는 대신 메시지와 함께 폼으로 돌려보낼 수 있습니다. [Expired pages](inertia.md#expired-pages)을 참조하세요.

<a name="keeping-input-out-of-old-input"></a>
<!-- ### Keeping input out of old input -->
### Keeping input out of old input

<!-- When an invalid form redirects back, Laravel flashes its input to the session as [old input](validation.md#errors-and-old-input). It never flashes `password`, `password_confirmation`, or `current_password`. To keep other sensitive fields out of the session, list them with `dont_flash`. Use dots for nested fields: -->
유효하지 않은 폼이 이전 페이지로 리디렉션될 때 Laravel은 해당 입력을 세션에 [old input](validation.md#errors-and-old-input)으로 플래시 저장합니다. `password`, `password_confirmation`, `current_password`은 절대 플래시 저장하지 않습니다. 다른 민감한 필드도 세션에 저장되지 않게 하려면 `dont_flash`로 나열하세요. 중첩 필드에는 점을 사용하세요:

```rust
exceptions.dont_flash(["ssn", "card.number", "card.cvc"]);
```

<a name="errors-from-packages"></a>
<!-- ### Errors from packages -->
### Errors from packages

<!-- Packages configure their own errors through `app.exceptions()` in their service provider's `register` method. It's the same `Exceptions` builder that `with_exceptions` gives you. Your application's `with_exceptions` runs after every provider, so your status mappings win for the same error type, and your renderers run before a package's. A renderer of yours may return `None` to leave the error to the package. See [Package development](packages.md#errors). -->
패키지는 서비스 프로바이더의 `register` 메서드에서 `app.exceptions()`을 통해 자체 오류를 구성합니다. 이는 `with_exceptions`에서 제공하는 것과 동일한 `Exceptions` 빌더입니다. 애플리케이션의 `with_exceptions`는 모든 프로바이더 이후에 실행되므로, 같은 오류 타입에 대해서는 애플리케이션의 상태 매핑이 우선하며 애플리케이션의 렌더러는 패키지의 렌더러보다 먼저 실행됩니다. 애플리케이션의 렌더러는 `None`을 반환하여 오류 처리를 패키지에 맡길 수 있습니다. [Package development](packages.md#errors)을 참조하세요.

<a name="inspecting-errors"></a>
<!-- ### Inspecting errors -->
### Inspecting errors

<!-- In renderers, reporters, and tests, you may look inside an `Error`: -->
렌더러, 리포터, 테스트에서는 `Error`의 내부를 살펴볼 수 있습니다:

<!--
| Method | Returns |
| --- | --- |
| `status()` | Its status, such as `StatusCode::PAYMENT_REQUIRED`. |
| `is::<PaymentError>()` | Whether it's a `PaymentError`. |
| `downcast_ref::<PaymentError>()` | The `PaymentError`, if it is one. |
| `chain()` | Its context, then the error and the errors that caused it. |
| `location()` | Where it was made, such as `src/http/handlers/orders.rs:42:31`. |
-->
| 메서드 | 반환값 |
| --- | --- |
| `status()` | `StatusCode::PAYMENT_REQUIRED`과 같은 상태. |
| `is::<PaymentError>()` | `PaymentError`인지 여부. |
| `downcast_ref::<PaymentError>()` | 해당하는 경우 `PaymentError`. |
| `chain()` | 해당 컨텍스트, 이어서 오류와 그 원인이 된 오류들. |
| `location()` | `src/http/handlers/orders.rs:42:31`와 같이 오류가 생성된 위치. |

<a name="testing-errors"></a>
<!-- ## Testing errors -->
## Testing errors

<!-- In [HTTP tests](testing.md), a response keeps the error it was rendered from, so you may assert on the error itself rather than the page. Say your `/checkout` handler returns `PaymentError::Declined` for a declined card. `assert_error` checks the error's type, `assert_reported` checks that the request reported an error of a type, including with `laravel::report`, and `assert_nothing_reported` checks that it reported none: -->
[HTTP tests](testing.md)에서는 응답이 렌더링의 기반이 된 오류를 유지하므로 페이지 대신 오류 자체를 검증할 수 있습니다. `/checkout` 핸들러가 결제가 거절된 카드에 대해 `PaymentError::Declined`를 반환한다고 가정해 보겠습니다. `assert_error`는 오류의 타입을 확인하고, `assert_reported`는 `laravel::report`를 통한 보고를 포함하여 요청이 특정 타입의 오류를 보고했는지 확인하며, `assert_nothing_reported`는 오류를 전혀 보고하지 않았는지 확인합니다:

```rust
use laravel::http::client;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn a_declined_card_is_a_payment_error(app: Application) {
    app.post("/checkout")
        .await
        .assert_status(402)
        .assert_error::<PaymentError>()
        .assert_nothing_reported();
}

#[laravel::test]
async fn products_show_without_recommendations(app: Application) -> laravel::Result<()> {
    let product = create!(Product { name: "Desk lamp" }).await?;
    let _http = client::fake().with("recommendations.example.com/*", client::failed_connection());

    app.get(format!("/products/{}", product.id))
        .await
        .assert_ok()
        .assert_reported::<client::Error>();

    Ok(())
}
```
