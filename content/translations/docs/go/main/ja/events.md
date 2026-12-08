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
アプリケーション内の1つのアクションが、ほかの複数のアクションを引き起こすことはよくあります。顧客が注文したら、顧客に領収書を送り、監査ログに注文を記録し、倉庫に通知する必要があります。注文処理のコードがこれらをすべて自分で行うと、処理を追加するたびにコードが膨らんでしまいます。代わりに、1つの `OrderPlaced` イベントをディスパッチすれば、各処理のリスナーがそれに反応します。注文処理のコードはリスナーの存在を知らないため、処理を追加するにはリスナーを追加するだけで済みます。

<!-- An event is a plain Go struct, and a listener is a function that takes one. Your application lists its listeners in `listeners.All`, and your code dispatches events with `event.Dispatch`. Your [models](models.md#events) dispatch events of their own when you create, update, or delete them. -->
イベントは通常の Go の構造体で、リスナーはそれを受け取る関数です。アプリケーションのリスナーは `listeners.All` に列挙し、コードから `event.Dispatch` でイベントをディスパッチします。[models](models.md#events) は、作成、更新、削除されると、それぞれ独自のイベントをディスパッチします。

<a name="defining-events"></a>
<!-- ## Defining events -->
## Defining events

<!-- An event is a struct that holds what its listeners need to know. Keep your events in an `events` package: -->
イベントは、リスナーが知る必要のある情報を保持する構造体です。イベントは `events` パッケージに配置します。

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
イベントにメソッドやタグは必要ありません。コマンドやテストからイベントをディスパッチした場合にもリスナーが動作するように、`*web.Request` ではなく、リスナーが必要とする ID や値をイベントにコピーしてください。

<!-- An event with a `BroadcastOn` method also reaches the browser when you dispatch it, before its listeners run. To learn more about sending events to the browser, check out the broadcasting guide's section on [dispatching broadcast events](broadcasting.md#dispatching-broadcast-events). -->
`BroadcastOn` メソッドを持つイベントは、ディスパッチすると、リスナーが実行される前にブラウザーにも届きます。ブラウザーへのイベント送信について詳しくは、ブロードキャストガイドの [dispatching broadcast events](broadcasting.md#dispatching-broadcast-events) のセクションをご覧ください。

<a name="defining-listeners"></a>
<!-- ## Defining listeners -->
## Defining listeners

<!-- A listener is a function that takes a context and an event, and returns an error. New applications keep their listeners in the `listeners` package. For example, this listener emails a receipt for each order, where `receipts.Send` stands for your own mail code: -->
リスナーは、コンテキストとイベントを受け取り、エラーを返す関数です。新しいアプリケーションでは、リスナーを `listeners` パッケージに配置します。たとえば、次のリスナーは注文ごとに領収書をメールで送信します。ここで、`receipts.Send` は独自のメール送信コードを表します。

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
ハンドラーが `r` を通じてアプリケーションのほかの部分にアクセスするのと同様に、リスナーは自身の `ctx` を通じてアクセスします。`ctx` を使ったクエリやモデルの書き込みはアプリケーションのデータベースで実行され、`config.From(ctx)` は設定を返し、[`services.From(ctx)`](structure.md#the-services-directory) は決済プロバイダーのクライアントなどの独自のサービスを返します。リスナーはイベントのディスパッチ時に使用されたコンテキストを受け取るため、リクエスト中は、[`auth.User`](authentication.md#retrieving-the-logged-in-user) がそのイベントをディスパッチしたユーザーを返します。

<a name="registering-listeners"></a>
<!-- ### Registering listeners -->
### Registering listeners

<!-- A listener runs only after you register it. New applications list their listeners in `listeners.All`, which `bootstrap.Options` passes to the application as `Listeners`. Wrap each function in `laravel.Listen`, which finds the event's type from the function's last argument: -->
リスナーは登録して初めて実行されます。新しいアプリケーションでは、リスナーを `listeners.All` に列挙し、`bootstrap.Options` がそれを `Listeners` としてアプリケーションに渡します。各関数を `laravel.Listen` でラップします。これは、関数の最後の引数からイベントの型を特定します。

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
1つのイベントには任意の数のリスナーを登録できます。リスナーは列挙した順に、1つずつ実行されます。

<a name="listening-for-several-events"></a>
<!-- ### Listening for several events -->
### Listening for several events

<!-- Sometimes one listener should react to several kinds of events, such as recording an audit entry for every change a user makes. When the event type of a listener is an interface, the listener receives every event that implements the interface. For example, if each of your auditable events has an `AuditEntry` method, one listener can record all of them: -->
ユーザーが行うすべての変更について監査エントリを記録する場合など、1つのリスナーで複数の種類のイベントに反応させたいことがあります。リスナーのイベント型がインターフェースの場合、そのリスナーは、そのインターフェースを実装するすべてのイベントを受け取ります。たとえば、監査対象の各イベントに `AuditEntry` メソッドがあれば、1つのリスナーですべてを記録できます。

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
`any` のリスナーは、アプリケーションがディスパッチするすべてのイベントを受け取ります。

<a name="listeners-from-packages"></a>
<!-- ### Listeners from packages -->
### Listeners from packages

<!-- A [package](packages.md) may react to your application's events too, such as greeting each new user with a quote. A package registers its listeners from its `Register` method with `app.Listeners`: -->
[package](packages.md) も、新しいユーザーを引用文で迎えるなど、アプリケーションのイベントに反応できます。パッケージは、`Register` メソッド内で `app.Listeners` を使ってリスナーを登録します。

```go
func (p *Inspire) Register(app *laravel.Registrar) error {
	app.Listeners(laravel.Listen(p.QuoteOnSignUp))

	return nil
}
```

<!-- A package's listeners run before the application's own listeners of the same event. -->
パッケージのリスナーは、同じイベントに対するアプリケーション自身のリスナーより先に実行されます。

<a name="dispatching-events"></a>
<!-- ## Dispatching events -->
## Dispatching events

<!-- To dispatch an event, pass the event to `event.Dispatch` with the request. For example, say your application has an `Order` model with `ID`, `Email`, and `Total` fields. This handler places an order and tells the rest of your application about the order: -->
イベントをディスパッチするには、リクエストとともにイベントを `event.Dispatch` に渡します。たとえば、アプリケーションに `ID`、`Email`、`Total` フィールドを持つ `Order` モデルがあるとします。このハンドラーは注文を行い、その注文についてアプリケーションの他の部分に通知します。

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
`Dispatch` はイベントのリスナーを1つずつ実行し、すべてが完了してから戻るため、訪問者はリスナーの処理が終わるまで待ちます。各リスナーは渡されたコンテキストを受け取るため、訪問者が離れると、ハンドラーのクエリと同様にリスナーのクエリも停止します。時間のかかる処理には、[queued listener](#queued-listeners) を使用してください。

<a name="failures"></a>
<!-- ### Failures -->
### Failures

<!-- When a listener returns an error, the event's remaining listeners don't run, and `Dispatch` returns that error. The handler above passes it to `web.Fail`, which responds with an [error](errors.md). The order is already saved, so to keep a failing listener from failing the request, report its error instead: -->
リスナーがエラーを返すと、そのイベントの残りのリスナーは実行されず、`Dispatch` はそのエラーを返します。上記のハンドラーはそのエラーを `web.Fail` に渡し、[error](errors.md) がレスポンスとして返されます。注文はすでに保存されているため、リスナーの失敗によってリクエストが失敗しないようにするには、代わりにそのエラーを報告します:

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
イベントはハンドラーだけのものではありません。[command](console.md)、ジョブ、またはアプリケーションのより深い層にあるコードは、リクエストの代わりに受け取った `ctx` を使ってイベントをディスパッチし、そのイベントのリスナーはハンドラーの場合と同じように実行されます。たとえば、このコマンドはインポートした注文の件数を通知します:

```go
func (ImportOrders) Run(ctx context.Context, c *console.Console) error {
	count := 0

	// Import the orders, counting them...

	return event.Dispatch(ctx, events.OrdersImported{Count: count})
}
```

<!-- If you dispatch inside a transaction, the listeners wait for the commit, as [Database transactions](#database-transactions) describes. -->
トランザクション内でディスパッチすると、[Database transactions](#database-transactions) で説明しているように、リスナーはコミットを待ちます。

<a name="dispatching-in-the-background"></a>
<!-- ### Dispatching in the background -->
### Dispatching in the background

<!-- Every listener runs while something waits for it, unless the listener is a [queued listener](#queued-listeners). For a listener that's quick but shouldn't hold up the visitor, such as one that pings an analytics service, you may dispatch the event as [background work](context.md#background-work) instead. The handler then returns without waiting for the listeners: -->
リスナーが [queued listener](#queued-listeners) でない限り、すべてのリスナーは何かがその完了を待っている間に実行されます。分析サービスに通知するリスナーなど、すぐに完了するものの訪問者を待たせるべきではないリスナーの場合は、代わりにイベントを [background work](context.md#background-work) としてディスパッチできます。そうすると、ハンドラーはリスナーを待たずに戻ります:

```go
placed := events.OrderPlaced{OrderID: order.ID, Email: order.Email, Total: order.Total}

r.Background(func(ctx context.Context) error {
	return event.Dispatch(ctx, placed)
})
```

<!-- Because nobody waits for the listeners, Laravel reports their errors. The server waits for background work when it [shuts down](lifecycle.md#shutting-down), but nothing stores the event, so a crash loses it, and nothing retries a failed listener. For work that must happen, use a queued listener. -->
リスナーの完了を待つものがないため、Laravel がそのエラーを報告します。サーバーは [shuts down](lifecycle.md#shutting-down) ときにバックグラウンド処理の完了を待ちますが、イベントはどこにも保存されないため、クラッシュすると失われ、失敗したリスナーが再試行されることもありません。必ず実行する必要がある処理には、キューに登録されるリスナーを使用してください。

<a name="database-transactions"></a>
<!-- ## Database transactions -->
## Database transactions

<!-- An event about a write should only go out once the write is saved. A listener that emails a receipt for an order that then rolls back sends a receipt for an order that doesn't exist. To prevent this, dispatch the event with the `ctx` that `db.Transaction` passes to its function. The listeners then wait until the outermost [transaction](database.md#transactions) commits, and a rollback discards them, so they see only committed rows. -->
書き込みに関するイベントは、その書き込みが保存されてから送信する必要があります。後でロールバックされる注文の領収書をメールで送信するリスナーは、存在しない注文の領収書を送信してしまいます。これを防ぐには、`db.Transaction` がその関数に渡す `ctx` を使ってイベントをディスパッチします。すると、リスナーは最も外側の [transaction](database.md#transactions) がコミットされるまで待機し、ロールバックされると破棄されるため、コミット済みの行だけを参照します。

<!-- For example, say your application also has a `Payment` model. This function creates an order and its payment together, and announces the order only once both are saved: -->
たとえば、アプリケーションに `Payment` モデルもあるとします。この関数は注文とその支払いを一緒に作成し、両方が保存されてから注文を通知します:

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
トランザクション内では、`Dispatch` はすぐに `nil` を返し、コミットまでイベントを保留します。保留されていたリスナーが失敗した時点では注文はすでに存在するため、`Transaction` はリスナーのエラーを [reports](errors.md#reporting-and-carrying-on) し、`nil` を返します。`orders.Place` を呼び出すハンドラーは、ほかのエラーと同様に、その関数のエラーを `web.Fail` に渡します:

```go
order, err := orders.Place(r, form.Email, form.Total)
if err != nil {
	return web.Fail(err)
}

return web.Created(order)
```

<!-- A dispatch with `r` inside the function, rather than its `ctx`, runs the listeners at once, before the commit, because `r` isn't in the transaction. To wait for the commit with work that isn't an event, use [`db.AfterCommit`](database.md#after-commit-work). -->
関数内でその `ctx` ではなく `r` を使ってディスパッチすると、`r` はトランザクション内にないため、コミット前にリスナーが即座に実行されます。イベントではない処理でコミットを待つには、[`db.AfterCommit`](database.md#after-commit-work) を使います。

<a name="running-listeners-in-the-transaction"></a>
<!-- ### Running listeners in the transaction -->
### Running listeners in the transaction

<!-- Some listeners belong inside the transaction. A listener that reserves stock for the order should succeed or fail with the order. Register such a listener with `laravel.ListenAtDispatch`. The listener then runs when you dispatch the event, instead of after the commit, and receives the dispatch's context, which is in the transaction: -->
トランザクション内で実行すべきリスナーもあります。注文の在庫を確保するリスナーは、注文とともに成功または失敗する必要があります。このようなリスナーは `laravel.ListenAtDispatch` で登録します。すると、リスナーはコミット後ではなく、イベントをディスパッチしたときに実行され、トランザクション内にあるディスパッチのコンテキストを受け取ります。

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
リスナーのクエリは、その `ctx` を使って実行し、書き込みが注文とともにコミットまたはロールバックされるようにします。リスナーのエラーは `Dispatch` を失敗させ、そのエラーをトランザクションから返すとトランザクションがロールバックされます。イベントのほかのリスナーは引き続きコミットを待ちます。これらのリスナーの実行中はトランザクションが行ロックを保持するため、短時間で処理を終えるようにしてください。トランザクションの外では、`laravel.Listen` で登録されたリスナーと同様に、イベントをディスパッチしたときにリスナーが実行されます。

<!-- Some events belong inside the transaction as a whole, such as a `StockReserved` event whose every listener writes rows that must roll back with the order. Rather than register each of its listeners with `ListenAtDispatch`, give the event an `AtDispatch` method that returns `true`: -->
すべてのリスナーが注文とともにロールバックされる必要のある行を書き込む `StockReserved` イベントのように、イベント全体をトランザクション内で処理すべき場合もあります。各リスナーを `ListenAtDispatch` で登録する代わりに、`true` を返す `AtDispatch` メソッドをイベントに追加します。

```go
type StockReserved struct {
	OrderID int64
}

func (StockReserved) AtDispatch() bool {
	return true
}
```

<!-- Every listener of `StockReserved` then runs when you dispatch the event, inside the transaction, including the listeners registered with `laravel.Listen`. An [event fake](#testing-events) records the event at once too, so a test sees it even when the transaction rolls back. -->
すると、`laravel.Listen` で登録されたリスナーも含め、`StockReserved` のすべてのリスナーが、イベントをディスパッチしたときにトランザクション内で実行されます。[event fake](#testing-events) もイベントを即座に記録するため、トランザクションがロールバックされてもテストでそのイベントを確認できます。

<a name="queued-listeners"></a>
<!-- ## Queued listeners -->
## Queued listeners

<!-- When a listener does slow work, such as sending an email or calling another service, run it on the [queue](queues.md) instead. A queued listener turns each event into a [job](queues.md#creating-jobs), which the queue stores until a worker runs it, so the visitor doesn't wait, and a failure retries. -->
リスナーがメールの送信や別のサービスの呼び出しなど、時間のかかる処理を行う場合は、代わりに [queue](queues.md) で実行します。キューに登録されるリスナーは各イベントを [job](queues.md#creating-jobs) に変換し、ワーカーが実行するまでキューがそれを保持するため、訪問者を待たせず、失敗時には再試行されます。

<!-- A queued listener has two parts. The first is a job, whose fields hold what the work needs and whose `Handle` method does the work. The second is a function that builds the job from the event. For example, this queued listener emails a receipt, where `receipts.Send` stands for your own mail code: -->
キューに登録されるリスナーは、2つの部分で構成されます。1つ目はジョブで、そのフィールドに処理に必要な情報を保持し、`Handle` メソッドで処理を実行します。2つ目は、イベントからジョブを作成する関数です。たとえば、次のリスナーはキューを使って領収書をメールで送信します。ここで、`receipts.Send` は独自のメール送信コードを表します。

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
`laravel.ListenQueued` で登録します。これは関数を受け取り、その引数からイベントの型を特定します。

```go
var All = []laravel.Listener{
	laravel.ListenQueued(QueueReceipt),
}
```

<!-- Dispatching `OrderPlaced` now pushes a `SendReceipt` job, and a [queue worker](queues.md#running-the-worker) runs it. The event's other listeners run in the dispatch as usual. You don't need to add the job to `jobs.All`, because Laravel adds the job of each queued listener to the queue's jobs. -->
これで、`OrderPlaced`をディスパッチすると`SendReceipt`ジョブが投入され、[queue worker](queues.md#running-the-worker)が実行します。イベントのほかのリスナーは、通常どおりディスパッチ時に実行されます。Laravelはキューに入れられる各リスナーのジョブをキューのジョブに追加するため、ジョブを`jobs.All`に追加する必要はありません。

<!-- The job is an ordinary job, so it may have everything a job has: [retries and timeouts](queues.md#job-options), a [`Failed` method](queues.md#handling-failures), [middleware](queues.md#job-middleware), and [debouncing](queues.md#debounced-jobs). The queue stores the job's fields as JSON, so copy the IDs and values that the work needs out of the event, as `QueueReceipt` does. When the event holds a model, put the model in a [model field](queues.md#models-in-jobs), and the worker reads the row again before `Handle` runs. -->
このジョブは通常のジョブなので、[retries and timeouts](queues.md#job-options)、[`Failed` method](queues.md#handling-failures)、[middleware](queues.md#job-middleware)、[debouncing](queues.md#debounced-jobs)など、ジョブが持つすべての機能を利用できます。キューはジョブのフィールドをJSONとして保存するため、`QueueReceipt`と同様に、処理に必要なIDや値をイベントからコピーしてください。イベントがモデルを保持している場合は、そのモデルを[model field](queues.md#models-in-jobs)に格納すると、ワーカーが`Handle`の実行前にその行を再度読み込みます。

<!-- An event dispatched [in a transaction](#database-transactions) pushes the job once the transaction commits, and a rollback drops it, so a worker never emails a receipt for an order that doesn't exist. If the queue can't take the job, the push's error becomes the listener's error. -->
[in a transaction](#database-transactions)でディスパッチされたイベントは、トランザクションがコミットされるとジョブを投入し、ロールバックされるとジョブを破棄するため、存在しない注文の領収書をワーカーがメールで送信することはありません。キューがジョブを受け入れられない場合、投入時のエラーがリスナーのエラーになります。

<a name="queue-options"></a>
<!-- ### Queue options -->
### Queue options

<!-- A receipt email might belong on an `emails` queue, with a few retries in case your mail provider is down. Give the job a `JobOptions` method to choose its queue, tries, backoff, and timeout, as for any job: -->
領収書メールは`emails`キューに入れ、メールプロバイダーのダウンに備えて数回のリトライを設定するとよいでしょう。ほかのジョブと同様に、ジョブに`JobOptions`メソッドを定義して、キュー、試行回数、バックオフ、タイムアウトを指定します。

```go
func (SendReceipt) JobOptions() queue.Options {
	return queue.Options{Queue: "emails", Tries: 3, Backoff: []time.Duration{time.Minute}}
}
```

<!-- To push the job to another connection, or to delay the job, call `Connection` and `Delay` on the listener when you register it in `listeners.All`: -->
ジョブを別の接続に投入する場合や、ジョブを遅延させる場合は、`listeners.All`でリスナーを登録するときに、そのリスナーの`Connection`と`Delay`を呼び出します。

```go
laravel.ListenQueued(QueueReceipt).Connection("reports").Delay(10 * time.Minute)
```

<!-- The queue stores the job under its type's name, such as `app/listeners.SendReceipt`. Before you move or rename a queued listener whose jobs may be waiting, give it a [`JobName`](queues.md#job-names) method that returns the old name. -->
キューは、`app/listeners.SendReceipt`などの型名でジョブを保存します。ジョブが待機している可能性のあるキューリスナーを移動したり名前を変更したりする前に、以前の名前を返す[`JobName`](queues.md#job-names)メソッドを定義してください。

<a name="skipping-the-queue"></a>
<!-- ### Skipping the queue -->
### Skipping the queue

<!-- Some events don't need the listener's work. For example, say your application gives a gift card for each order of $50 or more, where `Total` is in cents. Give the job a `ShouldQueue` method, and the listener pushes the job only when `ShouldQueue` returns `true`: -->
イベントによっては、リスナーの処理が不要な場合もあります。たとえば、アプリケーションが$50以上の注文ごとにギフトカードを付与し、`Total`の単位がセントであるとします。ジョブに`ShouldQueue`メソッドを定義すると、リスナーは`ShouldQueue`が`true`を返した場合にのみジョブを投入します。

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
`ShouldQueue`はジョブが投入される前に実行されるため、スキップされたイベントがキューに到達することはありません。トランザクション内では、トランザクションがコミットされると実行されます。

<a name="model-events"></a>
<!-- ## Model events -->
## Model events

<!-- Sometimes you want to react to a write without changing the code that makes the write, such as welcoming every new user however they signed up. After each write of one model, Laravel dispatches `model.Created`, `model.Updated`, or `model.Deleted` with the write's context, so a write inside a transaction holds its event for the commit. For example, this listener welcomes each new user: -->
登録方法にかかわらずすべての新規ユーザーを歓迎する場合など、書き込みを行うコードを変更せずに、書き込みに反応したいことがあります。Laravel は、1 つのモデルへの書き込みのたびに、その書き込みのコンテキストで `model.Created`、`model.Updated`、または `model.Deleted` をディスパッチします。そのため、トランザクション内での書き込みでは、コミットまでイベントが保留されます。たとえば、次のリスナーは新規ユーザーをそれぞれ歓迎します。

```go
func SendWelcomeEmail(ctx context.Context, e model.Created[models.User]) error {
	// Send the welcome email to e.Model.Email...
	return nil
}
```

<!-- To learn which writes dispatch model events, check out the models guide's section on [events](models.md#events). -->
どの書き込みでモデルイベントがディスパッチされるかについては、モデルガイドの [events](models.md#events) のセクションを参照してください。

<a name="testing-events"></a>
<!-- ## Testing events -->
## Testing events

<!-- When you test code that dispatches an event, you usually want to check that the code dispatched the right event, and test the listeners on their own. `eventtest.New` installs a fake in your test's application that records its events instead of running their listeners. Build the client, pass the client to `eventtest.New`, then make assertions on the fake. For example, this test places an order through your `/api/orders` route: -->
イベントをディスパッチするコードをテストする際は、通常、そのコードが正しいイベントをディスパッチしたことを確認し、リスナーは個別にテストしたいものです。`eventtest.New` は、リスナーを実行する代わりにイベントを記録するフェイクを、テストのアプリケーションに組み込みます。クライアントを作成し、そのクライアントを `eventtest.New` に渡してから、フェイクに対してアサーションを行います。たとえば、次のテストは `/api/orders` ルートを通じて注文を行います。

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
`AssertNotDispatched` は、指定した型のイベント、または条件に一致するイベントがディスパッチされなかったことを確認し、`AssertNothingDispatched()` はイベントが一切ディスパッチされなかったことを確認します。イベントを自分で調べるには、`dispatched.Dispatched[events.OrderPlaced]()` を使用すると、記録されたイベントがディスパッチされた順に返されます。

<!-- The fake records model events too, so `dispatched.AssertDispatched[model.Created[models.User]]()` checks that a user was created. Inside a transaction, the fake records an event once the transaction commits, so an event that rolled back isn't recorded. -->
フェイクはモデルイベントも記録するため、`dispatched.AssertDispatched[model.Created[models.User]]()` でユーザーが作成されたことを確認できます。トランザクション内では、トランザクションがコミットされた時点でフェイクがイベントを記録するため、ロールバックされたイベントは記録されません。

<!-- The fake also records the `model.Created` events of the rows your test creates with a [factory](factories.md). If you'd rather assert only on what the request dispatched, such as with `AssertNothingDispatched`, create the rows before you install the fake: -->
フェイクは、テストが [factory](factories.md) を使用して作成する行の `model.Created` イベントも記録します。`AssertNothingDispatched` を使用する場合など、リクエストがディスパッチしたものだけを対象にアサーションを行いたい場合は、フェイクを組み込む前に行を作成してください。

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
配送業者を呼び出すリスナーを持つイベントなど、一部のイベントだけをフェイクに置き換え、ほとんどのリスナーは実行する必要があるテストもあります。一部のイベントだけをフェイクに置き換えるには、`eventtest.Only` でそれらを指定します。それ以外のイベントではリスナーが実行され、フェイクには記録されません。

```go
dispatched := eventtest.New(client, eventtest.Only(events.OrderPlaced{}, events.OrderCancelled{}))
```

<!-- To fake every event except some, use `eventtest.Except`, as in `eventtest.New(client, eventtest.Except(events.OrderShipped{}))`. -->
一部を除くすべてのイベントをフェイクに置き換えるには、`eventtest.New(client, eventtest.Except(events.OrderShipped{}))` のように `eventtest.Except` を使用します。

<a name="testing-a-listener"></a>
<!-- ### Testing a listener -->
### Testing a listener

<!-- A listener is a function, so a test calls the listener with an event. Pass the listener `client.Context()`, which carries the application under test and, with `RefreshDatabase`, the test's transaction: -->
リスナーは関数なので、テストではイベントを渡してリスナーを呼び出します。リスナーには `client.Context()` を渡します。これにはテスト対象のアプリケーションが含まれ、`RefreshDatabase` を使用する場合はテストのトランザクションも含まれます。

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
[`RefreshDatabase`](testing.md#refreshing-the-database) を使用すると、コミットを待つリスナーも、アプリケーション自身のトランザクションがコミットされた時点で実行されます。その後、テストがすべてをロールバックする場合でも同様です。

<a name="testing-queued-listeners"></a>
<!-- ### Testing queued listeners -->
### Testing queued listeners

<!-- A queued listener pushes a job, so check the job with the [queue fake](queues.md#faking-the-queue). For example, this test checks that placing an order queues the receipt on the `emails` queue: -->
キューに入れられるリスナーはジョブを投入するので、[queue fake](queues.md#faking-the-queue) を使ってジョブを確認します。たとえば、次のテストでは、注文すると領収書が `emails` キューに入れられることを確認します。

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
イベントのフェイクはリスナーを実行せずにイベントを記録するため、キューには何も届きません。キューに入れられるリスナーをテストするときは、キューのフェイクを単独で使用してください。ジョブの処理をテストするには、ほかのジョブと同様に、自分の関数でジョブを作成し、[`client.Attempt`](queues.md#testing-a-job) でジョブを実行します。

```go
client.Attempt(listeners.QueueReceipt(events.OrderPlaced{OrderID: 42, Email: "taylor@example.com"})).AssertSucceeded()
```
