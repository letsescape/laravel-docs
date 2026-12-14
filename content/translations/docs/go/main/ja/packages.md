<!-- # Package development -->
# Package development

<!--
- [Introduction](#introduction)
- [Creating a package](#creating-a-package)
- [Installing a package](#installing-a-package)
- [Configuration](#configuration)
    - [Changing a package's settings](#changing-a-packages-settings)
- [Services](#services)
- [Routes](#routes)
    - [Broadcast channels](#broadcast-channels)
- [Middleware](#middleware)
- [Views](#views)
- [Assets](#assets)
    - [Building assets with Vite](#building-assets-with-vite)
- [Migrations](#migrations)
    - [Seeders](#seeders)
- [Commands](#commands)
- [Jobs, listeners, and scheduled tasks](#jobs-listeners-and-scheduled-tasks)
- [Feature flags](#feature-flags)
- [Stores and drivers](#stores-and-drivers)
- [Errors](#errors)
- [Logging](#logging)
- [Checks at startup](#checks-at-startup)
- [Testing packages](#testing-packages)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Creating a package](#creating-a-package)
- [Installing a package](#installing-a-package)
- [Configuration](#configuration)
    - [Changing a package's settings](#changing-a-packages-settings)
- [Services](#services)
- [Routes](#routes)
    - [Broadcast channels](#broadcast-channels)
- [Middleware](#middleware)
- [Views](#views)
- [Assets](#assets)
    - [Building assets with Vite](#building-assets-with-vite)
- [Migrations](#migrations)
    - [Seeders](#seeders)
- [Commands](#commands)
- [Jobs, listeners, and scheduled tasks](#jobs-listeners-and-scheduled-tasks)
- [Feature flags](#feature-flags)
- [Stores and drivers](#stores-and-drivers)
- [Errors](#errors)
- [Logging](#logging)
- [Checks at startup](#checks-at-startup)
- [Testing packages](#testing-packages)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Packages are the main way to add features to Laravel. A package might be a client for a payment provider, or a complete admin panel with its own routes, views, and tables. -->
パッケージは、Laravelに機能を追加する主な手段です。パッケージには、決済プロバイダー用のクライアントや、独自のルート、ビュー、テーブルを備えた本格的な管理パネルなどがあります。

<!-- Many Go modules, such as an SDK for a payment provider, work in any Go program, and you add them with `go get` as usual. This page covers the other kind: modules built for Laravel, which add routes, middleware, views, assets, migrations, and commands to an application. A Laravel package is an ordinary Go module with a type that implements `laravel.Package`, and an application installs the package by adding a value of that type to its options. -->
決済プロバイダー用のSDKなど、多くのGoモジュールはどのGoプログラムでも動作し、通常どおり`go get`で追加できます。このページでは、もう一方の種類、つまりアプリケーションにルート、ミドルウェア、ビュー、アセット、マイグレーション、コマンドを追加する、Laravel向けに作られたモジュールを扱います。Laravelパッケージは、`laravel.Package`を実装する型を持つ通常のGoモジュールです。アプリケーションは、その型の値を自身のオプションに追加することでパッケージをインストールします。

<!-- To show each piece, this page builds `github.com/example/inspire`, a package that serves inspiring quotes. Along the way, the package adds settings, routes, middleware, a view, and a stylesheet to every application that installs it. -->
各要素を説明するために、このページでは、心を奮い立たせる名言を提供するパッケージ`github.com/example/inspire`を作成します。その過程で、このパッケージをインストールするすべてのアプリケーションに、設定、ルート、ミドルウェア、ビュー、スタイルシートを追加します。

<a name="creating-a-package"></a>
<!-- ## Creating a package -->
## Creating a package

<!-- Create a module, and add Laravel to it: -->
モジュールを作成し、Laravelを追加します：

```shell
go mod init github.com/example/inspire
go get github.com/laravel/go-framework
```

<!-- A package is any type with a `Register` method that takes a `*laravel.Registrar`. Laravel calls `Register` when the application starts, and your package adds its routes, middleware, and everything else through the registrar's methods. Each method matches one of the options that your application sets in `bootstrap/app.go`: -->
パッケージとは、`*laravel.Registrar`を受け取る`Register`メソッドを持つ任意の型です。Laravelはアプリケーションの起動時に`Register`を呼び出し、パッケージはレジストラのメソッドを通じてルート、ミドルウェア、その他すべてを追加します。各メソッドは、アプリケーションが`bootstrap/app.go`で設定するオプションのいずれかに対応しています：

```go
// Package inspire serves inspiring quotes in a Laravel application.
package inspire

import (
	"math/rand/v2"

	laravel "github.com/laravel/go-framework"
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
	// Read settings, then add routes, middleware, assets, and more...

	return nil
}

// Random returns one of the quotes.
func (q *Quotes) Random() string {
	return q.all[rand.IntN(len(q.all))]
}
```

<!-- Your package calls every registrar method it needs from that one `Register` method. You may call any of these: -->
パッケージは、その単一の`Register`メソッドから、必要なレジストラのメソッドをすべて呼び出します。次のいずれも呼び出すことができます：

<!--
| Method | Adds |
| --- | --- |
| `Env()` | Nothing. It returns the environment to read [your settings](#configuration) from. |
| `Config()` | Nothing. It returns the application's configuration. |
| `Services` | The package's [services](#services), which its jobs and the application's handlers find through the context |
| `Web`, `API` | [Routes](#routes) in the web or API group |
| `Channels` | [Broadcast channels](#broadcast-channels) and who may subscribe to them |
| `Middleware` | [Middleware](#middleware), to the global, web, or API stack |
| `Assets` | [Files](#assets) served at `/vendor/<namespace>/` |
| `Migrations`, `Seeders` | [Migrations](#migrations) that `migrate` runs, and [seeders](#seeders) that `db:seed` runs |
| `Commands` | [Commands](#commands) that the application runs by name |
| `Jobs`, `Listeners`, `Schedule` | [Queued jobs, event listeners, and scheduled tasks](#jobs-listeners-and-scheduled-tasks) |
| `Features` | [Feature flags](#feature-flags) |
| `Mailer`, `NotificationChannels`, `QueueConnection`, `Ticks` | A [mailer](mail.md#writing-a-transport), [notification channels](notifications.md#channels-of-your-own), a [queue connection](queues.md#writing-a-driver), or [ticks](scheduling.md#ticks), which work as the application's own do |
| `SlackActions` | The [actions](slack.md#writing-actions) behind the package's Slack buttons and menus |
-->
| メソッド | 追加するもの |
| --- | --- |
| `Env()` | 何も追加しません。[your settings](#configuration) の読み取り元となる環境を返します。 |
| `Config()` | 何も追加しません。アプリケーションの設定を返します。 |
| `Services` | パッケージの [services](#services)。パッケージのジョブとアプリケーションのハンドラーは、コンテキストを通じてこれを見つけます |
| `Web`, `API` | web または API グループ内の [Routes](#routes) |
| `Channels` | [Broadcast channels](#broadcast-channels) と、それらをサブスクライブできるユーザー |
| `Middleware` | [Middleware](#middleware)をグローバル、Web、またはAPIスタックに追加 |
| `Assets` | `/vendor/<namespace>/` で配信される [Files](#assets) |
| `Migrations`, `Seeders` | `migrate` が実行する [Migrations](#migrations) と、`db:seed` が実行する [seeders](#seeders) |
| `Commands` | アプリケーションが名前で実行する [Commands](#commands) |
| `Jobs`, `Listeners`, `Schedule` | [Queued jobs, event listeners, and scheduled tasks](#jobs-listeners-and-scheduled-tasks) |
| `Features` | [Feature flags](#feature-flags) |
| `Mailer`, `NotificationChannels`, `QueueConnection`, `Ticks` | アプリケーション独自のものと同様に動作する [mailer](mail.md#writing-a-transport)、[notification channels](notifications.md#channels-of-your-own)、[queue connection](queues.md#writing-a-driver)、または [ticks](scheduling.md#ticks) |
| `SlackActions` | パッケージの Slack ボタンやメニューを支える [actions](slack.md#writing-actions) |

<a name="installing-a-package"></a>
<!-- ## Installing a package -->
## Installing a package

<!-- Installing a package takes two steps. First, add the module to your application: -->
パッケージのインストールには2つの手順があります。まず、アプリケーションにモジュールを追加します。

```shell
go get github.com/example/inspire
```

<!-- Then add the package to `Packages` in `bootstrap/app.go`: -->
次に、`bootstrap/app.go` の `Packages` にパッケージを追加します。

```go
package bootstrap

import (
	"github.com/example/inspire"
	laravel "github.com/laravel/go-framework"

	"app/routes"
)

func Options() laravel.Options {
	return laravel.Options{
		Packages: []laravel.Package{inspire.New()},
		Routes:   laravel.Routes{Web: routes.Web, API: routes.API, Health: "/up"},
	}
}
```

<!-- Once the package is listed, its routes, pages, migrations, and commands work in your application. Laravel registers packages in the order you list them, then applies your application's own options after every package, so your application may change or remove anything a package adds. Your tests build their application from the same `bootstrap.Options`, so they install the package too. -->
パッケージを一覧に追加すると、そのルート、ページ、マイグレーション、コマンドがアプリケーションで動作するようになります。Laravel は一覧に記載された順序でパッケージを登録し、すべてのパッケージの後にアプリケーション独自のオプションを適用するため、アプリケーションはパッケージが追加したものを変更または削除できます。テストも同じ `bootstrap.Options` からアプリケーションを構築するため、パッケージもインストールされます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Most packages have settings that each application chooses, such as an API key or whether a feature is on. Give your package a `Config` type, and fill it in `Register` from `app.Env()`. That's the environment Laravel reads its own settings from, so your package's settings come from `.env` on a developer's machine and from the process's environment on a server: -->
ほとんどのパッケージには、API キーや機能を有効にするかどうかなど、アプリケーションごとに選択する設定があります。パッケージに `Config` 型を用意し、`Register` で `app.Env()` から値を設定します。これは Laravel が自身の設定を読み取る環境と同じなので、パッケージの設定は開発者のマシンでは `.env` から、サーバーではプロセスの環境から取得されます。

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
		Quotes: strings.FieldsFunc(env.String("INSPIRE_QUOTES", ""), func(c rune) bool { return c == '|' }),
	}
	q.all = slices.Concat(builtIn, cfg.Quotes)

	// ...

	return nil
}
```

<!-- Here, `builtIn` is the package's own list of quotes. If a variable holds a value that doesn't parse, such as `INSPIRE_HEADER=maybe`, the application refuses to start, and its error lists your package's setting beside any of Laravel's own settings that are invalid. -->
ここで、`builtIn` はパッケージ独自の名言リストです。変数に `INSPIRE_HEADER=maybe` のような解析できない値が入っている場合、アプリケーションは起動せず、エラーには Laravel 自身の無効な設定とともに、パッケージの設定が表示されます。

<a name="changing-a-packages-settings"></a>
<!-- ### Changing a package's settings -->
### Changing a package's settings

<!-- Sometimes an application needs to set a value in code instead of in its environment, such as adding a quote of its own. To support that, let your constructor take functions that change the settings after your package reads them from the environment: -->
アプリケーションでは、独自の名言を追加する場合など、環境ではなくコードで値を設定する必要があることもあります。これに対応するには、パッケージが環境から設定を読み取った後に、その設定を変更する関数をコンストラクタで受け取れるようにします。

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
`Register` で、環境を読み取った後、設定を使用する前に、それらの関数をそれぞれ呼び出します。

```go
for _, change := range q.configure {
	change(&cfg)
}
q.all = slices.Concat(builtIn, cfg.Quotes)
```

<!-- An application then passes its change to `inspire.New` in `bootstrap/app.go`: -->
アプリケーションは、`bootstrap/app.go` で `inspire.New` に変更を渡します。

```go
quotes := inspire.New(func(cfg *inspire.Config) {
	cfg.Quotes = append(cfg.Quotes, "Ship it. - Taylor")
})
```

<a name="services"></a>
<!-- ## Services -->
## Services

<!-- The `*Quotes` value that `New` returns is also your package's service, because it holds the quotes. Your package's routes may use that value directly in `Register`, but its [jobs](#jobs-listeners-and-scheduled-tasks) can't, because a worker builds each job from the data that was queued. Register the value with `app.Services` instead, and give your package a `From` function that returns the value from a context: -->
`New` が返す `*Quotes` の値は、名言を保持しているため、パッケージのサービスでもあります。パッケージのルートは `Register` 内でその値を直接使用できますが、[jobs](#jobs-listeners-and-scheduled-tasks) は使用できません。ワーカーがキューに入れられたデータから各ジョブを構築するためです。代わりに `app.Services` でその値を登録し、コンテキストからその値を返す `From` 関数をパッケージに用意してください:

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

<!-- `laravel.ServicesOf` looks up services by their type in the application that the context carries, so register a type that belongs to your package. If two packages register services of the same type, the application refuses to start. Your jobs may then reach the quotes from the `ctx` they receive, and the application's handlers may reach them from the request: -->
`laravel.ServicesOf` は、コンテキストが保持するアプリケーション内で型に基づいてサービスを検索するため、パッケージに属する型を登録してください。2つのパッケージが同じ型のサービスを登録すると、アプリケーションは起動を拒否します。これにより、ジョブは受け取った `ctx` から名言にアクセスでき、アプリケーションのハンドラーはリクエストからアクセスできます:

```go
quote := inspire.From(r).Random()
```

<!-- `From` panics if the application didn't list your package in `bootstrap.Options`, because that mistake is in the application's setup, not in any one request. -->
アプリケーションが `bootstrap.Options` にパッケージを列挙していない場合、`From` はパニックを発生させます。これは個々のリクエストではなく、アプリケーションの構成上の誤りだからです。

<a name="routes"></a>
<!-- ## Routes -->
## Routes

<!-- Most packages that serve pages or an API add routes of their own. Add routes to the web group with `app.Web`, or to the API group under `/api` with `app.API`. Each method takes a function shaped like the ones in your application's route files, which receives the router and the application's configuration. The routes run the middleware of the group you add them to: -->
ページや API を提供するほとんどのパッケージは、独自のルートを追加します。`app.Web` で web グループにルートを追加するか、`app.API` で `/api` 配下の API グループにルートを追加してください。各メソッドは、アプリケーションのルートファイルにあるものと同じ形式の関数を受け取ります。その関数には、ルーターとアプリケーションの設定が渡されます。ルートは、追加先のグループのミドルウェアを実行します:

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

<!-- Start your routes' names with your package's name, such as `inspire.page`, so applications link to them with `urls.Route(r, "inspire.page")` and the names don't collide with the application's own. If two routes share a path or a name, the application refuses to start, and the error says where each route was registered. -->
ルート名は `inspire.page` のようにパッケージ名で始めてください。そうすることで、アプリケーションは `urls.Route(r, "inspire.page")` でルートにリンクでき、アプリケーション自身のルート名との衝突も避けられます。2つのルートが同じパスまたは名前を持つ場合、アプリケーションは起動を拒否し、エラーには各ルートの登録場所が示されます。

<a name="broadcast-channels"></a>
<!-- ### Broadcast channels -->
### Broadcast channels

<!-- A package that [broadcasts](broadcasting.md) to private or presence channels decides who may subscribe to them. For example, a billing package that pushes each invoice's status to the browser should let only the invoice's owner listen. Authorize your channels with `app.Channels`, which takes the same kind of function as the application's `Routes.Channels`: -->
プライベートチャネルやプレゼンスチャネルに [broadcasts](broadcasting.md) するパッケージは、それらを誰が購読できるかを決定します。たとえば、各請求書のステータスをブラウザーにプッシュする請求処理パッケージでは、その請求書の所有者だけが受信できるようにする必要があります。`app.Channels` でチャネルの認可を行ってください。これは、アプリケーションの `Routes.Channels` と同じ種類の関数を受け取ります:

```go
app.Channels(func(channel *routing.Channels) {
	channel.Private("billing.invoices.{invoice}", b.AuthorizeInvoice)
})
```

<!-- Laravel matches your patterns before the application's, so start each pattern with your package's name, as `billing.invoices.{invoice}` does. Leave `Via` to the application, because `Via` picks the broadcast connection for every channel, not only yours. -->
Laravel はアプリケーションのパターンより先にパッケージのパターンを照合するため、`billing.invoices.{invoice}` のように各パターンをパッケージ名で始めてください。`Via` はアプリケーションに任せてください。`Via` は、パッケージのチャネルだけでなく、すべてのチャネルのブロードキャスト接続を選択するためです。

<a name="middleware"></a>
<!-- ## Middleware -->
## Middleware

<!-- Your package may add [middleware](middleware.md) to the application with `app.Middleware`, which receives the same `*laravel.Middleware` as the application's `Middleware` option. Because your package reads its settings at the top of `Register`, you may add a middleware only when its setting is on, instead of checking the setting on every request: -->
パッケージは `app.Middleware` を使ってアプリケーションに [middleware](middleware.md) を追加できます。これは、アプリケーションの `Middleware` オプションと同じ `*laravel.Middleware` を受け取ります。パッケージは `Register` の冒頭で設定を読み込むため、リクエストごとに設定を確認する代わりに、設定が有効な場合にのみミドルウェアを追加できます:

```go
if cfg.Header {
	app.Middleware(func(m *laravel.Middleware) {
		m.Web.Append(AddInspiration{Quotes: q})
	})
}
```

<!-- Here, `AddInspiration` is the package's middleware, which adds a quote to each response's headers. The application's `Middleware` option runs after every package, so an application that doesn't want the header may remove the middleware with `m.Remove(inspire.AddInspiration{})`. -->
ここで、`AddInspiration` はパッケージのミドルウェアで、各レスポンスのヘッダーに名言を追加します。アプリケーションの `Middleware` オプションはすべてのパッケージの後に実行されるため、このヘッダーが不要なアプリケーションでは、`m.Remove(inspire.AddInspiration{})` でミドルウェアを削除できます。

<a name="views"></a>
<!-- ## Views -->
## Views

<!-- A package ships its [views](views.md) as `html/template` files that it embeds, so the views compile into the application's binary with the rest of the package. Keep them in a `views` directory in your module, and register them with `app.Views` under your package's namespace: -->
パッケージは、[views](views.md) を埋め込みの `html/template` ファイルとして配布するため、ビューはパッケージのほかの部分とともにアプリケーションのバイナリにコンパイルされます。モジュール内の `views` ディレクトリに保存し、`app.Views` を使ってパッケージの名前空間に登録します。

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

<!-- The package's quote page links its stylesheet and another of the package's routes: -->
パッケージの名言ページは、そのスタイルシートと、パッケージの別のルートにリンクしています。

```html
<!-- views/quote.html -->

<link rel="stylesheet" href="{{vendorAsset "inspire" "inspire.css"}}">
<blockquote>{{.}}</blockquote>
<a href="{{route "inspire.page"}}">Another</a>
```

<!-- Your package's handlers render a view by its namespace and name, as in `inspire::quote`. Package views may call every one of [Laravel's helpers](templates.md#laravels-helpers), such as `csrfField` and `old`, and link to your package's routes with `route`: -->
パッケージのハンドラーは、`inspire::quote` のように名前空間と名前を指定してビューをレンダリングします。パッケージのビューでは、`csrfField` や `old` など、[Laravel's helpers](templates.md#laravels-helpers) のすべてを呼び出すことができ、`route` を使ってパッケージのルートにリンクできます。

```go
// Page answers GET /inspire/page with a quote on a page.
func (q *Quotes) Page(r *web.Request) *web.Response {
	return web.View("inspire::quote", q.Random())
}
```

<!-- Your views may include each other by their namespaced names, as in `{{template "inspire::card" .}}`. They may also include Laravel's own views, such as `{{template "mail::button" ...}}` in a package's mail. -->
ビューは、`{{template "inspire::card" .}}` のように名前空間付きの名前で互いをインクルードできます。また、パッケージのメール内で `{{template "mail::button" ...}}` を使うなど、Laravel 自体のビューをインクルードすることもできます。

<!-- To give your views functions of your own, such as one that formats a quote's author, add them with `app.ViewFuncs`. It takes the same kind of function as the application's [`ViewFuncs` option](views.md#sharing-data-with-all-views), which receives the context of each render. Your functions are available in every view, including the application's. If the application defines a function with the same name, the application's function replaces yours, so start each name with your package's name: -->
名言の著者を整形する関数など、独自の関数をビューで使えるようにするには、`app.ViewFuncs` で追加します。これはアプリケーションの [`ViewFuncs` option](views.md#sharing-data-with-all-views) と同じ種類の関数を受け取り、その関数には各レンダリングのコンテキストが渡されます。追加した関数は、アプリケーションのビューを含むすべてのビューで使用できます。アプリケーションが同じ名前の関数を定義すると、アプリケーションの関数がパッケージの関数を置き換えるため、各関数名の先頭にパッケージ名を付けてください。

```go
app.ViewFuncs(func(ctx context.Context) template.FuncMap {
	return template.FuncMap{
		"inspireAuthor": func(name string) string { return "by " + name },
	}
})
```

<!-- An application that wants your page in its own design may replace the view with its own file at `resources/views/vendor/inspire/quote.html`. To start from a copy of your view, the developer runs `go run . vendor:publish inspire quote`. The file replaces only that one view, so document the data each of your views receives, and keep each view small enough that an application can copy and change it in a few minutes. -->
アプリケーションで独自のデザインのページを表示したい場合は、`resources/views/vendor/inspire/quote.html` に独自のファイルを置いてビューを置き換えられます。パッケージのビューのコピーを出発点にするには、開発者が `go run . vendor:publish inspire quote` を実行します。このファイルが置き換えるのはそのビューだけなので、各ビューが受け取るデータをドキュメントに記載し、アプリケーション側で数分でコピーして変更できる程度に各ビューを小さく保ってください。

<a name="assets"></a>
<!-- ## Assets -->
## Assets

<!-- A deployed application is often a single binary, without your package's source files beside it. So your package embeds its stylesheets, scripts, and images with `//go:embed` and registers them with `app.Assets`, and Laravel serves them at `/vendor/<namespace>/<path>`: -->
デプロイされたアプリケーションは単一のバイナリであることが多く、その隣にパッケージのソースファイルはありません。そのため、パッケージは `//go:embed` でスタイルシート、スクリプト、画像を埋め込み、`app.Assets` で登録します。Laravel はそれらを `/vendor/<namespace>/<path>` で配信します。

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

<!-- To link to an asset from any view, including a mail view, use the `vendorAsset` function: -->
メールビューを含む任意のビューからアセットにリンクするには、`vendorAsset` 関数を使用します。

```html
<link rel="stylesheet" href="{{vendorAsset "inspire" "inspire.css"}}">
```

<!-- In Go code, such as a handler, call `view.VendorAsset(r, "inspire", "inspire.css")` instead. The URL includes a hash of the file's contents, as in `/vendor/inspire/inspire.css?id=34b6aba934cd2bfe`, so browsers may cache the file for a year and still download each new version. An application may replace one of your assets by placing its own file in `public/vendor/inspire`. -->
ハンドラーなどの Go コードでは、代わりに `view.VendorAsset(r, "inspire", "inspire.css")` を呼び出します。URL には `/vendor/inspire/inspire.css?id=34b6aba934cd2bfe` のようにファイルの内容のハッシュが含まれるため、ブラウザーはファイルを 1 年間キャッシュしながら、新しいバージョンが出るたびにダウンロードできます。アプリケーションは、独自のファイルを `public/vendor/inspire` に配置することで、パッケージのアセットを置き換えられます。

<a name="building-assets-with-vite"></a>
<!-- ### Building assets with Vite -->
### Building assets with Vite

<!-- If your package has JavaScript or CSS of its own, such as an admin dashboard's scripts, you may build the files with Vite. Build them before you release, and embed the build directory as you would any other assets, so applications that install your package don't need Node or Vite. -->
管理ダッシュボードのスクリプトなど、パッケージ独自の JavaScript や CSS がある場合は、Vite でファイルをビルドできます。パッケージをインストールするアプリケーションで Node や Vite が不要になるように、リリース前にビルドし、他のアセットと同様にビルドディレクトリを埋め込んでください。

<!-- For a single JavaScript entry point, this Vite configuration builds `dist/app.js`, and `dist/style.css` if the entry imports CSS. The file names stay the same from one build to the next, so your views can link to them: -->
JavaScript のエントリーポイントが 1 つの場合、この Vite 設定は `dist/app.js` をビルドし、そのエントリーが CSS をインポートしていれば `dist/style.css` もビルドします。ビルドを繰り返してもファイル名は変わらないため、ビューからリンクできます。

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

<!-- Set `base` to the URL your package serves its files from, such as `/vendor/dashboard/`, so the URLs of fonts and images in your CSS resolve. Then register `dist` with `app.Assets`, as the [assets](#assets) section shows, and link the built files from your views: -->
CSS 内のフォントや画像の URL が解決されるように、`base` を `/vendor/dashboard/` などの、パッケージがファイルを配信する URL に設定します。次に、[assets](#assets) セクションで示すように、`app.Assets` で `dist` を登録し、ビューからビルド済みのファイルにリンクします。

```html
<link rel="stylesheet" href="{{vendorAsset "dashboard" "style.css"}}">
<script type="module" src="{{vendorAsset "dashboard" "app.js"}}"></script>
```

<!-- An application downloads your module from its repository, so it receives only the files you commit. Commit `dist` rather than listing it in `.gitignore`, and rebuild it before you tag each release. -->
アプリケーションはリポジトリからモジュールをダウンロードするため、受け取るのはコミットされたファイルだけです。`dist` は `.gitignore` に記載するのではなくコミットし、各リリースにタグを付ける前に再ビルドしてください。

<a name="migrations"></a>
<!-- ## Migrations -->
## Migrations

<!-- If your package stores data, such as a billing package's invoices, it ships [migrations](migrations.md) that create its tables. Keep them in a `migrations` package inside your module, with an `All` list like the one your application keeps, and add them with `app.Migrations`: -->
請求処理パッケージの請求書など、パッケージがデータを保存する場合は、そのテーブルを作成する [migrations](migrations.md) を同梱します。モジュール内の `migrations` パッケージに、アプリケーションで保持しているものと同様の `All` リストとともに保存し、`app.Migrations` で追加します。

```go
app.Migrations(migrations.All...)
```

<!-- When an application runs `migrate`, Laravel runs your package's migrations together with the application's own, ordered by name, and `laraveltest.RefreshDatabase` builds them into the test database too. Start each migration's name with the time you created it, as `make:migration` does, such as `2026_11_11_090000_create_invoices_table`, so it runs after the tables it depends on. -->
アプリケーションが `migrate` を実行すると、Laravel はパッケージのマイグレーションをアプリケーション独自のマイグレーションとともに名前順で実行し、`laraveltest.RefreshDatabase` もそれらをテストデータベースに構築します。依存先のテーブルより後に実行されるように、`make:migration` と同様に、各マイグレーションの名前を作成時刻で始めてください。たとえば `2026_11_11_090000_create_invoices_table` のようにします。

<a name="seeders"></a>
<!-- ### Seeders -->
### Seeders

<!-- If your tables need rows before the application can work, such as the plans a billing package offers, ship a [seeder](seeding.md) that writes them, and add it with `app.Seeders`: -->
課金パッケージが提供するプランなど、アプリケーションが動作する前にテーブルに行が必要な場合は、それらを書き込む[seeder](seeding.md)を同梱し、`app.Seeders`で追加します:

```go
app.Seeders(laravel.Seeder{Name: "billing:plans", Run: seedPlans})
```

<!-- `db:seed` runs your seeders before the application's own, so the application's seeders may refer to the rows yours wrote. Start each seeder's name with your package's name, as `billing:plans` does. An application may replace one of your seeders by adding its own seeder with the same name. -->
`db:seed`は、アプリケーション自身のシーダーより先にパッケージのシーダーを実行するため、アプリケーションのシーダーはパッケージのシーダーが書き込んだ行を参照できます。`billing:plans`のように、各シーダーの名前をパッケージ名で始めてください。アプリケーションは、同じ名前の独自のシーダーを追加することで、パッケージのシーダーを置き換えられます。

<a name="commands"></a>
<!-- ## Commands -->
## Commands

<!-- Your package may give applications new [commands](console.md#writing-commands), such as one that lists every quote. Add them with `app.Commands`. A command's `Run` method receives a `ctx` that carries the application, so the command reads the same configuration and database as your routes. For anything else the command needs from your package, such as the quotes, give the command a field: -->
パッケージは、すべての名言を一覧表示するものなど、新しい[commands](console.md#writing-commands)をアプリケーションに提供できます。これらは`app.Commands`で追加します。コマンドの`Run`メソッドは、アプリケーションを保持する`ctx`を受け取るため、コマンドはルートと同じ設定とデータベースを読み取ります。名言など、コマンドがパッケージから必要とするその他のものについては、コマンドにフィールドを設けます:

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

<!-- In `Register`, add the command with the package's own value in that field: -->
`Register`で、そのフィールドにパッケージ自身の値を設定してコマンドを追加します:

```go
app.Commands(&ListQuotes{quotes: q})
```

<!-- Start your commands' names with your package's name, as `inspire:list` does, so `go run . list` shows them together. An application may replace one of your commands by adding its own command with the same name. -->
`inspire:list`のようにコマンド名をパッケージ名で始めると、`go run . list`でまとめて表示されます。アプリケーションは、同じ名前の独自のコマンドを追加することで、パッケージのコマンドを置き換えられます。

<a name="jobs-listeners-and-scheduled-tasks"></a>
<!-- ## Jobs, listeners, and scheduled tasks -->
## Jobs, listeners, and scheduled tasks

<!-- A package may do its work outside a request too, such as emailing a quote of the day to its subscribers each morning. Write the work as a [queued job](queues.md#creating-jobs), and add a value of its type with `app.Jobs` so the application's workers know how to run it. If you leave the type out, dispatching the job returns an error. To run the job on a timetable, schedule it with `app.Schedule`, which takes the same kind of function as the application's [schedule](scheduling.md#scheduling-from-packages): -->
パッケージは、毎朝その日の名言を購読者にメールで送信するなど、リクエストの外でも処理を実行できます。処理を[queued job](queues.md#creating-jobs)として記述し、`app.Jobs`でその型の値を追加すると、アプリケーションのワーカーがその実行方法を認識できるようになります。その型を追加しない場合、ジョブのディスパッチはエラーを返します。時刻表に従ってジョブを実行するには、アプリケーションの[schedule](scheduling.md#scheduling-from-packages)と同じ種類の関数を受け取る`app.Schedule`でスケジュールします:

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

<!-- Laravel defines your package's tasks before the application's own. To react to the application's [events](events.md), such as sending a quote to each new user, add listeners with `app.Listeners`. Your listeners run before the application's own listeners of the same event. To learn more, check out the events guide's section on [listeners from packages](events.md#listeners-from-packages). -->
Laravelは、アプリケーション自身のタスクより先にパッケージのタスクを定義します。新しいユーザーそれぞれに名言を送信するなど、アプリケーションの[events](events.md)に反応するには、`app.Listeners`でリスナーを追加します。パッケージのリスナーは、同じイベントに対するアプリケーション自身のリスナーより先に実行されます。詳しくは、イベントガイドの[listeners from packages](events.md#listeners-from-packages)のセクションを参照してください。

<a name="feature-flags"></a>
<!-- ## Feature flags -->
## Feature flags

<!-- To roll out a change to your package slowly, such as a new quote picker, define a [feature flag](feature-flags.md) for it and add it with `app.Features`: -->
新しい名言選択機能など、パッケージへの変更を段階的に展開するには、その変更のための[feature flag](feature-flags.md)を定義し、`app.Features`で追加します:

```go
var NewPicker = feature.Define("inspire.new_picker", func(ctx context.Context, _ feature.Global) (bool, error) {
	return false, nil
})

func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Features(NewPicker)

	return nil
}
```

<!-- Your handlers check the flag with `feature.Active(r, NewPicker)`, as the application's handlers do. Start each flag's name with your package's name, because two flags with the same name stop the application from starting. -->
ハンドラーでは、アプリケーションのハンドラーと同様に、`feature.Active(r, NewPicker)` でフラグを確認します。同じ名前のフラグが2つあるとアプリケーションが起動しなくなるため、各フラグの名前はパッケージ名で始めてください。

<a name="stores-and-drivers"></a>
<!-- ## Stores and drivers -->
## Stores and drivers

<!-- A package may give the application another place to keep its data, such as a cache store backed by a service your package wraps. Add the store under a name, and an application selects it with the same setting that selects one of Laravel's own stores: -->
パッケージは、パッケージがラップするサービスをバックエンドとするキャッシュストアなど、アプリケーションに別のデータ保存先を提供できます。ストアに名前を付けて追加すると、アプリケーションは Laravel 標準のストアを選択するのと同じ設定でそのストアを選択できます。

<!--
| Method | Adds | Picked by |
| --- | --- | --- |
| `app.CacheStore(name, store)` | A [`cache.Store`](cache.md#cache-stores-of-your-own) | `CACHE_STORE`, `CACHE_FAILOVER_STORES`, or [`cache.Named`](cache.md#using-several-stores) |
| `app.SessionStore(name, store)` | A [`session.Store`](session.md#session-stores-of-your-own) | `SESSION_DRIVER` |
| `app.FeatureStore(name, store)` | A [`feature.Store`](feature-flags.md#feature-stores-of-your-own) | `FEATURE_STORE` |
| `app.Mailer(name, transport)` | A [`mail.Transport`](mail.md#writing-a-transport) | `MAIL_MAILER` |
| `app.QueueConnection(name, connection)` | A [`queue.Connection`](queues.md#writing-a-driver) | `QUEUE_CONNECTION` |
-->
| メソッド | 追加するもの | 選択に使う設定 |
| --- | --- | --- |
| `app.CacheStore(name, store)` | [`cache.Store`](cache.md#cache-stores-of-your-own) | `CACHE_STORE`、`CACHE_FAILOVER_STORES`、または[`cache.Named`](cache.md#using-several-stores) |
| `app.SessionStore(name, store)` | [`session.Store`](session.md#session-stores-of-your-own) | `SESSION_DRIVER` |
| `app.FeatureStore(name, store)` | [`feature.Store`](feature-flags.md#feature-stores-of-your-own) | `FEATURE_STORE` |
| `app.Mailer(name, transport)` | [`mail.Transport`](mail.md#writing-a-transport) | `MAIL_MAILER` |
| `app.QueueConnection(name, connection)` | [`queue.Connection`](queues.md#writing-a-driver) | `QUEUE_CONNECTION` |

<!-- For example, this package adds a cache store named `vault`, so an application that installs the package sets `CACHE_STORE=vault`: -->
たとえば、このパッケージは `vault` という名前のキャッシュストアを追加するため、このパッケージをインストールするアプリケーションでは `CACHE_STORE=vault` を設定します。

```go
func (v *Vault) Register(app *laravel.Registrar) error {
	app.CacheStore("vault", NewCacheStore(app.Env().String("VAULT_URL", "")))

	return nil
}
```

<!-- Give each store a name of its own. If your package registers a name that one of Laravel's stores uses, such as `redis` or `database`, or a name that another package registered, the application refuses to start. -->
各ストアには固有の名前を付けてください。パッケージが `redis` や `database` など、Laravel のストアが使用する名前、または別のパッケージが登録した名前を登録すると、アプリケーションは起動を拒否します。

<a name="errors"></a>
<!-- ## Errors -->
## Errors

<!-- Some of your package's errors are the user's problem rather than a bug, such as a payment that the customer's bank declined. That error should reach the browser as a `402`, not a `500`. Give the error type a `StatusCode` method, and Laravel renders the error with that status without the application registering anything: -->
パッケージのエラーには、顧客の銀行が支払いを拒否した場合など、バグではなくユーザー側の問題によるものもあります。そのようなエラーは、`500` ではなく `402` としてブラウザに届くべきです。エラー型に `StatusCode` メソッドを定義すると、アプリケーション側で何も登録しなくても、Laravel はそのステータスでエラーを表示します。

```go
// CardDeclined is a payment the customer's bank refused.
type CardDeclined struct{}

func (CardDeclined) Error() string { return "The card was declined." }

func (CardDeclined) StatusCode() int { return http.StatusPaymentRequired }
```

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- A package may send the application's logs somewhere of its own, such as an error tracker. `app.LogHandler` takes a function that receives the application's `slog` handler and returns a handler that sees every record first. Pass each record on to the application's handler as well, so the application's log channels still receive it. `slog.NewMultiHandler` sends each record to both handlers: -->
パッケージは、エラートラッカーなどの独自の送信先にアプリケーションのログを送信できます。`app.LogHandler` は、アプリケーションの `slog` ハンドラーを受け取り、すべてのレコードを最初に受け取るハンドラーを返す関数を受け付けます。アプリケーションのログチャンネルにも引き続きレコードが届くように、各レコードをアプリケーションのハンドラーにも渡してください。`slog.NewMultiHandler` は各レコードを両方のハンドラーに送信します。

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

<!-- Here, `t.Handler` stands for the package's own `slog.Handler`, which sends records at or above the given level to the tracker. Your handler receives each record with the context it was logged with, so `web.RequestID(ctx)` returns the ID of the request that logged the record. To learn which records Laravel logs, such as a line for each request, check out the [logging guide](logging.md). -->
ここで、`t.Handler` はパッケージ独自の `slog.Handler` を表し、指定されたレベル以上のレコードをトラッカーに送信します。ハンドラーは各レコードを、そのレコードがログに記録されたときのコンテキストとともに受け取るため、`web.RequestID(ctx)` はそのレコードをログに記録したリクエストの ID を返します。リクエストごとのログ行など、Laravel がどのようなレコードをログに記録するかについては、[logging guide](logging.md) を参照してください。

<a name="checks-at-startup"></a>
<!-- ## Checks at startup -->
## Checks at startup

<!-- A package that can't run with a bad setting should say so when the application starts, rather than on the first request. Return an error from `Register`, and the application doesn't start. The error names your package's type, so the developer knows which package to look at. -->
不正な設定では動作できないパッケージは、最初のリクエスト時ではなく、アプリケーションの起動時にそのことを知らせるべきです。`Register` からエラーを返すと、アプリケーションは起動しません。エラーにはパッケージの型名が含まれるため、開発者はどのパッケージを調べればよいかがわかります。

<!-- For example, a quote with a line break in it can't be sent in a header. When its header is on, the quotes package checks every quote in `Register` and refuses to start if one of them has a control character: -->
たとえば、改行を含む引用文はヘッダーで送信できません。ヘッダーが有効な場合、quotes パッケージは `Register` ですべての引用文をチェックし、いずれかに制御文字が含まれていると起動を拒否します。

```go
if !cfg.Header {
	return nil
}

i := slices.IndexFunc(q.all, func(quote string) bool {
	return strings.ContainsFunc(quote, unicode.IsControl)
})
if i >= 0 {
	return fmt.Errorf("the quote %q can't be sent in a header: turn off INSPIRE_HEADER, or remove the quote", q.all[i])
}
```

<!-- Laravel may call `Register` more than once on the same value, such as when a test looks up your application's migrations before it builds the application. Make each call set your package up identically by assigning its settings and lists in `Register`, as `q.all = slices.Concat(...)` does, rather than appending to what an earlier call left behind. -->
Laravel は、同じ値に対して `Register` を複数回呼び出すことがあります。たとえば、テストがアプリケーションを構築する前に、そのアプリケーションのマイグレーションを調べる場合です。前の呼び出しで残された内容に追加するのではなく、`q.all = slices.Concat(...)` と同様に `Register` で設定とリストを代入することで、呼び出すたびにパッケージが同じ状態にセットアップされるようにしてください。

<a name="testing-packages"></a>
<!-- ## Testing packages -->
## Testing packages

<!-- A package has no `bootstrap/app.go` of its own, so its tests build a small application that installs the package, as a real application would. Pass `laraveltest.New` options that list your package: -->
パッケージには独自の `bootstrap/app.go` がないため、テストでは実際のアプリケーションと同じようにパッケージをインストールする小さなアプリケーションを構築します。パッケージを列挙した `laraveltest.New` オプションを渡します:

```go
package inspire_test

import (
	"testing"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/laraveltest"

	"github.com/example/inspire"
)

func TestTheRouteAnswersWithAQuote(t *testing.T) {
	client := laraveltest.New(t, laravel.Options{
		Packages: []laravel.Package{inspire.New()},
	})

	client.Get("/inspire").AssertOK()
}
```

<!-- A test shouldn't depend on the machine it runs on, so `laraveltest.New` gives packages an empty environment, and your package's settings get their fallbacks. To test your package with a setting changed, set the variable with `laraveltest.Env`: -->
テストは実行されるマシンに依存すべきではないため、`laraveltest.New` はパッケージに空の環境を提供し、パッケージの設定にはフォールバック値が適用されます。設定を変更してパッケージをテストするには、`laraveltest.Env` で変数を設定します:

```go
func TestTheHeaderTurnsOff(t *testing.T) {
	client := laraveltest.New(t, laravel.Options{
		Packages: []laravel.Package{inspire.New()},
	}, laraveltest.Env(map[string]string{"INSPIRE_HEADER": "off"}))

	client.Get("/inspire").AssertOK().AssertHeaderMissing("X-Inspiration")
}
```

<!-- To learn more about the requests, assertions, and fakes the test client offers, check out the [testing guide](testing.md). -->
テストクライアントが提供するリクエスト、アサーション、フェイクについて詳しくは、[testing guide](testing.md) を参照してください。
