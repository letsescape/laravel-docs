<!-- # Authentication -->
# Authentication

<!--
- [Introduction](#introduction)
- [Setting up](#setting-up)
    - [Your user type](#your-user-type)
    - [Registering the session guard](#registering-a-guard)
    - [Marking pages](#marking-pages)
- [Logging users in](#logging-users-in)
    - [Attempting a login](#attempting-a-login)
    - [Remembering users](#remembering-users)
    - [Logging in a user you already have](#logging-in-a-user-you-already-have)
    - [Handling a failed login yourself](#handling-a-failed-login-yourself)
- [Retrieving the logged-in user](#retrieving-the-logged-in-user)
- [Protecting routes](#protecting-routes)
    - [Redirecting guests](#redirecting-guests)
    - [Pages for guests only](#pages-for-guests-only)
- [Logging out](#logging-out)
    - [Logging out other devices](#logging-out-other-devices)
- [Changing a password](#changing-a-password)
- [Choosing who can log in](#writing-your-own-provider)
- [Authenticating requests without a session](#request-guards)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Setting up](#setting-up)
    - [Your user type](#your-user-type)
    - [Registering the session guard](#registering-a-guard)
    - [Marking pages](#marking-pages)
- [Logging users in](#logging-users-in)
    - [Attempting a login](#attempting-a-login)
    - [Remembering users](#remembering-users)
    - [Logging in a user you already have](#logging-in-a-user-you-already-have)
    - [Handling a failed login yourself](#handling-a-failed-login-yourself)
- [Retrieving the logged-in user](#retrieving-the-logged-in-user)
- [Protecting routes](#protecting-routes)
    - [Redirecting guests](#redirecting-guests)
    - [Pages for guests only](#pages-for-guests-only)
- [Logging out](#logging-out)
    - [Logging out other devices](#logging-out-other-devices)
- [Changing a password](#changing-a-password)
- [Choosing who can log in](#writing-your-own-provider)
- [Authenticating requests without a session](#request-guards)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most web applications let their users log in, and keep some pages, such as a dashboard or account settings, for logged-in users. Laravel checks passwords, keeps users logged in with the [session](session.md) and a "remember me" cookie, [resets forgotten passwords](passwords.md), and [verifies email addresses](verification.md). Your application provides the pages and forms. To let users log in with Google, GitHub, or Microsoft, see [Social login](social-login.md). -->
대부분의 웹 애플리케이션은 사용자가 로그인할 수 있도록 하고, 대시보드나 계정 설정 같은 일부 페이지는 로그인한 사용자만 이용할 수 있도록 합니다. Laravel은 비밀번호를 확인하고, [session](session.md)과 "로그인 상태 유지" 쿠키로 사용자의 로그인 상태를 유지하며, [resets forgotten passwords](passwords.md) 및 [verifies email addresses](verification.md) 기능을 제공합니다. 페이지와 폼은 애플리케이션에서 제공합니다. 사용자가 Google, GitHub 또는 Microsoft로 로그인할 수 있도록 하려면 [Social login](social-login.md)을 참고하세요.

<!-- Laravel finds the user for each request with a guard and a provider. The guard reads who sent the request, and the provider loads that user, usually from your `users` table. The session guard reads the session, so it works on routes in the `web` group. For API clients that send a token instead, you write a [request guard](#request-guards). -->
Laravel은 가드와 프로바이더를 사용해 각 요청의 사용자를 찾습니다. 가드는 누가 요청을 보냈는지 읽어 들이고, 프로바이더는 보통 `users` 테이블에서 해당 사용자를 불러옵니다. 세션 가드는 세션을 읽으므로 `web` 그룹의 라우트에서 작동합니다. 대신 토큰을 보내는 API 클라이언트의 경우 [request guard](#request-guards)를 작성합니다.

<!-- Once you know who the user is, [authorization](authorization.md) decides what they may do. -->
사용자가 누구인지 확인되면 [authorization](authorization.md)에서 해당 사용자가 무엇을 할 수 있는지 결정합니다.

<a name="setting-up"></a>
<!-- ## Setting up -->
## Setting up

<!-- The skeleton already sets up authentication, with a `User` model, a migration for the `users` table, and the session guard. The sections below explain each one, in case you need to change them, such as to log users in by username. -->
스켈레톤에는 `User` 모델, `users` 테이블용 마이그레이션, 세션 가드를 통해 인증이 이미 설정되어 있습니다. 아래 섹션에서는 사용자 이름으로 로그인하도록 하는 등 설정을 변경해야 할 경우를 위해 각각을 설명합니다.

<a name="your-user-type"></a>
<!-- ### Your user type -->
### Your user type

<!-- Your user is a [model](models.md) that derives `Authenticatable`. The derive reads the user's ID, password hash, and remember token from the `id`, `password`, and `remember_token` fields. The skeleton's `User`, in `src/models/user.rs`, looks like this: -->
사용자는 `Authenticatable`을 derive하는 [model](models.md)입니다. derive는 `id`, `password`, `remember_token` 필드에서 사용자의 ID, 비밀번호 해시, 로그인 상태 유지 토큰을 읽습니다. 스켈레톤의 `src/models/user.rs`에 있는 `User`는 다음과 같습니다:

```rust
use laravel::auth::{Authenticatable, RememberToken};
use laravel::hash::PasswordHash;
use laravel::model::model;
use laravel::time::Timestamp;

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: i64,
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

<!-- Neither `PasswordHash` nor `RememberToken` implements `Serialize`, so `User` compiles only once you skip both fields. That way, the hash and the token never reach a page or a JSON response. -->
`PasswordHash`과 `RememberToken`은 모두 `Serialize`를 구현하지 않으므로, 두 필드를 모두 건너뛰도록 해야만 `User`가 컴파일됩니다. 이렇게 하면 해시와 토큰이 페이지나 JSON 응답에 절대 전달되지 않습니다.

<!-- Users log in with their email address. To log them in by another column, such as a username, mark its field with `#[auth(username)]`. -->
사용자는 이메일 주소로 로그인합니다. 사용자 이름 등 다른 열로 로그인하도록 하려면 해당 필드에 `#[auth(username)]`를 지정하세요.

<!-- The `users` table needs a `password` column and a nullable `remember_token` column. The skeleton's migration creates them: -->
`users` 테이블에는 `password` 열과 null을 허용하는 `remember_token` 열이 필요합니다. 스켈레톤의 마이그레이션이 이 열들을 생성합니다:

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
<a name="your-user-provider"></a>
<!-- ### Registering the session guard -->
### Registering the session guard

<!-- The session guard keeps the logged-in user's ID in the session, and asks a provider for the user on each request. When your users are a model, the provider is `model::Users`, which finds them with the model's queries. Register the guard with it in `src/app.rs`: -->
세션 가드는 로그인한 사용자의 ID를 세션에 저장하고, 요청마다 프로바이더에 사용자를 요청합니다. 사용자가 모델인 경우 프로바이더는 `model::Users`이며, 모델의 쿼리로 사용자를 찾습니다. `src/app.rs`에서 이 프로바이더로 가드를 등록하세요:

```rust
use laravel::model;

use crate::models::User;

Application::configure()
    .with_auth(|auth, _| {
        auth.session::<model::Users<User>>();
    })
```

<!-- `model::Users` looks up the user by the email address they log in with. To stop some users from logging in, such as suspended accounts, write a [provider of your own](#writing-your-own-provider) instead. -->
`model::Users`는 사용자가 로그인할 때 사용하는 이메일 주소로 사용자를 조회합니다. 정지된 계정 등 일부 사용자의 로그인을 막으려면 대신 [provider of your own](#writing-your-own-provider)를 작성하세요.

<!-- An application has one session guard, for one user type. For roles, such as administrators, store the role on your `User` and check it in a [policy](authorization.md). -->
애플리케이션에는 하나의 사용자 유형을 위한 세션 가드가 하나 있습니다. 관리자와 같은 역할은 `User`에 저장하고 [policy](authorization.md)에서 확인하세요.

<a name="marking-pages"></a>
<!-- ### Marking pages -->
### Marking pages

<!-- Laravel needs to know where a few of your pages are. When a guest visits a protected page, it redirects them to your login page, and its password reset emails link to your reset form. Mark the handler for each of these pages with `#[laravel::auth::page(..)]`: -->
Laravel은 몇몇 페이지의 위치를 알아야 합니다. 게스트가 보호된 페이지에 방문하면 로그인 페이지로 리디렉션하고, 비밀번호 재설정 이메일에는 재설정 폼으로 연결되는 링크를 포함합니다. 각 페이지의 핸들러에 `#[laravel::auth::page(..)]`를 지정하세요:

```rust
use laravel::inertia::{self, props};

#[laravel::auth::page(login)]
pub async fn show_login() -> laravel::Result<inertia::Response> {
    inertia::render("auth/Login", props! {})
}
```

<!-- The attribute doesn't change the handler, so you route it and link to it as usual. Mark only the pages your application has: -->
이 속성은 핸들러를 변경하지 않으므로 평소처럼 라우트를 설정하고 링크를 연결하면 됩니다. 애플리케이션에 있는 페이지에만 지정하세요:

<!--
| Attribute | Page | Who sends users there |
| --- | --- | --- |
| `#[laravel::auth::page(login)]` | The login page | [`Authenticate`](#redirecting-guests), for guests |
| `#[laravel::auth::page(home)]` | The logged-in user's home, such as a dashboard | [`RedirectIfAuthenticated`](#pages-for-guests-only), for logged-in users |
| `#[laravel::auth::page(reset_password)]` | The form that sets a new password | The link in [password reset emails](passwords.md#sending-reset-links) |
| `#[laravel::auth::page(verification_notice)]` | The page that asks the user to verify their email | [`EnsureEmailIsVerified`](verification.md#requiring-a-verified-email), for users who haven't |
| `#[laravel::auth::page(verify_email)]` | The handler that verifies the email | The link in [verification emails](verification.md#sending-verification-links) |
-->
| 속성 | 페이지 | 사용자를 해당 페이지로 보내는 주체 |
| --- | --- | --- |
| `#[laravel::auth::page(login)]` | 로그인 페이지 | 게스트의 경우 [`Authenticate`](#redirecting-guests) |
| `#[laravel::auth::page(home)]` | 대시보드와 같은 로그인한 사용자의 홈 | [`RedirectIfAuthenticated`](#pages-for-guests-only), 로그인한 사용자의 경우 |
| `#[laravel::auth::page(reset_password)]` | 새 비밀번호를 설정하는 양식 | [password reset emails](passwords.md#sending-reset-links)의 링크 |
| `#[laravel::auth::page(verification_notice)]` | 사용자에게 이메일 인증을 요청하는 페이지 | 이메일을 인증하지 않은 사용자를 보내는 [`EnsureEmailIsVerified`](verification.md#requiring-a-verified-email) |
| `#[laravel::auth::page(verify_email)]` | 이메일을 확인하는 핸들러 | [verification emails](verification.md#sending-verification-links)에 있는 링크 |

<!-- Route every page you mark. If a marked handler has no route, or its route lacks a parameter that its links need, the application refuses to serve requests with an error that names the attribute. Console commands such as `migrate` still run. -->
표시한 모든 페이지에 라우트를 지정하세요. 표시한 핸들러에 라우트가 없거나 라우트에 링크에 필요한 매개변수가 없으면, 애플리케이션은 해당 속성의 이름을 명시하는 오류를 내고 요청 처리를 거부합니다. `migrate` 같은 콘솔 명령은 계속 실행됩니다.

<a name="logging-users-in"></a>
<!-- ## Logging users in -->
## Logging users in

<!-- Users log in through a form on your login page. The handler that the form posts to checks the user's email and password, then stores the user in the session, so your handlers can retrieve them on later requests. -->
사용자는 로그인 페이지의 폼을 통해 로그인합니다. 폼이 POST 요청을 보내는 핸들러는 사용자의 이메일과 비밀번호를 확인한 다음 사용자를 세션에 저장하므로, 이후 요청에서 핸들러가 사용자를 가져올 수 있습니다.

<a name="attempting-a-login"></a>
<!-- ### Attempting a login -->
### Attempting a login

<!-- In that handler, take `Auth<User>` as an argument and call `attempt` with the email and password from the form. It finds the user, checks the password, and logs them in: -->
해당 핸들러에서 `Auth<User>`을 인수로 받고, 폼의 이메일과 비밀번호로 `attempt`을 호출하세요. 이 메서드는 사용자를 찾고 비밀번호를 확인한 다음 로그인시킵니다:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(anyone)]
pub struct Login {
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
    #[serde(default)]
    remember: bool,
}

pub async fn login(auth: Auth<User>, Valid(form): Valid<Login>) -> laravel::Result<Redirect> {
    auth.attempt(&form.email, &form.password).remember(form.remember).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

<!-- When the email or password is wrong, `attempt` returns a [validation](validation.md) error. The browser goes back to the form with "These credentials do not match our records." on the `email` field, and a JSON client gets a `422`. If `User` marks a field `#[auth(username)]`, the error goes on that field instead, so give the form field the same name. -->
이메일이나 비밀번호가 틀리면 `attempt`은 [validation](validation.md) 오류를 반환합니다. 브라우저는 `email` 필드에 "이 자격 증명은 저희 기록과 일치하지 않습니다."라는 메시지를 표시하며 폼으로 돌아가고, JSON 클라이언트는 `422`을 받습니다. `User`가 필드에 `#[auth(username)]`를 표시하면 오류가 대신 해당 필드에 표시되므로, 폼 필드에도 같은 이름을 지정하세요.

<!-- On success, `attempt` gives the session a new ID, stores the user in it, and returns the user. `Redirect::intended` sends the user to the page they tried to visit before [`Authenticate`](#redirecting-guests) sent them to log in, or else to the route you give it. -->
성공하면 `attempt`은 세션에 새 ID를 부여하고, 세션에 사용자를 저장한 다음 사용자를 반환합니다. `Redirect::intended`은 [`Authenticate`](#redirecting-guests)가 사용자를 로그인하도록 보내기 전에 방문하려던 페이지로 사용자를 보내거나, 그런 페이지가 없으면 지정한 라우트로 보냅니다.

<!-- When you raise `BCRYPT_ROUNDS`, `attempt` also replaces the user's hash with one made with the new rounds, as [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed) describes. -->
`BCRYPT_ROUNDS`을 높이면 [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed)에서 설명하는 대로 `attempt`이 사용자의 해시도 새로운 반복 횟수로 생성한 해시로 교체합니다.

<!--
> [!NOTE]
> Throttle your login route, so an attacker can't try thousands of passwords a minute. [Rate limiting](rate-limiting.md#counting-only-some-attempts) shows a login handler that allows 5 failed attempts a minute.
-->
> [!NOTE]
> 공격자가 1분에 수천 개의 비밀번호를 시도할 수 없도록 로그인 라우트의 요청 빈도를 제한하세요. [Rate limiting](rate-limiting.md#counting-only-some-attempts)에서는 1분에 5회의 실패한 시도를 허용하는 로그인 핸들러를 보여 줍니다.

<a name="remembering-users"></a>
<!-- ### Remembering users -->
### Remembering users

<!-- Many applications show a "remember me" checkbox on their login form. Pass its value to `remember`, as the handler above does. A remembered user gets an encrypted cookie that lasts 400 days. After their session ends, the cookie logs them in again on their next visit. -->
많은 애플리케이션은 로그인 폼에 "로그인 상태 유지" 체크박스를 표시합니다. 위 핸들러처럼 이 값을 `remember`에 전달하세요. 로그인 상태가 유지되는 사용자에게는 400일 동안 유효한 암호화된 쿠키가 제공됩니다. 세션이 종료된 후에는 이 쿠키가 다음 방문 시 사용자를 다시 로그인시킵니다.

<a name="logging-in-a-user-you-already-have"></a>
<!-- ### Logging in a user you already have -->
### Logging in a user you already have

<!-- To log in a user without checking a password, such as one who just signed up, pass them to `login`: -->
방금 가입한 사용자처럼 비밀번호를 확인하지 않고 사용자를 로그인시키려면 해당 사용자를 `login`에 전달하세요:

```rust
use laravel::auth::Auth;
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

pub async fn sign_up(auth: Auth<User>, Valid(form): Valid<SignUp>) -> laravel::Result<Redirect> {
    let user = create!(User { name: &form.name, email: &form.email, password: &form.password }).await?;

    auth.login(&user).await?;

    Ok(Redirect::route(dashboard::show, ()))
}
```

<!-- `create!` hashes the password for you, so the plain text never reaches your database. `login` also takes `.remember(true)`. -->
`create!`가 비밀번호를 해시 처리하므로 평문이 데이터베이스에 전달되는 일은 없습니다. `login`는 `.remember(true)`도 받습니다.

<a name="handling-a-failed-login-yourself"></a>
<!-- ### Handling a failed login yourself -->
### Handling a failed login yourself

<!-- `attempt` calls `validate`, then `login`. To decide what a failed login does, call them yourself. `validate` returns the user whose email and password match, without logging them in, or `None`. -->
`attempt`는 `validate`를 호출한 다음 `login`를 호출합니다. 로그인 실패 시 수행할 동작을 직접 결정하려면 이들을 직접 호출하세요. `validate`는 이메일과 비밀번호가 일치하는 사용자를 로그인시키지 않고 반환하거나, `None`를 반환합니다.

<!-- Say your `users` table has a nullable `suspended_at` column. This handler, for the `Login` form [above](#attempting-a-login), logs failed attempts and tells suspended users why they can't log in: -->
`users` 테이블에 null을 허용하는 `suspended_at` 열이 있다고 가정해 보겠습니다. [above](#attempting-a-login)의 `Login` 폼을 위한 이 핸들러는 실패한 시도를 기록하고 이용이 정지된 사용자에게 로그인할 수 없는 이유를 알려줍니다:

```rust
use laravel::auth::Auth;
use laravel::prelude::*;
use laravel::validation::{Valid, invalid};

pub async fn login(auth: Auth<User>, Valid(form): Valid<Login>) -> laravel::Result<Redirect> {
    let Some(user) = auth.validate(&form.email, &form.password).await? else {
        tracing::info!(email = form.email, "failed login");

        invalid!(email => "These credentials do not match our records.");
    };

    if user.suspended_at.is_some() {
        invalid!(email => "This account has been suspended.");
    }

    auth.login(&user).remember(form.remember).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

<a name="retrieving-the-logged-in-user"></a>
<!-- ## Retrieving the logged-in user -->
## Retrieving the logged-in user

<!-- For a page that only logged-in users see, take an `Authenticated<User>` argument. It derefs to your `User`: -->
로그인한 사용자만 볼 수 있는 페이지에서는 `Authenticated<User>` 인자를 받으세요. 이 인자는 역참조를 통해 `User`에 접근할 수 있게 합니다:

```rust
use laravel::auth::Authenticated;
use laravel::inertia::{self, props};

pub async fn show(user: Authenticated<User>) -> laravel::Result<inertia::Response> {
    inertia::render("Dashboard", props! { "name" => &user.name })
}
```

<!-- A guest gets the same response that the [`Authenticate`](#redirecting-guests) middleware gives guests, and the handler doesn't run. -->
게스트는 [`Authenticate`](#redirecting-guests) 미들웨어가 게스트에게 제공하는 것과 동일한 응답을 받으며, 핸들러는 실행되지 않습니다.

<!-- For a page that guests see too, call `user` on `Auth<User>`. It returns the logged-in user, or `None` for a guest: -->
게스트도 볼 수 있는 페이지에서는 `Auth<User>`의 `user`를 호출하세요. 로그인한 사용자를 반환하며, 게스트인 경우에는 `None`를 반환합니다:

```rust
use laravel::auth::Auth;
use laravel::inertia::{self, props};

pub async fn home(auth: Auth<User>) -> laravel::Result<inertia::Response> {
    let name = auth.user().await?.map(|user| user.name);

    inertia::render("Home", props! { "name" => name })
}
```

<!-- `Auth` also has `check`, which returns whether a user is logged in, and `id`, which returns the user's ID. `Auth` works wherever extractors do, such as in [middleware](middleware.md). -->
`Auth`에는 사용자의 로그인 여부를 반환하는 `check`와 사용자의 ID를 반환하는 `id`도 있습니다. `Auth`는 [middleware](middleware.md)에서처럼 추출기가 작동하는 모든 곳에서 작동합니다.

<!-- Where you have a `Request` but no extractors, such as in your Inertia middleware's [`share`](inertia.md#shared-data), call `request.user()` and name the user type: -->
Inertia 미들웨어의 [`share`](inertia.md#shared-data)처럼 `Request`는 있지만 추출기를 사용할 수 없는 곳에서는 `request.user()`를 호출하고 사용자 타입을 명시하세요:

```rust
async fn share(&self, request: &Request) -> laravel::Result<Props> {
    let user: Option<User> = request.user().await?;

    Ok(props! { user => user })
}
```

<!-- Laravel loads the user once per request, so `Auth`, `Authenticated`, and `request.user()` all return the same user. -->
Laravel은 요청당 한 번만 사용자를 로드하므로, `Auth`, `Authenticated`, `request.user()`는 모두 같은 사용자를 반환합니다.

<a name="protecting-routes"></a>
<!-- ## Protecting routes -->
## Protecting routes

<!-- The `Authenticate` middleware lets only logged-in users through. Attach it to a group of routes in your route file: -->
`Authenticate` 미들웨어는 로그인한 사용자만 통과시킵니다. 라우트 파일에서 라우트 그룹에 이 미들웨어를 적용하세요:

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

<!-- `Authenticate` sends a guest to the [login page](#marking-pages). If the guest was visiting a page with `GET`, the session remembers it, so `Redirect::intended` can send them there once they log in. A request that expects JSON, or an application without a login page, gets a `401` instead. -->
`Authenticate`는 비로그인 사용자를 [login page](#marking-pages)로 보냅니다. 비로그인 사용자가 `GET`로 페이지를 방문하고 있었다면 세션이 해당 페이지를 기억하므로, 로그인한 후 `Redirect::intended`가 그 페이지로 보낼 수 있습니다. JSON을 기대하는 요청이나 로그인 페이지가 없는 애플리케이션은 대신 `401`를 받습니다.

<a name="pages-for-guests-only"></a>
<!-- ### Pages for guests only -->
### Pages for guests only

<!-- The `RedirectIfAuthenticated` middleware sends logged-in users to the [home page](#marking-pages), or else to `/`. Use it for pages that only guests need, such as the login page: -->
`RedirectIfAuthenticated` 미들웨어는 로그인한 사용자를 [home page](#marking-pages)로 보내거나, 그렇지 않으면 `/`로 보냅니다. 로그인 페이지처럼 비로그인 사용자에게만 필요한 페이지에 사용하세요:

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

<!-- To log the user out, call `logout`. It removes the session's data, gives the session a new ID and CSRF token, and logs out the user's "remember me" cookies on every device: -->
사용자를 로그아웃시키려면 `logout`를 호출하세요. 세션 데이터를 삭제하고, 세션에 새 ID와 CSRF 토큰을 부여하며, 모든 기기에서 사용자의 "로그인 상태 유지" 쿠키를 로그아웃 처리합니다:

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
로그아웃 후에도 브라우저의 뒤로 가기 버튼을 누르면 로그인 중에 보았던 페이지가 표시될 수 있습니다. [Inertia](inertia.md#history-encryption)를 사용하는 경우 Inertia 미들웨어에서 방문 기록 암호화를 켜고, 위와 같이 사용자가 로그아웃할 때 `clear_history`를 호출하세요. 그러면 뒤로 가기 버튼으로 해당 페이지를 복원할 수 없습니다:

```rust
impl inertia::Middleware for HandleInertiaRequests {
    // ...

    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }
}
```

<!-- Without Inertia, leave out the `Inertia` argument and the `clear_history` call. -->
Inertia를 사용하지 않는 경우 `Inertia` 인수와 `clear_history` 호출을 생략하세요.

<a name="logging-out-other-devices"></a>
<!-- ### Logging out other devices -->
### Logging out other devices

<!-- A user who stayed logged in on a shared computer may want to log out there from their own device. To log the user out on their other devices and keep this one logged in, ask for their password and pass it to `update_password`. Hashing the same password again gives a new hash, and when the hash changes, every other session and "remember me" cookie stops working: -->
공용 컴퓨터에서 로그인 상태를 유지한 사용자는 자신의 기기에서 해당 컴퓨터를 로그아웃하고 싶을 수 있습니다. 현재 기기의 로그인 상태를 유지하면서 다른 기기에서 사용자를 로그아웃하려면 비밀번호를 요청하고 이를 `update_password`에 전달하세요. 같은 비밀번호를 다시 해싱하면 새 해시가 생성되며, 해시가 변경되면 다른 모든 세션과 "로그인 상태 유지" 쿠키가 더 이상 작동하지 않습니다:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(authenticated)]
pub struct LogoutOtherDevices {
    #[validate(required, current_password)]
    password: Password,
}

pub async fn logout_other_devices(auth: Auth<User>, Valid(form): Valid<LogoutOtherDevices>) -> laravel::Result<Redirect> {
    auth.update_password(&form.password).await?;

    Ok(Redirect::back().with("status", "You're logged out on your other devices."))
}
```

<!-- The [`current_password`](validation.md#current-password) rule rejects the form when the field doesn't match the logged-in user's password. -->
[`current_password`](validation.md#current-password) 규칙은 필드 값이 로그인한 사용자의 비밀번호와 일치하지 않으면 폼을 거부합니다.

<a name="passwords"></a>
<a name="changing-a-password"></a>
<!-- ## Changing a password -->
## Changing a password

<!-- To change the logged-in user's password, call `update_password`. It hashes the password, stores the hash, and keeps the current device logged in. Ask for the current password too, so someone who finds the user's laptop unlocked can't take over the account: -->
로그인한 사용자의 비밀번호를 변경하려면 `update_password`를 호출하세요. 이 메서드는 비밀번호를 해싱하고 해시를 저장하며 현재 기기의 로그인 상태를 유지합니다. 잠금이 해제된 사용자의 노트북을 발견한 사람이 계정을 탈취할 수 없도록 현재 비밀번호도 요청하세요:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(authenticated)]
pub struct UpdatePassword {
    #[validate(required, current_password)]
    current_password: Password,
    #[validate(required, min_length = 8, confirmed)]
    password: Password,
}

pub async fn update(auth: Auth<User>, Valid(form): Valid<UpdatePassword>) -> laravel::Result<Redirect> {
    auth.update_password(&form.password).await?;

    Ok(Redirect::back().with("status", "Password updated."))
}
```

<!-- Changing a password logs the user out of every other session and "remember me" cookie, including any an attacker is using. This happens whenever the stored hash changes, even when you store it another way, such as from a console command. -->
비밀번호를 변경하면 공격자가 사용 중인 것을 포함하여 다른 모든 세션과 "로그인 상태 유지" 쿠키에서 사용자가 로그아웃됩니다. 이는 저장된 해시가 변경될 때마다 발생하며, 콘솔 명령 등 다른 방법으로 해시를 저장하는 경우에도 마찬가지입니다.

<!-- Declare password fields as `laravel::hash::Password`, not `String`. A `Password` keeps the plain text out of your logs, and fails validation on the field when a password is too long to hash, as [Hashing](hashing.md#password-length) describes. -->
비밀번호 필드는 `String`이 아닌 `laravel::hash::Password`로 선언하세요. `Password`는 평문이 로그에 남지 않도록 하며, [Hashing](hashing.md#password-length)에서 설명하는 것처럼 비밀번호가 너무 길어 해싱할 수 없으면 해당 필드의 유효성 검사를 실패로 처리합니다.

<a name="writing-your-own-provider"></a>
<!-- ## Choosing who can log in -->
## Choosing who can log in

<!-- To stop some users from logging in, such as suspended accounts, implement `UserProvider` for a [service](container.md) of your own, and register the session guard with it. -->
정지된 계정 등 일부 사용자의 로그인을 막으려면 직접 만든 [service](container.md)에 `UserProvider`를 구현하고, 이를 사용하도록 세션 가드를 등록하세요.

<!-- The provider has two queries. `find_for_login` finds the user who logs in with an email. `find` loads the logged-in user on every later request, from the ID in the session or the "remember me" cookie. Leave a user out of `find_for_login` to keep them from logging in. Leave them out of `find` too, to log them out if they're already logged in. -->
프로바이더에는 두 가지 쿼리가 있습니다. `find_for_login`는 이메일로 로그인하는 사용자를 찾습니다. `find`는 이후의 모든 요청에서 세션 또는 "로그인 상태 유지" 쿠키의 ID를 사용해 로그인한 사용자를 불러옵니다. 사용자가 로그인하지 못하게 하려면 `find_for_login`에서 해당 사용자를 제외하세요. 이미 로그인한 경우 로그아웃시키려면 `find`에서도 해당 사용자를 제외하세요.

<!-- Say your `users` table has a nullable `suspended_at` column. This provider, in `src/models/users.rs`, leaves suspended users out of both queries: -->
`users` 테이블에 null을 허용하는 `suspended_at` 열이 있다고 가정해 보겠습니다. `src/models/users.rs`에 있는 이 프로바이더는 두 쿼리 모두에서 정지된 사용자를 제외합니다:

```rust
use laravel::auth::UserProvider;
use laravel::container::Service;
use laravel::hash::PasswordHash;
use laravel::model::update;

use crate::models::User;

#[derive(Service)]
pub struct Users;

impl UserProvider for Users {
    type User = User;

    async fn find(&self, id: &i64) -> laravel::Result<Option<User>> {
        User::first_where(User::id.eq(id) & User::suspended_at.is_null()).await
    }

    async fn find_for_login(&self, email: &str) -> laravel::Result<Option<User>> {
        User::first_where(User::email.eq(email) & User::suspended_at.is_null()).await
    }

    async fn update_password(&self, user: &User, password: &PasswordHash) -> laravel::Result<()> {
        let mut user = user.clone();

        update!(user { password }).await
    }

    async fn update_remember_token(&self, user: &User, token: &str) -> laravel::Result<()> {
        let mut user = user.clone();

        update!(user { remember_token: token }).quietly().await
    }
}
```

<!-- `update_remember_token` updates the user `quietly`, so logging in and out doesn't dispatch your model's `Updated` event. Then register the provider in `src/app.rs` in place of `model::Users`: -->
`update_remember_token`은 사용자를 `quietly` 업데이트하므로 로그인과 로그아웃 시 모델의 `Updated` 이벤트가 발생하지 않습니다. 그런 다음 `src/app.rs`에서 `model::Users` 대신 이 프로바이더를 등록하세요:

```rust
.with_auth(|auth, _| {
    auth.session::<Users>();
})
```

<!-- If your users [verify their email](verification.md#setting-up-verification), the provider also implements `mark_email_as_verified`, which sets `email_verified_at`: -->
사용자가 [verify their email](verification.md#setting-up-verification)하는 경우, 프로바이더는 `email_verified_at`을 설정하는 `mark_email_as_verified`도 구현합니다:

```rust
async fn mark_email_as_verified(&self, user: &User) -> laravel::Result<()> {
    let mut user = user.clone();

    update!(user { email_verified_at: laravel::now() }).await
}
```

<a name="request-guards"></a>
<!-- ## Authenticating requests without a session -->
## Authenticating requests without a session

<!-- An API client, such as a mobile app or another server, sends a token with each request instead of a session cookie. To authenticate those requests, implement `RequestGuard` for a [service](container.md). Its `user` method returns the user that the request's token belongs to, or `None`. -->
모바일 앱이나 다른 서버와 같은 API 클라이언트는 세션 쿠키 대신 각 요청에 토큰을 보냅니다. 이러한 요청을 인증하려면 [service](container.md)에 대해 `RequestGuard`을 구현하세요. 이 서비스의 `user` 메서드는 요청의 토큰이 속한 사용자 또는 `None`을 반환합니다.

<!-- Store a hash of each token, not the token itself, so a leaked database doesn't leak working tokens. Say your `users` table has an `api_token` column that holds the token's SHA-256 hash, which you compute with the [`sha2`](https://docs.rs/sha2) and [`hex`](https://docs.rs/hex) crates. Add them with `cargo add sha2 hex`. This guard, in `src/http/guards.rs`, reads the token from the `Authorization: Bearer` header: -->
데이터베이스가 유출되어도 사용 가능한 토큰이 유출되지 않도록 토큰 자체가 아닌 각 토큰의 해시를 저장하세요. `users` 테이블에 토큰의 SHA-256 해시를 저장하는 `api_token` 열이 있고, 이 해시는 [`sha2`](https://docs.rs/sha2) 및 [`hex`](https://docs.rs/hex) 크레이트로 계산한다고 가정해 보겠습니다. `cargo add sha2 hex`로 이 크레이트들을 추가하세요. `src/http/guards.rs`에 있는 이 가드는 `Authorization: Bearer` 헤더에서 토큰을 읽습니다:

```rust
use laravel::auth::RequestGuard;
use laravel::container::Service;
use laravel::prelude::*;
use sha2::{Digest, Sha256};

use crate::models::User;

#[derive(Service)]
pub struct ApiTokens;

impl RequestGuard for ApiTokens {
    type User = User;

    async fn user(&self, request: &Request) -> laravel::Result<Option<User>> {
        let Some(token) = request.bearer_token() else {
            return Ok(None);
        };

        let hash = hex::encode(Sha256::digest(token));

        User::first_where(User::api_token.eq(hash)).await
    }
}
```

<!-- To protect routes with the guard, use `Authenticate::via`, which runs the guard for each request: -->
가드로 라우트를 보호하려면 각 요청에 대해 가드를 실행하는 `Authenticate::via`을 사용하세요:

```rust
use laravel::auth::Authenticate;

route.middleware(Authenticate::via::<ApiTokens>()).group(|route| {
    route.get("/me", users::me);
});
```

<!-- If the guard returns `None`, the request gets what `Authenticate` gives a guest: a `401` for a request that expects JSON, or else a redirect to the login page. Otherwise, `Authenticated<User>`, `Auth<User>`, and `request.user()` return the guard's user in your handlers: -->
가드가 `None`을 반환하면 요청은 `Authenticate`이 게스트에게 제공하는 응답을 받습니다. JSON을 기대하는 요청에는 `401`을 반환하고, 그 외에는 로그인 페이지로 리디렉션합니다. 그렇지 않으면 핸들러에서 `Authenticated<User>`, `Auth<User>`, `request.user()`이 가드의 사용자를 반환합니다:

```rust
use laravel::auth::Authenticated;
use laravel::prelude::*;

pub async fn me(Authenticated(user): Authenticated<User>) -> Json<User> {
    Json(user)
}
```

<!-- A request guard needs no session, so it works on routes in the `api` group. Because there's no session there, `login`, `attempt`, `logout`, and `update_password` return a server error on those routes. -->
요청 가드는 세션이 필요하지 않으므로 `api` 그룹의 라우트에서 작동합니다. 이 그룹에는 세션이 없으므로 `login`, `attempt`, `logout`, `update_password`은 해당 라우트에서 서버 오류를 반환합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To send a test request as a logged-in user, use `acting_as`: -->
로그인한 사용자로 테스트 요청을 보내려면 `acting_as`을 사용하세요:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_dashboard_greets_the_user(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    app.get("/dashboard")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_see("Hello, Taylor");

    Ok(())
}
```

<!-- `acting_as` works on routes that a [request guard](#request-guards) protects too, without running the guard. -->
`acting_as`는 가드를 실행하지 않고도 [request guard](#request-guards)가 보호하는 라우트에서도 작동합니다.

<!-- To test logging in itself, create a user with a password, which `create!` hashes, and post to your login route: -->
로그인 자체를 테스트하려면 비밀번호가 있는 사용자를 생성하고 로그인 라우트로 POST 요청을 보내세요. 이때 `create!`가 비밀번호를 해시합니다:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_log_in(app: Application) -> laravel::Result<()> {
    create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    let response = app
        .post("/login")
        .form([("email", "taylor@laravel.com"), ("password", "password")])
        .await;

    response.assert_redirect_to("/dashboard");

    app.get("/dashboard").with_cookies_from(&response).await.assert_ok();

    Ok(())
}
```

<!-- `with_cookies_from` sends the response's cookies, and with them the session, on the next request. -->
`with_cookies_from`는 다음 요청에 응답의 쿠키와 함께 세션을 전송합니다.
