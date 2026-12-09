<!-- # Directory Structure -->
# Directory Structure

<!--
- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [The `src` directory](#the-src-directory)
    - [Configuring your application](#configuring-your-application)
    - [Routes, handlers, and middleware](#routes-handlers-and-middleware)
    - [Models](#models)
    - [Config files](#config-files)
    - [Console commands and the schedule](#console-commands-and-the-schedule)
    - [Events and listeners](#events-and-listeners)
    - [Adding your own modules](#adding-your-own-modules)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [The `src` directory](#the-src-directory)
    - [Configuring your application](#configuring-your-application)
    - [Routes, handlers, and middleware](#routes-handlers-and-middleware)
    - [Models](#models)
    - [Config files](#config-files)
    - [Console commands and the schedule](#console-commands-and-the-schedule)
    - [Events and listeners](#events-and-listeners)
    - [Adding your own modules](#adding-your-own-modules)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- A new Laravel application already has a place for your routes, handlers, models, and page components, so you, your teammates, and the agents that write code with you know where to find each part. You're free to organize your modules however you like. Still, the skeleton's layout is a good place to start, and it's the layout these docs assume. -->
새 Laravel 애플리케이션에는 라우트, 핸들러, 모델, 페이지 컴포넌트를 위한 위치가 이미 마련되어 있으므로, 여러분과 팀원, 그리고 함께 코드를 작성하는 에이전트는 각 부분을 어디서 찾을 수 있는지 알 수 있습니다. 모듈은 원하는 대로 자유롭게 구성할 수 있습니다. 그래도 기본 골격의 디렉터리 구조는 좋은 출발점이며, 이 문서에서도 이 구조를 전제로 합니다.

<!-- A new application starts with these files, leaving out lockfiles and tool settings such as `tsconfig.json`: -->
새 애플리케이션은 잠금 파일과 `tsconfig.json` 같은 도구 설정을 제외하면 다음 파일들로 시작합니다:

```text
.
├── .env.example
├── Cargo.toml
├── build.rs
├── package.json
├── vite.config.ts
├── database/
│   ├── migrations/
│   │   ├── 0001_01_01_000000_create_users_table.rs
│   │   └── 0001_01_01_000001_create_jobs_table.rs
│   └── seeders/
│       └── mod.rs
├── public/
│   └── favicon.ico
├── resources/
│   ├── css/
│   │   └── app.css
│   ├── images/
│   ├── js/
│   │   ├── app.tsx
│   │   └── pages/
│   │       ├── Error.tsx
│   │       └── Welcome.tsx
│   └── views/
│       └── app.html
├── src/
│   ├── app.rs
│   ├── lib.rs
│   ├── main.rs
│   ├── testing.rs
│   ├── config/
│   │   ├── mod.rs
│   │   ├── cache.rs
│   │   ├── database.rs
│   │   ├── services.rs
│   │   └── ...
│   ├── console/
│   │   ├── mod.rs
│   │   └── inspire.rs
│   ├── events/
│   │   └── mod.rs
│   ├── http/
│   │   ├── mod.rs
│   │   ├── handlers/
│   │   │   ├── mod.rs
│   │   │   └── welcome.rs
│   │   └── middleware/
│   │       ├── mod.rs
│   │       └── handle_inertia_requests.rs
│   ├── listeners/
│   │   └── mod.rs
│   ├── models/
│   │   ├── mod.rs
│   │   └── user.rs
│   └── routes/
│       ├── mod.rs
│       ├── api.rs
│       ├── channels.rs
│       └── web.rs
├── storage/
│   ├── app/
│   ├── framework/
│   │   └── sessions/
│   └── logs/
└── tests/
    ├── api.rs
    └── welcome.rs
```

<!-- A few more paths appear as you work, and Git ignores them: Cargo's build output in `target/`, `node_modules/`, the assets Vite builds into `public/build/`, the SSR bundle in `bootstrap/ssr/`, and the `.env` file you copy from `.env.example`. -->
작업하다 보면 몇 가지 경로가 더 생기며, Git은 이를 무시합니다. `target/`에 있는 Cargo의 빌드 출력, `node_modules/`, Vite가 `public/build/`에 빌드하는 에셋, `bootstrap/ssr/`에 있는 SSR 번들, 그리고 `.env.example`에서 복사한 `.env` 파일이 이에 해당합니다.

<a name="the-root-directory"></a>
<!-- ## The root directory -->
## The root directory

<!--
| Path | What it holds |
| --- | --- |
| `Cargo.toml` | Your project's name, its dependencies, and the framework's [Cargo features](database.md#drivers), such as the database driver. |
| `build.rs` | Rebuilds your application when you add a migration, because your migrations compile into the binary. |
| `.env` | Your [environment configuration](configuration.md#environment-configuration), such as your database URL and encryption key. |
| `package.json` | Your frontend dependencies and the npm scripts, such as `npm run dev`. |
| `vite.config.ts` | Vite's configuration: its plugins, your frontend's entry point, and the formatting and lint rules that `npm run check` applies. |
| `database/migrations/` | Your [migrations](migrations.md), one Rust file per change. |
| `database/seeders/` | Your [seeders](seeding.md), which fill a database with rows. `src/lib.rs` mounts it as the `seeders` module. |
| `src/` | Your application's [Rust code](#the-src-directory). |
| `resources/` | Your [frontend's source](#the-resources-directory), such as page components and styles. |
| `public/` | Files your application serves as they are, such as `favicon.ico` and the assets in `public/build/`. A route with the same path takes precedence. |
| `storage/` | [Files your application writes](#the-storage-directory) as it runs, such as uploads and logs. |
| `bootstrap/ssr/` | The [server-side rendering](inertia.md#server-side-rendering) bundle that `npm run build:ssr` builds. |
| `tests/` | Your [tests](#the-tests-directory). |
-->
| 경로 | 포함 내용 |
| --- | --- |
| `Cargo.toml` | 프로젝트 이름, 의존성, 그리고 데이터베이스 드라이버와 같은 프레임워크의 [Cargo features](database.md#drivers). |
| `build.rs` | 마이그레이션이 바이너리에 컴파일되므로 마이그레이션을 추가하면 애플리케이션을 다시 빌드합니다. |
| `.env` | 데이터베이스 URL 및 암호화 키와 같은 [environment configuration](configuration.md#environment-configuration). |
| `package.json` | 프런트엔드 의존성과 `npm run dev` 등의 npm 스크립트. |
| `vite.config.ts` | Vite 설정: 플러그인, 프런트엔드 진입점, `npm run check`이 적용하는 서식 및 린트 규칙. |
| `database/migrations/` | 프로젝트의 [migrations](migrations.md). 변경 사항마다 Rust 파일 하나를 사용합니다. |
| `database/seeders/` | 데이터베이스를 행으로 채우는 [seeders](seeding.md)입니다. `src/lib.rs`는 이를 `seeders` 모듈로 마운트합니다. |
| `src/` | 애플리케이션의 [Rust code](#the-src-directory). |
| `resources/` | 페이지 컴포넌트와 스타일 등의 [frontend's source](#the-resources-directory). |
| `public/` | `favicon.ico` 및 `public/build/`의 에셋처럼 애플리케이션이 그대로 제공하는 파일. 동일한 경로의 라우트가 우선합니다. |
| `storage/` | 업로드 및 로그 등 실행 중의 [Files your application writes](#the-storage-directory). |
| `bootstrap/ssr/` | `npm run build:ssr`이 빌드하는 [server-side rendering](inertia.md#server-side-rendering) 번들. |
| `tests/` | 프로젝트의 [tests](#the-tests-directory). |

<!-- You may rename your project in the `[package]` section of `Cargo.toml`, but keep the `[lib]` name `app`. Laravel looks in the `app` crate for your commands, listeners, and the other functions you mark with attributes such as `#[command]`, and `#[laravel::test]` calls `app::testing::create` to build each test's application. Your tests import your code by that name too, as in `use app::models::User`. -->
`Cargo.toml`의 `[package]` 섹션에서 프로젝트 이름을 변경할 수 있지만, `[lib]` 이름은 `app`로 유지하세요. Laravel은 `app` 크레이트에서 명령, 리스너, 그리고 `#[command]` 같은 속성으로 표시한 다른 함수를 찾으며, `#[laravel::test]`은 `app::testing::create`을 호출하여 각 테스트의 애플리케이션을 빌드합니다. 테스트에서도 `use app::models::User`처럼 해당 이름으로 코드를 가져옵니다.

<a name="the-resources-directory"></a>
<!-- ### The `resources` directory -->
### The `resources` directory

<!-- The `resources` directory holds your frontend's source, which Vite builds into `public/build/`: -->
`resources` 디렉터리에는 프런트엔드 소스가 들어 있으며, Vite는 이를 `public/build/`로 빌드합니다:

<!--
| Path | What it holds |
| --- | --- |
| `resources/js/app.tsx` | Your frontend's entry point, which starts Inertia. |
| `resources/js/pages/` | Your page components. A handler renders one by name, so `inertia::render("Welcome", ...)` renders `Welcome.tsx`. `Error.tsx` renders your application's [error pages](inertia.md#error-pages). |
| `resources/views/app.html` | The [root view](inertia.md#the-root-view), the HTML document that every page renders in. Your other [views](views.md) live in `resources/views` too. |
| `resources/css/app.css` | Your styles, which import Tailwind. |
| `resources/images/` | Images your pages import. Vite bundles them with your other assets. |
-->
| 경로 | 포함된 내용 |
| --- | --- |
| `resources/js/app.tsx` | Inertia를 시작하는 프런트엔드의 진입점입니다. |
| `resources/js/pages/` | 페이지 컴포넌트. 핸들러는 이름으로 컴포넌트를 렌더링하므로, `inertia::render("Welcome", ...)`은 `Welcome.tsx`을 렌더링합니다. `Error.tsx`은 애플리케이션의 [error pages](inertia.md#error-pages)을 렌더링합니다. |
| `resources/views/app.html` | 모든 페이지가 렌더링되는 HTML 문서인 [root view](inertia.md#the-root-view)입니다. 다른 [views](views.md)도 `resources/views`에 있습니다. |
| `resources/css/app.css` | Tailwind를 가져오는 스타일입니다. |
| `resources/images/` | 페이지에서 가져오는 이미지. Vite는 이 이미지를 다른 에셋과 함께 번들링합니다. |

<a name="the-storage-directory"></a>
<!-- ### The `storage` directory -->
### The `storage` directory

<!-- The `storage` directory holds the files your application writes, and Git ignores what's inside. `storage/app/` is for files your application keeps, such as uploads or a SQLite database. The `public` [disk](filesystem.md) stores its files in `storage/app/public`, and Laravel [serves them](filesystem.md#the-public-disk) at `/storage`, so a user can download an avatar stored at `avatars/1.png` from `/storage/avatars/1.png`. The `local` disk keeps private files in `storage/app/private`. -->
`storage` 디렉터리에는 애플리케이션이 쓰는 파일이 저장되며, Git은 그 안의 내용을 무시합니다. `storage/app/`은 업로드 파일이나 SQLite 데이터베이스처럼 애플리케이션이 보관하는 파일을 위한 디렉터리입니다. `public` [disk](filesystem.md)는 파일을 `storage/app/public`에 저장하고, Laravel은 `/storage`에서 [serves them](filesystem.md#the-public-disk). 따라서 사용자는 `avatars/1.png`에 저장된 아바타를 `/storage/avatars/1.png`에서 다운로드할 수 있습니다. `local` 디스크는 비공개 파일을 `storage/app/private`에 보관합니다.

<!-- `storage/framework/sessions/` holds session files when `SESSION_DRIVER` is `file`, and `storage/logs/` holds log files when you use the `daily` [log channel](logging.md#channels). By default, sessions live in an encrypted cookie and logs go to standard error, so both directories stay empty until you change those settings. -->
`SESSION_DRIVER`가 `file`일 때는 `storage/framework/sessions/`에 세션 파일이 저장되고, `daily` [log channel](logging.md#channels)을 사용할 때는 `storage/logs/`에 로그 파일이 저장됩니다. 기본적으로 세션은 암호화된 쿠키에 저장되고 로그는 표준 오류로 출력되므로, 해당 설정을 변경할 때까지 두 디렉터리는 비어 있습니다.

<a name="the-tests-directory"></a>
<!-- ### The `tests` directory -->
### The `tests` directory

<!-- The `tests` directory holds your [tests](testing.md). Cargo compiles each file in it as a separate crate that depends on your application, so a test sees only the modules `src/lib.rs` declares `pub`. The skeleton's `welcome.rs` tests the welcome page, and `api.rs` tests the `/api/users` route. Run them with `cargo test`. The skeleton's tests need PostgreSQL, as [Refreshing the database](testing.md#refreshing-the-database) explains. -->
`tests` 디렉터리에는 [tests](testing.md)가 저장됩니다. Cargo는 이 디렉터리의 각 파일을 애플리케이션에 의존하는 별도의 크레이트로 컴파일하므로, 테스트에서는 `src/lib.rs`가 `pub`으로 선언한 모듈만 볼 수 있습니다. 스켈레톤의 `welcome.rs`는 환영 페이지를 테스트하고, `api.rs`는 `/api/users` 라우트를 테스트합니다. `cargo test`으로 실행하세요. [Refreshing the database](testing.md#refreshing-the-database)의 설명대로 스켈레톤의 테스트에는 PostgreSQL이 필요합니다.

<a name="the-src-directory"></a>
<!-- ## The `src` directory -->
## The `src` directory

<!-- Most of your code lives in `src`, with a module for each kind of code, such as `routes` for your route files and `models` for your models. -->
대부분의 코드는 `src`에 있으며, 라우트 파일을 위한 `routes`이나 모델을 위한 `models`처럼 코드 종류별로 모듈이 있습니다.

<a name="configuring-your-application"></a>
<!-- ### Configuring your application -->
### Configuring your application

<!-- `src/app.rs` configures your application. Its `configure` function registers your migrations, your packages' [service providers](providers.md), your [authentication](authentication.md) guard, your route files, and your [middleware](middleware.md). You'll come back to it whenever you register something new. -->
`src/app.rs`는 애플리케이션을 구성합니다. 이 파일의 `configure` 함수는 마이그레이션, 패키지의 [service providers](providers.md), [authentication](authentication.md) 가드, 라우트 파일, [middleware](middleware.md)를 등록합니다. 새로운 항목을 등록할 때마다 이 파일을 다시 찾게 됩니다.

<!-- `src/main.rs` runs that configuration. With no arguments, it serves your application, and with a command name, such as `cargo run -- migrate`, it runs that [console command](console.md). -->
`src/main.rs`는 해당 구성을 실행합니다. 인수가 없으면 애플리케이션을 서비스하고, `cargo run -- migrate`처럼 명령 이름을 지정하면 해당 [console command](console.md)을 실행합니다.

<!-- `src/testing.rs` starts from the same `configure` function, so your tests run the application you ship. It adds `for_testing`, which isolates your tests from `.env`, and `refresh_database`, which gives each test its own database. `#[laravel::test]` calls its `create` function, so add test-only settings there, as [Configuring your tests](testing.md#configuring-your-tests) describes. -->
`src/testing.rs`는 동일한 `configure` 함수에서 시작하므로, 테스트는 실제로 배포하는 애플리케이션을 실행합니다. 여기에 테스트를 `.env`로부터 격리하는 `for_testing`와 각 테스트에 개별 데이터베이스를 제공하는 `refresh_database`를 추가합니다. `#[laravel::test]`는 이 파일의 `create` 함수를 호출하므로, [Configuring your tests](testing.md#configuring-your-tests)의 설명대로 테스트 전용 설정을 그곳에 추가하세요.

<!-- `src/lib.rs` declares your application's modules, as [Adding your own modules](#adding-your-own-modules) describes. -->
`src/lib.rs`는 [Adding your own modules](#adding-your-own-modules)의 설명대로 애플리케이션의 모듈을 선언합니다.

<a name="routes-handlers-and-middleware"></a>
<!-- ### Routes, handlers, and middleware -->
### Routes, handlers, and middleware

<!-- The `src/routes` directory holds your route files. Most routes belong in `web.rs`, whose routes run with sessions, encrypted cookies, [CSRF protection](csrf.md), and Inertia. Routes in `api.rs` are stateless, and Laravel prefixes their URIs with `/api`, so the skeleton's `/users` route responds at `/api/users`. `channels.rs` decides who may subscribe to your private and presence [broadcast channels](broadcasting.md). [Routing](routing.md#the-default-route-files) covers the route files in detail. -->
`src/routes` 디렉터리에는 라우트 파일이 있습니다. 대부분의 라우트는 `web.rs`에 정의하며, 이 파일의 라우트는 세션, 암호화된 쿠키, [CSRF protection](csrf.md), Inertia와 함께 실행됩니다. `api.rs`의 라우트는 상태를 유지하지 않으며, Laravel이 해당 URI 앞에 `/api`를 붙이므로 스켈레톤의 `/users` 라우트는 `/api/users`에서 응답합니다. `channels.rs`는 비공개 및 프레즌스 [broadcast channels](broadcasting.md)을 구독할 수 있는 사용자를 결정합니다. [Routing](routing.md#the-default-route-files)에서 라우트 파일을 자세히 설명합니다.

<!-- Routes point at [handlers](handlers.md), the async functions in `src/http/handlers` that turn a request into a response. Give each resource its own module, such as `handlers::posts` for the routes that list, show, and store posts. `src/http/middleware` holds your [middleware](middleware.md), including `HandleInertiaRequests`, which [shares data](inertia.md#shared-data) with every page, and an example `#[middleware]` function you may replace. -->
라우트는 요청을 응답으로 변환하는 `src/http/handlers`의 비동기 함수인 [handlers](handlers.md)를 가리킵니다. 게시물 목록 조회, 개별 조회, 저장 라우트를 위한 `handlers::posts`처럼 각 리소스에 별도의 모듈을 만드세요. `src/http/middleware`에는 [middleware](middleware.md)가 있으며, 여기에는 모든 페이지와 [shares data](inertia.md#shared-data)하는 `HandleInertiaRequests`와 필요에 따라 교체할 수 있는 예제 `#[middleware]` 함수가 포함됩니다.

<a name="models"></a>
<!-- ### Models -->
### Models

<!-- The `src/models` directory holds your [models](models.md), one struct per database table. The skeleton's `User` model reads and writes the `users` table that its first migration creates, and [authentication](authentication.md) logs users in with it. -->
`src/models` 디렉터리에는 데이터베이스 테이블마다 하나의 구조체로 정의된 [models](models.md)이 있습니다. 스켈레톤의 `User` 모델은 첫 번째 마이그레이션이 생성하는 `users` 테이블을 읽고 쓰며, [authentication](authentication.md)는 이 모델을 사용해 사용자를 로그인시킵니다.

<a name="config-files"></a>
<!-- ### Config files -->
### Config files

<!-- The `src/config` directory holds your [config files](configuration.md#config-files), such as `database.rs` for your database connections and `cache.rs` for your cache stores. Most of them start from your `.env` values and add what environment variables can't express, such as a named database connection. `services.rs` holds [config sections](configuration.md#your-own-config-sections) for third-party credentials, such as your Resend API key, and it's where you add sections for your own services. -->
`src/config` 디렉터리에는 데이터베이스 연결을 위한 `database.rs`, 캐시 저장소를 위한 `cache.rs` 등의 [config files](configuration.md#config-files)이 있습니다. 대부분은 `.env` 값을 바탕으로 이름이 지정된 데이터베이스 연결처럼 환경 변수로 표현할 수 없는 내용을 추가합니다. `services.rs`에는 Resend API 키 같은 타사 인증 정보를 위한 [config sections](configuration.md#your-own-config-sections)가 있으며, 자체 서비스를 위한 섹션도 여기에 추가합니다.

<a name="console-commands-and-the-schedule"></a>
<!-- ### Console commands and the schedule -->
### Console commands and the schedule

<!-- The `src/console` directory holds your [console commands](console.md#writing-commands). The skeleton's `inspire` command, in `inspire.rs`, prints an inspiring quote when you run `cargo run -- inspire`. `src/console/mod.rs` declares each command's file and holds your [schedule](scheduling.md), which runs `inspire` every hour. -->
`src/console` 디렉터리에는 [console commands](console.md#writing-commands)이 있습니다. `inspire.rs`에 있는 스켈레톤의 `inspire` 명령은 `cargo run -- inspire`를 실행하면 영감을 주는 명언을 출력합니다. `src/console/mod.rs`는 각 명령의 파일을 선언하며, 매시간 `inspire`를 실행하는 [schedule](scheduling.md)도 포함합니다.

<a name="events-and-listeners"></a>
<!-- ### Events and listeners -->
### Events and listeners

<!-- The `src/events` directory holds your [events](events.md), the structs that describe something your application did, such as `UserRegistered`. The `src/listeners` directory holds the `#[listener]` functions that respond to them. For example, a `send_welcome_email` listener might email each new user. The skeleton has one of each, `ExampleEvent` and `handle_example`, to show their shape. -->
`src/events` 디렉터리에는 `UserRegistered`처럼 애플리케이션이 수행한 일을 설명하는 구조체인 [events](events.md)가 있습니다. `src/listeners` 디렉터리에는 이에 응답하는 `#[listener]` 함수가 있습니다. 예를 들어 `send_welcome_email` 리스너는 신규 사용자마다 이메일을 보낼 수 있습니다. 스켈레톤에는 각각의 형태를 보여 주기 위해 `ExampleEvent`와 `handle_example`가 하나씩 포함되어 있습니다.

<a name="adding-your-own-modules"></a>
<!-- ### Adding your own modules -->
### Adding your own modules

<!-- As your application grows, you'll write code the skeleton has no module for yet. Give each kind its own module. These are the usual ones: -->
애플리케이션이 커지면 스켈레톤에 아직 모듈이 없는 코드를 작성하게 됩니다. 각 종류마다 별도의 모듈을 만드세요. 일반적으로 사용하는 모듈은 다음과 같습니다:

<!--
| Module | What it holds |
| --- | --- |
| `src/jobs/` | Your [queued jobs](queues.md#creating-jobs). |
| `src/mail/` | Your [mailables](mail.md#writing-mailables). |
| `src/notifications.rs` | Your [notifications](notifications.md#writing-notifications). |
| `src/policies/` | Your [authorization policies](authorization.md#writing-policies). |
| `src/services/` | Your [service functions](container.md#service-functions) and the services they build. |
| `src/features.rs` | Your [feature flags](feature-flags.md#defining-features). |
-->
| 모듈 | 포함하는 내용 |
| --- | --- |
| `src/jobs/` | 사용자의 [queued jobs](queues.md#creating-jobs). |
| `src/mail/` | 사용자의 [mailables](mail.md#writing-mailables). |
| `src/notifications.rs` | 사용자의 [notifications](notifications.md#writing-notifications). |
| `src/policies/` | 사용자의 [authorization policies](authorization.md#writing-policies). |
| `src/services/` | 여러분의 [service functions](container.md#service-functions) 및 이들이 구축하는 서비스. |
| `src/features.rs` | 사용자의 [feature flags](feature-flags.md#defining-features). |

<!-- Declare each new module in `src/lib.rs`, and declare its files in the module's `mod.rs`. This `jobs` module holds a `SendWelcomeEmail` job in `src/jobs/send_welcome_email.rs`: -->
각 새 모듈을 `src/lib.rs`에 선언하고, 해당 모듈의 파일들을 모듈의 `mod.rs`에 선언하세요. 이 `jobs` 모듈은 `src/jobs/send_welcome_email.rs`에 `SendWelcomeEmail` 작업을 포함합니다:

```rust
// src/lib.rs
pub mod jobs;
```

```rust
// src/jobs/mod.rs
mod send_welcome_email;

pub use send_welcome_email::SendWelcomeEmail;
```

<!-- Declare a module `pub` when your tests need its items, such as a job your test checks was dispatched. The skeleton keeps `console` private, because tests run commands by name. -->
테스트에서 디스패치 여부를 확인하는 작업처럼 테스트에 모듈의 항목이 필요한 경우, 모듈을 `pub`으로 선언하세요. 테스트는 이름으로 명령을 실행하므로 스켈레톤은 `console`을 비공개로 유지합니다.

<!-- Laravel finds your commands, schedule, listeners, jobs, service functions, feature flags, and config sections by their attributes, so you don't register them in `src/app.rs`. Rust compiles only the modules you declare, though. If you forget a `mod` line, Rust skips the file without a warning, and nothing in it runs. -->
Laravel은 속성을 통해 명령, 스케줄, 리스너, 작업, 서비스 함수, 기능 플래그, 설정 섹션을 찾으므로, 이를 `src/app.rs`에 등록하지 않습니다. 하지만 Rust는 선언한 모듈만 컴파일합니다. `mod` 줄을 빠뜨리면 Rust는 경고 없이 해당 파일을 건너뛰며, 파일 안의 어떤 코드도 실행되지 않습니다.
