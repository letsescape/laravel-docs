<!-- # Cache -->
# Cache

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The database store](#the-database-store)
    - [The Redis store](#the-redis-store)
    - [Failing over](#failing-over)
    - [Defining your own stores](#defining-your-own-stores)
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

<!-- Some of the work your application performs can be slow or expensive, such as generating a multi-second report or calling a rate-limited external API. When that data doesn't change on every request, you can cache it for a period of time so subsequent requests read the stored value instead of repeating the work. -->
수 초가 걸리는 보고서 생성이나 호출 횟수가 제한된 외부 API 호출처럼 애플리케이션의 일부 작업은 느리거나 비용이 많이 들 수 있습니다. 데이터가 요청마다 바뀌지 않는다면 일정 시간 캐시해 이후 요청에서 같은 작업을 반복하지 않고 저장된 값을 읽도록 할 수 있습니다.

<!-- Laravel provides a single, unified API across every cache backend, allowing you to start with the in-memory store and move to a database or Redis without changing your application code. For example, this dashboard handler counts users at most once every 10 minutes: -->
Laravel은 모든 캐시 백엔드에 통일된 API를 제공하므로 인메모리 저장소로 시작하고 애플리케이션 코드를 바꾸지 않고 데이터베이스나 Redis로 옮길 수 있습니다. 예를 들어 다음 대시보드 핸들러는 최대 10분에 한 번만 사용자 수를 셉니다.

```rust
use laravel::cache;
use laravel::prelude::*;

use crate::models::User;

pub async fn show() -> laravel::Result<String> {
    let users: u64 = cache::remember("users:count", 10.minutes(), async || {
        User::query().count().await
    })
    .await?;

    Ok(format!("{users} users"))
}
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The `CACHE_STORE` environment variable selects the default store used by the functions in `laravel::cache`. Laravel includes several built-in stores: -->
`CACHE_STORE` 환경 변수는 `laravel::cache` 함수가 사용할 기본 저장소를 선택합니다. Laravel은 여러 내장 저장소를 제공합니다.

<!--
| Store | Storage |
| --- | --- |
| `memory` | In each process's memory for the lifetime of the process. Laravel uses it when `CACHE_STORE` isn't set. |
| `database` | In a shared [database](database.md) table configured for [the database store](#the-database-store). |
| `redis` | In a shared [Redis](redis.md) server configured for [the Redis store](#the-redis-store). |
| `failover` | In the `database` store, falling back to `memory` when [failing over](#failing-over). |
| `discard` | Nowhere. Every read misses, effectively disabling caching. |
-->
| 저장소 | 저장 방식 |
| --- | --- |
| `memory` | 각 프로세스의 수명 동안 해당 프로세스의 메모리에 저장됩니다. Laravel은 `CACHE_STORE`이 설정되지 않은 경우 이 저장소를 사용합니다. |
| `database` | [the database store](#the-database-store)용으로 구성된 공유 [database](database.md) 테이블에 저장됩니다. |
| `redis` | [the Redis store](#the-redis-store)용으로 구성된 공유 [Redis](redis.md) 서버에 저장됩니다. |
| `failover` | `database` 저장소에 저장하며, [failing over](#failing-over)인 경우 `memory`로 대체합니다. |
| `discard` | 저장하지 않음. 모든 읽기에서 캐시 미스가 발생하여 사실상 캐싱이 비활성화됩니다. |

<!-- New applications use the `database` store, so every process and server shares cached data: -->
새 애플리케이션은 모든 프로세스와 서버가 캐시 데이터를 공유하도록 `database` 저장소를 사용합니다.

```ini
CACHE_STORE=database
```

<!-- The `memory` store works well when your application runs on a single server and doesn't need its cache to survive a restart. -->
`memory` 저장소는 애플리케이션이 단일 서버에서 실행되고 재시작 후에도 캐시를 유지할 필요가 없을 때 적합합니다.

<!-- `CACHE_PREFIX` is prepended to every cache key so multiple applications sharing a store don't collide. It defaults to a prefix derived from your application's name, like `my_app_cache_`. -->
`CACHE_PREFIX`는 모든 캐시 키 앞에 추가되어 저장소를 공유하는 여러 애플리케이션 간의 충돌을 방지합니다. 기본값은 `my_app_cache_`처럼 애플리케이션 이름에서 파생된 접두사입니다.

<a name="the-database-store"></a>
<!-- ### The database store -->
### The database store

<!-- The `database` store keeps cached values in a `cache` table and [atomic locks](#atomic-locks) in a `cache_locks` table. New applications create both tables in their `create_cache_table` migration, which holds only the `cache::tables!` macro: -->
`database` 저장소는 캐시 값을 `cache` 테이블에, [atomic locks](#atomic-locks)를 `cache_locks` 테이블에 저장합니다. 새 애플리케이션은 `cache::tables!` 매크로만 담은 `create_cache_table` 마이그레이션에서 두 테이블을 생성합니다.

```rust
// database/migrations/0001_01_01_000001_create_cache_table.rs
laravel::cache::tables!();
```

<!-- Run your migrations before using the `database` store: -->
`database` 저장소를 사용하기 전에 마이그레이션을 실행하세요.

```shell
laravel migrate
```

<!-- By default, the `database` store uses your default database connection. You may point it at another connection or table using `DB_CACHE_CONNECTION` and `DB_CACHE_TABLE`, and customize locks independently with `DB_CACHE_LOCK_CONNECTION` and `DB_CACHE_LOCK_TABLE`. If you rename a table, replace the macro with the migration it stands for and change the table names to match: -->
기본적으로 `database` 스토어는 기본 데이터베이스 연결을 사용합니다. `DB_CACHE_CONNECTION` 및 `DB_CACHE_TABLE`를 사용하여 다른 연결이나 테이블을 지정하고, `DB_CACHE_LOCK_CONNECTION` 및 `DB_CACHE_LOCK_TABLE`로 잠금을 별도로 설정할 수 있습니다. 테이블 이름을 변경하는 경우 매크로를 해당 마이그레이션으로 대체하고 테이블 이름을 일치하도록 변경합니다:

```rust
// database/migrations/0001_01_01_000001_create_cache_table.rs
use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("cache", |table| {
            table.string("key").primary();
            table.medium_text("value");
            table.timestamp("expiration").index();
        })
        .await?;

    tx.schema()
        .create("cache_locks", |table| {
            table.string("key").primary();
            table.string("owner");
            table.timestamp("expiration").index();
        })
        .await
}
```

<!-- Laravel automatically prunes expired rows roughly once an hour, so no scheduled task is required. To prune expired entries immediately, run `cache:prune` (passing an optional store name to target a specific store): -->
Laravel은 만료된 행을 약 한 시간에 한 번 자동으로 정리하므로 예약된 작업이 필요하지 않습니다. 만료된 항목을 즉시 정리하려면 `cache:prune`을 실행합니다. 특정 스토어를 대상으로 하려면 선택적으로 스토어 이름을 전달합니다:

```shell
laravel cache:prune
laravel cache:prune reports
```

<!--
> [!NOTE]
> Inside a [database transaction](database.md#transactions) on the store's connection, cache writes participate in the transaction and roll back if the transaction fails. To keep cache writes independent of your transactions, assign the cache store a separate connection via `DB_CACHE_CONNECTION`.
-->
> [!NOTE]
> 저장소 연결의 [database transaction](database.md#transactions) 내에서 캐시 쓰기는 트랜잭션에 참여하며, 트랜잭션이 실패하면 롤백됩니다. 캐시 쓰기를 트랜잭션과 독립적으로 유지하려면 `DB_CACHE_CONNECTION`를 통해 캐시 저장소에 별도의 연결을 할당하세요.

<a name="the-redis-store"></a>
<!-- ### The Redis store -->
### The Redis store

<!-- The `redis` store keeps cached values on the `cache` [Redis connection](redis.md#configuration) and locks on the `default` connection. It is also fully compatible with Valkey, including managed Laravel Valkey on [Laravel Cloud](https://laravel.com/cloud). After enabling Laravel's `redis` Cargo feature (covered in the [Redis guide](redis.md)), select the `redis` store in your `.env` file: -->
`redis` 저장소는 캐시 값을 `cache` [Redis connection](redis.md#configuration)에, 잠금을 `default` 연결에 저장합니다. [Laravel Cloud](https://laravel.com/cloud)의 관리형 Laravel Valkey를 포함해 Valkey와도 완전히 호환됩니다. [Redis guide](redis.md)에 따라 Laravel의 `redis` Cargo 기능을 활성화한 뒤 `.env`에서 `redis` 저장소를 선택하세요.

```ini
CACHE_STORE=redis
```

<!-- Use `REDIS_CACHE_CONNECTION` and `REDIS_CACHE_LOCK_CONNECTION` if you want to route values or locks to different Redis connections. Redis expires keys automatically, so no pruning is needed. -->
값이나 잠금을 다른 Redis 연결로 라우팅하려면 `REDIS_CACHE_CONNECTION`와 `REDIS_CACHE_LOCK_CONNECTION`를 사용하세요. Redis는 키를 자동으로 만료시키므로 정리 작업이 필요하지 않습니다.

<!--
> [!WARNING]
> Flushing the `redis` store deletes every key in that connection's Redis database, regardless of prefix. Keep the `cache` connection on its own Redis database, as the default configuration does. When values and locks share a database (for example, on a [cluster](redis.md#clusters)), a cached value and a lock with the same name share the same Redis key, so give them distinct names.
-->
> [!WARNING]
> `redis` 저장소를 비우면 접두사와 관계없이 해당 연결의 Redis 데이터베이스에 있는 모든 키가 삭제됩니다. 기본 구성과 마찬가지로 `cache` 연결이 전용 Redis 데이터베이스를 사용하도록 유지하세요. 값과 잠금이 데이터베이스를 공유하는 경우(예: [cluster](redis.md#clusters)에서), 이름이 같은 캐시된 값과 잠금은 동일한 Redis 키를 공유하므로 서로 다른 이름을 지정하세요.

<a name="failing-over"></a>
<!-- ### Failing over -->
### Failing over

<!-- If your primary cache store becomes unavailable, requests that read or write the cache will fail unless you configure failover. A `failover` store tries a list of stores in order, falling back to the next store whenever an operation fails. The built-in `failover` store tries `database` first, then `memory`: -->
주 캐시 저장소를 사용할 수 없으면 장애 조치를 설정하지 않은 한 캐시를 읽거나 쓰는 요청은 실패합니다. `failover` 저장소는 목록 순서대로 저장소를 시도하고 작업이 실패할 때 다음 저장소로 전환합니다. 내장 `failover` 저장소는 `database`를 먼저 시도하고 다음으로 `memory`를 사용합니다.

```ini
CACHE_STORE=failover
```

<!-- To fail over between other stores, [define a custom `failover` store](#defining-your-own-stores): -->
다른 저장소 간에 장애 조치하려면 [define a custom `failover` store](#defining-your-own-stores)를 참고해 직접 정의하세요.

```rust
cache.add_store("failover", StoreConfig::failover(["redis", "database"]));
```

<!-- Laravel logs a warning whenever a store starts failing. Values are not copied between stores during failover, and [atomic locks](#atomic-locks) never fail over: locks always target the first store in the list so locking fails cleanly while that store is down. -->
Laravel은 저장소에서 실패가 시작될 때마다 경고를 기록합니다. 장애 조치 중 저장소 간에 값은 복사되지 않으며 [atomic locks](#atomic-locks)는 장애 조치하지 않습니다. 잠금은 항상 목록의 첫 번째 저장소를 사용하므로 해당 저장소가 중단되면 잠금 획득도 명확히 실패합니다.

<a name="defining-your-own-stores"></a>
<!-- ### Defining your own stores -->
### Defining your own stores

<!-- Most applications only need the built-in stores. When you need an additional store, like a dedicated table for cached reports, create a `src/config/cache.rs` [configuration file](configuration.md#config-files) starting from `Cache::from_env` and add your store: -->
대부분의 애플리케이션에는 기본 제공 저장소만 있으면 됩니다. 캐시된 보고서 전용 테이블과 같은 추가 저장소가 필요하면 `Cache::from_env`를 기반으로 `src/config/cache.rs` [configuration file](configuration.md#config-files)를 만들고 저장소를 추가하세요:

```rust
// src/config/cache.rs
use laravel::config::cache::{Cache, DatabaseStore};
use laravel::config::{self, Env};

#[config::section]
fn cache(env: &Env) -> Cache {
    let mut cache = Cache::from_env(env);

    cache.add_store(
        "reports",
        DatabaseStore::new()
            .connection("reporting")
            .table("report_cache"),
    );

    cache
}
```

<!-- Register the module in `src/config/mod.rs`: -->
`src/config/mod.rs`에 모듈을 등록하세요.

```rust
mod cache;
```

<!-- You can then access the store by name using `cache::store("reports")`. -->
이제 `cache::store("reports")`로 저장소 이름을 지정해 접근할 수 있습니다.

<a name="using-the-cache"></a>
<!-- ## Using the cache -->
## Using the cache

<!-- The top-level functions in `laravel::cache` operate on your default cache store. To interact with another store, call `cache::store` with the store's name; it returns a repository with the same methods: -->
`laravel::cache`의 최상위 함수는 기본 캐시 저장소에서 동작합니다. 다른 저장소를 사용하려면 이름을 지정해 `cache::store`를 호출하세요. 같은 메서드를 제공하는 저장소 객체를 반환합니다.

```rust
use laravel::cache;

let report: Option<String> = cache::store("reports")?.get("monthly").await?;
```

<!-- You may use the cache from handlers, middleware, console commands, queued jobs, and anywhere else your application runs. If you spawn your own async task and want to access the cache inside it, use [`laravel::task::spawn`](tasks.md#spawned-tasks) rather than `tokio::spawn`. -->
핸들러, 미들웨어, 콘솔 명령어, 큐 잡 등 애플리케이션이 실행되는 곳 어디서든 캐시를 사용할 수 있습니다. 직접 생성한 비동기 태스크 안에서 캐시에 접근하려면 `tokio::spawn` 대신 [`laravel::task::spawn`](tasks.md#spawned-tasks)을 사용하세요.

<a name="retrieving-items"></a>
<!-- ### Retrieving items -->
### Retrieving items

<!-- Use `cache::get` to retrieve a value as the requested type. If the key is missing or expired, `get` returns `None`. You may check whether a key exists using `cache::has`: -->
`cache::get`으로 요청한 타입의 값을 가져오세요. 키가 없거나 만료됐으면 `get`은 `None`을 반환합니다. `cache::has`로 키 존재 여부를 확인할 수 있습니다.

```rust
use laravel::cache;

let name: Option<String> = cache::get("user:42:name").await?;

if cache::has("user:42:name").await? {
    // ...
}
```

<!-- To retrieve a value and immediately remove it from the cache, use `cache::pull`: -->
값을 가져온 직후 캐시에서 제거하려면 `cache::pull`을 사용하세요.

```rust
let token: Option<String> = cache::pull("invite:42").await?;
```

<!-- To fetch several keys in a single call, use `cache::many`, which returns values in the same order as the requested keys: -->
`cache::many`로 여러 키를 한 번에 가져오면 요청한 키와 같은 순서로 값을 반환합니다.

```rust
let names: Vec<Option<String>> = cache::many(["user:1:name", "user:2:name"]).await?;
```

<a name="retrieve-and-store"></a>
<!-- ### Retrieve and store -->
### Retrieve and store

<!-- Frequently, you'll want to read an item from the cache and compute it when it's missing. `cache::remember` handles both in one call: it returns the cached value if present, or runs your closure and stores the returned value for the given duration. For example, this caches published post titles for an hour: -->
캐시에서 항목을 읽고 없으면 계산하는 패턴은 자주 쓰입니다. `cache::remember`는 이를 한 번에 처리합니다. 값이 있으면 반환하고 없으면 클로저를 실행해 지정한 기간 동안 결과를 저장합니다. 예를 들어 다음 코드는 공개 게시물의 제목을 한 시간 캐시합니다.

```rust
use laravel::cache;
use laravel::prelude::*;

use crate::models::Post;

let titles: Vec<String> = cache::remember("posts:titles", 1.hour(), async || {
    Post::query()
        .filter(!Post::published_at.is_null())
        .pluck(Post::title)
        .await
})
.await?;
```

<!-- Because the closure returns a `laravel::Result`, you may use `?` inside it. If the closure returns an error, `remember` propagates the error without caching anything. -->
클로저는 `laravel::Result`를 반환하므로 안에서 `?`를 사용할 수 있습니다. 오류를 반환하면 `remember`는 아무것도 캐시하지 않고 오류를 전파합니다.

<!-- If several concurrent requests miss the cache at the same time, each runs the closure. When the work should only run once at a time, coordinate it with an [atomic lock](#atomic-locks). -->
여러 동시 요청에서 같은 시점에 캐시 미스가 발생하면 각각 클로저를 실행합니다. 한 번에 하나의 작업만 실행해야 한다면 [atomic lock](#atomic-locks)으로 조정하세요.

<a name="stale-while-revalidate"></a>
<!-- ### Stale while revalidate -->
### Stale while revalidate

<!-- With `remember`, the first request that sees an expired entry must wait while the closure recomputes it. For slow queries or API calls, `cache::flexible` avoids that latency spike by serving the stale value immediately while refreshing it in the background. Pass both the fresh duration and the total grace duration: -->
`remember`를 사용하면 만료 항목을 처음 읽은 요청은 클로저의 재계산을 기다려야 합니다. 느린 쿼리나 API 호출에는 `cache::flexible`을 사용하면 이전 값을 즉시 반환하고 백그라운드에서 갱신해 지연 급증을 피할 수 있습니다. 최신 상태로 취급할 기간과 전체 유예 기간을 전달하세요.

```rust
use laravel::cache;
use laravel::prelude::*;

use crate::models::Post;

let posts: u64 = cache::flexible("posts:count", 5.minutes(), 10.minutes(), async || {
    Post::query().count().await
})
.await?;
```

<!-- For the first 5 minutes, `flexible` returns the cached value directly. Between 5 and 10 minutes, it returns the stale value immediately while [managed background work](tasks.md#managed-background-work) recomputes the fresh value so the request doesn't block. After 10 minutes, the entry expires and the next request recomputes it inline like `remember`. -->
처음 5분간 `flexible`은 캐시 값을 바로 반환합니다. 5분부터 10분 사이에는 이전 값을 즉시 반환하고 [managed background work](tasks.md#managed-background-work)가 새 값을 계산하므로 요청이 대기하지 않습니다. 10분 후 항목이 만료되면 다음 요청에서 `remember`처럼 인라인으로 재계산합니다.

<!-- Because the closure may execute after the HTTP response is sent, move or clone any captured data into the closure. -->
클로저는 HTTP 응답을 보낸 뒤 실행될 수 있으므로 캡처할 데이터를 클로저 안으로 이동하거나 복제하세요.

<a name="storing-items"></a>
<!-- ### Storing items -->
### Storing items

<!-- Use `cache::put` to store a value for a given lifetime. Every cached item requires an expiration duration, so give values that rarely change a longer lifetime: -->
`cache::put`으로 지정한 수명 동안 값을 저장하세요. 모든 캐시 항목에는 만료 기간이 필요하므로 드물게 변경되는 값에는 긴 수명을 지정하세요.

```rust
use laravel::cache;
use laravel::prelude::*;
use serde_json::json;

cache::put("user:42:name", "Taylor", 10.minutes()).await?;

cache::put("settings", json!({ "theme": "dark" }), 1.day()).await?;
```

<!-- Values are serialized as JSON, so you may store any type implementing `Serialize` and read it back as any type implementing `Deserialize`. If `get` finds a stored value that cannot deserialize into the requested type, it returns an error rather than `None`. By contrast, `remember` and `flexible` treat incompatible cached values as a miss and recompute them, so deploys that change a struct's shape recover gracefully. -->
값은 JSON으로 직렬화되므로 `Serialize`를 구현한 타입을 저장하고 `Deserialize`를 구현한 타입으로 읽을 수 있습니다. 저장된 값을 요청한 타입으로 역직렬화할 수 없으면 `get`은 `None` 대신 오류를 반환합니다. 반면 `remember`와 `flexible`은 호환되지 않는 값을 캐시 미스로 처리하고 다시 계산하므로 구조체 형태를 바꾸는 배포에서도 정상적으로 복구됩니다.

<!-- Use `cache::add` to store a value only if the key does not already exist. The check and write happen atomically, returning `true` if the value was stored and `false` if another request beat it: -->
키가 아직 없을 때만 값을 저장하려면 `cache::add`를 사용하세요. 검사와 쓰기는 원자적으로 실행되며 저장하면 `true`, 다른 요청이 먼저 저장했다면 `false`를 반환합니다.

```rust
if cache::add("report:monthly:started", true, 10.minutes()).await? {
    // This request generates the report...
}
```

<!-- Use `cache::put_many` to store several key-value pairs with a shared lifetime, and `cache::touch` to extend an existing key's lifetime without rewriting its value: -->
여러 키-값 쌍을 같은 수명으로 저장하려면 `cache::put_many`를 사용하고, 값을 다시 쓰지 않고 기존 키의 수명을 늘리려면 `cache::touch`를 사용하세요.

```rust
cache::put_many([("user:1:name", "Taylor"), ("user:2:name", "Abigail")], 10.minutes()).await?;

cache::touch("report:monthly", 30.minutes()).await?;
```

<a name="counters"></a>
<!-- ### Counters -->
### Counters

<!-- Use `cache::increment_or_add` to increment an integer counter, creating it with the given initial amount and lifetime if it doesn't exist yet, and returning the new value. For example, this counts a client's requests within a one-minute window: -->
`cache::increment_or_add`는 정수 카운터를 증가시키고 새 값을 반환합니다. 아직 없으면 지정한 초기값과 수명으로 생성합니다. 예를 들어 다음 코드는 1분 동안 클라이언트의 요청 수를 셉니다.

```rust
use laravel::cache;
use laravel::prelude::*;

let hits = cache::increment_or_add("hits:203.0.113.7", 1, 1.minute()).await?;
```

<!-- `cache::increment` and `cache::decrement` adjust an existing counter without changing its expiration, returning `None` if the key does not exist: -->
`cache::increment`와 `cache::decrement`는 만료 시각을 바꾸지 않고 기존 카운터를 조정하며, 키가 없으면 `None`을 반환합니다.

```rust
let visits: Option<i64> = cache::increment("visits", 1).await?;
let remaining: Option<i64> = cache::decrement("credits", 1).await?;
```

<a name="removing-items"></a>
<!-- ### Removing items -->
### Removing items

<!-- Use `cache::forget` to remove a single key, or `cache::flush` to clear every entry in the store: -->
키 하나를 제거하려면 `cache::forget`, 저장소의 모든 항목을 비우려면 `cache::flush`를 사용하세요.

```rust
use laravel::cache;

cache::forget("user:42:name").await?;

cache::flush().await?;
```

<!-- You may also flush the default store, or a specific store by name, using the `cache:clear` command: -->
`cache:clear` 명령어로 기본 저장소나 이름을 지정한 특정 저장소를 비울 수도 있습니다.

```shell
laravel cache:clear
laravel cache:clear reports
```

<!-- Each running process keeps a separate `memory` store, so `cache:clear` cannot clear the in-memory cache of a running web server. Restart the server to clear a `memory` store instead. -->
실행 중인 프로세스마다 별도의 `memory` 저장소가 있으므로 `cache:clear`로 실행 중인 웹 서버의 인메모리 캐시를 비울 수는 없습니다. `memory` 저장소를 비우려면 서버를 재시작하세요.

<!--
> [!WARNING]
> Flushing ignores `CACHE_PREFIX`. Flushing a `database` store empties the entire cache table, including entries written by other applications sharing that table.
-->
> [!WARNING]
> 비우기 작업은 `CACHE_PREFIX`를 무시합니다. `database` 저장소를 비우면 해당 테이블을 공유하는 다른 애플리케이션이 작성한 항목을 포함하여 전체 캐시 테이블이 비워집니다.

<a name="memoizing-reads"></a>
<!-- ### Memoizing reads -->
### Memoizing reads

<!-- When a single request reads the same cache key multiple times (for example, a configuration value needed across several components), `cache::memo()` avoids redundant round trips to the store. It wraps the default store and keeps read results in memory for the remainder of the current request: -->
단일 요청에서 동일한 캐시 키를 여러 번 읽는 경우(예: 여러 컴포넌트에서 필요한 구성 값), `cache::memo()`는 저장소와의 중복 왕복 통신을 방지합니다. 기본 저장소를 감싸고 현재 요청이 끝날 때까지 읽기 결과를 메모리에 유지합니다:

```rust
use laravel::cache;

let cache = cache::memo()?;

let theme: Option<String> = cache.get("settings:theme").await?; // Reads the store...
let theme: Option<String> = cache.get("settings:theme").await?; // Served from memory...
```

<!-- To memoize another store, call `.memo()` on it: `cache::store("reports")?.memo()`. Writing or forgetting a key clears its memoized entry so the request always sees its own writes. -->
다른 저장소를 메모이제이션하려면 해당 저장소에서 `.memo()`을 호출하세요: `cache::store("reports")?.memo()`. 키에 값을 쓰거나 키를 삭제하면 해당 키의 메모이제이션된 항목이 지워지므로 요청은 항상 자신이 쓴 값을 읽게 됩니다.

<a name="atomic-locks"></a>
<!-- ## Atomic locks -->
## Atomic locks

<!-- Atomic locks let you coordinate distributed work so only one process executes a critical section at a time, like generating an expensive report requested by several users at once. Locks on the `database` and `redis` stores are shared across all processes and servers. Locks on the `memory` store only coordinate within a single process, and the `discard` store does not enforce locks. -->
원자적 잠금을 사용하면 여러 사용자가 동시에 요청한 비용이 많이 드는 보고서를 생성하는 작업처럼, 한 번에 하나의 프로세스만 임계 구역을 실행하도록 분산 작업을 조정할 수 있습니다. `database` 및 `redis` 저장소의 잠금은 모든 프로세스와 서버에서 공유됩니다. `memory` 저장소의 잠금은 단일 프로세스 내에서만 작업을 조정하며, `discard` 저장소는 잠금을 강제하지 않습니다.

<a name="managing-locks"></a>
<!-- ### Managing locks -->
### Managing locks

<!-- Call `cache::lock` with a lock name and a maximum duration to hold the lock. Calling `acquire` attempts to claim the lock immediately and returns `true` if successful: -->
잠금 이름과 최대 유지 시간을 지정해 `cache::lock`을 호출하세요. `acquire`는 즉시 잠금 획득을 시도하고 성공하면 `true`를 반환합니다.

```rust
use laravel::cache;
use laravel::prelude::*;

let lock = cache::lock("reports", 10.seconds())?;

if lock.acquire().await? {
    // Lock acquired for 10 seconds...

    lock.release().await?;
}
```

<!-- Alternatively, pass a closure to `get`. Laravel acquires the lock, runs your closure, and automatically releases the lock afterward, even if the closure returns an error. If another process already holds the lock, `get` returns `None` without running the closure: -->
또는 `get`에 클로저를 전달할 수 있습니다. Laravel은 잠금을 획득하고 클로저를 실행한 뒤 오류 반환 여부와 관계없이 자동으로 해제합니다. 다른 프로세스가 이미 잠금을 소유하면 `get`은 클로저를 실행하지 않고 `None`을 반환합니다.

```rust
let sent: Option<()> = cache::lock("invoices", 2.minutes())?
    .get(async || {
        // Send the invoices...

        Ok(())
    })
    .await?;
```

<!-- If the lock is unavailable, you may instruct Laravel to wait for a given number of seconds using `block`. If the lock cannot be acquired before the timeout expires, `block` fails with a `LockTimeout` error, which Laravel renders as a `423 Locked` response if returned from a handler: -->
잠금을 사용할 수 없다면 `block`으로 지정한 초만큼 기다리게 할 수 있습니다. 시간 내에 획득하지 못하면 `block`은 `LockTimeout` 오류로 실패하며, 핸들러가 이를 반환하면 Laravel은 `423 Locked` 응답으로 렌더링합니다.

```rust
let report: String = cache::lock("reports", 10.seconds())?
    .block(5.seconds())
    .get(async || {
        // Generate the report...

        Ok(String::from("..."))
    })
    .await?;
```

<!-- To handle a timeout yourself, await `block` directly and check the error with `is::<LockTimeout>()`: -->
시간 초과를 직접 처리하려면 `block`을 직접 기다린 뒤 `is::<LockTimeout>()`으로 오류를 확인하세요.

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

<!-- When protecting a [database transaction](database.md#transactions) with a lock, acquire the lock before starting the transaction so the lock is released only after the transaction commits. -->
잠금으로 [database transaction](database.md#transactions)을 보호하려면 트랜잭션 시작 전에 잠금을 획득해 커밋이 끝난 뒤에만 해제되도록 하세요.

<!--
> [!WARNING]
> Locks acquired via `acquire` or by awaiting `block` must be released explicitly with `release`. Dropping a lock or panicking does not release it, so it remains held until its duration expires. Choose a duration longer than the protected work, or [refresh](#refreshing-locks) the lock as work progresses. Using `get` releases the lock automatically, even if the request is cancelled.
-->
> [!WARNING]
> `acquire`을 통해 획득하거나 `block`을 await하여 획득한 잠금은 `release`으로 명시적으로 해제해야 합니다. 잠금을 드롭하거나 패닉이 발생해도 잠금은 해제되지 않으므로, 지속 시간이 만료될 때까지 유지됩니다. 보호할 작업보다 긴 지속 시간을 선택하거나, 작업이 진행되는 동안 잠금을 [refresh](#refreshing-locks)하세요. `get`을 사용하면 요청이 취소되더라도 잠금이 자동으로 해제됩니다.

<a name="managing-locks-across-processes"></a>
<!-- ### Managing locks across processes -->
### Managing locks across processes

<!-- Sometimes you need to acquire a lock in one process and release it in another, such as acquiring a lock in an HTTP handler and releasing it when a [queued job](queues.md) completes. Pass the lock's `owner` token to the job: -->
HTTP 핸들러에서 잠금을 획득하고 [queued job](queues.md)이 끝나면 해제하는 것처럼 프로세스 간에 잠금을 넘겨야 할 수 있습니다. 잡에 잠금의 `owner` 토큰을 전달하세요.

```rust
use laravel::cache;
use laravel::prelude::*;

use crate::jobs::ProcessPodcast;

pub async fn process(Params(podcast_id): Params<i64>) -> laravel::Result<Redirect> {
    let lock = cache::lock("processing", 2.minutes())?;

    if lock.acquire().await? {
        let owner = lock.owner().to_owned();

        ProcessPodcast { podcast_id, owner }.dispatch().await?;
    }

    Ok(Redirect::back())
}
```

<!-- Inside the job, restore the lock with the owner token and release it: -->
잡 안에서 소유자 토큰으로 잠금을 복원하고 해제하세요.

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

<!-- To release a lock regardless of its current owner, call `force_release`. -->
현재 소유자와 관계없이 잠금을 해제하려면 `force_release`를 호출하세요.

<a name="refreshing-locks"></a>
<!-- ### Refreshing locks -->
### Refreshing locks

<!-- For long-running tasks, acquire a short-lived lock and extend it as work progresses rather than guessing an overly long duration up front. `refresh` resets the lock's expiration to its original duration from the current time, returning `false` if the lock has already expired or is held by another owner: -->
오래 걸리는 태스크는 처음부터 지나치게 긴 시간을 추측하는 대신 수명이 짧은 잠금을 획득하고 작업하면서 연장하세요. `refresh`는 현재 시각부터 원래 유지 시간만큼 만료 시각을 재설정합니다. 이미 만료됐거나 다른 소유자가 보유 중이면 `false`를 반환합니다.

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

<!-- Because a restored lock does not know its original duration, extend it with `refresh_for(1.minute())` instead. -->
복원한 잠금은 원래 유지 시간을 모르므로 `refresh_for(1.minute())`로 연장하세요.

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- The cache writes a `debug` [log line](logging.md#framework-log-lines) under the `laravel::cache` target for every key it reads, writes, or removes. Each entry includes the store name and unprefixed key, without logging cached values. Enable these logs by raising the `laravel::cache` log level: -->
캐시는 읽기, 쓰기, 제거하는 키마다 `laravel::cache` 대상에 `debug` [log line](logging.md#framework-log-lines)을 기록합니다. 각 항목에는 저장소 이름과 접두사 없는 키가 포함되며 캐시 값은 기록하지 않습니다. `laravel::cache` 로그 수준을 올려 활성화하세요.

```ini
LOG_LEVEL=info,laravel::cache=debug
```

<!--
| Message | Written when |
| --- | --- |
| `Cache hit` | A read finds a value. |
| `Cache missed` | A read finds no value. |
| `Cache key written` | A value is stored. |
| `Cache key forgotten` | A key is removed. |
| `Cache flushed` | A store is flushed. |
-->
| 메시지 | 기록되는 시점 |
| --- | --- |
| `Cache hit` | 읽기 작업에서 값을 찾았을 때. |
| `Cache missed` | 읽기 시 값을 찾지 못했을 때. |
| `Cache key written` | 값이 저장될 때. |
| `Cache key forgotten` | 키가 제거될 때. |
| `Cache flushed` | 저장소가 비워질 때. |

<a name="custom-drivers"></a>
<!-- ## Custom drivers -->
## Custom drivers

<!-- To store cached values in a backend without a built-in driver, like Memcached, implement the `laravel::cache::Store` trait. Your driver only needs to store and retrieve encoded strings by key; Laravel handles JSON serialization, key prefixes, durations, and logging for you: -->
Memcached처럼 내장 드라이버가 없는 백엔드에 캐시된 값을 저장하려면 `laravel::cache::Store` 트레이트를 구현하세요. 드라이버는 키를 기준으로 인코딩된 문자열을 저장하고 조회하기만 하면 됩니다. Laravel이 JSON 직렬화, 키 접두사, 기간, 로깅을 처리합니다:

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

<!-- Support for atomic locks and [rate limiting](rate-limiting.md) is optional. To support locks on your custom store, also implement `acquire_lock`, `release_lock`, `force_release_lock`, `refresh_lock`, and `lock_owner` on `Store`. To support rate limiting, implement `compare_and_swap`: -->
원자적 잠금과 [rate limiting](rate-limiting.md) 지원은 선택 사항입니다. 직접 만든 저장소에서 잠금을 지원하려면 `Store`의 `acquire_lock`, `release_lock`, `force_release_lock`, `refresh_lock`, `lock_owner`도 구현하세요. 속도 제한은 `compare_and_swap`을 구현하세요.

```rust
async fn acquire_lock(&self, name: &str, owner: &str, ttl: Duration) -> laravel::Result<bool> {
    // Acquire the lock for `owner` until `ttl` elapses if it is currently free...
    todo!()
}

async fn release_lock(&self, name: &str, owner: &str) -> laravel::Result<bool> {
    // Release the lock only if `owner` holds it...
    todo!()
}

async fn force_release_lock(&self, name: &str) -> laravel::Result<()> {
    // Release the lock regardless of owner...
    todo!()
}

async fn refresh_lock(&self, name: &str, owner: &str, ttl: Duration) -> laravel::Result<bool> {
    // Extend an unexpired lock held by `owner` to `ttl` from now...
    todo!()
}

async fn lock_owner(&self, name: &str) -> laravel::Result<Option<String>> {
    // Return the current owner if the lock is held and unexpired...
    todo!()
}

async fn compare_and_swap(
    &self,
    key: &str,
    current: Option<&str>,
    new: String,
    ttl: Duration,
) -> laravel::Result<bool> {
    // Atomically store `new` for `ttl` only if the current value matches `current`...
    todo!()
}
```

<!-- Register your driver by name in `src/app.rs`. Laravel invokes the factory lazily the first time your application accesses a store using that driver: -->
`src/app.rs`에 이름으로 드라이버를 등록하세요. 애플리케이션이 해당 드라이버를 사용하는 저장소에 처음 접근하면 Laravel이 팩토리를 지연 호출합니다.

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

<!-- A package can register its driver inside its [service provider's](packages.md#service-providers) `register` method. Next, [define a store](#defining-your-own-stores) referencing your driver name and select it in `.env`: -->
패키지는 [service provider's](packages.md#service-providers) `register` 메서드에서 드라이버를 등록할 수 있습니다. 이어서 드라이버 이름을 참조하도록 [define a store](#defining-your-own-stores) 절에 따라 저장소를 정의하고 `.env`에서 선택하세요.

```rust
cache.add_store("memcached", StoreConfig::custom("memcached"));
```

```ini
CACHE_STORE=memcached
```

<!-- If multiple stores share one driver with different settings (for example, two Memcached servers), attach per-store settings with `StoreConfig::custom("memcached").settings(..)` and read them inside your factory via `definition.settings::<T>()`. -->
여러 저장소가 서로 다른 설정으로 하나의 드라이버를 공유하는 경우(예: Memcached 서버 두 대), `StoreConfig::custom("memcached").settings(..)`로 저장소별 설정을 추가하고 팩토리 내부에서 `definition.settings::<T>()`을 통해 해당 설정을 읽으세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store by default, as described in [configuring your tests](testing.md#configuring-your-tests). Each test runs with an isolated application and starts with an empty cache, so you can interact with the cache directly inside your tests: -->
[configuring your tests](testing.md#configuring-your-tests)에서 설명하듯 테스트는 기본적으로 `memory` 저장소를 사용합니다. 각 테스트는 격리된 애플리케이션과 빈 캐시로 시작하므로 테스트 안에서 캐시를 직접 사용할 수 있습니다.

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

<!-- Cache expirations follow the application's clock, so you can test expiration behavior using [time travel](testing.md#time-travel) instead of sleeping. -->
캐시 만료는 애플리케이션 시계를 따르므로 대기하는 대신 [time travel](testing.md#time-travel)로 만료 동작을 테스트할 수 있습니다.
