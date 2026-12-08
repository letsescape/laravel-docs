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
## Introduction

While a user looks at a page, the data behind it may change: their order ships, a deploy finishes, or a teammate joins the room. Instead of having the page poll your server for changes, your application may broadcast its [events](events.md) to the browser over a WebSocket connection.

Say a user keeps their order's page open while the warehouse packs it. When the order ships, your application dispatches an `OrderShipped` event, and its listeners email the tracking number. With broadcasting, the same event also reaches the user's browser, which shows the tracking number without a refresh.

Laravel publishes events to a [Reverb](https://reverb.laravel.com) server, which holds the browsers' WebSocket connections. Each event goes to one or more named channels, and each page subscribes to the channels it needs with Laravel Echo, or with Inertia's [live props](inertia.md#live-props). Anyone may subscribe to a public channel. Your application decides who may subscribe to a private channel, and to a presence channel, which also tells each subscriber who else is subscribed.

<a name="configuration"></a>
## Configuration

`BROADCAST_CONNECTION` selects how Laravel publishes:

| Connection | Publishes |
| --- | --- |
| `reverb` | To a Reverb server |
| `log` | Nowhere. It writes each broadcast's event name, channels, and payload to the log. The skeleton uses it for local development. |
| `discard` | Nowhere, and logs nothing. A missing or empty `BROADCAST_CONNECTION` selects it. |

To publish to Reverb, you need a running Reverb server. [Reverb's documentation](https://laravel.com/docs/reverb) describes how to run one. Then set the same application credentials that your Reverb server uses:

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

Laravel delivers broadcasts through your [queue](queues.md), so run a [queue worker](queues.md#running-the-worker) whenever you expect broadcasts to reach the browser, in development too. Until a worker runs, broadcasts wait in the queue. `BROADCAST_QUEUE_CONNECTION` and `BROADCAST_QUEUE` choose the queue connection and the queue for broadcasts. They default to your default queue connection and its default queue. To publish without the queue, see [Queues and transactions](#delivery-and-transactions).

<a name="broadcasting-events"></a>
## Broadcasting events

Any [event](events.md#defining-events) may broadcast. Name its channels in its `#[event(broadcast(..))]` attribute. This `OrderShipped` event broadcasts on a private channel for its order:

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

Then dispatch the event as you would any other, such as from the handler that ships the order:

```rust
OrderShipped {
    order_id: 42,
    tracking_number: "TRACK-123".into(),
    internal_note: "Packed by warehouse B".into(),
}
.dispatch()
.await?;
```

This publishes an `OrderShipped` event to the `private-orders.42` channel, with `order_id` and `tracking_number` in its payload. The event's [listeners](events.md#defining-listeners) still run.

<a name="channels"></a>
### Channels

Use `public`, `private`, or `presence` to choose each channel's type, and repeat them to publish to several channels. Each `{field}` placeholder takes the value of that field of the event, even a private one. A [model](models.md) field gives its route key, so a [channel callback](#authorizing-subscriptions) can bind the model again:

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

Use private channels for anything about one user or one order, because anyone may subscribe to a public channel.

The event's name defaults to the struct's name, such as `OrderShipped`, and `name` replaces it. To listen for a name that contains dots, Echo needs a leading dot, as in `'.order.shipped'`. [Listening for events](#listening-for-events) explains why.

<a name="the-payload"></a>
### The payload

The payload holds the event's `pub` fields, and leaves out private and `pub(crate)` fields, so `internal_note` above never reaches the browser. Each `pub` field must implement `Serialize`. To leave out a `pub` field, or to rename one, mark it:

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

Every subscriber receives the same payload, so broadcast only what every subscriber may see.

<a name="custom-broadcasts"></a>
### Custom broadcasts

When the attribute isn't enough, such as for a payload with its own shape, or for an update that only some dispatches should broadcast, write `#[event(broadcast)]` and implement `Broadcast` yourself. `broadcast_on` returns the channels, and you may also implement `broadcast_with` for the payload, `broadcast_as` for the name, and `broadcast_when` to skip some dispatches:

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

`broadcast_with` returns a JSON object. When `broadcast_when` returns `false`, Laravel skips only the broadcast, and the event's listeners still run. To send new values for Inertia's live props, implement `broadcast_props`, as [Inertia](inertia.md#broadcast-new-values) describes.

<a name="authorizing-subscriptions"></a>
## Authorizing subscriptions

Before a browser subscribes to a private or presence channel, Echo asks your application whether the current user may subscribe. The skeleton registers its channels in `src/routes/channels.rs`, and `src/app.rs` passes them to `routing.channels`, which answers Echo's requests at `POST /broadcasting/auth`. Each channel takes a pattern and a callback, which may take the same arguments as a [handler](handlers.md), such as `Auth`, `Params`, and models.

Say your application has an `Order` [model](models.md), and each user belongs to a team through a `team_id` column. These channels let a user subscribe to their own orders, and to their team's presence channel:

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

A private channel's callback returns `true` to let the user subscribe. A presence channel's callback returns the `Member` that the channel's other subscribers see, or `None` to refuse. Return only the member information every subscriber may see.

Patterns leave out the `private-` or `presence-` prefix, and each `{parameter}` matches one dot-separated part of the channel name. A browser can't subscribe to a private or presence channel that you didn't register.

A callback binds a model as a handler does, from the [route parameter](models.md#route-model-binding) named after it, so `order: Order` reads `{order}`. As in a nested route, `teams.{team}.orders.{order}` binds the order only when it belongs to the team. When no row matches, or the parameter doesn't parse, Laravel refuses the subscription with a `403` and doesn't call your callback.

> [!WARNING]
> Registering a channel doesn't log anyone in. A callback that returns `true` without checking the user lets guests subscribe too.

The skeleton registers an `example-channel` that returns `true`. Replace it with your application's channels.

<a name="receiving-broadcasts"></a>
## Receiving broadcasts

In the browser, [Laravel Echo](https://github.com/laravel/echo) subscribes to channels and listens for events. Echo provides hooks for React, which the skeleton uses.

If a page only needs to reload or update its Inertia props when an event arrives, use [live props](inertia.md#live-props) instead of listening yourself.

<a name="installing-echo"></a>
### Installing Echo

Reverb speaks the Pusher protocol, so install Echo's React package along with `laravel-echo` and `pusher-js`:

```shell
npm install @laravel/echo-react laravel-echo pusher-js
```

Echo reads the Reverb server's address from Vite's environment. The skeleton's `.env` passes the server's values to Vite with these lines. The browser gets the application key, never the secret:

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

By default, Echo prefixes every event name with an `App.Events` namespace, which Laravel's events don't have. `namespace: false` turns the prefix off, so you listen for an event by the name it broadcasts with, such as `'OrderShipped'`.

Finally, rebuild your assets with `npm run build`, or run `npm run dev` while you develop.

<a name="listening-for-events"></a>
### Listening for events

Call `useEcho` in a component with the channel name, the event name, and a callback. Echo sends the authorization request for the private channel, and leaves the channel when the component unmounts:

```js
import { useEcho } from '@laravel/echo-react';

export function OrderStatus({ order }) {
    useEcho(`orders.${order.id}`, 'OrderShipped', (event) => {
        console.log(event.tracking_number);
    });

    // ...
}
```

The callback receives the event's payload. You may listen for several events on the same channel by passing an array of names:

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

`useEcho` also returns functions that stop and restart listening, or leave the channel early:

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

`useEcho` subscribes to private channels. To subscribe to a public channel, use `useEchoPublic`:

```js
import { useEchoPublic } from '@laravel/echo-react';

useEchoPublic('deploys', 'DeployFinished', (event) => {
    console.log(event.environment);
});
```

A presence channel also tells each subscriber who else is subscribed. Subscribe with `useEchoPresence`, then pass callbacks to the channel's `here`, `joining`, and `leaving` methods. `here` receives the members already on the channel, and `joining` and `leaving` receive one member each. A member is the information your channel's callback returned in its `Member`:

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

<a name="dispatch-options"></a>
## Dispatch options

The browser whose request caused an event usually doesn't need to hear about it, because it already shows the change. To leave that browser out, dispatch the event with `broadcast::event` and `to_others`:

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

`to_others` reads the socket ID in the request's `X-Socket-ID` header, and leaves out only that browser tab, not the user's other tabs. Inertia's client sends the header once you pass Echo to its `live` option, as [live props](inertia.md#live-props) shows, and Echo adds it to Axios requests. When your own code sends a request with `fetch`, add the header yourself, with the ID from Echo's `useSocketId` hook. Outside a request, such as in a job, name the socket with `except_socket("123.456")`.

`broadcast::event` runs the same dispatch as `dispatch`, listeners included, with these options:

| Method | Does |
| --- | --- |
| `to_others()` | Leaves out the browser that sent the current request |
| `except_socket(id)` | Leaves out this socket |
| `via(name)` | Publishes through this broadcast connection |
| `on_connection(name)`, `on_queue(name)` | Delivers through this queue connection, or on this queue |

<a name="one-off-broadcasts"></a>
## One-off broadcasts

Some messages don't need an event type of their own, such as the progress of a long export. To publish one, name the channel, then send an event name and a payload. Say a job exports a report, and knows its `export_id`:

```rust
use laravel::broadcast;

broadcast::private(format!("exports.{export_id}"))
    .send("export.progress", json!({ "percent": 75 }))
    .await?;
```

`broadcast::public`, `broadcast::private`, and `broadcast::presence` take the channel name without its prefix. `send` delivers through the queue, as events do, and `send_now` publishes at once. Both take the options in [Dispatch options](#dispatch-options). Echo listens for this message as `'.export.progress'`, with a leading dot because the name contains dots.

A one-off broadcast doesn't dispatch an event, so no listener runs.

<a name="delivery-and-transactions"></a>
## Queues and transactions

Dispatching a broadcast event prepares its channels and payload, then queues a job that publishes them. If Reverb is down, the job retries. If Reverb refuses the broadcast, such as for a wrong `REVERB_APP_SECRET`, the job fails at once, and its error gives Reverb's reason. Inside a [database transaction](events.md#database-transactions), the event waits for the commit, and a rollback discards it, so browsers never hear about data that rolled back.

To publish without the queue, add `immediately` to `broadcast`. Dispatch then publishes right away and returns Reverb's error if it fails. Inside a transaction, it publishes at the commit instead, and `db::transaction` returns a failure as an `AfterCommitError`:

```rust
#[derive(Event)]
#[event(broadcast(public = "orders", immediately))]
pub struct OrderShipped {
    pub order_id: i64,
}
```

Most applications should keep the queue, so a Reverb outage doesn't fail the request. Use `immediately` when the update must reach browsers without waiting for a worker.

<a name="testing"></a>
## Testing

`broadcast::fake()` records broadcasts instead of publishing them. The event's listeners still run:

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

The fake also provides `assert_broadcasted`, `assert_broadcasted_times`, `assert_not_broadcasted`, and `assert_nothing_broadcasted`. To check a one-off broadcast, read it by its event name:

```rust
let records = broadcasts.broadcast_named("export.progress");

assert_eq!(records[0].channels, ["private-exports.42"]);
assert_eq!(records[0].payload, json!({ "percent": 75 }));
```

An [event fake](events.md#testing-events) records the event without broadcasting it, so use the broadcast fake on its own to test broadcasts.
