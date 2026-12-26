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
2단계 인증은 사용자 계정에 두 번째 보안 계층을 추가합니다. 누군가 사용자의 비밀번호를 알아내더라도 사용자 휴대전화의 인증 앱에서 생성한 6자리 코드를 입력하지 않으면 로그인할 수 없습니다. 사용자가 인증 앱에 접근할 수 없게 되면 대신 복구 코드 중 하나를 사용해 로그인할 수 있습니다.

<!-- Laravel generates the QR code users scan to pair their authenticator app and verifies both time-based and recovery codes. Your application provides a settings page where users manage their authenticator and a challenge page where they enter a code to finish logging in. -->
Laravel은 사용자가 인증 앱을 연결하기 위해 스캔하는 QR 코드를 생성하고, 시간 기반 코드와 복구 코드를 모두 검증합니다. 애플리케이션은 사용자가 인증 앱을 관리하는 설정 페이지와 로그인을 완료하기 위해 코드를 입력하는 챌린지 페이지를 제공합니다.

<a name="setting-up"></a>
<!-- ## Setting up -->
## Setting up

<!-- Once you've set up [session authentication](authentication.md), add a nullable text column to your `users` table in a [migration](migrations.md): -->
[session authentication](authentication.md)을 설정한 후 [migration](migrations.md)에서 `users` 테이블에 nullable 텍스트 컬럼을 추가합니다:

```go
db.From(ctx).Schema().Alter(ctx, "users", func(table *db.Blueprint) {
	table.Text("two_factor").Nullable()
})
```

<!-- Next, add the corresponding field to your `User` model in `models/user.go` and implement `auth.TwoFactorAuthenticatable` with value receivers. This [encrypted column](encryption.md) stores the user's authenticator secret and unused recovery codes, and remains `nil` until the user confirms setup: -->
다음으로 `models/user.go`의 `User` 모델에 해당 필드를 추가하고 값 리시버를 사용해 `auth.TwoFactorAuthenticatable`을 구현합니다. 이 [encrypted column](encryption.md)은 사용자의 인증 앱 비밀 키와 사용하지 않은 복구 코드를 저장하며, 사용자가 설정을 확인할 때까지 `nil`로 유지됩니다:

```go
package models

import (
	"go.laravel.com/auth"
	"go.laravel.com/crypt"
)

type User struct {
	ID            int64                                       `json:"id"`
	Name          string                                      `json:"name"`
	Email         string                                      `json:"email"`
	Password      string                                      `json:"-"`
	RememberToken *string                                     `json:"-"`
	TwoFactor     *crypt.Encrypted[auth.TwoFactorCredentials] `json:"-"`
	// ...
}

func (u User) TwoFactorAccount() string {
	return u.Email
}

func (u User) TwoFactorCredentials() *auth.TwoFactorCredentials {
	if u.TwoFactor == nil {
		return nil
	}

	return &u.TwoFactor.Value
}
```

<!-- `TwoFactorAccount` returns the account label shown in the user's authenticator app when they scan the QR code (typically their email address). To check whether a user has enabled two-factor authentication, call `auth.HasTwoFactor(user)`, which returns `false` until the user confirms setup. -->
`TwoFactorAccount`는 사용자가 QR 코드를 스캔할 때 인증 앱에 표시되는 계정 레이블을 반환합니다. 일반적으로 사용자의 이메일 주소입니다. 사용자가 2단계 인증을 활성화했는지 확인하려면 `auth.HasTwoFactor(user)`을 호출합니다. 이 메서드는 사용자가 설정을 확인할 때까지 `false`를 반환합니다.

<a name="challenging-users-at-login"></a>
<!-- ## Challenging users at login -->
## Challenging users at login

<!-- Your [login handler](authentication.md#attempting-a-login) stays the same. When a user has enabled two-factor authentication, `auth.Attempt` starts a pending challenge and returns `auth.ErrTwoFactorRequired` while keeping the user a guest until they enter a valid code. Returning `web.Fail(err)` redirects browser requests to your `two-factor.challenge` route or responds with `{"two_factor": true}` for JSON requests. If your handler inspects non-nil errors to log or count failed sign-ins, check `errors.Is(err, auth.ErrTwoFactorRequired)` so a pending challenge isn't treated as a failed login. -->
[login handler](authentication.md#attempting-a-login)는 그대로 유지됩니다. 사용자가 2단계 인증을 활성화한 경우 `auth.Attempt`는 대기 중인 챌린지를 시작하고 `auth.ErrTwoFactorRequired`를 반환하며, 사용자가 유효한 코드를 입력할 때까지 게스트 상태로 유지합니다. `web.Fail(err)`를 반환하면 브라우저 요청은 `two-factor.challenge` 라우트로 리디렉션되고 JSON 요청에는 `{"two_factor": true}`로 응답합니다. 핸들러가 로그인 실패를 기록하거나 집계하기 위해 nil이 아닌 오류를 검사한다면, 대기 중인 챌린지를 로그인 실패로 처리하지 않도록 `errors.Is(err, auth.ErrTwoFactorRequired)`를 확인합니다.

<!-- Calling `auth.Login` directly signs the user in immediately. If you sign a user in manually, such as in a [password reset handler](passwords.md#logging-the-user-in-after-a-reset), use `auth.LoginWithTwoFactor(r, user, false)` to ask for a code when the user has enabled two-factor authentication. -->
`auth.Login`을 직접 호출하면 사용자가 즉시 로그인됩니다. [password reset handler](passwords.md#logging-the-user-in-after-a-reset)에서처럼 사용자를 수동으로 로그인시키는 경우에는 사용자가 2단계 인증을 활성화했을 때 코드를 요청하도록 `auth.LoginWithTwoFactor(r, user, false)`를 사용합니다.

<!-- Add the challenge routes alongside your login routes in `routes/web.go`, naming the GET route `two-factor.challenge` so Laravel redirects users there after they submit their password: -->
`routes/web.go`에서 로그인 라우트 옆에 챌린지 라우트를 추가하고 GET 라우트의 이름을 `two-factor.challenge`로 지정합니다. 그러면 사용자가 비밀번호를 제출한 후 Laravel이 해당 라우트로 리디렉션합니다:

```go
route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
	route.Get("/two-factor-challenge", twofactor.ShowChallenge).Name("two-factor.challenge")
	route.Post("/two-factor-challenge", twofactor.Challenge)
})
```

<!-- In `http/handlers/twofactor/twofactor.go`, check `auth.ChallengedUser[models.User](r)` before displaying the challenge form, and pass the submitted code to `auth.CompleteTwoFactorChallenge`: -->
`http/handlers/twofactor/twofactor.go`에서 인증 확인 폼을 표시하기 전에 `auth.ChallengedUser[models.User](r)`을 확인하고, 제출된 코드를 `auth.CompleteTwoFactorChallenge`에 전달합니다:

```go
package twofactor

import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

func ShowChallenge(r *web.Request) *web.Response {
	user, err := auth.ChallengedUser[models.User](r)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		return web.RedirectRoute("login")
	}

	return inertia.Render("Auth/TwoFactorChallenge", inertia.Props{})
}

type ChallengeForm struct {
	Code string `json:"code"`
}

func (f *ChallengeForm) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Code, rule.Required))
}

func Challenge(r *web.Request) *web.Response {
	form, err := r.Validate[ChallengeForm]()
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.CompleteTwoFactorChallenge(r, form.Code); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntendedRoute("dashboard")
}
```

<!-- Use a text input on the challenge form so users can enter codes with a leading zero or paste a recovery code. Each code may only be used once, and Laravel excludes `code` from flashed old input if verification fails. When the code is valid, Laravel signs the user in and honors the "remember me" option from the login form. -->
인증 확인 폼에 텍스트 입력란을 사용하여 사용자가 앞에 0이 있는 코드를 입력하거나 복구 코드를 붙여넣을 수 있도록 합니다. 각 코드는 한 번만 사용할 수 있으며, 검증에 실패하면 Laravel은 플래시된 이전 입력에서 `code`를 제외합니다. 코드가 유효하면 Laravel은 사용자를 로그인시키고 로그인 폼의 "remember me" 옵션을 적용합니다.

<!-- Display validation errors on the `code` field. Laravel limits each account to five code attempts per minute, even if the user starts a new login. After ten minutes, the pending challenge expires and `auth.ChallengedUser` returns `nil`, so make sure your login page displays the session's `status` message to explain why they need to sign in again. -->
`code` 필드에 유효성 검증 오류를 표시합니다. Laravel은 사용자가 새로 로그인을 시작하더라도 각 계정의 코드 입력 시도를 분당 5회로 제한합니다. 10분이 지나면 대기 중인 인증 확인이 만료되고 `auth.ChallengedUser`가 `nil`을 반환합니다. 따라서 사용자가 다시 로그인해야 하는 이유를 알 수 있도록 로그인 페이지에 세션의 `status` 메시지를 표시해야 합니다.

<!-- When a login request expects JSON, Laravel responds with `{"two_factor": true}` instead of redirecting. The client should then submit the code to your challenge route using the same session. An invalid code returns a `422` response and too many attempts return a `429`, while your challenge handler chooses the success response (for example, returning JSON instead of the redirect shown above). -->
로그인 요청이 JSON을 기대하는 경우 Laravel은 리다이렉트하는 대신 `{"two_factor": true}`로 응답합니다. 그러면 클라이언트는 동일한 세션을 사용하여 인증 확인 라우트에 코드를 제출해야 합니다. 유효하지 않은 코드에는 `422` 응답이 반환되고, 시도 횟수가 너무 많으면 `429`가 반환됩니다. 성공 응답은 인증 확인 핸들러에서 선택합니다. 예를 들어 위에 표시된 리다이렉트 대신 JSON을 반환할 수 있습니다.

<a name="managing-two-factor-authentication"></a>
<!-- ## Managing two-factor authentication -->
## Managing two-factor authentication

<!-- To let users enable, confirm, or disable two-factor authentication and view their recovery codes, register your security settings routes in `routes/web.go`. Because these routes manage sensitive account settings, you may protect them with [password confirmation](authentication.md#password-confirmation) using the `auth.RequirePassword` middleware: -->
사용자가 2단계 인증을 활성화, 확인 또는 비활성화하고 복구 코드를 볼 수 있도록 `routes/web.go`에 보안 설정 라우트를 등록합니다. 이 라우트는 민감한 계정 설정을 관리하므로 `auth.RequirePassword` 미들웨어를 사용하여 [password confirmation](authentication.md#password-confirmation)으로 보호할 수 있습니다:

```go
route.Middleware(auth.RequirePassword{}).Group(func(route *routing.Router) {
	route.Get("/settings/two-factor", twofactor.Show)
	route.Post("/settings/two-factor", twofactor.Enable)
	route.Post("/settings/two-factor/confirm", twofactor.Confirm)
	route.Post("/settings/two-factor/recovery-codes", twofactor.RegenerateRecoveryCodes)
	route.Delete("/settings/two-factor", twofactor.Disable)
})
```

<!-- The sections below walk through implementing each of these handlers. -->
아래 섹션에서는 각 핸들러를 구현하는 과정을 설명합니다.

<a name="displaying-the-qr-code"></a>
<!-- ### Displaying the QR code -->
### Displaying the QR code

<!-- When the user chooses to enable two-factor authentication, call `auth.EnableTwoFactor` to start setup. Laravel keeps the pending setup in the session, so refreshing the page displays the same QR code. In `http/handlers/twofactor/twofactor.go`, pass the QR code and manual setup key to your page: -->
사용자가 2단계 인증을 활성화하도록 선택하면 `auth.EnableTwoFactor`을 호출하여 설정을 시작합니다. Laravel은 대기 중인 설정을 세션에 유지하므로 페이지를 새로 고쳐도 동일한 QR 코드가 표시됩니다. `http/handlers/twofactor/twofactor.go`에서 QR 코드와 수동 설정 키를 페이지에 전달합니다:

```go
func Enable(r *web.Request) *web.Response {
	if err := auth.EnableTwoFactor(r); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func Show(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	pending, err := auth.PendingTwoFactorSetup(r)
	if err != nil {
		return web.Fail(err)
	}

	var setup any
	if pending != nil {
		svg, err := pending.QRCodeSVG()
		if err != nil {
			return web.Fail(err)
		}

		setup = map[string]string{
			"qrCode": svg,
			"key":    pending.Secret(),
		}
	}

	var recoveryCodes any
	if credentials := user.TwoFactorCredentials(); credentials != nil {
		recoveryCodes = credentials.RecoveryCodes()
	}

	return inertia.Render("Settings/TwoFactor", inertia.Props{
		"setup":         setup,
		"recoveryCodes": recoveryCodes,
	})
}
```

<!-- When `setup` is present, display the SVG and ask the user to scan it with their authenticator app, or enter the setup key manually if they can't scan it. A `null` value for `recoveryCodes` means the user hasn't enabled two-factor authentication yet, while an empty list means they've used all of their recovery codes. -->
`setup`이 있으면 SVG를 표시하고 사용자에게 인증 앱으로 스캔하도록 요청합니다. 스캔할 수 없는 경우에는 설정 키를 직접 입력하도록 요청합니다. `recoveryCodes`의 값이 `null`이면 사용자가 아직 2단계 인증을 활성화하지 않았다는 뜻이며, 빈 목록이면 복구 코드를 모두 사용했다는 뜻입니다.

<!-- With Inertia, enable [history encryption](inertia.md#history-encryption) and clear the history on logout to keep these values out of reach of the browser's back button. -->
Inertia에서는 브라우저의 뒤로 가기 버튼으로 이 값에 접근할 수 없도록 [history encryption](inertia.md#history-encryption)을 활성화하고 로그아웃할 때 기록을 지우세요.

<a name="confirming-setup"></a>
<!-- ### Confirming setup -->
### Confirming setup

<!-- Before requiring a code at login, make sure the user can generate one. Ask them to enter the first code from their app and pass it to `auth.ConfirmTwoFactor`: -->
로그인할 때 코드를 요구하기 전에 사용자가 코드를 생성할 수 있는지 확인하세요. 사용자에게 앱의 첫 번째 코드를 입력하도록 요청하고 이를 `auth.ConfirmTwoFactor`에 전달합니다:

```go
type ConfirmTwoFactor struct {
	Code string `json:"code"`
}

func (ConfirmTwoFactor) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (f *ConfirmTwoFactor) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Code, rule.Required))
}

func Confirm(r *web.Request) *web.Response {
	form, err := r.Validate[ConfirmTwoFactor]()
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.ConfirmTwoFactor(r, form.Code); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- Once the code matches, Laravel enables two-factor authentication and generates eight recovery codes. Because `Confirm` redirects back to your settings page, the codes are now available on `user.TwoFactorCredentials()` via `RecoveryCodes()`: -->
코드가 일치하면 Laravel은 2단계 인증을 활성화하고 복구 코드 여덟 개를 생성합니다. `Confirm`이 설정 페이지로 리다이렉트하므로 이제 `user.TwoFactorCredentials()`에서 `RecoveryCodes()`를 통해 코드에 접근할 수 있습니다:

```go
if credentials := user.TwoFactorCredentials(); credentials != nil {
	codes := credentials.RecoveryCodes()
	// ...
}
```

<!-- In your UI, you should typically only reveal recovery codes right after the user confirms setup (or when they explicitly choose to view or regenerate them) and ask them to save the codes somewhere they can access without their phone. -->
UI에서는 일반적으로 사용자가 설정을 확인한 직후에만 복구 코드를 표시하고, 휴대폰 없이도 접근할 수 있는 곳에 코드를 저장하도록 요청해야 합니다. 사용자가 명시적으로 코드를 보거나 다시 생성하도록 선택한 경우에도 코드를 표시합니다.

<a name="regenerating-recovery-codes"></a>
<!-- ### Regenerating recovery codes -->
### Regenerating recovery codes

<!-- If the user loses their codes or uses the last one, call `auth.RegenerateRecoveryCodes`. The new codes replace all previous codes immediately: -->
사용자가 코드를 잃어버리거나 마지막 코드를 사용한 경우 `auth.RegenerateRecoveryCodes`을 호출합니다. 새 코드는 이전 코드를 모두 즉시 대체합니다:

```go
func RegenerateRecoveryCodes(r *web.Request) *web.Response {
	if err := auth.RegenerateRecoveryCodes(r); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<a name="disabling-two-factor-authentication"></a>
<!-- ### Disabling two-factor authentication -->
### Disabling two-factor authentication

<!-- To cancel a pending setup or turn off two-factor authentication, call `auth.DisableTwoFactor`. If the user has already confirmed setup, Laravel removes their authenticator secret and remaining recovery codes and signs them out of their other browser sessions: -->
진행 중인 설정을 취소하거나 2단계 인증을 비활성화하려면 `auth.DisableTwoFactor`을 호출합니다. 사용자가 이미 설정을 확인했다면 Laravel은 인증 앱의 비밀 키와 남은 복구 코드를 삭제하고 다른 브라우저 세션에서 사용자를 로그아웃합니다:

```go
func Disable(r *web.Request) *web.Response {
	if err := auth.DisableTwoFactor(r); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- To pair a new phone, the user must first disable two-factor authentication. Calling `auth.EnableTwoFactor` while it's already on won't generate a new QR code. When the user [enables it again](#displaying-the-qr-code), ask them to scan the QR code with their new phone and [confirm setup](#confirming-setup). Until they do, their password alone is enough to sign in. -->
새 휴대폰을 연결하려면 사용자가 먼저 2단계 인증을 비활성화해야 합니다. 이미 활성화된 상태에서 `auth.EnableTwoFactor`을 호출해도 새 QR 코드는 생성되지 않습니다. 사용자가 2단계 인증을 다시 활성화하면([enables it again](#displaying-the-qr-code)) 새 휴대폰으로 QR 코드를 스캔하고 설정을 확인하도록([confirm setup](#confirming-setup)) 요청하세요. 설정을 확인하기 전까지는 비밀번호만으로 로그인할 수 있습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test setup without scanning a QR code, call `TwoFactorCode` on the response that started setup. It returns the six-digit code the user's authenticator app would display now. Because the test client carries cookies across requests, Laravel finds the pending setup in the same session: -->
QR 코드를 스캔하지 않고 설정을 테스트하려면 설정을 시작한 응답에서 `TwoFactorCode`를 호출합니다. 이 메서드는 사용자의 인증 앱에 현재 표시될 여섯 자리 코드를 반환합니다. 테스트 클라이언트가 요청 간에 쿠키를 유지하므로 Laravel은 동일한 세션에서 진행 중인 설정을 찾습니다:

```go
package feature_test

import (
	"net/url"
	"testing"

	"go.laravel.com/auth"

	"app/database/factories"
	"app/tests"
)

func TestUsersCanEnableTwoFactor(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	setup := client.ActingAs(&user).
		PasswordConfirmed().
		Post("/settings/two-factor", nil)

	client.ActingAs(&user).
		From("/settings/two-factor").
		Post("/settings/two-factor/confirm", url.Values{
			"code": {setup.TwoFactorCode()},
		}).
		AssertRedirectBack().
		AssertValid()

	client.Refresh(&user)

	if !auth.HasTwoFactor(&user) {
		t.Fatal("expected two-factor authentication to be enabled")
	}
}
```

<!-- If you're testing login, you may skip setup entirely. Create a user with `auth.GenerateTwoFactorCredentials(client.Context())` and submit the code returned by `CurrentCode(client.Context())`: -->
로그인을 테스트하는 경우 설정을 완전히 건너뛸 수 있습니다. `auth.GenerateTwoFactorCredentials(client.Context())`으로 사용자를 생성하고 `CurrentCode(client.Context())`이 반환하는 코드를 제출합니다:

```go
package feature_test

import (
	"net/url"
	"testing"

	"go.laravel.com/auth"
	"go.laravel.com/crypt"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestALoginRequiresBothFactors(t *testing.T) {
	client := tests.New(t)

	credentials, err := auth.GenerateTwoFactorCredentials(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	user := client.Create(factories.User, func(u *models.User) {
		u.TwoFactor = new(crypt.NewEncrypted(credentials))
	})

	client.Post("/login", url.Values{
		"email":    {user.Email},
		"password": {"password"},
	}).
		AssertRedirect("/two-factor-challenge").
		AssertGuest()

	client.Post("/two-factor-challenge", url.Values{
		"code": {credentials.CurrentCode(client.Context())},
	}).
		AssertAuthenticatedAs(&user)
}
```
