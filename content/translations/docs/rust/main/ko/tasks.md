<!-- # Concurrency and Tasks -->
# Concurrency and Tasks

<!--
- [Introduction](#introduction)
- [Running operations concurrently](#concurrent-operations)
- [Time limits and pauses](#time-limits-and-pauses)
- [Background work](#managed-background-work)
- [Spawned tasks](#spawned-tasks)
- [Blocking work](#blocking-work)
- [Ticks](#ticks)
    - [Testing ticks](#testing-ticks)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Running operations concurrently](#concurrent-operations)
- [Time limits and pauses](#time-limits-and-pauses)
- [Background work](#managed-background-work)
- [Spawned tasks](#spawned-tasks)
- [Blocking work](#blocking-work)
- [Ticks](#ticks)
    - [Testing ticks](#testing-ticks)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sometimes a request needs to do several slow things that don't depend on one another, such as counting the users and the orders for a dashboard. Running them at the same time makes the response as slow as the slowest one, rather than all of them added together. Other work doesn't need to hold up the response at all, such as notifying a webhook after an order ships. -->
때로는 요청을 처리할 때 대시보드에 표시할 사용자 수와 주문 수를 세는 것처럼 서로 의존하지 않는 느린 작업을 여러 개 수행해야 합니다. 이런 작업을 동시에 실행하면 응답에 걸리는 시간은 모든 작업 시간을 합한 값이 아니라 가장 느린 작업에 걸리는 시간이 됩니다. 주문 배송 후 웹훅에 알림을 보내는 것처럼 응답을 전혀 지연시킬 필요가 없는 작업도 있습니다.

<!-- The `laravel::task` module runs work concurrently and in the background. Use its helpers rather than `tokio::spawn`. They carry the application's context and tracing span into the work, so `resolve`, `config`, the HTTP client, and logging keep working there. -->
`laravel::task` 모듈은 작업을 동시에, 그리고 백그라운드에서 실행합니다. `tokio::spawn` 대신 이 모듈의 헬퍼를 사용하세요. 이 헬퍼는 애플리케이션의 컨텍스트와 트레이싱 스팬을 작업으로 전달하므로, 그 안에서도 `resolve`, `config`, HTTP 클라이언트, 로깅이 계속 작동합니다.

<a name="concurrent-operations"></a>
<!-- ## Running operations concurrently -->
## Running operations concurrently

<!-- To run a few operations at the same time and wait for all of them, use `try_join!`. It returns every value in the order you wrote the operations, or the first error. This dashboard handler counts the users and the orders at once: -->
여러 연산을 동시에 실행하고 모두 완료될 때까지 기다리려면 `try_join!`를 사용하세요. 연산을 작성한 순서대로 모든 값을 반환하거나, 첫 번째 오류를 반환합니다. 다음 대시보드 핸들러는 사용자 수와 주문 수를 동시에 셉니다:

```rust
use laravel::db;
use laravel::prelude::*;
use laravel::task;

pub async fn show() -> laravel::Result<Json<serde_json::Value>> {
    let (users, orders) = task::try_join!(db::table("users").count(), db::table("orders").count())?;

    Ok(Json(json!({ "users": users, "orders": orders })))
}
```

<!-- Pass the operations without `.await`, because the macro awaits them for you. When the operations don't return a `Result`, use `join!` instead, which takes the same arguments and waits for every one. -->
매크로가 대신 기다려 주므로 `.await` 없이 연산을 전달하세요. 연산이 `Result`를 반환하지 않는 경우에는 대신 `join!`를 사용하세요. 동일한 인수를 받고 모든 연산이 완료될 때까지 기다립니다.

<!-- To wait for whichever of several operations finishes first, use `select!`. It runs the branch of the first operation to finish and drops the others, which cancels them. This handler asks two rate services and uses the first answer: -->
여러 연산 중 어느 것이든 가장 먼저 완료되는 것을 기다리려면 `select!`를 사용하세요. 가장 먼저 완료된 연산의 분기를 실행하고 나머지는 드롭하여 취소합니다. 다음 핸들러는 두 환율 서비스에 요청하고 먼저 도착한 응답을 사용합니다:

```rust
use laravel::http::client;
use laravel::task;

pub async fn rates() -> laravel::Result<String> {
    let response = task::select! {
        response = client::get("https://rates.example.com/latest") => response?,
        response = client::get("https://backup-rates.example.com/latest") => response?,
    };

    Ok(response.text().into_owned())
}
```

<!-- These are Tokio's own macros. They run the operations within the current task, so the operations may borrow the handler's local values. The operations share one thread, and one runs while the others wait, which suits database queries and HTTP requests. Code that blocks the thread blocks the other operations too, so move it to [`spawn_blocking`](#blocking-work). -->
이 매크로들은 Tokio 자체 매크로입니다. 현재 태스크 안에서 연산을 실행하므로 연산은 핸들러의 지역 값을 빌릴 수 있습니다. 연산들은 하나의 스레드를 공유하며, 다른 연산들이 기다리는 동안 하나가 실행되므로 데이터베이스 쿼리와 HTTP 요청에 적합합니다. 스레드를 블로킹하는 코드는 다른 연산도 블로킹하므로 [`spawn_blocking`](#blocking-work)로 옮기세요.

<a name="time-limits-and-pauses"></a>
<!-- ## Time limits and pauses -->
## Time limits and pauses

<!-- A handler that calls another service waits as long as that service takes, and a slow service can hold up your response for a long time. To give an operation a time limit, pass the limit and the operation to `timeout`. The operation's own `Result` comes back inside the timeout's, so write `??`: -->
다른 서비스를 호출하는 핸들러는 해당 서비스의 처리 시간만큼 기다리며, 서비스가 느리면 응답이 오랫동안 지연될 수 있습니다. 연산에 시간 제한을 설정하려면 제한 시간과 연산을 `timeout`에 전달하세요. 연산 자체의 `Result`는 타임아웃 결과 안에 담겨 반환되므로 `??`라고 작성하세요:

```rust
use laravel::http::client;
use laravel::task;
use laravel::time::ToSpan;

pub async fn rates() -> laravel::Result<String> {
    let response = task::timeout(3.seconds(), client::get("https://rates.example.com/latest")).await??;

    Ok(response.text().into_owned())
}
```

<!-- When the operation doesn't finish in time, `timeout` cancels it and fails with `task::TimedOut`, which responds with a `504`. The outer `Result` fails only when time runs out, so you may match on it to fall back instead, such as to the last rates you cached: -->
작업이 시간 내에 완료되지 않으면 `timeout`가 작업을 취소하고 `task::TimedOut` 오류로 실패하며, 이 오류는 `504` 응답을 반환합니다. 바깥쪽 `Result`는 시간이 초과된 경우에만 실패하므로, 이를 패턴 매칭하여 마지막으로 캐시한 환율 등의 대체 값을 사용할 수 있습니다:

```rust
use laravel::cache;
use laravel::http::client;
use laravel::task;
use laravel::time::ToSpan;

pub async fn rates() -> laravel::Result<String> {
    match task::timeout(3.seconds(), client::get("https://rates.example.com/latest")).await {
        Ok(response) => Ok(response?.text().into_owned()),
        Err(_) => Ok(cache::get::<String>("rates").await?.unwrap_or_default()),
    }
}
```

<!-- To pause, such as between calls to an API that limits how often you may call it, await `sleep`. It doesn't block the thread, so other requests keep running while it waits: -->
호출 빈도가 제한된 API를 호출하는 사이에 잠시 쉬는 등의 경우에는 `sleep`를 await하세요. 스레드를 차단하지 않으므로 기다리는 동안에도 다른 요청은 계속 실행됩니다:

```rust
task::sleep(500.milliseconds()).await;
```

<a name="managed-background-work"></a>
<!-- ## Background work -->
## Background work

<!-- When the user doesn't need to wait for some work, run it with `background`. The work starts right away, and the handler returns without waiting for it. This handler marks an order as shipped, then notifies a webhook in the background: -->
사용자가 어떤 작업의 완료를 기다릴 필요가 없다면 `background`로 실행하세요. 작업은 즉시 시작되며, 핸들러는 작업이 완료되기를 기다리지 않고 반환합니다. 이 핸들러는 주문을 배송 완료로 표시한 다음 백그라운드에서 웹훅에 알립니다:

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::task;

pub async fn ship(Params(id): Params<u64>) -> laravel::Result<Redirect> {
    // Mark the order as shipped...

    task::background(async move {
        client::post("https://example.com/webhooks/shipped")
            .json(json!({ "order_id": id }))
            .ensure_successful()
            .await?;

        Ok(())
    })?;

    Ok(Redirect::back())
}
```

<!-- The work returns a `laravel::Result<()>`, and Laravel [reports](errors.md#reporting-errors) its errors and panics as it does a handler's. Capture what the work needs, such as IDs, with `async move`. Don't read the request or the session inside the work, because it may still be running after the response is sent. `background` itself fails only once the application has begun to shut down, so pass its error on with `?`. -->
작업은 `laravel::Result<()>`를 반환하며, Laravel은 핸들러의 오류와 패닉을 처리할 때와 마찬가지로 작업의 오류와 패닉을 [reports](errors.md#reporting-errors)합니다. ID처럼 작업에 필요한 값은 `async move`로 캡처하세요. 응답을 보낸 뒤에도 작업이 실행 중일 수 있으므로 작업 내부에서 요청이나 세션을 읽지 마세요. `background` 자체는 애플리케이션이 종료되기 시작한 후에만 실패하므로, `?`로 오류를 전파하세요.

<!-- When the server stops, it waits for background work to finish, up to `SERVER_SHUTDOWN_TIMEOUT`. Console commands wait the same way once they finish, so you may start background work from a [command](console.md#background-work) or a [scheduled](scheduling.md) callback too. -->
서버가 종료될 때는 백그라운드 작업이 완료될 때까지 최대 `SERVER_SHUTDOWN_TIMEOUT` 동안 기다립니다. 콘솔 명령도 실행을 마치면 같은 방식으로 기다리므로, [command](console.md#background-work)이나 [scheduled](scheduling.md) 콜백에서도 백그라운드 작업을 시작할 수 있습니다.

<!--
> [!WARNING]
> Background work isn't a [queue](queues.md). It doesn't retry, and work that hasn't finished is lost when the process exits. For work that must happen, such as charging a card or sending a receipt, dispatch a queued job instead.
-->
> [!WARNING]
> 백그라운드 작업은 [queue](queues.md)가 아닙니다. 재시도하지 않으며, 완료되지 않은 작업은 프로세스가 종료되면 유실됩니다. 카드 결제나 영수증 전송처럼 반드시 수행되어야 하는 작업은 대신 큐 작업으로 디스패치하세요.

<a name="spawned-tasks"></a>
<!-- ## Spawned tasks -->
## Spawned tasks

<!-- Sometimes you want to start an operation, do other work, and collect the result later in the same handler. `spawn` starts the operation as a task of its own, which may run on another thread, and gives you a handle to await. Like the other helpers, it carries the current context and tracing span into the task. This handler starts counting the orders, then counts the users while the task runs: -->
때로는 작업을 시작한 뒤 다른 일을 처리하고, 나중에 같은 핸들러에서 결과를 받아오고 싶을 수 있습니다. `spawn`는 해당 작업을 별도의 태스크로 시작하고 await할 수 있는 핸들을 반환합니다. 이 태스크는 다른 스레드에서 실행될 수도 있습니다. 다른 헬퍼와 마찬가지로 현재 컨텍스트와 트레이싱 스팬을 태스크에 전달합니다. 이 핸들러는 주문 수 집계를 시작한 다음, 태스크가 실행되는 동안 사용자 수를 집계합니다:

```rust
use laravel::db;
use laravel::prelude::*;
use laravel::task;

pub async fn show() -> laravel::Result<Json<serde_json::Value>> {
    let orders = task::spawn(async { db::table("orders").count().await });

    let users = db::table("users").count().await?;
    let orders = orders.await??;

    Ok(Json(json!({ "users": users, "orders": orders })))
}
```

<!-- The task must own what it uses, so capture values with `async move`. Awaiting the handle fails if the task panicked, and otherwise gives you the task's output. When that output is a `Result` too, `??` unwraps both. Nothing reports a spawned task's errors for you, so return them from your handler or [report](errors.md#reporting-errors) them. -->
태스크는 자신이 사용하는 값을 소유해야 하므로 `async move`로 값을 캡처하세요. 핸들을 await하면 태스크에서 패닉이 발생한 경우 실패하고, 그렇지 않으면 태스크의 출력값을 반환합니다. 출력값도 `Result`인 경우 `??`가 둘 다 언래핑합니다. 생성된 태스크의 오류를 대신 보고해 주는 것은 없으므로, 핸들러에서 오류를 반환하거나 [report](errors.md#reporting-errors)하세요.

<!-- Dropping the handle doesn't stop the task. It keeps running, but when the server stops, it doesn't wait for the task. Use [`background`](#managed-background-work) for work that shutdown should wait for. -->
핸들을 드롭해도 태스크는 중지되지 않습니다. 태스크는 계속 실행되지만, 서버가 종료될 때 해당 태스크를 기다리지는 않습니다. 종료 시 완료될 때까지 기다려야 하는 작업에는 [`background`](#managed-background-work)를 사용하세요.

<a name="blocking-work"></a>
<!-- ## Blocking work -->
## Blocking work

<!-- Some code blocks its thread until it's done, such as a synchronous library that resizes images, or a long computation. While it runs, the other requests on that thread wait. Run it with `spawn_blocking`, which moves it to a thread set aside for blocking work. Like `spawn`, it carries the context and tracing span, and returns a handle. This handler builds a CSV export: -->
이미지 크기를 조정하는 동기 라이브러리나 오래 걸리는 연산처럼, 일부 코드는 완료될 때까지 스레드를 블로킹합니다. 실행되는 동안 해당 스레드의 다른 요청은 대기합니다. 이런 코드는 `spawn_blocking`로 실행하세요. 그러면 블로킹 작업용으로 따로 마련된 스레드로 옮겨집니다. `spawn`처럼 컨텍스트와 트레이싱 스팬을 전달하고 핸들을 반환합니다. 다음 핸들러는 내보낼 CSV를 만듭니다:

```rust
use laravel::task;

pub async fn export() -> laravel::Result<String> {
    let csv = task::spawn_blocking(move || {
        // Build a large CSV report with a synchronous library...
        String::from("id,total\n1,100\n")
    })
    .await?;

    Ok(csv)
}
```

<!-- Database queries and HTTP requests are already async, so they don't need `spawn_blocking`. Once blocking work starts, it runs to the end. A `timeout` around the handle stops the wait, not the work. -->
데이터베이스 쿼리와 HTTP 요청은 이미 비동기이므로 `spawn_blocking`가 필요하지 않습니다. 블로킹 작업은 일단 시작되면 끝까지 실행됩니다. 핸들을 `timeout`로 감싸면 대기만 중지되고 작업은 중지되지 않습니다.

<a name="ticks"></a>
<!-- ## Ticks -->
## Ticks

<!-- Some state lives in each server's memory, such as view counts you buffer so that you don't write to the database on every request. A tick runs a callback at an interval inside each server process, which lets you flush that state on a schedule. Define ticks with `with_ticks` in `src/app.rs`: -->
일부 상태는 각 서버의 메모리에 저장됩니다. 예를 들어 요청마다 데이터베이스에 쓰지 않도록 버퍼링하는 조회 수가 있습니다. 틱은 각 서버 프로세스 내에서 일정 간격으로 콜백을 실행하므로, 정해진 주기로 해당 상태를 플러시할 수 있습니다. `src/app.rs`에서 `with_ticks`로 틱을 정의하세요:

```rust
use laravel::container::Inject;
use laravel::prelude::*;

async fn flush_view_counts(counts: Inject<ViewCounts>) -> laravel::Result<()> {
    counts.flush().await
}

Application::configure()
    .with_ticks(|ticks, _| {
        ticks.every(10.seconds(), flush_view_counts).name("flush-view-counts").run_on_shutdown();
    })
```

<!-- `ViewCounts` stands for a [service](container.md) of your own. A tick's callback is an async function or closure that returns `()` or `laravel::Result<()>`, and may take `Inject<T>` services and `Section<T>` [config sections](configuration.md#your-own-config-sections). Each tick runs in its own context, where `resolve`, `config`, and `once` work as they do in a request. Laravel reports a tick's errors and panics, and the next tick runs as usual. A [service provider](providers.md) adds ticks with `app.ticks()` in `register`. -->
`ViewCounts`는 직접 만든 [service](container.md)를 나타냅니다. 틱의 콜백은 `()` 또는 `laravel::Result<()>`를 반환하는 비동기 함수나 클로저이며, `Inject<T>` 서비스와 `Section<T>` [config sections](configuration.md#your-own-config-sections)을 받을 수 있습니다. 각 틱은 자체 컨텍스트에서 실행되며, 이 컨텍스트에서 `resolve`, `config`, `once`는 요청에서와 동일하게 동작합니다. Laravel은 틱의 오류와 패닉을 보고하며, 다음 틱은 평소처럼 실행됩니다. [service provider](providers.md)는 `register`에서 `app.ticks()`로 틱을 추가합니다.

<!-- The interval counts from when the previous tick finishes, so ticks never overlap. You may adjust a tick with these methods: -->
간격은 이전 틱이 끝난 시점부터 계산되므로 틱은 절대 겹쳐 실행되지 않습니다. 다음 메서드로 틱을 조정할 수 있습니다:

<!--
| Method | Effect |
| --- | --- |
| `name("flush-view-counts")` | Names the tick for its log lines and for [testing](#testing-ticks) |
| `immediately()` | Runs the first tick as soon as the server starts, rather than one interval later |
| `jitter(2.seconds())` | Waits up to 2 seconds longer or shorter than the interval, at random, so servers started together don't tick at once |
| `run_on_shutdown()` | Runs the tick once more when the server stops, after the requests in progress finish, so what they buffered isn't lost |
-->
| 메서드 | 효과 |
| --- | --- |
| `name("flush-view-counts")` | 틱의 로그 줄과 [testing](#testing-ticks)에 사용할 틱 이름을 지정합니다 |
| `immediately()` | 한 주기가 지난 후가 아니라 서버가 시작되자마자 첫 번째 틱을 실행합니다 |
| `jitter(2.seconds())` | 함께 시작된 서버들이 동시에 틱을 실행하지 않도록, 무작위로 지정된 간격보다 최대 2초 더 길거나 짧게 대기합니다 |
| `run_on_shutdown()` | 서버가 중지될 때 진행 중인 요청이 완료된 후 틱을 한 번 더 실행하여 해당 요청이 버퍼링한 내용이 손실되지 않도록 함 |

<!-- Only `serve` runs ticks. Console commands, the scheduler, and tests don't. -->
`serve`만 틱을 실행합니다. 콘솔 명령, 스케줄러, 테스트는 틱을 실행하지 않습니다.

<!--
> [!NOTE]
> Every server process runs every tick. For work that should run once across all your servers, or at a time of day, use the [scheduler](scheduling.md) instead.
-->
> [!NOTE]
> 모든 서버 프로세스는 모든 틱을 실행합니다. 전체 서버에 걸쳐 한 번만 실행하거나 하루 중 특정 시각에 실행해야 하는 작업에는 대신 [scheduler](scheduling.md)를 사용하세요.

<a name="testing-ticks"></a>
<!-- ### Testing ticks -->
### Testing ticks

<!-- Tests don't run ticks on their own. To run one, call `tick` with its name. It returns the callback's result: -->
테스트는 틱을 자동으로 실행하지 않습니다. 틱을 실행하려면 해당 이름으로 `tick`를 호출하세요. 이 호출은 콜백의 결과를 반환합니다:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn flushing_saves_view_counts(app: Application) -> laravel::Result<()> {
    app.tick("flush-view-counts").await?;

    // Assert on what the tick saved...

    Ok(())
}
```
