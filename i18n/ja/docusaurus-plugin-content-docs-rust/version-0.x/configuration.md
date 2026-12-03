<!-- # Configuration -->
# Configuration

- [Introduction](#introduction)
- [Environment configuration](#environment-configuration)
    - [Determining the current environment](#determining-the-current-environment)
- [Configuration files](#config-files)
    - [Reading environment variables](#reading-environment-variables)
    - [Accessing configuration values](#accessing-configuration-values)
- [Your own configuration sections](#your-own-config-sections)
- [Debug mode](#debug-mode)
- [The base path](#the-base-path)
- [Configuration in tests](#configuration-in-tests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Your application needs settings that differ between your machine and your servers, such as your database credentials, your mail server, and the keys for the services you call. Laravel reads most of these settings from environment variables, so you rarely need to write any configuration code. -->
アプリケーションには、データベースの認証情報、メールサーバー、呼び出すサービスのキーなど、手元のマシンとサーバーで異なる設定が必要です。Laravel はその大半を環境変数から読み取るため、設定コードを書く必要はほとんどありません。

<!-- When a setting needs more than a variable, such as a second database connection, you update one of the configuration files in `src/config/`, or add one of your own. Every setting is a typed field, so a misspelled setting is a compile error instead of a silent mistake. -->
二つ目のデータベース接続など、変数だけでは足りない設定は、`src/config/` の設定ファイルを更新するか、独自のファイルを追加します。すべての設定は型を持つフィールドなので、設定名のタイプミスは見過ごされずコンパイルエラーになります。

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- It's often helpful to have different settings depending on where your application runs. For example, you may use the memory cache on your machine and Redis in production. -->
アプリケーションの実行場所に応じて設定を変えると便利です。たとえば、手元のマシンではメモリキャッシュを使い、本番では Redis を使えます。

<!-- Laravel reads your environment variables from your application's `.env` file. A fresh application includes a `.env.example` file with the most common variables, and the installer copies it to `.env` for you. If you work with a team, keep `.env.example` up to date with placeholder values, so everyone can see which variables the application needs. -->
Laravel はアプリケーションの `.env` ファイルから環境変数を読み取ります。新しいアプリケーションには一般的な変数を記した `.env.example` が含まれ、インストーラーがこれを `.env` にコピーします。チームで開発する場合は、プレースホルダー値を使って `.env.example` を最新に保ち、必要な変数を全員が確認できるようにしてください。

<!-- Variables set by your server or process manager take precedence over `.env`, so in production you may set them there instead. -->
サーバーやプロセスマネージャーが設定した変数は `.env` より優先されるため、本番ではそちらで設定することもできます。

> [!WARNING]
> `.env` ファイルには暗号化キーやデータベースのパスワードなどの機密情報が含まれるため、ソース管理にコミットしないでください。

<!-- Wrap a value that contains spaces in double quotes. A value may refer to another variable as `${NAME}`. If a value contains a `$`, such as a password, place it in single quotes to keep it as written: -->
空白を含む値は二重引用符で囲みます。値から `${NAME}` でほかの変数を参照できます。パスワードなど `$` を含む値は、記述どおりに保持するため単一引用符で囲んでください。

```ini
APP_NAME="My Application"
MAIL_FROM_NAME="${APP_NAME} Support"
DATABASE_URL='postgres://app:s3cr$t@127.0.0.1/app'
```

<a name="determining-the-current-environment"></a>
<!-- ### Determining the current environment -->
### Determining the current environment

<!-- The `APP_ENV` variable names the environment your application runs in. Set it to `local` on your machine and `production` on your servers. When `APP_ENV` isn't set, your application runs as `production`. -->
`APP_ENV` 変数はアプリケーションの実行環境の名前を指定します。手元のマシンでは `local`、サーバーでは `production` に設定します。`APP_ENV` が未設定の場合は `production` として実行されます。

<!-- Laravel is more careful in production. For example: -->
Laravel は本番環境でより慎重に動作します。たとえば、次のような動作があります。

<!--
- Commands that can destroy data, such as [`migrate`](migrations.md#running-migrations-in-production), ask you to confirm before they run.
- Laravel [only answers requests](middleware.md#trusting-hosts) for the host in your `APP_URL` and its subdomains.
-->
- [`migrate`](migrations.md#running-migrations-in-production) などデータを破壊する可能性があるコマンドは、実行前に確認を求めます。
- Laravel は `APP_URL` のホストとそのサブドメインへのリクエストにのみ応答します（[only answers requests](middleware.md#trusting-hosts)）。

<!-- You may also [run scheduled tasks](scheduling.md#additional-constraints) only in certain environments. Your tests always run in the `testing` environment. -->
特定の環境でのみスケジュールタスクを実行することもできます（[run scheduled tasks](scheduling.md#additional-constraints)）。テストは常に `testing` 環境で実行されます。

<!-- You may check the environment anywhere in your application, such as in a handler: -->
ハンドラーなど、アプリケーションのどこからでも環境を確認できます。

```rust
use laravel::config::app::Environment;

let environment = &laravel::config().app.env;

if environment.is_local() {
    // The environment is local...
}

if matches!(environment, Environment::Local | Environment::Staging) {
    // The environment is either local or staging...
}
```

<a name="config-files"></a>
<!-- ## Configuration files -->
## Configuration files

<!-- Environment variables cover most settings, but some need code, such as an extra cache store or a second database connection. For those, write a configuration file in `src/config/`. Your application already includes configuration files for the database and CORS, so you may edit those too. -->
大半の設定は環境変数で対応できますが、追加のキャッシュストアや二つ目のデータベース接続など、コードが必要なものもあります。その場合は `src/config/` に設定ファイルを作成します。データベースと CORS の設定ファイルはすでに含まれているので、それらを編集することもできます。

<!-- A configuration file is a function marked `#[config::section]` that receives the environment and returns one of the framework's sections. For example, to add a second database connection for a reporting database in `src/config/database.rs`, start from `Database::from_env(env)` and register the extra connection: -->
設定ファイルは、環境を受け取ってフレームワークの設定セクションを一つ返す、`#[config::section]` を付けた関数です。たとえば `src/config/database.rs` にレポート用データベースの二つ目の接続を追加するには、`Database::from_env(env)` から始めて追加の接続を登録します。

```rust
// src/config/database.rs
use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);

    database.add_connection(
        "reporting",
        ConnectionConfig::new(env.get("REPORTING_DATABASE_URL").unwrap_or_default()),
    );

    database
}
```

<!-- `Database::from_env` reads your default connection from `DB_CONNECTION`, `DATABASE_URL`, and `DB_MAX_CONNECTIONS`. The [database guide](database.md#configuration) covers connections in detail. -->
`Database::from_env` は `DB_CONNECTION`、`DATABASE_URL`、`DB_MAX_CONNECTIONS` からデフォルトの接続を読み取ります。接続の詳細は [database guide](database.md#configuration) で説明しています。

<!-- When you create a new configuration file, such as `src/config/cache.rs`, add a `mod` line for it to `src/config/mod.rs`: -->
`src/config/cache.rs` などの新しい設定ファイルを作ったら、対応する `mod` 行を `src/config/mod.rs` に追加します。

```rust
// src/config/mod.rs
mod cache;
```

<a name="reading-environment-variables"></a>
<!-- ### Reading environment variables -->
### Reading environment variables

<!-- A configuration file reads variables through its `Env` argument. The `get` method converts a variable into the type you ask for, such as a number, a `bool`, or a `Driver`. It returns `None` when the variable isn't set, so you may follow it with a default: -->
設定ファイルは `Env` 引数を通じて変数を読み取ります。`get` メソッドは、変数を数値、`bool`、`Driver` など指定した型に変換します。未設定なら `None` を返すため、デフォルト値を続けて指定できます。

```rust
let lifetime: u64 = env.get("SESSION_LIFETIME").unwrap_or(120);
let domain: Option<String> = env.get("SESSION_DOMAIN");
```

<a name="required-variables"></a>
<!-- Read a variable your application can't run without, such as an API key, with `require` instead: -->
API キーなど、アプリケーションの実行に不可欠な変数は `require` で読み取ります。

```rust
let stripe_key: String = env.require("STRIPE_KEY");
```

<!-- When a required variable is missing, or a variable has a value that doesn't make sense, such as `APP_DEBUG=maybe`, your application refuses to start and lists every problem: -->
必須の変数がない場合や、`APP_DEBUG=maybe` のように値が不適切な場合、アプリケーションは起動せず、すべての問題を一覧表示します。

```text
the environment is invalid:
  - `APP_DEBUG` is set to `maybe`, which is invalid: provided string was not `true` or `false`
  - `STRIPE_KEY` is required, but isn't set
```

<a name="accessing-configuration-values"></a>
<!-- ### Accessing configuration values -->
### Accessing configuration values

<!-- You may read your configuration anywhere in your application, such as in a handler, middleware, or a console command, by calling `laravel::config()`. Each part of the framework has its own section, such as `app`, `session`, or `mail`, and each setting is a field on it: -->
`laravel::config()` を呼び出すと、ハンドラー、ミドルウェア、コンソールコマンドなど、どこからでも設定を読み取れます。フレームワークの各部分には `app`、`session`、`mail` などのセクションがあり、設定値はそのフィールドになっています。

```rust
use laravel::prelude::*;

pub async fn show() -> String {
    let config = laravel::config();

    format!("Welcome to {}", config.app.name)
}
```

<!-- Settings you add for your own application, such as your Stripe keys, live in [sections of your own](#your-own-config-sections). You read those by their type, as `Section<Stripe>` in a handler or `laravel::config().section::<Stripe>()` elsewhere. The framework's sections work this way too, so `Section<App>` gives a handler the `app` section. -->
Stripe キーなど独自の設定は、自分で定義したセクション（[sections of your own](#your-own-config-sections)）に置きます。ハンドラーでは `Section<Stripe>`、そのほかでは `laravel::config().section::<Stripe>()` のように型を指定して読み取ります。フレームワークのセクションも同様なので、`Section<App>` はハンドラーに `app` セクションを渡します。

<!-- [Service providers](packages.md#service-providers), which packages use to plug into your application, are the exception. They run while your application is starting up, before `laravel::config()` is available, so they read configuration from the `app` they receive instead. The configuration is complete by then, so a provider may use it to decide what to register, such as a route you only want on your machine: -->
パッケージがアプリケーションへ機能を組み込むための [Service providers](packages.md#service-providers) は例外です。起動中、`laravel::config()` が利用可能になる前に実行されるため、受け取った `app` から設定を読みます。その時点で設定は完成しており、手元のマシンだけで使うルートなど、登録内容の判断に利用できます。

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

pub struct MailPreviewServiceProvider;

impl ServiceProvider for MailPreviewServiceProvider {
    fn register(&self, app: &mut Registrar) {
        if app.config().app.env.is_local() {
            app.routing().web(|route| {
                route.get("/mail-preview", mail_preview::show);
            });
        }
    }
}
```

<a name="your-own-config-sections"></a>
<!-- ## Your own configuration sections -->
## Your own configuration sections

<!-- When your application calls a third-party service such as Stripe, it needs the service's key, and perhaps settings of its own, such as how long to wait for a response. Give those settings a section of your own: a struct that derives `Section`, with each field naming the environment variable it reads. -->
Stripe などの外部サービスを呼び出す場合、サービスのキーと、応答を待つ時間などの独自設定が必要です。`Section` を derive する構造体を用意し、各フィールドに読み取る環境変数名を指定して、専用のセクションを作成します。

<!-- Your application's `src/config/services.rs` starts with a section for Sentry, as an example of how to define one. It's a convenient home for the credentials of the services your application calls, but you don't have to use it. To add Stripe, add a section next to Sentry's: -->
アプリケーションの `src/config/services.rs` には、定義例として Sentry のセクションが用意されています。呼び出すサービスの認証情報を置くのに便利ですが、利用は必須ではありません。Stripe を追加するには、Sentry の隣にセクションを追加します。

```rust
// src/config/services.rs
use laravel::config::Section;
use laravel::time::ExactDuration;

#[derive(Clone, Section)]
pub struct Stripe {
    /// Stripe's secret key.
    #[env("STRIPE_KEY", required)]
    pub key: String,

    /// The account to send payouts to, if any.
    #[env("STRIPE_ACCOUNT")]
    pub account: Option<String>,

    /// How long to wait for Stripe before giving up.
    #[env("STRIPE_TIMEOUT", seconds, default = 10)]
    pub timeout: ExactDuration,
}
```

<!-- You don't need to register the section. Laravel reads it from the environment when your application starts, and since `STRIPE_KEY` is [required](#required-variables), your application won't start without it. -->
セクションを登録する必要はありません。Laravel は起動時に環境から読み取ります。`STRIPE_KEY` は必須（[required](#required-variables)）なので、この値がなければアプリケーションは起動しません。

<!-- The `timeout` field shows how a section reads a length of time. Environment variables hold plain text, so `seconds` says that `STRIPE_TIMEOUT=30` means 30 seconds. Without the variable, the timeout is 10 seconds, from `default = 10`. Either way, the field holds an [`ExactDuration`](time.md#lengths-of-time) that you may pass straight to the [HTTP client](http-client.md), as the handler below does. -->
`timeout` フィールドは時間の長さを読み取る方法を示します。環境変数はプレーンテキストなので、`seconds` により `STRIPE_TIMEOUT=30` が 30 秒を意味します。変数がなければ `default = 10` により 10 秒です。どちらの場合も、フィールドには下記のハンドラーのように [HTTP client](http-client.md) へ直接渡せる [`ExactDuration`](time.md#lengths-of-time) が入ります。

<!-- Each field's `#[env(..)]` takes the variable's name, followed by any of these options: -->
各フィールドの `#[env(..)]` には、変数名の後に次のオプションを指定できます。

| オプション | 意味 | 例 |
| --- | --- | --- |
| `required` | 変数がなければアプリケーションは起動しない | `#[env("STRIPE_KEY", required)]` |
| `default = ..` | 変数が未設定の場合に使用する値 | `#[env("STRIPE_REGION", default = "us")]` は `"us"` を返す |
| `seconds`, `minutes` | 変数を秒または分の整数値として扱う | `#[env("STRIPE_TIMEOUT", seconds)]` は `STRIPE_TIMEOUT=30` を 30 秒として読む |
| `separator = ","` | `Vec<String>` フィールド用の、区切り文字で分割するリスト | `#[env("ADMIN_ROLES", separator = ",")]` は `ADMIN_ROLES=admin,editor` を `["admin", "editor"]` として読む |

<!-- To use your section in a handler, accept it as a `Section` argument: -->
ハンドラーでセクションを使用するには、`Section` 引数として受け取ります。

```rust
use laravel::config::Section;
use laravel::http::client;
use laravel::prelude::*;

use crate::config::services::Stripe;

pub async fn store(stripe: Section<Stripe>) -> laravel::Result<Redirect> {
    client::post("https://api.stripe.com/v1/payment_intents")
        .token(&stripe.key)
        .timeout(stripe.timeout)
        .form([("amount", "2000"), ("currency", "usd")])
        .await?;

    Ok(Redirect::back())
}
```

<!-- Elsewhere, such as in a job or a console command, read it from the configuration with `section`: -->
ジョブやコンソールコマンドなどの場所では、`section` を使って設定から読み取ります。

```rust
let key = &laravel::config().section::<Stripe>().key;
```

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- `APP_DEBUG` controls how much the user sees when something goes wrong. With debug mode on, server errors render a detailed page with the error, its causes, the route, and the request. Debug mode also picks up changes to your views without a restart. Your application's `.env.example` turns debug mode on for local development. -->
`APP_DEBUG` は問題発生時にユーザーへ見せる情報量を制御します。デバッグモードでは、サーバーエラー時にエラー、原因、ルート、リクエストを含む詳細ページを表示します。ビューの変更も再起動せずに反映されます。アプリケーションの `.env.example` はローカル開発向けにデバッグモードを有効にしています。

> [!WARNING]
> 本番環境では必ず `APP_DEBUG` を `false` に設定してください。デバッグページはアプリケーションの機密情報をユーザーに見せる可能性があります。

<a name="the-base-path"></a>
<!-- ## The base path -->
## The base path

<!-- Your application keeps its files in the `public`, `storage`, and `resources` directories. To build a path to one of them, use the `app` section's helpers: -->
アプリケーションのファイルは `public`、`storage`、`resources` ディレクトリに保存されます。これらへのパスを組み立てるには、`app` セクションのヘルパーを使用します。

```rust
let app = &laravel::config().app;

let invoice = app.storage_path("app/invoices/1234.pdf");
let logo = app.public_path("images/logo.svg");
```

<!-- Laravel looks for these directories in the directory your application starts from. If a process manager starts your application from somewhere else, set `APP_BASE_PATH` in the process manager's environment: -->
Laravel はアプリケーションの起動ディレクトリ内でこれらのディレクトリを探します。プロセスマネージャーが別の場所から起動する場合は、その環境に `APP_BASE_PATH` を設定してください。

```ini
APP_BASE_PATH=/srv/my-app
```

<!-- Setting `APP_BASE_PATH` in `.env` doesn't work, because Laravel reads `.env` from the directory your application starts from. You may instead start your application from its own directory, such as with systemd's `WorkingDirectory=` or a container's `WORKDIR`. -->
Laravel は起動ディレクトリから `.env` を読むため、`.env` 内の `APP_BASE_PATH` 設定は機能しません。代わりに systemd の `WorkingDirectory=` やコンテナーの `WORKDIR` を使い、アプリケーション自身のディレクトリから起動できます。

<a name="configuration-in-tests"></a>
<!-- ## Configuration in tests -->
## Configuration in tests

<!-- Each test gets a configuration of its own, so changing a setting in one test never affects another. Tests read your `.env` file (or `.env.testing` when present) and apply the overrides in `src/testing.rs`. The [testing guide](testing.md#configuring-your-tests) lists the overrides new applications start with. -->
各テストは独自の設定を持つため、一つのテストで設定を変更してもほかのテストには影響しません。テストは `.env`（存在すれば `.env.testing`）を読み、`src/testing.rs` の上書きを適用します。新しいアプリケーションの初期上書き設定は [testing guide](testing.md#configuring-your-tests) に記載されています。

<!-- To change a variable for one test, write a function in your test file that builds the application with `with_env`, then name it in the test's attribute: -->
一つのテストの変数を変更するには、テストファイルに `with_env` でアプリケーションを構築する関数を書き、テストの属性にその名前を指定します。

```rust
use laravel::testing::prelude::*;

fn short_sessions() -> Application {
    app::testing::configure().with_env("SESSION_LIFETIME", "5").create()
}

#[laravel::test(app = short_sessions)]
async fn sessions_expire_after_five_minutes(app: Application) {
    assert_eq!(app.config().session.lifetime, 5.minutes());
}
```

<!-- `with_env` changes only the variable you name. Every other setting keeps its value from `.env` and `src/testing.rs`. -->
`with_env` は指定した変数だけを変更します。そのほかの設定は `.env` と `src/testing.rs` の値を保ちます。
