<!-- # Email Verification -->
# Email Verification

- [Introduction](#introduction)
- [Setting up verification](#setting-up-verification)
- [Sending verification links](#sending-verification-links)
- [Verifying the email](#verifying-the-email)
- [Requiring a verified email](#requiring-a-verified-email)
- [Changing a user's email](#changing-the-email)
- [Customizing the verification email](#customizing-the-verification-email)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Many web applications require users to confirm their email address before accessing sensitive features or receiving transactional mail. Laravel can send a signed verification link to the user's inbox, validate it when opened, and protect routes with middleware, while leaving your application in charge of rendering the verification notice page. -->
多くの Web アプリケーションは、機密性の高い機能へのアクセスや取引関連メールの受信前に、ユーザーにメールアドレスの確認を求めます。Laravel は署名付きの確認リンクをユーザーの受信箱へ送り、リンクを開いた際に検証し、ミドルウェアでルートを保護できます。確認案内ページの描画はアプリケーションが担当します。

<!-- Before getting started, configure [authentication](authentication.md) so users can sign in. -->
始める前に、ユーザーがログインできるよう [authentication](authentication.md) を設定してください。

<a name="setting-up-verification"></a>
<!-- ## Setting up verification -->
## Setting up verification

<!-- To enable email verification, derive `MustVerifyEmail` on your `User` model. The derive reads the user's address from `email` and verification timestamp from `email_verified_at`. New applications include both columns on `User` and in its migration: -->
メール認証を有効にするには、`User` モデルで `MustVerifyEmail` を導出してください。この導出実装は `email` からユーザーのアドレスを、`email_verified_at` から認証日時を読み取ります。新しいアプリケーションには、`User` とそのマイグレーションの両方にこれらのカラムが含まれています。

```rust
use laravel::auth::{Authenticatable, MustVerifyEmail};
use laravel::model::model;
use laravel::time::Timestamp;

#[model]
#[derive(Authenticatable, MustVerifyEmail)]
pub struct User {
    pub id: i64,
    pub email: String,
    pub email_verified_at: Option<Timestamp>,
    // ...
}
```

<!-- Laravel sends verification links using the [mail](mail.md) system by passing your user to `mail::to(&user)`. To make `User` usable as a recipient, implement `From<&User> for Address` in `src/models/user.rs` (see [Recipients](mail.md#recipients)): -->
Laravel はユーザーを `mail::to(&user)` に渡し、[mail](mail.md) システムで確認リンクを送信します。`User` を受信者として使うには、`src/models/user.rs` に `From<&User> for Address` を実装してください（[Recipients](mail.md#recipients) を参照）。

```rust
use laravel::mail::Address;

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}
```

<!-- Email verification requires three routes behind `Authenticate`: a notice page prompting the user to check their inbox, a route to resend the verification email, and the route that handles clicking the verification link. Throttle the resend and verify routes with separate [buckets](rate-limiting.md#throttling-routes) to prevent inbox flooding and brute-force attempts while allowing users who request a new link to open it immediately: -->
メール認証には `Authenticate` で保護された 3 つのルートが必要です。受信箱の確認を促す案内ページ、確認メールを再送するルート、確認リンクのクリックを処理するルートです。大量送信と総当たり攻撃を防ぎつつ、新しいリンクを要求したユーザーがすぐに開けるよう、再送と確認のルートを別々の [buckets](rate-limiting.md#throttling-routes) で制限してください。

```rust
use laravel::auth::Authenticate;
use laravel::http::middleware::Throttle;

route.middleware(Authenticate).group(|route| {
    route.get("/verify-email", verification::notice);

    route
        .post("/verify-email", verification::resend)
        .middleware(Throttle::per_minute(6).bucket("verification-resend"));

    route
        .get("/verify-email/{id}/{hash}", verification::verify)
        .middleware(Throttle::per_minute(6).bucket("verification-verify"));
});
```

<!-- Each verification link carries the user's ID and a hash of their email address in the `{id}` and `{hash}` parameters, so the verification route needs both. To let Laravel locate the notice page and verification route, [mark](authentication.md#marking-pages) those two handlers with `#[laravel::auth::page(..)]`: -->
各確認リンクは `{id}` と `{hash}` パラメータにユーザー ID とメールアドレスのハッシュを含むため、確認ルートには両方が必要です。Laravel が案内ページと確認ルートを見つけられるよう、2 つのハンドラーに `#[laravel::auth::page(..)]` で [mark](authentication.md#marking-pages) を付けてください。

```rust
#[laravel::auth::page(verification_notice)]
pub async fn notice(user: Authenticated<User>) -> laravel::Result<Response> {
    // ...
}

#[laravel::auth::page(verify_email)]
pub async fn verify(verification: EmailVerification<User>) -> laravel::Result<Redirect> {
    // ...
}
```

<a name="sending-verification-links"></a>
<!-- ## Sending verification links -->
## Sending verification links

<!-- Send the first link as soon as a user signs up. Take `EmailVerification<User>` as a handler argument, and pass the new user to `send_link`. This sign-up handler creates the user, logs them in, and sends the link: -->
ユーザーの登録直後に最初のリンクを送信してください。ハンドラーの引数として `EmailVerification<User>` を受け取り、新しいユーザーを `send_link` に渡します。次の登録ハンドラーはユーザーを作成してログインさせ、リンクを送信します。

```rust
use laravel::auth::{Auth, EmailVerification};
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
    verification: EmailVerification<User>,
    Valid(form): Valid<SignUp>,
) -> laravel::Result<Redirect> {
    let user = create!(User {
        name: &form.name,
        email: &form.email,
        password: &form.password,
    })
    .await?;

    auth.login(&user).await?;

    verification.send_link(&user).await?;

    Ok(redirect!(dashboard::show))
}
```

<!-- `send_link` [queues](mail.md#queueing-mail) a `VerificationEmail` containing a signed link valid for 60 minutes. It does nothing if the user's email is already verified. -->
`send_link` は 60 分間有効な署名付きリンクを含む `VerificationEmail` を [queues](mail.md#queueing-mail) に追加します。ユーザーのメールアドレスが認証済みの場合は何もしません。

<!-- Emails get lost and links expire, so the notice page has a form that asks for a new link, which posts to the `resend` handler. Both handlers send a user who has already verified their email, such as in another tab, on to the page they wanted: -->
メールが届かなかったりリンクが期限切れになったりするため、案内ページには `resend` ハンドラーへ POST して新しいリンクを要求するフォームを用意します。両ハンドラーは、別のタブで認証した場合など、すでに認証済みのユーザーを目的のページへ送ります。

```rust
use laravel::auth::{EmailVerification, MustVerifyEmail};
use laravel::inertia::{self, props};
use laravel::prelude::*;

#[laravel::auth::page(verification_notice)]
pub async fn notice(user: Authenticated<User>) -> Response {
    if user.has_verified_email() {
        return Redirect::intended(dashboard::show, ()).into_response();
    }

    inertia::render("Auth/VerifyEmail", props! { "email" => &user.email }).into_response()
}

pub async fn resend(
    user: Authenticated<User>,
    verification: EmailVerification<User>,
) -> laravel::Result<Redirect> {
    if user.has_verified_email() {
        return Ok(Redirect::intended(dashboard::show, ()));
    }

    verification.send_link(&user).await?;

    Ok(Redirect::back().with("status", "We've sent you a new verification link."))
}
```

<!-- The notice returns a `Response`, so that one branch can redirect and the other can render the page. -->
一方の分岐でリダイレクトし、もう一方でページを描画できるよう、案内ハンドラーは `Response` を返します。

<a name="verifying-the-email"></a>
<!-- ## Verifying the email -->
## Verifying the email

<!-- When the user opens the link, it runs the handler marked `#[laravel::auth::page(verify_email)]`. Call `verify` there: -->
ユーザーがリンクを開くと、`#[laravel::auth::page(verify_email)]` を付けたハンドラーが実行されます。そこで `verify` を呼び出してください。

```rust
use laravel::auth::EmailVerification;
use laravel::prelude::*;

#[laravel::auth::page(verify_email)]
pub async fn verify(verification: EmailVerification<User>) -> laravel::Result<Redirect> {
    verification.verify().await?;

    Ok(Redirect::intended(dashboard::show, ()).with("status", "Your email is verified."))
}
```

<!-- `verify` checks that the link hasn't been changed or expired, and that it was sent to the logged-in user at their current address. Then it sets the user's `email_verified_at` to now, and returns the user. A user who opens the same link twice gets the same result. -->
`verify` はリンクが改変・失効しておらず、ログイン中のユーザーの現在のアドレスへ送信されたことを確認します。その後、ユーザーの `email_verified_at` を現在時刻に設定してユーザーを返します。同じリンクを 2 回開いても同じ結果になります。

<!-- `verify` rejects invalid requests in three cases: -->
`verify` は次の 3 つの場合に不正なリクエストを拒否します。

<!--
- Guests are redirected to the login page; after signing in, `Redirect::intended` returns them to the verification link.
- Expired or tampered links return a `403` with [`InvalidSignature`](urls.md#responding-to-invalid-signed-routes).
- Links belonging to another user or an outdated email address return a `403` with `InvalidVerificationLink`.
-->
- ゲストはログインページへリダイレクトされ、ログイン後に `Redirect::intended` が確認リンクへ戻します。
- 期限切れや改変されたリンクは [`InvalidSignature`](urls.md#responding-to-invalid-signed-routes) とともに `403` を返します。
- 別のユーザーや古いメールアドレスのリンクは `InvalidVerificationLink` とともに `403` を返します。

<!-- Rather than showing a `403` error page for an expired or invalid link, you can catch `InvalidSignature` and `InvalidVerificationLink` right inside the handler and redirect the user back to the verification notice page with a status message: -->
期限切れや不正なリンクに `403` エラーページを表示する代わりに、ハンドラー内で `InvalidSignature` と `InvalidVerificationLink` を捕捉し、ステータスメッセージとともに確認案内ページへリダイレクトできます。

```rust
use laravel::auth::{EmailVerification, InvalidVerificationLink};
use laravel::prelude::*;
use laravel::url::InvalidSignature;

#[laravel::auth::page(verify_email)]
pub async fn verify(verification: EmailVerification<User>) -> laravel::Result<Redirect> {
    if let Err(error) = verification.verify().await {
        if error.is::<InvalidSignature>() || error.is::<InvalidVerificationLink>() {
            return Ok(redirect!(notice).with(
                "status",
                "That verification link has expired or is invalid. Please request a new one.",
            ));
        }

        return Err(error);
    }

    Ok(Redirect::intended(dashboard::show, ()).with("status", "Your email is verified."))
}
```

<!-- You may also handle either error globally by registering a custom [error renderer](errors.md#rendering-errors). -->
カスタム [error renderer](errors.md#rendering-errors) を登録して、どちらのエラーもグローバルに処理できます。

<a name="requiring-a-verified-email"></a>
<!-- ## Requiring a verified email -->
## Requiring a verified email

<!-- Some pages, such as billing, should wait until the user has verified their email. The `RequireVerifiedEmail` middleware lets only those users through. Put it after `Authenticate`: -->
請求などの一部のページは、メール認証後にアクセスできるようにすべきです。`RequireVerifiedEmail` ミドルウェアは認証済みユーザーだけを通します。`Authenticate` の後に配置してください。

```rust
use laravel::auth::{Authenticate, RequireVerifiedEmail};

route.middleware(Authenticate).middleware(RequireVerifiedEmail).group(|route| {
    route.get("/billing", billing::show);
});
```

<!-- `RequireVerifiedEmail` redirects unverified users to your notice page. Once they open the link, `Redirect::intended` in your `verify` handler sends them back to the page they originally requested. Requests expecting JSON receive a `403` instead. -->
`RequireVerifiedEmail` は未認証ユーザーを案内ページへリダイレクトします。リンクを開くと、`verify` ハンドラーの `Redirect::intended` が最初に要求したページへ戻します。JSON を期待するリクエストには、代わりに `403` を返します。

<!-- If `User` doesn't derive `MustVerifyEmail`, `RequireVerifiedEmail` allows every logged-in user through. To check verification status directly in your own code, call `user.has_verified_email()`: -->
`User` が `MustVerifyEmail` を導出していない場合、`RequireVerifiedEmail` はログイン済みの全ユーザーを通します。自分のコードで認証状態を直接確認するには、`user.has_verified_email()` を呼び出してください。

```rust
use laravel::auth::MustVerifyEmail;

if !user.has_verified_email() {
    // ...
}
```

<!-- When the user type is generic, such as inside a package, call `auth::has_verified_email(&user)`, which also returns `true` for a user whose type doesn't derive `MustVerifyEmail`. -->
パッケージ内など、ユーザーの型がジェネリックな場合は、`auth::has_verified_email(&user)`を呼び出します。このメソッドは、型が`MustVerifyEmail`を導出していないユーザーに対しても`true`を返します。

<a name="changing-the-email"></a>
<!-- ## Changing a user's email -->
## Changing a user's email

<!-- Whenever a user updates their email address, clear `email_verified_at` in the same update and send a new verification link to the updated address: -->
ユーザーがメールアドレスを更新するたびに、同じ更新で `email_verified_at` をクリアし、更新後のアドレスへ新しい確認リンクを送信してください。

```rust
use laravel::auth::EmailVerification;
use laravel::model::update;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateEmail {
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
}

pub async fn update_email(
    Authenticated(mut user): Authenticated<User>,
    verification: EmailVerification<User>,
    Valid(form): Valid<UpdateEmail>,
) -> laravel::Result<Redirect> {
    update!(user { email: &form.email, email_verified_at: None }).await?;

    verification.send_link(&user).await?;

    Ok(Redirect::back())
}
```

<!-- Any verification link sent to the previous address becomes invalid immediately because each link is hashed against the user's current email address. -->
各リンクはユーザーの現在のメールアドレスに基づいてハッシュ化されるため、以前のアドレスへ送信した確認リンクは直ちに無効になります。

<a name="customizing-the-verification-email"></a>
<!-- ## Customizing the verification email -->
## Customizing the verification email

<!-- By default, Laravel sends verification links using the built-in `laravel::auth::VerificationEmail` mailable, which uses the subject "Verify your email address" and renders with Laravel's [mail components](mail.md#mail-components). -->
デフォルトでは、Laravel は組み込みの `laravel::auth::VerificationEmail` mailable で確認リンクを送信します。件名は「Verify your email address」で、Laravel の [mail components](mail.md#mail-components) を使って描画します。

<!-- To customize the email's wording or layout without writing a custom mailable, copy `resources/views/auth/verify-email.html` to `resources/views/vendor/laravel/auth/verify-email.html` in your application and edit it to fit your brand. The template receives `url` for the signed verification link and `minutes` for the expiration window. -->
カスタム mailable を書かずにメールの文面やレイアウトを変更するには、`resources/views/auth/verify-email.html` をアプリケーションの `resources/views/vendor/laravel/auth/verify-email.html` へコピーし、ブランドに合わせて編集してください。テンプレートには署名付き確認リンクの `url` と有効期間を分で表す `minutes` が渡されます。

<!-- To send a [mailable](mail.md#writing-mailables) of your own, build the link with `url`, and queue your mailable wherever you would call `send_link`. This `VerifyYourEmail` mailable greets the user by name, and renders `resources/views/mail/verify-your-email.html`: -->
独自の [mailable](mail.md#writing-mailables) を送信するには、`url` でリンクを生成し、`send_link` を呼び出す箇所でその mailable をキューに追加してください。次の `VerifyYourEmail` mailable はユーザーの名前で挨拶し、`resources/views/mail/verify-your-email.html` を描画します。

```rust
use laravel::auth::{EmailVerification, MustVerifyEmail};
use laravel::mail::{self, Mailable};
use laravel::prelude::*;

#[derive(Mailable)]
#[mail(subject = "Verify your email address")]
pub struct VerifyYourEmail {
    pub name: String,
    pub url: String,
}

pub async fn resend(
    user: Authenticated<User>,
    verification: EmailVerification<User>,
) -> laravel::Result<Redirect> {
    if user.has_verified_email() {
        return Ok(Redirect::intended(dashboard::show, ()));
    }

    let url = verification.url(&user)?;

    mail::to(&user).queue(VerifyYourEmail { name: user.name.clone(), url }).await?;

    Ok(Redirect::back().with("status", "We've sent you a new verification link."))
}
```

<!-- Unlike `send_link`, your own email goes out even to a user who has already verified their email, so check first, as this handler does. -->
`send_link` とは異なり、独自のメールはメールアドレスを確認済みのユーザーにも送信されるため、このハンドラーのように、先に確認状態を調べてください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test email verification, [fake mail](mail.md#testing), read the signed `url` from the queued `VerificationEmail`, and visit it as the user: -->
メール認証をテストするには、[fake mail](mail.md#testing) を使い、キュー内の `VerificationEmail` から署名付き `url` を読み取り、そのユーザーとしてアクセスしてください。

```rust
use app::models::User;
use laravel::auth::VerificationEmail;
use laravel::mail;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_verify_their_email(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    let user = User::factory().unverified().create().await?;

    app.post("/verify-email").acting_as(&user).await.assert_redirect();

    let emails = mail.queued::<VerificationEmail>();
    let link = &emails[0].mailable().url;

    app.get(link)
        .acting_as(&user)
        .await
        .assert_redirect_to(route!(dashboard::show)?);

    Ok(())
}
```

<!-- The default `User` [factory](factories.md) creates verified users out of the box, so use `User::factory().create().await?` for verified users and `.unverified()` when testing unverified accounts. -->
デフォルトの `User` [factory](factories.md) は認証済みユーザーを作成するため、認証済みユーザーには `User::factory().create().await?` を、未認証アカウントのテストには `.unverified()` を使ってください。
