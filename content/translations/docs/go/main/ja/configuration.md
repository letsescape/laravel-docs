<!-- # Configuration -->
# Configuration

<!--
- [Introduction](#introduction)
- [Environment configuration](#environment-configuration)
    - [Determining the current environment](#determining-the-current-environment)
- [Accessing configuration values](#accessing-configuration-values)
- [The built-in settings](#the-built-in-settings)
- [Changing Laravel's configuration](#changing-laravels-configuration)
- [Your own settings](#your-own-settings)
- [Debug mode](#debug-mode)
- [The base path](#the-base-path)
- [Configuration in tests](#configuration-in-tests)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Environment configuration](#environment-configuration)
    - [Determining the current environment](#determining-the-current-environment)
- [Accessing configuration values](#accessing-configuration-values)
- [The built-in settings](#the-built-in-settings)
- [Changing Laravel's configuration](#changing-laravels-configuration)
- [Your own settings](#your-own-settings)
- [Debug mode](#debug-mode)
- [The base path](#the-base-path)
- [Configuration in tests](#configuration-in-tests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Your application needs settings that differ between your machine and your servers, such as your database credentials, your mail server, and the keys for the services you call. Laravel reads most of these settings from environment variables, so you rarely need to write any configuration code. -->
アプリケーションには、データベースの認証情報、メールサーバー、呼び出すサービスのキーなど、手元のマシンとサーバーで異なる設定が必要です。Laravel はこれらの設定のほとんどを環境変数から読み込むため、設定用のコードを書く必要はほとんどありません。

<!-- Laravel gives your code the settings as a typed `config.Config` struct. Each setting is a field, such as `cfg.App.Debug`, so a misspelled setting fails to compile instead of quietly reading an empty value. -->
Laravel は、型付きの `config.Config` 構造体としてコードに設定を提供します。各設定は `cfg.App.Debug` のようなフィールドなので、設定名のスペルを間違えると、何も知らせずに空の値を読み込むのではなく、コンパイルに失敗します。

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- It's often helpful to have different settings depending on where your application runs. For example, you may use the memory cache on your machine and Redis in production. -->
アプリケーションの実行場所に応じて設定を変えると便利なことがよくあります。たとえば、手元のマシンではメモリキャッシュを使い、本番環境では Redis を使うことができます。

<!-- Laravel reads environment variables from the process and from the `.env` file in your application's root directory. A new application includes a `.env.example` file with the most common variables, and `go run . key:generate` copies it to `.env` for you: -->
Laravel は、プロセスとアプリケーションのルートディレクトリにある `.env` ファイルから環境変数を読み込みます。新しいアプリケーションには、よく使う変数を記載した `.env.example` ファイルが含まれており、`go run . key:generate` がそれを `.env` にコピーします。

```ini
APP_NAME=Laravel
APP_ENV=local
APP_KEY=
APP_DEBUG=true
APP_URL=http://localhost:8000

DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- You may change the values in `.env` to match your machine, such as your local database's URL. When the process already has a variable that `.env` also sets, Laravel uses the process's value, so in production you may set your variables in your server's environment and skip the `.env` file entirely. When a command starts, Laravel also copies the `.env` file's variables into the process's environment, so a library that calls `os.Getenv`, such as a payment provider's SDK, sees them too. -->
`.env` の値は、ローカルデータベースの URL など、手元のマシンに合わせて変更できます。`.env` でも設定される変数がプロセスにすでに存在する場合、Laravel はプロセスの値を使用するため、本番環境ではサーバーの環境に変数を設定し、`.env` ファイルをまったく使わないこともできます。コマンドの起動時には、Laravel は `.env` ファイルの変数をプロセスの環境にもコピーするため、決済プロバイダーの SDK など、`os.Getenv` を呼び出すライブラリからもそれらの変数を参照できます。

<!-- If you work with a team, keep `.env.example` up to date with placeholder values, so everyone can see which variables the application needs. -->
チームで作業する場合は、アプリケーションに必要な変数を全員が確認できるように、プレースホルダー値を使って `.env.example` を最新の状態に保ってください。

<!--
> [!WARNING]
> Your `.env` file holds secrets such as your encryption key and database password, so don't commit it to source control.
-->
> [!WARNING]
> `.env` ファイルには暗号化キーやデータベースのパスワードなどの機密情報が含まれているため、ソース管理にコミットしないでください。

<!-- Wrap a value that contains spaces in double quotes. A value may refer to another variable as `${NAME}`. If a value contains a `$`, such as a password, place it in single quotes to keep it as written: -->
スペースを含む値は二重引用符で囲んでください。値は `${NAME}` の形式で別の変数を参照できます。パスワードなど、値に `$` が含まれる場合は、記述どおりに保持するために単一引用符で囲んでください:

```ini
APP_NAME="My Application"
MAIL_FROM_NAME="${APP_NAME} Support"
DATABASE_URL='postgres://app:s3cr$t@127.0.0.1/app'
```

<!-- For a setting that is on or off, such as `APP_DEBUG`, Laravel reads `true`, `1`, `on`, and `yes` as on, and `false`, `0`, `off`, and `no` as off. An empty value, or `null`, counts as unset, so the setting keeps its default. -->
`APP_DEBUG` のようにオンまたはオフを指定する設定では、Laravel は `true`、`1`、`on`、`yes` をオンとして、`false`、`0`、`off`、`no` をオフとして読み取ります。空の値または `null` は未設定として扱われるため、その設定はデフォルト値を維持します。

<!-- When a variable has a value that doesn't make sense, such as `APP_DEBUG=maybe`, your application refuses to start. The error lists every invalid variable at once, so you may fix them all in one pass: -->
変数に `APP_DEBUG=maybe` のような意味をなさない値が設定されていると、アプリケーションは起動を拒否します。エラーには無効な変数がすべて一度に表示されるため、まとめて修正できます:

```text
config: APP_DEBUG is set to "maybe", which isn't true or false
config: SERVER_PORT is set to "http", which isn't a port from 1 to 65535
```

<a name="determining-the-current-environment"></a>
<!-- ### Determining the current environment -->
### Determining the current environment

<!-- The `APP_ENV` variable names the environment your application runs in. Set it to `local` on your machine and `production` on your servers. The `config` package has constants for `local`, `testing`, `staging`, and `production`, and you may use any other name you like. When `APP_ENV` isn't set, your application runs as `production`, so a server that forgets the variable still gets the careful behavior. -->
`APP_ENV` 変数は、アプリケーションが実行される環境の名前を指定します。自分のマシンでは `local` に、サーバーでは `production` に設定してください。`config` パッケージには `local`、`testing`、`staging`、`production` の定数が用意されており、それ以外の好きな名前も使用できます。`APP_ENV` が設定されていない場合、アプリケーションは `production` として実行されるため、サーバーでこの変数の設定を忘れても、慎重な動作が適用されます。

<!-- Laravel is more careful in production. For example, commands that can destroy data, such as [`migrate`](migrations.md#running-migrations-in-production), ask you to confirm before they run. You may also [run scheduled tasks](scheduling.md#additional-constraints) only in certain environments. Your tests always run in the `testing` environment. -->
Laravel は本番環境ではより慎重に動作します。たとえば、[`migrate`](migrations.md#running-migrations-in-production) のようにデータを破壊する可能性のあるコマンドは、実行前に確認を求めます。また、特定の環境でのみ[run scheduled tasks](scheduling.md#additional-constraints)こともできます。テストは常に `testing` 環境で実行されます。

<!-- You may check the environment anywhere your code has a context, such as in a handler. For example, this handler shows a preview of an email only on a developer's machine, and answers with a `404` everywhere else: -->
ハンドラー内など、コードでコンテキストを利用できる場所ならどこでも環境を確認できます。たとえば、このハンドラーは開発者のマシンでのみメールのプレビューを表示し、それ以外では `404` を返します:

```go
package emails

import (
	"net/http"

	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/web"
)

func Preview(r *web.Request) *web.Response {
	if config.From(r).App.Env != config.Local {
		return web.Abort(http.StatusNotFound)
	}

	return web.HTML("<h1>Welcome aboard</h1>")
}
```

<a name="accessing-configuration-values"></a>
<!-- ## Accessing configuration values -->
## Accessing configuration values

<!-- You may read your configuration anywhere in your application, such as in a handler, a middleware, a job, a listener, or a command, by calling `config.From` with a [context](context.md). Each part of the framework has its own section, such as `App`, `Session`, or `Mail`, and each setting is a field on that section. In a handler, pass the request: -->
ハンドラー、ミドルウェア、ジョブ、リスナー、コマンドなど、アプリケーション内のどこでも、[context](context.md) を渡して `config.From` を呼び出すことで設定を読み取れます。フレームワークの各部分には、`App`、`Session`、`Mail` などの専用のセクションがあり、各設定はそのセクションのフィールドになっています。ハンドラーではリクエストを渡してください:

```go
name := config.From(r).App.Name
lifetime := config.From(r).Session.Lifetime
```

<!-- The code that registers your routes and middleware runs while Laravel builds the application, before any request arrives, so it has no context to pass. Instead, the functions that [register routes](routing.md) and [customize your middleware](middleware.md#customizing-the-defaults) receive the configuration as their second argument. Your [schedule](scheduling.md#defining-schedules) function receives a context that carries the application, so it reads the configuration with `config.From(ctx)`. -->
ルートとミドルウェアを登録するコードは、リクエストが到着する前の、Laravel がアプリケーションを構築している間に実行されるため、渡せるコンテキストがありません。代わりに、[register routes](routing.md) と [customize your middleware](middleware.md#customizing-the-defaults) を行う関数は、第2引数として設定を受け取ります。[schedule](scheduling.md#defining-schedules) 関数はアプリケーションを保持するコンテキストを受け取るため、`config.From(ctx)` で設定を読み取ります。

<!-- Treat the configuration as read-only once the application is built. Every request shares the same `config.Config`, so a handler that changed a field would change the setting for every other request too. -->
アプリケーションが構築された後は、設定を読み取り専用として扱ってください。すべてのリクエストが同じ `config.Config` を共有するため、ハンドラーがフィールドを変更すると、他のすべてのリクエストの設定も変更されてしまいます。

<a name="the-built-in-settings"></a>
<!-- ## The built-in settings -->
## The built-in settings

<!-- Laravel's `config.Config` has a section for each part of the framework, and each field reads an environment variable. These are the settings most applications change: -->
Laravel の `config.Config` にはフレームワークの各部分に対応するセクションがあり、各フィールドは環境変数を読み取ります。ほとんどのアプリケーションで変更する設定は次のとおりです。

<!--
| Field | Variable | Default | What it sets |
| --- | --- | --- | --- |
| `App.Name` | `APP_NAME` | `Laravel` | Your application's name. |
| `App.Env` | `APP_ENV` | `production` | The [environment](#determining-the-current-environment) your application runs in. |
| `App.Debug` | `APP_DEBUG` | `false` | Whether error pages show details. |
| `App.URL` | `APP_URL` | `http://localhost` | The URL your application is served at. |
| `App.Key` | `APP_KEY` | none | The [encryption key](encryption.md#configuration). |
| `Server.Host` | `SERVER_HOST` | `127.0.0.1` | The address the server listens on. |
| `Server.Port` | `SERVER_PORT` | `8000` | The port the server listens on. |
| `Server.ShutdownTimeout` | `SERVER_SHUTDOWN_TIMEOUT` | `20` seconds | How long requests in progress may take to finish when the server [stops](lifecycle.md#shutting-down). |
| `Database.URL` | `DATABASE_URL` | none | The [database](database.md#configuration) to connect to. |
| `Session.Driver` | `SESSION_DRIVER` | `cookie` | Where [session](session.md#configuration) data is kept. |
| `Session.Lifetime` | `SESSION_LIFETIME` | `120` minutes | How long an idle session lasts. |
| `Cache.Store` | `CACHE_STORE` | `memory` | Where the [cache](cache.md#configuration) keeps its values. |
| `Filesystems.Default` | `FILESYSTEM_DISK` | `local` | The default [storage disk](filesystem.md#configuration). |
| `Log.Level` | `LOG_LEVEL` | `info` | The lowest [log level](logging.md#log-levels) that Laravel writes. |
| `Log.Format` | `LOG_FORMAT` | `text` | Whether log lines are `text` or `json`. |
| `Log.Channels` | `LOG_CHANNEL` | `stderr` | Where Laravel writes [log lines](logging.md#channels): `stderr`, `stdout`, `daily`, or a comma-separated list of them. |
| `Inertia.SSR` | `INERTIA_SSR` | `false` | Whether Inertia pages [render on the server](inertia.md#server-side-rendering) first. |
| `Mail.Mailer` | `MAIL_MAILER` | `log` | The [mailer](mail.md#mailers) that sends your email. |
| `Mail.FromAddress` | `MAIL_FROM_ADDRESS` | `hello@example.com` | The sender of every email that doesn't name its own. |
| `Queue.Default` | `QUEUE_CONNECTION` | `database` when `DATABASE_URL` is set, otherwise `sync` | The connection that Laravel pushes [jobs](queues.md#connections-and-queues) to. |
| `Redis.Connections["default"]` | `REDIS_URL`, `REDIS_DB` | `redis://127.0.0.1:6379`, database 0 | The [Redis connection](redis.md#connections) that your code, [sessions](session.md#redis-sessions), and the [redis queue](queues.md#redis) use. |
| `Tracing.Endpoint` | `OTEL_EXPORTER_OTLP_ENDPOINT` | none | The address Laravel exports [traces](tracing.md#exporting-traces) to, with `/v1/traces` added. |
-->
| フィールド | 変数 | デフォルト値 | 設定内容 |
| --- | --- | --- | --- |
| `App.Name` | `APP_NAME` | `Laravel` | アプリケーションの名前。 |
| `App.Env` | `APP_ENV` | `production` | アプリケーションが動作する[environment](#determining-the-current-environment)。 |
| `App.Debug` | `APP_DEBUG` | `false` | エラーページに詳細を表示するかどうか。 |
| `App.URL` | `APP_URL` | `http://localhost` | アプリケーションが提供される URL。 |
| `App.Key` | `APP_KEY` | なし | [encryption key](encryption.md#configuration)。 |
| `Server.Host` | `SERVER_HOST` | `127.0.0.1` | サーバーがリッスンするアドレス。 |
| `Server.Port` | `SERVER_PORT` | `8000` | サーバーがリッスンするポート。 |
| `Server.ShutdownTimeout` | `SERVER_SHUTDOWN_TIMEOUT` | `20` 秒 | サーバーが[stops](lifecycle.md#shutting-down)するときに、処理中のリクエストが完了するまでに許容される時間。 |
| `Database.URL` | `DATABASE_URL` | なし | 接続先の[database](database.md#configuration)。 |
| `Session.Driver` | `SESSION_DRIVER` | `cookie` | [session](session.md#configuration) データの保存場所。 |
| `Session.Lifetime` | `SESSION_LIFETIME` | `120` 分 | アイドル状態のセッションが存続する時間。 |
| `Cache.Store` | `CACHE_STORE` | `memory` | [cache](cache.md#configuration) が値を保持する場所。 |
| `Filesystems.Default` | `FILESYSTEM_DISK` | `local` | デフォルトの[storage disk](filesystem.md#configuration)。 |
| `Log.Level` | `LOG_LEVEL` | `info` | Laravel が書き込む最低の [log level](logging.md#log-levels)。 |
| `Log.Format` | `LOG_FORMAT` | `text` | ログ行が`text`か`json`か。 |
| `Log.Channels` | `LOG_CHANNEL` | `stderr` | Laravel が [log lines](logging.md#channels) を書き込む場所: `stderr`、`stdout`、`daily`、またはこれらのカンマ区切りリスト。 |
| `Inertia.SSR` | `INERTIA_SSR` | `false` | Inertiaページが最初に[render on the server](inertia.md#server-side-rendering)するかどうか。 |
| `Mail.Mailer` | `MAIL_MAILER` | `log` | メールを送信する[mailer](mail.md#mailers)。 |
| `Mail.FromAddress` | `MAIL_FROM_ADDRESS` | `hello@example.com` | 送信者が個別に指定されていないすべてのメールの送信者。 |
| `Queue.Default` | `QUEUE_CONNECTION` | `DATABASE_URL` が設定されている場合は `database`、それ以外は `sync` | Laravel が [jobs](queues.md#connections-and-queues) をプッシュする接続。 |
| `Redis.Connections["default"]` | `REDIS_URL`, `REDIS_DB` | `redis://127.0.0.1:6379`, データベース 0 | コード、[sessions](session.md#redis-sessions)、および[redis queue](queues.md#redis)が使用する[Redis connection](redis.md#connections)。 |
| `Tracing.Endpoint` | `OTEL_EXPORTER_OTLP_ENDPOINT` | なし | Laravel が [traces](tracing.md#exporting-traces) をエクスポートする宛先アドレス。`/v1/traces` が追加されます。 |

<!-- The `config` package's documentation lists every field with the variable it reads, and each feature's guide covers its own settings. -->
`config` パッケージのドキュメントには、すべてのフィールドと、それぞれが読み取る変数が記載されており、各機能のガイドでは、その機能の設定について説明しています。

<a name="changing-laravels-configuration"></a>
<!-- ## Changing Laravel's configuration -->
## Changing Laravel's configuration

<!-- Environment variables cover most settings, but a few settings need code, such as a second database connection or a storage disk of your own. For those, give your options a `Configure` function in `bootstrap/app.go`. Laravel calls `Configure` with the configuration it built from your environment, and your function changes the fields it needs: -->
ほとんどの設定は環境変数で指定できますが、2 つ目のデータベース接続や独自のストレージディスクなど、一部の設定にはコードが必要です。その場合は、`bootstrap/app.go` でオプションに `Configure` 関数を指定します。Laravel は環境から構築した設定を渡して `Configure` を呼び出し、その関数が必要なフィールドを変更します。

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"
)

func Options() laravel.Options {
	return laravel.Options{
		Configure: configure,
		// ...
	}
}

func configure(cfg *config.Config, env *config.Env) {
	cfg.Database.Connections = map[string]config.Connection{
		"reporting": {URL: env.String("REPORTING_DATABASE_URL", "")},
	}
	cfg.Filesystems.Disks["documents"] = config.LocalDisk{Root: "storage/app/documents"}
}
```

<!-- In this example, `configure` adds a `reporting` database connection and a `documents` disk. It reads `REPORTING_DATABASE_URL` from `env`, as [your own settings](#your-own-settings) do, and if `configure` reads a variable it can't parse, your application stops before it starts and lists the problem with Laravel's own errors. Each feature's guide shows the fields you may set here, such as [named database connections](database.md#using-more-than-one-database) and [storage disks](filesystem.md#configuration). -->
この例では、`configure` が `reporting` データベース接続と `documents` ディスクを追加します。[your own settings](#your-own-settings) と同じように、`env` から `REPORTING_DATABASE_URL` を読み取ります。`configure` が解析できない変数を読み取った場合、アプリケーションは起動前に停止し、Laravel 自体のエラーとともに問題を一覧表示します。各機能のガイドには、[named database connections](database.md#using-more-than-one-database) や [storage disks](filesystem.md#configuration) など、ここで設定できるフィールドが記載されています。

<!-- Laravel runs `configure` in your tests too, on the [test configuration](#configuration-in-tests). Your tests keep their own database and environment, and still have the connections and disks that `configure` adds. -->
Laravel はテストでも、[test configuration](#configuration-in-tests) に対して `configure` を実行します。テストは独自のデータベースと環境を維持しながら、`configure` が追加する接続とディスクも利用できます。

<a name="your-own-settings"></a>
<!-- ## Your own settings -->
## Your own settings

<!-- When your application calls a third-party service such as Stripe, it needs the service's key, and perhaps settings of its own, such as the currency to charge in. Read those settings from the same environment Laravel reads, so they come from `.env` on your machine and from the process's environment on your servers. -->
アプリケーションが Stripe などのサードパーティサービスを呼び出す場合、そのサービスのキーが必要です。また、請求に使用する通貨など、アプリケーション独自の設定が必要になることもあります。これらの設定は Laravel が読み取るのと同じ環境から読み取ることで、ローカルマシンでは `.env` から、サーバーではプロセスの環境から取得されます。

<!-- Laravel passes that environment to `services.New`, the function that builds your application's [services](structure.md#the-services-directory). Read each setting where you build the service that uses it. For example, to add a billing client, add a field to `Services` and set it from the environment in `services/services.go`: -->
Laravel はその環境を、アプリケーションの [services](structure.md#the-services-directory) を構築する関数である `services.New` に渡します。各設定は、それを使用するサービスを構築する場所で読み取ります。たとえば、請求クライアントを追加するには、`Services` にフィールドを追加し、`services/services.go` で環境からその値を設定します。

```go
package services

import (
	"context"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"

	"app/billing"
)

type Services struct {
	Billing *billing.Client
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		Billing: billing.NewClient(
			env.String("STRIPE_KEY", ""),
			env.String("BILLING_CURRENCY", "usd"),
		),
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
```

<!-- Here `app/billing` stands for a package of your own. New applications already have the `From` function, which returns your services from a context. -->
ここで、`app/billing` は独自のパッケージを表します。新しいアプリケーションには、コンテキストからサービスを返す `From` 関数がすでに用意されています。

<!-- The `String`, `Int`, and `Bool` methods return the fallback you give them when the variable isn't set, and `List` splits a comma-separated value into a slice. If a variable holds a value they can't read, such as `BILLING_RETRIES=many` for `Int`, they also return the fallback, and your application refuses to start with an error that lists every invalid variable your services read. For a setting with a type of its own, such as a length of time, `config.Value` takes a function that parses the variable's text: -->
`String`、`Int`、`Bool` メソッドは、変数が設定されていない場合に指定されたフォールバック値を返し、`List` はカンマ区切りの値をスライスに分割します。`Int` に対する `BILLING_RETRIES=many` のように、変数に読み取れない値が含まれている場合もフォールバック値を返し、アプリケーションはサービスが読み取った無効な変数をすべて列挙するエラーを出して起動を拒否します。時間の長さなど、独自の型を持つ設定の場合、`config.Value` は変数のテキストを解析する関数を受け取ります。

```go
timeout := config.Value(env, "BILLING_TIMEOUT", 10*time.Second, time.ParseDuration)
```

<!-- Give a secret such as `STRIPE_KEY` an empty fallback, and have the code that uses the secret return an error that names the variable when it's empty. Don't make `services.New` fail when a secret is missing. Laravel builds your services for every command, so on a fresh clone with no `.env` file yet, `key:generate` would fail before it could create one. -->
`STRIPE_KEY` のようなシークレットには空のフォールバック値を指定し、そのシークレットを使用するコードでは、値が空の場合に変数名を含むエラーを返すようにしてください。シークレットがない場合に `services.New` が失敗するようにはしないでください。Laravel はすべてのコマンドでサービスを構築するため、クローン直後でまだ `.env` ファイルがない状態では、`key:generate` がファイルを作成する前に失敗してしまいます。

<!-- Your code reaches its settings through the services. `services.From` returns them from the context your code receives, so a [handler](handlers.md#handlers-with-dependencies) passes `r`, and a [job](queues.md#services-in-jobs), a command, or a listener passes its `ctx`. For example, this handler lists the invoices from the billing client: -->
コードはサービスを通じて設定にアクセスします。`services.From` はコードが受け取るコンテキストから設定を返すため、[handler](handlers.md#handlers-with-dependencies) は `r` を渡し、[job](queues.md#services-in-jobs)、コマンド、リスナーはそれぞれの `ctx` を渡します。たとえば、次のハンドラーは請求クライアントから取得した請求書の一覧を返します。

```go
package invoices

import (
	"github.com/laravel/go-framework/web"

	"app/services"
)

func Index(r *web.Request) *web.Response {
	invoices, err := services.From(r).Billing.Invoices(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(invoices)
}
```

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- `APP_DEBUG` controls how much the visitor sees when something goes wrong. With debug mode on, a server error's [error page](errors.md#debug-mode) shows the error's message and type, and a panic's stack. With debug mode off, the page says only "Server Error". Your application's `.env.example` turns debug mode on for local development, and debug mode stays off unless you turn it on. -->
`APP_DEBUG` は、問題が発生したときに訪問者に表示する情報の量を制御します。デバッグモードが有効な場合、サーバーエラーの [error page](errors.md#debug-mode) にはエラーのメッセージと型、およびパニックのスタックが表示されます。デバッグモードが無効な場合、ページには「サーバーエラー」とだけ表示されます。アプリケーションの `.env.example` はローカル開発用にデバッグモードを有効にします。デバッグモードは、自分で有効にしない限り無効のままです。

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. Debug pages can show your users sensitive details about your application.
-->
> [!WARNING]
> 本番環境では、必ず `APP_DEBUG` を `false` に設定してください。デバッグページには、アプリケーションに関する機密情報がユーザーに表示される可能性があります。

<a name="the-base-path"></a>
<!-- ## The base path -->
## The base path

<!-- Your application keeps its files in the `public` and `storage` directories. To build a path to a file in one of them, use the `App` section's `StoragePath` and `PublicPath` methods, which join their arguments onto the directory: -->
アプリケーションはファイルを `public` ディレクトリと `storage` ディレクトリに保存します。これらのディレクトリ内のファイルへのパスを組み立てるには、`App` セクションの `StoragePath` メソッドと `PublicPath` メソッドを使用します。これらのメソッドは、引数をディレクトリのパスに結合します。

```go
invoice := config.From(ctx).App.StoragePath("app", "invoices", "1234.pdf")
logo := config.From(ctx).App.PublicPath("images", "logo.svg")
```

<!-- Laravel looks for these directories in your application's base path, and resolves the relative paths you give to [`web.File` and `web.Download`](responses.md#files) against the base path too. While you develop, the base path is the directory that holds your `go.mod` file, whichever directory you run `go run` or `go test` from. A deployed binary has no `go.mod` file beside it, so its base path is the directory you start it from. -->
Laravel はアプリケーションのベースパス内でこれらのディレクトリを探し、[`web.File` and `web.Download`](responses.md#files) に渡した相対パスもベースパスを基準に解決します。開発中は、どのディレクトリから `go run` や `go test` を実行しても、`go.mod` ファイルがあるディレクトリがベースパスになります。デプロイされたバイナリには同じディレクトリに `go.mod` ファイルがないため、バイナリを起動したディレクトリがベースパスになります。

<!-- If a process manager starts your binary from somewhere else, set `APP_BASE_PATH` to the directory that holds `public` and `storage`: -->
プロセスマネージャーが別の場所からバイナリを起動する場合は、`APP_BASE_PATH` を `public` と `storage` があるディレクトリに設定してください。

```ini
APP_BASE_PATH=/var/www/app
```

<!-- You may set `APP_BASE_PATH` in your `.env` file, too. Laravel still reads `.env` from the directory that holds `go.mod`, or from the directory you start a deployed binary in, rather than from the base path. -->
`.env` ファイルで `APP_BASE_PATH` を設定することもできます。その場合でも、Laravel はベースパスからではなく、`go.mod` があるディレクトリ、またはデプロイされたバイナリを起動したディレクトリから `.env` を読み込みます。

<a name="configuration-in-tests"></a>
<!-- ## Configuration in tests -->
## Configuration in tests

<!-- Your tests shouldn't depend on the `.env` file of the machine they run on. So [`laraveltest.New`](testing.md#configuring-your-tests) ignores `.env` and builds your application with a configuration made for tests: the environment is `testing`, debug mode is on, each test gets a new encryption key, and sessions are kept in memory. -->
テストは、実行するマシンの `.env` ファイルに依存すべきではありません。そのため、[`laraveltest.New`](testing.md#configuring-your-tests) は `.env` を無視し、テスト用の設定でアプリケーションを構築します。環境は `testing`、デバッグモードは有効で、各テストに新しい暗号化キーが割り当てられ、セッションはメモリ内に保持されます。

<!-- To test behavior that depends on a setting, start from `laraveltest.Config` and change the field. For example, this test checks that the welcome page shows the application's name: -->
設定に依存する動作をテストするには、`laraveltest.Config` を基にフィールドを変更します。たとえば、次のテストでは、ウェルカムページにアプリケーション名が表示されることを確認します:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/laraveltest"

	"app/bootstrap"
)

func TestTheWelcomePageShowsTheApplicationName(t *testing.T) {
	options := bootstrap.Options()
	options.Config = laraveltest.Config()
	options.Config.App.Name = "Bookings"

	client := laraveltest.New(t, options)

	client.Get("/").AssertOK().AssertProp("name", "Bookings")
}
```
