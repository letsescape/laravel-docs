<!-- # Configuration -->
# Configuration

- [Introduction](#introduction)
- [Environment configuration](#environment-configuration)
    - [Determining the current environment](#determining-the-current-environment)
    - [The built-in settings](#the-built-in-settings)
- [Changing Laravel's configuration](#changing-laravels-configuration)
    - [Reading environment variables](#reading-environment-variables)
    - [Accessing configuration values](#accessing-configuration-values)
- [Your own settings](#your-own-settings)
- [Debug mode](#debug-mode)
- [The base path](#the-base-path)
- [Configuration in tests](#configuration-in-tests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Your application needs settings that differ between your machine and your servers, such as your database credentials, your mail server, and the keys for the services you call. Laravel reads most of these settings from environment variables, so you rarely need to write any configuration code. -->
アプリケーションには、データベースの認証情報、メールサーバー、利用するサービスのキーなど、手元のマシンとサーバーで異なる設定が必要です。Laravelはその多くを環境変数から読み取るため、設定コードを書く必要はほとんどありません。

<!-- When a setting needs more than a variable, such as a second database connection, you change it in a `Configure` function of your own. Laravel gives your code its settings as a typed `config.Config` struct, so a misspelled setting fails to compile instead of quietly reading an empty value. -->
2つ目のデータベース接続など、変数だけでは足りない設定は、独自の `Configure` 関数で変更します。Laravelは設定を型付きの `config.Config` 構造体としてコードに渡すため、設定名を誤記すると、黙って空の値を読むのではなくコンパイルに失敗します。

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- It's often helpful to have different settings depending on where your application runs. For example, you may use the memory cache on your machine and Redis in production. -->
アプリケーションの実行場所に応じて設定を変えると便利です。たとえば、手元のマシンではメモリキャッシュを使い、本番環境ではRedisを使えます。

<!-- Laravel reads your environment variables from the `.env` file in your application's root directory. A new application includes a `.env.example` file with the most common variables, and the installer copies it to `.env` for you. If you work with a team, keep `.env.example` up to date with placeholder values, so everyone can see which variables the application needs. -->
Laravelは、アプリケーションのルートディレクトリにある `.env` ファイルから環境変数を読み取ります。新しいアプリケーションには、よく使う変数を含む `.env.example` があり、インストーラが `.env` にコピーします。チームで作業する場合は、必要な変数を全員が把握できるよう、仮の値を入れた `.env.example` を最新に保ってください。

<!-- Variables set by your server or process manager take precedence over `.env`, so in production you may set them there instead. When your application starts, Laravel also copies the `.env` file's variables into the process's environment, so a library that calls `os.Getenv`, such as a payment provider's SDK, sees them too. -->
サーバーやプロセスマネージャで設定した変数は `.env` より優先されるため、本番環境ではそちらで設定できます。アプリケーションの起動時、Laravelは `.env` の変数をプロセスの環境にもコピーするため、決済プロバイダのSDKなど、`os.Getenv` を呼ぶライブラリでも読み取れます。

> [!WARNING]
> `.env` ファイルには暗号化キーやデータベースのパスワードなどの秘密情報があるため、ソース管理にコミットしないでください。

<!-- Wrap a value that contains spaces in double quotes. A value may refer to another variable as `${NAME}`. If a value contains a `$`, such as a password, place it in single quotes to keep it as written: -->
空白を含む値は二重引用符で囲みます。`${NAME}` で別の変数を参照できます。パスワードなど `$` を含む値は、記述どおりに保つため単一引用符で囲みます。

```ini
APP_NAME="My Application"
MAIL_FROM_NAME="${APP_NAME} Support"
DATABASE_URL='postgres://app:s3cr$t@127.0.0.1/app'
```

<a name="determining-the-current-environment"></a>
<!-- ### Determining the current environment -->
### Determining the current environment

<!-- The `APP_ENV` variable names the environment your application runs in. Set it to `local` on your machine and `production` on your servers. When `APP_ENV` isn't set, your application runs as `production`. -->
`APP_ENV` 変数は、アプリケーションの実行環境名を指定します。手元のマシンでは `local`、サーバーでは `production` に設定します。`APP_ENV` を設定しない場合、`production` として実行します。

<!-- Laravel is more careful in production. For example: -->
Laravelは本番環境でより慎重に動作します。たとえば、次のようになります。

<!--
- Commands that can destroy data, such as [`migrate`](migrations.md#running-migrations-in-production), ask you to confirm before they run.
- Laravel [only answers requests](middleware.md#trusting-hosts) for the host in your `APP_URL` and its subdomains.
-->
- [`migrate`](migrations.md#running-migrations-in-production) など、データを破壊しうるコマンドは実行前に確認を求めます。
- Laravelは、`APP_URL` のホストとそのサブドメインに対して [only answers requests](middleware.md#trusting-hosts) を適用します。

<!-- You may also [run scheduled tasks](scheduling.md#additional-constraints) only in certain environments. Your tests always run in the `testing` environment. -->
特定の環境でだけ [run scheduled tasks](scheduling.md#additional-constraints) することもできます。テストは常に `testing` 環境で実行されます。

<!-- You may check the environment anywhere your code has a context, such as in a handler. The `config` package has constants for `local`, `testing`, `staging`, and `production`: -->
ハンドラなど、コンテキストがあるコードならどこでも環境を確認できます。`config` パッケージには、`local`、`testing`、`staging`、`production` の定数があります。

```go
env := config.From(r).App.Env

if env == config.Local {
	// The environment is local...
}

if env == config.Local || env == config.Staging {
	// The environment is either local or staging...
}
```

<a name="the-built-in-settings"></a>
<!-- ### The built-in settings -->
### The built-in settings

<!-- Each part of the framework has a section of `config.Config`, and each of its fields reads an environment variable. These are the settings most applications change: -->
フレームワークの各部分には `config.Config` の対応するセクションがあり、各フィールドが環境変数を読み取ります。多くのアプリケーションで変更する設定は次のとおりです。

| フィールド | 変数 | デフォルト | 設定内容 |
| --- | --- | --- | --- |
| `App.Name` | `APP_NAME` | `Laravel` | アプリケーション名。 |
| `App.Env` | `APP_ENV` | `production` | アプリケーションの実行 [environment](#determining-the-current-environment)。 |
| `App.Debug` | `APP_DEBUG` | `false` | エラーページで [details](#debug-mode) を表示するか。 |
| `App.URL` | `APP_URL` | `http://localhost` | アプリケーションを提供するURL。 |
| `App.Key` | `APP_KEY` | なし | [encryption key](encryption.md#configuration)。 |
| `Server.Host` | `SERVER_HOST` | `127.0.0.1` | サーバーが待ち受けるアドレス。 |
| `Server.Port` | `SERVER_PORT` | `8000` | サーバーが待ち受けるポート。 |
| `Database.URL` | `DATABASE_URL` | なし | 接続先の [database](database.md#configuration)。 |
| `Database.WriteURL` | `DB_WRITE_URL` | `DATABASE_URL` | 接続に [read replicas](database.md#read-and-write-connections) がある場合、書き込みとトランザクションが使うデータベース。 |
| `Database.ReadHosts` | `DB_READ_HOSTS` | なし | ホストまたは完全なURLをカンマで区切った [read replicas](database.md#read-and-write-connections)。 |
| `Database.Sticky` | `DB_STICKY` | `false` | 書き込み後の読み取りで [for the rest of the request](database.md#read-and-write-connections) の間、プライマリを使うか。 |
| `Session.Driver` | `SESSION_DRIVER` | `cookie` | [session](session.md#configuration) データの保存先。 |
| `Session.Lifetime` | `SESSION_LIFETIME` | `120` 分 | アイドル状態のセッションの有効期間。 |
| `Cache.Store` | `CACHE_STORE` | `memory` | [cache](cache.md#configuration) の値の保存先。 |
| `Cache.Connection` | `DB_CACHE_CONNECTION` | デフォルトのデータベース | [`database` cache store](cache.md#the-database-store) の接続。[`cfg.Database.Connections`](database.md#using-more-than-one-database) のいずれか。 |
| `Cache.LockConnection` | `DB_CACHE_LOCK_CONNECTION` | `Cache.Connection` | `database` キャッシュストアの [locks](cache.md#atomic-locks) 用の接続。 |
| `Filesystems.Default` | `FILESYSTEM_DISK` | `local` | デフォルトの [storage disk](filesystem.md#configuration)。 |
| `Log.Level` | `LOG_LEVEL` | `info` | Laravelが記録する最小の [log level](logging.md#log-levels)。 |
| `Log.Channels` | `LOG_CHANNEL` | `stderr` | Laravelが [log lines](logging.md#channels) を出力する先。`stderr`、`stdout`、`daily`、またはそれらをカンマで区切ったリスト。 |
| `Mail.Mailer` | `MAIL_MAILER` | `log` | メールを送信する [mailer](mail.md#mailers)。 |
| `Queue.Default` | `QUEUE_CONNECTION` | `DATABASE_URL` があれば `database`、なければ `sync` | Laravelが [jobs](queues.md#connections-and-queues) を投入する接続。 |
| `Redis.Connections["default"]` | `REDIS_URL` | `redis://127.0.0.1:6379` | コード、セッション、キューが使う [Redis connection](redis.md#configuration)。 |
| `Inertia.SSR` | `INERTIA_SSR` | `false` | Inertiaページを最初に [render on the server](inertia.md#server-side-rendering) するか。 |

<!-- The `config` package's documentation lists every field with the variable it reads, and each feature's guide covers its own settings. -->
`config` パッケージのドキュメントには、すべてのフィールドと読み取る変数が記載され、各機能のガイドではそれぞれの設定を説明しています。

<a name="changing-laravels-configuration"></a>
<!-- ## Changing Laravel's configuration -->
## Changing Laravel's configuration

<!-- Environment variables cover most settings, but some need code, such as a second database connection or a storage disk of your own. For those, give your options a `Configure` function in `bootstrap/app.go`. Laravel calls the function with the configuration it built from your environment, and the function changes only the fields it needs. -->
ほとんどの設定は環境変数で対応できますが、2つ目のデータベース接続や独自のストレージディスクなどにはコードが必要です。その場合は、`bootstrap/app.go` のオプションに `Configure` 関数を指定します。Laravelは環境から構成した設定を関数に渡し、関数は必要なフィールドだけを変更します。

<!-- For example, to add a second database connection for a reporting database, add the connection to `cfg.Database.Connections`: -->
たとえば、レポート用データベースを2つ目の接続として追加するには、`cfg.Database.Connections` に接続を追加します。

```go
// bootstrap/app.go
package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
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
}
```

<!-- By the time `configure` runs, `cfg` already holds your default connection from `DATABASE_URL`, along with every other setting your environment sets. The [database guide](database.md#using-more-than-one-database) covers connections in detail. -->
`configure` の実行時点で、`cfg` には `DATABASE_URL` のデフォルト接続と、環境で設定したほかのすべての設定がすでに入っています。接続の詳細は [database guide](database.md#using-more-than-one-database) を参照してください。

<!-- Laravel runs `configure` in your tests too, on the [test configuration](#configuration-in-tests), so your tests have the same connections and disks as your application. -->
Laravelはテストでも [test configuration](#configuration-in-tests) に対して `configure` を実行するため、テストにもアプリケーションと同じ接続とディスクが用意されます。

<a name="reading-environment-variables"></a>
<!-- ### Reading environment variables -->
### Reading environment variables

<!-- The `configure` function reads variables through its `env` argument. The `String`, `Int`, and `Bool` methods return the fallback you give them when the variable isn't set, or when it's empty, such as `REPORTING_DATABASE_URL=`. `List` splits a comma-separated value into a slice of strings: -->
`configure` 関数は、`env` 引数を通じて変数を読み取ります。`String`、`Int`、`Bool` は、変数が未設定か、`REPORTING_DATABASE_URL=` のように空の場合、指定した代替値を返します。`List` はカンマ区切りの値を文字列のスライスに分割します。

```go
lifetime := env.Int("SESSION_LIFETIME", 120)
domain := env.String("SESSION_DOMAIN", "")
key := env.Require("STRIPE_KEY")
roles := env.List("ADMIN_ROLES") // ADMIN_ROLES=admin,editor gives ["admin", "editor"]
```

<!-- Use `Require` for a variable your application can't start without; if it isn't set, Laravel reports it alongside any other invalid variables at startup. -->
その変数なしではアプリケーションを起動できない場合は `Require` を使い、未設定ならLaravelが起動時にほかの無効な変数とともに報告します。

<!-- For a setting with a type of its own, such as a length of time, `env.Value` takes a function that parses the variable's text: -->
時間の長さなど、独自の型を持つ設定には、変数のテキストを解析する関数を `env.Value` に渡します。

```go
timeout := env.Value("REPORTING_TIMEOUT", 10*time.Second, time.ParseDuration)
```

<!-- When a variable has a value that doesn't make sense, such as `APP_DEBUG=maybe`, your application refuses to start and lists every problem, including those in the variables your own code reads: -->
`APP_DEBUG=maybe` のように変数の値が不適切な場合、アプリケーションは起動を拒否し、独自のコードが読み取る変数も含めて、すべての問題を列挙します。

```text
config: APP_DEBUG is set to "maybe", which isn't true or false
config: SERVER_PORT is set to "http", which isn't a port from 1 to 65535
```

<a name="accessing-configuration-values"></a>
<!-- ### Accessing configuration values -->
### Accessing configuration values

<!-- You may read your configuration anywhere in your application, such as in a handler, middleware, a job, or a command, by calling `config.From` with the [context](context.md) your code receives. Each part of the framework has its own section, such as `App`, `Session`, or `Mail`, and each setting is a field on it. In a handler, pass the request: -->
ハンドラ、ミドルウェア、ジョブ、コマンドなど、アプリケーションのどこでも、受け取った [context](context.md) を `config.From` に渡して設定を読み取れます。フレームワークの各部分には `App`、`Session`、`Mail` などのセクションがあり、各設定はそのフィールドです。ハンドラではリクエストを渡します。

```go
package welcome

import (
	"go.laravel.com/config"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	return web.Text("Welcome to " + config.From(r).App.Name)
}
```

<!-- Settings you add for your own application, such as your Stripe key, live on your application's services instead, as [your own settings](#your-own-settings) describes. -->
Stripeのキーなど、アプリケーション用に追加した設定は、[your own settings](#your-own-settings) の説明どおり、アプリケーションのサービスに保持します。

<!-- The functions that register your [routes](routing.md) and [customize your middleware](middleware.md#customizing-the-defaults) are the exception. They run while Laravel builds your application, before any request arrives, so they have no context to pass to `config.From`. Instead, they receive the configuration as their second argument. The configuration is complete by then, so a routes function may use it to decide what to register, such as a route you only want on your machine: -->
[routes](routing.md) を登録する関数や [customize your middleware](middleware.md#customizing-the-defaults) を行う関数は例外です。リクエストが到着する前、Laravelがアプリケーションを構成するときに実行するため、`config.From` に渡すコンテキストがありません。代わりに、第2引数で設定を受け取ります。その時点で設定は完成しているため、ルート関数は手元のマシンでだけ必要なルートなど、登録対象の判断に使えます。

```go
// routes/web.go
func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", welcome.Show)

	if cfg.App.Env == config.Local {
		route.Get("/mail-preview", mailpreview.Show)
	}
}
```

<!-- Every request shares the same `config.Config`, so treat it as read-only once your application is built. A handler that changed a field would change the setting for every other request too. -->
すべてのリクエストが同じ `config.Config` を共有するため、アプリケーションの構成後は読み取り専用として扱ってください。ハンドラがフィールドを変更すると、ほかのすべてのリクエストの設定も変わります。

<a name="your-own-settings"></a>
<!-- ## Your own settings -->
## Your own settings

<!-- When your application calls a third-party service such as Stripe, it needs the service's key, and perhaps settings of its own, such as how long to wait for a response. Read those settings from the same environment Laravel reads, so they come from `.env` on your machine and from the process's environment on your servers. -->
Stripeなどの外部サービスを呼ぶには、そのサービスのキーが必要で、応答の待ち時間など独自の設定も必要になる場合があります。Laravelと同じ環境から読み取れば、手元では `.env`、サーバーではプロセスの環境から取得できます。

<!-- Laravel passes that environment to `services.New`, the function in `services/services.go` that builds your application's [services](services.md). Read each setting where you build the service that uses it. For a few settings without a dedicated client, you may define a small struct directly in `services/services.go`, add a field to `Services`, and set it from the environment: -->
Laravelは、アプリケーションの [services](services.md) を構成する `services/services.go` の `services.New` 関数に環境を渡します。各設定は、それを使うサービスを構成する場所で読み取ります。専用クライアントのない少数の設定なら、`services/services.go` に小さな構造体を直接定義し、`Services` にフィールドを追加して環境から設定できます。

```go
// services/services.go
package services

import (
	"context"
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/config"
)

type Services struct {
	Stripe Stripe
}

type Stripe struct {
	// Key is Stripe's secret key.
	Key string
	// Timeout is how long to wait for Stripe before giving up.
	Timeout time.Duration
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		Stripe: Stripe{
			Key:     env.String("STRIPE_KEY", ""),
			Timeout: time.Duration(env.Int("STRIPE_TIMEOUT", 10)) * time.Second,
		},
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
```

<!-- New applications already have the `From` function, which returns your services from a context. The `env` argument has the same [methods](#reading-environment-variables) as `configure`'s. If a variable holds a value they can't read, such as `STRIPE_TIMEOUT=soon`, your application refuses to start and lists the problem. Once an integration grows into a full client of its own, move it to its own package and wire it in `services.New`, as the services guide's section on [organizing services as your application grows](services.md#organizing-services-as-your-application-grows) describes. -->
新しいアプリケーションには、コンテキストからサービスを返す `From` 関数がすでにあります。`env` 引数は `configure` と同じ [methods](#reading-environment-variables) を持ちます。`STRIPE_TIMEOUT=soon` のように読み取れない値があると、アプリケーションは起動を拒否して問題を列挙します。連携機能が専用の完全なクライアントに成長したら、サービスガイドの [organizing services as your application grows](services.md#organizing-services-as-your-application-grows) に従い、独立したパッケージに移して `services.New` で接続します。

<!-- The `Timeout` field shows how to read a length of time. Environment variables hold plain text, so `time.Second` says that `STRIPE_TIMEOUT=30` means 30 seconds. Without the variable, the timeout is 10 seconds. The field always holds a `time.Duration` that you may pass straight to the [HTTP client](http-client.md), as the handler below does. -->
`Timeout` フィールドは、時間の長さを読み取る方法を示しています。環境変数は単なるテキストなので、`time.Second` によって `STRIPE_TIMEOUT=30` を30秒として扱います。変数がなければ、タイムアウトは10秒です。フィールドは常に `time.Duration` を保持するため、下のハンドラのように [HTTP client](http-client.md) に直接渡せます。

<!-- To use your settings in a handler, pass the request to `services.From`: -->
ハンドラで設定を使うには、`services.From` にリクエストを渡します。

```go
package payments

import (
	"net/url"

	"go.laravel.com/httpclient"
	"go.laravel.com/web"

	"app/services"
)

func Store(r *web.Request) *web.Response {
	stripe := services.From(r).Stripe

	_, err := httpclient.Token(stripe.Key).
		Timeout(stripe.Timeout).
		Form(url.Values{"amount": {"2000"}, "currency": {"usd"}}).
		Post(r, "https://api.stripe.com/v1/payment_intents")
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- Elsewhere, such as in a [job](queues.md#services-in-jobs) or a command, pass the `ctx` your code receives: -->
[job](queues.md#services-in-jobs) やコマンドなど、ほかの場所では受け取った `ctx` を渡します。

```go
key := services.From(ctx).Stripe.Key
```

> [!NOTE]
> `STRIPE_KEY` などの秘密情報には空の代替値を指定し、使用するコードで空なら変数名を示すエラーを返してください。秘密情報がないことを理由に `services.New` を失敗させないでください。Laravelはすべてのコマンドでサービスを構成するため、`.env` がまだない新規クローンでは、`key:generate` がファイルを作成する前に失敗してしまいます。

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- `APP_DEBUG` controls how much the user sees when something goes wrong. With debug mode on, a server error's [error page](errors.md#debug-mode) shows the error's message and type, and a panic's stack. With debug mode off, the page says only "Server Error". Debug mode also picks up changes to your views without a restart. Your application's `.env.example` turns debug mode on for local development. -->
`APP_DEBUG` は、問題が起きたときにユーザーに表示する情報量を制御します。デバッグモードが有効な場合、サーバーエラーの [error page](errors.md#debug-mode) にエラーのメッセージと型、パニックのスタックを表示します。無効な場合は "Server Error" だけを表示します。デバッグモードでは、再起動せずにビューの変更も反映します。アプリケーションの `.env.example` は、ローカル開発用にデバッグモードを有効にしています。

> [!WARNING]
> 本番環境では、常に `APP_DEBUG` を `false` にしてください。デバッグページは、アプリケーションの機密情報をユーザーに表示する可能性があります。

<a name="the-base-path"></a>
<!-- ## The base path -->
## The base path

<!-- Your application keeps its files in the `public` and `storage` directories. To build a path to a file in one of them, use the `App` section's `StoragePath` and `PublicPath` methods, which join their arguments onto the directory: -->
アプリケーションは `public` と `storage` ディレクトリにファイルを保持します。その中のファイルへのパスを作るには、引数をディレクトリに結合する `App` セクションの `StoragePath` と `PublicPath` メソッドを使います。

```go
app := config.From(ctx).App

invoice := app.StoragePath("app", "invoices", "1234.pdf")
logo := app.PublicPath("images", "logo.svg")
```

<!-- Laravel looks for these directories in your application's base path, and resolves the relative paths you give to [`web.File` and `web.Download`](responses.md#files) against it too. While you develop, the base path is the directory that holds your `go.mod` file, whichever directory you run `laravel` or `go test` from. A deployed binary has no `go.mod` file beside it, so its base path is the directory you start it from. -->
Laravelはアプリケーションのベースパスでこれらのディレクトリを探し、[`web.File` and `web.Download`](responses.md#files) に渡す相対パスもそこを基準に解決します。開発中は、どのディレクトリから `laravel` や `go test` を実行しても、`go.mod` のあるディレクトリがベースパスです。デプロイしたバイナリの隣には `go.mod` がないため、起動したディレクトリがベースパスになります。

<!-- If a process manager starts your binary from somewhere else, set `APP_BASE_PATH` to the directory that holds `public` and `storage`: -->
プロセスマネージャが別の場所からバイナリを起動する場合は、`APP_BASE_PATH` を `public` と `storage` のあるディレクトリに設定します。

```ini
APP_BASE_PATH=/var/www/app
```

<!-- You may set `APP_BASE_PATH` in your server's environment or in your `.env` file. Laravel still reads `.env` from the directory that holds `go.mod`, or from the directory you start a deployed binary in, rather than from the base path. -->
`APP_BASE_PATH` はサーバーの環境または `.env` ファイルで設定できます。Laravelは引き続き、ベースパスではなく、`go.mod` のあるディレクトリ、またはデプロイしたバイナリを起動したディレクトリから `.env` を読み取ります。

<a name="configuration-in-tests"></a>
<!-- ## Configuration in tests -->
## Configuration in tests

<!-- Each test gets a configuration of its own, so changing a setting in one test never affects another. Tests read your `.env` file (or `.env.testing` when present) and apply the overrides in `tests/tests.go`. The [testing guide](testing.md#configuring-your-tests) lists the overrides new applications start with. -->
各テストは専用の設定を持つため、あるテストの変更が別のテストに影響することはありません。テストは `.env`（存在する場合は `.env.testing`）を読み、`tests/tests.go` の上書きを適用します。新しいアプリケーションの初期の上書き設定は、[testing guide](testing.md#configuring-your-tests) に記載されています。

<!-- To change a variable for one test, pass `laraveltest.Env` to `tests.New`. It applies to both Laravel's settings and your [own settings](#your-own-settings). For example, this test checks that the welcome page shows the application's name: -->
1つのテストで変数を変更するには、`tests.New` に `laraveltest.Env` を渡します。Laravelの設定と [own settings](#your-own-settings) の両方に適用されます。たとえば、このテストはウェルカムページにアプリケーション名が表示されることを確認します。

```go
package feature_test

import (
	"testing"

	"go.laravel.com/laraveltest"

	"app/tests"
)

func TestTheWelcomePageShowsTheApplicationName(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"APP_NAME": "Bookings",
	}))

	client.Get("/").AssertOK().AssertProp("name", "Bookings")
}
```

<!-- `laraveltest.Env` changes only the variables you name. Every other setting keeps its value from `.env` and `tests/tests.go`. -->
`laraveltest.Env` は指定した変数だけを変更します。それ以外の設定は、`.env` と `tests/tests.go` の値を維持します。
