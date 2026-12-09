<!-- # Events -->
# Events

<!--
- [Introduction](#introduction)
- [Defining events](#defining-events)
- [Defining listeners](#defining-listeners)
    - [Discovering tagged listeners](#discovering-tagged-listeners)
    - [Registering listeners](#registering-listeners)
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
-->
- [Introduction](#introduction)
- [Defining events](#defining-events)
- [Defining listeners](#defining-listeners)
    - [Discovering tagged listeners](#discovering-tagged-listeners)
    - [Registering listeners](#registering-listeners)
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

<!-- One action in your application often sets off several others. When a customer places an order, they should get a receipt, the audit log should record the order, and the warehouse should hear about it. If the order code did each of those itself, it would grow with every step you add. Instead, it can dispatch one `OrderPlaced` event, and a listener for each step reacts to it. The order code doesn't know the listeners exist, so adding a step means adding a listener. -->
애플리케이션의 한 작업이 여러 다른 작업으로 이어지는 경우가 많습니다. 고객이 주문하면 고객에게 영수증을 보내고, 감사 로그에 주문을 기록하고, 창고에 주문 사실을 알려야 합니다. 주문 코드가 이 모든 일을 직접 처리한다면 단계를 추가할 때마다 코드가 늘어날 것입니다. 대신 `OrderPlaced` 이벤트 하나를 발행하면 각 단계의 리스너가 이에 반응할 수 있습니다. 주문 코드는 리스너의 존재를 모르므로, 단계를 추가하려면 리스너를 추가하면 됩니다.

<!-- An event is a plain Rust struct, and a listener is an async function marked `#[listener]`. Laravel finds your listeners when your application boots, so there's nothing to register. Your models dispatch events of their own when you create, update, or delete them, as [Model events](models.md#events) describes, and [Broadcasting](broadcasting.md) sends events to the browser. -->
이벤트는 일반 Rust 구조체이고, 리스너는 `#[listener]`로 표시된 비동기 함수입니다. Laravel은 애플리케이션이 시작될 때 리스너를 찾으므로 따로 등록할 것이 없습니다. [Model events](models.md#events)에서 설명하듯이 모델을 생성, 수정 또는 삭제하면 모델이 자체 이벤트를 발행하며, [Broadcasting](broadcasting.md)은 이벤트를 브라우저로 전송합니다.

<a name="defining-events"></a>
<!-- ## Defining events -->
## Defining events

<!-- An event is a struct that derives `Event`. The skeleton keeps its events in `src/events/`: -->
이벤트는 `Event`를 파생하는 구조체입니다. 스켈레톤은 이벤트를 `src/events/`에 보관합니다:

```rust
use laravel::event::Event;

#[derive(Event)]
pub struct OrderPlaced {
    pub order_id: i64,
    pub email: String,
    pub total: i64,
}
```

<!-- An event holds owned values, such as a `String` rather than a `&str`, so copy what listeners need out of the request instead of borrowing it. -->
이벤트는 `&str` 대신 `String`처럼 소유권을 가진 값을 담으므로, 리스너에 필요한 데이터를 요청에서 빌리는 대신 복사하세요.

<a name="defining-listeners"></a>
<!-- ## Defining listeners -->
## Defining listeners

<!-- A listener is an async function marked `#[listener]`. Its first argument is an `Event<T>`, which dereferences to your event, and it returns `()` or `laravel::Result<()>`. The skeleton keeps its listeners in `src/listeners/`. This one emails a receipt, where `OrderReceipt` is a [mailable](mail.md#writing-mailables): -->
리스너는 `#[listener]`로 표시된 비동기 함수입니다. 첫 번째 인수는 역참조하면 이벤트가 되는 `Event<T>`이며, `()` 또는 `laravel::Result<()>`를 반환합니다. 스켈레톤은 리스너를 `src/listeners/`에 보관합니다. 다음 리스너는 영수증을 이메일로 보내며, 여기서 `OrderReceipt`는 [mailable](mail.md#writing-mailables)입니다:

```rust
use laravel::event::{Event, listener};
use laravel::mail;

use crate::events::OrderPlaced;
use crate::mail::OrderReceipt;

#[listener]
pub async fn send_receipt(event: Event<OrderPlaced>) -> laravel::Result<()> {
    mail::to(&event.email).send(OrderReceipt { order_id: event.order_id }).await?;

    Ok(())
}
```

<!-- Like a handler, a listener may take [services](container.md) as `Inject<T>` and [config sections](configuration.md#your-own-config-sections) as `Section<T>`, in any order after the event. -->
핸들러와 마찬가지로 리스너는 이벤트 뒤에 순서와 관계없이 [services](container.md)를 `Inject<T>`로, [config sections](configuration.md#your-own-config-sections)를 `Section<T>`로 받을 수 있습니다.

<a name="discovering-tagged-listeners"></a>
<!-- ### Discovering tagged listeners -->
### Discovering tagged listeners

<!-- Laravel discovers `#[listener]` functions in your application's library, the `app` crate. Put them in any module, as long as `src/lib.rs` declares it, so that it's compiled. The skeleton declares `pub mod listeners` and makes its listeners `pub`, so your tests can name them. -->
Laravel은 애플리케이션의 라이브러리인 `app` 크레이트에서 `#[listener]` 함수를 찾습니다. 컴파일될 수 있도록 `src/lib.rs`에서 선언하기만 하면 어떤 모듈에 넣어도 됩니다. 스켈레톤은 `pub mod listeners`를 선언하고 리스너를 `pub`로 만들어 테스트에서 이름으로 참조할 수 있게 합니다.

<!-- A package opts in to discovery from its service provider's `register` method: -->
패키지는 서비스 프로바이더의 `register` 메서드에서 자동 탐색을 활성화합니다:

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.events().discover(env!("CARGO_CRATE_NAME"));
}
```

<!-- An application whose library isn't named `app` calls `events.discover(env!("CARGO_CRATE_NAME"))` from `with_events` in `src/app.rs` instead. -->
라이브러리 이름이 `app`가 아닌 애플리케이션은 대신 `src/app.rs`의 `with_events`에서 `events.discover(env!("CARGO_CRATE_NAME"))`를 호출합니다.

<a name="registering-listeners"></a>
<!-- ### Registering listeners -->
### Registering listeners

<!-- To register a listener without the attribute, such as a closure or a function from another crate, call `listen` from `with_events` in `src/app.rs`. Laravel infers the event type from the listener's first argument: -->
클로저나 다른 크레이트의 함수처럼 속성이 없는 리스너를 등록하려면 `src/app.rs`의 `with_events`에서 `listen`를 호출하세요. Laravel은 리스너의 첫 번째 인수에서 이벤트 타입을 추론합니다:

```rust
use laravel::event::Event;

Application::configure()
    .with_events(|events, _config| {
        events.listen(async |event: Event<OrderPlaced>| {
            tracing::info!(order_id = event.order_id, "Order placed");
        });
    })
```

<!-- A package registers its listeners from its service provider's `register` method, with `app.events().listen(..)`. -->
패키지는 서비스 프로바이더의 `register` 메서드에서 `app.events().listen(..)`를 사용해 리스너를 등록합니다.

<!--
> [!WARNING]
> Don't also pass a `#[listener]` function to `listen`, or it runs twice.
-->
> [!WARNING]
> `#[listener]` 함수를 `listen`에도 전달하지 마세요. 그러면 두 번 실행됩니다.

<a name="dispatching-events"></a>
<!-- ## Dispatching events -->
## Dispatching events

<!-- To dispatch an event, call `dispatch` on it. Say your application has an `Order` [model](models.md). This function places an order and tells the rest of your application about it: -->
이벤트를 디스패치하려면 해당 이벤트에서 `dispatch`를 호출하세요. 애플리케이션에 `Order` [model](models.md)가 있다고 가정해 보겠습니다. 이 함수는 주문을 생성하고 애플리케이션의 나머지 부분에 이를 알립니다:

```rust
use laravel::model::create;

use crate::events::OrderPlaced;

pub async fn place_order(user: &User, total: i64) -> laravel::Result<Order> {
    let order = create!(Order { user_id: user.id, total }).await?;

    OrderPlaced { order_id: order.id, email: user.email.clone(), total }.dispatch().await?;

    Ok(order)
}
```

<!-- `dispatch` runs the event's listeners one after another and returns once they've all finished. -->
`dispatch`는 이벤트의 리스너를 차례로 실행하고 모두 완료되면 반환합니다.

<a name="failures-and-cancellation"></a>
<!-- ### Failures -->
### Failures

<!-- When a listener returns an error, the event's remaining listeners don't run, and `dispatch` returns that error. A handler that returns it with `?` responds with an [error](errors.md), as for any other error. To keep a failing listener from failing the request, report its error in `place_order` instead of returning it: -->
리스너가 오류를 반환하면 이벤트의 나머지 리스너는 실행되지 않으며, `dispatch`는 해당 오류를 반환합니다. `?`로 이 오류를 반환하는 핸들러는 다른 오류와 마찬가지로 [error](errors.md)로 응답합니다. 리스너의 실패로 요청이 실패하지 않도록 하려면 오류를 반환하는 대신 `place_order`에서 보고하세요:

```rust
let event = OrderPlaced { order_id: order.id, email: user.email.clone(), total };

if let Err(error) = event.dispatch().await {
    laravel::report(error);
}
```

<!-- Inside a [database transaction](#database-transactions), the listeners run after the commit, so their errors come back from `db::transaction` instead. -->
[database transaction](#database-transactions) 내에서는 커밋 후에 리스너가 실행되므로, 리스너의 오류는 대신 `db::transaction`에서 반환됩니다.

<a name="background-dispatch"></a>
<!-- ### Background dispatch -->
### Background dispatch

<!-- When a request shouldn't wait for its listeners, call `dispatch_background` instead. It starts the listeners in a background task of the same process and returns straight away, so there's no `.await`: -->
요청이 리스너를 기다리지 않아야 한다면 대신 `dispatch_background`를 호출하세요. 같은 프로세스의 백그라운드 작업에서 리스너를 시작하고 즉시 반환하므로 `.await`가 없습니다:

```rust
OrderPlaced { order_id: order.id, email: user.email.clone(), total }.dispatch_background()?;
```

<!-- Because no caller is waiting for the listeners, Laravel [reports](errors.md) their errors. Inside a [database transaction](#database-transactions), the task starts once the transaction commits, and a rollback discards the event. When the server shuts down, it waits for background events until its shutdown deadline. -->
리스너를 기다리는 호출자가 없으므로 Laravel은 리스너의 오류를 [reports](errors.md)합니다. [database transaction](#database-transactions) 내에서는 트랜잭션이 커밋되면 작업이 시작되고, 롤백되면 이벤트가 폐기됩니다. 서버가 종료될 때는 종료 기한까지 백그라운드 이벤트를 기다립니다.

<!--
> [!WARNING]
> A background event isn't stored anywhere and isn't retried, so a crash or deploy can lose it. For work that must happen, use a [queued listener](#queued-listeners).
-->
> [!WARNING]
> 백그라운드 이벤트는 어디에도 저장되지 않고 재시도되지 않으므로, 충돌이나 배포로 인해 유실될 수 있습니다. 반드시 수행되어야 하는 작업에는 [queued listener](#queued-listeners)를 사용하세요.

<a name="queued-listeners"></a>
<!-- ## Queued listeners -->
## Queued listeners

<!-- When a listener does slow work, such as sending an email or calling another service, run it on the [queue](queues.md) with `#[listener(queued)]`. The queue stores the event until a worker runs the listener, so the event must also derive `Queueable`: -->
리스너가 이메일 전송이나 다른 서비스 호출처럼 느린 작업을 수행한다면, `#[listener(queued)]`를 사용하여 [queue](queues.md)에서 실행하세요. 큐는 워커가 리스너를 실행할 때까지 이벤트를 저장하므로, 이벤트도 `Queueable`를 derive해야 합니다:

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
    mail::to(&event.email).send(OrderReceipt { order_id: event.order_id }).await?;

    Ok(())
}
```

<!-- Dispatching the event now pushes a job that holds the event, and a [queue worker](queues.md#running-the-worker) runs the listener. The event's other listeners run in the dispatch as usual. Inside a database transaction, the job waits for the transaction to commit, as every [queued job](queues.md#database-transactions) does. -->
이제 이벤트를 디스패치하면 해당 이벤트를 담은 작업이 큐에 추가되고, [queue worker](queues.md#running-the-worker)가 리스너를 실행합니다. 이벤트의 다른 리스너는 평소처럼 디스패치 중에 실행됩니다. 데이터베이스 트랜잭션 내에서는 모든 [queued job](queues.md#database-transactions)와 마찬가지로 작업이 트랜잭션의 커밋을 기다립니다.

<!-- A queued listener runs like a [job](queues.md#inside-a-job). After the event, it may take `Inject<T>` services, `Section<T>` config sections, and an `&Attempt`, which lets the listener release, delete, or fail its job. -->
큐에 등록된 리스너는 [job](queues.md#inside-a-job)처럼 실행됩니다. 이벤트 다음에 `Inject<T>` 서비스, `Section<T>` 설정 섹션, 그리고 리스너가 자신의 작업을 해제하거나 삭제하거나 실패 처리할 수 있게 해 주는 `&Attempt`를 받을 수 있습니다.

<!-- As in a job, the event's fields may hold [models](queues.md#models-in-jobs), which the worker reads again before the listener runs. -->
작업에서와 마찬가지로 이벤트의 필드에는 [models](queues.md#models-in-jobs)이 포함될 수 있으며, 워커는 리스너가 실행되기 전에 이를 다시 읽습니다.

<a name="queue-options"></a>
<!-- ### Queue options -->
### Queue options

<!-- `#[listener(queued, ..)]` takes the [options of `#[job]`](queues.md#job-options), such as `queue`, `tries`, `backoff`, and `timeout`, plus the `connection` to push to and a `delay` before a worker may run it: -->
`#[listener(queued, ..)]`은 `queue`, `tries`, `backoff`, `timeout` 등의 [options of `#[job]`](queues.md#job-options)과 함께 작업을 넣을 `connection` 및 워커가 작업을 실행할 수 있을 때까지의 `delay`를 받습니다:

```rust
#[listener(queued, connection = "redis", queue = "emails", delay = 10.minutes(), tries = 3, backoff = 1.minutes())]
pub async fn send_receipt(event: Event<OrderPlaced>) -> laravel::Result<()> {
    // Email the receipt...
    todo!()
}
```

<!-- The queue stores the job under the listener's path, such as `app::listeners::send_receipt`. Before you move or rename a listener whose jobs may be waiting in a queue, give it the old path as its `name`, such as `name = "app::listeners::send_receipt"`. -->
큐는 `app::listeners::send_receipt`과 같은 리스너의 경로로 작업을 저장합니다. 작업이 큐에서 대기 중일 수 있는 리스너를 이동하거나 이름을 바꾸기 전에, `name = "app::listeners::send_receipt"`와 같이 이전 경로를 해당 리스너의 `name`로 지정하세요.

<a name="listener-structs"></a>
<!-- ### Listener structs -->
### Listener structs

<!-- When a queued listener needs more than a `handle` function, put `#[listener(queued)]` on the impl of a struct. The impl has an async `handle` function, and may add any of these functions. None of them take `self`: -->
큐에 등록되는 리스너에 `handle` 함수 이상의 기능이 필요하면 구조체의 impl에 `#[listener(queued)]`을 지정하세요. 이 impl에는 비동기 `handle` 함수가 있으며, 다음 함수 중 어느 것이든 추가할 수 있습니다. 이 함수들은 모두 `self`를 받지 않습니다:

<!--
| Function | Takes | Purpose |
| --- | --- | --- |
| `handle` | `Event<T>`, then services, config sections, and an `&Attempt` | Handles the event on the worker |
| `failed` | `Event<T>`, then an `&laravel::Error`, services, config sections, and an `&Attempt` | Cleans up once the job [fails for good](queues.md#handling-failures) |
| `should_queue` | `&T` | Returns `false` to skip the listener for this event |
| `middleware` | `&T` | Returns the [job middleware](queues.md#job-middleware) the job runs inside |
| `debounce_id` | `&T` | Tells [debounced](#debouncing-listeners) jobs apart |
-->
| 함수 | 인자 | 용도 |
| --- | --- | --- |
| `handle` | `Event<T>`, 이어서 서비스, 설정 섹션, `&Attempt` | 워커에서 이벤트를 처리합니다 |
| `failed` | `Event<T>`, 그다음 `&laravel::Error`, 서비스, 설정 섹션, `&Attempt` | 작업이 [fails for good](queues.md#handling-failures)하면 정리 수행 |
| `should_queue` | `&T` | `false`를 반환하여 이 이벤트에 대한 리스너 실행을 건너뜁니다 |
| `middleware` | `&T` | 작업이 실행되는 [job middleware](queues.md#job-middleware)을 반환 |
| `debounce_id` | `&T` | [debounced](#debouncing-listeners) 작업을 구분합니다 |

<!-- Say your application has a `GiftCard` model. This listener gives a gift card for each order of $50 or more, where `total` is in cents, and logs a warning if it gives up: -->
애플리케이션에 `GiftCard` 모델이 있다고 가정해 보겠습니다. 이 리스너는 $50 이상인 주문마다 기프트 카드를 지급하며, `total`의 단위는 센트입니다. 지급을 포기하면 경고를 기록합니다:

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
        create!(GiftCard { order_id: event.order_id, amount: 500 }).await?;

        Ok(())
    }

    async fn failed(event: Event<OrderPlaced>, error: &laravel::Error) {
        tracing::warn!(order_id = event.order_id, %error, "Couldn't reward a gift card");
    }
}
```

<!-- `should_queue` runs before Laravel pushes the job, so a skipped listener never reaches the queue. -->
`should_queue`는 Laravel이 작업을 큐에 넣기 전에 실행되므로, 건너뛴 리스너는 큐에 들어가지 않습니다.

<a name="debouncing-listeners"></a>
<!-- ### Debouncing listeners -->
### Debouncing listeners

<!-- When an event fires many times in a row, you may want to handle only the latest one. Say you email users when their profile changes. A user who saves the profile form five times in a minute should get one email, not five. Listen for the [`Updated<User>`](models.md#events) model event, and give the listener a `debounce_for` option and a `debounce_id` that says which events replace each other: -->
이벤트가 연달아 여러 번 발생하면 가장 최근 이벤트만 처리하고 싶을 수 있습니다. 사용자의 프로필이 변경될 때 이메일을 보낸다고 가정해 보겠습니다. 1분 안에 프로필 양식을 다섯 번 저장한 사용자는 이메일을 다섯 통이 아닌 한 통만 받아야 합니다. [`Updated<User>`](models.md#events) 모델 이벤트를 수신하고, 리스너에 `debounce_for` 옵션과 어떤 이벤트가 서로를 대체하는지 지정하는 `debounce_id`를 추가하세요:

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
        mail::to(&event.model.email).send(ProfileUpdated { user: event.model.clone() }).await?;

        Ok(())
    }
}
```

<!-- Each user now gets one email, a minute after their last update. Without `debounce_id`, every event of the type shares one key, so only the latest update of any user would send an email. A user who keeps saving would never get the email, so you may cap the wait with `max_wait`, as in `#[listener(queued, debounce_for = 1.minutes(), max_wait = 5.minutes())]`. -->
이제 각 사용자는 마지막 업데이트로부터 1분 후에 이메일 한 통을 받습니다. `debounce_id`가 없으면 해당 타입의 모든 이벤트가 하나의 키를 공유하므로, 모든 사용자의 업데이트 중 가장 최근 업데이트에 대해서만 이메일이 전송됩니다. 계속 저장하는 사용자는 이메일을 받지 못하므로, `#[listener(queued, debounce_for = 1.minutes(), max_wait = 5.minutes())]`처럼 `max_wait`로 최대 대기 시간을 제한할 수 있습니다.

<!-- The queue tracks debounced jobs in your default [cache](cache.md) store, so when you run more than one server, use a store they all share, such as `database` or `redis`. [Debounced jobs](queues.md#debounced-jobs) describes debouncing in more detail. -->
큐는 기본 [cache](cache.md) 저장소에서 디바운싱된 작업을 추적하므로, 서버를 두 대 이상 실행할 때는 `database` 또는 `redis`처럼 모든 서버가 공유하는 저장소를 사용하세요. [Debounced jobs](queues.md#debounced-jobs)에서 디바운싱을 더 자세히 설명합니다.

<a name="database-transactions"></a>
<!-- ## Database transactions -->
## Database transactions

<!-- An event dispatched inside a [database transaction](database.md#transactions) waits for the transaction to commit. Its listeners run after the outermost transaction commits, and a rollback discards them. That way, a listener never emails a receipt for an order that rolled back, and it reads the committed rows. With no transaction in progress, `dispatch` runs the listeners straight away. [Jobs](queues.md#database-transactions) and [broadcasts](broadcasting.md#delivery-and-transactions) wait for the commit in the same way. -->
[database transaction](database.md#transactions) 안에서 디스패치된 이벤트는 트랜잭션이 커밋될 때까지 기다립니다. 해당 이벤트의 리스너는 가장 바깥쪽 트랜잭션이 커밋된 후에 실행되며, 롤백되면 폐기됩니다. 따라서 리스너는 롤백된 주문의 영수증을 이메일로 보내지 않으며, 커밋된 행을 읽습니다. 진행 중인 트랜잭션이 없으면 `dispatch`는 리스너를 즉시 실행합니다. [Jobs](queues.md#database-transactions) 및 [broadcasts](broadcasting.md#delivery-and-transactions)도 같은 방식으로 커밋을 기다립니다.

<!-- Say your application also has a `Payment` model. This version of `place_order` creates an order and its payment together, and announces the order only once both are saved: -->
애플리케이션에 `Payment` 모델도 있다고 가정해 보겠습니다. 이 버전의 `place_order`는 주문과 해당 결제를 함께 생성하고, 둘 다 저장된 후에만 주문을 알립니다:

```rust
use laravel::db;
use laravel::model::create;

use crate::events::OrderPlaced;

pub async fn place_order(user: &User, total: i64) -> laravel::Result<Order> {
    let order = db::transaction(async |_| {
        let order = create!(Order { user_id: user.id, total }).await?;
        create!(Payment { order_id: order.id, amount: total }).await?;

        OrderPlaced { order_id: order.id, email: user.email.clone(), total }.dispatch().await?;

        Ok(order)
    })
    .await?;

    Ok(order)
}
```

<!-- Inside the transaction, `dispatch` returns `Ok` right away and holds the event until the commit. If a held listener fails, `db::transaction` returns its error as an `AfterCommitError`, and the data stays committed. Don't retry the transaction, because the order already exists. [Database](database.md#after-commit-work-from-business-logic) describes after-commit work in more detail. -->
트랜잭션 안에서 `dispatch`는 `Ok`를 즉시 반환하고 커밋될 때까지 이벤트를 보류합니다. 보류된 리스너가 실패하면 `db::transaction`는 해당 오류를 `AfterCommitError`로 반환하며, 데이터는 커밋된 상태로 유지됩니다. 주문이 이미 존재하므로 트랜잭션을 재시도하지 마세요. [Database](database.md#after-commit-work-from-business-logic)에서 커밋 후 작업을 더 자세히 설명합니다.

<a name="running-listeners-in-the-transaction"></a>
<!-- ### Running listeners in the transaction -->
### Running listeners in the transaction

<!-- Some listeners belong inside the transaction. A listener that reserves stock for the order should succeed or fail with the order. Mark such a listener with `#[listener(at_dispatch)]`, which runs it when you dispatch the event instead of after the commit: -->
일부 리스너는 트랜잭션 안에서 실행되어야 합니다. 주문에 필요한 재고를 예약하는 리스너는 주문과 함께 성공하거나 실패해야 합니다. 이러한 리스너에 `#[listener(at_dispatch)]`를 지정하면 커밋 이후가 아니라 이벤트를 디스패치할 때 실행됩니다:

```rust
use laravel::event::{Event, listener};
use laravel::model::create;

use crate::models::Reservation;

#[listener(at_dispatch)]
pub async fn reserve_stock(event: Event<OrderPlaced>) -> laravel::Result<()> {
    create!(Reservation { order_id: event.order_id }).await?;

    Ok(())
}
```

<!-- `dispatch` runs this listener before it returns, so its writes commit or roll back with yours. Its error fails `dispatch`, and returning that error with `?` rolls the transaction back. The event's other listeners still wait for the commit. Keep these listeners fast, because the transaction holds its row locks while they run. -->
`dispatch`는 반환하기 전에 이 리스너를 실행하므로, 리스너의 쓰기 작업도 호출 측의 쓰기 작업과 함께 커밋되거나 롤백됩니다. 리스너에서 오류가 발생하면 `dispatch`가 실패하며, `?`로 해당 오류를 반환하면 트랜잭션이 롤백됩니다. 이벤트의 다른 리스너는 여전히 커밋을 기다립니다. 이 리스너들이 실행되는 동안 트랜잭션이 행 잠금을 유지하므로 빠르게 실행되도록 하세요.

<!-- To run every listener of an event at dispatch, mark the event with `#[event(at_dispatch)]` instead. To register such a listener yourself, call `events.listen_at_dispatch(reserve_stock)` in `with_events`. -->
이벤트의 모든 리스너를 디스패치 시점에 실행하려면 대신 이벤트에 `#[event(at_dispatch)]`를 지정하세요. 이러한 리스너를 직접 등록하려면 `with_events`에서 `events.listen_at_dispatch(reserve_stock)`를 호출하세요.

<a name="testing-events"></a>
<!-- ## Testing events -->
## Testing events

<!-- When you test code that dispatches an event, you usually want to check that it dispatched the right event, and test the listeners on their own. To record events without running their listeners, call `event::fake()`, then make assertions on the handle it returns. This test places an order through your `/orders` route, whose handler calls `place_order`: -->
이벤트를 디스패치하는 코드를 테스트할 때는 일반적으로 올바른 이벤트를 디스패치했는지 확인하고, 리스너는 별도로 테스트하려고 합니다. 리스너를 실행하지 않고 이벤트를 기록하려면 `event::fake()`를 호출한 다음, 반환된 핸들로 검증하세요. 이 테스트는 `/orders` 라우트를 통해 주문을 생성하며, 해당 라우트의 핸들러는 `place_order`를 호출합니다:

```rust
use laravel::event;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn placing_an_order_dispatches_an_event(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@example.com", password: "password" }).await?;
    let events = event::fake();

    app.post("/orders")
        .acting_as(&user)
        .json(json!({ "total": 2500 }))
        .await
        .assert_created();

    events.assert_dispatched::<OrderPlaced>();
    events.assert_dispatched_where::<OrderPlaced>(|event| event.email == "taylor@example.com" && event.total == 2500);
    events.assert_dispatched_times::<OrderPlaced>(1);

    Ok(())
}
```

<!-- You may also use `assert_not_dispatched::<T>()`, `assert_not_dispatched_where`, and `assert_nothing_dispatched()`. To inspect events yourself, `events.dispatched::<OrderPlaced>()` returns them in dispatch order. -->
`assert_not_dispatched::<T>()`, `assert_not_dispatched_where`, `assert_nothing_dispatched()`도 사용할 수 있습니다. 이벤트를 직접 살펴볼 수 있도록 `events.dispatched::<OrderPlaced>()`는 이벤트를 디스패치된 순서대로 반환합니다.

<a name="fake-lifetime-and-isolation"></a>
<!-- The fake records events while its handle is alive, and dropping the handle restores normal dispatch. Each test application has its own fake, so tests that run at the same time don't see each other's events. -->
페이크는 핸들이 살아 있는 동안 이벤트를 기록하며, 핸들이 드롭되면 정상적인 디스패치 동작이 복원됩니다. 각 테스트 애플리케이션에는 자체 페이크가 있으므로 동시에 실행되는 테스트에서 서로의 이벤트가 보이지 않습니다.

<a name="faking-selected-events"></a>
<!-- ### Faking selected events -->
### Faking selected events

<!-- To fake only some events, name their types before you exercise the application. Other events run their listeners as usual, and the fake doesn't record them: -->
일부 이벤트만 페이크로 처리하려면 애플리케이션을 실행하기 전에 해당 이벤트의 타입을 지정하세요. 다른 이벤트는 평소처럼 리스너를 실행하며, 페이크는 해당 이벤트를 기록하지 않습니다:

```rust
let events = event::fake()
    .only::<OrderPlaced>()
    .only::<OrderCancelled>();
```

<!-- To fake every event except some, use `except`, as in `event::fake().except::<OrderShipped>()`. -->
일부를 제외한 모든 이벤트를 페이크로 처리하려면 `event::fake().except::<OrderShipped>()`처럼 `except`를 사용하세요.

<a name="testing-a-listener"></a>
<!-- ### Testing a listener -->
### Testing a listener

<!-- To test one listener without the event's other listeners, pass the listener and an event to `app.listener`. The listener resolves its services as it would in a dispatch, so a [swapped](testing.md#swapping-services) fake takes the real service's place, and the [mail fake](mail.md#testing) records its email: -->
이벤트의 다른 리스너를 실행하지 않고 리스너 하나를 테스트하려면 리스너와 이벤트를 `app.listener`에 전달하세요. 리스너는 디스패치할 때와 같은 방식으로 서비스를 resolve하므로 [swapped](testing.md#swapping-services) 페이크가 실제 서비스를 대신하고, [mail fake](mail.md#testing)가 이메일을 기록합니다:

```rust
use laravel::mail;
use laravel::testing::prelude::*;

#[laravel::test]
async fn customers_get_a_receipt(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();

    app.listener(send_receipt, OrderPlaced { order_id: 42, email: "taylor@example.com".into(), total: 2500 }).await?;

    mail.assert_sent_where::<OrderReceipt>(|email| email.has_to("taylor@example.com"));

    Ok(())
}
```

<!-- `app.listener` returns the listener's error. A queued listener pushes its job, as a dispatch would. Tests run jobs on the `sync` queue connection, even when the listener names its own `connection`, so the job runs before `app.listener` returns. -->
`app.listener`는 리스너의 오류를 반환합니다. 큐에 추가되는 리스너는 디스패치할 때와 마찬가지로 작업을 푸시합니다. 테스트는 리스너가 자체 `connection`를 지정하더라도 `sync` 큐 연결에서 작업을 실행하므로, `app.listener`가 반환되기 전에 작업이 실행됩니다.

<a name="testing-queued-listeners"></a>
<!-- ### Testing queued listeners -->
### Testing queued listeners

<!-- A queued listener pushes a `Queued<L>` job, which dereferences to the event. To check that dispatching the event queued the listener, use the [queue fake](queues.md#faking-the-queue): -->
큐에 추가되는 리스너는 역참조하면 이벤트가 되는 `Queued<L>` 작업을 푸시합니다. 이벤트를 디스패치했을 때 리스너가 큐에 추가되었는지 확인하려면 [queue fake](queues.md#faking-the-queue)를 사용하세요:

```rust
use laravel::event::Queued;
use laravel::model::create;
use laravel::queue;
use laravel::testing::prelude::*;

#[laravel::test]
async fn placing_an_order_queues_the_receipt(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@example.com", password: "password" }).await?;
    let queue = queue::fake();

    app.post("/orders")
        .acting_as(&user)
        .json(json!({ "total": 2500 }))
        .await
        .assert_created();

    queue.assert_pushed_where::<Queued<send_receipt>>(|job| job.email == "taylor@example.com" && job.queue() == "emails");

    Ok(())
}
```

<!-- An event fake records the event without running any listener, so nothing reaches the queue. Use the queue fake on its own when you test queued listeners. -->
이벤트 페이크는 리스너를 실행하지 않고 이벤트를 기록하므로 큐에는 아무것도 전달되지 않습니다. 큐에 추가되는 리스너를 테스트할 때는 큐 페이크만 사용하세요.

<!-- To check how one attempt ends, such as a release, run the job with [`app.job`](queues.md#testing-a-job): -->
작업 해제와 같이 한 번의 시도가 어떻게 끝나는지 확인하려면 [`app.job`](queues.md#testing-a-job)로 작업을 실행하세요:

```rust
app.job(Queued::<send_receipt>::new(OrderPlaced { order_id: 42, email: "taylor@example.com".into(), total: 2500 }))
    .await
    .assert_succeeded();
```
