<!-- # Concurrency and Tasks -->
# Concurrency and Tasks

- [Introduction](#introduction)
- [Running operations concurrently](#concurrent-operations)
    - [Limiting concurrency](#limiting-concurrency)
- [Time limits and pauses](#time-limits-and-pauses)
- [Background work](#managed-background-work)
- [Spawned tasks](#spawned-tasks)
- [Blocking work](#blocking-work)
- [Ticks](#ticks)
    - [Choosing where ticks run](#choosing-where-ticks-run)
    - [Testing ticks](#testing-ticks)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Requests often need to perform several independent operations, such as counting both users and orders for a dashboard. Running those operations concurrently makes the response only as slow as the slowest query rather than the sum of all of them. Other work, such as notifying a webhook after an order ships, doesn't need to delay the HTTP response at all. -->
요청은 대시보드의 사용자 수와 주문 수를 계산하는 것처럼 독립적인 여러 작업을 수행해야 할 때가 많습니다. 이 작업들을 동시에 실행하면 응답 시간은 모든 쿼리 시간의 합이 아니라 가장 느린 쿼리 시간에만 좌우됩니다. 주문 배송 후 웹훅에 알리는 작업처럼 HTTP 응답을 전혀 지연시킬 필요가 없는 작업도 있습니다.

<!-- The `laravel::task` module provides helpers for running work concurrently and in the background. Prefer these helpers over `tokio::spawn`: they propagate the application's context and tracing span into the spawned work so `resolve`, `config`, the HTTP client, and logging continue working as expected. -->
`laravel::task` 모듈은 작업을 동시에 또는 백그라운드에서 실행하는 헬퍼를 제공합니다. `tokio::spawn`보다 이 헬퍼들을 우선 사용하세요. 생성된 작업에 애플리케이션 컨텍스트와 트레이싱 스팬을 전달하므로 `resolve`, `config`, HTTP 클라이언트, 로깅이 예상대로 계속 작동합니다.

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

<!-- Sometimes you have a list of items to process, such as fetching the GitHub profile of each organization on a user's account, and the upstream API limits how many requests you may send at once. Pass the collection, the maximum number of operations to run at the same time, and an async closure to `task::map`: -->
사용자 계정에 속한 각 조직의 GitHub 프로필을 가져오는 것처럼 항목 목록을 처리할 때, 상위 API가 동시에 보낼 수 있는 요청 수를 제한할 수 있습니다. 컬렉션, 동시 실행할 최대 작업 수, 비동기 클로저를 `task::map`에 전달하세요.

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

<!-- If the operation does not finish in time, `timeout` cancels it and returns a `task::TimedOut` error, which Laravel renders as a `504 Gateway Timeout` response. Since the outer `Result` only fails on timeout, you can match on it to fall back cleanly, such as returning cached rates: -->
작업이 제시간에 끝나지 않으면 `timeout`은 작업을 취소하고 `task::TimedOut` 오류를 반환하며, Laravel은 이를 `504 Gateway Timeout` 응답으로 렌더링합니다. 바깥쪽 `Result`는 시간 초과일 때만 실패하므로 이를 패턴 매칭하여 캐시된 환율을 반환하는 등의 대체 처리를 할 수 있습니다.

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

<!-- The future returns `laravel::Result<()>`, and Laravel [reports](errors.md#reporting-errors) any errors or panics as it does for handlers. Capture owned values such as IDs with `async move`, and avoid reading the request or session inside the task since it may outlive the HTTP response. `background` itself only returns an error if the application has already started shutting down, so propagate it with `?`. -->
future는 `laravel::Result<()>`를 반환하며, Laravel은 핸들러와 동일하게 오류나 패닉을 [reports](errors.md#reporting-errors) 처리합니다. `async move`로 ID 같은 소유한 값을 캡처하고, 태스크가 HTTP 응답보다 오래 지속될 수 있으므로 내부에서 요청이나 세션을 읽지 마세요. `background` 자체는 애플리케이션이 이미 종료를 시작한 경우에만 오류를 반환하므로 `?`로 전파하세요.

<!-- During graceful shutdown, the server waits for in-flight background work to complete, up to `SERVER_SHUTDOWN_TIMEOUT`. Console commands also wait for background work before exiting, so you may use `task::background` inside [commands](console.md#background-work) and [scheduled](scheduling.md) callbacks as well. -->
정상 종료 중 서버는 `SERVER_SHUTDOWN_TIMEOUT`까지 진행 중인 백그라운드 작업의 완료를 기다립니다. 콘솔 명령어도 종료 전 백그라운드 작업을 기다리므로 [commands](console.md#background-work)와 [scheduled](scheduling.md) 콜백에서도 `task::background`를 사용할 수 있습니다.

> [!WARNING]
> 백그라운드 작업은 [queue](queues.md)를 대체하지 않습니다. 실패한 태스크는 재시도되지 않고 프로세스가 예기치 않게 종료되면 미완료 작업이 사라집니다. 카드 결제나 영수증 전송처럼 확실하게 성공해야 하는 작업은 큐 잡으로 디스패치하세요.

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

<!-- CPU-intensive work or synchronous libraries (such as image resizing or building a large export) block their OS thread until finished, delaying other requests sharing that thread. Offload blocking code with `task::spawn_blocking`, which runs the closure on a dedicated blocking thread pool while preserving your application context and tracing span: -->
CPU를 많이 사용하는 작업이나 동기 라이브러리(이미지 크기 조정이나 대규모 내보내기 등)는 완료될 때까지 OS 스레드를 차단하여 그 스레드를 공유하는 다른 요청을 지연시킵니다. `task::spawn_blocking`으로 블로킹 코드를 분리하세요. 이 함수는 애플리케이션 컨텍스트와 트레이싱 스팬을 보존하면서 전용 블로킹 스레드 풀에서 클로저를 실행합니다.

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

<!-- Sometimes each process of your application maintains in-memory state, such as buffered view counts that you flush periodically instead of writing to the database on every request. A tick runs an async callback on a repeating interval inside each server process and each queue worker. Register ticks with `with_ticks` in `src/app.rs`: -->
요청마다 데이터베이스에 쓰는 대신 조회 수를 버퍼에 모아 주기적으로 저장하는 것처럼 애플리케이션의 각 프로세스가 메모리 상태를 유지할 때가 있습니다. 틱은 각 서버 프로세스와 큐 워커 안에서 반복 간격으로 비동기 콜백을 실행합니다. `src/app.rs`의 `with_ticks`로 틱을 등록하세요.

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

| 메서드 | 효과 |
| --- | --- |
| `name("flush-view-counts")` | 로그 출력과 [testing](#testing-ticks)에 사용할 틱 이름을 지정합니다. |
| `immediately()` | 한 간격을 기다리지 않고 프로세스 시작 즉시 첫 틱을 실행합니다. |
| `jitter(2.seconds())` | 주어진 기간까지 각 대기 시간을 무작위로 변경하여 함께 시작된 프로세스가 동시에 틱을 실행하지 않게 합니다. |
| `run_on_shutdown()` | 진행 중인 요청이나 잡이 끝난 뒤 종료 중에 틱을 한 번 더 실행하여 남은 버퍼 상태를 비웁니다. |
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

<!-- `Host::Server` represents the HTTP server, while `Host::Worker` represents a queue worker and carries the connection and queue names it processes. To run ticks inside your own [long-running console commands](console.md#long-running-commands), add `with_ticks` to `#[command]` (such as `#[command("feeds:watch", long_running, with_ticks)]`), which sets the host to `Host::Command` containing the command's name. -->
`Host::Server`는 HTTP 서버를 나타내고 `Host::Worker`는 큐 워커를 나타내며 처리하는 연결과 큐 이름을 담습니다. 직접 만든 [long-running console commands](console.md#long-running-commands)에서 틱을 실행하려면 `#[command]`에 `with_ticks`를 추가하세요(예: `#[command("feeds:watch", long_running, with_ticks)]`). 그러면 호스트가 명령어 이름을 담은 `Host::Command`로 설정됩니다.

<!-- You may also inspect the current process host anywhere in your application, such as inside a job or service, by calling `foundation::host()`. It returns `None` in one-off console commands and tests: -->
잡이나 서비스 내부처럼 애플리케이션 어디서든 `foundation::host()`로 현재 프로세스 호스트를 검사할 수 있습니다. 일회성 콘솔 명령어와 테스트에서는 `None`을 반환합니다.

```rust
use laravel::foundation;

if foundation::host().is_some_and(|host| host.is_worker()) {
    // Running in a queue worker...
}
```

> [!NOTE]
> 각 서버 프로세스와 큐 워커는 자신에 해당하는 틱을 독립적으로 실행합니다. 전체 서버 집합에서 한 번만 실행하거나 하루 중 특정 시각에 실행해야 하는 작업에는 [scheduler](scheduling.md)를 사용하세요.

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
