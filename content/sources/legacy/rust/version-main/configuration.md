# Configuration

- [Introduction](#introduction)
- [Environment configuration](#environment-configuration)
    - [Determining the current environment](#determining-the-current-environment)
- [Accessing configuration values](#accessing-configuration-values)
- [Config files](#config-files)
    - [Reading environment variables](#reading-environment-variables)
- [Your own config sections](#your-own-config-sections)
- [The built-in sections](#the-built-in-sections)
- [Debug mode](#debug-mode)
- [The base path](#the-base-path)
- [Configuration in tests](#configuration-in-tests)

<a name="introduction"></a>
## Introduction

Laravel keeps all of your application's configuration in one typed value, `laravel::config::Config`. It has a section for each part of the framework, such as `app`, `session`, `cache`, and `database`, and room for sections of your own, such as the keys for the services your application calls. Every setting is a field, so a misspelled setting doesn't compile.

Most settings come from environment variables. When a setting needs code, such as a second database connection, you write a config file in `src/config/`. Config files are Rust functions, so they may use the same types and functions as the rest of your application.

<a name="environment-configuration"></a>
## Environment configuration

It's often helpful to have different settings depending on where your application runs. For example, you may use the memory cache on your machine and Redis in production.

Laravel reads your process's environment variables, along with the `.env` file in the directory your application starts from. Variables already set in the process, such as by your server, take precedence over `.env`. A fresh application includes a `.env.example` file with the most common variables, which you copy to `.env` when you set up the application. If you work with a team, keep `.env.example` up to date with placeholder values, so everyone can see which variables the application needs.

> [!WARNING]
> Don't commit your `.env` file to source control. Each developer and server needs its own, and it holds secrets such as your encryption key.

Wrap a value that contains spaces in double quotes. A value may use another variable as `${NAME}`, so put a value that contains a `$`, such as a password, in single quotes to keep it as written:

```ini
APP_NAME="My Application"
MAIL_FROM_NAME="${APP_NAME} Support"
DATABASE_URL='postgres://app:s3cr$t@127.0.0.1/app'
```

<a name="determining-the-current-environment"></a>
### Determining the current environment

The `APP_ENV` variable names the environment your application runs in. You may read it anywhere in your application, such as in a handler, as an `Environment` from `config.app.env`:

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

When `APP_ENV` isn't set, the environment is `Environment::Production`. A name other than `local`, `testing`, `staging`, or `production` becomes `Environment::Other(name)`.

<a name="accessing-configuration-values"></a>
## Accessing configuration values

`laravel::config()` returns the configuration anywhere in your application, such as in a handler, middleware, or a console command. Each setting is a field:

```rust
use laravel::prelude::*;

pub async fn show() -> String {
    let config = laravel::config();

    format!("Welcome to {}", config.app.name)
}
```

[Service providers](providers.md) run before the application is ready, so they read configuration through `app.config()` instead.

<a name="config-files"></a>
## Config files

Environment variables cover most settings, but some need code, such as an extra cache store or a second database connection. For those, write a config file: a function in `src/config/` marked `#[config::section]` that takes the environment and returns one of the framework's sections. The skeleton's `src/config/` already holds config files for the cache, the database, mail, and more, so you may edit those too.

For example, this config file stores sessions in files instead of cookies, unless `SESSION_DRIVER` is set:

```rust
// src/config/session.rs
use laravel::config::session::{Driver, Session};
use laravel::config::{self, Env};

#[config::section]
fn session(env: &Env) -> Session {
    Session {
        driver: env.get("SESSION_DRIVER").unwrap_or(Driver::File),
        ..Session::from_env(env)
    }
}
```

The `..Session::from_env(env)` at the end fills in every other field from the environment and its defaults. Declare the file as a module in `src/config/mod.rs`, next to the skeleton's config files, or Rust won't compile it:

```rust
// src/config/mod.rs
mod session;
```

Laravel finds every `#[config::section]` function in your application, so you don't register them. Config files run after [service providers](providers.md) set their defaults, so your values win.

For a small change, you may call `with_config` in `src/app.rs` instead. Its callbacks run after your config files:

```rust
// src/app.rs
use laravel::Application;
use laravel::foundation::ApplicationBuilder;
use laravel::time::ToSpan;

pub fn configure() -> ApplicationBuilder {
    Application::configure().with_config(|config, _env| {
        config.session.lifetime = 5.minutes().into();
    })
}
```

<a name="reading-environment-variables"></a>
### Reading environment variables

A config file reads the environment through its `Env` argument. The `get` method parses a variable into the type you ask for, such as a number, a `bool`, or a `Driver`. It returns `None` when the variable isn't set or is empty, so you may follow it with a default:

```rust
let lifetime: u64 = env.get("SESSION_LIFETIME").unwrap_or(120);
let domain: Option<String> = env.get("SESSION_DOMAIN");
```

<a name="required-variables"></a>
Read a variable your application can't run without, such as an API key, with `require` instead:

```rust
let stripe_key: String = env.require("STRIPE_KEY");
```

When a required variable isn't set, or a variable is set to a value that doesn't parse, such as `APP_DEBUG=maybe`, the application refuses to start. It lists every problem at once, so a typo in `.env` stops your application at startup instead of quietly using the default:

```text
the environment is invalid:
  - `APP_DEBUG` is set to `maybe`, which is invalid: provided string was not `true` or `false`
  - `STRIPE_KEY` is required, but isn't set
```

<a name="your-own-config-sections"></a>
## Your own config sections

When your application calls a third-party service such as Stripe, it needs the service's key, and perhaps settings of its own, such as how long to wait for a response. Give those settings a section of your own: a struct that derives `Section`, with each field naming the environment variable it reads. The skeleton keeps these sections in `src/config/services.rs`:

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

Laravel finds the sections in your application and reads them from the environment when it starts, so you don't register them. `STRIPE_KEY` is [required](#required-variables), so the application won't start without it. A field whose variable isn't set takes its `default`, or its type's default.

Each field's `#[env(..)]` takes the variable's name, followed by any of these options:

| Option | Reads |
| --- | --- |
| `required` | A variable the application can't start without |
| `default = ..` | The field's default, such as `8000` or `"us-east-1"` |
| `seconds`, `minutes` | A whole number, as an [`ExactDuration`](time.md#lengths-of-time) |
| `separator = ","` | A list of strings, such as `admin,editor` |

The derive writes the section's `Default` for you, so don't derive or implement `Default` yourself. The `Section` derive's Rustdoc lists the rest of the options.

To use a section in a handler, accept it as a `Section` argument:

```rust
use laravel::config::Section;
use laravel::http::client;
use laravel::prelude::*;

use crate::config::services::Stripe;

pub async fn store(stripe: Section<Stripe>) -> laravel::Result<Redirect> {
    client::post("https://api.stripe.com/v1/payment_intents")
        .token(&stripe.key)
        .form([("amount", "2000"), ("currency", "usd")])
        .await?;

    Ok(Redirect::back())
}
```

Elsewhere, such as in a job or a console command, read it from the configuration with `section`:

```rust
let key = &laravel::config().section::<Stripe>().key;
```

<a name="the-built-in-sections"></a>
## The built-in sections

Each of the framework's sections reads its own environment variables. `config.app` reads these:

| Field | Variable | Default |
| --- | --- | --- |
| `name` | `APP_NAME` | `Laravel` |
| `env` | `APP_ENV` | `production` |
| `debug` | `APP_DEBUG` | `false` |
| `url` | `APP_URL` | `http://localhost` |
| `key` | `APP_KEY` | none. Run `cargo run -- key:generate` |
| `previous_keys` | `APP_PREVIOUS_KEYS`, comma-separated | none |
| `cipher` | `APP_CIPHER` | `AES-256-CBC` |
| `signed_url_ignore` | `APP_SIGNED_URL_IGNORE`, comma-separated | none |
| `base_path` | `APP_BASE_PATH` | `.`, the directory your application starts from |

`config.server` reads these variables. [Serving your application](console.md#serving-your-application) explains the address and the shutdown timeout, and [body size](middleware.md#body-size) explains the form limits:

| Field | Variable | Default |
| --- | --- | --- |
| `host` | `SERVER_HOST` | `127.0.0.1` |
| `port` | `SERVER_PORT` | `8000` |
| `shutdown_timeout` | `SERVER_SHUTDOWN_TIMEOUT`, in seconds | 20 seconds |
| `max_file_uploads` | `SERVER_MAX_FILE_UPLOADS` | `20` |
| `max_input_vars` | `SERVER_MAX_INPUT_VARS` | `1000` |

The Rustdoc of each section's `from_env`, such as `App::from_env`, lists every variable the section reads. The guide for each of the other sections covers its settings: [cache](cache.md#configuration), [database](database.md#configuration), [encryption](encryption.md#configuration), [filesystems](filesystem.md#configuration), [hashing](hashing.md#configuration), [logging](logging.md#configuration), [mail](mail.md#configuration), [queues](queues.md#configuration), [Redis](redis.md#configuration), [sessions](session.md#configuration), [tracing](tracing.md#exporting-traces), and [CORS](routing.md#cors).

<a name="debug-mode"></a>
## Debug mode

`APP_DEBUG` controls how much the user sees when something goes wrong. With debug mode on, server errors render a detailed page with the error, its causes, the route, and the request. Debug mode also rereads your views, [the root view](inertia.md#the-root-view), and your Vite manifest on each request, so your edits show up without a restart. The skeleton's `.env.example` turns debug mode on for local development.

> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. Debug pages can show your users sensitive details about your application.

<a name="the-base-path"></a>
## The base path

Laravel finds your `public`, `storage`, and `resources` directories in your application's base path. By default, the base path is the directory your application starts from. If a process manager starts your application from somewhere else, set `APP_BASE_PATH` in its environment:

```ini
APP_BASE_PATH=/srv/my-app
```

> [!NOTE]
> Laravel always reads `.env` from the directory your application starts from, so `APP_BASE_PATH` in `.env` can't change where it looks for `.env`. Set the variable in the process manager, or start the application from its root, such as with systemd's `WorkingDirectory=` or a container's `WORKDIR`.

Relative paths you give the framework, such as a [`File`](responses.md#files) response's, resolve against the base path. To build paths of your own, use the `app` section's helpers:

```rust
let app = &laravel::config().app;

let invoice = app.storage_path("app/invoices/1234.pdf");
let logo = app.public_path("images/logo.svg");
```

<a name="configuration-in-tests"></a>
## Configuration in tests

Tests run at the same time and share the process's environment, so a variable that one test sets would change every other test's configuration. Instead, each test application gets an environment of its own. The skeleton's `src/testing.rs` builds it with `for_testing`, which ignores your `.env` file and sets a fixed environment, with a fresh key and with sessions and the cache in memory.

To set a variable for one test, write a factory in your test file that calls `with_env`, then name it in the test's attribute:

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

[Testing](testing.md#configuring-your-tests) lists the variables `for_testing` sets.
