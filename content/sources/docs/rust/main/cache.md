# Cache

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The database store](#the-database-store)
    - [The Redis store](#the-redis-store)
    - [Failing over](#failing-over)
- [Using the cache](#using-the-cache)
    - [Retrieving items](#retrieving-items)
    - [Retrieve and store](#retrieve-and-store)
    - [Stale while revalidate](#stale-while-revalidate)
    - [Storing items](#storing-items)
    - [Counters](#counters)
    - [Removing items](#removing-items)
    - [Memoizing reads](#memoizing-reads)
- [Atomic locks](#atomic-locks)
    - [Managing locks](#managing-locks)
    - [Managing locks across processes](#managing-locks-across-processes)
    - [Refreshing locks](#refreshing-locks)
- [Logging](#logging)
- [Custom drivers](#custom-drivers)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Some of the work your application does is slow, such as a report that takes seconds to compute, or a call to an API that limits how often you may call it. When the result doesn't change on every request, you may cache it for a while, so later requests read the stored result instead of doing the work again.

Laravel gives you one API for every cache store, so you may start with the in-memory store and move to a database or Redis without changing your code. This dashboard handler counts the users at most once every 10 minutes:

```rust
use laravel::cache;
use laravel::prelude::*;

pub async fn show() -> laravel::Result<String> {
    let users: u64 = cache::remember("users:count", 10.minutes(), async || User::query().count().await).await?;

    Ok(format!("{users} users"))
}
```

<a name="configuration"></a>
## Configuration

`CACHE_STORE` names the store that the `laravel::cache` functions use. Laravel defines these stores for you:

| Store | Keeps values |
| --- | --- |
| `memory` | In each process's memory, for as long as the process runs. The default. |
| `database` | In a [database](database.md) table that every server shares. See [The database store](#the-database-store). |
| `redis` | In [Redis](redis.md), which every server shares. See [The Redis store](#the-redis-store). |
| `failover` | In the `database` store, or in `memory` while the database is down. See [Failing over](#failing-over). |
| `discard` | Nowhere. Every read misses, which turns caching off. |

The `memory` store is fine while your application runs on one server. Once you run several servers or processes that should share cached values, switch to the `database` or `redis` store:

```ini
CACHE_STORE=database
```

The skeleton defines its stores in `src/config/cache.rs`, where you may change them or add your own. This file adds a `reports` store that keeps its values in a `report_cache` table on the `reporting` database connection:

```rust
// src/config/cache.rs
use laravel::config::cache::{Cache, DatabaseStore, StoreConfig};
use laravel::config::{self, Env};

#[config::section]
fn cache(env: &Env) -> Cache {
    let mut cache = Cache::from_env(env);

    cache.add_store("memory", StoreConfig::Memory);
    cache.add_store("database", DatabaseStore::from_env(env));
    cache.add_store("discard", StoreConfig::Discard);
    cache.add_store("failover", StoreConfig::failover(["database", "memory"]));

    cache.add_store("reports", DatabaseStore::new().connection("reporting").table("report_cache"));

    cache
}
```

`CACHE_PREFIX` goes in front of every key, so applications that share a store don't read each other's values. It defaults to your application's name, as in `my_app_cache_`.

<a name="the-database-store"></a>
<a name="the-database-cache-table"></a>
<a name="the-database-lock-table"></a>
<a name="pruning-expired-entries"></a>
### The database store

The `database` store keeps values in a `cache` table and [locks](#atomic-locks) in a `cache_locks` table. The skeleton's migrations don't create them, so before you switch to the store, create both tables in a [migration](migrations.md):

```rust
// database/migrations/2026_01_01_000000_create_cache_table.rs
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("cache", |table| {
            table.string("key").primary();
            table.medium_text("value");
            table.big_integer("expiration").index();
        })
        .await?;

    tx.schema()
        .create("cache_locks", |table| {
            table.string("key").primary();
            table.string("owner");
            table.big_integer("expiration").index();
        })
        .await
}
```

The store uses your default database connection. `DB_CACHE_CONNECTION` and `DB_CACHE_TABLE` name another connection and table, and `DB_CACHE_LOCK_CONNECTION` and `DB_CACHE_LOCK_TABLE` do the same for locks.

The store deletes expired rows about once an hour, so you don't need to schedule anything. To prune a store right away, run the `cache:prune` command, with a store's name or without one for the default store:

```shell
cargo run -- cache:prune
cargo run -- cache:prune reports
```

> [!NOTE]
> Inside a [database transaction](database.md#transactions) on the store's connection, cache writes join the transaction, and a rollback discards them. To keep the cache out of your transactions, give the store its own connection with `DB_CACHE_CONNECTION`.

<a name="the-redis-store"></a>
### The Redis store

The `redis` store keeps values on the `cache` [Redis connection](redis.md#configuration) and locks on the `default` connection. Enable Laravel's `redis` Cargo feature, as the [Redis guide](redis.md) shows, then select the store:

```ini
CACHE_STORE=redis
```

`REDIS_CACHE_CONNECTION` and `REDIS_CACHE_LOCK_CONNECTION` name other connections. Redis deletes expired values itself, so there's nothing to prune.

> [!WARNING]
> Flushing the `redis` store deletes every key in its connection's Redis database, whoever wrote it. Give the `cache` connection a database of its own, as the default configuration does. When values and locks share a database, as on a [cluster](redis.md#clusters), a value and a lock with the same name are the same Redis key. Give them different names.

<a name="failing-over"></a>
### Failing over

When the database that holds your cache goes down, every request that reads the cache fails too. A `failover` store keeps the cache working by trying other stores in order. When an operation fails on one store, the operation runs on the next. The built-in `failover` store uses the `database` store, then `memory`:

```ini
CACHE_STORE=failover
```

To fail over between other stores, define a store with `StoreConfig::failover` in `src/config/cache.rs`:

```rust
cache.add_store("failover", StoreConfig::failover(["redis", "database"]));
```

Laravel logs a warning when a store starts failing. It doesn't copy values between the stores. [Locks](#atomic-locks) don't fail over. They always use the first store, so while it's down, taking a lock fails.

<a name="using-the-cache"></a>
## Using the cache

The functions in `laravel::cache` use the default store. To use another store, pass its name to `cache::store`, which returns a store with the same methods:

```rust
use laravel::cache;

let report: Option<String> = cache::store("reports")?.get("monthly").await?;
```

You may use the cache in handlers, middleware, commands, jobs, and anywhere else your application's code runs. To use it in a task you start yourself, start the task with [`laravel::task::spawn`](tasks.md#spawned-tasks) rather than `tokio::spawn`.

<a name="retrieving-items"></a>
### Retrieving items

`get` returns a value as the type you ask for, or `None` when the key is missing or expired. `has` tells you whether a key has a value:

```rust
use laravel::cache;

let name: Option<String> = cache::get("user:42:name").await?;

if cache::has("user:42:name").await? {
    // ...
}
```

`pull` retrieves a value and removes it. `many` retrieves several values at once, in the order of their keys:

```rust
let names: Vec<Option<String>> = cache::many(["user:1:name", "user:2:name"]).await?;
```

<a name="retrieve-and-store"></a>
### Retrieve and store

Most often, you'll want to read a value and compute it when it's missing. `remember` does both. It returns the cached value, or runs your callback and caches what the callback returns. This caches the titles of your published posts for an hour:

```rust
use laravel::cache;
use laravel::prelude::*;

let titles: Vec<String> = cache::remember("posts:titles", 1.hour(), async || {
    Post::query()
        .filter(!Post::published_at.is_null())
        .pluck(Post::title)
        .await
})
.await?;
```

The callback returns a `laravel::Result`, so you may use `?` inside it. When the callback fails, `remember` returns the error and caches nothing.

When several requests miss at the same time, each of them runs the callback. If the work must happen only once, use a [lock](#atomic-locks).

<a name="stale-while-revalidate"></a>
### Stale while revalidate

With `remember`, the request that finds the value expired waits while the callback runs. When the callback takes seconds, that request is slow. `flexible` instead serves the old value while it computes a new one in the background. It takes how long the value stays fresh, and how long after that it may still serve the value:

```rust
use laravel::cache;
use laravel::prelude::*;

let posts: u64 = cache::flexible("posts:count", 5.minutes(), 10.minutes(), async || {
    Post::query().count().await
})
.await?;
```

For the first 5 minutes, `flexible` returns the cached value. Between 5 and 10 minutes, it returns the cached value right away while [background work](tasks.md#managed-background-work) recomputes it, so no request waits. After 10 minutes, the value has expired, and the callback runs before `flexible` returns, as with `remember`.

The callback may run after the response is sent, so move or clone the values it uses into it.

<a name="storing-items"></a>
<a name="values-and-expiration"></a>
### Storing items

`put` stores a value for a length of time. Every value has a lifetime, so give a value that rarely changes a long one:

```rust
use laravel::cache;
use laravel::prelude::*;

cache::put("user:42:name", "Taylor", 10.minutes()).await?;

cache::put("settings", json!({ "theme": "dark" }), 1.day()).await?;
```

The cache stores values as JSON, so you may cache anything that implements `Serialize`, and read it back as anything that implements `Deserialize`. When `get` finds a value it can't read as the type you ask for, it returns an error, not `None`. `remember` and `flexible` treat such a value as missing and replace it, so they keep working after a deploy changes a cached struct.

`add` stores a value only if the key doesn't have one, and tells you whether it stored the value. The check and the write happen in one step, so when several requests race, exactly one of them wins:

```rust
if cache::add("report:monthly:started", true, 10.minutes()).await? {
    // This request generates the report...
}
```

`put_many` stores several values with one lifetime. `touch` gives an existing value a new lifetime without rewriting it:

```rust
cache::touch("report:monthly", 30.minutes()).await?;
```

<a name="counters"></a>
### Counters

`increment_or_add` adds to a counter, or creates it with that amount and lifetime when it's missing, and returns the new value. This counts a client's requests in the minute since its first one:

```rust
use laravel::cache;
use laravel::prelude::*;

let hits = cache::increment_or_add("hits:203.0.113.7", 1, 1.minute()).await?;
```

`increment` and `decrement` change only a counter that already exists, and keep its lifetime. They return `None` when the key is missing, as in `cache::increment("visits", 1)`.

<a name="removing-items"></a>
<a name="clearing-the-cache"></a>
### Removing items

`forget` removes a key. `flush` removes every value in the store:

```rust
use laravel::cache;

cache::forget("user:42:name").await?;

cache::flush().await?;
```

> [!WARNING]
> Flushing ignores the cache prefix. Flushing a `database` store empties its whole table, including other applications' values in it.

The `cache:clear` command flushes the default store, or a store by name:

```shell
cargo run -- cache:clear
cargo run -- cache:clear reports
```

Each process has its own `memory` store, so `cache:clear` can't reach the one in your running server. Restart the server instead.

<a name="memoizing-reads"></a>
### Memoizing reads

When one request reads the same key several times, such as a settings value that several parts of a page need, `cache::memo()` saves the trips to the store. It returns the default store, and remembers what it reads for the rest of the request:

```rust
use laravel::cache;

let cache = cache::memo()?;

let theme: Option<String> = cache.get("settings:theme").await?; // Reads the store...
let theme: Option<String> = cache.get("settings:theme").await?; // Doesn't...
```

For another store, call `memo` on it: `cache::store("reports")?.memo()`. When you write a key, the memo forgets what it remembered for that key, so a request always reads its own writes.

<a name="atomic-locks"></a>
## Atomic locks

Sometimes only one process should do a piece of work at a time, such as generating a report that several requests ask for at once. A lock lets the first process claim the work, and tells the others that it's taken. Every process that uses a `database` or `redis` store shares its locks. The `memory` store's locks cover only one process, and the `discard` store's locks exclude nothing.

<a name="managing-locks"></a>
### Managing locks

`cache::lock` takes a name and how long to hold the lock once you take it. `acquire` tries to take the lock and tells you whether it did:

```rust
use laravel::cache;
use laravel::prelude::*;

let lock = cache::lock("reports", 10.seconds())?;

if lock.acquire().await? {
    // Lock acquired for 10 seconds...

    lock.release().await?;
}
```

`get` takes the lock, runs a callback, and releases the lock afterward, even when the callback fails. When someone else holds the lock, `get` returns `None` without running the callback:

```rust
let sent: Option<()> = cache::lock("invoices", 2.minutes())?
    .get(async || {
        // Send the invoices...

        Ok(())
    })
    .await?;
```

To wait for a lock that someone else holds, call `block` with how long to wait. When the lock isn't free in time, `block` fails with a `LockTimeout` error, and a handler that returns the error responds with `423 Locked`:

```rust
let report: String = cache::lock("reports", 10.seconds())?
    .block(5.seconds())
    .get(async || {
        // Generate the report...

        Ok(String::from("..."))
    })
    .await?;
```

To handle the timeout yourself, await the `block` and check the error with `is::<LockTimeout>()`:

```rust
use laravel::cache::{self, LockTimeout};
use laravel::prelude::*;

let lock = cache::lock("reports", 10.seconds())?;

match lock.block(5.seconds()).await {
    Ok(()) => {
        // Lock acquired after waiting up to 5 seconds...

        lock.release().await?;
    }
    Err(error) if error.is::<LockTimeout>() => {
        // Unable to acquire the lock...
    }
    Err(error) => return Err(error),
}
```

> [!WARNING]
> When you take a lock with `acquire`, or by awaiting `block`, release it yourself. Dropping a lock, or panicking while you hold one, doesn't release it, so the lock stays held until its time runs out. Choose a time longer than the work the lock protects, or [refresh](#refreshing-locks) the lock as you go. `get` releases the lock for you, even when the request stops waiting.

To protect a [database transaction](database.md#transactions) with a lock, take the lock first and run the transaction inside it, so the lock is released only after the commit.

<a name="managing-locks-across-processes"></a>
### Managing locks across processes

Sometimes you take a lock in one process and release it in another. For example, a handler may take a lock and dispatch a [queued job](queues.md) that releases the lock when it finishes. This handler passes the lock's `owner` token to the `ProcessPodcast` job below:

```rust
use laravel::cache;
use laravel::prelude::*;
use laravel::routing::Params;

pub async fn process(Params(podcast_id): Params<i64>) -> laravel::Result<Redirect> {
    let lock = cache::lock("processing", 2.minutes())?;

    if lock.acquire().await? {
        let owner = lock.owner().to_owned();

        ProcessPodcast { podcast_id, owner }.dispatch().await?;
    }

    Ok(Redirect::back())
}
```

In the job, restore the lock with the token and release it:

```rust
// src/jobs/process_podcast.rs
use laravel::cache;
use laravel::queue::{Queueable, job};

#[derive(Queueable)]
pub struct ProcessPodcast {
    pub podcast_id: i64,
    pub owner: String,
}

#[job]
impl ProcessPodcast {
    async fn handle(self) -> laravel::Result<()> {
        // Process the podcast...

        cache::restore_lock("processing", &self.owner)?.release().await?;

        Ok(())
    }
}
```

To release a lock whoever holds it, call `force_release`.

<a name="refreshing-locks"></a>
### Refreshing locks

For long work, take a short lock and extend it as the work makes progress, rather than guessing a long time up front. `refresh` extends the lock by its original time from now, and returns `false` when the lock has expired or someone else holds it:

```rust
use laravel::cache;
use laravel::prelude::*;

let lock = cache::lock("yearly-reports", 1.minute())?;

if lock.acquire().await? {
    for month in 1..=12 {
        // Generate the month's report...

        lock.refresh().await?;
    }

    lock.release().await?;
}
```

A restored lock has no time of its own, so refresh it with `refresh_for(1.minute())`.

<a name="logging"></a>
## Logging

The cache writes a `debug` [log line](logging.md#framework-log-lines) on the `laravel::cache` target for each key it reads, writes, or removes. Each line has the store's name and the key, without the prefix. The cache never logs values. To see the lines, raise the cache's level:

```ini
LOG_LEVEL=info,laravel::cache=debug
```

| Message | Written when |
| --- | --- |
| `Cache hit` | A read finds a value |
| `Cache missed` | A read finds no value |
| `Cache key written` | A value is stored |
| `Cache key forgotten` | A key is removed |
| `Cache flushed` | A store is flushed |

<a name="custom-drivers"></a>
<a name="several-stores-one-driver"></a>
## Custom drivers

To keep values in a backend that Laravel has no driver for, such as Memcached, write a driver. A driver is a type that implements `laravel::cache::Store`, which keeps encoded string values by key. The cache handles serialization, prefixes, lifetimes, and logging for you:

```rust
use std::time::Duration;

use laravel::cache::Store;

pub struct MemcachedStore {
    pub server: String,
}

impl Store for MemcachedStore {
    async fn get(&self, key: &str) -> laravel::Result<Option<String>> {
        // Return the value stored under the key...
        todo!()
    }

    async fn put(&self, key: &str, value: String, ttl: Duration) -> laravel::Result<()> {
        // Store the value under the key, and expire it after the TTL...
        todo!()
    }

    async fn add(&self, key: &str, value: String, ttl: Duration) -> laravel::Result<bool> {
        // Store the value only if the key is missing, and return whether you stored it...
        todo!()
    }

    async fn increment(&self, key: &str, by: i64) -> laravel::Result<Option<i64>> {
        // Add to an existing counter and return its new value, or `None` when the key is missing...
        todo!()
    }

    async fn forget(&self, key: &str) -> laravel::Result<bool> {
        // Delete the key, and return whether it existed...
        todo!()
    }

    async fn flush(&self) -> laravel::Result<()> {
        // Delete every key...
        todo!()
    }
}
```

Locks and [rate limiting](rate-limiting.md) are optional. A store supports locks by implementing the five lock methods, from `acquire_lock` to `lock_owner`, and rate limiting by implementing `compare_and_swap`.

Register the driver by name in `src/app.rs`. Its factory creates the store the first time your application uses it:

```rust
Application::configure()
    .with_services(|app| {
        app.cache().extend("memcached", async |_app, _definition| {
            Ok(MemcachedStore {
                server: "127.0.0.1:11211".into(),
            })
        });
    })
```

A package registers its driver the same way, in its [service provider's](providers.md) `register` method. Then define a store that uses the driver in `src/config/cache.rs`, and select it:

```rust
cache.add_store("memcached", StoreConfig::custom("memcached"));
```

```ini
CACHE_STORE=memcached
```

When several stores use one driver with different settings, such as two Memcached servers, give each store its own settings with `StoreConfig::custom("memcached").settings(..)`, and read them in the factory with `definition.settings::<T>()`.

<a name="testing"></a>
## Testing

Tests that use [`for_testing`](testing.md#configuring-your-tests), as the skeleton's do, use the `memory` store. Each test gets its own application, so each test starts with an empty cache, and you may use the cache in a test as you do in your application:

```rust
use laravel::cache;
use laravel::testing::prelude::*;

#[laravel::test]
async fn reports_are_cached(app: Application) -> laravel::Result<()> {
    app.get("/reports/monthly").await.assert_ok();

    assert!(cache::has("report:monthly").await?);

    Ok(())
}
```

Values expire on the application's clock, so to test what happens once a value expires, [travel in time](testing.md#time-travel) rather than wait.
