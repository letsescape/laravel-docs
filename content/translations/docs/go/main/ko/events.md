<!-- # Events -->
# Events

<!--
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
-->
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
<!-- ## Introduction -->
## Introduction

<!-- One action in your application often sets off several others. When a customer places an order, they should get a receipt, the audit log should record the order, and the warehouse should hear about it. If the order code did each of those itself, it would grow with every step you add. Instead, it can dispatch one `OrderPlaced` event, and a listener for each step reacts to it. The order code doesn't know the listeners exist, so adding a step means adding a listener. -->
애플리케이션의 한 동작이 여러 다른 동작을 유발하는 경우가 많습니다. 고객이 주문하면 고객에게 영수증을 보내고, 감사 로그에 주문을 기록하고, 창고에 주문 사실을 알려야 합니다. 주문 코드가 이 모든 작업을 직접 처리한다면 단계를 추가할 때마다 코드가 늘어납니다. 대신 `OrderPlaced` 이벤트 하나를 디스패치하고, 각 단계의 리스너가 이에 반응하도록 할 수 있습니다. 주문 코드는 리스너의 존재를 모르므로, 단계를 추가하려면 리스너를 추가하면 됩니다.

<!-- An event is a plain Go struct, and a listener is a function that takes one. Your application lists its listeners in `listeners.All`, and your code dispatches events with `event.Dispatch`. Your [models](models.md#events) dispatch events of their own when you create, update, or delete them. -->
이벤트는 일반적인 Go 구조체이고, 리스너는 이 구조체를 받는 함수입니다. 애플리케이션은 `listeners.All`에 리스너를 나열하고, 코드는 `event.Dispatch`로 이벤트를 디스패치합니다. [models](models.md#events)을 생성, 수정 또는 삭제하면 해당 모델이 자체 이벤트를 디스패치합니다.

<a name="defining-events"></a>
<!-- ## Defining events -->
## Defining events

<!-- An event is a struct that holds what its listeners need to know. Keep your events in an `events` package: -->
이벤트는 리스너가 알아야 할 정보를 담는 구조체입니다. 이벤트는 `events` 패키지에 두세요:

```go
// events/order_placed.go
package events

type OrderPlaced struct {
	OrderID int64
	Email   string
	Total   int64
}
```

<!-- An event needs no methods and no tags. Copy the IDs and values that listeners need into the event, rather than a `*web.Request`, so that the listeners also work when a command or a test dispatches the event. -->
이벤트에는 메서드도 태그도 필요하지 않습니다. 명령이나 테스트가 이벤트를 디스패치할 때도 리스너가 작동하도록, `*web.Request` 대신 리스너에 필요한 ID와 값을 이벤트에 복사하세요.

<!-- An event with a `BroadcastOn` method also reaches the browser when you dispatch it, before its listeners run. To learn more about sending events to the browser, check out the broadcasting guide's section on [dispatching broadcast events](broadcasting.md#dispatching-broadcast-events). -->
`BroadcastOn` 메서드가 있는 이벤트는 디스패치하면 리스너가 실행되기 전에 브라우저에도 전달됩니다. 브라우저에 이벤트를 보내는 방법에 대한 자세한 내용은 브로드캐스팅 가이드의 [dispatching broadcast events](broadcasting.md#dispatching-broadcast-events) 섹션을 참고하세요.

<a name="defining-listeners"></a>
<!-- ## Defining listeners -->
## Defining listeners

<!-- A listener is a function that takes a context and an event, and returns an error. New applications keep their listeners in the `listeners` package. For example, this listener emails a receipt for each order, where `receipts.Send` stands for your own mail code: -->
리스너는 컨텍스트와 이벤트를 받아 오류를 반환하는 함수입니다. 새 애플리케이션은 리스너를 `listeners` 패키지에 둡니다. 예를 들어 다음 리스너는 각 주문의 영수증을 이메일로 보냅니다. 여기서 `receipts.Send`는 직접 작성한 메일 코드를 나타냅니다:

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

<!-- A listener reaches the rest of your application through its `ctx`, as a handler does through `r`. Queries and model writes with `ctx` run on your database, `config.From(ctx)` returns your configuration, and [`services.From(ctx)`](structure.md#the-services-directory) returns your own services, such as a payment provider's client. The listener receives the context that the event was dispatched with, so during a request, [`auth.User`](authentication.md#retrieving-the-logged-in-user) returns the user who dispatched it. -->
핸들러가 `r`를 통해 애플리케이션의 나머지 부분에 접근하듯이, 리스너는 자신의 `ctx`를 통해 접근합니다. `ctx`를 사용하는 쿼리와 모델 쓰기 작업은 애플리케이션의 데이터베이스에서 실행되고, `config.From(ctx)`는 설정을 반환하며, [`services.From(ctx)`](structure.md#the-services-directory)는 결제 제공업체의 클라이언트 같은 자체 서비스를 반환합니다. 리스너는 이벤트를 디스패치할 때 사용한 컨텍스트를 받으므로, 요청 처리 중에는 [`auth.User`](authentication.md#retrieving-the-logged-in-user)가 이벤트를 디스패치한 사용자를 반환합니다.

<a name="registering-listeners"></a>
<!-- ### Registering listeners -->
### Registering listeners

<!-- A listener runs only after you register it. New applications list their listeners in `listeners.All`, which `bootstrap.Options` passes to the application as `Listeners`. Wrap each function in `laravel.Listen`, which finds the event's type from the function's last argument: -->
리스너는 등록한 후에만 실행됩니다. 새 애플리케이션은 `listeners.All`에 리스너를 나열하며, `bootstrap.Options`은 이를 `Listeners`로 애플리케이션에 전달합니다. 각 함수를 `laravel.Listen`로 감싸면 함수의 마지막 인수에서 이벤트 타입을 알아냅니다:

```go
// listeners/listeners.go
package listeners

import laravel "github.com/laravel/go-framework"

var All = []laravel.Listener{
	laravel.Listen(SendReceipt),
	laravel.Listen(RecordAuditEntry),
}
```

<!-- An event may have any number of listeners. They run one after another, in the order you list them. -->
이벤트에는 리스너를 개수 제한 없이 둘 수 있습니다. 리스너는 나열한 순서대로 하나씩 실행됩니다.

<a name="listening-for-several-events"></a>
<!-- ### Listening for several events -->
### Listening for several events

<!-- Sometimes one listener should react to several kinds of events, such as recording an audit entry for every change a user makes. When the event type of a listener is an interface, the listener receives every event that implements the interface. For example, if each of your auditable events has an `AuditEntry` method, one listener can record all of them: -->
사용자가 변경할 때마다 감사 항목을 기록하는 경우처럼, 하나의 리스너가 여러 종류의 이벤트에 반응해야 할 때가 있습니다. 리스너의 이벤트 타입이 인터페이스이면 해당 인터페이스를 구현하는 모든 이벤트를 리스너가 받습니다. 예를 들어 감사 가능한 각 이벤트에 `AuditEntry` 메서드가 있으면 하나의 리스너로 모두 기록할 수 있습니다:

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

<!-- A listener of `any` receives every event the application dispatches. -->
`any`의 리스너는 애플리케이션이 디스패치하는 모든 이벤트를 받습니다.

<a name="listeners-from-packages"></a>
<!-- ### Listeners from packages -->
### Listeners from packages

<!-- A [package](packages.md) may react to your application's events too, such as greeting each new user with a quote. A package registers its listeners from its `Register` method with `app.Listeners`: -->
[package](packages.md)도 새 사용자마다 인용문으로 환영하는 등 애플리케이션의 이벤트에 반응할 수 있습니다. 패키지는 자신의 `Register` 메서드에서 `app.Listeners`로 리스너를 등록합니다:

```go
func (p *Inspire) Register(app *laravel.Registrar) error {
	app.Listeners(laravel.Listen(p.QuoteOnSignUp))

	return nil
}
```

<!-- A package's listeners run before the application's own listeners of the same event. -->
패키지의 리스너는 같은 이벤트에 대한 애플리케이션 자체 리스너보다 먼저 실행됩니다.

<a name="dispatching-events"></a>
<!-- ## Dispatching events -->
## Dispatching events

<!-- To dispatch an event, pass the event to `event.Dispatch` with the request. For example, say your application has an `Order` model with `ID`, `Email`, and `Total` fields. This handler places an order and tells the rest of your application about the order: -->
이벤트를 디스패치하려면 요청과 함께 이벤트를 `event.Dispatch`에 전달하세요. 예를 들어 애플리케이션에 `ID`, `Email`, `Total` 필드가 있는 `Order` 모델이 있다고 가정해 보겠습니다. 이 핸들러는 주문을 생성하고 애플리케이션의 나머지 부분에 해당 주문을 알립니다:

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

<!-- `Dispatch` runs the event's listeners one after another, and returns once they've all finished, so the visitor waits for the listeners. Each listener receives the context you pass, so the listener's queries stop when the visitor leaves, as the handler's queries do. For slow work, use a [queued listener](#queued-listeners). -->
`Dispatch`은 이벤트의 리스너를 하나씩 실행하고 모두 완료된 후에 반환하므로 방문자는 리스너가 완료될 때까지 기다립니다. 각 리스너는 전달한 컨텍스트를 받으므로 방문자가 떠나면 핸들러의 쿼리와 마찬가지로 리스너의 쿼리도 중단됩니다. 시간이 오래 걸리는 작업에는 [queued listener](#queued-listeners)을 사용하세요.

<a name="failures"></a>
<!-- ### Failures -->
### Failures

<!-- When a listener returns an error, the event's remaining listeners don't run, and `Dispatch` returns that error. The handler above passes it to `web.Fail`, which responds with an [error](errors.md). The order is already saved, so to keep a failing listener from failing the request, report its error instead: -->
리스너가 오류를 반환하면 이벤트의 나머지 리스너는 실행되지 않고, `Dispatch`은 해당 오류를 반환합니다. 위의 핸들러는 이 오류를 `web.Fail`에 전달하며, 이는 [error](errors.md)으로 응답합니다. 주문은 이미 저장되었으므로, 리스너의 실패로 요청까지 실패하지 않도록 하려면 대신 해당 오류를 보고하세요:

```go
placed := events.OrderPlaced{OrderID: order.ID, Email: order.Email, Total: order.Total}

if err := event.Dispatch(r, placed); err != nil {
	r.Report(err)
}

return web.Created(order)
```

<a name="dispatching-outside-a-request"></a>
<!-- ### Dispatching outside a request -->
### Dispatching outside a request

<!-- Events aren't only for handlers. A [command](console.md), a job, or code deeper in your application dispatches an event with the `ctx` it received in place of the request, and the event's listeners run as they do for a handler. For example, this command announces how many orders it imported: -->
이벤트는 핸들러에서만 사용하는 것이 아닙니다. [command](console.md), 작업 또는 애플리케이션 내부의 코드에서도 요청 대신 전달받은 `ctx`으로 이벤트를 디스패치하며, 이벤트의 리스너는 핸들러에서와 동일하게 실행됩니다. 예를 들어, 다음 명령은 가져온 주문의 수를 알립니다:

```go
func (ImportOrders) Run(ctx context.Context, c *console.Console) error {
	count := 0

	// Import the orders, counting them...

	return event.Dispatch(ctx, events.OrdersImported{Count: count})
}
```

<!-- If you dispatch inside a transaction, the listeners wait for the commit, as [Database transactions](#database-transactions) describes. -->
트랜잭션 내에서 디스패치하면 [Database transactions](#database-transactions)에서 설명하는 것처럼 리스너는 커밋을 기다립니다.

<a name="dispatching-in-the-background"></a>
<!-- ### Dispatching in the background -->
### Dispatching in the background

<!-- Every listener runs while something waits for it, unless the listener is a [queued listener](#queued-listeners). For a listener that's quick but shouldn't hold up the visitor, such as one that pings an analytics service, you may dispatch the event as [background work](context.md#background-work) instead. The handler then returns without waiting for the listeners: -->
리스너가 [queued listener](#queued-listeners)인 경우를 제외하면, 모든 리스너는 무언가가 완료를 기다리는 동안 실행됩니다. 분석 서비스에 핑을 보내는 리스너처럼 빠르게 실행되지만 방문자를 기다리게 해서는 안 되는 리스너의 경우, 대신 이벤트를 [background work](context.md#background-work)으로 디스패치할 수 있습니다. 그러면 핸들러는 리스너를 기다리지 않고 반환합니다:

```go
placed := events.OrderPlaced{OrderID: order.ID, Email: order.Email, Total: order.Total}

r.Background(func(ctx context.Context) error {
	return event.Dispatch(ctx, placed)
})
```

<!-- Because nobody waits for the listeners, Laravel reports their errors. The server waits for background work when it [shuts down](lifecycle.md#shutting-down), but nothing stores the event, so a crash loses it, and nothing retries a failed listener. For work that must happen, use a queued listener. -->
리스너를 기다리는 주체가 없으므로 Laravel이 리스너의 오류를 보고합니다. 서버는 [shuts down](lifecycle.md#shutting-down)할 때 백그라운드 작업을 기다리지만, 이벤트를 저장하는 곳이 없으므로 충돌이 발생하면 이벤트가 유실되며, 실패한 리스너를 재시도하는 기능도 없습니다. 반드시 수행되어야 하는 작업에는 큐에 넣는 리스너를 사용하세요.

<a name="database-transactions"></a>
<!-- ## Database transactions -->
## Database transactions

<!-- An event about a write should only go out once the write is saved. A listener that emails a receipt for an order that then rolls back sends a receipt for an order that doesn't exist. To prevent this, dispatch the event with the `ctx` that `db.Transaction` passes to its function. The listeners then wait until the outermost [transaction](database.md#transactions) commits, and a rollback discards them, so they see only committed rows. -->
쓰기 작업에 관한 이벤트는 해당 쓰기 작업이 저장된 후에만 발송되어야 합니다. 이후 롤백되는 주문의 영수증을 이메일로 보내는 리스너는 존재하지 않는 주문의 영수증을 보내게 됩니다. 이를 방지하려면 `db.Transaction`이 자신의 함수에 전달하는 `ctx`으로 이벤트를 디스패치하세요. 그러면 리스너는 가장 바깥쪽 [transaction](database.md#transactions)이 커밋될 때까지 기다리고, 롤백되면 폐기되므로 커밋된 행만 보게 됩니다.

<!-- For example, say your application also has a `Payment` model. This function creates an order and its payment together, and announces the order only once both are saved: -->
예를 들어, 애플리케이션에 `Payment` 모델도 있다고 가정해 보겠습니다. 이 함수는 주문과 해당 결제를 함께 생성하고, 둘 다 저장된 후에만 주문을 알립니다:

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

<!-- Inside the transaction, `Dispatch` returns `nil` right away and holds the event until the commit. When a held listener fails, the order already exists, so `Transaction` [reports](errors.md#reporting-and-carrying-on) the listener's error and returns `nil`. A handler that calls `orders.Place` passes the function's error to `web.Fail`, as it would any other error: -->
트랜잭션 내에서 `Dispatch`은 즉시 `nil`을 반환하고 커밋될 때까지 이벤트를 보류합니다. 보류된 리스너가 실패하면 주문은 이미 존재하므로, `Transaction`은 리스너의 오류를 [reports](errors.md#reporting-and-carrying-on)하고 `nil`을 반환합니다. `orders.Place`을 호출하는 핸들러는 다른 오류와 마찬가지로 함수의 오류를 `web.Fail`에 전달합니다:

```go
order, err := orders.Place(r, form.Email, form.Total)
if err != nil {
	return web.Fail(err)
}

return web.Created(order)
```

<!-- A dispatch with `r` inside the function, rather than its `ctx`, runs the listeners at once, before the commit, because `r` isn't in the transaction. To wait for the commit with work that isn't an event, use [`db.AfterCommit`](database.md#after-commit-work). -->
함수 안에서 해당 함수의 `ctx` 대신 `r`로 디스패치하면, `r`가 트랜잭션에 속하지 않으므로 커밋 전에 리스너가 즉시 실행됩니다. 이벤트가 아닌 작업에서 커밋을 기다리려면 [`db.AfterCommit`](database.md#after-commit-work)를 사용하세요.

<a name="running-listeners-in-the-transaction"></a>
<!-- ### Running listeners in the transaction -->
### Running listeners in the transaction

<!-- Some listeners belong inside the transaction. A listener that reserves stock for the order should succeed or fail with the order. Register such a listener with `laravel.ListenAtDispatch`. The listener then runs when you dispatch the event, instead of after the commit, and receives the dispatch's context, which is in the transaction: -->
일부 리스너는 트랜잭션 안에서 실행되어야 합니다. 주문에 필요한 재고를 예약하는 리스너는 주문과 함께 성공하거나 실패해야 합니다. 이러한 리스너는 `laravel.ListenAtDispatch`로 등록하세요. 그러면 리스너는 커밋 후가 아니라 이벤트를 디스패치할 때 실행되며, 트랜잭션에 속한 디스패치의 컨텍스트를 전달받습니다:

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

<!-- Run the listener's queries with its `ctx`, so that its writes commit or roll back with the order. Its error fails `Dispatch`, and returning that error from the transaction rolls the transaction back. The event's other listeners still wait for the commit. Keep these listeners fast, because the transaction holds its row locks while they run. Outside a transaction, the listener runs when you dispatch the event, as a listener registered with `laravel.Listen` does. -->
리스너의 쓰기 작업이 주문과 함께 커밋되거나 롤백되도록 리스너의 `ctx`로 쿼리를 실행하세요. 리스너에서 오류가 발생하면 `Dispatch`가 실패하고, 트랜잭션에서 해당 오류를 반환하면 트랜잭션이 롤백됩니다. 이벤트의 다른 리스너는 여전히 커밋을 기다립니다. 이러한 리스너가 실행되는 동안 트랜잭션이 행 잠금을 유지하므로 빠르게 실행되도록 하세요. 트랜잭션 밖에서는 `laravel.Listen`로 등록한 리스너와 마찬가지로 이벤트를 디스패치할 때 리스너가 실행됩니다.

<!-- Some events belong inside the transaction as a whole, such as a `StockReserved` event whose every listener writes rows that must roll back with the order. Rather than register each of its listeners with `ListenAtDispatch`, give the event an `AtDispatch` method that returns `true`: -->
모든 리스너가 주문과 함께 롤백되어야 하는 행을 쓰는 `StockReserved` 이벤트처럼, 일부 이벤트는 전체가 트랜잭션 안에 속해야 합니다. 각 리스너를 `ListenAtDispatch`로 등록하는 대신, 이벤트에 `true`를 반환하는 `AtDispatch` 메서드를 추가하세요:

```go
type StockReserved struct {
	OrderID int64
}

func (StockReserved) AtDispatch() bool {
	return true
}
```

<!-- Every listener of `StockReserved` then runs when you dispatch the event, inside the transaction, including the listeners registered with `laravel.Listen`. An [event fake](#testing-events) records the event at once too, so a test sees it even when the transaction rolls back. -->
그러면 `laravel.Listen`로 등록한 리스너를 포함한 `StockReserved`의 모든 리스너가 이벤트를 디스패치할 때 트랜잭션 안에서 실행됩니다. [event fake](#testing-events)도 이벤트를 즉시 기록하므로 트랜잭션이 롤백되더라도 테스트에서 이벤트를 확인할 수 있습니다.

<a name="queued-listeners"></a>
<!-- ## Queued listeners -->
## Queued listeners

<!-- When a listener does slow work, such as sending an email or calling another service, run it on the [queue](queues.md) instead. A queued listener turns each event into a [job](queues.md#creating-jobs), which the queue stores until a worker runs it, so the visitor doesn't wait, and a failure retries. -->
리스너가 이메일 전송이나 다른 서비스 호출처럼 느린 작업을 수행한다면 [queue](queues.md)에서 실행하세요. 큐에 넣는 리스너는 각 이벤트를 [job](queues.md#creating-jobs)로 변환하며, 큐는 워커가 이를 실행할 때까지 저장합니다. 따라서 방문자는 기다릴 필요가 없으며, 실패하면 재시도합니다.

<!-- A queued listener has two parts. The first is a job, whose fields hold what the work needs and whose `Handle` method does the work. The second is a function that builds the job from the event. For example, this queued listener emails a receipt, where `receipts.Send` stands for your own mail code: -->
큐에 넣는 리스너는 두 부분으로 구성됩니다. 첫 번째는 작업에 필요한 정보를 필드에 저장하고 `Handle` 메서드에서 작업을 수행하는 잡입니다. 두 번째는 이벤트로부터 잡을 생성하는 함수입니다. 예를 들어, 다음 리스너는 큐를 통해 영수증을 이메일로 보내며, 여기서 `receipts.Send`는 직접 작성한 메일 코드를 나타냅니다:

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

<!-- Register it with `laravel.ListenQueued`, which takes the function and finds the event's type from its argument: -->
함수를 받아 그 인수에서 이벤트의 타입을 알아내는 `laravel.ListenQueued`로 등록하세요:

```go
var All = []laravel.Listener{
	laravel.ListenQueued(QueueReceipt),
}
```

<!-- Dispatching `OrderPlaced` now pushes a `SendReceipt` job, and a [queue worker](queues.md#running-the-worker) runs it. The event's other listeners run in the dispatch as usual. You don't need to add the job to `jobs.All`, because Laravel adds the job of each queued listener to the queue's jobs. -->
이제 `OrderPlaced`을 디스패치하면 `SendReceipt` 작업이 큐에 추가되고, [queue worker](queues.md#running-the-worker)가 이를 실행합니다. 이벤트의 다른 리스너는 평소처럼 디스패치 중에 실행됩니다. Laravel이 각 큐 리스너의 작업을 큐의 작업 목록에 추가하므로, 작업을 `jobs.All`에 추가할 필요는 없습니다.

<!-- The job is an ordinary job, so it may have everything a job has: [retries and timeouts](queues.md#job-options), a [`Failed` method](queues.md#handling-failures), [middleware](queues.md#job-middleware), and [debouncing](queues.md#debounced-jobs). The queue stores the job's fields as JSON, so copy the IDs and values that the work needs out of the event, as `QueueReceipt` does. When the event holds a model, put the model in a [model field](queues.md#models-in-jobs), and the worker reads the row again before `Handle` runs. -->
이 작업은 일반 작업이므로 작업이 가질 수 있는 모든 기능, 즉 [retries and timeouts](queues.md#job-options), [`Failed` method](queues.md#handling-failures), [middleware](queues.md#job-middleware), [debouncing](queues.md#debounced-jobs)을 갖출 수 있습니다. 큐는 작업의 필드를 JSON으로 저장하므로, `QueueReceipt`처럼 작업에 필요한 ID와 값을 이벤트에서 복사하세요. 이벤트에 모델이 들어 있다면 해당 모델을 [model field](queues.md#models-in-jobs)에 넣으세요. 그러면 워커가 `Handle`가 실행되기 전에 해당 행을 다시 읽습니다.

<!-- An event dispatched [in a transaction](#database-transactions) pushes the job once the transaction commits, and a rollback drops it, so a worker never emails a receipt for an order that doesn't exist. If the queue can't take the job, the push's error becomes the listener's error. -->
[in a transaction](#database-transactions) 디스패치된 이벤트는 트랜잭션이 커밋되면 작업을 큐에 추가하고, 롤백되면 작업을 버리므로 워커가 존재하지 않는 주문의 영수증을 이메일로 보내는 일은 없습니다. 큐가 작업을 받아들일 수 없으면 큐에 추가할 때 발생한 오류가 리스너의 오류가 됩니다.

<a name="queue-options"></a>
<!-- ### Queue options -->
### Queue options

<!-- A receipt email might belong on an `emails` queue, with a few retries in case your mail provider is down. Give the job a `JobOptions` method to choose its queue, tries, backoff, and timeout, as for any job: -->
영수증 이메일은 `emails` 큐에서 처리하고, 메일 제공업체의 서비스가 중단될 경우에 대비해 몇 차례 재시도하도록 하는 것이 적절할 수 있습니다. 다른 작업과 마찬가지로 작업에 `JobOptions` 메서드를 정의하여 큐, 시도 횟수, 백오프, 타임아웃을 선택하세요:

```go
func (SendReceipt) JobOptions() queue.Options {
	return queue.Options{Queue: "emails", Tries: 3, Backoff: []time.Duration{time.Minute}}
}
```

<!-- To push the job to another connection, or to delay the job, call `Connection` and `Delay` on the listener when you register it in `listeners.All`: -->
작업을 다른 연결의 큐에 추가하거나 작업을 지연하려면, `listeners.All`에 리스너를 등록할 때 리스너에서 `Connection`과 `Delay`을 호출하세요:

```go
laravel.ListenQueued(QueueReceipt).Connection("reports").Delay(10 * time.Minute)
```

<!-- The queue stores the job under its type's name, such as `app/listeners.SendReceipt`. Before you move or rename a queued listener whose jobs may be waiting, give it a [`JobName`](queues.md#job-names) method that returns the old name. -->
큐는 `app/listeners.SendReceipt`처럼 작업의 타입 이름으로 작업을 저장합니다. 대기 중인 작업이 있을 수 있는 큐 리스너를 이동하거나 이름을 변경하기 전에, 이전 이름을 반환하는 [`JobName`](queues.md#job-names) 메서드를 정의하세요.

<a name="skipping-the-queue"></a>
<!-- ### Skipping the queue -->
### Skipping the queue

<!-- Some events don't need the listener's work. For example, say your application gives a gift card for each order of $50 or more, where `Total` is in cents. Give the job a `ShouldQueue` method, and the listener pushes the job only when `ShouldQueue` returns `true`: -->
일부 이벤트에는 리스너의 작업이 필요하지 않습니다. 예를 들어 애플리케이션에서 $50 이상인 주문마다 기프트 카드를 제공하며, `Total`의 단위는 센트라고 가정해 보겠습니다. 작업에 `ShouldQueue` 메서드를 정의하면, 리스너는 `ShouldQueue`가 `true`를 반환할 때만 작업을 큐에 추가합니다:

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

<!-- `ShouldQueue` runs before the job is pushed, so a skipped event never reaches the queue. Inside a transaction, it runs once the transaction commits. -->
`ShouldQueue`는 작업이 큐에 추가되기 전에 실행되므로, 건너뛴 이벤트는 큐에 도달하지 않습니다. 트랜잭션 안에서는 트랜잭션이 커밋되면 실행됩니다.

<a name="model-events"></a>
<!-- ## Model events -->
## Model events

<!-- Sometimes you want to react to a write without changing the code that makes the write, such as welcoming every new user however they signed up. After each write of one model, Laravel dispatches `model.Created`, `model.Updated`, or `model.Deleted` with the write's context, so a write inside a transaction holds its event for the commit. For example, this listener welcomes each new user: -->
가입 방식에 관계없이 모든 신규 사용자를 환영하는 경우처럼, 쓰기를 수행하는 코드를 변경하지 않고 쓰기에 반응하고 싶을 때가 있습니다. Laravel은 단일 모델에 대한 각 쓰기 후에 해당 쓰기의 컨텍스트와 함께 `model.Created`, `model.Updated` 또는 `model.Deleted`를 디스패치하므로, 트랜잭션 내의 쓰기는 커밋될 때까지 이벤트를 보류합니다. 예를 들어, 다음 리스너는 각 신규 사용자를 환영합니다:

```go
func SendWelcomeEmail(ctx context.Context, e model.Created[models.User]) error {
	// Send the welcome email to e.Model.Email...
	return nil
}
```

<!-- To learn which writes dispatch model events, check out the models guide's section on [events](models.md#events). -->
어떤 쓰기가 모델 이벤트를 디스패치하는지 알아보려면 모델 가이드의 [events](models.md#events) 섹션을 확인하세요.

<a name="testing-events"></a>
<!-- ## Testing events -->
## Testing events

<!-- When you test code that dispatches an event, you usually want to check that the code dispatched the right event, and test the listeners on their own. `eventtest.New` installs a fake in your test's application that records its events instead of running their listeners. Build the client, pass the client to `eventtest.New`, then make assertions on the fake. For example, this test places an order through your `/api/orders` route: -->
이벤트를 디스패치하는 코드를 테스트할 때는 일반적으로 코드가 올바른 이벤트를 디스패치했는지 확인하고, 리스너는 별도로 테스트하려고 합니다. `eventtest.New`는 테스트 애플리케이션에 페이크를 설치하여 이벤트의 리스너를 실행하는 대신 이벤트를 기록합니다. 클라이언트를 생성하고 `eventtest.New`에 전달한 다음, 페이크에 대해 어설션을 수행하세요. 예를 들어, 다음 테스트는 `/api/orders` 라우트를 통해 주문합니다:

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

<!-- `AssertNotDispatched` checks that no event of a type was dispatched, or none that matches, and `AssertNothingDispatched()` checks that no event was dispatched at all. To inspect the events yourself, `dispatched.Dispatched[events.OrderPlaced]()` returns the recorded events in the order they were dispatched. -->
`AssertNotDispatched`는 특정 타입의 이벤트가 디스패치되지 않았거나 조건에 일치하는 이벤트가 디스패치되지 않았는지 확인하고, `AssertNothingDispatched()`는 이벤트가 전혀 디스패치되지 않았는지 확인합니다. 이벤트를 직접 살펴볼 수 있도록 `dispatched.Dispatched[events.OrderPlaced]()`는 기록된 이벤트를 디스패치된 순서대로 반환합니다.

<!-- The fake records model events too, so `dispatched.AssertDispatched[model.Created[models.User]]()` checks that a user was created. Inside a transaction, the fake records an event once the transaction commits, so an event that rolled back isn't recorded. -->
페이크는 모델 이벤트도 기록하므로, `dispatched.AssertDispatched[model.Created[models.User]]()`는 사용자가 생성되었는지 확인합니다. 트랜잭션 내에서는 트랜잭션이 커밋된 후에 페이크가 이벤트를 기록하므로, 롤백된 이벤트는 기록되지 않습니다.

<!-- The fake also records the `model.Created` events of the rows your test creates with a [factory](factories.md). If you'd rather assert only on what the request dispatched, such as with `AssertNothingDispatched`, create the rows before you install the fake: -->
페이크는 테스트에서 [factory](factories.md)를 사용해 생성한 행의 `model.Created` 이벤트도 기록합니다. `AssertNothingDispatched`를 사용하는 경우처럼 요청이 디스패치한 이벤트에 대해서만 어설션을 수행하고 싶다면, 페이크를 설치하기 전에 행을 생성하세요:

```go
client := tests.New(t)
user := client.Create(factories.User)
dispatched := eventtest.New(client)

client.ActingAs(&user).Post("/orders", url.Values{"total": {"0"}}).AssertInvalid("total")

dispatched.AssertNothingDispatched()
```

<a name="faking-selected-events"></a>
<!-- ### Faking selected events -->
### Faking selected events

<!-- Sometimes a test should run most listeners and fake only a few events, such as an event whose listener calls a shipping provider. To fake only some events, name them with `eventtest.Only`. Other events run their listeners, and the fake doesn't record them: -->
리스너가 배송 업체를 호출하는 이벤트처럼, 테스트에서 대부분의 리스너는 실행하고 일부 이벤트만 페이크로 처리해야 할 때가 있습니다. 일부 이벤트만 페이크로 처리하려면 `eventtest.Only`로 해당 이벤트를 지정하세요. 다른 이벤트는 리스너를 실행하며, 페이크는 이를 기록하지 않습니다:

```go
dispatched := eventtest.New(client, eventtest.Only(events.OrderPlaced{}, events.OrderCancelled{}))
```

<!-- To fake every event except some, use `eventtest.Except`, as in `eventtest.New(client, eventtest.Except(events.OrderShipped{}))`. -->
일부를 제외한 모든 이벤트를 페이크로 처리하려면 `eventtest.New(client, eventtest.Except(events.OrderShipped{}))`처럼 `eventtest.Except`를 사용하세요.

<a name="testing-a-listener"></a>
<!-- ### Testing a listener -->
### Testing a listener

<!-- A listener is a function, so a test calls the listener with an event. Pass the listener `client.Context()`, which carries the application under test and, with `RefreshDatabase`, the test's transaction: -->
리스너는 함수이므로 테스트에서는 이벤트를 전달하여 리스너를 호출합니다. 리스너에 `client.Context()`을 전달하세요. 여기에는 테스트 대상 애플리케이션이 포함되며, `RefreshDatabase`을 사용하면 테스트의 트랜잭션도 포함됩니다:

```go
func TestReservingStock(t *testing.T) {
	client := tests.New(t)

	if err := listeners.ReserveStock(client.Context(), events.OrderPlaced{OrderID: 42}); err != nil {
		t.Fatal(err)
	}

	client.AssertDatabaseHas("reservations", db.Values{"order_id": 42})
}
```

<!-- With [`RefreshDatabase`](testing.md#refreshing-the-database), listeners that wait for a commit still run once your application's own transaction commits, even though the test rolls everything back afterwards. -->
[`RefreshDatabase`](testing.md#refreshing-the-database)을 사용하면 테스트가 나중에 모든 것을 롤백하더라도, 커밋을 기다리는 리스너는 애플리케이션 자체 트랜잭션이 커밋되면 실행됩니다.

<a name="testing-queued-listeners"></a>
<!-- ### Testing queued listeners -->
### Testing queued listeners

<!-- A queued listener pushes a job, so check the job with the [queue fake](queues.md#faking-the-queue). For example, this test checks that placing an order queues the receipt on the `emails` queue: -->
큐에 넣는 리스너는 작업을 푸시하므로 [queue fake](queues.md#faking-the-queue)을 사용하여 작업을 확인하세요. 예를 들어, 이 테스트는 주문 시 영수증이 `emails` 큐에 추가되는지 확인합니다:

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

<!-- An event fake records the event without running any listener, so nothing reaches the queue. Use the queue fake on its own when you test queued listeners. To test the job's work, build the job with your function and run the job with [`client.Attempt`](queues.md#testing-a-job), as for any job: -->
이벤트 페이크는 리스너를 실행하지 않고 이벤트를 기록하므로 큐에는 아무것도 전달되지 않습니다. 큐에 넣는 리스너를 테스트할 때는 큐 페이크만 사용하세요. 작업의 동작을 테스트하려면 다른 작업과 마찬가지로 함수를 사용하여 작업을 생성하고 [`client.Attempt`](queues.md#testing-a-job)으로 작업을 실행하세요:

```go
client.Attempt(listeners.QueueReceipt(events.OrderPlaced{OrderID: 42, Email: "taylor@example.com"})).AssertSucceeded()
```
