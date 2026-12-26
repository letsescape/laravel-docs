<!-- # Installation -->
# Installation

- [Meet Laravel](#meet-laravel)
- [Creating an application](#creating-an-application)
    - [Installing the Laravel CLI](#installing-the-laravel-cli)
    - [Creating your application](#creating-your-application)
    - [Databases and migrations](#databases-and-migrations)
    - [Running the application](#running-the-application)
- [Running in production](#running-in-production)
    - [Health checks](#health-checks)
- [Deploying to Laravel Cloud](#deploying-to-laravel-cloud)
- [Next steps](#next-steps)

<a name="meet-laravel"></a>
<!-- ## Meet Laravel -->
## Meet Laravel

<!--
> [!WARNING]
> Laravel for Go is currently in beta. Releases before 1.0 may include breaking changes to APIs and configuration.
-->
> [!WARNING]
> Laravel for Go는 현재 베타 버전입니다. 1.0 이전 릴리스에는 API와 설정에 호환성을 깨뜨리는 변경 사항이 포함될 수 있습니다.

<!-- Laravel for Go is a full-stack web application framework. It includes the routing, middleware, sessions, database tools, queues, and testing helpers that every web application needs, so you can spend your time on what your application does. -->
Laravel for Go는 풀스택 웹 애플리케이션 프레임워크입니다. 모든 웹 애플리케이션에 필요한 라우팅, 미들웨어, 세션, 데이터베이스 도구, 큐, 테스트 헬퍼를 포함하므로 애플리케이션의 기능에 시간을 집중할 수 있습니다.

<!-- Laravel is built directly on Go's standard `net/http` package. Your application is an `http.Handler`, each request embeds the standard `*http.Request`, and you can use standard [handlers](handlers.md#standard-handlers) and [middleware](middleware.md#standard-middleware) from the rest of the Go ecosystem. On top of `net/http`, Laravel provides the full-stack features you need to build ambitious applications, from authentication and validation to queues, mail, notifications, and broadcasting. -->
Laravel은 Go의 표준 `net/http` 패키지를 직접 기반으로 구축되었습니다. 애플리케이션은 `http.Handler`이며, 각 요청은 표준 `*http.Request`를 임베딩하고, Go 생태계의 다른 곳에서 제공하는 표준 [handlers](handlers.md#standard-handlers) 및 [middleware](middleware.md#standard-middleware)를 사용할 수 있습니다. Laravel은 `net/http` 위에 인증과 유효성 검사부터 큐, 메일, 알림, 브로드캐스팅까지, 야심 찬 애플리케이션을 구축하는 데 필요한 풀스택 기능을 제공합니다.

<a name="creating-an-application"></a>
<!-- ## Creating an application -->
## Creating an application

<!-- Before you create your first Laravel application, install Go, Node.js, and Git on your machine. -->
첫 Laravel 애플리케이션을 만들기 전에 컴퓨터에 Go, Node.js, Git을 설치하세요.

<!-- Laravel needs Go 1.27 or later. If you don't have Go yet, download the installer for your operating system from the [Go website](https://go.dev/dl/). If you already have Go, run `go version` to check which release you have. -->
Laravel에는 Go 1.27 이상이 필요합니다. 아직 Go가 없다면 [Go website](https://go.dev/dl/)에서 운영체제에 맞는 설치 프로그램을 내려받으세요. 이미 설치되어 있다면 `go version`을 실행해 버전을 확인하세요.

<!-- Your application's frontend is built with Node.js. Download the LTS release from the [Node.js website](https://nodejs.org/en/download), which offers graphical installers for macOS and Windows. Most machines already have Git. If yours doesn't, download it from the [Git website](https://git-scm.com/downloads). -->
애플리케이션의 프런트엔드는 Node.js로 빌드합니다. [Node.js website](https://nodejs.org/en/download)에서 LTS 버전을 내려받으세요. macOS와 Windows용 그래픽 설치 프로그램이 제공됩니다. 대부분의 컴퓨터에는 Git이 이미 설치되어 있습니다. 없다면 [Git website](https://git-scm.com/downloads)에서 내려받으세요.

<a name="installing-the-laravel-cli"></a>
<!-- ### Installing the Laravel CLI -->
### Installing the Laravel CLI

<!-- The Laravel CLI creates new applications and runs your application's commands. On macOS and Linux, install it with this command: -->
Laravel CLI로 애플리케이션을 만들고 애플리케이션의 명령어를 실행할 수 있습니다. macOS와 Linux에서는 다음 명령어로 설치하세요.

```shell
curl -fsSL https://laravel.com/install.sh | sh
```

<!-- On Windows, run this command in PowerShell instead: -->
Windows에서는 PowerShell에서 다음 명령어를 실행하세요.

```powershell
powershell -ExecutionPolicy Bypass -c "irm https://laravel.com/install.ps1 | iex"
```

<!-- The installer puts the `laravel` command in `~/.laravel/bin` and adds that directory to your `PATH`, so open a new terminal before you use it. When a newer version of the CLI comes out, `laravel new` tells you and offers to update it for you. -->
설치 프로그램은 `laravel` 명령어를 `~/.laravel/bin`에 설치하고 해당 디렉터리를 `PATH`에 추가합니다. 사용하기 전에 새 터미널을 여세요. 새 CLI 버전이 출시되면 `laravel new`가 이를 알리고 업데이트할지 묻습니다.

<!-- #### Resolving PATH conflicts -->
#### Resolving PATH conflicts

<!-- [Laravel Herd](https://herd.laravel.com) and the older Composer-based Laravel installer also provide a `laravel` command. If you have either installed, open a new terminal and check which binary your shell finds first: -->
[Laravel Herd](https://herd.laravel.com)와 기존 Composer 기반 Laravel 설치 프로그램도 `laravel` 명령어를 제공합니다. 둘 중 하나가 설치되어 있다면 새 터미널을 열고 셸이 어느 실행 파일을 먼저 찾는지 확인하세요.

```shell
laravel --version
```

<!-- The output should start with `Laravel CLI`. If it prints a different installer's version, another directory appears ahead of `~/.laravel/bin` on your `PATH`. You can inspect every `laravel` binary on your `PATH` by running `which -a laravel` on macOS and Linux, or `Get-Command laravel -All` in PowerShell on Windows. -->
출력은 `Laravel CLI`로 시작해야 합니다. 다른 설치 프로그램의 버전이 표시되면 `~/.laravel/bin`보다 앞에 있는 디렉터리가 `PATH`에 있습니다. `PATH`에 있는 모든 `laravel` 실행 파일을 확인하려면 macOS와 Linux에서 `which -a laravel`를, Windows에서는 PowerShell에서 `Get-Command laravel -All`를 실행하세요.

<!-- To put the new Laravel CLI first on macOS and Linux, move the `PATH` line the installer added to your shell profile (such as `~/.zshrc` or `~/.bashrc`) below any Herd or Composer `PATH` entries. If you installed the older installer with Composer and no longer need it, you may also remove it with `composer global remove laravel/installer`. On Windows, move `%USERPROFILE%\.laravel\bin` above Herd's or Composer's directory in your user `Path` environment variable. Then open a new terminal and run `laravel --version` again to confirm. -->
macOS와 Linux에서 새 Laravel CLI를 우선하려면 설치 프로그램이 셸 프로필(`~/.zshrc` 또는 `~/.bashrc` 등)에 추가한 `PATH` 줄을 Herd나 Composer의 모든 `PATH` 항목 아래로 옮기세요. Composer로 설치한 기존 설치 프로그램이 더 이상 필요 없다면 `composer global remove laravel/installer`로 제거할 수도 있습니다. Windows에서는 사용자 `Path` 환경 변수에서 `%USERPROFILE%\.laravel\bin`을 Herd나 Composer 디렉터리 위로 옮기세요. 새 터미널에서 `laravel --version`을 다시 실행해 확인하세요.

<a name="creating-your-application"></a>
<!-- ### Creating your application -->
### Creating your application

<!-- Now create your application with `laravel new`. When it asks which language you'd like to use, choose Go. If you'd rather skip the question, such as in a script, pass `--go`: -->
이제 `laravel new`로 애플리케이션을 만드세요. 사용할 언어를 물으면 Go를 선택하세요. 스크립트에서 실행할 때처럼 질문을 건너뛰려면 `--go`를 전달하세요.

```shell
laravel new example-app
cd example-app
```

<!-- The CLI downloads a new application into the `example-app` directory, creates its `.env` file, installs its frontend dependencies, and compiles it, so your first command starts right away. Your new application comes set up with [Inertia](inertia.md), React, TypeScript, Tailwind, and [Vite Plus](https://viteplus.dev/). -->
CLI는 새 애플리케이션을 `example-app` 디렉터리에 내려받고 `.env` 파일을 만든 다음, 프런트엔드 의존성을 설치하고 애플리케이션을 컴파일합니다. 덕분에 첫 명령어를 바로 실행할 수 있습니다. 새 애플리케이션에는 [Inertia](inertia.md), React, TypeScript, Tailwind, [Vite Plus](https://viteplus.dev/)가 설정되어 있습니다.

<!-- The CLI also generates your application's encryption key and sets it as `APP_KEY` in `.env`. This key encrypts your cookies and sessions, so keep it secret. To change it later, follow the [key rotation guide](encryption.md#rotating-your-encryption-key). -->
CLI는 애플리케이션의 암호화 키도 생성해 `.env`의 `APP_KEY` 값으로 설정합니다. 이 키는 쿠키와 세션을 암호화하므로 안전하게 보관하세요. 나중에 변경하려면 [key rotation guide](encryption.md#rotating-your-encryption-key)를 따르세요.

<!-- Your `.env` file holds the settings that change between your machine and your servers, such as database URLs and API keys. Since it holds your secrets, don't commit it to source control. To learn more about `.env` and the settings Laravel reads from it, check out the [configuration guide](configuration.md). -->
`.env` 파일에는 데이터베이스 URL과 API 키처럼 로컬 컴퓨터와 서버에서 달라지는 설정이 들어 있습니다. 비밀 정보가 있으므로 버전 관리 저장소에 커밋하지 마세요. `.env`와 Laravel이 이 파일에서 읽는 설정에 대해서는 [configuration guide](configuration.md)를 참고하세요.

<!--
> [!NOTE]
> Your application's Go module is always named `app`, whatever you call your project, so imports of your own packages start with `app/`, such as `app/models`.
-->
> [!NOTE]
> 프로젝트 이름을 무엇으로 정하든 애플리케이션의 Go 모듈 이름은 항상 `app`이므로, 직접 작성한 패키지의 import 경로는 `app/models`처럼 `app/`로 시작합니다.

<a name="databases-and-migrations"></a>
<!-- ### Databases and migrations -->
### Databases and migrations

<!-- Your application stores its users, queued jobs, and other data in a database, so set one up before you start the application. New applications default to PostgreSQL, and we recommend developing against the same database you plan to run in production so your queries, migrations, and tests behave the same way. By default, your `.env` file connects to a local PostgreSQL database named `laravel`: -->
애플리케이션은 사용자, 대기 중인 잡 등 데이터를 데이터베이스에 저장하므로 시작 전에 데이터베이스를 준비하세요. 새 애플리케이션은 기본적으로 PostgreSQL을 사용합니다. 쿼리, 마이그레이션, 테스트가 같은 방식으로 동작하도록 운영 환경과 같은 데이터베이스로 개발하는 것을 권장합니다. 기본 `.env` 파일은 로컬에서 `laravel`이라는 PostgreSQL 데이터베이스에 연결하도록 설정되어 있습니다.

```ini
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!--
> [!NOTE]
> If you don't have PostgreSQL installed locally yet, [DBngin](https://dbngin.com/) (macOS and Windows) and [Postgres.app](https://postgresapp.com/) (macOS) let you start a local PostgreSQL server in a few clicks.
-->
> [!NOTE]
> 아직 로컬에 PostgreSQL을 설치하지 않았다면, [DBngin](https://dbngin.com/)(macOS 및 Windows)와 [Postgres.app](https://postgresapp.com/)(macOS)를 사용해 몇 번의 클릭으로 로컬 PostgreSQL 서버를 시작할 수 있습니다.

<!-- If your PostgreSQL server uses another user, password, or port, change this URL to match. To learn more about this setting, check out the database guide's section on [configuration](database.md#configuration). Then run your [migrations](migrations.md) from your application's directory to create the `users`, `sessions`, cache, and queue tables: -->
PostgreSQL 서버에서 다른 사용자, 비밀번호 또는 포트를 사용하는 경우 이 URL을 그에 맞게 변경합니다. 이 설정에 대해 자세히 알아보려면 데이터베이스 가이드의 [configuration](database.md#configuration) 섹션을 확인합니다. 그런 다음 애플리케이션 디렉터리에서 [migrations](migrations.md)을 실행하여 `users`, `sessions`, 캐시 및 큐 테이블을 생성합니다:

```shell
laravel migrate
```

<!-- If the database doesn't exist yet, `migrate` offers to create it. -->
데이터베이스가 아직 없으면 `migrate` 명령이 데이터베이스를 만들지 묻습니다.

<!-- You may use SQLite, MySQL, or MariaDB instead. In `bootstrap/app.go`, replace `postgres.Driver` in the `Drivers` list with `sqlite.Driver` or `mysql.Driver`, and import that driver's package, `go.laravel.com/db/sqlite` or `go.laravel.com/db/mysql`, in place of `db/postgres`. Your new application's `go.sum` only lists the PostgreSQL driver's dependencies, so run `go mod tidy` to add the new driver's: -->
SQLite, MySQL 또는 MariaDB를 사용할 수도 있습니다. `bootstrap/app.go`에서 `Drivers` 목록의 `postgres.Driver`를 `sqlite.Driver` 또는 `mysql.Driver`로 바꾸고, `db/postgres` 대신 해당 드라이버의 패키지인 `go.laravel.com/db/sqlite` 또는 `go.laravel.com/db/mysql`를 import하세요. 새 애플리케이션의 `go.sum`에는 PostgreSQL 드라이버의 의존성만 나열되어 있으므로 `go mod tidy`를 실행해 새 드라이버의 의존성을 추가하세요.

```shell
go mod tidy
```

<!-- Then point `.env` at your database: -->
그런 다음 `.env`에서 사용할 데이터베이스를 지정하세요.

```ini
DATABASE_URL=sqlite:storage/database.sqlite
```

<!-- Laravel creates the SQLite file the first time your application connects. Your application's migrations work on every supported database. -->
애플리케이션이 처음 연결할 때 Laravel이 SQLite 파일을 만듭니다. 애플리케이션의 마이그레이션은 지원하는 모든 데이터베이스에서 동작합니다.

<a name="running-the-application"></a>
<!-- ### Running the application -->
### Running the application

<!-- Next, start your application with `laravel dev`, which starts your application, a [queue worker](queues.md#running-the-worker), and Vite Plus all at once: -->
이제 `laravel dev`로 애플리케이션을 시작하세요. 이 명령은 애플리케이션과 [queue worker](queues.md#running-the-worker), Vite Plus를 함께 시작합니다.

```shell
laravel dev
```

<!-- Once the application starts, visit `http://127.0.0.1:8000` in your browser to see its welcome page. When you change a `.go` file or your `.env` file, your application rebuilds and restarts, and the page in your browser refreshes once the server is back. -->
애플리케이션이 시작되면 브라우저에서 `http://127.0.0.1:8000`을 열어 시작 페이지를 확인하세요. `.go` 파일이나 `.env` 파일을 수정하면 애플리케이션이 다시 빌드되고 재시작됩니다. 서버가 다시 실행되면 브라우저 페이지도 새로 고쳐집니다.

<!-- While Vite runs, your frontend edits appear in the browser through hot reloading, and the page refreshes when you edit a [view](views.md#reloading-and-deploying-views) in `resources/views/`. -->
Vite가 실행되는 동안 프런트엔드 수정 사항은 핫 리로딩을 통해 브라우저에 반영됩니다. `resources/views/`의 [view](views.md#reloading-and-deploying-views)를 수정하면 페이지가 새로 고쳐집니다.

<!-- Your application has console commands of its own, such as `route:list`, which [lists your routes](routing.md#listing-your-routes). Run them through `laravel` from your application's directory or any directory inside it. The CLI compiles your application first, and only shows the compiler's output when the build fails: -->
애플리케이션은 라우트 목록을 보여 주는 `route:list` 등 자체 콘솔 명령어를 제공합니다([lists your routes](routing.md#listing-your-routes) 참조). 애플리케이션 디렉터리나 그 하위 디렉터리에서 `laravel`을 통해 실행하세요. CLI가 먼저 애플리케이션을 컴파일하며, 빌드에 실패할 때만 컴파일러 출력을 표시합니다.

```shell
laravel route:list
```

<!-- To see every command your application has, run `laravel list`. -->
애플리케이션에서 사용할 수 있는 모든 명령어를 보려면 `laravel list`를 실행하세요.

<!-- To check your frontend's formatting, lint rules, and types, run `npm run check`. To apply the fixes it can make, run `npm run check:fix`. -->
프런트엔드의 서식, 린트 규칙, 타입을 검사하려면 `npm run check`를 실행하세요. 자동으로 수정할 수 있는 항목을 적용하려면 `npm run check:fix`를 실행하세요.

<a name="running-in-production"></a>
<!-- ## Running in production -->
## Running in production

<!-- When you're ready to see how your application runs in production, stop `laravel dev`, build your frontend assets, and build your application into a single binary. Then run the binary: -->
운영 환경에서 애플리케이션이 어떻게 동작하는지 확인하려면 `laravel dev`를 중지하고 프런트엔드 에셋을 빌드한 다음 애플리케이션을 단일 실행 파일로 빌드하세요. 그런 다음 이 실행 파일을 실행하세요.

```shell
npm run build
go build -o app .
./app
```

<!-- If you use Inertia [server-side rendering](inertia.md#server-side-rendering), set `INERTIA_SSR=true` and build with `npm run build:ssr` instead. Then run `node bootstrap/ssr/app.js` alongside your application. -->
Inertia의 [server-side rendering](inertia.md#server-side-rendering)을 사용한다면 `INERTIA_SSR=true`로 설정하고 `npm run build:ssr`로 빌드하세요. 그런 다음 애플리케이션과 함께 `node bootstrap/ssr/app.js`를 실행하세요.

<!-- When you're ready to put your application on a server, the [deployment guide](deployment.md) walks you through building, configuring, and running it in production. -->
애플리케이션을 서버에 배포할 때는 [deployment guide](deployment.md)를 참고하세요. 운영 환경에서 빌드하고 설정하고 실행하는 방법을 설명합니다.

<!--
> [!WARNING]
> Before you deploy, check that `APP_ENV` is `production` and `APP_DEBUG` is `false`. With debug mode on, a server error's page shows the error's message and a panic's stack trace, for anyone to see.
-->
> [!WARNING]
> 배포하기 전에 `APP_ENV`가 `production`이고 `APP_DEBUG`가 `false`인지 확인하세요. 디버그 모드가 켜져 있으면 서버 오류 페이지에 오류 메시지와 패닉의 스택 트레이스가 표시되어 누구나 볼 수 있습니다.

<a name="health-checks"></a>
<!-- ### Health checks -->
### Health checks

<!-- Load balancers and uptime monitors often need a way to tell whether your application is running. Your application answers these health checks at `/up`, which responds with a `200` once your application has started. The route's path is set in `bootstrap/app.go`, where you may change it: -->
로드 밸런서와 가동 시간 모니터는 애플리케이션이 실행 중인지 확인해야 할 때가 많습니다. 애플리케이션은 `/up`에서 상태 확인 요청에 응답하고, 시작이 끝나면 `200`을 반환합니다. 라우트 경로는 `bootstrap/app.go`에서 설정하며 그곳에서 변경할 수 있습니다.

```go
Routes: laravel.Routes{
	Web:      routes.Web,
	API:      routes.API,
	Channels: routes.Channels,
	Health:   "/up",
},
```

<!-- Point your load balancer or monitoring service at this URL. To learn more about how the health route answers, check out the routing guide's section on [the health route](routing.md#the-health-route). -->
로드 밸런서나 모니터링 서비스에서 이 URL을 사용하세요. 응답 방식은 라우팅 가이드의 [the health route](routing.md#the-health-route) 항목을 참고하세요.

<a name="deploying-to-laravel-cloud"></a>
<!-- ## Deploying to Laravel Cloud -->
## Deploying to Laravel Cloud

<!-- When you're ready to put your Laravel Go application in front of real users, [Laravel Cloud](https://laravel.com/cloud) is the best place to run it. Laravel Cloud is a fully managed deployment platform from the team behind Laravel. It deploys your application each time you push to Git and includes: -->
Go용 Laravel 애플리케이션을 실제 사용자에게 제공할 때는 [Laravel Cloud](https://laravel.com/cloud)에서 실행하는 것을 권장합니다. Laravel Cloud는 Laravel 팀이 제공하는 완전 관리형 배포 플랫폼입니다. Git에 푸시할 때마다 애플리케이션을 배포하며 다음 기능을 제공합니다.

<!-- - [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling) that follows your traffic, and [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero) when your application is idle, so you only pay for what you use - [Preview environments](https://laravel.com/cloud/docs/preview-environments) for every pull request - Managed [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) and [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) databases, and [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) caches - [Managed queues](https://laravel.com/cloud/docs/queues) whose workers scale with the jobs waiting - [Object storage](https://laravel.com/cloud/docs/resources/object-storage) for your application's files - Managed [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets) -->
- 트래픽에 따라 자원을 조절하는 [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling)과 유휴 상태에서 자원을 0까지 줄이는 [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero)을 통해 사용한 만큼만 과금
- 풀 리퀘스트마다 제공되는 [Preview environments](https://laravel.com/cloud/docs/preview-environments)
- 관리형 [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) 및 [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) 데이터베이스와 [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) 캐시
- 대기 중인 잡량에 맞춰 워커 수를 조절하는 [Managed queues](https://laravel.com/cloud/docs/queues)
- 애플리케이션 파일을 보관하는 [Object storage](https://laravel.com/cloud/docs/resources/object-storage)
- 관리형 [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets)

<!-- To deploy your application, [get started with Laravel Cloud](https://laravel.com/cloud). -->
애플리케이션을 배포하려면 [get started with Laravel Cloud](https://laravel.com/cloud)를 따르세요.

<a name="next-steps"></a>
<!-- ## Next steps -->
## Next steps

<!-- Now that your application is running, you may be wondering what to learn next. Start with these guides to see how a Laravel application fits together: -->
애플리케이션이 실행되었다면 다음으로 무엇을 공부할지 궁금할 수 있습니다. 다음 가이드에서 Laravel 애플리케이션의 각 부분이 어떻게 연동되는지 살펴보세요.

<!-- - [Development](development.md) - [Configuration](configuration.md) - [Directory structure](structure.md) - [Request lifecycle](lifecycle.md) - [The context](context.md) -->
- [Development](development.md)
- [Configuration](configuration.md)
- [Directory structure](structure.md)
- [Request lifecycle](lifecycle.md)
- [The context](context.md)

<!-- Once you're comfortable with the basics, you're ready to start building. These guides walk you through the pieces most applications use first, from defining routes and validating input to storing data and testing your work: -->
기본 개념을 익혔다면 애플리케이션을 개발할 준비가 되었습니다. 다음 가이드에서는 라우트 정의와 입력 유효성 검증부터 데이터 저장과 테스트까지 대부분의 애플리케이션에서 처음 사용하는 기능을 설명합니다.

<!-- - [Routing](routing.md) - [Validation](validation.md) - [Database](database.md) - [Models](models.md) - [Inertia](inertia.md) - [Testing](testing.md) -->
- [Routing](routing.md)
- [Validation](validation.md)
- [Database](database.md)
- [Models](models.md)
- [Inertia](inertia.md)
- [Testing](testing.md)
