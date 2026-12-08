<!-- # Package development -->
# Package development

<!--
- [Introduction](#introduction)
- [Creating a package](#creating-a-package)
- [Installing a package](#installing-a-package)
- [Configuration](#configuration)
    - [Changing a package's settings](#changing-a-packages-settings)
- [Services](#services)
- [Routes](#routes)
    - [Broadcast channels](#broadcast-channels)
- [Middleware](#middleware)
- [Views](#views)
- [Assets](#assets)
    - [Building assets with Vite](#building-assets-with-vite)
- [Migrations](#migrations)
    - [Seeders](#seeders)
- [Commands](#commands)
- [Jobs, listeners, and scheduled tasks](#jobs-listeners-and-scheduled-tasks)
- [Feature flags](#feature-flags)
- [Stores and drivers](#stores-and-drivers)
- [Errors](#errors)
- [Logging](#logging)
- [Checks at startup](#checks-at-startup)
- [Testing packages](#testing-packages)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Creating a package](#creating-a-package)
- [Installing a package](#installing-a-package)
- [Configuration](#configuration)
    - [Changing a package's settings](#changing-a-packages-settings)
- [Services](#services)
- [Routes](#routes)
    - [Broadcast channels](#broadcast-channels)
- [Middleware](#middleware)
- [Views](#views)
- [Assets](#assets)
    - [Building assets with Vite](#building-assets-with-vite)
- [Migrations](#migrations)
    - [Seeders](#seeders)
- [Commands](#commands)
- [Jobs, listeners, and scheduled tasks](#jobs-listeners-and-scheduled-tasks)
- [Feature flags](#feature-flags)
- [Stores and drivers](#stores-and-drivers)
- [Errors](#errors)
- [Logging](#logging)
- [Checks at startup](#checks-at-startup)
- [Testing packages](#testing-packages)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Packages are the main way to add features to Laravel. A package might be a client for a payment provider, or a complete admin panel with its own routes, views, and tables. -->
패키지는 Laravel에 기능을 추가하는 주요 수단입니다. 패키지는 결제 서비스 제공업체용 클라이언트일 수도 있고, 자체 라우트, 뷰, 테이블을 갖춘 완전한 관리자 패널일 수도 있습니다.

<!-- Many Go modules, such as an SDK for a payment provider, work in any Go program, and you add them with `go get` as usual. This page covers the other kind: modules built for Laravel, which add routes, middleware, views, assets, migrations, and commands to an application. A Laravel package is an ordinary Go module with a type that implements `laravel.Package`, and an application installs the package by adding a value of that type to its options. -->
결제 서비스 제공업체용 SDK와 같은 많은 Go 모듈은 어떤 Go 프로그램에서든 작동하며, 평소처럼 `go get`으로 추가할 수 있습니다. 이 페이지에서는 다른 종류의 모듈, 즉 애플리케이션에 라우트, 미들웨어, 뷰, 에셋, 마이그레이션, 명령어를 추가하는 Laravel용 모듈을 다룹니다. Laravel 패키지는 `laravel.Package`을 구현하는 타입이 있는 일반적인 Go 모듈이며, 애플리케이션은 해당 타입의 값을 옵션에 추가하여 패키지를 설치합니다.

<!-- To show each piece, this page builds `github.com/example/inspire`, a package that serves inspiring quotes. Along the way, the package adds settings, routes, middleware, a view, and a stylesheet to every application that installs it. -->
각 구성 요소를 보여주기 위해 이 페이지에서는 영감을 주는 명언을 제공하는 패키지인 `github.com/example/inspire`을 만듭니다. 이 과정에서 패키지는 자신을 설치하는 모든 애플리케이션에 설정, 라우트, 미들웨어, 뷰, 스타일시트를 추가합니다.

<a name="creating-a-package"></a>
<!-- ## Creating a package -->
## Creating a package

<!-- Create a module, and add Laravel to it: -->
모듈을 만들고 Laravel을 추가합니다:

```shell
go mod init github.com/example/inspire
go get github.com/laravel/go-framework
```

<!-- A package is any type with a `Register` method that takes a `*laravel.Registrar`. Laravel calls `Register` when the application starts, and your package adds its routes, middleware, and everything else through the registrar's methods. Each method matches one of the options that your application sets in `bootstrap/app.go`: -->
패키지는 `*laravel.Registrar`을 인자로 받는 `Register` 메서드가 있는 모든 타입입니다. Laravel은 애플리케이션이 시작될 때 `Register`를 호출하며, 패키지는 등록자의 메서드를 통해 라우트, 미들웨어, 그 밖의 모든 것을 추가합니다. 각 메서드는 애플리케이션이 `bootstrap/app.go`에서 설정하는 옵션 중 하나에 대응합니다:

```go
// Package inspire serves inspiring quotes in a Laravel application.
package inspire

import (
	"math/rand/v2"

	laravel "github.com/laravel/go-framework"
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
	// Read settings, then add routes, middleware, assets, and more...

	return nil
}

// Random returns one of the quotes.
func (q *Quotes) Random() string {
	return q.all[rand.IntN(len(q.all))]
}
```

<!-- Your package calls every registrar method it needs from that one `Register` method. You may call any of these: -->
패키지는 이 하나의 `Register` 메서드에서 필요한 모든 등록자 메서드를 호출합니다. 다음 중 어느 것이든 호출할 수 있습니다:

<!--
| Method | Adds |
| --- | --- |
| `Env()` | Nothing. It returns the environment to read [your settings](#configuration) from. |
| `Config()` | Nothing. It returns the application's configuration. |
| `Services` | The package's [services](#services), which its jobs and the application's handlers find through the context |
| `Web`, `API` | [Routes](#routes) in the web or API group |
| `Channels` | [Broadcast channels](#broadcast-channels) and who may subscribe to them |
| `Middleware` | [Middleware](#middleware), to the global, web, or API stack |
| `Assets` | [Files](#assets) served at `/vendor/<namespace>/` |
| `Migrations`, `Seeders` | [Migrations](#migrations) that `migrate` runs, and [seeders](#seeders) that `db:seed` runs |
| `Commands` | [Commands](#commands) that the application runs by name |
| `Jobs`, `Listeners`, `Schedule` | [Queued jobs, event listeners, and scheduled tasks](#jobs-listeners-and-scheduled-tasks) |
| `Features` | [Feature flags](#feature-flags) |
| `Mailer`, `NotificationChannels`, `QueueConnection`, `Ticks` | A [mailer](mail.md#writing-a-transport), [notification channels](notifications.md#channels-of-your-own), a [queue connection](queues.md#writing-a-driver), or [ticks](scheduling.md#ticks), which work as the application's own do |
| `SlackActions` | The [actions](slack.md#writing-actions) behind the package's Slack buttons and menus |
-->
| 메서드 | 추가하는 항목 |
| --- | --- |
| `Env()` | 아무것도 추가하지 않습니다. [your settings](#configuration)을 읽어 올 환경을 반환합니다. |
| `Config()` | 아무것도 추가하지 않습니다. 애플리케이션의 설정을 반환합니다. |
| `Services` | 패키지의 작업과 애플리케이션의 핸들러가 컨텍스트를 통해 찾는 패키지의 [services](#services) |
| `Web`, `API` | 웹 또는 API 그룹에 [Routes](#routes) |
| `Channels` | [Broadcast channels](#broadcast-channels) 및 이를 구독할 수 있는 대상 |
| `Middleware` | 전역, 웹 또는 API 스택에 [Middleware](#middleware) 추가 |
| `Assets` | `/vendor/<namespace>/`에서 제공되는 [Files](#assets) |
| `Migrations`, `Seeders` | `migrate`이 실행하는 [Migrations](#migrations) 및 `db:seed`이 실행하는 [seeders](#seeders) |
| `Commands` | 애플리케이션이 이름으로 실행하는 [Commands](#commands) |
| `Jobs`, `Listeners`, `Schedule` | [Queued jobs, event listeners, and scheduled tasks](#jobs-listeners-and-scheduled-tasks) |
| `Features` | [Feature flags](#feature-flags) |
| `Mailer`, `NotificationChannels`, `QueueConnection`, `Ticks` | 애플리케이션 자체의 항목과 동일하게 작동하는 [mailer](mail.md#writing-a-transport), [notification channels](notifications.md#channels-of-your-own), [queue connection](queues.md#writing-a-driver) 또는 [ticks](scheduling.md#ticks) |
| `SlackActions` | 패키지의 Slack 버튼과 메뉴를 처리하는 [actions](slack.md#writing-actions) |

<a name="installing-a-package"></a>
<!-- ## Installing a package -->
## Installing a package

<!-- Installing a package takes two steps. First, add the module to your application: -->
패키지는 두 단계로 설치합니다. 먼저 애플리케이션에 모듈을 추가합니다:

```shell
go get github.com/example/inspire
```

<!-- Then add the package to `Packages` in `bootstrap/app.go`: -->
그런 다음 `bootstrap/app.go`의 `Packages`에 패키지를 추가합니다:

```go
package bootstrap

import (
	"github.com/example/inspire"
	laravel "github.com/laravel/go-framework"

	"app/routes"
)

func Options() laravel.Options {
	return laravel.Options{
		Packages: []laravel.Package{inspire.New()},
		Routes:   laravel.Routes{Web: routes.Web, API: routes.API, Health: "/up"},
	}
}
```

<!-- Once the package is listed, its routes, pages, migrations, and commands work in your application. Laravel registers packages in the order you list them, then applies your application's own options after every package, so your application may change or remove anything a package adds. Your tests build their application from the same `bootstrap.Options`, so they install the package too. -->
패키지를 목록에 추가하면 해당 패키지의 라우트, 페이지, 마이그레이션, 명령어가 애플리케이션에서 작동합니다. Laravel은 목록에 나열된 순서대로 패키지를 등록한 다음, 모든 패키지의 등록이 끝난 후 애플리케이션 자체 옵션을 적용하므로 애플리케이션은 패키지가 추가한 모든 항목을 변경하거나 제거할 수 있습니다. 테스트도 동일한 `bootstrap.Options`을 사용해 애플리케이션을 구성하므로 패키지가 함께 설치됩니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Most packages have settings that each application chooses, such as an API key or whether a feature is on. Give your package a `Config` type, and fill it in `Register` from `app.Env()`. That's the environment Laravel reads its own settings from, so your package's settings come from `.env` on a developer's machine and from the process's environment on a server: -->
대부분의 패키지에는 API 키나 기능 활성화 여부처럼 각 애플리케이션에서 선택하는 설정이 있습니다. 패키지에 `Config` 타입을 정의하고, `Register`에서 `app.Env()`의 값으로 채웁니다. 이는 Laravel이 자체 설정을 읽어 오는 환경이므로 패키지 설정은 개발자 컴퓨터에서는 `.env`에서, 서버에서는 프로세스 환경에서 가져옵니다:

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
		Quotes: strings.FieldsFunc(env.String("INSPIRE_QUOTES", ""), func(c rune) bool { return c == '|' }),
	}
	q.all = slices.Concat(builtIn, cfg.Quotes)

	// ...

	return nil
}
```

<!-- Here, `builtIn` is the package's own list of quotes. If a variable holds a value that doesn't parse, such as `INSPIRE_HEADER=maybe`, the application refuses to start, and its error lists your package's setting beside any of Laravel's own settings that are invalid. -->
여기서 `builtIn`은 패키지 자체의 명언 목록입니다. 변수에 `INSPIRE_HEADER=maybe`처럼 파싱할 수 없는 값이 들어 있으면 애플리케이션은 시작을 거부하며, 오류에는 유효하지 않은 Laravel 자체 설정과 함께 패키지 설정도 나열됩니다.

<a name="changing-a-packages-settings"></a>
<!-- ### Changing a package's settings -->
### Changing a package's settings

<!-- Sometimes an application needs to set a value in code instead of in its environment, such as adding a quote of its own. To support that, let your constructor take functions that change the settings after your package reads them from the environment: -->
애플리케이션이 자체 명언을 추가하는 경우처럼, 환경 대신 코드에서 값을 설정해야 할 때도 있습니다. 이를 지원하려면 패키지가 환경에서 설정을 읽은 후 해당 설정을 변경하는 함수들을 생성자가 받도록 합니다:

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
`Register`에서 환경을 읽은 후 설정을 사용하기 전에 각 함수를 호출합니다:

```go
for _, change := range q.configure {
	change(&cfg)
}
q.all = slices.Concat(builtIn, cfg.Quotes)
```

<!-- An application then passes its change to `inspire.New` in `bootstrap/app.go`: -->
그러면 애플리케이션은 `bootstrap/app.go`에서 `inspire.New`에 변경 사항을 전달합니다:

```go
quotes := inspire.New(func(cfg *inspire.Config) {
	cfg.Quotes = append(cfg.Quotes, "Ship it. - Taylor")
})
```

<a name="services"></a>
<!-- ## Services -->
## Services

<!-- The `*Quotes` value that `New` returns is also your package's service, because it holds the quotes. Your package's routes may use that value directly in `Register`, but its [jobs](#jobs-listeners-and-scheduled-tasks) can't, because a worker builds each job from the data that was queued. Register the value with `app.Services` instead, and give your package a `From` function that returns the value from a context: -->
`New`이 반환하는 `*Quotes` 값은 명언을 보관하므로 패키지의 서비스이기도 합니다. 패키지의 라우트는 `Register`에서 이 값을 직접 사용할 수 있지만, 패키지의 [jobs](#jobs-listeners-and-scheduled-tasks)에서는 사용할 수 없습니다. 워커가 큐에 저장된 데이터로 각 작업을 생성하기 때문입니다. 대신 `app.Services`로 값을 등록하고, 컨텍스트에서 이 값을 반환하는 `From` 함수를 패키지에 제공하세요:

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

<!-- `laravel.ServicesOf` looks up services by their type in the application that the context carries, so register a type that belongs to your package. If two packages register services of the same type, the application refuses to start. Your jobs may then reach the quotes from the `ctx` they receive, and the application's handlers may reach them from the request: -->
`laravel.ServicesOf`은 컨텍스트에 담긴 애플리케이션에서 타입으로 서비스를 조회하므로, 패키지에 속한 타입을 등록하세요. 두 패키지가 같은 타입의 서비스를 등록하면 애플리케이션은 시작을 거부합니다. 그러면 작업에서는 전달받은 `ctx`을 통해 명언에 접근할 수 있고, 애플리케이션의 핸들러에서는 요청을 통해 접근할 수 있습니다:

```go
quote := inspire.From(r).Random()
```

<!-- `From` panics if the application didn't list your package in `bootstrap.Options`, because that mistake is in the application's setup, not in any one request. -->
애플리케이션이 `bootstrap.Options`에 패키지를 나열하지 않았다면 `From`은 패닉을 발생시킵니다. 이는 개별 요청이 아니라 애플리케이션 설정의 오류이기 때문입니다.

<a name="routes"></a>
<!-- ## Routes -->
## Routes

<!-- Most packages that serve pages or an API add routes of their own. Add routes to the web group with `app.Web`, or to the API group under `/api` with `app.API`. Each method takes a function shaped like the ones in your application's route files, which receives the router and the application's configuration. The routes run the middleware of the group you add them to: -->
페이지나 API를 제공하는 대부분의 패키지는 자체 라우트를 추가합니다. `app.Web`으로 웹 그룹에 라우트를 추가하거나, `app.API`로 `/api` 아래의 API 그룹에 추가하세요. 각 메서드는 애플리케이션의 라우트 파일에 있는 함수와 같은 형태의 함수를 받으며, 이 함수는 라우터와 애플리케이션 설정을 전달받습니다. 라우트는 자신이 추가된 그룹의 미들웨어를 실행합니다:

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

<!-- Start your routes' names with your package's name, such as `inspire.page`, so applications link to them with `urls.Route(r, "inspire.page")` and the names don't collide with the application's own. If two routes share a path or a name, the application refuses to start, and the error says where each route was registered. -->
라우트 이름은 `inspire.page`처럼 패키지 이름으로 시작하세요. 그러면 애플리케이션에서 `urls.Route(r, "inspire.page")`로 해당 라우트에 연결할 수 있고, 애플리케이션 자체 라우트 이름과 충돌하지 않습니다. 두 라우트가 같은 경로나 이름을 사용하면 애플리케이션은 시작을 거부하며, 오류에는 각 라우트가 등록된 위치가 표시됩니다.

<a name="broadcast-channels"></a>
<!-- ### Broadcast channels -->
### Broadcast channels

<!-- A package that [broadcasts](broadcasting.md) to private or presence channels decides who may subscribe to them. For example, a billing package that pushes each invoice's status to the browser should let only the invoice's owner listen. Authorize your channels with `app.Channels`, which takes the same kind of function as the application's `Routes.Channels`: -->
비공개 채널이나 프레즌스 채널에 [broadcasts](broadcasting.md)하는 패키지는 누가 해당 채널을 구독할 수 있는지 결정합니다. 예를 들어 각 청구서의 상태를 브라우저로 푸시하는 청구 패키지는 청구서 소유자만 수신할 수 있도록 해야 합니다. `app.Channels`로 채널 구독을 인가하세요. 이 메서드는 애플리케이션의 `Routes.Channels`와 같은 종류의 함수를 받습니다:

```go
app.Channels(func(channel *routing.Channels) {
	channel.Private("billing.invoices.{invoice}", b.AuthorizeInvoice)
})
```

<!-- Laravel matches your patterns before the application's, so start each pattern with your package's name, as `billing.invoices.{invoice}` does. Leave `Via` to the application, because `Via` picks the broadcast connection for every channel, not only yours. -->
Laravel은 애플리케이션의 패턴보다 패키지의 패턴을 먼저 매칭하므로, `billing.invoices.{invoice}`처럼 각 패턴을 패키지 이름으로 시작하세요. `Via`은 애플리케이션에 맡기세요. `Via`는 패키지의 채널뿐 아니라 모든 채널의 브로드캐스트 연결을 선택하기 때문입니다.

<a name="middleware"></a>
<!-- ## Middleware -->
## Middleware

<!-- Your package may add [middleware](middleware.md) to the application with `app.Middleware`, which receives the same `*laravel.Middleware` as the application's `Middleware` option. Because your package reads its settings at the top of `Register`, you may add a middleware only when its setting is on, instead of checking the setting on every request: -->
패키지는 `app.Middleware`을 사용하여 애플리케이션에 [middleware](middleware.md)을 추가할 수 있습니다. 이 메서드는 애플리케이션의 `Middleware` 옵션과 동일한 `*laravel.Middleware`을 받습니다. 패키지가 `Register`의 시작 부분에서 설정을 읽으므로, 요청마다 설정을 확인하는 대신 해당 설정이 켜져 있을 때만 미들웨어를 추가할 수 있습니다:

```go
if cfg.Header {
	app.Middleware(func(m *laravel.Middleware) {
		m.Web.Append(AddInspiration{Quotes: q})
	})
}
```

<!-- Here, `AddInspiration` is the package's middleware, which adds a quote to each response's headers. The application's `Middleware` option runs after every package, so an application that doesn't want the header may remove the middleware with `m.Remove(inspire.AddInspiration{})`. -->
여기서 `AddInspiration`는 각 응답의 헤더에 명언을 추가하는 패키지의 미들웨어입니다. 애플리케이션의 `Middleware` 옵션은 모든 패키지 다음에 실행되므로, 이 헤더를 원하지 않는 애플리케이션은 `m.Remove(inspire.AddInspiration{})`로 미들웨어를 제거할 수 있습니다.

<a name="views"></a>
<!-- ## Views -->
## Views

<!-- A package ships its [views](views.md) as `html/template` files that it embeds, so the views compile into the application's binary with the rest of the package. Keep them in a `views` directory in your module, and register them with `app.Views` under your package's namespace: -->
패키지는 [views](views.md)를 임베드한 `html/template` 파일로 제공하므로, 뷰는 패키지의 나머지 부분과 함께 애플리케이션 바이너리로 컴파일됩니다. 모듈의 `views` 디렉터리에 뷰를 저장하고, `app.Views`로 패키지의 네임스페이스 아래에 등록하세요:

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

<!-- The package's quote page links its stylesheet and another of the package's routes: -->
패키지의 명언 페이지는 스타일시트와 패키지의 다른 라우트에 연결됩니다:

```html
<!-- views/quote.html -->

<link rel="stylesheet" href="{{vendorAsset "inspire" "inspire.css"}}">
<blockquote>{{.}}</blockquote>
<a href="{{route "inspire.page"}}">Another</a>
```

<!-- Your package's handlers render a view by its namespace and name, as in `inspire::quote`. Package views may call every one of [Laravel's helpers](templates.md#laravels-helpers), such as `csrfField` and `old`, and link to your package's routes with `route`: -->
패키지의 핸들러는 `inspire::quote`처럼 네임스페이스와 이름으로 뷰를 렌더링합니다. 패키지 뷰는 `csrfField`와 `old` 같은 [Laravel's helpers](templates.md#laravels-helpers)의 모든 함수를 호출할 수 있으며, `route`로 패키지의 라우트에 연결할 수 있습니다:

```go
// Page answers GET /inspire/page with a quote on a page.
func (q *Quotes) Page(r *web.Request) *web.Response {
	return web.View("inspire::quote", q.Random())
}
```

<!-- Your views may include each other by their namespaced names, as in `{{template "inspire::card" .}}`. They may also include Laravel's own views, such as `{{template "mail::button" ...}}` in a package's mail. -->
뷰는 `{{template "inspire::card" .}}`처럼 네임스페이스가 포함된 이름으로 서로를 포함할 수 있습니다. 패키지의 메일에서 사용하는 `{{template "mail::button" ...}}`처럼 Laravel 자체의 뷰도 포함할 수 있습니다.

<!-- To give your views functions of your own, such as one that formats a quote's author, add them with `app.ViewFuncs`. It takes the same kind of function as the application's [`ViewFuncs` option](views.md#sharing-data-with-all-views), which receives the context of each render. Your functions are available in every view, including the application's. If the application defines a function with the same name, the application's function replaces yours, so start each name with your package's name: -->
명언의 저자 표시 형식을 지정하는 함수처럼 뷰에 직접 만든 함수를 제공하려면 `app.ViewFuncs`로 추가하세요. 이는 각 렌더링의 컨텍스트를 받는 애플리케이션의 [`ViewFuncs` option](views.md#sharing-data-with-all-views)와 같은 종류의 함수를 받습니다. 추가한 함수는 애플리케이션의 뷰를 포함한 모든 뷰에서 사용할 수 있습니다. 애플리케이션이 같은 이름의 함수를 정의하면 애플리케이션의 함수가 패키지의 함수를 대체하므로, 각 함수 이름은 패키지 이름으로 시작하세요:

```go
app.ViewFuncs(func(ctx context.Context) template.FuncMap {
	return template.FuncMap{
		"inspireAuthor": func(name string) string { return "by " + name },
	}
})
```

<!-- An application that wants your page in its own design may replace the view with its own file at `resources/views/vendor/inspire/quote.html`. To start from a copy of your view, the developer runs `go run . vendor:publish inspire quote`. The file replaces only that one view, so document the data each of your views receives, and keep each view small enough that an application can copy and change it in a few minutes. -->
페이지에 자체 디자인을 적용하려는 애플리케이션은 `resources/views/vendor/inspire/quote.html`에 자체 파일을 두어 뷰를 대체할 수 있습니다. 뷰의 복사본에서 시작하려면 개발자는 `go run . vendor:publish inspire quote`를 실행합니다. 이 파일은 해당 뷰 하나만 대체하므로, 각 뷰가 받는 데이터를 문서화하고 애플리케이션에서 몇 분 안에 복사하고 수정할 수 있을 만큼 각 뷰를 작게 유지하세요.

<a name="assets"></a>
<!-- ## Assets -->
## Assets

<!-- A deployed application is often a single binary, without your package's source files beside it. So your package embeds its stylesheets, scripts, and images with `//go:embed` and registers them with `app.Assets`, and Laravel serves them at `/vendor/<namespace>/<path>`: -->
배포된 애플리케이션은 패키지의 소스 파일 없이 단일 바이너리로만 구성되는 경우가 많습니다. 따라서 패키지는 `//go:embed`로 스타일시트, 스크립트, 이미지를 임베드하고 `app.Assets`로 등록하며, Laravel은 이를 `/vendor/<namespace>/<path>`에서 제공합니다:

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

<!-- To link to an asset from any view, including a mail view, use the `vendorAsset` function: -->
메일 뷰를 포함한 모든 뷰에서 에셋에 링크하려면 `vendorAsset` 함수를 사용하세요:

```html
<link rel="stylesheet" href="{{vendorAsset "inspire" "inspire.css"}}">
```

<!-- In Go code, such as a handler, call `view.VendorAsset(r, "inspire", "inspire.css")` instead. The URL includes a hash of the file's contents, as in `/vendor/inspire/inspire.css?id=34b6aba934cd2bfe`, so browsers may cache the file for a year and still download each new version. An application may replace one of your assets by placing its own file in `public/vendor/inspire`. -->
핸들러와 같은 Go 코드에서는 대신 `view.VendorAsset(r, "inspire", "inspire.css")`를 호출하세요. URL에는 `/vendor/inspire/inspire.css?id=34b6aba934cd2bfe`처럼 파일 내용의 해시가 포함되므로, 브라우저는 파일을 1년 동안 캐시하면서도 새 버전이 나올 때마다 다운로드할 수 있습니다. 애플리케이션은 `public/vendor/inspire`에 자체 파일을 배치하여 패키지의 에셋 중 하나를 대체할 수 있습니다.

<a name="building-assets-with-vite"></a>
<!-- ### Building assets with Vite -->
### Building assets with Vite

<!-- If your package has JavaScript or CSS of its own, such as an admin dashboard's scripts, you may build the files with Vite. Build them before you release, and embed the build directory as you would any other assets, so applications that install your package don't need Node or Vite. -->
패키지에 관리자 대시보드의 스크립트와 같은 자체 JavaScript나 CSS가 있다면 Vite로 파일을 빌드할 수 있습니다. 릴리스하기 전에 파일을 빌드하고 다른 에셋과 마찬가지로 빌드 디렉터리를 임베드하면, 패키지를 설치하는 애플리케이션에 Node나 Vite가 필요하지 않습니다.

<!-- For a single JavaScript entry point, this Vite configuration builds `dist/app.js`, and `dist/style.css` if the entry imports CSS. The file names stay the same from one build to the next, so your views can link to them: -->
단일 JavaScript 진입점의 경우, 이 Vite 설정은 `dist/app.js`를 빌드하며 진입점에서 CSS를 가져오면 `dist/style.css`도 빌드합니다. 빌드가 바뀌어도 파일 이름은 동일하게 유지되므로 뷰에서 해당 파일에 링크할 수 있습니다:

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

<!-- Set `base` to the URL your package serves its files from, such as `/vendor/dashboard/`, so the URLs of fonts and images in your CSS resolve. Then register `dist` with `app.Assets`, as the [assets](#assets) section shows, and link the built files from your views: -->
CSS에 있는 글꼴과 이미지의 URL이 올바르게 해석되도록 `base`를 `/vendor/dashboard/`처럼 패키지가 파일을 제공하는 URL로 설정하세요. 그런 다음 [assets](#assets) 섹션에 나온 대로 `app.Assets`로 `dist`를 등록하고, 뷰에서 빌드된 파일에 링크하세요:

```html
<link rel="stylesheet" href="{{vendorAsset "dashboard" "style.css"}}">
<script type="module" src="{{vendorAsset "dashboard" "app.js"}}"></script>
```

<!-- An application downloads your module from its repository, so it receives only the files you commit. Commit `dist` rather than listing it in `.gitignore`, and rebuild it before you tag each release. -->
애플리케이션은 모듈을 해당 저장소에서 다운로드하므로 커밋한 파일만 받습니다. `dist`를 `.gitignore`에 나열하는 대신 커밋하고, 각 릴리스에 태그를 지정하기 전에 다시 빌드하세요.

<a name="migrations"></a>
<!-- ## Migrations -->
## Migrations

<!-- If your package stores data, such as a billing package's invoices, it ships [migrations](migrations.md) that create its tables. Keep them in a `migrations` package inside your module, with an `All` list like the one your application keeps, and add them with `app.Migrations`: -->
패키지가 청구 패키지의 청구서와 같은 데이터를 저장한다면, 해당 테이블을 생성하는 [migrations](migrations.md)를 함께 제공합니다. 애플리케이션에서 유지하는 것과 같은 `All` 목록과 함께 모듈 내부의 `migrations` 패키지에 보관하고, `app.Migrations`로 추가하세요:

```go
app.Migrations(migrations.All...)
```

<!-- When an application runs `migrate`, Laravel runs your package's migrations together with the application's own, ordered by name, and `laraveltest.RefreshDatabase` builds them into the test database too. Start each migration's name with the time you created it, as `make:migration` does, such as `2026_11_11_090000_create_invoices_table`, so it runs after the tables it depends on. -->
애플리케이션이 `migrate`를 실행하면 Laravel은 패키지의 마이그레이션을 애플리케이션 자체의 마이그레이션과 함께 이름순으로 실행하며, `laraveltest.RefreshDatabase`도 이를 테스트 데이터베이스에 적용합니다. 의존하는 테이블이 생성된 후에 실행되도록, `make:migration`처럼 각 마이그레이션의 이름을 생성 시각으로 시작하세요. 예를 들면 `2026_11_11_090000_create_invoices_table`와 같습니다.

<a name="seeders"></a>
<!-- ### Seeders -->
### Seeders

<!-- If your tables need rows before the application can work, such as the plans a billing package offers, ship a [seeder](seeding.md) that writes them, and add it with `app.Seeders`: -->
결제 패키지가 제공하는 요금제처럼 애플리케이션이 작동하기 전에 테이블에 행이 있어야 한다면, 해당 행을 기록하는 [seeder](seeding.md)를 포함하고 `app.Seeders`로 추가하세요:

```go
app.Seeders(laravel.Seeder{Name: "billing:plans", Run: seedPlans})
```

<!-- `db:seed` runs your seeders before the application's own, so the application's seeders may refer to the rows yours wrote. Start each seeder's name with your package's name, as `billing:plans` does. An application may replace one of your seeders by adding its own seeder with the same name. -->
`db:seed`는 애플리케이션 자체 시더보다 패키지의 시더를 먼저 실행하므로, 애플리케이션의 시더에서 패키지의 시더가 기록한 행을 참조할 수 있습니다. `billing:plans`처럼 각 시더의 이름을 패키지 이름으로 시작하세요. 애플리케이션은 이름이 같은 자체 시더를 추가하여 패키지의 시더를 교체할 수 있습니다.

<a name="commands"></a>
<!-- ## Commands -->
## Commands

<!-- Your package may give applications new [commands](console.md#writing-commands), such as one that lists every quote. Add them with `app.Commands`. A command's `Run` method receives a `ctx` that carries the application, so the command reads the same configuration and database as your routes. For anything else the command needs from your package, such as the quotes, give the command a field: -->
패키지는 모든 인용문을 나열하는 명령어처럼 새로운 [commands](console.md#writing-commands)를 애플리케이션에 제공할 수 있습니다. `app.Commands`로 추가하세요. 명령어의 `Run` 메서드는 애플리케이션을 담은 `ctx`를 받으므로, 명령어는 라우트와 동일한 설정과 데이터베이스를 읽습니다. 인용문처럼 명령어가 패키지에서 필요로 하는 다른 항목은 명령어에 필드를 만들어 전달하세요:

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

<!-- In `Register`, add the command with the package's own value in that field: -->
`Register`에서 해당 필드에 패키지 자체 값을 넣어 명령어를 추가하세요:

```go
app.Commands(&ListQuotes{quotes: q})
```

<!-- Start your commands' names with your package's name, as `inspire:list` does, so `go run . list` shows them together. An application may replace one of your commands by adding its own command with the same name. -->
`inspire:list`처럼 명령어 이름을 패키지 이름으로 시작하면 `go run . list`에서 함께 표시됩니다. 애플리케이션은 이름이 같은 자체 명령어를 추가하여 패키지의 명령어를 교체할 수 있습니다.

<a name="jobs-listeners-and-scheduled-tasks"></a>
<!-- ## Jobs, listeners, and scheduled tasks -->
## Jobs, listeners, and scheduled tasks

<!-- A package may do its work outside a request too, such as emailing a quote of the day to its subscribers each morning. Write the work as a [queued job](queues.md#creating-jobs), and add a value of its type with `app.Jobs` so the application's workers know how to run it. If you leave the type out, dispatching the job returns an error. To run the job on a timetable, schedule it with `app.Schedule`, which takes the same kind of function as the application's [schedule](scheduling.md#scheduling-from-packages): -->
패키지는 매일 아침 구독자에게 오늘의 인용문을 이메일로 보내는 것처럼 요청 외부에서도 작업을 수행할 수 있습니다. 작업을 [queued job](queues.md#creating-jobs)로 작성하고, 애플리케이션의 워커가 실행 방법을 알 수 있도록 `app.Jobs`로 해당 타입의 값을 추가하세요. 타입을 누락하면 작업을 디스패치할 때 오류가 반환됩니다. 시간표에 따라 작업을 실행하려면 애플리케이션의 [schedule](scheduling.md#scheduling-from-packages)와 같은 종류의 함수를 받는 `app.Schedule`로 실행 일정을 설정하세요:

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

<!-- Laravel defines your package's tasks before the application's own. To react to the application's [events](events.md), such as sending a quote to each new user, add listeners with `app.Listeners`. Your listeners run before the application's own listeners of the same event. To learn more, check out the events guide's section on [listeners from packages](events.md#listeners-from-packages). -->
Laravel은 애플리케이션 자체 태스크보다 패키지의 태스크를 먼저 정의합니다. 신규 사용자마다 인용문을 보내는 것처럼 애플리케이션의 [events](events.md)에 반응하려면 `app.Listeners`로 리스너를 추가하세요. 패키지의 리스너는 동일한 이벤트에 대한 애플리케이션 자체 리스너보다 먼저 실행됩니다. 자세한 내용은 이벤트 가이드의 [listeners from packages](events.md#listeners-from-packages) 섹션을 확인하세요.

<a name="feature-flags"></a>
<!-- ## Feature flags -->
## Feature flags

<!-- To roll out a change to your package slowly, such as a new quote picker, define a [feature flag](feature-flags.md) for it and add it with `app.Features`: -->
새로운 인용문 선택기처럼 패키지의 변경 사항을 점진적으로 적용하려면 해당 변경 사항에 대한 [feature flag](feature-flags.md)를 정의하고 `app.Features`로 추가하세요:

```go
var NewPicker = feature.Define("inspire.new_picker", func(ctx context.Context, _ feature.Global) (bool, error) {
	return false, nil
})

func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Features(NewPicker)

	return nil
}
```

<!-- Your handlers check the flag with `feature.Active(r, NewPicker)`, as the application's handlers do. Start each flag's name with your package's name, because two flags with the same name stop the application from starting. -->
핸들러는 애플리케이션의 핸들러와 마찬가지로 `feature.Active(r, NewPicker)`로 플래그를 확인합니다. 이름이 같은 플래그가 두 개 있으면 애플리케이션이 시작되지 않으므로 각 플래그의 이름을 패키지 이름으로 시작하세요.

<a name="stores-and-drivers"></a>
<!-- ## Stores and drivers -->
## Stores and drivers

<!-- A package may give the application another place to keep its data, such as a cache store backed by a service your package wraps. Add the store under a name, and an application selects it with the same setting that selects one of Laravel's own stores: -->
패키지는 자신이 래핑하는 서비스를 기반으로 하는 캐시 저장소처럼 애플리케이션에 데이터를 보관할 또 다른 장소를 제공할 수 있습니다. 저장소에 이름을 지정하여 추가하면 애플리케이션은 Laravel 자체 저장소 중 하나를 선택할 때와 동일한 설정으로 해당 저장소를 선택합니다:

<!--
| Method | Adds | Picked by |
| --- | --- | --- |
| `app.CacheStore(name, store)` | A [`cache.Store`](cache.md#cache-stores-of-your-own) | `CACHE_STORE`, `CACHE_FAILOVER_STORES`, or [`cache.Named`](cache.md#using-several-stores) |
| `app.SessionStore(name, store)` | A [`session.Store`](session.md#session-stores-of-your-own) | `SESSION_DRIVER` |
| `app.FeatureStore(name, store)` | A [`feature.Store`](feature-flags.md#feature-stores-of-your-own) | `FEATURE_STORE` |
| `app.Mailer(name, transport)` | A [`mail.Transport`](mail.md#writing-a-transport) | `MAIL_MAILER` |
| `app.QueueConnection(name, connection)` | A [`queue.Connection`](queues.md#writing-a-driver) | `QUEUE_CONNECTION` |
-->
| 메서드 | 추가 항목 | 선택 설정 |
| --- | --- | --- |
| `app.CacheStore(name, store)` | [`cache.Store`](cache.md#cache-stores-of-your-own) | `CACHE_STORE`, `CACHE_FAILOVER_STORES` 또는 [`cache.Named`](cache.md#using-several-stores) |
| `app.SessionStore(name, store)` | [`session.Store`](session.md#session-stores-of-your-own) | `SESSION_DRIVER` |
| `app.FeatureStore(name, store)` | [`feature.Store`](feature-flags.md#feature-stores-of-your-own) | `FEATURE_STORE` |
| `app.Mailer(name, transport)` | [`mail.Transport`](mail.md#writing-a-transport) | `MAIL_MAILER` |
| `app.QueueConnection(name, connection)` | [`queue.Connection`](queues.md#writing-a-driver) | `QUEUE_CONNECTION` |

<!-- For example, this package adds a cache store named `vault`, so an application that installs the package sets `CACHE_STORE=vault`: -->
예를 들어, 이 패키지는 이름이 `vault`인 캐시 저장소를 추가하므로, 이 패키지를 설치하는 애플리케이션은 `CACHE_STORE=vault`을 설정합니다:

```go
func (v *Vault) Register(app *laravel.Registrar) error {
	app.CacheStore("vault", NewCacheStore(app.Env().String("VAULT_URL", "")))

	return nil
}
```

<!-- Give each store a name of its own. If your package registers a name that one of Laravel's stores uses, such as `redis` or `database`, or a name that another package registered, the application refuses to start. -->
각 저장소에 고유한 이름을 지정하세요. 패키지가 `redis` 또는 `database`처럼 Laravel의 저장소 중 하나가 사용하는 이름이나 다른 패키지가 등록한 이름을 등록하면 애플리케이션이 시작되지 않습니다.

<a name="errors"></a>
<!-- ## Errors -->
## Errors

<!-- Some of your package's errors are the user's problem rather than a bug, such as a payment that the customer's bank declined. That error should reach the browser as a `402`, not a `500`. Give the error type a `StatusCode` method, and Laravel renders the error with that status without the application registering anything: -->
패키지의 오류 중에는 고객의 은행이 결제를 거절한 경우처럼 버그가 아니라 사용자 측의 문제인 것도 있습니다. 이러한 오류는 브라우저에 `500`이 아닌 `402`으로 전달되어야 합니다. 오류 타입에 `StatusCode` 메서드를 추가하면 애플리케이션에서 따로 등록하지 않아도 Laravel이 해당 상태 코드로 오류를 렌더링합니다:

```go
// CardDeclined is a payment the customer's bank refused.
type CardDeclined struct{}

func (CardDeclined) Error() string { return "The card was declined." }

func (CardDeclined) StatusCode() int { return http.StatusPaymentRequired }
```

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- A package may send the application's logs somewhere of its own, such as an error tracker. `app.LogHandler` takes a function that receives the application's `slog` handler and returns a handler that sees every record first. Pass each record on to the application's handler as well, so the application's log channels still receive it. `slog.NewMultiHandler` sends each record to both handlers: -->
패키지는 애플리케이션의 로그를 오류 추적기 같은 자체 대상에 전송할 수 있습니다. `app.LogHandler`은 애플리케이션의 `slog` 핸들러를 받아 모든 레코드를 먼저 확인하는 핸들러를 반환하는 함수를 인자로 받습니다. 애플리케이션의 로그 채널에서도 계속 레코드를 받을 수 있도록 각 레코드를 애플리케이션의 핸들러에도 전달하세요. `slog.NewMultiHandler`은 각 레코드를 두 핸들러 모두에 전송합니다:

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

<!-- Here, `t.Handler` stands for the package's own `slog.Handler`, which sends records at or above the given level to the tracker. Your handler receives each record with the context it was logged with, so `web.RequestID(ctx)` returns the ID of the request that logged the record. To learn which records Laravel logs, such as a line for each request, check out the [logging guide](logging.md). -->
여기서 `t.Handler`은 패키지 자체의 `slog.Handler`을 나타내며, 지정된 레벨 이상의 레코드를 추적기에 전송합니다. 핸들러는 각 레코드가 로깅될 때의 컨텍스트와 함께 해당 레코드를 받으므로, `web.RequestID(ctx)`은 해당 레코드를 로깅한 요청의 ID를 반환합니다. 요청마다 한 줄씩 남기는 로그 등 Laravel이 어떤 레코드를 로깅하는지 알아보려면 [logging guide](logging.md)을 참고하세요.

<a name="checks-at-startup"></a>
<!-- ## Checks at startup -->
## Checks at startup

<!-- A package that can't run with a bad setting should say so when the application starts, rather than on the first request. Return an error from `Register`, and the application doesn't start. The error names your package's type, so the developer knows which package to look at. -->
잘못된 설정으로 실행할 수 없는 패키지는 첫 요청 시점이 아니라 애플리케이션이 시작될 때 이를 알려야 합니다. `Register`에서 오류를 반환하면 애플리케이션이 시작되지 않습니다. 오류에 패키지의 타입이 명시되므로 개발자는 어떤 패키지를 살펴봐야 하는지 알 수 있습니다.

<!-- For example, a quote with a line break in it can't be sent in a header. When its header is on, the quotes package checks every quote in `Register` and refuses to start if one of them has a control character: -->
예를 들어, 줄바꿈이 포함된 인용문은 헤더로 전송할 수 없습니다. 헤더가 활성화되어 있으면 quotes 패키지는 `Register`에서 모든 인용문을 검사하고, 그중 하나라도 제어 문자가 포함되어 있으면 시작을 거부합니다:

```go
if !cfg.Header {
	return nil
}

i := slices.IndexFunc(q.all, func(quote string) bool {
	return strings.ContainsFunc(quote, unicode.IsControl)
})
if i >= 0 {
	return fmt.Errorf("the quote %q can't be sent in a header: turn off INSPIRE_HEADER, or remove the quote", q.all[i])
}
```

<!-- Laravel may call `Register` more than once on the same value, such as when a test looks up your application's migrations before it builds the application. Make each call set your package up identically by assigning its settings and lists in `Register`, as `q.all = slices.Concat(...)` does, rather than appending to what an earlier call left behind. -->
테스트가 애플리케이션을 빌드하기 전에 애플리케이션의 마이그레이션을 조회하는 경우처럼, Laravel은 동일한 값에 대해 `Register`을 여러 번 호출할 수 있습니다. 이전 호출이 남긴 내용에 덧붙이는 대신, `q.all = slices.Concat(...)`처럼 `Register`에서 패키지의 설정과 목록을 할당하여 호출할 때마다 패키지가 동일하게 설정되도록 하세요.

<a name="testing-packages"></a>
<!-- ## Testing packages -->
## Testing packages

<!-- A package has no `bootstrap/app.go` of its own, so its tests build a small application that installs the package, as a real application would. Pass `laraveltest.New` options that list your package: -->
패키지에는 자체 `bootstrap/app.go`이 없으므로, 패키지 테스트에서는 실제 애플리케이션처럼 패키지를 설치하는 작은 애플리케이션을 빌드합니다. 패키지를 나열한 `laraveltest.New` 옵션을 전달하세요:

```go
package inspire_test

import (
	"testing"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/laraveltest"

	"github.com/example/inspire"
)

func TestTheRouteAnswersWithAQuote(t *testing.T) {
	client := laraveltest.New(t, laravel.Options{
		Packages: []laravel.Package{inspire.New()},
	})

	client.Get("/inspire").AssertOK()
}
```

<!-- A test shouldn't depend on the machine it runs on, so `laraveltest.New` gives packages an empty environment, and your package's settings get their fallbacks. To test your package with a setting changed, set the variable with `laraveltest.Env`: -->
테스트는 실행되는 머신에 의존해서는 안 되므로, `laraveltest.New`은 패키지에 빈 환경을 제공하며 패키지 설정에는 대체값이 적용됩니다. 설정을 변경한 상태로 패키지를 테스트하려면 `laraveltest.Env`을 사용하여 변수를 설정하세요:

```go
func TestTheHeaderTurnsOff(t *testing.T) {
	client := laraveltest.New(t, laravel.Options{
		Packages: []laravel.Package{inspire.New()},
	}, laraveltest.Env(map[string]string{"INSPIRE_HEADER": "off"}))

	client.Get("/inspire").AssertOK().AssertHeaderMissing("X-Inspiration")
}
```

<!-- To learn more about the requests, assertions, and fakes the test client offers, check out the [testing guide](testing.md). -->
테스트 클라이언트가 제공하는 요청, 어설션, 페이크에 대해 자세히 알아보려면 [testing guide](testing.md)을 확인하세요.
