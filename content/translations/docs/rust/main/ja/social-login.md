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
アプリケーションを初めて試すユーザーは、また新たにパスワードを考えたくないかもしれません。**Google で続行**ボタンがあれば、すでに持っているアカウントで登録し、後からワンクリックで再びログインできます。`laravel::auth::social` モジュールを使うと、ユーザーは Google、GitHub、Microsoft のアカウントでログインできます。このモジュールはユーザーをプロバイダーに送り、返されたレスポンスを確認して、ユーザーの ID、名前、メールアドレスを提供します。保存する情報を決めたら、他のログインの場合と同様に、[`Auth`](authentication.md#logging-in-a-user-you-already-have) を使ってユーザーをログインさせます。

<!-- Social login keeps each login's state in the [session](session.md), so put its routes in the `web` group. -->
ソーシャルログインは各ログインの状態を [session](session.md) に保持するため、そのルートは `web` グループに配置してください。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Before your users can log in with a provider, create an OAuth application in that provider's developer console. The console gives you a client ID and a client secret, which you add to your `.env` file. Add only the providers your application offers: -->
ユーザーがプロバイダーを使ってログインできるようにするには、まずそのプロバイダーの開発者コンソールで OAuth アプリケーションを作成します。コンソールからクライアント ID とクライアントシークレットが提供されるので、それらを `.env` ファイルに追加します。アプリケーションで提供するプロバイダーのみを追加してください。

```ini
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
```

<!-- When you create the application, the console also asks for a callback URL. That's where the provider sends the user after they approve your application. Laravel expects `/auth/{provider}/callback` on your application's URL, such as `https://example.com/auth/google/callback`. For local development, register `http://localhost:8000/auth/google/callback` too. -->
アプリケーションを作成するとき、コンソールではコールバック URL も求められます。これは、ユーザーがアプリケーションを承認した後に、プロバイダーがユーザーを送り返す先です。Laravel は、`https://example.com/auth/google/callback` のように、アプリケーションの URL 上の `/auth/{provider}/callback` を想定しています。ローカル開発では、`http://localhost:8000/auth/google/callback` も登録してください。

<!-- To use another callback URL, set `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI`, or `MICROSOFT_REDIRECT_URI` to the URL you registered with the provider, and give your [callback route](#routing) the same path. A path on its own is relative to your application's URL: -->
別のコールバック URL を使うには、`GOOGLE_REDIRECT_URI`、`GITHUB_REDIRECT_URI`、または `MICROSOFT_REDIRECT_URI` にプロバイダーに登録した URL を設定し、[callback route](#routing) にも同じパスを指定してください。パスだけを指定した場合は、アプリケーションの URL からの相対パスになります。

```ini
GOOGLE_REDIRECT_URI=/login/google/callback
```

<a name="google"></a>
<!-- ### Google -->
### Google

<!-- In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**, and add your callback URL under **Authorized redirect URIs**. -->
[Google Cloud console](https://console.cloud.google.com/apis/credentials) で、種類が **ウェブ アプリケーション**の **OAuth クライアント ID** を作成し、**承認済みのリダイレクト URI** にコールバック URL を追加します。

<a name="github"></a>
<!-- ### GitHub -->
### GitHub

<!-- In your GitHub settings, open **Developer settings**, then **OAuth Apps**, and create a new application. Its **Authorization callback URL** is your callback URL. -->
GitHub の設定で、**開発者設定**、**OAuth アプリ**の順に開き、新しいアプリケーションを作成します。その**認可コールバック URL** が、あなたのコールバック URL です。

<a name="microsoft"></a>
<!-- ### Microsoft -->
### Microsoft

<!-- In the Microsoft Entra admin center, open **App registrations** and register a new application. Add your callback URL as a **Web** redirect URI, then create a client secret under **Certificates & secrets**. -->
Microsoft Entra 管理センターで **アプリの登録** を開き、新しいアプリケーションを登録します。コールバック URL を **Web** リダイレクト URI として追加し、**証明書とシークレット** でクライアント シークレットを作成します。

<!-- The **Supported account types** you pick must match `MICROSOFT_TENANT`: -->
選択する **サポートされているアカウントの種類** は、`MICROSOFT_TENANT` と一致している必要があります:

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

<!-- Under **Token configuration**, add the `xms_edov` optional claim to the ID token. The claim tells Laravel whether a work or school account's email address belongs to the person logging in. Without it, Laravel reports those addresses as unverified, and your application can't [link the accounts](#linking-existing-accounts) to existing users. Personal Microsoft accounts don't need the claim. -->
**トークン構成**で、ID トークンに `xms_edov` オプションの要求を追加します。この要求は、職場または学校アカウントのメールアドレスがログインしている本人のものかどうかを Laravel に伝えます。この要求がないと、Laravel はそれらのアドレスを未確認として報告し、アプリケーションは既存のユーザーに [link the accounts](#linking-existing-accounts) できません。個人用 Microsoft アカウントには、この要求は必要ありません。

<a name="preparing-your-users-table"></a>
<!-- ## Preparing your users table -->
## Preparing your users table

<!-- Your users table needs to record which provider account belongs to each user, so add `provider` and `provider_id` columns. Users who sign up through a provider have no password, so make the `password` column nullable too. This migration changes the skeleton's `users` table: -->
users テーブルには、各ユーザーがどのプロバイダーアカウントを所有しているかを記録する必要があるため、`provider` カラムと `provider_id` カラムを追加します。プロバイダー経由で登録したユーザーにはパスワードがないため、`password` カラムも NULL を許可するようにします。このマイグレーションは、スケルトンの `users` テーブルを変更します。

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
次に、`User` モデルにフィールドを追加し、そのパスワードを `Option` にします。`Provider` フィールドには、`google`、`github`、または `microsoft` が格納されます。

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
パスワードを持つユーザーは、引き続きログインフォームを使用できます。プロバイダー経由で登録したユーザーは、[password reset](passwords.md) でパスワードを設定するまで、フォームからログインできません。

<a name="authentication"></a>
<!-- ## Authentication -->
## Authentication

<a name="routing"></a>
<!-- ### Routing -->
### Routing

<!-- To log users in with a provider, you need two routes: one that sends the user to the provider, and one that receives them when they come back. A `{provider}` parameter lets one pair of routes serve every provider. Add them to `src/routes/web.rs` in a [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) group, with your other guest-only pages: -->
プロバイダーを使ってユーザーをログインさせるには、ユーザーをプロバイダーに送るルートと、戻ってきたユーザーを受け入れるルートの 2 つが必要です。`{provider}` パラメーターを使うと、1 組のルートですべてのプロバイダーに対応できます。他のゲスト専用ページとともに、`src/routes/web.rs` の [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) グループにこれらを追加します。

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
リダイレクトハンドラーはプロバイダーを `social::redirect` に渡し、これがユーザーをプロバイダーのログインページに送ります。

```rust
// src/http/handlers/social.rs
use laravel::auth::social::{self, Provider};
use laravel::prelude::*;

pub async fn redirect(Params(provider): Params<Provider>) -> laravel::Result<Redirect> {
    social::redirect(provider)
}
```

<!-- `Params<Provider>` accepts `google`, `github`, and `microsoft`, so a request for any other provider gets a `404`. A provider whose client ID and secret you haven't set gets a `404` too, and a warning in your log names the variables to set. -->
`Params<Provider>` は `google`、`github`、`microsoft` を受け付けるため、それ以外のプロバイダーへのリクエストには `404` が返されます。クライアント ID とシークレットを設定していないプロバイダーにも `404` が返され、ログの警告に設定すべき変数名が示されます。

<!-- Link to the redirect route from your login page. Inertia's `<Link>` works as well as a plain `<a>` tag. For a `<Link>` visit, `social::redirect` tells Inertia to leave your application with a full page load, since a background request can't follow the redirect to the provider: -->
ログインページからリダイレクトルートへのリンクを設置します。通常の `<a>` タグと同様に、Inertia の `<Link>` も使えます。`<Link>` によるアクセスでは、バックグラウンドリクエストがプロバイダーへのリダイレクトをたどれないため、`social::redirect` はページ全体を読み込んでアプリケーションから離れるよう Inertia に指示します。

```tsx
import { Link } from "@inertiajs/react";

<Link href="/auth/google/redirect">Continue with Google</Link>
<Link href="/auth/microsoft/redirect">Continue with Microsoft</Link>
```

<a name="logging-the-user-in"></a>
<!-- ### Logging the user in -->
### Logging the user in

<!-- When the user approves your application, the provider sends them back to your callback route. There, `social::user` checks that the callback belongs to a login this user's session started, then asks the provider who the user is. This callback handler, in the same file, creates the user's account on their first visit and logs them in: -->
ユーザーがアプリケーションを承認すると、プロバイダーはユーザーをコールバックルートに戻します。そこで、`social::user` はコールバックがこのユーザーのセッションで開始されたログインに対応することを確認し、プロバイダーにユーザーが誰であるかを問い合わせます。同じファイル内にあるこのコールバックハンドラーは、初回アクセス時にユーザーのアカウントを作成し、ログインさせます。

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
このハンドラーは、再訪したユーザーをプロバイダー側の ID で検索します。この ID は、ユーザーがプロバイダー側でメールアドレスを変更しても変わりません。ユーザーを検索するときは、必ず最初に `profile.provider` と `profile.id` を使用し、メールアドレスだけで検索しないでください。

<!-- The provider confirmed the new user's email address, so the handler marks it verified, and the user doesn't get a [verification email](verification.md). When the provider sends no verified address, the handler sends the user back to the login page with a message instead. -->
プロバイダーが新規ユーザーのメールアドレスを確認済みなので、ハンドラーはそのアドレスを確認済みとしてマークし、ユーザーには [verification email](verification.md) が送信されません。プロバイダーが確認済みのアドレスを送信しない場合、ハンドラーは代わりにメッセージを添えてユーザーをログインページに戻します。

<a name="linking-existing-accounts"></a>
<!-- ### Linking existing accounts -->
### Linking existing accounts

<!-- Someone who signed up with a password may later click **Continue with Google**. The handler above finds their account by email address, links it to their Google account, and logs them in. -->
パスワードを使って登録したユーザーが、後から **Google で続行** をクリックすることがあります。上記のハンドラーは、メールアドレスでそのユーザーのアカウントを検索し、Google アカウントに紐付けてログインさせます。

<!-- Before it links an account whose email address your application never verified, the handler removes the account's password. Without that step, an attacker could sign up with someone else's address and a password of their choosing, wait for the address's owner to log in with Google, and then log in to the owner's account with that password. Removing the password also logs out every session and remember cookie made with it. The provider just proved who owns the address, so the handler marks it verified. If the owner wants a password, they can set one with a [password reset](passwords.md). -->
アプリケーションでメールアドレスを一度も確認していないアカウントを紐付ける前に、ハンドラーはそのアカウントのパスワードを削除します。この手順がなければ、攻撃者は他人のアドレスと自分で選んだパスワードで登録し、そのアドレスの所有者が Google でログインするのを待ってから、そのパスワードで所有者のアカウントにログインできてしまいます。パスワードを削除すると、そのパスワードで作成されたすべてのセッションとログイン状態を保持する Cookie もログアウトされます。プロバイダーがアドレスの所有者を証明したので、ハンドラーはそのアドレスを確認済みとしてマークします。所有者がパスワードを希望する場合は、[password reset](passwords.md) で設定できます。

<!-- Only link accounts by an email address that `verified_email` returns. It returns the address only when the provider confirmed that the user controls it. An unverified address could be anyone's. For example, the administrator of any Microsoft organization can give one of their accounts your user's email address. Linking by that address would let them log in as your user. -->
アカウントの紐付けには、`verified_email` が返すメールアドレスだけを使用してください。これは、ユーザーがそのアドレスを管理していることをプロバイダーが確認した場合にのみ、アドレスを返します。未確認のアドレスは誰のものかわかりません。たとえば、どの Microsoft 組織の管理者でも、自分が管理するアカウントのいずれかに、あなたのユーザーのメールアドレスを割り当てることができます。そのアドレスで紐付けると、その管理者があなたのユーザーとしてログインできてしまいます。

<!-- When you need the address for something else, such as a contact address, read `profile.email`. It holds the address even when the provider didn't verify it, and its `verified` field says whether the provider did. -->
連絡先アドレスなど、別の用途でアドレスが必要な場合は、`profile.email` を読み取ってください。プロバイダーが確認していない場合でもアドレスが格納されており、その `verified` フィールドがプロバイダーによる確認の有無を示します。

<a name="when-the-user-cancels"></a>
<!-- ### When the user cancels -->
### When the user cancels

<!-- When the user declines on the provider's consent screen, `social::user` returns `social::Error::Denied`. Returned with `?`, it responds with a `403`. Most applications send the user back to the login page instead, by replacing the first line of the callback handler with a `match`: -->
ユーザーがプロバイダーの同意画面で拒否すると、`social::user` は `social::Error::Denied` を返します。これを `?` で返すと、`403` で応答します。ほとんどのアプリケーションでは、代わりにコールバックハンドラーの最初の行を `match` に置き換えて、ユーザーをログインページに戻します。

```rust
let profile = match social::user(provider).await {
    Ok(profile) => profile,
    Err(social::Error::Denied) => return Ok(Redirect::route(login::show, ())),
    Err(error) => return Err(error.into()),
};
```

<!-- You may return the other errors with `?`. `Error::InvalidState`, a `403`, means the callback doesn't belong to a login from this session, such as when someone opens an old callback URL again. `Error::Provider`, a `502`, means the provider failed or sent a response that Laravel doesn't trust. Laravel reports it, so you'll find the reason in your logs. -->
その他のエラーは `?` で返すことができます。`403` である `Error::InvalidState` は、古いコールバック URL を再び開いた場合など、コールバックがこのセッションからのログインに属していないことを意味します。`502` である `Error::Provider` は、プロバイダーで障害が発生したか、Laravel が信頼しないレスポンスを送信したことを意味します。Laravel がこれを報告するため、ログで理由を確認できます。

<a name="access-scopes-and-optional-parameters"></a>
<!-- ### Access scopes and optional parameters -->
### Access scopes and optional parameters

<!-- Each provider asks for the user's profile and email address by default. To ask for more, such as access to the user's GitHub repositories, start with `social::provider` and add scopes before redirecting. The scopes add to the defaults: -->
各プロバイダーは、デフォルトでユーザーのプロフィールとメールアドレスを要求します。ユーザーの GitHub リポジトリへのアクセスなど、追加の権限を要求するには、`social::provider` から始め、リダイレクトする前にスコープを追加します。これらのスコープはデフォルトのスコープに追加されます。

```rust
use laravel::auth::social::{self, Provider};
use laravel::prelude::*;

pub async fn connect_github() -> laravel::Result<Redirect> {
    social::provider(Provider::GitHub).scopes(["repo"]).redirect()
}
```

<!-- Some providers accept other parameters on the redirect. For example, `prompt=select_account` makes Google and Microsoft show their account chooser, even when the user is logged in to only one account: -->
一部のプロバイダーは、リダイレクト時に他のパラメーターを受け付けます。たとえば、`prompt=select_account` を指定すると、ユーザーが 1 つのアカウントにしかログインしていない場合でも、Google と Microsoft はアカウント選択画面を表示します。

```rust
social::provider(Provider::Google).with([("prompt", "select_account")]).redirect()
```

<!-- Social login sets `state`, `scope`, `redirect_uri`, and a few other parameters itself, and `with` panics if you pass one of them. Use `scopes` to ask for scopes. -->
ソーシャルログインは `state`、`scope`、`redirect_uri` および他のいくつかのパラメーターを自動で設定するため、そのいずれかを渡すと `with` はパニックを起こします。スコープを要求するには `scopes` を使用してください。

<a name="retrieving-user-details"></a>
<!-- ## Retrieving user details -->
## Retrieving user details

<!-- `social::user` returns a `social::User`. These are its fields: -->
`social::user` は `social::User` を返します。そのフィールドは次のとおりです。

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
| フィールド | 型 | 格納される内容 |
| --- | --- | --- |
| `provider` | `Provider` | ユーザーがログインに使用したプロバイダー |
| `id` | `String` | プロバイダー側のユーザーID。変更されることはありません |
| `name` | `Option<String>` | ユーザーのフルネーム |
| `nickname` | `Option<String>` | ユーザーの GitHub ユーザー名。Google と Microsoft にはありません |
| `email` | `Option<Email>` | メールアドレス（`email.address`）と、プロバイダーがそのメールアドレスを検証したかどうか（`email.verified`） |
| `avatar` | `Option<String>` | Google と GitHub から取得したユーザーの画像の URL |
| `token` | `Token` | ユーザーに代わってプロバイダーの API を呼び出すためのアクセストークン |
| `raw` | `serde_json::Value` | プロバイダーが提供したユーザーに関するすべての情報 |

<!-- The token's `access` field is the token itself. `refresh` and `expires_at` are set when the provider sends them, and `scopes` lists the scopes the user granted. If you call the provider's API later, store the `Token` in an encrypted column, as [Lists and structs](encryption.md#encrypted-lists-and-structs) shows. -->
トークンの `access` フィールドはトークンそのものです。`refresh` と `expires_at` はプロバイダーから送信された場合に設定され、`scopes` にはユーザーが許可したスコープが列挙されます。後でプロバイダーの API を呼び出す場合は、[Lists and structs](encryption.md#encrypted-lists-and-structs) に示されているように、`Token` を暗号化されたカラムに保存してください。

<!-- For anything else the provider sends, read `raw` in your callback. For Google and Microsoft, `raw` holds the claims of the user's ID token. For GitHub, it holds the response of GitHub's `/user` API, which includes the user's company: -->
プロバイダーが送信するその他の情報については、コールバック内で `raw` を読み取ってください。Google と Microsoft の場合、`raw` にはユーザーの ID トークンのクレームが格納されます。GitHub の場合は、ユーザーの会社情報を含む GitHub の `/user` API のレスポンスが格納されます。

```rust
let company = profile.raw["company"].as_str();
```

<a name="restricting-logins-to-your-organization"></a>
<!-- ### Restricting logins to your organization -->
### Restricting logins to your organization

<!-- To let only your own organization's Microsoft accounts log in, set [`MICROSOFT_TENANT`](#microsoft) to your tenant ID. Microsoft then refuses everyone else. -->
自分の組織の Microsoft アカウントだけがログインできるようにするには、[`MICROSOFT_TENANT`](#microsoft) にテナント ID を設定してください。すると、Microsoft はそれ以外のすべてのユーザーを拒否します。

<!-- Google needs a check in your callback handler, right after `social::user` returns the profile. Google Workspace accounts carry their domain in the `hd` claim, which personal accounts don't have: -->
Google では、`social::user` がプロフィールを返した直後に、コールバックハンドラー内でチェックする必要があります。Google Workspace アカウントでは、`hd` クレームにドメインが含まれますが、個人アカウントにはこのクレームがありません。

```rust
laravel::abort_if(provider == Provider::Google && profile.raw["hd"] != "example.com", 403)?;
```

<!-- You may also pass `("hd", "example.com")` to [`with`](#access-scopes-and-optional-parameters), so Google's account chooser offers only your organization's accounts. Keep the check anyway, since anyone can remove the parameter from the URL. -->
[`with`](#access-scopes-and-optional-parameters) に `("hd", "example.com")` を渡すことで、Google のアカウント選択画面に組織のアカウントだけを表示させることもできます。ただし、誰でも URL からパラメーターを削除できるため、チェックは引き続き行ってください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Your tests shouldn't log in to Google. `social::fake()` replaces every provider for as long as you hold the handle it returns. While it does, `social::redirect` sends the user to a fake URL, and `social::user` returns the user you give it, without asking the provider or checking the session. -->
テストで Google にログインすべきではありません。`social::fake()` は、返されたハンドルを保持している間、すべてのプロバイダーを置き換えます。その間、`social::redirect` はユーザーを偽の URL に送り、`social::user` はプロバイダーへの問い合わせやセッションのチェックを行わずに、指定したユーザーを返します。

<!-- Build that user with `social::User::fake`, which takes the provider's ID for the user: -->
そのユーザーは、プロバイダーが割り当てたユーザー ID を受け取る `social::User::fake` で作成します。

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
偽のユーザーの `raw` は `null` なので、[`hd` check](#restricting-logins-to-your-organization) などの、それを読み取るコードではクレームが見つからず、ユーザーが拒否されます。`raw` を使って、プロバイダーが送信するはずのクレームを偽のユーザーに設定してください。

```rust
let _social = social::fake().with(
    Provider::Google,
    social::User::fake("google-123")
        .verified_email("taylor@example.com")
        .raw(json!({ "hd": "example.com" })),
);
```

<!-- To test a user who arrives with an unverified email address, use `unverified_email` instead of `verified_email`. To test a user who cancels, use `denied`. This test expects the callback from [When the user cancels](#when-the-user-cancels), which sends them back to the login page: -->
未確認のメールアドレスでアクセスするユーザーをテストするには、`verified_email` の代わりに `unverified_email` を使用します。キャンセルするユーザーをテストするには、`denied` を使用します。このテストでは、[When the user cancels](#when-the-user-cancels) からのコールバックを想定しており、ユーザーはログインページに戻されます:

```rust
let _social = social::fake().denied(Provider::Microsoft);

app.get("/auth/microsoft/callback").await.assert_redirect_to("/login");
```
