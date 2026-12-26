# Configuration

- [Introduction](#introduction)
- [Environment configuration](#environment-configuration)
    - [Determining the current environment](#determining-the-current-environment)
- [Configuration files](#config-files)
    - [Reading environment variables](#reading-environment-variables)
    - [Accessing configuration values](#accessing-configuration-values)
- [Your own configuration sections](#your-own-config-sections)
- [Debug mode](#debug-mode)
- [The base path](#the-base-path)
- [Configuration in tests](#configuration-in-tests)

<a name="introduction"></a>
## Introduction

Your application needs settings that differ between your machine and your servers, such as your database credentials, your mail server, and the keys for the services you call. Laravel reads most of these settings from environment variables, so you rarely need to write any configuration code.

When a setting needs more than a variable, like a second database connection, you update one of the configuration files in `src/config/`, or add one of your own. Every setting is a typed field, so a misspelled setting is a compile error instead of a silent mistake.

<a name="environment-configuration"></a>
## Environment configuration

It's often helpful to have different settings depending on where your application runs. For example, you may use the memory cache on your machine and Redis in production.

Laravel reads your environment variables from your application's `.env` file. A fresh application includes a `.env.example` file with the most common variables, and the installer copies it to `.env` for you. If you work with a team, keep `.env.example` up to date with placeholder values, so everyone can see which variables the application needs.

Variables set by your server or process manager take precedence over `.env`, so in production you may set them there instead.

> [!WARNING]
> Your `.env` file holds secrets like your encryption key and database password, so don't commit it to source control.

Wrap a value that contains spaces in double quotes. A value may refer to another variable as `${NAME}`. If a value contains a `$` (a password, for example), place it in single quotes to keep it as written:

```ini
APP_NAME="My Application"
MAIL_FROM_NAME="${APP_NAME} Support"
DATABASE_URL='postgres://app:s3cr$t@127.0.0.1/app'
```

<a name="determining-the-current-environment"></a>
### Determining the current environment

The `APP_ENV` variable names the environment your application runs in. Set it to `local` on your machine and `production` on your servers. When `APP_ENV` isn't set, your application runs as `production`.

Laravel is more careful in production. For example:

- Commands that can destroy data, like [`migrate`](migrations.md#running-migrations-in-production), ask you to confirm before they run.
- Laravel [only answers requests](middleware.md#trusting-hosts) for the host in your `APP_URL` and its subdomains.

You may also [run scheduled tasks](scheduling.md#additional-constraints) only in certain environments. Your tests always run in the `testing` environment.

You may check the environment anywhere in your application, including in a handler:

```rust
use laravel::config::app::Environment;

let environment = &laravel::config().app.env;

if environment.is_local() {
    // The environment is local...
}

if matches!(environment, Environment::Local | Environment::Staging) {
    // The environment is either local or staging...
}
```

<a name="config-files"></a>
## Configuration files

Environment variables cover most settings, but some need code (for example, an extra cache store or a second database connection). For those, write a configuration file in `src/config/`. Your application already includes configuration files for the database and CORS, so you may edit those too.

A configuration file is a function marked `#[config::section]` that receives the environment and returns one of the framework's sections. For example, to add a second database connection for a reporting database in `src/config/database.rs`, start from `Database::from_env(env)` and register the extra connection:

```rust
// src/config/database.rs
use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);

    database.add_connection(
        "reporting",
        ConnectionConfig::new(env.get::<String>("REPORTING_DATABASE_URL").unwrap_or_default()),
    );

    database
}
```

`Database::from_env` reads your default connection from `DB_CONNECTION`, `DATABASE_URL`, and `DB_MAX_CONNECTIONS`. The [database guide](database.md#configuration) covers connections in detail.

When you create a new configuration file (like `src/config/cache.rs`), add a `mod` line for it to `src/config/mod.rs`:

```rust
// src/config/mod.rs
mod cache;
```

<a name="reading-environment-variables"></a>
### Reading environment variables

A configuration file reads variables through its `Env` argument. The `get` method converts a variable into the type you ask for, such as a number, a `bool`, or a `Driver`. It returns `None` when the variable isn't set, so you may follow it with a default:

```rust
let lifetime: u64 = env.get("SESSION_LIFETIME").unwrap_or(120);
let domain: Option<String> = env.get("SESSION_DOMAIN");
```

<a name="required-variables"></a>
Read a variable your application can't run without (like an API key) with `require` instead:

```rust
let stripe_key: String = env.require("STRIPE_KEY");
```

When a required variable is missing, or a variable has a value that doesn't make sense (`APP_DEBUG=maybe`, for example), your application refuses to start and lists every problem:

```text
the environment is invalid:
  - `APP_DEBUG` is set to `maybe`, which is invalid: provided string was not `true` or `false`
  - `STRIPE_KEY` is required, but isn't set
```

<a name="accessing-configuration-values"></a>
### Accessing configuration values

You may read your configuration anywhere in your application (in a handler, middleware, or a console command) by calling `laravel::config()`. Each part of the framework has its own section (`app`, `session`, `mail`, and so on), and each setting is a field on it:

```rust
use laravel::prelude::*;

pub async fn show() -> String {
    let config = laravel::config();

    format!("Welcome to {}", config.app.name)
}
```

Settings you add for your own application, like your Stripe keys, live in [sections of your own](#your-own-config-sections). You read those by their type, as `Section<Stripe>` in a handler or `laravel::config().section::<Stripe>()` elsewhere. The framework's sections work this way too, so `Section<App>` gives a handler the `app` section.

[Service providers](packages.md#service-providers), which packages use to plug into your application, are the exception. They run while your application is starting up, before `laravel::config()` is available, so they read configuration from the `app` they receive instead. The configuration is complete by then, so a provider may use it to decide what to register, such as a route you only want on your machine:

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

pub struct MailPreviewServiceProvider;

impl ServiceProvider for MailPreviewServiceProvider {
    fn register(&self, app: &mut Registrar) {
        if app.config().app.env.is_local() {
            app.routing().web(|route| {
                route.get("/mail-preview", mail_preview::show);
            });
        }
    }
}
```

<a name="your-own-config-sections"></a>
## Your own configuration sections

When your application calls a third-party service like Stripe, it needs the service's key, and perhaps settings of its own (for example, how long to wait for a response). Give those settings a section of your own: a struct that derives `Section`, with each field naming the environment variable it reads.

Your application's `src/config/services.rs` starts with a section for Sentry, as an example of how to define one. It's a convenient home for the credentials of the services your application calls, but you don't have to use it. To add Stripe, add a section next to Sentry's:

```rust
// src/config/services.rs
use laravel::config::Section;
use laravel::time::ExactDuration;

#[derive(Clone, Section)]
pub struct Stripe {
    /// Stripe's secret key.
    #[env("STRIPE_KEY", required)]
    pub key: String,

    /// The account to send payouts to, if any.
    #[env("STRIPE_ACCOUNT")]
    pub account: Option<String>,

    /// How long to wait for Stripe before giving up.
    #[env("STRIPE_TIMEOUT", seconds, default = 10)]
    pub timeout: ExactDuration,
}
```

You don't need to register the section. Laravel reads it from the environment when your application starts, and since `STRIPE_KEY` is [required](#required-variables), your application won't start without it.

The `timeout` field shows how a section reads a length of time. Environment variables hold plain text, so `seconds` says that `STRIPE_TIMEOUT=30` means 30 seconds. Without the variable, the timeout is 10 seconds, from `default = 10`. Either way, the field holds an [`ExactDuration`](time.md#lengths-of-time) that you may pass straight to the [HTTP client](http-client.md), as the handler below does.

Each field's `#[env(..)]` takes the variable's name, followed by any of these options:

| Option | Means | Example |
| --- | --- | --- |
| `required` | The application won't start without the variable | `#[env("STRIPE_KEY", required)]` |
| `default = ..` | The value to use when the variable isn't set | `#[env("STRIPE_REGION", default = "us")]` gives `"us"` |
| `seconds`, `minutes` | The variable is a whole number of seconds or minutes | `#[env("STRIPE_TIMEOUT", seconds)]` reads `STRIPE_TIMEOUT=30` as 30 seconds |
| `separator = ","` | The variable is a list, split on the separator, for a `Vec<String>` field | `#[env("ADMIN_ROLES", separator = ",")]` reads `ADMIN_ROLES=admin,editor` as `["admin", "editor"]` |

To use your section in a handler, accept it as a `Section` argument:

```rust
use laravel::config::Section;
use laravel::http::client;
use laravel::prelude::*;

use crate::config::services::Stripe;

pub async fn store(stripe: Section<Stripe>) -> laravel::Result<Redirect> {
    client::post("https://api.stripe.com/v1/payment_intents")
        .token(&stripe.key)
        .timeout(stripe.timeout)
        .form([("amount", "2000"), ("currency", "usd")])
        .ensure_successful()
        .await?;

    Ok(Redirect::back())
}
```

Elsewhere, like in a job or a console command, read it from the configuration with `section`:

```rust
let key = &laravel::config().section::<Stripe>().key;
```

<a name="debug-mode"></a>
## Debug mode

`APP_DEBUG` controls how much the user sees when something goes wrong. With debug mode on, server errors render a detailed page with the error, its causes, the route, and the request. Debug mode also picks up changes to your views without a restart. Your application's `.env.example` turns debug mode on for local development.

> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. Debug pages can show your users sensitive details about your application.

<a name="the-base-path"></a>
## The base path

Your application keeps its files in the `public`, `storage`, and `resources` directories. To build a path to one of them, use the `app` section's helpers:

```rust
let app = &laravel::config().app;

let invoice = app.storage_path("app/invoices/1234.pdf");
let logo = app.public_path("images/logo.svg");
```

Laravel looks for these directories in the directory your application starts from. If a process manager starts your application from somewhere else, set `APP_BASE_PATH` in the process manager's environment:

```ini
APP_BASE_PATH=/srv/my-app
```

Setting `APP_BASE_PATH` in `.env` doesn't work, because Laravel reads `.env` from the directory your application starts from. You may instead start your application from its own directory, such as with systemd's `WorkingDirectory=` or a container's `WORKDIR`.

<a name="configuration-in-tests"></a>
## Configuration in tests

Each test gets a configuration of its own, so changing a setting in one test never affects another. Tests read your `.env` file (or `.env.testing` when present) and apply the overrides in `src/testing.rs`. The [testing guide](testing.md#configuring-your-tests) lists the overrides new applications start with.

To change a variable for one test, write a function in your test file that builds the application with `with_env`, then name it in the test's attribute:

```rust
use laravel::testing::prelude::*;

fn short_sessions() -> Application {
    app::testing::configure().with_env("SESSION_LIFETIME", "5").create()
}

#[laravel::test(app = short_sessions)]
async fn sessions_expire_after_five_minutes(app: Application) {
    assert_eq!(app.config().session.lifetime, 5.minutes());
}
```

`with_env` changes only the variable you name. Every other setting keeps its value from `.env` and `src/testing.rs`.
