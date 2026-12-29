<!-- # Authentication -->
# Authentication

- [Introduction](#introduction)
- [Setting up](#setting-up)
    - [Your user type](#your-user-type)
    - [The session middleware](#the-session-middleware)
    - [Finding users yourself](#finding-users-yourself)
    - [Naming pages](#naming-pages)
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
- [Stateless authentication](#stateless-authentication)
    - [Fallback guards](#fallback-guards)
    - [Optional authentication](#optional-authentication)
- [Events](#events)
    - [Dispatching the `Registered` event](#dispatching-the-registered-event)
    - [Event payloads and listener behavior](#event-payloads-and-listener-behavior)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel includes session-based authentication for checking passwords, keeping users logged in with the [session](session.md) and a "remember me" cookie, [resetting forgotten passwords](passwords.md), and [verifying email addresses](verification.md). Your application provides the pages and forms. If you'd like users to log in with Google, GitHub, or Microsoft, check out the [social login guide](social-login.md). -->
Laravel은 비밀번호 확인, [session](session.md)과 "자동 로그인" 쿠키를 통한 로그인 유지, [resetting forgotten passwords](passwords.md), [verifying email addresses](verification.md)를 위한 세션 기반 인증을 제공합니다. 페이지와 폼은 애플리케이션에서 만듭니다. 사용자가 Google, GitHub, Microsoft로 로그인하게 하려면 [social login guide](social-login.md)를 확인하세요.

<!-- Authentication works through a "guard" and a "user provider". The guard identifies the user for each incoming request, while the provider loads that user from storage, typically your `users` table. The `auth.Session` middleware uses a cookie on `web` routes. On `api` routes, you may [issue personal access tokens or share your frontend's session](api-authentication.md). -->
인증은 "가드"와 "사용자 프로바이더"를 통해 작동합니다. 가드는 들어오는 각 요청의 사용자를 식별하고, 프로바이더는 스토리지에서 해당 사용자를 불러옵니다. 일반적으로 `users` 테이블에서 불러옵니다. `auth.Session` 미들웨어는 `web` 라우트에서 쿠키를 사용합니다. `api` 라우트에서는 개인 액세스 토큰을 발급하거나 프런트엔드의 세션을 공유할 수 있습니다([issue personal access tokens or share your frontend's session](api-authentication.md)).

<!-- Once authentication determines who the user is, [authorization](authorization.md) decides which actions they may perform. -->
인증으로 사용자를 식별한 후에는 [authorization](authorization.md)으로 사용자가 수행할 수 있는 동작을 결정합니다.

<a name="setting-up"></a>
<!-- ## Setting up -->
## Setting up

<!-- New applications include a `User` model, a migration for the `users` table, and the session middleware in `bootstrap/app.go`, while leaving the login, registration, and logout routes up to your application. The sections below walk through each piece so you can customize them (for example, logging users in by username instead of email). -->
새 애플리케이션에는 `User` 모델, `users` 테이블용 마이그레이션, `bootstrap/app.go`의 세션 미들웨어가 포함되며, 로그인, 회원 가입, 로그아웃 라우트는 애플리케이션에서 직접 구현하도록 남겨 둡니다. 아래 섹션에서는 각 구성 요소를 살펴보며 사용자 지정하는 방법을 설명합니다(예: 이메일 대신 사용자 이름으로 로그인하기).

<a name="your-user-type"></a>
<!-- ### Your user type -->
### Your user type

<!-- Your user is a [model](models.md) that implements `auth.Authenticatable`. Its methods return the user's ID, the password's [hash](hashing.md), and the remember token. The `User` model in new applications, in `models/user.go`, looks like this: -->
사용자는 `auth.Authenticatable`을 구현하는 [model](models.md)입니다. 해당 메서드는 사용자의 ID, 비밀번호의 [hash](hashing.md), 리멤버 토큰을 반환합니다. 새 애플리케이션의 `models/user.go`에 있는 `User` 모델은 다음과 같습니다:

```go
package models

import (
	"strconv"
	"time"
)

type User struct {
	ID              int64      `json:"id"`
	Name            string     `json:"name"`
	Email           string     `json:"email"`
	EmailVerifiedAt *time.Time `json:"email_verified_at"`
	Password        string     `json:"-"`
	RememberToken   *string    `json:"-"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`
}

func (u User) AuthIdentifier() string {
	return strconv.FormatInt(u.ID, 10)
}

func (u User) AuthPassword() string {
	return u.Password
}

func (u User) AuthRememberToken() string {
	if u.RememberToken == nil {
		return ""
	}

	return *u.RememberToken
}
```

<!-- The `json:"-"` tags keep the password hash and the remember token out of every page and JSON response that holds a user, so keep them when you add fields of your own. -->
`json:"-"` 태그는 사용자를 포함하는 모든 페이지와 JSON 응답에서 비밀번호 해시와 리멤버 토큰을 제외하므로, 필드를 직접 추가할 때도 이 태그를 유지하세요.

<!-- The `users` table needs a `password` column and a nullable `remember_token` column. The [migration](migrations.md) in new applications creates both: -->
`users` 테이블에는 `password` 컬럼과 널을 허용하는 `remember_token` 컬럼이 필요합니다. 새 애플리케이션의 [migration](migrations.md)이 두 컬럼을 모두 생성합니다.

```go
package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createUsersTable(ctx context.Context) error {
	return schema.Create(ctx, "users", func(table *schema.Blueprint) {
		table.ID()
		table.String("name")
		table.String("email").Unique()
		table.Timestamp("email_verified_at").Nullable()
		table.String("password")
		table.RememberToken()
		table.Timestamps()
	})
}
```

<a name="the-session-middleware"></a>
<!-- ### The session middleware -->
### The session middleware

<!-- The `auth.Session` middleware keeps the logged-in user's ID in the session, and loads the user on each request. It needs the session, so append it to the `web` group, after `StartSession`. New applications do this in `bootstrap/app.go`: -->
`auth.Session` 미들웨어는 로그인한 사용자 ID를 세션에 보관하고 요청마다 사용자를 불러옵니다. 세션이 필요하므로 `web` 그룹의 `StartSession` 뒤에 추가하세요. 새 애플리케이션은 `bootstrap/app.go`에서 이를 설정합니다.

```go
import (
	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/config"

	"app/models"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(auth.Session[models.User]{})
},
```

<!-- The type parameter names your user type. Without other settings, `auth.Session` finds users in that model's table, and users log in with their email address. To log them in by another column, like a username, set `Username`: -->
타입 매개변수는 사용자 타입을 지정합니다. 별도의 설정이 없으면 `auth.Session`는 해당 모델의 테이블에서 사용자를 찾고, 사용자는 이메일 주소로 로그인합니다. 사용자 이름과 같은 다른 열로 로그인하게 하려면 `Username`을 설정하세요:

```go
m.Web.Append(auth.Session[models.User]{Username: "username"})
```

<!-- If you need to keep specific accounts (like suspended users) out of your application, you may [find users yourself](#finding-users-yourself) or check their account status during [login](#handling-a-failed-login-yourself). -->
특정 계정(예: 정지된 사용자)이 애플리케이션에 접근하지 못하도록 해야 한다면, [find users yourself](#finding-users-yourself)하거나 [login](#handling-a-failed-login-yourself) 중에 계정 상태를 확인할 수 있습니다.

<!-- An application has one `auth.Session` middleware, for one user type. For roles such as administrators, store the role on your `User` model and check it in an [ability](authorization.md). -->
애플리케이션에는 하나의 사용자 타입을 위한 `auth.Session` 미들웨어가 하나 있습니다. 관리자와 같은 역할은 `User` 모델에 저장하고 [ability](authorization.md)에서 확인하세요.

<a name="finding-users-yourself"></a>
<!-- ### Finding users yourself -->
### Finding users yourself

<!-- Laravel finds the user who logs in, loads the logged-in user on each request, and stores new passwords with `auth.ModelUsers`, which reads and writes your user model's table. If you need to customize those queries, write a type that embeds `auth.ModelUsers` and replaces the methods you need. For example, if your `users` table has a nullable `suspended_at` column, this type in `models/users.go` excludes suspended accounts: -->
Laravel은 사용자 모델의 테이블을 읽고 쓰는 `auth.ModelUsers`를 사용하여 로그인하는 사용자를 찾고, 각 요청에서 로그인한 사용자를 불러오며, 새 비밀번호를 저장합니다. 이러한 쿼리를 사용자 지정해야 한다면, `auth.ModelUsers`를 임베딩하고 필요한 메서드를 대체하는 타입을 작성하세요. 예를 들어, `users` 테이블에 null을 허용하는 `suspended_at` 열이 있다면, `models/users.go`에 있는 다음 타입은 정지된 계정을 제외합니다:

```go
package models

import (
	"context"

	"go.laravel.com/auth"
	"go.laravel.com/model"
)

type Users struct {
	auth.ModelUsers[User]
}

func (Users) Find(ctx context.Context, id string) (*User, error) {
	user, err := model.Query[User]().WhereNull("suspended_at").Find(ctx, id)

	return &user, err
}

func (Users) FindForLogin(ctx context.Context, email string) (*User, error) {
	user, err := model.Query[User]().WhereNull("suspended_at").WhereEq("email", email).First(ctx)

	return &user, err
}

func (u Users) FindByEmail(ctx context.Context, email string) (*User, error) {
	return u.FindForLogin(ctx, email)
}
```

<!-- Then register the type in `bootstrap/app.go` with your user type as the type parameter: -->
그런 다음 사용자 타입을 타입 파라미터로 지정하여 `bootstrap/app.go`에 해당 타입을 등록합니다:

```go
Users: []laravel.UserProvider{laravel.Users[models.User](models.Users{})},
```

<!-- Laravel then uses your type everywhere it finds users: logins through `auth.Session`, routes authenticated by a [request guard](#stateless-authentication), [password resets](passwords.md), and [email verification](verification.md). A suspended user who was already logged in is logged out on their next request. -->
이후 Laravel은 사용자를 찾는 모든 곳에서 이 타입을 사용합니다. `auth.Session` 로그인, [request guard](#stateless-authentication)로 인증하는 라우트, [password resets](passwords.md), [email verification](verification.md)가 해당합니다. 이미 로그인한 정지 사용자는 다음 요청에서 로그아웃됩니다.

<!-- When a query matches no row, return its error as it is, and Laravel treats the user as missing. To turn away a user your query did find, return `auth.ErrUserNotFound`. For example, this version of `Find` checks a `Suspended` method on the model instead of a column: -->
쿼리와 일치하는 행이 없으면 해당 오류를 그대로 반환하며, Laravel은 사용자가 없는 것으로 처리합니다. 쿼리가 찾은 사용자를 거부하려면 `auth.ErrUserNotFound`를 반환합니다. 예를 들어 다음 버전의 `Find`는 컬럼 대신 모델의 `Suspended` 메서드를 확인합니다:

```go
func (Users) Find(ctx context.Context, id string) (*User, error) {
	user, err := model.Find[User](ctx, id)
	if err != nil {
		return nil, err
	}
	if user.Suspended() {
		return nil, auth.ErrUserNotFound
	}

	return &user, nil
}
```

<a name="naming-pages"></a>
<!-- ### Naming pages -->
### Naming pages

<!-- Laravel needs to know which routes serve a few core authentication pages, so it can redirect guests to your login form and build password reset and email verification links. Laravel finds each of these pages by its [route name](routing.md#named-routes), so give the routes your application has these names: -->
Laravel은 게스트를 로그인 폼으로 리다이렉트하고 비밀번호 재설정 및 이메일 인증 링크를 만들기 위해 핵심 인증 페이지를 제공하는 라우트를 알아야 합니다. 각 페이지를 [route name](routing.md#named-routes)으로 찾으므로, 애플리케이션에 있는 라우트에 다음 이름을 지정하세요.

<!--
| Route name | Page | Who sends users there |
| --- | --- | --- |
| `login` | The login page | [`Authenticate`](#redirecting-guests), for guests |
| `dashboard`, or else `home` | The logged-in user's home | [`RedirectIfAuthenticated`](#pages-for-guests-only), for logged-in users |
| `password.confirm` | The form that confirms the user's current password | [`RequirePassword`](#password-confirmation) |
| `password.reset` | The form that sets a new password | The link in [password reset emails](passwords.md#sending-reset-links) |
| `two-factor.challenge` | The form that asks for a two-factor code | [`Attempt`](#attempting-a-login) and [`LoginWithTwoFactor`](two-factor-authentication.md#challenging-users-at-login) |
| `verification.notice` | The page that asks the user to verify their email | [`RequireVerifiedEmail`](verification.md#requiring-a-verified-email) |
| `verification.verify` | The handler that verifies the email | The link in [verification emails](verification.md#sending-verification-links) |
-->
| 라우트 이름 | 페이지 | 사용자를 해당 페이지로 보내는 주체 |
| --- | --- | --- |
| `login` | 로그인 페이지 | [`Authenticate`](#redirecting-guests), 게스트의 경우 |
| `dashboard`, 또는 `home` | 로그인한 사용자의 홈 | [`RedirectIfAuthenticated`](#pages-for-guests-only), 로그인한 사용자의 경우 |
| `password.confirm` | 사용자의 현재 비밀번호를 확인하는 양식 | [`RequirePassword`](#password-confirmation) |
| `password.reset` | 새 비밀번호를 설정하는 양식 | [password reset emails](passwords.md#sending-reset-links)의 링크 |
| `two-factor.challenge` | 2단계 인증 코드를 요청하는 양식 | [`Attempt`](#attempting-a-login) 및 [`LoginWithTwoFactor`](two-factor-authentication.md#challenging-users-at-login) |
| `verification.notice` | 사용자에게 이메일 확인을 요청하는 페이지 | [`RequireVerifiedEmail`](verification.md#requiring-a-verified-email) |
| `verification.verify` | 이메일을 확인하는 핸들러 | [verification emails](verification.md#sending-verification-links)의 링크 |

<!-- For example, this route in `routes/web.go` names your login page: -->
예를 들어 `routes/web.go`의 다음 라우트는 로그인 페이지의 이름을 지정합니다.

```go
route.Get("/login", sessions.Create).Name("login")
```

<!-- You don't need to name every page, only the ones your application has. For example, leave out `verification.notice` and `verification.verify` if your users don't verify their email. The links in Laravel's emails fill some parameters of their routes, so the `password.reset` route needs a `{token}` parameter, and the `verification.verify` route needs `{id}` and `{hash}`. -->
모든 페이지에 이름을 지정할 필요는 없으며, 애플리케이션에 있는 페이지만 지정하면 됩니다. 예를 들어 사용자가 이메일을 인증하지 않는다면 `verification.notice`와 `verification.verify`는 생략하세요. Laravel 이메일의 링크는 라우트의 일부 파라미터를 채우므로 `password.reset` 라우트에는 `{token}` 파라미터가, `verification.verify` 라우트에는 `{id}`와 `{hash}`가 필요합니다.

<a name="logging-users-in"></a>
<!-- ## Logging users in -->
## Logging users in

<!-- Users log in through a form on your login page. The handler that the form posts to checks the user's email and password, then stores the user in the session, so your handlers can retrieve them on later requests. -->
사용자는 로그인 페이지의 폼으로 로그인합니다. 폼이 POST 요청을 보내는 핸들러는 이메일과 비밀번호를 확인한 다음 사용자를 세션에 저장합니다. 이후 요청의 핸들러에서 해당 사용자를 조회할 수 있습니다.

<a name="attempting-a-login"></a>
<!-- ### Attempting a login -->
### Attempting a login

<!-- In that handler, validate the form and pass the email and password to `auth.Attempt`. It finds the user, checks the password, and logs them in: -->
해당 핸들러에서 폼의 유효성을 검증하고 이메일과 비밀번호를 `auth.Attempt`에 전달하세요. 사용자를 찾고 비밀번호를 확인한 다음 로그인합니다.

```go
package sessions

import (
	"go.laravel.com/auth"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type Login struct {
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
	Remember bool   `json:"remember"`
}

func (f *Login) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Login]()
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Attempt(r, form.Email, form.Password, form.Remember); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntendedRoute("dashboard")
}
```

<!-- When the email or password is wrong, `Attempt` returns a [validation](validation.md) error. The browser goes back to the form with "These credentials do not match our records." on the `email` field, and a JSON client gets a `422`. If you set `Username` on `auth.Session`, the error goes on that field instead, so give the form field the same name. -->
이메일이나 비밀번호가 잘못되면 `Attempt`는 [validation](validation.md) 오류를 반환합니다. 브라우저는 `email` 필드에 "These credentials do not match our records."라는 오류와 함께 폼으로 돌아가며, JSON 클라이언트는 `422`를 받습니다. `auth.Session`에 `Username`을 설정했다면 해당 필드에 오류가 표시되므로 폼 필드에도 같은 이름을 지정하세요.

<!-- If your login page also has a registration form, validate the login form with `r.ValidateIn[Login]("login")` instead of `r.Validate`. The credentials error then goes in the `login` error bag with the form's other errors, so a view reads it with `{{error "email" "login"}}`. To learn more, check out the validation guide's section on [pages with several forms](validation.md#pages-with-several-forms). -->
로그인 페이지에 가입 폼도 있다면 `r.Validate` 대신 `r.ValidateIn[Login]("login")`으로 로그인 폼의 유효성을 검증하세요. 그러면 자격 증명 오류가 폼의 다른 오류와 함께 `login` 오류 백에 들어가므로, 뷰에서 `{{error "email" "login"}}`으로 읽을 수 있습니다. 자세한 내용은 유효성 검증 가이드의 [pages with several forms](validation.md#pages-with-several-forms)를 확인하세요.

<!-- On success, `Attempt` gives the session a new ID and stores the user in it. `auth.RedirectIntendedRoute` sends the user to the page they tried to visit before [`Authenticate`](#redirecting-guests) sent them to log in, or else to the named route you give it (`auth.RedirectIntended` falls back to a path string instead). -->
성공하면 `Attempt`는 세션에 새 ID를 부여하고 사용자를 저장합니다. `auth.RedirectIntendedRoute`는 [`Authenticate`](#redirecting-guests)가 로그인으로 보내기 전에 사용자가 방문하려던 페이지로 이동시킵니다. 해당 페이지가 없으면 지정한 이름의 라우트로 이동합니다(`auth.RedirectIntended`는 대신 경로 문자열을 대체 목적지로 사용합니다).

<!-- Laravel hashes passwords with bcrypt by default, and also supports Argon2i and Argon2id. When you switch `HASH_DRIVER` or raise your hashing cost settings, `Attempt` hashes the user's password again with the new configuration the next time they log in, as [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed) describes. -->
Laravel은 기본적으로 bcrypt로 비밀번호를 해시하며, Argon2i와 Argon2id도 지원합니다. [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed)에 설명된 대로, `HASH_DRIVER`를 변경하거나 해싱 비용 설정을 높이면 `Attempt`는 사용자가 다음에 로그인할 때 새 설정으로 비밀번호를 다시 해시합니다.

<a name="throttling-login-attempts"></a>
<!-- ### Throttling login attempts -->
### Throttling login attempts

<!-- To slow down password guessing, `auth.Attempt` and `auth.Validate` allow five attempts per minute for each login from the same [client network](middleware.md#trusting-proxies). Laravel counts attempts by IPv4 address or IPv6 `/64` network. To change the limit on your login form, call `auth.AttemptThrottled`: -->
비밀번호 추측을 늦추기 위해 `auth.Attempt`와 `auth.Validate`는 동일한 [client network](middleware.md#trusting-proxies)에서 각 로그인에 대해 분당 다섯 번의 시도를 허용합니다. Laravel은 IPv4 주소 또는 IPv6 `/64` 네트워크별로 시도 횟수를 집계합니다. 로그인 폼의 제한을 변경하려면 `auth.AttemptThrottled`를 호출합니다:

```go
package sessions

import (
	"go.laravel.com/auth"
	"go.laravel.com/rate"
	"go.laravel.com/web"
)

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Login]()
	if err != nil {
		return web.Fail(err)
	}

	err = auth.AttemptThrottled(
		r,
		form.Email,
		form.Password,
		form.Remember,
		rate.PerMinute(3),
	)
	if err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntendedRoute("dashboard")
}
```

<!-- Laravel counts each attempt before checking the password and clears the count when the password matches. Once the user reaches the limit, Laravel sends them back to the form with a message on the login field telling them how many seconds to wait. JSON clients receive the same message with a `429` status. In this example, the user gets one attempt back every 20 seconds. -->
Laravel은 비밀번호를 확인하기 전에 각 시도를 집계하고, 비밀번호가 일치하면 집계 횟수를 초기화합니다. 사용자가 제한에 도달하면 Laravel은 몇 초를 기다려야 하는지 알려주는 메시지를 로그인 필드에 표시하고 사용자를 폼으로 돌려보냅니다. JSON 클라이언트는 `429` 상태와 함께 동일한 메시지를 받습니다. 이 예제에서는 사용자에게 20초마다 한 번의 시도 기회가 다시 주어집니다.

<!-- The limit ignores case, accents, and surrounding whitespace in the email address or username. If you run several servers, use a [shared cache](rate-limiting.md#cache-configuration) so they all enforce the same limit. -->
이 제한은 이메일 주소나 사용자 이름의 대소문자, 악센트, 앞뒤 공백을 구분하지 않습니다. 여러 서버를 운영하는 경우 모두 동일한 제한을 적용하도록 [shared cache](rate-limiting.md#cache-configuration)를 사용합니다.

<!-- If the user has enabled [two-factor authentication](two-factor-authentication.md), Laravel redirects them to your challenge page before signing them in using the same login handler. Two-factor codes have their own rate limit, so starting a new login doesn't give an attacker additional guesses. -->
사용자가 [two-factor authentication](two-factor-authentication.md)을 활성화한 경우 Laravel은 동일한 로그인 핸들러를 사용해 로그인시키기 전에 사용자를 챌린지 페이지로 리디렉션합니다. 2단계 인증 코드에는 별도의 요청 횟수 제한이 있으므로, 새 로그인을 시작해도 공격자에게 추가 추측 기회가 주어지지 않습니다.

<a name="remembering-users"></a>
<!-- ### Remembering users -->
### Remembering users

<!-- Many applications show a "remember me" checkbox on their login form. Pass the checkbox's value to `Attempt` as its last argument: -->
많은 애플리케이션은 로그인 폼에 "자동 로그인" 체크박스를 표시합니다. 체크박스 값을 `Attempt`의 마지막 인수로 전달하세요.

```go
if err := auth.Attempt(r, form.Email, form.Password, form.Remember); err != nil {
	return web.Fail(err)
}
```

<!-- A remembered user gets an encrypted cookie, `remember_web`, that lasts 400 days. After their session expires, the cookie logs them in again on their next visit. -->
자동 로그인을 설정한 사용자에게는 400일간 유효한 암호화된 `remember_web` 쿠키가 발급됩니다. 세션이 만료되면 다음 방문 시 쿠키로 다시 로그인합니다.

<!-- To check whether the remember cookie signed the user in on this request, call `auth.ViaRemember`. Once the browser uses the new session, `auth.ViaRemember` returns `false` even if the browser still sends the cookie: -->
이번 요청에서 로그인 유지 쿠키로 사용자가 로그인했는지 확인하려면 `auth.ViaRemember`을 호출합니다. 브라우저가 새 세션을 사용하기 시작하면, 쿠키를 계속 보내더라도 `auth.ViaRemember`은 `false`를 반환합니다:

```go
if auth.ViaRemember(r) {
	// The remember cookie signed the user in...
}
```

<!-- If your application needs remembered logins to expire sooner, set `RememberFor` on `auth.Session` in `bootstrap/app.go`: -->
애플리케이션에서 유지된 로그인의 만료 기간을 더 짧게 설정해야 한다면 `bootstrap/app.go`의 `auth.Session`에 `RememberFor`을 설정합니다:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(auth.Session[models.User]{RememberFor: 30 * 24 * time.Hour})
},
```

<a name="logging-in-a-user-you-already-have"></a>
<!-- ### Logging in a user you already have -->
### Logging in a user you already have

<!-- If you've just registered a user, you may want to sign them in right away. Pass the user to `auth.Login` to sign them in without asking for a password or a two-factor code. The last argument says whether to remember them. For example, a registration handler may dispatch the [`Registered` event](#events) after creating the account, then log the new user in: -->
사용자를 방금 등록했다면 바로 로그인시키고 싶을 수 있습니다. `auth.Login`에 사용자를 전달하면 비밀번호나 2단계 인증 코드를 요청하지 않고 로그인시킬 수 있습니다. 마지막 인수는 사용자의 로그인 상태를 기억할지 여부를 지정합니다. 예를 들어 등록 핸들러는 계정을 생성한 후 [`Registered` event](#events)를 디스패치하고 새 사용자를 로그인시킬 수 있습니다:

```go
package registrations

import (
	"go.laravel.com/auth"
	"go.laravel.com/event"
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type SignUp struct {
	Name     string `json:"name"`
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
}

func (f *SignUp) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Email, rule.Required, rule.Email, model.Unique[models.User]()),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[SignUp]()
	if err != nil {
		return web.Fail(err)
	}

	hashed, err := hash.Make(r, form.Password)
	if err != nil {
		return web.Fail(err)
	}

	user := models.User{Name: form.Name, Email: form.Email, Password: hashed}
	if err := model.Create(r, &user); err != nil {
		return web.Fail(err)
	}

	if err := event.Dispatch(r, auth.Registered[models.User]{User: user}); err != nil {
		return web.Fail(err)
	}

	if err := auth.Login(r, &user, false); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("dashboard")
}
```

<!-- [Hash](hashing.md) the password before you store it, so the plain text never reaches your database. The `hash.Password` rule fails validation for a password too long to hash, so the user sees an error on the password field instead of an error page. -->
일반 텍스트가 데이터베이스에 저장되지 않도록 저장 전에 비밀번호를 [Hash](hashing.md)하세요. `hash.Password` 규칙은 해싱하기에 너무 긴 비밀번호의 유효성 검증을 실패시킵니다. 따라서 사용자는 오류 페이지 대신 비밀번호 필드에서 오류를 확인합니다.

<!-- On PostgreSQL and SQLite, text comparisons are case-sensitive, so `Taylor@example.com` and `taylor@example.com` don't match during sign-up or login. Adding `transform:"lowercase"` normalizes the email address before `model.Unique` and `auth.Attempt` run. To learn more, check out the validation guide's section on [transforming input fields](validation.md#transforming-input-fields). -->
PostgreSQL과 SQLite는 텍스트 비교 시 대소문자를 구분하므로 가입이나 로그인 시 `Taylor@example.com`과 `taylor@example.com`이 일치하지 않습니다. `transform:"lowercase"`를 추가하면 `model.Unique`와 `auth.Attempt`가 실행되기 전에 이메일 주소를 정규화합니다. 자세한 내용은 유효성 검증 가이드의 [transforming input fields](validation.md#transforming-input-fields)를 확인하세요.

<a name="handling-a-failed-login-yourself"></a>
<!-- ### Handling a failed login yourself -->
### Handling a failed login yourself

<!-- If you want to handle a failed login yourself, call `auth.Validate` before logging the user in. `Validate` returns the matching user without signing them in. If the email and password don't match, you can check for `auth.ErrInvalidCredentials` with `errors.Is`. Only `auth.Attempt` and `auth.AttemptThrottled` dispatch the `LoginFailed` event. -->
로그인 실패를 직접 처리하려면 사용자를 로그인시키기 전에 `auth.Validate`를 호출합니다. `Validate`는 일치하는 사용자를 로그인시키지 않고 반환합니다. 이메일과 비밀번호가 일치하지 않으면 `errors.Is`로 `auth.ErrInvalidCredentials`를 확인할 수 있습니다. `auth.Attempt`와 `auth.AttemptThrottled`만 `LoginFailed` 이벤트를 디스패치합니다.

<!-- Since `auth.Login` signs the user in immediately, call `auth.LoginWithTwoFactor` to ask for a code if they've enabled [two-factor authentication](two-factor-authentication.md). -->
`auth.Login`은 사용자를 즉시 로그인시키므로, 사용자가 [two-factor authentication](two-factor-authentication.md)을 활성화했다면 `auth.LoginWithTwoFactor`을 호출하여 코드를 요청합니다.

<!-- For example, suppose your `users` table has a nullable `suspended_at` column, which your `User` holds in a `SuspendedAt *time.Time` field. This handler for the `Login` form [above](#attempting-a-login) logs failed attempts and informs suspended users why their account is locked: -->
예를 들어 `users` 테이블에 nullable `suspended_at` 컬럼이 있고, `User`가 이를 `SuspendedAt *time.Time` 필드에 보관한다고 가정해 보겠습니다. [above](#attempting-a-login)의 `Login` 폼을 처리하는 다음 핸들러는 실패한 시도를 로그에 기록하고 정지된 사용자에게 계정이 잠긴 이유를 알려줍니다:

```go
import (
	"errors"
	"log/slog"

	"go.laravel.com/auth"
	"go.laravel.com/web"

	"app/models"
)

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Login]()
	if err != nil {
		return web.Fail(err)
	}

	user, err := auth.Validate[models.User](r, form.Email, form.Password)
	if errors.Is(err, auth.ErrInvalidCredentials) {
		slog.InfoContext(r, "failed login", "email", form.Email)
	}
	if err != nil {
		return web.Fail(err)
	}
	if user.SuspendedAt != nil {
		return web.Invalid("email", "This account has been suspended.")
	}

	if err := auth.LoginWithTwoFactor(r, user, form.Remember); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}
```

<a name="retrieving-the-logged-in-user"></a>
<!-- ## Retrieving the logged-in user -->
## Retrieving the logged-in user

<!-- In a handler, call `r.User` with your user type to retrieve the logged-in user, or `nil` for a guest: -->
핸들러에서 사용자 타입으로 `r.User`를 호출하면 로그인한 사용자를 반환하고, 게스트라면 `nil`을 반환합니다.

```go
package dashboard

import (
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	user := r.User[models.User]()

	return inertia.Render("Dashboard", inertia.Props{"name": user.Name})
}
```

<!-- On a route that [`Authenticate`](#protecting-routes) protects, the user is never nil. The session middleware loads the user once, before your handler runs, so `r.User` returns no error, and every call during the request shares that one lookup. -->
[`Authenticate`](#protecting-routes)가 보호하는 라우트에서는 사용자가 nil이 되지 않습니다. 세션 미들웨어가 핸들러 실행 전에 사용자를 한 번 불러오므로 `r.User`는 오류를 반환하지 않으며, 요청 중의 모든 호출이 동일한 조회 결과를 공유합니다.

<!-- Code below the handler reads the user from its `ctx` with `auth.User`, so it doesn't need the user as an argument. On pages that guests can see too, check for nil: -->
핸들러 하위의 코드는 `auth.User`로 `ctx`에서 사용자를 읽으므로, 사용자를 인수로 받을 필요가 없습니다. 게스트도 볼 수 있는 페이지에서는 nil인지 확인하세요.

```go
package dashboard

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
)

func greeting(ctx context.Context) string {
	if user := auth.User[models.User](ctx); user != nil {
		return "Welcome back, " + user.Name
	}

	return "Welcome"
}
```

<!-- A handler would call `greeting(r)`. The same call works in a [listener](events.md), where `auth.User` returns the user who dispatched the event. New applications wrap `auth.User` in `models.CurrentUser`, in `models/user.go`, so code that reads the user doesn't repeat the type in brackets: -->
핸들러에서는 `greeting(r)`을 호출합니다. [listener](events.md)에서도 같은 호출이 동작하며, 여기서 `auth.User`는 이벤트를 디스패치한 사용자를 반환합니다. 새 애플리케이션은 `models/user.go`의 `models.CurrentUser`로 `auth.User`를 감쌉니다. 따라서 사용자를 읽는 코드에서 대괄호의 타입을 반복할 필요가 없습니다.

```go
func CurrentUser(ctx context.Context) *User {
	return auth.User[User](ctx)
}
```

<!-- When you only need to know whether someone is logged in, without the user, call `auth.Check`. `auth.ID` returns the logged-in user's ID as text, or `""` for a guest: -->
사용자 객체 없이 로그인 여부만 필요하면 `auth.Check`를 호출하세요. `auth.ID`는 로그인한 사용자 ID를 텍스트로 반환하고, 게스트라면 `""`를 반환합니다.

```go
if auth.Check(r) {
	// The user is logged in...
}

if id := auth.ID(r); id != "" {
	// ...
}
```

<!-- Both take the context too, so they work in [middleware](middleware.md) and in the code your handlers call. -->
둘 다 컨텍스트도 받으므로 [middleware](middleware.md)와 핸들러가 호출하는 코드에서도 작동합니다.

<!-- Your pages' layout usually shows the user too, like in a navigation bar. You may share the logged-in user with every Inertia page from the `share` function in `bootstrap/app.go`, as the `auth.user` prop, so each handler doesn't pass it in. To learn more, check out the Inertia guide's section on [shared data](inertia.md#shared-data). In a [view](templates.md), the `user` function returns the logged-in user, as the templates guide's section on [users and abilities](templates.md#users-and-abilities) describes. -->
페이지 레이아웃에서도 보통 탐색 모음 등에 사용자를 표시합니다. `bootstrap/app.go`의 `share` 함수에서 로그인한 사용자를 `auth.user` prop으로 모든 Inertia 페이지에 공유하면 각 핸들러에서 전달할 필요가 없습니다. 자세한 내용은 Inertia 가이드의 [shared data](inertia.md#shared-data) 섹션을 참고하세요. [view](templates.md)에서는 템플릿 가이드의 [users and abilities](templates.md#users-and-abilities) 섹션에 설명된 대로 `user` 함수가 로그인한 사용자를 반환합니다.

<!-- A [queued job](queues.md), a command, and a scheduled task have no logged-in user, so `auth.User` panics there. Give a job the user it acts for in a [model field](queues.md#models-in-jobs) instead. If the job runs code that reads the logged-in user from its context, like a listener that records who published a post, log the user in with `auth.WithUser`. It returns a copy of the context in which the user is logged in, so `auth.User`, `auth.Check`, and `auth.Authorize` work as they do in a request: -->
[queued job](queues.md), 명령, 예약된 작업에는 로그인한 사용자가 없으므로 여기서 `auth.User`을 호출하면 패닉이 발생합니다. 대신 잡이 대신 작업을 수행할 사용자를 [model field](queues.md#models-in-jobs)로 전달하세요. 게시물을 게시한 사용자를 기록하는 리스너처럼 잡이 컨텍스트에서 로그인한 사용자를 읽는 코드를 실행한다면 `auth.WithUser`으로 사용자를 로그인시키세요. 이 함수는 사용자가 로그인한 상태의 컨텍스트 복사본을 반환하므로 `auth.User`, `auth.Check`, `auth.Authorize`이 요청에서와 동일하게 작동합니다:

```go
package jobs

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
	"app/posts"
)

type PublishPost struct {
	Author models.User `queue:"model"`
	Post   models.Post `queue:"model"`
}

func (j PublishPost) Handle(ctx context.Context) error {
	ctx = auth.WithUser(ctx, &j.Author)

	return posts.Publish(ctx, &j.Author, &j.Post)
}
```

<!-- Here `app/posts` stands for a [package of your own](structure.md#adding-your-own-packages) that takes the author as an argument. -->
여기서 `app/posts`는 작성자를 인수로 받는 [package of your own](structure.md#adding-your-own-packages)을 나타냅니다.

<a name="protecting-routes"></a>
<!-- ## Protecting routes -->
## Protecting routes

<!-- The `auth.Authenticate` middleware lets only logged-in users through. Attach it to a group of routes in your route file: -->
`auth.Authenticate` 미들웨어는 로그인한 사용자만 통과시킵니다. 라우트 파일의 라우트 그룹에 연결하세요.

```go
package routes

import (
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/dashboard"
	"app/handlers/settings"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
		route.Get("/dashboard", dashboard.Show).Name("dashboard")
		route.Get("/settings", settings.Show)
	})
}
```

<a name="redirecting-guests"></a>
<!-- ### Redirecting guests -->
### Redirecting guests

<!-- `Authenticate` sends a guest to the route named [`login`](#naming-pages). If the guest was visiting a page with `GET`, `Authenticate` stores that page's URL in the session, so `auth.RedirectIntended` can send them there once they log in. A request that expects JSON, or an application without a `login` route, gets a `401` instead. -->
`Authenticate`는 게스트를 [`login`](#naming-pages)이라는 이름의 라우트로 보냅니다. 게스트가 `GET`으로 페이지를 방문했다면 `Authenticate`가 해당 URL을 세션에 저장하므로, 로그인 후 `auth.RedirectIntended`가 그곳으로 이동시킬 수 있습니다. JSON을 기대하는 요청이나 `login` 라우트가 없는 애플리케이션에는 대신 `401`을 반환합니다.

<!-- A handler or a form may also send a guest to the login page by failing with `auth.ErrUnauthenticated`. -->
핸들러나 폼에서 `auth.ErrUnauthenticated` 오류를 반환하여 게스트를 로그인 페이지로 보낼 수도 있습니다.

<a name="pages-for-guests-only"></a>
<!-- ### Pages for guests only -->
### Pages for guests only

<!-- The `auth.RedirectIfAuthenticated` middleware sends logged-in users to the route named `dashboard`, or else `home`, or else `/`. Use it for guest-only pages like the login page: -->
`auth.RedirectIfAuthenticated` 미들웨어는 로그인한 사용자를 이름이 `dashboard`인 라우트로 보내고, 없으면 `home`로, 그것도 없으면 `/`로 보냅니다. 로그인 페이지처럼 게스트 전용 페이지에 사용하세요:

```go
route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
	route.Get("/login", sessions.Create).Name("login")
	route.Post("/login", sessions.Store)
})
```

<a name="logging-out"></a>
<!-- ## Logging out -->
## Logging out

<!-- To log the user out, call `auth.Logout`. It removes the session's data, gives the session a new ID and CSRF token, and logs out the user's "remember me" cookies on every device: -->
사용자를 로그아웃시키려면 `auth.Logout`을 호출하세요. 세션 데이터를 제거하고 새 세션 ID와 CSRF 토큰을 부여하며, 모든 기기에서 사용자의 "자동 로그인" 쿠키를 로그아웃 처리합니다.

```go
import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/web"
)

func Destroy(r *web.Request) *web.Response {
	if err := auth.Logout(r); err != nil {
		return web.Fail(err)
	}

	inertia.ClearHistory(r)

	return web.Redirect("/")
}
```

<!-- After a logout, the browser's back button can still show pages the user saw while logged in. With [Inertia](inertia.md#history-encryption), turn on history encryption in `inertia.Middleware` in `bootstrap/app.go`, and call `inertia.ClearHistory` when the user logs out, as above. The back button then can't restore those pages: -->
로그아웃 후에도 브라우저의 뒤로 가기 버튼으로 로그인 중에 본 페이지가 표시될 수 있습니다. [Inertia](inertia.md#history-encryption)에서는 `bootstrap/app.go`의 `inertia.Middleware`에서 기록 암호화를 켜고, 위 예제처럼 로그아웃 시 `inertia.ClearHistory`를 호출하세요. 그러면 뒤로 가기 버튼으로 해당 페이지를 복원할 수 없습니다.

```go
m.Web.Append(inertia.Middleware{
	Share:          share,
	ErrorPage:      "Error",
	EncryptHistory: true,
})
```

<a name="logging-out-the-current-device"></a>
<!-- ### Logging out the current device -->
### Logging out the current device

<!-- To log the user out of the current device only, call `auth.LogoutCurrentDevice`. Like `auth.Logout`, it clears the session, gives the session a new ID and CSRF token, and removes this browser's "remember me" cookie, but the user's "remember me" cookies on their other devices keep working: -->
현재 기기에서만 사용자를 로그아웃시키려면 `auth.LogoutCurrentDevice`을 호출합니다. `auth.Logout`과 마찬가지로 세션을 초기화하고 새 세션 ID와 CSRF 토큰을 부여하며 이 브라우저의 로그인 유지 쿠키를 제거하지만, 다른 기기의 로그인 유지 쿠키는 계속 작동합니다:

```go
if err := auth.LogoutCurrentDevice(r); err != nil {
	return web.Fail(err)
}
```

<a name="logging-out-other-devices"></a>
<!-- ### Logging out other devices -->
### Logging out other devices

<!-- If a user forgets to sign out on a shared computer, they can sign out of their other sessions from the device they're using. Ask for their current password and pass it to `auth.LogoutOtherDevices`: -->
사용자가 공용 컴퓨터에서 로그아웃하는 것을 잊었다면 현재 사용 중인 기기에서 다른 세션을 로그아웃할 수 있습니다. 사용자에게 현재 비밀번호를 입력하도록 요청하고 이를 `auth.LogoutOtherDevices`에 전달합니다:

```go
import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type LogoutOtherDevices struct {
	Password string `json:"password"`
}

func (LogoutOtherDevices) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (f *LogoutOtherDevices) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Password, rule.Required))
}

func LogoutOthers(r *web.Request) *web.Response {
	form, err := r.Validate[LogoutOtherDevices]()
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.LogoutOtherDevices(r, form.Password); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "You're logged out on your other devices.")

	return web.Back()
}
```

<!-- If the password is incorrect, Laravel returns a validation error on `password`. Otherwise, Laravel invalidates the user's other sessions and "remember me" cookies. This doesn't revoke [personal access tokens](api-authentication.md). -->
비밀번호가 올바르지 않으면 Laravel은 `password`에 대한 유효성 검증 오류를 반환합니다. 그렇지 않으면 사용자의 다른 세션과 "remember me" 쿠키를 무효화합니다. 이때 [personal access tokens](api-authentication.md)는 폐기하지 않습니다.

<a name="password-confirmation"></a>
<!-- ## Password confirmation -->
## Password confirmation

<!-- While building your application, you may have sensitive actions that require the user to confirm their password before continuing, such as viewing recovery codes, updating billing settings, or deleting their account. To protect those routes, attach `auth.RequirePassword` to them in `routes/web.go`, keeping the confirmation form itself outside that group: -->
애플리케이션을 개발하다 보면 복구 코드 조회, 결제 설정 변경, 계정 삭제처럼 계속 진행하기 전에 사용자의 비밀번호 확인이 필요한 민감한 작업이 있을 수 있습니다. 이러한 라우트를 보호하려면 `routes/web.go`에서 해당 라우트에 `auth.RequirePassword`를 적용하고, 확인 폼 자체는 해당 그룹 밖에 둡니다:

```go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/confirm-password", password.Show).Name("password.confirm")
	route.Post("/confirm-password", password.Confirm).Middleware(middleware.ThrottlePerMinute(5))
})

route.Get("/settings/security", security.Show).Middleware(auth.RequirePassword{})
```

<!-- `auth.RequirePassword` sends guests to the login page. If a signed-in user hasn't confirmed their password in the last three hours, Laravel redirects them to the route named `password.confirm`. Requests expecting JSON receive a `423` response instead. -->
`auth.RequirePassword`는 게스트를 로그인 페이지로 보냅니다. 로그인한 사용자가 지난 세 시간 동안 비밀번호를 확인하지 않았다면 Laravel은 사용자를 `password.confirm`이라는 이름의 라우트로 리디렉션합니다. JSON을 기대하는 요청에는 대신 `423` 응답을 반환합니다.

<!-- In `http/handlers/password/password.go`, display a form with a `password` field. When the user submits it, call `auth.ConfirmPassword` and redirect them to the page they originally requested: -->
`http/handlers/password/password.go`에서 `password` 필드가 있는 폼을 표시합니다. 사용자가 폼을 제출하면 `auth.ConfirmPassword`를 호출하고 사용자가 원래 요청한 페이지로 리디렉션합니다:

```go
package password

import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	return inertia.Render("Auth/ConfirmPassword", inertia.Props{})
}

type ConfirmPassword struct {
	Password string `json:"password"`
}

func (ConfirmPassword) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (f *ConfirmPassword) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Password, rule.Required))
}

func Confirm(r *web.Request) *web.Response {
	form, err := r.Validate[ConfirmPassword]()
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.ConfirmPassword(r, form.Password); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntendedRoute("dashboard")
}
```

<!-- If the password is incorrect, Laravel returns a validation error on `password`; otherwise, it remembers the confirmation in the session. To require confirmation more often than the default three hours, pass a duration such as `auth.RequirePassword{Within: 15 * time.Minute}`. -->
비밀번호가 올바르지 않으면 Laravel은 `password`에 대한 유효성 검증 오류를 반환하고, 올바르면 확인 상태를 세션에 저장합니다. 기본값인 세 시간보다 더 자주 확인을 요구하려면 `auth.RequirePassword{Within: 15 * time.Minute}`과 같이 기간을 전달합니다.

<!-- If the confirmation expires while a user is filling out a form, `auth.RedirectIntended` sends them back to the form when the browser includes a `Referer` from your site, or falls back to the route you provide. Laravel doesn't replay the original form submission, so the user will need to submit the form again. -->
사용자가 폼을 작성하는 동안 확인 상태가 만료되면, 브라우저가 사이트의 `Referer`를 포함할 경우 `auth.RedirectIntended`는 사용자를 폼으로 돌려보내고, 그렇지 않으면 지정한 라우트로 보냅니다. Laravel은 원래 폼 제출을 재실행하지 않으므로 사용자가 폼을 다시 제출해야 합니다.

<!-- In a test, chain `PasswordConfirmed` onto `ActingAs` to visit a protected route without submitting the confirmation form first: -->
테스트에서 확인 폼을 먼저 제출하지 않고 보호된 라우트에 접근하려면 `ActingAs`에 `PasswordConfirmed`를 체이닝합니다:

```go
client.ActingAs(&user).PasswordConfirmed().Get("/settings/security").AssertOK()
```

<a name="changing-a-password"></a>
<!-- ## Changing a password -->
## Changing a password

<!-- To change the logged-in user's password, call `auth.UpdatePassword`. It hashes the password, stores the hash, and keeps the current device logged in. Ask for the current password too, so someone who finds the user's laptop unlocked can't take over the account: -->
로그인한 사용자의 비밀번호를 변경하려면 `auth.UpdatePassword`를 호출하세요. 비밀번호를 해싱하여 저장하고 현재 기기의 로그인을 유지합니다. 잠금 해제된 노트북을 발견한 사람이 계정을 탈취하지 못하도록 현재 비밀번호도 요청하세요.

```go
import (
	"go.laravel.com/auth"
	"go.laravel.com/hash"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type UpdatePassword struct {
	CurrentPassword string `json:"current_password"`
	Password        string `json:"password"`
}

func (UpdatePassword) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (f *UpdatePassword) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.CurrentPassword, rule.Required, auth.CurrentPassword),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdatePassword]()
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.UpdatePassword(r, form.Password); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Password updated.")

	return web.Back()
}
```

<!-- The form's [`Authorize`](validation.md#authorizing-the-request) method sends a guest to the login page before the form is validated, and `hash.Password` keeps passwords within what bcrypt [reads](hashing.md#password-length). -->
폼의 [`Authorize`](validation.md#authorizing-the-request) 메서드는 폼의 유효성을 검사하기 전에 게스트를 로그인 페이지로 보내고, `hash.Password`는 비밀번호가 bcrypt가 [reads](hashing.md#password-length) 범위 내에 있도록 유지합니다.

<!-- Changing a password logs the user out of every other session and "remember me" cookie, including any an attacker is using. This happens whenever the stored hash changes, even when you store it another way, like from a command. -->
비밀번호를 변경하면 공격자가 사용 중인 것을 포함해 다른 모든 세션과 "로그인 상태 유지" 쿠키에서 사용자가 로그아웃됩니다. 이는 명령에서 저장하는 등 다른 방식으로 저장하더라도 저장된 해시가 변경될 때마다 발생합니다.

<a name="stateless-authentication"></a>
<!-- ## Stateless authentication -->
## Stateless authentication

<!-- For most mobile apps and integrations, [personal access tokens](api-authentication.md) are all you need. If your application already issues its own credentials, you may write a request guard. A request guard is a function that inspects the incoming `*web.Request` and returns the matching user, or `auth.ErrUserNotFound` if the request cannot be authenticated. -->
대부분의 모바일 앱과 통합에는 [personal access tokens](api-authentication.md)만 있으면 됩니다. 애플리케이션이 이미 자체 자격 증명을 발급한다면 요청 가드를 작성할 수 있습니다. 요청 가드는 들어오는 `*web.Request`를 검사하여 일치하는 사용자를 반환하거나, 요청을 인증할 수 없으면 `auth.ErrUserNotFound`를 반환하는 함수입니다.

<!-- Store a hash of each API token rather than the API token itself, so a leaked database doesn't leak working tokens. A SHA-256 hash is enough for a long random token, and unlike a bcrypt hash, the database can look a row up by it. For example, say your `users` table has an `api_token` column that holds the SHA-256 hash. This guard, in `handlers/apitokens/apitokens.go`, reads the API token from the `Authorization: Bearer` header: -->
데이터베이스 유출로 유효한 토큰까지 유출되지 않도록 API 토큰 자체가 아니라 각 토큰의 해시를 저장하세요. 긴 무작위 토큰에는 SHA-256 해시로 충분하며, bcrypt 해시와 달리 데이터베이스에서 이 해시로 행을 조회할 수 있습니다. 예를 들어 `users` 테이블에 SHA-256 해시를 저장하는 `api_token` 컬럼이 있다고 가정하겠습니다. `handlers/apitokens/apitokens.go`의 다음 가드는 `Authorization: Bearer` 헤더에서 API 토큰을 읽습니다.

```go
package apitokens

import (
	"crypto/sha256"
	"encoding/hex"

	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func User(r *web.Request) (*models.User, error) {
	token := r.BearerToken()
	if token == "" {
		return nil, auth.ErrUserNotFound
	}
	sum := sha256.Sum256([]byte(token))

	user, err := model.Query[models.User]().WhereEq("api_token", hex.EncodeToString(sum[:])).First(r)

	return &user, err
}
```

<!-- To protect routes with the guard, use `auth.Via`, which runs it for each request: -->
이 가드로 라우트를 보호하려면 요청마다 가드를 실행하는 `auth.Via`를 사용하세요.

```go
func API(route *routing.Router, cfg *config.Config) {
	route.Middleware(auth.Via(apitokens.User)).Get("/me", users.Me)
}
```

<!-- If the guard finds no user, the request gets what `Authenticate` gives a guest: a `401` on an API route. Otherwise, `r.User`, `auth.Can`, and the other functions return the guard's user in your handlers: -->
가드가 사용자를 찾지 못하면 요청은 `Authenticate`가 게스트에게 반환하는 것과 같은 응답을 받습니다. API 라우트에서는 `401`입니다. 그렇지 않으면 핸들러에서 `r.User`, `auth.Can` 및 다른 함수가 가드의 사용자를 반환합니다:

```go
func Me(r *web.Request) *web.Response {
	return web.JSON(r.User[models.User]())
}
```

<!-- A request guard works without a session. When a custom guard authenticates a stateless request, `Login`, `Attempt`, `Logout`, `LogoutCurrentDevice`, and `UpdatePassword` return an error. Laravel's built-in [personal access tokens](api-authentication.md) also let users change their password without a session. -->
요청 가드는 세션 없이 작동합니다. 커스텀 가드가 상태 비저장 요청을 인증하면 `Login`, `Attempt`, `Logout`, `LogoutCurrentDevice`, `UpdatePassword`는 오류를 반환합니다. Laravel에 내장된 [personal access tokens](api-authentication.md)를 사용하면 세션 없이도 사용자가 비밀번호를 변경할 수 있습니다.

<a name="fallback-guards"></a>
<!-- ### Fallback guards -->
### Fallback guards

<!-- To accept more than one request guard on the same route, chain `.Or`. Laravel tries the guards in order and uses the first user found: -->
같은 라우트에서 둘 이상의 요청 가드를 허용하려면 `.Or`을 체이닝합니다. Laravel은 가드를 순서대로 시도하고 처음 찾은 사용자를 사용합니다.

```go
route.Middleware(auth.Via(apitokens.User).Or(devicetokens.User)).
	Get("/items", items.Index)
```

<!-- To fall back to the session guard when no request guard matches, chain `.OrSession()`. Because session fallback reads the session, use it on routes that have one, such as routes in the `web` group or `api` routes with `m.StatefulAPI` enabled. On API routes, Laravel ignores session cookies whenever the request includes an `Authorization` header. Note that on `web` routes, `ValidateCSRFToken` runs before route middleware, so state-changing (`POST`, `PUT`, `PATCH`, `DELETE`) requests from non-browser token clients need CSRF handling or a separate stateless `api` route: -->
일치하는 요청 가드가 없을 때 세션 가드로 대체하려면 `.OrSession()`을 체이닝합니다. 세션 폴백은 세션을 읽으므로 `web` 그룹의 라우트나 `m.StatefulAPI`가 활성화된 `api` 라우트처럼 세션이 있는 라우트에서 사용합니다. API 라우트에서는 요청에 `Authorization` 헤더가 포함되어 있으면 Laravel이 항상 세션 쿠키를 무시합니다. `web` 라우트에서는 `ValidateCSRFToken`이 라우트 미들웨어보다 먼저 실행되므로, 브라우저가 아닌 토큰 클라이언트에서 보내는 상태 변경 요청(`POST`, `PUT`, `PATCH`, `DELETE`)에는 CSRF 처리 또는 별도의 상태 비저장 `api` 라우트가 필요합니다:

```go
route.Middleware(auth.Via(apitokens.User).OrSession()).
	Get("/me", users.Me)
```

<a name="optional-authentication"></a>
<!-- ### Optional authentication -->
### Optional authentication

<!-- To allow guests through on a public route that tailors its response when a credential is present, chain `.Optional()`. On stateless routes, `r.User` and `auth.User` then return `nil` for guests instead of panicking for lack of authentication middleware. Without `.OrSession()`, `.Optional()` ignores session cookies even on `web` routes; chain `.OrSession().Optional()` (in either order) to try the request guard, then the session guard, and still allow guests: -->
자격 증명이 있을 때 응답을 맞춤 구성하는 공개 라우트에서 게스트도 허용하려면 `.Optional()`을 체이닝합니다. 그러면 스테이트리스 라우트에서 `r.User`과 `auth.User`는 인증 미들웨어가 없어 패닉을 일으키는 대신 게스트에 대해 `nil`을 반환합니다. `.OrSession()`이 없으면 `.Optional()`는 `web` 라우트에서도 세션 쿠키를 무시합니다. 요청 가드를 먼저 시도한 다음 세션 가드를 시도하면서도 게스트를 허용하려면 `.OrSession().Optional()`을 체이닝합니다. 순서는 어느 쪽이든 상관없습니다.

```go
// Bearer token or guest (stateless API route)...
route.Middleware(auth.Via(apitokens.User).Optional()).
	Get("/posts", posts.Index)

// Bearer token, browser session, or guest (web route)...
route.Middleware(auth.Via(apitokens.User).OrSession().Optional()).
	Get("/feed", feed.Index)
```

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- You may want to record when a user logs in or notify them when they reset their password. For example, to log each sign-in without recording every request the user makes, [register a listener](events.md#registering-listeners) for `auth.LoggedIn[models.User]` in `listeners/listeners.go`: -->
사용자의 로그인 시점을 기록하거나 사용자가 비밀번호를 재설정할 때 알림을 보내고 싶을 수 있습니다. 예를 들어 사용자의 모든 요청을 기록하지 않고 각 로그인만 기록하려면 `listeners/listeners.go`에서 `auth.LoggedIn[models.User]`에 대해 [register a listener](events.md#registering-listeners)을 수행합니다.

```go
package listeners

import (
	"context"
	"log/slog"

	laravel "go.laravel.com"
	"go.laravel.com/auth"

	"app/models"
)

var All = []laravel.Listener{
	laravel.Listen(func(ctx context.Context, e auth.LoggedIn[models.User]) error {
		slog.InfoContext(ctx, "User logged in", "user_id", e.User.ID)

		return nil
	}),
}
```

<!-- Laravel provides the following events in the `auth` package. For events that carry a user, replace `U` with your user type: -->
Laravel은 `auth` 패키지에서 다음 이벤트를 제공합니다. 사용자를 포함하는 이벤트에서는 `U`를 사용할 사용자 타입으로 바꿉니다.

<!--
| Event | Dispatched when |
| --- | --- |
| `AttemptingLogin` | `Attempt` or `AttemptThrottled` is about to check the credentials. |
| `CredentialsValidated[U]` | `Attempt`, `AttemptThrottled`, or `Validate` finds the credentials valid, before the user is logged in. |
| `CurrentDeviceLoggedOut[U]` | `LogoutCurrentDevice` logs a user out. |
| `EmailVerified[U]` | `VerifyEmail` verifies a previously unverified address. |
| `LoggedIn[U]` | `Login`, `LoginWithTwoFactor`, `Attempt`, or `AttemptThrottled` logs a user in, or a "remember me" cookie logs them back in. |
| `LoggedOut[U]` | `Logout` logs a user out. |
| `LoginFailed[U]` | `Attempt` or `AttemptThrottled` fails because the credentials are wrong. |
| `LoginThrottled` | A password check exceeds the login limit. |
| `OtherDevicesLoggedOut[U]` | `LogoutOtherDevices` or `UpdatePassword` signs the user out on other devices. |
| `PasswordReset[U]` | `ResetPassword` resets a password using a valid token. |
| `PasswordResetLinkSent[U]` | Laravel queues the reset email or your custom sender succeeds. |
| `PasswordUpdated[U]` | `UpdatePassword` changes the password. |
| `RecoveryCodesGenerated[U]` | Laravel generates recovery codes during setup or replaces the set. |
| `RecoveryCodeUsed[U]` | A recovery code completes a login. `Remaining` tells you how many codes are left. |
| `Registered[U]` | Your registration handler dispatches this event after creating an account. |
| `TwoFactorChallenged[U]` | A login requires a second factor. |
| `TwoFactorDisabled[U]` | The user removes their authenticator. |
| `TwoFactorEnabled[U]` | The user confirms two-factor setup. |
| `TwoFactorFailed[U]` | Laravel rejects an invalid or already used code during login. |
| `TwoFactorThrottled[U]` | The user exceeds the code attempt limit during login or setup. |
| `UserAuthenticated[U]` | A request loads its user from a session or personal access token, or `Login`, `Attempt`, or `AttemptThrottled` logs a user in. |
-->
| 이벤트 | 디스패치되는 시점 |
| --- | --- |
| `AttemptingLogin` | `Attempt` 또는 `AttemptThrottled`가 인증 정보를 확인하기 직전. |
| `CredentialsValidated[U]` | `Attempt`, `AttemptThrottled` 또는 `Validate`가 인증 정보가 유효하다고 판단한 후 사용자가 로그인하기 전. |
| `CurrentDeviceLoggedOut[U]` | `LogoutCurrentDevice`이 사용자를 로그아웃할 때. |
| `EmailVerified[U]` | `VerifyEmail`이 이전에 확인되지 않은 주소를 확인할 때. |
| `LoggedIn[U]` | `Login`, `LoginWithTwoFactor`, `Attempt` 또는 `AttemptThrottled`가 사용자를 로그인시키거나, "remember me" 쿠키로 사용자가 다시 로그인될 때. |
| `LoggedOut[U]` | `Logout`이 사용자를 로그아웃할 때. |
| `LoginFailed[U]` | 인증 정보가 잘못되어 `Attempt` 또는 `AttemptThrottled`가 실패할 때. |
| `LoginThrottled` | 비밀번호 확인이 로그인 제한을 초과할 때. |
| `OtherDevicesLoggedOut[U]` | `LogoutOtherDevices` 또는 `UpdatePassword`가 다른 기기에서 사용자를 로그아웃할 때. |
| `PasswordReset[U]` | `ResetPassword`가 유효한 토큰을 사용해 비밀번호를 재설정할 때. |
| `PasswordResetLinkSent[U]` | Laravel이 재설정 이메일을 큐에 넣거나 사용자 정의 발신자가 성공할 때. |
| `PasswordUpdated[U]` | `UpdatePassword`가 비밀번호를 변경할 때. |
| `RecoveryCodesGenerated[U]` | Laravel이 설정 중에 복구 코드를 생성하거나 코드 세트를 교체할 때. |
| `RecoveryCodeUsed[U]` | 복구 코드로 로그인을 완료할 때. `Remaining`은 남은 코드 수를 알려줍니다. |
| `Registered[U]` | 등록 핸들러가 계정을 생성한 후 이 이벤트를 디스패치할 때. |
| `TwoFactorChallenged[U]` | 로그인에 두 번째 인증 요소가 필요할 때. |
| `TwoFactorDisabled[U]` | 사용자가 인증기를 제거할 때. |
| `TwoFactorEnabled[U]` | 사용자가 2단계 인증 설정을 확인할 때. |
| `TwoFactorFailed[U]` | Laravel이 로그인 중 유효하지 않거나 이미 사용한 코드를 거부할 때. |
| `TwoFactorThrottled[U]` | 사용자가 로그인 또는 설정 중 코드 시도 제한을 초과할 때. |
| `UserAuthenticated[U]` | 요청이 세션 또는 개인 액세스 토큰에서 사용자를 불러오거나, `Login`, `Attempt` 또는 `AttemptThrottled`가 사용자를 로그인시킬 때. |

<a name="dispatching-the-registered-event"></a>
<!-- ### Dispatching the `Registered` event -->
### Dispatching the `Registered` event

<!-- Your application decides when a user has registered. In your [sign-up handler](#logging-in-a-user-you-already-have), dispatch `Registered` after creating the user and before calling `auth.Login`. Unlike events Laravel dispatches during authentication, errors from listeners on events you [dispatch yourself](events.md) are returned to your handler: -->
사용자 등록 시점은 애플리케이션에서 결정합니다. [sign-up handler](#logging-in-a-user-you-already-have)에서 사용자를 생성한 후 `auth.Login`을 호출하기 전에 `Registered`를 디스패치합니다. Laravel이 인증 중에 디스패치하는 이벤트와 달리, 직접 디스패치하는([dispatch yourself](events.md)) 이벤트의 리스너에서 발생한 오류는 핸들러에 반환됩니다:

```go
if err := event.Dispatch(r, auth.Registered[models.User]{User: user}); err != nil {
	return web.Fail(err)
}
```

<a name="event-payloads-and-listener-behavior"></a>
<!-- ### Event payloads and listener behavior -->
### Event payloads and listener behavior

<!-- For login and security audit listeners, several events carry additional fields alongside the user: -->
로그인 및 보안 감사 리스너를 위해 일부 이벤트는 사용자와 함께 추가 필드를 전달합니다:

<!--
- `LoggedIn` includes `e.Remember`, which is `true` both when a user checks "remember me" at login and when a remember cookie signs them back in. To tell those cases apart, check [`auth.ViaRemember`](#remembering-users) on the request. When a user has [two-factor authentication](two-factor-authentication.md) enabled, `CredentialsValidated` fires after their password matches, so wait for `LoggedIn` before recording a completed sign-in.
- `AttemptingLogin`, `LoginFailed`, and `LoginThrottled` include `e.Login` (the email address or username submitted, never the password). `LoginFailed` also includes `e.User` (`nil` if no matching user was found), and a throttled attempt fires `LoginThrottled` with `e.IP` and `e.RetryAfter` instead of `AttemptingLogin` and `LoginFailed`.
- `TwoFactorThrottled` includes `e.User` and `e.RetryAfter`, which tells you how long the user must wait before trying again. Laravel doesn't check the code or dispatch `TwoFactorFailed` when it throttles an attempt.
-->
- `LoggedIn`에는 `e.Remember`가 포함됩니다. 이 값은 사용자가 로그인할 때 "remember me"를 선택한 경우와 로그인 유지 쿠키를 통해 다시 로그인한 경우 모두 `true`입니다. 두 경우를 구분하려면 요청에서 [`auth.ViaRemember`](#remembering-users)를 확인합니다. 사용자가 [two-factor authentication](two-factor-authentication.md)을 활성화한 경우, `CredentialsValidated`는 비밀번호가 일치한 후 발생하므로 로그인이 완료되었다고 기록하기 전에 `LoggedIn`를 기다립니다.
- `AttemptingLogin`, `LoginFailed`, `LoginThrottled`에는 `e.Login`이 포함됩니다. 이 값은 제출된 이메일 주소 또는 사용자 이름이며 비밀번호는 절대 포함하지 않습니다. `LoginFailed`에는 `e.User`도 포함되며, 일치하는 사용자를 찾지 못한 경우 이 값은 `nil`입니다. 시도가 제한되면 `AttemptingLogin`와 `LoginFailed` 대신 `e.IP`와 `e.RetryAfter`을 포함한 `LoginThrottled`가 발생합니다.
- `TwoFactorThrottled`에는 `e.User`와 `e.RetryAfter`가 포함됩니다. 후자는 사용자가 다시 시도하기 전에 얼마나 기다려야 하는지 알려줍니다. Laravel은 시도를 제한할 때 코드를 확인하거나 `TwoFactorFailed`를 디스패치하지 않습니다.

<!-- Laravel [reports](errors.md#reporting-errors) listener errors without interrupting authentication, even when listeners run [after a transaction commits](events.md#database-transactions), and discards pending events if the transaction rolls back. Authenticating a user with a [request guard](#stateless-authentication) or `ActingAs` in a test doesn't dispatch login events. -->
Laravel은 리스너가 트랜잭션 커밋 후에 실행되는([after a transaction commits](events.md#database-transactions)) 경우에도 인증을 중단하지 않고 리스너 오류를 보고하며([reports](errors.md#reporting-errors)), 트랜잭션이 롤백되면 대기 중인 이벤트를 버립니다. 테스트에서 [request guard](#stateless-authentication) 또는 `ActingAs`로 사용자를 인증할 때는 로그인 이벤트가 디스패치되지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To send a test request as a logged-in user, use `ActingAs` on the test client: -->
로그인한 사용자로 테스트 요청을 보내려면 테스트 클라이언트에서 `ActingAs`를 사용하세요.

```go
package feature_test

import (
	"testing"

	"app/database/factories"
	"app/tests"
)

func TestTheDashboardGreetsTheUser(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).Get("/dashboard").AssertOK().AssertSee("Hello, " + user.Name)
}
```

<!-- `ActingAs` works on routes that a [request guard](#stateless-authentication) protects too, without running the guard. -->
`ActingAs`는 [request guard](#stateless-authentication)가 보호하는 라우트에서도 가드를 실행하지 않고 동작합니다.

<!-- The [`User` factory](factories.md) in new applications creates a user whose password is `password`. To test logging in itself, create a user with the factory and post their credentials to your login route. The client keeps the response's cookies, and with them the session, for its next request: -->
새 애플리케이션의 [`User` factory](factories.md)는 비밀번호가 `password`인 사용자를 생성합니다. 로그인 자체를 테스트하려면 팩토리로 사용자를 생성하고 로그인 라우트에 자격 증명을 POST하세요. 클라이언트는 다음 요청을 위해 응답의 쿠키와 그 쿠키에 연결된 세션을 유지합니다.

```go
import "net/url"

func TestUsersCanLogIn(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.Post("/login", url.Values{"email": {user.Email}, "password": {"password"}}).
		AssertRedirect("/dashboard").
		AssertAuthenticatedAs(&user)

	client.Get("/dashboard").AssertOK()
}
```

<!-- `AssertAuthenticated` checks that the session has a logged-in user once the request has finished, `AssertAuthenticatedAs(&user)` checks which user, and `AssertGuest` checks that it has none (after a failed login, for example). To check that a login remembered the user, use `AssertCookiePresent("remember_web")`. -->
`AssertAuthenticated`은 요청이 완료된 후 세션에 로그인한 사용자가 있는지 확인하고, `AssertAuthenticatedAs(&user)`은 어떤 사용자인지 확인하며, `AssertGuest`는 로그인한 사용자가 없는지 확인합니다(예: 로그인 실패 후). 로그인 시 사용자의 로그인 상태를 유지하도록 했는지 확인하려면 `AssertCookiePresent("remember_web")`을 사용하세요.

<!--
> [!NOTE]
> The authentication assertions read the session, and `ActingAs` logs its user in without it. A request sent with `ActingAs` counts as a guest in these assertions unless the handler logs a user in.
-->
> [!NOTE]
> 인증 어설션은 세션을 읽으며, `ActingAs`은 세션 없이 사용자를 로그인시킵니다. `ActingAs`을 사용해 보낸 요청은 핸들러가 사용자를 로그인시키지 않는 한 이러한 어설션에서 게스트로 간주됩니다.

<!-- To test a route protected by [`auth.RequirePassword`](#password-confirmation) without submitting the confirmation form first, chain `PasswordConfirmed` onto `ActingAs`: -->
확인 폼을 먼저 제출하지 않고 [`auth.RequirePassword`](#password-confirmation)로 보호된 라우트를 테스트하려면 `ActingAs`에 `PasswordConfirmed`을 체이닝합니다:

```go
func TestUsersCanViewSecuritySettings(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).PasswordConfirmed().Get("/settings/security").AssertOK()
}
```
