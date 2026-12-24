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
많은 웹 애플리케이션은 민감한 기능에 접근하거나 거래 관련 메일을 받기 전에 사용자가 이메일 주소를 확인하도록 요구합니다. Laravel은 서명된 인증 링크를 사용자 메일함으로 보내고, 링크를 열 때 검증하며, 미들웨어로 라우트를 보호할 수 있습니다. 인증 안내 페이지의 렌더링은 애플리케이션에서 담당합니다.

<!-- Before getting started, configure [authentication](authentication.md) so users can sign in. -->
시작하기 전에 사용자가 로그인할 수 있도록 [authentication](authentication.md)을 설정하세요.

<a name="setting-up-verification"></a>
<!-- ## Setting up verification -->
## Setting up verification

<!-- To enable email verification, derive `MustVerifyEmail` on your `User` model. The derive reads the user's address from `email` and verification timestamp from `email_verified_at`. New applications include both columns on `User` and in its migration: -->
이메일 인증을 활성화하려면 `User` 모델에서 `MustVerifyEmail`을 파생하세요. 이 파생 구현은 `email`에서 사용자의 주소를, `email_verified_at`에서 인증 시각을 읽습니다. 새 애플리케이션은 `User`와 해당 마이그레이션에 두 컬럼을 모두 포함합니다.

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
Laravel은 사용자를 `mail::to(&user)`에 전달하여 [mail](mail.md) 시스템으로 인증 링크를 보냅니다. `User`를 수신자로 사용하려면 `src/models/user.rs`에서 `From<&User> for Address`를 구현하세요([Recipients](mail.md#recipients) 참고).

```rust
use laravel::mail::Address;

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}
```

<!-- Email verification requires three routes behind `Authenticate`: a notice page prompting the user to check their inbox, a route to resend the verification email, and the route that handles clicking the verification link. Throttle the resend and verify routes with separate [buckets](rate-limiting.md#throttling-routes) to prevent inbox flooding and brute-force attempts while allowing users who request a new link to open it immediately: -->
이메일 인증에는 `Authenticate`로 보호되는 라우트 세 개가 필요합니다. 메일함 확인을 안내하는 페이지, 인증 이메일 재전송 라우트, 인증 링크 클릭을 처리하는 라우트입니다. 메일 폭주와 무차별 대입 시도를 방지하면서 새 링크를 요청한 사용자가 즉시 열 수 있도록 재전송과 인증 라우트에 별도의 [buckets](rate-limiting.md#throttling-routes)으로 속도 제한을 적용하세요.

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
각 인증 링크는 `{id}`와 `{hash}` 파라미터에 사용자 ID와 이메일 주소의 해시를 담으므로 인증 라우트에 둘 다 필요합니다. Laravel이 안내 페이지와 인증 라우트를 찾을 수 있도록 두 핸들러에 `#[laravel::auth::page(..)]`로 [mark](authentication.md#marking-pages) 표시를 하세요.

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
사용자가 가입하는 즉시 첫 링크를 보내세요. 핸들러 인수로 `EmailVerification<User>`를 받고 새 사용자를 `send_link`에 전달하세요. 다음 가입 핸들러는 사용자를 생성하고 로그인시킨 후 링크를 보냅니다.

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
`send_link`는 60분간 유효한 서명된 링크를 담은 `VerificationEmail`을 [queues](mail.md#queueing-mail)에 넣습니다. 사용자의 이메일이 이미 인증되었으면 아무 작업도 하지 않습니다.

<!-- Emails get lost and links expire, so the notice page has a form that asks for a new link, which posts to the `resend` handler. Both handlers send a user who has already verified their email, such as in another tab, on to the page they wanted: -->
이메일이 유실되거나 링크가 만료될 수 있으므로 안내 페이지에는 `resend` 핸들러에 POST 요청을 보내 새 링크를 요청하는 폼이 있습니다. 두 핸들러 모두 다른 탭에서 인증한 경우처럼 이미 이메일을 인증한 사용자는 원래 방문하려던 페이지로 보냅니다.

```rust
use laravel::auth::{EmailVerification, MustVerifyEmail};
use laravel::inertia::{self, props};
use laravel::prelude::*;

#[laravel::auth::page(verification_notice)]
pub async fn notice(user: Authenticated<User>) -> Response {
    if user.has_verified_email() {
        return Redirect::intended(dashboard::show, ()).into_response();
    }

    inertia::render("auth/VerifyEmail", props! { "email" => &user.email }).into_response()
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
한 분기에서는 리디렉션하고 다른 분기에서는 페이지를 렌더링할 수 있도록 안내 핸들러는 `Response`를 반환합니다.

<a name="verifying-the-email"></a>
<!-- ## Verifying the email -->
## Verifying the email

<!-- When the user opens the link, it runs the handler marked `#[laravel::auth::page(verify_email)]`. Call `verify` there: -->
사용자가 링크를 열면 `#[laravel::auth::page(verify_email)]`이 표시된 핸들러가 실행됩니다. 여기에서 `verify`를 호출하세요.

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
`verify`는 링크가 변경되거나 만료되지 않았는지, 로그인한 사용자의 현재 주소로 보낸 링크인지 확인합니다. 그런 다음 사용자의 `email_verified_at`을 현재 시각으로 설정하고 사용자를 반환합니다. 같은 링크를 두 번 연 사용자도 같은 결과를 얻습니다.

<!-- `verify` rejects invalid requests in three cases: -->
`verify`는 세 가지 경우에 잘못된 요청을 거부합니다.

<!--
- Guests are redirected to the login page; after signing in, `Redirect::intended` returns them to the verification link.
- Expired or tampered links return a `403` with [`InvalidSignature`](urls.md#responding-to-invalid-signed-routes).
- Links belonging to another user or an outdated email address return a `403` with `InvalidVerificationLink`.
-->
- 비로그인 사용자는 로그인 페이지로 리디렉션되며, 로그인 후 `Redirect::intended`가 인증 링크로 돌려보냅니다.
- 만료되거나 변조된 링크는 [`InvalidSignature`](urls.md#responding-to-invalid-signed-routes)와 함께 `403`을 반환합니다.
- 다른 사용자의 링크나 이전 이메일 주소의 링크는 `InvalidVerificationLink`와 함께 `403`을 반환합니다.

<!-- Rather than showing a `403` error page for an expired or invalid link, you can catch `InvalidSignature` and `InvalidVerificationLink` right inside the handler and redirect the user back to the verification notice page with a status message: -->
만료되거나 잘못된 링크에 `403` 오류 페이지를 표시하는 대신, 핸들러에서 `InvalidSignature`와 `InvalidVerificationLink`를 직접 처리하고 상태 메시지와 함께 인증 안내 페이지로 리디렉션할 수 있습니다.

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
사용자 정의 [error renderer](errors.md#rendering-errors)를 등록해 두 오류 중 하나를 전역으로 처리할 수도 있습니다.

<a name="requiring-a-verified-email"></a>
<!-- ## Requiring a verified email -->
## Requiring a verified email

<!-- Some pages, such as billing, should wait until the user has verified their email. The `RequireVerifiedEmail` middleware lets only those users through. Put it after `Authenticate`: -->
결제 같은 일부 페이지는 이메일 인증 후에 접근할 수 있어야 합니다. `RequireVerifiedEmail` 미들웨어는 인증된 사용자만 통과시킵니다. `Authenticate` 뒤에 배치하세요.

```rust
use laravel::auth::{Authenticate, RequireVerifiedEmail};

route.middleware(Authenticate).middleware(RequireVerifiedEmail).group(|route| {
    route.get("/billing", billing::show);
});
```

<!-- `RequireVerifiedEmail` redirects unverified users to your notice page. Once they open the link, `Redirect::intended` in your `verify` handler sends them back to the page they originally requested. Requests expecting JSON receive a `403` instead. -->
`RequireVerifiedEmail`은 미인증 사용자를 안내 페이지로 리디렉션합니다. 사용자가 링크를 열면 `verify` 핸들러의 `Redirect::intended`가 처음 요청했던 페이지로 돌려보냅니다. JSON을 기대하는 요청에는 대신 `403`을 반환합니다.

<!-- If `User` doesn't derive `MustVerifyEmail`, `RequireVerifiedEmail` allows every logged-in user through. To check verification status directly in your own code, call `user.has_verified_email()`: -->
`User`가 `MustVerifyEmail`을 파생하지 않으면 `RequireVerifiedEmail`은 로그인한 모든 사용자를 통과시킵니다. 직접 작성한 코드에서 인증 상태를 확인하려면 `user.has_verified_email()`을 호출하세요.

```rust
use laravel::auth::MustVerifyEmail;

if !user.has_verified_email() {
    // ...
}
```

<!-- When the user type is generic, such as inside a package, call `auth::has_verified_email(&user)`, which also returns `true` for a user whose type doesn't derive `MustVerifyEmail`. -->
패키지 내부처럼 사용자 타입이 제네릭인 경우 `auth::has_verified_email(&user)`를 호출합니다. 이 메서드는 타입이 `MustVerifyEmail`을 derive하지 않은 사용자에 대해서도 `true`를 반환합니다.

<a name="changing-the-email"></a>
<!-- ## Changing a user's email -->
## Changing a user's email

<!-- Whenever a user updates their email address, clear `email_verified_at` in the same update and send a new verification link to the updated address: -->
사용자가 이메일 주소를 변경할 때마다 같은 갱신 작업에서 `email_verified_at`을 비우고 새 주소로 인증 링크를 보내세요.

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
각 링크의 해시는 사용자의 현재 이메일 주소를 기준으로 하므로 이전 주소로 보낸 인증 링크는 즉시 무효가 됩니다.

<a name="customizing-the-verification-email"></a>
<!-- ## Customizing the verification email -->
## Customizing the verification email

<!-- By default, Laravel sends verification links using the built-in `laravel::auth::VerificationEmail` mailable, which uses the subject "Verify your email address" and renders with Laravel's [mail components](mail.md#mail-components). -->
기본적으로 Laravel은 내장 `laravel::auth::VerificationEmail` mailable로 인증 링크를 보냅니다. 이 mailable은 제목으로 "Verify your email address"를 사용하고 Laravel의 [mail components](mail.md#mail-components)로 렌더링합니다.

<!-- To customize the email's wording or layout without writing a custom mailable, copy `resources/views/auth/verify-email.html` to `resources/views/vendor/laravel/auth/verify-email.html` in your application and edit it to fit your brand. The template receives `url` for the signed verification link and `minutes` for the expiration window. -->
사용자 정의 mailable을 작성하지 않고 이메일 문구나 레이아웃을 바꾸려면 `resources/views/auth/verify-email.html`을 애플리케이션의 `resources/views/vendor/laravel/auth/verify-email.html`로 복사하고 브랜드에 맞게 수정하세요. 템플릿에는 서명된 인증 링크를 위한 `url`과 만료 시간(분)을 위한 `minutes`가 전달됩니다.

<!-- To send a [mailable](mail.md#writing-mailables) of your own, build the link with `url`, and queue your mailable wherever you would call `send_link`. This `VerifyYourEmail` mailable greets the user by name, and renders `resources/views/mail/verify-your-email.html`: -->
직접 만든 [mailable](mail.md#writing-mailables)을 보내려면 `url`로 링크를 만들고 `send_link`를 호출할 위치에서 mailable을 큐에 넣으세요. 다음 `VerifyYourEmail` mailable은 사용자의 이름으로 인사하고 `resources/views/mail/verify-your-email.html`을 렌더링합니다.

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
`send_link`와 달리 직접 만든 이메일은 이미 이메일을 인증한 사용자에게도 전송되므로, 이 핸들러처럼 먼저 확인하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test email verification, [fake mail](mail.md#testing), read the signed `url` from the queued `VerificationEmail`, and visit it as the user: -->
이메일 인증을 테스트하려면 [fake mail](mail.md#testing)을 사용하고, 큐에 들어간 `VerificationEmail`에서 서명된 `url`을 읽은 뒤 해당 사용자로 접속하세요.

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
기본 `User` [factory](factories.md)는 인증된 사용자를 생성하므로, 인증된 사용자에는 `User::factory().create().await?`를 사용하고 미인증 계정을 테스트할 때는 `.unverified()`를 사용하세요.
