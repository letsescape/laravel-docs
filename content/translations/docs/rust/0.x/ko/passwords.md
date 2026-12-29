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
Laravel은 `Passwords<User>` 추출기를 통해 비밀번호 재설정 토큰 생성과 검증, 재설정 이메일 전송, 사용자 비밀번호 변경을 처리하며 라우트와 폼은 애플리케이션에서 관리합니다.

<!-- Before getting started, configure [authentication](authentication.md) so users can sign in. -->
시작하기 전에 사용자가 로그인할 수 있도록 [authentication](authentication.md)을 설정하세요.

<a name="preparing-your-application"></a>
<!-- ## Preparing your application -->
## Preparing your application

<!-- Laravel sends password reset emails using the [mail](mail.md) system by passing your user to `mail::to(&user)`. To make `User` usable as a recipient, implement `From<&User> for Address` in `src/models/user.rs` (see [Recipients](mail.md#recipients)): -->
Laravel은 사용자를 `mail::to(&user)`에 전달하여 [mail](mail.md) 시스템으로 비밀번호 재설정 이메일을 보냅니다. `User`를 수신자로 사용할 수 있도록 `src/models/user.rs`에 `From<&User> for Address`를 구현합니다([Recipients](mail.md#recipients) 참고).

```rust
use laravel::mail::Address;

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}
```

<!-- Reset emails are [queued](mail.md#queueing-mail) so the response doesn't wait for your mail provider, which means a [queue worker](queues.md#running-the-worker) must be running to deliver them. -->
응답이 메일 프로바이더를 기다리지 않도록 재설정 이메일은 [queued](mail.md#queueing-mail) 상태로 처리됩니다. 따라서 이메일을 전달하려면 [queue worker](queues.md#running-the-worker)가 실행 중이어야 합니다.

<!-- Laravel keeps reset tokens in your default [cache](cache.md) store. When you run more than one server, use a store that every server shares, such as `database` or `redis`, not `memory`. -->
Laravel은 기본 [cache](cache.md) 저장소에 재설정 토큰을 보관합니다. 서버를 두 대 이상 실행할 때는 `memory`가 아닌 `database` 또는 `redis`처럼 모든 서버가 공유하는 저장소를 사용하세요.

<!-- Reset links start with the request's host. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, so a forged `Host` header can't point a link at another site. If you serve other domains too, add them to your [trusted hosts](middleware.md#trusting-hosts). -->
재설정 링크는 요청의 호스트로 시작합니다. 프로덕션 환경에서 Laravel은 `APP_URL`의 호스트와 그 하위 도메인에 대한 요청에만 응답하므로 위조된 `Host` 헤더로 다른 사이트를 가리키는 링크를 만들 수 없습니다. 다른 도메인도 제공한다면 [trusted hosts](middleware.md#trusting-hosts)에 추가하세요.

<a name="routing"></a>
<!-- ## Routing -->
## Routing

<!-- A reset needs four routes: two to show the forgot password form and send the link, and two to show the reset form and save the new password. Add them to your `web` routes, behind `RedirectIfAuthenticated`, which sends a user who is already logged in to their home page instead: -->
재설정에는 라우트 4개가 필요합니다. 비밀번호 찾기 폼 표시와 링크 전송에 2개, 재설정 폼 표시와 새 비밀번호 저장에 2개를 사용합니다. 이미 로그인한 사용자를 홈 페이지로 보내는 `RedirectIfAuthenticated` 뒤에 이 라우트를 `web` 라우트로 추가합니다.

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
비밀번호 찾기 페이지에는 `email` 필드가 있는 양식이 표시되어야 합니다. 사용자가 양식을 제출하면 이메일의 유효성을 검증하고 `send_reset_link`에 전달합니다. 그러면 사용자에게 비밀번호 재설정 페이지로 연결되는 링크가 이메일로 전송됩니다:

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
이메일과 일치하는 사용자가 없으면 `send_reset_link`는 아무것도 전송하지 않고 동일한 결과를 반환하므로, 응답에서 계정의 존재 여부가 드러나지 않습니다. 두 경우 모두 상태 메시지를 동일하게 유지합니다. 사용자가 60초 이내에 다른 링크를 요청하면 `send_reset_link`는 전송을 건너뜁니다. 그렇지 않으면 새 링크가 이전 링크를 대체합니다.

<a name="resetting-the-password"></a>
<!-- ## Resetting the password -->
## Resetting the password

<!-- The link in the email opens the handler you [marked](authentication.md#marking-pages) with `#[laravel::auth::page(reset_password)]`. The reset token arrives in the `{token}` route parameter and the email address arrives in the query string, as in `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`. -->
이메일의 링크는 `#[laravel::auth::page(reset_password)]`로 [marked](authentication.md#marking-pages) 처리한 핸들러를 엽니다. 재설정 토큰은 `{token}` 라우트 파라미터로, 이메일 주소는 쿼리 문자열로 전달됩니다. 예를 들면 `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`입니다.

<!-- Your reset page should show a form with the email, a new password and its confirmation, and the token in a hidden field. When the user submits it, pass the form's values to `reset`: -->
비밀번호 재설정 페이지에는 이메일, 새 비밀번호와 비밀번호 확인을 입력하는 양식이 표시되어야 하며, 토큰은 숨겨진 필드에 포함되어야 합니다. 사용자가 양식을 제출하면 양식의 값을 `reset`에 전달합니다:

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
비밀번호 관리자가 해당 계정의 새 비밀번호를 저장할 수 있도록 이메일 필드를 읽기 전용으로 만들고 `autocomplete="username"`을 지정하세요.

<!-- `reset` verifies the reset token, stores the new password, and returns the user. Each reset token is single-use and valid for 60 minutes. If a reset token is invalid or expired, `reset` returns a validation error on the `email` field with the message `"This password reset token is invalid."`, so display errors for that field. Like [changing a password](authentication.md#changing-a-password), a reset logs the user out on every device. -->
`reset`은 재설정 토큰을 검증하고 새 비밀번호를 저장한 뒤 사용자를 반환합니다. 각 토큰은 한 번만 사용할 수 있으며 60분간 유효합니다. 토큰이 유효하지 않거나 만료되면 `reset`은 `email` 필드에 `"This password reset token is invalid."` 메시지를 담은 유효성 검증 오류를 반환하므로 해당 필드의 오류를 표시하세요. [changing a password](authentication.md#changing-a-password)와 마찬가지로 재설정하면 모든 기기에서 사용자가 로그아웃됩니다.

<a name="logging-in-after-a-reset"></a>
<!-- ### Logging the user in after a reset -->
### Logging the user in after a reset

<!-- `reset` doesn't log the user in. To log them in instead of sending them to the login page, pass the user that `reset` returns to `login`. Call `with_two_factor()` so users who have enabled [two-factor authentication](two-factor-authentication.md) still need to enter a code: -->
`reset`은 사용자를 로그인시키지 않습니다. 사용자를 로그인 페이지로 보내는 대신 로그인시키려면 `reset`이 반환하는 사용자를 `login`에 전달합니다. `with_two_factor()`를 호출하여 [two-factor authentication](two-factor-authentication.md)을 활성화한 사용자가 여전히 코드를 입력하도록 합니다:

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
사용자가 만료되었거나 이미 사용된 링크를 열 수 있습니다. 새 비밀번호를 입력하기 전에 이를 알리려면 비밀번호 재설정 페이지에서 `validate`를 호출합니다. 이 메서드는 재설정 토큰을 소비하지 않고 일치하는 사용자를 반환합니다. 링크가 유효하지 않은 경우 `InvalidResetToken`을 확인할 수 있습니다:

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
기본적으로 Laravel은 내장 `laravel::auth::ResetPasswordEmail` 메일러블을 사용하여 비밀번호 재설정 링크를 보냅니다. 제목은 "Reset your password"이며 Laravel의 [mail components](mail.md#mail-components)로 렌더링합니다.

<!-- To customize the email's wording or layout without writing a custom mailable, copy `resources/views/auth/reset-password.html` to `resources/views/vendor/laravel/auth/reset-password.html` in your application and edit it to fit your brand. The template receives `url` for the reset link and `minutes` for the expiration window. -->
사용자 지정 메일러블 없이 이메일 문구나 레이아웃을 바꾸려면 `resources/views/auth/reset-password.html`을 애플리케이션의 `resources/views/vendor/laravel/auth/reset-password.html`로 복사한 뒤 브랜드에 맞게 수정합니다. 템플릿에는 재설정 링크를 위한 `url`과 유효 기간을 위한 `minutes`가 전달됩니다.

<!-- To send a custom [mailable](mail.md#writing-mailables), such as a `ResetYourPassword` email greeting the user by name, call `send_reset_link_with`. It generates a reset token and passes both the user and reset token to your closure so you can build the link and queue the email. Because each reset token is bound to the email address passed in, include that same email address in the link: -->
사용자 이름으로 인사하는 `ResetYourPassword` 이메일 같은 사용자 지정 [mailable](mail.md#writing-mailables)을 보내려면 `send_reset_link_with`를 호출합니다. 이 메서드는 재설정 토큰을 생성하고 사용자와 토큰을 클로저에 전달하므로 링크를 만들고 이메일을 큐에 넣을 수 있습니다. 각 토큰은 전달한 이메일 주소에 연결되므로 링크에도 같은 이메일 주소를 포함하세요.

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
재설정 토큰으로 사용자 비밀번호를 변경할 수 있으므로 암호화되지 않은 저장소에 보관하지 마세요. 토큰을 일반 [queued job](queues.md)에 넣지 말고, 큐에 넣는 메일을 암호화하는 `mail::to(..).queue(..)`로 이메일을 큐에 넣으세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a password reset, [fake mail](mail.md#testing), read the `token` from the queued `ResetPasswordEmail`, and submit the reset form with it: -->
비밀번호 재설정을 테스트하려면 [fake mail](mail.md#testing)을 사용하고 큐에 들어간 `ResetPasswordEmail`에서 `token`을 읽은 다음 해당 토큰으로 재설정 폼을 제출합니다.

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
