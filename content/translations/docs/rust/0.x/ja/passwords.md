<!-- # Resetting Passwords -->
# Resetting Passwords

- [Introduction](#introduction)
- [Preparing your application](#preparing-your-application)
- [Routing](#routing)
- [Sending reset links](#sending-reset-links)
- [Resetting the password](#resetting-the-password)
    - [Logging the user in after a reset](#logging-in-after-a-reset)
    - [Checking a link before showing the form](#checking-a-link)
- [Customizing the reset email](#customizing-the-reset-email)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel can handle generating and verifying password reset tokens, sending reset emails, and updating user passwords through the `Passwords<User>` extractor, while leaving your application in charge of the routes and forms. -->
Laravel は `Passwords<User>` エクストラクターを通じてパスワードリセットトークンの生成と検証、リセットメールの送信、ユーザーパスワードの更新を処理できます。ルートとフォームはアプリケーション側で管理します。

<!-- Before getting started, configure [authentication](authentication.md) so users can sign in. -->
始める前に、ユーザーがログインできるように [authentication](authentication.md) を設定してください。

<a name="preparing-your-application"></a>
<!-- ## Preparing your application -->
## Preparing your application

<!-- Laravel sends password reset emails using the [mail](mail.md) system by passing your user to `mail::to(&user)`. To make `User` usable as a recipient, implement `From<&User> for Address` in `src/models/user.rs` (see [Recipients](mail.md#recipients)): -->
Laravel はユーザーを `mail::to(&user)` に渡し、[mail](mail.md) システムでパスワードリセットメールを送信します。`User` を宛先として使えるよう、`src/models/user.rs` に `From<&User> for Address` を実装してください（[Recipients](mail.md#recipients) を参照）。

```rust
use laravel::mail::Address;

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}
```

<!-- Reset emails are [queued](mail.md#queueing-mail) so the response doesn't wait for your mail provider, which means a [queue worker](queues.md#running-the-worker) must be running to deliver them. -->
レスポンスがメールプロバイダーを待たずに済むよう、リセットメールは [queued](mail.md#queueing-mail) として処理されます。そのため、配送には [queue worker](queues.md#running-the-worker) が動作している必要があります。

<!-- Laravel keeps reset tokens in your default [cache](cache.md) store. When you run more than one server, use a store that every server shares, such as `database` or `redis`, not `memory`. -->
Laravel は既定の [cache](cache.md) ストアにリセットトークンを保存します。複数のサーバーで運用する場合は、`memory` ではなく `database` や `redis` など、すべてのサーバーが共有するストアを使用してください。

<!-- Reset links start with the request's host. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, so a forged `Host` header can't point a link at another site. If you serve other domains too, add them to your [trusted hosts](middleware.md#trusting-hosts). -->
リセットリンクはリクエストのホストで始まります。本番環境では、Laravel は `APP_URL` のホストとそのサブドメインへのリクエストにのみ応答するため、偽造した `Host` ヘッダーで別のサイトへのリンクを作ることはできません。ほかのドメインも提供する場合は、[trusted hosts](middleware.md#trusting-hosts) に追加してください。

<a name="routing"></a>
<!-- ## Routing -->
## Routing

<!-- A reset needs four routes: two to show the forgot password form and send the link, and two to show the reset form and save the new password. Add them to your `web` routes, behind `RedirectIfAuthenticated`, which sends a user who is already logged in to their home page instead: -->
リセットには 4 つのルートが必要です。パスワードを忘れた場合のフォーム表示とリンク送信に 2 つ、リセットフォームの表示と新しいパスワードの保存に 2 つを使います。ログイン済みユーザーをホームページに移動させる `RedirectIfAuthenticated` の下に、これらを `web` ルートとして追加してください。

```rust
use laravel::auth::RedirectIfAuthenticated;

route.middleware(RedirectIfAuthenticated).group(|route| {
    route.get("/forgot-password", passwords::show_forgot_password);
    route.post("/forgot-password", passwords::send_reset_link);
    route.get("/reset-password/{token}", passwords::show_reset_password);
    route.post("/reset-password", passwords::reset_password);
});
```

<a name="sending-reset-links"></a>
<!-- ## Sending reset links -->
## Sending reset links

<!-- Your forgot password page should show a form with an `email` field. When the user submits it, validate the email and pass it to `send_reset_link`, which emails the user a link to your reset page: -->
パスワードを忘れた場合のページには、`email`フィールドを含むフォームを表示してください。ユーザーがフォームを送信したら、メールアドレスをバリデーションして`send_reset_link`に渡します。これにより、リセットページへのリンクがユーザーにメールで送信されます。

```rust
use laravel::auth::Passwords;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

#[laravel::input]
#[validate(anyone)]
pub struct ForgotPassword {
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
}

pub async fn show_forgot_password() -> Page {
    inertia::render("Auth/ForgotPassword", props! {})
}

pub async fn send_reset_link(
    passwords: Passwords<User>,
    Valid(form): Valid<ForgotPassword>,
) -> laravel::Result<Redirect> {
    passwords.send_reset_link(&form.email).await?;

    Ok(
        Redirect::back()
            .with("status", "If that email has an account, we've sent it a reset link."),
    )
}
```

<!-- When no user matches the email, `send_reset_link` sends nothing and returns the same outcome so the response never reveals whether an account exists. Keep your status message identical in both cases. If the user requests another link within 60 seconds, `send_reset_link` skips sending; otherwise, the new link replaces the previous one. -->
メールアドレスに一致するユーザーがいない場合、`send_reset_link`は何も送信せず、同じ結果を返します。そのため、レスポンスからアカウントの存在が明らかになることはありません。どちらの場合もステータスメッセージを同一にしてください。ユーザーが60秒以内に別のリンクをリクエストした場合、`send_reset_link`は送信をスキップします。それ以外の場合、新しいリンクが以前のリンクに置き換わります。

<a name="resetting-the-password"></a>
<!-- ## Resetting the password -->
## Resetting the password

<!-- The link in the email opens the handler you [marked](authentication.md#marking-pages) with `#[laravel::auth::page(reset_password)]`. The reset token arrives in the `{token}` route parameter and the email address arrives in the query string, as in `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`. -->
メールのリンクは `#[laravel::auth::page(reset_password)]` で [marked](authentication.md#marking-pages) したハンドラーを開きます。リセットトークンは `{token}` ルートパラメーター、メールアドレスはクエリ文字列で届きます。たとえば `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com` の形式です。

<!-- Your reset page should show a form with the email, a new password and its confirmation, and the token in a hidden field. When the user submits it, pass the form's values to `reset`: -->
リセットページには、メールアドレス、新しいパスワードとその確認用フィールド、およびトークンを格納する非表示フィールドを含むフォームを表示してください。ユーザーがフォームを送信したら、フォームの値を`reset`に渡します。

```rust
use laravel::auth::Passwords;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

#[laravel::input]
#[validate(anyone)]
pub struct ResetPassword {
    #[validate(required)]
    token: String,
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
    #[validate(required, password, confirmed)]
    password: Password,
}

#[laravel::query]
pub struct ResetLink {
    #[default]
    email: String,
}

#[laravel::auth::page(reset_password)]
pub async fn show_reset_password(
    Params(token): Params<String>,
    Query(ResetLink { email }): Query<ResetLink>,
) -> Page {
    inertia::render(
        "Auth/ResetPassword",
        props! { "token" => token, "email" => email },
    )
}

pub async fn reset_password(
    passwords: Passwords<User>,
    Valid(form): Valid<ResetPassword>,
) -> laravel::Result<Redirect> {
    passwords.reset(&form.email, &form.token, &form.password).await?;

    Ok(redirect!(auth::show_login).with("status", "Your password has been reset."))
}
```

<!-- Make the email field read-only, with `autocomplete="username"`, so a password manager saves the new password for that account. -->
パスワードマネージャーがそのアカウントの新しいパスワードを保存できるように、メールアドレスのフィールドを読み取り専用にして `autocomplete="username"` を指定してください。

<!-- `reset` verifies the reset token, stores the new password, and returns the user. Each reset token is single-use and valid for 60 minutes. If a reset token is invalid or expired, `reset` returns a validation error on the `email` field with the message `"This password reset token is invalid."`, so display errors for that field. Like [changing a password](authentication.md#changing-a-password), a reset logs the user out on every device. -->
`reset` はリセットトークンを検証し、新しいパスワードを保存してユーザーを返します。各トークンは 1 回限り使用でき、60 分間有効です。無効または期限切れの場合、`reset` は `email` フィールドに `"This password reset token is invalid."` というバリデーションエラーを返すため、そのフィールドのエラーを表示してください。[changing a password](authentication.md#changing-a-password) と同様に、リセットするとユーザーはすべてのデバイスからログアウトされます。

<a name="logging-in-after-a-reset"></a>
<!-- ### Logging the user in after a reset -->
### Logging the user in after a reset

<!-- `reset` doesn't log the user in. To log them in instead of sending them to the login page, pass the user that `reset` returns to `login`. Call `with_two_factor()` so users who have enabled [two-factor authentication](two-factor-authentication.md) still need to enter a code: -->
`reset`はユーザーをログインさせません。ログインページに送る代わりにログインさせるには、`reset`が返すユーザーを`login`に渡します。[two-factor authentication](two-factor-authentication.md)を有効にしているユーザーが引き続きコードを入力する必要があるように、`with_two_factor()`を呼び出します。

```rust
use laravel::auth::{Auth, Passwords};
use laravel::prelude::*;

pub async fn reset_password(
    passwords: Passwords<User>,
    auth: Auth<User>,
    Valid(form): Valid<ResetPassword>,
) -> laravel::Result<Redirect> {
    let user = passwords.reset(&form.email, &form.token, &form.password).await?;

    auth.login(&user).with_two_factor().await?;

    Ok(redirect!(dashboard::show))
}
```

<a name="checking-a-link"></a>
<!-- ### Checking a link before showing the form -->
### Checking a link before showing the form

<!-- A user may open an expired or already-used link. To notify them before they enter a new password, call `validate` on the reset page. It returns the matching user without consuming the reset token. If the link is invalid, you can check for `InvalidResetToken`: -->
ユーザーが期限切れまたは使用済みのリンクを開く場合があります。新しいパスワードを入力する前にユーザーに通知するには、リセットページで`validate`を呼び出します。リセットトークンを消費せずに、一致するユーザーを返します。リンクが無効な場合は、`InvalidResetToken`を確認できます。

```rust
use laravel::auth::{InvalidResetToken, Passwords};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

#[laravel::auth::page(reset_password)]
pub async fn show_reset_password(
    passwords: Passwords<User>,
    Params(token): Params<String>,
    Query(ResetLink { email }): Query<ResetLink>,
) -> laravel::Result<Page> {
    if let Err(error) = passwords.validate(&email, &token).await {
        if error.is::<InvalidResetToken>() {
            return Ok(inertia::render("Auth/ResetLinkExpired", props! {}));
        }

        return Err(error);
    }

    Ok(inertia::render(
        "Auth/ResetPassword",
        props! { "token" => token, "email" => email },
    ))
}
```

<a name="customizing-the-reset-email"></a>
<!-- ## Customizing the reset email -->
## Customizing the reset email

<!-- By default, Laravel sends password reset links using the built-in `laravel::auth::ResetPasswordEmail` mailable, which uses the subject "Reset your password" and renders with Laravel's [mail components](mail.md#mail-components). -->
既定では、Laravel は組み込みの `laravel::auth::ResetPasswordEmail` Mailable でパスワードリセットリンクを送信します。件名は "Reset your password" で、Laravel の [mail components](mail.md#mail-components) によって描画されます。

<!-- To customize the email's wording or layout without writing a custom mailable, copy `resources/views/auth/reset-password.html` to `resources/views/vendor/laravel/auth/reset-password.html` in your application and edit it to fit your brand. The template receives `url` for the reset link and `minutes` for the expiration window. -->
独自の Mailable を作らずにメールの文言やレイアウトを変えるには、`resources/views/auth/reset-password.html` をアプリケーションの `resources/views/vendor/laravel/auth/reset-password.html` にコピーして、ブランドに合わせて編集してください。テンプレートにはリセットリンクの `url` と有効期間の `minutes` が渡されます。

<!-- To send a custom [mailable](mail.md#writing-mailables), such as a `ResetYourPassword` email greeting the user by name, call `send_reset_link_with`. It generates a reset token and passes both the user and reset token to your closure so you can build the link and queue the email. Because each reset token is bound to the email address passed in, include that same email address in the link: -->
ユーザーの名前で挨拶する `ResetYourPassword` メールなど、独自の [mailable](mail.md#writing-mailables) を送るには `send_reset_link_with` を呼び出します。リセットトークンを生成し、ユーザーとトークンをクロージャーに渡すので、リンクを組み立ててメールをキューに入れられます。各トークンは渡されたメールアドレスに紐づくため、リンクにも同じメールアドレスを含めてください。

```rust
use laravel::auth::Passwords;
use laravel::mail;
use laravel::prelude::*;

pub async fn send_reset_link(
    passwords: Passwords<User>,
    Valid(form): Valid<ForgotPassword>,
) -> laravel::Result<Redirect> {
    passwords
        .send_reset_link_with(&form.email, async |user, token| {
            let url = route!(show_reset_password, token = &token, email = &form.email)?;

            mail::to(&user).queue(ResetYourPassword { name: user.name.clone(), url }).await
        })
        .await?;

    Ok(
        Redirect::back()
            .with("status", "If that email has an account, we've sent it a reset link."),
    )
}
```

<!-- Because a reset token allows changing the user's password, keep it out of unencrypted storage. Queue the email via `mail::to(..).queue(..)`, which encrypts queued mail, rather than placing the reset token in a plain [queued job](queues.md). -->
リセットトークンがあればユーザーのパスワードを変更できるため、暗号化されていないストレージに保存しないでください。トークンを通常の [queued job](queues.md) に入れるのではなく、キューに入れるメールを暗号化する `mail::to(..).queue(..)` を使用してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a password reset, [fake mail](mail.md#testing), read the `token` from the queued `ResetPasswordEmail`, and submit the reset form with it: -->
パスワードリセットをテストするには [fake mail](mail.md#testing) を使い、キューに入った `ResetPasswordEmail` から `token` を読み取り、そのトークンでリセットフォームを送信します。

```rust
use app::models::User;
use laravel::auth::ResetPasswordEmail;
use laravel::mail;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_reset_their_password(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    let user = User::factory().create().await?;

    app.post("/forgot-password")
        .form([("email", user.email.as_str())])
        .await
        .assert_redirect();

    let emails = mail.queued::<ResetPasswordEmail>();
    let token = &emails[0].mailable().token;

    app.post("/reset-password")
        .form([
            ("token", token.as_str()),
            ("email", user.email.as_str()),
            ("password", "new-password"),
            ("password_confirmation", "new-password"),
        ])
        .await
        .assert_redirect_to(route!(auth::show_login)?);

    Ok(())
}
```
