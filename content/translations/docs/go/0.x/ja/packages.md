<!-- # Package Development -->
# Package Development

- [Introduction](#introduction)
- [Creating a package](#creating-a-package)
- [The Register method](#the-register-method)
    - [What a package can add](#what-a-package-can-add)
    - [Registering additional packages](#registering-additional-packages)
    - [Custom registrar builders](#custom-registrar-builders)
- [Installing a package](#installing-a-package)
    - [Adding the module](#adding-the-module)
    - [Listing the package](#listing-the-package)
- [Configuration](#configuration)
- [Services](#services)
- [Routes](#routes)
- [Middleware](#middleware)
- [Views](#views)
- [Assets](#assets)
    - [Building assets with Vite](#building-assets-with-vite)
- [Migrations](#migrations)
    - [Seeders](#seeders)
- [Commands and scheduled tasks](#commands)
- [Feature flags](#feature-flags)
- [Errors](#errors)
- [Logging](#logging)
- [Checks at startup](#checks-at-startup)
- [Testing packages](#testing-packages)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Packages are the primary way to extend Laravel with reusable functionality, from a client for a payment provider to a full admin panel with its own routes, views, and database tables. -->
パッケージは、再利用可能な機能で Laravel を拡張する主な方法です。決済プロバイダのクライアントから、独自のルート、ビュー、データベーステーブルを備えた管理画面全体まで提供できます。

<!-- General-purpose Go modules, such as an SDK for a payment provider, work in any Go program, and you add them with `go get` as usual. Laravel packages go further. A Laravel package is an ordinary Go module with a type that implements `laravel.Package`, and through that type's [`Register` method](#the-register-method) the package adds settings, services, routes, views, assets, and migrations to every application that installs it. -->
決済プロバイダの SDK のような汎用 Go モジュールは、どの Go プログラムでも動作し、通常どおり `go get` で追加します。Laravel パッケージは、さらに多くの機能を提供します。Laravel パッケージは、`laravel.Package` を実装する型を持つ通常の Go モジュールです。その型の [`Register` method](#the-register-method) を通じて、インストール先のすべてのアプリケーションに設定、サービス、ルート、ビュー、アセット、マイグレーションを追加します。

<!-- To illustrate each piece, we'll build `github.com/example/inspire`, a package that serves inspiring quotes with its own settings, service, routes, middleware, view, and stylesheet. -->
各部分を説明するために、独自の設定、サービス、ルート、ミドルウェア、ビュー、スタイルシートを持ち、励みになる名言を提供するパッケージ `github.com/example/inspire` を作成します。

<a name="creating-a-package"></a>
<!-- ## Creating a package -->
## Creating a package

<!-- Create a module for your package, then add Laravel to it: -->
パッケージ用のモジュールを作成し、Laravel を追加してください。

```shell
go mod init github.com/example/inspire
go get go.laravel.com
```

<a name="the-register-method"></a>
<!-- ## The Register method -->
## The Register method

<!-- A package is any type with a `Register` method that takes a `*laravel.Registrar`. That method is the entry point for everything your package adds to an application. The quotes package keeps its quotes in a `Quotes` type, and its `New` function returns the value that applications install: -->
パッケージは、`*laravel.Registrar` を受け取る `Register` メソッドを持つ任意の型です。このメソッドは、パッケージがアプリケーションに追加するすべての要素のエントリポイントです。名言パッケージは `Quotes` 型に名言を保持し、`New` 関数がアプリケーションのインストール対象となる値を返します。

```go
// Package inspire serves inspiring quotes in a Laravel application.
package inspire

import (
	"math/rand/v2"

	laravel "go.laravel.com"
)

// Quotes are inspiring quotes. Install them with laravel.Options.Packages.
type Quotes struct {
	all []string
}

// New returns the package.
func New() *Quotes {
	return &Quotes{}
}

// Register installs the package in an application.
func (q *Quotes) Register(app *laravel.Registrar) error {
	// Read settings, then add routes, middleware, views, commands, and more...

	return nil
}

// Random returns one of the quotes.
func (q *Quotes) Random() string {
	return q.all[rand.IntN(len(q.all))]
}
```

<!-- Laravel calls each installed package's `Register` method while the application starts, before it serves requests or runs commands. Your package reads its [settings](#configuration) at the top of `Register`, so it can use them to decide what to add. Returning an error stops the application from starting, which lets your package [catch a bad setting](#checks-at-startup) at deploy time. -->
Laravel はアプリケーションの起動中、リクエストの処理やコマンドの実行前に、インストール済みの各パッケージの `Register` メソッドを呼び出します。パッケージは `Register` の冒頭で [settings](#configuration) を読むため、それを使って追加する内容を決められます。エラーを返すとアプリケーションの起動が止まるため、デプロイ時に [catch a bad setting](#checks-at-startup) を行えます。

<a name="what-a-package-can-add"></a>
<!-- ### What a package can add -->
### What a package can add

<!-- Inside `Register`, the `*laravel.Registrar` has a method for each of the options that an application sets in `bootstrap/app.go`: -->
`Register` 内の `*laravel.Registrar` には、アプリケーションが `bootstrap/app.go` で設定する各オプションに対応するメソッドがあります。

<!--
| Method | Adds | Counterpart in `laravel.Options` |
| --- | --- | --- |
| `Env()`, `Config()` | Nothing. They return the environment to read [your settings](#configuration) from, and the application's final configuration. | `Env`, `Config` |
| `Packages` | [Additional packages](#registering-additional-packages) bundled with your package | `Packages` |
| `Services` | The package's [services](#services), which its jobs and the application's handlers find through the context | `Services` |
| `Web`, `API`, `Bare` | [Routes](#routes) in the web or API group, or bare routes without a prefix or group middleware | `Routes.Web`, `Routes.API`, `Routes.Bare` |
| `Channels` | Who may subscribe to the package's [broadcast channels](#routes) | `Routes.Channels` |
| `Middleware` | Global, web, and API [middleware](#middleware) | `Middleware` |
| `Views`, `ViewFuncs` | [View](#views) namespaces, and [functions](templates.md#functions-of-your-own) every view may call | `Views`, `ViewFuncs` |
| `Assets` | Embedded [assets](#assets) served at `/vendor/<namespace>/` | None |
| `Migrations`, `Seeders` | [Migrations](#migrations) that `migrate` runs, and [seeders](#seeders) that `db:seed` runs | `Migrations`, `Seeders` |
| `Commands` | [Console commands](#commands) | `Commands` |
| `Jobs`, `Workflows`, `Schedule` | [Queued jobs and scheduled tasks](#commands), and durable [workflows](workflows.md) | `Jobs`, `Workflows`, `Schedule` |
| `Listeners` | [Event listeners](events.md#listeners-from-packages) | `Listeners` |
| `Ticks` | [Ticks](tasks.md#ticks) that repeat inside each server process | `Ticks` |
| `Features` | [Feature flags](#feature-flags) | `Features` |
| `Errors` | Custom [error](#errors) reporting and rendering | `Errors` |
| `LogHandler` | A [log handler](#logging) that sees every record | `LogHandler` |
| `CacheStore`, `SessionStore`, `FeatureStore`, `WorkflowStore` | Custom stores (like a [cache store](cache.md#cache-stores-of-your-own) or [session store](session.md#session-stores-of-your-own)) that the application selects by name | `CacheStores`, `SessionStores`, `FeatureStore`, `WorkflowStore` |
| `StorageDriver` | A custom [storage driver](filesystem.md#custom-drivers) for `config.CustomDisk` disks and `storage.Build` | `StorageDrivers` |
| `Mailer`, `QueueConnection`, `NotificationChannels`, `SlackActions` | A [mailer](mail.md#writing-a-transport), a [queue connection](queues.md#writing-a-driver), [notification channels](notifications.md#package-channels), or [Slack actions](notifications.md#writing-actions) | `Mailers`, `QueueConnections`, `NotificationChannels`, `SlackActions` |
| `SearchEngine` | A [search engine](search.md#custom-engines) that `SEARCH_ENGINE` selects | `SearchEngines` |
-->
| メソッド | 追加されるもの | `laravel.Options`の対応項目 |
| --- | --- | --- |
| `Env()`, `Config()` | 何も追加しません。[your settings](#configuration)の読み取り元となる環境と、アプリケーションの最終的な設定を返します。 | `Env`, `Config` |
| `Packages` | パッケージに同梱された[Additional packages](#registering-additional-packages) | `Packages` |
| `Services` | パッケージの[services](#services)。パッケージのジョブとアプリケーションのハンドラはコンテキストを通じてこれらを取得します | `Services` |
| `Web`, `API`, `Bare` | WebまたはAPIグループ内の[Routes](#routes)、またはプレフィックスやグループミドルウェアのないルート | `Routes.Web`, `Routes.API`, `Routes.Bare` |
| `Channels` | パッケージの[broadcast channels](#routes)を購読できるユーザー | `Routes.Channels` |
| `Middleware` | グローバル、Web、APIの[middleware](#middleware) | `Middleware` |
| `Views`, `ViewFuncs` | [View](#views)の名前空間と、すべてのビューから呼び出せる[functions](templates.md#functions-of-your-own) | `Views`, `ViewFuncs` |
| `Assets` | `/vendor/<namespace>/`で配信される埋め込み[assets](#assets) | なし |
| `Migrations`, `Seeders` | `migrate`が実行する[Migrations](#migrations)と、`db:seed`が実行する[seeders](#seeders) | `Migrations`, `Seeders` |
| `Commands` | [Console commands](#commands) | `Commands` |
| `Jobs`, `Workflows`, `Schedule` | [Queued jobs and scheduled tasks](#commands)と、永続的な[workflows](workflows.md) | `Jobs`, `Workflows`, `Schedule` |
| `Listeners` | [Event listeners](events.md#listeners-from-packages) | `Listeners` |
| `Ticks` | 各サーバプロセス内で繰り返される[Ticks](tasks.md#ticks) | `Ticks` |
| `Features` | [Feature flags](#feature-flags) | `Features` |
| `Errors` | [error](#errors)のカスタムレポートとレンダリング | `Errors` |
| `LogHandler` | すべてのレコードを参照する[log handler](#logging) | `LogHandler` |
| `CacheStore`, `SessionStore`, `FeatureStore`, `WorkflowStore` | アプリケーションが名前で選択するカスタムストア（[cache store](cache.md#cache-stores-of-your-own)や[session store](session.md#session-stores-of-your-own)など） | `CacheStores`, `SessionStores`, `FeatureStore`, `WorkflowStore` |
| `StorageDriver` | `config.CustomDisk`ディスクと`storage.Build`用のカスタム[storage driver](filesystem.md#custom-drivers) | `StorageDrivers` |
| `Mailer`, `QueueConnection`, `NotificationChannels`, `SlackActions` | [mailer](mail.md#writing-a-transport)、[queue connection](queues.md#writing-a-driver)、[notification channels](notifications.md#package-channels)、または[Slack actions](notifications.md#writing-actions) | `Mailers`, `QueueConnections`, `NotificationChannels`, `SlackActions` |
| `SearchEngine` | `SEARCH_ENGINE`が選択する[search engine](search.md#custom-engines) | `SearchEngines` |

<!-- When your package adds a store, give it a name of its own, like `vault`. An application then selects it with the same setting used for Laravel's built-in stores (for example, `CACHE_STORE=vault`). -->
パッケージがストアを追加する場合は、`vault` のような独自の名前を付けてください。アプリケーションは、Laravel の組み込みストアと同じ設定（たとえば `CACHE_STORE=vault`）を使って、そのストアを選択します。

<a name="registering-additional-packages"></a>
<!-- ### Registering additional packages -->
### Registering additional packages

<!-- Large packages are often split into smaller packages by feature, or bundle supporting packages that an application shouldn't have to wire up one by one. For example, a monitoring package might split its health checks and uptime tracking into separate packages while exposing a single entry point for applications to install. You may register those child packages from your package's `Register` method with `app.Packages`: -->
大きなパッケージは、機能ごとに小さなパッケージに分割されたり、アプリケーションが個別に組み込む必要のない補助パッケージをまとめたりすることがよくあります。例えば、監視パッケージでは、ヘルスチェックと稼働時間の追跡を別々のパッケージに分けながら、アプリケーションがインストールするための単一のエントリポイントを公開できます。パッケージの`Register`メソッドから、`app.Packages`を使ってこれらの子パッケージを登録できます。

```go
package monitoring

import (
	laravel "go.laravel.com"

	"github.com/example/monitoring/health"
	"github.com/example/monitoring/uptime"
)

type Monitoring struct{}

func New() *Monitoring {
	return &Monitoring{}
}

func (m *Monitoring) Register(app *laravel.Registrar) error {
	app.Packages(health.New(), uptime.New())

	return nil
}
```

<!-- Consuming applications only need to list `monitoring.New()` in `bootstrap/app.go`. Laravel runs each added package's `Register` method right after its parent's, in the order listed, and attributes any startup errors to the failing child package. Child packages may register additional packages too. Each added package type runs at most once, so if two packages bundle the same shared package, or if the application already lists that package in `Options.Packages`, Laravel skips the duplicate. -->
利用するアプリケーションは、`bootstrap/app.go`に`monitoring.New()`を列挙するだけで済みます。Laravelは、追加された各パッケージの`Register`メソッドを、親のメソッドの直後に、列挙された順序で実行し、起動時のエラーを失敗した子パッケージに帰属させます。子パッケージも追加のパッケージを登録できます。追加された各パッケージの型は最大で1回しか実行されないため、2つのパッケージが同じ共有パッケージを含む場合や、アプリケーションがそのパッケージをすでに`Options.Packages`に列挙している場合、Laravelは重複をスキップします。

<a name="custom-registrar-builders"></a>
<!-- ### Custom registrar builders -->
### Custom registrar builders

<!-- Sometimes you're building a package that other packages or the consuming application need to extend during startup. For example, a health-check package might let the application and other packages register their own checks, as Laravel lets packages add routes through `app.Web` or commands through `app.Commands`. -->
起動時に他のパッケージや利用するアプリケーションが拡張する必要のあるパッケージを作成することがあります。例えば、Laravelがパッケージに`app.Web`を通じてルートを、`app.Commands`を通じてコマンドを追加できるようにしているのと同様に、ヘルスチェックパッケージはアプリケーションや他のパッケージが独自のチェックを登録できるようにすることがあります。

<!-- Inside `Register` or `Options.Register`, calling `laravel.Builder[T](app)` returns a mutable `*T`, allocating `new(T)` on the first call. Wrap `laravel.Builder` in a helper function alongside your package's `From` helper so callers have a clean API: -->
`Register`または`Options.Register`の中で`laravel.Builder[T](app)`を呼び出すと、変更可能な`*T`が返され、初回の呼び出し時に`new(T)`が割り当てられます。呼び出し元がシンプルなAPIを利用できるように、パッケージの`From`ヘルパと並べて、`laravel.Builder`をヘルパ関数でラップします。

```go
package health

import (
	"context"

	laravel "go.laravel.com"
)

type Check struct {
	Name string
	Run  func() bool
}

type Checks struct {
	checks []Check
}

func (c *Checks) Add(name string, run func() bool) *Checks {
	c.checks = append(c.checks, Check{Name: name, Run: run})

	return c
}

func (c *Checks) Failing() []string {
	var failed []string
	for _, check := range c.checks {
		if !check.Run() {
			failed = append(failed, check.Name)
		}
	}

	return failed
}

// For returns the application's Checks builder during startup registration...
func For(app *laravel.Registrar) *Checks {
	return laravel.Builder[Checks](app)
}

// From returns the registered Checks from ctx...
func From(ctx context.Context) *Checks {
	return laravel.ServicesOf[*Checks](ctx)
}
```

<!-- Other packages and consuming applications can call `health.For(app)` inside their `Register` method or `Options.Register` callback: -->
他のパッケージや利用するアプリケーションは、それぞれの`Register`メソッドまたは`Options.Register`コールバックの中で`health.For(app)`を呼び出せます。

```go
func (q *QueuePackage) Register(app *laravel.Registrar) error {
	health.For(app).Add("queue", func() bool { return true })

	return nil
}
```

```go
// bootstrap/app.go (in the consuming application)
laravel.Options{
	Register: func(app *laravel.Registrar) error {
		health.For(app).Add("disk", func() bool { return true })

		return nil
	},
}
```

<!-- Once every package and `Options.Register` callback has finished running, Laravel registers each builder as a service of type `*T` (unless `Options.Register` explicitly replaced `*T` with `app.Services`). Handlers, jobs, and commands can then retrieve it through your `From` helper: -->
すべてのパッケージと`Options.Register`コールバックの実行が完了すると、Laravelは各ビルダを`*T`型のサービスとして登録します。ただし、`Options.Register`が`*T`を`app.Services`に明示的に置き換えた場合は除きます。その後、ハンドラ、ジョブ、コマンドは、`From`ヘルパを通じてビルダを取得できます。

```go
func Show(r *web.Request) *web.Response {
	if len(health.From(r).Failing()) > 0 {
		return web.Abort(http.StatusServiceUnavailable)
	}

	return web.Text("OK")
}
```

<!--
> [!NOTE]
> Laravel only registers a builder as a service if something calls `laravel.Builder[T](app)` during registration. Call `health.For(app)` inside your package's own `Register` method so `health.From(r)` still works when an application hasn't registered any checks.
-->
> [!NOTE]
> Laravelは、登録中に何かが`laravel.Builder[T](app)`を呼び出した場合にのみ、ビルダをサービスとして登録します。アプリケーションがチェックを何も登録していない場合でも`health.From(r)`が動作するように、パッケージ自身の`Register`メソッドの中で`health.For(app)`を呼び出してください。

<a name="installing-a-package"></a>
<!-- ## Installing a package -->
## Installing a package

<!-- Installing a Laravel package into an application takes two explicit steps: adding the module to your application, and listing the package in `bootstrap/app.go`. Listing packages explicitly keeps your application's startup transparent, and lets you see every package your application loads in one place. -->
アプリケーションに Laravel パッケージをインストールするには、2 つの明示的な手順が必要です。アプリケーションにモジュールを追加し、`bootstrap/app.go` にパッケージを列挙します。パッケージを明示的に列挙すると起動処理が明確になり、アプリケーションがロードするすべてのパッケージを 1 か所で確認できます。

<a name="adding-the-module"></a>
<!-- ### Adding the module -->
### Adding the module

<!-- From your application's root directory, add the package with `go get`: -->
アプリケーションのルートディレクトリで、`go get` を使ってパッケージを追加してください。

```shell
go get github.com/example/inspire
```

<!-- Go resolves the latest version and adds the module to the `require` block in your `go.mod`: -->
Go は最新バージョンを解決し、`go.mod` の `require` ブロックにモジュールを追加します。

```text
require github.com/example/inspire v0.1.0
```

<!-- When you develop a package alongside an application, you may point Go at your local checkout instead by creating a workspace with `go work init . ../inspire` in the application's directory. -->
パッケージをアプリケーションと並行して開発する場合は、アプリケーションのディレクトリで `go work init . ../inspire` を実行してワークスペースを作成し、Go がローカルのチェックアウトを参照するようにできます。

<a name="listing-the-package"></a>
<!-- ### Listing the package -->
### Listing the package

<!-- Adding the module makes its types available to import, but it doesn't add anything to your application yet. To activate the package's settings, services, routes, views, middleware, and migrations, add the package to `Packages` in `bootstrap/app.go`: -->
モジュールを追加すると型をインポートできますが、まだアプリケーションには何も追加されません。パッケージの設定、サービス、ルート、ビュー、ミドルウェア、マイグレーションを有効にするには、`bootstrap/app.go` の `Packages` にパッケージを追加してください。

```go
package bootstrap

import (
	"github.com/example/inspire"
	laravel "go.laravel.com"
)

func Options() laravel.Options {
	return laravel.Options{
		Packages: []laravel.Package{inspire.New()},
		// ...
	}
}
```

<!-- Laravel registers packages in the order you list them, so a package listed later appends its middleware after an earlier package's. Your application's own options (`Middleware`, `Commands`, `Errors`, and others) always apply after every package, so your application may change or remove anything a package adds. Your tests build their application from the same `bootstrap.Options`, so they install the package too. -->
Laravel は指定された順序でパッケージを登録するため、後に指定されたパッケージのミドルウェアは、先に指定されたパッケージのミドルウェアの後に追加されます。アプリケーション独自のオプション（`Middleware`、`Commands`、`Errors` など）は、常にすべてのパッケージの後に適用されるため、アプリケーションはパッケージが追加したものを変更または削除できます。テストも同じ `bootstrap.Options` からアプリケーションを構築するため、パッケージもインストールされます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Most packages expose settings that each application chooses, like an API key or whether a feature is on. Give your package a `Config` type, and fill it at the top of `Register` from `app.Env()`. That's the environment Laravel reads its own settings from, so your package's settings come from `.env` on a developer's machine and from the process's environment on a server: -->
ほとんどのパッケージは、API キーや機能を有効にするかどうかなど、各アプリケーションが選択する設定を公開します。パッケージに `Config` 型を用意し、`Register` の冒頭で `app.Env()` から値を設定してください。これは Laravel が自身の設定を読み取る環境と同じなので、パッケージの設定は、開発者のマシンでは `.env` から、サーバーではプロセスの環境から取得されます。

```go
// Config is the package's settings.
type Config struct {
	// Header adds an X-Inspiration header to every web response.
	// INSPIRE_HEADER sets it, and it is on unless set.
	Header bool
	// Quotes are added to the built-in ones. INSPIRE_QUOTES sets them,
	// separated by |.
	Quotes []string
}

func (q *Quotes) Register(app *laravel.Registrar) error {
	env := app.Env()
	cfg := Config{
		Header: env.Bool("INSPIRE_HEADER", true),
		Quotes: strings.FieldsFunc(env.String("INSPIRE_QUOTES"), func(c rune) bool {
			return c == '|'
		}),
	}
	q.all = slices.Concat(builtIn, cfg.Quotes)

	// ...

	return nil
}
```

<!-- Here, `builtIn` is the package's own list of quotes. If a variable holds a value that doesn't parse, like `INSPIRE_HEADER=maybe`, the application refuses to start, and its error lists your package's setting beside any of Laravel's own settings that are invalid. -->
ここで、`builtIn` はパッケージ独自の名言リストです。変数に `INSPIRE_HEADER=maybe` のような解析できない値が入っている場合、アプリケーションは起動を拒否し、エラーには、Laravel 自身の無効な設定とともにパッケージの設定も表示されます。

<!-- Sometimes an application needs to set a value in code instead of in its environment, for example to add a quote of its own. To support that, let `New` take functions that change the settings after your package reads them from the environment: -->
アプリケーションでは、たとえば独自の名言を追加するために、環境ではなくコードで値を設定する必要がある場合があります。これに対応するには、パッケージが環境から設定を読み取った後にその設定を変更する関数を、`New` が受け取るようにしてください。

```go
// Quotes are inspiring quotes. Install them with laravel.Options.Packages.
type Quotes struct {
	configure []func(cfg *Config)
	all       []string
}

// New returns the package. Each configure function changes the settings
// that the package read from the environment.
func New(configure ...func(cfg *Config)) *Quotes {
	return &Quotes{configure: configure}
}
```

<!-- In `Register`, call each of those functions after you read the environment and before you use the settings: -->
`Register` で、環境を読んだ後、設定を使う前に、それぞれの関数を呼び出してください。

```go
for _, change := range q.configure {
	change(&cfg)
}
q.all = slices.Concat(builtIn, cfg.Quotes)
```

<!-- An application that installs your package then passes its change to `inspire.New` in `bootstrap/app.go`, and every other setting keeps the value your package read from the environment: -->
パッケージをインストールしたアプリケーションは、`bootstrap/app.go` の `inspire.New` に変更内容を渡せます。その他の設定は、パッケージが環境から読み取った値を維持します。

```go
Packages: []laravel.Package{
	inspire.New(func(cfg *inspire.Config) {
		cfg.Quotes = append(cfg.Quotes, "Ship it. - Taylor")
	}),
},
```

<a name="services"></a>
<!-- ## Services -->
## Services

<!-- The `*Quotes` value that `New` returns is also your package's service, because it holds the quotes. Your package's routes may use that value directly in `Register`, but its [jobs](#commands) can't, because a worker builds each job from the data that was queued. Register the value with `app.Services`, and give your package a `From` function that returns the value from a context: -->
`New` が返す `*Quotes` の値は、名言を保持するため、パッケージのサービスでもあります。パッケージのルートは `Register` でこの値を直接使えますが、[jobs](#commands) は使えません。ワーカーはキューに入れたデータから各ジョブを構築するためです。`app.Services` で値を登録し、コンテキストからその値を返す `From` 関数をパッケージに用意してください。

```go
func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Services(q)

	// ...

	return nil
}

// From returns the Quotes that ctx's application installed.
func From(ctx context.Context) *Quotes {
	return laravel.ServicesOf[*Quotes](ctx)
}
```

<!-- `laravel.ServicesOf` looks up a service by its type in the application that the context carries, so register a type that belongs to your package. If two packages register services of the same type, the application refuses to start. Your jobs may then reach the quotes from the `ctx` they receive, and an application's handlers may reach them from the request: -->
`laravel.ServicesOf` は、コンテキストが保持するアプリケーションで型を使ってサービスを検索するため、パッケージ自身の型を登録してください。2 つのパッケージが同じ型のサービスを登録すると、アプリケーションは起動しません。ジョブは受け取った `ctx` から名言にアクセスでき、アプリケーションのハンドラはリクエストからアクセスできます。

```go
quote := inspire.From(r).Random()
```

<!-- `From` panics if the application didn't list your package in `bootstrap.Options`, because that mistake is in the application's setup, not in any one request. -->
アプリケーションが `bootstrap.Options` にパッケージを列挙していない場合、`From` はパニックを発生させます。これは個々のリクエストではなく、アプリケーションの構成上の誤りだからです。

<a name="routes"></a>
<!-- ## Routes -->
## Routes

<!-- Add routes to the web group with `app.Web`, or to the API group under `/api` with `app.API`. For endpoints that shouldn't carry the `/api` prefix or run the web group's session and CSRF middleware, such as a payment provider's webhook, use `app.Bare`. Each method takes a function shaped like the ones in an application's route files, which receives the router and the application's configuration, and the routes run the middleware of the group you add them to: -->
ウェブグループには `app.Web` で、`/api` 配下の API グループには `app.API` でルートを追加してください。決済プロバイダの Webhook など、`/api` プレフィックスを付けたり、ウェブグループのセッションと CSRF ミドルウェアを実行したりするべきでないエンドポイントには、`app.Bare` を使ってください。各メソッドは、アプリケーションのルートファイルと同じ形式の関数を受け取ります。その関数はルーターとアプリケーションの設定を受け取り、ルートは追加先のグループのミドルウェアを実行します。

```go
func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Web(func(route *routing.Router, cfg *config.Config) {
		route.Get("/inspire", q.Show).Name("inspire")
		route.Get("/inspire/page", q.Page).Name("inspire.page")
	})

	return nil
}

// Show answers GET /inspire with a random quote.
func (q *Quotes) Show(r *web.Request) *web.Response {
	return web.Text(q.Random())
}
```

<!-- Start your routes' names with your package's name, like `inspire.page`, so they don't collide with the application's own. Applications link to package routes by name, for example `urls.Route(r, "inspire.page")`. -->
アプリケーション独自のルート名と衝突しないよう、`inspire.page` のようにルート名の先頭にパッケージ名を付けてください。アプリケーションは、たとえば `urls.Route(r, "inspire.page")` のように、名前を使ってパッケージのルートにリンクします。

<!-- If your package [broadcasts](broadcasting.md) on private or presence channels (for example, a billing package that pushes each invoice's status to its owner), authorize those channels with `app.Channels`. It takes the same kind of function as an application's `Routes.Channels`. Laravel matches your patterns before the application's, so start each pattern with your package's name: -->
パッケージがプライベートチャネルやプレゼンスチャネルで [broadcasts](broadcasting.md) を行う場合（たとえば、各請求書のステータスをその所有者にプッシュする請求パッケージ）、`app.Channels` でそれらのチャネルへのアクセスを認可してください。これは、アプリケーションの `Routes.Channels` と同じ種類の関数を受け取ります。Laravel はアプリケーションのパターンより先にパッケージのパターンを照合するため、各パターンの先頭にパッケージ名を付けてください。

```go
app.Channels(func(channel *routing.Channels) {
	channel.PrivateRequest("billing.invoices.{invoice}", b.AuthorizeInvoice)
})
```

<a name="middleware"></a>
<!-- ## Middleware -->
## Middleware

<!-- Your package may add global, web, or API [middleware](middleware.md) with `app.Middleware`, which receives the same `*laravel.Middleware` as an application's `Middleware` option. Because your package reads its settings at the top of `Register`, you may attach `AddInspiration` only when `Header` is on, instead of checking the setting on every request: -->
パッケージは `app.Middleware` で、グローバル、ウェブ、API の [middleware](middleware.md) を追加できます。このメソッドは、アプリケーションの `Middleware` オプションと同じ `*laravel.Middleware` を受け取ります。パッケージは `Register` の冒頭で設定を読むため、リクエストごとに設定を確認せず、`Header` が有効な場合だけ `AddInspiration` を追加できます。

```go
if cfg.Header {
	app.Middleware(func(m *laravel.Middleware) {
		m.Web.Append(AddInspiration{Quotes: q})
	})
}
```

<!-- Here, `AddInspiration` is the package's middleware, which adds a quote to each response's headers. Applications run their own `Middleware` option after every package, so an application may also remove a package's middleware in `bootstrap/app.go` with `m.Remove(inspire.AddInspiration{})`. -->
ここで、`AddInspiration` は各レスポンスのヘッダーに名言を追加するパッケージのミドルウェアです。アプリケーションはすべてのパッケージの後に自身の `Middleware` オプションを実行するため、`bootstrap/app.go` で `m.Remove(inspire.AddInspiration{})` を使ってパッケージのミドルウェアを削除することもできます。

<a name="views"></a>
<!-- ## Views -->
## Views

<!-- Because a deployed Laravel application is often a single binary without your package's source files beside it, embed your package's [views](views.md) with `//go:embed` and register them under a namespace with `app.Views`: -->
デプロイされた Laravel アプリケーションは、パッケージのソースファイルを伴わない単一バイナリであることが多いため、パッケージの [views](views.md) を `//go:embed` で埋め込み、`app.Views` で名前空間に登録してください。

```go
//go:embed views
var views embed.FS

func (q *Quotes) Register(app *laravel.Registrar) error {
	files, err := fs.Sub(views, "views")
	if err != nil {
		return err
	}
	app.Views("inspire", files)

	return nil
}
```

<!-- Package views are `html/template` files, and they may call every one of [Laravel's helpers](templates.md#laravels-helpers), including `csrfField`, `route`, and `vendorAsset`: -->
パッケージのビューは `html/template` ファイルで、`csrfField`、`route`、`vendorAsset` を含む [Laravel's helpers](templates.md#laravels-helpers) のすべてを呼び出せます。

```html
<!-- views/quote.html -->

<link rel="stylesheet" href="{{vendorAsset "inspire" "inspire.css"}}">
<blockquote>{{.}}</blockquote>
<a href="{{route "inspire.page"}}">Another</a>
```

<!-- Render a namespaced view by its namespace and name, like `inspire::quote`: -->
名前空間付きのビューをレンダリングするには、`inspire::quote` のように名前空間と名前を指定します。

```go
// Page answers GET /inspire/page with a quote on a page.
func (q *Quotes) Page(r *web.Request) *web.Response {
	return web.View("inspire::quote", q.Random())
}
```

<!-- Applications may override any package view by placing a file at `resources/views/vendor/inspire/quote.html`. To start from a copy of your view, a developer runs `laravel vendor:publish inspire quote`. Document the data each of your views receives, so an application's copy keeps working. -->
アプリケーションは、`resources/views/vendor/inspire/quote.html` にファイルを配置して、任意のパッケージビューを上書きできます。ビューのコピーから始めるには、開発者が `laravel vendor:publish inspire quote` を実行します。アプリケーション側のコピーも動作し続けるように、各ビューが受け取るデータを文書化してください。

<a name="assets"></a>
<!-- ## Assets -->
## Assets

<!-- Embed stylesheets, scripts, and images with `//go:embed` and register them with `app.Assets`. Laravel serves them at `/vendor/<namespace>/<path>`: -->
スタイルシート、スクリプト、画像を `//go:embed` で埋め込み、`app.Assets` で登録してください。Laravel は `/vendor/<namespace>/<path>` でそれらを提供します。

```go
//go:embed public
var public embed.FS

func (q *Quotes) Register(app *laravel.Registrar) error {
	files, err := fs.Sub(public, "public")
	if err != nil {
		return err
	}
	app.Assets("inspire", files)

	return nil
}
```

<!-- Reference package assets with the [`vendorAsset`](urls.md#package-assets) function in views: -->
ビューでは、[`vendorAsset`](urls.md#package-assets) 関数でパッケージのアセットを参照してください。

```html
<link rel="stylesheet" href="{{vendorAsset "inspire" "inspire.css"}}">
```

<!-- In Go code, like a handler, call `view.VendorAsset(r, "inspire", "inspire.css")` instead. Laravel appends a hash of the file's contents to the URL (`/vendor/inspire/inspire.css?id=34b6aba934cd2bfe`) for cache busting. Applications may override any asset by placing a replacement file in `public/vendor/inspire/`. -->
ハンドラーなどの Go コードでは、代わりに `view.VendorAsset(r, "inspire", "inspire.css")` を呼び出します。Laravel はキャッシュを無効化するために、ファイルの内容のハッシュを URL に追加します（`/vendor/inspire/inspire.css?id=34b6aba934cd2bfe`）。アプリケーションは、`public/vendor/inspire/` に置き換え用のファイルを配置することで、任意のアセットを上書きできます。

<a name="building-assets-with-vite"></a>
<!-- ### Building assets with Vite -->
### Building assets with Vite

<!-- If your package compiles JavaScript or CSS with Vite (for example, an admin dashboard's scripts), build the assets before you release, commit the built directory, and embed it with `//go:embed` so applications that install your package don't need Node or Vite. -->
パッケージで Vite を使って JavaScript や CSS をコンパイルする場合（たとえば、管理ダッシュボードのスクリプトなど）、リリース前にアセットをビルドし、ビルド済みのディレクトリをコミットして、`//go:embed` で埋め込んでください。これにより、パッケージをインストールするアプリケーションで Node や Vite が不要になります。

<!-- For a single entry point, this Vite 8 configuration outputs file names that stay the same from one build to the next (`dist/app.js` and `dist/style.css`): -->
エントリーポイントが1つの場合、この Vite 8 の設定では、ビルド間で変わらないファイル名（`dist/app.js` と `dist/style.css`）で出力されます。

```js
import { defineConfig } from 'vite';

export default defineConfig({
	base: '/vendor/dashboard/',
	publicDir: false,
	build: {
		outDir: 'dist',
		cssCodeSplit: false,
		rolldownOptions: {
			input: 'resources/js/app.js',
			output: {
				entryFileNames: 'app.js',
				assetFileNames: '[name][extname]',
				codeSplitting: false,
			},
		},
	},
});
```

<!-- Import your CSS from the JavaScript entry point (`import '../css/app.css'`) and set `base` to `/vendor/<namespace>/` so relative font and image URLs resolve. Register the build directory and link the assets from your views: -->
JavaScript のエントリポイントから CSS をインポートし（`import '../css/app.css'`）、フォントと画像の相対 URL が解決されるように `base` を `/vendor/<namespace>/` に設定してください。ビルドディレクトリを登録し、ビューからアセットへリンクしてください。

```go
//go:embed dist
var dist embed.FS

func (d *Dashboard) Register(app *laravel.Registrar) error {
	files, err := fs.Sub(dist, "dist")
	if err != nil {
		return err
	}
	app.Assets("dashboard", files)

	return nil
}
```

```html
<link rel="stylesheet" href="{{vendorAsset "dashboard" "style.css"}}">
<script type="module" src="{{vendorAsset "dashboard" "app.js"}}"></script>
```

<!-- An application downloads your module from its repository, so it receives only the files you commit. Commit `dist` even though built files usually belong in `.gitignore`, and rebuild it before you tag each release: -->
アプリケーションはリポジトリからモジュールをダウンロードするため、コミットしたファイルだけを受け取ります。通常、ビルド済みファイルは `.gitignore` に含めますが、`dist` はコミットし、各リリースにタグを付ける前に再ビルドしてください。

```shell
npx vite build
git add dist
git commit -m "Build assets"
git tag v0.2.0
```

<a name="migrations"></a>
<!-- ## Migrations -->
## Migrations

<!-- Packages that store database tables, such as a billing package's invoices, can ship [migrations](migrations.md). Keep them in a `migrations` package inside your module. List them in an `All` variable, as an application's `database/migrations` package does, and register them with `app.Migrations`: -->
課金パッケージの請求書など、データベーステーブルにデータを保存するパッケージは、[migrations](migrations.md) を提供できます。モジュール内の `migrations` パッケージに配置してください。アプリケーションの `database/migrations` パッケージと同様に `All` 変数に列挙し、`app.Migrations` で登録してください。

```go
app.Migrations(migrations.All...)
```

<!-- Running `migrate` in an application executes package and application migrations together in name order, and `laraveltest.RefreshDatabase` builds them into the test database too. Start each migration's name with the time you created it, as `make:migration` does (for example, `2026_11_11_090000_create_invoices_table`), so it runs after the tables it depends on. -->
アプリケーションで `migrate` を実行すると、パッケージとアプリケーションのマイグレーションがまとめて名前順に実行され、`laraveltest.RefreshDatabase` もそれらをテストデータベースに適用します。依存するテーブルの後に実行されるように、`make:migration` と同様に、各マイグレーションの名前を作成日時で始めてください（例：`2026_11_11_090000_create_invoices_table`）。

<a name="seeders"></a>
<!-- ### Seeders -->
### Seeders

<!-- If your tables need rows before the application can work, like the plans a billing package offers, ship a [seeder](seeding.md) that writes them, and register it with `app.Seeders`: -->
課金パッケージが提供するプランのように、アプリケーションが動作する前にテーブルに行が必要な場合は、それらを書き込む [seeder](seeding.md) を同梱し、`app.Seeders` で登録してください。

```go
app.Seeders(laravel.Seeder{Name: "billing:plans", Run: seedPlans})
```

<!-- `db:seed` runs your seeders before the application's own, so the application's seeders may use the rows yours wrote. Start each seeder's name with your package's name, as `billing:plans` does. An application may replace one of your seeders by adding its own seeder with the same name. -->
`db:seed` はアプリケーション自身のシーダーより先にパッケージのシーダーを実行するため、アプリケーションのシーダーは、パッケージが書き込んだ行を利用できます。`billing:plans` のように、各シーダーの名前をパッケージ名で始めてください。アプリケーションは同じ名前の独自のシーダーを追加して、パッケージのシーダーを置き換えられます。

<a name="commands"></a>
<!-- ## Commands and scheduled tasks -->
## Commands and scheduled tasks

<!-- Packages can register their own [console commands](console.md#writing-commands), so applications gain new commands as soon as they install the package. A command's `Run` method receives a `ctx` that carries the application, so the command reads the same configuration and database as your routes. For anything else the command needs from your package, like the quotes, give the command a field: -->
パッケージは独自の [console commands](console.md#writing-commands) を登録できるため、アプリケーションはパッケージをインストールするとすぐに新しいコマンドを利用できます。コマンドの `Run` メソッドは、アプリケーションを保持する `ctx` を受け取るため、コマンドはルートと同じ設定とデータベースを読み取ります。引用文など、コマンドがパッケージから必要とするその他のものについては、コマンドにフィールドを設けてください。

```go
// ListQuotes lists every inspiring quote.
type ListQuotes struct {
	quotes *Quotes
}

func (*ListQuotes) Name() string        { return "inspire:list" }
func (*ListQuotes) Description() string { return "List every inspiring quote" }

func (l *ListQuotes) Run(ctx context.Context, c *console.Console) error {
	for _, quote := range l.quotes.all {
		c.Line(quote)
	}

	return nil
}
```

<!-- To register the command, call `app.Commands` in `Register` with the package's own value in that field: -->
コマンドを登録するには、そのフィールドにパッケージ自身の値を設定して、`Register` で `app.Commands` を呼び出してください。

```go
app.Commands(&ListQuotes{quotes: q})
```

<!-- Start your commands' names with your package's name, as `inspire:list` does, so `laravel list` shows them together. If an application defines a command with the same name, the application's command replaces the package's. -->
`laravel list` でコマンドがまとめて表示されるように、`inspire:list` と同様に、コマンドの名前をパッケージ名で始めてください。アプリケーションが同じ名前のコマンドを定義した場合、アプリケーションのコマンドがパッケージのコマンドを置き換えます。

<!-- If your package needs to run recurring work (for example, emailing a quote of the day to its subscribers each morning), write the work as a [queued job](queues.md#creating-jobs) and schedule it with `app.Schedule`, which takes the same kind of function as an application's [schedule](scheduling.md#scheduling-from-packages). Register a value of the job's type with `app.Jobs` too, so the application's workers know how to run it. If you leave the type out, dispatching the job returns an error: -->
パッケージで定期的な処理（たとえば、毎朝、その日の名言を購読者にメールで送信する処理）を実行する必要がある場合は、その処理を[queued job](queues.md#creating-jobs)として記述し、`app.Schedule`でスケジュールします。これは、アプリケーションの[schedule](scheduling.md#scheduling-from-packages)と同じ種類の関数を受け取ります。アプリケーションのワーカーがジョブの実行方法を認識できるように、ジョブの型の値も`app.Jobs`で登録してください。この型を登録しないと、ジョブのディスパッチ時にエラーが返されます:

```go
// SendDailyQuote emails the quote of the day to subscribers.
type SendDailyQuote struct{}

func (SendDailyQuote) Handle(ctx context.Context) error {
	quote := From(ctx).Random()

	// Email the quote...
	_ = quote

	return nil
}

func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Services(q)
	app.Jobs(SendDailyQuote{})
	app.Schedule(func(ctx context.Context, s *schedule.Schedule) {
		s.Job(SendDailyQuote{}).DailyAt("08:00")
	})

	return nil
}
```

<!-- Scheduled package tasks run automatically whenever the application runs its scheduler, and Laravel defines them before the application's own. -->
スケジュールされたパッケージのタスクは、アプリケーションがスケジューラを実行するたびに自動実行され、Laravel はアプリケーション自身のタスクより先に定義します。

<a name="feature-flags"></a>
<!-- ## Feature flags -->
## Feature flags

<!-- To roll out a change to your package gradually, like a new quote picker, define a [feature flag](feature-flags.md) for it and register it with `app.Features`: -->
新しい名言選択機能など、パッケージへの変更を段階的に展開するには、その変更用の[feature flag](feature-flags.md)を定義し、`app.Features`で登録します:

```go
var NewPicker = feature.Define(
	"inspire.new_picker",
	func(ctx context.Context, _ feature.Global) (bool, error) {
		return false, nil
	},
)

func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Features(NewPicker)

	return nil
}
```

<!-- Your handlers check the flag with `feature.Active(r, NewPicker)`, as an application's handlers do. Start each flag's name with your package's name, because two flags with the same name stop the application from starting. -->
ハンドラは、アプリケーションのハンドラと同様に `feature.Active(r, NewPicker)` でフラグを確認します。同じ名前のフラグが 2 つあるとアプリケーションが起動しなくなるため、各フラグの名前をパッケージ名で始めてください。

<a name="errors"></a>
<!-- ## Errors -->
## Errors

<!-- Some of your package's errors are the user's problem rather than a bug, such as a card that the customer's bank declined, which should reach the browser as a `402` rather than a `500`. Give the error type a `StatusCode` method so applications don't have to map each error themselves: -->
パッケージのエラーには、バグではなくユーザー側の問題によるものもあります。たとえば、顧客の銀行がカードを拒否した場合は、ブラウザに `500` ではなく `402` として伝えるべきです。アプリケーションが各エラーを自分で対応付けなくて済むように、エラーの型に `StatusCode` メソッドを追加してください。

```go
// CardDeclined is a payment the customer's bank refused.
type CardDeclined struct{}

func (CardDeclined) Error() string { return "The card was declined." }

func (CardDeclined) StatusCode() int { return http.StatusPaymentRequired }
```

<!-- For additional error handling, pass a `web.Errors` to `app.Errors` in `Register`. It takes the same fields as an application's [`Errors` option](errors.md#customizing-the-error-handler). For example, a billing package might stop reporting expected declines, keep card numbers out of [old input](validation.md#errors-and-old-input), and answer an API client whose card was declined with JSON that says why: -->
追加のエラー処理には、`Register` で `app.Errors` に `web.Errors` を渡してください。アプリケーションの [`Errors` option](errors.md#customizing-the-error-handler) と同じフィールドを受け取ります。たとえば課金パッケージは、想定内の決済拒否を報告しないようにし、カード番号を [old input](validation.md#errors-and-old-input) から除外して、カードを拒否された API クライアントに理由を示す JSON で応答できます。

```go
func (b *Billing) Register(app *laravel.Registrar) error {
	app.Errors(web.Errors{
		Ignore:    func(err error) bool { return errors.Is(err, CardDeclined{}) },
		DontFlash: []string{"card.number", "card.cvc"},
		Render: func(r *web.Request, err error) *web.Response {
			if !errors.Is(err, CardDeclined{}) || !r.ExpectsJSON() {
				return nil
			}

			body := map[string]string{
				"error":   "card_declined",
				"message": err.Error(),
			}

			return web.JSON(body).WithStatus(http.StatusPaymentRequired)
		},
	})

	return nil
}
```

<!-- Applications apply their own `Errors` option after every package's, so an application's `Render` runs first and takes precedence over a package's for the same error. When the application's `Render` returns `nil`, Laravel tries each package's `Render` in turn. -->
アプリケーションはすべてのパッケージの後に自身の `Errors` オプションを適用するため、アプリケーションの `Render` が先に実行され、同じエラーについてパッケージより優先されます。アプリケーションの `Render` が `nil` を返すと、Laravel は各パッケージの `Render` を順番に試します。

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- Packages can send the application's logs somewhere of their own, like an error tracker, through `app.LogHandler`. It takes a function that receives the application's `slog` handler and returns a handler that sees every record first. Pass each record on to the application's handler as well, so the application's log channels still receive it. `slog.NewMultiHandler` sends each record to both: -->
パッケージは、`app.LogHandler`を通じて、エラートラッカーなどの独自の送信先にアプリケーションのログを送信できます。これは、アプリケーションの`slog`ハンドラーを受け取り、すべてのレコードを最初に受け取るハンドラーを返す関数を受け取ります。アプリケーションのログチャネルにもレコードが届くように、各レコードをアプリケーションのハンドラーにも渡してください。`slog.NewMultiHandler`は各レコードを両方に送信します:

```go
func (t *Tracker) Register(app *laravel.Registrar) error {
	if t.key == "" {
		return nil
	}

	app.LogHandler(func(next slog.Handler) slog.Handler {
		return slog.NewMultiHandler(next, t.Handler(slog.LevelError))
	})

	return nil
}
```

<!-- Here, `t.Handler` stands for the package's own `slog.Handler`, which sends records at or above the given level to the tracker. Your handler receives each record with the context it was logged with, so `web.RequestID(ctx)` returns the ID of the request that logged the record. To learn which records Laravel logs (including a line for each request), check out the [logging guide](logging.md). -->
ここで、`t.Handler`はパッケージ独自の`slog.Handler`を表し、指定されたレベル以上のレコードをトラッカーに送信します。ハンドラーは、各レコードをその記録時のコンテキストとともに受け取るため、`web.RequestID(ctx)`はそのレコードを記録したリクエストのIDを返します。Laravelがどのようなレコードをログに記録するか（リクエストごとの行を含む）については、[logging guide](logging.md)を参照してください。

<a name="checks-at-startup"></a>
<!-- ## Checks at startup -->
## Checks at startup

<!-- Returning an error from `Register` prevents the application from starting, catching misconfigurations at deploy time rather than on the first request. For example, a quote with a line break in it can't be sent in a header, so when its header is on, the quotes package checks every quote at the end of `Register`: -->
`Register` でエラーを返すとアプリケーションが起動しなくなるため、最初のリクエスト時ではなくデプロイ時に設定ミスを検出できます。たとえば改行を含む名言はヘッダーで送れないため、名言パッケージはヘッダー機能が有効な場合、`Register` の最後ですべての名言を確認します。

```go
if !cfg.Header {
	return nil
}

i := slices.IndexFunc(q.all, func(quote string) bool {
	return strings.ContainsFunc(quote, unicode.IsControl)
})
if i >= 0 {
	return fmt.Errorf(
		"the quote %q can't be sent in a header: turn off INSPIRE_HEADER, or remove the quote",
		q.all[i],
	)
}

return nil
```

<!-- The startup error names your package's type, so developers can immediately identify the failing package. -->
起動時のエラーにはパッケージの型名が示されるため、開発者は問題のあるパッケージをすぐに特定できます。

<!-- Laravel may call `Register` more than once on the same value, for example when a test looks up an application's migrations before it builds the application. Make each call set your package up identically by assigning its settings and lists in `Register`, as `q.all = slices.Concat(...)` does, rather than appending to what an earlier call left behind. -->
Laravelは、同じ値に対して`Register`を複数回呼び出すことがあります。たとえば、テストがアプリケーションを構築する前に、そのアプリケーションのマイグレーションを調べる場合です。前の呼び出しで残された内容に追加するのではなく、`q.all = slices.Concat(...)`のように`Register`内で設定やリストを代入し、呼び出すたびにパッケージが同じ状態に設定されるようにしてください。

<a name="testing-packages"></a>
<!-- ## Testing packages -->
## Testing packages

<!-- Place your package's tests in `_test.go` files beside its code (for example, `inspire_test.go`) in an `inspire_test` package. Because Go compiles an `_test` package separately, your tests exercise your package through its exported API, as an application will. -->
パッケージのテストは、コードと同じ場所にある`_test.go`ファイル（たとえば`inspire_test.go`）に、`inspire_test`パッケージとして配置してください。Goは`_test`パッケージを個別にコンパイルするため、テストはアプリケーションと同様に、公開APIを通じてパッケージを検証します。

<!-- Unlike an application, a package doesn't have a `bootstrap/app.go` or `tests/tests.go`. Extract a helper function, like `newApp`, that passes `laravel.Options` with your package installed to `laraveltest.New` and accepts variadic `laraveltest.Option` values so individual tests can override settings: -->
アプリケーションとは異なり、パッケージには`bootstrap/app.go`や`tests/tests.go`がありません。`newApp`のようなヘルパー関数を抽出してください。この関数は、パッケージがインストールされた`laravel.Options`を`laraveltest.New`に渡し、個々のテストで設定を上書きできるように、可変長引数として`laraveltest.Option`の値を受け取ります:

```go
package inspire_test

import (
	"testing"

	laravel "go.laravel.com"
	"go.laravel.com/laraveltest"

	"github.com/example/inspire"
)

func newApp(t testing.TB, with ...laraveltest.Option) *laraveltest.Client {
	t.Helper()

	return laraveltest.New(t, laravel.Options{
		Packages: []laravel.Package{inspire.New()},
	}, with...)
}

func TestTheRouteAnswersWithAQuote(t *testing.T) {
	client := newApp(t)

	client.Get("/inspire").AssertOK().AssertHeaderPresent("X-Inspiration")
	client.Get("/vendor/inspire/inspire.css").AssertOK()
}
```

<!-- Extract the helper, not a shared application instance. Each call to `newApp` builds a fresh application with its own sessions, cache, fakes, clock, and configuration, so tests can't affect one another and may run in parallel with `t.Parallel()`. Calling `t.Helper()` makes Go report setup failures on the calling test's line instead of inside `newApp`. -->
共有のアプリケーションインスタンスではなく、ヘルパーを抽出してください。`newApp` を呼び出すたびに、独自のセッション、キャッシュ、フェイク、クロック、設定を持つ新しいアプリケーションが構築されるため、テスト同士が影響し合うことはなく、`t.Parallel()` を使って並列に実行できます。`t.Helper()` を呼び出すと、Go はセットアップの失敗を `newApp` の内部ではなく、呼び出し元のテストの行で報告します。

<!-- As your test suite grows across multiple files, move `newApp` into a file like `helpers_test.go` in `package inspire_test` so every `*_test.go` file in the package can call it. If your module has several Go packages that all need the same test application, place the helper in an `internal/testapp` package. -->
テストスイートが複数のファイルにまたがるようになったら、`newApp` を `package inspire_test` 内の `helpers_test.go` のようなファイルに移動し、パッケージ内のすべての `*_test.go` ファイルから呼び出せるようにしてください。モジュールに同じテスト用アプリケーションを必要とする Go パッケージが複数ある場合は、ヘルパーを `internal/testapp` パッケージに配置してください。

<!-- When every test in your package needs shared setup, such as a database driver and [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database) for package migrations, default environment variables, or a host route to verify package middleware, add that setup inside `newApp`. Prepend your shared `laraveltest.Option` values before `with...` so options passed by a single test override the defaults: -->
パッケージ内のすべてのテストで共通のセットアップが必要な場合は、そのセットアップを `newApp` 内に追加してください。たとえば、パッケージのマイグレーション用のデータベースドライバーと [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database)、デフォルトの環境変数、パッケージのミドルウェアを検証するためのホスト側のルートなどです。個々のテストから渡されたオプションでデフォルトを上書きできるように、共通の `laraveltest.Option` 値を `with...` の前に追加してください。

```go
// helpers_test.go
package inspire_test

import (
	"testing"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"
	"go.laravel.com/laraveltest"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"github.com/example/inspire"
)

func newApp(t testing.TB, with ...laraveltest.Option) *laraveltest.Client {
	t.Helper()

	with = append([]laraveltest.Option{
		laraveltest.Env(map[string]string{"DATABASE_URL": "sqlite::memory:"}),
		laraveltest.RefreshDatabase,
	}, with...)

	return laraveltest.New(t, laravel.Options{
		Drivers:  []db.Driver{sqlite.Driver},
		Packages: []laravel.Package{inspire.New()},
		Routes: laravel.Routes{
			Web: func(route *routing.Router, _ *config.Config) {
				route.Get("/host", func(r *web.Request) *web.Response {
					return web.Text("ok")
				})
			},
		},
	}, with...)
}
```

<!-- When a package repository has no `.env` file, your package's settings keep their fallbacks. When a single test needs a setting changed, pass `laraveltest.Env` to `newApp`: -->
パッケージのリポジトリに `.env` ファイルがない場合、パッケージの設定はフォールバック値を保持します。特定のテストで設定を変更するには、`newApp` に `laraveltest.Env` を渡してください。

```go
func TestTurningOffTheHeaderSkipsTheMiddleware(t *testing.T) {
	client := newApp(t, laraveltest.Env(map[string]string{"INSPIRE_HEADER": "off"}))

	client.Get("/inspire").AssertOK().AssertHeaderMissing("X-Inspiration")
}
```

<!-- If a single test needs to adjust `laravel.Options` directly, for example to check that a consuming application can remove your package's middleware, pass a `laraveltest.OptionFunc` to `newApp`: -->
個々のテストで `laravel.Options` を直接調整する必要がある場合、たとえばパッケージを利用するアプリケーションがそのパッケージのミドルウェアを削除できることを確認する場合は、`laraveltest.OptionFunc` を `newApp` に渡してください:

```go
func TestAnApplicationCanRemoveTheMiddleware(t *testing.T) {
	client := newApp(t, laraveltest.OptionFunc(func(_ testing.TB, options *laravel.Options) {
		options.Middleware = func(m *laravel.Middleware, _ *config.Config) {
			m.Remove(inspire.AddInspiration{})
		}
	}))

	client.Get("/inspire").AssertOK().AssertHeaderMissing("X-Inspiration")
}
```

<!-- Because `laraveltest.New` fails the test when the application can't start, test a [startup check](#checks-at-startup) by calling `laravel.New` yourself and asserting that it returns an error: -->
`laraveltest.New` はアプリケーションが起動できないとテストを失敗させるため、[startup check](#checks-at-startup) は `laravel.New` を直接呼び出し、エラーを返すことをアサートしてテストしてください。

```go
func TestAQuoteWithALineBreakStopsTheApplication(t *testing.T) {
	_, err := laravel.New(laravel.Options{
		Config: laraveltest.Config(),
		Env:    config.NewEnv(nil),
		Packages: []laravel.Package{
			inspire.New(func(cfg *inspire.Config) {
				cfg.Quotes = append(cfg.Quotes, "Line one\nLine two")
			}),
		},
	})

	if err == nil || !strings.Contains(err.Error(), "can't be sent in a header") {
		t.Fatalf("got %v, want an error about the header", err)
	}
}
```

<!-- Run your package's tests with `go test ./...`. To explore additional requests, assertions, and fakes the test client offers, check out the [testing guide](testing.md). -->
`go test ./...` でパッケージのテストを実行してください。テストクライアントが提供するその他のリクエスト、アサーション、フェイクについては、[testing guide](testing.md) を参照してください。
