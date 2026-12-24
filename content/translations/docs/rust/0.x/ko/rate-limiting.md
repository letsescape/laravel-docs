<!-- # Rate Limiting -->
# Rate Limiting

- [Introduction](#introduction)
    - [Cache configuration](#cache-configuration)
- [Throttling routes](#throttling-routes)
    - [How requests are counted](#how-requests-are-counted)
    - [Several limits](#several-limits)
    - [One limit for every client](#one-limit-for-every-client)
    - [Choosing a limit for each request](#choosing-a-limit-for-each-request)
    - [Responses](#responses)
- [Limiting your own code](#limiting-your-own-code)
    - [Clearing attempts](#clearing-attempts)
    - [Counting only some attempts](#counting-only-some-attempts)
    - [Outside a request](#outside-a-request)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Rate limiting lets you cap how often an action can occur within a given time window. For example, you might allow each user to post 60 messages per minute. Once a user exceeds that limit, Laravel rejects subsequent requests with a `429 Too Many Requests` response. -->
속도 제한으로 일정 시간 동안 작업이 수행되는 횟수에 상한을 둘 수 있습니다. 예를 들어 사용자마다 분당 메시지 60개를 게시하도록 허용할 수 있습니다. 사용자가 제한을 초과하면 Laravel은 이후 요청을 `429 Too Many Requests` 응답으로 거부합니다.

<!-- Rate limits also help protect your application from brute-force login attempts, keep high-volume API clients from degrading performance for other users, and keep background jobs within third-party API quotas. -->
속도 제한은 무차별 대입 로그인 시도로부터 애플리케이션을 보호하고, 대량 요청을 보내는 API 클라이언트가 다른 사용자의 성능을 떨어뜨리지 않도록 하며, 백그라운드 잡이 외부 API 할당량을 지키도록 돕습니다.

<a name="cache-configuration"></a>
<!-- ### Cache configuration -->
### Cache configuration

<!-- Laravel tracks rate limit attempts in your default [cache store](cache.md). The memory, database, and Redis stores all support rate limiting. Because the memory store is local to a single process and resets on restart, use it only for local development and tests. In production, use the database or Redis store so rate limit counters persist across deploys and are shared across all application servers. -->
Laravel은 기본 [cache store](cache.md)에서 속도 제한 시도를 추적합니다. 메모리, 데이터베이스, Redis 저장소 모두 속도 제한을 지원합니다. 메모리 저장소는 단일 프로세스에 한정되고 재시작 시 초기화되므로 로컬 개발과 테스트에서만 사용하세요. 프로덕션에서는 카운터가 배포 후에도 유지되고 모든 애플리케이션 서버가 공유할 수 있도록 데이터베이스나 Redis 저장소를 사용하세요.

<a name="throttling-routes"></a>
<!-- ## Throttling routes -->
## Throttling routes

<!-- To limit how often clients can access a route, attach the `Throttle` middleware in your route file. For example, this route allows up to 60 messages per minute from each client: -->
클라이언트가 라우트에 접근하는 빈도를 제한하려면 라우트 파일에서 `Throttle` 미들웨어를 연결합니다. 다음 라우트는 클라이언트마다 분당 메시지 최대 60개를 허용합니다.

```rust
use laravel::http::middleware::Throttle;

pub fn routes(route: &mut Router) {
    route
        .post("/messages", messages::store)
        .middleware(Throttle::per_minute(60));
}
```

<!-- Alongside `per_minute`, `Throttle` offers `per_second`, `per_hour`, `per_day`, and `per` with a custom span like `Throttle::per(100, 5.minutes())`. You can also construct a `Throttle` from a [`Limit`](#limiting-your-own-code) with `Throttle::new(limit)`. -->
`Throttle`는 `per_minute` 외에도 `per_second`, `per_hour`, `per_day`를 제공하며, `Throttle::per(100, 5.minutes())`처럼 사용자 지정 기간을 사용하는 `per`도 제공합니다. `Throttle::new(limit)`를 사용하여 [`Limit`](#limiting-your-own-code)로부터 `Throttle`를 생성할 수도 있습니다.

<!-- Limits do not reset all at once at the end of a window. Instead, Laravel uses a [token bucket](https://en.wikipedia.org/wiki/Token_bucket) algorithm: a client can burst through its allowance immediately and then regains capacity steadily over time. With a limit of 60 requests per minute, a client that sends 60 requests in a few seconds can make its next request roughly one second later, and one more each second after that. -->
제한은 시간 구간이 끝날 때 한꺼번에 초기화되지 않습니다. 대신 Laravel은 [token bucket](https://en.wikipedia.org/wiki/Token_bucket) 알고리즘을 사용합니다. 클라이언트는 허용량을 즉시 몰아서 사용할 수 있으며, 이후 시간이 지나면서 사용 가능한 용량이 꾸준히 회복됩니다. 분당 요청 60회로 제한된 경우, 몇 초 만에 요청 60회를 보낸 클라이언트는 약 1초 후에 다음 요청을 보낼 수 있고, 그 이후에는 매초 하나씩 더 보낼 수 있습니다.

<!-- Because `Throttle` is standard [middleware](middleware.md), you can apply it to route groups or middleware stacks. To rate limit every route in your API, append a throttle to the `api` middleware group in `src/app.rs`: -->
`Throttle`은 표준 [middleware](middleware.md)이므로 라우트 그룹이나 미들웨어 스택에 적용할 수 있습니다. API의 모든 라우트를 제한하려면 `src/app.rs`의 `api` 미들웨어 그룹에 스로틀을 추가합니다.

```rust
.with_middleware(|middleware, _| {
    middleware.api(|api| {
        api.append(Throttle::per_minute(60));
    });
})
```

<!-- Routes configured with the same limit share a counter per client. For example, a client that sends 60 requests to `/messages` above has also exhausted its quota on any other route throttled at `per_minute(60)`. To isolate a route under its own counter, give the throttle a bucket name: -->
같은 제한을 설정한 라우트는 클라이언트별 카운터를 공유합니다. 예를 들어 위의 `/messages`에 요청 60개를 보낸 클라이언트는 `per_minute(60)`으로 제한된 다른 모든 라우트에서도 할당량을 소진한 상태입니다. 라우트에 독립적인 카운터를 사용하려면 스로틀에 버킷 이름을 지정합니다.

```rust
route
    .post("/uploads", uploads::store)
    .middleware(Throttle::per_minute(60).bucket("uploads"));
```

<!-- If a route sits inside multiple groups that each define a throttle, every throttle evaluates the request. To exclude a route from an inherited throttle (for example, a health check endpoint polled by your monitoring service), use [`without_middleware`](middleware.md#excluding-middleware): -->
라우트가 각각 요청 제한을 정의하는 여러 그룹에 속해 있으면 모든 요청 제한이 해당 요청을 평가합니다. 상속된 요청 제한에서 라우트(예: 모니터링 서비스가 폴링하는 상태 확인 엔드포인트)를 제외하려면 [`without_middleware`](middleware.md#excluding-middleware)를 사용하세요:

```rust
route.get("/status", status::show).without_middleware::<Throttle>();
```

<a name="how-requests-are-counted"></a>
<!-- ### How requests are counted -->
### How requests are counted

<!-- For authenticated users, Laravel counts requests by user ID across devices and IP addresses. For guests, Laravel uses the client address reported by your [trusted proxies](middleware.md#trusting-proxies). Each IPv4 address gets its own limit. IPv6 addresses on the same `/64` network share a limit, so changing addresses within that network doesn't reset the count. -->
인증된 사용자의 요청은 기기와 IP 주소에 관계없이 사용자 ID별로 집계합니다. 게스트의 경우 Laravel은 [trusted proxies](middleware.md#trusting-proxies)가 보고하는 클라이언트 주소를 사용합니다. 각 IPv4 주소에는 별도의 제한이 적용됩니다. 같은 `/64` 네트워크에 속한 IPv6 주소는 제한을 공유하므로, 해당 네트워크 내에서 주소를 변경해도 집계가 초기화되지 않습니다.

<!-- Laravel resolves the authenticated user from the session or from a [request guard](authentication.md#request-guards) like `ApiTokens`. Because request guards authenticate inside `Authenticate::via`, attach `Throttle` after it so the throttle can identify the user rather than counting them as a guest: -->
Laravel은 세션이나 `ApiTokens` 같은 [request guard](authentication.md#request-guards)에서 인증된 사용자를 확인합니다. 요청 가드는 `Authenticate::via` 내부에서 인증을 수행하므로, 요청을 게스트의 요청으로 집계하지 않고 사용자를 식별할 수 있도록 그 뒤에 `Throttle`을 연결합니다:

```rust
use laravel::auth::Authenticate;

route
    .get("/api/me", users::me)
    .middleware(Authenticate::via::<ApiTokens>())
    .middleware(Throttle::per_minute(60));
```

<a name="several-limits"></a>
<!-- ### Several limits -->
### Several limits

<!-- Sometimes a single window isn't enough. For example, an export route might permit bursts of 10 exports per minute while capping total usage at 100 per day. Chain additional limits with `and`; a request is allowed only when it satisfies every limit: -->
하나의 시간 구간만으로 부족할 때도 있습니다. 예를 들어 내보내기 라우트에서 분당 10회까지 일시적인 요청을 허용하면서 하루 총 사용량은 100회로 제한할 수 있습니다. `and`로 제한을 추가 연결하면 모든 제한을 충족한 요청만 허용됩니다.

```rust
use laravel::http::middleware::Throttle;
use laravel::rate_limit::Limit;

route
    .prefix("/exports")
    .middleware(Throttle::per_minute(10).and(Limit::per_day(100)))
    .group(|route| {
        // ...
    });
```

<a name="one-limit-for-every-client"></a>
<!-- ### One limit for every client -->
### One limit for every client

<!-- Some limits protect your application globally rather than per user, such as capping total sign-ups per minute across all traffic. Call `global` to share one counter across every client, and assign a bucket name so it doesn't collide with other global throttles: -->
모든 트래픽의 분당 총 가입 수 제한처럼 사용자별이 아닌 애플리케이션 전체에 적용하는 제한도 있습니다. `global`을 호출하면 모든 클라이언트가 카운터 하나를 공유합니다. 다른 전역 스로틀과 충돌하지 않도록 버킷 이름도 지정하세요.

```rust
route
    .post("/signups", signups::store)
    .middleware(Throttle::per_minute(1_000).bucket("signups").global());
```

<a name="choosing-a-limit-for-each-request"></a>
<!-- ### Choosing a limit for each request -->
### Choosing a limit for each request

<!-- When the appropriate limit depends on the caller (for example, offering higher API quotas on paid plans), write a [`#[middleware]` function](middleware.md#defining-middleware) that constructs a `Throttle` dynamically and delegates to its `handle` method. -->
적절한 제한이 호출자에 따라 달라지는 경우(예: 유료 요금제에 더 높은 API 할당량 제공), `Throttle`를 동적으로 생성하고 해당 인스턴스의 `handle` 메서드에 처리를 위임하는 [`#[middleware]` function](middleware.md#defining-middleware)를 작성하세요.

<!-- For example, suppose each `User` is a member of a `Team` whose plan sets `api_requests_per_minute`. This middleware calls `by` to share a limit across all members of a signed-in user's team and sets a lower limit for guests: -->
예를 들어 각 `User`가 `api_requests_per_minute`를 설정하는 플랜을 가진 `Team`에 속한다고 가정해 보겠습니다. 이 미들웨어는 `by`를 호출하여 로그인한 사용자와 같은 팀의 모든 구성원이 제한을 공유하도록 하고, 게스트에게는 더 낮은 제한을 설정합니다:

```rust
use laravel::auth::Auth;
use laravel::http::middleware::Throttle;
use laravel::http::{Middleware, Next, middleware};
use laravel::prelude::*;

use crate::models::{Team, User};

#[middleware]
pub async fn throttle_api(
    auth: Auth<User>,
    request: Request,
    next: Next,
) -> laravel::Result<Response> {
    match auth.user().await? {
        Some(user) => {
            let team = Team::find_or_fail(user.team_id).await?;

            Throttle::per_minute(team.api_requests_per_minute)
                .by(format!("team:{}", team.id))
                .handle(request, next)
                .await
        }
        None => {
            Throttle::per_minute(10)
                .handle(request, next)
                .await
        }
    }
}
```

<!-- Whereas `bucket` names the feature or group of routes being counted, `by` chooses who the counter tracks in place of the authenticated user or client network, and `global` shares one counter across all clients. You may combine `bucket` and `by` to keep separate counters per feature for the same key, or to carry over a team's usage when their plan limit changes. -->
`bucket`이 집계할 기능이나 라우트 그룹의 이름을 지정하는 반면, `by`는 인증된 사용자나 클라이언트 네트워크 대신 카운터가 추적할 대상을 선택하고, `global`은 모든 클라이언트가 하나의 카운터를 공유하도록 합니다. `bucket`과 `by`를 함께 사용하면 같은 키에 대해 기능별로 별도의 카운터를 유지하거나, 팀의 플랜 제한이 변경될 때 사용량을 이어서 집계할 수 있습니다.

<!-- Then attach `throttle_api` to your routes or route groups: -->
이제 라우트나 라우트 그룹에 `throttle_api`를 연결합니다.

```rust
use laravel::routing::Router;

use crate::http::middleware::throttle_api;
use crate::http::handlers::projects;

pub fn routes(route: &mut Router) {
    route
        .prefix("/api")
        .middleware(throttle_api)
        .group(|route| {
            route.get("/projects", projects::index);
            route.post("/projects", projects::store);
        });
}
```

<a name="responses"></a>
<!-- ### Responses -->
### Responses

<!-- Laravel includes two headers on every response from a throttled route indicating the configured limit and remaining attempts: -->
Laravel은 제한이 적용된 라우트의 모든 응답에 설정된 한도와 남은 시도 횟수를 나타내는 헤더 2개를 포함합니다.

```text
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
```

<!-- Requests that exceed the limit never reach your handler. Instead, Laravel returns a `429 Too Many Requests` response with a `Retry-After` header indicating how many seconds the client should wait before retrying. -->
제한을 초과한 요청은 핸들러에 도달하지 않습니다. 대신 Laravel은 클라이언트가 재시도하기 전에 몇 초를 기다려야 하는지 나타내는 `Retry-After` 헤더와 함께 `429 Too Many Requests` 응답을 반환합니다.

<!-- Because the `429` response is produced from a `TooManyAttempts` [error](errors.md), Laravel renders JSON for API requests and an error page for browser requests. To render a custom response, like an Inertia page showing the remaining wait time, register a renderer for `TooManyAttempts` in `src/app.rs`. Laravel still attaches the rate limit headers automatically: -->
`429` 응답은 `TooManyAttempts` [error](errors.md)에서 생성되므로, Laravel은 API 요청에는 JSON을, 브라우저 요청에는 오류 페이지를 렌더링합니다. 남은 대기 시간을 보여 주는 Inertia 페이지와 같은 사용자 지정 응답을 렌더링하려면 `src/app.rs`에 `TooManyAttempts`용 렌더러를 등록하세요. 이 경우에도 Laravel은 요청 제한 헤더를 자동으로 첨부합니다:

```rust
use laravel::inertia::props;
use laravel::rate_limit::TooManyAttempts;

.with_errors(|errors, _| {
    errors.render(|error: &TooManyAttempts, request, status| {
        let seconds = error.retry_after().as_secs().max(1);

        Some(
            request
                .inertia()?
                .render("Errors/TooManyAttempts", props! { seconds => seconds })
                .with_status(status),
        )
    });
})
```

<a name="limiting-your-own-code"></a>
<!-- ## Limiting your own code -->
## Limiting your own code

<!-- Not every rate limit belongs on an entire route. You might limit a user to sending 5 messages per minute inside a broader handler, or throttle calls to a third-party API from a background job. For these cases, call the functions in `laravel::rate_limit` directly. Each function accepts a key string identifying what you are limiting, such as `messages:` followed by the user's ID. Because each key tracks one counter, use distinct keys if you want to enforce multiple windows against the same action. -->
모든 속도 제한을 라우트 전체에 적용할 필요는 없습니다. 더 큰 핸들러 안에서 사용자의 메시지 전송을 분당 5개로 제한하거나, 백그라운드 잡의 외부 API 호출을 제한할 수 있습니다. 이런 경우 `laravel::rate_limit` 함수를 직접 호출합니다. 각 함수는 `messages:` 뒤에 사용자 ID를 붙인 값처럼 제한 대상을 식별하는 키 문자열을 받습니다. 키마다 카운터 하나를 추적하므로 같은 작업에 여러 시간 구간을 적용하려면 서로 다른 키를 사용하세요.

<!-- `attempt` records an attempt and checks whether it falls within the limit. It returns a nested result: the outer `Result` reports cache errors, while the inner `Result` returns `Ok(Quota)` when allowed or `Err(TooManyAttempts)` when throttled. In a handler, `??` unwraps both so a throttled call produces the same `429` response as `Throttle`: -->
`attempt`는 시도를 기록하고 제한 안에 있는지 확인합니다. 중첩된 결과를 반환하며, 바깥 `Result`는 캐시 오류를 보고하고 안쪽 `Result`는 허용되면 `Ok(Quota)`, 제한되면 `Err(TooManyAttempts)`를 반환합니다. 핸들러에서 `??`로 두 결과를 풀면 제한된 호출이 `Throttle`과 같은 `429` 응답을 생성합니다.

```rust
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};

pub async fn store(user: Authenticated<User>) -> laravel::Result<Redirect> {
    rate_limit::attempt(&format!("messages:{}", user.id), Limit::per_minute(5)).await??;

    // Send the message...

    Ok(Redirect::back())
}
```

<a name="clearing-attempts"></a>
<!-- ### Clearing attempts -->
### Clearing attempts

<!-- Sometimes a successful action should reset a client's rate limit. On a login form, for example, [calling `throttle` on the login attempt](authentication.md#throttling-login-attempts) clears the count when the user signs in and reports any wait as a validation error. -->
작업이 성공하면 클라이언트의 요청 횟수 제한을 초기화해야 하는 경우가 있습니다. 예를 들어 로그인 폼에서 로그인 시도 횟수를 제한하면([calling `throttle` on the login attempt](authentication.md#throttling-login-attempts)) 로그인 성공 시 집계를 초기화하고, 대기 시간이 있으면 유효성 검증 오류로 보고합니다.

<!-- If you'd rather return a `429` response, you may manage the count yourself. Call `rate_limit::attempt` before checking the password so concurrent requests can't slip past the limit, then call `rate_limit::clear` after login succeeds: -->
대신 `429` 응답을 반환하려면 집계를 직접 관리할 수 있습니다. 동시 요청이 제한을 우회하지 못하도록 비밀번호를 확인하기 전에 `rate_limit::attempt`를 호출한 다음, 로그인이 성공하면 `rate_limit::clear`를 호출합니다:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::ValidRequest;

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
}

pub async fn login(auth: Auth<User>, login: ValidRequest<Login>) -> laravel::Result<Redirect> {
    let limit = Limit::per_minute(5);

    let key = format!("login:{}|{}", login.email.ascii().to_lowercase(), login.request().ip_network());

    rate_limit::attempt(&key, limit).await??;

    auth.attempt(&login.email, &login.password).await?;

    rate_limit::clear(&key).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

<!-- The handler extracts [`ValidRequest`](validation.md#reading-the-request-with-the-input) instead of `Valid` so it can read both the validated `Login` fields and the client's network. `ip_network()` returns the IPv4 address or the IPv6 `/64` network, such as `2001:db8::/64`. -->
핸들러는 유효성 검증을 마친 `Login` 필드와 클라이언트의 네트워크를 모두 읽을 수 있도록 `Valid` 대신 [`ValidRequest`](validation.md#reading-the-request-with-the-input)를 추출합니다. `ip_network()`는 IPv4 주소 또는 `2001:db8::/64`와 같은 IPv6 `/64` 네트워크를 반환합니다.

<a name="counting-only-some-attempts"></a>
<!-- ### Counting only some attempts -->
### Counting only some attempts

<!-- Other times you only want to count failed attempts without letting a valid request clear previous failures. When redeeming a coupon code, for example, valid codes shouldn't count against the user's limit, and a valid code shouldn't reset their failed guesses. Call `check` to verify remaining capacity without incrementing the counter, then call `hit` only when the attempt fails. -->
유효한 요청이 이전 실패 기록을 초기화하지 않으면서 실패한 시도만 집계해야 하는 경우도 있습니다. 예를 들어 쿠폰 코드를 사용할 때 유효한 코드는 사용자의 제한에 포함되어서는 안 되며, 유효한 코드가 실패한 추측의 집계를 초기화해서도 안 됩니다. `check`를 호출해 카운터를 증가시키지 않고 남은 횟수를 확인한 다음, 시도가 실패했을 때만 `hit`을 호출합니다.

<!-- This handler allows 5 invalid coupon codes per hour for each user: -->
이 핸들러는 사용자별로 잘못된 쿠폰 코드를 시간당 5회까지 입력하도록 허용합니다:

```rust
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::invalid;

use crate::models::{Coupon, User};

#[laravel::input]
#[validate(authenticated)]
pub struct RedeemCoupon {
    #[validate(required, max_length(64))]
    code: String,
}

pub async fn redeem(
    user: Authenticated<User>,
    input: Valid<RedeemCoupon>,
) -> laravel::Result<Redirect> {
    let limit = Limit::per_hour(5);

    let key = format!("coupon-failures:{}", user.id);

    rate_limit::check(&key, limit).await??;

    let Some(coupon) = Coupon::query()
        .filter(Coupon::code.eq(&input.code))
        .first()
        .await?
    else {
        rate_limit::hit(&key, limit).await?;
        invalid!(code => "That coupon code is invalid.");
    };

    // Apply the coupon...

    Ok(Redirect::back())
}
```

<a name="outside-a-request"></a>
<!-- ### Outside a request -->
### Outside a request

<!-- Inside a [queued job](queues.md), propagating `TooManyAttempts` with `??` automatically releases the job back onto the queue until the rate limit allows it to run instead of failing the job. For example, this job stays within a mail provider's limit of 14 sends per second: -->
[queued job](queues.md) 안에서 `??`로 `TooManyAttempts`를 전파하면 잡이 실패하는 대신 실행 가능한 할당량이 생길 때까지 자동으로 큐에 반환됩니다. 예를 들어 다음 잡은 메일 프로바이더의 초당 전송 14회 제한을 지킵니다.

```rust
use laravel::prelude::*;
use laravel::queue::{Queueable, job};
use laravel::rate_limit::{self, Limit};

#[derive(Queueable)]
pub struct SendNewsletter {
    pub user_id: i64,
}

#[job(retry_for = 1.hours())]
impl SendNewsletter {
    async fn handle(self) -> laravel::Result<()> {
        rate_limit::attempt("newsletter", Limit::per_second(14)).await??;

        // Send the newsletter...

        Ok(())
    }
}
```

<!-- Because a rate-limited job may be released many times before running, configure `retry_for` rather than a fixed `tries` count. If the next available slot falls past the job's `retry_for` window, Laravel fails the job immediately with `TooManyAttempts` rather than letting it wait. To also cap genuine failures while allowing releases, configure `max_errors` as described in [limiting errors](queues.md#limiting-errors). -->
요청 제한이 적용된 작업은 실행되기 전에 여러 번 큐로 반환될 수 있으므로, 고정된 `tries` 횟수 대신 `retry_for`를 설정하세요. 다음 실행 가능 시점이 작업의 `retry_for` 기간을 벗어나면 Laravel은 작업을 대기시키지 않고 `TooManyAttempts`로 즉시 실패 처리합니다. 큐로의 반환을 허용하면서 실제 오류 횟수도 제한하려면 [limiting errors](queues.md#limiting-errors)에 설명된 대로 `max_errors`를 설정하세요.

<!-- If you want custom behavior when a job hits a rate limit (for example, deleting it), match on the inner result instead of using `??`: -->
작업이 요청 제한에 도달했을 때 사용자 지정 동작(예: 작업 삭제)을 수행하려면 `??`를 사용하는 대신 내부 결과에 대해 패턴 매칭을 수행하세요:

```rust
use laravel::queue::Attempt;

async fn handle(self, attempt: &Attempt) -> laravel::Result<()> {
    match rate_limit::attempt("newsletter", Limit::per_second(14)).await? {
        Ok(_) => {
            // Send the newsletter...
        }
        Err(_) => attempt.delete(),
    }

    Ok(())
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Each test runs with an isolated application and in-memory cache, so rate limit counters never leak between tests. To verify that limits recover as time passes, [travel forward in time](testing.md#time-travel) instead of sleeping: -->
각 테스트는 격리된 애플리케이션과 메모리 캐시에서 실행되므로 속도 제한 카운터가 테스트 사이에 공유되지 않습니다. 시간에 따라 제한이 회복되는지 검증하려면 잠들어 기다리는 대신 [travel forward in time](testing.md#time-travel)을 사용합니다.

```rust
use laravel::rate_limit::TooManyAttempts;
use laravel::testing::prelude::*;

#[laravel::test]
async fn messages_are_throttled(app: Application) {
    for _ in 0..60 {
        app.post("/messages").await.assert_ok();
    }

    app.post("/messages")
        .await
        .assert_status(429)
        .assert_header("x-ratelimit-remaining", "0")
        .assert_error::<TooManyAttempts>();

    app.travel(2.minutes());

    app.post("/messages").await.assert_ok();
}
```

<!-- Test requests originate from `127.0.0.1` by default. Use `with_ip` to simulate multiple guest clients, or `acting_as` to test per-user limits: -->
테스트 요청은 기본적으로 `127.0.0.1`에서 시작합니다. 여러 게스트 클라이언트를 흉내 내려면 `with_ip`를, 사용자별 제한을 테스트하려면 `acting_as`를 사용합니다.

```rust
app.post("/messages").with_ip([203, 0, 113, 7]).await.assert_ok();

app.post("/messages").acting_as(&user).await.assert_ok();
```
