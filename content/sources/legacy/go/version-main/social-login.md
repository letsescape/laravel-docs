# Social login

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Google](#google)
    - [GitHub](#github)
    - [Microsoft](#microsoft)
- [Preparing your users table](#preparing-your-users-table)
- [Authentication](#authentication)
    - [Routing](#routing)
    - [Logging the user in](#logging-the-user-in)
    - [Linking existing accounts](#linking-existing-accounts)
    - [When the user cancels](#when-the-user-cancels)
    - [Access scopes and optional parameters](#access-scopes-and-optional-parameters)
- [Retrieving user details](#retrieving-user-details)
    - [Restricting logins to your organization](#restricting-logins-to-your-organization)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Someone trying your application for the first time may not want to make up yet another password. For example, a **Continue with Google** button lets them sign up with an account they already have, and log back in later with one click. The `auth/social` package lets your users log in with their Google, GitHub, or Microsoft accounts. It sends the user to the provider, checks the response that comes back, and gives you the user's ID, name, and email address. You decide what to store, then log the user in with [`auth.Login`](authentication.md#logging-in-a-user-you-already-have), as you would after any other login.

Social login keeps each login's state in the [session](session.md), so put its routes in your `web` routes.

<a name="configuration"></a>
## Configuration

Before your users can log in with a provider, create an OAuth application in that provider's developer console. The console gives you a client ID and a client secret, which you add to your `.env` file. Add only the providers your application offers:

```ini
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
```

When you create the application, the console also asks for a callback URL. That's where the provider sends the user after they approve your application. Laravel expects `/auth/{provider}/callback` on your application's host, such as `https://example.com/auth/google/callback`. For local development, register `http://localhost:8000/auth/google/callback` too.

To use another callback URL, set `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI`, or `MICROSOFT_REDIRECT_URI` to the URL you registered with the provider, and give your [callback route](#routing) the same path. A path on its own is relative to the request's host:

```ini
GOOGLE_REDIRECT_URI=/login/google/callback
```

<a name="google"></a>
### Google

In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**, and add your callback URL under **Authorized redirect URIs**.

<a name="github"></a>
### GitHub

In your GitHub settings, open **Developer settings**, then **OAuth Apps**, and create a new application. Its **Authorization callback URL** is your callback URL.

<a name="microsoft"></a>
### Microsoft

In the Microsoft Entra admin center, open **App registrations** and register a new application. Add your callback URL as a **Web** redirect URI, then create a client secret under **Certificates & secrets**.

The **Supported account types** you pick must match `MICROSOFT_TENANT`:

| `MICROSOFT_TENANT` | Who can log in |
| --- | --- |
| `common` | Anyone with a work, school, or personal Microsoft account. The default |
| `organizations` | Anyone with a work or school account |
| `consumers` | Anyone with a personal Microsoft account |
| A tenant ID | Only people in that one organization |

Under **Token configuration**, add the `xms_edov` optional claim to the ID token. The claim tells Laravel whether a work or school account's email address belongs to the person logging in. Without it, Laravel reports those addresses as unverified, and your application can't [link the accounts](#linking-existing-accounts) to existing users. Personal Microsoft accounts don't need the claim.

<a name="preparing-your-users-table"></a>
## Preparing your users table

Your users table needs to record which provider account belongs to each user, so add `provider` and `provider_id` columns. Users who sign up through a provider have no password, so make the `password` column nullable too. This migration changes the `users` table that new applications create:

```go
// database/migrations/2026_11_12_000000_add_social_login_to_users_table.go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
)

func addSocialLoginToUsersTable(ctx context.Context) error {
	return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
		table.String("password").Nullable().Change()
		table.String("provider").Nullable()
		table.String("provider_id").Nullable()

		table.Unique("provider", "provider_id")
	})
}
```

List it in `All`, in `database/migrations/migrations.go`, after the migration that creates the table:

```go
{Name: "2026_11_12_000000_add_social_login_to_users_table", Run: addSocialLoginToUsersTable},
```

Then add the fields to your `User` model, and make its password a pointer, which is `nil` for a user without one. Keep the model's methods, such as `MailAddress`, which [password reset](passwords.md) emails need:

```go
// models/user.go
type User struct {
	ID              int64      `json:"id"`
	Name            string     `json:"name"`
	Email           string     `json:"email"`
	EmailVerifiedAt *time.Time `json:"email_verified_at"`
	Password        *string    `json:"-"`
	RememberToken   *string    `json:"-"`
	Provider        *string    `json:"provider"`
	ProviderID      *string    `json:"-"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`
}
```

Your login form keeps working for users who have a password. A user who signed up through a provider can't log in through the form until they set a password with a [password reset](passwords.md).

<a name="authentication"></a>
## Authentication

<a name="routing"></a>
### Routing

To log users in with a provider, you need two routes: one that sends the user to the provider, and one that receives them when they come back. A `{provider}` parameter lets one pair of routes serve every provider. Add them to `routes/web.go` in a [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) group, with your other guest-only pages:

```go
route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
	route.Get("/auth/{provider}/redirect", sociallogin.Redirect)
	route.Get("/auth/{provider}/callback", sociallogin.Callback)
})
```

The redirect handler, in a `sociallogin` package of your own, passes the provider to `social.Redirect`, which sends the user to the provider's login page:

```go
// handlers/sociallogin/sociallogin.go
package sociallogin

import (
	"github.com/laravel/go-framework/auth/social"
	"github.com/laravel/go-framework/web"
)

func Redirect(r *web.Request) *web.Response {
	return social.Redirect(r, social.Provider(r.PathValue("provider")))
}
```

`social.Redirect` accepts `google`, `github`, and `microsoft`, so a request for any other provider name in the URL gets a `404`. A provider whose client ID and secret you haven't set gets a `404` too, and a warning in your log names the variables to set.

Link to the redirect route from your login page, with Inertia's `<Link>` or a plain `<a>` tag. `social.Redirect` tells Inertia to leave your application with a full page load:

```tsx
import { Link } from "@inertiajs/react";

<Link href="/auth/google/redirect">Continue with Google</Link>
<Link href="/auth/microsoft/redirect">Continue with Microsoft</Link>
```

<a name="logging-the-user-in"></a>
### Logging the user in

When the user approves your application, the provider sends them back to your callback route. There, `social.User` checks that the callback belongs to a login this user's session started, then asks the provider who the user is. This callback handler, in the same file, creates the user's account on their first visit and logs them in:

```go
package sociallogin

import (
	"cmp"
	"context"
	"database/sql"
	"errors"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/auth/social"
	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Callback(r *web.Request) *web.Response {
	profile, err := social.User(r, social.Provider(r.PathValue("provider")))
	if err != nil {
		return web.Fail(err)
	}

	user, err := findOrCreateUser(r, profile)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		inertia.Flash(r, "status", "We couldn't confirm your email address.")

		return web.Redirect("/login")
	}

	if err := auth.Login(r, user, true); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}

func findOrCreateUser(ctx context.Context, profile *social.Profile) (*models.User, error) {
	provider := string(profile.Provider)

	linked, err := model.Query[models.User]().Where("provider", "=", provider).Where("provider_id", "=", profile.ID).First(ctx)
	if err == nil {
		return &linked, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return nil, err
	}

	email := profile.VerifiedEmail()
	if email == "" {
		return nil, nil
	}

	user, err := model.Query[models.User]().Where("email", "=", email).First(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		now := date.Now(ctx)
		user = models.User{Name: cmp.Or(profile.Name, email), Email: email, EmailVerifiedAt: &now, Provider: &provider, ProviderID: &profile.ID}

		return &user, model.Create(ctx, &user)
	}
	if err != nil {
		return nil, err
	}

	if user.EmailVerifiedAt == nil {
		if err := model.Update(ctx, &user, db.Values{"password": nil, "email_verified_at": date.Now(ctx)}); err != nil {
			return nil, err
		}
	}
	if user.Provider == nil {
		if err := model.Update(ctx, &user, db.Values{"provider": provider, "provider_id": profile.ID}); err != nil {
			return nil, err
		}
	}

	return &user, nil
}
```

The handler finds a returning user by their ID at the provider, which stays the same when they change their email address there. Always look users up by `profile.Provider` and `profile.ID` first, and never by email alone.

The provider confirmed the new user's email address, so the handler marks it verified, and the user doesn't get a [verification email](verification.md). When the provider sends no verified address, `findOrCreateUser` returns no user, and the handler sends the user back to the login page with a message instead, which it flashes with [`inertia.Flash`](inertia.md#flash-data) so the Inertia login page receives it.

<a name="linking-existing-accounts"></a>
### Linking existing accounts

Someone who signed up with a password may later click **Continue with Google**. The handler above finds their account by email address, links it to their Google account, and logs them in.

Before it links an account whose email address your application never verified, the handler removes the account's password and marks the address verified. Otherwise, someone could sign up with another person's address and a password of their own, and keep using that password after the address's owner links their Google account. Removing the password also logs out every session and remember cookie made with it. If the owner wants a password, they can set one with a [password reset](passwords.md).

Only link accounts by an email address that `VerifiedEmail` returns. It returns the address only when the provider confirmed that the user controls it. An unverified address could be anyone's: the administrator of any Microsoft organization can give one of their accounts your user's address.

When you need the address for something else, such as a contact address, read `profile.Email`. It holds the address even when the provider didn't verify it, and `profile.EmailVerified` says whether the provider did.

<a name="when-the-user-cancels"></a>
### When the user cancels

When the user declines on the provider's consent screen, `social.User` returns `social.ErrDenied`. Passed to `web.Fail`, it responds with a `403`. Most applications send the user back to the login page instead, by checking for it first in the callback handler:

```go
profile, err := social.User(r, social.Provider(r.PathValue("provider")))
if errors.Is(err, social.ErrDenied) {
	return web.Redirect("/login")
}
if err != nil {
	return web.Fail(err)
}
```

Pass the other errors to `web.Fail`. `social.ErrInvalidState` is a `403` for a callback that doesn't belong to a login from this session, such as an old callback URL opened again. A `*social.ProviderError` is a `502` for a provider that failed, and Laravel reports it, so you'll find the reason in your logs.

<a name="access-scopes-and-optional-parameters"></a>
### Access scopes and optional parameters

Each provider asks for the user's profile and email address by default. To ask for more, such as access to the user's GitHub repositories, call `social.RedirectWith` with the scopes. They add to the defaults:

```go
func ConnectGitHub(r *web.Request) *web.Response {
	return social.RedirectWith(r, social.GitHub, social.Options{Scopes: []string{"repo"}})
}
```

Some providers accept other parameters on the redirect. For example, `prompt=select_account` makes Google and Microsoft show their account chooser, even when the user is logged in to only one account:

```go
return social.RedirectWith(r, social.Google, social.Options{Params: url.Values{"prompt": {"select_account"}}})
```

Don't put `state`, `scope`, or `redirect_uri` in `Params`. Social login sets them itself, and `RedirectWith` panics on them. Use `Scopes` to ask for scopes.

<a name="retrieving-user-details"></a>
## Retrieving user details

`social.User` returns a `*social.Profile`. These are its fields:

| Field | Type | What it holds |
| --- | --- | --- |
| `Provider` | `social.Provider` | The provider the user logged in with |
| `ID` | `string` | The user's ID at the provider. It never changes |
| `Name` | `string` | The user's full name |
| `Nickname` | `string` | The user's GitHub username. Google and Microsoft don't have one |
| `Email` | `string` | The email address, whether or not the provider verified it |
| `EmailVerified` | `bool` | Whether the provider verified that the user owns `Email` |
| `Avatar` | `string` | The URL of the user's picture, from Google and GitHub |
| `Token` | `social.Token` | The access token, for calling the provider's API on the user's behalf |
| `Raw` | `map[string]any` | Everything the provider said about the user |

A field the provider didn't send is empty. The `social.Token` in the `Token` field holds the access token itself in `Access`. Its `Refresh` and `ExpiresAt` fields are set when the provider sends them, and `Scopes` lists the scopes the user granted. Printing a `social.Token` hides the access token, but encoding it as JSON doesn't. If you call the provider's API later, store the `social.Token` in an [encrypted column](encryption.md#encrypting-model-columns).

For anything else the provider sends, read `Raw` in your callback. For Google and Microsoft, `Raw` holds the claims of the user's ID token. For GitHub, it holds the response of GitHub's `/user` API, which includes the user's company:

```go
company, _ := profile.Raw["company"].(string)
```

<a name="restricting-logins-to-your-organization"></a>
### Restricting logins to your organization

To let only your own organization's Microsoft accounts log in, set [`MICROSOFT_TENANT`](#microsoft) to your tenant ID. Microsoft then refuses everyone else.

Google needs a check in your callback handler, right after `social.User` returns the profile. Google Workspace accounts carry their domain in the `hd` claim, which personal accounts don't have:

```go
if profile.Provider == social.Google && profile.Raw["hd"] != "example.com" {
	return web.Abort(http.StatusForbidden)
}
```

You may also pass `"hd": {"example.com"}` in [`Params`](#access-scopes-and-optional-parameters), so Google's account chooser offers only your organization's accounts. Keep the check anyway, since anyone can remove the parameter from the URL.

<a name="testing"></a>
## Testing

Your tests shouldn't log in to Google. The test client's `FakeSocial` method returns a client whose logins with a provider skip it. With that client, `social.Redirect` sends the user to a fake URL, and `social.User` returns the profile you give it, without asking the provider or checking the session:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/auth/social"
	"github.com/laravel/go-framework/db"

	"app/tests"
)

func TestPeopleCanSignUpWithGoogle(t *testing.T) {
	client := tests.New(t)
	google := client.FakeSocial(social.Google, &social.Profile{ID: "google-123", Name: "Taylor Otwell", Email: "taylor@laravel.com", EmailVerified: true})

	google.Get("/auth/google/redirect").AssertRedirect("https://social.fake/google/authorize")
	google.Get("/auth/google/callback").AssertRedirect("/dashboard")

	client.Get("/dashboard").AssertOK()
	client.AssertDatabaseHas("users", db.Values{"email": "taylor@laravel.com", "provider_id": "google-123"})
}
```

The fake client shares its cookies with `client`, so the user it logged in stays logged in for `client`'s requests.

A fake profile's `Raw` is `nil`, so code that reads it, such as the [`hd` check](#restricting-logins-to-your-organization), finds no claims. Give the fake profile the claims the provider would send, as in `Raw: map[string]any{"hd": "example.com"}`.

To test a user who arrives with an unverified email address, leave `EmailVerified` false. To test a user who cancels, use `FakeSocialDenied`. This test expects the callback from [When the user cancels](#when-the-user-cancels), which sends them back to the login page:

```go
client.FakeSocialDenied(social.Microsoft).Get("/auth/microsoft/callback").AssertRedirect("/login")
```
