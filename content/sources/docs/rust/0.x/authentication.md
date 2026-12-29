# Authentication

- [Introduction](#introduction)
- [Setting up](#setting-up)
    - [Your user type](#your-user-type)
    - [Registering the session guard](#registering-a-guard)
    - [Marking pages](#marking-pages)
- [Logging users in](#logging-users-in)
    - [Attempting a login](#attempting-a-login)
    - [Throttling login attempts](#throttling-login-attempts)
    - [Remembering users](#remembering-users)
    - [Logging in a user you already have](#logging-in-a-user-you-already-have)
    - [Handling a failed login yourself](#handling-a-failed-login-yourself)
- [Retrieving the logged-in user](#retrieving-the-logged-in-user)
- [Protecting routes](#protecting-routes)
    - [Redirecting guests](#redirecting-guests)
    - [Pages for guests only](#pages-for-guests-only)
- [Logging out](#logging-out)
    - [Logging out the current device](#logging-out-the-current-device)
    - [Logging out other devices](#logging-out-other-devices)
- [Password confirmation](#password-confirmation)
- [Changing a password](#changing-a-password)
- [Stateless authentication](#request-guards)
    - [Fallback guards](#fallback-guards)
    - [Optional authentication](#optional-authentication)
- [Events](#events)
    - [Dispatching the Registered event](#dispatching-the-registered-event)
    - [Event payloads and listener behavior](#event-payloads-and-listener-behavior)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Laravel provides built-in authentication backed by [sessions](session.md) and "remember me" cookies, along with [password resets](passwords.md) and [email verification](verification.md), while letting your application control its own login pages and forms. If you want users to sign in with Google, GitHub, or Microsoft, check out the [Social login](social-login.md) guide.

Authentication works through a "guard" and a "user provider". The guard identifies the user for each incoming request, while the provider loads that user from storage, typically your `users` table. The session guard uses a cookie on `web` routes. On `api` routes, you may [issue personal access tokens or share your frontend's session](api-authentication.md).

Once authentication determines who the user is, [authorization](authorization.md) decides which actions they are permitted to perform.

<a name="setting-up"></a>
## Setting up

New applications include a `User` model, a `users` migration, and the session guard registered in `src/app.rs`, while leaving login, registration, and logout routes up to your application. The sections below walk through each piece so you can customize them, like signing users in by username instead of email.

<a name="your-user-type"></a>
### Your user type

Your user is a [model](models.md) that derives `Authenticatable`. The derive reads the user's ID, password hash, and remember token from the `id`, `password`, and `remember_token` fields. The default `User` model in `src/models/user.rs` looks like this:

```rust
use laravel::auth::{Authenticatable, RememberToken};
use laravel::hash::PasswordHash;
use laravel::model::model;
use laravel::time::Timestamp;

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: u64,
    pub name: String,
    pub email: String,
    pub email_verified_at: Option<Timestamp>,
    #[serde(skip)]
    pub password: PasswordHash,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
```

Neither `PasswordHash` nor `RememberToken` implements `Serialize`, so `User` compiles only once you skip both fields. That way, neither the password hash nor the remember token can leak into a page or JSON response.

Users log in with their email address. To log them in by another column, like a username, mark its field with `#[auth(username)]`.

The `users` table needs a `password` column and a nullable `remember_token` column. The default migration creates both:

```rust
tx.schema()
    .create("users", |table| {
        table.id();
        table.string("name");
        table.string("email").unique();
        table.timestamp("email_verified_at").nullable();
        table.string("password");
        table.remember_token();
        table.timestamps();
    })
    .await
```

<a name="registering-a-guard"></a>
### Registering the session guard

The session guard keeps the logged-in user's ID in the session, and asks a provider for the user on each request. When your users are a model, the provider is `model::Users`, which finds them with the model's queries. Register the guard with it in `src/app.rs`:

```rust
use laravel::model;

use crate::models::User;

Application::configure()
    .with_auth(|auth, _| {
        auth.session::<model::Users<User>>();
    })
```

`model::Users` looks up users by their email address (or whichever column is marked `#[auth(username)]`). If you need to block specific accounts from accessing your application (for example, suspended users), you can reject their requests in a [middleware](middleware.md) or check their account status during [login](#handling-a-failed-login-yourself).

An application registers a single session guard for one user type. For roles such as administrators, store the role on your `User` model and check it in a [policy](authorization.md).

<a name="marking-pages"></a>
### Marking pages

Laravel needs to know which routes serve a few core authentication pages so it can redirect guests to your login form and generate password reset or email verification links. Annotate each corresponding handler with `#[laravel::auth::page(..)]`:

```rust
use laravel::inertia::{self, Page, props};

#[laravel::auth::page(login)]
pub async fn show_login() -> Page {
    inertia::render("Auth/Login", props! {})
}
```

The attribute doesn't change the handler, so you route it and link to it as usual. You do not need to mark every page; only annotate the ones your application actually uses (for example, omit `verification_notice` and `verify_email` if your application does not require email verification):

| Attribute | Page | Who sends users there |
| --- | --- | --- |
| `#[laravel::auth::page(login)]` | The login page | [`Authenticate`](#redirecting-guests), for guests |
| `#[laravel::auth::page(home)]` | The logged-in user's home (for example, a dashboard) | [`RedirectIfAuthenticated`](#pages-for-guests-only), for logged-in users |
| `#[laravel::auth::page(reset_password)]` | The form that sets a new password | The link in [password reset emails](passwords.md#sending-reset-links) |
| `#[laravel::auth::page(verification_notice)]` | The page that asks the user to verify their email | [`RequireVerifiedEmail`](verification.md#requiring-a-verified-email), for users who haven't |
| `#[laravel::auth::page(verify_email)]` | The handler that verifies the email | The link in [verification emails](verification.md#sending-verification-links) |
| `#[laravel::auth::page(two_factor_challenge)]` | The form that asks for a code | `attempt` or `login(&user).with_two_factor()` when the user has enabled [two-factor authentication](two-factor-authentication.md) |
| `#[laravel::auth::page(confirm_password)]` | The form that asks for the current password | [`RequirePassword`](#password-confirmation) |

<a name="logging-users-in"></a>
## Logging users in

Users log in through a form on your login page. The handler that the form posts to checks the user's email and password, then stores the user in the session, so your handlers can retrieve them on later requests.

<a name="attempting-a-login"></a>
### Attempting a login

In that handler, take `Auth<User>` as an argument and call `attempt` with the email and password from the form. It finds the user, checks the password, and logs them in:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
    #[serde(default)]
    remember: bool,
}

pub async fn login(auth: Auth<User>, form: Valid<Login>) -> laravel::Result<Redirect> {
    auth.attempt(&form.email, &form.password).remember(form.remember).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

The form declares its `password` field as `laravel::hash::Password` rather than a `String`. A `Password` keeps the plain-text password out of your logs, and fails validation on the field when a password is too long to hash. To learn more, check out the hashing guide's section on [password fields](hashing.md#password-fields).

When the email or password is wrong, `attempt` returns a [validation](validation.md) error. The browser goes back to the form with "These credentials do not match our records." on the `email` field, and a JSON client gets a `422`. If `User` marks a field `#[auth(username)]`, the error goes on that field instead, so give the form field the same name.

On success, `attempt` regenerates the session ID, stores the user in the session, and returns the user. `Redirect::intended` sends the user back to the URL they originally tried to visit before [`Authenticate`](#redirecting-guests) redirected them to login, falling back to the route you specify.

Laravel hashes passwords with bcrypt by default, and also supports Argon2i and Argon2id. When you switch `HASH_DRIVER` or raise your hashing cost settings, `attempt` automatically rehashes the user's password with the new configuration on their next login, as [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed) describes.

<a name="throttling-login-attempts"></a>
### Throttling login attempts

To slow down password guessing, `attempt` and `validate` allow five attempts per minute for each login from the same [client network](middleware.md#trusting-proxies). Laravel counts attempts by IPv4 address or IPv6 `/64` network. To change the limit on your login form, call `throttle`:

```rust
use laravel::auth::Auth;
use laravel::prelude::*;
use laravel::rate_limit::Limit;

pub async fn login(auth: Auth<User>, form: Valid<Login>) -> laravel::Result<Redirect> {
    auth.attempt(&form.email, &form.password)
        .remember(form.remember)
        .throttle(Limit::per_minute(3))
        .await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

Laravel counts each attempt before checking the password and clears the count when the password matches. Once the user reaches the limit, Laravel sends them back to the form with a message on the login field telling them how many seconds to wait. JSON clients receive the same message with a `429` status. In this example, the user gets one attempt back every 20 seconds.

The limit ignores case, accents, and surrounding whitespace in the email address or username. If you run several servers, use a [shared cache](rate-limiting.md#cache-configuration) so they all enforce the same limit.

If the user has enabled [two-factor authentication](two-factor-authentication.md), Laravel redirects them to your challenge page before signing them in using the same login handler. Two-factor codes have their own rate limit, so starting a new login doesn't give an attacker additional guesses.

<a name="remembering-users"></a>
### Remembering users

Many applications show a "remember me" checkbox on their login form. Pass its boolean value to `remember` when calling `attempt`:

```rust
auth.attempt(&form.email, &form.password)
    .remember(form.remember)
    .await?;
```

A remembered user receives an encrypted cookie that lasts 400 days. After their session expires, the cookie signs them back in automatically on their next visit.

To check whether the current request signed the user in through their remember cookie rather than an existing session, call `via_remember`:

```rust
if auth.via_remember().await? {
    // The user was authenticated from their remember cookie on this request...
}
```

If your application needs remembered logins to expire sooner, set the cookie's lifetime with `remember_for` when you register the session guard in `src/app.rs`:

```rust
use laravel::time::ToSpan;
use laravel::{Application, model};

use crate::models::User;

Application::configure()
    .with_auth(|auth, _| {
        auth.session::<model::Users<User>>().remember_for(30.days());
    })
```

<a name="logging-in-a-user-you-already-have"></a>
### Logging in a user you already have

If you've just registered a user, you may want to sign them in right away. Pass the user to `login` to sign them in without asking for a password or a two-factor code:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::model::create;
use laravel::prelude::*;

#[laravel::input]
#[validate(anyone)]
pub struct SignUp {
    #[validate(required, max_length(255))]
    name: String,
    #[transform(lowercase)]
    #[validate(required, email, unique(User::email))]
    email: String,
    #[validate(required, password, confirmed)]
    password: Password,
}

pub async fn sign_up(
    auth: Auth<User>,
    Valid(form): Valid<SignUp>,
) -> laravel::Result<Redirect> {
    let user = create!(User {
        name: &form.name,
        email: &form.email,
        password: &form.password,
    })
    .await?;

    auth.login(&user).await?;

    Ok(redirect!(dashboard::show))
}
```

`create!` hashes the password for you, so the plain text never reaches your database. `login` also takes `.remember(true)`.

On PostgreSQL and SQLite, text comparisons are case-sensitive, so `Taylor@example.com` and `taylor@example.com` don't match during sign-up or login. Adding `#[transform(lowercase)]` normalizes the email address before `unique(User::email)` and `attempt` run. To learn more, check out the validation guide's section on [transforming input fields](validation.md#transforming-input-fields).

<a name="handling-a-failed-login-yourself"></a>
### Handling a failed login yourself

If you want to handle a failed login yourself, call `validate` before `login`. The `validate` method returns the matching user without signing them in. If the email and password don't match, it returns an `InvalidCredentials` validation error.

Since `login` signs the user in immediately, call `with_two_factor()` to ask for a code if they've enabled [two-factor authentication](two-factor-authentication.md).

For example, suppose your `users` table has a nullable `suspended_at` column. This handler for the `Login` form [above](#attempting-a-login) logs failed attempts and informs suspended users why their account is locked:

```rust
use laravel::auth::{Auth, InvalidCredentials};
use laravel::prelude::*;
use laravel::validation::invalid;

pub async fn login(auth: Auth<User>, form: Valid<Login>) -> laravel::Result<Redirect> {
    let user = auth.validate(&form.email, &form.password).await.inspect_err(|error| {
        if error.is::<InvalidCredentials>() {
            tracing::info!(email = form.email, "failed login");
        }
    })?;

    if user.suspended_at.is_some() {
        invalid!(email => "This account has been suspended.");
    }

    auth.login(&user).with_two_factor().remember(form.remember).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

<a name="retrieving-the-logged-in-user"></a>
## Retrieving the logged-in user

For handlers that require an authenticated user, extract `Authenticated<User>`, which dereferences directly to your `User` model:

```rust
use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};

pub async fn show(user: Authenticated<User>) -> Page {
    inertia::render("Dashboard", props! { "name" => &user.name })
}
```

If a guest hits the route, Laravel redirects them to the login page (or responds with `401` for JSON requests) before the handler runs, matching the [`Authenticate`](#redirecting-guests) middleware.

For routes accessible to both guests and signed-in users, extract `Option<Authenticated<User>>`, which is `None` for guests, or extract `Auth<User>` and call `auth.user().await?`, which returns `Option<User>`:

```rust
use laravel::auth::Auth;
use laravel::inertia::{self, Page, props};

pub async fn home(auth: Auth<User>) -> laravel::Result<Page> {
    let name = auth.user().await?.map(|user| user.name);

    Ok(inertia::render("Home", props! { "name" => name }))
}
```

`Auth<User>` also provides `check()` (returning a `bool`) and `id()` (returning `Option<Id>`), and works anywhere extractors are supported, including [middleware](middleware.md):

```rust
if auth.check().await? {
    // The user is logged in...
}

if let Some(user_id) = auth.id().await? {
    // ...
}
```

When you have a `&Request` without extractors, like inside your Inertia middleware's [`share`](inertia.md#shared-data) method, call `request.user()` with an explicit type annotation:

```rust
async fn share(&self, request: &Request) -> laravel::Result<Props> {
    let user: Option<User> = request.user().await?;

    Ok(props! { user => user })
}
```

If you only need to check whether someone is signed in without loading the model, call `request.authenticated()`, which returns a `bool` without requiring a type parameter:

```rust
if request.authenticated().await? {
    // ...
}
```

Laravel caches the resolved user for the duration of the request, so `Auth`, `Authenticated`, `request.user()`, and `request.authenticated()` all share the same lookup.

<a name="protecting-routes"></a>
## Protecting routes

The `Authenticate` middleware lets only logged-in users through. Attach it to a group of routes in your route file:

```rust
use laravel::auth::Authenticate;
use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route.middleware(Authenticate).group(|route| {
        route.get("/dashboard", dashboard::show);
        route.get("/settings", settings::show);
    });
}
```

<a name="redirecting-guests"></a>
### Redirecting guests

`Authenticate` sends a guest to the [login page](#marking-pages). If the guest was visiting a page with `GET`, the session stores that URL so `Redirect::intended` can redirect them back after logging in. A request expecting JSON, or an application without a login page, receives a `401` instead.

<a name="pages-for-guests-only"></a>
### Pages for guests only

The `RedirectIfAuthenticated` middleware sends logged-in users to the [home page](#marking-pages), or else to `/`. Use it for pages that only guests need, like the login page:

```rust
use laravel::auth::RedirectIfAuthenticated;

route.middleware(RedirectIfAuthenticated).group(|route| {
    route.get("/login", auth::show_login);
    route.post("/login", auth::login);
});
```

<a name="logging-out"></a>
## Logging out

To log the user out, call `logout`. It clears the session, regenerates the session ID and CSRF token, and invalidates the user's "remember me" cookies across all devices:

```rust
use laravel::auth::Auth;
use laravel::inertia::Inertia;
use laravel::prelude::*;

pub async fn logout(auth: Auth<User>, inertia: Inertia) -> laravel::Result<Redirect> {
    auth.logout().await?;

    inertia.clear_history();

    Ok(Redirect::to("/"))
}
```

After a logout, the browser's back button can still show pages the user saw while logged in. With [Inertia](inertia.md#history-encryption), turn on history encryption in your Inertia middleware, and call `clear_history` when the user logs out, as above. The back button then can't restore those pages:

```rust
impl inertia::Middleware for HandleInertiaRequests {
    // ...

    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }
}
```

<a name="logging-out-the-current-device"></a>
### Logging out the current device

To log the user out of the current device only, call `logout_current_device`. Like `logout`, it clears the session, regenerates the session ID and CSRF token, and removes this browser's "remember me" cookie, but the user's "remember me" cookies on their other devices keep working:

```rust
auth.logout_current_device().await?;
```

<a name="logging-out-other-devices"></a>
### Logging out other devices

If a user forgets to sign out on a shared computer, they can sign out of their other sessions from the device they're using. Ask for their current password and pass it to `logout_other_devices`:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct LogoutOtherDevices {
    #[validate(required)]
    password: Password,
}

pub async fn logout_other_devices(
    auth: Auth<User>,
    Valid(form): Valid<LogoutOtherDevices>,
) -> laravel::Result<Redirect> {
    auth.logout_other_devices(&form.password).await?;

    Ok(Redirect::back().with("status", "You're logged out on your other devices."))
}
```

If the password is incorrect, Laravel returns a validation error on `password`. Otherwise, Laravel invalidates the user's other sessions and "remember me" cookies. This doesn't revoke [personal access tokens](api-authentication.md).

<a name="password-confirmation"></a>
## Password confirmation

While building your application, you may have sensitive actions that require the user to confirm their password before continuing, such as viewing recovery codes, updating billing settings, or deleting their account. To protect those routes, attach `RequirePassword` to them in `src/routes/web.rs`, keeping the confirmation form itself outside that group:

```rust
use laravel::auth::{Authenticate, RequirePassword};
use laravel::http::middleware::Throttle;

route.middleware(Authenticate).group(|route| {
    route.get("/confirm-password", password::show);

    route
        .post("/confirm-password", password::confirm)
        .middleware(Throttle::per_minute(5));
});

route
    .get("/settings/security", security::show)
    .middleware(RequirePassword::default());
```

`RequirePassword` sends guests to the login page. If a signed-in user hasn't confirmed their password in the last three hours, Laravel redirects them to the handler marked `#[laravel::auth::page(confirm_password)]`. Requests expecting JSON receive a `423` response instead.

In `src/http/handlers/password.rs`, display a form with a `password` field. When the user submits it, call `confirm_password` and redirect them to the page they originally requested:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::handlers::dashboard;
use crate::models::User;

#[laravel::auth::page(confirm_password)]
pub async fn show() -> Page {
    inertia::render("Auth/ConfirmPassword", props! {})
}

#[laravel::input]
#[validate(authenticated)]
pub struct ConfirmPassword {
    #[validate(required)]
    password: Password,
}

pub async fn confirm(
    auth: Auth<User>,
    form: Valid<ConfirmPassword>,
) -> laravel::Result<Redirect> {
    auth.confirm_password(&form.password).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

If the password is incorrect, Laravel returns a validation error on `password`; otherwise, it remembers the confirmation in the session. To require confirmation more often than the default three hours, pass a duration such as `RequirePassword::within(15.minutes())`.

If the confirmation expires while a user is filling out a form, `Redirect::intended` sends them back to the form when the browser includes a `Referer` from your site, or falls back to the route you provide. Laravel doesn't replay the original form submission, so the user will need to submit the form again.

In a test, chain `password_confirmed` onto `acting_as` to visit a protected route without submitting the confirmation form first:

```rust
app.get("/settings/security")
    .acting_as(&user)
    .password_confirmed()
    .await
    .assert_ok();
```

<a name="changing-a-password"></a>
## Changing a password

To change the logged-in user's password, call `update_password`. It hashes the password, stores the hash, and keeps the current device logged in. Ask for the current password too, so someone who finds the user's laptop unlocked can't take over the account:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct UpdatePassword {
    #[validate(required, current_password)]
    current_password: Password,
    #[validate(required, password, confirmed)]
    password: Password,
}

pub async fn update(
    auth: Auth<User>,
    Valid(form): Valid<UpdatePassword>,
) -> laravel::Result<Redirect> {
    auth.update_password(&form.password).await?;

    Ok(Redirect::back().with("status", "Password updated."))
}
```

Changing a password logs the user out of every other session and "remember me" cookie, including any an attacker is using. This happens whenever the stored hash changes, even when you store it another way (for instance, from a console command).

<a name="request-guards"></a>
## Stateless authentication

For most mobile apps and integrations, [personal access tokens](api-authentication.md) are all you need. If your application already issues its own credentials, you may implement `RequestGuard` on a [service](container.md). Its `user` method inspects the incoming `Request` and returns the matching user, or `None` if the request cannot be authenticated.

Store a hash of each API token rather than the plaintext token so a database leak does not expose live credentials. Suppose your `users` table has an `api_token` column holding a SHA-256 hash computed with the [`sha2`](https://docs.rs/sha2) and [`hex`](https://docs.rs/hex) crates, installed with `cargo add sha2 hex`. This guard, in `src/http/guards.rs`, reads the bearer token from the `Authorization: Bearer` header:

```rust
use laravel::auth::RequestGuard;
use laravel::container::singleton;
use laravel::prelude::*;
use sha2::{Digest, Sha256};

use crate::models::User;

#[singleton]
pub struct ApiTokens;

impl RequestGuard for ApiTokens {
    type User = User;

    async fn user(&self, request: &mut Request) -> laravel::Result<Option<User>> {
        let Some(token) = request.bearer_token() else {
            return Ok(None);
        };

        let hash = hex::encode(Sha256::digest(token));

        User::first_where(User::api_token.eq(hash)).await
    }
}
```

To protect routes with the guard, use `Authenticate::via`, which runs the guard for each request:

```rust
use laravel::auth::Authenticate;

route.middleware(Authenticate::via::<ApiTokens>()).group(|route| {
    route.get("/me", users::me);
});
```

If the guard returns `Ok(None)`, Laravel tries any fallback guards. By default, guests receive a `401` response for JSON requests or a redirect to the login page for browser requests. To send a bearer challenge instead, return `Err(laravel::abort(401).with_header("WWW-Authenticate", "Bearer"))`. An error stops authentication even if the route allows guests or has another guard.

If your guard verifies additional credential data, such as an API key record or token claims, you may attach it to the request with `request.extensions_mut().insert(...)` before returning `Ok(Some(user))` so handlers and later middleware can read it. Only attach data after you authenticate the user, since a fallback guard may authenticate someone else.

Once the guard authenticates the request, `Authenticated<User>`, `Auth<User>`, and `request.user()` resolve to that user:

```rust
use laravel::prelude::*;

pub async fn me(Authenticated(user): Authenticated<User>) -> Json<User> {
    Json(user)
}
```

A request guard works without a session. When a custom guard authenticates a stateless request, `login`, `attempt`, `logout`, `logout_current_device`, and `update_password` return a server error. Laravel's built-in [personal access tokens](api-authentication.md) also let users change their password without a session.

<a name="fallback-guards"></a>
### Fallback guards

To accept more than one request guard on the same route, chain `.or::<G>()`. Laravel tries the guards in order and uses the first user found:

```rust
route
    .get("/items", items::index)
    .middleware(Authenticate::via::<ApiTokens>().or::<DeviceTokens>());
```

To fall back to the session guard when no request guard matches, chain `.or_session()`. Because session fallback reads the session, use it on routes that have one, such as routes in the `web` group or `api` routes with `EncryptCookies` and `StartSession`. Note that on `web` routes, `PreventRequestForgery` runs before route middleware, so state-changing (`POST`, `PUT`, `PATCH`, `DELETE`) requests from non-browser token clients need CSRF handling or a separate stateless `api` route:

```rust
route
    .get("/me", users::me)
    .middleware(Authenticate::via::<ApiTokens>().or_session());
```

<a name="optional-authentication"></a>
### Optional authentication

To allow guests through on a public route that tailors its response when a credential is present, chain `.optional()`. On stateless routes, `Option<Authenticated<User>>` extracts `None` and `Auth<User>::user()` returns `Ok(None)` for guests instead of failing for lack of a session. Without `.or_session()`, `.optional()` ignores session cookies even on `web` routes; chain `.or_session().optional()` (in either order) to try the request guard, then the session guard, and still allow guests:

```rust
// Bearer token or guest (stateless API route)...
route
    .get("/posts", posts::index)
    .middleware(Authenticate::via::<ApiTokens>().optional());

// Bearer token, browser session, or guest (web route)...
route
    .get("/feed", feed::index)
    .middleware(Authenticate::via::<ApiTokens>().or_session().optional());
```

<a name="events"></a>
## Events

You may want to record when a user logs in or notify them when they reset their password. Laravel provides the following [events](events.md) in `laravel::auth::events`. For events that carry a user, replace `U` with your user type, such as `LoggedIn<User>`:

| Event | Dispatched when |
| --- | --- |
| `AttemptingLogin` | `attempt` is about to check the credentials. |
| `CredentialsValidated<U>` | `attempt` or `validate` finds the credentials valid, before the user is logged in. |
| `CurrentDeviceLoggedOut<U>` | `logout_current_device` logs a user out, or a session stops logging its user in because they changed their password elsewhere. |
| `EmailVerified<U>` | `EmailVerification::verify` verifies a previously unverified address. |
| `LoggedIn<U>` | `login` or `attempt` logs a user in, or a "remember me" cookie logs them back in. |
| `LoggedOut<U>` | `logout` logs a user out. |
| `LoginFailed<U>` | `attempt` fails because the credentials are wrong. |
| `LoginThrottled` | A password check exceeds the login limit. |
| `OtherDevicesLoggedOut<U>` | `logout_other_devices` or `update_password` signs the user out on other devices. |
| `PasswordReset<U>` | `Passwords::reset` resets a password using a valid token. |
| `PasswordResetLinkSent<U>` | Laravel queues the reset email or your custom sender succeeds. |
| `PasswordUpdated<U>` | `update_password` changes the password. |
| `RecoveryCodesGenerated<U>` | Laravel generates recovery codes during setup or replaces the set. |
| `RecoveryCodeUsed<U>` | A recovery code completes a login. `remaining` tells you how many codes are left. |
| `Registered<U>` | Your registration handler dispatches this event after creating an account. |
| `TwoFactorChallenged<U>` | A login requires a second factor. |
| `TwoFactorDisabled<U>` | The user removes their authenticator. |
| `TwoFactorEnabled<U>` | The user confirms two-factor setup. |
| `TwoFactorFailed<U>` | Laravel rejects an invalid or already used code during login. |
| `TwoFactorThrottled<U>` | The user exceeds the code attempt limit during login or setup. |
| `UserAuthenticated<U>` | A request loads its user from a session or personal access token, or `login` or `attempt` logs a user in. |

For example, if you've added a `last_login_at` column to your `users` table and `User` model, you may define a [listener](events.md#defining-listeners) in `src/listeners/` to update it each time a user logs in:

```rust
use laravel::auth::events::LoggedIn;
use laravel::event::{Event, listener};
use laravel::model::update;

use crate::models::User;

#[listener]
pub async fn record_last_login(event: Event<LoggedIn<User>>) -> laravel::Result<()> {
    let mut user = event.user.clone();

    update!(user { last_login_at: laravel::now() }).await?;

    Ok(())
}
```

<a name="dispatching-the-registered-event"></a>
### Dispatching the `Registered` event

Your application decides when a user has registered. In your [sign-up handler](#logging-in-a-user-you-already-have), dispatch `Registered` after creating the user and before calling `login`. Unlike events Laravel dispatches during authentication, errors from listeners on events you [dispatch yourself](events.md) are returned to your handler:

```rust
use laravel::auth::events::Registered;

laravel::event::dispatch(Registered { user: user.clone() }).await?;
```

<a name="event-payloads-and-listener-behavior"></a>
### Event payloads and listener behavior

For login and security audit listeners, several events carry additional fields alongside the user:

- `LoggedIn` includes `event.remember`, which is `true` both when a user checks "remember me" at login and when a remember cookie signs them back in. To tell those cases apart, check [`via_remember`](#remembering-users) on the request. When a user has [two-factor authentication](two-factor-authentication.md) enabled, `CredentialsValidated` fires after their password matches, so wait for `LoggedIn` before recording a completed sign-in.
- `AttemptingLogin`, `LoginFailed`, and `LoginThrottled` include `event.login` (the email address or username submitted, never the password). `LoginFailed` also includes `event.user` (`None` if no matching user was found), and a throttled attempt fires `LoginThrottled` with `event.ip` and `event.retry_after` instead of `AttemptingLogin` and `LoginFailed`.
- `TwoFactorThrottled` includes `event.user` and `event.retry_after`, which tells you how long the user must wait before trying again. Laravel doesn't check the code or dispatch `TwoFactorFailed` when it throttles an attempt.

Laravel [reports](errors.md#reporting-errors) listener errors without interrupting authentication, even when listeners run [after a transaction commits](events.md#database-transactions), and discards pending events if the transaction rolls back. Authenticating a user with a [request guard](#request-guards) or `acting_as` in a test doesn't dispatch login events.

<a name="testing"></a>
## Testing

To send a test request as a logged-in user, use `acting_as`:

```rust
use app::models::User;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_dashboard_greets_the_user(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/dashboard")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_see(&format!("Hello, {}", user.name));

    Ok(())
}
```

`acting_as` works on routes that a [request guard](#request-guards) protects too, without running the guard.

To test logging in itself, create a user with a factory and post their credentials to your login route:

```rust
use app::models::User;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_log_in(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password: "password" }).await?;

    let response = app
        .post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await;

    response
        .assert_redirect_to("/dashboard")
        .assert_authenticated_as(&user);

    app.get("/dashboard")
        .with_cookies_from(&response)
        .await
        .assert_ok();

    Ok(())
}
```

`assert_authenticated` verifies that a user is signed into the session, `assert_authenticated_as(&user)` verifies which user is signed in, and `assert_guest` confirms that no user is authenticated (for example, after submitting an invalid password). Passing `with_cookies_from(&response)` carries the response's session cookie into the next request.

To test a route protected by [`RequirePassword`](#password-confirmation) without submitting the confirmation form first, chain `password_confirmed` onto `acting_as`:

```rust
#[laravel::test]
async fn users_can_view_security_settings(
    app: Application,
) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/settings/security")
        .acting_as(&user)
        .password_confirmed()
        .await
        .assert_ok();

    Ok(())
}
```
