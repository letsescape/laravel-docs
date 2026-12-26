# API Authentication

- [Introduction](#introduction)
- [Getting started](#getting-started)
    - [The tokens table](#the-tokens-table)
- [Issuing tokens](#issuing-tokens)
    - [Token scopes](#token-scopes)
    - [Token expiration](#token-expiration)
- [Protecting routes](#protecting-routes)
    - [Checking scopes](#checking-scopes)
- [Revoking tokens](#revoking-tokens)
    - [Pruning expired tokens](#pruning-expired-tokens)
- [Authenticating mobile apps](#mobile-apps)
    - [Logging out](#logging-out)
- [Authenticating single-page apps](#single-page-apps)
    - [Logging in and CSRF protection](#spa-logging-in)
    - [Sharing a session across subdomains](#sharing-the-session)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Laravel provides built-in personal access tokens and cookie-based session authentication for authenticating routes in `routes/api.go`, whether they are called by mobile applications, scripts, third-party integrations, or your own single-page app, all using your existing user provider and `auth.Authenticate` middleware.

Inspired by GitHub's personal access tokens, Laravel lets each user generate multiple API tokens for their account from an account settings screen without the complexity of OAuth. You may grant each token specific scopes that restrict what it can do, and revoke individual tokens at any time. Tokens are stored hashed in a single database table and authenticate incoming requests through the `Authorization: Bearer` header.

> [!NOTE]
> You are not required to use Laravel's built-in personal access tokens. If you prefer your own API token format, key header, or signed credential scheme, you may register a custom [request guard](authentication.md#stateless-authentication) to authenticate incoming API requests however your application requires.

<a name="getting-started"></a>
## Getting started

To enable personal access tokens, set `m.Tokens` to `true` inside the `Middleware` function in `bootstrap/app.go` alongside your [session middleware](authentication.md#the-session-middleware). Tokens automatically reuse your existing [database connection](database.md#configuration) and user provider:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(auth.Session[models.User]{})
	m.Tokens = true
	m.TokenPrefix = "acme_"
},
```

The `TokenPrefix` field is optional. A distinctive prefix lets you configure a secret scanner to recognize tokens that someone accidentally commits to a repository. Changing the prefix only affects new tokens.

<a name="the-tokens-table"></a>
### The tokens table

Next, create a [migration](migrations.md) for the `personal_access_tokens` table:

```shell
laravel make:migration create_personal_access_tokens_table
```

Replace the contents of the generated file in `database/migrations` with the following code, then run `laravel migrate`:

```go
package migrations

import (
	"context"

	"go.laravel.com/auth"
)

func createPersonalAccessTokensTable(ctx context.Context) error {
	return auth.CreateTokensTable(ctx)
}
```

The migration assumes your users have integer IDs. If you use UUIDs or a different table name, you may write out the migration instead and adjust the `user_id` column and its foreign key to match your users:

```go
package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createPersonalAccessTokensTable(ctx context.Context) error {
	return schema.Create(ctx, "personal_access_tokens", func(table *schema.Blueprint) {
		table.ID()

		table.ForeignID("user_id").Index().Constrained().CascadeOnDelete()

		table.String("name")
		table.Char("token").Length(64)
		table.Text("scopes")
		table.Timestamp("last_used_at").Nullable()
		table.Timestamp("expires_at").Nullable().Index()
		table.Timestamp("created_at")
	})
}
```

<a name="issuing-tokens"></a>
## Issuing tokens

To let users create API tokens from their account settings page, register a `POST` route in `routes/web.go` so creating a token requires a browser session. In your handler, pass the logged-in user and a name for the token to `auth.CreateToken`:

```go
type CreateToken struct {
	Name string `json:"name"`
}

func (CreateToken) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (f *CreateToken) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[CreateToken]()
	if err != nil {
		return web.Fail(err)
	}

	token, err := auth.CreateToken(r, models.CurrentUser(r), form.Name)
	if err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "plain_text_token", token.PlainText())

	return web.Back()
}
```

Calling `auth.CreateToken` gives you a pointer to an `auth.NewAccessToken`, whose `PlainText()` method returns the token string and whose `Token` field holds the stored `auth.PersonalAccessToken`. Flashing the plain-text token with [`inertia.Flash`](inertia.md#flash-data) lets your settings page display it once in a modal or banner without storing it in browser history.

Laravel stores a SHA-256 hash of the credential. Only `auth.NewAccessToken` gives you the plain text, so ask the user to copy it somewhere safe before leaving the page.

<a name="token-scopes"></a>
### Token scopes

By default, a personal access token is granted every scope. If you want to restrict what a token is allowed to do, pass `auth.WithScopes(...)` when creating it:

```go
token, err := auth.CreateToken(r, models.CurrentUser(r), form.Name,
	auth.WithScopes("orders:read"),
)
if err != nil {
	return web.Fail(err)
}
```

You choose the names of your scopes and [check them](#checking-scopes) on the routes or inside the handlers and policies that require them.

In an account settings UI, you'll typically display the available scopes as checkboxes and let the user choose which permissions to grant the new token. Validate the submitted list against your application's allowed scopes before passing it to `auth.WithScopes`:

```go
type CreateToken struct {
	Name   string   `json:"name"`
	Scopes []string `json:"scopes"`
}

func (CreateToken) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (f *CreateToken) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Scopes, rule.Required, rule.Min(1),
			rule.Each(rule.Required, rule.Distinct,
				rule.In("orders:read", "orders:create", "orders:delete"))),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[CreateToken]()
	if err != nil {
		return web.Fail(err)
	}

	token, err := auth.CreateToken(r, models.CurrentUser(r), form.Name,
		auth.WithScopes(form.Scopes...),
	)
	if err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "plain_text_token", token.PlainText())

	return web.Back()
}
```

<a name="token-expiration"></a>
### Token expiration

Tokens work until you revoke them, even if the user changes or resets their password. For a temporary integration, you may give its token a lifetime when you create it. For example, the following token lets a user import orders for 30 days:

```go
token, err := auth.CreateToken(r, models.CurrentUser(r), "Trial import",
	auth.WithScopes("orders:create"),
	auth.ExpiresIn(30*24*time.Hour),
)
if err != nil {
	return web.Fail(err)
}
```

<a name="protecting-routes"></a>
## Protecting routes

To protect a route in `routes/api.go`, use the same `auth.Authenticate` middleware you use for your web routes:

```go
func API(route *routing.Router, cfg *config.Config) {
	route.Get("/user", me).Middleware(auth.Authenticate{})
}

func me(r *web.Request) *web.Response {
	return web.JSON(models.CurrentUser(r))
}
```

The client sends its token in the `Authorization` header with each request over HTTPS:

```shell
curl https://example.com/api/user -H "Authorization: Bearer $TOKEN"
```

Laravel looks up the token and asks the user provider for its owner. A valid token makes the user available through `models.CurrentUser(r)`, `auth.User[models.User](ctx)`, and `r.User[models.User]()` without starting a session. A bearer token doesn't log the user in to your `web` routes.

When Laravel returns a `401` response, your client can check the `WWW-Authenticate` header to decide what to do next. A value of `Bearer` asks the client to send a token. If the client sent an invalid, expired, or revoked token, the header reads `Bearer error="invalid_token"`. Ask the user for a new token before retrying the request.

<a name="checking-scopes"></a>
### Checking scopes

When you assign [scopes](#token-scopes) to a token, you can enforce them directly on your routes using the `auth.RequireScopes` middleware. For example, you might allow a read-only integration to list orders while preventing it from creating new ones. Use `auth.RequireScopes` to require every scope in a list, or `auth.RequireAnyScope` to require at least one of them:

```go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/orders", orders.Index).
		Middleware(auth.RequireScopes("orders:read"))

	route.Post("/orders", orders.Store).
		Middleware(auth.RequireAnyScope("orders:create", "orders:admin"))
})
```

If the token lacks a required scope, Laravel returns a `403` response whose `WWW-Authenticate` header tells the client which scopes the route needs, such as `Bearer error="insufficient_scope", scope="orders:read"`. Guests hitting a scoped route receive a `401` response whose `WWW-Authenticate` header names those same scopes.

You may also check an individual scope for the authenticated user with `auth.TokenCan(r, ...)` (or for a specific user with `auth.TokenCanFor(ctx, user, ...)`), and inspect the current token with `auth.CurrentToken(r)`:

```go
if auth.TokenCan(r, "orders:create") {
	// ...
}
```

Scopes limit what a token can do on behalf of its owner, so you should still use a [policy](authorization.md) to verify the user's own permissions. For requests authenticated by a browser session, `auth.TokenCanFor(ctx, user, ...)` always returns `true`, allowing the same policy to protect both your web UI and your API routes:

```go
func UpdateOrder(order *models.Order) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		return auth.Allow(user.ID == order.UserID && auth.TokenCanFor(ctx, user, "orders:update"))
	}
}
```

<a name="revoking-tokens"></a>
## Revoking tokens

You may list a user's tokens on their settings page with `auth.Tokens`:

```go
tokens, err := auth.Tokens(r, models.CurrentUser(r))
if err != nil {
	return web.Fail(err)
}
```

You can pass these records to an Inertia page or JSON response without exposing the credentials or their hashes. Each record includes the token's ID, name, scopes, and `created_at`, `last_used_at`, and `expires_at` timestamps. Laravel updates `last_used_at` at most once a minute so a user can see which devices are still active.

To revoke a single token, look it up through the logged-in user. For example, the handler for `DELETE /tokens/{id}` on your `web` routes might look like this:

```go
func Destroy(r *web.Request) *web.Response {
	if err := auth.Authenticated(r); err != nil {
		return web.Fail(err)
	}

	id, err := r.PathInt("id")
	if err != nil {
		return web.Fail(err)
	}

	token, err := auth.FindToken(r, models.CurrentUser(r), id)
	if err != nil {
		return web.Fail(err)
	}
	if token == nil {
		return web.Abort(404)
	}

	if err := token.Revoke(r); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

If the ID was issued to another user, `auth.FindToken` returns `nil, nil` and the handler responds with a `404`. To revoke every token belonging to a user at once, call `auth.RevokeAllTokens`:

```go
if _, err := auth.RevokeAllTokens(r, models.CurrentUser(r)); err != nil {
	return web.Fail(err)
}
```

<a name="pruning-expired-tokens"></a>
### Pruning expired tokens

An expired token stops working immediately, but stays in the database until you delete it. The `auth:prune-tokens` command deletes tokens that expired more than 24 hours ago. You may change the retention period with `--hours`, or [schedule](scheduling.md) the command to run daily in `commands/schedule.go`:

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Command("auth:prune-tokens").Daily()
}
```

<a name="mobile-apps"></a>
## Authenticating mobile apps

Instead of asking users to copy a token to their phone, you may let them sign in with their email address and password. Register a login route in `routes/api.go`, outside the routes protected by `auth.Authenticate`; Laravel [limits password attempts](authentication.md#throttling-login-attempts) for you:

```go
route.Post("/tokens", tokens.Store)
```

The app should also send a name the user will recognize on their settings page, such as "Taylor's iPhone".

Because `auth.Validate` only checks the email address and password, include an optional `Code` field when your application supports [two-factor authentication](two-factor-authentication.md). If the user has enabled two-factor authentication and the request didn't include a code, respond with `{"two_factor": true}` so the app can prompt for an authenticator or recovery code and re-submit the request with `code`, which you verify using `auth.VerifyTwoFactor(r, user, form.Code)`:

```go
type Login struct {
	Email      string `json:"email" transform:"lowercase"`
	Password   string `json:"password"`
	DeviceName string `json:"device_name"`
	Code       string `json:"code"`
}

func (f *Login) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required),
		rule.Field(&f.DeviceName, rule.Required, rule.Max(255)),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Login]()
	if err != nil {
		return web.Fail(err)
	}

	user, err := auth.Validate[models.User](r, form.Email, form.Password)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		return web.Invalid("email", "These credentials do not match our records.")
	}

	if auth.HasTwoFactor(user) {
		if form.Code == "" {
			return web.JSON(map[string]bool{"two_factor": true})
		}

		if _, err := auth.VerifyTwoFactor(r, user, form.Code); err != nil {
			return web.Fail(err)
		}
	}

	token, err := auth.CreateToken(r, user, form.DeviceName)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]string{"token": token.PlainText()})
}
```

`auth.VerifyTwoFactor` checks both authenticator and recovery codes, marks the code as used, and enforces the same five-attempts-per-minute limit as web challenges. Invalid credentials or codes return a `422` validation error, and too many attempts return a `429`. Once the app receives a token, save it in the device's secure storage and send it as a [bearer token](#protecting-routes) on subsequent requests.

<a name="logging-out"></a>
### Logging out

When a user logs out on their phone, revoke only the token the phone sent. In the handler for a protected `DELETE /tokens/current` API route, retrieve the current token with `auth.CurrentToken(r)`:

```go
func Destroy(r *web.Request) *web.Response {
	token := auth.CurrentToken(r)
	if token == nil {
		return web.Abort(401)
	}

	if err := token.Revoke(r); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
```

The app may now discard its copy of the token. Calling `auth.Logout(r)` ends a browser session and requires a session, so reserve it for your web logout route.

<a name="single-page-apps"></a>
## Authenticating single-page apps

If you are building a single-page app, such as a Next.js, Nuxt.js, React, or Vue frontend, that communicates with a Laravel API, you don't need personal access tokens. Instead, you may authenticate your frontend using Laravel's built-in cookie-based session authentication, which provides [CSRF protection](csrf.md) and keeps authentication credentials out of browser storage.

To allow your frontend's session cookies to authenticate requests to `routes/api.go`, set `m.StatefulAPI` to `true` in the `Middleware` function in `bootstrap/app.go`. If only your own frontend calls the API, you don't need to set `m.Tokens` or create the `personal_access_tokens` table:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(auth.Session[models.User]{})
	m.StatefulAPI = true
},
```

Sign users in through your usual [login route](authentication.md#attempting-a-login) and protect your API routes with `auth.Authenticate`. If a user's session expires, protected API routes return a `401` response so your frontend can redirect them to your login page.

<a name="spa-logging-in"></a>
### Logging in and CSRF protection

If your frontend is served separately from Laravel rather than rendered by a Laravel `web` route, the browser won't have a CSRF cookie yet when it posts to your login route. Add a `GET` route in `routes/web.go` that your frontend can call first to receive the `XSRF-TOKEN` cookie:

```go
route.Get("/csrf-cookie", func(*web.Request) *web.Response {
	return web.NoContent()
})
```

Configure your HTTP client to include cookies and send the URL-decoded `XSRF-TOKEN` cookie value in the `X-XSRF-TOKEN` header on state-changing requests. Using `fetch`, request the CSRF cookie before posting your login credentials, then include `credentials: 'include'` on your API requests:

```js
await fetch('https://api.example.com/csrf-cookie', {
	credentials: 'include',
});

const xsrfToken = decodeURIComponent(
	document.cookie
		.split('; ')
		.find((row) => row.startsWith('XSRF-TOKEN='))
		?.split('=')[1] ?? '',
);

await fetch('https://api.example.com/login', {
	method: 'POST',
	credentials: 'include',
	headers: {
		'Content-Type': 'application/json',
		'X-XSRF-TOKEN': xsrfToken,
	},
	body: JSON.stringify({ email, password }),
});

const orders = await fetch('https://api.example.com/api/orders', {
	credentials: 'include',
}).then((response) => response.json());
```

<a name="sharing-the-session"></a>
### Sharing a session across subdomains

If your frontend and API share an origin, you can leave the session cookie's domain unset. For a frontend on a separate subdomain, such as `app.example.com` calling `api.example.com`, share cookies across subdomains by setting `SESSION_DOMAIN=.example.com` in `.env`.

In `bootstrap/app.go`, allow the exact frontend origin, set `AllowCredentials` to `true`, and include your login, logout, and `/csrf-cookie` routes in your [CORS paths](routing.md#cors) along with `api/*`:

```go
m.Replace(middleware.HandleCORS{
	Paths:            []string{"api/*", "csrf-cookie", "login", "logout"},
	AllowedOrigins:   []string{"https://app.example.com"},
	AllowCredentials: true,
})
```

> [!WARNING]
> Only share cookies across subdomains you control. Every matching subdomain receives the session cookie. On shared hosting, use a domain you own or serve both the app and the API from the same host.

<a name="testing"></a>
## Testing

To test which routes a token with specific scopes may call, use `ActingAs` with `WithScopes` in a [feature test](testing.md). The test doesn't need to create a token:

```go
func TestTheExportCannotCreateOrders(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).
		WithScopes("orders:read").
		PostJSON("/api/orders", nil).
		AssertForbidden()
}
```

Without `WithScopes`, the user is granted every scope.
