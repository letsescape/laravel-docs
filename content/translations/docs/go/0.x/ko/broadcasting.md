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
| `discard` | Drops all broadcasts without logging. Selected when `BROADCAST_CONNECTION` is unset. |
-->
| 연결 | 동작 |
| --- | --- |
| `reverb` | 이벤트를 Reverb 서버에 게시합니다. |
| `log` | 각 브로드캐스트를 발행하는 대신 이벤트 이름, 채널 및 페이로드를 로그에 기록합니다. 새 애플리케이션은 로컬 개발에 이 연결을 사용합니다. |
| `discard` | 로그를 남기지 않고 모든 브로드캐스트를 삭제합니다. `BROADCAST_CONNECTION`이 설정되지 않은 경우 선택됩니다. |

<!-- Only a Reverb server can sign subscriptions, so with `log` or `discard`, Laravel refuses every subscription to a private or presence channel with a `403`, even when your callback allows it. To try private channels in the browser, run Reverb locally and switch to the `reverb` connection. -->
Reverb 서버만 구독에 서명할 수 있으므로, `log` 또는 `discard`을 사용하면 콜백에서 허용하더라도 Laravel은 비공개 또는 프레즌스 채널에 대한 모든 구독을 `403`으로 거부합니다. 브라우저에서 비공개 채널을 사용해 보려면 Reverb를 로컬에서 실행하고 `reverb` 연결로 전환하세요.

<!-- To broadcast events to a browser on your machine, you need a running Reverb server. Laravel includes a local Reverb server through the `reverb:start` command. First, switch `BROADCAST_CONNECTION` to `reverb` and choose credentials in your `.env` file. The local Reverb server reads the same `REVERB_APP_ID`, `REVERB_APP_KEY`, and `REVERB_APP_SECRET` variables as the `reverb` broadcast connection, so values like these work for local development without extra setup: -->
컴퓨터의 브라우저로 이벤트를 브로드캐스트하려면 실행 중인 Reverb 서버가 필요합니다. Laravel은 `reverb:start` 명령을 통해 로컬 Reverb 서버를 제공합니다. 먼저 `BROADCAST_CONNECTION`을 `reverb`로 변경하고 `.env` 파일에서 자격 증명을 지정하세요. 로컬 Reverb 서버는 `reverb` 브로드캐스트 연결과 동일한 `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET` 변수를 읽으므로, 다음과 같은 값을 사용하면 추가 설정 없이 로컬에서 개발할 수 있습니다:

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

<!-- Any [event](events.md#defining-events) can be broadcast by giving it a `BroadcastOn` method that returns its channels. For example, this `OrderShipped` event in your application's `events` package broadcasts on a private channel for its order: -->
채널을 반환하는 `BroadcastOn` 메서드를 추가하면 모든 [event](events.md#defining-events)를 브로드캐스트할 수 있습니다. 예를 들어 애플리케이션의 `events` 패키지에 있는 다음 `OrderShipped` 이벤트는 해당 주문의 비공개 채널로 브로드캐스트합니다:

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
평소처럼 이벤트를 디스패치하세요. 예를 들어 주문을 배송 완료로 표시하는 핸들러에서 디스패치할 수 있습니다:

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
이 코드는 페이로드에 `order_id`와 `tracking_number`를 담아 `private-orders.42` 채널에 `OrderShipped` 이벤트를 발행합니다. 이벤트에 등록한 [listeners](events.md#defining-listeners)도 평소처럼 실행됩니다. Laravel은 리스너를 실행하기 전에 이벤트를 브로드캐스트하며, 브로드캐스트가 실패해도 리스너를 중단하지 않습니다. 따라서 Reverb 장애가 발생해도 고객에게 운송장 이메일이 발송됩니다. `event.Dispatch`는 여전히 브로드캐스트 오류를 리스너 오류와 함께 반환합니다.

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- Use `broadcast.Public`, `broadcast.Private`, or `broadcast.Presence` to choose each channel's visibility. Each takes the channel's name without the `private-` or `presence-` prefix. To broadcast on multiple channels, such as the order's own channel, its customer's channel, and a public shipping board, return each of them: -->
`broadcast.Public`, `broadcast.Private`, `broadcast.Presence`로 각 채널의 공개 범위를 선택하세요. 각 함수는 `private-`나 `presence-` 접두사가 없는 채널 이름을 받습니다. 주문 채널, 고객 채널, 공개 배송 게시판처럼 여러 채널로 브로드캐스트하려면 모두 반환하세요:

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
공개 채널은 누구나 구독할 수 있으므로 사용자별 또는 주문별 업데이트에는 비공개 채널을 사용하세요. 채널 이름에는 문자, 숫자, `_ - = @ , . ;`만 포함할 수 있으므로 이름의 각 부분을 점(`orders.42`)으로 구분하세요.

<a name="the-payload"></a>
<!-- ### The payload -->
### The payload

<!-- Laravel builds the broadcast payload from the event's JSON encoding, so the event's `json` tags decide what the browser receives. A tag renames a field, `json:"-"` omits it, and unexported fields are never sent: -->
Laravel은 이벤트의 JSON 인코딩 결과로 브로드캐스트 페이로드를 구성하므로, 이벤트의 `json` 태그가 브라우저에 전달할 내용을 결정합니다. 태그는 필드 이름을 바꾸고, `json:"-"`는 필드를 제외하며, 내보내지 않은 필드는 전송하지 않습니다:

```go
type OrderShipped struct {
	OrderID        int64  `json:"order_id"`
	TrackingNumber string `json:"trackingNumber"`
	Warehouse      string `json:"-"`
	internalNote   string
}
```

<!-- In this example, `order_id` and `trackingNumber` are sent to the browser, while `Warehouse` and `internalNote` are omitted. -->
이 예제에서는 `order_id`와 `trackingNumber`가 브라우저로 전송되고 `Warehouse`와 `internalNote`는 제외됩니다.

<!-- Every subscriber on the channel receives the same payload, so only include data that every authorized subscriber is allowed to see. -->
채널의 모든 구독자가 같은 페이로드를 받으므로 인가된 모든 구독자에게 공개해도 되는 데이터만 포함하세요.

<a name="custom-broadcasts"></a>
<!-- ### Custom broadcasts -->
### Custom broadcasts

<!-- Sometimes the event's fields aren't the right payload, or you want to broadcast only under certain conditions. Laravel looks for a few optional methods on the event: `BroadcastWith` returns the payload, `BroadcastAs` returns the event name, and `BroadcastWhen` returns `false` to skip broadcasting: -->
이벤트의 필드가 적절한 페이로드가 아닌 경우도 있고, 특정 조건에서만 브로드캐스트하려는 경우도 있습니다. Laravel은 이벤트에서 몇 가지 선택적 메서드를 찾습니다. `BroadcastWith`은 페이로드를 반환하고, `BroadcastAs`은 이벤트 이름을 반환하며, `BroadcastWhen`는 브로드캐스트를 건너뛰려면 `false`를 반환합니다:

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
`BroadcastWith`은 JSON 객체로 인코딩되는 값을 반환해야 합니다. `BroadcastWhen`이 `false`를 반환하거나 `BroadcastOn`이 채널을 반환하지 않으면, Laravel은 브로드캐스트를 건너뛰지만 이벤트의 리스너는 계속 실행합니다. 기본적으로 이벤트는 해당 타입의 이름(예: `OrderUpdated`)으로 브로드캐스트됩니다. Echo에서 [listening for events](#listening-for-events) 때는 점이 포함된 사용자 지정 이름 앞에 점을 붙이세요(`'.order.updated'`).

<!-- To push updated values to Inertia's live props, give the event a `BroadcastProps` method, as covered in the [Inertia guide](inertia.md#broadcast-new-values). The props travel with the payload, so every subscriber receives them too. -->
업데이트된 값을 Inertia의 라이브 props에 푸시하려면 [Inertia guide](inertia.md#broadcast-new-values)에서 설명하는 대로 이벤트에 `BroadcastProps` 메서드를 추가하세요. props는 페이로드와 함께 전송되므로 모든 구독자도 이를 받습니다.

<a name="authorizing-subscriptions"></a>
<!-- ## Authorizing subscriptions -->
## Authorizing subscriptions

<!-- Before a browser can subscribe to a private or presence channel, Echo sends an authorization request to your application to verify that the current user may listen. New applications register their channels in `routes/channels.go`, which `bootstrap/app.go` passes as `Routes.Channels` to serve Echo's requests at `POST /broadcasting/auth`. Each channel pairs a pattern with an authorization callback that receives the request, so the callback may read the signed-in user and the channel's parameters as a [handler](handlers.md) would. -->
브라우저가 비공개 또는 프레즌스 채널을 구독하기 전에 Echo는 애플리케이션에 인가 요청을 보내 현재 사용자가 수신할 수 있는지 확인합니다. 새 애플리케이션은 `routes/channels.go`에 채널을 등록하고, `bootstrap/app.go`는 이를 `Routes.Channels`로 전달하여 `POST /broadcasting/auth`에서 Echo 요청을 처리합니다. 각 채널은 패턴과 요청을 받는 인가 콜백을 연결합니다. 콜백은 [handler](handlers.md)처럼 로그인한 사용자와 채널의 파라미터를 읽을 수 있습니다.

<!-- For example, suppose your application has an `Order` [model](models.md) and each user has a `TeamID` field. The following channel definitions allow users to subscribe to their own orders and to their team's presence channel: -->
예를 들어 애플리케이션에 `Order` [model](models.md)이 있고 각 사용자에게 `TeamID` 필드가 있다고 가정해 보겠습니다. 다음 채널 정의를 사용하면 사용자는 자신의 주문과 자신이 속한 팀의 프레즌스 채널을 구독할 수 있습니다:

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
Laravel은 콜백을 실행하기 전에 인증되지 않은 게스트를 `403`으로 거부하므로 `user`는 절대 `nil`이 아닙니다. 비공개 채널 콜백은 구독을 승인하려면 `true`를, 거부하려면 `false`를 반환합니다. 프레즌스 채널 콜백은 채널의 다른 구독자에게 표시할 멤버 데이터가 담긴 `*broadcast.Member`를 반환하거나, 구독을 거부하려면 `nil`을 반환합니다. 채널의 모든 구독자가 볼 수 있는 멤버 필드만 포함하고, 해당 값은 로그인한 사용자에게서 가져와야 하며 요청 입력에서 가져와서는 안 됩니다.

<!-- Channel patterns omit the `private-` or `presence-` prefix, and each `{parameter}` matches a single dot-separated segment, which the callback reads with `r.PathValue` or binds to a model with `model.FromRoute`. Browsers cannot subscribe to any private or presence channel that has not been registered. -->
채널 패턴에서는 `private-` 또는 `presence-` 접두사를 생략하며, 각 `{parameter}`는 점으로 구분된 단일 구간과 일치합니다. 콜백은 이 값을 `r.PathValue`로 읽거나 `model.FromRoute`로 모델에 바인딩합니다. 브라우저는 등록되지 않은 비공개 채널이나 프레즌스 채널을 구독할 수 없습니다.

<!-- If a callback returns an error that would respond with a `401`, `403`, or `404` (from `auth.Authorize` or a missing model, for example), Laravel rejects the subscription with a `403` rather than redirecting to a login page. Any other error fails the request as it would fail a handler. The browser only learns that it was refused, so Laravel logs the reason along with the channel's name. -->
콜백이 `401`, `403` 또는 `404`로 응답할 오류를 반환하면(예: `auth.Authorize` 또는 모델 누락으로 인한 오류), Laravel은 로그인 페이지로 리디렉션하는 대신 `403`로 구독을 거부합니다. 그 밖의 오류는 핸들러에서와 마찬가지로 요청을 실패하게 합니다. 브라우저는 거부되었다는 사실만 알 수 있으므로 Laravel은 채널 이름과 함께 그 이유를 로그에 기록합니다.

<!-- New applications include a sample `example-channel` in `routes/channels.go` that authorizes any signed-in user; replace it with your own channels. For a channel authenticated without a user model (such as a signed checkout token, or a reusable [package](packages.md#routes) that doesn't know the application's user type), use `channel.PrivateRequest` or `channel.PresenceRequest`, which pass only `*web.Request` and leave guest checks to your callback. -->
새 애플리케이션의 `routes/channels.go`에는 로그인한 모든 사용자를 승인하는 샘플 `example-channel`이 포함되어 있습니다. 이를 자신의 채널로 교체하세요. 사용자 모델 없이 인증하는 채널(예: 서명된 결제 토큰이나 애플리케이션의 사용자 타입을 알지 못하는 재사용 가능한 [package](packages.md#routes))에는 `channel.PrivateRequest` 또는 `channel.PresenceRequest`를 사용하세요. 이들은 `*web.Request`만 전달하고 게스트 확인은 콜백에 맡깁니다.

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

<!-- By default, Echo prefixes event names with `App.Events`, which Laravel's events do not use. Setting `namespace: false` disables that prefix so you can listen for events by the exact name they broadcast with, like `'OrderShipped'`. -->
기본적으로 Echo는 이벤트 이름에 `App.Events` 접두사를 붙이지만, Laravel의 이벤트는 이 접두사를 사용하지 않습니다. `namespace: false`를 설정하면 이 접두사가 비활성화되므로 `'OrderShipped'`처럼 이벤트가 브로드캐스트되는 정확한 이름으로 이벤트를 수신할 수 있습니다.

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
> Even with `namespace: false`, Echo converts dots inside an event name into backslashes. Prefix any event name that contains dots with a leading dot (like `'.order.updated'` or `'.export.progress'`) so Echo uses the name as written.
-->
> [!WARNING]
> `namespace: false`를 사용하더라도 Echo는 이벤트 이름 안의 점을 백슬래시로 변환합니다. 점이 포함된 이벤트 이름 앞에는 점을 붙여서(예: `'.order.updated'` 또는 `'.export.progress'`) Echo가 이름을 작성된 그대로 사용하도록 하세요.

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

<!-- Presence channels also track who is currently subscribed. Subscribe with `useEchoPresence`, then attach `here`, `joining`, and `leaving` callbacks to the channel. `here` receives the list of members already present, while `joining` and `leaving` receive a single member as users arrive or depart. Each member object is the `Info` returned by your channel authorization callback: -->
프레즌스 채널은 현재 구독 중인 사람도 추적합니다. `useEchoPresence`로 구독한 다음 채널에 `here`, `joining`, `leaving` 콜백을 연결하세요. `here`는 이미 참여한 멤버 목록을 받으며, `joining`과 `leaving`은 사용자가 참여하거나 떠날 때 멤버 한 명을 받습니다. 각 멤버 객체는 채널 인가 콜백이 반환한 `Info`입니다:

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
때로는 "입력 중" 표시처럼 애플리케이션 서버를 거치지 않고 브라우저가 다른 브라우저에 직접 알려야 할 때가 있습니다. `whisper`로 Reverb를 통해 클라이언트 이벤트를 보내고 `listenForWhisper`로 수신하세요. 클라이언트 이벤트는 비공개 채널과 프레즌스 채널에서 작동합니다:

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

<!-- Often, the browser that triggered an action already reflects the change and doesn't need to receive the broadcast. To exclude the current user's browser tab, dispatch the event with the context that `broadcast.ToOthers` returns: -->
동작을 시작한 브라우저에는 이미 변경 사항이 반영되어 브로드캐스트를 받을 필요가 없는 경우가 많습니다. 현재 사용자의 브라우저 탭을 제외하려면 `broadcast.ToOthers`가 반환한 컨텍스트로 이벤트를 디스패치하세요:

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
`ToOthers`는 요청의 `X-Socket-ID` 헤더에서 소켓 ID를 읽고 해당 브라우저 탭만 제외합니다. 사용자의 다른 열린 탭은 구독 상태를 유지합니다. 요청에 소켓 ID가 없으면 `ToOthers`는 아무도 제외하지 않습니다.

<!-- To send the socket ID on every Inertia request, tell Inertia to read it from Echo in `resources/js/app.tsx`: -->
모든 Inertia 요청에 소켓 ID를 보내려면 `resources/js/app.tsx`에서 Inertia가 Echo의 값을 읽도록 설정하세요:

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
`fetch`로 요청할 때는 Echo의 `useSocketId` 훅에서 소켓 ID를 읽어 `X-Socket-ID` 헤더로 전달하세요. 요청 외부에서는(예를 들어 큐에 등록된 작업 내부에서는) `broadcast.ExceptSocket(ctx, "123.456")`를 사용하여 특정 소켓을 직접 제외할 수 있습니다.

<!-- An event may also choose how its broadcast travels by defining these optional methods: -->
이벤트는 다음 선택적 메서드를 정의하여 브로드캐스트가 전달되는 방식도 선택할 수 있습니다:

<!--
| Method | Effect |
| --- | --- |
| `BroadcastVia() string` | Publishes through the named connection in `cfg.Broadcasting.Connections`. |
| `BroadcastQueue() (connection, queue string)` | Delivers the broadcast through the given queue connection or queue. An empty string keeps the default. |
-->
| 메서드 | 효과 |
| --- | --- |
| `BroadcastVia() string` | `cfg.Broadcasting.Connections`에서 지정한 이름의 연결을 통해 발행합니다. |
| `BroadcastQueue() (connection, queue string)` | 지정된 큐 연결 또는 큐를 통해 브로드캐스트를 전달합니다. 빈 문자열이면 기본값을 유지합니다. |

<!-- For example, this event keeps its broadcasts on a queue of their own, so a busy feed doesn't hold up your application's other jobs: -->
예를 들어 다음 이벤트는 전용 큐에 브로드캐스트를 넣어, 피드가 바빠도 애플리케이션의 다른 잡이 지연되지 않도록 합니다:

```go
func (OrderShipped) BroadcastQueue() (connection, queue string) {
	return "", "broadcasts"
}
```

<a name="one-off-broadcasts"></a>
<!-- ## One-off broadcasts -->
## One-off broadcasts

<!-- Some messages don't warrant a dedicated event type, such as progress updates from a long-running export. You may publish directly to a channel by passing the channel, an event name, and a payload to `broadcast.Send`. For example, a [job](queues.md) exporting a report can broadcast its progress using its `ExportID`: -->
오래 실행되는 내보내기의 진행 상황처럼 전용 이벤트 타입까지 필요하지 않은 메시지도 있습니다. `broadcast.Send`에 채널, 이벤트 이름, 페이로드를 전달하여 채널에 직접 발행할 수 있습니다. 예를 들어 보고서를 내보내는 [job](queues.md)은 자신의 `ExportID`로 진행 상황을 브로드캐스트할 수 있습니다:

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
페이로드는 JSON 객체로 인코딩되어야 합니다. `Send`은 브로드캐스트 이벤트처럼 큐를 통해 전달하고, `SendNow`은 즉시 발행합니다. 둘 다 `ToOthers` 또는 `ExceptSocket`이 반환하는 컨텍스트를 전달하면 특정 브라우저를 제외합니다. 연결이나 큐를 선택하려면 `broadcast.Via`, `broadcast.OnConnection` 또는 `broadcast.OnQueue`으로 시작하세요(예: `broadcast.OnQueue("exports").Send(...)`). 위의 이벤트 이름에는 점이 포함되어 있으므로, Echo에서 수신하려면 앞에 점을 붙이세요: `'.export.progress'`.

<!-- One-off broadcasts do not dispatch an application event, so no listeners run. -->
일회성 브로드캐스트는 애플리케이션 이벤트를 디스패치하지 않으므로 리스너가 실행되지 않습니다.

<a name="delivery-and-transactions"></a>
<!-- ## Queues and transactions -->
## Queues and transactions

<!-- Dispatching a broadcast event prepares its channels and payload, then pushes a job onto your queue to publish them. If Reverb is temporarily unreachable, the job retries automatically. If Reverb rejects the broadcast (for an invalid `REVERB_APP_SECRET`, for example), the job fails immediately with Reverb's error message. Inside a [database transaction](database.md#transactions), the broadcast waits until the outermost transaction commits, and a rollback discards it so browsers never receive updates for rolled-back data: -->
브로드캐스트 이벤트를 디스패치하면 채널과 페이로드를 준비한 다음, 이를 발행할 작업을 큐에 넣습니다. Reverb에 일시적으로 연결할 수 없으면 작업이 자동으로 재시도됩니다. Reverb가 브로드캐스트를 거부하면(예: 잘못된 `REVERB_APP_SECRET` 때문에) 작업은 Reverb의 오류 메시지와 함께 즉시 실패합니다. [database transaction](database.md#transactions) 내부에서는 가장 바깥쪽 트랜잭션이 커밋될 때까지 브로드캐스트가 대기하며, 롤백되면 브로드캐스트가 폐기되므로 브라우저는 롤백된 데이터의 업데이트를 받지 않습니다:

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
큐를 사용하지 않고 발행하려면 이벤트에 `true`를 반환하는 `BroadcastNow` 메서드를 추가하세요. 그러면 디스패치 시 즉시 발행하고 Reverb 오류를 직접 반환합니다. 트랜잭션 안에서는 여전히 커밋을 기다립니다. 그때 실패해도 데이터는 커밋된 상태로 남고, `db.Transaction`은 오류를 반환하지 않고 `*db.AfterCommitError`로 보고합니다:

```go
func (OrderShipped) BroadcastNow() bool {
	return true
}
```

<!-- Most applications should leave broadcasting on the queue so a Reverb outage doesn't fail incoming requests. Reach for `BroadcastNow` only when an update must reach browsers without waiting for a queue worker. -->
대부분의 애플리케이션은 Reverb 장애로 들어오는 요청이 실패하지 않도록 브로드캐스팅을 큐에 유지하는 것이 좋습니다. 큐 워커를 기다리지 않고 업데이트가 브라우저에 도달해야 할 때만 `BroadcastNow`를 사용하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Call `broadcasttest.New` with your test's client to record broadcasts in memory instead of queueing or publishing them. The event's listeners still run as normal: -->
테스트 클라이언트로 `broadcasttest.New`를 호출하면 브로드캐스트를 큐에 넣거나 발행하는 대신 메모리에 기록합니다. 이벤트 리스너는 평소처럼 실행됩니다:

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
이 함수는 이벤트와 해당 이벤트의 `Broadcast`을 받습니다. 여기에는 구독자가 받았을 채널과 페이로드가 담겨 있습니다. `Payload`은 페이로드를 `map[string]any`으로 디코딩합니다(이때 JSON 숫자는 `float64`으로 디코딩됩니다). 또는 `b.JSON[T]()`을 호출하여 타입이 지정된 구조체로 디코딩할 수 있습니다. 브로드캐스트 페이크는 `AssertBroadcastedTimes`, `AssertNotBroadcasted`, `AssertNothingBroadcasted`도 제공하며, `AssertBroadcasted`은 이벤트의 타입만으로 호출할 수 있습니다: `broadcasts.AssertBroadcasted[events.OrderShipped]()`. 일회성 브로드캐스트를 검사하려면 이벤트 이름으로 조회하세요:

```go
progress := broadcasts.Named("export.progress")
if len(progress) != 1 || progress[0].Payload()["percent"] != 75.0 {
	t.Errorf("the export's progress was broadcast as %v", progress)
}
```

<!-- An [event fake](events.md#testing-events) records the event without broadcasting it, so use `broadcasttest.New` on its own when testing broadcasts. If the test also fakes the [queue](queues.md#testing), install the broadcast fake too, since the queue fake would otherwise hold each broadcast's job without running it. -->
[event fake](events.md#testing-events)는 이벤트를 브로드캐스트하지 않고 기록하므로, 브로드캐스트를 테스트할 때는 `broadcasttest.New`만 사용하세요. 테스트에서 [queue](queues.md#testing)도 페이크로 바꾼다면 브로드캐스트 페이크도 설치하세요. 그렇지 않으면 큐 페이크가 각 브로드캐스트의 잡을 실행하지 않고 보관합니다.
