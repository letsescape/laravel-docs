<!-- # Broadcasting -->
# Broadcasting

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
- [Broadcasting events](#broadcasting-events)
    - [Channels](#channels)
    - [The payload](#the-payload)
    - [Names, conditions, and connections](#names-conditions-and-connections)
    - [Dispatching broadcast events](#dispatching-broadcast-events)
- [Authorizing subscriptions](#authorizing-subscriptions)
    - [Presence channels](#presence-channels)
- [Receiving broadcasts](#receiving-broadcasts)
    - [Installing Echo](#installing-echo)
    - [Listening for events](#listening-for-events)
    - [Public and presence channels](#public-and-presence-channels)
    - [Client events](#client-events)
    - [Connection status](#connection-status)
- [Only to others](#only-to-others)
- [One-off broadcasts](#one-off-broadcasts)
- [Inertia live props](#inertia-live-props)
- [When broadcasts publish](#when-broadcasts-publish)
    - [Publishing at once](#publishing-at-once)
    - [Database transactions](#database-transactions)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
- [Broadcasting events](#broadcasting-events)
    - [Channels](#channels)
    - [The payload](#the-payload)
    - [Names, conditions, and connections](#names-conditions-and-connections)
    - [Dispatching broadcast events](#dispatching-broadcast-events)
- [Authorizing subscriptions](#authorizing-subscriptions)
    - [Presence channels](#presence-channels)
- [Receiving broadcasts](#receiving-broadcasts)
    - [Installing Echo](#installing-echo)
    - [Listening for events](#listening-for-events)
    - [Public and presence channels](#public-and-presence-channels)
    - [Client events](#client-events)
    - [Connection status](#connection-status)
- [Only to others](#only-to-others)
- [One-off broadcasts](#one-off-broadcasts)
- [Inertia live props](#inertia-live-props)
- [When broadcasts publish](#when-broadcasts-publish)
    - [Publishing at once](#publishing-at-once)
    - [Database transactions](#database-transactions)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- While a user looks at a page, the data behind it may change: their order ships, a deploy finishes, or a teammate joins the room. Instead of having the page poll your server for changes, your application may broadcast an event to the browser over a WebSocket connection. -->
ユーザーがページを見ている間にも、その背後にあるデータは変化することがあります。注文が発送されたり、デプロイが完了したり、チームメイトがルームに参加したりします。ページからサーバーに変更をポーリングする代わりに、アプリケーションは WebSocket 接続を介してブラウザにイベントをブロードキャストできます。

<!-- Say a user keeps their order's page open while the warehouse packs it. When the order ships, your handler broadcasts an `OrderShipped` event, and the page shows the tracking number without a refresh. -->
たとえば、倉庫で注文の商品を梱包している間、ユーザーがその注文のページを開いたままにしているとします。注文が発送されると、ハンドラが `OrderShipped` イベントをブロードキャストし、ページを再読み込みすることなく追跡番号が表示されます。

<!-- Laravel publishes events to a [Reverb](https://reverb.laravel.com) server, which holds the browsers' WebSocket connections. Each event goes to one or more named channels, and each page subscribes to the channels it needs with Laravel Echo or Inertia's [live props](#inertia-live-props). Anyone may subscribe to a public channel. Your application decides who may subscribe to a private channel, and to a presence channel, which also tells each subscriber who else is subscribed. -->
Laravel は、ブラウザの WebSocket 接続を保持する [Reverb](https://reverb.laravel.com) サーバーにイベントを発行します。各イベントは名前付きのチャネルに1つ以上送信され、各ページは Laravel Echo または Inertia の [live props](#inertia-live-props) を使って必要なチャネルを購読します。パブリックチャネルは誰でも購読できます。プライベートチャネルとプレゼンスチャネルを誰が購読できるかは、アプリケーションが決定します。プレゼンスチャネルでは、ほかに誰が購読しているかも各購読者に通知されます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- `BROADCAST_CONNECTION` in your `.env` file chooses how Laravel publishes broadcasts. New applications start with `log`, so you can see what your application would broadcast before you run a Reverb server: -->
`.env` ファイルの `BROADCAST_CONNECTION` は、Laravel がブロードキャストを発行する方法を選択します。新しいアプリケーションは `log` で開始するため、Reverb サーバーを実行する前に、アプリケーションが何をブロードキャストするかを確認できます。

<!--
| Connection | Publishes |
| --- | --- |
| `reverb` | To a Reverb server. |
| `log` | Nowhere. The connection writes each broadcast's event name, channels, and payload to the log. |
| `discard` | Nowhere, and logs nothing. Laravel uses `discard` when `BROADCAST_CONNECTION` is missing. |
-->
| 接続 | 配信先 |
| --- | --- |
| `reverb` | Reverb サーバーに配信します。 |
| `log` | どこにも配信しません。この接続は、各ブロードキャストのイベント名、チャンネル、ペイロードをログに書き込みます。 |
| `discard` | どこにも配信せず、ログも記録しません。`BROADCAST_CONNECTION` がない場合、Laravel は `discard` を使用します。 |

<!-- The `log` and `discard` connections have no server to sign a subscription for, so `/broadcasting/auth` answers every private and presence channel with a `403`, even one your callback allows. To try private channels in the browser, run Reverb locally and switch to the `reverb` connection. -->
`log` 接続と `discard` 接続にはサブスクリプションの署名先となるサーバーがないため、`/broadcasting/auth` はすべてのプライベートチャネルとプレゼンスチャネルに対して、コールバックで許可したものも含めて `403` を返します。ブラウザでプライベートチャネルを試すには、Reverb をローカルで実行し、`reverb` 接続に切り替えてください。

<!-- To publish to Reverb, you need a running Reverb server. [Reverb's documentation](https://laravel.com/docs/reverb) describes how to run one, or you may use managed WebSockets on [Laravel Cloud](https://laravel.com/cloud). Then set the same application credentials that your Reverb server uses: -->
Reverb にパブリッシュするには、稼働中の Reverb サーバーが必要です。起動方法は [Reverb's documentation](https://laravel.com/docs/reverb) に記載されています。または、[Laravel Cloud](https://laravel.com/cloud) のマネージド WebSockets を使用することもできます。その後、Reverb サーバーが使用しているものと同じアプリケーション認証情報を設定してください。

```ini
BROADCAST_CONNECTION=reverb
REVERB_APP_ID=my-app
REVERB_APP_KEY=my-key
REVERB_APP_SECRET=my-secret
REVERB_HOST=localhost
REVERB_PORT=8080
REVERB_SCHEME=http
```

<!-- Keep `REVERB_APP_SECRET` on the server. The browser needs only the application key. -->
`REVERB_APP_SECRET` はサーバー上に保持してください。ブラウザに必要なのはアプリケーションキーだけです。

<!-- Reverb speaks the Pusher protocol, so the `reverb` driver also publishes to [Pusher Channels](https://pusher.com/channels) or any other server that speaks it. To publish to Pusher, add a connection to `cfg.Broadcasting.Connections` in your options' [`configure` function](configuration.md#changing-laravels-configuration), with the credentials from your Pusher dashboard and your cluster's API host: -->
Reverb は Pusher プロトコルを使用するため、`reverb` ドライバーは [Pusher Channels](https://pusher.com/channels) や、同じプロトコルを使用するほかのサーバーにもパブリッシュできます。Pusher にパブリッシュするには、Pusher ダッシュボードの認証情報とクラスターの API ホストを使用して、オプションの [`configure` function](configuration.md#changing-laravels-configuration) 内で `cfg.Broadcasting.Connections` に接続を追加してください。

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Broadcasting.Connections["pusher"] = config.BroadcastConnection{
		Driver: "reverb",
		AppID:  env.String("PUSHER_APP_ID", ""),
		Key:    env.String("PUSHER_APP_KEY", ""),
		Secret: env.String("PUSHER_APP_SECRET", ""),
		URL:    "https://api-mt1.pusher.com",
	}
}
```

<!-- Then select it with `BROADCAST_CONNECTION=pusher`. To publish only some events through a second connection, name it in an [event's `BroadcastVia`](#names-conditions-and-connections) instead. -->
次に、`BROADCAST_CONNECTION=pusher` でその接続を選択します。一部のイベントだけを 2 つ目の接続経由でパブリッシュするには、代わりに [event's `BroadcastVia`](#names-conditions-and-connections) でその接続名を指定してください。

<!-- Laravel delivers broadcasts through your [queue](queues.md), so a Reverb outage doesn't fail the request that broadcasts. With a database, the queue keeps broadcasts in its `jobs` table, so run a [queue worker](queues.md#running-the-worker) whenever you expect broadcasts to reach the browser, in development too. Without a database, the `sync` queue connection publishes each broadcast before the call returns. To keep broadcasts apart from your other jobs, such as on a queue of their own, set these variables: -->
Laravel は [queue](queues.md) を通じてブロードキャストを配信するため、Reverb が停止しても、ブロードキャストを行うリクエストは失敗しません。データベースがある場合、キューはブロードキャストを `jobs` テーブルに保持するため、開発中も含め、ブロードキャストをブラウザに届けたいときは常に [queue worker](queues.md#running-the-worker) を実行してください。データベースがない場合、`sync` キュー接続は呼び出しが戻る前に各ブロードキャストをパブリッシュします。専用のキューを使用するなどして、ブロードキャストをほかのジョブと分けるには、次の変数を設定してください。

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `BROADCAST_QUEUE_CONNECTION` | The [queue connection](queues.md#connections-and-queues) for broadcasts | `QUEUE_CONNECTION` |
| `BROADCAST_QUEUE` | The queue for broadcasts | The queue connection's default queue |
-->
| 変数 | 設定内容 | デフォルト |
| --- | --- | --- |
| `BROADCAST_QUEUE_CONNECTION` | ブロードキャスト用の[queue connection](queues.md#connections-and-queues) | `QUEUE_CONNECTION` |
| `BROADCAST_QUEUE` | ブロードキャスト用のキュー | キュー接続のデフォルトキュー |

<!-- If a broadcast must reach browsers without waiting for a worker, you may [publish it at once](#publishing-at-once) instead. -->
ワーカーを待たずにブロードキャストをブラウザに届ける必要がある場合は、代わりに[publish it at once](#publishing-at-once)ことができます。

<a name="broadcasting-events"></a>
<!-- ## Broadcasting events -->
## Broadcasting events

<!-- Any struct may broadcast. Give the struct a `BroadcastOn` method that returns its channels, and the struct is a `broadcast.Event`. For example, this `OrderShipped` event, in your application's `events` package, broadcasts on a private channel for its order: -->
どの構造体でもブロードキャストできます。チャネルを返す`BroadcastOn`メソッドを構造体に定義すると、その構造体は`broadcast.Event`になります。たとえば、アプリケーションの`events`パッケージにあるこの`OrderShipped`イベントは、その注文用のプライベートチャネルでブロードキャストします。

```go
package events

import (
	"fmt"

	"github.com/laravel/go-framework/broadcast"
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

<!-- Then broadcast the event through your application's broadcaster, which `broadcast.From` returns. For example, the handler that ships the order may broadcast `OrderShipped`: -->
次に、`broadcast.From`が返すアプリケーションのブロードキャスターを通じてイベントをブロードキャストします。たとえば、注文を発送するハンドラーでは、`OrderShipped`をブロードキャストできます。

```go
package orders

import (
	"github.com/laravel/go-framework/broadcast"
	"github.com/laravel/go-framework/web"

	"app/events"
)

func Ship(r *web.Request) *web.Response {
	// Ship the order...

	err := broadcast.From(r).Event(r, events.OrderShipped{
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

<!-- The handler queues a broadcast of the `OrderShipped` event to the `private-orders.42` channel, with `order_id` and `tracking_number` in its payload. A [command](console.md) or a job reaches the same broadcaster by passing its `ctx` in place of `r`. -->
このハンドラーは、`order_id`と`tracking_number`をペイロードに含めた`OrderShipped`イベントの`private-orders.42`チャネルへのブロードキャストをキューに入れます。[command](console.md)やジョブも、`r`の代わりに自身の`ctx`を渡すことで、同じブロードキャスターにアクセスできます。

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- `broadcast.Public`, `broadcast.Private`, and `broadcast.Presence` choose each channel's type, and take the channel's name without the `private-` or `presence-` prefix. Sometimes an event matters to more than one audience, such as the order's owner and a public shipping board. Return several channels to publish to each of them: -->
`broadcast.Public`、`broadcast.Private`、`broadcast.Presence`は各チャネルの種類を選択し、`private-`や`presence-`のプレフィックスを除いたチャネル名を受け取ります。注文の所有者と公開の配送掲示板など、イベントが複数の対象に関係する場合もあります。それぞれに配信するには、複数のチャネルを返します。

```go
func (e OrderShipped) BroadcastOn() []broadcast.Channel {
	return []broadcast.Channel{
		broadcast.Private(fmt.Sprintf("orders.%d", e.OrderID)),
		broadcast.Public("shipping"),
	}
}
```

<!-- Use private channels for anything about one user or one order, because anyone may subscribe to a public channel. Separate the parts of a channel's name with dots, as in `orders.42`, since a name may hold only letters, digits, and `_ - = @ , . ;`. Returning no channels skips the broadcast. -->
パブリックチャネルは誰でも購読できるため、特定のユーザーや注文に関する内容にはプライベートチャネルを使用してください。名前に使用できるのは英字、数字、`_ - = @ , . ;`のみなので、`orders.42`のようにチャネル名の各部分をドットで区切ってください。チャネルを返さない場合、ブロードキャストはスキップされます。

<a name="the-payload"></a>
<!-- ### The payload -->
### The payload

<!-- The payload is the event's JSON encoding, so the event's `json` tags decide what the browser receives. A tag renames a field, `json:"-"` leaves a field out, and unexported fields never reach the browser. In the `OrderShipped` event above, `InternalNote` stays on the server. -->
ペイロードはイベントをJSONにエンコードしたものなので、ブラウザが受け取る内容はイベントの`json`タグによって決まります。タグはフィールド名を変更し、`json:"-"`はフィールドを除外します。また、エクスポートされていないフィールドがブラウザに届くことはありません。上記の`OrderShipped`イベントでは、`InternalNote`はサーバーに留まります。

<!-- Every subscriber receives the same payload, so broadcast only what every subscriber may see. When the payload needs a shape of its own, such as shorter names for the browser, give the event a `BroadcastWith` method, which returns any value that encodes as a JSON object: -->
すべての購読者が同じペイロードを受け取るため、すべての購読者が閲覧してよい内容だけをブロードキャストしてください。ブラウザ向けに名前を短くするなど、ペイロードに独自の形式が必要な場合は、JSONオブジェクトとしてエンコードできる任意の値を返す`BroadcastWith`メソッドをイベントに定義してください。

```go
func (e OrderShipped) BroadcastWith() any {
	return map[string]any{"id": e.OrderID, "tracking": e.TrackingNumber}
}
```

<a name="names-conditions-and-connections"></a>
<!-- ### Names, conditions, and connections -->
### Names, conditions, and connections

<!-- You may also rename the event for subscribers, skip some broadcasts, or publish through another connection. An event may have three more methods for these, and each method is optional: -->
購読者向けにイベント名を変更したり、一部のブロードキャストをスキップしたり、別の接続を通じて配信したりすることもできます。これらのために、イベントにはさらに3つのメソッドを定義でき、各メソッドは省略可能です。

<!--
| Method | What the method does |
| --- | --- |
| `BroadcastAs() string` | Names the event for subscribers. It defaults to the type's name, such as `OrderShipped`. |
| `BroadcastWhen() bool` | Returning `false` skips this broadcast, such as for an update that only some changes should announce. |
| `BroadcastVia() string` | Publishes through another connection in `cfg.Broadcasting.Connections`. |
-->
| メソッド | メソッドの役割 |
| --- | --- |
| `BroadcastAs() string` | サブスクライバー向けのイベント名を指定します。デフォルトは、`OrderShipped`などの型名です。 |
| `BroadcastWhen() bool` | `false` を返すと、このブロードキャストをスキップします。たとえば、一部の変更のみを通知すべき更新の場合に使用します。 |
| `BroadcastVia() string` | `cfg.Broadcasting.Connections` 内の別の接続を通じて配信します。 |

<!-- To listen for a name that contains dots, such as `order.shipped`, Echo needs a leading dot, as in `'.order.shipped'`. To learn why, check out the warning in [Listening for events](#listening-for-events). Two more methods, `BroadcastQueue` and `BroadcastNow`, choose how the broadcast travels, as [When broadcasts publish](#when-broadcasts-publish) describes. -->
`order.shipped` のようにドットを含む名前をリッスンするには、Echo では `'.order.shipped'` のように先頭にドットを付ける必要があります。その理由については、[Listening for events](#listening-for-events) の警告を確認してください。さらに、`BroadcastQueue` と `BroadcastNow` の2つのメソッドで、[When broadcasts publish](#when-broadcasts-publish) の説明にあるように、ブロードキャストの送信方法を選択します。

<a name="dispatching-broadcast-events"></a>
<!-- ### Dispatching broadcast events -->
### Dispatching broadcast events

<!-- A broadcast event is also an ordinary [event](events.md), so you may dispatch the event with `event.Dispatch` instead, and its listeners run as well. For example, when the order ships, one `OrderShipped` event may email the tracking number and reach the browser: -->
ブロードキャストイベントは通常の [event](events.md) でもあるため、代わりに `event.Dispatch` でイベントをディスパッチでき、そのリスナーも実行されます。たとえば、注文の発送時に、1つの `OrderShipped` イベントで追跡番号をメールで送信し、ブラウザにも通知できます。

```go
err := event.Dispatch(r, events.OrderShipped{OrderID: 42, TrackingNumber: "TRACK-123"})
```

<!-- A broadcast that fails doesn't stop the listeners, so a Reverb outage doesn't cost the customer their tracking email. `Dispatch` still returns the broadcast's error, joined with any listener's. -->
ブロードキャストが失敗してもリスナーは停止しないため、Reverb に障害が発生しても、顧客への追跡情報のメールは送信されます。`Dispatch` は引き続き、ブロードキャストのエラーを、リスナーで発生したエラーと結合して返します。

<a name="authorizing-subscriptions"></a>
<!-- ## Authorizing subscriptions -->
## Authorizing subscriptions

<!-- Before a browser subscribes to a private or presence channel, Echo asks your application whether the current user may subscribe. New applications register their channels in `routes/channels.go`, and `bootstrap/app.go` names that function in `Routes.Channels`: -->
ブラウザがプライベートチャネルまたはプレゼンスチャネルを購読する前に、Echo は現在のユーザーが購読できるかどうかをアプリケーションに問い合わせます。新しいアプリケーションでは `routes/channels.go` でチャネルを登録し、`bootstrap/app.go` が `Routes.Channels` でその関数を指定します。

```go
Routes: laravel.Routes{
	Web:      routes.Web,
	API:      routes.API,
	Channels: routes.Channels,
	Health:   "/up",
},
```

<!-- Laravel then answers Echo's requests at `POST /broadcasting/auth`. The route runs within the web middleware, so the request has the user's session. Each channel takes a pattern and a callback. For example, say your application has an `Order` [model](models.md) with a `UserID`. This channel lets each user subscribe to their own orders: -->
Laravel はその後、`POST /broadcasting/auth` で Echo のリクエストに応答します。このルートは web ミドルウェア内で実行されるため、リクエストにはユーザーのセッションが含まれます。各チャネルはパターンとコールバックを受け取ります。たとえば、アプリケーションに `UserID` を持つ `Order` [model](models.md) があるとします。このチャネルでは、各ユーザーが自分の注文を購読できます。

```go
package routes

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/routing"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Channels(channel *routing.Channels) {
	channel.Private("orders.{order}", func(r *web.Request) (bool, error) {
		user := r.User[models.User]()
		if user == nil {
			return false, nil
		}

		order, err := model.FromRoute[models.Order](r, "order")
		if err != nil {
			return false, err
		}

		return order.UserID == user.ID, nil
	})
}
```

<!-- A private channel's callback returns `true` to let the user subscribe. Patterns leave out the `private-` or `presence-` prefix, and each `{parameter}` matches one dot-separated part of the channel's name. The callback reads the parameter with `r.PathValue`, as a handler reads a route parameter. An error that would respond with a `404`, such as a missing order, refuses the subscription with a `403`. Any other error fails the request as it would fail a handler. -->
プライベートチャネルのコールバックは、ユーザーの購読を許可する場合に `true` を返します。パターンでは `private-` または `presence-` のプレフィックスを省略し、各 `{parameter}` はチャネル名のドットで区切られた1つの部分に一致します。コールバックは、ハンドラーがルートパラメータを読み取るのと同じように、`r.PathValue` でパラメータを読み取ります。注文が見つからない場合など、`404` を返すエラーでは、`403` で購読を拒否します。それ以外のエラーでは、ハンドラーの場合と同様にリクエストが失敗します。

<!-- The browser learns only that it was refused, so your log says why. When no pattern matches the channel's name, or the broadcast connection can't sign subscriptions, Laravel logs a warning that names the channel. When a callback refuses the user, Laravel logs the refusal at the `info` level. -->
ブラウザには拒否されたことしか伝わらないため、その理由はログに記録されます。チャネル名に一致するパターンがない場合、またはブロードキャスト接続が購読に署名できない場合、Laravel はチャネル名を含む警告をログに記録します。コールバックがユーザーを拒否した場合、Laravel はその拒否を `info` レベルでログに記録します。

<!-- A browser can't subscribe to a private or presence channel that no pattern matches. A [package](packages.md) authorizes its own channels from its `Register` method with `app.Channels`, which takes a function like `routes.Channels`. -->
ブラウザは、どのパターンにも一致しないプライベートチャネルやプレゼンスチャネルを購読できません。[package](packages.md) は、自身の `Register` メソッドから `app.Channels` を使って自身のチャネルを認可します。これは `routes.Channels` のような関数を受け取ります。

<!--
> [!WARNING]
> Registering a channel doesn't sign anyone in. A callback that returns `true` without checking the user lets guests subscribe too.
-->
> [!WARNING]
> チャンネルを登録しても、誰もサインインしません。ユーザーを確認せずに `true` を返すコールバックは、ゲストにもサブスクライブを許可します。

<!-- New applications start with an `example-channel` that returns `true`. Replace `example-channel` with your application's channels. -->
新しいアプリケーションには、`true` を返す `example-channel` が最初から用意されています。`example-channel` をアプリケーションのチャンネルに置き換えてください。

<a name="presence-channels"></a>
<!-- ### Presence channels -->
### Presence channels

<!-- Some pages show who else is looking at them, such as a chat room or a document that lists who's viewing it. A presence channel tells each subscriber who else is subscribed. Its callback returns the `broadcast.Member` that the channel's other subscribers see, or `nil` to refuse the user. For example, if each user belongs to a team through a `TeamID` field, this channel lets the team's members see each other: -->
チャットルームや閲覧者を一覧表示するドキュメントなど、ほかに誰が見ているかを表示するページもあります。プレゼンスチャンネルは、ほかに誰がサブスクライブしているかを各サブスクライバーに通知します。そのコールバックは、チャンネルのほかのサブスクライバーに表示される `broadcast.Member` を返すか、ユーザーを拒否するために `nil` を返します。たとえば、各ユーザーが `TeamID` フィールドを通じてチームに所属している場合、このチャンネルによってチームのメンバーは互いを確認できます。

```go
channel.Presence("teams.{team}", func(r *web.Request) (*broadcast.Member, error) {
	user := r.User[models.User]()
	if user == nil || strconv.FormatInt(user.TeamID, 10) != r.PathValue("team") {
		return nil, nil
	}

	return &broadcast.Member{
		ID:   strconv.FormatInt(user.ID, 10),
		Info: map[string]any{"id": user.ID, "name": user.Name},
	}, nil
})
```

<!-- Return only the member information every subscriber may see. Take it from the signed-in user, never from the request's input. -->
すべてのサブスクライバーが閲覧してよいメンバー情報だけを返してください。その情報はサインイン済みのユーザーから取得し、リクエストの入力からは決して取得しないでください。

<!-- If some channels publish through another connection, such as Pusher, their subscriptions need that connection's credentials. To sign a set of channels with another connection's credentials, call `channel.Via("pusher")` in `Channels`. -->
一部のチャンネルが Pusher などの別の接続を通じて配信する場合、それらのサブスクリプションには、その接続の認証情報が必要です。一連のチャンネルに別の接続の認証情報で署名するには、`Channels` 内で `channel.Via("pusher")` を呼び出します。

<a name="receiving-broadcasts"></a>
<!-- ## Receiving broadcasts -->
## Receiving broadcasts

<!-- In the browser, [Laravel Echo](https://github.com/laravel/echo) subscribes to channels and listens for events. New applications use React, and Echo provides React hooks for each of these tasks. -->
ブラウザーでは、[Laravel Echo](https://github.com/laravel/echo) がチャンネルをサブスクライブし、イベントをリッスンします。新しいアプリケーションは React を使用し、Echo はこれらの各タスク用の React フックを提供します。

<a name="installing-echo"></a>
<!-- ### Installing Echo -->
### Installing Echo

<!-- Reverb speaks the Pusher protocol, so install Echo's React package along with `laravel-echo` and `pusher-js`: -->
Reverb は Pusher プロトコルで通信するため、Echo の React パッケージを `laravel-echo` および `pusher-js` とともにインストールしてください。

```shell
npm install @laravel/echo-react laravel-echo pusher-js
```

<!-- Echo reads the Reverb server's address from Vite's environment. Your application's `.env.example` passes the server's values to Vite with these lines, and the browser gets the application key, never the secret: -->
Echo は Vite の環境から Reverb サーバーのアドレスを読み取ります。アプリケーションの `.env.example` は、次の行でサーバーの値を Vite に渡します。ブラウザーが受け取るのはアプリケーションキーであり、シークレットは決して受け取りません。

```ini
VITE_REVERB_APP_KEY="${REVERB_APP_KEY}"
VITE_REVERB_HOST="${REVERB_HOST}"
VITE_REVERB_PORT="${REVERB_PORT}"
VITE_REVERB_SCHEME="${REVERB_SCHEME}"
```

<!-- Then configure Echo once, at the top of `resources/js/app.tsx`: -->
次に、`resources/js/app.tsx`の先頭で一度だけEchoを設定します:

```js
import { configureEcho } from '@laravel/echo-react';

configureEcho({
    broadcaster: 'reverb',
    namespace: false,
});
```

<!-- By default, Echo puts an `App.Events` namespace in front of every event name, which Laravel's events don't have. `namespace: false` turns the namespace off, so you listen for an event by the name it broadcasts with, such as `'OrderShipped'`. -->
デフォルトでは、Echoはすべてのイベント名の前に`App.Events`名前空間を付けますが、Laravelのイベントにはこの名前空間がありません。`namespace: false`で名前空間を無効にすると、`'OrderShipped'`のように、イベントがブロードキャストされるときの名前でリッスンできます。

<!-- Finally, rebuild your assets with `npm run build`, or run `npm run dev` while you develop. -->
最後に、`npm run build`でアセットを再ビルドするか、開発中は`npm run dev`を実行します。

<a name="listening-for-events"></a>
<!-- ### Listening for events -->
### Listening for events

<!-- Call `useEcho` in a component with the channel's name, the event's name, and a callback. Echo sends the authorization request for the private channel, and leaves the channel when the component unmounts: -->
コンポーネント内で、チャンネル名、イベント名、コールバックを指定して`useEcho`を呼び出します。Echoはプライベートチャンネルの認可リクエストを送信し、コンポーネントがアンマウントされるとチャンネルから退出します:

```js
import { useEcho } from '@laravel/echo-react';

export function OrderStatus({ order }) {
    useEcho(`orders.${order.id}`, 'OrderShipped', (event) => {
        console.log(event.tracking_number);
    });

    // ...
}
```

<!-- The callback receives the event's payload. Sometimes a page cares about several events on one channel, such as an order that ships or is cancelled. You may listen for several events on the same channel by passing an array of names: -->
コールバックはイベントのペイロードを受け取ります。注文の発送やキャンセルなど、ページで1つのチャンネル上の複数のイベントを扱う場合があります。名前の配列を渡すことで、同じチャンネル上の複数のイベントをリッスンできます:

```js
useEcho(`orders.${order.id}`, ['OrderShipped', 'OrderCancelled'], (event) => {
    console.log(event.order_id);
});
```

<!-- In TypeScript, you may describe the payload so the callback is typed: -->
TypeScriptでは、ペイロードの型を定義して、コールバックに型を付けることができます:

```ts
type OrderShippedPayload = {
    order_id: number;
    tracking_number: string;
};

useEcho<OrderShippedPayload>(`orders.${order.id}`, 'OrderShipped', (event) => {
    console.log(event.tracking_number);
});
```

<!-- Sometimes a component should stop listening before it unmounts, such as once an order is delivered. `useEcho` also returns functions that stop and restart listening, or leave the channel early: -->
注文の配達が完了したときなど、コンポーネントがアンマウントされる前にリッスンを停止する必要がある場合があります。`useEcho`は、リッスンを停止・再開したり、チャンネルから早めに退出したりするための関数も返します:

```js
const { stopListening, listen, leaveChannel } = useEcho(`orders.${order.id}`, 'OrderShipped', (event) => {
    console.log(event.tracking_number);
});

// Stop listening without leaving the channel...
stopListening();

// Start listening again...
listen();

// Leave the channel...
leaveChannel();
```

<!--
> [!WARNING]
> With `namespace: false`, Echo turns each dot in a name into a backslash. Put a dot before a name that contains dots, as in `'.order.shipped'` or `'.export.progress'`. The leading dot tells Echo to use the rest of the name as it is.
-->
> [!WARNING]
> `namespace: false`を使用すると、Echoは名前に含まれる各ドットをバックスラッシュに変換します。ドットを含む名前には、`'.order.shipped'`や`'.export.progress'`のように先頭にドットを付けてください。先頭のドットは、名前の残りの部分をそのまま使用するようEchoに指示します。

<a name="public-and-presence-channels"></a>
<!-- ### Public and presence channels -->
### Public and presence channels

<!-- `useEcho` subscribes to private channels. To subscribe to a public channel, such as a feed of finished deploys that anyone may watch, use `useEchoPublic`: -->
`useEcho` はプライベートチャンネルを購読します。誰でも閲覧できるデプロイ完了のフィードなど、パブリックチャンネルを購読するには、`useEchoPublic` を使用します:

```js
import { useEchoPublic } from '@laravel/echo-react';

useEchoPublic('deploys', 'DeployFinished', (event) => {
    console.log(event.environment);
});
```

<!-- Subscribe to a presence channel with `useEchoPresence`, then pass callbacks to the channel's `here`, `joining`, and `leaving` methods. `here` receives the members already on the channel, and `joining` and `leaving` receive one member each. Each member is the `Info` that your channel's callback returned. For example, this component lists the team members who are online: -->
`useEchoPresence` でプレゼンスチャンネルを購読し、チャンネルの `here`、`joining`、`leaving` メソッドにコールバックを渡します。`here` はすでにチャンネルに参加しているメンバーを受け取り、`joining` と `leaving` はそれぞれ1人のメンバーを受け取ります。各メンバーは、チャンネルのコールバックが返した `Info` です。たとえば、次のコンポーネントはオンラインのチームメンバーを一覧表示します:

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
            .leaving((member) => setMembers((members) => members.filter((other) => other.id !== member.id)));
    }, [channel]);

    return members.map((member) => <span key={member.id}>{member.name}</span>);
}
```

<a name="client-events"></a>
<!-- ### Client events -->
### Client events

<!-- Sometimes a browser needs to tell other browsers something that your application doesn't need to hear, such as "this user is typing". Send it straight through Reverb with the channel's `whisper` method, and listen for it with `listenForWhisper`. Client events work on private and presence channels: -->
ブラウザが「このユーザーは入力中です」など、アプリケーションが受け取る必要のない情報を他のブラウザに伝えたい場合があります。チャンネルの `whisper` メソッドを使って Reverb 経由で直接送信し、`listenForWhisper` で受信します。クライアントイベントはプライベートチャンネルとプレゼンスチャンネルで動作します:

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

<!-- To show whether the browser is connected, read the connection's status with `useConnectionStatus`. The status is `connected`, `connecting`, `reconnecting`, `disconnected`, or `failed`: -->
ブラウザが接続されているかどうかを表示するには、`useConnectionStatus` で接続状態を取得します。状態は `connected`、`connecting`、`reconnecting`、`disconnected`、`failed` のいずれかです:

```js
import { useConnectionStatus } from '@laravel/echo-react';

export function ConnectionIndicator() {
    const status = useConnectionStatus();

    return <div>Connection: {status}</div>;
}
```

<a name="only-to-others"></a>
<!-- ## Only to others -->
## Only to others

<!-- The browser whose request caused a broadcast usually doesn't need to hear about the broadcast, because that browser already shows the change. For example, the warehouse worker who clicked the ship button already sees the order as shipped. To leave that browser out, broadcast with the context that `broadcast.ToOthers` returns: -->
ブロードキャストのきっかけとなったリクエストを送信したブラウザには、通常、そのブロードキャストを通知する必要はありません。そのブラウザにはすでに変更が表示されているためです。たとえば、出荷ボタンをクリックした倉庫作業員には、注文がすでに出荷済みとして表示されています。そのブラウザを除外するには、`broadcast.ToOthers` が返すコンテキストを使ってブロードキャストします:

```go
import "github.com/laravel/go-framework/broadcast"

err := broadcast.From(r).Event(broadcast.ToOthers(r), events.OrderShipped{OrderID: 42})
```

<!-- `ToOthers` leaves out only the browser tab named in the request's `X-Socket-ID` header, not the user's other tabs. Without the header, nobody is left out. -->
`ToOthers` は、リクエストの `X-Socket-ID` ヘッダーで指定されたブラウザのタブだけを除外し、そのユーザーの他のタブは除外しません。ヘッダーがなければ、誰も除外されません。

<!-- Echo adds the header to the requests of a global Axios instance, and Inertia adds it to its own requests once you pass its `echo()` transport for [live props](#inertia-live-props). Otherwise, add it yourself, with the ID from Echo's `useSocketId` hook: -->
Echo はグローバルな Axios インスタンスのリクエストにヘッダーを追加します。また、Inertia は、[live props](#inertia-live-props) 用の `echo()` トランスポートを渡すと、自身のリクエストにヘッダーを追加します。それ以外の場合は、Echo の `useSocketId` フックから取得した ID を使って、自分で追加します:

```js
import { router } from '@inertiajs/react';
import { useSocketId } from '@laravel/echo-react';

export function ShipButton({ order }) {
    const socketId = useSocketId();

    const ship = () => router.post(`/orders/${order.id}/ship`, {}, { headers: { 'X-Socket-ID': socketId } });

    return <button onClick={ship}>Ship</button>;
}
```

<!-- Outside a request, such as in a command, name the socket to leave out with `broadcast.ExceptSocket(ctx, "123.456")`. -->
コマンド内など、リクエストの外では、`broadcast.ExceptSocket(ctx, "123.456")` で除外するソケットを指定します。

<a name="one-off-broadcasts"></a>
<!-- ## One-off broadcasts -->
## One-off broadcasts

<!-- Some messages don't need an event type of their own, such as the progress of a long export. To publish such a message, pass the channel, the event name, and the payload to `broadcast.Send`: -->
長時間かかるエクスポートの進捗など、専用のイベント型を必要としないメッセージもあります。このようなメッセージを配信するには、チャンネル、イベント名、ペイロードを `broadcast.Send` に渡します。

```go
err := broadcast.Send(r, broadcast.Private("exports.42"), "export.progress", map[string]any{"percent": 75})
```

<!-- The payload must encode as a JSON object. Echo listens for this message as `'.export.progress'`, with a leading dot because the name contains dots. `Send` goes through the queue, as events do, and `SendNow` publishes at once. Both functions leave out a browser when you pass them the context that `ToOthers` or `ExceptSocket` returns. To publish through another connection, start with `broadcast.Via`, as in `broadcast.Via("pusher").Send(...)`. -->
ペイロードは JSON オブジェクトとしてエンコードできる必要があります。Echo はこのメッセージを `'.export.progress'` としてリッスンします。名前にドットが含まれているため、先頭にドットを付けます。`Send` はイベントと同様にキューを経由し、`SendNow` は即座に配信します。どちらの関数も、`ToOthers` または `ExceptSocket` が返すコンテキストを渡すと、そのブラウザーを配信対象から除外します。別の接続を通じて配信するには、`broadcast.Via("pusher").Send(...)` のように `broadcast.Via` から始めます。

<a name="inertia-live-props"></a>
<!-- ## Inertia live props -->
## Inertia live props

<!-- A page built with [Inertia](inertia.md) may reload a prop whenever it receives a broadcast event, with no Echo code of your own. To learn how a page subscribes, check out the Inertia guide's section on [live props](inertia.md#live-props). -->
[Inertia](inertia.md) で構築したページでは、独自の Echo コードを書かなくても、ブロードキャストイベントを受信するたびに prop を再読み込みできます。ページで購読する方法については、Inertia ガイドの [live props](inertia.md#live-props) のセクションを参照してください。

<!-- Each reload is a request to your application. To spare each page that request, give the event a `BroadcastProps` method that returns the props' new values, keyed by each prop's path. For example, this `OrderUpdated` event carries its order's new status: -->
再読み込みのたびに、アプリケーションへのリクエストが発生します。各ページでそのリクエストを省くには、各 prop のパスをキーとして props の新しい値を返す `BroadcastProps` メソッドをイベントに定義します。たとえば、この `OrderUpdated` イベントは、対象の注文の新しいステータスを含みます。

```go
type OrderUpdated struct {
	OrderID int64  `json:"order_id"`
	Status  string `json:"status"`
}

func (e OrderUpdated) BroadcastOn() []broadcast.Channel {
	return []broadcast.Channel{broadcast.Private(fmt.Sprintf("orders.%d", e.OrderID))}
}

func (e OrderUpdated) BroadcastProps() any {
	return map[string]any{"order": map[string]any{"id": e.OrderID, "status": e.Status}}
}
```

<!-- The props must encode as a JSON object. They travel beside the event's payload, so every subscriber receives the props, and you should return only what every subscriber may see. -->
props は JSON オブジェクトとしてエンコードできる必要があります。props はイベントのペイロードとともに送信されるため、すべての購読者が受信します。そのため、すべての購読者が閲覧できる情報だけを返す必要があります。

<a name="when-broadcasts-publish"></a>
<!-- ## When broadcasts publish -->
## When broadcasts publish

<!-- `Event`, `Send`, and `Dispatch` prepare the broadcast's channels, name, and payload, then queue a job that publishes the broadcast. If Reverb is down, the job tries again, up to three times, one second and then five seconds apart. -->
`Event`、`Send`、`Dispatch` は、ブロードキャストのチャンネル、名前、ペイロードを準備してから、ブロードキャストを配信するジョブをキューに追加します。Reverb が停止している場合、ジョブは最初に 1 秒、次に 5 秒の間隔を空けて、最大 3 回再試行します。

<!-- Some broadcasts belong on a queue of their own, such as a busy feed that shouldn't hold up your other jobs. An event may choose its own queue connection and queue with a `BroadcastQueue` method. An empty string keeps the default, so this event changes only the queue: -->
ほかのジョブを遅延させるべきではない高頻度のフィードなど、専用のキューを使うべきブロードキャストもあります。イベントは `BroadcastQueue` メソッドで、独自のキュー接続とキューを選択できます。空文字列を指定するとデフォルトが維持されるため、このイベントではキューだけを変更します。

```go
func (OrderShipped) BroadcastQueue() (connection, queue string) {
	return "", "broadcasts"
}
```

<!-- To choose them for one call instead, such as for a one-off broadcast, start it with `broadcast.OnConnection("database")` or `broadcast.OnQueue("exports")`, as in `broadcast.OnQueue("exports").Send(...)`. When an event has a `BroadcastQueue` method, Laravel uses the connection and queue that the method returns. Otherwise, Laravel uses `OnConnection` and `OnQueue` when you call them, and `BROADCAST_QUEUE_CONNECTION` and `BROADCAST_QUEUE` when you don't. -->
単発のブロードキャストなど、1 回の呼び出しに対してこれらを選択するには、`broadcast.OnQueue("exports").Send(...)` のように `broadcast.OnConnection("database")` または `broadcast.OnQueue("exports")` から始めます。イベントに `BroadcastQueue` メソッドがある場合、Laravel はそのメソッドが返す接続とキューを使用します。それ以外の場合、Laravel は `OnConnection` と `OnQueue` を呼び出していればそれらを使用し、呼び出していなければ `BROADCAST_QUEUE_CONNECTION` と `BROADCAST_QUEUE` を使用します。

<a name="publishing-at-once"></a>
<!-- ### Publishing at once -->
### Publishing at once

<!-- Some updates must reach the browser without waiting for a worker, such as the latest bid in a live auction. To publish an event without the queue, give it a `BroadcastNow` method that returns `true`: -->
ライブオークションの最新の入札額など、ワーカーを待たずにブラウザへ届ける必要がある更新もあります。キューを使わずにイベントを配信するには、`true`を返す`BroadcastNow`メソッドをイベントに追加します:

```go
func (OrderShipped) BroadcastNow() bool {
	return true
}
```

<!-- The broadcast then publishes before `Event` or `Dispatch` returns, and those functions return Reverb's error, such as when the server is down. For a one-off broadcast, call `SendNow` instead of `Send`. The visitor waits while Laravel publishes, and a failed broadcast isn't tried again, so most applications should keep the queue. -->
すると、`Event`または`Dispatch`が戻る前にブロードキャストが配信され、サーバーが停止している場合などには、これらの関数がReverbのエラーを返します。単発のブロードキャストでは、`Send`の代わりに`SendNow`を呼び出します。Laravelが配信している間、訪問者は待機することになり、失敗したブロードキャストは再試行されないため、ほとんどのアプリケーションではキューを使い続けるべきです。

<a name="database-transactions"></a>
<!-- ### Database transactions -->
### Database transactions

<!-- Browsers shouldn't hear about an order that then rolls back. Inside a [transaction](database.md#transactions), dispatch the event with `event.Dispatch` and the transaction's context. The event's broadcast joins the queue once the outermost transaction commits, or publishes at the commit with `BroadcastNow`, and a rollback discards the broadcast: -->
後でロールバックされる注文について、ブラウザに通知すべきではありません。[transaction](database.md#transactions)内では、`event.Dispatch`とトランザクションのコンテキストを使ってイベントをディスパッチします。イベントのブロードキャストは、最も外側のトランザクションがコミットされるとキューに追加され、`BroadcastNow`を使う場合はコミット時に配信されます。ロールバックすると、ブロードキャストは破棄されます:

```go
err := db.Transaction(r, func(ctx context.Context) error {
	if _, err := db.Table("orders").Where("id", "=", 42).Update(ctx, db.Values{"status": "shipped"}); err != nil {
		return err
	}

	return event.Dispatch(broadcast.ToOthers(ctx), events.OrderShipped{OrderID: 42})
})
```

<!-- When a broadcast fails to queue or publish after the commit, the order stays shipped, and `Transaction` reports the error rather than returning it. To learn more about events that wait for a commit, check out the events guide's section on [database transactions](events.md#database-transactions). A one-off `Send` with the transaction's `ctx` waits for the commit too, as every queued job does. `SendNow` publishes at once, so to publish after the commit, call it from [`db.AfterCommit`](database.md#after-commit-work). -->
コミット後にブロードキャストのキューへの追加または配信が失敗しても、注文は発送済みのままとなり、`Transaction`はエラーを返すのではなく報告します。コミットを待つイベントについて詳しくは、イベントガイドの[database transactions](events.md#database-transactions)のセクションを参照してください。トランザクションの`ctx`を使う単発の`Send`も、キューに追加されるすべてのジョブと同様にコミットを待ちます。`SendNow`は即座に配信するため、コミット後に配信するには[`db.AfterCommit`](database.md#after-commit-work)から呼び出してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test code that broadcasts, you'll usually check what it broadcast without running Reverb. `broadcasttest.New` installs a fake connection in your test's application that records broadcasts instead of queueing or publishing them. Build the client, pass the client to `broadcasttest.New`, then assert on what the fake recorded. For example, this test ships an order and checks the broadcast's channel and payload: -->
ブロードキャストを行うコードをテストするときは、通常、Reverbを実行せずに何がブロードキャストされたかを確認します。`broadcasttest.New`は、テストのアプリケーションにフェイク接続を設定し、ブロードキャストをキューに追加したり配信したりする代わりに記録します。クライアントを作成して`broadcasttest.New`に渡し、フェイクが記録した内容をアサートします。たとえば、次のテストは注文を発送し、ブロードキャストのチャンネルとペイロードを確認します:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/broadcast"
	"github.com/laravel/go-framework/broadcasttest"

	"app/events"
	"app/tests"
)

func TestShippingAnOrderBroadcastsIt(t *testing.T) {
	client := tests.New(t)
	broadcasts := broadcasttest.New(client)

	client.Post("/orders/42/ship", nil).AssertNoContent()

	broadcasts.AssertBroadcastedWhere[events.OrderShipped](func(b broadcasttest.Broadcast) bool {
		return b.Channels[0] == broadcast.Private("orders.42") &&
			b.Payload()["tracking_number"] == "TRACK-123" &&
			b.Payload()["InternalNote"] == nil
	})
}
```

<!-- `Payload` decodes the payload as JSON, so a number in it is a `float64`. Each recorded `Broadcast` also says how it would have traveled: `Queued` is `false` for a broadcast that publishes at once, and `QueueConnection` and `Queue` name where its job would have gone, or are empty for the defaults. An event that you dispatch, or a broadcast that you send, inside a transaction reaches the fake at the commit, and a rollback drops it. The fake also has `AssertBroadcasted`, `AssertBroadcastedTimes`, `AssertNotBroadcasted`, and `AssertNothingBroadcasted`, and `Broadcasted` returns an event type's broadcasts. To check a one-off broadcast, read it by its event name: -->
`Payload`はペイロードをJSONとしてデコードするため、その中の数値は`float64`になります。記録された各`Broadcast`には、どのように送られるはずだったかも示されます。即座に配信されるブロードキャストでは`Queued`が`false`となり、`QueueConnection`と`Queue`はジョブの送信先を示します。デフォルトを使う場合、これらは空になります。トランザクション内でディスパッチしたイベントや送信したブロードキャストは、コミット時にフェイクに届き、ロールバックすると破棄されます。フェイクには`AssertBroadcasted`、`AssertBroadcastedTimes`、`AssertNotBroadcasted`、`AssertNothingBroadcasted`もあり、`Broadcasted`はイベント型のブロードキャストを返します。単発のブロードキャストを確認するには、イベント名で取得します:

```go
progress := broadcasts.Named("export.progress")
if len(progress) != 1 || progress[0].Payload()["percent"] != 75.0 {
	t.Errorf("the export's progress was broadcast as %v", progress)
}
```

<!-- The fake doesn't sign subscriptions, so Laravel still authorizes them with your configured connection's credentials. To test your channels, set a `reverb` connection with test credentials in the test's configuration, and post to `/broadcasting/auth`. For example, this test checks that a guest can't subscribe to an order's channel: -->
フェイクはサブスクリプションに署名しないため、Laravelは引き続き、設定済みの接続の認証情報を使ってサブスクリプションを認可します。チャンネルをテストするには、テストの設定でテスト用の認証情報を持つ`reverb`接続を設定し、`/broadcasting/auth`にPOSTします。たとえば、次のテストはゲストが注文のチャンネルを購読できないことを確認します:

```go
options := bootstrap.Options()
options.Config = laraveltest.Config()
options.Config.Broadcasting.Connection = "reverb"
reverb := options.Config.Broadcasting.Connections["reverb"]
reverb.AppID, reverb.Key, reverb.Secret = "app", "key", "secret"
options.Config.Broadcasting.Connections["reverb"] = reverb
client := laraveltest.New(t, options)

client.Post("/broadcasting/auth", url.Values{
	"socket_id":    {"123.456"},
	"channel_name": {"private-orders.42"},
}).AssertForbidden()
```

<!-- An [event fake](events.md#testing-events) records an event without running its listeners or broadcasting it, so use the broadcast fake on its own to test broadcasts. A [queue fake](queues.md#testing) without the broadcast fake records each broadcast's job and doesn't run it, so give a test that fakes the queue a broadcast fake too. -->
[event fake](events.md#testing-events)はリスナーを実行したりブロードキャストしたりせずにイベントを記録するため、ブロードキャストをテストするにはブロードキャストのフェイクを単独で使ってください。ブロードキャストのフェイクを併用しない[queue fake](queues.md#testing)は、各ブロードキャストのジョブを記録して実行しないため、キューをフェイクにするテストにはブロードキャストのフェイクも追加してください。
