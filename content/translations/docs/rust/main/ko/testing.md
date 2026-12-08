<!-- # Testing -->
# Testing

<!--
- [Introduction](#introduction)
- [Writing tests](#unit-and-application-tests)
    - [Running tests](#running-tests)
- [Configuring your tests](#configuring-your-tests)
- [Making requests](#making-requests)
    - [Customizing request headers](#customizing-request-headers)
    - [Sending input](#sending-input)
    - [Cookies and sessions](#cookies-and-sessions)
    - [Acting as a user](#acting-as-a-user)
    - [Following redirects](#following-redirects)
- [Available assertions](#available-assertions)
- [Testing JSON APIs](#testing-json-apis)
- [Testing Inertia pages](#testing-inertia-pages)
- [Testing views](#testing-views)
- [Testing head metadata](#testing-head-metadata)
- [Testing errors](#testing-errors)
- [Testing the database](#testing-the-database)
    - [Refreshing the database](#refreshing-the-database)
    - [Seeding the database](#seeding-the-database)
    - [Database assertions](#database-assertions)
- [Faking events, processes, and HTTP requests](#testing-events)
- [Swapping services](#swapping-services)
- [Time travel](#time-travel)
- [Testing without requests](#testing-without-requests)
- [Testing console commands](#testing-console-commands)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Writing tests](#unit-and-application-tests)
    - [Running tests](#running-tests)
- [Configuring your tests](#configuring-your-tests)
- [Making requests](#making-requests)
    - [Customizing request headers](#customizing-request-headers)
    - [Sending input](#sending-input)
    - [Cookies and sessions](#cookies-and-sessions)
    - [Acting as a user](#acting-as-a-user)
    - [Following redirects](#following-redirects)
- [Available assertions](#available-assertions)
- [Testing JSON APIs](#testing-json-apis)
- [Testing Inertia pages](#testing-inertia-pages)
- [Testing views](#testing-views)
- [Testing head metadata](#testing-head-metadata)
- [Testing errors](#testing-errors)
- [Testing the database](#testing-the-database)
    - [Refreshing the database](#refreshing-the-database)
    - [Seeding the database](#seeding-the-database)
    - [Database assertions](#database-assertions)
- [Faking events, processes, and HTTP requests](#testing-events)
- [Swapping services](#swapping-services)
- [Time travel](#time-travel)
- [Testing without requests](#testing-without-requests)
- [Testing console commands](#testing-console-commands)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every change you make to an application can break a page you didn't touch, and tests catch that before your users do. Laravel is built with testing in mind. A test sends requests through your whole application without starting a server, then checks the responses, so a test that proves a page works can be a single line: -->
애플리케이션을 변경할 때마다 직접 수정하지 않은 페이지에 문제가 생길 수 있으며, 테스트는 사용자가 발견하기 전에 이를 잡아냅니다. Laravel은 테스트를 염두에 두고 만들어졌습니다. 테스트는 서버를 시작하지 않고 애플리케이션 전체를 거치는 요청을 보낸 다음 응답을 확인하므로, 페이지가 작동함을 검증하는 테스트를 한 줄로 작성할 수 있습니다:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_application_returns_a_successful_response(app: Application) {
    app.get("/").await.assert_ok();
}
```

<!-- `get` makes a `GET` request, and `assert_ok` asserts a `200` status code. The request goes through middleware, routing, and error handling, as a request from a browser does. Most of your tests should look like this one, because a test that makes a request checks your routes, middleware, and handlers together. -->
`get`는 `GET` 요청을 보내고, `assert_ok`는 상태 코드가 `200`인지 검증합니다. 이 요청은 브라우저에서 보낸 요청과 마찬가지로 미들웨어, 라우팅, 오류 처리를 거칩니다. 요청을 보내는 테스트는 라우트, 미들웨어, 핸들러를 함께 확인하므로 대부분의 테스트를 이와 같이 작성하는 것이 좋습니다.

<!-- `laravel::testing::prelude` imports everything in the [prelude](prelude.md), plus the traits that add the test client's methods to `Application` and the `json!` macro for JSON bodies and assertions. The examples on this page assume it. -->
`laravel::testing::prelude`는 [prelude](prelude.md)의 모든 항목과 함께, `Application`에 테스트 클라이언트의 메서드를 추가하는 트레이트와 JSON 본문 및 검증에 사용하는 `json!` 매크로를 가져옵니다. 이 페이지의 예제는 이를 가져왔다고 가정합니다.

<a name="unit-and-application-tests"></a>
<!-- ## Writing tests -->
## Writing tests

<!-- Put your tests in the `tests/` directory, as the skeleton does, and mark each one with `#[laravel::test]`. A test's arguments say what it needs, so a test without arguments runs without an application, as a unit test: -->
스켈레톤과 마찬가지로 테스트를 `tests/` 디렉터리에 두고 각 테스트에 `#[laravel::test]`를 붙이세요. 테스트의 인자는 해당 테스트에 필요한 것을 나타내므로, 인자가 없는 테스트는 애플리케이션 없이 단위 테스트로 실행됩니다:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
fn titles_become_slugs() {
    assert_eq!("Laravel Is Here!".slug(), "laravel-is-here");
}
```

<!-- An `Application` argument gives the test a fresh application of its own, which [Configuring your tests](#configuring-your-tests) describes. The whole test runs inside the application, so you may call functions such as `crypt::encrypt_string` or `laravel::config()` directly. Name the argument `_app` when you only need those functions: -->
`Application` 인자는 테스트 전용의 새 애플리케이션을 제공하며, 이에 대해서는 [Configuring your tests](#configuring-your-tests)에서 설명합니다. 테스트 전체가 애플리케이션 안에서 실행되므로 `crypt::encrypt_string` 또는 `laravel::config()` 같은 함수를 직접 호출할 수 있습니다. 이러한 함수만 필요한 경우 인자 이름을 `_app`로 지정하세요:

```rust
use laravel::crypt;
use laravel::testing::prelude::*;

#[laravel::test]
fn secrets_can_be_decrypted(_app: Application) -> laravel::Result<()> {
    let payload = crypt::encrypt_string("secret")?;

    assert_eq!(crypt::decrypt_string(&payload)?, "secret");

    Ok(())
}
```

<!-- A test may be `async`, and may return a `Result` so that it can use `?`. Each test gets its own services, clock, and memoized values, so one test can't change what another sees. -->
테스트는 `async`일 수 있으며, `?`를 사용할 수 있도록 `Result`를 반환할 수도 있습니다. 각 테스트에는 고유한 서비스, 시계, 메모이제이션된 값이 제공되므로 한 테스트가 다른 테스트에서 보는 것을 변경할 수 없습니다.

<a name="running-tests"></a>
<!-- ### Running tests -->
### Running tests

<!-- Run your tests with Cargo. To run only some of them, pass part of their names: -->
Cargo로 테스트를 실행하세요. 일부 테스트만 실행하려면 이름의 일부를 전달하세요:

```shell
cargo test

cargo test invitations
```

<!-- Cargo runs your tests in parallel, and `cargo nextest run` works too. Each test has its own application and, when you [refresh the database](#refreshing-the-database), its own database, so tests don't wait for each other. -->
Cargo는 테스트를 병렬로 실행하며, `cargo nextest run`도 작동합니다. 각 테스트에는 자체 애플리케이션이 있고, [refresh the database](#refreshing-the-database)하면 자체 데이터베이스도 있으므로 테스트가 서로를 기다리지 않습니다.

<a name="configuring-your-tests"></a>
<!-- ## Configuring your tests -->
## Configuring your tests

<!-- Application tests call `app::testing::create`, which the skeleton defines in `src/testing.rs`. It builds your application with `for_testing`, which ignores your `.env` file and your shell's environment, and sets these variables instead: -->
애플리케이션 테스트는 스켈레톤이 `src/testing.rs`에 정의한 `app::testing::create`를 호출합니다. 이 함수는 `for_testing`를 사용하여 애플리케이션을 빌드하며, 이는 `.env` 파일과 셸 환경을 무시하고 대신 다음 변수를 설정합니다:

<!--
| Variable | Value |
| --- | --- |
| `APP_ENV` | `testing` |
| `APP_DEBUG` | `true` |
| `APP_KEY` | A new key for each application |
| `APP_BASE_PATH` | The path you pass, usually `env!("CARGO_MANIFEST_DIR")` |
| `SESSION_DRIVER` | `memory` |
| `CACHE_STORE` | `memory` |
| `FEATURE_STORE` | `memory` |
| `BCRYPT_ROUNDS` | `4` |
| `QUEUE_CONNECTION` | `sync` |
-->
| 변수 | 값 |
| --- | --- |
| `APP_ENV` | `testing` |
| `APP_DEBUG` | `true` |
| `APP_KEY` | 각 애플리케이션에 대한 새 키 |
| `APP_BASE_PATH` | 전달하는 경로, 일반적으로 `env!("CARGO_MANIFEST_DIR")` |
| `SESSION_DRIVER` | `memory` |
| `CACHE_STORE` | `memory` |
| `FEATURE_STORE` | `memory` |
| `BCRYPT_ROUNDS` | `4` |
| `QUEUE_CONNECTION` | `sync` |

<!-- In the `testing` environment, every job goes to the default queue connection, even one that names its own connection, so queued work runs during the test. -->
`testing` 환경에서는 자체 연결을 지정한 작업을 포함하여 모든 작업이 기본 큐 연결로 전달되므로, 큐에 넣은 작업이 테스트 중에 실행됩니다.

<!-- Every other variable keeps its default. To set another variable for every test, such as one your own configuration reads, or to replace one above, pass it to `with_env`, or pass several to `with_envs`, in `src/testing.rs`: -->
그 외 모든 변수는 기본값을 유지합니다. 자체 구성에서 읽는 변수와 같은 다른 변수를 모든 테스트에 설정하거나 위의 변수를 재정의하려면, `src/testing.rs`에서 해당 변수를 `with_env`에 전달하거나 여러 변수를 `with_envs`에 전달하세요:

```rust
use laravel::foundation::ApplicationBuilder;

pub fn configure() -> ApplicationBuilder {
    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_envs([("BILLING_CURRENCY", "eur"), ("SESSION_LIFETIME", "5")])
}
```

<!-- To configure the application for only some tests, write a function that starts from `app::testing::configure()` and returns an `Application`, then name it in the test's attribute: -->
일부 테스트에만 적용되도록 애플리케이션을 구성하려면, `app::testing::configure()`에서 시작하여 `Application`을 반환하는 함수를 작성한 다음 테스트의 속성에 해당 함수 이름을 지정하세요:

```rust
use laravel::testing::prelude::*;

fn app_in_euros() -> Application {
    app::testing::configure().with_env("BILLING_CURRENCY", "eur").create()
}

#[laravel::test(app = app_in_euros)]
async fn prices_are_shown_in_euros(app: Application) {
    app.get("/pricing").await.assert_see("€");
}
```

<!-- A test in one of your library's modules, rather than in `tests/`, names the factory by its path inside your crate: `#[laravel::test(app = crate::testing::create)]`. -->
`tests/`가 아닌 라이브러리 모듈 내에 있는 테스트에서는 크레이트 내부 경로로 팩터리를 지정합니다: `#[laravel::test(app = crate::testing::create)]`.

<!-- To test that your application refuses to start, such as with an invalid environment variable, call `try_create` instead of `create`. It returns the reason as an error: -->
잘못된 환경 변수 등이 있을 때 애플리케이션이 시작을 거부하는지 테스트하려면, `create` 대신 `try_create`을 호출하세요. 이 메서드는 그 이유를 오류로 반환합니다:

```rust
#[laravel::test]
fn the_application_refuses_an_invalid_debug_flag() {
    let error = app::testing::configure()
        .with_env("APP_DEBUG", "maybe")
        .try_create()
        .expect_err("the application should refuse to start");

    assert!(error.to_string().contains("APP_DEBUG"));
}
```

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- To make a request, call `get`, `post`, `put`, `patch`, or `delete` with a path, then await it. Awaiting sends the request and returns a `TestResponse` for your [assertions](#available-assertions): -->
요청을 보내려면 경로를 인수로 `get`, `post`, `put`, `patch` 또는 `delete`를 호출한 다음 await 하세요. await 하면 요청을 보내고 [assertions](#available-assertions)에 대한 `TestResponse`를 반환합니다:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn posts_are_listed(app: Application) {
    app.get("/posts").await.assert_ok().assert_see("Posts");
}
```

<!-- Requests go to the host in your `APP_URL`, from the IP address `127.0.0.1`. The test client marks each request as coming from your own pages, as a browser does, so [CSRF protection](csrf.md) lets it through. -->
요청은 IP 주소 `127.0.0.1`에서 `APP_URL`에 지정된 호스트로 전송됩니다. 테스트 클라이언트는 브라우저처럼 각 요청이 애플리케이션 자체 페이지에서 온 것으로 표시하므로, [CSRF protection](csrf.md)가 요청을 통과시킵니다.

<a name="customizing-request-headers"></a>
<!-- ### Customizing request headers -->
### Customizing request headers

<!-- To set a request's headers, call `header`: -->
요청 헤더를 설정하려면 `header`를 호출하세요:

```rust
app.get("/users")
    .header("accept", "application/json")
    .header("accept-language", "fr")
    .await
    .assert_ok();
```

<!-- To call an API with a bearer token, use `token`, which sets the `Authorization` header: -->
Bearer 토큰으로 API를 호출하려면 `token`을 사용하세요. 이 메서드는 `Authorization` 헤더를 설정합니다:

```rust
app.get("/api/me").token("my-api-token").await.assert_ok();
```

<!-- To send a request from another IP address, such as when you test [trusted proxies](middleware.md#trusting-proxies) or [rate limits](rate-limiting.md#testing), use `with_ip`: -->
[trusted proxies](middleware.md#trusting-proxies) 또는 [rate limits](rate-limiting.md#testing)을 테스트할 때처럼 다른 IP 주소에서 요청을 보내려면 `with_ip`을 사용하세요:

```rust
app.post("/login").with_ip([203, 0, 113, 7]).await.assert_redirect();
```

<a name="sending-input"></a>
<!-- ### Sending input -->
### Sending input

<!-- To send a form, as a browser does, use `form`. To send JSON, use `json`, which also asks for a JSON response: -->
브라우저처럼 폼을 보내려면 `form`을 사용하세요. JSON을 보내려면 `json`을 사용하세요. 이 메서드는 JSON 응답도 요청합니다:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_sign_up(app: Application) {
    app.post("/sign-up")
        .form([
            ("name", "Taylor"),
            ("email", "taylor@laravel.com"),
            ("password", "secret123"),
            ("password_confirmation", "secret123"),
        ])
        .await
        .assert_redirect_to("/dashboard");

    app.post("/api/users")
        .json(json!({ "name": "Abigail", "email": "abigail@laravel.com" }))
        .await
        .assert_created();
}
```

<!-- To upload a file, `attach` an [`Attachment`](http-client.md#attaching-files). The request becomes a multipart form, with any `form` fields alongside. `Attachment::from_path` reads a file relative to your application's base path: -->
파일을 업로드하려면 [`Attachment`](http-client.md#attaching-files)을 `attach`으로 첨부하세요. 요청은 `form` 필드도 함께 포함하는 멀티파트 폼이 됩니다. `Attachment::from_path`은 애플리케이션의 기본 경로를 기준으로 상대 경로에 있는 파일을 읽습니다:

```rust
use laravel::http::client::Attachment;

app.post("/avatar")
    .attach("avatar", Attachment::from_path("tests/fixtures/taylor.png"))
    .form([("name", "Taylor")])
    .await
    .assert_ok();
```

<!-- For a file built in the test, use `Attachment::from_data(bytes, "taylor.png")`. -->
테스트에서 생성한 파일에는 `Attachment::from_data(bytes, "taylor.png")`을 사용하세요.

<!-- To send a body exactly as given, such as a webhook's payload, use `body`, and set its content type with `header`: -->
웹훅 페이로드처럼 본문을 주어진 그대로 보내려면 `body`을 사용하고, `header`으로 콘텐츠 유형을 설정하세요:

```rust
app.post("/webhooks/stripe")
    .header("content-type", "application/json")
    .body(r#"{"type": "invoice.paid"}"#)
    .await
    .assert_ok();
```

<a name="cookies-and-sessions"></a>
<!-- ### Cookies and sessions -->
### Cookies and sessions

<!-- Each request starts with no cookies, as a new browser does. To carry the cookies from one response to the next request, and with them the user's session, use `with_cookies_from`: -->
각 요청은 새 브라우저처럼 쿠키가 없는 상태로 시작합니다. 한 응답의 쿠키와 함께 사용자의 세션을 다음 요청으로 전달하려면 `with_cookies_from`을 사용하세요:

```rust
let first = app.post("/settings/theme").form([("theme", "dark")]).await;

app.get("/settings")
    .with_cookies_from(&first)
    .await
    .assert_see("Dark theme");
```

<!-- To start a request with session data, use `with_session`. To check what the request left in the session, including flashed data, use `assert_session_has` and `assert_session_missing`: -->
세션 데이터가 있는 상태로 요청을 시작하려면 `with_session`을 사용하세요. 플래시 데이터를 포함하여 요청이 세션에 남긴 내용을 확인하려면 `assert_session_has`과 `assert_session_missing`을 사용하세요:

```rust
app.post("/checkout")
    .with_session(json!({ "coupon": "WELCOME10" }))
    .await
    .assert_redirect_to("/orders")
    .assert_session_has("status", "Order placed!")
    .assert_session_missing("coupon");
```

<!-- Session keys may use "dot" notation, such as `settings.theme`. These methods work only for routes that start a session, as the `web` group's routes do. -->
세션 키에는 `settings.theme`과 같은 "점" 표기법을 사용할 수 있습니다. 이 메서드들은 `web` 그룹의 라우트처럼 세션을 시작하는 라우트에서만 작동합니다.

<!-- To send a cookie of your own, use `cookie` with its plain value. To check a cookie that a response set, use `assert_cookie`, which compares the decrypted value, or `assert_cookie_expired` for a cookie the response removes: -->
직접 지정한 쿠키를 보내려면 `cookie`에 평문 값을 전달하세요. 응답이 설정한 쿠키를 확인하려면 복호화된 값을 비교하는 `assert_cookie`을 사용하고, 응답이 제거하는 쿠키를 확인하려면 `assert_cookie_expired`를 사용하세요:

```rust
app.get("/").cookie("theme", "dark").await.assert_see("dark");

app.post("/theme").form([("theme", "dark")]).await.assert_cookie("theme", "dark");

app.post("/tour/dismiss").await.assert_cookie_expired("tour");
```

<a name="acting-as-a-user"></a>
<!-- ### Acting as a user -->
### Acting as a user

<!-- To send a request as a logged-in user, use `acting_as`, as [Authentication](authentication.md#testing) describes: -->
로그인한 사용자로 요청을 보내려면 [Authentication](authentication.md#testing)에 설명된 대로 `acting_as`을 사용하세요:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_see_their_dashboard(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    app.get("/dashboard").acting_as(&user).await.assert_ok();

    Ok(())
}
```

<a name="following-redirects"></a>
<!-- ### Following redirects -->
### Following redirects

<!-- To test the page that a form redirects to, call `follow_redirects`: -->
폼이 리디렉션하는 페이지를 테스트하려면 `follow_redirects`을 호출하세요:

```rust
app.post("/posts")
    .form([("title", "Hello")])
    .follow_redirects()
    .await
    .assert_ok()
    .assert_see("Post created!");
```

<!-- The test client follows each redirect with a `GET` and carries the cookies along, so the session and its flashed data reach the final page. It stops at a redirect to another site, such as a payment provider, and returns that redirect for you to check with `assert_redirect_to`. -->
테스트 클라이언트는 각 리디렉션을 `GET`으로 따라가며 쿠키도 함께 전달하므로 세션과 세션의 플래시 데이터가 최종 페이지에 도달합니다. 결제 서비스 제공업체와 같은 다른 사이트로 리디렉션되면 멈추고, `assert_redirect_to`으로 확인할 수 있도록 해당 리디렉션을 반환합니다.

<a name="available-assertions"></a>
<!-- ## Available assertions -->
## Available assertions

<!-- `TestResponse` has the assertions below. Each one returns the response, so you may chain them. -->
`TestResponse`은 아래의 검증 메서드를 제공합니다. 각 메서드는 응답을 반환하므로 연이어 호출할 수 있습니다.

<!--
| Assertion | Asserts |
| --- | --- |
| `assert_status(code)` | The status code, as a number or a `StatusCode` |
| `assert_ok()`, `assert_created()`, `assert_no_content()` | A `200`, `201`, or `204` |
| `assert_unauthorized()`, `assert_forbidden()`, `assert_not_found()` | A `401`, `403`, or `404` |
| `assert_unprocessable()`, `assert_server_error()` | A `422` or `500` |
| `assert_redirect()` | A redirect |
| `assert_redirect_to(path)` | A redirect to the path or URL |
| `assert_redirect_to_route(handler, params)` | A redirect to the route of a handler |
| `assert_header(name, value)`, `assert_header_missing(name)` | A header's value, or that it's missing |
| `assert_cookie(name, value)`, `assert_cookie_expired(name)` | A cookie's decrypted value, or that the response removes it |
| `assert_see(text)`, `assert_dont_see(text)` | That the body contains the text, or doesn't, whether or not it's HTML-escaped |
| `assert_see_in_order(&[..])` | That the body contains the texts in order |
| `assert_see_html(markup)` | That the body contains the markup exactly as written |
| `assert_json(json)`, `assert_exact_json(json)`, `assert_json_path(path, value)` | The JSON body, as [Testing JSON APIs](#testing-json-apis) describes |
| `assert_inertia()` | That the response is an [Inertia page](#testing-inertia-pages) |
| `assert_view_is(name)`, `assert_view_has(key, value)` | The [view](#testing-views) the response rendered, and its data |
| `assert_valid(&[..])`, `assert_invalid(&[..])` | No validation errors, or errors for the fields, in the JSON or the session |
| `assert_invalid_messages(&[(field, text)])` | A validation error for each field that contains its text |
| `assert_invalid_in(form, &[..])` | Errors for the fields in a [named form](validation.md#pages-with-several-forms) |
| `assert_session_has(key, value)`, `assert_session_missing(key)` | What the request left in the session |
| `assert_error::<E>()` | That the response was rendered for an [error](#testing-errors) of the type |
-->
| 단언 | 검증 내용 |
| --- | --- |
| `assert_status(code)` | 숫자 또는 `StatusCode` 형식의 상태 코드 |
| `assert_ok()`, `assert_created()`, `assert_no_content()` | `200`, `201` 또는 `204` |
| `assert_unauthorized()`, `assert_forbidden()`, `assert_not_found()` | `401`, `403` 또는 `404` |
| `assert_unprocessable()`, `assert_server_error()` | `422` 또는 `500` |
| `assert_redirect()` | 리디렉션 |
| `assert_redirect_to(path)` | 경로 또는 URL로 리디렉션되는지 |
| `assert_redirect_to_route(handler, params)` | 핸들러의 라우트로 리디렉션됨 |
| `assert_header(name, value)`, `assert_header_missing(name)` | 헤더의 값 또는 헤더가 없는지 여부 |
| `assert_cookie(name, value)`, `assert_cookie_expired(name)` | 쿠키의 복호화된 값 또는 응답이 해당 쿠키를 삭제하는지 여부 |
| `assert_see(text)`, `assert_dont_see(text)` | HTML 이스케이프 여부에 관계없이 본문에 해당 텍스트가 포함되어 있는지 또는 포함되어 있지 않은지 |
| `assert_see_in_order(&[..])` | 본문에 해당 텍스트들이 순서대로 포함되어 있는지 |
| `assert_see_html(markup)` | 본문에 작성된 그대로의 마크업이 포함되어 있는지 |
| `assert_json(json)`, `assert_exact_json(json)`, `assert_json_path(path, value)` | [Testing JSON APIs](#testing-json-apis)에 설명된 대로 JSON 본문을 검증 |
| `assert_inertia()` | 응답이 [Inertia page](#testing-inertia-pages)인지 확인 |
| `assert_view_is(name)`, `assert_view_has(key, value)` | 응답이 렌더링한 [view](#testing-views) 및 해당 데이터 |
| `assert_valid(&[..])`, `assert_invalid(&[..])` | JSON 또는 세션에 유효성 검사 오류가 없거나, 해당 필드에 대한 오류가 있음 |
| `assert_invalid_messages(&[(field, text)])` | 각 필드에 해당 텍스트를 포함하는 유효성 검사 오류가 있음 |
| `assert_invalid_in(form, &[..])` | [named form](validation.md#pages-with-several-forms)에 있는 필드의 오류 |
| `assert_session_has(key, value)`, `assert_session_missing(key)` | 요청이 세션에 남긴 내용 |
| `assert_error::<E>()` | 해당 타입의 [error](#testing-errors)에 대해 응답이 렌더링되었는지 확인 |

<!-- `TestResponse`'s Rustdoc lists every assertion. For anything they don't cover, the response also has `status`, `header`, `cookie`, `text`, and `json`. -->
`TestResponse`의 Rustdoc에는 모든 어서션이 나열되어 있습니다. 어서션으로 확인할 수 없는 사항을 위해 응답에는 `status`, `header`, `cookie`, `text`, `json`도 있습니다.

<!-- Assertions borrow the response. To keep using it afterward, such as to send its cookies with the next request or to print its body while you debug a test, bind it first: -->
어서션은 응답을 빌립니다. 이후에도 응답을 계속 사용하려면, 예를 들어 다음 요청에 응답의 쿠키를 보내거나 테스트를 디버깅하면서 응답 본문을 출력하려면, 먼저 응답을 변수에 바인딩하세요:

```rust
let response = app.get("/posts").await;

response.assert_ok().assert_see("Posts");

println!("{}", response.text());
```

<!-- Cargo shows what a test printed only when the test fails, unless you run `cargo test -- --nocapture`. -->
`cargo test -- --nocapture`를 실행하지 않는 한, Cargo는 테스트가 실패할 때만 테스트에서 출력한 내용을 보여 줍니다.

<a name="testing-json-apis"></a>
<!-- ## Testing JSON APIs -->
## Testing JSON APIs

<!-- `assert_json` asserts that the response's JSON contains the given JSON. The response may have keys you don't mention, and a list may have more items after the ones you give: -->
`assert_json`는 응답의 JSON에 주어진 JSON이 포함되어 있는지 검증합니다. 응답에는 명시하지 않은 키가 있을 수 있으며, 목록에는 지정한 항목 뒤에 더 많은 항목이 있을 수 있습니다:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_are_listed(app: Application) {
    app.get("/api/users")
        .await
        .assert_ok()
        .assert_json(json!({ "data": [{ "name": "Taylor" }, { "name": "Abigail" }] }));
}
```

<!-- A failure names where the JSON first differs, such as `data.1.name`. -->
실패하면 `data.1.name`와 같이 JSON에서 처음으로 차이가 나는 위치가 표시됩니다.

<!-- To assert one value, use `assert_json_path` with a "dot" notation path. To count the items in a list, use `assert_json_count`, or `assert_json_count_at` for a list at a path: -->
값 하나를 검증하려면 "점" 표기법 경로와 함께 `assert_json_path`를 사용하세요. 목록의 항목 수를 확인하려면 `assert_json_count`를 사용하고, 특정 경로에 있는 목록에는 `assert_json_count_at`를 사용하세요:

```rust
app.get("/api/users")
    .await
    .assert_json_path("data.0.name", "Taylor")
    .assert_json_count_at("data", 2);
```

<!-- To assert the whole body, with no extra keys or items, use `assert_exact_json`. `assert_similar_json` is the same, but accepts lists in any order. -->
추가 키나 항목 없이 본문 전체를 검증하려면 `assert_exact_json`를 사용하세요. `assert_similar_json`도 동일하지만, 목록의 순서는 상관없습니다.

<a name="testing-inertia-pages"></a>
<!-- ## Testing Inertia pages -->
## Testing Inertia pages

<!-- To test an [Inertia](inertia.md) page, call `assert_inertia`, then assert on the page's component and props: -->
[Inertia](inertia.md) 페이지를 테스트하려면 `assert_inertia`를 호출한 다음 페이지의 컴포넌트와 props를 검증하세요:

```rust
app.get("/users/1")
    .await
    .assert_inertia()
    .component("Users/Show")
    .has("user")
    .equals("user.name", "Taylor")
    .missing("user.password");
```

<!-- [Testing pages](inertia.md#testing-pages) lists every page assertion, and shows how to test partial reloads. -->
[Testing pages](inertia.md#testing-pages)는 모든 페이지 검증 메서드를 나열하고, 부분 리로드를 테스트하는 방법을 보여 줍니다.

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- A response that rendered a [view](views.md) remembers the view's name and the data it received: -->
[view](views.md)를 렌더링한 응답은 뷰의 이름과 뷰가 받은 데이터를 기억합니다:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_user_list_shows_each_user(app: Application) -> laravel::Result<()> {
    create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    app.get("/users")
        .await
        .assert_view_is("users.index")
        .assert_view_has("users.0.name", "Taylor");

    Ok(())
}
```

<a name="testing-head-metadata"></a>
<!-- ## Testing head metadata -->
## Testing head metadata

<!-- `assert_head` reads a response's [head metadata](head.md), whether it's an HTML page or an Inertia page: -->
`assert_head`는 HTML 페이지든 Inertia 페이지든 응답의 [head metadata](head.md)를 읽습니다:

```rust
app.get("/posts/1")
    .await
    .assert_head()
    .title("Hello World · Laravel")
    .meta("og:title", "Hello World · Laravel")
    .missing("robots");
```

<!-- [Testing the head](head.md#testing-the-head) lists every assertion. -->
[Testing the head](head.md#testing-the-head)는 모든 검증 메서드를 나열합니다.

<a name="testing-errors"></a>
<!-- ## Testing errors -->
## Testing errors

<!-- A response rendered for an [error](errors.md) keeps the error, so you may check the error instead of reading its page. Say your checkout handler fails with a `PaymentFailed` error of your own. `assert_error` checks the error's type, and `assert_error_where` checks its fields too: -->
[error](errors.md)에 대해 렌더링된 응답은 오류를 보관하므로, 오류 페이지를 읽는 대신 오류를 확인할 수 있습니다. 결제 핸들러가 직접 정의한 `PaymentFailed` 오류로 실패한다고 가정해 보겠습니다. `assert_error`는 오류의 타입을 확인하고, `assert_error_where`는 오류의 필드도 확인합니다:

```rust
app.post("/checkout").await.assert_status(402).assert_error::<PaymentFailed>();

app.post("/checkout")
    .await
    .assert_error_where(|error: &PaymentFailed| error.reason == "insufficient funds");
```

<!-- `assert_reported::<E>()` asserts that an error of the type was [reported](errors.md#failures-and-expected-outcomes), whether it failed the request or you passed it to [`laravel::report`](errors.md#reporting-and-carrying-on). `assert_nothing_reported()` asserts that nothing was. -->
`assert_reported::<E>()`는 해당 타입의 오류로 요청이 실패했든 오류를 [`laravel::report`](errors.md#reporting-and-carrying-on)에 전달했든, 그 오류가 [reported](errors.md#failures-and-expected-outcomes)되었는지 검증합니다. `assert_nothing_reported()`는 아무 오류도 그렇게 되지 않았는지 검증합니다.

<a name="testing-the-database"></a>
<!-- ## Testing the database -->
## Testing the database

<!-- A test that signs a user up or places an order needs a database with your tables in it, and with no rows left over from the tests before it. Laravel gives each test a database of its own and rolls back what the test wrote. -->
사용자를 가입시키거나 주문을 생성하는 테스트에는 테이블이 있고 이전 테스트에서 남은 행이 없는 데이터베이스가 필요합니다. Laravel은 각 테스트에 별도의 데이터베이스를 제공하고 테스트에서 기록한 내용을 롤백합니다.

<a name="refreshing-the-database"></a>
<!-- ### Refreshing the database -->
### Refreshing the database

<!-- To give each test a database that your [migrations](migrations.md) built, call `refresh_database` in `src/testing.rs`, as the skeleton does. Point `DATABASE_URL` at a database for your tests: -->
각 테스트에 [migrations](migrations.md)가 구축한 데이터베이스를 제공하려면, 스켈레톤에서 하는 것처럼 `src/testing.rs`에서 `refresh_database`를 호출하세요. `DATABASE_URL`가 테스트용 데이터베이스를 가리키도록 설정하세요:

```rust
use laravel::foundation::ApplicationBuilder;

pub fn configure() -> ApplicationBuilder {
    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_env("DATABASE_URL", "postgres://postgres@127.0.0.1/laravel_test")
        .refresh_database()
}
```

<!-- Each test borrows a numbered copy of that database, such as `laravel_test_1`, that no other running test uses, so tests run in parallel. Laravel creates the copies on PostgreSQL and MySQL, so the database user needs permission to create databases. -->
각 테스트는 `laravel_test_1`처럼 번호가 붙은 데이터베이스 복사본을 빌려 사용합니다. 이 복사본은 실행 중인 다른 테스트가 사용하지 않으므로 테스트를 병렬로 실행할 수 있습니다. Laravel은 PostgreSQL과 MySQL에서 복사본을 생성하므로 데이터베이스 사용자에게 데이터베이스 생성 권한이 필요합니다.

<!-- The copies stay between test runs, so your tests don't wait for the migrations every time. When you change your application's code, including a migration, Laravel rebuilds the copies from your migrations. Changing only your tests doesn't. To rebuild the copies anyway, such as after editing a file that a migration reads, touch a source file before you run your tests: -->
복사본은 테스트 실행 사이에도 유지되므로 테스트할 때마다 마이그레이션을 기다리지 않아도 됩니다. 마이그레이션을 포함한 애플리케이션 코드를 변경하면 Laravel은 마이그레이션을 기반으로 복사본을 다시 만듭니다. 테스트만 변경하면 다시 만들지 않습니다. 마이그레이션이 읽는 파일을 수정한 경우처럼 복사본을 강제로 다시 만들려면 테스트를 실행하기 전에 소스 파일에 touch 명령을 실행하세요:

```shell
touch src/app.rs && cargo test
```

<!-- Each test runs in a transaction that's never committed, so its changes disappear when the test ends. Keep these differences in mind: -->
각 테스트는 커밋되지 않는 트랜잭션에서 실행되므로 테스트가 끝나면 변경 사항이 사라집니다. 다음과 같은 차이점에 유의하세요:

<!--
- Auto-increment IDs keep counting from one test to the next, because a rollback doesn't reset them. Assert the IDs that your application returns, not fixed ones such as `1`.
- Create tables in migrations, not in tests. On MySQL, a statement such as `CREATE TABLE` commits the transaction.
- Rows that a test writes aren't visible to other processes, such as a queue worker you started yourself.
-->
- 자동 증가 ID는 롤백해도 초기화되지 않으므로 테스트가 바뀌어도 계속 증가합니다. `1` 같은 고정된 ID 대신 애플리케이션이 반환하는 ID를 검증하세요.
- 테이블은 테스트가 아닌 마이그레이션에서 생성하세요. MySQL에서는 `CREATE TABLE` 같은 문이 트랜잭션을 커밋합니다.
- 테스트가 기록한 행은 직접 시작한 큐 워커 같은 다른 프로세스에서 볼 수 없습니다.

<!-- To give a test the rows it needs, create them with [`create!`](models.md#creating-models), as the test in [Acting as a user](#acting-as-a-user) does. -->
테스트에 필요한 행을 제공하려면 [Acting as a user](#acting-as-a-user)의 테스트처럼 [`create!`](models.md#creating-models)로 행을 생성하세요.

<a name="seeding-the-database"></a>
<!-- ### Seeding the database -->
### Seeding the database

<!-- To give a test the rows that one of your [seeders](seeding.md) writes, call `seed` with the seeder. It runs in the test's transaction, so its rows disappear when the test ends: -->
[seeders](seeding.md) 중 하나가 기록하는 행을 테스트에 제공하려면 해당 시더를 인수로 `seed`을 호출하세요. 시더는 테스트의 트랜잭션에서 실행되므로 테스트가 끝나면 해당 행이 사라집니다:

```rust
use app::seeders;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_archive_lists_every_post(app: Application) -> laravel::Result<()> {
    app.seed(seeders::posts).await;

    app.get("/archive").await.assert_ok().assert_see("Archive");

    Ok(())
}
```

<!-- When most of your tests need the same rows, such as your roles, seed each test database once instead. Call `seed_once` in `src/testing.rs`: -->
대부분의 테스트에 역할과 같은 동일한 행이 필요하다면 각 테스트 데이터베이스를 한 번씩 시딩하세요. `src/testing.rs`에서 `seed_once`을 호출하세요:

```rust
pub fn configure() -> ApplicationBuilder {
    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .refresh_database()
        .seed_once(crate::seeders::roles)
}
```

<!-- The seeder runs once for each copy of the test database, right after the migrations. Each test rolls back only its own changes, so every test starts with the seeded rows, including tests that count or list rows. Like the migrations, the seeder runs again when you change your application's code. -->
시더는 각 테스트 데이터베이스 복사본에서 마이그레이션 직후 한 번 실행됩니다. 각 테스트는 자신의 변경 사항만 롤백하므로 행의 개수를 세거나 목록을 조회하는 테스트를 포함한 모든 테스트가 시딩된 행이 있는 상태에서 시작합니다. 마이그레이션과 마찬가지로 애플리케이션 코드를 변경하면 시더가 다시 실행됩니다.

<!-- A test may still call `seed` for the rows it adds on top. Seeders that already ran for the copy don't run again, so a test that seeds `users`, which calls `roles`, doesn't create the roles twice. -->
테스트는 추가로 삽입하는 행을 위해 여전히 `seed`를 호출할 수 있습니다. 해당 복사본에서 이미 실행된 시더는 다시 실행되지 않으므로, `roles`를 호출하는 `users`를 시딩하는 테스트는 역할을 두 번 생성하지 않습니다.

<!-- To run a seeder before every test of a test application, without keeping its rows between tests, call `seed` on the builder: -->
테스트 사이에 시더의 행을 유지하지 않고 테스트 애플리케이션의 각 테스트 전에 시더를 실행하려면 빌더에서 `seed`를 호출하세요:

```rust
fn app_with_posts() -> Application {
    app::testing::configure().seed(app::seeders::posts).create()
}

#[laravel::test(app = app_with_posts)]
async fn the_archive_paginates(app: Application) {
    app.get("/archive?page=2").await.assert_ok();
}
```

<!-- `seed` and `seed_once` need `refresh_database`, so a test can't write seed data to your development database. -->
`seed`와 `seed_once`에는 `refresh_database`가 필요하므로 테스트가 개발 데이터베이스에 시드 데이터를 쓸 수 없습니다.

<a name="database-assertions"></a>
<!-- ### Database assertions -->
### Database assertions

<!-- To check what your application wrote, use `assert_database_has` and the other database assertions. Each one reads the table when you await it: -->
애플리케이션이 기록한 내용을 확인하려면 `assert_database_has`와 기타 데이터베이스 어서션을 사용하세요. 각 어서션은 await할 때 테이블을 읽습니다:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn cancelling_an_import_fails_it(app: Application) {
    app.post("/imports/7/cancel").await.assert_redirect();

    app.assert_database_has("imports", json!({ "id": 7, "status": "failed" })).await;
    app.assert_database_missing("imports", json!({ "id": 7, "failed_at": null })).await;
    app.assert_database_empty("import_chunks").await;
}
```

<!--
| Assertion | Asserts |
| --- | --- |
| `assert_database_has(table, columns)` | That a row has all the given column values |
| `assert_database_missing(table, columns)` | That no row has all the given column values |
| `assert_database_count(table, count)` | That the table has exactly `count` rows |
| `assert_database_empty(table)` | That the table has no rows |
| `assert_model_exists(&model)` | That the model's table has a row with the model's key |
| `assert_model_missing(&model)` | That the model's table has no row with the model's key |
-->
| 검증 메서드 | 검증 내용 |
| --- | --- |
| `assert_database_has(table, columns)` | 지정된 모든 열 값을 가진 행이 있는지 확인 |
| `assert_database_missing(table, columns)` | 주어진 열 값을 모두 가진 행이 없음을 확인 |
| `assert_database_count(table, count)` | 테이블에 정확히 `count`개의 행이 있는지 확인 |
| `assert_database_empty(table)` | 테이블에 행이 없음 |
| `assert_model_exists(&model)` | 모델의 테이블에 모델의 키를 가진 행이 있는지 확인 |
| `assert_model_missing(&model)` | 모델의 테이블에 모델의 키를 가진 행이 없는지 확인 |

<!-- `null` matches SQL NULL, and numbers and booleans match however the database stores them. Write dates and times in the database's own text format: PostgreSQL writes a `timestamptz` as `2026-10-23 12:00:00+00`, and MySQL writes a `DATETIME` as `2026-10-23 12:00:00`. When `assert_database_has` fails, it shows the rows that came closest, in that format. -->
`null`은 SQL NULL과 일치하며, 숫자와 불리언은 데이터베이스의 저장 방식에 관계없이 일치합니다. 날짜와 시간은 데이터베이스 자체의 텍스트 형식으로 작성하세요. PostgreSQL은 `timestamptz`을 `2026-10-23 12:00:00+00`로 기록하고, MySQL은 `DATETIME`을 `2026-10-23 12:00:00`로 기록합니다. `assert_database_has`가 실패하면 가장 근접하게 일치한 행을 해당 형식으로 표시합니다.

<!-- To read a connection other than the default, name it with `connection`, as in `app.assert_database_count("audits", 1).connection("reporting").await`. -->
기본 연결이 아닌 다른 연결에서 읽으려면 `app.assert_database_count("audits", 1).connection("reporting").await`처럼 `connection`으로 연결 이름을 지정하세요.

<a name="testing-events"></a>
<a name="testing-processes"></a>
<a name="faking-http-requests"></a>
<!-- ## Faking events, processes, and HTTP requests -->
## Faking events, processes, and HTTP requests

<!-- Your tests shouldn't call another site's API or run real programs, and sometimes you only want to know that your application dispatched an event, without running its listeners. A fake takes the real thing's place and records what your application asked of it, so you can assert on it afterward. -->
테스트에서 다른 사이트의 API를 호출하거나 실제 프로그램을 실행해서는 안 되며, 때로는 리스너를 실행하지 않고 애플리케이션이 이벤트를 디스패치했는지만 확인하고 싶을 수 있습니다. 페이크는 실제 대상을 대신하고 애플리케이션이 요청한 내용을 기록하므로, 나중에 이를 단언할 수 있습니다.

<!-- Each `fake` function returns a handle, and the fake lasts until the handle drops. Keep the handle in a variable until your assertions are done, because `let _ = event::fake();` drops it at once and fakes nothing. -->
각 `fake` 함수는 핸들을 반환하며, 페이크는 핸들이 드롭될 때까지 유지됩니다. `let _ = event::fake();`은 핸들을 즉시 드롭하여 아무것도 페이크로 대체하지 않으므로, 단언이 끝날 때까지 핸들을 변수에 보관하세요.

<!-- To record [events](events.md#testing-events) without running their listeners, call `laravel::event::fake()`. To run one listener on its own, see [Testing a listener](events.md#testing-a-listener). Say placing an order dispatches an `OrderPlaced` event of your own: -->
리스너를 실행하지 않고 [events](events.md#testing-events)을 기록하려면 `laravel::event::fake()`을 호출하세요. 리스너 하나를 단독으로 실행하려면 [Testing a listener](events.md#testing-a-listener)을 참고하세요. 주문을 하면 직접 정의한 `OrderPlaced` 이벤트가 디스패치된다고 가정해 보겠습니다:

```rust
use laravel::event;
use laravel::testing::prelude::*;

#[laravel::test]
async fn placing_an_order_dispatches_an_event(app: Application) {
    let events = event::fake();

    app.post("/orders").await.assert_created();

    events.assert_dispatched::<OrderPlaced>();
    events.assert_dispatched_times::<OrderPlaced>(1);
}
```

<!-- To answer your application's [outgoing HTTP requests](http-client.md#testing) without the network, call `laravel::http::client::fake()` with a URL pattern and a response: -->
네트워크 없이 애플리케이션의 [outgoing HTTP requests](http-client.md#testing)에 응답하려면 URL 패턴과 응답을 지정하여 `laravel::http::client::fake()`을 호출하세요:

```rust
use laravel::http::client;
use laravel::testing::prelude::*;

#[laravel::test]
async fn profiles_show_the_github_name(app: Application) {
    let http = client::fake().with("api.github.com/users/*", json!({ "name": "Taylor Otwell" }));

    app.get("/profile").await.assert_ok().assert_see("Taylor Otwell");

    http.assert_sent(|request| request.url() == "https://api.github.com/users/taylor");
}
```

<!-- To record the [processes](processes.md#testing) your application runs without running them, call `laravel::process::fake()`: -->
애플리케이션이 실행하는 [processes](processes.md#testing)을 실제로 실행하지 않고 기록하려면 `laravel::process::fake()`을 호출하세요:

```rust
use laravel::process;
use laravel::testing::prelude::*;

#[laravel::test]
async fn deploying_reads_the_commit(app: Application) {
    let processes = process::fake().with("git rev-parse *", "a1b2c3\n");

    app.post("/deploys").await.assert_ok();

    processes.assert_ran("git rev-parse HEAD");
}
```

<!-- [Mail](mail.md#testing), [notifications](notifications.md#testing), [queues](queues.md#testing), and [file storage](filesystem.md#testing) have fakes of their own, which their guides describe. -->
[Mail](mail.md#testing), [notifications](notifications.md#testing), [queues](queues.md#testing), [file storage](filesystem.md#testing)에는 각각 자체 페이크가 있으며, 각 가이드에서 이를 설명합니다.

<a name="swapping-services"></a>
<!-- ## Swapping services -->
## Swapping services

<!-- To test code that calls an outside system of your own, such as a payment provider, swap the real [service](container.md) for a fake. Say your `Stripe` service has a `fake` constructor that records charges instead of making them. `swap` puts the fake in place of the application's service, and returns a handle for your assertions: -->
결제 제공업체처럼 직접 연동한 외부 시스템을 호출하는 코드를 테스트하려면 실제 [service](container.md)을 가짜 구현으로 교체하세요. `Stripe` 서비스에 실제로 요금을 청구하는 대신 청구 내역을 기록하는 `fake` 생성자가 있다고 가정해 보겠습니다. `swap`은 애플리케이션의 서비스를 가짜 구현으로 교체하고, 단언에 사용할 핸들을 반환합니다:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn checkout_charges_the_customer(app: Application) {
    let stripe = app.swap(Stripe::fake());

    app.post("/checkout").await.assert_redirect();

    stripe.assert_charged(2_000);
}
```

<!-- Swap before you make the requests that use the service. When your handlers take a [trait contract](container.md#trait-contracts), such as `Inject<dyn Billing>`, keep your own `Arc` of a fake that implements the trait, and swap it in with `swap_as`: -->
서비스를 사용하는 요청을 보내기 전에 교체하세요. 핸들러가 `Inject<dyn Billing>` 같은 [trait contract](container.md#trait-contracts)을 받는 경우, 해당 트레이트를 구현하는 가짜 구현의 `Arc`을 직접 보관하고 `swap_as`으로 교체하세요:

```rust
use std::sync::{Arc, Mutex};

use app::services::billing::Billing;
use async_trait::async_trait;
use laravel::testing::prelude::*;

#[derive(Default)]
struct FakeBilling {
    charges: Mutex<Vec<u64>>,
}

#[async_trait]
impl Billing for FakeBilling {
    async fn charge(&self, cents: u64) -> laravel::Result<()> {
        self.charges.lock().unwrap().push(cents);

        Ok(())
    }
}

#[laravel::test]
async fn checkout_charges_the_customer(app: Application) {
    let billing = Arc::new(FakeBilling::default());

    app.swap_as(Arc::clone(&billing) as Arc<dyn Billing>);

    app.post("/checkout").await.assert_redirect();

    assert_eq!(*billing.charges.lock().unwrap(), [2_000]);
}
```

<a name="time-travel"></a>
<!-- ## Time travel -->
## Time travel

<!-- To test what happens later, such as an invitation expiring, move your application's time forward instead of waiting. Say your invitation links work for a day: -->
초대 만료처럼 나중에 발생하는 일을 테스트하려면 기다리는 대신 애플리케이션의 시간을 앞으로 이동하세요. 초대 링크가 하루 동안 유효하다고 가정해 보겠습니다:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn invitations_expire_after_a_day(app: Application) {
    let invitation = app.post("/invitations").await;
    let link = invitation.json()["link"].as_str().unwrap().to_owned();

    app.travel(25.hours());

    app.get(&link).await.assert_forbidden();
}
```

<!-- `travel` takes a span in any unit, such as `25.hours()` or `1.month()`. After it travels, the application's time stands still until you call `travel_back`. You may also call these methods: -->
`travel`은 `25.hours()`이나 `1.month()`처럼 임의의 단위로 지정한 기간을 받습니다. 시간을 이동한 후에는 `travel_back`을 호출할 때까지 애플리케이션의 시간이 멈춰 있습니다. 다음 메서드도 호출할 수 있습니다:

<!--
- `travel_to(time)` travels to a time, such as a `Zoned` or a `Timestamp`.
- `freeze_time()` stops time where it is.
- `travel_back()` returns to the present.
-->
- `travel_to(time)`은 `Zoned`이나 `Timestamp` 같은 특정 시점으로 이동합니다.
- `freeze_time()`은 현재 시점에서 시간을 멈춥니다.
- `travel_back()`은 현재로 돌아옵니다.

<!-- Each test's application has its own clock, so tests running at the same time don't move each other's clocks. In your own code, read the time with [`laravel::now()`](time.md#the-current-time), not `Zoned::now()` or `SystemTime::now()`, so tests can move it. -->
각 테스트의 애플리케이션은 자체 시계를 가지므로 동시에 실행되는 테스트가 서로의 시계를 이동시키지 않습니다. 직접 작성하는 코드에서는 테스트가 시간을 이동시킬 수 있도록 `Zoned::now()`이나 `SystemTime::now()` 대신 [`laravel::now()`](time.md#the-current-time)으로 시간을 읽으세요.

<a name="testing-without-requests"></a>
<!-- ## Testing without requests -->
## Testing without requests

<!-- Some of your code is easier to test by calling it than through a request. A test with an `Application` argument runs inside the application, as in [Writing tests](#unit-and-application-tests), so you may call your own code directly. To resolve a [service](container.md), call `resolve` on the application, which returns the same instance your handlers get. Say your application has a `Cart` service, whose `count` method returns the number of items in the cart: -->
일부 코드는 요청을 통하는 것보다 직접 호출하는 편이 테스트하기 쉽습니다. `Application` 인수를 받는 테스트는 [Writing tests](#unit-and-application-tests)에서처럼 애플리케이션 내부에서 실행되므로 직접 작성한 코드를 바로 호출할 수 있습니다. [service](container.md)을 리졸브하려면 애플리케이션에서 `resolve`을 호출하세요. 핸들러가 받는 것과 동일한 인스턴스를 반환합니다. 애플리케이션에 `Cart` 서비스가 있고, 이 서비스의 `count` 메서드가 장바구니에 담긴 항목 수를 반환한다고 가정해 보겠습니다:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_cart_starts_empty(app: Application) {
    let cart = app.resolve::<Cart>().await;

    assert_eq!(cart.count(), 0);
}
```

<!-- [The context](context.md#working-outside-a-request) describes the helpers that work outside a request. -->
[The context](context.md#working-outside-a-request)은 요청 외부에서 작동하는 헬퍼를 설명합니다.

<a name="testing-console-commands"></a>
<!-- ## Testing console commands -->
## Testing console commands

<!-- `command` runs a [console command](console.md) and captures its output, so you may assert on the output and the exit status: -->
`command`는 [console command](console.md)를 실행하고 출력을 캡처하므로, 출력과 종료 상태를 검증할 수 있습니다:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn newsletters_can_be_sent(app: Application) {
    app.command("newsletter:send --queue=high")
        .await
        .assert_successful()
        .assert_error_output_contains("Sent.");
}
```

<!-- Messages such as `console.success` go to stderr, so check them with `assert_error_output_contains`. Check `line` and table output, which go to stdout, with `assert_output_contains`. -->
`console.success` 같은 메시지는 stderr로 출력되므로 `assert_error_output_contains`로 확인하세요. stdout으로 출력되는 `line` 및 표 출력은 `assert_output_contains`로 확인하세요.

<!-- To answer a command's prompts, call `expects_question`, `expects_confirmation`, or the other `expects_` methods before you await the command. [Testing commands](console.md#testing-commands) shows each one. -->
명령어의 프롬프트에 응답하려면 명령어를 await하기 전에 `expects_question`, `expects_confirmation` 또는 다른 `expects_` 메서드를 호출하세요. [Testing commands](console.md#testing-commands)에서 각각을 보여 줍니다.
