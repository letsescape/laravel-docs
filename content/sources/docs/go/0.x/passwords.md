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
## Introduction

Laravel includes password reset support for creating and verifying reset tokens, emailing reset links, and updating hashed passwords while leaving the routes and forms under your application's control.

Before getting started, set up [authentication](authentication.md) so users can log in.

<a name="preparing-your-application"></a>
## Preparing your application

Laravel sends password reset emails through your [mailer](mail.md), to the address that your `User` model's `MailAddress` method returns. Add this method to your `User` model in `models/user.go`, as the mail guide's section on [recipients](mail.md#recipients) describes:

```go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}
```

Reset emails are [queued](mail.md#queueing-mail) so the response doesn't wait for your mail provider, which means a [queue worker](queues.md#running-the-worker) must be running to deliver them.

Laravel keeps reset tokens in your default [cache](cache.md) store. When you run more than one server, use a store that every server shares, such as `database` or `redis`, not `memory`.

Reset links start with the request's host. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, so a forged `Host` header can't point a link at another site. If you serve other domains too, add them to your [trusted hosts](middleware.md#trusting-hosts).

<a name="routing"></a>
## Routing

A reset needs four routes: two to show the forgot password form and send the link, and two to show the reset form and save the new password. Add them to `routes/web.go`, pointing at handlers in a `passwords` package of your own, behind `RedirectIfAuthenticated`, which sends a user who is already logged in to their home page instead.

Name the reset form's route `password.reset`, because the links in reset emails [point to it](authentication.md#naming-pages). Each link carries its reset token in the route's `{token}` parameter, so if the `password.reset` route lacks that parameter, the application refuses to start:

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
## Sending reset links

Your forgot password page should show a form with an `email` field. When the user submits it, validate the email and pass it to `auth.SendResetLink`, which emails the user a link to your reset page:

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

The handler flashes its status with `inertia.Flash` before it redirects, so the forgot password page receives the message in its `flash` field. To learn more, check out the Inertia guide's section on [flash data](inertia.md#flash-data).

When no user matches the email, `SendResetLink` sends nothing and returns `nil`, so the response never reveals whether an account exists. Keep your status message identical in both cases. If the user requests another link within 60 seconds, `SendResetLink` skips sending; otherwise, the new link replaces the previous one.

<a name="resetting-the-password"></a>
## Resetting the password

The link in the email opens your `password.reset` route. The reset token arrives in the `{token}` route parameter and the email address arrives in the query string, as in `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`.

Your reset page should show a form with the email, a new password and its confirmation, and the token in a hidden field. When the user submits it, pass the form's values to `auth.ResetPassword`:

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

Make the email field read-only, with `autocomplete="username"`, so a password manager saves the new password for that account.

`ResetPassword` verifies the reset token, stores the new password, and returns the user. Each reset token is single-use and valid for 60 minutes. If a reset token is invalid or expired, `ResetPassword` returns a validation error on the `email` field with the message "This password reset token is invalid.", so display errors for that field. Like [changing a password](authentication.md#changing-a-password), a reset logs the user out on every device.

<a name="logging-the-user-in-after-a-reset"></a>
### Logging the user in after a reset

`ResetPassword` doesn't log the user in. To log them in instead of sending them to the login page, pass the user that `ResetPassword` returns to `auth.LoginWithTwoFactor` so users who have enabled [two-factor authentication](two-factor-authentication.md) still need to enter a code:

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
### Checking a link before showing the form

A user may open an expired or already-used link. To notify them before they enter a new password, call `auth.ValidateResetToken` in the reset page's handler. It returns the matching user without consuming the token. If the link is invalid, check for `auth.ErrInvalidResetToken` with `errors.Is`:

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
## Customizing the reset email

By default, Laravel sends password reset links with the built-in `auth.ResetPasswordEmail` mailable, which uses the subject "Reset your password" and renders with Laravel's [mail layout](mail.md#customizing-the-layout).

To customize the email's wording without writing a mailable of your own, run `vendor:publish` with the `auth` namespace and the view's name:

```shell
laravel vendor:publish auth reset-password
```

The command copies Laravel's view to `resources/views/vendor/auth/reset-password.html`. Edit that file to fit your brand, and Laravel renders your copy whenever it sends a reset email. The view receives `.URL` for the reset link and `.Minutes` for the expiration window.

To change the subject, or to send a [mailable](mail.md#writing-mailables) of your own, such as a `mails.ResetPassword` email that greets the user by name, call `auth.SendResetLinkWith` in place of `SendResetLink`. It generates a reset token and passes the user and their reset link to your function, so you can queue the email. Like `SendResetLink`, it calls your function only when the email belongs to a user who hasn't requested a link within the last minute:

```go
err := auth.SendResetLinkWith(
	r,
	form.Email,
	func(ctx context.Context, user *models.User, link string) error {
		return mail.To(user).Queue(ctx, mails.ResetPassword{Name: user.Name, Link: link})
	},
)
```

Because a reset link allows changing the user's password, keep it out of your logs and unencrypted storage. Queue the email with `mail.To(..).Queue(..)`, which encrypts queued mail, rather than placing the link in a plain [queued job](queues.md).

<a name="testing"></a>
## Testing

To test a password reset, give your application a [mail fake](mail.md#testing), read the reset token from the link in the queued `auth.ResetPasswordEmail`, and submit the reset form with it:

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
