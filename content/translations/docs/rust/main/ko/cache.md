<!-- # Cache -->
# Cache

<!--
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
-->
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
<!-- ## Introduction -->
## Introduction

<!-- Some of the work your application does is slow, such as a report that takes seconds to compute, or a call to an API that limits how often you may call it. When the result doesn't change on every request, you may cache it for a while, so later requests read the stored result instead of doing the work again. -->
애플리케이션이 수행하는 작업 중에는 계산에 몇 초가 걸리는 보고서나 호출 빈도가 제한된 API 호출처럼 느린 작업이 있습니다. 요청마다 결과가 바뀌지 않는다면 결과를 잠시 캐시하여 이후 요청에서는 작업을 다시 수행하는 대신 저장된 결과를 읽도록 할 수 있습니다.

<!-- Laravel gives you one API for every cache store, so you may start with the in-memory store and move to a database or Redis without changing your code. This dashboard handler counts the users at most once every 10 minutes: -->
Laravel은 모든 캐시 저장소에 공통 API를 제공하므로, 메모리 내 저장소로 시작한 뒤 코드를 변경하지 않고 데이터베이스나 Redis로 옮길 수 있습니다. 이 대시보드 핸들러는 10분마다 최대 한 번 사용자 수를 셉니다:

```rust
use laravel::cache;
use laravel::prelude::*;

pub async fn show() -> laravel::Result<String> {
    let users: u64 = cache::remember("users:count", 10.minutes(), async || User::query().count().await).await?;

    Ok(format!("{users} users"))
}
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- `CACHE_STORE` names the store that the `laravel::cache` functions use. Laravel defines these stores for you: -->
`CACHE_STORE`은 `laravel::cache` 함수가 사용하는 저장소의 이름을 지정합니다. Laravel은 다음 저장소를 정의해 제공합니다:

<!--
| Store | Keeps values |
| --- | --- |
| `memory` | In each process's memory, for as long as the process runs. The default. |
| `database` | In a [database](database.md) table that every server shares. See [The database store](#the-database-store). |
| `redis` | In [Redis](redis.md), which every server shares. See [The Redis store](#the-redis-store). |
| `failover` | In the `database` store, or in `memory` while the database is down. See [Failing over](#failing-over). |
| `discard` | Nowhere. Every read misses, which turns caching off. |
-->
| 저장소 | 값 보관 위치 |
| --- | --- |
| `memory` | 각 프로세스가 실행되는 동안 해당 프로세스의 메모리에 보관합니다. 기본값입니다. |
| `database` | 모든 서버가 공유하는 [database](database.md) 테이블에 저장합니다. [The database store](#the-database-store)를 참조하세요. |
| `redis` | 모든 서버가 공유하는 [Redis](redis.md)에 저장됩니다. [The Redis store](#the-redis-store)를 참조하세요. |
| `failover` | `database` 저장소에 보관하거나, 데이터베이스가 중단된 동안에는 `memory`에 보관합니다. [Failing over](#failing-over)을 참조하세요. |
| `discard` | 어디에도 저장하지 않습니다. 모든 읽기에서 캐시 미스가 발생하므로 캐싱이 비활성화됩니다. |

<!-- The `memory` store is fine while your application runs on one server. Once you run several servers or processes that should share cached values, switch to the `database` or `redis` store: -->
애플리케이션을 서버 한 대에서 실행하는 동안에는 `memory` 저장소로 충분합니다. 캐시된 값을 공유해야 하는 서버나 프로세스를 여러 개 실행하게 되면 `database` 또는 `redis` 저장소로 전환하세요:

```ini
CACHE_STORE=database
```

<!-- The skeleton defines its stores in `src/config/cache.rs`, where you may change them or add your own. This file adds a `reports` store that keeps its values in a `report_cache` table on the `reporting` database connection: -->
스켈레톤은 `src/config/cache.rs`에서 저장소를 정의하며, 여기에서 저장소를 변경하거나 직접 추가할 수 있습니다. 이 파일은 `reporting` 데이터베이스 연결의 `report_cache` 테이블에 값을 보관하는 `reports` 저장소를 추가합니다:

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

<!-- `CACHE_PREFIX` goes in front of every key, so applications that share a store don't read each other's values. It defaults to your application's name, as in `my_app_cache_`. -->
`CACHE_PREFIX`는 모든 키 앞에 붙으므로, 저장소를 공유하는 애플리케이션이 서로의 값을 읽지 않습니다. 기본값은 `my_app_cache_`에서처럼 애플리케이션의 이름입니다.

<a name="the-database-store"></a>
<a name="the-database-cache-table"></a>
<a name="the-database-lock-table"></a>
<a name="pruning-expired-entries"></a>
<!-- ### The database store -->
### The database store

<!-- The `database` store keeps values in a `cache` table and [locks](#atomic-locks) in a `cache_locks` table. The skeleton's migrations don't create them, so before you switch to the store, create both tables in a [migration](migrations.md): -->
`database` 저장소는 값을 `cache` 테이블에, [locks](#atomic-locks)을(를) `cache_locks` 테이블에 보관합니다. 스켈레톤의 마이그레이션은 이 테이블들을 생성하지 않으므로, 이 저장소로 전환하기 전에 [migration](migrations.md)에서 두 테이블을 모두 생성하세요:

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

<!-- The store uses your default database connection. `DB_CACHE_CONNECTION` and `DB_CACHE_TABLE` name another connection and table, and `DB_CACHE_LOCK_CONNECTION` and `DB_CACHE_LOCK_TABLE` do the same for locks. -->
이 저장소는 기본 데이터베이스 연결을 사용합니다. `DB_CACHE_CONNECTION`와 `DB_CACHE_TABLE`은 다른 연결과 테이블을 지정하며, `DB_CACHE_LOCK_CONNECTION`와 `DB_CACHE_LOCK_TABLE`은 잠금에 대해 같은 역할을 합니다.

<!-- The store deletes expired rows about once an hour, so you don't need to schedule anything. To prune a store right away, run the `cache:prune` command, with a store's name or without one for the default store: -->
이 저장소는 약 한 시간마다 만료된 행을 삭제하므로 별도로 일정을 설정할 필요가 없습니다. 저장소를 즉시 정리하려면 저장소 이름을 지정하여 `cache:prune` 명령을 실행하세요. 기본 저장소를 정리하려면 이름을 생략하세요:

```shell
cargo run -- cache:prune
cargo run -- cache:prune reports
```

<!--
> [!NOTE]
> Inside a [database transaction](database.md#transactions) on the store's connection, cache writes join the transaction, and a rollback discards them. To keep the cache out of your transactions, give the store its own connection with `DB_CACHE_CONNECTION`.
-->
> [!NOTE]
> 저장소 연결의 [database transaction](database.md#transactions) 안에서는 캐시 쓰기가 트랜잭션에 참여하며, 롤백하면 해당 쓰기가 취소됩니다. 캐시를 트랜잭션에서 제외하려면 `DB_CACHE_CONNECTION`로 저장소에 별도의 연결을 지정하세요.

<a name="the-redis-store"></a>
<!-- ### The Redis store -->
### The Redis store

<!-- The `redis` store keeps values on the `cache` [Redis connection](redis.md#configuration) and locks on the `default` connection. Enable Laravel's `redis` Cargo feature, as the [Redis guide](redis.md) shows, then select the store: -->
`redis` 저장소는 값을 `cache` [Redis connection](redis.md#configuration)에, 잠금을 `default` 연결에 보관합니다. [Redis guide](redis.md)에 나와 있는 대로 Laravel의 `redis` Cargo 기능을 활성화한 다음 저장소를 선택하세요:

```ini
CACHE_STORE=redis
```

<!-- `REDIS_CACHE_CONNECTION` and `REDIS_CACHE_LOCK_CONNECTION` name other connections. Redis deletes expired values itself, so there's nothing to prune. -->
`REDIS_CACHE_CONNECTION`와 `REDIS_CACHE_LOCK_CONNECTION`는 다른 연결의 이름을 지정합니다. Redis는 만료된 값을 자체적으로 삭제하므로 정리할 항목이 없습니다.

<!--
> [!WARNING]
> Flushing the `redis` store deletes every key in its connection's Redis database, whoever wrote it. Give the `cache` connection a database of its own, as the default configuration does. When values and locks share a database, as on a [cluster](redis.md#clusters), a value and a lock with the same name are the same Redis key. Give them different names.
-->
> [!WARNING]
> `redis` 저장소를 비우면 누가 작성했든 해당 연결의 Redis 데이터베이스에 있는 모든 키가 삭제됩니다. 기본 설정처럼 `cache` 연결에 전용 데이터베이스를 할당하세요. [cluster](redis.md#clusters)에서처럼 값과 잠금이 데이터베이스를 공유할 때는 이름이 같은 값과 잠금이 동일한 Redis 키에 해당합니다. 서로 다른 이름을 지정하세요.

<a name="failing-over"></a>
<!-- ### Failing over -->
### Failing over

<!-- When the database that holds your cache goes down, every request that reads the cache fails too. A `failover` store keeps the cache working by trying other stores in order. When an operation fails on one store, the operation runs on the next. The built-in `failover` store uses the `database` store, then `memory`: -->
캐시를 보관하는 데이터베이스가 중단되면 캐시를 읽는 모든 요청도 실패합니다. `failover` 저장소는 다른 저장소를 순서대로 시도하여 캐시가 계속 작동하도록 합니다. 한 저장소에서 작업이 실패하면 다음 저장소에서 해당 작업을 실행합니다. 내장 `failover` 저장소는 `database` 저장소를 사용한 다음 `memory`를 사용합니다:

```ini
CACHE_STORE=failover
```

<!-- To fail over between other stores, define a store with `StoreConfig::failover` in `src/config/cache.rs`: -->
다른 저장소 간에 장애 조치를 수행하려면 `src/config/cache.rs`에서 `StoreConfig::failover`로 저장소를 정의하세요:

```rust
cache.add_store("failover", StoreConfig::failover(["redis", "database"]));
```

<!-- Laravel logs a warning when a store starts failing. It doesn't copy values between the stores. [Locks](#atomic-locks) don't fail over. They always use the first store, so while it's down, taking a lock fails. -->
Laravel은 저장소에서 장애가 발생하기 시작하면 경고를 기록합니다. 저장소 간에 값을 복사하지는 않습니다. [Locks](#atomic-locks)는 장애 조치를 수행하지 않습니다. 항상 첫 번째 저장소를 사용하므로 해당 저장소가 중단된 동안에는 잠금 획득이 실패합니다.

<a name="using-the-cache"></a>
<!-- ## Using the cache -->
## Using the cache

<!-- The functions in `laravel::cache` use the default store. To use another store, pass its name to `cache::store`, which returns a store with the same methods: -->
`laravel::cache`의 함수는 기본 저장소를 사용합니다. 다른 저장소를 사용하려면 `cache::store`에 해당 이름을 전달하세요. 그러면 동일한 메서드를 제공하는 저장소가 반환됩니다:

```rust
use laravel::cache;

let report: Option<String> = cache::store("reports")?.get("monthly").await?;
```

<!-- You may use the cache in handlers, middleware, commands, jobs, and anywhere else your application's code runs. To use it in a task you start yourself, start the task with [`laravel::task::spawn`](tasks.md#spawned-tasks) rather than `tokio::spawn`. -->
핸들러, 미들웨어, 명령, 작업을 비롯해 애플리케이션 코드가 실행되는 모든 곳에서 캐시를 사용할 수 있습니다. 직접 시작하는 태스크에서 캐시를 사용하려면 `tokio::spawn` 대신 [`laravel::task::spawn`](tasks.md#spawned-tasks)로 태스크를 시작하세요.

<a name="retrieving-items"></a>
<!-- ### Retrieving items -->
### Retrieving items

<!-- `get` returns a value as the type you ask for, or `None` when the key is missing or expired. `has` tells you whether a key has a value: -->
`get`는 요청한 타입으로 값을 반환하며, 키가 없거나 만료된 경우에는 `None`을 반환합니다. `has`는 키에 값이 있는지 알려줍니다:

```rust
use laravel::cache;

let name: Option<String> = cache::get("user:42:name").await?;

if cache::has("user:42:name").await? {
    // ...
}
```

<!-- `pull` retrieves a value and removes it. `many` retrieves several values at once, in the order of their keys: -->
`pull`는 값을 가져온 뒤 제거합니다. `many`는 여러 값을 키 순서대로 한 번에 가져옵니다:

```rust
let names: Vec<Option<String>> = cache::many(["user:1:name", "user:2:name"]).await?;
```

<a name="retrieve-and-store"></a>
<!-- ### Retrieve and store -->
### Retrieve and store

<!-- Most often, you'll want to read a value and compute it when it's missing. `remember` does both. It returns the cached value, or runs your callback and caches what the callback returns. This caches the titles of your published posts for an hour: -->
대부분의 경우 값을 읽고, 값이 없으면 계산하려고 할 것입니다. `remember`는 두 작업을 모두 수행합니다. 캐시된 값을 반환하거나, 콜백을 실행하고 콜백이 반환한 값을 캐시합니다. 다음 코드는 게시된 글의 제목을 한 시간 동안 캐시합니다:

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

<!-- The callback returns a `laravel::Result`, so you may use `?` inside it. When the callback fails, `remember` returns the error and caches nothing. -->
콜백은 `laravel::Result`를 반환하므로 내부에서 `?`를 사용할 수 있습니다. 콜백이 실패하면 `remember`는 오류를 반환하고 아무것도 캐시하지 않습니다.

<!-- When several requests miss at the same time, each of them runs the callback. If the work must happen only once, use a [lock](#atomic-locks). -->
여러 요청에서 동시에 캐시 미스가 발생하면 각 요청이 콜백을 실행합니다. 작업이 반드시 한 번만 실행되어야 한다면 [lock](#atomic-locks)를 사용하세요.

<a name="stale-while-revalidate"></a>
<!-- ### Stale while revalidate -->
### Stale while revalidate

<!-- With `remember`, the request that finds the value expired waits while the callback runs. When the callback takes seconds, that request is slow. `flexible` instead serves the old value while it computes a new one in the background. It takes how long the value stays fresh, and how long after that it may still serve the value: -->
`remember`를 사용하면 값이 만료된 것을 확인한 요청은 콜백이 실행되는 동안 기다립니다. 콜백에 몇 초가 걸리면 해당 요청도 느려집니다. 대신 `flexible`는 백그라운드에서 새 값을 계산하는 동안 이전 값을 제공합니다. 값이 최신 상태로 유지되는 시간과 그 이후에도 해당 값을 제공할 수 있는 시간을 인수로 받습니다:

```rust
use laravel::cache;
use laravel::prelude::*;

let posts: u64 = cache::flexible("posts:count", 5.minutes(), 10.minutes(), async || {
    Post::query().count().await
})
.await?;
```

<!-- For the first 5 minutes, `flexible` returns the cached value. Between 5 and 10 minutes, it returns the cached value right away while [background work](tasks.md#managed-background-work) recomputes it, so no request waits. After 10 minutes, the value has expired, and the callback runs before `flexible` returns, as with `remember`. -->
처음 5분 동안 `flexible`는 캐시된 값을 반환합니다. 5분부터 10분 사이에는 [background work](tasks.md#managed-background-work)이 값을 다시 계산하는 동안 캐시된 값을 즉시 반환하므로 어떤 요청도 기다리지 않습니다. 10분이 지나면 값이 만료되며, `remember`와 마찬가지로 `flexible`가 반환되기 전에 콜백이 실행됩니다.

<!-- The callback may run after the response is sent, so move or clone the values it uses into it. -->
콜백은 응답이 전송된 후에 실행될 수 있으므로, 콜백에서 사용하는 값을 콜백 안으로 이동하거나 복제하세요.

<a name="storing-items"></a>
<a name="values-and-expiration"></a>
<!-- ### Storing items -->
### Storing items

<!-- `put` stores a value for a length of time. Every value has a lifetime, so give a value that rarely changes a long one: -->
`put`는 일정 시간 동안 값을 저장합니다. 모든 값에는 유효 기간이 있으므로, 거의 변경되지 않는 값에는 긴 유효 기간을 지정하세요:

```rust
use laravel::cache;
use laravel::prelude::*;

cache::put("user:42:name", "Taylor", 10.minutes()).await?;

cache::put("settings", json!({ "theme": "dark" }), 1.day()).await?;
```

<!-- The cache stores values as JSON, so you may cache anything that implements `Serialize`, and read it back as anything that implements `Deserialize`. When `get` finds a value it can't read as the type you ask for, it returns an error, not `None`. `remember` and `flexible` treat such a value as missing and replace it, so they keep working after a deploy changes a cached struct. -->
캐시는 값을 JSON으로 저장하므로 `Serialize`를 구현하는 모든 항목을 캐시하고, `Deserialize`를 구현하는 모든 타입으로 다시 읽을 수 있습니다. `get`가 요청한 타입으로 읽을 수 없는 값을 찾으면 `None`이 아닌 오류를 반환합니다. `remember`와 `flexible`는 이러한 값을 누락된 것으로 취급하고 교체하므로, 배포로 캐시된 구조체가 변경된 후에도 계속 작동합니다.

<!-- `add` stores a value only if the key doesn't have one, and tells you whether it stored the value. The check and the write happen in one step, so when several requests race, exactly one of them wins: -->
`add`는 키에 값이 없는 경우에만 값을 저장하고, 값을 저장했는지 알려줍니다. 확인과 쓰기가 한 단계로 이루어지므로 여러 요청이 경합하면 정확히 하나의 요청만 성공합니다:

```rust
if cache::add("report:monthly:started", true, 10.minutes()).await? {
    // This request generates the report...
}
```

<!-- `put_many` stores several values with one lifetime. `touch` gives an existing value a new lifetime without rewriting it: -->
`put_many`는 여러 값을 동일한 유효 기간으로 저장합니다. `touch`는 기존 값을 다시 쓰지 않고 새 유효 기간을 부여합니다:

```rust
cache::touch("report:monthly", 30.minutes()).await?;
```

<a name="counters"></a>
<!-- ### Counters -->
### Counters

<!-- `increment_or_add` adds to a counter, or creates it with that amount and lifetime when it's missing, and returns the new value. This counts a client's requests in the minute since its first one: -->
`increment_or_add`는 카운터에 수량을 더하거나, 카운터가 없으면 해당 수량과 유효 기간으로 생성한 다음 새 값을 반환합니다. 다음은 클라이언트의 첫 요청 이후 1분 동안의 요청 수를 셉니다:

```rust
use laravel::cache;
use laravel::prelude::*;

let hits = cache::increment_or_add("hits:203.0.113.7", 1, 1.minute()).await?;
```

<!-- `increment` and `decrement` change only a counter that already exists, and keep its lifetime. They return `None` when the key is missing, as in `cache::increment("visits", 1)`. -->
`increment`와 `decrement`는 이미 존재하는 카운터만 변경하고 유효 기간을 유지합니다. 키가 없으면 `cache::increment("visits", 1)`에서처럼 `None`를 반환합니다.

<a name="removing-items"></a>
<a name="clearing-the-cache"></a>
<!-- ### Removing items -->
### Removing items

<!-- `forget` removes a key. `flush` removes every value in the store: -->
`forget`는 키를 삭제합니다. `flush`는 저장소의 모든 값을 삭제합니다:

```rust
use laravel::cache;

cache::forget("user:42:name").await?;

cache::flush().await?;
```

<!--
> [!WARNING]
> Flushing ignores the cache prefix. Flushing a `database` store empties its whole table, including other applications' values in it.
-->
> [!WARNING]
> 전체 삭제는 캐시 접두사를 무시합니다. `database` 저장소를 전체 삭제하면 테이블에 있는 다른 애플리케이션의 값을 포함해 테이블 전체를 비웁니다.

<!-- The `cache:clear` command flushes the default store, or a store by name: -->
`cache:clear` 명령은 기본 저장소 또는 이름으로 지정한 저장소를 비웁니다:

```shell
cargo run -- cache:clear
cargo run -- cache:clear reports
```

<!-- Each process has its own `memory` store, so `cache:clear` can't reach the one in your running server. Restart the server instead. -->
각 프로세스에는 자체 `memory` 저장소가 있으므로 `cache:clear`은 실행 중인 서버의 저장소에 접근할 수 없습니다. 대신 서버를 다시 시작하세요.

<a name="memoizing-reads"></a>
<!-- ### Memoizing reads -->
### Memoizing reads

<!-- When one request reads the same key several times, such as a settings value that several parts of a page need, `cache::memo()` saves the trips to the store. It returns the default store, and remembers what it reads for the rest of the request: -->
페이지의 여러 부분에 필요한 설정값처럼 하나의 요청에서 같은 키를 여러 번 읽는 경우, `cache::memo()`을 사용하면 저장소에 반복해서 접근할 필요가 없습니다. 기본 저장소를 반환하며, 요청이 끝날 때까지 읽은 내용을 기억합니다:

```rust
use laravel::cache;

let cache = cache::memo()?;

let theme: Option<String> = cache.get("settings:theme").await?; // Reads the store...
let theme: Option<String> = cache.get("settings:theme").await?; // Doesn't...
```

<!-- For another store, call `memo` on it: `cache::store("reports")?.memo()`. When you write a key, the memo forgets what it remembered for that key, so a request always reads its own writes. -->
다른 저장소를 사용하려면 해당 저장소에서 `memo`을 호출하세요: `cache::store("reports")?.memo()`. 키에 값을 쓰면 메모는 해당 키에 대해 기억한 내용을 지우므로, 요청은 항상 자신이 쓴 값을 읽습니다.

<a name="atomic-locks"></a>
<!-- ## Atomic locks -->
## Atomic locks

<!-- Sometimes only one process should do a piece of work at a time, such as generating a report that several requests ask for at once. A lock lets the first process claim the work, and tells the others that it's taken. Every process that uses a `database` or `redis` store shares its locks. The `memory` store's locks cover only one process, and the `discard` store's locks exclude nothing. -->
여러 요청이 동시에 요구하는 보고서를 생성하는 경우처럼, 한 번에 하나의 프로세스만 작업을 수행해야 할 때가 있습니다. 잠금을 사용하면 첫 번째 프로세스가 작업을 선점하고, 다른 프로세스에는 이미 선점되었음을 알릴 수 있습니다. `database` 또는 `redis` 저장소를 사용하는 모든 프로세스는 잠금을 공유합니다. `memory` 저장소의 잠금은 하나의 프로세스 내에서만 적용되며, `discard` 저장소의 잠금은 아무것도 배제하지 않습니다.

<a name="managing-locks"></a>
<!-- ### Managing locks -->
### Managing locks

<!-- `cache::lock` takes a name and how long to hold the lock once you take it. `acquire` tries to take the lock and tells you whether it did: -->
`cache::lock`은 이름과 잠금을 획득한 뒤 유지할 시간을 받습니다. `acquire`은 잠금 획득을 시도하고 획득 여부를 알려 줍니다:

```rust
use laravel::cache;
use laravel::prelude::*;

let lock = cache::lock("reports", 10.seconds())?;

if lock.acquire().await? {
    // Lock acquired for 10 seconds...

    lock.release().await?;
}
```

<!-- `get` takes the lock, runs a callback, and releases the lock afterward, even when the callback fails. When someone else holds the lock, `get` returns `None` without running the callback: -->
`get`은 잠금을 획득하고 콜백을 실행한 다음 잠금을 해제하며, 콜백이 실패해도 잠금을 해제합니다. 다른 주체가 잠금을 보유하고 있으면 `get`은 콜백을 실행하지 않고 `None`을 반환합니다:

```rust
let sent: Option<()> = cache::lock("invoices", 2.minutes())?
    .get(async || {
        // Send the invoices...

        Ok(())
    })
    .await?;
```

<!-- To wait for a lock that someone else holds, call `block` with how long to wait. When the lock isn't free in time, `block` fails with a `LockTimeout` error, and a handler that returns the error responds with `423 Locked`: -->
다른 주체가 보유한 잠금을 기다리려면 대기 시간을 지정하여 `block`을 호출하세요. 지정한 시간 내에 잠금이 해제되지 않으면 `block`은 `LockTimeout` 오류로 실패하며, 이 오류를 반환하는 핸들러는 `423 Locked`으로 응답합니다:

```rust
let report: String = cache::lock("reports", 10.seconds())?
    .block(5.seconds())
    .get(async || {
        // Generate the report...

        Ok(String::from("..."))
    })
    .await?;
```

<!-- To handle the timeout yourself, await the `block` and check the error with `is::<LockTimeout>()`: -->
시간 초과를 직접 처리하려면 `block`을 await하고 `is::<LockTimeout>()`으로 오류를 확인하세요:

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

<!--
> [!WARNING]
> When you take a lock with `acquire`, or by awaiting `block`, release it yourself. Dropping a lock, or panicking while you hold one, doesn't release it, so the lock stays held until its time runs out. Choose a time longer than the work the lock protects, or [refresh](#refreshing-locks) the lock as you go. `get` releases the lock for you, even when the request stops waiting.
-->
> [!WARNING]
> `acquire`로 잠금을 획득하거나 `block`를 await하여 잠금을 획득한 경우, 직접 해제해야 합니다. 잠금을 드롭하거나 잠금을 보유한 상태에서 패닉이 발생해도 잠금은 해제되지 않으므로, 시간이 만료될 때까지 잠금이 유지됩니다. 잠금이 보호하는 작업보다 긴 시간을 선택하거나 작업을 진행하면서 잠금을 [refresh](#refreshing-locks)하세요. `get`는 요청이 대기를 중단하더라도 잠금을 대신 해제합니다.

<!-- To protect a [database transaction](database.md#transactions) with a lock, take the lock first and run the transaction inside it, so the lock is released only after the commit. -->
[database transaction](database.md#transactions)을 잠금으로 보호하려면 먼저 잠금을 획득하고 그 안에서 트랜잭션을 실행하여 커밋 이후에만 잠금이 해제되도록 하세요.

<a name="managing-locks-across-processes"></a>
<!-- ### Managing locks across processes -->
### Managing locks across processes

<!-- Sometimes you take a lock in one process and release it in another. For example, a handler may take a lock and dispatch a [queued job](queues.md) that releases the lock when it finishes. This handler passes the lock's `owner` token to the `ProcessPodcast` job below: -->
한 프로세스에서 잠금을 획득하고 다른 프로세스에서 해제하는 경우도 있습니다. 예를 들어, 핸들러가 잠금을 획득하고 완료 시 잠금을 해제하는 [queued job](queues.md)을 디스패치할 수 있습니다. 이 핸들러는 잠금의 `owner` 토큰을 아래의 `ProcessPodcast` 작업에 전달합니다:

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

<!-- In the job, restore the lock with the token and release it: -->
작업에서 토큰으로 잠금을 복원하고 해제하세요:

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

<!-- To release a lock whoever holds it, call `force_release`. -->
누가 보유하고 있든 잠금을 해제하려면 `force_release`을 호출하세요.

<a name="refreshing-locks"></a>
<!-- ### Refreshing locks -->
### Refreshing locks

<!-- For long work, take a short lock and extend it as the work makes progress, rather than guessing a long time up front. `refresh` extends the lock by its original time from now, and returns `false` when the lock has expired or someone else holds it: -->
오래 걸리는 작업의 경우, 처음부터 긴 시간을 추측해서 정하기보다는 짧은 잠금을 획득하고 작업이 진행됨에 따라 연장하세요. `refresh`는 현재 시점부터 원래 설정된 시간만큼 잠금을 연장하며, 잠금이 만료되었거나 다른 주체가 보유하고 있으면 `false`를 반환합니다:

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

<!-- A restored lock has no time of its own, so refresh it with `refresh_for(1.minute())`. -->
복원된 잠금에는 자체적으로 설정된 시간이 없으므로 `refresh_for(1.minute())`로 갱신하세요.

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- The cache writes a `debug` [log line](logging.md#framework-log-lines) on the `laravel::cache` target for each key it reads, writes, or removes. Each line has the store's name and the key, without the prefix. The cache never logs values. To see the lines, raise the cache's level: -->
캐시는 읽거나 쓰거나 제거하는 각 키에 대해 `laravel::cache` 대상에 `debug` [log line](logging.md#framework-log-lines)을 기록합니다. 각 줄에는 저장소 이름과 접두사를 제외한 키가 포함됩니다. 캐시는 값을 절대 로그에 기록하지 않습니다. 이 로그를 보려면 캐시의 레벨을 높이세요:

```ini
LOG_LEVEL=info,laravel::cache=debug
```

<!--
| Message | Written when |
| --- | --- |
| `Cache hit` | A read finds a value |
| `Cache missed` | A read finds no value |
| `Cache key written` | A value is stored |
| `Cache key forgotten` | A key is removed |
| `Cache flushed` | A store is flushed |
-->
| 메시지 | 기록 시점 |
| --- | --- |
| `Cache hit` | 읽기 작업에서 값을 찾았을 때 |
| `Cache missed` | 읽기 작업에서 값을 찾지 못했을 때 |
| `Cache key written` | 값이 저장될 때 |
| `Cache key forgotten` | 키가 제거될 때 |
| `Cache flushed` | 저장소가 비워질 때 |

<a name="custom-drivers"></a>
<a name="several-stores-one-driver"></a>
<!-- ## Custom drivers -->
## Custom drivers

<!-- To keep values in a backend that Laravel has no driver for, such as Memcached, write a driver. A driver is a type that implements `laravel::cache::Store`, which keeps encoded string values by key. The cache handles serialization, prefixes, lifetimes, and logging for you: -->
Memcached처럼 Laravel이 드라이버를 제공하지 않는 백엔드에 값을 저장하려면 드라이버를 작성하세요. 드라이버는 `laravel::cache::Store`을 구현하는 타입으로, 인코딩된 문자열 값을 키별로 저장합니다. 캐시는 직렬화, 접두사, 유효 기간, 로깅을 대신 처리합니다:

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

<!-- Locks and [rate limiting](rate-limiting.md) are optional. A store supports locks by implementing the five lock methods, from `acquire_lock` to `lock_owner`, and rate limiting by implementing `compare_and_swap`. -->
잠금과 [rate limiting](rate-limiting.md)은 선택 사항입니다. 저장소는 `acquire_lock`부터 `lock_owner`까지 다섯 가지 잠금 메서드를 구현하여 잠금을 지원하고, `compare_and_swap`을 구현하여 요청 빈도 제한을 지원합니다.

<!-- Register the driver by name in `src/app.rs`. Its factory creates the store the first time your application uses it: -->
`src/app.rs`에서 이름으로 드라이버를 등록하세요. 애플리케이션이 처음 사용할 때 팩토리가 저장소를 생성합니다:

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

<!-- A package registers its driver the same way, in its [service provider's](providers.md) `register` method. Then define a store that uses the driver in `src/config/cache.rs`, and select it: -->
패키지도 [service provider's](providers.md)의 `register` 메서드에서 같은 방식으로 드라이버를 등록합니다. 그런 다음 `src/config/cache.rs`에서 해당 드라이버를 사용하는 저장소를 정의하고 선택하세요:

```rust
cache.add_store("memcached", StoreConfig::custom("memcached"));
```

```ini
CACHE_STORE=memcached
```

<!-- When several stores use one driver with different settings, such as two Memcached servers, give each store its own settings with `StoreConfig::custom("memcached").settings(..)`, and read them in the factory with `definition.settings::<T>()`. -->
두 개의 Memcached 서버처럼 여러 저장소가 서로 다른 설정으로 하나의 드라이버를 사용하는 경우, `StoreConfig::custom("memcached").settings(..)`으로 각 저장소에 고유한 설정을 지정하고 팩토리에서 `definition.settings::<T>()`으로 해당 설정을 읽으세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that use [`for_testing`](testing.md#configuring-your-tests), as the skeleton's do, use the `memory` store. Each test gets its own application, so each test starts with an empty cache, and you may use the cache in a test as you do in your application: -->
스켈레톤의 테스트처럼 [`for_testing`](testing.md#configuring-your-tests)을 사용하는 테스트는 `memory` 저장소를 사용합니다. 각 테스트에는 자체 애플리케이션이 제공되므로 각 테스트는 빈 캐시로 시작하며, 애플리케이션에서와 같은 방식으로 테스트에서도 캐시를 사용할 수 있습니다:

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

<!-- Values expire on the application's clock, so to test what happens once a value expires, [travel in time](testing.md#time-travel) rather than wait. -->
값은 애플리케이션의 시계를 기준으로 만료되므로, 값이 만료된 후 어떤 일이 일어나는지 테스트하려면 기다리는 대신 [travel in time](testing.md#time-travel)을 사용하세요.
