<!-- # Resetting Passwords -->
# Resetting Passwords

<!--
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
-->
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

<!-- Most web applications let users reset a forgotten password. A user asks for a reset link, opens the email, and picks a new password. Laravel makes and checks the reset tokens, sends the email, and saves the new password, so your application only provides the routes and the forms. Your handlers do the rest with `Passwords<User>`, which they take as an argument. -->
ほとんどのWebアプリケーションでは、忘れたパスワードをユーザーがリセットできます。ユーザーはリセットリンクを要求し、メールを開いて、新しいパスワードを選びます。Laravelがリセットトークンの生成と検証、メールの送信、新しいパスワードの保存を行うため、アプリケーションはルートとフォームを用意するだけです。残りの処理は、ハンドラーが引数として受け取る`Passwords<User>`を使って行います。

<!-- Before you start, set up [authentication](authentication.md), so users can log in. -->
始める前に、ユーザーがログインできるように[authentication](authentication.md)を設定してください。

<a name="preparing-your-application"></a>
<!-- ## Preparing your application -->
## Preparing your application

<!-- The reset email goes to `mail::to(&user)`, so your `User` model needs `From<&User> for Address`, as [Recipients](mail.md#recipients) shows. The email is [queued](mail.md#queueing-mail), so the response doesn't wait for your mail provider, and a [queue worker](queues.md#running-the-worker) must run to send it. -->
リセットメールは`mail::to(&user)`に送信されるため、[Recipients](mail.md#recipients)で示すように、`User`モデルには`From<&User> for Address`が必要です。メールは[queued](mail.md#queueing-mail)されるため、レスポンスはメールプロバイダーの処理を待ちません。また、メールを送信するには[queue worker](queues.md#running-the-worker)を実行する必要があります。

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

<!-- Throttle the `POST /forgot-password` route too. Laravel ignores repeat requests for the same user, but without a limit one client could send reset emails to thousands of addresses. [Rate limiting](rate-limiting.md#throttling-routes) shows how to attach a `Throttle`. -->
`POST /forgot-password`ルートにもレート制限を設定してください。Laravelは同じユーザーに対する繰り返しのリクエストを無視しますが、制限がなければ、1つのクライアントが数千のアドレスにリセットメールを送信できてしまいます。[Rate limiting](rate-limiting.md#throttling-routes)では、`Throttle`を適用する方法を説明しています。

<!-- The rest of this page writes those four handlers, in a `passwords` module of your own. -->
このページの残りの部分では、独自の `passwords` モジュールにこれら4つのハンドラーを記述します。

<a name="sending-reset-links"></a>
<!-- ## Sending reset links -->
## Sending reset links

<!-- The forgot password page shows a form with an `email` field. When the user submits it, validate the email and pass it to `send_reset_link`, which emails the user a link to your reset page: -->
パスワードを忘れた場合のページには、`email` フィールドを持つフォームを表示します。ユーザーがフォームを送信したら、メールアドレスを検証して `send_reset_link` に渡します。これにより、リセットページへのリンクがユーザーにメールで送信されます。

```rust
use laravel::auth::Passwords;
use laravel::inertia::{self, props};
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(anyone)]
pub struct ForgotPassword {
    #[validate(required, email)]
    email: String,
}

pub async fn show_forgot_password() -> laravel::Result<inertia::Response> {
    inertia::render("auth/ForgotPassword", props! {})
}

pub async fn send_reset_link(passwords: Passwords<User>, Valid(form): Valid<ForgotPassword>) -> laravel::Result<Redirect> {
    passwords.send_reset_link(&form.email).await?;

    Ok(Redirect::back().with("status", "If that email has an account, we've sent it a reset link."))
}
```

<!-- When no user has the email, `send_reset_link` sends nothing and returns the same result, so the response doesn't tell anyone who has an account. Word your status message the same way. If the user asks again within 60 seconds of their last link, `send_reset_link` sends nothing. Otherwise, the new link replaces their previous one. -->
そのメールアドレスを持つユーザーがいない場合、`send_reset_link` は何も送信せず、同じ結果を返すため、レスポンスから誰がアカウントを持っているかはわかりません。ステータスメッセージも同様に、アカウントの有無がわからない文言にしてください。前回のリンクから 60 秒以内にユーザーが再度リクエストした場合、`send_reset_link` は何も送信しません。それ以外の場合、新しいリンクが以前のリンクに置き換わります。

<a name="resetting-the-password"></a>
<!-- ## Resetting the password -->
## Resetting the password

<!-- The link in the email opens the handler that you [mark](authentication.md#marking-pages) with `#[laravel::auth::page(reset_password)]`. The token is in the route's `{token}` parameter and the email is in the query string, as in `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`. -->
メール内のリンクは、`#[laravel::auth::page(reset_password)]` で[mark](authentication.md#marking-pages)ハンドラーを開きます。`https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com` のように、トークンはルートの `{token}` パラメーターに、メールアドレスはクエリ文字列に含まれます。

<!-- The reset page shows a form with the email, a new password and its confirmation, and the token in a hidden field. When the user submits it, pass the form's values to `reset`: -->
リセットページには、メールアドレス、新しいパスワードとその確認入力、および非表示フィールドに格納されたトークンを含むフォームを表示します。ユーザーがフォームを送信したら、フォームの値を `reset` に渡します。

```rust
use laravel::auth::Passwords;
use laravel::hash::Password;
use laravel::inertia::{self, props};
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(anyone)]
pub struct ResetPassword {
    #[validate(required)]
    token: String,
    #[validate(required, email)]
    email: String,
    #[validate(required, min_length = 8, confirmed)]
    password: Password,
}

#[laravel::auth::page(reset_password)]
pub async fn show_reset_password(Params(token): Params<String>, request: Request) -> laravel::Result<inertia::Response> {
    let email = request.query("email").unwrap_or_default();

    inertia::render("auth/ResetPassword", props! { "token" => token, "email" => email })
}

pub async fn reset_password(passwords: Passwords<User>, Valid(form): Valid<ResetPassword>) -> laravel::Result<Redirect> {
    passwords.reset(&form.email, &form.token, &form.password).await?;

    Ok(Redirect::route(auth::show_login, ()).with("status", "Your password has been reset."))
}
```

<!-- Make the email field read-only, with `autocomplete="username"`, so a password manager saves the new password for that account. -->
パスワードマネージャーがそのアカウントの新しいパスワードを保存できるように、メールアドレスのフィールドを読み取り専用にし、`autocomplete="username"` を指定してください。

<!-- `reset` checks the token, stores the new password, and returns the user. A token works once, for 60 minutes. When the token is wrong or has expired, `reset` returns a validation error, with "This password reset token is invalid." on the `email` field, so show that field's errors. Like [changing a password](authentication.md#changing-a-password), a reset logs the user out on every device. -->
`reset` はトークンを確認し、新しいパスワードを保存して、ユーザーを返します。トークンは 60 分間有効で、1回だけ使用できます。トークンが間違っているか有効期限が切れている場合、`reset` は `email` フィールドに「This password reset token is invalid.」というバリデーションエラーを返すため、そのフィールドのエラーを表示してください。[changing a password](authentication.md#changing-a-password)と同様に、リセットするとすべてのデバイスでユーザーがログアウトされます。

<a name="logging-in-after-a-reset"></a>
<!-- ### Logging the user in after a reset -->
### Logging the user in after a reset

<!-- `reset` doesn't log the user in. To log them in instead of sending them to the login page, pass the user that `reset` returns to `login`: -->
`reset` はユーザーをログインさせません。ログインページに送る代わりにログインさせるには、`reset` が返したユーザーを `login` に渡してください。

```rust
use laravel::auth::{Auth, Passwords};
use laravel::prelude::*;
use laravel::validation::Valid;

pub async fn reset_password(
    passwords: Passwords<User>,
    auth: Auth<User>,
    Valid(form): Valid<ResetPassword>,
) -> laravel::Result<Redirect> {
    let user = passwords.reset(&form.email, &form.token, &form.password).await?;

    auth.login(&user).await?;

    Ok(Redirect::route(dashboard::show, ()))
}
```

<a name="checking-a-link"></a>
<!-- ### Checking a link before showing the form -->
### Checking a link before showing the form

<!-- A user may open a link that has expired, or one they already used. To tell them before they type a new password, check the link with `validate` on the reset page. It returns the user the token belongs to, or `None`, and leaves the token working: -->
ユーザーは、有効期限が切れたリンクや、すでに使用したリンクを開くことがあります。新しいパスワードを入力する前にそのことを伝えるには、リセットページで `validate` を使ってリンクを確認します。これはトークンが属するユーザー、または `None` を返し、トークンは引き続き使用できます:

```rust
use laravel::auth::Passwords;
use laravel::inertia::{self, props};
use laravel::prelude::*;

#[laravel::auth::page(reset_password)]
pub async fn show_reset_password(
    passwords: Passwords<User>,
    Params(token): Params<String>,
    request: Request,
) -> laravel::Result<inertia::Response> {
    let email = request.query("email").unwrap_or_default();

    if passwords.validate(&email, &token).await?.is_none() {
        return inertia::render("auth/ResetLinkExpired", props! {});
    }

    inertia::render("auth/ResetPassword", props! { "token" => token, "email" => email })
}
```

<a name="customizing-the-reset-email"></a>
<!-- ## Customizing the reset email -->
## Customizing the reset email

<!-- The reset email is `laravel::auth::ResetPasswordEmail`, with the subject "Reset your password". It uses the [mail components](mail.md#mail-components). To change its wording or layout, copy the framework's `resources/views/auth/reset-password.html` to `resources/views/vendor/laravel/auth/reset-password.html` in your application, and edit your copy. The view receives `url`, the link, and `minutes`, how long the link works. -->
リセットメールは `laravel::auth::ResetPasswordEmail` で、件名は「Reset your password」です。[mail components](mail.md#mail-components) を使用します。文言やレイアウトを変更するには、フレームワークの `resources/views/auth/reset-password.html` をアプリケーション内の `resources/views/vendor/laravel/auth/reset-password.html` にコピーし、そのコピーを編集します。ビューは、リンクである `url` と、リンクの有効期間である `minutes` を受け取ります。

<!-- To send a [mailable](mail.md#writing-mailables) of your own, such as a `ResetYourPassword` email that greets the user by name, call `send_reset_link_with` instead. It makes the token and passes the user and the token to your closure, which builds the link and queues the email. The token works only with the email you passed in, so put that same email in the link: -->
ユーザーの名前を使って挨拶する `ResetYourPassword` メールなど、独自の [mailable](mail.md#writing-mailables) を送信するには、代わりに `send_reset_link_with` を呼び出します。これはトークンを生成し、ユーザーとトークンをクロージャに渡します。そのクロージャでリンクを作成し、メールをキューに入れます。トークンは渡したメールアドレスでのみ機能するため、リンクにも同じメールアドレスを含めてください:

```rust
use laravel::auth::Passwords;
use laravel::mail;
use laravel::prelude::*;
use laravel::validation::Valid;

pub async fn send_reset_link(passwords: Passwords<User>, Valid(form): Valid<ForgotPassword>) -> laravel::Result<Redirect> {
    passwords
        .send_reset_link_with(&form.email, async |user, token| {
            let url = laravel::url::route(show_reset_password, [("token", &token), ("email", &form.email)])?;

            mail::to(&user).queue(ResetYourPassword { name: user.name.clone(), url }).await
        })
        .await?;

    Ok(Redirect::back().with("status", "If that email has an account, we've sent it a reset link."))
}
```

<!-- The token resets the user's password, so keep it out of places that store data in plain text. Queue the email with `mail::to(..).queue(..)`, which encrypts it on the queue. Don't put the token in a [job](queues.md) of your own, because the queue doesn't encrypt other jobs. -->
トークンはユーザーのパスワードをリセットするため、データを平文で保存する場所には置かないでください。`mail::to(..).queue(..)` を使ってメールをキューに入れると、キュー上で暗号化されます。キューは他のジョブを暗号化しないため、独自の [job](queues.md) にトークンを含めないでください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a reset, [fake mail](mail.md#testing), take the token from the link in the queued `ResetPasswordEmail`, and submit the reset form with it: -->
リセットをテストするには、[fake mail](mail.md#testing)、キューに入れられた `ResetPasswordEmail` 内のリンクからトークンを取得し、そのトークンを使ってリセットフォームを送信します:

```rust
use laravel::auth::ResetPasswordEmail;
use laravel::mail;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_reset_their_password(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    app.post("/forgot-password").form([("email", "taylor@laravel.com")]).await.assert_redirect();

    let emails = mail.queued::<ResetPasswordEmail>();
    let text = emails[0].text().unwrap();
    let link = text.split_whitespace().find(|word| word.starts_with("http://localhost/reset-password/")).unwrap();
    let token = link["http://localhost/reset-password/".len()..].split('?').next().unwrap();

    app.post("/reset-password")
        .form([
            ("token", token),
            ("email", "taylor@laravel.com"),
            ("password", "new-password"),
            ("password_confirmation", "new-password"),
        ])
        .await
        .assert_redirect_to_route(auth::show_login, ());

    Ok(())
}
```
