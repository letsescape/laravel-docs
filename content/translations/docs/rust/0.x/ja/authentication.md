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
    - [Logging out other devices](#logging-out-other-devices)
- [Changing a password](#changing-a-password)
- [Stateless authentication](#request-guards)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel provides built-in authentication backed by [sessions](session.md) and "remember me" cookies, along with [password resets](passwords.md) and [email verification](verification.md), while letting your application control its own login pages and forms. If you want users to sign in with Google, GitHub, or Microsoft, check out the [Social login](social-login.md) guide. -->
Laravel は [sessions](session.md) と「ログイン状態を保持する」Cookie による組み込み認証、[password resets](passwords.md)、[email verification](verification.md) を提供し、ログインページやフォームはアプリケーション側で制御できます。Google、GitHub、Microsoft でのログインを提供するには、[Social login](social-login.md) ガイドを参照してください。

<!-- Authentication works through a "guard" and a "user provider". The guard identifies the user for each incoming request, while the provider loads that user from storage, typically your `users` table. The built-in session guard uses the session cookie on `web` routes; for token-based APIs, you can define a [request guard](#request-guards). -->
認証は「ガード」と「ユーザープロバイダ」を通じて動作します。ガードが受信リクエストごとにユーザーを特定し、プロバイダが通常は `users` テーブルなどのストレージからユーザーを取得します。組み込みのセッションガードは `web` ルートでセッション Cookie を使います。トークンベースの API には [request guard](#request-guards) を定義できます。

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
ユーザーは `Authenticatable` を派生する [model](models.md) です。この派生マクロは `id`、`password`、`remember_token` フィールドからユーザー ID、パスワードハッシュ、ログイン保持トークンを読み取ります。`src/models/user.rs` のデフォルトの `User` モデルは次のとおりです。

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

<!-- Neither `PasswordHash` nor `RememberToken` implements `Serialize`, so `User` compiles only once you skip both fields. That way, neither the password hash nor the remember token can leak into a page or JSON response. -->
`PasswordHash`も`RememberToken`も`Serialize`を実装していないため、両方のフィールドをスキップして初めて`User`がコンパイルできます。これにより、パスワードハッシュもログイン状態を保持するためのトークンも、ページやJSONレスポンスに漏れることがなくなります。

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
    inertia::render("auth/Login", props! {})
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
-->
| 属性 | ページ | ユーザーの遷移元 |
| --- | --- | --- |
| `#[laravel::auth::page(login)]` | ログインページ | ゲストの場合は [`Authenticate`](#redirecting-guests) |
| `#[laravel::auth::page(home)]` | ログイン中のユーザーのホーム（例：ダッシュボード） | [`RedirectIfAuthenticated`](#pages-for-guests-only)（ログイン中のユーザーの場合） |
| `#[laravel::auth::page(reset_password)]` | 新しいパスワードを設定するフォーム | [password reset emails](passwords.md#sending-reset-links)内のリンク |
| `#[laravel::auth::page(verification_notice)]` | ユーザーにメールアドレスの確認を求めるページ | まだ確認していないユーザーに対して、[`RequireVerifiedEmail`](verification.md#requiring-a-verified-email) |
| `#[laravel::auth::page(verify_email)]` | メールアドレスを検証するハンドラー | [verification emails](verification.md#sending-verification-links) 内のリンク |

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

<!-- Laravel hashes passwords using Bcrypt. When you raise `BCRYPT_ROUNDS`, `attempt` automatically rehashes the user's password with the new work factor on their next login, as [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed) describes. -->
Laravel は Bcrypt でパスワードをハッシュ化します。`BCRYPT_ROUNDS` を引き上げると、[Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed) の説明どおり、次回ログイン時に `attempt` が新しいコストでパスワードを自動的に再ハッシュします。

<a name="throttling-login-attempts"></a>
<!-- ### Throttling login attempts -->
### Throttling login attempts

<!-- Throttle your login handler so an attacker can't try thousands of passwords a minute. To count only failed attempts and clear the counter once the user signs in, extract `ValidRequest<Login>` so you have the client's IP address, check the [rate limit](rate-limiting.md#counting-only-some-attempts) before calling `attempt`, and call `hit` only on failure: -->
攻撃者が 1 分間に何千ものパスワードを試せないよう、ログインハンドラーにレート制限を設定してください。失敗だけを数え、成功時にカウンターを消去するには、クライアント IP を得るため `ValidRequest<Login>` を抽出し、`attempt` の前に [rate limit](rate-limiting.md#counting-only-some-attempts) を確認して、失敗時だけ `hit` を呼び出します。

```rust
use laravel::auth::Auth;
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::ValidRequest;

pub async fn login(auth: Auth<User>, login: ValidRequest<Login>) -> laravel::Result<Redirect> {
    let limit = Limit::per_minute(5);

    let key = format!("login:{}|{}", login.email.to_lowercase(), login.request().ip());

    rate_limit::check(&key, limit).await??;

    if let Err(error) = auth.attempt(&login.email, &login.password).remember(login.remember).await {
        rate_limit::hit(&key, limit).await?;
        return Err(error);
    }

    rate_limit::clear(&key).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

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

<a name="logging-in-a-user-you-already-have"></a>
<!-- ### Logging in a user you already have -->
### Logging in a user you already have

<!-- To log in a user without checking a password (for example, right after registration), pass them to `login`: -->
パスワードを確認せずにユーザーをログインさせるには（たとえば、登録直後など）、そのユーザーを `login` に渡します。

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

<!-- Internally, `attempt` calls `validate` followed by `login`. When you want custom behavior on failure, call both methods yourself: `validate` checks the email and password and returns `Option<User>` without signing the user in. -->
内部では、`attempt` は `validate` に続いて `login` を呼び出します。失敗時の動作を調整する場合は、両メソッドを直接呼び出してください。`validate` はメールアドレスとパスワードを確認し、ログインさせずに `Option<User>` を返します。

<!-- For example, suppose your `users` table has a nullable `suspended_at` column. This handler for the `Login` form [above](#attempting-a-login) logs failed attempts and informs suspended users why their account is locked: -->
例えば `users` テーブルに null を許容する `suspended_at` カラムがあるとします。次のハンドラーは [above](#attempting-a-login) の `Login` フォームを処理し、失敗した試行を記録して、停止中のユーザーにアカウントがロックされた理由を伝えます。

```rust
use laravel::auth::Auth;
use laravel::prelude::*;
use laravel::validation::invalid;

pub async fn login(auth: Auth<User>, form: Valid<Login>) -> laravel::Result<Redirect> {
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

<!-- For routes accessible to both guests and signed-in users, extract `Auth<User>` and call `auth.user().await?`, which returns `Option<User>`: -->
ゲストとログイン済みユーザーの両方が利用できるルートでは、`Auth<User>` を抽出し、`Option<User>` を返す `auth.user().await?` を呼び出します。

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

<a name="logging-out-other-devices"></a>
<!-- ### Logging out other devices -->
### Logging out other devices

<!-- To sign a user out of their other active sessions without logging out their current device, confirm their current password and pass it to `update_password`: -->
現在の端末のログインを維持したまま他の有効なセッションからログアウトさせるには、現在のパスワードを確認して `update_password` に渡します。

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct LogoutOtherDevices {
    #[validate(required, current_password)]
    password: Password,
}

pub async fn logout_other_devices(
    auth: Auth<User>,
    Valid(form): Valid<LogoutOtherDevices>,
) -> laravel::Result<Redirect> {
    auth.update_password(&form.password).await?;

    Ok(Redirect::back().with("status", "You're logged out on your other devices."))
}
```

<!-- Under the hood, Laravel stores a signed fingerprint of the user's password hash in each session and "remember me" cookie and verifies it on every request. Because Bcrypt generates a new random salt every time it hashes a password, calling `update_password` produces a different stored hash even for the same password. Laravel refreshes the fingerprint on the current device (keeping it signed in), while every other device's session and "remember me" cookie fails the fingerprint check on its next request and is automatically logged out. -->
内部では、Laravel は各セッションとログイン保持 Cookie にパスワードハッシュの署名付きフィンガープリントを保存し、リクエストごとに検証します。Bcrypt はハッシュ化のたびに新しいランダムなソルトを生成するため、同じパスワードでも `update_password` を呼ぶと保存されるハッシュが変わります。Laravel は現在の端末のフィンガープリントを更新してログインを維持します。他のすべての端末のセッションとログイン保持 Cookie は、次のリクエストで検証に失敗して自動的にログアウトします。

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

<!-- API clients, such as mobile apps or other servers, typically authenticate each request with a bearer token, API key header, or signed credential instead of a session cookie. To authenticate stateless requests, implement `RequestGuard` on a [service](container.md). Its `user` method inspects the incoming `Request` and returns the matching user, or `None` if the request cannot be authenticated. -->
モバイルアプリや他のサーバーなどの API クライアントは、通常セッション Cookie の代わりに Bearer トークン、API キーヘッダー、署名付き認証情報でリクエストごとに認証します。ステートレスなリクエストを認証するには、[service](container.md) に `RequestGuard` を実装します。その `user` メソッドは受信した `Request` を調べ、対応するユーザーを返し、認証できなければ `None` を返します。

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

    async fn user(&self, request: &Request) -> laravel::Result<Option<User>> {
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

<!-- If the guard returns `None`, Laravel returns the same unauthenticated response as `Authenticate`: `401` for JSON requests, or a redirect to the login page for browser requests. Otherwise, `Authenticated<User>`, `Auth<User>`, and `request.user()` resolve to the authenticated user: -->
ガードが `None` を返すと、Laravel は `Authenticate` と同じ未認証レスポンスを返します。JSON リクエストには `401`、ブラウザーのリクエストにはログインページへのリダイレクトです。それ以外では `Authenticated<User>`、`Auth<User>`、`request.user()` が認証済みユーザーに解決されます。

```rust
use laravel::prelude::*;

pub async fn me(Authenticated(user): Authenticated<User>) -> Json<User> {
    Json(user)
}
```

<!-- A request guard needs no session, so it works on routes in the `api` group. Because there's no session there, `login`, `attempt`, `logout`, and `update_password` return a server error on those routes. -->
リクエストガードはセッションを必要としないため、`api` グループのルートでも動作します。そこにはセッションがないため、`login`、`attempt`、`logout`、`update_password` はサーバーエラーを返します。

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
