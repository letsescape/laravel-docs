<!-- # Broadcasting -->
# Broadcasting

- [Introduction](#introduction)
- [Configuration](#configuration)
- [Broadcasting events](#broadcasting-events)
    - [Channels](#channels)
    - [The payload](#the-payload)
    - [Custom broadcasts](#custom-broadcasts)
- [Authorizing subscriptions](#authorizing-subscriptions)
- [Receiving broadcasts](#receiving-broadcasts)
    - [Installing Echo](#installing-echo)
    - [Listening for events](#listening-for-events)
    - [Public and presence channels](#public-and-presence-channels)
    - [Client events](#client-events)
    - [Connection status](#connection-status)
- [Dispatch options](#dispatch-options)
- [One-off broadcasts](#one-off-broadcasts)
- [Queues and transactions](#delivery-and-transactions)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- In many modern web applications, WebSockets power realtime, live-updating user interfaces. When an order ships, a deploy finishes, or a teammate joins a room, your application can broadcast its [events](events.md) to the browser over a WebSocket connection instead of having the page poll your server for changes. -->
多くの現代的な Web アプリケーションでは、WebSocket がリアルタイムに更新する UI を支えています。注文の発送、デプロイの完了、チームメンバーの入室時に、ページがサーバーをポーリングする代わりに、WebSocket 接続で [events](events.md) をブラウザーにブロードキャストできます。

<!-- Imagine a customer keeping their order page open while the warehouse packs their shipment. When the order ships, your application dispatches an `OrderShipped` event, and its listeners email the tracking number. With broadcasting, the same event also reaches the customer's browser so the page displays the tracking number without a refresh. -->
倉庫で梱包中に顧客が注文ページを開いている状況を考えてください。発送時にアプリケーションが `OrderShipped` イベントをディスパッチし、リスナが追跡番号をメール送信します。ブロードキャストを使うと同じイベントが顧客のブラウザーにも届き、再読み込みせずに追跡番号を表示できます。

<!-- Laravel publishes broadcast events to a [Reverb](https://reverb.laravel.com) server, which maintains your users' WebSocket connections. Each event is published to one or more named channels, and each page subscribes to the channels it needs using Laravel Echo or Inertia's [live props](inertia.md#live-props). Anyone may subscribe to a public channel. Your application authorizes subscriptions to private channels and presence channels, where presence channels also inform subscribers who else is currently subscribed. -->
Laravel はユーザーの WebSocket 接続を維持する [Reverb](https://reverb.laravel.com) サーバーへイベントを発行します。各イベントは 1 つ以上の名前付きチャネルへ発行され、各ページは Laravel Echo や Inertia の [live props](inertia.md#live-props) で必要なチャネルを購読します。公開チャネルは誰でも購読できます。プライベートとプレゼンスの各チャネルはアプリケーションが購読を認可し、プレゼンスチャネルは現在ほかに誰が購読しているかも通知します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The `BROADCAST_CONNECTION` environment variable controls how Laravel publishes broadcasts: -->
`BROADCAST_CONNECTION` 環境変数は Laravel のブロードキャストの発行方法を制御します。

<!--
| Connection | Behavior |
| --- | --- |
| `reverb` | Publishes events to a Reverb server. |
| `log` | Writes each broadcast's event name, channels, and payload to the log instead of publishing. New applications use this for local development. |
| `discard` | Drops all broadcasts without logging. Selected when `BROADCAST_CONNECTION` is unset or empty. |
-->
| 接続 | 動作 |
| --- | --- |
| `reverb` | Reverb サーバーにイベントを配信します。 |
| `log` | 各ブロードキャストを配信する代わりに、そのイベント名、チャンネル、ペイロードをログに書き込みます。新しいアプリケーションでは、ローカル開発にこれを使用します。 |
| `discard` | ログを記録せずにすべてのブロードキャストを破棄します。`BROADCAST_CONNECTION` が未設定または空の場合に選択されます。 |

<!-- To broadcast events to a browser on your machine, you need a running Reverb server. For local development, Laravel includes one behind the `reverb` feature. Add `reverb` to the features your application already enables for `laravel-rust` in `Cargo.toml`: -->
ローカルのブラウザーへイベントを送るには、稼働中の Reverb サーバーが必要です。Laravel はローカル開発用に `reverb` 機能でサーバーを提供します。`Cargo.toml` の `laravel-rust` で有効にしている機能へ `reverb` を追加してください。

```toml
[dependencies]
laravel-rust = { version = "0.1", features = ["database-postgres", "redis", "sqs", "reverb"] }
```

<!-- Next, switch `BROADCAST_CONNECTION` to `reverb` and choose credentials in your `.env` file. The local Reverb server reads the same `REVERB_APP_ID`, `REVERB_APP_KEY`, and `REVERB_APP_SECRET` variables as the `reverb` broadcast connection, so values like these work for local development without extra setup: -->
次に、`BROADCAST_CONNECTION`を`reverb`に切り替え、`.env`ファイルで認証情報を設定します。ローカルのReverbサーバーは、`reverb`ブロードキャスト接続と同じ`REVERB_APP_ID`、`REVERB_APP_KEY`、`REVERB_APP_SECRET`変数を読み取るため、次のような値を使えば、追加の設定なしでローカル開発を行えます。

```ini
BROADCAST_CONNECTION=reverb
REVERB_APP_ID=my-app
REVERB_APP_KEY=my-key
REVERB_APP_SECRET=my-secret
REVERB_HOST=localhost
REVERB_PORT=8080
REVERB_SCHEME=http
```

<!-- Keep `REVERB_APP_SECRET` on the server. The browser only needs the application key. -->
`REVERB_APP_SECRET` はサーバーに保持してください。ブラウザーにはアプリケーションキーだけが必要です。

<!-- Start the local Reverb server with the `reverb:start` command: -->
`reverb:start` コマンドでローカル Reverb サーバーを起動します。

```shell
laravel reverb:start
```

<!-- To learn more about configuring and running the local server, check out the [WebSockets guide](websockets.md). In production, use Laravel Cloud's managed [Reverb server](https://laravel.com/cloud/docs/resources/websockets) instead of running `reverb:start`. -->
ローカルサーバーの設定と実行については [WebSockets guide](websockets.md) を参照してください。本番では `reverb:start` の代わりに Laravel Cloud のマネージド [Reverb server](https://laravel.com/cloud/docs/resources/websockets) を使います。

<!-- Laravel delivers broadcasts through your [queue](queues.md). For events to reach the browser locally, your application, a [queue worker](queues.md#running-the-worker), and `laravel reverb:start` all need to be running. Because `laravel dev` starts your application, queue worker, and Vite, run `laravel reverb:start` in a separate terminal alongside `laravel dev`. You may choose a dedicated queue connection or queue name using `BROADCAST_QUEUE_CONNECTION` and `BROADCAST_QUEUE`, which default to your application's default queue connection and queue. If a broadcast needs to reach browsers without waiting for a worker, you may [publish it immediately](#delivery-and-transactions). -->
Laravel は [queue](queues.md) でブロードキャストを配信します。ローカルでブラウザーに届かせるには、アプリケーション、[queue worker](queues.md#running-the-worker)、`laravel reverb:start` がすべて稼働している必要があります。`laravel dev` はアプリケーション、キューワーカー、Vite を起動するため、別のターミナルで `laravel reverb:start` を `laravel dev` と並行して実行してください。`BROADCAST_QUEUE_CONNECTION` と `BROADCAST_QUEUE` で専用接続やキュー名を選べ、デフォルトはアプリケーションの既定の接続とキューです。ワーカーを待たず配信するには、[publish it immediately](#delivery-and-transactions) で即時発行できます。

<a name="broadcasting-events"></a>
<!-- ## Broadcasting events -->
## Broadcasting events

<!-- Any [event](events.md#defining-events) can be broadcast by listing its channels in the `#[event(broadcast(..))]` attribute. For example, this `OrderShipped` event broadcasts on a private channel for its order: -->
どの [event](events.md#defining-events) も、`#[event(broadcast(..))]` 属性にチャネルを列挙してブロードキャストできます。次の `OrderShipped` イベントは注文用のプライベートチャネルへ送ります。

```rust
use laravel::event::Event;

#[derive(Event)]
#[event(broadcast(private = "orders.{order_id}"))]
pub struct OrderShipped {
    pub order_id: i64,
    pub tracking_number: String,
    pub(crate) internal_note: String,
}
```

<!-- Dispatch the event as you normally would, for example from the handler that marks the order as shipped: -->
通常どおりイベントをディスパッチします。たとえば、注文を発送済みにするハンドラーからディスパッチします。

```rust
use crate::events::OrderShipped;

OrderShipped {
    order_id: 42,
    tracking_number: "TRACK-123".into(),
    internal_note: "Packed by warehouse B".into(),
}
.dispatch()
.await?;
```

<!-- This publishes an `OrderShipped` event to the `private-orders.42` channel with `order_id` and `tracking_number` in its payload. Any [listeners](events.md#defining-listeners) registered for the event still run as usual. -->
`order_id` と `tracking_number` をペイロードに含む `OrderShipped` イベントを `private-orders.42` チャネルへ発行します。登録済みの [listeners](events.md#defining-listeners) は通常どおり実行されます。

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- Use `public`, `private`, or `presence` to choose each channel's visibility, and repeat them to broadcast on multiple channels. Each `{field}` placeholder is replaced with the value of that field on the event, including private fields. A [model](models.md) field formats as its route key so your [channel authorization callback](#authorizing-subscriptions) can bind the model again: -->
`public`、`private`、`presence` で公開範囲を選び、複数チャネルに送る場合は繰り返し指定します。各 `{field}` は非公開フィールドも含め、イベントの該当フィールドの値に置換されます。[model](models.md) フィールドはルートキーとして整形されるため、[channel authorization callback](#authorizing-subscriptions) でモデルを再びバインドできます。

```rust
use laravel::event::Event;

use crate::models::Order;

#[derive(Event)]
#[event(broadcast(
    name = "order.shipped",
    private = "orders.{order}",
    private = "users.{user_id}",
    public = "shipping",
))]
pub struct OrderShipped {
    pub order: Order,
    pub user_id: i64,
}
```

<!-- Use private channels for user-specific or order-specific updates, since anyone can subscribe to a public channel. -->
パブリックチャンネルは誰でも購読できるため、ユーザー固有または注文固有の更新にはプライベートチャンネルを使用してください。

<!-- By default, an event broadcasts under its struct name (like `OrderShipped`). You may override this with the `name` option. When [listening for events](#listening-for-events) in Echo, prefix any custom name containing dots with a leading dot (for example, `'.order.shipped'`). -->
デフォルトでは、イベントはその構造体名（`OrderShipped`など）でブロードキャストされます。`name`オプションでこの名前を上書きできます。Echoで[listening for events](#listening-for-events)際は、ドットを含むカスタム名の先頭にドットを付けてください（例：`'.order.shipped'`）。

<a name="the-payload"></a>
<!-- ### The payload -->
### The payload

<!-- Laravel builds the broadcast payload from the event's `pub` fields and omits private and `pub(crate)` fields. Every `pub` field included in the payload must implement `Serialize`. You may also rename or exclude individual `pub` fields using attributes: -->
Laravel はイベントの `pub` フィールドからペイロードを作り、非公開フィールドと `pub(crate)` は除外します。含めるすべての `pub` フィールドは `Serialize` の実装が必要です。属性で個別の `pub` フィールドを改名・除外することもできます。

```rust
use laravel::event::Event;

#[derive(Event)]
#[event(broadcast(private = "orders.{order_id}"))]
pub struct OrderShipped {
    pub order_id: i64,
    #[event(rename = "trackingNumber")]
    pub tracking_number: String,
    #[event(skip)]
    pub warehouse: String,
    pub(crate) internal_note: String,
}
```

<!-- In this example, `order_id` and `trackingNumber` are sent to the browser, while `warehouse` and `internal_note` are omitted. -->
この例では `order_id` と `trackingNumber` を送り、`warehouse` と `internal_note` を除外します。

<!-- Every subscriber on the channel receives the same payload, so only include data that every authorized subscriber is allowed to see. -->
全購読者が同じペイロードを受け取るため、認可済みの全員に公開できるデータだけを含めてください。

<a name="custom-broadcasts"></a>
<!-- ### Custom broadcasts -->
### Custom broadcasts

<!-- When the attribute isn't flexible enough, for example when you need a custom payload shape or want to broadcast only under certain conditions, mark the event with `#[event(broadcast)]` and implement the `Broadcast` trait. Implement `broadcast_on` to return the channels, and optionally implement `broadcast_with` for the payload, `broadcast_as` for the event name, and `broadcast_when` to conditionally skip broadcasting: -->
カスタムのペイロード構造が必要な場合や、特定の条件下でのみブロードキャストしたい場合など、属性では十分な柔軟性が得られない場合は、イベントに`#[event(broadcast)]`を付け、`Broadcast`トレイトを実装してください。チャンネルを返す`broadcast_on`を実装し、必要に応じて、ペイロード用の`broadcast_with`、イベント名用の`broadcast_as`、条件に応じてブロードキャストをスキップするための`broadcast_when`を実装します。

```rust
use laravel::broadcast::{Broadcast, Channel};
use laravel::event::Event;
use serde_json::{Value, json};

#[derive(Event)]
#[event(broadcast)]
pub struct OrderUpdated {
    pub order_id: i64,
    pub status: String,
    notify: bool,
}

impl Broadcast for OrderUpdated {
    fn broadcast_on(&self) -> laravel::Result<Vec<Channel>> {
        Ok(vec![Channel::private(format!("orders.{}", self.order_id))?])
    }

    fn broadcast_with(&self) -> laravel::Result<Value> {
        Ok(json!({ "id": self.order_id, "status": self.status }))
    }

    fn broadcast_when(&self) -> bool {
        self.notify
    }
}
```

<!-- `broadcast_with` must return a JSON object. When `broadcast_when` returns `false`, Laravel skips the broadcast while still running the event's listeners. To push updated values to Inertia's live props, implement `broadcast_props` as covered in the [Inertia guide](inertia.md#broadcast-new-values). -->
`broadcast_with` は JSON オブジェクトを返す必要があります。`broadcast_when` が `false` を返すと配信をスキップしますが、リスナは実行します。Inertia の live props へ更新値を送るには [Inertia guide](inertia.md#broadcast-new-values) のように `broadcast_props` を実装します。

<a name="authorizing-subscriptions"></a>
<!-- ## Authorizing subscriptions -->
## Authorizing subscriptions

<!-- Before a browser can subscribe to a private or presence channel, Echo sends an authorization request to your application to verify that the current user may listen. New applications register their channels in `src/routes/channels.rs`, which `src/app.rs` passes to `routing.channels` to serve Echo's requests at `POST /broadcasting/auth`. Each channel pairs a pattern with an authorization callback that accepts the same arguments as a [handler](handlers.md), including `Authenticated<User>`, `Auth<User>`, `Inject<T>`, `Params`, and models. -->
ブラウザーがプライベートチャンネルやプレゼンスチャンネルを購読する前に、Echoはアプリケーションに認可リクエストを送信し、現在のユーザーがリッスンできるかどうかを確認します。新規アプリケーションでは、チャンネルを`src/routes/channels.rs`に登録します。`src/app.rs`がこれを`routing.channels`に渡し、`POST /broadcasting/auth`でEchoからのリクエストを処理します。各チャンネルは、パターンと認可コールバックを組み合わせたものです。このコールバックは、`Authenticated<User>`、`Auth<User>`、`Inject<T>`、`Params`、モデルなど、[handler](handlers.md)と同じ引数を受け取ります。

<!-- For example, suppose your application has an `Order` [model](models.md) and each user has a `team_id` column. The following channel definitions allow signed-in users to subscribe to their own orders and to their team's presence channel: -->
たとえば、アプリケーションに`Order`[model](models.md)があり、各ユーザーに`team_id`カラムがあるとします。次のチャンネル定義では、サインイン済みのユーザーが自分の注文と所属チームのプレゼンスチャンネルを購読できます。

```rust
use laravel::broadcast::{Channels, Member};
use laravel::prelude::*;
use serde_json::json;

use crate::models::{Order, User};

pub fn routes(channel: &mut Channels) {
    channel.private("orders.{order}", order);
    channel.presence("teams.{team}", team);
}

async fn order(order: Order, user: Authenticated<User>) -> bool {
    order.user_id == user.id
}

async fn team(Params(team): Params<i64>, user: Authenticated<User>) -> laravel::Result<Option<Member>> {
    if user.team_id != team {
        return Ok(None);
    }

    Ok(Some(Member::new(
        user.id.to_string(),
        json!({ "id": user.id, "name": user.name }),
    )?))
}
```

<!-- Extracting `Authenticated<User>` denies guests with a `403` response automatically without calling your callback or redirecting to a login page. If a channel needs to inspect optional authentication state instead, extract `Auth<User>`. -->
`Authenticated<User>` の抽出は、コールバックやログインへのリダイレクトなしでゲストを `403` で拒否します。任意の認証状態を確認する場合は `Auth<User>` を抽出してください。

<!-- A private channel callback returns `true` to authorize the subscription or `false` to deny it. A presence channel callback returns `Some(Member)` with the member data visible to other subscribers on the channel, or `None` to deny the subscription. Only include member fields that every subscriber on the channel may see. -->
プライベートチャネルのコールバックは `true` で許可し、`false` で拒否します。プレゼンスチャネルはほかの購読者へ公開するメンバーデータを含む `Some(Member)`、拒否する場合は `None` を返します。全購読者に見せられるフィールドだけを含めてください。

<!-- Channel patterns omit the `private-` or `presence-` prefix, and each `{parameter}` matches a single dot-separated segment. Browsers cannot subscribe to any private or presence channel that has not been registered. -->
パターンでは `private-` や `presence-` の接頭辞を省略し、各 `{parameter}` はドット区切りの 1 セグメントと一致します。未登録のプライベートやプレゼンスチャネルは購読できません。

<!-- Callbacks bind models like handlers do, matching each [route parameter](models.md#route-model-binding) by name so `order: Order` reads `{order}`. As with nested routes, `teams.{team}.orders.{order}` scopes the order to that team. If no matching row exists or a parameter fails to parse, Laravel rejects the subscription with a `403` response without calling your callback: -->
コールバックはハンドラーと同様、[route parameter](models.md#route-model-binding) を名前で照合し、`order: Order` が `{order}` を読むようにモデルをバインドします。ネストしたルートと同様、`teams.{team}.orders.{order}` は注文をチームに限定します。該当行がない場合やパラメータの解析失敗時は、コールバックを呼ばず `403` で拒否します。

```rust
use laravel::broadcast::Channels;
use laravel::prelude::*;

use crate::models::{Order, Team, User};

pub fn routes(channel: &mut Channels) {
    channel.private("teams.{team}.orders.{order}", team_order);
}

async fn team_order(team: Team, order: Order, user: Authenticated<User>) -> bool {
    user.team_id == team.id && order.user_id == user.id
}
```

<!-- New applications include a sample `example-channel` in `src/routes/channels.rs` that returns `true`; replace it with your own channels. -->
新しいアプリケーションの `src/routes/channels.rs` には `true` を返す `example-channel` があります。独自のチャネルに置き換えてください。

<!--
> [!WARNING]
> Registering a channel does not require authentication on its own. A callback that returns `true` without checking the user allows guests to subscribe as well.
-->
> [!WARNING]
> チャンネルを登録するだけでは、認証は必須になりません。ユーザーを確認せずに`true`を返すコールバックでは、ゲストも購読できます。

<a name="receiving-broadcasts"></a>
<!-- ## Receiving broadcasts -->
## Receiving broadcasts

<!-- In the browser, [Laravel Echo](https://github.com/laravel/echo) subscribes to channels and listens for events. Echo provides React hooks that integrate cleanly with Laravel's React frontend. -->
ブラウザーでは [Laravel Echo](https://github.com/laravel/echo) がチャネルを購読し、イベントを受信します。Laravel の React フロントエンドと自然に統合できる React フックを提供します。

<!-- If a page only needs to reload or update its Inertia props when an event arrives, use [live props](inertia.md#live-props) instead of writing Echo listeners by hand. -->
イベント到着時に Inertia props の再読み込みや更新だけが必要なら、Echo リスナを手書きする代わりに [live props](inertia.md#live-props) を使います。

<a name="installing-echo"></a>
<!-- ### Installing Echo -->
### Installing Echo

<!-- Reverb speaks the Pusher protocol, so install Echo's React package alongside `laravel-echo` and `pusher-js`: -->
Reverb は Pusher プロトコルを使うため、Echo の React パッケージを `laravel-echo` と `pusher-js` とともにインストールします。

```shell
npm install @laravel/echo-react laravel-echo pusher-js
```

<!-- Echo reads the Reverb server's address from Vite's environment variables. Your application's `.env` file exposes these values to Vite so the browser can connect (sharing only the application key, never the secret): -->
Echo は Vite の環境変数から Reverb のアドレスを読みます。アプリケーションの `.env` はブラウザーが接続できるよう値を Vite に公開します。共有するのはアプリケーションキーだけで、シークレットは決して公開しません。

```ini
VITE_REVERB_APP_KEY="${REVERB_APP_KEY}"
VITE_REVERB_HOST="${REVERB_HOST}"
VITE_REVERB_PORT="${REVERB_PORT}"
VITE_REVERB_SCHEME="${REVERB_SCHEME}"
```

<!-- Next, configure Echo once at the top of `resources/js/app.tsx`: -->
次に `resources/js/app.tsx` の先頭で Echo を一度設定します。

```js
import { configureEcho } from '@laravel/echo-react';

configureEcho({
    broadcaster: 'reverb',
    namespace: false,
});
```

<!-- By default, Echo prefixes event names with `App.Events`, which Laravel Rust's events do not use. Setting `namespace: false` disables that prefix so you can listen for events by the exact name they broadcast with, like `'OrderShipped'`. -->
デフォルトでは、Echo はイベント名に `App.Events` というプレフィックスを付けますが、Laravel Rust のイベントではこのプレフィックスを使用しません。`namespace: false` を設定すると、このプレフィックスが無効になり、`'OrderShipped'` のように、ブロードキャスト時の正確な名前でイベントをリッスンできます。

<!-- Finally, rebuild your assets with `npm run build`, or run `laravel dev` during local development. -->
最後に、`npm run build` でアセットを再ビルドするか、ローカル開発中は `laravel dev` を実行してください。

<a name="listening-for-events"></a>
<!-- ### Listening for events -->
### Listening for events

<!-- Call `useEcho` in a component with the channel name, event name, and a callback. Echo authorizes the private channel subscription automatically and leaves the channel when the component unmounts: -->
コンポーネントでチャネル名、イベント名、コールバックを渡して `useEcho` を呼びます。Echo がプライベートチャネルの購読を自動認可し、アンマウント時に退出します。

```js
import { useEcho } from '@laravel/echo-react';

export function OrderStatus({ order }) {
    useEcho(`orders.${order.id}`, 'OrderShipped', (event) => {
        console.log(event.tracking_number);
    });

    // ...
}
```

<!-- The callback receives the event's payload. To listen for multiple events on the same channel, pass an array of event names: -->
コールバックはイベントのペイロードを受け取ります。同じチャネルで複数イベントを受信するには、名前の配列を渡します。

```js
useEcho(`orders.${order.id}`, ['OrderShipped', 'OrderCancelled'], (event) => {
    console.log(event.order_id);
});
```

<!-- In TypeScript, pass a type parameter to type the event payload: -->
TypeScript では型パラメータを渡してペイロードの型を指定します。

```ts
type OrderShippedPayload = {
    order_id: number;
    tracking_number: string;
};

useEcho<OrderShippedPayload>(`orders.${order.id}`, 'OrderShipped', (event) => {
    console.log(event.tracking_number);
});
```

<!-- `useEcho` also returns helpers to pause listening, resume listening, or leave the channel early: -->
`useEcho` は受信の停止・再開、早期退出用のヘルパも返します。

```js
const { stopListening, listen, leaveChannel } = useEcho(
    `orders.${order.id}`,
    'OrderShipped',
    (event) => {
        console.log(event.tracking_number);
    },
);

// Stop listening without leaving the channel...
stopListening();

// Start listening again...
listen();

// Leave the channel...
leaveChannel();
```

<!--
> [!WARNING]
> Even with `namespace: false`, Echo converts dots inside an event name into backslashes. Prefix any event name that contains dots with a leading dot (for example, `'.order.shipped'` or `'.export.progress'`) so Echo uses the name as written.
-->
> [!WARNING]
> `namespace: false` を設定していても、Echo はイベント名に含まれるドットをバックスラッシュに変換します。Echo が記述どおりの名前を使用するように、ドットを含むイベント名には先頭にドットを付けてください（例：`'.order.shipped'` または `'.export.progress'`）。

<a name="public-and-presence-channels"></a>
<!-- ### Public and presence channels -->
### Public and presence channels

<!-- `useEcho` subscribes to private channels by default. To subscribe to a public channel, use `useEchoPublic`: -->
`useEcho` はデフォルトでプライベートチャネルを購読します。公開チャネルには `useEchoPublic` を使います。

```js
import { useEchoPublic } from '@laravel/echo-react';

useEchoPublic('deploys', 'DeployFinished', (event) => {
    console.log(event.environment);
});
```

<!-- Presence channels also track who is currently subscribed. Subscribe with `useEchoPresence`, then attach `here`, `joining`, and `leaving` callbacks to the channel. `here` receives the list of members already present, while `joining` and `leaving` receive a single member as users arrive or depart. Each member object matches the `Member` payload returned by your channel authorization callback: -->
プレゼンスチャネルは現在の購読者も追跡します。`useEchoPresence` で購読し、`here`、`joining`、`leaving` を接続します。`here` は既存メンバーの一覧を、`joining` と `leaving` は入退室する 1 人のメンバーを受け取ります。各オブジェクトは認可コールバックの `Member` ペイロードと一致します。

```js
import { useEffect, useState } from 'react';
import { useEchoPresence } from '@laravel/echo-react';

export function TeamMembers({ team }) {
    const [members, setMembers] = useState([]);
    const { channel } = useEchoPresence(`teams.${team.id}`);

    useEffect(() => {
        channel()
            ?.here((members) => setMembers(members))
            .joining((member) => setMembers((members) => [...members, member]))
            .leaving((member) =>
                setMembers((members) =>
                    members.filter((other) => other.id !== member.id),
                ),
            );
    }, [channel]);

    return members.map((member) => <span key={member.id}>{member.name}</span>);
}
```

<a name="client-events"></a>
<!-- ### Client events -->
### Client events

<!-- Sometimes a browser needs to notify other browsers directly without hitting your application server, such as showing a "typing" indicator. Send client events through Reverb with `whisper` and receive them with `listenForWhisper`. Client events work on private and presence channels: -->
「入力中」の表示など、アプリケーションサーバーを経由せず他のブラウザーへ直接通知したい場合があります。`whisper` で Reverb 経由のクライアントイベントを送り、`listenForWhisper` で受信します。プライベートとプレゼンスチャネルで利用できます。

```js
import { useEffect } from 'react';
import { useEchoPresence } from '@laravel/echo-react';

export function MessageBox({ team, user }) {
    const { channel } = useEchoPresence(`teams.${team.id}`);

    useEffect(() => {
        channel()?.listenForWhisper('typing', (event) => {
            console.log(`${event.name} is typing...`);
        });
    }, [channel]);

    const typing = () => channel()?.whisper('typing', { name: user.name });

    return <textarea onChange={typing} />;
}
```

<a name="connection-status"></a>
<!-- ### Connection status -->
### Connection status

<!-- To display whether the browser is connected to Reverb, call `useConnectionStatus`. It returns `connected`, `connecting`, `reconnecting`, `disconnected`, or `failed`: -->
Reverb への接続状態を表示するには `useConnectionStatus` を使います。`connected`、`connecting`、`reconnecting`、`disconnected`、`failed` のいずれかを返します。

```js
import { useConnectionStatus } from '@laravel/echo-react';

export function ConnectionIndicator() {
    const status = useConnectionStatus();

    return <div>Connection: {status}</div>;
}
```

<a name="dispatch-options"></a>
<!-- ## Dispatch options -->
## Dispatch options

<!-- Often, the browser that triggered an action already reflects the change and doesn't need to receive the broadcast. To exclude the current user's browser tab, dispatch the event with `broadcast::event` and call `to_others`: -->
操作元のブラウザーはすでに変更を反映済みで、配信を受ける必要がない場合がよくあります。現在のタブを除外するには、`broadcast::event` でディスパッチし `to_others` を呼びます。

```rust
use laravel::broadcast;

use crate::events::OrderShipped;

broadcast::event(OrderShipped {
    order_id: 42,
    tracking_number: "TRACK-123".into(),
    internal_note: "Packed by warehouse B".into(),
})
.to_others()
.await?;
```

<!-- `to_others` reads the socket ID from the request's `X-Socket-ID` header and excludes only that browser tab, leaving the user's other open tabs subscribed. If the request does not include a socket ID, `to_others` broadcasts to everyone. -->
`to_others` は `X-Socket-ID` ヘッダーからソケット ID を読み、該当タブだけを除外します。ユーザーのほかのタブは購読を続けます。ID がない場合、`to_others` は全員に送信します。

<!-- To send the `X-Socket-ID` header automatically on every Inertia request (including pages without a [live prop](inertia.md#live-props)), register a socket ID resolver alongside `configureEcho` in `resources/js/app.tsx`: -->
[live prop](inertia.md#live-props) のないページも含め、すべての Inertia リクエストで `X-Socket-ID` を自動送信するには、`resources/js/app.tsx` の `configureEcho` とともにソケット ID リゾルバを登録します。

```js
import { socketId } from '@inertiajs/react';
import { configureEcho, echo } from '@laravel/echo-react';

configureEcho({
    broadcaster: 'reverb',
    namespace: false,
});

socketId.resolveUsing(() => echo().socketId());
```

<!-- When making requests with `fetch`, read the socket ID from Echo's `useSocketId` hook and pass it in the `X-Socket-ID` header. Outside a request (for example, inside a queued job), you may exclude a specific socket directly with `except_socket("123.456")`. -->
`fetch` でリクエストを送信する場合は、Echo の `useSocketId` フックからソケット ID を取得し、`X-Socket-ID` ヘッダーで渡してください。リクエストの外部（例えば、キューに入れられたジョブ内）では、`except_socket("123.456")` を使用して特定のソケットを直接除外できます。

<!-- `broadcast::event` dispatches the event and runs its listeners like `dispatch`, with these additional options: -->
`broadcast::event` は、`dispatch` と同様にイベントをディスパッチしてそのリスナーを実行し、さらに次のオプションを利用できます：

<!--
| Method | Effect |
| --- | --- |
| `to_others()` | Excludes the browser tab that sent the current request. |
| `except_socket(id)` | Excludes the given socket ID. |
| `via(name)` | Publishes through the named broadcast connection. |
| `on_connection(name)`, `on_queue(name)` | Delivers the broadcast through the given queue connection or queue. |
-->
| メソッド | 効果 |
| --- | --- |
| `to_others()` | 現在のリクエストを送信したブラウザーのタブを除外します。 |
| `except_socket(id)` | 指定されたソケット ID を除外します。 |
| `via(name)` | 指定された名前のブロードキャスト接続を通じて発行します。 |
| `on_connection(name)`, `on_queue(name)` | 指定されたキュー接続またはキューを通じてブロードキャストを配信します。 |

<a name="one-off-broadcasts"></a>
<!-- ## One-off broadcasts -->
## One-off broadcasts

<!-- Some messages don't warrant a dedicated event struct, such as progress updates from a long-running export. You may publish directly to a channel by passing an event name and payload. For example, a job exporting a report can broadcast its progress using its `export_id`: -->
長時間のエクスポートの進捗など、専用構造体が不要なメッセージもあります。名前とペイロードを渡してチャネルに直接発行できます。レポートのエクスポートジョブは `export_id` を使って進捗を送信できます。

```rust
use laravel::broadcast;
use serde_json::json;

broadcast::private(format!("exports.{export_id}"))
    .send("export.progress", json!({ "percent": 75 }))
    .await?;
```

<!-- `broadcast::public`, `broadcast::private`, and `broadcast::presence` take the channel name without its prefix. `send` delivers through the queue as broadcast events do, while `send_now` publishes immediately. Both support all of the [dispatch options](#dispatch-options). Because the event name above contains dots, listen for it in Echo with a leading dot: `'.export.progress'`. -->
`broadcast::public`、`broadcast::private`、`broadcast::presence` は接頭辞なしのチャネル名を受け取ります。`send` はキューで配信し、`send_now` は即時発行します。両方ともすべての [dispatch options](#dispatch-options) に対応します。上の名前にはドットがあるため、Echo では先頭にドットを付けた `'.export.progress'` で受信してください。

<!-- One-off broadcasts do not dispatch an application event, so no listeners run. -->
単発のブロードキャストはアプリケーションイベントをディスパッチしないため、リスナは実行されません。

<a name="delivery-and-transactions"></a>
<!-- ## Queues and transactions -->
## Queues and transactions

<!-- Dispatching a broadcast event prepares its channels and payload, then pushes a job onto your queue to publish them. If Reverb is temporarily unreachable, the job retries automatically. If Reverb rejects the broadcast (for example, due to an invalid `REVERB_APP_SECRET`), the job fails immediately with Reverb's error message. Inside a [database transaction](events.md#database-transactions), the broadcast waits until the transaction commits, and a rollback discards it so browsers never receive updates for rolled-back data. -->
ブロードキャストイベントをディスパッチすると、チャネルとペイロードが準備され、それらを配信するためのジョブがキューに追加されます。Reverb に一時的に接続できない場合、ジョブは自動的に再試行されます。Reverb がブロードキャストを拒否した場合（たとえば、`REVERB_APP_SECRET` が無効な場合）、ジョブは Reverb のエラーメッセージとともに即座に失敗します。[database transaction](events.md#database-transactions) 内では、ブロードキャストはトランザクションがコミットされるまで待機し、ロールバックされると破棄されるため、ロールバックされたデータの更新がブラウザに届くことはありません。

<!-- To publish without using the queue, add `immediately` to the `broadcast` attribute. Dispatching then publishes right away and returns any Reverb error directly. Inside a transaction, the broadcast still waits for the commit, and `db::transaction` returns any publish failure as an `AfterCommitError`: -->
キューを使用せずに配信するには、`broadcast` 属性に `immediately` を追加します。これにより、ディスパッチ時に即座に配信され、Reverb のエラーが発生した場合はそのエラーが直接返されます。トランザクション内では、ブロードキャストは引き続きコミットを待機し、配信に失敗すると、`db::transaction` はその失敗を `AfterCommitError` として返します:

```rust
use laravel::event::Event;

#[derive(Event)]
#[event(broadcast(public = "orders", immediately))]
pub struct OrderShipped {
    pub order_id: i64,
}
```

<!-- Most applications should leave broadcasting on the queue so a Reverb outage doesn't fail incoming requests. Reach for `immediately` only when an update must reach browsers without waiting for a queue worker. -->
多くのアプリケーションでは Reverb 障害でリクエストが失敗しないよう、キューで配信すべきです。ワーカーを待たずに届ける必要がある場合だけ `immediately` を使ってください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Call `broadcast::fake()` in a test to record broadcasts in memory instead of publishing them. The event's listeners still run as normal: -->
テストで `broadcast::fake()` を呼ぶと実際に発行せずメモリに記録します。リスナは通常どおり実行されます。

```rust
use laravel::broadcast;
use laravel::testing::prelude::*;

use crate::events::OrderShipped;

#[laravel::test]
async fn shipping_an_order_broadcasts_it(_app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();

    OrderShipped {
        order_id: 42,
        tracking_number: "TRACK-123".into(),
        internal_note: "Packed by warehouse B".into(),
    }
    .dispatch()
    .await?;

    broadcasts.assert_broadcasted_where::<OrderShipped>(|event| {
        event.channels == ["private-orders.42"]
            && event.payload["tracking_number"] == "TRACK-123"
            && event.payload.get("internal_note").is_none()
    });

    Ok(())
}
```

<!-- The broadcast fake also provides `assert_broadcasted`, `assert_broadcasted_times`, `assert_not_broadcasted`, and `assert_nothing_broadcasted`. To inspect a one-off broadcast, look it up by event name: -->
fake は `assert_broadcasted`、`assert_broadcasted_times`、`assert_not_broadcasted`、`assert_nothing_broadcasted` も提供します。単発のブロードキャストはイベント名で検索します。

```rust
use serde_json::json;

let records = broadcasts.broadcast_named("export.progress");

assert_eq!(records[0].channels, ["private-exports.42"]);
assert_eq!(records[0].payload, json!({ "percent": 75 }));
```

<!-- An [event fake](events.md#testing-events) records the event without broadcasting it, so use `broadcast::fake()` on its own when testing broadcasts. -->
[event fake](events.md#testing-events) は配信せずイベントを記録するため、配信のテストには `broadcast::fake()` を単独で使ってください。
