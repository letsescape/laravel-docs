<!-- # The Context -->
# The Context

<!--
- [Introduction](#introduction)
- [What needs a request](#what-needs-a-request)
- [Memoizing with once](#memoizing-with-once)
    - [Keyed values](#keyed-values)
    - [Once closures](#once-closures)
- [Context values](#adding-values)
    - [Hidden values](#hidden-values)
- [Spawned tasks](#spawned-tasks)
- [Working outside a request](#working-outside-a-request)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [What needs a request](#what-needs-a-request)
- [Memoizing with once](#memoizing-with-once)
    - [Keyed values](#keyed-values)
    - [Once closures](#once-closures)
- [Context values](#adding-values)
    - [Hidden values](#hidden-values)
- [Spawned tasks](#spawned-tasks)
- [Working outside a request](#working-outside-a-request)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Deep inside your application, a function often needs a configuration value, a route's URL, or a service, even though nothing passed it the application. Laravel keeps these in a context, so helpers such as `laravel::config`, `laravel::url::route`, and `laravel::resolve` can find them. The context holds the application's configuration, routes, and services, along with the values that belong to the current request or command. -->
애플리케이션 내부 깊숙한 곳의 함수는 애플리케이션을 전달받지 않았더라도 설정값, 라우트의 URL 또는 서비스가 필요한 경우가 많습니다. Laravel은 이러한 항목을 컨텍스트에 보관하므로 `laravel::config`, `laravel::url::route`, `laravel::resolve` 등의 헬퍼가 이를 찾을 수 있습니다. 컨텍스트에는 애플리케이션의 설정, 라우트, 서비스와 함께 현재 요청이나 명령에 속하는 값이 저장됩니다.

<!-- For example, any function in your application may build a user's profile URL without taking the application as an argument: -->
예를 들어, 애플리케이션의 어떤 함수에서든 애플리케이션을 인자로 받지 않고 사용자의 프로필 URL을 생성할 수 있습니다:

```rust
use crate::http::handlers::users;
use crate::models::User;

pub fn profile_url(user: &User) -> laravel::Result<String> {
    laravel::url::route(users::show, user.id)
}
```

<!-- Each request and console command runs in its own context, and so does each job, listener, and scheduled task. Tests and other code outside the application may enter one with [`app.scope(..)`](#working-outside-a-request). -->
각 요청과 콘솔 명령은 자체 컨텍스트에서 실행되며, 각 작업, 리스너, 예약된 작업도 마찬가지입니다. 테스트와 애플리케이션 외부의 다른 코드는 [`app.scope(..)`](#working-outside-a-request)를 사용하여 컨텍스트에 진입할 수 있습니다.

<a name="what-needs-a-request"></a>
<!-- ## What needs a request -->
## What needs a request

<!-- Most helpers need only the application, so they work in a request, a command, a job, or a test alike. The session and cookies belong to a request, so `laravel::session::csrf_token` and `laravel::session::csrf_field` fail outside the routes of the `web` group, which start the session. -->
대부분의 헬퍼는 애플리케이션만 필요하므로 요청, 명령, 작업, 테스트에서 모두 동일하게 동작합니다. 세션과 쿠키는 요청에 속하므로, `laravel::session::csrf_token`와 `laravel::session::csrf_field`는 세션을 시작하는 `web` 그룹의 라우트 밖에서는 실패합니다.

<!-- A few helpers fall back on the application's settings when there's no request: -->
일부 헬퍼는 요청이 없을 때 애플리케이션의 설정을 대신 사용합니다:

<!--
| Helper | In a request | Outside a request |
| --- | --- | --- |
| `laravel::url::route`, `laravel::url::to` | URLs start with the request's host | URLs start with `APP_URL` |
| `Redirect::back` | Goes to the previous page | Goes to the home page |
-->
| 헬퍼 | 요청 내에서 | 요청 외부에서 |
| --- | --- | --- |
| `laravel::url::route`, `laravel::url::to` | URL이 요청의 호스트로 시작함 | URL이 `APP_URL`로 시작함 |
| `Redirect::back` | 이전 페이지로 이동 | 홈 페이지로 이동 |

<a name="memoizing-with-once"></a>
<!-- ## Memoizing with once -->
## Memoizing with once

<!-- Sometimes several parts of a request need the same value, such as a count that both the handler and a shared Inertia prop show. Rather than query it twice, mark an async function with `#[laravel::once]`. Its body runs once per request, and later calls get a clone of the first result. You may put these functions in any module, such as `src/models/mod.rs`, next to your models: -->
때로는 핸들러와 공유 Inertia prop에 모두 표시되는 개수처럼, 요청의 여러 부분에서 같은 값이 필요합니다. 두 번 쿼리하는 대신 비동기 함수에 `#[laravel::once]`를 지정하세요. 함수 본문은 요청당 한 번 실행되며, 이후 호출에서는 첫 번째 결과의 복제본을 받습니다. 이러한 함수는 모델 옆의 `src/models/mod.rs` 같은 어떤 모듈에든 둘 수 있습니다:

```rust
use crate::models::User;

#[laravel::once]
pub async fn user_count() -> laravel::Result<u64> {
    User::query().count().await
}
```

<!-- The body runs once even when several callers ask at the same time, and the next request starts fresh. Each caller gets a clone, so the value must implement `Clone`. Return an `Arc` when the value is large. `once` remembers an error like any other result, so a failed query isn't retried until the next request. -->
여러 호출자가 동시에 요청해도 본문은 한 번만 실행되며, 다음 요청에서는 새로 시작합니다. 각 호출자는 복제본을 받으므로 값은 `Clone`를 구현해야 합니다. 값이 크면 `Arc`를 반환하세요. `once`는 오류도 다른 결과와 마찬가지로 기억하므로, 실패한 쿼리는 다음 요청까지 재시도되지 않습니다.

<a name="keyed-values"></a>
<!-- ### Keyed values -->
### Keyed values

<!-- When the value depends on arguments, the arguments are its key, and each distinct argument gets its own value: -->
값이 인자에 따라 달라지는 경우 인자가 키가 되며, 서로 다른 인자마다 별도의 값을 갖습니다:

```rust
use crate::models::User;

#[laravel::once]
pub async fn find_user(id: i64) -> laravel::Result<Option<User>> {
    User::find(id).await
}
```

<!-- Arguments must be owned values that implement `Hash`, such as an `i64` or a `String`, not a `&str`. The function can't be generic or take `self`. -->
인자는 `&str`가 아니라 `i64` 또는 `String`처럼 `Hash`를 구현하는 소유된 값이어야 합니다. 함수는 제네릭일 수 없으며 `self`를 받을 수 없습니다.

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

<!-- The closure can't capture variables, and one that does won't compile. Pass whatever the value depends on as the key instead. -->
클로저는 변수를 캡처할 수 없으며, 변수를 캡처하는 클로저는 컴파일되지 않습니다. 대신 값이 의존하는 모든 것을 키로 전달하세요.

<a name="adding-values"></a>
<!-- ## Context values -->
## Context values

<!-- When you're reading logs, you often want to know which tenant or user a line came from. The context can hold values like these for you. Every log line written in the context carries them, so you can find every line a tenant's request logged. A [middleware](middleware.md) is a good place to add them: -->
로그를 읽을 때는 특정 줄이 어느 테넌트나 사용자에게서 비롯되었는지 알고 싶은 경우가 많습니다. 컨텍스트는 이러한 값을 보관할 수 있습니다. 컨텍스트 안에서 기록되는 모든 로그 줄에 이 값들이 포함되므로, 특정 테넌트의 요청이 기록한 모든 줄을 찾을 수 있습니다. [middleware](middleware.md)는 이러한 값을 추가하기에 좋은 곳입니다:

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

<!-- Adding a key again replaces its value. Any code that runs later in the request may read a value back with `get`, which returns `None` when the key has no value. You may also check for a key with `has`, and remove it with `forget`: -->
키를 다시 추가하면 해당 값이 교체됩니다. 요청에서 나중에 실행되는 모든 코드는 `get`로 값을 다시 읽을 수 있으며, 키에 값이 없으면 `None`를 반환합니다. `has`로 키가 있는지 확인하고, `forget`로 제거할 수도 있습니다:

```rust
use laravel::context;

let tenant: Option<String> = context::get("tenant");

if context::has("tenant") {
    context::forget("tenant");
}
```

<!-- The values belong to the context, so they're gone when the request ends. A [queued job](queues.md) starts with the values of the code that dispatched it, so its log lines carry the same tenant as the request. When the job fails, its error is reported with those values and the ones the job added. [Adding context](logging.md#adding-context) in the logging guide shows how the values appear in each log format. -->
값은 컨텍스트에 속하므로 요청이 끝나면 사라집니다. [queued job](queues.md)은 이를 디스패치한 코드의 값으로 시작하므로 로그 줄에도 요청과 동일한 테넌트가 포함됩니다. 작업이 실패하면 해당 값과 작업에서 추가한 값이 오류와 함께 보고됩니다. 로깅 가이드의 [Adding context](logging.md#adding-context)에서는 각 로그 형식에 값이 어떻게 표시되는지 보여 줍니다.

<a name="hidden-values"></a>
<!-- ### Hidden values -->
### Hidden values

<!-- For a value that only your own code needs, use `add_hidden`, which keeps the value out of the logs. Read it back with `get_hidden`, and remove it with `forget_hidden`: -->
자신의 코드에서만 필요한 값에는 `add_hidden`을 사용하세요. 이렇게 하면 해당 값이 로그에 포함되지 않습니다. `get_hidden`로 다시 읽고, `forget_hidden`로 제거하세요:

```rust
use laravel::context;

context::add_hidden("plan", "pro");

let plan: Option<String> = context::get_hidden("plan");
```

<a name="spawned-tasks"></a>
<!-- ## Spawned tasks -->
## Spawned tasks

<!-- A task you spawn with `tokio::spawn` has no context, so a helper inside it panics with a message that names the helper: -->
`tokio::spawn`으로 생성한 태스크에는 컨텍스트가 없으므로, 그 안의 헬퍼는 헬퍼 이름이 포함된 메시지와 함께 패닉을 일으킵니다:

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

<!-- The task shares the context, so `once` still computes each value only once, and the task's log lines carry the values you've [added](#adding-values). If you need `tokio::spawn` itself, wrap the task's future with `Context::scope`. See [Concurrency and tasks](tasks.md) for running work concurrently and in the background. -->
태스크는 컨텍스트를 공유하므로 `once`은 여전히 각 값을 한 번만 계산하며, 태스크의 로그 줄에는 [added](#adding-values)한 값이 포함됩니다. `tokio::spawn` 자체가 필요하다면 태스크의 퓨처를 `Context::scope`으로 감싸세요. 작업을 동시에 그리고 백그라운드에서 실행하는 방법은 [Concurrency and tasks](tasks.md)을 참조하세요.

<a name="working-outside-a-request"></a>
<!-- ## Working outside a request -->
## Working outside a request

<!-- Code that holds the application but runs outside a request, such as a test, may enter a context with `app.scope(..)`. It boots the application if needed, then runs an async closure in a fresh context. Inside the scope, URLs start with `APP_URL`, and `once` remembers values until the scope ends. -->
테스트처럼 애플리케이션을 보유하지만 요청 외부에서 실행되는 코드는 `app.scope(..)`으로 컨텍스트에 진입할 수 있습니다. 필요한 경우 애플리케이션을 부팅한 다음 새 컨텍스트에서 비동기 클로저를 실행합니다. 스코프 안에서 URL은 `APP_URL`로 시작하며, `once`은 스코프가 끝날 때까지 값을 기억합니다.

<!-- [Application tests](testing.md#unit-and-application-tests) with an `Application` argument already run in a scope, so they may call the `find_user` function from [Keyed values](#keyed-values) directly: -->
`Application` 인수가 있는 [Application tests](testing.md#unit-and-application-tests)은 이미 스코프 안에서 실행되므로 [Keyed values](#keyed-values)의 `find_user` 함수를 직접 호출할 수 있습니다:

```rust
use app::models::User;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_are_found_by_id(_app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    let found = app::models::find_user(user.id).await?;

    assert_eq!(found.map(|found| found.email), Some(user.email));

    Ok(())
}
```

<!-- A test without an `Application` argument has no context. If the code it calls uses these helpers, give the test an `Application` argument. -->
`Application` 인수가 없는 테스트에는 컨텍스트가 없습니다. 테스트에서 호출하는 코드가 이러한 헬퍼를 사용한다면 테스트에 `Application` 인수를 추가하세요.
