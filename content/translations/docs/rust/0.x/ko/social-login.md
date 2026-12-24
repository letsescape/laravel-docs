<!-- # Social Login -->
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
<!-- ## Introduction -->
## Introduction

<!-- Letting users sign in with an existing Google, GitHub, or Microsoft account removes the friction of creating yet another password. You may also [add other providers](#adding-providers), such as GitLab, Discord, or your company's own OAuth server. The `laravel::auth::social` module handles the OAuth redirect, state verification, and profile lookup, returning the user's provider ID, name, and email address so your application can store whatever it needs and sign the user in with [`Auth`](authentication.md#logging-in-a-user-you-already-have). -->
기존 Google, GitHub, Microsoft 계정으로 로그인하게 하면 사용자가 비밀번호를 새로 만드는 번거로움을 줄일 수 있습니다. GitLab, Discord, 회사의 OAuth 서버 등은 [add other providers](#adding-providers)에서 추가할 수 있습니다. `laravel::auth::social` 모듈은 OAuth 리다이렉트, 상태 검증, 프로필 조회를 처리하고 사용자의 프로바이더 ID, 이름, 이메일 주소를 반환합니다. 애플리케이션은 필요한 값을 저장하고 [`Auth`](authentication.md#logging-in-a-user-you-already-have)로 로그인시킬 수 있습니다.

<!-- Because social login stores OAuth state in the [session](session.md), register its routes in the `web` middleware group. -->
소셜 로그인은 OAuth 상태를 [session](session.md)에 저장하므로, 라우트를 `web` 미들웨어 그룹에 등록하세요.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Before your users can log in with a provider, create an OAuth application in that provider's developer console. The console gives you a client ID and a client secret, which you add to your `.env` file. Add only the providers your application offers: -->
사용자가 프로바이더로 로그인하려면 먼저 해당 개발자 콘솔에서 OAuth 애플리케이션을 만들어야 합니다. 콘솔에서 받은 클라이언트 ID와 클라이언트 시크릿을 `.env` 파일에 추가하세요. 애플리케이션이 제공하는 프로바이더만 추가합니다.

```ini
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
```

<!-- When you create the application, the console also asks for a callback URL. That's where the provider sends the user after they approve your application. Laravel expects `/auth/{provider}/callback` on your application's URL (for example, `https://example.com/auth/google/callback`). For local development, register `http://localhost:8000/auth/google/callback` too. -->
애플리케이션을 생성할 때 콘솔에서 콜백 URL도 요청합니다. 이 URL은 사용자가 애플리케이션을 승인한 후 프로바이더가 사용자를 보내는 위치입니다. Laravel은 애플리케이션 URL의 `/auth/{provider}/callback` 경로를 사용하도록 되어 있습니다(예: `https://example.com/auth/google/callback`). 로컬 개발을 위해 `http://localhost:8000/auth/google/callback`도 등록하세요.

<!-- To use another callback URL, set `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI`, or `MICROSOFT_REDIRECT_URI` to the URL you registered with the provider, and give your [callback route](#routing) the same path. A path on its own is relative to your application's URL: -->
다른 콜백 URL을 사용하려면 `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI` 또는 `MICROSOFT_REDIRECT_URI`를 프로바이더에 등록한 URL로 설정하고, [callback route](#routing)에도 같은 경로를 지정하세요. 경로만 지정하면 애플리케이션 URL을 기준으로 하는 상대 경로가 됩니다:

```ini
GOOGLE_REDIRECT_URI=/login/google/callback
```

<a name="google"></a>
<!-- ### Google -->
### Google

<!-- In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**, and add your callback URL under **Authorized redirect URIs**. -->
[Google Cloud console](https://console.cloud.google.com/apis/credentials)에서 **웹 애플리케이션** 타입의 **OAuth 클라이언트 ID**를 만들고, **승인된 리디렉션 URI**에 콜백 URL을 추가하세요.

<a name="github"></a>
<!-- ### GitHub -->
### GitHub

<!-- In your GitHub settings, open **Developer settings**, then **OAuth Apps**, and create a new application. Its **Authorization callback URL** is your callback URL. -->
GitHub 설정에서 **개발자 설정**, **OAuth 앱**을 차례로 열고 새 애플리케이션을 만드세요. **인가 콜백 URL**에는 콜백 URL을 지정합니다.

<!-- If your company runs GitHub Enterprise Server, create the OAuth app on that server instead and set `GITHUB_URL` to your server's address. Laravel will send users there to log in and read their profile from its `/api/v3` API: -->
회사에서 GitHub Enterprise Server를 운영한다면 해당 서버에 OAuth 앱을 만들고 `GITHUB_URL`을 서버 주소로 설정하세요. Laravel은 해당 서버로 사용자를 보내 로그인시키고 `/api/v3` API에서 프로필을 읽습니다.

```ini
GITHUB_URL=https://github.example.com
```

<a name="microsoft"></a>
<!-- ### Microsoft -->
### Microsoft

<!-- In the Microsoft Entra admin center, open **App registrations** and register a new application. Add your callback URL as a **Web** redirect URI, then create a client secret under **Certificates & secrets**. -->
Microsoft Entra 관리 센터에서 **앱 등록**을 열고 새 애플리케이션을 등록하세요. 콜백 URL을 **웹** 리디렉션 URI로 추가한 다음 **인증서 및 비밀**에서 클라이언트 시크릿을 만듭니다.

<!-- The **Supported account types** you pick must match `MICROSOFT_TENANT`: -->
선택한 **지원되는 계정 유형**은 `MICROSOFT_TENANT`와 일치해야 합니다.

<!--
| `MICROSOFT_TENANT` | Who can log in |
| --- | --- |
| `common` | Anyone with a work, school, or personal Microsoft account. The default |
| `organizations` | Anyone with a work or school account |
| `consumers` | Anyone with a personal Microsoft account |
| A tenant ID | Only people in that one organization |
-->
| `MICROSOFT_TENANT` | 로그인할 수 있는 사용자 |
| --- | --- |
| `common` | 회사, 학교 또는 개인 Microsoft 계정이 있는 모든 사용자. 기본값 |
| `organizations` | 회사 또는 학교 계정이 있는 모든 사용자 |
| `consumers` | 개인 Microsoft 계정이 있는 모든 사용자 |
| 테넌트 ID | 해당 조직에 속한 사람만 |

<!-- Under **Token configuration**, add the `xms_edov` optional claim to the ID token. This claim confirms that a work or school account's email address is verified by Microsoft; without it, Laravel treats those addresses as unverified and will not [link the accounts](#linking-existing-accounts) to existing users. Personal Microsoft accounts do not need this claim. -->
**토큰 구성**에서 ID 토큰에 선택적 클레임 `xms_edov`를 추가하세요. 이 클레임은 회사나 학교 계정의 이메일 주소를 Microsoft가 검증했음을 확인합니다. 없으면 Laravel은 주소를 미검증으로 취급하여 기존 사용자와 [link the accounts](#linking-existing-accounts)로 계정을 연결하지 않습니다. 개인 Microsoft 계정에는 이 클레임이 필요하지 않습니다.

<a name="preparing-your-users-table"></a>
<!-- ## Preparing your users table -->
## Preparing your users table

<!-- Your `users` table needs `provider` and `provider_id` columns to store each user's linked social account, and a nullable `password` column for users who sign up without a password. This migration updates the default `users` table: -->
`users` 테이블에는 각 사용자에게 연결된 소셜 계정을 저장할 `provider` 및 `provider_id` 컬럼과 비밀번호 없이 가입한 사용자를 위한 nullable `password` 컬럼이 필요합니다. 다음 마이그레이션은 기본 `users` 테이블을 업데이트합니다:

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

<!-- Then add the fields to your `User` model, and make its password an `Option`. A `Provider` field stores the provider's name, like `google` or `github`: -->
그런 다음 `User` 모델에 필드를 추가하고 비밀번호를 `Option`로 만듭니다. `Provider` 필드에는 `google` 또는 `github`와 같은 프로바이더의 이름이 저장됩니다:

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

<!-- Your login form keeps working for users who have a password. A user who signed up through a provider can't log in through the form until they set a password with a [password reset](passwords.md). -->
비밀번호가 있는 사용자는 기존 로그인 폼을 계속 사용할 수 있습니다. 프로바이더로 가입한 사용자는 [password reset](passwords.md)으로 비밀번호를 설정하기 전까지 폼으로 로그인할 수 없습니다.

<a name="authentication"></a>
<!-- ## Authentication -->
## Authentication

<a name="routing"></a>
<!-- ### Routing -->
### Routing

<!-- To log users in with a provider, you need two routes: one that sends the user to the provider, and one that receives them when they come back. A `{provider}` parameter lets one pair of routes serve every provider. Add them to `src/routes/web.rs` in a [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) group, with your other guest-only pages: -->
프로바이더로 로그인시키려면 사용자를 프로바이더로 보내는 라우트와 돌아온 사용자를 받는 라우트 두 개가 필요합니다. `{provider}` 파라미터로 한 쌍의 라우트가 모든 프로바이더를 처리하게 할 수 있습니다. `src/routes/web.rs`의 [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) 그룹에 다른 게스트 전용 페이지와 함께 추가하세요.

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

<!-- The redirect handler passes the provider to `social::redirect`, which sends the user to the provider's login page: -->
리다이렉트 핸들러는 `social::redirect`에 프로바이더를 전달하며, 사용자를 해당 로그인 페이지로 보냅니다.

```rust
// src/http/handlers/social.rs
use laravel::auth::social::{self, Provider};
use laravel::prelude::*;

pub async fn redirect(Params(provider): Params<Provider>) -> laravel::Result<Redirect> {
    social::redirect(provider)
}
```

<!-- `social::redirect` accepts `google`, `github`, `microsoft`, and the names of the [providers you add](#adding-providers). Any other name in the URL returns a `404`. A provider whose client ID and secret are not configured also returns `404` and logs a warning naming the missing environment variables. -->
`social::redirect`는 `google`, `github`, `microsoft`와 [providers you add](#adding-providers)에서 추가한 프로바이더 이름을 받습니다. URL에 다른 이름을 사용하면 `404`를 반환합니다. 클라이언트 ID와 시크릿이 설정되지 않은 프로바이더도 `404`를 반환하고 누락된 환경 변수 이름을 경고 로그에 남깁니다.

<!-- Link to the redirect route from your login page. Inertia's `<Link>` works as well as a plain `<a>` tag. For a `<Link>` visit, `social::redirect` tells Inertia to leave your application with a full page load, since a background request can't follow the redirect to the provider: -->
로그인 페이지에서 리다이렉트 라우트로 연결하세요. Inertia의 `<Link>`와 일반 `<a>` 태그 모두 사용할 수 있습니다. `<Link>`로 이동할 때는 백그라운드 요청이 프로바이더로 리다이렉트를 따라갈 수 없으므로, `social::redirect`가 Inertia에 전체 페이지 로드로 애플리케이션을 벗어나도록 지시합니다.

```tsx
import { Link } from "@inertiajs/react";

<Link href="/auth/google/redirect">Continue with Google</Link>
<Link href="/auth/microsoft/redirect">Continue with Microsoft</Link>
```

<a name="logging-the-user-in"></a>
<!-- ### Logging the user in -->
### Logging the user in

<!-- When the user approves your application, the provider redirects them back to your callback route. `social::user` verifies that the callback state matches the current session's login attempt and fetches the user's profile from the provider. This callback handler creates the account on first login and signs the user in: -->
사용자가 애플리케이션을 승인하면 프로바이더가 콜백 라우트로 돌려보냅니다. `social::user`는 콜백의 상태가 현재 세션의 로그인 시도와 일치하는지 검증하고 프로바이더에서 사용자 프로필을 가져옵니다. 다음 콜백 핸들러는 최초 로그인 시 계정을 만들고 로그인시킵니다.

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

<!-- The handler finds a returning user by their ID at the provider, which stays the same when they change their email address there. Always look users up by `profile.provider` and `profile.id` first, and never by email alone. -->
핸들러는 기존 사용자를 프로바이더의 ID로 찾습니다. 이 ID는 사용자가 해당 프로바이더에서 이메일 주소를 변경해도 그대로 유지됩니다. 항상 먼저 `profile.provider`과 `profile.id`로 사용자를 찾고, 이메일만으로 찾아서는 안 됩니다.

<!-- The provider confirmed the new user's email address, so the handler marks it verified, and the user doesn't get a [verification email](verification.md). When the provider sends no verified address, the handler sends the user back to the login page with a message instead. -->
프로바이더가 신규 사용자의 이메일을 확인했으므로 핸들러는 검증 완료로 표시하고 [verification email](verification.md)을 보내지 않습니다. 검증된 주소가 전달되지 않으면 메시지와 함께 로그인 페이지로 돌려보냅니다.

<a name="linking-existing-accounts"></a>
<!-- ### Linking existing accounts -->
### Linking existing accounts

<!-- Someone who signed up with a password may later click **Continue with Google**. The handler above finds their account by email address, links it to their Google account, and logs them in. -->
비밀번호로 가입한 사용자가 나중에 **Google로 계속하기**를 클릭할 수 있습니다. 위 핸들러는 이메일로 기존 계정을 찾아 Google 계정과 연결하고 로그인시킵니다.

<!-- Before linking an account whose email address was never verified, the handler clears the account's password. Without that step, an attacker could register with someone else's email and a chosen password, wait for the real owner to sign in with Google, and then sign in using that password. Clearing the password also invalidates all existing sessions and remember cookies. Because the provider has verified ownership of the email address, the handler marks it verified; if the user later wants a password, they can set one via [password reset](passwords.md). -->
이메일을 한 번도 검증하지 않은 계정을 연결하기 전에 핸들러는 비밀번호를 지웁니다. 그렇지 않으면 공격자가 다른 사람의 이메일과 자신이 정한 비밀번호로 가입하고, 실제 소유자가 Google로 로그인하기를 기다린 뒤 그 비밀번호로 로그인할 수 있습니다. 비밀번호를 지우면 기존의 모든 세션과 로그인 유지 쿠키도 무효화됩니다. 프로바이더가 이메일 소유권을 검증했으므로 핸들러는 검증 완료로 표시합니다. 사용자가 나중에 비밀번호를 원하면 [password reset](passwords.md)으로 설정할 수 있습니다.

<!-- Only link accounts by an email address that `verified_email` returns. It returns the address only when the provider confirmed that the user controls it. An unverified address could be anyone's. For example, the administrator of any Microsoft organization can give one of their accounts your user's email address. Linking by that address would let them log in as your user. -->
계정 연결에는 `verified_email`이 반환한 이메일만 사용하세요. 이 메서드는 프로바이더가 사용자 소유권을 확인한 경우에만 주소를 반환합니다. 미검증 주소는 누구의 것이든 될 수 있습니다. 예를 들어 Microsoft 조직의 관리자는 자기 조직 계정에 다른 사용자의 이메일을 부여할 수 있습니다. 그 주소로 연결하면 관리자가 해당 사용자로 로그인할 수 있게 됩니다.

<!-- When you need the email for display or contact purposes rather than account linking, read `profile.email`. It provides the address even when unverified, and `verified` indicates whether the provider confirmed ownership. -->
계정 연결이 아닌 표시나 연락용으로 이메일이 필요하면 `profile.email`을 읽으세요. 미검증이어도 주소를 제공하며, `verified`는 프로바이더의 소유권 확인 여부를 나타냅니다.

<a name="when-the-user-cancels"></a>
<!-- ### When the user cancels -->
### When the user cancels

<!-- When a user declines on the provider's consent screen, `social::user` returns `social::Error::Denied`, which responds with `403` if propagated with `?`. To redirect the user back to the login page instead, match on the result in your callback handler: -->
사용자가 프로바이더 동의 화면에서 거부하면 `social::user`는 `social::Error::Denied`를 반환합니다. 이를 `?`로 전파하면 `403` 응답이 됩니다. 로그인 페이지로 돌려보내려면 콜백 핸들러에서 결과를 매칭하세요.

```rust
let profile = match social::user(provider).await {
    Ok(profile) => profile,
    Err(social::Error::Denied) => return Ok(redirect!(login::show)),
    Err(error) => return Err(error.into()),
};
```

<!-- Propagate the remaining errors with `?`. `Error::InvalidState` returns a `403` when the callback state does not match a login started in this session (for instance, reopening an old callback URL). `Error::Provider` returns a `502` when the provider returns an error or an untrusted response, and Laravel logs the details automatically. -->
`?`로 나머지 오류를 전파하세요. `Error::InvalidState`는 콜백 상태가 이 세션에서 시작한 로그인과 일치하지 않을 때(예: 이전 콜백 URL을 다시 여는 경우) `403`를 반환합니다. `Error::Provider`는 프로바이더가 오류 또는 신뢰할 수 없는 응답을 반환할 때 `502`를 반환하며, Laravel은 세부 정보를 자동으로 로그에 기록합니다.

<a name="access-scopes-and-optional-parameters"></a>
<!-- ### Access scopes and optional parameters -->
### Access scopes and optional parameters

<!-- Each provider asks for the user's profile and email address by default. To ask for more, like access to the user's GitHub repositories, start with `social::provider` and add scopes before redirecting. The scopes add to the defaults: -->
각 프로바이더는 기본적으로 사용자의 프로필과 이메일 주소를 요청합니다. 사용자의 GitHub 저장소에 대한 접근 권한과 같이 더 많은 권한을 요청하려면 `social::provider`로 시작하여 리디렉션하기 전에 스코프를 추가하세요. 이 스코프는 기본 스코프에 추가됩니다:

```rust
use laravel::auth::social::{self, Provider};
use laravel::prelude::*;

pub async fn connect_github() -> laravel::Result<Redirect> {
    social::provider(Provider::GITHUB).scopes(["repo"]).redirect()
}
```

<!-- Some providers accept other parameters on the redirect. For example, `prompt=select_account` makes Google and Microsoft show their account chooser, even when the user is logged in to only one account: -->
일부 프로바이더는 리다이렉트 시 다른 파라미터도 받습니다. 예를 들어 `prompt=select_account`는 사용자가 계정 하나에만 로그인했어도 Google과 Microsoft가 계정 선택 화면을 표시하게 합니다.

```rust
social::provider(Provider::GOOGLE).with([("prompt", "select_account")]).redirect()
```

<!-- Social login sets `state`, `scope`, `redirect_uri`, and a few other parameters itself, and `with` panics if you pass one of them. Use `scopes` to ask for scopes. -->
소셜 로그인은 `state`, `scope`, `redirect_uri` 등 몇 가지 파라미터를 직접 설정하므로, `with`에 이 중 하나를 전달하면 패닉이 발생합니다. 스코프를 요청할 때는 `scopes`를 사용하세요.

<a name="dynamic-client-credentials"></a>
<!-- ### Dynamic client credentials -->
### Dynamic client credentials

<!-- By default, Laravel reads each provider's OAuth credentials from your `.env` file. If your application needs to load credentials dynamically at runtime (for example, in a multi-tenant app where each team stores its own OAuth client in the database), you may pass a `Credentials` struct to the `client` method on both the redirect and callback: -->
기본적으로 Laravel은 `.env` 파일에서 각 프로바이더의 OAuth 자격 증명을 읽습니다. 애플리케이션에서 런타임에 자격 증명을 동적으로 로드해야 하는 경우(예를 들어 각 팀이 자체 OAuth 클라이언트를 데이터베이스에 저장하는 멀티 테넌트 애플리케이션) 리다이렉트와 콜백 양쪽의 `client` 메서드에 `Credentials` 구조체를 전달할 수 있습니다:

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

<!-- When using `client`, Laravel ignores the provider's environment variables, so you may leave them unset. Make sure each callback URL you supply is registered with your OAuth provider. -->
`client`을 사용하면 Laravel은 프로바이더의 환경 변수를 무시하므로 해당 변수를 설정하지 않아도 됩니다. 제공하는 각 콜백 URL이 OAuth 프로바이더에 등록되어 있는지 확인하세요.

<a name="retrieving-user-details"></a>
<!-- ## Retrieving user details -->
## Retrieving user details

<!-- `social::user` returns a `social::User` containing the profile fields returned by the provider: -->
`social::user`는 프로바이더가 반환한 프로필 필드가 포함된 `social::User`를 반환합니다:

<!--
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
-->
| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `provider` | `Provider` | 사용자가 로그인할 때 사용한 프로바이더 |
| `id` | `String` | 사용자의 변경되지 않는 프로바이더 ID |
| `name` | `Option<String>` | 사용자의 전체 이름 |
| `nickname` | `Option<String>` | GitHub 사용자 이름과 같은 사용자의 사용자 이름(Google 및 Microsoft의 경우 `None`) |
| `email` | `Option<Email>` | 이메일 주소(`email.address`) 및 프로바이더가 해당 주소를 인증했는지 여부(`email.verified`) |
| `avatar` | `Option<String>` | 사용자의 아바타 URL (Microsoft의 경우 `None`) |
| `token` | `Token` | 사용자를 대신해 프로바이더의 API를 호출하기 위한 OAuth 액세스 토큰 |
| `raw` | `serde_json::Value` | 프로바이더가 반환한 원시 클레임 또는 프로필 페이로드 |

<!-- `Token` holds the OAuth credentials: `access` (`String`), `refresh` (`Option<String>`), `expires_at` (`Option<Timestamp>`), and `scopes` (`Vec<String>`). If you need to call the provider's API later, store the `Token` in an [encrypted column](encryption.md#encrypted-lists-and-structs): -->
`Token`에는 OAuth 자격 증명인 `access`(`String`), `refresh`(`Option<String>`), `expires_at`(`Option<Timestamp>`), `scopes`(`Vec<String>`)이 들어 있습니다. 나중에 프로바이더의 API를 호출해야 한다면 `Token`을 [encrypted column](encryption.md#encrypted-lists-and-structs)에 저장하세요:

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

<!-- Save `profile.token` during your callback, then read `token.access` whenever you need to call the provider's API: -->
콜백에서 `profile.token`을 저장하고, 프로바이더 API를 호출할 때마다 `token.access`를 읽으세요.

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

<!-- For anything else the provider sends, read `raw` in your callback. For Google and Microsoft, `raw` holds the claims of the user's ID token. For GitHub, it holds the response of GitHub's `/user` API, which includes the user's company: -->
프로바이더가 보낸 다른 정보는 콜백의 `raw`에서 읽으세요. Google과 Microsoft에서는 `raw`에 사용자의 ID 토큰 클레임을 보관합니다. GitHub에서는 사용자 회사 정보를 포함하는 `/user` API 응답을 보관합니다.

```rust
let company = profile.raw["company"].as_str();
```

<a name="restricting-logins-to-your-organization"></a>
<!-- ### Restricting logins to your organization -->
### Restricting logins to your organization

<!-- To let only your own organization's Microsoft accounts log in, set [`MICROSOFT_TENANT`](#microsoft) to your tenant ID. Microsoft then refuses everyone else. -->
자기 조직의 Microsoft 계정만 허용하려면 [`MICROSOFT_TENANT`](#microsoft)를 테넌트 ID로 설정하세요. Microsoft가 다른 모든 사용자를 거부합니다.

<!-- Google needs a check in your callback handler, right after `social::user` returns the profile. Google Workspace accounts carry their domain in the `hd` claim, which personal accounts don't have: -->
Google은 `social::user`가 프로필을 반환한 직후 콜백 핸들러에서 확인해야 합니다. Google Workspace 계정은 `hd` 클레임에 도메인이 있으며, 개인 계정에는 이 클레임이 없습니다.

```rust
laravel::abort_if(profile.provider == Provider::GOOGLE && profile.raw["hd"] != "example.com", 403)?;
```

<!-- You may also pass `("hd", "example.com")` to [`with`](#access-scopes-and-optional-parameters), so Google's account chooser offers only your organization's accounts. Keep the check anyway, since anyone can remove the parameter from the URL. -->
[`with`](#access-scopes-and-optional-parameters)에 `("hd", "example.com")`을 전달하면 Google 계정 선택기에 조직 계정만 표시할 수도 있습니다. 누구나 URL에서 파라미터를 제거할 수 있으므로 서버의 검증은 유지하세요.

<a name="adding-providers"></a>
<!-- ## Adding providers -->
## Adding providers

<!-- If your users sign in through a service Laravel doesn't include out of the box (GitLab, Okta, Keycloak, and so on), you may register your own OAuth 2.0 provider under any name you choose. Once registered, `social::redirect`, `social::user`, and `social::fake` accept that name alongside `google`, so the routes, callback handler, and tests on this page work without changes. Register `/auth/gitlab/callback` as the provider's callback URL, as you would for Google. -->
사용자가 Laravel에서 기본으로 제공하지 않는 서비스(GitLab, Okta, Keycloak 등)를 통해 로그인한다면 원하는 이름으로 자체 OAuth 2.0 프로바이더를 등록할 수 있습니다. 등록하면 `social::redirect`, `social::user`, `social::fake`에서 `google`뿐 아니라 해당 이름도 사용할 수 있으므로, 이 페이지의 라우트, 콜백 핸들러, 테스트가 변경 없이 작동합니다. Google과 마찬가지로 `/auth/gitlab/callback`을 프로바이더의 콜백 URL로 등록하세요.

<!-- Laravel handles OAuth state, PKCE, session verification, and token exchange for custom providers automatically. -->
Laravel은 사용자 정의 프로바이더의 OAuth 상태, PKCE, 세션 검증, 토큰 교환을 자동으로 처리합니다.

<!-- To add a provider, implement the `social::Driver` trait. Your driver supplies the provider's authorization URL, token URL, and default scopes, and its `user` method loads the user's profile from the issued tokens. For example, this GitLab driver reads its server's address from a field so it works with both `gitlab.com` and a self-hosted GitLab instance: -->
프로바이더를 추가하려면 `social::Driver` 트레이트를 구현하세요. 드라이버는 인가 URL, 토큰 URL, 기본 스코프를 제공하고, `user` 메서드는 발급된 토큰으로 사용자 프로필을 로드합니다. 다음 GitLab 드라이버는 서버 주소를 필드에서 읽으므로 `gitlab.com`과 자체 호스팅 인스턴스에서 모두 작동합니다.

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

<!-- `tokens.user_info` fetches the profile from an OpenID Connect user info endpoint, which GitLab, Okta, Keycloak, and Auth0 all provide. It maps `sub` to `id`, `preferred_username` to `nickname`, `picture` to `avatar`, and `name`, `email`, and `email_verified` to the fields of the same name, while keeping every claim in `raw` so you may read extra claims like GitLab's `groups`. Include the `openid` scope in `scopes` so the provider returns these standard claims. -->
`tokens.user_info`은 GitLab, Okta, Keycloak, Auth0에서 모두 제공하는 OpenID Connect 사용자 정보 엔드포인트에서 프로필을 가져옵니다. `sub`을 `id`에, `preferred_username`을 `nickname`에, `picture`을 `avatar`에 매핑하고, `name`, `email`, `email_verified`를 각각 같은 이름의 필드에 매핑합니다. 또한 모든 클레임을 `raw`에 보존하므로 GitLab의 `groups` 같은 추가 클레임도 읽을 수 있습니다. 프로바이더가 이러한 표준 클레임을 반환하도록 `scopes`에 `openid` 스코프를 포함하세요.

<!-- Give the server's address a [configuration section](configuration.md#your-own-config-sections) of its own, next to your other services, so each environment may set it in `.env`: -->
각 환경에서 `.env`을 통해 서버 주소를 설정할 수 있도록 다른 서비스와 나란히 서버 주소 전용 [configuration section](configuration.md#your-own-config-sections)을 마련하세요:

```rust
// src/config/services.rs
use laravel::config::Section;

#[derive(Debug, Clone, Section)]
pub struct GitLabConfig {
    #[env("GITLAB_URL", default = "https://gitlab.com")]
    pub url: String,
}
```

<!-- Then register the driver under its name in `src/app.rs`. The closure you pass to `social().extend` receives your application's configuration, so it may read the section: -->
이어서 `src/app.rs`에서 이름으로 드라이버를 등록하세요. `social().extend`에 전달하는 클로저는 애플리케이션 설정을 받으므로 해당 섹션을 읽을 수 있습니다.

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

<!-- Laravel reads the provider's client ID and secret from environment variables named after the provider (replacing `-` with `_`, so `gitlab-work` reads `GITLAB_WORK_CLIENT_ID`): -->
Laravel은 프로바이더 이름을 따른 환경 변수에서 클라이언트 ID와 시크릿을 읽습니다. `-`는 `_`로 바꾸므로 `gitlab-work`는 `GITLAB_WORK_CLIENT_ID`를 읽습니다.

```ini
GITLAB_URL=https://gitlab.example.com
GITLAB_CLIENT_ID=
GITLAB_CLIENT_SECRET=
```

<!-- Until both credentials are set, the provider's routes return `404` and log a warning naming the missing variables. To request additional scopes for a single login, pass them to [`scopes`](#access-scopes-and-optional-parameters). -->
두 자격 증명이 모두 설정될 때까지 프로바이더 라우트는 `404`를 반환하고 누락된 변수 이름을 경고 로그에 남깁니다. 한 번의 로그인에서 추가 스코프를 요청하려면 [`scopes`](#access-scopes-and-optional-parameters)에 전달하세요.

<!-- Registering a provider under `google`, `github`, or `microsoft` replaces Laravel's built-in driver. If you are shipping a provider in a [package](packages.md), call `app.social().extend(..)` from your service provider's `register` method instead. Application registrations run after packages, so an application may always override a package's provider by registering its own under the same name. -->
`google`, `github`, `microsoft`로 프로바이더를 등록하면 Laravel 내장 드라이버를 교체합니다. [package](packages.md)로 제공하는 경우 서비스 프로바이더의 `register` 메서드에서 `app.social().extend(..)`를 호출하세요. 애플리케이션 등록은 패키지 뒤에 실행되므로, 같은 이름으로 직접 등록하여 패키지 프로바이더를 항상 재정의할 수 있습니다.

<!--
> [!WARNING]
> `verified_email` trusts the provider's `email_verified` claim. On a provider that someone else administers, such as a customer's Okta organization, that administrator decides which addresses count as verified. [Link existing accounts](#linking-existing-accounts) by email address only through providers whose administrators you trust.
-->
> [!WARNING]
> `verified_email`은 프로바이더의 `email_verified` 클레임을 신뢰합니다. 고객의 Okta 조직처럼 다른 사람이 관리하는 프로바이더에서는 해당 관리자가 어떤 주소를 검증된 것으로 간주할지 결정합니다. 관리자를 신뢰할 수 있는 프로바이더를 통해서만 이메일 주소로 [Link existing accounts](#linking-existing-accounts).

<a name="reading-profiles-from-the-providers-api"></a>
<!-- ### Reading profiles from the provider's API -->
### Reading profiles from the provider's API

<!-- Some providers return their own JSON format instead of OpenID Connect's standard claims. For example, Discord stores the handle in `username` and reports email verification in `verified`. For a provider like Discord, fetch the user's profile with the [HTTP client](http-client.md) inside `user` and map the fields onto a `social::Profile`: -->
일부 프로바이더는 OpenID Connect 표준 클레임 대신 자체 JSON 형식을 반환합니다. 예를 들어 Discord는 사용자명을 `username`, 이메일 검증 여부를 `verified`에 저장합니다. 이런 경우 `user` 안에서 [HTTP client](http-client.md)로 프로필을 가져오고 필드를 `social::Profile`에 매핑하세요.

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

<!-- Laravel attaches the provider name and access token to your `Profile` to build the `social::User` returned by `social::user`. If `user` returns an error or an empty `id`, Laravel fails the login with a `502` response and reports the error. Only set `verified: true` when the provider explicitly reports that it verified the email address, since [account linking](#linking-existing-accounts) relies on it. -->
Laravel은 `Profile`에 프로바이더 이름과 액세스 토큰을 붙여 `social::user`가 반환하는 `social::User`를 만듭니다. `user`가 오류나 빈 `id`를 반환하면 로그인은 `502` 응답으로 실패하고 오류를 보고합니다. [account linking](#linking-existing-accounts)이 이 값에 의존하므로, 프로바이더가 이메일 검증을 명시적으로 보고한 경우에만 `verified: true`로 설정하세요.

<!-- If a provider returns an OpenID Connect ID token alongside the access token, as Google does, you may decode its claims with `tokens.id_token()` instead of calling an API. Laravel verifies that the ID token was issued to your client ID, and your `user` method should verify its `iss` (issuer) claim. -->
Google처럼 액세스 토큰과 함께 OpenID Connect ID 토큰을 반환하는 프로바이더는 API 호출 대신 `tokens.id_token()`으로 클레임을 디코딩할 수 있습니다. Laravel은 ID 토큰이 해당 클라이언트 ID에 발급되었는지 검증하며, `user` 메서드는 `iss`(발급자) 클레임을 검증해야 합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Your tests shouldn't log in to Google. `social::fake()` replaces every provider for as long as you hold the handle it returns. While it does, `social::redirect` sends the user to a fake URL, and `social::user` returns the user you give it, without asking the provider or checking the session. -->
테스트에서 Google에 로그인해서는 안 됩니다. `social::fake()`가 반환한 핸들을 보유하는 동안 모든 프로바이더가 교체됩니다. 이때 `social::redirect`는 가짜 URL로 보내고 `social::user`는 프로바이더 조회나 세션 검증 없이 지정한 사용자를 반환합니다.

<!-- Build that user with `social::User::fake`, which takes the provider's ID for the user: -->
프로바이더의 사용자 ID를 받는 `social::User::fake`로 해당 사용자를 만드세요.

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

<!-- A fake user's `raw` is `null`, so code that reads it (like the [`hd` check](#restricting-logins-to-your-organization)) finds no claims and refuses the user. Give the fake user the claims the provider would send with `raw`: -->
가짜 사용자의 `raw`은 `null`이므로, 이를 읽는 코드(예: [`hd` check](#restricting-logins-to-your-organization))는 클레임을 찾지 못하고 사용자를 거부합니다. `raw`을 사용하여 프로바이더가 보낼 클레임을 가짜 사용자에게 지정하세요:

```rust
let _social = social::fake().with(
    Provider::GOOGLE,
    social::User::fake("google-123")
        .verified_email("taylor@example.com")
        .raw(json!({ "hd": "example.com" })),
);
```

<!-- To test a user who arrives with an unverified email address, use `unverified_email` instead of `verified_email`. To test a user who cancels, use `denied`. This test expects the callback from [When the user cancels](#when-the-user-cancels), which sends them back to the login page: -->
미검증 이메일로 방문하는 사용자를 테스트하려면 `verified_email` 대신 `unverified_email`을 사용하세요. 취소하는 사용자는 `denied`로 테스트합니다. 다음 테스트는 [When the user cancels](#when-the-user-cancels)의 로그인 페이지로 돌려보내는 콜백을 전제합니다.

```rust
let _social = social::fake().denied(Provider::MICROSOFT);

app.get("/auth/microsoft/callback").await.assert_redirect_to("/login");
```

<!-- `social::fake()` also accepts the names of any [providers you add](#adding-providers): `.with("gitlab", social::User::fake("1234"))`. -->
`social::fake()`에는 모든 [providers you add](#adding-providers)의 이름도 사용할 수 있습니다: `.with("gitlab", social::User::fake("1234"))`.
