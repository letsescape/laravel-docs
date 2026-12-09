# Directory structure

- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `bootstrap` directory](#the-bootstrap-directory)
    - [The `commands` directory](#the-commands-directory)
    - [The `database` directory](#the-database-directory)
    - [The `features` directory](#the-features-directory)
    - [The `handlers` directory](#the-handlers-directory)
    - [The `jobs` directory](#the-jobs-directory)
    - [The `listeners` directory](#the-listeners-directory)
    - [The `models` directory](#the-models-directory)
    - [The `public` directory](#the-public-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `routes` directory](#the-routes-directory)
    - [The `services` directory](#the-services-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [Adding your own packages](#adding-your-own-packages)
    - [Business logic](#business-logic)

<a name="introduction"></a>
## Introduction

A new Laravel application already has a place for your routes, handlers, models, and page components, so you, your teammates, and the agents that write code with you know where to find each part. The layout is a starting point. Laravel doesn't look for your code by its location, so you may move a package wherever it reads best in your application.

As you work, a few paths appear that Git ignores: the `app` binary that `go build` writes, `node_modules/`, the assets Vite builds into `public/build/`, the SSR bundle in `bootstrap/ssr/`, and your `.env` file.

<a name="the-root-directory"></a>
## The root directory

The root of a new application holds these files and directories:

| Path | What it holds |
| --- | --- |
| `main.go` | Your program's entry point, which builds your application and runs it. |
| `bootstrap/` | Your application's [options](#the-bootstrap-directory), such as its routes, middleware, database drivers, migrations, and commands. |
| `commands/` | Your [console commands](console.md#writing-commands) and your [schedule](scheduling.md). |
| `database/` | The migrations that create and change your tables, the seeders that fill them, and your model factories. |
| `features/` | Your [feature flags](feature-flags.md). |
| `handlers/` | The functions that answer requests, in a package for each part of your application. |
| `jobs/` | Your [queued jobs](queues.md#creating-jobs), and `jobs.All`, which lists them. |
| `listeners/` | Your [event listeners](events.md#defining-listeners). |
| `models/` | Your [models](models.md), the structs that read and write your tables. |
| `public/` | Files your application serves as they are, such as `favicon.ico` and the assets in `public/build/`. |
| `resources/` | Your frontend's source, such as page components and styles, and your views. |
| `routes/` | Your route files. |
| `services/` | Your application's own [services](#the-services-directory), such as API clients, built from your settings. |
| `storage/` | [Files your application writes](#the-storage-directory) as it runs, such as uploads and logs. |
| `tests/` | Your [tests](testing.md#writing-tests), and `tests.New`, which builds your application for them. |
| `.env.example` | The environment variables your application reads, with placeholder values. |
| `go.mod`, `go.sum` | Your module's name and its dependencies. |
| `package.json`, `vite.config.ts`, `tsconfig.json` | Your frontend's npm packages and scripts, its Vite build, and its TypeScript settings. |

`main.go` is short, and most applications never change it. It builds your application from the options in `bootstrap` and runs the command you named on the command line. With no command name, it starts the server:

```go
package main

import (
	laravel "github.com/laravel/go-framework"

	"app/bootstrap"
)

func main() {
	laravel.Run(bootstrap.Options())
}
```

<a name="the-bootstrap-directory"></a>
### The `bootstrap` directory

`bootstrap/app.go` describes your application in one function, `Options`. It names your views, your route files, and the path of the [health route](routing.md#the-health-route). It lists the [database drivers](database.md#drivers) your application uses, and the lists that your other directories keep, such as your [migrations](migrations.md#registering-migrations) and commands. It also adds the [session authentication](authentication.md) and [Inertia](inertia.md#the-inertia-middleware) middleware to your web routes:

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/db/postgres"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/web"

	"app/commands"
	"app/database/migrations"
	"app/database/seeders"
	"app/features"
	"app/jobs"
	"app/listeners"
	"app/models"
	"app/resources"
	"app/routes"
	"app/services"
)

func Options() laravel.Options {
	return laravel.Options{
		Services: laravel.BuildServices(services.New),
		Views:    resources.Views,
		Routes: laravel.Routes{
			Web:      routes.Web,
			API:      routes.API,
			Channels: routes.Channels,
			Health:   "/up",
		},
		Drivers:    []db.Driver{postgres.Driver},
		Migrations: migrations.All,
		Seeders:    seeders.All,
		Commands:   commands.All,
		Schedule:   commands.Schedule,
		Listeners:  listeners.All,
		Features:   features.All,
		Jobs:       jobs.All,
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Web.Append(auth.Session[models.User]{})
			m.Web.Append(inertia.Middleware{
				Share:     share,
				ErrorPage: "Error",
			})
		},
	}
}

func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		"name":      config.From(r).App.Name,
		"auth.user": models.CurrentUser(r),
	}, nil
}
```

You'll come back to `bootstrap/app.go` whenever you [change the default middleware](middleware.md#customizing-the-defaults) or [customize error handling](errors.md#customizing-the-error-handler). The options live in a package of their own so that `main.go` and your tests build the same application. For example, a test calls `laraveltest.New(t, bootstrap.Options())`, as the [testing guide](testing.md) describes.

<a name="the-commands-directory"></a>
### The `commands` directory

The `commands` directory holds your [console commands](console.md), one file each, and `commands.go`, which lists them in `All`. Your application starts with an example `inspire` command in `inspire.go`, which prints an inspiring quote when you run `go run . inspire`. It's there to show you a command's shape, so you may delete it once you've written your own. Remove `&Inspire{}` from `All` too.

To create a command, run `make:command` with the command's name. It writes the new command's file and adds the command to `All`:

```shell
go run . make:command posts:prune
```

`schedule.go` holds the `Schedule` function, which defines your [scheduled tasks](scheduling.md), such as a command that runs every night. Your application's schedule starts empty.

<a name="the-database-directory"></a>
### The `database` directory

The `database/migrations` directory holds your [migrations](migrations.md), one file each, and `migrations.go`, which lists them in `All`. Your application starts with migrations that create the `users` table, the `features` table for [feature flags](feature-flags.md), and the `jobs` table for the [database queue](queues.md#the-jobs-table). `go run . make:migration` writes a new migration and adds it to the list.

The `database/seeders` directory holds your [seeders](seeding.md), which fill your tables with data for development. `seeders.go` lists them in `All`, in the order that `db:seed` runs them, and the list starts empty.

The `database/factories` directory holds your [model factories](factories.md), which make models with fake values for your tests and seeders. Your application starts with a factory for `User`, and `go run . make:factory Post` writes a factory for the `Post` model.

<a name="the-features-directory"></a>
### The `features` directory

The `features` directory holds your [feature flags](feature-flags.md), and `features.go` lists them in `All`. The list starts empty.

<a name="the-handlers-directory"></a>
### The `handlers` directory

[Handlers](handlers.md) are the functions your routes call. Give each part of your application its own package, named for what it handles, so a route file reads as `users.Show` and `orders.Store`:

```text
handlers/
	orders/
		orders.go
	users/
		users.go
	welcome/
		welcome.go
```

Your application starts with the `welcome` package, whose `Show` handler renders the `Welcome` page component with `inertia.Render`.

<a name="the-jobs-directory"></a>
### The `jobs` directory

The `jobs` directory holds your [queued jobs](queues.md#creating-jobs), and `jobs.go` lists a value of each job type in `All`. A worker runs only the job types that `All` lists, and the list starts empty. `go run . make:job ProcessPodcast` writes a new job and adds it to the list.

A job that one of your own packages dispatches may live in that package instead, and `All` lists the job from there. To learn why, check out the section on [business logic](#business-logic).

<a name="the-listeners-directory"></a>
### The `listeners` directory

The `listeners` directory holds your [event listeners](events.md), one file each, and `listeners.go` lists them in `All`. The list starts empty.

<a name="the-models-directory"></a>
### The `models` directory

The `models` directory holds your [models](models.md), one file per table. A model is a plain struct that reads and writes one of your database tables. Your application starts with a `User` model in `models/user.go` for its `users` table, which [authentication](authentication.md) uses to log users in. Your handlers and tests import the package as `app/models` and use the model as `models.User`.

<a name="the-public-directory"></a>
### The `public` directory

Laravel serves the files in `public` to requests that match no route, so `public/favicon.ico` answers a request for `/favicon.ico`. When you run `npm run build`, Vite writes your compiled assets to `public/build`.

Anyone may download the files in `public`, so keep templates, configuration, and uploads you haven't checked out of it.

<a name="the-resources-directory"></a>
### The `resources` directory

The `resources` directory holds your frontend's source, which Vite builds into `public/build/`, and your views:

| Path | What it holds |
| --- | --- |
| `resources/js/app.tsx` | Your frontend's entry point, which starts Inertia in the browser. |
| `resources/js/pages/` | Your [Inertia](inertia.md) page components. A handler renders one by name, so `inertia.Render("Welcome", ...)` renders `Welcome.tsx`. `Error.tsx` renders your application's [error pages](inertia.md#error-pages). |
| `resources/views/app.html` | The [root view](inertia.md#the-root-view), the HTML document that every Inertia page renders in. Your other [views](views.md) live in `resources/views` too. |
| `resources/css/app.css` | Your styles, which import Tailwind. |
| `resources/images/` | Images your pages import. Vite bundles them with your other assets. |
| `resources/resources.go` | The `Views` variable, which embeds `resources/views` in your binary. `bootstrap/app.go` passes it to Laravel. |

<a name="the-routes-directory"></a>
### The `routes` directory

The `routes` directory holds your route files. Most routes belong in `routes/web.go`, whose routes run with sessions, encrypted cookies, and [CSRF protection](csrf.md). Routes in `routes/api.go` are stateless and report errors as JSON. Laravel prefixes their URIs with `/api`, so the `/version` route in `routes/api.go` responds at `/api/version`. `routes/channels.go` decides who may subscribe to your [broadcast channels](broadcasting.md#authorizing-subscriptions). To learn more about each route file, check out the routing guide's section on [the default route files](routing.md#the-default-route-files).

<a name="the-services-directory"></a>
### The `services` directory

Your handlers and jobs often share a service, such as a payment provider's client, that you build once from your settings. `services/services.go` holds these services in three parts: the `Services` struct, the `New` function that builds the struct from your [settings](configuration.md#your-own-settings), and the `From` function that returns the struct from a context. The struct starts empty. For example, to add a billing client, add a field for it and set the field in `New`:

```go
package services

import (
	"context"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"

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

Here `app/billing` stands for a package of your own. `bootstrap/app.go` passes `New` to Laravel through `laravel.BuildServices`, and Laravel calls `New` once, while it builds your application. Every request shares the services that `New` built, so each service must be safe to use from several goroutines at once.

`From` returns the services of the application that a [context carries](context.md#the-application). A [handler](handlers.md#handlers-with-dependencies) or a middleware passes its request, and a [job](queues.md#services-in-jobs), a command, a listener, or a scheduled task passes the `ctx` it received:

```go
invoices, err := services.From(r).Billing.Invoices(r)
```

Your tests build the same services, and [replace](testing.md#replacing-dependencies) only the ones a test needs to. When a service calls another API, build its client with Laravel's [HTTP client](http-client.md#base-urls-and-reusable-clients), such as `httpclient.BaseURL("https://api.stripe.com")`, so a test can fake its requests.

`services` is a package of its own because `bootstrap` imports your handlers and jobs. If a job imported `bootstrap` to reach a service, Go would reject the import cycle. A [package](packages.md#services) you install keeps its services itself, and you reach them through the package, such as `inspire.From(ctx)`. Install packages in `bootstrap.Options`, not in `Services`.

<a name="the-storage-directory"></a>
### The `storage` directory

The `storage` directory holds the files your application writes while it runs, and Git ignores what's inside. `storage/app/private` and `storage/app/public` hold the files of the `local` and `public` [storage disks](filesystem.md). `storage/framework/sessions` holds sessions when `SESSION_DRIVER` is `file`, and `storage/logs` holds log files when you use the `daily` [log channel](logging.md#channels). The user your application runs as must be able to write to `storage`.

In production, you'll usually store uploads in S3-compatible object storage instead, so every server sees the same files and the files survive a redeploy. To learn how, check out the file storage guide's section on [S3-compatible disks](filesystem.md#s3-compatible-disks).

<a name="the-tests-directory"></a>
### The `tests` directory

`tests/tests.go` holds `tests.New`, which builds your application for a test from the same options as `main.go`. Each test gets a fresh database that Laravel builds from your migrations. Your tests live in `tests/feature`, in the `feature_test` package, and send requests and run commands through the application that `tests.New` builds. Your application starts with two tests: `welcome_test.go` checks the welcome page, and `api_test.go` checks the API route. Run them with `go test ./...`. They need PostgreSQL to be running. To learn more, check out the testing guide's section on [writing tests](testing.md#writing-tests).

<a name="adding-your-own-packages"></a>
## Adding your own packages

As your application grows, you'll write code that none of the starting directories fits, such as the code that charges your customers. Add a package for it beside the others. Your module is named `app`, so a directory called `billing` is the package `app/billing`.

Name a package for what it provides, not for the kind of code it holds. For example, a package named `billing` with a `billing.Charge` function tells a reader more than `util.BillingService` does. Two more conventions keep your layout readable:

- Put your application's own code in ordinary packages at the root, such as `app/billing`. An application doesn't need an `internal` directory, because no other module imports it.
- Put middleware you write in the package it belongs with, such as `billing.Subscribed` in `app/billing`. If you named a package of your own `middleware`, it would share its name with Laravel's `middleware` package, and every file that used both would need an import alias.

Code in your packages reaches the application through the context it receives, as a handler does. A function that takes `ctx` can [run queries](database.md#running-queries), read `config.From(ctx)`, and reach [`services.From(ctx)`](handlers.md#handlers-with-dependencies). So the same function works when a handler, a job, a command, or a test calls it.

<a name="business-logic"></a>
### Business logic

When a handler's work grows past reading input and returning a response, such as placing an order, move the work into a function in a package named for that part of your business. Write it as a plain function that takes `ctx` first, and pass it everything else it needs as arguments. For example, this `PlaceOrder` function creates the order and queues its fulfillment in one transaction:

```go
// store/orders.go
package store

import (
	"context"

	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/queue"

	"app/models"
)

func PlaceOrder(ctx context.Context, customer models.User, productID, quantity int) (models.Order, error) {
	order := models.Order{UserID: customer.ID, ProductID: productID, Quantity: quantity}
	err := db.Transaction(ctx, func(ctx context.Context) error {
		if err := model.Create(ctx, &order); err != nil {
			return err
		}
		_, err := queue.Dispatch(ctx, FulfillOrder{OrderID: order.ID})

		return err
	})

	return order, err
}
```

The `FulfillOrder` job that `PlaceOrder` dispatches lives beside it, in the same package:

```go
// store/fulfill_order.go
package store

import "context"

type FulfillOrder struct {
	OrderID int64
}

func (j FulfillOrder) Handle(ctx context.Context) error {
	// Pack and ship the order...

	return nil
}
```

The handler reads the request, then passes the logged-in user and the form's values on to `PlaceOrder`:

```go
// handlers/orders/orders.go
package orders

import (
	"github.com/laravel/go-framework/web"

	"app/models"
	"app/store"
)

func Store(r *web.Request) *web.Response {
	order, err := store.PlaceOrder(r, *r.User[models.User](), r.Int("product"), r.Int("quantity"))
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(order)
}
```

A job, a command, or a test calls `store.PlaceOrder` with its own `ctx`, as the handler passes `r`. A few conventions keep a function like `PlaceOrder` working from each of them:

- Pass in the user and any request data as arguments. A job or a command has no request and no logged-in user, so a function that read them from a request would only work in a handler. To check what the user may do, call the [ability](authorization.md#checking-types-other-than-users) with the user, as in `policies.UpdatePost(&post)(&user)`. The ability returns the same denial that `auth.Authorize` returns in a handler, which responds with a `403` and the denial's message.
- Reach the database, the cache, and your [services](handlers.md#handlers-with-dependencies) through `ctx`. Use a struct with methods only for code that keeps state between calls.
- Name the package for the business, such as `store` or `billing`, not for its handlers. Here the handlers live in `orders`, so a business package also named `orders` would need an import alias in the handler.
- Keep the jobs a package dispatches in that package, as `FulfillOrder` lives in `store` beside `PlaceOrder`. If `FulfillOrder` lived in the `jobs` package, `jobs` would import `store` to do the work while `store` imported `jobs` to dispatch it, and Go doesn't allow that cycle. List the job in `jobs.All` as `store.FulfillOrder{}`.
