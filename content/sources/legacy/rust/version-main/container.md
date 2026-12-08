# Service Container

- [Introduction](#introduction)
- [Registering services](#registering-services)
    - [Registering services in `src/app.rs`](#registering-services-in-app)
    - [Service functions](#service-functions)
    - [Depending on other services](#depending-on-other-services)
    - [Services built from their fields](#services-built-from-their-fields)
    - [Trait contracts](#trait-contracts)
    - [Replacing a service](#replacing-a-service)
- [Using services](#using-services)
    - [In handlers](#in-handlers)
    - [Anywhere else](#anywhere-else)
    - [When the application boots](#when-the-application-boots)
- [Services are shared](#services-are-shared)
    - [Changing a service's state](#changing-a-services-state)
    - [Locks and `.await`](#locks-and-await)
- [When something goes wrong](#when-something-goes-wrong)
- [Swapping services in tests](#swapping-services-in-tests)

<a name="introduction"></a>
## Introduction

Most applications talk to something outside themselves, such as a payment provider. The client for that provider needs an API key from your configuration, and every request should share one client instead of building its own. The service container holds values like this. You register a service once, Laravel builds it the first time something needs it, and every handler that asks for it by type gets the same instance.

A handler that takes `Inject<Stripe>` doesn't need to know where the API key comes from or how the client is built. In tests, you may [swap the service](#swapping-services-in-tests) for a fake without changing the handler.

Laravel registers its own services, such as the database, the cache, and the mailer, and you reach them through helpers such as `laravel::mail::to(..)`. You'll use the container for the services your application adds.

<a name="registering-services"></a>
## Registering services

<a name="registering-services-in-app"></a>
### Registering services in `src/app.rs`

Say your application charges cards through Stripe. The client needs your Stripe key, which a [config section](configuration.md#your-own-config-sections) reads from the environment. This file defines the client and its config section:

```rust
// src/services/stripe.rs
use laravel::config::Section;
use laravel::http::client;

#[derive(Clone, Section)]
pub struct StripeConfig {
    #[env("STRIPE_KEY", required)]
    pub key: String,
}

pub struct Stripe {
    key: String,
}

impl Stripe {
    pub fn new(key: &str) -> Self {
        Self { key: key.to_owned() }
    }

    pub async fn charge(&self, cents: u64) -> laravel::Result<()> {
        client::post("https://api.stripe.com/v1/payment_intents")
            .token(&self.key)
            .form([("amount", cents.to_string()), ("currency", "usd".to_owned())])
            .await?;

        Ok(())
    }
}
```

Register the service in `src/app.rs` with `with_services`. `singleton` registers an async factory that runs the first time something asks for the service:

```rust
// src/app.rs
use laravel::Application;
use laravel::foundation::ApplicationBuilder;

use crate::services::stripe::{Stripe, StripeConfig};

pub fn configure() -> ApplicationBuilder {
    Application::configure().with_services(|app| {
        app.singleton(async |app| {
            let key = &app.config().section::<StripeConfig>().key;

            Ok(Stripe::new(key))
        });
    })
}
```

Any handler can now take an `Inject<Stripe>`. The factory receives the container, which holds the application's final configuration, and returns a `laravel::Result`, so you may use `?`. If it fails, the code that asked gets the error, and the next request runs the factory again, so a client that couldn't connect during a brief outage recovers on its own.

To depend on another service, resolve it from the container, as in `app.resolve::<Stripe>().await?`. `instance` registers a value that's already built, such as `app.instance(Stripe::new("sk_test_..."))`, and `bind` registers a factory that builds the service anew each time something asks for it.

Register the service itself, such as `Stripe`, rather than an `Arc<Stripe>`. The container already shares one instance, and `Inject<Stripe>` looks for it under `Stripe`. Keep `Arc<T>` for the fields of services that [depend on other services](#depending-on-other-services).

<a name="service-functions"></a>
### Service functions

As your application adds services, `src/app.rs` grows with a factory for each one. A service function keeps the factory next to the service instead. Mark an async function with `#[singleton]`, and it becomes the factory of the service it returns. The function takes what the service needs as arguments, the same way a handler does: config sections as `Section<T>`, and other services as `Inject<T>`.

This function in `src/services/stripe.rs` replaces the `singleton` call above:

```rust
// src/services/stripe.rs
use laravel::container::singleton;

#[singleton]
async fn stripe(config: Section<StripeConfig>) -> laravel::Result<Stripe> {
    Ok(Stripe::new(&config.key))
}
```

Laravel finds every service function in your application, so you don't add anything to `src/app.rs`. Declare the module with `mod`, such as `pub mod services;` in `src/lib.rs`, or Rust won't compile it and Laravel won't find the function.

<a name="depending-on-other-services"></a>
### Depending on other services

Services often need other services. A checkout, for example, needs Stripe to take payments. Take the other service as an `Inject<T>` argument and keep it in an `Arc<T>` field. `.into()` converts one to the other:

```rust
// src/services/checkout.rs
use std::sync::Arc;

use laravel::container::{Inject, singleton};

use crate::services::stripe::Stripe;

pub struct Checkout {
    stripe: Arc<Stripe>,
}

impl Checkout {
    pub async fn pay(&self, cents: u64) -> laravel::Result<()> {
        self.stripe.charge(cents).await
    }
}

#[singleton]
async fn checkout(stripe: Inject<Stripe>) -> laravel::Result<Checkout> {
    Ok(Checkout { stripe: stripe.into() })
}
```

`Checkout` shares the same `Stripe` as every handler that takes `Inject<Stripe>`. A dependency registered as a [trait contract](#trait-contracts) works the same way, in an `Arc<dyn Billing>` field.

Sometimes a factory doesn't know which services it needs until it runs, such as when only some configurations turn on a fraud check. Take a `Container` argument as well, and call `container.resolve::<T>().await?` for each service you need. It returns the service as an `Arc<T>`, ready to keep in a field, and a service that's never resolved is never built.

<a name="services-built-from-their-fields"></a>
### Services built from their fields

When a service only holds other services and config, you may skip the function. Derive `Service`, and the container builds the struct from its fields. It resolves each `Arc<T>` field as a service and reads each `Section<T>` field from your configuration:

```rust
// src/services/checkout.rs
use std::sync::Arc;
use std::sync::atomic::AtomicU64;

use laravel::container::Service;

use crate::services::stripe::Stripe;

#[derive(Service)]
pub struct Checkout {
    stripe: Arc<Stripe>,
    #[service(default)]
    orders: AtomicU64,
}
```

A field marked `#[service(default)]` starts from its type's `Default`, which suits state the service [changes as it's used](#changing-a-services-state), such as this order count. Laravel finds derived services the same way it finds service functions.

Services are singletons by default: the container builds one and shares it. To build a fresh service each time something asks for it, such as a report that collects its own rows, add `#[service(transient)]` to the struct. A transient service is built in the request that asks for it, so it may read the request's [context](context.md) and URL. A singleton serves every request, so its factory runs in a context of its own and can't see any one request.

<a name="trait-contracts"></a>
### Trait contracts

When you'd like code to use a service without naming its implementation, register the service under a trait contract. Code that uses it asks for `Inject<dyn Billing>`, so moving from Stripe to Paddle changes one registration and no handlers.

Rust can't call `async fn` trait methods through `dyn Trait`, so add the `async-trait` crate to your `Cargo.toml` and put `#[async_trait]` on the trait and on each implementation:

```toml
[dependencies]
async-trait = "0.1"
```

Define the trait, and implement it for `Stripe`:

```rust
// src/services/billing.rs
use async_trait::async_trait;

use crate::services::stripe::Stripe;

#[async_trait]
pub trait Billing: Send + Sync {
    async fn charge(&self, cents: u64) -> laravel::Result<()>;
}

#[async_trait]
impl Billing for Stripe {
    async fn charge(&self, cents: u64) -> laravel::Result<()> {
        Stripe::charge(self, cents).await
    }
}
```

Then name the contract with `as` on Stripe's service function. `Inject<Stripe>` and `Inject<dyn Billing>` now share the same instance:

```rust
// src/services/stripe.rs
use laravel::config::Section;
use laravel::container::singleton;

use crate::services::billing::Billing;

#[singleton(as = dyn Billing)]
async fn stripe(config: Section<StripeConfig>) -> laravel::Result<Stripe> {
    Ok(Stripe::new(&config.key))
}
```

A derived service takes the same option, as `#[service(as = dyn Billing)]`. In `src/app.rs`, use `singleton_as` or `instance_as` with a value cast to `Arc<dyn Billing>`. Registering `Stripe` alone doesn't register the contract, because the container never binds a struct's traits on its own.

<a name="replacing-a-service"></a>
### Replacing a service

Registering the same type again replaces the earlier registration. Packages register their services first, then Laravel registers your service functions and derived services, and then your `with_services` callbacks run. So when a package registers a service, such as a `Stripe` client from a billing package, your application can replace it with its own:

```rust
// src/app.rs
Application::configure().with_services(|app| {
    app.instance(Stripe::new("sk_test_..."));
})
```

Give each type one service function or derived service. If two register the same type, the application doesn't start, and the startup error lists each conflict.

<a name="using-services"></a>
## Using services

<a name="in-handlers"></a>
### In handlers

Handlers take an `Inject<T>` argument, which dereferences to the service:

```rust
use laravel::prelude::*;

use crate::services::stripe::Stripe;

pub async fn store(stripe: Inject<Stripe>) -> laravel::Result<Redirect> {
    stripe.charge(2_000).await?;

    Ok(Redirect::back())
}
```

[Middleware functions](middleware.md#middleware-arguments), [jobs](queues.md), [listeners](events.md), and [console commands](console.md) take services as `Inject<T>` arguments the same way.

<a name="anywhere-else"></a>
### Anywhere else

Code without handler arguments, such as a scheduled task or the closure given to [`once`](context.md#memoizing-with-once), can call `laravel::resolve`. Resolving may build the service, so `.await` it:

```rust
use crate::services::stripe::Stripe;

pub async fn charge_monthly_fee() -> laravel::Result<()> {
    let stripe = laravel::resolve::<Stripe>().await?;

    stripe.charge(1_000).await
}
```

`laravel::resolve` works anywhere your application runs: in requests, commands, jobs, boot hooks, and [`Application::scope`](context.md#working-outside-a-request).

<a name="when-the-application-boots"></a>
### When the application boots

Laravel builds each service the first time something uses it, not when the application boots. If a factory fails, such as when its server is down, the first request that needs the service fails. To build a service at boot instead, resolve it in a `booted` callback in `src/app.rs`. The callback runs once, after every package's provider boots, and an error from it stops the application from booting:

```rust
// src/app.rs
use laravel::Application;

use crate::services::stripe::Stripe;

Application::configure().booted(async |app| {
    app.resolve::<Stripe>().await?;

    Ok(())
})
```

<a name="services-are-shared"></a>
## Services are shared

A singleton is shared by every request, and requests run on many threads at once. `Inject<T>` gives you a shared reference, so you can read a service's fields but not assign them. Pass the current user and other per-request values to a service's methods instead of storing them in its fields.

<a name="changing-a-services-state"></a>
### Changing a service's state

When a service needs state that changes, give it fields you can change through a shared reference. Use an atomic for a number, and put anything else behind a `Mutex`:

```rust
// src/services/visits.rs
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};

use laravel::container::Service;

#[derive(Service)]
pub struct Visits {
    #[service(default)]
    count: AtomicU64,
    #[service(default)]
    pub recent: Mutex<Vec<String>>,
}

impl Visits {
    pub fn record(&self, path: &str) {
        self.count.fetch_add(1, Ordering::Relaxed);

        self.recent.lock().unwrap().push(path.to_owned());
    }
}
```

`record` takes `&self`, not `&mut self`, so any request can call it. Database pools and HTTP clients already handle concurrent use, so services that hold them need nothing extra.

<a name="locks-and-await"></a>
### Locks and `.await`

Release a `Mutex` lock before you `.await`. A handler that holds the standard library's lock across an `.await` doesn't compile, and the error points at the route that registers it: "this function can't handle requests". If you see that error, add [`#[laravel::routing::debug_handler]`](handlers.md#when-a-function-cant-handle-requests) to the handler, and the compiler names the lock and the `.await` it's held across. To fix it, move the lock into a block of its own:

```rust
use laravel::http::client;
use laravel::prelude::*;

use crate::services::visits::Visits;

pub async fn show(visits: Inject<Visits>, request: Request) -> laravel::Result<Redirect> {
    {
        let mut recent = visits.recent.lock().unwrap();
        recent.push(request.path().to_owned());
    } // The lock is released here, before anything is awaited.

    client::post("https://analytics.example.com/visits")
        .json(json!({ "path": request.path() }))
        .await?;

    Ok(Redirect::back())
}
```

If you need to `.await` while you hold the lock, use an async lock such as `tokio::sync::Mutex` instead.

<a name="when-something-goes-wrong"></a>
## When something goes wrong

When the container can't build a service, its error says why:

- **A service is missing.** "there's no `Database` service, which `Orders` needs: register it with a `#[singleton]` function, `app.singleton(..)` or `app.instance(..)`". Check that the module holding the service is declared in `src/lib.rs`.
- **Services depend on each other in a cycle.** "`A` depends on itself: A → B → A".
- **A factory fails or panics.** The error names the service, and keeps the factory's own error and [status](errors.md#errors-with-their-own-status).

For an `Inject<T>` argument, the request responds with a server error, and Laravel [reports](errors.md#reporting-errors) the error. `laravel::resolve` returns the error, and a boot hook that fails stops the application from booting.

<a name="swapping-services-in-tests"></a>
## Swapping services in tests

In a test, you'll often want a fake in place of a real service, such as a billing service that records charges instead of making them. `swap` registers a fake in place of the application's service and returns a handle for your assertions. For a [trait contract](#trait-contracts), keep your own handle to the fake and swap it in with `swap_as`. [Swapping services](testing.md#swapping-services) shows both.

Everything that resolves the service from then on receives the fake, so swap a service before the requests that use it.
