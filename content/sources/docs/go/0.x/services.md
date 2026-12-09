# Services

- [Introduction](#introduction)
- [Building your services](#building-your-services)
    - [Depending on other services](#depending-on-other-services)
    - [Interfaces and concrete types](#interfaces-and-concrete-types)
    - [Reusable HTTP clients](#reusable-http-clients)
- [Using services](#using-services)
    - [In handlers and middleware](#in-handlers-and-middleware)
    - [In jobs, commands, and domain packages](#in-jobs-commands-and-domain-packages)
- [Organizing services as your application grows](#organizing-services-as-your-application-grows)
    - [What belongs on `Services`](#what-belongs-on-services)
    - [Avoiding import cycles](#avoiding-import-cycles)
- [Shared state and concurrency](#shared-state-and-concurrency)
- [Testing with services](#testing-with-services)

<a name="introduction"></a>
## Introduction

Most applications rely on dependencies they build once at startup and share across many handlers and jobs, such as a payment provider's client, a search client, or a geocoder. Building a client on every request wastes connections and repeats environment lookups, while threading every dependency down through route files, job structs, and helper functions adds clutter to every signature.

Applications can solve this with the `services` package in `services/services.go`. It defines a `Services` struct that holds your application's shared dependencies, a `New` function that constructs them from your environment once at startup, and a `From` function that reads them back from any request or [context](context.md):

```go
// services/services.go
package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"
)

type Services struct{}

func New(env *config.Env, app *laravel.App) Services {
	return Services{}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
```

In `bootstrap/app.go`, `Services: laravel.BuildServices(services.New)` registers your constructor with the application. Laravel calls `services.New` once after building its own subsystems (such as the database, cache, queue, and tracing) and attaches the resulting `*Services` to the application. Because your services live on the application rather than in package-level globals, every test builds its own isolated `Services` and can swap fields without affecting other tests running in parallel.

Laravel's built-in subsystems (the database, cache, mailer, storage disks, and queue) are already attached to the context through their own packages, such as `db.Table` and `mail.To`. You only add your application's own clients, SDKs, and custom settings to `services.Services`.

<a name="building-your-services"></a>
## Building your services

When your application talks to an external service such as Stripe, write the client in a package of its own, such as `billing`, and wire an instance of it in `services/services.go`. For example, this `billing` package wraps your payment provider behind a `Client` type:

```go
// billing/client.go
package billing

import (
	"context"
	"errors"
	"net/url"
	"strconv"

	"go.laravel.com/httpclient"
)

type Client struct {
	key      string
	currency string
}

func NewClient(key, currency string) *Client {
	return &Client{key: key, currency: currency}
}

func (c *Client) Charge(ctx context.Context, cents int64) error {
	if c.key == "" {
		return errors.New("billing: STRIPE_KEY is not set")
	}

	_, err := httpclient.Token(c.key).
		Form(url.Values{
			"amount":   {strconv.FormatInt(cents, 10)},
			"currency": {c.currency},
		}).
		EnsureSuccessful().
		Post(ctx, "https://api.stripe.com/v1/payment_intents")

	return err
}
```

Next, add a `Billing` field to `Services` and construct the client inside `services.New`. Laravel passes the same `*config.Env` it uses to read its own settings, so your variables come from `.env` locally and from the process environment in production:

```go
// services/services.go
package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/billing"
)

type Services struct {
	Billing *billing.Client
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		Billing: billing.NewClient(
			env.String("STRIPE_KEY", ""),
			env.String("BILLING_CURRENCY", "usd"),
		),
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
```

If an environment variable holds an invalid value, such as text where `env.Int` expects a number, Laravel stops at startup and lists the problem. To learn more about reading typed variables from `env`, check out the configuration guide's section on [your own settings](configuration.md#your-own-settings).

> [!NOTE]
> Give secrets such as `STRIPE_KEY` an empty fallback in `services.New`, and return an error when the client is actually called without a key. Laravel builds your services for every console command, so failing during `services.New` would stop commands such as `laravel key:generate` from running on a fresh clone with no `.env` file yet.

<a name="depending-on-other-services"></a>
### Depending on other services

When one service needs another, construct the first dependency in `services.New` and pass it into the second service's constructor. For example, if your `billing.Client` needs a `tax.Calculator` to compute sales tax before charging a card, build `taxCalculator` first and hand it to `billing.NewClient`:

```go
// services/services.go
func New(env *config.Env, app *laravel.App) Services {
	taxCalculator := tax.NewCalculator(env.String("TAX_API_KEY", ""))

	billingClient := billing.NewClient(
		env.String("STRIPE_KEY", ""),
		env.String("BILLING_CURRENCY", "usd"),
		taxCalculator,
	)

	return Services{
		Tax:     taxCalculator,
		Billing: billingClient,
	}
}
```

Passing dependencies explicitly keeps the graph visible in one place and lets the Go compiler catch missing arguments before your application ever runs.

<a name="interfaces-and-concrete-types"></a>
### Interfaces and concrete types

Start with concrete pointer types on `Services`, such as `*billing.Client`. Reach for an interface field when you have more than one implementation or want to drop in a lightweight in-memory fake in tests without starting an HTTP test server.

For example, a `geo` package might define a small `Geocoder` interface alongside a Mapbox implementation:

```go
// geo/geocoder.go
package geo

import "context"

type Coordinates struct {
	Latitude  float64
	Longitude float64
}

type Geocoder interface {
	Locate(ctx context.Context, address string) (Coordinates, error)
}
```

In `services/services.go`, type the field as the `geo.Geocoder` interface while wiring the production implementation in `New`:

```go
// services/services.go
type Services struct {
	Billing  *billing.Client
	Geocoder geo.Geocoder
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		Billing: billing.NewClient(
			env.String("STRIPE_KEY", ""),
			env.String("BILLING_CURRENCY", "usd"),
		),
		Geocoder: geo.NewMapbox(env.String("MAPBOX_TOKEN", "")),
	}
}
```

<a name="reusable-http-clients"></a>
### Reusable HTTP clients

When an integration only needs a configured base URL, bearer token, and timeout, you don't need a wrapper package of your own. Store a reusable `*httpclient.Client` template directly on `Services`:

```go
// services/services.go
type Services struct {
	GitHub *httpclient.Client
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		GitHub: httpclient.BaseURL("https://api.github.com").
			Token(env.String("GITHUB_TOKEN", "")).
			AcceptJSON().
			EnsureSuccessful(),
	}
}
```

Starting the template from `httpclient.BaseURL` routes requests through the application in the context you pass to `Get` or `Post`, so `httpclienttest` still intercepts them in tests. To learn more, check out the HTTP client guide's section on [base URLs and reusable clients](http-client.md#base-urls-and-reusable-clients).

<a name="using-services"></a>
## Using services

<a name="in-handlers-and-middleware"></a>
### In handlers and middleware

Pass the request `r` to `services.From` in any handler or [middleware](middleware.md) to read your application's services:

```go
// handlers/invoices/invoices.go
package invoices

import (
	"go.laravel.com/web"

	"app/services"
)

func Store(r *web.Request) *web.Response {
	if err := services.From(r).Billing.Charge(r, 2000); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<a name="in-jobs-commands-and-domain-packages"></a>
### In jobs, commands, and domain packages

Outside a handler, functions take a `ctx context.Context` instead of a `*web.Request`. Pass that `ctx` to `services.From(ctx)` so the code works from a queued job, an event listener, a console command, a scheduled task, or a handler. For example, this queued job charges an invoice using the same `Billing` client:

```go
// jobs/charge_invoice.go
package jobs

import (
	"context"

	"app/services"
)

type ChargeInvoice struct {
	AmountCents int64
}

func (j ChargeInvoice) Handle(ctx context.Context) error {
	return services.From(ctx).Billing.Charge(ctx, j.AmountCents)
}
```

Installed Laravel packages register their own services separately and expose their own `From` helper, such as `inspire.From(r)`. To learn more about writing a package with services of its own, check out the package development guide's section on [services](packages.md#services).

<a name="organizing-services-as-your-application-grows"></a>
## Organizing services as your application grows

In a small application, putting a tiny settings struct or a short helper file inside the `services` directory works fine. As your application grows, keep the `services` package thin so `services/services.go` stays focused on the `Services` struct, `New`, and `From`, and place each real integration or domain area in its own root-level package:

```text
bootstrap/
    app.go              # Registers Services: laravel.BuildServices(services.New)
services/
    services.go         # Holds Services, New, and From
billing/
    client.go           # Stripe client and types
    middleware.go       # billing.Subscribed middleware
search/
    client.go           # Search index client
geo/
    geocoder.go         # Geocoder interface
    mapbox.go           # Mapbox implementation
orders/
    place.go            # Domain functions such as orders.Place(ctx, ...)
handlers/
    orders/             # HTTP handlers calling orders.Place(r, ...)
jobs/
    charge_invoice.go   # Queued jobs calling services.From(ctx) or orders
```

Every file inside `services/` is part of the same Go package (`package services`). Keeping ten integrations in one directory forces you to prefix every type and helper (`StripeClient`, `StripeError`, `SearchClient`, `SearchError`) so their names don't collide. Putting each integration in its own package keeps names crisp (`billing.Client`, `search.Client`, `geo.Geocoder`) and lets each package co-locate related code, such as putting `billing.Subscribed` middleware next to `billing.Client`.

<a name="what-belongs-on-services"></a>
### What belongs on `Services`

Add a field to `services.Services` when a value needs startup configuration, an external SDK or connection pool, a reusable `httpclient.Client`, or shared in-process state such as a buffered metrics writer.

Stateless domain logic does not need a struct or a field on `Services`. Instead of creating a zero-field `OrderService` struct and registering it in `services.New`, write plain functions in a domain package such as `orders` that accept `ctx context.Context` as their first parameter. Those functions can query the database, dispatch events, and call `services.From(ctx)` directly:

```go
// orders/place.go
package orders

import (
	"context"

	"go.laravel.com/model"

	"app/models"
	"app/services"
)

func Place(ctx context.Context, userID int64, totalCents int64) (models.Order, error) {
	if err := services.From(ctx).Billing.Charge(ctx, totalCents); err != nil {
		return models.Order{}, err
	}

	order := models.Order{
		UserID:     userID,
		TotalCents: totalCents,
	}
	if err := model.Create(ctx, &order); err != nil {
		return models.Order{}, err
	}

	return order, nil
}
```

Values scoped to a single request, such as the logged-in user or the current tenant, don't belong on `Services` either. Read the user with `r.User` (or `auth.User` from a `ctx`), or attach request-wide values to the request's context as [adding values of your own](context.md#adding-values-of-your-own) describes.

<a name="avoiding-import-cycles"></a>
### Avoiding import cycles

Go forbids circular package imports, so your application's packages follow a one-way dependency flow:

```text
bootstrap -> handlers, jobs, commands -> orders -> services -> billing, search, geo
```

- `bootstrap` imports your routes, handlers, jobs, commands, and `services`.
- `handlers`, `jobs`, `commands`, `listeners`, and domain packages such as `orders` import `services` to call `services.From(ctx)`.
- `services` imports integration packages such as `billing`, `search`, and `geo` so `services.New` can construct them.

Because `services` imports `billing`, the `billing` package must not import `services`. If `billing` needs another service, accept it as a parameter in `billing.NewClient` and pass it in from `services.New`, as [depending on other services](#depending-on-other-services) shows. Keeping integration packages independent of `services` also makes them straightforward to test directly in unit tests.

<a name="shared-state-and-concurrency"></a>
## Shared state and concurrency

Every HTTP request, queued job, listener, and console command shares the same `*services.Services` instance that `services.New` built. Each service you store on `Services` must therefore be safe to call from several goroutines at once.

Never store per-request values, such as the logged-in user or a request's locale, in fields on a service struct. Pass request-specific values as method arguments or read them from the `ctx` argument instead. If a service holds mutable in-memory state, such as a cache map or a metrics buffer, protect that state with a `sync.Mutex` or atomic values, and run your test suite with `go test -race ./...` to catch data races early.

<a name="testing-with-services"></a>
## Testing with services

Every test that calls `tests.New(t)` builds its own application with a fresh `*services.Services` instance created from the test's environment (`.env.testing` or `.env`, plus the overrides in `tests/tests.go` and any per-test `laraveltest.Env`). Because no test shares services with another, you have three clean ways to control external dependencies in your feature tests:

1. **Supply test environment variables.** Pass `laraveltest.Env` to `tests.New` when a test needs specific settings read by `services.New`, such as `laraveltest.Env(map[string]string{"BILLING_CURRENCY": "eur"})`.
2. **Replace a field on `services.From(client.Context())`.** Before sending requests, assign a fake implementation or a client pointed at an `httptest.Server` directly onto the test application's `Services` struct, such as `services.From(client.Context()).Geocoder = &fakeGeocoder{}`. Nothing needs to be restored when the test ends.
3. **Fake HTTP requests with `httpclienttest`.** If a service sends its requests through Laravel's `httpclient` package, fake the outgoing HTTP calls with `httpclienttest.New(t, client)` without replacing the service at all.

To see full examples of swapping services and faking HTTP responses in tests, check out the testing guide's section on [replacing dependencies](testing.md#replacing-dependencies) and the HTTP client guide's section on [testing](http-client.md#testing).
