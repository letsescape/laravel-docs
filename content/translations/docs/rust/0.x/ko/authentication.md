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
    - [Logging out the current device](#logging-out-the-current-device)
    - [Logging out other devices](#logging-out-other-devices)
- [Password confirmation](#password-confirmation)
- [Changing a password](#changing-a-password)
- [Stateless authentication](#request-guards)
    - [Fallback guards](#fallback-guards)
    - [Optional authentication](#optional-authentication)
- [Events](#events)
    - [Dispatching the Registered event](#dispatching-the-registered-event)
    - [Event payloads and listener behavior](#event-payloads-and-listener-behavior)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel provides built-in authentication backed by [sessions](session.md) and "remember me" cookies, along with [password resets](passwords.md) and [email verification](verification.md), while letting your application control its own login pages and forms. If you want users to sign in with Google, GitHub, or Microsoft, check out the [Social login](social-login.md) guide. -->
Laravel은 [sessions](session.md)와 "로그인 유지" 쿠키를 사용하는 내장 인증, [password resets](passwords.md), [email verification](verification.md)을 제공하며, 로그인 페이지와 폼은 애플리케이션이 직접 구성할 수 있습니다. Google, GitHub, Microsoft 로그인을 제공하려면 [Social login](social-login.md) 가이드를 참고하세요.

<!-- Authentication works through a "guard" and a "user provider". The guard identifies the user for each incoming request, while the provider loads that user from storage, typically your `users` table. The session guard uses a cookie on `web` routes. On `api` routes, you may [issue personal access tokens or share your frontend's session](api-authentication.md). -->
인증은 "가드"와 "사용자 프로바이더"를 통해 작동합니다. 가드는 수신되는 각 요청의 사용자를 식별하고, 프로바이더는 스토리지에서 해당 사용자를 불러옵니다. 일반적으로 `users` 테이블에서 불러옵니다. 세션 가드는 `web` 라우트에서 쿠키를 사용합니다. `api` 라우트에서는 개인 액세스 토큰을 발급하거나 프런트엔드의 세션을 공유할 수 있습니다([issue personal access tokens or share your frontend's session](api-authentication.md)).

<!-- Once authentication determines who the user is, [authorization](authorization.md) decides which actions they are permitted to perform. -->
인증으로 사용자를 식별한 다음에는 [authorization](authorization.md)이 해당 사용자에게 허용된 동작을 결정합니다.

<a name="setting-up"></a>
<!-- ## Setting up -->
## Setting up

<!-- New applications include a `User` model, a `users` migration, and the session guard registered in `src/app.rs`, while leaving login, registration, and logout routes up to your application. The sections below walk through each piece so you can customize them, like signing users in by username instead of email. -->
새 애플리케이션에는 `User` 모델, `users` 마이그레이션, `src/app.rs`에 등록된 세션 가드가 포함되며, 로그인, 회원 가입, 로그아웃 라우트는 애플리케이션에서 직접 구현합니다. 아래 섹션에서는 이메일 대신 사용자 이름으로 로그인하도록 하는 등 각 구성 요소를 사용자 지정할 수 있도록 하나씩 살펴봅니다.

<a name="your-user-type"></a>
<!-- ### Your user type -->
### Your user type

<!-- Your user is a [model](models.md) that derives `Authenticatable`. The derive reads the user's ID, password hash, and remember token from the `id`, `password`, and `remember_token` fields. The default `User` model in `src/models/user.rs` looks like this: -->
사용자는 `Authenticatable`를 derive하는 [model](models.md)입니다. derive는 `id`, `password`, `remember_token` 필드에서 사용자의 ID, 비밀번호 해시, 로그인 유지 토큰을 읽습니다. `src/models/user.rs`의 기본 `User` 모델은 다음과 같습니다:

```rust
use laravel::auth::{Authenticatable, RememberToken};
use laravel::hash::PasswordHash;
use laravel::model::model;
use laravel::time::Timestamp;

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: u64,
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
`PasswordHash`와 `RememberToken`은 모두 `Serialize`를 구현하지 않으므로, 두 필드를 모두 건너뛰어야 `User`이 컴파일됩니다. 이렇게 하면 비밀번호 해시와 로그인 유지 토큰이 페이지나 JSON 응답에 유출되지 않습니다.

<!-- Users log in with their email address. To log them in by another column, like a username, mark its field with `#[auth(username)]`. -->
사용자는 이메일 주소로 로그인합니다. 사용자 이름과 같은 다른 열로 로그인하게 하려면 해당 필드에 `#[auth(username)]`를 지정하세요.

<!-- The `users` table needs a `password` column and a nullable `remember_token` column. The default migration creates both: -->
`users` 테이블에는 `password` 열과 null을 허용하는 `remember_token` 열이 필요합니다. 기본 마이그레이션은 두 열을 모두 생성합니다:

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
세션 가드는 로그인한 사용자의 ID를 세션에 보관하고 요청마다 프로바이더에 사용자를 요청합니다. 사용자가 모델이면 모델의 쿼리로 사용자를 찾는 `model::Users`를 프로바이더로 사용합니다. `src/app.rs`에서 이 프로바이더로 가드를 등록하세요.

```rust
use laravel::model;

use crate::models::User;

Application::configure()
    .with_auth(|auth, _| {
        auth.session::<model::Users<User>>();
    })
```

<!-- `model::Users` looks up users by their email address (or whichever column is marked `#[auth(username)]`). If you need to block specific accounts from accessing your application (for example, suspended users), you can reject their requests in a [middleware](middleware.md) or check their account status during [login](#handling-a-failed-login-yourself). -->
`model::Users`는 이메일 주소(또는 `#[auth(username)]`가 지정된 열)로 사용자를 조회합니다. 특정 계정(예: 정지된 사용자)이 애플리케이션에 접근하지 못하도록 차단해야 한다면, [middleware](middleware.md)에서 해당 요청을 거부하거나 [login](#handling-a-failed-login-yourself) 중에 계정 상태를 확인할 수 있습니다.

<!-- An application registers a single session guard for one user type. For roles such as administrators, store the role on your `User` model and check it in a [policy](authorization.md). -->
애플리케이션은 하나의 사용자 타입에 대해 단일 세션 가드를 등록합니다. 관리자와 같은 역할이 필요하면 `User` 모델에 역할을 저장하고 [policy](authorization.md)에서 확인하세요.

<a name="marking-pages"></a>
<!-- ### Marking pages -->
### Marking pages

<!-- Laravel needs to know which routes serve a few core authentication pages so it can redirect guests to your login form and generate password reset or email verification links. Annotate each corresponding handler with `#[laravel::auth::page(..)]`: -->
Laravel이 비로그인 사용자를 로그인 폼으로 보내고 비밀번호 재설정이나 이메일 인증 링크를 생성하려면 핵심 인증 페이지의 라우트를 알아야 합니다. 해당 핸들러마다 `#[laravel::auth::page(..)]`를 지정하세요.

```rust
use laravel::inertia::{self, Page, props};

#[laravel::auth::page(login)]
pub async fn show_login() -> Page {
    inertia::render("Auth/Login", props! {})
}
```

<!-- The attribute doesn't change the handler, so you route it and link to it as usual. You do not need to mark every page; only annotate the ones your application actually uses (for example, omit `verification_notice` and `verify_email` if your application does not require email verification): -->
이 속성은 핸들러를 변경하지 않으므로 평소처럼 라우트를 지정하고 링크를 연결하면 됩니다. 모든 페이지에 속성을 지정할 필요는 없습니다. 애플리케이션에서 실제로 사용하는 페이지에만 지정하세요(예를 들어, 애플리케이션에 이메일 인증이 필요하지 않다면 `verification_notice`와 `verify_email`는 생략하세요):

<!--
| Attribute | Page | Who sends users there |
| --- | --- | --- |
| `#[laravel::auth::page(login)]` | The login page | [`Authenticate`](#redirecting-guests), for guests |
| `#[laravel::auth::page(home)]` | The logged-in user's home (for example, a dashboard) | [`RedirectIfAuthenticated`](#pages-for-guests-only), for logged-in users |
| `#[laravel::auth::page(reset_password)]` | The form that sets a new password | The link in [password reset emails](passwords.md#sending-reset-links) |
| `#[laravel::auth::page(verification_notice)]` | The page that asks the user to verify their email | [`RequireVerifiedEmail`](verification.md#requiring-a-verified-email), for users who haven't |
| `#[laravel::auth::page(verify_email)]` | The handler that verifies the email | The link in [verification emails](verification.md#sending-verification-links) |
| `#[laravel::auth::page(two_factor_challenge)]` | The form that asks for a code | `attempt` or `login(&user).with_two_factor()` when the user has enabled [two-factor authentication](two-factor-authentication.md) |
| `#[laravel::auth::page(confirm_password)]` | The form that asks for the current password | [`RequirePassword`](#password-confirmation) |
-->
| 속성 | 페이지 | 사용자를 해당 페이지로 보내는 주체 |
| --- | --- | --- |
| `#[laravel::auth::page(login)]` | 로그인 페이지 | 게스트의 경우 [`Authenticate`](#redirecting-guests) |
| `#[laravel::auth::page(home)]` | 로그인한 사용자의 홈(예: 대시보드) | 로그인한 사용자의 경우 [`RedirectIfAuthenticated`](#pages-for-guests-only) |
| `#[laravel::auth::page(reset_password)]` | 새 비밀번호를 설정하는 폼 | [password reset emails](passwords.md#sending-reset-links)에 포함된 링크 |
| `#[laravel::auth::page(verification_notice)]` | 사용자에게 이메일 확인을 요청하는 페이지 | 이메일을 확인하지 않은 사용자의 경우 [`RequireVerifiedEmail`](verification.md#requiring-a-verified-email) |
| `#[laravel::auth::page(verify_email)]` | 이메일을 확인하는 핸들러 | [verification emails](verification.md#sending-verification-links)에 포함된 링크 |
| `#[laravel::auth::page(two_factor_challenge)]` | 코드를 요청하는 폼 | 사용자가 [two-factor authentication](two-factor-authentication.md)을 활성화한 경우 `attempt` 또는 `login(&user).with_two_factor()` |
| `#[laravel::auth::page(confirm_password)]` | 현재 비밀번호를 요청하는 폼 | [`RequirePassword`](#password-confirmation) |

<a name="logging-users-in"></a>
<!-- ## Logging users in -->
## Logging users in

<!-- Users log in through a form on your login page. The handler that the form posts to checks the user's email and password, then stores the user in the session, so your handlers can retrieve them on later requests. -->
사용자는 로그인 페이지의 폼을 통해 로그인합니다. 폼이 POST 요청을 보내는 핸들러는 사용자의 이메일과 비밀번호를 확인한 다음 사용자를 세션에 저장하므로, 이후 요청에서 핸들러가 사용자를 가져올 수 있습니다.

<a name="attempting-a-login"></a>
<!-- ### Attempting a login -->
### Attempting a login

<!-- In that handler, take `Auth<User>` as an argument and call `attempt` with the email and password from the form. It finds the user, checks the password, and logs them in: -->
해당 핸들러에서 `Auth<User>`를 인수로 받고 폼의 이메일과 비밀번호를 전달해 `attempt`를 호출하세요. 사용자를 찾고 비밀번호를 확인한 뒤 로그인시킵니다.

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
폼은 `password` 필드를 `String` 대신 `laravel::hash::Password`로 선언합니다. `Password`는 평문 비밀번호가 로그에 남지 않도록 하며, 해시하기에 너무 긴 비밀번호에는 필드 검증 오류를 반환합니다. 자세한 내용은 해싱 가이드의 [password fields](hashing.md#password-fields)를 참고하세요.

<!-- When the email or password is wrong, `attempt` returns a [validation](validation.md) error. The browser goes back to the form with "These credentials do not match our records." on the `email` field, and a JSON client gets a `422`. If `User` marks a field `#[auth(username)]`, the error goes on that field instead, so give the form field the same name. -->
이메일이나 비밀번호가 틀리면 `attempt`는 [validation](validation.md) 오류를 반환합니다. 브라우저는 `email` 필드에 "These credentials do not match our records." 오류를 표시하며 폼으로 돌아가고, JSON 클라이언트는 `422`를 받습니다. `User`의 필드에 `#[auth(username)]`이 있으면 그 필드에 오류가 지정되므로 폼 필드도 같은 이름을 사용하세요.

<!-- On success, `attempt` regenerates the session ID, stores the user in the session, and returns the user. `Redirect::intended` sends the user back to the URL they originally tried to visit before [`Authenticate`](#redirecting-guests) redirected them to login, falling back to the route you specify. -->
성공하면 `attempt`는 세션 ID를 재생성하고 사용자를 세션에 저장한 뒤 사용자를 반환합니다. `Redirect::intended`는 [`Authenticate`](#redirecting-guests)가 로그인으로 보내기 전에 사용자가 방문하려던 URL로 이동시킵니다. 원래 URL이 없으면 지정한 라우트로 이동합니다.

<!-- Laravel hashes passwords with bcrypt by default, and also supports Argon2i and Argon2id. When you switch `HASH_DRIVER` or raise your hashing cost settings, `attempt` automatically rehashes the user's password with the new configuration on their next login, as [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed) describes. -->
Laravel은 기본적으로 bcrypt로 비밀번호를 해시하며, Argon2i와 Argon2id도 지원합니다. [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed)에서 설명하는 것처럼, `HASH_DRIVER`를 변경하거나 해싱 비용 설정을 높이면 `attempt`는 사용자가 다음에 로그인할 때 새 설정으로 비밀번호를 자동으로 다시 해시합니다.

<a name="throttling-login-attempts"></a>
<!-- ### Throttling login attempts -->
### Throttling login attempts

<!-- To slow down password guessing, `attempt` and `validate` allow five attempts per minute for each login from the same [client network](middleware.md#trusting-proxies). Laravel counts attempts by IPv4 address or IPv6 `/64` network. To change the limit on your login form, call `throttle`: -->
비밀번호 추측 속도를 늦추기 위해 `attempt`와 `validate`는 동일한 [client network](middleware.md#trusting-proxies)에서의 각 로그인에 대해 분당 다섯 번의 시도를 허용합니다. Laravel은 IPv4 주소 또는 IPv6 `/64` 네트워크별로 시도 횟수를 집계합니다. 로그인 폼의 제한을 변경하려면 `throttle`을 호출합니다:

```rust
use laravel::auth::Auth;
use laravel::prelude::*;
use laravel::rate_limit::Limit;

pub async fn login(auth: Auth<User>, form: Valid<Login>) -> laravel::Result<Redirect> {
    auth.attempt(&form.email, &form.password)
        .remember(form.remember)
        .throttle(Limit::per_minute(3))
        .await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

<!-- Laravel counts each attempt before checking the password and clears the count when the password matches. Once the user reaches the limit, Laravel sends them back to the form with a message on the login field telling them how many seconds to wait. JSON clients receive the same message with a `429` status. In this example, the user gets one attempt back every 20 seconds. -->
Laravel은 비밀번호를 확인하기 전에 각 시도를 집계하고, 비밀번호가 일치하면 집계 횟수를 초기화합니다. 사용자가 제한에 도달하면 Laravel은 로그인 필드에 몇 초를 기다려야 하는지 알리는 메시지를 표시하며 사용자를 폼으로 돌려보냅니다. JSON 클라이언트는 `429` 상태와 함께 같은 메시지를 받습니다. 이 예제에서는 20초마다 사용자의 시도 횟수가 한 번씩 복구됩니다.

<!-- The limit ignores case, accents, and surrounding whitespace in the email address or username. If you run several servers, use a [shared cache](rate-limiting.md#cache-configuration) so they all enforce the same limit. -->
이 제한은 이메일 주소나 사용자 이름의 대소문자, 악센트, 앞뒤 공백을 무시합니다. 여러 서버를 운영하는 경우 모든 서버에서 동일한 제한을 적용하도록 [shared cache](rate-limiting.md#cache-configuration)를 사용합니다.

<!-- If the user has enabled [two-factor authentication](two-factor-authentication.md), Laravel redirects them to your challenge page before signing them in using the same login handler. Two-factor codes have their own rate limit, so starting a new login doesn't give an attacker additional guesses. -->
사용자가 [two-factor authentication](two-factor-authentication.md)을 활성화한 경우, Laravel은 동일한 로그인 핸들러를 사용하여 로그인시키기 전에 사용자를 확인 페이지로 리디렉션합니다. 2단계 인증 코드에는 별도의 속도 제한이 있으므로 새 로그인을 시작해도 공격자에게 추가 추측 기회가 주어지지 않습니다.

<a name="remembering-users"></a>
<!-- ### Remembering users -->
### Remembering users

<!-- Many applications show a "remember me" checkbox on their login form. Pass its boolean value to `remember` when calling `attempt`: -->
많은 애플리케이션은 로그인 폼에 "로그인 유지" 체크박스를 표시합니다. `attempt`를 호출할 때 이 불리언 값을 `remember`에 전달하세요.

```rust
auth.attempt(&form.email, &form.password)
    .remember(form.remember)
    .await?;
```

<!-- A remembered user receives an encrypted cookie that lasts 400 days. After their session expires, the cookie signs them back in automatically on their next visit. -->
로그인 유지를 선택한 사용자는 400일간 유지되는 암호화된 쿠키를 받습니다. 세션이 만료되면 다음 방문 때 이 쿠키가 자동으로 다시 로그인시킵니다.

<!-- To check whether the current request signed the user in through their remember cookie rather than an existing session, call `via_remember`: -->
현재 요청에서 기존 세션이 아닌 로그인 유지 쿠키를 통해 사용자가 로그인했는지 확인하려면 `via_remember`를 호출합니다:

```rust
if auth.via_remember().await? {
    // The user was authenticated from their remember cookie on this request...
}
```

<!-- If your application needs remembered logins to expire sooner, set the cookie's lifetime with `remember_for` when you register the session guard in `src/app.rs`: -->
애플리케이션에서 유지된 로그인이 더 빨리 만료되어야 한다면 `src/app.rs`에서 세션 가드를 등록할 때 `remember_for`로 쿠키의 유효 기간을 설정합니다:

```rust
use laravel::time::ToSpan;
use laravel::{Application, model};

use crate::models::User;

Application::configure()
    .with_auth(|auth, _| {
        auth.session::<model::Users<User>>().remember_for(30.days());
    })
```

<a name="logging-in-a-user-you-already-have"></a>
<!-- ### Logging in a user you already have -->
### Logging in a user you already have

<!-- If you've just registered a user, you may want to sign them in right away. Pass the user to `login` to sign them in without asking for a password or a two-factor code: -->
사용자를 방금 등록했다면 바로 로그인시키고 싶을 수 있습니다. 비밀번호나 2단계 인증 코드를 요청하지 않고 로그인시키려면 사용자를 `login`에 전달합니다:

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
`create!`가 비밀번호를 해시하므로 평문이 데이터베이스에 전달되지 않습니다. `login`도 `.remember(true)`를 받습니다.

<!-- On PostgreSQL and SQLite, text comparisons are case-sensitive, so `Taylor@example.com` and `taylor@example.com` don't match during sign-up or login. Adding `#[transform(lowercase)]` normalizes the email address before `unique(User::email)` and `attempt` run. To learn more, check out the validation guide's section on [transforming input fields](validation.md#transforming-input-fields). -->
PostgreSQL과 SQLite의 문자열 비교는 대소문자를 구분하므로 회원가입이나 로그인에서 `Taylor@example.com`과 `taylor@example.com`은 일치하지 않습니다. `#[transform(lowercase)]`를 추가하면 `unique(User::email)`과 `attempt` 실행 전에 이메일 주소를 정규화합니다. 자세한 내용은 유효성 검증 가이드의 [transforming input fields](validation.md#transforming-input-fields)를 참고하세요.

<a name="handling-a-failed-login-yourself"></a>
<!-- ### Handling a failed login yourself -->
### Handling a failed login yourself

<!-- If you want to handle a failed login yourself, call `validate` before `login`. The `validate` method returns the matching user without signing them in. If the email and password don't match, it returns an `InvalidCredentials` validation error. -->
로그인 실패를 직접 처리하려면 `login`을 호출하기 전에 `validate`를 호출합니다. `validate` 메서드는 일치하는 사용자를 로그인시키지 않고 반환합니다. 이메일과 비밀번호가 일치하지 않으면 `InvalidCredentials` 유효성 검증 오류를 반환합니다.

<!-- Since `login` signs the user in immediately, call `with_two_factor()` to ask for a code if they've enabled [two-factor authentication](two-factor-authentication.md). -->
`login`은 사용자를 즉시 로그인시키므로, 사용자가 [two-factor authentication](two-factor-authentication.md)을 활성화한 경우 코드를 요청하려면 `with_two_factor()`을 호출합니다.

<!-- For example, suppose your `users` table has a nullable `suspended_at` column. This handler for the `Login` form [above](#attempting-a-login) logs failed attempts and informs suspended users why their account is locked: -->
예를 들어 `users` 테이블에 null을 허용하는 `suspended_at` 컬럼이 있다고 가정하겠습니다. [above](#attempting-a-login)의 `Login` 폼을 처리하는 다음 핸들러는 실패한 시도를 기록하고 정지된 사용자에게 계정 잠금 이유를 알립니다.

```rust
use laravel::auth::{Auth, InvalidCredentials};
use laravel::prelude::*;
use laravel::validation::invalid;

pub async fn login(auth: Auth<User>, form: Valid<Login>) -> laravel::Result<Redirect> {
    let user = auth.validate(&form.email, &form.password).await.inspect_err(|error| {
        if error.is::<InvalidCredentials>() {
            tracing::info!(email = form.email, "failed login");
        }
    })?;

    if user.suspended_at.is_some() {
        invalid!(email => "This account has been suspended.");
    }

    auth.login(&user).with_two_factor().remember(form.remember).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

<a name="retrieving-the-logged-in-user"></a>
<!-- ## Retrieving the logged-in user -->
## Retrieving the logged-in user

<!-- For handlers that require an authenticated user, extract `Authenticated<User>`, which dereferences directly to your `User` model: -->
인증된 사용자가 필요한 핸들러에서는 `User` 모델로 직접 역참조되는 `Authenticated<User>`를 추출하세요.

```rust
use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};

pub async fn show(user: Authenticated<User>) -> Page {
    inertia::render("Dashboard", props! { "name" => &user.name })
}
```

<!-- If a guest hits the route, Laravel redirects them to the login page (or responds with `401` for JSON requests) before the handler runs, matching the [`Authenticate`](#redirecting-guests) middleware. -->
비로그인 사용자가 라우트에 접근하면 Laravel은 [`Authenticate`](#redirecting-guests) 미들웨어처럼 핸들러 실행 전에 로그인 페이지로 보내거나 JSON 요청에 `401`을 반환합니다.

<!-- For routes accessible to both guests and signed-in users, extract `Option<Authenticated<User>>`, which is `None` for guests, or extract `Auth<User>` and call `auth.user().await?`, which returns `Option<User>`: -->
게스트와 로그인한 사용자 모두 접근할 수 있는 라우트에서는 게스트의 경우 `None`인 `Option<Authenticated<User>>`를 추출하거나, `Auth<User>`를 추출한 후 `Option<User>`를 반환하는 `auth.user().await?`를 호출합니다:

```rust
use laravel::auth::Auth;
use laravel::inertia::{self, Page, props};

pub async fn home(auth: Auth<User>) -> laravel::Result<Page> {
    let name = auth.user().await?.map(|user| user.name);

    Ok(inertia::render("Home", props! { "name" => name }))
}
```

<!-- `Auth<User>` also provides `check()` (returning a `bool`) and `id()` (returning `Option<Id>`), and works anywhere extractors are supported, including [middleware](middleware.md): -->
`Auth<User>`는 `bool`을 반환하는 `check()`와 `Option<Id>`를 반환하는 `id()`도 제공하며, [middleware](middleware.md)를 포함해 추출기를 지원하는 모든 곳에서 사용할 수 있습니다.

```rust
if auth.check().await? {
    // The user is logged in...
}

if let Some(user_id) = auth.id().await? {
    // ...
}
```

<!-- When you have a `&Request` without extractors, like inside your Inertia middleware's [`share`](inertia.md#shared-data) method, call `request.user()` with an explicit type annotation: -->
Inertia 미들웨어의 [`share`](inertia.md#shared-data) 메서드 내부처럼 추출기 없이 `&Request`를 사용하는 경우, 명시적 타입 표기와 함께 `request.user()`를 호출하세요:

```rust
async fn share(&self, request: &Request) -> laravel::Result<Props> {
    let user: Option<User> = request.user().await?;

    Ok(props! { user => user })
}
```

<!-- If you only need to check whether someone is signed in without loading the model, call `request.authenticated()`, which returns a `bool` without requiring a type parameter: -->
모델을 불러오지 않고 로그인 여부만 확인하려면 타입 파라미터 없이 `bool`을 반환하는 `request.authenticated()`를 호출하세요.

```rust
if request.authenticated().await? {
    // ...
}
```

<!-- Laravel caches the resolved user for the duration of the request, so `Auth`, `Authenticated`, `request.user()`, and `request.authenticated()` all share the same lookup. -->
Laravel은 요청이 지속되는 동안 조회한 사용자를 캐시하므로 `Auth`, `Authenticated`, `request.user()`, `request.authenticated()`가 같은 조회 결과를 공유합니다.

<a name="protecting-routes"></a>
<!-- ## Protecting routes -->
## Protecting routes

<!-- The `Authenticate` middleware lets only logged-in users through. Attach it to a group of routes in your route file: -->
`Authenticate` 미들웨어는 로그인한 사용자만 통과시킵니다. 라우트 파일에서 라우트 그룹에 연결하세요.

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
`Authenticate`는 비로그인 사용자를 [login page](#marking-pages)로 보냅니다. 사용자가 `GET`으로 페이지에 접근했다면 세션에 해당 URL을 저장하여 로그인 후 `Redirect::intended`가 원래 위치로 돌려보낼 수 있게 합니다. JSON을 기대하는 요청이나 로그인 페이지가 없는 애플리케이션에는 `401`을 반환합니다.

<a name="pages-for-guests-only"></a>
<!-- ### Pages for guests only -->
### Pages for guests only

<!-- The `RedirectIfAuthenticated` middleware sends logged-in users to the [home page](#marking-pages), or else to `/`. Use it for pages that only guests need, like the login page: -->
`RedirectIfAuthenticated` 미들웨어는 로그인한 사용자를 [home page](#marking-pages)로 보내고, 그렇지 않으면 `/`로 보냅니다. 로그인 페이지처럼 게스트에게만 필요한 페이지에 사용하세요:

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
로그아웃하려면 `logout`을 호출하세요. 세션을 비우고 세션 ID와 CSRF 토큰을 재생성하며 모든 기기에서 사용자의 "로그인 유지" 쿠키를 무효화합니다.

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
로그아웃 후에도 브라우저 뒤로 가기 버튼으로 로그인 중 보았던 페이지가 나타날 수 있습니다. [Inertia](inertia.md#history-encryption)에서는 Inertia 미들웨어에서 기록 암호화를 켜고 위 예시처럼 로그아웃 때 `clear_history`를 호출하세요. 그러면 뒤로 가기 버튼으로 해당 페이지를 복원할 수 없습니다.

```rust
impl inertia::Middleware for HandleInertiaRequests {
    // ...

    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }
}
```

<a name="logging-out-the-current-device"></a>
<!-- ### Logging out the current device -->
### Logging out the current device

<!-- To log the user out of the current device only, call `logout_current_device`. Like `logout`, it clears the session, regenerates the session ID and CSRF token, and removes this browser's "remember me" cookie, but the user's "remember me" cookies on their other devices keep working: -->
현재 기기에서만 사용자를 로그아웃하려면 `logout_current_device`를 호출합니다. `logout`과 마찬가지로 세션을 초기화하고 세션 ID와 CSRF 토큰을 재생성하며 이 브라우저의 "remember me" 쿠키를 제거하지만, 사용자의 다른 기기에 있는 "remember me" 쿠키는 계속 작동합니다:

```rust
auth.logout_current_device().await?;
```

<a name="logging-out-other-devices"></a>
<!-- ### Logging out other devices -->
### Logging out other devices

<!-- If a user forgets to sign out on a shared computer, they can sign out of their other sessions from the device they're using. Ask for their current password and pass it to `logout_other_devices`: -->
사용자가 공용 컴퓨터에서 로그아웃하는 것을 잊었다면 현재 사용 중인 기기에서 다른 세션을 로그아웃할 수 있습니다. 사용자의 현재 비밀번호를 요청하여 `logout_other_devices`에 전달합니다:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct LogoutOtherDevices {
    #[validate(required)]
    password: Password,
}

pub async fn logout_other_devices(
    auth: Auth<User>,
    Valid(form): Valid<LogoutOtherDevices>,
) -> laravel::Result<Redirect> {
    auth.logout_other_devices(&form.password).await?;

    Ok(Redirect::back().with("status", "You're logged out on your other devices."))
}
```

<!-- If the password is incorrect, Laravel returns a validation error on `password`. Otherwise, Laravel invalidates the user's other sessions and "remember me" cookies. This doesn't revoke [personal access tokens](api-authentication.md). -->
비밀번호가 올바르지 않으면 Laravel은 `password`에 대한 유효성 검증 오류를 반환합니다. 그렇지 않으면 Laravel은 사용자의 다른 세션과 "remember me" 쿠키를 무효화합니다. [personal access tokens](api-authentication.md)은 철회하지 않습니다.

<a name="password-confirmation"></a>
<!-- ## Password confirmation -->
## Password confirmation

<!-- While building your application, you may have sensitive actions that require the user to confirm their password before continuing, such as viewing recovery codes, updating billing settings, or deleting their account. To protect those routes, attach `RequirePassword` to them in `src/routes/web.rs`, keeping the confirmation form itself outside that group: -->
애플리케이션을 개발할 때 복구 코드 조회, 결제 설정 변경, 계정 삭제처럼 계속 진행하기 전에 사용자의 비밀번호 확인이 필요한 민감한 작업이 있을 수 있습니다. 이러한 라우트를 보호하려면 `src/routes/web.rs`에서 해당 라우트에 `RequirePassword`를 적용하고, 확인 폼 자체는 해당 그룹 밖에 둡니다:

```rust
use laravel::auth::{Authenticate, RequirePassword};
use laravel::http::middleware::Throttle;

route.middleware(Authenticate).group(|route| {
    route.get("/confirm-password", password::show);

    route
        .post("/confirm-password", password::confirm)
        .middleware(Throttle::per_minute(5));
});

route
    .get("/settings/security", security::show)
    .middleware(RequirePassword::default());
```

<!-- `RequirePassword` sends guests to the login page. If a signed-in user hasn't confirmed their password in the last three hours, Laravel redirects them to the handler marked `#[laravel::auth::page(confirm_password)]`. Requests expecting JSON receive a `423` response instead. -->
`RequirePassword`는 비로그인 사용자를 로그인 페이지로 보냅니다. 로그인한 사용자가 지난 세 시간 동안 비밀번호를 확인하지 않았다면 Laravel은 사용자를 `#[laravel::auth::page(confirm_password)]`로 표시된 핸들러로 리다이렉트합니다. JSON을 기대하는 요청에는 대신 `423` 응답을 반환합니다.

<!-- In `src/http/handlers/password.rs`, display a form with a `password` field. When the user submits it, call `confirm_password` and redirect them to the page they originally requested: -->
`src/http/handlers/password.rs`에서 `password` 필드가 있는 폼을 표시합니다. 사용자가 폼을 제출하면 `confirm_password`를 호출하고 사용자를 원래 요청한 페이지로 리다이렉트합니다:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::handlers::dashboard;
use crate::models::User;

#[laravel::auth::page(confirm_password)]
pub async fn show() -> Page {
    inertia::render("Auth/ConfirmPassword", props! {})
}

#[laravel::input]
#[validate(authenticated)]
pub struct ConfirmPassword {
    #[validate(required)]
    password: Password,
}

pub async fn confirm(
    auth: Auth<User>,
    form: Valid<ConfirmPassword>,
) -> laravel::Result<Redirect> {
    auth.confirm_password(&form.password).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

<!-- If the password is incorrect, Laravel returns a validation error on `password`; otherwise, it remembers the confirmation in the session. To require confirmation more often than the default three hours, pass a duration such as `RequirePassword::within(15.minutes())`. -->
비밀번호가 올바르지 않으면 Laravel은 `password`에 대한 유효성 검증 오류를 반환하고, 올바르면 확인 사실을 세션에 저장합니다. 기본값인 세 시간보다 더 자주 확인하도록 하려면 `RequirePassword::within(15.minutes())`과 같이 기간을 전달합니다.

<!-- If the confirmation expires while a user is filling out a form, `Redirect::intended` sends them back to the form when the browser includes a `Referer` from your site, or falls back to the route you provide. Laravel doesn't replay the original form submission, so the user will need to submit the form again. -->
사용자가 폼을 작성하는 동안 확인이 만료되면, 브라우저가 사이트의 `Referer`를 포함한 경우 `Redirect::intended`는 사용자를 폼으로 돌려보내고, 그렇지 않으면 지정한 라우트로 보냅니다. Laravel은 원래 폼 제출을 다시 실행하지 않으므로 사용자가 폼을 다시 제출해야 합니다.

<!-- In a test, chain `password_confirmed` onto `acting_as` to visit a protected route without submitting the confirmation form first: -->
테스트에서 확인 폼을 먼저 제출하지 않고 보호된 라우트에 접근하려면 `acting_as`에 `password_confirmed`를 체이닝합니다:

```rust
app.get("/settings/security")
    .acting_as(&user)
    .password_confirmed()
    .await
    .assert_ok();
```

<a name="changing-a-password"></a>
<!-- ## Changing a password -->
## Changing a password

<!-- To change the logged-in user's password, call `update_password`. It hashes the password, stores the hash, and keeps the current device logged in. Ask for the current password too, so someone who finds the user's laptop unlocked can't take over the account: -->
로그인 중인 사용자의 비밀번호를 변경하려면 `update_password`를 호출하세요. 비밀번호를 해시해 저장하고 현재 기기의 로그인을 유지합니다. 잠금이 해제된 노트북을 발견한 사람이 계정을 탈취할 수 없도록 현재 비밀번호도 요청하세요.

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
비밀번호를 변경하면 공격자가 사용 중인 것을 포함하여 다른 모든 세션과 "로그인 상태 유지" 쿠키에서 사용자가 로그아웃됩니다. 이는 저장된 해시가 변경될 때마다 발생하며, 다른 방식으로 저장하는 경우(예: 콘솔 명령에서)에도 마찬가지입니다.

<a name="request-guards"></a>
<!-- ## Stateless authentication -->
## Stateless authentication

<!-- For most mobile apps and integrations, [personal access tokens](api-authentication.md) are all you need. If your application already issues its own credentials, you may implement `RequestGuard` on a [service](container.md). Its `user` method inspects the incoming `Request` and returns the matching user, or `None` if the request cannot be authenticated. -->
대부분의 모바일 앱과 통합에는 [personal access tokens](api-authentication.md)만 있으면 됩니다. 애플리케이션에서 이미 자체 자격 증명을 발급한다면 [service](container.md)에 `RequestGuard`를 구현할 수 있습니다. 이 서비스의 `user` 메서드는 들어오는 `Request`를 검사하고 일치하는 사용자를 반환하거나, 요청을 인증할 수 없으면 `None`을 반환합니다.

<!-- Store a hash of each API token rather than the plaintext token so a database leak does not expose live credentials. Suppose your `users` table has an `api_token` column holding a SHA-256 hash computed with the [`sha2`](https://docs.rs/sha2) and [`hex`](https://docs.rs/hex) crates, installed with `cargo add sha2 hex`. This guard, in `src/http/guards.rs`, reads the bearer token from the `Authorization: Bearer` header: -->
데이터베이스 유출 시 유효한 자격 증명이 노출되지 않도록 API 토큰은 평문 대신 해시를 저장하세요. `cargo add sha2 hex`로 설치한 [`sha2`](https://docs.rs/sha2)와 [`hex`](https://docs.rs/hex) 크레이트로 계산한 SHA-256 해시를 `users` 테이블의 `api_token` 컬럼에 저장한다고 가정하겠습니다. `src/http/guards.rs`의 다음 가드는 `Authorization: Bearer` 헤더에서 Bearer 토큰을 읽습니다.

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

    async fn user(&self, request: &mut Request) -> laravel::Result<Option<User>> {
        let Some(token) = request.bearer_token() else {
            return Ok(None);
        };

        let hash = hex::encode(Sha256::digest(token));

        User::first_where(User::api_token.eq(hash)).await
    }
}
```

<!-- To protect routes with the guard, use `Authenticate::via`, which runs the guard for each request: -->
가드로 라우트를 보호하려면 요청마다 가드를 실행하는 `Authenticate::via`를 사용하세요.

```rust
use laravel::auth::Authenticate;

route.middleware(Authenticate::via::<ApiTokens>()).group(|route| {
    route.get("/me", users::me);
});
```

<!-- If the guard returns `Ok(None)`, Laravel tries any fallback guards. By default, guests receive a `401` response for JSON requests or a redirect to the login page for browser requests. To send a bearer challenge instead, return `Err(laravel::abort(401).with_header("WWW-Authenticate", "Bearer"))`. An error stops authentication even if the route allows guests or has another guard. -->
가드가 `Ok(None)`을 반환하면 Laravel은 대체 가드를 차례로 시도합니다. 기본적으로 비인증 사용자는 JSON 요청에 대해 `401` 응답을 받고, 브라우저 요청의 경우 로그인 페이지로 리디렉션됩니다. 대신 Bearer 챌린지를 보내려면 `Err(laravel::abort(401).with_header("WWW-Authenticate", "Bearer"))`를 반환합니다. 오류가 발생하면 라우트가 비인증 사용자를 허용하거나 다른 가드가 있더라도 인증이 중단됩니다.

<!-- If your guard verifies additional credential data, such as an API key record or token claims, you may attach it to the request with `request.extensions_mut().insert(...)` before returning `Ok(Some(user))` so handlers and later middleware can read it. Only attach data after you authenticate the user, since a fallback guard may authenticate someone else. -->
가드가 API 키 레코드나 토큰 클레임과 같은 추가 자격 증명 데이터를 검증하는 경우, 핸들러와 이후 미들웨어가 해당 데이터를 읽을 수 있도록 `Ok(Some(user))`를 반환하기 전에 `request.extensions_mut().insert(...)`를 사용해 요청에 첨부할 수 있습니다. 폴백 가드가 다른 사용자를 인증할 수 있으므로 사용자를 인증한 후에만 데이터를 첨부해야 합니다.

<!-- Once the guard authenticates the request, `Authenticated<User>`, `Auth<User>`, and `request.user()` resolve to that user: -->
가드가 요청을 인증하면 `Authenticated<User>`, `Auth<User>`, `request.user()`는 해당 사용자로 해석됩니다:

```rust
use laravel::prelude::*;

pub async fn me(Authenticated(user): Authenticated<User>) -> Json<User> {
    Json(user)
}
```

<!-- A request guard works without a session. When a custom guard authenticates a stateless request, `login`, `attempt`, `logout`, `logout_current_device`, and `update_password` return a server error. Laravel's built-in [personal access tokens](api-authentication.md) also let users change their password without a session. -->
요청 가드는 세션 없이 작동합니다. 커스텀 가드가 상태 비저장 요청을 인증하면 `login`, `attempt`, `logout`, `logout_current_device`, `update_password`는 서버 오류를 반환합니다. Laravel에 내장된 [personal access tokens](api-authentication.md)을 사용하면 세션 없이도 비밀번호를 변경할 수 있습니다.

<a name="fallback-guards"></a>
<!-- ### Fallback guards -->
### Fallback guards

<!-- To accept more than one request guard on the same route, chain `.or::<G>()`. Laravel tries the guards in order and uses the first user found: -->
같은 라우트에서 둘 이상의 요청 가드를 허용하려면 `.or::<G>()`를 체이닝합니다. Laravel은 가드를 순서대로 시도하고 처음 찾은 사용자를 사용합니다:

```rust
route
    .get("/items", items::index)
    .middleware(Authenticate::via::<ApiTokens>().or::<DeviceTokens>());
```

<!-- To fall back to the session guard when no request guard matches, chain `.or_session()`. Because session fallback reads the session, use it on routes that have one, such as routes in the `web` group or `api` routes with `EncryptCookies` and `StartSession`. Note that on `web` routes, `PreventRequestForgery` runs before route middleware, so state-changing (`POST`, `PUT`, `PATCH`, `DELETE`) requests from non-browser token clients need CSRF handling or a separate stateless `api` route: -->
일치하는 요청 가드가 없을 때 세션 가드로 대체하려면 `.or_session()`을 체이닝합니다. 세션 대체는 세션을 읽으므로 `web` 그룹의 라우트나 `EncryptCookies` 및 `StartSession`이 있는 `api` 라우트처럼 세션이 있는 라우트에서 사용합니다. `web` 라우트에서는 `PreventRequestForgery`가 라우트 미들웨어보다 먼저 실행되므로, 브라우저가 아닌 토큰 클라이언트에서 보내는 상태 변경 요청(`POST`, `PUT`, `PATCH`, `DELETE`)에는 CSRF 처리 또는 별도의 상태 비저장 `api` 라우트가 필요합니다:

```rust
route
    .get("/me", users::me)
    .middleware(Authenticate::via::<ApiTokens>().or_session());
```

<a name="optional-authentication"></a>
<!-- ### Optional authentication -->
### Optional authentication

<!-- To allow guests through on a public route that tailors its response when a credential is present, chain `.optional()`. On stateless routes, `Option<Authenticated<User>>` extracts `None` and `Auth<User>::user()` returns `Ok(None)` for guests instead of failing for lack of a session. Without `.or_session()`, `.optional()` ignores session cookies even on `web` routes; chain `.or_session().optional()` (in either order) to try the request guard, then the session guard, and still allow guests: -->
자격 증명이 있을 때 응답을 맞춤화하는 공개 라우트에서 비인증 사용자의 접근을 허용하려면 `.optional()`을 체이닝합니다. 상태 비저장 라우트에서 `Option<Authenticated<User>>`는 `None`을 추출하고, `Auth<User>::user()`는 세션이 없어 실패하는 대신 비인증 사용자에게 `Ok(None)`을 반환합니다. `.or_session()`이 없으면 `.optional()`은 `web` 라우트에서도 세션 쿠키를 무시합니다. 요청 가드를 먼저 시도하고 이어서 세션 가드를 시도하면서 비인증 사용자도 허용하려면 `.or_session().optional()`을 체이닝합니다(순서는 관계없습니다):

```rust
// Bearer token or guest (stateless API route)...
route
    .get("/posts", posts::index)
    .middleware(Authenticate::via::<ApiTokens>().optional());

// Bearer token, browser session, or guest (web route)...
route
    .get("/feed", feed::index)
    .middleware(Authenticate::via::<ApiTokens>().or_session().optional());
```

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- You may want to record when a user logs in or notify them when they reset their password. Laravel provides the following [events](events.md) in `laravel::auth::events`. For events that carry a user, replace `U` with your user type, such as `LoggedIn<User>`: -->
사용자가 로그인한 시점을 기록하거나 비밀번호를 재설정할 때 사용자에게 알림을 보내고 싶을 수 있습니다. Laravel은 `laravel::auth::events`에서 다음 [events](events.md)를 제공합니다. 사용자를 포함하는 이벤트에서는 `U`를 애플리케이션의 사용자 타입으로 바꿉니다. 예를 들면 `LoggedIn<User>`와 같습니다:

<!--
| Event | Dispatched when |
| --- | --- |
| `AttemptingLogin` | `attempt` is about to check the credentials. |
| `CredentialsValidated<U>` | `attempt` or `validate` finds the credentials valid, before the user is logged in. |
| `CurrentDeviceLoggedOut<U>` | `logout_current_device` logs a user out, or a session stops logging its user in because they changed their password elsewhere. |
| `EmailVerified<U>` | `EmailVerification::verify` verifies a previously unverified address. |
| `LoggedIn<U>` | `login` or `attempt` logs a user in, or a "remember me" cookie logs them back in. |
| `LoggedOut<U>` | `logout` logs a user out. |
| `LoginFailed<U>` | `attempt` fails because the credentials are wrong. |
| `LoginThrottled` | A password check exceeds the login limit. |
| `OtherDevicesLoggedOut<U>` | `logout_other_devices` or `update_password` signs the user out on other devices. |
| `PasswordReset<U>` | `Passwords::reset` resets a password using a valid token. |
| `PasswordResetLinkSent<U>` | Laravel queues the reset email or your custom sender succeeds. |
| `PasswordUpdated<U>` | `update_password` changes the password. |
| `RecoveryCodesGenerated<U>` | Laravel generates recovery codes during setup or replaces the set. |
| `RecoveryCodeUsed<U>` | A recovery code completes a login. `remaining` tells you how many codes are left. |
| `Registered<U>` | Your registration handler dispatches this event after creating an account. |
| `TwoFactorChallenged<U>` | A login requires a second factor. |
| `TwoFactorDisabled<U>` | The user removes their authenticator. |
| `TwoFactorEnabled<U>` | The user confirms two-factor setup. |
| `TwoFactorFailed<U>` | Laravel rejects an invalid or already used code during login. |
| `TwoFactorThrottled<U>` | The user exceeds the code attempt limit during login or setup. |
| `UserAuthenticated<U>` | A request loads its user from a session or personal access token, or `login` or `attempt` logs a user in. |
-->
| 이벤트 | 디스패치 시점 |
| --- | --- |
| `AttemptingLogin` | `attempt`이 자격 증명을 확인하기 직전. |
| `CredentialsValidated<U>` | `attempt` 또는 `validate`가 자격 증명이 유효함을 확인한 후, 사용자가 로그인하기 전. |
| `CurrentDeviceLoggedOut<U>` | `logout_current_device`이 사용자를 로그아웃시키거나, 사용자가 다른 곳에서 비밀번호를 변경하여 세션이 해당 사용자의 로그인을 중단할 때. |
| `EmailVerified<U>` | `EmailVerification::verify`가 이전에 확인되지 않은 주소를 확인할 때. |
| `LoggedIn<U>` | `login` 또는 `attempt`가 사용자를 로그인시키거나, "remember me" 쿠키가 사용자를 다시 로그인시킬 때. |
| `LoggedOut<U>` | `logout`이 사용자를 로그아웃시킬 때. |
| `LoginFailed<U>` | 자격 증명이 잘못되어 `attempt`이 실패할 때. |
| `LoginThrottled` | 비밀번호 확인이 로그인 제한을 초과할 때. |
| `OtherDevicesLoggedOut<U>` | `logout_other_devices` 또는 `update_password`가 다른 기기에서 사용자를 로그아웃시킬 때. |
| `PasswordReset<U>` | `Passwords::reset`이 유효한 토큰을 사용하여 비밀번호를 재설정할 때. |
| `PasswordResetLinkSent<U>` | Laravel이 재설정 이메일을 큐에 넣거나 커스텀 발신자가 성공할 때. |
| `PasswordUpdated<U>` | `update_password`가 비밀번호를 변경할 때. |
| `RecoveryCodesGenerated<U>` | Laravel이 설정 중에 복구 코드를 생성하거나 코드 세트를 교체할 때. |
| `RecoveryCodeUsed<U>` | 복구 코드로 로그인을 완료할 때. `remaining`은 남은 코드 수를 알려줍니다. |
| `Registered<U>` | 등록 핸들러가 계정을 생성한 후 이 이벤트를 디스패치할 때. |
| `TwoFactorChallenged<U>` | 로그인에 두 번째 인증 요소가 필요할 때. |
| `TwoFactorDisabled<U>` | 사용자가 인증기를 제거할 때. |
| `TwoFactorEnabled<U>` | 사용자가 2단계 인증 설정을 확인할 때. |
| `TwoFactorFailed<U>` | Laravel이 로그인 중에 유효하지 않거나 이미 사용된 코드를 거부할 때. |
| `TwoFactorThrottled<U>` | 사용자가 로그인 또는 설정 중에 코드 시도 제한을 초과할 때. |
| `UserAuthenticated<U>` | 요청이 세션 또는 개인 액세스 토큰에서 사용자를 불러오거나, `login` 또는 `attempt`가 사용자를 로그인시킬 때. |

<!-- For example, if you've added a `last_login_at` column to your `users` table and `User` model, you may define a [listener](events.md#defining-listeners) in `src/listeners/` to update it each time a user logs in: -->
예를 들어 `users` 테이블과 `User` 모델에 `last_login_at` 컬럼을 추가했다면, 사용자가 로그인할 때마다 이를 업데이트하도록 `src/listeners/`에 [listener](events.md#defining-listeners)를 정의할 수 있습니다:

```rust
use laravel::auth::events::LoggedIn;
use laravel::event::{Event, listener};
use laravel::model::update;

use crate::models::User;

#[listener]
pub async fn record_last_login(event: Event<LoggedIn<User>>) -> laravel::Result<()> {
    let mut user = event.user.clone();

    update!(user { last_login_at: laravel::now() }).await?;

    Ok(())
}
```

<a name="dispatching-the-registered-event"></a>
<!-- ### Dispatching the `Registered` event -->
### Dispatching the `Registered` event

<!-- Your application decides when a user has registered. In your [sign-up handler](#logging-in-a-user-you-already-have), dispatch `Registered` after creating the user and before calling `login`. Unlike events Laravel dispatches during authentication, errors from listeners on events you [dispatch yourself](events.md) are returned to your handler: -->
사용자 등록 시점은 애플리케이션에서 결정합니다. [sign-up handler](#logging-in-a-user-you-already-have)에서 사용자를 생성한 후 `login`을 호출하기 전에 `Registered` 이벤트를 디스패치합니다. Laravel이 인증 중에 디스패치하는 이벤트와 달리, 직접 디스패치하는 이벤트([dispatch yourself](events.md))의 리스너에서 발생한 오류는 핸들러로 반환됩니다:

```rust
use laravel::auth::events::Registered;

laravel::event::dispatch(Registered { user: user.clone() }).await?;
```

<a name="event-payloads-and-listener-behavior"></a>
<!-- ### Event payloads and listener behavior -->
### Event payloads and listener behavior

<!-- For login and security audit listeners, several events carry additional fields alongside the user: -->
로그인 및 보안 감사 리스너를 위해 여러 이벤트는 사용자와 함께 추가 필드를 전달합니다:

<!--
- `LoggedIn` includes `event.remember`, which is `true` both when a user checks "remember me" at login and when a remember cookie signs them back in. To tell those cases apart, check [`via_remember`](#remembering-users) on the request. When a user has [two-factor authentication](two-factor-authentication.md) enabled, `CredentialsValidated` fires after their password matches, so wait for `LoggedIn` before recording a completed sign-in.
- `AttemptingLogin`, `LoginFailed`, and `LoginThrottled` include `event.login` (the email address or username submitted, never the password). `LoginFailed` also includes `event.user` (`None` if no matching user was found), and a throttled attempt fires `LoginThrottled` with `event.ip` and `event.retry_after` instead of `AttemptingLogin` and `LoginFailed`.
- `TwoFactorThrottled` includes `event.user` and `event.retry_after`, which tells you how long the user must wait before trying again. Laravel doesn't check the code or dispatch `TwoFactorFailed` when it throttles an attempt.
-->
- `LoggedIn`에는 `event.remember`가 포함됩니다. 사용자가 로그인할 때 "remember me"를 선택한 경우와 로그인 유지 쿠키로 다시 로그인한 경우 모두 이 값은 `true`입니다. 두 경우를 구분하려면 요청에서 [`via_remember`](#remembering-users)를 확인합니다. 사용자가 [two-factor authentication](two-factor-authentication.md)을 활성화한 경우 비밀번호가 일치한 후 `CredentialsValidated`가 발생하므로, 로그인이 완료되었다고 기록하기 전에 `LoggedIn`을 기다립니다.
- `AttemptingLogin`, `LoginFailed`, `LoginThrottled`에는 `event.login`이 포함됩니다. 이 필드는 제출된 이메일 주소 또는 사용자 이름이며 비밀번호는 포함하지 않습니다. `LoginFailed`에는 `event.user`도 포함되며, 일치하는 사용자를 찾지 못한 경우 이 값은 `None`입니다. 시도 횟수가 제한되면 `AttemptingLogin`과 `LoginFailed` 대신 `event.ip`와 `event.retry_after`을 포함한 `LoginThrottled`가 발생합니다.
- `TwoFactorThrottled`에는 `event.user`과 `event.retry_after`가 포함됩니다. 후자는 사용자가 다시 시도하기 전에 얼마나 기다려야 하는지 나타냅니다. Laravel은 시도 횟수를 제한할 때 코드를 확인하거나 `TwoFactorFailed`를 디스패치하지 않습니다.

<!-- Laravel [reports](errors.md#reporting-errors) listener errors without interrupting authentication, even when listeners run [after a transaction commits](events.md#database-transactions), and discards pending events if the transaction rolls back. Authenticating a user with a [request guard](#request-guards) or `acting_as` in a test doesn't dispatch login events. -->
Laravel은 리스너가 트랜잭션 커밋 후에 실행되는 경우([after a transaction commits](events.md#database-transactions))에도 인증을 중단하지 않고 리스너 오류를 보고하며([reports](errors.md#reporting-errors)), 트랜잭션이 롤백되면 대기 중인 이벤트를 폐기합니다. 테스트에서 [request guard](#request-guards) 또는 `acting_as`로 사용자를 인증하면 로그인 이벤트가 디스패치되지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To send a test request as a logged-in user, use `acting_as`: -->
로그인한 사용자로 테스트 요청을 보내려면 `acting_as`를 사용하세요.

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
`acting_as`는 [request guard](#request-guards)로 보호되는 라우트에서도 가드를 실행하지 않고 동작합니다.

<!-- To test logging in itself, create a user with a factory and post their credentials to your login route: -->
로그인 자체를 테스트하려면 팩토리로 사용자를 생성하고 로그인 라우트에 자격 증명을 제출하세요.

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
`assert_authenticated`는 사용자가 세션에 로그인되어 있는지 확인하고, `assert_authenticated_as(&user)`는 어떤 사용자가 로그인되어 있는지 확인하며, `assert_guest`는 인증된 사용자가 없는지 확인합니다(예: 잘못된 비밀번호를 제출한 후). `with_cookies_from(&response)`를 전달하면 응답의 세션 쿠키가 다음 요청으로 전달됩니다.

<!-- To test a route protected by [`RequirePassword`](#password-confirmation) without submitting the confirmation form first, chain `password_confirmed` onto `acting_as`: -->
먼저 확인 양식을 제출하지 않고 [`RequirePassword`](#password-confirmation)로 보호된 라우트를 테스트하려면 `acting_as`에 `password_confirmed`를 체이닝합니다:

```rust
#[laravel::test]
async fn users_can_view_security_settings(
    app: Application,
) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/settings/security")
        .acting_as(&user)
        .password_confirmed()
        .await
        .assert_ok();

    Ok(())
}
```
