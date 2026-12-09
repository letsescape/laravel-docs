<!-- # Installation -->
# Installation

- [Meet Laravel](#meet-laravel)
- [Creating an application](#creating-an-application)
    - [Databases and migrations](#databases-and-migrations)
    - [Running the application](#running-the-application)
- [Running in production](#running-in-production)
- [Next steps](#next-steps)

<a name="meet-laravel"></a>
<!-- ## Meet Laravel -->
## Meet Laravel

<!-- Laravel for Rust is a full-stack web application framework. Every web application needs routing, middleware, sessions, a database, queues, and tests, and Laravel provides them, so you can spend your time on what your application does. -->
Rust版LaravelはフルスタックのWebアプリケーションフレームワークです。あらゆるWebアプリケーションに必要なルーティング、ミドルウェア、セッション、データベース、キュー、テストを提供するため、アプリケーションの機能開発に集中できます。

<!-- Laravel is built on [Axum](https://docs.rs/axum), so any Axum extractor or Tower layer works in your application. Most of the time, you'll use Laravel's own router, request, middleware, and test client. When you need Axum directly, Laravel re-exports it as `laravel::axum`. -->
Laravelは[Axum](https://docs.rs/axum)を基盤としており、どのAxumエクストラクターやTowerレイヤーもアプリケーションで利用できます。通常はLaravel自身のルーター、リクエスト、ミドルウェア、テストクライアントを使います。Axumを直接使用するときは、Laravelが再エクスポートする`laravel::axum`を利用してください。

<a name="creating-an-application"></a>
<!-- ## Creating an application -->
## Creating an application

<!-- New applications start from the `laravel-rust-skeleton` application skeleton, which comes set up with [Inertia](inertia.md), React, TypeScript, Tailwind, and [Vite Plus](https://viteplus.dev/). -->
新しいアプリケーションは、`laravel-rust-skeleton`のスケルトンから作成します。[Inertia](inertia.md)、React、TypeScript、Tailwind、[Vite Plus](https://viteplus.dev/)が設定済みです。

<!-- Before you begin, install Rust 1.99 or later and Node.js. Node.js must be 22.18 or later on the 22.x line, 24.11 or later on the 24.x line, or 26 or later. For now, the projects depend on each other through sibling paths, so follow the [workspace setup](https://github.com/laravel/omega-workspace#setup) and work in its `rust/` directory. A standalone copy won't build until you change those dependencies. -->
始める前にRust 1.99以降とNode.jsをインストールしてください。Node.jsは22.x系なら22.18以降、24.x系なら24.11以降、または26以降が必要です。現在、各プロジェクトは同じ親ディレクトリ内の相対パスで互いを参照します。[workspace setup](https://github.com/laravel/omega-workspace#setup)に従ってセットアップし、その`rust/`ディレクトリで作業してください。これらの依存関係を変更するまでは、単独のコピーをビルドすることはできません。

<!-- From the skeleton's directory, create your `.env` file and generate an encryption key: -->
スケルトンのディレクトリで`.env`ファイルを作成し、暗号鍵を生成してください。

```shell
cp .env.example .env
cargo run -- key:generate
```

<!-- The `key:generate` command sets `APP_KEY` in your `.env` file. This key encrypts your cookies and sessions, so keep it secret. To change it later, follow the [key rotation guide](encryption.md#gracefully-rotating-encryption-keys). -->
`key:generate`コマンドは`.env`ファイルに`APP_KEY`を設定します。この鍵でCookieとセッションを暗号化するため、秘密にしてください。後で変更する手順は[key rotation guide](encryption.md#gracefully-rotating-encryption-keys)を参照してください。

<!-- Your `.env` file holds the settings that change between your machine and your servers, such as database URLs and API keys. Keep it out of source control. Each developer and server has its own copy, and it holds your secrets. The [configuration guide](configuration.md) covers `.env` and the config files in `src/config/`. -->
`.env`ファイルには、データベースのURLやAPIキーなど、開発用のコンピューターとサーバーとで異なる設定が入ります。各開発者とサーバーがそれぞれ専用のファイルを持ち、秘密情報を保存するため、バージョン管理の対象から外してください。[configuration guide](configuration.md)では`.env`と`src/config/`にある設定ファイルを説明しています。

> [!NOTE]
> プロジェクトの名前にかかわらず、スケルトンのライブラリ名は常に`app`なので、インポートパスは`app::`で始まります。プロジェクト名を変更するには、`Cargo.toml`の`[package]`セクションにある`name`を書き換えてください。

<a name="databases-and-migrations"></a>
<!-- ### Databases and migrations -->
### Databases and migrations

<!-- Your application stores its users and queued jobs in a database, so set one up before you start the application. The skeleton uses PostgreSQL, with a `laravel` database on your machine: -->
アプリケーションはユーザーとキューに入ったジョブをデータベースに保存します。起動前にデータベースを準備してください。スケルトンはローカルのPostgreSQLサーバーにある`laravel`というデータベースを使用します。

```ini
DB_CONNECTION=postgres
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- Change `DATABASE_URL` to match your database's user and password. Then run your [migrations](migrations.md) to create the `users` table and the queue's tables: -->
`DATABASE_URL`をデータベースのユーザー名とパスワードに合わせて変更してください。次に[migrations](migrations.md)を実行し、`users`テーブルとキューのテーブルを作成します。

```shell
cargo run -- migrate
```

<!-- If the database doesn't exist yet, `migrate` offers to create it. -->
データベースがまだ存在しない場合、`migrate`が作成するかどうかを尋ねます。

<!-- You may use SQLite or MySQL instead. In `Cargo.toml`, replace the `database-postgres` feature on `laravel-rust` with `database-sqlite` or `database-mysql`. Then point `.env` at your database: -->
SQLiteやMySQLも使用できます。`Cargo.toml`で、`laravel-rust`の`database-postgres`フィーチャーを`database-sqlite`または`database-mysql`に置き換えてください。次に、`.env`で使用するデータベースを指定します。

```ini
DB_CONNECTION=sqlite
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc
```

<!-- The `?mode=rwc` option tells SQLite to create the file the first time your application connects. The skeleton's migrations use the [schema builder](schema.md), so they run unchanged on each of these databases. The [database guide](database.md#configuration) covers connections in detail. -->
`?mode=rwc`オプションを指定すると、アプリケーションの初回接続時にSQLiteがファイルを作成します。スケルトンのマイグレーションは[schema builder](schema.md)を使うので、これらのデータベースで変更せずに実行できます。接続設定の詳細は[database guide](database.md#configuration)を参照してください。

<a name="running-the-application"></a>
<!-- ### Running the application -->
### Running the application

<!-- Install your frontend dependencies, then start your application, a queue worker, and Vite Plus together: -->
フロントエンドの依存パッケージをインストールし、アプリケーション、キューワーカー、Vite Plusを一緒に起動してください。

```shell
npm install
npm run dev
```

<!-- Your application is now running at `http://127.0.0.1:8000`, ready for [your first route](routing.md). When you change your Rust code or `.env`, the server and the queue worker rebuild and restart, and the page in your browser [refreshes](templates.md#assets-with-vite) once the server is back. Compile errors appear in the terminal. -->
これでアプリケーションは`http://127.0.0.1:8000`で動作しており、[your first route](routing.md)を作成できます。Rustのコードや`.env`を変更すると、サーバーとキューワーカーが再ビルドされて再起動し、サーバーの起動後にブラウザのページも更新されます（[refreshes](templates.md#assets-with-vite)を参照）。コンパイルエラーはターミナルに表示されます。

<!-- While Vite runs, your frontend edits appear in the browser through hot reloading, and the page refreshes when you edit a template in `resources/views/`. Server-side rendering is off by default. To render pages on the server through Vite too, set `INERTIA_SSR=true` in `.env`. -->
Viteの実行中は、フロントエンドの変更がホットリロードによってブラウザに反映されます。`resources/views/`のテンプレートを編集するとページが再読み込みされます。デフォルトではサーバーサイドレンダリングは無効です。Vite経由でサーバー側でもレンダリングするには、`.env`で`INERTIA_SSR=true`を設定してください。

<!-- To run one process on its own, use `npm run dev:server`, `npm run dev:queue`, or `npm run dev:vite`. Plain `cargo run` starts the application without watching for changes. -->
個別のプロセスだけを実行するには、`npm run dev:server`、`npm run dev:queue`、または`npm run dev:vite`を使用します。`cargo run`だけを実行すると、変更を監視せずにアプリケーションが起動します。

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

<!-- If you use server-side rendering, set `INERTIA_SSR=true` and build with `npm run build:ssr` instead. Then run `node bootstrap/ssr/app.js` alongside your application. -->
サーバーサイドレンダリングを使用する場合は、`INERTIA_SSR=true`を設定して`npm run build:ssr`でビルドしてください。次に、アプリケーションとともに`node bootstrap/ssr/app.js`を実行します。

<!-- Start your application from its root directory, or tell it where its files are with [`APP_BASE_PATH`](configuration.md#the-base-path). -->
アプリケーションのルートディレクトリから起動するか、[`APP_BASE_PATH`](configuration.md#the-base-path)でファイルの場所を指定してください。

> [!WARNING]
> デプロイする前に、`APP_ENV`が`production`、`APP_DEBUG`が`false`であることを確認してください。デバッグモードでサーバーエラーが発生すると、エラーとその原因、ルート、リクエストを誰でも閲覧できるページが表示されます。

<!-- The skeleton includes a [health route](routing.md#the-health-route) at `/up` for your load balancer. When the server [shuts down](console.md#stopping-gracefully), it gives requests in progress time to finish. -->
スケルトンはロードバランサー用の[health route](routing.md#the-health-route)を`/up`に用意しています。サーバーの終了時（[shuts down](console.md#stopping-gracefully)）には、処理中のリクエストが完了するまでの猶予があります。

<a name="next-steps"></a>
<!-- ## Next steps -->
## Next steps

<!-- Now that your application is running, you may be wondering what to learn next. Start with these guides to see how a Laravel application fits together: -->
アプリケーションが動いたら、次は何を学べばよいでしょうか。まずは次のガイドで、Laravelアプリケーションを構成する各部分の関係を確認してください。

<!-- - [Configuration](configuration.md) - [Directory structure](structure.md) - [Request lifecycle](lifecycle.md) -->
- [Configuration](configuration.md)
- [Directory structure](structure.md)
- [Request lifecycle](lifecycle.md)

<!-- Then build your first pages with [routing](routing.md), [Inertia](inertia.md), and [models](models.md), and [test](testing.md) them as you go. -->
続いて、[routing](routing.md)、[Inertia](inertia.md)、[models](models.md)を使って最初のページを作成し、開発を進めながら[test](testing.md)してください。
