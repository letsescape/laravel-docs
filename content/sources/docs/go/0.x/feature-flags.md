# Feature Flags

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The features table](#the-features-table)
- [Defining features](#defining-features)
    - [Listing your features](#listing-your-features)
    - [Stored names](#stored-names)
    - [Queries, services, and configuration](#services-and-config)
- [Rich values](#rich-values)
- [Checking features](#checking-features)
    - [Users](#users)
    - [Teams and other scopes](#teams-and-other-scopes)
    - [Guests](#guests)
    - [Application-wide features](#application-wide-features)
    - [Middleware](#middleware)
    - [Sharing features with pages](#sharing-features-with-pages)
    - [Eager loading](#eager-loading)
- [Before hooks](#before-hooks)
- [Updating values](#updating-values)
    - [Every scope at once](#every-scope-at-once)
    - [Purging features](#purging-features)
- [Features by name](#features-by-name)
- [Feature stores of your own](#feature-stores-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Feature flags let you roll out new functionality gradually, without a deploy at each step. You may turn a new API on for your staff first, expand it to one customer in a hundred, and eventually turn it on for everyone. You may also run A/B experiments, such as showing each user one of three colors for your "Buy now" button and keeping the color that sells best.

In Laravel, a feature is a Go function that decides the feature's first value for a user, a team, or the whole application. Laravel stores that value, so the user gets the same answer on every later request until you change or forget it. The `feature` package defines your features and checks them with the context you pass it, such as the request in a handler.

<a name="configuration"></a>
## Configuration

By default, Laravel stores feature values in your database, so every server agrees on each user's value and stored values survive deploys. Configure where Laravel stores feature values with these environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`, `memory`, or the name of a store that a [package](packages.md#what-a-package-can-add) adds. |
| `DB_FEATURE_CONNECTION` | The default database | The `database` store's connection, one of [`cfg.Database.Connections`](database.md#using-more-than-one-database). |
| `DB_FEATURE_TABLE` | `features` | The `database` store's table. |

The `memory` store keeps values in each process's memory and loses them when the process stops. It's fine for local development and tests, and Laravel uses it automatically when your application has no database, which is when `DATABASE_URL` isn't set.

<a name="the-features-table"></a>
### The features table

The `database` store keeps values in a `features` table. Before you check your first feature, create a [migration](migrations.md) that calls `feature.CreateTable(ctx)` and list it in [`migrations.All`](migrations.md#registering-migrations):

```go
// database/migrations/2026_01_01_000000_create_features_table.go
package migrations

import (
	"context"

	"go.laravel.com/feature"
)

func createFeaturesTable(ctx context.Context) error {
	return feature.CreateTable(ctx)
}
```

Then run your migrations:

```shell
laravel migrate
```

`feature.CreateTable` creates the `features` table (or the table configured by `DB_FEATURE_TABLE`) with its unique index on `name` and `scope`, so concurrent first-time checks agree on one stored value.

<a name="defining-features"></a>
## Defining features

To define a feature, call `feature.Define` with the feature's name and its function, and keep the result in a package-level variable in a `features` package. The function takes a context and the scope it decides for, usually your `*models.User`, and returns whether the feature is active. For example, if your `User` model has an `IsStaff` field, this feature enables a new API for staff and for one in a hundred other users:

```go
// features/features.go
package features

import (
	"context"

	"go.laravel.com/feature"
	"go.laravel.com/lottery"

	"app/models"
)

var NewAPI = feature.Define("new_api", func(ctx context.Context, user *models.User) (bool, error) {
	return user.IsStaff || lottery.Odds(1, 100).Draw(ctx), nil
})
```

The function runs once for each user, on the first check of the feature for that user, and Laravel stores what it returns. Later checks read the stored value without running the function again, so each user gets one [lottery](lottery.md) draw and keeps its result.

<a name="listing-your-features"></a>
### Listing your features

Laravel needs to know every feature your application defines, so list each one in `Options.Features`. Laravel uses the list to check that no two features share a name, to [share](#sharing-features-with-pages) every feature with your pages, and to keep the listed features' values when you [purge](#purging-features) the features you removed. Keep the list in `features.All`, next to your features, and pass it to `Options.Features` in `bootstrap/app.go`:

```go
// features/features.go
var All = []feature.Definition{NewAPI, PurchaseButton, BillingV2}
```

```go
// bootstrap/app.go
return laravel.Options{
	// ...
	Features: features.All,
}
```

Checking a feature that isn't in the list panics with a message that tells you to add it. A [package](packages.md#feature-flags) adds its own features with `app.Features` when it registers, so you don't list a package's features yourself.

<a name="stored-names"></a>
### Stored names

Laravel stores each value under the name you pass to `feature.Define`, not under the Go variable's name. Renaming a feature would orphan every value already stored under the old name, so keep the stored name when you rename the variable:

```go
var NewServersAPI = feature.Define(
	"new_api",
	func(ctx context.Context, user *models.User) (bool, error) {
		return user.IsStaff, nil
	},
)
```

A name may be any text, so you may also give a feature a name that reads well in your pages or admin screens, such as `purchase-button`.

<a name="services-and-config"></a>
### Queries, services, and configuration

A feature's function receives the context of the check, so it may query the database or call another service before it decides. For example, this feature enables a new editor for authors with at least ten published posts:

```go
// features/features.go
package features

import (
	"context"

	"go.laravel.com/feature"
	"go.laravel.com/model"

	"app/models"
)

var NewEditor = feature.Define("new_editor", func(ctx context.Context, user *models.User) (bool, error) {
	published, err := model.Query[models.Post]().
		Where("user_id", "=", user.ID).
		WhereNotNull("published_at").
		Count(ctx)
	if err != nil {
		return false, err
	}

	return published >= 10, nil
})
```

If the function returns an error, the check fails with that error, nothing is stored, and the next check runs the function again.

The context also carries the application, so the function may reach your application's [services](services.md) with `services.From(ctx)` and its configuration with `config.From(ctx)`. The function runs only on a scope's first check, so changing your configuration later doesn't change values that are already stored.

<a name="rich-values"></a>
## Rich values

Not every feature is on or off. For an experiment with several variants, such as testing three colors for your "Buy now" button, return the variant from the function, in any type that `encoding/json` can encode. The type's zero value, such as `""` or a nil pointer, means the feature is inactive:

```go
// features/features.go
type ButtonColor string

const (
	BlueSapphire ButtonColor = "blue-sapphire"
	SeafoamGreen ButtonColor = "seafoam-green"
	TartOrange   ButtonColor = "tart-orange"
)

var PurchaseButton = feature.Define(
	"purchase-button",
	func(ctx context.Context, user *models.User) (ButtonColor, error) {
		colors := []ButtonColor{BlueSapphire, SeafoamGreen, TartOrange}

		return colors[user.ID%3], nil
	},
)
```

Laravel stores a rich value as JSON, such as `"seafoam-green"`. If a stored value no longer decodes into the feature's type, such as after you change the type from a string to a struct, Laravel runs the function again and stores the new result.

<a name="checking-features"></a>
## Checking features

Every check names a feature and a scope, which is the user, team, or other value that the feature decides for. To check a feature, pass the scope to `feature.For`, then call `Active` or `Value` with the request or another context.

<a name="users"></a>
### Users

A feature checks a scope by calling its `FeatureScope` method, which returns the key that Laravel stores the scope's values under. Give your `User` model a `FeatureScope` method in `models/user.go`, built with `feature.KeyOf`:

```go
// models/user.go
func (u *User) FeatureScope() string {
	return feature.KeyOf("User", u.ID)
}
```

In a handler, pass the logged-in user that `r.User` returns to `feature.For`, and call `Active`:

```go
package servers

import (
	"go.laravel.com/feature"
	"go.laravel.com/web"

	"app/features"
	"app/handlers/servers/v1"
	"app/handlers/servers/v2"
	"app/models"
)

func Index(r *web.Request) *web.Response {
	user := r.User[models.User]()
	active, err := feature.For(user).Active(r, features.NewAPI)
	if err != nil {
		return web.Fail(err)
	}
	if active {
		return v2.Index(r)
	}

	return v1.Index(r)
}
```

Use `Value` to get the typed value the function returned, whether a `bool` or a [rich value](#rich-values):

```go
color, err := feature.For(user).Value(r, features.PurchaseButton)
if err != nil {
	return web.Fail(err)
}

if color == "" {
	// Don't show the button...
} else {
	// Show the button in this color...
}
```

Laravel keeps each value in memory for the rest of the request, so checking the same feature several times for one user reads the store only once. The next request reads from the store again. A [command](console.md) or a [queued job](queues.md) checks features with the `ctx` it receives, and each run of a command and each attempt of a job reads the store again.

<a name="teams-and-other-scopes"></a>
### Teams and other scopes

To scope a feature to a whole team, such as a new billing page that every member of a team should see together, give your `Team` model a `FeatureScope` method too:

```go
// models/team.go
func (t *Team) FeatureScope() string {
	return feature.KeyOf("Team", t.ID)
}
```

Pass `feature.KeyOf` a short kind that never changes, such as `"Team"`. Changing the kind orphans every value already stored for your teams.

A team feature's function takes a `*models.Team`. For example, this feature enables the new billing page for teams with 50 seats or more, and for one in a hundred smaller teams:

```go
var BillingV2 = feature.Define("billing_v2", func(ctx context.Context, team *models.Team) (bool, error) {
	return team.Seats >= 50 || lottery.Odds(1, 100).Draw(ctx), nil
})
```

Then check the feature for a team you've loaded:

```go
active, err := feature.For(team).Active(r, features.BillingV2)
if err != nil {
	return web.Fail(err)
}
if active {
	return web.Redirect("/billing/v2")
}
```

Each feature is typed to its scope, so checking a team feature for a user doesn't compile.

<a name="guests"></a>
### Guests

When nobody is logged in, `r.User` returns a nil user, so the handlers above also work on pages that guests may see. A feature is inactive for a nil user, and Laravel doesn't run the feature's function. To decide a feature for guests as well, call `ForGuests` where you define the feature. Laravel then runs the function with a nil user for guests, and every guest shares one stored value:

```go
var HolidayBanner = feature.Define(
	"holiday_banner",
	func(ctx context.Context, user *models.User) (bool, error) {
		return user == nil || !user.IsStaff, nil
	},
).ForGuests()
```

<a name="application-wide-features"></a>
### Application-wide features

When a feature has one value for everyone, such as a banner that announces scheduled maintenance, define it with a function that takes `feature.Global` in place of a scope:

```go
var MaintenanceBanner = feature.Define(
	"maintenance_banner",
	func(ctx context.Context, _ feature.Global) (bool, error) {
		return false, nil
	},
)
```

Check and update application-wide features with the `feature` package's top-level functions, which take no scope:

```go
active, err := feature.Active(r, features.MaintenanceBanner)
if err != nil {
	return web.Fail(err)
}

if active {
	// Show the banner...
}
```

<a name="middleware"></a>
### Middleware

To restrict a route to users who have a feature, attach `middleware.RequireFeature` in your route file. For user-scoped features, it reads the logged-in user from the request automatically; for `feature.Global` features, it checks the global scope. When the feature is inactive, Laravel responds with `400 Bad Request`:

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/middleware"
	"go.laravel.com/routing"

	"app/features"
	"app/handlers/servers"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Middleware(middleware.RequireFeature(features.NewAPI)).
		Get("/servers", servers.Index)
}
```

To require several features, attach one `RequireFeature` for each. To return a different response when the feature is inactive, such as a redirect to an upgrade page, pass a handler to `Otherwise`, which runs in place of the route's handler:

```go
route.Middleware(
	middleware.RequireFeature(features.NewAPI).Otherwise(func(r *web.Request) *web.Response {
		return web.Redirect("/upgrade")
	}),
).Get("/servers", servers.Index)
```

For a custom scope such as a team, chain `For` with a function that resolves the scope from the request:

```go
route.Middleware(
	middleware.RequireFeature(features.BillingV2).For(func(r *web.Request) (*models.Team, error) {
		team, err := model.FromRoute[models.Team](r, "team")

		return &team, err
	}),
).Get("/teams/{team}/billing", billing.Show)
```

<a name="sharing-features-with-pages"></a>
### Sharing features with pages

Your pages often need feature values to show or hide parts of the UI, such as a link or a button's color. `All` returns the value of every feature of the scope's type, keyed by stored name. An inactive feature is `false` and a rich value is the variant itself, such as `"seafoam-green"`, so the map encodes as JSON that your pages can read:

```json
{ "new_api": true, "purchase-button": "seafoam-green", "holiday_banner": false }
```

If your application uses [Inertia](inertia.md), add the map to the props that the `share` function in `bootstrap/app.go` returns, so every page receives it:

```go
// bootstrap/app.go
func share(r *web.Request) (inertia.Props, error) {
	user := models.CurrentUser(r)

	flags, err := feature.For(user).All(r)
	if err != nil {
		return nil, err
	}

	return inertia.Props{
		"name":      config.From(r).App.Name,
		"auth.user": user,
		"features":  flags,
	}, nil
}
```

The map from `feature.For(user).All` leaves out application-wide features. If your pages need those too, add the map that `feature.All(r)` returns.

If your pages are [views](views.md), every view has a built-in `feature` function that checks a feature by its stored name for the logged-in user, or globally for an application-wide feature. An inactive feature returns its type's zero value (such as `false` or `""`), a rich value returns the value itself, and a name that no feature has fails the render:

```html
{{if feature "new_api"}}
	<a href="/api/docs">Try the new API</a>
{{end}}

{{if eq (feature "purchase-button") "tart-orange"}}
	<button class="bg-orange-500">Buy now</button>
{{end}}
```

For a feature scoped to another model, such as a team, or in a mail view that has no logged-in user, pass the scope as the second argument:

```html
{{if feature "billing_v2" .Team}}
	<a href="/billing">Manage billing</a>
{{end}}
```

> [!WARNING]
> Hiding a link or button doesn't protect the route behind it. Always check the feature in the route's handler too, or guard the route with [`RequireFeature`](#middleware).

<a name="eager-loading"></a>
### Eager loading

When you render a list of scopes, such as a table of teams, and check a feature for each one, Laravel would query the store once per team. To read every team's value in one query, call `feature.Load` with the teams before the loop:

```go
if err := feature.Load(r, features.BillingV2, teams...); err != nil {
	return web.Fail(err)
}

for _, team := range teams {
	billing, err := feature.For(team).Active(r, features.BillingV2)
	if err != nil {
		return web.Fail(err)
	}

	// ...
}
```

<a name="before-hooks"></a>
## Before hooks

Sometimes you need to override a feature for a while without losing its stored values. For example, you may find a bug in a new checkout halfway through its rollout, and want to hide the checkout from everyone except staff while you fix it. A before hook runs on every check, before Laravel reads the stored value, so it can decide the check without changing what's stored. Add one to the feature with `Before`. In this example, only staff see the new checkout while `CHECKOUT_PAUSED` is `true` in your `.env` file:

```go
// features/features.go
var NewCheckout = feature.Define(
	"new_checkout",
	func(ctx context.Context, user *models.User) (bool, error) {
		return lottery.Odds(1, 10).Draw(ctx), nil
	},
).Before(func(ctx context.Context, user *models.User) (bool, bool) {
	if os.Getenv("CHECKOUT_PAUSED") != "true" {
		return false, false
	}

	return user.IsStaff, true
})
```

The hook returns a value and whether that value decides the check. When it reports `true`, the check returns the hook's value and the store keeps the value it had. When it reports `false`, the stored value decides, so once you unset `CHECKOUT_PAUSED`, every user gets their stored value back. Laravel reads `.env` into the process's environment when the application starts, so `os.Getenv` sees its variables.

<a name="updating-values"></a>
## Updating values

You may update a scope's stored value yourself, such as to give a customer early access to the new API, from a handler, a command, or a job:

```go
flags := feature.For(user)

err := flags.Activate(r, features.NewAPI)
err = flags.ActivateWith(r, features.PurchaseButton, features.TartOrange)
err = flags.Deactivate(r, features.NewAPI)
err = flags.Forget(r, features.PurchaseButton)
```

Use `Activate` for features that return `bool`, and `ActivateWith` for features with a rich value. `Forget` deletes the stored value, so the next check runs the function again. For application-wide features, call the `feature` package's functions of the same names, such as `feature.Deactivate(r, features.MaintenanceBanner)`.

<a name="every-scope-at-once"></a>
### Every scope at once

Once a feature is ready for everyone, or an experiment has a winner, call `feature.ForEveryone` to update every stored value of the feature at once:

```go
err := feature.ForEveryone().Activate(r, features.NewAPI)

err = feature.ForEveryone().ActivateWith(r, features.PurchaseButton, features.SeafoamGreen)
```

`Activate`, `ActivateWith`, and `Deactivate` change only values that are already stored. A user who hasn't been checked yet still gets the function's result on their first check, so update the function too when you finish a rollout. `Forget` deletes every stored value of the feature, so every scope runs the function again on its next check.

<a name="purging-features"></a>
### Purging features

The `feature:purge` command deletes the stored values of the features you name. Purging a feature that your code still defines makes every scope run its function again on the next check, and purging a feature you removed cleans up the values it left behind:

```shell
laravel feature:purge new_api purchase-button
```

Running `feature:purge` with no names purges every stored feature, so every feature is decided again. To keep some features, pass `--except` once for each feature you keep. You may also pass `--except-defined`, such as during a deploy, to purge only the features that are no longer in `Options.Features`:

```shell
laravel feature:purge --except-defined
```

<a name="features-by-name"></a>
## Features by name

An admin dashboard or API receives feature names as text rather than as your Go variables. Call `feature.Find` to look up a feature by its stored name. It returns the feature as a `feature.Definition`, and reports `false` when your application doesn't define a feature with that name. `ValueOf` and `Set` take a `Definition` and work with untyped values, such as JSON from a request.

For example, this handler sets a feature for a user at `PUT /admin/users/{user}/features`. Protect the route so that only admins reach it, as the [authorization](authorization.md) guide describes:

```go
package admin

import (
	"net/http"

	"go.laravel.com/feature"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func UpdateFeature(r *web.Request) *web.Response {
	type featureInput struct {
		Name  string `json:"name"`
		Value any    `json:"value"`
	}
	input, err := r.Bind[featureInput]()
	if err != nil {
		return web.Fail(err)
	}

	flag, ok := feature.Find(r, input.Name)
	if !ok {
		return web.Abort(http.StatusNotFound)
	}

	user, err := model.FromRoute[models.User](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	if err := feature.For(&user).Set(r, flag, input.Value); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
```

The value must be what the feature's type encodes to, such as `"seafoam-green"` for `features.SeafoamGreen`, and `false` or `null` deactivates the feature. When the value doesn't fit the feature's type, Laravel responds with a `422` that names the feature and stores nothing. To list every feature your application defines, call `feature.Defined(r)`.

<a name="feature-stores-of-your-own"></a>
## Feature stores of your own

To keep feature values in another backend, such as Redis or an external feature flag service, implement the `feature.Store` interface. Each value is a feature's JSON for one scope, keyed by the feature's name and the scope's key, so your store keeps the bytes and returns them unchanged:

```go
type Store interface {
	Get(ctx context.Context, features, scopes []string) (map[feature.Pair][]byte, error)
	Add(ctx context.Context, feature, scope string, value []byte) ([]byte, error)
	Set(ctx context.Context, feature, scope string, value []byte) error
	UpdateAll(ctx context.Context, feature string, value []byte) error
	Forget(ctx context.Context, feature, scope string) error
	Purge(ctx context.Context, features ...string) error
	Names(ctx context.Context) ([]string, error)
}
```

Each method's doc comment says what the method must do. `Add` must check and store in one atomic step, such as an insert that ignores a conflict on a unique key, so that concurrent first-time checks agree on one value.

Register the store by name in the `Register` option of `bootstrap/app.go`. In this example, `stores` is a package of your own that holds the Redis store:

```go
return laravel.Options{
	// ...

	Features: features.All,
	Register: func(app *laravel.Registrar) error {
		app.FeatureStore("redis", stores.NewRedisFeatureStore(
			app.Env().String("REDIS_ADDR", "127.0.0.1:6379"),
		))

		return nil
	},
}
```

Then select the store in `.env` with `FEATURE_STORE=redis`. Because `FEATURE_STORE` chooses the store, your tests stay on the `memory` store they select for you. A package registers a store the same way with `app.FeatureStore` inside its `Register` method. To learn more, check out the packages guide's section on [what a package can add](packages.md#what-a-package-can-add).

<a name="testing"></a>
## Testing

Tests use the `memory` store, and each test builds its own application, so every test starts with an empty store and needs no features table.

To pin a feature's value for every scope for the rest of the test, call `feature.Fake` with the client's context:

```go
package feature_test

import (
	"testing"

	"go.laravel.com/feature"

	"app/features"
	"app/tests"
)

func TestTheNewAPIListsServers(t *testing.T) {
	client := tests.New(t)
	feature.Fake(client.Context(), features.NewAPI, true)
	feature.Fake(client.Context(), features.PurchaseButton, features.TartOrange)

	client.Get("/api/servers").AssertOK()
}
```

To change a value partway through a test, call `feature.Fake` again. To return a different value for each scope, call `feature.FakeUsing` with a function that takes the feature's scope, such as a `*models.User`, and returns the scope's value:

```go
feature.FakeUsing(client.Context(), features.NewAPI, func(user *models.User) bool {
	return user.ID == 1
})
```

For features that draw a [lottery](lottery.md#testing), you may also build the client with `laraveltest.Lottery(lottery.AlwaysWin)` or `laraveltest.Lottery(lottery.AlwaysLose)`. In HTTP tests where a specific feature matters, prefer `feature.Fake` over `lottery.Fix`, because the session middleware may use up fixed draws before your handler runs.
