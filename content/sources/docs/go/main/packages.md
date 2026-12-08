# Package development

- [Introduction](#introduction)
- [Creating a package](#creating-a-package)
- [Installing a package](#installing-a-package)
- [Configuration](#configuration)
    - [Changing a package's settings](#changing-a-packages-settings)
- [Services](#services)
- [Routes](#routes)
    - [Broadcast channels](#broadcast-channels)
- [Middleware](#middleware)
- [Views](#views)
- [Assets](#assets)
    - [Building assets with Vite](#building-assets-with-vite)
- [Migrations](#migrations)
    - [Seeders](#seeders)
- [Commands](#commands)
- [Jobs, listeners, and scheduled tasks](#jobs-listeners-and-scheduled-tasks)
- [Feature flags](#feature-flags)
- [Stores and drivers](#stores-and-drivers)
- [Errors](#errors)
- [Logging](#logging)
- [Checks at startup](#checks-at-startup)
- [Testing packages](#testing-packages)

<a name="introduction"></a>
## Introduction

Packages are the main way to add features to Laravel. A package might be a client for a payment provider, or a complete admin panel with its own routes, views, and tables.

Many Go modules, such as an SDK for a payment provider, work in any Go program, and you add them with `go get` as usual. This page covers the other kind: modules built for Laravel, which add routes, middleware, views, assets, migrations, and commands to an application. A Laravel package is an ordinary Go module with a type that implements `laravel.Package`, and an application installs the package by adding a value of that type to its options.

To show each piece, this page builds `github.com/example/inspire`, a package that serves inspiring quotes. Along the way, the package adds settings, routes, middleware, a view, and a stylesheet to every application that installs it.

<a name="creating-a-package"></a>
## Creating a package

Create a module, and add Laravel to it:

```shell
go mod init github.com/example/inspire
go get github.com/laravel/go-framework
```

A package is any type with a `Register` method that takes a `*laravel.Registrar`. Laravel calls `Register` when the application starts, and your package adds its routes, middleware, and everything else through the registrar's methods. Each method matches one of the options that your application sets in `bootstrap/app.go`:

```go
// Package inspire serves inspiring quotes in a Laravel application.
package inspire

import (
	"math/rand/v2"

	laravel "github.com/laravel/go-framework"
)

// Quotes are inspiring quotes. Install them with laravel.Options.Packages.
type Quotes struct {
	all []string
}

// New returns the package.
func New() *Quotes {
	return &Quotes{}
}

// Register installs the package in an application.
func (q *Quotes) Register(app *laravel.Registrar) error {
	// Read settings, then add routes, middleware, assets, and more...

	return nil
}

// Random returns one of the quotes.
func (q *Quotes) Random() string {
	return q.all[rand.IntN(len(q.all))]
}
```

Your package calls every registrar method it needs from that one `Register` method. You may call any of these:

| Method | Adds |
| --- | --- |
| `Env()` | Nothing. It returns the environment to read [your settings](#configuration) from. |
| `Config()` | Nothing. It returns the application's configuration. |
| `Services` | The package's [services](#services), which its jobs and the application's handlers find through the context |
| `Web`, `API` | [Routes](#routes) in the web or API group |
| `Channels` | [Broadcast channels](#broadcast-channels) and who may subscribe to them |
| `Middleware` | [Middleware](#middleware), to the global, web, or API stack |
| `Assets` | [Files](#assets) served at `/vendor/<namespace>/` |
| `Migrations`, `Seeders` | [Migrations](#migrations) that `migrate` runs, and [seeders](#seeders) that `db:seed` runs |
| `Commands` | [Commands](#commands) that the application runs by name |
| `Jobs`, `Listeners`, `Schedule` | [Queued jobs, event listeners, and scheduled tasks](#jobs-listeners-and-scheduled-tasks) |
| `Features` | [Feature flags](#feature-flags) |
| `Mailer`, `NotificationChannels`, `QueueConnection`, `Ticks` | A [mailer](mail.md#writing-a-transport), [notification channels](notifications.md#channels-of-your-own), a [queue connection](queues.md#writing-a-driver), or [ticks](scheduling.md#ticks), which work as the application's own do |
| `SlackActions` | The [actions](slack.md#writing-actions) behind the package's Slack buttons and menus |

<a name="installing-a-package"></a>
## Installing a package

Installing a package takes two steps. First, add the module to your application:

```shell
go get github.com/example/inspire
```

Then add the package to `Packages` in `bootstrap/app.go`:

```go
package bootstrap

import (
	"github.com/example/inspire"
	laravel "github.com/laravel/go-framework"

	"app/routes"
)

func Options() laravel.Options {
	return laravel.Options{
		Packages: []laravel.Package{inspire.New()},
		Routes:   laravel.Routes{Web: routes.Web, API: routes.API, Health: "/up"},
	}
}
```

Once the package is listed, its routes, pages, migrations, and commands work in your application. Laravel registers packages in the order you list them, then applies your application's own options after every package, so your application may change or remove anything a package adds. Your tests build their application from the same `bootstrap.Options`, so they install the package too.

<a name="configuration"></a>
## Configuration

Most packages have settings that each application chooses, such as an API key or whether a feature is on. Give your package a `Config` type, and fill it in `Register` from `app.Env()`. That's the environment Laravel reads its own settings from, so your package's settings come from `.env` on a developer's machine and from the process's environment on a server:

```go
// Config is the package's settings.
type Config struct {
	// Header adds an X-Inspiration header to every web response.
	// INSPIRE_HEADER sets it, and it is on unless set.
	Header bool
	// Quotes are added to the built-in ones. INSPIRE_QUOTES sets them,
	// separated by |.
	Quotes []string
}

func (q *Quotes) Register(app *laravel.Registrar) error {
	env := app.Env()
	cfg := Config{
		Header: env.Bool("INSPIRE_HEADER", true),
		Quotes: strings.FieldsFunc(env.String("INSPIRE_QUOTES", ""), func(c rune) bool { return c == '|' }),
	}
	q.all = slices.Concat(builtIn, cfg.Quotes)

	// ...

	return nil
}
```

Here, `builtIn` is the package's own list of quotes. If a variable holds a value that doesn't parse, such as `INSPIRE_HEADER=maybe`, the application refuses to start, and its error lists your package's setting beside any of Laravel's own settings that are invalid.

<a name="changing-a-packages-settings"></a>
### Changing a package's settings

Sometimes an application needs to set a value in code instead of in its environment, such as adding a quote of its own. To support that, let your constructor take functions that change the settings after your package reads them from the environment:

```go
// Quotes are inspiring quotes. Install them with laravel.Options.Packages.
type Quotes struct {
	configure []func(cfg *Config)
	all       []string
}

// New returns the package. Each configure function changes the settings
// that the package read from the environment.
func New(configure ...func(cfg *Config)) *Quotes {
	return &Quotes{configure: configure}
}
```

In `Register`, call each of those functions after you read the environment and before you use the settings:

```go
for _, change := range q.configure {
	change(&cfg)
}
q.all = slices.Concat(builtIn, cfg.Quotes)
```

An application then passes its change to `inspire.New` in `bootstrap/app.go`:

```go
quotes := inspire.New(func(cfg *inspire.Config) {
	cfg.Quotes = append(cfg.Quotes, "Ship it. - Taylor")
})
```

<a name="services"></a>
## Services

The `*Quotes` value that `New` returns is also your package's service, because it holds the quotes. Your package's routes may use that value directly in `Register`, but its [jobs](#jobs-listeners-and-scheduled-tasks) can't, because a worker builds each job from the data that was queued. Register the value with `app.Services` instead, and give your package a `From` function that returns the value from a context:

```go
func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Services(q)

	// ...

	return nil
}

// From returns the Quotes that ctx's application installed.
func From(ctx context.Context) *Quotes {
	return laravel.ServicesOf[*Quotes](ctx)
}
```

`laravel.ServicesOf` looks up services by their type in the application that the context carries, so register a type that belongs to your package. If two packages register services of the same type, the application refuses to start. Your jobs may then reach the quotes from the `ctx` they receive, and the application's handlers may reach them from the request:

```go
quote := inspire.From(r).Random()
```

`From` panics if the application didn't list your package in `bootstrap.Options`, because that mistake is in the application's setup, not in any one request.

<a name="routes"></a>
## Routes

Most packages that serve pages or an API add routes of their own. Add routes to the web group with `app.Web`, or to the API group under `/api` with `app.API`. Each method takes a function shaped like the ones in your application's route files, which receives the router and the application's configuration. The routes run the middleware of the group you add them to:

```go
func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Web(func(route *routing.Router, cfg *config.Config) {
		route.Get("/inspire", q.Show).Name("inspire")
		route.Get("/inspire/page", q.Page).Name("inspire.page")
	})

	return nil
}

// Show answers GET /inspire with a random quote.
func (q *Quotes) Show(r *web.Request) *web.Response {
	return web.Text(q.Random())
}
```

Start your routes' names with your package's name, such as `inspire.page`, so applications link to them with `urls.Route(r, "inspire.page")` and the names don't collide with the application's own. If two routes share a path or a name, the application refuses to start, and the error says where each route was registered.

<a name="broadcast-channels"></a>
### Broadcast channels

A package that [broadcasts](broadcasting.md) to private or presence channels decides who may subscribe to them. For example, a billing package that pushes each invoice's status to the browser should let only the invoice's owner listen. Authorize your channels with `app.Channels`, which takes the same kind of function as the application's `Routes.Channels`:

```go
app.Channels(func(channel *routing.Channels) {
	channel.Private("billing.invoices.{invoice}", b.AuthorizeInvoice)
})
```

Laravel matches your patterns before the application's, so start each pattern with your package's name, as `billing.invoices.{invoice}` does. Leave `Via` to the application, because `Via` picks the broadcast connection for every channel, not only yours.

<a name="middleware"></a>
## Middleware

Your package may add [middleware](middleware.md) to the application with `app.Middleware`, which receives the same `*laravel.Middleware` as the application's `Middleware` option. Because your package reads its settings at the top of `Register`, you may add a middleware only when its setting is on, instead of checking the setting on every request:

```go
if cfg.Header {
	app.Middleware(func(m *laravel.Middleware) {
		m.Web.Append(AddInspiration{Quotes: q})
	})
}
```

Here, `AddInspiration` is the package's middleware, which adds a quote to each response's headers. The application's `Middleware` option runs after every package, so an application that doesn't want the header may remove the middleware with `m.Remove(inspire.AddInspiration{})`.

<a name="views"></a>
## Views

A package ships its [views](views.md) as `html/template` files that it embeds, so the views compile into the application's binary with the rest of the package. Keep them in a `views` directory in your module, and register them with `app.Views` under your package's namespace:

```go
//go:embed views
var views embed.FS

func (q *Quotes) Register(app *laravel.Registrar) error {
	files, err := fs.Sub(views, "views")
	if err != nil {
		return err
	}
	app.Views("inspire", files)

	return nil
}
```

The package's quote page links its stylesheet and another of the package's routes:

```html
<!-- views/quote.html -->

<link rel="stylesheet" href="{{vendorAsset "inspire" "inspire.css"}}">
<blockquote>{{.}}</blockquote>
<a href="{{route "inspire.page"}}">Another</a>
```

Your package's handlers render a view by its namespace and name, as in `inspire::quote`. Package views may call every one of [Laravel's helpers](templates.md#laravels-helpers), such as `csrfField` and `old`, and link to your package's routes with `route`:

```go
// Page answers GET /inspire/page with a quote on a page.
func (q *Quotes) Page(r *web.Request) *web.Response {
	return web.View("inspire::quote", q.Random())
}
```

Your views may include each other by their namespaced names, as in `{{template "inspire::card" .}}`. They may also include Laravel's own views, such as `{{template "mail::button" ...}}` in a package's mail.

To give your views functions of your own, such as one that formats a quote's author, add them with `app.ViewFuncs`. It takes the same kind of function as the application's [`ViewFuncs` option](views.md#sharing-data-with-all-views), which receives the context of each render. Your functions are available in every view, including the application's. If the application defines a function with the same name, the application's function replaces yours, so start each name with your package's name:

```go
app.ViewFuncs(func(ctx context.Context) template.FuncMap {
	return template.FuncMap{
		"inspireAuthor": func(name string) string { return "by " + name },
	}
})
```

An application that wants your page in its own design may replace the view with its own file at `resources/views/vendor/inspire/quote.html`. To start from a copy of your view, the developer runs `go run . vendor:publish inspire quote`. The file replaces only that one view, so document the data each of your views receives, and keep each view small enough that an application can copy and change it in a few minutes.

<a name="assets"></a>
## Assets

A deployed application is often a single binary, without your package's source files beside it. So your package embeds its stylesheets, scripts, and images with `//go:embed` and registers them with `app.Assets`, and Laravel serves them at `/vendor/<namespace>/<path>`:

```go
//go:embed public
var public embed.FS

func (q *Quotes) Register(app *laravel.Registrar) error {
	files, err := fs.Sub(public, "public")
	if err != nil {
		return err
	}
	app.Assets("inspire", files)

	return nil
}
```

To link to an asset from any view, including a mail view, use the `vendorAsset` function:

```html
<link rel="stylesheet" href="{{vendorAsset "inspire" "inspire.css"}}">
```

In Go code, such as a handler, call `view.VendorAsset(r, "inspire", "inspire.css")` instead. The URL includes a hash of the file's contents, as in `/vendor/inspire/inspire.css?id=34b6aba934cd2bfe`, so browsers may cache the file for a year and still download each new version. An application may replace one of your assets by placing its own file in `public/vendor/inspire`.

<a name="building-assets-with-vite"></a>
### Building assets with Vite

If your package has JavaScript or CSS of its own, such as an admin dashboard's scripts, you may build the files with Vite. Build them before you release, and embed the build directory as you would any other assets, so applications that install your package don't need Node or Vite.

For a single JavaScript entry point, this Vite configuration builds `dist/app.js`, and `dist/style.css` if the entry imports CSS. The file names stay the same from one build to the next, so your views can link to them:

```js
import { defineConfig } from 'vite';

export default defineConfig({
	base: '/vendor/dashboard/',
	publicDir: false,
	build: {
		outDir: 'dist',
		cssCodeSplit: false,
		rolldownOptions: {
			input: 'resources/js/app.js',
			output: {
				entryFileNames: 'app.js',
				assetFileNames: '[name][extname]',
				codeSplitting: false,
			},
		},
	},
});
```

Set `base` to the URL your package serves its files from, such as `/vendor/dashboard/`, so the URLs of fonts and images in your CSS resolve. Then register `dist` with `app.Assets`, as the [assets](#assets) section shows, and link the built files from your views:

```html
<link rel="stylesheet" href="{{vendorAsset "dashboard" "style.css"}}">
<script type="module" src="{{vendorAsset "dashboard" "app.js"}}"></script>
```

An application downloads your module from its repository, so it receives only the files you commit. Commit `dist` rather than listing it in `.gitignore`, and rebuild it before you tag each release.

<a name="migrations"></a>
## Migrations

If your package stores data, such as a billing package's invoices, it ships [migrations](migrations.md) that create its tables. Keep them in a `migrations` package inside your module, with an `All` list like the one your application keeps, and add them with `app.Migrations`:

```go
app.Migrations(migrations.All...)
```

When an application runs `migrate`, Laravel runs your package's migrations together with the application's own, ordered by name, and `laraveltest.RefreshDatabase` builds them into the test database too. Start each migration's name with the time you created it, as `make:migration` does, such as `2026_11_11_090000_create_invoices_table`, so it runs after the tables it depends on.

<a name="seeders"></a>
### Seeders

If your tables need rows before the application can work, such as the plans a billing package offers, ship a [seeder](seeding.md) that writes them, and add it with `app.Seeders`:

```go
app.Seeders(laravel.Seeder{Name: "billing:plans", Run: seedPlans})
```

`db:seed` runs your seeders before the application's own, so the application's seeders may refer to the rows yours wrote. Start each seeder's name with your package's name, as `billing:plans` does. An application may replace one of your seeders by adding its own seeder with the same name.

<a name="commands"></a>
## Commands

Your package may give applications new [commands](console.md#writing-commands), such as one that lists every quote. Add them with `app.Commands`. A command's `Run` method receives a `ctx` that carries the application, so the command reads the same configuration and database as your routes. For anything else the command needs from your package, such as the quotes, give the command a field:

```go
// ListQuotes lists every inspiring quote.
type ListQuotes struct {
	quotes *Quotes
}

func (*ListQuotes) Name() string        { return "inspire:list" }
func (*ListQuotes) Description() string { return "List every inspiring quote" }

func (l *ListQuotes) Run(ctx context.Context, c *console.Console) error {
	for _, quote := range l.quotes.all {
		c.Line(quote)
	}

	return nil
}
```

In `Register`, add the command with the package's own value in that field:

```go
app.Commands(&ListQuotes{quotes: q})
```

Start your commands' names with your package's name, as `inspire:list` does, so `go run . list` shows them together. An application may replace one of your commands by adding its own command with the same name.

<a name="jobs-listeners-and-scheduled-tasks"></a>
## Jobs, listeners, and scheduled tasks

A package may do its work outside a request too, such as emailing a quote of the day to its subscribers each morning. Write the work as a [queued job](queues.md#creating-jobs), and add a value of its type with `app.Jobs` so the application's workers know how to run it. If you leave the type out, dispatching the job returns an error. To run the job on a timetable, schedule it with `app.Schedule`, which takes the same kind of function as the application's [schedule](scheduling.md#scheduling-from-packages):

```go
// SendDailyQuote emails the quote of the day to subscribers.
type SendDailyQuote struct{}

func (SendDailyQuote) Handle(ctx context.Context) error {
	quote := From(ctx).Random()

	// Email the quote...
	_ = quote

	return nil
}

func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Services(q)
	app.Jobs(SendDailyQuote{})
	app.Schedule(func(ctx context.Context, s *schedule.Schedule) {
		s.Job(SendDailyQuote{}).DailyAt("08:00")
	})

	return nil
}
```

Laravel defines your package's tasks before the application's own. To react to the application's [events](events.md), such as sending a quote to each new user, add listeners with `app.Listeners`. Your listeners run before the application's own listeners of the same event. To learn more, check out the events guide's section on [listeners from packages](events.md#listeners-from-packages).

<a name="feature-flags"></a>
## Feature flags

To roll out a change to your package slowly, such as a new quote picker, define a [feature flag](feature-flags.md) for it and add it with `app.Features`:

```go
var NewPicker = feature.Define("inspire.new_picker", func(ctx context.Context, _ feature.Global) (bool, error) {
	return false, nil
})

func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Features(NewPicker)

	return nil
}
```

Your handlers check the flag with `feature.Active(r, NewPicker)`, as the application's handlers do. Start each flag's name with your package's name, because two flags with the same name stop the application from starting.

<a name="stores-and-drivers"></a>
## Stores and drivers

A package may give the application another place to keep its data, such as a cache store backed by a service your package wraps. Add the store under a name, and an application selects it with the same setting that selects one of Laravel's own stores:

| Method | Adds | Picked by |
| --- | --- | --- |
| `app.CacheStore(name, store)` | A [`cache.Store`](cache.md#cache-stores-of-your-own) | `CACHE_STORE`, `CACHE_FAILOVER_STORES`, or [`cache.Named`](cache.md#using-several-stores) |
| `app.SessionStore(name, store)` | A [`session.Store`](session.md#session-stores-of-your-own) | `SESSION_DRIVER` |
| `app.FeatureStore(name, store)` | A [`feature.Store`](feature-flags.md#feature-stores-of-your-own) | `FEATURE_STORE` |
| `app.Mailer(name, transport)` | A [`mail.Transport`](mail.md#writing-a-transport) | `MAIL_MAILER` |
| `app.QueueConnection(name, connection)` | A [`queue.Connection`](queues.md#writing-a-driver) | `QUEUE_CONNECTION` |

For example, this package adds a cache store named `vault`, so an application that installs the package sets `CACHE_STORE=vault`:

```go
func (v *Vault) Register(app *laravel.Registrar) error {
	app.CacheStore("vault", NewCacheStore(app.Env().String("VAULT_URL", "")))

	return nil
}
```

Give each store a name of its own. If your package registers a name that one of Laravel's stores uses, such as `redis` or `database`, or a name that another package registered, the application refuses to start.

<a name="errors"></a>
## Errors

Some of your package's errors are the user's problem rather than a bug, such as a payment that the customer's bank declined. That error should reach the browser as a `402`, not a `500`. Give the error type a `StatusCode` method, and Laravel renders the error with that status without the application registering anything:

```go
// CardDeclined is a payment the customer's bank refused.
type CardDeclined struct{}

func (CardDeclined) Error() string { return "The card was declined." }

func (CardDeclined) StatusCode() int { return http.StatusPaymentRequired }
```

<a name="logging"></a>
## Logging

A package may send the application's logs somewhere of its own, such as an error tracker. `app.LogHandler` takes a function that receives the application's `slog` handler and returns a handler that sees every record first. Pass each record on to the application's handler as well, so the application's log channels still receive it. `slog.NewMultiHandler` sends each record to both handlers:

```go
func (t *Tracker) Register(app *laravel.Registrar) error {
	if t.key == "" {
		return nil
	}
	app.LogHandler(func(next slog.Handler) slog.Handler {
		return slog.NewMultiHandler(next, t.Handler(slog.LevelError))
	})

	return nil
}
```

Here, `t.Handler` stands for the package's own `slog.Handler`, which sends records at or above the given level to the tracker. Your handler receives each record with the context it was logged with, so `web.RequestID(ctx)` returns the ID of the request that logged the record. To learn which records Laravel logs, such as a line for each request, check out the [logging guide](logging.md).

<a name="checks-at-startup"></a>
## Checks at startup

A package that can't run with a bad setting should say so when the application starts, rather than on the first request. Return an error from `Register`, and the application doesn't start. The error names your package's type, so the developer knows which package to look at.

For example, a quote with a line break in it can't be sent in a header. When its header is on, the quotes package checks every quote in `Register` and refuses to start if one of them has a control character:

```go
if !cfg.Header {
	return nil
}

i := slices.IndexFunc(q.all, func(quote string) bool {
	return strings.ContainsFunc(quote, unicode.IsControl)
})
if i >= 0 {
	return fmt.Errorf("the quote %q can't be sent in a header: turn off INSPIRE_HEADER, or remove the quote", q.all[i])
}
```

Laravel may call `Register` more than once on the same value, such as when a test looks up your application's migrations before it builds the application. Make each call set your package up identically by assigning its settings and lists in `Register`, as `q.all = slices.Concat(...)` does, rather than appending to what an earlier call left behind.

<a name="testing-packages"></a>
## Testing packages

A package has no `bootstrap/app.go` of its own, so its tests build a small application that installs the package, as a real application would. Pass `laraveltest.New` options that list your package:

```go
package inspire_test

import (
	"testing"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/laraveltest"

	"github.com/example/inspire"
)

func TestTheRouteAnswersWithAQuote(t *testing.T) {
	client := laraveltest.New(t, laravel.Options{
		Packages: []laravel.Package{inspire.New()},
	})

	client.Get("/inspire").AssertOK()
}
```

A test shouldn't depend on the machine it runs on, so `laraveltest.New` gives packages an empty environment, and your package's settings get their fallbacks. To test your package with a setting changed, set the variable with `laraveltest.Env`:

```go
func TestTheHeaderTurnsOff(t *testing.T) {
	client := laraveltest.New(t, laravel.Options{
		Packages: []laravel.Package{inspire.New()},
	}, laraveltest.Env(map[string]string{"INSPIRE_HEADER": "off"}))

	client.Get("/inspire").AssertOK().AssertHeaderMissing("X-Inspiration")
}
```

To learn more about the requests, assertions, and fakes the test client offers, check out the [testing guide](testing.md).
