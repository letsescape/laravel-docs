<!-- # Directory Structure -->
# Directory Structure

<!--
- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [The `src` directory](#the-src-directory)
    - [Configuring your application](#configuring-your-application)
    - [Routes, handlers, and middleware](#routes-handlers-and-middleware)
    - [Models](#models)
    - [Config files](#config-files)
    - [Console commands and the schedule](#console-commands-and-the-schedule)
    - [Events and listeners](#events-and-listeners)
    - [Adding your own modules](#adding-your-own-modules)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [The `src` directory](#the-src-directory)
    - [Configuring your application](#configuring-your-application)
    - [Routes, handlers, and middleware](#routes-handlers-and-middleware)
    - [Models](#models)
    - [Config files](#config-files)
    - [Console commands and the schedule](#console-commands-and-the-schedule)
    - [Events and listeners](#events-and-listeners)
    - [Adding your own modules](#adding-your-own-modules)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- A new Laravel application already has a place for your routes, handlers, models, and page components, so you, your teammates, and the agents that write code with you know where to find each part. You're free to organize your modules however you like. Still, the skeleton's layout is a good place to start, and it's the layout these docs assume. -->
新しい Laravel アプリケーションには、ルート、ハンドラー、モデル、ページコンポーネントの配置場所があらかじめ用意されているため、あなたもチームメンバーも、一緒にコードを書くエージェントも、各部分がどこにあるかを把握できます。モジュールは自由に構成できます。それでも、ひな形のレイアウトは出発点として適しており、このドキュメントもそのレイアウトを前提としています。

<!-- A new application starts with these files, leaving out lockfiles and tool settings such as `tsconfig.json`: -->
新しいアプリケーションは、ロックファイルや `tsconfig.json` などのツール設定を除くと、次のファイルから始まります。

```text
.
├── .env.example
├── Cargo.toml
├── build.rs
├── package.json
├── vite.config.ts
├── database/
│   ├── migrations/
│   │   ├── 0001_01_01_000000_create_users_table.rs
│   │   └── 0001_01_01_000001_create_jobs_table.rs
│   └── seeders/
│       └── mod.rs
├── public/
│   └── favicon.ico
├── resources/
│   ├── css/
│   │   └── app.css
│   ├── images/
│   ├── js/
│   │   ├── app.tsx
│   │   └── pages/
│   │       ├── Error.tsx
│   │       └── Welcome.tsx
│   └── views/
│       └── app.html
├── src/
│   ├── app.rs
│   ├── lib.rs
│   ├── main.rs
│   ├── testing.rs
│   ├── config/
│   │   ├── mod.rs
│   │   ├── cache.rs
│   │   ├── database.rs
│   │   ├── services.rs
│   │   └── ...
│   ├── console/
│   │   ├── mod.rs
│   │   └── inspire.rs
│   ├── events/
│   │   └── mod.rs
│   ├── http/
│   │   ├── mod.rs
│   │   ├── handlers/
│   │   │   ├── mod.rs
│   │   │   └── welcome.rs
│   │   └── middleware/
│   │       ├── mod.rs
│   │       └── handle_inertia_requests.rs
│   ├── listeners/
│   │   └── mod.rs
│   ├── models/
│   │   ├── mod.rs
│   │   └── user.rs
│   └── routes/
│       ├── mod.rs
│       ├── api.rs
│       ├── channels.rs
│       └── web.rs
├── storage/
│   ├── app/
│   ├── framework/
│   │   └── sessions/
│   └── logs/
└── tests/
    ├── api.rs
    └── welcome.rs
```

<!-- A few more paths appear as you work, and Git ignores them: Cargo's build output in `target/`, `node_modules/`, the assets Vite builds into `public/build/`, the SSR bundle in `bootstrap/ssr/`, and the `.env` file you copy from `.env.example`. -->
作業を進めると、さらにいくつかのパスが作成されますが、Git はそれらを無視します。具体的には、`target/` にある Cargo のビルド出力、`node_modules/`、Vite が `public/build/` にビルドするアセット、`bootstrap/ssr/` にある SSR バンドル、そして `.env.example` からコピーする `.env` ファイルです。

<a name="the-root-directory"></a>
<!-- ## The root directory -->
## The root directory

<!--
| Path | What it holds |
| --- | --- |
| `Cargo.toml` | Your project's name, its dependencies, and the framework's [Cargo features](database.md#drivers), such as the database driver. |
| `build.rs` | Rebuilds your application when you add a migration, because your migrations compile into the binary. |
| `.env` | Your [environment configuration](configuration.md#environment-configuration), such as your database URL and encryption key. |
| `package.json` | Your frontend dependencies and the npm scripts, such as `npm run dev`. |
| `vite.config.ts` | Vite's configuration: its plugins, your frontend's entry point, and the formatting and lint rules that `npm run check` applies. |
| `database/migrations/` | Your [migrations](migrations.md), one Rust file per change. |
| `database/seeders/` | Your [seeders](seeding.md), which fill a database with rows. `src/lib.rs` mounts it as the `seeders` module. |
| `src/` | Your application's [Rust code](#the-src-directory). |
| `resources/` | Your [frontend's source](#the-resources-directory), such as page components and styles. |
| `public/` | Files your application serves as they are, such as `favicon.ico` and the assets in `public/build/`. A route with the same path takes precedence. |
| `storage/` | [Files your application writes](#the-storage-directory) as it runs, such as uploads and logs. |
| `bootstrap/ssr/` | The [server-side rendering](inertia.md#server-side-rendering) bundle that `npm run build:ssr` builds. |
| `tests/` | Your [tests](#the-tests-directory). |
-->
| パス | 格納内容 |
| --- | --- |
| `Cargo.toml` | プロジェクト名、依存関係、およびデータベースドライバーなどのフレームワークの[Cargo features](database.md#drivers)。 |
| `build.rs` | マイグレーションはバイナリにコンパイルされるため、マイグレーションを追加するとアプリケーションを再ビルドします。 |
| `.env` | データベースのURLや暗号化キーなどの[environment configuration](configuration.md#environment-configuration)。 |
| `package.json` | フロントエンドの依存関係と、`npm run dev` などの npm スクリプト。 |
| `vite.config.ts` | Vite の設定：プラグイン、フロントエンドのエントリーポイント、および `npm run check` が適用するフォーマットと lint のルール。 |
| `database/migrations/` | [migrations](migrations.md)。変更ごとに1つのRustファイル。 |
| `database/seeders/` | データベースに行を投入する[seeders](seeding.md)。`src/lib.rs`はこれを`seeders`モジュールとしてマウントします。 |
| `src/` | アプリケーションの[Rust code](#the-src-directory)。 |
| `resources/` | ページコンポーネントやスタイルなどの[frontend's source](#the-resources-directory)。 |
| `public/` | `favicon.ico` や `public/build/` 内のアセットなど、アプリケーションがそのまま配信するファイル。同じパスのルートが優先されます。 |
| `storage/` | アップロードやログなど、実行中の[Files your application writes](#the-storage-directory)。 |
| `bootstrap/ssr/` | `npm run build:ssr` がビルドする [server-side rendering](inertia.md#server-side-rendering) バンドル。 |
| `tests/` | あなたの[tests](#the-tests-directory)。 |

<!-- You may rename your project in the `[package]` section of `Cargo.toml`, but keep the `[lib]` name `app`. Laravel looks in the `app` crate for your commands, listeners, and the other functions you mark with attributes such as `#[command]`, and `#[laravel::test]` calls `app::testing::create` to build each test's application. Your tests import your code by that name too, as in `use app::models::User`. -->
`Cargo.toml` の `[package]` セクションでプロジェクト名を変更できますが、`[lib]` の名前は `app` のままにしてください。Laravel は `app` クレート内で、コマンド、リスナー、および `#[command]` などの属性を付けたその他の関数を探します。また、`#[laravel::test]` は `app::testing::create` を呼び出して、各テストのアプリケーションを構築します。テストでも、`use app::models::User` のように、その名前でコードをインポートします。

<a name="the-resources-directory"></a>
<!-- ### The `resources` directory -->
### The `resources` directory

<!-- The `resources` directory holds your frontend's source, which Vite builds into `public/build/`: -->
`resources` ディレクトリにはフロントエンドのソースが格納されており、Vite がこれを `public/build/` にビルドします。

<!--
| Path | What it holds |
| --- | --- |
| `resources/js/app.tsx` | Your frontend's entry point, which starts Inertia. |
| `resources/js/pages/` | Your page components. A handler renders one by name, so `inertia::render("Welcome", ...)` renders `Welcome.tsx`. `Error.tsx` renders your application's [error pages](inertia.md#error-pages). |
| `resources/views/app.html` | The [root view](inertia.md#the-root-view), the HTML document that every page renders in. Your other [views](views.md) live in `resources/views` too. |
| `resources/css/app.css` | Your styles, which import Tailwind. |
| `resources/images/` | Images your pages import. Vite bundles them with your other assets. |
-->
| パス | 格納される内容 |
| --- | --- |
| `resources/js/app.tsx` | Inertia を起動するフロントエンドのエントリーポイント。 |
| `resources/js/pages/` | ページコンポーネント。ハンドラーは名前を指定してコンポーネントをレンダリングするため、`inertia::render("Welcome", ...)` は `Welcome.tsx` をレンダリングします。`Error.tsx` はアプリケーションの [error pages](inertia.md#error-pages) をレンダリングします。 |
| `resources/views/app.html` | すべてのページがその中にレンダリングされる HTML ドキュメント、[root view](inertia.md#the-root-view)。その他の [views](views.md) も `resources/views` にあります。 |
| `resources/css/app.css` | Tailwind をインポートするスタイル。 |
| `resources/images/` | ページがインポートする画像。Vite が他のアセットとともにバンドルします。 |

<a name="the-storage-directory"></a>
<!-- ### The `storage` directory -->
### The `storage` directory

<!-- The `storage` directory holds the files your application writes, and Git ignores what's inside. `storage/app/` is for files your application keeps, such as uploads or a SQLite database. The `public` [disk](filesystem.md) stores its files in `storage/app/public`, and Laravel [serves them](filesystem.md#the-public-disk) at `/storage`, so a user can download an avatar stored at `avatars/1.png` from `/storage/avatars/1.png`. The `local` disk keeps private files in `storage/app/private`. -->
`storage`ディレクトリにはアプリケーションが書き込むファイルが保存され、その内容はGitに無視されます。`storage/app/`は、アップロードされたファイルやSQLiteデータベースなど、アプリケーションが保持するファイルの保存先です。`public`[disk](filesystem.md)はファイルを`storage/app/public`に保存し、Laravelは`/storage`で[serves them](filesystem.md#the-public-disk)ため、ユーザーは`avatars/1.png`に保存されたアバターを`/storage/avatars/1.png`からダウンロードできます。`local`ディスクは非公開ファイルを`storage/app/private`に保存します。

<!-- `storage/framework/sessions/` holds session files when `SESSION_DRIVER` is `file`, and `storage/logs/` holds log files when you use the `daily` [log channel](logging.md#channels). By default, sessions live in an encrypted cookie and logs go to standard error, so both directories stay empty until you change those settings. -->
`SESSION_DRIVER`が`file`の場合、`storage/framework/sessions/`にはセッションファイルが保存され、`daily`[log channel](logging.md#channels)を使用する場合、`storage/logs/`にはログファイルが保存されます。デフォルトでは、セッションは暗号化されたCookieに保存され、ログは標準エラー出力に送られるため、これらの設定を変更するまで両方のディレクトリは空のままです。

<a name="the-tests-directory"></a>
<!-- ### The `tests` directory -->
### The `tests` directory

<!-- The `tests` directory holds your [tests](testing.md). Cargo compiles each file in it as a separate crate that depends on your application, so a test sees only the modules `src/lib.rs` declares `pub`. The skeleton's `welcome.rs` tests the welcome page, and `api.rs` tests the `/api/users` route. Run them with `cargo test`. The skeleton's tests need PostgreSQL, as [Refreshing the database](testing.md#refreshing-the-database) explains. -->
`tests`ディレクトリには[tests](testing.md)が保存されます。Cargoは、その中の各ファイルをアプリケーションに依存する個別のクレートとしてコンパイルするため、テストから参照できるのは、`src/lib.rs`が`pub`として宣言するモジュールだけです。スケルトンの`welcome.rs`はウェルカムページをテストし、`api.rs`は`/api/users`ルートをテストします。`cargo test`で実行してください。[Refreshing the database](testing.md#refreshing-the-database)で説明されているとおり、スケルトンのテストにはPostgreSQLが必要です。

<a name="the-src-directory"></a>
<!-- ## The `src` directory -->
## The `src` directory

<!-- Most of your code lives in `src`, with a module for each kind of code, such as `routes` for your route files and `models` for your models. -->
コードの大部分は`src`に配置され、ルートファイル用の`routes`やモデル用の`models`など、コードの種類ごとにモジュールが用意されています。

<a name="configuring-your-application"></a>
<!-- ### Configuring your application -->
### Configuring your application

<!-- `src/app.rs` configures your application. Its `configure` function registers your migrations, your packages' [service providers](providers.md), your [authentication](authentication.md) guard, your route files, and your [middleware](middleware.md). You'll come back to it whenever you register something new. -->
`src/app.rs`はアプリケーションを設定します。その`configure`関数は、マイグレーション、パッケージの[service providers](providers.md)、[authentication](authentication.md)ガード、ルートファイル、[middleware](middleware.md)を登録します。新しいものを登録するたびに、この関数に戻ることになります。

<!-- `src/main.rs` runs that configuration. With no arguments, it serves your application, and with a command name, such as `cargo run -- migrate`, it runs that [console command](console.md). -->
`src/main.rs`はその設定を実行します。引数がない場合はアプリケーションを配信し、`cargo run -- migrate`のようにコマンド名を指定した場合は、その[console command](console.md)を実行します。

<!-- `src/testing.rs` starts from the same `configure` function, so your tests run the application you ship. It adds `for_testing`, which isolates your tests from `.env`, and `refresh_database`, which gives each test its own database. `#[laravel::test]` calls its `create` function, so add test-only settings there, as [Configuring your tests](testing.md#configuring-your-tests) describes. -->
`src/testing.rs`は同じ`configure`関数から開始するため、テストでは実際に出荷するアプリケーションが実行されます。ここでは、テストを`.env`から分離する`for_testing`と、各テストに専用のデータベースを提供する`refresh_database`が追加されます。`#[laravel::test]`はその`create`関数を呼び出すため、[Configuring your tests](testing.md#configuring-your-tests)で説明されているとおり、テスト専用の設定はそこに追加してください。

<!-- `src/lib.rs` declares your application's modules, as [Adding your own modules](#adding-your-own-modules) describes. -->
[Adding your own modules](#adding-your-own-modules)で説明されているとおり、`src/lib.rs`はアプリケーションのモジュールを宣言します。

<a name="routes-handlers-and-middleware"></a>
<!-- ### Routes, handlers, and middleware -->
### Routes, handlers, and middleware

<!-- The `src/routes` directory holds your route files. Most routes belong in `web.rs`, whose routes run with sessions, encrypted cookies, [CSRF protection](csrf.md), and Inertia. Routes in `api.rs` are stateless, and Laravel prefixes their URIs with `/api`, so the skeleton's `/users` route responds at `/api/users`. `channels.rs` decides who may subscribe to your private and presence [broadcast channels](broadcasting.md). [Routing](routing.md#the-default-route-files) covers the route files in detail. -->
`src/routes` ディレクトリにはルートファイルを格納します。ほとんどのルートは `web.rs` に配置します。そこにあるルートは、セッション、暗号化された Cookie、[CSRF protection](csrf.md)、Inertia を使用して実行されます。`api.rs` のルートはステートレスで、Laravel がその URI に `/api` を付けるため、スケルトンの `/users` ルートは `/api/users` で応答します。`channels.rs` は、プライベートおよびプレゼンスの [broadcast channels](broadcasting.md) を誰が購読できるかを決定します。[Routing](routing.md#the-default-route-files) では、ルートファイルについて詳しく説明しています。

<!-- Routes point at [handlers](handlers.md), the async functions in `src/http/handlers` that turn a request into a response. Give each resource its own module, such as `handlers::posts` for the routes that list, show, and store posts. `src/http/middleware` holds your [middleware](middleware.md), including `HandleInertiaRequests`, which [shares data](inertia.md#shared-data) with every page, and an example `#[middleware]` function you may replace. -->
ルートは [handlers](handlers.md) を指します。これは、`src/http/handlers` 内にある、リクエストをレスポンスに変換する非同期関数です。投稿の一覧表示、詳細表示、保存を行うルートには `handlers::posts` を使うなど、リソースごとに専用のモジュールを用意してください。`src/http/middleware` には [middleware](middleware.md) を格納します。これには、すべてのページと [shares data](inertia.md#shared-data) する `HandleInertiaRequests` と、置き換え可能な `#[middleware]` 関数の例が含まれます。

<a name="models"></a>
<!-- ### Models -->
### Models

<!-- The `src/models` directory holds your [models](models.md), one struct per database table. The skeleton's `User` model reads and writes the `users` table that its first migration creates, and [authentication](authentication.md) logs users in with it. -->
`src/models` ディレクトリには、データベースのテーブルごとに1つの構造体として [models](models.md) を格納します。スケルトンの `User` モデルは、最初のマイグレーションで作成される `users` テーブルの読み書きを行い、[authentication](authentication.md) はこのモデルを使ってユーザーをログインさせます。

<a name="config-files"></a>
<!-- ### Config files -->
### Config files

<!-- The `src/config` directory holds your [config files](configuration.md#config-files), such as `database.rs` for your database connections and `cache.rs` for your cache stores. Most of them start from your `.env` values and add what environment variables can't express, such as a named database connection. `services.rs` holds [config sections](configuration.md#your-own-config-sections) for third-party credentials, such as your Resend API key, and it's where you add sections for your own services. -->
`src/config` ディレクトリには [config files](configuration.md#config-files) を格納します。たとえば、データベース接続用の `database.rs` やキャッシュストア用の `cache.rs` です。そのほとんどは `.env` の値を基にし、名前付きのデータベース接続など、環境変数では表現できない設定を追加します。`services.rs` には、Resend API キーなどのサードパーティの認証情報用の [config sections](configuration.md#your-own-config-sections) を格納します。独自のサービス用のセクションを追加する場所もここです。

<a name="console-commands-and-the-schedule"></a>
<!-- ### Console commands and the schedule -->
### Console commands and the schedule

<!-- The `src/console` directory holds your [console commands](console.md#writing-commands). The skeleton's `inspire` command, in `inspire.rs`, prints an inspiring quote when you run `cargo run -- inspire`. `src/console/mod.rs` declares each command's file and holds your [schedule](scheduling.md), which runs `inspire` every hour. -->
`src/console` ディレクトリには [console commands](console.md#writing-commands) を格納します。`inspire.rs` にあるスケルトンの `inspire` コマンドは、`cargo run -- inspire` を実行すると、心を奮い立たせる名言を表示します。`src/console/mod.rs` は各コマンドのファイルを宣言し、`inspire` を毎時実行する [schedule](scheduling.md) を格納します。

<a name="events-and-listeners"></a>
<!-- ### Events and listeners -->
### Events and listeners

<!-- The `src/events` directory holds your [events](events.md), the structs that describe something your application did, such as `UserRegistered`. The `src/listeners` directory holds the `#[listener]` functions that respond to them. For example, a `send_welcome_email` listener might email each new user. The skeleton has one of each, `ExampleEvent` and `handle_example`, to show their shape. -->
`src/events` ディレクトリには [events](events.md) を格納します。これは、`UserRegistered` など、アプリケーションが行ったことを表す構造体です。`src/listeners` ディレクトリには、それらに応答する `#[listener]` 関数を格納します。たとえば、`send_welcome_email` リスナーで新規ユーザーそれぞれにメールを送信できます。スケルトンには、それぞれの形を示すために、`ExampleEvent` と `handle_example` が1つずつ用意されています。

<a name="adding-your-own-modules"></a>
<!-- ### Adding your own modules -->
### Adding your own modules

<!-- As your application grows, you'll write code the skeleton has no module for yet. Give each kind its own module. These are the usual ones: -->
アプリケーションが成長するにつれて、スケルトンにまだモジュールが用意されていないコードを書くようになります。種類ごとに専用のモジュールを用意してください。一般的なものは次のとおりです。

<!--
| Module | What it holds |
| --- | --- |
| `src/jobs/` | Your [queued jobs](queues.md#creating-jobs). |
| `src/mail/` | Your [mailables](mail.md#writing-mailables). |
| `src/notifications.rs` | Your [notifications](notifications.md#writing-notifications). |
| `src/policies/` | Your [authorization policies](authorization.md#writing-policies). |
| `src/services/` | Your [service functions](container.md#service-functions) and the services they build. |
| `src/features.rs` | Your [feature flags](feature-flags.md#defining-features). |
-->
| モジュール | 格納するもの |
| --- | --- |
| `src/jobs/` | あなたの[queued jobs](queues.md#creating-jobs)。 |
| `src/mail/` | あなたの[mailables](mail.md#writing-mailables)。 |
| `src/notifications.rs` | あなたの[notifications](notifications.md#writing-notifications)。 |
| `src/policies/` | 独自の[authorization policies](authorization.md#writing-policies)。 |
| `src/services/` | 独自の[service functions](container.md#service-functions)と、それらが構築するサービス。 |
| `src/features.rs` | あなたの[feature flags](feature-flags.md#defining-features)。 |

<!-- Declare each new module in `src/lib.rs`, and declare its files in the module's `mod.rs`. This `jobs` module holds a `SendWelcomeEmail` job in `src/jobs/send_welcome_email.rs`: -->
新しいモジュールはそれぞれ `src/lib.rs` で宣言し、そのファイルはモジュールの `mod.rs` で宣言します。この `jobs` モジュールには、`src/jobs/send_welcome_email.rs` に `SendWelcomeEmail` ジョブが含まれています。

```rust
// src/lib.rs
pub mod jobs;
```

```rust
// src/jobs/mod.rs
mod send_welcome_email;

pub use send_welcome_email::SendWelcomeEmail;
```

<!-- Declare a module `pub` when your tests need its items, such as a job your test checks was dispatched. The skeleton keeps `console` private, because tests run commands by name. -->
ディスパッチされたことをテストで確認するジョブなど、テストでモジュール内の項目を使用する必要がある場合は、そのモジュールを `pub` として宣言します。テストではコマンドを名前で実行するため、スケルトンでは `console` を非公開にしています。

<!-- Laravel finds your commands, schedule, listeners, jobs, service functions, feature flags, and config sections by their attributes, so you don't register them in `src/app.rs`. Rust compiles only the modules you declare, though. If you forget a `mod` line, Rust skips the file without a warning, and nothing in it runs. -->
Laravel はコマンド、スケジュール、リスナー、ジョブ、サービス関数、機能フラグ、設定セクションを属性によって検出するため、これらを `src/app.rs` に登録する必要はありません。ただし、Rust がコンパイルするのは宣言されたモジュールだけです。`mod` の行を忘れると、Rust は警告なしでそのファイルをスキップし、ファイル内のコードは何も実行されません。
