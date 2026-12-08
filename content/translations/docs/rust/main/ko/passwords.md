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
대부분의 웹 애플리케이션에서는 사용자가 잊어버린 비밀번호를 재설정할 수 있습니다. 사용자는 재설정 링크를 요청하고, 이메일을 열어 새 비밀번호를 선택합니다. Laravel이 재설정 토큰을 생성하고 검증하며, 이메일을 보내고 새 비밀번호를 저장하므로 애플리케이션에서는 라우트와 폼만 제공하면 됩니다. 나머지는 핸들러가 인자로 받는 `Passwords<User>`을 사용하여 처리합니다.

<!-- Before you start, set up [authentication](authentication.md), so users can log in. -->
시작하기 전에 사용자가 로그인할 수 있도록 [authentication](authentication.md)을 설정하세요.

<a name="preparing-your-application"></a>
<!-- ## Preparing your application -->
## Preparing your application

<!-- The reset email goes to `mail::to(&user)`, so your `User` model needs `From<&User> for Address`, as [Recipients](mail.md#recipients) shows. The email is [queued](mail.md#queueing-mail), so the response doesn't wait for your mail provider, and a [queue worker](queues.md#running-the-worker) must run to send it. -->
재설정 이메일은 `mail::to(&user)`으로 전송되므로, [Recipients](mail.md#recipients)에 나와 있듯이 `User` 모델에는 `From<&User> for Address`가 필요합니다. 이메일은 [queued](mail.md#queueing-mail) 처리되므로 응답이 메일 제공업체를 기다리지 않으며, 이메일을 보내려면 [queue worker](queues.md#running-the-worker)가 실행 중이어야 합니다.

<!-- Laravel keeps reset tokens in your default [cache](cache.md) store. When you run more than one server, use a store that every server shares, such as `database` or `redis`, not `memory`. -->
Laravel은 기본 [cache](cache.md) 저장소에 재설정 토큰을 보관합니다. 서버를 두 대 이상 실행할 때는 `memory`가 아닌 `database` 또는 `redis`처럼 모든 서버가 공유하는 저장소를 사용하세요.

<!-- Reset links start with the request's host. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, so a forged `Host` header can't point a link at another site. If you serve other domains too, add them to your [trusted hosts](middleware.md#trusting-hosts). -->
재설정 링크는 요청의 호스트로 시작합니다. 프로덕션 환경에서 Laravel은 `APP_URL`에 지정된 호스트와 그 하위 도메인에 대한 요청에만 응답하므로, 위조된 `Host` 헤더가 링크를 다른 사이트로 향하게 할 수 없습니다. 다른 도메인에서도 서비스를 제공한다면 해당 도메인을 [trusted hosts](middleware.md#trusting-hosts)에 추가하세요.

<a name="routing"></a>
<!-- ## Routing -->
## Routing

<!-- A reset needs four routes: two to show the forgot password form and send the link, and two to show the reset form and save the new password. Add them to your `web` routes, behind `RedirectIfAuthenticated`, which sends a user who is already logged in to their home page instead: -->
재설정에는 네 개의 라우트가 필요합니다. 두 개는 비밀번호 찾기 폼을 표시하고 링크를 보내는 데 사용하며, 나머지 두 개는 재설정 폼을 표시하고 새 비밀번호를 저장하는 데 사용합니다. 다음과 같이 `web` 라우트에 추가하고, 이미 로그인한 사용자는 대신 홈 페이지로 보내는 `RedirectIfAuthenticated`을 거치도록 하세요:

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
`POST /forgot-password` 라우트의 요청 빈도도 제한하세요. Laravel은 동일한 사용자의 반복 요청을 무시하지만, 제한이 없으면 한 클라이언트가 수천 개의 주소로 재설정 이메일을 보낼 수 있습니다. [Rate limiting](rate-limiting.md#throttling-routes)에서 `Throttle`을 적용하는 방법을 설명합니다.

<!-- The rest of this page writes those four handlers, in a `passwords` module of your own. -->
이 페이지의 나머지 부분에서는 직접 만든 `passwords` 모듈에 이 네 가지 핸들러를 작성합니다.

<a name="sending-reset-links"></a>
<!-- ## Sending reset links -->
## Sending reset links

<!-- The forgot password page shows a form with an `email` field. When the user submits it, validate the email and pass it to `send_reset_link`, which emails the user a link to your reset page: -->
비밀번호 찾기 페이지에는 `email` 필드가 있는 폼이 표시됩니다. 사용자가 폼을 제출하면 이메일을 검증하고 `send_reset_link`에 전달합니다. 그러면 사용자에게 재설정 페이지 링크가 이메일로 전송됩니다:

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
해당 이메일을 사용하는 사용자가 없으면 `send_reset_link`는 아무것도 전송하지 않고 동일한 결과를 반환하므로, 응답을 통해 누가 계정을 가지고 있는지 알 수 없습니다. 상태 메시지도 같은 방식으로 작성하세요. 사용자가 마지막 링크를 받은 후 60초 이내에 다시 요청하면 `send_reset_link`는 아무것도 전송하지 않습니다. 그 외에는 새 링크가 이전 링크를 대체합니다.

<a name="resetting-the-password"></a>
<!-- ## Resetting the password -->
## Resetting the password

<!-- The link in the email opens the handler that you [mark](authentication.md#marking-pages) with `#[laravel::auth::page(reset_password)]`. The token is in the route's `{token}` parameter and the email is in the query string, as in `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`. -->
이메일의 링크는 `#[laravel::auth::page(reset_password)]`로 [mark](authentication.md#marking-pages)한 핸들러를 엽니다. `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`에서처럼 토큰은 라우트의 `{token}` 매개변수에 있고 이메일은 쿼리 문자열에 있습니다.

<!-- The reset page shows a form with the email, a new password and its confirmation, and the token in a hidden field. When the user submits it, pass the form's values to `reset`: -->
재설정 페이지에는 이메일, 새 비밀번호와 비밀번호 확인, 숨겨진 필드의 토큰이 포함된 폼이 표시됩니다. 사용자가 폼을 제출하면 폼의 값을 `reset`에 전달하세요:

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
비밀번호 관리자가 해당 계정의 새 비밀번호를 저장하도록 이메일 필드를 읽기 전용으로 만들고 `autocomplete="username"`를 설정하세요.

<!-- `reset` checks the token, stores the new password, and returns the user. A token works once, for 60 minutes. When the token is wrong or has expired, `reset` returns a validation error, with "This password reset token is invalid." on the `email` field, so show that field's errors. Like [changing a password](authentication.md#changing-a-password), a reset logs the user out on every device. -->
`reset`는 토큰을 확인하고 새 비밀번호를 저장한 다음 사용자를 반환합니다. 토큰은 60분 동안 한 번만 사용할 수 있습니다. 토큰이 잘못되었거나 만료되면 `reset`는 `email` 필드에 "이 비밀번호 재설정 토큰은 유효하지 않습니다."라는 유효성 검사 오류를 반환하므로, 해당 필드의 오류를 표시하세요. [changing a password](authentication.md#changing-a-password)와 마찬가지로 재설정 시 모든 기기에서 사용자가 로그아웃됩니다.

<a name="logging-in-after-a-reset"></a>
<!-- ### Logging the user in after a reset -->
### Logging the user in after a reset

<!-- `reset` doesn't log the user in. To log them in instead of sending them to the login page, pass the user that `reset` returns to `login`: -->
`reset`는 사용자를 로그인시키지 않습니다. 사용자를 로그인 페이지로 보내는 대신 로그인시키려면 `reset`가 반환하는 사용자를 `login`에 전달하세요:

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
사용자가 만료되었거나 이미 사용한 링크를 열 수도 있습니다. 새 비밀번호를 입력하기 전에 이를 알려 주려면 재설정 페이지에서 `validate`으로 링크를 확인하세요. 토큰이 속한 사용자 또는 `None`을 반환하며, 토큰은 계속 사용할 수 있습니다:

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
재설정 이메일은 `laravel::auth::ResetPasswordEmail`이며, 제목은 "비밀번호를 재설정하세요"입니다. 이 이메일은 [mail components](mail.md#mail-components)을 사용합니다. 문구나 레이아웃을 변경하려면 프레임워크의 `resources/views/auth/reset-password.html`를 애플리케이션의 `resources/views/vendor/laravel/auth/reset-password.html`에 복사한 다음 복사본을 편집하세요. 뷰는 링크인 `url`와 링크의 유효 기간인 `minutes`를 전달받습니다.

<!-- To send a [mailable](mail.md#writing-mailables) of your own, such as a `ResetYourPassword` email that greets the user by name, call `send_reset_link_with` instead. It makes the token and passes the user and the token to your closure, which builds the link and queues the email. The token works only with the email you passed in, so put that same email in the link: -->
사용자 이름으로 인사하는 `ResetYourPassword` 이메일처럼 직접 만든 [mailable](mail.md#writing-mailables)을 보내려면 대신 `send_reset_link_with`를 호출하세요. 이 메서드는 토큰을 생성하고 사용자와 토큰을 클로저에 전달하며, 클로저는 링크를 만들고 이메일을 큐에 넣습니다. 토큰은 전달한 이메일 주소에만 유효하므로 링크에도 동일한 이메일 주소를 넣으세요:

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
토큰은 사용자의 비밀번호를 재설정하므로 데이터를 평문으로 저장하는 곳에 두지 마세요. `mail::to(..).queue(..)`으로 이메일을 큐에 넣으면 큐에서 이메일이 암호화됩니다. 큐는 다른 작업을 암호화하지 않으므로 직접 만든 [job](queues.md)에 토큰을 넣지 마세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a reset, [fake mail](mail.md#testing), take the token from the link in the queued `ResetPasswordEmail`, and submit the reset form with it: -->
재설정을 테스트하려면 [fake mail](mail.md#testing)하고, 큐에 있는 `ResetPasswordEmail`의 링크에서 토큰을 가져온 다음, 해당 토큰으로 재설정 폼을 제출하세요:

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
