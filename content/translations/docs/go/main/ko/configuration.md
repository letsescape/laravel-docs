<!-- # Configuration -->
# Configuration

<!--
- [Introduction](#introduction)
- [Environment configuration](#environment-configuration)
    - [Determining the current environment](#determining-the-current-environment)
- [Accessing configuration values](#accessing-configuration-values)
- [The built-in settings](#the-built-in-settings)
- [Changing Laravel's configuration](#changing-laravels-configuration)
- [Your own settings](#your-own-settings)
- [Debug mode](#debug-mode)
- [The base path](#the-base-path)
- [Configuration in tests](#configuration-in-tests)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Environment configuration](#environment-configuration)
    - [Determining the current environment](#determining-the-current-environment)
- [Accessing configuration values](#accessing-configuration-values)
- [The built-in settings](#the-built-in-settings)
- [Changing Laravel's configuration](#changing-laravels-configuration)
- [Your own settings](#your-own-settings)
- [Debug mode](#debug-mode)
- [The base path](#the-base-path)
- [Configuration in tests](#configuration-in-tests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Your application needs settings that differ between your machine and your servers, such as your database credentials, your mail server, and the keys for the services you call. Laravel reads most of these settings from environment variables, so you rarely need to write any configuration code. -->
애플리케이션에는 데이터베이스 인증 정보, 메일 서버, 호출하는 서비스의 키처럼 로컬 컴퓨터와 서버에서 서로 다른 설정이 필요합니다. Laravel은 이러한 설정 대부분을 환경 변수에서 읽으므로 설정 코드를 작성할 일은 거의 없습니다.

<!-- Laravel gives your code the settings as a typed `config.Config` struct. Each setting is a field, such as `cfg.App.Debug`, so a misspelled setting fails to compile instead of quietly reading an empty value. -->
Laravel은 타입이 지정된 `config.Config` 구조체로 코드에 설정을 제공합니다. 각 설정은 `cfg.App.Debug` 같은 필드이므로 설정 이름에 오타가 있으면 아무런 알림 없이 빈 값을 읽는 대신 컴파일에 실패합니다.

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- It's often helpful to have different settings depending on where your application runs. For example, you may use the memory cache on your machine and Redis in production. -->
애플리케이션이 실행되는 위치에 따라 설정을 다르게 지정하면 유용할 때가 많습니다. 예를 들어 로컬 컴퓨터에서는 메모리 캐시를 사용하고 프로덕션에서는 Redis를 사용할 수 있습니다.

<!-- Laravel reads environment variables from the process and from the `.env` file in your application's root directory. A new application includes a `.env.example` file with the most common variables, and `go run . key:generate` copies it to `.env` for you: -->
Laravel은 프로세스와 애플리케이션 루트 디렉터리의 `.env` 파일에서 환경 변수를 읽습니다. 새 애플리케이션에는 가장 일반적으로 쓰이는 변수가 담긴 `.env.example` 파일이 포함되며, `go run . key:generate` 명령이 이 파일을 `.env` 파일로 복사해 줍니다:

```ini
APP_NAME=Laravel
APP_ENV=local
APP_KEY=
APP_DEBUG=true
APP_URL=http://localhost:8000

DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- You may change the values in `.env` to match your machine, such as your local database's URL. When the process already has a variable that `.env` also sets, Laravel uses the process's value, so in production you may set your variables in your server's environment and skip the `.env` file entirely. When a command starts, Laravel also copies the `.env` file's variables into the process's environment, so a library that calls `os.Getenv`, such as a payment provider's SDK, sees them too. -->
로컬 데이터베이스 URL처럼 로컬 컴퓨터에 맞게 `.env`의 값을 변경할 수 있습니다. `.env`에서도 설정하는 변수가 프로세스에 이미 있으면 Laravel은 프로세스의 값을 사용하므로, 프로덕션에서는 서버 환경에 변수를 설정하고 `.env` 파일을 아예 사용하지 않아도 됩니다. 명령이 시작되면 Laravel은 `.env` 파일의 변수도 프로세스 환경으로 복사하므로, 결제 서비스 제공업체의 SDK처럼 `os.Getenv`를 호출하는 라이브러리에서도 이 변수들을 읽을 수 있습니다.

<!-- If you work with a team, keep `.env.example` up to date with placeholder values, so everyone can see which variables the application needs. -->
팀으로 작업한다면 모든 팀원이 애플리케이션에 필요한 변수를 알 수 있도록 `.env.example`에 플레이스홀더 값을 넣어 최신 상태로 유지하세요.

<!--
> [!WARNING]
> Your `.env` file holds secrets such as your encryption key and database password, so don't commit it to source control.
-->
> [!WARNING]
> `.env` 파일에는 암호화 키와 데이터베이스 비밀번호 같은 비밀 정보가 들어 있으므로 소스 관리에 커밋하지 마세요.

<!-- Wrap a value that contains spaces in double quotes. A value may refer to another variable as `${NAME}`. If a value contains a `$`, such as a password, place it in single quotes to keep it as written: -->
공백이 포함된 값은 큰따옴표로 감싸세요. 값에서 `${NAME}` 형식으로 다른 변수를 참조할 수 있습니다. 비밀번호처럼 값에 `$`가 포함되어 있다면, 작성한 그대로 유지되도록 작은따옴표로 감싸세요:

```ini
APP_NAME="My Application"
MAIL_FROM_NAME="${APP_NAME} Support"
DATABASE_URL='postgres://app:s3cr$t@127.0.0.1/app'
```

<!-- For a setting that is on or off, such as `APP_DEBUG`, Laravel reads `true`, `1`, `on`, and `yes` as on, and `false`, `0`, `off`, and `no` as off. An empty value, or `null`, counts as unset, so the setting keeps its default. -->
`APP_DEBUG`처럼 켜거나 끄는 설정의 경우, Laravel은 `true`, `1`, `on`, `yes`를 켜짐으로, `false`, `0`, `off`, `no`을 꺼짐으로 해석합니다. 빈 값이나 `null`은 설정되지 않은 것으로 간주하므로 해당 설정은 기본값을 유지합니다.

<!-- When a variable has a value that doesn't make sense, such as `APP_DEBUG=maybe`, your application refuses to start. The error lists every invalid variable at once, so you may fix them all in one pass: -->
변수에 `APP_DEBUG=maybe`처럼 올바르지 않은 값이 지정되어 있으면 애플리케이션이 시작되지 않습니다. 오류에는 잘못된 변수가 모두 한꺼번에 나열되므로 한 번에 모두 수정할 수 있습니다:

```text
config: APP_DEBUG is set to "maybe", which isn't true or false
config: SERVER_PORT is set to "http", which isn't a port from 1 to 65535
```

<a name="determining-the-current-environment"></a>
<!-- ### Determining the current environment -->
### Determining the current environment

<!-- The `APP_ENV` variable names the environment your application runs in. Set it to `local` on your machine and `production` on your servers. The `config` package has constants for `local`, `testing`, `staging`, and `production`, and you may use any other name you like. When `APP_ENV` isn't set, your application runs as `production`, so a server that forgets the variable still gets the careful behavior. -->
`APP_ENV` 변수는 애플리케이션이 실행되는 환경의 이름을 지정합니다. 개발자의 컴퓨터에서는 `local`로, 서버에서는 `production`로 설정하세요. `config` 패키지에는 `local`, `testing`, `staging`, `production`에 대한 상수가 있으며, 원하는 다른 이름을 사용해도 됩니다. `APP_ENV`이 설정되지 않으면 애플리케이션은 `production`으로 실행되므로, 서버에서 변수 설정을 잊더라도 신중하게 동작합니다.

<!-- Laravel is more careful in production. For example, commands that can destroy data, such as [`migrate`](migrations.md#running-migrations-in-production), ask you to confirm before they run. You may also [run scheduled tasks](scheduling.md#additional-constraints) only in certain environments. Your tests always run in the `testing` environment. -->
Laravel은 프로덕션 환경에서 더 신중하게 동작합니다. 예를 들어, [`migrate`](migrations.md#running-migrations-in-production)처럼 데이터를 파괴할 수 있는 명령은 실행 전에 확인을 요청합니다. 또한 특정 환경에서만 [run scheduled tasks](scheduling.md#additional-constraints)할 수도 있습니다. 테스트는 항상 `testing` 환경에서 실행됩니다.

<!-- You may check the environment anywhere your code has a context, such as in a handler. For example, this handler shows a preview of an email only on a developer's machine, and answers with a `404` everywhere else: -->
핸들러 내부처럼 코드에 컨텍스트가 있는 곳이라면 어디서든 환경을 확인할 수 있습니다. 예를 들어, 이 핸들러는 개발자의 컴퓨터에서만 이메일 미리보기를 표시하고, 그 외의 모든 곳에서는 `404`로 응답합니다:

```go
package emails

import (
	"net/http"

	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/web"
)

func Preview(r *web.Request) *web.Response {
	if config.From(r).App.Env != config.Local {
		return web.Abort(http.StatusNotFound)
	}

	return web.HTML("<h1>Welcome aboard</h1>")
}
```

<a name="accessing-configuration-values"></a>
<!-- ## Accessing configuration values -->
## Accessing configuration values

<!-- You may read your configuration anywhere in your application, such as in a handler, a middleware, a job, a listener, or a command, by calling `config.From` with a [context](context.md). Each part of the framework has its own section, such as `App`, `Session`, or `Mail`, and each setting is a field on that section. In a handler, pass the request: -->
핸들러, 미들웨어, 작업, 리스너, 명령 등 애플리케이션의 어느 곳에서든 [context](context.md)을 전달하여 `config.From`를 호출하면 설정을 읽을 수 있습니다. 프레임워크의 각 부분에는 `App`, `Session`, `Mail` 같은 자체 섹션이 있으며, 각 설정은 해당 섹션의 필드입니다. 핸들러에서는 요청을 전달하세요:

```go
name := config.From(r).App.Name
lifetime := config.From(r).Session.Lifetime
```

<!-- The code that registers your routes and middleware runs while Laravel builds the application, before any request arrives, so it has no context to pass. Instead, the functions that [register routes](routing.md) and [customize your middleware](middleware.md#customizing-the-defaults) receive the configuration as their second argument. Your [schedule](scheduling.md#defining-schedules) function receives a context that carries the application, so it reads the configuration with `config.From(ctx)`. -->
라우트와 미들웨어를 등록하는 코드는 요청이 도착하기 전, Laravel이 애플리케이션을 구성하는 동안 실행되므로 전달할 컨텍스트가 없습니다. 대신 [register routes](routing.md) 및 [customize your middleware](middleware.md#customizing-the-defaults)하는 함수는 두 번째 인수로 설정을 받습니다. [schedule](scheduling.md#defining-schedules) 함수는 애플리케이션을 담고 있는 컨텍스트를 받으므로 `config.From(ctx)`로 설정을 읽습니다.

<!-- Treat the configuration as read-only once the application is built. Every request shares the same `config.Config`, so a handler that changed a field would change the setting for every other request too. -->
애플리케이션이 빌드된 후에는 구성을 읽기 전용으로 취급하세요. 모든 요청이 동일한 `config.Config`를 공유하므로, 핸들러가 필드를 변경하면 다른 모든 요청에도 해당 설정 변경이 적용됩니다.

<a name="the-built-in-settings"></a>
<!-- ## The built-in settings -->
## The built-in settings

<!-- Laravel's `config.Config` has a section for each part of the framework, and each field reads an environment variable. These are the settings most applications change: -->
Laravel의 `config.Config`에는 프레임워크의 각 부분에 해당하는 섹션이 있으며, 각 필드는 환경 변수를 읽습니다. 다음은 대부분의 애플리케이션에서 변경하는 설정입니다:

<!--
| Field | Variable | Default | What it sets |
| --- | --- | --- | --- |
| `App.Name` | `APP_NAME` | `Laravel` | Your application's name. |
| `App.Env` | `APP_ENV` | `production` | The [environment](#determining-the-current-environment) your application runs in. |
| `App.Debug` | `APP_DEBUG` | `false` | Whether error pages show details. |
| `App.URL` | `APP_URL` | `http://localhost` | The URL your application is served at. |
| `App.Key` | `APP_KEY` | none | The [encryption key](encryption.md#configuration). |
| `Server.Host` | `SERVER_HOST` | `127.0.0.1` | The address the server listens on. |
| `Server.Port` | `SERVER_PORT` | `8000` | The port the server listens on. |
| `Server.ShutdownTimeout` | `SERVER_SHUTDOWN_TIMEOUT` | `20` seconds | How long requests in progress may take to finish when the server [stops](lifecycle.md#shutting-down). |
| `Database.URL` | `DATABASE_URL` | none | The [database](database.md#configuration) to connect to. |
| `Session.Driver` | `SESSION_DRIVER` | `cookie` | Where [session](session.md#configuration) data is kept. |
| `Session.Lifetime` | `SESSION_LIFETIME` | `120` minutes | How long an idle session lasts. |
| `Cache.Store` | `CACHE_STORE` | `memory` | Where the [cache](cache.md#configuration) keeps its values. |
| `Filesystems.Default` | `FILESYSTEM_DISK` | `local` | The default [storage disk](filesystem.md#configuration). |
| `Log.Level` | `LOG_LEVEL` | `info` | The lowest [log level](logging.md#log-levels) that Laravel writes. |
| `Log.Format` | `LOG_FORMAT` | `text` | Whether log lines are `text` or `json`. |
| `Log.Channels` | `LOG_CHANNEL` | `stderr` | Where Laravel writes [log lines](logging.md#channels): `stderr`, `stdout`, `daily`, or a comma-separated list of them. |
| `Inertia.SSR` | `INERTIA_SSR` | `false` | Whether Inertia pages [render on the server](inertia.md#server-side-rendering) first. |
| `Mail.Mailer` | `MAIL_MAILER` | `log` | The [mailer](mail.md#mailers) that sends your email. |
| `Mail.FromAddress` | `MAIL_FROM_ADDRESS` | `hello@example.com` | The sender of every email that doesn't name its own. |
| `Queue.Default` | `QUEUE_CONNECTION` | `database` when `DATABASE_URL` is set, otherwise `sync` | The connection that Laravel pushes [jobs](queues.md#connections-and-queues) to. |
| `Redis.Connections["default"]` | `REDIS_URL`, `REDIS_DB` | `redis://127.0.0.1:6379`, database 0 | The [Redis connection](redis.md#connections) that your code, [sessions](session.md#redis-sessions), and the [redis queue](queues.md#redis) use. |
| `Tracing.Endpoint` | `OTEL_EXPORTER_OTLP_ENDPOINT` | none | The address Laravel exports [traces](tracing.md#exporting-traces) to, with `/v1/traces` added. |
-->
| 필드 | 변수 | 기본값 | 설정 내용 |
| --- | --- | --- | --- |
| `App.Name` | `APP_NAME` | `Laravel` | 애플리케이션의 이름. |
| `App.Env` | `APP_ENV` | `production` | 애플리케이션이 실행되는 [environment](#determining-the-current-environment). |
| `App.Debug` | `APP_DEBUG` | `false` | 오류 페이지에 세부 정보를 표시할지 여부. |
| `App.URL` | `APP_URL` | `http://localhost` | 애플리케이션이 제공되는 URL입니다. |
| `App.Key` | `APP_KEY` | 없음 | [encryption key](encryption.md#configuration). |
| `Server.Host` | `SERVER_HOST` | `127.0.0.1` | 서버가 수신 대기하는 주소. |
| `Server.Port` | `SERVER_PORT` | `8000` | 서버가 수신 대기하는 포트. |
| `Server.ShutdownTimeout` | `SERVER_SHUTDOWN_TIMEOUT` | `20`초 | 서버가 [stops](lifecycle.md#shutting-down)할 때 진행 중인 요청이 완료될 때까지 허용되는 시간입니다. |
| `Database.URL` | `DATABASE_URL` | 없음 | 연결할 [database](database.md#configuration). |
| `Session.Driver` | `SESSION_DRIVER` | `cookie` | [session](session.md#configuration) 데이터가 저장되는 위치. |
| `Session.Lifetime` | `SESSION_LIFETIME` | `120`분 | 유휴 세션의 지속 시간. |
| `Cache.Store` | `CACHE_STORE` | `memory` | [cache](cache.md#configuration)이(가) 값을 저장하는 위치. |
| `Filesystems.Default` | `FILESYSTEM_DISK` | `local` | 기본 [storage disk](filesystem.md#configuration). |
| `Log.Level` | `LOG_LEVEL` | `info` | Laravel이 기록하는 가장 낮은 [log level](logging.md#log-levels). |
| `Log.Format` | `LOG_FORMAT` | `text` | 로그 줄이 `text`인지 `json`인지 여부. |
| `Log.Channels` | `LOG_CHANNEL` | `stderr` | Laravel이 [log lines](logging.md#channels)을 기록하는 위치: `stderr`, `stdout`, `daily` 또는 이들을 쉼표로 구분한 목록. |
| `Inertia.SSR` | `INERTIA_SSR` | `false` | Inertia 페이지가 먼저 [render on the server](inertia.md#server-side-rendering)하는지 여부. |
| `Mail.Mailer` | `MAIL_MAILER` | `log` | 이메일을 보내는 [mailer](mail.md#mailers). |
| `Mail.FromAddress` | `MAIL_FROM_ADDRESS` | `hello@example.com` | 발신자를 별도로 지정하지 않은 모든 이메일의 발신자. |
| `Queue.Default` | `QUEUE_CONNECTION` | `DATABASE_URL`이 설정된 경우 `database`, 그렇지 않으면 `sync` | Laravel이 [jobs](queues.md#connections-and-queues)을 푸시하는 연결. |
| `Redis.Connections["default"]` | `REDIS_URL`, `REDIS_DB` | `redis://127.0.0.1:6379`, 데이터베이스 0 | 코드, [sessions](session.md#redis-sessions) 및 [redis queue](queues.md#redis)에서 사용하는 [Redis connection](redis.md#connections). |
| `Tracing.Endpoint` | `OTEL_EXPORTER_OTLP_ENDPOINT` | 없음 | Laravel이 [traces](tracing.md#exporting-traces)을 내보내는 주소로, `/v1/traces`이 추가됩니다. |

<!-- The `config` package's documentation lists every field with the variable it reads, and each feature's guide covers its own settings. -->
`config` 패키지 문서에는 모든 필드와 각 필드가 읽는 변수가 나열되어 있으며, 각 기능의 가이드에서는 해당 기능의 설정을 다룹니다.

<a name="changing-laravels-configuration"></a>
<!-- ## Changing Laravel's configuration -->
## Changing Laravel's configuration

<!-- Environment variables cover most settings, but a few settings need code, such as a second database connection or a storage disk of your own. For those, give your options a `Configure` function in `bootstrap/app.go`. Laravel calls `Configure` with the configuration it built from your environment, and your function changes the fields it needs: -->
대부분의 설정은 환경 변수로 처리할 수 있지만, 두 번째 데이터베이스 연결이나 사용자 정의 스토리지 디스크와 같은 일부 설정에는 코드가 필요합니다. 이러한 설정을 위해 `bootstrap/app.go`에서 옵션에 `Configure` 함수를 지정하세요. Laravel은 환경에서 구성한 설정을 전달하여 `Configure`를 호출하고, 이 함수는 필요한 필드를 변경합니다:

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"
)

func Options() laravel.Options {
	return laravel.Options{
		Configure: configure,
		// ...
	}
}

func configure(cfg *config.Config, env *config.Env) {
	cfg.Database.Connections = map[string]config.Connection{
		"reporting": {URL: env.String("REPORTING_DATABASE_URL", "")},
	}
	cfg.Filesystems.Disks["documents"] = config.LocalDisk{Root: "storage/app/documents"}
}
```

<!-- In this example, `configure` adds a `reporting` database connection and a `documents` disk. It reads `REPORTING_DATABASE_URL` from `env`, as [your own settings](#your-own-settings) do, and if `configure` reads a variable it can't parse, your application stops before it starts and lists the problem with Laravel's own errors. Each feature's guide shows the fields you may set here, such as [named database connections](database.md#using-more-than-one-database) and [storage disks](filesystem.md#configuration). -->
이 예제에서 `configure`는 `reporting` 데이터베이스 연결과 `documents` 디스크를 추가합니다. [your own settings](#your-own-settings)과 마찬가지로 `env`에서 `REPORTING_DATABASE_URL`를 읽으며, `configure`가 파싱할 수 없는 변수를 읽으면 애플리케이션은 시작하기 전에 중단되고 해당 문제를 Laravel 자체 오류와 함께 나열합니다. 각 기능의 가이드에서는 [named database connections](database.md#using-more-than-one-database) 및 [storage disks](filesystem.md#configuration) 등 여기서 설정할 수 있는 필드를 보여 줍니다.

<!-- Laravel runs `configure` in your tests too, on the [test configuration](#configuration-in-tests). Your tests keep their own database and environment, and still have the connections and disks that `configure` adds. -->
Laravel은 테스트에서도 [test configuration](#configuration-in-tests)에 대해 `configure`를 실행합니다. 테스트는 자체 데이터베이스와 환경을 유지하면서도 `configure`가 추가하는 연결과 디스크를 사용할 수 있습니다.

<a name="your-own-settings"></a>
<!-- ## Your own settings -->
## Your own settings

<!-- When your application calls a third-party service such as Stripe, it needs the service's key, and perhaps settings of its own, such as the currency to charge in. Read those settings from the same environment Laravel reads, so they come from `.env` on your machine and from the process's environment on your servers. -->
애플리케이션에서 Stripe와 같은 타사 서비스를 호출할 때는 해당 서비스의 키가 필요하며, 결제에 사용할 통화와 같은 자체 설정이 필요할 수도 있습니다. Laravel이 읽는 것과 동일한 환경에서 이러한 설정을 읽으세요. 그러면 로컬 컴퓨터에서는 `.env`에서, 서버에서는 프로세스 환경에서 설정을 가져옵니다.

<!-- Laravel passes that environment to `services.New`, the function that builds your application's [services](structure.md#the-services-directory). Read each setting where you build the service that uses it. For example, to add a billing client, add a field to `Services` and set it from the environment in `services/services.go`: -->
Laravel은 애플리케이션의 [services](structure.md#the-services-directory)를 구성하는 함수인 `services.New`에 해당 환경을 전달합니다. 각 설정은 그 설정을 사용하는 서비스를 구성하는 곳에서 읽으세요. 예를 들어 결제 클라이언트를 추가하려면 `Services`에 필드를 추가하고 `services/services.go`에서 환경의 값으로 설정하세요:

```go
package services

import (
	"context"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"

	"app/billing"
)

type Services struct {
	Billing *billing.Client
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		Billing: billing.NewClient(
			env.String("STRIPE_KEY", ""),
			env.String("BILLING_CURRENCY", "usd"),
		),
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
```

<!-- Here `app/billing` stands for a package of your own. New applications already have the `From` function, which returns your services from a context. -->
여기서 `app/billing`는 사용자 정의 패키지를 나타냅니다. 새 애플리케이션에는 컨텍스트에서 서비스를 반환하는 `From` 함수가 이미 있습니다.

<!-- The `String`, `Int`, and `Bool` methods return the fallback you give them when the variable isn't set, and `List` splits a comma-separated value into a slice. If a variable holds a value they can't read, such as `BILLING_RETRIES=many` for `Int`, they also return the fallback, and your application refuses to start with an error that lists every invalid variable your services read. For a setting with a type of its own, such as a length of time, `config.Value` takes a function that parses the variable's text: -->
`String`, `Int`, `Bool` 메서드는 변수가 설정되지 않았을 때 지정한 대체 값을 반환하고, `List`는 쉼표로 구분된 값을 슬라이스로 나눕니다. `Int`에 대한 `BILLING_RETRIES=many`처럼 변수에 읽을 수 없는 값이 들어 있는 경우에도 대체 값을 반환하며, 애플리케이션은 서비스가 읽은 모든 잘못된 변수를 나열하는 오류와 함께 시작을 거부합니다. 시간 길이처럼 고유한 타입을 갖는 설정의 경우, `config.Value`는 변수의 텍스트를 파싱하는 함수를 받습니다:

```go
timeout := config.Value(env, "BILLING_TIMEOUT", 10*time.Second, time.ParseDuration)
```

<!-- Give a secret such as `STRIPE_KEY` an empty fallback, and have the code that uses the secret return an error that names the variable when it's empty. Don't make `services.New` fail when a secret is missing. Laravel builds your services for every command, so on a fresh clone with no `.env` file yet, `key:generate` would fail before it could create one. -->
`STRIPE_KEY` 같은 비밀 값에는 빈 대체 값을 지정하고, 비밀 값을 사용하는 코드에서 값이 비어 있으면 변수 이름을 명시하는 오류를 반환하도록 하세요. 비밀 값이 없다고 해서 `services.New`이 실패하게 하지 마세요. Laravel은 모든 명령에서 서비스를 구성하므로, 새로 복제하여 아직 `.env` 파일이 없는 상태에서는 `key:generate`이 파일을 생성하기도 전에 실패하게 됩니다.

<!-- Your code reaches its settings through the services. `services.From` returns them from the context your code receives, so a [handler](handlers.md#handlers-with-dependencies) passes `r`, and a [job](queues.md#services-in-jobs), a command, or a listener passes its `ctx`. For example, this handler lists the invoices from the billing client: -->
코드는 서비스를 통해 설정에 접근합니다. `services.From`은 코드가 받은 컨텍스트에서 서비스를 반환하므로, [handler](handlers.md#handlers-with-dependencies)는 `r`을 전달하고, [job](queues.md#services-in-jobs), 명령 또는 리스너는 자신의 `ctx`를 전달합니다. 예를 들어, 이 핸들러는 청구 클라이언트에서 청구서 목록을 가져옵니다:

```go
package invoices

import (
	"github.com/laravel/go-framework/web"

	"app/services"
)

func Index(r *web.Request) *web.Response {
	invoices, err := services.From(r).Billing.Invoices(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(invoices)
}
```

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- `APP_DEBUG` controls how much the visitor sees when something goes wrong. With debug mode on, a server error's [error page](errors.md#debug-mode) shows the error's message and type, and a panic's stack. With debug mode off, the page says only "Server Error". Your application's `.env.example` turns debug mode on for local development, and debug mode stays off unless you turn it on. -->
`APP_DEBUG`는 문제가 발생했을 때 방문자에게 표시되는 정보의 양을 제어합니다. 디버그 모드를 켜면 서버 오류의 [error page](errors.md#debug-mode)에 오류 메시지와 유형, 패닉의 스택이 표시됩니다. 디버그 모드를 끄면 페이지에 "서버 오류"만 표시됩니다. 애플리케이션의 `.env.example`는 로컬 개발을 위해 디버그 모드를 켜며, 직접 켜지 않으면 디버그 모드는 꺼진 상태로 유지됩니다.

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
애플리케이션은 파일을 `public` 및 `storage` 디렉터리에 저장합니다. 이 디렉터리 중 하나에 있는 파일의 경로를 구성하려면 `App` 섹션의 `StoragePath` 및 `PublicPath` 메서드를 사용하세요. 이 메서드는 인수를 디렉터리 경로에 결합합니다:

```go
invoice := config.From(ctx).App.StoragePath("app", "invoices", "1234.pdf")
logo := config.From(ctx).App.PublicPath("images", "logo.svg")
```

<!-- Laravel looks for these directories in your application's base path, and resolves the relative paths you give to [`web.File` and `web.Download`](responses.md#files) against the base path too. While you develop, the base path is the directory that holds your `go.mod` file, whichever directory you run `go run` or `go test` from. A deployed binary has no `go.mod` file beside it, so its base path is the directory you start it from. -->
Laravel은 애플리케이션의 기본 경로에서 이 디렉터리들을 찾으며, [`web.File` and `web.Download`](responses.md#files)에 전달한 상대 경로도 기본 경로를 기준으로 해석합니다. 개발 중에는 어느 디렉터리에서 `go run` 또는 `go test`를 실행하든 `go.mod` 파일이 있는 디렉터리가 기본 경로입니다. 배포된 바이너리 옆에는 `go.mod` 파일이 없으므로, 바이너리를 실행한 디렉터리가 기본 경로가 됩니다.

<!-- If a process manager starts your binary from somewhere else, set `APP_BASE_PATH` to the directory that holds `public` and `storage`: -->
프로세스 관리자가 다른 위치에서 바이너리를 실행한다면, `APP_BASE_PATH`를 `public` 및 `storage`가 있는 디렉터리로 설정하세요:

```ini
APP_BASE_PATH=/var/www/app
```

<!-- You may set `APP_BASE_PATH` in your `.env` file, too. Laravel still reads `.env` from the directory that holds `go.mod`, or from the directory you start a deployed binary in, rather than from the base path. -->
`.env` 파일에서도 `APP_BASE_PATH`를 설정할 수 있습니다. 이 경우에도 Laravel은 기본 경로가 아니라 `go.mod`가 있는 디렉터리 또는 배포된 바이너리를 실행한 디렉터리에서 `.env`를 읽습니다.

<a name="configuration-in-tests"></a>
<!-- ## Configuration in tests -->
## Configuration in tests

<!-- Your tests shouldn't depend on the `.env` file of the machine they run on. So [`laraveltest.New`](testing.md#configuring-your-tests) ignores `.env` and builds your application with a configuration made for tests: the environment is `testing`, debug mode is on, each test gets a new encryption key, and sessions are kept in memory. -->
테스트는 실행되는 머신의 `.env` 파일에 의존해서는 안 됩니다. 따라서 [`laraveltest.New`](testing.md#configuring-your-tests)는 `.env`를 무시하고 테스트용 구성으로 애플리케이션을 빌드합니다. 환경은 `testing`이고, 디버그 모드는 켜져 있으며, 각 테스트에는 새로운 암호화 키가 제공되고, 세션은 메모리에 보관됩니다.

<!-- To test behavior that depends on a setting, start from `laraveltest.Config` and change the field. For example, this test checks that the welcome page shows the application's name: -->
설정에 따라 달라지는 동작을 테스트하려면 `laraveltest.Config`를 바탕으로 해당 필드를 변경하세요. 예를 들어, 다음 테스트는 환영 페이지에 애플리케이션 이름이 표시되는지 확인합니다:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/laraveltest"

	"app/bootstrap"
)

func TestTheWelcomePageShowsTheApplicationName(t *testing.T) {
	options := bootstrap.Options()
	options.Config = laraveltest.Config()
	options.Config.App.Name = "Bookings"

	client := laraveltest.New(t, options)

	client.Get("/").AssertOK().AssertProp("name", "Bookings")
}
```
