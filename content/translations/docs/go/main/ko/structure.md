<!-- # Directory structure -->
# Directory structure

<!--
- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `bootstrap` directory](#the-bootstrap-directory)
    - [The `commands` directory](#the-commands-directory)
    - [The `database` directory](#the-database-directory)
    - [The `features` directory](#the-features-directory)
    - [The `handlers` directory](#the-handlers-directory)
    - [The `jobs` directory](#the-jobs-directory)
    - [The `listeners` directory](#the-listeners-directory)
    - [The `models` directory](#the-models-directory)
    - [The `public` directory](#the-public-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `routes` directory](#the-routes-directory)
    - [The `services` directory](#the-services-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [Adding your own packages](#adding-your-own-packages)
    - [Business logic](#business-logic)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `bootstrap` directory](#the-bootstrap-directory)
    - [The `commands` directory](#the-commands-directory)
    - [The `database` directory](#the-database-directory)
    - [The `features` directory](#the-features-directory)
    - [The `handlers` directory](#the-handlers-directory)
    - [The `jobs` directory](#the-jobs-directory)
    - [The `listeners` directory](#the-listeners-directory)
    - [The `models` directory](#the-models-directory)
    - [The `public` directory](#the-public-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `routes` directory](#the-routes-directory)
    - [The `services` directory](#the-services-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [Adding your own packages](#adding-your-own-packages)
    - [Business logic](#business-logic)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- A new Laravel application already has a place for your routes, handlers, models, and page components, so you, your teammates, and the agents that write code with you know where to find each part. The layout is a starting point. Laravel doesn't look for your code by its location, so you may move a package wherever it reads best in your application. -->
새 Laravel 애플리케이션에는 라우트, 핸들러, 모델, 페이지 컴포넌트를 위한 위치가 이미 마련되어 있으므로, 여러분과 팀원, 함께 코드를 작성하는 에이전트는 각 부분을 어디에서 찾을 수 있는지 알 수 있습니다. 이 구조는 출발점입니다. Laravel은 위치를 기준으로 코드를 찾지 않으므로, 애플리케이션에서 가장 이해하기 쉬운 위치로 패키지를 옮길 수 있습니다.

<!-- As you work, a few paths appear that Git ignores: the `app` binary that `go build` writes, `node_modules/`, the assets Vite builds into `public/build/`, the SSR bundle in `bootstrap/ssr/`, and your `.env` file. -->
작업하다 보면 Git이 무시하는 경로가 몇 가지 생깁니다. `go build`가 생성하는 `app` 바이너리, `node_modules/`, Vite가 `public/build/`에 빌드하는 에셋, `bootstrap/ssr/`의 SSR 번들, 그리고 `.env` 파일입니다.

<a name="the-root-directory"></a>
<!-- ## The root directory -->
## The root directory

<!-- The root of a new application holds these files and directories: -->
새 애플리케이션의 루트에는 다음 파일과 디렉터리가 있습니다:

<!--
| Path | What it holds |
| --- | --- |
| `main.go` | Your program's entry point, which builds your application and runs it. |
| `bootstrap/` | Your application's [options](#the-bootstrap-directory), such as its routes, middleware, database drivers, migrations, and commands. |
| `commands/` | Your [console commands](console.md#writing-commands) and your [schedule](scheduling.md). |
| `database/` | The migrations that create and change your tables, the seeders that fill them, and your model factories. |
| `features/` | Your [feature flags](feature-flags.md). |
| `handlers/` | The functions that answer requests, in a package for each part of your application. |
| `jobs/` | Your [queued jobs](queues.md#creating-jobs), and `jobs.All`, which lists them. |
| `listeners/` | Your [event listeners](events.md#defining-listeners). |
| `models/` | Your [models](models.md), the structs that read and write your tables. |
| `public/` | Files your application serves as they are, such as `favicon.ico` and the assets in `public/build/`. |
| `resources/` | Your frontend's source, such as page components and styles, and your views. |
| `routes/` | Your route files. |
| `services/` | Your application's own [services](#the-services-directory), such as API clients, built from your settings. |
| `storage/` | [Files your application writes](#the-storage-directory) as it runs, such as uploads and logs. |
| `tests/` | Your [tests](testing.md#writing-tests), and `tests.New`, which builds your application for them. |
| `.env.example` | The environment variables your application reads, with placeholder values. |
| `go.mod`, `go.sum` | Your module's name and its dependencies. |
| `package.json`, `vite.config.ts`, `tsconfig.json` | Your frontend's npm packages and scripts, its Vite build, and its TypeScript settings. |
-->
| 경로 | 포함 내용 |
| --- | --- |
| `main.go` | 애플리케이션을 빌드하고 실행하는 프로그램의 진입점입니다. |
| `bootstrap/` | 라우트, 미들웨어, 데이터베이스 드라이버, 마이그레이션, 명령어 등 애플리케이션의 [options](#the-bootstrap-directory). |
| `commands/` | 사용자의 [console commands](console.md#writing-commands) 및 [schedule](scheduling.md). |
| `database/` | 테이블을 생성하고 변경하는 마이그레이션, 테이블에 데이터를 채우는 시더, 모델 팩토리. |
| `features/` | 사용자의 [feature flags](feature-flags.md). |
| `handlers/` | 요청에 응답하는 함수로, 애플리케이션의 각 부분별 패키지에 들어 있습니다. |
| `jobs/` | [queued jobs](queues.md#creating-jobs) 및 그 목록을 담고 있는 `jobs.All`. |
| `listeners/` | 사용자의 [event listeners](events.md#defining-listeners). |
| `models/` | 테이블을 읽고 쓰는 구조체인 [models](models.md). |
| `public/` | `favicon.ico` 및 `public/build/`의 에셋처럼 애플리케이션이 그대로 제공하는 파일. |
| `resources/` | 페이지 컴포넌트와 스타일 같은 프런트엔드 소스 및 뷰. |
| `routes/` | 라우트 파일. |
| `services/` | 설정을 기반으로 생성된 API 클라이언트와 같은 애플리케이션 자체의 [services](#the-services-directory). |
| `storage/` | 실행 중의 [Files your application writes](#the-storage-directory)(예: 업로드 및 로그). |
| `tests/` | [tests](testing.md#writing-tests) 및 이를 위해 애플리케이션을 빌드하는 `tests.New`. |
| `.env.example` | 애플리케이션이 읽는 환경 변수와 해당 변수의 자리표시자 값. |
| `go.mod`, `go.sum` | 모듈의 이름과 의존성. |
| `package.json`, `vite.config.ts`, `tsconfig.json` | 프런트엔드의 npm 패키지와 스크립트, Vite 빌드, TypeScript 설정. |

<!-- `main.go` is short, and most applications never change it. It builds your application from the options in `bootstrap` and runs the command you named on the command line. With no command name, it starts the server: -->
`main.go`는 짧으며, 대부분의 애플리케이션에서는 이를 변경할 일이 없습니다. `bootstrap`의 옵션으로 애플리케이션을 구성하고 명령줄에서 지정한 명령을 실행합니다. 명령 이름을 지정하지 않으면 서버를 시작합니다:

```go
package main

import (
	laravel "github.com/laravel/go-framework"

	"app/bootstrap"
)

func main() {
	laravel.Run(bootstrap.Options())
}
```

<a name="the-bootstrap-directory"></a>
<!-- ### The `bootstrap` directory -->
### The `bootstrap` directory

<!-- `bootstrap/app.go` describes your application in one function, `Options`. It names your views, your route files, and the path of the [health route](routing.md#the-health-route). It lists the [database drivers](database.md#drivers) your application uses, and the lists that your other directories keep, such as your [migrations](migrations.md#registering-migrations) and commands. It also adds the [session authentication](authentication.md) and [Inertia](inertia.md#the-inertia-middleware) middleware to your web routes: -->
`bootstrap/app.go`는 하나의 함수인 `Options`에서 애플리케이션을 정의합니다. 뷰, 라우트 파일, [health route](routing.md#the-health-route)의 경로를 지정합니다. 애플리케이션에서 사용하는 [database drivers](database.md#drivers)와 다른 디렉터리에서 관리하는 [migrations](migrations.md#registering-migrations) 및 명령 등의 목록을 나열합니다. 또한 웹 라우트에 [session authentication](authentication.md) 및 [Inertia](inertia.md#the-inertia-middleware) 미들웨어를 추가합니다:

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/db/postgres"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/web"

	"app/commands"
	"app/database/migrations"
	"app/database/seeders"
	"app/features"
	"app/jobs"
	"app/listeners"
	"app/models"
	"app/resources"
	"app/routes"
	"app/services"
)

func Options() laravel.Options {
	return laravel.Options{
		Services: laravel.BuildServices(services.New),
		Views:    resources.Views,
		Routes: laravel.Routes{
			Web:      routes.Web,
			API:      routes.API,
			Channels: routes.Channels,
			Health:   "/up",
		},
		Drivers:    []db.Driver{postgres.Driver},
		Migrations: migrations.All,
		Seeders:    seeders.All,
		Commands:   commands.All,
		Schedule:   commands.Schedule,
		Listeners:  listeners.All,
		Features:   features.All,
		Jobs:       jobs.All,
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Web.Append(auth.Session[models.User]{})
			m.Web.Append(inertia.Middleware{
				Share:     share,
				ErrorPage: "Error",
			})
		},
	}
}

func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		"name":      config.From(r).App.Name,
		"auth.user": models.CurrentUser(r),
	}, nil
}
```

<!-- You'll come back to `bootstrap/app.go` whenever you [change the default middleware](middleware.md#customizing-the-defaults) or [customize error handling](errors.md#customizing-the-error-handler). The options live in a package of their own so that `main.go` and your tests build the same application. For example, a test calls `laraveltest.New(t, bootstrap.Options())`, as the [testing guide](testing.md) describes. -->
[change the default middleware](middleware.md#customizing-the-defaults) 또는 [customize error handling](errors.md#customizing-the-error-handler) 작업을 할 때마다 `bootstrap/app.go`로 돌아오게 됩니다. `main.go`와 테스트에서 동일한 애플리케이션을 구성할 수 있도록 옵션은 별도의 패키지에 있습니다. 예를 들어, [testing guide](testing.md)에 설명된 대로 테스트에서는 `laraveltest.New(t, bootstrap.Options())`를 호출합니다.

<a name="the-commands-directory"></a>
<!-- ### The `commands` directory -->
### The `commands` directory

<!-- The `commands` directory holds your [console commands](console.md), one file each, and `commands.go`, which lists them in `All`. Your application starts with an example `inspire` command in `inspire.go`, which prints an inspiring quote when you run `go run . inspire`. It's there to show you a command's shape, so you may delete it once you've written your own. Remove `&Inspire{}` from `All` too. -->
`commands` 디렉터리에는 각각 별도의 파일로 작성된 [console commands](console.md)와 이를 `All`에 나열하는 `commands.go`가 있습니다. 애플리케이션에는 처음부터 `inspire.go`에 예제 명령인 `inspire`가 포함되어 있으며, `go run . inspire`를 실행하면 영감을 주는 명언을 출력합니다. 명령의 형태를 보여 주기 위한 것이므로 직접 명령을 작성한 후에는 삭제해도 됩니다. `All`에서도 `&Inspire{}`를 제거하세요.

<!-- To create a command, run `make:command` with the command's name. It writes the new command's file and adds the command to `All`: -->
명령을 생성하려면 명령 이름과 함께 `make:command`를 실행하세요. 새 명령의 파일을 작성하고 해당 명령을 `All`에 추가합니다:

```shell
go run . make:command posts:prune
```

<!-- `schedule.go` holds the `Schedule` function, which defines your [scheduled tasks](scheduling.md), such as a command that runs every night. Your application's schedule starts empty. -->
`schedule.go`에는 매일 밤 실행되는 명령과 같은 [scheduled tasks](scheduling.md)를 정의하는 `Schedule` 함수가 있습니다. 애플리케이션의 스케줄은 처음에는 비어 있습니다.

<a name="the-database-directory"></a>
<!-- ### The `database` directory -->
### The `database` directory

<!-- The `database/migrations` directory holds your [migrations](migrations.md), one file each, and `migrations.go`, which lists them in `All`. Your application starts with migrations that create the `users` table, the `features` table for [feature flags](feature-flags.md), and the `jobs` table for the [database queue](queues.md#the-jobs-table). `go run . make:migration` writes a new migration and adds it to the list. -->
`database/migrations` 디렉터리에는 각각 별도의 파일로 작성된 [migrations](migrations.md)와 이를 `All`에 나열하는 `migrations.go`가 있습니다. 애플리케이션에는 처음부터 `users` 테이블, [feature flags](feature-flags.md)를 위한 `features` 테이블, [database queue](queues.md#the-jobs-table)를 위한 `jobs` 테이블을 생성하는 마이그레이션이 포함되어 있습니다. `go run . make:migration`는 새 마이그레이션을 작성하고 목록에 추가합니다.

<!-- The `database/seeders` directory holds your [seeders](seeding.md), which fill your tables with data for development. `seeders.go` lists them in `All`, in the order that `db:seed` runs them, and the list starts empty. -->
`database/seeders` 디렉터리에는 테이블을 개발용 데이터로 채우는 [seeders](seeding.md)가 있습니다. `seeders.go`는 `db:seed`가 실행하는 순서대로 이를 `All`에 나열하며, 이 목록은 처음에는 비어 있습니다.

<!-- The `database/factories` directory holds your [model factories](factories.md), which make models with fake values for your tests and seeders. Your application starts with a factory for `User`, and `go run . make:factory Post` writes a factory for the `Post` model. -->
`database/factories` 디렉터리에는 테스트와 시더에서 사용할 가짜 값으로 모델을 만드는 [model factories](factories.md)이 들어 있습니다. 애플리케이션에는 기본적으로 `User`용 팩토리가 포함되어 있으며, `go run . make:factory Post`은 `Post` 모델용 팩토리를 작성합니다.

<a name="the-features-directory"></a>
<!-- ### The `features` directory -->
### The `features` directory

<!-- The `features` directory holds your [feature flags](feature-flags.md), and `features.go` lists them in `All`. The list starts empty. -->
`features` 디렉터리에는 [feature flags](feature-flags.md)이 들어 있으며, `features.go`는 이를 `All`에 나열합니다. 이 목록은 처음에는 비어 있습니다.

<a name="the-handlers-directory"></a>
<!-- ### The `handlers` directory -->
### The `handlers` directory

<!-- [Handlers](handlers.md) are the functions your routes call. Give each part of your application its own package, named for what it handles, so a route file reads as `users.Show` and `orders.Store`: -->
[Handlers](handlers.md)는 라우트가 호출하는 함수입니다. 애플리케이션의 각 부분에 처리 대상을 이름으로 하는 별도의 패키지를 지정하면 라우트 파일에서 `users.Show`과 `orders.Store`처럼 읽을 수 있습니다:

```text
handlers/
	orders/
		orders.go
	users/
		users.go
	welcome/
		welcome.go
```

<!-- Your application starts with the `welcome` package, whose `Show` handler renders the `Welcome` page component with `inertia.Render`. -->
애플리케이션에는 기본적으로 `welcome` 패키지가 포함되어 있으며, 이 패키지의 `Show` 핸들러는 `inertia.Render`을 사용하여 `Welcome` 페이지 컴포넌트를 렌더링합니다.

<a name="the-jobs-directory"></a>
<!-- ### The `jobs` directory -->
### The `jobs` directory

<!-- The `jobs` directory holds your [queued jobs](queues.md#creating-jobs), and `jobs.go` lists a value of each job type in `All`. A worker runs only the job types that `All` lists, and the list starts empty. `go run . make:job ProcessPodcast` writes a new job and adds it to the list. -->
`jobs` 디렉터리에는 [queued jobs](queues.md#creating-jobs)이 들어 있으며, `jobs.go`는 각 작업 타입의 값을 `All`에 나열합니다. 워커는 `All`에 나열된 작업 타입만 실행하며, 이 목록은 처음에는 비어 있습니다. `go run . make:job ProcessPodcast`는 새 작업을 작성하고 목록에 추가합니다.

<!-- A job that one of your own packages dispatches may live in that package instead, and `All` lists the job from there. To learn why, check out the section on [business logic](#business-logic). -->
직접 만든 패키지 중 하나에서 디스패치하는 작업은 대신 해당 패키지에 둘 수도 있으며, `All`는 그곳에 있는 작업을 나열합니다. 그 이유를 알아보려면 [business logic](#business-logic) 섹션을 확인하세요.

<a name="the-listeners-directory"></a>
<!-- ### The `listeners` directory -->
### The `listeners` directory

<!-- The `listeners` directory holds your [event listeners](events.md), one file each, and `listeners.go` lists them in `All`. The list starts empty. -->
`listeners` 디렉터리에는 [event listeners](events.md)이 각각 별도의 파일로 들어 있으며, `listeners.go`는 이를 `All`에 나열합니다. 이 목록은 처음에는 비어 있습니다.

<a name="the-models-directory"></a>
<!-- ### The `models` directory -->
### The `models` directory

<!-- The `models` directory holds your [models](models.md), one file per table. A model is a plain struct that reads and writes one of your database tables. Your application starts with a `User` model in `models/user.go` for its `users` table, which [authentication](authentication.md) uses to log users in. Your handlers and tests import the package as `app/models` and use the model as `models.User`. -->
`models` 디렉터리에는 테이블마다 하나의 파일로 된 [models](models.md)이 들어 있습니다. 모델은 데이터베이스 테이블 하나를 읽고 쓰는 일반 구조체입니다. 애플리케이션에는 기본적으로 `users` 테이블을 위한 `User` 모델이 `models/user.go`에 포함되어 있으며, [authentication](authentication.md)는 이 모델을 사용하여 사용자를 로그인시킵니다. 핸들러와 테스트에서는 패키지를 `app/models`으로 가져오고 모델을 `models.User`으로 사용합니다.

<a name="the-public-directory"></a>
<!-- ### The `public` directory -->
### The `public` directory

<!-- Laravel serves the files in `public` to requests that match no route, so `public/favicon.ico` answers a request for `/favicon.ico`. When you run `npm run build`, Vite writes your compiled assets to `public/build`. -->
Laravel은 어떤 라우트와도 일치하지 않는 요청에 `public`의 파일을 제공하므로, `public/favicon.ico`은 `/favicon.ico`에 대한 요청에 응답합니다. `npm run build`을 실행하면 Vite가 컴파일된 에셋을 `public/build`에 저장합니다.

<!-- Anyone may download the files in `public`, so keep templates, configuration, and uploads you haven't checked out of it. -->
누구나 `public`의 파일을 다운로드할 수 있으므로, 템플릿, 설정, 확인하지 않은 업로드 파일은 이 디렉터리에 두지 마세요.

<a name="the-resources-directory"></a>
<!-- ### The `resources` directory -->
### The `resources` directory

<!-- The `resources` directory holds your frontend's source, which Vite builds into `public/build/`, and your views: -->
`resources` 디렉터리에는 Vite가 `public/build/`로 빌드하는 프런트엔드 소스와 뷰가 들어 있습니다:

<!--
| Path | What it holds |
| --- | --- |
| `resources/js/app.tsx` | Your frontend's entry point, which starts Inertia in the browser. |
| `resources/js/pages/` | Your [Inertia](inertia.md) page components. A handler renders one by name, so `inertia.Render("Welcome", ...)` renders `Welcome.tsx`. `Error.tsx` renders your application's [error pages](inertia.md#error-pages). |
| `resources/views/app.html` | The [root view](inertia.md#the-root-view), the HTML document that every Inertia page renders in. Your other [views](views.md) live in `resources/views` too. |
| `resources/css/app.css` | Your styles, which import Tailwind. |
| `resources/images/` | Images your pages import. Vite bundles them with your other assets. |
| `resources/resources.go` | The `Views` variable, which embeds `resources/views` in your binary. `bootstrap/app.go` passes it to Laravel. |
-->
| 경로 | 포함 내용 |
| --- | --- |
| `resources/js/app.tsx` | 브라우저에서 Inertia를 시작하는 프런트엔드의 진입점입니다. |
| `resources/js/pages/` | [Inertia](inertia.md) 페이지 컴포넌트입니다. 핸들러는 이름으로 페이지 컴포넌트를 렌더링하므로, `inertia.Render("Welcome", ...)`는 `Welcome.tsx`를 렌더링합니다. `Error.tsx`는 애플리케이션의 [error pages](inertia.md#error-pages)를 렌더링합니다. |
| `resources/views/app.html` | 모든 Inertia 페이지가 렌더링되는 HTML 문서인 [root view](inertia.md#the-root-view)입니다. 다른 [views](views.md)도 `resources/views`에 있습니다. |
| `resources/css/app.css` | Tailwind를 가져오는 스타일. |
| `resources/images/` | 페이지에서 가져오는 이미지입니다. Vite는 이를 다른 에셋과 함께 번들링합니다. |
| `resources/resources.go` | 바이너리에 `resources/views`을(를) 포함하는 `Views` 변수입니다. `bootstrap/app.go`이(가) 이를 Laravel에 전달합니다. |

<a name="the-routes-directory"></a>
<!-- ### The `routes` directory -->
### The `routes` directory

<!-- The `routes` directory holds your route files. Most routes belong in `routes/web.go`, whose routes run with sessions, encrypted cookies, and [CSRF protection](csrf.md). Routes in `routes/api.go` are stateless and report errors as JSON. Laravel prefixes their URIs with `/api`, so the `/version` route in `routes/api.go` responds at `/api/version`. `routes/channels.go` decides who may subscribe to your [broadcast channels](broadcasting.md#authorizing-subscriptions). To learn more about each route file, check out the routing guide's section on [the default route files](routing.md#the-default-route-files). -->
`routes` 디렉터리에는 라우트 파일이 들어 있습니다. 대부분의 라우트는 `routes/web.go`에 정의하며, 이 파일의 라우트는 세션, 암호화된 쿠키, [CSRF protection](csrf.md)와 함께 실행됩니다. `routes/api.go`의 라우트는 상태를 유지하지 않으며 오류를 JSON으로 반환합니다. Laravel은 이 라우트의 URI에 `/api` 접두사를 붙이므로, `routes/api.go`의 `/version` 라우트는 `/api/version`에서 응답합니다. `routes/channels.go`는 누가 [broadcast channels](broadcasting.md#authorizing-subscriptions)를 구독할 수 있는지 결정합니다. 각 라우트 파일에 대해 자세히 알아보려면 라우팅 가이드의 [the default route files](routing.md#the-default-route-files) 섹션을 확인하세요.

<a name="the-services-directory"></a>
<!-- ### The `services` directory -->
### The `services` directory

<!-- Your handlers and jobs often share a service, such as a payment provider's client, that you build once from your settings. `services/services.go` holds these services in three parts: the `Services` struct, the `New` function that builds the struct from your [settings](configuration.md#your-own-settings), and the `From` function that returns the struct from a context. The struct starts empty. For example, to add a billing client, add a field for it and set the field in `New`: -->
핸들러와 작업은 설정을 바탕으로 한 번 생성하는 서비스(예: 결제 제공업체의 클라이언트)를 공유하는 경우가 많습니다. `services/services.go`는 이러한 서비스를 세 부분으로 구성하여 담습니다. `Services` 구조체, [settings](configuration.md#your-own-settings)를 바탕으로 구조체를 생성하는 `New` 함수, 컨텍스트에서 구조체를 반환하는 `From` 함수입니다. 구조체는 처음에는 비어 있습니다. 예를 들어 청구 클라이언트를 추가하려면 해당 필드를 추가하고 `New`에서 필드 값을 설정하세요:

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

<!-- Here `app/billing` stands for a package of your own. `bootstrap/app.go` passes `New` to Laravel through `laravel.BuildServices`, and Laravel calls `New` once, while it builds your application. Every request shares the services that `New` built, so each service must be safe to use from several goroutines at once. -->
여기서 `app/billing`는 직접 만든 패키지를 나타냅니다. `bootstrap/app.go`는 `laravel.BuildServices`를 통해 `New`를 Laravel에 전달하고, Laravel은 애플리케이션을 구성하는 동안 `New`를 한 번 호출합니다. 모든 요청이 `New`가 생성한 서비스를 공유하므로, 각 서비스는 여러 고루틴에서 동시에 안전하게 사용할 수 있어야 합니다.

<!-- `From` returns the services of the application that a [context carries](context.md#the-application). A [handler](handlers.md#handlers-with-dependencies) or a middleware passes its request, and a [job](queues.md#services-in-jobs), a command, a listener, or a scheduled task passes the `ctx` it received: -->
`From`는 [context carries](context.md#the-application) 애플리케이션의 서비스를 반환합니다. [handler](handlers.md#handlers-with-dependencies) 또는 미들웨어는 자신의 요청을 전달하고, [job](queues.md#services-in-jobs), 명령, 리스너 또는 예약된 작업은 자신이 받은 `ctx`를 전달합니다:

```go
invoices, err := services.From(r).Billing.Invoices(r)
```

<!-- Your tests build the same services, and [replace](testing.md#replacing-dependencies) only the ones a test needs to. When a service calls another API, build its client with Laravel's [HTTP client](http-client.md#base-urls-and-reusable-clients), such as `httpclient.BaseURL("https://api.stripe.com")`, so a test can fake its requests. -->
테스트는 동일한 서비스를 생성하고, 테스트에 필요한 서비스만 [replace](testing.md#replacing-dependencies)합니다. 서비스가 다른 API를 호출할 때는 테스트에서 해당 요청을 모킹할 수 있도록 `httpclient.BaseURL("https://api.stripe.com")`와 같은 Laravel의 [HTTP client](http-client.md#base-urls-and-reusable-clients)를 사용하여 클라이언트를 생성하세요.

<!-- `services` is a package of its own because `bootstrap` imports your handlers and jobs. If a job imported `bootstrap` to reach a service, Go would reject the import cycle. A [package](packages.md#services) you install keeps its services itself, and you reach them through the package, such as `inspire.From(ctx)`. Install packages in `bootstrap.Options`, not in `Services`. -->
`bootstrap`가 핸들러와 작업을 임포트하므로 `services`는 별도의 패키지입니다. 작업이 서비스에 접근하려고 `bootstrap`를 임포트하면 Go는 순환 임포트를 허용하지 않습니다. 설치한 [package](packages.md#services)는 자체적으로 서비스를 보관하며, `inspire.From(ctx)`처럼 해당 패키지를 통해 서비스에 접근합니다. 패키지는 `Services`가 아닌 `bootstrap.Options`에 설치하세요.

<a name="the-storage-directory"></a>
<!-- ### The `storage` directory -->
### The `storage` directory

<!-- The `storage` directory holds the files your application writes while it runs, and Git ignores what's inside. `storage/app/private` and `storage/app/public` hold the files of the `local` and `public` [storage disks](filesystem.md). `storage/framework/sessions` holds sessions when `SESSION_DRIVER` is `file`, and `storage/logs` holds log files when you use the `daily` [log channel](logging.md#channels). The user your application runs as must be able to write to `storage`. -->
`storage` 디렉터리에는 애플리케이션이 실행 중에 쓰는 파일이 저장되며, Git은 그 안의 내용을 무시합니다. `storage/app/private`와 `storage/app/public`에는 `local` 및 `public` [storage disks](filesystem.md)의 파일이 저장됩니다. `SESSION_DRIVER`가 `file`일 때는 `storage/framework/sessions`에 세션이 저장되고, `daily` [log channel](logging.md#channels)을 사용할 때는 `storage/logs`에 로그 파일이 저장됩니다. 애플리케이션을 실행하는 사용자에게는 `storage`에 대한 쓰기 권한이 있어야 합니다.

<!-- In production, you'll usually store uploads in S3-compatible object storage instead, so every server sees the same files and the files survive a redeploy. To learn how, check out the file storage guide's section on [S3-compatible disks](filesystem.md#s3-compatible-disks). -->
프로덕션에서는 일반적으로 업로드한 파일을 S3 호환 객체 스토리지에 대신 저장하여 모든 서버가 같은 파일에 접근하고 재배포 후에도 파일이 유지되도록 합니다. 방법을 알아보려면 파일 스토리지 가이드의 [S3-compatible disks](filesystem.md#s3-compatible-disks) 섹션을 확인하세요.

<a name="the-tests-directory"></a>
<!-- ### The `tests` directory -->
### The `tests` directory

<!-- `tests/tests.go` holds `tests.New`, which builds your application for a test from the same options as `main.go`. Each test gets a fresh database that Laravel builds from your migrations. Your tests live in `tests/feature`, in the `feature_test` package, and send requests and run commands through the application that `tests.New` builds. Your application starts with two tests: `welcome_test.go` checks the welcome page, and `api_test.go` checks the API route. Run them with `go test ./...`. They need PostgreSQL to be running. To learn more, check out the testing guide's section on [writing tests](testing.md#writing-tests). -->
`tests/tests.go`에는 `tests.New`이 있으며, 이는 `main.go`와 동일한 옵션으로 테스트용 애플리케이션을 구성합니다. 각 테스트에는 Laravel이 마이그레이션을 바탕으로 만드는 새로운 데이터베이스가 제공됩니다. 테스트는 `tests/feature`의 `feature_test` 패키지에 있으며, `tests.New`이 구성한 애플리케이션을 통해 요청을 보내고 명령을 실행합니다. 애플리케이션에는 처음부터 두 가지 테스트가 포함되어 있습니다. `welcome_test.go`은 환영 페이지를 확인하고, `api_test.go`은 API 라우트를 확인합니다. `go test ./...`으로 실행하세요. 이 테스트를 실행하려면 PostgreSQL이 실행 중이어야 합니다. 자세한 내용은 테스트 가이드의 [writing tests](testing.md#writing-tests) 섹션을 참고하세요.

<a name="adding-your-own-packages"></a>
<!-- ## Adding your own packages -->
## Adding your own packages

<!-- As your application grows, you'll write code that none of the starting directories fits, such as the code that charges your customers. Add a package for it beside the others. Your module is named `app`, so a directory called `billing` is the package `app/billing`. -->
애플리케이션이 커지면 고객에게 요금을 청구하는 코드처럼 초기 디렉터리 어디에도 어울리지 않는 코드를 작성하게 됩니다. 다른 패키지 옆에 이를 위한 패키지를 추가하세요. 모듈 이름이 `app`이므로 `billing`이라는 디렉터리는 `app/billing` 패키지가 됩니다.

<!-- Name a package for what it provides, not for the kind of code it holds. For example, a package named `billing` with a `billing.Charge` function tells a reader more than `util.BillingService` does. Two more conventions keep your layout readable: -->
패키지 이름은 담고 있는 코드의 종류가 아니라 제공하는 기능에 따라 지으세요. 예를 들어, `billing.Charge` 함수가 있는 `billing` 패키지는 `util.BillingService`보다 코드를 읽는 사람에게 더 많은 정보를 전달합니다. 다음 두 가지 규칙을 더 따르면 디렉터리 구성을 이해하기 쉽게 유지할 수 있습니다.

<!--
- Put your application's own code in ordinary packages at the root, such as `app/billing`. An application doesn't need an `internal` directory, because no other module imports it.
- Put middleware you write in the package it belongs with, such as `billing.Subscribed` in `app/billing`. If you named a package of your own `middleware`, it would share its name with Laravel's `middleware` package, and every file that used both would need an import alias.
-->
- 애플리케이션 자체 코드는 `app/billing`처럼 루트에 있는 일반 패키지에 넣으세요. 애플리케이션은 다른 모듈에서 임포트하지 않으므로 `internal` 디렉터리가 필요하지 않습니다.
- 직접 작성한 미들웨어는 `app/billing`의 `billing.Subscribed`처럼 해당 기능에 속하는 패키지에 넣으세요. 직접 만든 패키지의 이름을 `middleware`로 지으면 Laravel의 `middleware` 패키지와 이름이 같아져, 두 패키지를 모두 사용하는 모든 파일에 임포트 별칭이 필요합니다.

<!-- Code in your packages reaches the application through the context it receives, as a handler does. A function that takes `ctx` can [run queries](database.md#running-queries), read `config.From(ctx)`, and reach [`services.From(ctx)`](handlers.md#handlers-with-dependencies). So the same function works when a handler, a job, a command, or a test calls it. -->
패키지의 코드는 핸들러와 마찬가지로 전달받은 컨텍스트를 통해 애플리케이션에 접근합니다. `ctx`를 받는 함수는 [run queries](database.md#running-queries) 작업을 수행하고, `config.From(ctx)`를 읽고, [`services.From(ctx)`](handlers.md#handlers-with-dependencies)에 접근할 수 있습니다. 따라서 핸들러, 작업, 명령 또는 테스트에서 호출하더라도 동일한 함수가 동작합니다.

<a name="business-logic"></a>
<!-- ### Business logic -->
### Business logic

<!-- When a handler's work grows past reading input and returning a response, such as placing an order, move the work into a function in a package named for that part of your business. Write it as a plain function that takes `ctx` first, and pass it everything else it needs as arguments. For example, this `PlaceOrder` function creates the order and queues its fulfillment in one transaction: -->
핸들러의 작업이 입력을 읽고 응답을 반환하는 수준을 넘어 주문 처리 같은 일을 하게 되면, 해당 비즈니스 영역의 이름을 딴 패키지의 함수로 작업을 옮기세요. `ctx`를 첫 번째 인자로 받는 일반 함수로 작성하고, 그 밖에 필요한 모든 것을 인자로 전달하세요. 예를 들어, 다음 `PlaceOrder` 함수는 하나의 트랜잭션에서 주문을 생성하고 주문 이행 작업을 큐에 넣습니다.

```go
// store/orders.go
package store

import (
	"context"

	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/queue"

	"app/models"
)

func PlaceOrder(ctx context.Context, customer models.User, productID, quantity int) (models.Order, error) {
	order := models.Order{UserID: customer.ID, ProductID: productID, Quantity: quantity}
	err := db.Transaction(ctx, func(ctx context.Context) error {
		if err := model.Create(ctx, &order); err != nil {
			return err
		}
		_, err := queue.Dispatch(ctx, FulfillOrder{OrderID: order.ID})

		return err
	})

	return order, err
}
```

<!-- The `FulfillOrder` job that `PlaceOrder` dispatches lives beside it, in the same package: -->
`PlaceOrder`이 디스패치하는 `FulfillOrder` 작업은 같은 패키지 안에 함께 위치합니다.

```go
// store/fulfill_order.go
package store

import "context"

type FulfillOrder struct {
	OrderID int64
}

func (j FulfillOrder) Handle(ctx context.Context) error {
	// Pack and ship the order...

	return nil
}
```

<!-- The handler reads the request, then passes the logged-in user and the form's values on to `PlaceOrder`: -->
핸들러는 요청을 읽은 다음, 로그인한 사용자와 폼의 값을 `PlaceOrder`에 전달합니다.

```go
// handlers/orders/orders.go
package orders

import (
	"github.com/laravel/go-framework/web"

	"app/models"
	"app/store"
)

func Store(r *web.Request) *web.Response {
	order, err := store.PlaceOrder(r, *r.User[models.User](), r.Int("product"), r.Int("quantity"))
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(order)
}
```

<!-- A job, a command, or a test calls `store.PlaceOrder` with its own `ctx`, as the handler passes `r`. A few conventions keep a function like `PlaceOrder` working from each of them: -->
핸들러가 `r`를 전달하는 것처럼, 작업, 명령 또는 테스트는 자체 `ctx`로 `store.PlaceOrder`를 호출합니다. 몇 가지 규칙을 따르면 `PlaceOrder`와 같은 함수가 이들 각각에서 작동하도록 유지할 수 있습니다:

<!--
- Pass in the user and any request data as arguments. A job or a command has no request and no logged-in user, so a function that read them from a request would only work in a handler. To check what the user may do, call the [ability](authorization.md#checking-types-other-than-users) with the user, as in `policies.UpdatePost(&post)(&user)`. The ability returns the same denial that `auth.Authorize` returns in a handler, which responds with a `403` and the denial's message.
- Reach the database, the cache, and your [services](handlers.md#handlers-with-dependencies) through `ctx`. Use a struct with methods only for code that keeps state between calls.
- Name the package for the business, such as `store` or `billing`, not for its handlers. Here the handlers live in `orders`, so a business package also named `orders` would need an import alias in the handler.
- Keep the jobs a package dispatches in that package, as `FulfillOrder` lives in `store` beside `PlaceOrder`. If `FulfillOrder` lived in the `jobs` package, `jobs` would import `store` to do the work while `store` imported `jobs` to dispatch it, and Go doesn't allow that cycle. List the job in `jobs.All` as `store.FulfillOrder{}`.
-->
- 사용자와 모든 요청 데이터를 인수로 전달하세요. 작업이나 명령에는 요청도 로그인한 사용자도 없으므로, 요청에서 이를 읽는 함수는 핸들러에서만 작동합니다. 사용자가 무엇을 할 수 있는지 확인하려면 `policies.UpdatePost(&post)(&user)`처럼 사용자와 함께 [ability](authorization.md#checking-types-other-than-users)를 호출하세요. 이 능력은 핸들러에서 `auth.Authorize`가 반환하는 것과 동일한 거부 결과를 반환하며, 핸들러는 `403` 및 해당 거부 메시지로 응답합니다.
- `ctx`를 통해 데이터베이스, 캐시, 그리고 [services](handlers.md#handlers-with-dependencies)에 접근하세요. 호출 간에 상태를 유지하는 코드에만 메서드가 있는 구조체를 사용하세요.
- 패키지 이름은 핸들러가 아니라 `store` 또는 `billing`처럼 비즈니스에 맞게 지으세요. 여기서는 핸들러가 `orders`에 있으므로, 비즈니스 패키지의 이름도 `orders`라면 핸들러에서 임포트 별칭이 필요합니다.
- `FulfillOrder`가 `store`에서 `PlaceOrder`와 나란히 위치하는 것처럼, 패키지가 디스패치하는 작업은 해당 패키지에 두세요. `FulfillOrder`가 `jobs` 패키지에 있다면, `jobs`는 작업을 수행하기 위해 `store`를 임포트하고 `store`는 이를 디스패치하기 위해 `jobs`를 임포트하게 되는데, Go는 이러한 순환을 허용하지 않습니다. `jobs.All`에 작업을 `store.FulfillOrder{}`로 나열하세요.
