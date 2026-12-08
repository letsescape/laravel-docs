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
사용자가 페이지를 보는 동안에도 그 바탕이 되는 데이터는 바뀔 수 있습니다. 사용자의 주문이 발송되거나, 배포가 완료되거나, 팀원이 방에 참여할 수 있습니다. 페이지에서 변경 사항을 확인하기 위해 서버를 폴링하는 대신, 애플리케이션에서 WebSocket 연결을 통해 브라우저로 이벤트를 브로드캐스트할 수 있습니다.

<!-- Say a user keeps their order's page open while the warehouse packs it. When the order ships, your handler broadcasts an `OrderShipped` event, and the page shows the tracking number without a refresh. -->
창고에서 주문 상품을 포장하는 동안 사용자가 주문 페이지를 열어 둔다고 가정해 보겠습니다. 주문이 발송되면 핸들러가 `OrderShipped` 이벤트를 브로드캐스트하고, 페이지는 새로 고침 없이 운송장 번호를 표시합니다.

<!-- Laravel publishes events to a [Reverb](https://reverb.laravel.com) server, which holds the browsers' WebSocket connections. Each event goes to one or more named channels, and each page subscribes to the channels it needs with Laravel Echo or Inertia's [live props](#inertia-live-props). Anyone may subscribe to a public channel. Your application decides who may subscribe to a private channel, and to a presence channel, which also tells each subscriber who else is subscribed. -->
Laravel은 브라우저의 WebSocket 연결을 유지하는 [Reverb](https://reverb.laravel.com) 서버로 이벤트를 발행합니다. 각 이벤트는 이름이 지정된 하나 이상의 채널로 전송되며, 각 페이지는 Laravel Echo 또는 Inertia의 [live props](#inertia-live-props)를 사용하여 필요한 채널을 구독합니다. 공개 채널은 누구나 구독할 수 있습니다. 비공개 채널과 프레즌스 채널을 구독할 수 있는 사람은 애플리케이션에서 결정하며, 프레즌스 채널은 각 구독자에게 다른 구독자가 누구인지도 알려 줍니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- `BROADCAST_CONNECTION` in your `.env` file chooses how Laravel publishes broadcasts. New applications start with `log`, so you can see what your application would broadcast before you run a Reverb server: -->
`.env` 파일의 `BROADCAST_CONNECTION`는 Laravel이 브로드캐스트를 발행하는 방식을 결정합니다. 새 애플리케이션은 `log`로 시작하므로, Reverb 서버를 실행하기 전에 애플리케이션이 무엇을 브로드캐스트할지 확인할 수 있습니다:

<!--
| Connection | Publishes |
| --- | --- |
| `reverb` | To a Reverb server. |
| `log` | Nowhere. The connection writes each broadcast's event name, channels, and payload to the log. |
| `discard` | Nowhere, and logs nothing. Laravel uses `discard` when `BROADCAST_CONNECTION` is missing. |
-->
| 연결 | 발행 대상 |
| --- | --- |
| `reverb` | Reverb 서버로. |
| `log` | 어디에도 게시하지 않습니다. 이 연결은 각 브로드캐스트의 이벤트 이름, 채널, 페이로드를 로그에 기록합니다. |
| `discard` | 어디에도 발행하지 않으며, 아무것도 로그에 기록하지 않습니다. Laravel은 `BROADCAST_CONNECTION`이 없으면 `discard`을 사용합니다. |

<!-- The `log` and `discard` connections have no server to sign a subscription for, so `/broadcasting/auth` answers every private and presence channel with a `403`, even one your callback allows. To try private channels in the browser, run Reverb locally and switch to the `reverb` connection. -->
`log` 및 `discard` 연결에는 구독에 서명할 서버가 없으므로, `/broadcasting/auth`는 콜백이 허용하는 채널을 포함하여 모든 비공개 및 프레즌스 채널에 `403`으로 응답합니다. 브라우저에서 비공개 채널을 사용해 보려면 Reverb를 로컬에서 실행하고 `reverb` 연결로 전환하세요.

<!-- To publish to Reverb, you need a running Reverb server. [Reverb's documentation](https://laravel.com/docs/reverb) describes how to run one, or you may use managed WebSockets on [Laravel Cloud](https://laravel.com/cloud). Then set the same application credentials that your Reverb server uses: -->
Reverb로 발행하려면 실행 중인 Reverb 서버가 필요합니다. [Reverb's documentation](https://laravel.com/docs/reverb)에서 서버 실행 방법을 설명하며, [Laravel Cloud](https://laravel.com/cloud)에서 관리형 WebSockets를 사용할 수도 있습니다. 그런 다음 Reverb 서버에서 사용하는 것과 동일한 애플리케이션 자격 증명을 설정하세요:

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

<!-- Reverb speaks the Pusher protocol, so the `reverb` driver also publishes to [Pusher Channels](https://pusher.com/channels) or any other server that speaks it. To publish to Pusher, add a connection to `cfg.Broadcasting.Connections` in your options' [`configure` function](configuration.md#changing-laravels-configuration), with the credentials from your Pusher dashboard and your cluster's API host: -->
Reverb는 Pusher 프로토콜을 사용하므로, `reverb` 드라이버는 [Pusher Channels](https://pusher.com/channels) 또는 이 프로토콜을 사용하는 다른 서버로도 발행할 수 있습니다. Pusher로 발행하려면 Pusher 대시보드의 자격 증명과 클러스터의 API 호스트를 사용하여 옵션의 [`configure` function](configuration.md#changing-laravels-configuration)에서 `cfg.Broadcasting.Connections`에 연결을 추가하세요:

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
그런 다음 `BROADCAST_CONNECTION=pusher`으로 해당 연결을 선택하세요. 두 번째 연결을 통해 일부 이벤트만 발행하려면 대신 [event's `BroadcastVia`](#names-conditions-and-connections)에 해당 연결의 이름을 지정하세요.

<!-- Laravel delivers broadcasts through your [queue](queues.md), so a Reverb outage doesn't fail the request that broadcasts. With a database, the queue keeps broadcasts in its `jobs` table, so run a [queue worker](queues.md#running-the-worker) whenever you expect broadcasts to reach the browser, in development too. Without a database, the `sync` queue connection publishes each broadcast before the call returns. To keep broadcasts apart from your other jobs, such as on a queue of their own, set these variables: -->
Laravel은 [queue](queues.md)를 통해 브로드캐스트를 전달하므로, Reverb에 장애가 발생해도 브로드캐스트를 수행하는 요청은 실패하지 않습니다. 데이터베이스가 있으면 큐가 `jobs` 테이블에 브로드캐스트를 보관하므로, 개발 중에도 브로드캐스트가 브라우저에 도달해야 할 때는 항상 [queue worker](queues.md#running-the-worker)를 실행하세요. 데이터베이스가 없으면 `sync` 큐 연결이 호출이 반환되기 전에 각 브로드캐스트를 발행합니다. 브로드캐스트를 전용 큐에 두는 등 다른 작업과 분리하려면 다음 변수를 설정하세요:

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `BROADCAST_QUEUE_CONNECTION` | The [queue connection](queues.md#connections-and-queues) for broadcasts | `QUEUE_CONNECTION` |
| `BROADCAST_QUEUE` | The queue for broadcasts | The queue connection's default queue |
-->
| 변수 | 설정 대상 | 기본값 |
| --- | --- | --- |
| `BROADCAST_QUEUE_CONNECTION` | 브로드캐스트용 [queue connection](queues.md#connections-and-queues) | `QUEUE_CONNECTION` |
| `BROADCAST_QUEUE` | 브로드캐스트용 큐 | 큐 연결의 기본 큐 |

<!-- If a broadcast must reach browsers without waiting for a worker, you may [publish it at once](#publishing-at-once) instead. -->
브로드캐스트가 워커를 기다리지 않고 브라우저에 도달해야 한다면, 대신 [publish it at once](#publishing-at-once)할 수 있습니다.

<a name="broadcasting-events"></a>
<!-- ## Broadcasting events -->
## Broadcasting events

<!-- Any struct may broadcast. Give the struct a `BroadcastOn` method that returns its channels, and the struct is a `broadcast.Event`. For example, this `OrderShipped` event, in your application's `events` package, broadcasts on a private channel for its order: -->
어떤 구조체든 브로드캐스트할 수 있습니다. 구조체에 채널을 반환하는 `BroadcastOn` 메서드를 정의하면 해당 구조체는 `broadcast.Event`가 됩니다. 예를 들어, 애플리케이션의 `events` 패키지에 있는 다음 `OrderShipped` 이벤트는 해당 주문의 비공개 채널로 브로드캐스트합니다:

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
그런 다음 `broadcast.From`가 반환하는 애플리케이션의 브로드캐스터를 통해 이벤트를 브로드캐스트합니다. 예를 들어, 주문을 발송하는 핸들러에서 `OrderShipped`를 브로드캐스트할 수 있습니다:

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
핸들러는 `OrderShipped` 이벤트를 `private-orders.42` 채널로 브로드캐스트하도록 큐에 넣으며, 페이로드에는 `order_id`와 `tracking_number`가 포함됩니다. [command](console.md) 또는 작업에서도 `r` 대신 자신의 `ctx`를 전달하여 동일한 브로드캐스터에 접근합니다.

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- `broadcast.Public`, `broadcast.Private`, and `broadcast.Presence` choose each channel's type, and take the channel's name without the `private-` or `presence-` prefix. Sometimes an event matters to more than one audience, such as the order's owner and a public shipping board. Return several channels to publish to each of them: -->
`broadcast.Public`, `broadcast.Private`, `broadcast.Presence`는 각 채널의 유형을 선택하며, `private-` 또는 `presence-` 접두사가 없는 채널 이름을 받습니다. 주문 소유자와 공개 배송 게시판처럼 이벤트가 둘 이상의 대상과 관련될 때도 있습니다. 각 채널에 게시하려면 여러 채널을 반환하세요:

```go
func (e OrderShipped) BroadcastOn() []broadcast.Channel {
	return []broadcast.Channel{
		broadcast.Private(fmt.Sprintf("orders.%d", e.OrderID)),
		broadcast.Public("shipping"),
	}
}
```

<!-- Use private channels for anything about one user or one order, because anyone may subscribe to a public channel. Separate the parts of a channel's name with dots, as in `orders.42`, since a name may hold only letters, digits, and `_ - = @ , . ;`. Returning no channels skips the broadcast. -->
공개 채널은 누구나 구독할 수 있으므로 특정 사용자나 주문에 관한 내용에는 비공개 채널을 사용하세요. 이름에는 문자, 숫자, `_ - = @ , . ;`만 포함할 수 있으므로 `orders.42`처럼 채널 이름의 각 부분을 점으로 구분하세요. 채널을 하나도 반환하지 않으면 브로드캐스트를 건너뜁니다.

<a name="the-payload"></a>
<!-- ### The payload -->
### The payload

<!-- The payload is the event's JSON encoding, so the event's `json` tags decide what the browser receives. A tag renames a field, `json:"-"` leaves a field out, and unexported fields never reach the browser. In the `OrderShipped` event above, `InternalNote` stays on the server. -->
페이로드는 이벤트를 JSON으로 인코딩한 것이므로 이벤트의 `json` 태그가 브라우저에서 수신할 내용을 결정합니다. 태그는 필드 이름을 바꾸고, `json:"-"`는 필드를 제외하며, 내보내지 않은 필드는 브라우저에 절대 전달되지 않습니다. 위의 `OrderShipped` 이벤트에서 `InternalNote`는 서버에 남습니다.

<!-- Every subscriber receives the same payload, so broadcast only what every subscriber may see. When the payload needs a shape of its own, such as shorter names for the browser, give the event a `BroadcastWith` method, which returns any value that encodes as a JSON object: -->
모든 구독자가 동일한 페이로드를 받으므로 모든 구독자가 볼 수 있는 내용만 브로드캐스트하세요. 브라우저용으로 더 짧은 이름을 사용하는 등 페이로드에 별도의 형태가 필요하다면 이벤트에 `BroadcastWith` 메서드를 정의하세요. 이 메서드는 JSON 객체로 인코딩되는 임의의 값을 반환합니다:

```go
func (e OrderShipped) BroadcastWith() any {
	return map[string]any{"id": e.OrderID, "tracking": e.TrackingNumber}
}
```

<a name="names-conditions-and-connections"></a>
<!-- ### Names, conditions, and connections -->
### Names, conditions, and connections

<!-- You may also rename the event for subscribers, skip some broadcasts, or publish through another connection. An event may have three more methods for these, and each method is optional: -->
구독자에게 표시되는 이벤트 이름을 변경하거나, 일부 브로드캐스트를 건너뛰거나, 다른 연결을 통해 발행할 수도 있습니다. 이를 위해 이벤트에 메서드 세 개를 추가할 수 있으며, 각 메서드는 선택 사항입니다:

<!--
| Method | What the method does |
| --- | --- |
| `BroadcastAs() string` | Names the event for subscribers. It defaults to the type's name, such as `OrderShipped`. |
| `BroadcastWhen() bool` | Returning `false` skips this broadcast, such as for an update that only some changes should announce. |
| `BroadcastVia() string` | Publishes through another connection in `cfg.Broadcasting.Connections`. |
-->
| 메서드 | 메서드가 하는 일 |
| --- | --- |
| `BroadcastAs() string` | 구독자에게 표시할 이벤트 이름을 지정합니다. 기본값은 `OrderShipped`과 같은 타입 이름입니다. |
| `BroadcastWhen() bool` | `false`을 반환하면 이 브로드캐스트를 건너뜁니다. 예를 들어 일부 변경 사항만 알려야 하는 업데이트에 사용할 수 있습니다. |
| `BroadcastVia() string` | `cfg.Broadcasting.Connections`의 다른 연결을 통해 발행합니다. |

<!-- To listen for a name that contains dots, such as `order.shipped`, Echo needs a leading dot, as in `'.order.shipped'`. To learn why, check out the warning in [Listening for events](#listening-for-events). Two more methods, `BroadcastQueue` and `BroadcastNow`, choose how the broadcast travels, as [When broadcasts publish](#when-broadcasts-publish) describes. -->
`order.shipped`처럼 점이 포함된 이름을 수신하려면 Echo에서 `'.order.shipped'`처럼 이름 앞에 점을 붙여야 합니다. 이유를 알아보려면 [Listening for events](#listening-for-events)의 경고를 확인하세요. `BroadcastQueue`와 `BroadcastNow`라는 두 메서드는 [When broadcasts publish](#when-broadcasts-publish)에서 설명하는 것처럼 브로드캐스트가 전달되는 방식을 선택합니다.

<a name="dispatching-broadcast-events"></a>
<!-- ### Dispatching broadcast events -->
### Dispatching broadcast events

<!-- A broadcast event is also an ordinary [event](events.md), so you may dispatch the event with `event.Dispatch` instead, and its listeners run as well. For example, when the order ships, one `OrderShipped` event may email the tracking number and reach the browser: -->
브로드캐스트 이벤트는 일반적인 [event](events.md)이기도 하므로, 대신 `event.Dispatch`로 이벤트를 디스패치할 수 있으며 해당 이벤트의 리스너도 실행됩니다. 예를 들어 주문이 배송되면 하나의 `OrderShipped` 이벤트로 운송장 번호를 이메일로 보내고 브라우저에도 전달할 수 있습니다:

```go
err := event.Dispatch(r, events.OrderShipped{OrderID: 42, TrackingNumber: "TRACK-123"})
```

<!-- A broadcast that fails doesn't stop the listeners, so a Reverb outage doesn't cost the customer their tracking email. `Dispatch` still returns the broadcast's error, joined with any listener's. -->
브로드캐스트가 실패해도 리스너는 중단되지 않으므로, Reverb에 장애가 발생해도 고객은 배송 추적 이메일을 받을 수 있습니다. `Dispatch`는 여전히 브로드캐스트 오류를 반환하며, 리스너 오류가 있으면 함께 반환합니다.

<a name="authorizing-subscriptions"></a>
<!-- ## Authorizing subscriptions -->
## Authorizing subscriptions

<!-- Before a browser subscribes to a private or presence channel, Echo asks your application whether the current user may subscribe. New applications register their channels in `routes/channels.go`, and `bootstrap/app.go` names that function in `Routes.Channels`: -->
브라우저가 비공개 채널이나 프레즌스 채널을 구독하기 전에 Echo는 현재 사용자가 구독할 수 있는지 애플리케이션에 묻습니다. 새 애플리케이션은 `routes/channels.go`에 채널을 등록하고, `bootstrap/app.go`는 `Routes.Channels`에서 해당 함수를 지정합니다:

```go
Routes: laravel.Routes{
	Web:      routes.Web,
	API:      routes.API,
	Channels: routes.Channels,
	Health:   "/up",
},
```

<!-- Laravel then answers Echo's requests at `POST /broadcasting/auth`. The route runs within the web middleware, so the request has the user's session. Each channel takes a pattern and a callback. For example, say your application has an `Order` [model](models.md) with a `UserID`. This channel lets each user subscribe to their own orders: -->
그러면 Laravel은 `POST /broadcasting/auth`에서 Echo의 요청에 응답합니다. 이 라우트는 웹 미들웨어 내에서 실행되므로 요청에 사용자의 세션이 포함됩니다. 각 채널은 패턴과 콜백을 받습니다. 예를 들어 애플리케이션에 `UserID`를 가진 `Order` [model](models.md)가 있다고 가정해 보겠습니다. 이 채널은 각 사용자가 자신의 주문을 구독할 수 있게 합니다:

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
비공개 채널의 콜백은 사용자의 구독을 허용하려면 `true`를 반환합니다. 패턴에서는 `private-` 또는 `presence-` 접두사를 생략하며, 각 `{parameter}`는 채널 이름에서 점으로 구분된 부분 하나와 일치합니다. 콜백은 핸들러가 라우트 매개변수를 읽는 것처럼 `r.PathValue`로 매개변수를 읽습니다. 주문이 없는 경우처럼 `404`로 응답할 오류가 발생하면 `403`으로 구독을 거부합니다. 그 밖의 오류는 핸들러에서와 마찬가지로 요청을 실패하게 합니다.

<!-- The browser learns only that it was refused, so your log says why. When no pattern matches the channel's name, or the broadcast connection can't sign subscriptions, Laravel logs a warning that names the channel. When a callback refuses the user, Laravel logs the refusal at the `info` level. -->
브라우저는 거부되었다는 사실만 알 수 있으므로 로그에 그 이유가 기록됩니다. 채널 이름과 일치하는 패턴이 없거나 브로드캐스트 연결이 구독에 서명할 수 없으면 Laravel은 채널 이름이 포함된 경고를 기록합니다. 콜백이 사용자를 거부하면 Laravel은 `info` 수준으로 거부 사실을 기록합니다.

<!-- A browser can't subscribe to a private or presence channel that no pattern matches. A [package](packages.md) authorizes its own channels from its `Register` method with `app.Channels`, which takes a function like `routes.Channels`. -->
브라우저는 일치하는 패턴이 없는 비공개 채널이나 프레즌스 채널을 구독할 수 없습니다. [package](packages.md)는 자신의 `Register` 메서드에서 `routes.Channels`와 같은 함수를 받는 `app.Channels`를 사용하여 자체 채널의 구독을 인가합니다.

<!--
> [!WARNING]
> Registering a channel doesn't sign anyone in. A callback that returns `true` without checking the user lets guests subscribe too.
-->
> [!WARNING]
> 채널을 등록해도 사용자가 로그인되는 것은 아닙니다. 사용자를 확인하지 않고 `true`를 반환하는 콜백은 게스트도 구독할 수 있게 합니다.

<!-- New applications start with an `example-channel` that returns `true`. Replace `example-channel` with your application's channels. -->
새 애플리케이션에는 처음부터 `true`를 반환하는 `example-channel`가 있습니다. `example-channel`를 애플리케이션의 채널로 바꾸세요.

<a name="presence-channels"></a>
<!-- ### Presence channels -->
### Presence channels

<!-- Some pages show who else is looking at them, such as a chat room or a document that lists who's viewing it. A presence channel tells each subscriber who else is subscribed. Its callback returns the `broadcast.Member` that the channel's other subscribers see, or `nil` to refuse the user. For example, if each user belongs to a team through a `TeamID` field, this channel lets the team's members see each other: -->
채팅방이나 현재 열람 중인 사용자를 나열하는 문서처럼, 일부 페이지는 그 페이지를 보고 있는 다른 사용자를 표시합니다. 프레즌스 채널은 각 구독자에게 다른 구독자가 누구인지 알려줍니다. 이 채널의 콜백은 채널의 다른 구독자에게 표시할 `broadcast.Member`를 반환하거나, 사용자를 거부하려면 `nil`를 반환합니다. 예를 들어 각 사용자가 `TeamID` 필드를 통해 팀에 속해 있다면, 이 채널을 통해 팀 구성원들이 서로를 볼 수 있습니다:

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
모든 구독자가 볼 수 있는 멤버 정보만 반환하세요. 이 정보는 로그인한 사용자에게서 가져오고, 절대로 요청 입력에서 가져오지 마세요.

<!-- If some channels publish through another connection, such as Pusher, their subscriptions need that connection's credentials. To sign a set of channels with another connection's credentials, call `channel.Via("pusher")` in `Channels`. -->
일부 채널이 Pusher 같은 다른 연결을 통해 발행한다면, 해당 채널을 구독하려면 그 연결의 자격 증명이 필요합니다. 다른 연결의 자격 증명으로 채널 집합에 서명하려면 `Channels`에서 `channel.Via("pusher")`를 호출하세요.

<a name="receiving-broadcasts"></a>
<!-- ## Receiving broadcasts -->
## Receiving broadcasts

<!-- In the browser, [Laravel Echo](https://github.com/laravel/echo) subscribes to channels and listens for events. New applications use React, and Echo provides React hooks for each of these tasks. -->
브라우저에서는 [Laravel Echo](https://github.com/laravel/echo)가 채널을 구독하고 이벤트를 수신합니다. 새 애플리케이션은 React를 사용하며, Echo는 각 작업을 위한 React 훅을 제공합니다.

<a name="installing-echo"></a>
<!-- ### Installing Echo -->
### Installing Echo

<!-- Reverb speaks the Pusher protocol, so install Echo's React package along with `laravel-echo` and `pusher-js`: -->
Reverb는 Pusher 프로토콜을 사용하므로, Echo의 React 패키지를 `laravel-echo` 및 `pusher-js`와 함께 설치하세요:

```shell
npm install @laravel/echo-react laravel-echo pusher-js
```

<!-- Echo reads the Reverb server's address from Vite's environment. Your application's `.env.example` passes the server's values to Vite with these lines, and the browser gets the application key, never the secret: -->
Echo는 Vite 환경에서 Reverb 서버의 주소를 읽습니다. 애플리케이션의 `.env.example`는 다음 줄을 통해 서버의 값을 Vite에 전달하며, 브라우저는 애플리케이션 키만 받고 시크릿은 절대로 받지 않습니다:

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

<!-- By default, Echo puts an `App.Events` namespace in front of every event name, which Laravel's events don't have. `namespace: false` turns the namespace off, so you listen for an event by the name it broadcasts with, such as `'OrderShipped'`. -->
기본적으로 Echo는 모든 이벤트 이름 앞에 `App.Events` 네임스페이스를 붙이는데, Laravel의 이벤트에는 이 네임스페이스가 없습니다. `namespace: false`은 네임스페이스를 비활성화하므로, `'OrderShipped'`처럼 이벤트가 브로드캐스트되는 이름으로 이벤트를 수신합니다.

<!-- Finally, rebuild your assets with `npm run build`, or run `npm run dev` while you develop. -->
마지막으로 `npm run build`으로 에셋을 다시 빌드하거나, 개발 중에는 `npm run dev`을 실행합니다.

<a name="listening-for-events"></a>
<!-- ### Listening for events -->
### Listening for events

<!-- Call `useEcho` in a component with the channel's name, the event's name, and a callback. Echo sends the authorization request for the private channel, and leaves the channel when the component unmounts: -->
컴포넌트에서 채널 이름, 이벤트 이름, 콜백을 전달하여 `useEcho`을 호출합니다. Echo는 비공개 채널에 대한 인가 요청을 보내고, 컴포넌트가 마운트 해제되면 채널을 떠납니다:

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
콜백은 이벤트의 페이로드를 받습니다. 주문이 발송되거나 취소되는 경우처럼, 페이지에서 한 채널의 여러 이벤트를 처리해야 할 때도 있습니다. 이름 배열을 전달하면 같은 채널에서 여러 이벤트를 수신할 수 있습니다:

```js
useEcho(`orders.${order.id}`, ['OrderShipped', 'OrderCancelled'], (event) => {
    console.log(event.order_id);
});
```

<!-- In TypeScript, you may describe the payload so the callback is typed: -->
TypeScript에서는 페이로드의 타입을 정의하여 콜백에 타입을 지정할 수 있습니다:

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
주문이 배송 완료된 경우처럼, 컴포넌트가 마운트 해제되기 전에 수신을 중단해야 할 때도 있습니다. `useEcho`은 수신을 중단하고 다시 시작하거나 채널을 미리 떠나는 함수도 반환합니다:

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
> `namespace: false`을 사용하면 Echo는 이름에 있는 각 점을 백슬래시로 바꿉니다. 점이 포함된 이름 앞에는 `'.order.shipped'` 또는 `'.export.progress'`처럼 점을 붙이세요. 맨 앞의 점은 Echo가 나머지 이름을 그대로 사용하도록 지시합니다.

<a name="public-and-presence-channels"></a>
<!-- ### Public and presence channels -->
### Public and presence channels

<!-- `useEcho` subscribes to private channels. To subscribe to a public channel, such as a feed of finished deploys that anyone may watch, use `useEchoPublic`: -->
`useEcho`는 비공개 채널을 구독합니다. 누구나 볼 수 있는 배포 완료 피드와 같은 공개 채널을 구독하려면 `useEchoPublic`를 사용하세요:

```js
import { useEchoPublic } from '@laravel/echo-react';

useEchoPublic('deploys', 'DeployFinished', (event) => {
    console.log(event.environment);
});
```

<!-- Subscribe to a presence channel with `useEchoPresence`, then pass callbacks to the channel's `here`, `joining`, and `leaving` methods. `here` receives the members already on the channel, and `joining` and `leaving` receive one member each. Each member is the `Info` that your channel's callback returned. For example, this component lists the team members who are online: -->
`useEchoPresence`로 프레즌스 채널을 구독한 다음, 채널의 `here`, `joining`, `leaving` 메서드에 콜백을 전달하세요. `here`는 이미 채널에 있는 멤버들을 받고, `joining`와 `leaving`는 각각 멤버 한 명을 받습니다. 각 멤버는 채널의 콜백이 반환한 `Info`입니다. 예를 들어, 다음 컴포넌트는 온라인 상태인 팀 멤버들을 나열합니다:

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
때로는 브라우저가 "이 사용자가 입력 중입니다"와 같이 애플리케이션에서 알 필요가 없는 내용을 다른 브라우저에 알려야 합니다. 채널의 `whisper` 메서드로 Reverb를 통해 직접 전송하고, `listenForWhisper`로 수신하세요. 클라이언트 이벤트는 비공개 채널과 프레즌스 채널에서 작동합니다:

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
브라우저가 연결되어 있는지 표시하려면 `useConnectionStatus`로 연결 상태를 읽으세요. 상태는 `connected`, `connecting`, `reconnecting`, `disconnected` 또는 `failed`입니다:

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
브로드캐스트를 발생시킨 요청을 보낸 브라우저는 이미 변경 사항을 표시하고 있으므로, 일반적으로 해당 브로드캐스트를 수신할 필요가 없습니다. 예를 들어, 배송 버튼을 클릭한 창고 작업자에게는 이미 주문이 배송된 것으로 표시됩니다. 해당 브라우저를 제외하려면 `broadcast.ToOthers`가 반환하는 컨텍스트로 브로드캐스트하세요:

```go
import "github.com/laravel/go-framework/broadcast"

err := broadcast.From(r).Event(broadcast.ToOthers(r), events.OrderShipped{OrderID: 42})
```

<!-- `ToOthers` leaves out only the browser tab named in the request's `X-Socket-ID` header, not the user's other tabs. Without the header, nobody is left out. -->
`ToOthers`는 요청의 `X-Socket-ID` 헤더에 지정된 브라우저 탭만 제외하며, 사용자의 다른 탭은 제외하지 않습니다. 헤더가 없으면 아무도 제외되지 않습니다.

<!-- Echo adds the header to the requests of a global Axios instance, and Inertia adds it to its own requests once you pass its `echo()` transport for [live props](#inertia-live-props). Otherwise, add it yourself, with the ID from Echo's `useSocketId` hook: -->
Echo는 전역 Axios 인스턴스의 요청에 헤더를 추가하며, Inertia는 [live props](#inertia-live-props)를 위해 `echo()` 전송 계층을 전달하면 자체 요청에 헤더를 추가합니다. 그 외의 경우에는 Echo의 `useSocketId` 훅에서 가져온 ID로 직접 추가하세요:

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
명령어에서처럼 요청 외부에서는 `broadcast.ExceptSocket(ctx, "123.456")`로 제외할 소켓을 지정하세요.

<a name="one-off-broadcasts"></a>
<!-- ## One-off broadcasts -->
## One-off broadcasts

<!-- Some messages don't need an event type of their own, such as the progress of a long export. To publish such a message, pass the channel, the event name, and the payload to `broadcast.Send`: -->
시간이 오래 걸리는 내보내기의 진행 상황처럼, 별도의 이벤트 타입이 필요하지 않은 메시지도 있습니다. 이러한 메시지를 발행하려면 채널, 이벤트 이름, 페이로드를 `broadcast.Send`에 전달하세요:

```go
err := broadcast.Send(r, broadcast.Private("exports.42"), "export.progress", map[string]any{"percent": 75})
```

<!-- The payload must encode as a JSON object. Echo listens for this message as `'.export.progress'`, with a leading dot because the name contains dots. `Send` goes through the queue, as events do, and `SendNow` publishes at once. Both functions leave out a browser when you pass them the context that `ToOthers` or `ExceptSocket` returns. To publish through another connection, start with `broadcast.Via`, as in `broadcast.Via("pusher").Send(...)`. -->
페이로드는 JSON 객체로 인코딩되어야 합니다. Echo는 이 메시지를 `'.export.progress'`로 수신하며, 이름에 점이 포함되어 있으므로 앞에 점을 붙입니다. `Send`은 이벤트처럼 큐를 거치고, `SendNow`는 즉시 발행합니다. 두 함수 모두 `ToOthers` 또는 `ExceptSocket`가 반환하는 컨텍스트를 전달하면 해당 브라우저를 제외합니다. 다른 연결을 통해 발행하려면 `broadcast.Via("pusher").Send(...)`처럼 `broadcast.Via`로 시작하세요.

<a name="inertia-live-props"></a>
<!-- ## Inertia live props -->
## Inertia live props

<!-- A page built with [Inertia](inertia.md) may reload a prop whenever it receives a broadcast event, with no Echo code of your own. To learn how a page subscribes, check out the Inertia guide's section on [live props](inertia.md#live-props). -->
[Inertia](inertia.md)로 만든 페이지는 직접 Echo 코드를 작성하지 않아도 브로드캐스트 이벤트를 수신할 때마다 prop을 다시 로드할 수 있습니다. 페이지의 구독 방법은 Inertia 가이드의 [live props](inertia.md#live-props) 섹션을 참고하세요.

<!-- Each reload is a request to your application. To spare each page that request, give the event a `BroadcastProps` method that returns the props' new values, keyed by each prop's path. For example, this `OrderUpdated` event carries its order's new status: -->
다시 로드할 때마다 애플리케이션에 요청이 전송됩니다. 각 페이지가 이 요청을 보내지 않아도 되도록, 각 prop의 경로를 키로 사용하여 prop의 새 값을 반환하는 `BroadcastProps` 메서드를 이벤트에 추가하세요. 예를 들어, 이 `OrderUpdated` 이벤트는 해당 주문의 새 상태를 담고 있습니다:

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
props는 JSON 객체로 인코딩되어야 합니다. props는 이벤트의 페이로드와 함께 전송되므로 모든 구독자가 props를 수신합니다. 따라서 모든 구독자가 볼 수 있는 내용만 반환해야 합니다.

<a name="when-broadcasts-publish"></a>
<!-- ## When broadcasts publish -->
## When broadcasts publish

<!-- `Event`, `Send`, and `Dispatch` prepare the broadcast's channels, name, and payload, then queue a job that publishes the broadcast. If Reverb is down, the job tries again, up to three times, one second and then five seconds apart. -->
`Event`, `Send`, `Dispatch`는 브로드캐스트의 채널, 이름, 페이로드를 준비한 다음, 브로드캐스트를 발행하는 작업을 큐에 넣습니다. Reverb가 다운되면 작업은 처음에는 1초, 그다음에는 5초 간격으로 최대 세 번까지 다시 시도합니다.

<!-- Some broadcasts belong on a queue of their own, such as a busy feed that shouldn't hold up your other jobs. An event may choose its own queue connection and queue with a `BroadcastQueue` method. An empty string keeps the default, so this event changes only the queue: -->
다른 작업을 지연시키면 안 되는 트래픽이 많은 피드처럼, 전용 큐가 필요한 브로드캐스트도 있습니다. 이벤트는 `BroadcastQueue` 메서드로 자체 큐 연결과 큐를 선택할 수 있습니다. 빈 문자열은 기본값을 유지하므로, 이 이벤트는 큐만 변경합니다:

```go
func (OrderShipped) BroadcastQueue() (connection, queue string) {
	return "", "broadcasts"
}
```

<!-- To choose them for one call instead, such as for a one-off broadcast, start it with `broadcast.OnConnection("database")` or `broadcast.OnQueue("exports")`, as in `broadcast.OnQueue("exports").Send(...)`. When an event has a `BroadcastQueue` method, Laravel uses the connection and queue that the method returns. Otherwise, Laravel uses `OnConnection` and `OnQueue` when you call them, and `BROADCAST_QUEUE_CONNECTION` and `BROADCAST_QUEUE` when you don't. -->
일회성 브로드캐스트처럼 한 번의 호출에 대해서만 연결과 큐를 선택하려면, `broadcast.OnQueue("exports").Send(...)`처럼 `broadcast.OnConnection("database")` 또는 `broadcast.OnQueue("exports")`로 시작하세요. 이벤트에 `BroadcastQueue` 메서드가 있으면 Laravel은 해당 메서드가 반환하는 연결과 큐를 사용합니다. 그렇지 않으면 Laravel은 `OnConnection`와 `OnQueue`를 호출했을 때는 이들을 사용하고, 호출하지 않았을 때는 `BROADCAST_QUEUE_CONNECTION`와 `BROADCAST_QUEUE`를 사용합니다.

<a name="publishing-at-once"></a>
<!-- ### Publishing at once -->
### Publishing at once

<!-- Some updates must reach the browser without waiting for a worker, such as the latest bid in a live auction. To publish an event without the queue, give it a `BroadcastNow` method that returns `true`: -->
실시간 경매의 최신 입찰가처럼 일부 업데이트는 워커를 기다리지 않고 브라우저에 전달되어야 합니다. 큐를 거치지 않고 이벤트를 발행하려면 `true`를 반환하는 `BroadcastNow` 메서드를 추가하세요:

```go
func (OrderShipped) BroadcastNow() bool {
	return true
}
```

<!-- The broadcast then publishes before `Event` or `Dispatch` returns, and those functions return Reverb's error, such as when the server is down. For a one-off broadcast, call `SendNow` instead of `Send`. The visitor waits while Laravel publishes, and a failed broadcast isn't tried again, so most applications should keep the queue. -->
그러면 `Event` 또는 `Dispatch`이 반환되기 전에 브로드캐스트가 발행되며, 서버가 다운된 경우와 같이 Reverb에서 오류가 발생하면 이 함수들이 해당 오류를 반환합니다. 일회성 브로드캐스트의 경우 `Send` 대신 `SendNow`를 호출하세요. Laravel이 발행하는 동안 방문자는 기다려야 하고, 실패한 브로드캐스트는 재시도되지 않으므로 대부분의 애플리케이션에서는 큐를 계속 사용하는 것이 좋습니다.

<a name="database-transactions"></a>
<!-- ### Database transactions -->
### Database transactions

<!-- Browsers shouldn't hear about an order that then rolls back. Inside a [transaction](database.md#transactions), dispatch the event with `event.Dispatch` and the transaction's context. The event's broadcast joins the queue once the outermost transaction commits, or publishes at the commit with `BroadcastNow`, and a rollback discards the broadcast: -->
나중에 롤백될 주문에 대한 정보가 브라우저에 전달되어서는 안 됩니다. [transaction](database.md#transactions) 내부에서는 `event.Dispatch`과 트랜잭션의 컨텍스트를 사용하여 이벤트를 디스패치하세요. 이벤트의 브로드캐스트는 가장 바깥쪽 트랜잭션이 커밋되면 큐에 추가되거나, `BroadcastNow`를 사용하면 커밋 시점에 발행되며, 롤백되면 폐기됩니다:

```go
err := db.Transaction(r, func(ctx context.Context) error {
	if _, err := db.Table("orders").Where("id", "=", 42).Update(ctx, db.Values{"status": "shipped"}); err != nil {
		return err
	}

	return event.Dispatch(broadcast.ToOthers(ctx), events.OrderShipped{OrderID: 42})
})
```

<!-- When a broadcast fails to queue or publish after the commit, the order stays shipped, and `Transaction` reports the error rather than returning it. To learn more about events that wait for a commit, check out the events guide's section on [database transactions](events.md#database-transactions). A one-off `Send` with the transaction's `ctx` waits for the commit too, as every queued job does. `SendNow` publishes at once, so to publish after the commit, call it from [`db.AfterCommit`](database.md#after-commit-work). -->
커밋 후 브로드캐스트를 큐에 추가하거나 발행하는 데 실패해도 주문은 배송된 상태로 유지되며, `Transaction`는 오류를 반환하는 대신 보고합니다. 커밋을 기다리는 이벤트에 대해 자세히 알아보려면 이벤트 가이드의 [database transactions](events.md#database-transactions) 섹션을 확인하세요. 트랜잭션의 `ctx`를 사용하는 일회성 `Send`도 큐에 추가되는 모든 작업과 마찬가지로 커밋을 기다립니다. `SendNow`는 즉시 발행하므로 커밋 후에 발행하려면 [`db.AfterCommit`](database.md#after-commit-work)에서 호출하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test code that broadcasts, you'll usually check what it broadcast without running Reverb. `broadcasttest.New` installs a fake connection in your test's application that records broadcasts instead of queueing or publishing them. Build the client, pass the client to `broadcasttest.New`, then assert on what the fake recorded. For example, this test ships an order and checks the broadcast's channel and payload: -->
브로드캐스트하는 코드를 테스트할 때는 대개 Reverb를 실행하지 않고 무엇을 브로드캐스트했는지 확인하게 됩니다. `broadcasttest.New`는 테스트의 애플리케이션에 가짜 연결을 설치하여 브로드캐스트를 큐에 추가하거나 발행하는 대신 기록합니다. 클라이언트를 생성하고 `broadcasttest.New`에 전달한 다음 가짜 연결이 기록한 내용을 검증하세요. 예를 들어 다음 테스트는 주문을 배송하고 브로드캐스트의 채널과 페이로드를 확인합니다:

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
`Payload`는 페이로드를 JSON으로 디코딩하므로 그 안의 숫자는 `float64`입니다. 기록된 각 `Broadcast`에는 어떤 방식으로 전달되었을지도 표시됩니다. 즉시 발행되는 브로드캐스트의 경우 `Queued`는 `false`이며, `QueueConnection`와 `Queue`는 작업이 전달되었을 대상의 이름을 나타내거나 기본값을 사용하는 경우 비어 있습니다. 트랜잭션 내부에서 디스패치한 이벤트나 전송한 브로드캐스트는 커밋 시점에 가짜 연결에 도달하며, 롤백되면 폐기됩니다. 가짜 연결에는 `AssertBroadcasted`, `AssertBroadcastedTimes`, `AssertNotBroadcasted`, `AssertNothingBroadcasted`도 있으며, `Broadcasted`은 특정 이벤트 타입의 브로드캐스트를 반환합니다. 일회성 브로드캐스트를 확인하려면 이벤트 이름으로 조회하세요:

```go
progress := broadcasts.Named("export.progress")
if len(progress) != 1 || progress[0].Payload()["percent"] != 75.0 {
	t.Errorf("the export's progress was broadcast as %v", progress)
}
```

<!-- The fake doesn't sign subscriptions, so Laravel still authorizes them with your configured connection's credentials. To test your channels, set a `reverb` connection with test credentials in the test's configuration, and post to `/broadcasting/auth`. For example, this test checks that a guest can't subscribe to an order's channel: -->
가짜 연결은 구독에 서명하지 않으므로 Laravel은 여전히 설정된 연결의 자격 증명을 사용하여 구독을 인가합니다. 채널을 테스트하려면 테스트 설정에서 테스트용 자격 증명으로 `reverb` 연결을 설정하고 `/broadcasting/auth`에 POST 요청을 보내세요. 예를 들어 다음 테스트는 게스트가 주문의 채널을 구독할 수 없는지 확인합니다:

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
[event fake](events.md#testing-events)는 리스너를 실행하거나 이벤트를 브로드캐스트하지 않고 이벤트를 기록하므로, 브로드캐스트를 테스트하려면 브로드캐스트 페이크만 사용하세요. 브로드캐스트 페이크 없이 [queue fake](queues.md#testing)을 사용하면 각 브로드캐스트의 작업을 기록하고 실행하지 않으므로, 큐를 가짜로 대체하는 테스트에는 브로드캐스트 페이크도 추가하세요.
