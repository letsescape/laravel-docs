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
イベントはアプリケーションの各部分を疎結合にし、一つの操作から複数の副次的な処理を起動するための明快な方法です。顧客の注文時には、領収書のメール送信、監査ログの記録、倉庫への通知を行いたい場合があります。手順が増えるたびに注文ロジックを拡張する代わりに、`OrderPlaced` イベントをディスパッチし、独立したリスナで処理してください。

<!-- An event is a plain Rust struct, and a listener is an async function marked with `#[listener]`. Laravel discovers your listeners automatically when the application boots, so no manual registration is required. Models also dispatch [model events](models.md#events) when created, updated, or deleted, and [broadcasting](broadcasting.md) lets you push events to the browser over WebSockets. -->
イベントは通常のRust構造体で、リスナは `#[listener]` を付けた非同期関数です。Laravelはアプリケーションの起動時にリスナを自動検出するため、手動登録は不要です。モデルも作成、更新、削除時に[model events](models.md#events)をディスパッチし、[broadcasting](broadcasting.md)を使えばWebSocket経由でブラウザーにイベントを送れます。

<a name="defining-events"></a>
<!-- ## Defining events -->
## Defining events

<!-- An event is a struct that derives `Event`. New applications keep events in `src/events/`: -->
イベントは `Event` をderiveする構造体です。新しいアプリケーションではイベントを `src/events/` に配置します。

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
イベントは所有権を持つ値（`&str` ではなく `String` など）を格納するため、リスナーが必要とするデータはリクエストから借用せず、クローンまたはコピーしてください。

<a name="defining-listeners"></a>
<!-- ## Defining listeners -->
## Defining listeners

<!-- A listener is an async function annotated with `#[listener]`. Its first parameter is `Event<T>`, which dereferences to your event struct, and it returns either `()` or `laravel::Result<()>`. New applications keep listeners in `src/listeners/`. For example, this listener emails an `OrderReceipt` [mailable](mail.md#writing-mailables): -->
リスナは `#[listener]` を付けた非同期関数です。最初のパラメータはイベント構造体にデリファレンスされる `Event<T>` で、`()` または `laravel::Result<()>` を返します。新しいアプリケーションでは `src/listeners/` に配置します。たとえば、次のリスナは `OrderReceipt` の[mailable](mail.md#writing-mailables)をメール送信します。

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
HTTPハンドラーと同様に、リスナもイベントパラメータの後で、任意の順序で `Inject<T>` による[services](container.md)と `Section<T>` による[config sections](configuration.md#your-own-config-sections)を受け取れます。

<a name="discovering-tagged-listeners"></a>
<!-- ### Discovering tagged listeners -->
### Discovering tagged listeners

<!-- Laravel automatically discovers `#[listener]` functions in your application's `app` library crate. You may place them in any module as long as `src/lib.rs` declares the module so it is compiled. New applications declare `pub mod listeners` and mark listeners `pub` so tests can reference them directly. -->
Laravelはアプリケーションの `app` ライブラリクレートから `#[listener]` 関数を自動検出します。`src/lib.rs` で宣言してコンパイルされるようにすれば、どのモジュールにも配置できます。新しいアプリケーションでは `pub mod listeners` を宣言し、テストから直接参照できるようリスナを `pub` にします。

<!-- Packages opt into listener discovery inside their service provider's `register` method: -->
パッケージでは、サービスプロバイダの `register` メソッド内でリスナの検出を有効にします。

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.events().discover(env!("CARGO_CRATE_NAME"));
}
```

<!-- If your application's library crate is not named `app`, call `events.discover(env!("CARGO_CRATE_NAME"))` inside `with_events` in `src/app.rs`. -->
ライブラリクレート名が `app` でない場合、`src/app.rs` の `with_events` 内で `events.discover(env!("CARGO_CRATE_NAME"))` を呼び出してください。

<a name="registering-listeners"></a>
<!-- ### Registering listeners -->
### Registering listeners

<!-- To register a listener without `#[listener]` (for example, an inline closure or a function defined in another crate), call `events.listen` inside `with_events` in `src/app.rs`. Laravel infers the event type from the listener's first argument: -->
`#[listener]` を使わずにリスナー（たとえば、インラインクロージャや別のクレートで定義された関数）を登録するには、`src/app.rs` の `with_events` 内で `events.listen` を呼び出します。Laravel はリスナーの第1引数からイベントの型を推論します。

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
パッケージはサービスプロバイダの `register` メソッドで `app.events().listen(..)` を使い、リスナを手動登録できます。

<!--
> [!WARNING]
> Do not also pass a `#[listener]` function to `events.listen`, or it will run twice for every dispatch.
-->
> [!WARNING]
> `#[listener]` 関数を `events.listen` にも渡さないでください。渡すと、ディスパッチのたびに2回実行されます。

<a name="listing-listeners"></a>
<!-- ### Listing listeners -->
### Listing listeners

<!-- The `event:list` command lists every registered listener under its event, in the order the listeners run. It marks listeners that run [at dispatch](#running-listeners-in-the-transaction) and [queued listeners](#queued-listeners): -->
`event:list`コマンドは、登録されているすべてのリスナを、実行順にイベントごとに一覧表示します。イベントのディスパッチ時に実行されるリスナ（[at dispatch](#running-listeners-in-the-transaction)）とキューに登録されるリスナ（[queued listeners](#queued-listeners)）には印が付きます。

```shell
laravel event:list
```

<!-- Names are shortened to their last path segments. Pass `-vv` to show full paths, `--event` to show only events whose name contains some text, or `--json` to print the listeners as JSON: -->
名前はパスの最後のセグメントに短縮されます。`-vv`を渡すとフルパスが表示され、`--event`を渡すと名前に指定したテキストを含むイベントのみが表示され、`--json`を渡すとリスナがJSON形式で出力されます。

```shell
laravel event:list --event=OrderPlaced
```

<!-- A listener that appears twice runs twice, which `event:list` makes easy to spot. -->
2回表示されるリスナは2回実行されます。`event:list`を使うと、そのようなリスナを簡単に見つけられます。

<a name="dispatching-events"></a>
<!-- ## Dispatching events -->
## Dispatching events

<!-- Call `dispatch` on an event instance to notify its listeners. For example, given an `Order` [model](models.md), this function creates an order and dispatches `OrderPlaced`: -->
イベントインスタンスの `dispatch` を呼び出してリスナに通知します。たとえば、`Order` の[model](models.md)がある場合、次の関数は注文を作成して `OrderPlaced` をディスパッチします。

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
`dispatch` はイベントのリスナを順番に呼び出し、すべて終了すると完了します。

<!-- To determine whether an event has any registered listeners, you may use the `has_listeners` function: -->
イベントにリスナが登録されているかどうかを確認するには、`has_listeners`関数を使用できます。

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
リスナがエラーを返すと、残りのリスナはスキップされ、`dispatch` がそのエラーを返します。ハンドラーが `?` でエラーを伝播すると、[error response](errors.md)を返します。リスナの失敗によってリクエストを失敗させたくない場合は、エラーを返さず報告してください。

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
[database transaction](#database-transactions)内ではコミット後にリスナが実行されるため、リスナのエラーは `db::transaction` から返されます。

<a name="background-dispatch"></a>
<!-- ### Background dispatch -->
### Background dispatch

<!-- When a request does not need to wait for listeners to complete, call `dispatch_background`. It launches the listeners in a background task within the current process and returns immediately without `.await`: -->
リクエストがリスナの完了を待つ必要がなければ、`dispatch_background` を呼び出してください。現在のプロセス内のバックグラウンドタスクでリスナを起動し、`.await` なしで即座に返ります。

```rust
OrderPlaced {
    order_id: order.id,
    email: user.email.clone(),
    total,
}
.dispatch_background()?;
```

<!-- Because no caller awaits the task, Laravel [reports](errors.md) any listener errors automatically. Inside a [database transaction](#database-transactions), the background task starts only after the transaction commits, and a rollback discards it. During graceful shutdown, the server waits for in-flight background events up to `SERVER_SHUTDOWN_TIMEOUT`. -->
タスクを待機する呼び出し元がないため、Laravelはリスナのエラーを自動的に報告します（[reports](errors.md)）。[database transaction](#database-transactions)内ではコミット後にだけバックグラウンドタスクが開始され、ロールバックされると破棄されます。グレースフルシャットダウン時、サーバーは進行中のバックグラウンドイベントを `SERVER_SHUTDOWN_TIMEOUT` まで待機します。

<!--
> [!WARNING]
> Background events are kept only in memory and are not retried, so a crash or restart can lose them. For work that must complete reliably, use a [queued listener](#queued-listeners).
-->
> [!WARNING]
> バックグラウンドイベントはメモリ内にのみ保持され、再試行されないため、クラッシュや再起動によって失われる可能性があります。確実に完了する必要がある処理には、[queued listener](#queued-listeners) を使用してください。

<a name="queued-listeners"></a>
<!-- ## Queued listeners -->
## Queued listeners

<!-- When a listener performs slow work such as sending an email or calling a third-party API, run it on your [queue](queues.md) with `#[listener(queued)]`. Because the queue serializes the event until a worker processes it, the event must also derive `Queueable`: -->
メール送信や外部API呼び出しなど時間のかかる処理を行うリスナは、`#[listener(queued)]` を使って[queue](queues.md)で実行してください。ワーカーが処理するまでキューがイベントをシリアライズして保持するため、イベントは `Queueable` もderiveする必要があります。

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
イベントをディスパッチすると、イベントを含むジョブが投入され、[queue worker](queues.md#running-the-worker)がリスナを非同期実行します。キューを使わないリスナは引き続きインラインで実行されます。データベーストランザクション内では、他の[queued job](queues.md#database-transactions)と同様に、コミット後にだけジョブが投入されます。

<!-- Queued listeners behave like [jobs](queues.md#inside-a-job). After `Event<T>`, they may accept `Inject<T>` services, `Section<T>` config sections, and `&Attempt` to release, delete, or fail the job. Event fields may also hold [models](queues.md#models-in-jobs), which the worker reloads from the database before invoking the listener. If a model's row has been deleted by then, the worker deletes the job without invoking the listener, unless the listener has the `fail_when_missing_models` option. -->
キューリスナは[jobs](queues.md#inside-a-job)のように動作します。`Event<T>` の後に、`Inject<T>` のサービス、`Section<T>` の設定セクション、ジョブをキューに戻す、削除する、失敗させるための `&Attempt` を受け取れます。イベントのフィールドに[models](queues.md#models-in-jobs)を保持することもでき、ワーカーはリスナの呼び出し前にデータベースから再取得します。それまでにモデルの行が削除されていた場合、`fail_when_missing_models` オプションがなければ、ワーカーはリスナを呼び出さずにジョブを削除します。

<a name="queue-options"></a>
<!-- ### Queue options -->
### Queue options

<!-- `#[listener(queued, ..)]` supports all [`#[job]` options](queues.md#job-options) (including `queue`, `tries`, `backoff`, and `timeout`), as well as `connection` and `delay`: -->
`#[listener(queued, ..)]` は、すべての [`#[job]` options](queues.md#job-options)（`queue`、`tries`、`backoff`、`timeout` を含む）に加え、`connection` と `delay` もサポートしています。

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
Laravel はリスナーのモジュールパス（たとえば、`app::listeners::send_receipt`）を使ってキュー内のジョブを識別します。キューに入れられた未完了のジョブがまだ存在する可能性のあるリスナーの名前を変更したり、移動したりする前に、`name = "app::listeners::send_receipt"` を設定して互換性を維持してください。

<a name="listener-structs"></a>
<!-- ### Listener structs -->
### Listener structs

<!-- When a queued listener needs additional hooks beyond `handle`, place `#[listener(queued)]` on a unit struct's `impl` block. Implement an async `handle` function along with any of the optional hooks below (none take `self`): -->
キューリスナに `handle` 以外のフックが必要な場合は、ユニット構造体の `impl` ブロックに `#[listener(queued)]` を付けてください。非同期の `handle` 関数と、必要な任意のフックを実装します。どのフックも `self` を受け取りません。

<!--
| Function | Parameters | Purpose |
| --- | --- | --- |
| `handle` | `Event<T>`, plus services, config sections, and `&Attempt` | Executes the listener on the worker. |
| `failed` | `Event<T>`, `&laravel::Error`, plus services, config sections, and `&Attempt` | Cleans up when the job [fails permanently](queues.md#handling-failures). |
| `should_queue` | `&T` | Returns `false` to skip queueing the listener for this event. |
| `middleware` | `&T` | Returns [job middleware](queues.md#job-middleware) wrapping the listener. |
| `debounce_id` | `&T` | Groups [debounced](#debouncing-listeners) listener runs. |
-->
| 関数 | パラメーター | 目的 |
| --- | --- | --- |
| `handle` | `Event<T>`、およびサービス、設定セクション、`&Attempt` | ワーカー上でリスナーを実行します。 |
| `failed` | `Event<T>`、`&laravel::Error`、およびサービス、設定セクション、`&Attempt` | ジョブが[fails permanently](queues.md#handling-failures)ときにクリーンアップします。 |
| `should_queue` | `&T` | `false` を返すと、このイベントのリスナーをキューに入れる処理をスキップします。 |
| `middleware` | `&T` | リスナーをラップする [job middleware](queues.md#job-middleware) を返します。 |
| `debounce_id` | `&T` | [debounced](#debouncing-listeners) リスナーの実行をグループ化します。 |

<!-- For example, this listener awards a gift card for orders of $50 or more (`total` in cents) and logs a warning if all retries fail: -->
たとえば、次のリスナは50ドル以上の注文にギフトカードを付与し（`total` はセント単位）、すべての再試行に失敗した場合に警告を記録します。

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
`should_queue` はジョブの投入前に実行されるため、スキップされたリスナはキューに触れません。

<a name="debouncing-listeners"></a>
<!-- ### Debouncing listeners -->
### Debouncing listeners

<!-- When an event fires repeatedly in quick succession, you may want to handle only the final occurrence. For instance, a user saving their profile five times in a minute should receive one confirmation email, not five. Listen for the [`Updated<User>`](models.md#events) model event with `debounce_for` and a `debounce_id` that groups related events: -->
イベントが短時間に繰り返し発生した場合、最後のイベントだけを処理したいことがあります。たとえば、ユーザーが1分間に5回プロフィールを保存しても、確認メールは5通ではなく1通にすべきです。`debounce_for` と関連イベントをまとめる `debounce_id` を指定して、[`Updated<User>`](models.md#events)モデルイベントをリッスンしてください。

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
これで、各ユーザーは最後の更新から1分後に1通のメールを受け取ります。`debounce_id` がない場合、すべての `Updated<User>` イベントが、全ユーザーにわたって単一のデバウンスキーを共有することになります。ユーザーが継続的に保存し続けてもリスナーが確実に実行されるようにするには、`max_wait` で待機時間に上限を設定します: `#[listener(queued, debounce_for = 1.minutes(), max_wait = 5.minutes())]`。

<!-- Debounced jobs are tracked in your default [cache](cache.md) store, so use a shared store like `database` or `redis` when running multiple servers. You can learn more about debouncing options in the [debounced jobs](queues.md#debounced-jobs) documentation. -->
デバウンスされたジョブはデフォルトの [cache](cache.md) ストアで追跡されるため、複数のサーバーを実行する場合は `database` や `redis` などの共有ストアを使用してください。デバウンスのオプションについて詳しくは、[debounced jobs](queues.md#debounced-jobs) のドキュメントを参照してください。

<a name="database-transactions"></a>
<!-- ## Database transactions -->
## Database transactions

<!-- Events dispatched inside a [database transaction](database.md#transactions) wait until the outermost transaction commits before running their listeners. If the transaction rolls back, the pending events are discarded so listeners never send receipts or read uncommitted rows. Outside a transaction, `dispatch` runs listeners immediately. [Jobs](queues.md#database-transactions) and [broadcasts](broadcasting.md#delivery-and-transactions) also wait for transactions to commit. -->
[database transaction](database.md#transactions)内でディスパッチされたイベントは、最外側のトランザクションのコミットまでリスナを実行しません。ロールバック時は保留中のイベントを破棄するため、リスナが領収書を送信したり、未コミットの行を読み取ったりすることはありません。トランザクションの外では、`dispatch` は即座にリスナを実行します。[Jobs](queues.md#database-transactions)と[broadcasts](broadcasting.md#delivery-and-transactions)もコミットを待ちます。

<!-- For example, this version of `place_order` saves an order and its payment atomically and dispatches `OrderPlaced` only once both commit: -->
たとえば、次の `place_order` は注文と支払いをアトミックに保存し、両方がコミットされてから `OrderPlaced` をディスパッチします。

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
トランザクション内で `dispatch` は即座に `Ok` を返し、実行をコミット後に延期します。延期されたリスナがコミット後に失敗すると、`db::transaction` は `AfterCommitError` を返しますが、データベースの変更はコミット済みです。注文は保存されているため、トランザクションの再試行は避けてください。詳細は[database transactions](database.md#after-commit-work-from-business-logic)を参照してください。

<a name="running-listeners-in-the-transaction"></a>
<!-- ### Running listeners in the transaction -->
### Running listeners in the transaction

<!-- Some listeners must participate in the transaction itself, such as reserving inventory that should succeed or roll back alongside the order. Annotate those listeners with `#[listener(at_dispatch)]` so they run immediately when `dispatch` is called instead of waiting for commit: -->
注文と一緒に成功またはロールバックすべき在庫の確保など、一部のリスナはトランザクション自体に参加する必要があります。`#[listener(at_dispatch)]` を付けると、コミットを待たず `dispatch` の呼び出し時に即座に実行されます。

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
`dispatch` は戻る前に `at_dispatch` リスナを実行するため、その書き込みは外側のトランザクションとともにコミットまたはロールバックされます。`?` でエラーを伝播するとトランザクションはロールバックされます。他のリスナは引き続きコミットを待ちます。実行中は行ロックを保持するため、`at_dispatch` リスナは短時間で完了させてください。

<!-- To run every listener of an event at dispatch time, mark the event struct with `#[event(at_dispatch)]`. When registering a listener manually in `with_events`, call `events.listen_at_dispatch(reserve_stock)`. -->
イベントの全リスナをディスパッチ時に実行するには、イベント構造体に `#[event(at_dispatch)]` を付けます。`with_events` で手動登録するときは `events.listen_at_dispatch(reserve_stock)` を呼び出します。

<a name="testing-events"></a>
<!-- ## Testing events -->
## Testing events

<!-- When testing code that dispatches events, you typically want to assert that the expected event was dispatched while testing listeners separately. Call `event::fake()` to record dispatched events without executing their listeners, then run assertions on the returned fake: -->
イベントをディスパッチするコードのテストでは、通常、期待するイベントが送信されたことを検証し、リスナは別にテストします。`event::fake()` でリスナを実行せずにイベントを記録し、返されたfakeに対してアサーションを行ってください。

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
`assert_not_dispatched::<T>()`、`assert_not_dispatched_where`、`assert_nothing_dispatched()` も使えます。記録したイベントを直接調べるには、ディスパッチ順に返す `events.dispatched::<OrderPlaced>()` を使います。

<!-- The fake stays active for the lifetime of its handle; dropping the handle restores normal event dispatch. Each test application maintains an isolated fake, so concurrent tests never see each other's events. -->
fakeはハンドルの生存中に有効で、ハンドルをドロップすると通常のディスパッチに戻ります。テストアプリケーションごとに独立したfakeを維持するため、同時実行のテストで互いのイベントが見えることはありません。

<a name="faking-selected-events"></a>
<!-- ### Faking selected events -->
### Faking selected events

<!-- To fake only specific events while allowing all other events to run their listeners normally, chain `.only::<T>()` before exercising your application: -->
特定のイベントだけを偽装し、その他のイベントのリスナを通常どおり実行するには、アプリケーションの処理前に `.only::<T>()` をチェーンします。

```rust
let events = event::fake()
    .only::<OrderPlaced>()
    .only::<OrderCancelled>();
```

<!-- To fake every event except specific ones, chain `.except::<T>()` (for example, `event::fake().except::<OrderShipped>()`). -->
特定のイベントを除くすべてのイベントをフェイクするには、`.except::<T>()` をチェーンします（例: `event::fake().except::<OrderShipped>()`）。

<a name="testing-a-listener"></a>
<!-- ### Testing a listener -->
### Testing a listener

<!-- To test a single listener in isolation without running other listeners for the same event, pass the listener and event instance to `app.listener`. The listener resolves its injected services normally, so [swapped fakes](testing.md#swapping-services) and helpers like the [mail fake](mail.md#testing) work as expected: -->
同じイベントの他のリスナを実行せずに一つだけを独立してテストするには、リスナとイベントインスタンスを `app.listener` に渡します。注入されるサービスは通常どおり解決されるため、[swapped fakes](testing.md#swapping-services)や[mail fake](mail.md#testing)などのヘルパも期待どおり動作します。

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
`app.listener` はリスナが返したエラーを返します。キューリスナの場合、`app.listener` はジョブをキューに投入します。テストでは独自の `connection` を指定しても `sync` 接続を使うため、`app.listener` が返る前にジョブが実行されます。

<a name="testing-queued-listeners"></a>
<!-- ### Testing queued listeners -->
### Testing queued listeners

<!-- A queued listener pushes a `Queued<L>` job that dereferences to the event. To verify that dispatching an event queued the listener, use the [queue fake](queues.md#faking-the-queue): -->
キューリスナはイベントにデリファレンスされる `Queued<L>` ジョブを投入します。イベントのディスパッチでリスナがキューに入ったことを検証するには、[queue fake](queues.md#faking-the-queue)を使います。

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
`event::fake()` はリスナーの実行を完全に阻止するため、両方が有効な場合はキューに何も届きません。キューに登録されるリスナーをテストする場合は、`queue::fake()` を単独で使用してください。

<!-- To test how a single job attempt behaves (for instance, a release or failure), run the queued listener job directly with [`app.job`](queues.md#testing-a-job): -->
ジョブの1回の実行試行がどのように動作するか（たとえば、リリースや失敗）をテストするには、[`app.job`](queues.md#testing-a-job) を使用して、キューに登録されるリスナージョブを直接実行します:

```rust
app.job(Queued::<send_receipt>::new(OrderPlaced {
    order_id: 42,
    email: "taylor@example.com".into(),
    total: 2500,
}))
.await
.assert_succeeded();
```
