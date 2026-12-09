<!-- # Social Login -->
# Social Login

<!--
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
-->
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
<!-- ## Introduction -->
## Introduction

<!-- Someone trying your application for the first time may not want to make up yet another password. A **Continue with Google** button lets them sign up with an account they already have, and log back in later with one click. The `laravel::auth::social` module lets your users log in with their Google, GitHub, or Microsoft accounts. It sends the user to the provider, checks the response that comes back, and gives you the user's ID, name, and email address. You decide what to store, then log the user in with [`Auth`](authentication.md#logging-in-a-user-you-already-have), as you would after any other login. -->
애플리케이션을 처음 사용해 보는 사람은 또 다른 비밀번호를 만들고 싶지 않을 수 있습니다. **Google로 계속하기** 버튼을 사용하면 기존 계정으로 가입하고, 나중에 클릭 한 번으로 다시 로그인할 수 있습니다. `laravel::auth::social` 모듈을 사용하면 사용자가 Google, GitHub 또는 Microsoft 계정으로 로그인할 수 있습니다. 이 모듈은 사용자를 프로바이더로 보내고, 돌아온 응답을 확인한 다음, 사용자의 ID, 이름, 이메일 주소를 제공합니다. 저장할 정보를 결정한 다음, 다른 로그인 이후와 마찬가지로 [`Auth`](authentication.md#logging-in-a-user-you-already-have)을 사용해 사용자를 로그인시킵니다.

<!-- Social login keeps each login's state in the [session](session.md), so put its routes in the `web` group. -->
소셜 로그인은 각 로그인의 상태를 [session](session.md)에 보관하므로, 해당 라우트를 `web` 그룹에 배치하세요.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Before your users can log in with a provider, create an OAuth application in that provider's developer console. The console gives you a client ID and a client secret, which you add to your `.env` file. Add only the providers your application offers: -->
사용자가 프로바이더를 통해 로그인하려면 먼저 해당 프로바이더의 개발자 콘솔에서 OAuth 애플리케이션을 생성하세요. 콘솔에서 제공하는 클라이언트 ID와 클라이언트 시크릿을 `.env` 파일에 추가하세요. 애플리케이션에서 제공하는 프로바이더만 추가하세요:

```ini
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
```

<!-- When you create the application, the console also asks for a callback URL. That's where the provider sends the user after they approve your application. Laravel expects `/auth/{provider}/callback` on your application's URL, such as `https://example.com/auth/google/callback`. For local development, register `http://localhost:8000/auth/google/callback` too. -->
애플리케이션을 생성할 때 콘솔에서 콜백 URL도 요청합니다. 이는 사용자가 애플리케이션을 승인한 후 프로바이더가 사용자를 보내는 위치입니다. Laravel은 `https://example.com/auth/google/callback`과 같이 애플리케이션 URL의 `/auth/{provider}/callback` 경로를 예상합니다. 로컬 개발을 위해 `http://localhost:8000/auth/google/callback`도 등록하세요.

<!-- To use another callback URL, set `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI`, or `MICROSOFT_REDIRECT_URI` to the URL you registered with the provider, and give your [callback route](#routing) the same path. A path on its own is relative to your application's URL: -->
다른 콜백 URL을 사용하려면 `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI` 또는 `MICROSOFT_REDIRECT_URI`를 프로바이더에 등록한 URL로 설정하고, [callback route](#routing)에도 같은 경로를 지정하세요. 경로만 지정하면 애플리케이션 URL을 기준으로 하는 상대 경로가 됩니다:

```ini
GOOGLE_REDIRECT_URI=/login/google/callback
```

<a name="google"></a>
<!-- ### Google -->
### Google

<!-- In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**, and add your callback URL under **Authorized redirect URIs**. -->
[Google Cloud console](https://console.cloud.google.com/apis/credentials)에서 **웹 애플리케이션** 유형의 **OAuth 클라이언트 ID**를 생성하고, **승인된 리디렉션 URI** 아래에 콜백 URL을 추가하세요.

<a name="github"></a>
<!-- ### GitHub -->
### GitHub

<!-- In your GitHub settings, open **Developer settings**, then **OAuth Apps**, and create a new application. Its **Authorization callback URL** is your callback URL. -->
GitHub 설정에서 **개발자 설정**을 연 다음 **OAuth 앱**으로 이동하여 새 애플리케이션을 생성하세요. 해당 애플리케이션의 **인증 콜백 URL**은 콜백 URL입니다.

<a name="microsoft"></a>
<!-- ### Microsoft -->
### Microsoft

<!-- In the Microsoft Entra admin center, open **App registrations** and register a new application. Add your callback URL as a **Web** redirect URI, then create a client secret under **Certificates & secrets**. -->
Microsoft Entra 관리 센터에서 **앱 등록**을 열고 새 애플리케이션을 등록합니다. 콜백 URL을 **웹** 리디렉션 URI로 추가한 다음, **인증서 및 비밀**에서 클라이언트 암호를 만듭니다.

<!-- The **Supported account types** you pick must match `MICROSOFT_TENANT`: -->
선택한 **지원되는 계정 유형**은 `MICROSOFT_TENANT`와 일치해야 합니다:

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

<!-- Under **Token configuration**, add the `xms_edov` optional claim to the ID token. The claim tells Laravel whether a work or school account's email address belongs to the person logging in. Without it, Laravel reports those addresses as unverified, and your application can't [link the accounts](#linking-existing-accounts) to existing users. Personal Microsoft accounts don't need the claim. -->
**Token configuration**에서 ID 토큰에 `xms_edov` 선택적 클레임을 추가하세요. 이 클레임은 회사 또는 학교 계정의 이메일 주소가 로그인하는 사람의 소유인지 Laravel에 알려줍니다. 이 클레임이 없으면 Laravel은 해당 주소를 확인되지 않은 것으로 보고하며, 애플리케이션은 기존 사용자에게 [link the accounts](#linking-existing-accounts)할 수 없습니다. 개인 Microsoft 계정에는 이 클레임이 필요하지 않습니다.

<a name="preparing-your-users-table"></a>
<!-- ## Preparing your users table -->
## Preparing your users table

<!-- Your users table needs to record which provider account belongs to each user, so add `provider` and `provider_id` columns. Users who sign up through a provider have no password, so make the `password` column nullable too. This migration changes the skeleton's `users` table: -->
users 테이블에는 각 사용자에게 속한 프로바이더 계정을 기록해야 하므로 `provider` 및 `provider_id` 열을 추가하세요. 프로바이더를 통해 가입한 사용자는 비밀번호가 없으므로 `password` 열도 null을 허용하도록 설정하세요. 이 마이그레이션은 스켈레톤의 `users` 테이블을 변경합니다:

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

<!-- Then add the fields to your `User` model, and make its password an `Option`. A `Provider` field stores `google`, `github`, or `microsoft`: -->
그런 다음 `User` 모델에 필드를 추가하고 비밀번호를 `Option`로 만드세요. `Provider` 필드는 `google`, `github` 또는 `microsoft`를 저장합니다:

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
비밀번호가 있는 사용자는 로그인 폼을 계속 사용할 수 있습니다. 프로바이더를 통해 가입한 사용자는 [password reset](passwords.md)로 비밀번호를 설정하기 전까지 폼을 통해 로그인할 수 없습니다.

<a name="authentication"></a>
<!-- ## Authentication -->
## Authentication

<a name="routing"></a>
<!-- ### Routing -->
### Routing

<!-- To log users in with a provider, you need two routes: one that sends the user to the provider, and one that receives them when they come back. A `{provider}` parameter lets one pair of routes serve every provider. Add them to `src/routes/web.rs` in a [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) group, with your other guest-only pages: -->
프로바이더를 통해 사용자를 로그인시키려면 두 개의 라우트가 필요합니다. 하나는 사용자를 프로바이더로 보내고, 다른 하나는 돌아오는 사용자를 받습니다. `{provider}` 매개변수를 사용하면 한 쌍의 라우트로 모든 프로바이더를 처리할 수 있습니다. 다른 게스트 전용 페이지와 함께 `src/routes/web.rs`의 [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) 그룹에 이 라우트들을 추가하세요:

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
리디렉션 핸들러는 프로바이더를 `social::redirect`에 전달하며, 이는 사용자를 프로바이더의 로그인 페이지로 보냅니다:

```rust
// src/http/handlers/social.rs
use laravel::auth::social::{self, Provider};
use laravel::prelude::*;

pub async fn redirect(Params(provider): Params<Provider>) -> laravel::Result<Redirect> {
    social::redirect(provider)
}
```

<!-- `Params<Provider>` accepts `google`, `github`, and `microsoft`, so a request for any other provider gets a `404`. A provider whose client ID and secret you haven't set gets a `404` too, and a warning in your log names the variables to set. -->
`Params<Provider>`는 `google`, `github` 및 `microsoft`를 허용하므로 다른 프로바이더에 대한 요청은 `404`를 받습니다. 클라이언트 ID와 시크릿을 설정하지 않은 프로바이더도 `404`를 받으며, 로그의 경고 메시지에 설정해야 할 변수 이름이 표시됩니다.

<!-- Link to the redirect route from your login page. Inertia's `<Link>` works as well as a plain `<a>` tag. For a `<Link>` visit, `social::redirect` tells Inertia to leave your application with a full page load, since a background request can't follow the redirect to the provider: -->
로그인 페이지에서 리디렉션 라우트로 연결되는 링크를 만드세요. Inertia의 `<Link>`도 일반 `<a>` 태그처럼 사용할 수 있습니다. `<Link>`를 통한 방문의 경우, 백그라운드 요청은 프로바이더로의 리디렉션을 따라갈 수 없으므로 `social::redirect`는 Inertia에 전체 페이지를 로드하여 애플리케이션을 벗어나도록 지시합니다:

```tsx
import { Link } from "@inertiajs/react";

<Link href="/auth/google/redirect">Continue with Google</Link>
<Link href="/auth/microsoft/redirect">Continue with Microsoft</Link>
```

<a name="logging-the-user-in"></a>
<!-- ### Logging the user in -->
### Logging the user in

<!-- When the user approves your application, the provider sends them back to your callback route. There, `social::user` checks that the callback belongs to a login this user's session started, then asks the provider who the user is. This callback handler, in the same file, creates the user's account on their first visit and logs them in: -->
사용자가 애플리케이션을 승인하면 프로바이더는 사용자를 콜백 라우트로 돌려보냅니다. 여기서 `social::user`는 콜백이 이 사용자의 세션에서 시작한 로그인에 해당하는지 확인한 다음, 프로바이더에게 사용자가 누구인지 요청합니다. 같은 파일에 있는 이 콜백 핸들러는 사용자가 처음 방문하면 계정을 생성하고 로그인시킵니다:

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

<!-- The handler finds a returning user by their ID at the provider, which stays the same when they change their email address there. Always look users up by `profile.provider` and `profile.id` first, and never by email alone. -->
핸들러는 프로바이더 측 사용자 ID로 재방문 사용자를 찾습니다. 이 ID는 사용자가 프로바이더 측에서 이메일 주소를 변경해도 동일하게 유지됩니다. 항상 `profile.provider`와 `profile.id`로 사용자를 먼저 조회하고, 이메일만으로 조회해서는 안 됩니다.

<!-- The provider confirmed the new user's email address, so the handler marks it verified, and the user doesn't get a [verification email](verification.md). When the provider sends no verified address, the handler sends the user back to the login page with a message instead. -->
프로바이더가 새 사용자의 이메일 주소를 확인했으므로 핸들러는 해당 주소를 인증된 것으로 표시하며, 사용자는 [verification email](verification.md)을 받지 않습니다. 프로바이더가 인증된 주소를 보내지 않으면 핸들러는 대신 메시지와 함께 사용자를 로그인 페이지로 돌려보냅니다.

<a name="linking-existing-accounts"></a>
<!-- ### Linking existing accounts -->
### Linking existing accounts

<!-- Someone who signed up with a password may later click **Continue with Google**. The handler above finds their account by email address, links it to their Google account, and logs them in. -->
비밀번호로 가입한 사용자가 나중에 **Google로 계속하기**를 클릭할 수 있습니다. 위 핸들러는 이메일 주소로 사용자의 계정을 찾아 Google 계정에 연결하고 로그인시킵니다.

<!-- Before it links an account whose email address your application never verified, the handler removes the account's password. Without that step, an attacker could sign up with someone else's address and a password of their choosing, wait for the address's owner to log in with Google, and then log in to the owner's account with that password. Removing the password also logs out every session and remember cookie made with it. The provider just proved who owns the address, so the handler marks it verified. If the owner wants a password, they can set one with a [password reset](passwords.md). -->
애플리케이션에서 이메일 주소를 한 번도 인증하지 않은 계정을 연결하기 전에 핸들러는 해당 계정의 비밀번호를 제거합니다. 이 단계가 없으면 공격자가 다른 사람의 주소와 자신이 선택한 비밀번호로 가입한 뒤, 주소 소유자가 Google로 로그인할 때까지 기다렸다가 해당 비밀번호로 소유자의 계정에 로그인할 수 있습니다. 비밀번호를 제거하면 해당 비밀번호로 생성된 모든 세션과 로그인 유지 쿠키도 로그아웃 처리됩니다. 프로바이더가 방금 주소 소유자를 확인했으므로 핸들러는 해당 주소를 인증된 것으로 표시합니다. 소유자가 비밀번호를 원하면 [password reset](passwords.md)을 통해 설정할 수 있습니다.

<!-- Only link accounts by an email address that `verified_email` returns. It returns the address only when the provider confirmed that the user controls it. An unverified address could be anyone's. For example, the administrator of any Microsoft organization can give one of their accounts your user's email address. Linking by that address would let them log in as your user. -->
`verified_email`가 반환하는 이메일 주소로만 계정을 연결하세요. 이 함수는 프로바이더가 사용자가 해당 주소를 제어하고 있음을 확인한 경우에만 주소를 반환합니다. 인증되지 않은 주소는 누구의 것이든 될 수 있습니다. 예를 들어, 어떤 Microsoft 조직의 관리자든 자신이 관리하는 계정 중 하나에 애플리케이션 사용자의 이메일 주소를 지정할 수 있습니다. 해당 주소로 계정을 연결하면 그 관리자가 애플리케이션 사용자로 로그인할 수 있게 됩니다.

<!-- When you need the address for something else, such as a contact address, read `profile.email`. It holds the address even when the provider didn't verify it, and its `verified` field says whether the provider did. -->
연락처 주소 등 다른 용도로 주소가 필요하면 `profile.email`를 읽으세요. 프로바이더가 인증하지 않았더라도 주소가 들어 있으며, `verified` 필드는 프로바이더의 인증 여부를 나타냅니다.

<a name="when-the-user-cancels"></a>
<!-- ### When the user cancels -->
### When the user cancels

<!-- When the user declines on the provider's consent screen, `social::user` returns `social::Error::Denied`. Returned with `?`, it responds with a `403`. Most applications send the user back to the login page instead, by replacing the first line of the callback handler with a `match`: -->
사용자가 프로바이더의 동의 화면에서 거부하면 `social::user`는 `social::Error::Denied`를 반환합니다. 이를 `?`로 반환하면 `403`로 응답합니다. 대부분의 애플리케이션은 대신 콜백 핸들러의 첫 번째 줄을 `match`로 바꿔 사용자를 로그인 페이지로 돌려보냅니다:

```rust
let profile = match social::user(provider).await {
    Ok(profile) => profile,
    Err(social::Error::Denied) => return Ok(Redirect::route(login::show, ())),
    Err(error) => return Err(error.into()),
};
```

<!-- You may return the other errors with `?`. `Error::InvalidState`, a `403`, means the callback doesn't belong to a login from this session, such as when someone opens an old callback URL again. `Error::Provider`, a `502`, means the provider failed or sent a response that Laravel doesn't trust. Laravel reports it, so you'll find the reason in your logs. -->
다른 오류는 `?`로 반환할 수 있습니다. `403`인 `Error::InvalidState`은 누군가 이전 콜백 URL을 다시 여는 경우처럼, 콜백이 이 세션에서 시작한 로그인에 속하지 않음을 의미합니다. `502`인 `Error::Provider`은 프로바이더에서 오류가 발생했거나 Laravel이 신뢰하지 않는 응답을 보냈음을 의미합니다. Laravel이 이를 보고하므로 로그에서 원인을 확인할 수 있습니다.

<a name="access-scopes-and-optional-parameters"></a>
<!-- ### Access scopes and optional parameters -->
### Access scopes and optional parameters

<!-- Each provider asks for the user's profile and email address by default. To ask for more, such as access to the user's GitHub repositories, start with `social::provider` and add scopes before redirecting. The scopes add to the defaults: -->
각 프로바이더는 기본적으로 사용자의 프로필과 이메일 주소를 요청합니다. 사용자의 GitHub 저장소에 대한 접근 권한 등 추가 권한을 요청하려면 `social::provider`로 시작하여 리디렉션 전에 스코프를 추가하세요. 이 스코프는 기본 스코프에 추가됩니다:

```rust
use laravel::auth::social::{self, Provider};
use laravel::prelude::*;

pub async fn connect_github() -> laravel::Result<Redirect> {
    social::provider(Provider::GitHub).scopes(["repo"]).redirect()
}
```

<!-- Some providers accept other parameters on the redirect. For example, `prompt=select_account` makes Google and Microsoft show their account chooser, even when the user is logged in to only one account: -->
일부 프로바이더는 리디렉션 시 다른 매개변수를 허용합니다. 예를 들어 `prompt=select_account`은 사용자가 하나의 계정에만 로그인되어 있어도 Google과 Microsoft가 계정 선택 화면을 표시하도록 합니다:

```rust
social::provider(Provider::Google).with([("prompt", "select_account")]).redirect()
```

<!-- Social login sets `state`, `scope`, `redirect_uri`, and a few other parameters itself, and `with` panics if you pass one of them. Use `scopes` to ask for scopes. -->
소셜 로그인은 `state`, `scope`, `redirect_uri` 및 몇 가지 다른 매개변수를 자체적으로 설정하며, 이 중 하나를 전달하면 `with`에서 패닉이 발생합니다. 스코프를 요청하려면 `scopes`를 사용하세요.

<a name="retrieving-user-details"></a>
<!-- ## Retrieving user details -->
## Retrieving user details

<!-- `social::user` returns a `social::User`. These are its fields: -->
`social::user`은 `social::User`을 반환합니다. 해당 필드는 다음과 같습니다:

<!--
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
-->
| 필드 | 타입 | 담고 있는 값 |
| --- | --- | --- |
| `provider` | `Provider` | 사용자가 로그인할 때 사용한 프로바이더 |
| `id` | `String` | 프로바이더에서 사용하는 사용자의 ID. 절대 변경되지 않음 |
| `name` | `Option<String>` | 사용자의 전체 이름 |
| `nickname` | `Option<String>` | 사용자의 GitHub 사용자 이름. Google과 Microsoft에는 없음 |
| `email` | `Option<Email>` | 이메일 주소(`email.address`)와 프로바이더의 이메일 주소 확인 여부(`email.verified`) |
| `avatar` | `Option<String>` | Google 및 GitHub에서 제공하는 사용자 사진의 URL |
| `token` | `Token` | 사용자를 대신하여 프로바이더의 API를 호출하기 위한 액세스 토큰 |
| `raw` | `serde_json::Value` | 프로바이더가 사용자에 대해 제공한 모든 정보 |

<!-- The token's `access` field is the token itself. `refresh` and `expires_at` are set when the provider sends them, and `scopes` lists the scopes the user granted. If you call the provider's API later, store the `Token` in an encrypted column, as [Lists and structs](encryption.md#encrypted-lists-and-structs) shows. -->
토큰의 `access` 필드는 토큰 자체입니다. `refresh`과 `expires_at`는 프로바이더가 전송할 때 설정되며, `scopes`에는 사용자가 허용한 범위가 나열됩니다. 나중에 프로바이더의 API를 호출한다면 [Lists and structs](encryption.md#encrypted-lists-and-structs)에 설명된 대로 `Token`을 암호화된 열에 저장하세요.

<!-- For anything else the provider sends, read `raw` in your callback. For Google and Microsoft, `raw` holds the claims of the user's ID token. For GitHub, it holds the response of GitHub's `/user` API, which includes the user's company: -->
프로바이더가 전송하는 그 밖의 정보는 콜백에서 `raw`를 읽어 확인하세요. Google과 Microsoft의 경우 `raw`에는 사용자의 ID 토큰 클레임이 들어 있습니다. GitHub의 경우 사용자의 회사 정보가 포함된 GitHub의 `/user` API 응답이 들어 있습니다:

```rust
let company = profile.raw["company"].as_str();
```

<a name="restricting-logins-to-your-organization"></a>
<!-- ### Restricting logins to your organization -->
### Restricting logins to your organization

<!-- To let only your own organization's Microsoft accounts log in, set [`MICROSOFT_TENANT`](#microsoft) to your tenant ID. Microsoft then refuses everyone else. -->
자신의 조직에 속한 Microsoft 계정만 로그인할 수 있도록 하려면 [`MICROSOFT_TENANT`](#microsoft)를 테넌트 ID로 설정하세요. 그러면 Microsoft는 다른 모든 사용자를 거부합니다.

<!-- Google needs a check in your callback handler, right after `social::user` returns the profile. Google Workspace accounts carry their domain in the `hd` claim, which personal accounts don't have: -->
Google의 경우 콜백 핸들러에서 `social::user`가 프로필을 반환한 직후에 검사를 수행해야 합니다. Google Workspace 계정은 `hd` 클레임에 도메인을 포함하며, 개인 계정에는 이 클레임이 없습니다:

```rust
laravel::abort_if(provider == Provider::Google && profile.raw["hd"] != "example.com", 403)?;
```

<!-- You may also pass `("hd", "example.com")` to [`with`](#access-scopes-and-optional-parameters), so Google's account chooser offers only your organization's accounts. Keep the check anyway, since anyone can remove the parameter from the URL. -->
[`with`](#access-scopes-and-optional-parameters)에 `("hd", "example.com")`를 전달하여 Google 계정 선택기에 조직의 계정만 표시되도록 할 수도 있습니다. 누구나 URL에서 매개변수를 제거할 수 있으므로 검사는 그대로 유지하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Your tests shouldn't log in to Google. `social::fake()` replaces every provider for as long as you hold the handle it returns. While it does, `social::redirect` sends the user to a fake URL, and `social::user` returns the user you give it, without asking the provider or checking the session. -->
테스트에서는 Google에 로그인하면 안 됩니다. `social::fake()`는 반환된 핸들을 유지하는 동안 모든 프로바이더를 대체합니다. 그동안 `social::redirect`는 사용자를 가짜 URL로 보내고, `social::user`는 프로바이더에게 요청하거나 세션을 확인하지 않고 전달받은 사용자를 반환합니다.

<!-- Build that user with `social::User::fake`, which takes the provider's ID for the user: -->
프로바이더가 부여한 사용자 ID를 받는 `social::User::fake`로 해당 사용자를 생성하세요:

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

<!-- A fake user's `raw` is `null`, so code that reads it, such as the [`hd` check](#restricting-logins-to-your-organization), finds no claims and refuses the user. Give the fake user the claims the provider would send with `raw`: -->
가짜 사용자의 `raw`는 `null`이므로, [`hd` check](#restricting-logins-to-your-organization)처럼 이를 읽는 코드는 클레임을 찾지 못해 사용자를 거부합니다. `raw`를 사용하여 프로바이더가 전송할 클레임을 가짜 사용자에게 지정하세요:

```rust
let _social = social::fake().with(
    Provider::Google,
    social::User::fake("google-123")
        .verified_email("taylor@example.com")
        .raw(json!({ "hd": "example.com" })),
);
```

<!-- To test a user who arrives with an unverified email address, use `unverified_email` instead of `verified_email`. To test a user who cancels, use `denied`. This test expects the callback from [When the user cancels](#when-the-user-cancels), which sends them back to the login page: -->
이메일 주소가 확인되지 않은 사용자를 테스트하려면 `verified_email` 대신 `unverified_email`을 사용하세요. 취소하는 사용자를 테스트하려면 `denied`을 사용하세요. 이 테스트는 [When the user cancels](#when-the-user-cancels)의 콜백이 사용자를 로그인 페이지로 돌려보낼 것으로 예상합니다:

```rust
let _social = social::fake().denied(Provider::Microsoft);

app.get("/auth/microsoft/callback").await.assert_redirect_to("/login");
```
