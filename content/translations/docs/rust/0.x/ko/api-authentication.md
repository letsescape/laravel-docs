<!-- # API Authentication -->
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
<!-- ## Introduction -->
## Introduction

<!-- Laravel provides built-in personal access tokens and cookie-based session authentication for authenticating routes in `src/routes/api.rs`, whether they are called by mobile applications, scripts, third-party integrations, or your own single-page app, all using your existing user provider and `Authenticate` middleware. -->
Laravel은 `src/routes/api.rs`의 라우트를 인증하기 위해 내장 개인 액세스 토큰과 쿠키 기반 세션 인증을 제공합니다. 이 라우트가 모바일 애플리케이션, 스크립트, 서드파티 연동 또는 자체 싱글 페이지 애플리케이션 중 어디에서 호출되든 기존 사용자 프로바이더와 `Authenticate` 미들웨어를 사용합니다.

<!-- Inspired by GitHub's personal access tokens, Laravel lets each user generate multiple API tokens for their account from an account settings screen without the complexity of OAuth. You may grant each token specific scopes that restrict what it can do, and revoke individual tokens at any time. Tokens are stored hashed in a single database table and authenticate incoming requests through the `Authorization: Bearer` header. -->
GitHub의 개인 액세스 토큰에서 영감을 받은 Laravel은 OAuth의 복잡성 없이 각 사용자가 계정 설정 화면에서 계정에 사용할 여러 API 토큰을 생성할 수 있도록 합니다. 각 토큰에 수행할 수 있는 작업을 제한하는 특정 스코프를 부여하고, 개별 토큰을 언제든지 취소할 수 있습니다. 토큰은 해시된 상태로 단일 데이터베이스 테이블에 저장되며, `Authorization: Bearer` 헤더를 통해 들어오는 요청을 인증합니다.

<!--
> [!NOTE]
> You are not required to use Laravel's built-in personal access tokens. If you prefer your own API token format, key header, or signed credential scheme, you may register a custom [request guard](authentication.md#request-guards) to authenticate incoming API requests however your application requires.
-->
> [!NOTE]
> Laravel의 내장 개인 액세스 토큰을 반드시 사용할 필요는 없습니다. 자체 API 토큰 형식, 키 헤더 또는 서명된 자격 증명 방식을 선호한다면 커스텀 [request guard](authentication.md#request-guards)를 등록하여 애플리케이션의 요구사항에 맞게 들어오는 API 요청을 인증할 수 있습니다.

<a name="getting-started"></a>
<!-- ## Getting started -->
## Getting started

<!-- To enable personal access tokens, call `auth.tokens()` inside the `with_auth` closure in `src/app.rs` alongside your [session guard](authentication.md#registering-a-guard). Tokens automatically reuse your existing [database connection](database.md#configuration) and user provider: -->
개인 액세스 토큰을 활성화하려면 `src/app.rs`의 `with_auth` 클로저 안에서 [session guard](authentication.md#registering-a-guard)와 함께 `auth.tokens()`을 호출합니다. 토큰은 기존 [database connection](database.md#configuration)과 사용자 프로바이더를 자동으로 재사용합니다:

```rust
use laravel::model;

Application::configure()
    .with_auth(|auth, _| {
        auth.session::<model::Users<User>>();
        auth.tokens().prefix("acme_");
    })
```

<!-- The `prefix` is optional. A distinctive prefix lets you configure a secret scanner to recognize tokens that someone accidentally commits to a repository. Changing the prefix only affects new tokens. -->
`prefix`는 선택 사항입니다. 고유한 접두사를 사용하면 누군가 실수로 저장소에 커밋한 토큰을 인식하도록 시크릿 스캐너를 설정할 수 있습니다. 접두사를 변경하면 새 토큰에만 영향을 미칩니다.

<a name="the-tokens-table"></a>
<!-- ### The tokens table -->
### The tokens table

<!-- Next, create a [migration](migrations.md) for the `personal_access_tokens` table: -->
다음으로 `personal_access_tokens` 테이블의 [migration](migrations.md)을 생성합니다:

```shell
laravel make:migration create_personal_access_tokens_table
```

<!-- Replace the contents of the generated file in `database/migrations` with the following line, then run `laravel migrate`: -->
`database/migrations`에 생성된 파일의 내용을 다음 줄로 바꾼 다음 `laravel migrate`를 실행합니다:

```rust
laravel::auth::tokens_table!();
```

<!-- The migration assumes your users have integer IDs. If you use UUIDs or a different table name, you may write out the migration instead and adjust the `user_id` column and its foreign key to match your users: -->
이 마이그레이션은 사용자의 ID가 정수라고 가정합니다. UUID나 다른 테이블 이름을 사용하는 경우 마이그레이션을 직접 작성하고 `user_id` 컬럼과 해당 외래 키를 사용자에 맞게 조정할 수 있습니다:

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
<!-- ## Issuing tokens -->
## Issuing tokens

<!-- To let users create API tokens from their account settings page, register a `POST` route in `src/routes/web.rs` so creating a token requires a browser session. In your handler, pass the logged-in user and a name for the token to `PersonalAccessToken::create`: -->
사용자가 계정 설정 페이지에서 API 토큰을 생성할 수 있도록 `src/routes/web.rs`에 `POST` 라우트를 등록하여 토큰 생성 시 브라우저 세션이 필요하도록 합니다. 핸들러에서 로그인한 사용자와 토큰 이름을 `PersonalAccessToken::create`에 전달합니다:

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

<!-- Awaiting `create` gives you a `NewAccessToken`, whose `plain_text()` method returns the token string and whose `token()` method returns the stored `PersonalAccessToken`. Flashing the plain-text token with [`inertia::flash`](inertia.md#flash-data) lets your settings page display it once in a modal or banner without storing it in browser history. -->
`create`를 await하면 `NewAccessToken`를 얻습니다. 이 객체의 `plain_text()` 메서드는 토큰 문자열을 반환하고, `token()` 메서드는 저장된 `PersonalAccessToken`을 반환합니다. [`inertia::flash`](inertia.md#flash-data)로 평문 토큰을 플래시하면 브라우저 기록에 저장하지 않고도 설정 페이지의 모달이나 배너에 한 번 표시할 수 있습니다.

<!-- Laravel stores a SHA-256 hash of the credential. Only `NewAccessToken` gives you the plain text, so ask the user to copy it somewhere safe before leaving the page. -->
Laravel은 자격 증명의 SHA-256 해시를 저장합니다. `NewAccessToken`만 평문을 제공하므로 사용자에게 페이지를 떠나기 전에 안전한 곳에 복사해 두도록 안내합니다.

<a name="token-scopes"></a>
<!-- ### Token scopes -->
### Token scopes

<!-- By default, a personal access token is granted every scope. If you want to restrict what a token is allowed to do, chain `.scopes(...)` when creating it: -->
기본적으로 개인 액세스 토큰에는 모든 스코프가 부여됩니다. 토큰이 수행할 수 있는 작업을 제한하려면 토큰 생성 시 `.scopes(...)`를 체이닝합니다:

```rust
use laravel::auth::PersonalAccessToken;

let token = PersonalAccessToken::create(&user, &form.name)
    .scopes(["orders:read"])
    .await?;
```

<!-- You choose the names of your scopes and [check them](#checking-scopes) on the routes or inside the handlers and policies that require them. -->
스코프의 이름을 직접 정하고, 스코프가 필요한 라우트나 핸들러 및 폴리시에서 이를 확인합니다([check them](#checking-scopes)).

<!-- In an account settings UI, you'll typically display the available scopes as checkboxes and let the user choose which permissions to grant the new token. Validate the submitted list against your application's allowed scopes before passing it to `scopes`: -->
계정 설정 UI에서는 일반적으로 사용 가능한 스코프를 체크박스로 표시하고 사용자가 새 토큰에 부여할 권한을 선택하도록 합니다. 제출된 목록을 `scopes`에 전달하기 전에 애플리케이션에서 허용하는 스코프와 비교하여 유효성을 검증합니다:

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
<!-- ### Token expiration -->
### Token expiration

<!-- Tokens work until you revoke them, even if the user changes or resets their password. For a temporary integration, you may give its token a lifetime when you create it. For example, the following token lets a user import orders for 30 days: -->
사용자가 비밀번호를 변경하거나 재설정하더라도 토큰은 해지할 때까지 유효합니다. 임시 연동의 경우 토큰을 생성할 때 유효 기간을 지정할 수 있습니다. 예를 들어 다음 토큰을 사용하면 사용자가 30일 동안 주문을 가져올 수 있습니다:

```rust
use laravel::auth::PersonalAccessToken;
use laravel::prelude::*;

let token = PersonalAccessToken::create(&user, "Trial import")
    .scopes(["orders:create"])
    .expires_in(30.days())
    .await?;
```

<a name="protecting-routes"></a>
<!-- ## Protecting routes -->
## Protecting routes

<!-- To protect a route in `src/routes/api.rs`, use the same `Authenticate` middleware you use for your web routes: -->
`src/routes/api.rs`에서 라우트를 보호하려면 웹 라우트에 사용하는 것과 동일한 `Authenticate` 미들웨어를 사용합니다:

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

<!-- The client sends its token in the `Authorization` header with each request over HTTPS: -->
클라이언트는 HTTPS를 통해 요청할 때마다 `Authorization` 헤더에 토큰을 담아 보냅니다:

```shell
curl https://example.com/api/user -H "Authorization: Bearer $TOKEN"
```

<!-- Laravel looks up the token and asks the user provider for its owner. A valid token makes the user available through `Authenticated<User>`, `Auth<User>`, and `request.user()` without starting a session. A bearer token doesn't log the user in to your `web` routes. -->
Laravel은 토큰을 조회하고 사용자 프로바이더에 토큰 소유자를 요청합니다. 유효한 토큰이 있으면 세션을 시작하지 않고도 `Authenticated<User>`, `Auth<User>`, `request.user()`를 통해 사용자에 접근할 수 있습니다. Bearer 토큰으로는 `web` 라우트에 사용자가 로그인되지 않습니다.

<!-- When Laravel returns a `401` response, your client can check the `WWW-Authenticate` header to decide what to do next. A value of `Bearer` asks the client to send a token. If the client sent an invalid, expired, or revoked token, the header reads `Bearer error="invalid_token"`. Ask the user for a new token before retrying the request. -->
Laravel이 `401` 응답을 반환하면 클라이언트는 `WWW-Authenticate` 헤더를 확인하여 다음에 수행할 작업을 결정할 수 있습니다. 값이 `Bearer`이면 클라이언트에 토큰을 보내라는 뜻입니다. 클라이언트가 유효하지 않거나 만료되었거나 폐기된 토큰을 보낸 경우 헤더 값은 `Bearer error="invalid_token"`입니다. 요청을 다시 시도하기 전에 사용자에게 새 토큰을 요청하세요.

<a name="checking-scopes"></a>
<!-- ### Checking scopes -->
### Checking scopes

<!-- When you assign [scopes](#token-scopes) to a token, you can enforce them directly on your routes using the `RequireScopes` middleware. For example, you might allow a read-only integration to list orders while preventing it from creating new ones. Use `RequireScopes::all` to require every scope in a list, or `RequireScopes::any` to require at least one of them: -->
토큰에 [scopes](#token-scopes)를 할당하면 `RequireScopes` 미들웨어를 사용하여 라우트에서 직접 이를 적용할 수 있습니다. 예를 들어 읽기 전용 연동에서 주문 목록은 조회할 수 있지만 새 주문은 생성하지 못하도록 할 수 있습니다. 목록의 모든 스코프를 요구하려면 `RequireScopes::all`을, 그중 하나 이상을 요구하려면 `RequireScopes::any`를 사용합니다:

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

<!-- If the token lacks a required scope, Laravel returns a `403` response whose `WWW-Authenticate` header tells the client which scopes the route needs, such as `Bearer error="insufficient_scope", scope="orders:read"`. -->
토큰에 필수 스코프가 없으면 Laravel은 `403` 응답을 반환합니다. 이 응답의 `WWW-Authenticate` 헤더는 `Bearer error="insufficient_scope", scope="orders:read"`와 같이 라우트에 필요한 스코프를 클라이언트에 알려줍니다.

<!-- You may also check an individual scope directly on the authenticated user with `user.token_can(...)` (or on `Auth<User>` with `auth.token_can(...)`), and inspect the current token with `auth.token()`: -->
인증된 사용자에서 `user.token_can(...)`로 개별 스코프를 직접 확인하거나 `Auth<User>`에서 `auth.token_can(...)`로 확인할 수도 있으며, `auth.token()`로 현재 토큰을 살펴볼 수 있습니다:

```rust
if user.token_can("orders:create") {
    // ...
}
```

<!-- Scopes limit what a token can do on behalf of its owner, so you should still use a [policy](authorization.md) to verify the user's own permissions. For requests authenticated by a browser session, `user.token_can(...)` always returns `true`, allowing the same policy to protect both your web UI and your API routes: -->
스코프는 토큰이 소유자를 대신하여 수행할 수 있는 작업을 제한하므로, 사용자의 권한 자체를 확인하려면 여전히 [policy](authorization.md)를 사용해야 합니다. 브라우저 세션으로 인증된 요청에서는 `user.token_can(...)`이 항상 `true`를 반환하므로 동일한 폴리시로 웹 UI와 API 라우트를 모두 보호할 수 있습니다:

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
<!-- ## Revoking tokens -->
## Revoking tokens

<!-- You may list a user's tokens on their settings page with `PersonalAccessToken::of(&user)`: -->
`PersonalAccessToken::of(&user)`로 사용자의 설정 페이지에 해당 사용자의 토큰 목록을 표시할 수 있습니다:

```rust
use laravel::auth::PersonalAccessToken;

let tokens = PersonalAccessToken::of(&user).await?;
```

<!-- You can pass these records to an Inertia page or JSON response without exposing the credentials or their hashes. Each record includes the token's ID, name, scopes, and `created_at`, `last_used_at`, and `expires_at` timestamps. Laravel updates `last_used_at` at most once a minute so a user can see which devices are still active. -->
인증 정보나 그 해시를 노출하지 않고 이 레코드들을 Inertia 페이지나 JSON 응답에 전달할 수 있습니다. 각 레코드에는 토큰의 ID, 이름, 스코프와 `created_at`, `last_used_at`, `expires_at` 타임스탬프가 포함됩니다. Laravel은 사용자가 어떤 기기가 아직 활성 상태인지 확인할 수 있도록 `last_used_at`을 최대 1분에 한 번 업데이트합니다.

<!-- To revoke a single token, look it up through the logged-in user. For example, the handler for `DELETE /tokens/{id}` on your `web` routes might look like this: -->
토큰 하나를 폐기하려면 로그인한 사용자를 통해 토큰을 조회합니다. 예를 들어 `web` 라우트의 `DELETE /tokens/{id}` 핸들러는 다음과 같을 수 있습니다:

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

<!-- If the ID was issued to another user, `find` returns `None` and the handler responds with a `404`. To revoke every token belonging to a user at once, call `PersonalAccessToken::revoke_all`: -->
ID가 다른 사용자에게 발급된 것이라면 `find`는 `None`을 반환하고 핸들러는 `404`로 응답합니다. 사용자에게 속한 모든 토큰을 한 번에 폐기하려면 `PersonalAccessToken::revoke_all`을 호출합니다:

```rust
PersonalAccessToken::revoke_all(&user).await?;
```

<a name="pruning-expired-tokens"></a>
<!-- ### Pruning expired tokens -->
### Pruning expired tokens

<!-- An expired token stops working immediately, but stays in the database until you delete it. The `auth:prune-tokens` command deletes tokens that expired more than 24 hours ago. You may change the retention period with `--hours`, or [schedule](scheduling.md) the command to run daily in `src/console/mod.rs`: -->
만료된 토큰은 즉시 작동을 멈추지만 삭제하기 전까지 데이터베이스에 남아 있습니다. `auth:prune-tokens` 명령어는 만료된 지 24시간이 넘은 토큰을 삭제합니다. `--hours`로 보존 기간을 변경하거나 `src/console/mod.rs`에서 명령어가 매일 실행되도록 스케줄을 설정할 수 있습니다([schedule](scheduling.md)):

```rust
use laravel::schedule::{self, Schedule};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.command("auth:prune-tokens").daily();
}
```

<a name="mobile-apps"></a>
<!-- ## Authenticating mobile apps -->
## Authenticating mobile apps

<!-- Instead of asking users to copy a token to their phone, you may let them sign in with their email address and password. Register a login route in `src/routes/api.rs`, outside the routes protected by `Authenticate`; Laravel [limits password attempts](authentication.md#throttling-login-attempts) for you: -->
사용자에게 토큰을 휴대폰으로 복사하도록 요청하는 대신 이메일 주소와 비밀번호로 로그인하도록 할 수 있습니다. `src/routes/api.rs`에서 `Authenticate`로 보호되는 라우트 밖에 로그인 라우트를 등록합니다. Laravel이 비밀번호 입력 시도 횟수를 제한합니다([limits password attempts](authentication.md#throttling-login-attempts)):

```rust
route.post("/tokens", tokens::store);
```

<!-- The app should also send a name the user will recognize on their settings page, such as "Taylor's iPhone". -->
앱은 "Taylor's iPhone"처럼 사용자가 설정 페이지에서 알아볼 수 있는 이름도 전송해야 합니다.

<!-- Because `validate` only checks the email address and password, include an optional `code` field when your application supports [two-factor authentication](two-factor-authentication.md). If the user has enabled two-factor authentication and the request didn't include a code, respond with `{"two_factor": true}` so the app can prompt for an authenticator or recovery code and re-submit the request with `code`, which you verify using `two_factor.verify(&user, code).await?`: -->
`validate`는 이메일 주소와 비밀번호만 확인하므로 애플리케이션이 2단계 인증을 지원한다면([two-factor authentication](two-factor-authentication.md)) 선택적 `code` 필드를 포함합니다. 사용자가 2단계 인증을 활성화했지만 요청에 코드가 포함되지 않았다면 `{"two_factor": true}`로 응답하여 앱이 인증 앱 코드나 복구 코드를 요청하고 `code`를 포함해 요청을 다시 전송할 수 있도록 합니다. 이 코드는 `two_factor.verify(&user, code).await?`를 사용해 검증합니다:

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

<!-- `two_factor.verify` checks both authenticator and recovery codes, marks the code as used, and enforces the same five-attempts-per-minute limit as web challenges. Invalid credentials or codes return a `422` validation error, and too many attempts return a `429`. Once the app receives a token, save it in the device's secure storage and send it as a [bearer token](#protecting-routes) on subsequent requests. -->
`two_factor.verify`는 인증 앱 코드와 복구 코드를 모두 확인하고, 코드를 사용된 것으로 표시하며, 웹 인증 요청과 동일하게 분당 5회 시도 제한을 적용합니다. 인증 정보나 코드가 유효하지 않으면 `422` 유효성 검증 오류를 반환하고, 시도 횟수가 너무 많으면 `429`를 반환합니다. 앱이 토큰을 받으면 기기의 보안 저장소에 저장하고 이후 요청에서 [bearer token](#protecting-routes)으로 전송합니다.

<a name="logging-out"></a>
<!-- ### Logging out -->
### Logging out

<!-- When a user logs out on their phone, revoke only the token the phone sent. In the handler for a protected `DELETE /tokens/current` API route, retrieve the current token with `auth.token()`: -->
사용자가 휴대전화에서 로그아웃하면 휴대전화가 보낸 토큰만 폐기합니다. 보호된 `DELETE /tokens/current` API 라우트의 핸들러에서 `auth.token()`으로 현재 토큰을 가져옵니다:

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

<!-- The app may now discard its copy of the token. Calling `auth.logout()` ends a browser session and requires a session, so reserve it for your web logout route. -->
이제 앱에서 보관 중인 토큰을 버려도 됩니다. `auth.logout()` 호출은 브라우저 세션을 종료하며 세션이 필요하므로 웹 로그아웃 라우트에서만 사용합니다.

<a name="single-page-apps"></a>
<!-- ## Authenticating single-page apps -->
## Authenticating single-page apps

<!-- If you are building a single-page app, such as a Next.js, Nuxt.js, React, or Vue frontend, that communicates with a Laravel API, you don't need personal access tokens. Instead, you may authenticate your frontend using Laravel's built-in cookie-based session authentication, which provides [CSRF protection](csrf.md) and keeps authentication credentials out of browser storage. -->
Laravel API와 통신하는 Next.js, Nuxt.js, React 또는 Vue 프런트엔드와 같은 싱글 페이지 앱을 구축하는 경우 개인 액세스 토큰은 필요하지 않습니다. 대신 Laravel에 내장된 쿠키 기반 세션 인증으로 프런트엔드를 인증할 수 있습니다. 이 인증은 [CSRF protection](csrf.md)을 제공하고 인증 자격 증명을 브라우저 스토리지에 저장하지 않습니다.

<!-- To allow your frontend's session cookies to authenticate requests to `src/routes/api.rs`, call `stateful_api` in the `with_middleware` closure in `src/app.rs`. If only your own frontend calls the API, you don't need to enable `auth.tokens()` or create the `personal_access_tokens` table: -->
프런트엔드의 세션 쿠키로 `src/routes/api.rs`에 대한 요청을 인증할 수 있도록 `src/app.rs`의 `with_middleware` 클로저에서 `stateful_api`를 호출합니다. 자체 프런트엔드에서만 API를 호출한다면 `auth.tokens()`를 활성화하거나 `personal_access_tokens` 테이블을 만들 필요가 없습니다:

```rust
Application::configure()
    .with_middleware(|middleware, _| {
        middleware.stateful_api();
    })
```

<!-- Sign users in through your usual [login route](authentication.md#attempting-a-login) and protect your API routes with `Authenticate`. If a user's session expires, protected API routes return a `401` response so your frontend can redirect them to your login page. -->
평소 사용하는 [login route](authentication.md#attempting-a-login)를 통해 사용자를 로그인시키고 `Authenticate`로 API 라우트를 보호합니다. 사용자 세션이 만료되면 보호된 API 라우트는 `401` 응답을 반환하므로 프런트엔드에서 사용자를 로그인 페이지로 리디렉션할 수 있습니다.

<a name="spa-logging-in"></a>
<!-- ### Logging in and CSRF protection -->
### Logging in and CSRF protection

<!-- If your frontend is served separately from Laravel rather than rendered by a Laravel `web` route, the browser won't have a CSRF cookie yet when it posts to your login route. Add a `GET` route in `src/routes/web.rs` that your frontend can call first to receive the `XSRF-TOKEN` cookie: -->
프런트엔드가 Laravel `web` 라우트에서 렌더링되지 않고 Laravel과 별도로 제공된다면, 로그인 라우트에 POST 요청을 보낼 때 브라우저에 아직 CSRF 쿠키가 없습니다. 프런트엔드가 `XSRF-TOKEN` 쿠키를 받기 위해 먼저 호출할 수 있는 `GET` 라우트를 `src/routes/web.rs`에 추가합니다:

```rust
use laravel::http::NoContent;

route.get("/csrf-cookie", async || NoContent);
```

<!-- Configure your HTTP client to include cookies and send the URL-decoded `XSRF-TOKEN` cookie value in the `X-XSRF-TOKEN` header on state-changing requests. Using `fetch`, request the CSRF cookie before posting your login credentials, then include `credentials: 'include'` on your API requests: -->
상태를 변경하는 요청에 쿠키를 포함하고 URL 디코딩된 `XSRF-TOKEN` 쿠키 값을 `X-XSRF-TOKEN` 헤더에 담아 보내도록 HTTP 클라이언트를 설정합니다. `fetch`를 사용하여 로그인 자격 증명을 POST로 보내기 전에 CSRF 쿠키를 요청한 다음, API 요청에 `credentials: 'include'`를 포함합니다:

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
<!-- ### Sharing a session across subdomains -->
### Sharing a session across subdomains

<!-- If your frontend and API share an origin, you can leave the session cookie's domain unset. For a frontend on a separate subdomain, such as `app.example.com` calling `api.example.com`, share cookies across subdomains by setting `SESSION_DOMAIN=.example.com` in `.env`. -->
프런트엔드와 API의 오리진이 같다면 세션 쿠키의 도메인을 설정하지 않아도 됩니다. `app.example.com`에서 `api.example.com`을 호출하는 경우처럼 프런트엔드가 별도의 서브도메인에 있다면 `.env`에 `SESSION_DOMAIN=.example.com`를 설정하여 서브도메인 간에 쿠키를 공유합니다.

<!-- In `src/config/cors.rs`, allow the exact frontend origin, set `credentials` to `true`, and include your login, logout, and `/csrf-cookie` routes in your [CORS paths](routing.md#cors) along with `api/*`: -->
`src/config/cors.rs`에서 프런트엔드의 정확한 오리진을 허용하고, `credentials`를 `true`로 설정한 다음, [CORS paths](routing.md#cors)에 `api/*`와 함께 로그인, 로그아웃, `/csrf-cookie` 라우트를 포함합니다:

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

<!--
> [!WARNING]
> Only share cookies across subdomains you control. Every matching subdomain receives the session cookie. On shared hosting, use a domain you own or serve both the app and the API from the same host.
-->
> [!WARNING]
> 직접 관리하는 서브도메인 간에만 쿠키를 공유하세요. 일치하는 모든 서브도메인이 세션 쿠키를 받습니다. 공유 호스팅에서는 소유한 도메인을 사용하거나 같은 호스트에서 애플리케이션과 API를 모두 제공하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test which routes a token with specific scopes may call, use `acting_as` with `with_scopes` in a [feature test](testing.md). The test doesn't need to create a token: -->
특정 스코프를 가진 토큰이 호출할 수 있는 라우트를 테스트하려면 [feature test](testing.md)에서 `acting_as`와 `with_scopes`를 함께 사용합니다. 테스트에서 토큰을 생성할 필요는 없습니다:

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

<!-- Without `with_scopes`, the user is granted every scope. -->
`with_scopes`가 없으면 사용자에게 모든 스코프가 부여됩니다.
