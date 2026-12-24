<!-- # Events -->
# Events

- [Introduction](#introduction)
- [Defining events](#defining-events)
- [Defining listeners](#defining-listeners)
    - [Discovering tagged listeners](#discovering-tagged-listeners)
    - [Registering listeners](#registering-listeners)
    - [Listing listeners](#listing-listeners)
- [Dispatching events](#dispatching-events)
    - [Failures](#failures-and-cancellation)
    - [Background dispatch](#background-dispatch)
- [Queued listeners](#queued-listeners)
    - [Queue options](#queue-options)
    - [Listener structs](#listener-structs)
    - [Debouncing listeners](#debouncing-listeners)
- [Database transactions](#database-transactions)
    - [Running listeners in the transaction](#running-listeners-in-the-transaction)
- [Testing events](#testing-events)
    - [Faking selected events](#faking-selected-events)
    - [Testing a listener](#testing-a-listener)
    - [Testing queued listeners](#testing-queued-listeners)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Events provide a clean way to decouple parts of your application so a single action can trigger multiple side effects. When a customer places an order, you may want to email a receipt, record an audit log entry, and notify the warehouse. Rather than growing your order logic with every new step, dispatch an `OrderPlaced` event and let independent listeners react to it. -->
이벤트는 애플리케이션의 각 부분을 분리해 하나의 동작으로 여러 후속 처리를 실행하는 깔끔한 방법입니다. 고객이 주문하면 영수증을 이메일로 보내고, 감사 로그를 기록하고, 창고에 알리고 싶을 수 있습니다. 새 단계마다 주문 로직을 늘리는 대신 `OrderPlaced` 이벤트를 디스패치하고 독립적인 리스너가 반응하게 하세요.

<!-- An event is a plain Rust struct, and a listener is an async function marked with `#[listener]`. Laravel discovers your listeners automatically when the application boots, so no manual registration is required. Models also dispatch [model events](models.md#events) when created, updated, or deleted, and [broadcasting](broadcasting.md) lets you push events to the browser over WebSockets. -->
이벤트는 일반 Rust 구조체이며 리스너는 `#[listener]`로 표시한 비동기 함수입니다. Laravel이 애플리케이션 시작 시 리스너를 자동 탐색하므로 직접 등록할 필요가 없습니다. 모델도 생성·수정·삭제 시 [model events](models.md#events)를 디스패치하며, [broadcasting](broadcasting.md)을 사용하면 WebSocket으로 브라우저에 이벤트를 전달할 수 있습니다.

<a name="defining-events"></a>
<!-- ## Defining events -->
## Defining events

<!-- An event is a struct that derives `Event`. New applications keep events in `src/events/`: -->
이벤트는 `Event`를 derive하는 구조체입니다. 새 애플리케이션에서는 `src/events/`에 이벤트를 둡니다.

```rust
use laravel::event::Event;

#[derive(Event)]
pub struct OrderPlaced {
    pub order_id: i64,
    pub email: String,
    pub total: i64,
}
```

<!-- Events store owned values (like `String` rather than `&str`), so clone or copy any data your listeners need instead of borrowing from the request. -->
이벤트는 소유한 값(`&str` 대신 `String` 등)을 저장하므로, 요청에서 데이터를 빌리는 대신 리스너에 필요한 데이터를 복제하거나 복사하세요.

<a name="defining-listeners"></a>
<!-- ## Defining listeners -->
## Defining listeners

<!-- A listener is an async function annotated with `#[listener]`. Its first parameter is `Event<T>`, which dereferences to your event struct, and it returns either `()` or `laravel::Result<()>`. New applications keep listeners in `src/listeners/`. For example, this listener emails an `OrderReceipt` [mailable](mail.md#writing-mailables): -->
리스너는 `#[listener]`를 붙인 비동기 함수입니다. 첫 파라미터는 이벤트 구조체로 역참조되는 `Event<T>`이며, `()` 또는 `laravel::Result<()>`을 반환합니다. 새 애플리케이션에서는 `src/listeners/`에 리스너를 둡니다. 예를 들어 다음 리스너는 `OrderReceipt` [mailable](mail.md#writing-mailables)을 이메일로 보냅니다.

```rust
use laravel::event::{Event, listener};
use laravel::mail;

use crate::events::OrderPlaced;
use crate::mail::OrderReceipt;

#[listener]
pub async fn send_receipt(event: Event<OrderPlaced>) -> laravel::Result<()> {
    mail::to(&event.email)
        .send(OrderReceipt {
            order_id: event.order_id,
        })
        .await?;

    Ok(())
}
```

<!-- Like HTTP handlers, listeners may accept [services](container.md) via `Inject<T>` and [config sections](configuration.md#your-own-config-sections) via `Section<T>` in any order after the event parameter. -->
HTTP 핸들러처럼 리스너도 이벤트 파라미터 뒤에 순서와 관계없이 `Inject<T>`로 [services](container.md)를, `Section<T>`로 [config sections](configuration.md#your-own-config-sections)를 받을 수 있습니다.

<a name="discovering-tagged-listeners"></a>
<!-- ### Discovering tagged listeners -->
### Discovering tagged listeners

<!-- Laravel automatically discovers `#[listener]` functions in your application's `app` library crate. You may place them in any module as long as `src/lib.rs` declares the module so it is compiled. New applications declare `pub mod listeners` and mark listeners `pub` so tests can reference them directly. -->
Laravel은 애플리케이션의 `app` 라이브러리 크레이트에서 `#[listener]` 함수를 자동 탐색합니다. 컴파일되도록 `src/lib.rs`에 모듈을 선언하면 어떤 모듈에든 둘 수 있습니다. 새 애플리케이션은 `pub mod listeners`를 선언하고 리스너를 `pub`으로 표시해 테스트에서 직접 참조할 수 있게 합니다.

<!-- Packages opt into listener discovery inside their service provider's `register` method: -->
패키지는 서비스 프로바이더의 `register` 메서드 안에서 리스너 탐색을 활성화합니다.

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.events().discover(env!("CARGO_CRATE_NAME"));
}
```

<!-- If your application's library crate is not named `app`, call `events.discover(env!("CARGO_CRATE_NAME"))` inside `with_events` in `src/app.rs`. -->
라이브러리 크레이트 이름이 `app`이 아니라면 `src/app.rs`의 `with_events` 안에서 `events.discover(env!("CARGO_CRATE_NAME"))`를 호출하세요.

<a name="registering-listeners"></a>
<!-- ### Registering listeners -->
### Registering listeners

<!-- To register a listener without `#[listener]` (for example, an inline closure or a function defined in another crate), call `events.listen` inside `with_events` in `src/app.rs`. Laravel infers the event type from the listener's first argument: -->
`#[listener]` 없이 리스너(예: 인라인 클로저 또는 다른 크레이트에 정의된 함수)를 등록하려면 `src/app.rs`의 `with_events` 안에서 `events.listen`을 호출하세요. Laravel은 리스너의 첫 번째 인수에서 이벤트 타입을 추론합니다:

```rust
use laravel::event::Event;

Application::configure()
    .with_events(|events, _config| {
        events.listen(async |event: Event<OrderPlaced>| {
            tracing::info!(order_id = event.order_id, "Order placed");
        });
    })
```

<!-- Packages can register listeners manually in their service provider's `register` method using `app.events().listen(..)`. -->
패키지는 서비스 프로바이더의 `register` 메서드에서 `app.events().listen(..)`으로 리스너를 직접 등록할 수 있습니다.

<!--
> [!WARNING]
> Do not also pass a `#[listener]` function to `events.listen`, or it will run twice for every dispatch.
-->
> [!WARNING]
> `#[listener]` 함수를 `events.listen`에도 전달하지 마세요. 그러면 디스패치할 때마다 두 번 실행됩니다.

<a name="listing-listeners"></a>
<!-- ### Listing listeners -->
### Listing listeners

<!-- The `event:list` command lists every registered listener under its event, in the order the listeners run. It marks listeners that run [at dispatch](#running-listeners-in-the-transaction) and [queued listeners](#queued-listeners): -->
`event:list` 명령어는 등록된 모든 리스너를 실행 순서에 따라 해당 이벤트 아래에 나열합니다. 이벤트를 디스패치할 때 실행되는 리스너([at dispatch](#running-listeners-in-the-transaction))와 큐에 등록되는 리스너([queued listeners](#queued-listeners))를 구분해 표시합니다:

```shell
laravel event:list
```

<!-- Names are shortened to their last path segments. Pass `-vv` to show full paths, `--event` to show only events whose name contains some text, or `--json` to print the listeners as JSON: -->
이름은 경로의 마지막 세그먼트로 줄여서 표시합니다. 전체 경로를 표시하려면 `-vv`, 이름에 특정 텍스트가 포함된 이벤트만 표시하려면 `--event`, 리스너를 JSON으로 출력하려면 `--json`을 전달합니다:

```shell
laravel event:list --event=OrderPlaced
```

<!-- A listener that appears twice runs twice, which `event:list` makes easy to spot. -->
두 번 나타나는 리스너는 두 번 실행되며, `event:list`를 사용하면 이를 쉽게 확인할 수 있습니다.

<a name="dispatching-events"></a>
<!-- ## Dispatching events -->
## Dispatching events

<!-- Call `dispatch` on an event instance to notify its listeners. For example, given an `Order` [model](models.md), this function creates an order and dispatches `OrderPlaced`: -->
이벤트 인스턴스에서 `dispatch`를 호출해 리스너에 알립니다. 예를 들어 `Order` [model](models.md)이 있을 때 다음 함수는 주문을 생성하고 `OrderPlaced`를 디스패치합니다.

```rust
use laravel::model::create;

use crate::events::OrderPlaced;
use crate::models::{Order, User};

pub async fn place_order(user: &User, total: i64) -> laravel::Result<Order> {
    let order = create!(Order {
        user_id: user.id,
        total,
    })
    .await?;

    OrderPlaced {
        order_id: order.id,
        email: user.email.clone(),
        total,
    }
    .dispatch()
    .await?;

    Ok(order)
}
```

<!-- `dispatch` invokes the event's listeners sequentially and resolves once all of them finish. -->
`dispatch`는 이벤트 리스너를 순서대로 호출하고 모두 끝나면 완료됩니다.

<!-- To determine whether an event has any registered listeners, you may use the `has_listeners` function: -->
이벤트에 등록된 리스너가 있는지 확인하려면 `has_listeners` 함수를 사용할 수 있습니다:

```rust
use laravel::event;

if event::has_listeners::<OrderPlaced>() {
    // ...
}
```

<a name="failures-and-cancellation"></a>
<!-- ### Failures -->
### Failures

<!-- If a listener returns an error, any remaining listeners are skipped and `dispatch` returns that error. A handler propagating the error with `?` returns an [error response](errors.md). To prevent a failing listener from failing the request, report the error instead of returning it: -->
리스너가 오류를 반환하면 남은 리스너는 건너뛰고 `dispatch`가 그 오류를 반환합니다. 핸들러에서 `?`로 오류를 전파하면 [error response](errors.md)를 반환합니다. 리스너 실패로 요청까지 실패하지 않게 하려면 오류를 반환하는 대신 보고하세요.

```rust
let event = OrderPlaced {
    order_id: order.id,
    email: user.email.clone(),
    total,
};

if let Err(error) = event.dispatch().await {
    laravel::report(error);
}
```

<!-- Inside a [database transaction](#database-transactions), listeners run after the transaction commits, so listener errors are returned by `db::transaction` instead. -->
[database transaction](#database-transactions) 안에서는 커밋 후에 리스너가 실행되므로 리스너 오류는 `db::transaction`이 반환합니다.

<a name="background-dispatch"></a>
<!-- ### Background dispatch -->
### Background dispatch

<!-- When a request does not need to wait for listeners to complete, call `dispatch_background`. It launches the listeners in a background task within the current process and returns immediately without `.await`: -->
요청에서 리스너가 끝날 때까지 기다릴 필요가 없다면 `dispatch_background`를 호출하세요. 현재 프로세스의 백그라운드 태스크에서 리스너를 실행하고 `.await` 없이 즉시 반환합니다.

```rust
OrderPlaced {
    order_id: order.id,
    email: user.email.clone(),
    total,
}
.dispatch_background()?;
```

<!-- Because no caller awaits the task, Laravel [reports](errors.md) any listener errors automatically. Inside a [database transaction](#database-transactions), the background task starts only after the transaction commits, and a rollback discards it. During graceful shutdown, the server waits for in-flight background events up to `SERVER_SHUTDOWN_TIMEOUT`. -->
태스크를 기다리는 호출자가 없으므로 Laravel이 리스너 오류를 자동으로 [reports](errors.md)합니다. [database transaction](#database-transactions) 안에서는 커밋 후에만 백그라운드 태스크가 시작되며 롤백되면 폐기됩니다. 정상 종료 시 서버는 `SERVER_SHUTDOWN_TIMEOUT`까지 진행 중인 백그라운드 이벤트를 기다립니다.

<!--
> [!WARNING]
> Background events are kept only in memory and are not retried, so a crash or restart can lose them. For work that must complete reliably, use a [queued listener](#queued-listeners).
-->
> [!WARNING]
> 백그라운드 이벤트는 메모리에만 유지되며 재시도되지 않으므로, 충돌이나 재시작으로 인해 유실될 수 있습니다. 안정적으로 완료되어야 하는 작업에는 [queued listener](#queued-listeners)을 사용하세요.

<a name="queued-listeners"></a>
<!-- ## Queued listeners -->
## Queued listeners

<!-- When a listener performs slow work such as sending an email or calling a third-party API, run it on your [queue](queues.md) with `#[listener(queued)]`. Because the queue serializes the event until a worker processes it, the event must also derive `Queueable`: -->
이메일 발송이나 외부 API 호출처럼 느린 작업을 하는 리스너는 `#[listener(queued)]`로 [queue](queues.md)에서 실행하세요. 워커가 처리할 때까지 이벤트를 직렬화하므로 이벤트는 `Queueable`도 derive해야 합니다.

```rust
use laravel::event::{Event, listener};
use laravel::mail;
use laravel::queue::Queueable;

use crate::mail::OrderReceipt;

#[derive(Event, Queueable)]
pub struct OrderPlaced {
    pub order_id: i64,
    pub email: String,
    pub total: i64,
}

#[listener(queued)]
pub async fn send_receipt(event: Event<OrderPlaced>) -> laravel::Result<()> {
    mail::to(&event.email)
        .send(OrderReceipt {
            order_id: event.order_id,
        })
        .await?;

    Ok(())
}
```

<!-- Dispatching the event now pushes a job containing the event so a [queue worker](queues.md#running-the-worker) executes the listener asynchronously, while any non-queued listeners still run inline. Inside a database transaction, the job is pushed only after the transaction commits, like any [queued job](queues.md#database-transactions). -->
이제 이벤트를 디스패치하면 이벤트가 담긴 잡을 넣어 [queue worker](queues.md#running-the-worker)가 리스너를 비동기로 실행하고, 큐에 넣지 않은 리스너는 계속 인라인으로 실행합니다. 데이터베이스 트랜잭션 안에서는 다른 [queued job](queues.md#database-transactions)처럼 커밋 후에만 잡을 넣습니다.

<!-- Queued listeners behave like [jobs](queues.md#inside-a-job). After `Event<T>`, they may accept `Inject<T>` services, `Section<T>` config sections, and `&Attempt` to release, delete, or fail the job. Event fields may also hold [models](queues.md#models-in-jobs), which the worker reloads from the database before invoking the listener. If a model's row has been deleted by then, the worker deletes the job without invoking the listener, unless the listener has the `fail_when_missing_models` option. -->
큐 리스너는 [jobs](queues.md#inside-a-job)처럼 동작합니다. `Event<T>` 뒤에 `Inject<T>` 서비스, `Section<T>` 설정 절, 잡을 큐로 되돌리거나 삭제·실패 처리하는 `&Attempt`를 받을 수 있습니다. 이벤트 필드에 [models](queues.md#models-in-jobs)를 담을 수도 있으며, 워커는 리스너 호출 전에 데이터베이스에서 이를 다시 읽습니다. 그사이 모델 행이 삭제됐다면 `fail_when_missing_models` 옵션이 없는 리스너는 호출하지 않고 잡을 삭제합니다.

<a name="queue-options"></a>
<!-- ### Queue options -->
### Queue options

<!-- `#[listener(queued, ..)]` supports all [`#[job]` options](queues.md#job-options) (including `queue`, `tries`, `backoff`, and `timeout`), as well as `connection` and `delay`: -->
`#[listener(queued, ..)]`은 모든 [`#[job]` options](queues.md#job-options)(`queue`, `tries`, `backoff`, `timeout` 포함)과 `connection` 및 `delay`을 지원합니다:

```rust
#[listener(
    queued,
    connection = "redis",
    queue = "emails",
    delay = 10.minutes(),
    tries = 3,
    backoff = 1.minutes(),
)]
pub async fn send_receipt(event: Event<OrderPlaced>) -> laravel::Result<()> {
    // Email the receipt...
    todo!()
}
```

<!-- Laravel identifies the queued job using the listener's module path (for example, `app::listeners::send_receipt`). Before renaming or moving a listener that may still have queued jobs in flight, preserve compatibility by setting `name = "app::listeners::send_receipt"`. -->
Laravel은 리스너의 모듈 경로(예: `app::listeners::send_receipt`)를 사용하여 큐에 등록된 작업을 식별합니다. 큐에 등록된 작업이 아직 처리 중일 수 있는 리스너의 이름을 바꾸거나 위치를 옮기기 전에, `name = "app::listeners::send_receipt"`을 설정하여 호환성을 유지하세요.

<a name="listener-structs"></a>
<!-- ### Listener structs -->
### Listener structs

<!-- When a queued listener needs additional hooks beyond `handle`, place `#[listener(queued)]` on a unit struct's `impl` block. Implement an async `handle` function along with any of the optional hooks below (none take `self`): -->
큐 리스너에 `handle` 이외의 훅이 필요하면 유닛 구조체의 `impl` 블록에 `#[listener(queued)]`를 붙이세요. 비동기 `handle` 함수와 함께 아래 선택적 훅을 구현합니다. 어느 훅도 `self`를 받지 않습니다.

<!--
| Function | Parameters | Purpose |
| --- | --- | --- |
| `handle` | `Event<T>`, plus services, config sections, and `&Attempt` | Executes the listener on the worker. |
| `failed` | `Event<T>`, `&laravel::Error`, plus services, config sections, and `&Attempt` | Cleans up when the job [fails permanently](queues.md#handling-failures). |
| `should_queue` | `&T` | Returns `false` to skip queueing the listener for this event. |
| `middleware` | `&T` | Returns [job middleware](queues.md#job-middleware) wrapping the listener. |
| `debounce_id` | `&T` | Groups [debounced](#debouncing-listeners) listener runs. |
-->
| 함수 | 매개변수 | 용도 |
| --- | --- | --- |
| `handle` | `Event<T>` 및 서비스, 설정 섹션, `&Attempt` | 워커에서 리스너를 실행합니다. |
| `failed` | `Event<T>`, `&laravel::Error` 및 서비스, 설정 섹션, `&Attempt` | 작업이 [fails permanently](queues.md#handling-failures)일 때 정리합니다. |
| `should_queue` | `&T` | 이 이벤트에 대해 리스너를 큐에 넣지 않으려면 `false`를 반환합니다. |
| `middleware` | `&T` | 리스너를 감싸는 [job middleware](queues.md#job-middleware)을 반환합니다. |
| `debounce_id` | `&T` | [debounced](#debouncing-listeners) 리스너 실행을 그룹화합니다. |

<!-- For example, this listener awards a gift card for orders of $50 or more (`total` in cents) and logs a warning if all retries fail: -->
예를 들어 다음 리스너는 50달러 이상 주문에 기프트 카드를 지급하고(`total`은 센트 단위), 모든 재시도가 실패하면 경고를 기록합니다.

```rust
use laravel::event::{Event, listener};
use laravel::model::create;

use crate::events::OrderPlaced;
use crate::models::GiftCard;

pub struct RewardGiftCard;

#[listener(queued, queue = "rewards", tries = 3)]
impl RewardGiftCard {
    fn should_queue(event: &OrderPlaced) -> bool {
        event.total >= 5000
    }

    async fn handle(event: Event<OrderPlaced>) -> laravel::Result<()> {
        create!(GiftCard {
            order_id: event.order_id,
            amount: 500,
        })
        .await?;

        Ok(())
    }

    async fn failed(event: Event<OrderPlaced>, error: &laravel::Error) {
        tracing::warn!(
            order_id = event.order_id,
            %error,
            "Couldn't reward a gift card",
        );
    }
}
```

<!-- `should_queue` runs before the job is pushed, so skipped listeners never touch the queue. -->
`should_queue`는 잡을 넣기 전에 실행되므로 건너뛴 리스너는 큐에 접근하지 않습니다.

<a name="debouncing-listeners"></a>
<!-- ### Debouncing listeners -->
### Debouncing listeners

<!-- When an event fires repeatedly in quick succession, you may want to handle only the final occurrence. For instance, a user saving their profile five times in a minute should receive one confirmation email, not five. Listen for the [`Updated<User>`](models.md#events) model event with `debounce_for` and a `debounce_id` that groups related events: -->
이벤트가 짧은 간격으로 반복되면 마지막 이벤트만 처리하고 싶을 수 있습니다. 예를 들어 사용자가 1분 동안 프로필을 5번 저장해도 확인 이메일은 한 통만 받아야 합니다. 관련 이벤트를 묶는 `debounce_id`와 `debounce_for`로 [`Updated<User>`](models.md#events) 모델 이벤트를 수신하세요.

```rust
use laravel::event::{Event, listener};
use laravel::mail;
use laravel::model::Updated;

use crate::mail::ProfileUpdated;
use crate::models::User;

pub struct SendProfileUpdatedEmail;

#[listener(queued, debounce_for = 1.minutes())]
impl SendProfileUpdatedEmail {
    fn debounce_id(event: &Updated<User>) -> i64 {
        event.model.id
    }

    async fn handle(event: Event<Updated<User>>) -> laravel::Result<()> {
        mail::to(&event.model.email)
            .send(ProfileUpdated {
                user: event.model.clone(),
            })
            .await?;

        Ok(())
    }
}
```

<!-- Each user now receives a single email one minute after their last update. Without `debounce_id`, every `Updated<User>` event would share a single debounce key across all users. To guarantee the listener still runs if a user keeps saving continuously, cap the wait with `max_wait`: `#[listener(queued, debounce_for = 1.minutes(), max_wait = 5.minutes())]`. -->
이제 각 사용자는 마지막 업데이트로부터 1분 후에 이메일 한 통을 받습니다. `debounce_id`이 없으면 모든 사용자의 모든 `Updated<User>` 이벤트가 하나의 디바운스 키를 공유하게 됩니다. 사용자가 계속 저장하더라도 리스너가 실행되도록 보장하려면 `max_wait`로 최대 대기 시간을 제한하세요: `#[listener(queued, debounce_for = 1.minutes(), max_wait = 5.minutes())]`.

<!-- Debounced jobs are tracked in your default [cache](cache.md) store, so use a shared store like `database` or `redis` when running multiple servers. You can learn more about debouncing options in the [debounced jobs](queues.md#debounced-jobs) documentation. -->
디바운스된 작업은 기본 [cache](cache.md) 저장소에서 추적되므로, 여러 서버를 실행할 때는 `database` 또는 `redis` 같은 공유 저장소를 사용하세요. 디바운싱 옵션에 대한 자세한 내용은 [debounced jobs](queues.md#debounced-jobs) 문서에서 확인할 수 있습니다.

<a name="database-transactions"></a>
<!-- ## Database transactions -->
## Database transactions

<!-- Events dispatched inside a [database transaction](database.md#transactions) wait until the outermost transaction commits before running their listeners. If the transaction rolls back, the pending events are discarded so listeners never send receipts or read uncommitted rows. Outside a transaction, `dispatch` runs listeners immediately. [Jobs](queues.md#database-transactions) and [broadcasts](broadcasting.md#delivery-and-transactions) also wait for transactions to commit. -->
[database transaction](database.md#transactions) 안에서 디스패치한 이벤트는 가장 바깥 트랜잭션이 커밋될 때까지 리스너 실행을 기다립니다. 롤백되면 대기 이벤트를 폐기하므로 리스너가 영수증을 보내거나 미커밋 행을 읽지 않습니다. 트랜잭션 밖에서는 `dispatch`가 즉시 리스너를 실행합니다. [Jobs](queues.md#database-transactions)와 [broadcasts](broadcasting.md#delivery-and-transactions)도 커밋을 기다립니다.

<!-- For example, this version of `place_order` saves an order and its payment atomically and dispatches `OrderPlaced` only once both commit: -->
예를 들어 다음 `place_order`는 주문과 결제를 원자적으로 저장하고 둘 다 커밋되면 `OrderPlaced`를 디스패치합니다.

```rust
use laravel::db;
use laravel::model::create;

use crate::events::OrderPlaced;
use crate::models::{Order, Payment, User};

pub async fn place_order(user: &User, total: i64) -> laravel::Result<Order> {
    let order = db::transaction(async |_| {
        let order = create!(Order {
            user_id: user.id,
            total,
        })
        .await?;

        create!(Payment {
            order_id: order.id,
            amount: total,
        })
        .await?;

        OrderPlaced {
            order_id: order.id,
            email: user.email.clone(),
            total,
        }
        .dispatch()
        .await?;

        Ok(order)
    })
    .await?;

    Ok(order)
}
```

<!-- Inside the transaction, `dispatch` returns `Ok` immediately and defers execution until commit. If a deferred listener fails after commit, `db::transaction` returns an `AfterCommitError` while the database changes remain committed. Avoid retrying the transaction, since the order is already saved. You can learn more about handling after-commit failures in the [database transactions](database.md#after-commit-work-from-business-logic) documentation. -->
트랜잭션 안에서 `dispatch`는 즉시 `Ok`를 반환하고 실행을 커밋 이후로 미룹니다. 커밋 후 지연된 리스너가 실패하면 `db::transaction`은 `AfterCommitError`를 반환하지만 데이터베이스 변경은 이미 커밋된 상태입니다. 주문이 이미 저장됐으므로 트랜잭션을 재시도하지 마세요. 커밋 후 실패 처리는 [database transactions](database.md#after-commit-work-from-business-logic) 문서를 참고하세요.

<a name="running-listeners-in-the-transaction"></a>
<!-- ### Running listeners in the transaction -->
### Running listeners in the transaction

<!-- Some listeners must participate in the transaction itself, such as reserving inventory that should succeed or roll back alongside the order. Annotate those listeners with `#[listener(at_dispatch)]` so they run immediately when `dispatch` is called instead of waiting for commit: -->
주문과 함께 성공하거나 롤백해야 하는 재고 예약처럼 일부 리스너는 트랜잭션 자체에 참여해야 합니다. 이 리스너에 `#[listener(at_dispatch)]`를 붙이면 커밋을 기다리지 않고 `dispatch` 호출 시 즉시 실행됩니다.

```rust
use laravel::event::{Event, listener};
use laravel::model::create;

use crate::events::OrderPlaced;
use crate::models::Reservation;

#[listener(at_dispatch)]
pub async fn reserve_stock(event: Event<OrderPlaced>) -> laravel::Result<()> {
    create!(Reservation {
        order_id: event.order_id,
    })
    .await?;

    Ok(())
}
```

<!-- Because `dispatch` runs `at_dispatch` listeners before returning, their database writes commit or roll back with the enclosing transaction, and propagating an error with `?` rolls the transaction back. All other listeners for the event still wait for commit. Keep `at_dispatch` listeners fast, since the transaction holds its row locks while they execute. -->
`dispatch`는 반환 전에 `at_dispatch` 리스너를 실행하므로 데이터베이스 쓰기도 이를 감싼 트랜잭션과 함께 커밋되거나 롤백되며, `?`로 오류를 전파하면 트랜잭션이 롤백됩니다. 이벤트의 나머지 리스너는 여전히 커밋을 기다립니다. 실행 중에 트랜잭션이 행 잠금을 유지하므로 `at_dispatch` 리스너는 빠르게 처리하세요.

<!-- To run every listener of an event at dispatch time, mark the event struct with `#[event(at_dispatch)]`. When registering a listener manually in `with_events`, call `events.listen_at_dispatch(reserve_stock)`. -->
이벤트의 모든 리스너를 디스패치 시점에 실행하려면 이벤트 구조체에 `#[event(at_dispatch)]`를 붙이세요. `with_events`에서 직접 등록할 때는 `events.listen_at_dispatch(reserve_stock)`을 호출합니다.

<a name="testing-events"></a>
<!-- ## Testing events -->
## Testing events

<!-- When testing code that dispatches events, you typically want to assert that the expected event was dispatched while testing listeners separately. Call `event::fake()` to record dispatched events without executing their listeners, then run assertions on the returned fake: -->
이벤트를 디스패치하는 코드를 테스트할 때는 보통 예상 이벤트의 디스패치를 검증하고 리스너는 별도로 테스트합니다. `event::fake()`를 호출해 리스너 실행 없이 이벤트를 기록한 뒤 반환된 가짜 객체에 단언을 실행하세요.

```rust
use laravel::event;
use laravel::model::create;
use laravel::testing::prelude::*;
use serde_json::json;

use app::events::OrderPlaced;
use app::models::User;

#[laravel::test]
async fn placing_an_order_dispatches_an_event(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor",
        email: "taylor@example.com",
        password: "password",
    })
    .await?;

    let events = event::fake();

    app.post("/orders")
        .acting_as(&user)
        .json(json!({ "total": 2500 }))
        .await
        .assert_created();

    events.assert_dispatched::<OrderPlaced>();

    events.assert_dispatched_where::<OrderPlaced>(|event| {
        event.email == "taylor@example.com" && event.total == 2500
    });

    events.assert_dispatched_times::<OrderPlaced>(1);

    Ok(())
}
```

<!-- You may also call `assert_not_dispatched::<T>()`, `assert_not_dispatched_where`, and `assert_nothing_dispatched()`. To inspect recorded events directly, `events.dispatched::<OrderPlaced>()` returns them in dispatch order. -->
`assert_not_dispatched::<T>()`, `assert_not_dispatched_where`, `assert_nothing_dispatched()`도 호출할 수 있습니다. `events.dispatched::<OrderPlaced>()`는 기록된 이벤트를 디스패치 순으로 반환하므로 직접 검사할 수 있습니다.

<!-- The fake stays active for the lifetime of its handle; dropping the handle restores normal event dispatch. Each test application maintains an isolated fake, so concurrent tests never see each other's events. -->
가짜 객체는 핸들이 살아 있는 동안 활성 상태이며, 핸들을 드롭하면 정상 이벤트 디스패치로 돌아갑니다. 각 테스트 애플리케이션은 격리된 가짜 객체를 유지하므로 동시 실행 테스트가 서로의 이벤트를 보지 않습니다.

<a name="faking-selected-events"></a>
<!-- ### Faking selected events -->
### Faking selected events

<!-- To fake only specific events while allowing all other events to run their listeners normally, chain `.only::<T>()` before exercising your application: -->
특정 이벤트만 가짜로 처리하고 나머지는 정상적으로 리스너를 실행하려면 애플리케이션 실행 전에 `.only::<T>()`를 연결하세요.

```rust
let events = event::fake()
    .only::<OrderPlaced>()
    .only::<OrderCancelled>();
```

<!-- To fake every event except specific ones, chain `.except::<T>()` (for example, `event::fake().except::<OrderShipped>()`). -->
특정 이벤트를 제외한 모든 이벤트를 페이크하려면 `.except::<T>()`을 체이닝하세요(예: `event::fake().except::<OrderShipped>()`).

<a name="testing-a-listener"></a>
<!-- ### Testing a listener -->
### Testing a listener

<!-- To test a single listener in isolation without running other listeners for the same event, pass the listener and event instance to `app.listener`. The listener resolves its injected services normally, so [swapped fakes](testing.md#swapping-services) and helpers like the [mail fake](mail.md#testing) work as expected: -->
같은 이벤트의 다른 리스너를 실행하지 않고 리스너 하나를 독립적으로 테스트하려면 리스너와 이벤트 인스턴스를 `app.listener`에 전달하세요. 주입 서비스는 정상적으로 해결하므로 [swapped fakes](testing.md#swapping-services)와 [mail fake](mail.md#testing) 같은 헬퍼도 예상대로 동작합니다.

```rust
use laravel::mail;
use laravel::testing::prelude::*;

use app::events::OrderPlaced;
use app::listeners::send_receipt;
use app::mail::OrderReceipt;

#[laravel::test]
async fn customers_get_a_receipt(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();

    app.listener(
        send_receipt,
        OrderPlaced {
            order_id: 42,
            email: "taylor@example.com".into(),
            total: 2500,
        },
    )
    .await?;

    mail.assert_sent_where::<OrderReceipt>(|email| email.has_to("taylor@example.com"));

    Ok(())
}
```

<!-- `app.listener` returns any error produced by the listener. For a queued listener, `app.listener` pushes its job onto the queue; because tests use the `sync` queue connection even when a listener specifies a custom `connection`, the job executes before `app.listener` returns. -->
`app.listener`는 리스너가 생성한 오류를 반환합니다. 큐 리스너의 경우 `app.listener`는 잡을 큐에 넣습니다. 테스트는 리스너가 사용자 정의 `connection`을 지정해도 `sync` 큐 연결을 사용하므로 `app.listener`가 반환되기 전에 잡이 실행됩니다.

<a name="testing-queued-listeners"></a>
<!-- ### Testing queued listeners -->
### Testing queued listeners

<!-- A queued listener pushes a `Queued<L>` job that dereferences to the event. To verify that dispatching an event queued the listener, use the [queue fake](queues.md#faking-the-queue): -->
큐 리스너는 이벤트로 역참조되는 `Queued<L>` 잡을 넣습니다. 이벤트를 디스패치했을 때 리스너가 큐에 들어가는지 검증하려면 [queue fake](queues.md#faking-the-queue)를 사용하세요.

```rust
use laravel::event::Queued;
use laravel::model::create;
use laravel::queue;
use laravel::testing::prelude::*;
use serde_json::json;

use app::listeners::send_receipt;
use app::models::User;

#[laravel::test]
async fn placing_an_order_queues_the_receipt(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor",
        email: "taylor@example.com",
        password: "password",
    })
    .await?;

    let queue = queue::fake();

    app.post("/orders")
        .acting_as(&user)
        .json(json!({ "total": 2500 }))
        .await
        .assert_created();

    queue.assert_pushed_where::<Queued<send_receipt>>(|job| {
        job.email == "taylor@example.com" && job.queue() == "emails"
    });

    Ok(())
}
```

<!-- Because `event::fake()` prevents listeners from running at all, nothing reaches the queue when both are active. Use `queue::fake()` on its own when testing queued listeners. -->
`event::fake()`은 리스너가 전혀 실행되지 않도록 하므로, 둘 다 활성화되어 있으면 큐에 아무것도 전달되지 않습니다. 큐에 등록되는 리스너를 테스트할 때는 `queue::fake()`만 사용하세요.

<!-- To test how a single job attempt behaves (for instance, a release or failure), run the queued listener job directly with [`app.job`](queues.md#testing-a-job): -->
단일 작업 시도가 어떻게 동작하는지(예: 반환 또는 실패) 테스트하려면 [`app.job`](queues.md#testing-a-job)으로 큐에 등록된 리스너 작업을 직접 실행하세요:

```rust
app.job(Queued::<send_receipt>::new(OrderPlaced {
    order_id: 42,
    email: "taylor@example.com".into(),
    total: 2500,
}))
.await
.assert_succeeded();
```
