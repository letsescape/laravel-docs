# Testing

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
## Introduction

Every change you make to an application can break a page you didn't touch, and tests catch that before your users do. Laravel is built with testing in mind. A test sends requests through your whole application without starting a server, then checks the responses, so a test that proves a page works can be a single line:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_application_returns_a_successful_response(app: Application) {
    app.get("/").await.assert_ok();
}
```

`get` makes a `GET` request, and `assert_ok` asserts a `200` status code. The request goes through middleware, routing, and error handling, as a request from a browser does. Most of your tests should look like this one, because a test that makes a request checks your routes, middleware, and handlers together.

`laravel::testing::prelude` imports everything in the [prelude](prelude.md), plus the traits that add the test client's methods to `Application` and the `json!` macro for JSON bodies and assertions. The examples on this page assume it.

<a name="unit-and-application-tests"></a>
## Writing tests

Put your tests in the `tests/` directory, as the skeleton does, and mark each one with `#[laravel::test]`. A test's arguments say what it needs, so a test without arguments runs without an application, as a unit test:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
fn titles_become_slugs() {
    assert_eq!("Laravel Is Here!".slug(), "laravel-is-here");
}
```

An `Application` argument gives the test a fresh application of its own, which [Configuring your tests](#configuring-your-tests) describes. The whole test runs inside the application, so you may call functions such as `crypt::encrypt_string` or `laravel::config()` directly. Name the argument `_app` when you only need those functions:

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

A test may be `async`, and may return a `Result` so that it can use `?`. Each test gets its own services, clock, and memoized values, so one test can't change what another sees.

<a name="running-tests"></a>
### Running tests

Run your tests with Cargo. To run only some of them, pass part of their names:

```shell
cargo test

cargo test invitations
```

Cargo runs your tests in parallel, and `cargo nextest run` works too. Each test has its own application and, when you [refresh the database](#refreshing-the-database), its own database, so tests don't wait for each other.

<a name="configuring-your-tests"></a>
## Configuring your tests

Application tests call `app::testing::create`, which the skeleton defines in `src/testing.rs`. It builds your application with `for_testing`, which ignores your `.env` file and your shell's environment, and sets these variables instead:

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

In the `testing` environment, every job goes to the default queue connection, even one that names its own connection, so queued work runs during the test.

Every other variable keeps its default. To set another variable for every test, such as one your own configuration reads, or to replace one above, pass it to `with_env`, or pass several to `with_envs`, in `src/testing.rs`:

```rust
use laravel::foundation::ApplicationBuilder;

pub fn configure() -> ApplicationBuilder {
    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_envs([("BILLING_CURRENCY", "eur"), ("SESSION_LIFETIME", "5")])
}
```

To configure the application for only some tests, write a function that starts from `app::testing::configure()` and returns an `Application`, then name it in the test's attribute:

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

A test in one of your library's modules, rather than in `tests/`, names the factory by its path inside your crate: `#[laravel::test(app = crate::testing::create)]`.

To test that your application refuses to start, such as with an invalid environment variable, call `try_create` instead of `create`. It returns the reason as an error:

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
## Making requests

To make a request, call `get`, `post`, `put`, `patch`, or `delete` with a path, then await it. Awaiting sends the request and returns a `TestResponse` for your [assertions](#available-assertions):

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn posts_are_listed(app: Application) {
    app.get("/posts").await.assert_ok().assert_see("Posts");
}
```

Requests go to the host in your `APP_URL`, from the IP address `127.0.0.1`. The test client marks each request as coming from your own pages, as a browser does, so [CSRF protection](csrf.md) lets it through.

<a name="customizing-request-headers"></a>
### Customizing request headers

To set a request's headers, call `header`:

```rust
app.get("/users")
    .header("accept", "application/json")
    .header("accept-language", "fr")
    .await
    .assert_ok();
```

To call an API with a bearer token, use `token`, which sets the `Authorization` header:

```rust
app.get("/api/me").token("my-api-token").await.assert_ok();
```

To send a request from another IP address, such as when you test [trusted proxies](middleware.md#trusting-proxies) or [rate limits](rate-limiting.md#testing), use `with_ip`:

```rust
app.post("/login").with_ip([203, 0, 113, 7]).await.assert_redirect();
```

<a name="sending-input"></a>
### Sending input

To send a form, as a browser does, use `form`. To send JSON, use `json`, which also asks for a JSON response:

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

To upload a file, `attach` an [`Attachment`](http-client.md#attaching-files). The request becomes a multipart form, with any `form` fields alongside. `Attachment::from_path` reads a file relative to your application's base path:

```rust
use laravel::http::client::Attachment;

app.post("/avatar")
    .attach("avatar", Attachment::from_path("tests/fixtures/taylor.png"))
    .form([("name", "Taylor")])
    .await
    .assert_ok();
```

For a file built in the test, use `Attachment::from_data(bytes, "taylor.png")`.

To send a body exactly as given, such as a webhook's payload, use `body`, and set its content type with `header`:

```rust
app.post("/webhooks/stripe")
    .header("content-type", "application/json")
    .body(r#"{"type": "invoice.paid"}"#)
    .await
    .assert_ok();
```

<a name="cookies-and-sessions"></a>
### Cookies and sessions

Each request starts with no cookies, as a new browser does. To carry the cookies from one response to the next request, and with them the user's session, use `with_cookies_from`:

```rust
let first = app.post("/settings/theme").form([("theme", "dark")]).await;

app.get("/settings")
    .with_cookies_from(&first)
    .await
    .assert_see("Dark theme");
```

To start a request with session data, use `with_session`. To check what the request left in the session, including flashed data, use `assert_session_has` and `assert_session_missing`:

```rust
app.post("/checkout")
    .with_session(json!({ "coupon": "WELCOME10" }))
    .await
    .assert_redirect_to("/orders")
    .assert_session_has("status", "Order placed!")
    .assert_session_missing("coupon");
```

Session keys may use "dot" notation, such as `settings.theme`. These methods work only for routes that start a session, as the `web` group's routes do.

To send a cookie of your own, use `cookie` with its plain value. To check a cookie that a response set, use `assert_cookie`, which compares the decrypted value, or `assert_cookie_expired` for a cookie the response removes:

```rust
app.get("/").cookie("theme", "dark").await.assert_see("dark");

app.post("/theme").form([("theme", "dark")]).await.assert_cookie("theme", "dark");

app.post("/tour/dismiss").await.assert_cookie_expired("tour");
```

<a name="acting-as-a-user"></a>
### Acting as a user

To send a request as a logged-in user, use `acting_as`, as [Authentication](authentication.md#testing) describes:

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
### Following redirects

To test the page that a form redirects to, call `follow_redirects`:

```rust
app.post("/posts")
    .form([("title", "Hello")])
    .follow_redirects()
    .await
    .assert_ok()
    .assert_see("Post created!");
```

The test client follows each redirect with a `GET` and carries the cookies along, so the session and its flashed data reach the final page. It stops at a redirect to another site, such as a payment provider, and returns that redirect for you to check with `assert_redirect_to`.

<a name="available-assertions"></a>
## Available assertions

`TestResponse` has the assertions below. Each one returns the response, so you may chain them.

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

`TestResponse`'s Rustdoc lists every assertion. For anything they don't cover, the response also has `status`, `header`, `cookie`, `text`, and `json`.

Assertions borrow the response. To keep using it afterward, such as to send its cookies with the next request or to print its body while you debug a test, bind it first:

```rust
let response = app.get("/posts").await;

response.assert_ok().assert_see("Posts");

println!("{}", response.text());
```

Cargo shows what a test printed only when the test fails, unless you run `cargo test -- --nocapture`.

<a name="testing-json-apis"></a>
## Testing JSON APIs

`assert_json` asserts that the response's JSON contains the given JSON. The response may have keys you don't mention, and a list may have more items after the ones you give:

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

A failure names where the JSON first differs, such as `data.1.name`.

To assert one value, use `assert_json_path` with a "dot" notation path. To count the items in a list, use `assert_json_count`, or `assert_json_count_at` for a list at a path:

```rust
app.get("/api/users")
    .await
    .assert_json_path("data.0.name", "Taylor")
    .assert_json_count_at("data", 2);
```

To assert the whole body, with no extra keys or items, use `assert_exact_json`. `assert_similar_json` is the same, but accepts lists in any order.

<a name="testing-inertia-pages"></a>
## Testing Inertia pages

To test an [Inertia](inertia.md) page, call `assert_inertia`, then assert on the page's component and props:

```rust
app.get("/users/1")
    .await
    .assert_inertia()
    .component("Users/Show")
    .has("user")
    .equals("user.name", "Taylor")
    .missing("user.password");
```

[Testing pages](inertia.md#testing-pages) lists every page assertion, and shows how to test partial reloads.

<a name="testing-views"></a>
## Testing views

A response that rendered a [view](views.md) remembers the view's name and the data it received:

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
## Testing head metadata

`assert_head` reads a response's [head metadata](head.md), whether it's an HTML page or an Inertia page:

```rust
app.get("/posts/1")
    .await
    .assert_head()
    .title("Hello World · Laravel")
    .meta("og:title", "Hello World · Laravel")
    .missing("robots");
```

[Testing the head](head.md#testing-the-head) lists every assertion.

<a name="testing-errors"></a>
## Testing errors

A response rendered for an [error](errors.md) keeps the error, so you may check the error instead of reading its page. Say your checkout handler fails with a `PaymentFailed` error of your own. `assert_error` checks the error's type, and `assert_error_where` checks its fields too:

```rust
app.post("/checkout").await.assert_status(402).assert_error::<PaymentFailed>();

app.post("/checkout")
    .await
    .assert_error_where(|error: &PaymentFailed| error.reason == "insufficient funds");
```

`assert_reported::<E>()` asserts that an error of the type was [reported](errors.md#failures-and-expected-outcomes), whether it failed the request or you passed it to [`laravel::report`](errors.md#reporting-and-carrying-on). `assert_nothing_reported()` asserts that nothing was.

<a name="testing-the-database"></a>
## Testing the database

A test that signs a user up or places an order needs a database with your tables in it, and with no rows left over from the tests before it. Laravel gives each test a database of its own and rolls back what the test wrote.

<a name="refreshing-the-database"></a>
### Refreshing the database

To give each test a database that your [migrations](migrations.md) built, call `refresh_database` in `src/testing.rs`, as the skeleton does. Point `DATABASE_URL` at a database for your tests:

```rust
use laravel::foundation::ApplicationBuilder;

pub fn configure() -> ApplicationBuilder {
    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_env("DATABASE_URL", "postgres://postgres@127.0.0.1/laravel_test")
        .refresh_database()
}
```

Each test borrows a numbered copy of that database, such as `laravel_test_1`, that no other running test uses, so tests run in parallel. Laravel creates the copies on PostgreSQL and MySQL, so the database user needs permission to create databases.

The copies stay between test runs, so your tests don't wait for the migrations every time. When you change your application's code, including a migration, Laravel rebuilds the copies from your migrations. Changing only your tests doesn't. To rebuild the copies anyway, such as after editing a file that a migration reads, touch a source file before you run your tests:

```shell
touch src/app.rs && cargo test
```

Each test runs in a transaction that's never committed, so its changes disappear when the test ends. Keep these differences in mind:

- Auto-increment IDs keep counting from one test to the next, because a rollback doesn't reset them. Assert the IDs that your application returns, not fixed ones such as `1`.
- Create tables in migrations, not in tests. On MySQL, a statement such as `CREATE TABLE` commits the transaction.
- Rows that a test writes aren't visible to other processes, such as a queue worker you started yourself.

To give a test the rows it needs, create them with [`create!`](models.md#creating-models), as the test in [Acting as a user](#acting-as-a-user) does.

<a name="seeding-the-database"></a>
### Seeding the database

To give a test the rows that one of your [seeders](seeding.md) writes, call `seed` with the seeder. It runs in the test's transaction, so its rows disappear when the test ends:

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

When most of your tests need the same rows, such as your roles, seed each test database once instead. Call `seed_once` in `src/testing.rs`:

```rust
pub fn configure() -> ApplicationBuilder {
    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .refresh_database()
        .seed_once(crate::seeders::roles)
}
```

The seeder runs once for each copy of the test database, right after the migrations. Each test rolls back only its own changes, so every test starts with the seeded rows, including tests that count or list rows. Like the migrations, the seeder runs again when you change your application's code.

A test may still call `seed` for the rows it adds on top. Seeders that already ran for the copy don't run again, so a test that seeds `users`, which calls `roles`, doesn't create the roles twice.

To run a seeder before every test of a test application, without keeping its rows between tests, call `seed` on the builder:

```rust
fn app_with_posts() -> Application {
    app::testing::configure().seed(app::seeders::posts).create()
}

#[laravel::test(app = app_with_posts)]
async fn the_archive_paginates(app: Application) {
    app.get("/archive?page=2").await.assert_ok();
}
```

`seed` and `seed_once` need `refresh_database`, so a test can't write seed data to your development database.

<a name="database-assertions"></a>
### Database assertions

To check what your application wrote, use `assert_database_has` and the other database assertions. Each one reads the table when you await it:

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

| Assertion | Asserts |
| --- | --- |
| `assert_database_has(table, columns)` | That a row has all the given column values |
| `assert_database_missing(table, columns)` | That no row has all the given column values |
| `assert_database_count(table, count)` | That the table has exactly `count` rows |
| `assert_database_empty(table)` | That the table has no rows |
| `assert_model_exists(&model)` | That the model's table has a row with the model's key |
| `assert_model_missing(&model)` | That the model's table has no row with the model's key |

`null` matches SQL NULL, and numbers and booleans match however the database stores them. Write dates and times in the database's own text format: PostgreSQL writes a `timestamptz` as `2026-10-23 12:00:00+00`, and MySQL writes a `DATETIME` as `2026-10-23 12:00:00`. When `assert_database_has` fails, it shows the rows that came closest, in that format.

To read a connection other than the default, name it with `connection`, as in `app.assert_database_count("audits", 1).connection("reporting").await`.

<a name="testing-events"></a>
<a name="testing-processes"></a>
<a name="faking-http-requests"></a>
## Faking events, processes, and HTTP requests

Your tests shouldn't call another site's API or run real programs, and sometimes you only want to know that your application dispatched an event, without running its listeners. A fake takes the real thing's place and records what your application asked of it, so you can assert on it afterward.

Each `fake` function returns a handle, and the fake lasts until the handle drops. Keep the handle in a variable until your assertions are done, because `let _ = event::fake();` drops it at once and fakes nothing.

To record [events](events.md#testing-events) without running their listeners, call `laravel::event::fake()`. To run one listener on its own, see [Testing a listener](events.md#testing-a-listener). Say placing an order dispatches an `OrderPlaced` event of your own:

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

To answer your application's [outgoing HTTP requests](http-client.md#testing) without the network, call `laravel::http::client::fake()` with a URL pattern and a response:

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

To record the [processes](processes.md#testing) your application runs without running them, call `laravel::process::fake()`:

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

[Mail](mail.md#testing), [notifications](notifications.md#testing), [queues](queues.md#testing), and [file storage](filesystem.md#testing) have fakes of their own, which their guides describe.

<a name="swapping-services"></a>
## Swapping services

To test code that calls an outside system of your own, such as a payment provider, swap the real [service](container.md) for a fake. Say your `Stripe` service has a `fake` constructor that records charges instead of making them. `swap` puts the fake in place of the application's service, and returns a handle for your assertions:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn checkout_charges_the_customer(app: Application) {
    let stripe = app.swap(Stripe::fake());

    app.post("/checkout").await.assert_redirect();

    stripe.assert_charged(2_000);
}
```

Swap before you make the requests that use the service. When your handlers take a [trait contract](container.md#trait-contracts), such as `Inject<dyn Billing>`, keep your own `Arc` of a fake that implements the trait, and swap it in with `swap_as`:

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
## Time travel

To test what happens later, such as an invitation expiring, move your application's time forward instead of waiting. Say your invitation links work for a day:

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

`travel` takes a span in any unit, such as `25.hours()` or `1.month()`. After it travels, the application's time stands still until you call `travel_back`. You may also call these methods:

- `travel_to(time)` travels to a time, such as a `Zoned` or a `Timestamp`.
- `freeze_time()` stops time where it is.
- `travel_back()` returns to the present.

Each test's application has its own clock, so tests running at the same time don't move each other's clocks. In your own code, read the time with [`laravel::now()`](time.md#the-current-time), not `Zoned::now()` or `SystemTime::now()`, so tests can move it.

<a name="testing-without-requests"></a>
## Testing without requests

Some of your code is easier to test by calling it than through a request. A test with an `Application` argument runs inside the application, as in [Writing tests](#unit-and-application-tests), so you may call your own code directly. To resolve a [service](container.md), call `resolve` on the application, which returns the same instance your handlers get. Say your application has a `Cart` service, whose `count` method returns the number of items in the cart:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_cart_starts_empty(app: Application) {
    let cart = app.resolve::<Cart>().await;

    assert_eq!(cart.count(), 0);
}
```

[The context](context.md#working-outside-a-request) describes the helpers that work outside a request.

<a name="testing-console-commands"></a>
## Testing console commands

`command` runs a [console command](console.md) and captures its output, so you may assert on the output and the exit status:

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

Messages such as `console.success` go to stderr, so check them with `assert_error_output_contains`. Check `line` and table output, which go to stdout, with `assert_output_contains`.

To answer a command's prompts, call `expects_question`, `expects_confirmation`, or the other `expects_` methods before you await the command. [Testing commands](console.md#testing-commands) shows each one.
