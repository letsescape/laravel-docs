# Rate Limiting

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
## Introduction

Rate limits keep one client from using more than its share: they stop a bot from guessing passwords, keep a busy API client from slowing down everyone else, and keep your app within a mail provider's sending limits. A rate limit allows a number of attempts within a span of time, such as 60 requests a minute.

The `Throttle` middleware limits the requests to a route, and the functions in `laravel::rate_limit` limit any code you write.

<a name="cache-configuration"></a>
### Cache configuration

Laravel counts attempts in your default [cache store](cache.md). The memory, database, and Redis stores support rate limiting. The memory store keeps counts in one process, so when you run more than one server, use the database or Redis store so that every server shares the counts.

<a name="defining-limits"></a>
## Defining limits

A `Limit` is a number of attempts and a span of time. You may keep one in a `const`:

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

A client may use all of a limit's attempts at once, then gets them back one at a time. A client that makes 60 requests to a `per_minute(60)` route in a few seconds may make its next request about a second later, and one more each second after that.

<a name="throttling-routes"></a>
## Throttling routes

To limit the requests to a route, attach a `Throttle` in a route file:

```rust
use laravel::http::middleware::Throttle;
use laravel::rate_limit::Limit;

pub fn routes(route: &mut Router) {
    route.post("/messages", messages::store).middleware(Throttle::new(Limit::per_minute(60)));
}
```

A `Throttle` goes anywhere [middleware](middleware.md) go, so you may also attach it to a group, or to every route in the `api` group in `src/app.rs`:

```rust
.with_middleware(|middleware, _| {
    middleware.api(|api| {
        api.append(Throttle::new(Limit::per_minute(60)));
    });
})
```

Routes with the same limit share each client's count. A client that makes 60 requests to `/messages` above is also out of requests on every other route throttled at `per_minute(60)`. To give a route a count of its own, put its throttle in a bucket:

```rust
route.post("/uploads", uploads::store).middleware(Throttle::new(Limit::per_minute(60)).bucket("uploads"));
```

When a route has throttles from several groups, each one counts the request. To keep a group's throttle off one route, use [`without_middleware::<Throttle>()`](middleware.md#excluding-middleware).

<a name="who-a-throttle-counts"></a>
### Who a throttle counts

A throttle counts each logged-in user's requests together, from any device or IP address. It counts each guest by IP address, as your [trusted proxies](middleware.md#trusting-proxies) report it.

The logged-in user comes from the session, or from a [request guard](authentication.md), such as an `ApiTokens` guard that reads API tokens. A request guard authenticates the user in its own middleware, so put the throttle after `Authenticate::via`. Otherwise the throttle runs first and counts every request by IP address:

```rust
use laravel::auth::Authenticate;

route
    .get("/api/me", users::me)
    .middleware(Authenticate::via::<ApiTokens>())
    .middleware(Throttle::new(Limit::per_minute(60)));
```

<a name="several-limits"></a>
### Several limits

To require several limits at once, add them with `and`. A request must be within every limit:

```rust
route
    .prefix("/exports")
    .middleware(Throttle::new(Limit::per_minute(10)).and(Limit::per_day(100)))
    .group(|route| {
        // ...
    });
```

<a name="one-limit-for-every-client"></a>
### One limit for every client

To count every client's requests together, call `global`. Give the throttle a bucket too, so that it doesn't share its count with another route's global throttle. This route allows 1,000 sign-ups a minute in total, whoever makes them:

```rust
route
    .post("/signups", signups::store)
    .middleware(Throttle::new(Limit::per_minute(1_000)).bucket("signups").global());
```

<a name="choosing-a-limit-for-each-request"></a>
### Choosing a limit for each request

To choose a limit from the request, write a [`#[middleware]` function](middleware.md#defining-middleware) that builds a `Throttle` and calls its `handle` method. The function may take `Auth` and any other argument a handler can.

Say each `User` has a `team_id`, and an `api_requests_per_minute` from their team's plan. This middleware counts each team's requests together, and gives guests a lower limit:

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

Attach the function like any other middleware: `.middleware(throttle_api)`.

<a name="responses"></a>
### Responses

A throttled route's responses tell the client how many requests it has left:

```text
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
```

A request over the limit doesn't reach the handler. It gets a `429 Too Many Requests` instead, with a `Retry-After` header that gives the number of seconds until the client may try again.

The `429` is a `TooManyAttempts` [error](errors.md), so it renders as JSON for requests that expect JSON, and as an error page otherwise. To show your own page, register a renderer in `src/app.rs`. Laravel adds the rate limit headers to your renderer's response:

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
## Limiting your own code

The functions in `laravel::rate_limit` take a key and a `Limit`. The key may be any string you choose that names what you're limiting, such as `messages:` and the user's ID.

`attempt` counts an attempt. It returns a `Quota` when the attempt is within the limit, or a `TooManyAttempts` when it isn't. The outer `Result` reports a cache failure, so in a handler, `??` turns an attempt over the limit into the same `429` that `Throttle` responds with:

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
### Counting only some attempts

Sometimes only some outcomes should count, such as failed logins. To check the limit without counting an attempt, call `check`, then count it afterward with `hit`. `clear` forgets a key's attempts.

This login handler allows 5 failed attempts a minute for each email address and IP address, and forgets the failures once the user logs in:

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

[`ValidRequest`](validation.md#reading-the-request-with-the-input) gives the handler the request as well as the validated `Login` form, so it can read the IP address.

<a name="outside-a-request"></a>
### Outside a request

Outside a handler, match the result instead. A [queued job](queues.md) can put itself back on the queue until the limit allows it to run. This job sends at most 14 newsletters a second:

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

A job that releases itself often needs a `retry_for` rather than a number of tries, as [Queues](queues.md#limiting-errors) describes.

<a name="testing"></a>
## Testing

Each test application has its own memory cache, so counts don't carry over between tests. To test what happens later, [travel in time](testing.md#time-travel) rather than wait:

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

Requests from a test come from `127.0.0.1`. Use `with_ip` to send a request from another client, and `acting_as` to send one as a logged-in user.
