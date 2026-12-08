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

<!-- An `Application` argument gives the test a fresh application of its own, which [Configuring your tests](#configuring-your-tests) describes. The whole test runs inside the application, so you may call functions such as `crypt::encrypt_string` or `laravel::config()` directly. Name the argument `_app` when you only need those functions: -->
`Application` 引数は [Configuring your tests](#configuring-your-tests) に記載された専用の新しいアプリケーションを提供します。テスト全体がその中で実行されるため、`crypt::encrypt_string` や `laravel::config()` などを直接呼べます。それらの関数だけが必要なら引数を `_app` と名付けます。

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

<!-- Any variable in `.env` that isn't overridden in `src/testing.rs`, such as `DATABASE_URL` or your application's own API keys, takes effect as usual. If a variable in `.env` is missing or empty, such as `APP_KEY` in CI without a `.env` file, `for_testing` fills in a fresh `APP_KEY` and the same fast, in-memory fallbacks above so tests still run. -->
`DATABASE_URL` や独自の API キーなど、`src/testing.rs` で上書きされない `.env` の変数は通常どおり適用されます。`.env` のない CI の `APP_KEY` など、`.env` の変数がないか空の場合、`for_testing` は新しい `APP_KEY` と上記の高速なインメモリ設定を補い、テストを実行できるようにします。

<!-- To change a variable for every test, add or edit an entry in `with_envs` inside `src/testing.rs`. To let a `.env` value take effect instead of an override above, such as testing against a Redis cache configured in `.env`, remove that line from `with_envs`. -->
全テストの変数を変更するには、`src/testing.rs` の `with_envs` に項目を追加、編集します。`.env` で設定した Redis キャッシュを使うなど、上書きより `.env` を優先したい場合は、対応する行を `with_envs` から削除します。

<!-- In the `testing` environment, every job goes to the default queue connection, even one that names its own connection, so queued work runs during the test. -->
`testing` 環境では独自の接続を指定したジョブも含め、すべてのジョブがデフォルトのキュー接続へ送られ、テスト中に実行されます。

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

<!-- A test that names a factory still runs inside its application when it takes no argument, so it may leave the argument out when it only calls functions such as `laravel::config()`. -->
ファクトリを指定したテストは引数がなくてもアプリケーション内で実行されるため、`laravel::config()` などを呼ぶだけなら引数を省略できます。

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

<!-- To simulate a request arriving from a specific IP address, such as when testing [trusted proxies](middleware.md#trusting-proxies) or [rate limits](rate-limiting.md#testing), call `with_ip`: -->
[trusted proxies](middleware.md#trusting-proxies) や [rate limits](rate-limiting.md#testing) のテストなどで特定 IP からのリクエストを再現するには、`with_ip` を呼びます。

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

<!-- To send a raw request body verbatim, such as a signed webhook payload, use `body` together with `header` for the content type: -->
署名済み Webhook ペイロードなどの生の本文をそのまま送るには、`body` とコンテンツタイプ用の `header` を使います。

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

<!-- Because `Attachment::fake` fills the file with zero bytes, validation rules that inspect file contents (such as `image` or `mimes`) will reject it. -->
`Attachment::fake` はファイルをゼロのバイトで満たすため、`image` や `mimes` のように内容を検査するバリデーションルールでは拒否されます。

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

<!-- Session keys support dot notation such as `settings.theme`. Use `assert_session_present` to check only that a key exists, or `assert_session_where` to inspect a deserialized session value with a closure: -->
セッションキーは `settings.theme` のようなドット記法に対応します。存在だけの検査は `assert_session_present`、復元した値のクロージャによる検査は `assert_session_where` を使います。

```rust
app.post("/cart")
    .form([("product", "7")])
    .await
    .assert_session_present("cart")
    .assert_session_where("cart", |cart: Vec<u64>| cart.contains(&7));
```

<!-- Session helpers apply only to routes running the session middleware (such as routes in the `web` group). -->
セッションヘルパは、`web` グループなどセッションミドルウェアを実行するルートにのみ適用されます。

<!-- To send a cookie with a request, pass its plain-text value to `cookie(name, value)`. Laravel handles cookie encryption automatically so your handler receives the value whether or not [`EncryptCookies`](cookies.md) runs on that route. On the response, assert decrypted cookie values with `assert_cookie`, removed cookies with `assert_cookie_expired`, or presence with `assert_cookie_present` and `assert_cookie_missing`: -->
Cookie を送るには平文の値を `cookie(name, value)` に渡します。暗号化は Laravel が処理するため、ルートで [`EncryptCookies`](cookies.md) が実行されるかに関係なくハンドラーが値を受け取れます。レスポンスでは `assert_cookie` で復号値を、`assert_cookie_expired` で削除を、`assert_cookie_present` と `assert_cookie_missing` で存在を検証します。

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

| メソッド | 検証内容 |
| --- | --- |
| `assert_status(code)` | 数値または `StatusCode` で指定する正確なステータス |
| `assert_ok()`, `assert_created()`, `assert_accepted()`, `assert_no_content()` | `200`、`201`、`202`、または本文が空の `204` |
| `assert_successful()`, `assert_client_error()`, `assert_server_error()` | 任意の `2xx`、`4xx`、`5xx` ステータス |
| `assert_bad_request()`, `assert_unauthorized()`, `assert_forbidden()`, `assert_not_found()` | `400`、`401`、`403`、`404` |
| `assert_unprocessable()`, `assert_too_many_requests()`, `assert_internal_server_error()` | `422`、`429`、`500` |

<a name="redirect-assertions"></a>
<!-- ### Redirect assertions -->
### Redirect assertions

<!-- Verify redirect responses and their target URLs or routes: -->
リダイレクトのレスポンスと転送先 URL またはルートを検証します。

```rust
app.post("/posts")
    .form([("title", "Hello")])
    .await
    .assert_redirect_to(route!(posts::index)?);

app.post("/orders")
    .form([("plan", "pro")])
    .await
    .assert_redirect_to(route!(orders::show, &order)?);

app.post("/invitations")
    .form([("email", "abigail@laravel.com")])
    .await
    .assert_redirect_to_signed_route(invitations::accept, &invitation);
```

| メソッド | 検証内容 |
| --- | --- |
| `assert_redirect()`, `assert_found()`, `assert_moved_permanently()` | 任意のリダイレクト、`302`、`301` |
| `assert_redirect_to(path)`, `assert_redirect_contains(text)` | 指定パスや URL、または指定文字列を含む URL への転送 |
| `assert_redirect_to_route(handler, params)` | ハンドラーのルートへの転送 |
| `assert_redirect_to_signed_route(handler, params)` | ルートの有効な [signed URL](urls.md#signed-urls) への転送 |
| `assert_redirect_back()`, `assert_redirect_back_with_errors(&[..])`, `assert_redirect_back_without_errors()` | 送信元のページへ戻る転送 [from](#redirecting-back) |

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

app.get("/invoices/1/download")
    .await
    .assert_ok()
    .assert_download("invoice-1.pdf");
```

| メソッド | 検証内容 |
| --- | --- |
| `assert_header(name, value)`, `assert_header_contains(name, text)` | ヘッダーの正確な値または部分文字列 |
| `assert_header_present(name)`, `assert_header_missing(name)` | ヘッダーの有無 |
| `assert_download(name)` | 指定ファイル名でのダウンロード |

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

| メソッド | 検証内容 |
| --- | --- |
| `assert_see(text)`, `assert_dont_see(text)` | 通常の文字列と HTML エスケープ済み文字列の両方で、本文に含まれるかどうか |
| `assert_see_in_order(&[..])` | 本文に各文字列が順序どおり含まれること |
| `assert_see_html(markup)`, `assert_dont_see_html(markup)` | 生の HTML マークアップがそのまま本文に含まれるかどうか |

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

| メソッド | 検証内容 |
| --- | --- |
| `assert_invalid(&[..])`, `assert_valid(&[..])` | 指定フィールドにバリデーションエラーがあるかどうか |
| `assert_invalid_messages(&[(field, text)])` | 各フィールドのエラーに指定文字列が含まれること |
| `assert_invalid_in(form, &[..])` | [named form](validation.md#pages-with-several-forms) の指定フィールドにエラーがあること |

<a name="inspecting-responses-directly"></a>
<!-- ### Inspecting responses directly -->
### Inspecting responses directly

<!-- For custom assertions beyond these helpers, inspect the response directly with `status()`, `header(name)`, `cookie(name)`, `text()`, and `json()`. Because each assertion borrows the response, bind it to a variable if you also want to reuse its cookies or print its body while debugging: -->
独自の検証では `status()`、`header(name)`、`cookie(name)`、`text()`、`json()` でレスポンスを直接調べます。アサーションはレスポンスを借用するため、Cookie の再利用やデバッグ時の本文表示も行うなら変数に束縛します。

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

<!-- `assert_json` performs a partial match starting from the root of the response JSON. Mirror the structure down to the fields you care about, and Laravel ignores any extra keys on objects (such as `id`, `email`, or `meta`) as well as extra trailing items in arrays. Array elements are compared in order starting from index `0`. -->
`assert_json` はレスポンス JSON のルートから部分一致を検証します。対象フィールドまでの構造を指定すると、`id`、`email`、`meta` などの余分なキーや配列末尾の追加要素は無視されます。配列はインデックス `0` から順に比較します。

<!-- For example, if `/api/users` returns: -->
たとえば `/api/users` が次の値を返すとします。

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

<!-- When the assertion fails, the failure message points directly to the first mismatched path, such as `data.1.name`. -->
失敗時のメッセージは `data.1.name` のように、最初に一致しなかったパスを直接示します。

<!-- To assert a single value using dot notation, call `assert_json_path`; to check an array's length, use `assert_json_count` or `assert_json_count_at`: -->
ドット記法で単一の値を検証するには `assert_json_path`、配列長には `assert_json_count` または `assert_json_count_at` を使います。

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
追加のキーや要素を許さず全 JSON を照合するには `assert_exact_json`、配列の順序を無視するには `assert_similar_json` を使います。

<!-- Whereas `assert_json` matches from the root of the response, `assert_json_fragment` verifies that a JSON object appears anywhere in the payload (such as one item inside an array), and `assert_json_missing` verifies that it does not appear anywhere: -->
`assert_json` はルートから照合しますが、`assert_json_fragment` は配列内の1要素など、ペイロードの任意の位置に JSON オブジェクトがあることを検証します。`assert_json_missing` はどこにもないことを確認します。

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

| メソッド | 検証内容 |
| --- | --- |
| `has(path)`, `has_any(&[..])`, `missing(path)` | 指定パスの値の存在、いずれかのパスでの存在、または不在 |
| `equals(path, value)` | 指定パスの値 |
| `satisfies(path, check)` | クロージャの引数型として読んだ値が検査に合格すること |
| `contains(path, item)` | リスト要素やオブジェクトの値が `item` と完全一致すること |
| `has_count(path, n)`, `has_count_in(path, range)` | リストやオブジェクトの要素数 |
| `scope(path, ..)`, `first(path, ..)`, `each(path, ..)` | パスの値、先頭要素、各要素をクロージャで検証 |
| `etc()` | 検証はせず、クロージャが確認しないキーを許可 |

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

<!-- Each test borrows a numbered copy of that database, such as `laravel_test_1`, that no other running test uses, so tests run in parallel. Laravel creates the copies on PostgreSQL and MySQL, so the database user needs permission to create databases. -->
各テストは `laravel_test_1` のような番号付きコピーを借ります。他の実行中のテストは使わないため並列化できます。PostgreSQL と MySQL では Laravel がコピーを作成するので、ユーザーにはデータベース作成権限が必要です。

<!-- The copies stay between test runs, so your tests don't wait for the migrations every time. When you change your application's code, including a migration or a schema file, Laravel rebuilds the copies. Changing only your tests doesn't. To rebuild the copies anyway, such as after editing a file that a migration reads, touch a source file before you run your tests: -->
コピーはテスト実行間で維持され、毎回マイグレーションを待つ必要はありません。マイグレーションやスキーマを含むアプリケーションのコードを変えると再構築されますが、テストだけの変更では行いません。マイグレーションが読むファイルを編集した場合など、強制的に再構築するには実行前にソースファイルの時刻を更新します。

```shell
touch src/app.rs && cargo test
```

<!-- Each test runs in a transaction that's never committed, so its changes disappear when the test ends. Keep these differences in mind: -->
各テストはコミットしないトランザクションで実行され、終了時に変更が消えます。次の違いに注意してください。

<!--
- Auto-increment IDs keep counting from one test to the next, because a rollback doesn't reset them. Assert the IDs that your application returns, not fixed ones such as `1`.
- Create tables in migrations, not in tests. On MySQL, a statement such as `CREATE TABLE` commits the transaction.
- Rows that a test writes aren't visible to other processes, such as a queue worker you started yourself.
-->
- ロールバックしても自動増分 ID は戻らず、次のテストでも増え続けます。`1` のような固定値ではなく、アプリケーションが返した ID を検証してください。
- テーブルはテスト内ではなくマイグレーションで作成します。MySQL の `CREATE TABLE` などはトランザクションをコミットします。
- テストで書いた行は、自分で起動したキューワーカーなど別プロセスからは見えません。

<!-- If your application has hundreds of migrations, rebuilding the copies can take a while. To build them faster, [squash your migrations](migrations.md#squashing-migrations) into a schema file. Laravel loads the file into each copy, then runs only the migrations you've added since. -->
マイグレーションが数百件あると再構築に時間がかかります。[squash your migrations](migrations.md#squashing-migrations) に従ってスキーマファイルにまとめると高速になります。Laravel は各コピーにファイルを読み、その後に追加されたマイグレーションだけを実行します。

<!-- To give a test the rows it needs, create them with [`create!`](models.md#creating-models) (as in [Acting as a user](#acting-as-a-user)) or with [model factories](factories.md). -->
必要な行は、[Acting as a user](#acting-as-a-user) と同様に [`create!`](models.md#creating-models)、または [model factories](factories.md) で作成します。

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

<!-- When most of your tests need the same rows, such as your roles, seed each test database once instead. Call `seed_once` in `src/testing.rs`: -->
ロールなど、多くのテストが同じ行を必要とする場合は、データベースごとに1回投入します。`src/testing.rs` で `seed_once` を呼びます。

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

| アサーション | 検証内容 |
| --- | --- |
| `assert_database_has(table, columns)` | 指定した全カラム値を持つ行の存在 |
| `assert_database_missing(table, columns)` | 指定した全カラム値を持つ行の不在 |
| `assert_database_count(table, count)` | 行数が正確に `count` 件であること |
| `assert_database_empty(table)` | 行が存在しないこと |
| `assert_model_exists(&model)` | モデルのテーブルにそのキーの行があること |
| `assert_model_missing(&model)` | モデルのテーブルにそのキーの行がないこと |

<!-- `null` matches SQL NULL, and numbers and booleans match however the database stores them. Write dates and times in the database's own text format: PostgreSQL writes a `timestamptz` as `2026-10-23 12:00:00+00`, and MySQL writes a `DATETIME` as `2026-10-23 12:00:00`. When `assert_database_has` fails, it shows the rows that came closest, in that format. -->
`null` は SQL NULL に一致し、数値と真偽値は保存形式に関係なく一致します。日時はデータベース固有の文字形式で指定します。PostgreSQL は `timestamptz` を `2026-10-23 12:00:00+00`、MySQL は `DATETIME` を `2026-10-23 12:00:00` とします。`assert_database_has` が失敗すると、その形式で最も近い行を表示します。

<!-- To read a connection other than the default, name it with `connection`, as in `app.assert_database_count("audits", 1).connection("reporting").await`. -->
別の接続を読むには、`app.assert_database_count("audits", 1).connection("reporting").await` のように `connection` で指定します。

<!-- You can also query models directly inside a test and check their fields with standard assertions like `assert_eq!` and `assert!`, which is often cleaner when verifying enums, dates, or computed values: -->
テスト内でモデルを直接取得し、`assert_eq!` や `assert!` でフィールドを調べることもできます。列挙型、日付、計算値の検証ではこの方が明確な場合が多くあります。

```rust
let import = Import::find_or_fail(import.id).await?;

assert_eq!(import.status, "failed");
assert!(import.failed_at.is_some());
```

<a name="fakes"></a>
<!-- ## Fakes -->
## Fakes

<!-- Instead of hitting external APIs, sending real emails, or running external processes in your tests, Laravel provides built-in fakes that intercept calls and record them for assertions. Each `fake()` function returns a guard handle that stays active until dropped, so bind it to a variable (such as `let mail = mail::fake();`) rather than discarding it with `let _ = ...`. -->
テストで外部 API や実際のメール送信、外部プロセスを使う代わりに、Laravel の組み込みフェイクで呼び出しを捕捉、記録して検証できます。各 `fake()` は破棄するまで有効なガードを返すため、`let _ = ...` で捨てず、`let mail = mail::fake();` のように変数に束縛します。

<!-- Check out each subsystem's testing guide for its fake and assertion API: -->
各サブシステムのフェイクとアサーション API は、それぞれのテストガイドを参照してください。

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
サービスを解決するリクエストを送る前に必ず置き換えてください。

<!-- When your handlers take a [trait contract](container.md#trait-contracts), such as `Inject<dyn Geocoder>`, your fake can be a small struct of its own that implements the trait. Keep your own `Arc` of it for your assertions, and swap it in with `swap_as`. This fake geocoder returns fixed coordinates and records each address it's asked about, so the test never calls the real geocoding service: -->
ハンドラーが `Inject<dyn Geocoder>` などの [trait contract](container.md#trait-contracts) を受け取る場合、フェイクをトレイトを実装した小さな構造体にできます。検証用の `Arc` を保持し、`swap_as` で差し替えます。このフェイクは固定座標を返して問い合わせ住所を記録するので、実際のジオコーディングを呼びません。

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

<!-- `travel` takes a span in any unit, such as `25.hours()` or `1.month()`. After it travels, the application's time stands still until you call `travel_back`. You may also call these methods: -->
`travel` は `25.hours()` や `1.month()` など任意の単位の期間を受け取ります。移動後の時間は `travel_back` を呼ぶまで停止します。次のメソッドも使えます。

<!--
- `travel_to(time)` travels to a time, such as a `ZonedDateTime` or a `Timestamp`.
- `freeze_time()` stops time where it is.
- `freeze_second()` stops time at the start of the current second, so a time your test compares with one the database stored to the second matches exactly.
- `travel_back()` returns to the present.
-->
- `travel_to(time)` は `ZonedDateTime` や `Timestamp` などで指定した時刻へ移動します。
- `freeze_time()` は現在の時刻で停止します。
- `freeze_second()` は現在秒の開始時点で止め、秒単位で保存されたデータベースの時刻とテストで正確に一致させます。
- `travel_back()` は現在へ戻ります。

<!-- Each test application maintains an isolated clock, so concurrent tests never shift each other's time. Read the current time with [`laravel::now()`](time.md#the-current-time) rather than `ZonedDateTime::now()` or `SystemTime::now()` so tests can control it. -->
時計はテストごとに分離され、並行実行でも干渉しません。テストで制御できるよう、`ZonedDateTime::now()` や `SystemTime::now()` の代わりに [`laravel::now()`](time.md#the-current-time) で現在時刻を取得します。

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

<!-- Status messages such as `console.success` write to stderr, so verify them with `assert_error_output_contains`. Verify stdout output (from `line` and tables) with `assert_output_contains`. You may also assert absence with `assert_output_missing`, `assert_error_output_missing`, and `assert_no_output`. -->
`console.success` などは stderr に書くため、`assert_error_output_contains` で検証します。`line` やテーブルの stdout は `assert_output_contains` で確認します。不在の検証には `assert_output_missing`、`assert_error_output_missing`、`assert_no_output` も使えます。

<!-- To simulate interactive user input, chain `expects_question`, `expects_confirmation`, or other `expects_` helpers before awaiting the command. To learn more, check out [Testing commands](console.md#testing-commands) in the console guide. -->
対話的な入力を再現するには、コマンドを待機する前に `expects_question`、`expects_confirmation` などの `expects_` ヘルパを連結します。詳しくは [Testing commands](console.md#testing-commands) を参照してください。
