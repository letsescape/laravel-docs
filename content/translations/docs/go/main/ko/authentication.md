<!-- # Authentication -->
# Authentication

<!--
- [Introduction](#introduction)
- [Setting up](#setting-up)
    - [Your user type](#your-user-type)
    - [The session middleware](#the-session-middleware)
    - [Naming pages](#naming-pages)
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
- [Choosing who can log in](#choosing-who-can-log-in)
- [Authenticating requests without a session](#authenticating-requests-without-a-session)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Setting up](#setting-up)
    - [Your user type](#your-user-type)
    - [The session middleware](#the-session-middleware)
    - [Naming pages](#naming-pages)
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
- [Choosing who can log in](#choosing-who-can-log-in)
- [Authenticating requests without a session](#authenticating-requests-without-a-session)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most web applications let their users log in, and keep some pages, such as a dashboard or account settings, for logged-in users. Laravel checks passwords, keeps users logged in with the [session](session.md) and a "remember me" cookie, [resets forgotten passwords](passwords.md), and [verifies email addresses](verification.md). Your application provides the pages and the forms. If you'd like users to log in with Google, GitHub, or Microsoft, check out the [social login guide](social-login.md). -->
대부분의 웹 애플리케이션은 사용자가 로그인할 수 있도록 하고, 대시보드나 계정 설정 같은 일부 페이지는 로그인한 사용자만 이용할 수 있도록 합니다. Laravel은 비밀번호를 확인하고, [session](session.md)과 "로그인 상태 유지" 쿠키로 사용자의 로그인 상태를 유지하며, [resets forgotten passwords](passwords.md) 및 [verifies email addresses](verification.md) 기능을 제공합니다. 애플리케이션에서는 페이지와 폼을 제공합니다. 사용자가 Google, GitHub 또는 Microsoft로 로그인하도록 하려면 [social login guide](social-login.md)를 참고하세요.

<!-- The `auth` package finds the user for each request. Its `Session` middleware reads the user's ID from the session and loads the user, usually from your `users` table. For API clients that send a token instead of a session cookie, you may write a [request guard](#authenticating-requests-without-a-session). -->
`auth` 패키지는 각 요청의 사용자를 찾습니다. 이 패키지의 `Session` 미들웨어는 세션에서 사용자 ID를 읽고, 보통 `users` 테이블에서 사용자를 불러옵니다. 세션 쿠키 대신 토큰을 보내는 API 클라이언트의 경우 [request guard](#authenticating-requests-without-a-session)를 작성할 수 있습니다.

<!-- Once you know who the user is, [authorization](authorization.md) decides what they may do. -->
사용자가 누구인지 파악한 후에는 [authorization](authorization.md)이 해당 사용자가 수행할 수 있는 작업을 결정합니다.

<a name="setting-up"></a>
<!-- ## Setting up -->
## Setting up

<!-- New applications come with authentication set up. They have a `User` model, a migration for the `users` table, and the session middleware. The sections below explain each piece, in case you need to change it, such as to log users in by username instead of email. -->
새 애플리케이션에는 인증이 설정되어 있습니다. `User` 모델, `users` 테이블용 마이그레이션, 세션 미들웨어가 포함되어 있습니다. 아래 섹션에서는 이메일 대신 사용자 이름으로 로그인하도록 하는 등 변경이 필요한 경우를 위해 각 구성 요소를 설명합니다.

<a name="your-user-type"></a>
<!-- ### Your user type -->
### Your user type

<!-- Your user is a [model](models.md) with an `ID`, a `Password` that holds the password's [hash](hashing.md), and a `RememberToken`. Laravel reads those fields by name. The `User` model in new applications, in `models/user.go`, looks like this: -->
사용자는 `ID`, 비밀번호의 [hash](hashing.md)를 저장하는 `Password`, 그리고 `RememberToken`를 갖는 [model](models.md)입니다. Laravel은 이름으로 해당 필드를 읽습니다. 새 애플리케이션의 `models/user.go`에 있는 `User` 모델은 다음과 같습니다:

```go
package models

import "time"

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
```

<!-- The `json:"-"` tags keep the password hash and the remember token out of every page and JSON response that holds a user, so keep them. -->
`json:"-"` 태그는 사용자가 포함된 모든 페이지와 JSON 응답에서 비밀번호 해시와 로그인 상태 유지 토큰을 제외하므로 유지하세요.

<!-- The `users` table needs a `password` column and a nullable `remember_token` column. The [migration](migrations.md) in new applications creates both: -->
`users` 테이블에는 `password` 열과 null을 허용하는 `remember_token` 열이 필요합니다. 새 애플리케이션의 [migration](migrations.md)은 두 열을 모두 생성합니다:

```go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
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
`auth.Session` 미들웨어는 로그인한 사용자의 ID를 세션에 저장하고, 요청마다 사용자를 불러옵니다. 세션이 필요하므로 `web` 그룹의 `StartSession` 뒤에 추가하세요. 새 애플리케이션에서는 `bootstrap/app.go`에서 이 작업을 수행합니다:

```go
import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/config"

	"app/models"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(auth.Session[models.User]{})
},
```

<!-- The type parameter names your user type. Without other settings, `auth.Session` finds users in that model's table, and users log in with their email address. To log them in by another column, such as a username, set `Username`: `auth.Session[models.User]{Username: "username"}`. To stop some users from logging in, such as suspended accounts, give it [users of your own](#choosing-who-can-log-in). -->
타입 매개변수는 사용자 타입을 지정합니다. 다른 설정이 없으면 `auth.Session`는 해당 모델의 테이블에서 사용자를 찾고, 사용자는 이메일 주소로 로그인합니다. 사용자 이름과 같은 다른 열로 로그인하게 하려면 `Username`을 설정하세요: `auth.Session[models.User]{Username: "username"}`. 정지된 계정과 같은 일부 사용자의 로그인을 막으려면 [users of your own](#choosing-who-can-log-in)을 제공하세요.

<!-- An application has one `auth.Session` middleware, for one user type. For roles, such as administrators, store the role on your `User` and check it in an [ability](authorization.md). -->
애플리케이션에는 하나의 사용자 타입을 위한 `auth.Session` 미들웨어가 하나 있습니다. 관리자와 같은 역할은 `User`에 저장하고 [ability](authorization.md)에서 확인하세요.

<a name="naming-pages"></a>
<!-- ### Naming pages -->
### Naming pages

<!-- Laravel sends users to a few of your pages. A guest who visits a protected page goes to your login page, and password reset emails link to your reset form. Laravel finds each of these pages by its [route name](routing.md#named-routes), so give the routes your application has these names: -->
Laravel은 사용자를 애플리케이션의 몇몇 페이지로 보냅니다. 보호된 페이지를 방문하는 게스트는 로그인 페이지로 이동하고, 비밀번호 재설정 이메일은 재설정 양식으로 연결됩니다. Laravel은 각 페이지의 [route name](routing.md#named-routes)으로 해당 페이지를 찾으므로, 애플리케이션에 있는 라우트에 다음 이름을 지정하세요:

<!--
| Route name | Page | Who sends users there |
| --- | --- | --- |
| `login` | The login page | [`Authenticate`](#redirecting-guests), for guests |
| `dashboard`, or else `home` | The logged-in user's home | [`RedirectIfAuthenticated`](#pages-for-guests-only), for logged-in users |
| `password.reset` | The form that sets a new password | The link in [password reset emails](passwords.md#sending-reset-links) |
| `verification.notice` | The page that asks the user to verify their email | [`EnsureEmailIsVerified`](verification.md#requiring-a-verified-email) |
| `verification.verify` | The handler that verifies the email | The link in [verification emails](verification.md#sending-verification-links) |
-->
| 라우트 이름 | 페이지 | 사용자를 보내는 주체 |
| --- | --- | --- |
| `login` | 로그인 페이지 | [`Authenticate`](#redirecting-guests), 비로그인 사용자의 경우 |
| `dashboard`, 없으면 `home` | 로그인한 사용자의 홈 | 로그인한 사용자의 경우 [`RedirectIfAuthenticated`](#pages-for-guests-only) |
| `password.reset` | 새 비밀번호를 설정하는 양식 | [password reset emails](passwords.md#sending-reset-links)의 링크 |
| `verification.notice` | 사용자에게 이메일 인증을 요청하는 페이지 | [`EnsureEmailIsVerified`](verification.md#requiring-a-verified-email) |
| `verification.verify` | 이메일을 인증하는 핸들러 | [verification emails](verification.md#sending-verification-links)의 링크 |

```go
route.Get("/login", sessions.Create).Name("login")
```

<a name="logging-users-in"></a>
<!-- ## Logging users in -->
## Logging users in

<!-- Users log in through a form on your login page. The handler that the form posts to checks the user's email and password, then stores the user in the session, so your handlers can retrieve them on later requests. -->
사용자는 로그인 페이지의 폼을 통해 로그인합니다. 폼이 POST 요청을 보내는 핸들러는 사용자의 이메일과 비밀번호를 확인한 다음 사용자를 세션에 저장하여, 이후 요청에서 핸들러가 사용자를 가져올 수 있도록 합니다.

<a name="attempting-a-login"></a>
<!-- ### Attempting a login -->
### Attempting a login

<!-- In that handler, validate the form and pass the email and password to `auth.Attempt`. It finds the user, checks the password, and logs them in: -->
해당 핸들러에서 폼의 유효성을 검사하고 이메일과 비밀번호를 `auth.Attempt`에 전달하세요. 이 함수는 사용자를 찾고 비밀번호를 확인한 다음 사용자를 로그인시킵니다:

```go
package sessions

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type Login struct {
	Email    string `json:"email"`
	Password string `json:"password"`
	Remember bool   `json:"remember"`
}

func (Login) Rules() validation.Rules {
	return validation.Rules{
		"email":    {rule.Required, rule.Email},
		"password": {rule.Required},
	}
}

func Store(r *web.Request) *web.Response {
	var form Login
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	if err := auth.Attempt(r, form.Email, form.Password, form.Remember); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}
```

<!-- When the email or password is wrong, `Attempt` returns a [validation](validation.md) error. The browser goes back to the form with "These credentials do not match our records." on the `email` field, and a JSON client gets a `422`. If you set the middleware's `Username`, the error goes on that field instead, so give the form field the same name. -->
이메일이나 비밀번호가 잘못되면 `Attempt`는 [validation](validation.md) 오류를 반환합니다. 브라우저는 `email` 필드에 "이 인증 정보는 저장된 정보와 일치하지 않습니다."라는 메시지를 표시하며 폼으로 돌아가고, JSON 클라이언트는 `422`을 받습니다. 미들웨어의 `Username`를 설정하면 오류가 대신 해당 필드에 표시되므로, 폼 필드에도 같은 이름을 지정하세요.

<!-- On success, `Attempt` gives the session a new ID and stores the user in it. `auth.RedirectIntended` sends the user to the page they tried to visit before [`Authenticate`](#redirecting-guests) sent them to log in, or else to the path you give it. -->
성공하면 `Attempt`는 세션에 새 ID를 부여하고 그 안에 사용자를 저장합니다. `auth.RedirectIntended`는 [`Authenticate`](#redirecting-guests)가 사용자를 로그인 페이지로 보내기 전에 사용자가 방문하려던 페이지로 사용자를 보내거나, 그런 페이지가 없으면 지정한 경로로 보냅니다.

<!-- When you raise `BCRYPT_ROUNDS`, `Attempt` also replaces the user's hash with one made with the new rounds, as [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed) describes. -->
`BCRYPT_ROUNDS`를 높이면 [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed)의 설명대로 `Attempt`는 사용자의 해시도 새로운 반복 횟수로 생성한 해시로 교체합니다.

<!--
> [!NOTE]
> Throttle your login route, so an attacker can't try thousands of passwords a minute. [Rate limiting](rate-limiting.md#counting-only-some-attempts) shows a login handler that allows 5 failed attempts a minute.
-->
> [!NOTE]
> 공격자가 분당 수천 개의 비밀번호를 시도할 수 없도록 로그인 라우트의 요청 빈도를 제한하세요. [Rate limiting](rate-limiting.md#counting-only-some-attempts)에서는 분당 5회의 실패한 시도를 허용하는 로그인 핸들러를 보여 줍니다.

<a name="remembering-users"></a>
<!-- ### Remembering users -->
### Remembering users

<!-- Many applications show a "remember me" checkbox on their login form. Pass its value to `Attempt`, as the handler above does. A remembered user gets an encrypted cookie, `remember_web`, that lasts 400 days. After their session ends, the cookie logs them in again on their next visit. -->
많은 애플리케이션은 로그인 폼에 "로그인 상태 유지" 체크박스를 표시합니다. 위의 핸들러처럼 이 값을 `Attempt`에 전달하세요. 로그인 상태를 유지하는 사용자에게는 400일 동안 유지되는 암호화된 쿠키인 `remember_web`가 발급됩니다. 세션이 종료된 후에는 다음 방문 시 이 쿠키가 사용자를 다시 로그인시킵니다.

<a name="logging-in-a-user-you-already-have"></a>
<!-- ### Logging in a user you already have -->
### Logging in a user you already have

<!-- To log in a user without checking a password, such as one who just signed up, pass them to `auth.Login`. The last argument says whether to remember them: -->
방금 가입한 사용자처럼 비밀번호를 확인하지 않고 사용자를 로그인시키려면 해당 사용자를 `auth.Login`에 전달하세요. 마지막 인수는 로그인 상태를 유지할지 여부를 나타냅니다:

```go
package registrations

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/hash"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type SignUp struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (SignUp) Rules() validation.Rules {
	return validation.Rules{
		"name":     {rule.Required, rule.Max(255)},
		"email":    {rule.Required, rule.Email, rule.Unique("users", "email")},
		"password": {rule.Required, rule.Min(8), rule.Max(72), rule.Confirmed},
	}
}

func Store(r *web.Request) *web.Response {
	var form SignUp
	if err := r.Validate(&form); err != nil {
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

	if err := auth.Login(r, &user, false); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("dashboard")
}
```

<!-- [Hash](hashing.md) the password before you store it, so the plain text never reaches your database. -->
비밀번호를 저장하기 전에 [Hash](hashing.md)하여 평문이 데이터베이스에 저장되지 않도록 하세요.

<a name="handling-a-failed-login-yourself"></a>
<!-- ### Handling a failed login yourself -->
### Handling a failed login yourself

<!-- `Attempt` calls `auth.Validate`, then `auth.Login`. When you'd like to decide what a failed login does, call both functions yourself. `Validate` returns the user whose email and password match, without logging them in, or nil. -->
`Attempt`는 `auth.Validate`를 호출한 다음 `auth.Login`을 호출합니다. 로그인 실패 시 수행할 작업을 직접 결정하려면 두 함수를 직접 호출하세요. `Validate`는 이메일과 비밀번호가 일치하는 사용자를 로그인시키지 않고 반환하거나, nil을 반환합니다.

<!-- For example, say your `users` table has a nullable `suspended_at` column, which your `User` holds in a `SuspendedAt *time.Time` field. This handler, for the `Login` form [above](#attempting-a-login), logs failed attempts and tells suspended users why they can't log in: -->
예를 들어, `users` 테이블에 null을 허용하는 `suspended_at` 열이 있고, `User`가 이를 `SuspendedAt *time.Time` 필드에 보관한다고 가정해 보겠습니다. [above](#attempting-a-login)의 `Login` 폼을 처리하는 이 핸들러는 실패한 시도를 기록하고 이용이 정지된 사용자에게 로그인할 수 없는 이유를 알려줍니다:

```go
import (
	"log/slog"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Store(r *web.Request) *web.Response {
	var form Login
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	user, err := auth.Validate[models.User](r, form.Email, form.Password)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		slog.InfoContext(r, "failed login", "email", form.Email)

		return web.Invalid("email", "These credentials do not match our records.")
	}
	if user.SuspendedAt != nil {
		return web.Invalid("email", "This account has been suspended.")
	}

	if err := auth.Login(r, user, form.Remember); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}
```

<a name="retrieving-the-logged-in-user"></a>
<!-- ## Retrieving the logged-in user -->
## Retrieving the logged-in user

<!-- Most pages need the user who's looking at them, to greet them by name or to show their own orders. In a handler, `r.User` returns the logged-in user, or nil for a guest. Name your user type in brackets: -->
대부분의 페이지에서는 사용자의 이름으로 인사하거나 해당 사용자의 주문을 보여주기 위해 페이지를 보고 있는 사용자 정보가 필요합니다. 핸들러에서 `r.User`는 로그인한 사용자를 반환하며, 게스트인 경우 nil을 반환합니다. 대괄호 안에 사용자 타입을 지정하세요:

```go
package dashboard

import (
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	user := r.User[models.User]()

	return inertia.Render("Dashboard", inertia.Props{"name": user.Name})
}
```

<!-- On a route that [`Authenticate`](#protecting-routes) protects, the user is never nil. The session middleware loads the user before your handler runs, so `r.User` returns no error. -->
[`Authenticate`](#protecting-routes)가 보호하는 라우트에서 사용자는 절대 nil이 아닙니다. 세션 미들웨어가 핸들러 실행 전에 사용자를 불러오므로 `r.User`는 오류를 반환하지 않습니다.

<!-- Code below the handler reads the user from its `ctx` with `auth.User`, so it doesn't need the user as an argument: -->
핸들러 하위의 코드는 `auth.User`를 사용하여 자신의 `ctx`에서 사용자를 읽으므로 사용자를 인자로 받을 필요가 없습니다:

```go
package dashboard

import (
	"context"

	"github.com/laravel/go-framework/auth"

	"app/models"
)

func greeting(ctx context.Context) string {
	if user := auth.User[models.User](ctx); user != nil {
		return "Welcome back, " + user.Name
	}

	return "Welcome"
}
```

<!-- New applications wrap this call in `models.CurrentUser`, in `models/user.go`, so code that reads the user doesn't repeat the type in brackets: -->
새 애플리케이션은 `models/user.go`에 있는 `models.CurrentUser`로 이 호출을 감싸므로, 사용자를 읽는 코드에서 대괄호 안의 타입을 반복해서 지정하지 않아도 됩니다:

```go
func CurrentUser(ctx context.Context) *User {
	return auth.User[User](ctx)
}
```

<!-- Pass it the request in a handler, as in `models.CurrentUser(r)`, or the `ctx` of the code below it. -->
핸들러에서는 `models.CurrentUser(r)`처럼 요청을 전달하고, 그 하위 코드에서는 해당 코드의 `ctx`를 전달하세요.

<!-- The dashboard's handler would call `greeting(r)`. The same call works in a [listener](events.md), where `auth.User` returns the user who dispatched the event. -->
대시보드의 핸들러는 `greeting(r)`을 호출합니다. [listener](events.md)에서도 같은 호출을 사용할 수 있으며, 이때 `auth.User`는 이벤트를 디스패치한 사용자를 반환합니다.

<!-- A [queued job](queues.md), a command, and a scheduled task have no logged-in user, so `auth.User` panics there. Code that they share with your handlers takes the user as an argument instead, as [Business logic](structure.md#business-logic) shows, so its signature says whose behalf it acts on. For example, this job publishes a post through the same `posts.Publish` function that the post's handler calls: -->
[queued job](queues.md), 명령, 예약된 작업에는 로그인한 사용자가 없으므로, 여기서 `auth.User`를 호출하면 패닉이 발생합니다. 이들이 핸들러와 공유하는 코드는 [Business logic](structure.md#business-logic)에서 보여 주듯이 대신 사용자를 인수로 받으므로, 함수 시그니처에 누구를 대신하여 동작하는지가 드러납니다. 예를 들어, 다음 작업은 게시물의 핸들러가 호출하는 것과 동일한 `posts.Publish` 함수를 통해 게시물을 발행합니다:

```go
package jobs

import (
	"context"

	"app/models"
	"app/posts"
)

type PublishPost struct {
	Author models.User `queue:"model"`
	Post   models.Post `queue:"model"`
}

func (j PublishPost) Handle(ctx context.Context) error {
	return posts.Publish(ctx, &j.Author, &j.Post)
}
```

<!-- Here `app/posts` stands for a package of your own. `posts.Publish` checks that the author may publish the post by calling the [ability](authorization.md#checking-types-other-than-users) with them, so the check works the same in the handler and in the job. -->
여기서 `app/posts`는 직접 만든 패키지를 나타냅니다. `posts.Publish`는 작성자와 게시물을 전달하여 [ability](authorization.md#checking-types-other-than-users)을 호출함으로써 작성자가 게시물을 발행할 수 있는지 확인하므로, 핸들러와 작업에서 검사가 동일하게 동작합니다.

<!-- Some code reads the logged-in user from the context rather than taking one, such as a [listener](events.md) that records who published a post in an activity log. When a job or a command runs code like that, log the user in with `auth.WithUser`. It returns a copy of the context in which the user is logged in, so `auth.User`, `auth.Check`, and `auth.Authorize` work as they do in a request: -->
게시물을 발행한 사람을 활동 로그에 기록하는 [listener](events.md)처럼, 일부 코드는 사용자를 전달받는 대신 컨텍스트에서 로그인한 사용자를 읽습니다. 작업이나 명령에서 이런 코드를 실행할 때는 `auth.WithUser`로 사용자를 로그인시키세요. 이 함수는 사용자가 로그인한 컨텍스트의 복사본을 반환하므로, `auth.User`, `auth.Check`, `auth.Authorize`가 요청에서와 동일하게 동작합니다:

```go
func (j PublishPost) Handle(ctx context.Context) error {
	ctx = auth.WithUser(ctx, &j.Author)

	return posts.Publish(ctx, &j.Author, &j.Post)
}
```

<!-- In a [view](templates.md), `user` returns the logged-in user, or nothing for a guest, so a layout can show the user without each handler passing it in. The `auth` and `guest` functions report whether the visitor is logged in or a guest: -->
[view](templates.md)에서 `user`는 로그인한 사용자를 반환하며, 게스트인 경우에는 아무것도 반환하지 않으므로 각 핸들러에서 사용자를 전달하지 않아도 레이아웃에 사용자를 표시할 수 있습니다. `auth` 및 `guest` 함수는 방문자가 로그인한 상태인지 또는 게스트인지 알려 줍니다:

```html
{{with user}}
    <span>Signed in as {{.Name}}</span>
{{else}}
    <a href="{{route "login"}}">Log in</a>
{{end}}
```

<!-- To learn more about checking the user and their abilities in a view, check out the templates guide's section on [users and abilities](templates.md#users-and-abilities). -->
뷰에서 사용자와 사용자의 능력을 확인하는 방법을 자세히 알아보려면 템플릿 가이드의 [users and abilities](templates.md#users-and-abilities) 섹션을 참고하세요.

<!-- `auth.Check` reports whether a user is logged in, and `auth.ID` returns the user's ID as text, or `""` for a guest and for a job that hasn't called `auth.WithUser`. Both take the context too, so they work in [middleware](middleware.md), in your Inertia middleware's `Share` function, and in the code they call. -->
`auth.Check`는 사용자의 로그인 여부를 알려 주며, `auth.ID`는 사용자의 ID를 텍스트로 반환하거나, 게스트 및 `auth.WithUser`를 호출하지 않은 작업의 경우 `""`를 반환합니다. 두 함수 모두 컨텍스트도 인수로 받으므로, [middleware](middleware.md), Inertia 미들웨어의 `Share` 함수, 그리고 이들이 호출하는 코드에서 동작합니다.

<a name="protecting-routes"></a>
<!-- ## Protecting routes -->
## Protecting routes

<!-- The `auth.Authenticate` middleware lets only logged-in users through. Attach it to a group of routes in your route file: -->
`auth.Authenticate` 미들웨어는 로그인한 사용자만 통과시킵니다. 라우트 파일에서 라우트 그룹에 이 미들웨어를 적용하세요:

```go
package routes

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/routing"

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
`Authenticate`는 게스트를 [`login`](#naming-pages)이라는 이름의 라우트로 보냅니다. 게스트가 `GET`으로 페이지를 방문 중이었다면, `Authenticate`는 해당 페이지의 URL을 세션에 저장하여 로그인 후 `auth.RedirectIntended`가 게스트를 그곳으로 보낼 수 있도록 합니다. JSON을 기대하는 요청이거나 애플리케이션에 `login` 라우트가 없는 경우에는 대신 `401`을 반환합니다.

<!-- A handler or a form may also send a guest to the login page by failing with `auth.ErrUnauthenticated`. -->
핸들러나 폼도 `auth.ErrUnauthenticated` 오류로 실패하여 게스트를 로그인 페이지로 보낼 수 있습니다.

<a name="pages-for-guests-only"></a>
<!-- ### Pages for guests only -->
### Pages for guests only

<!-- The `auth.RedirectIfAuthenticated` middleware sends logged-in users to the route named `dashboard`, or else `home`, or else `/`. Use it for pages that only guests need, such as the login page: -->
`auth.RedirectIfAuthenticated` 미들웨어는 로그인한 사용자를 `dashboard`이라는 이름의 라우트로 보내고, 없으면 `home`로, 그것도 없으면 `/`로 보냅니다. 로그인 페이지처럼 게스트에게만 필요한 페이지에 사용하세요:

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
사용자를 로그아웃하려면 `auth.Logout`를 호출하세요. 이 함수는 세션 데이터를 제거하고, 세션에 새 ID와 CSRF 토큰을 부여하며, 모든 기기에서 사용자의 "로그인 상태 유지" 쿠키를 로그아웃 처리합니다:

```go
import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/web"
)

func Destroy(r *web.Request) *web.Response {
	if err := auth.Logout(r); err != nil {
		return web.Fail(err)
	}

	inertia.ClearHistory(r)

	return web.Redirect("/")
}
```

<!-- After a logout, the browser's back button can still show pages the user saw while logged in. With [Inertia](inertia.md#history-encryption), turn on history encryption in your Inertia middleware and call `inertia.ClearHistory`, as above, so the back button can't restore those pages. Without Inertia, leave out the `ClearHistory` call. -->
로그아웃 후에도 브라우저의 뒤로 가기 버튼을 누르면 사용자가 로그인 중에 보았던 페이지가 표시될 수 있습니다. [Inertia](inertia.md#history-encryption)를 사용하는 경우, Inertia 미들웨어에서 방문 기록 암호화를 켜고 위와 같이 `inertia.ClearHistory`를 호출하여 뒤로 가기 버튼으로 해당 페이지를 복원할 수 없도록 하세요. Inertia를 사용하지 않는 경우에는 `ClearHistory` 호출을 생략하세요.

<a name="logging-out-other-devices"></a>
<!-- ### Logging out other devices -->
### Logging out other devices

<!-- A user who stayed logged in on a shared computer may want to log out there from their own device. To log the user out on their other devices and keep this one logged in, ask for their password and pass it to `auth.UpdatePassword`. Hashing the same password again gives a new hash, and when the hash changes, every other session and "remember me" cookie stops working: -->
공용 컴퓨터에 로그인 상태로 남아 있는 사용자는 자신의 기기에서 해당 컴퓨터를 로그아웃하고 싶을 수 있습니다. 현재 기기의 로그인 상태를 유지하면서 다른 기기에서 사용자를 로그아웃하려면 비밀번호를 입력받아 `auth.UpdatePassword`에 전달하세요. 같은 비밀번호를 다시 해싱하면 새로운 해시가 생성되며, 해시가 변경되면 다른 모든 세션과 "로그인 상태 유지" 쿠키가 작동하지 않게 됩니다:

```go
import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type LogoutOtherDevices struct {
	Password string `json:"password"`
}

func (LogoutOtherDevices) Rules() validation.Rules {
	return validation.Rules{"password": {rule.Required, auth.CurrentPassword}}
}

func LogoutOthers(r *web.Request) *web.Response {
	var form LogoutOtherDevices
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	if err := auth.UpdatePassword(r, form.Password); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "You're logged out on your other devices.")

	return web.Back()
}
```

<!-- The [`auth.CurrentPassword`](validation.md#current-password) rule rejects the form when the field doesn't match the logged-in user's password. -->
[`auth.CurrentPassword`](validation.md#current-password) 규칙은 필드 값이 로그인한 사용자의 비밀번호와 일치하지 않으면 폼을 거부합니다.

<a name="changing-a-password"></a>
<!-- ## Changing a password -->
## Changing a password

<!-- To change the logged-in user's password, call `auth.UpdatePassword`. It hashes the password, stores the hash, and keeps the current device logged in. Ask for the current password too, so someone who finds the user's laptop unlocked can't take over the account: -->
로그인한 사용자의 비밀번호를 변경하려면 `auth.UpdatePassword`를 호출하세요. 이 함수는 비밀번호를 해싱하고 해시를 저장하며 현재 기기의 로그인 상태를 유지합니다. 잠금이 해제된 사용자의 노트북을 발견한 사람이 계정을 탈취할 수 없도록 현재 비밀번호도 입력받으세요:

```go
import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type UpdatePassword struct {
	CurrentPassword string `json:"current_password"`
	Password        string `json:"password"`
}

func (UpdatePassword) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (UpdatePassword) Rules() validation.Rules {
	return validation.Rules{
		"current_password": {rule.Required, auth.CurrentPassword},
		"password":         {rule.Required, rule.Min(8), rule.Max(72), rule.Confirmed},
	}
}

func Update(r *web.Request) *web.Response {
	var form UpdatePassword
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	if err := auth.UpdatePassword(r, form.Password); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Password updated.")

	return web.Back()
}
```

<!-- The form's [`Authorize`](validation.md#authorizing-the-request) method sends a guest to the login page before the form is validated, and `rule.Max(72)` keeps passwords within what bcrypt [reads](hashing.md#password-length). -->
폼의 [`Authorize`](validation.md#authorizing-the-request) 메서드는 폼을 검증하기 전에 게스트를 로그인 페이지로 보내고, `rule.Max(72)`은 비밀번호 길이를 bcrypt가 [reads](hashing.md#password-length) 범위 내로 제한합니다.

<!-- Changing a password logs the user out of every other session and "remember me" cookie, including any an attacker is using. This happens whenever the stored hash changes, even when you store it another way, such as from a command. -->
비밀번호를 변경하면 공격자가 사용 중인 것을 포함해 다른 모든 세션과 "로그인 상태 유지" 쿠키에서 사용자가 로그아웃됩니다. 이는 저장된 해시가 변경될 때마다 발생하며, 명령을 통해 저장하는 등 다른 방식으로 저장하는 경우에도 마찬가지입니다.

<a name="choosing-who-can-log-in"></a>
<!-- ## Choosing who can log in -->
## Choosing who can log in

<!-- To stop some users from logging in, such as suspended accounts, give the session middleware users of your own. They implement `auth.Users`. Its `FindForLogin` method finds the user who logs in with an email, and its `Find` method loads the logged-in user on every later request. Leave a user out of `FindForLogin` to keep them from logging in. Leave them out of `Find` too, to log them out if they're already logged in. -->
정지된 계정 등 일부 사용자의 로그인을 막으려면 세션 미들웨어에 직접 구현한 사용자 프로바이더를 전달하세요. 이 프로바이더는 `auth.Users`을 구현합니다. 프로바이더의 `FindForLogin` 메서드는 이메일로 로그인하는 사용자를 찾고, `Find` 메서드는 이후 모든 요청에서 로그인한 사용자를 불러옵니다. 사용자의 로그인을 막으려면 `FindForLogin`에서 해당 사용자를 제외하세요. 이미 로그인한 경우에도 로그아웃시키려면 `Find`에서도 제외하세요.

<!-- The shortest way to write them is to embed `auth.ModelUsers`, which has every method, and replace the two finders. These users, in `models/users.go`, leave out users whose `suspended_at` column is set: -->
이를 가장 간단하게 작성하는 방법은 모든 메서드를 갖춘 `auth.ModelUsers`을 임베드하고 두 조회 메서드를 교체하는 것입니다. `models/users.go`에 있는 이 사용자 프로바이더는 `suspended_at` 열에 값이 설정된 사용자를 제외합니다:

```go
package models

import (
	"context"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/model"
)

type Users struct {
	auth.ModelUsers[User]
}

func (Users) Find(ctx context.Context, id string) (*User, error) {
	user, err := model.Query[User]().WhereNull("suspended_at").Find(ctx, id)

	return auth.Found(&user, err)
}

func (Users) FindForLogin(ctx context.Context, email string) (*User, error) {
	user, err := model.Query[User]().WhereNull("suspended_at").Where("email", "=", email).First(ctx)

	return auth.Found(&user, err)
}
```

<!-- `auth.Found` turns a query that found no row into nil, which the methods return for a user who can't log in. Then give the middleware your users in `bootstrap/app.go`: -->
`auth.Found`은 행을 찾지 못한 쿼리의 결과를 nil로 바꾸며, 이 메서드들은 로그인할 수 없는 사용자에 대해 nil을 반환합니다. 그런 다음 `bootstrap/app.go`에서 미들웨어에 직접 구현한 사용자 프로바이더를 전달하세요:

```go
m.Web.Append(auth.Session[models.User]{Users: models.Users{}})
```

<a name="authenticating-requests-without-a-session"></a>
<!-- ## Authenticating requests without a session -->
## Authenticating requests without a session

<!-- An API client, such as a mobile app or another server, sends an API token with each request instead of a session cookie. To authenticate those requests, write a request guard. A request guard is a function that returns the user whose API token the request carries, or nil. -->
모바일 앱이나 다른 서버 같은 API 클라이언트는 세션 쿠키 대신 각 요청에 API 토큰을 보냅니다. 이러한 요청을 인증하려면 요청 가드를 작성하세요. 요청 가드는 요청에 담긴 API 토큰에 해당하는 사용자 또는 nil을 반환하는 함수입니다.

<!-- Store a hash of each API token rather than the API token itself, so a leaked database doesn't leak working tokens. A SHA-256 hash is enough for a long random token, and unlike a bcrypt hash, the database can look a row up by it. For example, say your `users` table has an `api_token` column that holds the SHA-256 hash. This guard, in `handlers/apitokens/apitokens.go`, reads the API token from the `Authorization: Bearer` header: -->
데이터베이스가 유출되어도 사용 가능한 토큰이 유출되지 않도록 각 API 토큰 자체 대신 해시를 저장하세요. 긴 무작위 토큰에는 SHA-256 해시로 충분하며, bcrypt 해시와 달리 데이터베이스에서 이 해시로 행을 조회할 수 있습니다. 예를 들어 `users` 테이블에 SHA-256 해시를 저장하는 `api_token` 열이 있다고 가정해 보겠습니다. `handlers/apitokens/apitokens.go`에 있는 이 가드는 `Authorization: Bearer` 헤더에서 API 토큰을 읽습니다:

```go
package apitokens

import (
	"crypto/sha256"
	"encoding/hex"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func User(r *web.Request) (*models.User, error) {
	token := r.BearerToken()
	if token == "" {
		return nil, nil
	}
	sum := sha256.Sum256([]byte(token))

	user, err := model.Query[models.User]().Where("api_token", "=", hex.EncodeToString(sum[:])).First(r)

	return auth.Found(&user, err)
}
```

<!-- To protect routes with the guard, use `auth.Via`, which runs it for each request: -->
가드로 라우트를 보호하려면 각 요청에서 가드를 실행하는 `auth.Via`을 사용하세요:

```go
func API(route *routing.Router, cfg *config.Config) {
	route.Middleware(auth.Via(apitokens.User)).Get("/me", users.Me)
}
```

<!-- If the guard returns nil, the request gets what `Authenticate` gives a guest: a `401` on an API route. Otherwise, `r.User`, `auth.Can`, and the other functions return the guard's user in your handlers: -->
가드가 nil을 반환하면 요청은 `Authenticate`가 게스트에게 제공하는 응답을 받습니다. API 라우트에서는 `401`입니다. 그렇지 않으면 핸들러에서 `r.User`, `auth.Can` 및 기타 함수가 가드의 사용자를 반환합니다:

```go
func Me(r *web.Request) *web.Response {
	return web.JSON(r.User[models.User]())
}
```

<!-- A request guard needs no session, so it works on routes in the `api` group. Because there's no session there, `Attempt`, `Login`, `Logout`, and `UpdatePassword` fail on those routes. -->
요청 가드는 세션이 필요하지 않으므로 `api` 그룹의 라우트에서 작동합니다. 해당 라우트에는 세션이 없으므로 `Attempt`, `Login`, `Logout` 및 `UpdatePassword`는 실패합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To send a test request as a logged-in user, use `ActingAs` on the test client: -->
로그인한 사용자로 테스트 요청을 보내려면 테스트 클라이언트에서 `ActingAs`를 사용하세요:

```go
package feature_test

import (
	"testing"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestTheDashboardGreetsTheUser(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User, func(u *models.User) { u.Name = "Taylor" })

	client.ActingAs(&user).Get("/dashboard").AssertOK().AssertSee("Taylor")
}
```

<!-- `ActingAs` works on routes that a [request guard](#authenticating-requests-without-a-session) protects too, without running the guard. To call code of your own as the user, without a request, pass it the client's context, such as `greeting(client.ActingAs(&user).Context())`. -->
`ActingAs`는 [request guard](#authenticating-requests-without-a-session)가 보호하는 라우트에서도 가드를 실행하지 않고 작동합니다. 요청 없이 해당 사용자로 직접 작성한 코드를 호출하려면 `greeting(client.ActingAs(&user).Context())`와 같이 클라이언트의 컨텍스트를 전달하세요.

<!-- The [`User` factory](factories.md) in new applications creates a user whose password is `password`. To test logging in itself, create one and post to your login route. The client keeps the response's cookies, and with them the session, for its next request: -->
새 애플리케이션의 [`User` factory](factories.md)는 비밀번호가 `password`인 사용자를 생성합니다. 로그인 자체를 테스트하려면 사용자를 하나 생성하고 로그인 라우트로 POST 요청을 보내세요. 클라이언트는 다음 요청에 사용할 수 있도록 응답의 쿠키와 그에 따른 세션을 유지합니다:

```go
import "net/url"

func TestUsersCanLogIn(t *testing.T) {
	client := tests.New(t)
	client.Create(factories.User, func(u *models.User) { u.Email = "taylor@laravel.com" })

	client.Post("/login", url.Values{"email": {"taylor@laravel.com"}, "password": {"password"}}).
		AssertRedirect("/dashboard").
		AssertAuthenticated()

	client.Get("/dashboard").AssertOK()
}
```

<!-- `AssertAuthenticated` checks that the session has a logged-in user once the request has finished, `AssertAuthenticatedAs(&user)` checks which user, by ID, and `AssertGuest` checks that it has none, such as after logging out or a failed login. To check that a login remembered the user, use `AssertCookiePresent("remember_web")`. The three authentication assertions read the session. `ActingAs` logs its user in without the session, so a request from `ActingAs` counts as a guest in these assertions unless the handler logs a user in. -->
`AssertAuthenticated`는 요청이 완료된 후 세션에 로그인한 사용자가 있는지 확인하고, `AssertAuthenticatedAs(&user)`는 ID로 어떤 사용자인지 확인하며, `AssertGuest`는 로그아웃 후나 로그인 실패 후와 같이 세션에 로그인한 사용자가 없는지 확인합니다. 로그인 시 사용자를 기억하도록 설정되었는지 확인하려면 `AssertCookiePresent("remember_web")`를 사용하세요. 이 세 가지 인증 어설션은 세션을 읽습니다. `ActingAs`는 세션 없이 사용자를 로그인시키므로, 핸들러가 사용자를 로그인시키지 않는 한 이 어설션에서 `ActingAs`의 요청은 게스트 요청으로 간주됩니다.
