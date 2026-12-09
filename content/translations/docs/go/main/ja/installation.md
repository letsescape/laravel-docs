<!-- # Installation -->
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
<!-- ## Meet Laravel -->
## Meet Laravel

<!-- Laravel for Go is a full-stack web application framework. It includes the routing, middleware, sessions, database tools, queues, and testing helpers that every web application needs, so you can spend your time on what your application does. -->
Go版LaravelはフルスタックのWebアプリケーションフレームワークです。Webアプリケーションに必要なルーティング、ミドルウェア、セッション、データベースツール、キュー、テストヘルパーを備えているため、アプリケーションの機能開発に集中できます。

<!-- Laravel is built on Go's `net/http` package. Your application is an `http.Handler`, and each request embeds the standard `*http.Request`. A request is also a `context.Context`, which carries your application to every function you pass it to. You may use the handlers and middleware that other Go libraries provide, too, through [two small adapters](middleware.md#standard-middleware). -->
LaravelはGoの`net/http`パッケージを基盤としています。アプリケーションは`http.Handler`であり、それぞれのリクエストには標準の`*http.Request`が埋め込まれています。リクエスト自体が`context.Context`でもあるため、リクエストを渡したすべての関数からアプリケーションを利用できます。[two small adapters](middleware.md#standard-middleware)を介して、ほかのGoライブラリのハンドラーやミドルウェアも使用できます。

<a name="creating-an-application"></a>
<!-- ## Creating an application -->
## Creating an application

<!-- Before you create your first Laravel application, install Go 1.27 or later, Node.js 22.18 or later, and PostgreSQL on your machine. You may download Go from the [Go website](https://go.dev/dl/), and the LTS release of Node.js from the [Node.js website](https://nodejs.org/en/download). -->
最初のLaravelアプリケーションを作成する前に、コンピューターにGo 1.27以降、Node.js 22.18以降、PostgreSQLをインストールしてください。Goは[Go website](https://go.dev/dl/)から、Node.jsのLTS版は[Node.js website](https://nodejs.org/en/download)からダウンロードできます。

<!-- New applications start from the [`laravel/go`](https://github.com/laravel/go) repository. Your new application comes set up with [Inertia](inertia.md), React, TypeScript, Tailwind, and [Vite Plus](https://viteplus.dev/). It also has a welcome page, an API route, a few tests, and migrations that create the tables for your users, feature flags, and queued jobs. -->
新しいアプリケーションは[`laravel/go`](https://github.com/laravel/go)リポジトリから作成します。[Inertia](inertia.md)、React、TypeScript、Tailwind、[Vite Plus](https://viteplus.dev/)が設定済みです。ウェルカムページ、APIルート、いくつかのテストに加え、ユーザー、機能フラグ、キューに入ったジョブの各テーブルを作成するマイグレーションも含まれています。

> [!NOTE]
> Go版Laravelのタグ付きリリースが公開されるまでは、新しいアプリケーションは`go.mod`内の`replace`行でローカルのフレームワークを参照してビルドします。[workspace setup](https://github.com/laravel/omega-workspace#setup)に従い、両方のリポジトリを同じ親ディレクトリの下にクローンし、その`go/`ディレクトリで作業してください。

<!-- From your application's directory, generate an encryption key: -->
アプリケーションのディレクトリで暗号鍵を生成してください。

```shell
go run . key:generate
```

<!-- The `key:generate` command creates your `.env` file from `.env.example` and sets `APP_KEY` in it. This key encrypts your cookies and sessions, so keep it secret. To change it later, follow the [key rotation guide](encryption.md#rotating-your-encryption-key). -->
`key:generate`コマンドは`.env.example`をもとに`.env`ファイルを作成し、そこに`APP_KEY`を設定します。この鍵でCookieとセッションを暗号化するため、秘密にしてください。後で変更する手順は[key rotation guide](encryption.md#rotating-your-encryption-key)を参照してください。

<!-- Your `.env` file holds the settings that change between your machine and your servers, such as your database's address and your API keys. Since it holds your secrets, don't commit it to source control. The [configuration guide](configuration.md) covers `.env` and the settings Laravel reads from it. -->
`.env`ファイルには、データベースのアドレスやAPIキーなど、開発用のコンピューターとサーバーとで異なる設定が入ります。秘密情報を含むため、バージョン管理にコミットしないでください。[configuration guide](configuration.md)では`.env`と、そこからLaravelが読み取る設定を説明しています。

> [!NOTE]
> プロジェクトの名前にかかわらず、アプリケーションのGoモジュール名は常に`app`なので、インポートパスは`app/`で始まります。モジュール名を変更するには、`go.mod`の`module`行と、`app/`で始まるすべてのインポートパスを書き換えてください。

<a name="databases-and-migrations"></a>
<!-- ### Databases and migrations -->
### Databases and migrations

<!-- Your application stores its users, queued jobs, and other data in a database, so set one up before you start the application. By default, your application uses a PostgreSQL database named `laravel` on your machine. Your `.env` file holds the database's URL: -->
アプリケーションはユーザーやキューに入ったジョブなどのデータをデータベースに保存します。起動前にデータベースを準備してください。デフォルトではローカルのPostgreSQLサーバーにある`laravel`というデータベースを使います。データベースのURLは`.env`ファイルで設定します。

```ini
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- You may change the URL to match your PostgreSQL server. Then run your [migrations](migrations.md) to create the `users`, `features`, and `jobs` tables: -->
PostgreSQLサーバーに合わせてURLを変更できます。次に[migrations](migrations.md)を実行し、`users`、`features`、`jobs`の各テーブルを作成します。

```shell
go run . migrate
```

<!-- If the `laravel` database doesn't exist yet, `migrate` offers to create it. To use MySQL, MariaDB, or SQLite instead, check out the database guide's section on [configuration](database.md#configuration). -->
`laravel`データベースがまだ存在しない場合、`migrate`が作成するかどうかを尋ねます。MySQL、MariaDB、SQLiteを使用する場合は、データベースガイドの[configuration](database.md#configuration)を参照してください。

<a name="running-the-application"></a>
<!-- ### Running the application -->
### Running the application

<!-- Next, install your frontend dependencies with npm, and start everything your application needs while you work on it with `npm run dev`: -->
次に、npmでフロントエンドの依存パッケージをインストールし、`npm run dev`で開発に必要なプロセスをすべて起動します。

```shell
npm install
npm run dev
```

<!-- Once the application starts, visit `http://127.0.0.1:8000` in your browser to see its welcome page. `npm run dev` runs four processes side by side: your application's server, a [queue worker](queues.md#running-the-worker), the [scheduler](scheduling.md#running-the-scheduler-locally), and Vite. When you change a `.go` file or your `.env` file, the first three restart. While Vite runs, your edits to the files in `resources/js` appear in the browser right away, and the page reloads when you save a [view](views.md#reloading-and-deploying-views). -->
アプリケーションが起動したら、ブラウザで`http://127.0.0.1:8000`を開いてウェルカムページを確認してください。`npm run dev`はアプリケーションサーバー、[queue worker](queues.md#running-the-worker)、[scheduler](scheduling.md#running-the-scheduler-locally)、Viteの4つのプロセスを並行して実行します。`.go`ファイルや`.env`ファイルを変更すると、最初の3つが再起動します。Viteの実行中は、`resources/js`内のファイルの変更がすぐにブラウザに反映され、[view](views.md#reloading-and-deploying-views)を保存するとページが再読み込みされます。

<!-- Sometimes you only need the server, such as when you're working on an API. Run `go run .` to start it without Vite, and your pages load the assets from your last `npm run build`. With no command name, `go run .` runs the `serve` command. To listen on another address or port, name the command and pass `--host` or `--port`: -->
APIの開発時など、サーバーだけが必要なこともあります。`go run .`を実行するとViteを使わずに起動し、ページは直近の`npm run build`で生成したアセットを読み込みます。コマンド名を指定せずに`go run .`を実行すると`serve`コマンドが実行されます。別のアドレスやポートで待ち受けるには、コマンド名を指定し、`--host`または`--port`を渡してください。

```shell
go run . serve --port 8080
```

<!-- To see your application's other commands, such as `route:list`, which [lists your routes](routing.md#listing-your-routes), and `make:migration`, run `go run . list`. Your tests run with Go's own test runner, as the [testing guide](testing.md) describes: -->
ルートを一覧表示する`route:list`（[lists your routes](routing.md#listing-your-routes)を参照）や`make:migration`など、アプリケーションが提供するほかのコマンドを確認するには、`go run . list`を実行してください。テストは[testing guide](testing.md)で説明しているとおり、Go自身のテストランナーで実行します。

```shell
go test ./...
```

<a name="running-in-production"></a>
<!-- ## Running in production -->
## Running in production

<!-- When you're ready to see how your application runs in production, stop `npm run dev`, build your frontend assets, and build your application into one binary. Then run your migrations with the binary, and start it: -->
本番環境での動作を確認するときは、`npm run dev`を停止し、フロントエンドのアセットをビルドしてから、アプリケーションを単一の実行ファイルにビルドしてください。次に、そのファイルでマイグレーションを実行してからアプリケーションを起動します。

```shell
npm run build
go build -o app .
./app migrate --force
./app
```

<!-- The binary holds your code and your [views](views.md). Your `.env` file and the `public` and `storage` directories stay on disk beside it, and `npm run build` writes your assets to `public/build`. -->
実行ファイルにはコードと[views](views.md)が含まれます。`.env`ファイルと`public`および`storage`ディレクトリはディスク上の実行ファイルと同じ場所に置きます。`npm run build`はアセットを`public/build`に出力します。

<!-- If you use Inertia [server-side rendering](inertia.md#server-side-rendering), set `INERTIA_SSR=true` and build with `npm run build:ssr` instead. Then run `node bootstrap/ssr/app.js` alongside your application. -->
Inertiaの[server-side rendering](inertia.md#server-side-rendering)を使用する場合は、`INERTIA_SSR=true`を設定して`npm run build:ssr`でビルドしてください。次に、アプリケーションとともに`node bootstrap/ssr/app.js`を実行します。

<!-- When you're ready to put your application on a server, the [deployment guide](deployment.md) walks you through building, configuring, and running it in production, along with its queue workers and scheduler. -->
アプリケーションをサーバーにデプロイする際は、[deployment guide](deployment.md)を参照してください。本番環境でのビルド、設定と、キューワーカーおよびスケジューラーを含めた実行の手順を解説しています。

> [!WARNING]
> デプロイする前に、`APP_ENV`が`production`、`APP_DEBUG`が`false`であることを確認してください。デバッグモードでは、誰でもサーバーエラーのページでエラーメッセージやパニック時のスタックを閲覧できます。

<a name="health-checks"></a>
<!-- ### Health checks -->
### Health checks

<!-- Load balancers and uptime monitors often need a way to tell whether your application is running. Your application answers these health checks at `/up`, which responds with a `200` once your application has started. The route's path is set in `bootstrap/app.go`, where you may change it: -->
ロードバランサーや稼働監視サービスは、アプリケーションが動作しているかを確認する必要があります。アプリケーションは`/up`でヘルスチェックに応答し、起動後は`200`を返します。ルートのパスは`bootstrap/app.go`に設定されており、そこで変更できます。

```go
Routes: laravel.Routes{
	Web:      routes.Web,
	API:      routes.API,
	Channels: routes.Channels,
	Health:   "/up",
},
```

<!-- Point your load balancer or monitoring service at this URL. To learn more, check out the routing guide's section on [the health route](routing.md#the-health-route). -->
ロードバランサーや監視サービスの確認先にこのURLを指定してください。詳しくはルーティングガイドの[the health route](routing.md#the-health-route)を参照してください。

<a name="deploying-to-laravel-cloud"></a>
<!-- ## Deploying to Laravel Cloud -->
## Deploying to Laravel Cloud

<!-- When you're ready to put your Laravel Go application in front of real users, [Laravel Cloud](https://laravel.com/cloud) is the best place to run it. Laravel Cloud is a fully managed deployment platform from the team behind Laravel. It deploys your application each time you push to Git and includes: -->
Go版Laravelのアプリケーションを実際のユーザーに公開する際には、[Laravel Cloud](https://laravel.com/cloud)での運用をお勧めします。Laravel Cloudは、Laravelの開発チームが提供するフルマネージドのデプロイプラットフォームです。Gitにプッシュするたびにアプリケーションをデプロイし、次の機能を提供します。

<!-- - [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling) that follows your traffic, and [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero) when your application is idle, so you only pay for what you use - [Preview environments](https://laravel.com/cloud/docs/preview-environments) for every pull request - Managed [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) and [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) databases, and [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) caches - [Managed queues](https://laravel.com/cloud/docs/queues) whose workers scale with the jobs waiting - [Object storage](https://laravel.com/cloud/docs/resources/object-storage) for your application's files - Managed [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets) -->
- トラフィックに応じた[Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling)と、アイドル時の[scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero)による従量課金
- プルリクエストごとの[Preview environments](https://laravel.com/cloud/docs/preview-environments)
- マネージドの[MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql)および[Postgres](https://laravel.com/cloud/docs/resources/databases/postgres)データベースと[Valkey](https://laravel.com/cloud/docs/resources/caches/valkey)キャッシュ
- 待機中のジョブ数に応じてワーカー数を調整する[Managed queues](https://laravel.com/cloud/docs/queues)
- アプリケーションのファイルを格納する[Object storage](https://laravel.com/cloud/docs/resources/object-storage)
- マネージドの[WebSocket servers](https://laravel.com/cloud/docs/resources/websockets)

<!-- On Cloud, your application listens on the address and port that Cloud gives it and trusts Cloud's proxies, so you have nothing to configure. The deployment guide's section on [Laravel Cloud](deployment.md#deploying-to-laravel-cloud) lists the build and deploy commands to give your environment. To deploy your application, [get started with Laravel Cloud](https://laravel.com/cloud). -->
Cloudでは、アプリケーションはCloudが指定したアドレスとポートで待ち受け、Cloudのプロキシを信頼するため、設定は不要です。環境に指定するビルドコマンドとデプロイコマンドは、デプロイガイドの[Laravel Cloud](deployment.md#deploying-to-laravel-cloud)に記載されています。アプリケーションをデプロイするには、[get started with Laravel Cloud](https://laravel.com/cloud)を参照してください。

<a name="next-steps"></a>
<!-- ## Next steps -->
## Next steps

<!-- Now that your application is running, you may be wondering what to learn next. Start with these guides to see how a Laravel application fits together: -->
アプリケーションが動いたら、次は何を学べばよいでしょうか。まずは次のガイドで、Laravelアプリケーションを構成する各部分の関係を確認してください。

<!-- - [Configuration](configuration.md) - [Directory structure](structure.md) - [Request lifecycle](lifecycle.md) - [The context](context.md) -->
- [Configuration](configuration.md)
- [Directory structure](structure.md)
- [Request lifecycle](lifecycle.md)
- [The context](context.md)

<!-- Once you're comfortable with the basics, you're ready to start building. These guides walk you through the pieces most applications use first, from defining routes and validating input to storing data and testing your work: -->
基本を理解したら、いよいよ開発に取りかかれます。次のガイドでは、ルートの定義と入力のバリデーションからデータの保存とテストまで、多くのアプリケーションで最初に使う機能を解説します。

<!-- - [Routing](routing.md) - [Validation](validation.md) - [Database](database.md) - [Models](models.md) - [Inertia](inertia.md) - [Testing](testing.md) -->
- [Routing](routing.md)
- [Validation](validation.md)
- [Database](database.md)
- [Models](models.md)
- [Inertia](inertia.md)
- [Testing](testing.md)
