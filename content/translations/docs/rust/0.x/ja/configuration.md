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
アプリケーションには、データベースの認証情報、メールサーバー、呼び出すサービスのキーなど、手元のマシンとサーバーで異なる設定が必要です。Laravel はこれらの設定のほとんどを環境変数から読み込むため、設定用のコードを書く必要はほとんどありません。

<!-- When a setting needs more than a variable, like a second database connection, you update one of the configuration files in `src/config/`, or add one of your own. Every setting is a typed field, so a misspelled setting is a compile error instead of a silent mistake. -->
2 つ目のデータベース接続など、変数だけでは足りない設定が必要な場合は、`src/config/` にある設定ファイルのいずれかを更新するか、独自の設定ファイルを追加します。すべての設定は型付きのフィールドなので、設定名のスペルを間違えると、気づかれないままのミスではなくコンパイルエラーになります。

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- It's often helpful to have different settings depending on where your application runs. For example, you may use the memory cache on your machine and Redis in production. -->
アプリケーションの実行場所に応じて設定を変えると便利です。たとえば、手元のマシンではメモリキャッシュを使い、本番では Redis を使えます。

<!-- Laravel reads your environment variables from your application's `.env` file. A fresh application includes a `.env.example` file with the most common variables, and the installer copies it to `.env` for you. If you work with a team, keep `.env.example` up to date with placeholder values, so everyone can see which variables the application needs. -->
Laravel はアプリケーションの `.env` ファイルから環境変数を読み取ります。新しいアプリケーションには一般的な変数を記した `.env.example` が含まれ、インストーラーがこれを `.env` にコピーします。チームで開発する場合は、プレースホルダー値を使って `.env.example` を最新に保ち、必要な変数を全員が確認できるようにしてください。

<!-- Variables set by your server or process manager take precedence over `.env`, so in production you may set them there instead. -->
サーバーやプロセスマネージャーで設定された変数は `.env` よりも優先されるため、本番環境ではそちらで設定することもできます。

<!--
> [!WARNING]
> Your `.env` file holds secrets like your encryption key and database password, so don't commit it to source control.
-->
> [!WARNING]
> `.env` ファイルには暗号化キーやデータベースのパスワードなどの機密情報が含まれているため、ソース管理にコミットしないでください。

<!-- Wrap a value that contains spaces in double quotes. A value may refer to another variable as `${NAME}`. If a value contains a `$` (a password, for example), place it in single quotes to keep it as written: -->
スペースを含む値はダブルクォートで囲んでください。値の中では、`${NAME}` の形式で別の変数を参照できます。値に `$` が含まれている場合（パスワードなど）は、記述したとおりに保持するためにシングルクォートで囲んでください。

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
Laravel は本番環境ではより慎重に動作します。例：

<!--
- Commands that can destroy data, like [`migrate`](migrations.md#running-migrations-in-production), ask you to confirm before they run.
- Laravel [only answers requests](middleware.md#trusting-hosts) for the host in your `APP_URL` and its subdomains.
-->
- [`migrate`](migrations.md#running-migrations-in-production) など、データを破壊する可能性があるコマンドは、実行前に確認を求めます。
- Laravel は、`APP_URL` のホストとそのサブドメインに対して[only answers requests](middleware.md#trusting-hosts)。

<!-- You may also [run scheduled tasks](scheduling.md#additional-constraints) only in certain environments. Your tests always run in the `testing` environment. -->
特定の環境でのみ[run scheduled tasks](scheduling.md#additional-constraints)こともできます。テストは常に `testing` 環境で実行されます。

<!-- You may check the environment anywhere in your application, including in a handler: -->
ハンドラー内を含め、アプリケーションのどこからでも環境を確認できます:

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

<!-- Environment variables cover most settings, but some need code (for example, an extra cache store or a second database connection). For those, write a configuration file in `src/config/`. Your application already includes configuration files for the database and CORS, so you may edit those too. -->
ほとんどの設定は環境変数で指定できますが、一部の設定にはコードが必要です（たとえば、追加のキャッシュストアや2つ目のデータベース接続）。そのような設定には、`src/config/`に設定ファイルを作成してください。アプリケーションにはデータベースとCORSの設定ファイルがすでに含まれているため、それらを編集することもできます。

<!-- A configuration file is a function marked `#[config::section]` that receives the environment and returns one of the framework's sections. For example, to add a second database connection for a reporting database in `src/config/database.rs`, start from `Database::from_env(env)` and register the extra connection: -->
設定ファイルは、`#[config::section]`が付いた関数で、環境を受け取り、フレームワークのセクションのいずれかを返します。例えば、`src/config/database.rs`でレポート用データベースへの2つ目の接続を追加するには、`Database::from_env(env)`から始めて、追加の接続を登録します。

```rust
// src/config/database.rs
use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);

    database.add_connection(
        "reporting",
        ConnectionConfig::new(env.get::<String>("REPORTING_DATABASE_URL").unwrap_or_default()),
    );

    database
}
```

<!-- `Database::from_env` reads your default connection from `DB_CONNECTION`, `DATABASE_URL`, and `DB_MAX_CONNECTIONS`. The [database guide](database.md#configuration) covers connections in detail. -->
`Database::from_env`は、`DB_CONNECTION`、`DATABASE_URL`、`DB_MAX_CONNECTIONS`からデフォルトの接続を読み取ります。[database guide](database.md#configuration)では接続について詳しく説明しています。

<!-- When you create a new configuration file (like `src/config/cache.rs`), add a `mod` line for it to `src/config/mod.rs`: -->
新しい設定ファイル（`src/config/cache.rs`など）を作成したら、そのファイルに対応する`mod`行を`src/config/mod.rs`に追加してください:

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
<!-- Read a variable your application can't run without (like an API key) with `require` instead: -->
アプリケーションの実行に不可欠な変数（APIキーなど）を読み取るには、代わりに`require`を使用します:

```rust
let stripe_key: String = env.require("STRIPE_KEY");
```

<!-- When a required variable is missing, or a variable has a value that doesn't make sense (`APP_DEBUG=maybe`, for example), your application refuses to start and lists every problem: -->
必須の変数が存在しない場合や、変数に不適切な値が設定されている場合（たとえば`APP_DEBUG=maybe`）、アプリケーションは起動を拒否し、すべての問題を一覧表示します:

```text
the environment is invalid:
  - `APP_DEBUG` is set to `maybe`, which is invalid: provided string was not `true` or `false`
  - `STRIPE_KEY` is required, but isn't set
```

<a name="accessing-configuration-values"></a>
<!-- ### Accessing configuration values -->
### Accessing configuration values

<!-- You may read your configuration anywhere in your application (in a handler, middleware, or a console command) by calling `laravel::config()`. Each part of the framework has its own section (`app`, `session`, `mail`, and so on), and each setting is a field on it: -->
`laravel::config()`を呼び出すことで、アプリケーションのどこからでも（ハンドラー、ミドルウェア、コンソールコマンド内でも）設定を読み取れます。フレームワークの各部分には、それぞれ独自のセクション（`app`、`session`、`mail`など）があり、各設定はそのセクションのフィールドです:

```rust
use laravel::prelude::*;

pub async fn show() -> String {
    let config = laravel::config();

    format!("Welcome to {}", config.app.name)
}
```

<!-- Settings you add for your own application, like your Stripe keys, live in [sections of your own](#your-own-config-sections). You read those by their type, as `Section<Stripe>` in a handler or `laravel::config().section::<Stripe>()` elsewhere. The framework's sections work this way too, so `Section<App>` gives a handler the `app` section. -->
Stripeのキーなど、アプリケーション独自の設定は[sections of your own](#your-own-config-sections)に配置します。これらは型を指定して読み取ります。ハンドラーでは`Section<Stripe>`を、それ以外の場所では`laravel::config().section::<Stripe>()`を使います。フレームワークのセクションも同じように扱えるため、`Section<App>`を使うとハンドラーで`app`セクションを受け取れます。

<!-- [Service providers](packages.md#service-providers), which packages use to plug into your application, are the exception. They run while your application is starting up, before `laravel::config()` is available, so they read configuration from the `app` they receive instead. The configuration is complete by then, so a provider may use it to decide what to register, such as a route you only want on your machine: -->
パッケージがアプリケーションに組み込まれるために使う[Service providers](packages.md#service-providers)は例外です。これらはアプリケーションの起動中、`laravel::config()`が利用可能になる前に実行されるため、代わりに受け取った`app`から設定を読み取ります。その時点で設定はすべて揃っているため、プロバイダーは設定を使って登録するものを決められます。たとえば、自分のマシンでのみ有効にしたいルートなどです。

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

<!-- When your application calls a third-party service like Stripe, it needs the service's key, and perhaps settings of its own (for example, how long to wait for a response). Give those settings a section of your own: a struct that derives `Section`, with each field naming the environment variable it reads. -->
アプリケーションがStripeのようなサードパーティーのサービスを呼び出す場合、そのサービスのキーが必要です。また、独自の設定（たとえば、応答を待つ時間）が必要になることもあります。これらの設定には独自のセクションを用意します。これは`Section`を導出する構造体で、各フィールドには読み取る環境変数の名前を指定します。

<!-- Your application's `src/config/services.rs` starts with a section for Sentry, as an example of how to define one. It's a convenient home for the credentials of the services your application calls, but you don't have to use it. To add Stripe, add a section next to Sentry's: -->
アプリケーションの`src/config/services.rs`には、セクションの定義例として、最初からSentry用のセクションが用意されています。アプリケーションが呼び出すサービスの認証情報を置くのに便利な場所ですが、使う必要はありません。Stripeを追加するには、Sentryのセクションの隣にセクションを追加します:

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

<!--
| Option | Means | Example |
| --- | --- | --- |
| `required` | The application won't start without the variable | `#[env("STRIPE_KEY", required)]` |
| `default = ..` | The value to use when the variable isn't set | `#[env("STRIPE_REGION", default = "us")]` gives `"us"` |
| `seconds`, `minutes` | The variable is a whole number of seconds or minutes | `#[env("STRIPE_TIMEOUT", seconds)]` reads `STRIPE_TIMEOUT=30` as 30 seconds |
| `separator = ","` | The variable is a list, split on the separator, for a `Vec<String>` field | `#[env("ADMIN_ROLES", separator = ",")]` reads `ADMIN_ROLES=admin,editor` as `["admin", "editor"]` |
-->
| オプション | 意味 | 例 |
| --- | --- | --- |
| `required` | この変数がないとアプリケーションは起動しません | `#[env("STRIPE_KEY", required)]` |
| `default = ..` | 変数が設定されていない場合に使用する値 | `#[env("STRIPE_REGION", default = "us")]` は `"us"` になります |
| `seconds`, `minutes` | 変数は秒数または分数を表す整数 | `#[env("STRIPE_TIMEOUT", seconds)]` は `STRIPE_TIMEOUT=30` を 30 秒として読み取る |
| `separator = ","` | 変数は、`Vec<String>` フィールド用に区切り文字で分割されるリスト | `#[env("ADMIN_ROLES", separator = ",")]` は `ADMIN_ROLES=admin,editor` を `["admin", "editor"]` として読み取る |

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
        .ensure_successful()
        .await?;

    Ok(Redirect::back())
}
```

<!-- Elsewhere, like in a job or a console command, read it from the configuration with `section`: -->
ジョブやコンソールコマンドなど、ほかの場所では、`section` を使って設定から読み取ります:

```rust
let key = &laravel::config().section::<Stripe>().key;
```

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- `APP_DEBUG` controls how much the user sees when something goes wrong. With debug mode on, server errors render a detailed page with the error, its causes, the route, and the request. Debug mode also picks up changes to your views without a restart. Your application's `.env.example` turns debug mode on for local development. -->
`APP_DEBUG` は問題発生時にユーザーへ見せる情報量を制御します。デバッグモードでは、サーバーエラー時にエラー、原因、ルート、リクエストを含む詳細ページを表示します。ビューの変更も再起動せずに反映されます。アプリケーションの `.env.example` はローカル開発向けにデバッグモードを有効にしています。

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. Debug pages can show your users sensitive details about your application.
-->
> [!WARNING]
> 本番環境では、必ず `APP_DEBUG` を `false` に設定してください。デバッグページには、アプリケーションに関する機密情報がユーザーに表示される可能性があります。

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
