<!-- # Package Development -->
# Package Development

- [Introduction](#introduction)
- [Creating a package](#creating-a-package)
- [The Register method](#the-register-method)
    - [What a package can add](#what-a-package-can-add)
    - [Registering additional packages](#registering-additional-packages)
    - [Custom registrar builders](#custom-registrar-builders)
- [Installing a package](#installing-a-package)
    - [Adding the module](#adding-the-module)
    - [Listing the package](#listing-the-package)
- [Configuration](#configuration)
- [Services](#services)
- [Routes](#routes)
- [Middleware](#middleware)
- [Views](#views)
- [Assets](#assets)
    - [Building assets with Vite](#building-assets-with-vite)
- [Migrations](#migrations)
    - [Seeders](#seeders)
- [Commands and scheduled tasks](#commands)
- [Feature flags](#feature-flags)
- [Errors](#errors)
- [Logging](#logging)
- [Checks at startup](#checks-at-startup)
- [Testing packages](#testing-packages)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Packages are the primary way to extend Laravel with reusable functionality, from a client for a payment provider to a full admin panel with its own routes, views, and database tables. -->
패키지는 재사용 가능한 기능으로 Laravel을 확장하는 주요 방법입니다. 결제 프로바이더의 클라이언트부터 자체 라우트, 뷰, 데이터베이스 테이블을 갖춘 완전한 관리자 패널까지 만들 수 있습니다.

<!-- General-purpose Go modules, such as an SDK for a payment provider, work in any Go program, and you add them with `go get` as usual. Laravel packages go further. A Laravel package is an ordinary Go module with a type that implements `laravel.Package`, and through that type's [`Register` method](#the-register-method) the package adds settings, services, routes, views, assets, and migrations to every application that installs it. -->
결제 프로바이더의 SDK 같은 범용 Go 모듈은 모든 Go 프로그램에서 동작하며 평소처럼 `go get`으로 추가합니다. Laravel 패키지는 그보다 더 많은 기능을 제공합니다. Laravel 패키지는 `laravel.Package`를 구현한 타입이 있는 일반 Go 모듈입니다. 해당 타입의 [`Register` method](#the-register-method)를 통해 설치하는 모든 애플리케이션에 설정, 서비스, 라우트, 뷰, 에셋, 마이그레이션을 추가합니다.

<!-- To illustrate each piece, we'll build `github.com/example/inspire`, a package that serves inspiring quotes with its own settings, service, routes, middleware, view, and stylesheet. -->
각 부분을 설명하기 위해 자체 설정, 서비스, 라우트, 미들웨어, 뷰, 스타일시트로 영감을 주는 명언을 제공하는 패키지 `github.com/example/inspire`를 만들겠습니다.

<a name="creating-a-package"></a>
<!-- ## Creating a package -->
## Creating a package

<!-- Create a module for your package, then add Laravel to it: -->
패키지용 모듈을 생성하고 Laravel을 추가하세요.

```shell
go mod init github.com/example/inspire
go get go.laravel.com
```

<a name="the-register-method"></a>
<!-- ## The Register method -->
## The Register method

<!-- A package is any type with a `Register` method that takes a `*laravel.Registrar`. That method is the entry point for everything your package adds to an application. The quotes package keeps its quotes in a `Quotes` type, and its `New` function returns the value that applications install: -->
패키지는 `*laravel.Registrar`를 받는 `Register` 메서드를 가진 모든 타입입니다. 이 메서드는 패키지가 애플리케이션에 추가하는 모든 항목의 진입점입니다. 명언 패키지는 `Quotes` 타입에 명언을 보관하며 `New` 함수는 애플리케이션이 설치할 값을 반환합니다.

```go
// Package inspire serves inspiring quotes in a Laravel application.
package inspire

import (
	"math/rand/v2"

	laravel "go.laravel.com"
)

// Quotes are inspiring quotes. Install them with laravel.Options.Packages.
type Quotes struct {
	all []string
}

// New returns the package.
func New() *Quotes {
	return &Quotes{}
}

// Register installs the package in an application.
func (q *Quotes) Register(app *laravel.Registrar) error {
	// Read settings, then add routes, middleware, views, commands, and more...

	return nil
}

// Random returns one of the quotes.
func (q *Quotes) Random() string {
	return q.all[rand.IntN(len(q.all))]
}
```

<!-- Laravel calls each installed package's `Register` method while the application starts, before it serves requests or runs commands. Your package reads its [settings](#configuration) at the top of `Register`, so it can use them to decide what to add. Returning an error stops the application from starting, which lets your package [catch a bad setting](#checks-at-startup) at deploy time. -->
Laravel은 애플리케이션 시작 중 요청을 처리하거나 명령을 실행하기 전에 설치된 각 패키지의 `Register` 메서드를 호출합니다. 패키지는 `Register`의 시작 부분에서 [settings](#configuration)를 읽으므로 이를 바탕으로 무엇을 추가할지 결정할 수 있습니다. 오류를 반환하면 애플리케이션 시작이 중단되므로 배포 시점에 [catch a bad setting](#checks-at-startup)을 수행할 수 있습니다.

<a name="what-a-package-can-add"></a>
<!-- ### What a package can add -->
### What a package can add

<!-- Inside `Register`, the `*laravel.Registrar` has a method for each of the options that an application sets in `bootstrap/app.go`: -->
`Register` 안의 `*laravel.Registrar`에는 애플리케이션이 `bootstrap/app.go`에서 설정하는 각 옵션에 대응하는 메서드가 있습니다.

<!--
| Method | Adds | Counterpart in `laravel.Options` |
| --- | --- | --- |
| `Env()`, `Config()` | Nothing. They return the environment to read [your settings](#configuration) from, and the application's final configuration. | `Env`, `Config` |
| `Packages` | [Additional packages](#registering-additional-packages) bundled with your package | `Packages` |
| `Services` | The package's [services](#services), which its jobs and the application's handlers find through the context | `Services` |
| `Web`, `API`, `Bare` | [Routes](#routes) in the web or API group, or bare routes without a prefix or group middleware | `Routes.Web`, `Routes.API`, `Routes.Bare` |
| `Channels` | Who may subscribe to the package's [broadcast channels](#routes) | `Routes.Channels` |
| `Middleware` | Global, web, and API [middleware](#middleware) | `Middleware` |
| `Views`, `ViewFuncs` | [View](#views) namespaces, and [functions](templates.md#functions-of-your-own) every view may call | `Views`, `ViewFuncs` |
| `Assets` | Embedded [assets](#assets) served at `/vendor/<namespace>/` | None |
| `Migrations`, `Seeders` | [Migrations](#migrations) that `migrate` runs, and [seeders](#seeders) that `db:seed` runs | `Migrations`, `Seeders` |
| `Commands` | [Console commands](#commands) | `Commands` |
| `Jobs`, `Workflows`, `Schedule` | [Queued jobs and scheduled tasks](#commands), and durable [workflows](workflows.md) | `Jobs`, `Workflows`, `Schedule` |
| `Listeners` | [Event listeners](events.md#listeners-from-packages) | `Listeners` |
| `Ticks` | [Ticks](tasks.md#ticks) that repeat inside each server process | `Ticks` |
| `Features` | [Feature flags](#feature-flags) | `Features` |
| `Errors` | Custom [error](#errors) reporting and rendering | `Errors` |
| `LogHandler` | A [log handler](#logging) that sees every record | `LogHandler` |
| `CacheStore`, `SessionStore`, `FeatureStore`, `WorkflowStore` | Custom stores (like a [cache store](cache.md#cache-stores-of-your-own) or [session store](session.md#session-stores-of-your-own)) that the application selects by name | `CacheStores`, `SessionStores`, `FeatureStore`, `WorkflowStore` |
| `StorageDriver` | A custom [storage driver](filesystem.md#custom-drivers) for `config.CustomDisk` disks and `storage.Build` | `StorageDrivers` |
| `Mailer`, `QueueConnection`, `NotificationChannels`, `SlackActions` | A [mailer](mail.md#writing-a-transport), a [queue connection](queues.md#writing-a-driver), [notification channels](notifications.md#package-channels), or [Slack actions](notifications.md#writing-actions) | `Mailers`, `QueueConnections`, `NotificationChannels`, `SlackActions` |
| `SearchEngine` | A [search engine](search.md#custom-engines) that `SEARCH_ENGINE` selects | `SearchEngines` |
-->
| 메서드 | 추가하는 항목 | `laravel.Options`의 대응 항목 |
| --- | --- | --- |
| `Env()`, `Config()` | 추가하는 항목 없음. [your settings](#configuration)을 읽어올 환경과 애플리케이션의 최종 설정을 반환합니다. | `Env`, `Config` |
| `Packages` | 패키지에 포함된 [Additional packages](#registering-additional-packages) | `Packages` |
| `Services` | 패키지의 잡과 애플리케이션의 핸들러가 컨텍스트를 통해 찾는 패키지의 [services](#services) | `Services` |
| `Web`, `API`, `Bare` | 웹 또는 API 그룹의 [Routes](#routes) 또는 접두사나 그룹 미들웨어가 없는 라우트 | `Routes.Web`, `Routes.API`, `Routes.Bare` |
| `Channels` | 패키지의 [broadcast channels](#routes)을 구독할 수 있는 대상 | `Routes.Channels` |
| `Middleware` | 전역, 웹 및 API [middleware](#middleware) | `Middleware` |
| `Views`, `ViewFuncs` | [View](#views) 네임스페이스와 모든 뷰에서 호출할 수 있는 [functions](templates.md#functions-of-your-own) | `Views`, `ViewFuncs` |
| `Assets` | `/vendor/<namespace>/`에서 제공되는 내장 [assets](#assets) | 없음 |
| `Migrations`, `Seeders` | `migrate`가 실행하는 [Migrations](#migrations)과 `db:seed`가 실행하는 [seeders](#seeders) | `Migrations`, `Seeders` |
| `Commands` | [Console commands](#commands) | `Commands` |
| `Jobs`, `Workflows`, `Schedule` | [Queued jobs and scheduled tasks](#commands) 및 내구성 있는 [workflows](workflows.md) | `Jobs`, `Workflows`, `Schedule` |
| `Listeners` | [Event listeners](events.md#listeners-from-packages) | `Listeners` |
| `Ticks` | 각 서버 프로세스 내에서 반복되는 [Ticks](tasks.md#ticks) | `Ticks` |
| `Features` | [Feature flags](#feature-flags) | `Features` |
| `Errors` | 사용자 정의 [error](#errors) 보고 및 렌더링 | `Errors` |
| `LogHandler` | 모든 레코드를 확인하는 [log handler](#logging) | `LogHandler` |
| `CacheStore`, `SessionStore`, `FeatureStore`, `WorkflowStore` | 애플리케이션이 이름으로 선택하는 사용자 정의 스토어(예: [cache store](cache.md#cache-stores-of-your-own) 또는 [session store](session.md#session-stores-of-your-own)) | `CacheStores`, `SessionStores`, `FeatureStore`, `WorkflowStore` |
| `StorageDriver` | `config.CustomDisk` 디스크와 `storage.Build`을 위한 사용자 정의 [storage driver](filesystem.md#custom-drivers) | `StorageDrivers` |
| `Mailer`, `QueueConnection`, `NotificationChannels`, `SlackActions` | [mailer](mail.md#writing-a-transport), [queue connection](queues.md#writing-a-driver), [notification channels](notifications.md#package-channels) 또는 [Slack actions](notifications.md#writing-actions) | `Mailers`, `QueueConnections`, `NotificationChannels`, `SlackActions` |
| `SearchEngine` | `SEARCH_ENGINE`이 선택하는 [search engine](search.md#custom-engines) | `SearchEngines` |

<!-- When your package adds a store, give it a name of its own, like `vault`. An application then selects it with the same setting used for Laravel's built-in stores (for example, `CACHE_STORE=vault`). -->
패키지가 저장소를 추가할 때는 `vault`처럼 고유한 이름을 지정하세요. 그러면 애플리케이션은 Laravel의 내장 저장소에 사용하는 것과 동일한 설정(예: `CACHE_STORE=vault`)으로 해당 저장소를 선택합니다.

<a name="registering-additional-packages"></a>
<!-- ### Registering additional packages -->
### Registering additional packages

<!-- Large packages are often split into smaller packages by feature, or bundle supporting packages that an application shouldn't have to wire up one by one. For example, a monitoring package might split its health checks and uptime tracking into separate packages while exposing a single entry point for applications to install. You may register those child packages from your package's `Register` method with `app.Packages`: -->
큰 패키지는 기능별로 작은 패키지로 나누거나, 애플리케이션에서 하나씩 연결할 필요가 없도록 지원 패키지를 함께 묶는 경우가 많습니다. 예를 들어 모니터링 패키지는 상태 검사와 가동 시간 추적을 별도의 패키지로 나누면서도 애플리케이션이 설치할 수 있는 단일 진입점을 제공할 수 있습니다. 패키지의 `Register` 메서드에서 `app.Packages`을 사용해 이러한 하위 패키지를 등록할 수 있습니다:

```go
package monitoring

import (
	laravel "go.laravel.com"

	"github.com/example/monitoring/health"
	"github.com/example/monitoring/uptime"
)

type Monitoring struct{}

func New() *Monitoring {
	return &Monitoring{}
}

func (m *Monitoring) Register(app *laravel.Registrar) error {
	app.Packages(health.New(), uptime.New())

	return nil
}
```

<!-- Consuming applications only need to list `monitoring.New()` in `bootstrap/app.go`. Laravel runs each added package's `Register` method right after its parent's, in the order listed, and attributes any startup errors to the failing child package. Child packages may register additional packages too. Each added package type runs at most once, so if two packages bundle the same shared package, or if the application already lists that package in `Options.Packages`, Laravel skips the duplicate. -->
이 패키지를 사용하는 애플리케이션은 `bootstrap/app.go`에 `monitoring.New()`만 나열하면 됩니다. Laravel은 추가된 각 패키지의 `Register` 메서드를 상위 패키지의 메서드가 실행된 직후 나열된 순서대로 실행하며, 시작 중 발생한 오류를 해당 오류가 발생한 하위 패키지에 귀속합니다. 하위 패키지도 추가 패키지를 등록할 수 있습니다. 추가된 각 패키지 타입은 최대 한 번만 실행되므로, 두 패키지가 같은 공유 패키지를 함께 묶거나 애플리케이션이 이미 `Options.Packages`에 해당 패키지를 나열한 경우 Laravel은 중복을 건너뜁니다.

<a name="custom-registrar-builders"></a>
<!-- ### Custom registrar builders -->
### Custom registrar builders

<!-- Sometimes you're building a package that other packages or the consuming application need to extend during startup. For example, a health-check package might let the application and other packages register their own checks, as Laravel lets packages add routes through `app.Web` or commands through `app.Commands`. -->
다른 패키지나 이를 사용하는 애플리케이션이 시작 중에 확장해야 하는 패키지를 만들 때가 있습니다. 예를 들어 Laravel이 패키지에서 `app.Web`을 통해 라우트를 추가하거나 `app.Commands`를 통해 명령어를 추가할 수 있도록 하는 것처럼, 상태 검사 패키지는 애플리케이션과 다른 패키지가 자체 검사를 등록할 수 있도록 할 수 있습니다.

<!-- Inside `Register` or `Options.Register`, calling `laravel.Builder[T](app)` returns a mutable `*T`, allocating `new(T)` on the first call. Wrap `laravel.Builder` in a helper function alongside your package's `From` helper so callers have a clean API: -->
`Register` 또는 `Options.Register` 내부에서 `laravel.Builder[T](app)`을 호출하면 변경 가능한 `*T`를 반환하며, 첫 호출 시 `new(T)`를 할당합니다. 호출자에게 깔끔한 API를 제공하도록 패키지의 `From` 헬퍼와 함께 `laravel.Builder`을 헬퍼 함수로 감싸세요:

```go
package health

import (
	"context"

	laravel "go.laravel.com"
)

type Check struct {
	Name string
	Run  func() bool
}

type Checks struct {
	checks []Check
}

func (c *Checks) Add(name string, run func() bool) *Checks {
	c.checks = append(c.checks, Check{Name: name, Run: run})

	return c
}

func (c *Checks) Failing() []string {
	var failed []string
	for _, check := range c.checks {
		if !check.Run() {
			failed = append(failed, check.Name)
		}
	}

	return failed
}

// For returns the application's Checks builder during startup registration...
func For(app *laravel.Registrar) *Checks {
	return laravel.Builder[Checks](app)
}

// From returns the registered Checks from ctx...
func From(ctx context.Context) *Checks {
	return laravel.ServicesOf[*Checks](ctx)
}
```

<!-- Other packages and consuming applications can call `health.For(app)` inside their `Register` method or `Options.Register` callback: -->
다른 패키지와 이를 사용하는 애플리케이션은 `Register` 메서드 또는 `Options.Register` 콜백 안에서 `health.For(app)`을 호출할 수 있습니다:

```go
func (q *QueuePackage) Register(app *laravel.Registrar) error {
	health.For(app).Add("queue", func() bool { return true })

	return nil
}
```

```go
// bootstrap/app.go (in the consuming application)
laravel.Options{
	Register: func(app *laravel.Registrar) error {
		health.For(app).Add("disk", func() bool { return true })

		return nil
	},
}
```

<!-- Once every package and `Options.Register` callback has finished running, Laravel registers each builder as a service of type `*T` (unless `Options.Register` explicitly replaced `*T` with `app.Services`). Handlers, jobs, and commands can then retrieve it through your `From` helper: -->
모든 패키지와 `Options.Register` 콜백의 실행이 끝나면 Laravel은 각 빌더를 `*T` 타입의 서비스로 등록합니다. 단, `Options.Register`가 `*T`를 `app.Services`로 명시적으로 교체한 경우는 제외합니다. 이후 핸들러, 잡, 명령어는 `From` 헬퍼를 통해 해당 서비스를 가져올 수 있습니다:

```go
func Show(r *web.Request) *web.Response {
	if len(health.From(r).Failing()) > 0 {
		return web.Abort(http.StatusServiceUnavailable)
	}

	return web.Text("OK")
}
```

<!--
> [!NOTE]
> Laravel only registers a builder as a service if something calls `laravel.Builder[T](app)` during registration. Call `health.For(app)` inside your package's own `Register` method so `health.From(r)` still works when an application hasn't registered any checks.
-->
> [!NOTE]
> Laravel은 등록 중에 `laravel.Builder[T](app)`을 호출한 경우에만 빌더를 서비스로 등록합니다. 애플리케이션이 검사를 등록하지 않은 경우에도 `health.From(r)`가 동작하도록 패키지 자체의 `Register` 메서드 안에서 `health.For(app)`을 호출하세요.

<a name="installing-a-package"></a>
<!-- ## Installing a package -->
## Installing a package

<!-- Installing a Laravel package into an application takes two explicit steps: adding the module to your application, and listing the package in `bootstrap/app.go`. Listing packages explicitly keeps your application's startup transparent, and lets you see every package your application loads in one place. -->
애플리케이션에 Laravel 패키지를 설치하려면 두 가지 명시적인 단계가 필요합니다. 애플리케이션에 모듈을 추가하고 `bootstrap/app.go`에 패키지를 나열하세요. 패키지를 명시적으로 나열하면 애플리케이션의 시작 과정이 명확해지고 로드하는 모든 패키지를 한곳에서 확인할 수 있습니다.

<a name="adding-the-module"></a>
<!-- ### Adding the module -->
### Adding the module

<!-- From your application's root directory, add the package with `go get`: -->
애플리케이션의 루트 디렉터리에서 `go get`으로 패키지를 추가하세요.

```shell
go get github.com/example/inspire
```

<!-- Go resolves the latest version and adds the module to the `require` block in your `go.mod`: -->
Go는 최신 버전을 확인하고 `go.mod`의 `require` 블록에 모듈을 추가합니다.

```text
require github.com/example/inspire v0.1.0
```

<!-- When you develop a package alongside an application, you may point Go at your local checkout instead by creating a workspace with `go work init . ../inspire` in the application's directory. -->
패키지와 애플리케이션을 함께 개발할 때는 애플리케이션 디렉터리에서 `go work init . ../inspire`로 워크스페이스를 생성하여 Go가 로컬 체크아웃을 가리키게 할 수 있습니다.

<a name="listing-the-package"></a>
<!-- ### Listing the package -->
### Listing the package

<!-- Adding the module makes its types available to import, but it doesn't add anything to your application yet. To activate the package's settings, services, routes, views, middleware, and migrations, add the package to `Packages` in `bootstrap/app.go`: -->
모듈을 추가하면 타입을 임포트할 수 있지만 아직 애플리케이션에 기능이 추가되지는 않습니다. 패키지의 설정, 서비스, 라우트, 뷰, 미들웨어, 마이그레이션을 활성화하려면 `bootstrap/app.go`의 `Packages`에 패키지를 추가하세요.

```go
package bootstrap

import (
	"github.com/example/inspire"
	laravel "go.laravel.com"
)

func Options() laravel.Options {
	return laravel.Options{
		Packages: []laravel.Package{inspire.New()},
		// ...
	}
}
```

<!-- Laravel registers packages in the order you list them, so a package listed later appends its middleware after an earlier package's. Your application's own options (`Middleware`, `Commands`, `Errors`, and others) always apply after every package, so your application may change or remove anything a package adds. Your tests build their application from the same `bootstrap.Options`, so they install the package too. -->
Laravel은 나열한 순서대로 패키지를 등록하므로, 나중에 나열된 패키지는 앞선 패키지의 미들웨어 뒤에 자신의 미들웨어를 추가합니다. 애플리케이션 자체 옵션(`Middleware`, `Commands`, `Errors` 등)은 항상 모든 패키지 뒤에 적용되므로, 애플리케이션은 패키지가 추가한 모든 항목을 변경하거나 제거할 수 있습니다. 테스트도 동일한 `bootstrap.Options`을 기반으로 애플리케이션을 구성하므로 패키지를 설치합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Most packages expose settings that each application chooses, like an API key or whether a feature is on. Give your package a `Config` type, and fill it at the top of `Register` from `app.Env()`. That's the environment Laravel reads its own settings from, so your package's settings come from `.env` on a developer's machine and from the process's environment on a server: -->
대부분의 패키지는 API 키나 기능 활성화 여부처럼 각 애플리케이션이 선택할 수 있는 설정을 제공합니다. 패키지에 `Config` 타입을 정의하고, `Register`의 시작 부분에서 `app.Env()`로부터 값을 읽어 채우세요. 이는 Laravel이 자체 설정을 읽는 환경이므로, 패키지 설정은 개발자 컴퓨터에서는 `.env`에서, 서버에서는 프로세스 환경에서 가져옵니다:

```go
// Config is the package's settings.
type Config struct {
	// Header adds an X-Inspiration header to every web response.
	// INSPIRE_HEADER sets it, and it is on unless set.
	Header bool
	// Quotes are added to the built-in ones. INSPIRE_QUOTES sets them,
	// separated by |.
	Quotes []string
}

func (q *Quotes) Register(app *laravel.Registrar) error {
	env := app.Env()
	cfg := Config{
		Header: env.Bool("INSPIRE_HEADER", true),
		Quotes: strings.FieldsFunc(env.String("INSPIRE_QUOTES"), func(c rune) bool {
			return c == '|'
		}),
	}
	q.all = slices.Concat(builtIn, cfg.Quotes)

	// ...

	return nil
}
```

<!-- Here, `builtIn` is the package's own list of quotes. If a variable holds a value that doesn't parse, like `INSPIRE_HEADER=maybe`, the application refuses to start, and its error lists your package's setting beside any of Laravel's own settings that are invalid. -->
여기서 `builtIn`은 패키지 자체의 명언 목록입니다. 변수에 `INSPIRE_HEADER=maybe`처럼 파싱할 수 없는 값이 있으면 애플리케이션이 시작을 거부하며, 오류에는 유효하지 않은 Laravel 자체 설정과 함께 패키지 설정도 나열됩니다.

<!-- Sometimes an application needs to set a value in code instead of in its environment, for example to add a quote of its own. To support that, let `New` take functions that change the settings after your package reads them from the environment: -->
때로는 애플리케이션이 자체 명언을 추가하는 경우처럼 환경 대신 코드에서 값을 설정해야 할 수 있습니다. 이를 지원하려면 패키지가 환경에서 설정을 읽은 후 해당 설정을 변경하는 함수들을 `New`이 받도록 하세요:

```go
// Quotes are inspiring quotes. Install them with laravel.Options.Packages.
type Quotes struct {
	configure []func(cfg *Config)
	all       []string
}

// New returns the package. Each configure function changes the settings
// that the package read from the environment.
func New(configure ...func(cfg *Config)) *Quotes {
	return &Quotes{configure: configure}
}
```

<!-- In `Register`, call each of those functions after you read the environment and before you use the settings: -->
`Register`에서 환경을 읽은 뒤, 설정을 사용하기 전에 각 함수를 호출하세요.

```go
for _, change := range q.configure {
	change(&cfg)
}
q.all = slices.Concat(builtIn, cfg.Quotes)
```

<!-- An application that installs your package then passes its change to `inspire.New` in `bootstrap/app.go`, and every other setting keeps the value your package read from the environment: -->
그러면 패키지를 설치한 애플리케이션은 `bootstrap/app.go`의 `inspire.New`에 변경 사항을 전달할 수 있습니다. 나머지 설정은 패키지가 환경에서 읽은 값을 유지합니다.

```go
Packages: []laravel.Package{
	inspire.New(func(cfg *inspire.Config) {
		cfg.Quotes = append(cfg.Quotes, "Ship it. - Taylor")
	}),
},
```

<a name="services"></a>
<!-- ## Services -->
## Services

<!-- The `*Quotes` value that `New` returns is also your package's service, because it holds the quotes. Your package's routes may use that value directly in `Register`, but its [jobs](#commands) can't, because a worker builds each job from the data that was queued. Register the value with `app.Services`, and give your package a `From` function that returns the value from a context: -->
`New`가 반환하는 `*Quotes` 값은 명언을 보관하므로 패키지의 서비스이기도 합니다. 패키지의 라우트는 `Register`에서 해당 값을 직접 사용할 수 있지만 [jobs](#commands)는 그럴 수 없습니다. 워커는 큐에 넣은 데이터로 각 잡을 구성하기 때문입니다. `app.Services`로 값을 등록하고 컨텍스트에서 해당 값을 반환하는 `From` 함수를 패키지에 추가하세요.

```go
func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Services(q)

	// ...

	return nil
}

// From returns the Quotes that ctx's application installed.
func From(ctx context.Context) *Quotes {
	return laravel.ServicesOf[*Quotes](ctx)
}
```

<!-- `laravel.ServicesOf` looks up a service by its type in the application that the context carries, so register a type that belongs to your package. If two packages register services of the same type, the application refuses to start. Your jobs may then reach the quotes from the `ctx` they receive, and an application's handlers may reach them from the request: -->
`laravel.ServicesOf`는 컨텍스트가 담은 애플리케이션에서 타입으로 서비스를 조회하므로 패키지에 속한 타입을 등록하세요. 두 패키지가 같은 타입의 서비스를 등록하면 애플리케이션은 시작하지 않습니다. 그러면 잡은 전달받은 `ctx`에서 명언에 접근하고 애플리케이션의 핸들러는 요청에서 접근할 수 있습니다.

```go
quote := inspire.From(r).Random()
```

<!-- `From` panics if the application didn't list your package in `bootstrap.Options`, because that mistake is in the application's setup, not in any one request. -->
애플리케이션이 `bootstrap.Options`에 패키지를 나열하지 않았다면 `From`은 패닉을 일으킵니다. 이는 개별 요청이 아닌 애플리케이션 설정의 실수이기 때문입니다.

<a name="routes"></a>
<!-- ## Routes -->
## Routes

<!-- Add routes to the web group with `app.Web`, or to the API group under `/api` with `app.API`. For endpoints that shouldn't carry the `/api` prefix or run the web group's session and CSRF middleware, such as a payment provider's webhook, use `app.Bare`. Each method takes a function shaped like the ones in an application's route files, which receives the router and the application's configuration, and the routes run the middleware of the group you add them to: -->
웹 그룹에는 `app.Web`으로, `/api` 아래의 API 그룹에는 `app.API`로 라우트를 추가하세요. 결제 프로바이더의 웹훅처럼 `/api` 접두사를 붙이거나 웹 그룹의 세션 및 CSRF 미들웨어를 실행하면 안 되는 엔드포인트에는 `app.Bare`를 사용하세요. 각 메서드는 애플리케이션의 라우트 파일에 있는 것과 같은 형태의 함수를 받습니다. 함수는 라우터와 애플리케이션 설정을 받으며, 라우트는 자신이 추가된 그룹의 미들웨어를 실행합니다.

```go
func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Web(func(route *routing.Router, cfg *config.Config) {
		route.Get("/inspire", q.Show).Name("inspire")
		route.Get("/inspire/page", q.Page).Name("inspire.page")
	})

	return nil
}

// Show answers GET /inspire with a random quote.
func (q *Quotes) Show(r *web.Request) *web.Response {
	return web.Text(q.Random())
}
```

<!-- Start your routes' names with your package's name, like `inspire.page`, so they don't collide with the application's own. Applications link to package routes by name, for example `urls.Route(r, "inspire.page")`. -->
라우트 이름은 `inspire.page`처럼 패키지 이름으로 시작하여 애플리케이션 자체 라우트 이름과 충돌하지 않도록 하세요. 애플리케이션은 `urls.Route(r, "inspire.page")`처럼 이름으로 패키지 라우트에 링크합니다.

<!-- If your package [broadcasts](broadcasting.md) on private or presence channels (for example, a billing package that pushes each invoice's status to its owner), authorize those channels with `app.Channels`. It takes the same kind of function as an application's `Routes.Channels`. Laravel matches your patterns before the application's, so start each pattern with your package's name: -->
패키지가 비공개 또는 프레즌스 채널에서 [broadcasts](broadcasting.md)하는 경우(예: 각 청구서의 상태를 소유자에게 푸시하는 청구 패키지), `app.Channels`을 사용하여 해당 채널에 대한 접근을 승인하세요. 이는 애플리케이션의 `Routes.Channels`와 같은 종류의 함수를 받습니다. Laravel은 애플리케이션의 패턴보다 패키지의 패턴을 먼저 매칭하므로, 각 패턴을 패키지 이름으로 시작하세요:

```go
app.Channels(func(channel *routing.Channels) {
	channel.PrivateRequest("billing.invoices.{invoice}", b.AuthorizeInvoice)
})
```

<a name="middleware"></a>
<!-- ## Middleware -->
## Middleware

<!-- Your package may add global, web, or API [middleware](middleware.md) with `app.Middleware`, which receives the same `*laravel.Middleware` as an application's `Middleware` option. Because your package reads its settings at the top of `Register`, you may attach `AddInspiration` only when `Header` is on, instead of checking the setting on every request: -->
패키지는 `app.Middleware`로 전역, 웹, API [middleware](middleware.md)를 추가할 수 있습니다. 이 메서드는 애플리케이션의 `Middleware` 옵션과 같은 `*laravel.Middleware`를 받습니다. 패키지가 `Register`의 시작 부분에서 설정을 읽으므로 매 요청마다 설정을 확인하지 않고 `Header`가 켜져 있을 때만 `AddInspiration`을 추가할 수 있습니다.

```go
if cfg.Header {
	app.Middleware(func(m *laravel.Middleware) {
		m.Web.Append(AddInspiration{Quotes: q})
	})
}
```

<!-- Here, `AddInspiration` is the package's middleware, which adds a quote to each response's headers. Applications run their own `Middleware` option after every package, so an application may also remove a package's middleware in `bootstrap/app.go` with `m.Remove(inspire.AddInspiration{})`. -->
여기서 `AddInspiration`은 각 응답의 헤더에 명언을 추가하는 패키지 미들웨어입니다. 애플리케이션은 모든 패키지 이후에 자체 `Middleware` 옵션을 실행하므로 `bootstrap/app.go`에서 `m.Remove(inspire.AddInspiration{})`로 패키지 미들웨어를 제거할 수도 있습니다.

<a name="views"></a>
<!-- ## Views -->
## Views

<!-- Because a deployed Laravel application is often a single binary without your package's source files beside it, embed your package's [views](views.md) with `//go:embed` and register them under a namespace with `app.Views`: -->
배포된 Laravel 애플리케이션은 패키지 소스 파일이 곁에 없는 단일 바이너리인 경우가 많습니다. 따라서 패키지의 [views](views.md)를 `//go:embed`로 포함하고 `app.Views`로 네임스페이스에 등록하세요.

```go
//go:embed views
var views embed.FS

func (q *Quotes) Register(app *laravel.Registrar) error {
	files, err := fs.Sub(views, "views")
	if err != nil {
		return err
	}
	app.Views("inspire", files)

	return nil
}
```

<!-- Package views are `html/template` files, and they may call every one of [Laravel's helpers](templates.md#laravels-helpers), including `csrfField`, `route`, and `vendorAsset`: -->
패키지 뷰는 `html/template` 파일이며, `csrfField`, `route`, `vendorAsset`을 포함한 모든 [Laravel's helpers](templates.md#laravels-helpers)을 호출할 수 있습니다:

```html
<!-- views/quote.html -->

<link rel="stylesheet" href="{{vendorAsset "inspire" "inspire.css"}}">
<blockquote>{{.}}</blockquote>
<a href="{{route "inspire.page"}}">Another</a>
```

<!-- Render a namespaced view by its namespace and name, like `inspire::quote`: -->
`inspire::quote`처럼 네임스페이스와 이름으로 네임스페이스가 지정된 뷰를 렌더링하세요:

```go
// Page answers GET /inspire/page with a quote on a page.
func (q *Quotes) Page(r *web.Request) *web.Response {
	return web.View("inspire::quote", q.Random())
}
```

<!-- Applications may override any package view by placing a file at `resources/views/vendor/inspire/quote.html`. To start from a copy of your view, a developer runs `laravel vendor:publish inspire quote`. Document the data each of your views receives, so an application's copy keeps working. -->
애플리케이션은 `resources/views/vendor/inspire/quote.html`에 파일을 두어 모든 패키지 뷰를 덮어쓸 수 있습니다. 뷰의 사본으로 시작하려면 개발자가 `laravel vendor:publish inspire quote`를 실행합니다. 애플리케이션의 사본도 계속 동작하도록 각 뷰가 받는 데이터를 문서화하세요.

<a name="assets"></a>
<!-- ## Assets -->
## Assets

<!-- Embed stylesheets, scripts, and images with `//go:embed` and register them with `app.Assets`. Laravel serves them at `/vendor/<namespace>/<path>`: -->
스타일시트, 스크립트, 이미지를 `//go:embed`로 포함하고 `app.Assets`로 등록하세요. Laravel은 `/vendor/<namespace>/<path>`에서 이를 제공합니다.

```go
//go:embed public
var public embed.FS

func (q *Quotes) Register(app *laravel.Registrar) error {
	files, err := fs.Sub(public, "public")
	if err != nil {
		return err
	}
	app.Assets("inspire", files)

	return nil
}
```

<!-- Reference package assets with the [`vendorAsset`](urls.md#package-assets) function in views: -->
뷰에서 [`vendorAsset`](urls.md#package-assets) 함수로 패키지 에셋을 참조하세요.

```html
<link rel="stylesheet" href="{{vendorAsset "inspire" "inspire.css"}}">
```

<!-- In Go code, like a handler, call `view.VendorAsset(r, "inspire", "inspire.css")` instead. Laravel appends a hash of the file's contents to the URL (`/vendor/inspire/inspire.css?id=34b6aba934cd2bfe`) for cache busting. Applications may override any asset by placing a replacement file in `public/vendor/inspire/`. -->
핸들러 같은 Go 코드에서는 대신 `view.VendorAsset(r, "inspire", "inspire.css")`를 호출하세요. Laravel은 캐시 무효화를 위해 파일 내용의 해시를 URL(`/vendor/inspire/inspire.css?id=34b6aba934cd2bfe`)에 덧붙입니다. 애플리케이션은 `public/vendor/inspire/`에 대체 파일을 배치하여 어떤 에셋이든 재정의할 수 있습니다.

<a name="building-assets-with-vite"></a>
<!-- ### Building assets with Vite -->
### Building assets with Vite

<!-- If your package compiles JavaScript or CSS with Vite (for example, an admin dashboard's scripts), build the assets before you release, commit the built directory, and embed it with `//go:embed` so applications that install your package don't need Node or Vite. -->
패키지에서 Vite로 JavaScript나 CSS를 컴파일한다면(예: 관리자 대시보드의 스크립트), 릴리스하기 전에 에셋을 빌드하고, 빌드된 디렉터리를 커밋하고, `//go:embed`로 임베드하세요. 그러면 패키지를 설치하는 애플리케이션에 Node나 Vite가 필요하지 않습니다.

<!-- For a single entry point, this Vite 8 configuration outputs file names that stay the same from one build to the next (`dist/app.js` and `dist/style.css`): -->
진입점이 하나인 경우, 이 Vite 8 설정은 빌드할 때마다 동일하게 유지되는 파일 이름(`dist/app.js` 및 `dist/style.css`)으로 출력합니다:

```js
import { defineConfig } from 'vite';

export default defineConfig({
	base: '/vendor/dashboard/',
	publicDir: false,
	build: {
		outDir: 'dist',
		cssCodeSplit: false,
		rolldownOptions: {
			input: 'resources/js/app.js',
			output: {
				entryFileNames: 'app.js',
				assetFileNames: '[name][extname]',
				codeSplitting: false,
			},
		},
	},
});
```

<!-- Import your CSS from the JavaScript entry point (`import '../css/app.css'`) and set `base` to `/vendor/<namespace>/` so relative font and image URLs resolve. Register the build directory and link the assets from your views: -->
JavaScript 진입점에서 CSS를 임포트하고(`import '../css/app.css'`), 폰트와 이미지의 상대 URL이 올바르게 해석되도록 `base`를 `/vendor/<namespace>/`로 설정하세요. 빌드 디렉터리를 등록하고 뷰에서 에셋을 연결하세요.

```go
//go:embed dist
var dist embed.FS

func (d *Dashboard) Register(app *laravel.Registrar) error {
	files, err := fs.Sub(dist, "dist")
	if err != nil {
		return err
	}
	app.Assets("dashboard", files)

	return nil
}
```

```html
<link rel="stylesheet" href="{{vendorAsset "dashboard" "style.css"}}">
<script type="module" src="{{vendorAsset "dashboard" "app.js"}}"></script>
```

<!-- An application downloads your module from its repository, so it receives only the files you commit. Commit `dist` even though built files usually belong in `.gitignore`, and rebuild it before you tag each release: -->
애플리케이션은 저장소에서 모듈을 다운로드하므로 커밋한 파일만 받습니다. 보통 빌드 파일은 `.gitignore`에 포함하지만 `dist`는 커밋하고 각 릴리스에 태그를 달기 전에 다시 빌드하세요.

```shell
npx vite build
git add dist
git commit -m "Build assets"
git tag v0.2.0
```

<a name="migrations"></a>
<!-- ## Migrations -->
## Migrations

<!-- Packages that store database tables, such as a billing package's invoices, can ship [migrations](migrations.md). Keep them in a `migrations` package inside your module. List them in an `All` variable, as an application's `database/migrations` package does, and register them with `app.Migrations`: -->
청구 패키지의 청구서처럼 데이터베이스 테이블에 데이터를 보관하는 패키지는 [migrations](migrations.md)를 제공할 수 있습니다. 모듈 안의 `migrations` 패키지에 보관하세요. 애플리케이션의 `database/migrations` 패키지처럼 `All` 변수에 나열하고 `app.Migrations`로 등록하세요.

```go
app.Migrations(migrations.All...)
```

<!-- Running `migrate` in an application executes package and application migrations together in name order, and `laraveltest.RefreshDatabase` builds them into the test database too. Start each migration's name with the time you created it, as `make:migration` does (for example, `2026_11_11_090000_create_invoices_table`), so it runs after the tables it depends on. -->
애플리케이션에서 `migrate`를 실행하면 패키지와 애플리케이션의 마이그레이션이 이름순으로 함께 실행되며, `laraveltest.RefreshDatabase`는 테스트 데이터베이스에도 이를 적용합니다. 의존하는 테이블 뒤에 실행되도록, `make:migration`처럼 각 마이그레이션의 이름을 생성 시각으로 시작하세요(예: `2026_11_11_090000_create_invoices_table`).

<a name="seeders"></a>
<!-- ### Seeders -->
### Seeders

<!-- If your tables need rows before the application can work, like the plans a billing package offers, ship a [seeder](seeding.md) that writes them, and register it with `app.Seeders`: -->
결제 패키지가 제공하는 요금제처럼 애플리케이션이 작동하기 전에 테이블에 행이 필요하다면, 해당 행을 기록하는 [seeder](seeding.md)를 함께 제공하고 `app.Seeders`로 등록하세요:

```go
app.Seeders(laravel.Seeder{Name: "billing:plans", Run: seedPlans})
```

<!-- `db:seed` runs your seeders before the application's own, so the application's seeders may use the rows yours wrote. Start each seeder's name with your package's name, as `billing:plans` does. An application may replace one of your seeders by adding its own seeder with the same name. -->
`db:seed`는 애플리케이션 자체 시더보다 패키지의 시더를 먼저 실행하므로 애플리케이션 시더가 패키지 시더가 쓴 행을 사용할 수 있습니다. `billing:plans`처럼 각 시더 이름을 패키지 이름으로 시작하세요. 애플리케이션은 같은 이름의 자체 시더를 추가하여 패키지 시더를 대체할 수 있습니다.

<a name="commands"></a>
<!-- ## Commands and scheduled tasks -->
## Commands and scheduled tasks

<!-- Packages can register their own [console commands](console.md#writing-commands), so applications gain new commands as soon as they install the package. A command's `Run` method receives a `ctx` that carries the application, so the command reads the same configuration and database as your routes. For anything else the command needs from your package, like the quotes, give the command a field: -->
패키지는 자체 [console commands](console.md#writing-commands)를 등록할 수 있으므로, 애플리케이션은 패키지를 설치하는 즉시 새 명령을 사용할 수 있습니다. 명령의 `Run` 메서드는 애플리케이션을 담고 있는 `ctx`를 받으므로, 명령은 라우트와 동일한 설정과 데이터베이스를 읽습니다. 명언처럼 명령이 패키지에서 필요로 하는 그 밖의 항목은 명령에 필드를 추가하여 제공하세요:

```go
// ListQuotes lists every inspiring quote.
type ListQuotes struct {
	quotes *Quotes
}

func (*ListQuotes) Name() string        { return "inspire:list" }
func (*ListQuotes) Description() string { return "List every inspiring quote" }

func (l *ListQuotes) Run(ctx context.Context, c *console.Console) error {
	for _, quote := range l.quotes.all {
		c.Line(quote)
	}

	return nil
}
```

<!-- To register the command, call `app.Commands` in `Register` with the package's own value in that field: -->
명령을 등록하려면 해당 필드에 패키지 자체 값을 넣어 `Register`에서 `app.Commands`를 호출하세요.

```go
app.Commands(&ListQuotes{quotes: q})
```

<!-- Start your commands' names with your package's name, as `inspire:list` does, so `laravel list` shows them together. If an application defines a command with the same name, the application's command replaces the package's. -->
`laravel list`에서 명령들이 함께 표시되도록, `inspire:list`처럼 명령 이름을 패키지 이름으로 시작하세요. 애플리케이션이 같은 이름의 명령을 정의하면 애플리케이션의 명령이 패키지의 명령을 대체합니다.

<!-- If your package needs to run recurring work (for example, emailing a quote of the day to its subscribers each morning), write the work as a [queued job](queues.md#creating-jobs) and schedule it with `app.Schedule`, which takes the same kind of function as an application's [schedule](scheduling.md#scheduling-from-packages). Register a value of the job's type with `app.Jobs` too, so the application's workers know how to run it. If you leave the type out, dispatching the job returns an error: -->
패키지에서 반복 작업을 실행해야 한다면(예를 들어 매일 아침 구독자에게 오늘의 명언을 이메일로 보내는 경우), 작업을 [queued job](queues.md#creating-jobs)로 작성하고 `app.Schedule`로 실행 일정을 설정하세요. 이는 애플리케이션의 [schedule](scheduling.md#scheduling-from-packages)와 같은 종류의 함수를 받습니다. 애플리케이션의 워커가 작업을 실행하는 방법을 알 수 있도록 작업 타입의 값을 `app.Jobs`에도 등록하세요. 타입을 등록하지 않으면 작업을 디스패치할 때 오류가 반환됩니다:

```go
// SendDailyQuote emails the quote of the day to subscribers.
type SendDailyQuote struct{}

func (SendDailyQuote) Handle(ctx context.Context) error {
	quote := From(ctx).Random()

	// Email the quote...
	_ = quote

	return nil
}

func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Services(q)
	app.Jobs(SendDailyQuote{})
	app.Schedule(func(ctx context.Context, s *schedule.Schedule) {
		s.Job(SendDailyQuote{}).DailyAt("08:00")
	})

	return nil
}
```

<!-- Scheduled package tasks run automatically whenever the application runs its scheduler, and Laravel defines them before the application's own. -->
예약된 패키지 작업은 애플리케이션이 스케줄러를 실행할 때마다 자동으로 실행되며, Laravel은 애플리케이션 자체 작업보다 먼저 정의합니다.

<a name="feature-flags"></a>
<!-- ## Feature flags -->
## Feature flags

<!-- To roll out a change to your package gradually, like a new quote picker, define a [feature flag](feature-flags.md) for it and register it with `app.Features`: -->
새로운 명언 선택기처럼 패키지의 변경 사항을 점진적으로 적용하려면, 해당 변경 사항에 대한 [feature flag](feature-flags.md)를 정의하고 `app.Features`로 등록하세요:

```go
var NewPicker = feature.Define(
	"inspire.new_picker",
	func(ctx context.Context, _ feature.Global) (bool, error) {
		return false, nil
	},
)

func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Features(NewPicker)

	return nil
}
```

<!-- Your handlers check the flag with `feature.Active(r, NewPicker)`, as an application's handlers do. Start each flag's name with your package's name, because two flags with the same name stop the application from starting. -->
핸들러는 애플리케이션의 핸들러와 마찬가지로 `feature.Active(r, NewPicker)`로 플래그를 확인합니다. 같은 이름의 플래그가 두 개 있으면 애플리케이션이 시작하지 않으므로 각 플래그 이름을 패키지 이름으로 시작하세요.

<a name="errors"></a>
<!-- ## Errors -->
## Errors

<!-- Some of your package's errors are the user's problem rather than a bug, such as a card that the customer's bank declined, which should reach the browser as a `402` rather than a `500`. Give the error type a `StatusCode` method so applications don't have to map each error themselves: -->
패키지의 일부 오류는 버그가 아닌 사용자 측 문제입니다. 예를 들어 고객의 은행이 카드를 거절하면 브라우저에 `500`이 아닌 `402`로 전달되어야 합니다. 애플리케이션이 각 오류를 직접 매핑할 필요가 없도록 오류 타입에 `StatusCode` 메서드를 추가하세요.

```go
// CardDeclined is a payment the customer's bank refused.
type CardDeclined struct{}

func (CardDeclined) Error() string { return "The card was declined." }

func (CardDeclined) StatusCode() int { return http.StatusPaymentRequired }
```

<!-- For additional error handling, pass a `web.Errors` to `app.Errors` in `Register`. It takes the same fields as an application's [`Errors` option](errors.md#customizing-the-error-handler). For example, a billing package might stop reporting expected declines, keep card numbers out of [old input](validation.md#errors-and-old-input), and answer an API client whose card was declined with JSON that says why: -->
추가 오류 처리가 필요하면 `Register`에서 `app.Errors`에 `web.Errors`를 전달하세요. 애플리케이션의 [`Errors` option](errors.md#customizing-the-error-handler)과 같은 필드를 받습니다. 예를 들어 청구 패키지는 예상된 결제 거절의 보고를 중단하고, 카드 번호를 [old input](validation.md#errors-and-old-input)에서 제외하며, 카드가 거절된 API 클라이언트에 이유를 설명하는 JSON으로 응답할 수 있습니다.

```go
func (b *Billing) Register(app *laravel.Registrar) error {
	app.Errors(web.Errors{
		Ignore:    func(err error) bool { return errors.Is(err, CardDeclined{}) },
		DontFlash: []string{"card.number", "card.cvc"},
		Render: func(r *web.Request, err error) *web.Response {
			if !errors.Is(err, CardDeclined{}) || !r.ExpectsJSON() {
				return nil
			}

			body := map[string]string{
				"error":   "card_declined",
				"message": err.Error(),
			}

			return web.JSON(body).WithStatus(http.StatusPaymentRequired)
		},
	})

	return nil
}
```

<!-- Applications apply their own `Errors` option after every package's, so an application's `Render` runs first and takes precedence over a package's for the same error. When the application's `Render` returns `nil`, Laravel tries each package's `Render` in turn. -->
애플리케이션은 모든 패키지 이후에 자체 `Errors` 옵션을 적용하므로 애플리케이션의 `Render`가 먼저 실행되며 같은 오류에 대해서는 패키지보다 우선합니다. 애플리케이션의 `Render`가 `nil`을 반환하면 Laravel은 각 패키지의 `Render`를 순서대로 시도합니다.

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- Packages can send the application's logs somewhere of their own, like an error tracker, through `app.LogHandler`. It takes a function that receives the application's `slog` handler and returns a handler that sees every record first. Pass each record on to the application's handler as well, so the application's log channels still receive it. `slog.NewMultiHandler` sends each record to both: -->
패키지는 `app.LogHandler`를 통해 애플리케이션의 로그를 오류 추적기 같은 자체 대상으로 보낼 수 있습니다. 이는 애플리케이션의 `slog` 핸들러를 받아 모든 레코드를 먼저 처리하는 핸들러를 반환하는 함수를 받습니다. 애플리케이션의 로그 채널에서도 레코드를 계속 수신할 수 있도록 각 레코드를 애플리케이션의 핸들러에도 전달하세요. `slog.NewMultiHandler`는 각 레코드를 양쪽 모두에 보냅니다:

```go
func (t *Tracker) Register(app *laravel.Registrar) error {
	if t.key == "" {
		return nil
	}

	app.LogHandler(func(next slog.Handler) slog.Handler {
		return slog.NewMultiHandler(next, t.Handler(slog.LevelError))
	})

	return nil
}
```

<!-- Here, `t.Handler` stands for the package's own `slog.Handler`, which sends records at or above the given level to the tracker. Your handler receives each record with the context it was logged with, so `web.RequestID(ctx)` returns the ID of the request that logged the record. To learn which records Laravel logs (including a line for each request), check out the [logging guide](logging.md). -->
여기서 `t.Handler`는 패키지 자체의 `slog.Handler`를 나타내며, 지정된 수준 이상의 레코드를 추적기로 보냅니다. 핸들러는 각 레코드를 기록 당시의 컨텍스트와 함께 받으므로, `web.RequestID(ctx)`는 해당 레코드를 기록한 요청의 ID를 반환합니다. Laravel이 어떤 레코드를 기록하는지(요청마다 기록되는 한 줄을 포함하여) 알아보려면 [logging guide](logging.md)를 확인하세요.

<a name="checks-at-startup"></a>
<!-- ## Checks at startup -->
## Checks at startup

<!-- Returning an error from `Register` prevents the application from starting, catching misconfigurations at deploy time rather than on the first request. For example, a quote with a line break in it can't be sent in a header, so when its header is on, the quotes package checks every quote at the end of `Register`: -->
`Register`에서 오류를 반환하면 애플리케이션이 시작하지 않으므로 첫 요청이 아닌 배포 시점에 잘못된 설정을 발견할 수 있습니다. 예를 들어 줄바꿈이 포함된 명언은 헤더로 보낼 수 없으므로 명언 패키지는 헤더 기능이 켜져 있으면 `Register`의 마지막에서 모든 명언을 확인합니다.

```go
if !cfg.Header {
	return nil
}

i := slices.IndexFunc(q.all, func(quote string) bool {
	return strings.ContainsFunc(quote, unicode.IsControl)
})
if i >= 0 {
	return fmt.Errorf(
		"the quote %q can't be sent in a header: turn off INSPIRE_HEADER, or remove the quote",
		q.all[i],
	)
}

return nil
```

<!-- The startup error names your package's type, so developers can immediately identify the failing package. -->
시작 시 발생하는 오류에는 패키지의 타입이 명시되므로 개발자가 문제가 발생한 패키지를 즉시 식별할 수 있습니다.

<!-- Laravel may call `Register` more than once on the same value, for example when a test looks up an application's migrations before it builds the application. Make each call set your package up identically by assigning its settings and lists in `Register`, as `q.all = slices.Concat(...)` does, rather than appending to what an earlier call left behind. -->
Laravel은 동일한 값에 대해 `Register`를 여러 번 호출할 수 있습니다. 예를 들어 테스트에서 애플리케이션을 빌드하기 전에 애플리케이션의 마이그레이션을 조회하는 경우가 그렇습니다. 이전 호출이 남긴 내용에 추가하는 대신, `q.all = slices.Concat(...)`처럼 `Register`에서 설정과 목록을 할당하여 호출할 때마다 패키지가 동일하게 설정되도록 하세요.

<a name="testing-packages"></a>
<!-- ## Testing packages -->
## Testing packages

<!-- Place your package's tests in `_test.go` files beside its code (for example, `inspire_test.go`) in an `inspire_test` package. Because Go compiles an `_test` package separately, your tests exercise your package through its exported API, as an application will. -->
패키지의 테스트는 코드 옆에 있는 `_test.go` 파일(예: `inspire_test.go`)에 작성하고, `inspire_test` 패키지에 넣으세요. Go는 `_test` 패키지를 별도로 컴파일하므로, 테스트는 애플리케이션에서와 마찬가지로 패키지의 공개 API를 통해 패키지를 테스트합니다.

<!-- Unlike an application, a package doesn't have a `bootstrap/app.go` or `tests/tests.go`. Extract a helper function, like `newApp`, that passes `laravel.Options` with your package installed to `laraveltest.New` and accepts variadic `laraveltest.Option` values so individual tests can override settings: -->
애플리케이션과 달리 패키지에는 `bootstrap/app.go`나 `tests/tests.go`가 없습니다. `newApp` 같은 헬퍼 함수를 추출하여 패키지가 설치된 `laravel.Options`를 `laraveltest.New`에 전달하고, 개별 테스트에서 설정을 재정의할 수 있도록 가변 인자로 `laraveltest.Option` 값을 받게 하세요:

```go
package inspire_test

import (
	"testing"

	laravel "go.laravel.com"
	"go.laravel.com/laraveltest"

	"github.com/example/inspire"
)

func newApp(t testing.TB, with ...laraveltest.Option) *laraveltest.Client {
	t.Helper()

	return laraveltest.New(t, laravel.Options{
		Packages: []laravel.Package{inspire.New()},
	}, with...)
}

func TestTheRouteAnswersWithAQuote(t *testing.T) {
	client := newApp(t)

	client.Get("/inspire").AssertOK().AssertHeaderPresent("X-Inspiration")
	client.Get("/vendor/inspire/inspire.css").AssertOK()
}
```

<!-- Extract the helper, not a shared application instance. Each call to `newApp` builds a fresh application with its own sessions, cache, fakes, clock, and configuration, so tests can't affect one another and may run in parallel with `t.Parallel()`. Calling `t.Helper()` makes Go report setup failures on the calling test's line instead of inside `newApp`. -->
공유 애플리케이션 인스턴스가 아니라 헬퍼를 추출하세요. `newApp`을 호출할 때마다 자체 세션, 캐시, 페이크, 시계, 구성을 갖춘 새 애플리케이션이 생성되므로 테스트가 서로 영향을 줄 수 없으며 `t.Parallel()`을 사용해 병렬로 실행할 수 있습니다. `t.Helper()`을 호출하면 Go가 설정 실패를 `newApp` 내부가 아닌 호출한 테스트의 해당 줄에서 보고합니다.

<!-- As your test suite grows across multiple files, move `newApp` into a file like `helpers_test.go` in `package inspire_test` so every `*_test.go` file in the package can call it. If your module has several Go packages that all need the same test application, place the helper in an `internal/testapp` package. -->
테스트 스위트가 여러 파일로 확장되면 `newApp`을 `package inspire_test`의 `helpers_test.go` 같은 파일로 옮겨 패키지의 모든 `*_test.go` 파일에서 호출할 수 있도록 하세요. 모듈에 동일한 테스트 애플리케이션이 필요한 Go 패키지가 여러 개 있다면 헬퍼를 `internal/testapp` 패키지에 배치하세요.

<!-- When every test in your package needs shared setup, such as a database driver and [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database) for package migrations, default environment variables, or a host route to verify package middleware, add that setup inside `newApp`. Prepend your shared `laraveltest.Option` values before `with...` so options passed by a single test override the defaults: -->
패키지의 모든 테스트에 패키지 마이그레이션을 위한 데이터베이스 드라이버와 [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database), 기본 환경 변수, 패키지 미들웨어를 검증하기 위한 호스트 라우트 등의 공통 설정이 필요하다면 해당 설정을 `newApp` 내부에 추가하세요. 개별 테스트에서 전달한 옵션이 기본값을 재정의하도록 공통 `laraveltest.Option` 값을 `with...` 앞에 추가하세요:

```go
// helpers_test.go
package inspire_test

import (
	"testing"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"
	"go.laravel.com/laraveltest"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"github.com/example/inspire"
)

func newApp(t testing.TB, with ...laraveltest.Option) *laraveltest.Client {
	t.Helper()

	with = append([]laraveltest.Option{
		laraveltest.Env(map[string]string{"DATABASE_URL": "sqlite::memory:"}),
		laraveltest.RefreshDatabase,
	}, with...)

	return laraveltest.New(t, laravel.Options{
		Drivers:  []db.Driver{sqlite.Driver},
		Packages: []laravel.Package{inspire.New()},
		Routes: laravel.Routes{
			Web: func(route *routing.Router, _ *config.Config) {
				route.Get("/host", func(r *web.Request) *web.Response {
					return web.Text("ok")
				})
			},
		},
	}, with...)
}
```

<!-- When a package repository has no `.env` file, your package's settings keep their fallbacks. When a single test needs a setting changed, pass `laraveltest.Env` to `newApp`: -->
패키지 저장소에 `.env` 파일이 없으면 패키지 설정은 대체 기본값을 유지합니다. 하나의 테스트에서 설정을 바꿔야 한다면 `newApp`에 `laraveltest.Env`를 전달하세요.

```go
func TestTurningOffTheHeaderSkipsTheMiddleware(t *testing.T) {
	client := newApp(t, laraveltest.Env(map[string]string{"INSPIRE_HEADER": "off"}))

	client.Get("/inspire").AssertOK().AssertHeaderMissing("X-Inspiration")
}
```

<!-- If a single test needs to adjust `laravel.Options` directly, for example to check that a consuming application can remove your package's middleware, pass a `laraveltest.OptionFunc` to `newApp`: -->
개별 테스트에서 `laravel.Options`을 직접 조정해야 한다면, 예를 들어 패키지를 사용하는 애플리케이션이 패키지의 미들웨어를 제거할 수 있는지 확인하려면 `newApp`에 `laraveltest.OptionFunc`을 전달하세요:

```go
func TestAnApplicationCanRemoveTheMiddleware(t *testing.T) {
	client := newApp(t, laraveltest.OptionFunc(func(_ testing.TB, options *laravel.Options) {
		options.Middleware = func(m *laravel.Middleware, _ *config.Config) {
			m.Remove(inspire.AddInspiration{})
		}
	}))

	client.Get("/inspire").AssertOK().AssertHeaderMissing("X-Inspiration")
}
```

<!-- Because `laraveltest.New` fails the test when the application can't start, test a [startup check](#checks-at-startup) by calling `laravel.New` yourself and asserting that it returns an error: -->
`laraveltest.New`는 애플리케이션이 시작하지 못하면 테스트를 실패시키므로 [startup check](#checks-at-startup)는 `laravel.New`를 직접 호출하고 오류가 반환되는지 단언하여 테스트하세요.

```go
func TestAQuoteWithALineBreakStopsTheApplication(t *testing.T) {
	_, err := laravel.New(laravel.Options{
		Config: laraveltest.Config(),
		Env:    config.NewEnv(nil),
		Packages: []laravel.Package{
			inspire.New(func(cfg *inspire.Config) {
				cfg.Quotes = append(cfg.Quotes, "Line one\nLine two")
			}),
		},
	})

	if err == nil || !strings.Contains(err.Error(), "can't be sent in a header") {
		t.Fatalf("got %v, want an error about the header", err)
	}
}
```

<!-- Run your package's tests with `go test ./...`. To explore additional requests, assertions, and fakes the test client offers, check out the [testing guide](testing.md). -->
`go test ./...`로 패키지의 테스트를 실행하세요. 테스트 클라이언트가 제공하는 추가 요청, 단언, 페이크는 [testing guide](testing.md)를 확인하세요.
