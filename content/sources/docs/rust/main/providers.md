# Service Providers

- [Introduction](#introduction)
- [Writing service providers](#writing-service-providers)
    - [The config method](#the-config-method)
    - [The register method](#the-register-method)
    - [The boot method](#the-boot-method)
- [Registering providers](#registering-providers)
- [Your application doesn't need one](#your-application-doesnt-need-one)

<a name="introduction"></a>
## Introduction

When you install a package, such as a Stripe billing integration or an admin panel, it needs a way to add its configuration, services, routes, and views to your application. A service provider does that. A package ships one provider, and your application installs everything the package offers by adding that provider in `src/app.rs`.

If you're building an application, you don't need a provider of your own, because `src/app.rs` has a builder callback for everything a provider can do. You'll write providers when you build a [package](packages.md), or when you'd like to keep one area of a large application, such as billing, in one place.

<a name="writing-service-providers"></a>
## Writing service providers

A service provider is a type that implements the `ServiceProvider` trait. The trait has three methods, `config`, `register`, and `boot`, and each has a default, so you implement only the ones you need. When the application is created, every provider's `config` runs, then every provider's `register`. When the application boots, every provider's `boot` runs.

This provider, from a billing package, reads the package's config section, registers the package's services and listeners, and adds a webhook route when the config turns webhooks on:

```rust
use laravel::config::{Config, Env, Section};
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;
use laravel::prelude::*;

#[derive(Clone, Section)]
pub struct BillingConfig {
    #[env("STRIPE_KEY", required)]
    pub key: String,

    #[env("STRIPE_WEBHOOKS", default = true)]
    pub webhooks: bool,
}

pub struct BillingServiceProvider;

impl ServiceProvider for BillingServiceProvider {
    fn config(&self, config: &mut Config, env: &Env) {
        config.discover(env!("CARGO_CRATE_NAME"), env);
    }

    fn register(&self, app: &mut Registrar) {
        app.discover(env!("CARGO_CRATE_NAME"));

        if app.config().section::<BillingConfig>().webhooks {
            app.routing().api(|route| {
                route.post("/stripe/webhook", webhook);
            });
        }
    }
}

async fn webhook() -> StatusCode {
    StatusCode::OK
}
```

<a name="the-config-method"></a>
### The config method

The `config` method sets the defaults of the provider's config sections, usually from environment variables. A package that [derives its sections](configuration.md#your-own-config-sections) sets them all with `config.discover(env!("CARGO_CRATE_NAME"), env)`, as above. Your application's config files run after every provider's `config`, so they can change any value a package sets.

<a name="the-register-method"></a>
### The register method

The `register` method declares the package's [services](container.md) and adds its routes, middleware, views, and everything else the package brings. The configuration is final by the time `register` runs, so you may read `app.config()` to decide what to register, as the webhook route above does.

`app.discover(env!("CARGO_CRATE_NAME"))` registers the package's [service functions](container.md#service-functions), derived services, `#[listener]` functions, commands, and scheduled tasks, the same way Laravel discovers your application's. You may also register services one at a time with [`instance` and `singleton`](container.md#registering-services-in-app).

The `Registrar` can't resolve services, because Laravel hasn't built any yet. It builds each service the first time something uses it. When one of your services needs another, resolve the other one in the service's factory.

<a name="routes-commands-and-the-rest"></a>
#### Routes, commands, and the rest

The `Registrar` has a builder for each part of the application. Each builder works like the matching callback in `src/app.rs`, and the linked guide shows how to use it:

| Builder | Registers |
| --- | --- |
| `routing()` | [Routes](routing.md) in the `web` or `api` group, or in neither with `routes`, and embedded [assets](packages.md#assets) |
| `middleware()` | Global [middleware](middleware.md), or middleware for the `web` and `api` groups |
| `views()` | [View](views.md) namespaces, engines, and shared data |
| `events()` | [Event listeners](events.md) |
| `commands()` | [Console commands](console.md#writing-commands) |
| `schedule()` | [Scheduled tasks](scheduling.md) |
| `ticks()` | [Ticks](tasks.md#ticks), which repeat while the server runs |
| `exceptions()` | How the package's errors are [reported and rendered](errors.md#customizing-the-error-handler) |
| `logging()` | [`tracing` layers](logging.md#sending-logs-elsewhere), such as one for an error tracker |
| `head()` | Tags for the page's [`<head>`](head.md) |
| `sessions()`, `cache()`, `mail()`, `queue()`, `features()` | Drivers, such as a [session store](session.md#session-stores-of-your-own) or a [cache store](cache.md#custom-drivers) |
| `migrations()` | The package's [migrations](migrations.md) |

For example, a billing package may sync invoices from Stripe every morning and render its own views. `discover` already registers the `billing:sync-invoices` command, so `register` only schedules it and adds the views:

```rust
use laravel::console::command;
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

/// Sync the latest invoices from Stripe.
#[command("billing:sync-invoices")]
pub async fn sync_invoices() -> laravel::Result<()> {
    // Fetch the invoices...

    Ok(())
}

pub struct BillingServiceProvider;

impl ServiceProvider for BillingServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.discover(env!("CARGO_CRATE_NAME"));

        app.schedule().command("billing:sync-invoices").daily_at("08:00");
        app.views().namespace("billing", laravel::embed!("resources/views"));
    }
}
```

`laravel::embed!` compiles the package's views into the binary, so a deployed application doesn't need the package's source files. Embed assets the same way.

<a name="the-boot-method"></a>
### The boot method

Some packages can't run with a bad setting, and it's better to find out when the application starts than on the first request. The async `boot` method runs once, after every provider has registered and before the application serves its first request or runs a command. It receives the `Container`, so it may resolve services and check them. If `boot` returns an error, the application doesn't start:

```rust
use laravel::container::Container;
use laravel::foundation::ServiceProvider;

pub struct BillingServiceProvider;

impl ServiceProvider for BillingServiceProvider {
    async fn boot(&self, app: &Container) -> laravel::Result<()> {
        let config = app.config().section::<BillingConfig>();

        if !config.key.starts_with("sk_") {
            laravel::abort!(500, "STRIPE_KEY must be a secret key, which starts with `sk_`");
        }

        Ok(())
    }
}
```

Use `boot` only for checks like this one. Routes, views, and everything else a package adds belong in `register`. Services are shared once they're built, so set a service up in its factory instead of changing it in `boot`.

<a name="registering-providers"></a>
## Registering providers

Register providers in `src/app.rs` with `with_providers`:

```rust
use laravel::Application;
use laravel::foundation::ApplicationBuilder;

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_providers(|providers| {
            providers.add(example_package::InspireServiceProvider);
            providers.add(crate::billing::BillingServiceProvider);
        })
}
```

Providers run in the order you add them. When two providers register the same service, the later one wins, so add packages first and your own providers after them. Your application's callbacks in `src/app.rs` run after every provider, wherever `with_providers` appears in the builder, so your application can change or replace anything a package registers.

<a name="your-application-doesnt-need-one"></a>
## Your application doesn't need one

Providers are for packages. Your application registers its own services, routes, and boot code in `src/app.rs`, where each provider method and `Registrar` builder has a matching callback on the application builder:

| Provider | In `src/app.rs` |
| --- | --- |
| `config` | `with_config` |
| `register` | `with_services` |
| `boot` | `booted` |
| `app.routing()` | `with_routing` |
| `app.middleware()` | `with_middleware` |
| `app.views()` | `with_views` |
| `app.events()` | `with_events` |
| `app.commands()` | `with_commands` |
| `app.schedule()` | `with_schedule` |
| `app.ticks()` | `with_ticks` |
| `app.exceptions()` | `with_exceptions` |
| `app.logging()` | `with_logging` |
| `app.head()` | `with_head` |
| `app.migrations()` | `with_migrations` |

Drivers for sessions, the cache, mail, queues, and feature flags have no callback of their own. Register them in `with_services`, such as with `app.cache().extend(..)`. Providers can't register [authentication guards](authentication.md#registering-a-guard). Only your application registers them, with `with_auth`.

When `src/app.rs` grows large, you may move one area of your application into a provider of its own, such as a `BillingServiceProvider` in `src/billing.rs`. Call the matching `Registrar` builders in its `register` method, read `app.config()` where the callbacks took a config argument, and add the provider with `with_providers`.

[Package development](packages.md) builds a complete provider, with configuration, services, routes, middleware, embedded views, and tests.
