<!-- # Deployment -->
# Deployment

- [Introduction](#introduction)
- [Building for production](#building-for-production)
- [What goes on the server](#what-goes-on-the-server)
- [Environment configuration](#environment-configuration)
- [Running the server](#running-the-server)
    - [Stopping gracefully](#stopping-gracefully)
    - [Behind a load balancer](#behind-a-load-balancer)
    - [Health checks](#health-checks)
    - [Limiting connections](#limiting-connections)
- [Running migrations](#running-migrations)
- [Queue workers and the scheduler](#queue-workers-and-the-scheduler)
- [Deploying to Laravel Cloud](#deploying-to-laravel-cloud)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When you're ready to put your application in front of real users, you'll build it for production, give it a production environment, and keep its server, queue workers, and scheduler running. This guide walks through each step. If you'd rather not manage servers at all, skip ahead to [Laravel Cloud](#deploying-to-laravel-cloud), the fastest way to ship and scale a Laravel Go application. -->
실제 사용자에게 애플리케이션을 제공할 준비가 되면 프로덕션용으로 빌드하고 운영 환경을 설정한 다음 서버, 큐 워커, 스케줄러를 계속 실행해야 합니다. 이 안내는 각 단계를 설명합니다. 서버를 직접 관리하고 싶지 않다면 Laravel Go 애플리케이션을 가장 빠르게 출시하고 확장할 수 있는 [Laravel Cloud](#deploying-to-laravel-cloud)로 이동하세요.

<a name="building-for-production"></a>
<!-- ## Building for production -->
## Building for production

<!-- Your application compiles to a single binary, with your migrations, seeders, and [views](views.md) built in. Build your frontend assets first, then the binary: -->
애플리케이션은 마이그레이션, 시더, [views](views.md)를 포함한 단일 바이너리로 컴파일됩니다. 프런트엔드 자산을 먼저 빌드한 뒤 바이너리를 빌드하세요.

```shell
npm run build
go build -o app .
```

<!-- `go build` writes the binary to `app` in your application's directory. If your server runs a different operating system or processor than your machine, such as Linux on an x86 server while you work on a Mac, set `GOOS` and `GOARCH` when you build: -->
`go build`는 애플리케이션 디렉터리의 `app`에 바이너리를 생성합니다. Mac에서 개발하고 x86 Linux 서버에 배포하는 경우처럼 서버와 개발 머신의 운영체제나 프로세서가 다르면 빌드할 때 `GOOS`와 `GOARCH`를 설정하세요.

```shell
GOOS=linux GOARCH=amd64 go build -o app .
```

<!-- If you use Inertia's [server-side rendering](inertia.md#server-side-rendering), build with `npm run build:ssr` instead, and set `INERTIA_SSR=true` in your production environment. -->
Inertia의 [server-side rendering](inertia.md#server-side-rendering)을 사용한다면 `npm run build:ssr`로 빌드하고 운영 환경에 `INERTIA_SSR=true`를 설정하세요.

<a name="what-goes-on-the-server"></a>
<!-- ## What goes on the server -->
## What goes on the server

<!-- The binary holds your Go code, your views, and your [translations](localization.md), but your application still reads a few directories while it runs. Put these next to the binary on your server: -->
바이너리에는 Go 코드, 뷰, [translations](localization.md)가 포함되어 있지만, 애플리케이션은 실행 중에도 몇몇 디렉터리를 읽습니다. 서버에서 이 디렉터리들을 바이너리 옆에 배치합니다:

<!--
- `public/`, which holds the assets that `npm run build` writes to `public/build/`
- `storage/`, which your application writes to, such as for uploads and log files
- `bootstrap/ssr/`, if you use server-side rendering
-->
- `npm run build`가 `public/build/`에 생성한 자산을 포함하는 `public/`
- 업로드와 로그 파일 등 애플리케이션이 쓰는 `storage/`
- 서버 측 렌더링을 사용하는 경우 `bootstrap/ssr/`

<!-- Start the binary from your application's directory, the one that contains `public/` and `storage/`. If your process manager starts it from somewhere else, set [`APP_BASE_PATH`](configuration.md#the-base-path) to your application's directory. -->
`public/`과 `storage/`가 있는 애플리케이션 디렉터리에서 바이너리를 시작하세요. 프로세스 관리자가 다른 위치에서 시작한다면 [`APP_BASE_PATH`](configuration.md#the-base-path)를 애플리케이션 디렉터리로 설정합니다.

<!--
> [!NOTE]
> A local `storage/` directory belongs to one server, and many hosts erase it on every deploy. In production, keep uploads in [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) or on an [S3-compatible disk](filesystem.md#s3-compatible-disks) instead.
-->
> [!NOTE]
> 로컬 `storage/` 디렉터리는 하나의 서버에 속하며, 많은 호스트는 배포할 때마다 이 디렉터리를 삭제합니다. 프로덕션에서는 업로드한 파일을 대신 [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) 또는 [S3-compatible disk](filesystem.md#s3-compatible-disks)에 보관하세요.

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- Your production environment needs its own settings, either in a `.env` file in your application's directory or in your host's environment variables. When both set the same variable, Laravel uses the host's value. At a minimum, set these: -->
운영 환경에는 애플리케이션 디렉터리의 `.env` 또는 호스트 환경 변수로 별도 설정을 제공해야 합니다. 같은 변수를 둘 다 설정하면 호스트 값이 우선합니다. 최소한 다음을 설정하세요.

```ini
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:...
APP_URL=https://example.com
DATABASE_URL=postgres://app:secret@db.internal/example
```

<!-- Use a different key in production than on your machine. On [Laravel Cloud](#deploying-to-laravel-cloud), Cloud generates a separate key for each environment. On your own servers, generate one with `./app key:generate --show`. As your application grows, the [configuration guide](configuration.md) shows you how to add settings of your own and read them anywhere in your code. -->
운영 환경에서는 개발 머신과 다른 키를 사용하세요. [Laravel Cloud](#deploying-to-laravel-cloud)는 환경마다 별도 키를 생성합니다. 직접 운영하는 서버에서는 `./app key:generate --show`로 생성하세요. 애플리케이션이 커질 때 사용자 정의 설정을 추가하고 코드 어디서든 읽는 방법은 [configuration guide](configuration.md)를 참고하세요.

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. With debug mode on, a server error's page shows the error's message, and a panic's stack, to anyone who visits it.
-->
> [!WARNING]
> 프로덕션에서는 항상 `APP_DEBUG`을 `false`로 설정하세요. 디버그 모드가 켜져 있으면 서버 오류 페이지를 방문하는 누구에게나 오류 메시지와 패닉의 스택이 표시됩니다.

<a name="running-the-server"></a>
<!-- ## Running the server -->
## Running the server

<!-- Run the binary with no arguments to serve your application: -->
인수 없이 바이너리를 실행하면 애플리케이션을 서비스합니다.

```shell
./app
```

<!-- The server listens on `127.0.0.1:8000` by default, which only your own machine can reach. In a container, or anywhere the server must accept connections from other machines, listen on every interface instead: -->
서버는 기본적으로 현재 머신에서만 접근할 수 있는 `127.0.0.1:8000`에서 수신합니다. 컨테이너나 다른 머신의 연결을 받아야 하는 환경에서는 모든 인터페이스에서 수신하세요.

```ini
SERVER_HOST=0.0.0.0
SERVER_PORT=8000
```

<!-- Run the server under a process manager, such as systemd or your container platform, so it starts with the machine and restarts if it stops. To deploy a new version, replace the binary and restart the process. -->
systemd나 컨테이너 플랫폼 같은 프로세스 관리자로 서버를 실행하면 머신 시작 시 함께 시작하고 중단될 경우 재시작할 수 있습니다. 새 버전을 배포하려면 바이너리를 교체하고 프로세스를 재시작하세요.

<a name="stopping-gracefully"></a>
<!-- ### Stopping gracefully -->
### Stopping gracefully

<!-- When your process manager stops the old server with `SIGTERM` (or when you press Ctrl+C), Laravel stops accepting new connections and gives the requests in progress time to finish. The server waits up to 20 seconds. To change that limit, set `SERVER_SHUTDOWN_TIMEOUT` to a number of seconds a little below the time your process manager waits before it kills the process, so the server exits on its own first: -->
프로세스 관리자가 `SIGTERM`으로 이전 서버를 중지하거나 Ctrl+C를 누르면 Laravel은 새 연결 수락을 멈추고 진행 중인 요청이 끝날 시간을 줍니다. 최대 20초를 기다립니다. 이 시간을 바꾸려면 프로세스 관리자가 강제 종료하기까지 기다리는 시간보다 조금 짧은 초 단위 값을 `SERVER_SHUTDOWN_TIMEOUT`에 설정해 서버가 먼저 스스로 종료하게 하세요.

```ini
SERVER_SHUTDOWN_TIMEOUT=30
```

<!-- If a request is still running when the limit runs out, Laravel cancels the request's context and answers with a `503`. -->
제한 시간이 지나도 요청이 실행 중이면 Laravel은 요청 컨텍스트를 취소하고 `503`으로 응답합니다.

<!-- While the server stops, it closes your [event streams](responses.md#event-streams) right away so browsers reconnect to the new server. Your [ticks](tasks.md#ticks) stop starting new runs, and any tick marked `RunOnShutdown` runs one last time after the requests and [background work](context.md#background-work) in progress finish. -->
서버가 중지되는 동안 [event streams](responses.md#event-streams)를 즉시 닫아 브라우저가 새 서버에 다시 연결하도록 합니다. [ticks](tasks.md#ticks)는 새 실행을 시작하지 않으며, `RunOnShutdown`으로 표시한 틱은 진행 중인 요청과 [background work](context.md#background-work)가 끝나면 마지막으로 한 번 실행됩니다.

<a name="behind-a-load-balancer"></a>
<!-- ### Behind a load balancer -->
### Behind a load balancer

<!-- Most production servers sit behind a load balancer that handles HTTPS. Tell Laravel to trust the load balancer in `bootstrap/app.go`, so `r.IP()` returns the visitor's address and the URLs your application generates start with `https://`: -->
대부분의 운영 서버는 HTTPS를 처리하는 로드 밸런서 뒤에 있습니다. `bootstrap/app.go`에서 Laravel이 로드 밸런서를 신뢰하게 설정하면 `r.IP()`가 방문자 주소를 반환하고 애플리케이션이 생성하는 URL이 `https://`로 시작합니다.

```go
// bootstrap/app.go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.TrustedProxies = []string{"10.0.0.0/8"}
},
```

<!-- Not sure what to put in that list? The [trusting proxies](middleware.md#trusting-proxies) section of the middleware guide explains which addresses to list, and when trusting the calling proxy with `"*"` is enough instead. -->
해당 목록에 무엇을 넣어야 할지 모르겠나요? 미들웨어 가이드의 [trusting proxies](middleware.md#trusting-proxies) 섹션에서는 어떤 주소를 나열해야 하는지, 그리고 어떤 경우에 `"*"`로 요청을 보내는 프록시를 신뢰하는 것만으로 충분한지 설명합니다.

<a name="health-checks"></a>
<!-- ### Health checks -->
### Health checks

<!-- Load balancers and uptime monitors often need a way to tell whether your application is running. Your application answers at `/up`, which responds with a `200` once your application has started. Point your load balancer's health check at this URL. If `/up` clashes with one of your routes, or your load balancer expects another path, the [routing guide](routing.md#the-health-route) shows you how to change it. -->
로드 밸런서와 가동 시간 모니터는 애플리케이션의 실행 여부를 확인할 수단이 필요한 경우가 많습니다. 애플리케이션은 시작이 완료되면 `/up`에서 `200`으로 응답합니다. 로드 밸런서의 상태 검사에 이 URL을 사용하세요. `/up`이 다른 라우트와 충돌하거나 로드 밸런서에 다른 경로가 필요하면 [routing guide](routing.md#the-health-route)에서 변경 방법을 확인하세요.

<a name="limiting-connections"></a>
<!-- ### Limiting connections -->
### Limiting connections

<!-- By default, Laravel accepts up to 8,192 concurrent TCP connections (including idle keep-alive connections and open [event streams](responses.md#event-streams)) so a sudden traffic spike can't exhaust your server's memory. Once the server reaches that limit, new connections wait until an open one closes. So that slow clients can't hold those connections, Laravel closes a connection whose request headers take longer than 10 seconds, and ends a request whose body stops arriving for 60 seconds. -->
기본적으로 Laravel은 갑작스러운 트래픽 급증으로 서버의 메모리가 고갈되지 않도록 최대 8,192개의 동시 TCP 연결을 허용합니다. 여기에는 유휴 keep-alive 연결과 열려 있는 [event streams](responses.md#event-streams)도 포함됩니다. 서버가 이 제한에 도달하면 새로운 연결은 열려 있는 연결이 닫힐 때까지 대기합니다. 느린 클라이언트가 연결을 계속 점유하지 못하도록 Laravel은 요청 헤더를 받는 데 10초를 초과하는 연결을 닫고, 본문 수신이 60초 동안 중단된 요청을 종료합니다.

<!-- The default works well for most applications, though you may adjust it with the `SERVER_MAX_CONNECTIONS` environment variable: -->
기본값은 대부분의 애플리케이션에 적합하지만, `SERVER_MAX_CONNECTIONS` 환경 변수로 조정할 수 있습니다:

```ini
SERVER_MAX_CONNECTIONS=2048
```

<!-- Lower the limit on memory-constrained servers, such as a 512 MB container, or raise it if your application holds thousands of long-lived connections open at once. You may also set `SERVER_MAX_CONNECTIONS=0` to disable the limit. -->
512 MB 컨테이너처럼 메모리가 제한된 서버에서는 제한을 낮추고, 애플리케이션이 수천 개의 장기 연결을 동시에 유지한다면 제한을 높이세요. `SERVER_MAX_CONNECTIONS=0`을 설정하여 제한을 해제할 수도 있습니다.

<!-- If clients upload request bodies with long pauses, such as large uploads over unreliable mobile networks, you may give them more time with the `SERVER_BODY_TIMEOUT` environment variable, in seconds: -->
불안정한 모바일 네트워크를 통한 대용량 업로드처럼 클라이언트가 요청 본문을 업로드하는 중에 오랫동안 전송을 멈추는 경우, `SERVER_BODY_TIMEOUT` 환경 변수를 초 단위로 설정해 시간을 더 줄 수 있습니다:

```ini
SERVER_BODY_TIMEOUT=120
```

<!-- Setting `SERVER_BODY_TIMEOUT=0` removes the limit, letting a client that stops sending its body hold a connection until the request's [timeout](routing.md#timeouts) ends it. That timeout doesn't cover a form's body, which Laravel reads before it matches a route, so keep the limit unless a proxy in front of your server enforces its own. -->
`SERVER_BODY_TIMEOUT=0`을 설정하면 제한이 해제되어, 본문 전송을 중단한 클라이언트가 요청의 [timeout](routing.md#timeouts)에 의해 연결이 종료될 때까지 연결을 점유할 수 있습니다. 이 타임아웃은 폼 본문에는 적용되지 않으며, Laravel은 라우트를 매칭하기 전에 폼 본문을 읽습니다. 따라서 서버 앞단의 프록시가 자체 제한을 적용하지 않는 한 이 제한을 유지하세요.

<a name="running-migrations"></a>
<!-- ## Running migrations -->
## Running migrations

<!-- Run your [migrations](migrations.md) as part of each deploy, before the new version starts serving requests. In production, `migrate` asks you to confirm before it runs, so pass `--force` in a deploy script: -->
매번 배포할 때 새 버전이 요청을 처리하기 전에 [migrations](migrations.md)를 실행하세요. 프로덕션의 `migrate`는 실행 전 확인을 요구하므로 배포 스크립트에서는 `--force`를 전달하세요.

```shell
./app migrate --force
```

<!-- If you deploy to several servers, run `migrate` from one server or deploy step. Laravel holds a database lock while migrating, so each migration still runs once if two servers run it at the same time. On [Laravel Cloud](#deploying-to-laravel-cloud), put `./app migrate --force` in your deploy commands, and Cloud runs them once for each deploy, however many instances you have. -->
여러 서버에 배포한다면 서버 하나나 배포 단계 하나에서 `migrate`를 실행하세요. Laravel은 마이그레이션 동안 데이터베이스 잠금을 유지하므로 서버 두 대가 동시에 실행해도 각 마이그레이션은 한 번만 실행됩니다. [Laravel Cloud](#deploying-to-laravel-cloud)에서는 배포 명령어에 `./app migrate --force`를 넣으면 인스턴스 수에 관계없이 배포마다 한 번 실행합니다.

<a name="queue-workers-and-the-scheduler"></a>
<!-- ## Queue workers and the scheduler -->
## Queue workers and the scheduler

<!-- If your application dispatches [queued jobs](queues.md), run at least one queue worker under your process manager, next to the server: -->
애플리케이션이 [queued jobs](queues.md)를 디스패치한다면 서버와 함께 프로세스 관리자 아래에서 큐 워커를 하나 이상 실행하세요.

```shell
./app queue:work
```

<!-- A worker runs the code it was built with, so restart your workers on every deploy, as you restart the server. Run `./app queue:restart` after you replace the binary. Every worker finishes the jobs it's running and exits, and your process manager starts each worker again with the new binary. To learn more, check out the queues guide's section on [running workers in production](queues.md#running-workers-in-production). -->
워커는 빌드 당시 코드를 실행하므로 배포할 때마다 서버와 함께 재시작해야 합니다. 바이너리를 바꾼 뒤 `./app queue:restart`를 실행하세요. 각 워커가 실행 중인 잡을 마치고 종료하면 프로세스 관리자가 새 바이너리로 다시 시작합니다. 자세한 내용은 큐 안내의 [running workers in production](queues.md#running-workers-in-production)을 확인하세요.

<!-- If your application has [scheduled tasks](scheduling.md), add one cron entry that runs the scheduler every minute: -->
애플리케이션에 [scheduled tasks](scheduling.md)가 있다면 매분 스케줄러를 실행하는 cron 항목 하나를 추가하세요.

```cron
* * * * * cd /path/to/app && ./app schedule:run >> /dev/null 2>&1
```

<!-- If your schedule has [sub-minute tasks](scheduling.md#sub-minute-tasks), run `./app schedule:interrupt` after you replace the binary, so a `schedule:run` that's already repeating them stops instead of running your previous build until the end of the minute. -->
스케줄에 [sub-minute tasks](scheduling.md#sub-minute-tasks)가 있다면 바이너리 교체 후 `./app schedule:interrupt`를 실행하세요. 이를 반복 실행 중인 `schedule:run`이 해당 분이 끝날 때까지 이전 빌드를 계속 실행하지 않고 중지됩니다.

<a name="deploying-to-laravel-cloud"></a>
<!-- ## Deploying to Laravel Cloud -->
## Deploying to Laravel Cloud

<!-- [Laravel Cloud](https://laravel.com/cloud) is a fully managed platform from the team behind Laravel, and it's the best way to ship and scale your Laravel Go application. Push to Git, and Cloud builds your application, runs your migrations, and rolls out the new version with no downtime. -->
[Laravel Cloud](https://laravel.com/cloud)는 Laravel 팀이 제공하는 완전 관리형 플랫폼이며 Laravel Go 애플리케이션을 출시하고 확장하는 가장 좋은 방법입니다. Git에 푸시하면 Cloud가 빌드와 마이그레이션을 실행하고 중단 없이 새 버전을 배포합니다.

<!-- Cloud takes care of the parts of production that are hardest to get right: -->
Cloud는 프로덕션 운영에서 올바르게 구성하기 어려운 부분을 처리합니다.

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
- 트래픽에 따른 [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling)과 유휴 상태의 [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero)로 사용량만큼만 비용 지불
- 모든 풀 리퀘스트의 [Preview environments](https://laravel.com/cloud/docs/preview-environments)
- 관리형 [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) 및 [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) 데이터베이스와 [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) 캐시
- 대기 잡에 맞춰 워커가 확장되는 [Managed queues](https://laravel.com/cloud/docs/queues)
- 애플리케이션이 0으로 축소된 상태에서도 정해진 시간에 깨워 예약 작업을 실행하는 내장 [scheduler](https://laravel.com/cloud/docs/scheduled-tasks)
- 애플리케이션 파일을 위한 [Object storage](https://laravel.com/cloud/docs/resources/object-storage)
- 관리형 [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets)
- 별도 설정이 필요 없는 HTTPS, 글로벌 [edge network](https://laravel.com/cloud/docs/network), [logs](https://laravel.com/cloud/docs/logs), [metrics](https://laravel.com/cloud/docs/metrics/overview)

<!-- You don't need to configure Laravel for Cloud. When your application starts there, it listens on the address and port that Cloud gives it, so you don't set `SERVER_HOST` or `SERVER_PORT`, and it [trusts Cloud's proxies](middleware.md#trusting-proxies). Cloud also generates a separate `APP_KEY` for each environment. When you create your Cloud environment, add your frontend and Go builds to its build commands and your migrations to its deploy commands: -->
Cloud용 Laravel 설정은 필요 없습니다. Cloud에서 시작하면 제공받은 주소와 포트에서 수신하므로 `SERVER_HOST`와 `SERVER_PORT`를 설정하지 않으며 Cloud 프록시를 신뢰합니다（[trusts Cloud's proxies](middleware.md#trusting-proxies)）. 환경마다 별도 `APP_KEY`도 생성합니다. Cloud 환경을 만들 때 빌드 명령어에 프런트엔드와 Go 빌드를, 배포 명령어에 마이그레이션을 추가하세요.

```shell
# Build commands
npm ci && npm run build
go build -o app .

# Deploy commands
./app migrate --force
```

<!-- Cloud runs your binary to serve your application. For queued jobs, set `QUEUE_CONNECTION=cloud` to use Cloud's [managed queues](queues.md#laravel-cloud). For [broadcasting](broadcasting.md), use Cloud's managed Reverb instead of running the local [`reverb:start`](websockets.md) server in production. -->
Cloud는 바이너리를 실행해 애플리케이션을 제공합니다. 큐 잡에는 `QUEUE_CONNECTION=cloud`를 설정해 Cloud의 [managed queues](queues.md#laravel-cloud)를 사용하세요. [broadcasting](broadcasting.md)에는 운영 환경에서 로컬 [`reverb:start`](websockets.md) 서버를 실행하는 대신 Cloud의 관리형 Reverb를 사용합니다.

<!-- Application logs, scheduled command output, and reported server errors stream to Cloud's [Logs](https://laravel.com/cloud/docs/logs) page automatically. -->
애플리케이션 로그, 예약 명령어의 출력, 보고된 서버 오류는 자동으로 Cloud의 [Logs](https://laravel.com/cloud/docs/logs) 페이지에 스트리밍됩니다.

<!-- Cloud runs your [scheduled tasks](scheduling.md) too, with no cron entry to manage. Enable the **Scheduler** toggle on your environment's App cluster, as Cloud's [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks) shows, and Cloud runs `schedule:run` every minute. When your environment runs several instances, mark tasks that should run only once with [`OnOneRunner`](scheduling.md#running-on-one-runner), and set `CACHE_STORE` to a store every instance shares, such as `database`. -->
Cloud는 관리할 cron 항목 없이 [scheduled tasks](scheduling.md)도 실행합니다. [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks)에 따라 환경의 App 클러스터에서 **Scheduler**를 활성화하면 매분 `schedule:run`을 실행합니다. 인스턴스가 여러 개면 한 번만 실행할 태스크에 [`OnOneRunner`](scheduling.md#running-on-one-runner)를 지정하고, `CACHE_STORE`는 `database`처럼 모든 인스턴스가 공유하는 저장소로 설정하세요.

<!-- To deploy your first application, [get started with Laravel Cloud](https://laravel.com/cloud). -->
첫 애플리케이션을 배포하려면 [get started with Laravel Cloud](https://laravel.com/cloud)를 참고하세요.
