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
既存の Google、GitHub、Microsoft アカウントでログインできるようにすると、新しいパスワードを作る手間を減らせます。GitLab、Discord、自社の OAuth サーバーなども [add other providers](#adding-providers) から追加できます。`laravel::auth::social` モジュールは OAuth のリダイレクト、state の検証、プロフィール取得を処理し、ユーザーのプロバイダ ID、名前、メールアドレスを返します。アプリケーションは必要な値を保存し、[`Auth`](authentication.md#logging-in-a-user-you-already-have) でユーザーをログインさせられます。

<!-- Because social login stores OAuth state in the [session](session.md), register its routes in the `web` middleware group. -->
ソーシャルログインは OAuth の state を [session](session.md) に保存するため、ルートを `web` ミドルウェアグループに登録してください。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Before your users can log in with a provider, create an OAuth application in that provider's developer console. The console gives you a client ID and a client secret, which you add to your `.env` file. Add only the providers your application offers: -->
ユーザーがプロバイダでログインするには、先にその開発者コンソールで OAuth アプリケーションを作成します。発行されたクライアント ID とクライアントシークレットを `.env` に追加してください。アプリケーションで提供するプロバイダだけを追加します。

```ini
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
```

<!-- When you create the application, the console also asks for a callback URL. That's where the provider sends the user after they approve your application. Laravel expects `/auth/{provider}/callback` on your application's URL (for example, `https://example.com/auth/google/callback`). For local development, register `http://localhost:8000/auth/google/callback` too. -->
アプリケーションを作成するとき、コンソールではコールバック URL の入力も求められます。これは、ユーザーがアプリケーションを承認した後に、プロバイダーがユーザーをリダイレクトする先です。Laravel は、アプリケーションの URL 上の `/auth/{provider}/callback`（たとえば、`https://example.com/auth/google/callback`）を想定しています。ローカル開発では、`http://localhost:8000/auth/google/callback` も登録してください。

<!-- To use another callback URL, set `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI`, or `MICROSOFT_REDIRECT_URI` to the URL you registered with the provider, and give your [callback route](#routing) the same path. A path on its own is relative to your application's URL: -->
別のコールバック URL を使用するには、`GOOGLE_REDIRECT_URI`、`GITHUB_REDIRECT_URI`、または `MICROSOFT_REDIRECT_URI` にプロバイダーに登録した URL を設定し、[callback route](#routing) にも同じパスを指定してください。パスのみを指定した場合は、アプリケーションの URL からの相対パスになります:

```ini
GOOGLE_REDIRECT_URI=/login/google/callback
```

<a name="google"></a>
<!-- ### Google -->
### Google

<!-- In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**, and add your callback URL under **Authorized redirect URIs**. -->
[Google Cloud console](https://console.cloud.google.com/apis/credentials) で、種類が **ウェブ アプリケーション** の **OAuth クライアント ID** を作成し、**承認済みのリダイレクト URI** にコールバック URL を追加します。

<a name="github"></a>
<!-- ### GitHub -->
### GitHub

<!-- In your GitHub settings, open **Developer settings**, then **OAuth Apps**, and create a new application. Its **Authorization callback URL** is your callback URL. -->
GitHub の設定で **開発者設定**、**OAuth アプリ** の順に開き、新しいアプリケーションを作成します。**認可コールバック URL** にコールバック URL を指定します。

<!-- If your company runs GitHub Enterprise Server, create the OAuth app on that server instead and set `GITHUB_URL` to your server's address. Laravel will send users there to log in and read their profile from its `/api/v3` API: -->
自社で GitHub Enterprise Server を運用している場合は、そのサーバー上で OAuth アプリを作成し、`GITHUB_URL` にサーバーのアドレスを設定します。Laravel はユーザーをそのサーバーへ送ってログインさせ、`/api/v3` API からプロフィールを取得します。

```ini
GITHUB_URL=https://github.example.com
```

<a name="microsoft"></a>
<!-- ### Microsoft -->
### Microsoft

<!-- In the Microsoft Entra admin center, open **App registrations** and register a new application. Add your callback URL as a **Web** redirect URI, then create a client secret under **Certificates & secrets**. -->
Microsoft Entra 管理センターで **アプリの登録** を開き、新しいアプリケーションを登録します。コールバック URL を **Web** リダイレクト URI として追加し、**証明書とシークレット** でクライアントシークレットを作成します。

<!-- The **Supported account types** you pick must match `MICROSOFT_TENANT`: -->
選択する **サポートされているアカウントの種類** は `MICROSOFT_TENANT` と一致させる必要があります。

<!--
| `MICROSOFT_TENANT` | Who can log in |
| --- | --- |
| `common` | Anyone with a work, school, or personal Microsoft account. The default |
| `organizations` | Anyone with a work or school account |
| `consumers` | Anyone with a personal Microsoft account |
| A tenant ID | Only people in that one organization |
-->
| `MICROSOFT_TENANT` | ログインできるユーザー |
| --- | --- |
| `common` | 職場、学校、または個人の Microsoft アカウントを持つすべてのユーザー。デフォルト |
| `organizations` | 職場または学校のアカウントを持つすべてのユーザー |
| `consumers` | 個人用 Microsoft アカウントを持つすべてのユーザー |
| テナント ID | その組織に所属するユーザーのみ |

<!-- Under **Token configuration**, add the `xms_edov` optional claim to the ID token. This claim confirms that a work or school account's email address is verified by Microsoft; without it, Laravel treats those addresses as unverified and will not [link the accounts](#linking-existing-accounts) to existing users. Personal Microsoft accounts do not need this claim. -->
**トークン構成** で、ID トークンに省略可能な `xms_edov` クレームを追加します。このクレームは、職場や学校のアカウントのメールアドレスを Microsoft が検証したことを示します。ない場合、Laravel は未検証として扱い、既存ユーザーと [link the accounts](#linking-existing-accounts) でアカウントを連携しません。個人の Microsoft アカウントには不要です。

<a name="preparing-your-users-table"></a>
<!-- ## Preparing your users table -->
## Preparing your users table

<!-- Your `users` table needs `provider` and `provider_id` columns to store each user's linked social account, and a nullable `password` column for users who sign up without a password. This migration updates the default `users` table: -->
各ユーザーに紐づくソーシャルアカウントを保存するために、`users`テーブルには`provider`カラムと`provider_id`カラムが必要です。また、パスワードなしで登録するユーザーのために、NULLを許容する`password`カラムも必要です。このマイグレーションはデフォルトの`users`テーブルを更新します:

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
次に、`User`モデルにフィールドを追加し、パスワードを`Option`にします。`Provider`フィールドには、`google`や`github`のようなプロバイダ名を保存します:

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
パスワードを持つユーザーには、引き続きログインフォームが使えます。プロバイダ経由で登録したユーザーは、[password reset](passwords.md) でパスワードを設定するまでフォームからログインできません。

<a name="authentication"></a>
<!-- ## Authentication -->
## Authentication

<a name="routing"></a>
<!-- ### Routing -->
### Routing

<!-- To log users in with a provider, you need two routes: one that sends the user to the provider, and one that receives them when they come back. A `{provider}` parameter lets one pair of routes serve every provider. Add them to `src/routes/web.rs` in a [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) group, with your other guest-only pages: -->
プロバイダでログインさせるには、ユーザーをプロバイダに送るルートと、戻ってきたユーザーを受け取るルートが必要です。`{provider}` パラメータで、一組のルートから全プロバイダを扱えます。`src/routes/web.rs` の [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) グループに、他のゲスト専用ページとともに追加します。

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
リダイレクトハンドラーはプロバイダを `social::redirect` に渡し、そのログインページへユーザーを送ります。

```rust
// src/http/handlers/social.rs
use laravel::auth::social::{self, Provider};
use laravel::prelude::*;

pub async fn redirect(Params(provider): Params<Provider>) -> laravel::Result<Redirect> {
    social::redirect(provider)
}
```

<!-- `social::redirect` accepts `google`, `github`, `microsoft`, and the names of the [providers you add](#adding-providers). Any other name in the URL returns a `404`. A provider whose client ID and secret are not configured also returns `404` and logs a warning naming the missing environment variables. -->
`social::redirect` は `google`、`github`、`microsoft` と [providers you add](#adding-providers) で追加した名前を受け取ります。URL に他の名前を指定すると `404` を返します。クライアント ID とシークレットが未設定のプロバイダも `404` を返し、不足している環境変数名を警告ログに記録します。

<!-- Link to the redirect route from your login page. Inertia's `<Link>` works as well as a plain `<a>` tag. For a `<Link>` visit, `social::redirect` tells Inertia to leave your application with a full page load, since a background request can't follow the redirect to the provider: -->
ログインページからリダイレクトルートへリンクします。Inertia の `<Link>` は、通常の `<a>` タグと同様に使用できます。`<Link>` での遷移では、バックグラウンドリクエストがプロバイダへのリダイレクトを追えないため、`social::redirect` は Inertia にページ全体を読み込んでアプリケーション外へ移動するよう指示します。

```tsx
import { Link } from "@inertiajs/react";

<Link href="/auth/google/redirect">Continue with Google</Link>
<Link href="/auth/microsoft/redirect">Continue with Microsoft</Link>
```

<a name="logging-the-user-in"></a>
<!-- ### Logging the user in -->
### Logging the user in

<!-- When the user approves your application, the provider redirects them back to your callback route. `social::user` verifies that the callback state matches the current session's login attempt and fetches the user's profile from the provider. This callback handler creates the account on first login and signs the user in: -->
ユーザーがアプリケーションを承認すると、プロバイダはコールバックルートへ戻します。`social::user` は、コールバックの state が現在のセッションのログイン試行と一致することを検証し、プロバイダからプロフィールを取得します。次のコールバックハンドラーは、初回ログイン時にアカウントを作成してログインさせます。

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
ハンドラは、プロバイダでのIDを使って既存ユーザーを検索します。このIDは、ユーザーがそのプロバイダでメールアドレスを変更しても変わりません。必ず最初に`profile.provider`と`profile.id`でユーザーを検索し、メールアドレスだけでは検索しないでください。

<!-- The provider confirmed the new user's email address, so the handler marks it verified, and the user doesn't get a [verification email](verification.md). When the provider sends no verified address, the handler sends the user back to the login page with a message instead. -->
プロバイダが新規ユーザーのメールアドレスを確認済みなので、ハンドラーは検証済みとして記録し、[verification email](verification.md) を送信しません。検証済みアドレスがない場合は、メッセージを付けてログインページへ戻します。

<a name="linking-existing-accounts"></a>
<!-- ### Linking existing accounts -->
### Linking existing accounts

<!-- Someone who signed up with a password may later click **Continue with Google**. The handler above finds their account by email address, links it to their Google account, and logs them in. -->
パスワードで登録したユーザーが、後から **Google で続行** をクリックする場合があります。上のハンドラーはメールアドレスから既存アカウントを探し、Google アカウントと連携してログインさせます。

<!-- Before linking an account whose email address was never verified, the handler clears the account's password. Without that step, an attacker could register with someone else's email and a chosen password, wait for the real owner to sign in with Google, and then sign in using that password. Clearing the password also invalidates all existing sessions and remember cookies. Because the provider has verified ownership of the email address, the handler marks it verified; if the user later wants a password, they can set one via [password reset](passwords.md). -->
未検証のメールアドレスを持つアカウントを連携する前に、ハンドラーはそのパスワードを消去します。これを省くと、攻撃者が他人のメールと自分で決めたパスワードで登録し、本来の所有者が Google でログインした後、そのパスワードでログインできてしまいます。パスワードの消去は既存の全セッションとログイン保持 Cookie も無効化します。プロバイダがメールの所有権を確認したため、ハンドラーは検証済みとして記録します。後でパスワードが必要になれば、[password reset](passwords.md) から設定できます。

<!-- Only link accounts by an email address that `verified_email` returns. It returns the address only when the provider confirmed that the user controls it. An unverified address could be anyone's. For example, the administrator of any Microsoft organization can give one of their accounts your user's email address. Linking by that address would let them log in as your user. -->
アカウント連携には `verified_email` が返したメールアドレスだけを使ってください。これは、プロバイダがユーザーの所有権を確認した場合にだけアドレスを返します。未検証のアドレスは他人のものかもしれません。たとえば Microsoft 組織の管理者は、自分の組織のアカウントに別のユーザーのメールを設定できます。そのアドレスで連携すると、その管理者が当該ユーザーとしてログインできてしまいます。

<!-- When you need the email for display or contact purposes rather than account linking, read `profile.email`. It provides the address even when unverified, and `verified` indicates whether the provider confirmed ownership. -->
アカウント連携ではなく表示や連絡用にメールが必要なら、`profile.email` を読み取ります。未検証でもアドレスを取得でき、`verified` がプロバイダによる所有権確認の有無を示します。

<a name="when-the-user-cancels"></a>
<!-- ### When the user cancels -->
### When the user cancels

<!-- When a user declines on the provider's consent screen, `social::user` returns `social::Error::Denied`, which responds with `403` if propagated with `?`. To redirect the user back to the login page instead, match on the result in your callback handler: -->
ユーザーがプロバイダの同意画面で拒否すると、`social::user` は `social::Error::Denied` を返します。`?` で伝播すると `403` を返します。代わりにログインページへ戻すには、コールバックハンドラーで結果をパターンマッチします。

```rust
let profile = match social::user(provider).await {
    Ok(profile) => profile,
    Err(social::Error::Denied) => return Ok(redirect!(login::show)),
    Err(error) => return Err(error.into()),
};
```

<!-- Propagate the remaining errors with `?`. `Error::InvalidState` returns a `403` when the callback state does not match a login started in this session (for instance, reopening an old callback URL). `Error::Provider` returns a `502` when the provider returns an error or an untrusted response, and Laravel logs the details automatically. -->
残りのエラーは `?` で伝播させます。`Error::InvalidState` は、コールバックの state がこのセッションで開始されたログインと一致しない場合（たとえば、古いコールバック URL を再度開いた場合）、`403` を返します。`Error::Provider` は、プロバイダーがエラーまたは信頼できないレスポンスを返した場合、`502` を返し、Laravel が詳細を自動的にログに記録します。

<a name="access-scopes-and-optional-parameters"></a>
<!-- ### Access scopes and optional parameters -->
### Access scopes and optional parameters

<!-- Each provider asks for the user's profile and email address by default. To ask for more, like access to the user's GitHub repositories, start with `social::provider` and add scopes before redirecting. The scopes add to the defaults: -->
各プロバイダーは、デフォルトでユーザーのプロフィールとメールアドレスを要求します。ユーザーの GitHub リポジトリへのアクセスなど、追加の権限を要求するには、`social::provider` から始めて、リダイレクトする前にスコープを追加します。これらのスコープはデフォルトのスコープに追加されます。

```rust
use laravel::auth::social::{self, Provider};
use laravel::prelude::*;

pub async fn connect_github() -> laravel::Result<Redirect> {
    social::provider(Provider::GITHUB).scopes(["repo"]).redirect()
}
```

<!-- Some providers accept other parameters on the redirect. For example, `prompt=select_account` makes Google and Microsoft show their account chooser, even when the user is logged in to only one account: -->
一部のプロバイダはリダイレクト時に追加のパラメータを受け取ります。たとえば `prompt=select_account` は、一つのアカウントにしかログインしていなくても、Google と Microsoft にアカウント選択画面を表示させます。

```rust
social::provider(Provider::GOOGLE).with([("prompt", "select_account")]).redirect()
```

<!-- Social login sets `state`, `scope`, `redirect_uri`, and a few other parameters itself, and `with` panics if you pass one of them. Use `scopes` to ask for scopes. -->
ソーシャルログインは `state`、`scope`、`redirect_uri` などのパラメータを自動で設定し、これらを `with` に渡すとパニックになります。スコープの要求には `scopes` を使用してください。

<a name="dynamic-client-credentials"></a>
<!-- ### Dynamic client credentials -->
### Dynamic client credentials

<!-- By default, Laravel reads each provider's OAuth credentials from your `.env` file. If your application needs to load credentials dynamically at runtime (for example, in a multi-tenant app where each team stores its own OAuth client in the database), you may pass a `Credentials` struct to the `client` method on both the redirect and callback: -->
デフォルトでは、Laravel は各プロバイダの OAuth 認証情報を `.env` ファイルから読み取ります。アプリケーションが実行時に認証情報を動的に読み込む必要がある場合（たとえば、各チームが独自の OAuth クライアントをデータベースに保存するマルチテナントアプリケーションの場合）、リダイレクトとコールバックの両方で `client` メソッドに `Credentials` 構造体を渡すことができます。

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
`client` を使用する場合、Laravel はプロバイダの環境変数を無視するため、設定しなくてもかまいません。指定する各コールバック URL が OAuth プロバイダに登録されていることを確認してください。

<a name="retrieving-user-details"></a>
<!-- ## Retrieving user details -->
## Retrieving user details

<!-- `social::user` returns a `social::User` containing the profile fields returned by the provider: -->
`social::user` は、プロバイダーが返したプロフィールフィールドを含む `social::User` を返します。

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
| フィールド | 型 | 説明 |
| --- | --- | --- |
| `provider` | `Provider` | ユーザーがサインインに使用したプロバイダー |
| `id` | `String` | プロバイダーにおけるユーザーの固定ID |
| `name` | `Option<String>` | ユーザーのフルネーム |
| `nickname` | `Option<String>` | GitHubのユーザー名など、ユーザーのユーザー名（GoogleとMicrosoftの場合は`None`） |
| `email` | `Option<Email>` | メールアドレス（`email.address`）と、プロバイダーがそのアドレスを確認済みかどうか（`email.verified`） |
| `avatar` | `Option<String>` | ユーザーのアバター URL（Microsoft の場合は `None`） |
| `token` | `Token` | ユーザーに代わってプロバイダーの API を呼び出すための OAuth アクセストークン |
| `raw` | `serde_json::Value` | プロバイダーから返された生のクレームまたはプロフィールのペイロード |

<!-- `Token` holds the OAuth credentials: `access` (`String`), `refresh` (`Option<String>`), `expires_at` (`Option<Timestamp>`), and `scopes` (`Vec<String>`). If you need to call the provider's API later, store the `Token` in an [encrypted column](encryption.md#encrypted-lists-and-structs): -->
`Token` は OAuth 認証情報を保持します。`access`（`String`）、`refresh`（`Option<String>`）、`expires_at`（`Option<Timestamp>`）、`scopes`（`Vec<String>`）です。後でプロバイダーの API を呼び出す必要がある場合は、`Token` を [encrypted column](encryption.md#encrypted-lists-and-structs) に保存してください:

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
コールバックで `profile.token` を保存し、プロバイダ API を呼ぶときに `token.access` を読み取ります。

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
プロバイダーが送信するその他の情報については、コールバック内で `raw` を読み取ってください。Google と Microsoft の場合、`raw` にはユーザーの ID トークンのクレームが格納されます。GitHub の場合は、ユーザーの会社情報を含む GitHub の `/user` API のレスポンスが格納されます。

```rust
let company = profile.raw["company"].as_str();
```

<a name="restricting-logins-to-your-organization"></a>
<!-- ### Restricting logins to your organization -->
### Restricting logins to your organization

<!-- To let only your own organization's Microsoft accounts log in, set [`MICROSOFT_TENANT`](#microsoft) to your tenant ID. Microsoft then refuses everyone else. -->
自分の組織の Microsoft アカウントだけを許可するには、[`MICROSOFT_TENANT`](#microsoft) をテナント ID に設定します。Microsoft はそれ以外のユーザーを拒否します。

<!-- Google needs a check in your callback handler, right after `social::user` returns the profile. Google Workspace accounts carry their domain in the `hd` claim, which personal accounts don't have: -->
Google では、`social::user` がプロフィールを返した直後にコールバックハンドラーで検証します。Google Workspace アカウントは `hd` クレームにドメインを持ち、個人アカウントにはこのクレームがありません。

```rust
laravel::abort_if(profile.provider == Provider::GOOGLE && profile.raw["hd"] != "example.com", 403)?;
```

<!-- You may also pass `("hd", "example.com")` to [`with`](#access-scopes-and-optional-parameters), so Google's account chooser offers only your organization's accounts. Keep the check anyway, since anyone can remove the parameter from the URL. -->
[`with`](#access-scopes-and-optional-parameters) に `("hd", "example.com")` を渡すと、Google の選択画面に組織のアカウントだけを表示できます。ただし、誰でも URL からこのパラメータを削除できるため、検証は必ず残してください。

<a name="adding-providers"></a>
<!-- ## Adding providers -->
## Adding providers

<!-- If your users sign in through a service Laravel doesn't include out of the box (GitLab, Okta, Keycloak, and so on), you may register your own OAuth 2.0 provider under any name you choose. Once registered, `social::redirect`, `social::user`, and `social::fake` accept that name alongside `google`, so the routes, callback handler, and tests on this page work without changes. Register `/auth/gitlab/callback` as the provider's callback URL, as you would for Google. -->
ユーザーが Laravel に標準で含まれていないサービス（GitLab、Okta、Keycloak など）を通じてサインインする場合は、独自の OAuth 2.0 プロバイダーを任意の名前で登録できます。登録すると、`social::redirect`、`social::user`、`social::fake` は `google` に加えてその名前も受け付けるため、このページのルート、コールバックハンドラー、テストは変更せずに動作します。Google の場合と同様に、`/auth/gitlab/callback` をプロバイダーのコールバック URL として登録してください。

<!-- Laravel handles OAuth state, PKCE, session verification, and token exchange for custom providers automatically. -->
Laravel は、カスタムプロバイダーの OAuth state、PKCE、セッション検証、トークン交換を自動的に処理します。

<!-- To add a provider, implement the `social::Driver` trait. Your driver supplies the provider's authorization URL, token URL, and default scopes, and its `user` method loads the user's profile from the issued tokens. For example, this GitLab driver reads its server's address from a field so it works with both `gitlab.com` and a self-hosted GitLab instance: -->
プロバイダを追加するには `social::Driver` トレイトを実装します。ドライバは認可 URL、トークン URL、デフォルトスコープを提供し、`user` メソッドで発行されたトークンからプロフィールを取得します。次の GitLab ドライバはサーバーアドレスをフィールドから読むため、`gitlab.com` とセルフホストの両方で使えます。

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
`tokens.user_info` は、GitLab、Okta、Keycloak、Auth0 のいずれも提供している OpenID Connect のユーザー情報エンドポイントからプロフィールを取得します。`sub` を `id` に、`preferred_username` を `nickname` に、`picture` を `avatar` に、`name`、`email`、`email_verified` をそれぞれ同名のフィールドにマッピングします。また、すべてのクレームを `raw` に保持するため、GitLab の `groups` などの追加のクレームも読み取れます。プロバイダーがこれらの標準クレームを返すように、`scopes` に `openid` スコープを含めてください。

<!-- Give the server's address a [configuration section](configuration.md#your-own-config-sections) of its own, next to your other services, so each environment may set it in `.env`: -->
各環境で `.env` にサーバーのアドレスを設定できるように、他のサービスと並べて、サーバーのアドレス専用の [configuration section](configuration.md#your-own-config-sections) を用意してください:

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
続いて `src/app.rs` で名前を指定してドライバを登録します。`social().extend` に渡すクロージャはアプリケーションの設定を受け取るため、そのセクションを読み取れます。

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
Laravel はプロバイダ名に基づく環境変数からクライアント ID とシークレットを読み取ります。`-` は `_` に置換するため、`gitlab-work` は `GITLAB_WORK_CLIENT_ID` を読みます。

```ini
GITLAB_URL=https://gitlab.example.com
GITLAB_CLIENT_ID=
GITLAB_CLIENT_SECRET=
```

<!-- Until both credentials are set, the provider's routes return `404` and log a warning naming the missing variables. To request additional scopes for a single login, pass them to [`scopes`](#access-scopes-and-optional-parameters). -->
両方の認証情報が設定されるまで、そのルートは `404` を返し、不足する変数名を警告ログに記録します。一回のログインで追加スコープを要求するには、[`scopes`](#access-scopes-and-optional-parameters) に渡します。

<!-- Registering a provider under `google`, `github`, or `microsoft` replaces Laravel's built-in driver. If you are shipping a provider in a [package](packages.md), call `app.social().extend(..)` from your service provider's `register` method instead. Application registrations run after packages, so an application may always override a package's provider by registering its own under the same name. -->
`google`、`github`、`microsoft` の名前で登録すると Laravel の組み込みドライバを置き換えます。[package](packages.md) として提供する場合は、サービスプロバイダの `register` メソッドから `app.social().extend(..)` を呼びます。アプリケーションの登録はパッケージより後に実行されるため、同名で登録すればパッケージのプロバイダを上書きできます。

<!--
> [!WARNING]
> `verified_email` trusts the provider's `email_verified` claim. On a provider that someone else administers, such as a customer's Okta organization, that administrator decides which addresses count as verified. [Link existing accounts](#linking-existing-accounts) by email address only through providers whose administrators you trust.
-->
> [!WARNING]
> `verified_email` は、プロバイダーの `email_verified` クレームを信頼します。顧客の Okta 組織など、他者が管理するプロバイダーでは、どのアドレスを検証済みとみなすかはその管理者が決定します。メールアドレスによる [Link existing accounts](#linking-existing-accounts) は、管理者を信頼できるプロバイダーを通じてのみ行ってください。

<a name="reading-profiles-from-the-providers-api"></a>
<!-- ### Reading profiles from the provider's API -->
### Reading profiles from the provider's API

<!-- Some providers return their own JSON format instead of OpenID Connect's standard claims. For example, Discord stores the handle in `username` and reports email verification in `verified`. For a provider like Discord, fetch the user's profile with the [HTTP client](http-client.md) inside `user` and map the fields onto a `social::Profile`: -->
一部のプロバイダは OpenID Connect の標準クレームではなく、独自の JSON 形式を返します。たとえば Discord はユーザー名を `username`、メールの検証状態を `verified` に格納します。この場合は、`user` 内で [HTTP client](http-client.md) を使ってプロフィールを取得し、`social::Profile` に対応させます。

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
Laravel は `Profile` にプロバイダ名とアクセストークンを加え、`social::user` が返す `social::User` を組み立てます。`user` がエラーや空の `id` を返すと、ログインは `502` レスポンスで失敗し、エラーが報告されます。[account linking](#linking-existing-accounts) がこの値に依存するため、プロバイダが明示的に検証済みと報告した場合だけ `verified: true` を設定してください。

<!-- If a provider returns an OpenID Connect ID token alongside the access token, as Google does, you may decode its claims with `tokens.id_token()` instead of calling an API. Laravel verifies that the ID token was issued to your client ID, and your `user` method should verify its `iss` (issuer) claim. -->
Google のようにアクセストークンとともに OpenID Connect ID トークンを返す場合、API 呼び出しの代わりに `tokens.id_token()` でクレームをデコードできます。Laravel は ID トークンが自分のクライアント ID に発行されたことを検証します。`user` メソッドでは `iss`（発行者）クレームも検証してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Your tests shouldn't log in to Google. `social::fake()` replaces every provider for as long as you hold the handle it returns. While it does, `social::redirect` sends the user to a fake URL, and `social::user` returns the user you give it, without asking the provider or checking the session. -->
テストでは Google にログインしないでください。`social::fake()` は、返したハンドルを保持する間、すべてのプロバイダを置き換えます。その間、`social::redirect` はフェイク URL へ送り、`social::user` はプロバイダへの問い合わせやセッション検証をせず、指定したユーザーを返します。

<!-- Build that user with `social::User::fake`, which takes the provider's ID for the user: -->
プロバイダ側のユーザー ID を受け取る `social::User::fake` で、そのユーザーを生成します。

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
偽のユーザーの `raw` は `null` なので、それを読み取るコード（[`hd` check](#restricting-logins-to-your-organization) など）はクレームを見つけられず、そのユーザーを拒否します。`raw` を使って、プロバイダーが送信するクレームを偽のユーザーに付与してください:

```rust
let _social = social::fake().with(
    Provider::GOOGLE,
    social::User::fake("google-123")
        .verified_email("taylor@example.com")
        .raw(json!({ "hd": "example.com" })),
);
```

<!-- To test a user who arrives with an unverified email address, use `unverified_email` instead of `verified_email`. To test a user who cancels, use `denied`. This test expects the callback from [When the user cancels](#when-the-user-cancels), which sends them back to the login page: -->
未検証のメールを持つユーザーをテストするには、`verified_email` の代わりに `unverified_email` を使います。キャンセルするユーザーには `denied` を使います。次のテストは、[When the user cancels](#when-the-user-cancels) のログインページへ戻すコールバックを前提とします。

```rust
let _social = social::fake().denied(Provider::MICROSOFT);

app.get("/auth/microsoft/callback").await.assert_redirect_to("/login");
```

<!-- `social::fake()` also accepts the names of any [providers you add](#adding-providers): `.with("gitlab", social::User::fake("1234"))`. -->
`social::fake()` は、任意の [providers you add](#adding-providers) の名前も受け付けます: `.with("gitlab", social::User::fake("1234"))`。
