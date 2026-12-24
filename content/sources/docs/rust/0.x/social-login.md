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
    - [Dynamic client credentials](#dynamic-client-credentials)
- [Retrieving user details](#retrieving-user-details)
    - [Restricting logins to your organization](#restricting-logins-to-your-organization)
- [Adding providers](#adding-providers)
    - [Reading profiles from the provider's API](#reading-profiles-from-the-providers-api)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Letting users sign in with an existing Google, GitHub, or Microsoft account removes the friction of creating yet another password. You may also [add other providers](#adding-providers), such as GitLab, Discord, or your company's own OAuth server. The `laravel::auth::social` module handles the OAuth redirect, state verification, and profile lookup, returning the user's provider ID, name, and email address so your application can store whatever it needs and sign the user in with [`Auth`](authentication.md#logging-in-a-user-you-already-have).

Because social login stores OAuth state in the [session](session.md), register its routes in the `web` middleware group.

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

When you create the application, the console also asks for a callback URL. That's where the provider sends the user after they approve your application. Laravel expects `/auth/{provider}/callback` on your application's URL (for example, `https://example.com/auth/google/callback`). For local development, register `http://localhost:8000/auth/google/callback` too.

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

If your company runs GitHub Enterprise Server, create the OAuth app on that server instead and set `GITHUB_URL` to your server's address. Laravel will send users there to log in and read their profile from its `/api/v3` API:

```ini
GITHUB_URL=https://github.example.com
```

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

Under **Token configuration**, add the `xms_edov` optional claim to the ID token. This claim confirms that a work or school account's email address is verified by Microsoft; without it, Laravel treats those addresses as unverified and will not [link the accounts](#linking-existing-accounts) to existing users. Personal Microsoft accounts do not need this claim.

<a name="preparing-your-users-table"></a>
## Preparing your users table

Your `users` table needs `provider` and `provider_id` columns to store each user's linked social account, and a nullable `password` column for users who sign up without a password. This migration updates the default `users` table:

```rust
// database/migrations/2026_11_06_120000_add_social_login_to_users_table.rs
use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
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

Then add the fields to your `User` model, and make its password an `Option`. A `Provider` field stores the provider's name, like `google` or `github`:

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

`social::redirect` accepts `google`, `github`, `microsoft`, and the names of the [providers you add](#adding-providers). Any other name in the URL returns a `404`. A provider whose client ID and secret are not configured also returns `404` and logs a warning naming the missing environment variables.

Link to the redirect route from your login page. Inertia's `<Link>` works as well as a plain `<a>` tag. For a `<Link>` visit, `social::redirect` tells Inertia to leave your application with a full page load, since a background request can't follow the redirect to the provider:

```tsx
import { Link } from "@inertiajs/react";

<Link href="/auth/google/redirect">Continue with Google</Link>
<Link href="/auth/microsoft/redirect">Continue with Microsoft</Link>
```

<a name="logging-the-user-in"></a>
### Logging the user in

When the user approves your application, the provider redirects them back to your callback route. `social::user` verifies that the callback state matches the current session's login attempt and fetches the user's profile from the provider. This callback handler creates the account on first login and signs the user in:

```rust
use laravel::auth::Auth;
use laravel::auth::social::{self, Provider};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::http::handlers::{dashboard, login};
use crate::models::User;

pub async fn callback(
    Params(provider): Params<Provider>,
    auth: Auth<User>,
) -> laravel::Result<Redirect> {
    let profile = social::user(provider).await?;

    let Some(user) = find_or_create_user(&profile).await? else {
        return Ok(
            redirect!(login::show)
                .with("status", "We couldn't confirm your email address."),
        );
    };

    auth.login(&user).remember(true).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}

async fn find_or_create_user(profile: &social::User) -> laravel::Result<Option<User>> {
    let linked = User::first_where(
        User::provider.eq(&profile.provider) & User::provider_id.eq(&profile.id),
    )
    .await?;

    if linked.is_some() {
        return Ok(linked);
    }

    let Some(email) = profile.verified_email().map(str::to_lowercase) else {
        return Ok(None);
    };

    if let Some(mut user) = User::first_where(User::email.eq(&email)).await? {
        if user.email_verified_at.is_none() {
            update!(user { password: None, email_verified_at: laravel::now() }).await?;
        }

        if user.provider.is_none() {
            update!(user { provider: &profile.provider, provider_id: &profile.id }).await?;
        }

        return Ok(Some(user));
    }

    let user = create!(User {
        name: profile.name.as_deref().unwrap_or(&email),
        email: &email,
        email_verified_at: laravel::now(),
        provider: &profile.provider,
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

Before linking an account whose email address was never verified, the handler clears the account's password. Without that step, an attacker could register with someone else's email and a chosen password, wait for the real owner to sign in with Google, and then sign in using that password. Clearing the password also invalidates all existing sessions and remember cookies. Because the provider has verified ownership of the email address, the handler marks it verified; if the user later wants a password, they can set one via [password reset](passwords.md).

Only link accounts by an email address that `verified_email` returns. It returns the address only when the provider confirmed that the user controls it. An unverified address could be anyone's. For example, the administrator of any Microsoft organization can give one of their accounts your user's email address. Linking by that address would let them log in as your user.

When you need the email for display or contact purposes rather than account linking, read `profile.email`. It provides the address even when unverified, and `verified` indicates whether the provider confirmed ownership.

<a name="when-the-user-cancels"></a>
### When the user cancels

When a user declines on the provider's consent screen, `social::user` returns `social::Error::Denied`, which responds with `403` if propagated with `?`. To redirect the user back to the login page instead, match on the result in your callback handler:

```rust
let profile = match social::user(provider).await {
    Ok(profile) => profile,
    Err(social::Error::Denied) => return Ok(redirect!(login::show)),
    Err(error) => return Err(error.into()),
};
```

Propagate the remaining errors with `?`. `Error::InvalidState` returns a `403` when the callback state does not match a login started in this session (for instance, reopening an old callback URL). `Error::Provider` returns a `502` when the provider returns an error or an untrusted response, and Laravel logs the details automatically.

<a name="access-scopes-and-optional-parameters"></a>
### Access scopes and optional parameters

Each provider asks for the user's profile and email address by default. To ask for more, like access to the user's GitHub repositories, start with `social::provider` and add scopes before redirecting. The scopes add to the defaults:

```rust
use laravel::auth::social::{self, Provider};
use laravel::prelude::*;

pub async fn connect_github() -> laravel::Result<Redirect> {
    social::provider(Provider::GITHUB).scopes(["repo"]).redirect()
}
```

Some providers accept other parameters on the redirect. For example, `prompt=select_account` makes Google and Microsoft show their account chooser, even when the user is logged in to only one account:

```rust
social::provider(Provider::GOOGLE).with([("prompt", "select_account")]).redirect()
```

Social login sets `state`, `scope`, `redirect_uri`, and a few other parameters itself, and `with` panics if you pass one of them. Use `scopes` to ask for scopes.

<a name="dynamic-client-credentials"></a>
### Dynamic client credentials

By default, Laravel reads each provider's OAuth credentials from your `.env` file. If your application needs to load credentials dynamically at runtime (for example, in a multi-tenant app where each team stores its own OAuth client in the database), you may pass a `Credentials` struct to the `client` method on both the redirect and callback:

```rust
use laravel::auth::social::{self, Provider};
use laravel::config::social::Credentials;

let credentials = Credentials {
    client_id: team.google_client_id.clone(),
    client_secret: team.google_client_secret.clone(),
    redirect: Some(format!("/auth/google/callback?team={}", team.id)),
};

// Redirect...
social::provider(Provider::GOOGLE)
    .client(credentials)
    .redirect()

// Callback...
let profile = social::provider(Provider::GOOGLE)
    .client(credentials)
    .user()
    .await?;
```

When using `client`, Laravel ignores the provider's environment variables, so you may leave them unset. Make sure each callback URL you supply is registered with your OAuth provider.

<a name="retrieving-user-details"></a>
## Retrieving user details

`social::user` returns a `social::User` containing the profile fields returned by the provider:

| Field | Type | Description |
| --- | --- | --- |
| `provider` | `Provider` | The provider the user signed in with |
| `id` | `String` | The user's stable provider ID |
| `name` | `Option<String>` | The user's full name |
| `nickname` | `Option<String>` | The user's username, like their GitHub username (`None` for Google and Microsoft) |
| `email` | `Option<Email>` | The email address (`email.address`) and whether the provider verified it (`email.verified`) |
| `avatar` | `Option<String>` | The user's avatar URL (`None` for Microsoft) |
| `token` | `Token` | The OAuth access token for calling the provider's API on the user's behalf |
| `raw` | `serde_json::Value` | Raw claims or profile payload returned by the provider |

`Token` holds the OAuth credentials: `access` (`String`), `refresh` (`Option<String>`), `expires_at` (`Option<Timestamp>`), and `scopes` (`Vec<String>`). If you need to call the provider's API later, store the `Token` in an [encrypted column](encryption.md#encrypted-lists-and-structs):

```rust
// src/models/user.rs
use laravel::auth::social::Token;
use laravel::crypt::Encrypted;
use laravel::model::model;

#[model]
pub struct User {
    pub id: i64,
    // ...
    #[serde(skip)]
    pub github_token: Option<Encrypted<Token>>,
}
```

Save `profile.token` during your callback, then read `token.access` whenever you need to call the provider's API:

```rust
use laravel::http::client;
use laravel::model::update;

// Store the encrypted token in your callback...
update!(user { github_token: profile.token }).await?;

// Later, read the decrypted token to call the provider's API...
if let Some(token) = &user.github_token {
    let repos = client::get("https://api.github.com/user/repos")
        .token(&token.access)
        .await?;
}
```

For anything else the provider sends, read `raw` in your callback. For Google and Microsoft, `raw` holds the claims of the user's ID token. For GitHub, it holds the response of GitHub's `/user` API, which includes the user's company:

```rust
let company = profile.raw["company"].as_str();
```

<a name="restricting-logins-to-your-organization"></a>
### Restricting logins to your organization

To let only your own organization's Microsoft accounts log in, set [`MICROSOFT_TENANT`](#microsoft) to your tenant ID. Microsoft then refuses everyone else.

Google needs a check in your callback handler, right after `social::user` returns the profile. Google Workspace accounts carry their domain in the `hd` claim, which personal accounts don't have:

```rust
laravel::abort_if(profile.provider == Provider::GOOGLE && profile.raw["hd"] != "example.com", 403)?;
```

You may also pass `("hd", "example.com")` to [`with`](#access-scopes-and-optional-parameters), so Google's account chooser offers only your organization's accounts. Keep the check anyway, since anyone can remove the parameter from the URL.

<a name="adding-providers"></a>
## Adding providers

If your users sign in through a service Laravel doesn't include out of the box (GitLab, Okta, Keycloak, and so on), you may register your own OAuth 2.0 provider under any name you choose. Once registered, `social::redirect`, `social::user`, and `social::fake` accept that name alongside `google`, so the routes, callback handler, and tests on this page work without changes. Register `/auth/gitlab/callback` as the provider's callback URL, as you would for Google.

Laravel handles OAuth state, PKCE, session verification, and token exchange for custom providers automatically.

To add a provider, implement the `social::Driver` trait. Your driver supplies the provider's authorization URL, token URL, and default scopes, and its `user` method loads the user's profile from the issued tokens. For example, this GitLab driver reads its server's address from a field so it works with both `gitlab.com` and a self-hosted GitLab instance:

```rust
// src/social.rs
use laravel::auth::social::{self, Driver, Profile, Tokens};

pub struct GitLab {
    pub url: String,
}

impl Driver for GitLab {
    fn authorize_url(&self) -> String {
        format!("{}/oauth/authorize", self.url)
    }

    fn token_url(&self) -> String {
        format!("{}/oauth/token", self.url)
    }

    fn scopes(&self) -> &[&str] {
        &["openid", "profile", "email"]
    }

    async fn user(&self, tokens: &Tokens<'_>) -> Result<Profile, social::Error> {
        tokens.user_info(format!("{}/oauth/userinfo", self.url)).await
    }
}
```

`tokens.user_info` fetches the profile from an OpenID Connect user info endpoint, which GitLab, Okta, Keycloak, and Auth0 all provide. It maps `sub` to `id`, `preferred_username` to `nickname`, `picture` to `avatar`, and `name`, `email`, and `email_verified` to the fields of the same name, while keeping every claim in `raw` so you may read extra claims like GitLab's `groups`. Include the `openid` scope in `scopes` so the provider returns these standard claims.

Give the server's address a [configuration section](configuration.md#your-own-config-sections) of its own, next to your other services, so each environment may set it in `.env`:

```rust
// src/config/services.rs
use laravel::config::Section;

#[derive(Debug, Clone, Section)]
pub struct GitLabConfig {
    #[env("GITLAB_URL", default = "https://gitlab.com")]
    pub url: String,
}
```

Then register the driver under its name in `src/app.rs`. The closure you pass to `social().extend` receives your application's configuration, so it may read the section:

```rust
// src/app.rs
use crate::config::services::GitLabConfig;
use crate::social::GitLab;

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_services(|app| {
            app.social().extend("gitlab", |config| GitLab {
                url: config.section::<GitLabConfig>().url.clone(),
            });
        })
        // ...
}
```

Laravel reads the provider's client ID and secret from environment variables named after the provider (replacing `-` with `_`, so `gitlab-work` reads `GITLAB_WORK_CLIENT_ID`):

```ini
GITLAB_URL=https://gitlab.example.com
GITLAB_CLIENT_ID=
GITLAB_CLIENT_SECRET=
```

Until both credentials are set, the provider's routes return `404` and log a warning naming the missing variables. To request additional scopes for a single login, pass them to [`scopes`](#access-scopes-and-optional-parameters).

Registering a provider under `google`, `github`, or `microsoft` replaces Laravel's built-in driver. If you are shipping a provider in a [package](packages.md), call `app.social().extend(..)` from your service provider's `register` method instead. Application registrations run after packages, so an application may always override a package's provider by registering its own under the same name.

> [!WARNING]
> `verified_email` trusts the provider's `email_verified` claim. On a provider that someone else administers, such as a customer's Okta organization, that administrator decides which addresses count as verified. [Link existing accounts](#linking-existing-accounts) by email address only through providers whose administrators you trust.

<a name="reading-profiles-from-the-providers-api"></a>
### Reading profiles from the provider's API

Some providers return their own JSON format instead of OpenID Connect's standard claims. For example, Discord stores the handle in `username` and reports email verification in `verified`. For a provider like Discord, fetch the user's profile with the [HTTP client](http-client.md) inside `user` and map the fields onto a `social::Profile`:

```rust
// src/social.rs
use laravel::auth::social::{self, Driver, Email, Profile, Tokens};
use laravel::http::client;
use serde_json::Value;

pub struct Discord;

impl Driver for Discord {
    fn authorize_url(&self) -> String {
        "https://discord.com/oauth2/authorize".to_owned()
    }

    fn token_url(&self) -> String {
        "https://discord.com/api/oauth2/token".to_owned()
    }

    fn scopes(&self) -> &[&str] {
        &["identify", "email"]
    }

    async fn user(&self, tokens: &Tokens<'_>) -> Result<Profile, social::Error> {
        let user: Value = client::get("https://discord.com/api/users/@me")
            .token(tokens.access_token())
            .ensure_successful()
            .await
            .and_then(|response| response.json())
            .map_err(|error| social::Error::Provider(error.to_string()))?;

        Ok(Profile {
            id: user["id"].as_str().unwrap_or_default().to_owned(),
            name: user["global_name"].as_str().map(str::to_owned),
            nickname: user["username"].as_str().map(str::to_owned),
            email: user["email"].as_str().map(|address| Email {
                address: address.to_owned(),
                verified: user["verified"] == true,
            }),
            avatar: None,
            raw: user,
        })
    }
}
```

Laravel attaches the provider name and access token to your `Profile` to build the `social::User` returned by `social::user`. If `user` returns an error or an empty `id`, Laravel fails the login with a `502` response and reports the error. Only set `verified: true` when the provider explicitly reports that it verified the email address, since [account linking](#linking-existing-accounts) relies on it.

If a provider returns an OpenID Connect ID token alongside the access token, as Google does, you may decode its claims with `tokens.id_token()` instead of calling an API. Laravel verifies that the ID token was issued to your client ID, and your `user` method should verify its `iss` (issuer) claim.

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
        Provider::GOOGLE,
        social::User::fake("google-123")
            .name("Taylor Otwell")
            .verified_email("taylor@laravel.com"),
    );

    app.get("/auth/google/redirect").await.assert_redirect();

    social.assert_redirected(Provider::GOOGLE);

    let response = app.get("/auth/google/callback").await;

    response.assert_redirect_to("/dashboard");

    app.get("/dashboard").with_cookies_from(&response).await.assert_ok();

    app.assert_database_has(
        "users",
        json!({ "email": "taylor@laravel.com", "provider_id": "google-123" }),
    ).await;
}
```

A fake user's `raw` is `null`, so code that reads it (like the [`hd` check](#restricting-logins-to-your-organization)) finds no claims and refuses the user. Give the fake user the claims the provider would send with `raw`:

```rust
let _social = social::fake().with(
    Provider::GOOGLE,
    social::User::fake("google-123")
        .verified_email("taylor@example.com")
        .raw(json!({ "hd": "example.com" })),
);
```

To test a user who arrives with an unverified email address, use `unverified_email` instead of `verified_email`. To test a user who cancels, use `denied`. This test expects the callback from [When the user cancels](#when-the-user-cancels), which sends them back to the login page:

```rust
let _social = social::fake().denied(Provider::MICROSOFT);

app.get("/auth/microsoft/callback").await.assert_redirect_to("/login");
```

`social::fake()` also accepts the names of any [providers you add](#adding-providers): `.with("gitlab", social::User::fake("1234"))`.
