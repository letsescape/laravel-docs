<!-- # Directory Structure -->
# Directory Structure

- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [Your application's packages](#your-applications-packages)
    - [Configuring your application](#configuring-your-application)
    - [Routes, handlers, and middleware](#routes-handlers-and-middleware)
    - [Models](#models)
    - [Services and settings](#services-and-settings)
    - [Console commands and the schedule](#console-commands-and-the-schedule)
    - [Events and listeners](#events-and-listeners)
    - [Jobs](#jobs)
    - [Adding your own packages](#adding-your-own-packages)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- A new Laravel application already has a place for your routes, handlers, models, and page components, so you, your teammates, and the agents that write code with you know where to find each part. -->
새 Laravel 애플리케이션에는 라우트, 핸들러, 모델, 페이지 컴포넌트를 둘 위치가 이미 마련되어 있습니다. 따라서 개발자와 팀원, 함께 코드를 작성하는 에이전트 모두 각 부분을 어디서 찾을 수 있는지 알 수 있습니다.

<!-- As you work, a few paths appear that Git ignores: the `app` binary that `go build` writes, `node_modules/`, the assets Vite builds into `public/build/`, the SSR bundle in `bootstrap/ssr/`, and your `.env` file. -->
작업 중에는 Git이 무시하는 경로가 생깁니다. `go build`가 작성한 `app` 바이너리, `node_modules/`, Vite가 `public/build/`에 빌드한 에셋, `bootstrap/ssr/`의 SSR 번들, `.env` 파일입니다.

<a name="the-root-directory"></a>
<!-- ## The root directory -->
## The root directory

| 경로 | 내용 |
| --- | --- |
| `go.mod`, `go.sum` | 모듈 이름과 Laravel을 포함한 의존성. |
| `main.go` | 애플리케이션을 구성하고 실행하는 프로그램 진입점. |
| `.env` | 데이터베이스 URL, 암호화 키 등의 [environment configuration](configuration.md#environment-configuration). |
| `package.json` | 프런트엔드 의존성과 `npm run dev` 등의 npm 스크립트. |
| `vite.config.ts` | 플러그인, 프런트엔드 진입점, `npm run check`가 적용하는 서식 및 린트 규칙 등 Vite 설정. |
| `database/migrations/` | 변경마다 Go 파일 하나로 작성하는 [migrations](migrations.md). |
| `database/schema/` | 마이그레이션을 압축할 때 `schema:dump`가 작성하는 [schema files](migrations.md#squashing-migrations). |
| `database/seeders/` | 데이터베이스에 행을 채우는 [seeders](seeding.md). |
| `database/factories/` | 테스트와 시더를 위해 가짜 값을 가진 모델을 만드는 [model factories](factories.md). |
| `bootstrap/`, `routes/`, `handlers/`, `models/` 등 | 애플리케이션의 [Go packages](#your-applications-packages). |
| `resources/` | 페이지 컴포넌트, 스타일 등의 [frontend's source](#the-resources-directory)와 뷰. |
| `public/` | `favicon.ico`, `public/build/`의 에셋 등 그대로 제공하는 파일. |
| `storage/` | 업로드, 로그 등 실행 중 [Files your application writes](#the-storage-directory)에 해당하는 파일. |
| `bootstrap/ssr/` | `npm run build:ssr`가 빌드하는 [server-side rendering](inertia.md#server-side-rendering) 번들. |
| `tests/` | [tests](#the-tests-directory). |

<!-- `go.mod` names your module `app`, so your packages import one another by paths that start with `app`, as in `app/models`. A directory you add, such as `billing`, becomes the package `app/billing`. -->
`go.mod`의 모듈 이름은 `app`이므로 패키지는 `app/models`처럼 `app`으로 시작하는 경로로 서로를 임포트합니다. `billing` 같은 디렉터리를 추가하면 `app/billing` 패키지가 됩니다.

<a name="the-resources-directory"></a>
<!-- ### The `resources` directory -->
### The `resources` directory

<!-- The `resources` directory holds your frontend's source, which Vite builds into `public/build/`, and your views: -->
`resources` 디렉터리에는 Vite가 `public/build/`로 빌드하는 프런트엔드 소스와 뷰가 있습니다.

| 경로 | 내용 |
| --- | --- |
| `resources/js/app.tsx` | Inertia를 시작하는 프런트엔드 진입점. |
| `resources/js/pages/` | [Inertia](inertia.md) 페이지 컴포넌트. 핸들러는 이름으로 렌더링하므로 `inertia.Render("Welcome", ...)`는 `Welcome.tsx`를 렌더링합니다. `Error.tsx`는 애플리케이션의 [error pages](inertia.md#error-pages)를 렌더링합니다. |
| `resources/views/app.html` | 모든 페이지가 렌더링되는 HTML 문서인 [root view](inertia.md#the-root-view). 다른 [views](views.md)도 `resources/views`에 둡니다. |
| `resources/css/app.css` | Tailwind를 임포트하는 스타일. |
| `resources/images/` | 페이지에서 임포트하는 이미지. Vite가 다른 에셋과 함께 번들링합니다. |
| `resources/resources.go` | 단일 파일로 배포할 수 있도록 `resources/views`를 바이너리에 포함하는 `Views` 변수. |

<a name="the-storage-directory"></a>
<!-- ### The `storage` directory -->
### The `storage` directory

<!-- The `storage` directory holds the files your application writes, and Git ignores what's inside. `storage/app/` is for files your application keeps, such as uploads. The `public` [disk](filesystem.md) stores its files in `storage/app/public`, and Laravel [serves them](filesystem.md#the-public-disk) at `/storage`, so a user can download an avatar stored at `avatars/1.png` from `/storage/avatars/1.png`. The `local` disk keeps private files in `storage/app/private`. -->
`storage` 디렉터리는 애플리케이션이 작성하는 파일을 보관하며 Git은 내부 내용을 무시합니다. `storage/app/`에는 업로드 등 보관할 파일을 둡니다. `public` [disk](filesystem.md)는 `storage/app/public`에 저장하고 Laravel은 `/storage`에서 [serves them](filesystem.md#the-public-disk) 방식으로 제공하므로, 사용자는 `avatars/1.png`에 저장된 아바타를 `/storage/avatars/1.png`에서 내려받을 수 있습니다. `local` 디스크는 비공개 파일을 `storage/app/private`에 저장합니다.

<!-- In production, you'll usually store uploads in object storage instead, so every server sees the same files and they survive a redeploy. [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) works out of the box with nothing to install, and you can also use any [S3-compatible disk](filesystem.md#s3-compatible-disks) by filling in the `AWS_*` variables in your `.env` file. -->
운영 환경에서는 보통 모든 서버가 같은 파일을 보고 재배포 후에도 유지되도록 업로드를 객체 스토리지에 저장합니다. [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage)는 추가 설치 없이 작동하며, `.env`의 `AWS_*` 변수를 채우면 [S3-compatible disk](filesystem.md#s3-compatible-disks)도 사용할 수 있습니다.

<!-- `storage/logs/` holds the files of the `daily` [log channel](logging.md#channels). New applications log to standard error and also write warnings and errors to a file for each day here. -->
`storage/logs/`는 `daily` [log channel](logging.md#channels)의 파일을 보관합니다. 새 애플리케이션은 표준 오류에 로그를 출력하고, 경고와 오류는 여기에 날짜별 파일로 기록합니다.

<a name="the-tests-directory"></a>
<!-- ### The `tests` directory -->
### The `tests` directory

<!-- The `tests` directory holds your [tests](testing.md). They live in `tests/feature`, in the `feature_test` package, so they import your application's packages by path, as your other packages do, such as `app/models` and `app/tests`. Your application starts with two: `welcome_test.go` tests the welcome page, and `api_test.go` tests the `/api/version` route. Run them with `go test ./...`. They need a PostgreSQL database, as [Refreshing the database](testing.md#refreshing-the-database) explains. -->
`tests` 디렉터리에는 [tests](testing.md)가 있습니다. 테스트는 `tests/feature`의 `feature_test` 패키지에 있으므로, 다른 패키지처럼 `app/models`, `app/tests` 등의 경로로 애플리케이션 패키지를 임포트합니다. 초기에는 환영 페이지를 검사하는 `welcome_test.go`와 `/api/version` 라우트를 검사하는 `api_test.go` 두 개가 있습니다. `go test ./...`로 실행하세요. [Refreshing the database](testing.md#refreshing-the-database)에서 설명하는 PostgreSQL 데이터베이스가 필요합니다.

<a name="your-applications-packages"></a>
<!-- ## Your application's packages -->
## Your application's packages

<!-- Most of your code lives in Go packages at the root of your application. Each package holds one kind of code, such as `routes` for your route files and `models` for your models. -->
대부분의 코드는 애플리케이션 루트의 Go 패키지에 있습니다. 각 패키지는 라우트 파일의 `routes`, 모델의 `models`처럼 한 종류의 코드를 보관합니다.

<a name="configuring-your-application"></a>
<!-- ### Configuring your application -->
### Configuring your application

<!-- `bootstrap/app.go` configures your application. Its `Options` function names your route files, your views, your [database drivers](database.md#drivers), and your services, and it adds [session authentication](authentication.md) and the [Inertia middleware](inertia.md#the-inertia-middleware) to your web routes. It also collects the lists that your other packages keep, such as `migrations.All` and `commands.All`. You'll come back to it whenever you [change the default middleware](middleware.md#customizing-the-defaults) or [customize error handling](errors.md#customizing-the-error-handler). -->
`bootstrap/app.go`는 애플리케이션을 설정합니다. `Options` 함수는 라우트 파일, 뷰, [database drivers](database.md#drivers), 서비스를 지정하고 웹 라우트에 [session authentication](authentication.md)과 [Inertia middleware](inertia.md#the-inertia-middleware)를 추가합니다. `migrations.All`, `commands.All` 등 다른 패키지의 목록도 수집합니다. [change the default middleware](middleware.md#customizing-the-defaults)로 기본 미들웨어를 바꾸거나 [customize error handling](errors.md#customizing-the-error-handler)으로 오류 처리를 조정할 때 이 파일을 수정합니다.

<!-- `main.go` runs that configuration with `laravel.Run(bootstrap.Options())`. With no arguments, it serves your application, and with a command name, such as `laravel migrate`, it runs that [console command](console.md). -->
`main.go`는 `laravel.Run(bootstrap.Options())`으로 이 설정을 실행합니다. 인수가 없으면 애플리케이션을 제공하고, `laravel migrate`처럼 명령어 이름이 있으면 해당 [console command](console.md)를 실행합니다.

<!-- `tests/tests.go` starts from the same `Options` function, so your tests run the application you ship. Its `New` function applies your test environment overrides with `laraveltest.Env` and adds `laraveltest.RefreshDatabase`, which gives each test its own database. Your tests call `tests.New(t)`, so add test-only overrides and options there, as [Configuring your tests](testing.md#configuring-your-tests) describes. -->
`tests/tests.go`도 같은 `Options` 함수를 사용하므로 배포하는 애플리케이션을 테스트합니다. `New` 함수는 `laraveltest.Env`로 테스트 환경을 재정의하고, 테스트마다 독립적인 데이터베이스를 제공하는 `laraveltest.RefreshDatabase`를 추가합니다. 테스트가 `tests.New(t)`를 호출하므로, [Configuring your tests](testing.md#configuring-your-tests)처럼 테스트 전용 설정과 옵션은 여기에 추가하세요.

<a name="routes-handlers-and-middleware"></a>
<!-- ### Routes, handlers, and middleware -->
### Routes, handlers, and middleware

<!-- The `routes` directory holds your route files. Most routes belong in `web.go`, whose routes run with sessions, encrypted cookies, [CSRF protection](csrf.md), and Inertia. Routes in `api.go` are stateless, and Laravel prefixes their URIs with `/api`, so the `/version` route in `api.go` responds at `/api/version`. `channels.go` decides who may subscribe to your private and presence [broadcast channels](broadcasting.md). To learn more, check out the routing guide's section on [the default route files](routing.md#the-default-route-files). -->
`routes` 디렉터리는 라우트 파일을 보관합니다. 대부분은 세션, 암호화된 쿠키, [CSRF protection](csrf.md), Inertia가 적용되는 `web.go`에 둡니다. `api.go`의 라우트는 무상태이며 URI에 `/api`가 붙으므로 `api.go`의 `/version`은 `/api/version`에서 응답합니다. `channels.go`는 비공개 및 프레즌스 [broadcast channels](broadcasting.md)의 구독 권한을 결정합니다. 자세한 내용은 [the default route files](routing.md#the-default-route-files)를 참고하세요.

<!-- Routes point at [handlers](handlers.md), the functions in `handlers` that turn a request into a response. Give each resource its own package, such as `handlers/posts` for the routes that list, show, and store posts, so your route file reads `posts.Index` and `posts.Store`. Your application starts with the `welcome` package, whose `Show` handler renders the welcome page. -->
라우트는 요청을 응답으로 바꾸는 `handlers`의 함수인 [handlers](handlers.md)를 가리킵니다. 게시물 목록·조회·저장용 `handlers/posts`처럼 리소스마다 패키지를 만들어 라우트 파일에서 `posts.Index`, `posts.Store`를 사용하게 하세요. 초기 `welcome` 패키지의 `Show` 핸들러는 환영 페이지를 렌더링합니다.

<!-- Your application has no package for [middleware](middleware.md). Put each middleware in the package of the feature it belongs to, such as `billing.Subscribed` in `app/billing`. A package of your own named `middleware` would share its name with Laravel's `middleware` package, so every file that used both would need an import alias. The `share` function in `bootstrap/app.go` [shares data](inertia.md#shared-data) with every page, such as the application's name and flashed status messages. -->
애플리케이션에는 [middleware](middleware.md) 전용 패키지가 없습니다. `app/billing`의 `billing.Subscribed`처럼 각 기능의 패키지에 미들웨어를 두세요. 직접 `middleware` 패키지를 만들면 Laravel의 `middleware`와 이름이 같아 둘 다 사용하는 모든 파일에 임포트 별칭이 필요합니다. `bootstrap/app.go`의 `share` 함수는 애플리케이션 이름과 플래시 상태 메시지 등을 [shares data](inertia.md#shared-data) 방식으로 모든 페이지에 공유합니다.

<a name="models"></a>
<!-- ### Models -->
### Models

<!-- The `models` directory holds your [models](models.md). A model is a struct that reads and writes one of your database tables. Your application starts with a `User` model in `models/user.go` for its `users` table, which [authentication](authentication.md) uses to log users in. -->
`models` 디렉터리는 [models](models.md)를 보관합니다. 모델은 데이터베이스 테이블 하나를 읽고 쓰는 구조체입니다. 초기 애플리케이션에는 `users` 테이블을 위한 `models/user.go`의 `User` 모델이 있으며, [authentication](authentication.md)이 로그인에 사용합니다.

<a name="services-and-settings"></a>
<!-- ### Services and settings -->
### Services and settings

<!-- Most settings come from your `.env` file, so a new application has no configuration files. When you need to change something environment variables can't express, such as adding a storage disk, you add a `Configure` function to your options in `bootstrap/app.go`, as [Changing Laravel's configuration](configuration.md#changing-laravels-configuration) describes. -->
대부분의 설정은 `.env`에서 읽으므로 새 애플리케이션에는 설정 파일이 없습니다. 스토리지 디스크 추가처럼 환경 변수로 표현할 수 없는 변경은 [Changing Laravel's configuration](configuration.md#changing-laravels-configuration)처럼 `bootstrap/app.go`의 옵션에 `Configure` 함수를 추가합니다.

<!-- Your handlers and jobs often share a service that you build once from [your own settings](configuration.md#your-own-settings), such as a payment provider's client. `services/services.go` holds them: the `Services` struct, the `New` function that builds it, and the `From` function that returns it from a context. The struct starts empty. For example, to add a billing client, add a field for it and set the field in `New`: -->
핸들러와 잡은 결제 프로바이더 클라이언트처럼 [your own settings](configuration.md#your-own-settings)에서 한 번 만든 서비스를 공유하는 경우가 많습니다. `services/services.go`에는 `Services` 구조체, 이를 만드는 `New` 함수, 컨텍스트에서 반환하는 `From` 함수가 있습니다. 구조체는 처음에는 비어 있습니다. 결제 클라이언트를 추가하려면 필드를 만들고 `New`에서 설정하세요.

```go
package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"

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

<!-- Here `app/billing` stands for a package of your own. Laravel calls `New` once, while it builds your application, and a [handler](handlers.md#handlers-with-dependencies) reaches the client with `services.From(r).Billing`. Keep `services/services.go` focused on wiring your dependencies, and place each integration in its own package rather than putting all implementations in `services/`. To learn more about organizing services, avoiding import cycles, and keeping stateless domain logic in plain functions, check out the [services guide](services.md). -->
여기서 `app/billing`은 직접 만든 패키지를 뜻합니다. Laravel은 애플리케이션을 구성할 때 `New`를 한 번 호출하고, [handler](handlers.md#handlers-with-dependencies)는 `services.From(r).Billing`으로 클라이언트에 접근합니다. `services/services.go`는 의존성 연결에 집중하고, 모든 구현을 `services/`에 넣지 말고 각 연동을 자체 패키지에 두세요. 서비스 구성, 순환 임포트 방지, 상태 없는 도메인 로직을 일반 함수로 유지하는 방법은 [services guide](services.md)를 참고하세요.

<!-- `services` is a package of its own because `bootstrap` imports your handlers and jobs. If a job imported `bootstrap` to reach a service, Go would reject the import cycle. -->
`bootstrap`이 핸들러와 잡을 임포트하므로 `services`는 별도 패키지입니다. 잡이 서비스를 사용하려고 `bootstrap`을 임포트하면 순환 임포트로 Go가 거부합니다.

> [!WARNING]
> 모든 요청이 `New`에서 만든 서비스를 공유하므로, 각 서비스는 여러 고루틴에서 동시에 안전하게 사용할 수 있어야 합니다. 로그인한 사용자 같은 요청별 값은 필드에 저장하지 말고 메서드 인수로 전달하세요.

<a name="console-commands-and-the-schedule"></a>
<!-- ### Console commands and the schedule -->
### Console commands and the schedule

<!-- The `commands` directory holds your [console commands](console.md#writing-commands). `commands.go` lists them in `All`, and `schedule.go` holds your [schedule](scheduling.md), which starts with an example that runs `inspire` every hour. -->
`commands` 디렉터리는 [console commands](console.md#writing-commands)를 보관합니다. `commands.go`의 `All`에 나열하며, `schedule.go`에는 매시간 `inspire`를 실행하는 예제로 시작하는 [schedule](scheduling.md)이 있습니다.

<!-- Your application starts with an example `inspire` command in `inspire.go`, which prints an inspiring quote when you run `laravel inspire`. It's there to show you a command's shape, so you may delete it once you've written your own. Remove `&Inspire{}` from `All` in `commands.go` and its entry in `schedule.go` too. -->
초기에는 `inspire.go`에 `inspire` 명령어 예제가 있으며, `laravel inspire`를 실행하면 영감을 주는 문구를 출력합니다. 명령어의 구조를 보여 주는 예제이므로 직접 작성한 뒤에는 삭제해도 됩니다. `commands.go`의 `All`에서 `&Inspire{}`와 `schedule.go`의 항목도 제거하세요.

<a name="events-and-listeners"></a>
<!-- ### Events and listeners -->
### Events and listeners

<!-- The `events` directory holds your [events](events.md). An event is a struct that describes something your application did, such as `OrderPlaced`. The `listeners` directory holds the functions that respond to them, and `listeners.go` lists them in `All`. For example, a `SendOrderConfirmation` listener might email each customer a receipt. Your application starts with an `ExampleEvent` in `events/example.go` and a `HandleExample` listener in `listeners/example.go`, which you may delete once you've written your own. -->
`events` 디렉터리는 [events](events.md)를 보관합니다. 이벤트는 `OrderPlaced`처럼 애플리케이션에서 발생한 일을 설명하는 구조체입니다. `listeners`에는 응답하는 함수가 있고, `listeners.go`의 `All`에 나열합니다. 예를 들어 `SendOrderConfirmation` 리스너는 고객에게 영수증을 이메일로 보낼 수 있습니다. 초기에는 `events/example.go`의 `ExampleEvent`와 `listeners/example.go`의 `HandleExample` 리스너가 있으며, 직접 작성한 후 삭제해도 됩니다.

<a name="jobs"></a>
<!-- ### Jobs -->
### Jobs

<!-- The `jobs` directory holds your [queued jobs](queues.md#creating-jobs), and `jobs.go` lists a value of each job type in `All`. The list starts empty, and `laravel make:job` adds each job it writes to `jobs.All`. -->
`jobs` 디렉터리는 [queued jobs](queues.md#creating-jobs)를 보관하며, `jobs.go`의 `All`에 각 잡 타입의 값이 나열됩니다. 처음에는 비어 있고, `laravel make:job`이 작성한 각 잡을 `jobs.All`에 추가합니다.

<a name="adding-your-own-packages"></a>
<!-- ### Adding your own packages -->
### Adding your own packages

<!-- As your application grows, you'll write code your application has no package for yet. Give each kind its own package. These are the usual ones: -->
애플리케이션이 커지면 아직 패키지가 없는 코드를 작성하게 됩니다. 종류마다 자체 패키지를 만드세요. 일반적으로 다음 패키지를 사용합니다.

| 패키지 | 내용 |
| --- | --- |
| `features/` | [feature flags](feature-flags.md#defining-features). |
| `mails/` | [mailables](mail.md#writing-mailables). |
| `notifications/` | [notifications](notifications.md#writing-notifications). |
| `policies/` | [authorization policies](authorization.md#writing-policies). |

<!-- Name each package for what it provides, such as `billing` with a `billing.Charge` function, not for the kind of code it holds, such as `util`. Put them at the root rather than in an `internal` directory, because no other module imports your application. -->
패키지는 `util`처럼 코드 종류보다 `billing.Charge` 함수를 제공하는 `billing`처럼 제공 기능에 따라 이름을 지으세요. 다른 모듈이 애플리케이션을 임포트하지 않으므로 `internal` 디렉터리 대신 루트에 둡니다.

<!-- Laravel doesn't look through your directories, so it runs only the code that `bootstrap.Options` lists. A mailable or a policy needs no listing, because your own code calls it. A job, a listener, a command, or a feature flag does, even when it lives in a package of its own. This `FulfillOrder` job lives in your `store` package, so `jobs.All` lists it from there: -->
Laravel은 디렉터리를 탐색하지 않으므로 `bootstrap.Options`에 나열한 코드만 실행합니다. Mailable이나 폴리시는 애플리케이션 코드가 호출하므로 나열할 필요가 없습니다. 잡, 리스너, 명령어, 기능 플래그는 자체 패키지에 있어도 등록해야 합니다. 다음 `FulfillOrder` 잡은 `store` 패키지에 있으므로 `jobs.All`에서 해당 값을 나열합니다.

```go
// jobs/jobs.go
package jobs

import "app/store"

var All = []any{
	store.FulfillOrder{},
}
```

> [!WARNING]
> 잡 등록을 빠뜨리면 디스패치 시 추가하라는 오류를 반환합니다. 그러나 리스너를 빠뜨리면 Laravel이 호출하지 않으며 경고도 표시하지 않습니다.
