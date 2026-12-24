<!-- # Testing -->
# Testing

- [Introduction](#introduction)
- [Writing tests](#unit-and-application-tests)
    - [Running tests](#running-tests)
- [Configuring your tests](#configuring-your-tests)
- [Making requests](#making-requests)
    - [Customizing request headers](#customizing-request-headers)
    - [Sending input](#sending-input)
    - [Uploading files](#uploading-files)
    - [Cookies and sessions](#cookies-and-sessions)
    - [Acting as a user](#acting-as-a-user)
    - [Following redirects](#following-redirects)
    - [Redirecting back](#redirecting-back)
- [Available assertions](#available-assertions)
    - [Status assertions](#status-assertions)
    - [Redirect assertions](#redirect-assertions)
    - [Header and download assertions](#header-and-download-assertions)
    - [Content assertions](#content-assertions)
    - [Validation assertions](#validation-assertions)
    - [Inspecting responses directly](#inspecting-responses-directly)
- [Testing JSON APIs](#testing-json-apis)
    - [Fluent JSON assertions](#fluent-json-assertions)
- [Testing Inertia pages](#testing-inertia-pages)
- [Testing views](#testing-views)
- [Testing head metadata](#testing-head-metadata)
- [Testing errors](#testing-errors)
- [Testing the database](#testing-the-database)
    - [Refreshing the database](#refreshing-the-database)
    - [Seeding the database](#seeding-the-database)
    - [Database assertions](#database-assertions)
- [Fakes](#fakes)
- [Swapping services](#swapping-services)
- [Time travel](#time-travel)
- [Testing without requests](#testing-without-requests)
- [Testing console commands](#testing-console-commands)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel is built with testing in mind. You can send HTTP requests directly through your application's full middleware, routing, and handler stack without binding a network port, then assert on the resulting responses in a few lines of code: -->
Laravel은 테스트를 염두에 두고 설계됐습니다. 네트워크 포트를 열지 않고 애플리케이션의 전체 미들웨어, 라우팅, 핸들러를 통해 HTTP 요청을 보내고 몇 줄의 코드로 응답을 검증할 수 있습니다.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_application_returns_a_successful_response(app: Application) {
    app.get("/").await.assert_ok();
}
```

<!-- In this test, `app.get("/")` dispatches a `GET` request through your full middleware, routing, and error-handling pipeline, and `assert_ok()` verifies a `200` status code. Writing feature tests like this exercises your routes, middleware, and handlers together as real browser requests hit them. -->
이 테스트에서 `app.get("/")`는 전체 미들웨어, 라우팅, 오류 처리 파이프라인을 통해 `GET` 요청을 보내며 `assert_ok()`는 `200` 상태 코드를 검증합니다. 이런 기능 테스트는 실제 브라우저 요청처럼 라우트, 미들웨어, 핸들러를 함께 실행합니다.

<!-- `laravel::testing::prelude` imports everything from the [prelude](prelude.md) along with the test client traits on `Application` and the `json!` macro for building JSON payloads and assertions. -->
`laravel::testing::prelude`는 [prelude](prelude.md)의 모든 항목과 함께 `Application`의 테스트 클라이언트 트레이트, JSON 페이로드와 어설션을 만드는 `json!` 매크로를 가져옵니다.

<a name="unit-and-application-tests"></a>
<!-- ## Writing tests -->
## Writing tests

<!-- Place integration tests in the `tests/` directory and annotate each test function with `#[laravel::test]`. A test's parameters declare what it needs, so a test with no parameters runs as a lightweight unit test without booting an application: -->
통합 테스트는 `tests/` 디렉터리에 두고 각 테스트 함수에 `#[laravel::test]`를 붙이세요. 테스트 파라미터는 필요한 의존성을 선언하므로 파라미터가 없는 테스트는 애플리케이션을 부팅하지 않는 가벼운 단위 테스트로 실행됩니다.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
fn titles_become_slugs() {
    assert_eq!("Laravel Is Here!".slug(), "laravel-is-here");
}
```

<!-- For general value assertions, use Rust's built-in `assert!`, `assert_eq!`, and `assert_ne!` macros: -->
일반 값 검증에는 Rust 내장 매크로 `assert!`, `assert_eq!`, `assert_ne!`를 사용하세요.

```rust
assert!(user.is_admin);
assert!(!user.is_suspended);
assert_eq!(invoice.total, 12_000);
assert_ne!(user.email, "other@example.com");
```

<!-- An `Application` argument gives the test a fresh application of its own, which [Configuring your tests](#configuring-your-tests) describes. The whole test runs inside the application, so you may call functions like `crypt::encrypt_string` or `laravel::config()` directly. Name the argument `_app` when you only need those functions: -->
`Application` 인자는 테스트에 자체적인 새 애플리케이션을 제공하며, 이에 대해서는 [Configuring your tests](#configuring-your-tests)에서 설명합니다. 테스트 전체가 애플리케이션 안에서 실행되므로 `crypt::encrypt_string`나 `laravel::config()` 같은 함수를 직접 호출할 수 있습니다. 이러한 함수만 필요한 경우 인자 이름을 `_app`로 지정하세요:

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

<!-- A test may be `async` and return a `Result` so you can use `?`. Each test runs with isolated services, clock, and memoized values so concurrent tests never interfere. -->
테스트는 `async`일 수 있고 `Result`를 반환해 `?`를 사용할 수 있습니다. 각 테스트는 서비스, 시계, 메모이제이션 값을 격리해 실행하므로 동시에 실행해도 서로 간섭하지 않습니다.

<a name="running-tests"></a>
<!-- ### Running tests -->
### Running tests

<!-- Run your tests with Cargo. To run only some of them, pass part of their names: -->
Cargo로 테스트를 실행하세요. 일부만 실행하려면 이름의 일부를 전달합니다.

```shell
cargo test

cargo test invitations
```

<!-- Cargo runs your tests in parallel, and `cargo nextest run` works too. Each test runs with an isolated application and, when you enable [`refresh_database`](#refreshing-the-database), an isolated database, so tests never wait on each other. -->
Cargo는 테스트를 병렬 실행하며 `cargo nextest run`도 사용할 수 있습니다. 각 테스트는 격리된 애플리케이션을 사용하고 [`refresh_database`](#refreshing-the-database)를 활성화하면 데이터베이스도 격리되므로 서로 기다리지 않습니다.

<a name="configuring-your-tests"></a>
<!-- ## Configuring your tests -->
## Configuring your tests

<!-- Application tests call `app::testing::create`, defined in `src/testing.rs`. It builds your application with `for_testing`, which loads your `.env` file (with variables set in your shell taking precedence), sets `APP_ENV` to `testing`, and applies the test overrides listed in `src/testing.rs`: -->
애플리케이션 테스트는 `src/testing.rs`에 정의된 `app::testing::create`를 호출합니다. 이 함수는 `for_testing`으로 애플리케이션을 구성합니다. `.env`를 읽되 쉘에 설정한 변수를 우선하며, `APP_ENV`를 `testing`으로 설정하고 `src/testing.rs`의 테스트 재정의 값을 적용합니다.

```rust
use laravel::Application;
use laravel::foundation::ApplicationBuilder;

pub fn create() -> Application {
    configure().create()
}

pub fn configure() -> ApplicationBuilder {
    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_envs([
            ("APP_ENV", "testing"),
            ("APP_DEBUG", "true"),
            ("BCRYPT_ROUNDS", "4"),
            ("BROADCAST_CONNECTION", "discard"),
            ("CACHE_STORE", "memory"),
            ("FEATURE_STORE", "memory"),
            ("INERTIA_SSR", "false"),
            ("MAIL_MAILER", "log"),
            ("OTEL_SDK_DISABLED", "true"),
            ("QUEUE_CONNECTION", "sync"),
            ("SESSION_DRIVER", "memory"),
            ("SMS_SENDER", "log"),
            ("WORKFLOW_STORE", "memory"),
        ])
        .refresh_database()
}
```

<!-- Any variable in `.env` that isn't overridden in `src/testing.rs`, such as `DATABASE_URL` or your application's own API keys, takes effect as usual. If a variable in `.env` is missing or empty (for example, `APP_KEY` in CI without a `.env` file), `for_testing` fills in a fresh `APP_KEY` and the same fast, in-memory fallbacks above so tests still run. -->
`.env`에 있는 변수 중 `src/testing.rs`에서 재정의되지 않은 변수는 `DATABASE_URL`나 애플리케이션 자체 API 키와 같이 평소대로 적용됩니다. `.env`의 변수가 없거나 비어 있으면(예: `.env` 파일이 없는 CI의 `APP_KEY`), `for_testing`는 새 `APP_KEY`와 위와 동일한 빠른 인메모리 대체 설정을 채워 넣어 테스트가 계속 실행되도록 합니다.

<!-- To change a variable for every test, add or edit an entry in `with_envs` inside `src/testing.rs`. To let a `.env` value take effect instead of an override above (like testing against a Redis cache configured in `.env`), remove that line from `with_envs`. -->
모든 테스트에 대해 변수를 변경하려면 `src/testing.rs` 안의 `with_envs`에 항목을 추가하거나 수정하세요. 위의 재정의 대신 `.env`의 값이 적용되도록 하려면(예: `.env`에 설정된 Redis 캐시를 대상으로 테스트하는 경우), `with_envs`에서 해당 줄을 제거하세요.

<!-- In the `testing` environment, every job goes to the default queue connection, even one that names its own connection, so queued work runs during the test. -->
`testing` 환경에서는 자체 연결을 지정한 작업을 포함해 모든 작업이 기본 큐 연결로 전달되므로, 큐에 들어간 작업이 테스트 중에 실행됩니다.

<!-- You may also create a `.env.testing` file in your project root. When `.env.testing` exists, `for_testing` reads it instead of `.env`, and the overrides in `src/testing.rs` still apply on top of it. -->
프로젝트 루트에 `.env.testing` 파일을 만들 수도 있습니다. `.env.testing`이 있으면 `for_testing`은 `.env` 대신 이를 읽고 그 위에 `src/testing.rs`의 재정의를 적용합니다.

<!-- To override a variable for only some tests, write a function that starts from `app::testing::configure()`, chains `with_env` or `with_envs`, and returns an `Application`, then name it in the test's attribute: -->
일부 테스트에서만 변수를 재정의하려면 `app::testing::configure()`로 시작해 `with_env`나 `with_envs`를 연결하고 `Application`을 반환하는 함수를 작성하세요. 그런 다음 테스트 속성에서 해당 함수를 지정합니다.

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

<!-- A test that names a factory still runs inside its application when it takes no argument, so it may leave the argument out when it only calls functions like `laravel::config()`. -->
팩터리를 지정한 테스트는 인자를 받지 않아도 해당 애플리케이션 안에서 실행되므로, `laravel::config()` 같은 함수만 호출하는 경우 인자를 생략할 수 있습니다.

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- Send HTTP requests in a test by calling `get`, `post`, `put`, `patch`, or `delete` on `app` and awaiting the request, which returns a `TestResponse` for chaining [assertions](#available-assertions): -->
`app`의 `get`, `post`, `put`, `patch`, `delete`를 호출하고 요청을 기다리면 HTTP 요청을 보냅니다. 반환된 `TestResponse`에 [assertions](#available-assertions)를 연결할 수 있습니다.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn posts_are_listed(app: Application) {
    app.get("/posts").await.assert_ok().assert_see("Posts");
}
```

<!-- Requests target the host configured in `APP_URL` from `127.0.0.1`, and the test client automatically marks them as same-origin requests so [CSRF protection](csrf.md) allows them through. -->
요청은 `127.0.0.1`에서 `APP_URL`에 설정한 호스트로 보내며, 테스트 클라이언트가 동일 출처 요청으로 자동 표시하므로 [CSRF protection](csrf.md)을 통과합니다.

<a name="customizing-request-headers"></a>
<!-- ### Customizing request headers -->
### Customizing request headers

<!-- Use `header` to attach custom headers to a test request: -->
`header`로 테스트 요청에 사용자 정의 헤더를 추가하세요.

```rust
app.get("/users")
    .header("accept", "application/json")
    .header("accept-language", "fr")
    .await
    .assert_ok();
```

<!-- To authenticate an API request with a bearer token, call `token`, which sets the `Authorization` header: -->
Bearer 토큰으로 API 요청을 인증하려면 `Authorization` 헤더를 설정하는 `token`을 호출하세요.

```rust
app.get("/api/me").token("my-api-token").await.assert_ok();
```

<!-- To simulate a request arriving from a specific IP address (for example, when testing [trusted proxies](middleware.md#trusting-proxies) or [rate limits](rate-limiting.md#testing)), call `with_ip`: -->
특정 IP 주소에서 들어오는 요청을 시뮬레이션하려면(예: [trusted proxies](middleware.md#trusting-proxies) 또는 [rate limits](rate-limiting.md#testing)를 테스트할 때), `with_ip`를 호출하세요:

```rust
app.post("/login").with_ip([203, 0, 113, 7]).await.assert_redirect();
```

<a name="sending-input"></a>
<!-- ### Sending input -->
### Sending input

<!-- Use `form` to submit form fields to web and [Inertia](inertia.md) routes as a browser does (so validation failures redirect back with errors), or `json` to send a JSON payload to API endpoints with the `Accept: application/json` header: -->
`form`은 브라우저처럼 웹 및 [Inertia](inertia.md) 라우트에 폼 필드를 보내므로 유효성 검증 실패 시 오류와 함께 이전 페이지로 리다이렉트합니다. `json`은 `Accept: application/json` 헤더와 함께 API 엔드포인트에 JSON 페이로드를 보냅니다.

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

<!-- To send a raw request body verbatim, like a signed webhook payload, use `body` together with `header` for the content type: -->
서명된 웹훅 페이로드처럼 원시 요청 본문을 그대로 보내려면 `body`를 사용하고, 콘텐츠 유형을 지정하는 `header`를 함께 사용하세요:

```rust
app.post("/webhooks/stripe")
    .header("content-type", "application/json")
    .body(r#"{"type": "invoice.paid"}"#)
    .await
    .assert_ok();
```

<a name="uploading-files"></a>
<!-- ### Uploading files -->
### Uploading files

<!-- To test file uploads, pass an [`Attachment`](http-client.md#attaching-files) to `attach`, which encodes the request as a multipart form alongside any `form` fields. `Attachment::from_path` reads a fixture file relative to your application's base path: -->
파일 업로드를 테스트하려면 `attach`에 [`Attachment`](http-client.md#attaching-files)를 전달하세요. `form` 필드와 함께 multipart 폼으로 인코딩합니다. `Attachment::from_path`는 애플리케이션 기본 경로를 기준으로 픽스처 파일을 읽습니다.

```rust
use laravel::http::client::Attachment;

app.post("/avatar")
    .attach("avatar", Attachment::from_path("tests/fixtures/taylor.png"))
    .form([("name", "Taylor")])
    .await
    .assert_ok();
```

<!-- For files created inline during a test, use `Attachment::from_data(bytes, "taylor.png")`. -->
테스트 중 인라인으로 만든 파일에는 `Attachment::from_data(bytes, "taylor.png")`를 사용하세요.

<!-- To test file size limits or image uploads without checking fixture files into your repository, use `Attachment::fake(name, kilobytes)` or `Attachment::fake_image(name, width, height)` (which generates a valid PNG): -->
픽스처 파일을 저장소에 넣지 않고 파일 크기 제한이나 이미지 업로드를 테스트하려면 `Attachment::fake(name, kilobytes)` 또는 유효한 PNG를 만드는 `Attachment::fake_image(name, width, height)`를 사용하세요.

```rust
app.post("/avatar")
    .attach("avatar", Attachment::fake_image("taylor.png", 640, 480))
    .await
    .assert_ok();

app.post("/documents")
    .attach("document", Attachment::fake("report.pdf", 6_000))
    .await
    .assert_invalid(&["document"]);
```

<!-- Because `Attachment::fake` fills the file with zero bytes, validation rules that inspect file contents (`image` or `mimes`, for example) will reject it. -->
`Attachment::fake`는 파일을 값이 0인 바이트로 채우므로, 파일 내용을 검사하는 유효성 검사 규칙(예: `image` 또는 `mimes`)은 해당 파일을 거부합니다.

<a name="cookies-and-sessions"></a>
<!-- ### Cookies and sessions -->
### Cookies and sessions

<!-- Each test request starts with an empty cookie jar. To carry cookies (including the session cookie) from one response into a subsequent request, pass the first response to `with_cookies_from`: -->
각 테스트 요청은 빈 쿠키 저장소로 시작합니다. 세션 쿠키를 포함한 쿠키를 한 응답에서 다음 요청으로 전달하려면 첫 응답을 `with_cookies_from`에 넘기세요.

```rust
let first = app.post("/settings/theme").form([("theme", "dark")]).await;

app.get("/settings")
    .with_cookies_from(&first)
    .await
    .assert_see("Dark theme");
```

<!-- Use `with_session` to seed session data before a request runs, and `assert_session_has` or `assert_session_missing` to verify what the handler stored or flashed: -->
`with_session`으로 요청 전에 세션 데이터를 준비하고 `assert_session_has`나 `assert_session_missing`으로 핸들러가 저장하거나 플래시한 값을 검증하세요.

```rust
app.post("/checkout")
    .with_session(json!({ "coupon": "WELCOME10" }))
    .await
    .assert_redirect_to("/orders")
    .assert_session_has("status", "Order placed!")
    .assert_session_missing("coupon");
```

<!-- Session keys support dot notation (`settings.theme`). Use `assert_session_present` to check only that a key exists, or `assert_session_where` to inspect a deserialized session value with a closure: -->
세션 키는 점 표기법(`settings.theme`)을 지원합니다. 키가 존재하는지만 확인하려면 `assert_session_present`을 사용하고, 클로저로 역직렬화된 세션 값을 검사하려면 `assert_session_where`를 사용하세요:

```rust
app.post("/cart")
    .form([("product", "7")])
    .await
    .assert_session_present("cart")
    .assert_session_where("cart", |cart: Vec<u64>| cart.contains(&7));
```

<!-- Session helpers apply only to routes running the session middleware (like routes in the `web` group). -->
세션 헬퍼는 세션 미들웨어가 실행되는 라우트(예: `web` 그룹의 라우트)에만 적용됩니다.

<!-- To send a cookie with a request, pass its plain-text value to `cookie(name, value)`. Laravel handles cookie encryption automatically so your handler receives the value whether or not [`EncryptCookies`](cookies.md) runs on that route. On the response, assert decrypted cookie values with `assert_cookie`, removed cookies with `assert_cookie_expired`, or presence with `assert_cookie_present` and `assert_cookie_missing`: -->
요청에 쿠키를 함께 보내려면 쿠키의 일반 텍스트 값을 `cookie(name, value)`에 전달하세요. Laravel은 쿠키 암호화를 자동으로 처리하므로 해당 라우트에서 [`EncryptCookies`](cookies.md)이 실행되는지 여부와 관계없이 핸들러가 값을 받습니다. 응답에서는 `assert_cookie`로 복호화된 쿠키 값을, `assert_cookie_expired`으로 제거된 쿠키를, `assert_cookie_present` 및 `assert_cookie_missing`로 존재 여부를 검증하세요:

```rust
app.get("/").cookie("theme", "dark").await.assert_see("dark");

app.post("/theme")
    .form([("theme", "dark")])
    .await
    .assert_cookie("theme", "dark");

app.post("/tour/dismiss").await.assert_cookie_expired("tour");
```

<a name="acting-as-a-user"></a>
<!-- ### Acting as a user -->
### Acting as a user

<!-- To send a request as a logged-in user, use `acting_as`: -->
로그인한 사용자로 요청을 보내려면 `acting_as`를 사용하세요.

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_see_their_dashboard(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor",
        email: "taylor@laravel.com",
        password: "password",
    })
    .await?;

    app.get("/dashboard").acting_as(&user).await.assert_ok();

    Ok(())
}
```

<!-- To verify authentication state after a login, registration, or logout request, use `assert_authenticated`, `assert_authenticated_as(&user)`, or `assert_guest`: -->
로그인, 가입, 로그아웃 요청 후 인증 상태를 검증하려면 `assert_authenticated`, `assert_authenticated_as(&user)`, `assert_guest`를 사용하세요.

```rust
app.post("/login")
    .form([("email", "taylor@laravel.com"), ("password", "password")])
    .await
    .assert_redirect_to("/dashboard")
    .assert_authenticated_as(&user);

app.post("/login")
    .form([("email", "taylor@laravel.com"), ("password", "wrong")])
    .await
    .assert_guest();
```

<a name="following-redirects"></a>
<!-- ### Following redirects -->
### Following redirects

<!-- To test the page that a form redirects to, call `follow_redirects`: -->
폼이 리다이렉트하는 페이지를 테스트하려면 `follow_redirects`를 호출하세요.

```rust
app.post("/posts")
    .form([("title", "Hello")])
    .follow_redirects()
    .await
    .assert_ok()
    .assert_see("Post created!");
```

<!-- The test client follows each redirect with a `GET` and carries the cookies along, so the session and its flashed data reach the final page. It stops at a redirect to another site, such as a payment provider, and returns that redirect for you to check with `assert_redirect_to`. -->
테스트 클라이언트는 각 리다이렉트를 `GET`으로 따라가고 쿠키를 전달하므로 세션과 플래시 데이터가 최종 페이지에 도달합니다. 결제 프로바이더 같은 다른 사이트로의 리다이렉트에서는 중단하고 해당 응답을 반환하므로 `assert_redirect_to`로 검사할 수 있습니다.

<a name="redirecting-back"></a>
<!-- ### Redirecting back -->
### Redirecting back

<!-- A form that fails validation redirects back to the previous page carrying the validation errors and flashed input. Tell the test client which page the request originated from using `from`, then verify the redirect with `assert_redirect_back_with_errors`: -->
유효성 검증에 실패한 폼은 오류와 플래시 입력을 담아 이전 페이지로 리다이렉트합니다. `from`으로 요청의 출발 페이지를 지정한 뒤 `assert_redirect_back_with_errors`로 리다이렉트를 검증하세요.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn sign_ups_need_a_valid_email(app: Application) {
    app.post("/sign-up")
        .from("/sign-up")
        .form([("name", "Taylor"), ("email", "taylor"), ("password", "secret123")])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_session_has_input("email", "taylor")
        .assert_session_missing_input("password");
}
```

<!-- `from` sets the request's `Referer` header. `assert_redirect_back` checks only the redirect, and `assert_redirect_back_without_errors` checks that the session has no validation errors too. `assert_session_has_input` checks the old input that the next page reads with `request.old`, and password fields are never flashed. -->
`from`은 요청의 `Referer` 헤더를 설정합니다. `assert_redirect_back`은 리다이렉트만 검사하고 `assert_redirect_back_without_errors`는 세션에 유효성 검증 오류가 없는지도 검사합니다. `assert_session_has_input`은 다음 페이지에서 `request.old`로 읽는 이전 입력을 확인하며 비밀번호 필드는 절대 플래시하지 않습니다.

<a name="available-assertions"></a>
<!-- ## Available assertions -->
## Available assertions

<!-- Every assertion on `TestResponse` borrows and returns the response so you can chain multiple checks together. In addition to the assertions below, dedicated sections cover [cookies and sessions](#cookies-and-sessions), [authentication](#acting-as-a-user), [JSON](#testing-json-apis), [Inertia](#testing-inertia-pages), [views](#testing-views), [head metadata](#testing-head-metadata), and [errors](#testing-errors). -->
`TestResponse`의 모든 어설션은 응답을 빌려서 반환하므로 여러 검사를 연결할 수 있습니다. 아래 어설션 외에도 [cookies and sessions](#cookies-and-sessions), [authentication](#acting-as-a-user), [JSON](#testing-json-apis), [Inertia](#testing-inertia-pages), [views](#testing-views), [head metadata](#testing-head-metadata), [errors](#testing-errors)를 각 절에서 다룹니다.

<a name="status-assertions"></a>
<!-- ### Status assertions -->
### Status assertions

<!-- Use `assert_status` with a status code number or `StatusCode`, or call one of the named helpers for common HTTP statuses: -->
`assert_status`에 숫자 상태 코드나 `StatusCode`를 전달하거나 일반적인 HTTP 상태용 헬퍼를 호출하세요.

```rust
app.get("/posts").await.assert_ok();
app.post("/api/posts").json(json!({ "title": "Hello" })).await.assert_created();
app.delete("/api/posts/1").await.assert_no_content();
app.get("/missing").await.assert_not_found();
app.get("/custom").await.assert_status(418);
```

<!--
| Method | Asserts |
| --- | --- |
| `assert_status(code)` | The exact status code, as a number or `StatusCode` |
| `assert_ok()`, `assert_created()`, `assert_accepted()`, `assert_no_content()` | A `200`, `201`, `202`, or `204` with an empty body |
| `assert_successful()`, `assert_client_error()`, `assert_server_error()` | Any `2xx`, `4xx`, or `5xx` status |
| `assert_bad_request()`, `assert_unauthorized()`, `assert_forbidden()`, `assert_not_found()` | A `400`, `401`, `403`, or `404` |
| `assert_unprocessable()`, `assert_too_many_requests()`, `assert_internal_server_error()` | A `422`, `429`, or `500` |
-->
| 메서드 | 검증 내용 |
| --- | --- |
| `assert_status(code)` | 숫자 또는 `StatusCode`로 지정한 정확한 상태 코드 |
| `assert_ok()`, `assert_created()`, `assert_accepted()`, `assert_no_content()` | 본문이 비어 있는 `200`, `201`, `202` 또는 `204` |
| `assert_successful()`, `assert_client_error()`, `assert_server_error()` | `2xx`, `4xx` 또는 `5xx` 중 하나에 해당하는 상태 |
| `assert_bad_request()`, `assert_unauthorized()`, `assert_forbidden()`, `assert_not_found()` | `400`, `401`, `403` 또는 `404` |
| `assert_unprocessable()`, `assert_too_many_requests()`, `assert_internal_server_error()` | `422`, `429` 또는 `500` |

<a name="redirect-assertions"></a>
<!-- ### Redirect assertions -->
### Redirect assertions

<!-- Verify redirect responses and their target URLs or routes: -->
리다이렉트 응답과 대상 URL 또는 라우트를 검증하세요.

```rust
app.post("/posts")
    .form([("title", "Hello")])
    .await
    .assert_redirect_to_route(posts::index, ());

app.post("/orders")
    .form([("plan", "pro")])
    .await
    .assert_redirect_to_route(orders::show, &order);

app.post("/invitations")
    .form([("email", "abigail@laravel.com")])
    .await
    .assert_redirect_to_signed_route(invitations::accept, &invitation);
```

<!--
| Method | Asserts |
| --- | --- |
| `assert_redirect()`, `assert_found()`, `assert_moved_permanently()` | Any redirect, a `302`, or a `301` |
| `assert_redirect_to(path)`, `assert_redirect_contains(text)` | A redirect to the path or URL, or to a URL containing the text |
| `assert_redirect_to_route(handler, params)` | A redirect to the route of a handler |
| `assert_redirect_to_signed_route(handler, params)` | A redirect to a valid [signed URL](urls.md#signed-urls) for the route |
| `assert_redirect_back()`, `assert_redirect_back_with_errors(&[..])`, `assert_redirect_back_without_errors()` | A redirect back to the page the request came [from](#redirecting-back) |
-->
| 메서드 | 검증 내용 |
| --- | --- |
| `assert_redirect()`, `assert_found()`, `assert_moved_permanently()` | 모든 리디렉션, `302` 또는 `301` |
| `assert_redirect_to(path)`, `assert_redirect_contains(text)` | 경로나 URL 또는 해당 텍스트가 포함된 URL로 리디렉션되는지 확인 |
| `assert_redirect_to_route(handler, params)` | 핸들러의 라우트로 리디렉션되는지 여부 |
| `assert_redirect_to_signed_route(handler, params)` | 해당 라우트의 유효한 [signed URL](urls.md#signed-urls)로 리디렉션됨 |
| `assert_redirect_back()`, `assert_redirect_back_with_errors(&[..])`, `assert_redirect_back_without_errors()` | 요청이 시작된 페이지로 다시 리디렉션됨 [from](#redirecting-back) |

<a name="header-and-download-assertions"></a>
<!-- ### Header and download assertions -->
### Header and download assertions

<!-- Check response headers or verify that a response initiates a file download: -->
응답 헤더를 확인하거나 응답이 파일 다운로드를 시작하는지 검증하세요.

```rust
app.get("/api/posts")
    .await
    .assert_header("x-request-id", "req_123")
    .assert_header_contains("cache-control", "no-store")
    .assert_header_present("etag")
    .assert_header_missing("x-powered-by");

let response = app.get("/invoices/1/download").await;

response.assert_ok().assert_download("invoice-1.pdf");

assert!(response.bytes().starts_with(b"%PDF-"));
```

<!--
| Method | Asserts |
| --- | --- |
| `assert_header(name, value)`, `assert_header_contains(name, text)` | A header's exact value, or a substring of any of its values |
| `assert_header_present(name)`, `assert_header_missing(name)` | That a header is present, or absent |
| `assert_download(name)` | That the response downloads a file with the given filename |
-->
| 메서드 | 검증 내용 |
| --- | --- |
| `assert_header(name, value)`, `assert_header_contains(name, text)` | 헤더의 정확한 값 또는 헤더 값 중 하나의 부분 문자열 |
| `assert_header_present(name)`, `assert_header_missing(name)` | 헤더의 존재 또는 부재 여부 |
| `assert_download(name)` | 응답이 지정된 파일 이름으로 파일을 다운로드하는지 여부 |

<a name="content-assertions"></a>
<!-- ### Content assertions -->
### Content assertions

<!-- Assert on the text or raw HTML rendered in a response body: -->
응답 본문에 렌더링된 텍스트나 원시 HTML을 검증하세요.

```rust
app.get("/posts")
    .await
    .assert_ok()
    .assert_see("Taylor's Post")
    .assert_dont_see("Draft Post")
    .assert_see_in_order(&["First Post", "Second Post"])
    .assert_see_html("<h1>Posts</h1>");
```

<!--
| Method | Asserts |
| --- | --- |
| `assert_see(text)`, `assert_dont_see(text)` | That the body contains the text (or doesn't), matching both plain and HTML-escaped text |
| `assert_see_in_order(&[..])` | That the body contains each string in sequence |
| `assert_see_text(text)`, `assert_dont_see_text(text)` | That the body's text contains the text (or doesn't), ignoring tags, decoding character references, and collapsing whitespace. Since tags are removed first, use `assert_dont_see_html` to assert that markup is absent |
| `assert_see_text_in_order(&[..])` | That the body's text contains each string in sequence |
| `assert_see_html(markup)`, `assert_dont_see_html(markup)` | That the body contains the raw HTML markup verbatim (or doesn't) |
-->
| 메서드 | 검증 내용 |
| --- | --- |
| `assert_see(text)`, `assert_dont_see(text)` | 본문에 텍스트가 포함되어 있는지 또는 포함되어 있지 않은지 검증합니다. 일반 텍스트와 HTML 이스케이프된 텍스트를 모두 매칭합니다. |
| `assert_see_in_order(&[..])` | 본문에 각 문자열이 순서대로 포함되어 있는지 검증합니다. |
| `assert_see_text(text)`, `assert_dont_see_text(text)` | 태그를 무시하고 문자 참조를 디코딩하며 공백을 축약한 후, 본문의 텍스트에 해당 텍스트가 포함되어 있는지 또는 포함되어 있지 않은지 검증합니다. 태그가 먼저 제거되므로 마크업이 없는지 검증하려면 `assert_dont_see_html`을 사용합니다. |
| `assert_see_text_in_order(&[..])` | 본문의 텍스트에 각 문자열이 순서대로 포함되어 있는지 검증합니다. |
| `assert_see_html(markup)`, `assert_dont_see_html(markup)` | 본문에 원시 HTML 마크업이 그대로 포함되어 있는지 또는 포함되어 있지 않은지 검증합니다. |

<a name="validation-assertions"></a>
<!-- ### Validation assertions -->
### Validation assertions

<!-- Check which fields failed or passed validation. These assertions work for both JSON `422` responses and session-flashed web errors: -->
어떤 필드가 유효성 검증을 통과하거나 실패했는지 확인하세요. 이 어설션은 JSON `422` 응답과 세션에 플래시한 웹 오류 모두에서 동작합니다.

```rust
app.post("/sign-up")
    .form([("name", "Taylor"), ("email", "not-an-email")])
    .await
    .assert_invalid(&["email", "password"])
    .assert_valid(&["name"])
    .assert_invalid_messages(&[("email", "valid email")]);

app.post("/settings/password")
    .form([("password", "short")])
    .await
    .assert_invalid_in("password", &["password"]);
```

<!--
| Method | Asserts |
| --- | --- |
| `assert_invalid(&[..])`, `assert_valid(&[..])` | That the listed fields have validation errors, or have none |
| `assert_invalid_messages(&[(field, text)])` | That each field has an error message containing the given text |
| `assert_invalid_in(form, &[..])` | That the listed fields have errors in a [named form](validation.md#pages-with-several-forms) |
-->
| 메서드 | 검증 내용 |
| --- | --- |
| `assert_invalid(&[..])`, `assert_valid(&[..])` | 나열된 필드에 유효성 검사 오류가 있거나 없는지 |
| `assert_invalid_messages(&[(field, text)])` | 각 필드에 주어진 텍스트가 포함된 오류 메시지가 있는지 |
| `assert_invalid_in(form, &[..])` | 나열된 필드에 [named form](validation.md#pages-with-several-forms) 내 오류가 있는지 확인 |

<a name="inspecting-responses-directly"></a>
<!-- ### Inspecting responses directly -->
### Inspecting responses directly

<!-- For custom assertions, inspect the response directly with `status()`, `header(name)`, `cookie(name)`, `bytes()`, `text()`, and `json()`. Use `bytes()` for binary downloads because `text()` replaces invalid UTF-8. -->
사용자 정의 단언에는 `status()`, `header(name)`, `cookie(name)`, `bytes()`, `text()`, `json()`으로 응답을 직접 확인합니다. `text()`는 유효하지 않은 UTF-8을 대체하므로 바이너리 다운로드에는 `bytes()`를 사용합니다.

<!-- Because each assertion borrows the response, bind it to a variable if you also want to reuse its cookies or print its body while debugging: -->
각 단언은 응답을 빌려 사용하므로, 디버깅 중에 응답의 쿠키를 재사용하거나 본문을 출력하려면 응답을 변수에 바인딩합니다:

```rust
let response = app.get("/posts").await;

response.assert_ok().assert_see("Posts");

println!("{}", response.text());
```

<!-- Cargo suppresses output from passing tests unless you pass `-- --nocapture` to `cargo test`. -->
`cargo test`에 `-- --nocapture`를 전달하지 않으면 Cargo는 성공한 테스트의 출력을 숨깁니다.

<a name="testing-json-apis"></a>
<!-- ## Testing JSON APIs -->
## Testing JSON APIs

<!-- `assert_json` performs a partial match starting from the root of the response JSON. Mirror the structure down to the fields you care about, and Laravel ignores any extra keys on objects (`id`, `email`, `meta`) as well as extra trailing items in arrays. Array elements are compared in order starting from index `0`. -->
`assert_json`는 응답 JSON의 루트부터 부분 일치를 수행합니다. 관심 있는 필드까지 구조를 그대로 반영하면 Laravel은 객체의 추가 키(`id`, `email`, `meta`)와 배열 끝의 추가 항목을 무시합니다. 배열 요소는 인덱스 `0`부터 순서대로 비교됩니다.

<!-- For example, if `/api/users` returns: -->
예를 들어, `/api/users`가 다음을 반환한다면:

```json
{
    "data": [
        { "id": 1, "name": "Taylor", "email": "taylor@laravel.com" },
        { "id": 2, "name": "Abigail", "email": "abigail@laravel.com" }
    ],
    "meta": { "total": 2 }
}
```

<!-- You only need to specify the keys you want to verify: -->
검증하려는 키만 지정하면 됩니다.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_are_listed(app: Application) {
    app.get("/api/users")
        .await
        .assert_ok()
        .assert_json(json!({
            "data": [
                { "name": "Taylor" },
                { "name": "Abigail" },
            ],
        }));
}
```

<!-- When the assertion fails, the failure message points directly to the first mismatched path (for example, `data.1.name`). -->
검증이 실패하면 실패 메시지가 처음으로 일치하지 않는 경로(예: `data.1.name`)를 직접 가리킵니다.

<!-- To assert a single value using dot notation, call `assert_json_path`; to check an array's length, use `assert_json_count` or `assert_json_count_at`: -->
점 표기법으로 단일 값을 검증하려면 `assert_json_path`를 호출하고, 배열의 길이를 확인하려면 `assert_json_count` 또는 `assert_json_count_at`를 사용하세요:

```rust
app.get("/api/users")
    .await
    .assert_json_path("data.0.name", "Taylor")
    .assert_json_count_at("data", 2);
```

<!-- To inspect a deserialized value with custom logic, pass a typed closure to `assert_json_path_where`, or verify that a key is absent with `assert_json_missing_path`: -->
역직렬화한 값을 사용자 정의 로직으로 확인하려면 `assert_json_path_where`에 타입이 있는 클로저를 전달하세요. 키가 없는지는 `assert_json_missing_path`로 검증합니다.

```rust
app.get("/api/users")
    .await
    .assert_json_path_where("meta.total", |total: u64| total >= 2)
    .assert_json_missing_path("data.0.password");
```

<!-- When you want to match the entire JSON payload with no extra keys or elements, use `assert_exact_json`, or `assert_similar_json` to ignore array ordering. -->
추가 키나 요소 없이 전체 JSON 페이로드가 일치하는지 확인하려면 `assert_exact_json`를 사용하고, 배열 순서를 무시하려면 `assert_similar_json`를 사용하세요.

<!-- Whereas `assert_json` matches from the root of the response, `assert_json_fragment` verifies that a JSON object appears anywhere in the payload (like one item inside an array), and `assert_json_missing` verifies that it does not appear anywhere: -->
`assert_json`는 응답의 루트부터 일치 여부를 확인하는 반면, `assert_json_fragment`는 JSON 객체가 페이로드 내 어느 위치에든 존재하는지(예: 배열 안의 항목 하나) 검증하고, `assert_json_missing`는 해당 객체가 어느 위치에도 존재하지 않는지 검증합니다:

```rust
app.get("/api/users")
    .await
    .assert_json_fragment(json!({ "name": "Taylor", "role": "admin" }))
    .assert_json_missing(json!({ "name": "Jess" }));
```

<!-- To verify the keys and nesting of a JSON payload without pinning down exact values, use `assert_json_structure`. Arrays list required keys, objects map keys to nested structures, and `"*"` validates every item in an array: -->
정확한 값을 지정하지 않고 키와 중첩 구조를 검증하려면 `assert_json_structure`를 사용하세요. 배열에는 필수 키를 나열하고 객체에는 키별 중첩 구조를 지정하며 `"*"`는 배열의 모든 항목을 검증합니다.

```rust
app.get("/api/users")
    .await
    .assert_json_structure(json!({
        "data": { "*": ["id", "name", { "team": ["id", "name"] }] },
        "meta": ["total"],
    }));
```

<!-- Use `assert_exact_json_structure` if unexpected extra keys should also fail the test. -->
예상치 못한 추가 키도 테스트 실패로 처리하려면 `assert_exact_json_structure`를 사용하세요.

<a name="fluent-json-assertions"></a>
<!-- ### Fluent JSON assertions -->
### Fluent JSON assertions

<!-- API responses can accidentally start exposing unintended fields, such as a sensitive attribute added to a model. `assert_json_matches` passes a fluent assertion builder to your closure and fails if any key in the response is left unchecked unless you explicitly opt out with `etc()`: -->
모델에 추가한 민감한 속성처럼 API 응답에 의도하지 않은 필드가 노출될 수 있습니다. `assert_json_matches`는 클로저에 플루언트 어설션 빌더를 전달하며, `etc()`로 명시적으로 허용하지 않는 한 응답의 키 중 검사하지 않은 것이 있으면 실패합니다.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_are_shown_without_their_password(app: Application) {
    app.get("/api/users/1").await.assert_json_matches(|json| {
        json.equals("id", 1)
            .equals("name", "Taylor")
            .missing("password")
            .scope("team", |team| team.has("id").etc())
    });
}
```

<!-- Use `scope` to zoom into a nested object or array (paths inside the closure are relative to that path), `first` to inspect an array's first element, `each` to assert on every element, and `etc()` to allow remaining unchecked keys: -->
`scope`는 중첩 객체나 배열로 들어가며 클로저 내부 경로는 해당 경로 기준입니다. `first`는 배열 첫 요소를, `each`는 모든 요소를 검사하고 `etc()`는 남은 미검사 키를 허용합니다.

```rust
app.get("/api/users").await.assert_json_matches(|json| {
    json.has_count("data", 2)
        .first("data", |user| user.equals("name", "Taylor").etc())
        .each("data", |user| user.satisfies("id", |id: u64| id > 0).missing("password").etc())
        .etc()
});
```

<!--
| Method | Asserts |
| --- | --- |
| `has(path)`, `has_any(&[..])`, `missing(path)` | That a path has a value, that one of the paths does, or that it has none |
| `equals(path, value)` | The value at a path |
| `satisfies(path, check)` | That the value at a path passes your check, read as the closure's argument type |
| `contains(path, item)` | That a list item or object value equals `item` in full |
| `has_count(path, n)`, `has_count_in(path, range)` | How many items a list or object has |
| `scope(path, ..)`, `first(path, ..)`, `each(path, ..)` | The value at a path, a list's first item, or each item, in a closure |
| `etc()` | Nothing: it allows the keys the closure doesn't assert on |
-->
| 메서드 | 검증 내용 |
| --- | --- |
| `has(path)`, `has_any(&[..])`, `missing(path)` | 경로에 값이 있는지, 경로 중 하나에 값이 있는지, 또는 경로에 값이 없는지 |
| `equals(path, value)` | 경로에 있는 값 |
| `satisfies(path, check)` | 경로에 있는 값을 클로저의 인수 타입으로 읽었을 때 지정한 검사를 통과하는지 확인 |
| `contains(path, item)` | 목록 항목 또는 객체 값이 `item`과 완전히 일치하는지 확인 |
| `has_count(path, n)`, `has_count_in(path, range)` | 리스트나 객체의 항목 수 |
| `scope(path, ..)`, `first(path, ..)`, `each(path, ..)` | 클로저에서 특정 경로의 값, 목록의 첫 번째 항목 또는 각 항목을 검증 |
| `etc()` | 아무것도 검증하지 않음: 클로저가 검증하지 않는 키를 허용함 |

<a name="testing-inertia-pages"></a>
<!-- ## Testing Inertia pages -->
## Testing Inertia pages

<!-- To test an [Inertia](inertia.md) page, call `assert_inertia`, then assert on the page's component and props: -->
[Inertia](inertia.md) 페이지를 테스트하려면 `assert_inertia`를 호출한 뒤 컴포넌트와 props를 검증하세요.

```rust
app.get("/users/1")
    .await
    .assert_inertia()
    .component("Users/Show")
    .has("user")
    .equals("user.name", "Taylor")
    .missing("user.password");
```

<!-- For the full list of Inertia page assertions and partial reload testing, check out [testing pages](inertia.md#testing-pages) in the Inertia guide. -->
Inertia 페이지 어설션 전체와 부분 리로드 테스트는 Inertia 가이드의 [testing pages](inertia.md#testing-pages)를 참고하세요.

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- A response that rendered a [view](views.md) records the view's name and the template data passed to it: -->
[view](views.md)를 렌더링한 응답은 뷰 이름과 전달된 템플릿 데이터를 기록합니다.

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
`assert_head`는 HTML 페이지와 Inertia 페이지 모두에서 응답의 [head metadata](head.md)를 읽습니다.

```rust
app.get("/posts/1")
    .await
    .assert_head()
    .title("Hello World · Laravel")
    .meta("og:title", "Hello World · Laravel")
    .missing("robots");
```

<!-- For the full list of `<head>` assertions, check out [testing the head](head.md#testing-the-head) in the head metadata guide. -->
`<head>` 어설션 전체는 head 메타데이터 가이드의 [testing the head](head.md#testing-the-head)를 참고하세요.

<a name="testing-errors"></a>
<!-- ## Testing errors -->
## Testing errors

<!-- A response rendered for an [error](errors.md) retains the original error, so you can assert against the error type directly instead of matching HTML output. For example, suppose your checkout handler fails with a custom `PaymentFailed` error. `assert_error` checks the error type, and `assert_error_where` inspects its fields as well: -->
[error](errors.md)를 렌더링한 응답에는 원래 오류가 보존되므로 HTML 출력 대신 오류 타입을 직접 검증할 수 있습니다. 예를 들어 결제 핸들러가 사용자 정의 `PaymentFailed` 오류로 실패한다고 가정하겠습니다. `assert_error`는 오류 타입을 검사하고 `assert_error_where`는 필드도 확인합니다.

```rust
app.post("/checkout").await.assert_payment_required().assert_error::<PaymentFailed>();

app.post("/checkout")
    .await
    .assert_error_where(|error: &PaymentFailed| error.reason == "insufficient funds");
```

<!-- `assert_reported::<E>()` verifies that an error of type `E` was [reported](errors.md#failures-and-expected-outcomes) (either because it failed the request or because it was passed to [`laravel::report`](errors.md#reporting-and-carrying-on)). Use `assert_not_reported::<E>()` to verify that no error of type `E` was reported, and `assert_nothing_reported()` to assert that no errors were reported at all. -->
`assert_reported::<E>()`는 요청 실패나 [`laravel::report`](errors.md#reporting-and-carrying-on) 전달로 인해 타입 `E`의 오류가 [reported](errors.md#failures-and-expected-outcomes)됐는지 검증합니다. 타입 `E`의 오류가 보고되지 않았는지는 `assert_not_reported::<E>()`로, 아무 오류도 보고되지 않았는지는 `assert_nothing_reported()`로 검증하세요.

<a name="testing-the-database"></a>
<!-- ## Testing the database -->
## Testing the database

<!-- Tests that create users or place orders need a migrated database isolated from other tests. Laravel gives each test its own database copy and rolls back all writes automatically when the test finishes. -->
사용자를 만들거나 주문하는 테스트에는 다른 테스트와 격리되고 마이그레이션이 적용된 데이터베이스가 필요합니다. Laravel은 각 테스트에 자체 데이터베이스 복사본을 제공하고 테스트 종료 시 모든 쓰기를 자동 롤백합니다.

<a name="refreshing-the-database"></a>
<!-- ### Refreshing the database -->
### Refreshing the database

<!-- To give each test a clean database built from your [migrations](migrations.md), call `refresh_database` in `src/testing.rs` (new applications include it by default). It reads `DATABASE_URL` from your `.env` or `.env.testing` file, or you may point it at a separate test database in `src/testing.rs`: -->
각 테스트에 [migrations](migrations.md)로 만든 깨끗한 데이터베이스를 제공하려면 `src/testing.rs`에서 `refresh_database`를 호출하세요. 새 애플리케이션에는 기본 포함됩니다. `.env`나 `.env.testing`의 `DATABASE_URL`을 읽으며 `src/testing.rs`에서 별도 테스트 데이터베이스를 지정할 수도 있습니다.

```rust
use laravel::foundation::ApplicationBuilder;

pub fn configure() -> ApplicationBuilder {
    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_env("DATABASE_URL", "postgres://postgres@127.0.0.1/laravel_test")
        .refresh_database()
}
```

<!-- Each test borrows a numbered copy of that database (`laravel_test_1`, for example) that no other running test uses, so tests run in parallel. Laravel creates the copies on PostgreSQL and MySQL, so the database user needs permission to create databases. -->
각 테스트는 실행 중인 다른 테스트가 사용하지 않는, 번호가 붙은 데이터베이스 복사본(예: `laravel_test_1`)을 빌려 사용하므로 테스트가 병렬로 실행됩니다. Laravel은 PostgreSQL과 MySQL에 복사본을 생성하므로 데이터베이스 사용자에게 데이터베이스 생성 권한이 필요합니다.

<!-- The copies stay between test runs, so your tests don't wait for the migrations every time. When you change your application's code, including a migration or a schema file, Laravel rebuilds the copies. Changing only your tests doesn't. To rebuild the copies anyway (for example, after editing a file that a migration reads), touch a source file before you run your tests: -->
복사본은 테스트 실행 사이에도 유지되므로 테스트가 매번 마이그레이션을 기다리지 않아도 됩니다. 마이그레이션이나 스키마 파일을 포함한 애플리케이션 코드를 변경하면 Laravel이 복사본을 다시 만듭니다. 테스트만 변경하면 다시 만들지 않습니다. 그래도 복사본을 다시 만들려면(예를 들어 마이그레이션이 읽는 파일을 수정한 경우) 테스트를 실행하기 전에 소스 파일에 touch 명령을 실행하세요:

```shell
touch src/app.rs && cargo test
```

<!-- Each test runs in a transaction that's never committed, so its changes disappear when the test ends. Keep these differences in mind: -->
각 테스트는 커밋되지 않는 트랜잭션에서 실행되므로 테스트가 끝나면 변경 사항이 사라집니다. 다음 차이점을 염두에 두세요:

<!--
- Auto-increment IDs keep counting from one test to the next, because a rollback doesn't reset them. Assert the IDs that your application returns, not fixed ones like `1`.
- Create tables in migrations, not in tests. On MySQL, a statement like `CREATE TABLE` commits the transaction.
- Rows that a test writes aren't visible to other processes, such as a queue worker you started yourself.
-->
- 자동 증가 ID는 롤백해도 초기화되지 않으므로 한 테스트에서 다음 테스트로 넘어가도 계속 증가합니다. `1` 같은 고정된 ID가 아니라 애플리케이션이 반환하는 ID를 검증하세요.
- 테이블은 테스트가 아니라 마이그레이션에서 생성하세요. MySQL에서는 `CREATE TABLE` 같은 구문이 트랜잭션을 커밋합니다.
- 테스트가 기록한 행은 직접 시작한 큐 워커와 같은 다른 프로세스에서 보이지 않습니다.

<!-- If your application has hundreds of migrations, rebuilding the copies can take a while. To build them faster, [squash your migrations](migrations.md#squashing-migrations) into a schema file. Laravel loads the file into each copy, then runs only the migrations you've added since. -->
애플리케이션에 마이그레이션이 수백 개 있으면 복사본을 다시 만드는 데 시간이 걸릴 수 있습니다. 더 빠르게 만들려면 [squash your migrations](migrations.md#squashing-migrations)하여 스키마 파일로 합치세요. Laravel은 각 복사본에 이 파일을 로드한 다음, 그 이후에 추가한 마이그레이션만 실행합니다.

<!-- To give a test the rows it needs, create them with [`create!`](models.md#creating-models) (shown in [Acting as a user](#acting-as-a-user)) or with [model factories](factories.md). -->
테스트에 필요한 행을 제공하려면 [`create!`](models.md#creating-models)([Acting as a user](#acting-as-a-user)에 예시가 나와 있습니다) 또는 [model factories](factories.md)을 사용하여 생성하세요.

<a name="seeding-the-database"></a>
<!-- ### Seeding the database -->
### Seeding the database

<!-- If a test only needs one or two records, prefer [model factories](factories.md) over a seeder so each test clearly shows the data it relies on: -->
레코드 한두 개만 필요하면 의존하는 데이터가 명확히 드러나도록 시더보다 [model factories](factories.md)를 우선 사용하세요.

```rust
let user = User::factory().create().await?;

let posts = Post::factory()
    .for_(Post::user, &user)
    .count(3)
    .create()
    .await?;
```

<!-- When a test needs a larger set of fixture data, call `seed` with one of your [seeders](seeding.md). It runs in the test's transaction, so its rows disappear when the test ends: -->
더 많은 픽스처 데이터가 필요하면 [seeders](seeding.md) 중 하나를 지정해 `seed`를 호출하세요. 테스트 트랜잭션에서 실행되므로 종료 시 행이 사라집니다.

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

<!-- When most of your tests need the same rows (like your roles), seed each test database once instead. Call `seed_once` in `src/testing.rs`: -->
대부분의 테스트에 동일한 행(예: 역할)이 필요하면 대신 각 테스트 데이터베이스를 한 번씩 시딩하세요. `src/testing.rs`에서 `seed_once`을 호출하세요:

```rust
pub fn configure() -> ApplicationBuilder {
    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .refresh_database()
        .seed_once(crate::seeders::roles)
}
```

<!-- The seeder runs once for each copy of the test database, right after the migrations. Each test rolls back only its own changes, so every test starts with the seeded rows, including tests that count or list rows. Like the migrations, the seeder runs again when you change your application's code. -->
시더는 각 테스트 데이터베이스 복사본에서 마이그레이션 직후 한 번 실행됩니다. 각 테스트는 자신의 변경만 롤백하므로 행 수를 세거나 목록을 조회하는 테스트를 포함해 모든 테스트가 시드된 행으로 시작합니다. 마이그레이션처럼 애플리케이션 코드를 변경하면 시더도 다시 실행됩니다.

<!-- A test may still call `seed` for the rows it adds on top. Seeders that already ran for the copy don't run again, so a test that seeds `users`, which calls `roles`, doesn't create the roles twice. -->
추가 행을 위해 테스트에서 `seed`를 호출할 수도 있습니다. 복사본에서 이미 실행한 시더는 반복 실행하지 않으므로 `roles`를 호출하는 `users` 시더를 실행해도 역할이 중복 생성되지 않습니다.

<!-- To run a seeder before every test of a test application, without keeping its rows between tests, call `seed` on the builder: -->
행을 테스트 사이에 유지하지 않고 테스트 애플리케이션의 모든 테스트 전에 시더를 실행하려면 빌더에서 `seed`를 호출하세요.

```rust
fn app_with_posts() -> Application {
    app::testing::configure().seed(app::seeders::posts).create()
}

#[laravel::test(app = app_with_posts)]
async fn the_archive_paginates(app: Application) {
    app.get("/archive?page=2").await.assert_ok();
}
```

<!-- Both `seed` and `seed_once` require [`refresh_database`](#refreshing-the-database) to be enabled on your test application. Because `refresh_database` runs each test against an isolated database copy and rolls back changes automatically, requiring it prevents a test seeder from accidentally writing fixture data into a shared or local development database. -->
`seed`와 `seed_once` 모두 테스트 애플리케이션에서 [`refresh_database`](#refreshing-the-database)를 활성화해야 합니다. `refresh_database`는 격리된 복사본에서 테스트를 실행하고 변경을 자동 롤백하므로, 이를 요구하면 시더가 실수로 공유 또는 로컬 개발 데이터베이스에 픽스처를 쓰는 일을 막습니다.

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
`null`은 SQL NULL과 일치하며, 숫자와 불리언은 데이터베이스의 저장 방식에 관계없이 일치합니다. 날짜와 시간은 데이터베이스 고유의 텍스트 형식으로 작성하세요. PostgreSQL은 `timestamptz`을 `2026-10-23 12:00:00+00` 형식으로, MySQL은 `DATETIME`을 `2026-10-23 12:00:00` 형식으로 기록합니다. `assert_database_has`가 실패하면 가장 근접하게 일치한 행을 해당 형식으로 표시합니다.

<!-- To read a connection other than the default, name it with `connection`: `app.assert_database_count("audits", 1).connection("reporting").await`. -->
기본 연결이 아닌 다른 연결에서 읽으려면 `connection`으로 연결 이름을 지정하세요: `app.assert_database_count("audits", 1).connection("reporting").await`.

<!-- You can also query models directly inside a test and check their fields with standard assertions like `assert_eq!` and `assert!`, which is often cleaner when verifying enums, dates, or computed values: -->
테스트 안에서 모델을 직접 쿼리하고 `assert_eq!` 및 `assert!` 같은 표준 어설션으로 필드를 확인할 수도 있습니다. 열거형, 날짜 또는 계산된 값을 검증할 때는 이 방법이 더 깔끔한 경우가 많습니다:

```rust
let import = Import::find_or_fail(import.id).await?;

assert_eq!(import.status, "failed");
assert!(import.failed_at.is_some());
```

<a name="fakes"></a>
<!-- ## Fakes -->
## Fakes

<!-- Instead of hitting external APIs, sending real emails, or running external processes in your tests, Laravel provides built-in fakes that intercept calls and record them for assertions. Each `fake()` function returns a guard handle that stays active until dropped, so bind it to a variable (`let mail = mail::fake();`) rather than discarding it with `let _ = ...`. -->
테스트에서 외부 API를 호출하거나, 실제 이메일을 보내거나, 외부 프로세스를 실행하는 대신 사용할 수 있도록 Laravel은 호출을 가로채고 어설션에 사용할 수 있게 기록하는 내장 페이크를 제공합니다. 각 `fake()` 함수는 드롭될 때까지 활성 상태를 유지하는 가드 핸들을 반환하므로, `let _ = ...`로 버리지 말고 변수에 바인딩하세요(`let mail = mail::fake();`).

<!-- Check out each subsystem's testing guide for its fake and assertion API: -->
각 하위 시스템의 페이크 및 어설션 API는 해당 시스템의 테스트 가이드를 확인하세요:

<!--
- [Broadcasting](broadcasting.md#testing) (`broadcast::fake`)
- [Events](events.md#testing-events) (`event::fake`)
- [Feature flags](feature-flags.md#testing) (`feature::fake`)
- [File storage](filesystem.md#testing) (`storage::fake`)
- [HTTP client](http-client.md#testing) (`client::fake`)
- [Mail](mail.md#testing) (`mail::fake`)
- [Notifications](notifications.md#testing) (`notification::fake`)
- [Processes](processes.md#testing) (`process::fake`)
- [Queues](queues.md#testing) (`queue::fake`)
- [SMS](sms.md#testing) (`sms::fake`)
-->
- [Broadcasting](broadcasting.md#testing) (`broadcast::fake`)
- [Events](events.md#testing-events) (`event::fake`)
- [Feature flags](feature-flags.md#testing) (`feature::fake`)
- [File storage](filesystem.md#testing) (`storage::fake`)
- [HTTP client](http-client.md#testing) (`client::fake`)
- [Mail](mail.md#testing) (`mail::fake`)
- [Notifications](notifications.md#testing) (`notification::fake`)
- [Processes](processes.md#testing) (`process::fake`)
- [Queues](queues.md#testing) (`queue::fake`)
- [SMS](sms.md#testing) (`sms::fake`)

<a name="swapping-services"></a>
<!-- ## Swapping services -->
## Swapping services

<!-- To test code that interacts with an external system, such as a payment gateway, swap the real [service](container.md) in the container for a fake. For example, suppose your checkout handler injects a `Stripe` service: -->
결제 게이트웨이 같은 외부 시스템과 연동하는 코드를 테스트하려면 컨테이너의 실제 [service](container.md)를 가짜로 교체하세요. 예를 들어 결제 핸들러가 `Stripe` 서비스를 주입받는다고 가정하겠습니다.

```rust
use app::services::Stripe;
use laravel::prelude::*;

pub async fn store(stripe: Inject<Stripe>) -> laravel::Result<Redirect> {
    stripe.charge(2_000).await?;

    Ok(Redirect::to("/orders"))
}
```

<!-- You can give `Stripe` a `fake` constructor that records charges in memory instead of calling the Stripe API: -->
`Stripe`에 API를 호출하는 대신 청구를 메모리에 기록하는 `fake` 생성자를 만들 수 있습니다.

```rust
// src/services/stripe.rs
use std::sync::Mutex;

pub struct Stripe {
    mode: Mode,
}

enum Mode {
    Live { api_key: String },
    Fake(Mutex<Vec<u64>>),
}

impl Stripe {
    pub fn fake() -> Self {
        Self { mode: Mode::Fake(Mutex::default()) }
    }

    pub async fn charge(&self, cents: u64) -> laravel::Result<()> {
        match &self.mode {
            Mode::Live { api_key } => {
                // Send the charge request to Stripe...
                Ok(())
            }
            Mode::Fake(charges) => {
                charges.lock().unwrap().push(cents);
                Ok(())
            }
        }
    }

    pub fn assert_charged(&self, cents: u64) {
        let Mode::Fake(charges) = &self.mode else {
            panic!("Stripe is not faked");
        };

        assert!(charges.lock().unwrap().contains(&cents));
    }
}
```

<!-- In your test, `app.swap` replaces the service in the container and returns an `Arc<Stripe>` handle for assertions: -->
테스트의 `app.swap`은 컨테이너의 서비스를 교체하고 검증용 `Arc<Stripe>` 핸들을 반환합니다.

```rust
use app::services::Stripe;
use laravel::testing::prelude::*;

#[laravel::test]
async fn checkout_charges_the_customer(app: Application) {
    let stripe = app.swap(Stripe::fake());

    app.post("/checkout").await.assert_redirect();

    stripe.assert_charged(2_000);
}
```

<!-- Be sure to swap the service before sending any requests that resolve it. -->
서비스를 리졸브하는 요청을 보내기 전에 반드시 해당 서비스를 교체하세요.

<!-- When your handlers take a [trait contract](container.md#trait-contracts) like `Inject<dyn Geocoder>`, your fake can be a small struct of its own that implements the trait. Keep your own `Arc` of it for your assertions, and swap it in with `swap_as`. This fake geocoder returns fixed coordinates and records each address it's asked about, so the test never calls the real geocoding service: -->
핸들러가 `Inject<dyn Geocoder>` 같은 [trait contract](container.md#trait-contracts)을 받는 경우, 해당 트레이트를 구현하는 작은 별도의 구조체를 페이크로 사용할 수 있습니다. 어설션에 사용할 수 있도록 이 페이크의 `Arc`을 직접 보관하고, `swap_as`으로 교체하세요. 이 페이크 지오코더는 고정된 좌표를 반환하고 요청받은 각 주소를 기록하므로, 테스트에서는 실제 지오코딩 서비스를 전혀 호출하지 않습니다:

```rust
use std::sync::{Arc, Mutex};

use app::services::geocoder::{Coordinates, Geocoder};
use async_trait::async_trait;
use laravel::testing::prelude::*;

#[derive(Default)]
struct FakeGeocoder {
    addresses: Mutex<Vec<String>>,
}

#[async_trait]
impl Geocoder for FakeGeocoder {
    async fn locate(&self, address: &str) -> laravel::Result<Coordinates> {
        self.addresses.lock().unwrap().push(address.to_owned());

        Ok(Coordinates { latitude: 41.8781, longitude: -87.6298 })
    }
}

#[laravel::test]
async fn stores_are_found_near_the_address(app: Application) {
    let geocoder = Arc::new(FakeGeocoder::default());

    app.swap_as(Arc::clone(&geocoder) as Arc<dyn Geocoder>);

    app.get("/stores?address=Chicago").await.assert_ok();

    assert_eq!(*geocoder.addresses.lock().unwrap(), ["Chicago"]);
}
```

<a name="time-travel"></a>
<!-- ## Time travel -->
## Time travel

<!-- To test time-dependent behavior, such as an invitation expiring, advance your application's clock instead of sleeping. For example, suppose invitation links expire after 24 hours: -->
초대 만료처럼 시간에 의존하는 동작을 테스트하려면 기다리는 대신 애플리케이션 시계를 앞으로 옮기세요. 예를 들어 초대 링크가 24시간 후 만료된다고 가정하겠습니다.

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

<!-- `travel` takes a span in any unit (`25.hours()` or `1.month()`, for example). After it travels, the application's time stands still until you call `travel_back`. You may also call these methods: -->
`travel`은 임의의 단위로 표현된 시간 간격을 받습니다(예: `25.hours()` 또는 `1.month()`). 시간을 이동한 후에는 `travel_back`을 호출할 때까지 애플리케이션의 시간이 멈춰 있습니다. 다음 메서드도 호출할 수 있습니다:

<!--
- `travel_to(time)` travels to a specific time, like a `ZonedDateTime` or a `Timestamp`.
- `freeze_time()` stops time where it is.
- `freeze_second()` stops time at the start of the current second, so a time your test compares with one the database stored to the second matches exactly.
- `travel_back()` returns to the present.
-->
- `travel_to(time)`는 `ZonedDateTime` 또는 `Timestamp`와 같은 특정 시각으로 이동합니다.
- `freeze_time()`는 현재 시각에서 시간을 멈춥니다.
- `freeze_second()`는 현재 초의 시작 지점에서 시간을 멈추므로, 테스트에서 비교하는 시각이 데이터베이스에 초 단위로 저장된 시각과 정확히 일치합니다.
- `travel_back()`는 현재로 돌아옵니다.

<!-- Each test application maintains an isolated clock, so concurrent tests never shift each other's time. Read the current time with [`laravel::now()`](time.md#the-current-time) rather than `ZonedDateTime::now()` or `SystemTime::now()` so tests can control it. -->
각 테스트 애플리케이션은 독립된 시계를 유지하므로, 동시에 실행되는 테스트가 서로의 시간을 바꾸는 일은 없습니다. 테스트에서 시간을 제어할 수 있도록 `ZonedDateTime::now()`이나 `SystemTime::now()` 대신 [`laravel::now()`](time.md#the-current-time)로 현재 시각을 읽으세요.

<a name="testing-without-requests"></a>
<!-- ## Testing without requests -->
## Testing without requests

<!-- Some code is easier to test by invoking it directly rather than through an HTTP request. Because a test accepting `Application` runs inside the application context, you can call your own functions and resolve [services](container.md) with `app.resolve::<T>()`, returning the same instance your handlers receive. For example, suppose your application registers a `Cart` service with a `count` method: -->
일부 코드는 HTTP 요청보다 직접 호출해 테스트하는 편이 쉽습니다. `Application`을 받는 테스트는 애플리케이션 컨텍스트 안에서 실행되므로 함수를 직접 호출하고 `app.resolve::<T>()`로 [services](container.md)를 해결해 핸들러와 같은 인스턴스를 받을 수 있습니다. 예를 들어 애플리케이션이 `count` 메서드가 있는 `Cart` 서비스를 등록한다고 가정하겠습니다.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_cart_starts_empty(app: Application) {
    let cart = app.resolve::<Cart>().await;

    assert_eq!(cart.count(), 0);
}
```

<a name="testing-console-commands"></a>
<!-- ## Testing console commands -->
## Testing console commands

<!-- Call `app.command(...)` to execute a [console command](console.md), capture its output, and assert on both the exit status and output streams: -->
`app.command(...)`를 호출하면 [console command](console.md)를 실행하고 출력을 캡처해 종료 상태와 출력 스트림을 검증할 수 있습니다.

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

<!-- Status messages like `console.success` write to stderr, so verify them with `assert_error_output_contains`. Verify stdout output (from `line` and tables) with `assert_output_contains`. You may also assert absence with `assert_output_missing`, `assert_error_output_missing`, and `assert_no_output`. -->
`console.success`와 같은 상태 메시지는 stderr에 기록되므로 `assert_error_output_contains`로 검증하세요. stdout 출력(`line`와 표에서 생성되는 출력)은 `assert_output_contains`로 검증하세요. `assert_output_missing`, `assert_error_output_missing`, `assert_no_output`로 출력이 없다는 것도 단언할 수 있습니다.

<!-- To simulate interactive user input, chain `expects_question`, `expects_confirmation`, or other `expects_` helpers before awaiting the command. To learn more, check out [Testing commands](console.md#testing-commands) in the console guide. -->
대화형 사용자 입력을 시뮬레이션하려면 명령을 await하기 전에 `expects_question`, `expects_confirmation` 또는 다른 `expects_` 헬퍼를 체이닝하세요. 자세한 내용은 콘솔 가이드의 [Testing commands](console.md#testing-commands)를 참고하세요.
