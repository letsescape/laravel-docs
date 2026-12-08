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
사용자가 페이지를 보는 동안에도 그 페이지의 데이터는 바뀔 수 있습니다. 주문 상품이 발송되거나, 배포가 완료되거나, 팀원이 방에 참여할 수 있습니다. 페이지에서 서버를 폴링하여 변경 사항을 확인하는 대신, 애플리케이션은 WebSocket 연결을 통해 [events](events.md)을 브라우저로 브로드캐스트할 수 있습니다.

<!-- Say a user keeps their order's page open while the warehouse packs it. When the order ships, your application dispatches an `OrderShipped` event, and its listeners email the tracking number. With broadcasting, the same event also reaches the user's browser, which shows the tracking number without a refresh. -->
창고에서 주문 상품을 포장하는 동안 사용자가 주문 페이지를 열어 둔다고 가정해 보겠습니다. 주문 상품이 발송되면 애플리케이션은 `OrderShipped` 이벤트를 디스패치하고, 해당 이벤트의 리스너는 운송장 번호를 이메일로 보냅니다. 브로드캐스팅을 사용하면 동일한 이벤트가 사용자의 브라우저에도 전달되어 새로고침 없이 운송장 번호가 표시됩니다.

<!-- Laravel publishes events to a [Reverb](https://reverb.laravel.com) server, which holds the browsers' WebSocket connections. Each event goes to one or more named channels, and each page subscribes to the channels it needs with Laravel Echo, or with Inertia's [live props](inertia.md#live-props). Anyone may subscribe to a public channel. Your application decides who may subscribe to a private channel, and to a presence channel, which also tells each subscriber who else is subscribed. -->
Laravel은 브라우저의 WebSocket 연결을 유지하는 [Reverb](https://reverb.laravel.com) 서버에 이벤트를 발행합니다. 각 이벤트는 이름이 지정된 하나 이상의 채널로 전달되며, 각 페이지는 Laravel Echo 또는 Inertia의 [live props](inertia.md#live-props)를 사용하여 필요한 채널을 구독합니다. 공개 채널은 누구나 구독할 수 있습니다. 비공개 채널과 프레즌스 채널을 구독할 수 있는 사용자는 애플리케이션이 결정하며, 프레즌스 채널은 각 구독자에게 다른 구독자가 누구인지도 알려 줍니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- `BROADCAST_CONNECTION` selects how Laravel publishes: -->
`BROADCAST_CONNECTION`는 Laravel이 발행하는 방식을 선택합니다:

<!--
| Connection | Publishes |
| --- | --- |
| `reverb` | To a Reverb server |
| `log` | Nowhere. It writes each broadcast's event name, channels, and payload to the log. The skeleton uses it for local development. |
| `discard` | Nowhere, and logs nothing. A missing or empty `BROADCAST_CONNECTION` selects it. |
-->
| 연결 | 게시 대상 |
| --- | --- |
| `reverb` | Reverb 서버로 |
| `log` | 어디에도 발행하지 않습니다. 각 브로드캐스트의 이벤트 이름, 채널, 페이로드를 로그에 기록합니다. 스켈레톤은 로컬 개발에 이를 사용합니다. |
| `discard` | 어디에도 발행하지 않으며, 아무것도 로그에 기록하지 않습니다. `BROADCAST_CONNECTION`이 없거나 비어 있으면 이 연결이 선택됩니다. |

<!-- To publish to Reverb, you need a running Reverb server. [Reverb's documentation](https://laravel.com/docs/reverb) describes how to run one. Then set the same application credentials that your Reverb server uses: -->
Reverb로 발행하려면 실행 중인 Reverb 서버가 필요합니다. [Reverb's documentation](https://laravel.com/docs/reverb)에서 서버를 실행하는 방법을 설명합니다. 그런 다음 Reverb 서버에서 사용하는 것과 동일한 애플리케이션 자격 증명을 설정하세요:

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
`REVERB_APP_SECRET`는 서버에 보관하세요. 브라우저에는 애플리케이션 키만 필요합니다.

<!-- Laravel delivers broadcasts through your [queue](queues.md), so run a [queue worker](queues.md#running-the-worker) whenever you expect broadcasts to reach the browser, in development too. Until a worker runs, broadcasts wait in the queue. `BROADCAST_QUEUE_CONNECTION` and `BROADCAST_QUEUE` choose the queue connection and the queue for broadcasts. They default to your default queue connection and its default queue. To publish without the queue, see [Queues and transactions](#delivery-and-transactions). -->
Laravel은 [queue](queues.md)를 통해 브로드캐스트를 전달하므로, 개발 중에도 브로드캐스트가 브라우저에 도달해야 할 때는 항상 [queue worker](queues.md#running-the-worker)를 실행하세요. 워커가 실행될 때까지 브로드캐스트는 큐에서 대기합니다. `BROADCAST_QUEUE_CONNECTION`와 `BROADCAST_QUEUE`는 브로드캐스트에 사용할 큐 연결과 큐를 선택합니다. 기본값은 기본 큐 연결과 해당 연결의 기본 큐입니다. 큐 없이 발행하려면 [Queues and transactions](#delivery-and-transactions)를 참조하세요.

<a name="broadcasting-events"></a>
<!-- ## Broadcasting events -->
## Broadcasting events

<!-- Any [event](events.md#defining-events) may broadcast. Name its channels in its `#[event(broadcast(..))]` attribute. This `OrderShipped` event broadcasts on a private channel for its order: -->
모든 [event](events.md#defining-events)는 브로드캐스트할 수 있습니다. `#[event(broadcast(..))]` 속성에 채널 이름을 지정하세요. 이 `OrderShipped` 이벤트는 해당 주문의 비공개 채널에서 브로드캐스트합니다:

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
그런 다음 주문을 배송하는 핸들러 등에서 다른 이벤트와 마찬가지로 이벤트를 디스패치하세요:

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
이렇게 하면 페이로드에 `order_id`와 `tracking_number`를 포함한 `OrderShipped` 이벤트가 `private-orders.42` 채널로 발행됩니다. 이벤트의 [listeners](events.md#defining-listeners)는 여전히 실행됩니다.

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- Use `public`, `private`, or `presence` to choose each channel's type, and repeat them to publish to several channels. Each `{field}` placeholder takes the value of that field of the event, even a private one. A [model](models.md) field gives its route key, so a [channel callback](#authorizing-subscriptions) can bind the model again: -->
`public`, `private` 또는 `presence`를 사용하여 각 채널의 유형을 선택하고, 여러 채널로 발행하려면 이를 반복해서 지정하세요. 각 `{field}` 플레이스홀더에는 이벤트의 해당 필드 값이 들어가며, 비공개 필드도 사용할 수 있습니다. [model](models.md) 필드는 자신의 라우트 키를 제공하므로 [channel callback](#authorizing-subscriptions)가 모델을 다시 바인딩할 수 있습니다:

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
공개 채널은 누구나 구독할 수 있으므로, 특정 사용자나 특정 주문에 관한 모든 내용에는 비공개 채널을 사용하세요.

<!-- The event's name defaults to the struct's name, such as `OrderShipped`, and `name` replaces it. To listen for a name that contains dots, Echo needs a leading dot, as in `'.order.shipped'`. [Listening for events](#listening-for-events) explains why. -->
이벤트 이름은 기본적으로 `OrderShipped` 같은 구조체 이름이며, `name`로 이를 대체합니다. 점이 포함된 이름을 수신하려면 Echo에서 `'.order.shipped'`처럼 앞에 점을 붙여야 합니다. 그 이유는 [Listening for events](#listening-for-events)에서 설명합니다.

<a name="the-payload"></a>
<!-- ### The payload -->
### The payload

<!-- The payload holds the event's `pub` fields, and leaves out private and `pub(crate)` fields, so `internal_note` above never reaches the browser. Each `pub` field must implement `Serialize`. To leave out a `pub` field, or to rename one, mark it: -->
페이로드에는 이벤트의 `pub` 필드가 포함되며, 비공개 필드와 `pub(crate)` 필드는 제외되므로 위의 `internal_note`는 브라우저에 전달되지 않습니다. 각 `pub` 필드는 `Serialize`를 구현해야 합니다. `pub` 필드를 제외하거나 이름을 변경하려면 다음과 같이 표시하세요:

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
모든 구독자가 동일한 페이로드를 받으므로, 모든 구독자가 볼 수 있는 내용만 브로드캐스트하세요.

<a name="custom-broadcasts"></a>
<!-- ### Custom broadcasts -->
### Custom broadcasts

<!-- When the attribute isn't enough, such as for a payload with its own shape, or for an update that only some dispatches should broadcast, write `#[event(broadcast)]` and implement `Broadcast` yourself. `broadcast_on` returns the channels, and you may also implement `broadcast_with` for the payload, `broadcast_as` for the name, and `broadcast_when` to skip some dispatches: -->
고유한 형태의 페이로드가 필요하거나 일부 디스패치에서만 업데이트를 브로드캐스트해야 하는 경우처럼 속성만으로 충분하지 않다면, `#[event(broadcast)]`를 작성하고 `Broadcast`를 직접 구현하세요. `broadcast_on`는 채널을 반환하며, 페이로드를 위한 `broadcast_with`, 이름을 위한 `broadcast_as`, 일부 디스패치를 건너뛰기 위한 `broadcast_when`도 구현할 수 있습니다:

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
`broadcast_with`는 JSON 객체를 반환합니다. `broadcast_when`가 `false`를 반환하면 Laravel은 브로드캐스트만 건너뛰며, 이벤트 리스너는 계속 실행됩니다. Inertia의 라이브 props에 새 값을 보내려면 [Inertia](inertia.md#broadcast-new-values)의 설명에 따라 `broadcast_props`를 구현하세요.

<a name="authorizing-subscriptions"></a>
<!-- ## Authorizing subscriptions -->
## Authorizing subscriptions

<!-- Before a browser subscribes to a private or presence channel, Echo asks your application whether the current user may subscribe. The skeleton registers its channels in `src/routes/channels.rs`, and `src/app.rs` passes them to `routing.channels`, which answers Echo's requests at `POST /broadcasting/auth`. Each channel takes a pattern and a callback, which may take the same arguments as a [handler](handlers.md), such as `Auth`, `Params`, and models. -->
브라우저가 비공개 채널이나 프레즌스 채널을 구독하기 전에 Echo는 현재 사용자가 구독할 수 있는지 애플리케이션에 묻습니다. 스켈레톤은 `src/routes/channels.rs`에 채널을 등록하고, `src/app.rs`는 이를 `routing.channels`에 전달하며, 여기에서 `POST /broadcasting/auth`로 들어오는 Echo의 요청에 응답합니다. 각 채널은 패턴과 콜백을 받으며, 콜백은 [handler](handlers.md)와 동일하게 `Auth`, `Params`, 모델 등의 인수를 받을 수 있습니다.

<!-- Say your application has an `Order` [model](models.md), and each user belongs to a team through a `team_id` column. These channels let a user subscribe to their own orders, and to their team's presence channel: -->
애플리케이션에 `Order` [model](models.md)이 있고 각 사용자가 `team_id` 열을 통해 팀에 속한다고 가정해 보겠습니다. 다음 채널을 통해 사용자는 자신의 주문과 소속 팀의 프레즌스 채널을 구독할 수 있습니다:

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
비공개 채널의 콜백은 사용자의 구독을 허용하려면 `true`를 반환합니다. 프레즌스 채널의 콜백은 해당 채널의 다른 구독자에게 표시되는 `Member`를 반환하거나, 구독을 거부하려면 `None`를 반환합니다. 모든 구독자가 볼 수 있는 멤버 정보만 반환하세요.

<!-- Patterns leave out the `private-` or `presence-` prefix, and each `{parameter}` matches one dot-separated part of the channel name. A browser can't subscribe to a private or presence channel that you didn't register. -->
패턴에서는 `private-` 또는 `presence-` 접두사를 생략하며, 각 `{parameter}`는 점으로 구분된 채널 이름의 한 부분과 일치합니다. 브라우저는 등록하지 않은 비공개 채널이나 프레즌스 채널을 구독할 수 없습니다.

<!-- A callback binds a model as a handler does, from the [route parameter](models.md#route-model-binding) named after it, so `order: Order` reads `{order}`. As in a nested route, `teams.{team}.orders.{order}` binds the order only when it belongs to the team. When no row matches, or the parameter doesn't parse, Laravel refuses the subscription with a `403` and doesn't call your callback. -->
콜백은 핸들러와 마찬가지로 모델과 같은 이름의 [route parameter](models.md#route-model-binding)에서 모델을 바인딩하므로, `order: Order`는 `{order}`를 읽습니다. 중첩 라우트에서와 마찬가지로, `teams.{team}.orders.{order}`는 주문이 해당 팀에 속한 경우에만 주문을 바인딩합니다. 일치하는 행이 없거나 매개변수를 파싱할 수 없으면 Laravel은 `403`으로 구독을 거부하고 콜백을 호출하지 않습니다.

<!--
> [!WARNING]
> Registering a channel doesn't log anyone in. A callback that returns `true` without checking the user lets guests subscribe too.
-->
> [!WARNING]
> 채널을 등록해도 사용자가 로그인되지는 않습니다. 사용자를 확인하지 않고 `true`를 반환하는 콜백은 게스트도 구독할 수 있게 합니다.

<!-- The skeleton registers an `example-channel` that returns `true`. Replace it with your application's channels. -->
스켈레톤은 `true`를 반환하는 `example-channel`을 등록합니다. 이를 애플리케이션의 채널로 교체하세요.

<a name="receiving-broadcasts"></a>
<!-- ## Receiving broadcasts -->
## Receiving broadcasts

<!-- In the browser, [Laravel Echo](https://github.com/laravel/echo) subscribes to channels and listens for events. Echo provides hooks for React, which the skeleton uses. -->
브라우저에서는 [Laravel Echo](https://github.com/laravel/echo)가 채널을 구독하고 이벤트를 수신합니다. Echo는 React용 훅을 제공하며, 스켈레톤은 이 훅을 사용합니다.

<!-- If a page only needs to reload or update its Inertia props when an event arrives, use [live props](inertia.md#live-props) instead of listening yourself. -->
이벤트가 도착했을 때 페이지를 새로고침하거나 Inertia props를 업데이트하기만 하면 되는 경우, 직접 이벤트를 수신하는 대신 [live props](inertia.md#live-props)를 사용하세요.

<a name="installing-echo"></a>
<!-- ### Installing Echo -->
### Installing Echo

<!-- Reverb speaks the Pusher protocol, so install Echo's React package along with `laravel-echo` and `pusher-js`: -->
Reverb는 Pusher 프로토콜을 사용하므로, `laravel-echo` 및 `pusher-js`와 함께 Echo의 React 패키지를 설치하세요:

```shell
npm install @laravel/echo-react laravel-echo pusher-js
```

<!-- Echo reads the Reverb server's address from Vite's environment. The skeleton's `.env` passes the server's values to Vite with these lines. The browser gets the application key, never the secret: -->
Echo는 Vite의 환경에서 Reverb 서버의 주소를 읽습니다. 스켈레톤의 `.env`는 다음 줄을 통해 서버의 값을 Vite에 전달합니다. 브라우저는 애플리케이션 키를 받으며, 시크릿은 절대 받지 않습니다:

```ini
VITE_REVERB_APP_KEY="${REVERB_APP_KEY}"
VITE_REVERB_HOST="${REVERB_HOST}"
VITE_REVERB_PORT="${REVERB_PORT}"
VITE_REVERB_SCHEME="${REVERB_SCHEME}"
```

<!-- Then configure Echo once, at the top of `resources/js/app.tsx`: -->
그런 다음 `resources/js/app.tsx`의 맨 위에서 Echo를 한 번 설정합니다:

```js
import { configureEcho } from '@laravel/echo-react';

configureEcho({
    broadcaster: 'reverb',
    namespace: false,
});
```

<!-- By default, Echo prefixes every event name with an `App.Events` namespace, which Laravel's events don't have. `namespace: false` turns the prefix off, so you listen for an event by the name it broadcasts with, such as `'OrderShipped'`. -->
기본적으로 Echo는 모든 이벤트 이름 앞에 `App.Events` 네임스페이스를 붙이는데, Laravel의 이벤트에는 이 네임스페이스가 없습니다. `namespace: false`은 이 접두사를 비활성화하므로, `'OrderShipped'`처럼 이벤트가 브로드캐스트되는 이름으로 이벤트를 수신합니다.

<!-- Finally, rebuild your assets with `npm run build`, or run `npm run dev` while you develop. -->
마지막으로 `npm run build`으로 에셋을 다시 빌드하거나, 개발하는 동안 `npm run dev`을 실행합니다.

<a name="listening-for-events"></a>
<!-- ### Listening for events -->
### Listening for events

<!-- Call `useEcho` in a component with the channel name, the event name, and a callback. Echo sends the authorization request for the private channel, and leaves the channel when the component unmounts: -->
컴포넌트에서 채널 이름, 이벤트 이름, 콜백을 전달하여 `useEcho`을 호출합니다. Echo는 비공개 채널에 대한 인가 요청을 보내고, 컴포넌트가 마운트 해제되면 채널에서 나갑니다:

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
콜백은 이벤트의 페이로드를 받습니다. 이름 배열을 전달하면 같은 채널에서 여러 이벤트를 수신할 수 있습니다:

```js
useEcho(`orders.${order.id}`, ['OrderShipped', 'OrderCancelled'], (event) => {
    console.log(event.order_id);
});
```

<!-- In TypeScript, you may describe the payload so the callback is typed: -->
TypeScript에서는 페이로드의 타입을 정의하여 콜백에 타입을 적용할 수 있습니다:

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
`useEcho`은 수신을 중지하거나 다시 시작하는 함수와 채널에서 미리 나가는 함수도 반환합니다:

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
> `namespace: false`을 사용하면 Echo는 이름에 있는 각 점을 백슬래시로 바꿉니다. 점이 포함된 이름 앞에는 `'.order.shipped'` 또는 `'.export.progress'`처럼 점을 붙이세요. 맨 앞의 점은 Echo가 나머지 이름을 그대로 사용하도록 합니다.

<a name="public-and-presence-channels"></a>
<!-- ### Public and presence channels -->
### Public and presence channels

<!-- `useEcho` subscribes to private channels. To subscribe to a public channel, use `useEchoPublic`: -->
`useEcho`는 비공개 채널을 구독합니다. 공개 채널을 구독하려면 `useEchoPublic`를 사용하세요:

```js
import { useEchoPublic } from '@laravel/echo-react';

useEchoPublic('deploys', 'DeployFinished', (event) => {
    console.log(event.environment);
});
```

<!-- A presence channel also tells each subscriber who else is subscribed. Subscribe with `useEchoPresence`, then pass callbacks to the channel's `here`, `joining`, and `leaving` methods. `here` receives the members already on the channel, and `joining` and `leaving` receive one member each. A member is the information your channel's callback returned in its `Member`: -->
프레즌스 채널은 각 구독자에게 다른 구독자가 누구인지도 알려 줍니다. `useEchoPresence`로 구독한 다음, 채널의 `here`, `joining`, `leaving` 메서드에 콜백을 전달하세요. `here`는 이미 채널에 있는 멤버들을 받고, `joining`와 `leaving`는 각각 멤버 한 명을 받습니다. 멤버는 채널의 콜백이 `Member`에서 반환한 정보입니다:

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
때로는 브라우저가 "이 사용자가 입력 중입니다"처럼 애플리케이션은 알 필요가 없는 내용을 다른 브라우저에 알려야 할 수 있습니다. 채널의 `whisper` 메서드를 사용해 Reverb를 통해 바로 전송하고, `listenForWhisper`로 수신하세요. 클라이언트 이벤트는 비공개 채널과 프레즌스 채널에서 작동합니다:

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
브라우저의 연결 여부를 표시하려면 `useConnectionStatus`로 연결 상태를 읽으세요. 상태는 `connected`, `connecting`, `reconnecting`, `disconnected` 또는 `failed`입니다:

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
이벤트를 발생시킨 요청을 보낸 브라우저는 이미 변경 사항을 표시하고 있으므로, 일반적으로 해당 이벤트를 수신할 필요가 없습니다. 해당 브라우저를 제외하려면 `broadcast::event`와 `to_others`를 사용해 이벤트를 디스패치하세요:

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
`to_others`는 요청의 `X-Socket-ID` 헤더에서 소켓 ID를 읽고, 사용자의 다른 탭은 제외하지 않고 해당 브라우저 탭만 제외합니다. [live props](inertia.md#live-props)에서 보여 주듯이 Inertia 클라이언트는 `live` 옵션에 Echo를 전달하면 해당 헤더를 전송하며, Echo는 Axios 요청에 이 헤더를 추가합니다. 직접 작성한 코드에서 `fetch`로 요청을 보낼 때는 Echo의 `useSocketId` 훅에서 가져온 ID로 헤더를 직접 추가하세요. 작업 내부처럼 요청 외부에서는 `except_socket("123.456")`로 소켓을 지정하세요.

<!-- `broadcast::event` runs the same dispatch as `dispatch`, listeners included, with these options: -->
`broadcast::event`는 다음 옵션을 사용하여 리스너를 포함해 `dispatch`와 동일한 디스패치를 실행합니다:

<!--
| Method | Does |
| --- | --- |
| `to_others()` | Leaves out the browser that sent the current request |
| `except_socket(id)` | Leaves out this socket |
| `via(name)` | Publishes through this broadcast connection |
| `on_connection(name)`, `on_queue(name)` | Delivers through this queue connection, or on this queue |
-->
| 메서드 | 동작 |
| --- | --- |
| `to_others()` | 현재 요청을 보낸 브라우저를 제외합니다 |
| `except_socket(id)` | 이 소켓을 제외함 |
| `via(name)` | 이 브로드캐스트 연결을 통해 발행합니다 |
| `on_connection(name)`, `on_queue(name)` | 이 큐 연결을 통해 또는 이 큐에서 전달합니다 |

<a name="one-off-broadcasts"></a>
<!-- ## One-off broadcasts -->
## One-off broadcasts

<!-- Some messages don't need an event type of their own, such as the progress of a long export. To publish one, name the channel, then send an event name and a payload. Say a job exports a report, and knows its `export_id`: -->
시간이 오래 걸리는 내보내기의 진행 상황처럼 별도의 이벤트 타입이 필요하지 않은 메시지도 있습니다. 이런 메시지를 발행하려면 채널을 지정한 다음 이벤트 이름과 페이로드를 전송하세요. 작업이 보고서를 내보내며 해당 보고서의 `export_id`을 알고 있다고 가정해 보겠습니다:

```rust
use laravel::broadcast;

broadcast::private(format!("exports.{export_id}"))
    .send("export.progress", json!({ "percent": 75 }))
    .await?;
```

<!-- `broadcast::public`, `broadcast::private`, and `broadcast::presence` take the channel name without its prefix. `send` delivers through the queue, as events do, and `send_now` publishes at once. Both take the options in [Dispatch options](#dispatch-options). Echo listens for this message as `'.export.progress'`, with a leading dot because the name contains dots. -->
`broadcast::public`, `broadcast::private`, `broadcast::presence`는 접두사를 제외한 채널 이름을 받습니다. `send`는 이벤트와 마찬가지로 큐를 통해 전달하고, `send_now`는 즉시 발행합니다. 둘 다 [Dispatch options](#dispatch-options)의 옵션을 받습니다. Echo는 이 메시지를 `'.export.progress'`로 수신하며, 이름에 점이 포함되어 있으므로 맨 앞에 점을 붙입니다.

<!-- A one-off broadcast doesn't dispatch an event, so no listener runs. -->
일회성 브로드캐스트는 이벤트를 디스패치하지 않으므로 리스너가 실행되지 않습니다.

<a name="delivery-and-transactions"></a>
<!-- ## Queues and transactions -->
## Queues and transactions

<!-- Dispatching a broadcast event prepares its channels and payload, then queues a job that publishes them. If Reverb is down, the job retries. If Reverb refuses the broadcast, such as for a wrong `REVERB_APP_SECRET`, the job fails at once, and its error gives Reverb's reason. Inside a [database transaction](events.md#database-transactions), the event waits for the commit, and a rollback discards it, so browsers never hear about data that rolled back. -->
브로드캐스트 이벤트를 디스패치하면 채널과 페이로드를 준비한 다음 이를 발행하는 작업을 큐에 넣습니다. Reverb가 중단되면 작업이 재시도됩니다. 잘못된 `REVERB_APP_SECRET` 등의 이유로 Reverb가 브로드캐스트를 거부하면 작업이 즉시 실패하며, 오류에 Reverb의 거부 사유가 표시됩니다. [database transaction](events.md#database-transactions) 내에서는 이벤트가 커밋을 기다리고 롤백 시 폐기되므로, 브라우저는 롤백된 데이터에 관한 알림을 받지 않습니다.

<!-- To publish without the queue, add `immediately` to `broadcast`. Dispatch then publishes right away and returns Reverb's error if it fails. Inside a transaction, it publishes at the commit instead, and `db::transaction` returns a failure as an `AfterCommitError`: -->
큐 없이 발행하려면 `broadcast`에 `immediately`을 추가하세요. 그러면 디스패치 시 즉시 발행하고, 실패하면 Reverb의 오류를 반환합니다. 트랜잭션 내에서는 대신 커밋 시점에 발행하며, `db::transaction`는 실패를 `AfterCommitError`로 반환합니다:

```rust
#[derive(Event)]
#[event(broadcast(public = "orders", immediately))]
pub struct OrderShipped {
    pub order_id: i64,
}
```

<!-- Most applications should keep the queue, so a Reverb outage doesn't fail the request. Use `immediately` when the update must reach browsers without waiting for a worker. -->
대부분의 애플리케이션에서는 Reverb 장애로 요청이 실패하지 않도록 큐를 유지해야 합니다. 워커를 기다리지 않고 업데이트가 브라우저에 도달해야 할 때는 `immediately`을 사용하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- `broadcast::fake()` records broadcasts instead of publishing them. The event's listeners still run: -->
`broadcast::fake()`는 브로드캐스트를 발행하는 대신 기록합니다. 이벤트의 리스너는 여전히 실행됩니다:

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
페이크는 `assert_broadcasted`, `assert_broadcasted_times`, `assert_not_broadcasted`, `assert_nothing_broadcasted`도 제공합니다. 일회성 브로드캐스트를 확인하려면 이벤트 이름으로 조회하세요:

```rust
let records = broadcasts.broadcast_named("export.progress");

assert_eq!(records[0].channels, ["private-exports.42"]);
assert_eq!(records[0].payload, json!({ "percent": 75 }));
```

<!-- An [event fake](events.md#testing-events) records the event without broadcasting it, so use the broadcast fake on its own to test broadcasts. -->
[event fake](events.md#testing-events)는 이벤트를 브로드캐스트하지 않고 기록하므로, 브로드캐스트를 테스트하려면 브로드캐스트 페이크를 단독으로 사용하세요.
