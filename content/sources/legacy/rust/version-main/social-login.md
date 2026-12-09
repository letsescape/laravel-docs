# Social Login

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Google](#google)
    - [GitHub](#github)
    - [Microsoft](#microsoft)
- [Preparing your users table](#preparing-your-users-table)
- [Authentication](#authentication)
    - [Routing](#routing)
    - [Logging the user in](#logging-the-user-in)
    - [Linking existing accounts](#linking-existing-accounts)
    - [When the user cancels](#when-the-user-cancels)
    - [Access scopes and optional parameters](#access-scopes-and-optional-parameters)
- [Retrieving user details](#retrieving-user-details)
    - [Restricting logins to your organization](#restricting-logins-to-your-organization)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Someone trying your application for the first time may not want to make up yet another password. A **Continue with Google** button lets them sign up with an account they already have, and log back in later with one click. The `laravel::auth::social` module lets your users log in with their Google, GitHub, or Microsoft accounts. It sends the user to the provider, checks the response that comes back, and gives you the user's ID, name, and email address. You decide what to store, then log the user in with [`Auth`](authentication.md#logging-in-a-user-you-already-have), as you would after any other login.

Social login keeps each login's state in the [session](session.md), so put its routes in the `web` group.

<a name="configuration"></a>
## Configuration

Before your users can log in with a provider, create an OAuth application in that provider's developer console. The console gives you a client ID and a client secret, which you add to your `.env` file. Add only the providers your application offers:

```ini
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
```

When you create the application, the console also asks for a callback URL. That's where the provider sends the user after they approve your application. Laravel expects `/auth/{provider}/callback` on your application's URL, such as `https://example.com/auth/google/callback`. For local development, register `http://localhost:8000/auth/google/callback` too.

To use another callback URL, set `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI`, or `MICROSOFT_REDIRECT_URI` to the URL you registered with the provider, and give your [callback route](#routing) the same path. A path on its own is relative to your application's URL:

```ini
GOOGLE_REDIRECT_URI=/login/google/callback
```

<a name="google"></a>
### Google

In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**, and add your callback URL under **Authorized redirect URIs**.

<a name="github"></a>
### GitHub

In your GitHub settings, open **Developer settings**, then **OAuth Apps**, and create a new application. Its **Authorization callback URL** is your callback URL.

<a name="microsoft"></a>
### Microsoft

In the Microsoft Entra admin center, open **App registrations** and register a new application. Add your callback URL as a **Web** redirect URI, then create a client secret under **Certificates & secrets**.

The **Supported account types** you pick must match `MICROSOFT_TENANT`:

| `MICROSOFT_TENANT` | Who can log in |
| --- | --- |
| `common` | Anyone with a work, school, or personal Microsoft account. The default |
| `organizations` | Anyone with a work or school account |
| `consumers` | Anyone with a personal Microsoft account |
| A tenant ID | Only people in that one organization |

Under **Token configuration**, add the `xms_edov` optional claim to the ID token. The claim tells Laravel whether a work or school account's email address belongs to the person logging in. Without it, Laravel reports those addresses as unverified, and your application can't [link the accounts](#linking-existing-accounts) to existing users. Personal Microsoft accounts don't need the claim.

<a name="preparing-your-users-table"></a>
## Preparing your users table

Your users table needs to record which provider account belongs to each user, so add `provider` and `provider_id` columns. Users who sign up through a provider have no password, so make the `password` column nullable too. This migration changes the skeleton's `users` table:

```rust
// database/migrations/2026_11_06_120000_add_social_login_to_users_table.rs
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("users", |table| {
            table.string("password").nullable().change();
            table.string("provider").nullable();
            table.string("provider_id").nullable();

            table.unique(["provider", "provider_id"]);
        })
        .await
}
```

Then add the fields to your `User` model, and make its password an `Option`. A `Provider` field stores `google`, `github`, or `microsoft`:

```rust
// src/models/user.rs
use laravel::auth::social::Provider;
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
    pub password: Option<PasswordHash>,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    pub provider: Option<Provider>,
    pub provider_id: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
```

Your login form keeps working for users who have a password. A user who signed up through a provider can't log in through the form until they set a password with a [password reset](passwords.md).

<a name="authentication"></a>
## Authentication

<a name="routing"></a>
### Routing

To log users in with a provider, you need two routes: one that sends the user to the provider, and one that receives them when they come back. A `{provider}` parameter lets one pair of routes serve every provider. Add them to `src/routes/web.rs` in a [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) group, with your other guest-only pages:

```rust
use laravel::auth::RedirectIfAuthenticated;
use laravel::prelude::*;

use crate::http::handlers::social;

pub fn routes(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/auth/{provider}/redirect", social::redirect);
        route.get("/auth/{provider}/callback", social::callback);
    });
}
```

The redirect handler passes the provider to `social::redirect`, which sends the user to the provider's login page:

```rust
// src/http/handlers/social.rs
use laravel::auth::social::{self, Provider};
use laravel::prelude::*;

pub async fn redirect(Params(provider): Params<Provider>) -> laravel::Result<Redirect> {
    social::redirect(provider)
}
```

`Params<Provider>` accepts `google`, `github`, and `microsoft`, so a request for any other provider gets a `404`. A provider whose client ID and secret you haven't set gets a `404` too, and a warning in your log names the variables to set.

Link to the redirect route from your login page. Inertia's `<Link>` works as well as a plain `<a>` tag. For a `<Link>` visit, `social::redirect` tells Inertia to leave your application with a full page load, since a background request can't follow the redirect to the provider:

```tsx
import { Link } from "@inertiajs/react";

<Link href="/auth/google/redirect">Continue with Google</Link>
<Link href="/auth/microsoft/redirect">Continue with Microsoft</Link>
```

<a name="logging-the-user-in"></a>
### Logging the user in

When the user approves your application, the provider sends them back to your callback route. There, `social::user` checks that the callback belongs to a login this user's session started, then asks the provider who the user is. This callback handler, in the same file, creates the user's account on their first visit and logs them in:

```rust
use laravel::auth::Auth;
use laravel::auth::social::{self, Provider};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::http::handlers::{dashboard, login};
use crate::models::User;

pub async fn callback(Params(provider): Params<Provider>, auth: Auth<User>) -> laravel::Result<Redirect> {
    let profile = social::user(provider).await?;

    let Some(user) = find_or_create_user(&profile).await? else {
        return Ok(Redirect::route(login::show, ()).with("status", "We couldn't confirm your email address."));
    };

    auth.login(&user).remember(true).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}

async fn find_or_create_user(profile: &social::User) -> laravel::Result<Option<User>> {
    let linked = User::first_where(User::provider.eq(profile.provider) & User::provider_id.eq(&profile.id)).await?;

    if linked.is_some() {
        return Ok(linked);
    }

    let Some(email) = profile.verified_email() else {
        return Ok(None);
    };

    if let Some(mut user) = User::first_where(User::email.eq(email)).await? {
        if user.email_verified_at.is_none() {
            update!(user { password: None, email_verified_at: laravel::now() }).await?;
        }

        if user.provider.is_none() {
            update!(user { provider: profile.provider, provider_id: &profile.id }).await?;
        }

        return Ok(Some(user));
    }

    let user = create!(User {
        name: profile.name.as_deref().unwrap_or(email),
        email,
        email_verified_at: laravel::now(),
        provider: profile.provider,
        provider_id: &profile.id,
    })
    .await?;

    Ok(Some(user))
}
```

The handler finds a returning user by their ID at the provider, which stays the same when they change their email address there. Always look users up by `profile.provider` and `profile.id` first, and never by email alone.

The provider confirmed the new user's email address, so the handler marks it verified, and the user doesn't get a [verification email](verification.md). When the provider sends no verified address, the handler sends the user back to the login page with a message instead.

<a name="linking-existing-accounts"></a>
### Linking existing accounts

Someone who signed up with a password may later click **Continue with Google**. The handler above finds their account by email address, links it to their Google account, and logs them in.

Before it links an account whose email address your application never verified, the handler removes the account's password. Without that step, an attacker could sign up with someone else's address and a password of their choosing, wait for the address's owner to log in with Google, and then log in to the owner's account with that password. Removing the password also logs out every session and remember cookie made with it. The provider just proved who owns the address, so the handler marks it verified. If the owner wants a password, they can set one with a [password reset](passwords.md).

Only link accounts by an email address that `verified_email` returns. It returns the address only when the provider confirmed that the user controls it. An unverified address could be anyone's. For example, the administrator of any Microsoft organization can give one of their accounts your user's email address. Linking by that address would let them log in as your user.

When you need the address for something else, such as a contact address, read `profile.email`. It holds the address even when the provider didn't verify it, and its `verified` field says whether the provider did.

<a name="when-the-user-cancels"></a>
### When the user cancels

When the user declines on the provider's consent screen, `social::user` returns `social::Error::Denied`. Returned with `?`, it responds with a `403`. Most applications send the user back to the login page instead, by replacing the first line of the callback handler with a `match`:

```rust
let profile = match social::user(provider).await {
    Ok(profile) => profile,
    Err(social::Error::Denied) => return Ok(Redirect::route(login::show, ())),
    Err(error) => return Err(error.into()),
};
```

You may return the other errors with `?`. `Error::InvalidState`, a `403`, means the callback doesn't belong to a login from this session, such as when someone opens an old callback URL again. `Error::Provider`, a `502`, means the provider failed or sent a response that Laravel doesn't trust. Laravel reports it, so you'll find the reason in your logs.

<a name="access-scopes-and-optional-parameters"></a>
### Access scopes and optional parameters

Each provider asks for the user's profile and email address by default. To ask for more, such as access to the user's GitHub repositories, start with `social::provider` and add scopes before redirecting. The scopes add to the defaults:

```rust
use laravel::auth::social::{self, Provider};
use laravel::prelude::*;

pub async fn connect_github() -> laravel::Result<Redirect> {
    social::provider(Provider::GitHub).scopes(["repo"]).redirect()
}
```

Some providers accept other parameters on the redirect. For example, `prompt=select_account` makes Google and Microsoft show their account chooser, even when the user is logged in to only one account:

```rust
social::provider(Provider::Google).with([("prompt", "select_account")]).redirect()
```

Social login sets `state`, `scope`, `redirect_uri`, and a few other parameters itself, and `with` panics if you pass one of them. Use `scopes` to ask for scopes.

<a name="retrieving-user-details"></a>
## Retrieving user details

`social::user` returns a `social::User`. These are its fields:

| Field | Type | What it holds |
| --- | --- | --- |
| `provider` | `Provider` | The provider the user logged in with |
| `id` | `String` | The user's ID at the provider. It never changes |
| `name` | `Option<String>` | The user's full name |
| `nickname` | `Option<String>` | The user's GitHub username. Google and Microsoft don't have one |
| `email` | `Option<Email>` | The email address, as `email.address`, and whether the provider verified it, as `email.verified` |
| `avatar` | `Option<String>` | The URL of the user's picture, from Google and GitHub |
| `token` | `Token` | The access token, for calling the provider's API on the user's behalf |
| `raw` | `serde_json::Value` | Everything the provider said about the user |

The token's `access` field is the token itself. `refresh` and `expires_at` are set when the provider sends them, and `scopes` lists the scopes the user granted. If you call the provider's API later, store the `Token` in an encrypted column, as [Lists and structs](encryption.md#encrypted-lists-and-structs) shows.

For anything else the provider sends, read `raw` in your callback. For Google and Microsoft, `raw` holds the claims of the user's ID token. For GitHub, it holds the response of GitHub's `/user` API, which includes the user's company:

```rust
let company = profile.raw["company"].as_str();
```

<a name="restricting-logins-to-your-organization"></a>
### Restricting logins to your organization

To let only your own organization's Microsoft accounts log in, set [`MICROSOFT_TENANT`](#microsoft) to your tenant ID. Microsoft then refuses everyone else.

Google needs a check in your callback handler, right after `social::user` returns the profile. Google Workspace accounts carry their domain in the `hd` claim, which personal accounts don't have:

```rust
laravel::abort_if(provider == Provider::Google && profile.raw["hd"] != "example.com", 403)?;
```

You may also pass `("hd", "example.com")` to [`with`](#access-scopes-and-optional-parameters), so Google's account chooser offers only your organization's accounts. Keep the check anyway, since anyone can remove the parameter from the URL.

<a name="testing"></a>
## Testing

Your tests shouldn't log in to Google. `social::fake()` replaces every provider for as long as you hold the handle it returns. While it does, `social::redirect` sends the user to a fake URL, and `social::user` returns the user you give it, without asking the provider or checking the session.

Build that user with `social::User::fake`, which takes the provider's ID for the user:

```rust
use laravel::auth::social::{self, Provider};
use laravel::testing::prelude::*;

#[laravel::test]
async fn people_can_sign_up_with_google(app: Application) {
    let social = social::fake().with(
        Provider::Google,
        social::User::fake("google-123").name("Taylor Otwell").verified_email("taylor@laravel.com"),
    );

    app.get("/auth/google/redirect").await.assert_redirect();

    social.assert_redirected(Provider::Google);

    let response = app.get("/auth/google/callback").await;

    response.assert_redirect_to("/dashboard");

    app.get("/dashboard").with_cookies_from(&response).await.assert_ok();

    app.assert_database_has("users", json!({ "email": "taylor@laravel.com", "provider_id": "google-123" }))
        .await;
}
```

A fake user's `raw` is `null`, so code that reads it, such as the [`hd` check](#restricting-logins-to-your-organization), finds no claims and refuses the user. Give the fake user the claims the provider would send with `raw`:

```rust
let _social = social::fake().with(
    Provider::Google,
    social::User::fake("google-123")
        .verified_email("taylor@example.com")
        .raw(json!({ "hd": "example.com" })),
);
```

To test a user who arrives with an unverified email address, use `unverified_email` instead of `verified_email`. To test a user who cancels, use `denied`. This test expects the callback from [When the user cancels](#when-the-user-cancels), which sends them back to the login page:

```rust
let _social = social::fake().denied(Provider::Microsoft);

app.get("/auth/microsoft/callback").await.assert_redirect_to("/login");
```
