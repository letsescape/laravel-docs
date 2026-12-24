<!-- # Events -->
# Events

- [Introduction](#introduction)
- [Defining events](#defining-events)
- [Defining listeners](#defining-listeners)
    - [Registering listeners](#registering-listeners)
    - [Listening for several events](#listening-for-several-events)
    - [Listeners from packages](#listeners-from-packages)
    - [Listing listeners](#listing-listeners)
- [Dispatching events](#dispatching-events)
    - [Failures](#failures)
    - [Dispatching in the background](#dispatching-in-the-background)
- [Queued listeners](#queued-listeners)
    - [Queue options](#queue-options)
    - [Job methods](#job-methods)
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

<!-- Events let you decouple the parts of your application, so a single action can trigger several side effects. When a customer places an order, you may want to email a receipt, record an audit log entry, and notify the warehouse. Rather than growing your order code with every new step, dispatch an `OrderPlaced` event and let independent listeners react to it. -->
이벤트는 애플리케이션의 각 부분을 분리하여 한 동작에서 여러 후속 동작을 일으키게 합니다. 고객이 주문하면 영수증 이메일, 감사 로그, 창고 알림이 필요할 수 있습니다. 단계마다 주문 코드를 늘리는 대신 `OrderPlaced` 이벤트를 디스패치하고 독립적인 리스너가 반응하게 하세요.

<!-- An event is a plain Go struct, and a listener is a function that takes a context and an event. You list your listeners in `listeners.All`, and your code dispatches events with `event.Dispatch`. Models also dispatch [model events](models.md#events) when you create, update, or delete them, and [broadcasting](broadcasting.md) lets you push events to the browser over WebSockets. -->
이벤트는 일반 Go 구조체이고, 리스너는 컨텍스트와 이벤트를 받는 함수입니다. `listeners.All`에 리스너를 나열하고 `event.Dispatch`로 이벤트를 디스패치합니다. 모델도 생성·수정·삭제 시 [model events](models.md#events)를 디스패치하며, [broadcasting](broadcasting.md)으로 WebSocket을 통해 브라우저에 이벤트를 보낼 수 있습니다.

<a name="defining-events"></a>
<!-- ## Defining events -->
## Defining events

<!-- An event is a struct that holds what its listeners need to know. You may keep your events in an `events` package: -->
이벤트는 리스너가 알아야 할 정보를 보관하는 구조체입니다. `events` 패키지에 둘 수 있습니다.

```go
// events/order_placed.go
package events

type OrderPlaced struct {
	OrderID int64
	Email   string
	Total   int64
}
```

<!-- An event needs no methods or tags. Copy the IDs and values your listeners need into the event, rather than the `*web.Request`, so the listeners also work when a command or a test dispatches the event. -->
이벤트에는 메서드나 태그가 필요하지 않습니다. 명령어나 테스트에서 디스패치해도 리스너가 작동하도록 `*web.Request` 대신 필요한 ID와 값을 복사하세요.

<a name="defining-listeners"></a>
<!-- ## Defining listeners -->
## Defining listeners

<!-- A listener is a function that takes a `context.Context` and an event, and returns an `error`. New applications keep listeners in the `listeners` package. For example, this listener emails an `OrderReceipt` [mailable](mail.md#writing-mailables) to the customer: -->
리스너는 `context.Context`와 이벤트를 받아 `error`를 반환하는 함수입니다. 새 애플리케이션은 `listeners` 패키지에 둡니다. 다음 리스너는 고객에게 `OrderReceipt` [mailable](mail.md#writing-mailables)을 보냅니다.

```go
// listeners/send_receipt.go
package listeners

import (
	"context"

	"go.laravel.com/mail"

	"app/events"
	"app/mails"
)

func SendReceipt(ctx context.Context, e events.OrderPlaced) error {
	receipt := mails.OrderReceipt{OrderID: e.OrderID}

	return mail.To(mail.Addr(e.Email)).Send(ctx, receipt)
}
```

<!-- The listener reaches the rest of your application through its `ctx`, as a handler does through `r`. Queries and model writes with `ctx` run on your database, `config.From(ctx)` returns your configuration, and [`services.From(ctx)`](services.md) returns your own services, like a payment provider's client. The listener receives the context that the event was dispatched with, so during a request, [`auth.User`](authentication.md#retrieving-the-logged-in-user) returns the logged-in user. -->
핸들러가 `r`을 통해 애플리케이션의 다른 부분에 접근하는 것처럼, 리스너는 자신의 `ctx`을 통해 접근합니다. `ctx`을 사용하는 쿼리와 모델 쓰기는 애플리케이션의 데이터베이스에서 실행되고, `config.From(ctx)`은 설정을 반환하며, [`services.From(ctx)`](services.md)은 결제 제공업체의 클라이언트와 같은 자체 서비스를 반환합니다. 리스너는 이벤트를 디스패치할 때 사용한 컨텍스트를 전달받으므로, 요청 중에는 [`auth.User`](authentication.md#retrieving-the-logged-in-user)이 로그인한 사용자를 반환합니다.

<a name="registering-listeners"></a>
<!-- ### Registering listeners -->
### Registering listeners

<!-- A listener runs only once you register it. New applications list their listeners in `listeners.All`, which `bootstrap.Options` passes to the application. Wrap each function in `laravel.Listen`, which takes the event's type from the function's second argument: -->
리스너는 등록해야 실행됩니다. 새 애플리케이션은 `listeners.All`에 나열하고 `bootstrap.Options`가 애플리케이션에 전달합니다. 각 함수를 두 번째 인수에서 이벤트 타입을 알아내는 `laravel.Listen`으로 감싸세요.

```go
// listeners/listeners.go
package listeners

import laravel "go.laravel.com"

var All = []laravel.Listener{
	laravel.Listen(SendReceipt),
	laravel.Listen(RecordAuditEntry),
}
```

<!-- An event may have any number of listeners. They run one after another, in the order you list them. -->
이벤트에는 원하는 만큼 리스너를 둘 수 있습니다. 나열한 순서대로 하나씩 실행합니다.

<a name="listening-for-several-events"></a>
<!-- ### Listening for several events -->
### Listening for several events

<!-- Sometimes one listener should react to several kinds of events, such as recording an audit entry for every change a user makes. When a listener's event type is an interface, the listener receives every event that implements the interface. For example, if each of your auditable events has an `AuditEntry` method, one listener can record all of them: -->
사용자의 모든 변경을 감사 로그에 남기는 것처럼 리스너 하나가 여러 종류의 이벤트에 반응해야 할 때도 있습니다. 이벤트 타입이 인터페이스이면 해당 인터페이스를 구현하는 모든 이벤트를 받습니다. 감사 대상 이벤트마다 `AuditEntry` 메서드가 있다면 하나의 리스너로 모두 기록할 수 있습니다.

```go
// listeners/record_audit_entry.go
package listeners

import (
	"context"

	"go.laravel.com/db"
)

type Auditable interface {
	AuditEntry() string
}

func RecordAuditEntry(ctx context.Context, e Auditable) error {
	return db.Table("audit_entries").Insert(ctx, db.Values{"entry": e.AuditEntry()})
}
```

<!-- A listener of `any` receives every event your application dispatches. -->
`any`의 리스너는 애플리케이션이 디스패치하는 모든 이벤트를 받습니다.

<a name="listeners-from-packages"></a>
<!-- ### Listeners from packages -->
### Listeners from packages

<!-- A [package](packages.md) may react to your application's events too (sending a quote to each new user, for example). A package registers its listeners in its `Register` method with `app.Listeners`: -->
[package](packages.md)도 애플리케이션의 이벤트에 반응할 수 있습니다(예를 들어 새 사용자마다 명언을 보내는 경우). 패키지는 자신의 `Register` 메서드에서 `app.Listeners`을 사용하여 리스너를 등록합니다:

```go
func (q *Quotes) Register(app *laravel.Registrar) error {
	app.Listeners(laravel.Listen(q.QuoteOnSignUp))

	return nil
}
```

<!-- A package's listeners run before the application's own listeners of the same event. -->
패키지 리스너는 같은 이벤트의 애플리케이션 리스너보다 먼저 실행됩니다.

<a name="listing-listeners"></a>
<!-- ### Listing listeners -->
### Listing listeners

<!-- The `event:list` [console command](console.md) lists every registered listener under its event, in the order the listeners run. It marks listeners that run [at dispatch](#running-listeners-in-the-transaction) and [queued listeners](#queued-listeners): -->
`event:list` [console command](console.md)은 등록된 모든 리스너를 해당 이벤트 아래에 실행 순서대로 나열합니다. [at dispatch](#running-listeners-in-the-transaction) 및 [queued listeners](#queued-listeners)로 실행되는 리스너에는 표시가 붙습니다:

```shell
laravel event:list
```

<!-- Names are shortened to their package and symbol names. Pass `-vv` to show full paths, `--event` to show only events whose name contains some text, or `--json` to print the listeners as JSON: -->
이름은 패키지 이름과 심볼 이름으로 축약됩니다. 전체 경로를 표시하려면 `-vv`를, 이름에 특정 텍스트가 포함된 이벤트만 표시하려면 `--event`을, 리스너를 JSON으로 출력하려면 `--json`를 전달합니다:

```shell
laravel event:list --event=OrderPlaced
```

<!-- A listener that appears twice runs twice, which `event:list` makes easy to spot. -->
두 번 표시되는 리스너는 두 번 실행되며, `event:list`을 사용하면 이를 쉽게 발견할 수 있습니다.

<a name="dispatching-events"></a>
<!-- ## Dispatching events -->
## Dispatching events

<!-- To notify an event's listeners, pass the event to `event.Dispatch` with a context. For example, given an `Order` [model](models.md), this function creates an order and dispatches `OrderPlaced`: -->
리스너에게 알리려면 컨텍스트와 이벤트를 `event.Dispatch`에 전달하세요. 다음 함수는 `Order` [model](models.md)을 생성하고 `OrderPlaced`를 디스패치합니다.

```go
// store/orders.go
package store

import (
	"context"

	"go.laravel.com/event"
	"go.laravel.com/model"

	"app/events"
	"app/models"
)

func PlaceOrder(ctx context.Context, customer models.User, total int64) (models.Order, error) {
	order := models.Order{UserID: customer.ID, Total: total}
	if err := model.Create(ctx, &order); err != nil {
		return models.Order{}, err
	}

	err := event.Dispatch(ctx, events.OrderPlaced{
		OrderID: order.ID,
		Email:   customer.Email,
		Total:   total,
	})

	return order, err
}
```

<!-- `Dispatch` runs the event's listeners one after another and returns once they've all finished. A handler calls `PlaceOrder` with `r`, which is a `context.Context`, and a [command](console.md) or a job passes the `ctx` it received. -->
`Dispatch`는 리스너를 차례로 실행하고 모두 끝나면 반환합니다. 핸들러는 `context.Context`인 `r`로 `PlaceOrder`를 호출하고, [command](console.md)나 잡은 전달받은 `ctx`를 사용합니다.

<!-- If you need to load an order's line items only for its listeners, you may use `event.HasListeners` to skip the query when no listeners are registered: -->
리스너를 위해서만 주문의 항목을 로드해야 하는 경우, `event.HasListeners`을 사용하여 등록된 리스너가 없을 때 쿼리를 건너뛸 수 있습니다:

```go
if event.HasListeners[events.OrderPlaced](ctx) {
	// Load the line items...
}
```

<a name="failures"></a>
<!-- ### Failures -->
### Failures

<!-- If a listener returns an error, the event's remaining listeners don't run, and `Dispatch` returns that error. A handler that passes the error to `web.Fail` responds with an [error response](errors.md). The order is already saved, so to keep a failing listener from failing the request, report the error with `laravel.Report` instead of returning it: -->
리스너가 오류를 반환하면 남은 리스너는 실행하지 않고 `Dispatch`가 오류를 반환합니다. 핸들러에서 `web.Fail`로 전달하면 [error response](errors.md)가 됩니다. 주문은 이미 저장되었으므로, 리스너 실패로 요청까지 실패하지 않게 하려면 오류를 반환하는 대신 `laravel.Report`로 보고하세요.

```go
err := event.Dispatch(ctx, events.OrderPlaced{
	OrderID: order.ID,
	Email:   customer.Email,
	Total:   total,
})
if err != nil {
	laravel.Report(ctx, err)
}

return order, nil
```

<!-- Inside a [database transaction](#database-transactions), listeners run after the transaction commits, so `db.Transaction` reports their errors instead. -->
[database transaction](#database-transactions) 안에서는 커밋 후 리스너가 실행되므로 `db.Transaction`이 대신 오류를 보고합니다.

<a name="dispatching-in-the-background"></a>
<!-- ### Dispatching in the background -->
### Dispatching in the background

<!-- When the caller doesn't need to wait for the listeners (like one that pings an analytics service), dispatch the event as [background work](context.md#background-work). `laravel.Background` runs the dispatch in a goroutine of its own and returns at once: -->
호출자가 리스너를 기다릴 필요가 없다면(분석 서비스에 핑을 보내는 리스너 등), 이벤트를 [background work](context.md#background-work)으로 디스패치하세요. `laravel.Background`은 별도의 고루틴에서 디스패치를 실행하고 즉시 반환합니다:

```go
placed := events.OrderPlaced{OrderID: order.ID, Email: customer.Email, Total: total}

laravel.Background(ctx, func(ctx context.Context) error {
	return event.Dispatch(ctx, placed)
})
```

<!-- In a handler, call `r.Background` with the same function. Because nobody waits for the listeners, Laravel [reports](errors.md#reporting-errors) their errors. Inside a [database transaction](#database-transactions), the background work starts only after the transaction commits, and a rollback discards it. When the server [shuts down](lifecycle.md#shutting-down), it waits for background work up to `SERVER_SHUTDOWN_TIMEOUT`. -->
핸들러에서는 같은 함수로 `r.Background`를 호출하세요. 기다리는 코드가 없으므로 Laravel이 오류를 [reports](errors.md#reporting-errors)로 보고합니다. [database transaction](#database-transactions)에서는 커밋 후에만 백그라운드 작업이 시작되고 롤백하면 버립니다. 서버가 [shuts down](lifecycle.md#shutting-down)으로 종료할 때는 `SERVER_SHUTDOWN_TIMEOUT`까지 기다립니다.

<!--
> [!WARNING]
> Background work is kept only in memory and isn't retried, so a crash or restart can lose it. For work that must complete reliably, use a [queued listener](#queued-listeners).
-->
> [!WARNING]
> 백그라운드 작업은 메모리에만 보관되고 재시도되지 않으므로, 충돌이나 재시작으로 유실될 수 있습니다. 안정적으로 완료되어야 하는 작업에는 [queued listener](#queued-listeners)을 사용하세요.

<a name="queued-listeners"></a>
<!-- ## Queued listeners -->
## Queued listeners

<!-- When a listener performs slow work, such as sending an email or calling another service, run it on your [queue](queues.md) instead. The queue stores the work until a worker runs it, so a queued listener has two parts: a [job](queues.md#creating-jobs), whose fields hold what the work needs and whose `Handle` method does the work, and a function that builds the job from the event. For example, this queued listener replaces the `SendReceipt` function from [Defining listeners](#defining-listeners): -->
이메일이나 외부 서비스 호출처럼 느린 리스너는 [queue](queues.md)에서 실행하세요. 큐가 워커 실행까지 보관하므로 두 부분이 필요합니다. 필요한 값을 필드에 담고 `Handle`에서 처리하는 [job](queues.md#creating-jobs), 이벤트로 잡을 만드는 함수입니다. 다음 큐 리스너는 [Defining listeners](#defining-listeners)의 `SendReceipt` 함수를 대신합니다.

```go
// listeners/send_receipt.go
package listeners

import (
	"context"

	"go.laravel.com/mail"

	"app/events"
	"app/mails"
)

type SendReceipt struct {
	OrderID int64
	Email   string
}

func QueueReceipt(e events.OrderPlaced) SendReceipt {
	return SendReceipt{OrderID: e.OrderID, Email: e.Email}
}

func (j SendReceipt) Handle(ctx context.Context) error {
	receipt := mails.OrderReceipt{OrderID: j.OrderID}

	return mail.To(mail.Addr(j.Email)).Send(ctx, receipt)
}
```

<!-- Register the listener with `laravel.ListenQueued`, which takes the event's type from the function's argument: -->
함수 인수에서 이벤트 타입을 알아내는 `laravel.ListenQueued`로 등록하세요.

```go
var All = []laravel.Listener{
	laravel.ListenQueued(QueueReceipt),
}
```

<!-- Dispatching `OrderPlaced` now pushes a `SendReceipt` job, so a [queue worker](queues.md#running-the-worker) runs the listener's work, while the event's other listeners still run in the dispatch. Laravel adds the job type of each queued listener to your queue's jobs, so you don't list it in `jobs.All`. Inside a database transaction, the job is pushed only after the transaction commits, like any [queued job](queues.md#jobs-and-database-transactions). -->
이제 `OrderPlaced`를 디스패치하면 `SendReceipt` 잡이 추가되어 [queue worker](queues.md#running-the-worker)가 처리하고, 다른 리스너는 디스패치 중에 계속 실행됩니다. Laravel은 큐 리스너의 잡 타입을 자동 등록하므로 `jobs.All`에 나열하지 않습니다. 데이터베이스 트랜잭션에서는 다른 [queued job](queues.md#jobs-and-database-transactions)처럼 커밋 후에만 추가합니다.

<!-- The job is an ordinary job, so its `Handle` may [release, delete, or fail](queues.md#releasing-deleting-and-failing) its run. The queue stores the job's fields as JSON, so copy the IDs and values the work needs out of the event, as `QueueReceipt` does. A job field may also hold a [model](queues.md#models-in-jobs), which the worker reads from the database again before `Handle` runs. If the model's row has been deleted by then, the worker deletes the job without running it, unless the job's options set `FailWhenMissingModels`. -->
일반 잡이므로 `Handle`에서 [release, delete, or fail](queues.md#releasing-deleting-and-failing)로 큐 복귀·삭제·실패 처리할 수 있습니다. 필드는 JSON으로 저장되므로 `QueueReceipt`처럼 필요한 ID와 값을 이벤트에서 복사하세요. 필드에 [model](queues.md#models-in-jobs)을 넣으면 워커가 `Handle` 전에 데이터베이스에서 다시 읽습니다. 그때 행이 삭제되었으면 `FailWhenMissingModels` 옵션을 설정하지 않은 한 잡을 실행 없이 삭제합니다.

<a name="queue-options"></a>
<!-- ### Queue options -->
### Queue options

<!-- A receipt email might belong on an `emails` queue and get a few retries in case your mail provider is down. Give the job a `JobOptions` method to choose its queue, tries, backoff, and timeout, as for [any job](queues.md#job-options): -->
영수증은 `emails` 큐에서 처리하고 메일 프로바이더 중단에 대비해 몇 번 재시도할 수 있습니다. [any job](queues.md#job-options)처럼 `JobOptions`로 큐, 시도 횟수, 백오프, 제한 시간을 정하세요.

```go
func (SendReceipt) JobOptions() queue.Options {
	return queue.Options{
		Queue:   "emails",
		Tries:   3,
		Backoff: []time.Duration{time.Minute},
	}
}
```

<!-- To push the job to another connection, or to delay it, call `Connection` and `Delay` on the listener when you register it in `listeners.All`: -->
다른 연결에 추가하거나 지연하려면 `listeners.All`에 등록할 때 리스너의 `Connection`과 `Delay`를 호출하세요.

```go
laravel.ListenQueued(QueueReceipt).Connection("redis").Delay(10 * time.Minute)
```

<!-- The queue stores the job under its type's name (`app/listeners.SendReceipt`, for example). Before you rename or move a queued listener whose jobs may still be waiting, give the job a [`JobName`](queues.md#job-names) method that returns the old name. -->
큐는 작업을 해당 타입의 이름으로 저장합니다(예: `app/listeners.SendReceipt`). 작업이 아직 대기 중일 수 있는 큐 리스너의 이름을 바꾸거나 위치를 옮기기 전에, 작업에 이전 이름을 반환하는 [`JobName`](queues.md#job-names) 메서드를 추가하세요.

<a name="job-methods"></a>
<!-- ### Job methods -->
### Job methods

<!-- When a queued listener needs more than `Handle`, give its job any of the optional methods below `Handle` in this table: -->
큐 리스너에 `Handle` 외 기능이 필요하면 다음 표에서 `Handle` 아래의 선택적 메서드를 잡에 추가하세요.

<!--
| Method | Purpose |
| --- | --- |
| `Handle(ctx) error` | Runs the listener's work on the worker. |
| `Failed(ctx, err) error` | Cleans up when the job [fails for good](queues.md#handling-failures). |
| `ShouldQueue() bool` | Returns `false` to skip pushing the job for this event. |
| `JobOptions() queue.Options` | Chooses the job's queue, tries, backoff, timeout, and [debouncing](#debouncing-listeners). |
| `Middleware() []queue.Middleware` | Returns [job middleware](queues.md#job-middleware) that wraps `Handle`. |
| `DebounceID() string` | Groups [debounced](#debouncing-listeners) runs. |
-->
| 메서드 | 용도 |
| --- | --- |
| `Handle(ctx) error` | 워커에서 리스너의 작업을 실행합니다. |
| `Failed(ctx, err) error` | 작업이 [fails for good](queues.md#handling-failures)일 때 정리합니다. |
| `ShouldQueue() bool` | `false`을 반환하면 이 이벤트의 작업을 큐에 넣지 않습니다. |
| `JobOptions() queue.Options` | 작업의 큐, 시도 횟수, 백오프, 타임아웃 및 [debouncing](#debouncing-listeners)을 선택합니다. |
| `Middleware() []queue.Middleware` | `Handle`를 감싸는 [job middleware](queues.md#job-middleware)를 반환합니다. |
| `DebounceID() string` | [debounced](#debouncing-listeners) 실행을 그룹화합니다. |

<!-- For example, this listener awards a gift card for orders of $50 or more (`Total` is in cents), and logs a warning if every try fails: -->
다음 리스너는 50달러 이상 주문에 기프트 카드를 제공하고(`Total`은 센트 단위), 모든 시도가 실패하면 경고 로그를 남깁니다.

```go
// listeners/reward_gift_card.go
package listeners

import (
	"context"
	"log/slog"

	"go.laravel.com/model"
	"go.laravel.com/queue"

	"app/events"
	"app/models"
)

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

func (RewardGiftCard) JobOptions() queue.Options {
	return queue.Options{Queue: "rewards", Tries: 3}
}

func (j RewardGiftCard) Handle(ctx context.Context) error {
	return model.Create(ctx, &models.GiftCard{OrderID: j.OrderID, Amount: 500})
}

func (j RewardGiftCard) Failed(ctx context.Context, err error) error {
	slog.WarnContext(ctx, "Couldn't reward a gift card.", "order", j.OrderID, "error", err)

	return nil
}
```

<!-- `ShouldQueue` runs before the job is pushed, so a skipped event never reaches the queue. -->
`ShouldQueue`는 큐에 넣기 전에 실행되므로 건너뛴 이벤트는 큐에 도달하지 않습니다.

<a name="debouncing-listeners"></a>
<!-- ### Debouncing listeners -->
### Debouncing listeners

<!-- When an event fires repeatedly in quick succession, you may want to handle only the final occurrence. For example, a user who saves their profile five times in a minute should receive one confirmation email, not five. Listen for the [`model.Updated[models.User]`](models.md#events) event, and give the job a `DebounceFor` option and a `DebounceID` method that groups related events: -->
이벤트가 짧은 간격으로 반복되면 마지막 것만 처리하고 싶을 수 있습니다. 1분 동안 프로필을 다섯 번 저장해도 확인 이메일은 하나만 보내는 식입니다. [`model.Updated[models.User]`](models.md#events)를 수신하고, 잡에 `DebounceFor` 옵션을 설정하고 관련 이벤트를 묶는 `DebounceID` 메서드를 추가하세요.

```go
// listeners/send_profile_updated_email.go
package listeners

import (
	"context"
	"strconv"
	"time"

	"go.laravel.com/mail"
	"go.laravel.com/model"
	"go.laravel.com/queue"

	"app/mails"
	"app/models"
)

type SendProfileUpdatedEmail struct {
	User models.User `queue:"model"`
}

func QueueProfileUpdatedEmail(e model.Updated[models.User]) SendProfileUpdatedEmail {
	return SendProfileUpdatedEmail{User: e.Model}
}

func (SendProfileUpdatedEmail) JobOptions() queue.Options {
	return queue.Options{DebounceFor: time.Minute}
}

func (j SendProfileUpdatedEmail) DebounceID() string {
	return strconv.FormatInt(j.User.ID, 10)
}

func (j SendProfileUpdatedEmail) Handle(ctx context.Context) error {
	return mail.To(j.User).Send(ctx, mails.ProfileUpdated{User: j.User})
}
```

<!-- Each user now receives a single email one minute after their last update. Without `DebounceID`, every `SendProfileUpdatedEmail` job would replace the ones before it, across all users. To make sure the email still goes out when a user keeps saving, cap the wait with `MaxWait`: `queue.Options{DebounceFor: time.Minute, MaxWait: 5 * time.Minute}`. -->
이제 각 사용자는 마지막 업데이트로부터 1분 후에 이메일을 한 통 받습니다. `DebounceID`가 없으면 모든 사용자를 통틀어 각 `SendProfileUpdatedEmail` 작업이 앞선 작업들을 대체합니다. 사용자가 계속 저장하더라도 이메일이 발송되도록 하려면 `MaxWait`로 최대 대기 시간을 제한하세요: `queue.Options{DebounceFor: time.Minute, MaxWait: 5 * time.Minute}`.

<!-- The queue tracks debounced jobs in your default [cache](cache.md) store, so use a store that every server shares, like `database` or `redis`. To learn more about debouncing options, check out the queues guide's section on [debounced jobs](queues.md#debounced-jobs). -->
큐는 기본 [cache](cache.md) 저장소에서 디바운싱된 작업을 추적하므로, `database`나 `redis`처럼 모든 서버가 공유하는 저장소를 사용하세요. 디바운싱 옵션에 대해 자세히 알아보려면 큐 가이드의 [debounced jobs](queues.md#debounced-jobs) 섹션을 참고하세요.

<a name="database-transactions"></a>
<!-- ## Database transactions -->
## Database transactions

<!-- Events dispatched inside a [database transaction](database.md#transactions) wait until the outermost transaction commits before running their listeners. If the transaction rolls back, Laravel discards the pending events, so listeners never send receipts or read rows that were never saved. Outside a transaction, `Dispatch` runs listeners immediately. [Jobs](queues.md#jobs-and-database-transactions) and [broadcasts](broadcasting.md#delivery-and-transactions) also wait for transactions to commit. -->
[database transaction](database.md#transactions)에서 디스패치한 이벤트는 최외곽 트랜잭션 커밋까지 리스너 실행을 기다립니다. 롤백하면 Laravel이 대기 이벤트를 버리므로 저장되지 않은 행을 읽거나 영수증을 보내지 않습니다. 트랜잭션 밖에서는 `Dispatch`가 즉시 실행합니다. [Jobs](queues.md#jobs-and-database-transactions)와 [broadcasts](broadcasting.md#delivery-and-transactions)도 커밋을 기다립니다.

<!-- For example, this version of `PlaceOrder` saves an order and its payment together, and dispatches `OrderPlaced` only once both commit: -->
다음 `PlaceOrder`는 주문과 결제를 함께 저장하고 둘 다 커밋된 후에만 `OrderPlaced`를 디스패치합니다.

```go
// store/orders.go
package store

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"

	"app/events"
	"app/models"
)

func PlaceOrder(ctx context.Context, customer models.User, total int64) (models.Order, error) {
	order := models.Order{UserID: customer.ID, Total: total}
	err := db.Transaction(ctx, func(ctx context.Context) error {
		if err := model.Create(ctx, &order); err != nil {
			return err
		}

		payment := models.Payment{OrderID: order.ID, Amount: total}
		if err := model.Create(ctx, &payment); err != nil {
			return err
		}

		return event.Dispatch(ctx, events.OrderPlaced{
			OrderID: order.ID,
			Email:   customer.Email,
			Total:   total,
		})
	})

	return order, err
}
```

<!-- Inside the transaction, `Dispatch` returns `nil` immediately and holds the event until the commit. If a held listener fails after the commit, the order is already saved, so `db.Transaction` [reports](errors.md#reporting-and-carrying-on) the listener's error and returns `nil`. To learn more about work that waits for a commit, check out the database guide's section on [after-commit work](database.md#after-commit-work). -->
트랜잭션 내부에서 `Dispatch`는 즉시 `nil`을 반환하고 커밋할 때까지 이벤트를 보류합니다. 보류된 리스너가 커밋 후에 실패하면 주문은 이미 저장된 상태이므로, `db.Transaction`는 리스너의 오류를 [reports](errors.md#reporting-and-carrying-on)하고 `nil`을 반환합니다. 커밋을 기다리는 작업에 대해 자세히 알아보려면 데이터베이스 가이드의 [after-commit work](database.md#after-commit-work) 섹션을 참고하세요.

<!-- Dispatch with the `ctx` that `db.Transaction` passes to its function. A context from outside the function (like a handler's `r`) isn't in the transaction, so its dispatch runs the listeners at once, before the commit. -->
`db.Transaction`이 해당 함수에 전달하는 `ctx`로 이벤트를 디스패치하세요. 함수 외부의 컨텍스트(예: 핸들러의 `r`)는 트랜잭션에 속하지 않으므로, 이 컨텍스트로 디스패치하면 커밋 전에 리스너가 즉시 실행됩니다.

<a name="running-listeners-in-the-transaction"></a>
<!-- ### Running listeners in the transaction -->
### Running listeners in the transaction

<!-- Some listeners must take part in the transaction itself, like one that reserves stock and should succeed or roll back alongside the order. Register those listeners with `laravel.ListenAtDispatch`, so they run immediately when you dispatch the event instead of waiting for the commit: -->
재고를 예약하며 주문과 함께 성공하거나 롤백되어야 하는 리스너처럼, 일부 리스너는 트랜잭션 자체에 참여해야 합니다. 이러한 리스너는 `laravel.ListenAtDispatch`로 등록하여 커밋을 기다리는 대신 이벤트를 디스패치할 때 즉시 실행되도록 하세요:

```go
// listeners/reserve_stock.go
package listeners

import (
	"context"

	"go.laravel.com/model"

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
	laravel.ListenQueued(QueueReceipt),
}
```

<!-- The listener receives the dispatch's `ctx`, which is in the transaction, so its writes commit or roll back with the order. Its error fails `Dispatch`, and returning that error from the transaction's function rolls the transaction back. The event's other listeners still wait for the commit. Keep these listeners fast, because the transaction holds its row locks while they run. -->
리스너는 트랜잭션 안의 디스패치 `ctx`를 받으므로 쓰기도 주문과 함께 커밋되거나 롤백됩니다. 오류가 나면 `Dispatch`가 실패하고, 트랜잭션 함수가 이를 반환하면 롤백됩니다. 다른 리스너는 계속 커밋을 기다립니다. 실행 중 행 잠금이 유지되므로 이 리스너는 빠르게 처리하세요.

<!-- Some events belong inside the transaction as a whole, such as a `StockReserved` event whose every listener writes rows that must roll back with the order. To run every listener of an event at dispatch time, including those registered with `laravel.Listen`, give the event an `AtDispatch` method that returns `true`: -->
모든 리스너의 쓰기가 주문과 함께 롤백되어야 하는 `StockReserved`처럼 이벤트 전체가 트랜잭션에 속해야 할 때도 있습니다. `laravel.Listen`으로 등록한 리스너까지 디스패치 즉시 실행하려면 `true`를 반환하는 `AtDispatch`를 이벤트에 추가하세요.

```go
type StockReserved struct {
	OrderID int64
}

func (StockReserved) AtDispatch() bool {
	return true
}
```

<a name="testing-events"></a>
<!-- ## Testing events -->
## Testing events

<!-- When you test code that dispatches events, you usually want to check that it dispatched the right event, and test the listeners on their own. `eventtest.New` installs a fake in your test's application that records dispatched events instead of running their listeners. Pass it the test client, then make assertions on the fake it returns: -->
이벤트를 디스패치하는 코드를 테스트할 때는 올바른 이벤트가 발생했는지 확인하고 리스너는 따로 테스트하는 경우가 많습니다. `eventtest.New`는 리스너를 실행하는 대신 이벤트를 기록하는 가짜 구현을 설치합니다. 테스트 클라이언트를 전달하고 반환된 가짜 구현에서 검증하세요.

```go
// tests/feature/orders_test.go
package feature_test

import (
	"testing"

	"go.laravel.com/eventtest"

	"app/database/factories"
	"app/events"
	"app/tests"
)

func TestPlacingAnOrderDispatchesAnEvent(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	dispatched := eventtest.New(client)

	client.ActingAs(&user).
		PostJSON("/api/orders", map[string]any{"total": 2500}).
		AssertCreated()

	dispatched.AssertDispatched[events.OrderPlaced]()

	dispatched.AssertDispatched(func(e events.OrderPlaced) bool {
		return e.Email == user.Email && e.Total == 2500
	})

	dispatched.AssertDispatchedTimes[events.OrderPlaced](1)
}
```

<!-- You may also call `AssertNotDispatched`, which takes a type or a match function, and `AssertNothingDispatched()`. To inspect the recorded events directly, `dispatched.Dispatched[events.OrderPlaced]()` returns them in the order they were dispatched. -->
타입이나 일치 여부를 판단하는 함수를 받는 `AssertNotDispatched`와 `AssertNothingDispatched()`도 호출할 수 있습니다. 기록된 이벤트를 직접 확인할 수 있도록 `dispatched.Dispatched[events.OrderPlaced]()`는 이벤트를 디스패치된 순서대로 반환합니다.

<!-- The fake records model events too, including the `model.Created[models.User]` event of a user that a factory creates. Create the rows your test needs before you install the fake, as the test above does, so the fake records only what the request dispatched. Each test builds its own application with `tests.New`, so tests that run in parallel never see each other's events. -->
페이크는 팩토리가 생성한 사용자의 `model.Created[models.User]` 이벤트를 포함하여 모델 이벤트도 기록합니다. 위 테스트처럼 페이크를 설치하기 전에 테스트에 필요한 행을 생성하면 페이크는 요청이 디스패치한 이벤트만 기록합니다. 각 테스트는 `tests.New`로 자체 애플리케이션을 구성하므로 병렬로 실행되는 테스트는 서로의 이벤트를 볼 수 없습니다.

<a name="faking-selected-events"></a>
<!-- ### Faking selected events -->
### Faking selected events

<!-- To fake only specific events while all other events run their listeners as usual, name them with `eventtest.Only`: -->
특정 이벤트만 가짜로 대체하고 나머지는 평소처럼 실행하려면 `eventtest.Only`에 지정하세요.

```go
dispatched := eventtest.New(client,
	eventtest.Only(events.OrderPlaced{}, events.OrderCancelled{}),
)
```

<!-- To fake every event except specific ones, use `eventtest.Except` (`eventtest.New(client, eventtest.Except(events.OrderShipped{}))`). -->
특정 이벤트를 제외한 모든 이벤트를 페이크로 처리하려면 `eventtest.Except`(`eventtest.New(client, eventtest.Except(events.OrderShipped{}))`)를 사용하세요.

<a name="testing-a-listener"></a>
<!-- ### Testing a listener -->
### Testing a listener

<!-- To test a single listener without running the other listeners of the same event, call the listener with `client.Context()` and an event. The context carries the application under test, so the listener's queries run on the test's database, and fakes you install on the client (like the [mail fake](mail.md#testing)) apply to the listener too: -->
같은 이벤트의 다른 리스너를 실행하지 않고 단일 리스너를 테스트하려면 `client.Context()`와 이벤트를 전달하여 리스너를 호출하세요. 컨텍스트에는 테스트 대상 애플리케이션이 포함되므로 리스너의 쿼리는 테스트 데이터베이스에서 실행되며, 클라이언트에 설치한 페이크(예: [mail fake](mail.md#testing))도 리스너에 적용됩니다:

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
[`RefreshDatabase`](testing.md#refreshing-the-database)를 사용하면 테스트가 나중에 모두 롤백하더라도 애플리케이션 자체 트랜잭션이 커밋될 때 대기 리스너가 실행됩니다.

<a name="testing-queued-listeners"></a>
<!-- ### Testing queued listeners -->
### Testing queued listeners

<!-- A queued listener pushes a job. To verify that dispatching an event queued the listener's job, use the [queue fake](queues.md#faking-the-queue): -->
큐 리스너는 잡을 추가합니다. 이벤트 디스패치로 잡이 큐에 추가되었는지 확인하려면 [queue fake](queues.md#faking-the-queue)를 사용하세요.

```go
func TestPlacingAnOrderQueuesTheReceipt(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	queued := queuetest.New(client)

	client.ActingAs(&user).
		PostJSON("/api/orders", map[string]any{"total": 2500}).
		AssertCreated()

	queued.AssertPushed(func(job queuetest.Job[listeners.SendReceipt]) bool {
		return job.Job.Email == user.Email && job.Queue == "emails"
	})
}
```

<!-- Because the event fake keeps listeners from running at all, nothing reaches the queue when both fakes are installed. Use the queue fake on its own when you test queued listeners. -->
이벤트 페이크는 리스너가 아예 실행되지 않도록 하므로 두 페이크가 모두 설치되어 있으면 큐에 아무것도 전달되지 않습니다. 큐에 등록되는 리스너를 테스트할 때는 큐 페이크만 사용하세요.

<!-- To test the job's work (a release or a failure, for example), build the job with your function and run one attempt with [`client.Attempt`](queues.md#testing-a-job): -->
작업의 동작(예: 큐로 반환 또는 실패)을 테스트하려면 함수를 사용해 작업을 생성하고 [`client.Attempt`](queues.md#testing-a-job)로 한 번의 시도를 실행하세요:

```go
job := listeners.QueueReceipt(events.OrderPlaced{
	OrderID: 42,
	Email:   "taylor@example.com",
	Total:   2500,
})

client.Attempt(job).AssertSucceeded()
```
