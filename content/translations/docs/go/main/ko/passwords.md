<!-- # Resetting passwords -->
# Resetting passwords

<!--
- [Introduction](#introduction)
- [Preparing your application](#preparing-your-application)
- [Routing](#routing)
- [Sending reset links](#sending-reset-links)
    - [Changing Laravel's email](#changing-laravels-email)
    - [Sending your own email](#sending-your-own-email)
- [Resetting the password](#resetting-the-password)
    - [Logging the user in after a reset](#logging-the-user-in-after-a-reset)
    - [Checking a link before showing the form](#checking-a-link-before-showing-the-form)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Preparing your application](#preparing-your-application)
- [Routing](#routing)
- [Sending reset links](#sending-reset-links)
    - [Changing Laravel's email](#changing-laravels-email)
    - [Sending your own email](#sending-your-own-email)
- [Resetting the password](#resetting-the-password)
    - [Logging the user in after a reset](#logging-the-user-in-after-a-reset)
    - [Checking a link before showing the form](#checking-a-link-before-showing-the-form)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most web applications let users reset a forgotten password. For example, a user who can't remember their password asks for a reset link on your forgot password page, opens the email that Laravel sends them, and picks a new password. Laravel creates and checks the reset tokens, sends the email, and saves the new password, so your application only provides the routes and the forms. -->
대부분의 웹 애플리케이션에서는 사용자가 잊어버린 비밀번호를 재설정할 수 있습니다. 예를 들어, 비밀번호가 기억나지 않는 사용자는 비밀번호 찾기 페이지에서 재설정 링크를 요청하고, Laravel이 보낸 이메일을 열어 새 비밀번호를 선택합니다. Laravel이 재설정 토큰을 생성하고 확인하며, 이메일을 보내고 새 비밀번호를 저장하므로 애플리케이션에서는 라우트와 폼만 제공하면 됩니다.

<!-- Before you start, set up [authentication](authentication.md), so users can log in. -->
시작하기 전에 사용자가 로그인할 수 있도록 [authentication](authentication.md)을 설정하세요.

<a name="preparing-your-application"></a>
<!-- ## Preparing your application -->
## Preparing your application

<!-- Laravel keeps reset tokens in your [cache](cache.md). When you run more than one server, use a store that every server shares, such as `database`, not `memory`. -->
Laravel은 재설정 토큰을 [cache](cache.md)에 보관합니다. 서버를 두 대 이상 운영할 때는 `memory`가 아닌 `database`처럼 모든 서버가 공유하는 저장소를 사용하세요.

<!-- Reset links start with the request's host. The [`TrustHosts`](middleware.md#trusting-hosts) middleware, which runs by default, rejects requests for hosts other than your `APP_URL`'s host and its subdomains. Set `APP_URL` to your production URL, so a forged `Host` header can't point a reset link at another site. -->
재설정 링크는 요청의 호스트로 시작합니다. 기본적으로 실행되는 [`TrustHosts`](middleware.md#trusting-hosts) 미들웨어는 `APP_URL`의 호스트와 그 하위 도메인 이외의 호스트에 대한 요청을 거부합니다. 위조된 `Host` 헤더로 인해 재설정 링크가 다른 사이트를 가리키지 않도록 `APP_URL`를 프로덕션 URL로 설정하세요.

<a name="routing"></a>
<!-- ## Routing -->
## Routing

<!-- A reset needs four routes: two to show the forgot password form and send the link, and two to show the reset form and save the new password. Add them to your `routes/web.go`, behind `RedirectIfAuthenticated`, which sends a user who is already logged in to their home page instead. Name the reset form's route `password.reset`, since the links point to it: -->
재설정에는 라우트 네 개가 필요합니다. 두 개는 비밀번호 찾기 폼을 표시하고 링크를 보내는 데 사용하고, 나머지 두 개는 재설정 폼을 표시하고 새 비밀번호를 저장하는 데 사용합니다. 이미 로그인한 사용자를 대신 홈 페이지로 보내는 `RedirectIfAuthenticated`을 거치도록 이 라우트들을 `routes/web.go`에 추가하세요. 링크가 재설정 폼의 라우트를 가리키므로 해당 라우트의 이름을 `password.reset`로 지정하세요:

```go
import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/middleware"
	"github.com/laravel/go-framework/rate"
	"github.com/laravel/go-framework/routing"

	"app/handlers/passwords"
)

route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
	route.Get("/forgot-password", passwords.ShowForgotPassword)
	route.Post("/forgot-password", passwords.SendResetLink).
		Middleware(middleware.Throttle{Limit: rate.PerMinute(6)})
	route.Get("/reset-password/{token}", passwords.ShowResetPassword).Name("password.reset")
	route.Post("/reset-password", passwords.ResetPassword)
})
```

<!-- The throttle on `POST /forgot-password` matters. Laravel ignores repeat requests for the same user, but without a limit one client could send reset emails to thousands of addresses. -->
`POST /forgot-password`에 대한 요청 제한은 중요합니다. Laravel은 동일한 사용자에 대한 반복 요청을 무시하지만, 제한이 없으면 클라이언트 하나가 수천 개의 주소로 재설정 이메일을 보낼 수 있습니다.

<!-- The rest of this page writes the four handlers in a `passwords` package of your own. -->
이 페이지의 나머지 부분에서는 직접 만든 `passwords` 패키지에 네 개의 핸들러를 작성합니다.

<a name="sending-reset-links"></a>
<!-- ## Sending reset links -->
## Sending reset links

<!-- The forgot password page shows a form with an `email` field. When the user submits it, validate the email and pass it to `auth.SendResetLink`, which emails the user their link: -->
비밀번호 찾기 페이지에는 `email` 필드가 있는 양식이 표시됩니다. 사용자가 양식을 제출하면 이메일의 유효성을 검사하고 `auth.SendResetLink`에 전달하세요. 이 함수는 사용자에게 링크를 이메일로 보냅니다:

```go
package passwords

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type ForgotPassword struct {
	Email string `json:"email"`
}

func (ForgotPassword) Rules() validation.Rules {
	return validation.Rules{"email": {rule.Required, rule.Email}}
}

func ShowForgotPassword(r *web.Request) *web.Response {
	return inertia.Render("auth/ForgotPassword", nil)
}

func SendResetLink(r *web.Request) *web.Response {
	var form ForgotPassword
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	if err := auth.SendResetLink[models.User](r, form.Email); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "If that email has an account, we've sent it a reset link.")

	return web.Back()
}
```

<!-- Inertia pages receive flashed messages in their `flash` field, as [Flash data](inertia.md#flash-data) describes, so the handler flashes its status with `inertia.Flash` before it redirects. -->
[Flash data](inertia.md#flash-data)에서 설명하듯이 Inertia 페이지는 `flash` 필드로 플래시 메시지를 받으므로, 핸들러는 리디렉션하기 전에 `inertia.Flash`로 상태 메시지를 플래시합니다.

<!-- `SendResetLink` sends Laravel's reset email through your [mailer](mail.md), so set up a mailer before you go to production. The email has your application's name, a **Reset password** button, and the link for mail clients where the button doesn't work. It goes to the address that your `User` model's `MailAddress` method returns. The `User` model in new applications already has this method. `SendResetLink` [queues](queues.md) the email, so the request doesn't wait for your mail provider, and a worker sends it. -->
`SendResetLink`는 [mailer](mail.md)를 통해 Laravel의 재설정 이메일을 보내므로, 프로덕션 환경에 배포하기 전에 메일러를 설정하세요. 이메일에는 애플리케이션 이름, **비밀번호 재설정** 버튼, 버튼이 작동하지 않는 메일 클라이언트를 위한 링크가 포함됩니다. 이메일은 `User` 모델의 `MailAddress` 메서드가 반환하는 주소로 전송됩니다. 새 애플리케이션의 `User` 모델에는 이미 이 메서드가 있습니다. `SendResetLink`는 이메일을 [queues](queues.md)하므로, 요청은 메일 제공업체를 기다리지 않으며 워커가 이메일을 보냅니다.

<!-- The link opens your `password.reset` route. The reset token arrives in the route's `{token}` parameter, and the email address arrives in the query string, as in `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`. Each link works once, for 60 minutes. -->
링크는 `password.reset` 라우트를 엽니다. 재설정 토큰은 라우트의 `{token}` 매개변수로 전달되고, 이메일 주소는 `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`와 같이 쿼리 문자열로 전달됩니다. 각 링크는 60분 동안 한 번만 사용할 수 있습니다.

<!-- When no user has the email, `SendResetLink` sends nothing and returns `nil`, so the response doesn't tell anyone who has an account. Keep your status message the same whether or not the account exists, as the handler above does. If the user asks again within a minute of their last link, `SendResetLink` sends nothing. Otherwise, the new link replaces their previous one. -->
해당 이메일을 가진 사용자가 없으면 `SendResetLink`는 아무것도 보내지 않고 `nil`을 반환하므로, 응답은 누구에게도 계정 소유 여부를 알려주지 않습니다. 위 핸들러처럼 계정 존재 여부와 관계없이 상태 메시지를 동일하게 유지하세요. 사용자가 마지막 링크를 받은 후 1분 이내에 다시 요청하면 `SendResetLink`는 아무것도 보내지 않습니다. 그렇지 않으면 새 링크가 이전 링크를 대체합니다.

<!-- Anyone with the reset link can change the user's password, so keep reset links out of your logs. -->
재설정 링크가 있는 사람은 누구나 사용자의 비밀번호를 변경할 수 있으므로, 재설정 링크를 로그에 남기지 마세요.

<a name="changing-laravels-email"></a>
<!-- ### Changing Laravel's email -->
### Changing Laravel's email

<!-- You may want the reset email to sound like the rest of your application, such as a line that tells the user who to contact if they didn't ask for a reset. Laravel renders the email from its `auth::reset-password` view, and your application may replace that view with its own. Run `vendor:publish` with the `auth` namespace and the view's name to copy Laravel's view into your application: -->
사용자가 재설정을 요청하지 않은 경우 누구에게 연락해야 하는지 알려주는 문구를 넣는 등, 재설정 이메일의 어조를 애플리케이션의 나머지 부분과 맞추고 싶을 수 있습니다. Laravel은 `auth::reset-password` 뷰에서 이메일을 렌더링하며, 애플리케이션에서 해당 뷰를 자체 뷰로 교체할 수 있습니다. `auth` 네임스페이스와 뷰 이름을 지정하여 `vendor:publish`을 실행하면 Laravel의 뷰를 애플리케이션으로 복사할 수 있습니다:

```shell
go run . vendor:publish auth reset-password
```

<!-- The command writes `resources/views/vendor/auth/reset-password.html`. Edit that file, and Laravel renders your copy whenever it sends a reset email. The view receives the reset link as `.URL` and how many minutes the link works as `.Minutes`: -->
이 명령은 `resources/views/vendor/auth/reset-password.html` 파일을 작성합니다. 이 파일을 수정하면 Laravel은 재설정 이메일을 보낼 때마다 수정한 사본을 렌더링합니다. 뷰는 재설정 링크를 `.URL`로, 링크를 사용할 수 있는 시간을 분 단위로 `.Minutes`로 받습니다:

```html
{{template "mail::layout" .}}

{{define "content"}}
<h1>Reset your password</h1>
<p>Someone asked to reset the password for your {{config.App.Name}} account.</p>
{{template "mail::button" (dict "Label" "Choose a new password" "URL" .URL)}}
<p>This link expires in {{.Minutes}} minutes. If you didn't ask for it, write to security@example.com.</p>
{{end}}
```

<!-- The email keeps the subject "Reset your password". To change the subject too, or to send the email through another mailable, send [your own email](#sending-your-own-email) instead. To change the buttons and layout that every email shares, check out the mail guide's section on [customizing the layout](mail.md#customizing-the-layout). -->
이메일의 제목은 "비밀번호 재설정"으로 유지됩니다. 제목도 변경하거나 다른 mailable을 통해 이메일을 보내려면 대신 [your own email](#sending-your-own-email)을 보내세요. 모든 이메일에서 공유하는 버튼과 레이아웃을 변경하려면 메일 가이드의 [customizing the layout](mail.md#customizing-the-layout) 섹션을 참고하세요.

<a name="sending-your-own-email"></a>
<!-- ### Sending your own email -->
### Sending your own email

<!-- You may want to send a reset email of your own, such as one that greets the user by name in your application's style. To do so, call `auth.SendResetLinkWith` in place of `SendResetLink`. It takes a function that receives the user and their reset link. Like `SendResetLink`, it calls your function only when the email belongs to a user who hasn't asked for a link within the last minute: -->
애플리케이션의 스타일에 맞춰 사용자의 이름으로 인사하는 이메일처럼, 직접 만든 재설정 이메일을 보내고 싶을 수 있습니다. 그러려면 `SendResetLink` 대신 `auth.SendResetLinkWith`을 호출하세요. 이 함수는 사용자와 해당 사용자의 재설정 링크를 받는 함수를 인수로 받습니다. `SendResetLink`와 마찬가지로, 해당 이메일이 최근 1분 이내에 링크를 요청하지 않은 사용자의 이메일인 경우에만 전달한 함수를 호출합니다:

```go
err := auth.SendResetLinkWith(r, form.Email, func(ctx context.Context, user *models.User, link string) error {
	return mail.To(user).Send(ctx, mails.ResetPassword{Link: link})
})
```

<!-- In this example, `mails.ResetPassword` is a [mailable](mail.md#writing-mailables) of your own that holds the link in a `Link` field. -->
이 예제에서 `mails.ResetPassword`은 `Link` 필드에 링크를 보관하는 직접 만든 [mailable](mail.md#writing-mailables)입니다.

<a name="resetting-the-password"></a>
<!-- ## Resetting the password -->
## Resetting the password

<!-- The reset page shows a form with the email, a new password and its confirmation, and the token in a hidden field. When the user submits it, pass the form's values to `auth.ResetPassword`: -->
재설정 페이지에는 이메일, 새 비밀번호와 비밀번호 확인, 숨겨진 필드의 토큰이 포함된 폼이 표시됩니다. 사용자가 폼을 제출하면 폼의 값을 `auth.ResetPassword`에 전달하세요:

```go
type NewPassword struct {
	Token    string `json:"token"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (NewPassword) Rules() validation.Rules {
	return validation.Rules{
		"token":    {rule.Required},
		"email":    {rule.Required, rule.Email},
		"password": {rule.Required, rule.Min(8), rule.Max(72), rule.Confirmed},
	}
}

func ShowResetPassword(r *web.Request) *web.Response {
	return inertia.Render("auth/ResetPassword", inertia.Props{
		"token": r.PathValue("token"),
		"email": r.Query("email"),
	})
}

func ResetPassword(r *web.Request) *web.Response {
	var form NewPassword
	if err := r.Validate(&form); err != nil {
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
비밀번호 관리자가 해당 계정의 새 비밀번호를 저장하도록 이메일 필드를 읽기 전용으로 만들고 `autocomplete="username"`을 지정하세요.

<!-- `ResetPassword` checks the reset token, stores the new password, and returns the user. When the reset token is wrong, has expired, or was used already, `ResetPassword` returns a validation error that puts "This password reset token is invalid." on the `email` field, so show that field's errors on your reset page. Like [changing a password](authentication.md#changing-a-password), a reset logs the user out on every device. -->
`ResetPassword`은 재설정 토큰을 확인하고 새 비밀번호를 저장한 뒤 사용자를 반환합니다. 재설정 토큰이 잘못되었거나 만료되었거나 이미 사용된 경우, `ResetPassword`은 `email` 필드에 "This password reset token is invalid."라는 메시지를 설정하는 유효성 검사 오류를 반환하므로 재설정 페이지에 해당 필드의 오류를 표시하세요. [changing a password](authentication.md#changing-a-password)와 마찬가지로, 재설정하면 모든 기기에서 사용자가 로그아웃됩니다.

<a name="logging-the-user-in-after-a-reset"></a>
<!-- ### Logging the user in after a reset -->
### Logging the user in after a reset

<!-- `ResetPassword` doesn't log the user in. To log them in instead of sending them to the login page, pass the user it returns to `auth.Login`: -->
`ResetPassword`은 사용자를 로그인시키지 않습니다. 사용자를 로그인 페이지로 보내는 대신 로그인시키려면 반환된 사용자를 `auth.Login`에 전달하세요:

```go
user, err := auth.ResetPassword[models.User](r, form.Email, form.Token, form.Password)
if err != nil {
	return web.Fail(err)
}

if err := auth.Login(r, user, false); err != nil {
	return web.Fail(err)
}

return web.RedirectRoute("dashboard")
```

<a name="checking-a-link-before-showing-the-form"></a>
<!-- ### Checking a link before showing the form -->
### Checking a link before showing the form

<!-- A user may open a link that has expired, or one they already used. To tell them before they type a new password, check the link with `auth.ValidateResetToken` in the reset page's handler. It returns the user whose reset token the link holds, or nil, and leaves the reset token working: -->
사용자가 만료되었거나 이미 사용한 링크를 열 수 있습니다. 새 비밀번호를 입력하기 전에 이를 알려주려면 재설정 페이지의 핸들러에서 `auth.ValidateResetToken`으로 링크를 확인하세요. 이 함수는 링크에 포함된 재설정 토큰에 해당하는 사용자 또는 nil을 반환하며, 재설정 토큰은 계속 사용할 수 있는 상태로 둡니다:

```go
func ShowResetPassword(r *web.Request) *web.Response {
	token, email := r.PathValue("token"), r.Query("email")

	user, err := auth.ValidateResetToken[models.User](r, email, token)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		return inertia.Render("auth/ResetLinkExpired", nil)
	}

	return inertia.Render("auth/ResetPassword", inertia.Props{"token": token, "email": email})
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A test of your reset flow shouldn't send real email, but it does need the link from that email. Give your application a [mail fake](mail.md#testing), which records each email instead of sending it. Then post the email address to `/forgot-password`, read the link from the `auth.ResetPasswordEmail` that the fake recorded as queued, and post the reset form with the reset token from that link: -->
비밀번호 재설정 흐름을 테스트할 때 실제 이메일을 보내서는 안 되지만, 해당 이메일의 링크는 필요합니다. 애플리케이션에 [mail fake](mail.md#testing)를 제공하면 이메일을 보내는 대신 각 이메일을 기록합니다. 그런 다음 이메일 주소를 `/forgot-password`에 POST 요청으로 보내고, 가짜 구현이 대기열에 추가된 것으로 기록한 `auth.ResetPasswordEmail`에서 링크를 읽은 뒤, 해당 링크의 재설정 토큰과 함께 재설정 양식을 POST 요청으로 보내세요:

```go
package feature_test

import (
	"net/url"
	"strings"
	"testing"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/hash"
	"github.com/laravel/go-framework/mailtest"
	"github.com/laravel/go-framework/model"

	"app/models"
	"app/tests"
)

func TestUsersResetTheirPasswordFromTheEmail(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)

	hashed, _ := hash.Make(client.Context(), "old-password")
	user := models.User{Name: "Taylor", Email: "taylor@laravel.com", Password: hashed}
	if err := model.Create(client.Context(), &user); err != nil {
		t.Fatal(err)
	}

	client.Post("/forgot-password", url.Values{"email": {"taylor@laravel.com"}}).AssertRedirect("/")

	sent := emails.Queued[auth.ResetPasswordEmail]()
	if len(sent) != 1 || !sent[0].HasTo("taylor@laravel.com") {
		t.Fatalf("queued %d reset emails, want one to taylor@laravel.com", len(sent))
	}
	link, _ := url.Parse(sent[0].Mailable.URL)
	token := strings.TrimPrefix(link.Path, "/reset-password/")

	client.Post("/reset-password", url.Values{
		"token":                 {token},
		"email":                 {"taylor@laravel.com"},
		"password":              {"new-password"},
		"password_confirmation": {"new-password"},
	}).AssertRedirect("/login")
}
```
