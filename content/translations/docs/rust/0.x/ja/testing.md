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
Laravel はテストを考慮して設計されています。ネットワークポートを開かずにアプリケーション全体のミドルウェア、ルーティング、ハンドラーを通して HTTP リクエストを送り、数行のコードでレスポンスを検証できます。

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_application_returns_a_successful_response(app: Application) {
    app.get("/").await.assert_ok();
}
```

<!-- In this test, `app.get("/")` dispatches a `GET` request through your full middleware, routing, and error-handling pipeline, and `assert_ok()` verifies a `200` status code. Writing feature tests like this exercises your routes, middleware, and handlers together as real browser requests hit them. -->
このテストでは `app.get("/")` がミドルウェア、ルーティング、エラー処理の全体に `GET` リクエストを送り、`assert_ok()` が `200` ステータスを検証します。このような機能テストでは、ブラウザーからの実際のリクエストと同様にルート、ミドルウェア、ハンドラーを一緒に動かします。

<!-- `laravel::testing::prelude` imports everything from the [prelude](prelude.md) along with the test client traits on `Application` and the `json!` macro for building JSON payloads and assertions. -->
`laravel::testing::prelude` は [prelude](prelude.md) の全項目に加え、`Application` のテストクライアントトレイトと、JSON ペイロードやアサーションを作る `json!` マクロをインポートします。

<a name="unit-and-application-tests"></a>
<!-- ## Writing tests -->
## Writing tests

<!-- Place integration tests in the `tests/` directory and annotate each test function with `#[laravel::test]`. A test's parameters declare what it needs, so a test with no parameters runs as a lightweight unit test without booting an application: -->
結合テストは `tests/` ディレクトリに配置し、各関数に `#[laravel::test]` を付けます。パラメータはテストに必要なものを宣言するため、パラメータのないテストはアプリケーションを起動しない軽量な単体テストになります。

```rust
use laravel::testing::prelude::*;

#[laravel::test]
fn titles_become_slugs() {
    assert_eq!("Laravel Is Here!".slug(), "laravel-is-here");
}
```

<!-- For general value assertions, use Rust's built-in `assert!`, `assert_eq!`, and `assert_ne!` macros: -->
一般的な値の検証には、Rust 組み込みの `assert!`、`assert_eq!`、`assert_ne!` マクロを使います。

```rust
assert!(user.is_admin);
assert!(!user.is_suspended);
assert_eq!(invoice.total, 12_000);
assert_ne!(user.email, "other@example.com");
```

<!-- An `Application` argument gives the test a fresh application of its own, which [Configuring your tests](#configuring-your-tests) describes. The whole test runs inside the application, so you may call functions like `crypt::encrypt_string` or `laravel::config()` directly. Name the argument `_app` when you only need those functions: -->
`Application` 引数を指定すると、[Configuring your tests](#configuring-your-tests) で説明されているように、テスト専用の新しいアプリケーションが提供されます。テスト全体がそのアプリケーション内で実行されるため、`crypt::encrypt_string` や `laravel::config()` などの関数を直接呼び出せます。これらの関数だけが必要な場合は、引数の名前を `_app` にします:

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
テストは `async` にでき、`Result` を返して `?` を使えます。各テストのサービス、時計、メモ化した値は分離されるため、並行実行しても干渉しません。

<a name="running-tests"></a>
<!-- ### Running tests -->
### Running tests

<!-- Run your tests with Cargo. To run only some of them, pass part of their names: -->
Cargo でテストを実行します。一部だけを実行するには名前の一部を渡します。

```shell
cargo test

cargo test invitations
```

<!-- Cargo runs your tests in parallel, and `cargo nextest run` works too. Each test runs with an isolated application and, when you enable [`refresh_database`](#refreshing-the-database), an isolated database, so tests never wait on each other. -->
Cargo はテストを並列実行し、`cargo nextest run` も利用できます。各テストのアプリケーションは分離され、[`refresh_database`](#refreshing-the-database) が有効ならデータベースも分離されるため、互いに待機しません。

<a name="configuring-your-tests"></a>
<!-- ## Configuring your tests -->
## Configuring your tests

<!-- Application tests call `app::testing::create`, defined in `src/testing.rs`. It builds your application with `for_testing`, which loads your `.env` file (with variables set in your shell taking precedence), sets `APP_ENV` to `testing`, and applies the test overrides listed in `src/testing.rs`: -->
アプリケーションテストは `src/testing.rs` の `app::testing::create` を呼び出します。これは `for_testing` でアプリケーションを構築し、シェルの変数を優先して `.env` を読み、`APP_ENV` を `testing` にして `src/testing.rs` のテスト用上書きを適用します。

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
`.env` 内の変数のうち、`src/testing.rs` で上書きされていないものは、`DATABASE_URL` やアプリケーション独自の API キーなども含め、通常どおり有効になります。`.env` 内の変数が存在しないか空の場合（たとえば、`.env` ファイルがない CI 環境での `APP_KEY`）、`for_testing` が新しい `APP_KEY` と、上記と同じ高速なインメモリのフォールバックを補い、テストを引き続き実行できるようにします。

<!-- To change a variable for every test, add or edit an entry in `with_envs` inside `src/testing.rs`. To let a `.env` value take effect instead of an override above (like testing against a Redis cache configured in `.env`), remove that line from `with_envs`. -->
すべてのテストで変数を変更するには、`src/testing.rs` 内の `with_envs` にエントリを追加するか、既存のエントリを編集します。上記の上書き設定の代わりに `.env` の値を有効にするには（`.env` で設定した Redis キャッシュを使ってテストする場合など）、`with_envs` からその行を削除します。

<!-- In the `testing` environment, every job goes to the default queue connection, even one that names its own connection, so queued work runs during the test. -->
`testing` 環境では、独自の接続を指定しているジョブも含め、すべてのジョブがデフォルトのキュー接続に送られるため、キューに入れられた処理はテスト中に実行されます。

<!-- You may also create a `.env.testing` file in your project root. When `.env.testing` exists, `for_testing` reads it instead of `.env`, and the overrides in `src/testing.rs` still apply on top of it. -->
プロジェクトルートに `.env.testing` も作成できます。`.env.testing` が存在する場合、`for_testing` は `.env` の代わりに読み込み、その上に `src/testing.rs` の上書きを適用します。

<!-- To override a variable for only some tests, write a function that starts from `app::testing::configure()`, chains `with_env` or `with_envs`, and returns an `Application`, then name it in the test's attribute: -->
一部のテストだけで変数を上書きするには、`app::testing::configure()` から始めて `with_env` または `with_envs` を連結し、`Application` を返す関数を作り、テストの属性で指定します。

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
ファクトリを指定したテストは、引数を取らない場合でもそのアプリケーション内で実行されるため、`laravel::config()` などの関数を呼び出すだけの場合は引数を省略できます。

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- Send HTTP requests in a test by calling `get`, `post`, `put`, `patch`, or `delete` on `app` and awaiting the request, which returns a `TestResponse` for chaining [assertions](#available-assertions): -->
`app` の `get`、`post`、`put`、`patch`、`delete` を呼び、待機すると HTTP リクエストを送れます。返される `TestResponse` に [assertions](#available-assertions) を連結できます。

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn posts_are_listed(app: Application) {
    app.get("/posts").await.assert_ok().assert_see("Posts");
}
```

<!-- Requests target the host configured in `APP_URL` from `127.0.0.1`, and the test client automatically marks them as same-origin requests so [CSRF protection](csrf.md) allows them through. -->
リクエストは `127.0.0.1` から `APP_URL` のホストへ送られ、クライアントが同一オリジンとして自動設定するため、[CSRF protection](csrf.md) を通過します。

<a name="customizing-request-headers"></a>
<!-- ### Customizing request headers -->
### Customizing request headers

<!-- Use `header` to attach custom headers to a test request: -->
`header` でテストリクエストに独自のヘッダーを追加します。

```rust
app.get("/users")
    .header("accept", "application/json")
    .header("accept-language", "fr")
    .await
    .assert_ok();
```

<!-- To authenticate an API request with a bearer token, call `token`, which sets the `Authorization` header: -->
Bearer トークンで API リクエストを認証するには、`Authorization` ヘッダーを設定する `token` を呼びます。

```rust
app.get("/api/me").token("my-api-token").await.assert_ok();
```

<!-- To simulate a request arriving from a specific IP address (for example, when testing [trusted proxies](middleware.md#trusting-proxies) or [rate limits](rate-limiting.md#testing)), call `with_ip`: -->
特定の IP アドレスから届くリクエストをシミュレートするには（たとえば、[trusted proxies](middleware.md#trusting-proxies) や [rate limits](rate-limiting.md#testing) をテストする場合）、`with_ip` を呼び出します:

```rust
app.post("/login").with_ip([203, 0, 113, 7]).await.assert_redirect();
```

<a name="sending-input"></a>
<!-- ### Sending input -->
### Sending input

<!-- Use `form` to submit form fields to web and [Inertia](inertia.md) routes as a browser does (so validation failures redirect back with errors), or `json` to send a JSON payload to API endpoints with the `Accept: application/json` header: -->
`form` はブラウザーと同様に Web や [Inertia](inertia.md) のルートへフォームを送信するため、バリデーション失敗時にはエラーとともに元へリダイレクトします。`json` は `Accept: application/json` ヘッダー付きで API エンドポイントへ JSON を送ります。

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
署名付き Webhook ペイロードのような生のリクエストボディをそのまま送信するには、`body` と、コンテンツタイプを指定するための `header` を併用します:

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
アップロードをテストするには `attach` に [`Attachment`](http-client.md#attaching-files) を渡します。`form` のフィールドとともに multipart フォームに変換します。`Attachment::from_path` はベースパスからの相対パスでフィクスチャを読みます。

```rust
use laravel::http::client::Attachment;

app.post("/avatar")
    .attach("avatar", Attachment::from_path("tests/fixtures/taylor.png"))
    .form([("name", "Taylor")])
    .await
    .assert_ok();
```

<!-- For files created inline during a test, use `Attachment::from_data(bytes, "taylor.png")`. -->
テスト中に作成するファイルには `Attachment::from_data(bytes, "taylor.png")` を使います。

<!-- To test file size limits or image uploads without checking fixture files into your repository, use `Attachment::fake(name, kilobytes)` or `Attachment::fake_image(name, width, height)` (which generates a valid PNG): -->
リポジトリにフィクスチャを追加せずにサイズ制限や画像アップロードをテストするには、`Attachment::fake(name, kilobytes)` または有効な PNG を作る `Attachment::fake_image(name, width, height)` を使います。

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
`Attachment::fake` はファイルをゼロバイトで埋めるため、ファイルの内容を検査するバリデーションルール（たとえば `image` や `mimes`）では拒否されます。

<a name="cookies-and-sessions"></a>
<!-- ### Cookies and sessions -->
### Cookies and sessions

<!-- Each test request starts with an empty cookie jar. To carry cookies (including the session cookie) from one response into a subsequent request, pass the first response to `with_cookies_from`: -->
各テストリクエストは空の Cookie 保存領域から始まります。セッション Cookie を含め、レスポンスから次のリクエストへ引き継ぐには、最初のレスポンスを `with_cookies_from` に渡します。

```rust
let first = app.post("/settings/theme").form([("theme", "dark")]).await;

app.get("/settings")
    .with_cookies_from(&first)
    .await
    .assert_see("Dark theme");
```

<!-- Use `with_session` to seed session data before a request runs, and `assert_session_has` or `assert_session_missing` to verify what the handler stored or flashed: -->
`with_session` でリクエスト前にセッションを設定し、`assert_session_has` や `assert_session_missing` でハンドラーが保存またはフラッシュしたデータを検証します。

```rust
app.post("/checkout")
    .with_session(json!({ "coupon": "WELCOME10" }))
    .await
    .assert_redirect_to("/orders")
    .assert_session_has("status", "Order placed!")
    .assert_session_missing("coupon");
```

<!-- Session keys support dot notation (`settings.theme`). Use `assert_session_present` to check only that a key exists, or `assert_session_where` to inspect a deserialized session value with a closure: -->
セッションキーはドット記法（`settings.theme`）をサポートしています。キーが存在することだけを確認するには `assert_session_present` を、デシリアライズされたセッション値をクロージャで検査するには `assert_session_where` を使用します:

```rust
app.post("/cart")
    .form([("product", "7")])
    .await
    .assert_session_present("cart")
    .assert_session_where("cart", |cart: Vec<u64>| cart.contains(&7));
```

<!-- Session helpers apply only to routes running the session middleware (like routes in the `web` group). -->
セッションヘルパーは、セッションミドルウェアが実行されるルート（`web` グループ内のルートなど）にのみ適用されます。

<!-- To send a cookie with a request, pass its plain-text value to `cookie(name, value)`. Laravel handles cookie encryption automatically so your handler receives the value whether or not [`EncryptCookies`](cookies.md) runs on that route. On the response, assert decrypted cookie values with `assert_cookie`, removed cookies with `assert_cookie_expired`, or presence with `assert_cookie_present` and `assert_cookie_missing`: -->
リクエストで Cookie を送信するには、その平文の値を `cookie(name, value)` に渡します。Laravel は Cookie の暗号化を自動的に処理するため、そのルートで [`EncryptCookies`](cookies.md) が実行されるかどうかにかかわらず、ハンドラーはその値を受け取ります。レスポンスでは、`assert_cookie` で復号された Cookie の値を、`assert_cookie_expired` で Cookie が削除されたことを、`assert_cookie_present` と `assert_cookie_missing` で Cookie の有無をアサートします:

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
ログイン済みのユーザーとして送信するには、`acting_as` を使います。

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
ログイン、登録、ログアウト後の認証状態は、`assert_authenticated`、`assert_authenticated_as(&user)`、`assert_guest` で検証します。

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
フォームのリダイレクト先をテストするには、`follow_redirects` を呼びます。

```rust
app.post("/posts")
    .form([("title", "Hello")])
    .follow_redirects()
    .await
    .assert_ok()
    .assert_see("Post created!");
```

<!-- The test client follows each redirect with a `GET` and carries the cookies along, so the session and its flashed data reach the final page. It stops at a redirect to another site, such as a payment provider, and returns that redirect for you to check with `assert_redirect_to`. -->
クライアントは各リダイレクトを `GET` で追い、Cookie も引き継ぐため、セッションとフラッシュデータが最終ページに届きます。決済プロバイダなど別サイトへの転送では停止してそのレスポンスを返すため、`assert_redirect_to` で検証できます。

<a name="redirecting-back"></a>
<!-- ### Redirecting back -->
### Redirecting back

<!-- A form that fails validation redirects back to the previous page carrying the validation errors and flashed input. Tell the test client which page the request originated from using `from`, then verify the redirect with `assert_redirect_back_with_errors`: -->
バリデーションに失敗したフォームは、エラーとフラッシュ入力を伴って前のページへ戻ります。`from` で送信元を指定し、`assert_redirect_back_with_errors` で検証します。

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
`from` は `Referer` ヘッダーを設定します。`assert_redirect_back` は転送だけを、`assert_redirect_back_without_errors` はセッションにバリデーションエラーがないことも検証します。`assert_session_has_input` は次のページで `request.old` が読む入力を確認し、パスワードフィールドは決してフラッシュされません。

<a name="available-assertions"></a>
<!-- ## Available assertions -->
## Available assertions

<!-- Every assertion on `TestResponse` borrows and returns the response so you can chain multiple checks together. In addition to the assertions below, dedicated sections cover [cookies and sessions](#cookies-and-sessions), [authentication](#acting-as-a-user), [JSON](#testing-json-apis), [Inertia](#testing-inertia-pages), [views](#testing-views), [head metadata](#testing-head-metadata), and [errors](#testing-errors). -->
`TestResponse` の全アサーションはレスポンスを借用して返すため、複数の検証を連結できます。以下のほかに、[cookies and sessions](#cookies-and-sessions)、[authentication](#acting-as-a-user)、[JSON](#testing-json-apis)、[Inertia](#testing-inertia-pages)、[views](#testing-views)、[head metadata](#testing-head-metadata)、[errors](#testing-errors) を各節で説明します。

<a name="status-assertions"></a>
<!-- ### Status assertions -->
### Status assertions

<!-- Use `assert_status` with a status code number or `StatusCode`, or call one of the named helpers for common HTTP statuses: -->
`assert_status` に数値または `StatusCode` を渡すか、一般的な HTTP ステータス用ヘルパを呼びます。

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
| メソッド | 検証内容 |
| --- | --- |
| `assert_status(code)` | 数値または`StatusCode`で指定された正確なステータスコード |
| `assert_ok()`, `assert_created()`, `assert_accepted()`, `assert_no_content()` | 本文が空の `200`、`201`、`202`、または `204` |
| `assert_successful()`, `assert_client_error()`, `assert_server_error()` | `2xx`、`4xx`、または `5xx` のいずれかのステータス |
| `assert_bad_request()`, `assert_unauthorized()`, `assert_forbidden()`, `assert_not_found()` | `400`、`401`、`403`、または`404` |
| `assert_unprocessable()`, `assert_too_many_requests()`, `assert_internal_server_error()` | `422`、`429`、または`500` |

<a name="redirect-assertions"></a>
<!-- ### Redirect assertions -->
### Redirect assertions

<!-- Verify redirect responses and their target URLs or routes: -->
リダイレクトのレスポンスと転送先 URL またはルートを検証します。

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
| メソッド | 検証内容 |
| --- | --- |
| `assert_redirect()`, `assert_found()`, `assert_moved_permanently()` | 任意のリダイレクト、`302`、または`301` |
| `assert_redirect_to(path)`, `assert_redirect_contains(text)` | 指定したパスまたはURL、あるいは指定したテキストを含むURLへのリダイレクト |
| `assert_redirect_to_route(handler, params)` | ハンドラーのルートへのリダイレクト |
| `assert_redirect_to_signed_route(handler, params)` | ルートの有効な [signed URL](urls.md#signed-urls) へのリダイレクト |
| `assert_redirect_back()`, `assert_redirect_back_with_errors(&[..])`, `assert_redirect_back_without_errors()` | リクエストの送信元のページに戻るリダイレクト [from](#redirecting-back) |

<a name="header-and-download-assertions"></a>
<!-- ### Header and download assertions -->
### Header and download assertions

<!-- Check response headers or verify that a response initiates a file download: -->
レスポンスヘッダーやファイルのダウンロード開始を検証します。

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
| メソッド | アサーション内容 |
| --- | --- |
| `assert_header(name, value)`, `assert_header_contains(name, text)` | ヘッダの正確な値、またはいずれかの値に含まれる部分文字列 |
| `assert_header_present(name)`, `assert_header_missing(name)` | ヘッダが存在すること、または存在しないこと |
| `assert_download(name)` | レスポンスが指定されたファイル名でファイルをダウンロードすること |

<a name="content-assertions"></a>
<!-- ### Content assertions -->
### Content assertions

<!-- Assert on the text or raw HTML rendered in a response body: -->
レスポンス本文のテキストや生の HTML を検証します。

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
| メソッド | アサーション内容 |
| --- | --- |
| `assert_see(text)`, `assert_dont_see(text)` | ボディにテキストが含まれていること（または含まれていないこと）。プレーンテキストとHTMLエスケープされたテキストの両方にマッチします |
| `assert_see_in_order(&[..])` | ボディに各文字列が順番に含まれていること |
| `assert_see_text(text)`, `assert_dont_see_text(text)` | ボディのテキストに指定したテキストが含まれていること（または含まれていないこと）。タグを無視し、文字参照をデコードし、連続する空白をまとめます。タグは最初に除去されるため、マークアップが存在しないことを検証するには`assert_dont_see_html`を使用します |
| `assert_see_text_in_order(&[..])` | ボディのテキストに各文字列が順番に含まれていること |
| `assert_see_html(markup)`, `assert_dont_see_html(markup)` | ボディに生のHTMLマークアップがそのまま含まれていること（または含まれていないこと） |

<a name="validation-assertions"></a>
<!-- ### Validation assertions -->
### Validation assertions

<!-- Check which fields failed or passed validation. These assertions work for both JSON `422` responses and session-flashed web errors: -->
どのフィールドがバリデーションに成功、失敗したかを確認します。これらは JSON の `422` レスポンスとセッションにフラッシュした Web エラーの両方で動作します。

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
| メソッド | 検証内容 |
| --- | --- |
| `assert_invalid(&[..])`, `assert_valid(&[..])` | 指定されたフィールドにバリデーションエラーがあること、またはないこと |
| `assert_invalid_messages(&[(field, text)])` | 各フィールドに、指定されたテキストを含むエラーメッセージがあること |
| `assert_invalid_in(form, &[..])` | 指定されたフィールドに [named form](validation.md#pages-with-several-forms) 内でエラーがあること |

<a name="inspecting-responses-directly"></a>
<!-- ### Inspecting responses directly -->
### Inspecting responses directly

<!-- For custom assertions, inspect the response directly with `status()`, `header(name)`, `cookie(name)`, `bytes()`, `text()`, and `json()`. Use `bytes()` for binary downloads because `text()` replaces invalid UTF-8. -->
カスタムアサーションでは、`status()`、`header(name)`、`cookie(name)`、`bytes()`、`text()`、`json()`を使ってレスポンスを直接確認できます。`text()`は無効なUTF-8を置換するため、バイナリのダウンロードには`bytes()`を使用してください。

<!-- Because each assertion borrows the response, bind it to a variable if you also want to reuse its cookies or print its body while debugging: -->
各アサーションはレスポンスを借用するため、Cookieを再利用したり、デバッグ中に本文を出力したりする場合は、レスポンスを変数にバインドしてください。

```rust
let response = app.get("/posts").await;

response.assert_ok().assert_see("Posts");

println!("{}", response.text());
```

<!-- Cargo suppresses output from passing tests unless you pass `-- --nocapture` to `cargo test`. -->
`cargo test` に `-- --nocapture` を渡さなければ、Cargo は成功したテストの出力を表示しません。

<a name="testing-json-apis"></a>
<!-- ## Testing JSON APIs -->
## Testing JSON APIs

<!-- `assert_json` performs a partial match starting from the root of the response JSON. Mirror the structure down to the fields you care about, and Laravel ignores any extra keys on objects (`id`, `email`, `meta`) as well as extra trailing items in arrays. Array elements are compared in order starting from index `0`. -->
`assert_json` は、レスポンス JSON のルートから部分一致を行います。確認したいフィールドまでの構造を再現すると、Laravel はオブジェクト内の余分なキー（`id`、`email`、`meta`）と、配列の末尾にある余分な要素を無視します。配列の要素は、インデックス `0` から順番に比較されます。

<!-- For example, if `/api/users` returns: -->
例えば、`/api/users` が次を返す場合:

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
確認したいキーだけを指定すれば十分です。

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
アサーションが失敗すると、失敗メッセージは最初に一致しなかったパス（例えば、`data.1.name`）を直接示します。

<!-- To assert a single value using dot notation, call `assert_json_path`; to check an array's length, use `assert_json_count` or `assert_json_count_at`: -->
ドット記法を使って単一の値を検証するには、`assert_json_path` を呼び出します。配列の長さを確認するには、`assert_json_count` または `assert_json_count_at` を使用します:

```rust
app.get("/api/users")
    .await
    .assert_json_path("data.0.name", "Taylor")
    .assert_json_count_at("data", 2);
```

<!-- To inspect a deserialized value with custom logic, pass a typed closure to `assert_json_path_where`, or verify that a key is absent with `assert_json_missing_path`: -->
復元した値を独自のロジックで調べるには、型付きクロージャを `assert_json_path_where` に渡します。キーの不在は `assert_json_missing_path` で検証します。

```rust
app.get("/api/users")
    .await
    .assert_json_path_where("meta.total", |total: u64| total >= 2)
    .assert_json_missing_path("data.0.password");
```

<!-- When you want to match the entire JSON payload with no extra keys or elements, use `assert_exact_json`, or `assert_similar_json` to ignore array ordering. -->
余分なキーや要素を許容せずに JSON ペイロード全体の一致を検証するには、`assert_exact_json` を使用します。配列の順序を無視するには、`assert_similar_json` を使用します。

<!-- Whereas `assert_json` matches from the root of the response, `assert_json_fragment` verifies that a JSON object appears anywhere in the payload (like one item inside an array), and `assert_json_missing` verifies that it does not appear anywhere: -->
`assert_json` がレスポンスのルートから一致を検証するのに対し、`assert_json_fragment` は JSON オブジェクトがペイロード内のどこかに存在すること（配列内の要素の 1 つとしてなど）を検証し、`assert_json_missing` はそれがどこにも存在しないことを検証します:

```rust
app.get("/api/users")
    .await
    .assert_json_fragment(json!({ "name": "Taylor", "role": "admin" }))
    .assert_json_missing(json!({ "name": "Jess" }));
```

<!-- To verify the keys and nesting of a JSON payload without pinning down exact values, use `assert_json_structure`. Arrays list required keys, objects map keys to nested structures, and `"*"` validates every item in an array: -->
値を固定せずキーと入れ子構造を検証するには `assert_json_structure` を使います。配列は必須キーを列挙し、オブジェクトはキーに対応する構造を指定します。`"*"` は配列の全要素を検証します。

```rust
app.get("/api/users")
    .await
    .assert_json_structure(json!({
        "data": { "*": ["id", "name", { "team": ["id", "name"] }] },
        "meta": ["total"],
    }));
```

<!-- Use `assert_exact_json_structure` if unexpected extra keys should also fail the test. -->
想定外の追加キーも失敗にするには、`assert_exact_json_structure` を使います。

<a name="fluent-json-assertions"></a>
<!-- ### Fluent JSON assertions -->
### Fluent JSON assertions

<!-- API responses can accidentally start exposing unintended fields, such as a sensitive attribute added to a model. `assert_json_matches` passes a fluent assertion builder to your closure and fails if any key in the response is left unchecked unless you explicitly opt out with `etc()`: -->
モデルに追加した機密属性など、API が意図しないフィールドを公開することがあります。`assert_json_matches` は Fluent なアサーションビルダをクロージャに渡し、`etc()` で明示的に許可しない限り、未検証のキーがあると失敗します。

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
`scope` は入れ子のオブジェクトや配列へ移動し、クロージャ内のパスはそこからの相対指定になります。`first` は先頭要素、`each` は全要素を検証し、`etc()` は残りの未検証キーを許可します。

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
| メソッド | 検証内容 |
| --- | --- |
| `has(path)`, `has_any(&[..])`, `missing(path)` | パスに値があること、いずれかのパスに値があること、またはパスに値がないこと |
| `equals(path, value)` | 指定したパスの値 |
| `satisfies(path, check)` | パスにある値がクロージャの引数の型として読み取られ、指定したチェックに合格すること |
| `contains(path, item)` | リストの項目またはオブジェクトの値が `item` と完全に等しいこと |
| `has_count(path, n)`, `has_count_in(path, range)` | リストまたはオブジェクトの項目数 |
| `scope(path, ..)`, `first(path, ..)`, `each(path, ..)` | パスにある値、リストの最初の項目、または各項目をクロージャ内で検証 |
| `etc()` | 何も検証しません。クロージャがアサートしないキーを許可します |

<a name="testing-inertia-pages"></a>
<!-- ## Testing Inertia pages -->
## Testing Inertia pages

<!-- To test an [Inertia](inertia.md) page, call `assert_inertia`, then assert on the page's component and props: -->
[Inertia](inertia.md) ページをテストするには `assert_inertia` を呼び、コンポーネントと props を検証します。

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
アサーションの全一覧と部分リロードのテストは、Inertia ガイドの [testing pages](inertia.md#testing-pages) を参照してください。

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- A response that rendered a [view](views.md) records the view's name and the template data passed to it: -->
[view](views.md) を描画したレスポンスは、ビュー名と渡されたテンプレートデータを記録します。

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
`assert_head` は HTML と Inertia のどちらでも、レスポンスの [head metadata](head.md) を読みます。

```rust
app.get("/posts/1")
    .await
    .assert_head()
    .title("Hello World · Laravel")
    .meta("og:title", "Hello World · Laravel")
    .missing("robots");
```

<!-- For the full list of `<head>` assertions, check out [testing the head](head.md#testing-the-head) in the head metadata guide. -->
`<head>` の全アサーションは、head メタデータガイドの [testing the head](head.md#testing-the-head) を参照してください。

<a name="testing-errors"></a>
<!-- ## Testing errors -->
## Testing errors

<!-- A response rendered for an [error](errors.md) retains the original error, so you can assert against the error type directly instead of matching HTML output. For example, suppose your checkout handler fails with a custom `PaymentFailed` error. `assert_error` checks the error type, and `assert_error_where` inspects its fields as well: -->
[error](errors.md) のレスポンスは元のエラーを保持するため、HTML の照合ではなく型を直接検証できます。たとえば決済ハンドラーが独自の `PaymentFailed` エラーで失敗するとします。`assert_error` は型を、`assert_error_where` はフィールドも検証します。

```rust
app.post("/checkout").await.assert_payment_required().assert_error::<PaymentFailed>();

app.post("/checkout")
    .await
    .assert_error_where(|error: &PaymentFailed| error.reason == "insufficient funds");
```

<!-- `assert_reported::<E>()` verifies that an error of type `E` was [reported](errors.md#failures-and-expected-outcomes) (either because it failed the request or because it was passed to [`laravel::report`](errors.md#reporting-and-carrying-on)). Use `assert_not_reported::<E>()` to verify that no error of type `E` was reported, and `assert_nothing_reported()` to assert that no errors were reported at all. -->
`assert_reported::<E>()` は、リクエストの失敗または [`laravel::report`](errors.md#reporting-and-carrying-on) への受け渡しによって型 `E` のエラーが [reported](errors.md#failures-and-expected-outcomes) されたことを検証します。型 `E` が報告されていないことは `assert_not_reported::<E>()`、一切報告されていないことは `assert_nothing_reported()` で検証します。

<a name="testing-the-database"></a>
<!-- ## Testing the database -->
## Testing the database

<!-- Tests that create users or place orders need a migrated database isolated from other tests. Laravel gives each test its own database copy and rolls back all writes automatically when the test finishes. -->
ユーザー作成や注文のテストには、他のテストと分離されたマイグレーション済みデータベースが必要です。Laravel は各テストに専用のコピーを提供し、終了時にすべての書き込みを自動でロールバックします。

<a name="refreshing-the-database"></a>
<!-- ### Refreshing the database -->
### Refreshing the database

<!-- To give each test a clean database built from your [migrations](migrations.md), call `refresh_database` in `src/testing.rs` (new applications include it by default). It reads `DATABASE_URL` from your `.env` or `.env.testing` file, or you may point it at a separate test database in `src/testing.rs`: -->
[migrations](migrations.md) から作った初期状態のデータベースを各テストに与えるには、`src/testing.rs` で `refresh_database` を呼びます。新規アプリケーションではデフォルトで含まれます。`.env` または `.env.testing` の `DATABASE_URL` を読み、`src/testing.rs` で専用のデータベースも指定できます。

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
各テストは、実行中のほかのテストが使用していない、そのデータベースの番号付きコピー（たとえば`laravel_test_1`）を借りるため、テストは並列に実行されます。LaravelはPostgreSQLとMySQL上にコピーを作成するため、データベースユーザーにはデータベースを作成する権限が必要です。

<!-- The copies stay between test runs, so your tests don't wait for the migrations every time. When you change your application's code, including a migration or a schema file, Laravel rebuilds the copies. Changing only your tests doesn't. To rebuild the copies anyway (for example, after editing a file that a migration reads), touch a source file before you run your tests: -->
コピーはテストの実行後も保持されるため、テストのたびにマイグレーションを待つ必要はありません。マイグレーションやスキーマファイルを含むアプリケーションのコードを変更すると、Laravelはコピーを再構築します。テストだけを変更した場合は再構築しません。それでもコピーを再構築するには（たとえば、マイグレーションが読み込むファイルを編集した後など）、テストを実行する前にソースファイルをtouchしてください。

```shell
touch src/app.rs && cargo test
```

<!-- Each test runs in a transaction that's never committed, so its changes disappear when the test ends. Keep these differences in mind: -->
各テストはコミットされないトランザクション内で実行されるため、テストが終了すると変更は消えます。次の違いに注意してください。

<!--
- Auto-increment IDs keep counting from one test to the next, because a rollback doesn't reset them. Assert the IDs that your application returns, not fixed ones like `1`.
- Create tables in migrations, not in tests. On MySQL, a statement like `CREATE TABLE` commits the transaction.
- Rows that a test writes aren't visible to other processes, such as a queue worker you started yourself.
-->
- 自動インクリメントのIDはロールバックでリセットされないため、テストが変わっても連番が続きます。`1`のような固定値ではなく、アプリケーションが返すIDをアサートしてください。
- テーブルはテスト内ではなく、マイグレーションで作成してください。MySQLでは、`CREATE TABLE`のようなステートメントがトランザクションをコミットします。
- テストが書き込んだ行は、自分で起動したキューワーカーなど、ほかのプロセスからは見えません。

<!-- If your application has hundreds of migrations, rebuilding the copies can take a while. To build them faster, [squash your migrations](migrations.md#squashing-migrations) into a schema file. Laravel loads the file into each copy, then runs only the migrations you've added since. -->
アプリケーションに数百のマイグレーションがある場合、コピーの再構築に時間がかかることがあります。より速く構築するには、[squash your migrations](migrations.md#squashing-migrations)を行ってスキーマファイルにまとめてください。Laravelは各コピーにそのファイルを読み込み、その後に追加されたマイグレーションだけを実行します。

<!-- To give a test the rows it needs, create them with [`create!`](models.md#creating-models) (shown in [Acting as a user](#acting-as-a-user)) or with [model factories](factories.md). -->
テストに必要な行を用意するには、[`create!`](models.md#creating-models)（[Acting as a user](#acting-as-a-user)で紹介）または[model factories](factories.md)を使って作成してください。

<a name="seeding-the-database"></a>
<!-- ### Seeding the database -->
### Seeding the database

<!-- If a test only needs one or two records, prefer [model factories](factories.md) over a seeder so each test clearly shows the data it relies on: -->
1、2件だけ必要なら、依存データを明確にするためシーダより [model factories](factories.md) を優先してください。

```rust
let user = User::factory().create().await?;

let posts = Post::factory()
    .for_(Post::user, &user)
    .count(3)
    .create()
    .await?;
```

<!-- When a test needs a larger set of fixture data, call `seed` with one of your [seeders](seeding.md). It runs in the test's transaction, so its rows disappear when the test ends: -->
より多くのフィクスチャが必要なら [seeders](seeding.md) を指定して `seed` を呼びます。テストのトランザクションで実行され、終了時に行が消えます。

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
ほとんどのテストで同じ行（ロールなど）が必要な場合は、代わりに各テストデータベースに一度だけシードデータを投入してください。`src/testing.rs`で`seed_once`を呼び出します。

```rust
pub fn configure() -> ApplicationBuilder {
    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .refresh_database()
        .seed_once(crate::seeders::roles)
}
```

<!-- The seeder runs once for each copy of the test database, right after the migrations. Each test rolls back only its own changes, so every test starts with the seeded rows, including tests that count or list rows. Like the migrations, the seeder runs again when you change your application's code. -->
シーダは各コピーでマイグレーション直後に1回動作します。各テストは自分の変更だけを戻すため、件数や一覧のテストも含め、すべてが投入済みの行から始まります。マイグレーションと同様、アプリケーションコードを変更すると再実行されます。

<!-- A test may still call `seed` for the rows it adds on top. Seeders that already ran for the copy don't run again, so a test that seeds `users`, which calls `roles`, doesn't create the roles twice. -->
追加の行にはテストから `seed` を呼べます。コピーで実行済みのシーダは再実行されないため、`roles` を呼ぶ `users` を実行してもロールは二重作成されません。

<!-- To run a seeder before every test of a test application, without keeping its rows between tests, call `seed` on the builder: -->
行をテスト間に保持せず、各テストの前にシーダを実行するには、ビルダの `seed` を呼びます。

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
`seed` と `seed_once` はどちらも [`refresh_database`](#refreshing-the-database) の有効化が必要です。`refresh_database` は分離したコピーで実行して変更を自動で戻すため、必須にすることで、共有またはローカル開発のデータベースへ誤ってフィクスチャを書き込むことを防ぎます。

<a name="database-assertions"></a>
<!-- ### Database assertions -->
### Database assertions

<!-- To check what your application wrote, use `assert_database_has` and the other database assertions. Each one reads the table when you await it: -->
書き込まれた内容は `assert_database_has` などのデータベースアサーションで確認します。各アサーションは待機したときにテーブルを読みます。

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
| アサーション | 検証内容 |
| --- | --- |
| `assert_database_has(table, columns)` | 指定されたカラムの値をすべて持つ行が存在すること |
| `assert_database_missing(table, columns)` | 指定された列の値すべてに一致する行が存在しないこと |
| `assert_database_count(table, count)` | テーブルにちょうど `count` 行あること |
| `assert_database_empty(table)` | テーブルに行が存在しないこと |
| `assert_model_exists(&model)` | モデルのテーブルに、そのモデルのキーを持つ行が存在すること |
| `assert_model_missing(&model)` | モデルのテーブルに、そのモデルのキーを持つ行が存在しないこと |

<!-- `null` matches SQL NULL, and numbers and booleans match however the database stores them. Write dates and times in the database's own text format: PostgreSQL writes a `timestamptz` as `2026-10-23 12:00:00+00`, and MySQL writes a `DATETIME` as `2026-10-23 12:00:00`. When `assert_database_has` fails, it shows the rows that came closest, in that format. -->
`null` は SQL NULL と一致し、数値と真偽値はデータベースでの保存形式にかかわらず一致します。日付と時刻は、データベース固有のテキスト形式で記述してください。PostgreSQL は `timestamptz` を `2026-10-23 12:00:00+00` として書き出し、MySQL は `DATETIME` を `2026-10-23 12:00:00` として書き出します。`assert_database_has` が失敗すると、最も近い行がその形式で表示されます。

<!-- To read a connection other than the default, name it with `connection`: `app.assert_database_count("audits", 1).connection("reporting").await`. -->
デフォルト以外の接続から読み取るには、`connection` でその名前を指定します: `app.assert_database_count("audits", 1).connection("reporting").await`。

<!-- You can also query models directly inside a test and check their fields with standard assertions like `assert_eq!` and `assert!`, which is often cleaner when verifying enums, dates, or computed values: -->
テスト内でモデルを直接クエリし、`assert_eq!` や `assert!` などの標準のアサーションでフィールドを確認することもできます。列挙型、日付、計算値を検証する場合は、この方法のほうがすっきり書けることがよくあります:

```rust
let import = Import::find_or_fail(import.id).await?;

assert_eq!(import.status, "failed");
assert!(import.failed_at.is_some());
```

<a name="fakes"></a>
<!-- ## Fakes -->
## Fakes

<!-- Instead of hitting external APIs, sending real emails, or running external processes in your tests, Laravel provides built-in fakes that intercept calls and record them for assertions. Each `fake()` function returns a guard handle that stays active until dropped, so bind it to a variable (`let mail = mail::fake();`) rather than discarding it with `let _ = ...`. -->
テストで外部 API を呼び出したり、実際のメールを送信したり、外部プロセスを実行したりする代わりに、Laravel には呼び出しを横取りしてアサーション用に記録する組み込みのフェイクが用意されています。各 `fake()` 関数は、ドロップされるまで有効なガードハンドルを返すため、`let _ = ...` で破棄せず、変数に束縛してください（`let mail = mail::fake();`）。

<!-- Check out each subsystem's testing guide for its fake and assertion API: -->
フェイクとアサーションの API については、各サブシステムのテストガイドを参照してください:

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
決済ゲートウェイなど外部と連携するコードをテストするには、コンテナの実際の [service](container.md) をフェイクに置き換えます。たとえば決済ハンドラーに `Stripe` が注入されるとします。

```rust
use app::services::Stripe;
use laravel::prelude::*;

pub async fn store(stripe: Inject<Stripe>) -> laravel::Result<Redirect> {
    stripe.charge(2_000).await?;

    Ok(Redirect::to("/orders"))
}
```

<!-- You can give `Stripe` a `fake` constructor that records charges in memory instead of calling the Stripe API: -->
`Stripe` に、API を呼ばず請求をメモリへ記録する `fake` コンストラクタを用意できます。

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
テストの `app.swap` はコンテナのサービスを置き換え、検証用に `Arc<Stripe>` を返します。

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
サービスを解決するリクエストを送信する前に、必ずそのサービスを差し替えてください。

<!-- When your handlers take a [trait contract](container.md#trait-contracts) like `Inject<dyn Geocoder>`, your fake can be a small struct of its own that implements the trait. Keep your own `Arc` of it for your assertions, and swap it in with `swap_as`. This fake geocoder returns fixed coordinates and records each address it's asked about, so the test never calls the real geocoding service: -->
ハンドラーが `Inject<dyn Geocoder>` のような [trait contract](container.md#trait-contracts) を受け取る場合、フェイクには、そのトレイトを実装する独自の小さな構造体を使えます。アサーション用にその `Arc` を手元に保持し、`swap_as` で差し替えてください。このフェイクのジオコーダーは固定の座標を返し、問い合わせを受けた各住所を記録するため、テストが実際のジオコーディングサービスを呼び出すことはありません:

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
招待の期限切れなど時間依存の動作では、待機する代わりにアプリケーションの時計を進めます。たとえばリンクが24時間後に失効するとします。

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
`travel` は任意の単位の期間を受け取ります（たとえば `25.hours()` や `1.month()`）。時間を移動した後は、`travel_back` を呼び出すまでアプリケーションの時刻は止まったままになります。次のメソッドを呼び出すこともできます:

<!--
- `travel_to(time)` travels to a specific time, like a `ZonedDateTime` or a `Timestamp`.
- `freeze_time()` stops time where it is.
- `freeze_second()` stops time at the start of the current second, so a time your test compares with one the database stored to the second matches exactly.
- `travel_back()` returns to the present.
-->
- `travel_to(time)` は、`ZonedDateTime` や `Timestamp` などの特定の時刻に移動します。
- `freeze_time()` は、その時点で時刻を停止します。
- `freeze_second()` は、現在の秒の開始時点で時刻を停止するため、テストで比較する時刻が、データベースに秒単位で保存された時刻と完全に一致します。
- `travel_back()` は、現在に戻ります。

<!-- Each test application maintains an isolated clock, so concurrent tests never shift each other's time. Read the current time with [`laravel::now()`](time.md#the-current-time) rather than `ZonedDateTime::now()` or `SystemTime::now()` so tests can control it. -->
各テストアプリケーションは独立した時計を維持するため、並行して実行されるテストが互いの時刻をずらすことはありません。テストで時刻を制御できるように、現在の時刻は `ZonedDateTime::now()` や `SystemTime::now()` ではなく [`laravel::now()`](time.md#the-current-time) で取得してください。

<a name="testing-without-requests"></a>
<!-- ## Testing without requests -->
## Testing without requests

<!-- Some code is easier to test by invoking it directly rather than through an HTTP request. Because a test accepting `Application` runs inside the application context, you can call your own functions and resolve [services](container.md) with `app.resolve::<T>()`, returning the same instance your handlers receive. For example, suppose your application registers a `Cart` service with a `count` method: -->
HTTP リクエストより直接呼び出した方がテストしやすいコードもあります。`Application` を受け取るテストはアプリケーションのコンテキスト内で実行されるため、関数を呼び、`app.resolve::<T>()` で [services](container.md) を解決してハンドラーと同じインスタンスを取得できます。たとえば `count` メソッドを持つ `Cart` サービスを登録しているとします。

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
`app.command(...)` で [console command](console.md) を実行し、出力を取得して終了ステータスと出力ストリームを検証します。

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
`console.success` のようなステータスメッセージは stderr に書き込まれるため、`assert_error_output_contains` で検証してください。stdout への出力（`line` やテーブルからの出力）は `assert_output_contains` で検証してください。`assert_output_missing`、`assert_error_output_missing`、`assert_no_output` を使って、出力が存在しないことをアサートすることもできます。

<!-- To simulate interactive user input, chain `expects_question`, `expects_confirmation`, or other `expects_` helpers before awaiting the command. To learn more, check out [Testing commands](console.md#testing-commands) in the console guide. -->
対話的なユーザー入力をシミュレートするには、コマンドを await する前に、`expects_question`、`expects_confirmation`、またはその他の `expects_` ヘルパーをチェーンします。詳しくは、コンソールガイドの [Testing commands](console.md#testing-commands) を参照してください。
