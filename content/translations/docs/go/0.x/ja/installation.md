<!-- # Installation -->
# Installation

- [Meet Laravel](#meet-laravel)
- [Creating an application](#creating-an-application)
    - [Installing the Laravel CLI](#installing-the-laravel-cli)
    - [Creating your application](#creating-your-application)
    - [Databases and migrations](#databases-and-migrations)
    - [Running the application](#running-the-application)
- [Running in production](#running-in-production)
    - [Health checks](#health-checks)
- [Deploying to Laravel Cloud](#deploying-to-laravel-cloud)
- [Next steps](#next-steps)

<a name="meet-laravel"></a>
<!-- ## Meet Laravel -->
## Meet Laravel

<!--
> [!WARNING]
> Laravel for Go is currently in beta. Releases before 1.0 may include breaking changes to APIs and configuration.
-->
> [!WARNING]
> Laravel for Goは現在ベータ版です。1.0より前のリリースには、APIや設定に対する破壊的変更が含まれる可能性があります。

<!-- Laravel for Go is a full-stack web application framework. It includes the routing, middleware, sessions, database tools, queues, and testing helpers that every web application needs, so you can spend your time on what your application does. -->
Laravel for GoはフルスタックのWebアプリケーションフレームワークです。あらゆるWebアプリケーションに必要なルーティング、ミドルウェア、セッション、データベースツール、キュー、テストヘルパーを備えているため、アプリケーションの機能の開発に時間を使えます。

<!-- Laravel is built directly on Go's standard `net/http` package. Your application is an `http.Handler`, each request embeds the standard `*http.Request`, and you can use standard [handlers](handlers.md#standard-handlers) and [middleware](middleware.md#standard-middleware) from the rest of the Go ecosystem. On top of `net/http`, Laravel provides the full-stack features you need to build ambitious applications, from authentication and validation to queues, mail, notifications, and broadcasting. -->
Laravelは、Goの標準`net/http`パッケージ上に直接構築されています。アプリケーションは`http.Handler`であり、各リクエストには標準の`*http.Request`が埋め込まれています。また、Goエコシステムのほかの標準[handlers](handlers.md#standard-handlers)や[middleware](middleware.md#standard-middleware)を使用できます。Laravelは`net/http`を基盤として、認証やバリデーションからキュー、メール、通知、ブロードキャストまで、意欲的なアプリケーションの構築に必要なフルスタックの機能を提供します。

<a name="creating-an-application"></a>
<!-- ## Creating an application -->
## Creating an application

<!-- Before you create your first Laravel application, install Go, Node.js, and Git on your machine. -->
最初のLaravelアプリケーションを作成する前に、コンピューターにGo、Node.js、Gitをインストールしてください。

<!-- Laravel needs Go 1.27 or later. If you don't have Go yet, download the installer for your operating system from the [Go website](https://go.dev/dl/). If you already have Go, run `go version` to check which release you have. -->
LaravelにはGo 1.27以降が必要です。まだGoをインストールしていない場合は、[Go website](https://go.dev/dl/)からOSに合ったインストーラーをダウンロードしてください。すでにインストールしている場合は、`go version`を実行してバージョンを確認してください。

<!-- Your application's frontend is built with Node.js. Download the LTS release from the [Node.js website](https://nodejs.org/en/download), which offers graphical installers for macOS and Windows. Most machines already have Git. If yours doesn't, download it from the [Git website](https://git-scm.com/downloads). -->
アプリケーションのフロントエンドはNode.jsでビルドします。[Node.js website](https://nodejs.org/en/download)からLTS版をダウンロードしてください。macOSとWindows向けのグラフィカルインストーラーがあります。多くのコンピューターにはGitがすでにインストールされています。入っていなければ、[Git website](https://git-scm.com/downloads)からダウンロードしてください。

<a name="installing-the-laravel-cli"></a>
<!-- ### Installing the Laravel CLI -->
### Installing the Laravel CLI

<!-- The Laravel CLI creates new applications and runs your application's commands. On macOS and Linux, install it with this command: -->
Laravel CLIでは、新しいアプリケーションを作成し、そのアプリケーションのコマンドを実行できます。macOSとLinuxでは、次のコマンドでインストールします。

```shell
curl -fsSL https://laravel.com/install.sh | sh
```

<!-- On Windows, run this command in PowerShell instead: -->
Windowsでは、PowerShellで次のコマンドを実行してください。

```powershell
powershell -ExecutionPolicy Bypass -c "irm https://laravel.com/install.ps1 | iex"
```

<!-- The installer puts the `laravel` command in `~/.laravel/bin` and adds that directory to your `PATH`, so open a new terminal before you use it. When a newer version of the CLI comes out, `laravel new` tells you and offers to update it for you. -->
インストーラーは`laravel`コマンドを`~/.laravel/bin`に配置し、そのディレクトリを`PATH`に追加します。使い始める前に、新しいターミナルを開いてください。CLIの新しいバージョンがリリースされると、`laravel new`が通知し、更新するかどうかを尋ねます。

<!-- #### Resolving PATH conflicts -->
#### Resolving PATH conflicts

<!-- [Laravel Herd](https://herd.laravel.com) and the older Composer-based Laravel installer also provide a `laravel` command. If you have either installed, open a new terminal and check which binary your shell finds first: -->
[Laravel Herd](https://herd.laravel.com)と旧来のComposerベースのLaravelインストーラーも`laravel`コマンドを提供します。いずれかをインストールしている場合は、新しいターミナルを開き、シェルが最初に見つける実行ファイルを確認してください。

```shell
laravel --version
```

<!-- The output should start with `Laravel CLI`. If it prints a different installer's version, another directory appears ahead of `~/.laravel/bin` on your `PATH`. You can inspect every `laravel` binary on your `PATH` by running `which -a laravel` on macOS and Linux, or `Get-Command laravel -All` in PowerShell on Windows. -->
出力の先頭が`Laravel CLI`であることを確認してください。別のインストーラーのバージョンが表示される場合、`PATH`では別のディレクトリが`~/.laravel/bin`よりも前にあります。`PATH`に含まれるすべての`laravel`実行ファイルを確認するには、macOSとLinuxでは`which -a laravel`を、WindowsのPowerShellでは`Get-Command laravel -All`を実行してください。

<!-- To put the new Laravel CLI first on macOS and Linux, move the `PATH` line the installer added to your shell profile (such as `~/.zshrc` or `~/.bashrc`) below any Herd or Composer `PATH` entries. If you installed the older installer with Composer and no longer need it, you may also remove it with `composer global remove laravel/installer`. On Windows, move `%USERPROFILE%\.laravel\bin` above Herd's or Composer's directory in your user `Path` environment variable. Then open a new terminal and run `laravel --version` again to confirm. -->
macOSとLinuxで新しいLaravel CLIを優先するには、インストーラーがシェルのプロファイル（`~/.zshrc`や`~/.bashrc`など）に追加した`PATH`の行を、HerdまたはComposerのすべての`PATH`の設定よりも下に移動してください。Composerで入れた旧インストーラーが不要なら、`composer global remove laravel/installer`で削除することもできます。Windowsでは、ユーザー環境変数`Path`で`%USERPROFILE%\.laravel\bin`をHerdやComposerのディレクトリよりも上に移動してください。次に、新しいターミナルで`laravel --version`を再度実行して確認してください。

<a name="creating-your-application"></a>
<!-- ### Creating your application -->
### Creating your application

<!-- Now create your application with `laravel new`. When it asks which language you'd like to use, choose Go. If you'd rather skip the question, such as in a script, pass `--go`: -->
それでは`laravel new`でアプリケーションを作成しましょう。使用する言語を尋ねられたらGoを選びます。スクリプト内で実行するときなど、質問を省きたい場合は`--go`を指定してください。

```shell
laravel new example-app
cd example-app
```

<!-- The CLI downloads a new application into the `example-app` directory, creates its `.env` file, installs its frontend dependencies, and compiles it, so your first command starts right away. Your new application comes set up with [Inertia](inertia.md), React, TypeScript, Tailwind, and [Vite Plus](https://viteplus.dev/). -->
CLIは新しいアプリケーションを`example-app`ディレクトリにダウンロードし、`.env`ファイルを作成してフロントエンドの依存パッケージをインストールし、アプリケーションをコンパイルします。最初のコマンドをすぐに実行でき、[Inertia](inertia.md)、React、TypeScript、Tailwind、[Vite Plus](https://viteplus.dev/)も設定済みです。

<!-- The CLI also generates your application's encryption key and sets it as `APP_KEY` in `.env`. This key encrypts your cookies and sessions, so keep it secret. To change it later, follow the [key rotation guide](encryption.md#rotating-your-encryption-key). -->
CLIはアプリケーションの暗号鍵も生成し、`.env`の`APP_KEY`に設定します。この鍵でCookieとセッションを暗号化するため、秘密にしてください。後で変更する手順は[key rotation guide](encryption.md#rotating-your-encryption-key)を参照してください。

<!-- Your `.env` file holds the settings that change between your machine and your servers, such as database URLs and API keys. Since it holds your secrets, don't commit it to source control. To learn more about `.env` and the settings Laravel reads from it, check out the [configuration guide](configuration.md). -->
`.env`ファイルには、データベースのURLやAPIキーなど、開発用のコンピューターとサーバーとで異なる設定が入ります。秘密情報を含むため、バージョン管理にコミットしないでください。`.env`と、そこからLaravelが読み取る設定については、[configuration guide](configuration.md)を参照してください。

<!--
> [!NOTE]
> Your application's Go module is always named `app`, whatever you call your project, so imports of your own packages start with `app/`, such as `app/models`.
-->
> [!NOTE]
> プロジェクトにどのような名前を付けても、アプリケーションのGoモジュール名は常に`app`となるため、独自のパッケージのインポートは、`app/models`のように`app/`で始まります。

<a name="databases-and-migrations"></a>
<!-- ### Databases and migrations -->
### Databases and migrations

<!-- Your application stores its users, queued jobs, and other data in a database, so set one up before you start the application. New applications default to PostgreSQL, and we recommend developing against the same database you plan to run in production so your queries, migrations, and tests behave the same way. By default, your `.env` file connects to a local PostgreSQL database named `laravel`: -->
アプリケーションはユーザーやキューに入ったジョブなどのデータをデータベースに保存します。アプリケーションを起動する前に準備してください。新しいアプリケーションではデフォルトでPostgreSQLを使用します。クエリ、マイグレーション、テストが同じように動作するよう、本番と同じデータベースでの開発をお勧めします。デフォルトでは、`.env`ファイルはローカルの`laravel`という名前のPostgreSQLデータベースに接続する設定です。

```ini
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!--
> [!NOTE]
> If you don't have PostgreSQL installed locally yet, [DBngin](https://dbngin.com/) (macOS and Windows) and [Postgres.app](https://postgresapp.com/) (macOS) let you start a local PostgreSQL server in a few clicks.
-->
> [!NOTE]
> PostgreSQLをまだローカルにインストールしていない場合は、[DBngin](https://dbngin.com/)（macOSおよびWindows）や[Postgres.app](https://postgresapp.com/)（macOS）を使うと、数回のクリックでローカルのPostgreSQLサーバーを起動できます。

<!-- If your PostgreSQL server uses another user, password, or port, change this URL to match. To learn more about this setting, check out the database guide's section on [configuration](database.md#configuration). Then run your [migrations](migrations.md) from your application's directory to create the `users`, `sessions`, cache, and queue tables: -->
PostgreSQLサーバが別のユーザー、パスワード、またはポートを使用している場合は、それに合わせてこのURLを変更してください。この設定の詳細については、データベースガイドの設定に関するセクション（[configuration](database.md#configuration)）を確認してください。次に、アプリケーションのディレクトリからマイグレーション（[migrations](migrations.md)）を実行し、`users`、`sessions`、キャッシュ、キューのテーブルを作成します。

```shell
laravel migrate
```

<!-- If the database doesn't exist yet, `migrate` offers to create it. -->
データベースがまだ存在しない場合、`migrate`が作成するかどうかを尋ねます。

<!-- You may use SQLite, MySQL, or MariaDB instead. In `bootstrap/app.go`, replace `postgres.Driver` in the `Drivers` list with `sqlite.Driver` or `mysql.Driver`, and import that driver's package, `go.laravel.com/db/sqlite` or `go.laravel.com/db/mysql`, in place of `db/postgres`. Your new application's `go.sum` only lists the PostgreSQL driver's dependencies, so run `go mod tidy` to add the new driver's: -->
SQLite、MySQL、MariaDBも使用できます。`bootstrap/app.go`の`Drivers`リストで`postgres.Driver`を`sqlite.Driver`または`mysql.Driver`に置き換え、`db/postgres`の代わりに該当するドライバーのパッケージ`go.laravel.com/db/sqlite`または`go.laravel.com/db/mysql`をインポートしてください。新しいアプリケーションの`go.sum`にはPostgreSQLドライバーの依存関係しか載っていないので、`go mod tidy`を実行して新しいドライバーの依存関係を追加します。

```shell
go mod tidy
```

<!-- Then point `.env` at your database: -->
次に、`.env`で使用するデータベースを指定します。

```ini
DATABASE_URL=sqlite:storage/database.sqlite
```

<!-- Laravel creates the SQLite file the first time your application connects. Your application's migrations work on every supported database. -->
アプリケーションの初回接続時に、LaravelがSQLiteファイルを作成します。アプリケーションのマイグレーションは、サポートされているすべてのデータベースで動作します。

<a name="running-the-application"></a>
<!-- ### Running the application -->
### Running the application

<!-- Next, start your application with `laravel dev`, which starts your application, a [queue worker](queues.md#running-the-worker), and Vite Plus all at once: -->
次に、`laravel dev`でアプリケーションを起動します。このコマンドで、アプリケーション、[queue worker](queues.md#running-the-worker)、Vite Plusが一緒に起動します。

```shell
laravel dev
```

<!-- Once the application starts, visit `http://127.0.0.1:8000` in your browser to see its welcome page. When you change a `.go` file or your `.env` file, your application rebuilds and restarts, and the page in your browser refreshes once the server is back. -->
アプリケーションが起動したら、ブラウザで`http://127.0.0.1:8000`を開いてウェルカムページを確認してください。`.go`ファイルや`.env`ファイルを変更すると、アプリケーションが再ビルドされて再起動し、サーバーの起動後にブラウザのページも更新されます。

<!-- While Vite runs, your frontend edits appear in the browser through hot reloading, and the page refreshes when you edit a [view](views.md#reloading-and-deploying-views) in `resources/views/`. -->
Viteの実行中は、フロントエンドの変更がホットリロードによってブラウザに反映されます。`resources/views/`の[view](views.md#reloading-and-deploying-views)を編集するとページが再読み込みされます。

<!-- Your application has console commands of its own, such as `route:list`, which [lists your routes](routing.md#listing-your-routes). Run them through `laravel` from your application's directory or any directory inside it. The CLI compiles your application first, and only shows the compiler's output when the build fails: -->
アプリケーションには、ルートを一覧表示する`route:list`など、独自のコンソールコマンドがあります（[lists your routes](routing.md#listing-your-routes)を参照）。アプリケーションのディレクトリまたはその下の任意のディレクトリから`laravel`を使って実行してください。CLIはまずアプリケーションをコンパイルし、ビルドに失敗したときだけコンパイラーの出力を表示します。

```shell
laravel route:list
```

<!-- To see every command your application has, run `laravel list`. -->
アプリケーションで使用できるすべてのコマンドを確認するには、`laravel list`を実行してください。

<!-- To check your frontend's formatting, lint rules, and types, run `npm run check`. To apply the fixes it can make, run `npm run check:fix`. -->
フロントエンドの書式、リントルール、型をチェックするには、`npm run check`を実行します。自動修正できる箇所を修正するには、`npm run check:fix`を実行してください。

<a name="running-in-production"></a>
<!-- ## Running in production -->
## Running in production

<!-- When you're ready to see how your application runs in production, stop `laravel dev`, build your frontend assets, and build your application into a single binary. Then run the binary: -->
本番環境での動作を確認するときは、`laravel dev`を停止し、フロントエンドのアセットをビルドしてから、アプリケーションを単一の実行ファイルにビルドしてください。次に、そのファイルを実行します。

```shell
npm run build
go build -o app .
./app
```

<!-- If you use Inertia [server-side rendering](inertia.md#server-side-rendering), set `INERTIA_SSR=true` and build with `npm run build:ssr` instead. Then run `node bootstrap/ssr/app.js` alongside your application. -->
Inertiaの[server-side rendering](inertia.md#server-side-rendering)を使用する場合は、`INERTIA_SSR=true`を設定して`npm run build:ssr`でビルドしてください。次に、アプリケーションとともに`node bootstrap/ssr/app.js`を実行します。

<!-- When you're ready to put your application on a server, the [deployment guide](deployment.md) walks you through building, configuring, and running it in production. -->
アプリケーションをサーバーにデプロイする際は、[deployment guide](deployment.md)を参照してください。本番環境でのビルド、設定、実行の手順を解説しています。

<!--
> [!WARNING]
> Before you deploy, check that `APP_ENV` is `production` and `APP_DEBUG` is `false`. With debug mode on, a server error's page shows the error's message and a panic's stack trace, for anyone to see.
-->
> [!WARNING]
> デプロイする前に、`APP_ENV`が`production`であり、`APP_DEBUG`が`false`であることを確認してください。デバッグモードが有効な場合、サーバーエラーのページにはエラーメッセージとパニックのスタックトレースが表示され、誰でも閲覧できます。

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

<!-- Point your load balancer or monitoring service at this URL. To learn more about how the health route answers, check out the routing guide's section on [the health route](routing.md#the-health-route). -->
ロードバランサーや監視サービスの確認先にこのURLを指定してください。ヘルスチェック用ルートの応答については、ルーティングガイドの[the health route](routing.md#the-health-route)を参照してください。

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

<!-- To deploy your application, [get started with Laravel Cloud](https://laravel.com/cloud). -->
アプリケーションをデプロイするには、[get started with Laravel Cloud](https://laravel.com/cloud)を参照してください。

<a name="next-steps"></a>
<!-- ## Next steps -->
## Next steps

<!-- Now that your application is running, you may be wondering what to learn next. Start with these guides to see how a Laravel application fits together: -->
アプリケーションが動いたら、次は何を学べばよいでしょうか。まずは次のガイドで、Laravelアプリケーションを構成する各部分の関係を確認してください。

<!-- - [Development](development.md) - [Configuration](configuration.md) - [Directory structure](structure.md) - [Request lifecycle](lifecycle.md) - [The context](context.md) -->
- [Development](development.md)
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
