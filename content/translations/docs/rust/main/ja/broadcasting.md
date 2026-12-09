<!-- # Broadcasting -->
# Broadcasting

<!--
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
-->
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

<!-- While a user looks at a page, the data behind it may change: their order ships, a deploy finishes, or a teammate joins the room. Instead of having the page poll your server for changes, your application may broadcast its [events](events.md) to the browser over a WebSocket connection. -->
ユーザーがページを見ている間にも、その背後にあるデータは変化することがあります。注文が発送されたり、デプロイが完了したり、チームメイトがルームに参加したりします。ページからサーバーに変更をポーリングする代わりに、アプリケーションはWebSocket接続を介して[events](events.md)をブラウザーにブロードキャストできます。

<!-- Say a user keeps their order's page open while the warehouse packs it. When the order ships, your application dispatches an `OrderShipped` event, and its listeners email the tracking number. With broadcasting, the same event also reaches the user's browser, which shows the tracking number without a refresh. -->
倉庫で注文の商品を梱包している間、ユーザーが注文ページを開いたままにしているとします。注文が発送されると、アプリケーションは`OrderShipped`イベントをディスパッチし、そのリスナーが追跡番号をメールで送信します。ブロードキャストを使うと、同じイベントがユーザーのブラウザーにも届き、ページを再読み込みせずに追跡番号が表示されます。

<!-- Laravel publishes events to a [Reverb](https://reverb.laravel.com) server, which holds the browsers' WebSocket connections. Each event goes to one or more named channels, and each page subscribes to the channels it needs with Laravel Echo, or with Inertia's [live props](inertia.md#live-props). Anyone may subscribe to a public channel. Your application decides who may subscribe to a private channel, and to a presence channel, which also tells each subscriber who else is subscribed. -->
Laravelは[Reverb](https://reverb.laravel.com)サーバーにイベントを発行します。このサーバーはブラウザーとのWebSocket接続を維持します。各イベントは1つ以上の名前付きチャンネルに送られ、各ページはLaravel Echo、またはInertiaの[live props](inertia.md#live-props)を使って必要なチャンネルを購読します。パブリックチャンネルは誰でも購読できます。プライベートチャンネルとプレゼンスチャンネルを誰が購読できるかは、アプリケーションが決定します。プレゼンスチャンネルは、ほかに誰が購読しているかも各購読者に通知します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- `BROADCAST_CONNECTION` selects how Laravel publishes: -->
`BROADCAST_CONNECTION`でLaravelの発行方法を選択します:

<!--
| Connection | Publishes |
| --- | --- |
| `reverb` | To a Reverb server |
| `log` | Nowhere. It writes each broadcast's event name, channels, and payload to the log. The skeleton uses it for local development. |
| `discard` | Nowhere, and logs nothing. A missing or empty `BROADCAST_CONNECTION` selects it. |
-->
| 接続 | 配信先 |
| --- | --- |
| `reverb` | Reverb サーバーへ |
| `log` | どこにも配信しません。各ブロードキャストのイベント名、チャンネル、ペイロードをログに書き込みます。スケルトンではローカル開発にこれを使用します。 |
| `discard` | どこにも配信せず、何もログに記録しません。`BROADCAST_CONNECTION` が存在しないか空の場合に選択されます。 |

<!-- To publish to Reverb, you need a running Reverb server. [Reverb's documentation](https://laravel.com/docs/reverb) describes how to run one. Then set the same application credentials that your Reverb server uses: -->
Reverb に配信するには、稼働中の Reverb サーバーが必要です。起動方法は [Reverb's documentation](https://laravel.com/docs/reverb) で説明されています。その後、Reverb サーバーが使用するものと同じアプリケーション認証情報を設定します。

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
`REVERB_APP_SECRET` はサーバー上に保持してください。ブラウザーに必要なのはアプリケーションキーだけです。

<!-- Laravel delivers broadcasts through your [queue](queues.md), so run a [queue worker](queues.md#running-the-worker) whenever you expect broadcasts to reach the browser, in development too. Until a worker runs, broadcasts wait in the queue. `BROADCAST_QUEUE_CONNECTION` and `BROADCAST_QUEUE` choose the queue connection and the queue for broadcasts. They default to your default queue connection and its default queue. To publish without the queue, see [Queues and transactions](#delivery-and-transactions). -->
Laravel は [queue](queues.md) を通じてブロードキャストを配信するため、開発時も含め、ブラウザーにブロードキャストを届けるには [queue worker](queues.md#running-the-worker) を実行してください。ワーカーが実行されるまで、ブロードキャストはキューで待機します。`BROADCAST_QUEUE_CONNECTION` と `BROADCAST_QUEUE` は、ブロードキャスト用のキュー接続とキューを指定します。デフォルトでは、デフォルトのキュー接続とそのデフォルトのキューが使用されます。キューを使わずに配信するには、[Queues and transactions](#delivery-and-transactions) を参照してください。

<a name="broadcasting-events"></a>
<!-- ## Broadcasting events -->
## Broadcasting events

<!-- Any [event](events.md#defining-events) may broadcast. Name its channels in its `#[event(broadcast(..))]` attribute. This `OrderShipped` event broadcasts on a private channel for its order: -->
どの [event](events.md#defining-events) でもブロードキャストできます。`#[event(broadcast(..))]` 属性でチャネル名を指定してください。この `OrderShipped` イベントは、その注文用のプライベートチャネルでブロードキャストします。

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

<!-- Then dispatch the event as you would any other, such as from the handler that ships the order: -->
次に、注文を発送するハンドラー内などで、ほかのイベントと同じようにイベントをディスパッチします。

```rust
OrderShipped {
    order_id: 42,
    tracking_number: "TRACK-123".into(),
    internal_note: "Packed by warehouse B".into(),
}
.dispatch()
.await?;
```

<!-- This publishes an `OrderShipped` event to the `private-orders.42` channel, with `order_id` and `tracking_number` in its payload. The event's [listeners](events.md#defining-listeners) still run. -->
これにより、ペイロードに `order_id` と `tracking_number` を含む `OrderShipped` イベントが `private-orders.42` チャネルに配信されます。イベントの [listeners](events.md#defining-listeners) も引き続き実行されます。

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- Use `public`, `private`, or `presence` to choose each channel's type, and repeat them to publish to several channels. Each `{field}` placeholder takes the value of that field of the event, even a private one. A [model](models.md) field gives its route key, so a [channel callback](#authorizing-subscriptions) can bind the model again: -->
`public`、`private`、または `presence` を使用して各チャネルの種類を選択し、複数のチャネルに配信するにはこれらを繰り返し指定します。各 `{field}` プレースホルダーには、イベントの該当フィールドの値が入ります。プライベートフィールドでも同様です。[model](models.md) フィールドはそのルートキーを返すため、[channel callback](#authorizing-subscriptions) でモデルを再度バインドできます。

```rust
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

<!-- Use private channels for anything about one user or one order, because anyone may subscribe to a public channel. -->
パブリックチャネルは誰でも購読できるため、特定のユーザーや注文に関する情報にはプライベートチャネルを使用してください。

<!-- The event's name defaults to the struct's name, such as `OrderShipped`, and `name` replaces it. To listen for a name that contains dots, Echo needs a leading dot, as in `'.order.shipped'`. [Listening for events](#listening-for-events) explains why. -->
イベント名はデフォルトで `OrderShipped` のような構造体名になり、`name` で置き換えられます。ドットを含む名前をリッスンするには、Echo では `'.order.shipped'` のように先頭にドットを付ける必要があります。その理由は [Listening for events](#listening-for-events) で説明されています。

<a name="the-payload"></a>
<!-- ### The payload -->
### The payload

<!-- The payload holds the event's `pub` fields, and leaves out private and `pub(crate)` fields, so `internal_note` above never reaches the browser. Each `pub` field must implement `Serialize`. To leave out a `pub` field, or to rename one, mark it: -->
ペイロードにはイベントの `pub` フィールドが含まれ、プライベートフィールドと `pub(crate)` フィールドは除外されるため、上記の `internal_note` がブラウザに届くことはありません。各 `pub` フィールドは `Serialize` を実装する必要があります。`pub` フィールドを除外したり、名前を変更したりするには、次のように指定します:

```rust
#[derive(Event)]
#[event(broadcast(private = "orders.{order_id}"))]
pub struct OrderShipped {
    pub order_id: i64,
    #[event(rename = "trackingNumber")]
    pub tracking_number: String,
    #[event(skip)]
    pub warehouse: String,
}
```

<!-- Every subscriber receives the same payload, so broadcast only what every subscriber may see. -->
すべての購読者が同じペイロードを受信するため、すべての購読者に公開してよい情報だけをブロードキャストしてください。

<a name="custom-broadcasts"></a>
<!-- ### Custom broadcasts -->
### Custom broadcasts

<!-- When the attribute isn't enough, such as for a payload with its own shape, or for an update that only some dispatches should broadcast, write `#[event(broadcast)]` and implement `Broadcast` yourself. `broadcast_on` returns the channels, and you may also implement `broadcast_with` for the payload, `broadcast_as` for the name, and `broadcast_when` to skip some dispatches: -->
独自の構造を持つペイロードや、一部のディスパッチでのみブロードキャストする更新など、属性だけでは対応できない場合は、`#[event(broadcast)]` を記述し、`Broadcast` を自分で実装してください。`broadcast_on` はチャネルを返します。また、ペイロードには `broadcast_with`、名前には `broadcast_as`、一部のディスパッチをスキップするには `broadcast_when` を実装できます:

```rust
use laravel::broadcast::{Broadcast, Channel};
use laravel::event::Event;
use serde_json::Value;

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

<!-- `broadcast_with` returns a JSON object. When `broadcast_when` returns `false`, Laravel skips only the broadcast, and the event's listeners still run. To send new values for Inertia's live props, implement `broadcast_props`, as [Inertia](inertia.md#broadcast-new-values) describes. -->
`broadcast_with` は JSON オブジェクトを返します。`broadcast_when` が `false` を返すと、Laravel はブロードキャストだけをスキップし、イベントのリスナーは引き続き実行されます。Inertia のライブ props に新しい値を送信するには、[Inertia](inertia.md#broadcast-new-values) の説明に従って `broadcast_props` を実装してください。

<a name="authorizing-subscriptions"></a>
<!-- ## Authorizing subscriptions -->
## Authorizing subscriptions

<!-- Before a browser subscribes to a private or presence channel, Echo asks your application whether the current user may subscribe. The skeleton registers its channels in `src/routes/channels.rs`, and `src/app.rs` passes them to `routing.channels`, which answers Echo's requests at `POST /broadcasting/auth`. Each channel takes a pattern and a callback, which may take the same arguments as a [handler](handlers.md), such as `Auth`, `Params`, and models. -->
ブラウザがプライベートチャネルまたはプレゼンスチャネルを購読する前に、Echo は現在のユーザーが購読してよいかをアプリケーションに問い合わせます。スケルトンは `src/routes/channels.rs` でチャネルを登録し、`src/app.rs` がそれらを `routing.channels` に渡します。これは `POST /broadcasting/auth` で Echo のリクエストに応答します。各チャネルはパターンとコールバックを受け取り、コールバックは [handler](handlers.md) と同じ引数（`Auth`、`Params`、モデルなど）を受け取ることができます。

<!-- Say your application has an `Order` [model](models.md), and each user belongs to a team through a `team_id` column. These channels let a user subscribe to their own orders, and to their team's presence channel: -->
アプリケーションに `Order` [model](models.md) があり、各ユーザーが `team_id` カラムを通じてチームに所属しているとします。これらのチャネルにより、ユーザーは自分の注文と、所属するチームのプレゼンスチャネルを購読できます:

```rust
use laravel::auth::Auth;
use laravel::broadcast::{Channels, Member};
use laravel::prelude::*;

pub fn routes(channel: &mut Channels) {
    channel.private("orders.{order}", order);
    channel.presence("teams.{team}", team);
}

async fn order(order: Order, auth: Auth<User>) -> laravel::Result<bool> {
    let Some(user) = auth.user().await? else {
        return Ok(false);
    };

    Ok(order.user_id == user.id)
}

async fn team(Params(team): Params<i64>, auth: Auth<User>) -> laravel::Result<Option<Member>> {
    let Some(user) = auth.user().await? else {
        return Ok(None);
    };

    if user.team_id != team {
        return Ok(None);
    }

    Ok(Some(Member::new(user.id.to_string(), json!({ "id": user.id, "name": user.name }))?))
}
```

<!-- A private channel's callback returns `true` to let the user subscribe. A presence channel's callback returns the `Member` that the channel's other subscribers see, or `None` to refuse. Return only the member information every subscriber may see. -->
プライベートチャネルのコールバックは、ユーザーの購読を許可するために `true` を返します。プレゼンスチャネルのコールバックは、そのチャネルのほかの購読者に表示される `Member` を返すか、拒否するために `None` を返します。すべての購読者に公開してよいメンバー情報だけを返してください。

<!-- Patterns leave out the `private-` or `presence-` prefix, and each `{parameter}` matches one dot-separated part of the channel name. A browser can't subscribe to a private or presence channel that you didn't register. -->
パターンには `private-` または `presence-` のプレフィックスを含めず、各 `{parameter}` はチャネル名をドットで区切った部分の1つに一致します。ブラウザは、登録されていないプライベートチャネルやプレゼンスチャネルを購読できません。

<!-- A callback binds a model as a handler does, from the [route parameter](models.md#route-model-binding) named after it, so `order: Order` reads `{order}`. As in a nested route, `teams.{team}.orders.{order}` binds the order only when it belongs to the team. When no row matches, or the parameter doesn't parse, Laravel refuses the subscription with a `403` and doesn't call your callback. -->
コールバックはハンドラと同様に、モデルに対応する名前の [route parameter](models.md#route-model-binding) からモデルをバインドするため、`order: Order` は `{order}` を読み取ります。ネストされたルートと同様に、`teams.{team}.orders.{order}` は注文がそのチームに属している場合にのみ注文をバインドします。一致する行がない場合、またはパラメータを解析できない場合、Laravel は `403` で購読を拒否し、コールバックを呼び出しません。

<!--
> [!WARNING]
> Registering a channel doesn't log anyone in. A callback that returns `true` without checking the user lets guests subscribe too.
-->
> [!WARNING]
> チャネルを登録しても、誰かがログインするわけではありません。ユーザーを確認せずに `true` を返すコールバックは、ゲストにも購読を許可します。

<!-- The skeleton registers an `example-channel` that returns `true`. Replace it with your application's channels. -->
スケルトンは、`true` を返す `example-channel` を登録します。これをアプリケーションのチャネルに置き換えてください。

<a name="receiving-broadcasts"></a>
<!-- ## Receiving broadcasts -->
## Receiving broadcasts

<!-- In the browser, [Laravel Echo](https://github.com/laravel/echo) subscribes to channels and listens for events. Echo provides hooks for React, which the skeleton uses. -->
ブラウザでは、[Laravel Echo](https://github.com/laravel/echo) がチャネルを購読し、イベントをリッスンします。Echo は React 用のフックを提供しており、スケルトンはそれを使用しています。

<!-- If a page only needs to reload or update its Inertia props when an event arrives, use [live props](inertia.md#live-props) instead of listening yourself. -->
イベントの到着時にページを再読み込みするか、その Inertia props を更新するだけでよい場合は、自分でリッスンする代わりに [live props](inertia.md#live-props) を使用してください。

<a name="installing-echo"></a>
<!-- ### Installing Echo -->
### Installing Echo

<!-- Reverb speaks the Pusher protocol, so install Echo's React package along with `laravel-echo` and `pusher-js`: -->
Reverb は Pusher プロトコルで通信するため、Echo の React パッケージを `laravel-echo` および `pusher-js` とともにインストールしてください。

```shell
npm install @laravel/echo-react laravel-echo pusher-js
```

<!-- Echo reads the Reverb server's address from Vite's environment. The skeleton's `.env` passes the server's values to Vite with these lines. The browser gets the application key, never the secret: -->
Echo は Vite の環境から Reverb サーバーのアドレスを読み取ります。スケルトンの `.env` は、以下の行でサーバーの値を Vite に渡します。ブラウザが取得するのはアプリケーションキーであり、シークレットを取得することはありません。

```ini
VITE_REVERB_APP_KEY="${REVERB_APP_KEY}"
VITE_REVERB_HOST="${REVERB_HOST}"
VITE_REVERB_PORT="${REVERB_PORT}"
VITE_REVERB_SCHEME="${REVERB_SCHEME}"
```

<!-- Then configure Echo once, at the top of `resources/js/app.tsx`: -->
次に、`resources/js/app.tsx`の先頭で一度だけEchoを設定します。

```js
import { configureEcho } from '@laravel/echo-react';

configureEcho({
    broadcaster: 'reverb',
    namespace: false,
});
```

<!-- By default, Echo prefixes every event name with an `App.Events` namespace, which Laravel's events don't have. `namespace: false` turns the prefix off, so you listen for an event by the name it broadcasts with, such as `'OrderShipped'`. -->
デフォルトでは、Echoはすべてのイベント名に`App.Events`名前空間をプレフィックスとして付加しますが、Laravelのイベントにはこの名前空間がありません。`namespace: false`でプレフィックスを無効にすると、`'OrderShipped'`など、イベントがブロードキャストされるときの名前でリッスンできます。

<!-- Finally, rebuild your assets with `npm run build`, or run `npm run dev` while you develop. -->
最後に、`npm run build`でアセットを再ビルドするか、開発中は`npm run dev`を実行します。

<a name="listening-for-events"></a>
<!-- ### Listening for events -->
### Listening for events

<!-- Call `useEcho` in a component with the channel name, the event name, and a callback. Echo sends the authorization request for the private channel, and leaves the channel when the component unmounts: -->
コンポーネント内で、チャンネル名、イベント名、コールバックを指定して`useEcho`を呼び出します。Echoはプライベートチャンネルの認可リクエストを送信し、コンポーネントがアンマウントされるとチャンネルから退出します。

```js
import { useEcho } from '@laravel/echo-react';

export function OrderStatus({ order }) {
    useEcho(`orders.${order.id}`, 'OrderShipped', (event) => {
        console.log(event.tracking_number);
    });

    // ...
}
```

<!-- The callback receives the event's payload. You may listen for several events on the same channel by passing an array of names: -->
コールバックはイベントのペイロードを受け取ります。名前の配列を渡すことで、同じチャンネル上の複数のイベントをリッスンできます。

```js
useEcho(`orders.${order.id}`, ['OrderShipped', 'OrderCancelled'], (event) => {
    console.log(event.order_id);
});
```

<!-- In TypeScript, you may describe the payload so the callback is typed: -->
TypeScriptでは、ペイロードの型を定義して、コールバックに型を付けることができます。

```ts
type OrderShippedPayload = {
    order_id: number;
    tracking_number: string;
};

useEcho<OrderShippedPayload>(`orders.${order.id}`, 'OrderShipped', (event) => {
    console.log(event.tracking_number);
});
```

<!-- `useEcho` also returns functions that stop and restart listening, or leave the channel early: -->
`useEcho`は、リッスンを停止・再開したり、チャンネルから早めに退出したりするための関数も返します。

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
> `namespace: false`では、Echoは名前に含まれる各ドットをバックスラッシュに変換します。ドットを含む名前には、`'.order.shipped'`や`'.export.progress'`のように、先頭にドットを付けてください。先頭のドットは、名前の残りの部分をそのまま使用するようEchoに指示します。

<a name="public-and-presence-channels"></a>
<!-- ### Public and presence channels -->
### Public and presence channels

<!-- `useEcho` subscribes to private channels. To subscribe to a public channel, use `useEchoPublic`: -->
`useEcho` はプライベートチャンネルを購読します。パブリックチャンネルを購読するには、`useEchoPublic` を使用します。

```js
import { useEchoPublic } from '@laravel/echo-react';

useEchoPublic('deploys', 'DeployFinished', (event) => {
    console.log(event.environment);
});
```

<!-- A presence channel also tells each subscriber who else is subscribed. Subscribe with `useEchoPresence`, then pass callbacks to the channel's `here`, `joining`, and `leaving` methods. `here` receives the members already on the channel, and `joining` and `leaving` receive one member each. A member is the information your channel's callback returned in its `Member`: -->
プレゼンスチャンネルは、他に誰が購読しているかも各購読者に通知します。`useEchoPresence` で購読し、チャンネルの `here`、`joining`、`leaving` メソッドにコールバックを渡します。`here` はすでにチャンネルに参加しているメンバーを受け取り、`joining` と `leaving` はそれぞれ1人のメンバーを受け取ります。メンバーとは、チャンネルのコールバックがその `Member` で返した情報です。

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
ブラウザは、「このユーザーが入力中です」のように、アプリケーションが受け取る必要のない情報を他のブラウザに伝える必要がある場合があります。チャンネルの `whisper` メソッドを使って Reverb 経由で直接送信し、`listenForWhisper` で受信します。クライアントイベントは、プライベートチャンネルとプレゼンスチャンネルで動作します。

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
ブラウザが接続されているかどうかを表示するには、`useConnectionStatus` で接続状態を読み取ります。状態は `connected`、`connecting`、`reconnecting`、`disconnected`、`failed` のいずれかです。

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

<!-- The browser whose request caused an event usually doesn't need to hear about it, because it already shows the change. To leave that browser out, dispatch the event with `broadcast::event` and `to_others`: -->
イベントの原因となったリクエストを送信したブラウザには、通常、そのイベントを通知する必要はありません。すでに変更が表示されているためです。そのブラウザを除外するには、`broadcast::event` と `to_others` を使ってイベントをディスパッチします。

```rust
use laravel::broadcast;

broadcast::event(OrderShipped {
    order_id: 42,
    tracking_number: "TRACK-123".into(),
    internal_note: "Packed by warehouse B".into(),
})
.to_others()
.await?;
```

<!-- `to_others` reads the socket ID in the request's `X-Socket-ID` header, and leaves out only that browser tab, not the user's other tabs. Inertia's client sends the header once you pass Echo to its `live` option, as [live props](inertia.md#live-props) shows, and Echo adds it to Axios requests. When your own code sends a request with `fetch`, add the header yourself, with the ID from Echo's `useSocketId` hook. Outside a request, such as in a job, name the socket with `except_socket("123.456")`. -->
`to_others` はリクエストの `X-Socket-ID` ヘッダーからソケット ID を読み取り、そのブラウザのタブだけを除外します。同じユーザーの他のタブは除外しません。[live props](inertia.md#live-props) で示すように、Inertia のクライアントは `live` オプションに Echo を渡すとこのヘッダーを送信し、Echo は Axios リクエストにこのヘッダーを追加します。独自のコードで `fetch` を使ってリクエストを送信する場合は、Echo の `useSocketId` フックから取得した ID を使って、自分でヘッダーを追加してください。ジョブ内など、リクエストの外では、`except_socket("123.456")` でソケットを指定します。

<!-- `broadcast::event` runs the same dispatch as `dispatch`, listeners included, with these options: -->
`broadcast::event` は、次のオプションを使用して、リスナーを含めて `dispatch` と同じディスパッチを実行します。

<!--
| Method | Does |
| --- | --- |
| `to_others()` | Leaves out the browser that sent the current request |
| `except_socket(id)` | Leaves out this socket |
| `via(name)` | Publishes through this broadcast connection |
| `on_connection(name)`, `on_queue(name)` | Delivers through this queue connection, or on this queue |
-->
| メソッド | 動作 |
| --- | --- |
| `to_others()` | 現在のリクエストを送信したブラウザーを除外します |
| `except_socket(id)` | このソケットを除外します |
| `via(name)` | このブロードキャスト接続を通じて発行します |
| `on_connection(name)`, `on_queue(name)` | このキュー接続を介して、またはこのキュー上で配信します |

<a name="one-off-broadcasts"></a>
<!-- ## One-off broadcasts -->
## One-off broadcasts

<!-- Some messages don't need an event type of their own, such as the progress of a long export. To publish one, name the channel, then send an event name and a payload. Say a job exports a report, and knows its `export_id`: -->
時間のかかるエクスポートの進捗など、専用のイベント型を必要としないメッセージもあります。このようなメッセージを配信するには、チャネル名を指定してから、イベント名とペイロードを送信します。たとえば、レポートをエクスポートするジョブが、その `export_id` を把握しているとします:

```rust
use laravel::broadcast;

broadcast::private(format!("exports.{export_id}"))
    .send("export.progress", json!({ "percent": 75 }))
    .await?;
```

<!-- `broadcast::public`, `broadcast::private`, and `broadcast::presence` take the channel name without its prefix. `send` delivers through the queue, as events do, and `send_now` publishes at once. Both take the options in [Dispatch options](#dispatch-options). Echo listens for this message as `'.export.progress'`, with a leading dot because the name contains dots. -->
`broadcast::public`、`broadcast::private`、`broadcast::presence` は、プレフィックスを除いたチャネル名を受け取ります。`send` はイベントと同様にキュー経由で配信し、`send_now` は即座に配信します。どちらも [Dispatch options](#dispatch-options) のオプションを受け取ります。Echo はこのメッセージを `'.export.progress'` としてリッスンします。名前にドットが含まれるため、先頭にドットを付けます。

<!-- A one-off broadcast doesn't dispatch an event, so no listener runs. -->
単発のブロードキャストはイベントをディスパッチしないため、リスナーは実行されません。

<a name="delivery-and-transactions"></a>
<!-- ## Queues and transactions -->
## Queues and transactions

<!-- Dispatching a broadcast event prepares its channels and payload, then queues a job that publishes them. If Reverb is down, the job retries. If Reverb refuses the broadcast, such as for a wrong `REVERB_APP_SECRET`, the job fails at once, and its error gives Reverb's reason. Inside a [database transaction](events.md#database-transactions), the event waits for the commit, and a rollback discards it, so browsers never hear about data that rolled back. -->
ブロードキャストイベントをディスパッチすると、チャネルとペイロードが準備され、それらを配信するジョブがキューに追加されます。Reverb が停止している場合、ジョブは再試行します。`REVERB_APP_SECRET` が間違っているなどの理由で Reverb がブロードキャストを拒否した場合、ジョブは即座に失敗し、そのエラーには Reverb が示した理由が含まれます。[database transaction](events.md#database-transactions) 内では、イベントはコミットを待ち、ロールバックされると破棄されるため、ロールバックされたデータがブラウザに通知されることはありません。

<!-- To publish without the queue, add `immediately` to `broadcast`. Dispatch then publishes right away and returns Reverb's error if it fails. Inside a transaction, it publishes at the commit instead, and `db::transaction` returns a failure as an `AfterCommitError`: -->
キューを使わずに配信するには、`broadcast` に `immediately` を追加します。これにより、ディスパッチすると即座に配信され、失敗した場合は Reverb のエラーが返されます。トランザクション内では、代わりにコミット時に配信され、`db::transaction` は失敗を `AfterCommitError` として返します:

```rust
#[derive(Event)]
#[event(broadcast(public = "orders", immediately))]
pub struct OrderShipped {
    pub order_id: i64,
}
```

<!-- Most applications should keep the queue, so a Reverb outage doesn't fail the request. Use `immediately` when the update must reach browsers without waiting for a worker. -->
ほとんどのアプリケーションでは、Reverb の停止によってリクエストが失敗しないように、引き続きキューを使用するべきです。ワーカーを待たずに更新をブラウザに届ける必要がある場合は、`immediately` を使用してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- `broadcast::fake()` records broadcasts instead of publishing them. The event's listeners still run: -->
`broadcast::fake()` はブロードキャストを配信する代わりに記録します。イベントのリスナーは引き続き実行されます:

```rust
use laravel::broadcast;
use laravel::testing::prelude::*;

#[laravel::test]
async fn shipping_an_order_broadcasts_it(app: Application) -> laravel::Result<()> {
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

<!-- The fake also provides `assert_broadcasted`, `assert_broadcasted_times`, `assert_not_broadcasted`, and `assert_nothing_broadcasted`. To check a one-off broadcast, read it by its event name: -->
このフェイクは、`assert_broadcasted`、`assert_broadcasted_times`、`assert_not_broadcasted`、`assert_nothing_broadcasted` も提供します。単発のブロードキャストを確認するには、イベント名を指定して読み取ります:

```rust
let records = broadcasts.broadcast_named("export.progress");

assert_eq!(records[0].channels, ["private-exports.42"]);
assert_eq!(records[0].payload, json!({ "percent": 75 }));
```

<!-- An [event fake](events.md#testing-events) records the event without broadcasting it, so use the broadcast fake on its own to test broadcasts. -->
[event fake](events.md#testing-events) はイベントをブロードキャストせずに記録するため、ブロードキャストをテストするにはブロードキャストのフェイクを単独で使用してください。
