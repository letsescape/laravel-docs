<!-- # Request Lifecycle -->
# Request Lifecycle

- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Creating the application](#creating-the-application)
    - [Running a command](#running-a-command)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Shutting down](#shutting-down)
- [Where your startup code goes](#where-your-startup-code-goes)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- You feel more confident with a tool when you understand how it works. This guide gives you a high-level tour of a Laravel application: how it starts, what happens to a request on its way to your handler, and how the response gets back to the browser. Along the way, you'll see where to build services, add middleware, and handle errors. If some of the terms are new, don't worry. Each one links to the guide that covers it, and a rough picture of the whole is enough to start. -->
도구의 작동 방식을 이해하면 더 자신 있게 사용할 수 있습니다. 이 가이드는 Laravel 애플리케이션이 시작되는 과정, 요청이 핸들러에 도착하기까지의 과정, 응답이 브라우저로 돌아가는 과정을 개괄합니다. 서비스를 만들고 미들웨어를 추가하며 오류를 처리할 위치도 살펴봅니다. 새로운 용어가 있어도 걱정하지 마세요. 각 용어는 관련 가이드로 연결되며 전체 흐름을 대략 이해하는 것만으로 시작하기에 충분합니다.

<a name="starting-up"></a>
<!-- ## Starting up -->
## Starting up

<a name="creating-the-application"></a>
<!-- ### Creating the application -->
### Creating the application

<!-- You describe your application in `bootstrap/app.go`, where the `Options` function returns a `laravel.Options` value. The options list your routes, middleware, migrations, commands, and other settings, but nothing runs yet. The `main` function in `main.go` passes them to `laravel.Run`: -->
`bootstrap/app.go`에서 애플리케이션을 정의하며 `Options` 함수가 `laravel.Options` 값을 반환합니다. 옵션에는 라우트, 미들웨어, 마이그레이션, 명령어 등의 설정을 나열하지만 아직 실행하지는 않습니다. `main.go`의 `main` 함수가 옵션을 `laravel.Run`에 전달합니다.

```go
func main() {
	laravel.Run(bootstrap.Options())
}
```

<!-- Before it builds your application, `laravel.Run` copies variables from your `.env` file into the process's environment. That way, a library that calls `os.Getenv` can read them as soon as `services.New` runs. -->
`laravel.Run`은 애플리케이션을 빌드하기 전에 `.env` 파일의 변수들을 프로세스 환경에 복사합니다. 따라서 `os.Getenv`을 호출하는 라이브러리는 `services.New`가 실행되는 즉시 해당 변수들을 읽을 수 있습니다.

<!-- Your tests build the same application from the same options, through the `tests.New` function in `tests/tests.go`. -->
테스트도 `tests/tests.go`의 `tests.New`를 통해 같은 옵션으로 같은 애플리케이션을 만듭니다.

<!-- Whether your application is serving requests or running a test, Laravel puts it together in this order: -->
요청 처리와 테스트 모두 Laravel은 다음 순서로 애플리케이션을 구성합니다.

<!--
1. **Configuration.** Laravel finds your application's root directory, reads your [configuration](configuration.md) from the environment and your `.env` file, and runs your [`Configure`](configuration.md#changing-laravels-configuration) function, if you have one, for settings an environment variable can't hold well, such as a second database.
2. **Packages register.** Each of your [packages](packages.md) sees your final configuration and adds its routes, middleware, views, migrations, and commands.
3. **Your application registers.** If you provide a `Register` function in `bootstrap/app.go`, Laravel calls it after your packages so you can add custom stores, mailers, queue connections, or OAuth providers using `app.Env()`. Laravel then builds its [default middleware](middleware.md#laravels-default-middleware), lets your packages change the lists, and passes them to your `Middleware` function, so your changes come last. Your route files in `routes/` run after your packages' routes. Laravel also prepares the [database](database.md), cache, sessions, and queue that your configuration describes, though it doesn't connect to the database until the first query.
4. **Laravel checks the result.** A mistake such as an invalid environment variable or two routes that answer the same request stops the application. Laravel lists every problem at once, and `laravel.Run` prints them and exits before your application accepts a single request.
-->
1. **설정.** Laravel은 애플리케이션 루트 디렉터리를 찾고 환경과 `.env`에서 [configuration](configuration.md)을 읽습니다. 두 번째 데이터베이스처럼 환경 변수로 담기 어려운 설정을 위한 [`Configure`](configuration.md#changing-laravels-configuration) 함수가 있으면 실행합니다.
2. **패키지 등록.** 각 [packages](packages.md)는 최종 설정을 확인하고 라우트, 미들웨어, 뷰, 마이그레이션, 명령어를 추가합니다.
3. **애플리케이션 등록.** `bootstrap/app.go`에 `Register`가 있으면 패키지 다음에 호출해 `app.Env()`로 사용자 정의 저장소, 메일러, 큐 연결, OAuth 프로바이더를 추가할 수 있습니다. 이후 [default middleware](middleware.md#laravels-default-middleware)를 만들고 패키지가 목록을 변경한 뒤 `Middleware`에 전달하므로 애플리케이션의 수정이 마지막에 적용됩니다. `routes/` 파일도 패키지 라우트 다음에 실행됩니다. 설정된 [database](database.md), 캐시, 세션, 큐를 준비하지만 데이터베이스 연결은 첫 쿼리 때 이루어집니다.
4. **결과 검사.** 잘못된 환경 변수나 같은 요청에 응답하는 중복 라우트 등 오류가 있으면 애플리케이션을 중지합니다. 모든 문제를 한 번에 나열하며 `laravel.Run`이 출력하고 요청을 하나도 받기 전에 종료합니다.

<!-- Finally, Laravel calls `services.New`, which builds your application's own [services](services.md), such as the clients for the APIs it calls. It builds them once, and every request, job, and command shares them from then on. -->
마지막으로 `services.New`가 호출되어 외부 API 클라이언트 같은 자체 [services](services.md)를 만듭니다. 한 번 생성한 후 모든 요청, 잡, 명령어가 공유합니다.

<!-- Laravel keeps none of the application's state in global variables. Instead, it puts the application in the [context](context.md) of each request, job, and command it runs. That's why each of your tests may build an application of its own, with its own routes, sessions, and configuration, and run in parallel with the others. -->
Laravel은 애플리케이션 상태를 전역 변수에 두지 않습니다. 각 요청, 잡, 명령어의 [context](context.md)에 애플리케이션을 넣습니다. 따라서 각 테스트가 자체 라우트, 세션, 설정을 가진 애플리케이션을 만들고 병렬 실행할 수 있습니다.

<a name="running-a-command"></a>
<!-- ### Running a command -->
### Running a command

<!-- Once the application is built, `laravel.Run` makes your application's logger the default `slog` logger and reads the command name from the command line. -->
애플리케이션이 빌드되면 `laravel.Run`은 애플리케이션의 로거를 기본 `slog` 로거로 설정하고 명령줄에서 명령어 이름을 읽습니다.

<!-- With no command name, `laravel.Run` runs `serve`, which serves your application on `127.0.0.1:8000` by default. When you name a [console command](console.md), such as `laravel route:list` or one your application defines, `laravel.Run` runs that command instead, with the same configuration, database, and services. -->
명령어 이름이 없으면 `laravel.Run`은 `serve`를 실행하고 기본적으로 `127.0.0.1:8000`에서 제공합니다. `laravel route:list`나 자체 [console command](console.md)를 지정하면 `laravel.Run`이 같은 설정, 데이터베이스, 서비스로 해당 명령어를 실행합니다.

<a name="handling-a-request"></a>
<!-- ## Handling a request -->
## Handling a request

<a name="the-kernel"></a>
<!-- ### The kernel -->
### The kernel

<!-- Every request first enters Laravel's HTTP kernel. Go's HTTP server calls your application with a standard `*http.Request`, and the kernel wraps it in a [`web.Request`](requests.md). The kernel reads the visitor's address and scheme from the `X-Forwarded-*` headers only when the request came through a [trusted proxy](middleware.md#trusting-proxies). It gives the request a [request ID](logging.md#request-ids) for your logs, and drops a trailing slash from the path, so `/users/` reaches the route for `/users`. It also puts the application in the request's [context](context.md#where-each-context-comes-from), so the code you pass `r` to reaches your configuration, database, and services. -->
모든 요청은 먼저 HTTP 커널에 들어옵니다. Go HTTP 서버가 표준 `*http.Request`로 호출하면 커널이 [`web.Request`](requests.md)로 감쌉니다. [trusted proxy](middleware.md#trusting-proxies)를 통해 온 경우에만 `X-Forwarded-*`에서 방문자 주소와 스킴을 읽습니다. 로그용 [request ID](logging.md#request-ids)를 부여하고 경로의 끝 슬래시를 제거해 `/users/`가 `/users` 라우트에 도달하게 합니다. 또한 요청의 [context](context.md#where-each-context-comes-from)에 앱을 넣어 `r`을 받는 코드가 설정, 데이터베이스, 서비스에 접근하게 합니다.

<!-- If your application has a [health route](routing.md#the-health-route), such as `/up`, the kernel answers it at this point, before any middleware runs. -->
`/up` 같은 [health route](routing.md#the-health-route)가 있으면 이 시점에 미들웨어 실행 전에 응답합니다.

<a name="global-middleware-and-routing"></a>
<!-- ### Global middleware and routing -->
### Global middleware and routing

<!-- Next, the request passes through the global [middleware](middleware.md), which run on every request. They add security headers, reject hosts your application doesn't serve, answer CORS requests, and trim the strings in form input. They run before routing, so [method spoofing](routing.md#form-method-spoofing) can turn an HTML form's `POST` into the `PUT` or `DELETE` your route expects. -->
그다음 모든 요청에서 실행하는 전역 [middleware](middleware.md)를 통과합니다. 보안 헤더 추가, 지원하지 않는 호스트 거부, CORS 응답, 폼 문자열 공백 제거를 수행합니다. 라우팅 전에 실행하므로 [method spoofing](routing.md#form-method-spoofing)이 HTML 폼의 `POST`를 라우트가 기대하는 `PUT`이나 `DELETE`로 바꿀 수 있습니다.

<!-- Then the router finds the route that matches the request. If routes match the path but none of them accepts the request's method, the response is a `405`. If no route matches at all, Laravel serves the matching file from `public/`. If no file matches either, your [fallback route](routing.md#fallback-routes) handles the request, or the response is a `404`. -->
이후 라우터가 일치하는 라우트를 찾습니다. 경로는 맞지만 메서드가 맞지 않으면 `405`입니다. 일치하는 라우트가 없으면 `public/`의 일치하는 파일을 제공합니다. 파일도 없다면 [fallback route](routing.md#fallback-routes)가 처리하거나 `404`를 반환합니다.

<a name="the-route"></a>
<!-- ### The route -->
### The route

<!-- Once Laravel has the route, the route's [timeout](routing.md#timeouts) starts, and the request runs through the route's middleware, then its handler: -->
Laravel이 라우트를 찾으면 해당 라우트의 [timeout](routing.md#timeouts)가 시작되고, 요청은 라우트의 미들웨어를 거친 다음 핸들러를 거칩니다:

<!--
1. **The route file's middleware group.** Routes in `routes/web.go` run the middleware in the `web` [middleware group](middleware.md#laravels-default-middleware), which decrypt cookies, start the session, and check the CSRF token. Your application also adds session authentication and the Inertia middleware to the `web` group in `bootstrap/app.go`. Routes in `routes/api.go` run the `api` middleware group instead.
2. **The route's own middleware.** These are the [middleware you assign](middleware.md#assigning-middleware-to-routes) to the route or to a route group that contains it, such as `auth.Authenticate`.
3. **The handler.** Laravel reads the request's body first, so a body that's malformed or [too large](routing.md#request-limits) fails before your code sees it. Then your [handler](handlers.md) does your application's work and returns a `*web.Response`.

<a name="sending-the-response"></a>
-->
1. **라우트 파일의 미들웨어 그룹.** `routes/web.go`의 라우트는 `web` [middleware group](middleware.md#laravels-default-middleware)의 미들웨어를 실행합니다. 이 미들웨어는 쿠키를 복호화하고 세션을 시작하며 CSRF 토큰을 검사합니다. 애플리케이션은 `bootstrap/app.go`의 `web` 그룹에 세션 인증과 Inertia 미들웨어도 추가합니다. 반면 `routes/api.go`의 라우트는 `api` 미들웨어 그룹을 실행합니다.
2. **라우트 자체의 미들웨어.** `auth.Authenticate`처럼 라우트 또는 해당 라우트를 포함하는 라우트 그룹에 직접 할당하는 미들웨어입니다([middleware you assign](middleware.md#assigning-middleware-to-routes)).
3. **핸들러.** Laravel은 요청의 본문을 먼저 읽으므로, 본문 형식이 잘못되었거나 본문이 너무 큰 경우([too large](routing.md#request-limits)) 코드에서 본문을 처리하기 전에 실패합니다. 그다음 [handler](handlers.md)가 애플리케이션의 작업을 수행하고 `*web.Response`를 반환합니다.

<a name="sending-the-response"></a>
<!-- ### Sending the response -->
### Sending the response

<!-- The response travels back out through the route's middleware in reverse order, so each one may inspect or change its status, headers, and cookies. When a handler returns `web.Fail(err)` or panics, Laravel [renders the error](errors.md) as a response first. The route's middleware then see an ordinary response, such as a `404` or `500` page, the same as when the handler succeeds. -->
응답은 미들웨어를 역순으로 거치며 각 미들웨어가 상태, 헤더, 쿠키를 조사하거나 변경할 수 있습니다. 핸들러가 `web.Fail(err)`를 반환하거나 panic을 일으키면 먼저 오류를 응답으로 렌더링합니다([renders the error](errors.md)). 미들웨어는 성공 시와 마찬가지로 `404`나 `500` 같은 일반 응답을 받습니다.

<!-- If a middleware fails or panics instead, Laravel turns that into an error response too. One failing request never takes down the server. -->
미들웨어 자체의 실패나 panic도 오류 응답으로 변환합니다. 요청 하나의 실패가 서버를 중단시키지는 않습니다.

<!-- Once the outermost middleware returns, the kernel runs any registered [`laravel.OnFinish`](context.md#finish-callbacks) callbacks and writes the response. The session has been saved by then, so a [streamed response](responses.md#streamed-responses) or a file starts sending only after that. Finally, the kernel runs the functions the handler registered with [`r.AfterResponse`](context.md#running-work-after-the-response), and logs the request with its status and duration. -->
가장 바깥쪽 미들웨어가 반환되면 커널은 등록된 [`laravel.OnFinish`](context.md#finish-callbacks) 콜백을 실행하고 응답을 기록합니다. 이 시점에는 세션이 저장된 상태이므로 [streamed response](responses.md#streamed-responses) 또는 파일 전송은 그 후에 시작됩니다. 마지막으로 커널은 핸들러가 [`r.AfterResponse`](context.md#running-work-after-the-response)로 등록한 함수를 실행하고 요청의 상태와 소요 시간을 로그에 기록합니다.

<a name="shutting-down"></a>
<!-- ## Shutting down -->
## Shutting down

<!-- When the server receives `SIGTERM`, or you press Ctrl+C, it stops accepting new connections, closes open [event streams](responses.md#event-streams), and waits up to `SERVER_SHUTDOWN_TIMEOUT` (20 seconds by default) for requests, [ticks](tasks.md#ticks), and [background work](context.md#background-work) to finish before running ticks marked `RunOnShutdown`. To learn more, check out the deployment guide's section on [stopping gracefully](deployment.md#stopping-gracefully). -->
`SIGTERM`을 받거나 Ctrl+C를 누르면 새 연결 수락을 중단하고 열린 [event streams](responses.md#event-streams)를 닫습니다. `SERVER_SHUTDOWN_TIMEOUT`(기본 20초)까지 요청, [ticks](tasks.md#ticks), [background work](context.md#background-work)가 끝나기를 기다린 후 `RunOnShutdown` 틱을 실행합니다. 자세한 내용은 [stopping gracefully](deployment.md#stopping-gracefully)를 참고하세요.

<a name="where-your-startup-code-goes"></a>
<!-- ## Where your startup code goes -->
## Where your startup code goes

<!-- Packages take part in each step above through their `Register` method, which adds their routes, middleware, services, and commands, and can [check their setup](packages.md#checks-at-startup) when the application starts. Your application doesn't need a package of its own, because the options in `bootstrap/app.go` have the same hooks, such as `Configure`, `Register`, `Middleware`, and `Services`, and Laravel always applies them after every package. Put your application's own startup code there. -->
패키지는 `Register`로 라우트, 미들웨어, 서비스, 명령어를 추가하고 시작 시 설정을 확인하며([check their setup](packages.md#checks-at-startup)) 각 단계에 참여합니다. `bootstrap/app.go` 옵션에도 `Configure`, `Register`, `Middleware`, `Services` 같은 훅이 있으므로 애플리케이션 자체 패키지는 필요하지 않습니다. 이 훅은 항상 모든 패키지 다음에 적용되므로 자체 시작 코드를 여기에 두세요.

<!-- If you write a Laravel package that you want to publish and share with the community, you'll implement `Register` to read the package's settings from the environment, add its routes, middleware, and commands, and do anything else your application would do in `bootstrap/app.go`. The [package development guide](packages.md) shows you how. -->
커뮤니티에 공개할 Laravel 패키지는 `Register`에서 환경 설정을 읽고 라우트, 미들웨어, 명령어 등 `bootstrap/app.go`에서 하던 작업을 구현합니다. 방법은 [package development guide](packages.md)를 참고하세요.
