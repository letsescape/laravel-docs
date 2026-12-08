# Installation

- [Meet Laravel](#meet-laravel)
- [Creating an application](#creating-an-application)
    - [Databases and migrations](#databases-and-migrations)
    - [Running the application](#running-the-application)
- [Running in production](#running-in-production)
    - [Health checks](#health-checks)
- [Deploying to Laravel Cloud](#deploying-to-laravel-cloud)
- [Next steps](#next-steps)

<a name="meet-laravel"></a>
## Meet Laravel

Laravel for Go is a full-stack web application framework. It includes the routing, middleware, sessions, database tools, queues, and testing helpers that every web application needs, so you can spend your time on what your application does.

Laravel is built on Go's `net/http` package. Your application is an `http.Handler`, and each request embeds the standard `*http.Request`. A request is also a `context.Context`, which carries your application to every function you pass it to. You may use the handlers and middleware that other Go libraries provide, too, through [two small adapters](middleware.md#standard-middleware).

<a name="creating-an-application"></a>
## Creating an application

Before you create your first Laravel application, install Go 1.27 or later, Node.js 22.18 or later, and PostgreSQL on your machine. You may download Go from the [Go website](https://go.dev/dl/), and the LTS release of Node.js from the [Node.js website](https://nodejs.org/en/download).

New applications start from the [`laravel/go`](https://github.com/laravel/go) repository. Your new application comes set up with [Inertia](inertia.md), React, TypeScript, Tailwind, and [Vite Plus](https://viteplus.dev/). It also has a welcome page, an API route, a few tests, and migrations that create the tables for your users, feature flags, and queued jobs.

> [!NOTE]
> Until Laravel for Go has a tagged release, new applications build against a local copy of the framework through a `replace` line in `go.mod`. Follow the [workspace setup](https://github.com/laravel/omega-workspace#setup) to clone both repositories side by side, and work in its `go/` directory.

From your application's directory, generate an encryption key:

```shell
go run . key:generate
```

The `key:generate` command creates your `.env` file from `.env.example` and sets `APP_KEY` in it. This key encrypts your cookies and sessions, so keep it secret. To change it later, follow the [key rotation guide](encryption.md#rotating-your-encryption-key).

Your `.env` file holds the settings that change between your machine and your servers, such as your database's address and your API keys. Since it holds your secrets, don't commit it to source control. The [configuration guide](configuration.md) covers `.env` and the settings Laravel reads from it.

> [!NOTE]
> Your application's Go module is always named `app`, whatever you call your project, so your imports start with `app/`. To rename the module, change the `module` line in `go.mod` and every import that starts with `app/`.

<a name="databases-and-migrations"></a>
### Databases and migrations

Your application stores its users, queued jobs, and other data in a database, so set one up before you start the application. By default, your application uses a PostgreSQL database named `laravel` on your machine. Your `.env` file holds the database's URL:

```ini
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

You may change the URL to match your PostgreSQL server. Then run your [migrations](migrations.md) to create the `users`, `features`, and `jobs` tables:

```shell
go run . migrate
```

If the `laravel` database doesn't exist yet, `migrate` offers to create it. To use MySQL, MariaDB, or SQLite instead, check out the database guide's section on [configuration](database.md#configuration).

<a name="running-the-application"></a>
### Running the application

Next, install your frontend dependencies with npm, and start everything your application needs while you work on it with `npm run dev`:

```shell
npm install
npm run dev
```

Once the application starts, visit `http://127.0.0.1:8000` in your browser to see its welcome page. `npm run dev` runs four processes side by side: your application's server, a [queue worker](queues.md#running-the-worker), the [scheduler](scheduling.md#running-the-scheduler-locally), and Vite. When you change a `.go` file or your `.env` file, the first three restart. While Vite runs, your edits to the files in `resources/js` appear in the browser right away, and the page reloads when you save a [view](views.md#reloading-and-deploying-views).

Sometimes you only need the server, such as when you're working on an API. Run `go run .` to start it without Vite, and your pages load the assets from your last `npm run build`. With no command name, `go run .` runs the `serve` command. To listen on another address or port, name the command and pass `--host` or `--port`:

```shell
go run . serve --port 8080
```

To see your application's other commands, such as `route:list`, which [lists your routes](routing.md#listing-your-routes), and `make:migration`, run `go run . list`. Your tests run with Go's own test runner, as the [testing guide](testing.md) describes:

```shell
go test ./...
```

<a name="running-in-production"></a>
## Running in production

When you're ready to see how your application runs in production, stop `npm run dev`, build your frontend assets, and build your application into one binary. Then run your migrations with the binary, and start it:

```shell
npm run build
go build -o app .
./app migrate --force
./app
```

The binary holds your code and your [views](views.md). Your `.env` file and the `public` and `storage` directories stay on disk beside it, and `npm run build` writes your assets to `public/build`.

If you use Inertia [server-side rendering](inertia.md#server-side-rendering), set `INERTIA_SSR=true` and build with `npm run build:ssr` instead. Then run `node bootstrap/ssr/app.js` alongside your application.

When you're ready to put your application on a server, the [deployment guide](deployment.md) walks you through building, configuring, and running it in production, along with its queue workers and scheduler.

> [!WARNING]
> Before you deploy, check that `APP_ENV` is `production` and `APP_DEBUG` is `false`. With debug mode on, a server error's page shows the error's message, and a panic's stack, to anyone who visits it.

<a name="health-checks"></a>
### Health checks

Load balancers and uptime monitors often need a way to tell whether your application is running. Your application answers these health checks at `/up`, which responds with a `200` once your application has started. The route's path is set in `bootstrap/app.go`, where you may change it:

```go
Routes: laravel.Routes{
	Web:      routes.Web,
	API:      routes.API,
	Channels: routes.Channels,
	Health:   "/up",
},
```

Point your load balancer or monitoring service at this URL. To learn more, check out the routing guide's section on [the health route](routing.md#the-health-route).

<a name="deploying-to-laravel-cloud"></a>
## Deploying to Laravel Cloud

When you're ready to put your Laravel Go application in front of real users, [Laravel Cloud](https://laravel.com/cloud) is the best place to run it. Laravel Cloud is a fully managed deployment platform from the team behind Laravel. It deploys your application each time you push to Git and includes:

- [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling) that follows your traffic, and [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero) when your application is idle, so you only pay for what you use
- [Preview environments](https://laravel.com/cloud/docs/preview-environments) for every pull request
- Managed [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) and [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) databases, and [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) caches
- [Managed queues](https://laravel.com/cloud/docs/queues) whose workers scale with the jobs waiting
- [Object storage](https://laravel.com/cloud/docs/resources/object-storage) for your application's files
- Managed [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets)

On Cloud, your application listens on the address and port that Cloud gives it and trusts Cloud's proxies, so you have nothing to configure. The deployment guide's section on [Laravel Cloud](deployment.md#deploying-to-laravel-cloud) lists the build and deploy commands to give your environment. To deploy your application, [get started with Laravel Cloud](https://laravel.com/cloud).

<a name="next-steps"></a>
## Next steps

Now that your application is running, you may be wondering what to learn next. Start with these guides to see how a Laravel application fits together:

- [Configuration](configuration.md)
- [Directory structure](structure.md)
- [Request lifecycle](lifecycle.md)
- [The context](context.md)

Once you're comfortable with the basics, you're ready to start building. These guides walk you through the pieces most applications use first, from defining routes and validating input to storing data and testing your work:

- [Routing](routing.md)
- [Validation](validation.md)
- [Database](database.md)
- [Models](models.md)
- [Inertia](inertia.md)
- [Testing](testing.md)
