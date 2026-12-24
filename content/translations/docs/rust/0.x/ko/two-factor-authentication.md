<!-- # Two-Factor Authentication -->
# Two-Factor Authentication

- [Introduction](#introduction)
- [Setting up](#setting-up)
- [Challenging users at login](#challenging-users-at-login)
- [Managing two-factor authentication](#managing-two-factor-authentication)
    - [Displaying the QR code](#displaying-the-qr-code)
    - [Confirming setup](#confirming-setup)
    - [Regenerating recovery codes](#regenerating-recovery-codes)
    - [Disabling two-factor authentication](#disabling-two-factor-authentication)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Two-factor authentication adds a second layer of security to your users' accounts. Even if someone learns a user's password, they can't sign in without entering a six-digit code from an authenticator app on the user's phone. If a user loses access to their authenticator app, they may sign in using one of their recovery codes instead. -->
2단계 인증은 사용자 계정에 보안 계층을 하나 더 추가합니다. 누군가 사용자의 비밀번호를 알아내더라도 사용자의 휴대전화에 있는 인증 앱에서 제공하는 6자리 코드를 입력하지 않으면 로그인할 수 없습니다. 사용자가 인증 앱에 접근할 수 없게 된 경우에는 복구 코드 중 하나를 사용해 로그인할 수 있습니다.

<!-- Laravel generates the QR code users scan to pair their authenticator app and verifies both time-based and recovery codes. Your application provides a settings page where users manage their authenticator and a challenge page where they enter a code to finish logging in. -->
Laravel은 사용자가 인증 앱을 연결하기 위해 스캔하는 QR 코드를 생성하고, 시간 기반 코드와 복구 코드를 모두 검증합니다. 애플리케이션은 사용자가 인증 앱을 관리하는 설정 페이지와 로그인을 완료하기 위해 코드를 입력하는 인증 페이지를 제공합니다.

<a name="setting-up"></a>
<!-- ## Setting up -->
## Setting up

<!-- Once you've set up [session authentication](authentication.md), add a nullable text column to your `users` table in a [migration](migrations.md): -->
[session authentication](authentication.md)을 설정한 후 [migration](migrations.md)에서 `users` 테이블에 nullable 텍스트 컬럼을 추가합니다:

```rust
tx.schema()
    .alter("users", |table| {
        table.text("two_factor").nullable();
    })
    .await
```

<!-- Next, add the corresponding field to your `User` model in `src/models/user.rs`. The `Authenticatable` derive recognizes the `two_factor` field by name. This [encrypted column](encryption.md) stores the user's authenticator secret and unused recovery codes, and remains `None` until the user confirms setup: -->
다음으로 `src/models/user.rs`의 `User` 모델에 해당 필드를 추가합니다. `Authenticatable` derive는 `two_factor` 필드를 이름으로 인식합니다. 이 [encrypted column](encryption.md)에는 사용자의 인증 앱 비밀값과 사용하지 않은 복구 코드가 저장되며, 사용자가 설정을 확인할 때까지 `None`로 유지됩니다:

```rust
use laravel::auth::{Authenticatable, RememberToken, TwoFactorCredentials};
use laravel::crypt::Encrypted;
use laravel::hash::PasswordHash;
use laravel::model::model;

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: u64,
    pub name: String,
    pub email: String,
    #[serde(skip)]
    pub password: PasswordHash,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    #[serde(skip)]
    pub two_factor: Option<Encrypted<TwoFactorCredentials>>,
    // ...
}
```

<!-- To check whether a user has enabled two-factor authentication, call `user.has_two_factor()`. This method returns `false` until the user confirms setup. -->
사용자가 2단계 인증을 활성화했는지 확인하려면 `user.has_two_factor()`을 호출합니다. 이 메서드는 사용자가 설정을 확인할 때까지 `false`를 반환합니다.

<a name="challenging-users-at-login"></a>
<!-- ## Challenging users at login -->
## Challenging users at login

<!-- Your [login handler](authentication.md#attempting-a-login) stays the same. When a user has enabled two-factor authentication, `attempt` redirects them to your challenge page. The user remains a guest until they enter a valid code. -->
[login handler](authentication.md#attempting-a-login)는 그대로 유지됩니다. 사용자가 2단계 인증을 활성화한 경우 `attempt`는 사용자를 인증 페이지로 리디렉션합니다. 사용자는 유효한 코드를 입력할 때까지 게스트 상태로 유지됩니다.

<!-- Calling `login` directly signs the user in immediately. If you sign a user in manually, such as in a [password reset handler](passwords.md#logging-in-after-a-reset), use `auth.login(&user).with_two_factor().await?` to ask for a code when the user has enabled two-factor authentication. -->
`login`을 직접 호출하면 사용자가 즉시 로그인됩니다. [password reset handler](passwords.md#logging-in-after-a-reset)와 같이 사용자를 수동으로 로그인시키는 경우에는 사용자가 2단계 인증을 활성화했을 때 코드를 요청하도록 `auth.login(&user).with_two_factor().await?`를 사용합니다.

<!-- Add the challenge routes alongside your login routes in `src/routes/web.rs`: -->
`src/routes/web.rs`에서 로그인 라우트와 함께 인증 라우트를 추가합니다:

```rust
use laravel::auth::RedirectIfAuthenticated;

route.middleware(RedirectIfAuthenticated).group(|route| {
    route.get("/two-factor-challenge", two_factor::show_challenge);
    route.post("/two-factor-challenge", two_factor::challenge);
});
```

<!-- Mark the handler that displays the challenge form with `#[laravel::auth::page(two_factor_challenge)]` so Laravel redirects users there after they submit their password. In `src/http/handlers/two_factor.rs`, accept `TwoFactor<User>` as a handler argument and pass the submitted code to `challenge`: -->
인증 확인 폼을 표시하는 핸들러에 `#[laravel::auth::page(two_factor_challenge)]`을 표시하면 사용자가 비밀번호를 제출한 후 Laravel이 해당 핸들러로 리디렉션합니다. `src/http/handlers/two_factor.rs`에서 `TwoFactor<User>`를 핸들러 인수로 받아 제출된 코드를 `challenge`에 전달합니다:

```rust
use laravel::auth::TwoFactor;
use laravel::hash::Password;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::http::handlers::{auth, dashboard};
use crate::models::User;

#[laravel::auth::page(two_factor_challenge)]
pub async fn show_challenge(
    two_factor: TwoFactor<User>,
) -> laravel::Result<Response> {
    if two_factor.challenged_user().await?.is_none() {
        return Ok(redirect!(auth::show_login).into_response());
    }

    Ok(inertia::render("Auth/TwoFactorChallenge", props! {}).into_response())
}

#[laravel::input]
#[validate(anyone)]
pub struct Challenge {
    #[validate(required)]
    code: Password,
}

pub async fn challenge(
    two_factor: TwoFactor<User>,
    form: Valid<Challenge>,
) -> laravel::Result<Redirect> {
    two_factor.challenge(&form.code).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

<!-- Use a text input on the challenge form so users can enter codes with a leading zero or paste a recovery code, and declare `code` as a [`Password`](hashing.md#password-fields) to keep it out of logs and old input. Each code may only be used once. When the code is valid, Laravel signs the user in and honors the "remember me" option from the login form. -->
사용자가 앞에 0이 있는 코드를 입력하거나 복구 코드를 붙여 넣을 수 있도록 인증 확인 폼에 텍스트 입력 필드를 사용하고, `code`가 로그와 이전 입력에 남지 않도록 [`Password`](hashing.md#password-fields)로 선언합니다. 각 코드는 한 번만 사용할 수 있습니다. 코드가 유효하면 Laravel이 사용자를 로그인시키고 로그인 폼의 "remember me" 옵션을 적용합니다.

<!-- Display validation errors on the `code` field. Laravel limits each account to five code attempts per minute, even if the user starts a new login. After ten minutes, the pending challenge expires and `challenged_user` returns `None`, so make sure your login page displays the session's `status` message to explain why they need to sign in again. -->
`code` 필드에 유효성 검증 오류를 표시합니다. Laravel은 사용자가 새로 로그인을 시작하더라도 계정당 코드 입력 시도를 분당 다섯 번으로 제한합니다. 10분이 지나면 대기 중인 인증 확인이 만료되고 `challenged_user`가 `None`을 반환합니다. 따라서 사용자가 다시 로그인해야 하는 이유를 알 수 있도록 로그인 페이지에 세션의 `status` 메시지를 표시해야 합니다.

<!-- When a login request expects JSON, Laravel responds with `{"two_factor": true}` instead of redirecting. The client should then submit the code to your challenge route using the same session. An invalid code returns a `422` response and too many attempts return a `429`, while your challenge handler chooses the success response (for example, returning JSON instead of the redirect shown above). -->
로그인 요청이 JSON을 기대하면 Laravel은 리디렉션하는 대신 `{"two_factor": true}`로 응답합니다. 그러면 클라이언트는 동일한 세션을 사용하여 인증 확인 라우트에 코드를 제출해야 합니다. 코드가 유효하지 않으면 `422` 응답이 반환되고 시도 횟수가 너무 많으면 `429` 응답이 반환됩니다. 성공 응답은 인증 확인 핸들러에서 선택합니다. 예를 들어 위에 표시된 리디렉션 대신 JSON을 반환할 수 있습니다.

<a name="managing-two-factor-authentication"></a>
<!-- ## Managing two-factor authentication -->
## Managing two-factor authentication

<!-- To let users enable, confirm, or disable two-factor authentication and view their recovery codes, register your security settings routes in `src/routes/web.rs`. Because these routes manage sensitive account settings, you may protect them with [password confirmation](authentication.md#password-confirmation) using the `RequirePassword` middleware: -->
사용자가 2단계 인증을 활성화, 확인 또는 비활성화하고 복구 코드를 볼 수 있도록 `src/routes/web.rs`에 보안 설정 라우트를 등록합니다. 이 라우트는 민감한 계정 설정을 관리하므로 `RequirePassword` 미들웨어를 사용한 [password confirmation](authentication.md#password-confirmation)으로 보호할 수 있습니다:

```rust
use laravel::auth::RequirePassword;

route.middleware(RequirePassword::default()).group(|route| {
    route.get("/settings/two-factor", two_factor::show);
    route.post("/settings/two-factor", two_factor::enable);
    route.post("/settings/two-factor/confirm", two_factor::confirm);

    route.post(
        "/settings/two-factor/recovery-codes",
        two_factor::regenerate_recovery_codes,
    );

    route.delete("/settings/two-factor", two_factor::disable);
});
```

<!-- The sections below walk through implementing each of these handlers. -->
아래 섹션에서는 각 핸들러를 구현하는 과정을 설명합니다.

<a name="displaying-the-qr-code"></a>
<!-- ### Displaying the QR code -->
### Displaying the QR code

<!-- When the user chooses to enable two-factor authentication, call `enable` to start setup. Laravel keeps the pending setup in the session, so refreshing the page displays the same QR code. In `src/http/handlers/two_factor.rs`, pass the QR code and manual setup key to your page: -->
사용자가 2단계 인증을 활성화하기로 선택하면 `enable`을 호출하여 설정을 시작합니다. Laravel은 대기 중인 설정을 세션에 유지하므로 페이지를 새로 고쳐도 동일한 QR 코드가 표시됩니다. `src/http/handlers/two_factor.rs`에서 QR 코드와 수동 설정 키를 페이지에 전달합니다:

```rust
use laravel::auth::TwoFactor;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::json;

use crate::models::User;

pub async fn enable(two_factor: TwoFactor<User>) -> laravel::Result<Redirect> {
    two_factor.enable().await?;

    Ok(Redirect::back())
}

pub async fn show(
    user: Authenticated<User>,
    two_factor: TwoFactor<User>,
) -> laravel::Result<Page> {
    let setup = match two_factor.pending()? {
        Some(setup) => Some(json!({
            "qrCode": setup.qr_code_svg()?,
            "key": setup.secret(),
        })),
        None => None,
    };

    let recovery_codes = user
        .two_factor
        .as_ref()
        .map(|credentials| credentials.recovery_codes());

    Ok(inertia::render("Settings/TwoFactor", props! {
        setup => setup,
        recoveryCodes => recovery_codes,
    }))
}
```

<!-- When `setup` is present, display the SVG and ask the user to scan it with their authenticator app, or enter the setup key manually if they can't scan it. A `null` value for `recoveryCodes` means the user hasn't enabled two-factor authentication yet, while an empty list means they've used all of their recovery codes. -->
`setup`이 있으면 SVG를 표시하고 사용자에게 인증 앱으로 스캔하도록 요청합니다. 스캔할 수 없는 경우에는 설정 키를 직접 입력하도록 요청합니다. `recoveryCodes`의 값이 `null`이면 사용자가 아직 2단계 인증을 활성화하지 않았다는 뜻이며, 빈 목록이면 복구 코드를 모두 사용했다는 뜻입니다.

<!-- With Inertia, enable [history encryption](inertia.md#history-encryption) and clear the history on logout to keep these values out of reach of the browser's back button. -->
Inertia에서는 브라우저의 뒤로 가기 버튼으로 이 값에 접근할 수 없도록 [history encryption](inertia.md#history-encryption)을 활성화하고 로그아웃할 때 히스토리를 지웁니다.

<a name="confirming-setup"></a>
<!-- ### Confirming setup -->
### Confirming setup

<!-- Before requiring a code at login, make sure the user can generate one. Ask them to enter the first code from their app and pass it to `confirm`: -->
로그인 시 코드를 요구하기 전에 사용자가 코드를 생성할 수 있는지 확인합니다. 사용자에게 인증 앱의 첫 번째 코드를 입력하도록 요청하고 해당 코드를 `confirm`에 전달합니다:

```rust
use laravel::auth::TwoFactor;
use laravel::hash::Password;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct ConfirmTwoFactor {
    #[validate(required)]
    code: Password,
}

pub async fn confirm(
    two_factor: TwoFactor<User>,
    form: Valid<ConfirmTwoFactor>,
) -> laravel::Result<Redirect> {
    two_factor.confirm(&form.code).await?;

    Ok(Redirect::back())
}
```

<!-- Once the code matches, Laravel enables two-factor authentication and generates eight recovery codes. Because `confirm` redirects back to your settings page, the codes are now available on `user.two_factor` via `recovery_codes()`: -->
코드가 일치하면 Laravel은 2단계 인증을 활성화하고 복구 코드 8개를 생성합니다. `confirm`이 설정 페이지로 다시 리디렉션하므로 이제 `user.two_factor`에서 `recovery_codes()`를 통해 코드에 접근할 수 있습니다:

```rust
if let Some(credentials) = &user.two_factor {
    let codes = credentials.recovery_codes();
    // ...
}
```

<!-- In your UI, you should typically only reveal recovery codes right after the user confirms setup (or when they explicitly choose to view or regenerate them) and ask them to save the codes somewhere they can access without their phone. -->
UI에서는 일반적으로 사용자가 설정을 확인한 직후에만 복구 코드를 표시하고, 사용자가 휴대폰 없이도 접근할 수 있는 곳에 코드를 저장하도록 요청해야 합니다. 사용자가 복구 코드를 보거나 재생성하도록 명시적으로 선택한 경우에도 코드를 표시합니다.

<a name="regenerating-recovery-codes"></a>
<!-- ### Regenerating recovery codes -->
### Regenerating recovery codes

<!-- If the user loses their codes or uses the last one, call `regenerate_recovery_codes`. The new codes replace all previous codes immediately: -->
사용자가 코드를 잃어버리거나 마지막 코드를 사용한 경우 `regenerate_recovery_codes`를 호출합니다. 새 코드는 이전 코드를 모두 즉시 대체합니다:

```rust
use laravel::auth::TwoFactor;
use laravel::prelude::*;

pub async fn regenerate_recovery_codes(
    two_factor: TwoFactor<User>,
) -> laravel::Result<Redirect> {
    two_factor.regenerate_recovery_codes().await?;

    Ok(Redirect::back())
}
```

<a name="disabling-two-factor-authentication"></a>
<!-- ### Disabling two-factor authentication -->
### Disabling two-factor authentication

<!-- To cancel a pending setup or turn off two-factor authentication, call `disable`. If the user has already confirmed setup, Laravel removes their authenticator secret and remaining recovery codes and signs them out of their other browser sessions: -->
진행 중인 설정을 취소하거나 2단계 인증을 비활성화하려면 `disable`을 호출합니다. 사용자가 이미 설정을 확인한 경우 Laravel은 인증 앱의 비밀 키와 남은 복구 코드를 제거하고 다른 브라우저 세션에서 사용자를 로그아웃합니다:

```rust
use laravel::auth::TwoFactor;
use laravel::prelude::*;

pub async fn disable(two_factor: TwoFactor<User>) -> laravel::Result<Redirect> {
    two_factor.disable().await?;

    Ok(Redirect::back())
}
```

<!-- To pair a new phone, the user must first disable two-factor authentication. Calling `enable` while it's already on won't generate a new QR code. When the user [enables it again](#displaying-the-qr-code), ask them to scan the QR code with their new phone and [confirm setup](#confirming-setup). Until they do, their password alone is enough to sign in. -->
새 휴대폰을 연결하려면 사용자가 먼저 2단계 인증을 비활성화해야 합니다. 이미 활성화된 상태에서 `enable`을 호출해도 새 QR 코드가 생성되지 않습니다. 사용자가 다시 활성화하면([enables it again](#displaying-the-qr-code)) 새 휴대폰으로 QR 코드를 스캔하고 설정을 확인하도록([confirm setup](#confirming-setup)) 요청합니다. 그때까지는 비밀번호만으로 로그인할 수 있습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test setup without scanning a QR code, call `two_factor_code` on the response that started setup. It returns the six-digit code the user's authenticator app would display now. Send the response's cookies with the code so Laravel can find the pending setup in the same session: -->
QR 코드를 스캔하지 않고 설정을 테스트하려면 설정을 시작한 응답에서 `two_factor_code`를 호출합니다. 이 메서드는 사용자의 인증 앱에 현재 표시될 여섯 자리 코드를 반환합니다. Laravel이 같은 세션에서 진행 중인 설정을 찾을 수 있도록 응답의 쿠키를 코드와 함께 전송합니다:

```rust
use app::models::User;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_enable_two_factor(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    let setup = app
        .post("/settings/two-factor")
        .acting_as(&user)
        .password_confirmed()
        .await;

    app.post("/settings/two-factor/confirm")
        .acting_as(&user)
        .with_cookies_from(&setup)
        .form([("code", setup.two_factor_code())])
        .await
        .assert_redirect()
        .assert_valid(&["code"]);

    assert!(User::find_or_fail(user.id).await?.has_two_factor());

    Ok(())
}
```

<!-- If you're testing login, you may skip setup entirely. Create a user with `TwoFactorCredentials::generate()` and submit the code returned by `current_code`: -->
로그인을 테스트하는 경우 설정을 완전히 건너뛸 수 있습니다. `TwoFactorCredentials::generate()`로 사용자를 생성하고 `current_code`가 반환한 코드를 제출합니다:

```rust
use app::models::User;
use laravel::auth::TwoFactorCredentials;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn a_login_requires_both_factors(app: Application) -> laravel::Result<()> {
    let credentials = TwoFactorCredentials::generate()?;

    let user = create!(User::factory() {
        password: "password",
        two_factor: &credentials,
    })
    .await?;

    let response = app
        .post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await;

    response
        .assert_redirect_to("/two-factor-challenge")
        .assert_guest();

    app.post("/two-factor-challenge")
        .with_cookies_from(&response)
        .form([("code", credentials.current_code())])
        .await
        .assert_authenticated_as(&user);

    Ok(())
}
```
