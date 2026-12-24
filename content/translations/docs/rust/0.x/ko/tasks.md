<!-- # Concurrency and Tasks -->
# Concurrency and Tasks

- [Introduction](#introduction)
- [Running operations concurrently](#concurrent-operations)
    - [Limiting concurrency](#limiting-concurrency)
- [Time limits and pauses](#time-limits-and-pauses)
    - [Testing pauses](#testing-pauses)
- [Background work](#managed-background-work)
- [Spawned tasks](#spawned-tasks)
- [Blocking work](#blocking-work)
- [Ticks](#ticks)
    - [Choosing where ticks run](#choosing-where-ticks-run)
    - [Testing ticks](#testing-ticks)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Requests often need to perform several independent operations, such as counting both users and orders for a dashboard. Running those operations concurrently makes the response only as slow as the slowest query rather than the sum of all of them. Other work, like notifying a webhook after an order ships, doesn't need to delay the HTTP response at all. -->
요청을 처리할 때는 대시보드에 표시할 사용자 수와 주문 수를 각각 집계하는 것처럼 여러 독립적인 작업을 수행해야 하는 경우가 많습니다. 이러한 작업을 동시에 실행하면 응답 시간은 모든 쿼리의 실행 시간을 합한 값이 아니라 가장 느린 쿼리의 실행 시간만큼만 걸립니다. 주문 배송 후 웹훅으로 알림을 보내는 등의 다른 작업은 HTTP 응답을 전혀 지연시킬 필요가 없습니다.

<!-- The `laravel::task` module provides helpers for running work concurrently and in the background. Prefer these helpers over `tokio::spawn`: they propagate the application's context and tracing span into the spawned work so `resolve`, `config`, the HTTP client, and logging continue working as expected. -->
`laravel::task` 모듈은 작업을 동시에 실행하거나 백그라운드에서 실행하기 위한 헬퍼를 제공합니다. `tokio::spawn`보다 이러한 헬퍼를 우선 사용하세요. 애플리케이션 컨텍스트와 트레이싱 스팬을 생성된 작업에 전파하므로 `resolve`, `config`, HTTP 클라이언트, 로깅이 계속 예상대로 동작합니다.

<a name="concurrent-operations"></a>
<!-- ## Running operations concurrently -->
## Running operations concurrently

<!-- To run multiple operations concurrently and wait for all of them to finish, use `task::try_join!`. It returns each output in the order you passed the operations, or short-circuits on the first error. For example, this dashboard handler counts users and orders in parallel: -->
여러 작업을 동시에 실행하고 모두 완료될 때까지 기다리려면 `task::try_join!`을 사용하세요. 작업을 전달한 순서대로 각 결과를 반환하거나 첫 오류에서 즉시 종료합니다. 예를 들어 다음 대시보드 핸들러는 사용자 수와 주문 수를 병렬로 계산합니다.

```rust
use laravel::db;
use laravel::prelude::*;
use laravel::task;
use serde_json::json;

pub async fn show() -> laravel::Result<Json<serde_json::Value>> {
    let (users, orders) = task::try_join!(
        db::table("users").count(),
        db::table("orders").count(),
    )?;

    Ok(Json(json!({ "users": users, "orders": orders })))
}
```

<!-- Pass the futures without `.await`, since the macro awaits them for you. When the operations do not return a `Result`, use `task::join!` instead. -->
매크로가 대신 기다리므로 `.await` 없이 future를 전달하세요. 작업이 `Result`를 반환하지 않으면 `task::join!`을 사용하세요.

<!-- To race several operations and continue as soon as the first one finishes, use `task::select!`. It executes the winning branch and drops the remaining futures, cancelling them. For example, this handler queries two exchange-rate providers and returns whichever responds first: -->
여러 작업을 경합시켜 가장 먼저 완료되는 즉시 진행하려면 `task::select!`를 사용하세요. 완료된 분기를 실행하고 나머지 future를 버려 취소합니다. 예를 들어 다음 핸들러는 환율 프로바이더 두 곳에 조회하고 먼저 응답한 결과를 반환합니다.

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

<!-- These are re-exports of Tokio's macros. Because they run within the current task, the operations can borrow local variables from your handler. They share one thread and interleave while waiting on I/O, which works well for database queries and HTTP requests. Code that blocks the thread stalls the other operations too, so move blocking work to [`spawn_blocking`](#blocking-work). -->
이 매크로들은 Tokio 매크로를 재노출한 것입니다. 현재 태스크 안에서 실행되므로 작업이 핸들러의 지역 변수를 빌릴 수 있습니다. 하나의 스레드를 공유하며 I/O 대기 중에 번갈아 실행되어 데이터베이스 쿼리와 HTTP 요청에 적합합니다. 스레드를 차단하는 코드는 다른 작업도 멈추게 하므로 블로킹 작업은 [`spawn_blocking`](#blocking-work)으로 옮기세요.

<a name="limiting-concurrency"></a>
<!-- ### Limiting concurrency -->
### Limiting concurrency

<!-- Sometimes you have a list of items to process (for example, fetching the GitHub profile of each organization on a user's account) and the upstream API limits how many requests you may send at once. Pass the collection, the maximum number of operations to run at the same time, and an async closure to `task::map`: -->
처리할 항목 목록이 있고(예: 사용자 계정에 속한 각 조직의 GitHub 프로필 가져오기), 업스트림 API에서 한 번에 보낼 수 있는 요청 수를 제한하는 경우가 있습니다. 컬렉션, 동시에 실행할 최대 작업 수, 비동기 클로저를 `task::map`에 전달하세요:

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::task;
use serde_json::Value;

pub async fn index() -> laravel::Result<Json<Vec<Value>>> {
    let orgs = ["laravel", "rust-lang", "tokio-rs"];

    let profiles = task::map(orgs, 5, async |org| {
        client::get("https://api.github.com/orgs/{org}")
            .url_parameters([("org", org)])
            .await?
            .json::<Value>()
    })
    .await?;

    Ok(Json(profiles))
}
```

<!-- `task::map` returns the results in the order of the input items, so `profiles[0]` is always the profile for `laravel` regardless of which request finished first. If any call returns an error, `task::map` stops starting remaining items, drops the other in-flight futures to cancel them, and returns that error. -->
`task::map`은 입력 항목 순서대로 결과를 반환하므로 어떤 요청이 먼저 끝나든 `profiles[0]`은 항상 `laravel`의 프로필입니다. 호출 중 하나가 오류를 반환하면 `task::map`은 남은 항목의 실행을 시작하지 않고, 진행 중인 다른 future를 버려 취소한 뒤 해당 오류를 반환합니다.

<a name="time-limits-and-pauses"></a>
<!-- ## Time limits and pauses -->
## Time limits and pauses

<!-- An outgoing request waits as long as the remote service takes, which can tie up your handler if an upstream service hangs. To enforce a deadline, pass a duration and a future to `task::timeout`. Because the operation's own `Result` is nested inside the timeout's `Result`, unwrap both with `??`: -->
외부 요청은 원격 서비스의 처리 시간만큼 기다리므로 상위 서비스가 멈추면 핸들러도 계속 묶일 수 있습니다. 기한을 적용하려면 기간과 future를 `task::timeout`에 전달하세요. 작업 자체의 `Result`가 타임아웃의 `Result` 안에 중첩되므로 `??`로 둘 다 해제하세요.

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::task;

pub async fn rates() -> laravel::Result<String> {
    let response = task::timeout(
        3.seconds(),
        client::get("https://rates.example.com/latest"),
    )
    .await??;

    Ok(response.text().into_owned())
}
```

<!-- If the operation does not finish in time, `timeout` cancels it and returns a `task::TimedOut` error, which Laravel renders as a `504 Gateway Timeout` response. Since the outer `Result` only fails on timeout, you can match on it to fall back cleanly, for example by returning cached rates: -->
작업이 시간 내에 완료되지 않으면 `timeout`는 작업을 취소하고 `task::TimedOut` 오류를 반환하며, Laravel은 이를 `504 Gateway Timeout` 응답으로 렌더링합니다. 바깥쪽 `Result`는 시간 초과 시에만 실패하므로, 이에 대해 패턴 매칭을 수행하여 캐시된 환율을 반환하는 등의 대체 처리를 깔끔하게 구현할 수 있습니다:

```rust
use laravel::cache;
use laravel::http::client;
use laravel::prelude::*;
use laravel::task;

pub async fn rates() -> laravel::Result<String> {
    let request = client::get("https://rates.example.com/latest");

    match task::timeout(3.seconds(), request).await {
        Ok(response) => Ok(response?.text().into_owned()),
        Err(_) => Ok(cache::get::<String>("rates").await?.unwrap_or_default()),
    }
}
```

<!-- To pause execution without blocking the thread (for example, between rate-limited API calls), await `task::sleep`. Other requests continue running while the task sleeps: -->
스레드를 차단하지 않고 실행을 잠시 멈추려면(예를 들어 속도 제한이 있는 API 호출 사이에) `task::sleep`을 기다리세요. 태스크가 잠든 동안에도 다른 요청은 계속 실행됩니다.

```rust
use laravel::prelude::*;
use laravel::task;

task::sleep(500.milliseconds()).await;
```

<a name="testing-pauses"></a>
<!-- ### Testing pauses -->
### Testing pauses

<!-- A pause that protects a rate limit in production only slows down your tests. For example, suppose `import_products` fetches three pages of products from a supplier's API and sleeps for one second after each page. Call `task::fake_sleep()` before you run the import, and every `task::sleep` in your application returns at once. The fake records each duration, so your test can still check that the import paces its requests: -->
운영 환경에서 요청 속도 제한을 지키기 위한 일시 중지는 테스트 속도만 늦춥니다. 예를 들어 `import_products`가 공급업체의 API에서 상품을 세 페이지에 걸쳐 가져오고 각 페이지를 가져온 후 1초 동안 대기한다고 가정해 보겠습니다. 가져오기를 실행하기 전에 `task::fake_sleep()`을 호출하면 애플리케이션의 모든 `task::sleep`이 즉시 반환됩니다. 페이크가 각 대기 시간을 기록하므로 테스트에서 가져오기 요청의 속도가 조절되는지 확인할 수 있습니다:

```rust
use app::services::suppliers::import_products;
use laravel::http::client;
use laravel::task;
use laravel::testing::prelude::*;

#[laravel::test]
async fn imports_pace_their_requests(app: Application) -> laravel::Result<()> {
    let _http = client::fake();
    let sleeps = task::fake_sleep();

    import_products().await?;

    assert_eq!(sleeps.slept(), [1.seconds(), 1.seconds(), 1.seconds()]);

    Ok(())
}
```

<!-- Bind the fake to a variable, because dropping it restores real pauses. -->
페이크를 드롭하면 실제 일시 중지가 복원되므로 변수에 바인딩합니다.

<!-- Faked sleeps leave your application's clock alone. If your code sleeps and then reads [`laravel::now()`](time.md#the-current-time), such as a loop that polls a payment's status until a deadline passes, chain `and_travel` to also move the clock forward by each sleep: -->
페이크 대기는 애플리케이션의 시계에 영향을 주지 않습니다. 코드가 대기한 후 [`laravel::now()`](time.md#the-current-time)를 읽는 경우, 예를 들어 기한이 지날 때까지 결제 상태를 폴링하는 루프에서는 `and_travel`을 체이닝하여 각 대기 시간만큼 시계도 앞으로 이동시킵니다:

```rust
let sleeps = task::fake_sleep().and_travel();
```

<!-- As with [time travel](testing.md#time-travel), the clock then stands still between sleeps until you call `app.travel_back()`. -->
[time travel](testing.md#time-travel)과 마찬가지로, 이후 `app.travel_back()`을 호출할 때까지 대기와 대기 사이에는 시계가 멈춰 있습니다.

<a name="managed-background-work"></a>
<!-- ## Background work -->
## Background work

<!-- When the user does not need to wait for an operation to finish, run it with `task::background`. The task starts immediately while your handler returns its response. For example, this handler marks an order as shipped and notifies a webhook in the background: -->
사용자가 작업 완료를 기다릴 필요가 없으면 `task::background`로 실행하세요. 핸들러가 응답을 반환하는 동안 태스크가 즉시 시작됩니다. 예를 들어 다음 핸들러는 주문을 배송됨으로 표시하고 백그라운드에서 웹훅에 알립니다.

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::task;
use serde_json::json;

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

<!-- The future returns `laravel::Result<()>`, and Laravel [reports](errors.md#reporting-errors) any errors or panics as it does for handlers. Capture owned values like IDs with `async move`, and avoid reading the request or session inside the task since it may outlive the HTTP response. `background` itself only returns an error if the application has already started shutting down, so propagate it with `?`. -->
퓨처는 `laravel::Result<()>`를 반환하며, Laravel은 핸들러에서와 마찬가지로 모든 오류나 패닉을 [reports](errors.md#reporting-errors)합니다. ID와 같은 소유권이 있는 값은 `async move`로 캡처하고, 태스크가 HTTP 응답 이후에도 계속 실행될 수 있으므로 태스크 내부에서 요청이나 세션을 읽지 마세요. `background` 자체는 애플리케이션이 이미 종료 절차를 시작한 경우에만 오류를 반환하므로, `?`로 오류를 전파하세요.

<!-- During graceful shutdown, the server waits for in-flight background work to complete, up to `SERVER_SHUTDOWN_TIMEOUT`. Console commands also wait for background work before exiting, so you may use `task::background` inside [commands](console.md#background-work) and [scheduled](scheduling.md) callbacks as well. -->
정상 종료 중에 서버는 진행 중인 백그라운드 작업이 완료될 때까지 최대 `SERVER_SHUTDOWN_TIMEOUT`만큼 기다립니다. 콘솔 명령도 종료하기 전에 백그라운드 작업을 기다리므로, [commands](console.md#background-work) 및 [scheduled](scheduling.md) 콜백 내부에서도 `task::background`를 사용할 수 있습니다.

<!--
> [!WARNING]
> Background work is not a replacement for a [queue](queues.md). Tasks are not retried on failure and any unfinished work is lost if the process exits unexpectedly. For work that must succeed reliably, such as charging a card or sending a receipt, dispatch a queued job instead.
-->
> [!WARNING]
> 백그라운드 작업은 [queue](queues.md)를 대체하지 않습니다. 태스크는 실패해도 재시도되지 않으며, 프로세스가 예기치 않게 종료되면 완료되지 않은 모든 작업이 손실됩니다. 카드 결제나 영수증 전송처럼 반드시 안정적으로 성공해야 하는 작업은 대신 큐 작업으로 디스패치하세요.

<a name="spawned-tasks"></a>
<!-- ## Spawned tasks -->
## Spawned tasks

<!-- Sometimes you want to kick off an operation, perform other work in the meantime, and collect its output later in the same handler. `task::spawn` starts the future as an independent task that may run on another worker thread and returns a handle you can await. Like the other helpers in `laravel::task`, it carries the current application context and tracing span into the new task: -->
작업을 시작한 뒤 그동안 다른 일을 하고 같은 핸들러에서 나중에 결과를 모으고 싶을 때가 있습니다. `task::spawn`은 다른 워커 스레드에서 실행될 수 있는 독립 태스크로 future를 시작하고 await할 수 있는 핸들을 반환합니다. `laravel::task`의 다른 헬퍼처럼 현재 애플리케이션 컨텍스트와 트레이싱 스팬을 새 태스크에 전달합니다.

```rust
use laravel::db;
use laravel::prelude::*;
use laravel::task;
use serde_json::json;

pub async fn show() -> laravel::Result<Json<serde_json::Value>> {
    let orders = task::spawn(async { db::table("orders").count().await });

    let users = db::table("users").count().await?;
    let orders = orders.await??;

    Ok(Json(json!({ "users": users, "orders": orders })))
}
```

<!-- A spawned task must own any data it uses, so capture values with `async move`. Awaiting the handle fails if the task panicked; otherwise it returns the task's output. When that output is itself a `Result`, `??` unwraps both layers. Spawned task errors are not reported automatically, so return them from your handler or [report](errors.md#reporting-errors) them directly. -->
생성된 태스크는 사용하는 데이터를 소유해야 하므로 `async move`로 값을 캡처하세요. 태스크가 패닉을 일으키면 핸들 대기가 실패하고, 그렇지 않으면 태스크 출력을 반환합니다. 출력 자체가 `Result`이면 `??`로 두 계층을 해제합니다. 생성된 태스크의 오류는 자동 보고되지 않으므로 핸들러에서 반환하거나 직접 [report](errors.md#reporting-errors)하세요.

<!-- Dropping the handle does not cancel the task; it continues running in the background, though server shutdown will not wait for it. Use [`task::background`](#managed-background-work) for work that graceful shutdown should wait for. -->
핸들을 버려도 태스크는 취소되지 않고 백그라운드에서 계속 실행됩니다. 다만 서버 종료는 이를 기다리지 않습니다. 정상 종료 시 기다려야 하는 작업에는 [`task::background`](#managed-background-work)를 사용하세요.

<a name="blocking-work"></a>
<!-- ## Blocking work -->
## Blocking work

<!-- CPU-intensive work or synchronous libraries (like image resizing or building a large export) block their OS thread until finished, delaying other requests sharing that thread. Offload blocking code with `task::spawn_blocking`, which runs the closure on a dedicated blocking thread pool while preserving your application context and tracing span: -->
CPU 집약적인 작업이나 동기 라이브러리(예: 이미지 크기 조정이나 대용량 내보내기 생성)는 완료될 때까지 해당 OS 스레드를 블로킹하여 같은 스레드를 공유하는 다른 요청을 지연시킵니다. `task::spawn_blocking`를 사용하여 블로킹 코드를 별도로 실행하세요. 이 함수는 애플리케이션 컨텍스트와 트레이싱 스팬을 유지하면서 전용 블로킹 스레드 풀에서 클로저를 실행합니다:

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

<!-- Database queries and HTTP client requests are already async and do not need `spawn_blocking`. Once a blocking closure starts running, it cannot be cancelled mid-flight; wrapping its handle in `task::timeout` stops waiting for the output, but the closure itself still runs to completion. -->
데이터베이스 쿼리와 HTTP 클라이언트 요청은 이미 비동기이므로 `spawn_blocking`이 필요 없습니다. 블로킹 클로저는 실행을 시작하면 중간에 취소할 수 없습니다. 핸들을 `task::timeout`으로 감싸면 결과 대기는 멈추지만 클로저 자체는 완료될 때까지 계속 실행됩니다.

<a name="ticks"></a>
<!-- ## Ticks -->
## Ticks

<!-- Sometimes each process of your application maintains in-memory state, like buffered view counts that you flush periodically instead of writing to the database on every request. A tick runs an async callback on a repeating interval inside each server process and each queue worker. Register ticks with `with_ticks` in `src/app.rs`: -->
애플리케이션의 각 프로세스가 메모리 내 상태를 유지하는 경우가 있습니다. 예를 들어, 요청마다 데이터베이스에 기록하는 대신 주기적으로 플러시하는 버퍼링된 조회 수가 이에 해당합니다. 틱은 각 서버 프로세스와 각 큐 워커 내에서 일정한 간격으로 비동기 콜백을 실행합니다. `src/app.rs`에서 `with_ticks`을 사용하여 틱을 등록하세요:

```rust
use laravel::prelude::*;

use crate::services::ViewCounts;

async fn flush_view_counts(counts: Inject<ViewCounts>) -> laravel::Result<()> {
    counts.flush().await
}

Application::configure()
    .with_ticks(|ticks, _| {
        ticks
            .every(10.seconds(), flush_view_counts)
            .name("flush-view-counts")
            .when(|host| host.is_server())
            .run_on_shutdown();
    })
```

<!-- A tick callback is an async function or closure returning `()` or `laravel::Result<()>`, and may inject `Inject<T>` [services](container.md) and `Section<T>` [config sections](configuration.md#your-own-config-sections). Each tick runs in its own application context where `resolve`, `config`, and `once` work like they do in a request. Laravel reports any errors or panics from a tick and continues scheduling future ticks. A [service provider](packages.md#service-providers) can register ticks via `app.ticks()` inside `register`. -->
틱 콜백은 `()` 또는 `laravel::Result<()>`를 반환하는 비동기 함수나 클로저이며, `Inject<T>` [services](container.md)와 `Section<T>` [config sections](configuration.md#your-own-config-sections)를 주입할 수 있습니다. 각 틱은 자체 애플리케이션 컨텍스트에서 실행되며 `resolve`, `config`, `once`는 요청에서와 같이 작동합니다. Laravel은 틱의 오류나 패닉을 보고하고 이후 틱을 계속 예약합니다. [service provider](packages.md#service-providers)는 `register` 안의 `app.ticks()`로 틱을 등록할 수 있습니다.

<!-- Each interval starts after the previous tick finishes, so ticks never overlap. You may configure a tick with the following methods: -->
각 간격은 이전 틱이 끝난 후 시작하므로 틱끼리 겹치지 않습니다. 다음 메서드로 틱을 설정할 수 있습니다.

<!--
| Method | Effect |
| --- | --- |
| `name("flush-view-counts")` | Names the tick for log output and [testing](#testing-ticks). |
| `immediately()` | Runs the first tick as soon as the process starts instead of waiting one interval. |
| `jitter(2.seconds())` | Randomizes each wait by up to the given duration so processes started together don't tick in lockstep. |
| `run_on_shutdown()` | Runs the tick one final time during shutdown after in-flight requests or jobs finish, flushing any remaining buffered state. |
| `when(\|host\| host.is_server())` | Runs the tick only in the processes the closure accepts. |
-->
| 메서드 | 효과 |
| --- | --- |
| `name("flush-view-counts")` | 로그 출력 및 [testing](#testing-ticks)에 사용할 틱 이름을 지정합니다. |
| `immediately()` | 한 주기 동안 기다리는 대신 프로세스가 시작되는 즉시 첫 번째 틱을 실행합니다. |
| `jitter(2.seconds())` | 동시에 시작된 프로세스들이 같은 시점에 틱을 실행하지 않도록 각 대기 시간을 지정된 기간만큼의 범위 내에서 무작위로 조정합니다. |
| `run_on_shutdown()` | 종료 시 진행 중인 요청이나 작업이 완료된 후 틱을 마지막으로 한 번 실행하여 버퍼에 남아 있는 상태를 모두 플러시합니다. |
| `when(\|host\| host.is_server())` | 클로저가 허용하는 프로세스에서만 틱을 실행합니다. |

<!-- Ticks run in the HTTP server (`serve`) and in every [queue worker](queues.md#running-the-worker) (`queue:work`). Other console commands, the scheduler, and tests do not run them automatically. -->
틱은 HTTP 서버(`serve`)와 모든 [queue worker](queues.md#running-the-worker)(`queue:work`)에서 실행됩니다. 다른 콘솔 명령어, 스케줄러, 테스트에서는 자동으로 실행되지 않습니다.

<a name="choosing-where-ticks-run"></a>
<!-- ### Choosing where ticks run -->
### Choosing where ticks run

<!-- Some ticks only apply to a specific type of process. For example, if only HTTP requests increment your buffered view counts, queue workers have nothing to flush. Pass a closure to `when` to inspect the current `Host` and return `true` when the tick should run (Laravel evaluates the closure before each tick, so you may also check configuration values): -->
일부 틱은 특정 종류의 프로세스에만 적용됩니다. 예를 들어 HTTP 요청만 버퍼의 조회 수를 늘린다면 큐 워커에는 저장할 내용이 없습니다. `when`에 클로저를 전달하여 현재 `Host`를 검사하고 틱을 실행해야 할 때 `true`를 반환하세요(Laravel은 매 틱 전에 클로저를 평가하므로 설정 값도 검사할 수 있습니다).

```rust
use laravel::foundation::Host;
use laravel::prelude::*;

Application::configure()
    .with_ticks(|ticks, _| {
        ticks
            .every(10.seconds(), flush_view_counts)
            .when(|host| host.is_server());

        ticks
            .every(10.seconds(), flush_job_metrics)
            .when(|host| host.is_worker());

        ticks
            .every(10.seconds(), flush_priority_metrics)
            .when(|host| match host {
                Host::Worker { queues, .. } => queues.iter().any(|queue| queue == "high"),
                _ => false,
            });
    })
```

<!-- `Host::Server` represents the HTTP server, while `Host::Worker` represents a queue worker and carries the connection and queue names it processes. To run ticks inside your own [long-running console commands](console.md#long-running-commands), add `with_ticks` to `#[command]` (for example, `#[command("feeds:watch", long_running, with_ticks)]`), which sets the host to `Host::Command` containing the command's name. -->
`Host::Server`는 HTTP 서버를 나타내고, `Host::Worker`는 큐 워커를 나타내며 해당 워커가 처리하는 연결 및 큐 이름을 담고 있습니다. 직접 작성한 [long-running console commands](console.md#long-running-commands) 내에서 틱을 실행하려면 `#[command]`에 `with_ticks`를 추가하세요(예: `#[command("feeds:watch", long_running, with_ticks)]`). 이렇게 하면 호스트가 명령어 이름을 포함하는 `Host::Command`로 설정됩니다.

<!-- You may also inspect the current process host anywhere in your application (inside a job or service, for instance) by calling `foundation::host()`. It returns `None` in one-off console commands and tests: -->
`foundation::host()`를 호출하면 애플리케이션 어디에서나(예를 들어 작업이나 서비스 내부에서) 현재 프로세스의 호스트를 확인할 수도 있습니다. 일회성 콘솔 명령어와 테스트에서는 `None`을 반환합니다:

```rust
use laravel::foundation;

if foundation::host().is_some_and(|host| host.is_worker()) {
    // Running in a queue worker...
}
```

<!--
> [!NOTE]
> Every server process and queue worker runs its matching ticks independently. For work that should run once across your entire fleet or at a specific time of day, use the [scheduler](scheduling.md) instead.
-->
> [!NOTE]
> 각 서버 프로세스와 큐 워커는 자신에게 해당하는 틱을 독립적으로 실행합니다. 전체 서버군에서 한 번만 실행하거나 하루 중 특정 시간에 실행해야 하는 작업에는 대신 [scheduler](scheduling.md)를 사용하세요.

<a name="testing-ticks"></a>
<!-- ### Testing ticks -->
### Testing ticks

<!-- Tests do not run ticks on a timer. To execute a named tick inside a test, call `app.tick` (which invokes the tick directly without evaluating its `when` closure) and assert on its effects: -->
테스트는 타이머로 틱을 실행하지 않습니다. 테스트 안에서 이름이 지정된 틱을 실행하려면 `app.tick`을 호출하고 결과를 검증하세요. 이 호출은 `when` 클로저를 평가하지 않고 틱을 직접 실행합니다.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn flushing_saves_view_counts(app: Application) -> laravel::Result<()> {
    app.tick("flush-view-counts").await?;

    // Assert on what the tick saved...

    Ok(())
}
```
