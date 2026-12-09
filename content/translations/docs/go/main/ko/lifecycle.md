<!-- # Request lifecycle -->
# Request lifecycle

<!--
- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Building the application](#building-the-application)
    - [Running a command](#running-a-command)
    - [Commands of your own](#commands-of-your-own)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Shutting down](#shutting-down)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Building the application](#building-the-application)
    - [Running a command](#running-a-command)
    - [Commands of your own](#commands-of-your-own)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Shutting down](#shutting-down)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- You feel more confident with a tool when you understand how it works. This guide gives you a high-level tour of a Laravel application: how it starts, what happens to a request on its way to your handler, and how the response gets back to the browser. When something surprises you, such as middleware that runs earlier than you expected, you'll know where to look. If some of the terms are new, don't worry. Each one links to the guide that covers it, and a rough picture of the whole is enough to start. -->
도구가 어떻게 작동하는지 이해하면 더 자신 있게 사용할 수 있습니다. 이 가이드에서는 Laravel 애플리케이션의 전반적인 흐름을 살펴봅니다. 애플리케이션이 어떻게 시작되는지, 요청이 핸들러에 도달하기까지 어떤 과정을 거치는지, 응답이 어떻게 브라우저로 돌아가는지 설명합니다. 미들웨어가 예상보다 일찍 실행되는 등 뜻밖의 상황이 생겼을 때 어디를 살펴봐야 할지 알 수 있습니다. 낯선 용어가 있더라도 걱정하지 마세요. 각 용어에는 해당 내용을 다루는 가이드로 연결되는 링크가 있으며, 처음에는 전체적인 흐름을 대략 파악하는 것만으로도 충분합니다.

<a name="starting-up"></a>
<!-- ## Starting up -->
## Starting up

<a name="building-the-application"></a>
<!-- ### Building the application -->
### Building the application

<!-- Every Laravel application starts in `main.go`, which passes the options from `bootstrap/app.go` to `laravel.Run`. `Run` builds the application with `laravel.New`, which does all the startup work that can fail, in this order: -->
모든 Laravel 애플리케이션은 `main.go`에서 시작하며, 여기서 `bootstrap/app.go`의 옵션을 `laravel.Run`에 전달합니다. `Run`은 `laravel.New`를 사용해 애플리케이션을 빌드하며, 이 과정에서 실패할 수 있는 모든 시작 작업을 다음 순서로 수행합니다.

<!--
1. It finds your application's root directory, and reads your [configuration](configuration.md) from the environment and your `.env` file.
2. It calls each of your [packages](packages.md), which add their routes, middleware, views, migrations, and commands. Then it calls your [`Configure`](configuration.md#changing-laravels-configuration) function, if you have one, so your changes to the configuration come after your packages' defaults.
3. It prepares the [database](database.md) that `DATABASE_URL` names, using the driver that your options list, and sets up the cache, sessions, queue, mail, and storage that your configuration describes. Laravel doesn't connect to the database or Redis until the first query, so a command such as `route:list` runs without them.
4. It builds the [default middleware](middleware.md#laravels-default-middleware), lets your packages change the lists, and then passes them to your `Middleware` function, so your changes come last.
5. It calls your packages' route functions and your route files, which register your routes. Then it checks that your routes and middleware work together, such as that no two routes answer the same request.
6. It calls `services.New`, which builds your application's own [services](structure.md#the-services-directory) from your settings.
-->
1. 애플리케이션의 루트 디렉터리를 찾고, 환경과 `.env` 파일에서 [configuration](configuration.md)을 읽습니다.
2. 각 [packages](packages.md)를 호출하며, 이들은 각자의 라우트, 미들웨어, 뷰, 마이그레이션, 명령을 추가합니다. 그런 다음 [`Configure`](configuration.md#changing-laravels-configuration) 함수가 있으면 호출하므로, 패키지의 기본값이 적용된 뒤에 여러분의 설정 변경 사항이 적용됩니다.
3. 옵션에 나열된 드라이버를 사용해 `DATABASE_URL`에 지정된 [database](database.md)를 준비하고, 설정에 명시된 캐시, 세션, 큐, 메일, 스토리지를 구성합니다. Laravel은 첫 번째 쿼리 전까지 데이터베이스나 Redis에 연결하지 않으므로, `route:list` 같은 명령은 이들 없이도 실행됩니다.
4. [default middleware](middleware.md#laravels-default-middleware)를 구성하고, 패키지에서 이 목록들을 변경할 수 있게 한 다음 `Middleware` 함수에 전달하므로, 여러분의 변경 사항이 마지막에 적용됩니다.
5. 패키지의 라우트 함수와 라우트 파일을 호출하여 라우트를 등록합니다. 그런 다음 동일한 요청에 응답하는 라우트가 둘 이상 없는지 확인하는 등 라우트와 미들웨어가 함께 올바르게 작동하는지 검사합니다.
6. `services.New`를 호출하여 설정을 바탕으로 애플리케이션 자체의 [services](structure.md#the-services-directory)를 구성합니다.

<!-- When `laravel.New` finds a problem, such as an invalid setting or two routes that answer the same request, it returns an error that lists every problem at once, and `laravel.Run` prints the error and exits. A mistake stops your application before it accepts a single request, rather than when a visitor reaches the broken page. -->
`laravel.New`은 잘못된 설정이나 동일한 요청에 응답하는 두 라우트 같은 문제를 발견하면 모든 문제를 한꺼번에 나열하는 오류를 반환하고, `laravel.Run`은 이 오류를 출력한 뒤 종료합니다. 실수가 있으면 방문자가 문제가 있는 페이지에 도달했을 때가 아니라, 애플리케이션이 단 하나의 요청도 받기 전에 중단됩니다.

<!-- The application that `laravel.New` returns is an `http.Handler`, and Laravel keeps none of its state in global variables. Instead, Laravel puts the application in the [context](context.md) of each request, job, and command it runs. So each of your tests may build an application of its own, with its own routes, sessions, and configuration, and your tests may run in parallel. -->
`laravel.New`이 반환하는 애플리케이션은 `http.Handler`이며, Laravel은 애플리케이션의 상태를 전역 변수에 전혀 저장하지 않습니다. 대신 Laravel은 실행하는 각 요청, 작업, 명령의 [context](context.md)에 애플리케이션을 넣습니다. 따라서 각 테스트는 자체 라우트, 세션, 설정을 갖춘 애플리케이션을 개별적으로 빌드할 수 있으며, 테스트를 병렬로 실행할 수 있습니다.

<a name="running-a-command"></a>
<!-- ### Running a command -->
### Running a command

<!-- Once the application is built, `Run` reads the command name from the command line. With no command name, it runs `serve`, which listens on `SERVER_HOST` and `SERVER_PORT` and answers requests until the process is told to stop. Most other [commands](console.md), such as `migrate` and `route:list`, do their work and exit. The [queue worker](queues.md#running-the-worker), `queue:work`, and the [local scheduler](scheduling.md#running-the-scheduler-locally), `schedule:work`, keep running until they're told to stop, as `serve` does. -->
애플리케이션 빌드가 완료되면 `Run`은 명령줄에서 명령 이름을 읽습니다. 명령 이름이 없으면 `serve`를 실행하며, 이는 `SERVER_HOST`와 `SERVER_PORT`에서 수신 대기하고 프로세스에 중지 지시가 내려질 때까지 요청에 응답합니다. `migrate`와 `route:list` 같은 대부분의 다른 [commands](console.md)은 작업을 수행한 뒤 종료합니다. [queue worker](queues.md#running-the-worker)인 `queue:work`와 [local scheduler](scheduling.md#running-the-scheduler-locally)인 `schedule:work`는 `serve`와 마찬가지로 중지 지시가 내려질 때까지 계속 실행됩니다.

<!-- Before it runs the command, `Run` makes your application's logger the default `slog` logger. It also copies the variables from your `.env` file into the process's environment, so a library that reads the environment itself sees them too. -->
명령을 실행하기 전에 `Run`은 애플리케이션의 로거를 기본 `slog` 로거로 설정합니다. 또한 `.env` 파일의 변수를 프로세스 환경에 복사하므로, 환경을 직접 읽는 라이브러리에서도 해당 변수를 볼 수 있습니다.

<a name="commands-of-your-own"></a>
<!-- ### Commands of your own -->
### Commands of your own

<!-- Not every task starts with a web request. For example, you may need to delete stale drafts every night, or fix a few rows in production. Create a command for the task with `make:command`, which adds the command to the `commands.All` list that `bootstrap/app.go` registers. Your application then runs the command by name, and the command uses the same configuration and database as your routes: -->
모든 작업이 웹 요청으로 시작되는 것은 아닙니다. 예를 들어, 매일 밤 오래된 초안을 삭제하거나 프로덕션 환경에서 몇 개의 행을 수정해야 할 수 있습니다. `make:command`으로 해당 작업을 위한 명령어를 생성하면, `bootstrap/app.go`에서 등록하는 `commands.All` 목록에 명령어가 추가됩니다. 그러면 애플리케이션은 이름으로 명령어를 실행하고, 명령어는 라우트와 동일한 설정과 데이터베이스를 사용합니다:

```shell
go run . make:command posts:prune
go run . posts:prune
```

<!-- When the process is told to stop, Laravel cancels the command's context, so the command may finish the work in hand and return. To learn how to write and test commands, check out the [console guide](console.md). -->
프로세스에 중지 지시가 내려지면 Laravel은 명령어의 컨텍스트를 취소하므로, 명령어는 진행 중인 작업을 마치고 반환할 수 있습니다. 명령어를 작성하고 테스트하는 방법은 [console guide](console.md)을 참고하세요.

<a name="handling-a-request"></a>
<!-- ## Handling a request -->
## Handling a request

<a name="the-kernel"></a>
<!-- ### The kernel -->
### The kernel

<!-- Every request first enters Laravel's HTTP kernel. Go's HTTP server calls your application with a standard `*http.Request`, and the kernel wraps it in a [`web.Request`](requests.md). Before any middleware runs, the kernel prepares the request: -->
모든 요청은 먼저 Laravel의 HTTP 커널로 들어갑니다. Go의 HTTP 서버는 표준 `*http.Request`로 애플리케이션을 호출하고, 커널은 이를 [`web.Request`](requests.md)로 감쌉니다. 미들웨어가 실행되기 전에 커널은 요청을 준비합니다:

<!--
- It puts the application in the request's [context](context.md#the-application), so the code you pass `r` to reaches your configuration, database, and services.
- It gives the request an [ID](logging.md#request-ids), or keeps the one in the `X-Request-Id` header that your load balancer set.
- It works out the visitor's address and scheme. When the request came through a [proxy you trust](middleware.md#trusting-proxies), the kernel reads them from the `X-Forwarded-*` headers.
- It drops a trailing slash from the path, so `/users/` reaches the route for `/users`.
- It limits the size of the request's body, as the routing guide's section on [request limits](routing.md#request-limits) describes.
-->
- 애플리케이션을 요청의 [context](context.md#the-application)에 넣어, `r`을 전달받는 코드가 설정, 데이터베이스, 서비스에 접근할 수 있도록 합니다.
- 요청에 [ID](logging.md#request-ids)를 부여하거나, 로드 밸런서가 설정한 `X-Request-Id` 헤더의 값을 유지합니다.
- 방문자의 주소와 스킴을 파악합니다. 요청이 [proxy you trust](middleware.md#trusting-proxies)를 거쳐 들어온 경우, 커널은 `X-Forwarded-*` 헤더에서 이 정보를 읽습니다.
- 경로 끝의 슬래시를 제거하여 `/users/`가 `/users`의 라우트에 도달하도록 합니다.
- 라우팅 가이드의 [request limits](routing.md#request-limits) 섹션에 설명된 대로 요청 본문의 크기를 제한합니다.

<!-- The kernel answers a request for the [health route](routing.md#the-health-route) itself, before any middleware runs. -->
커널은 미들웨어가 실행되기 전에 [health route](routing.md#the-health-route)에 대한 요청에 직접 응답합니다.

<a name="global-middleware-and-routing"></a>
<!-- ### Global middleware and routing -->
### Global middleware and routing

<!-- Next, the request passes through the global [middleware](middleware.md), which run on every request, before Laravel picks a route. Two of them need to run that early. `SpoofMethods` turns an HTML form's `POST` into the `PUT` or `DELETE` that the form asked for, which decides which route matches. `HandleCORS` answers a browser's CORS preflight request, which has no route of its own. -->
다음으로, Laravel이 라우트를 선택하기 전에 요청은 모든 요청에서 실행되는 전역 [middleware](middleware.md)를 통과합니다. 그중 두 개는 이렇게 이른 단계에서 실행되어야 합니다. `SpoofMethods`는 HTML 폼의 `POST`를 폼에서 요청한 `PUT` 또는 `DELETE`로 바꾸며, 이에 따라 어떤 라우트가 일치하는지가 결정됩니다. `HandleCORS`는 별도의 라우트가 없는 브라우저의 CORS 프리플라이트 요청에 응답합니다.

<!-- Then the router finds the route that matches the request. If routes match the path but none of them accepts the request's method, Laravel answers with a `405`. If no route matches at all, Laravel serves the matching file from `public`. If no file matches either, your [fallback route](routing.md#fallback-routes) handles the request, or the response is a `404`. -->
그런 다음 라우터는 요청과 일치하는 라우트를 찾습니다. 경로와 일치하는 라우트는 있지만 요청의 메서드를 허용하는 라우트가 없으면 Laravel은 `405`로 응답합니다. 일치하는 라우트가 전혀 없으면 Laravel은 `public`에서 일치하는 파일을 제공합니다. 일치하는 파일도 없으면 [fallback route](routing.md#fallback-routes)가 요청을 처리하거나, `404` 응답을 반환합니다.

<a name="the-route"></a>
<!-- ### The route -->
### The route

<!-- Once Laravel has the route, the route's [timeout](routing.md#timeouts) starts, and the request runs through the route's middleware, then its handler: -->
Laravel이 라우트를 찾으면 해당 라우트의 [timeout](routing.md#timeouts)가 시작되고, 요청은 라우트의 미들웨어를 거친 다음 핸들러를 거칩니다:

<!--
1. **The route file's middleware group.** Routes in `routes/web.go` run the `web` [middleware group](middleware.md#laravels-default-middleware), which decrypts cookies, starts the session, and checks the CSRF token. Your application also adds session authentication and the Inertia middleware to the `web` group in `bootstrap/app.go`. Routes in `routes/api.go` run the `api` group instead, which has no middleware until you add some, so API routes have no session or cookies.
2. **The route's own middleware.** These are the [middleware you assign](middleware.md#assigning-middleware-to-routes) to the route, or to a route group that contains it.
3. **The handler.** Laravel reads the request's body first, so a body that's malformed or too large fails before your code sees it. Then it calls your [handler](handlers.md), which does your application's work and returns a response.

<a name="sending-the-response"></a>
-->
1. **라우트 파일의 미들웨어 그룹.** `routes/web.go`의 라우트는 `web` [middleware group](middleware.md#laravels-default-middleware)을 실행하며, 이는 쿠키를 복호화하고 세션을 시작하며 CSRF 토큰을 확인합니다. 애플리케이션은 또한 `bootstrap/app.go`에서 `web` 그룹에 세션 인증과 Inertia 미들웨어를 추가합니다. `routes/api.go`의 라우트는 대신 `api` 그룹을 실행합니다. 이 그룹에는 직접 추가하기 전까지 미들웨어가 없으므로 API 라우트에는 세션이나 쿠키가 없습니다.
2. **라우트 자체의 미들웨어.** 라우트 또는 해당 라우트를 포함하는 라우트 그룹에 [middleware you assign](middleware.md#assigning-middleware-to-routes)입니다.
3. **핸들러.** Laravel은 먼저 요청 본문을 읽으므로, 본문의 형식이 잘못되었거나 크기가 너무 크면 코드에서 본문을 확인하기 전에 실패합니다. 그런 다음 [handler](handlers.md)을 호출하여 애플리케이션의 작업을 수행하고 응답을 반환합니다.

<a name="sending-the-response"></a>
<!-- ### Sending the response -->
### Sending the response

<!-- A response is a plain value until Laravel sends it, so on the way back out, each route middleware may change the response's status, headers, and cookies. When a handler fails or panics, Laravel [renders the error](errors.md) as a response as soon as the handler returns. Your route middleware then see an ordinary response, such as a `404` or `500` page, the same as when the handler succeeds. -->
응답은 Laravel이 전송하기 전까지는 일반 값이므로, 반환되는 과정에서 각 라우트 미들웨어가 응답의 상태, 헤더, 쿠키를 변경할 수 있습니다. 핸들러가 실패하거나 패닉이 발생하면 Laravel은 핸들러가 반환되는 즉시 응답으로 [renders the error](errors.md). 그러면 라우트 미들웨어는 핸들러가 성공했을 때와 마찬가지로 `404` 또는 `500` 페이지 같은 일반적인 응답을 받습니다.

<!-- Once the outermost middleware returns, the kernel writes the response. The session has been saved by then, so a [streamed response](responses.md#streamed-responses) or a file starts sending only after that. Finally, the kernel runs the functions the handler registered with [`r.OnFinish`](context.md#running-work-after-the-response), and logs one line for the request with its status and duration. -->
가장 바깥쪽 미들웨어가 반환되면 커널이 응답을 씁니다. 그때는 이미 세션이 저장된 상태이므로 [streamed response](responses.md#streamed-responses) 또는 파일의 전송은 그 이후에만 시작됩니다. 마지막으로 커널은 핸들러가 [`r.OnFinish`](context.md#running-work-after-the-response)으로 등록한 함수들을 실행하고, 요청의 상태와 소요 시간을 포함한 로그 한 줄을 기록합니다.

<a name="shutting-down"></a>
<!-- ## Shutting down -->
## Shutting down

<!-- A deploy replaces your running application, and the visitors in the middle of a request shouldn't notice. When the process receives `SIGTERM`, or you press Ctrl+C, the server stops accepting new connections, closes its [event streams](responses.md#event-streams) so browsers reconnect to the new server, and waits for the requests in progress to finish. -->
배포는 실행 중인 애플리케이션을 교체하며, 요청을 처리하는 도중인 방문자는 이를 알아차리지 못해야 합니다. 프로세스가 `SIGTERM`을 수신하거나 Ctrl+C를 누르면 서버는 새 연결 수락을 중단하고, 브라우저가 새 서버에 다시 연결하도록 [event streams](responses.md#event-streams)을 닫은 뒤, 진행 중인 요청이 완료될 때까지 기다립니다.

<!-- The server waits up to 20 seconds. To change that limit, set `SERVER_SHUTDOWN_TIMEOUT` to a number of seconds a little below the time your platform waits before it kills the process: -->
서버는 최대 20초 동안 기다립니다. 이 제한을 변경하려면 `SERVER_SHUTDOWN_TIMEOUT`을 플랫폼이 프로세스를 강제 종료하기 전에 기다리는 시간보다 약간 짧은 초 단위 값으로 설정하세요:

```ini
SERVER_SHUTDOWN_TIMEOUT=30
```

<!-- Within the same limit, the server stops starting new runs of your [ticks](scheduling.md#ticks), and waits for the ticks and [background work](context.md#background-work) already running. Then it runs each tick marked `RunOnShutdown` one last time, so the tick can save what the requests left in memory, such as view counts it hasn't written yet. -->
동일한 제한 시간 내에 서버는 [ticks](scheduling.md#ticks)의 새로운 실행을 중단하고, 이미 실행 중인 틱과 [background work](context.md#background-work)을 기다립니다. 그런 다음 `RunOnShutdown`으로 표시된 각 틱을 마지막으로 한 번 실행하여, 아직 기록하지 않은 조회 수처럼 요청이 메모리에 남긴 내용을 틱이 저장할 수 있도록 합니다.

<!-- If a request is still running at the deadline, Laravel [cancels its context](context.md#when-a-request-ends) and answers with a `503`, and then cancels the contexts of any background work and ticks still running. Pressing Ctrl+C a second time ends the process at once. -->
제한 시간에 도달했을 때 요청이 여전히 실행 중이면 Laravel은 [cancels its context](context.md#when-a-request-ends) 후 `503`으로 응답하고, 이어서 아직 실행 중인 모든 백그라운드 작업과 틱의 컨텍스트를 취소합니다. Ctrl+C를 두 번째로 누르면 프로세스가 즉시 종료됩니다.
