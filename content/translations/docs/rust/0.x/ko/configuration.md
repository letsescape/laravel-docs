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
애플리케이션에는 데이터베이스 자격 증명, 메일 서버, 호출하는 서비스의 키처럼 개발 머신과 서버에서 서로 다른 설정이 필요합니다. Laravel은 대부분의 설정을 환경 변수에서 읽으므로 설정 코드를 직접 작성할 일은 드뭅니다.

<!-- When a setting needs more than a variable, such as a second database connection, you update one of the configuration files in `src/config/`, or add one of your own. Every setting is a typed field, so a misspelled setting is a compile error instead of a silent mistake. -->
두 번째 데이터베이스 연결처럼 변수만으로 표현하기 어려운 설정은 `src/config/`의 설정 파일을 수정하거나 직접 추가합니다. 모든 설정은 타입이 있는 필드이므로 설정 이름의 오타는 조용히 지나가는 실수가 아닌 컴파일 오류로 드러납니다.

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- It's often helpful to have different settings depending on where your application runs. For example, you may use the memory cache on your machine and Redis in production. -->
애플리케이션이 실행되는 위치에 따라 설정을 다르게 두면 유용할 때가 많습니다. 예를 들어 개발 머신에서는 메모리 캐시를 사용하고 운영 환경에서는 Redis를 사용할 수 있습니다.

<!-- Laravel reads your environment variables from your application's `.env` file. A fresh application includes a `.env.example` file with the most common variables, and the installer copies it to `.env` for you. If you work with a team, keep `.env.example` up to date with placeholder values, so everyone can see which variables the application needs. -->
Laravel은 애플리케이션의 `.env` 파일에서 환경 변수를 읽습니다. 새 애플리케이션에는 자주 쓰는 변수를 담은 `.env.example` 파일이 포함되며, 설치 프로그램이 이를 `.env`로 복사합니다. 팀으로 작업한다면 `.env.example`을 플레이스홀더 값으로 최신 상태로 유지해 애플리케이션에 필요한 변수를 모두가 알 수 있게 합니다.

<!-- Variables set by your server or process manager take precedence over `.env`, so in production you may set them there instead. -->
서버나 프로세스 관리자가 설정한 변수는 `.env`보다 우선하므로 운영 환경에서는 해당 위치에서 변수를 설정할 수도 있습니다.

> [!WARNING]
> `.env` 파일에는 암호화 키나 데이터베이스 암호 같은 비밀 정보가 있으므로 소스 관리에 커밋하지 마세요.

<!-- Wrap a value that contains spaces in double quotes. A value may refer to another variable as `${NAME}`. If a value contains a `$`, such as a password, place it in single quotes to keep it as written: -->
공백이 포함된 값은 큰따옴표로 감쌉니다. 값에서 `${NAME}`으로 다른 변수를 참조할 수 있습니다. 암호처럼 `$`가 포함된 값은 작은따옴표로 감싸 작성한 그대로 유지합니다.

```ini
APP_NAME="My Application"
MAIL_FROM_NAME="${APP_NAME} Support"
DATABASE_URL='postgres://app:s3cr$t@127.0.0.1/app'
```

<a name="determining-the-current-environment"></a>
<!-- ### Determining the current environment -->
### Determining the current environment

<!-- The `APP_ENV` variable names the environment your application runs in. Set it to `local` on your machine and `production` on your servers. When `APP_ENV` isn't set, your application runs as `production`. -->
`APP_ENV` 변수는 애플리케이션이 실행되는 환경의 이름입니다. 개발 머신에서는 `local`, 서버에서는 `production`으로 설정합니다. `APP_ENV`를 설정하지 않으면 `production`으로 실행됩니다.

<!-- Laravel is more careful in production. For example: -->
Laravel은 운영 환경에서 더 신중하게 동작합니다. 예를 들면 다음과 같습니다.

<!--
- Commands that can destroy data, such as [`migrate`](migrations.md#running-migrations-in-production), ask you to confirm before they run.
- Laravel [only answers requests](middleware.md#trusting-hosts) for the host in your `APP_URL` and its subdomains.
-->
- [`migrate`](migrations.md#running-migrations-in-production)처럼 데이터를 파괴할 수 있는 명령어는 실행 전에 확인을 요청합니다.
- Laravel은 `APP_URL`에 지정한 호스트와 그 하위 도메인에 대한 요청에만 응답합니다([only answers requests](middleware.md#trusting-hosts)).

<!-- You may also [run scheduled tasks](scheduling.md#additional-constraints) only in certain environments. Your tests always run in the `testing` environment. -->
특정 환경에서만 예약 작업을 실행할 수도 있습니다([run scheduled tasks](scheduling.md#additional-constraints)). 테스트는 항상 `testing` 환경에서 실행됩니다.

<!-- You may check the environment anywhere in your application, such as in a handler: -->
핸들러 등 애플리케이션 어디에서든 환경을 확인할 수 있습니다.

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
대부분의 설정은 환경 변수로 처리할 수 있지만 추가 캐시 저장소나 두 번째 데이터베이스 연결처럼 코드가 필요한 설정도 있습니다. 이런 경우 `src/config/`에 설정 파일을 작성합니다. 데이터베이스와 CORS 설정 파일은 이미 포함되어 있으므로 이를 수정해도 됩니다.

<!-- A configuration file is a function marked `#[config::section]` that receives the environment and returns one of the framework's sections. For example, to add a second database connection for a reporting database in `src/config/database.rs`, start from `Database::from_env(env)` and register the extra connection: -->
설정 파일은 환경을 받아 프레임워크의 설정 섹션 하나를 반환하는 `#[config::section]` 함수입니다. 예를 들어 `src/config/database.rs`에 보고용 데이터베이스의 두 번째 연결을 추가하려면 `Database::from_env(env)`로 시작해 연결을 추가로 등록합니다.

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
`Database::from_env`는 `DB_CONNECTION`, `DATABASE_URL`, `DB_MAX_CONNECTIONS`에서 기본 연결을 읽습니다. 연결의 자세한 내용은 [database guide](database.md#configuration)를 참조하세요.

<!-- When you create a new configuration file, such as `src/config/cache.rs`, add a `mod` line for it to `src/config/mod.rs`: -->
`src/config/cache.rs`처럼 새 설정 파일을 만들면 `src/config/mod.rs`에 해당 파일의 `mod` 줄을 추가합니다.

```rust
// src/config/mod.rs
mod cache;
```

<a name="reading-environment-variables"></a>
<!-- ### Reading environment variables -->
### Reading environment variables

<!-- A configuration file reads variables through its `Env` argument. The `get` method converts a variable into the type you ask for, such as a number, a `bool`, or a `Driver`. It returns `None` when the variable isn't set, so you may follow it with a default: -->
설정 파일은 `Env` 인수로 변수를 읽습니다. `get` 메서드는 변수를 숫자, `bool`, `Driver` 등 요청한 타입으로 변환합니다. 변수가 없으면 `None`을 반환하므로 뒤에 기본값을 지정할 수 있습니다.

```rust
let lifetime: u64 = env.get("SESSION_LIFETIME").unwrap_or(120);
let domain: Option<String> = env.get("SESSION_DOMAIN");
```

<a name="required-variables"></a>
<!-- Read a variable your application can't run without, such as an API key, with `require` instead: -->
API 키처럼 애플리케이션 실행에 꼭 필요한 변수는 `require`로 읽습니다.

```rust
let stripe_key: String = env.require("STRIPE_KEY");
```

<!-- When a required variable is missing, or a variable has a value that doesn't make sense, such as `APP_DEBUG=maybe`, your application refuses to start and lists every problem: -->
필수 변수가 없거나 `APP_DEBUG=maybe`처럼 변수 값이 유효하지 않으면 애플리케이션은 시작하지 않고 모든 문제를 나열합니다.

```text
the environment is invalid:
  - `APP_DEBUG` is set to `maybe`, which is invalid: provided string was not `true` or `false`
  - `STRIPE_KEY` is required, but isn't set
```

<a name="accessing-configuration-values"></a>
<!-- ### Accessing configuration values -->
### Accessing configuration values

<!-- You may read your configuration anywhere in your application, such as in a handler, middleware, or a console command, by calling `laravel::config()`. Each part of the framework has its own section, such as `app`, `session`, or `mail`, and each setting is a field on it: -->
`laravel::config()`를 호출하면 핸들러, 미들웨어, 콘솔 명령어 등 애플리케이션 어디서나 설정을 읽을 수 있습니다. 프레임워크의 각 부분은 `app`, `session`, `mail` 같은 자체 섹션을 가지며, 각 설정은 그 섹션의 필드입니다.

```rust
use laravel::prelude::*;

pub async fn show() -> String {
    let config = laravel::config();

    format!("Welcome to {}", config.app.name)
}
```

<!-- Settings you add for your own application, such as your Stripe keys, live in [sections of your own](#your-own-config-sections). You read those by their type, as `Section<Stripe>` in a handler or `laravel::config().section::<Stripe>()` elsewhere. The framework's sections work this way too, so `Section<App>` gives a handler the `app` section. -->
Stripe 키처럼 애플리케이션에 직접 추가한 설정은 자체 섹션([sections of your own](#your-own-config-sections))에 둡니다. 핸들러에서는 `Section<Stripe>`, 다른 곳에서는 `laravel::config().section::<Stripe>()`처럼 타입으로 읽습니다. 프레임워크 섹션도 같은 방식으로 동작하므로 `Section<App>`은 핸들러에 `app` 섹션을 제공합니다.

<!-- [Service providers](packages.md#service-providers), which packages use to plug into your application, are the exception. They run while your application is starting up, before `laravel::config()` is available, so they read configuration from the `app` they receive instead. The configuration is complete by then, so a provider may use it to decide what to register, such as a route you only want on your machine: -->
패키지가 애플리케이션에 기능을 연결할 때 쓰는 [Service providers](packages.md#service-providers)는 예외입니다. 애플리케이션 시작 중 `laravel::config()`를 사용할 수 있기 전에 실행되므로 전달받은 `app`에서 설정을 읽습니다. 이때 설정은 완성된 상태이므로 개발 머신에만 둘 라우트처럼 무엇을 등록할지 결정하는 데 사용할 수 있습니다.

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
Stripe 같은 외부 서비스를 호출하는 애플리케이션에는 서비스 키와 응답 대기 시간 같은 자체 설정이 필요합니다. `Section`을 파생하는 구조체에 각 필드가 읽을 환경 변수 이름을 지정해 해당 설정의 전용 섹션을 만듭니다.

<!-- Your application's `src/config/services.rs` starts with a section for Sentry, as an example of how to define one. It's a convenient home for the credentials of the services your application calls, but you don't have to use it. To add Stripe, add a section next to Sentry's: -->
애플리케이션의 `src/config/services.rs`에는 섹션 정의 예제로 Sentry 섹션이 포함되어 있습니다. 호출하는 서비스의 자격 증명을 모아 두기 편리한 위치지만 반드시 사용할 필요는 없습니다. Stripe를 추가하려면 Sentry 섹션 옆에 섹션을 하나 더 추가합니다.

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
섹션을 별도로 등록할 필요는 없습니다. Laravel은 애플리케이션 시작 시 환경에서 섹션을 읽습니다. `STRIPE_KEY`는 필수([required](#required-variables))이므로 이 값 없이는 시작하지 않습니다.

<!-- The `timeout` field shows how a section reads a length of time. Environment variables hold plain text, so `seconds` says that `STRIPE_TIMEOUT=30` means 30 seconds. Without the variable, the timeout is 10 seconds, from `default = 10`. Either way, the field holds an [`ExactDuration`](time.md#lengths-of-time) that you may pass straight to the [HTTP client](http-client.md), as the handler below does. -->
`timeout` 필드는 섹션에서 시간 길이를 읽는 방법을 보여줍니다. 환경 변수는 일반 텍스트를 담으므로 `seconds`는 `STRIPE_TIMEOUT=30`이 30초임을 나타냅니다. 변수가 없으면 `default = 10`에 따라 제한 시간은 10초입니다. 어느 경우든 이 필드는 아래 핸들러처럼 [HTTP client](http-client.md)에 바로 전달할 수 있는 [`ExactDuration`](time.md#lengths-of-time)을 담습니다.

<!-- Each field's `#[env(..)]` takes the variable's name, followed by any of these options: -->
각 필드의 `#[env(..)]`에는 변수 이름 뒤에 다음 옵션을 지정할 수 있습니다.

| 옵션 | 의미 | 예시 |
| --- | --- | --- |
| `required` | 변수가 없으면 애플리케이션이 시작되지 않음 | `#[env("STRIPE_KEY", required)]` |
| `default = ..` | 변수가 설정되지 않았을 때 사용할 값 | `#[env("STRIPE_REGION", default = "us")]`는 `"us"`를 제공 |
| `seconds`, `minutes` | 변수를 초 또는 분 단위 정수로 해석 | `#[env("STRIPE_TIMEOUT", seconds)]`는 `STRIPE_TIMEOUT=30`을 30초로 읽음 |
| `separator = ","` | `Vec<String>` 필드에 대해 구분자로 나누는 목록 | `#[env("ADMIN_ROLES", separator = ",")]`는 `ADMIN_ROLES=admin,editor`를 `["admin", "editor"]`로 읽음 |

<!-- To use your section in a handler, accept it as a `Section` argument: -->
핸들러에서 섹션을 사용하려면 `Section` 인수로 받습니다.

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
잡이나 콘솔 명령어 같은 다른 위치에서는 `section`으로 설정에서 읽습니다.

```rust
let key = &laravel::config().section::<Stripe>().key;
```

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- `APP_DEBUG` controls how much the user sees when something goes wrong. With debug mode on, server errors render a detailed page with the error, its causes, the route, and the request. Debug mode also picks up changes to your views without a restart. Your application's `.env.example` turns debug mode on for local development. -->
`APP_DEBUG`는 오류 발생 시 사용자에게 표시되는 정보의 양을 제어합니다. 디버그 모드에서는 서버 오류 시 오류, 원인, 라우트, 요청을 담은 상세 페이지를 표시합니다. 뷰 변경도 재시작 없이 반영합니다. 애플리케이션의 `.env.example`은 로컬 개발용으로 디버그 모드를 활성화합니다.

> [!WARNING]
> 운영 환경에서는 항상 `APP_DEBUG`를 `false`로 설정하세요. 디버그 페이지는 애플리케이션의 민감한 정보를 사용자에게 보여줄 수 있습니다.

<a name="the-base-path"></a>
<!-- ## The base path -->
## The base path

<!-- Your application keeps its files in the `public`, `storage`, and `resources` directories. To build a path to one of them, use the `app` section's helpers: -->
애플리케이션은 `public`, `storage`, `resources` 디렉터리에 파일을 보관합니다. 이 디렉터리의 경로를 만들려면 `app` 섹션의 헬퍼를 사용합니다.

```rust
let app = &laravel::config().app;

let invoice = app.storage_path("app/invoices/1234.pdf");
let logo = app.public_path("images/logo.svg");
```

<!-- Laravel looks for these directories in the directory your application starts from. If a process manager starts your application from somewhere else, set `APP_BASE_PATH` in the process manager's environment: -->
Laravel은 애플리케이션을 시작한 디렉터리에서 이 디렉터리들을 찾습니다. 프로세스 관리자가 다른 위치에서 애플리케이션을 시작한다면 프로세스 관리자 환경에 `APP_BASE_PATH`를 설정합니다.

```ini
APP_BASE_PATH=/srv/my-app
```

<!-- Setting `APP_BASE_PATH` in `.env` doesn't work, because Laravel reads `.env` from the directory your application starts from. You may instead start your application from its own directory, such as with systemd's `WorkingDirectory=` or a container's `WORKDIR`. -->
Laravel은 애플리케이션을 시작한 디렉터리에서 `.env`를 읽으므로 `.env` 안에 `APP_BASE_PATH`를 설정해도 동작하지 않습니다. 대신 systemd의 `WorkingDirectory=`나 컨테이너의 `WORKDIR`로 애플리케이션 자체 디렉터리에서 시작할 수 있습니다.

<a name="configuration-in-tests"></a>
<!-- ## Configuration in tests -->
## Configuration in tests

<!-- Each test gets a configuration of its own, so changing a setting in one test never affects another. Tests read your `.env` file (or `.env.testing` when present) and apply the overrides in `src/testing.rs`. The [testing guide](testing.md#configuring-your-tests) lists the overrides new applications start with. -->
각 테스트는 자체 설정을 가지므로 한 테스트의 설정 변경이 다른 테스트에 영향을 주지 않습니다. 테스트는 `.env` 파일(있다면 `.env.testing`)을 읽고 `src/testing.rs`의 재정의를 적용합니다. 새 애플리케이션에 기본으로 제공되는 재정의는 [testing guide](testing.md#configuring-your-tests)를 참조하세요.

<!-- To change a variable for one test, write a function in your test file that builds the application with `with_env`, then name it in the test's attribute: -->
한 테스트의 변수만 바꾸려면 테스트 파일에 `with_env`로 애플리케이션을 구성하는 함수를 작성하고 테스트 애트리뷰트에 그 이름을 지정합니다.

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
`with_env`는 지정한 변수만 변경합니다. 나머지 설정은 `.env`와 `src/testing.rs`의 값을 유지합니다.
