<!-- # Request Lifecycle -->
# Request Lifecycle

<!--
- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Creating the application](#creating-the-application)
    - [Booting](#booting)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Focus on service providers](#focus-on-service-providers)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Creating the application](#creating-the-application)
    - [Booting](#booting)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Focus on service providers](#focus-on-service-providers)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- You feel more confident with a tool when you understand how it works. This guide gives you a high-level tour of a Laravel application: how it starts, what happens to a request on its way to your handler, and how the response gets back to the browser. Along the way, you'll see where to register services, add middleware, and handle errors. If some of the terms are new, don't worry. Each one links to the guide that covers it, and a rough picture of the whole is enough to start. -->
도구의 작동 방식을 이해하면 더 자신 있게 사용할 수 있습니다. 이 가이드에서는 Laravel 애플리케이션의 전반적인 흐름을 살펴봅니다. 애플리케이션이 어떻게 시작되는지, 요청이 핸들러에 도달하기까지 어떤 과정을 거치는지, 응답이 브라우저로 어떻게 돌아가는지 알아봅니다. 그 과정에서 서비스를 등록하고, 미들웨어를 추가하고, 오류를 처리하는 위치도 확인할 수 있습니다. 낯선 용어가 있더라도 걱정하지 마세요. 각 용어에는 해당 내용을 다루는 가이드로 연결되는 링크가 있으며, 처음에는 전체적인 흐름을 대략 파악하는 것만으로 충분합니다.

<a name="starting-up"></a>
<!-- ## Starting up -->
## Starting up

<a name="creating-the-application"></a>
<!-- ### Creating the application -->
### Creating the application

<!-- You describe your application in `src/app.rs`, where the `configure` function calls `Application::configure()`. The builder collects your providers, routes, middleware, and other settings, but nothing runs yet. The `main` function in `src/main.rs` calls `run` on the builder: -->
`src/app.rs`에서 애플리케이션을 정의하며, 여기서 `configure` 함수가 `Application::configure()`를 호출합니다. 빌더는 프로바이더, 라우트, 미들웨어 및 기타 설정을 수집하지만, 아직 아무것도 실행하지 않습니다. `src/main.rs`의 `main` 함수는 빌더에서 `run`를 호출합니다:

```rust
use std::process::ExitCode;

fn main() -> ExitCode {
    app::configure().run()
}
```

<!-- Your tests call `create` instead, through the `app::create` function in `src/app.rs`. Either way, Laravel puts the application together in this order: -->
테스트에서는 대신 `src/app.rs`의 `app::create` 함수를 통해 `create`를 호출합니다. 어느 쪽이든 Laravel은 다음 순서로 애플리케이션을 구성합니다:

<!--
1. **Configuration.** Laravel reads your environment variables and `.env` file. [Service providers](providers.md) set their defaults, then your [config files](configuration.md#config-files) run, so your values override a package's.
2. **Providers register.** Each package's provider registers its services and adds its routes, middleware, commands, and other definitions.
3. **Your application registers.** Laravel finds your [service functions](container.md#service-functions), listeners, and commands. Then your `with_services`, `with_routing`, `with_middleware`, and other callbacks in `src/app.rs` run, after every provider.
4. **Laravel checks the result.** A mistake such as an invalid environment variable, two routes that conflict, or a task scheduled for a command that doesn't exist stops the application, and the error lists every problem of its kind.
-->
1. **설정.** Laravel은 환경 변수와 `.env` 파일을 읽습니다. [Service providers](providers.md)에서 기본값을 설정한 다음 [config files](configuration.md#config-files)이 실행되므로, 사용자가 지정한 값이 패키지의 값을 덮어씁니다.
2. **프로바이더 등록.** 각 패키지의 프로바이더가 서비스를 등록하고 라우트, 미들웨어, 명령 및 기타 정의를 추가합니다.
3. **애플리케이션 등록.** Laravel이 [service functions](container.md#service-functions), 리스너 및 명령을 찾습니다. 그런 다음 모든 프로바이더가 실행된 후에 `src/app.rs`의 `with_services`, `with_routing`, `with_middleware` 및 기타 콜백이 실행됩니다.
4. **Laravel의 결과 확인.** 유효하지 않은 환경 변수, 서로 충돌하는 두 라우트, 존재하지 않는 명령에 대해 예약된 작업 등의 실수가 있으면 애플리케이션이 중지되며, 오류에는 같은 유형의 모든 문제가 나열됩니다.

<!-- These steps run in every test too, so a mistake in your routes fails your test suite instead of a request in production. -->
이 단계들은 모든 테스트에서도 실행되므로, 라우트에 실수가 있으면 프로덕션에서 요청이 실패하는 대신 테스트 스위트가 실패합니다.

<a name="booting"></a>
<!-- ### Booting -->
### Booting

<!-- Next, the application boots. Every provider's `boot` method runs, followed by the `booted` callbacks in `src/app.rs`. The application boots once, before it serves its first request or runs a command, and every request and command after that shares its [services](container.md#services-are-shared). If a boot hook returns an error, the application stops before it handles anything. -->
다음으로 애플리케이션이 부팅됩니다. 모든 프로바이더의 `boot` 메서드가 실행된 후, `src/app.rs`의 `booted` 콜백이 실행됩니다. 애플리케이션은 첫 요청을 처리하거나 명령을 실행하기 전에 한 번 부팅되며, 이후의 모든 요청과 명령은 애플리케이션의 [services](container.md#services-are-shared)를 공유합니다. 부팅 훅이 오류를 반환하면 애플리케이션은 아무것도 처리하기 전에 중지됩니다.

<!-- Booting doesn't build your services. Laravel builds each one the first time something asks for it, such as a handler's `Inject<T>` argument, and shares it from then on. -->
부팅 시에는 서비스가 생성되지 않습니다. Laravel은 핸들러의 `Inject<T>` 인수처럼 무언가가 서비스를 처음 요청할 때 각 서비스를 생성하고, 그 이후로는 해당 서비스를 공유합니다.

<!-- Once the application boots, `run` serves it, on `127.0.0.1:8000` by default. When you name a [console command](console.md), such as `cargo run -- route:list`, `run` runs that command instead, with the same configuration and services. -->
애플리케이션이 부팅되면 `run`가 기본적으로 `127.0.0.1:8000`에서 애플리케이션을 제공합니다. `cargo run -- route:list` 같은 [console command](console.md)를 지정하면 `run`는 동일한 설정과 서비스를 사용해 해당 명령을 대신 실행합니다.

<a name="handling-a-request"></a>
<!-- ## Handling a request -->
## Handling a request

<a name="the-kernel"></a>
<!-- ### The kernel -->
### The kernel

<!-- Every request first enters Laravel's HTTP kernel. To the server, the kernel is your whole application: it receives a request and returns a response. The kernel removes forwarded headers unless the request came through a [trusted proxy](middleware.md#trusting-proxies). It gives the request a [request ID](logging.md#request-ids) for your logs, and a [context](context.md), which helpers such as `laravel::config()` and `laravel::url::route` read. -->
모든 요청은 먼저 Laravel의 HTTP 커널로 들어옵니다. 서버 관점에서 커널은 애플리케이션 전체입니다. 요청을 받고 응답을 반환합니다. 커널은 요청이 [trusted proxy](middleware.md#trusting-proxies)를 거쳐 들어온 경우가 아니면 전달 헤더를 제거합니다. 커널은 요청에 로그용 [request ID](logging.md#request-ids) 및 `laravel::config()`와 `laravel::url::route` 같은 헬퍼가 읽는 [context](context.md)를 부여합니다.

<a name="global-middleware-and-routing"></a>
<!-- ### Global middleware and routing -->
### Global middleware and routing

<!-- Next, the request passes through the global [middleware](middleware.md), which run on every request. They reject hosts your application doesn't serve, answer CORS requests, and trim the strings in form input. They run before routing, so [method spoofing](routing.md#form-method-spoofing) can turn an HTML form's `POST` into the `PUT` or `DELETE` your route expects. -->
다음으로 요청은 모든 요청에서 실행되는 전역 [middleware](middleware.md)를 통과합니다. 이들은 애플리케이션이 서비스하지 않는 호스트를 거부하고, CORS 요청에 응답하며, 폼 입력 문자열의 앞뒤 공백을 제거합니다. 라우팅 전에 실행되므로 [method spoofing](routing.md#form-method-spoofing)을 통해 HTML 폼의 `POST`를 라우트가 기대하는 `PUT` 또는 `DELETE`로 바꿀 수 있습니다.

<!-- Then the router finds the route that matches the request. If no route matches, Laravel serves the matching file from `public/`. If no file matches either, your fallback route handles the request, or the response is a `404`. -->
그런 다음 라우터는 요청과 일치하는 라우트를 찾습니다. 일치하는 라우트가 없으면 Laravel은 `public/`에서 일치하는 파일을 제공합니다. 일치하는 파일도 없으면 폴백 라우트가 요청을 처리하거나, `404` 응답이 반환됩니다.

<a name="the-route"></a>
<!-- ### The route -->
### The route

<!-- The matched route runs its middleware, then its handler: -->
일치한 라우트는 미들웨어를 실행한 다음 핸들러를 실행합니다:

<!--
1. **The route file's group.** Routes in your web route file run the `web` group, which decrypts cookies, starts the session, and checks the CSRF token. In the skeleton, the group also shares data with your Inertia pages. Routes in your API route file run the `api` group.
2. **The route's own middleware.** These are the [middleware you assign](middleware.md#assigning-middleware-to-routes) to the route or to a route group that contains it, such as `Authenticate`.
3. **The handler.** It does your application's work and returns a response.

<a name="sending-the-response"></a>
-->
1. **라우트 파일의 그룹.** 웹 라우트 파일의 라우트는 `web` 그룹을 실행합니다. 이 그룹은 쿠키를 복호화하고, 세션을 시작하며, CSRF 토큰을 확인합니다. 스켈레톤에서는 이 그룹이 Inertia 페이지와 데이터를 공유하기도 합니다. API 라우트 파일의 라우트는 `api` 그룹을 실행합니다.
2. **라우트 자체의 미들웨어.** `Authenticate`처럼 라우트 또는 해당 라우트가 속한 라우트 그룹에 [middleware you assign](middleware.md#assigning-middleware-to-routes)입니다.
3. **핸들러.** 애플리케이션의 작업을 수행하고 응답을 반환합니다.

<a name="sending-the-response"></a>
<!-- ### Sending the response -->
### Sending the response

<!-- The response travels back out through the route's middleware in reverse order, so each one may inspect or change it. When a handler returns an error or panics, Laravel [renders the error](errors.md) as a response first, so the route's middleware see a finished response, as they would for any other. -->
응답은 라우트의 미들웨어를 역순으로 거쳐 돌아가므로 각 미들웨어는 응답을 검사하거나 변경할 수 있습니다. 핸들러가 오류를 반환하거나 패닉을 일으키면 Laravel은 먼저 응답으로 [renders the error](errors.md). 따라서 라우트의 미들웨어는 다른 응답과 마찬가지로 완성된 응답을 받습니다.

<!-- The kernel renders any error or panic that reaches it the same way, so one failing request never takes down the server. Finally, the kernel logs the request with its status and duration and sends the response. -->
커널은 자신에게 도달한 모든 오류나 패닉을 같은 방식으로 렌더링하므로 요청 하나가 실패해도 서버가 중단되는 일은 없습니다. 마지막으로 커널은 요청의 상태와 처리 시간을 함께 로그에 기록하고 응답을 보냅니다.

<a name="focus-on-service-providers"></a>
<!-- ## Focus on service providers -->
## Focus on service providers

<!-- Packages take part in each step above through a service provider, which adds their services, routes, middleware, and commands, and can check its setup when the application boots. Your application doesn't need a provider of its own, because `src/app.rs` has the same hooks, such as `with_services` and `booted`, and they always run after every package's provider. Put your application's own startup code there. [Service providers](providers.md) lists each hook and its `src/app.rs` counterpart. -->
패키지는 서비스 프로바이더를 통해 위의 각 단계에 참여합니다. 서비스 프로바이더는 패키지의 서비스, 라우트, 미들웨어, 명령을 추가하며, 애플리케이션이 부팅될 때 설정을 확인할 수 있습니다. `src/app.rs`에는 `with_services` 및 `booted`와 같은 동일한 훅이 있고, 이 훅은 항상 모든 패키지의 프로바이더가 실행된 후에 실행되므로 애플리케이션에 자체 프로바이더가 필요하지 않습니다. 애플리케이션 자체의 시작 코드를 그곳에 넣으세요. [Service providers](providers.md)에는 각 훅과 그에 대응하는 `src/app.rs` 항목이 나열되어 있습니다.
