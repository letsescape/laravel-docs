# Events

- [Introduction](#introduction)
- [Defining events](#defining-events)
- [Defining listeners](#defining-listeners)
    - [Registering listeners](#registering-listeners)
    - [Listening for several events](#listening-for-several-events)
    - [Listeners from packages](#listeners-from-packages)
- [Dispatching events](#dispatching-events)
    - [Failures](#failures)
    - [Dispatching outside a request](#dispatching-outside-a-request)
    - [Dispatching in the background](#dispatching-in-the-background)
- [Database transactions](#database-transactions)
    - [Running listeners in the transaction](#running-listeners-in-the-transaction)
- [Queued listeners](#queued-listeners)
    - [Queue options](#queue-options)
    - [Skipping the queue](#skipping-the-queue)
- [Model events](#model-events)
- [Testing events](#testing-events)
    - [Faking selected events](#faking-selected-events)
    - [Testing a listener](#testing-a-listener)
    - [Testing queued listeners](#testing-queued-listeners)

<a name="introduction"></a>
## Introduction

One action in your application often sets off several others. When a customer places an order, they should get a receipt, the audit log should record the order, and the warehouse should hear about it. If the order code did each of those itself, it would grow with every step you add. Instead, it can dispatch one `OrderPlaced` event, and a listener for each step reacts to it. The order code doesn't know the listeners exist, so adding a step means adding a listener.

An event is a plain Go struct, and a listener is a function that takes one. Your application lists its listeners in `listeners.All`, and your code dispatches events with `event.Dispatch`. Your [models](models.md#events) dispatch events of their own when you create, update, or delete them.

<a name="defining-events"></a>
## Defining events

An event is a struct that holds what its listeners need to know. Keep your events in an `events` package:

```go
// events/order_placed.go
package events

type OrderPlaced struct {
	OrderID int64
	Email   string
	Total   int64
}
```

An event needs no methods and no tags. Copy the IDs and values that listeners need into the event, rather than a `*web.Request`, so that the listeners also work when a command or a test dispatches the event.

An event with a `BroadcastOn` method also reaches the browser when you dispatch it, before its listeners run. To learn more about sending events to the browser, check out the broadcasting guide's section on [dispatching broadcast events](broadcasting.md#dispatching-broadcast-events).

<a name="defining-listeners"></a>
## Defining listeners

A listener is a function that takes a context and an event, and returns an error. New applications keep their listeners in the `listeners` package. For example, this listener emails a receipt for each order, where `receipts.Send` stands for your own mail code:

```go
// listeners/send_receipt.go
package listeners

import (
	"context"

	"app/events"
	"app/receipts"
)

func SendReceipt(ctx context.Context, e events.OrderPlaced) error {
	return receipts.Send(ctx, e.Email, e.OrderID)
}
```

A listener reaches the rest of your application through its `ctx`, as a handler does through `r`. Queries and model writes with `ctx` run on your database, `config.From(ctx)` returns your configuration, and [`services.From(ctx)`](structure.md#the-services-directory) returns your own services, such as a payment provider's client. The listener receives the context that the event was dispatched with, so during a request, [`auth.User`](authentication.md#retrieving-the-logged-in-user) returns the user who dispatched it.

<a name="registering-listeners"></a>
### Registering listeners

A listener runs only after you register it. New applications list their listeners in `listeners.All`, which `bootstrap.Options` passes to the application as `Listeners`. Wrap each function in `laravel.Listen`, which finds the event's type from the function's last argument:

```go
// listeners/listeners.go
package listeners

import laravel "github.com/laravel/go-framework"

var All = []laravel.Listener{
	laravel.Listen(SendReceipt),
	laravel.Listen(RecordAuditEntry),
}
```

An event may have any number of listeners. They run one after another, in the order you list them.

<a name="listening-for-several-events"></a>
### Listening for several events

Sometimes one listener should react to several kinds of events, such as recording an audit entry for every change a user makes. When the event type of a listener is an interface, the listener receives every event that implements the interface. For example, if each of your auditable events has an `AuditEntry` method, one listener can record all of them:

```go
// listeners/record_audit_entry.go
package listeners

import (
	"context"

	"github.com/laravel/go-framework/db"
)

type Auditable interface {
	AuditEntry() string
}

func RecordAuditEntry(ctx context.Context, e Auditable) error {
	return db.Table("audit_entries").Insert(ctx, db.Values{"entry": e.AuditEntry()})
}
```

A listener of `any` receives every event the application dispatches.

<a name="listeners-from-packages"></a>
### Listeners from packages

A [package](packages.md) may react to your application's events too, such as greeting each new user with a quote. A package registers its listeners from its `Register` method with `app.Listeners`:

```go
func (p *Inspire) Register(app *laravel.Registrar) error {
	app.Listeners(laravel.Listen(p.QuoteOnSignUp))

	return nil
}
```

A package's listeners run before the application's own listeners of the same event.

<a name="dispatching-events"></a>
## Dispatching events

To dispatch an event, pass the event to `event.Dispatch` with the request. For example, say your application has an `Order` model with `ID`, `Email`, and `Total` fields. This handler places an order and tells the rest of your application about the order:

```go
// handlers/orders/orders.go
package orders

import (
	"github.com/laravel/go-framework/event"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/events"
	"app/models"
)

type PlaceOrder struct {
	Email string `json:"email"`
	Total int64  `json:"total"`
}

func Store(r *web.Request) *web.Response {
	var form PlaceOrder
	if err := r.Bind(&form); err != nil {
		return web.Fail(err)
	}

	order := models.Order{Email: form.Email, Total: form.Total}
	if err := model.Create(r, &order); err != nil {
		return web.Fail(err)
	}

	err := event.Dispatch(r, events.OrderPlaced{OrderID: order.ID, Email: order.Email, Total: order.Total})
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(order)
}
```

`Dispatch` runs the event's listeners one after another, and returns once they've all finished, so the visitor waits for the listeners. Each listener receives the context you pass, so the listener's queries stop when the visitor leaves, as the handler's queries do. For slow work, use a [queued listener](#queued-listeners).

<a name="failures"></a>
### Failures

When a listener returns an error, the event's remaining listeners don't run, and `Dispatch` returns that error. The handler above passes it to `web.Fail`, which responds with an [error](errors.md). The order is already saved, so to keep a failing listener from failing the request, report its error instead:

```go
placed := events.OrderPlaced{OrderID: order.ID, Email: order.Email, Total: order.Total}

if err := event.Dispatch(r, placed); err != nil {
	r.Report(err)
}

return web.Created(order)
```

<a name="dispatching-outside-a-request"></a>
### Dispatching outside a request

Events aren't only for handlers. A [command](console.md), a job, or code deeper in your application dispatches an event with the `ctx` it received in place of the request, and the event's listeners run as they do for a handler. For example, this command announces how many orders it imported:

```go
func (ImportOrders) Run(ctx context.Context, c *console.Console) error {
	count := 0

	// Import the orders, counting them...

	return event.Dispatch(ctx, events.OrdersImported{Count: count})
}
```

If you dispatch inside a transaction, the listeners wait for the commit, as [Database transactions](#database-transactions) describes.

<a name="dispatching-in-the-background"></a>
### Dispatching in the background

Every listener runs while something waits for it, unless the listener is a [queued listener](#queued-listeners). For a listener that's quick but shouldn't hold up the visitor, such as one that pings an analytics service, you may dispatch the event as [background work](context.md#background-work) instead. The handler then returns without waiting for the listeners:

```go
placed := events.OrderPlaced{OrderID: order.ID, Email: order.Email, Total: order.Total}

r.Background(func(ctx context.Context) error {
	return event.Dispatch(ctx, placed)
})
```

Because nobody waits for the listeners, Laravel reports their errors. The server waits for background work when it [shuts down](lifecycle.md#shutting-down), but nothing stores the event, so a crash loses it, and nothing retries a failed listener. For work that must happen, use a queued listener.

<a name="database-transactions"></a>
## Database transactions

An event about a write should only go out once the write is saved. A listener that emails a receipt for an order that then rolls back sends a receipt for an order that doesn't exist. To prevent this, dispatch the event with the `ctx` that `db.Transaction` passes to its function. The listeners then wait until the outermost [transaction](database.md#transactions) commits, and a rollback discards them, so they see only committed rows.

For example, say your application also has a `Payment` model. This function creates an order and its payment together, and announces the order only once both are saved:

```go
// orders/orders.go
package orders

import (
	"context"

	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/event"
	"github.com/laravel/go-framework/model"

	"app/events"
	"app/models"
)

func Place(ctx context.Context, email string, total int64) (models.Order, error) {
	order := models.Order{Email: email, Total: total}
	err := db.Transaction(ctx, func(ctx context.Context) error {
		if err := model.Create(ctx, &order); err != nil {
			return err
		}
		if err := model.Create(ctx, &models.Payment{OrderID: order.ID, Amount: total}); err != nil {
			return err
		}

		return event.Dispatch(ctx, events.OrderPlaced{OrderID: order.ID, Email: email, Total: total})
	})

	return order, err
}
```

Inside the transaction, `Dispatch` returns `nil` right away and holds the event until the commit. When a held listener fails, the order already exists, so `Transaction` [reports](errors.md#reporting-and-carrying-on) the listener's error and returns `nil`. A handler that calls `orders.Place` passes the function's error to `web.Fail`, as it would any other error:

```go
order, err := orders.Place(r, form.Email, form.Total)
if err != nil {
	return web.Fail(err)
}

return web.Created(order)
```

A dispatch with `r` inside the function, rather than its `ctx`, runs the listeners at once, before the commit, because `r` isn't in the transaction. To wait for the commit with work that isn't an event, use [`db.AfterCommit`](database.md#after-commit-work).

<a name="running-listeners-in-the-transaction"></a>
### Running listeners in the transaction

Some listeners belong inside the transaction. A listener that reserves stock for the order should succeed or fail with the order. Register such a listener with `laravel.ListenAtDispatch`. The listener then runs when you dispatch the event, instead of after the commit, and receives the dispatch's context, which is in the transaction:

```go
// listeners/reserve_stock.go
package listeners

import (
	"context"

	"github.com/laravel/go-framework/model"

	"app/events"
	"app/models"
)

func ReserveStock(ctx context.Context, e events.OrderPlaced) error {
	return model.Create(ctx, &models.Reservation{OrderID: e.OrderID})
}
```

```go
var All = []laravel.Listener{
	laravel.ListenAtDispatch(ReserveStock),
	laravel.Listen(SendReceipt),
}
```

Run the listener's queries with its `ctx`, so that its writes commit or roll back with the order. Its error fails `Dispatch`, and returning that error from the transaction rolls the transaction back. The event's other listeners still wait for the commit. Keep these listeners fast, because the transaction holds its row locks while they run. Outside a transaction, the listener runs when you dispatch the event, as a listener registered with `laravel.Listen` does.

Some events belong inside the transaction as a whole, such as a `StockReserved` event whose every listener writes rows that must roll back with the order. Rather than register each of its listeners with `ListenAtDispatch`, give the event an `AtDispatch` method that returns `true`:

```go
type StockReserved struct {
	OrderID int64
}

func (StockReserved) AtDispatch() bool {
	return true
}
```

Every listener of `StockReserved` then runs when you dispatch the event, inside the transaction, including the listeners registered with `laravel.Listen`. An [event fake](#testing-events) records the event at once too, so a test sees it even when the transaction rolls back.

<a name="queued-listeners"></a>
## Queued listeners

When a listener does slow work, such as sending an email or calling another service, run it on the [queue](queues.md) instead. A queued listener turns each event into a [job](queues.md#creating-jobs), which the queue stores until a worker runs it, so the visitor doesn't wait, and a failure retries.

A queued listener has two parts. The first is a job, whose fields hold what the work needs and whose `Handle` method does the work. The second is a function that builds the job from the event. For example, this queued listener emails a receipt, where `receipts.Send` stands for your own mail code:

```go
// listeners/send_receipt.go
package listeners

import (
	"context"

	"app/events"
	"app/receipts"
)

type SendReceipt struct {
	OrderID int64
	Email   string
}

func QueueReceipt(e events.OrderPlaced) SendReceipt {
	return SendReceipt{OrderID: e.OrderID, Email: e.Email}
}

func (j SendReceipt) Handle(ctx context.Context) error {
	return receipts.Send(ctx, j.Email, j.OrderID)
}
```

Register it with `laravel.ListenQueued`, which takes the function and finds the event's type from its argument:

```go
var All = []laravel.Listener{
	laravel.ListenQueued(QueueReceipt),
}
```

Dispatching `OrderPlaced` now pushes a `SendReceipt` job, and a [queue worker](queues.md#running-the-worker) runs it. The event's other listeners run in the dispatch as usual. You don't need to add the job to `jobs.All`, because Laravel adds the job of each queued listener to the queue's jobs.

The job is an ordinary job, so it may have everything a job has: [retries and timeouts](queues.md#job-options), a [`Failed` method](queues.md#handling-failures), [middleware](queues.md#job-middleware), and [debouncing](queues.md#debounced-jobs). The queue stores the job's fields as JSON, so copy the IDs and values that the work needs out of the event, as `QueueReceipt` does. When the event holds a model, put the model in a [model field](queues.md#models-in-jobs), and the worker reads the row again before `Handle` runs.

An event dispatched [in a transaction](#database-transactions) pushes the job once the transaction commits, and a rollback drops it, so a worker never emails a receipt for an order that doesn't exist. If the queue can't take the job, the push's error becomes the listener's error.

<a name="queue-options"></a>
### Queue options

A receipt email might belong on an `emails` queue, with a few retries in case your mail provider is down. Give the job a `JobOptions` method to choose its queue, tries, backoff, and timeout, as for any job:

```go
func (SendReceipt) JobOptions() queue.Options {
	return queue.Options{Queue: "emails", Tries: 3, Backoff: []time.Duration{time.Minute}}
}
```

To push the job to another connection, or to delay the job, call `Connection` and `Delay` on the listener when you register it in `listeners.All`:

```go
laravel.ListenQueued(QueueReceipt).Connection("reports").Delay(10 * time.Minute)
```

The queue stores the job under its type's name, such as `app/listeners.SendReceipt`. Before you move or rename a queued listener whose jobs may be waiting, give it a [`JobName`](queues.md#job-names) method that returns the old name.

<a name="skipping-the-queue"></a>
### Skipping the queue

Some events don't need the listener's work. For example, say your application gives a gift card for each order of $50 or more, where `Total` is in cents. Give the job a `ShouldQueue` method, and the listener pushes the job only when `ShouldQueue` returns `true`:

```go
type RewardGiftCard struct {
	OrderID int64
	Total   int64
}

func QueueGiftCard(e events.OrderPlaced) RewardGiftCard {
	return RewardGiftCard{OrderID: e.OrderID, Total: e.Total}
}

func (j RewardGiftCard) ShouldQueue() bool {
	return j.Total >= 5000
}

func (j RewardGiftCard) Handle(ctx context.Context) error {
	return model.Create(ctx, &models.GiftCard{OrderID: j.OrderID, Amount: 500})
}
```

`ShouldQueue` runs before the job is pushed, so a skipped event never reaches the queue. Inside a transaction, it runs once the transaction commits.

<a name="model-events"></a>
## Model events

Sometimes you want to react to a write without changing the code that makes the write, such as welcoming every new user however they signed up. After each write of one model, Laravel dispatches `model.Created`, `model.Updated`, or `model.Deleted` with the write's context, so a write inside a transaction holds its event for the commit. For example, this listener welcomes each new user:

```go
func SendWelcomeEmail(ctx context.Context, e model.Created[models.User]) error {
	// Send the welcome email to e.Model.Email...
	return nil
}
```

To learn which writes dispatch model events, check out the models guide's section on [events](models.md#events).

<a name="testing-events"></a>
## Testing events

When you test code that dispatches an event, you usually want to check that the code dispatched the right event, and test the listeners on their own. `eventtest.New` installs a fake in your test's application that records its events instead of running their listeners. Build the client, pass the client to `eventtest.New`, then make assertions on the fake. For example, this test places an order through your `/api/orders` route:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/eventtest"

	"app/events"
	"app/tests"
)

func TestPlacingAnOrderDispatchesAnEvent(t *testing.T) {
	client := tests.New(t)
	dispatched := eventtest.New(client)

	client.PostJSON("/api/orders", map[string]any{"email": "taylor@example.com", "total": 2500}).AssertStatus(201)

	dispatched.AssertDispatched[events.OrderPlaced]()
	dispatched.AssertDispatched(func(e events.OrderPlaced) bool {
		return e.Email == "taylor@example.com" && e.Total == 2500
	})
	dispatched.AssertDispatchedTimes[events.OrderPlaced](1)
}
```

`AssertNotDispatched` checks that no event of a type was dispatched, or none that matches, and `AssertNothingDispatched()` checks that no event was dispatched at all. To inspect the events yourself, `dispatched.Dispatched[events.OrderPlaced]()` returns the recorded events in the order they were dispatched.

The fake records model events too, so `dispatched.AssertDispatched[model.Created[models.User]]()` checks that a user was created. Inside a transaction, the fake records an event once the transaction commits, so an event that rolled back isn't recorded.

The fake also records the `model.Created` events of the rows your test creates with a [factory](factories.md). If you'd rather assert only on what the request dispatched, such as with `AssertNothingDispatched`, create the rows before you install the fake:

```go
client := tests.New(t)
user := client.Create(factories.User)
dispatched := eventtest.New(client)

client.ActingAs(&user).Post("/orders", url.Values{"total": {"0"}}).AssertInvalid("total")

dispatched.AssertNothingDispatched()
```

<a name="faking-selected-events"></a>
### Faking selected events

Sometimes a test should run most listeners and fake only a few events, such as an event whose listener calls a shipping provider. To fake only some events, name them with `eventtest.Only`. Other events run their listeners, and the fake doesn't record them:

```go
dispatched := eventtest.New(client, eventtest.Only(events.OrderPlaced{}, events.OrderCancelled{}))
```

To fake every event except some, use `eventtest.Except`, as in `eventtest.New(client, eventtest.Except(events.OrderShipped{}))`.

<a name="testing-a-listener"></a>
### Testing a listener

A listener is a function, so a test calls the listener with an event. Pass the listener `client.Context()`, which carries the application under test and, with `RefreshDatabase`, the test's transaction:

```go
func TestReservingStock(t *testing.T) {
	client := tests.New(t)

	if err := listeners.ReserveStock(client.Context(), events.OrderPlaced{OrderID: 42}); err != nil {
		t.Fatal(err)
	}

	client.AssertDatabaseHas("reservations", db.Values{"order_id": 42})
}
```

With [`RefreshDatabase`](testing.md#refreshing-the-database), listeners that wait for a commit still run once your application's own transaction commits, even though the test rolls everything back afterwards.

<a name="testing-queued-listeners"></a>
### Testing queued listeners

A queued listener pushes a job, so check the job with the [queue fake](queues.md#faking-the-queue). For example, this test checks that placing an order queues the receipt on the `emails` queue:

```go
func TestPlacingAnOrderQueuesTheReceipt(t *testing.T) {
	client := tests.New(t)
	queued := queuetest.New(client)

	client.PostJSON("/api/orders", map[string]any{"email": "taylor@example.com", "total": 2500}).AssertStatus(201)

	queued.AssertPushed(func(job queuetest.Job[listeners.SendReceipt]) bool {
		return job.Job.Email == "taylor@example.com" && job.Queue == "emails"
	})
}
```

An event fake records the event without running any listener, so nothing reaches the queue. Use the queue fake on its own when you test queued listeners. To test the job's work, build the job with your function and run the job with [`client.Attempt`](queues.md#testing-a-job), as for any job:

```go
client.Attempt(listeners.QueueReceipt(events.OrderPlaced{OrderID: 42, Email: "taylor@example.com"})).AssertSucceeded()
```
