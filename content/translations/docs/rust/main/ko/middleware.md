<!-- # Middleware -->
# Middleware

<!--
- [Introduction](#introduction)
- [Defining middleware](#defining-middleware)
    - [Middleware arguments](#middleware-arguments)
    - [Middleware and responses](#middleware-and-responses)
    - [Middleware are types](#middleware-are-types)
- [Registering middleware](#registering-middleware)
    - [Global middleware](#global-middleware)
    - [Assigning middleware to routes](#assigning-middleware-to-routes)
    - [Middleware groups](#middleware-groups)
    - [Excluding middleware](#excluding-middleware)
    - [Ordering](#ordering)
- [Middleware parameters](#middleware-parameters)
- [Laravel's default middleware](#laravels-default-middleware)
    - [Customizing the defaults](#customizing-the-defaults)
    - [Trusting proxies](#trusting-proxies)
    - [Trusting hosts](#trusting-hosts)
- [Limits](#limits)
    - [Body size](#body-size)
    - [Timeouts](#timeouts)
- [Rate limiting](#rate-limiting)
- [Cache headers](#cache-headers)
- [Tower layers](#tower-layers)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Defining middleware](#defining-middleware)
    - [Middleware arguments](#middleware-arguments)
    - [Middleware and responses](#middleware-and-responses)
    - [Middleware are types](#middleware-are-types)
- [Registering middleware](#registering-middleware)
    - [Global middleware](#global-middleware)
    - [Assigning middleware to routes](#assigning-middleware-to-routes)
    - [Middleware groups](#middleware-groups)
    - [Excluding middleware](#excluding-middleware)
    - [Ordering](#ordering)
- [Middleware parameters](#middleware-parameters)
- [Laravel's default middleware](#laravels-default-middleware)
    - [Customizing the defaults](#customizing-the-defaults)
    - [Trusting proxies](#trusting-proxies)
    - [Trusting hosts](#trusting-hosts)
- [Limits](#limits)
    - [Body size](#body-size)
    - [Timeouts](#timeouts)
- [Rate limiting](#rate-limiting)
- [Cache headers](#cache-headers)
- [Tower layers](#tower-layers)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Middleware inspect and filter the HTTP requests that enter your application. For example, the `Authenticate` middleware sends guests to your login page, and lets logged-in users through to your handler. -->
미들웨어는 애플리케이션으로 들어오는 HTTP 요청을 검사하고 필터링합니다. 예를 들어, `Authenticate` 미들웨어는 비로그인 사용자를 로그인 페이지로 보내고, 로그인한 사용자는 핸들러로 통과시킵니다.

<!-- Each middleware wraps the rest of your application. It sees the request on the way in, may turn it away, and sees the response on the way out. Laravel's sessions, encrypted cookies, and CSRF protection are middleware too, and most applications [use them unchanged](#laravels-default-middleware). You may write your own as a single async function. -->
각 미들웨어는 애플리케이션의 나머지 부분을 감쌉니다. 들어오는 요청을 확인하고 거부할 수 있으며, 나가는 응답도 확인합니다. Laravel의 세션, 암호화된 쿠키, CSRF 보호도 미들웨어이며, 대부분의 애플리케이션은 [use them unchanged](#laravels-default-middleware). 하나의 비동기 함수로 직접 미들웨어를 작성할 수도 있습니다.

<a name="defining-middleware"></a>
<!-- ## Defining middleware -->
## Defining middleware

<!-- A middleware is an async function marked with `#[middleware]`. It receives the request and `next`, the rest of the application, and returns the response. You may keep your middleware in `src/http/middleware`: -->
미들웨어는 `#[middleware]`로 표시된 비동기 함수입니다. 요청과 애플리케이션의 나머지 부분인 `next`를 받아 응답을 반환합니다. 미들웨어를 `src/http/middleware`에 둘 수 있습니다:

```rust
use laravel::http::{Next, Request, Response, middleware};

#[middleware]
pub async fn ensure_token_is_valid(request: Request, next: Next) -> laravel::Result<Response> {
    if request.header("x-api-token") != Some("my-secret-token") {
        laravel::abort!(403);
    }

    Ok(next.run(request).await)
}
```

<!-- If the token doesn't match, the middleware aborts with a [rendered](errors.md) `403`. Otherwise, `next.run(request)` passes the request deeper into the application. A middleware that never fails may return `Response` instead of `laravel::Result<Response>`. -->
토큰이 일치하지 않으면 미들웨어는 [rendered](errors.md) `403`으로 처리를 중단합니다. 그렇지 않으면 `next.run(request)`이 요청을 애플리케이션의 더 안쪽으로 전달합니다. 실패하지 않는 미들웨어는 `laravel::Result<Response>` 대신 `Response`를 반환할 수 있습니다.

<!--
> [!NOTE]
> This example only reads a header. To read body input in middleware, [load it first](requests.md#input-in-middleware).
-->
> [!NOTE]
> 이 예제는 헤더만 읽습니다. 미들웨어에서 본문 입력을 읽으려면 [load it first](requests.md#input-in-middleware).

<a name="middleware-arguments"></a>
<!-- ### Middleware arguments -->
### Middleware arguments

<!-- A middleware may ask for the same arguments a handler does: [services](container.md), [config sections](configuration.md#your-own-config-sections), [route parameters](routing.md#route-parameters), or the logged-in user. Put these arguments before `request`. This middleware logs which user made each request: -->
미들웨어는 핸들러와 동일한 인수를 요청할 수 있습니다. [services](container.md), [config sections](configuration.md#your-own-config-sections), [route parameters](routing.md#route-parameters) 또는 로그인한 사용자가 이에 해당합니다. 이러한 인수는 `request` 앞에 두세요. 이 미들웨어는 각 요청을 보낸 사용자를 로그에 기록합니다:

```rust
use laravel::auth::Auth;
use laravel::http::{Next, Request, Response, middleware};

#[middleware]
pub async fn log_user(auth: Auth<User>, request: Request, next: Next) -> laravel::Result<Response> {
    if let Some(user) = auth.user().await? {
        tracing::info!(user.id = user.id, path = request.path(), "Handling request");
    }

    Ok(next.run(request).await)
}
```

<!-- Global middleware run before routing and before the session starts, so they can't ask for route parameters or the logged-in user. Attach a middleware like `log_user` to routes, or append it to the `web` group, as [Ordering](#ordering) explains. -->
전역 미들웨어는 라우팅 전과 세션 시작 전에 실행되므로 라우트 매개변수나 로그인한 사용자를 요청할 수 없습니다. [Ordering](#ordering)의 설명에 따라 `log_user`와 같은 미들웨어를 라우트에 연결하거나 `web` 그룹의 끝에 추가하세요.

<a name="middleware-and-responses"></a>
<!-- ### Middleware and responses -->
### Middleware and responses

<!-- Code before `next.run` runs before your handler, and code after it runs once the response is ready. This middleware measures how long handling took, and adds a `Server-Timing` header to the response: -->
`next.run` 앞의 코드는 핸들러보다 먼저 실행되고, 뒤의 코드는 응답이 준비되면 실행됩니다. 이 미들웨어는 처리에 걸린 시간을 측정하고 응답에 `Server-Timing` 헤더를 추가합니다:

```rust
use std::time::Instant;

use laravel::http::{HeaderValue, Next, Request, Response, middleware};

#[middleware]
pub async fn add_server_timing(request: Request, next: Next) -> laravel::Result<Response> {
    let started = Instant::now();

    let mut response = next.run(request).await;

    let timing = format!("app;dur={}", started.elapsed().as_millis());

    response.headers_mut().insert("server-timing", HeaderValue::try_from(timing)?);

    Ok(response)
}
```

<a name="middleware-are-types"></a>
<!-- ### Middleware are types -->
### Middleware are types

<!-- `#[middleware]` turns the function into a type of the same name. You attach `ensure_token_is_valid` by that name, and also [exclude](#excluding-middleware) it by that name, as in `without_middleware::<ensure_token_is_valid>()`. -->
`#[middleware]`는 함수를 같은 이름의 타입으로 변환합니다. `ensure_token_is_valid`는 해당 이름으로 연결하며, `without_middleware::<ensure_token_is_valid>()`처럼 해당 이름으로 [exclude](#excluding-middleware)하기도 합니다.

<!-- A middleware may also be a struct that implements the `Middleware` trait. Its `handle` method works like a `#[middleware]` function, and the struct's fields hold its settings. The framework's own middleware, such as `Throttle`, are structs, so they can offer builder methods: -->
미들웨어는 `Middleware` 트레이트를 구현하는 구조체일 수도 있습니다. 구조체의 `handle` 메서드는 `#[middleware]` 함수처럼 작동하며, 구조체의 필드에는 설정이 저장됩니다. `Throttle` 같은 프레임워크 자체 미들웨어는 구조체이므로 빌더 메서드를 제공할 수 있습니다:

```rust
use laravel::http::{Middleware, Next, Request, Response};

pub struct EnsureTokenIsValid {
    pub token: String,
}

impl Middleware for EnsureTokenIsValid {
    async fn handle(&self, request: Request, next: Next) -> laravel::Result<Response> {
        laravel::abort_unless(request.header("x-api-token") == Some(self.token.as_str()), 403)?;

        Ok(next.run(request).await)
    }
}
```

<a name="registering-middleware"></a>
<!-- ## Registering middleware -->
## Registering middleware

<a name="global-middleware"></a>
<!-- ### Global middleware -->
### Global middleware

<!-- To run a middleware on every HTTP request to your application, append it to the global middleware in `src/app.rs`: -->
애플리케이션으로 들어오는 모든 HTTP 요청에서 미들웨어를 실행하려면 `src/app.rs`에서 전역 미들웨어에 추가하세요:

```rust
use crate::http::middleware::ensure_token_is_valid;

Application::configure()
    .with_middleware(|middleware, _| {
        middleware.append(ensure_token_is_valid);
    })
```

<!-- `append` adds the middleware to the end of the global middleware, and `prepend` adds it to the beginning. The closure's second argument is your application's configuration, so you may add a middleware only in some environments: -->
`append`는 미들웨어를 전역 미들웨어의 끝에 추가하고, `prepend`는 맨 앞에 추가합니다. 클로저의 두 번째 인수는 애플리케이션 설정이므로, 특정 환경에서만 미들웨어를 추가할 수 있습니다:

```rust
.with_middleware(|middleware, config| {
    if config.app.debug {
        middleware.append(add_server_timing);
    }
})
```

<a name="assigning-middleware-to-routes"></a>
<!-- ### Assigning middleware to routes -->
### Assigning middleware to routes

<!-- Most middleware belong on some routes rather than all of them. To assign middleware to a route or a [route group](routing.md#route-groups), call `middleware` in your route file: -->
대부분의 미들웨어는 모든 라우트가 아닌 일부 라우트에 적용됩니다. 라우트 또는 [route group](routing.md#route-groups)에 미들웨어를 할당하려면 라우트 파일에서 `middleware`를 호출하세요:

```rust
use laravel::auth::Authenticate;

route.get("/profile", profile::show).middleware(Authenticate);

route.middleware(Authenticate).group(|route| {
    route.get("/settings", settings::show);
});
```

<!-- To assign several middleware at once, pass a tuple. They run in the order you list them: -->
여러 미들웨어를 한 번에 할당하려면 튜플을 전달하세요. 미들웨어는 나열한 순서대로 실행됩니다:

```rust
use laravel::auth::{Authenticate, EnsureEmailIsVerified};

route.get("/billing", billing::show).middleware((Authenticate, EnsureEmailIsVerified));
```

<a name="middleware-groups"></a>
<!-- ### Middleware groups -->
### Middleware groups

<!-- A `MiddlewareGroup` bundles several middleware into one value. Build it in a function, and attach it anywhere middleware go: -->
`MiddlewareGroup`는 여러 미들웨어를 하나의 값으로 묶습니다. 함수에서 이를 생성하고, 미들웨어를 적용할 수 있는 곳 어디에나 연결하세요:

```rust
use laravel::auth::{Authenticate, EnsureEmailIsVerified};
use laravel::http::MiddlewareGroup;

pub fn verified() -> MiddlewareGroup {
    MiddlewareGroup::new().with(Authenticate).with(EnsureEmailIsVerified)
}

pub fn routes(route: &mut Router) {
    route.prefix("/billing").middleware(verified()).group(|route| {
        // ...
    });
}
```

<!-- Laravel has two groups of its own, `web` and `api`, which run for the routes in your web and API route files. You may add to them in `src/app.rs`: -->
Laravel에는 자체 그룹인 `web`와 `api`가 있으며, 각각 웹 및 API 라우트 파일의 라우트에서 실행됩니다. `src/app.rs`에서 이 그룹에 미들웨어를 추가할 수 있습니다:

```rust
.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(add_server_timing);
    });

    middleware.api(|api| {
        api.prepend(ensure_token_is_valid);
    });
})
```

<a name="excluding-middleware"></a>
<!-- ### Excluding middleware -->
### Excluding middleware

<!-- To keep a group's middleware from running on one route, use `without_middleware`. It works for middleware from the `web` and `api` groups too, such as CSRF protection on a webhook: -->
특정 라우트에서 그룹의 미들웨어가 실행되지 않도록 하려면 `without_middleware`를 사용하세요. 웹훅의 CSRF 보호와 같이 `web` 및 `api` 그룹의 미들웨어에도 사용할 수 있습니다:

```rust
use laravel::http::middleware::PreventRequestForgery;

route
    .post("/webhooks/stripe", webhooks::stripe)
    .without_middleware::<PreventRequestForgery>();
```

<!-- To exclude a middleware from every route in a route group, including nested groups, call `without_middleware` before `group`: -->
중첩된 그룹을 포함하여 라우트 그룹의 모든 라우트에서 미들웨어를 제외하려면 `group` 전에 `without_middleware`를 호출하세요:

```rust
route.prefix("/webhooks").without_middleware::<PreventRequestForgery>().group(|route| {
    route.post("/stripe", webhooks::stripe);
    route.post("/github", webhooks::github);
});
```

<!-- `without_middleware` can't exclude global middleware, because they run before routing. To change a global middleware, [replace or remove](#customizing-the-defaults) it. -->
전역 미들웨어는 라우팅 전에 실행되므로 `without_middleware`로 제외할 수 없습니다. 전역 미들웨어를 변경하려면 해당 미들웨어에 [replace or remove](#customizing-the-defaults)를 사용하세요.

<a name="ordering"></a>
<!-- ### Ordering -->
### Ordering

<!-- Global middleware run first, then the route file's group, `web` or `api`, then the middleware of the route's groups, outermost first, and last the route's own. Within each of these, middleware run in the order you added them, and they see the response in reverse order on the way out. -->
전역 미들웨어가 먼저 실행되고, 그다음 라우트 파일의 그룹인 `web` 또는 `api`가 실행됩니다. 이어서 라우트가 속한 그룹의 미들웨어가 가장 바깥쪽 그룹부터 실행되고, 마지막으로 라우트 자체의 미들웨어가 실행됩니다. 각 단계에서 미들웨어는 추가한 순서대로 실행되며, 응답이 반환될 때는 역순으로 응답을 받습니다.

<!-- Global middleware run before routing, so they also run for requests that match no route. A middleware that needs the logged-in user or the session belongs on routes, or in the `web` group, where it runs after `StartSession`. -->
전역 미들웨어는 라우팅 전에 실행되므로 일치하는 라우트가 없는 요청에도 실행됩니다. 로그인한 사용자나 세션이 필요한 미들웨어는 라우트 또는 `web` 그룹에 배치해야 하며, 이곳에서는 `StartSession` 이후에 실행됩니다.

<a name="middleware-parameters"></a>
<!-- ## Middleware parameters -->
## Middleware parameters

<!-- Some middleware need a value from the route that uses them, such as the role a user must have. Put these parameters after `next`. Say each `User` has a `role`: -->
일부 미들웨어는 사용자에게 필요한 역할과 같이 해당 미들웨어를 사용하는 라우트에서 전달하는 값이 필요합니다. 이러한 매개변수는 `next` 뒤에 배치하세요. 각 `User`에 `role`가 있다고 가정해 보겠습니다:

```rust
use laravel::auth::Auth;
use laravel::http::{Next, Request, Response, middleware};

#[derive(Clone, Copy, PartialEq)]
pub enum Role {
    Editor,
    Admin,
}

#[middleware]
pub async fn ensure_role(auth: Auth<User>, request: Request, next: Next, role: Role) -> laravel::Result<Response> {
    let user = auth.user().await?;

    laravel::abort_unless(user.is_some_and(|user| user.role == role), 403)?;

    Ok(next.run(request).await)
}
```

<!-- Pass the parameters when you attach the middleware. `auth` comes from the request, like a handler's arguments, and `role` comes from the route: -->
미들웨어를 연결할 때 매개변수를 전달하세요. `auth`는 핸들러의 인수처럼 요청에서 가져오고, `role`는 라우트에서 가져옵니다:

```rust
route.put("/posts/{post}", posts::update).middleware(ensure_role(Role::Editor));
route.delete("/posts/{post}", posts::destroy).middleware(ensure_role(Role::Admin));
```

<!-- Each request gets its own clone of the parameters, so their types must implement `Clone`. To [exclude](#excluding-middleware) the middleware from a route, name it without its parameters: `without_middleware::<ensure_role>()`. -->
각 요청은 매개변수의 자체 복제본을 받으므로, 매개변수 타입은 `Clone`을 구현해야 합니다. 라우트에서 미들웨어를 [exclude](#excluding-middleware)하려면 매개변수 없이 이름만 지정하세요: `without_middleware::<ensure_role>()`.

<a name="laravels-default-middleware"></a>
<!-- ## Laravel's default middleware -->
## Laravel's default middleware

<!-- Laravel sets up the middleware most applications need, so sessions, cookies, and CSRF protection work from the first request: -->
Laravel은 대부분의 애플리케이션에 필요한 미들웨어를 설정하므로, 첫 요청부터 세션, 쿠키, CSRF 보호가 작동합니다:

<!--
| Middleware | Where | What it does |
| --- | --- | --- |
| Trusted proxies | Before all others | Removes `X-Forwarded-*` headers unless the request came through a [trusted proxy](#trusting-proxies). |
| `TrustHosts` | Global | Rejects requests for hosts your application doesn't serve. See [Trusting hosts](#trusting-hosts). |
| `HandleCors` | Global | Answers cross-origin requests to your API. See [CORS](routing.md#cors). |
| `SpoofMethods` | Global | Lets HTML forms send `PUT`, `PATCH`, and `DELETE`. See [Form method spoofing](routing.md#form-method-spoofing). |
| `TrimStrings` | Global | Trims whitespace from string input, except passwords. |
| `ConvertEmptyStringsToNull` | Global | Turns empty string input into `null`. |
| `EncryptCookies` | `web` | Encrypts the cookies you set and decrypts them when they come back. See [Cookies](cookies.md). |
| `StartSession` | `web` | Loads the [session](session.md) before the request and saves it after. |
| `PreventRequestForgery` | `web` | Rejects cross-site requests that change state. See [CSRF protection](csrf.md). |
-->
| 미들웨어 | 위치 | 기능 |
| --- | --- | --- |
| 신뢰할 수 있는 프록시 | 다른 모든 미들웨어보다 먼저 | 요청이 [trusted proxy](#trusting-proxies)을 통해 들어온 경우가 아니면 `X-Forwarded-*` 헤더를 제거합니다. |
| `TrustHosts` | 전역 | 애플리케이션이 서비스하지 않는 호스트에 대한 요청을 거부합니다. [Trusting hosts](#trusting-hosts)을 참조하세요. |
| `HandleCors` | 전역 | API에 대한 교차 출처 요청에 응답합니다. [CORS](routing.md#cors)을 참조하세요. |
| `SpoofMethods` | 전역 | HTML 폼에서 `PUT`, `PATCH`, `DELETE`을 전송할 수 있게 합니다. [Form method spoofing](routing.md#form-method-spoofing)을 참조하세요. |
| `TrimStrings` | 전역 | 비밀번호를 제외한 문자열 입력의 앞뒤 공백을 제거합니다. |
| `ConvertEmptyStringsToNull` | 전역 | 빈 문자열 입력을 `null`(으)로 변환합니다. |
| `EncryptCookies` | `web` | 설정한 쿠키를 암호화하고, 해당 쿠키가 다시 전송되어 오면 복호화합니다. [Cookies](cookies.md)를 참조하세요. |
| `StartSession` | `web` | 요청 전에 [session](session.md)을 로드하고 요청 후에 저장합니다. |
| `PreventRequestForgery` | `web` | 상태를 변경하는 크로스 사이트 요청을 거부합니다. [CSRF protection](csrf.md)를 참조하세요. |

<a name="customizing-the-defaults"></a>
<!-- ### Customizing the defaults -->
### Customizing the defaults

<!-- You may replace a default middleware with one configured differently, or remove it. `replace` and `remove` find the middleware wherever it is, in the global middleware or the `web` and `api` groups, and a replacement keeps the original's position: -->
기본 미들웨어를 다르게 구성한 미들웨어로 교체하거나 제거할 수 있습니다. `replace` 및 `remove`은 미들웨어가 전역 미들웨어에 있든 `web` 및 `api` 그룹에 있든 관계없이 찾아내며, 교체된 미들웨어는 원래 위치를 유지합니다:

```rust
use laravel::http::middleware::{ConvertEmptyStringsToNull, PreventRequestForgery, TrimStrings};

.with_middleware(|middleware, _| {
    middleware.replace(PreventRequestForgery::new().except(["webhooks/*"]));
    middleware.replace(TrimStrings::except(["secret"]));
    middleware.remove::<ConvertEmptyStringsToNull>();
})
```

<!-- Your `with_middleware` closure runs after every [service provider](providers.md) adds its middleware, so it may also remove a package's middleware. -->
`with_middleware` 클로저는 모든 [service provider](providers.md)이 미들웨어를 추가한 후에 실행되므로 패키지의 미들웨어도 제거할 수 있습니다.

<a name="trusting-proxies"></a>
<!-- ### Trusting proxies -->
### Trusting proxies

<!-- When your application runs behind a load balancer that terminates TLS, the load balancer describes the original request in `X-Forwarded-*` headers: the client's IP address, and whether it used HTTPS. Any client can send those headers, so Laravel ignores them unless the request came through a proxy you trust. Without a trusted proxy, `request.ip()` is your load balancer's address, and URLs start with `http://`. -->
애플리케이션이 TLS를 종료하는 로드 밸런서 뒤에서 실행되는 경우, 로드 밸런서는 `X-Forwarded-*` 헤더에 클라이언트의 IP 주소와 HTTPS 사용 여부 등 원래 요청에 관한 정보를 담습니다. 어떤 클라이언트든 이러한 헤더를 보낼 수 있으므로, Laravel은 신뢰하는 프록시를 통해 들어온 요청이 아니면 이 헤더를 무시합니다. 신뢰하는 프록시가 없으면 `request.ip()`은 로드 밸런서의 주소가 되고, URL은 `http://`로 시작합니다.

<!-- List your load balancer's IP addresses or networks in `src/app.rs`: -->
`src/app.rs`에 로드 밸런서의 IP 주소나 네트워크를 나열하세요:

```rust
.with_middleware(|middleware, _| {
    middleware.trust_proxies(["10.0.0.0/8"]);
})
```

<!-- If you don't know your load balancer's address, you may trust every proxy with `"*"`. The client's IP address is then the first one in `X-Forwarded-For`. -->
로드 밸런서의 주소를 모르는 경우 `"*"`을 사용하여 모든 프록시를 신뢰할 수 있습니다. 그러면 클라이언트의 IP 주소는 `X-Forwarded-For`의 첫 번째 주소가 됩니다.

<!--
> [!WARNING]
> Trust `"*"` only when your load balancer replaces any `X-Forwarded-For` header the client sent. Otherwise, the first address is whatever the client claims.
-->
> [!WARNING]
> 로드 밸런서가 클라이언트가 보낸 모든 `X-Forwarded-For` 헤더를 교체하는 경우에만 `"*"`을 신뢰하세요. 그렇지 않으면 첫 번째 주소는 클라이언트가 주장하는 주소가 됩니다.

<!-- On [Laravel Cloud](https://cloud.laravel.com), you don't need to configure anything. Unless you list proxies yourself, Laravel trusts every proxy there. -->
[Laravel Cloud](https://cloud.laravel.com)에서는 아무것도 구성할 필요가 없습니다. 프록시를 직접 나열하지 않으면 Laravel은 해당 환경에서 모든 프록시를 신뢰합니다.

<a name="trusting-hosts"></a>
<!-- ### Trusting hosts -->
### Trusting hosts

<!-- Laravel builds absolute URLs, such as password reset links, from the request's host, so a forged `Host` header could point those links at another site. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, and other hosts get a `400 Bad Request`. In the `local` and `testing` environments, it doesn't check hosts. -->
Laravel은 요청의 호스트를 기반으로 비밀번호 재설정 링크 같은 절대 URL을 생성하므로, 위조된 `Host` 헤더로 인해 이러한 링크가 다른 사이트를 가리킬 수 있습니다. 프로덕션에서 Laravel은 `APP_URL`에 있는 호스트와 그 하위 도메인에 대한 요청에만 응답하며, 다른 호스트는 `400 Bad Request`을 받습니다. `local` 및 `testing` 환경에서는 호스트를 확인하지 않습니다.

<!-- If your application also serves other hosts, list them. The list replaces the default, so include your `APP_URL`'s host too. `*.example.com` means every subdomain of `example.com`, but not `example.com` itself: -->
애플리케이션이 다른 호스트에서도 서비스를 제공한다면 해당 호스트를 목록에 나열하세요. 이 목록은 기본값을 대체하므로 `APP_URL`의 호스트도 포함하세요. `*.example.com`은 `example.com`의 모든 하위 도메인을 의미하지만, `example.com` 자체는 포함하지 않습니다:

```rust
.with_middleware(|middleware, _| {
    middleware.trust_hosts(["example.com", "*.example.com", "example.org"]);
})
```

<a name="limits"></a>
<!-- ## Limits -->
## Limits

<!-- Every route limits how large a request's body may be, and how long handling the request may take. The defaults suit most routes. Raise them on the routes that need more, such as an upload or an export. Each limit is a middleware that you may set globally, on a group, or on a single route, and the one closest to the route wins. -->
모든 라우트에는 요청 본문의 크기와 요청 처리 시간에 제한이 있습니다. 기본값은 대부분의 라우트에 적합합니다. 업로드나 내보내기처럼 더 큰 제한값이 필요한 라우트에서는 값을 늘리세요. 각 제한은 전역, 그룹 또는 개별 라우트에 설정할 수 있는 미들웨어이며, 라우트에 가장 가까운 설정이 우선 적용됩니다.

<a name="body-size"></a>
<!-- ### Body size -->
### Body size

<!-- A body read into memory, such as JSON or a form, may be up to 2 MB. A multipart form, whose files stream to disk, may be up to 16 MB. A larger body gets a `413 Content Too Large` response before the route's middleware and handler run, even when nothing reads it. A form may also have at most 1,000 fields and upload at most 20 files, which you may raise with `SERVER_MAX_INPUT_VARS` and `SERVER_MAX_FILE_UPLOADS`. -->
JSON이나 폼처럼 메모리로 읽어 들이는 본문은 최대 2 MB까지 허용됩니다. 파일이 디스크로 스트리밍되는 멀티파트 폼은 최대 16 MB까지 허용됩니다. 이보다 큰 본문은 아무것도 해당 본문을 읽지 않더라도 라우트의 미들웨어와 핸들러가 실행되기 전에 `413 Content Too Large` 응답을 받습니다. 또한 폼에는 최대 1,000개의 필드를 포함할 수 있고 최대 20개의 파일을 업로드할 수 있으며, 이 제한은 `SERVER_MAX_INPUT_VARS`와 `SERVER_MAX_FILE_UPLOADS`으로 늘릴 수 있습니다.

<!-- `LimitBody` sets the limit for bodies read into memory, and `LimitUploads` sets the limit for multipart forms: -->
`LimitBody`은 메모리로 읽어 들이는 본문의 제한을 설정하고, `LimitUploads`은 멀티파트 폼의 제한을 설정합니다:

```rust
use laravel::http::middleware::{LimitBody, LimitUploads};

route.post("/videos", videos::store).middleware(LimitUploads::megabytes(500));
route.post("/imports", imports::store).middleware(LimitBody::megabytes(10));
```

<!-- Both have `bytes(..)` for an exact size, and `none()` to remove the limit, such as for a route that streams its body itself. To change the limits for every route, append them to the global middleware in `src/app.rs`: -->
둘 다 정확한 크기를 지정하는 `bytes(..)`과 제한을 제거하는 `none()`을 제공합니다. 제한 제거는 본문을 직접 스트리밍하는 라우트 등에 사용할 수 있습니다. 모든 라우트의 제한을 변경하려면 `src/app.rs`의 전역 미들웨어에 이들을 추가하세요:

```rust
.with_middleware(|middleware, _| {
    middleware
        .append(LimitBody::megabytes(8))
        .append(LimitUploads::megabytes(64));
})
```

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- Handling a request may take up to 30 seconds. A slower request gets a `503 Service Unavailable` response. To give a route more time, set a `Timeout`: -->
요청 처리에는 최대 30초가 허용됩니다. 이보다 오래 걸리는 요청은 `503 Service Unavailable` 응답을 받습니다. 라우트에 더 많은 시간을 허용하려면 `Timeout`을 설정하세요:

```rust
use laravel::http::middleware::Timeout;

route.get("/reports/export", reports::export).middleware(Timeout::after(2.minutes()));
```

<!-- `Timeout::none()` removes the limit, such as for a long poll. The timeout stops once your handler returns, so a [streamed response](responses.md#streamed-responses) may keep streaming past it. -->
`Timeout::none()`은 제한을 제거하며, 롱 폴링 등에 사용할 수 있습니다. 핸들러가 반환되면 타임아웃 적용이 중단되므로 [streamed response](responses.md#streamed-responses)은 제한 시간이 지난 후에도 스트리밍을 계속할 수 있습니다.

<a name="rate-limiting"></a>
<!-- ## Rate limiting -->
## Rate limiting

<!-- To limit how many requests each client may make to a route, add a `Throttle`. Requests over the limit get a `429 Too Many Requests`: -->
각 클라이언트가 라우트에 보낼 수 있는 요청 수를 제한하려면 `Throttle`을 추가하세요. 제한을 초과한 요청은 `429 Too Many Requests`을 받습니다:

```rust
use laravel::http::middleware::Throttle;
use laravel::rate_limit::Limit;

route.post("/messages", messages::store).middleware(Throttle::new(Limit::per_minute(60)));
```

<!-- [Rate limiting](rate-limiting.md) covers who a throttle counts, several limits, and limits chosen for each request. -->
[Rate limiting](rate-limiting.md)에서는 스로틀이 누구를 집계하는지, 여러 제한, 각 요청에 대해 선택되는 제한을 다룹니다.

<a name="cache-headers"></a>
<!-- ## Cache headers -->
## Cache headers

<!-- Some pages look the same to every visitor, such as a pricing page. To let browsers and CDNs cache a route's responses, add `CacheHeaders` to the route or a group. Its methods are the `Cache-Control` directives: `public`, `private`, `no_cache`, `no_store`, `must_revalidate`, `immutable`, `max_age`, and `s_maxage`. With `etag`, a browser that already has a response's contents gets a `304 Not Modified` without the body: -->
요금 안내 페이지처럼 모든 방문자에게 동일하게 보이는 페이지가 있습니다. 브라우저와 CDN이 라우트의 응답을 캐시할 수 있도록 하려면 라우트나 그룹에 `CacheHeaders`를 추가하세요. 이 미들웨어의 메서드는 `Cache-Control` 지시문인 `public`, `private`, `no_cache`, `no_store`, `must_revalidate`, `immutable`, `max_age`, `s_maxage`에 해당합니다. `etag`을 사용하면 이미 응답 내용을 가지고 있는 브라우저는 본문 없이 `304 Not Modified`을 받습니다:

```rust
use laravel::http::middleware::CacheHeaders;

route
    .get("/pricing", pages::pricing)
    .middleware(CacheHeaders::new().public().max_age(5.minutes()).etag());
```

<!-- `CacheHeaders` changes only successful responses to `GET` and `HEAD` requests, so error pages are never cached. -->
`CacheHeaders`는 `GET` 및 `HEAD` 요청에 대한 성공 응답만 변경하므로 오류 페이지는 절대 캐시되지 않습니다.

<!--
> [!WARNING]
> The `web` group sets cookies, such as the session cookie, on its responses, and shared caches shouldn't keep a response that sets cookies. Use `public` only on routes outside the `web` group, such as your API's.
-->
> [!WARNING]
> `web` 그룹은 응답에 세션 쿠키 같은 쿠키를 설정하며, 공유 캐시는 쿠키를 설정하는 응답을 보관해서는 안 됩니다. `public`는 API 라우트처럼 `web` 그룹에 속하지 않는 라우트에서만 사용하세요.

<a name="tower-layers"></a>
<!-- ## Tower layers -->
## Tower layers

<!-- Laravel is built on Axum, so any Tower layer may be a middleware. Add the layer's crate to your `Cargo.toml`, such as `tower-http` with its `compression-gzip` feature, and wrap the layer with `layer`: -->
Laravel은 Axum을 기반으로 구축되었으므로 어떤 Tower 레이어든 미들웨어로 사용할 수 있습니다. `compression-gzip` 기능을 활성화한 `tower-http`처럼 해당 레이어의 크레이트를 `Cargo.toml`에 추가하고, 레이어를 `layer`로 감싸세요:

```rust
use laravel::http::layer;
use tower_http::compression::CompressionLayer;

.with_middleware(|middleware, _| {
    middleware.append(layer(CompressionLayer::new()));
})
```

<!-- A wrapped layer keeps its own type, so `middleware.remove::<CompressionLayer>()` removes it. -->
감싼 레이어는 자체 타입을 유지하므로 `middleware.remove::<CompressionLayer>()`로 제거할 수 있습니다.
