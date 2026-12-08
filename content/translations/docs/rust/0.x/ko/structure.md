<!-- # Directory Structure -->
# Directory Structure

- [Introduction](#introduction)
- [The root directory](#the-root-directory)
    - [The `resources` directory](#the-resources-directory)
    - [The `storage` directory](#the-storage-directory)
    - [The `tests` directory](#the-tests-directory)
- [The `src` directory](#the-src-directory)
    - [Configuring your application](#configuring-your-application)
    - [Routes, handlers, and middleware](#routes-handlers-and-middleware)
    - [Models](#models)
    - [Configuration files](#config-files)
    - [Console commands and the schedule](#console-commands-and-the-schedule)
    - [Events and listeners](#events-and-listeners)
    - [Adding your own modules](#adding-your-own-modules)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- A new Laravel application already has a place for your routes, handlers, models, and page components, so you, your teammates, and the agents that write code with you know where to find each part. -->
새 Laravel 애플리케이션에는 라우트, 핸들러, 모델, 페이지 컴포넌트를 둘 위치가 이미 마련되어 있습니다. 따라서 개발자와 팀원, 함께 코드를 작성하는 에이전트 모두 각 부분을 어디서 찾을 수 있는지 알 수 있습니다.

<!-- As you work, a few paths appear that Git ignores: Cargo's build output in `target/`, `node_modules/`, the assets Vite builds into `public/build/`, the SSR bundle in `bootstrap/ssr/`, and your `.env` file. -->
개발을 진행하면 Git이 무시하는 경로가 몇 가지 생성됩니다. `target/`의 Cargo 빌드 결과, `node_modules/`, Vite가 `public/build/`에 빌드하는 에셋, `bootstrap/ssr/`의 SSR 번들, `.env` 파일이 해당합니다.

<a name="the-root-directory"></a>
<!-- ## The root directory -->
## The root directory

| 경로 | 저장하는 내용 |
| --- | --- |
| `Cargo.toml` | 프로젝트 이름, 의존성, 데이터베이스 드라이버 같은 프레임워크의 [Cargo features](database.md#drivers)를 지정합니다. |
| `build.rs` | 마이그레이션은 바이너리에 컴파일되므로, 마이그레이션을 추가하면 애플리케이션을 다시 빌드합니다. |
| `.env` | 데이터베이스 URL과 암호화 키 같은 [environment configuration](configuration.md#environment-configuration)을 저장합니다. |
| `package.json` | 프런트엔드 의존성과 `npm run dev` 같은 npm 스크립트를 지정합니다. |
| `vite.config.ts` | 플러그인, 프런트엔드 진입점, `npm run check`가 적용하는 포매팅 및 린트 규칙 등 Vite 설정을 지정합니다. |
| `database/migrations/` | 변경 사항마다 Rust 파일 하나로 작성한 [migrations](migrations.md)를 저장합니다. |
| `database/seeders/` | 데이터베이스에 행을 채우는 [seeders](seeding.md)를 저장합니다. |
| `src/` | 애플리케이션의 [Rust code](#the-src-directory)를 저장합니다. |
| `resources/` | 페이지 컴포넌트와 스타일 같은 [frontend's source](#the-resources-directory)를 저장합니다. |
| `public/` | `favicon.ico`와 `public/build/`의 에셋처럼 애플리케이션이 그대로 제공하는 파일을 저장합니다. |
| `storage/` | 업로드와 로그 등 실행 중 애플리케이션이 기록하는 [Files your application writes](#the-storage-directory)를 저장합니다. |
| `bootstrap/ssr/` | `npm run build:ssr`가 빌드하는 [server-side rendering](inertia.md#server-side-rendering) 번들을 저장합니다. |
| `tests/` | 애플리케이션의 [tests](#the-tests-directory)를 저장합니다. |

<!-- You may rename your project in the `[package]` section of `Cargo.toml`. Keep the `[lib]` name `app`, though, because Laravel and your tests find your code by that name, as in `use app::models::User`. -->
`Cargo.toml`의 `[package]` 섹션에서 프로젝트 이름을 바꿀 수 있습니다. 다만 `[lib]` 이름은 `app`으로 유지하세요. Laravel과 테스트가 `use app::models::User`처럼 이 이름으로 코드를 찾기 때문입니다.

<a name="the-resources-directory"></a>
<!-- ### The `resources` directory -->
### The `resources` directory

<!-- The `resources` directory holds your frontend's source, which Vite builds into `public/build/`: -->
`resources` 디렉터리에는 프런트엔드 소스가 있으며, Vite가 이를 `public/build/`에 빌드합니다.

| 경로 | 저장하는 내용 |
| --- | --- |
| `resources/js/app.tsx` | Inertia를 시작하는 프런트엔드 진입점입니다. |
| `resources/js/pages/` | [Inertia](inertia.md) 페이지 컴포넌트를 저장합니다. 핸들러는 이름으로 컴포넌트를 렌더링하므로, `inertia::render("Welcome", ...)`은 `Welcome.tsx`를 렌더링합니다. `Error.tsx`는 애플리케이션의 [error pages](inertia.md#error-pages)를 렌더링합니다. |
| `resources/views/app.html` | 모든 페이지가 렌더링되는 HTML 문서인 [root view](inertia.md#the-root-view)입니다. 다른 [views](views.md)도 `resources/views`에 둡니다. |
| `resources/css/app.css` | Tailwind를 가져오는 스타일을 저장합니다. |
| `resources/images/` | 페이지에서 가져오는 이미지를 저장합니다. Vite는 다른 에셋과 함께 이미지를 번들로 묶습니다. |

<a name="the-storage-directory"></a>
<!-- ### The `storage` directory -->
### The `storage` directory

<!-- The `storage` directory holds the files your application writes, and Git ignores what's inside. `storage/app/` is for files your application keeps, such as uploads or a SQLite database. The `public` [disk](filesystem.md) stores its files in `storage/app/public`, and Laravel [serves them](filesystem.md#the-public-disk) at `/storage`, so a user can download an avatar stored at `avatars/1.png` from `/storage/avatars/1.png`. The `local` disk keeps private files in `storage/app/private`. -->
`storage` 디렉터리에는 애플리케이션이 기록하는 파일이 있으며, Git은 그 안의 내용을 무시합니다. `storage/app/`은 업로드나 SQLite 데이터베이스처럼 애플리케이션이 보관하는 파일을 위한 디렉터리입니다. `public` [disk](filesystem.md)는 파일을 `storage/app/public`에 저장하고, Laravel은 `/storage`에서 [serves them](filesystem.md#the-public-disk) 방식으로 파일을 제공합니다. 따라서 사용자는 `avatars/1.png`에 저장된 아바타를 `/storage/avatars/1.png`에서 다운로드할 수 있습니다. `local` 디스크는 비공개 파일을 `storage/app/private`에 보관합니다.

<!-- In production, you'll usually store uploads in object storage instead, so every server sees the same files and they survive a redeploy. [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) works out of the box with no extra Cargo features, and you can also use any [S3-compatible disk](filesystem.md#s3-compatible-disks) by enabling Laravel's `s3` feature. -->
운영 환경에서는 일반적으로 업로드를 객체 스토리지에 저장합니다. 그러면 모든 서버가 동일한 파일을 볼 수 있고 재배포 후에도 파일이 유지됩니다. [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage)는 Cargo 기능을 추가하지 않아도 바로 작동합니다. Laravel의 `s3` 기능을 활성화하면 어떤 [S3-compatible disk](filesystem.md#s3-compatible-disks)든 사용할 수 있습니다.

<!-- `storage/logs/` holds log files when you use the `daily` [log channel](logging.md#channels). By default, logs go to standard error, so the directory stays empty until you change that setting. -->
`daily` [log channel](logging.md#channels)을 사용하면 `storage/logs/`에 로그 파일이 저장됩니다. 기본적으로 로그는 표준 오류로 출력되므로, 이 설정을 바꾸기 전까지는 디렉터리가 비어 있습니다.

<a name="the-tests-directory"></a>
<!-- ### The `tests` directory -->
### The `tests` directory

<!-- The `tests` directory holds your [tests](testing.md). Cargo compiles each file in it as a separate crate that depends on your application, so a test sees only the modules `src/lib.rs` declares `pub`. Your application starts with two: `welcome.rs` tests the welcome page, and `api.rs` tests the `/api/version` route. Run them with `cargo test`. They need a PostgreSQL database, as [Refreshing the database](testing.md#refreshing-the-database) explains. -->
`tests` 디렉터리에는 [tests](testing.md)가 있습니다. Cargo는 각 파일을 애플리케이션에 의존하는 별도 크레이트로 컴파일하므로, 테스트에서는 `src/lib.rs`가 `pub`으로 선언한 모듈만 볼 수 있습니다. 초기 애플리케이션에는 두 개의 테스트 파일이 있습니다. `welcome.rs`는 환영 페이지를 테스트하고, `api.rs`는 `/api/version` 라우트를 테스트합니다. `cargo test`로 실행하세요. [Refreshing the database](testing.md#refreshing-the-database)에서 설명하듯이 PostgreSQL 데이터베이스가 필요합니다.

<a name="the-src-directory"></a>
<!-- ## The `src` directory -->
## The `src` directory

<!-- Most of your code lives in `src`, with a module for each kind of code, such as `routes` for your route files and `models` for your models. -->
대부분의 코드는 `src`에 있으며, 라우트 파일을 위한 `routes`, 모델을 위한 `models`처럼 코드 종류별로 모듈을 둡니다.

<a name="configuring-your-application"></a>
<!-- ### Configuring your application -->
### Configuring your application

<!-- `src/app.rs` configures your application. Its `configure` function registers your migrations, your packages' [service providers](packages.md#service-providers), your [authentication](authentication.md) guard, your route files, and your [middleware](middleware.md). You'll come back to it whenever you register something new. -->
`src/app.rs`는 애플리케이션을 구성합니다. 이 파일의 `configure` 함수는 마이그레이션, 패키지의 [service providers](packages.md#service-providers), [authentication](authentication.md) 가드, 라우트 파일, [middleware](middleware.md)를 등록합니다. 새로운 항목을 등록할 때마다 이 파일을 수정하게 됩니다.

<!-- `src/main.rs` runs that configuration. With no arguments, it serves your application, and with a command name, such as `laravel migrate`, it runs that [console command](console.md). -->
`src/main.rs`는 해당 구성을 실행합니다. 인수가 없으면 애플리케이션을 서비스하고, `laravel migrate`처럼 명령어 이름이 주어지면 해당 [console command](console.md)를 실행합니다.

<!-- `src/testing.rs` starts from the same `configure` function, so your tests run the application you ship. It calls `for_testing` to read `.env.testing` or `.env`, applies your test environment overrides, and enables `refresh_database`, which gives each test its own database. `#[laravel::test]` calls its `create` function, so add test-only overrides there, as [Configuring your tests](testing.md#configuring-your-tests) describes. -->
`src/testing.rs`는 동일한 `configure` 함수에서 시작하므로, 테스트는 실제 배포하는 애플리케이션을 실행합니다. `for_testing`을 호출하여 `.env.testing` 또는 `.env`를 읽고, 테스트 환경의 재정의 설정을 적용하며, 각 테스트에 별도 데이터베이스를 제공하는 `refresh_database`를 활성화합니다. `#[laravel::test]`는 이 파일의 `create` 함수를 호출하므로, [Configuring your tests](testing.md#configuring-your-tests)에서 설명하는 대로 테스트 전용 재정의 설정을 여기에 추가하세요.

<!-- `src/lib.rs` declares your application's modules, as [Adding your own modules](#adding-your-own-modules) describes. -->
`src/lib.rs`는 [Adding your own modules](#adding-your-own-modules)에서 설명하는 대로 애플리케이션의 모듈을 선언합니다.

<a name="routes-handlers-and-middleware"></a>
<!-- ### Routes, handlers, and middleware -->
### Routes, handlers, and middleware

<!-- The `src/routes` directory holds your route files. Most routes belong in `web.rs`, whose routes run with sessions, encrypted cookies, [CSRF protection](csrf.md), and Inertia. Routes in `api.rs` are stateless, and Laravel prefixes their URIs with `/api`, so the `/version` route in `api.rs` responds at `/api/version`. `channels.rs` decides who may subscribe to your private and presence [broadcast channels](broadcasting.md). [Routing](routing.md#the-default-route-files) covers the route files in detail. -->
`src/routes` 디렉터리에는 라우트 파일이 있습니다. 대부분의 라우트는 `web.rs`에 두며, 이 파일의 라우트는 세션, 암호화된 쿠키, [CSRF protection](csrf.md), Inertia를 사용해 실행됩니다. `api.rs`의 라우트는 상태를 유지하지 않으며 Laravel이 URI에 `/api` 접두사를 붙입니다. 따라서 `api.rs`의 `/version` 라우트는 `/api/version`에서 응답합니다. `channels.rs`는 비공개 및 프레즌스 [broadcast channels](broadcasting.md)를 구독할 수 있는 사용자를 결정합니다. 라우트 파일에 관한 자세한 내용은 [Routing](routing.md#the-default-route-files)을 참고하세요.

<!-- Routes point at [handlers](handlers.md), the async functions in `src/http/handlers` that turn a request into a response. Give each resource its own module, such as `handlers::posts` for the routes that list, show, and store posts. `src/http/middleware` holds your [middleware](middleware.md), including `HandleInertiaRequests`, which [shares data](inertia.md#shared-data) with every page, and an example `#[middleware]` function you may replace. -->
라우트는 요청을 응답으로 변환하는 `src/http/handlers`의 비동기 함수인 [handlers](handlers.md)를 가리킵니다. 게시물을 나열하고 조회하고 저장하는 라우트를 위한 `handlers::posts`처럼, 각 리소스에 별도 모듈을 두세요. `src/http/middleware`에는 [middleware](middleware.md)가 있습니다. 모든 페이지와 [shares data](inertia.md#shared-data) 방식으로 데이터를 공유하는 `HandleInertiaRequests`와 교체해 사용할 수 있는 예제 `#[middleware]` 함수가 포함됩니다.

<a name="models"></a>
<!-- ### Models -->
### Models

<!-- The `src/models` directory holds your [models](models.md). A model is a struct that reads and writes one of your database tables. Your application starts with a `User` model for its `users` table, which [authentication](authentication.md) uses to log users in. -->
`src/models` 디렉터리에는 [models](models.md)가 있습니다. 모델은 데이터베이스 테이블 하나를 읽고 쓰는 구조체입니다. 초기 애플리케이션에는 `users` 테이블용 `User` 모델이 있으며, [authentication](authentication.md)은 이 모델을 사용해 사용자를 로그인시킵니다.

<a name="config-files"></a>
<!-- ### Configuration files -->
### Configuration files

<!-- The `src/config` directory holds your [configuration files](configuration.md#config-files). Most settings come from your `.env` file, so a new application only has three: `database.rs` for your database connections, `cors.rs` for [cross-origin requests](routing.md#cors), and `services.rs` for [your own sections](configuration.md#your-own-config-sections), such as your Sentry DSN. When you need to change something environment variables can't express, such as adding a cache store, you add a file here. -->
`src/config` 디렉터리에는 [configuration files](configuration.md#config-files)가 있습니다. 대부분의 설정은 `.env` 파일에서 가져오므로 새 애플리케이션에는 설정 파일이 세 개뿐입니다. `database.rs`는 데이터베이스 연결을, `cors.rs`는 [cross-origin requests](routing.md#cors)를, `services.rs`는 Sentry DSN 같은 [your own sections](configuration.md#your-own-config-sections)를 구성합니다. 캐시 저장소를 추가하는 등 환경 변수로 표현할 수 없는 내용을 변경해야 할 때 여기에 파일을 추가합니다.

<a name="console-commands-and-the-schedule"></a>
<!-- ### Console commands and the schedule -->
### Console commands and the schedule

<!-- The `src/console` directory holds your [console commands](console.md#writing-commands). `src/console/mod.rs` declares each command's file and holds your [schedule](scheduling.md). -->
`src/console` 디렉터리에는 [console commands](console.md#writing-commands)가 있습니다. `src/console/mod.rs`는 각 명령어의 파일을 선언하고 [schedule](scheduling.md)을 정의합니다.

<!-- Your application starts with an example `inspire` command in `inspire.rs`, which prints an inspiring quote when you run `laravel inspire`, and a schedule that runs it every hour. It's there to show you a command's shape, so you may delete it once you've written your own. Remove its `mod` line and its schedule entry from `src/console/mod.rs` too. -->
초기 애플리케이션에는 `inspire.rs`의 예제 `inspire` 명령어와 이를 매시간 실행하는 스케줄이 있습니다. `laravel inspire`를 실행하면 영감을 주는 문구가 출력됩니다. 이 예제는 명령어의 형태를 보여주기 위한 것이므로, 직접 명령어를 작성한 뒤에는 삭제해도 됩니다. `src/console/mod.rs`의 해당 `mod` 줄과 스케줄 항목도 함께 제거하세요.

<a name="events-and-listeners"></a>
<!-- ### Events and listeners -->
### Events and listeners

<!-- The `src/events` directory holds your [events](events.md), the structs that describe something your application did, such as `UserRegistered`. The `src/listeners` directory holds the `#[listener]` functions that respond to them. For example, a `send_welcome_email` listener might email each new user. Your application starts with one of each, `ExampleEvent` and `handle_example`, to show their shape. -->
`src/events` 디렉터리에는 `UserRegistered`처럼 애플리케이션에서 발생한 일을 나타내는 구조체인 [events](events.md)가 있습니다. `src/listeners` 디렉터리에는 이벤트에 응답하는 `#[listener]` 함수가 있습니다. 예를 들어 `send_welcome_email` 리스너는 신규 사용자마다 이메일을 보낼 수 있습니다. 초기 애플리케이션에는 각각의 형태를 보여주는 `ExampleEvent`와 `handle_example`이 하나씩 있습니다.

<a name="adding-your-own-modules"></a>
<!-- ### Adding your own modules -->
### Adding your own modules

<!-- As your application grows, you'll write code your application has no module for yet. Give each kind its own module. These are the usual ones: -->
애플리케이션이 커지면 아직 모듈이 없는 종류의 코드를 작성하게 됩니다. 종류별로 별도 모듈을 두세요. 일반적으로 사용하는 모듈은 다음과 같습니다.

| 모듈 | 저장하는 내용 |
| --- | --- |
| `src/jobs/` | [queued jobs](queues.md#creating-jobs)를 저장합니다. |
| `src/mail/` | [mailables](mail.md#writing-mailables)를 저장합니다. |
| `src/notifications.rs` | [notifications](notifications.md#writing-notifications)를 저장합니다. |
| `src/policies/` | [authorization policies](authorization.md#writing-policies)를 저장합니다. |
| `src/services/` | [`#[singleton]` or `#[bind]`](container.md#service-functions)로 등록한 [services](container.md)를 저장합니다. |
| `src/features.rs` | [feature flags](feature-flags.md#defining-features)를 저장합니다. |

<!-- Declare each new module in `src/lib.rs`, and declare its files in the module's `mod.rs`. This `jobs` module holds a `SendWelcomeEmail` job in `src/jobs/send_welcome_email.rs`: -->
새 모듈을 각각 `src/lib.rs`에 선언하고, 모듈의 `mod.rs`에 해당 파일을 선언하세요. 다음 `jobs` 모듈은 `src/jobs/send_welcome_email.rs`에 `SendWelcomeEmail` 잡을 둡니다.

```rust
// src/lib.rs
pub mod jobs;
```

```rust
// src/jobs/mod.rs
mod send_welcome_email;

pub use send_welcome_email::SendWelcomeEmail;
```

<!-- Declare a module `pub` when your tests need its items, such as a job your test checks was dispatched. Your application keeps `console` private, because tests run commands by name. -->
테스트가 디스패치 여부를 확인하는 잡처럼, 테스트에서 모듈의 항목에 접근해야 하면 모듈을 `pub`으로 선언하세요. 테스트는 이름으로 명령어를 실행하므로, 애플리케이션은 `console`을 비공개로 유지합니다.

<!-- You may also group a larger feature into a module of its own rather than splitting it across kind-based directories. For example, `src/services/` works well for standalone API clients, while a `src/billing/` module can keep its payment client, configuration section, middleware, and queued jobs together in one place. -->
더 큰 기능은 코드 종류별 디렉터리에 나누지 않고 자체 모듈에 모을 수도 있습니다. 예를 들어 `src/services/`는 독립적인 API 클라이언트에 적합하고, `src/billing/` 모듈은 결제 클라이언트, 설정 섹션, 미들웨어, 큐 잡을 한곳에 모아 둘 수 있습니다.

<!-- Laravel finds your commands, schedule, listeners, jobs, services, feature flags, and config sections by their attributes in any declared module, so you don't register them in `src/app.rs`. Rust compiles only the modules you declare, though. If you forget a `mod` line, Rust skips the file without a warning, and nothing in it runs. -->
Laravel은 선언된 모든 모듈에서 속성으로 명령어, 스케줄, 리스너, 잡, 서비스, 기능 플래그, 설정 섹션을 찾으므로 이를 `src/app.rs`에 등록하지 않습니다. 다만 Rust는 선언한 모듈만 컴파일합니다. `mod` 줄을 빠뜨리면 Rust가 경고 없이 해당 파일을 건너뛰고, 그 안의 코드는 실행되지 않습니다.
