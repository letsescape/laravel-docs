<!-- # Deployment -->
# Deployment

<!--
- [Introduction](#introduction)
- [Building for production](#building-for-production)
- [What goes on the server](#what-goes-on-the-server)
- [Environment configuration](#environment-configuration)
- [Running the server](#running-the-server)
    - [Behind a load balancer](#behind-a-load-balancer)
    - [Health checks](#health-checks)
    - [Limiting connections](#limiting-connections)
- [Running migrations](#running-migrations)
- [Maintenance mode](#maintenance-mode)
- [Queue workers and the scheduler](#queue-workers-and-the-scheduler)
- [Deploying to Laravel Cloud](#deploying-to-laravel-cloud)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Building for production](#building-for-production)
- [What goes on the server](#what-goes-on-the-server)
- [Environment configuration](#environment-configuration)
- [Running the server](#running-the-server)
    - [Behind a load balancer](#behind-a-load-balancer)
    - [Health checks](#health-checks)
    - [Limiting connections](#limiting-connections)
- [Running migrations](#running-migrations)
- [Maintenance mode](#maintenance-mode)
- [Queue workers and the scheduler](#queue-workers-and-the-scheduler)
- [Deploying to Laravel Cloud](#deploying-to-laravel-cloud)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When you're ready to put your application in front of real users, you'll build it for production, give it a production environment, and keep its server, queue workers, and scheduler running. This guide walks through each step. If you'd rather not manage servers at all, skip ahead to [Laravel Cloud](#deploying-to-laravel-cloud), the fastest way to ship and scale a Laravel Go application. -->
애플리케이션을 실제 사용자에게 제공할 준비가 되면 프로덕션용으로 빌드하고, 프로덕션 환경을 구성하고, 서버, 큐 워커, 스케줄러를 계속 실행해야 합니다. 이 가이드에서는 각 단계를 설명합니다. 서버를 전혀 관리하고 싶지 않다면 Laravel Go 애플리케이션을 배포하고 확장하는 가장 빠른 방법인 [Laravel Cloud](#deploying-to-laravel-cloud)로 건너뛰세요.

<a name="building-for-production"></a>
<!-- ## Building for production -->
## Building for production

<!-- Your application compiles to a single binary, with your migrations, seeders, and [views](views.md) built in. Build your frontend assets first, then the binary: -->
애플리케이션은 마이그레이션, 시더, [views](views.md)이 내장된 단일 바이너리로 컴파일됩니다. 먼저 프런트엔드 에셋을 빌드한 다음 바이너리를 빌드하세요:

```shell
npm run build
go build -o app .
```

<!-- `go build` writes the binary to `app` in your application's directory. If your server runs a different operating system or processor than your machine, such as Linux on an x86 server while you work on a Mac, set `GOOS` and `GOARCH` when you build: -->
`go build`는 애플리케이션 디렉터리의 `app`에 바이너리를 생성합니다. Mac에서 작업하지만 서버는 x86 기반 Linux를 사용하는 경우처럼 서버의 운영 체제나 프로세서가 작업 컴퓨터와 다르다면 빌드할 때 `GOOS` 및 `GOARCH`을 설정하세요:

```shell
GOOS=linux GOARCH=amd64 go build -o app .
```

<!-- If you use Inertia's [server-side rendering](inertia.md#server-side-rendering), build with `npm run build:ssr` instead, and set `INERTIA_SSR=true` in your production environment. -->
Inertia의 [server-side rendering](inertia.md#server-side-rendering)을 사용한다면 대신 `npm run build:ssr`로 빌드하고, 프로덕션 환경에서 `INERTIA_SSR=true`를 설정하세요.

<a name="what-goes-on-the-server"></a>
<!-- ## What goes on the server -->
## What goes on the server

<!-- The binary holds your Go code and your views, but your application still reads a few directories while it runs. Put these next to the binary on your server: -->
바이너리에는 Go 코드와 뷰가 포함되어 있지만, 애플리케이션은 실행 중에도 몇몇 디렉터리를 읽습니다. 서버에서 다음 디렉터리를 바이너리와 같은 위치에 두세요:

<!--
- `public/`, which holds the assets that `npm run build` writes to `public/build/`
- `storage/`, which your application writes to, such as for uploads and log files
- `bootstrap/ssr/`, if you use server-side rendering
-->
- `public/`: `npm run build`가 `public/build/`에 생성하는 에셋을 보관하는 디렉터리
- `storage/`: 애플리케이션이 업로드 파일과 로그 파일 등을 쓰는 디렉터리
- `bootstrap/ssr/`: 서버 측 렌더링을 사용하는 경우

<!-- Start the binary from your application's directory, the one that contains `public/` and `storage/`. If your process manager starts it from somewhere else, set [`APP_BASE_PATH`](configuration.md#the-base-path) to your application's directory. -->
`public/` 및 `storage/`이 있는 애플리케이션 디렉터리에서 바이너리를 실행하세요. 프로세스 관리자가 다른 위치에서 바이너리를 실행한다면 [`APP_BASE_PATH`](configuration.md#the-base-path)를 애플리케이션 디렉터리로 설정하세요.

<!--
> [!NOTE]
> A local `storage/` directory belongs to one server, and many hosts erase it on every deploy. In production, keep uploads on an [S3-compatible disk](filesystem.md#s3-compatible-disks) instead.
-->
> [!NOTE]
> 로컬 `storage/` 디렉터리는 한 서버에 속하며, 많은 호스트가 배포할 때마다 이 디렉터리를 삭제합니다. 프로덕션에서는 대신 [S3-compatible disk](filesystem.md#s3-compatible-disks)에 업로드 파일을 보관하세요.

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- Your production environment needs its own settings, either in a `.env` file next to the binary or in your host's environment variables. When both set the same variable, Laravel uses the host's value. At a minimum, set these: -->
프로덕션 환경에는 바이너리 옆의 `.env` 파일이나 호스트의 환경 변수에 별도의 설정이 필요합니다. 양쪽에서 같은 변수를 설정하면 Laravel은 호스트의 값을 사용합니다. 최소한 다음 항목을 설정하세요:

```ini
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:...
APP_URL=https://example.com
DATABASE_URL=postgres://app:secret@db.internal/example
```

<!-- Use a different key in production than on your machine. On [Laravel Cloud](#deploying-to-laravel-cloud), Cloud generates a separate key for each environment. On your own servers, generate one with `./app key:generate --show`. As your application grows, the [configuration guide](configuration.md) shows you how to add settings of your own and read them anywhere in your code. -->
프로덕션에서는 로컬 머신과 다른 키를 사용하세요. [Laravel Cloud](#deploying-to-laravel-cloud)에서는 Cloud가 환경별로 별도의 키를 생성합니다. 자체 서버에서는 `./app key:generate --show` 명령으로 키를 생성하세요. 애플리케이션이 성장함에 따라 자체 설정을 추가하고 코드 어디에서나 읽는 방법은 [configuration guide](configuration.md)에서 확인할 수 있습니다.

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. With debug mode on, a server error's page shows the error's message, and a panic's stack, to anyone who visits it.
-->
> [!WARNING]
> 프로덕션에서는 항상 `APP_DEBUG`를 `false`로 설정하세요. 디버그 모드가 켜져 있으면 서버 오류 페이지를 방문하는 누구에게나 오류 메시지와 패닉의 스택이 표시됩니다.

<a name="running-the-server"></a>
<!-- ## Running the server -->
## Running the server

<!-- Run the binary with no arguments to serve your application: -->
인수 없이 바이너리를 실행하여 애플리케이션을 서비스하세요:

```shell
./app
```

<!-- The server listens on `127.0.0.1:8000` by default, which only your own machine can reach. In a container, or anywhere the server must accept connections from other machines, listen on every interface instead: -->
서버는 기본적으로 `127.0.0.1:8000`에서 수신 대기하며, 이 주소에는 자신의 머신에서만 접근할 수 있습니다. 컨테이너 내부나 서버가 다른 머신의 연결을 받아야 하는 환경에서는 대신 모든 인터페이스에서 수신 대기하세요:

```ini
SERVER_HOST=0.0.0.0
SERVER_PORT=8000
```

<!-- Run the server under a process manager, such as systemd or your container platform, so it starts with the machine and restarts if it stops. To deploy a new version, replace the binary and restart the process. -->
systemd나 컨테이너 플랫폼 같은 프로세스 관리자로 서버를 실행하여 머신이 시작될 때 함께 시작되고, 중지되면 다시 시작되도록 하세요. 새 버전을 배포하려면 바이너리를 교체하고 프로세스를 다시 시작하세요.

<!-- When your process manager stops the old server with `SIGTERM`, Laravel stops accepting new connections and gives the requests in progress up to 20 seconds to finish. To change that limit, set `SERVER_SHUTDOWN_TIMEOUT` to a number of seconds a little below the time your process manager waits before it kills the process. To learn what else happens while the server stops, check out the request lifecycle guide's section on [shutting down](lifecycle.md#shutting-down). -->
프로세스 관리자가 `SIGTERM`로 기존 서버를 중지하면 Laravel은 새 연결을 받지 않고, 진행 중인 요청이 완료될 때까지 최대 20초를 기다립니다. 이 제한을 변경하려면 `SERVER_SHUTDOWN_TIMEOUT`를 프로세스 관리자가 프로세스를 강제 종료하기 전에 기다리는 시간보다 조금 짧은 초 단위 값으로 설정하세요. 서버가 중지되는 동안 그 밖에 어떤 일이 일어나는지 알아보려면 요청 수명 주기 가이드의 [shutting down](lifecycle.md#shutting-down) 섹션을 확인하세요.

<a name="behind-a-load-balancer"></a>
<!-- ### Behind a load balancer -->
### Behind a load balancer

<!-- Most production servers sit behind a load balancer that handles HTTPS. Tell Laravel to trust the load balancer in `bootstrap/app.go`, so `r.IP()` returns the visitor's address and the URLs your application generates start with `https://`: -->
대부분의 프로덕션 서버는 HTTPS를 처리하는 로드 밸런서 뒤에 배치됩니다. `bootstrap/app.go`에서 Laravel이 로드 밸런서를 신뢰하도록 설정하면 `r.IP()`이 방문자의 주소를 반환하고 애플리케이션이 생성하는 URL이 `https://`로 시작합니다:

```go
// bootstrap/app.go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Proxies = []string{"10.0.0.0/8"}
},
```

<!-- Not sure what to put in that list? The [trusting proxies](middleware.md#trusting-proxies) section of the middleware guide explains which addresses to list, and when it's safe to trust every proxy instead. -->
이 목록에 무엇을 넣어야 할지 모르겠나요? 미들웨어 가이드의 [trusting proxies](middleware.md#trusting-proxies) 섹션에서는 어떤 주소를 나열해야 하는지, 그리고 그 대신 모든 프록시를 신뢰해도 안전한 경우는 언제인지 설명합니다.

<a name="health-checks"></a>
<!-- ### Health checks -->
### Health checks

<!-- Load balancers and uptime monitors often need a way to tell whether your application is running. Your application answers at `/up`, which responds with a `200` once your application has started. Point your load balancer's health check at this URL. If `/up` clashes with one of your routes, or your load balancer expects another path, the [routing guide](routing.md#the-health-route) shows you how to change it. -->
로드 밸런서와 가동 시간 모니터에는 애플리케이션이 실행 중인지 확인할 방법이 필요한 경우가 많습니다. 애플리케이션은 `/up`에서 응답하며, 시작된 후에는 `200`을 반환합니다. 로드 밸런서의 상태 확인이 이 URL을 가리키도록 설정하세요. `/up`이 라우트 중 하나와 충돌하거나 로드 밸런서가 다른 경로를 요구하는 경우, [routing guide](routing.md#the-health-route)에서 변경 방법을 확인할 수 있습니다.

<a name="limiting-connections"></a>
<!-- ### Limiting connections -->
### Limiting connections

<!-- By default, Laravel accepts up to 8,192 concurrent TCP connections (including idle keep-alive connections and open [event streams](responses.md#event-streams)) so a sudden traffic spike or flood of slow clients can't exhaust your server's memory. Once the server reaches that limit, new connections wait until an open one closes. -->
기본적으로 Laravel은 최대 8,192개의 동시 TCP 연결(유휴 keep-alive 연결 및 열려 있는 [event streams](responses.md#event-streams) 포함)을 허용하므로 갑작스러운 트래픽 급증이나 느린 클라이언트의 대량 유입으로 서버 메모리가 고갈되지 않습니다. 서버가 이 한도에 도달하면 새 연결은 열려 있는 연결 하나가 닫힐 때까지 대기합니다.

<!-- Adjust the limit with `SERVER_MAX_CONNECTIONS`: -->
`SERVER_MAX_CONNECTIONS`으로 한도를 조정하세요:

```ini
SERVER_MAX_CONNECTIONS=2048
```

<!-- Lower the limit on memory-constrained servers, such as a 512 MB container, or raise it if your application holds thousands of long-lived connections open at once. Set `SERVER_MAX_CONNECTIONS=0` to disable the limit. -->
512 MB 컨테이너와 같이 메모리가 제한된 서버에서는 한도를 낮추고, 애플리케이션이 수천 개의 장기 연결을 동시에 열어 두는 경우에는 한도를 높이세요. 한도를 비활성화하려면 `SERVER_MAX_CONNECTIONS=0`을 설정하세요.

<a name="running-migrations"></a>
<!-- ## Running migrations -->
## Running migrations

<!-- Run your [migrations](migrations.md) as part of each deploy, before the new version starts serving requests. In production, `migrate` asks you to confirm before it runs, so pass `--force` in a deploy script: -->
배포할 때마다 새 버전이 요청 처리를 시작하기 전에 [migrations](migrations.md)을 실행하세요. 프로덕션에서는 `migrate`이 실행 전에 확인을 요청하므로 배포 스크립트에서 `--force`를 전달하세요:

```shell
./app migrate --force
```

<!-- If you deploy to several servers, run `migrate` from only one of them. On [Laravel Cloud](#deploying-to-laravel-cloud), you don't need to arrange this yourself: put `./app migrate --force` in your deploy commands, and Cloud runs them once for each deploy, however many instances you have. -->
여러 서버에 배포하는 경우 그중 한 서버에서만 `migrate`을 실행하세요. [Laravel Cloud](#deploying-to-laravel-cloud)에서는 이를 직접 조율할 필요가 없습니다. 배포 명령에 `./app migrate --force`을 넣으면 인스턴스 수에 관계없이 Cloud가 배포마다 해당 명령을 한 번씩 실행합니다.

<a name="maintenance-mode"></a>
<!-- ## Maintenance mode -->
## Maintenance mode

<!-- Some deploys can't run while visitors use your application, such as a migration that rewrites a large table. While your application is in maintenance mode, every request gets a `503 Service Unavailable` page, and your handlers don't run. To put your application into maintenance mode, run `down`: -->
큰 테이블을 다시 쓰는 마이그레이션과 같은 일부 배포 작업은 방문자가 애플리케이션을 사용하는 동안 실행할 수 없습니다. 애플리케이션이 유지보수 모드에 있는 동안에는 모든 요청에 `503 Service Unavailable` 페이지가 반환되며, 핸들러는 실행되지 않습니다. 애플리케이션을 유지보수 모드로 전환하려면 `down`을 실행하세요:

```shell
./app down
```

<!-- The `down` command writes the file `storage/framework/down`, and every server that shares the `storage` directory answers with the `503` until you run `up`: -->
`down` 명령은 `storage/framework/down` 파일을 작성하며, `storage` 디렉터리를 공유하는 모든 서버는 `up`을 실행할 때까지 `503`으로 응답합니다:

```shell
./app up
```

<!-- Your [health route](routing.md#the-health-route) keeps answering while your application is down, so your load balancer doesn't take the server out of service. -->
애플리케이션이 중단된 동안에도 [health route](routing.md#the-health-route)는 계속 응답하므로 로드 밸런서가 해당 서버를 서비스에서 제외하지 않습니다.

<!-- You may tell browsers and crawlers when to try again. `--retry` sets the response's `Retry-After` header, and `--refresh` asks the browser to reload the page after that many seconds: -->
브라우저와 크롤러에 언제 다시 시도해야 하는지 알릴 수 있습니다. `--retry`는 응답의 `Retry-After` 헤더를 설정하고, `--refresh`는 지정된 초가 지난 후 페이지를 새로고침하도록 브라우저에 요청합니다:

```shell
./app down --retry=60 --refresh=15
```

<a name="bypassing-maintenance-mode"></a>
<!-- ### Bypassing maintenance mode -->
### Bypassing maintenance mode

<!-- While your application is down, you'll often want to check the new version yourself before your visitors see it. Give `down` a secret, or let it generate one with `--with-secret`: -->
애플리케이션이 중단된 동안 방문자에게 새 버전을 공개하기 전에 직접 확인하고 싶을 때가 많습니다. `down`에 비밀 값을 지정하거나 `--with-secret`을 사용하여 생성하도록 하세요:

```shell
./app down --secret="1630542a-246b-4b66-afa1-dd72a4c43515"
```

<!-- Visit the secret's path, such as `https://example.com/1630542a-246b-4b66-afa1-dd72a4c43515`, and Laravel sets a cookie that lets your browser through for 12 hours, then redirects you to the home page. `down` prints the path for you. -->
`https://example.com/1630542a-246b-4b66-afa1-dd72a4c43515`와 같은 비밀 값의 경로에 방문하면 Laravel은 12시간 동안 브라우저의 접근을 허용하는 쿠키를 설정한 다음 홈페이지로 리디렉션합니다. `down`는 해당 경로를 출력합니다.

<!-- Some routes should keep working while your application is down, such as a payment provider's webhooks. List their paths in `PreventRequestsDuringMaintenance`'s `Except` field in `bootstrap/app.go`, where `*` stands for any text: -->
결제 서비스 제공업체의 웹훅과 같은 일부 라우트는 애플리케이션이 중단된 동안에도 계속 작동해야 합니다. `bootstrap/app.go`에 있는 `PreventRequestsDuringMaintenance`의 `Except` 필드에 해당 경로를 나열하세요. 여기서 `*`는 임의의 텍스트를 나타냅니다:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.PreventRequestsDuringMaintenance{Except: []string{"webhooks/*"}})
},
```

<a name="the-maintenance-page"></a>
<!-- ### The maintenance page -->
### The maintenance page

<!-- By default, visitors see your application's [error page](errors.md) for a `503`. To show a page of your own, pass a [view](views.md) to `--render`. Laravel renders the view when you run `down`, so the page still works while your application's database is unavailable. The view receives the `--retry` value as `.RetryAfter`: -->
기본적으로 방문자에게는 `503`에 대한 애플리케이션의 [error page](errors.md)가 표시됩니다. 직접 만든 페이지를 표시하려면 `--render`에 [view](views.md)를 전달하세요. Laravel은 `down`을 실행할 때 뷰를 렌더링하므로 애플리케이션의 데이터베이스를 사용할 수 없는 동안에도 페이지는 계속 작동합니다. 뷰는 `--retry` 값을 `.RetryAfter`로 받습니다:

```shell
./app down --render=maintenance --retry=60
```

<!-- If you'd rather send every visitor to one page, such as a status page, use `--redirect` with its path. The page you redirect to is down too, so it answers with the maintenance page. To show the page itself, list its path in `PreventRequestsDuringMaintenance`'s `Except` field, as in `Except: []string{"status"}`. To answer with another status than `503`, pass `--status`: -->
상태 페이지와 같은 하나의 페이지로 모든 방문자를 보내려면 해당 경로와 함께 `--redirect`를 사용하세요. 리디렉션 대상 페이지도 중단된 상태이므로 유지보수 페이지로 응답합니다. 해당 페이지 자체를 표시하려면 `Except: []string{"status"}`처럼 `PreventRequestsDuringMaintenance`의 `Except` 필드에 해당 경로를 나열하세요. `503` 이외의 상태로 응답하려면 `--status`를 전달하세요:

```shell
./app down --redirect=/status
```

<!-- To check whether your application is down from your own code, such as a [scheduled task](scheduling.md) that should wait until the deploy is done, call `laravel.IsDownForMaintenance` with the task's `ctx`. -->
배포가 완료될 때까지 기다려야 하는 [scheduled task](scheduling.md) 등 자체 코드에서 애플리케이션이 중단된 상태인지 확인하려면 작업의 `ctx`와 함께 `laravel.IsDownForMaintenance`를 호출하세요.

<a name="queue-workers-and-the-scheduler"></a>
<!-- ## Queue workers and the scheduler -->
## Queue workers and the scheduler

<!-- If your application dispatches [queued jobs](queues.md), run at least one queue worker under your process manager, next to the server: -->
애플리케이션이 [queued jobs](queues.md)를 디스패치한다면 프로세스 관리자 아래에서 서버와 함께 하나 이상의 큐 워커를 실행하세요:

```shell
./app queue:work
```

<!-- A worker runs the code it was built with, so restart your workers on every deploy, as you restart the server. Run `./app queue:restart` after you replace the binary. Every worker finishes the jobs it's running and exits, and your process manager starts each worker again with the new binary. To learn more, check out the queues guide's section on [running workers in production](queues.md#running-workers-in-production). -->
워커는 빌드 당시의 코드를 실행하므로 배포할 때마다 서버를 재시작하듯 워커도 재시작하세요. 바이너리를 교체한 후 `./app queue:restart`를 실행하세요. 각 워커는 실행 중인 작업을 마치고 종료되며, 프로세스 관리자가 새 바이너리로 각 워커를 다시 시작합니다. 자세한 내용은 큐 가이드의 [running workers in production](queues.md#running-workers-in-production) 섹션을 참고하세요.

<!-- If your application has [scheduled tasks](scheduling.md), add one cron entry that runs the scheduler every minute: -->
애플리케이션에 [scheduled tasks](scheduling.md)가 있다면 매분 스케줄러를 실행하는 cron 항목 하나를 추가하세요:

```cron
* * * * * cd /path/to/app && ./app schedule:run >> /dev/null 2>&1
```

<a name="deploying-to-laravel-cloud"></a>
<!-- ## Deploying to Laravel Cloud -->
## Deploying to Laravel Cloud

<!-- [Laravel Cloud](https://laravel.com/cloud) is a fully managed platform from the team behind Laravel, and it's the best way to ship and scale your Laravel Go application. Push to Git, and Cloud builds your application, runs your migrations, and rolls out the new version with no downtime. -->
[Laravel Cloud](https://laravel.com/cloud)는 Laravel을 만든 팀이 제공하는 완전 관리형 플랫폼으로, Laravel Go 애플리케이션을 배포하고 확장하는 가장 좋은 방법입니다. Git에 푸시하면 Cloud가 애플리케이션을 빌드하고, 마이그레이션을 실행하고, 다운타임 없이 새 버전을 배포합니다.

<!-- Cloud takes care of the parts of production that are hardest to get right: -->
Cloud는 프로덕션 환경에서 제대로 처리하기 가장 어려운 부분들을 담당합니다:

<!--
- [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling) that follows your traffic, and [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero) when your application is idle, so you only pay for what you use
- [Preview environments](https://laravel.com/cloud/docs/preview-environments) for every pull request
- Managed [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) and [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) databases, and [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) caches
- [Managed queues](https://laravel.com/cloud/docs/queues) whose workers scale with the jobs waiting
- A built-in [scheduler](https://laravel.com/cloud/docs/scheduled-tasks) that runs your scheduled tasks, waking your application on time even when it has scaled to zero
- [Object storage](https://laravel.com/cloud/docs/resources/object-storage) for your application's files
- Managed [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets)
- HTTPS, a global [edge network](https://laravel.com/cloud/docs/network), [logs](https://laravel.com/cloud/docs/logs), and [metrics](https://laravel.com/cloud/docs/metrics/overview), with nothing to configure
-->
- 트래픽에 맞춰 작동하는 [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling)와 애플리케이션이 유휴 상태일 때 작동하는 [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero)로 사용한 만큼만 요금 지불
- 모든 풀 리퀘스트를 위한 [Preview environments](https://laravel.com/cloud/docs/preview-environments)
- 관리형 [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) 및 [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) 데이터베이스와 [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) 캐시
- 대기 중인 작업에 맞춰 워커가 확장되는 [Managed queues](https://laravel.com/cloud/docs/queues)
- 예약된 작업을 실행하며, 애플리케이션이 0으로 축소된 상태에서도 제시간에 애플리케이션을 깨우는 내장 [scheduler](https://laravel.com/cloud/docs/scheduled-tasks)
- 애플리케이션 파일을 위한 [Object storage](https://laravel.com/cloud/docs/resources/object-storage)
- 관리형 [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets)
- 별도의 설정이 필요 없는 HTTPS, 글로벌 [edge network](https://laravel.com/cloud/docs/network), [logs](https://laravel.com/cloud/docs/logs), [metrics](https://laravel.com/cloud/docs/metrics/overview)

<!-- You don't need to configure Laravel for Cloud. When your application starts there, it listens on the address and port that Cloud gives it, so you don't set `SERVER_HOST` or `SERVER_PORT`, and it [trusts Cloud's proxies](middleware.md#trusting-proxies). Cloud also generates a separate `APP_KEY` for each environment. When you create your Cloud environment, add your frontend and Go builds to its build commands and your migrations to its deploy commands: -->
Cloud를 위해 Laravel을 구성할 필요는 없습니다. 애플리케이션이 Cloud에서 시작되면 Cloud가 제공하는 주소와 포트에서 수신 대기하므로 `SERVER_HOST` 또는 `SERVER_PORT`을 설정하지 않아도 되며, [trusts Cloud's proxies](middleware.md#trusting-proxies). Cloud는 각 환경에 별도의 `APP_KEY`도 생성합니다. Cloud 환경을 생성할 때 빌드 명령에 프런트엔드 및 Go 빌드를 추가하고 배포 명령에 마이그레이션을 추가하세요:

```shell
# Build commands
npm ci && npm run build
go build -o app .

# Deploy commands
./app migrate --force
```

<!-- Cloud runs your binary to serve your application. For queued jobs, set `QUEUE_CONNECTION=cloud` to use Cloud's [managed queues](queues.md#laravel-cloud). -->
Cloud는 바이너리를 실행하여 애플리케이션을 제공합니다. 대기열에 추가된 작업에는 `QUEUE_CONNECTION=cloud`을 설정하여 Cloud의 [managed queues](queues.md#laravel-cloud)을 사용하세요.

<!-- Cloud runs your [scheduled tasks](scheduling.md) too, with no cron entry to manage. Enable the **Scheduler** toggle on your environment's App cluster, as Cloud's [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks) shows, and Cloud runs `schedule:run` every minute. When your environment runs several instances, mark tasks that should run only once with [`OnOneRunner`](scheduling.md#running-on-one-runner), and set `CACHE_STORE` to a store every instance shares, such as `database`. -->
Cloud는 [scheduled tasks](scheduling.md)도 실행하므로 관리할 cron 항목이 없습니다. Cloud의 [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks)에 나온 대로 환경의 App 클러스터에서 **Scheduler** 토글을 활성화하면 Cloud가 매분 `schedule:run`을 실행합니다. 환경에서 여러 인스턴스를 실행하는 경우 한 번만 실행해야 하는 작업에 [`OnOneRunner`](scheduling.md#running-on-one-runner)을 지정하고, `CACHE_STORE`를 `database`와 같이 모든 인스턴스가 공유하는 저장소로 설정하세요.

<!-- To deploy your first application, [get started with Laravel Cloud](https://laravel.com/cloud). -->
첫 번째 애플리케이션을 배포하려면 [get started with Laravel Cloud](https://laravel.com/cloud).
