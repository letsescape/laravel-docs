<!-- # Rate Limiting -->
# Rate Limiting

<!--
- [Introduction](#introduction)
    - [Cache configuration](#cache-configuration)
- [Defining limits](#defining-limits)
- [Throttling routes](#throttling-routes)
    - [Who a throttle counts](#who-a-throttle-counts)
    - [Several limits](#several-limits)
    - [One limit for every client](#one-limit-for-every-client)
    - [Choosing a limit for each request](#choosing-a-limit-for-each-request)
    - [Responses](#responses)
- [Limiting your own code](#limiting-your-own-code)
    - [Counting only some attempts](#counting-only-some-attempts)
    - [Outside a request](#outside-a-request)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
    - [Cache configuration](#cache-configuration)
- [Defining limits](#defining-limits)
- [Throttling routes](#throttling-routes)
    - [Who a throttle counts](#who-a-throttle-counts)
    - [Several limits](#several-limits)
    - [One limit for every client](#one-limit-for-every-client)
    - [Choosing a limit for each request](#choosing-a-limit-for-each-request)
    - [Responses](#responses)
- [Limiting your own code](#limiting-your-own-code)
    - [Counting only some attempts](#counting-only-some-attempts)
    - [Outside a request](#outside-a-request)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Rate limits keep one client from using more than its share: they stop a bot from guessing passwords, keep a busy API client from slowing down everyone else, and keep your app within a mail provider's sending limits. A rate limit allows a number of attempts within a span of time, such as 60 requests a minute. -->
요청 속도 제한은 한 클라이언트가 자신의 몫을 초과하여 사용하지 못하게 합니다. 봇이 비밀번호를 추측하지 못하게 하고, 요청이 많은 API 클라이언트가 다른 모든 사용자의 속도를 저하하지 못하게 하며, 앱이 메일 제공업체의 발송 한도를 넘지 않도록 합니다. 요청 속도 제한은 분당 60회 요청처럼 일정 시간 동안 정해진 횟수의 시도를 허용합니다.

<!-- The `Throttle` middleware limits the requests to a route, and the functions in `laravel::rate_limit` limit any code you write. -->
`Throttle` 미들웨어는 라우트로 들어오는 요청을 제한하고, `laravel::rate_limit`의 함수는 작성하는 모든 코드에 제한을 적용합니다.

<a name="cache-configuration"></a>
<!-- ### Cache configuration -->
### Cache configuration

<!-- Laravel counts attempts in your default [cache store](cache.md). The memory, database, and Redis stores support rate limiting. The memory store keeps counts in one process, so when you run more than one server, use the database or Redis store so that every server shares the counts. -->
Laravel은 기본 [cache store](cache.md)에서 시도 횟수를 집계합니다. 메모리, 데이터베이스, Redis 저장소는 요청 속도 제한을 지원합니다. 메모리 저장소는 하나의 프로세스에서 횟수를 유지하므로, 서버를 두 대 이상 실행할 때는 모든 서버가 횟수를 공유하도록 데이터베이스 또는 Redis 저장소를 사용하세요.

<a name="defining-limits"></a>
<!-- ## Defining limits -->
## Defining limits

<!-- A `Limit` is a number of attempts and a span of time. You may keep one in a `const`: -->
`Limit`는 시도 횟수와 시간 범위로 구성됩니다. 이를 `const`에 보관할 수 있습니다:

```rust
use laravel::rate_limit::Limit;
use laravel::time::ToSpan;

Limit::per_second(10);
Limit::per_minute(60);
Limit::per_hour(1_000);
Limit::per_day(10_000);
Limit::per(100, 5.minutes());

const LOGIN: Limit = Limit::per_minute(5);
```

<!-- A client may use all of a limit's attempts at once, then gets them back one at a time. A client that makes 60 requests to a `per_minute(60)` route in a few seconds may make its next request about a second later, and one more each second after that. -->
클라이언트는 제한에서 허용하는 시도 횟수를 한 번에 모두 사용한 다음, 한 번씩 다시 돌려받을 수 있습니다. 몇 초 안에 `per_minute(60)` 라우트로 60회의 요청을 보낸 클라이언트는 약 1초 후에 다음 요청을 보낼 수 있고, 그 이후에는 매초 한 번씩 더 요청할 수 있습니다.

<a name="throttling-routes"></a>
<!-- ## Throttling routes -->
## Throttling routes

<!-- To limit the requests to a route, attach a `Throttle` in a route file: -->
라우트로 들어오는 요청을 제한하려면 라우트 파일에서 `Throttle`를 연결하세요:

```rust
use laravel::http::middleware::Throttle;
use laravel::rate_limit::Limit;

pub fn routes(route: &mut Router) {
    route.post("/messages", messages::store).middleware(Throttle::new(Limit::per_minute(60)));
}
```

<!-- A `Throttle` goes anywhere [middleware](middleware.md) go, so you may also attach it to a group, or to every route in the `api` group in `src/app.rs`: -->
`Throttle`는 [middleware](middleware.md)를 배치할 수 있는 곳이면 어디에나 배치할 수 있으므로, 그룹에 연결하거나 `src/app.rs`의 `api` 그룹에 있는 모든 라우트에 연결할 수도 있습니다:

```rust
.with_middleware(|middleware, _| {
    middleware.api(|api| {
        api.append(Throttle::new(Limit::per_minute(60)));
    });
})
```

<!-- Routes with the same limit share each client's count. A client that makes 60 requests to `/messages` above is also out of requests on every other route throttled at `per_minute(60)`. To give a route a count of its own, put its throttle in a bucket: -->
제한이 같은 라우트는 각 클라이언트의 요청 횟수를 공유합니다. 위의 `/messages`에 60회의 요청을 보낸 클라이언트는 `per_minute(60)`로 제한된 다른 모든 라우트에서도 더 이상 요청을 보낼 수 없습니다. 라우트가 자체 요청 횟수를 갖도록 하려면 해당 스로틀을 버킷에 넣으세요:

```rust
route.post("/uploads", uploads::store).middleware(Throttle::new(Limit::per_minute(60)).bucket("uploads"));
```

<!-- When a route has throttles from several groups, each one counts the request. To keep a group's throttle off one route, use [`without_middleware::<Throttle>()`](middleware.md#excluding-middleware). -->
라우트에 여러 그룹의 스로틀이 적용되어 있으면 각 스로틀이 요청을 집계합니다. 특정 라우트에 그룹의 스로틀이 적용되지 않도록 하려면 [`without_middleware::<Throttle>()`](middleware.md#excluding-middleware)를 사용하세요.

<a name="who-a-throttle-counts"></a>
<!-- ### Who a throttle counts -->
### Who a throttle counts

<!-- A throttle counts each logged-in user's requests together, from any device or IP address. It counts each guest by IP address, as your [trusted proxies](middleware.md#trusting-proxies) report it. -->
스로틀은 기기나 IP 주소에 관계없이 로그인한 각 사용자의 요청을 합산합니다. 각 게스트의 요청은 [trusted proxies](middleware.md#trusting-proxies)가 보고하는 IP 주소별로 집계합니다.

<!-- The logged-in user comes from the session, or from a [request guard](authentication.md), such as an `ApiTokens` guard that reads API tokens. A request guard authenticates the user in its own middleware, so put the throttle after `Authenticate::via`. Otherwise the throttle runs first and counts every request by IP address: -->
로그인한 사용자는 세션 또는 API 토큰을 읽는 `ApiTokens` 가드와 같은 [request guard](authentication.md)에서 가져옵니다. 요청 가드는 자체 미들웨어에서 사용자를 인증하므로 스로틀을 `Authenticate::via` 뒤에 배치하세요. 그렇지 않으면 스로틀이 먼저 실행되어 모든 요청을 IP 주소별로 집계합니다:

```rust
use laravel::auth::Authenticate;

route
    .get("/api/me", users::me)
    .middleware(Authenticate::via::<ApiTokens>())
    .middleware(Throttle::new(Limit::per_minute(60)));
```

<a name="several-limits"></a>
<!-- ### Several limits -->
### Several limits

<!-- To require several limits at once, add them with `and`. A request must be within every limit: -->
여러 제한을 동시에 적용하려면 `and`로 추가하세요. 요청은 모든 제한을 충족해야 합니다:

```rust
route
    .prefix("/exports")
    .middleware(Throttle::new(Limit::per_minute(10)).and(Limit::per_day(100)))
    .group(|route| {
        // ...
    });
```

<a name="one-limit-for-every-client"></a>
<!-- ### One limit for every client -->
### One limit for every client

<!-- To count every client's requests together, call `global`. Give the throttle a bucket too, so that it doesn't share its count with another route's global throttle. This route allows 1,000 sign-ups a minute in total, whoever makes them: -->
모든 클라이언트의 요청을 합산하려면 `global`를 호출하세요. 다른 라우트의 전역 스로틀과 요청 횟수를 공유하지 않도록 스로틀에 버킷도 지정하세요. 이 라우트는 누가 가입하든 분당 총 1,000건의 가입을 허용합니다:

```rust
route
    .post("/signups", signups::store)
    .middleware(Throttle::new(Limit::per_minute(1_000)).bucket("signups").global());
```

<a name="choosing-a-limit-for-each-request"></a>
<!-- ### Choosing a limit for each request -->
### Choosing a limit for each request

<!-- To choose a limit from the request, write a [`#[middleware]` function](middleware.md#defining-middleware) that builds a `Throttle` and calls its `handle` method. The function may take `Auth` and any other argument a handler can. -->
요청을 바탕으로 제한을 선택하려면 `Throttle`를 생성하고 해당 인스턴스의 `handle` 메서드를 호출하는 [`#[middleware]` function](middleware.md#defining-middleware)를 작성하세요. 이 함수는 `Auth` 및 핸들러가 받을 수 있는 다른 모든 인수를 받을 수 있습니다.

<!-- Say each `User` has a `team_id`, and an `api_requests_per_minute` from their team's plan. This middleware counts each team's requests together, and gives guests a lower limit: -->
각 `User`에 `team_id`와 해당 팀의 요금제에서 정해지는 `api_requests_per_minute`가 있다고 가정해 보겠습니다. 이 미들웨어는 각 팀의 요청을 합산하고 게스트에게는 더 낮은 제한을 적용합니다:

```rust
use laravel::auth::Auth;
use laravel::http::middleware::Throttle;
use laravel::http::{Middleware, Next, middleware};
use laravel::rate_limit::Limit;

#[middleware]
pub async fn throttle_api(auth: Auth<User>, request: Request, next: Next) -> laravel::Result<Response> {
    match auth.user().await? {
        Some(user) => {
            Throttle::new(Limit::per_minute(user.api_requests_per_minute))
                .bucket(format!("team:{}", user.team_id))
                .global()
                .handle(request, next)
                .await
        }
        None => Throttle::new(Limit::per_minute(10)).handle(request, next).await,
    }
}
```

<!-- Attach the function like any other middleware: `.middleware(throttle_api)`. -->
다른 미들웨어와 마찬가지로 함수를 연결하세요: `.middleware(throttle_api)`.

<a name="responses"></a>
<!-- ### Responses -->
### Responses

<!-- A throttled route's responses tell the client how many requests it has left: -->
요청 횟수가 제한된 라우트의 응답은 클라이언트에 남은 요청 횟수를 알려줍니다:

```text
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
```

<!-- A request over the limit doesn't reach the handler. It gets a `429 Too Many Requests` instead, with a `Retry-After` header that gives the number of seconds until the client may try again. -->
제한을 초과한 요청은 핸들러에 도달하지 않습니다. 대신 클라이언트가 다시 시도할 수 있을 때까지 남은 초를 알려주는 `Retry-After` 헤더와 함께 `429 Too Many Requests` 응답을 받습니다.

<!-- The `429` is a `TooManyAttempts` [error](errors.md), so it renders as JSON for requests that expect JSON, and as an error page otherwise. To show your own page, register a renderer in `src/app.rs`. Laravel adds the rate limit headers to your renderer's response: -->
`429`은 `TooManyAttempts` [error](errors.md)이므로 JSON을 기대하는 요청에는 JSON으로 렌더링되고, 그 외에는 오류 페이지로 렌더링됩니다. 사용자 정의 페이지를 표시하려면 `src/app.rs`에 렌더러를 등록하세요. Laravel은 렌더러의 응답에 요청 횟수 제한 헤더를 추가합니다:

```rust
use laravel::inertia::props;
use laravel::rate_limit::TooManyAttempts;

.with_exceptions(|exceptions, _| {
    exceptions.render(|error: &TooManyAttempts, request, status| {
        let seconds = error.retry_after().as_secs().max(1);
        let page = request.inertia()?.render("Errors/TooManyAttempts", props! { seconds => seconds });

        Some((status, page).into_response())
    });
})
```

<a name="limiting-your-own-code"></a>
<!-- ## Limiting your own code -->
## Limiting your own code

<!-- The functions in `laravel::rate_limit` take a key and a `Limit`. The key may be any string you choose that names what you're limiting, such as `messages:` and the user's ID. -->
`laravel::rate_limit`의 함수는 키와 `Limit`을 받습니다. 키는 `messages:`와 사용자 ID처럼 제한 대상을 나타내도록 선택한 임의의 문자열일 수 있습니다.

<!-- `attempt` counts an attempt. It returns a `Quota` when the attempt is within the limit, or a `TooManyAttempts` when it isn't. The outer `Result` reports a cache failure, so in a handler, `??` turns an attempt over the limit into the same `429` that `Throttle` responds with: -->
`attempt`은 시도 횟수를 집계합니다. 시도가 제한 이내이면 `Quota`을 반환하고, 그렇지 않으면 `TooManyAttempts`를 반환합니다. 바깥쪽 `Result`는 캐시 실패를 보고하므로, 핸들러에서 `??`는 제한을 초과한 시도를 `Throttle`이 응답하는 것과 동일한 `429`로 변환합니다:

```rust
use laravel::auth::Authenticated;
use laravel::rate_limit::{self, Limit};

pub async fn store(user: Authenticated<User>) -> laravel::Result<Redirect> {
    rate_limit::attempt(&format!("messages:{}", user.id), Limit::per_minute(5)).await??;

    // Send the message...

    Ok(Redirect::back())
}
```

<a name="counting-only-some-attempts"></a>
<!-- ### Counting only some attempts -->
### Counting only some attempts

<!-- Sometimes only some outcomes should count, such as failed logins. To check the limit without counting an attempt, call `check`, then count it afterward with `hit`. `clear` forgets a key's attempts. -->
로그인 실패처럼 일부 결과만 집계해야 할 때가 있습니다. 시도 횟수를 집계하지 않고 제한을 확인하려면 `check`을 호출한 다음, 나중에 `hit`으로 집계하세요. `clear`는 키의 시도 기록을 삭제합니다.

<!-- This login handler allows 5 failed attempts a minute for each email address and IP address, and forgets the failures once the user logs in: -->
이 로그인 핸들러는 각 이메일 주소와 IP 주소에 대해 분당 5회의 실패한 시도를 허용하고, 사용자가 로그인하면 실패 기록을 삭제합니다:

```rust
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::rate_limit::{self, Limit};
use laravel::validation::ValidRequest;

const LOGIN: Limit = Limit::per_minute(5);

#[laravel::form]
#[validate(anyone)]
pub struct Login {
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
}

pub async fn login(auth: Auth<User>, login: ValidRequest<Login>) -> laravel::Result<Redirect> {
    let ip = login.request().ip().map(|ip| ip.to_string()).unwrap_or_default();
    let key = format!("login:{}|{ip}", login.email.to_lowercase());

    rate_limit::check(&key, LOGIN).await??;

    if let Err(error) = auth.attempt(&login.email, &login.password).await {
        rate_limit::hit(&key, LOGIN).await?;
        return Err(error);
    }

    rate_limit::clear(&key, LOGIN).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

<!-- [`ValidRequest`](validation.md#reading-the-request-with-the-input) gives the handler the request as well as the validated `Login` form, so it can read the IP address. -->
[`ValidRequest`](validation.md#reading-the-request-with-the-input)는 핸들러에 유효성 검사를 마친 `Login` 폼과 함께 요청을 전달하므로, 핸들러에서 IP 주소를 읽을 수 있습니다.

<a name="outside-a-request"></a>
<!-- ### Outside a request -->
### Outside a request

<!-- Outside a handler, match the result instead. A [queued job](queues.md) can put itself back on the queue until the limit allows it to run. This job sends at most 14 newsletters a second: -->
핸들러 외부에서는 대신 결과에 대해 패턴 매칭을 사용하세요. [queued job](queues.md)는 제한에 따라 실행이 허용될 때까지 자신을 큐에 다시 넣을 수 있습니다. 이 작업은 초당 최대 14개의 뉴스레터를 보냅니다:

```rust
use laravel::queue::{Attempt, Queueable, job};
use laravel::rate_limit::{self, Limit};

#[derive(Queueable)]
pub struct SendNewsletter {
    pub user_id: i64,
}

#[job(retry_for = 1.hours())]
impl SendNewsletter {
    async fn handle(self, attempt: &Attempt) -> laravel::Result<()> {
        match rate_limit::attempt("newsletter", Limit::per_second(14)).await? {
            Ok(_) => {
                // Send the newsletter...
            }
            Err(too_many) => attempt.release(too_many.retry_after()),
        }

        Ok(())
    }
}
```

<!-- A job that releases itself often needs a `retry_for` rather than a number of tries, as [Queues](queues.md#limiting-errors) describes. -->
[Queues](queues.md#limiting-errors)에서 설명하듯이, 자신을 큐에 다시 넣는 작업에는 시도 횟수보다 `retry_for`가 필요한 경우가 많습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Each test application has its own memory cache, so counts don't carry over between tests. To test what happens later, [travel in time](testing.md#time-travel) rather than wait: -->
각 테스트 애플리케이션에는 자체 메모리 캐시가 있으므로 횟수가 테스트 간에 이어지지 않습니다. 나중에 어떤 일이 일어나는지 테스트하려면 기다리는 대신 [travel in time](testing.md#time-travel):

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

<!-- Requests from a test come from `127.0.0.1`. Use `with_ip` to send a request from another client, and `acting_as` to send one as a logged-in user. -->
테스트의 요청은 `127.0.0.1`에서 전송됩니다. 다른 클라이언트에서 요청을 보내려면 `with_ip`를 사용하고, 로그인한 사용자로 요청을 보내려면 `acting_as`를 사용하세요.
