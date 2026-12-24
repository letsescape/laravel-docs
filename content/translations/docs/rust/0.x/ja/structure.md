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

<!--
| Path | What it holds |
| --- | --- |
| `Cargo.toml` | Your project's name, dependencies, and [Cargo features](database.md#drivers) (including the database driver). |
| `build.rs` | Cargo build script that triggers a rebuild when new database migrations are added. |
| `.env` | Your [environment configuration](configuration.md#environment-configuration), like your database URL and encryption key. |
| `package.json` | Your frontend dependencies and npm scripts (for example, `npm run dev`). |
| `vite.config.ts` | Vite's configuration, including plugins, your frontend entry point, and the formatting and lint rules applied by `npm run check`. |
| `database/migrations/` | Your application's [database migrations](migrations.md). |
| `database/seeders/` | Your application's [database seeders](seeding.md) for populating initial or test data. |
| `src/` | Your application's [Rust code](#the-src-directory). |
| `resources/` | Your [frontend source](#the-resources-directory), including page components, views, and styles. |
| `lang/` | Your [translations](localization.md). New applications don't include this directory, so create it when you add a language. |
| `public/` | Publicly served static assets, including `favicon.ico` and the compiled Vite bundle in `public/build/`. |
| `storage/` | [Generated application files](#the-storage-directory) like uploads and logs. |
| `bootstrap/ssr/` | The [server-side rendering](inertia.md#server-side-rendering) bundle that `npm run build:ssr` builds. |
| `tests/` | Your [tests](#the-tests-directory). |
-->
| パス | 格納される内容 |
| --- | --- |
| `Cargo.toml` | プロジェクト名、依存関係、[Cargo features](database.md#drivers)（データベースドライバを含む）。 |
| `build.rs` | 新しいデータベースマイグレーションが追加されたときに再ビルドを実行する Cargo ビルドスクリプト。 |
| `.env` | データベース URL や暗号化キーなどの[environment configuration](configuration.md#environment-configuration)。 |
| `package.json` | フロントエンドの依存関係と npm スクリプト（`npm run dev`など）。 |
| `vite.config.ts` | プラグイン、フロントエンドのエントリポイント、`npm run check`で適用されるフォーマットと lint のルールを含む Vite の設定。 |
| `database/migrations/` | アプリケーションの[database migrations](migrations.md)。 |
| `database/seeders/` | 初期データやテストデータを投入するためのアプリケーションの[database seeders](seeding.md)。 |
| `src/` | アプリケーションの[Rust code](#the-src-directory)。 |
| `resources/` | ページコンポーネント、ビュー、スタイルを含む[frontend source](#the-resources-directory)。 |
| `lang/` | [translations](localization.md)。新しいアプリケーションにはこのディレクトリが含まれていないため、言語を追加する際に作成してください。 |
| `public/` | `favicon.ico`や`public/build/`内のコンパイル済み Vite バンドルを含む、公開される静的アセット。 |
| `storage/` | アップロードファイルやログなどの[Generated application files](#the-storage-directory)。 |
| `bootstrap/ssr/` | `npm run build:ssr`がビルドする[server-side rendering](inertia.md#server-side-rendering)バンドル。 |
| `tests/` | アプリケーションのテスト（[tests](#the-tests-directory)）。 |

<!-- You may rename your project in the `[package]` section of `Cargo.toml`. Keep the `[lib]` name `app`, though, because Laravel and your tests import your code under that name (for example, `use app::models::User`). -->
`Cargo.toml` の `[package]` セクションでプロジェクト名を変更できます。ただし、`[lib]` の名前は `app` のままにしてください。Laravel とテストはその名前でコードをインポートするためです（例：`use app::models::User`）。

<a name="the-resources-directory"></a>
<!-- ### The `resources` directory -->
### The `resources` directory

<!-- The `resources` directory holds your frontend's source, which Vite builds into `public/build/`: -->
`resources` ディレクトリにはフロントエンドのソースを配置し、Viteがそれを `public/build/` にビルドします。

<!--
| Path | What it holds |
| --- | --- |
| `resources/js/app.tsx` | Your frontend's entry point, which starts Inertia. |
| `resources/js/pages/` | Your [Inertia](inertia.md) page components. A handler renders one by name, so `inertia::render("Welcome", ...)` renders `Welcome.tsx`. `Error.tsx` renders your application's [error pages](inertia.md#error-pages). |
| `resources/views/app.html` | The [root view](inertia.md#the-root-view), the HTML document that every page renders in. Your other [views](views.md) live in `resources/views` too. |
| `resources/css/app.css` | Your styles, which import Tailwind. |
| `resources/images/` | Images your pages import. Vite bundles them with your other assets. |
-->
| パス | 格納される内容 |
| --- | --- |
| `resources/js/app.tsx` | Inertia を起動するフロントエンドのエントリーポイント。 |
| `resources/js/pages/` | [Inertia](inertia.md)のページコンポーネント。ハンドラーは名前を指定してコンポーネントをレンダリングするため、`inertia::render("Welcome", ...)`は`Welcome.tsx`をレンダリングします。`Error.tsx`はアプリケーションの[error pages](inertia.md#error-pages)をレンダリングします。 |
| `resources/views/app.html` | すべてのページがその中にレンダリングされる HTML ドキュメント、[root view](inertia.md#the-root-view)。その他の [views](views.md) も `resources/views` にあります。 |
| `resources/css/app.css` | Tailwind をインポートするスタイル。 |
| `resources/images/` | ページがインポートする画像。Vite が他のアセットとともにバンドルします。 |

<a name="the-storage-directory"></a>
<!-- ### The `storage` directory -->
### The `storage` directory

<!-- The `storage` directory holds the files your application writes, and Git ignores what's inside. `storage/app/` is for files your application keeps, like uploads or a SQLite database. The `public` [disk](filesystem.md) stores its files in `storage/app/public`, and Laravel [serves them](filesystem.md#the-public-disk) at `/storage`, so a user can download an avatar stored at `avatars/1.png` from `/storage/avatars/1.png`. The `local` disk keeps private files in `storage/app/private`. -->
`storage`ディレクトリにはアプリケーションが書き込むファイルが格納され、その内容はGitに無視されます。`storage/app/`は、アップロードされたファイルやSQLiteデータベースなど、アプリケーションが保持するファイル用です。`public`[disk](filesystem.md)はファイルを`storage/app/public`に保存し、Laravelは`/storage`で[serves them](filesystem.md#the-public-disk)ため、ユーザーは`avatars/1.png`に保存されたアバターを`/storage/avatars/1.png`からダウンロードできます。`local`ディスクは非公開ファイルを`storage/app/private`に保持します。

<!-- In production, you'll usually store uploads in object storage instead, so every server sees the same files and they survive a redeploy. [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) works out of the box with no extra Cargo features, and you can also use any [S3-compatible disk](filesystem.md#s3-compatible-disks) by enabling Laravel's `s3` feature. -->
本番環境では通常、代わりにオブジェクトストレージにアップロードされたファイルを保存することで、すべてのサーバーから同じファイルを参照でき、再デプロイ後もファイルが保持されるようにします。[Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage)は追加のCargoフィーチャーなしですぐに使用でき、Laravelの`s3`フィーチャーを有効にすれば、任意の[S3-compatible disk](filesystem.md#s3-compatible-disks)も使用できます。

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
`src/app.rs`はアプリケーションを設定します。その`configure`関数は、マイグレーション、パッケージの[service providers](packages.md#service-providers)、[authentication](authentication.md)ガード、ルートファイル、[middleware](middleware.md)を登録します。何か新しいものを登録するたびに、この関数に戻ることになります。

<!-- `src/main.rs` runs that configuration. With no arguments, it serves your application, and with a command name (like `laravel migrate`), it runs that [console command](console.md). -->
`src/main.rs`はその設定を実行します。引数がなければアプリケーションを配信し、コマンド名（`laravel migrate`など）が指定されていれば、その[console command](console.md)を実行します。

<!-- `src/testing.rs` starts from the same `configure` function, so your tests run the application you ship. It calls `for_testing` to read `.env.testing` or `.env`, applies your test environment overrides, and enables `refresh_database`, which gives each test its own database. `#[laravel::test]` calls its `create` function, so add test-only overrides there, as [Configuring your tests](testing.md#configuring-your-tests) describes. -->
`src/testing.rs`は同じ`configure`関数から開始するため、テストでは出荷するアプリケーションが実行されます。`for_testing`を呼び出して`.env.testing`または`.env`を読み込み、テスト環境のオーバーライドを適用し、各テストに専用のデータベースを提供する`refresh_database`を有効にします。`#[laravel::test]`はその`create`関数を呼び出すため、[Configuring your tests](testing.md#configuring-your-tests)で説明されているように、テスト専用のオーバーライドをそこに追加してください。

<!-- `src/lib.rs` declares your application's modules, as [Adding your own modules](#adding-your-own-modules) describes. -->
`src/lib.rs` は、[Adding your own modules](#adding-your-own-modules)で説明するように、アプリケーションのモジュールを宣言します。

<a name="routes-handlers-and-middleware"></a>
<!-- ### Routes, handlers, and middleware -->
### Routes, handlers, and middleware

<!-- The `src/routes` directory holds your route files. Most routes belong in `web.rs`, whose routes run with sessions, encrypted cookies, [CSRF protection](csrf.md), and Inertia. Routes in `api.rs` are stateless, and Laravel prefixes their URIs with `/api`, so the `/version` route in `api.rs` responds at `/api/version`. `channels.rs` decides who may subscribe to your private and presence [broadcast channels](broadcasting.md). [Routing](routing.md#the-default-route-files) covers the route files in detail. -->
`src/routes`ディレクトリにはルートファイルが格納されます。ほとんどのルートは`web.rs`に配置します。このファイルのルートは、セッション、暗号化されたCookie、[CSRF protection](csrf.md)、Inertiaを使用して実行されます。`api.rs`のルートはステートレスで、LaravelはそのURIに`/api`というプレフィックスを付けるため、`api.rs`の`/version`ルートは`/api/version`で応答します。`channels.rs`は、プライベートおよびプレゼンス[broadcast channels](broadcasting.md)を誰が購読できるかを決定します。[Routing](routing.md#the-default-route-files)ではルートファイルについて詳しく説明しています。

<!-- Routes point at [handlers](handlers.md), the async functions in `src/http/handlers` that turn a request into a response. Give each resource its own module, for example `handlers::posts` for the routes that list, show, and store posts. `src/http/middleware` holds your [middleware](middleware.md), including `HandleInertiaRequests`, which [shares data](inertia.md#shared-data) with every page, and an example `#[middleware]` function you may replace. -->
ルートは[handlers](handlers.md)を指します。これは`src/http/handlers`内にある、リクエストをレスポンスに変換する非同期関数です。各リソースに専用のモジュールを用意してください。たとえば、投稿の一覧表示、個別表示、保存を行うルートには`handlers::posts`を使用します。`src/http/middleware`には[middleware](middleware.md)が格納され、すべてのページと[shares data](inertia.md#shared-data)`HandleInertiaRequests`や、置き換え可能な`#[middleware]`関数のサンプルが含まれます。

<a name="models"></a>
<!-- ### Models -->
### Models

<!-- The `src/models` directory holds your [models](models.md). A model is a struct that reads and writes one of your database tables. Your application starts with a `User` model for its `users` table, which [authentication](authentication.md) uses to log users in. -->
`src/models` ディレクトリには[models](models.md)を配置します。モデルは、データベースの1つのテーブルを読み書きする構造体です。初期状態のアプリケーションには `users` テーブル用の `User` モデルがあり、[authentication](authentication.md)がユーザーをログインさせるために使用します。

<a name="config-files"></a>
<!-- ### Configuration files -->
### Configuration files

<!-- The `src/config` directory holds your [configuration files](configuration.md#config-files). Most settings come from your `.env` file, so a new application only has three: `database.rs` for your database connections, `cors.rs` for [cross-origin requests](routing.md#cors), and `services.rs` for [your own sections](configuration.md#your-own-config-sections), like your Sentry DSN. When you need to change something environment variables can't express (for example, adding a cache store), you add a file here. -->
`src/config`ディレクトリには[configuration files](configuration.md#config-files)が格納されます。ほとんどの設定は`.env`ファイルから取得されるため、新しいアプリケーションには、データベース接続用の`database.rs`、[cross-origin requests](routing.md#cors)用の`cors.rs`、Sentry DSNなどの[your own sections](configuration.md#your-own-config-sections)用の`services.rs`の3つしかありません。環境変数では表現できない変更が必要になった場合（たとえば、キャッシュストアの追加）、ここにファイルを追加します。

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

<!-- The `src/events` directory holds your [events](events.md), the structs that describe something your application did (like `UserRegistered`). The `src/listeners` directory holds the `#[listener]` functions that respond to them. For example, a `send_welcome_email` listener might email each new user. Your application starts with one of each, `ExampleEvent` and `handle_example`, to show their shape. -->
`src/events` ディレクトリには、アプリケーションが行ったこと（`UserRegistered` など）を記述する構造体である [events](events.md) が格納されます。`src/listeners` ディレクトリには、それらに応答する `#[listener]` 関数が格納されます。たとえば、`send_welcome_email` リスナーは、新規ユーザーそれぞれにメールを送信するかもしれません。アプリケーションには、それぞれの形を示すために、`ExampleEvent` と `handle_example` が最初から1つずつ用意されています。

<a name="adding-your-own-modules"></a>
<!-- ### Adding your own modules -->
### Adding your own modules

<!-- As your application grows, you'll write code your application has no module for yet. Give each kind its own module. These are the usual ones: -->
アプリケーションが成長すると、まだモジュールを用意していない種類のコードを書くようになります。種類ごとに専用のモジュールを作成してください。一般的には次のようなモジュールを使用します。

<!--
| Module | What it holds |
| --- | --- |
| `src/jobs/` | Your [queued jobs](queues.md#creating-jobs). |
| `src/mail/` | Your [mailables](mail.md#writing-mailables). |
| `src/notifications.rs` | Your [notifications](notifications.md#writing-notifications). |
| `src/policies/` | Your [authorization policies](authorization.md#writing-policies). |
| `src/services/` | Your [services](container.md), registered with [`#[singleton]` or `#[bind]`](container.md#service-functions). |
| `src/features.rs` | Your [feature flags](feature-flags.md#defining-features). |
-->
| モジュール | 格納する内容 |
| --- | --- |
| `src/jobs/` | あなたの[queued jobs](queues.md#creating-jobs)。 |
| `src/mail/` | あなたの[mailables](mail.md#writing-mailables)。 |
| `src/notifications.rs` | あなたの[notifications](notifications.md#writing-notifications)。 |
| `src/policies/` | あなたの[authorization policies](authorization.md#writing-policies)。 |
| `src/services/` | [`#[singleton]` or `#[bind]`](container.md#service-functions) に登録された、独自の [services](container.md)。 |
| `src/features.rs` | あなたの[feature flags](feature-flags.md#defining-features)。 |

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
