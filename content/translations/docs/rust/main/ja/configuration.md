<!-- # Configuration -->
# Configuration

<!--
- [Introduction](#introduction)
- [Environment configuration](#environment-configuration)
    - [Determining the current environment](#determining-the-current-environment)
- [Accessing configuration values](#accessing-configuration-values)
- [Config files](#config-files)
    - [Reading environment variables](#reading-environment-variables)
- [Your own config sections](#your-own-config-sections)
- [The built-in sections](#the-built-in-sections)
- [Debug mode](#debug-mode)
- [The base path](#the-base-path)
- [Configuration in tests](#configuration-in-tests)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Environment configuration](#environment-configuration)
    - [Determining the current environment](#determining-the-current-environment)
- [Accessing configuration values](#accessing-configuration-values)
- [Config files](#config-files)
    - [Reading environment variables](#reading-environment-variables)
- [Your own config sections](#your-own-config-sections)
- [The built-in sections](#the-built-in-sections)
- [Debug mode](#debug-mode)
- [The base path](#the-base-path)
- [Configuration in tests](#configuration-in-tests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel keeps all of your application's configuration in one typed value, `laravel::config::Config`. It has a section for each part of the framework, such as `app`, `session`, `cache`, and `database`, and room for sections of your own, such as the keys for the services your application calls. Every setting is a field, so a misspelled setting doesn't compile. -->
Laravelは、アプリケーションのすべての設定を、型付きの単一の値である`laravel::config::Config`に保持します。`app`、`session`、`cache`、`database`など、フレームワークの各部分に対応するセクションがあり、アプリケーションが呼び出すサービスのキーなど、独自のセクションを追加する余地もあります。すべての設定はフィールドなので、設定名のスペルを間違えるとコンパイルできません。

<!-- Most settings come from environment variables. When a setting needs code, such as a second database connection, you write a config file in `src/config/`. Config files are Rust functions, so they may use the same types and functions as the rest of your application. -->
ほとんどの設定は環境変数から取得します。2つ目のデータベース接続など、設定にコードが必要な場合は、`src/config/`に設定ファイルを記述します。設定ファイルはRustの関数なので、アプリケーションのほかの部分と同じ型や関数を使用できます。

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- It's often helpful to have different settings depending on where your application runs. For example, you may use the memory cache on your machine and Redis in production. -->
アプリケーションを実行する場所に応じて設定を変えると便利なことがよくあります。たとえば、自分のマシンではメモリキャッシュを使用し、本番環境ではRedisを使用できます。

<!-- Laravel reads your process's environment variables, along with the `.env` file in the directory your application starts from. Variables already set in the process, such as by your server, take precedence over `.env`. A fresh application includes a `.env.example` file with the most common variables, which you copy to `.env` when you set up the application. If you work with a team, keep `.env.example` up to date with placeholder values, so everyone can see which variables the application needs. -->
Laravelは、プロセスの環境変数と、アプリケーションの起動元ディレクトリにある`.env`ファイルを読み込みます。サーバーによって設定されたものなど、プロセス内ですでに設定されている変数は、`.env`よりも優先されます。新規アプリケーションには、よく使われる変数を含む`.env.example`ファイルが用意されており、アプリケーションをセットアップするときにこれを`.env`にコピーします。チームで作業する場合は、アプリケーションに必要な変数を全員が確認できるよう、プレースホルダーの値を使って`.env.example`を最新の状態に保ってください。

<!--
> [!WARNING]
> Don't commit your `.env` file to source control. Each developer and server needs its own, and it holds secrets such as your encryption key.
-->
> [!WARNING]
> `.env`ファイルをソース管理にコミットしないでください。このファイルは開発者ごと、サーバーごとに必要であり、暗号化キーなどの機密情報を含みます。

<!-- Wrap a value that contains spaces in double quotes. A value may use another variable as `${NAME}`, so put a value that contains a `$`, such as a password, in single quotes to keep it as written: -->
スペースを含む値はダブルクォートで囲んでください。値の中では`${NAME}`の形式で別の変数を使用できるため、パスワードなど、`$`を含む値は、記述どおりに保持されるようシングルクォートで囲んでください。

```ini
APP_NAME="My Application"
MAIL_FROM_NAME="${APP_NAME} Support"
DATABASE_URL='postgres://app:s3cr$t@127.0.0.1/app'
```

<a name="determining-the-current-environment"></a>
<!-- ### Determining the current environment -->
### Determining the current environment

<!-- The `APP_ENV` variable names the environment your application runs in. You may read it anywhere in your application, such as in a handler, as an `Environment` from `config.app.env`: -->
`APP_ENV`変数は、アプリケーションが実行される環境の名前を指定します。ハンドラー内など、アプリケーションのどこからでも、`config.app.env`から`Environment`として読み取れます:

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

<!-- When `APP_ENV` isn't set, the environment is `Environment::Production`. A name other than `local`, `testing`, `staging`, or `production` becomes `Environment::Other(name)`. -->
`APP_ENV` が設定されていない場合、環境は `Environment::Production` になります。`local`、`testing`、`staging`、`production` 以外の名前は `Environment::Other(name)` になります。

<a name="accessing-configuration-values"></a>
<!-- ## Accessing configuration values -->
## Accessing configuration values

<!-- `laravel::config()` returns the configuration anywhere in your application, such as in a handler, middleware, or a console command. Each setting is a field: -->
`laravel::config()` は、ハンドラー、ミドルウェア、コンソールコマンドなど、アプリケーション内のどこからでも設定を返します。各設定はフィールドです:

```rust
use laravel::prelude::*;

pub async fn show() -> String {
    let config = laravel::config();

    format!("Welcome to {}", config.app.name)
}
```

<!-- [Service providers](providers.md) run before the application is ready, so they read configuration through `app.config()` instead. -->
[Service providers](providers.md) はアプリケーションの準備が整う前に実行されるため、代わりに `app.config()` を通じて設定を読み取ります。

<a name="config-files"></a>
<!-- ## Config files -->
## Config files

<!-- Environment variables cover most settings, but some need code, such as an extra cache store or a second database connection. For those, write a config file: a function in `src/config/` marked `#[config::section]` that takes the environment and returns one of the framework's sections. The skeleton's `src/config/` already holds config files for the cache, the database, mail, and more, so you may edit those too. -->
ほとんどの設定は環境変数で対応できますが、キャッシュストアの追加や2つ目のデータベース接続など、コードが必要な設定もあります。その場合は、設定ファイルを作成します。これは、`src/config/` 内に置く、`#[config::section]` が付いた関数で、環境を受け取り、フレームワークのセクションのいずれかを返します。スケルトンの `src/config/` には、キャッシュ、データベース、メールなどの設定ファイルがすでに含まれているため、それらを編集することもできます。

<!-- For example, this config file stores sessions in files instead of cookies, unless `SESSION_DRIVER` is set: -->
たとえば、この設定ファイルは、`SESSION_DRIVER` が設定されていない限り、Cookie の代わりにファイルにセッションを保存します:

```rust
// src/config/session.rs
use laravel::config::session::{Driver, Session};
use laravel::config::{self, Env};

#[config::section]
fn session(env: &Env) -> Session {
    Session {
        driver: env.get("SESSION_DRIVER").unwrap_or(Driver::File),
        ..Session::from_env(env)
    }
}
```

<!-- The `..Session::from_env(env)` at the end fills in every other field from the environment and its defaults. Declare the file as a module in `src/config/mod.rs`, next to the skeleton's config files, or Rust won't compile it: -->
末尾の `..Session::from_env(env)` は、環境とそのデフォルト値から、残りのすべてのフィールドを埋めます。`src/config/mod.rs` 内で、スケルトンの設定ファイルと並べて、このファイルをモジュールとして宣言してください。そうしないと、Rust はこのファイルをコンパイルしません:

```rust
// src/config/mod.rs
mod session;
```

<!-- Laravel finds every `#[config::section]` function in your application, so you don't register them. Config files run after [service providers](providers.md) set their defaults, so your values win. -->
Laravel はアプリケーション内のすべての `#[config::section]` 関数を検出するため、登録する必要はありません。設定ファイルは [service providers](providers.md) がデフォルト値を設定した後に実行されるため、指定した値が優先されます。

<!-- For a small change, you may call `with_config` in `src/app.rs` instead. Its callbacks run after your config files: -->
小さな変更であれば、代わりに `src/app.rs` で `with_config` を呼び出すこともできます。そのコールバックは設定ファイルの後に実行されます:

```rust
// src/app.rs
use laravel::Application;
use laravel::foundation::ApplicationBuilder;
use laravel::time::ToSpan;

pub fn configure() -> ApplicationBuilder {
    Application::configure().with_config(|config, _env| {
        config.session.lifetime = 5.minutes().into();
    })
}
```

<a name="reading-environment-variables"></a>
<!-- ### Reading environment variables -->
### Reading environment variables

<!-- A config file reads the environment through its `Env` argument. The `get` method parses a variable into the type you ask for, such as a number, a `bool`, or a `Driver`. It returns `None` when the variable isn't set or is empty, so you may follow it with a default: -->
設定ファイルは、`Env` 引数を通じて環境を読み取ります。`get` メソッドは、変数を数値、`bool`、`Driver` などの指定した型にパースします。変数が設定されていない場合や空の場合は `None` を返すため、その後にデフォルト値を指定できます:

```rust
let lifetime: u64 = env.get("SESSION_LIFETIME").unwrap_or(120);
let domain: Option<String> = env.get("SESSION_DOMAIN");
```

<a name="required-variables"></a>
<!-- Read a variable your application can't run without, such as an API key, with `require` instead: -->
API キーなど、アプリケーションの実行に不可欠な変数を読み取るには、代わりに `require` を使います:

```rust
let stripe_key: String = env.require("STRIPE_KEY");
```

<!-- When a required variable isn't set, or a variable is set to a value that doesn't parse, such as `APP_DEBUG=maybe`, the application refuses to start. It lists every problem at once, so a typo in `.env` stops your application at startup instead of quietly using the default: -->
必須の変数が設定されていない場合や、変数に `APP_DEBUG=maybe` などのパースできない値が設定されている場合、アプリケーションは起動を拒否します。すべての問題を一度に一覧表示するため、`.env` にタイプミスがあると、黙ってデフォルト値を使うのではなく、起動時にアプリケーションが停止します:

```text
the environment is invalid:
  - `APP_DEBUG` is set to `maybe`, which is invalid: provided string was not `true` or `false`
  - `STRIPE_KEY` is required, but isn't set
```

<a name="your-own-config-sections"></a>
<!-- ## Your own config sections -->
## Your own config sections

<!-- When your application calls a third-party service such as Stripe, it needs the service's key, and perhaps settings of its own, such as how long to wait for a response. Give those settings a section of your own: a struct that derives `Section`, with each field naming the environment variable it reads. The skeleton keeps these sections in `src/config/services.rs`: -->
アプリケーションが Stripe などのサードパーティサービスを呼び出す場合、そのサービスのキーが必要であり、応答を待つ時間などの独自の設定も必要になることがあります。こうした設定には、独自のセクションを用意します。これは `Section` を導出する構造体で、各フィールドに読み取る環境変数の名前を指定します。スケルトンでは、これらのセクションを `src/config/services.rs` に配置しています:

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

<!-- Laravel finds the sections in your application and reads them from the environment when it starts, so you don't register them. `STRIPE_KEY` is [required](#required-variables), so the application won't start without it. A field whose variable isn't set takes its `default`, or its type's default. -->
Laravel は起動時にアプリケーション内のセクションを見つけ、環境から読み取るため、セクションを登録する必要はありません。`STRIPE_KEY` は [required](#required-variables) なので、これがなければアプリケーションは起動しません。変数が設定されていないフィールドには、その `default`、またはその型のデフォルト値が使われます。

<!-- Each field's `#[env(..)]` takes the variable's name, followed by any of these options: -->
各フィールドの `#[env(..)]` には、変数名に続けて、次のオプションを指定できます:

<!--
| Option | Reads |
| --- | --- |
| `required` | A variable the application can't start without |
| `default = ..` | The field's default, such as `8000` or `"us-east-1"` |
| `seconds`, `minutes` | A whole number, as an [`ExactDuration`](time.md#lengths-of-time) |
| `separator = ","` | A list of strings, such as `admin,editor` |
-->
| オプション | 読み取り対象 |
| --- | --- |
| `required` | アプリケーションの起動に必須の変数 |
| `default = ..` | フィールドのデフォルト値（`8000` や `"us-east-1"` など） |
| `seconds`, `minutes` | 整数を [`ExactDuration`](time.md#lengths-of-time) として読み取る |
| `separator = ","` | `admin,editor` などの文字列のリスト |

<!-- The derive writes the section's `Default` for you, so don't derive or implement `Default` yourself. The `Section` derive's Rustdoc lists the rest of the options. -->
この derive がセクションの `Default` を生成するので、自分で `Default` を derive したり実装したりしないでください。その他のオプションは、`Section` derive の Rustdoc に記載されています。

<!-- To use a section in a handler, accept it as a `Section` argument: -->
ハンドラーでセクションを使うには、`Section` 引数として受け取ります。

```rust
use laravel::config::Section;
use laravel::http::client;
use laravel::prelude::*;

use crate::config::services::Stripe;

pub async fn store(stripe: Section<Stripe>) -> laravel::Result<Redirect> {
    client::post("https://api.stripe.com/v1/payment_intents")
        .token(&stripe.key)
        .form([("amount", "2000"), ("currency", "usd")])
        .await?;

    Ok(Redirect::back())
}
```

<!-- Elsewhere, such as in a job or a console command, read it from the configuration with `section`: -->
ジョブやコンソールコマンドなど、その他の場所では、`section` を使って設定から読み取ります。

```rust
let key = &laravel::config().section::<Stripe>().key;
```

<a name="the-built-in-sections"></a>
<!-- ## The built-in sections -->
## The built-in sections

<!-- Each of the framework's sections reads its own environment variables. `config.app` reads these: -->
フレームワークの各セクションは、それぞれ独自の環境変数を読み取ります。`config.app` は次の環境変数を読み取ります。

<!--
| Field | Variable | Default |
| --- | --- | --- |
| `name` | `APP_NAME` | `Laravel` |
| `env` | `APP_ENV` | `production` |
| `debug` | `APP_DEBUG` | `false` |
| `url` | `APP_URL` | `http://localhost` |
| `key` | `APP_KEY` | none. Run `cargo run -- key:generate` |
| `previous_keys` | `APP_PREVIOUS_KEYS`, comma-separated | none |
| `cipher` | `APP_CIPHER` | `AES-256-CBC` |
| `signed_url_ignore` | `APP_SIGNED_URL_IGNORE`, comma-separated | none |
| `base_path` | `APP_BASE_PATH` | `.`, the directory your application starts from |
-->
| フィールド | 変数 | デフォルト |
| --- | --- | --- |
| `name` | `APP_NAME` | `Laravel` |
| `env` | `APP_ENV` | `production` |
| `debug` | `APP_DEBUG` | `false` |
| `url` | `APP_URL` | `http://localhost` |
| `key` | `APP_KEY` | なし。`cargo run -- key:generate` を実行 |
| `previous_keys` | `APP_PREVIOUS_KEYS`、カンマ区切り | なし |
| `cipher` | `APP_CIPHER` | `AES-256-CBC` |
| `signed_url_ignore` | `APP_SIGNED_URL_IGNORE`、カンマ区切り | なし |
| `base_path` | `APP_BASE_PATH` | `.`、アプリケーションの起動元ディレクトリ |

<!-- `config.server` reads these variables. [Serving your application](console.md#serving-your-application) explains the address and the shutdown timeout, and [body size](middleware.md#body-size) explains the form limits: -->
`config.server` はこれらの変数を読み取ります。[Serving your application](console.md#serving-your-application) ではアドレスとシャットダウンのタイムアウトについて説明し、[body size](middleware.md#body-size) ではフォームの制限について説明します:

<!--
| Field | Variable | Default |
| --- | --- | --- |
| `host` | `SERVER_HOST` | `127.0.0.1` |
| `port` | `SERVER_PORT` | `8000` |
| `shutdown_timeout` | `SERVER_SHUTDOWN_TIMEOUT`, in seconds | 20 seconds |
| `max_file_uploads` | `SERVER_MAX_FILE_UPLOADS` | `20` |
| `max_input_vars` | `SERVER_MAX_INPUT_VARS` | `1000` |
-->
| フィールド | 変数 | デフォルト |
| --- | --- | --- |
| `host` | `SERVER_HOST` | `127.0.0.1` |
| `port` | `SERVER_PORT` | `8000` |
| `shutdown_timeout` | `SERVER_SHUTDOWN_TIMEOUT`、秒単位 | 20 秒 |
| `max_file_uploads` | `SERVER_MAX_FILE_UPLOADS` | `20` |
| `max_input_vars` | `SERVER_MAX_INPUT_VARS` | `1000` |

<!-- The Rustdoc of each section's `from_env`, such as `App::from_env`, lists every variable the section reads. The guide for each of the other sections covers its settings: [cache](cache.md#configuration), [database](database.md#configuration), [encryption](encryption.md#configuration), [filesystems](filesystem.md#configuration), [hashing](hashing.md#configuration), [logging](logging.md#configuration), [mail](mail.md#configuration), [queues](queues.md#configuration), [Redis](redis.md#configuration), [sessions](session.md#configuration), [tracing](tracing.md#exporting-traces), and [CORS](routing.md#cors). -->
各セクションの`from_env`（`App::from_env`など）のRustdocには、そのセクションが読み取るすべての変数が記載されています。その他の各セクションの設定は、それぞれのガイドで説明されています：[cache](cache.md#configuration)、[database](database.md#configuration)、[encryption](encryption.md#configuration)、[filesystems](filesystem.md#configuration)、[hashing](hashing.md#configuration)、[logging](logging.md#configuration)、[mail](mail.md#configuration)、[queues](queues.md#configuration)、[Redis](redis.md#configuration)、[sessions](session.md#configuration)、[tracing](tracing.md#exporting-traces)、[CORS](routing.md#cors)。

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- `APP_DEBUG` controls how much the user sees when something goes wrong. With debug mode on, server errors render a detailed page with the error, its causes, the route, and the request. Debug mode also rereads your views, [the root view](inertia.md#the-root-view), and your Vite manifest on each request, so your edits show up without a restart. The skeleton's `.env.example` turns debug mode on for local development. -->
`APP_DEBUG`は、問題が発生したときにユーザーに表示する情報の量を制御します。デバッグモードが有効な場合、サーバーエラーが発生すると、エラー、その原因、ルート、リクエストを含む詳細なページが表示されます。デバッグモードでは、リクエストごとにビュー、[the root view](inertia.md#the-root-view)、Viteマニフェストも再読み込みされるため、再起動せずに編集内容が反映されます。スケルトンの`.env.example`では、ローカル開発用にデバッグモードが有効になっています。

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. Debug pages can show your users sensitive details about your application.
-->
> [!WARNING]
> 本番環境では、必ず `APP_DEBUG` を `false` に設定してください。デバッグページには、アプリケーションに関する機密情報がユーザーに表示される可能性があります。

<a name="the-base-path"></a>
<!-- ## The base path -->
## The base path

<!-- Laravel finds your `public`, `storage`, and `resources` directories in your application's base path. By default, the base path is the directory your application starts from. If a process manager starts your application from somewhere else, set `APP_BASE_PATH` in its environment: -->
Laravelは、アプリケーションのベースパス内で`public`、`storage`、`resources`ディレクトリを探します。デフォルトでは、ベースパスはアプリケーションの起動元ディレクトリです。プロセスマネージャーが別の場所からアプリケーションを起動する場合は、その環境に`APP_BASE_PATH`を設定してください：

```ini
APP_BASE_PATH=/srv/my-app
```

<!--
> [!NOTE]
> Laravel always reads `.env` from the directory your application starts from, so `APP_BASE_PATH` in `.env` can't change where it looks for `.env`. Set the variable in the process manager, or start the application from its root, such as with systemd's `WorkingDirectory=` or a container's `WORKDIR`.
-->
> [!NOTE]
> Laravelは常にアプリケーションの起動元ディレクトリから`.env`を読み取るため、`.env`内の`APP_BASE_PATH`では`.env`を探す場所を変更できません。プロセスマネージャーでこの変数を設定するか、systemdの`WorkingDirectory=`やコンテナの`WORKDIR`などを使用して、アプリケーションのルートから起動してください。

<!-- Relative paths you give the framework, such as a [`File`](responses.md#files) response's, resolve against the base path. To build paths of your own, use the `app` section's helpers: -->
[`File`](responses.md#files)レスポンスのパスなど、フレームワークに渡す相対パスは、ベースパスを基準に解決されます。独自のパスを組み立てるには、`app`セクションのヘルパーを使用してください：

```rust
let app = &laravel::config().app;

let invoice = app.storage_path("app/invoices/1234.pdf");
let logo = app.public_path("images/logo.svg");
```

<a name="configuration-in-tests"></a>
<!-- ## Configuration in tests -->
## Configuration in tests

<!-- Tests run at the same time and share the process's environment, so a variable that one test sets would change every other test's configuration. Instead, each test application gets an environment of its own. The skeleton's `src/testing.rs` builds it with `for_testing`, which ignores your `.env` file and sets a fixed environment, with a fresh key and with sessions and the cache in memory. -->
テストは同時に実行され、プロセスの環境を共有するため、あるテストが変数を設定すると、他のすべてのテストの設定が変わってしまいます。そのため、各テストアプリケーションには独自の環境が用意されます。スケルトンの`src/testing.rs`では、`for_testing`を使用してその環境を構築します。これは`.env`ファイルを無視し、新しいキーを使用し、セッションとキャッシュをメモリ内に保持する固定の環境を設定します。

<!-- To set a variable for one test, write a factory in your test file that calls `with_env`, then name it in the test's attribute: -->
1つのテスト用に変数を設定するには、テストファイル内に`with_env`を呼び出すファクトリを記述し、その名前をテストの属性で指定してください：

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

<!-- [Testing](testing.md#configuring-your-tests) lists the variables `for_testing` sets. -->
[Testing](testing.md#configuring-your-tests) は、`for_testing` が設定する変数を一覧表示します。
