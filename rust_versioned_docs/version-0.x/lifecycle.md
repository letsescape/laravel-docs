<!-- # Request Lifecycle -->
# Request Lifecycle

- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Creating the application](#creating-the-application)
    - [Booting](#booting)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Where your startup code goes](#focus-on-service-providers)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- You feel more confident with a tool when you understand how it works. This guide gives you a high-level tour of a Laravel application: how it starts, what happens to a request on its way to your handler, and how the response gets back to the browser. Along the way, you'll see where to register services, add middleware, and handle errors. If some of the terms are new, don't worry. Each one links to the guide that covers it, and a rough picture of the whole is enough to start. -->
도구의 동작 방식을 이해하면 더 자신 있게 사용할 수 있습니다. 이 가이드는 Laravel 애플리케이션이 시작되는 과정, 요청이 핸들러에 도달하기까지의 과정, 응답이 브라우저로 돌아가는 과정을 개괄적으로 설명합니다. 그 과정에서 서비스를 등록하고 미들웨어를 추가하며 오류를 처리하는 위치를 알아봅니다. 낯선 용어가 있어도 걱정하지 마세요. 각 용어에는 해당 가이드 링크가 있으며, 처음에는 전체 흐름을 대략 파악하는 것으로 충분합니다.

<a name="starting-up"></a>
<!-- ## Starting up -->
## Starting up

<a name="creating-the-application"></a>
<!-- ### Creating the application -->
### Creating the application

<!-- You describe your application in `src/app.rs`, where the `configure` function calls `Application::configure()`. The builder collects your providers, routes, middleware, and other settings, but nothing runs yet. The `main` function in `src/main.rs` calls `run` on the builder: -->
애플리케이션은 `src/app.rs`에서 정의하며, 이 파일의 `configure` 함수가 `Application::configure()`를 호출합니다. 빌더는 프로바이더, 라우트, 미들웨어와 기타 설정을 모으지만 아직 실행하지는 않습니다. `src/main.rs`의 `main` 함수가 빌더의 `run`을 호출합니다.

```rust
use std::process::ExitCode;

fn main() -> ExitCode {
    app::configure().run()
}
```

<!-- Your tests build the same application through `app::testing::create` in `src/testing.rs`. -->
테스트는 `src/testing.rs`의 `app::testing::create`를 통해 같은 애플리케이션을 구성합니다.

<!-- Whether your application is serving requests or running a test, Laravel puts it together in this order: -->
요청을 처리하든 테스트를 실행하든 Laravel은 다음 순서로 애플리케이션을 구성합니다.

<!--
1. **Configuration.** Laravel reads your environment variables and `.env` file. [Service providers](packages.md#service-providers) set their defaults, then your [configuration files](configuration.md#config-files) run, so your values override a package's.
2. **Providers register.** Each package's provider registers its services and adds its routes, middleware, commands, and other definitions.
3. **Your application registers.** Laravel finds your [`#[singleton]` and `#[bind]` services](container.md#service-functions), listeners, and commands. Then your `with_services`, `with_routing`, `with_middleware`, and other callbacks in `src/app.rs` run, after every provider.
4. **Laravel checks the result.** A mistake such as an invalid environment variable, two routes that conflict, or a task scheduled for a command that doesn't exist stops the application.
-->
1. **설정.** Laravel이 환경 변수와 `.env` 파일을 읽습니다. [Service providers](packages.md#service-providers)가 기본값을 설정한 다음 [configuration files](configuration.md#config-files)가 실행되므로 애플리케이션의 값이 패키지의 값을 덮어씁니다.
2. **프로바이더 등록.** 각 패키지의 프로바이더가 서비스를 등록하고 라우트, 미들웨어, 명령어와 기타 정의를 추가합니다.
3. **애플리케이션 등록.** Laravel이 [`#[singleton]` and `#[bind]` services](container.md#service-functions), 리스너와 명령어를 찾습니다. 모든 프로바이더가 실행된 다음 `src/app.rs`의 `with_services`, `with_routing`, `with_middleware`와 기타 콜백이 실행됩니다.
4. **결과 검사.** 잘못된 환경 변수, 충돌하는 두 라우트, 존재하지 않는 명령어에 예약된 태스크 같은 오류가 있으면 애플리케이션이 중지됩니다.

<a name="booting"></a>
<!-- ### Booting -->
### Booting

<!-- Next, the application boots. Every provider's `boot` method runs, followed by the `booted` callbacks in `src/app.rs`. The application boots once, before it serves its first request or runs a command, and every request and command after that shares its [services](container.md#services-are-shared). If a boot hook returns an error, the application stops before it handles anything. -->
다음으로 애플리케이션이 부팅됩니다. 모든 프로바이더의 `boot` 메서드가 실행된 뒤 `src/app.rs`의 `booted` 콜백이 실행됩니다. 애플리케이션은 첫 요청을 처리하거나 명령어를 실행하기 전에 한 번 부팅되며, 이후의 모든 요청과 명령어는 [services](container.md#services-are-shared)를 공유합니다. 부트 훅이 오류를 반환하면 애플리케이션은 아무것도 처리하기 전에 중지됩니다.

<!-- Booting doesn't build your services. Laravel builds each one the first time something asks for it, such as a handler's `Inject<T>` argument, and shares it from then on. -->
부팅 과정에서 서비스가 생성되지는 않습니다. Laravel은 핸들러의 `Inject<T>` 인수 등에서 서비스를 처음 요청할 때 각 서비스를 생성하고 이후부터 공유합니다.

<!-- Once the application boots, `run` serves it, on `127.0.0.1:8000` by default. When you name a [console command](console.md), such as `laravel route:list`, `run` runs that command instead, with the same configuration and services. -->
애플리케이션이 부팅되면 `run`이 기본 주소인 `127.0.0.1:8000`에서 요청을 처리합니다. `laravel route:list`와 같은 [console command](console.md)를 지정하면 `run`은 같은 설정과 서비스를 사용해 해당 명령어를 실행합니다.

<a name="handling-a-request"></a>
<!-- ## Handling a request -->
## Handling a request

<a name="the-kernel"></a>
<!-- ### The kernel -->
### The kernel

<!-- Every request first enters Laravel's HTTP kernel. To the server, the kernel is your whole application: it receives a request and returns a response. The kernel removes forwarded headers unless the request came through a [trusted proxy](middleware.md#trusting-proxies). It gives the request a [request ID](logging.md#request-ids) for your logs, and a [context](context.md), which helpers such as `laravel::config()` and `laravel::url::route` read. -->
모든 요청은 먼저 Laravel의 HTTP 커널로 들어갑니다. 서버에서 볼 때 커널은 요청을 받아 응답을 반환하는 애플리케이션 전체입니다. 커널은 요청이 [trusted proxy](middleware.md#trusting-proxies)를 거치지 않았다면 전달 헤더를 제거합니다. 로그에 사용할 [request ID](logging.md#request-ids)와 `laravel::config()`, `laravel::url::route` 같은 헬퍼가 읽는 [context](context.md)를 요청에 부여합니다.

<a name="global-middleware-and-routing"></a>
<!-- ### Global middleware and routing -->
### Global middleware and routing

<!-- Next, the request passes through the global [middleware](middleware.md), which run on every request. They reject hosts your application doesn't serve, answer CORS requests, and trim the strings in form input. They run before routing, so [method spoofing](routing.md#form-method-spoofing) can turn an HTML form's `POST` into the `PUT` or `DELETE` your route expects. -->
다음으로 요청은 모든 요청에서 실행되는 전역 [middleware](middleware.md)를 통과합니다. 전역 미들웨어는 애플리케이션이 제공하지 않는 호스트를 거부하고, CORS 요청에 응답하며, 폼 입력 문자열의 앞뒤 공백을 제거합니다. 라우팅 전에 실행되므로 [method spoofing](routing.md#form-method-spoofing)을 통해 HTML 폼의 `POST`를 라우트에서 기대하는 `PUT`이나 `DELETE`로 바꿀 수 있습니다.

<!-- Then the router finds the route that matches the request. If no route matches, Laravel serves the matching file from `public/`. If no file matches either, your fallback route handles the request, or the response is a `404`. -->
그런 다음 라우터가 요청과 일치하는 라우트를 찾습니다. 일치하는 라우트가 없으면 Laravel이 `public/`에서 일치하는 파일을 제공합니다. 파일도 없으면 폴백 라우트가 요청을 처리하며, 폴백 라우트가 없으면 `404` 응답을 반환합니다.

<a name="the-route"></a>
<!-- ### The route -->
### The route

<!-- The matched route runs its middleware, then its handler: -->
일치하는 라우트는 미들웨어를 실행한 다음 핸들러를 실행합니다.

<!--
1. **The route file's middleware group.** Routes in `src/routes/web.rs` run the middleware in the `web` [middleware group](middleware.md#laravels-default-middleware), which decrypt cookies, start the session, and check the CSRF token. Your application also adds `HandleInertiaRequests` to the `web` group, which shares data with your Inertia pages. Routes in `src/routes/api.rs` run the `api` middleware group instead, which has no middleware until you add some, so API routes have no session or cookies.
2. **The route's own middleware.** These are the [middleware you assign](middleware.md#assigning-middleware-to-routes) to the route or to a route group that contains it, such as `Authenticate`.
3. **The handler.** It does your application's work and returns a response.
-->
1. **라우트 파일의 미들웨어 그룹.** `src/routes/web.rs`의 라우트는 쿠키를 복호화하고 세션을 시작하며 CSRF 토큰을 검사하는 `web` [middleware group](middleware.md#laravels-default-middleware)을 실행합니다. 애플리케이션은 Inertia 페이지와 데이터를 공유하는 `HandleInertiaRequests`도 `web` 그룹에 추가합니다. `src/routes/api.rs`의 라우트는 `api` 미들웨어 그룹을 실행하며, 직접 추가하기 전에는 미들웨어가 없으므로 API 라우트에는 세션이나 쿠키가 없습니다.
2. **라우트 자체의 미들웨어.** `Authenticate`처럼 라우트나 해당 라우트를 포함한 라우트 그룹에 할당하는 [middleware you assign](middleware.md#assigning-middleware-to-routes)입니다.
3. **핸들러.** 애플리케이션의 작업을 수행하고 응답을 반환합니다.

<a name="sending-the-response"></a>
<!-- ### Sending the response -->
### Sending the response

<!-- The response travels back out through the route's middleware in reverse order, so each one may inspect or change it. When a handler returns an error or panics, Laravel [renders the error](errors.md) as a response first. The route's middleware then see an ordinary response, such as a `404` or `500` page, the same as when the handler succeeds. -->
응답은 라우트의 미들웨어를 역순으로 통과하므로 각 미들웨어가 응답을 검사하거나 변경할 수 있습니다. 핸들러가 오류를 반환하거나 패닉을 일으키면 Laravel은 먼저 [renders the error](errors.md)를 통해 오류를 응답으로 렌더링합니다. 그러면 라우트 미들웨어는 핸들러가 성공했을 때처럼 `404`나 `500` 페이지 등의 일반 응답을 받습니다.

<!-- If a middleware fails or panics instead, the kernel turns that into an error response too. One failing request never takes down the server. Finally, the kernel logs the request with its status and duration and sends the response. -->
미들웨어가 실패하거나 패닉을 일으킨 경우에도 커널이 오류 응답으로 변환합니다. 요청 하나가 실패해도 서버 전체가 중지되지는 않습니다. 마지막으로 커널이 상태와 소요 시간을 포함해 요청을 로그에 기록하고 응답을 보냅니다.

<a name="focus-on-service-providers"></a>
<!-- ## Where your startup code goes -->
## Where your startup code goes

<!-- Packages take part in each step above through a service provider, which adds their services, routes, middleware, and commands, and can check its setup when the application boots. Your application doesn't need a provider of its own, because `src/app.rs` has the same hooks, such as `with_services` and `booted`, and they always run after every package's provider. Put your application's own startup code there. -->
패키지는 서비스 프로바이더를 통해 위의 각 단계에 참여합니다. 프로바이더는 서비스, 라우트, 미들웨어와 명령어를 추가하고 애플리케이션 부팅 시 설정을 검사할 수 있습니다. `src/app.rs`에 `with_services`, `booted` 같은 동일한 훅이 있고 항상 모든 패키지의 프로바이더 뒤에 실행되므로 애플리케이션 자체의 프로바이더는 필요하지 않습니다. 애플리케이션의 시작 코드는 이곳에 작성하세요.

<!-- If you write a Laravel Rust package that you want to publish and share with the community, you'll use a service provider to set its configuration defaults, add its routes, middleware, and commands, and do anything else your application would do in `src/app.rs`. The [package development guide](packages.md#service-providers) shows you how, and lists each builder with its `src/app.rs` counterpart. -->
커뮤니티에 공개하고 공유할 Laravel Rust 패키지를 작성한다면 서비스 프로바이더로 기본 설정값을 지정하고 라우트, 미들웨어, 명령어를 추가하며, 애플리케이션의 `src/app.rs`에서 할 수 있는 다른 작업을 수행합니다. [package development guide](packages.md#service-providers)는 그 방법과 각 빌더에 대응하는 `src/app.rs` 항목을 설명합니다.
