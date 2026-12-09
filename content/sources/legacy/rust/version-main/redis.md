# Redis

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Clusters](#clusters)
- [Running commands](#running-commands)
    - [Choosing a connection](#choosing-a-connection)
    - [Other commands and return types](#other-commands-and-return-types)
- [Pipelines and transactions](#pipelines-and-transactions)
    - [Lua scripts](#lua-scripts)
- [Pub / Sub](#pubsub)
- [Blocking commands](#blocking-commands)
- [Lost connections](#lost-connections)
- [Adding connections at runtime](#adding-connections-at-runtime)

<a name="introduction"></a>
## Introduction

Once your application runs on more than one server, a value that every request reads and writes, such as a post's view count, has to live somewhere every server can reach. [Redis](https://redis.io) is an in-memory key-value store. Its keys hold strings, hashes, lists, sets, and sorted sets, so it's a good fit for counters, leaderboards, and locks. Laravel gives you named Redis connections, configured like [database connections](database.md), on top of the [`redis`](https://docs.rs/redis) crate.

Redis support is the `redis` Cargo feature, which is off by default. Enable it in your `Cargo.toml`:

```toml
[dependencies]
laravel-rust = { path = "../rust-framework", features = ["redis"] }
```

Without the feature, the `laravel::redis` module doesn't exist. The feature also lets the [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), and [queues](queues.md#redis) keep their data in Redis.

<a name="configuration"></a>
## Configuration

Your application's Redis settings live in `config.redis`. It defines two connections: `default`, which most code uses, and `cache`, which the cache store uses. Both read the same environment variables, and the defaults suit a local Redis server:

| Connection | URL | Database, when the URL doesn't name one |
| --- | --- | --- |
| `default` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_DB`, or 0 |
| `cache` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_CACHE_DB`, or 1 |

The cache uses its own database, so clearing the cache doesn't erase your application's data. A database in the URL, such as the `2` in `redis://redis.internal:6379/2`, applies to both connections instead, so leave it out unless you want them to share one.

The URL also holds the scheme, the host, and any credentials. `redis://` connects over TCP, `rediss://` over TLS, and `redis+unix:///run/redis.sock` over a Unix socket:

```ini
REDIS_URL=rediss://app:secret@redis.internal:6380
```

Percent-encode the characters that mean something in a URL, such as `@`, `:`, `/`, and `#`, so the password `p@ss` becomes `p%40ss`.

> [!WARNING]
> Queue keys, such as `queues:{default}`, and the keys you store yourself have no application prefix. If your production and staging environments share a Redis server, give each its own databases with `REDIS_DB` and `REDIS_CACHE_DB`. Otherwise one environment's queue workers run the other's jobs.

To add a connection, edit the skeleton's `src/config/redis.rs` [config file](configuration.md#config-files). This one adds a `reports` connection on database 2:

```rust
// src/config/redis.rs
use laravel::config::redis::{ConnectionConfig, Redis};
use laravel::config::{self, Env};

#[config::section]
fn redis(env: &Env) -> Redis {
    let mut redis = Redis::from_env(env);

    redis.add_connection("reports", ConnectionConfig::new("redis://reports.internal:6379").database(2));

    redis
}
```

Each connection waits up to 1 second to connect and 5 seconds for each command's response. These defaults are fine for most applications. To change them, call `connect_timeout` or `response_timeout` on the `ConnectionConfig`, as in `.response_timeout(10.seconds())`.

<a name="clusters"></a>
### Clusters

When one Redis server can't hold all your data, you may spread it across a [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/). In `src/config/redis.rs`, list some of the cluster's nodes, and the client discovers the rest:

```rust
redis.add_connection("sessions", ConnectionConfig::cluster([
    "redis://10.0.0.1:6379",
    "redis://10.0.0.2:6379",
]));
```

A cluster has only database 0. Commands that touch several keys, and transactions, must keep their keys in one hash slot, so give related keys a hash tag, such as `{user:42}:name` and `{user:42}:email`. Cluster connections don't support [Pub / Sub](#pubsub) or [blocking commands](#blocking-commands).

<a name="running-commands"></a>
## Running commands

Import the `Commands` trait, then call any Redis command as a method on a connection. This handler counts a post's views and returns the new count:

```rust
use laravel::redis::{self, Commands};

pub async fn view(Params(id): Params<i64>) -> laravel::Result<Json<isize>> {
    let views = redis::default_connection()?.incr(format!("post:{id}:views"), 1).await?;

    Ok(Json(views))
}
```

Each method returns a fixed Rust type, such as `Option<String>` for `get`, `Vec<String>` for `lrange`, `isize` for `incr`, `bool` for `exists`, and `HashMap<String, String>` for `hgetall`. A missing key is `None` or an empty collection, not an error:

```rust
redis::default_connection()?.set("name", "Taylor").await?;

let name = redis::default_connection()?.get("name").await?;
let names = redis::default_connection()?.lrange("names", 5, 10).await?;
```

To give a key a lifetime, use `set_ex(key, value, seconds)` or `expire(key, seconds)`. Both take whole seconds, such as `300`, not a span such as `5.minutes()`.

Redis stores strings, so serialize structured values yourself. These handlers store a user's preferences as JSON and read them back:

```rust
use laravel::redis::{self, Commands};

#[derive(Serialize, Deserialize)]
pub struct Preferences {
    pub theme: String,
}

pub async fn update(Params(id): Params<i64>, Json(preferences): Json<Preferences>) -> laravel::Result<()> {
    let json = serde_json::to_string(&preferences)?;

    redis::default_connection()?.set(format!("user:{id}:preferences"), json).await?;

    Ok(())
}

pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<Option<Preferences>>> {
    let json = redis::default_connection()?.get(format!("user:{id}:preferences")).await?;

    Ok(Json(json.map(|json| serde_json::from_str(&json)).transpose()?))
}
```

<a name="choosing-a-connection"></a>
### Choosing a connection

`redis::default_connection()` returns the default connection, and `redis::connection` returns one by name:

```rust
use laravel::redis::{self, Commands};

let mut reports = redis::connection("reports")?;

reports.hset("report:42", "status", "done").await?;
reports.expire("report:42", 3600).await?;
```

Every lookup of a name returns a handle to one connection that all requests share, so lookups are cheap. Look connections up where you use them, instead of keeping them in a struct. A lookup doesn't open the connection. Its first command does, so connection errors show up there.

<a name="other-commands-and-return-types"></a>
### Other commands and return types

To read a value as another type, such as bytes, call the method through `client::AsyncCommands`, which lets you choose the type:

```rust
use laravel::redis::{self, client::AsyncCommands};

let mut redis = redis::default_connection()?;

let avatar: Option<Vec<u8>> = AsyncCommands::get(&mut redis, "avatar:42").await?;
```

For a command that has no method, build it with `command`, add its arguments with `arg`, and await it. Give the reply's type, or write `let () =` when you don't need the reply:

```rust
let info: String = redis.command("CLIENT").arg("INFO").await?;
```

<a name="pipelines-and-transactions"></a>
## Pipelines and transactions

Sometimes you need to run hundreds of commands at once. Instead of waiting for a round trip to Redis for each one, the `pipeline` method sends them all together. Redis runs them in order, but other clients' commands may run between them. This pipeline resets the view counts of a thousand posts. Mark a command with `ignore` to leave its result out, and write `let () =` when you need no results:

```rust
use laravel::redis;

let () = redis::default_connection()?
    .pipeline(|pipe| {
        for id in 1..=1000 {
            pipe.set(format!("post:{id}:views"), 0).ignore();
        }
    })
    .await?;
```

When no other client's command may run between yours, use `transaction` instead. It sends the commands in one `MULTI` and `EXEC` transaction, and returns their results:

```rust
let (user_visits, total_visits): (i64, i64) = redis::default_connection()?
    .transaction(|tx| {
        tx.incr("user_visits", 1).incr("total_visits", 1);
    })
    .await?;
```

Redis runs a transaction's commands only once it receives the whole transaction, so one command can't use another's result. Use a Lua script for that.

<a name="lua-scripts"></a>
### Lua scripts

A Lua script also runs as one atomic operation, and it can read values while it runs and decide what to do next. Pass the script to `eval`, then add keys with `key` and other values with `arg`. The script reads them as `KEYS` and `ARGV`. This script increments a counter, and increments a second counter once the first passes five:

```rust
use laravel::redis;

let counter: i64 = redis::default_connection()?
    .eval(r#"
        local counter = redis.call("incr", KEYS[1])

        if counter > 5 then
            redis.call("incr", KEYS[2])
        end

        return counter
    "#)
    .key("first-counter")
    .key("second-counter")
    .await?;
```

See the [Redis documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/) for more on scripting.

<a name="pubsub"></a>
## Pub / Sub

Redis can pass messages from one process to many others. A handler may announce that an order shipped, and every process that listens on the `orders` channel receives the announcement. Call `publish` on any connection to send a message. The message may be any type that implements `Serialize`. Strings and numbers go as plain text, and structs as JSON:

```rust
use laravel::redis;

#[derive(Serialize, Deserialize)]
pub struct OrderShipped {
    pub id: i64,
}

redis::default_connection()?.publish("orders", OrderShipped { id: 42 }).await?;
redis::default_connection()?.publish("news", "We're open").await?;
```

`subscribe` opens a connection of its own and returns its messages as a stream. A subscriber runs until you stop it, so subscribe from a [console command](console.md):

```rust
use laravel::redis;
use laravel::stream::StreamExt;

let mut messages = redis::default_connection()?.subscribe("orders").await?;

while let Some(message) = messages.next().await {
    let order: OrderShipped = message.json()?;

    // Handle the shipped order...
}
```

Each `Message` has these methods:

| Method | Returns |
| --- | --- |
| `channel()` | The channel the message was published on |
| `pattern()` | The pattern it matched, for a pattern subscription, or `None` |
| `body()` | The message's bytes, as published |
| `text()` | The message as text |
| `json::<T>()` | The message deserialized from JSON |

To subscribe to several channels, pass a slice, such as `&["orders", "refunds"]`. To subscribe to every channel that matches a pattern, call `psubscribe("users.*")`. Dropping the stream unsubscribes.

If a subscription loses its connection, it tries to reconnect for 30 seconds. If it can't, the stream ends, and so does your `while let` loop. Redis doesn't keep messages for subscribers, so a message published while the subscription reconnects is lost. For messages that must arrive, use a [queue](queues.md) instead.

<a name="blocking-commands"></a>
## Blocking commands

Every request shares one connection per name. A blocking command such as `BLPOP` would make every other request's commands wait behind it, and a `WATCH` would apply to other requests' transactions. Run these commands on a dedicated connection instead. This one waits up to 5 seconds for an item on the `uploads` list, and returns the list's name and the item, or `None` when time runs out:

```rust
use laravel::redis::{self, Commands};

let mut worker = redis::default_connection()?.dedicated().await?;

let upload: Option<[String; 2]> = worker.blpop("uploads", 5.0).await?;
```

`dedicated` opens a new connection to the same server and database, with no response timeout, and closes it when you drop it. It never reconnects, so if it fails, open another one.

<a name="lost-connections"></a>
## Lost connections

When Redis restarts or fails over, the next command opens a new connection, so you don't reconnect yourself. A read such as `GET` that was running when the connection dropped runs once more. A write fails instead, because it may already have run. Handle errors from writes where retrying matters.

<a name="managing-connections-at-runtime"></a>
<a name="adding-connections-at-runtime"></a>
## Adding connections at runtime

Some connections aren't known until the application runs, such as one whose URL you load from your database. You may add or replace a connection from a `booted` hook in `src/app.rs`:

```rust
use laravel::config::redis::ConnectionConfig;
use laravel::redis::RedisManager;

Application::configure().booted(async |app| {
    app.resolve::<RedisManager>().await?.add_connection(
        "reports",
        ConnectionConfig::new("redis://reports.internal:6379"),
    );

    Ok(())
});
```

Handlers and commands may call `redis::manager().add_connection(..)` too. Later lookups use the new configuration, and handles you looked up earlier keep the old connection until you drop them.
