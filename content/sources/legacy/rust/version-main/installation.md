# Installation

- [Meet Laravel](#meet-laravel)
- [Creating an application](#creating-an-application)
    - [Databases and migrations](#databases-and-migrations)
    - [Running the application](#running-the-application)
- [Running in production](#running-in-production)
- [Next steps](#next-steps)

<a name="meet-laravel"></a>
## Meet Laravel

Laravel for Rust is a full-stack web application framework. Every web application needs routing, middleware, sessions, a database, queues, and tests, and Laravel provides them, so you can spend your time on what your application does.

Laravel is built on [Axum](https://docs.rs/axum), so any Axum extractor or Tower layer works in your application. Most of the time, you'll use Laravel's own router, request, middleware, and test client. When you need Axum directly, Laravel re-exports it as `laravel::axum`.

<a name="creating-an-application"></a>
## Creating an application

New applications start from the `laravel-rust-skeleton` application skeleton, which comes set up with [Inertia](inertia.md), React, TypeScript, Tailwind, and [Vite Plus](https://viteplus.dev/).

Before you begin, install Rust 1.99 or later and Node.js. Node.js must be 22.18 or later on the 22.x line, 24.11 or later on the 24.x line, or 26 or later. For now, the projects depend on each other through sibling paths, so follow the [workspace setup](https://github.com/laravel/omega-workspace#setup) and work in its `rust/` directory. A standalone copy won't build until you change those dependencies.

From the skeleton's directory, create your `.env` file and generate an encryption key:

```shell
cp .env.example .env
cargo run -- key:generate
```

The `key:generate` command sets `APP_KEY` in your `.env` file. This key encrypts your cookies and sessions, so keep it secret. To change it later, follow the [key rotation guide](encryption.md#gracefully-rotating-encryption-keys).

Your `.env` file holds the settings that change between your machine and your servers, such as database URLs and API keys. Keep it out of source control. Each developer and server has its own copy, and it holds your secrets. The [configuration guide](configuration.md) covers `.env` and the config files in `src/config/`.

> [!NOTE]
> The skeleton's library is always named `app`, whatever you call your project, so your imports start with `app::`. To rename your project, change the `name` in the `[package]` section of `Cargo.toml`.

<a name="databases-and-migrations"></a>
### Databases and migrations

Your application stores its users and queued jobs in a database, so set one up before you start the application. The skeleton uses PostgreSQL, with a `laravel` database on your machine:

```ini
DB_CONNECTION=postgres
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

Change `DATABASE_URL` to match your database's user and password. Then run your [migrations](migrations.md) to create the `users` table and the queue's tables:

```shell
cargo run -- migrate
```

If the database doesn't exist yet, `migrate` offers to create it.

You may use SQLite or MySQL instead. In `Cargo.toml`, replace the `database-postgres` feature on `laravel-rust` with `database-sqlite` or `database-mysql`. Then point `.env` at your database:

```ini
DB_CONNECTION=sqlite
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc
```

The `?mode=rwc` option tells SQLite to create the file the first time your application connects. The skeleton's migrations use the [schema builder](schema.md), so they run unchanged on each of these databases. The [database guide](database.md#configuration) covers connections in detail.

<a name="running-the-application"></a>
### Running the application

Install your frontend dependencies, then start your application, a queue worker, and Vite Plus together:

```shell
npm install
npm run dev
```

Your application is now running at `http://127.0.0.1:8000`, ready for [your first route](routing.md). When you change your Rust code or `.env`, the server and the queue worker rebuild and restart, and the page in your browser [refreshes](templates.md#assets-with-vite) once the server is back. Compile errors appear in the terminal.

While Vite runs, your frontend edits appear in the browser through hot reloading, and the page refreshes when you edit a template in `resources/views/`. Server-side rendering is off by default. To render pages on the server through Vite too, set `INERTIA_SSR=true` in `.env`.

To run one process on its own, use `npm run dev:server`, `npm run dev:queue`, or `npm run dev:vite`. Plain `cargo run` starts the application without watching for changes.

To check your frontend's formatting, lint rules, and types, run `npm run check`. To apply the fixes it can make, run `npm run check:fix`.

<a name="running-in-production"></a>
## Running in production

When you're ready to see how your application runs in production, stop Vite, build your frontend assets, and run the application in release mode:

```shell
npm run build
cargo run --release
```

If you use server-side rendering, set `INERTIA_SSR=true` and build with `npm run build:ssr` instead. Then run `node bootstrap/ssr/app.js` alongside your application.

Start your application from its root directory, or tell it where its files are with [`APP_BASE_PATH`](configuration.md#the-base-path).

> [!WARNING]
> Before you deploy, check that `APP_ENV` is `production` and `APP_DEBUG` is `false`. With debug mode on, server errors render a page with the error, its causes, the route, and the request, for anyone to see.

The skeleton includes a [health route](routing.md#the-health-route) at `/up` for your load balancer. When the server [shuts down](console.md#stopping-gracefully), it gives requests in progress time to finish.

<a name="next-steps"></a>
## Next steps

Now that your application is running, you may be wondering what to learn next. Start with these guides to see how a Laravel application fits together:

- [Configuration](configuration.md)
- [Directory structure](structure.md)
- [Request lifecycle](lifecycle.md)

Then build your first pages with [routing](routing.md), [Inertia](inertia.md), and [models](models.md), and [test](testing.md) them as you go.
