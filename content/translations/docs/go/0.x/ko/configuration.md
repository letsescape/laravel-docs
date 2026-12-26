<!-- # Configuration -->
# Configuration

- [Introduction](#introduction)
- [Environment configuration](#environment-configuration)
    - [Determining the current environment](#determining-the-current-environment)
    - [The built-in settings](#the-built-in-settings)
- [Changing Laravel's configuration](#changing-laravels-configuration)
    - [Reading environment variables](#reading-environment-variables)
    - [Accessing configuration values](#accessing-configuration-values)
- [Your own settings](#your-own-settings)
- [Debug mode](#debug-mode)
- [The base path](#the-base-path)
- [Configuration in tests](#configuration-in-tests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Your application needs settings that differ between your machine and your servers, such as your database credentials, your mail server, and the keys for the services you call. Laravel reads most of these settings from environment variables, so you rarely need to write any configuration code. -->
애플리케이션에는 데이터베이스 자격 증명, 메일 서버, 호출하는 서비스의 키처럼 로컬 컴퓨터와 서버에서 서로 다른 설정이 필요합니다. Laravel은 이러한 설정 대부분을 환경 변수에서 읽으므로 설정 코드를 작성할 일은 거의 없습니다.

<!-- When a setting needs more than a variable (like a second database connection), you change it in a `Configure` function of your own. Laravel gives your code its settings as a typed `config.Config` struct, so a misspelled setting fails to compile instead of quietly reading an empty value. -->
변수만으로는 충분하지 않은 설정(예: 두 번째 데이터베이스 연결)은 직접 작성한 `Configure` 함수에서 변경합니다. Laravel은 타입이 지정된 `config.Config` 구조체로 코드에 설정을 제공하므로, 설정 이름에 오타가 있으면 빈 값을 조용히 읽는 대신 컴파일에 실패합니다.

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- It's often helpful to have different settings depending on where your application runs. For example, you may use the memory cache on your machine and Redis in production. -->
애플리케이션이 실행되는 위치에 따라 다른 설정을 사용하면 유용합니다. 예를 들어 로컬 컴퓨터에서는 메모리 캐시를 사용하고 운영 환경에서는 Redis를 사용할 수 있습니다.

<!-- Laravel reads your environment variables from the `.env` file in your application's root directory. A new application includes a `.env.example` file with the most common variables, and the installer copies it to `.env` for you. If you work with a team, keep `.env.example` up to date with placeholder values, so everyone can see which variables the application needs. -->
Laravel은 애플리케이션의 루트 디렉터리에 있는 `.env` 파일에서 환경 변수를 읽습니다. 새 애플리케이션에는 가장 일반적인 변수가 포함된 `.env.example` 파일이 있으며, 설치 프로그램이 이 파일을 `.env` 파일로 복사해 줍니다. 팀으로 작업한다면 애플리케이션에 어떤 변수가 필요한지 모두가 알 수 있도록 `.env.example` 파일을 플레이스홀더 값으로 최신 상태로 유지하세요.

<!-- Variables set by your server or process manager take precedence over `.env`, so in production you may set them there instead. When your application starts, Laravel also copies the `.env` file's variables into the process's environment, so a library that calls `os.Getenv` (like a payment provider's SDK) sees them too. -->
서버나 프로세스 관리자가 설정한 변수는 `.env`보다 우선하므로, 프로덕션에서는 대신 해당 위치에 변수를 설정할 수 있습니다. 애플리케이션이 시작되면 Laravel은 `.env` 파일의 변수도 프로세스 환경에 복사하므로, `os.Getenv`를 호출하는 라이브러리(예: 결제 서비스 제공업체의 SDK)에서도 이 변수를 읽을 수 있습니다.

<!--
> [!WARNING]
> Your `.env` file holds secrets like your encryption key and database password, so don't commit it to source control.
-->
> [!WARNING]
> `.env` 파일에는 암호화 키와 데이터베이스 비밀번호 같은 비밀 정보가 들어 있으므로 소스 관리에 커밋하지 마세요.

<!-- Wrap a value that contains spaces in double quotes. A value may refer to another variable as `${NAME}`. If a value contains a `$` (like a password), place it in single quotes to keep it as written: -->
공백이 포함된 값은 큰따옴표로 감싸세요. 값에서 `${NAME}` 형식으로 다른 변수를 참조할 수 있습니다. 값에 `$`가 포함되어 있다면(예: 비밀번호), 작성한 그대로 유지되도록 작은따옴표로 감싸세요:

```ini
APP_NAME="My Application"
MAIL_FROM_NAME="${APP_NAME} Support"
DATABASE_URL='postgres://app:s3cr$t@127.0.0.1/app'
```

<a name="determining-the-current-environment"></a>
<!-- ### Determining the current environment -->
### Determining the current environment

<!-- The `APP_ENV` variable names the environment your application runs in. Set it to `local` on your machine and `production` on your servers. When `APP_ENV` isn't set, your application runs as `production`. -->
`APP_ENV` 변수는 애플리케이션의 실행 환경 이름을 지정합니다. 로컬 컴퓨터에서는 `local`, 서버에서는 `production`으로 설정합니다. `APP_ENV`를 설정하지 않으면 `production`으로 실행됩니다.

<!-- Laravel is more careful in production. For example: -->
Laravel은 프로덕션에서 더 신중하게 동작합니다. 예를 들면 다음과 같습니다:

<!--
- Commands that can destroy data, like [`migrate`](migrations.md#running-migrations-in-production), ask you to confirm before they run.
- Laravel [only answers requests](middleware.md#trusting-hosts) for the host in your `APP_URL` and its subdomains.
-->
- [`migrate`](migrations.md#running-migrations-in-production)처럼 데이터를 삭제할 수 있는 명령은 실행 전에 확인을 요청합니다.
- Laravel은 `APP_URL`에 지정된 호스트와 그 하위 도메인에 대해서만 [only answers requests](middleware.md#trusting-hosts).

<!-- You may also [run scheduled tasks](scheduling.md#additional-constraints) only in certain environments. Your tests always run in the `testing` environment. -->
특정 환경에서만 [run scheduled tasks](scheduling.md#additional-constraints)할 수도 있습니다. 테스트는 항상 `testing` 환경에서 실행됩니다.

<!-- You may check the environment anywhere your code has a context, like a handler. The `config` package has constants for `local`, `testing`, `staging`, and `production`: -->
핸들러처럼 코드에 컨텍스트가 있는 곳이라면 어디서든 환경을 확인할 수 있습니다. `config` 패키지에는 `local`, `testing`, `staging`, `production`에 대한 상수가 있습니다:

```go
env := config.From(r).App.Env

if env == config.Local {
	// The environment is local...
}

if env == config.Local || env == config.Staging {
	// The environment is either local or staging...
}
```

<a name="the-built-in-settings"></a>
<!-- ### The built-in settings -->
### The built-in settings

<!-- Each part of the framework has a section of `config.Config`, and each of its fields reads an environment variable. These are the settings most applications change: -->
프레임워크의 각 부분에는 `config.Config`의 대응 섹션이 있고 각 필드는 환경 변수를 읽습니다. 대부분의 애플리케이션이 변경하는 설정은 다음과 같습니다.

<!--
| Field | Variable | Default | What it sets |
| --- | --- | --- | --- |
| `App.Name` | `APP_NAME` | `Laravel` | Your application's name. |
| `App.Env` | `APP_ENV` | `production` | The [environment](#determining-the-current-environment) your application runs in. |
| `App.Debug` | `APP_DEBUG` | `false` | Whether error pages show [details](#debug-mode). |
| `App.URL` | `APP_URL` | `http://localhost` | The URL your application is served at. |
| `App.Key` | `APP_KEY` | none | The [encryption key](encryption.md#configuration). |
| `Server.Host` | `SERVER_HOST` | `127.0.0.1` | The address the server listens on. |
| `Server.Port` | `SERVER_PORT` | `8000` | The port the server listens on. |
| `Database.URL` | `DATABASE_URL` | none | The [database](database.md#configuration) to connect to. |
| `Database.WriteURL` | `DB_WRITE_URL` | `DATABASE_URL` | The database that writes and transactions use when the connection has [read replicas](database.md#read-and-write-connections). |
| `Database.ReadHosts` | `DB_READ_HOSTS` | none | The [read replicas](database.md#read-and-write-connections), as hosts or full URLs separated by commas. |
| `Database.Sticky` | `DB_STICKY` | `config.StickyAfterWrites` | Whether reads after a write use the primary [for the rest of the request](database.md#read-and-write-connections). Setting `DB_STICKY` to `false` sets it to `config.NeverSticky`. |
| `Session.Driver` | `SESSION_DRIVER` | `cookie` | Where [session](session.md#configuration) data is kept. |
| `Session.Lifetime` | `SESSION_LIFETIME` | `120` minutes | How long an idle session lasts. |
| `Cache.Store` | `CACHE_STORE` | `memory` | Where the [cache](cache.md#configuration) keeps its values. |
| `Cache.Connection` | `DB_CACHE_CONNECTION` | The default database | The [`database` cache store](cache.md#the-database-store)'s connection, one of [`cfg.Database.Connections`](database.md#using-more-than-one-database). |
| `Cache.LockConnection` | `DB_CACHE_LOCK_CONNECTION` | `Cache.Connection` | The connection for the `database` cache store's [locks](cache.md#atomic-locks). |
| `Filesystems.Default` | `FILESYSTEM_DISK` | `local` | The default [storage disk](filesystem.md#configuration). |
| `Log.Level` | `LOG_LEVEL` | `info` | The lowest [log level](logging.md#log-levels) that Laravel writes. |
| `Log.Channels` | `LOG_CHANNEL` | `stderr` | Where Laravel writes [log lines](logging.md#channels): `stderr`, `stdout`, `daily`, or a comma-separated list of them. |
| `Mail.Mailer` | `MAIL_MAILER` | `log` | The [mailer](mail.md#mailers) that sends your email. |
| `Queue.Default` | `QUEUE_CONNECTION` | `database` when `DATABASE_URL` is set, otherwise `sync` | The connection that Laravel pushes [jobs](queues.md#connections-and-queues) to. |
| `Redis.Connections["default"]` | `REDIS_URL` | `redis://127.0.0.1:6379` | The [Redis connection](redis.md#configuration) that your code, sessions, and queues use. |
| `Inertia.SSR` | `INERTIA_SSR` | `false` | Whether Inertia pages [render on the server](inertia.md#server-side-rendering) first. |
-->
| 필드 | 변수 | 기본값 | 설정 대상 |
| --- | --- | --- | --- |
| `App.Name` | `APP_NAME` | `Laravel` | 애플리케이션의 이름. |
| `App.Env` | `APP_ENV` | `production` | 애플리케이션이 실행되는 [environment](#determining-the-current-environment). |
| `App.Debug` | `APP_DEBUG` | `false` | 오류 페이지에 [details](#debug-mode)을 표시할지 여부. |
| `App.URL` | `APP_URL` | `http://localhost` | 애플리케이션이 제공되는 URL입니다. |
| `App.Key` | `APP_KEY` | 없음 | [encryption key](encryption.md#configuration). |
| `Server.Host` | `SERVER_HOST` | `127.0.0.1` | 서버가 수신 대기하는 주소입니다. |
| `Server.Port` | `SERVER_PORT` | `8000` | 서버가 수신 대기하는 포트. |
| `Database.URL` | `DATABASE_URL` | 없음 | 연결할 [database](database.md#configuration). |
| `Database.WriteURL` | `DB_WRITE_URL` | `DATABASE_URL` | 연결에 [read replicas](database.md#read-and-write-connections)이 있을 때 쓰기 작업과 트랜잭션이 사용하는 데이터베이스입니다. |
| `Database.ReadHosts` | `DB_READ_HOSTS` | 없음 | 쉼표로 구분된 호스트 또는 전체 URL 형식의 [read replicas](database.md#read-and-write-connections). |
| `Database.Sticky` | `DB_STICKY` | `config.StickyAfterWrites` | 쓰기 후 읽기에 기본 [for the rest of the request](database.md#read-and-write-connections)을 사용할지 여부입니다. `DB_STICKY`을 `false`로 설정하면 이 값이 `config.NeverSticky`로 설정됩니다. |
| `Session.Driver` | `SESSION_DRIVER` | `cookie` | [session](session.md#configuration) 데이터가 저장되는 위치. |
| `Session.Lifetime` | `SESSION_LIFETIME` | `120`분 | 유휴 세션이 유지되는 시간. |
| `Cache.Store` | `CACHE_STORE` | `memory` | [cache](cache.md#configuration)이 값을 저장하는 위치. |
| `Cache.Connection` | `DB_CACHE_CONNECTION` | 기본 데이터베이스 | [`database` cache store](cache.md#the-database-store)의 연결로, [`cfg.Database.Connections`](database.md#using-more-than-one-database) 중 하나입니다. |
| `Cache.LockConnection` | `DB_CACHE_LOCK_CONNECTION` | `Cache.Connection` | `database` 캐시 저장소의 [locks](cache.md#atomic-locks)에 사용할 연결입니다. |
| `Filesystems.Default` | `FILESYSTEM_DISK` | `local` | 기본 [storage disk](filesystem.md#configuration). |
| `Log.Level` | `LOG_LEVEL` | `info` | Laravel이 기록하는 가장 낮은 [log level](logging.md#log-levels). |
| `Log.Channels` | `LOG_CHANNEL` | `stderr` | Laravel이 [log lines](logging.md#channels)을 기록하는 위치: `stderr`, `stdout`, `daily` 또는 이들을 쉼표로 구분한 목록. |
| `Mail.Mailer` | `MAIL_MAILER` | `log` | 이메일을 전송하는 [mailer](mail.md#mailers). |
| `Queue.Default` | `QUEUE_CONNECTION` | `DATABASE_URL`이 설정된 경우 `database`, 그렇지 않으면 `sync` | Laravel이 [jobs](queues.md#connections-and-queues)을 푸시하는 연결. |
| `Redis.Connections["default"]` | `REDIS_URL` | `redis://127.0.0.1:6379` | 코드, 세션, 큐에서 사용하는 [Redis connection](redis.md#configuration). |
| `Inertia.SSR` | `INERTIA_SSR` | `false` | Inertia 페이지가 먼저 [render on the server](inertia.md#server-side-rendering)하는지 여부. |

<!-- The `config` package's documentation lists every field with the variable it reads, and each feature's guide covers its own settings. -->
`config` 패키지 문서는 모든 필드와 해당 환경 변수를 나열하며 각 기능의 가이드는 자체 설정을 설명합니다.

<a name="changing-laravels-configuration"></a>
<!-- ## Changing Laravel's configuration -->
## Changing Laravel's configuration

<!-- Environment variables cover most settings, but some need code, like a second database connection or a storage disk of your own. For those, give your options a `Configure` function in `bootstrap/app.go`. Laravel calls the function with the configuration it built from your environment, and the function changes only the fields it needs. -->
대부분의 설정은 환경 변수로 처리할 수 있지만, 두 번째 데이터베이스 연결이나 자체 스토리지 디스크 같은 일부 설정에는 코드가 필요합니다. 이런 경우에는 `bootstrap/app.go`에서 옵션에 `Configure` 함수를 지정하세요. Laravel은 환경에서 구성한 설정을 이 함수에 전달하여 호출하며, 함수는 필요한 필드만 변경합니다.

<!-- For example, to add a second database connection for a reporting database, add the connection to `cfg.Database.Connections`: -->
예를 들어, 보고용 데이터베이스에 대한 두 번째 데이터베이스 연결을 추가하려면 `cfg.Database.Connections`에 연결을 추가하세요:

```go
// bootstrap/app.go
package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
)

func Options() laravel.Options {
	return laravel.Options{
		Configure: configure,
		// ...
	}
}

func configure(cfg *config.Config, env *config.Env) {
	cfg.Database.Connections = map[string]config.Connection{
		"reporting": {URL: env.String("REPORTING_DATABASE_URL")},
	}
}
```

<!-- By the time `configure` runs, `cfg` already holds your default connection from `DATABASE_URL`, along with every other setting your environment sets. The [database guide](database.md#using-more-than-one-database) covers connections in detail. -->
`configure`가 실행될 때 `cfg`에는 `DATABASE_URL`의 기본 연결과 환경에서 지정한 나머지 설정이 이미 들어 있습니다. 연결의 자세한 내용은 [database guide](database.md#using-more-than-one-database)를 참고하세요.

<!-- Laravel runs `configure` in your tests too, on the [test configuration](#configuration-in-tests), so your tests have the same connections and disks as your application. -->
Laravel은 테스트에서도 [test configuration](#configuration-in-tests)에 대해 `configure`를 실행하므로 테스트가 애플리케이션과 같은 연결 및 디스크를 갖습니다.

<a name="reading-environment-variables"></a>
<!-- ### Reading environment variables -->
### Reading environment variables

<!-- The `configure` function reads variables through its `env` argument. If a variable is missing or empty (`SESSION_DOMAIN=`), `String` returns `""`, `Int` returns `0`, and `Bool` returns `false`: -->
`configure` 함수는 `env` 인수를 통해 변수를 읽습니다. 변수가 없거나 비어 있으면(`SESSION_DOMAIN=`) `String`는 `""`를, `Int`는 `0`을, `Bool`은 `false`을 반환합니다:

```go
domain := env.String("SESSION_DOMAIN")
retries := env.Int("IMPORT_RETRIES")
debug := env.Bool("APP_DEBUG")
```

<!-- You may pass a different default as the second argument: -->
두 번째 인수로 다른 기본값을 전달할 수 있습니다:

```go
name := env.String("APP_NAME", "Laravel")
lifetime := env.Int("SESSION_LIFETIME", 120)
secure := env.Bool("SESSION_SECURE_COOKIE", true)
```

<!-- Use `Require` for a variable your application can't start without. If it's missing, Laravel reports it alongside any other invalid variables at startup. To read a comma-separated value as a slice of strings, use `List`: -->
애플리케이션을 시작하는 데 반드시 필요한 변수에는 `Require`을 사용합니다. 해당 변수가 없으면 Laravel은 시작 시 다른 유효하지 않은 변수와 함께 이를 보고합니다. 쉼표로 구분된 값을 문자열 슬라이스로 읽으려면 `List`을 사용합니다:

```go
key := env.Require("STRIPE_KEY")
roles := env.List("ADMIN_ROLES") // ADMIN_ROLES=admin,editor gives ["admin", "editor"]
```

<!-- For a setting with a type of its own, such as a length of time, `env.Value` takes a function that parses the variable's text: -->
시간 길이처럼 별도 타입이 있는 설정에는 변수 텍스트를 파싱하는 함수를 `env.Value`에 전달합니다.

```go
timeout := env.Value("REPORTING_TIMEOUT", 10*time.Second, time.ParseDuration)
```

<!-- When a variable has a value that doesn't make sense (like `APP_DEBUG=maybe`), your application refuses to start and lists every problem, including those in the variables your own code reads: -->
변수에 유효하지 않은 값(예: `APP_DEBUG=maybe`)이 있으면 애플리케이션은 시작을 거부하고, 직접 작성한 코드에서 읽는 변수의 문제까지 포함해 모든 문제를 나열합니다:

```text
config: APP_DEBUG is set to "maybe", which isn't true or false
config: SERVER_PORT is set to "http", which isn't a port from 1 to 65535
```

<a name="accessing-configuration-values"></a>
<!-- ### Accessing configuration values -->
### Accessing configuration values

<!-- You may read your configuration anywhere in your application (handlers, middleware, jobs, or commands) by calling `config.From` with the [context](context.md) your code receives. Each part of the framework has its own section (`App`, `Session`, `Mail`, and so on), and each setting is a field on it. In a handler, pass the request: -->
코드에서 받은 [context](context.md)를 `config.From`에 전달하여 호출하면 애플리케이션 어디서든(핸들러, 미들웨어, 작업 또는 명령) 설정을 읽을 수 있습니다. 프레임워크의 각 부분에는 자체 섹션(`App`, `Session`, `Mail` 등)이 있으며, 각 설정은 해당 섹션의 필드입니다. 핸들러에서는 요청을 전달하세요:

```go
package welcome

import (
	"go.laravel.com/config"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	return web.Text("Welcome to " + config.From(r).App.Name)
}
```

<!-- Settings you add for your own application, like your Stripe key, live on your application's services instead, as [your own settings](#your-own-settings) describes. -->
Stripe 키처럼 애플리케이션을 위해 추가하는 설정은 [your own settings](#your-own-settings)에서 설명하는 대로 애플리케이션의 서비스에 저장됩니다.

<!-- The functions that register your [routes](routing.md) and [customize your middleware](middleware.md#customizing-the-defaults) are the exception. They run while Laravel builds your application, before any request arrives, so they have no context to pass to `config.From`. Instead, they receive the configuration as their second argument. The configuration is complete by then, so a routes function may use it to decide what to register, for example a route you only want on your machine: -->
[routes](routing.md)을 등록하고 [customize your middleware](middleware.md#customizing-the-defaults)하는 함수는 예외입니다. 이 함수들은 요청이 도착하기 전, Laravel이 애플리케이션을 구성하는 동안 실행되므로 `config.From`에 전달할 컨텍스트가 없습니다. 대신 두 번째 인수로 설정을 받습니다. 이 시점에는 설정이 완성되어 있으므로 라우트 함수는 이를 사용해 등록할 항목을 결정할 수 있습니다. 예를 들어 자신의 컴퓨터에서만 사용할 라우트를 등록할 수 있습니다:

```go
// routes/web.go
func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", welcome.Show)

	if cfg.App.Env == config.Local {
		route.Get("/mail-preview", mailpreview.Show)
	}
}
```

<!-- Every request shares the same `config.Config`, so treat it as read-only once your application is built. A handler that changed a field would change the setting for every other request too. -->
모든 요청이 같은 `config.Config`를 공유하므로 애플리케이션 구성이 끝나면 읽기 전용으로 취급하세요. 핸들러가 필드를 변경하면 다른 모든 요청의 설정도 바뀝니다.

<a name="your-own-settings"></a>
<!-- ## Your own settings -->
## Your own settings

<!-- When your application calls a third-party service like Stripe, it needs the service's key, and perhaps settings of its own, such as how long to wait for a response. Read those settings from the same environment Laravel reads, so they come from `.env` on your machine and from the process's environment on your servers. -->
애플리케이션에서 Stripe 같은 타사 서비스를 호출하려면 해당 서비스의 키가 필요하며, 응답을 기다리는 시간 같은 자체 설정도 필요할 수 있습니다. Laravel이 읽는 것과 동일한 환경에서 이러한 설정을 읽으세요. 그러면 자신의 컴퓨터에서는 `.env`에서, 서버에서는 프로세스 환경에서 설정을 가져옵니다.

<!-- Laravel passes that environment to `services.New`, the function in `services/services.go` that builds your application's [services](services.md). Read each setting where you build the service that uses it. For a few settings without a dedicated client, you may define a small struct directly in `services/services.go`, add a field to `Services`, and set it from the environment: -->
Laravel은 이 환경을 애플리케이션의 [services](services.md)을 빌드하는 `services/services.go`의 함수인 `services.New`에 전달합니다. 각 설정은 해당 설정을 사용하는 서비스를 빌드하는 곳에서 읽으세요. 전용 클라이언트 없이 몇 가지 설정만 사용하는 경우, `services/services.go`에 작은 구조체를 직접 정의하고 `Services`에 필드를 추가한 다음 환경에서 읽은 값으로 설정할 수 있습니다:

```go
// services/services.go
package services

import (
	"context"
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/config"
)

type Services struct {
	Stripe Stripe
}

type Stripe struct {
	// Key is Stripe's secret key.
	Key string
	// Timeout is how long to wait for Stripe before giving up.
	Timeout time.Duration
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		Stripe: Stripe{
			Key:     env.String("STRIPE_KEY"),
			Timeout: time.Duration(env.Int("STRIPE_TIMEOUT", 10)) * time.Second,
		},
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
```

<!-- New applications already have the `From` function, which returns your services from a context. The `env` argument has the same [methods](#reading-environment-variables) as `configure`'s. If a variable holds a value they can't read, for example `STRIPE_TIMEOUT=soon`, your application refuses to start and lists the problem. Once an integration grows into a full client of its own, move it to its own package and wire it in `services.New`, as the services guide's section on [organizing services as your application grows](services.md#organizing-services-as-your-application-grows) describes. -->
새 애플리케이션에는 컨텍스트에서 서비스를 반환하는 `From` 함수가 이미 있습니다. `env` 인수에는 `configure`의 인수와 동일한 [methods](#reading-environment-variables)가 있습니다. 변수에 이러한 메서드가 읽을 수 없는 값이 들어 있으면(예: `STRIPE_TIMEOUT=soon`), 애플리케이션은 시작을 거부하고 문제를 나열합니다. 통합 기능이 자체적인 완전한 클라이언트로 발전하면, 서비스 가이드의 [organizing services as your application grows](services.md#organizing-services-as-your-application-grows) 섹션에 설명된 대로 별도 패키지로 옮기고 `services.New`에서 연결하세요.

<!-- The `Timeout` field shows how to read a length of time. Environment variables hold plain text, so `time.Second` says that `STRIPE_TIMEOUT=30` means 30 seconds. Without the variable, the timeout is 10 seconds. The field always holds a `time.Duration` that you may pass straight to the [HTTP client](http-client.md), as the handler below does. -->
`Timeout` 필드는 시간 길이를 읽는 방법을 보여 줍니다. 환경 변수에는 일반 텍스트가 저장되므로, `time.Second`는 `STRIPE_TIMEOUT=30`가 30초를 의미하도록 합니다. 변수가 없으면 타임아웃은 10초입니다. 이 필드에는 항상 `time.Duration` 값이 저장되며, 아래 핸들러처럼 이 값을 [HTTP client](http-client.md)에 바로 전달할 수 있습니다.

<!-- To use your settings in a handler, pass the request to `services.From`: -->
핸들러에서 설정을 사용하려면 `services.From`에 요청을 전달합니다.

```go
package payments

import (
	"net/url"

	"go.laravel.com/httpclient"
	"go.laravel.com/web"

	"app/services"
)

func Store(r *web.Request) *web.Response {
	stripe := services.From(r).Stripe

	_, err := httpclient.Token(stripe.Key).
		Timeout(stripe.Timeout).
		Form(url.Values{"amount": {"2000"}, "currency": {"usd"}}).
		EnsureSuccessful().
		Post(r, "https://api.stripe.com/v1/payment_intents")
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- Elsewhere, like in a [job](queues.md#services-in-jobs) or a command, pass the `ctx` your code receives: -->
[job](queues.md#services-in-jobs) 또는 명령 같은 다른 곳에서는 코드가 받는 `ctx`를 전달하세요:

```go
key := services.From(ctx).Stripe.Key
```

<!--
> [!NOTE]
> Read a secret such as `STRIPE_KEY` with `env.String("STRIPE_KEY")` and return an error naming the variable when the code that needs it finds it empty. Laravel builds your services for every command, so failing in `services.New` would prevent `key:generate` from running on a fresh clone with no `.env` file yet.
-->
> [!NOTE]
> `STRIPE_KEY`과 같은 비밀값은 `env.String("STRIPE_KEY")`로 읽고, 이를 필요로 하는 코드가 값이 비어 있음을 발견하면 변수 이름을 명시하는 오류를 반환합니다. Laravel은 모든 명령어에 대해 서비스를 빌드하므로, `services.New`에서 실패하면 아직 `.env` 파일이 없는 새 클론에서 `key:generate`를 실행할 수 없게 됩니다.

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- `APP_DEBUG` controls how much the user sees when something goes wrong. With debug mode on, a server error's [error page](errors.md#debug-mode) shows the error's message and type, and a panic's stack. With debug mode off, the page says only "Server Error". Debug mode also picks up changes to your views without a restart. Your application's `.env.example` turns debug mode on for local development. -->
`APP_DEBUG`는 문제가 생겼을 때 사용자에게 표시할 정보량을 제어합니다. 디버그 모드가 켜져 있으면 서버 오류의 [error page](errors.md#debug-mode)에 오류 메시지와 타입, 패닉 스택이 표시됩니다. 꺼져 있으면 "Server Error"만 표시합니다. 디버그 모드는 재시작 없이 뷰 변경도 반영합니다. 애플리케이션의 `.env.example`은 로컬 개발을 위해 디버그 모드를 켭니다.

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. Debug pages can show your users sensitive details about your application.
-->
> [!WARNING]
> 프로덕션에서는 항상 `APP_DEBUG`를 `false`로 설정하세요. 디버그 페이지는 애플리케이션에 관한 민감한 세부 정보를 사용자에게 노출할 수 있습니다.

<a name="the-base-path"></a>
<!-- ## The base path -->
## The base path

<!-- Your application keeps its files in the `public` and `storage` directories. To build a path to a file in one of them, use the `App` section's `StoragePath` and `PublicPath` methods, which join their arguments onto the directory: -->
애플리케이션은 `public`과 `storage` 디렉터리에 파일을 보관합니다. 그 안의 파일 경로를 만들려면 인수를 디렉터리에 결합하는 `App` 섹션의 `StoragePath`와 `PublicPath` 메서드를 사용합니다.

```go
app := config.From(ctx).App

invoice := app.StoragePath("app", "invoices", "1234.pdf")
logo := app.PublicPath("images", "logo.svg")
```

<!-- Laravel looks for these directories in your application's base path, and resolves the relative paths you give to [`web.File` and `web.Download`](responses.md#files) against it too. While you develop, the base path is the directory that holds your `go.mod` file, whichever directory you run `laravel` or `go test` from. A deployed binary has no `go.mod` file beside it, so its base path is the directory you start it from. -->
Laravel은 애플리케이션의 기본 경로에서 이 디렉터리들을 찾으며 [`web.File` and `web.Download`](responses.md#files)에 전달한 상대 경로도 이를 기준으로 해석합니다. 개발 중에는 `laravel`이나 `go test`를 어느 디렉터리에서 실행하든 `go.mod`가 있는 디렉터리가 기본 경로입니다. 배포한 바이너리 옆에는 `go.mod`가 없으므로 바이너리를 시작한 디렉터리가 기본 경로입니다.

<!-- If a process manager starts your binary from somewhere else, set `APP_BASE_PATH` to the directory that holds `public` and `storage`: -->
프로세스 관리자가 다른 위치에서 바이너리를 시작한다면 `APP_BASE_PATH`를 `public`과 `storage`가 있는 디렉터리로 설정합니다.

```ini
APP_BASE_PATH=/var/www/app
```

<!-- You may set `APP_BASE_PATH` in your server's environment or in your `.env` file. Laravel still reads `.env` from the directory that holds `go.mod`, or from the directory you start a deployed binary in, rather than from the base path. -->
`APP_BASE_PATH`는 서버 환경이나 `.env` 파일에서 설정할 수 있습니다. Laravel은 기본 경로가 아니라 여전히 `go.mod`가 있는 디렉터리 또는 배포 바이너리를 시작한 디렉터리에서 `.env`를 읽습니다.

<a name="configuration-in-tests"></a>
<!-- ## Configuration in tests -->
## Configuration in tests

<!-- Each test gets a configuration of its own, so changing a setting in one test never affects another. Tests read your `.env` file (or `.env.testing` when present) and apply the overrides in `tests/tests.go`. The [testing guide](testing.md#configuring-your-tests) lists the overrides new applications start with. -->
각 테스트는 자체 설정을 가지므로 한 테스트의 변경이 다른 테스트에 영향을 주지 않습니다. 테스트는 `.env` 파일을 읽고 `.env.testing`이 있으면 대신 읽은 뒤 `tests/tests.go`의 재정의를 적용합니다. 새 애플리케이션의 기본 재정의는 [testing guide](testing.md#configuring-your-tests)에 나와 있습니다.

<!-- To change a variable for one test, pass `laraveltest.Env` to `tests.New`. It applies to both Laravel's settings and your [own settings](#your-own-settings). For example, this test checks that the welcome page shows the application's name: -->
한 테스트에서 변수를 바꾸려면 `tests.New`에 `laraveltest.Env`를 전달합니다. Laravel 설정과 [own settings](#your-own-settings)에 모두 적용됩니다. 예를 들어 다음 테스트는 환영 페이지에 애플리케이션 이름이 표시되는지 확인합니다.

```go
package feature_test

import (
	"testing"

	"go.laravel.com/laraveltest"

	"app/tests"
)

func TestTheWelcomePageShowsTheApplicationName(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"APP_NAME": "Bookings",
	}))

	client.Get("/").AssertOK().AssertProp("name", "Bookings")
}
```

<!-- `laraveltest.Env` changes only the variables you name. Every other setting keeps its value from `.env` and `tests/tests.go`. -->
`laraveltest.Env`는 지정한 변수만 바꿉니다. 나머지 설정은 `.env`와 `tests/tests.go`의 값을 유지합니다.
