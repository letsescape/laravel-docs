<!-- # Directory Structure -->
# Directory Structure

- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [Your application's packages](#your-applications-packages)
    - [Configuring your application](#configuring-your-application)
    - [Routes, handlers, and middleware](#routes-handlers-and-middleware)
    - [Models](#models)
    - [Services and settings](#services-and-settings)
    - [Console commands and the schedule](#console-commands-and-the-schedule)
    - [Events and listeners](#events-and-listeners)
    - [Jobs](#jobs)
    - [Adding your own packages](#adding-your-own-packages)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- A new Laravel application already has a place for your routes, handlers, models, and page components, so you, your teammates, and the agents that write code with you know where to find each part. -->
新しいLaravelアプリケーションには、ルート、ハンドラー、モデル、ページコンポーネントの配置場所があらかじめ用意されています。そのため、自分やチームメンバー、一緒にコードを書くエージェントが、それぞれの部分をどこで探せばよいか把握できます。

<!-- As you work, a few paths appear that Git ignores: the `app` binary that `go build` writes, `node_modules/`, the assets Vite builds into `public/build/`, the SSR bundle in `bootstrap/ssr/`, and your `.env` file. -->
作業を進めると、Git が無視するパスが生成されます。`go build` が作る `app` バイナリ、`node_modules/`、Vite が `public/build/` に生成するアセット、`bootstrap/ssr/` の SSR バンドル、`.env` ファイルです。

<a name="the-root-directory"></a>
<!-- ## The root directory -->
## The root directory

| パス | 内容 |
| --- | --- |
| `go.mod`, `go.sum` | モジュール名と Laravel を含む依存関係。 |
| `main.go` | アプリケーションを構築して実行するプログラムのエントリーポイント。 |
| `.env` | データベース URL や暗号化キーなどの [environment configuration](configuration.md#environment-configuration)。 |
| `package.json` | フロントエンドの依存関係と `npm run dev` などの npm スクリプト。 |
| `vite.config.ts` | プラグイン、フロントエンドのエントリーポイント、`npm run check` の書式・lint ルールなど、Vite の設定。 |
| `database/migrations/` | 変更ごとに一つの Go ファイルで記述する [migrations](migrations.md)。 |
| `database/schema/` | マイグレーションをまとめる際に `schema:dump` が書き出す [schema files](migrations.md#squashing-migrations)。 |
| `database/seeders/` | データベースに行を投入する [seeders](seeding.md)。 |
| `database/factories/` | テストやシーダ用にダミー値を持つモデルを生成する [model factories](factories.md)。 |
| `bootstrap/`, `routes/`, `handlers/`, `models/` など | アプリケーションの [Go packages](#your-applications-packages)。 |
| `resources/` | ページコンポーネントやスタイルなどの [frontend's source](#the-resources-directory) とビュー。 |
| `public/` | `favicon.ico` や `public/build/` のアセットなど、そのまま配信するファイル。 |
| `storage/` | アップロードやログなど、実行中の [Files your application writes](#the-storage-directory)。 |
| `bootstrap/ssr/` | `npm run build:ssr` が生成する [server-side rendering](inertia.md#server-side-rendering) バンドル。 |
| `tests/` | [tests](#the-tests-directory)。 |

<!-- `go.mod` names your module `app`, so your packages import one another by paths that start with `app`, as in `app/models`. A directory you add, such as `billing`, becomes the package `app/billing`. -->
`go.mod` ではモジュール名が `app` なので、パッケージ同士は `app/models` のように `app` から始まるパスでインポートします。`billing` ディレクトリを追加すると `app/billing` パッケージになります。

<a name="the-resources-directory"></a>
<!-- ### The `resources` directory -->
### The `resources` directory

<!-- The `resources` directory holds your frontend's source, which Vite builds into `public/build/`, and your views: -->
`resources` ディレクトリには、Vite が `public/build/` にビルドするフロントエンドのソースとビューを配置します。

| パス | 内容 |
| --- | --- |
| `resources/js/app.tsx` | Inertia を起動するフロントエンドのエントリーポイント。 |
| `resources/js/pages/` | [Inertia](inertia.md) のページコンポーネント。ハンドラーは名前で描画し、`inertia.Render("Welcome", ...)` は `Welcome.tsx` を描画します。`Error.tsx` はアプリケーションの [error pages](inertia.md#error-pages) を描画します。 |
| `resources/views/app.html` | 各ページを描画する HTML 文書である [root view](inertia.md#the-root-view)。他の [views](views.md) も `resources/views` に置きます。 |
| `resources/css/app.css` | Tailwind をインポートするスタイル。 |
| `resources/images/` | ページでインポートする画像。Vite が他のアセットとともにバンドルします。 |
| `resources/resources.go` | 単一ファイルとしてデプロイできるように、`resources/views` をバイナリに埋め込む `Views` 変数。 |

<a name="the-storage-directory"></a>
<!-- ### The `storage` directory -->
### The `storage` directory

<!-- The `storage` directory holds the files your application writes, and Git ignores what's inside. `storage/app/` is for files your application keeps, such as uploads. The `public` [disk](filesystem.md) stores its files in `storage/app/public`, and Laravel [serves them](filesystem.md#the-public-disk) at `/storage`, so a user can download an avatar stored at `avatars/1.png` from `/storage/avatars/1.png`. The `local` disk keeps private files in `storage/app/private`. -->
`storage` はアプリケーションが書き込むファイルを保持し、Git は内容を無視します。`storage/app/` にはアップロードなどの保管ファイルを置きます。`public` の [disk](filesystem.md) は `storage/app/public` に保存し、Laravel が `/storage` で [serves them](filesystem.md#the-public-disk) のように配信します。`avatars/1.png` に保存したアバターは `/storage/avatars/1.png` からダウンロードできます。`local` ディスクは非公開ファイルを `storage/app/private` に保存します。

<!-- In production, you'll usually store uploads in object storage instead, so every server sees the same files and they survive a redeploy. [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) works out of the box with nothing to install, and you can also use any [S3-compatible disk](filesystem.md#s3-compatible-disks) by filling in the `AWS_*` variables in your `.env` file. -->
本番では通常、全サーバーが同じファイルを参照でき、再デプロイ後も保持されるように、アップロードをオブジェクトストレージへ保存します。[Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) は追加インストールなしで使えます。`.env` の `AWS_*` 変数を設定すれば、任意の [S3-compatible disk](filesystem.md#s3-compatible-disks) も利用できます。

<!-- `storage/logs/` holds the files of the `daily` [log channel](logging.md#channels). New applications log to standard error and also write warnings and errors to a file for each day here. -->
`storage/logs/` は `daily` の [log channel](logging.md#channels) のファイルを保持します。新規アプリケーションは標準エラーにログを出力し、警告とエラーをここに日別ファイルとしても記録します。

<a name="the-tests-directory"></a>
<!-- ### The `tests` directory -->
### The `tests` directory

<!-- The `tests` directory holds your [tests](testing.md). They live in `tests/feature`, in the `feature_test` package, so they import your application's packages by path, as your other packages do, such as `app/models` and `app/tests`. Your application starts with two: `welcome_test.go` tests the welcome page, and `api_test.go` tests the `/api/version` route. Run them with `go test ./...`. They need a PostgreSQL database, as [Refreshing the database](testing.md#refreshing-the-database) explains. -->
`tests` ディレクトリには [tests](testing.md) があります。`tests/feature` の `feature_test` パッケージに配置されるため、他のパッケージと同様に `app/models` や `app/tests` などのパスでアプリケーションをインポートします。初期状態では、ようこそページを検証する `welcome_test.go` と `/api/version` を検証する `api_test.go` の二つがあります。`go test ./...` で実行します。[Refreshing the database](testing.md#refreshing-the-database) で説明する PostgreSQL データベースが必要です。

<a name="your-applications-packages"></a>
<!-- ## Your application's packages -->
## Your application's packages

<!-- Most of your code lives in Go packages at the root of your application. Each package holds one kind of code, such as `routes` for your route files and `models` for your models. -->
コードの大部分は、アプリケーションルートにある Go パッケージに配置します。ルートファイルの `routes`、モデルの `models` のように、各パッケージが一種類のコードを保持します。

<a name="configuring-your-application"></a>
<!-- ### Configuring your application -->
### Configuring your application

<!-- `bootstrap/app.go` configures your application. Its `Options` function names your route files, your views, your [database drivers](database.md#drivers), and your services, and it adds [session authentication](authentication.md) and the [Inertia middleware](inertia.md#the-inertia-middleware) to your web routes. It also collects the lists that your other packages keep, such as `migrations.All` and `commands.All`. You'll come back to it whenever you [change the default middleware](middleware.md#customizing-the-defaults) or [customize error handling](errors.md#customizing-the-error-handler). -->
`bootstrap/app.go` はアプリケーションを設定します。`Options` 関数はルートファイル、ビュー、[database drivers](database.md#drivers)、サービスを指定し、Web ルートに [session authentication](authentication.md) と [Inertia middleware](inertia.md#the-inertia-middleware) を追加します。`migrations.All` や `commands.All` など、他のパッケージの一覧も集めます。[change the default middleware](middleware.md#customizing-the-defaults) や [customize error handling](errors.md#customizing-the-error-handler) を行う際も、このファイルを編集します。

<!-- `main.go` runs that configuration with `laravel.Run(bootstrap.Options())`. With no arguments, it serves your application, and with a command name, such as `laravel migrate`, it runs that [console command](console.md). -->
`main.go` は `laravel.Run(bootstrap.Options())` でこの設定を実行します。引数がなければアプリケーションを配信し、`laravel migrate` などのコマンド名があれば、その [console command](console.md) を実行します。

<!-- `tests/tests.go` starts from the same `Options` function, so your tests run the application you ship. Its `New` function applies your test environment overrides with `laraveltest.Env` and adds `laraveltest.RefreshDatabase`, which gives each test its own database. Your tests call `tests.New(t)`, so add test-only overrides and options there, as [Configuring your tests](testing.md#configuring-your-tests) describes. -->
`tests/tests.go` も同じ `Options` 関数を使うため、実際に配布するアプリケーションをテストできます。`New` 関数は `laraveltest.Env` でテスト環境を上書きし、テストごとに独立したデータベースを提供する `laraveltest.RefreshDatabase` を追加します。テストは `tests.New(t)` を呼ぶので、[Configuring your tests](testing.md#configuring-your-tests) の説明に従い、テスト専用の上書きやオプションをそこに追加します。

<a name="routes-handlers-and-middleware"></a>
<!-- ### Routes, handlers, and middleware -->
### Routes, handlers, and middleware

<!-- The `routes` directory holds your route files. Most routes belong in `web.go`, whose routes run with sessions, encrypted cookies, [CSRF protection](csrf.md), and Inertia. Routes in `api.go` are stateless, and Laravel prefixes their URIs with `/api`, so the `/version` route in `api.go` responds at `/api/version`. `channels.go` decides who may subscribe to your private and presence [broadcast channels](broadcasting.md). To learn more, check out the routing guide's section on [the default route files](routing.md#the-default-route-files). -->
`routes` ディレクトリにルートファイルを置きます。大部分は、セッション、暗号化 Cookie、[CSRF protection](csrf.md)、Inertia が適用される `web.go` に置きます。`api.go` はステートレスで、URI に `/api` が付くため、`api.go` の `/version` は `/api/version` に応答します。`channels.go` は非公開およびプレゼンスの [broadcast channels](broadcasting.md) を誰が購読できるか決めます。詳細は [the default route files](routing.md#the-default-route-files) を参照してください。

<!-- Routes point at [handlers](handlers.md), the functions in `handlers` that turn a request into a response. Give each resource its own package, such as `handlers/posts` for the routes that list, show, and store posts, so your route file reads `posts.Index` and `posts.Store`. Your application starts with the `welcome` package, whose `Show` handler renders the welcome page. -->
ルートは、`handlers` 内でリクエストをレスポンスへ変換する関数である [handlers](handlers.md) を参照します。記事の一覧・表示・保存なら `handlers/posts` のようにリソースごとのパッケージを用意し、ルートから `posts.Index` や `posts.Store` を参照します。初期状態の `welcome` パッケージでは、`Show` ハンドラーがようこそページを描画します。

<!-- Your application has no package for [middleware](middleware.md). Put each middleware in the package of the feature it belongs to, such as `billing.Subscribed` in `app/billing`. A package of your own named `middleware` would share its name with Laravel's `middleware` package, so every file that used both would need an import alias. The `share` function in `bootstrap/app.go` [shares data](inertia.md#shared-data) with every page, such as the application's name and flashed status messages. -->
アプリケーションには [middleware](middleware.md) 専用のパッケージはありません。`app/billing` の `billing.Subscribed` のように、それぞれの機能のパッケージへ配置します。独自の `middleware` パッケージを作ると Laravel の `middleware` と同名になり、両方を使う全ファイルでインポートエイリアスが必要になります。`bootstrap/app.go` の `share` 関数は、アプリケーション名やフラッシュ状態メッセージなどを [shares data](inertia.md#shared-data) で全ページへ共有します。

<a name="models"></a>
<!-- ### Models -->
### Models

<!-- The `models` directory holds your [models](models.md). A model is a struct that reads and writes one of your database tables. Your application starts with a `User` model in `models/user.go` for its `users` table, which [authentication](authentication.md) uses to log users in. -->
`models` ディレクトリには [models](models.md) を配置します。モデルは一つのデータベーステーブルを読み書きする構造体です。初期状態では、`users` テーブル用の `User` モデルが `models/user.go` にあり、[authentication](authentication.md) がログインに使用します。

<a name="services-and-settings"></a>
<!-- ### Services and settings -->
### Services and settings

<!-- Most settings come from your `.env` file, so a new application has no configuration files. When you need to change something environment variables can't express, such as adding a storage disk, you add a `Configure` function to your options in `bootstrap/app.go`, as [Changing Laravel's configuration](configuration.md#changing-laravels-configuration) describes. -->
設定の大部分は `.env` から読み込むため、新規アプリケーションには設定ファイルがありません。ストレージディスクの追加など、環境変数で表現できない変更には、[Changing Laravel's configuration](configuration.md#changing-laravels-configuration) のように `bootstrap/app.go` のオプションへ `Configure` 関数を追加します。

<!-- Your handlers and jobs often share a service that you build once from [your own settings](configuration.md#your-own-settings), such as a payment provider's client. `services/services.go` holds them: the `Services` struct, the `New` function that builds it, and the `From` function that returns it from a context. The struct starts empty. For example, to add a billing client, add a field for it and set the field in `New`: -->
ハンドラーとジョブでは、決済プロバイダのクライアントなど、[your own settings](configuration.md#your-own-settings) から一度生成したサービスを共有することがよくあります。`services/services.go` には `Services` 構造体、それを生成する `New` 関数、コンテキストから返す `From` 関数があります。構造体は初めは空です。決済クライアントを追加するなら、そのフィールドを追加して `New` で設定します。

```go
package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"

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

<!-- Here `app/billing` stands for a package of your own. Laravel calls `New` once, while it builds your application, and a [handler](handlers.md#handlers-with-dependencies) reaches the client with `services.From(r).Billing`. Keep `services/services.go` focused on wiring your dependencies, and place each integration in its own package rather than putting all implementations in `services/`. To learn more about organizing services, avoiding import cycles, and keeping stateless domain logic in plain functions, check out the [services guide](services.md). -->
ここで `app/billing` は自分で作るパッケージを表します。Laravel はアプリケーションの構築中に `New` を一度呼び、[handler](handlers.md#handlers-with-dependencies) は `services.From(r).Billing` でクライアントを取得します。`services/services.go` は依存関係の接続に集中させ、すべてを `services/` に実装せず、各連携を専用パッケージへ置きます。サービス構成、循環インポートの回避、状態を持たないドメインロジックを通常の関数に置く方法は [services guide](services.md) を参照してください。

<!-- `services` is a package of its own because `bootstrap` imports your handlers and jobs. If a job imported `bootstrap` to reach a service, Go would reject the import cycle. -->
`bootstrap` はハンドラーとジョブをインポートするため、`services` は独立したパッケージになっています。ジョブがサービス取得のために `bootstrap` をインポートすると、循環インポートとして Go に拒否されます。

> [!WARNING]
> 全リクエストが `New` で作ったサービスを共有するため、各サービスは複数の goroutine から同時に安全に使える必要があります。ログインユーザーなどのリクエスト固有の値はフィールドに保存せず、メソッドの引数で渡してください。

<a name="console-commands-and-the-schedule"></a>
<!-- ### Console commands and the schedule -->
### Console commands and the schedule

<!-- The `commands` directory holds your [console commands](console.md#writing-commands). `commands.go` lists them in `All`, and `schedule.go` holds your [schedule](scheduling.md), which starts with an example that runs `inspire` every hour. -->
`commands` ディレクトリは [console commands](console.md#writing-commands) を保持します。`commands.go` の `All` に列挙し、`schedule.go` には毎時 `inspire` を実行する例を含む [schedule](scheduling.md) があります。

<!-- Your application starts with an example `inspire` command in `inspire.go`, which prints an inspiring quote when you run `laravel inspire`. It's there to show you a command's shape, so you may delete it once you've written your own. Remove `&Inspire{}` from `All` in `commands.go` and its entry in `schedule.go` too. -->
初期状態には `inspire.go` の `inspire` コマンド例があり、`laravel inspire` で心に響く言葉を出力します。コマンドの構成例なので、自作した後は削除できます。`commands.go` の `All` から `&Inspire{}` を、`schedule.go` から対応するエントリーも削除してください。

<a name="events-and-listeners"></a>
<!-- ### Events and listeners -->
### Events and listeners

<!-- The `events` directory holds your [events](events.md). An event is a struct that describes something your application did, such as `OrderPlaced`. The `listeners` directory holds the functions that respond to them, and `listeners.go` lists them in `All`. For example, a `SendOrderConfirmation` listener might email each customer a receipt. Your application starts with an `ExampleEvent` in `events/example.go` and a `HandleExample` listener in `listeners/example.go`, which you may delete once you've written your own. -->
`events` ディレクトリには [events](events.md) を配置します。イベントは `OrderPlaced` のように、アプリケーションで起きた事柄を表す構造体です。`listeners` には応答する関数を置き、`listeners.go` の `All` に列挙します。たとえば `SendOrderConfirmation` は顧客に領収書を送信できます。初期状態の `events/example.go` の `ExampleEvent` と `listeners/example.go` の `HandleExample` は、自作した後に削除できます。

<a name="jobs"></a>
<!-- ### Jobs -->
### Jobs

<!-- The `jobs` directory holds your [queued jobs](queues.md#creating-jobs), and `jobs.go` lists a value of each job type in `All`. The list starts empty, and `laravel make:job` adds each job it writes to `jobs.All`. -->
`jobs` ディレクトリには [queued jobs](queues.md#creating-jobs) を配置し、`jobs.go` の `All` に各ジョブ型の値を列挙します。最初は空で、`laravel make:job` が生成したジョブを `jobs.All` に追加します。

<a name="adding-your-own-packages"></a>
<!-- ### Adding your own packages -->
### Adding your own packages

<!-- As your application grows, you'll write code your application has no package for yet. Give each kind its own package. These are the usual ones: -->
アプリケーションが成長すると、まだパッケージのない種類のコードを書くようになります。それぞれ専用パッケージを用意します。よく使われるものは次のとおりです。

| パッケージ | 内容 |
| --- | --- |
| `features/` | [feature flags](feature-flags.md#defining-features)。 |
| `mails/` | [mailables](mail.md#writing-mailables)。 |
| `notifications/` | [notifications](notifications.md#writing-notifications)。 |
| `policies/` | [authorization policies](authorization.md#writing-policies)。 |

<!-- Name each package for what it provides, such as `billing` with a `billing.Charge` function, not for the kind of code it holds, such as `util`. Put them at the root rather than in an `internal` directory, because no other module imports your application. -->
パッケージには `util` のようなコード種別ではなく、`billing.Charge` を提供する `billing` のように機能を表す名前を付けます。他のモジュールがアプリケーションをインポートすることはないので、`internal` ディレクトリではなくルートに配置します。

<!-- Laravel doesn't look through your directories, so it runs only the code that `bootstrap.Options` lists. A mailable or a policy needs no listing, because your own code calls it. A job, a listener, a command, or a feature flag does, even when it lives in a package of its own. This `FulfillOrder` job lives in your `store` package, so `jobs.All` lists it from there: -->
Laravel はディレクトリを探索しないため、`bootstrap.Options` に列挙されたコードだけを実行します。Mailable やポリシーはアプリケーションから呼ぶため列挙不要です。ジョブ、リスナ、コマンド、機能フラグは、専用パッケージにあっても登録が必要です。次の `FulfillOrder` は `store` パッケージにあるため、`jobs.All` からその値を列挙します。

```go
// jobs/jobs.go
package jobs

import "app/store"

var All = []any{
	store.FulfillOrder{},
}
```

> [!WARNING]
> ジョブの登録を忘れると、ディスパッチ時に追加を求めるエラーが返ります。一方、リスナを登録し忘れると Laravel は呼び出さず、警告も出ません。
