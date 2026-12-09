# Events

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
## Introduction

One action in your application often sets off several others. When a customer places an order, they should get a receipt, the audit log should record the order, and the warehouse should hear about it. If the order code did each of those itself, it would grow with every step you add. Instead, it can dispatch one `OrderPlaced` event, and a listener for each step reacts to it. The order code doesn't know the listeners exist, so adding a step means adding a listener.

An event is a plain Rust struct, and a listener is an async function marked `#[listener]`. Laravel finds your listeners when your application boots, so there's nothing to register. Your models dispatch events of their own when you create, update, or delete them, as [Model events](models.md#events) describes, and [Broadcasting](broadcasting.md) sends events to the browser.

<a name="defining-events"></a>
## Defining events

An event is a struct that derives `Event`. The skeleton keeps its events in `src/events/`:

```rust
use laravel::event::Event;

#[derive(Event)]
pub struct OrderPlaced {
    pub order_id: i64,
    pub email: String,
    pub total: i64,
}
```

An event holds owned values, such as a `String` rather than a `&str`, so copy what listeners need out of the request instead of borrowing it.

<a name="defining-listeners"></a>
## Defining listeners

A listener is an async function marked `#[listener]`. Its first argument is an `Event<T>`, which dereferences to your event, and it returns `()` or `laravel::Result<()>`. The skeleton keeps its listeners in `src/listeners/`. This one emails a receipt, where `OrderReceipt` is a [mailable](mail.md#writing-mailables):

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

Like a handler, a listener may take [services](container.md) as `Inject<T>` and [config sections](configuration.md#your-own-config-sections) as `Section<T>`, in any order after the event.

<a name="discovering-tagged-listeners"></a>
### Discovering tagged listeners

Laravel discovers `#[listener]` functions in your application's library, the `app` crate. Put them in any module, as long as `src/lib.rs` declares it, so that it's compiled. The skeleton declares `pub mod listeners` and makes its listeners `pub`, so your tests can name them.

A package opts in to discovery from its service provider's `register` method:

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.events().discover(env!("CARGO_CRATE_NAME"));
}
```

An application whose library isn't named `app` calls `events.discover(env!("CARGO_CRATE_NAME"))` from `with_events` in `src/app.rs` instead.

<a name="registering-listeners"></a>
### Registering listeners

To register a listener without the attribute, such as a closure or a function from another crate, call `listen` from `with_events` in `src/app.rs`. Laravel infers the event type from the listener's first argument:

```rust
use laravel::event::Event;

Application::configure()
    .with_events(|events, _config| {
        events.listen(async |event: Event<OrderPlaced>| {
            tracing::info!(order_id = event.order_id, "Order placed");
        });
    })
```

A package registers its listeners from its service provider's `register` method, with `app.events().listen(..)`.

> [!WARNING]
> Don't also pass a `#[listener]` function to `listen`, or it runs twice.

<a name="dispatching-events"></a>
## Dispatching events

To dispatch an event, call `dispatch` on it. Say your application has an `Order` [model](models.md). This function places an order and tells the rest of your application about it:

```rust
use laravel::model::create;

use crate::events::OrderPlaced;

pub async fn place_order(user: &User, total: i64) -> laravel::Result<Order> {
    let order = create!(Order { user_id: user.id, total }).await?;

    OrderPlaced { order_id: order.id, email: user.email.clone(), total }.dispatch().await?;

    Ok(order)
}
```

`dispatch` runs the event's listeners one after another and returns once they've all finished.

<a name="failures-and-cancellation"></a>
### Failures

When a listener returns an error, the event's remaining listeners don't run, and `dispatch` returns that error. A handler that returns it with `?` responds with an [error](errors.md), as for any other error. To keep a failing listener from failing the request, report its error in `place_order` instead of returning it:

```rust
let event = OrderPlaced { order_id: order.id, email: user.email.clone(), total };

if let Err(error) = event.dispatch().await {
    laravel::report(error);
}
```

Inside a [database transaction](#database-transactions), the listeners run after the commit, so their errors come back from `db::transaction` instead.

<a name="background-dispatch"></a>
### Background dispatch

When a request shouldn't wait for its listeners, call `dispatch_background` instead. It starts the listeners in a background task of the same process and returns straight away, so there's no `.await`:

```rust
OrderPlaced { order_id: order.id, email: user.email.clone(), total }.dispatch_background()?;
```

Because no caller is waiting for the listeners, Laravel [reports](errors.md) their errors. Inside a [database transaction](#database-transactions), the task starts once the transaction commits, and a rollback discards the event. When the server shuts down, it waits for background events until its shutdown deadline.

> [!WARNING]
> A background event isn't stored anywhere and isn't retried, so a crash or deploy can lose it. For work that must happen, use a [queued listener](#queued-listeners).

<a name="queued-listeners"></a>
## Queued listeners

When a listener does slow work, such as sending an email or calling another service, run it on the [queue](queues.md) with `#[listener(queued)]`. The queue stores the event until a worker runs the listener, so the event must also derive `Queueable`:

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

Dispatching the event now pushes a job that holds the event, and a [queue worker](queues.md#running-the-worker) runs the listener. The event's other listeners run in the dispatch as usual. Inside a database transaction, the job waits for the transaction to commit, as every [queued job](queues.md#database-transactions) does.

A queued listener runs like a [job](queues.md#inside-a-job). After the event, it may take `Inject<T>` services, `Section<T>` config sections, and an `&Attempt`, which lets the listener release, delete, or fail its job.

As in a job, the event's fields may hold [models](queues.md#models-in-jobs), which the worker reads again before the listener runs.

<a name="queue-options"></a>
### Queue options

`#[listener(queued, ..)]` takes the [options of `#[job]`](queues.md#job-options), such as `queue`, `tries`, `backoff`, and `timeout`, plus the `connection` to push to and a `delay` before a worker may run it:

```rust
#[listener(queued, connection = "redis", queue = "emails", delay = 10.minutes(), tries = 3, backoff = 1.minutes())]
pub async fn send_receipt(event: Event<OrderPlaced>) -> laravel::Result<()> {
    // Email the receipt...
    todo!()
}
```

The queue stores the job under the listener's path, such as `app::listeners::send_receipt`. Before you move or rename a listener whose jobs may be waiting in a queue, give it the old path as its `name`, such as `name = "app::listeners::send_receipt"`.

<a name="listener-structs"></a>
### Listener structs

When a queued listener needs more than a `handle` function, put `#[listener(queued)]` on the impl of a struct. The impl has an async `handle` function, and may add any of these functions. None of them take `self`:

| Function | Takes | Purpose |
| --- | --- | --- |
| `handle` | `Event<T>`, then services, config sections, and an `&Attempt` | Handles the event on the worker |
| `failed` | `Event<T>`, then an `&laravel::Error`, services, config sections, and an `&Attempt` | Cleans up once the job [fails for good](queues.md#handling-failures) |
| `should_queue` | `&T` | Returns `false` to skip the listener for this event |
| `middleware` | `&T` | Returns the [job middleware](queues.md#job-middleware) the job runs inside |
| `debounce_id` | `&T` | Tells [debounced](#debouncing-listeners) jobs apart |

Say your application has a `GiftCard` model. This listener gives a gift card for each order of $50 or more, where `total` is in cents, and logs a warning if it gives up:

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

`should_queue` runs before Laravel pushes the job, so a skipped listener never reaches the queue.

<a name="debouncing-listeners"></a>
### Debouncing listeners

When an event fires many times in a row, you may want to handle only the latest one. Say you email users when their profile changes. A user who saves the profile form five times in a minute should get one email, not five. Listen for the [`Updated<User>`](models.md#events) model event, and give the listener a `debounce_for` option and a `debounce_id` that says which events replace each other:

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

Each user now gets one email, a minute after their last update. Without `debounce_id`, every event of the type shares one key, so only the latest update of any user would send an email. A user who keeps saving would never get the email, so you may cap the wait with `max_wait`, as in `#[listener(queued, debounce_for = 1.minutes(), max_wait = 5.minutes())]`.

The queue tracks debounced jobs in your default [cache](cache.md) store, so when you run more than one server, use a store they all share, such as `database` or `redis`. [Debounced jobs](queues.md#debounced-jobs) describes debouncing in more detail.

<a name="database-transactions"></a>
## Database transactions

An event dispatched inside a [database transaction](database.md#transactions) waits for the transaction to commit. Its listeners run after the outermost transaction commits, and a rollback discards them. That way, a listener never emails a receipt for an order that rolled back, and it reads the committed rows. With no transaction in progress, `dispatch` runs the listeners straight away. [Jobs](queues.md#database-transactions) and [broadcasts](broadcasting.md#delivery-and-transactions) wait for the commit in the same way.

Say your application also has a `Payment` model. This version of `place_order` creates an order and its payment together, and announces the order only once both are saved:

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

Inside the transaction, `dispatch` returns `Ok` right away and holds the event until the commit. If a held listener fails, `db::transaction` returns its error as an `AfterCommitError`, and the data stays committed. Don't retry the transaction, because the order already exists. [Database](database.md#after-commit-work-from-business-logic) describes after-commit work in more detail.

<a name="running-listeners-in-the-transaction"></a>
### Running listeners in the transaction

Some listeners belong inside the transaction. A listener that reserves stock for the order should succeed or fail with the order. Mark such a listener with `#[listener(at_dispatch)]`, which runs it when you dispatch the event instead of after the commit:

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

`dispatch` runs this listener before it returns, so its writes commit or roll back with yours. Its error fails `dispatch`, and returning that error with `?` rolls the transaction back. The event's other listeners still wait for the commit. Keep these listeners fast, because the transaction holds its row locks while they run.

To run every listener of an event at dispatch, mark the event with `#[event(at_dispatch)]` instead. To register such a listener yourself, call `events.listen_at_dispatch(reserve_stock)` in `with_events`.

<a name="testing-events"></a>
## Testing events

When you test code that dispatches an event, you usually want to check that it dispatched the right event, and test the listeners on their own. To record events without running their listeners, call `event::fake()`, then make assertions on the handle it returns. This test places an order through your `/orders` route, whose handler calls `place_order`:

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

You may also use `assert_not_dispatched::<T>()`, `assert_not_dispatched_where`, and `assert_nothing_dispatched()`. To inspect events yourself, `events.dispatched::<OrderPlaced>()` returns them in dispatch order.

<a name="fake-lifetime-and-isolation"></a>
The fake records events while its handle is alive, and dropping the handle restores normal dispatch. Each test application has its own fake, so tests that run at the same time don't see each other's events.

<a name="faking-selected-events"></a>
### Faking selected events

To fake only some events, name their types before you exercise the application. Other events run their listeners as usual, and the fake doesn't record them:

```rust
let events = event::fake()
    .only::<OrderPlaced>()
    .only::<OrderCancelled>();
```

To fake every event except some, use `except`, as in `event::fake().except::<OrderShipped>()`.

<a name="testing-a-listener"></a>
### Testing a listener

To test one listener without the event's other listeners, pass the listener and an event to `app.listener`. The listener resolves its services as it would in a dispatch, so a [swapped](testing.md#swapping-services) fake takes the real service's place, and the [mail fake](mail.md#testing) records its email:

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

`app.listener` returns the listener's error. A queued listener pushes its job, as a dispatch would. Tests run jobs on the `sync` queue connection, even when the listener names its own `connection`, so the job runs before `app.listener` returns.

<a name="testing-queued-listeners"></a>
### Testing queued listeners

A queued listener pushes a `Queued<L>` job, which dereferences to the event. To check that dispatching the event queued the listener, use the [queue fake](queues.md#faking-the-queue):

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

An event fake records the event without running any listener, so nothing reaches the queue. Use the queue fake on its own when you test queued listeners.

To check how one attempt ends, such as a release, run the job with [`app.job`](queues.md#testing-a-job):

```rust
app.job(Queued::<send_receipt>::new(OrderPlaced { order_id: 42, email: "taylor@example.com".into(), total: 2500 }))
    .await
    .assert_succeeded();
```
