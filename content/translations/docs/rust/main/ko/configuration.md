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
Laravel은 애플리케이션의 모든 설정을 타입이 지정된 하나의 값인 `laravel::config::Config`에 보관합니다. 여기에는 `app`, `session`, `cache`, `database` 등 프레임워크의 각 부분에 해당하는 섹션이 있으며, 애플리케이션이 호출하는 서비스의 키와 같은 사용자 정의 섹션을 위한 공간도 있습니다. 모든 설정은 필드이므로 설정 이름에 오타가 있으면 컴파일되지 않습니다.

<!-- Most settings come from environment variables. When a setting needs code, such as a second database connection, you write a config file in `src/config/`. Config files are Rust functions, so they may use the same types and functions as the rest of your application. -->
대부분의 설정은 환경 변수에서 가져옵니다. 두 번째 데이터베이스 연결처럼 설정에 코드가 필요한 경우에는 `src/config/`에 설정 파일을 작성합니다. 설정 파일은 Rust 함수이므로 애플리케이션의 나머지 부분과 동일한 타입과 함수를 사용할 수 있습니다.

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- It's often helpful to have different settings depending on where your application runs. For example, you may use the memory cache on your machine and Redis in production. -->
애플리케이션이 실행되는 위치에 따라 설정을 다르게 지정하면 유용한 경우가 많습니다. 예를 들어, 자신의 컴퓨터에서는 메모리 캐시를 사용하고 프로덕션에서는 Redis를 사용할 수 있습니다.

<!-- Laravel reads your process's environment variables, along with the `.env` file in the directory your application starts from. Variables already set in the process, such as by your server, take precedence over `.env`. A fresh application includes a `.env.example` file with the most common variables, which you copy to `.env` when you set up the application. If you work with a team, keep `.env.example` up to date with placeholder values, so everyone can see which variables the application needs. -->
Laravel은 프로세스의 환경 변수와 함께 애플리케이션이 시작되는 디렉터리의 `.env` 파일을 읽습니다. 서버에서 설정한 변수 등 프로세스에 이미 설정된 변수는 `.env`보다 우선합니다. 새 애플리케이션에는 가장 일반적으로 사용되는 변수가 담긴 `.env.example` 파일이 포함되어 있으며, 애플리케이션을 설정할 때 이 파일을 `.env`로 복사합니다. 팀으로 작업한다면 모든 팀원이 애플리케이션에 필요한 변수를 확인할 수 있도록 `.env.example`을 플레이스홀더 값으로 최신 상태로 유지하세요.

<!--
> [!WARNING]
> Don't commit your `.env` file to source control. Each developer and server needs its own, and it holds secrets such as your encryption key.
-->
> [!WARNING]
> `.env` 파일을 소스 관리 시스템에 커밋하지 마세요. 각 개발자와 서버에는 고유한 파일이 필요하며, 이 파일에는 암호화 키와 같은 비밀 정보가 들어 있습니다.

<!-- Wrap a value that contains spaces in double quotes. A value may use another variable as `${NAME}`, so put a value that contains a `$`, such as a password, in single quotes to keep it as written: -->
공백이 포함된 값은 큰따옴표로 감싸세요. 값에서 `${NAME}` 형식으로 다른 변수를 사용할 수 있으므로, 비밀번호처럼 `$`가 포함된 값은 작성한 그대로 유지되도록 작은따옴표로 감싸세요:

```ini
APP_NAME="My Application"
MAIL_FROM_NAME="${APP_NAME} Support"
DATABASE_URL='postgres://app:s3cr$t@127.0.0.1/app'
```

<a name="determining-the-current-environment"></a>
<!-- ### Determining the current environment -->
### Determining the current environment

<!-- The `APP_ENV` variable names the environment your application runs in. You may read it anywhere in your application, such as in a handler, as an `Environment` from `config.app.env`: -->
`APP_ENV` 변수는 애플리케이션이 실행되는 환경의 이름을 지정합니다. 핸들러 등 애플리케이션 어디에서나 `config.app.env`에서 `Environment` 타입으로 이 값을 읽을 수 있습니다:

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
`APP_ENV`이 설정되지 않으면 환경은 `Environment::Production`입니다. `local`, `testing`, `staging`, `production` 이외의 이름은 `Environment::Other(name)`이 됩니다.

<a name="accessing-configuration-values"></a>
<!-- ## Accessing configuration values -->
## Accessing configuration values

<!-- `laravel::config()` returns the configuration anywhere in your application, such as in a handler, middleware, or a console command. Each setting is a field: -->
`laravel::config()`은 핸들러, 미들웨어, 콘솔 명령 등 애플리케이션의 어느 곳에서나 설정을 반환합니다. 각 설정은 필드입니다:

```rust
use laravel::prelude::*;

pub async fn show() -> String {
    let config = laravel::config();

    format!("Welcome to {}", config.app.name)
}
```

<!-- [Service providers](providers.md) run before the application is ready, so they read configuration through `app.config()` instead. -->
[Service providers](providers.md)은 애플리케이션이 준비되기 전에 실행되므로, 대신 `app.config()`을 통해 설정을 읽습니다.

<a name="config-files"></a>
<!-- ## Config files -->
## Config files

<!-- Environment variables cover most settings, but some need code, such as an extra cache store or a second database connection. For those, write a config file: a function in `src/config/` marked `#[config::section]` that takes the environment and returns one of the framework's sections. The skeleton's `src/config/` already holds config files for the cache, the database, mail, and more, so you may edit those too. -->
환경 변수로 대부분의 설정을 처리할 수 있지만, 추가 캐시 저장소나 두 번째 데이터베이스 연결처럼 코드가 필요한 설정도 있습니다. 이런 경우에는 설정 파일을 작성하세요. 설정 파일은 `src/config/`에 있는, `#[config::section]`이 지정된 함수로, 환경을 받아 프레임워크의 섹션 중 하나를 반환합니다. 스켈레톤의 `src/config/`에는 캐시, 데이터베이스, 메일 등의 설정 파일이 이미 있으므로 해당 파일을 수정해도 됩니다.

<!-- For example, this config file stores sessions in files instead of cookies, unless `SESSION_DRIVER` is set: -->
예를 들어, 이 설정 파일은 `SESSION_DRIVER`이 설정되어 있지 않으면 세션을 쿠키 대신 파일에 저장합니다:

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
끝에 있는 `..Session::from_env(env)`은 환경과 기본값을 사용해 나머지 모든 필드를 채웁니다. `src/config/mod.rs`에서 스켈레톤의 설정 파일들과 나란히 이 파일을 모듈로 선언하세요. 그렇지 않으면 Rust가 이 파일을 컴파일하지 않습니다:

```rust
// src/config/mod.rs
mod session;
```

<!-- Laravel finds every `#[config::section]` function in your application, so you don't register them. Config files run after [service providers](providers.md) set their defaults, so your values win. -->
Laravel은 애플리케이션의 모든 `#[config::section]` 함수를 찾으므로 별도로 등록할 필요가 없습니다. 설정 파일은 [service providers](providers.md)이 기본값을 설정한 후 실행되므로 사용자가 지정한 값이 우선합니다.

<!-- For a small change, you may call `with_config` in `src/app.rs` instead. Its callbacks run after your config files: -->
간단한 변경이라면 대신 `src/app.rs`에서 `with_config`을 호출해도 됩니다. 이 콜백들은 설정 파일이 실행된 후 실행됩니다:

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
설정 파일은 `Env` 인수를 통해 환경을 읽습니다. `get` 메서드는 변수를 숫자, `bool` 또는 `Driver` 등 요청한 타입으로 파싱합니다. 변수가 설정되지 않았거나 비어 있으면 `None`을 반환하므로, 뒤에 기본값을 지정할 수 있습니다:

```rust
let lifetime: u64 = env.get("SESSION_LIFETIME").unwrap_or(120);
let domain: Option<String> = env.get("SESSION_DOMAIN");
```

<a name="required-variables"></a>
<!-- Read a variable your application can't run without, such as an API key, with `require` instead: -->
API 키처럼 애플리케이션 실행에 꼭 필요한 변수는 대신 `require`으로 읽으세요:

```rust
let stripe_key: String = env.require("STRIPE_KEY");
```

<!-- When a required variable isn't set, or a variable is set to a value that doesn't parse, such as `APP_DEBUG=maybe`, the application refuses to start. It lists every problem at once, so a typo in `.env` stops your application at startup instead of quietly using the default: -->
필수 변수가 설정되지 않았거나 변수가 `APP_DEBUG=maybe`처럼 파싱할 수 없는 값으로 설정되어 있으면 애플리케이션은 시작을 거부합니다. 모든 문제를 한 번에 나열하므로, `.env`에 오타가 있으면 기본값을 조용히 사용하는 대신 시작 시 애플리케이션이 중단됩니다:

```text
the environment is invalid:
  - `APP_DEBUG` is set to `maybe`, which is invalid: provided string was not `true` or `false`
  - `STRIPE_KEY` is required, but isn't set
```

<a name="your-own-config-sections"></a>
<!-- ## Your own config sections -->
## Your own config sections

<!-- When your application calls a third-party service such as Stripe, it needs the service's key, and perhaps settings of its own, such as how long to wait for a response. Give those settings a section of your own: a struct that derives `Section`, with each field naming the environment variable it reads. The skeleton keeps these sections in `src/config/services.rs`: -->
애플리케이션에서 Stripe와 같은 타사 서비스를 호출할 때는 해당 서비스의 키가 필요하며, 응답을 기다리는 시간과 같은 자체 설정도 필요할 수 있습니다. 이러한 설정을 위한 자체 섹션을 만드세요. `Section`을 파생하는 구조체를 만들고, 각 필드에 읽을 환경 변수의 이름을 지정합니다. 스켈레톤은 이러한 섹션을 `src/config/services.rs`에 보관합니다:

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
Laravel은 시작할 때 애플리케이션의 섹션을 찾아 환경에서 읽으므로, 섹션을 등록할 필요가 없습니다. `STRIPE_KEY`은 [required](#required-variables)이므로, 이 변수가 없으면 애플리케이션이 시작되지 않습니다. 변수가 설정되지 않은 필드는 해당 필드의 `default` 또는 해당 타입의 기본값을 사용합니다.

<!-- Each field's `#[env(..)]` takes the variable's name, followed by any of these options: -->
각 필드의 `#[env(..)]`에는 변수 이름을 지정하고, 그 뒤에 다음 옵션을 지정할 수 있습니다:

<!--
| Option | Reads |
| --- | --- |
| `required` | A variable the application can't start without |
| `default = ..` | The field's default, such as `8000` or `"us-east-1"` |
| `seconds`, `minutes` | A whole number, as an [`ExactDuration`](time.md#lengths-of-time) |
| `separator = ","` | A list of strings, such as `admin,editor` |
-->
| 옵션 | 읽는 값 |
| --- | --- |
| `required` | 없으면 애플리케이션을 시작할 수 없는 변수 |
| `default = ..` | 필드의 기본값(예: `8000` 또는 `"us-east-1"`) |
| `seconds`, `minutes` | [`ExactDuration`](time.md#lengths-of-time) 형식의 정수 |
| `separator = ","` | `admin,editor` 같은 문자열 목록 |

<!-- The derive writes the section's `Default` for you, so don't derive or implement `Default` yourself. The `Section` derive's Rustdoc lists the rest of the options. -->
derive가 섹션의 `Default`를 자동으로 작성하므로, 직접 `Default`를 derive하거나 구현하지 마세요. 나머지 옵션은 `Section` derive의 Rustdoc에 나열되어 있습니다.

<!-- To use a section in a handler, accept it as a `Section` argument: -->
핸들러에서 섹션을 사용하려면 `Section` 인자로 받으세요:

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
작업이나 콘솔 명령과 같은 다른 곳에서는 `section`를 사용하여 설정에서 읽으세요:

```rust
let key = &laravel::config().section::<Stripe>().key;
```

<a name="the-built-in-sections"></a>
<!-- ## The built-in sections -->
## The built-in sections

<!-- Each of the framework's sections reads its own environment variables. `config.app` reads these: -->
프레임워크의 각 섹션은 자체 환경 변수를 읽습니다. `config.app`는 다음 환경 변수를 읽습니다:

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
| 필드 | 변수 | 기본값 |
| --- | --- | --- |
| `name` | `APP_NAME` | `Laravel` |
| `env` | `APP_ENV` | `production` |
| `debug` | `APP_DEBUG` | `false` |
| `url` | `APP_URL` | `http://localhost` |
| `key` | `APP_KEY` | 없음. `cargo run -- key:generate` 실행 |
| `previous_keys` | `APP_PREVIOUS_KEYS`, 쉼표로 구분 | 없음 |
| `cipher` | `APP_CIPHER` | `AES-256-CBC` |
| `signed_url_ignore` | `APP_SIGNED_URL_IGNORE`, 쉼표로 구분 | 없음 |
| `base_path` | `APP_BASE_PATH` | `.`, 애플리케이션이 시작되는 디렉터리 |

<!-- `config.server` reads these variables. [Serving your application](console.md#serving-your-application) explains the address and the shutdown timeout, and [body size](middleware.md#body-size) explains the form limits: -->
`config.server`는 이러한 변수를 읽습니다. [Serving your application](console.md#serving-your-application)는 주소와 종료 제한 시간을 설명하고, [body size](middleware.md#body-size)는 폼 제한을 설명합니다:

<!--
| Field | Variable | Default |
| --- | --- | --- |
| `host` | `SERVER_HOST` | `127.0.0.1` |
| `port` | `SERVER_PORT` | `8000` |
| `shutdown_timeout` | `SERVER_SHUTDOWN_TIMEOUT`, in seconds | 20 seconds |
| `max_file_uploads` | `SERVER_MAX_FILE_UPLOADS` | `20` |
| `max_input_vars` | `SERVER_MAX_INPUT_VARS` | `1000` |
-->
| 필드 | 변수 | 기본값 |
| --- | --- | --- |
| `host` | `SERVER_HOST` | `127.0.0.1` |
| `port` | `SERVER_PORT` | `8000` |
| `shutdown_timeout` | `SERVER_SHUTDOWN_TIMEOUT`, 초 단위 | 20초 |
| `max_file_uploads` | `SERVER_MAX_FILE_UPLOADS` | `20` |
| `max_input_vars` | `SERVER_MAX_INPUT_VARS` | `1000` |

<!-- The Rustdoc of each section's `from_env`, such as `App::from_env`, lists every variable the section reads. The guide for each of the other sections covers its settings: [cache](cache.md#configuration), [database](database.md#configuration), [encryption](encryption.md#configuration), [filesystems](filesystem.md#configuration), [hashing](hashing.md#configuration), [logging](logging.md#configuration), [mail](mail.md#configuration), [queues](queues.md#configuration), [Redis](redis.md#configuration), [sessions](session.md#configuration), [tracing](tracing.md#exporting-traces), and [CORS](routing.md#cors). -->
`App::from_env`과 같은 각 섹션의 `from_env`에 대한 Rustdoc에는 해당 섹션이 읽는 모든 변수가 나열되어 있습니다. 다른 각 섹션의 가이드에서는 해당 설정을 다룹니다: [cache](cache.md#configuration), [database](database.md#configuration), [encryption](encryption.md#configuration), [filesystems](filesystem.md#configuration), [hashing](hashing.md#configuration), [logging](logging.md#configuration), [mail](mail.md#configuration), [queues](queues.md#configuration), [Redis](redis.md#configuration), [sessions](session.md#configuration), [tracing](tracing.md#exporting-traces), [CORS](routing.md#cors).

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- `APP_DEBUG` controls how much the user sees when something goes wrong. With debug mode on, server errors render a detailed page with the error, its causes, the route, and the request. Debug mode also rereads your views, [the root view](inertia.md#the-root-view), and your Vite manifest on each request, so your edits show up without a restart. The skeleton's `.env.example` turns debug mode on for local development. -->
`APP_DEBUG`는 문제가 발생했을 때 사용자에게 표시되는 정보의 양을 제어합니다. 디버그 모드가 켜져 있으면 서버 오류 발생 시 오류, 원인, 라우트, 요청이 포함된 상세 페이지가 렌더링됩니다. 디버그 모드는 요청마다 뷰, [the root view](inertia.md#the-root-view), Vite 매니페스트도 다시 읽으므로 재시작 없이 수정 사항이 반영됩니다. 스켈레톤의 `.env.example`는 로컬 개발을 위해 디버그 모드를 켭니다.

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. Debug pages can show your users sensitive details about your application.
-->
> [!WARNING]
> 프로덕션에서는 항상 `APP_DEBUG`를 `false`로 설정하세요. 디버그 페이지는 애플리케이션에 대한 민감한 세부 정보를 사용자에게 보여줄 수 있습니다.

<a name="the-base-path"></a>
<!-- ## The base path -->
## The base path

<!-- Laravel finds your `public`, `storage`, and `resources` directories in your application's base path. By default, the base path is the directory your application starts from. If a process manager starts your application from somewhere else, set `APP_BASE_PATH` in its environment: -->
Laravel은 애플리케이션의 기본 경로에서 `public`, `storage`, `resources` 디렉터리를 찾습니다. 기본적으로 기본 경로는 애플리케이션이 시작되는 디렉터리입니다. 프로세스 관리자가 다른 위치에서 애플리케이션을 시작한다면 해당 환경에 `APP_BASE_PATH`를 설정하세요:

```ini
APP_BASE_PATH=/srv/my-app
```

<!--
> [!NOTE]
> Laravel always reads `.env` from the directory your application starts from, so `APP_BASE_PATH` in `.env` can't change where it looks for `.env`. Set the variable in the process manager, or start the application from its root, such as with systemd's `WorkingDirectory=` or a container's `WORKDIR`.
-->
> [!NOTE]
> Laravel은 항상 애플리케이션이 시작되는 디렉터리에서 `.env`를 읽으므로, `.env`의 `APP_BASE_PATH`로는 `.env`를 찾는 위치를 변경할 수 없습니다. 프로세스 관리자에서 변수를 설정하거나, systemd의 `WorkingDirectory=` 또는 컨테이너의 `WORKDIR` 등을 사용하여 애플리케이션의 루트에서 애플리케이션을 시작하세요.

<!-- Relative paths you give the framework, such as a [`File`](responses.md#files) response's, resolve against the base path. To build paths of your own, use the `app` section's helpers: -->
[`File`](responses.md#files) 응답의 경로처럼 프레임워크에 전달하는 상대 경로는 기본 경로를 기준으로 해석됩니다. 직접 경로를 구성하려면 `app` 섹션의 헬퍼를 사용하세요:

```rust
let app = &laravel::config().app;

let invoice = app.storage_path("app/invoices/1234.pdf");
let logo = app.public_path("images/logo.svg");
```

<a name="configuration-in-tests"></a>
<!-- ## Configuration in tests -->
## Configuration in tests

<!-- Tests run at the same time and share the process's environment, so a variable that one test sets would change every other test's configuration. Instead, each test application gets an environment of its own. The skeleton's `src/testing.rs` builds it with `for_testing`, which ignores your `.env` file and sets a fixed environment, with a fresh key and with sessions and the cache in memory. -->
테스트는 동시에 실행되며 프로세스의 환경을 공유하므로, 한 테스트에서 설정한 변수는 다른 모든 테스트의 설정을 변경하게 됩니다. 대신 각 테스트 애플리케이션에는 고유한 환경이 제공됩니다. 스켈레톤의 `src/testing.rs`는 `for_testing`를 사용해 이 환경을 구성하며, 이때 `.env` 파일을 무시하고 새 키를 사용하며 세션과 캐시를 메모리에 저장하는 고정된 환경을 설정합니다.

<!-- To set a variable for one test, write a factory in your test file that calls `with_env`, then name it in the test's attribute: -->
테스트 하나에 사용할 변수를 설정하려면 테스트 파일에 `with_env`를 호출하는 팩토리를 작성한 다음, 테스트의 속성에 해당 팩토리 이름을 지정하세요:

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
[Testing](testing.md#configuring-your-tests)는 `for_testing`이 설정하는 변수를 나열합니다.
