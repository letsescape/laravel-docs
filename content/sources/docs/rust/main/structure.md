# Directory Structure

- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [The `src` directory](#the-src-directory)
    - [Configuring your application](#configuring-your-application)
    - [Routes, handlers, and middleware](#routes-handlers-and-middleware)
    - [Models](#models)
    - [Config files](#config-files)
    - [Console commands and the schedule](#console-commands-and-the-schedule)
    - [Events and listeners](#events-and-listeners)
    - [Adding your own modules](#adding-your-own-modules)

<a name="introduction"></a>
## Introduction

A new Laravel application already has a place for your routes, handlers, models, and page components, so you, your teammates, and the agents that write code with you know where to find each part. You're free to organize your modules however you like. Still, the skeleton's layout is a good place to start, and it's the layout these docs assume.

A new application starts with these files, leaving out lockfiles and tool settings such as `tsconfig.json`:

```text
.
├── .env.example
├── Cargo.toml
├── build.rs
├── package.json
├── vite.config.ts
├── database/
│   ├── migrations/
│   │   ├── 0001_01_01_000000_create_users_table.rs
│   │   └── 0001_01_01_000001_create_jobs_table.rs
│   └── seeders/
│       └── mod.rs
├── public/
│   └── favicon.ico
├── resources/
│   ├── css/
│   │   └── app.css
│   ├── images/
│   ├── js/
│   │   ├── app.tsx
│   │   └── pages/
│   │       ├── Error.tsx
│   │       └── Welcome.tsx
│   └── views/
│       └── app.html
├── src/
│   ├── app.rs
│   ├── lib.rs
│   ├── main.rs
│   ├── testing.rs
│   ├── config/
│   │   ├── mod.rs
│   │   ├── cache.rs
│   │   ├── database.rs
│   │   ├── services.rs
│   │   └── ...
│   ├── console/
│   │   ├── mod.rs
│   │   └── inspire.rs
│   ├── events/
│   │   └── mod.rs
│   ├── http/
│   │   ├── mod.rs
│   │   ├── handlers/
│   │   │   ├── mod.rs
│   │   │   └── welcome.rs
│   │   └── middleware/
│   │       ├── mod.rs
│   │       └── handle_inertia_requests.rs
│   ├── listeners/
│   │   └── mod.rs
│   ├── models/
│   │   ├── mod.rs
│   │   └── user.rs
│   └── routes/
│       ├── mod.rs
│       ├── api.rs
│       ├── channels.rs
│       └── web.rs
├── storage/
│   ├── app/
│   ├── framework/
│   │   └── sessions/
│   └── logs/
└── tests/
    ├── api.rs
    └── welcome.rs
```

A few more paths appear as you work, and Git ignores them: Cargo's build output in `target/`, `node_modules/`, the assets Vite builds into `public/build/`, the SSR bundle in `bootstrap/ssr/`, and the `.env` file you copy from `.env.example`.

<a name="the-root-directory"></a>
## The root directory

| Path | What it holds |
| --- | --- |
| `Cargo.toml` | Your project's name, its dependencies, and the framework's [Cargo features](database.md#drivers), such as the database driver. |
| `build.rs` | Rebuilds your application when you add a migration, because your migrations compile into the binary. |
| `.env` | Your [environment configuration](configuration.md#environment-configuration), such as your database URL and encryption key. |
| `package.json` | Your frontend dependencies and the npm scripts, such as `npm run dev`. |
| `vite.config.ts` | Vite's configuration: its plugins, your frontend's entry point, and the formatting and lint rules that `npm run check` applies. |
| `database/migrations/` | Your [migrations](migrations.md), one Rust file per change. |
| `database/seeders/` | Your [seeders](seeding.md), which fill a database with rows. `src/lib.rs` mounts it as the `seeders` module. |
| `src/` | Your application's [Rust code](#the-src-directory). |
| `resources/` | Your [frontend's source](#the-resources-directory), such as page components and styles. |
| `public/` | Files your application serves as they are, such as `favicon.ico` and the assets in `public/build/`. A route with the same path takes precedence. |
| `storage/` | [Files your application writes](#the-storage-directory) as it runs, such as uploads and logs. |
| `bootstrap/ssr/` | The [server-side rendering](inertia.md#server-side-rendering) bundle that `npm run build:ssr` builds. |
| `tests/` | Your [tests](#the-tests-directory). |

You may rename your project in the `[package]` section of `Cargo.toml`, but keep the `[lib]` name `app`. Laravel looks in the `app` crate for your commands, listeners, and the other functions you mark with attributes such as `#[command]`, and `#[laravel::test]` calls `app::testing::create` to build each test's application. Your tests import your code by that name too, as in `use app::models::User`.

<a name="the-resources-directory"></a>
### The `resources` directory

The `resources` directory holds your frontend's source, which Vite builds into `public/build/`:

| Path | What it holds |
| --- | --- |
| `resources/js/app.tsx` | Your frontend's entry point, which starts Inertia. |
| `resources/js/pages/` | Your page components. A handler renders one by name, so `inertia::render("Welcome", ...)` renders `Welcome.tsx`. `Error.tsx` renders your application's [error pages](inertia.md#error-pages). |
| `resources/views/app.html` | The [root view](inertia.md#the-root-view), the HTML document that every page renders in. Your other [views](views.md) live in `resources/views` too. |
| `resources/css/app.css` | Your styles, which import Tailwind. |
| `resources/images/` | Images your pages import. Vite bundles them with your other assets. |

<a name="the-storage-directory"></a>
### The `storage` directory

The `storage` directory holds the files your application writes, and Git ignores what's inside. `storage/app/` is for files your application keeps, such as uploads or a SQLite database. The `public` [disk](filesystem.md) stores its files in `storage/app/public`, and Laravel [serves them](filesystem.md#the-public-disk) at `/storage`, so a user can download an avatar stored at `avatars/1.png` from `/storage/avatars/1.png`. The `local` disk keeps private files in `storage/app/private`.

`storage/framework/sessions/` holds session files when `SESSION_DRIVER` is `file`, and `storage/logs/` holds log files when you use the `daily` [log channel](logging.md#channels). By default, sessions live in an encrypted cookie and logs go to standard error, so both directories stay empty until you change those settings.

<a name="the-tests-directory"></a>
### The `tests` directory

The `tests` directory holds your [tests](testing.md). Cargo compiles each file in it as a separate crate that depends on your application, so a test sees only the modules `src/lib.rs` declares `pub`. The skeleton's `welcome.rs` tests the welcome page, and `api.rs` tests the `/api/users` route. Run them with `cargo test`. The skeleton's tests need PostgreSQL, as [Refreshing the database](testing.md#refreshing-the-database) explains.

<a name="the-src-directory"></a>
## The `src` directory

Most of your code lives in `src`, with a module for each kind of code, such as `routes` for your route files and `models` for your models.

<a name="configuring-your-application"></a>
### Configuring your application

`src/app.rs` configures your application. Its `configure` function registers your migrations, your packages' [service providers](providers.md), your [authentication](authentication.md) guard, your route files, and your [middleware](middleware.md). You'll come back to it whenever you register something new.

`src/main.rs` runs that configuration. With no arguments, it serves your application, and with a command name, such as `cargo run -- migrate`, it runs that [console command](console.md).

`src/testing.rs` starts from the same `configure` function, so your tests run the application you ship. It adds `for_testing`, which isolates your tests from `.env`, and `refresh_database`, which gives each test its own database. `#[laravel::test]` calls its `create` function, so add test-only settings there, as [Configuring your tests](testing.md#configuring-your-tests) describes.

`src/lib.rs` declares your application's modules, as [Adding your own modules](#adding-your-own-modules) describes.

<a name="routes-handlers-and-middleware"></a>
### Routes, handlers, and middleware

The `src/routes` directory holds your route files. Most routes belong in `web.rs`, whose routes run with sessions, encrypted cookies, [CSRF protection](csrf.md), and Inertia. Routes in `api.rs` are stateless, and Laravel prefixes their URIs with `/api`, so the skeleton's `/users` route responds at `/api/users`. `channels.rs` decides who may subscribe to your private and presence [broadcast channels](broadcasting.md). [Routing](routing.md#the-default-route-files) covers the route files in detail.

Routes point at [handlers](handlers.md), the async functions in `src/http/handlers` that turn a request into a response. Give each resource its own module, such as `handlers::posts` for the routes that list, show, and store posts. `src/http/middleware` holds your [middleware](middleware.md), including `HandleInertiaRequests`, which [shares data](inertia.md#shared-data) with every page, and an example `#[middleware]` function you may replace.

<a name="models"></a>
### Models

The `src/models` directory holds your [models](models.md), one struct per database table. The skeleton's `User` model reads and writes the `users` table that its first migration creates, and [authentication](authentication.md) logs users in with it.

<a name="config-files"></a>
### Config files

The `src/config` directory holds your [config files](configuration.md#config-files), such as `database.rs` for your database connections and `cache.rs` for your cache stores. Most of them start from your `.env` values and add what environment variables can't express, such as a named database connection. `services.rs` holds [config sections](configuration.md#your-own-config-sections) for third-party credentials, such as your Resend API key, and it's where you add sections for your own services.

<a name="console-commands-and-the-schedule"></a>
### Console commands and the schedule

The `src/console` directory holds your [console commands](console.md#writing-commands). The skeleton's `inspire` command, in `inspire.rs`, prints an inspiring quote when you run `cargo run -- inspire`. `src/console/mod.rs` declares each command's file and holds your [schedule](scheduling.md), which runs `inspire` every hour.

<a name="events-and-listeners"></a>
### Events and listeners

The `src/events` directory holds your [events](events.md), the structs that describe something your application did, such as `UserRegistered`. The `src/listeners` directory holds the `#[listener]` functions that respond to them. For example, a `send_welcome_email` listener might email each new user. The skeleton has one of each, `ExampleEvent` and `handle_example`, to show their shape.

<a name="adding-your-own-modules"></a>
### Adding your own modules

As your application grows, you'll write code the skeleton has no module for yet. Give each kind its own module. These are the usual ones:

| Module | What it holds |
| --- | --- |
| `src/jobs/` | Your [queued jobs](queues.md#creating-jobs). |
| `src/mail/` | Your [mailables](mail.md#writing-mailables). |
| `src/notifications.rs` | Your [notifications](notifications.md#writing-notifications). |
| `src/policies/` | Your [authorization policies](authorization.md#writing-policies). |
| `src/services/` | Your [service functions](container.md#service-functions) and the services they build. |
| `src/features.rs` | Your [feature flags](feature-flags.md#defining-features). |

Declare each new module in `src/lib.rs`, and declare its files in the module's `mod.rs`. This `jobs` module holds a `SendWelcomeEmail` job in `src/jobs/send_welcome_email.rs`:

```rust
// src/lib.rs
pub mod jobs;
```

```rust
// src/jobs/mod.rs
mod send_welcome_email;

pub use send_welcome_email::SendWelcomeEmail;
```

Declare a module `pub` when your tests need its items, such as a job your test checks was dispatched. The skeleton keeps `console` private, because tests run commands by name.

Laravel finds your commands, schedule, listeners, jobs, service functions, feature flags, and config sections by their attributes, so you don't register them in `src/app.rs`. Rust compiles only the modules you declare, though. If you forget a `mod` line, Rust skips the file without a warning, and nothing in it runs.
