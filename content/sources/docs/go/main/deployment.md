# Deployment

- [Introduction](#introduction)
- [Building for production](#building-for-production)
- [What goes on the server](#what-goes-on-the-server)
- [Environment configuration](#environment-configuration)
- [Running the server](#running-the-server)
    - [Behind a load balancer](#behind-a-load-balancer)
    - [Health checks](#health-checks)
    - [Limiting connections](#limiting-connections)
- [Running migrations](#running-migrations)
- [Maintenance mode](#maintenance-mode)
- [Queue workers and the scheduler](#queue-workers-and-the-scheduler)
- [Deploying to Laravel Cloud](#deploying-to-laravel-cloud)

<a name="introduction"></a>
## Introduction

When you're ready to put your application in front of real users, you'll build it for production, give it a production environment, and keep its server, queue workers, and scheduler running. This guide walks through each step. If you'd rather not manage servers at all, skip ahead to [Laravel Cloud](#deploying-to-laravel-cloud), the fastest way to ship and scale a Laravel Go application.

<a name="building-for-production"></a>
## Building for production

Your application compiles to a single binary, with your migrations, seeders, and [views](views.md) built in. Build your frontend assets first, then the binary:

```shell
npm run build
go build -o app .
```

`go build` writes the binary to `app` in your application's directory. If your server runs a different operating system or processor than your machine, such as Linux on an x86 server while you work on a Mac, set `GOOS` and `GOARCH` when you build:

```shell
GOOS=linux GOARCH=amd64 go build -o app .
```

If you use Inertia's [server-side rendering](inertia.md#server-side-rendering), build with `npm run build:ssr` instead, and set `INERTIA_SSR=true` in your production environment.

<a name="what-goes-on-the-server"></a>
## What goes on the server

The binary holds your Go code and your views, but your application still reads a few directories while it runs. Put these next to the binary on your server:

- `public/`, which holds the assets that `npm run build` writes to `public/build/`
- `storage/`, which your application writes to, such as for uploads and log files
- `bootstrap/ssr/`, if you use server-side rendering

Start the binary from your application's directory, the one that contains `public/` and `storage/`. If your process manager starts it from somewhere else, set [`APP_BASE_PATH`](configuration.md#the-base-path) to your application's directory.

> [!NOTE]
> A local `storage/` directory belongs to one server, and many hosts erase it on every deploy. In production, keep uploads on an [S3-compatible disk](filesystem.md#s3-compatible-disks) instead.

<a name="environment-configuration"></a>
## Environment configuration

Your production environment needs its own settings, either in a `.env` file next to the binary or in your host's environment variables. When both set the same variable, Laravel uses the host's value. At a minimum, set these:

```ini
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:...
APP_URL=https://example.com
DATABASE_URL=postgres://app:secret@db.internal/example
```

Use a different key in production than on your machine. On [Laravel Cloud](#deploying-to-laravel-cloud), Cloud generates a separate key for each environment. On your own servers, generate one with `./app key:generate --show`. As your application grows, the [configuration guide](configuration.md) shows you how to add settings of your own and read them anywhere in your code.

> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. With debug mode on, a server error's page shows the error's message, and a panic's stack, to anyone who visits it.

<a name="running-the-server"></a>
## Running the server

Run the binary with no arguments to serve your application:

```shell
./app
```

The server listens on `127.0.0.1:8000` by default, which only your own machine can reach. In a container, or anywhere the server must accept connections from other machines, listen on every interface instead:

```ini
SERVER_HOST=0.0.0.0
SERVER_PORT=8000
```

Run the server under a process manager, such as systemd or your container platform, so it starts with the machine and restarts if it stops. To deploy a new version, replace the binary and restart the process.

When your process manager stops the old server with `SIGTERM`, Laravel stops accepting new connections and gives the requests in progress up to 20 seconds to finish. To change that limit, set `SERVER_SHUTDOWN_TIMEOUT` to a number of seconds a little below the time your process manager waits before it kills the process. To learn what else happens while the server stops, check out the request lifecycle guide's section on [shutting down](lifecycle.md#shutting-down).

<a name="behind-a-load-balancer"></a>
### Behind a load balancer

Most production servers sit behind a load balancer that handles HTTPS. Tell Laravel to trust the load balancer in `bootstrap/app.go`, so `r.IP()` returns the visitor's address and the URLs your application generates start with `https://`:

```go
// bootstrap/app.go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Proxies = []string{"10.0.0.0/8"}
},
```

Not sure what to put in that list? The [trusting proxies](middleware.md#trusting-proxies) section of the middleware guide explains which addresses to list, and when it's safe to trust every proxy instead.

<a name="health-checks"></a>
### Health checks

Load balancers and uptime monitors often need a way to tell whether your application is running. Your application answers at `/up`, which responds with a `200` once your application has started. Point your load balancer's health check at this URL. If `/up` clashes with one of your routes, or your load balancer expects another path, the [routing guide](routing.md#the-health-route) shows you how to change it.

<a name="limiting-connections"></a>
### Limiting connections

By default, Laravel accepts up to 8,192 concurrent TCP connections (including idle keep-alive connections and open [event streams](responses.md#event-streams)) so a sudden traffic spike or flood of slow clients can't exhaust your server's memory. Once the server reaches that limit, new connections wait until an open one closes.

Adjust the limit with `SERVER_MAX_CONNECTIONS`:

```ini
SERVER_MAX_CONNECTIONS=2048
```

Lower the limit on memory-constrained servers, such as a 512 MB container, or raise it if your application holds thousands of long-lived connections open at once. Set `SERVER_MAX_CONNECTIONS=0` to disable the limit.

<a name="running-migrations"></a>
## Running migrations

Run your [migrations](migrations.md) as part of each deploy, before the new version starts serving requests. In production, `migrate` asks you to confirm before it runs, so pass `--force` in a deploy script:

```shell
./app migrate --force
```

If you deploy to several servers, run `migrate` from only one of them. On [Laravel Cloud](#deploying-to-laravel-cloud), you don't need to arrange this yourself: put `./app migrate --force` in your deploy commands, and Cloud runs them once for each deploy, however many instances you have.

<a name="maintenance-mode"></a>
## Maintenance mode

Some deploys can't run while visitors use your application, such as a migration that rewrites a large table. While your application is in maintenance mode, every request gets a `503 Service Unavailable` page, and your handlers don't run. To put your application into maintenance mode, run `down`:

```shell
./app down
```

The `down` command writes the file `storage/framework/down`, and every server that shares the `storage` directory answers with the `503` until you run `up`:

```shell
./app up
```

Your [health route](routing.md#the-health-route) keeps answering while your application is down, so your load balancer doesn't take the server out of service.

You may tell browsers and crawlers when to try again. `--retry` sets the response's `Retry-After` header, and `--refresh` asks the browser to reload the page after that many seconds:

```shell
./app down --retry=60 --refresh=15
```

<a name="bypassing-maintenance-mode"></a>
### Bypassing maintenance mode

While your application is down, you'll often want to check the new version yourself before your visitors see it. Give `down` a secret, or let it generate one with `--with-secret`:

```shell
./app down --secret="1630542a-246b-4b66-afa1-dd72a4c43515"
```

Visit the secret's path, such as `https://example.com/1630542a-246b-4b66-afa1-dd72a4c43515`, and Laravel sets a cookie that lets your browser through for 12 hours, then redirects you to the home page. `down` prints the path for you.

Some routes should keep working while your application is down, such as a payment provider's webhooks. List their paths in `PreventRequestsDuringMaintenance`'s `Except` field in `bootstrap/app.go`, where `*` stands for any text:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.PreventRequestsDuringMaintenance{Except: []string{"webhooks/*"}})
},
```

<a name="the-maintenance-page"></a>
### The maintenance page

By default, visitors see your application's [error page](errors.md) for a `503`. To show a page of your own, pass a [view](views.md) to `--render`. Laravel renders the view when you run `down`, so the page still works while your application's database is unavailable. The view receives the `--retry` value as `.RetryAfter`:

```shell
./app down --render=maintenance --retry=60
```

If you'd rather send every visitor to one page, such as a status page, use `--redirect` with its path. The page you redirect to is down too, so it answers with the maintenance page. To show the page itself, list its path in `PreventRequestsDuringMaintenance`'s `Except` field, as in `Except: []string{"status"}`. To answer with another status than `503`, pass `--status`:

```shell
./app down --redirect=/status
```

To check whether your application is down from your own code, such as a [scheduled task](scheduling.md) that should wait until the deploy is done, call `laravel.IsDownForMaintenance` with the task's `ctx`.

<a name="queue-workers-and-the-scheduler"></a>
## Queue workers and the scheduler

If your application dispatches [queued jobs](queues.md), run at least one queue worker under your process manager, next to the server:

```shell
./app queue:work
```

A worker runs the code it was built with, so restart your workers on every deploy, as you restart the server. Run `./app queue:restart` after you replace the binary. Every worker finishes the jobs it's running and exits, and your process manager starts each worker again with the new binary. To learn more, check out the queues guide's section on [running workers in production](queues.md#running-workers-in-production).

If your application has [scheduled tasks](scheduling.md), add one cron entry that runs the scheduler every minute:

```cron
* * * * * cd /path/to/app && ./app schedule:run >> /dev/null 2>&1
```

<a name="deploying-to-laravel-cloud"></a>
## Deploying to Laravel Cloud

[Laravel Cloud](https://laravel.com/cloud) is a fully managed platform from the team behind Laravel, and it's the best way to ship and scale your Laravel Go application. Push to Git, and Cloud builds your application, runs your migrations, and rolls out the new version with no downtime.

Cloud takes care of the parts of production that are hardest to get right:

- [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling) that follows your traffic, and [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero) when your application is idle, so you only pay for what you use
- [Preview environments](https://laravel.com/cloud/docs/preview-environments) for every pull request
- Managed [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) and [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) databases, and [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) caches
- [Managed queues](https://laravel.com/cloud/docs/queues) whose workers scale with the jobs waiting
- A built-in [scheduler](https://laravel.com/cloud/docs/scheduled-tasks) that runs your scheduled tasks, waking your application on time even when it has scaled to zero
- [Object storage](https://laravel.com/cloud/docs/resources/object-storage) for your application's files
- Managed [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets)
- HTTPS, a global [edge network](https://laravel.com/cloud/docs/network), [logs](https://laravel.com/cloud/docs/logs), and [metrics](https://laravel.com/cloud/docs/metrics/overview), with nothing to configure

You don't need to configure Laravel for Cloud. When your application starts there, it listens on the address and port that Cloud gives it, so you don't set `SERVER_HOST` or `SERVER_PORT`, and it [trusts Cloud's proxies](middleware.md#trusting-proxies). Cloud also generates a separate `APP_KEY` for each environment. When you create your Cloud environment, add your frontend and Go builds to its build commands and your migrations to its deploy commands:

```shell
# Build commands
npm ci && npm run build
go build -o app .

# Deploy commands
./app migrate --force
```

Cloud runs your binary to serve your application. For queued jobs, set `QUEUE_CONNECTION=cloud` to use Cloud's [managed queues](queues.md#laravel-cloud).

Cloud runs your [scheduled tasks](scheduling.md) too, with no cron entry to manage. Enable the **Scheduler** toggle on your environment's App cluster, as Cloud's [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks) shows, and Cloud runs `schedule:run` every minute. When your environment runs several instances, mark tasks that should run only once with [`OnOneRunner`](scheduling.md#running-on-one-runner), and set `CACHE_STORE` to a store every instance shares, such as `database`.

To deploy your first application, [get started with Laravel Cloud](https://laravel.com/cloud).
