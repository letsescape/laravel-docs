<!-- # Directory structure -->
# Directory structure

<!--
- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `bootstrap` directory](#the-bootstrap-directory)
    - [The `commands` directory](#the-commands-directory)
    - [The `database` directory](#the-database-directory)
    - [The `features` directory](#the-features-directory)
    - [The `handlers` directory](#the-handlers-directory)
    - [The `jobs` directory](#the-jobs-directory)
    - [The `listeners` directory](#the-listeners-directory)
    - [The `models` directory](#the-models-directory)
    - [The `public` directory](#the-public-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `routes` directory](#the-routes-directory)
    - [The `services` directory](#the-services-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [Adding your own packages](#adding-your-own-packages)
    - [Business logic](#business-logic)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `bootstrap` directory](#the-bootstrap-directory)
    - [The `commands` directory](#the-commands-directory)
    - [The `database` directory](#the-database-directory)
    - [The `features` directory](#the-features-directory)
    - [The `handlers` directory](#the-handlers-directory)
    - [The `jobs` directory](#the-jobs-directory)
    - [The `listeners` directory](#the-listeners-directory)
    - [The `models` directory](#the-models-directory)
    - [The `public` directory](#the-public-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `routes` directory](#the-routes-directory)
    - [The `services` directory](#the-services-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [Adding your own packages](#adding-your-own-packages)
    - [Business logic](#business-logic)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- A new Laravel application already has a place for your routes, handlers, models, and page components, so you, your teammates, and the agents that write code with you know where to find each part. The layout is a starting point. Laravel doesn't look for your code by its location, so you may move a package wherever it reads best in your application. -->
新しいLaravelアプリケーションには、ルート、ハンドラー、モデル、ページコンポーネントの置き場所があらかじめ用意されているため、あなたもチームメイトも、一緒にコードを書くエージェントも、各部分がどこにあるかを把握できます。この構成は出発点です。Laravelは場所を基準にコードを探すわけではないため、アプリケーション内で最も読みやすくなる場所にパッケージを移動できます。

<!-- As you work, a few paths appear that Git ignores: the `app` binary that `go build` writes, `node_modules/`, the assets Vite builds into `public/build/`, the SSR bundle in `bootstrap/ssr/`, and your `.env` file. -->
作業を進めると、Gitが無視するパスがいくつか現れます。`go build`が書き出す`app`バイナリ、`node_modules/`、Viteが`public/build/`にビルドするアセット、`bootstrap/ssr/`内のSSRバンドル、そして`.env`ファイルです。

<a name="the-root-directory"></a>
<!-- ## The root directory -->
## The root directory

<!-- The root of a new application holds these files and directories: -->
新しいアプリケーションのルートには、次のファイルとディレクトリがあります。

<!--
| Path | What it holds |
| --- | --- |
| `main.go` | Your program's entry point, which builds your application and runs it. |
| `bootstrap/` | Your application's [options](#the-bootstrap-directory), such as its routes, middleware, database drivers, migrations, and commands. |
| `commands/` | Your [console commands](console.md#writing-commands) and your [schedule](scheduling.md). |
| `database/` | The migrations that create and change your tables, the seeders that fill them, and your model factories. |
| `features/` | Your [feature flags](feature-flags.md). |
| `handlers/` | The functions that answer requests, in a package for each part of your application. |
| `jobs/` | Your [queued jobs](queues.md#creating-jobs), and `jobs.All`, which lists them. |
| `listeners/` | Your [event listeners](events.md#defining-listeners). |
| `models/` | Your [models](models.md), the structs that read and write your tables. |
| `public/` | Files your application serves as they are, such as `favicon.ico` and the assets in `public/build/`. |
| `resources/` | Your frontend's source, such as page components and styles, and your views. |
| `routes/` | Your route files. |
| `services/` | Your application's own [services](#the-services-directory), such as API clients, built from your settings. |
| `storage/` | [Files your application writes](#the-storage-directory) as it runs, such as uploads and logs. |
| `tests/` | Your [tests](testing.md#writing-tests), and `tests.New`, which builds your application for them. |
| `.env.example` | The environment variables your application reads, with placeholder values. |
| `go.mod`, `go.sum` | Your module's name and its dependencies. |
| `package.json`, `vite.config.ts`, `tsconfig.json` | Your frontend's npm packages and scripts, its Vite build, and its TypeScript settings. |
-->
| パス | 内容 |
| --- | --- |
| `main.go` | アプリケーションをビルドして実行する、プログラムのエントリーポイント。 |
| `bootstrap/` | ルート、ミドルウェア、データベースドライバー、マイグレーション、コマンドなど、アプリケーションの[options](#the-bootstrap-directory)。 |
| `commands/` | あなたの[console commands](console.md#writing-commands)と[schedule](scheduling.md)。 |
| `database/` | テーブルを作成・変更するマイグレーション、テーブルにデータを投入するシーダー、およびモデルファクトリー。 |
| `features/` | あなたの[feature flags](feature-flags.md)。 |
| `handlers/` | リクエストに応答する関数。アプリケーションの各部分に対応するパッケージにまとめられています。 |
| `jobs/` | [queued jobs](queues.md#creating-jobs) と、それらを一覧にした `jobs.All`。 |
| `listeners/` | あなたの[event listeners](events.md#defining-listeners)。 |
| `models/` | テーブルの読み書きを行う構造体である、アプリケーションの[models](models.md)。 |
| `public/` | `favicon.ico`や`public/build/`内のアセットなど、アプリケーションがそのまま配信するファイル。 |
| `resources/` | ページコンポーネントやスタイルなどのフロントエンドのソース、およびビュー。 |
| `routes/` | ルートファイル。 |
| `services/` | 設定に基づいて構築される、APIクライアントなどのアプリケーション独自の[services](#the-services-directory)。 |
| `storage/` | アップロードやログなど、実行時の[Files your application writes](#the-storage-directory)。 |
| `tests/` | あなたの[tests](testing.md#writing-tests)と、それらのためにアプリケーションをビルドする`tests.New`。 |
| `.env.example` | アプリケーションが読み取る環境変数。値にはプレースホルダーが設定されています。 |
| `go.mod`, `go.sum` | モジュールの名前とその依存関係。 |
| `package.json`, `vite.config.ts`, `tsconfig.json` | フロントエンドの npm パッケージとスクリプト、Vite ビルド、TypeScript の設定。 |

<!-- `main.go` is short, and most applications never change it. It builds your application from the options in `bootstrap` and runs the command you named on the command line. With no command name, it starts the server: -->
`main.go`は短く、ほとんどのアプリケーションでは変更しません。`bootstrap`のオプションからアプリケーションを構築し、コマンドラインで指定したコマンドを実行します。コマンド名を指定しない場合は、サーバーを起動します:

```go
package main

import (
	laravel "github.com/laravel/go-framework"

	"app/bootstrap"
)

func main() {
	laravel.Run(bootstrap.Options())
}
```

<a name="the-bootstrap-directory"></a>
<!-- ### The `bootstrap` directory -->
### The `bootstrap` directory

<!-- `bootstrap/app.go` describes your application in one function, `Options`. It names your views, your route files, and the path of the [health route](routing.md#the-health-route). It lists the [database drivers](database.md#drivers) your application uses, and the lists that your other directories keep, such as your [migrations](migrations.md#registering-migrations) and commands. It also adds the [session authentication](authentication.md) and [Inertia](inertia.md#the-inertia-middleware) middleware to your web routes: -->
`bootstrap/app.go`は、`Options`という1つの関数でアプリケーションを記述します。ビュー、ルートファイル、[health route](routing.md#the-health-route)のパスを指定します。アプリケーションが使用する[database drivers](database.md#drivers)と、[migrations](migrations.md#registering-migrations)やコマンドなど、他のディレクトリで管理するリストを列挙します。また、Webルートに[session authentication](authentication.md)ミドルウェアと[Inertia](inertia.md#the-inertia-middleware)ミドルウェアを追加します:

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/db/postgres"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/web"

	"app/commands"
	"app/database/migrations"
	"app/database/seeders"
	"app/features"
	"app/jobs"
	"app/listeners"
	"app/models"
	"app/resources"
	"app/routes"
	"app/services"
)

func Options() laravel.Options {
	return laravel.Options{
		Services: laravel.BuildServices(services.New),
		Views:    resources.Views,
		Routes: laravel.Routes{
			Web:      routes.Web,
			API:      routes.API,
			Channels: routes.Channels,
			Health:   "/up",
		},
		Drivers:    []db.Driver{postgres.Driver},
		Migrations: migrations.All,
		Seeders:    seeders.All,
		Commands:   commands.All,
		Schedule:   commands.Schedule,
		Listeners:  listeners.All,
		Features:   features.All,
		Jobs:       jobs.All,
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Web.Append(auth.Session[models.User]{})
			m.Web.Append(inertia.Middleware{
				Share:     share,
				ErrorPage: "Error",
			})
		},
	}
}

func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		"name":      config.From(r).App.Name,
		"auth.user": models.CurrentUser(r),
	}, nil
}
```

<!-- You'll come back to `bootstrap/app.go` whenever you [change the default middleware](middleware.md#customizing-the-defaults) or [customize error handling](errors.md#customizing-the-error-handler). The options live in a package of their own so that `main.go` and your tests build the same application. For example, a test calls `laraveltest.New(t, bootstrap.Options())`, as the [testing guide](testing.md) describes. -->
[change the default middleware](middleware.md#customizing-the-defaults)または[customize error handling](errors.md#customizing-the-error-handler)を行うたびに、`bootstrap/app.go`に戻ってくることになります。`main.go`とテストで同じアプリケーションを構築できるように、オプションは専用のパッケージに置かれています。たとえば、[testing guide](testing.md)で説明されているように、テストは`laraveltest.New(t, bootstrap.Options())`を呼び出します。

<a name="the-commands-directory"></a>
<!-- ### The `commands` directory -->
### The `commands` directory

<!-- The `commands` directory holds your [console commands](console.md), one file each, and `commands.go`, which lists them in `All`. Your application starts with an example `inspire` command in `inspire.go`, which prints an inspiring quote when you run `go run . inspire`. It's there to show you a command's shape, so you may delete it once you've written your own. Remove `&Inspire{}` from `All` too. -->
`commands`ディレクトリには、[console commands](console.md)がそれぞれ1つのファイルに格納され、それらを`All`に列挙する`commands.go`も格納されています。アプリケーションには最初から、`inspire.go`にサンプルの`inspire`コマンドが用意されており、`go run . inspire`を実行すると、励みになる名言を表示します。これはコマンドの構成を示すためのものなので、自分のコマンドを書いたら削除してかまいません。`All`から`&Inspire{}`も削除してください。

<!-- To create a command, run `make:command` with the command's name. It writes the new command's file and adds the command to `All`: -->
コマンドを作成するには、コマンド名を指定して`make:command`を実行します。新しいコマンドのファイルが書き込まれ、そのコマンドが`All`に追加されます:

```shell
go run . make:command posts:prune
```

<!-- `schedule.go` holds the `Schedule` function, which defines your [scheduled tasks](scheduling.md), such as a command that runs every night. Your application's schedule starts empty. -->
`schedule.go`には`Schedule`関数があり、毎晩実行するコマンドなどの[scheduled tasks](scheduling.md)を定義します。アプリケーションのスケジュールは、最初は空です。

<a name="the-database-directory"></a>
<!-- ### The `database` directory -->
### The `database` directory

<!-- The `database/migrations` directory holds your [migrations](migrations.md), one file each, and `migrations.go`, which lists them in `All`. Your application starts with migrations that create the `users` table, the `features` table for [feature flags](feature-flags.md), and the `jobs` table for the [database queue](queues.md#the-jobs-table). `go run . make:migration` writes a new migration and adds it to the list. -->
`database/migrations`ディレクトリには、[migrations](migrations.md)がそれぞれ1つのファイルに格納され、それらを`All`に列挙する`migrations.go`も格納されています。アプリケーションには最初から、`users`テーブル、[feature flags](feature-flags.md)用の`features`テーブル、[database queue](queues.md#the-jobs-table)用の`jobs`テーブルを作成するマイグレーションが用意されています。`go run . make:migration`は新しいマイグレーションを書き込み、リストに追加します。

<!-- The `database/seeders` directory holds your [seeders](seeding.md), which fill your tables with data for development. `seeders.go` lists them in `All`, in the order that `db:seed` runs them, and the list starts empty. -->
`database/seeders`ディレクトリには、テーブルに開発用のデータを投入する[seeders](seeding.md)が格納されています。`seeders.go`は、`db:seed`が実行する順序でそれらを`All`に列挙しており、このリストは最初は空です。

<!-- The `database/factories` directory holds your [model factories](factories.md), which make models with fake values for your tests and seeders. Your application starts with a factory for `User`, and `go run . make:factory Post` writes a factory for the `Post` model. -->
`database/factories` ディレクトリには、テストやシーダー用にダミーの値を持つモデルを作成する [model factories](factories.md) が格納されます。アプリケーションには最初から `User` 用のファクトリが用意されており、`go run . make:factory Post` は `Post` モデル用のファクトリを作成します。

<a name="the-features-directory"></a>
<!-- ### The `features` directory -->
### The `features` directory

<!-- The `features` directory holds your [feature flags](feature-flags.md), and `features.go` lists them in `All`. The list starts empty. -->
`features` ディレクトリには [feature flags](feature-flags.md) が格納され、`features.go` の `All` にそれらが列挙されます。このリストは初期状態では空です。

<a name="the-handlers-directory"></a>
<!-- ### The `handlers` directory -->
### The `handlers` directory

<!-- [Handlers](handlers.md) are the functions your routes call. Give each part of your application its own package, named for what it handles, so a route file reads as `users.Show` and `orders.Store`: -->
[Handlers](handlers.md) は、ルートが呼び出す関数です。アプリケーションの各部分に、処理する対象にちなんだ名前の専用パッケージを用意すると、ルートファイルを `users.Show` や `orders.Store` と記述できます。

```text
handlers/
	orders/
		orders.go
	users/
		users.go
	welcome/
		welcome.go
```

<!-- Your application starts with the `welcome` package, whose `Show` handler renders the `Welcome` page component with `inertia.Render`. -->
アプリケーションには最初から `welcome` パッケージが用意されており、その `Show` ハンドラーは `inertia.Render` を使って `Welcome` ページコンポーネントをレンダリングします。

<a name="the-jobs-directory"></a>
<!-- ### The `jobs` directory -->
### The `jobs` directory

<!-- The `jobs` directory holds your [queued jobs](queues.md#creating-jobs), and `jobs.go` lists a value of each job type in `All`. A worker runs only the job types that `All` lists, and the list starts empty. `go run . make:job ProcessPodcast` writes a new job and adds it to the list. -->
`jobs` ディレクトリには [queued jobs](queues.md#creating-jobs) が格納され、`jobs.go` の `All` に各ジョブ型の値が列挙されます。ワーカーは `All` に列挙されたジョブ型のみを実行し、このリストは初期状態では空です。`go run . make:job ProcessPodcast` は新しいジョブを作成してリストに追加します。

<!-- A job that one of your own packages dispatches may live in that package instead, and `All` lists the job from there. To learn why, check out the section on [business logic](#business-logic). -->
独自のパッケージがディスパッチするジョブは、代わりにそのパッケージ内に配置することもでき、`All` にはその場所のジョブが列挙されます。その理由については、[business logic](#business-logic) のセクションを参照してください。

<a name="the-listeners-directory"></a>
<!-- ### The `listeners` directory -->
### The `listeners` directory

<!-- The `listeners` directory holds your [event listeners](events.md), one file each, and `listeners.go` lists them in `All`. The list starts empty. -->
`listeners` ディレクトリには [event listeners](events.md) がそれぞれ個別のファイルに格納され、`listeners.go` の `All` にそれらが列挙されます。このリストは初期状態では空です。

<a name="the-models-directory"></a>
<!-- ### The `models` directory -->
### The `models` directory

<!-- The `models` directory holds your [models](models.md), one file per table. A model is a plain struct that reads and writes one of your database tables. Your application starts with a `User` model in `models/user.go` for its `users` table, which [authentication](authentication.md) uses to log users in. Your handlers and tests import the package as `app/models` and use the model as `models.User`. -->
`models` ディレクトリには [models](models.md) がテーブルごとに1つのファイルに格納されます。モデルは、データベースの1つのテーブルを読み書きする通常の構造体です。アプリケーションには最初から、`users` テーブルに対応する `User` モデルが `models/user.go` に用意されており、[authentication](authentication.md) はこのモデルを使ってユーザーをログインさせます。ハンドラーやテストでは、パッケージを `app/models` としてインポートし、モデルを `models.User` として使用します。

<a name="the-public-directory"></a>
<!-- ### The `public` directory -->
### The `public` directory

<!-- Laravel serves the files in `public` to requests that match no route, so `public/favicon.ico` answers a request for `/favicon.ico`. When you run `npm run build`, Vite writes your compiled assets to `public/build`. -->
Laravel は、どのルートにも一致しないリクエストに対して `public` 内のファイルを配信するため、`/favicon.ico` へのリクエストには `public/favicon.ico` が応答します。`npm run build` を実行すると、Vite はコンパイル済みのアセットを `public/build` に書き込みます。

<!-- Anyone may download the files in `public`, so keep templates, configuration, and uploads you haven't checked out of it. -->
`public` 内のファイルは誰でもダウンロードできるため、テンプレート、設定、未確認のアップロードファイルはそこに置かないでください。

<a name="the-resources-directory"></a>
<!-- ### The `resources` directory -->
### The `resources` directory

<!-- The `resources` directory holds your frontend's source, which Vite builds into `public/build/`, and your views: -->
`resources` ディレクトリには、Vite が `public/build/` にビルドするフロントエンドのソースと、ビューが格納されています:

<!--
| Path | What it holds |
| --- | --- |
| `resources/js/app.tsx` | Your frontend's entry point, which starts Inertia in the browser. |
| `resources/js/pages/` | Your [Inertia](inertia.md) page components. A handler renders one by name, so `inertia.Render("Welcome", ...)` renders `Welcome.tsx`. `Error.tsx` renders your application's [error pages](inertia.md#error-pages). |
| `resources/views/app.html` | The [root view](inertia.md#the-root-view), the HTML document that every Inertia page renders in. Your other [views](views.md) live in `resources/views` too. |
| `resources/css/app.css` | Your styles, which import Tailwind. |
| `resources/images/` | Images your pages import. Vite bundles them with your other assets. |
| `resources/resources.go` | The `Views` variable, which embeds `resources/views` in your binary. `bootstrap/app.go` passes it to Laravel. |
-->
| パス | 格納される内容 |
| --- | --- |
| `resources/js/app.tsx` | ブラウザーで Inertia を起動する、フロントエンドのエントリーポイント。 |
| `resources/js/pages/` | [Inertia](inertia.md)ページコンポーネント。ハンドラーは名前を指定してコンポーネントをレンダリングするため、`inertia.Render("Welcome", ...)`は`Welcome.tsx`をレンダリングします。`Error.tsx`はアプリケーションの[error pages](inertia.md#error-pages)をレンダリングします。 |
| `resources/views/app.html` | すべての Inertia ページの描画先となる HTML ドキュメント、[root view](inertia.md#the-root-view)。その他の [views](views.md) も `resources/views` に配置されます。 |
| `resources/css/app.css` | Tailwind をインポートするスタイル。 |
| `resources/images/` | ページでインポートする画像。Vite が他のアセットとともにバンドルします。 |
| `resources/resources.go` | `resources/views` をバイナリに埋め込む `Views` 変数。`bootstrap/app.go` がこれを Laravel に渡します。 |

<a name="the-routes-directory"></a>
<!-- ### The `routes` directory -->
### The `routes` directory

<!-- The `routes` directory holds your route files. Most routes belong in `routes/web.go`, whose routes run with sessions, encrypted cookies, and [CSRF protection](csrf.md). Routes in `routes/api.go` are stateless and report errors as JSON. Laravel prefixes their URIs with `/api`, so the `/version` route in `routes/api.go` responds at `/api/version`. `routes/channels.go` decides who may subscribe to your [broadcast channels](broadcasting.md#authorizing-subscriptions). To learn more about each route file, check out the routing guide's section on [the default route files](routing.md#the-default-route-files). -->
`routes`ディレクトリにはルートファイルを格納します。ほとんどのルートは`routes/web.go`に定義し、そのルートはセッション、暗号化されたCookie、[CSRF protection](csrf.md)を使用して実行されます。`routes/api.go`のルートはステートレスで、エラーをJSONで報告します。LaravelはこれらのURIに`/api`というプレフィックスを付けるため、`routes/api.go`の`/version`ルートは`/api/version`で応答します。`routes/channels.go`は、誰が[broadcast channels](broadcasting.md#authorizing-subscriptions)を購読できるかを決定します。各ルートファイルについて詳しくは、ルーティングガイドの[the default route files](routing.md#the-default-route-files)のセクションを参照してください。

<a name="the-services-directory"></a>
<!-- ### The `services` directory -->
### The `services` directory

<!-- Your handlers and jobs often share a service, such as a payment provider's client, that you build once from your settings. `services/services.go` holds these services in three parts: the `Services` struct, the `New` function that builds the struct from your [settings](configuration.md#your-own-settings), and the `From` function that returns the struct from a context. The struct starts empty. For example, to add a billing client, add a field for it and set the field in `New`: -->
ハンドラやジョブでは、決済プロバイダのクライアントなど、設定から一度だけ構築するサービスを共有することがよくあります。`services/services.go`は、`Services`構造体、[settings](configuration.md#your-own-settings)からその構造体を構築する`New`関数、コンテキストからその構造体を返す`From`関数という3つの部分で、これらのサービスを管理します。この構造体は最初は空です。たとえば、請求処理用のクライアントを追加するには、そのフィールドを追加して`New`で設定します。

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

<!-- Here `app/billing` stands for a package of your own. `bootstrap/app.go` passes `New` to Laravel through `laravel.BuildServices`, and Laravel calls `New` once, while it builds your application. Every request shares the services that `New` built, so each service must be safe to use from several goroutines at once. -->
ここで、`app/billing`は独自のパッケージを表します。`bootstrap/app.go`は`laravel.BuildServices`を通じて`New`をLaravelに渡し、Laravelはアプリケーションの構築時に`New`を一度だけ呼び出します。すべてのリクエストが`New`で構築されたサービスを共有するため、各サービスは複数のgoroutineから同時に安全に使用できる必要があります。

<!-- `From` returns the services of the application that a [context carries](context.md#the-application). A [handler](handlers.md#handlers-with-dependencies) or a middleware passes its request, and a [job](queues.md#services-in-jobs), a command, a listener, or a scheduled task passes the `ctx` it received: -->
`From`は、[context carries](context.md#the-application)アプリケーションのサービスを返します。[handler](handlers.md#handlers-with-dependencies)またはミドルウェアは自身のリクエストを渡し、[job](queues.md#services-in-jobs)、コマンド、リスナ、またはスケジュールされたタスクは、受け取った`ctx`を渡します。

```go
invoices, err := services.From(r).Billing.Invoices(r)
```

<!-- Your tests build the same services, and [replace](testing.md#replacing-dependencies) only the ones a test needs to. When a service calls another API, build its client with Laravel's [HTTP client](http-client.md#base-urls-and-reusable-clients), such as `httpclient.BaseURL("https://api.stripe.com")`, so a test can fake its requests. -->
テストでは同じサービスを構築し、テストで必要なものだけを[replace](testing.md#replacing-dependencies)します。サービスが別のAPIを呼び出す場合は、テストでそのリクエストを偽装できるように、`httpclient.BaseURL("https://api.stripe.com")`などのLaravelの[HTTP client](http-client.md#base-urls-and-reusable-clients)を使用してクライアントを構築してください。

<!-- `services` is a package of its own because `bootstrap` imports your handlers and jobs. If a job imported `bootstrap` to reach a service, Go would reject the import cycle. A [package](packages.md#services) you install keeps its services itself, and you reach them through the package, such as `inspire.From(ctx)`. Install packages in `bootstrap.Options`, not in `Services`. -->
`bootstrap`がハンドラやジョブをインポートするため、`services`は独立したパッケージになっています。ジョブがサービスにアクセスするために`bootstrap`をインポートすると、Goは循環インポートを拒否します。インストールした[package](packages.md#services)は自身のサービスを保持し、`inspire.From(ctx)`のように、そのパッケージを通じてサービスにアクセスします。パッケージは`Services`ではなく、`bootstrap.Options`にインストールしてください。

<a name="the-storage-directory"></a>
<!-- ### The `storage` directory -->
### The `storage` directory

<!-- The `storage` directory holds the files your application writes while it runs, and Git ignores what's inside. `storage/app/private` and `storage/app/public` hold the files of the `local` and `public` [storage disks](filesystem.md). `storage/framework/sessions` holds sessions when `SESSION_DRIVER` is `file`, and `storage/logs` holds log files when you use the `daily` [log channel](logging.md#channels). The user your application runs as must be able to write to `storage`. -->
`storage`ディレクトリには、アプリケーションが実行中に書き込むファイルを格納し、その内容はGitに無視されます。`storage/app/private`と`storage/app/public`には、`local`と`public`の[storage disks](filesystem.md)のファイルを格納します。`SESSION_DRIVER`が`file`の場合、`storage/framework/sessions`にはセッションを格納し、`daily`の[log channel](logging.md#channels)を使用する場合、`storage/logs`にはログファイルを格納します。アプリケーションの実行ユーザーには、`storage`への書き込み権限が必要です。

<!-- In production, you'll usually store uploads in S3-compatible object storage instead, so every server sees the same files and the files survive a redeploy. To learn how, check out the file storage guide's section on [S3-compatible disks](filesystem.md#s3-compatible-disks). -->
本番環境では通常、代わりにS3互換のオブジェクトストレージにアップロードファイルを保存します。これにより、すべてのサーバーが同じファイルを参照でき、再デプロイ後もファイルが保持されます。方法については、ファイルストレージガイドの[S3-compatible disks](filesystem.md#s3-compatible-disks)のセクションを参照してください。

<a name="the-tests-directory"></a>
<!-- ### The `tests` directory -->
### The `tests` directory

<!-- `tests/tests.go` holds `tests.New`, which builds your application for a test from the same options as `main.go`. Each test gets a fresh database that Laravel builds from your migrations. Your tests live in `tests/feature`, in the `feature_test` package, and send requests and run commands through the application that `tests.New` builds. Your application starts with two tests: `welcome_test.go` checks the welcome page, and `api_test.go` checks the API route. Run them with `go test ./...`. They need PostgreSQL to be running. To learn more, check out the testing guide's section on [writing tests](testing.md#writing-tests). -->
`tests/tests.go`には`tests.New`が含まれており、`main.go`と同じオプションからテスト用のアプリケーションを構築します。各テストには、Laravelがマイグレーションから構築する新しいデータベースが用意されます。テストは`tests/feature`内の`feature_test`パッケージに配置され、`tests.New`が構築するアプリケーションを通じてリクエストを送信し、コマンドを実行します。アプリケーションには最初から2つのテストが用意されています。`welcome_test.go`はウェルカムページを確認し、`api_test.go`はAPIルートを確認します。`go test ./...`で実行してください。これらのテストにはPostgreSQLが起動している必要があります。詳しくは、テストガイドの[writing tests](testing.md#writing-tests)のセクションを参照してください。

<a name="adding-your-own-packages"></a>
<!-- ## Adding your own packages -->
## Adding your own packages

<!-- As your application grows, you'll write code that none of the starting directories fits, such as the code that charges your customers. Add a package for it beside the others. Your module is named `app`, so a directory called `billing` is the package `app/billing`. -->
アプリケーションが成長するにつれて、顧客に課金するコードなど、初期状態のどのディレクトリにも収まらないコードを書くようになります。そのためのパッケージを、ほかのパッケージと並べて追加してください。モジュール名は`app`なので、`billing`というディレクトリは`app/billing`パッケージになります。

<!-- Name a package for what it provides, not for the kind of code it holds. For example, a package named `billing` with a `billing.Charge` function tells a reader more than `util.BillingService` does. Two more conventions keep your layout readable: -->
パッケージには、含まれるコードの種類ではなく、提供する機能に基づいて名前を付けてください。たとえば、`billing.Charge`関数を持つ`billing`というパッケージは、`util.BillingService`よりも多くの情報を読み手に伝えます。さらに、次の2つの規約に従うと、構成を把握しやすくなります。

<!--
- Put your application's own code in ordinary packages at the root, such as `app/billing`. An application doesn't need an `internal` directory, because no other module imports it.
- Put middleware you write in the package it belongs with, such as `billing.Subscribed` in `app/billing`. If you named a package of your own `middleware`, it would share its name with Laravel's `middleware` package, and every file that used both would need an import alias.
-->
- アプリケーション独自のコードは、`app/billing`など、ルートにある通常のパッケージに配置してください。アプリケーションはほかのモジュールからインポートされないため、`internal`ディレクトリは必要ありません。
- 自分で書くミドルウェアは、`app/billing`内の`billing.Subscribed`のように、関連するパッケージに配置してください。独自のパッケージに`middleware`という名前を付けると、Laravelの`middleware`パッケージと名前が重複し、両方を使用するすべてのファイルでインポートエイリアスが必要になります。

<!-- Code in your packages reaches the application through the context it receives, as a handler does. A function that takes `ctx` can [run queries](database.md#running-queries), read `config.From(ctx)`, and reach [`services.From(ctx)`](handlers.md#handlers-with-dependencies). So the same function works when a handler, a job, a command, or a test calls it. -->
パッケージ内のコードは、ハンドラーと同様に、受け取ったコンテキストを通じてアプリケーションにアクセスします。`ctx`を受け取る関数は、[run queries](database.md#running-queries)ことや、`config.From(ctx)`の読み取り、[`services.From(ctx)`](handlers.md#handlers-with-dependencies)へのアクセスができます。そのため、ハンドラー、ジョブ、コマンド、テストのいずれから呼び出しても、同じ関数が動作します。

<a name="business-logic"></a>
<!-- ### Business logic -->
### Business logic

<!-- When a handler's work grows past reading input and returning a response, such as placing an order, move the work into a function in a package named for that part of your business. Write it as a plain function that takes `ctx` first, and pass it everything else it needs as arguments. For example, this `PlaceOrder` function creates the order and queues its fulfillment in one transaction: -->
注文の作成など、ハンドラーの処理が入力の読み取りとレスポンスの返却だけでは収まらなくなったら、その処理を、業務のその部分にちなんだ名前のパッケージ内の関数に移してください。最初の引数に`ctx`を受け取る通常の関数として記述し、それ以外に必要なものはすべて引数として渡してください。たとえば、この`PlaceOrder`関数は、1つのトランザクション内で注文を作成し、その出荷処理をキューに登録します。

```go
// store/orders.go
package store

import (
	"context"

	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/queue"

	"app/models"
)

func PlaceOrder(ctx context.Context, customer models.User, productID, quantity int) (models.Order, error) {
	order := models.Order{UserID: customer.ID, ProductID: productID, Quantity: quantity}
	err := db.Transaction(ctx, func(ctx context.Context) error {
		if err := model.Create(ctx, &order); err != nil {
			return err
		}
		_, err := queue.Dispatch(ctx, FulfillOrder{OrderID: order.ID})

		return err
	})

	return order, err
}
```

<!-- The `FulfillOrder` job that `PlaceOrder` dispatches lives beside it, in the same package: -->
`PlaceOrder`がディスパッチする`FulfillOrder`ジョブは、同じパッケージ内に並べて配置します。

```go
// store/fulfill_order.go
package store

import "context"

type FulfillOrder struct {
	OrderID int64
}

func (j FulfillOrder) Handle(ctx context.Context) error {
	// Pack and ship the order...

	return nil
}
```

<!-- The handler reads the request, then passes the logged-in user and the form's values on to `PlaceOrder`: -->
ハンドラーはリクエストを読み取り、ログイン中のユーザーとフォームの値を`PlaceOrder`に渡します。

```go
// handlers/orders/orders.go
package orders

import (
	"github.com/laravel/go-framework/web"

	"app/models"
	"app/store"
)

func Store(r *web.Request) *web.Response {
	order, err := store.PlaceOrder(r, *r.User[models.User](), r.Int("product"), r.Int("quantity"))
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(order)
}
```

<!-- A job, a command, or a test calls `store.PlaceOrder` with its own `ctx`, as the handler passes `r`. A few conventions keep a function like `PlaceOrder` working from each of them: -->
ハンドラーが `r` を渡すのと同様に、ジョブ、コマンド、テストはそれぞれ独自の `ctx` を渡して `store.PlaceOrder` を呼び出します。`PlaceOrder` のような関数をこれらのどこからでも使えるようにするには、いくつかの規約に従います。

<!--
- Pass in the user and any request data as arguments. A job or a command has no request and no logged-in user, so a function that read them from a request would only work in a handler. To check what the user may do, call the [ability](authorization.md#checking-types-other-than-users) with the user, as in `policies.UpdatePost(&post)(&user)`. The ability returns the same denial that `auth.Authorize` returns in a handler, which responds with a `403` and the denial's message.
- Reach the database, the cache, and your [services](handlers.md#handlers-with-dependencies) through `ctx`. Use a struct with methods only for code that keeps state between calls.
- Name the package for the business, such as `store` or `billing`, not for its handlers. Here the handlers live in `orders`, so a business package also named `orders` would need an import alias in the handler.
- Keep the jobs a package dispatches in that package, as `FulfillOrder` lives in `store` beside `PlaceOrder`. If `FulfillOrder` lived in the `jobs` package, `jobs` would import `store` to do the work while `store` imported `jobs` to dispatch it, and Go doesn't allow that cycle. List the job in `jobs.All` as `store.FulfillOrder{}`.
-->
- ユーザーとリクエストデータを引数として渡します。ジョブやコマンドにはリクエストもログイン中のユーザーもないため、それらをリクエストから読み取る関数はハンドラー内でしか動作しません。ユーザーに許可されている操作を確認するには、`policies.UpdatePost(&post)(&user)` のようにユーザーを渡して [ability](authorization.md#checking-types-other-than-users) を呼び出します。この能力は、ハンドラー内で `auth.Authorize` が返すものと同じ拒否を返します。ハンドラーは `403` と拒否メッセージで応答します。
- データベース、キャッシュ、および独自の [services](handlers.md#handlers-with-dependencies) には、`ctx` を通じてアクセスします。メソッドを持つ構造体は、呼び出し間で状態を保持するコードにのみ使用します。
- パッケージ名はハンドラーではなく、`store` や `billing` のように業務に基づいて付けます。ここではハンドラーが `orders` にあるため、業務パッケージにも `orders` という名前を付けると、ハンドラー内でインポートエイリアスが必要になります。
- パッケージがディスパッチするジョブは、そのパッケージ内に置きます。たとえば、`FulfillOrder` は `store` 内で `PlaceOrder` と並んで配置されています。`FulfillOrder` が `jobs` パッケージ内にあると、`jobs` は処理を実行するために `store` をインポートし、一方で `store` はそのジョブをディスパッチするために `jobs` をインポートすることになります。Go はこのような循環を許可しません。ジョブは `jobs.All` に `store.FulfillOrder{}` として記載します。
