# Authentication

- [Introduction](#introduction)
- [Setting up](#setting-up)
    - [Your user type](#your-user-type)
    - [Registering the session guard](#registering-a-guard)
    - [Marking pages](#marking-pages)
- [Logging users in](#logging-users-in)
    - [Attempting a login](#attempting-a-login)
    - [Remembering users](#remembering-users)
    - [Logging in a user you already have](#logging-in-a-user-you-already-have)
    - [Handling a failed login yourself](#handling-a-failed-login-yourself)
- [Retrieving the logged-in user](#retrieving-the-logged-in-user)
- [Protecting routes](#protecting-routes)
    - [Redirecting guests](#redirecting-guests)
    - [Pages for guests only](#pages-for-guests-only)
- [Logging out](#logging-out)
    - [Logging out other devices](#logging-out-other-devices)
- [Changing a password](#changing-a-password)
- [Choosing who can log in](#writing-your-own-provider)
- [Authenticating requests without a session](#request-guards)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Most web applications let their users log in, and keep some pages, such as a dashboard or account settings, for logged-in users. Laravel checks passwords, keeps users logged in with the [session](session.md) and a "remember me" cookie, [resets forgotten passwords](passwords.md), and [verifies email addresses](verification.md). Your application provides the pages and forms. To let users log in with Google, GitHub, or Microsoft, see [Social login](social-login.md).

Laravel finds the user for each request with a guard and a provider. The guard reads who sent the request, and the provider loads that user, usually from your `users` table. The session guard reads the session, so it works on routes in the `web` group. For API clients that send a token instead, you write a [request guard](#request-guards).

Once you know who the user is, [authorization](authorization.md) decides what they may do.

<a name="setting-up"></a>
## Setting up

The skeleton already sets up authentication, with a `User` model, a migration for the `users` table, and the session guard. The sections below explain each one, in case you need to change them, such as to log users in by username.

<a name="your-user-type"></a>
### Your user type

Your user is a [model](models.md) that derives `Authenticatable`. The derive reads the user's ID, password hash, and remember token from the `id`, `password`, and `remember_token` fields. The skeleton's `User`, in `src/models/user.rs`, looks like this:

```rust
use laravel::auth::{Authenticatable, RememberToken};
use laravel::hash::PasswordHash;
use laravel::model::model;
use laravel::time::Timestamp;

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: i64,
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

Neither `PasswordHash` nor `RememberToken` implements `Serialize`, so `User` compiles only once you skip both fields. That way, the hash and the token never reach a page or a JSON response.

Users log in with their email address. To log them in by another column, such as a username, mark its field with `#[auth(username)]`.

The `users` table needs a `password` column and a nullable `remember_token` column. The skeleton's migration creates them:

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
<a name="your-user-provider"></a>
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

`model::Users` looks up the user by the email address they log in with. To stop some users from logging in, such as suspended accounts, write a [provider of your own](#writing-your-own-provider) instead.

An application has one session guard, for one user type. For roles, such as administrators, store the role on your `User` and check it in a [policy](authorization.md).

<a name="marking-pages"></a>
### Marking pages

Laravel needs to know where a few of your pages are. When a guest visits a protected page, it redirects them to your login page, and its password reset emails link to your reset form. Mark the handler for each of these pages with `#[laravel::auth::page(..)]`:

```rust
use laravel::inertia::{self, props};

#[laravel::auth::page(login)]
pub async fn show_login() -> laravel::Result<inertia::Response> {
    inertia::render("auth/Login", props! {})
}
```

The attribute doesn't change the handler, so you route it and link to it as usual. Mark only the pages your application has:

| Attribute | Page | Who sends users there |
| --- | --- | --- |
| `#[laravel::auth::page(login)]` | The login page | [`Authenticate`](#redirecting-guests), for guests |
| `#[laravel::auth::page(home)]` | The logged-in user's home, such as a dashboard | [`RedirectIfAuthenticated`](#pages-for-guests-only), for logged-in users |
| `#[laravel::auth::page(reset_password)]` | The form that sets a new password | The link in [password reset emails](passwords.md#sending-reset-links) |
| `#[laravel::auth::page(verification_notice)]` | The page that asks the user to verify their email | [`EnsureEmailIsVerified`](verification.md#requiring-a-verified-email), for users who haven't |
| `#[laravel::auth::page(verify_email)]` | The handler that verifies the email | The link in [verification emails](verification.md#sending-verification-links) |

Route every page you mark. If a marked handler has no route, or its route lacks a parameter that its links need, the application refuses to serve requests with an error that names the attribute. Console commands such as `migrate` still run.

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
use laravel::validation::Valid;

#[laravel::form]
#[validate(anyone)]
pub struct Login {
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
    #[serde(default)]
    remember: bool,
}

pub async fn login(auth: Auth<User>, Valid(form): Valid<Login>) -> laravel::Result<Redirect> {
    auth.attempt(&form.email, &form.password).remember(form.remember).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

When the email or password is wrong, `attempt` returns a [validation](validation.md) error. The browser goes back to the form with "These credentials do not match our records." on the `email` field, and a JSON client gets a `422`. If `User` marks a field `#[auth(username)]`, the error goes on that field instead, so give the form field the same name.

On success, `attempt` gives the session a new ID, stores the user in it, and returns the user. `Redirect::intended` sends the user to the page they tried to visit before [`Authenticate`](#redirecting-guests) sent them to log in, or else to the route you give it.

When you raise `BCRYPT_ROUNDS`, `attempt` also replaces the user's hash with one made with the new rounds, as [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed) describes.

> [!NOTE]
> Throttle your login route, so an attacker can't try thousands of passwords a minute. [Rate limiting](rate-limiting.md#counting-only-some-attempts) shows a login handler that allows 5 failed attempts a minute.

<a name="remembering-users"></a>
### Remembering users

Many applications show a "remember me" checkbox on their login form. Pass its value to `remember`, as the handler above does. A remembered user gets an encrypted cookie that lasts 400 days. After their session ends, the cookie logs them in again on their next visit.

<a name="logging-in-a-user-you-already-have"></a>
### Logging in a user you already have

To log in a user without checking a password, such as one who just signed up, pass them to `login`:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(anyone)]
pub struct SignUp {
    #[validate(required, max_length = 255)]
    name: String,
    #[validate(required, email)]
    email: String,
    #[validate(required, min_length = 8, confirmed)]
    password: Password,
}

pub async fn sign_up(auth: Auth<User>, Valid(form): Valid<SignUp>) -> laravel::Result<Redirect> {
    let user = create!(User { name: &form.name, email: &form.email, password: &form.password }).await?;

    auth.login(&user).await?;

    Ok(Redirect::route(dashboard::show, ()))
}
```

`create!` hashes the password for you, so the plain text never reaches your database. `login` also takes `.remember(true)`.

<a name="handling-a-failed-login-yourself"></a>
### Handling a failed login yourself

`attempt` calls `validate`, then `login`. To decide what a failed login does, call them yourself. `validate` returns the user whose email and password match, without logging them in, or `None`.

Say your `users` table has a nullable `suspended_at` column. This handler, for the `Login` form [above](#attempting-a-login), logs failed attempts and tells suspended users why they can't log in:

```rust
use laravel::auth::Auth;
use laravel::prelude::*;
use laravel::validation::{Valid, invalid};

pub async fn login(auth: Auth<User>, Valid(form): Valid<Login>) -> laravel::Result<Redirect> {
    let Some(user) = auth.validate(&form.email, &form.password).await? else {
        tracing::info!(email = form.email, "failed login");

        invalid!(email => "These credentials do not match our records.");
    };

    if user.suspended_at.is_some() {
        invalid!(email => "This account has been suspended.");
    }

    auth.login(&user).remember(form.remember).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

<a name="retrieving-the-logged-in-user"></a>
## Retrieving the logged-in user

For a page that only logged-in users see, take an `Authenticated<User>` argument. It derefs to your `User`:

```rust
use laravel::auth::Authenticated;
use laravel::inertia::{self, props};

pub async fn show(user: Authenticated<User>) -> laravel::Result<inertia::Response> {
    inertia::render("Dashboard", props! { "name" => &user.name })
}
```

A guest gets the same response that the [`Authenticate`](#redirecting-guests) middleware gives guests, and the handler doesn't run.

For a page that guests see too, call `user` on `Auth<User>`. It returns the logged-in user, or `None` for a guest:

```rust
use laravel::auth::Auth;
use laravel::inertia::{self, props};

pub async fn home(auth: Auth<User>) -> laravel::Result<inertia::Response> {
    let name = auth.user().await?.map(|user| user.name);

    inertia::render("Home", props! { "name" => name })
}
```

`Auth` also has `check`, which returns whether a user is logged in, and `id`, which returns the user's ID. `Auth` works wherever extractors do, such as in [middleware](middleware.md).

Where you have a `Request` but no extractors, such as in your Inertia middleware's [`share`](inertia.md#shared-data), call `request.user()` and name the user type:

```rust
async fn share(&self, request: &Request) -> laravel::Result<Props> {
    let user: Option<User> = request.user().await?;

    Ok(props! { user => user })
}
```

Laravel loads the user once per request, so `Auth`, `Authenticated`, and `request.user()` all return the same user.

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

`Authenticate` sends a guest to the [login page](#marking-pages). If the guest was visiting a page with `GET`, the session remembers it, so `Redirect::intended` can send them there once they log in. A request that expects JSON, or an application without a login page, gets a `401` instead.

<a name="pages-for-guests-only"></a>
### Pages for guests only

The `RedirectIfAuthenticated` middleware sends logged-in users to the [home page](#marking-pages), or else to `/`. Use it for pages that only guests need, such as the login page:

```rust
use laravel::auth::RedirectIfAuthenticated;

route.middleware(RedirectIfAuthenticated).group(|route| {
    route.get("/login", auth::show_login);
    route.post("/login", auth::login);
});
```

<a name="logging-out"></a>
## Logging out

To log the user out, call `logout`. It removes the session's data, gives the session a new ID and CSRF token, and logs out the user's "remember me" cookies on every device:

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

Without Inertia, leave out the `Inertia` argument and the `clear_history` call.

<a name="logging-out-other-devices"></a>
### Logging out other devices

A user who stayed logged in on a shared computer may want to log out there from their own device. To log the user out on their other devices and keep this one logged in, ask for their password and pass it to `update_password`. Hashing the same password again gives a new hash, and when the hash changes, every other session and "remember me" cookie stops working:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(authenticated)]
pub struct LogoutOtherDevices {
    #[validate(required, current_password)]
    password: Password,
}

pub async fn logout_other_devices(auth: Auth<User>, Valid(form): Valid<LogoutOtherDevices>) -> laravel::Result<Redirect> {
    auth.update_password(&form.password).await?;

    Ok(Redirect::back().with("status", "You're logged out on your other devices."))
}
```

The [`current_password`](validation.md#current-password) rule rejects the form when the field doesn't match the logged-in user's password.

<a name="passwords"></a>
<a name="changing-a-password"></a>
## Changing a password

To change the logged-in user's password, call `update_password`. It hashes the password, stores the hash, and keeps the current device logged in. Ask for the current password too, so someone who finds the user's laptop unlocked can't take over the account:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(authenticated)]
pub struct UpdatePassword {
    #[validate(required, current_password)]
    current_password: Password,
    #[validate(required, min_length = 8, confirmed)]
    password: Password,
}

pub async fn update(auth: Auth<User>, Valid(form): Valid<UpdatePassword>) -> laravel::Result<Redirect> {
    auth.update_password(&form.password).await?;

    Ok(Redirect::back().with("status", "Password updated."))
}
```

Changing a password logs the user out of every other session and "remember me" cookie, including any an attacker is using. This happens whenever the stored hash changes, even when you store it another way, such as from a console command.

Declare password fields as `laravel::hash::Password`, not `String`. A `Password` keeps the plain text out of your logs, and fails validation on the field when a password is too long to hash, as [Hashing](hashing.md#password-length) describes.

<a name="writing-your-own-provider"></a>
## Choosing who can log in

To stop some users from logging in, such as suspended accounts, implement `UserProvider` for a [service](container.md) of your own, and register the session guard with it.

The provider has two queries. `find_for_login` finds the user who logs in with an email. `find` loads the logged-in user on every later request, from the ID in the session or the "remember me" cookie. Leave a user out of `find_for_login` to keep them from logging in. Leave them out of `find` too, to log them out if they're already logged in.

Say your `users` table has a nullable `suspended_at` column. This provider, in `src/models/users.rs`, leaves suspended users out of both queries:

```rust
use laravel::auth::UserProvider;
use laravel::container::Service;
use laravel::hash::PasswordHash;
use laravel::model::update;

use crate::models::User;

#[derive(Service)]
pub struct Users;

impl UserProvider for Users {
    type User = User;

    async fn find(&self, id: &i64) -> laravel::Result<Option<User>> {
        User::first_where(User::id.eq(id) & User::suspended_at.is_null()).await
    }

    async fn find_for_login(&self, email: &str) -> laravel::Result<Option<User>> {
        User::first_where(User::email.eq(email) & User::suspended_at.is_null()).await
    }

    async fn update_password(&self, user: &User, password: &PasswordHash) -> laravel::Result<()> {
        let mut user = user.clone();

        update!(user { password }).await
    }

    async fn update_remember_token(&self, user: &User, token: &str) -> laravel::Result<()> {
        let mut user = user.clone();

        update!(user { remember_token: token }).quietly().await
    }
}
```

`update_remember_token` updates the user `quietly`, so logging in and out doesn't dispatch your model's `Updated` event. Then register the provider in `src/app.rs` in place of `model::Users`:

```rust
.with_auth(|auth, _| {
    auth.session::<Users>();
})
```

If your users [verify their email](verification.md#setting-up-verification), the provider also implements `mark_email_as_verified`, which sets `email_verified_at`:

```rust
async fn mark_email_as_verified(&self, user: &User) -> laravel::Result<()> {
    let mut user = user.clone();

    update!(user { email_verified_at: laravel::now() }).await
}
```

<a name="request-guards"></a>
## Authenticating requests without a session

An API client, such as a mobile app or another server, sends a token with each request instead of a session cookie. To authenticate those requests, implement `RequestGuard` for a [service](container.md). Its `user` method returns the user that the request's token belongs to, or `None`.

Store a hash of each token, not the token itself, so a leaked database doesn't leak working tokens. Say your `users` table has an `api_token` column that holds the token's SHA-256 hash, which you compute with the [`sha2`](https://docs.rs/sha2) and [`hex`](https://docs.rs/hex) crates. Add them with `cargo add sha2 hex`. This guard, in `src/http/guards.rs`, reads the token from the `Authorization: Bearer` header:

```rust
use laravel::auth::RequestGuard;
use laravel::container::Service;
use laravel::prelude::*;
use sha2::{Digest, Sha256};

use crate::models::User;

#[derive(Service)]
pub struct ApiTokens;

impl RequestGuard for ApiTokens {
    type User = User;

    async fn user(&self, request: &Request) -> laravel::Result<Option<User>> {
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

If the guard returns `None`, the request gets what `Authenticate` gives a guest: a `401` for a request that expects JSON, or else a redirect to the login page. Otherwise, `Authenticated<User>`, `Auth<User>`, and `request.user()` return the guard's user in your handlers:

```rust
use laravel::auth::Authenticated;
use laravel::prelude::*;

pub async fn me(Authenticated(user): Authenticated<User>) -> Json<User> {
    Json(user)
}
```

A request guard needs no session, so it works on routes in the `api` group. Because there's no session there, `login`, `attempt`, `logout`, and `update_password` return a server error on those routes.

<a name="testing"></a>
## Testing

To send a test request as a logged-in user, use `acting_as`:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_dashboard_greets_the_user(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    app.get("/dashboard")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_see("Hello, Taylor");

    Ok(())
}
```

`acting_as` works on routes that a [request guard](#request-guards) protects too, without running the guard.

To test logging in itself, create a user with a password, which `create!` hashes, and post to your login route:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_log_in(app: Application) -> laravel::Result<()> {
    create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    let response = app
        .post("/login")
        .form([("email", "taylor@laravel.com"), ("password", "password")])
        .await;

    response.assert_redirect_to("/dashboard");

    app.get("/dashboard").with_cookies_from(&response).await.assert_ok();

    Ok(())
}
```

`with_cookies_from` sends the response's cookies, and with them the session, on the next request.
