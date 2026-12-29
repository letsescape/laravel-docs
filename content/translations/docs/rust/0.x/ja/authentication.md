<!-- # Authentication -->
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
<!-- ## Introduction -->
## Introduction

<!-- Laravel provides built-in authentication backed by [sessions](session.md) and "remember me" cookies, along with [password resets](passwords.md) and [email verification](verification.md), while letting your application control its own login pages and forms. If you want users to sign in with Google, GitHub, or Microsoft, check out the [Social login](social-login.md) guide. -->
Laravel は [sessions](session.md) と「ログイン状態を保持する」Cookie による組み込み認証、[password resets](passwords.md)、[email verification](verification.md) を提供し、ログインページやフォームはアプリケーション側で制御できます。Google、GitHub、Microsoft でのログインを提供するには、[Social login](social-login.md) ガイドを参照してください。

<!-- Authentication works through a "guard" and a "user provider". The guard identifies the user for each incoming request, while the provider loads that user from storage, typically your `users` table. The session guard uses a cookie on `web` routes. On `api` routes, you may [issue personal access tokens or share your frontend's session](api-authentication.md). -->
認証は「ガード」と「ユーザプロバイダ」を通じて機能します。ガードは受信したリクエストごとにユーザを識別し、プロバイダはストレージからそのユーザを読み込みます。通常は`users`テーブルから読み込みます。セッションガードは`web`ルートでCookieを使用します。`api`ルートでは、パーソナルアクセストークンを発行するか、フロントエンドのセッションを共有できます（[issue personal access tokens or share your frontend's session](api-authentication.md)）。

<!-- Once authentication determines who the user is, [authorization](authorization.md) decides which actions they are permitted to perform. -->
認証でユーザーを特定した後、[authorization](authorization.md) がそのユーザーに許可される操作を判断します。

<a name="setting-up"></a>
<!-- ## Setting up -->
## Setting up

<!-- New applications include a `User` model, a `users` migration, and the session guard registered in `src/app.rs`, while leaving login, registration, and logout routes up to your application. The sections below walk through each piece so you can customize them, like signing users in by username instead of email. -->
新しいアプリケーションには、`User`モデル、`users`マイグレーション、`src/app.rs`に登録されたセッションガードが含まれていますが、ログイン、登録、ログアウトのルートはアプリケーション側で定義します。以下のセクションでは、メールアドレスの代わりにユーザー名でログインできるようにするなど、各部分をカスタマイズできるように、それぞれを順に説明します。

<a name="your-user-type"></a>
<!-- ### Your user type -->
### Your user type

<!-- Your user is a [model](models.md) that derives `Authenticatable`. The derive reads the user's ID, password hash, and remember token from the `id`, `password`, and `remember_token` fields. The default `User` model in `src/models/user.rs` looks like this: -->
ユーザーは、`Authenticatable`を導出する[model](models.md)です。deriveは、`id`、`password`、`remember_token`フィールドからユーザーのID、パスワードハッシュ、リメンバートークンを読み取ります。`src/models/user.rs`のデフォルトの`User`モデルは次のようになります：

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

<!-- Neither `PasswordHash` nor `RememberToken` implements `Serialize`, so `User` compiles only once you skip both fields. That way, neither the password hash nor the remember token can leak into a page or JSON response. -->
`PasswordHash`と`RememberToken`はいずれも`Serialize`を実装していないため、両方のフィールドをスキップして初めて`User`がコンパイルされます。これにより、パスワードハッシュもリメンバートークンもページやJSONレスポンスに漏れることはありません。

<!-- Users log in with their email address. To log them in by another column, like a username, mark its field with `#[auth(username)]`. -->
ユーザーはメールアドレスでログインします。ユーザー名など、別のカラムでログインできるようにするには、そのフィールドに`#[auth(username)]`を付けます。

<!-- The `users` table needs a `password` column and a nullable `remember_token` column. The default migration creates both: -->
`users`テーブルには、`password`カラムとNULLを許容する`remember_token`カラムが必要です。デフォルトのマイグレーションは両方を作成します:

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
<!-- ### Registering the session guard -->
### Registering the session guard

<!-- The session guard keeps the logged-in user's ID in the session, and asks a provider for the user on each request. When your users are a model, the provider is `model::Users`, which finds them with the model's queries. Register the guard with it in `src/app.rs`: -->
セッションガードはログインしたユーザーの ID をセッションに保存し、リクエストごとにプロバイダへユーザーを要求します。ユーザーがモデルの場合、モデルのクエリで検索する `model::Users` がプロバイダになります。`src/app.rs` でこのプロバイダを使ってガードを登録します。

```rust
use laravel::model;

use crate::models::User;

Application::configure()
    .with_auth(|auth, _| {
        auth.session::<model::Users<User>>();
    })
```

<!-- `model::Users` looks up users by their email address (or whichever column is marked `#[auth(username)]`). If you need to block specific accounts from accessing your application (for example, suspended users), you can reject their requests in a [middleware](middleware.md) or check their account status during [login](#handling-a-failed-login-yourself). -->
`model::Users`は、メールアドレス（または`#[auth(username)]`が付けられたカラム）でユーザーを検索します。特定のアカウント（たとえば、利用停止中のユーザー）によるアプリケーションへのアクセスをブロックする必要がある場合は、[middleware](middleware.md)でリクエストを拒否するか、[login](#handling-a-failed-login-yourself)時にアカウントの状態を確認できます。

<!-- An application registers a single session guard for one user type. For roles such as administrators, store the role on your `User` model and check it in a [policy](authorization.md). -->
アプリケーションは、1つのユーザー型に対して1つのセッションガードを登録します。管理者などのロールについては、`User`モデルにロールを保存し、[policy](authorization.md)で確認します。

<a name="marking-pages"></a>
<!-- ### Marking pages -->
### Marking pages

<!-- Laravel needs to know which routes serve a few core authentication pages so it can redirect guests to your login form and generate password reset or email verification links. Annotate each corresponding handler with `#[laravel::auth::page(..)]`: -->
Laravel がゲストをログインフォームへリダイレクトし、パスワードリセットやメール認証のリンクを生成するには、主要な認証ページのルートを知る必要があります。対応するハンドラーに `#[laravel::auth::page(..)]` を付けてください。

```rust
use laravel::inertia::{self, Page, props};

#[laravel::auth::page(login)]
pub async fn show_login() -> Page {
    inertia::render("Auth/Login", props! {})
}
```

<!-- The attribute doesn't change the handler, so you route it and link to it as usual. You do not need to mark every page; only annotate the ones your application actually uses (for example, omit `verification_notice` and `verify_email` if your application does not require email verification): -->
この属性はハンドラーを変更しないため、通常どおりルートを設定し、リンクを張れます。すべてのページに属性を付ける必要はありません。アプリケーションで実際に使用するページだけに付けてください（たとえば、アプリケーションでメール認証が不要な場合は、`verification_notice`と`verify_email`を省略します）:

<!--
| Attribute | Page | Who sends users there |
| --- | --- | --- |
| `#[laravel::auth::page(login)]` | The login page | [`Authenticate`](#redirecting-guests), for guests |
| `#[laravel::auth::page(home)]` | The logged-in user's home (for example, a dashboard) | [`RedirectIfAuthenticated`](#pages-for-guests-only), for logged-in users |
| `#[laravel::auth::page(reset_password)]` | The form that sets a new password | The link in [password reset emails](passwords.md#sending-reset-links) |
| `#[laravel::auth::page(verification_notice)]` | The page that asks the user to verify their email | [`RequireVerifiedEmail`](verification.md#requiring-a-verified-email), for users who haven't |
| `#[laravel::auth::page(verify_email)]` | The handler that verifies the email | The link in [verification emails](verification.md#sending-verification-links) |
| `#[laravel::auth::page(two_factor_challenge)]` | The form that asks for a code | `attempt` or `login(&user).with_two_factor()` when the user has enabled [two-factor authentication](two-factor-authentication.md) |
| `#[laravel::auth::page(confirm_password)]` | The form that asks for the current password | [`RequirePassword`](#password-confirmation) |
-->
| 属性 | ページ | ユーザーをそこに誘導するもの |
| --- | --- | --- |
| `#[laravel::auth::page(login)]` | ログインページ | ゲストの場合は[`Authenticate`](#redirecting-guests) |
| `#[laravel::auth::page(home)]` | ログイン済みユーザーのホーム（ダッシュボードなど） | ログイン済みユーザーの場合は[`RedirectIfAuthenticated`](#pages-for-guests-only) |
| `#[laravel::auth::page(reset_password)]` | 新しいパスワードを設定するフォーム | [password reset emails](passwords.md#sending-reset-links)内のリンク |
| `#[laravel::auth::page(verification_notice)]` | ユーザーにメールアドレスの確認を求めるページ | まだ確認していないユーザーの場合は[`RequireVerifiedEmail`](verification.md#requiring-a-verified-email) |
| `#[laravel::auth::page(verify_email)]` | メールアドレスを確認するハンドラ | [verification emails](verification.md#sending-verification-links)内のリンク |
| `#[laravel::auth::page(two_factor_challenge)]` | コードの入力を求めるフォーム | ユーザーが[two-factor authentication](two-factor-authentication.md)を有効にしている場合は`attempt`または`login(&user).with_two_factor()` |
| `#[laravel::auth::page(confirm_password)]` | 現在のパスワードの入力を求めるフォーム | [`RequirePassword`](#password-confirmation) |

<a name="logging-users-in"></a>
<!-- ## Logging users in -->
## Logging users in

<!-- Users log in through a form on your login page. The handler that the form posts to checks the user's email and password, then stores the user in the session, so your handlers can retrieve them on later requests. -->
ユーザーはログインページのフォームからログインします。フォームの送信先ハンドラーがメールアドレスとパスワードを確認し、ユーザーをセッションに保存することで、以降のリクエストのハンドラーで取得できるようにします。

<a name="attempting-a-login"></a>
<!-- ### Attempting a login -->
### Attempting a login

<!-- In that handler, take `Auth<User>` as an argument and call `attempt` with the email and password from the form. It finds the user, checks the password, and logs them in: -->
そのハンドラーで `Auth<User>` を引数として受け取り、フォームのメールアドレスとパスワードを渡して `attempt` を呼び出します。ユーザーを検索し、パスワードを確認してログインさせます。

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

<!-- The form declares its `password` field as `laravel::hash::Password` rather than a `String`. A `Password` keeps the plain-text password out of your logs, and fails validation on the field when a password is too long to hash. To learn more, check out the hashing guide's section on [password fields](hashing.md#password-fields). -->
フォームの `password` フィールドは `String` ではなく `laravel::hash::Password` として宣言します。`Password` は平文パスワードがログに出るのを防ぎ、ハッシュ化できないほど長いパスワードではフィールドのバリデーションを失敗させます。詳しくはハッシュガイドの [password fields](hashing.md#password-fields) を参照してください。

<!-- When the email or password is wrong, `attempt` returns a [validation](validation.md) error. The browser goes back to the form with "These credentials do not match our records." on the `email` field, and a JSON client gets a `422`. If `User` marks a field `#[auth(username)]`, the error goes on that field instead, so give the form field the same name. -->
メールアドレスかパスワードが誤っていると、`attempt` は [validation](validation.md) エラーを返します。ブラウザーは `email` フィールドに "These credentials do not match our records." を表示してフォームへ戻り、JSON クライアントには `422` が返ります。`User` のフィールドに `#[auth(username)]` がある場合はそのフィールドにエラーが付くため、フォームにも同じフィールド名を使ってください。

<!-- On success, `attempt` regenerates the session ID, stores the user in the session, and returns the user. `Redirect::intended` sends the user back to the URL they originally tried to visit before [`Authenticate`](#redirecting-guests) redirected them to login, falling back to the route you specify. -->
成功すると、`attempt` はセッション ID を再生成し、ユーザーをセッションに保存して返します。`Redirect::intended` は [`Authenticate`](#redirecting-guests) によってログインへ送られる前に訪問しようとしていた URL へユーザーを戻し、その URL がなければ指定したルートへ送ります。

<!-- Laravel hashes passwords with bcrypt by default, and also supports Argon2i and Argon2id. When you switch `HASH_DRIVER` or raise your hashing cost settings, `attempt` automatically rehashes the user's password with the new configuration on their next login, as [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed) describes. -->
Laravelはデフォルトでbcryptを使用してパスワードをハッシュ化し、Argon2iとArgon2idもサポートしています。`HASH_DRIVER`を切り替えるか、ハッシュ化のコスト設定を引き上げると、[Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed)で説明されているように、`attempt`はユーザーの次回のログイン時に、新しい設定でパスワードを自動的に再ハッシュ化します。

<a name="throttling-login-attempts"></a>
<!-- ### Throttling login attempts -->
### Throttling login attempts

<!-- To slow down password guessing, `attempt` and `validate` allow five attempts per minute for each login from the same [client network](middleware.md#trusting-proxies). Laravel counts attempts by IPv4 address or IPv6 `/64` network. To change the limit on your login form, call `throttle`: -->
パスワードの推測を困難にするため、`attempt`と`validate`は、同じ[client network](middleware.md#trusting-proxies)からのログインごとに、試行回数を1分間に5回までに制限します。LaravelはIPv4アドレスまたはIPv6の`/64`ネットワークごとに試行回数をカウントします。ログインフォームの制限を変更するには、`throttle`を呼び出します。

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

<!-- Laravel counts each attempt before checking the password and clears the count when the password matches. Once the user reaches the limit, Laravel sends them back to the form with a message on the login field telling them how many seconds to wait. JSON clients receive the same message with a `429` status. In this example, the user gets one attempt back every 20 seconds. -->
Laravelはパスワードを確認する前に各試行をカウントし、パスワードが一致するとカウントをクリアします。ユーザーが制限に達すると、Laravelはログインフィールドに待機秒数を示すメッセージを添えて、ユーザーをフォームに戻します。JSONクライアントは同じメッセージをステータス`429`で受け取ります。この例では、ユーザーは20秒ごとに1回分の試行が可能になります。

<!-- The limit ignores case, accents, and surrounding whitespace in the email address or username. If you run several servers, use a [shared cache](rate-limiting.md#cache-configuration) so they all enforce the same limit. -->
この制限では、メールアドレスまたはユーザー名の大文字と小文字、アクセント、前後の空白は区別されません。複数のサーバーを運用している場合は、すべてのサーバーで同じ制限が適用されるように、[shared cache](rate-limiting.md#cache-configuration)を使用します。

<!-- If the user has enabled [two-factor authentication](two-factor-authentication.md), Laravel redirects them to your challenge page before signing them in using the same login handler. Two-factor codes have their own rate limit, so starting a new login doesn't give an attacker additional guesses. -->
ユーザーが[two-factor authentication](two-factor-authentication.md)を有効にしている場合、Laravelは同じログインハンドラを使ってユーザーをログインさせる前に、認証コードの入力ページにリダイレクトします。二要素認証コードには独自のレート制限があるため、新たにログインを開始しても、攻撃者の推測可能な回数は増えません。

<a name="remembering-users"></a>
<!-- ### Remembering users -->
### Remembering users

<!-- Many applications show a "remember me" checkbox on their login form. Pass its boolean value to `remember` when calling `attempt`: -->
多くのアプリケーションは、ログインフォームに「ログイン状態を保持する」チェックボックスを表示します。`attempt` の呼び出し時に、その真偽値を `remember` へ渡します。

```rust
auth.attempt(&form.email, &form.password)
    .remember(form.remember)
    .await?;
```

<!-- A remembered user receives an encrypted cookie that lasts 400 days. After their session expires, the cookie signs them back in automatically on their next visit. -->
ログイン保持を選んだユーザーには、400 日間有効な暗号化 Cookie が発行されます。セッションの期限が切れても、次回の訪問時に Cookie により自動的にログインします。

<!-- To check whether the current request signed the user in through their remember cookie rather than an existing session, call `via_remember`: -->
現在のリクエストで、既存のセッションではなくログイン状態を保持するCookieを通じてユーザーがログインしたかどうかを確認するには、`via_remember`を呼び出します:

```rust
if auth.via_remember().await? {
    // The user was authenticated from their remember cookie on this request...
}
```

<!-- If your application needs remembered logins to expire sooner, set the cookie's lifetime with `remember_for` when you register the session guard in `src/app.rs`: -->
アプリケーションで保持されたログインをより早く期限切れにする必要がある場合は、`src/app.rs`でセッションガードを登録する際に、`remember_for`でCookieの有効期間を設定します:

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
<!-- ### Logging in a user you already have -->
### Logging in a user you already have

<!-- If you've just registered a user, you may want to sign them in right away. Pass the user to `login` to sign them in without asking for a password or a two-factor code: -->
ユーザーを登録した直後に、そのユーザーをすぐにログインさせたい場合があります。パスワードや二要素認証コードを求めずにログインさせるには、ユーザーを`login`に渡します。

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

<!-- `create!` hashes the password for you, so the plain text never reaches your database. `login` also takes `.remember(true)`. -->
`create!` がパスワードをハッシュ化するため、平文がデータベースに渡ることはありません。`login` でも `.remember(true)` を指定できます。

<!-- On PostgreSQL and SQLite, text comparisons are case-sensitive, so `Taylor@example.com` and `taylor@example.com` don't match during sign-up or login. Adding `#[transform(lowercase)]` normalizes the email address before `unique(User::email)` and `attempt` run. To learn more, check out the validation guide's section on [transforming input fields](validation.md#transforming-input-fields). -->
PostgreSQL と SQLite の文字列比較は大文字と小文字を区別するため、登録やログインで `Taylor@example.com` と `taylor@example.com` は一致しません。`#[transform(lowercase)]` を追加すると、`unique(User::email)` と `attempt` の実行前にメールアドレスを正規化できます。詳しくはバリデーションガイドの [transforming input fields](validation.md#transforming-input-fields) を参照してください。

<a name="handling-a-failed-login-yourself"></a>
<!-- ### Handling a failed login yourself -->
### Handling a failed login yourself

<!-- If you want to handle a failed login yourself, call `validate` before `login`. The `validate` method returns the matching user without signing them in. If the email and password don't match, it returns an `InvalidCredentials` validation error. -->
ログインの失敗を自分で処理する場合は、`login`の前に`validate`を呼び出します。`validate`メソッドは、一致するユーザーをログインさせずに返します。メールアドレスとパスワードが一致しない場合は、`InvalidCredentials`バリデーションエラーを返します。

<!-- Since `login` signs the user in immediately, call `with_two_factor()` to ask for a code if they've enabled [two-factor authentication](two-factor-authentication.md). -->
`login`はユーザーを直ちにログインさせるため、ユーザーが[two-factor authentication](two-factor-authentication.md)を有効にしている場合は、`with_two_factor()`を呼び出してコードの入力を求めます。

<!-- For example, suppose your `users` table has a nullable `suspended_at` column. This handler for the `Login` form [above](#attempting-a-login) logs failed attempts and informs suspended users why their account is locked: -->
例えば `users` テーブルに null を許容する `suspended_at` カラムがあるとします。次のハンドラーは [above](#attempting-a-login) の `Login` フォームを処理し、失敗した試行を記録して、停止中のユーザーにアカウントがロックされた理由を伝えます。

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
<!-- ## Retrieving the logged-in user -->
## Retrieving the logged-in user

<!-- For handlers that require an authenticated user, extract `Authenticated<User>`, which dereferences directly to your `User` model: -->
認証済みユーザーが必要なハンドラーでは、`User` モデルへ直接逆参照される `Authenticated<User>` を抽出します。

```rust
use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};

pub async fn show(user: Authenticated<User>) -> Page {
    inertia::render("Dashboard", props! { "name" => &user.name })
}
```

<!-- If a guest hits the route, Laravel redirects them to the login page (or responds with `401` for JSON requests) before the handler runs, matching the [`Authenticate`](#redirecting-guests) middleware. -->
ゲストがそのルートへアクセスすると、Laravel は [`Authenticate`](#redirecting-guests) ミドルウェアと同様に、ハンドラー実行前にログインページへリダイレクトします。JSON リクエストには `401` を返します。

<!-- For routes accessible to both guests and signed-in users, extract `Option<Authenticated<User>>`, which is `None` for guests, or extract `Auth<User>` and call `auth.user().await?`, which returns `Option<User>`: -->
ゲストとログイン済みユーザーの両方がアクセスできるルートでは、ゲストの場合に`None`となる`Option<Authenticated<User>>`を抽出するか、`Auth<User>`を抽出して`Option<User>`を返す`auth.user().await?`を呼び出します:

```rust
use laravel::auth::Auth;
use laravel::inertia::{self, Page, props};

pub async fn home(auth: Auth<User>) -> laravel::Result<Page> {
    let name = auth.user().await?.map(|user| user.name);

    Ok(inertia::render("Home", props! { "name" => name }))
}
```

<!-- `Auth<User>` also provides `check()` (returning a `bool`) and `id()` (returning `Option<Id>`), and works anywhere extractors are supported, including [middleware](middleware.md): -->
`Auth<User>` は `bool` を返す `check()` と `Option<Id>` を返す `id()` も提供し、[middleware](middleware.md) を含め、抽出器を使えるすべての場所で利用できます。

```rust
if auth.check().await? {
    // The user is logged in...
}

if let Some(user_id) = auth.id().await? {
    // ...
}
```

<!-- When you have a `&Request` without extractors, like inside your Inertia middleware's [`share`](inertia.md#shared-data) method, call `request.user()` with an explicit type annotation: -->
Inertia ミドルウェアの [`share`](inertia.md#shared-data) メソッド内など、エクストラクターを使わずに `&Request` を扱う場合は、明示的な型注釈を付けて `request.user()` を呼び出します。

```rust
async fn share(&self, request: &Request) -> laravel::Result<Props> {
    let user: Option<User> = request.user().await?;

    Ok(props! { user => user })
}
```

<!-- If you only need to check whether someone is signed in without loading the model, call `request.authenticated()`, which returns a `bool` without requiring a type parameter: -->
モデルを読み込まずにログイン済みかどうかだけを確認するには、型パラメータを必要とせず `bool` を返す `request.authenticated()` を呼び出します。

```rust
if request.authenticated().await? {
    // ...
}
```

<!-- Laravel caches the resolved user for the duration of the request, so `Auth`, `Authenticated`, `request.user()`, and `request.authenticated()` all share the same lookup. -->
Laravel は解決したユーザーをリクエストの間キャッシュするため、`Auth`、`Authenticated`、`request.user()`、`request.authenticated()` は同じ検索結果を共有します。

<a name="protecting-routes"></a>
<!-- ## Protecting routes -->
## Protecting routes

<!-- The `Authenticate` middleware lets only logged-in users through. Attach it to a group of routes in your route file: -->
`Authenticate` ミドルウェアはログイン済みユーザーだけを通します。ルートファイルでルートのグループに付けてください。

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
<!-- ### Redirecting guests -->
### Redirecting guests

<!-- `Authenticate` sends a guest to the [login page](#marking-pages). If the guest was visiting a page with `GET`, the session stores that URL so `Redirect::intended` can redirect them back after logging in. A request expecting JSON, or an application without a login page, receives a `401` instead. -->
`Authenticate` はゲストを [login page](#marking-pages) へ送ります。`GET` でページを開こうとしていた場合、その URL をセッションに保存し、ログイン後に `Redirect::intended` で戻れるようにします。JSON を期待するリクエスト、またはログインページのないアプリケーションでは `401` を返します。

<a name="pages-for-guests-only"></a>
<!-- ### Pages for guests only -->
### Pages for guests only

<!-- The `RedirectIfAuthenticated` middleware sends logged-in users to the [home page](#marking-pages), or else to `/`. Use it for pages that only guests need, like the login page: -->
`RedirectIfAuthenticated` ミドルウェアは、ログイン済みのユーザーを [home page](#marking-pages) に、それがなければ `/` にリダイレクトします。ログインページなど、ゲストだけが必要とするページに使用します。

```rust
use laravel::auth::RedirectIfAuthenticated;

route.middleware(RedirectIfAuthenticated).group(|route| {
    route.get("/login", auth::show_login);
    route.post("/login", auth::login);
});
```

<a name="logging-out"></a>
<!-- ## Logging out -->
## Logging out

<!-- To log the user out, call `logout`. It clears the session, regenerates the session ID and CSRF token, and invalidates the user's "remember me" cookies across all devices: -->
ログアウトには `logout` を呼び出します。セッションを消去し、セッション ID と CSRF トークンを再生成して、すべての端末でユーザーのログイン保持 Cookie を無効化します。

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

<!-- After a logout, the browser's back button can still show pages the user saw while logged in. With [Inertia](inertia.md#history-encryption), turn on history encryption in your Inertia middleware, and call `clear_history` when the user logs out, as above. The back button then can't restore those pages: -->
ログアウト後も、ブラウザーの戻るボタンでログイン中に見たページが表示される場合があります。[Inertia](inertia.md#history-encryption) では Inertia ミドルウェアで履歴の暗号化を有効にし、上記のようにログアウト時に `clear_history` を呼び出してください。戻るボタンでもそのページを復元できなくなります。

```rust
impl inertia::Middleware for HandleInertiaRequests {
    // ...

    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }
}
```

<a name="logging-out-the-current-device"></a>
<!-- ### Logging out the current device -->
### Logging out the current device

<!-- To log the user out of the current device only, call `logout_current_device`. Like `logout`, it clears the session, regenerates the session ID and CSRF token, and removes this browser's "remember me" cookie, but the user's "remember me" cookies on their other devices keep working: -->
現在のデバイスからのみユーザーをログアウトさせるには、`logout_current_device`を呼び出します。`logout`と同様に、セッションをクリアし、セッションIDとCSRFトークンを再生成し、このブラウザの「ログイン状態を保持する」Cookieを削除しますが、ユーザーの他のデバイスにある「ログイン状態を保持する」Cookieは引き続き有効です:

```rust
auth.logout_current_device().await?;
```

<a name="logging-out-other-devices"></a>
<!-- ### Logging out other devices -->
### Logging out other devices

<!-- If a user forgets to sign out on a shared computer, they can sign out of their other sessions from the device they're using. Ask for their current password and pass it to `logout_other_devices`: -->
ユーザーが共有コンピュータでログアウトし忘れた場合、現在使用しているデバイスから他のセッションをログアウトできます。現在のパスワードを入力してもらい、`logout_other_devices`に渡します。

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

<!-- If the password is incorrect, Laravel returns a validation error on `password`. Otherwise, Laravel invalidates the user's other sessions and "remember me" cookies. This doesn't revoke [personal access tokens](api-authentication.md). -->
パスワードが正しくない場合、Laravelは`password`にバリデーションエラーを返します。正しい場合、Laravelはユーザーの他のセッションと「ログイン状態を保持する」Cookieを無効にします。これによって[personal access tokens](api-authentication.md)が取り消されることはありません。

<a name="password-confirmation"></a>
<!-- ## Password confirmation -->
## Password confirmation

<!-- While building your application, you may have sensitive actions that require the user to confirm their password before continuing, such as viewing recovery codes, updating billing settings, or deleting their account. To protect those routes, attach `RequirePassword` to them in `src/routes/web.rs`, keeping the confirmation form itself outside that group: -->
アプリケーションを構築する際、リカバリコードの表示、請求設定の更新、アカウントの削除など、処理を続行する前にユーザーにパスワードの確認を求める必要がある機密性の高い操作がある場合があります。これらのルートを保護するには、`src/routes/web.rs`で`RequirePassword`をルートに適用し、確認フォーム自体はそのグループの外に置きます。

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

<!-- `RequirePassword` sends guests to the login page. If a signed-in user hasn't confirmed their password in the last three hours, Laravel redirects them to the handler marked `#[laravel::auth::page(confirm_password)]`. Requests expecting JSON receive a `423` response instead. -->
`RequirePassword`はゲストをログインページにリダイレクトします。ログイン済みのユーザーが過去3時間以内にパスワードを確認していない場合、Laravelは`#[laravel::auth::page(confirm_password)]`が付いたハンドラにリダイレクトします。JSONを期待するリクエストには、代わりに`423`レスポンスを返します。

<!-- In `src/http/handlers/password.rs`, display a form with a `password` field. When the user submits it, call `confirm_password` and redirect them to the page they originally requested: -->
`src/http/handlers/password.rs`で、`password`フィールドを持つフォームを表示します。ユーザーがフォームを送信したら、`confirm_password`を呼び出し、ユーザーが最初にリクエストしたページにリダイレクトします。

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

<!-- If the password is incorrect, Laravel returns a validation error on `password`; otherwise, it remembers the confirmation in the session. To require confirmation more often than the default three hours, pass a duration such as `RequirePassword::within(15.minutes())`. -->
パスワードが正しくない場合、Laravelは`password`にバリデーションエラーを返します。正しい場合は、確認済みであることをセッションに記憶します。デフォルトの3時間よりも頻繁に確認を求めるには、`RequirePassword::within(15.minutes())`のように期間を渡します。

<!-- If the confirmation expires while a user is filling out a form, `Redirect::intended` sends them back to the form when the browser includes a `Referer` from your site, or falls back to the route you provide. Laravel doesn't replay the original form submission, so the user will need to submit the form again. -->
ユーザーがフォームに入力している間に確認の有効期限が切れた場合、ブラウザがサイトからの`Referer`を含めていれば、`Redirect::intended`はユーザーをフォームに戻します。含まれていない場合は、指定したルートにリダイレクトします。Laravelは元のフォーム送信を再実行しないため、ユーザーはフォームを再度送信する必要があります。

<!-- In a test, chain `password_confirmed` onto `acting_as` to visit a protected route without submitting the confirmation form first: -->
テストで確認フォームを先に送信せずに保護されたルートにアクセスするには、`acting_as`に`password_confirmed`をチェーンします。

```rust
app.get("/settings/security")
    .acting_as(&user)
    .password_confirmed()
    .await
    .assert_ok();
```

<a name="changing-a-password"></a>
<!-- ## Changing a password -->
## Changing a password

<!-- To change the logged-in user's password, call `update_password`. It hashes the password, stores the hash, and keeps the current device logged in. Ask for the current password too, so someone who finds the user's laptop unlocked can't take over the account: -->
ログイン済みユーザーのパスワードを変更するには、`update_password` を呼び出します。パスワードをハッシュ化して保存し、現在の端末のログインを維持します。ロックされていないノートパソコンを見つけた人にアカウントを奪われないよう、現在のパスワードも要求してください。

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

<!-- Changing a password logs the user out of every other session and "remember me" cookie, including any an attacker is using. This happens whenever the stored hash changes, even when you store it another way (for instance, from a console command). -->
パスワードを変更すると、攻撃者が使用しているものも含め、他のすべてのセッションと「ログイン状態を保持する」Cookie からユーザーがログアウトされます。これは、保存されたハッシュが変更されるたびに発生し、別の方法で保存した場合（たとえば、コンソールコマンドから）も同様です。

<a name="request-guards"></a>
<!-- ## Stateless authentication -->
## Stateless authentication

<!-- For most mobile apps and integrations, [personal access tokens](api-authentication.md) are all you need. If your application already issues its own credentials, you may implement `RequestGuard` on a [service](container.md). Its `user` method inspects the incoming `Request` and returns the matching user, or `None` if the request cannot be authenticated. -->
ほとんどのモバイルアプリや連携では、[personal access tokens](api-authentication.md)だけで十分です。アプリケーションがすでに独自の認証情報を発行している場合は、[service](container.md)に`RequestGuard`を実装できます。その`user`メソッドは受信した`Request`を調べ、一致するユーザーを返します。リクエストを認証できない場合は`None`を返します。

<!-- Store a hash of each API token rather than the plaintext token so a database leak does not expose live credentials. Suppose your `users` table has an `api_token` column holding a SHA-256 hash computed with the [`sha2`](https://docs.rs/sha2) and [`hex`](https://docs.rs/hex) crates, installed with `cargo add sha2 hex`. This guard, in `src/http/guards.rs`, reads the bearer token from the `Authorization: Bearer` header: -->
データベース漏えい時に有効な認証情報が露出しないよう、API トークンは平文ではなくハッシュを保存してください。`cargo add sha2 hex` でインストールした [`sha2`](https://docs.rs/sha2) と [`hex`](https://docs.rs/hex) クレートで計算した SHA-256 ハッシュを、`users` テーブルの `api_token` カラムに保存するとします。`src/http/guards.rs` の次のガードは `Authorization: Bearer` ヘッダーから Bearer トークンを読み取ります。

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

<!-- To protect routes with the guard, use `Authenticate::via`, which runs the guard for each request: -->
ガードでルートを保護するには、リクエストごとにガードを実行する `Authenticate::via` を使います。

```rust
use laravel::auth::Authenticate;

route.middleware(Authenticate::via::<ApiTokens>()).group(|route| {
    route.get("/me", users::me);
});
```

<!-- If the guard returns `Ok(None)`, Laravel tries any fallback guards. By default, guests receive a `401` response for JSON requests or a redirect to the login page for browser requests. To send a bearer challenge instead, return `Err(laravel::abort(401).with_header("WWW-Authenticate", "Bearer"))`. An error stops authentication even if the route allows guests or has another guard. -->
ガードが`Ok(None)`を返すと、Laravelはフォールバックガードがあればそれを試します。デフォルトでは、ゲストに対してJSONリクエストには`401`レスポンスを返し、ブラウザからのリクエストはログインページにリダイレクトします。代わりにBearerチャレンジを送信するには、`Err(laravel::abort(401).with_header("WWW-Authenticate", "Bearer"))`を返します。ルートがゲストを許可している場合や別のガードがある場合でも、エラーが発生すると認証は停止します。

<!-- If your guard verifies additional credential data, such as an API key record or token claims, you may attach it to the request with `request.extensions_mut().insert(...)` before returning `Ok(Some(user))` so handlers and later middleware can read it. Only attach data after you authenticate the user, since a fallback guard may authenticate someone else. -->
ガードがAPIキーのレコードやトークンのクレームなどの追加の認証情報を検証する場合は、`Ok(Some(user))`を返す前に`request.extensions_mut().insert(...)`でその情報をリクエストに追加できます。これにより、ハンドラや後続のミドルウェアがその情報を読み取れます。フォールバックガードが別のユーザーを認証する可能性があるため、情報はユーザーを認証した後にのみ追加してください。

<!-- Once the guard authenticates the request, `Authenticated<User>`, `Auth<User>`, and `request.user()` resolve to that user: -->
ガードがリクエストを認証すると、`Authenticated<User>`、`Auth<User>`、`request.user()`はそのユーザに解決されます。

```rust
use laravel::prelude::*;

pub async fn me(Authenticated(user): Authenticated<User>) -> Json<User> {
    Json(user)
}
```

<!-- A request guard works without a session. When a custom guard authenticates a stateless request, `login`, `attempt`, `logout`, `logout_current_device`, and `update_password` return a server error. Laravel's built-in [personal access tokens](api-authentication.md) also let users change their password without a session. -->
リクエストガードはセッションなしで動作します。カスタムガードがステートレスなリクエストを認証する場合、`login`、`attempt`、`logout`、`logout_current_device`、`update_password`はサーバーエラーを返します。Laravelに組み込まれた[personal access tokens](api-authentication.md)を使用すると、ユーザーはセッションなしでもパスワードを変更できます。

<a name="fallback-guards"></a>
<!-- ### Fallback guards -->
### Fallback guards

<!-- To accept more than one request guard on the same route, chain `.or::<G>()`. Laravel tries the guards in order and uses the first user found: -->
同じルートで複数のリクエストガードを受け入れるには、`.or::<G>()`をチェーンします。Laravelはガードを順番に試し、最初に見つかったユーザを使用します。

```rust
route
    .get("/items", items::index)
    .middleware(Authenticate::via::<ApiTokens>().or::<DeviceTokens>());
```

<!-- To fall back to the session guard when no request guard matches, chain `.or_session()`. Because session fallback reads the session, use it on routes that have one, such as routes in the `web` group or `api` routes with `EncryptCookies` and `StartSession`. Note that on `web` routes, `PreventRequestForgery` runs before route middleware, so state-changing (`POST`, `PUT`, `PATCH`, `DELETE`) requests from non-browser token clients need CSRF handling or a separate stateless `api` route: -->
一致するリクエストガードがない場合にセッションガードにフォールバックするには、`.or_session()`をチェーンします。セッションへのフォールバックはセッションを読み取るため、`web`グループのルートや、`EncryptCookies`と`StartSession`を持つ`api`ルートなど、セッションのあるルートで使用してください。`web`ルートでは`PreventRequestForgery`がルートミドルウェアより先に実行されるため、ブラウザ以外のトークンクライアントからの状態を変更するリクエスト（`POST`、`PUT`、`PATCH`、`DELETE`）には、CSRFへの対応か、別のステートレスな`api`ルートが必要です。

```rust
route
    .get("/me", users::me)
    .middleware(Authenticate::via::<ApiTokens>().or_session());
```

<a name="optional-authentication"></a>
<!-- ### Optional authentication -->
### Optional authentication

<!-- To allow guests through on a public route that tailors its response when a credential is present, chain `.optional()`. On stateless routes, `Option<Authenticated<User>>` extracts `None` and `Auth<User>::user()` returns `Ok(None)` for guests instead of failing for lack of a session. Without `.or_session()`, `.optional()` ignores session cookies even on `web` routes; chain `.or_session().optional()` (in either order) to try the request guard, then the session guard, and still allow guests: -->
認証情報がある場合にレスポンスを調整する公開ルートでゲストの通過を許可するには、`.optional()`をチェーンします。ステートレスなルートでは、`Option<Authenticated<User>>`が`None`を抽出し、`Auth<User>::user()`はセッションがないために失敗する代わりに、ゲストに対して`Ok(None)`を返します。`.or_session()`がない場合、`.optional()`は`web`ルートでもセッションCookieを無視します。リクエストガード、セッションガードの順に試しつつ、ゲストも許可するには、`.or_session().optional()`をチェーンします（順序は問いません）。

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
<!-- ## Events -->
## Events

<!-- You may want to record when a user logs in or notify them when they reset their password. Laravel provides the following [events](events.md) in `laravel::auth::events`. For events that carry a user, replace `U` with your user type, such as `LoggedIn<User>`: -->
ユーザのログイン時に記録を残したり、パスワードのリセット時にユーザに通知したりするとよい場合があります。Laravelは`laravel::auth::events`に以下の[events](events.md)を用意しています。ユーザを含むイベントでは、`U`をアプリケーションのユーザ型に置き換えます。たとえば、`LoggedIn<User>`のように指定します。

<!--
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
-->
| イベント | ディスパッチされるタイミング |
| --- | --- |
| `AttemptingLogin` | `attempt` が認証情報を確認する直前。 |
| `CredentialsValidated<U>` | `attempt` または `validate` が認証情報を有効と判断した後、ユーザーがログインする前。 |
| `CurrentDeviceLoggedOut<U>` | `logout_current_device` がユーザーをログアウトさせたとき、またはユーザーが別の場所でパスワードを変更したためにセッションがユーザーのログインを停止したとき。 |
| `EmailVerified<U>` | `EmailVerification::verify` が未確認のアドレスを確認したとき。 |
| `LoggedIn<U>` | `login` または `attempt` がユーザーをログインさせたとき、またはログイン状態を保持する Cookie によってユーザーが再びログインしたとき。 |
| `LoggedOut<U>` | `logout` がユーザーをログアウトさせたとき。 |
| `LoginFailed<U>` | 認証情報が誤っているために `attempt` が失敗したとき。 |
| `LoginThrottled` | パスワードの確認がログイン制限を超えたとき。 |
| `OtherDevicesLoggedOut<U>` | `logout_other_devices` または `update_password` が他のデバイスでユーザーをログアウトさせたとき。 |
| `PasswordReset<U>` | `Passwords::reset` が有効なトークンを使用してパスワードをリセットしたとき。 |
| `PasswordResetLinkSent<U>` | Laravel がリセットメールをキューに追加したとき、またはカスタム送信処理が成功したとき。 |
| `PasswordUpdated<U>` | `update_password` がパスワードを変更したとき。 |
| `RecoveryCodesGenerated<U>` | Laravel がセットアップ中にリカバリーコードを生成したとき、またはコード一式を置き換えたとき。 |
| `RecoveryCodeUsed<U>` | リカバリーコードによってログインが完了したとき。`remaining` でコードの残数を確認できます。 |
| `Registered<U>` | 登録ハンドラがアカウントの作成後にこのイベントをディスパッチしたとき。 |
| `TwoFactorChallenged<U>` | ログインに第2要素が必要なとき。 |
| `TwoFactorDisabled<U>` | ユーザーが認証アプリを削除したとき。 |
| `TwoFactorEnabled<U>` | ユーザーが2要素認証の設定を確認したとき。 |
| `TwoFactorFailed<U>` | ログイン中に Laravel が無効なコードまたは使用済みのコードを拒否したとき。 |
| `TwoFactorThrottled<U>` | ログイン中またはセットアップ中にユーザーがコードの試行回数制限を超えたとき。 |
| `UserAuthenticated<U>` | リクエストがセッションまたはパーソナルアクセストークンからユーザーを読み込んだとき、または `login` もしくは `attempt` がユーザーをログインさせたとき。 |

<!-- For example, if you've added a `last_login_at` column to your `users` table and `User` model, you may define a [listener](events.md#defining-listeners) in `src/listeners/` to update it each time a user logs in: -->
例えば、`users`テーブルと`User`モデルに`last_login_at`カラムを追加した場合、ユーザーがログインするたびにそのカラムを更新する[listener](events.md#defining-listeners)を`src/listeners/`に定義できます:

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
<!-- ### Dispatching the `Registered` event -->
### Dispatching the `Registered` event

<!-- Your application decides when a user has registered. In your [sign-up handler](#logging-in-a-user-you-already-have), dispatch `Registered` after creating the user and before calling `login`. Unlike events Laravel dispatches during authentication, errors from listeners on events you [dispatch yourself](events.md) are returned to your handler: -->
ユーザーが登録されたタイミングはアプリケーションが判断します。[sign-up handler](#logging-in-a-user-you-already-have)では、ユーザーを作成した後、`login`を呼び出す前に`Registered`をディスパッチします。Laravelが認証中にディスパッチするイベントとは異なり、自分でディスパッチしたイベント（[dispatch yourself](events.md)）のリスナからのエラーはハンドラに返されます。

```rust
use laravel::auth::events::Registered;

laravel::event::dispatch(Registered { user: user.clone() }).await?;
```

<a name="event-payloads-and-listener-behavior"></a>
<!-- ### Event payloads and listener behavior -->
### Event payloads and listener behavior

<!-- For login and security audit listeners, several events carry additional fields alongside the user: -->
ログインとセキュリティ監査のリスナ向けに、いくつかのイベントにはユーザーとともに追加のフィールドが含まれます。

<!--
- `LoggedIn` includes `event.remember`, which is `true` both when a user checks "remember me" at login and when a remember cookie signs them back in. To tell those cases apart, check [`via_remember`](#remembering-users) on the request. When a user has [two-factor authentication](two-factor-authentication.md) enabled, `CredentialsValidated` fires after their password matches, so wait for `LoggedIn` before recording a completed sign-in.
- `AttemptingLogin`, `LoginFailed`, and `LoginThrottled` include `event.login` (the email address or username submitted, never the password). `LoginFailed` also includes `event.user` (`None` if no matching user was found), and a throttled attempt fires `LoginThrottled` with `event.ip` and `event.retry_after` instead of `AttemptingLogin` and `LoginFailed`.
- `TwoFactorThrottled` includes `event.user` and `event.retry_after`, which tells you how long the user must wait before trying again. Laravel doesn't check the code or dispatch `TwoFactorFailed` when it throttles an attempt.
-->
- `LoggedIn`には`event.remember`が含まれます。これは、ユーザーがログイン時に「remember me」をチェックした場合も、ログイン状態を記憶するCookieによって再度サインインした場合も`true`になります。これらを区別するには、リクエストの[`via_remember`](#remembering-users)を確認します。ユーザーが[two-factor authentication](two-factor-authentication.md)を有効にしている場合、`CredentialsValidated`はパスワードが一致した後に発生するため、サインインの完了を記録する前に`LoggedIn`を待ちます。
- `AttemptingLogin`、`LoginFailed`、`LoginThrottled`には`event.login`（送信されたメールアドレスまたはユーザー名。パスワードは含まれません）が含まれます。`LoginFailed`には`event.user`も含まれます（一致するユーザーが見つからない場合は`None`）。また、試行がスロットルされた場合は、`AttemptingLogin`と`LoginFailed`の代わりに、`event.ip`と`event.retry_after`を含む`LoginThrottled`が発生します。
- `TwoFactorThrottled`には`event.user`と`event.retry_after`が含まれます。後者は、ユーザーが再試行するまでに待つ必要がある時間を示します。Laravelは試行をスロットルする場合、コードの確認も`TwoFactorFailed`のディスパッチも行いません。

<!-- Laravel [reports](errors.md#reporting-errors) listener errors without interrupting authentication, even when listeners run [after a transaction commits](events.md#database-transactions), and discards pending events if the transaction rolls back. Authenticating a user with a [request guard](#request-guards) or `acting_as` in a test doesn't dispatch login events. -->
Laravelは、リスナがトランザクションのコミット後（[after a transaction commits](events.md#database-transactions)）に実行される場合でも、認証を中断せずにリスナのエラーを報告し（[reports](errors.md#reporting-errors)）、トランザクションがロールバックされた場合は保留中のイベントを破棄します。テストで[request guard](#request-guards)または`acting_as`を使ってユーザーを認証しても、ログインイベントはディスパッチされません。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To send a test request as a logged-in user, use `acting_as`: -->
ログイン済みユーザーとしてテストリクエストを送るには、`acting_as` を使います。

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

<!-- `acting_as` works on routes that a [request guard](#request-guards) protects too, without running the guard. -->
`acting_as` は [request guard](#request-guards) で保護されたルートでも、ガードを実行せずに動作します。

<!-- To test logging in itself, create a user with a factory and post their credentials to your login route: -->
ログインそのものをテストするには、ファクトリでユーザーを作成し、ログインルートへ認証情報を送信します。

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

<!-- `assert_authenticated` verifies that a user is signed into the session, `assert_authenticated_as(&user)` verifies which user is signed in, and `assert_guest` confirms that no user is authenticated (for example, after submitting an invalid password). Passing `with_cookies_from(&response)` carries the response's session cookie into the next request. -->
`assert_authenticated` はユーザーがセッションにログインしていることを検証し、`assert_authenticated_as(&user)` はどのユーザーがログインしているかを検証し、`assert_guest` は認証済みのユーザーがいないことを確認します（たとえば、無効なパスワードを送信した後など）。`with_cookies_from(&response)` を渡すと、レスポンスのセッション Cookie が次のリクエストに引き継がれます。

<!-- To test a route protected by [`RequirePassword`](#password-confirmation) without submitting the confirmation form first, chain `password_confirmed` onto `acting_as`: -->
確認フォームを先に送信せずに、[`RequirePassword`](#password-confirmation)で保護されたルートをテストするには、`acting_as`に`password_confirmed`をチェーンします。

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
