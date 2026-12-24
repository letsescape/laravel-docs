# Email Verification

- [Introduction](#introduction)
- [Setting up verification](#setting-up-verification)
- [Sending verification links](#sending-verification-links)
- [Verifying the email](#verifying-the-email)
- [Requiring a verified email](#requiring-a-verified-email)
- [Changing a user's email](#changing-the-email)
- [Customizing the verification email](#customizing-the-verification-email)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Many web applications require users to confirm their email address before they use sensitive features or receive transactional mail. For example, a store might let a new user browse right away, but wait until they've verified their address before they may pay. Laravel can email the user a signed verification link, check the link when they open it, and keep unverified users out of the routes you choose, while your application stays in charge of the routes and the pages.

Before you start, set up [authentication](authentication.md), so users can log in.

<a name="setting-up-verification"></a>
## Setting up verification

To enable email verification, implement `auth.MustVerifyEmail` on your `User` model on top of [`auth.Authenticatable`](authentication.md#your-user-type). `HasVerifiedEmail` reports whether the user has verified their address, and `EmailForVerification` returns the address to verify.

New applications already include the `Email` and `EmailVerifiedAt` fields on `User` in `models/user.go` and create the nullable `email_verified_at` column in the `users` migration. If your application doesn't have these methods, add both to `models/user.go`:

```go
package models

import "time"

type User struct {
	ID              int64      `json:"id"`
	Email           string     `json:"email"`
	EmailVerifiedAt *time.Time `json:"email_verified_at"`
	// ...
}

func (u User) HasVerifiedEmail() bool {
	return u.EmailVerifiedAt != nil
}

func (u User) EmailForVerification() string {
	return u.Email
}
```

Laravel sends verification links with the [mail](mail.md) system, to the address that your `User` model's `MailAddress` method returns. Add this method to your `User` model in `models/user.go`, as the mail guide's section on [recipients](mail.md#recipients) describes:

```go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}
```

Email verification needs three routes behind `Authenticate`, in your `routes/web.go`: a notice page that asks the user to check their inbox, a route that sends a new verification email, and the route that handles the link the user clicks. Throttle the resend and verify routes, so one user can't flood their inbox and no one can guess links. Give each throttle a [bucket](rate-limiting.md#throttling-routes) of its own, so a user who has asked for six new links may still open the latest one:

```go
import (
	"go.laravel.com/auth"
	"go.laravel.com/middleware"
	"go.laravel.com/routing"

	"app/handlers/verification"
)

route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/email/verify", verification.Notice).Name("verification.notice")

	route.Post("/email/verification-notification", verification.Resend).
		Middleware(middleware.ThrottlePerMinute(6).WithBucket("verification-resend"))

	route.Get("/email/verify/{id}/{hash}", verification.Verify).Name("verification.verify").
		Middleware(middleware.ThrottlePerMinute(6).WithBucket("verification-verify"))
})
```

Laravel finds the notice page and the verification route by their [names](authentication.md#naming-pages), so name them `verification.notice` and `verification.verify`. Each verification link carries the user's ID and a hash of their email address in the `{id}` and `{hash}` parameters, so the `verification.verify` route needs both. If it lacks either one, the application refuses to start and reports the missing parameter.

<a name="sending-verification-links"></a>
## Sending verification links

Send the first link as soon as a user signs up, by passing the new user to `auth.SendVerificationLink`. This sign-up handler creates the user, logs them in, and sends the link:

```go
package registrations

import (
	"go.laravel.com/auth"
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

	if err := auth.Login(r, &user, false); err != nil {
		return web.Fail(err)
	}

	if err := auth.SendVerificationLink(r, &user); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("dashboard")
}
```

`SendVerificationLink` [queues](mail.md#queueing-mail) an `auth.VerificationEmail` with a signed link that works for 60 minutes, so the request doesn't wait for your mail provider, and a worker sends it. It does nothing if the user's email is already verified.

Emails get lost and links expire, so the notice page has a form that asks for a new link, which posts to the `Resend` handler. Both handlers send a user who has already verified their email, such as in another tab, on to the page they wanted:

```go
package verification

import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/models"
)

func Notice(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.HasVerifiedEmail() {
		return auth.RedirectIntended("/dashboard")
	}

	return inertia.Render("auth/VerifyEmail", inertia.Props{"email": user.Email})
}

func Resend(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.HasVerifiedEmail() {
		return auth.RedirectIntended("/dashboard")
	}

	if err := auth.SendVerificationLink(r, user); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "We've sent you a new verification link.")

	return web.Back()
}
```

Inertia pages receive flashed messages in their `flash` field, so `Resend` flashes its status with [`inertia.Flash`](inertia.md#flash-data) before it redirects.

<a name="verifying-the-email"></a>
## Verifying the email

When the user opens the link, it runs the handler of your `verification.verify` route. Call `auth.VerifyEmail` there:

```go
func Verify(r *web.Request) *web.Response {
	if _, err := auth.VerifyEmail[models.User](r); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Your email is verified.")

	return auth.RedirectIntended("/dashboard")
}
```

`VerifyEmail` checks that the link hasn't been changed or expired, and that Laravel sent it to the logged-in user at their current address. Then it sets the user's `email_verified_at` to now, and returns the user. A user who opens the same link twice gets the same result.

`VerifyEmail` turns invalid requests away in three cases:

- A guest goes to the login page first, and [`RedirectIntended`](authentication.md#attempting-a-login) brings them back to the link once they log in.
- A link that has expired or that someone changed gets a `403` that wraps [`urls.ErrExpired` or `urls.ErrInvalidSignature`](urls.md#responding-to-invalid-signed-routes).
- A link that Laravel sent to another user, or to an address the user no longer has, gets `auth.ErrInvalidVerificationLink`, a `403` that says "This verification link is invalid."

Rather than show a `403` error page for an expired or invalid link, you may check the error with `errors.Is` right inside the handler, and send the user back to the notice page with a status message:

```go
import (
	"errors"

	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/urls"
	"go.laravel.com/web"

	"app/models"
)

func Verify(r *web.Request) *web.Response {
	_, err := auth.VerifyEmail[models.User](r)
	switch {
	case errors.Is(err, urls.ErrExpired), errors.Is(err, urls.ErrInvalidSignature),
		errors.Is(err, auth.ErrInvalidVerificationLink):
		inertia.Flash(
			r,
			"status",
			"That verification link has expired or is invalid. Please request a new one.",
		)

		return web.RedirectRoute("verification.notice")
	case err != nil:
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Your email is verified.")

	return auth.RedirectIntended("/dashboard")
}
```

You may also handle these errors for every route by [rendering errors yourself](errors.md#rendering-errors).

<a name="requiring-a-verified-email"></a>
## Requiring a verified email

Some pages, such as billing, should wait until the user has verified their email. The `auth.RequireVerifiedEmail` middleware lets only those users through. Put it after `Authenticate`, since it needs a logged-in user:

```go
route.Middleware(auth.Authenticate{}, auth.RequireVerifiedEmail{}).Group(func(route *routing.Router) {
	route.Get("/billing", billing.Show)
})
```

`RequireVerifiedEmail` redirects an unverified user to your `verification.notice` page. Once they open the link, `RedirectIntended` in your `Verify` handler sends them back to the page they originally requested. A request that expects JSON gets a `403` instead.

To check whether a user has verified their email in your own code, call `HasVerifiedEmail`:

```go
if !user.HasVerifiedEmail() {
	// ...
}
```

<a name="changing-the-email"></a>
## Changing a user's email

Whenever a user changes their email address, clear `email_verified_at` in the same update, and send a new verification link to the new address:

```go
package profile

import (
	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type UpdateEmail struct {
	Email string `json:"email" transform:"lowercase"`
}

func (f *UpdateEmail) Rules(r *web.Request) (validation.Rules, error) {
	return validation.For(f,
		rule.Field(&f.Email,
			rule.Required,
			rule.Email,
			model.Unique[models.User]().Ignore(r.User[models.User]()),
		),
	), nil
}

func UpdateEmailAddress(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateEmail]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{
		"email":             form.Email,
		"email_verified_at": nil,
	}); err != nil {
		return web.Fail(err)
	}

	if err := auth.SendVerificationLink(r, user); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

`model.Update` also sets the user's `Email` and `EmailVerifiedAt` fields, so `SendVerificationLink` sees an unverified user and sends the link to the new address. Any link sent to the previous address stops working immediately, because each link is hashed against the user's current email address.

<a name="customizing-the-verification-email"></a>
## Customizing the verification email

By default, Laravel sends verification links with the `auth.VerificationEmail` mailable, which uses the subject "Verify your email address" and renders with Laravel's [mail components](mail.md#mail-components).

To change the email's wording without writing a mailable of your own, such as a line about what verifying unlocks, copy Laravel's `auth::verify-email` view into your application with `vendor:publish`:

```shell
laravel vendor:publish auth verify-email
```

The command writes `resources/views/vendor/auth/verify-email.html`. Edit that file to fit your brand, and Laravel renders your copy whenever it sends a verification email. The view receives the signed link as `.URL` and how many minutes the link works as `.Minutes`:

```html
{{template "mail::layout" .}}

{{define "content"}}
<h1>Welcome to {{config.App.Name}}!</h1>
<p>Confirm your email address to start your free trial.</p>
{{template "mail::button" (dict "Label" "Confirm my email" "URL" .URL)}}
<p>This link expires in {{.Minutes}} minutes.</p>
{{end}}
```

To send a [mailable](mail.md#writing-mailables) of your own, such as one with another subject, call `auth.SendVerificationLinkWith` wherever you would call `SendVerificationLink`. It takes a function that receives the user and their signed link. This `VerifyYourEmail` mailable greets the user by name, and renders `resources/views/mails/verify-your-email.html`:

```go
import (
	"context"

	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/mail"
	"go.laravel.com/web"

	"app/models"
)

type VerifyYourEmail struct {
	Name string
	URL  string
}

func (m VerifyYourEmail) Build(ctx context.Context) mail.Message {
	return mail.Message{
		Subject: "Confirm your email address",
		View:    "mails.verify-your-email",
		Data:    m,
	}
}

func Resend(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.HasVerifiedEmail() {
		return auth.RedirectIntended("/dashboard")
	}

	err := auth.SendVerificationLinkWith(
		r,
		user,
		func(ctx context.Context, user *models.User, link string) error {
			return mail.To(user).Queue(ctx, VerifyYourEmail{Name: user.Name, URL: link})
		},
	)
	if err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "We've sent you a new verification link.")

	return web.Back()
}
```

Like `SendVerificationLink`, `SendVerificationLinkWith` calls your function only for a user who hasn't verified their email yet. To put the link in another email regardless, such as a welcome email, call `auth.VerificationLink(r, user)`, which returns the link.

<a name="testing"></a>
## Testing

To test email verification, give your application a [mail fake](mail.md#testing), read the signed `URL` from the queued `auth.VerificationEmail`, and visit it as the user:

```go
package feature_test

import (
	"net/url"
	"testing"

	"go.laravel.com/auth"
	"go.laravel.com/mailtest"

	"app/database/factories"
	"app/tests"
)

func TestUsersCanVerifyTheirEmail(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	user := client.Create(factories.User.State(factories.Unverified))

	client.ActingAs(&user).Post("/email/verification-notification", nil)

	sent := emails.Queued[auth.VerificationEmail]()
	if len(sent) != 1 {
		t.Fatalf("queued %d verification emails, want one", len(sent))
	}
	link, _ := url.Parse(sent[0].Mailable.URL)

	client.ActingAs(&user).Get(link.RequestURI()).AssertRedirect("/dashboard")
}
```

The `User` [factory](factories.md) in new applications creates users who have verified their email, so use `client.Create(factories.User)` for a verified user, and the `factories.Unverified` state when you test an unverified account.
