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

<!-- When you're ready to put your application in front of real users, you'll build it for production, give it a production environment, and keep its server, queue workers, and scheduler running. This guide walks through each step. If you'd rather not manage servers at all, skip ahead to [Laravel Cloud](#deploying-to-laravel-cloud), the fastest way to ship and scale a Laravel Rust application. -->
실제 사용자에게 애플리케이션을 제공할 준비가 되면 프로덕션용으로 빌드하고 프로덕션 환경을 구성한 뒤 서버, 큐 워커, 스케줄러를 계속 실행해야 합니다. 이 가이드는 각 단계를 안내합니다. 서버를 직접 관리하고 싶지 않다면 Laravel Rust 애플리케이션을 가장 빠르게 배포하고 확장할 수 있는 [Laravel Cloud](#deploying-to-laravel-cloud) 절로 이동하세요.

<a name="building-for-production"></a>
<!-- ## Building for production -->
## Building for production

<!-- Your application compiles to a single binary, with your migrations built in. Build it in release mode, and build your frontend assets alongside it: -->
애플리케이션은 마이그레이션을 포함한 단일 바이너리로 컴파일됩니다. 릴리스 모드로 빌드하고 프런트엔드 에셋도 함께 빌드하세요.

```shell
cargo build --release
npm run build
```

<!-- Cargo writes the binary to `target/release/`, named after your project, such as `target/release/example-app`. Release builds take longer than development builds, but they run much faster, so always deploy a release build. -->
Cargo는 `target/release/example-app`처럼 프로젝트 이름을 사용해 `target/release/`에 바이너리를 생성합니다. 릴리스 빌드는 개발 빌드보다 오래 걸리지만 실행 속도가 훨씬 빠르므로 항상 릴리스 빌드를 배포하세요.

<!-- If you use Inertia [server-side rendering](https://laravel.com/inertia/docs/server-side-rendering), build with `npm run build:ssr` instead, and set `INERTIA_SSR=true` in your production environment. -->
Inertia [server-side rendering](https://laravel.com/inertia/docs/server-side-rendering)을 사용하는 경우, 대신 `npm run build:ssr`로 빌드하고 프로덕션 환경에서 `INERTIA_SSR=true`를 설정합니다.

<a name="what-goes-on-the-server"></a>
<!-- ## What goes on the server -->
## What goes on the server

<!-- The binary holds your Rust code, but your application still reads a few directories while it runs. Put these next to the binary on your server: -->
바이너리에 Rust 코드가 포함되지만 애플리케이션은 실행 중에도 몇몇 디렉터리를 읽습니다. 서버에서 다음 디렉터리를 바이너리 옆에 배치하세요.

<!--
- `public/`, which holds the assets that `npm run build` writes to `public/build/`
- `resources/views/`, which holds your [views](views.md) and the root view every page renders in
- `lang/`, which holds your [translations](localization.md), if your application is translated
- `storage/`, which your application writes to, such as for uploads and log files
- `bootstrap/ssr/`, if you use server-side rendering
-->
- `npm run build`이 `public/build/`에 기록하는 에셋이 들어 있는 `public/`
- [views](views.md) 및 모든 페이지가 렌더링되는 루트 뷰가 들어 있는 `resources/views/`
- 애플리케이션이 번역된 경우 [translations](localization.md)이 들어 있는 `lang/`
- 애플리케이션이 업로드 파일이나 로그 파일 등을 기록하는 `storage/`
- 서버 측 렌더링을 사용하는 경우 `bootstrap/ssr/`

<!-- Start the binary from your application's directory, the one that contains `public/`, `resources/`, and `storage/`. If your process manager starts it from somewhere else, set [`APP_BASE_PATH`](configuration.md#the-base-path) to your application's directory. -->
`public/`, `resources/`, `storage/`가 있는 애플리케이션 디렉터리에서 바이너리를 시작하세요. 프로세스 관리자가 다른 위치에서 시작한다면 [`APP_BASE_PATH`](configuration.md#the-base-path)를 애플리케이션 디렉터리로 설정하세요.

<!--
> [!NOTE]
> A local `storage/` directory belongs to one server, and many hosts erase it on every deploy. In production, keep uploads in [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) or on an [S3-compatible disk](filesystem.md#s3-compatible-disks) instead.
-->
> [!NOTE]
> 로컬 `storage/` 디렉터리는 서버 한 대에 속하며, 많은 호스트가 배포할 때마다 이를 삭제합니다. 프로덕션에서는 대신 업로드 파일을 [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) 또는 [S3-compatible disk](filesystem.md#s3-compatible-disks)에 보관하세요.

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- Your production environment needs its own settings, either in a `.env` file on the server or in your host's environment variables. At a minimum, set these: -->
프로덕션 환경에는 서버의 `.env` 파일이나 호스팅 환경 변수로 별도 설정을 제공해야 합니다. 최소한 다음 값을 설정하세요.

```ini
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:...
APP_URL=https://example.com
DATABASE_URL=postgres://app:secret@db.internal/example
```

<!-- Use a different key in production than on your machine. On [Laravel Cloud](#deploying-to-laravel-cloud), each environment gets its own key automatically. On your own servers, generate one with `./example-app key:generate --show`. As your application grows, the [configuration guide](configuration.md) shows you how to add settings of your own and read them anywhere in your code. -->
프로덕션에서는 로컬 머신과 다른 키를 사용하세요. [Laravel Cloud](#deploying-to-laravel-cloud)에서는 환경마다 자체 키가 자동으로 생성됩니다. 직접 관리하는 서버에서는 `./example-app key:generate --show`로 생성하세요. 애플리케이션이 커지면 [configuration guide](configuration.md)에서 자체 설정을 추가하고 코드 어디서든 읽는 방법을 확인할 수 있습니다.

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. With debug mode on, server errors render a page with the error, its causes, the route, and the request, for anyone to see.
-->
> [!WARNING]
> 프로덕션에서는 항상 `APP_DEBUG`을 `false`로 설정하세요. 디버그 모드가 켜져 있으면 서버 오류 발생 시 오류, 원인, 라우트, 요청이 담긴 페이지가 렌더링되어 누구나 볼 수 있습니다.

<a name="running-the-server"></a>
<!-- ## Running the server -->
## Running the server

<!-- Run the binary with no arguments to serve your application: -->
인수 없이 바이너리를 실행하면 애플리케이션을 서비스합니다.

```shell
./example-app
```

<!-- The server listens on `127.0.0.1:8000` by default. In a container, or anywhere the server must accept connections from other machines, listen on every interface instead: -->
서버는 기본적으로 `127.0.0.1:8000`에서 수신합니다. 컨테이너나 다른 머신의 연결을 받아야 하는 환경에서는 모든 인터페이스에서 수신하세요.

```ini
SERVER_HOST=0.0.0.0
SERVER_PORT=8000
```

<!-- Run the server under a process manager, such as systemd or your container platform, so it starts with the machine and restarts if it stops. To deploy a new version, replace the binary and restart the process. -->
systemd나 컨테이너 플랫폼 같은 프로세스 관리자로 서버를 실행하면 머신 시작 시 함께 시작하고 중단될 경우 재시작할 수 있습니다. 새 버전을 배포하려면 바이너리를 교체하고 프로세스를 재시작하세요.

<a name="stopping-gracefully"></a>
<!-- ### Stopping gracefully -->
### Stopping gracefully

<!-- When your process manager stops the previous server with `SIGTERM` (or when you press Ctrl+C), Laravel stops accepting new connections and gives in-flight requests time to finish. `SERVER_SHUTDOWN_TIMEOUT` controls how long the server waits, defaulting to 20 seconds. Any request still running when the timeout expires receives a `503` response. Keep this value shorter than your process manager's kill grace period so the server exits cleanly before being terminated. -->
프로세스 관리자가 `SIGTERM`으로 이전 서버를 중지하거나 Ctrl+C를 누르면 Laravel은 새 연결 수락을 중단하고 처리 중인 요청이 완료될 시간을 줍니다. `SERVER_SHUTDOWN_TIMEOUT`은 대기 시간을 제어하며 기본값은 20초입니다. 제한 시간이 지나도 실행 중인 요청에는 `503` 응답을 보냅니다. 프로세스 관리자가 강제 종료하기 전에 서버가 정상적으로 종료되도록 이 값을 강제 종료 유예 시간보다 짧게 설정하세요.

<!-- During shutdown, [event streams](responses.md#event-streams) close immediately so browsers reconnect to the new instance. [Ticks](tasks.md#ticks) stop scheduling new runs, and any tick marked `run_on_shutdown` executes one final time after active requests and [background work](tasks.md#managed-background-work) finish. -->
종료 중에는 브라우저가 새 인스턴스에 다시 연결하도록 [event streams](responses.md#event-streams)를 즉시 닫습니다. [Ticks](tasks.md#ticks)는 새 실행 예약을 중단하며, `run_on_shutdown`으로 표시한 틱은 활성 요청과 [background work](tasks.md#managed-background-work)가 끝난 뒤 마지막으로 한 번 실행됩니다.

<a name="behind-a-load-balancer"></a>
<!-- ### Behind a load balancer -->
### Behind a load balancer

<!-- Most production servers sit behind a load balancer that handles HTTPS. Tell Laravel to trust it, so `request.ip()` returns the client's address and the URLs your application generates start with `https://`: -->
대부분의 프로덕션 서버는 HTTPS를 처리하는 로드 밸런서 뒤에 있습니다. `request.ip()`가 클라이언트 주소를 반환하고 애플리케이션이 생성하는 URL이 `https://`로 시작하도록 Laravel에 로드 밸런서를 신뢰하도록 설정하세요.

```rust
// src/app.rs
.with_middleware(|middleware, _| {
    middleware.trust_proxies(["10.0.0.0/8"]);
})
```

<!-- Not sure what to put in that list? The [trusting proxies](middleware.md#trusting-proxies) section of the middleware guide helps you find your load balancer's addresses, and explains when trusting whichever proxy calls your application with `"*"` is enough instead. -->
목록에 무엇을 넣어야 할지 모르겠나요? 미들웨어 가이드의 [trusting proxies](middleware.md#trusting-proxies) 섹션에서는 로드 밸런서의 주소를 찾는 방법과, 그 대신 `"*"`을 사용해 애플리케이션을 호출하는 모든 프록시를 신뢰하는 것으로 충분한 경우를 설명합니다.

<a name="health-checks"></a>
<!-- ### Health checks -->
### Health checks

<!-- Load balancers and uptime monitors often need a way to tell whether your application is running. Your application answers at `/up`, which responds with a `200` once your application has started. Point your load balancer's health check at this URL. If `/up` clashes with one of your routes, or your load balancer expects another path, the [routing guide](routing.md#the-health-route) shows you how to change it. -->
로드 밸런서와 가동 시간 모니터는 애플리케이션의 실행 여부를 확인할 수단이 필요한 경우가 많습니다. 애플리케이션은 시작이 완료되면 `/up`에서 `200`으로 응답합니다. 로드 밸런서의 상태 검사에 이 URL을 사용하세요. `/up`이 다른 라우트와 충돌하거나 로드 밸런서에 다른 경로가 필요하면 [routing guide](routing.md#the-health-route)에서 변경 방법을 확인하세요.

<a name="limiting-connections"></a>
<!-- ### Limiting connections -->
### Limiting connections

<!-- By default, Laravel accepts up to 8,192 concurrent TCP connections (including idle keep-alive connections and open [event streams](responses.md#event-streams)) so a sudden traffic spike can't exhaust your server's memory. Once the server reaches that limit, new connections wait until an open one closes. -->
기본적으로 Laravel은 갑작스러운 트래픽 급증으로 서버 메모리가 고갈되지 않도록 최대 8,192개의 동시 TCP 연결을 허용합니다. 여기에는 유휴 keep-alive 연결과 열려 있는 [event streams](responses.md#event-streams)이 포함됩니다. 서버가 이 제한에 도달하면 새 연결은 열려 있는 연결이 닫힐 때까지 대기합니다.

<!-- The default works well for most applications, though you may adjust it with the `SERVER_MAX_CONNECTIONS` environment variable: -->
기본값은 대부분의 애플리케이션에서 잘 작동하지만, `SERVER_MAX_CONNECTIONS` 환경 변수로 조정할 수 있습니다:

```ini
SERVER_MAX_CONNECTIONS=2048
```

<!-- Lower the limit on memory-constrained servers, such as a 512 MB container, or raise it if your application holds thousands of long-lived connections open at once. You may also set `SERVER_MAX_CONNECTIONS=0` to disable the limit. -->
512 MB 컨테이너처럼 메모리가 제한된 서버에서는 제한을 낮추고, 애플리케이션이 수천 개의 장시간 지속되는 연결을 동시에 열어 두는 경우에는 제한을 높이세요. `SERVER_MAX_CONNECTIONS=0`로 설정하여 제한을 비활성화할 수도 있습니다.

<!-- Laravel also closes connections that remain idle without sending a request for 75 seconds, without affecting active requests, [event streams](responses.md#event-streams), or upgraded connections. You may adjust this timeout in seconds with `SERVER_IDLE_TIMEOUT`, or set it to `0` to disable it: -->
Laravel은 요청을 보내지 않은 채 75초 동안 유휴 상태로 유지된 연결도 닫습니다. 이때 활성 요청, [event streams](responses.md#event-streams) 또는 업그레이드된 연결에는 영향을 주지 않습니다. `SERVER_IDLE_TIMEOUT`로 이 타임아웃을 초 단위로 조정하거나 `0`으로 설정하여 비활성화할 수 있습니다:

```ini
SERVER_IDLE_TIMEOUT=75
```

<!-- If a reverse proxy or load balancer sits in front of your server, keep `SERVER_IDLE_TIMEOUT` above the proxy's upstream idle timeout so the proxy does not reuse a closing connection. -->
서버 앞에 리버스 프록시나 로드 밸런서가 있다면, 프록시가 닫히는 중인 연결을 재사용하지 않도록 `SERVER_IDLE_TIMEOUT`을 프록시의 업스트림 유휴 타임아웃보다 크게 유지하세요.

<!-- So that slow clients can't hold connections, a request whose body arrives slower than 16 KB per 60 seconds on average fails with a `408` response. If clients upload bodies with long pauses, such as large uploads over unreliable mobile networks, you may give them more time with `SERVER_BODY_TIMEOUT`, in seconds, or set it to `0` to disable the limit: -->
느린 클라이언트가 연결을 계속 점유하지 못하도록, 요청 본문이 60초당 평균 16 KB보다 느리게 도착하면 해당 요청은 `408` 응답과 함께 실패합니다. 불안정한 모바일 네트워크에서 대용량 파일을 업로드하는 경우처럼 클라이언트가 긴 간격을 두고 본문을 업로드한다면, `SERVER_BODY_TIMEOUT`에 초 단위로 시간을 지정해 더 많은 시간을 허용하거나 `0`으로 설정해 제한을 비활성화할 수 있습니다:

```ini
SERVER_BODY_TIMEOUT=120
```

<a name="running-migrations"></a>
<!-- ## Running migrations -->
## Running migrations

<!-- Run your [migrations](migrations.md) as part of each deploy, before the new version starts serving requests. In production, `migrate` asks you to confirm before it runs, so pass `--force` in a deploy script: -->
매번 배포할 때 새 버전이 요청을 처리하기 전에 [migrations](migrations.md)를 실행하세요. 프로덕션의 `migrate`는 실행 전 확인을 요구하므로 배포 스크립트에서는 `--force`를 전달하세요.

```shell
./example-app migrate --force
```

<!-- If you deploy to several servers, run `migrate` from only one of them. On [Laravel Cloud](#deploying-to-laravel-cloud), you don't need to arrange this yourself: put `example-app migrate --force` in your deploy commands, and Cloud runs them once for each deploy, however many instances you have. -->
여러 서버에 배포한다면 하나의 서버에서만 `migrate`를 실행하세요. [Laravel Cloud](#deploying-to-laravel-cloud)에서는 직접 조정할 필요가 없습니다. 배포 명령어에 `example-app migrate --force`를 넣으면 인스턴스 수와 관계없이 Cloud가 배포마다 한 번 실행합니다.

<a name="queue-workers-and-the-scheduler"></a>
<!-- ## Queue workers and the scheduler -->
## Queue workers and the scheduler

<!-- If your application dispatches [queued jobs](queues.md), run at least one queue worker under your process manager, next to the server: -->
애플리케이션이 [queued jobs](queues.md)를 디스패치한다면 서버와 함께 프로세스 관리자 아래에서 큐 워커를 하나 이상 실행하세요.

```shell
./example-app queue:work
```

<!-- A worker runs the code it was compiled with, so restart your workers on every deploy, just as you restart the server. -->
워커는 컴파일 당시의 코드를 실행하므로 서버와 마찬가지로 배포할 때마다 재시작해야 합니다.

<!-- If your application has [scheduled tasks](scheduling.md), add one cron entry that runs the scheduler every minute: -->
애플리케이션에 [scheduled tasks](scheduling.md)가 있다면 매분 스케줄러를 실행하는 cron 항목 하나를 추가하세요.

```shell
* * * * * cd /path/to/example-app && ./example-app schedule:run >> /dev/null 2>&1
```

<!-- If your schedule has [sub-minute tasks](scheduling.md#sub-minute-tasks), run `schedule:interrupt` once the new build is in place, so a `schedule:run` that's already repeating them stops instead of running your previous build until the end of the minute: -->
스케줄에 [sub-minute tasks](scheduling.md#sub-minute-tasks)가 있으면 새 빌드를 배치한 뒤 `schedule:interrupt`를 실행하세요. 이미 반복 실행 중인 `schedule:run`이 해당 분이 끝날 때까지 이전 빌드를 실행하지 않고 중단되도록 합니다.

```shell
./example-app schedule:interrupt
```

<a name="deploying-to-laravel-cloud"></a>
<!-- ## Deploying to Laravel Cloud -->
## Deploying to Laravel Cloud

<!-- [Laravel Cloud](https://laravel.com/cloud) is a fully managed platform from the team behind Laravel, and it's the best way to ship and scale your Laravel Rust application. Push to Git, and Cloud builds your application, runs your migrations, and rolls out the new version with no downtime. -->
[Laravel Cloud](https://laravel.com/cloud)는 Laravel 팀이 제공하는 완전 관리형 플랫폼이며, Laravel Rust 애플리케이션을 배포하고 확장하는 가장 좋은 방법입니다. Git에 푸시하면 Cloud가 애플리케이션을 빌드하고 마이그레이션을 실행한 뒤 중단 없이 새 버전을 배포합니다.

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
- 트래픽에 맞춘 [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling)과 유휴 상태의 [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero)로 사용한 만큼만 지불합니다.
- 모든 풀 리퀘스트용 [Preview environments](https://laravel.com/cloud/docs/preview-environments)
- 관리형 [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) 및 [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) 데이터베이스와 [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) 캐시
- 대기 중인 잡에 맞춰 워커가 확장되는 [Managed queues](https://laravel.com/cloud/docs/queues)
- 애플리케이션이 0으로 축소된 상태에서도 정해진 시간에 깨워 예약 작업을 실행하는 내장 [scheduler](https://laravel.com/cloud/docs/scheduled-tasks)
- 애플리케이션 파일용 [Object storage](https://laravel.com/cloud/docs/resources/object-storage)
- 관리형 [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets)
- 별도 설정이 필요 없는 HTTPS, 글로벌 [edge network](https://laravel.com/cloud/docs/network), [logs](https://laravel.com/cloud/docs/logs), [metrics](https://laravel.com/cloud/docs/metrics/overview)

<!-- Laravel already knows how to run on Cloud. When your application starts there, it listens on the address and port Cloud gives it, with no `SERVER_HOST` or `SERVER_PORT` to set, and each environment gets its own `APP_KEY`. When you create your Cloud environment, add your frontend build to its build commands and your migrations to its deploy commands: -->
Laravel은 Cloud에서 실행하는 방법을 이미 알고 있습니다. Cloud에서 시작하면 `SERVER_HOST`나 `SERVER_PORT`를 설정하지 않아도 Cloud가 지정한 주소와 포트에서 수신하며, 환경마다 자체 `APP_KEY`를 받습니다. Cloud 환경을 만들 때 빌드 명령어에는 프런트엔드 빌드를, 배포 명령어에는 마이그레이션을 추가하세요.

```shell
# Build commands
cargo build --release
npm ci && npm run build

# Deploy commands
example-app migrate --force
```

<!-- Replace `example-app` with the `name` in your `Cargo.toml` file, because Cargo names your binary after your package. Cloud copies the binary to `/var/www/bin` and adds that directory to your `PATH`, so you don't need to write the full path. For example, you may run `example-app migrate:status` from your environment's [**Commands** tab](https://laravel.com/cloud/docs/environments#commands). -->
Cargo는 패키지 이름을 바이너리 이름으로 사용하므로 `example-app`을 `Cargo.toml` 파일의 `name`으로 바꿉니다. Cloud는 바이너리를 `/var/www/bin`에 복사하고 해당 디렉터리를 `PATH`에 추가하므로 전체 경로를 작성할 필요가 없습니다. 예를 들어 환경의 [**Commands** tab](https://laravel.com/cloud/docs/environments#commands)에서 `example-app migrate:status`를 실행할 수 있습니다.

<!-- Cloud runs your binary to serve your application. For queued jobs, enable the `sqs` feature and set `QUEUE_CONNECTION=cloud` to use Cloud's [managed queues](queues.md#laravel-cloud). For [broadcasting](broadcasting.md), use Cloud's managed Reverb instead of running the local [`reverb:start`](websockets.md) server in production. -->
Cloud는 바이너리를 실행해 애플리케이션을 서비스합니다. 큐 잡에는 `sqs` 기능을 활성화하고 `QUEUE_CONNECTION=cloud`를 설정해 Cloud의 [managed queues](queues.md#laravel-cloud)를 사용하세요. [broadcasting](broadcasting.md)에는 프로덕션에서 로컬 [`reverb:start`](websockets.md) 서버를 실행하는 대신 Cloud의 관리형 Reverb를 사용하세요.

<!-- Application logs, scheduled command output, and reported server errors stream to Cloud's [Logs](https://laravel.com/cloud/docs/logs) page automatically. -->
애플리케이션 로그, 예약 명령어의 출력, 보고된 서버 오류는 자동으로 Cloud의 [Logs](https://laravel.com/cloud/docs/logs) 페이지에 스트리밍됩니다.

<!-- Cloud runs your [scheduled tasks](scheduling.md) too, with no cron entry to manage. Enable the **Scheduler** toggle on your environment's App cluster, as Cloud's [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks) shows, and Cloud runs `schedule:run` every minute. When your environment runs several instances, mark tasks that should run only once with [`on_one_runner`](scheduling.md#running-on-one-runner), and set `CACHE_STORE` to a store every instance shares, such as `database`. -->
Cloud는 관리할 cron 항목 없이 [scheduled tasks](scheduling.md)도 실행합니다. Cloud의 [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks)에 따라 환경의 App 클러스터에서 **Scheduler** 토글을 활성화하면 Cloud가 매분 `schedule:run`을 실행합니다. 환경에 여러 인스턴스가 있다면 한 번만 실행해야 하는 작업에 [`on_one_runner`](scheduling.md#running-on-one-runner)를 지정하고 `CACHE_STORE`를 `database`처럼 모든 인스턴스가 공유하는 저장소로 설정하세요.

<!-- To deploy your first application, [get started with Laravel Cloud](https://laravel.com/cloud). -->
첫 애플리케이션을 배포하려면 [get started with Laravel Cloud](https://laravel.com/cloud)를 참고하세요.
