# Session

- [Introduction](#introduction)
    - [Configuration](#configuration)
    - [The database session table](#the-database-session-table)
    - [Redis sessions](#redis-sessions)
- [Interacting with the session](#interacting-with-the-session)
    - [Retrieving data](#retrieving-data)
    - [Storing data](#storing-data)
    - [Flash data](#flash-data)
    - [Deleting data](#deleting-data)
    - [Regenerating the session ID](#regenerating-the-session-id)
- [Concurrent requests](#concurrent-requests)
- [Session stores of your own](#session-stores-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

HTTP is stateless, so each request arrives knowing nothing about the requests before it. Sessions let your application remember a user from one request to the next: who is signed in, the theme they picked, or a status message to show after a redirect.

The `StartSession` middleware starts the session. The `web` [middleware group](middleware.md#middleware-groups) includes it, so every route in your web route file has a session. Routes in the `api` group are stateless and have none.

<a name="configuration"></a>
### Configuration

The `SESSION_DRIVER` environment variable sets where Laravel keeps session data:

- `cookie`, the default, keeps the session in an encrypted cookie, so it needs no storage.
- `file` keeps sessions in `storage/framework/sessions`.
- `database` keeps sessions in a [table](#the-database-session-table) in your database.
- `redis` keeps sessions in [Redis](#redis-sessions).
- `memory` keeps sessions in the server's memory and loses them when it restarts, so it's for tests.

Sessions expire after `SESSION_LIFETIME` minutes without a request, 120 by default. The `cookie` driver always encrypts the session. To encrypt the data that the other drivers store too, set `SESSION_ENCRYPT=true`:

```ini
SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_ENCRYPT=false
```

The session cookie's own settings come from these variables. The defaults are right for most applications:

| Variable | Sets | Default |
| --- | --- | --- |
| `SESSION_COOKIE` | The cookie's name | the app's name, as `my_app_session` |
| `SESSION_DOMAIN` | The cookie's `Domain` | none |
| `SESSION_SECURE_COOKIE` | Whether the cookie is sent only over HTTPS | when `APP_URL` is `https` |
| `SESSION_SAME_SITE` | The cookie's `SameSite` | `lax` |
| `SESSION_EXPIRE_ON_CLOSE` | Whether the session ends when the browser closes | `false` |

The `cookie` driver is fine while your sessions stay small. Browsers ignore cookies larger than 4 KB, and the limit includes the input and errors that a failed form flashes, so one long text field can fill the cookie. In debug mode and in tests, a session too large for its cookie fails the request. If you see this error, store less in the session, or switch to the `database` or `redis` driver.

<a name="the-database-session-table"></a>
### The database session table

The `database` driver needs a table to hold the sessions. Create it in a [migration](migrations.md):

```rust
// database/migrations/2026_01_01_000000_create_sessions_table.rs
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("sessions", |table| {
            table.string("id").primary();
            table.big_integer("user_id").nullable().index();
            table.string("ip_address").length(45).nullable();
            table.text("user_agent").nullable();
            table.medium_text("payload");
            table.big_integer("last_activity").index();
        })
        .await
}
```

If your users have UUIDs, create `user_id` with `table.uuid("user_id")` instead. Each row records the signed-in user's ID, IP address, and user agent as of the session's latest request, so you may use the table to show users the devices they're signed in on.

The driver uses your default [database connection](database.md#configuration) and a table named `sessions`. To use another connection or table, set `SESSION_CONNECTION` or `SESSION_TABLE`. You don't need to schedule a cleanup, because Laravel deletes expired rows on 2 requests in 100.

<a name="redis-sessions"></a>
### Redis sessions

The `redis` driver needs Laravel's `redis` Cargo feature. Then select it in your environment:

```ini
SESSION_DRIVER=redis
```

The driver uses your default [Redis connection](redis.md#configuration), or the one `SESSION_CONNECTION` names. Redis expires idle sessions itself. Sessions and the cache use different Redis databases by default, so clearing your cache doesn't sign anyone out.

<a name="interacting-with-the-session"></a>
## Interacting with the session

To use the session, take a `Session` argument in your handler. `Session` is in the [prelude](prelude.md):

```rust
use laravel::prelude::*;

pub async fn show(session: Session) -> String {
    let theme: Option<String> = session.get("theme");

    format!("You're using the {} theme", theme.as_deref().unwrap_or("light"))
}
```

Route middleware may take a `Session` argument too. On a route without a session, such as an `api` route, the request fails with a server error that says the session is missing. Where a request may have no session, call `request.session()` instead, which returns a `Result`.

Laravel saves the session after your handler returns, before it sends the response body. If you return a [streamed response](responses.md#streamed-responses), change the session before you return it.

<a name="retrieving-data"></a>
### Retrieving data

The `get` method returns an item as the type you ask for. It returns `None` when the session doesn't have the item, and also when the item holds another type, such as a number you read as a `String`. Keys may use "dot" notation to reach into nested data:

```rust
let theme: Option<String> = session.get("settings.theme");

let locale: String = session.get("settings.locale").unwrap_or_else(|| "en".to_owned());
```

To determine whether the session has an item, use `has`. It returns `false` when the item is `null`. To include `null` items, use `exists`:

```rust
if session.has("settings") {
    // ...
}
```

To retrieve an item and delete it in one call, use `pull`. To retrieve all of the session's data as a JSON map, use `all`:

```rust
let coupon: Option<String> = session.pull("coupon");
```

<a name="storing-data"></a>
### Storing data

To store an item in the session, use `put`. It accepts any value that implements `Serialize`, and a dotted key creates the nested data, so `get("settings")` returns both of these items:

```rust
session.put("settings.theme", "dark");
session.put("settings.locale", "fr");
```

<a name="flash-data"></a>
### Flash data

Sometimes you need an item only for the next request, such as a status message after a form submission. The `flash` method stores an item for the current request and the next one, then the session deletes it:

```rust
use laravel::prelude::*;

pub async fn store(session: Session) -> laravel::Result<Redirect> {
    // Create the post...

    session.flash("status", "Post published!");

    Ok(Redirect::to("/posts"))
}
```

The next page reads the message with `get`, like any other item. You may also flash data as part of the redirect, with [`with`](responses.md#redirecting-with-flashed-session-data):

```rust
Ok(Redirect::to("/posts").with("status", "Post published!"))
```

To keep all of the flash data for another request, use `reflash`. To keep only some of it, use `keep`. To flash data for the current request only, use `now`:

```rust
session.reflash();
session.keep(["status", "error"]);

session.now("status", "Post published!");
```

<a name="deleting-data"></a>
### Deleting data

The `forget` method removes an item from the session. To remove all of the session's data, use `flush`. It keeps the [CSRF token](csrf.md), so the user's open forms still submit:

```rust
session.forget("coupon");

session.flush();
```

<a name="regenerating-the-session-id"></a>
### Regenerating the session ID

Give the session a new ID when a user logs in, so that an attacker who planted a session ID in the user's browser can't use it. [Authentication](authentication.md) does this for you when users log in. If you write your own login, call `regenerate`. The session keeps its data under the new ID:

```rust
session.regenerate()?;
```

When a user logs out, `invalidate` removes the session's data and gives it a new ID. Authentication's `logout` calls it for you:

```rust
session.invalidate()?;
```

Both methods also give the session a new CSRF token. With a server-side driver, such as `database`, the old ID stops working. The `cookie` driver keeps no data on the server, so a copy of an old session cookie keeps working until it expires. Use a server-side driver when logging out must end the session everywhere.

<a name="concurrent-requests"></a>
## Concurrent requests

Each request reads the session when it starts and saves the whole session when it finishes. When two requests for the same session overlap, such as a page's parallel API calls, the request that finishes last overwrites the other's changes. Keep data that overlapping requests change, such as a shopping cart, in your database instead of the session.

<a name="session-stores-of-your-own"></a>
## Session stores of your own

To keep sessions somewhere the built-in drivers don't cover, such as Memcached, implement the `SessionStore` trait:

```rust
use std::time::Duration;

use laravel::session::{Identity, SessionStore, Write};

pub struct MemcachedStore {
    // Your Memcached client...
}

impl SessionStore for MemcachedStore {
    async fn read(&self, id: &str, lifetime: Duration) -> laravel::Result<Option<String>> {
        // Return the payload stored under the ID...
        todo!()
    }

    async fn write(
        &self,
        id: &str,
        payload: String,
        lifetime: Duration,
        identity: &Identity,
        write: Write,
    ) -> laravel::Result<()> {
        // Store the payload under the ID, and expire it after the lifetime...
        todo!()
    }

    async fn destroy(&self, id: &str) -> laravel::Result<()> {
        // Delete the payload stored under the ID...
        todo!()
    }
}
```

Laravel serializes and encrypts the session for you, so your store saves each payload and returns it unchanged:

- `read` returns the payload stored under the ID. It returns `None` when there's none, or when the session has been idle longer than `lifetime`.
- `write` stores the payload. When `write` is `Write::Existing`, store it only if the session is still stored, so a session that a logout destroyed while the request ran stays destroyed. `identity` holds the user's ID, IP address, and user agent, for stores that keep them.
- `destroy` deletes a session, such as after its ID is regenerated.

Two more methods are optional. Implement `collect_garbage` to delete expired sessions when your storage doesn't expire them itself. Implement `destroy_others` to delete a user's other sessions when they change their password, if your store can find sessions by user.

Then register the store as a driver in `src/app.rs`, and select it with `SESSION_DRIVER=memcached`:

```rust
Application::configure()
    .with_services(|app| {
        app.sessions().extend("memcached", |_app| async { Ok(MemcachedStore {}) });
    })
```

The factory receives the [container](container.md), so it may resolve services, such as a client you registered as a singleton. A package registers its driver the same way, in its [service provider's](providers.md) `register` method.

<a name="testing"></a>
## Testing

Tests use the `memory` driver. To start a request with session data, use `with_session`. To check what the request left in the session, including flash data, use `assert_session_has` and `assert_session_missing`:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn placing_an_order_uses_the_coupon(app: Application) {
    app.post("/orders")
        .with_session(json!({ "coupon": "WELCOME10" }))
        .await
        .assert_session_has("status", "Order placed!")
        .assert_session_missing("coupon");
}
```

[Testing](testing.md#cookies-and-sessions) shows how to carry a session from one request to the next.
