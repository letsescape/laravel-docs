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
| `discard` | Drops all broadcasts without logging. Selected when `BROADCAST_CONNECTION` is unset. |
-->
| 接続 | 動作 |
| --- | --- |
| `reverb` | Reverb サーバーにイベントを配信します。 |
| `log` | 各ブロードキャストのイベント名、チャンネル、ペイロードを、配信する代わりにログに書き込みます。新しいアプリケーションでは、ローカル開発にこれを使用します。 |
| `discard` | ログを記録せずにすべてのブロードキャストを破棄します。`BROADCAST_CONNECTION` が未設定の場合に選択されます。 |

<!-- Only a Reverb server can sign subscriptions, so with `log` or `discard`, Laravel refuses every subscription to a private or presence channel with a `403`, even when your callback allows it. To try private channels in the browser, run Reverb locally and switch to the `reverb` connection. -->
サブスクリプションに署名できるのは Reverb サーバーだけなので、`log` または `discard` を使用している場合、コールバックで許可していても、Laravel はプライベートチャネルまたはプレゼンスチャネルへのすべてのサブスクリプションを `403` で拒否します。ブラウザでプライベートチャネルを試すには、Reverb をローカルで実行し、`reverb` 接続に切り替えてください。

<!-- To broadcast events to a browser on your machine, you need a running Reverb server. Laravel includes a local Reverb server through the `reverb:start` command. First, switch `BROADCAST_CONNECTION` to `reverb` and choose credentials in your `.env` file. The local Reverb server reads the same `REVERB_APP_ID`, `REVERB_APP_KEY`, and `REVERB_APP_SECRET` variables as the `reverb` broadcast connection, so values like these work for local development without extra setup: -->
自分のマシン上のブラウザにイベントをブロードキャストするには、稼働中の Reverb サーバーが必要です。Laravel には、`reverb:start` コマンドで起動できるローカルの Reverb サーバーが含まれています。まず、`BROADCAST_CONNECTION` を `reverb` に切り替え、`.env` ファイルで認証情報を設定してください。ローカルの Reverb サーバーは、`reverb` ブロードキャスト接続と同じ `REVERB_APP_ID`、`REVERB_APP_KEY`、`REVERB_APP_SECRET` 変数を読み取るため、次のような値を使えば、追加の設定なしでローカル開発に利用できます。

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

<!-- Any [event](events.md#defining-events) can be broadcast by giving it a `BroadcastOn` method that returns its channels. For example, this `OrderShipped` event in your application's `events` package broadcasts on a private channel for its order: -->
チャネルを返す `BroadcastOn` メソッドを追加すると、どの [event](events.md#defining-events) でもブロードキャストできます。例えば、アプリケーションの `events` パッケージにある次の `OrderShipped` イベントは、その注文のプライベートチャネルにブロードキャストします：

```go
package events

import (
	"fmt"

	"go.laravel.com/broadcast"
)

type OrderShipped struct {
	OrderID        int64  `json:"order_id"`
	TrackingNumber string `json:"tracking_number"`
	InternalNote   string `json:"-"`
}

func (e OrderShipped) BroadcastOn() []broadcast.Channel {
	return []broadcast.Channel{broadcast.Private(fmt.Sprintf("orders.%d", e.OrderID))}
}
```

<!-- Dispatch the event as you normally would, for example from the handler that marks the order as shipped: -->
通常どおりイベントをディスパッチします。たとえば、注文を発送済みにするハンドラからディスパッチします。

```go
package orders

import (
	"go.laravel.com/event"
	"go.laravel.com/web"

	"app/events"
)

func Ship(r *web.Request) *web.Response {
	// Ship the order...

	err := event.Dispatch(r, events.OrderShipped{
		OrderID:        42,
		TrackingNumber: "TRACK-123",
		InternalNote:   "Packed by warehouse B",
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
```

<!-- This publishes an `OrderShipped` event to the `private-orders.42` channel with `order_id` and `tracking_number` in its payload. Any [listeners](events.md#defining-listeners) registered for the event still run as usual. Laravel broadcasts the event before it runs the listeners, and a failed broadcast doesn't stop them, so a Reverb outage doesn't cost the customer their tracking email. `event.Dispatch` still returns the broadcast's error, joined with any listener's. -->
このコードは `order_id` と `tracking_number` をペイロードに含めて、`private-orders.42` チャネルに `OrderShipped` イベントを発行します。イベントに登録した [listeners](events.md#defining-listeners) も通常どおり実行されます。Laravel はリスナを実行する前にイベントをブロードキャストし、失敗してもリスナを停止しません。そのため、Reverb の障害によって顧客への追跡番号メールが失われることはありません。`event.Dispatch` はブロードキャストのエラーを、リスナのエラーと合わせて返します。

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- Use `broadcast.Public`, `broadcast.Private`, or `broadcast.Presence` to choose each channel's visibility. Each takes the channel's name without the `private-` or `presence-` prefix. To broadcast on multiple channels, such as the order's own channel, its customer's channel, and a public shipping board, return each of them: -->
`broadcast.Public`、`broadcast.Private`、`broadcast.Presence` で各チャネルの公開範囲を選択します。各関数は `private-` や `presence-` の接頭辞を除いたチャネル名を受け取ります。注文自体のチャネル、顧客のチャネル、公開の配送ボードなど、複数のチャネルにブロードキャストするには、それぞれを返します：

```go
type OrderShipped struct {
	OrderID int64 `json:"order_id"`
	UserID  int64 `json:"user_id"`
}

func (e OrderShipped) BroadcastOn() []broadcast.Channel {
	return []broadcast.Channel{
		broadcast.Private(fmt.Sprintf("orders.%d", e.OrderID)),
		broadcast.Private(fmt.Sprintf("users.%d", e.UserID)),
		broadcast.Public("shipping"),
	}
}
```

<!-- Use private channels for user-specific or order-specific updates, since anyone can subscribe to a public channel. Separate the parts of a channel's name with dots (`orders.42`), since a name may only contain letters, digits, and `_ - = @ , . ;`. -->
パブリックチャネルは誰でも購読できるため、ユーザー固有または注文固有の更新にはプライベートチャネルを使用してください。チャネル名に使用できるのは英字、数字、`_ - = @ , . ;` のみなので、チャネル名の各部分はドット（`orders.42`）で区切ってください。

<a name="the-payload"></a>
<!-- ### The payload -->
### The payload

<!-- Laravel builds the broadcast payload from the event's JSON encoding, so the event's `json` tags decide what the browser receives. A tag renames a field, `json:"-"` omits it, and unexported fields are never sent: -->
Laravel はイベントの JSON エンコード結果からブロードキャストのペイロードを構築するため、イベントの `json` タグがブラウザーの受け取る内容を決めます。タグはフィールド名を変更し、`json:"-"` はフィールドを除外します。エクスポートされていないフィールドは送信されません：

```go
type OrderShipped struct {
	OrderID        int64  `json:"order_id"`
	TrackingNumber string `json:"trackingNumber"`
	Warehouse      string `json:"-"`
	internalNote   string
}
```

<!-- In this example, `order_id` and `trackingNumber` are sent to the browser, while `Warehouse` and `internalNote` are omitted. -->
この例では `order_id` と `trackingNumber` がブラウザーに送信され、`Warehouse` と `internalNote` は除外されます。

<!-- Every subscriber on the channel receives the same payload, so only include data that every authorized subscriber is allowed to see. -->
全購読者が同じペイロードを受け取るため、認可済みの全員に公開できるデータだけを含めてください。

<a name="custom-broadcasts"></a>
<!-- ### Custom broadcasts -->
### Custom broadcasts

<!-- Sometimes the event's fields aren't the right payload, or you want to broadcast only under certain conditions. Laravel looks for a few optional methods on the event: `BroadcastWith` returns the payload, `BroadcastAs` returns the event name, and `BroadcastWhen` returns `false` to skip broadcasting: -->
イベントのフィールドが適切なペイロードではない場合や、特定の条件でのみブロードキャストしたい場合があります。Laravel は、イベントにいくつかのオプションのメソッドがあるかを確認します。`BroadcastWith` はペイロードを返し、`BroadcastAs` はイベント名を返し、`BroadcastWhen` はブロードキャストをスキップするために `false` を返します。

```go
package events

import (
	"fmt"

	"go.laravel.com/broadcast"
)

type OrderUpdated struct {
	OrderID int64
	Status  string
	Notify  bool
}

func (e OrderUpdated) BroadcastOn() []broadcast.Channel {
	return []broadcast.Channel{broadcast.Private(fmt.Sprintf("orders.%d", e.OrderID))}
}

func (e OrderUpdated) BroadcastWith() any {
	return map[string]any{"id": e.OrderID, "status": e.Status}
}

func (e OrderUpdated) BroadcastAs() string {
	return "order.updated"
}

func (e OrderUpdated) BroadcastWhen() bool {
	return e.Notify
}
```

<!-- `BroadcastWith` must return a value that encodes as a JSON object. When `BroadcastWhen` returns `false`, or `BroadcastOn` returns no channels, Laravel skips the broadcast while still running the event's listeners. By default, an event broadcasts under its type's name (like `OrderUpdated`). When [listening for events](#listening-for-events) in Echo, prefix any custom name containing dots with a leading dot (`'.order.updated'`). -->
`BroadcastWith` は、JSON オブジェクトとしてエンコードされる値を返す必要があります。`BroadcastWhen` が `false` を返すか、`BroadcastOn` がチャネルを一つも返さない場合、Laravel はブロードキャストをスキップしますが、イベントのリスナーは引き続き実行します。デフォルトでは、イベントはその型名（`OrderUpdated` など）でブロードキャストされます。Echo で [listening for events](#listening-for-events) 際は、ドットを含むカスタム名の先頭にドットを付けてください（`'.order.updated'`）。

<!-- To push updated values to Inertia's live props, give the event a `BroadcastProps` method, as covered in the [Inertia guide](inertia.md#broadcast-new-values). The props travel with the payload, so every subscriber receives them too. -->
更新された値を Inertia のライブ props にプッシュするには、[Inertia guide](inertia.md#broadcast-new-values) で説明されているように、イベントに `BroadcastProps` メソッドを追加してください。props はペイロードとともに送信されるため、すべての購読者もそれらを受け取ります。

<a name="authorizing-subscriptions"></a>
<!-- ## Authorizing subscriptions -->
## Authorizing subscriptions

<!-- Before a browser can subscribe to a private or presence channel, Echo sends an authorization request to your application to verify that the current user may listen. New applications register their channels in `routes/channels.go`, which `bootstrap/app.go` passes as `Routes.Channels` to serve Echo's requests at `POST /broadcasting/auth`. Each channel pairs a pattern with an authorization callback that receives the request, so the callback may read the signed-in user and the channel's parameters as a [handler](handlers.md) would. -->
ブラウザーがプライベートチャネルやプレゼンスチャネルを購読する前に、Echo はアプリケーションに認可リクエストを送り、現在のユーザーが受信可能か確認します。新しいアプリケーションは `routes/channels.go` にチャネルを登録し、`bootstrap/app.go` がそれを `Routes.Channels` として渡して、`POST /broadcasting/auth` で Echo のリクエストを処理します。各チャネルはパターンと、リクエストを受け取る認可コールバックを組み合わせます。そのため、コールバックは [handler](handlers.md) と同様に、ログインユーザーとチャネルのパラメータを読み取れます。

<!-- For example, suppose your application has an `Order` [model](models.md) and each user has a `TeamID` field. The following channel definitions allow users to subscribe to their own orders and to their team's presence channel: -->
たとえば、アプリケーションに `Order` [model](models.md) があり、各ユーザーに `TeamID` フィールドがあるとします。次のチャネル定義では、ユーザーは自分の注文と所属チームのプレゼンスチャネルを購読できます。

```go
package routes

import (
	"strconv"

	"go.laravel.com/broadcast"
	"go.laravel.com/model"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/models"
)

func Channels(channel *routing.Channels) {
	channel.Private("orders.{order}", order)
	channel.Presence("teams.{team}", team)
}

func order(r *web.Request, user *models.User) (bool, error) {
	order, err := model.FromRoute[models.Order](r, "order")
	if err != nil {
		return false, err
	}

	return order.UserID == user.ID, nil
}

func team(r *web.Request, user *models.User) (*broadcast.Member, error) {
	if strconv.FormatInt(user.TeamID, 10) != r.PathValue("team") {
		return nil, nil
	}

	return &broadcast.Member{
		ID:   strconv.FormatInt(user.ID, 10),
		Info: map[string]any{"id": user.ID, "name": user.Name},
	}, nil
}
```

<!-- Laravel rejects unauthenticated guests with a `403` before running your callback, so `user` is never `nil`. A private channel callback returns `true` to authorize the subscription or `false` to deny it. A presence channel callback returns a `*broadcast.Member` with the member data visible to other subscribers on the channel, or `nil` to deny the subscription. Only include member fields that every subscriber on the channel may see, and take them from the signed-in user, never from the request's input. -->
Laravel はコールバックを実行する前に、未認証のゲストを `403` で拒否するため、`user` が `nil` になることはありません。プライベートチャンネルのコールバックは、購読を許可する場合は `true` を、拒否する場合は `false` を返します。プレゼンスチャンネルのコールバックは、チャンネルのほかの購読者に公開するメンバーデータを含む `*broadcast.Member` を返し、購読を拒否する場合は `nil` を返します。メンバーのフィールドには、そのチャンネルのすべての購読者が閲覧してよいものだけを含め、リクエストの入力からではなく、必ずログイン済みのユーザーから取得してください。

<!-- Channel patterns omit the `private-` or `presence-` prefix, and each `{parameter}` matches a single dot-separated segment, which the callback reads with `r.PathValue` or binds to a model with `model.FromRoute`. Browsers cannot subscribe to any private or presence channel that has not been registered. -->
チャンネルのパターンでは `private-` または `presence-` プレフィックスを省略します。各 `{parameter}` はドットで区切られた単一のセグメントに一致し、コールバックはそれを `r.PathValue` で読み取るか、`model.FromRoute` でモデルにバインドします。ブラウザは、登録されていないプライベートチャンネルやプレゼンスチャンネルを購読できません。

<!-- If a callback returns an error that would respond with a `401`, `403`, or `404` (from `auth.Authorize` or a missing model, for example), Laravel rejects the subscription with a `403` rather than redirecting to a login page. Any other error fails the request as it would fail a handler. The browser only learns that it was refused, so Laravel logs the reason along with the channel's name. -->
コールバックが `401`、`403`、または `404` を返すことになるエラー（たとえば、`auth.Authorize` やモデルが見つからないことによるエラー）を返した場合、Laravel はログインページにリダイレクトせず、`403` で購読を拒否します。それ以外のエラーは、ハンドラーで発生した場合と同様にリクエストを失敗させます。ブラウザには拒否されたことしか伝わらないため、Laravel はその理由をチャンネル名とともにログに記録します。

<!-- New applications include a sample `example-channel` in `routes/channels.go` that authorizes any signed-in user; replace it with your own channels. For a channel authenticated without a user model (such as a signed checkout token, or a reusable [package](packages.md#routes) that doesn't know the application's user type), use `channel.PrivateRequest` or `channel.PresenceRequest`, which pass only `*web.Request` and leave guest checks to your callback. -->
新しいアプリケーションには、ログイン済みのすべてのユーザーを許可するサンプルの `example-channel` が `routes/channels.go` に含まれています。これを独自のチャンネルに置き換えてください。ユーザーモデルを使わずに認証するチャンネル（署名付きのチェックアウトトークンや、アプリケーションのユーザー型を知らない再利用可能な [package](packages.md#routes) など）には、`channel.PrivateRequest` または `channel.PresenceRequest` を使用してください。これらは `*web.Request` だけを渡し、ゲストのチェックはコールバックに任せます。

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

<!-- By default, Echo prefixes event names with `App.Events`, which Laravel's events do not use. Setting `namespace: false` disables that prefix so you can listen for events by the exact name they broadcast with, like `'OrderShipped'`. -->
デフォルトでは、Echo はイベント名に `App.Events` というプレフィックスを付けますが、Laravel のイベントはこのプレフィックスを使用しません。`namespace: false` を設定するとこのプレフィックスが無効になり、`'OrderShipped'` のように、ブロードキャストされる際の正確な名前でイベントをリッスンできます。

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
> Even with `namespace: false`, Echo converts dots inside an event name into backslashes. Prefix any event name that contains dots with a leading dot (like `'.order.updated'` or `'.export.progress'`) so Echo uses the name as written.
-->
> [!WARNING]
> `namespace: false` を設定していても、Echo はイベント名に含まれるドットをバックスラッシュに変換します。ドットを含むイベント名には、先頭にドットを付けてください（`'.order.updated'` や `'.export.progress'` など）。これにより、Echo は記述どおりの名前を使用します。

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

<!-- Presence channels also track who is currently subscribed. Subscribe with `useEchoPresence`, then attach `here`, `joining`, and `leaving` callbacks to the channel. `here` receives the list of members already present, while `joining` and `leaving` receive a single member as users arrive or depart. Each member object is the `Info` returned by your channel authorization callback: -->
プレゼンスチャネルは現在の購読者も追跡します。`useEchoPresence` で購読し、チャネルに `here`、`joining`、`leaving` コールバックを追加します。`here` はすでに参加しているメンバーの一覧を受け取り、`joining` と `leaving` はユーザーの参加時や退出時に一人のメンバーを受け取ります。各メンバーオブジェクトは、チャネル認可コールバックが返した `Info` です：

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

<!-- Sometimes a browser needs to notify other browsers directly without hitting your application server, like showing a "typing" indicator. Send client events through Reverb with `whisper` and receive them with `listenForWhisper`. Client events work on private and presence channels: -->
「入力中」インジケーターを表示する場合など、ブラウザがアプリケーションサーバーにアクセスせずに、ほかのブラウザに直接通知する必要があることがあります。`whisper` で Reverb を介してクライアントイベントを送信し、`listenForWhisper` で受信します。クライアントイベントは、プライベートチャンネルとプレゼンスチャンネルで動作します:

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

<!-- Often, the browser that triggered an action already reflects the change and doesn't need to receive the broadcast. To exclude the current user's browser tab, dispatch the event with the context that `broadcast.ToOthers` returns: -->
操作を開始したブラウザーはすでに変更を反映しており、ブロードキャストを受け取る必要がないことがよくあります。現在のユーザーのブラウザータブを除外するには、`broadcast.ToOthers` が返すコンテキストでイベントをディスパッチします：

```go
import (
	"go.laravel.com/broadcast"
	"go.laravel.com/event"
)

err := event.Dispatch(broadcast.ToOthers(r), events.OrderShipped{
	OrderID:        42,
	TrackingNumber: "TRACK-123",
	InternalNote:   "Packed by warehouse B",
})
```

<!-- `ToOthers` reads the socket ID from the request's `X-Socket-ID` header and excludes only that browser tab, leaving the user's other open tabs subscribed. If the request carries no socket ID, `ToOthers` does not exclude anyone. -->
`ToOthers` はリクエストの `X-Socket-ID` ヘッダーからソケット ID を読み取り、そのブラウザータブだけを除外します。ユーザーの他の開いているタブは購読を継続します。リクエストにソケット ID がなければ、`ToOthers` は何も除外しません。

<!-- To send the socket ID on every Inertia request, tell Inertia to read it from Echo in `resources/js/app.tsx`: -->
すべての Inertia リクエストでソケット ID を送るには、`resources/js/app.tsx` で Inertia が Echo から値を読むよう設定します：

```js
import { socketId } from '@inertiajs/react';
import { configureEcho, echo } from '@laravel/echo-react';

configureEcho({
    broadcaster: 'reverb',
    namespace: false,
});

socketId.resolveUsing(() => echo().socketId());
```

<!-- When making requests with `fetch`, read the socket ID from Echo's `useSocketId` hook and pass it in the `X-Socket-ID` header. Outside a request (inside a queued job, for example), you may exclude a specific socket directly with `broadcast.ExceptSocket(ctx, "123.456")`. -->
`fetch` でリクエストを行う場合は、Echo の `useSocketId` フックからソケット ID を取得し、`X-Socket-ID` ヘッダーで渡してください。リクエストの外部（たとえば、キューに入れられたジョブ内）では、`broadcast.ExceptSocket(ctx, "123.456")` を使って特定のソケットを直接除外できます。

<!-- An event may also choose how its broadcast travels by defining these optional methods: -->
イベントでは、次の任意のメソッドを定義することで、ブロードキャストの配信方法を選択することもできます。

<!--
| Method | Effect |
| --- | --- |
| `BroadcastVia() string` | Publishes through the named connection in `cfg.Broadcasting.Connections`. |
| `BroadcastQueue() (connection, queue string)` | Delivers the broadcast through the given queue connection or queue. An empty string keeps the default. |
-->
| メソッド | 効果 |
| --- | --- |
| `BroadcastVia() string` | `cfg.Broadcasting.Connections` 内の指定された名前の接続を通じて配信します。 |
| `BroadcastQueue() (connection, queue string)` | 指定されたキュー接続またはキューを通じてブロードキャストを配信します。空の文字列を指定すると、デフォルトが維持されます。 |

<!-- For example, this event keeps its broadcasts on a queue of their own, so a busy feed doesn't hold up your application's other jobs: -->
例えば、次のイベントは専用キューにブロードキャストを入れるため、フィードが混雑してもアプリケーションの他のジョブを遅らせません：

```go
func (OrderShipped) BroadcastQueue() (connection, queue string) {
	return "", "broadcasts"
}
```

<a name="one-off-broadcasts"></a>
<!-- ## One-off broadcasts -->
## One-off broadcasts

<!-- Some messages don't warrant a dedicated event type, such as progress updates from a long-running export. You may publish directly to a channel by passing the channel, an event name, and a payload to `broadcast.Send`. For example, a [job](queues.md) exporting a report can broadcast its progress using its `ExportID`: -->
長時間のエクスポートの進捗更新など、専用のイベント型を用意するほどではないメッセージもあります。`broadcast.Send` にチャネル、イベント名、ペイロードを渡すと、チャネルに直接発行できます。例えば、レポートをエクスポートする [job](queues.md) は、自身の `ExportID` を使って進捗をブロードキャストできます：

```go
package jobs

import (
	"context"
	"fmt"

	"go.laravel.com/broadcast"
)

type ExportReport struct {
	ExportID int64
}

func (j ExportReport) Handle(ctx context.Context) error {
	// Export the first rows...

	return broadcast.Send(
		ctx,
		broadcast.Private(fmt.Sprintf("exports.%d", j.ExportID)),
		"export.progress",
		map[string]any{"percent": 75},
	)
}
```

<!-- The payload must encode as a JSON object. `Send` delivers through the queue as broadcast events do, while `SendNow` publishes immediately. Both leave out a browser when you pass them the context that `ToOthers` or `ExceptSocket` returns. To choose a connection or queue, start with `broadcast.Via`, `broadcast.OnConnection`, or `broadcast.OnQueue` (for example, `broadcast.OnQueue("exports").Send(...)`). Because the event name above contains dots, listen for it in Echo with a leading dot: `'.export.progress'`. -->
ペイロードは JSON オブジェクトとしてエンコードされる必要があります。`Send` はブロードキャストイベントと同様にキューを通じて配信し、`SendNow` は即座に発行します。どちらも、`ToOthers` または `ExceptSocket` が返すコンテキストを渡すと、対象のブラウザーを配信から除外します。接続またはキューを選択するには、`broadcast.Via`、`broadcast.OnConnection`、または `broadcast.OnQueue` から始めます（例：`broadcast.OnQueue("exports").Send(...)`）。上記のイベント名にはドットが含まれるため、Echo では先頭にドットを付けてリッスンします：`'.export.progress'`。

<!-- One-off broadcasts do not dispatch an application event, so no listeners run. -->
単発のブロードキャストではアプリケーションイベントがディスパッチされないため、リスナーは実行されません。

<a name="delivery-and-transactions"></a>
<!-- ## Queues and transactions -->
## Queues and transactions

<!-- Dispatching a broadcast event prepares its channels and payload, then pushes a job onto your queue to publish them. If Reverb is temporarily unreachable, the job retries automatically. If Reverb rejects the broadcast (for an invalid `REVERB_APP_SECRET`, for example), the job fails immediately with Reverb's error message. Inside a [database transaction](database.md#transactions), the broadcast waits until the outermost transaction commits, and a rollback discards it so browsers never receive updates for rolled-back data: -->
ブロードキャストイベントをディスパッチすると、そのチャネルとペイロードが準備され、それらを発行するためのジョブがキューに追加されます。Reverb に一時的に接続できない場合、ジョブは自動的に再試行されます。Reverb がブロードキャストを拒否した場合（たとえば、`REVERB_APP_SECRET` が無効な場合）、ジョブは Reverb のエラーメッセージとともに即座に失敗します。[database transaction](database.md#transactions) 内では、最も外側のトランザクションがコミットされるまでブロードキャストは待機し、ロールバックされると破棄されるため、ロールバックされたデータの更新がブラウザーに届くことはありません：

```go
err := db.Transaction(r, func(ctx context.Context) error {
	_, err := db.Table("orders").
		Where("id", "=", 42).
		Update(ctx, db.Values{"status": "shipped"})
	if err != nil {
		return err
	}

	return event.Dispatch(ctx, events.OrderShipped{OrderID: 42})
})
```

<!-- To publish without using the queue, give the event a `BroadcastNow` method that returns `true`. Dispatching then publishes right away and returns any Reverb error directly. Inside a transaction, the broadcast still waits for the commit. If it fails then, the data stays committed, and `db.Transaction` reports the error as a `*db.AfterCommitError` rather than returning it: -->
キューを使わずに発行するには、イベントに `true` を返す `BroadcastNow` メソッドを追加します。ディスパッチすると即座に発行し、Reverb のエラーを直接返します。トランザクション内では引き続きコミットを待ちます。その時点で失敗してもデータはコミット済みのままで、`db.Transaction` はエラーを返すのではなく `*db.AfterCommitError` として報告します：

```go
func (OrderShipped) BroadcastNow() bool {
	return true
}
```

<!-- Most applications should leave broadcasting on the queue so a Reverb outage doesn't fail incoming requests. Reach for `BroadcastNow` only when an update must reach browsers without waiting for a queue worker. -->
大部分のアプリケーションでは、Reverb の障害で受信リクエストが失敗しないよう、ブロードキャストをキュー上で処理することを推奨します。キューワーカーを待たずに更新をブラウザーへ届ける必要がある場合にだけ `BroadcastNow` を使用してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Call `broadcasttest.New` with your test's client to record broadcasts in memory instead of queueing or publishing them. The event's listeners still run as normal: -->
テストのクライアントを渡して `broadcasttest.New` を呼び出すと、ブロードキャストをキューに入れたり発行したりせず、メモリに記録します。イベントリスナは通常どおり実行されます：

```go
package feature_test

import (
	"testing"

	"go.laravel.com/broadcast"
	"go.laravel.com/broadcasttest"

	"app/events"
	"app/tests"
)

func TestShippingAnOrderBroadcastsIt(t *testing.T) {
	client := tests.New(t)
	broadcasts := broadcasttest.New(client)

	client.Post("/orders/42/ship", nil).AssertNoContent()

	broadcasts.AssertBroadcasted(func(_ events.OrderShipped, b broadcasttest.Broadcast) bool {
		return b.Channels[0] == broadcast.Private("orders.42") &&
			b.Payload()["tracking_number"] == "TRACK-123" &&
			b.Payload()["InternalNote"] == nil
	})
}
```

<!-- The function receives the event and its `Broadcast`, which holds the channels and payload that subscribers would have received. `Payload` decodes the payload into a `map[string]any` (where JSON numbers decode as `float64`), or call `b.JSON[T]()` to decode it into a typed struct. The broadcast fake also provides `AssertBroadcastedTimes`, `AssertNotBroadcasted`, and `AssertNothingBroadcasted`, and `AssertBroadcasted` may be called with only the event's type: `broadcasts.AssertBroadcasted[events.OrderShipped]()`. To inspect a one-off broadcast, look it up by event name: -->
この関数は、イベントとその `Broadcast` を受け取ります。後者には、サブスクライバーが受信するはずだったチャネルとペイロードが格納されています。`Payload` はペイロードを `map[string]any` にデコードします（JSON の数値は `float64` としてデコードされます）。また、`b.JSON[T]()` を呼び出すと、型付きの構造体にデコードできます。ブロードキャストのフェイクは `AssertBroadcastedTimes`、`AssertNotBroadcasted`、`AssertNothingBroadcasted` も提供しており、`AssertBroadcasted` はイベントの型だけを指定して呼び出すことができます：`broadcasts.AssertBroadcasted[events.OrderShipped]()`。単発のブロードキャストを調べるには、イベント名で検索します：

```go
progress := broadcasts.Named("export.progress")
if len(progress) != 1 || progress[0].Payload()["percent"] != 75.0 {
	t.Errorf("the export's progress was broadcast as %v", progress)
}
```

<!-- An [event fake](events.md#testing-events) records the event without broadcasting it, so use `broadcasttest.New` on its own when testing broadcasts. If the test also fakes the [queue](queues.md#testing), install the broadcast fake too, since the queue fake would otherwise hold each broadcast's job without running it. -->
[event fake](events.md#testing-events) はイベントをブロードキャストせず記録するため、ブロードキャストのテストでは `broadcasttest.New` を単独で使用します。テストで [queue](queues.md#testing) もフェイクにする場合は、ブロードキャストフェイクも設定してください。そうしないと、キューフェイクが各ブロードキャストのジョブを実行せず保持します。
