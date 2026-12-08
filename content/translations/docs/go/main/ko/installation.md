<!-- # Installation -->
# Installation

- [Meet Laravel](#meet-laravel)
- [Creating an application](#creating-an-application)
    - [Databases and migrations](#databases-and-migrations)
    - [Running the application](#running-the-application)
- [Running in production](#running-in-production)
    - [Health checks](#health-checks)
- [Deploying to Laravel Cloud](#deploying-to-laravel-cloud)
- [Next steps](#next-steps)

<a name="meet-laravel"></a>
<!-- ## Meet Laravel -->
## Meet Laravel

<!-- Laravel for Go is a full-stack web application framework. It includes the routing, middleware, sessions, database tools, queues, and testing helpers that every web application needs, so you can spend your time on what your application does. -->
Go용 Laravel은 풀스택 웹 애플리케이션 프레임워크입니다. 웹 애플리케이션에 필요한 라우팅, 미들웨어, 세션, 데이터베이스 도구, 큐, 테스트 도우미를 제공하므로 애플리케이션의 기능 개발에 집중할 수 있습니다.

<!-- Laravel is built on Go's `net/http` package. Your application is an `http.Handler`, and each request embeds the standard `*http.Request`. A request is also a `context.Context`, which carries your application to every function you pass it to. You may use the handlers and middleware that other Go libraries provide, too, through [two small adapters](middleware.md#standard-middleware). -->
Laravel은 Go의 `net/http` 패키지를 기반으로 합니다. 애플리케이션은 `http.Handler`이며 각 요청은 표준 `*http.Request`를 임베드합니다. 요청 자체가 `context.Context`이기도 하므로 요청을 전달받은 모든 함수에서 애플리케이션에 접근할 수 있습니다. [two small adapters](middleware.md#standard-middleware)를 사용하면 다른 Go 라이브러리의 핸들러와 미들웨어도 사용할 수 있습니다.

<a name="creating-an-application"></a>
<!-- ## Creating an application -->
## Creating an application

<!-- Before you create your first Laravel application, install Go 1.27 or later, Node.js 22.18 or later, and PostgreSQL on your machine. You may download Go from the [Go website](https://go.dev/dl/), and the LTS release of Node.js from the [Node.js website](https://nodejs.org/en/download). -->
첫 Laravel 애플리케이션을 만들기 전에 컴퓨터에 Go 1.27 이상, Node.js 22.18 이상, PostgreSQL을 설치하세요. Go는 [Go website](https://go.dev/dl/)에서, Node.js의 LTS 릴리스는 [Node.js website](https://nodejs.org/en/download)에서 내려받을 수 있습니다.

<!-- New applications start from the [`laravel/go`](https://github.com/laravel/go) repository. Your new application comes set up with [Inertia](inertia.md), React, TypeScript, Tailwind, and [Vite Plus](https://viteplus.dev/). It also has a welcome page, an API route, a few tests, and migrations that create the tables for your users, feature flags, and queued jobs. -->
새 애플리케이션은 [`laravel/go`](https://github.com/laravel/go) 저장소에서 시작합니다. [Inertia](inertia.md), React, TypeScript, Tailwind, [Vite Plus](https://viteplus.dev/)가 설정되어 있습니다. 시작 페이지와 API 라우트, 몇 가지 테스트, 사용자·기능 플래그·대기 중인 작업 테이블을 만드는 마이그레이션도 포함합니다.

> [!NOTE]
> Go용 Laravel의 태그 릴리스가 나오기 전까지 새 애플리케이션은 `go.mod`의 `replace` 줄을 통해 로컬 프레임워크 복사본을 참조해 빌드합니다. [workspace setup](https://github.com/laravel/omega-workspace#setup)를 따라 두 저장소를 같은 상위 디렉터리에 복제하고 `go/` 디렉터리에서 작업하세요.

<!-- From your application's directory, generate an encryption key: -->
애플리케이션 디렉터리에서 암호화 키를 생성하세요.

```shell
go run . key:generate
```

<!-- The `key:generate` command creates your `.env` file from `.env.example` and sets `APP_KEY` in it. This key encrypts your cookies and sessions, so keep it secret. To change it later, follow the [key rotation guide](encryption.md#rotating-your-encryption-key). -->
`key:generate` 명령은 `.env.example`로부터 `.env` 파일을 만들고 여기에 `APP_KEY` 값을 설정합니다. 이 키는 쿠키와 세션을 암호화하므로 안전하게 보관하세요. 나중에 변경하려면 [key rotation guide](encryption.md#rotating-your-encryption-key)를 따르세요.

<!-- Your `.env` file holds the settings that change between your machine and your servers, such as your database's address and your API keys. Since it holds your secrets, don't commit it to source control. The [configuration guide](configuration.md) covers `.env` and the settings Laravel reads from it. -->
`.env` 파일에는 데이터베이스 주소와 API 키처럼 로컬 컴퓨터와 서버에서 달라지는 설정이 들어 있습니다. 비밀 정보가 있으므로 버전 관리 저장소에 커밋하지 마세요. [configuration guide](configuration.md)에서는 `.env`와 Laravel이 이 파일에서 읽는 설정을 설명합니다.

> [!NOTE]
> 프로젝트의 이름과 관계없이 애플리케이션의 Go 모듈 이름은 항상 `app`이므로 import 경로는 `app/`로 시작합니다. 모듈 이름을 바꾸려면 `go.mod`의 `module` 줄과 `app/`로 시작하는 모든 import 경로를 수정하세요.

<a name="databases-and-migrations"></a>
<!-- ### Databases and migrations -->
### Databases and migrations

<!-- Your application stores its users, queued jobs, and other data in a database, so set one up before you start the application. By default, your application uses a PostgreSQL database named `laravel` on your machine. Your `.env` file holds the database's URL: -->
애플리케이션은 사용자, 대기 중인 작업 등 데이터를 데이터베이스에 저장하므로 시작 전에 데이터베이스를 준비하세요. 기본적으로 애플리케이션은 로컬에서 `laravel`이라는 PostgreSQL 데이터베이스를 사용합니다. 데이터베이스 URL은 `.env` 파일에 있습니다.

```ini
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- You may change the URL to match your PostgreSQL server. Then run your [migrations](migrations.md) to create the `users`, `features`, and `jobs` tables: -->
PostgreSQL 서버에 맞춰 URL을 바꿀 수 있습니다. 그런 다음 [migrations](migrations.md)를 실행해 `users`, `features`, `jobs` 테이블을 만드세요.

```shell
go run . migrate
```

<!-- If the `laravel` database doesn't exist yet, `migrate` offers to create it. To use MySQL, MariaDB, or SQLite instead, check out the database guide's section on [configuration](database.md#configuration). -->
`laravel` 데이터베이스가 아직 없으면 `migrate` 명령이 데이터베이스를 만들지 묻습니다. MySQL, MariaDB 또는 SQLite를 사용하려면 데이터베이스 가이드의 [configuration](database.md#configuration) 항목을 참고하세요.

<a name="running-the-application"></a>
<!-- ### Running the application -->
### Running the application

<!-- Next, install your frontend dependencies with npm, and start everything your application needs while you work on it with `npm run dev`: -->
이제 npm으로 프런트엔드 의존성을 설치하고 `npm run dev`로 개발에 필요한 모든 프로세스를 시작하세요.

```shell
npm install
npm run dev
```

<!-- Once the application starts, visit `http://127.0.0.1:8000` in your browser to see its welcome page. `npm run dev` runs four processes side by side: your application's server, a [queue worker](queues.md#running-the-worker), the [scheduler](scheduling.md#running-the-scheduler-locally), and Vite. When you change a `.go` file or your `.env` file, the first three restart. While Vite runs, your edits to the files in `resources/js` appear in the browser right away, and the page reloads when you save a [view](views.md#reloading-and-deploying-views). -->
애플리케이션이 시작되면 브라우저에서 `http://127.0.0.1:8000`을 열어 시작 페이지를 확인하세요. `npm run dev`는 애플리케이션 서버, [queue worker](queues.md#running-the-worker), [scheduler](scheduling.md#running-the-scheduler-locally), Vite를 함께 실행합니다. `.go` 파일이나 `.env` 파일을 수정하면 앞의 세 프로세스가 다시 시작됩니다. Vite가 실행되는 동안 `resources/js`의 파일을 수정하면 브라우저에 바로 반영되고, [view](views.md#reloading-and-deploying-views)를 저장하면 페이지가 새로 고쳐집니다.

<!-- Sometimes you only need the server, such as when you're working on an API. Run `go run .` to start it without Vite, and your pages load the assets from your last `npm run build`. With no command name, `go run .` runs the `serve` command. To listen on another address or port, name the command and pass `--host` or `--port`: -->
API를 개발할 때처럼 서버만 필요한 경우도 있습니다. `go run .`을 실행하면 Vite 없이 시작하며 페이지는 마지막 `npm run build`로 빌드한 에셋을 불러옵니다. 명령 이름 없이 `go run .`을 실행하면 `serve` 명령이 실행됩니다. 다른 주소나 포트에서 요청을 받으려면 명령 이름을 명시하고 `--host` 또는 `--port`를 전달하세요.

```shell
go run . serve --port 8080
```

<!-- To see your application's other commands, such as `route:list`, which [lists your routes](routing.md#listing-your-routes), and `make:migration`, run `go run . list`. Your tests run with Go's own test runner, as the [testing guide](testing.md) describes: -->
라우트 목록을 보여 주는 `route:list`([lists your routes](routing.md#listing-your-routes) 참조)와 `make:migration` 등 애플리케이션의 다른 명령을 확인하려면 `go run . list`를 실행하세요. 테스트는 [testing guide](testing.md)의 설명처럼 Go 자체 테스트 러너에서 실행합니다.

```shell
go test ./...
```

<a name="running-in-production"></a>
<!-- ## Running in production -->
## Running in production

<!-- When you're ready to see how your application runs in production, stop `npm run dev`, build your frontend assets, and build your application into one binary. Then run your migrations with the binary, and start it: -->
운영 환경에서 애플리케이션이 어떻게 동작하는지 확인하려면 `npm run dev`를 중지하고 프런트엔드 에셋을 빌드한 다음 애플리케이션을 단일 실행 파일로 빌드하세요. 그런 다음 이 파일로 마이그레이션을 실행하고 애플리케이션을 시작하세요.

```shell
npm run build
go build -o app .
./app migrate --force
./app
```

<!-- The binary holds your code and your [views](views.md). Your `.env` file and the `public` and `storage` directories stay on disk beside it, and `npm run build` writes your assets to `public/build`. -->
실행 파일에는 코드와 [views](views.md)가 들어 있습니다. `.env` 파일과 `public` 및 `storage` 디렉터리는 실행 파일과 나란히 디스크에 남고, `npm run build`는 에셋을 `public/build`에 기록합니다.

<!-- If you use Inertia [server-side rendering](inertia.md#server-side-rendering), set `INERTIA_SSR=true` and build with `npm run build:ssr` instead. Then run `node bootstrap/ssr/app.js` alongside your application. -->
Inertia의 [server-side rendering](inertia.md#server-side-rendering)을 사용한다면 `INERTIA_SSR=true`로 설정하고 `npm run build:ssr`로 빌드하세요. 그런 다음 애플리케이션과 함께 `node bootstrap/ssr/app.js`를 실행하세요.

<!-- When you're ready to put your application on a server, the [deployment guide](deployment.md) walks you through building, configuring, and running it in production, along with its queue workers and scheduler. -->
애플리케이션을 서버에 배포할 때는 [deployment guide](deployment.md)를 참고하세요. 운영 환경에서 애플리케이션을 빌드하고 설정한 뒤 큐 워커 및 스케줄러와 함께 실행하는 방법을 설명합니다.

> [!WARNING]
> 배포하기 전에 `APP_ENV`가 `production`이고 `APP_DEBUG`가 `false`인지 확인하세요. 디버그 모드에서는 누구나 서버 오류 페이지에서 오류 메시지와 패닉의 스택을 볼 수 있습니다.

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

<!-- Point your load balancer or monitoring service at this URL. To learn more, check out the routing guide's section on [the health route](routing.md#the-health-route). -->
로드 밸런서나 모니터링 서비스에서 이 URL을 사용하세요. 자세한 내용은 라우팅 가이드의 [the health route](routing.md#the-health-route) 항목을 참고하세요.

<a name="deploying-to-laravel-cloud"></a>
<!-- ## Deploying to Laravel Cloud -->
## Deploying to Laravel Cloud

<!-- When you're ready to put your Laravel Go application in front of real users, [Laravel Cloud](https://laravel.com/cloud) is the best place to run it. Laravel Cloud is a fully managed deployment platform from the team behind Laravel. It deploys your application each time you push to Git and includes: -->
Go용 Laravel 애플리케이션을 실제 사용자에게 제공할 때는 [Laravel Cloud](https://laravel.com/cloud)에서 실행하는 것을 권장합니다. Laravel Cloud는 Laravel 팀이 제공하는 완전 관리형 배포 플랫폼입니다. Git에 푸시할 때마다 애플리케이션을 배포하며 다음 기능을 제공합니다.

<!-- - [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling) that follows your traffic, and [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero) when your application is idle, so you only pay for what you use - [Preview environments](https://laravel.com/cloud/docs/preview-environments) for every pull request - Managed [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) and [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) databases, and [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) caches - [Managed queues](https://laravel.com/cloud/docs/queues) whose workers scale with the jobs waiting - [Object storage](https://laravel.com/cloud/docs/resources/object-storage) for your application's files - Managed [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets) -->
- 트래픽에 따라 자원을 조절하는 [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling)과 유휴 상태에서 자원을 0까지 줄이는 [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero)을 통해 사용한 만큼만 과금
- 풀 리퀘스트마다 제공되는 [Preview environments](https://laravel.com/cloud/docs/preview-environments)
- 관리형 [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) 및 [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) 데이터베이스와 [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) 캐시
- 대기 중인 작업량에 맞춰 워커 수를 조절하는 [Managed queues](https://laravel.com/cloud/docs/queues)
- 애플리케이션 파일을 보관하는 [Object storage](https://laravel.com/cloud/docs/resources/object-storage)
- 관리형 [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets)

<!-- On Cloud, your application listens on the address and port that Cloud gives it and trusts Cloud's proxies, so you have nothing to configure. The deployment guide's section on [Laravel Cloud](deployment.md#deploying-to-laravel-cloud) lists the build and deploy commands to give your environment. To deploy your application, [get started with Laravel Cloud](https://laravel.com/cloud). -->
Cloud에서는 애플리케이션이 Cloud가 지정한 주소와 포트에서 요청을 받고 Cloud 프록시를 신뢰하므로 따로 설정할 사항이 없습니다. 배포 가이드의 [Laravel Cloud](deployment.md#deploying-to-laravel-cloud) 항목에서 환경에 지정할 빌드 및 배포 명령을 확인할 수 있습니다. 애플리케이션을 배포하려면 [get started with Laravel Cloud](https://laravel.com/cloud)를 따르세요.

<a name="next-steps"></a>
<!-- ## Next steps -->
## Next steps

<!-- Now that your application is running, you may be wondering what to learn next. Start with these guides to see how a Laravel application fits together: -->
애플리케이션이 실행되었다면 다음으로 무엇을 공부할지 궁금할 수 있습니다. 다음 가이드에서 Laravel 애플리케이션의 각 부분이 어떻게 연동되는지 살펴보세요.

<!-- - [Configuration](configuration.md) - [Directory structure](structure.md) - [Request lifecycle](lifecycle.md) - [The context](context.md) -->
- [Configuration](configuration.md)
- [Directory structure](structure.md)
- [Request lifecycle](lifecycle.md)
- [The context](context.md)

<!-- Once you're comfortable with the basics, you're ready to start building. These guides walk you through the pieces most applications use first, from defining routes and validating input to storing data and testing your work: -->
기본 개념을 익혔다면 애플리케이션을 개발할 준비가 되었습니다. 다음 가이드에서는 라우트 정의와 입력 유효성 검사부터 데이터 저장과 테스트까지 대부분의 애플리케이션에서 처음 사용하는 기능을 설명합니다.

<!-- - [Routing](routing.md) - [Validation](validation.md) - [Database](database.md) - [Models](models.md) - [Inertia](inertia.md) - [Testing](testing.md) -->
- [Routing](routing.md)
- [Validation](validation.md)
- [Database](database.md)
- [Models](models.md)
- [Inertia](inertia.md)
- [Testing](testing.md)
