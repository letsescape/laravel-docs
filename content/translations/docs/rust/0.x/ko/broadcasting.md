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
많은 현대 웹 애플리케이션에서 WebSocket은 실시간으로 갱신되는 사용자 인터페이스를 지원합니다. 주문이 배송되거나 배포가 완료되거나 팀원이 방에 들어오면, 페이지가 변경 사항을 서버에 반복 조회하는 대신 WebSocket 연결로 애플리케이션의 [events](events.md)를 브라우저에 브로드캐스트할 수 있습니다.

<!-- Imagine a customer keeping their order page open while the warehouse packs their shipment. When the order ships, your application dispatches an `OrderShipped` event, and its listeners email the tracking number. With broadcasting, the same event also reaches the customer's browser so the page displays the tracking number without a refresh. -->
창고에서 배송물을 포장하는 동안 고객이 주문 페이지를 열어 둔 상황을 생각해 보세요. 주문이 배송되면 애플리케이션이 `OrderShipped` 이벤트를 디스패치하고 리스너가 운송장 번호를 이메일로 보냅니다. 브로드캐스팅을 사용하면 같은 이벤트가 고객의 브라우저에도 도달하여 새로고침 없이 운송장 번호를 표시합니다.

<!-- Laravel publishes broadcast events to a [Reverb](https://reverb.laravel.com) server, which maintains your users' WebSocket connections. Each event is published to one or more named channels, and each page subscribes to the channels it needs using Laravel Echo or Inertia's [live props](inertia.md#live-props). Anyone may subscribe to a public channel. Your application authorizes subscriptions to private channels and presence channels, where presence channels also inform subscribers who else is currently subscribed. -->
Laravel은 사용자 WebSocket 연결을 유지하는 [Reverb](https://reverb.laravel.com) 서버에 브로드캐스트 이벤트를 발행합니다. 각 이벤트는 이름이 있는 하나 이상의 채널로 발행되며, 각 페이지는 Laravel Echo나 Inertia의 [live props](inertia.md#live-props)로 필요한 채널을 구독합니다. 공개 채널은 누구나 구독할 수 있습니다. 비공개 채널과 프레즌스 채널은 애플리케이션이 구독을 인가하며, 프레즌스 채널은 현재 다른 구독자가 누구인지도 알려줍니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The `BROADCAST_CONNECTION` environment variable controls how Laravel publishes broadcasts: -->
`BROADCAST_CONNECTION` 환경 변수는 Laravel의 브로드캐스트 발행 방식을 제어합니다.

<!--
| Connection | Behavior |
| --- | --- |
| `reverb` | Publishes events to a Reverb server. |
| `log` | Writes each broadcast's event name, channels, and payload to the log instead of publishing. New applications use this for local development. |
| `discard` | Drops all broadcasts without logging. Selected when `BROADCAST_CONNECTION` is unset or empty. |
-->
| 연결 | 동작 |
| --- | --- |
| `reverb` | 이벤트를 Reverb 서버에 발행합니다. |
| `log` | 각 브로드캐스트를 발행하는 대신 이벤트 이름, 채널, 페이로드를 로그에 기록합니다. 새 애플리케이션은 로컬 개발에 이 방식을 사용합니다. |
| `discard` | 로그를 남기지 않고 모든 브로드캐스트를 버립니다. `BROADCAST_CONNECTION`이 설정되지 않았거나 비어 있을 때 선택됩니다. |

<!-- To broadcast events to a browser on your machine, you need a running Reverb server. For local development, Laravel includes one behind the `reverb` feature. Add `reverb` to the features your application already enables for `laravel-rust` in `Cargo.toml`: -->
로컬 브라우저로 이벤트를 브로드캐스트하려면 실행 중인 Reverb 서버가 필요합니다. Laravel은 로컬 개발용으로 `reverb` 기능에 서버를 포함합니다. `Cargo.toml`에서 애플리케이션이 이미 활성화한 `laravel-rust` 기능에 `reverb`를 추가하세요.

```toml
[dependencies]
laravel-rust = { version = "0.1", features = ["database-postgres", "redis", "sqs", "reverb"] }
```

<!-- Next, switch `BROADCAST_CONNECTION` to `reverb` and choose credentials in your `.env` file. The local Reverb server reads the same `REVERB_APP_ID`, `REVERB_APP_KEY`, and `REVERB_APP_SECRET` variables as the `reverb` broadcast connection, so values like these work for local development without extra setup: -->
다음으로, `BROADCAST_CONNECTION`를 `reverb`로 변경하고 `.env` 파일에서 자격 증명을 설정하세요. 로컬 Reverb 서버는 `reverb` 브로드캐스트 연결과 동일한 `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET` 변수를 읽으므로, 다음과 같은 값으로 추가 설정 없이 로컬 개발을 할 수 있습니다:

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
`REVERB_APP_SECRET`은 서버에 보관하세요. 브라우저에는 애플리케이션 키만 필요합니다.

<!-- Start the local Reverb server with the `reverb:start` command: -->
`reverb:start` 명령어로 로컬 Reverb 서버를 시작하세요.

```shell
laravel reverb:start
```

<!-- To learn more about configuring and running the local server, check out the [WebSockets guide](websockets.md). In production, use Laravel Cloud's managed [Reverb server](https://laravel.com/cloud/docs/resources/websockets) instead of running `reverb:start`. -->
로컬 서버의 설정과 실행 방법은 [WebSockets guide](websockets.md)를 참고하세요. 프로덕션에서는 `reverb:start` 대신 Laravel Cloud의 관리형 [Reverb server](https://laravel.com/cloud/docs/resources/websockets)를 사용하세요.

<!-- Laravel delivers broadcasts through your [queue](queues.md). For events to reach the browser locally, your application, a [queue worker](queues.md#running-the-worker), and `laravel reverb:start` all need to be running. Because `laravel dev` starts your application, queue worker, and Vite, run `laravel reverb:start` in a separate terminal alongside `laravel dev`. You may choose a dedicated queue connection or queue name using `BROADCAST_QUEUE_CONNECTION` and `BROADCAST_QUEUE`, which default to your application's default queue connection and queue. If a broadcast needs to reach browsers without waiting for a worker, you may [publish it immediately](#delivery-and-transactions). -->
Laravel은 [queue](queues.md)를 통해 브로드캐스트를 전달합니다. 로컬에서 브라우저에 이벤트가 도달하려면 애플리케이션, [queue worker](queues.md#running-the-worker), `laravel reverb:start`가 모두 실행 중이어야 합니다. `laravel dev`는 애플리케이션, 큐 워커, Vite를 시작하므로 별도 터미널에서 `laravel reverb:start`를 `laravel dev`와 함께 실행하세요. `BROADCAST_QUEUE_CONNECTION`과 `BROADCAST_QUEUE`로 전용 큐 연결이나 큐 이름을 정할 수 있으며 기본값은 애플리케이션의 기본 큐 연결과 큐입니다. 워커를 기다리지 않고 브라우저에 전달해야 하면 [publish it immediately](#delivery-and-transactions) 방식으로 즉시 발행할 수 있습니다.

<a name="broadcasting-events"></a>
<!-- ## Broadcasting events -->
## Broadcasting events

<!-- Any [event](events.md#defining-events) can be broadcast by listing its channels in the `#[event(broadcast(..))]` attribute. For example, this `OrderShipped` event broadcasts on a private channel for its order: -->
모든 [event](events.md#defining-events)는 `#[event(broadcast(..))]` 속성에 채널을 나열하여 브로드캐스트할 수 있습니다. 다음 `OrderShipped` 이벤트는 해당 주문의 비공개 채널로 브로드캐스트합니다.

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
평소처럼 이벤트를 디스패치하세요. 예를 들어 주문을 배송됨으로 표시하는 핸들러에서 디스패치할 수 있습니다:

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
페이로드에 `order_id`와 `tracking_number`를 담은 `OrderShipped` 이벤트를 `private-orders.42` 채널에 발행합니다. 해당 이벤트에 등록된 [listeners](events.md#defining-listeners)는 평소대로 실행됩니다.

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- Use `public`, `private`, or `presence` to choose each channel's visibility, and repeat them to broadcast on multiple channels. Each `{field}` placeholder is replaced with the value of that field on the event, including private fields. A [model](models.md) field formats as its route key so your [channel authorization callback](#authorizing-subscriptions) can bind the model again: -->
`public`, `private`, `presence`로 각 채널의 공개 범위를 선택하고 여러 채널로 보내려면 반복해서 지정하세요. 각 `{field}` 자리표시자는 비공개 필드를 포함해 이벤트의 해당 필드 값으로 치환됩니다. [model](models.md) 필드는 라우트 키로 서식화되므로 [channel authorization callback](#authorizing-subscriptions)에서 모델을 다시 바인딩할 수 있습니다.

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
공개 채널은 누구나 구독할 수 있으므로, 사용자별 또는 주문별 업데이트에는 비공개 채널을 사용하세요.

<!-- By default, an event broadcasts under its struct name (like `OrderShipped`). You may override this with the `name` option. When [listening for events](#listening-for-events) in Echo, prefix any custom name containing dots with a leading dot (for example, `'.order.shipped'`). -->
기본적으로 이벤트는 구조체 이름(예: `OrderShipped`)으로 브로드캐스트됩니다. `name` 옵션으로 이를 재정의할 수 있습니다. Echo에서 [listening for events](#listening-for-events) 때는 점이 포함된 사용자 지정 이름 앞에 점을 붙이세요(예: `'.order.shipped'`).

<a name="the-payload"></a>
<!-- ### The payload -->
### The payload

<!-- Laravel builds the broadcast payload from the event's `pub` fields and omits private and `pub(crate)` fields. Every `pub` field included in the payload must implement `Serialize`. You may also rename or exclude individual `pub` fields using attributes: -->
Laravel은 이벤트의 `pub` 필드로 페이로드를 만들고 비공개 필드와 `pub(crate)` 필드는 제외합니다. 포함되는 모든 `pub` 필드는 `Serialize`를 구현해야 합니다. 속성을 사용하여 개별 `pub` 필드 이름을 바꾸거나 제외할 수도 있습니다.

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
이 예제는 `order_id`와 `trackingNumber`를 브라우저에 보내고 `warehouse`와 `internal_note`는 제외합니다.

<!-- Every subscriber on the channel receives the same payload, so only include data that every authorized subscriber is allowed to see. -->
채널의 모든 구독자가 같은 페이로드를 받으므로 인가된 모든 구독자에게 공개해도 되는 데이터만 포함하세요.

<a name="custom-broadcasts"></a>
<!-- ### Custom broadcasts -->
### Custom broadcasts

<!-- When the attribute isn't flexible enough, for example when you need a custom payload shape or want to broadcast only under certain conditions, mark the event with `#[event(broadcast)]` and implement the `Broadcast` trait. Implement `broadcast_on` to return the channels, and optionally implement `broadcast_with` for the payload, `broadcast_as` for the event name, and `broadcast_when` to conditionally skip broadcasting: -->
사용자 지정 페이로드 형태가 필요하거나 특정 조건에서만 브로드캐스트하려는 경우처럼 속성만으로 충분히 유연하게 처리할 수 없다면, 이벤트에 `#[event(broadcast)]`를 지정하고 `Broadcast` 트레이트를 구현하세요. 채널을 반환하도록 `broadcast_on`를 구현하고, 필요에 따라 페이로드를 위한 `broadcast_with`, 이벤트 이름을 위한 `broadcast_as`, 조건에 따라 브로드캐스트를 건너뛰기 위한 `broadcast_when`를 구현하세요:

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
`broadcast_with`는 JSON 객체를 반환해야 합니다. `broadcast_when`이 `false`를 반환하면 Laravel은 브로드캐스트를 건너뛰지만 이벤트 리스너는 실행합니다. Inertia의 live props에 갱신 값을 보내려면 [Inertia guide](inertia.md#broadcast-new-values)에 따라 `broadcast_props`를 구현하세요.

<a name="authorizing-subscriptions"></a>
<!-- ## Authorizing subscriptions -->
## Authorizing subscriptions

<!-- Before a browser can subscribe to a private or presence channel, Echo sends an authorization request to your application to verify that the current user may listen. New applications register their channels in `src/routes/channels.rs`, which `src/app.rs` passes to `routing.channels` to serve Echo's requests at `POST /broadcasting/auth`. Each channel pairs a pattern with an authorization callback that accepts the same arguments as a [handler](handlers.md), including `Authenticated<User>`, `Auth<User>`, `Inject<T>`, `Params`, and models. -->
브라우저가 비공개 채널이나 프레즌스 채널을 구독하기 전에, Echo는 현재 사용자에게 수신 권한이 있는지 확인하기 위해 애플리케이션에 권한 부여 요청을 보냅니다. 새 애플리케이션은 `src/routes/channels.rs`에 채널을 등록하며, `src/app.rs`는 이를 `routing.channels`에 전달하여 `POST /broadcasting/auth`에서 Echo의 요청을 처리합니다. 각 채널은 패턴과 권한 부여 콜백을 연결하며, 이 콜백은 [handler](handlers.md)와 동일한 인수를 받습니다. 여기에는 `Authenticated<User>`, `Auth<User>`, `Inject<T>`, `Params` 및 모델이 포함됩니다.

<!-- For example, suppose your application has an `Order` [model](models.md) and each user has a `team_id` column. The following channel definitions allow signed-in users to subscribe to their own orders and to their team's presence channel: -->
예를 들어, 애플리케이션에 `Order` [model](models.md)이 있고 각 사용자에게 `team_id` 열이 있다고 가정해 보겠습니다. 다음 채널 정의는 로그인한 사용자가 자신의 주문과 자신이 속한 팀의 프레즌스 채널을 구독할 수 있도록 합니다:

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
`Authenticated<User>`를 추출하면 콜백 호출이나 로그인 페이지 리디렉션 없이 비로그인 사용자를 자동으로 `403` 응답으로 거부합니다. 선택적인 인증 상태를 검사해야 하면 `Auth<User>`를 추출하세요.

<!-- A private channel callback returns `true` to authorize the subscription or `false` to deny it. A presence channel callback returns `Some(Member)` with the member data visible to other subscribers on the channel, or `None` to deny the subscription. Only include member fields that every subscriber on the channel may see. -->
비공개 채널 콜백은 `true`로 구독을 허용하고 `false`로 거부합니다. 프레즌스 채널 콜백은 다른 구독자에게 보일 멤버 데이터를 담은 `Some(Member)`를 반환하거나 `None`으로 거부합니다. 채널의 모든 구독자에게 공개해도 되는 멤버 필드만 포함하세요.

<!-- Channel patterns omit the `private-` or `presence-` prefix, and each `{parameter}` matches a single dot-separated segment. Browsers cannot subscribe to any private or presence channel that has not been registered. -->
채널 패턴은 `private-` 또는 `presence-` 접두사를 생략하며 각 `{parameter}`는 점으로 구분된 단일 구간과 일치합니다. 등록되지 않은 비공개 또는 프레즌스 채널은 브라우저에서 구독할 수 없습니다.

<!-- Callbacks bind models like handlers do, matching each [route parameter](models.md#route-model-binding) by name so `order: Order` reads `{order}`. As with nested routes, `teams.{team}.orders.{order}` scopes the order to that team. If no matching row exists or a parameter fails to parse, Laravel rejects the subscription with a `403` response without calling your callback: -->
콜백은 핸들러처럼 각 [route parameter](models.md#route-model-binding)를 이름으로 맞춰 모델을 바인딩하므로 `order: Order`는 `{order}`를 읽습니다. 중첩 라우트처럼 `teams.{team}.orders.{order}`는 주문 범위를 해당 팀으로 제한합니다. 일치하는 행이 없거나 파라미터 파싱이 실패하면 Laravel은 콜백을 호출하지 않고 `403`으로 구독을 거부합니다.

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
새 애플리케이션에는 `src/routes/channels.rs`에 `true`를 반환하는 예제 `example-channel`이 있습니다. 직접 정의한 채널로 교체하세요.

<!--
> [!WARNING]
> Registering a channel does not require authentication on its own. A callback that returns `true` without checking the user allows guests to subscribe as well.
-->
> [!WARNING]
> 채널을 등록하는 것만으로는 인증이 요구되지 않습니다. 사용자를 확인하지 않고 `true`를 반환하는 콜백은 게스트도 구독할 수 있도록 허용합니다.

<a name="receiving-broadcasts"></a>
<!-- ## Receiving broadcasts -->
## Receiving broadcasts

<!-- In the browser, [Laravel Echo](https://github.com/laravel/echo) subscribes to channels and listens for events. Echo provides React hooks that integrate cleanly with Laravel's React frontend. -->
브라우저에서는 [Laravel Echo](https://github.com/laravel/echo)가 채널을 구독하고 이벤트를 수신합니다. Echo는 Laravel의 React 프런트엔드와 자연스럽게 통합되는 React 훅을 제공합니다.

<!-- If a page only needs to reload or update its Inertia props when an event arrives, use [live props](inertia.md#live-props) instead of writing Echo listeners by hand. -->
이벤트가 도착할 때 Inertia props를 다시 로드하거나 갱신하기만 하면 되는 페이지는 직접 Echo 리스너를 작성하는 대신 [live props](inertia.md#live-props)를 사용하세요.

<a name="installing-echo"></a>
<!-- ### Installing Echo -->
### Installing Echo

<!-- Reverb speaks the Pusher protocol, so install Echo's React package alongside `laravel-echo` and `pusher-js`: -->
Reverb는 Pusher 프로토콜을 사용하므로 Echo의 React 패키지를 `laravel-echo`, `pusher-js`와 함께 설치하세요.

```shell
npm install @laravel/echo-react laravel-echo pusher-js
```

<!-- Echo reads the Reverb server's address from Vite's environment variables. Your application's `.env` file exposes these values to Vite so the browser can connect (sharing only the application key, never the secret): -->
Echo는 Vite 환경 변수에서 Reverb 서버 주소를 읽습니다. 애플리케이션의 `.env` 파일은 브라우저가 접속할 수 있도록 이 값을 Vite에 노출합니다. 애플리케이션 키만 공유하며 비밀 키는 절대 공유하지 않습니다.

```ini
VITE_REVERB_APP_KEY="${REVERB_APP_KEY}"
VITE_REVERB_HOST="${REVERB_HOST}"
VITE_REVERB_PORT="${REVERB_PORT}"
VITE_REVERB_SCHEME="${REVERB_SCHEME}"
```

<!-- Next, configure Echo once at the top of `resources/js/app.tsx`: -->
다음으로 `resources/js/app.tsx` 맨 위에서 Echo를 한 번 설정하세요.

```js
import { configureEcho } from '@laravel/echo-react';

configureEcho({
    broadcaster: 'reverb',
    namespace: false,
});
```

<!-- By default, Echo prefixes event names with `App.Events`, which Laravel Rust's events do not use. Setting `namespace: false` disables that prefix so you can listen for events by the exact name they broadcast with, like `'OrderShipped'`. -->
기본적으로 Echo는 이벤트 이름 앞에 `App.Events` 접두사를 붙이지만, Laravel Rust의 이벤트는 이 접두사를 사용하지 않습니다. `namespace: false`를 설정하면 이 접두사가 비활성화되어 `'OrderShipped'`처럼 브로드캐스트되는 정확한 이름으로 이벤트를 수신할 수 있습니다.

<!-- Finally, rebuild your assets with `npm run build`, or run `laravel dev` during local development. -->
마지막으로 `npm run build`로 에셋을 다시 빌드하거나, 로컬 개발 중에는 `laravel dev`를 실행하세요.

<a name="listening-for-events"></a>
<!-- ### Listening for events -->
### Listening for events

<!-- Call `useEcho` in a component with the channel name, event name, and a callback. Echo authorizes the private channel subscription automatically and leaves the channel when the component unmounts: -->
컴포넌트에서 채널 이름, 이벤트 이름, 콜백과 함께 `useEcho`를 호출하세요. Echo가 비공개 채널 구독을 자동으로 인가하고 컴포넌트 언마운트 시 채널을 떠납니다.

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
콜백은 이벤트 페이로드를 받습니다. 같은 채널에서 여러 이벤트를 수신하려면 이벤트 이름 배열을 전달하세요.

```js
useEcho(`orders.${order.id}`, ['OrderShipped', 'OrderCancelled'], (event) => {
    console.log(event.order_id);
});
```

<!-- In TypeScript, pass a type parameter to type the event payload: -->
TypeScript에서는 타입 파라미터를 전달하여 이벤트 페이로드의 타입을 지정하세요.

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
`useEcho`는 수신 일시 중지, 재개, 채널 조기 이탈을 위한 헬퍼도 반환합니다.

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
> `namespace: false`를 설정해도 Echo는 이벤트 이름 안의 점을 백슬래시로 변환합니다. Echo가 이름을 작성된 그대로 사용하도록 점이 포함된 모든 이벤트 이름의 맨 앞에 점을 붙이세요(예: `'.order.shipped'` 또는 `'.export.progress'`).

<a name="public-and-presence-channels"></a>
<!-- ### Public and presence channels -->
### Public and presence channels

<!-- `useEcho` subscribes to private channels by default. To subscribe to a public channel, use `useEchoPublic`: -->
`useEcho`는 기본적으로 비공개 채널을 구독합니다. 공개 채널은 `useEchoPublic`을 사용하세요.

```js
import { useEchoPublic } from '@laravel/echo-react';

useEchoPublic('deploys', 'DeployFinished', (event) => {
    console.log(event.environment);
});
```

<!-- Presence channels also track who is currently subscribed. Subscribe with `useEchoPresence`, then attach `here`, `joining`, and `leaving` callbacks to the channel. `here` receives the list of members already present, while `joining` and `leaving` receive a single member as users arrive or depart. Each member object matches the `Member` payload returned by your channel authorization callback: -->
프레즌스 채널은 현재 구독 중인 사용자도 추적합니다. `useEchoPresence`로 구독하고 채널에 `here`, `joining`, `leaving` 콜백을 연결하세요. `here`는 이미 참여한 멤버 목록을 받고, `joining`과 `leaving`은 사용자가 들어오거나 나갈 때 멤버 한 명을 받습니다. 각 멤버 객체는 채널 인가 콜백이 반환한 `Member` 페이로드와 일치합니다.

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
"입력 중" 표시처럼 애플리케이션 서버를 거치지 않고 다른 브라우저에 직접 알려야 할 때가 있습니다. `whisper`로 Reverb를 통해 클라이언트 이벤트를 보내고 `listenForWhisper`로 수신하세요. 클라이언트 이벤트는 비공개와 프레즌스 채널에서 작동합니다.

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
브라우저의 Reverb 연결 상태를 표시하려면 `useConnectionStatus`를 호출하세요. `connected`, `connecting`, `reconnecting`, `disconnected`, `failed` 중 하나를 반환합니다.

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
동작을 시작한 브라우저는 이미 변경을 반영하여 브로드캐스트를 받을 필요가 없는 경우가 많습니다. 현재 사용자의 탭을 제외하려면 `broadcast::event`로 디스패치하고 `to_others`를 호출하세요.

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
`to_others`는 요청의 `X-Socket-ID` 헤더에서 소켓 ID를 읽고 해당 탭만 제외하며 다른 열린 탭의 구독은 유지합니다. 요청에 소켓 ID가 없으면 `to_others`는 모두에게 브로드캐스트합니다.

<!-- To send the `X-Socket-ID` header automatically on every Inertia request (including pages without a [live prop](inertia.md#live-props)), register a socket ID resolver alongside `configureEcho` in `resources/js/app.tsx`: -->
[live prop](inertia.md#live-props)이 없는 페이지를 포함한 모든 Inertia 요청에 `X-Socket-ID`를 자동 전송하려면 `resources/js/app.tsx`의 `configureEcho` 옆에 소켓 ID 리졸버를 등록하세요.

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
`fetch`로 요청할 때는 Echo의 `useSocketId` 훅에서 소켓 ID를 읽어 `X-Socket-ID` 헤더로 전달하세요. 요청 외부에서는(예: 큐에 등록된 작업 내부) `except_socket("123.456")`로 특정 소켓을 직접 제외할 수 있습니다.

<!-- `broadcast::event` dispatches the event and runs its listeners like `dispatch`, with these additional options: -->
`broadcast::event`는 `dispatch`처럼 이벤트를 디스패치하고 해당 리스너를 실행하며, 다음과 같은 추가 옵션을 제공합니다:

<!--
| Method | Effect |
| --- | --- |
| `to_others()` | Excludes the browser tab that sent the current request. |
| `except_socket(id)` | Excludes the given socket ID. |
| `via(name)` | Publishes through the named broadcast connection. |
| `on_connection(name)`, `on_queue(name)` | Delivers the broadcast through the given queue connection or queue. |
-->
| 메서드 | 효과 |
| --- | --- |
| `to_others()` | 현재 요청을 보낸 브라우저 탭을 제외합니다. |
| `except_socket(id)` | 지정된 소켓 ID를 제외합니다. |
| `via(name)` | 지정된 이름의 브로드캐스트 연결을 통해 발행합니다. |
| `on_connection(name)`, `on_queue(name)` | 지정된 큐 연결 또는 큐를 통해 브로드캐스트를 전달합니다. |

<a name="one-off-broadcasts"></a>
<!-- ## One-off broadcasts -->
## One-off broadcasts

<!-- Some messages don't warrant a dedicated event struct, such as progress updates from a long-running export. You may publish directly to a channel by passing an event name and payload. For example, a job exporting a report can broadcast its progress using its `export_id`: -->
오래 실행되는 내보내기의 진행률처럼 전용 이벤트 구조체까지 필요하지 않은 메시지도 있습니다. 이벤트 이름과 페이로드를 전달하여 채널에 직접 발행할 수 있습니다. 보고서를 내보내는 잡은 `export_id`로 진행률을 브로드캐스트할 수 있습니다.

```rust
use laravel::broadcast;
use serde_json::json;

broadcast::private(format!("exports.{export_id}"))
    .send("export.progress", json!({ "percent": 75 }))
    .await?;
```

<!-- `broadcast::public`, `broadcast::private`, and `broadcast::presence` take the channel name without its prefix. `send` delivers through the queue as broadcast events do, while `send_now` publishes immediately. Both support all of the [dispatch options](#dispatch-options). Because the event name above contains dots, listen for it in Echo with a leading dot: `'.export.progress'`. -->
`broadcast::public`, `broadcast::private`, `broadcast::presence`는 접두사 없는 채널 이름을 받습니다. `send`는 이벤트처럼 큐로 전달하고 `send_now`는 즉시 발행합니다. 둘 다 모든 [dispatch options](#dispatch-options)를 지원합니다. 위 이벤트 이름에는 점이 있으므로 Echo에서는 맨 앞에 점을 붙인 `'.export.progress'`로 수신하세요.

<!-- One-off broadcasts do not dispatch an application event, so no listeners run. -->
일회성 브로드캐스트는 애플리케이션 이벤트를 디스패치하지 않으므로 리스너가 실행되지 않습니다.

<a name="delivery-and-transactions"></a>
<!-- ## Queues and transactions -->
## Queues and transactions

<!-- Dispatching a broadcast event prepares its channels and payload, then pushes a job onto your queue to publish them. If Reverb is temporarily unreachable, the job retries automatically. If Reverb rejects the broadcast (for example, due to an invalid `REVERB_APP_SECRET`), the job fails immediately with Reverb's error message. Inside a [database transaction](events.md#database-transactions), the broadcast waits until the transaction commits, and a rollback discards it so browsers never receive updates for rolled-back data. -->
브로드캐스트 이벤트를 디스패치하면 채널과 페이로드를 준비한 다음, 이를 발행할 작업을 큐에 넣습니다. 일시적으로 Reverb에 연결할 수 없으면 작업이 자동으로 재시도됩니다. Reverb가 브로드캐스트를 거부하면(예: 유효하지 않은 `REVERB_APP_SECRET` 때문인 경우) 작업은 Reverb의 오류 메시지와 함께 즉시 실패합니다. [database transaction](events.md#database-transactions) 내에서는 트랜잭션이 커밋될 때까지 브로드캐스트가 대기하며, 롤백 시에는 브로드캐스트가 폐기되므로 브라우저는 롤백된 데이터에 대한 업데이트를 받지 않습니다.

<!-- To publish without using the queue, add `immediately` to the `broadcast` attribute. Dispatching then publishes right away and returns any Reverb error directly. Inside a transaction, the broadcast still waits for the commit, and `db::transaction` returns any publish failure as an `AfterCommitError`: -->
큐를 사용하지 않고 발행하려면 `broadcast` 속성에 `immediately`를 추가하세요. 그러면 디스패치 시 즉시 발행하고 Reverb 오류가 발생하면 해당 오류를 직접 반환합니다. 트랜잭션 내에서는 여전히 커밋될 때까지 브로드캐스트가 대기하며, `db::transaction`는 발행 실패를 `AfterCommitError`로 반환합니다:

```rust
use laravel::event::Event;

#[derive(Event)]
#[event(broadcast(public = "orders", immediately))]
pub struct OrderShipped {
    pub order_id: i64,
}
```

<!-- Most applications should leave broadcasting on the queue so a Reverb outage doesn't fail incoming requests. Reach for `immediately` only when an update must reach browsers without waiting for a queue worker. -->
대부분의 애플리케이션은 Reverb 장애로 요청이 실패하지 않도록 큐를 사용하는 것이 좋습니다. 큐 워커를 기다리지 않고 브라우저에 도달해야 하는 갱신에만 `immediately`를 사용하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Call `broadcast::fake()` in a test to record broadcasts in memory instead of publishing them. The event's listeners still run as normal: -->
테스트에서 `broadcast::fake()`를 호출하면 실제 발행 대신 메모리에 기록합니다. 이벤트 리스너는 평소대로 실행됩니다.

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
브로드캐스트 fake는 `assert_broadcasted`, `assert_broadcasted_times`, `assert_not_broadcasted`, `assert_nothing_broadcasted`도 제공합니다. 일회성 브로드캐스트는 이벤트 이름으로 조회하세요.

```rust
use serde_json::json;

let records = broadcasts.broadcast_named("export.progress");

assert_eq!(records[0].channels, ["private-exports.42"]);
assert_eq!(records[0].payload, json!({ "percent": 75 }));
```

<!-- An [event fake](events.md#testing-events) records the event without broadcasting it, so use `broadcast::fake()` on its own when testing broadcasts. -->
[event fake](events.md#testing-events)는 브로드캐스트 없이 이벤트만 기록하므로 브로드캐스트를 테스트할 때는 `broadcast::fake()`만 사용하세요.
