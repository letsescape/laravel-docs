# Request lifecycle

- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Building the application](#building-the-application)
    - [Running a command](#running-a-command)
    - [Commands of your own](#commands-of-your-own)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Shutting down](#shutting-down)

<a name="introduction"></a>
## Introduction

You feel more confident with a tool when you understand how it works. This guide gives you a high-level tour of a Laravel application: how it starts, what happens to a request on its way to your handler, and how the response gets back to the browser. When something surprises you, such as middleware that runs earlier than you expected, you'll know where to look. If some of the terms are new, don't worry. Each one links to the guide that covers it, and a rough picture of the whole is enough to start.

<a name="starting-up"></a>
## Starting up

<a name="building-the-application"></a>
### Building the application

Every Laravel application starts in `main.go`, which passes the options from `bootstrap/app.go` to `laravel.Run`. `Run` builds the application with `laravel.New`, which does all the startup work that can fail, in this order:

1. It finds your application's root directory, and reads your [configuration](configuration.md) from the environment and your `.env` file.
2. It calls each of your [packages](packages.md), which add their routes, middleware, views, migrations, and commands. Then it calls your [`Configure`](configuration.md#changing-laravels-configuration) function, if you have one, so your changes to the configuration come after your packages' defaults.
3. It prepares the [database](database.md) that `DATABASE_URL` names, using the driver that your options list, and sets up the cache, sessions, queue, mail, and storage that your configuration describes. Laravel doesn't connect to the database or Redis until the first query, so a command such as `route:list` runs without them.
4. It builds the [default middleware](middleware.md#laravels-default-middleware), lets your packages change the lists, and then passes them to your `Middleware` function, so your changes come last.
5. It calls your packages' route functions and your route files, which register your routes. Then it checks that your routes and middleware work together, such as that no two routes answer the same request.
6. It calls `services.New`, which builds your application's own [services](structure.md#the-services-directory) from your settings.

When `laravel.New` finds a problem, such as an invalid setting or two routes that answer the same request, it returns an error that lists every problem at once, and `laravel.Run` prints the error and exits. A mistake stops your application before it accepts a single request, rather than when a visitor reaches the broken page.

The application that `laravel.New` returns is an `http.Handler`, and Laravel keeps none of its state in global variables. Instead, Laravel puts the application in the [context](context.md) of each request, job, and command it runs. So each of your tests may build an application of its own, with its own routes, sessions, and configuration, and your tests may run in parallel.

<a name="running-a-command"></a>
### Running a command

Once the application is built, `Run` reads the command name from the command line. With no command name, it runs `serve`, which listens on `SERVER_HOST` and `SERVER_PORT` and answers requests until the process is told to stop. Most other [commands](console.md), such as `migrate` and `route:list`, do their work and exit. The [queue worker](queues.md#running-the-worker), `queue:work`, and the [local scheduler](scheduling.md#running-the-scheduler-locally), `schedule:work`, keep running until they're told to stop, as `serve` does.

Before it runs the command, `Run` makes your application's logger the default `slog` logger. It also copies the variables from your `.env` file into the process's environment, so a library that reads the environment itself sees them too.

<a name="commands-of-your-own"></a>
### Commands of your own

Not every task starts with a web request. For example, you may need to delete stale drafts every night, or fix a few rows in production. Create a command for the task with `make:command`, which adds the command to the `commands.All` list that `bootstrap/app.go` registers. Your application then runs the command by name, and the command uses the same configuration and database as your routes:

```shell
go run . make:command posts:prune
go run . posts:prune
```

When the process is told to stop, Laravel cancels the command's context, so the command may finish the work in hand and return. To learn how to write and test commands, check out the [console guide](console.md).

<a name="handling-a-request"></a>
## Handling a request

<a name="the-kernel"></a>
### The kernel

Every request first enters Laravel's HTTP kernel. Go's HTTP server calls your application with a standard `*http.Request`, and the kernel wraps it in a [`web.Request`](requests.md). Before any middleware runs, the kernel prepares the request:

- It puts the application in the request's [context](context.md#the-application), so the code you pass `r` to reaches your configuration, database, and services.
- It gives the request an [ID](logging.md#request-ids), or keeps the one in the `X-Request-Id` header that your load balancer set.
- It works out the visitor's address and scheme. When the request came through a [proxy you trust](middleware.md#trusting-proxies), the kernel reads them from the `X-Forwarded-*` headers.
- It drops a trailing slash from the path, so `/users/` reaches the route for `/users`.
- It limits the size of the request's body, as the routing guide's section on [request limits](routing.md#request-limits) describes.

The kernel answers a request for the [health route](routing.md#the-health-route) itself, before any middleware runs.

<a name="global-middleware-and-routing"></a>
### Global middleware and routing

Next, the request passes through the global [middleware](middleware.md), which run on every request, before Laravel picks a route. Two of them need to run that early. `SpoofMethods` turns an HTML form's `POST` into the `PUT` or `DELETE` that the form asked for, which decides which route matches. `HandleCORS` answers a browser's CORS preflight request, which has no route of its own.

Then the router finds the route that matches the request. If routes match the path but none of them accepts the request's method, Laravel answers with a `405`. If no route matches at all, Laravel serves the matching file from `public`. If no file matches either, your [fallback route](routing.md#fallback-routes) handles the request, or the response is a `404`.

<a name="the-route"></a>
### The route

Once Laravel has the route, the route's [timeout](routing.md#timeouts) starts, and the request runs through the route's middleware, then its handler:

1. **The route file's middleware group.** Routes in `routes/web.go` run the `web` [middleware group](middleware.md#laravels-default-middleware), which decrypts cookies, starts the session, and checks the CSRF token. Your application also adds session authentication and the Inertia middleware to the `web` group in `bootstrap/app.go`. Routes in `routes/api.go` run the `api` group instead, which has no middleware until you add some, so API routes have no session or cookies.
2. **The route's own middleware.** These are the [middleware you assign](middleware.md#assigning-middleware-to-routes) to the route, or to a route group that contains it.
3. **The handler.** Laravel reads the request's body first, so a body that's malformed or too large fails before your code sees it. Then it calls your [handler](handlers.md), which does your application's work and returns a response.

<a name="sending-the-response"></a>
### Sending the response

A response is a plain value until Laravel sends it, so on the way back out, each route middleware may change the response's status, headers, and cookies. When a handler fails or panics, Laravel [renders the error](errors.md) as a response as soon as the handler returns. Your route middleware then see an ordinary response, such as a `404` or `500` page, the same as when the handler succeeds.

Once the outermost middleware returns, the kernel writes the response. The session has been saved by then, so a [streamed response](responses.md#streamed-responses) or a file starts sending only after that. Finally, the kernel runs the functions the handler registered with [`r.OnFinish`](context.md#running-work-after-the-response), and logs one line for the request with its status and duration.

<a name="shutting-down"></a>
## Shutting down

A deploy replaces your running application, and the visitors in the middle of a request shouldn't notice. When the process receives `SIGTERM`, or you press Ctrl+C, the server stops accepting new connections, closes its [event streams](responses.md#event-streams) so browsers reconnect to the new server, and waits for the requests in progress to finish.

The server waits up to 20 seconds. To change that limit, set `SERVER_SHUTDOWN_TIMEOUT` to a number of seconds a little below the time your platform waits before it kills the process:

```ini
SERVER_SHUTDOWN_TIMEOUT=30
```

Within the same limit, the server stops starting new runs of your [ticks](scheduling.md#ticks), and waits for the ticks and [background work](context.md#background-work) already running. Then it runs each tick marked `RunOnShutdown` one last time, so the tick can save what the requests left in memory, such as view counts it hasn't written yet.

If a request is still running at the deadline, Laravel [cancels its context](context.md#when-a-request-ends) and answers with a `503`, and then cancels the contexts of any background work and ticks still running. Pressing Ctrl+C a second time ends the process at once.
