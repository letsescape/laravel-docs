<!-- # Resetting Passwords -->
# Resetting Passwords

- [Introduction](#introduction)
- [Preparing your application](#preparing-your-application)
- [Routing](#routing)
- [Sending reset links](#sending-reset-links)
- [Resetting the password](#resetting-the-password)
    - [Logging the user in after a reset](#logging-the-user-in-after-a-reset)
    - [Checking a link before showing the form](#checking-a-link-before-showing-the-form)
- [Customizing the reset email](#customizing-the-reset-email)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel includes password reset support for creating and verifying reset tokens, emailing reset links, and updating hashed passwords while leaving the routes and forms under your application's control. -->
Laravel은 재설정 토큰 생성·검증, 재설정 링크 이메일 전송, 해시된 비밀번호 갱신을 지원하며, 라우트와 폼은 애플리케이션에서 직접 관리합니다.

<!-- Before getting started, set up [authentication](authentication.md) so users can log in. -->
시작하기 전에 사용자가 로그인할 수 있도록 [authentication](authentication.md)을 설정하세요.

<a name="preparing-your-application"></a>
<!-- ## Preparing your application -->
## Preparing your application

<!-- Laravel sends password reset emails through your [mailer](mail.md), to the address that your `User` model's `MailAddress` method returns. Add this method to your `User` model in `models/user.go`, as the mail guide's section on [recipients](mail.md#recipients) describes: -->
Laravel은 [mailer](mail.md)를 통해 `User` 모델의 `MailAddress` 메서드가 반환하는 주소로 재설정 이메일을 보냅니다. 메일 가이드의 [recipients](mail.md#recipients) 설명에 따라 `models/user.go`의 `User` 모델에 이 메서드를 추가하세요.

```go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}
```

<!-- Reset emails are [queued](mail.md#queueing-mail) so the response doesn't wait for your mail provider, which means a [queue worker](queues.md#running-the-worker) must be running to deliver them. -->
응답이 메일 프로바이더를 기다리지 않도록 재설정 이메일은 [queued](mail.md#queueing-mail) 상태로 처리됩니다. 따라서 이메일을 전달하려면 [queue worker](queues.md#running-the-worker)가 실행 중이어야 합니다.

<!-- Laravel keeps reset tokens in your default [cache](cache.md) store. When you run more than one server, use a store that every server shares, such as `database` or `redis`, not `memory`. -->
Laravel은 기본 [cache](cache.md) 저장소에 재설정 토큰을 보관합니다. 서버를 여러 대 운영한다면 `memory` 대신 `database`나 `redis`처럼 모든 서버가 공유하는 저장소를 사용하세요.

<!-- Reset links start with the request's host. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, so a forged `Host` header can't point a link at another site. If you serve other domains too, add them to your [trusted hosts](middleware.md#trusting-hosts). -->
재설정 링크는 요청의 호스트로 시작합니다. 프로덕션 환경에서 Laravel은 `APP_URL`의 호스트와 그 하위 도메인에 대한 요청에만 응답하므로 위조된 `Host` 헤더로 다른 사이트를 가리키는 링크를 만들 수 없습니다. 다른 도메인도 제공한다면 [trusted hosts](middleware.md#trusting-hosts)에 추가하세요.

<a name="routing"></a>
<!-- ## Routing -->
## Routing

<!-- A reset needs four routes: two to show the forgot password form and send the link, and two to show the reset form and save the new password. Add them to `routes/web.go`, pointing at handlers in a `passwords` package of your own, behind `RedirectIfAuthenticated`, which sends a user who is already logged in to their home page instead. -->
재설정에는 비밀번호 찾기 폼 표시와 링크 전송, 재설정 폼 표시와 새 비밀번호 저장을 위한 네 개의 라우트가 필요합니다. 직접 작성한 `passwords` 패키지의 핸들러를 가리키도록 `routes/web.go`에 추가하고, 이미 로그인한 사용자를 홈으로 보내는 `RedirectIfAuthenticated`를 적용하세요.

<!-- Name the reset form's route `password.reset`, because the links in reset emails [point to it](authentication.md#naming-pages). Each link carries its reset token in the route's `{token}` parameter, so if the `password.reset` route lacks that parameter, the application refuses to start: -->
재설정 이메일의 링크가 [point to it](authentication.md#naming-pages)을 통해 이곳을 가리키므로 폼 라우트의 이름은 `password.reset`으로 지정하세요. 링크는 `{token}` 라우트 파라미터에 재설정 토큰을 담으므로 `password.reset` 라우트에 이 파라미터가 없으면 애플리케이션이 시작되지 않습니다.

```go
import (
	"go.laravel.com/auth"
	"go.laravel.com/routing"

	"app/handlers/passwords"
)

route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
	route.Get("/forgot-password", passwords.ShowForgotPassword)
	route.Post("/forgot-password", passwords.SendResetLink)
	route.Get("/reset-password/{token}", passwords.ShowResetPassword).Name("password.reset")
	route.Post("/reset-password", passwords.ResetPassword)
})
```

<a name="sending-reset-links"></a>
<!-- ## Sending reset links -->
## Sending reset links

<!-- Your forgot password page should show a form with an `email` field. When the user submits it, validate the email and pass it to `auth.SendResetLink`, which emails the user a link to your reset page: -->
비밀번호 찾기 페이지는 `email` 필드가 있는 폼을 표시해야 합니다. 제출 시 이메일의 유효성을 검증하고 `auth.SendResetLink`에 전달하면 재설정 페이지 링크를 사용자에게 이메일로 보냅니다.

```go
package passwords

import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type ForgotPassword struct {
	Email string `json:"email"`
}

func (f *ForgotPassword) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Email, rule.Required, rule.Email))
}

func ShowForgotPassword(r *web.Request) *web.Response {
	return inertia.Render("auth/ForgotPassword")
}

func SendResetLink(r *web.Request) *web.Response {
	form, err := r.Validate[ForgotPassword]()
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.SendResetLink[models.User](r, form.Email); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "If that email has an account, we've sent it a reset link.")

	return web.Back()
}
```

<!-- The handler flashes its status with `inertia.Flash` before it redirects, so the forgot password page receives the message in its `flash` field. To learn more, check out the Inertia guide's section on [flash data](inertia.md#flash-data). -->
핸들러는 리다이렉트 전에 `inertia.Flash`로 상태를 플래시하므로 비밀번호 찾기 페이지의 `flash` 필드에서 메시지를 받습니다. 자세한 내용은 Inertia 가이드의 [flash data](inertia.md#flash-data)를 참고하세요.

<!-- When no user matches the email, `SendResetLink` sends nothing and returns `nil`, so the response never reveals whether an account exists. Keep your status message identical in both cases. If the user requests another link within 60 seconds, `SendResetLink` skips sending; otherwise, the new link replaces the previous one. -->
이메일과 일치하는 사용자가 없으면 `SendResetLink`는 아무것도 보내지 않고 `nil`을 반환하므로 응답에서 계정 존재 여부를 드러내지 않습니다. 두 경우의 상태 메시지를 동일하게 유지하세요. 60초 안에 다시 요청하면 `SendResetLink`는 전송을 건너뛰며, 이후 요청한 새 링크는 이전 링크를 대체합니다.

<a name="resetting-the-password"></a>
<!-- ## Resetting the password -->
## Resetting the password

<!-- The link in the email opens your `password.reset` route. The reset token arrives in the `{token}` route parameter and the email address arrives in the query string, as in `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`. -->
이메일의 링크는 `password.reset` 라우트를 엽니다. `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`처럼 토큰은 `{token}` 라우트 파라미터, 이메일 주소는 쿼리 문자열로 전달됩니다.

<!-- Your reset page should show a form with the email, a new password and its confirmation, and the token in a hidden field. When the user submits it, pass the form's values to `auth.ResetPassword`: -->
재설정 페이지에는 이메일, 새 비밀번호와 확인값, 숨김 필드의 토큰을 포함한 폼을 표시하세요. 제출 시 폼 값을 `auth.ResetPassword`에 전달합니다.

```go
package passwords

import (
	"go.laravel.com/auth"
	"go.laravel.com/hash"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type NewPassword struct {
	Token    string `json:"token"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (f *NewPassword) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Token, rule.Required),
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}

func ShowResetPassword(r *web.Request) *web.Response {
	return inertia.Render("auth/ResetPassword", inertia.Props{
		"token": r.PathValue("token"),
		"email": r.URL.Query().Get("email"),
	})
}

func ResetPassword(r *web.Request) *web.Response {
	form, err := r.Validate[NewPassword]()
	if err != nil {
		return web.Fail(err)
	}

	if _, err := auth.ResetPassword[models.User](r, form.Email, form.Token, form.Password); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Your password has been reset.")

	return web.RedirectRoute("login")
}
```

<!-- Make the email field read-only, with `autocomplete="username"`, so a password manager saves the new password for that account. -->
비밀번호 관리자가 해당 계정의 새 비밀번호를 저장할 수 있도록 이메일 필드를 읽기 전용으로 만들고 `autocomplete="username"`을 지정하세요.

<!-- `ResetPassword` verifies the reset token, stores the new password, and returns the user. Each reset token is single-use and valid for 60 minutes. If a reset token is invalid or expired, `ResetPassword` returns a validation error on the `email` field with the message "This password reset token is invalid.", so display errors for that field. Like [changing a password](authentication.md#changing-a-password), a reset logs the user out on every device. -->
`ResetPassword`는 토큰을 검증하고 새 비밀번호를 저장한 뒤 사용자를 반환합니다. 각 토큰은 한 번만 사용할 수 있고 60분간 유효합니다. 토큰이 잘못됐거나 만료되면 `ResetPassword`가 `email` 필드에 "This password reset token is invalid."라는 유효성 검증 오류를 반환하므로 해당 필드의 오류를 표시하세요. [changing a password](authentication.md#changing-a-password)처럼 재설정도 모든 기기에서 사용자를 로그아웃시킵니다.

<a name="logging-the-user-in-after-a-reset"></a>
<!-- ### Logging the user in after a reset -->
### Logging the user in after a reset

<!-- `ResetPassword` doesn't log the user in. To log them in instead of sending them to the login page, pass the user that `ResetPassword` returns to `auth.LoginWithTwoFactor` so users who have enabled [two-factor authentication](two-factor-authentication.md) still need to enter a code: -->
`ResetPassword`는 사용자를 로그인시키지 않습니다. 사용자를 로그인 페이지로 보내는 대신 로그인시키려면 `ResetPassword`가 반환하는 사용자를 `auth.LoginWithTwoFactor`에 전달합니다. 그러면 [two-factor authentication](two-factor-authentication.md)을 활성화한 사용자도 코드를 입력해야 합니다:

```go
func ResetPassword(r *web.Request) *web.Response {
	form, err := r.Validate[NewPassword]()
	if err != nil {
		return web.Fail(err)
	}

	user, err := auth.ResetPassword[models.User](r, form.Email, form.Token, form.Password)
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.LoginWithTwoFactor(r, user, false); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("dashboard")
}
```

<a name="checking-a-link-before-showing-the-form"></a>
<!-- ### Checking a link before showing the form -->
### Checking a link before showing the form

<!-- A user may open an expired or already-used link. To notify them before they enter a new password, call `auth.ValidateResetToken` in the reset page's handler. It returns the matching user without consuming the token. If the link is invalid, check for `auth.ErrInvalidResetToken` with `errors.Is`: -->
사용자가 만료되었거나 이미 사용된 링크를 열 수 있습니다. 새 비밀번호를 입력하기 전에 이를 알리려면 재설정 페이지의 핸들러에서 `auth.ValidateResetToken`을 호출합니다. 이 함수는 토큰을 소비하지 않고 일치하는 사용자를 반환합니다. 링크가 유효하지 않으면 `errors.Is`로 `auth.ErrInvalidResetToken`을 확인합니다:

```go
import "errors"

func ShowResetPassword(r *web.Request) *web.Response {
	token, email := r.PathValue("token"), r.URL.Query().Get("email")

	_, err := auth.ValidateResetToken[models.User](r, email, token)
	if errors.Is(err, auth.ErrInvalidResetToken) {
		return inertia.Render("auth/ResetLinkExpired")
	}
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("auth/ResetPassword", inertia.Props{"token": token, "email": email})
}
```

<a name="customizing-the-reset-email"></a>
<!-- ## Customizing the reset email -->
## Customizing the reset email

<!-- By default, Laravel sends password reset links with the built-in `auth.ResetPasswordEmail` mailable, which uses the subject "Reset your password" and renders with Laravel's [mail layout](mail.md#customizing-the-layout). -->
Laravel은 기본적으로 "Reset your password" 제목과 Laravel [mail layout](mail.md#customizing-the-layout)을 사용하는 내장 `auth.ResetPasswordEmail` Mailable로 링크를 보냅니다.

<!-- To customize the email's wording without writing a mailable of your own, run `vendor:publish` with the `auth` namespace and the view's name: -->
Mailable을 직접 작성하지 않고 문구만 수정하려면 `auth` 네임스페이스와 뷰 이름으로 `vendor:publish`를 실행하세요.

```shell
laravel vendor:publish auth reset-password
```

<!-- The command copies Laravel's view to `resources/views/vendor/auth/reset-password.html`. Edit that file to fit your brand, and Laravel renders your copy whenever it sends a reset email. The view receives `.URL` for the reset link and `.Minutes` for the expiration window. -->
명령어는 Laravel 뷰를 `resources/views/vendor/auth/reset-password.html`로 복사합니다. 이 파일을 브랜드에 맞게 수정하면 재설정 이메일 전송 시 수정한 뷰를 렌더링합니다. 뷰에는 링크인 `.URL`과 유효 기간인 `.Minutes`가 전달됩니다.

<!-- To change the subject, or to send a [mailable](mail.md#writing-mailables) of your own, such as a `mails.ResetPassword` email that greets the user by name, call `auth.SendResetLinkWith` in place of `SendResetLink`. It generates a reset token and passes the user and their reset link to your function, so you can queue the email. Like `SendResetLink`, it calls your function only when the email belongs to a user who hasn't requested a link within the last minute: -->
제목을 바꾸거나 이름으로 인사하는 `mails.ResetPassword` 같은 자체 [mailable](mail.md#writing-mailables)을 보내려면 `SendResetLink` 대신 `auth.SendResetLinkWith`를 호출하세요. 토큰을 생성하고 사용자와 재설정 링크를 함수에 전달하므로 이메일을 큐에 넣을 수 있습니다. `SendResetLink`처럼 최근 1분 동안 링크를 요청하지 않은 사용자의 이메일인 경우에만 함수를 호출합니다.

```go
err := auth.SendResetLinkWith(
	r,
	form.Email,
	func(ctx context.Context, user *models.User, link string) error {
		return mail.To(user).Queue(ctx, mails.ResetPassword{Name: user.Name, Link: link})
	},
)
```

<!-- Because a reset link allows changing the user's password, keep it out of your logs and unencrypted storage. Queue the email with `mail.To(..).Queue(..)`, which encrypts queued mail, rather than placing the link in a plain [queued job](queues.md). -->
재설정 링크로 비밀번호를 변경할 수 있으므로 로그나 암호화하지 않은 저장소에 남기지 마세요. 일반 [queued job](queues.md)에 링크를 넣지 말고 큐 메일을 암호화하는 `mail.To(..).Queue(..)`를 사용하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a password reset, give your application a [mail fake](mail.md#testing), read the reset token from the link in the queued `auth.ResetPasswordEmail`, and submit the reset form with it: -->
비밀번호 재설정을 테스트하려면 애플리케이션에 [mail fake](mail.md#testing)를 설정하고 큐에 담긴 `auth.ResetPasswordEmail`의 링크에서 토큰을 읽어 재설정 폼에 제출하세요.

```go
package feature_test

import (
	"net/url"
	"strings"
	"testing"

	"go.laravel.com/auth"
	"go.laravel.com/mailtest"

	"app/database/factories"
	"app/tests"
)

func TestUsersCanResetTheirPassword(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	user := client.Create(factories.User)

	client.Post("/forgot-password", url.Values{"email": {user.Email}}).AssertRedirect("/")

	sent := emails.Queued[auth.ResetPasswordEmail]()
	link, _ := url.Parse(sent[0].Mailable.URL)
	token := strings.TrimPrefix(link.Path, "/reset-password/")

	client.Post("/reset-password", url.Values{
		"token":                 {token},
		"email":                 {user.Email},
		"password":              {"new-password"},
		"password_confirmation": {"new-password"},
	}).AssertRedirect("/login")
}
```
