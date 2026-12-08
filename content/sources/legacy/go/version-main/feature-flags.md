# Feature flags

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The features table](#the-features-table)
- [Defining features](#defining-features)
    - [Listing your features](#listing-your-features)
    - [Names](#names)
    - [Features with dependencies](#features-with-dependencies)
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

Feature flags let you ship code before everyone sees it. You may turn a new API on for your staff first, then for one customer in a hundred, then for everyone, without a deploy at each step. You may also show each user one of three colors for your "Buy now" button and keep the one that sells best.

In Laravel, a feature is a function that decides the feature's first value for a user, a team, or the whole application. Laravel stores that value, so the user gets the same answer on every later request until you change it. The `feature` package defines features, and checks them with the context you pass it, such as the request in a handler.

<a name="configuration"></a>
## Configuration

By default, Laravel stores feature values in your database, so every server agrees on each user's value and stored values survive deploys. These environment variables choose where Laravel stores feature values:

| Variable | Default | Meaning |
| --- | --- | --- |
| `FEATURE_STORE` | `database` when `DATABASE_URL` is set, and `memory` otherwise | `database` or `memory` |
| `DB_FEATURE_CONNECTION` | the default database | The `database` store's connection, one of [`cfg.Database.Connections`](database.md#using-more-than-one-database) |
| `DB_FEATURE_TABLE` | `features` | The `database` store's table |

The `memory` store keeps values in each process's memory and loses them when the process stops. It's fine for local development, and tests use it too, so your tests need no features table.

<a name="the-features-table"></a>
### The features table

The `database` store keeps values in a `features` table. A new application already has the [migration](migrations.md) that creates it, so run your migrations before you check your first feature:

```shell
go run . migrate
```

The migration is `database/migrations/0001_01_01_000001_create_features_table.go`. When your application doesn't have it, such as one that started before feature flags existed, add it yourself and list it in [`migrations.All`](migrations.md#registering-migrations):

```go
// database/migrations/0001_01_01_000001_create_features_table.go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
)

func createFeaturesTable(ctx context.Context) error {
	return schema.Create(ctx, "features", func(table *schema.Blueprint) {
		table.ID()
		table.String("name")
		table.String("scope")
		table.Text("value")
		table.Timestamps()
		table.Unique("name", "scope")
	})
}
```

Keep the unique index on `name` and `scope`. When two requests check a feature for the same user at once, the index makes them agree on one value.

<a name="defining-features"></a>
## Defining features

To define a feature, call `feature.Define` with the feature's name and its function. You may keep your features together in a `features` package. The function takes a context and the scope it decides for, usually your `*models.User`, and returns whether the feature is active. For example, say your `User` model has an `IsStaff` field. This feature rolls a new API out to staff, then to one customer in a hundred:

```go
// features/features.go
package features

import (
	"context"

	"github.com/laravel/go-framework/feature"
	"github.com/laravel/go-framework/lottery"

	"app/models"
)

var NewAPI = feature.Define("new_api", func(ctx context.Context, user *models.User) (bool, error) {
	return user.IsStaff || lottery.Odds(1, 100).Draw(ctx), nil
})
```

The function runs once for each user, on the first check of the feature for that user, and Laravel stores what it returns. Later checks read the stored value without running the function, so each user gets one random draw and keeps its result.

When the function returns an error, the check fails with it, nothing is stored, and the next check runs the function again.

<a name="listing-your-features"></a>
### Listing your features

List every feature in `Options.Features`. Laravel uses the list to check that no two features share a name, to [share](#sharing-features-with-pages) every feature with your pages, and to keep the listed features' values when you [purge](#purging-features) the features you removed. You may keep the list next to the features:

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

Checking a feature that isn't in the list panics, and the panic's message tells you to add the feature. A [package](packages.md#feature-flags) adds its own features with `app.Features` when it registers, so you don't list a package's features yourself.

<a name="names"></a>
### Names

Laravel stores each value under the feature's name. Renaming a feature would lose every stored value, so keep the feature's name once the feature ships, even when you rename its Go variable. A name may be any text, such as `purchase-button`. Your pages and admin screens show the name, so you may choose one that reads well there.

<a name="features-with-dependencies"></a>
### Features with dependencies

A feature's function receives the context of the check, which carries the application, so it may reach your application's [services](configuration.md#your-own-settings) with `services.From(ctx)`. For example, say your services hold a client for your billing provider. This feature gives the new invoices to users on the business plan:

```go
// features/features.go
package features

import (
	"context"

	"github.com/laravel/go-framework/feature"

	"app/models"
	"app/services"
)

var NewInvoices = feature.Define("new_invoices", func(ctx context.Context, user *models.User) (bool, error) {
	plan, err := services.From(ctx).Billing.Plan(ctx, user.ID)
	if err != nil {
		return false, err
	}

	return plan == "business", nil
})
```

<a name="rich-values"></a>
## Rich values

Not every feature is on or off. Say you're testing three colors for your "Buy now" button. Each user should see one color, and keep seeing it. Return the color from the function, in any type that `encoding/json` can encode. The type's zero value, such as `""` or a nil pointer, means the feature is inactive:

```go
// features/features.go
type ButtonColor string

const (
	BlueSapphire ButtonColor = "blue-sapphire"
	SeafoamGreen ButtonColor = "seafoam-green"
	TartOrange   ButtonColor = "tart-orange"
)

var PurchaseButton = feature.Define("purchase-button", func(ctx context.Context, user *models.User) (ButtonColor, error) {
	colors := []ButtonColor{BlueSapphire, SeafoamGreen, TartOrange}

	return colors[user.ID%3], nil
})
```

<a name="checking-features"></a>
## Checking features

Every check names a feature and a scope, which is the user, team, or other value that the feature decides for. To check a feature, pass the scope to `feature.For`, then call `Active` or `Value` with the request or another context.

<a name="users"></a>
### Users

To check a feature for a user, give your `User` model a `FeatureScope` method. It returns the key that Laravel stores the user's values under, which `feature.KeyOf` builds:

```go
// models/user.go
func (u *User) FeatureScope() string {
	return feature.KeyOf("User", u.ID)
}
```

Then check the feature in a handler, for the logged-in user that `r.User` returns:

```go
package servers

import (
	"github.com/laravel/go-framework/feature"
	"github.com/laravel/go-framework/web"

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

`Value` returns the value the function returned, which is a `bool` or a [rich value](#rich-values):

```go
color, err := feature.For(user).Value(r, features.PurchaseButton)
if err != nil {
	return web.Fail(err)
}

if color == "" {
	// Don't show the button...
}
```

Laravel keeps each value in memory for the rest of the request, so checking a feature twice for one user reads the store once and gives the same answer both times. A [command](console.md) or a [queued job](queues.md) checks features with the `ctx` it receives, as a handler checks them with `r`. Each run of a command and each attempt of a job reads the store again.

<a name="teams-and-other-scopes"></a>
### Teams and other scopes

Sometimes a feature should reach a whole team at once, such as a new billing page that every member of a team should see together. Give your `Team` model a `FeatureScope` method too:

```go
// models/team.go
func (t *Team) FeatureScope() string {
	return feature.KeyOf("Team", t.ID)
}
```

Pass `feature.KeyOf` a short kind that never changes, such as `"Team"`. Changing the kind loses every stored value for your teams.

A team feature's function takes a `*models.Team`. This one gives the new billing page to every team with 50 seats or more, and to one smaller team in a hundred:

```go
var BillingV2 = feature.Define("billing_v2", func(ctx context.Context, team *models.Team) (bool, error) {
	return team.Seats >= 50 || lottery.Odds(1, 100).Draw(ctx), nil
})
```

Then pass a team to `feature.For` to check the feature for that team:

```go
active, err := feature.For(team).Active(r, features.BillingV2)
if err != nil {
	return web.Fail(err)
}
if active {
	return web.Redirect("/billing/v2")
}
```

Each feature checks one scope type, so checking a team feature for a user doesn't compile.

<a name="guests"></a>
### Guests

When nobody is logged in, `r.User` returns a nil user, so the handlers above also work on pages that guests may see. A feature is inactive for a nil user, and Laravel doesn't run the feature's function. To decide a feature for guests too, call `ForGuests` where you define the feature. The function then runs with a nil user for a guest, and every guest shares one stored value:

```go
var HolidayBanner = feature.Define("holiday_banner", func(ctx context.Context, user *models.User) (bool, error) {
	return user == nil || !user.IsStaff, nil
}).ForGuests()
```

<a name="application-wide-features"></a>
### Application-wide features

Sometimes a feature has one value for everyone, such as a banner that announces scheduled maintenance. Define the feature with a function that takes `feature.Global`, and Laravel decides one value for the whole application:

```go
var MaintenanceBanner = feature.Define("maintenance_banner", func(ctx context.Context, _ feature.Global) (bool, error) {
	return false, nil
})
```

Check and change application-wide features with the `feature` package's functions, which take no scope:

```go
active, err := feature.Active(r, features.MaintenanceBanner)
```

<a name="middleware"></a>
### Middleware

To keep users without a feature out of a route, add the `middleware.EnsureFeatureIsActive` middleware in your route file. It takes the feature and a function that finds the scope in the request, such as the logged-in user, and responds with `400 Bad Request` when the scope doesn't have the feature:

```go
package routes

import (
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/middleware"
	"github.com/laravel/go-framework/routing"
	"github.com/laravel/go-framework/web"

	"app/features"
	"app/handlers/servers"
	"app/models"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Middleware(middleware.EnsureFeatureIsActive(features.NewAPI, loggedIn)).
		Get("/servers", servers.Index)
}

func loggedIn(r *web.Request) (*models.User, error) {
	return r.User[models.User](), nil
}
```

To require several features, add one `EnsureFeatureIsActive` for each. To respond some other way, pass a handler to `Otherwise`. It runs instead of the route's handler:

```go
route.Middleware(middleware.EnsureFeatureIsActive(features.NewAPI, loggedIn).Otherwise(func(r *web.Request) *web.Response {
	return web.Redirect("/upgrade")
})).Get("/servers", servers.Index)
```

For an application-wide feature, pass `nil` in place of the function. For a team feature, pass a function that loads the request's team. That function's signature is `func(r *web.Request) (*models.Team, error)`.

<a name="sharing-features-with-pages"></a>
### Sharing features with pages

Your pages often need feature values too, such as to show a link or pick a button's color. `All` returns the value of every feature of the scope's type, keyed by the feature's name. Inactive features are `false`, so the map encodes as JSON that your pages can read:

```json
{ "new_api": true, "purchase-button": "seafoam-green", "holiday_banner": false }
```

If your application uses [Inertia](inertia.md), add the map to the props that the `share` function in `bootstrap/app.go` returns, so every page receives it:

```go
func share(r *web.Request) (inertia.Props, error) {
	user := r.User[models.User]()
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

The map from `feature.For(user).All` leaves out application-wide features. If your pages need those too, add the map that `feature.All(r)` returns. For a [view](views.md), pass the feature values the view needs in its data, as you pass any other data.

> [!WARNING]
> Hiding a link doesn't protect the page behind it. Check the feature in that page's handler too, or give its route [`EnsureFeatureIsActive`](#middleware).

<a name="eager-loading"></a>
### Eager loading

A page that lists many teams and checks a feature for each team would query the store once per team. To read every team's value in one query, call `feature.Load` with the teams before the loop:

```go
if err := feature.Load(r, features.BillingV2, teams...); err != nil {
	return web.Fail(err)
}

for _, team := range teams {
	billing, err := feature.For(team).Active(r, features.BillingV2)

	// ...
}
```

<a name="before-hooks"></a>
## Before hooks

Say you find a bug in the new checkout halfway through its rollout. You want to hide the checkout from everyone except staff while you fix it, then give each user their stored value back. A before hook runs on every check, before Laravel reads the stored value, so the hook can override a user's value without changing what's stored. Add one to the feature with `Before`.

While `CHECKOUT_PAUSED` is `true` in your `.env` file, only staff see the new checkout:

```go
// features/features.go
var NewCheckout = feature.Define("new_checkout", func(ctx context.Context, user *models.User) (bool, error) {
	return lottery.Odds(1, 10).Draw(ctx), nil
}).Before(func(ctx context.Context, user *models.User) (bool, bool) {
	if os.Getenv("CHECKOUT_PAUSED") != "true" {
		return false, false
	}

	return user.IsStaff, true
})
```

The hook takes the feature's scope and returns a value and whether that value decides the check. When the hook reports `true`, the check returns the hook's value, and the store keeps the value it had. When the hook reports `false`, the stored value decides, so once you unset `CHECKOUT_PAUSED`, every user gets their stored value back. Laravel reads `.env` into the process's environment when the application starts, so `os.Getenv` sees its variables.

<a name="updating-values"></a>
## Updating values

Sometimes you'll change a stored value yourself, such as to give a customer the new API early when they ask for it. These methods change a scope's stored value, in a handler, a command, or anywhere else your application runs:

```go
flags := feature.For(user)

err := flags.Activate(r, features.NewAPI)
err = flags.ActivateWith(r, features.PurchaseButton, features.TartOrange)
err = flags.Deactivate(r, features.NewAPI)
err = flags.Forget(r, features.PurchaseButton)
```

`Activate` works for features that return `bool`, and `ActivateWith` for features with a rich value. `Forget` deletes the stored value, so the next check runs the function again. For application-wide features, call the `feature` package's functions of the same names, such as `feature.Deactivate(r, features.MaintenanceBanner)`.

<a name="every-scope-at-once"></a>
### Every scope at once

Once you trust the new API, or you've picked the button color that sells best, you may update every user at once. `ForEveryone` changes every stored value of a feature:

```go
err := feature.ForEveryone().Activate(r, features.NewAPI)

err = feature.ForEveryone().ActivateWith(r, features.PurchaseButton, features.SeafoamGreen)
```

`Activate`, `ActivateWith`, and `Deactivate` change only values that are already stored. A user who hasn't been checked yet still gets the function's value on their first check, so when a rollout is final, change the function too. `Forget` deletes every stored value of the feature, so every user gets the function's value on their next check.

<a name="purging-features"></a>
### Purging features

When you remove a feature from your code, its stored values stay behind. The `feature:purge` command deletes the stored values of the features you name, so you may run the command as part of a deploy:

```shell
go run . feature:purge new_api purchase-button
```

Without names, `feature:purge` purges every stored feature. To keep some features, pass `--except` once for each feature you keep. The `--except-defined` option keeps every feature in `Options.Features`, so the command purges only the features you removed:

```shell
go run . feature:purge --except-defined
```

<a name="features-by-name"></a>
## Features by name

An admin page or API receives a feature's name as text, so your code can't refer to the feature's Go variable. `Find` returns the feature with that name as a `feature.Definition`, and reports `false` when your application doesn't list a feature by that name. `ValueOf` and `Set` take a `Definition` and work with untyped values, such as JSON from a request.

For example, this handler sets a feature for the user in its route, `PUT /admin/users/{user}/features`. Put the route behind middleware that lets only admins through:

```go
package admin

import (
	"net/http"

	"github.com/laravel/go-framework/feature"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func UpdateFeature(r *web.Request) *web.Response {
	var input struct {
		Name  string `json:"name"`
		Value any    `json:"value"`
	}
	if err := r.Bind(&input); err != nil {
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

The value must be what the feature's type encodes to, such as `"seafoam-green"` for `features.SeafoamGreen`, and `false` or `null` deactivates the feature. When the value doesn't fit the feature's type, Laravel responds with a `422` that names the feature, and stores nothing. To list every feature your application defines, such as on a page that shows them all, call `feature.Defined(r)`.

<a name="feature-stores-of-your-own"></a>
## Feature stores of your own

To keep feature values somewhere else, such as Redis, implement the `feature.Store` interface. Each value is a feature's JSON for one scope, so your store keeps the bytes and returns them unchanged:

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

Each method's Go doc comment says what the method must do. `Add` must check and store in one atomic step, such as an insert that ignores a conflict on a unique key, so that two requests that check a feature at once agree on one value.

Give the store to your application in the `FeatureStore` option of `bootstrap/app.go`. In this example, `stores` is a package of your own that holds the Redis store:

```go
return laravel.Options{
	// ...

	Features:     features.All,
	FeatureStore: stores.NewRedisFeatureStore("127.0.0.1:6379"),
}
```

When you set the `FeatureStore` option, Laravel ignores `FEATURE_STORE`.

<a name="testing"></a>
## Testing

Tests use the `memory` store, and each test builds its own application, so every test starts with no stored values and needs no features table.

To control a feature's value in a test, pass `laraveltest.FakeFeature` when you build the client. `FakeFeature` pins the feature's value for every scope, for the whole test:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/laraveltest"

	"app/features"
	"app/tests"
)

func TestTheNewAPIListsServers(t *testing.T) {
	client := tests.New(t,
		laraveltest.FakeFeature(features.NewAPI, true),
		laraveltest.FakeFeature(features.PurchaseButton, features.TartOrange),
	)

	client.Get("/api/servers").AssertOK()
}
```

To change a value partway through a test, call `feature.Fake` with the client's context, as in `feature.Fake(client.Context(), features.NewAPI, false)`. To give each user a different value, call `feature.FakeUsing` with a function that takes the feature's scope and returns the scope's value:

```go
feature.FakeUsing(client.Context(), features.NewAPI, func(user *models.User) bool {
	return user.ID == 1
})
```

A fake also decides features whose functions draw a [lottery](lottery.md), so your test never depends on a random draw.
