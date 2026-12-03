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

> [!WARNING]
> Rust版Laravelは現在ベータ版です。1.0より前のリリースでは、APIや設定に互換性を損なう変更が入ることがあります。

<!-- Laravel for Rust is a full-stack web application framework. It includes the routing, middleware, sessions, database tools, queues, and testing helpers that every web application needs, so you can spend your time on what your application does. -->
Rust版LaravelはフルスタックのWebアプリケーションフレームワークです。Webアプリケーションに必要なルーティング、ミドルウェア、セッション、データベースツール、キュー、テストヘルパーを備えているため、アプリケーションの機能開発に集中できます。

<!-- Laravel is built on [Axum](https://docs.rs/axum) and [Tokio](https://tokio.rs), which give it a solid, fully asynchronous foundation: a handful of threads can serve thousands of concurrent requests, and a request waiting on the database or another service never holds up the rest. On that foundation, Laravel adds a variety of full-stack features for building ambitious applications, from authentication and validation to queues, mail, notifications, and broadcasting. -->
Laravelは[Axum](https://docs.rs/axum)と[Tokio](https://tokio.rs)を基盤とし、リクエストを完全に非同期で処理します。少数のスレッドで同時に数千件のリクエストを処理でき、あるリクエストがデータベースや別のサービスの応答を待っていても、ほかの処理は進みます。この基盤の上に、認証やバリデーションからキュー、メール、通知、ブロードキャストまで、本格的なアプリケーション開発に必要なフルスタックの機能を提供します。

<a name="creating-an-application"></a>
<!-- ## Creating an application -->
## Creating an application

<!-- Before you create your first Laravel application, install Rust, Node.js, and Git on your machine. -->
最初のLaravelアプリケーションを作成する前に、コンピューターにRust、Node.js、Gitをインストールしてください。

<!-- Laravel needs Rust 1.99 or later. If you don't have Rust yet, install it with [rustup](https://rustup.rs), Rust's official installer: -->
LaravelにはRust 1.99以降が必要です。まだRustをインストールしていない場合は、Rust公式のインストーラーである[rustup](https://rustup.rs)を使ってください。

```shell
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

<!-- On Windows, download the installer from [rustup.rs](https://rustup.rs) instead. If you already have Rust, run `rustup update` to get the latest stable release. -->
Windowsでは、[rustup.rs](https://rustup.rs)からインストーラーをダウンロードしてください。Rustをすでにインストールしている場合は、`rustup update`を実行して最新の安定版に更新してください。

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

<!-- Now create your application with `laravel new`. When it asks which language you'd like to use, choose Rust. If you'd rather skip the question, such as in a script, pass `--rust`: -->
それでは`laravel new`でアプリケーションを作成しましょう。使用する言語を尋ねられたらRustを選びます。スクリプト内で実行するときなど、質問を省きたい場合は`--rust`を指定してください。

```shell
laravel new example-app
cd example-app
```

<!-- The CLI downloads a new application into the `example-app` directory, creates its `.env` file, installs its frontend dependencies, and compiles it, so your first command starts right away. Your new application comes set up with [Inertia](inertia.md), React, TypeScript, Tailwind, and [Vite Plus](https://viteplus.dev/). -->
CLIは新しいアプリケーションを`example-app`ディレクトリにダウンロードし、`.env`ファイルを作成してフロントエンドの依存パッケージをインストールし、アプリケーションをコンパイルします。最初のコマンドをすぐに実行でき、[Inertia](inertia.md)、React、TypeScript、Tailwind、[Vite Plus](https://viteplus.dev/)も設定済みです。

<!-- The CLI also generates your application's encryption key and sets it as `APP_KEY` in `.env`. This key encrypts your cookies and sessions, so keep it secret. To change it later, follow the [key rotation guide](encryption.md#gracefully-rotating-encryption-keys). -->
CLIはアプリケーションの暗号鍵も生成し、`.env`の`APP_KEY`に設定します。この鍵でCookieとセッションを暗号化するため、秘密にしてください。後で変更する手順は[key rotation guide](encryption.md#gracefully-rotating-encryption-keys)を参照してください。

<!-- Your `.env` file holds the settings that change between your machine and your servers, such as database URLs and API keys. Since it holds your secrets, don't commit it to source control. The [configuration guide](configuration.md) covers `.env` and the config files in `src/config/`. -->
`.env`ファイルには、データベースのURLやAPIキーなど、開発用のコンピューターとサーバーとで異なる設定が入ります。秘密情報を含むため、バージョン管理にコミットしないでください。[configuration guide](configuration.md)では`.env`と`src/config/`にある設定ファイルを説明しています。

> [!NOTE]
> プロジェクトの名前にかかわらず、アプリケーションのライブラリ名は常に`app`なので、インポートパスは`app::`で始まります。プロジェクト名を変更するには、`Cargo.toml`の`[package]`セクションにある`name`を書き換えてください。

<a name="databases-and-migrations"></a>
<!-- ### Databases and migrations -->
### Databases and migrations

<!-- Your application stores its users, queued jobs, and other data in a database, so set one up before you start the application. New applications default to PostgreSQL, and we recommend developing against the same database you plan to run in production so your queries, migrations, and tests behave the same way. By default, your `.env` file connects to a local PostgreSQL database named `laravel`: -->
アプリケーションはユーザーやキューに入ったジョブなどのデータをデータベースに保存します。アプリケーションを起動する前に準備してください。新しいアプリケーションではデフォルトでPostgreSQLを使用します。クエリ、マイグレーション、テストが同じように動作するよう、本番と同じデータベースでの開発をお勧めします。デフォルトでは、`.env`ファイルはローカルの`laravel`という名前のPostgreSQLデータベースに接続する設定です。

```ini
DB_CONNECTION=postgres
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

> [!NOTE]
> ローカルにPostgreSQLがまだない場合、[DBngin](https://dbngin.com/)（macOSとWindows）や[Postgres.app](https://postgresapp.com/)（macOS）を使うと、数回のクリックでローカルのPostgreSQLサーバーを起動できます。

<!-- You may change these defaults to suit your database. The [database guide](database.md#configuration) covers these settings in detail. Then run your [migrations](migrations.md) from your application's directory to create the `users`, `sessions`, and queue tables: -->
使用するデータベースに合わせてデフォルト値を変更できます。各設定の詳細は[database guide](database.md#configuration)を参照してください。次に、アプリケーションのディレクトリから[migrations](migrations.md)を実行し、`users`、`sessions`、キューのテーブルを作成します。

```shell
laravel migrate
```

<!-- If the database doesn't exist yet, `migrate` offers to create it. -->
データベースがまだ存在しない場合、`migrate`が作成するかどうかを尋ねます。

<!-- You may use SQLite or MySQL instead. In `Cargo.toml`, replace the `database-postgres` feature on `laravel-rust` with `database-sqlite` or `database-mysql`. Then point `.env` at your database: -->
SQLiteやMySQLも使用できます。`Cargo.toml`で、`laravel-rust`の`database-postgres`フィーチャーを`database-sqlite`または`database-mysql`に置き換えてください。次に、`.env`で使用するデータベースを指定します。

```ini
DB_CONNECTION=sqlite
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc
```

<!-- The `?mode=rwc` option tells SQLite to create the file the first time your application connects. Your application's [migrations](migrations.md) work on every supported database. -->
`?mode=rwc`オプションを指定すると、アプリケーションの初回接続時にSQLiteがファイルを作成します。アプリケーションの[migrations](migrations.md)は、サポートされているすべてのデータベースで動作します。

<a name="running-the-application"></a>
<!-- ### Running the application -->
### Running the application

<!-- Next, start your application with `laravel dev`, which starts your application, a queue worker, and Vite Plus all at once: -->
次に、`laravel dev`でアプリケーションを起動します。このコマンドで、アプリケーション、キューワーカー、Vite Plusが一緒に起動します。

```shell
laravel dev
```

<!-- Once the application starts, visit `http://127.0.0.1:8000` in your browser to see its welcome page. When you change your Rust code or `.env` file, your application rebuilds and restarts, and the page in your browser refreshes once the server is back. -->
アプリケーションが起動したら、ブラウザで`http://127.0.0.1:8000`を開いてウェルカムページを確認してください。Rustのコードや`.env`ファイルを変更すると、アプリケーションが再ビルドされて再起動し、サーバーの起動後にブラウザのページも更新されます。

<!-- While Vite runs, your frontend edits appear in the browser through hot reloading, and the page refreshes when you edit a template in `resources/views/`. -->
Viteの実行中は、フロントエンドの変更がホットリロードによってブラウザに反映されます。`resources/views/`のテンプレートを編集するとページが再読み込みされます。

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

<!-- When you're ready to see how your application runs in production, stop Vite, build your frontend assets, and run the application in release mode: -->
本番環境での動作を確認するときは、Viteを停止し、フロントエンドのアセットをビルドしてから、リリースモードでアプリケーションを実行してください。

```shell
npm run build
cargo run --release
```

<!-- If you use Inertia [server-side rendering](https://inertiajs.com/docs/v3/advanced/server-side-rendering), set `INERTIA_SSR=true` and build with `npm run build:ssr` instead. Then run `node bootstrap/ssr/app.js` alongside your application. -->
Inertiaの[server-side rendering](https://inertiajs.com/docs/v3/advanced/server-side-rendering)を使用する場合は、`INERTIA_SSR=true`を設定して`npm run build:ssr`でビルドしてください。次に、アプリケーションとともに`node bootstrap/ssr/app.js`を実行します。

<!-- When you're ready to put your application on a server, the [deployment guide](deployment.md) walks you through building, configuring, and running it in production. -->
アプリケーションをサーバーにデプロイする際は、[deployment guide](deployment.md)を参照してください。本番環境でのビルド、設定、実行の手順を解説しています。

> [!WARNING]
> デプロイする前に、`APP_ENV`が`production`、`APP_DEBUG`が`false`であることを確認してください。デバッグモードでサーバーエラーが発生すると、エラーとその原因、ルート、リクエストを誰でも閲覧できるページが表示されます。

<a name="health-checks"></a>
<!-- ### Health checks -->
### Health checks

<!-- Load balancers and uptime monitors often need a way to tell whether your application is running. Your application answers these health checks at `/up`, which responds with a `200` once your application has started. The route is registered in `src/app.rs`, where you may change its path: -->
ロードバランサーや稼働監視サービスは、アプリケーションが動作しているかを確認する必要があります。アプリケーションは`/up`でヘルスチェックに応答し、起動後は`200`を返します。このルートは`src/app.rs`に登録されており、そこでパスを変更できます。

```rust
.with_routing(|routing, _| {
    routing
        .web(routes::web::routes)
        .api(routes::api::routes)
        .health("/up");
})
```

<!-- Point your load balancer or monitoring service at this URL. The [routing guide](routing.md#the-health-route) covers what the health route checks. -->
ロードバランサーや監視サービスの確認先にこのURLを指定してください。ヘルスチェック用ルートの確認項目は[routing guide](routing.md#the-health-route)で説明しています。

<a name="deploying-to-laravel-cloud"></a>
<!-- ## Deploying to Laravel Cloud -->
## Deploying to Laravel Cloud

<!-- When you're ready to put your Laravel Rust application in front of real users, [Laravel Cloud](https://laravel.com/cloud) is the best place to run it. Laravel Cloud is a fully managed deployment platform from the team behind Laravel. It deploys your application each time you push to Git and includes: -->
Rust版Laravelのアプリケーションを実際のユーザーに公開する際には、[Laravel Cloud](https://laravel.com/cloud)での運用をお勧めします。Laravel Cloudは、Laravelの開発チームが提供するフルマネージドのデプロイプラットフォームです。Gitにプッシュするたびにアプリケーションをデプロイし、次の機能を提供します。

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

<!-- - [Development](development.md) - [Configuration](configuration.md) - [Directory structure](structure.md) - [Request lifecycle](lifecycle.md) -->
- [Development](development.md)
- [Configuration](configuration.md)
- [Directory structure](structure.md)
- [Request lifecycle](lifecycle.md)

<!-- Once you're comfortable with the basics, you're ready to start building. These guides walk you through the pieces most applications use first, from defining routes and validating input to storing data and testing your work: -->
基本を理解したら、いよいよ開発に取りかかれます。次のガイドでは、ルートの定義と入力のバリデーションからデータの保存とテストまで、多くのアプリケーションで最初に使う機能を解説します。

<!-- - [Routing](routing.md) - [Validation](validation.md) - [Database](database.md) - [Models](models.md) - [Inertia](inertia.md) - [Testing](testing.md) -->
- [Routing](routing.md)
- [Validation](validation.md)
- [Database](database.md)
- [Models](models.md)
- [Inertia](inertia.md)
- [Testing](testing.md)
