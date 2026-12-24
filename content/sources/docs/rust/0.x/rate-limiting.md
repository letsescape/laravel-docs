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
## Introduction

Rate limiting lets you cap how often an action can occur within a given time window. For example, you might allow each user to post 60 messages per minute. Once a user exceeds that limit, Laravel rejects subsequent requests with a `429 Too Many Requests` response.

Rate limits also help protect your application from brute-force login attempts, keep high-volume API clients from degrading performance for other users, and keep background jobs within third-party API quotas.

<a name="cache-configuration"></a>
### Cache configuration

Laravel tracks rate limit attempts in your default [cache store](cache.md). The memory, database, and Redis stores all support rate limiting. Because the memory store is local to a single process and resets on restart, use it only for local development and tests. In production, use the database or Redis store so rate limit counters persist across deploys and are shared across all application servers.

<a name="throttling-routes"></a>
## Throttling routes

To limit how often clients can access a route, attach the `Throttle` middleware in your route file. For example, this route allows up to 60 messages per minute from each client:

```rust
use laravel::http::middleware::Throttle;

pub fn routes(route: &mut Router) {
    route
        .post("/messages", messages::store)
        .middleware(Throttle::per_minute(60));
}
```

Alongside `per_minute`, `Throttle` offers `per_second`, `per_hour`, `per_day`, and `per` with a custom span like `Throttle::per(100, 5.minutes())`. You can also construct a `Throttle` from a [`Limit`](#limiting-your-own-code) with `Throttle::new(limit)`.

Limits do not reset all at once at the end of a window. Instead, Laravel uses a [token bucket](https://en.wikipedia.org/wiki/Token_bucket) algorithm: a client can burst through its allowance immediately and then regains capacity steadily over time. With a limit of 60 requests per minute, a client that sends 60 requests in a few seconds can make its next request roughly one second later, and one more each second after that.

Because `Throttle` is standard [middleware](middleware.md), you can apply it to route groups or middleware stacks. To rate limit every route in your API, append a throttle to the `api` middleware group in `src/app.rs`:

```rust
.with_middleware(|middleware, _| {
    middleware.api(|api| {
        api.append(Throttle::per_minute(60));
    });
})
```

Routes configured with the same limit share a counter per client. For example, a client that sends 60 requests to `/messages` above has also exhausted its quota on any other route throttled at `per_minute(60)`. To isolate a route under its own counter, give the throttle a bucket name:

```rust
route
    .post("/uploads", uploads::store)
    .middleware(Throttle::per_minute(60).bucket("uploads"));
```

If a route sits inside multiple groups that each define a throttle, every throttle evaluates the request. To exclude a route from an inherited throttle (for example, a health check endpoint polled by your monitoring service), use [`without_middleware`](middleware.md#excluding-middleware):

```rust
route.get("/status", status::show).without_middleware::<Throttle>();
```

<a name="how-requests-are-counted"></a>
### How requests are counted

For authenticated users, Laravel counts requests by user ID across devices and IP addresses. For guests, Laravel uses the client address reported by your [trusted proxies](middleware.md#trusting-proxies). Each IPv4 address gets its own limit. IPv6 addresses on the same `/64` network share a limit, so changing addresses within that network doesn't reset the count.

Laravel resolves the authenticated user from the session or from a [request guard](authentication.md#request-guards) like `ApiTokens`. Because request guards authenticate inside `Authenticate::via`, attach `Throttle` after it so the throttle can identify the user rather than counting them as a guest:

```rust
use laravel::auth::Authenticate;

route
    .get("/api/me", users::me)
    .middleware(Authenticate::via::<ApiTokens>())
    .middleware(Throttle::per_minute(60));
```

<a name="several-limits"></a>
### Several limits

Sometimes a single window isn't enough. For example, an export route might permit bursts of 10 exports per minute while capping total usage at 100 per day. Chain additional limits with `and`; a request is allowed only when it satisfies every limit:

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
### One limit for every client

Some limits protect your application globally rather than per user, such as capping total sign-ups per minute across all traffic. Call `global` to share one counter across every client, and assign a bucket name so it doesn't collide with other global throttles:

```rust
route
    .post("/signups", signups::store)
    .middleware(Throttle::per_minute(1_000).bucket("signups").global());
```

<a name="choosing-a-limit-for-each-request"></a>
### Choosing a limit for each request

When the appropriate limit depends on the caller (for example, offering higher API quotas on paid plans), write a [`#[middleware]` function](middleware.md#defining-middleware) that constructs a `Throttle` dynamically and delegates to its `handle` method.

For example, suppose each `User` is a member of a `Team` whose plan sets `api_requests_per_minute`. This middleware calls `by` to share a limit across all members of a signed-in user's team and sets a lower limit for guests:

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

Whereas `bucket` names the feature or group of routes being counted, `by` chooses who the counter tracks in place of the authenticated user or client network, and `global` shares one counter across all clients. You may combine `bucket` and `by` to keep separate counters per feature for the same key, or to carry over a team's usage when their plan limit changes.

Then attach `throttle_api` to your routes or route groups:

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
### Responses

Laravel includes two headers on every response from a throttled route indicating the configured limit and remaining attempts:

```text
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
```

Requests that exceed the limit never reach your handler. Instead, Laravel returns a `429 Too Many Requests` response with a `Retry-After` header indicating how many seconds the client should wait before retrying.

Because the `429` response is produced from a `TooManyAttempts` [error](errors.md), Laravel renders JSON for API requests and an error page for browser requests. To render a custom response, like an Inertia page showing the remaining wait time, register a renderer for `TooManyAttempts` in `src/app.rs`. Laravel still attaches the rate limit headers automatically:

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
## Limiting your own code

Not every rate limit belongs on an entire route. You might limit a user to sending 5 messages per minute inside a broader handler, or throttle calls to a third-party API from a background job. For these cases, call the functions in `laravel::rate_limit` directly. Each function accepts a key string identifying what you are limiting, such as `messages:` followed by the user's ID. Because each key tracks one counter, use distinct keys if you want to enforce multiple windows against the same action.

`attempt` records an attempt and checks whether it falls within the limit. It returns a nested result: the outer `Result` reports cache errors, while the inner `Result` returns `Ok(Quota)` when allowed or `Err(TooManyAttempts)` when throttled. In a handler, `??` unwraps both so a throttled call produces the same `429` response as `Throttle`:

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
### Clearing attempts

Sometimes a successful action should reset a client's rate limit. On a login form, for example, [calling `throttle` on the login attempt](authentication.md#throttling-login-attempts) clears the count when the user signs in and reports any wait as a validation error.

If you'd rather return a `429` response, you may manage the count yourself. Call `rate_limit::attempt` before checking the password so concurrent requests can't slip past the limit, then call `rate_limit::clear` after login succeeds:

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

The handler extracts [`ValidRequest`](validation.md#reading-the-request-with-the-input) instead of `Valid` so it can read both the validated `Login` fields and the client's network. `ip_network()` returns the IPv4 address or the IPv6 `/64` network, such as `2001:db8::/64`.

<a name="counting-only-some-attempts"></a>
### Counting only some attempts

Other times you only want to count failed attempts without letting a valid request clear previous failures. When redeeming a coupon code, for example, valid codes shouldn't count against the user's limit, and a valid code shouldn't reset their failed guesses. Call `check` to verify remaining capacity without incrementing the counter, then call `hit` only when the attempt fails.

This handler allows 5 invalid coupon codes per hour for each user:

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
### Outside a request

Inside a [queued job](queues.md), propagating `TooManyAttempts` with `??` automatically releases the job back onto the queue until the rate limit allows it to run instead of failing the job. For example, this job stays within a mail provider's limit of 14 sends per second:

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

Because a rate-limited job may be released many times before running, configure `retry_for` rather than a fixed `tries` count. If the next available slot falls past the job's `retry_for` window, Laravel fails the job immediately with `TooManyAttempts` rather than letting it wait. To also cap genuine failures while allowing releases, configure `max_errors` as described in [limiting errors](queues.md#limiting-errors).

If you want custom behavior when a job hits a rate limit (for example, deleting it), match on the inner result instead of using `??`:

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
## Testing

Each test runs with an isolated application and in-memory cache, so rate limit counters never leak between tests. To verify that limits recover as time passes, [travel forward in time](testing.md#time-travel) instead of sleeping:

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

Test requests originate from `127.0.0.1` by default. Use `with_ip` to simulate multiple guest clients, or `acting_as` to test per-user limits:

```rust
app.post("/messages").with_ip([203, 0, 113, 7]).await.assert_ok();

app.post("/messages").acting_as(&user).await.assert_ok();
```
