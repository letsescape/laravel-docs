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
## Introduction

Laravel includes session-based authentication for checking passwords, keeping users logged in with the [session](session.md) and a "remember me" cookie, [resetting forgotten passwords](passwords.md), and [verifying email addresses](verification.md). Your application provides the pages and forms. If you'd like users to log in with Google, GitHub, or Microsoft, check out the [social login guide](social-login.md).

Authentication works through a "guard" and a "user provider". The guard identifies the user for each incoming request, while the provider loads that user from storage, typically your `users` table. The `auth.Session` middleware uses a cookie on `web` routes. On `api` routes, you may [issue personal access tokens or share your frontend's session](api-authentication.md).

Once authentication determines who the user is, [authorization](authorization.md) decides which actions they may perform.

<a name="setting-up"></a>
## Setting up

New applications include a `User` model, a migration for the `users` table, and the session middleware in `bootstrap/app.go`, while leaving the login, registration, and logout routes up to your application. The sections below walk through each piece so you can customize them (for example, logging users in by username instead of email).

<a name="your-user-type"></a>
### Your user type

Your user is a [model](models.md) that implements `auth.Authenticatable`. Its methods return the user's ID, the password's [hash](hashing.md), and the remember token. The `User` model in new applications, in `models/user.go`, looks like this:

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

The `json:"-"` tags keep the password hash and the remember token out of every page and JSON response that holds a user, so keep them when you add fields of your own.

The `users` table needs a `password` column and a nullable `remember_token` column. The [migration](migrations.md) in new applications creates both:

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
### The session middleware

The `auth.Session` middleware keeps the logged-in user's ID in the session, and loads the user on each request. It needs the session, so append it to the `web` group, after `StartSession`. New applications do this in `bootstrap/app.go`:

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

The type parameter names your user type. Without other settings, `auth.Session` finds users in that model's table, and users log in with their email address. To log them in by another column, like a username, set `Username`:

```go
m.Web.Append(auth.Session[models.User]{Username: "username"})
```

If you need to keep specific accounts (like suspended users) out of your application, you may [find users yourself](#finding-users-yourself) or check their account status during [login](#handling-a-failed-login-yourself).

An application has one `auth.Session` middleware, for one user type. For roles such as administrators, store the role on your `User` model and check it in an [ability](authorization.md).

<a name="finding-users-yourself"></a>
### Finding users yourself

Laravel finds the user who logs in, loads the logged-in user on each request, and stores new passwords with `auth.ModelUsers`, which reads and writes your user model's table. If you need to customize those queries, write a type that embeds `auth.ModelUsers` and replaces the methods you need. For example, if your `users` table has a nullable `suspended_at` column, this type in `models/users.go` excludes suspended accounts:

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

Then register the type in `bootstrap/app.go` with your user type as the type parameter:

```go
Users: []laravel.UserProvider{laravel.Users[models.User](models.Users{})},
```

Laravel then uses your type everywhere it finds users: logins through `auth.Session`, routes authenticated by a [request guard](#stateless-authentication), [password resets](passwords.md), and [email verification](verification.md). A suspended user who was already logged in is logged out on their next request.

When a query matches no row, return its error as it is, and Laravel treats the user as missing. To turn away a user your query did find, return `auth.ErrUserNotFound`. For example, this version of `Find` checks a `Suspended` method on the model instead of a column:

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
### Naming pages

Laravel needs to know which routes serve a few core authentication pages, so it can redirect guests to your login form and build password reset and email verification links. Laravel finds each of these pages by its [route name](routing.md#named-routes), so give the routes your application has these names:

| Route name | Page | Who sends users there |
| --- | --- | --- |
| `login` | The login page | [`Authenticate`](#redirecting-guests), for guests |
| `dashboard`, or else `home` | The logged-in user's home | [`RedirectIfAuthenticated`](#pages-for-guests-only), for logged-in users |
| `password.confirm` | The form that confirms the user's current password | [`RequirePassword`](#password-confirmation) |
| `password.reset` | The form that sets a new password | The link in [password reset emails](passwords.md#sending-reset-links) |
| `two-factor.challenge` | The form that asks for a two-factor code | [`Attempt`](#attempting-a-login) and [`LoginWithTwoFactor`](two-factor-authentication.md#challenging-users-at-login) |
| `verification.notice` | The page that asks the user to verify their email | [`RequireVerifiedEmail`](verification.md#requiring-a-verified-email) |
| `verification.verify` | The handler that verifies the email | The link in [verification emails](verification.md#sending-verification-links) |

For example, this route in `routes/web.go` names your login page:

```go
route.Get("/login", sessions.Create).Name("login")
```

You don't need to name every page, only the ones your application has. For example, leave out `verification.notice` and `verification.verify` if your users don't verify their email. The links in Laravel's emails fill some parameters of their routes, so the `password.reset` route needs a `{token}` parameter, and the `verification.verify` route needs `{id}` and `{hash}`.

<a name="logging-users-in"></a>
## Logging users in

Users log in through a form on your login page. The handler that the form posts to checks the user's email and password, then stores the user in the session, so your handlers can retrieve them on later requests.

<a name="attempting-a-login"></a>
### Attempting a login

In that handler, validate the form and pass the email and password to `auth.Attempt`. It finds the user, checks the password, and logs them in:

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

When the email or password is wrong, `Attempt` returns a [validation](validation.md) error. The browser goes back to the form with "These credentials do not match our records." on the `email` field, and a JSON client gets a `422`. If you set `Username` on `auth.Session`, the error goes on that field instead, so give the form field the same name.

If your login page also has a registration form, validate the login form with `r.ValidateIn[Login]("login")` instead of `r.Validate`. The credentials error then goes in the `login` error bag with the form's other errors, so a view reads it with `{{error "email" "login"}}`. To learn more, check out the validation guide's section on [pages with several forms](validation.md#pages-with-several-forms).

On success, `Attempt` gives the session a new ID and stores the user in it. `auth.RedirectIntendedRoute` sends the user to the page they tried to visit before [`Authenticate`](#redirecting-guests) sent them to log in, or else to the named route you give it (`auth.RedirectIntended` falls back to a path string instead).

Laravel hashes passwords with bcrypt by default, and also supports Argon2i and Argon2id. When you switch `HASH_DRIVER` or raise your hashing cost settings, `Attempt` hashes the user's password again with the new configuration the next time they log in, as [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed) describes.

<a name="throttling-login-attempts"></a>
### Throttling login attempts

To slow down password guessing, `auth.Attempt` and `auth.Validate` allow five attempts per minute for each login from the same [client network](middleware.md#trusting-proxies). Laravel counts attempts by IPv4 address or IPv6 `/64` network. To change the limit on your login form, call `auth.AttemptThrottled`:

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

Laravel counts each attempt before checking the password and clears the count when the password matches. Once the user reaches the limit, Laravel sends them back to the form with a message on the login field telling them how many seconds to wait. JSON clients receive the same message with a `429` status. In this example, the user gets one attempt back every 20 seconds.

The limit ignores case, accents, and surrounding whitespace in the email address or username. If you run several servers, use a [shared cache](rate-limiting.md#cache-configuration) so they all enforce the same limit.

If the user has enabled [two-factor authentication](two-factor-authentication.md), Laravel redirects them to your challenge page before signing them in using the same login handler. Two-factor codes have their own rate limit, so starting a new login doesn't give an attacker additional guesses.

<a name="remembering-users"></a>
### Remembering users

Many applications show a "remember me" checkbox on their login form. Pass the checkbox's value to `Attempt` as its last argument:

```go
if err := auth.Attempt(r, form.Email, form.Password, form.Remember); err != nil {
	return web.Fail(err)
}
```

A remembered user gets an encrypted cookie, `remember_web`, that lasts 400 days. After their session expires, the cookie logs them in again on their next visit.

To check whether the remember cookie signed the user in on this request, call `auth.ViaRemember`. Once the browser uses the new session, `auth.ViaRemember` returns `false` even if the browser still sends the cookie:

```go
if auth.ViaRemember(r) {
	// The remember cookie signed the user in...
}
```

If your application needs remembered logins to expire sooner, set `RememberFor` on `auth.Session` in `bootstrap/app.go`:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(auth.Session[models.User]{RememberFor: 30 * 24 * time.Hour})
},
```

<a name="logging-in-a-user-you-already-have"></a>
### Logging in a user you already have

If you've just registered a user, you may want to sign them in right away. Pass the user to `auth.Login` to sign them in without asking for a password or a two-factor code. The last argument says whether to remember them. For example, a registration handler may dispatch the [`Registered` event](#events) after creating the account, then log the new user in:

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

[Hash](hashing.md) the password before you store it, so the plain text never reaches your database. The `hash.Password` rule fails validation for a password too long to hash, so the user sees an error on the password field instead of an error page.

On PostgreSQL and SQLite, text comparisons are case-sensitive, so `Taylor@example.com` and `taylor@example.com` don't match during sign-up or login. Adding `transform:"lowercase"` normalizes the email address before `model.Unique` and `auth.Attempt` run. To learn more, check out the validation guide's section on [transforming input fields](validation.md#transforming-input-fields).

<a name="handling-a-failed-login-yourself"></a>
### Handling a failed login yourself

If you want to handle a failed login yourself, call `auth.Validate` before logging the user in. `Validate` returns the matching user without signing them in. If the email and password don't match, you can check for `auth.ErrInvalidCredentials` with `errors.Is`. Only `auth.Attempt` and `auth.AttemptThrottled` dispatch the `LoginFailed` event.

Since `auth.Login` signs the user in immediately, call `auth.LoginWithTwoFactor` to ask for a code if they've enabled [two-factor authentication](two-factor-authentication.md).

For example, suppose your `users` table has a nullable `suspended_at` column, which your `User` holds in a `SuspendedAt *time.Time` field. This handler for the `Login` form [above](#attempting-a-login) logs failed attempts and informs suspended users why their account is locked:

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
## Retrieving the logged-in user

In a handler, call `r.User` with your user type to retrieve the logged-in user, or `nil` for a guest:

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

On a route that [`Authenticate`](#protecting-routes) protects, the user is never nil. The session middleware loads the user once, before your handler runs, so `r.User` returns no error, and every call during the request shares that one lookup.

Code below the handler reads the user from its `ctx` with `auth.User`, so it doesn't need the user as an argument. On pages that guests can see too, check for nil:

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

A handler would call `greeting(r)`. The same call works in a [listener](events.md), where `auth.User` returns the user who dispatched the event. New applications wrap `auth.User` in `models.CurrentUser`, in `models/user.go`, so code that reads the user doesn't repeat the type in brackets:

```go
func CurrentUser(ctx context.Context) *User {
	return auth.User[User](ctx)
}
```

When you only need to know whether someone is logged in, without the user, call `auth.Check`. `auth.ID` returns the logged-in user's ID as text, or `""` for a guest:

```go
if auth.Check(r) {
	// The user is logged in...
}

if id := auth.ID(r); id != "" {
	// ...
}
```

Both take the context too, so they work in [middleware](middleware.md) and in the code your handlers call.

Your pages' layout usually shows the user too, like in a navigation bar. You may share the logged-in user with every Inertia page from the `share` function in `bootstrap/app.go`, as the `auth.user` prop, so each handler doesn't pass it in. To learn more, check out the Inertia guide's section on [shared data](inertia.md#shared-data). In a [view](templates.md), the `user` function returns the logged-in user, as the templates guide's section on [users and abilities](templates.md#users-and-abilities) describes.

A [queued job](queues.md), a command, and a scheduled task have no logged-in user, so `auth.User` panics there. Give a job the user it acts for in a [model field](queues.md#models-in-jobs) instead. If the job runs code that reads the logged-in user from its context, like a listener that records who published a post, log the user in with `auth.WithUser`. It returns a copy of the context in which the user is logged in, so `auth.User`, `auth.Check`, and `auth.Authorize` work as they do in a request:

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

Here `app/posts` stands for a [package of your own](structure.md#adding-your-own-packages) that takes the author as an argument.

<a name="protecting-routes"></a>
## Protecting routes

The `auth.Authenticate` middleware lets only logged-in users through. Attach it to a group of routes in your route file:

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
### Redirecting guests

`Authenticate` sends a guest to the route named [`login`](#naming-pages). If the guest was visiting a page with `GET`, `Authenticate` stores that page's URL in the session, so `auth.RedirectIntended` can send them there once they log in. A request that expects JSON, or an application without a `login` route, gets a `401` instead.

A handler or a form may also send a guest to the login page by failing with `auth.ErrUnauthenticated`.

<a name="pages-for-guests-only"></a>
### Pages for guests only

The `auth.RedirectIfAuthenticated` middleware sends logged-in users to the route named `dashboard`, or else `home`, or else `/`. Use it for guest-only pages like the login page:

```go
route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
	route.Get("/login", sessions.Create).Name("login")
	route.Post("/login", sessions.Store)
})
```

<a name="logging-out"></a>
## Logging out

To log the user out, call `auth.Logout`. It removes the session's data, gives the session a new ID and CSRF token, and logs out the user's "remember me" cookies on every device:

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

After a logout, the browser's back button can still show pages the user saw while logged in. With [Inertia](inertia.md#history-encryption), turn on history encryption in `inertia.Middleware` in `bootstrap/app.go`, and call `inertia.ClearHistory` when the user logs out, as above. The back button then can't restore those pages:

```go
m.Web.Append(inertia.Middleware{
	Share:          share,
	ErrorPage:      "Error",
	EncryptHistory: true,
})
```

<a name="logging-out-the-current-device"></a>
### Logging out the current device

To log the user out of the current device only, call `auth.LogoutCurrentDevice`. Like `auth.Logout`, it clears the session, gives the session a new ID and CSRF token, and removes this browser's "remember me" cookie, but the user's "remember me" cookies on their other devices keep working:

```go
if err := auth.LogoutCurrentDevice(r); err != nil {
	return web.Fail(err)
}
```

<a name="logging-out-other-devices"></a>
### Logging out other devices

If a user forgets to sign out on a shared computer, they can sign out of their other sessions from the device they're using. Ask for their current password and pass it to `auth.LogoutOtherDevices`:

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

If the password is incorrect, Laravel returns a validation error on `password`. Otherwise, Laravel invalidates the user's other sessions and "remember me" cookies. This doesn't revoke [personal access tokens](api-authentication.md).

<a name="password-confirmation"></a>
## Password confirmation

While building your application, you may have sensitive actions that require the user to confirm their password before continuing, such as viewing recovery codes, updating billing settings, or deleting their account. To protect those routes, attach `auth.RequirePassword` to them in `routes/web.go`, keeping the confirmation form itself outside that group:

```go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/confirm-password", password.Show).Name("password.confirm")
	route.Post("/confirm-password", password.Confirm).Middleware(middleware.ThrottlePerMinute(5))
})

route.Get("/settings/security", security.Show).Middleware(auth.RequirePassword{})
```

`auth.RequirePassword` sends guests to the login page. If a signed-in user hasn't confirmed their password in the last three hours, Laravel redirects them to the route named `password.confirm`. Requests expecting JSON receive a `423` response instead.

In `http/handlers/password/password.go`, display a form with a `password` field. When the user submits it, call `auth.ConfirmPassword` and redirect them to the page they originally requested:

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

If the password is incorrect, Laravel returns a validation error on `password`; otherwise, it remembers the confirmation in the session. To require confirmation more often than the default three hours, pass a duration such as `auth.RequirePassword{Within: 15 * time.Minute}`.

If the confirmation expires while a user is filling out a form, `auth.RedirectIntended` sends them back to the form when the browser includes a `Referer` from your site, or falls back to the route you provide. Laravel doesn't replay the original form submission, so the user will need to submit the form again.

In a test, chain `PasswordConfirmed` onto `ActingAs` to visit a protected route without submitting the confirmation form first:

```go
client.ActingAs(&user).PasswordConfirmed().Get("/settings/security").AssertOK()
```

<a name="changing-a-password"></a>
## Changing a password

To change the logged-in user's password, call `auth.UpdatePassword`. It hashes the password, stores the hash, and keeps the current device logged in. Ask for the current password too, so someone who finds the user's laptop unlocked can't take over the account:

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

The form's [`Authorize`](validation.md#authorizing-the-request) method sends a guest to the login page before the form is validated, and `hash.Password` keeps passwords within what bcrypt [reads](hashing.md#password-length).

Changing a password logs the user out of every other session and "remember me" cookie, including any an attacker is using. This happens whenever the stored hash changes, even when you store it another way, like from a command.

<a name="stateless-authentication"></a>
## Stateless authentication

For most mobile apps and integrations, [personal access tokens](api-authentication.md) are all you need. If your application already issues its own credentials, you may write a request guard. A request guard is a function that inspects the incoming `*web.Request` and returns the matching user, or `auth.ErrUserNotFound` if the request cannot be authenticated.

Store a hash of each API token rather than the API token itself, so a leaked database doesn't leak working tokens. A SHA-256 hash is enough for a long random token, and unlike a bcrypt hash, the database can look a row up by it. For example, say your `users` table has an `api_token` column that holds the SHA-256 hash. This guard, in `handlers/apitokens/apitokens.go`, reads the API token from the `Authorization: Bearer` header:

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

To protect routes with the guard, use `auth.Via`, which runs it for each request:

```go
func API(route *routing.Router, cfg *config.Config) {
	route.Middleware(auth.Via(apitokens.User)).Get("/me", users.Me)
}
```

If the guard finds no user, the request gets what `Authenticate` gives a guest: a `401` on an API route. Otherwise, `r.User`, `auth.Can`, and the other functions return the guard's user in your handlers:

```go
func Me(r *web.Request) *web.Response {
	return web.JSON(r.User[models.User]())
}
```

A request guard works without a session. When a custom guard authenticates a stateless request, `Login`, `Attempt`, `Logout`, `LogoutCurrentDevice`, and `UpdatePassword` return an error. Laravel's built-in [personal access tokens](api-authentication.md) also let users change their password without a session.

<a name="fallback-guards"></a>
### Fallback guards

To accept more than one request guard on the same route, chain `.Or`. Laravel tries the guards in order and uses the first user found:

```go
route.Middleware(auth.Via(apitokens.User).Or(devicetokens.User)).
	Get("/items", items.Index)
```

To fall back to the session guard when no request guard matches, chain `.OrSession()`. Because session fallback reads the session, use it on routes that have one, such as routes in the `web` group or `api` routes with `m.StatefulAPI` enabled. On API routes, Laravel ignores session cookies whenever the request includes an `Authorization` header. Note that on `web` routes, `ValidateCSRFToken` runs before route middleware, so state-changing (`POST`, `PUT`, `PATCH`, `DELETE`) requests from non-browser token clients need CSRF handling or a separate stateless `api` route:

```go
route.Middleware(auth.Via(apitokens.User).OrSession()).
	Get("/me", users.Me)
```

<a name="optional-authentication"></a>
### Optional authentication

To allow guests through on a public route that tailors its response when a credential is present, chain `.Optional()`. On stateless routes, `r.User` and `auth.User` then return `nil` for guests instead of panicking for lack of authentication middleware. Without `.OrSession()`, `.Optional()` ignores session cookies even on `web` routes; chain `.OrSession().Optional()` (in either order) to try the request guard, then the session guard, and still allow guests:

```go
// Bearer token or guest (stateless API route)...
route.Middleware(auth.Via(apitokens.User).Optional()).
	Get("/posts", posts.Index)

// Bearer token, browser session, or guest (web route)...
route.Middleware(auth.Via(apitokens.User).OrSession().Optional()).
	Get("/feed", feed.Index)
```

<a name="events"></a>
## Events

You may want to record when a user logs in or notify them when they reset their password. For example, to log each sign-in without recording every request the user makes, [register a listener](events.md#registering-listeners) for `auth.LoggedIn[models.User]` in `listeners/listeners.go`:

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

Laravel provides the following events in the `auth` package. For events that carry a user, replace `U` with your user type:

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

<a name="dispatching-the-registered-event"></a>
### Dispatching the `Registered` event

Your application decides when a user has registered. In your [sign-up handler](#logging-in-a-user-you-already-have), dispatch `Registered` after creating the user and before calling `auth.Login`. Unlike events Laravel dispatches during authentication, errors from listeners on events you [dispatch yourself](events.md) are returned to your handler:

```go
if err := event.Dispatch(r, auth.Registered[models.User]{User: user}); err != nil {
	return web.Fail(err)
}
```

<a name="event-payloads-and-listener-behavior"></a>
### Event payloads and listener behavior

For login and security audit listeners, several events carry additional fields alongside the user:

- `LoggedIn` includes `e.Remember`, which is `true` both when a user checks "remember me" at login and when a remember cookie signs them back in. To tell those cases apart, check [`auth.ViaRemember`](#remembering-users) on the request. When a user has [two-factor authentication](two-factor-authentication.md) enabled, `CredentialsValidated` fires after their password matches, so wait for `LoggedIn` before recording a completed sign-in.
- `AttemptingLogin`, `LoginFailed`, and `LoginThrottled` include `e.Login` (the email address or username submitted, never the password). `LoginFailed` also includes `e.User` (`nil` if no matching user was found), and a throttled attempt fires `LoginThrottled` with `e.IP` and `e.RetryAfter` instead of `AttemptingLogin` and `LoginFailed`.
- `TwoFactorThrottled` includes `e.User` and `e.RetryAfter`, which tells you how long the user must wait before trying again. Laravel doesn't check the code or dispatch `TwoFactorFailed` when it throttles an attempt.

Laravel [reports](errors.md#reporting-errors) listener errors without interrupting authentication, even when listeners run [after a transaction commits](events.md#database-transactions), and discards pending events if the transaction rolls back. Authenticating a user with a [request guard](#stateless-authentication) or `ActingAs` in a test doesn't dispatch login events.

<a name="testing"></a>
## Testing

To send a test request as a logged-in user, use `ActingAs` on the test client:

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

`ActingAs` works on routes that a [request guard](#stateless-authentication) protects too, without running the guard.

The [`User` factory](factories.md) in new applications creates a user whose password is `password`. To test logging in itself, create a user with the factory and post their credentials to your login route. The client keeps the response's cookies, and with them the session, for its next request:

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

`AssertAuthenticated` checks that the session has a logged-in user once the request has finished, `AssertAuthenticatedAs(&user)` checks which user, and `AssertGuest` checks that it has none (after a failed login, for example). To check that a login remembered the user, use `AssertCookiePresent("remember_web")`.

> [!NOTE]
> The authentication assertions read the session, and `ActingAs` logs its user in without it. A request sent with `ActingAs` counts as a guest in these assertions unless the handler logs a user in.

To test a route protected by [`auth.RequirePassword`](#password-confirmation) without submitting the confirmation form first, chain `PasswordConfirmed` onto `ActingAs`:

```go
func TestUsersCanViewSecuritySettings(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).PasswordConfirmed().Get("/settings/security").AssertOK()
}
```
