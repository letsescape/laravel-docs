# Deployment

- [Introduction](#introduction)
- [Building for production](#building-for-production)
- [What goes on the server](#what-goes-on-the-server)
- [Environment configuration](#environment-configuration)
- [Running the server](#running-the-server)
    - [Stopping gracefully](#stopping-gracefully)
    - [Behind a load balancer](#behind-a-load-balancer)
    - [Health checks](#health-checks)
    - [Limiting connections](#limiting-connections)
- [Running migrations](#running-migrations)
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

The binary holds your Go code, your views, and your [translations](localization.md), but your application still reads a few directories while it runs. Put these next to the binary on your server:

- `public/`, which holds the assets that `npm run build` writes to `public/build/`
- `storage/`, which your application writes to, such as for uploads and log files
- `bootstrap/ssr/`, if you use server-side rendering

Start the binary from your application's directory, the one that contains `public/` and `storage/`. If your process manager starts it from somewhere else, set [`APP_BASE_PATH`](configuration.md#the-base-path) to your application's directory.

> [!NOTE]
> A local `storage/` directory belongs to one server, and many hosts erase it on every deploy. In production, keep uploads in [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) or on an [S3-compatible disk](filesystem.md#s3-compatible-disks) instead.

<a name="environment-configuration"></a>
## Environment configuration

Your production environment needs its own settings, either in a `.env` file in your application's directory or in your host's environment variables. When both set the same variable, Laravel uses the host's value. At a minimum, set these:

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

<a name="stopping-gracefully"></a>
### Stopping gracefully

When your process manager stops the old server with `SIGTERM` (or when you press Ctrl+C), Laravel stops accepting new connections and gives the requests in progress time to finish. The server waits up to 20 seconds. To change that limit, set `SERVER_SHUTDOWN_TIMEOUT` to a number of seconds a little below the time your process manager waits before it kills the process, so the server exits on its own first:

```ini
SERVER_SHUTDOWN_TIMEOUT=30
```

If a request is still running when the limit runs out, Laravel cancels the request's context and answers with a `503`.

While the server stops, it closes your [event streams](responses.md#event-streams) right away so browsers reconnect to the new server. Your [ticks](tasks.md#ticks) stop starting new runs, and any tick marked `RunOnShutdown` runs one last time after the requests and [background work](context.md#background-work) in progress finish.

<a name="behind-a-load-balancer"></a>
### Behind a load balancer

Most production servers sit behind a load balancer that handles HTTPS. Tell Laravel to trust the load balancer in `bootstrap/app.go`, so `r.IP()` returns the visitor's address and the URLs your application generates start with `https://`:

```go
// bootstrap/app.go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.TrustedProxies = []string{"10.0.0.0/8"}
},
```

Not sure what to put in that list? The [trusting proxies](middleware.md#trusting-proxies) section of the middleware guide explains which addresses to list, and when trusting the calling proxy with `"*"` is enough instead.

<a name="health-checks"></a>
### Health checks

Load balancers and uptime monitors often need a way to tell whether your application is running. Your application answers at `/up`, which responds with a `200` once your application has started. Point your load balancer's health check at this URL. If `/up` clashes with one of your routes, or your load balancer expects another path, the [routing guide](routing.md#the-health-route) shows you how to change it.

<a name="limiting-connections"></a>
### Limiting connections

By default, Laravel accepts up to 8,192 concurrent TCP connections (including idle keep-alive connections and open [event streams](responses.md#event-streams)) so a sudden traffic spike can't exhaust your server's memory. Once the server reaches that limit, new connections wait until an open one closes. So that slow clients can't hold those connections, Laravel closes a connection whose request headers take longer than 10 seconds, and ends a request whose body stops arriving for 60 seconds.

The default works well for most applications, though you may adjust it with the `SERVER_MAX_CONNECTIONS` environment variable:

```ini
SERVER_MAX_CONNECTIONS=2048
```

Lower the limit on memory-constrained servers, such as a 512 MB container, or raise it if your application holds thousands of long-lived connections open at once. You may also set `SERVER_MAX_CONNECTIONS=0` to disable the limit.

If clients upload request bodies with long pauses, such as large uploads over unreliable mobile networks, you may give them more time with the `SERVER_BODY_TIMEOUT` environment variable, in seconds:

```ini
SERVER_BODY_TIMEOUT=120
```

Setting `SERVER_BODY_TIMEOUT=0` removes the limit, letting a client that stops sending its body hold a connection until the request's [timeout](routing.md#timeouts) ends it. That timeout doesn't cover a form's body, which Laravel reads before it matches a route, so keep the limit unless a proxy in front of your server enforces its own.

<a name="running-migrations"></a>
## Running migrations

Run your [migrations](migrations.md) as part of each deploy, before the new version starts serving requests. In production, `migrate` asks you to confirm before it runs, so pass `--force` in a deploy script:

```shell
./app migrate --force
```

If you deploy to several servers, run `migrate` from one server or deploy step. Laravel holds a database lock while migrating, so each migration still runs once if two servers run it at the same time. On [Laravel Cloud](#deploying-to-laravel-cloud), put `./app migrate --force` in your deploy commands, and Cloud runs them once for each deploy, however many instances you have.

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

If your schedule has [sub-minute tasks](scheduling.md#sub-minute-tasks), run `./app schedule:interrupt` after you replace the binary, so a `schedule:run` that's already repeating them stops instead of running your previous build until the end of the minute.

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

Cloud runs your binary to serve your application. For queued jobs, set `QUEUE_CONNECTION=cloud` to use Cloud's [managed queues](queues.md#laravel-cloud). For [broadcasting](broadcasting.md), use Cloud's managed Reverb instead of running the local [`reverb:start`](websockets.md) server in production.

Application logs, scheduled command output, and reported server errors stream to Cloud's [Logs](https://laravel.com/cloud/docs/logs) page automatically.

Cloud runs your [scheduled tasks](scheduling.md) too, with no cron entry to manage. Enable the **Scheduler** toggle on your environment's App cluster, as Cloud's [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks) shows, and Cloud runs `schedule:run` every minute. When your environment runs several instances, mark tasks that should run only once with [`OnOneRunner`](scheduling.md#running-on-one-runner), and set `CACHE_STORE` to a store every instance shares, such as `database`.

To deploy your first application, [get started with Laravel Cloud](https://laravel.com/cloud).
