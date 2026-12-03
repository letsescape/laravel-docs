<!-- # Directory Structure -->
# Directory Structure

- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [The `src` directory](#the-src-directory)
    - [Configuring your application](#configuring-your-application)
    - [Routes, handlers, and middleware](#routes-handlers-and-middleware)
    - [Models](#models)
    - [Configuration files](#config-files)
    - [Console commands and the schedule](#console-commands-and-the-schedule)
    - [Events and listeners](#events-and-listeners)
    - [Adding your own modules](#adding-your-own-modules)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- A new Laravel application already has a place for your routes, handlers, models, and page components, so you, your teammates, and the agents that write code with you know where to find each part. -->
新しいLaravelアプリケーションには、ルート、ハンドラー、モデル、ページコンポーネントの配置場所があらかじめ用意されています。そのため、自分やチームメンバー、一緒にコードを書くエージェントが、それぞれの部分をどこで探せばよいか把握できます。

<!-- As you work, a few paths appear that Git ignores: Cargo's build output in `target/`, `node_modules/`, the assets Vite builds into `public/build/`, the SSR bundle in `bootstrap/ssr/`, and your `.env` file. -->
開発を進めると、Gitが無視するパスがいくつか生成されます。`target/` にあるCargoのビルド出力、`node_modules/`、Viteが `public/build/` にビルドするアセット、`bootstrap/ssr/` のSSRバンドル、そして `.env` ファイルです。

<a name="the-root-directory"></a>
<!-- ## The root directory -->
## The root directory

| パス | 格納する内容 |
| --- | --- |
| `Cargo.toml` | プロジェクト名、依存関係、データベースドライバーなどのフレームワークの[Cargo features](database.md#drivers)を指定します。 |
| `build.rs` | マイグレーションはバイナリにコンパイルされるため、マイグレーションを追加するとアプリケーションを再ビルドします。 |
| `.env` | データベースURLや暗号化キーなどの[environment configuration](configuration.md#environment-configuration)を格納します。 |
| `package.json` | フロントエンドの依存関係と、`npm run dev` などのnpmスクリプトを指定します。 |
| `vite.config.ts` | プラグイン、フロントエンドのエントリーポイント、`npm run check` が適用するフォーマットとリントのルールなど、Viteの設定を指定します。 |
| `database/migrations/` | 変更ごとに1つのRustファイルで記述した[migrations](migrations.md)を格納します。 |
| `database/seeders/` | データベースに行を投入する[seeders](seeding.md)を格納します。 |
| `src/` | アプリケーションの[Rust code](#the-src-directory)を格納します。 |
| `resources/` | ページコンポーネントやスタイルなどの[frontend's source](#the-resources-directory)を格納します。 |
| `public/` | `favicon.ico` や `public/build/` のアセットなど、アプリケーションがそのまま配信するファイルを格納します。 |
| `storage/` | アップロードやログなど、実行中に書き込まれる[Files your application writes](#the-storage-directory)を格納します。 |
| `bootstrap/ssr/` | `npm run build:ssr` がビルドする[server-side rendering](inertia.md#server-side-rendering)バンドルを格納します。 |
| `tests/` | アプリケーションの[tests](#the-tests-directory)を格納します。 |

<!-- You may rename your project in the `[package]` section of `Cargo.toml`. Keep the `[lib]` name `app`, though, because Laravel and your tests find your code by that name, as in `use app::models::User`. -->
`Cargo.toml` の `[package]` セクションでプロジェクト名を変更できます。ただし、`[lib]` の名前は `app` のままにしてください。Laravelとテストは、`use app::models::User` のように、その名前でコードを参照するためです。

<a name="the-resources-directory"></a>
<!-- ### The `resources` directory -->
### The `resources` directory

<!-- The `resources` directory holds your frontend's source, which Vite builds into `public/build/`: -->
`resources` ディレクトリにはフロントエンドのソースを配置し、Viteがそれを `public/build/` にビルドします。

| パス | 格納する内容 |
| --- | --- |
| `resources/js/app.tsx` | Inertiaを起動するフロントエンドのエントリーポイントです。 |
| `resources/js/pages/` | [Inertia](inertia.md)のページコンポーネントを格納します。ハンドラーは名前を指定してレンダリングするため、`inertia::render("Welcome", ...)` は `Welcome.tsx` をレンダリングします。`Error.tsx` はアプリケーションの[error pages](inertia.md#error-pages)をレンダリングします。 |
| `resources/views/app.html` | すべてのページをレンダリングするHTMLドキュメントである[root view](inertia.md#the-root-view)です。他の[views](views.md)も `resources/views` に配置します。 |
| `resources/css/app.css` | Tailwindをインポートするスタイルを格納します。 |
| `resources/images/` | ページがインポートする画像を格納します。Viteは他のアセットと一緒に画像をバンドルします。 |

<a name="the-storage-directory"></a>
<!-- ### The `storage` directory -->
### The `storage` directory

<!-- The `storage` directory holds the files your application writes, and Git ignores what's inside. `storage/app/` is for files your application keeps, such as uploads or a SQLite database. The `public` [disk](filesystem.md) stores its files in `storage/app/public`, and Laravel [serves them](filesystem.md#the-public-disk) at `/storage`, so a user can download an avatar stored at `avatars/1.png` from `/storage/avatars/1.png`. The `local` disk keeps private files in `storage/app/private`. -->
`storage` ディレクトリにはアプリケーションが書き込むファイルを格納し、Gitはその内容を無視します。`storage/app/` は、アップロードやSQLiteデータベースなど、アプリケーションが保持するファイル用です。`public` [disk](filesystem.md)は `storage/app/public` にファイルを保存し、Laravelは `/storage` でそれらを配信します（[serves them](filesystem.md#the-public-disk)）。そのため、ユーザーは `avatars/1.png` に保存したアバターを `/storage/avatars/1.png` からダウンロードできます。`local` ディスクは非公開ファイルを `storage/app/private` に保持します。

<!-- In production, you'll usually store uploads in object storage instead, so every server sees the same files and they survive a redeploy. [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) works out of the box with no extra Cargo features, and you can also use any [S3-compatible disk](filesystem.md#s3-compatible-disks) by enabling Laravel's `s3` feature. -->
本番環境では通常、アップロードをオブジェクトストレージに保存します。これにより、すべてのサーバーが同じファイルを参照でき、再デプロイ後もファイルが保持されます。[Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage)はCargoの機能を追加せずにそのまま使えます。また、Laravelの `s3` 機能を有効にすれば、任意の[S3-compatible disk](filesystem.md#s3-compatible-disks)も使用できます。

<!-- `storage/logs/` holds log files when you use the `daily` [log channel](logging.md#channels). By default, logs go to standard error, so the directory stays empty until you change that setting. -->
`daily` [log channel](logging.md#channels)を使用すると、`storage/logs/` にログファイルが保存されます。デフォルトではログは標準エラー出力に送られるため、その設定を変更するまではディレクトリは空のままです。

<a name="the-tests-directory"></a>
<!-- ### The `tests` directory -->
### The `tests` directory

<!-- The `tests` directory holds your [tests](testing.md). Cargo compiles each file in it as a separate crate that depends on your application, so a test sees only the modules `src/lib.rs` declares `pub`. Your application starts with two: `welcome.rs` tests the welcome page, and `api.rs` tests the `/api/version` route. Run them with `cargo test`. They need a PostgreSQL database, as [Refreshing the database](testing.md#refreshing-the-database) explains. -->
`tests` ディレクトリには[tests](testing.md)を配置します。Cargoはその中の各ファイルをアプリケーションに依存する独立したクレートとしてコンパイルするため、テストから参照できるのは `src/lib.rs` が `pub` として宣言したモジュールだけです。初期状態のアプリケーションには2つのテストファイルがあります。`welcome.rs` はウェルカムページを、`api.rs` は `/api/version` ルートをテストします。`cargo test` で実行してください。[Refreshing the database](testing.md#refreshing-the-database)で説明するように、PostgreSQLデータベースが必要です。

<a name="the-src-directory"></a>
<!-- ## The `src` directory -->
## The `src` directory

<!-- Most of your code lives in `src`, with a module for each kind of code, such as `routes` for your route files and `models` for your models. -->
コードの大部分は `src` に配置します。ルートファイル用の `routes` やモデル用の `models` など、コードの種類ごとにモジュールを用意します。

<a name="configuring-your-application"></a>
<!-- ### Configuring your application -->
### Configuring your application

<!-- `src/app.rs` configures your application. Its `configure` function registers your migrations, your packages' [service providers](packages.md#service-providers), your [authentication](authentication.md) guard, your route files, and your [middleware](middleware.md). You'll come back to it whenever you register something new. -->
`src/app.rs` はアプリケーションを構成します。その `configure` 関数は、マイグレーション、パッケージの[service providers](packages.md#service-providers)、[authentication](authentication.md)ガード、ルートファイル、[middleware](middleware.md)を登録します。新しい要素を登録するたびに、このファイルを編集します。

<!-- `src/main.rs` runs that configuration. With no arguments, it serves your application, and with a command name, such as `laravel migrate`, it runs that [console command](console.md). -->
`src/main.rs` はその構成を実行します。引数がなければアプリケーションを配信し、`laravel migrate` のようなコマンド名を指定すると、その[console command](console.md)を実行します。

<!-- `src/testing.rs` starts from the same `configure` function, so your tests run the application you ship. It calls `for_testing` to read `.env.testing` or `.env`, applies your test environment overrides, and enables `refresh_database`, which gives each test its own database. `#[laravel::test]` calls its `create` function, so add test-only overrides there, as [Configuring your tests](testing.md#configuring-your-tests) describes. -->
`src/testing.rs` は同じ `configure` 関数から開始するため、テストは実際に出荷するアプリケーションを実行します。`for_testing` を呼び出して `.env.testing` または `.env` を読み込み、テスト環境の上書き設定を適用し、各テストに専用のデータベースを用意する `refresh_database` を有効にします。`#[laravel::test]` はこのファイルの `create` 関数を呼び出すため、[Configuring your tests](testing.md#configuring-your-tests)の説明に従い、テスト専用の上書き設定をここに追加してください。

<!-- `src/lib.rs` declares your application's modules, as [Adding your own modules](#adding-your-own-modules) describes. -->
`src/lib.rs` は、[Adding your own modules](#adding-your-own-modules)で説明するように、アプリケーションのモジュールを宣言します。

<a name="routes-handlers-and-middleware"></a>
<!-- ### Routes, handlers, and middleware -->
### Routes, handlers, and middleware

<!-- The `src/routes` directory holds your route files. Most routes belong in `web.rs`, whose routes run with sessions, encrypted cookies, [CSRF protection](csrf.md), and Inertia. Routes in `api.rs` are stateless, and Laravel prefixes their URIs with `/api`, so the `/version` route in `api.rs` responds at `/api/version`. `channels.rs` decides who may subscribe to your private and presence [broadcast channels](broadcasting.md). [Routing](routing.md#the-default-route-files) covers the route files in detail. -->
`src/routes` ディレクトリにはルートファイルを配置します。ほとんどのルートは `web.rs` に置きます。このファイルのルートは、セッション、暗号化されたCookie、[CSRF protection](csrf.md)、Inertiaを使用して実行されます。`api.rs` のルートはステートレスで、LaravelがURIに `/api` プレフィックスを付けるため、`api.rs` の `/version` ルートは `/api/version` で応答します。`channels.rs` は、プライベートおよびプレゼンスの[broadcast channels](broadcasting.md)を誰が購読できるかを決定します。ルートファイルの詳細は[Routing](routing.md#the-default-route-files)で説明しています。

<!-- Routes point at [handlers](handlers.md), the async functions in `src/http/handlers` that turn a request into a response. Give each resource its own module, such as `handlers::posts` for the routes that list, show, and store posts. `src/http/middleware` holds your [middleware](middleware.md), including `HandleInertiaRequests`, which [shares data](inertia.md#shared-data) with every page, and an example `#[middleware]` function you may replace. -->
ルートは、リクエストをレスポンスに変換する `src/http/handlers` 内の非同期関数である[handlers](handlers.md)を指します。投稿の一覧表示、詳細表示、保存を行うルート用の `handlers::posts` など、リソースごとに専用のモジュールを用意してください。`src/http/middleware` には[middleware](middleware.md)を配置します。すべてのページとデータを共有する `HandleInertiaRequests`（[shares data](inertia.md#shared-data)）と、置き換えて使える `#[middleware]` 関数の例が含まれます。

<a name="models"></a>
<!-- ### Models -->
### Models

<!-- The `src/models` directory holds your [models](models.md). A model is a struct that reads and writes one of your database tables. Your application starts with a `User` model for its `users` table, which [authentication](authentication.md) uses to log users in. -->
`src/models` ディレクトリには[models](models.md)を配置します。モデルは、データベースの1つのテーブルを読み書きする構造体です。初期状態のアプリケーションには `users` テーブル用の `User` モデルがあり、[authentication](authentication.md)がユーザーをログインさせるために使用します。

<a name="config-files"></a>
<!-- ### Configuration files -->
### Configuration files

<!-- The `src/config` directory holds your [configuration files](configuration.md#config-files). Most settings come from your `.env` file, so a new application only has three: `database.rs` for your database connections, `cors.rs` for [cross-origin requests](routing.md#cors), and `services.rs` for [your own sections](configuration.md#your-own-config-sections), such as your Sentry DSN. When you need to change something environment variables can't express, such as adding a cache store, you add a file here. -->
`src/config` ディレクトリには[configuration files](configuration.md#config-files)を配置します。ほとんどの設定は `.env` ファイルから取得するため、新しいアプリケーションにある設定ファイルは3つだけです。データベース接続用の `database.rs`、[cross-origin requests](routing.md#cors)用の `cors.rs`、Sentry DSNなどの[your own sections](configuration.md#your-own-config-sections)用の `services.rs` です。キャッシュストアの追加など、環境変数で表現できない内容を変更する必要があるときは、ここにファイルを追加します。

<a name="console-commands-and-the-schedule"></a>
<!-- ### Console commands and the schedule -->
### Console commands and the schedule

<!-- The `src/console` directory holds your [console commands](console.md#writing-commands). `src/console/mod.rs` declares each command's file and holds your [schedule](scheduling.md). -->
`src/console` ディレクトリには[console commands](console.md#writing-commands)を配置します。`src/console/mod.rs` は各コマンドのファイルを宣言し、[schedule](scheduling.md)を定義します。

<!-- Your application starts with an example `inspire` command in `inspire.rs`, which prints an inspiring quote when you run `laravel inspire`, and a schedule that runs it every hour. It's there to show you a command's shape, so you may delete it once you've written your own. Remove its `mod` line and its schedule entry from `src/console/mod.rs` too. -->
初期状態のアプリケーションには、`inspire.rs` 内のサンプル `inspire` コマンドと、それを毎時実行するスケジュールがあります。`laravel inspire` を実行すると、励みになる言葉を表示します。コマンドの形式を示すための例なので、自分のコマンドを書いたら削除して構いません。`src/console/mod.rs` から該当する `mod` 行とスケジュールの項目も削除してください。

<a name="events-and-listeners"></a>
<!-- ### Events and listeners -->
### Events and listeners

<!-- The `src/events` directory holds your [events](events.md), the structs that describe something your application did, such as `UserRegistered`. The `src/listeners` directory holds the `#[listener]` functions that respond to them. For example, a `send_welcome_email` listener might email each new user. Your application starts with one of each, `ExampleEvent` and `handle_example`, to show their shape. -->
`src/events` ディレクトリには、`UserRegistered` など、アプリケーションで起きたことを表す構造体である[events](events.md)を配置します。`src/listeners` ディレクトリには、それらに応答する `#[listener]` 関数を配置します。たとえば、`send_welcome_email` リスナは新しいユーザーにメールを送信できます。初期状態のアプリケーションには、それぞれの形式を示す `ExampleEvent` と `handle_example` が1つずつ用意されています。

<a name="adding-your-own-modules"></a>
<!-- ### Adding your own modules -->
### Adding your own modules

<!-- As your application grows, you'll write code your application has no module for yet. Give each kind its own module. These are the usual ones: -->
アプリケーションが成長すると、まだモジュールを用意していない種類のコードを書くようになります。種類ごとに専用のモジュールを作成してください。一般的には次のようなモジュールを使用します。

| モジュール | 格納する内容 |
| --- | --- |
| `src/jobs/` | [queued jobs](queues.md#creating-jobs)を格納します。 |
| `src/mail/` | [mailables](mail.md#writing-mailables)を格納します。 |
| `src/notifications.rs` | [notifications](notifications.md#writing-notifications)を格納します。 |
| `src/policies/` | [authorization policies](authorization.md#writing-policies)を格納します。 |
| `src/services/` | [`#[singleton]` or `#[bind]`](container.md#service-functions)で登録した[services](container.md)を格納します。 |
| `src/features.rs` | [feature flags](feature-flags.md#defining-features)を格納します。 |

<!-- Declare each new module in `src/lib.rs`, and declare its files in the module's `mod.rs`. This `jobs` module holds a `SendWelcomeEmail` job in `src/jobs/send_welcome_email.rs`: -->
新しいモジュールをそれぞれ `src/lib.rs` で宣言し、そのファイルをモジュールの `mod.rs` で宣言してください。次の `jobs` モジュールは、`src/jobs/send_welcome_email.rs` に `SendWelcomeEmail` ジョブを配置します。

```rust
// src/lib.rs
pub mod jobs;
```

```rust
// src/jobs/mod.rs
mod send_welcome_email;

pub use send_welcome_email::SendWelcomeEmail;
```

<!-- Declare a module `pub` when your tests need its items, such as a job your test checks was dispatched. Your application keeps `console` private, because tests run commands by name. -->
テストがディスパッチされたことを確認するジョブなど、テストからモジュール内の項目を使用する必要がある場合は、モジュールを `pub` として宣言してください。テストは名前でコマンドを実行するため、アプリケーションは `console` を非公開にしています。

<!-- You may also group a larger feature into a module of its own rather than splitting it across kind-based directories. For example, `src/services/` works well for standalone API clients, while a `src/billing/` module can keep its payment client, configuration section, middleware, and queued jobs together in one place. -->
大きな機能をコードの種類別ディレクトリに分けず、専用のモジュールにまとめることもできます。たとえば、`src/services/` は独立したAPIクライアントに適しており、`src/billing/` モジュールには決済クライアント、設定セクション、ミドルウェア、キューのジョブを一か所にまとめられます。

<!-- Laravel finds your commands, schedule, listeners, jobs, services, feature flags, and config sections by their attributes in any declared module, so you don't register them in `src/app.rs`. Rust compiles only the modules you declare, though. If you forget a `mod` line, Rust skips the file without a warning, and nothing in it runs. -->
Laravelは、宣言されたすべてのモジュール内の属性から、コマンド、スケジュール、リスナ、ジョブ、サービス、機能フラグ、設定セクションを検出するため、それらを `src/app.rs` に登録する必要はありません。ただし、Rustがコンパイルするのは宣言したモジュールだけです。`mod` 行を忘れると、Rustは警告なしにそのファイルをスキップし、その中のコードは何も実行されません。
