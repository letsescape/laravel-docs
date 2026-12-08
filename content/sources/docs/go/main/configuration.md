# Configuration

- [Introduction](#introduction)
- [Environment configuration](#environment-configuration)
    - [Determining the current environment](#determining-the-current-environment)
- [Accessing configuration values](#accessing-configuration-values)
- [The built-in settings](#the-built-in-settings)
- [Changing Laravel's configuration](#changing-laravels-configuration)
- [Your own settings](#your-own-settings)
- [Debug mode](#debug-mode)
- [The base path](#the-base-path)
- [Configuration in tests](#configuration-in-tests)

<a name="introduction"></a>
## Introduction

Your application needs settings that differ between your machine and your servers, such as your database credentials, your mail server, and the keys for the services you call. Laravel reads most of these settings from environment variables, so you rarely need to write any configuration code.

Laravel gives your code the settings as a typed `config.Config` struct. Each setting is a field, such as `cfg.App.Debug`, so a misspelled setting fails to compile instead of quietly reading an empty value.

<a name="environment-configuration"></a>
## Environment configuration

It's often helpful to have different settings depending on where your application runs. For example, you may use the memory cache on your machine and Redis in production.

Laravel reads environment variables from the process and from the `.env` file in your application's root directory. A new application includes a `.env.example` file with the most common variables, and `go run . key:generate` copies it to `.env` for you:

```ini
APP_NAME=Laravel
APP_ENV=local
APP_KEY=
APP_DEBUG=true
APP_URL=http://localhost:8000

DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

You may change the values in `.env` to match your machine, such as your local database's URL. When the process already has a variable that `.env` also sets, Laravel uses the process's value, so in production you may set your variables in your server's environment and skip the `.env` file entirely. When a command starts, Laravel also copies the `.env` file's variables into the process's environment, so a library that calls `os.Getenv`, such as a payment provider's SDK, sees them too.

If you work with a team, keep `.env.example` up to date with placeholder values, so everyone can see which variables the application needs.

> [!WARNING]
> Your `.env` file holds secrets such as your encryption key and database password, so don't commit it to source control.

Wrap a value that contains spaces in double quotes. A value may refer to another variable as `${NAME}`. If a value contains a `$`, such as a password, place it in single quotes to keep it as written:

```ini
APP_NAME="My Application"
MAIL_FROM_NAME="${APP_NAME} Support"
DATABASE_URL='postgres://app:s3cr$t@127.0.0.1/app'
```

For a setting that is on or off, such as `APP_DEBUG`, Laravel reads `true`, `1`, `on`, and `yes` as on, and `false`, `0`, `off`, and `no` as off. An empty value, or `null`, counts as unset, so the setting keeps its default.

When a variable has a value that doesn't make sense, such as `APP_DEBUG=maybe`, your application refuses to start. The error lists every invalid variable at once, so you may fix them all in one pass:

```text
config: APP_DEBUG is set to "maybe", which isn't true or false
config: SERVER_PORT is set to "http", which isn't a port from 1 to 65535
```

<a name="determining-the-current-environment"></a>
### Determining the current environment

The `APP_ENV` variable names the environment your application runs in. Set it to `local` on your machine and `production` on your servers. The `config` package has constants for `local`, `testing`, `staging`, and `production`, and you may use any other name you like. When `APP_ENV` isn't set, your application runs as `production`, so a server that forgets the variable still gets the careful behavior.

Laravel is more careful in production. For example, commands that can destroy data, such as [`migrate`](migrations.md#running-migrations-in-production), ask you to confirm before they run. You may also [run scheduled tasks](scheduling.md#additional-constraints) only in certain environments. Your tests always run in the `testing` environment.

You may check the environment anywhere your code has a context, such as in a handler. For example, this handler shows a preview of an email only on a developer's machine, and answers with a `404` everywhere else:

```go
package emails

import (
	"net/http"

	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/web"
)

func Preview(r *web.Request) *web.Response {
	if config.From(r).App.Env != config.Local {
		return web.Abort(http.StatusNotFound)
	}

	return web.HTML("<h1>Welcome aboard</h1>")
}
```

<a name="accessing-configuration-values"></a>
## Accessing configuration values

You may read your configuration anywhere in your application, such as in a handler, a middleware, a job, a listener, or a command, by calling `config.From` with a [context](context.md). Each part of the framework has its own section, such as `App`, `Session`, or `Mail`, and each setting is a field on that section. In a handler, pass the request:

```go
name := config.From(r).App.Name
lifetime := config.From(r).Session.Lifetime
```

The code that registers your routes and middleware runs while Laravel builds the application, before any request arrives, so it has no context to pass. Instead, the functions that [register routes](routing.md) and [customize your middleware](middleware.md#customizing-the-defaults) receive the configuration as their second argument. Your [schedule](scheduling.md#defining-schedules) function receives a context that carries the application, so it reads the configuration with `config.From(ctx)`.

Treat the configuration as read-only once the application is built. Every request shares the same `config.Config`, so a handler that changed a field would change the setting for every other request too.

<a name="the-built-in-settings"></a>
## The built-in settings

Laravel's `config.Config` has a section for each part of the framework, and each field reads an environment variable. These are the settings most applications change:

| Field | Variable | Default | What it sets |
| --- | --- | --- | --- |
| `App.Name` | `APP_NAME` | `Laravel` | Your application's name. |
| `App.Env` | `APP_ENV` | `production` | The [environment](#determining-the-current-environment) your application runs in. |
| `App.Debug` | `APP_DEBUG` | `false` | Whether error pages show details. |
| `App.URL` | `APP_URL` | `http://localhost` | The URL your application is served at. |
| `App.Key` | `APP_KEY` | none | The [encryption key](encryption.md#configuration). |
| `Server.Host` | `SERVER_HOST` | `127.0.0.1` | The address the server listens on. |
| `Server.Port` | `SERVER_PORT` | `8000` | The port the server listens on. |
| `Server.ShutdownTimeout` | `SERVER_SHUTDOWN_TIMEOUT` | `20` seconds | How long requests in progress may take to finish when the server [stops](lifecycle.md#shutting-down). |
| `Database.URL` | `DATABASE_URL` | none | The [database](database.md#configuration) to connect to. |
| `Session.Driver` | `SESSION_DRIVER` | `cookie` | Where [session](session.md#configuration) data is kept. |
| `Session.Lifetime` | `SESSION_LIFETIME` | `120` minutes | How long an idle session lasts. |
| `Cache.Store` | `CACHE_STORE` | `memory` | Where the [cache](cache.md#configuration) keeps its values. |
| `Filesystems.Default` | `FILESYSTEM_DISK` | `local` | The default [storage disk](filesystem.md#configuration). |
| `Log.Level` | `LOG_LEVEL` | `info` | The lowest [log level](logging.md#log-levels) that Laravel writes. |
| `Log.Format` | `LOG_FORMAT` | `text` | Whether log lines are `text` or `json`. |
| `Log.Channels` | `LOG_CHANNEL` | `stderr` | Where Laravel writes [log lines](logging.md#channels): `stderr`, `stdout`, `daily`, or a comma-separated list of them. |
| `Inertia.SSR` | `INERTIA_SSR` | `false` | Whether Inertia pages [render on the server](inertia.md#server-side-rendering) first. |
| `Mail.Mailer` | `MAIL_MAILER` | `log` | The [mailer](mail.md#mailers) that sends your email. |
| `Mail.FromAddress` | `MAIL_FROM_ADDRESS` | `hello@example.com` | The sender of every email that doesn't name its own. |
| `Queue.Default` | `QUEUE_CONNECTION` | `database` when `DATABASE_URL` is set, otherwise `sync` | The connection that Laravel pushes [jobs](queues.md#connections-and-queues) to. |
| `Redis.Connections["default"]` | `REDIS_URL`, `REDIS_DB` | `redis://127.0.0.1:6379`, database 0 | The [Redis connection](redis.md#connections) that your code, [sessions](session.md#redis-sessions), and the [redis queue](queues.md#redis) use. |
| `Tracing.Endpoint` | `OTEL_EXPORTER_OTLP_ENDPOINT` | none | The address Laravel exports [traces](tracing.md#exporting-traces) to, with `/v1/traces` added. |

The `config` package's documentation lists every field with the variable it reads, and each feature's guide covers its own settings.

<a name="changing-laravels-configuration"></a>
## Changing Laravel's configuration

Environment variables cover most settings, but a few settings need code, such as a second database connection or a storage disk of your own. For those, give your options a `Configure` function in `bootstrap/app.go`. Laravel calls `Configure` with the configuration it built from your environment, and your function changes the fields it needs:

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"
)

func Options() laravel.Options {
	return laravel.Options{
		Configure: configure,
		// ...
	}
}

func configure(cfg *config.Config, env *config.Env) {
	cfg.Database.Connections = map[string]config.Connection{
		"reporting": {URL: env.String("REPORTING_DATABASE_URL", "")},
	}
	cfg.Filesystems.Disks["documents"] = config.LocalDisk{Root: "storage/app/documents"}
}
```

In this example, `configure` adds a `reporting` database connection and a `documents` disk. It reads `REPORTING_DATABASE_URL` from `env`, as [your own settings](#your-own-settings) do, and if `configure` reads a variable it can't parse, your application stops before it starts and lists the problem with Laravel's own errors. Each feature's guide shows the fields you may set here, such as [named database connections](database.md#using-more-than-one-database) and [storage disks](filesystem.md#configuration).

Laravel runs `configure` in your tests too, on the [test configuration](#configuration-in-tests). Your tests keep their own database and environment, and still have the connections and disks that `configure` adds.

<a name="your-own-settings"></a>
## Your own settings

When your application calls a third-party service such as Stripe, it needs the service's key, and perhaps settings of its own, such as the currency to charge in. Read those settings from the same environment Laravel reads, so they come from `.env` on your machine and from the process's environment on your servers.

Laravel passes that environment to `services.New`, the function that builds your application's [services](structure.md#the-services-directory). Read each setting where you build the service that uses it. For example, to add a billing client, add a field to `Services` and set it from the environment in `services/services.go`:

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

Here `app/billing` stands for a package of your own. New applications already have the `From` function, which returns your services from a context.

The `String`, `Int`, and `Bool` methods return the fallback you give them when the variable isn't set, and `List` splits a comma-separated value into a slice. If a variable holds a value they can't read, such as `BILLING_RETRIES=many` for `Int`, they also return the fallback, and your application refuses to start with an error that lists every invalid variable your services read. For a setting with a type of its own, such as a length of time, `config.Value` takes a function that parses the variable's text:

```go
timeout := config.Value(env, "BILLING_TIMEOUT", 10*time.Second, time.ParseDuration)
```

Give a secret such as `STRIPE_KEY` an empty fallback, and have the code that uses the secret return an error that names the variable when it's empty. Don't make `services.New` fail when a secret is missing. Laravel builds your services for every command, so on a fresh clone with no `.env` file yet, `key:generate` would fail before it could create one.

Your code reaches its settings through the services. `services.From` returns them from the context your code receives, so a [handler](handlers.md#handlers-with-dependencies) passes `r`, and a [job](queues.md#services-in-jobs), a command, or a listener passes its `ctx`. For example, this handler lists the invoices from the billing client:

```go
package invoices

import (
	"github.com/laravel/go-framework/web"

	"app/services"
)

func Index(r *web.Request) *web.Response {
	invoices, err := services.From(r).Billing.Invoices(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(invoices)
}
```

<a name="debug-mode"></a>
## Debug mode

`APP_DEBUG` controls how much the visitor sees when something goes wrong. With debug mode on, a server error's [error page](errors.md#debug-mode) shows the error's message and type, and a panic's stack. With debug mode off, the page says only "Server Error". Your application's `.env.example` turns debug mode on for local development, and debug mode stays off unless you turn it on.

> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. Debug pages can show your users sensitive details about your application.

<a name="the-base-path"></a>
## The base path

Your application keeps its files in the `public` and `storage` directories. To build a path to a file in one of them, use the `App` section's `StoragePath` and `PublicPath` methods, which join their arguments onto the directory:

```go
invoice := config.From(ctx).App.StoragePath("app", "invoices", "1234.pdf")
logo := config.From(ctx).App.PublicPath("images", "logo.svg")
```

Laravel looks for these directories in your application's base path, and resolves the relative paths you give to [`web.File` and `web.Download`](responses.md#files) against the base path too. While you develop, the base path is the directory that holds your `go.mod` file, whichever directory you run `go run` or `go test` from. A deployed binary has no `go.mod` file beside it, so its base path is the directory you start it from.

If a process manager starts your binary from somewhere else, set `APP_BASE_PATH` to the directory that holds `public` and `storage`:

```ini
APP_BASE_PATH=/var/www/app
```

You may set `APP_BASE_PATH` in your `.env` file, too. Laravel still reads `.env` from the directory that holds `go.mod`, or from the directory you start a deployed binary in, rather than from the base path.

<a name="configuration-in-tests"></a>
## Configuration in tests

Your tests shouldn't depend on the `.env` file of the machine they run on. So [`laraveltest.New`](testing.md#configuring-your-tests) ignores `.env` and builds your application with a configuration made for tests: the environment is `testing`, debug mode is on, each test gets a new encryption key, and sessions are kept in memory.

To test behavior that depends on a setting, start from `laraveltest.Config` and change the field. For example, this test checks that the welcome page shows the application's name:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/laraveltest"

	"app/bootstrap"
)

func TestTheWelcomePageShowsTheApplicationName(t *testing.T) {
	options := bootstrap.Options()
	options.Config = laraveltest.Config()
	options.Config.App.Name = "Bookings"

	client := laraveltest.New(t, options)

	client.Get("/").AssertOK().AssertProp("name", "Bookings")
}
```
