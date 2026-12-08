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
レート制限は、1つのクライアントが割り当てられた分を超えて利用することを防ぎます。ボットによるパスワードの推測を阻止し、大量のリクエストを送るAPIクライアントが他のすべての利用者の処理を遅くすることを防ぎ、アプリがメールプロバイダーの送信制限内に収まるようにします。レート制限は、1分間に60件のリクエストなど、一定の時間内に一定回数の試行を許可します。

<!-- The `Throttle` middleware limits the requests to a route, and the functions in `laravel::rate_limit` limit any code you write. -->
`Throttle`ミドルウェアはルートへのリクエストを制限し、`laravel::rate_limit`の関数は記述した任意のコードを制限します。

<a name="cache-configuration"></a>
<!-- ### Cache configuration -->
### Cache configuration

<!-- Laravel counts attempts in your default [cache store](cache.md). The memory, database, and Redis stores support rate limiting. The memory store keeps counts in one process, so when you run more than one server, use the database or Redis store so that every server shares the counts. -->
Laravelは、デフォルトの[cache store](cache.md)で試行回数をカウントします。メモリ、データベース、Redisの各ストアはレート制限に対応しています。メモリストアは1つのプロセス内でカウントを保持するため、複数のサーバーを実行する場合は、すべてのサーバーがカウントを共有できるように、データベースストアまたはRedisストアを使用してください。

<a name="defining-limits"></a>
<!-- ## Defining limits -->
## Defining limits

<!-- A `Limit` is a number of attempts and a span of time. You may keep one in a `const`: -->
`Limit`は試行回数と時間の長さを表します。`const`に保持できます。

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
クライアントは、制限で許可された試行回数を一度にすべて使い切ることができ、その後、試行可能な回数が1回ずつ回復します。`per_minute(60)`のルートに数秒間で60件のリクエストを送信したクライアントは、約1秒後に次のリクエストを送信でき、その後は毎秒もう1件ずつ送信できます。

<a name="throttling-routes"></a>
<!-- ## Throttling routes -->
## Throttling routes

<!-- To limit the requests to a route, attach a `Throttle` in a route file: -->
ルートへのリクエストを制限するには、ルートファイル内で`Throttle`を適用します。

```rust
use laravel::http::middleware::Throttle;
use laravel::rate_limit::Limit;

pub fn routes(route: &mut Router) {
    route.post("/messages", messages::store).middleware(Throttle::new(Limit::per_minute(60)));
}
```

<!-- A `Throttle` goes anywhere [middleware](middleware.md) go, so you may also attach it to a group, or to every route in the `api` group in `src/app.rs`: -->
`Throttle`は[middleware](middleware.md)を適用できる場所ならどこにでも適用できるため、グループに適用することも、`src/app.rs`内の`api`グループのすべてのルートに適用することもできます。

```rust
.with_middleware(|middleware, _| {
    middleware.api(|api| {
        api.append(Throttle::new(Limit::per_minute(60)));
    });
})
```

<!-- Routes with the same limit share each client's count. A client that makes 60 requests to `/messages` above is also out of requests on every other route throttled at `per_minute(60)`. To give a route a count of its own, put its throttle in a bucket: -->
同じ制限を持つルートは、各クライアントのカウントを共有します。上記の `/messages` に 60 回のリクエストを行ったクライアントは、`per_minute(60)` でスロットリングされる他のすべてのルートでもリクエストを行えなくなります。ルートに独自のカウントを持たせるには、そのスロットルをバケットに入れます:

```rust
route.post("/uploads", uploads::store).middleware(Throttle::new(Limit::per_minute(60)).bucket("uploads"));
```

<!-- When a route has throttles from several groups, each one counts the request. To keep a group's throttle off one route, use [`without_middleware::<Throttle>()`](middleware.md#excluding-middleware). -->
ルートに複数のグループからのスロットルがある場合、それぞれがリクエストをカウントします。あるルートにグループのスロットルを適用しないようにするには、[`without_middleware::<Throttle>()`](middleware.md#excluding-middleware) を使用します。

<a name="who-a-throttle-counts"></a>
<!-- ### Who a throttle counts -->
### Who a throttle counts

<!-- A throttle counts each logged-in user's requests together, from any device or IP address. It counts each guest by IP address, as your [trusted proxies](middleware.md#trusting-proxies) report it. -->
スロットルは、ログイン済みの各ユーザーのリクエストを、デバイスや IP アドレスにかかわらずまとめてカウントします。ゲストについては、[trusted proxies](middleware.md#trusting-proxies) が報告する IP アドレスごとにカウントします。

<!-- The logged-in user comes from the session, or from a [request guard](authentication.md), such as an `ApiTokens` guard that reads API tokens. A request guard authenticates the user in its own middleware, so put the throttle after `Authenticate::via`. Otherwise the throttle runs first and counts every request by IP address: -->
ログイン済みユーザーは、セッション、または API トークンを読み取る `ApiTokens` ガードなどの [request guard](authentication.md) から取得されます。リクエストガードは独自のミドルウェアでユーザーを認証するため、スロットルは `Authenticate::via` の後に配置してください。そうしないと、スロットルが先に実行され、すべてのリクエストを IP アドレスごとにカウントします:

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
複数の制限を同時に適用するには、`and` で追加します。リクエストはすべての制限内に収まる必要があります:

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
すべてのクライアントのリクエストをまとめてカウントするには、`global` を呼び出します。別のルートのグローバルスロットルとカウントを共有しないように、スロットルにはバケットも指定してください。このルートでは、誰が登録するかにかかわらず、1 分あたり合計 1,000 件の新規登録を許可します:

```rust
route
    .post("/signups", signups::store)
    .middleware(Throttle::new(Limit::per_minute(1_000)).bucket("signups").global());
```

<a name="choosing-a-limit-for-each-request"></a>
<!-- ### Choosing a limit for each request -->
### Choosing a limit for each request

<!-- To choose a limit from the request, write a [`#[middleware]` function](middleware.md#defining-middleware) that builds a `Throttle` and calls its `handle` method. The function may take `Auth` and any other argument a handler can. -->
リクエストに基づいて制限を選択するには、`Throttle` を構築してその `handle` メソッドを呼び出す [`#[middleware]` function](middleware.md#defining-middleware) を記述します。この関数は、`Auth` と、ハンドラーが受け取れるその他の任意の引数を受け取ることができます。

<!-- Say each `User` has a `team_id`, and an `api_requests_per_minute` from their team's plan. This middleware counts each team's requests together, and gives guests a lower limit: -->
各 `User` が `team_id` と、所属チームのプランに基づく `api_requests_per_minute` を持つとします。このミドルウェアは、各チームのリクエストをまとめてカウントし、ゲストにはより低い上限を設定します:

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
他のミドルウェアと同様に関数を適用します: `.middleware(throttle_api)`。

<a name="responses"></a>
<!-- ### Responses -->
### Responses

<!-- A throttled route's responses tell the client how many requests it has left: -->
レート制限が適用されたルートのレスポンスは、残りのリクエスト数をクライアントに伝えます:

```text
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
```

<!-- A request over the limit doesn't reach the handler. It gets a `429 Too Many Requests` instead, with a `Retry-After` header that gives the number of seconds until the client may try again. -->
制限を超えたリクエストはハンドラーに到達しません。代わりに `429 Too Many Requests` が返され、クライアントが再試行できるまでの秒数を示す `Retry-After` ヘッダーが付与されます。

<!-- The `429` is a `TooManyAttempts` [error](errors.md), so it renders as JSON for requests that expect JSON, and as an error page otherwise. To show your own page, register a renderer in `src/app.rs`. Laravel adds the rate limit headers to your renderer's response: -->
`429` は `TooManyAttempts` [error](errors.md) なので、JSON を期待するリクエストには JSON として、それ以外にはエラーページとしてレンダリングされます。独自のページを表示するには、`src/app.rs` にレンダラーを登録します。Laravel は、レンダラーのレスポンスにレート制限ヘッダーを追加します:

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
`laravel::rate_limit` の関数は、キーと `Limit` を受け取ります。キーには、`messages:` とユーザー ID など、制限する対象を表す任意の文字列を使用できます。

<!-- `attempt` counts an attempt. It returns a `Quota` when the attempt is within the limit, or a `TooManyAttempts` when it isn't. The outer `Result` reports a cache failure, so in a handler, `??` turns an attempt over the limit into the same `429` that `Throttle` responds with: -->
`attempt` は試行をカウントします。試行が制限内であれば `Quota` を返し、そうでなければ `TooManyAttempts` を返します。外側の `Result` はキャッシュの障害を報告するため、ハンドラー内では、`??` によって制限を超えた試行が、`Throttle` が返すものと同じ `429` に変換されます:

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
ログインの失敗など、特定の結果だけをカウントすべき場合があります。試行をカウントせずに制限を確認するには、`check` を呼び出し、その後で `hit` を使ってカウントします。`clear` は、キーに対応する試行の記録を消去します。

<!-- This login handler allows 5 failed attempts a minute for each email address and IP address, and forgets the failures once the user logs in: -->
このログインハンドラーは、メールアドレスと IP アドレスごとに 1 分間に 5 回の失敗を許容し、ユーザーがログインすると失敗の記録を消去します:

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
[`ValidRequest`](validation.md#reading-the-request-with-the-input) は、検証済みの `Login` フォームとともにリクエストをハンドラーに渡すため、ハンドラーは IP アドレスを読み取れます。

<a name="outside-a-request"></a>
<!-- ### Outside a request -->
### Outside a request

<!-- Outside a handler, match the result instead. A [queued job](queues.md) can put itself back on the queue until the limit allows it to run. This job sends at most 14 newsletters a second: -->
ハンドラーの外では、代わりに結果をパターンマッチします。[queued job](queues.md) は、制限によって実行が許可されるまで、自身をキューに戻すことができます。このジョブは、1 秒あたり最大 14 件のニュースレターを送信します。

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
自身をリリースするジョブでは、[Queues](queues.md#limiting-errors) で説明されているように、試行回数ではなく `retry_for` が必要になることがよくあります。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Each test application has its own memory cache, so counts don't carry over between tests. To test what happens later, [travel in time](testing.md#time-travel) rather than wait: -->
各テストアプリケーションには独自のメモリキャッシュがあるため、カウントがテスト間で引き継がれることはありません。時間が経過した後の動作をテストするには、待つ代わりに [travel in time](testing.md#time-travel) を使用します。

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
テストからのリクエストは `127.0.0.1` から送信されます。別のクライアントからリクエストを送信するには `with_ip` を、ログイン済みのユーザーとして送信するには `acting_as` を使用します。
