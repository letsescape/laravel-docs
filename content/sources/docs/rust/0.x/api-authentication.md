# API Authentication

- [Introduction](#introduction)
- [Getting started](#getting-started)
    - [The tokens table](#the-tokens-table)
- [Issuing tokens](#issuing-tokens)
    - [Token scopes](#token-scopes)
    - [Token expiration](#token-expiration)
- [Protecting routes](#protecting-routes)
    - [Checking scopes](#checking-scopes)
- [Revoking tokens](#revoking-tokens)
    - [Pruning expired tokens](#pruning-expired-tokens)
- [Authenticating mobile apps](#mobile-apps)
    - [Logging out](#logging-out)
- [Authenticating single-page apps](#single-page-apps)
    - [Logging in and CSRF protection](#spa-logging-in)
    - [Sharing a session across subdomains](#sharing-the-session)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Laravel provides built-in personal access tokens and cookie-based session authentication for authenticating routes in `src/routes/api.rs`, whether they are called by mobile applications, scripts, third-party integrations, or your own single-page app, all using your existing user provider and `Authenticate` middleware.

Inspired by GitHub's personal access tokens, Laravel lets each user generate multiple API tokens for their account from an account settings screen without the complexity of OAuth. You may grant each token specific scopes that restrict what it can do, and revoke individual tokens at any time. Tokens are stored hashed in a single database table and authenticate incoming requests through the `Authorization: Bearer` header.

> [!NOTE]
> You are not required to use Laravel's built-in personal access tokens. If you prefer your own API token format, key header, or signed credential scheme, you may register a custom [request guard](authentication.md#request-guards) to authenticate incoming API requests however your application requires.

<a name="getting-started"></a>
## Getting started

To enable personal access tokens, call `auth.tokens()` inside the `with_auth` closure in `src/app.rs` alongside your [session guard](authentication.md#registering-a-guard). Tokens automatically reuse your existing [database connection](database.md#configuration) and user provider:

```rust
use laravel::model;

Application::configure()
    .with_auth(|auth, _| {
        auth.session::<model::Users<User>>();
        auth.tokens().prefix("acme_");
    })
```

The `prefix` is optional. A distinctive prefix lets you configure a secret scanner to recognize tokens that someone accidentally commits to a repository. Changing the prefix only affects new tokens.

<a name="the-tokens-table"></a>
### The tokens table

Next, create a [migration](migrations.md) for the `personal_access_tokens` table:

```shell
laravel make:migration create_personal_access_tokens_table
```

Replace the contents of the generated file in `database/migrations` with the following line, then run `laravel migrate`:

```rust
laravel::auth::tokens_table!();
```

The migration assumes your users have integer IDs. If you use UUIDs or a different table name, you may write out the migration instead and adjust the `user_id` column and its foreign key to match your users:

```rust
use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("personal_access_tokens", |table| {
            table.id();

            table
                .foreign_id("user_id")
                .index()
                .constrained()
                .cascade_on_delete();

            table.string("name");
            table.string("token").length(64);
            table.text("scopes");
            table.timestamp("last_used_at").nullable();
            table.timestamp("expires_at").nullable().index();
            table.timestamp("created_at");
        })
        .await
}
```

<a name="issuing-tokens"></a>
## Issuing tokens

To let users create API tokens from their account settings page, register a `POST` route in `src/routes/web.rs` so creating a token requires a browser session. In your handler, pass the logged-in user and a name for the token to `PersonalAccessToken::create`:

```rust
use laravel::auth::PersonalAccessToken;
use laravel::inertia;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct CreateToken {
    #[validate(required, max_length(255))]
    name: String,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    form: Valid<CreateToken>,
) -> laravel::Result<Redirect> {
    let token = PersonalAccessToken::create(&user, &form.name).await?;

    inertia::flash("plain_text_token", token.plain_text())?;

    Ok(Redirect::back())
}
```

Awaiting `create` gives you a `NewAccessToken`, whose `plain_text()` method returns the token string and whose `token()` method returns the stored `PersonalAccessToken`. Flashing the plain-text token with [`inertia::flash`](inertia.md#flash-data) lets your settings page display it once in a modal or banner without storing it in browser history.

Laravel stores a SHA-256 hash of the credential. Only `NewAccessToken` gives you the plain text, so ask the user to copy it somewhere safe before leaving the page.

<a name="token-scopes"></a>
### Token scopes

By default, a personal access token is granted every scope. If you want to restrict what a token is allowed to do, chain `.scopes(...)` when creating it:

```rust
use laravel::auth::PersonalAccessToken;

let token = PersonalAccessToken::create(&user, &form.name)
    .scopes(["orders:read"])
    .await?;
```

You choose the names of your scopes and [check them](#checking-scopes) on the routes or inside the handlers and policies that require them.

In an account settings UI, you'll typically display the available scopes as checkboxes and let the user choose which permissions to grant the new token. Validate the submitted list against your application's allowed scopes before passing it to `scopes`:

```rust
use laravel::auth::PersonalAccessToken;
use laravel::inertia;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct CreateToken {
    #[validate(required, max_length(255))]
    name: String,
    #[validate(
        min_items(1),
        distinct,
        each(one_of(["orders:read", "orders:create", "orders:delete"])),
    )]
    scopes: Vec<String>,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    form: Valid<CreateToken>,
) -> laravel::Result<Redirect> {
    let token = PersonalAccessToken::create(&user, &form.name)
        .scopes(&form.scopes)
        .await?;

    inertia::flash("plain_text_token", token.plain_text())?;

    Ok(Redirect::back())
}
```

<a name="token-expiration"></a>
### Token expiration

Tokens work until you revoke them, even if the user changes or resets their password. For a temporary integration, you may give its token a lifetime when you create it. For example, the following token lets a user import orders for 30 days:

```rust
use laravel::auth::PersonalAccessToken;
use laravel::prelude::*;

let token = PersonalAccessToken::create(&user, "Trial import")
    .scopes(["orders:create"])
    .expires_in(30.days())
    .await?;
```

<a name="protecting-routes"></a>
## Protecting routes

To protect a route in `src/routes/api.rs`, use the same `Authenticate` middleware you use for your web routes:

```rust
use laravel::auth::Authenticate;
use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route.get("/user", me).middleware(Authenticate);
}

async fn me(Authenticated(user): Authenticated<User>) -> Json<User> {
    Json(user)
}
```

The client sends its token in the `Authorization` header with each request over HTTPS:

```shell
curl https://example.com/api/user -H "Authorization: Bearer $TOKEN"
```

Laravel looks up the token and asks the user provider for its owner. A valid token makes the user available through `Authenticated<User>`, `Auth<User>`, and `request.user()` without starting a session. A bearer token doesn't log the user in to your `web` routes.

When Laravel returns a `401` response, your client can check the `WWW-Authenticate` header to decide what to do next. A value of `Bearer` asks the client to send a token. If the client sent an invalid, expired, or revoked token, the header reads `Bearer error="invalid_token"`. Ask the user for a new token before retrying the request.

<a name="checking-scopes"></a>
### Checking scopes

When you assign [scopes](#token-scopes) to a token, you can enforce them directly on your routes using the `RequireScopes` middleware. For example, you might allow a read-only integration to list orders while preventing it from creating new ones. Use `RequireScopes::all` to require every scope in a list, or `RequireScopes::any` to require at least one of them:

```rust
use laravel::auth::{Authenticate, RequireScopes};

route.middleware(Authenticate).group(|route| {
    route
        .get("/orders", orders::index)
        .middleware(RequireScopes::all(["orders:read"]));

    route
        .post("/orders", orders::store)
        .middleware(RequireScopes::any(["orders:create", "orders:admin"]));
});
```

If the token lacks a required scope, Laravel returns a `403` response whose `WWW-Authenticate` header tells the client which scopes the route needs, such as `Bearer error="insufficient_scope", scope="orders:read"`.

You may also check an individual scope directly on the authenticated user with `user.token_can(...)` (or on `Auth<User>` with `auth.token_can(...)`), and inspect the current token with `auth.token()`:

```rust
if user.token_can("orders:create") {
    // ...
}
```

Scopes limit what a token can do on behalf of its owner, so you should still use a [policy](authorization.md) to verify the user's own permissions. For requests authenticated by a browser session, `user.token_can(...)` always returns `true`, allowing the same policy to protect both your web UI and your API routes:

```rust
use laravel::auth::policy;

use crate::models::{Order, User};

pub struct OrderPolicy;

#[policy]
impl OrderPolicy {
    pub fn update(user: &User, order: &Order) -> bool {
        user.id == order.user_id && user.token_can("orders:update")
    }
}
```

<a name="revoking-tokens"></a>
## Revoking tokens

You may list a user's tokens on their settings page with `PersonalAccessToken::of(&user)`:

```rust
use laravel::auth::PersonalAccessToken;

let tokens = PersonalAccessToken::of(&user).await?;
```

You can pass these records to an Inertia page or JSON response without exposing the credentials or their hashes. Each record includes the token's ID, name, scopes, and `created_at`, `last_used_at`, and `expires_at` timestamps. Laravel updates `last_used_at` at most once a minute so a user can see which devices are still active.

To revoke a single token, look it up through the logged-in user. For example, the handler for `DELETE /tokens/{id}` on your `web` routes might look like this:

```rust
use laravel::auth::PersonalAccessToken;
use laravel::prelude::*;

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    Params(id): Params<i64>,
) -> laravel::Result<Redirect> {
    let token = PersonalAccessToken::find(&user, id)
        .await?
        .or_abort(404)?;

    token.revoke().await?;

    Ok(Redirect::back())
}
```

If the ID was issued to another user, `find` returns `None` and the handler responds with a `404`. To revoke every token belonging to a user at once, call `PersonalAccessToken::revoke_all`:

```rust
PersonalAccessToken::revoke_all(&user).await?;
```

<a name="pruning-expired-tokens"></a>
### Pruning expired tokens

An expired token stops working immediately, but stays in the database until you delete it. The `auth:prune-tokens` command deletes tokens that expired more than 24 hours ago. You may change the retention period with `--hours`, or [schedule](scheduling.md) the command to run daily in `src/console/mod.rs`:

```rust
use laravel::schedule::{self, Schedule};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.command("auth:prune-tokens").daily();
}
```

<a name="mobile-apps"></a>
## Authenticating mobile apps

Instead of asking users to copy a token to their phone, you may let them sign in with their email address and password. Register a login route in `src/routes/api.rs`, outside the routes protected by `Authenticate`; Laravel [limits password attempts](authentication.md#throttling-login-attempts) for you:

```rust
route.post("/tokens", tokens::store);
```

The app should also send a name the user will recognize on their settings page, such as "Taylor's iPhone".

Because `validate` only checks the email address and password, include an optional `code` field when your application supports [two-factor authentication](two-factor-authentication.md). If the user has enabled two-factor authentication and the request didn't include a code, respond with `{"two_factor": true}` so the app can prompt for an authenticator or recovery code and re-submit the request with `code`, which you verify using `two_factor.verify(&user, code).await?`:

```rust
use laravel::auth::{Auth, PersonalAccessToken, TwoFactor};
use laravel::hash::Password;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::{Value, json};

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
    #[validate(required, max_length(255))]
    device_name: String,
    code: Option<Password>,
}

pub async fn store(
    auth: Auth<User>,
    two_factor: TwoFactor<User>,
    form: Valid<Login>,
) -> laravel::Result<Json<Value>> {
    let Some(user) = auth.validate(&form.email, &form.password).await? else {
        invalid!(email => "These credentials do not match our records.");
    };

    if user.has_two_factor() {
        let Some(code) = &form.code else {
            return Ok(Json(json!({ "two_factor": true })));
        };

        two_factor.verify(&user, code).await?;
    }

    let token = PersonalAccessToken::create(&user, &form.device_name).await?;

    Ok(Json(json!({ "token": token.plain_text() })))
}
```

`two_factor.verify` checks both authenticator and recovery codes, marks the code as used, and enforces the same five-attempts-per-minute limit as web challenges. Invalid credentials or codes return a `422` validation error, and too many attempts return a `429`. Once the app receives a token, save it in the device's secure storage and send it as a [bearer token](#protecting-routes) on subsequent requests.

<a name="logging-out"></a>
### Logging out

When a user logs out on their phone, revoke only the token the phone sent. In the handler for a protected `DELETE /tokens/current` API route, retrieve the current token with `auth.token()`:

```rust
use laravel::auth::Auth;
use laravel::http::NoContent;
use laravel::prelude::*;

pub async fn destroy(auth: Auth<User>) -> laravel::Result<NoContent> {
    let token = auth.token().await?.or_abort(401)?;

    token.revoke().await?;

    Ok(NoContent)
}
```

The app may now discard its copy of the token. Calling `auth.logout()` ends a browser session and requires a session, so reserve it for your web logout route.

<a name="single-page-apps"></a>
## Authenticating single-page apps

If you are building a single-page app, such as a Next.js, Nuxt.js, React, or Vue frontend, that communicates with a Laravel API, you don't need personal access tokens. Instead, you may authenticate your frontend using Laravel's built-in cookie-based session authentication, which provides [CSRF protection](csrf.md) and keeps authentication credentials out of browser storage.

To allow your frontend's session cookies to authenticate requests to `src/routes/api.rs`, call `stateful_api` in the `with_middleware` closure in `src/app.rs`. If only your own frontend calls the API, you don't need to enable `auth.tokens()` or create the `personal_access_tokens` table:

```rust
Application::configure()
    .with_middleware(|middleware, _| {
        middleware.stateful_api();
    })
```

Sign users in through your usual [login route](authentication.md#attempting-a-login) and protect your API routes with `Authenticate`. If a user's session expires, protected API routes return a `401` response so your frontend can redirect them to your login page.

<a name="spa-logging-in"></a>
### Logging in and CSRF protection

If your frontend is served separately from Laravel rather than rendered by a Laravel `web` route, the browser won't have a CSRF cookie yet when it posts to your login route. Add a `GET` route in `src/routes/web.rs` that your frontend can call first to receive the `XSRF-TOKEN` cookie:

```rust
use laravel::http::NoContent;

route.get("/csrf-cookie", async || NoContent);
```

Configure your HTTP client to include cookies and send the URL-decoded `XSRF-TOKEN` cookie value in the `X-XSRF-TOKEN` header on state-changing requests. Using `fetch`, request the CSRF cookie before posting your login credentials, then include `credentials: 'include'` on your API requests:

```js
await fetch('https://api.example.com/csrf-cookie', {
    credentials: 'include',
});

const xsrfToken = decodeURIComponent(
    document.cookie
        .split('; ')
        .find((row) => row.startsWith('XSRF-TOKEN='))
        ?.split('=')[1] ?? '',
);

await fetch('https://api.example.com/login', {
    method: 'POST',
    credentials: 'include',
    headers: {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': xsrfToken,
    },
    body: JSON.stringify({ email, password }),
});

const orders = await fetch('https://api.example.com/api/orders', {
    credentials: 'include',
}).then((response) => response.json());
```

<a name="sharing-the-session"></a>
### Sharing a session across subdomains

If your frontend and API share an origin, you can leave the session cookie's domain unset. For a frontend on a separate subdomain, such as `app.example.com` calling `api.example.com`, share cookies across subdomains by setting `SESSION_DOMAIN=.example.com` in `.env`.

In `src/config/cors.rs`, allow the exact frontend origin, set `credentials` to `true`, and include your login, logout, and `/csrf-cookie` routes in your [CORS paths](routing.md#cors) along with `api/*`:

```rust
use laravel::config;
use laravel::config::cors::{Allowed, Cors};

#[config::section]
fn cors() -> Cors {
    Cors {
        paths: vec![
            "api/*".to_owned(),
            "csrf-cookie".to_owned(),
            "login".to_owned(),
            "logout".to_owned(),
        ],
        origins: Allowed::only(["https://app.example.com"]),
        credentials: true,
        ..Cors::default()
    }
}
```

> [!WARNING]
> Only share cookies across subdomains you control. Every matching subdomain receives the session cookie. On shared hosting, use a domain you own or serve both the app and the API from the same host.

<a name="testing"></a>
## Testing

To test which routes a token with specific scopes may call, use `acting_as` with `with_scopes` in a [feature test](testing.md). The test doesn't need to create a token:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_export_cannot_create_orders(
    app: Application,
) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/api/orders")
        .acting_as(&user)
        .with_scopes(["orders:read"])
        .await
        .assert_forbidden();

    Ok(())
}
```

Without `with_scopes`, the user is granted every scope.
