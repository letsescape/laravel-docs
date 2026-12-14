<!-- # Email Verification -->
# Email Verification

<!--
- [Introduction](#introduction)
- [Setting up verification](#setting-up-verification)
- [Sending verification links](#sending-verification-links)
- [Verifying the email](#verifying-the-email)
- [Requiring a verified email](#requiring-a-verified-email)
- [Changing a user's email](#changing-the-email)
- [Customizing the verification email](#customizing-the-verification-email)
- [Testing](#testing)

<a name="introduction"></a>
-->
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

<!-- Before you send invoices or password reset links to the address a user signed up with, you'll want to know that they can read mail sent there. Laravel emails the user a signed link, checks the link when they open it, and keeps users who haven't verified their email out of the routes you choose. Your application provides the page that asks users to check their inbox. -->
ユーザーが登録したアドレスに請求書やパスワードリセット用のリンクを送る前に、そのアドレスに届いたメールをユーザーが読めることを確認しておきたいでしょう。Laravelは署名付きリンクをユーザーにメールで送信し、ユーザーがリンクを開くとそのリンクを検証し、メールアドレスを確認していないユーザーが指定したルートにアクセスできないようにします。受信トレイを確認するようユーザーに案内するページは、アプリケーション側で用意します。

<!-- Before you start, set up [authentication](authentication.md), so users can log in. -->
始める前に、ユーザーがログインできるように[authentication](authentication.md)を設定してください。

<a name="setting-up-verification"></a>
<!-- ## Setting up verification -->
## Setting up verification

<!-- To turn on verification, derive `MustVerifyEmail` for your `User`. The derive reads the user's address from the `email` field, and whether they've verified it from the `email_verified_at` field. The skeleton's `User` and its migration already have both: -->
メールアドレスの確認を有効にするには、`User`に`MustVerifyEmail`をderiveします。このderiveは、`email`フィールドからユーザーのアドレスを読み取り、`email_verified_at`フィールドから確認済みかどうかを読み取ります。スケルトンの`User`とそのマイグレーションには、すでに両方が含まれています。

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

<!-- Verification links go out by [mail](mail.md), to `mail::to(&user)`. If your `User` doesn't convert into a mail address yet, add the conversion in `src/models/user.rs`, as [Recipients](mail.md#recipients) describes: -->
確認リンクは[mail](mail.md)によって`mail::to(&user)`宛てに送信されます。`User`がまだメールアドレスに変換できない場合は、[Recipients](mail.md#recipients)の説明に従って、`src/models/user.rs`に変換処理を追加してください。

```rust
use laravel::mail::Address;

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}
```

<!-- Verification needs three routes for logged-in users: a notice page that asks the user to check their inbox, a form that sends a new link, and the route the link opens. Throttle the last two, so nobody can use the form to flood a user's inbox or try links over and over. Give each throttle its own [bucket](rate-limiting.md#throttling-routes), so a user who asks for a few new links can still open one: -->
メールアドレスの確認には、ログイン済みユーザー向けのルートが3つ必要です。受信トレイを確認するようユーザーに案内するページ、新しいリンクを送信するフォーム、そしてリンクを開いたときにアクセスするルートです。フォームを使ってユーザーの受信トレイに大量のメールを送りつけたり、リンクを繰り返し試したりできないように、後ろの2つにはスロットリングを適用してください。新しいリンクを何度かリクエストしたユーザーでもリンクを開けるように、各スロットリングにそれぞれ専用の[bucket](rate-limiting.md#throttling-routes)を指定してください。

```rust
use laravel::auth::Authenticate;
use laravel::http::middleware::Throttle;
use laravel::rate_limit::Limit;

route.middleware(Authenticate).group(|route| {
    route.get("/verify-email", verification::notice);

    route
        .post("/verify-email", verification::resend)
        .middleware(Throttle::new(Limit::per_minute(6)).bucket("verification-resend"));

    route
        .get("/verify-email/{id}/{hash}", verification::verify)
        .middleware(Throttle::new(Limit::per_minute(6)).bucket("verification-verify"));
});
```

<!-- Each link carries the user's ID and a hash of their address in the `{id}` and `{hash}` parameters, so the link route needs both. Laravel finds the notice page and the link route through the handlers you [mark](authentication.md#marking-pages) with `#[laravel::auth::page(verification_notice)]` and `#[laravel::auth::page(verify_email)]`, as the handlers below do. If a marked handler has no route, or the link route lacks a parameter, the application refuses to serve requests, with an error that names the attribute. -->
各リンクには、`{id}`パラメーターと`{hash}`パラメーターにユーザーのIDとアドレスのハッシュが含まれているため、リンクのルートには両方が必要です。Laravelは、以下のハンドラーと同様に、`#[laravel::auth::page(verification_notice)]`と`#[laravel::auth::page(verify_email)]`で[mark](authentication.md#marking-pages)したハンドラーを通じて、案内ページとリンクのルートを見つけます。マークされたハンドラーにルートがない場合や、リンクのルートにパラメーターが不足している場合、アプリケーションはリクエストの処理を拒否し、その属性の名前を示すエラーを出します。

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
use laravel::validation::Valid;

#[laravel::form]
#[validate(anyone)]
pub struct SignUp {
    #[validate(required, max_length = 255)]
    name: String,
    #[validate(required, email)]
    email: String,
    #[validate(required, min_length = 8, confirmed)]
    password: Password,
}

pub async fn sign_up(auth: Auth<User>, verification: EmailVerification<User>, Valid(form): Valid<SignUp>) -> laravel::Result<Redirect> {
    let user = create!(User { name: &form.name, email: &form.email, password: &form.password }).await?;

    auth.login(&user).await?;

    verification.send_link(&user).await?;

    Ok(Redirect::route(dashboard::show, ()))
}
```

<!-- `send_link` [queues](mail.md#queueing-mail) a `VerificationEmail` to the user, with a link that works for 60 minutes. It sends nothing to a user who has already verified their email. -->
`send_link` は、有効期間が 60 分のリンクを含む `VerificationEmail` をユーザー宛てに [queues](mail.md#queueing-mail) します。すでにメールアドレスを確認済みのユーザーには何も送信しません。

<!-- Emails get lost and links expire, so the notice page has a form that asks for a new link, which posts to the `resend` handler. Both handlers send a user who has already verified their email, such as in another tab, on to the page they wanted: -->
メールが届かなかったり、リンクの有効期限が切れたりするため、通知ページには新しいリンクをリクエストするフォームがあり、`resend` ハンドラーに POST します。どちらのハンドラーも、別のタブなどですでにメールアドレスを確認済みのユーザーを、そのユーザーがアクセスしようとしていたページに転送します。

```rust
use laravel::auth::{Authenticated, EmailVerification, MustVerifyEmail};
use laravel::inertia::{self, props};
use laravel::prelude::*;

#[laravel::auth::page(verification_notice)]
pub async fn notice(user: Authenticated<User>) -> laravel::Result<Response> {
    if user.has_verified_email() {
        return Ok(Redirect::intended(dashboard::show, ()).into_response());
    }

    Ok(inertia::render("auth/VerifyEmail", props! { "email" => &user.email })?.into_response())
}

pub async fn resend(user: Authenticated<User>, verification: EmailVerification<User>) -> laravel::Result<Redirect> {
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
`verify` は、リンクが変更されておらず、有効期限も切れていないこと、そしてログイン中のユーザーの現在のアドレスに送信されたものであることを確認します。その後、ユーザーの `email_verified_at` を現在の日時に設定し、そのユーザーを返します。ユーザーが同じリンクを 2 回開いても、同じ結果が得られます。

<!-- `verify` fails in these cases: -->
`verify` は次の場合に失敗します。

<!--
- A guest gets a redirect to the login page. Once they log in, `Redirect::intended` brings them back to the link.
- An expired or changed link gets a `403` with an [`InvalidSignature`](urls.md#responding-to-invalid-signed-routes) error.
- A link for another user, or for an address the user no longer has, gets a `403` with an `InvalidVerificationLink` error.
-->
- ゲストはログインページにリダイレクトされます。ログインすると、`Redirect::intended` によってそのリンクに戻ります。
- 有効期限が切れたリンクや変更されたリンクには、[`InvalidSignature`](urls.md#responding-to-invalid-signed-routes) エラーとともに `403` が返されます。
- 別のユーザー宛てのリンクや、そのユーザーがもう使っていないアドレス宛てのリンクには、`InvalidVerificationLink` エラーとともに `403` が返されます。

<!-- You may [render](errors.md#rendering-errors) either error as a page that offers a new link. -->
どちらのエラーも、新しいリンクを提供するページとして [render](errors.md#rendering-errors) できます。

<a name="requiring-a-verified-email"></a>
<!-- ## Requiring a verified email -->
## Requiring a verified email

<!-- Some pages, such as billing, should wait until the user has verified their email. The `EnsureEmailIsVerified` middleware lets only those users through. Put it after `Authenticate`: -->
請求ページなど、一部のページはユーザーがメールアドレスの確認を済ませてからアクセスできるようにする必要があります。`EnsureEmailIsVerified` ミドルウェアは、確認済みのユーザーだけを通過させます。`Authenticate` の後に配置してください:

```rust
use laravel::auth::{Authenticate, EnsureEmailIsVerified};

route.middleware(Authenticate).middleware(EnsureEmailIsVerified).group(|route| {
    route.get("/billing", billing::show);
});
```

<!-- The middleware sends a user who hasn't verified their email to your notice page. Once they open the link, `Redirect::intended` in your `verify` handler sends them back to the page they asked for. A request that expects JSON gets a `403` instead. -->
このミドルウェアは、メールアドレスを確認していないユーザーを通知ページに送ります。ユーザーがリンクを開くと、`verify` ハンドラー内の `Redirect::intended` が、アクセスしようとしていたページにユーザーを戻します。JSON を期待するリクエストには、代わりに `403` が返されます。

<!-- If `User` doesn't derive `MustVerifyEmail`, the middleware lets every logged-in user through. To check a user in your own code, call `user.has_verified_email()`. -->
`User` が `MustVerifyEmail` を derive していない場合、このミドルウェアはログイン済みのすべてのユーザーを通過させます。独自のコードでユーザーの確認状態を調べるには、`user.has_verified_email()` を呼び出してください。

<a name="changing-the-email"></a>
<!-- ## Changing a user's email -->
## Changing a user's email

<!-- A new address needs verifying too. When a user changes their email, clear `email_verified_at` in the same update, then send a link to the new address: -->
新しいアドレスも確認が必要です。ユーザーがメールアドレスを変更したら、同じ更新処理で `email_verified_at` をクリアし、新しいアドレスにリンクを送信してください:

```rust
use laravel::auth::{Authenticated, EmailVerification};
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(authenticated)]
pub struct UpdateEmail {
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

<!-- Links sent to the old address stop working, because each link works only while the user still has the address it was sent to. -->
古いアドレスに送信されたリンクは使えなくなります。各リンクは、ユーザーのアドレスが送信先のアドレスのままである間だけ有効だからです。

<a name="customizing-the-verification-email"></a>
<!-- ## Customizing the verification email -->
## Customizing the verification email

<!-- The verification email is `laravel::auth::VerificationEmail`, with the subject "Verify your email address". It uses the [mail components](mail.md#mail-components). To change its wording or layout, copy the framework's `resources/views/auth/verify-email.html` to `resources/views/vendor/laravel/auth/verify-email.html` in your application, and edit your copy. The view receives `url`, the link, and `minutes`, how long the link works. -->
確認メールは `laravel::auth::VerificationEmail` で、件名は「Verify your email address」です。[mail components](mail.md#mail-components) を使用しています。文言やレイアウトを変更するには、フレームワークの `resources/views/auth/verify-email.html` をアプリケーション内の `resources/views/vendor/laravel/auth/verify-email.html` にコピーし、そのコピーを編集してください。ビューは、リンクを表す `url` と、リンクの有効期間を表す `minutes` を受け取ります。

<!-- To send a [mailable](mail.md#writing-mailables) of your own, build the link with `url`, and queue your mailable wherever you would call `send_link`. This `VerifyYourEmail` mailable greets the user by name, and renders `resources/views/mail/verify-your-email.html`: -->
独自の [mailable](mail.md#writing-mailables) を送信するには、`url` でリンクを作成し、`send_link` を呼び出す箇所で独自の mailable をキューに追加してください。この `VerifyYourEmail` mailable は、ユーザーの名前を使って挨拶し、`resources/views/mail/verify-your-email.html` をレンダリングします:

```rust
use laravel::auth::{Authenticated, EmailVerification, MustVerifyEmail};
use laravel::mail::{self, Mailable};
use laravel::prelude::*;

#[derive(Mailable)]
#[mail(subject = "Verify your email address")]
pub struct VerifyYourEmail {
    pub name: String,
    pub url: String,
}

pub async fn resend(user: Authenticated<User>, verification: EmailVerification<User>) -> laravel::Result<Redirect> {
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

<!-- To test email verification, [fake mail](mail.md#testing), take the link from the queued `VerificationEmail`, and open it as the user: -->
メール認証をテストするには、[fake mail](mail.md#testing)、キューに登録された`VerificationEmail`からリンクを取得し、そのユーザーとして開きます：

```rust
use laravel::auth::VerificationEmail;
use laravel::mail;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_verify_their_email(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    app.post("/verify-email").acting_as(&user).await.assert_redirect();

    let emails = mail.queued::<VerificationEmail>();
    let text = emails[0].text().unwrap();
    let link = text.split_whitespace().find(|word| word.starts_with("http://localhost/verify-email/")).unwrap();

    app.get(link).acting_as(&user).await.assert_redirect_to_route(dashboard::show, ());

    Ok(())
}
```

<!-- To test a page for verified users, create the user with `email_verified_at` already set: -->
認証済みユーザー向けのページをテストするには、`email_verified_at`がすでに設定されたユーザーを作成します：

```rust
let user = create!(User {
    name: "Taylor",
    email: "taylor@laravel.com",
    password: "password",
    email_verified_at: Some(laravel::now().timestamp()),
})
.await?;
```
