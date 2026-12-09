<!-- # Installation -->
# Installation

- [Meet Laravel](#meet-laravel)
- [Creating an application](#creating-an-application)
    - [Databases and migrations](#databases-and-migrations)
    - [Running the application](#running-the-application)
- [Running in production](#running-in-production)
- [Next steps](#next-steps)

<a name="meet-laravel"></a>
<!-- ## Meet Laravel -->
## Meet Laravel

<!-- Laravel for Rust is a full-stack web application framework. Every web application needs routing, middleware, sessions, a database, queues, and tests, and Laravel provides them, so you can spend your time on what your application does. -->
Rust용 Laravel은 풀스택 웹 애플리케이션 프레임워크입니다. Laravel은 모든 웹 애플리케이션에 필요한 라우팅, 미들웨어, 세션, 데이터베이스, 큐, 테스트를 제공하므로 애플리케이션의 기능 개발에 집중할 수 있습니다.

<!-- Laravel is built on [Axum](https://docs.rs/axum), so any Axum extractor or Tower layer works in your application. Most of the time, you'll use Laravel's own router, request, middleware, and test client. When you need Axum directly, Laravel re-exports it as `laravel::axum`. -->
Laravel은 [Axum](https://docs.rs/axum)을 기반으로 하므로 애플리케이션에서 모든 Axum 추출기와 Tower 레이어를 사용할 수 있습니다. 보통은 Laravel 자체 라우터, 요청, 미들웨어, 테스트 클라이언트를 사용합니다. Axum을 직접 사용해야 할 때는 Laravel이 다시 내보낸 `laravel::axum`를 사용하세요.

<a name="creating-an-application"></a>
<!-- ## Creating an application -->
## Creating an application

<!-- New applications start from the `laravel-rust-skeleton` application skeleton, which comes set up with [Inertia](inertia.md), React, TypeScript, Tailwind, and [Vite Plus](https://viteplus.dev/). -->
새 애플리케이션은 `laravel-rust-skeleton` 기본 골격에서 시작합니다. 여기에는 [Inertia](inertia.md), React, TypeScript, Tailwind, [Vite Plus](https://viteplus.dev/)가 설정되어 있습니다.

<!-- Before you begin, install Rust 1.99 or later and Node.js. Node.js must be 22.18 or later on the 22.x line, 24.11 or later on the 24.x line, or 26 or later. For now, the projects depend on each other through sibling paths, so follow the [workspace setup](https://github.com/laravel/omega-workspace#setup) and work in its `rust/` directory. A standalone copy won't build until you change those dependencies. -->
시작하기 전에 Rust 1.99 이상과 Node.js를 설치하세요. Node.js 22.x는 22.18 이상, 24.x는 24.11 이상이 필요하며 26 이상도 사용할 수 있습니다. 현재 각 프로젝트는 같은 상위 디렉터리 안에서 상대 경로로 서로를 참조합니다. [workspace setup](https://github.com/laravel/omega-workspace#setup)를 따라 구성한 뒤 `rust/` 디렉터리에서 작업하세요. 이 의존성을 변경하기 전에는 프로젝트 복사본만으로 빌드할 수 없습니다.

<!-- From the skeleton's directory, create your `.env` file and generate an encryption key: -->
기본 골격의 디렉터리에서 `.env` 파일을 만들고 암호화 키를 생성하세요.

```shell
cp .env.example .env
cargo run -- key:generate
```

<!-- The `key:generate` command sets `APP_KEY` in your `.env` file. This key encrypts your cookies and sessions, so keep it secret. To change it later, follow the [key rotation guide](encryption.md#gracefully-rotating-encryption-keys). -->
`key:generate` 명령은 `.env` 파일에 `APP_KEY` 값을 설정합니다. 이 키는 쿠키와 세션을 암호화하므로 안전하게 보관하세요. 나중에 변경하려면 [key rotation guide](encryption.md#gracefully-rotating-encryption-keys)를 따르세요.

<!-- Your `.env` file holds the settings that change between your machine and your servers, such as database URLs and API keys. Keep it out of source control. Each developer and server has its own copy, and it holds your secrets. The [configuration guide](configuration.md) covers `.env` and the config files in `src/config/`. -->
`.env` 파일에는 데이터베이스 URL과 API 키처럼 로컬 컴퓨터와 서버에서 달라지는 설정이 들어 있습니다. 개발자와 서버마다 각자 파일을 사용하며 비밀 정보가 들어 있으므로 버전 관리에서 제외하세요. [configuration guide](configuration.md)에서는 `.env`와 `src/config/`의 설정 파일을 설명합니다.

> [!NOTE]
> 프로젝트의 이름과 관계없이 기본 골격의 라이브러리 이름은 항상 `app`이므로 import 경로는 `app::`로 시작합니다. 프로젝트 이름을 바꾸려면 `Cargo.toml`의 `[package]` 섹션에 있는 `name`을 수정하세요.

<a name="databases-and-migrations"></a>
<!-- ### Databases and migrations -->
### Databases and migrations

<!-- Your application stores its users and queued jobs in a database, so set one up before you start the application. The skeleton uses PostgreSQL, with a `laravel` database on your machine: -->
애플리케이션은 사용자와 대기 중인 작업을 데이터베이스에 저장하므로 시작 전에 데이터베이스를 준비하세요. 기본 골격에서는 로컬 PostgreSQL 서버의 `laravel` 데이터베이스를 사용합니다.

```ini
DB_CONNECTION=postgres
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- Change `DATABASE_URL` to match your database's user and password. Then run your [migrations](migrations.md) to create the `users` table and the queue's tables: -->
`DATABASE_URL`을 데이터베이스 사용자와 비밀번호에 맞게 수정하세요. 그런 다음 [migrations](migrations.md)를 실행해 `users` 테이블과 큐 테이블을 만드세요.

```shell
cargo run -- migrate
```

<!-- If the database doesn't exist yet, `migrate` offers to create it. -->
데이터베이스가 아직 없으면 `migrate` 명령이 데이터베이스를 만들지 묻습니다.

<!-- You may use SQLite or MySQL instead. In `Cargo.toml`, replace the `database-postgres` feature on `laravel-rust` with `database-sqlite` or `database-mysql`. Then point `.env` at your database: -->
SQLite나 MySQL을 사용할 수도 있습니다. `Cargo.toml`에서 `laravel-rust`의 `database-postgres` 기능을 `database-sqlite` 또는 `database-mysql`로 바꾸세요. 그런 다음 `.env`에서 사용할 데이터베이스를 지정하세요.

```ini
DB_CONNECTION=sqlite
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc
```

<!-- The `?mode=rwc` option tells SQLite to create the file the first time your application connects. The skeleton's migrations use the [schema builder](schema.md), so they run unchanged on each of these databases. The [database guide](database.md#configuration) covers connections in detail. -->
`?mode=rwc` 옵션을 지정하면 애플리케이션이 처음 연결할 때 SQLite가 파일을 만듭니다. 기본 골격의 마이그레이션은 [schema builder](schema.md)를 사용하므로 위의 데이터베이스 모두에서 수정 없이 실행됩니다. 연결 방법은 [database guide](database.md#configuration)에서 자세히 설명합니다.

<a name="running-the-application"></a>
<!-- ### Running the application -->
### Running the application

<!-- Install your frontend dependencies, then start your application, a queue worker, and Vite Plus together: -->
프런트엔드 의존성을 설치하고 애플리케이션, 큐 워커, Vite Plus를 함께 시작하세요.

```shell
npm install
npm run dev
```

<!-- Your application is now running at `http://127.0.0.1:8000`, ready for [your first route](routing.md). When you change your Rust code or `.env`, the server and the queue worker rebuild and restart, and the page in your browser [refreshes](templates.md#assets-with-vite) once the server is back. Compile errors appear in the terminal. -->
이제 `http://127.0.0.1:8000`에서 애플리케이션이 실행되며 [your first route](routing.md)를 만들 준비가 되었습니다. Rust 코드나 `.env`를 수정하면 서버와 큐 워커가 다시 빌드되고 재시작됩니다. 서버가 다시 실행되면 브라우저 페이지도 새로 고쳐집니다([refreshes](templates.md#assets-with-vite) 참조). 컴파일 오류는 터미널에 표시됩니다.

<!-- While Vite runs, your frontend edits appear in the browser through hot reloading, and the page refreshes when you edit a template in `resources/views/`. Server-side rendering is off by default. To render pages on the server through Vite too, set `INERTIA_SSR=true` in `.env`. -->
Vite가 실행되는 동안 프런트엔드 수정 사항은 핫 리로딩을 통해 브라우저에 반영됩니다. `resources/views/`의 템플릿을 수정하면 페이지가 새로 고쳐집니다. 기본적으로 서버 측 렌더링은 꺼져 있습니다. Vite를 통해 서버에서도 페이지를 렌더링하려면 `.env`에 `INERTIA_SSR=true`를 설정하세요.

<!-- To run one process on its own, use `npm run dev:server`, `npm run dev:queue`, or `npm run dev:vite`. Plain `cargo run` starts the application without watching for changes. -->
개별 프로세스만 실행하려면 `npm run dev:server`, `npm run dev:queue` 또는 `npm run dev:vite`를 사용하세요. `cargo run`만 실행하면 변경 사항을 감시하지 않고 애플리케이션을 시작합니다.

<!-- To check your frontend's formatting, lint rules, and types, run `npm run check`. To apply the fixes it can make, run `npm run check:fix`. -->
프런트엔드의 서식, 린트 규칙, 타입을 검사하려면 `npm run check`를 실행하세요. 자동으로 수정할 수 있는 항목을 적용하려면 `npm run check:fix`를 실행하세요.

<a name="running-in-production"></a>
<!-- ## Running in production -->
## Running in production

<!-- When you're ready to see how your application runs in production, stop Vite, build your frontend assets, and run the application in release mode: -->
운영 환경에서 애플리케이션이 어떻게 동작하는지 확인하려면 Vite를 중지하고 프런트엔드 에셋을 빌드한 다음 애플리케이션을 릴리스 모드로 실행하세요.

```shell
npm run build
cargo run --release
```

<!-- If you use server-side rendering, set `INERTIA_SSR=true` and build with `npm run build:ssr` instead. Then run `node bootstrap/ssr/app.js` alongside your application. -->
서버 측 렌더링을 사용한다면 `INERTIA_SSR=true`로 설정하고 `npm run build:ssr`로 빌드하세요. 그런 다음 애플리케이션과 함께 `node bootstrap/ssr/app.js`를 실행하세요.

<!-- Start your application from its root directory, or tell it where its files are with [`APP_BASE_PATH`](configuration.md#the-base-path). -->
애플리케이션의 루트 디렉터리에서 실행하거나 [`APP_BASE_PATH`](configuration.md#the-base-path)로 파일 위치를 지정하세요.

> [!WARNING]
> 배포하기 전에 `APP_ENV`가 `production`이고 `APP_DEBUG`가 `false`인지 확인하세요. 디버그 모드에서는 서버 오류가 발생하면 누구나 오류, 원인, 라우트, 요청을 볼 수 있는 페이지가 표시됩니다.

<!-- The skeleton includes a [health route](routing.md#the-health-route) at `/up` for your load balancer. When the server [shuts down](console.md#stopping-gracefully), it gives requests in progress time to finish. -->
기본 골격은 로드 밸런서를 위해 `/up`에 [health route](routing.md#the-health-route)를 제공합니다. 서버가 종료될 때([shuts down](console.md#stopping-gracefully)) 처리 중인 요청이 완료될 시간을 줍니다.

<a name="next-steps"></a>
<!-- ## Next steps -->
## Next steps

<!-- Now that your application is running, you may be wondering what to learn next. Start with these guides to see how a Laravel application fits together: -->
애플리케이션이 실행되었다면 다음으로 무엇을 공부할지 궁금할 수 있습니다. 다음 가이드에서 Laravel 애플리케이션의 각 부분이 어떻게 연동되는지 살펴보세요.

<!-- - [Configuration](configuration.md) - [Directory structure](structure.md) - [Request lifecycle](lifecycle.md) -->
- [Configuration](configuration.md)
- [Directory structure](structure.md)
- [Request lifecycle](lifecycle.md)

<!-- Then build your first pages with [routing](routing.md), [Inertia](inertia.md), and [models](models.md), and [test](testing.md) them as you go. -->
이제 [routing](routing.md), [Inertia](inertia.md), [models](models.md)로 첫 페이지를 만들고 개발하면서 [test](testing.md)도 진행하세요.
