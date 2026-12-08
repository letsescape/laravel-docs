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
사용자가 가입할 때 입력한 주소로 청구서나 비밀번호 재설정 링크를 보내기 전에, 사용자가 해당 주소로 전송된 메일을 읽을 수 있는지 확인하는 것이 좋습니다. Laravel은 사용자에게 서명된 링크를 이메일로 보내고, 사용자가 링크를 열면 이를 확인하며, 이메일을 인증하지 않은 사용자가 지정한 라우트에 접근하지 못하도록 합니다. 사용자에게 받은편지함을 확인하도록 안내하는 페이지는 애플리케이션에서 제공합니다.

<!-- Before you start, set up [authentication](authentication.md), so users can log in. -->
시작하기 전에 사용자가 로그인할 수 있도록 [authentication](authentication.md)을 설정하세요.

<a name="setting-up-verification"></a>
<!-- ## Setting up verification -->
## Setting up verification

<!-- To turn on verification, derive `MustVerifyEmail` for your `User`. The derive reads the user's address from the `email` field, and whether they've verified it from the `email_verified_at` field. The skeleton's `User` and its migration already have both: -->
인증을 활성화하려면 `User`에 `MustVerifyEmail`을 derive하세요. 이 derive는 `email` 필드에서 사용자의 주소를 읽고, `email_verified_at` 필드에서 인증 여부를 읽습니다. 스켈레톤의 `User`과 해당 마이그레이션에는 이미 두 필드가 모두 있습니다:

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
인증 링크는 [mail](mail.md)을 통해 `mail::to(&user)`으로 전송됩니다. `User`가 아직 메일 주소로 변환되지 않는다면, [Recipients](mail.md#recipients)의 설명에 따라 `src/models/user.rs`에 변환을 추가하세요:

```rust
use laravel::mail::Address;

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}
```

<!-- Verification needs three routes for logged-in users: a notice page that asks the user to check their inbox, a form that sends a new link, and the route the link opens. Throttle the last two, so nobody can use the form to flood a user's inbox or try links over and over. Give each throttle its own [bucket](rate-limiting.md#throttling-routes), so a user who asks for a few new links can still open one: -->
인증에는 로그인한 사용자를 위한 라우트 세 개가 필요합니다. 사용자에게 받은편지함을 확인하도록 안내하는 알림 페이지, 새 링크를 보내는 폼, 그리고 링크를 열면 연결되는 라우트입니다. 누구도 폼을 이용해 사용자의 받은편지함에 메일을 대량으로 보내거나 링크를 반복해서 시도할 수 없도록 마지막 두 라우트에 요청 빈도 제한을 적용하세요. 새 링크를 몇 번 요청한 사용자도 링크를 열 수 있도록 각 요청 빈도 제한에 별도의 [bucket](rate-limiting.md#throttling-routes)을 지정하세요:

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
각 링크는 `{id}` 및 `{hash}` 매개변수에 사용자의 ID와 주소의 해시를 담으므로, 링크 라우트에는 두 매개변수가 모두 필요합니다. Laravel은 아래 핸들러처럼 `#[laravel::auth::page(verification_notice)]` 및 `#[laravel::auth::page(verify_email)]`을 사용해 [mark](authentication.md#marking-pages)한 핸들러를 통해 알림 페이지와 링크 라우트를 찾습니다. 표시된 핸들러에 라우트가 없거나 링크 라우트에 매개변수가 누락되면, 애플리케이션은 해당 속성의 이름이 포함된 오류를 내고 요청 처리를 거부합니다.

<a name="sending-verification-links"></a>
<!-- ## Sending verification links -->
## Sending verification links

<!-- Send the first link as soon as a user signs up. Take `EmailVerification<User>` as a handler argument, and pass the new user to `send_link`. This sign-up handler creates the user, logs them in, and sends the link: -->
사용자가 가입하는 즉시 첫 번째 링크를 보내세요. `EmailVerification<User>`을 핸들러 인수로 받고, 새 사용자를 `send_link`에 전달하세요. 이 가입 핸들러는 사용자를 생성하고, 로그인시킨 다음, 링크를 보냅니다:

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
`send_link`는 60분 동안 유효한 링크가 포함된 `VerificationEmail`를 사용자에게 [queues](mail.md#queueing-mail)합니다. 이미 이메일을 인증한 사용자에게는 아무것도 보내지 않습니다.

<!-- Emails get lost and links expire, so the notice page has a form that asks for a new link, which posts to the `resend` handler. Both handlers send a user who has already verified their email, such as in another tab, on to the page they wanted: -->
이메일이 유실되거나 링크가 만료될 수 있으므로, 안내 페이지에는 새 링크를 요청하는 폼이 있으며 이 폼은 `resend` 핸들러로 POST 요청을 보냅니다. 두 핸들러 모두 다른 탭에서 인증한 경우처럼 이미 이메일을 인증한 사용자를 원래 가려던 페이지로 보냅니다:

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
안내 핸들러는 `Response`를 반환하므로, 한 분기에서는 리디렉션하고 다른 분기에서는 페이지를 렌더링할 수 있습니다.

<a name="verifying-the-email"></a>
<!-- ## Verifying the email -->
## Verifying the email

<!-- When the user opens the link, it runs the handler marked `#[laravel::auth::page(verify_email)]`. Call `verify` there: -->
사용자가 링크를 열면 `#[laravel::auth::page(verify_email)]`로 표시된 핸들러가 실행됩니다. 그 안에서 `verify`를 호출하세요:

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
`verify`는 링크가 변경되거나 만료되지 않았는지, 그리고 로그인한 사용자의 현재 주소로 전송되었는지 확인합니다. 그런 다음 사용자의 `email_verified_at`를 현재 시각으로 설정하고 사용자를 반환합니다. 사용자가 같은 링크를 두 번 열어도 같은 결과를 얻습니다.

<!-- `verify` fails in these cases: -->
`verify`는 다음과 같은 경우에 실패합니다:

<!--
- A guest gets a redirect to the login page. Once they log in, `Redirect::intended` brings them back to the link.
- An expired or changed link gets a `403` with an [`InvalidSignature`](urls.md#responding-to-invalid-signed-routes) error.
- A link for another user, or for an address the user no longer has, gets a `403` with an `InvalidVerificationLink` error.
-->
- 게스트는 로그인 페이지로 리디렉션됩니다. 로그인하면 `Redirect::intended`가 해당 링크로 다시 이동시킵니다.
- 만료되거나 변경된 링크에는 [`InvalidSignature`](urls.md#responding-to-invalid-signed-routes) 오류와 함께 `403`이 반환됩니다.
- 다른 사용자의 링크이거나 사용자가 더 이상 사용하지 않는 주소의 링크에는 `InvalidVerificationLink` 오류와 함께 `403`이 반환됩니다.

<!-- You may [render](errors.md#rendering-errors) either error as a page that offers a new link. -->
두 오류 모두 새 링크를 제공하는 페이지로 [render](errors.md#rendering-errors)할 수 있습니다.

<a name="requiring-a-verified-email"></a>
<!-- ## Requiring a verified email -->
## Requiring a verified email

<!-- Some pages, such as billing, should wait until the user has verified their email. The `EnsureEmailIsVerified` middleware lets only those users through. Put it after `Authenticate`: -->
결제 페이지 같은 일부 페이지는 사용자가 이메일을 인증할 때까지 접근을 제한해야 합니다. `EnsureEmailIsVerified` 미들웨어는 이메일을 인증한 사용자만 통과시킵니다. `Authenticate` 뒤에 배치하세요:

```rust
use laravel::auth::{Authenticate, EnsureEmailIsVerified};

route.middleware(Authenticate).middleware(EnsureEmailIsVerified).group(|route| {
    route.get("/billing", billing::show);
});
```

<!-- The middleware sends a user who hasn't verified their email to your notice page. Once they open the link, `Redirect::intended` in your `verify` handler sends them back to the page they asked for. A request that expects JSON gets a `403` instead. -->
미들웨어는 이메일을 인증하지 않은 사용자를 안내 페이지로 보냅니다. 사용자가 링크를 열면 `verify` 핸들러의 `Redirect::intended`가 원래 요청한 페이지로 돌려보냅니다. JSON을 기대하는 요청에는 대신 `403`를 반환합니다.

<!-- If `User` doesn't derive `MustVerifyEmail`, the middleware lets every logged-in user through. To check a user in your own code, call `user.has_verified_email()`. -->
`User`가 `MustVerifyEmail`를 derive하지 않으면 미들웨어는 로그인한 모든 사용자를 통과시킵니다. 직접 작성한 코드에서 사용자를 확인하려면 `user.has_verified_email()`를 호출하세요.

<a name="changing-the-email"></a>
<!-- ## Changing a user's email -->
## Changing a user's email

<!-- A new address needs verifying too. When a user changes their email, clear `email_verified_at` in the same update, then send a link to the new address: -->
새 주소도 인증이 필요합니다. 사용자가 이메일을 변경하면 같은 업데이트에서 `email_verified_at`를 초기화한 다음 새 주소로 링크를 보내세요:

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
각 링크는 사용자가 해당 링크를 받은 주소를 계속 사용하는 동안에만 유효하므로, 이전 주소로 보낸 링크는 더 이상 작동하지 않습니다.

<a name="customizing-the-verification-email"></a>
<!-- ## Customizing the verification email -->
## Customizing the verification email

<!-- The verification email is `laravel::auth::VerificationEmail`, with the subject "Verify your email address". It uses the [mail components](mail.md#mail-components). To change its wording or layout, copy the framework's `resources/views/auth/verify-email.html` to `resources/views/vendor/laravel/auth/verify-email.html` in your application, and edit your copy. The view receives `url`, the link, and `minutes`, how long the link works. -->
인증 이메일은 `laravel::auth::VerificationEmail`이며, 제목은 "이메일 주소를 인증하세요"입니다. 이 이메일은 [mail components](mail.md#mail-components)를 사용합니다. 문구나 레이아웃을 변경하려면 프레임워크의 `resources/views/auth/verify-email.html`를 애플리케이션의 `resources/views/vendor/laravel/auth/verify-email.html`로 복사한 다음 복사본을 수정하세요. 뷰는 링크인 `url`와 링크의 유효 기간인 `minutes`를 전달받습니다.

<!-- To send a [mailable](mail.md#writing-mailables) of your own, build the link with `url`, and queue your mailable wherever you would call `send_link`. This `VerifyYourEmail` mailable greets the user by name, and renders `resources/views/mail/verify-your-email.html`: -->
직접 만든 [mailable](mail.md#writing-mailables)을 보내려면 `url`로 링크를 생성하고, `send_link`를 호출할 곳에서 직접 만든 mailable을 큐에 넣으세요. 이 `VerifyYourEmail` mailable은 사용자의 이름으로 인사하고 `resources/views/mail/verify-your-email.html`를 렌더링합니다:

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
`send_link`와 달리 직접 만든 이메일은 이미 이메일을 인증한 사용자에게도 전송되므로, 이 핸들러처럼 먼저 확인하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test email verification, [fake mail](mail.md#testing), take the link from the queued `VerificationEmail`, and open it as the user: -->
이메일 인증을 테스트하려면 [fake mail](mail.md#testing), 대기열에 있는 `VerificationEmail`에서 링크를 가져와 해당 사용자로 여세요:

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
인증된 사용자를 위한 페이지를 테스트하려면 `email_verified_at`가 이미 설정된 사용자를 생성하세요:

```rust
let user = create!(User {
    name: "Taylor",
    email: "taylor@laravel.com",
    password: "password",
    email_verified_at: Some(laravel::now().timestamp()),
})
.await?;
```
