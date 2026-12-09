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
アプリケーションに加えるどの変更も、手を加えていないページを壊す可能性があります。テストは、ユーザーが気づく前にそれを検出します。Laravelはテストを念頭に置いて構築されています。テストはサーバーを起動せずにアプリケーション全体を通してリクエストを送り、レスポンスを検証するため、ページが動作することを確認するテストを1行で記述できます。

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_application_returns_a_successful_response(app: Application) {
    app.get("/").await.assert_ok();
}
```

<!-- `get` makes a `GET` request, and `assert_ok` asserts a `200` status code. The request goes through middleware, routing, and error handling, as a request from a browser does. Most of your tests should look like this one, because a test that makes a request checks your routes, middleware, and handlers together. -->
`get`は`GET`リクエストを送信し、`assert_ok`はステータスコードが`200`であることをアサートします。リクエストは、ブラウザーからのリクエストと同様に、ミドルウェア、ルーティング、エラー処理を通ります。リクエストを送信するテストではルート、ミドルウェア、ハンドラーをまとめて検証できるため、ほとんどのテストはこの例のように記述するとよいでしょう。

<!-- `laravel::testing::prelude` imports everything in the [prelude](prelude.md), plus the traits that add the test client's methods to `Application` and the `json!` macro for JSON bodies and assertions. The examples on this page assume it. -->
`laravel::testing::prelude`は、[prelude](prelude.md)のすべてに加えて、テストクライアントのメソッドを`Application`に追加するトレイトと、JSONボディおよびアサーション用の`json!`マクロをインポートします。このページの例は、このインポートを前提としています。

<a name="unit-and-application-tests"></a>
<!-- ## Writing tests -->
## Writing tests

<!-- Put your tests in the `tests/` directory, as the skeleton does, and mark each one with `#[laravel::test]`. A test's arguments say what it needs, so a test without arguments runs without an application, as a unit test: -->
スケルトンと同じようにテストを`tests/`ディレクトリに配置し、それぞれに`#[laravel::test]`を付けてください。テストの引数はそのテストが必要とするものを表すため、引数のないテストは、単体テストとしてアプリケーションなしで実行されます。

```rust
use laravel::testing::prelude::*;

#[laravel::test]
fn titles_become_slugs() {
    assert_eq!("Laravel Is Here!".slug(), "laravel-is-here");
}
```

<!-- An `Application` argument gives the test a fresh application of its own, which [Configuring your tests](#configuring-your-tests) describes. The whole test runs inside the application, so you may call functions such as `crypt::encrypt_string` or `laravel::config()` directly. Name the argument `_app` when you only need those functions: -->
`Application`引数を指定すると、テスト専用の新しいアプリケーションが提供されます。これについては[Configuring your tests](#configuring-your-tests)で説明しています。テスト全体がアプリケーション内で実行されるため、`crypt::encrypt_string`や`laravel::config()`などの関数を直接呼び出せます。これらの関数だけが必要な場合は、引数に`_app`という名前を付けてください。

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
テストは`async`にすることができ、`?`を使えるように`Result`を返すこともできます。各テストには専用のサービス、クロック、メモ化された値が用意されるため、あるテストが別のテストから見える状態を変更することはできません。

<a name="running-tests"></a>
<!-- ### Running tests -->
### Running tests

<!-- Run your tests with Cargo. To run only some of them, pass part of their names: -->
Cargoでテストを実行します。一部のテストだけを実行するには、その名前の一部を渡してください。

```shell
cargo test

cargo test invitations
```

<!-- Cargo runs your tests in parallel, and `cargo nextest run` works too. Each test has its own application and, when you [refresh the database](#refreshing-the-database), its own database, so tests don't wait for each other. -->
Cargo はテストを並列に実行し、`cargo nextest run` も機能します。各テストには専用のアプリケーションがあり、[refresh the database](#refreshing-the-database) すると専用のデータベースも用意されるため、テストが互いに待機することはありません。

<a name="configuring-your-tests"></a>
<!-- ## Configuring your tests -->
## Configuring your tests

<!-- Application tests call `app::testing::create`, which the skeleton defines in `src/testing.rs`. It builds your application with `for_testing`, which ignores your `.env` file and your shell's environment, and sets these variables instead: -->
アプリケーションテストは `app::testing::create` を呼び出します。これはスケルトンの `src/testing.rs` で定義されています。これにより、`for_testing` を使ってアプリケーションが構築されます。その際、`.env` ファイルとシェルの環境は無視され、代わりに次の変数が設定されます：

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
| 変数 | 値 |
| --- | --- |
| `APP_ENV` | `testing` |
| `APP_DEBUG` | `true` |
| `APP_KEY` | アプリケーションごとに新しいキー |
| `APP_BASE_PATH` | 渡すパス。通常は `env!("CARGO_MANIFEST_DIR")` |
| `SESSION_DRIVER` | `memory` |
| `CACHE_STORE` | `memory` |
| `FEATURE_STORE` | `memory` |
| `BCRYPT_ROUNDS` | `4` |
| `QUEUE_CONNECTION` | `sync` |

<!-- In the `testing` environment, every job goes to the default queue connection, even one that names its own connection, so queued work runs during the test. -->
`testing` 環境では、独自の接続を指定しているジョブも含め、すべてのジョブがデフォルトのキュー接続に送られるため、キューに入れられた処理はテスト中に実行されます。

<!-- Every other variable keeps its default. To set another variable for every test, such as one your own configuration reads, or to replace one above, pass it to `with_env`, or pass several to `with_envs`, in `src/testing.rs`: -->
それ以外の変数はすべてデフォルト値を維持します。独自の設定で読み取る変数など、別の変数をすべてのテストで設定する場合や、上記の変数を置き換える場合は、`src/testing.rs` 内で `with_env` に渡すか、複数の変数を `with_envs` に渡します。

```rust
use laravel::foundation::ApplicationBuilder;

pub fn configure() -> ApplicationBuilder {
    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_envs([("BILLING_CURRENCY", "eur"), ("SESSION_LIFETIME", "5")])
}
```

<!-- To configure the application for only some tests, write a function that starts from `app::testing::configure()` and returns an `Application`, then name it in the test's attribute: -->
一部のテストでのみアプリケーションを設定するには、`app::testing::configure()` を起点として `Application` を返す関数を作成し、テストの属性でその関数を指定します。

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
`tests/` 内ではなく、ライブラリのモジュール内にあるテストでは、クレート内のパスでファクトリを指定します: `#[laravel::test(app = crate::testing::create)]`。

<!-- To test that your application refuses to start, such as with an invalid environment variable, call `try_create` instead of `create`. It returns the reason as an error: -->
無効な環境変数が指定された場合などに、アプリケーションが起動を拒否することをテストするには、`create` の代わりに `try_create` を呼び出します。その理由がエラーとして返されます。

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
リクエストを送信するには、パスを指定して `get`、`post`、`put`、`patch`、または `delete` を呼び出し、その結果を await します。await するとリクエストが送信され、[assertions](#available-assertions) に対する `TestResponse` が返されます。

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn posts_are_listed(app: Application) {
    app.get("/posts").await.assert_ok().assert_see("Posts");
}
```

<!-- Requests go to the host in your `APP_URL`, from the IP address `127.0.0.1`. The test client marks each request as coming from your own pages, as a browser does, so [CSRF protection](csrf.md) lets it through. -->
リクエストは IP アドレス `127.0.0.1` から、`APP_URL` に指定されたホストへ送信されます。テストクライアントは、ブラウザと同様に、各リクエストが自分のページから送信されたものであることを示すため、[CSRF protection](csrf.md) はそのリクエストを通過させます。

<a name="customizing-request-headers"></a>
<!-- ### Customizing request headers -->
### Customizing request headers

<!-- To set a request's headers, call `header`: -->
リクエストのヘッダーを設定するには、`header` を呼び出します。

```rust
app.get("/users")
    .header("accept", "application/json")
    .header("accept-language", "fr")
    .await
    .assert_ok();
```

<!-- To call an API with a bearer token, use `token`, which sets the `Authorization` header: -->
Bearerトークンを使ってAPIを呼び出すには、`token`を使用します。これにより、`Authorization`ヘッダーが設定されます:

```rust
app.get("/api/me").token("my-api-token").await.assert_ok();
```

<!-- To send a request from another IP address, such as when you test [trusted proxies](middleware.md#trusting-proxies) or [rate limits](rate-limiting.md#testing), use `with_ip`: -->
[trusted proxies](middleware.md#trusting-proxies)や[rate limits](rate-limiting.md#testing)をテストする場合など、別のIPアドレスからリクエストを送信するには、`with_ip`を使用します:

```rust
app.post("/login").with_ip([203, 0, 113, 7]).await.assert_redirect();
```

<a name="sending-input"></a>
<!-- ### Sending input -->
### Sending input

<!-- To send a form, as a browser does, use `form`. To send JSON, use `json`, which also asks for a JSON response: -->
ブラウザーと同じようにフォームを送信するには、`form`を使用します。JSONを送信するには、`json`を使用します。これはJSON形式のレスポンスも要求します:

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
ファイルをアップロードするには、[`Attachment`](http-client.md#attaching-files)を`attach`で添付します。リクエストはマルチパートフォームになり、`form`のフィールドがあれば、それらも含まれます。`Attachment::from_path`は、アプリケーションのベースパスを基準とする相対パスでファイルを読み込みます:

```rust
use laravel::http::client::Attachment;

app.post("/avatar")
    .attach("avatar", Attachment::from_path("tests/fixtures/taylor.png"))
    .form([("name", "Taylor")])
    .await
    .assert_ok();
```

<!-- For a file built in the test, use `Attachment::from_data(bytes, "taylor.png")`. -->
テスト内で作成したファイルには、`Attachment::from_data(bytes, "taylor.png")`を使用します。

<!-- To send a body exactly as given, such as a webhook's payload, use `body`, and set its content type with `header`: -->
Webhookのペイロードなど、本文を指定されたとおりに送信するには、`body`を使用し、`header`でコンテンツタイプを設定します:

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
各リクエストは、新しいブラウザーと同じように、Cookieがない状態で開始されます。あるレスポンスのCookieを次のリクエストに引き継ぎ、それとともにユーザーのセッションも引き継ぐには、`with_cookies_from`を使用します:

```rust
let first = app.post("/settings/theme").form([("theme", "dark")]).await;

app.get("/settings")
    .with_cookies_from(&first)
    .await
    .assert_see("Dark theme");
```

<!-- To start a request with session data, use `with_session`. To check what the request left in the session, including flashed data, use `assert_session_has` and `assert_session_missing`: -->
セッションデータを持った状態でリクエストを開始するには、`with_session`を使用します。フラッシュデータを含め、リクエストがセッションに残した内容を確認するには、`assert_session_has`と`assert_session_missing`を使用します:

```rust
app.post("/checkout")
    .with_session(json!({ "coupon": "WELCOME10" }))
    .await
    .assert_redirect_to("/orders")
    .assert_session_has("status", "Order placed!")
    .assert_session_missing("coupon");
```

<!-- Session keys may use "dot" notation, such as `settings.theme`. These methods work only for routes that start a session, as the `web` group's routes do. -->
セッションキーには、`settings.theme`のように「ドット」記法を使用できます。これらのメソッドは、`web`グループのルートのように、セッションを開始するルートでのみ機能します。

<!-- To send a cookie of your own, use `cookie` with its plain value. To check a cookie that a response set, use `assert_cookie`, which compares the decrypted value, or `assert_cookie_expired` for a cookie the response removes: -->
独自のCookieを送信するには、`cookie`に平文の値を指定します。レスポンスが設定したCookieを確認するには、復号された値を比較する`assert_cookie`を使用します。レスポンスが削除するCookieには、`assert_cookie_expired`を使用します。

```rust
app.get("/").cookie("theme", "dark").await.assert_see("dark");

app.post("/theme").form([("theme", "dark")]).await.assert_cookie("theme", "dark");

app.post("/tour/dismiss").await.assert_cookie_expired("tour");
```

<a name="acting-as-a-user"></a>
<!-- ### Acting as a user -->
### Acting as a user

<!-- To send a request as a logged-in user, use `acting_as`, as [Authentication](authentication.md#testing) describes: -->
ログイン済みのユーザーとしてリクエストを送信するには、[Authentication](authentication.md#testing)で説明されているように、`acting_as`を使用します。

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
フォームのリダイレクト先のページをテストするには、`follow_redirects`を呼び出します。

```rust
app.post("/posts")
    .form([("title", "Hello")])
    .follow_redirects()
    .await
    .assert_ok()
    .assert_see("Post created!");
```

<!-- The test client follows each redirect with a `GET` and carries the cookies along, so the session and its flashed data reach the final page. It stops at a redirect to another site, such as a payment provider, and returns that redirect for you to check with `assert_redirect_to`. -->
テストクライアントは、Cookieを引き継ぎながら`GET`で各リダイレクトをたどるため、セッションとそのフラッシュデータが最終ページに届きます。決済プロバイダーなどの別のサイトへのリダイレクトで停止し、そのリダイレクトを返すので、`assert_redirect_to`で確認できます。

<a name="available-assertions"></a>
<!-- ## Available assertions -->
## Available assertions

<!-- `TestResponse` has the assertions below. Each one returns the response, so you may chain them. -->
`TestResponse`には、以下のアサーションがあります。それぞれがレスポンスを返すため、チェーンできます。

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
| アサーション | 検証内容 |
| --- | --- |
| `assert_status(code)` | 数値または `StatusCode` としてのステータスコード |
| `assert_ok()`, `assert_created()`, `assert_no_content()` | `200`、`201`、または`204`であること |
| `assert_unauthorized()`, `assert_forbidden()`, `assert_not_found()` | `401`、`403`、または`404` |
| `assert_unprocessable()`, `assert_server_error()` | `422` または `500` であること |
| `assert_redirect()` | リダイレクトであること |
| `assert_redirect_to(path)` | パスまたはURLへのリダイレクト |
| `assert_redirect_to_route(handler, params)` | ハンドラーのルートへのリダイレクト |
| `assert_header(name, value)`, `assert_header_missing(name)` | ヘッダーの値、またはヘッダーが存在しないこと |
| `assert_cookie(name, value)`, `assert_cookie_expired(name)` | Cookie の復号された値、またはレスポンスがその Cookie を削除すること |
| `assert_see(text)`, `assert_dont_see(text)` | HTMLエスケープされているかどうかにかかわらず、本文にテキストが含まれていること、または含まれていないこと |
| `assert_see_in_order(&[..])` | ボディに各テキストが順番どおりに含まれていること |
| `assert_see_html(markup)` | 本文に、記述されたとおりのマークアップが含まれていること |
| `assert_json(json)`, `assert_exact_json(json)`, `assert_json_path(path, value)` | [Testing JSON APIs](#testing-json-apis) の説明に従った JSON ボディ |
| `assert_inertia()` | レスポンスが [Inertia page](#testing-inertia-pages) であること |
| `assert_view_is(name)`, `assert_view_has(key, value)` | レスポンスがレンダリングした [view](#testing-views) とそのデータ |
| `assert_valid(&[..])`, `assert_invalid(&[..])` | JSON またはセッションにバリデーションエラーがないこと、または指定されたフィールドのエラーがあること |
| `assert_invalid_messages(&[(field, text)])` | 各フィールドに、そのテキストを含むバリデーションエラーがあること |
| `assert_invalid_in(form, &[..])` | [named form](validation.md#pages-with-several-forms) 内のフィールドのエラー |
| `assert_session_has(key, value)`, `assert_session_missing(key)` | リクエストがセッションに残した内容 |
| `assert_error::<E>()` | レスポンスがその型の [error](#testing-errors) に対してレンダリングされたこと |

<!-- `TestResponse`'s Rustdoc lists every assertion. For anything they don't cover, the response also has `status`, `header`, `cookie`, `text`, and `json`. -->
`TestResponse` の Rustdoc には、すべてのアサーションが記載されています。それらで対応できない場合のために、レスポンスには `status`、`header`、`cookie`、`text`、`json` も用意されています。

<!-- Assertions borrow the response. To keep using it afterward, such as to send its cookies with the next request or to print its body while you debug a test, bind it first: -->
アサーションはレスポンスを借用します。次のリクエストでその Cookie を送信したり、テストのデバッグ中に本文を出力したりするなど、その後もレスポンスを使い続けるには、まず変数に束縛します:

```rust
let response = app.get("/posts").await;

response.assert_ok().assert_see("Posts");

println!("{}", response.text());
```

<!-- Cargo shows what a test printed only when the test fails, unless you run `cargo test -- --nocapture`. -->
`cargo test -- --nocapture` を実行しない限り、Cargo はテストが失敗した場合にのみ、そのテストの出力を表示します。

<a name="testing-json-apis"></a>
<!-- ## Testing JSON APIs -->
## Testing JSON APIs

<!-- `assert_json` asserts that the response's JSON contains the given JSON. The response may have keys you don't mention, and a list may have more items after the ones you give: -->
`assert_json` は、レスポンスの JSON に指定した JSON が含まれていることを検証します。レスポンスには指定していないキーが含まれていてもよく、リストには指定した項目の後にさらに項目が続いていてもかまいません:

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
失敗すると、`data.1.name` など、JSON が最初に異なる箇所が示されます。

<!-- To assert one value, use `assert_json_path` with a "dot" notation path. To count the items in a list, use `assert_json_count`, or `assert_json_count_at` for a list at a path: -->
1 つの値を検証するには、「ドット」記法のパスを指定して `assert_json_path` を使用します。リスト内の項目数を数えるには `assert_json_count` を、パスで指定したリストの場合は `assert_json_count_at` を使用します:

```rust
app.get("/api/users")
    .await
    .assert_json_path("data.0.name", "Taylor")
    .assert_json_count_at("data", 2);
```

<!-- To assert the whole body, with no extra keys or items, use `assert_exact_json`. `assert_similar_json` is the same, but accepts lists in any order. -->
余分なキーや項目がないことも含めて本文全体を検証するには、`assert_exact_json` を使用します。`assert_similar_json` も同様ですが、リストの順序は問いません。

<a name="testing-inertia-pages"></a>
<!-- ## Testing Inertia pages -->
## Testing Inertia pages

<!-- To test an [Inertia](inertia.md) page, call `assert_inertia`, then assert on the page's component and props: -->
[Inertia](inertia.md) ページをテストするには、`assert_inertia` を呼び出してから、ページのコンポーネントと props を検証します:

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
[Testing pages](inertia.md#testing-pages) には、すべてのページアサーションと、部分リロードをテストする方法が記載されています。

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- A response that rendered a [view](views.md) remembers the view's name and the data it received: -->
[view](views.md) をレンダリングしたレスポンスは、ビューの名前と、そのビューが受け取ったデータを保持しています。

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
`assert_head` は、HTML ページか Inertia ページかにかかわらず、レスポンスの [head metadata](head.md) を読み取ります。

```rust
app.get("/posts/1")
    .await
    .assert_head()
    .title("Hello World · Laravel")
    .meta("og:title", "Hello World · Laravel")
    .missing("robots");
```

<!-- [Testing the head](head.md#testing-the-head) lists every assertion. -->
[Testing the head](head.md#testing-the-head) には、すべてのアサーションが記載されています。

<a name="testing-errors"></a>
<!-- ## Testing errors -->
## Testing errors

<!-- A response rendered for an [error](errors.md) keeps the error, so you may check the error instead of reading its page. Say your checkout handler fails with a `PaymentFailed` error of your own. `assert_error` checks the error's type, and `assert_error_where` checks its fields too: -->
[error](errors.md) に対してレンダリングされたレスポンスはエラーを保持するため、そのページを読む代わりにエラーを確認できます。チェックアウトハンドラーが独自の `PaymentFailed` エラーで失敗するとします。`assert_error` はエラーの型を確認し、`assert_error_where` はそのフィールドも確認します。

```rust
app.post("/checkout").await.assert_status(402).assert_error::<PaymentFailed>();

app.post("/checkout")
    .await
    .assert_error_where(|error: &PaymentFailed| error.reason == "insufficient funds");
```

<!-- `assert_reported::<E>()` asserts that an error of the type was [reported](errors.md#failures-and-expected-outcomes), whether it failed the request or you passed it to [`laravel::report`](errors.md#reporting-and-carrying-on). `assert_nothing_reported()` asserts that nothing was. -->
`assert_reported::<E>()` は、その型のエラーによってリクエストが失敗した場合でも、そのエラーを [`laravel::report`](errors.md#reporting-and-carrying-on) に渡した場合でも、そのエラーが [reported](errors.md#failures-and-expected-outcomes) されたことをアサートします。`assert_nothing_reported()` は、何もそうされなかったことをアサートします。

<a name="testing-the-database"></a>
<!-- ## Testing the database -->
## Testing the database

<!-- A test that signs a user up or places an order needs a database with your tables in it, and with no rows left over from the tests before it. Laravel gives each test a database of its own and rolls back what the test wrote. -->
ユーザー登録や注文を行うテストには、必要なテーブルが存在し、先行するテストの行が残っていないデータベースが必要です。Laravel は各テストに専用のデータベースを提供し、テストが書き込んだ内容をロールバックします。

<a name="refreshing-the-database"></a>
<!-- ### Refreshing the database -->
### Refreshing the database

<!-- To give each test a database that your [migrations](migrations.md) built, call `refresh_database` in `src/testing.rs`, as the skeleton does. Point `DATABASE_URL` at a database for your tests: -->
[migrations](migrations.md) が構築したデータベースを各テストに提供するには、スケルトンと同様に、`src/testing.rs` で `refresh_database` を呼び出します。`DATABASE_URL` がテスト用のデータベースを指すように設定してください。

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
各テストは、`laravel_test_1` のような番号付きのデータベースコピーを借りて使用します。このコピーは実行中の他のテストでは使用されないため、テストを並列に実行できます。Laravel は PostgreSQL と MySQL 上にコピーを作成するため、データベースユーザーにはデータベースを作成する権限が必要です。

<!-- The copies stay between test runs, so your tests don't wait for the migrations every time. When you change your application's code, including a migration, Laravel rebuilds the copies from your migrations. Changing only your tests doesn't. To rebuild the copies anyway, such as after editing a file that a migration reads, touch a source file before you run your tests: -->
コピーはテストの実行後も保持されるため、テストのたびにマイグレーションを待つ必要はありません。マイグレーションを含め、アプリケーションのコードを変更すると、Laravel はマイグレーションからコピーを再構築します。テストだけを変更した場合は再構築しません。マイグレーションが読み込むファイルを編集した後など、それでもコピーを再構築したい場合は、テストを実行する前に touch でソースファイルのタイムスタンプを更新してください。

```shell
touch src/app.rs && cargo test
```

<!-- Each test runs in a transaction that's never committed, so its changes disappear when the test ends. Keep these differences in mind: -->
各テストはコミットされることのないトランザクション内で実行されるため、テストが終了すると変更は消えます。次の違いに注意してください。

<!--
- Auto-increment IDs keep counting from one test to the next, because a rollback doesn't reset them. Assert the IDs that your application returns, not fixed ones such as `1`.
- Create tables in migrations, not in tests. On MySQL, a statement such as `CREATE TABLE` commits the transaction.
- Rows that a test writes aren't visible to other processes, such as a queue worker you started yourself.
-->
- 自動インクリメントの ID は、ロールバックしてもリセットされないため、テストが変わっても連番が続きます。`1` のような固定値ではなく、アプリケーションが返す ID をアサートしてください。
- テーブルはテスト内ではなく、マイグレーション内で作成してください。MySQL では、`CREATE TABLE` のようなステートメントはトランザクションをコミットします。
- テストが書き込んだ行は、自分で起動したキューワーカーなど、他のプロセスからは見えません。

<!-- To give a test the rows it needs, create them with [`create!`](models.md#creating-models), as the test in [Acting as a user](#acting-as-a-user) does. -->
テストに必要な行を用意するには、[Acting as a user](#acting-as-a-user) のテストと同様に、[`create!`](models.md#creating-models) で作成してください。

<a name="seeding-the-database"></a>
<!-- ### Seeding the database -->
### Seeding the database

<!-- To give a test the rows that one of your [seeders](seeding.md) writes, call `seed` with the seeder. It runs in the test's transaction, so its rows disappear when the test ends: -->
[seeders](seeding.md) のいずれかが書き込む行をテストに用意するには、そのシーダーを指定して `seed` を呼び出してください。シーダーはテストのトランザクション内で実行されるため、テストが終了するとその行は消えます。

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
ロールなど、ほとんどのテストで同じ行が必要な場合は、代わりに各テストデータベースに一度だけシードしてください。`src/testing.rs` 内で `seed_once` を呼び出してください。

```rust
pub fn configure() -> ApplicationBuilder {
    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .refresh_database()
        .seed_once(crate::seeders::roles)
}
```

<!-- The seeder runs once for each copy of the test database, right after the migrations. Each test rolls back only its own changes, so every test starts with the seeded rows, including tests that count or list rows. Like the migrations, the seeder runs again when you change your application's code. -->
シーダーは、テストデータベースの各コピーに対して、マイグレーションの直後に一度だけ実行されます。各テストは自身の変更だけをロールバックするため、行を数えたり一覧表示したりするテストも含め、すべてのテストがシードされた行のある状態で開始されます。マイグレーションと同様に、アプリケーションのコードを変更するとシーダーが再実行されます。

<!-- A test may still call `seed` for the rows it adds on top. Seeders that already ran for the copy don't run again, so a test that seeds `users`, which calls `roles`, doesn't create the roles twice. -->
テストでは、追加する行のために `seed` を呼び出すこともできます。そのコピーに対してすでに実行されたシーダーは再実行されないため、`roles` を呼び出す `users` でシードするテストでも、ロールが二重に作成されることはありません。

<!-- To run a seeder before every test of a test application, without keeping its rows between tests, call `seed` on the builder: -->
テスト間でシーダーの行を保持せずに、テストアプリケーションの各テストの前にシーダーを実行するには、ビルダーで `seed` を呼び出します。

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
`seed` と `seed_once` には `refresh_database` が必要なため、テストが開発用データベースにシードデータを書き込むことはできません。

<a name="database-assertions"></a>
<!-- ### Database assertions -->
### Database assertions

<!-- To check what your application wrote, use `assert_database_has` and the other database assertions. Each one reads the table when you await it: -->
アプリケーションが書き込んだ内容を確認するには、`assert_database_has` およびその他のデータベースアサーションを使用します。各アサーションは、await したときにテーブルを読み取ります。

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
`null` は SQL NULL に一致し、数値と真偽値はデータベースでの格納方法にかかわらず一致します。日付と時刻は、データベース固有のテキスト形式で記述してください。PostgreSQL は `timestamptz` を `2026-10-23 12:00:00+00` として、MySQL は `DATETIME` を `2026-10-23 12:00:00` として出力します。`assert_database_has` が失敗すると、最も近い行がその形式で表示されます。

<!-- To read a connection other than the default, name it with `connection`, as in `app.assert_database_count("audits", 1).connection("reporting").await`. -->
デフォルト以外の接続から読み取るには、`app.assert_database_count("audits", 1).connection("reporting").await` のように `connection` で接続名を指定します。

<a name="testing-events"></a>
<a name="testing-processes"></a>
<a name="faking-http-requests"></a>
<!-- ## Faking events, processes, and HTTP requests -->
## Faking events, processes, and HTTP requests

<!-- Your tests shouldn't call another site's API or run real programs, and sometimes you only want to know that your application dispatched an event, without running its listeners. A fake takes the real thing's place and records what your application asked of it, so you can assert on it afterward. -->
テストでは、別のサイトの API を呼び出したり、実際のプログラムを実行したりするべきではありません。また、リスナーを実行せずに、アプリケーションがイベントをディスパッチしたことだけを確認したい場合もあります。フェイクは実物の代わりとなり、アプリケーションからの要求を記録するので、後からその内容をアサートできます。

<!-- Each `fake` function returns a handle, and the fake lasts until the handle drops. Keep the handle in a variable until your assertions are done, because `let _ = event::fake();` drops it at once and fakes nothing. -->
各 `fake` 関数はハンドルを返し、そのハンドルがドロップされるまでフェイクが有効です。アサーションが完了するまで、ハンドルを変数に保持してください。`let _ = event::fake();` ではハンドルが即座にドロップされ、何もフェイクされないためです。

<!-- To record [events](events.md#testing-events) without running their listeners, call `laravel::event::fake()`. To run one listener on its own, see [Testing a listener](events.md#testing-a-listener). Say placing an order dispatches an `OrderPlaced` event of your own: -->
リスナーを実行せずに [events](events.md#testing-events) を記録するには、`laravel::event::fake()` を呼び出します。リスナーを単独で実行するには、[Testing a listener](events.md#testing-a-listener) を参照してください。たとえば、注文すると独自の `OrderPlaced` イベントがディスパッチされるとします。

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
ネットワークを使わずにアプリケーションの [outgoing HTTP requests](http-client.md#testing) に応答するには、URL パターンとレスポンスを指定して `laravel::http::client::fake()` を呼び出します。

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
アプリケーションが実行する [processes](processes.md#testing) を、実際には実行せずに記録するには、`laravel::process::fake()` を呼び出します。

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
[Mail](mail.md#testing)、[notifications](notifications.md#testing)、[queues](queues.md#testing)、[file storage](filesystem.md#testing) にはそれぞれ専用のフェイクがあり、各ガイドで説明されています。

<a name="swapping-services"></a>
<!-- ## Swapping services -->
## Swapping services

<!-- To test code that calls an outside system of your own, such as a payment provider, swap the real [service](container.md) for a fake. Say your `Stripe` service has a `fake` constructor that records charges instead of making them. `swap` puts the fake in place of the application's service, and returns a handle for your assertions: -->
決済プロバイダーなど、自分で利用している外部システムを呼び出すコードをテストするには、実際の[service](container.md)をフェイクに差し替えます。`Stripe`サービスに、請求を実行する代わりに記録する`fake`コンストラクターがあるとします。`swap`はアプリケーションのサービスをフェイクに置き換え、アサーション用のハンドルを返します:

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
サービスを使用するリクエストを送信する前に差し替えてください。ハンドラーが`Inject<dyn Billing>`などの[trait contract](container.md#trait-contracts)を受け取る場合は、そのトレイトを実装するフェイクの`Arc`を手元に保持し、`swap_as`で差し替えます:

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
招待の有効期限切れなど、後で起こることをテストするには、待つ代わりにアプリケーションの時刻を進めます。招待リンクが1日間有効だとします:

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
`travel`は、`25.hours()`や`1.month()`など、任意の単位の期間を受け取ります。時刻を移動すると、`travel_back`を呼び出すまでアプリケーションの時刻は停止したままになります。次のメソッドも呼び出せます:

<!--
- `travel_to(time)` travels to a time, such as a `Zoned` or a `Timestamp`.
- `freeze_time()` stops time where it is.
- `travel_back()` returns to the present.
-->
- `travel_to(time)`は、`Zoned`や`Timestamp`などで指定した時刻に移動します。
- `freeze_time()`は、その時点で時刻を停止します。
- `travel_back()`は、現在に戻ります。

<!-- Each test's application has its own clock, so tests running at the same time don't move each other's clocks. In your own code, read the time with [`laravel::now()`](time.md#the-current-time), not `Zoned::now()` or `SystemTime::now()`, so tests can move it. -->
各テストのアプリケーションには独自の時計があるため、同時に実行されるテストが互いの時計を動かすことはありません。自分のコードでは、テストで時刻を動かせるように、`Zoned::now()`や`SystemTime::now()`ではなく[`laravel::now()`](time.md#the-current-time)で時刻を取得してください。

<a name="testing-without-requests"></a>
<!-- ## Testing without requests -->
## Testing without requests

<!-- Some of your code is easier to test by calling it than through a request. A test with an `Application` argument runs inside the application, as in [Writing tests](#unit-and-application-tests), so you may call your own code directly. To resolve a [service](container.md), call `resolve` on the application, which returns the same instance your handlers get. Say your application has a `Cart` service, whose `count` method returns the number of items in the cart: -->
コードによっては、リクエストを通すよりも直接呼び出すほうが簡単にテストできます。`Application`引数を持つテストは、[Writing tests](#unit-and-application-tests)と同様にアプリケーション内で実行されるため、自分のコードを直接呼び出せます。[service](container.md)を解決するには、アプリケーションの`resolve`を呼び出します。これはハンドラーが取得するものと同じインスタンスを返します。アプリケーションに`Cart`サービスがあり、その`count`メソッドがカート内の商品数を返すとします:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_cart_starts_empty(app: Application) {
    let cart = app.resolve::<Cart>().await;

    assert_eq!(cart.count(), 0);
}
```

<!-- [The context](context.md#working-outside-a-request) describes the helpers that work outside a request. -->
[The context](context.md#working-outside-a-request)では、リクエストの外で動作するヘルパーについて説明しています。

<a name="testing-console-commands"></a>
<!-- ## Testing console commands -->
## Testing console commands

<!-- `command` runs a [console command](console.md) and captures its output, so you may assert on the output and the exit status: -->
`command` は [console command](console.md) を実行してその出力をキャプチャするため、出力と終了ステータスに対してアサーションを行えます。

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
`console.success` などのメッセージは stderr に出力されるため、`assert_error_output_contains` で確認してください。stdout に出力される `line` とテーブルの出力は、`assert_output_contains` で確認してください。

<!-- To answer a command's prompts, call `expects_question`, `expects_confirmation`, or the other `expects_` methods before you await the command. [Testing commands](console.md#testing-commands) shows each one. -->
コマンドのプロンプトに応答するには、コマンドを await する前に、`expects_question`、`expects_confirmation`、またはその他の `expects_` メソッドを呼び出してください。[Testing commands](console.md#testing-commands) でそれぞれを紹介しています。
