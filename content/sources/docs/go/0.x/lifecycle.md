# Request Lifecycle

- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Creating the application](#creating-the-application)
    - [Running a command](#running-a-command)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Shutting down](#shutting-down)
- [Where your startup code goes](#where-your-startup-code-goes)

<a name="introduction"></a>
## Introduction

You feel more confident with a tool when you understand how it works. This guide gives you a high-level tour of a Laravel application: how it starts, what happens to a request on its way to your handler, and how the response gets back to the browser. Along the way, you'll see where to build services, add middleware, and handle errors. If some of the terms are new, don't worry. Each one links to the guide that covers it, and a rough picture of the whole is enough to start.

<a name="starting-up"></a>
## Starting up

<a name="creating-the-application"></a>
### Creating the application

You describe your application in `bootstrap/app.go`, where the `Options` function returns a `laravel.Options` value. The options list your routes, middleware, migrations, commands, and other settings, but nothing runs yet. The `main` function in `main.go` passes them to `laravel.Run`:

```go
func main() {
	laravel.Run(bootstrap.Options())
}
```

Your tests build the same application from the same options, through the `tests.New` function in `tests/tests.go`.

Whether your application is serving requests or running a test, Laravel puts it together in this order:

1. **Configuration.** Laravel finds your application's root directory, reads your [configuration](configuration.md) from the environment and your `.env` file, and runs your [`Configure`](configuration.md#changing-laravels-configuration) function, if you have one, for settings an environment variable can't hold well, such as a second database.
2. **Packages register.** Each of your [packages](packages.md) sees your final configuration and adds its routes, middleware, views, migrations, and commands.
3. **Your application registers.** If you provide a `Register` function in `bootstrap/app.go`, Laravel calls it after your packages so you can add custom stores, mailers, queue connections, or OAuth providers using `app.Env()`. Laravel then builds its [default middleware](middleware.md#laravels-default-middleware), lets your packages change the lists, and passes them to your `Middleware` function, so your changes come last. Your route files in `routes/` run after your packages' routes. Laravel also prepares the [database](database.md), cache, sessions, and queue that your configuration describes, though it doesn't connect to the database until the first query.
4. **Laravel checks the result.** A mistake such as an invalid environment variable or two routes that answer the same request stops the application. Laravel lists every problem at once, and `laravel.Run` prints them and exits before your application accepts a single request.

Finally, Laravel calls `services.New`, which builds your application's own [services](services.md), such as the clients for the APIs it calls. It builds them once, and every request, job, and command shares them from then on.

Laravel keeps none of the application's state in global variables. Instead, it puts the application in the [context](context.md) of each request, job, and command it runs. That's why each of your tests may build an application of its own, with its own routes, sessions, and configuration, and run in parallel with the others.

<a name="running-a-command"></a>
### Running a command

Once the application is built, `laravel.Run` makes your application's logger the default `slog` logger, and copies the variables from your `.env` file into the process's environment, so a library that reads the environment itself sees them too. Then it reads the command name from the command line.

With no command name, `laravel.Run` runs `serve`, which serves your application on `127.0.0.1:8000` by default. When you name a [console command](console.md), such as `laravel route:list` or one your application defines, `laravel.Run` runs that command instead, with the same configuration, database, and services.

<a name="handling-a-request"></a>
## Handling a request

<a name="the-kernel"></a>
### The kernel

Every request first enters Laravel's HTTP kernel. Go's HTTP server calls your application with a standard `*http.Request`, and the kernel wraps it in a [`web.Request`](requests.md). The kernel reads the visitor's address and scheme from the `X-Forwarded-*` headers only when the request came through a [trusted proxy](middleware.md#trusting-proxies). It gives the request a [request ID](logging.md#request-ids) for your logs, and drops a trailing slash from the path, so `/users/` reaches the route for `/users`. It also puts the application in the request's [context](context.md#where-each-context-comes-from), so the code you pass `r` to reaches your configuration, database, and services.

If your application has a [health route](routing.md#the-health-route), such as `/up`, the kernel answers it at this point, before any middleware runs.

<a name="global-middleware-and-routing"></a>
### Global middleware and routing

Next, the request passes through the global [middleware](middleware.md), which run on every request. They add security headers, reject hosts your application doesn't serve, answer CORS requests, and trim the strings in form input. They run before routing, so [method spoofing](routing.md#form-method-spoofing) can turn an HTML form's `POST` into the `PUT` or `DELETE` your route expects.

Then the router finds the route that matches the request. If routes match the path but none of them accepts the request's method, the response is a `405`. If no route matches at all, Laravel serves the matching file from `public/`. If no file matches either, your [fallback route](routing.md#fallback-routes) handles the request, or the response is a `404`.

<a name="the-route"></a>
### The route

Once Laravel has the route, the route's [timeout](routing.md#timeouts) starts, and the request runs through the route's middleware, then its handler:

1. **The route file's middleware group.** Routes in `routes/web.go` run the middleware in the `web` [middleware group](middleware.md#laravels-default-middleware), which decrypt cookies, start the session, and check the CSRF token. Your application also adds session authentication and the Inertia middleware to the `web` group in `bootstrap/app.go`. Routes in `routes/api.go` run the `api` middleware group instead, which has no middleware until you add some, so API routes have no session or cookies.
2. **The route's own middleware.** These are the [middleware you assign](middleware.md#assigning-middleware-to-routes) to the route or to a route group that contains it, such as `auth.Authenticate`.
3. **The handler.** Laravel reads the request's body first, so a body that's malformed or [too large](routing.md#request-limits) fails before your code sees it. Then your [handler](handlers.md) does your application's work and returns a `*web.Response`.

<a name="sending-the-response"></a>
### Sending the response

The response travels back out through the route's middleware in reverse order, so each one may inspect or change its status, headers, and cookies. When a handler returns `web.Fail(err)` or panics, Laravel [renders the error](errors.md) as a response first. The route's middleware then see an ordinary response, such as a `404` or `500` page, the same as when the handler succeeds.

If a middleware fails or panics instead, Laravel turns that into an error response too. One failing request never takes down the server.

Once the outermost middleware returns, the kernel runs any registered [`laravel.OnFinish`](context.md#finish-callbacks) callbacks and writes the response. The session has been saved by then, so a [streamed response](responses.md#streamed-responses) or a file starts sending only after that. Finally, the kernel runs the functions the handler registered with [`r.AfterResponse`](context.md#running-work-after-the-response), and logs the request with its status and duration.

<a name="shutting-down"></a>
## Shutting down

When the server receives `SIGTERM`, or you press Ctrl+C, it stops accepting new connections, closes open [event streams](responses.md#event-streams), and waits up to `SERVER_SHUTDOWN_TIMEOUT` (20 seconds by default) for requests, [ticks](tasks.md#ticks), and [background work](context.md#background-work) to finish before running ticks marked `RunOnShutdown`. To learn more, check out the deployment guide's section on [stopping gracefully](deployment.md#stopping-gracefully).

<a name="where-your-startup-code-goes"></a>
## Where your startup code goes

Packages take part in each step above through their `Register` method, which adds their routes, middleware, services, and commands, and can [check their setup](packages.md#checks-at-startup) when the application starts. Your application doesn't need a package of its own, because the options in `bootstrap/app.go` have the same hooks, such as `Configure`, `Register`, `Middleware`, and `Services`, and Laravel always applies them after every package. Put your application's own startup code there.

If you write a Laravel package that you want to publish and share with the community, you'll implement `Register` to read the package's settings from the environment, add its routes, middleware, and commands, and do anything else your application would do in `bootstrap/app.go`. The [package development guide](packages.md) shows you how.
