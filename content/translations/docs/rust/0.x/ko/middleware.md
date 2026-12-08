<!-- # Middleware -->
# Middleware

- [Introduction](#introduction)
- [Defining middleware](#defining-middleware)
    - [Middleware arguments](#middleware-arguments)
    - [Middleware and responses](#middleware-and-responses)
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
    - [Security headers](#security-headers)
- [Limits](#limits)
    - [Body size](#body-size)
    - [Timeouts](#timeouts)
- [Rate limiting](#rate-limiting)
- [Cache headers](#cache-headers)
- [Tower layers](#tower-layers)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Middleware let you inspect and filter the HTTP requests that enter your application. For example, Laravel includes a middleware that checks whether the user is logged in. If they aren't, the middleware redirects them to your application's login page. If they are, the middleware lets the request continue on to your handler. -->
미들웨어를 사용하면 애플리케이션으로 들어오는 HTTP 요청을 검사하고 필터링할 수 있습니다. 예를 들어 Laravel에는 사용자의 로그인 여부를 확인하는 미들웨어가 포함되어 있습니다. 로그인하지 않았다면 로그인 페이지로 리다이렉트하고, 로그인했다면 요청이 핸들러로 계속 진행되도록 합니다.

<!-- You may write middleware of your own for all kinds of tasks besides authentication. For example, a logging middleware might record every request your application receives, and another might add a header to every response. Laravel includes several middleware of its own, such as the ones that start the session and protect your forms from cross-site request forgery. Your own middleware usually live in your application's `src/http/middleware` directory. -->
인증 외의 다양한 작업에도 미들웨어를 직접 작성할 수 있습니다. 로깅 미들웨어는 모든 수신 요청을 기록하고, 다른 미들웨어는 모든 응답에 헤더를 추가할 수 있습니다. Laravel은 세션을 시작하거나 교차 사이트 요청 위조로부터 폼을 보호하는 등 여러 미들웨어를 제공합니다. 직접 작성한 미들웨어는 보통 `src/http/middleware` 디렉터리에 둡니다.

<a name="defining-middleware"></a>
<!-- ## Defining middleware -->
## Defining middleware

<!-- A middleware is an async function marked with `#[middleware]`. It receives the request and `next`, which passes the request on to the rest of your application, and it returns the response. You may keep your middleware in `src/http/middleware`. For example, this middleware only lets a request through when it carries the right API token: -->
미들웨어는 `#[middleware]`가 붙은 비동기 함수입니다. 요청과 나머지 애플리케이션으로 요청을 전달하는 `next`를 받아 응답을 반환합니다. `src/http/middleware`에 보관할 수 있습니다. 예를 들어 다음 미들웨어는 올바른 API 토큰을 가진 요청만 통과시킵니다.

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

<!-- If the token doesn't match, the middleware stops the request with a `403` [error page](errors.md). Otherwise, `next.run(request)` passes the request deeper into your application, and the middleware returns the response that comes back. A middleware that never fails may return `Response` instead of `laravel::Result<Response>`. -->
토큰이 일치하지 않으면 `403` [error page](errors.md)로 요청을 중단합니다. 일치하면 `next.run(request)`가 애플리케이션의 다음 단계로 요청을 전달하고 미들웨어는 돌아온 응답을 반환합니다. 실패하지 않는 미들웨어는 `laravel::Result<Response>` 대신 `Response`를 반환해도 됩니다.

> [!NOTE]
> 이 예제는 헤더만 읽습니다. Laravel은 본문을 요구하는 작업이 있기 전까지 요청 본문을 읽지 않으므로 폼이나 JSON 입력이 필요한 미들웨어는 먼저 본문을 로드해야 합니다. 자세한 내용은 요청 가이드의 [input in middleware](requests.md#input-in-middleware)를 참조하세요.

<a name="middleware-arguments"></a>
<!-- ### Middleware arguments -->
### Middleware arguments

<!-- A middleware may ask for the same arguments a handler does, such as a [service](container.md), a [configuration section](configuration.md#your-own-config-sections), a [route parameter](routing.md#route-parameters), or the logged-in user. Put these arguments before `request`. For example, this middleware logs which user made each request: -->
미들웨어는 [service](container.md), [configuration section](configuration.md#your-own-config-sections), [route parameter](routing.md#route-parameters), 로그인한 사용자 등 핸들러와 같은 인수를 요청할 수 있습니다. 이 인수들을 `request` 앞에 둡니다. 예를 들어 다음 미들웨어는 요청을 보낸 사용자를 기록합니다.

```rust
use laravel::auth::Auth;
use laravel::http::{Next, Request, Response, middleware};

#[middleware]
pub async fn log_user(
    auth: Auth<User>,
    request: Request,
    next: Next,
) -> laravel::Result<Response> {
    if let Some(user) = auth.user().await? {
        tracing::info!(user.id = user.id, path = request.path(), "Handling request");
    }

    Ok(next.run(request).await)
}
```

<!-- Keep in mind that `log_user` can only find the logged-in user after the session has started, and global middleware run before that happens. So instead of registering a middleware like this globally, attach it to your routes or add it to the `web` middleware group. -->
`log_user`는 세션이 시작된 뒤에만 로그인한 사용자를 찾을 수 있지만 전역 미들웨어는 그전에 실행됩니다. 따라서 이런 미들웨어는 전역에 등록하지 말고 라우트에 연결하거나 `web` 미들웨어 그룹에 추가합니다.

<a name="middleware-and-responses"></a>
<!-- ### Middleware and responses -->
### Middleware and responses

<!-- Some middleware do their work after the handler, such as adding a header to every response. Code before `next.run` runs before your handler, and code after it runs once the response is ready. For example, this middleware measures how long the request took, and adds a `Server-Timing` header to the response: -->
모든 응답에 헤더를 추가하는 것처럼 핸들러 뒤에서 작업하는 미들웨어도 있습니다. `next.run` 앞의 코드는 핸들러 전에 실행되고, 뒤의 코드는 응답이 준비된 후에 실행됩니다. 예를 들어 다음 미들웨어는 요청에 걸린 시간을 측정하고 응답에 `Server-Timing` 헤더를 추가합니다.

```rust
use std::time::Instant;

use laravel::http::{Next, Request, Response, middleware};

#[middleware]
pub async fn add_server_timing(request: Request, next: Next) -> Response {
    let started = Instant::now();

    let response = next.run(request).await;

    response.with_header("server-timing", format!("app;dur={}", started.elapsed().as_millis()))
}
```

<a name="registering-middleware"></a>
<!-- ## Registering middleware -->
## Registering middleware

<a name="global-middleware"></a>
<!-- ### Global middleware -->
### Global middleware

<!-- To run a middleware on every HTTP request to your application, such as the `add_server_timing` middleware above, append it to the global middleware in `src/app.rs`: -->
위의 `add_server_timing`처럼 애플리케이션의 모든 HTTP 요청에서 실행할 미들웨어는 `src/app.rs`의 전역 미들웨어에 추가합니다.

```rust
use crate::http::middleware::add_server_timing;

Application::configure()
    .with_middleware(|middleware, _| {
        middleware.append(add_server_timing);
    })
```

<!-- `append` adds the middleware to the end of the global middleware, and `prepend` adds it to the beginning. The closure's second argument is your application's configuration, so you may add a middleware only in some environments. For example, this adds the timing header only while debug mode is on: -->
`append`는 전역 미들웨어 끝에, `prepend`는 앞에 추가합니다. 클로저의 두 번째 인수는 애플리케이션 설정이므로 특정 환경에서만 미들웨어를 추가할 수 있습니다. 예를 들어 다음은 디버그 모드에서만 시간 측정 헤더를 추가합니다.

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
대부분의 미들웨어는 일부 라우트에만 적용합니다. 라우트나 [route group](routing.md#route-groups)에 미들웨어를 할당하려면 라우트 파일에서 `middleware`를 호출합니다.

```rust
use laravel::auth::Authenticate;

route.get("/profile", profile::show).middleware(Authenticate);

route.middleware(Authenticate).group(|route| {
    route.get("/settings", settings::show);
});
```

<!-- To assign several middleware at once, pass a tuple. Laravel runs them in the order you list them, so in this example, `Authenticate` makes sure the user is logged in before `RequireVerifiedEmail` checks their email address: -->
여러 미들웨어를 한 번에 지정하려면 튜플을 전달합니다. Laravel은 나열된 순서대로 실행하므로 이 예제에서 `Authenticate`가 로그인을 확인한 다음 `RequireVerifiedEmail`이 이메일 주소를 검사합니다.

```rust
use laravel::auth::{Authenticate, RequireVerifiedEmail};

route.get("/billing", billing::show).middleware((Authenticate, RequireVerifiedEmail));
```

<a name="middleware-groups"></a>
<!-- ### Middleware groups -->
### Middleware groups

<!-- When several routes share the same set of middleware, such as billing pages that need a logged-in user with a verified email address, you may bundle the middleware into a `MiddlewareGroup`. Build the group in a function, then attach it to your routes as you would a single middleware: -->
이메일 인증을 마친 로그인 사용자가 필요한 청구 페이지처럼 여러 라우트가 같은 미들웨어 묶음을 사용하면 `MiddlewareGroup`으로 묶을 수 있습니다. 함수에서 그룹을 구성한 뒤 단일 미들웨어처럼 라우트에 연결합니다.

```rust
use laravel::auth::{Authenticate, RequireVerifiedEmail};
use laravel::http::MiddlewareGroup;

pub fn verified() -> MiddlewareGroup {
    MiddlewareGroup::new().with(Authenticate).with(RequireVerifiedEmail)
}

pub fn routes(route: &mut Router) {
    route.prefix("/billing").middleware(verified()).group(|route| {
        // ...
    });
}
```

<!-- Laravel also has two groups of its own. Routes in `src/routes/web.rs` run within the `web` group, and routes in `src/routes/api.rs` run within the `api` group. To add a middleware to either group, call `web` or `api` in `src/app.rs`. Here, every web page gets the timing header, and every API request must carry a valid token: -->
Laravel은 두 가지 기본 그룹도 제공합니다. `src/routes/web.rs`의 라우트는 `web` 그룹, `src/routes/api.rs`의 라우트는 `api` 그룹에서 실행됩니다. 그룹에 미들웨어를 추가하려면 `src/app.rs`에서 `web` 또는 `api`를 호출합니다. 아래에서는 모든 웹 페이지에 시간 측정 헤더를 붙이고 모든 API 요청에 유효한 토큰을 요구합니다.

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

<!-- Sometimes a route shouldn't run one of its group's middleware. For example, Stripe can't send a CSRF token with its webhook requests, so your webhook route needs to skip the `web` group's CSRF protection. Call `without_middleware` with the middleware's type: -->
라우트가 그룹의 미들웨어 중 하나를 실행하지 않아야 할 때도 있습니다. 예를 들어 Stripe는 웹훅 요청에 CSRF 토큰을 보낼 수 없으므로 웹훅 라우트는 `web` 그룹의 CSRF 보호를 건너뛰어야 합니다. 미들웨어 타입으로 `without_middleware`를 호출합니다.

```rust
use laravel::http::middleware::PreventRequestForgery;

route
    .post("/webhooks/stripe", webhooks::stripe)
    .without_middleware::<PreventRequestForgery>();
```

<!-- If several routes need the same exception, such as all of your webhooks, call `without_middleware` before `group` instead. The routes in nested groups skip the middleware too: -->
모든 웹훅처럼 여러 라우트에 같은 예외가 필요하면 `group` 전에 `without_middleware`를 호출합니다. 중첩 그룹의 라우트도 해당 미들웨어를 건너뜁니다.

```rust
route.prefix("/webhooks").without_middleware::<PreventRequestForgery>().group(|route| {
    route.post("/stripe", webhooks::stripe);
    route.post("/github", webhooks::github);
});
```

<!-- To exclude a middleware you wrote with `#[middleware]`, name its function, as in `without_middleware::<ensure_token_is_valid>()`. -->
`#[middleware]`로 작성한 미들웨어를 제외하려면 `without_middleware::<ensure_token_is_valid>()`처럼 함수 이름을 지정합니다.

<!-- `without_middleware` can't exclude a global middleware, because global middleware run before Laravel knows which route matched. To change a global middleware, [replace or remove](#customizing-the-defaults) it. -->
전역 미들웨어는 일치하는 라우트를 알기 전에 실행되므로 `without_middleware`로 제외할 수 없습니다. 전역 미들웨어는 교체하거나 제거합니다([replace or remove](#customizing-the-defaults)).

<a name="ordering"></a>
<!-- ### Ordering -->
### Ordering

<!-- When a request reaches a route, its middleware run in this order: -->
요청이 라우트에 도달하면 미들웨어는 다음 순서로 실행됩니다.

<!--
1. The global middleware, which run on every request.
2. The `web` or `api` middleware group, depending on whether the route is defined in `src/routes/web.rs` or `src/routes/api.rs`.
3. Any middleware you assigned to a [route group](routing.md#route-groups) that contains the route. When groups are nested, the outer group's middleware run before the inner group's.
4. Any middleware attached directly to the route's definition, such as `route.get(..).middleware(Authenticate)`.
-->
1. 모든 요청에서 실행되는 전역 미들웨어.
2. 라우트가 `src/routes/web.rs`와 `src/routes/api.rs` 중 어디에 정의되었는지에 따른 `web` 또는 `api` 미들웨어 그룹.
3. 해당 라우트를 포함하는 [route group](routing.md#route-groups)에 지정한 미들웨어. 그룹이 중첩되면 외부 그룹이 내부 그룹보다 먼저 실행됩니다.
4. `route.get(..).middleware(Authenticate)`처럼 라우트 정의에 직접 연결한 미들웨어.

<!-- Within each step, middleware run in the order you added them. On the way out, they see the response in the reverse order. -->
각 단계 안에서는 추가한 순서대로 실행됩니다. 응답이 나오는 경로에서는 역순으로 응답을 처리합니다.

<!-- Global middleware run before Laravel matches a route, so they also run for requests that match no route. They also run before the `web` group starts the session, so they can't see the session or the logged-in user. A middleware that needs either one belongs on your routes, or in the `web` group, where it runs after `StartSession`. -->
전역 미들웨어는 라우트가 일치하기 전에 실행되므로 일치하는 라우트가 없는 요청에도 실행됩니다. 또한 `web` 그룹이 세션을 시작하기 전에 실행되어 세션이나 로그인 사용자를 볼 수 없습니다. 둘 중 하나가 필요한 미들웨어는 라우트나 `web` 그룹에 두어 `StartSession` 뒤에서 실행되도록 합니다.

<a name="middleware-parameters"></a>
<!-- ## Middleware parameters -->
## Middleware parameters

<!-- Some middleware need a value from the route that uses them, such as the role a user must have to see a page. Put these parameters after `next`. For example, say each `User` has a `role`, and some routes are only for editors or admins: -->
페이지를 보려면 필요한 사용자 역할처럼 사용하는 라우트에서 값을 받아야 하는 미들웨어도 있습니다. 이런 파라미터는 `next` 뒤에 둡니다. 예를 들어 각 `User`에 `role`이 있고 일부 라우트는 편집자나 관리자만 사용할 수 있다고 가정합니다.

```rust
use laravel::auth::Auth;
use laravel::http::{Next, Request, Response, middleware};

#[derive(Clone, Copy, PartialEq)]
pub enum Role {
    Editor,
    Admin,
}

#[middleware]
pub async fn ensure_role(
    auth: Auth<User>,
    request: Request,
    next: Next,
    role: Role,
) -> laravel::Result<Response> {
    let user = auth.user().await?;

    laravel::abort_unless(user.is_some_and(|user| user.role == role), 403)?;

    Ok(next.run(request).await)
}
```

<!-- To use `ensure_role` on a route, call it with the role the route requires, such as `ensure_role(Role::Admin)`. You don't pass `auth`, `request`, or `next` yourself, because Laravel provides those when the request comes in. In this example, editors may update posts, but only admins may delete them: -->
라우트에서 `ensure_role`을 쓰려면 `ensure_role(Role::Admin)`처럼 필요한 역할을 인수로 호출합니다. `auth`, `request`, `next`는 요청 시 Laravel이 제공하므로 직접 전달하지 않습니다. 다음 예제에서 편집자는 게시물을 수정할 수 있지만 삭제는 관리자만 할 수 있습니다.

```rust
route.put("/posts/{post}", posts::update).middleware(ensure_role(Role::Editor));
route.delete("/posts/{post}", posts::destroy).middleware(ensure_role(Role::Admin));
```

<!-- Laravel clones the parameters for each request, so their types must implement `Clone`. -->
Laravel은 요청마다 파라미터를 복제하므로 파라미터 타입은 `Clone`을 구현해야 합니다.

<a name="laravels-default-middleware"></a>
<!-- ## Laravel's default middleware -->
## Laravel's default middleware

<!-- A new Laravel application comes with several middleware already registered. Some run on every request, such as the ones that trim whitespace from form input and answer cross-origin requests to your API. Others run only for routes in the `web` group, where they start the session, encrypt your cookies, and protect your forms from cross-site request forgery. You don't need to set any of them up yourself, but it helps to know what each one does. They run in the order listed: -->
새 Laravel 애플리케이션에는 여러 미들웨어가 이미 등록되어 있습니다. 폼 입력의 공백 제거와 API의 교차 출처 요청 응답처럼 모든 요청에서 실행되는 것도 있습니다. 다른 미들웨어는 `web` 그룹에서만 세션 시작, 쿠키 암호화와 CSRF 보호를 수행합니다. 직접 설정할 필요는 없지만 각각의 역할을 알아두면 유용합니다. 다음 순서로 실행됩니다.

| 미들웨어 | 위치 | 기능 |
| --- | --- | --- |
| 신뢰하는 프록시 | 다른 모든 처리 전 | [trusted proxy](#trusting-proxies)를 거친 요청이 아니면 `X-Forwarded-*` 헤더를 제거합니다. |
| `SecurityHeaders` | 전역 | 모든 응답에 [security headers](#security-headers)를 추가합니다. |
| `TrustHosts` | 전역 | 애플리케이션이 제공하지 않는 호스트의 요청을 거부합니다([hosts your application doesn't serve](#trusting-hosts)). |
| `HandleCors` | 전역 | API의 [cross-origin requests](routing.md#cors)에 응답합니다. |
| `SpoofMethods` | 전역 | [HTML forms](routing.md#form-method-spoofing)가 `PUT`, `PATCH`, `DELETE` 요청을 보내도록 합니다. |
| `TrimStrings` | 전역 | 암호를 제외한 문자열 입력에서 앞뒤 공백을 제거합니다. |
| `ConvertEmptyStringsToNull` | 전역 | 빈 문자열 입력을 `null`로 바꿉니다. |
| `EncryptCookies` | `web` | 설정한 [cookies](cookies.md)를 암호화하고 돌아오면 복호화합니다. |
| `StartSession` | `web` | 요청 전에 [session](session.md)을 로드하고 요청 후에 저장합니다. |
| `PreventRequestForgery` | `web` | [CSRF protection](csrf.md) 설명처럼 상태를 변경하는 교차 사이트 요청을 거부합니다. |

<a name="customizing-the-defaults"></a>
<!-- ### Customizing the defaults -->
### Customizing the defaults

<!-- Sometimes a default middleware needs a different setting, or isn't needed at all. For example, you may want CSRF protection everywhere except your webhooks, keep a `secret` field from being trimmed, or keep empty strings as strings. `replace` swaps in a middleware configured differently, in the original's place, and `remove` takes one out. Both look through the global middleware and the `web` and `api` groups. If the middleware appears in more than one of them, such as in both the `web` and `api` groups, it's replaced or removed in each: -->
기본 미들웨어의 설정을 바꾸거나 제거해야 할 때가 있습니다. 웹훅을 제외한 모든 곳에 CSRF 보호를 적용하거나, `secret` 필드의 공백 제거를 막거나, 빈 문자열을 유지하려는 경우입니다. `replace`는 원래 위치에 다른 설정의 미들웨어를 넣고, `remove`는 제거합니다. 둘 다 전역 미들웨어와 `web`, `api` 그룹을 검색합니다. `web`과 `api` 모두에 있는 것처럼 여러 위치에 있으면 각 위치에서 교체하거나 제거합니다.

```rust
use laravel::http::middleware::{ConvertEmptyStringsToNull, PreventRequestForgery, TrimStrings};

.with_middleware(|middleware, _| {
    middleware.replace(PreventRequestForgery::new().except(["webhooks/*"]));
    middleware.replace(TrimStrings::except(["secret"]));
    middleware.remove::<ConvertEmptyStringsToNull>();
})
```

<!-- Your `with_middleware` closure runs after every [package](packages.md#service-providers) adds its middleware, so you may use `replace` and `remove` on a package's middleware too. -->
`with_middleware` 클로저는 모든 [package](packages.md#service-providers)가 미들웨어를 추가한 뒤 실행되므로 패키지 미들웨어에도 `replace`와 `remove`를 사용할 수 있습니다.

<a name="trusting-proxies"></a>
<!-- ### Trusting proxies -->
### Trusting proxies

<!-- When your application runs behind a load balancer that terminates TLS, the load balancer describes the original request in `X-Forwarded-*` headers: the client's IP address, and whether it used HTTPS. Any client can send those headers, so Laravel ignores them unless the request came through a proxy you trust. Without a trusted proxy, `request.ip()` is your load balancer's address, and URLs start with `http://`. -->
TLS를 종료하는 로드 밸런서 뒤에서 실행하면 로드 밸런서는 원래 요청의 클라이언트 IP와 HTTPS 사용 여부를 `X-Forwarded-*` 헤더로 전달합니다. 누구나 이 헤더를 보낼 수 있으므로 Laravel은 신뢰하는 프록시를 거친 경우에만 사용합니다. 신뢰하는 프록시가 없으면 `request.ip()`는 로드 밸런서 주소가 되고 URL은 `http://`로 시작합니다.

<!-- List your load balancer's IP addresses or networks in `src/app.rs`: -->
`src/app.rs`에 로드 밸런서 IP 주소나 네트워크를 나열합니다.

```rust
.with_middleware(|middleware, _| {
    middleware.trust_proxies(["10.0.0.0/8"]);
})
```

<!-- If you don't know your load balancer's address, you may trust every proxy with `"*"`. The client's IP address is then the first one in `X-Forwarded-For`. -->
로드 밸런서 주소를 모른다면 `"*"`로 모든 프록시를 신뢰할 수 있습니다. 이때 클라이언트 IP는 `X-Forwarded-For`의 첫 번째 주소입니다.

<!-- On [Laravel Cloud](https://laravel.com/cloud), you don't need to configure anything. Unless you list proxies yourself, Laravel trusts every proxy there. -->
[Laravel Cloud](https://laravel.com/cloud)에서는 설정할 필요가 없습니다. 직접 프록시를 나열하지 않으면 모든 프록시를 신뢰합니다.

> [!WARNING]
> 로드 밸런서가 클라이언트가 보낸 `X-Forwarded-For` 헤더를 모두 교체하는 경우에만 `"*"`를 신뢰하세요. 그렇지 않으면 첫 번째 주소는 클라이언트가 주장하는 임의의 주소가 됩니다.

<a name="trusting-hosts"></a>
<!-- ### Trusting hosts -->
### Trusting hosts

<!-- Laravel builds absolute URLs, such as password reset links, from the request's host, so a forged `Host` header could point those links at another site. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, and other hosts get a `400 Bad Request`. In the `local` and `testing` environments, it doesn't check hosts. -->
Laravel은 요청 호스트로 비밀번호 재설정 링크 같은 절대 URL을 구성하므로 위조된 `Host` 헤더로 이 링크가 다른 사이트를 가리키게 할 수 있습니다. 운영 환경에서는 `APP_URL`의 호스트와 하위 도메인 요청만 응답하고 다른 호스트에는 `400 Bad Request`를 반환합니다. `local`, `testing` 환경에서는 호스트를 검사하지 않습니다.

<!-- If your application also serves other hosts, list them. The list replaces the default, so include your `APP_URL`'s host too. `*.example.com` means every subdomain of `example.com`, but not `example.com` itself: -->
다른 호스트도 서비스한다면 목록에 지정합니다. 이 목록은 기본값을 대체하므로 `APP_URL`의 호스트도 포함합니다. `*.example.com`은 `example.com`의 모든 하위 도메인을 뜻하지만 `example.com` 자체는 포함하지 않습니다.

```rust
.with_middleware(|middleware, _| {
    middleware.trust_hosts(["example.com", "*.example.com", "example.org"]);
})
```

<a name="security-headers"></a>
<!-- ### Security headers -->
### Security headers

<!-- Laravel automatically adds two security headers to every response, including error pages and static files in `public/`, to protect your users against clickjacking and MIME-type sniffing: -->
Laravel은 클릭재킹과 MIME 타입 스니핑으로부터 사용자를 보호하기 위해 오류 페이지와 `public/`의 정적 파일을 포함한 모든 응답에 두 보안 헤더를 자동으로 추가합니다.

| 헤더 | 기능 |
| --- | --- |
| `X-Frame-Options: SAMEORIGIN` | 같은 출처에서의 프레이밍은 허용하면서 다른 사이트가 `<iframe>`에 페이지를 넣지 못하게 합니다. |
| `X-Content-Type-Options: nosniff` | 브라우저가 콘텐츠로 응답 타입을 추측하는 대신 전송한 `Content-Type` 헤더를 따르도록 합니다. |

<!-- If a response already sets either header, Laravel keeps the value you provided. If your reverse proxy or CDN already manages security headers for you, you may disable `SecurityHeaders` globally with `middleware.remove::<SecurityHeaders>()`. -->
응답이 이미 해당 헤더를 설정했다면 Laravel은 지정된 값을 유지합니다. 역방향 프록시나 CDN이 보안 헤더를 관리한다면 `middleware.remove::<SecurityHeaders>()`로 `SecurityHeaders`를 전역에서 비활성화할 수 있습니다.

<!-- Sometimes a specific page needs to be embedded on other sites, such as a public widget. Because `SecurityHeaders` is global middleware, an individual route can't skip it with `without_middleware`. Instead, move `SecurityHeaders` from the global stack into the `web` group (and `api` if you'd like API responses to keep the headers) in `src/app.rs`: -->
공개 위젯처럼 특정 페이지를 다른 사이트에 삽입해야 할 때가 있습니다. `SecurityHeaders`는 전역 미들웨어이므로 개별 라우트에서 `without_middleware`로 건너뛸 수 없습니다. `src/app.rs`에서 `SecurityHeaders`를 전역 스택에서 `web` 그룹으로 옮깁니다. API 응답에도 헤더가 필요하다면 `api`에도 넣습니다.

```rust
// src/app.rs
use laravel::http::middleware::SecurityHeaders;

.with_middleware(|middleware, _| {
    middleware
        .remove::<SecurityHeaders>()
        .web(|web| {
            web.prepend(SecurityHeaders);
        })
        .api(|api| {
            api.prepend(SecurityHeaders);
        });
})
```

<!-- Then exclude `SecurityHeaders` from the embeddable route in `src/routes/web.rs`: -->
그다음 `src/routes/web.rs`의 삽입 가능한 라우트에서 `SecurityHeaders`를 제외합니다.

```rust
// src/routes/web.rs
route.get("/widget", widget::show).without_middleware::<SecurityHeaders>();
```

<!-- Keep in mind that moving `SecurityHeaders` out of global middleware means static files from `public/` and `404` responses for unmatched routes will no longer include these headers. -->
`SecurityHeaders`를 전역에서 옮기면 `public/`의 정적 파일과 일치하는 라우트가 없는 `404` 응답에는 이 헤더가 더 이상 포함되지 않습니다.

<a name="limits"></a>
<!-- ## Limits -->
## Limits

<!-- Every route limits how large a request's body may be, and how long handling the request may take. The defaults suit most routes, but some may need more room, such as a video upload or a large export. Each limit is a middleware, so you may set it globally, on a group, or on a single route. When you set the same limit in more than one place, Laravel uses the setting closest to the route. -->
모든 라우트는 요청 본문 크기와 요청 처리 시간을 제한합니다. 기본값은 대부분 적합하지만 동영상 업로드나 대규모 내보내기에는 더 큰 한도가 필요할 수 있습니다. 각 제한은 미들웨어이므로 전역, 그룹 또는 개별 라우트에 설정할 수 있습니다. 같은 제한을 여러 곳에 설정하면 라우트에 가장 가까운 설정을 사용합니다.

<a name="body-size"></a>
<!-- ### Body size -->
### Body size

<!-- A body read into memory, such as JSON or a form, may be up to 2 MB. A multipart form, whose files stream to disk, may be up to 16 MB. A larger body gets a `413 Content Too Large` response before the route's middleware and handler run, even when nothing reads it. A form may also have at most 1,000 fields and upload at most 20 files, which you may raise with the `SERVER_MAX_INPUT_VARS` and `SERVER_MAX_FILE_UPLOADS` environment variables. -->
JSON이나 폼처럼 메모리로 읽는 본문은 최대 2MB, 파일을 디스크로 스트리밍하는 멀티파트 폼은 최대 16MB입니다. 더 큰 본문은 읽는 작업이 없어도 라우트 미들웨어와 핸들러 실행 전에 `413 Content Too Large` 응답을 받습니다. 폼은 필드 최대 1,000개와 업로드 파일 최대 20개를 가질 수 있으며 `SERVER_MAX_INPUT_VARS`, `SERVER_MAX_FILE_UPLOADS` 환경 변수로 늘릴 수 있습니다.

<!-- `LimitBody` sets the limit for bodies read into memory, and `LimitUploads` sets the limit for multipart forms: -->
`LimitBody`는 메모리로 읽는 본문의 한도, `LimitUploads`는 멀티파트 폼의 한도를 설정합니다.

```rust
use laravel::http::middleware::{LimitBody, LimitUploads};

route.post("/videos", videos::store).middleware(LimitUploads::megabytes(500));
route.post("/imports", imports::store).middleware(LimitBody::megabytes(10));
```

<!-- Both have `bytes(..)` for an exact size, and `none()` to remove the limit, such as for a route that streams its body itself. To change the limits for every route, append them to the global middleware in `src/app.rs`: -->
둘 다 정확한 크기를 위한 `bytes(..)`와, 본문을 직접 스트리밍하는 라우트 등에서 제한을 없애는 `none()`을 제공합니다. 모든 라우트의 한도를 변경하려면 `src/app.rs`의 전역 미들웨어에 추가합니다.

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
요청 처리는 최대 30초까지 허용되며 더 느린 요청에는 `503 Service Unavailable`을 반환합니다. 더 긴 시간을 허용하려면 `Timeout`을 설정합니다.

```rust
use laravel::http::middleware::Timeout;

route.get("/reports/export", reports::export).middleware(Timeout::after(2.minutes()));
```

<!-- `Timeout::none()` removes the limit, such as for a long poll. The timeout stops once your handler returns, so a [streamed response](responses.md#streamed-responses) may keep streaming past it. -->
`Timeout::none()`은 롱 폴링 등에 맞게 제한을 제거합니다. 타임아웃은 핸들러가 반환하면 중지되므로 [streamed response](responses.md#streamed-responses)는 이 시간을 넘겨 스트리밍할 수 있습니다.

<a name="rate-limiting"></a>
<!-- ## Rate limiting -->
## Rate limiting

<!-- Some routes are easy to abuse, such as a contact form that sends you an email or an API endpoint that does expensive work. To protect them, you may limit how many requests each client can make by adding a `Throttle` middleware to the route. Once a client goes over the limit, Laravel responds with a `429 Too Many Requests` until enough time has passed. For example, this route accepts up to 60 messages a minute from each client: -->
이메일을 보내는 문의 폼이나 비용이 큰 처리를 하는 API처럼 악용하기 쉬운 라우트도 있습니다. 보호하려면 `Throttle` 미들웨어를 추가해 클라이언트별 요청 수를 제한할 수 있습니다. 한도를 넘으면 충분한 시간이 지날 때까지 `429 Too Many Requests`를 반환합니다. 다음 라우트는 클라이언트마다 분당 최대 60개 메시지를 받습니다.

```rust
use laravel::http::middleware::Throttle;

route.post("/messages", messages::store).middleware(Throttle::per_minute(60));
```

<!-- To learn more, including how to limit each user separately and how to choose a limit for each request, check out the [rate limiting documentation](rate-limiting.md). -->
사용자별 제한이나 요청마다 한도를 정하는 방법 등은 [rate limiting documentation](rate-limiting.md)을 참조하세요.

<a name="cache-headers"></a>
<!-- ## Cache headers -->
## Cache headers

<!-- Some pages look the same to every visitor, such as a pricing page. To let browsers and CDNs cache a route's responses, add `CacheHeaders` to the route or a group. Its methods are the `Cache-Control` directives: `public`, `private`, `no_cache`, `no_store`, `must_revalidate`, `immutable`, `max_age`, and `s_maxage`. With `etag`, a browser that already has a response's contents gets a `304 Not Modified` without the body: -->
가격표처럼 모든 방문자에게 같은 내용을 보여주는 페이지도 있습니다. 브라우저와 CDN의 응답 캐시를 허용하려면 라우트나 그룹에 `CacheHeaders`를 추가합니다. 메서드는 `Cache-Control` 지시어인 `public`, `private`, `no_cache`, `no_store`, `must_revalidate`, `immutable`, `max_age`, `s_maxage`입니다. `etag`를 쓰면 내용을 이미 가진 브라우저는 본문 없이 `304 Not Modified`를 받습니다.

```rust
use laravel::http::middleware::CacheHeaders;

route
    .get("/pricing", pages::pricing)
    .middleware(CacheHeaders::new().public().max_age(5.minutes()).etag());
```

<!-- `CacheHeaders` changes only successful responses to `GET` and `HEAD` requests, so error pages are never cached. -->
`CacheHeaders`는 `GET`, `HEAD` 요청의 성공 응답만 변경하므로 오류 페이지는 캐시되지 않습니다.

> [!WARNING]
> `web` 그룹은 응답에 세션 쿠키 등 쿠키를 설정하며 공유 캐시는 쿠키를 설정하는 응답을 저장하면 안 됩니다. `public`은 API처럼 `web` 그룹 밖의 라우트에서만 사용하세요.

<a name="tower-layers"></a>
<!-- ## Tower layers -->
## Tower layers

<!-- Laravel is built on Axum, so any Tower layer may be a middleware. Add the layer's crate to your `Cargo.toml`, such as `tower-http` with its `compression-gzip` feature, and wrap the layer with `layer`: -->
Laravel은 Axum 기반이므로 모든 Tower 레이어를 미들웨어로 쓸 수 있습니다. `compression-gzip` 기능을 켠 `tower-http`처럼 레이어의 크레이트를 `Cargo.toml`에 추가하고 `layer`로 감쌉니다.

```rust
use laravel::http::layer;
use tower_http::compression::CompressionLayer;

.with_middleware(|middleware, _| {
    middleware.append(layer(CompressionLayer::new()));
})
```

<!-- To remove a layer you added this way, name the layer's type, as in `middleware.remove::<CompressionLayer>()`. -->
이 방식으로 추가한 레이어는 `middleware.remove::<CompressionLayer>()`처럼 레이어 타입을 지정해 제거합니다.
