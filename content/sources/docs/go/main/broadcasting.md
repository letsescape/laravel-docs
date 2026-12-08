# Broadcasting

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
## Introduction

While a user looks at a page, the data behind it may change: their order ships, a deploy finishes, or a teammate joins the room. Instead of having the page poll your server for changes, your application may broadcast an event to the browser over a WebSocket connection.

Say a user keeps their order's page open while the warehouse packs it. When the order ships, your handler broadcasts an `OrderShipped` event, and the page shows the tracking number without a refresh.

Laravel publishes events to a [Reverb](https://reverb.laravel.com) server, which holds the browsers' WebSocket connections. Each event goes to one or more named channels, and each page subscribes to the channels it needs with Laravel Echo or Inertia's [live props](#inertia-live-props). Anyone may subscribe to a public channel. Your application decides who may subscribe to a private channel, and to a presence channel, which also tells each subscriber who else is subscribed.

<a name="configuration"></a>
## Configuration

`BROADCAST_CONNECTION` in your `.env` file chooses how Laravel publishes broadcasts. New applications start with `log`, so you can see what your application would broadcast before you run a Reverb server:

| Connection | Publishes |
| --- | --- |
| `reverb` | To a Reverb server. |
| `log` | Nowhere. The connection writes each broadcast's event name, channels, and payload to the log. |
| `discard` | Nowhere, and logs nothing. Laravel uses `discard` when `BROADCAST_CONNECTION` is missing. |

The `log` and `discard` connections have no server to sign a subscription for, so `/broadcasting/auth` answers every private and presence channel with a `403`, even one your callback allows. To try private channels in the browser, run Reverb locally and switch to the `reverb` connection.

To publish to Reverb, you need a running Reverb server. [Reverb's documentation](https://laravel.com/docs/reverb) describes how to run one, or you may use managed WebSockets on [Laravel Cloud](https://laravel.com/cloud). Then set the same application credentials that your Reverb server uses:

```ini
BROADCAST_CONNECTION=reverb
REVERB_APP_ID=my-app
REVERB_APP_KEY=my-key
REVERB_APP_SECRET=my-secret
REVERB_HOST=localhost
REVERB_PORT=8080
REVERB_SCHEME=http
```

Keep `REVERB_APP_SECRET` on the server. The browser needs only the application key.

Reverb speaks the Pusher protocol, so the `reverb` driver also publishes to [Pusher Channels](https://pusher.com/channels) or any other server that speaks it. To publish to Pusher, add a connection to `cfg.Broadcasting.Connections` in your options' [`configure` function](configuration.md#changing-laravels-configuration), with the credentials from your Pusher dashboard and your cluster's API host:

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

Then select it with `BROADCAST_CONNECTION=pusher`. To publish only some events through a second connection, name it in an [event's `BroadcastVia`](#names-conditions-and-connections) instead.

Laravel delivers broadcasts through your [queue](queues.md), so a Reverb outage doesn't fail the request that broadcasts. With a database, the queue keeps broadcasts in its `jobs` table, so run a [queue worker](queues.md#running-the-worker) whenever you expect broadcasts to reach the browser, in development too. Without a database, the `sync` queue connection publishes each broadcast before the call returns. To keep broadcasts apart from your other jobs, such as on a queue of their own, set these variables:

| Variable | Sets | Default |
| --- | --- | --- |
| `BROADCAST_QUEUE_CONNECTION` | The [queue connection](queues.md#connections-and-queues) for broadcasts | `QUEUE_CONNECTION` |
| `BROADCAST_QUEUE` | The queue for broadcasts | The queue connection's default queue |

If a broadcast must reach browsers without waiting for a worker, you may [publish it at once](#publishing-at-once) instead.

<a name="broadcasting-events"></a>
## Broadcasting events

Any struct may broadcast. Give the struct a `BroadcastOn` method that returns its channels, and the struct is a `broadcast.Event`. For example, this `OrderShipped` event, in your application's `events` package, broadcasts on a private channel for its order:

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

Then broadcast the event through your application's broadcaster, which `broadcast.From` returns. For example, the handler that ships the order may broadcast `OrderShipped`:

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

The handler queues a broadcast of the `OrderShipped` event to the `private-orders.42` channel, with `order_id` and `tracking_number` in its payload. A [command](console.md) or a job reaches the same broadcaster by passing its `ctx` in place of `r`.

<a name="channels"></a>
### Channels

`broadcast.Public`, `broadcast.Private`, and `broadcast.Presence` choose each channel's type, and take the channel's name without the `private-` or `presence-` prefix. Sometimes an event matters to more than one audience, such as the order's owner and a public shipping board. Return several channels to publish to each of them:

```go
func (e OrderShipped) BroadcastOn() []broadcast.Channel {
	return []broadcast.Channel{
		broadcast.Private(fmt.Sprintf("orders.%d", e.OrderID)),
		broadcast.Public("shipping"),
	}
}
```

Use private channels for anything about one user or one order, because anyone may subscribe to a public channel. Separate the parts of a channel's name with dots, as in `orders.42`, since a name may hold only letters, digits, and `_ - = @ , . ;`. Returning no channels skips the broadcast.

<a name="the-payload"></a>
### The payload

The payload is the event's JSON encoding, so the event's `json` tags decide what the browser receives. A tag renames a field, `json:"-"` leaves a field out, and unexported fields never reach the browser. In the `OrderShipped` event above, `InternalNote` stays on the server.

Every subscriber receives the same payload, so broadcast only what every subscriber may see. When the payload needs a shape of its own, such as shorter names for the browser, give the event a `BroadcastWith` method, which returns any value that encodes as a JSON object:

```go
func (e OrderShipped) BroadcastWith() any {
	return map[string]any{"id": e.OrderID, "tracking": e.TrackingNumber}
}
```

<a name="names-conditions-and-connections"></a>
### Names, conditions, and connections

You may also rename the event for subscribers, skip some broadcasts, or publish through another connection. An event may have three more methods for these, and each method is optional:

| Method | What the method does |
| --- | --- |
| `BroadcastAs() string` | Names the event for subscribers. It defaults to the type's name, such as `OrderShipped`. |
| `BroadcastWhen() bool` | Returning `false` skips this broadcast, such as for an update that only some changes should announce. |
| `BroadcastVia() string` | Publishes through another connection in `cfg.Broadcasting.Connections`. |

To listen for a name that contains dots, such as `order.shipped`, Echo needs a leading dot, as in `'.order.shipped'`. To learn why, check out the warning in [Listening for events](#listening-for-events). Two more methods, `BroadcastQueue` and `BroadcastNow`, choose how the broadcast travels, as [When broadcasts publish](#when-broadcasts-publish) describes.

<a name="dispatching-broadcast-events"></a>
### Dispatching broadcast events

A broadcast event is also an ordinary [event](events.md), so you may dispatch the event with `event.Dispatch` instead, and its listeners run as well. For example, when the order ships, one `OrderShipped` event may email the tracking number and reach the browser:

```go
err := event.Dispatch(r, events.OrderShipped{OrderID: 42, TrackingNumber: "TRACK-123"})
```

A broadcast that fails doesn't stop the listeners, so a Reverb outage doesn't cost the customer their tracking email. `Dispatch` still returns the broadcast's error, joined with any listener's.

<a name="authorizing-subscriptions"></a>
## Authorizing subscriptions

Before a browser subscribes to a private or presence channel, Echo asks your application whether the current user may subscribe. New applications register their channels in `routes/channels.go`, and `bootstrap/app.go` names that function in `Routes.Channels`:

```go
Routes: laravel.Routes{
	Web:      routes.Web,
	API:      routes.API,
	Channels: routes.Channels,
	Health:   "/up",
},
```

Laravel then answers Echo's requests at `POST /broadcasting/auth`. The route runs within the web middleware, so the request has the user's session. Each channel takes a pattern and a callback. For example, say your application has an `Order` [model](models.md) with a `UserID`. This channel lets each user subscribe to their own orders:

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

A private channel's callback returns `true` to let the user subscribe. Patterns leave out the `private-` or `presence-` prefix, and each `{parameter}` matches one dot-separated part of the channel's name. The callback reads the parameter with `r.PathValue`, as a handler reads a route parameter. An error that would respond with a `404`, such as a missing order, refuses the subscription with a `403`. Any other error fails the request as it would fail a handler.

The browser learns only that it was refused, so your log says why. When no pattern matches the channel's name, or the broadcast connection can't sign subscriptions, Laravel logs a warning that names the channel. When a callback refuses the user, Laravel logs the refusal at the `info` level.

A browser can't subscribe to a private or presence channel that no pattern matches. A [package](packages.md) authorizes its own channels from its `Register` method with `app.Channels`, which takes a function like `routes.Channels`.

> [!WARNING]
> Registering a channel doesn't sign anyone in. A callback that returns `true` without checking the user lets guests subscribe too.

New applications start with an `example-channel` that returns `true`. Replace `example-channel` with your application's channels.

<a name="presence-channels"></a>
### Presence channels

Some pages show who else is looking at them, such as a chat room or a document that lists who's viewing it. A presence channel tells each subscriber who else is subscribed. Its callback returns the `broadcast.Member` that the channel's other subscribers see, or `nil` to refuse the user. For example, if each user belongs to a team through a `TeamID` field, this channel lets the team's members see each other:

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

Return only the member information every subscriber may see. Take it from the signed-in user, never from the request's input.

If some channels publish through another connection, such as Pusher, their subscriptions need that connection's credentials. To sign a set of channels with another connection's credentials, call `channel.Via("pusher")` in `Channels`.

<a name="receiving-broadcasts"></a>
## Receiving broadcasts

In the browser, [Laravel Echo](https://github.com/laravel/echo) subscribes to channels and listens for events. New applications use React, and Echo provides React hooks for each of these tasks.

<a name="installing-echo"></a>
### Installing Echo

Reverb speaks the Pusher protocol, so install Echo's React package along with `laravel-echo` and `pusher-js`:

```shell
npm install @laravel/echo-react laravel-echo pusher-js
```

Echo reads the Reverb server's address from Vite's environment. Your application's `.env.example` passes the server's values to Vite with these lines, and the browser gets the application key, never the secret:

```ini
VITE_REVERB_APP_KEY="${REVERB_APP_KEY}"
VITE_REVERB_HOST="${REVERB_HOST}"
VITE_REVERB_PORT="${REVERB_PORT}"
VITE_REVERB_SCHEME="${REVERB_SCHEME}"
```

Then configure Echo once, at the top of `resources/js/app.tsx`:

```js
import { configureEcho } from '@laravel/echo-react';

configureEcho({
    broadcaster: 'reverb',
    namespace: false,
});
```

By default, Echo puts an `App.Events` namespace in front of every event name, which Laravel's events don't have. `namespace: false` turns the namespace off, so you listen for an event by the name it broadcasts with, such as `'OrderShipped'`.

Finally, rebuild your assets with `npm run build`, or run `npm run dev` while you develop.

<a name="listening-for-events"></a>
### Listening for events

Call `useEcho` in a component with the channel's name, the event's name, and a callback. Echo sends the authorization request for the private channel, and leaves the channel when the component unmounts:

```js
import { useEcho } from '@laravel/echo-react';

export function OrderStatus({ order }) {
    useEcho(`orders.${order.id}`, 'OrderShipped', (event) => {
        console.log(event.tracking_number);
    });

    // ...
}
```

The callback receives the event's payload. Sometimes a page cares about several events on one channel, such as an order that ships or is cancelled. You may listen for several events on the same channel by passing an array of names:

```js
useEcho(`orders.${order.id}`, ['OrderShipped', 'OrderCancelled'], (event) => {
    console.log(event.order_id);
});
```

In TypeScript, you may describe the payload so the callback is typed:

```ts
type OrderShippedPayload = {
    order_id: number;
    tracking_number: string;
};

useEcho<OrderShippedPayload>(`orders.${order.id}`, 'OrderShipped', (event) => {
    console.log(event.tracking_number);
});
```

Sometimes a component should stop listening before it unmounts, such as once an order is delivered. `useEcho` also returns functions that stop and restart listening, or leave the channel early:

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

> [!WARNING]
> With `namespace: false`, Echo turns each dot in a name into a backslash. Put a dot before a name that contains dots, as in `'.order.shipped'` or `'.export.progress'`. The leading dot tells Echo to use the rest of the name as it is.

<a name="public-and-presence-channels"></a>
### Public and presence channels

`useEcho` subscribes to private channels. To subscribe to a public channel, such as a feed of finished deploys that anyone may watch, use `useEchoPublic`:

```js
import { useEchoPublic } from '@laravel/echo-react';

useEchoPublic('deploys', 'DeployFinished', (event) => {
    console.log(event.environment);
});
```

Subscribe to a presence channel with `useEchoPresence`, then pass callbacks to the channel's `here`, `joining`, and `leaving` methods. `here` receives the members already on the channel, and `joining` and `leaving` receive one member each. Each member is the `Info` that your channel's callback returned. For example, this component lists the team members who are online:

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
### Client events

Sometimes a browser needs to tell other browsers something that your application doesn't need to hear, such as "this user is typing". Send it straight through Reverb with the channel's `whisper` method, and listen for it with `listenForWhisper`. Client events work on private and presence channels:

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
### Connection status

To show whether the browser is connected, read the connection's status with `useConnectionStatus`. The status is `connected`, `connecting`, `reconnecting`, `disconnected`, or `failed`:

```js
import { useConnectionStatus } from '@laravel/echo-react';

export function ConnectionIndicator() {
    const status = useConnectionStatus();

    return <div>Connection: {status}</div>;
}
```

<a name="only-to-others"></a>
## Only to others

The browser whose request caused a broadcast usually doesn't need to hear about the broadcast, because that browser already shows the change. For example, the warehouse worker who clicked the ship button already sees the order as shipped. To leave that browser out, broadcast with the context that `broadcast.ToOthers` returns:

```go
import "github.com/laravel/go-framework/broadcast"

err := broadcast.From(r).Event(broadcast.ToOthers(r), events.OrderShipped{OrderID: 42})
```

`ToOthers` leaves out only the browser tab named in the request's `X-Socket-ID` header, not the user's other tabs. Without the header, nobody is left out.

Echo adds the header to the requests of a global Axios instance, and Inertia adds it to its own requests once you pass its `echo()` transport for [live props](#inertia-live-props). Otherwise, add it yourself, with the ID from Echo's `useSocketId` hook:

```js
import { router } from '@inertiajs/react';
import { useSocketId } from '@laravel/echo-react';

export function ShipButton({ order }) {
    const socketId = useSocketId();

    const ship = () => router.post(`/orders/${order.id}/ship`, {}, { headers: { 'X-Socket-ID': socketId } });

    return <button onClick={ship}>Ship</button>;
}
```

Outside a request, such as in a command, name the socket to leave out with `broadcast.ExceptSocket(ctx, "123.456")`.

<a name="one-off-broadcasts"></a>
## One-off broadcasts

Some messages don't need an event type of their own, such as the progress of a long export. To publish such a message, pass the channel, the event name, and the payload to `broadcast.Send`:

```go
err := broadcast.Send(r, broadcast.Private("exports.42"), "export.progress", map[string]any{"percent": 75})
```

The payload must encode as a JSON object. Echo listens for this message as `'.export.progress'`, with a leading dot because the name contains dots. `Send` goes through the queue, as events do, and `SendNow` publishes at once. Both functions leave out a browser when you pass them the context that `ToOthers` or `ExceptSocket` returns. To publish through another connection, start with `broadcast.Via`, as in `broadcast.Via("pusher").Send(...)`.

<a name="inertia-live-props"></a>
## Inertia live props

A page built with [Inertia](inertia.md) may reload a prop whenever it receives a broadcast event, with no Echo code of your own. To learn how a page subscribes, check out the Inertia guide's section on [live props](inertia.md#live-props).

Each reload is a request to your application. To spare each page that request, give the event a `BroadcastProps` method that returns the props' new values, keyed by each prop's path. For example, this `OrderUpdated` event carries its order's new status:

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

The props must encode as a JSON object. They travel beside the event's payload, so every subscriber receives the props, and you should return only what every subscriber may see.

<a name="when-broadcasts-publish"></a>
## When broadcasts publish

`Event`, `Send`, and `Dispatch` prepare the broadcast's channels, name, and payload, then queue a job that publishes the broadcast. If Reverb is down, the job tries again, up to three times, one second and then five seconds apart.

Some broadcasts belong on a queue of their own, such as a busy feed that shouldn't hold up your other jobs. An event may choose its own queue connection and queue with a `BroadcastQueue` method. An empty string keeps the default, so this event changes only the queue:

```go
func (OrderShipped) BroadcastQueue() (connection, queue string) {
	return "", "broadcasts"
}
```

To choose them for one call instead, such as for a one-off broadcast, start it with `broadcast.OnConnection("database")` or `broadcast.OnQueue("exports")`, as in `broadcast.OnQueue("exports").Send(...)`. When an event has a `BroadcastQueue` method, Laravel uses the connection and queue that the method returns. Otherwise, Laravel uses `OnConnection` and `OnQueue` when you call them, and `BROADCAST_QUEUE_CONNECTION` and `BROADCAST_QUEUE` when you don't.

<a name="publishing-at-once"></a>
### Publishing at once

Some updates must reach the browser without waiting for a worker, such as the latest bid in a live auction. To publish an event without the queue, give it a `BroadcastNow` method that returns `true`:

```go
func (OrderShipped) BroadcastNow() bool {
	return true
}
```

The broadcast then publishes before `Event` or `Dispatch` returns, and those functions return Reverb's error, such as when the server is down. For a one-off broadcast, call `SendNow` instead of `Send`. The visitor waits while Laravel publishes, and a failed broadcast isn't tried again, so most applications should keep the queue.

<a name="database-transactions"></a>
### Database transactions

Browsers shouldn't hear about an order that then rolls back. Inside a [transaction](database.md#transactions), dispatch the event with `event.Dispatch` and the transaction's context. The event's broadcast joins the queue once the outermost transaction commits, or publishes at the commit with `BroadcastNow`, and a rollback discards the broadcast:

```go
err := db.Transaction(r, func(ctx context.Context) error {
	if _, err := db.Table("orders").Where("id", "=", 42).Update(ctx, db.Values{"status": "shipped"}); err != nil {
		return err
	}

	return event.Dispatch(broadcast.ToOthers(ctx), events.OrderShipped{OrderID: 42})
})
```

When a broadcast fails to queue or publish after the commit, the order stays shipped, and `Transaction` reports the error rather than returning it. To learn more about events that wait for a commit, check out the events guide's section on [database transactions](events.md#database-transactions). A one-off `Send` with the transaction's `ctx` waits for the commit too, as every queued job does. `SendNow` publishes at once, so to publish after the commit, call it from [`db.AfterCommit`](database.md#after-commit-work).

<a name="testing"></a>
## Testing

When you test code that broadcasts, you'll usually check what it broadcast without running Reverb. `broadcasttest.New` installs a fake connection in your test's application that records broadcasts instead of queueing or publishing them. Build the client, pass the client to `broadcasttest.New`, then assert on what the fake recorded. For example, this test ships an order and checks the broadcast's channel and payload:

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

`Payload` decodes the payload as JSON, so a number in it is a `float64`. Each recorded `Broadcast` also says how it would have traveled: `Queued` is `false` for a broadcast that publishes at once, and `QueueConnection` and `Queue` name where its job would have gone, or are empty for the defaults. An event that you dispatch, or a broadcast that you send, inside a transaction reaches the fake at the commit, and a rollback drops it. The fake also has `AssertBroadcasted`, `AssertBroadcastedTimes`, `AssertNotBroadcasted`, and `AssertNothingBroadcasted`, and `Broadcasted` returns an event type's broadcasts. To check a one-off broadcast, read it by its event name:

```go
progress := broadcasts.Named("export.progress")
if len(progress) != 1 || progress[0].Payload()["percent"] != 75.0 {
	t.Errorf("the export's progress was broadcast as %v", progress)
}
```

The fake doesn't sign subscriptions, so Laravel still authorizes them with your configured connection's credentials. To test your channels, set a `reverb` connection with test credentials in the test's configuration, and post to `/broadcasting/auth`. For example, this test checks that a guest can't subscribe to an order's channel:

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

An [event fake](events.md#testing-events) records an event without running its listeners or broadcasting it, so use the broadcast fake on its own to test broadcasts. A [queue fake](queues.md#testing) without the broadcast fake records each broadcast's job and doesn't run it, so give a test that fakes the queue a broadcast fake too.
