<!-- # The Context -->
# The Context

- [Introduction](#introduction)
- [Adding to the context](#adding-to-the-context)
    - [Hidden values](#hidden-values)
- [Memoizing with once](#memoizing-with-once)
    - [Keyed values](#keyed-values)
    - [Once closures](#once-closures)
- [Finish callbacks](#finish-callbacks)
- [Spawned tasks](#spawned-tasks)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every request and console command your application handles runs in its own context, a [Tokio task-local](https://docs.rs/tokio/latest/tokio/macro.task_local.html) value that holds your application along with the values that belong to that request or command. -->
애플리케이션이 처리하는 모든 요청과 콘솔 명령은 각각 자체 컨텍스트에서 실행됩니다. 컨텍스트는 애플리케이션과 해당 요청 또는 명령에 속한 값들을 함께 보관하는 [Tokio task-local](https://docs.rs/tokio/latest/tokio/macro.task_local.html) 값입니다.

<!-- Deep inside your application, a function often needs a configuration value, a route's URL, or a service. Instead of passing the application down to every function that might need it, you may call helpers like `laravel::config`, `laravel::url::route`, and `laravel::resolve` from any function, and they read what they need from the context. -->
애플리케이션 내부 깊숙한 곳에 있는 함수는 설정값, 라우트의 URL 또는 서비스가 필요할 때가 많습니다. 애플리케이션이 필요할 수 있는 모든 함수에 애플리케이션을 전달하는 대신, 어떤 함수에서든 `laravel::config`, `laravel::url::route`, `laravel::resolve` 같은 헬퍼를 호출할 수 있습니다. 이러한 헬퍼는 컨텍스트에서 필요한 값을 읽습니다.

<!-- For example, any function in your application may build a user's profile URL without taking the application as an argument: -->
예를 들어, 애플리케이션의 어떤 함수에서든 애플리케이션을 인자로 받지 않고 사용자의 프로필 URL을 생성할 수 있습니다:

```rust
use crate::http::handlers::users;
use crate::models::User;

pub fn profile_url(user: &User) -> laravel::Result<String> {
    laravel::url::route(users::show, user.id)
}
```

<!-- Queued jobs, [queued listeners](events.md#queued-listeners), and scheduled tasks each run in a context of their own too, and so do your [tests](testing.md#unit-and-application-tests), when they take an `Application` argument. -->
큐 잡, [queued listeners](events.md#queued-listeners), 예약 태스크도 각자의 컨텍스트에서 실행됩니다. `Application` 인수를 받는 [tests](testing.md#unit-and-application-tests)도 마찬가지입니다.

<a name="adding-to-the-context"></a>
<!-- ## Adding to the context -->
## Adding to the context

<!-- When you're reading logs, you often want to know which tenant or user a line came from. The context can hold values like these for you. Every log line written in the context carries them, so you can find every line a tenant's request logged. A [middleware](middleware.md) is a good place to add them: -->
로그를 읽을 때 각 행이 어느 테넌트나 사용자에서 발생했는지 알고 싶은 경우가 많습니다. 컨텍스트에 이러한 값을 보관할 수 있습니다. 컨텍스트 안에서 작성되는 모든 로그 행에 해당 값이 포함되므로, 특정 테넌트의 요청이 남긴 모든 로그를 찾을 수 있습니다. 값을 추가하기에는 [middleware](middleware.md)가 적합합니다.

```rust
use laravel::http::{Next, middleware};
use laravel::prelude::*;

#[middleware]
pub async fn identify_tenant(request: Request, next: Next) -> Response {
    // `acme.example.com` is the `acme` tenant...
    let tenant = request.host().split('.').next().unwrap_or_default().to_owned();

    laravel::context::add("tenant", tenant);

    next.run(request).await
}
```

<!-- Adding a key again replaces its value. Any code that runs later in the request may read a value back with `get`, which returns `None` when the key has no value: -->
같은 키를 다시 추가하면 값이 교체됩니다. 요청의 이후 단계에서 실행되는 코드는 `get`으로 값을 읽을 수 있으며, 키에 값이 없으면 `None`을 반환합니다.

```rust
use laravel::context;

let tenant: Option<String> = context::get("tenant");
```

<!-- You may also check for a key with `context::has("tenant")`, and remove it with `context::forget("tenant")`. -->
`context::has("tenant")`로 키의 존재 여부를 확인하고, `context::forget("tenant")`로 제거할 수도 있습니다.

<!-- When the request ends, Laravel removes the values you added to its context. A [queued job](queues.md) starts with the values of the code that dispatched it, so its log lines carry the same tenant as the request. When the job fails, its error is reported with those values and the ones the job added. To see how the values look in your log files, whether as plain text or JSON, check out the logging guide's section on [adding context](logging.md#adding-context). -->
요청이 끝나면 Laravel은 해당 컨텍스트에 추가한 값을 제거합니다. [queued job](queues.md)은 자신을 디스패치한 코드의 값을 가지고 시작하므로, 로그 행에 요청과 같은 테넌트가 포함됩니다. 잡이 실패하면 이 값들과 잡 자체에서 추가한 값을 함께 오류에 기록합니다. 일반 텍스트나 JSON 로그 파일에 값이 어떻게 나타나는지는 로깅 가이드의 [adding context](logging.md#adding-context)를 참고하세요.

<a name="hidden-values"></a>
<!-- ### Hidden values -->
### Hidden values

<!-- For a value that only your own code needs, use `add_hidden`, which keeps the value out of the logs. Read it back with `get_hidden`, and remove it with `forget_hidden`: -->
애플리케이션 코드에서만 필요한 값에는 `add_hidden`을 사용하세요. 이 값은 로그에 포함되지 않습니다. `get_hidden`으로 읽고 `forget_hidden`으로 제거합니다.

```rust
use laravel::context;

context::add_hidden("plan", "pro");

let plan: Option<String> = context::get_hidden("plan");
```

<a name="memoizing-with-once"></a>
<!-- ## Memoizing with once -->
## Memoizing with once

<!-- Sometimes several parts of a request need the same value, such as a count that both the handler and a shared Inertia prop show. Rather than query it twice, mark an async function with `#[laravel::once]`. Its body runs once per request, and later calls get a clone of the first result. You may put these functions in any module, for example in `src/models/mod.rs` next to your models: -->
때로는 핸들러와 공유 Inertia prop에 모두 표시되는 개수처럼, 요청의 여러 부분에서 같은 값이 필요합니다. 두 번 쿼리하는 대신 비동기 함수에 `#[laravel::once]`를 붙이세요. 함수 본문은 요청마다 한 번 실행되며, 이후 호출은 첫 번째 결과의 복제본을 받습니다. 이러한 함수는 어떤 모듈에든 배치할 수 있습니다. 예를 들어 모델 옆의 `src/models/mod.rs`에 배치할 수 있습니다:

```rust
use crate::models::User;

#[laravel::once]
pub async fn user_count() -> laravel::Result<u64> {
    User::query().count().await
}
```

<!-- The body runs once even when several callers ask at the same time. The result is only remembered for the current request, so the next request runs the body again. `once` remembers an error like any other result, so a failed query isn't retried until the next request. -->
여러 호출자가 동시에 요청해도 본문은 한 번만 실행됩니다. 결과는 현재 요청에서만 기억되므로, 다음 요청에서는 본문이 다시 실행됩니다. `once`는 오류도 다른 결과와 마찬가지로 기억하므로, 실패한 쿼리는 다음 요청이 올 때까지 재시도되지 않습니다.

<!-- Each caller gets a clone of the result, so the value must implement `Clone`. When it doesn't, or when it's large (for example, a report built from thousands of rows), return it in an `Arc`. Every caller then shares the one value, and cloning the `Arc` only copies a pointer: -->
각 호출자는 결과의 복제본을 받으므로, 값은 `Clone`를 구현해야 합니다. 구현하지 않거나 값의 크기가 큰 경우(예를 들어 수천 개의 행으로 만든 보고서), `Arc`에 담아 반환하세요. 그러면 모든 호출자가 하나의 값을 공유하며, `Arc`를 복제할 때는 포인터만 복사됩니다:

```rust
use std::sync::Arc;

use crate::reports::SalesReport;

#[laravel::once]
pub async fn sales_report() -> laravel::Result<Arc<SalesReport>> {
    Ok(Arc::new(SalesReport::build().await?))
}
```

<a name="keyed-values"></a>
<!-- ### Keyed values -->
### Keyed values

<!-- When the function takes arguments, `once` remembers a separate result for each set of arguments. Calling `find_user(1)` twice in a request queries the database once, while `find_user(2)` runs its own query and remembers its own result: -->
함수가 인수를 받으면 `once`는 인수 조합마다 별도의 결과를 보관합니다. 한 요청에서 `find_user(1)`을 두 번 호출하면 데이터베이스 쿼리는 한 번 실행되고, `find_user(2)`는 별도의 쿼리를 실행해 자신의 결과를 보관합니다.

```rust
use crate::models::User;

#[laravel::once]
pub async fn find_user(id: i64) -> laravel::Result<Option<User>> {
    User::find(id).await
}
```

<!-- Arguments must be owned values that implement `Hash`, like an `i64` ID or a `String`. For example, pass `user.id` rather than a whole `User`, and `slug.to_owned()` rather than a `&str`. -->
인자는 `i64` ID나 `String`처럼 `Hash`를 구현하는 소유된 값이어야 합니다. 예를 들어, `User` 전체 대신 `user.id`를 전달하고, `&str` 대신 `slug.to_owned()`를 전달하세요.

<a name="once-closures"></a>
<!-- ### Once closures -->
### Once closures

<!-- To memoize a value in the middle of a function, call `laravel::once` with a closure, or `laravel::once_for` with a key and a closure that receives it: -->
함수 중간에서 값을 메모이제이션하려면 클로저를 받는 `laravel::once`를 호출하거나, 키와 해당 키를 받는 클로저를 전달하여 `laravel::once_for`를 호출하세요.

```rust
use crate::models::User;

pub async fn find_user(id: i64) -> laravel::Result<Option<User>> {
    laravel::once_for(id, async |id| User::find(id).await).await
}
```

<!-- The closure can't capture variables, so pass whatever the value depends on as the key instead. -->
클로저는 변수를 캡처할 수 없으므로 값이 의존하는 데이터를 키로 전달하세요.

<a name="finish-callbacks"></a>
<!-- ## Finish callbacks -->
## Finish callbacks

<!-- Sometimes you need to run async cleanup or flush buffered work when a request, command, or queued job wraps up. For example, a file import might create a temporary directory that should be removed even if an error interrupts the import. Register a callback with `context::on_finish`: -->
요청, 명령어 또는 큐에 등록된 잡이 끝날 때 비동기 정리 작업을 실행하거나 버퍼에 쌓인 작업을 플러시해야 할 때가 있습니다. 예를 들어 파일 가져오기 과정에서 임시 디렉터리를 생성할 수 있는데, 오류로 가져오기가 중단되더라도 이 디렉터리를 삭제해야 합니다. `context::on_finish`로 콜백을 등록합니다:

```rust
use std::path::PathBuf;

use laravel::context;

pub async fn import_contacts(working_dir: PathBuf) -> laravel::Result<()> {
    context::on_finish(async move || {
        tokio::fs::remove_dir_all(&working_dir).await?;

        Ok(())
    });

    // Read and import the contacts...

    Ok(())
}
```

<!-- Laravel runs each callback in registration order within the same context, even if the handler returns an error. If a callback fails or panics, Laravel reports it and continues running the remaining callbacks without affecting the response or exit code. -->
핸들러가 오류를 반환하더라도 Laravel은 동일한 컨텍스트 내에서 각 콜백을 등록 순서대로 실행합니다. 콜백이 실패하거나 패닉이 발생하면 Laravel은 이를 보고하고 응답이나 종료 코드에 영향을 주지 않은 채 나머지 콜백을 계속 실행합니다.

<!-- For HTTP requests, finish callbacks run before the response is sent. If you don't want a callback to delay the response, spawn a [background task](tasks.md#managed-background-work) instead. -->
HTTP 요청에서는 응답을 보내기 전에 종료 콜백을 실행합니다. 콜백으로 인해 응답이 지연되는 것을 원하지 않는다면 대신 [background task](tasks.md#managed-background-work)을 생성하세요.

<a name="deduplicating-callbacks"></a>
<!-- #### Deduplicating callbacks -->
#### Deduplicating callbacks

<!-- When code runs repeatedly within a single request or job (such as a model listener buffering writes during a bulk import), pass a key to `context::on_finish_for` so Laravel only keeps one pending callback for that key: -->
단일 요청이나 잡 내에서 코드가 반복 실행되는 경우(예: 대량 가져오기 중 모델 리스너가 쓰기 작업을 버퍼에 쌓는 경우), `context::on_finish_for`에 키를 전달하면 Laravel은 해당 키에 대해 대기 중인 콜백을 하나만 유지합니다:

```rust
use laravel::context;

context::on_finish_for("bulk-ops", async || {
    // Flush buffered changes...

    Ok(())
});
```

<!-- Calling `on_finish_for` again with the same key replaces the earlier pending callback in place. -->
동일한 키로 `on_finish_for`를 다시 호출하면 앞서 대기 중이던 콜백을 같은 위치에서 대체합니다.

<a name="spawned-tasks"></a>
<!-- ## Spawned tasks -->
## Spawned tasks

<!-- A task you spawn with `tokio::spawn` starts without the context, because task-local values don't carry over to a new task. A helper inside it panics with a message that names the helper: -->
`tokio::spawn`으로 생성한 태스크는 컨텍스트 없이 시작합니다. 태스크 로컬 값은 새 태스크로 전달되지 않기 때문입니다. 그 안에서 헬퍼를 호출하면 헬퍼 이름을 포함한 메시지와 함께 패닉이 발생합니다.

```text
`laravel::url::to()` can only be used inside the application: while it handles a request or runs a command, in `Application::scope`, or in a task spawned with `laravel::task::spawn`
```

<!-- Use [`laravel::task::spawn`](tasks.md#spawned-tasks) instead. It carries the current context and tracing span into the new task: -->
대신 [`laravel::task::spawn`](tasks.md#spawned-tasks)을 사용하세요. 현재 컨텍스트와 트레이싱 스팬을 새 태스크로 전달합니다.

```rust
use laravel::task;

let handle = task::spawn(async { laravel::url::to("/users") });

let url = handle.await?;
```

<!-- The task shares the context, so `once` still computes each value only once, and the task's log lines carry the values you've [added](#adding-to-the-context). When you're ready to run more work at once, the [concurrency and tasks guide](tasks.md) shows how to run several operations at once, and how to run work in the background without making the user wait. -->
태스크가 컨텍스트를 공유하므로 `once`는 여전히 각 값을 한 번만 계산하고, 태스크의 로그 행에는 [added](#adding-to-the-context)에서 추가한 값이 포함됩니다. 작업을 더 많이 동시에 실행하려면 [concurrency and tasks guide](tasks.md)에서 여러 작업을 동시에 실행하는 방법과 사용자를 기다리게 하지 않고 백그라운드 작업을 실행하는 방법을 확인하세요.
