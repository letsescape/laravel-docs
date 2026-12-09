# Request Lifecycle

- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Creating the application](#creating-the-application)
    - [Booting](#booting)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Where your startup code goes](#focus-on-service-providers)

<a name="introduction"></a>
## Introduction

You feel more confident with a tool when you understand how it works. This guide gives you a high-level tour of a Laravel application: how it starts, what happens to a request on its way to your handler, and how the response gets back to the browser. Along the way, you'll see where to register services, add middleware, and handle errors. If some of the terms are new, don't worry. Each one links to the guide that covers it, and a rough picture of the whole is enough to start.

<a name="starting-up"></a>
## Starting up

<a name="creating-the-application"></a>
### Creating the application

You describe your application in `src/app.rs`, where the `configure` function calls `Application::configure()`. The builder collects your providers, routes, middleware, and other settings, but nothing runs yet. The `main` function in `src/main.rs` calls `run` on the builder:

```rust
use std::process::ExitCode;

fn main() -> ExitCode {
    app::configure().run()
}
```

Your tests build the same application through `app::testing::create` in `src/testing.rs`.

Whether your application is serving requests or running a test, Laravel puts it together in this order:

1. **Configuration.** Laravel reads your environment variables and `.env` file. [Service providers](packages.md#service-providers) set their defaults, then your [configuration files](configuration.md#config-files) run, so your values override a package's.
2. **Providers register.** Each package's provider registers its services and adds its routes, middleware, commands, and other definitions.
3. **Your application registers.** Laravel finds your [`#[singleton]` and `#[bind]` services](container.md#service-functions), listeners, and commands. Then your `with_services`, `with_routing`, `with_middleware`, and other callbacks in `src/app.rs` run, after every provider.
4. **Laravel checks the result.** A mistake such as an invalid environment variable, two routes that conflict, or a task scheduled for a command that doesn't exist stops the application.

<a name="booting"></a>
### Booting

Next, the application boots. Every provider's `boot` method runs, followed by the `booted` callbacks in `src/app.rs`. The application boots once, before it serves its first request or runs a command, and every request and command after that shares its [services](container.md#services-are-shared). If a boot hook returns an error, the application stops before it handles anything.

Booting doesn't build your services. Laravel builds each one the first time something asks for it, such as a handler's `Inject<T>` argument, and shares it from then on.

Once the application boots, `run` serves it, on `127.0.0.1:8000` by default. When you name a [console command](console.md), such as `laravel route:list`, `run` runs that command instead, with the same configuration and services.

<a name="handling-a-request"></a>
## Handling a request

<a name="the-kernel"></a>
### The kernel

Every request first enters Laravel's HTTP kernel. To the server, the kernel is your whole application: it receives a request and returns a response. The kernel removes forwarded headers unless the request came through a [trusted proxy](middleware.md#trusting-proxies). It gives the request a [request ID](logging.md#request-ids) for your logs, and a [context](context.md), which helpers such as `laravel::config()` and `laravel::url::route` read.

<a name="global-middleware-and-routing"></a>
### Global middleware and routing

Next, the request passes through the global [middleware](middleware.md), which run on every request. They reject hosts your application doesn't serve, answer CORS requests, and trim the strings in form input. They run before routing, so [method spoofing](routing.md#form-method-spoofing) can turn an HTML form's `POST` into the `PUT` or `DELETE` your route expects.

Then the router finds the route that matches the request. If no route matches, Laravel serves the matching file from `public/`. If no file matches either, your fallback route handles the request, or the response is a `404`.

<a name="the-route"></a>
### The route

The matched route runs its middleware, then its handler:

1. **The route file's middleware group.** Routes in `src/routes/web.rs` run the middleware in the `web` [middleware group](middleware.md#laravels-default-middleware), which decrypt cookies, start the session, and check the CSRF token. Your application also adds `HandleInertiaRequests` to the `web` group, which shares data with your Inertia pages. Routes in `src/routes/api.rs` run the `api` middleware group instead, which has no middleware until you add some, so API routes have no session or cookies.
2. **The route's own middleware.** These are the [middleware you assign](middleware.md#assigning-middleware-to-routes) to the route or to a route group that contains it, such as `Authenticate`.
3. **The handler.** It does your application's work and returns a response.

<a name="sending-the-response"></a>
### Sending the response

The response travels back out through the route's middleware in reverse order, so each one may inspect or change it. When a handler returns an error or panics, Laravel [renders the error](errors.md) as a response first. The route's middleware then see an ordinary response, such as a `404` or `500` page, the same as when the handler succeeds.

If a middleware fails or panics instead, the kernel turns that into an error response too. One failing request never takes down the server. Finally, the kernel logs the request with its status and duration and sends the response.

<a name="focus-on-service-providers"></a>
## Where your startup code goes

Packages take part in each step above through a service provider, which adds their services, routes, middleware, and commands, and can check its setup when the application boots. Your application doesn't need a provider of its own, because `src/app.rs` has the same hooks, such as `with_services` and `booted`, and they always run after every package's provider. Put your application's own startup code there.

If you write a Laravel Rust package that you want to publish and share with the community, you'll use a service provider to set its configuration defaults, add its routes, middleware, and commands, and do anything else your application would do in `src/app.rs`. The [package development guide](packages.md#service-providers) shows you how, and lists each builder with its `src/app.rs` counterpart.
