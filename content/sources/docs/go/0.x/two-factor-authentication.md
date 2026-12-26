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
## Introduction

Two-factor authentication adds a second layer of security to your users' accounts. Even if someone learns a user's password, they can't sign in without entering a six-digit code from an authenticator app on the user's phone. If a user loses access to their authenticator app, they may sign in using one of their recovery codes instead.

Laravel generates the QR code users scan to pair their authenticator app and verifies both time-based and recovery codes. Your application provides a settings page where users manage their authenticator and a challenge page where they enter a code to finish logging in.

<a name="setting-up"></a>
## Setting up

Once you've set up [session authentication](authentication.md), add a nullable text column to your `users` table in a [migration](migrations.md):

```go
db.From(ctx).Schema().Alter(ctx, "users", func(table *db.Blueprint) {
	table.Text("two_factor").Nullable()
})
```

Next, add the corresponding field to your `User` model in `models/user.go` and implement `auth.TwoFactorAuthenticatable` with value receivers. This [encrypted column](encryption.md) stores the user's authenticator secret and unused recovery codes, and remains `nil` until the user confirms setup:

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

`TwoFactorAccount` returns the account label shown in the user's authenticator app when they scan the QR code (typically their email address). To check whether a user has enabled two-factor authentication, call `auth.HasTwoFactor(user)`, which returns `false` until the user confirms setup.

<a name="challenging-users-at-login"></a>
## Challenging users at login

Your [login handler](authentication.md#attempting-a-login) stays the same. When a user has enabled two-factor authentication, `auth.Attempt` starts a pending challenge and returns `auth.ErrTwoFactorRequired` while keeping the user a guest until they enter a valid code. Returning `web.Fail(err)` redirects browser requests to your `two-factor.challenge` route or responds with `{"two_factor": true}` for JSON requests. If your handler inspects non-nil errors to log or count failed sign-ins, check `errors.Is(err, auth.ErrTwoFactorRequired)` so a pending challenge isn't treated as a failed login.

Calling `auth.Login` directly signs the user in immediately. If you sign a user in manually, such as in a [password reset handler](passwords.md#logging-the-user-in-after-a-reset), use `auth.LoginWithTwoFactor(r, user, false)` to ask for a code when the user has enabled two-factor authentication.

Add the challenge routes alongside your login routes in `routes/web.go`, naming the GET route `two-factor.challenge` so Laravel redirects users there after they submit their password:

```go
route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
	route.Get("/two-factor-challenge", twofactor.ShowChallenge).Name("two-factor.challenge")
	route.Post("/two-factor-challenge", twofactor.Challenge)
})
```

In `http/handlers/twofactor/twofactor.go`, check `auth.ChallengedUser[models.User](r)` before displaying the challenge form, and pass the submitted code to `auth.CompleteTwoFactorChallenge`:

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

Use a text input on the challenge form so users can enter codes with a leading zero or paste a recovery code. Each code may only be used once, and Laravel excludes `code` from flashed old input if verification fails. When the code is valid, Laravel signs the user in and honors the "remember me" option from the login form.

Display validation errors on the `code` field. Laravel limits each account to five code attempts per minute, even if the user starts a new login. After ten minutes, the pending challenge expires and `auth.ChallengedUser` returns `nil`, so make sure your login page displays the session's `status` message to explain why they need to sign in again.

When a login request expects JSON, Laravel responds with `{"two_factor": true}` instead of redirecting. The client should then submit the code to your challenge route using the same session. An invalid code returns a `422` response and too many attempts return a `429`, while your challenge handler chooses the success response (for example, returning JSON instead of the redirect shown above).

<a name="managing-two-factor-authentication"></a>
## Managing two-factor authentication

To let users enable, confirm, or disable two-factor authentication and view their recovery codes, register your security settings routes in `routes/web.go`. Because these routes manage sensitive account settings, you may protect them with [password confirmation](authentication.md#password-confirmation) using the `auth.RequirePassword` middleware:

```go
route.Middleware(auth.RequirePassword{}).Group(func(route *routing.Router) {
	route.Get("/settings/two-factor", twofactor.Show)
	route.Post("/settings/two-factor", twofactor.Enable)
	route.Post("/settings/two-factor/confirm", twofactor.Confirm)
	route.Post("/settings/two-factor/recovery-codes", twofactor.RegenerateRecoveryCodes)
	route.Delete("/settings/two-factor", twofactor.Disable)
})
```

The sections below walk through implementing each of these handlers.

<a name="displaying-the-qr-code"></a>
### Displaying the QR code

When the user chooses to enable two-factor authentication, call `auth.EnableTwoFactor` to start setup. Laravel keeps the pending setup in the session, so refreshing the page displays the same QR code. In `http/handlers/twofactor/twofactor.go`, pass the QR code and manual setup key to your page:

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

When `setup` is present, display the SVG and ask the user to scan it with their authenticator app, or enter the setup key manually if they can't scan it. A `null` value for `recoveryCodes` means the user hasn't enabled two-factor authentication yet, while an empty list means they've used all of their recovery codes.

With Inertia, enable [history encryption](inertia.md#history-encryption) and clear the history on logout to keep these values out of reach of the browser's back button.

<a name="confirming-setup"></a>
### Confirming setup

Before requiring a code at login, make sure the user can generate one. Ask them to enter the first code from their app and pass it to `auth.ConfirmTwoFactor`:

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

Once the code matches, Laravel enables two-factor authentication and generates eight recovery codes. Because `Confirm` redirects back to your settings page, the codes are now available on `user.TwoFactorCredentials()` via `RecoveryCodes()`:

```go
if credentials := user.TwoFactorCredentials(); credentials != nil {
	codes := credentials.RecoveryCodes()
	// ...
}
```

In your UI, you should typically only reveal recovery codes right after the user confirms setup (or when they explicitly choose to view or regenerate them) and ask them to save the codes somewhere they can access without their phone.

<a name="regenerating-recovery-codes"></a>
### Regenerating recovery codes

If the user loses their codes or uses the last one, call `auth.RegenerateRecoveryCodes`. The new codes replace all previous codes immediately:

```go
func RegenerateRecoveryCodes(r *web.Request) *web.Response {
	if err := auth.RegenerateRecoveryCodes(r); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<a name="disabling-two-factor-authentication"></a>
### Disabling two-factor authentication

To cancel a pending setup or turn off two-factor authentication, call `auth.DisableTwoFactor`. If the user has already confirmed setup, Laravel removes their authenticator secret and remaining recovery codes and signs them out of their other browser sessions:

```go
func Disable(r *web.Request) *web.Response {
	if err := auth.DisableTwoFactor(r); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

To pair a new phone, the user must first disable two-factor authentication. Calling `auth.EnableTwoFactor` while it's already on won't generate a new QR code. When the user [enables it again](#displaying-the-qr-code), ask them to scan the QR code with their new phone and [confirm setup](#confirming-setup). Until they do, their password alone is enough to sign in.

<a name="testing"></a>
## Testing

To test setup without scanning a QR code, call `TwoFactorCode` on the response that started setup. It returns the six-digit code the user's authenticator app would display now. Because the test client carries cookies across requests, Laravel finds the pending setup in the same session:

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

If you're testing login, you may skip setup entirely. Create a user with `auth.GenerateTwoFactorCredentials(client.Context())` and submit the code returned by `CurrentCode(client.Context())`:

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
