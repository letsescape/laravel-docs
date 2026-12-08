<!-- # Cache -->
# Cache

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The database store](#the-database-store)
    - [The Redis store](#the-redis-store)
    - [The failover store](#the-failover-store)
    - [Using several stores](#using-several-stores)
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
- [Cache stores of your own](#cache-stores-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Some of the work your application performs can be slow or expensive, such as generating a report that takes several seconds or calling an external API that limits how often you may call it. When that data doesn't change on every request, you may cache it for a while, so later requests read the stored value instead of repeating the work. -->
애플리케이션이 수행하는 작업 중에는 몇 초가 걸리는 보고서 생성이나 호출 빈도를 제한하는 외부 API 호출처럼 느리거나 비용이 많이 드는 작업이 있습니다. 데이터가 요청마다 바뀌지 않는다면 잠시 캐시하여 이후 요청이 작업을 반복하는 대신 저장된 값을 읽게 할 수 있습니다.

<!-- Laravel gives you one API for every cache store, so you may start with the in-memory store and move to a database or Redis without changing your application's code. For example, this dashboard handler counts the users at most once every 10 minutes: -->
Laravel은 모든 캐시 저장소에 동일한 API를 제공하므로 인메모리 저장소로 시작한 뒤 애플리케이션 코드를 바꾸지 않고 데이터베이스나 Redis로 옮길 수 있습니다. 예를 들어 다음 대시보드 핸들러는 10분에 최대 한 번 사용자 수를 계산합니다.

```go
package dashboard

import (
	"context"
	"fmt"
	"time"

	"go.laravel.com/cache"
	"go.laravel.com/db"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	users, err := cache.Remember(
		r,
		"users:count",
		10*time.Minute,
		func(ctx context.Context) (int, error) {
			return db.Table("users").Count(ctx)
		},
	)
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(fmt.Sprintf("%d users", users))
}
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The `CACHE_STORE` environment variable selects the default store that the `cache` package's functions use. Laravel includes several built-in stores: -->
`CACHE_STORE` 환경 변수는 `cache` 패키지의 함수가 사용할 기본 저장소를 선택합니다. Laravel에는 여러 내장 저장소가 있습니다.

<!--
| Store | Keeps values |
| --- | --- |
| `memory` | In each process's memory, for as long as the process runs. Laravel uses it when `CACHE_STORE` isn't set. |
| `database` | In a shared [database](database.md) table, as [the database store](#the-database-store) describes. |
| `redis` | On a shared [Redis](redis.md) server, as [the Redis store](#the-redis-store) describes. |
| `failover` | In the first of several stores that works, as [the failover store](#the-failover-store) describes. |
| `discard` | Nowhere. Every read misses, which turns caching off. |
-->
| 저장소 | 값 보관 |
| --- | --- |
| `memory` | 프로세스가 실행되는 동안 각 프로세스의 메모리에 보관됩니다. Laravel은 `CACHE_STORE`이 설정되지 않은 경우 이 저장소를 사용합니다. |
| `database` | [the database store](#the-database-store)에 설명된 대로 공유 [database](database.md) 테이블에 저장됩니다. |
| `redis` | [the Redis store](#the-redis-store)에 설명된 대로 공유 [Redis](redis.md) 서버에 보관합니다. |
| `failover` | [the failover store](#the-failover-store)에서 설명하는 대로, 여러 저장소 중 작동하는 첫 번째 저장소에 보관합니다. |
| `discard` | 어디에도 저장하지 않습니다. 모든 읽기에서 캐시 미스가 발생하므로 캐싱이 비활성화됩니다. |

<!-- New applications use the `database` store, so every process and server shares cached values, [locks](#atomic-locks), and [rate limits](rate-limiting.md): -->
새 애플리케이션은 `database` 저장소를 사용하므로 모든 프로세스와 서버가 캐시된 값, [locks](#atomic-locks), [rate limits](rate-limiting.md)를 공유합니다.

```ini
CACHE_STORE=database
```

<!-- The `memory` store works well while your application runs on a single server and doesn't need its cache to survive a restart. -->
`memory` 저장소는 애플리케이션이 단일 서버에서 실행되고 재시작 후에도 캐시를 유지할 필요가 없을 때 적합합니다.

<!-- Laravel puts `CACHE_PREFIX` in front of every cache key, so applications that share a store don't read each other's values. The prefix defaults to one built from your application's name (like `laravel_cache_`). -->
Laravel은 모든 캐시 키 앞에 `CACHE_PREFIX`를 붙이므로, 저장소를 공유하는 애플리케이션이 서로의 값을 읽지 않습니다. 접두사의 기본값은 애플리케이션 이름을 바탕으로 만들어집니다(예: `laravel_cache_`).

<a name="the-database-store"></a>
<!-- ### The database store -->
### The database store

<!-- The `database` store keeps cached values in a `cache` table and [atomic locks](#atomic-locks) in a `cache_locks` table. Your application's `create_cache_table` migration creates both tables using `cache.CreateTables(ctx)`, so run your migrations before you use the `database` store: -->
`database` 저장소는 캐시된 값을 `cache` 테이블에, [atomic locks](#atomic-locks)를 `cache_locks` 테이블에 보관합니다. 애플리케이션의 `create_cache_table` 마이그레이션이 `cache.CreateTables(ctx)`로 두 테이블을 생성하므로 `database` 저장소를 사용하기 전에 마이그레이션을 실행하세요.

```shell
laravel migrate
```

<!-- If you need to add the cache tables to an existing application, call `cache.CreateTables(ctx)` inside a [migration](migrations.md). It creates both tables using your configured table names (`DB_CACHE_TABLE` and `DB_CACHE_LOCK_TABLE`). -->
기존 애플리케이션에 캐시 테이블을 추가해야 한다면 [migration](migrations.md) 안에서 `cache.CreateTables(ctx)`를 호출하세요. 설정된 테이블 이름(`DB_CACHE_TABLE`과 `DB_CACHE_LOCK_TABLE`)으로 두 테이블을 생성합니다.

<!-- By default, the `database` store uses the database that `DATABASE_URL` names. You may give the tables other names with `DB_CACHE_TABLE` and `DB_CACHE_LOCK_TABLE`. To keep the cache on another database, add the database to [`cfg.Database.Connections`](database.md#defining-more-connections) and name it in `DB_CACHE_CONNECTION`. -->
기본적으로 `database` 저장소는 `DATABASE_URL`이 지정하는 데이터베이스를 사용합니다. `DB_CACHE_TABLE`과 `DB_CACHE_LOCK_TABLE`로 테이블 이름을 바꿀 수 있습니다. 캐시를 다른 데이터베이스에 보관하려면 [`cfg.Database.Connections`](database.md#defining-more-connections)에 데이터베이스를 추가하고 `DB_CACHE_CONNECTION`에 해당 이름을 지정하세요.

<!-- Locks live on the same database as cached values. If you'd like to keep locks on another database, add that database to `cfg.Database.Connections` as well and name it in `DB_CACHE_LOCK_CONNECTION`: -->
잠금은 캐시된 값과 같은 데이터베이스에 저장됩니다. 잠금을 다른 데이터베이스에 보관하려면 해당 데이터베이스도 `cfg.Database.Connections`에 추가하고 `DB_CACHE_LOCK_CONNECTION`에 이름을 지정하세요.

```ini
DB_CACHE_LOCK_CONNECTION=locks
```

<!-- Laravel deletes expired rows about once an hour, so no scheduled task is required. To delete expired rows right away, run `cache:prune`, passing an optional store name to prune that store instead of the default store: -->
Laravel은 약 한 시간에 한 번 만료된 행을 삭제하므로 예약 작업은 필요하지 않습니다. 만료된 행을 즉시 삭제하려면 `cache:prune`을 실행하세요. 선택적으로 저장소 이름을 전달하면 기본 저장소 대신 해당 저장소를 정리합니다.

```shell
laravel cache:prune
laravel cache:prune database
```

<!--
> [!NOTE]
> Inside a [database transaction](database.md#transactions) on the store's database, cache writes join the transaction and roll back if the transaction fails. To keep cache writes independent of your transactions, keep the cache on another database with `DB_CACHE_CONNECTION`. [Locks](#atomic-locks) don't join your transactions, so other requests see a lock as soon as you take it, and a rollback doesn't release it. On SQLite, which allows only one write at a time, locks do join the transaction, because a lock taken outside would wait for the transaction to end.
-->
> [!NOTE]
> 저장소 데이터베이스의 [database transaction](database.md#transactions) 내에서 캐시 쓰기는 트랜잭션에 참여하며, 트랜잭션이 실패하면 롤백됩니다. 캐시 쓰기를 트랜잭션과 독립적으로 유지하려면 `DB_CACHE_CONNECTION`를 사용하여 캐시를 다른 데이터베이스에 보관하세요. [Locks](#atomic-locks)는 트랜잭션에 참여하지 않으므로, 잠금을 획득하는 즉시 다른 요청에서 해당 잠금을 볼 수 있으며 롤백해도 잠금이 해제되지 않습니다. 한 번에 하나의 쓰기만 허용하는 SQLite에서는 잠금이 트랜잭션에 참여합니다. 트랜잭션 외부에서 잠금을 획득하려면 트랜잭션이 끝날 때까지 기다려야 하기 때문입니다.

<a name="the-redis-store"></a>
<!-- ### The Redis store -->
### The Redis store

<!-- The `redis` store keeps cached values on the `cache` [Redis connection](redis.md#configuration), which uses database 1 unless you set `REDIS_CACHE_DB`, and keeps locks on the `default` connection. It also works with Valkey, including managed Valkey on [Laravel Cloud](https://laravel.com/cloud). Once your Redis connections are configured, select the `redis` store in your `.env` file: -->
`redis` 저장소는 캐시된 값을 `cache` [Redis connection](redis.md#configuration)에 보관하고 잠금은 `default` 연결에 보관합니다. `REDIS_CACHE_DB`를 설정하지 않으면 해당 연결은 데이터베이스 1을 사용합니다. [Laravel Cloud](https://laravel.com/cloud)의 관리형 Valkey를 포함한 Valkey에서도 동작합니다. Redis 연결 설정을 마쳤으면 `.env` 파일에서 `redis` 저장소를 선택하세요.

```ini
CACHE_STORE=redis
```

<!-- If you'd like to send values or locks to other Redis connections, name them in `REDIS_CACHE_CONNECTION` and `REDIS_CACHE_LOCK_CONNECTION`. Redis expires keys on its own, so no pruning is needed. -->
값이나 잠금을 다른 Redis 연결에 보내려면 `REDIS_CACHE_CONNECTION`과 `REDIS_CACHE_LOCK_CONNECTION`에 해당 이름을 지정하세요. Redis가 자체적으로 키를 만료시키므로 정리는 필요하지 않습니다.

<!--
> [!WARNING]
> Flushing the `redis` store deletes every key in the `cache` connection's Redis database, whatever its prefix. Keep the `cache` connection on a Redis database of its own, as the default configuration does, and keep your own Redis keys in another database.
-->
> [!WARNING]
> `redis` 저장소를 플러시하면 접두사에 관계없이 `cache` 연결의 Redis 데이터베이스에 있는 모든 키가 삭제됩니다. 기본 설정처럼 `cache` 연결에는 전용 Redis 데이터베이스를 사용하고, 직접 사용하는 Redis 키는 다른 데이터베이스에 보관하세요.

<a name="the-failover-store"></a>
<!-- ### The failover store -->
### The failover store

<!-- If your primary cache store becomes unavailable, every request that reads or writes the cache fails with it. The `failover` store tries a list of stores in order, and moves on to the next store whenever an operation fails. `CACHE_FAILOVER_STORES` lists the stores, and defaults to `database,memory`: -->
기본 캐시 저장소를 사용할 수 없게 되면 캐시를 읽거나 쓰는 모든 요청도 실패합니다. `failover` 저장소는 목록의 저장소를 순서대로 시도하고 작업이 실패할 때마다 다음 저장소로 넘어갑니다. `CACHE_FAILOVER_STORES`는 저장소 목록을 지정하며 기본값은 `database,memory`입니다.

```ini
CACHE_STORE=failover
CACHE_FAILOVER_STORES=redis,database
```

<!-- Laravel logs a warning when a store starts failing. Values aren't copied between stores during failover, and [atomic locks](#atomic-locks) never fail over: locks always use the first store in the list, so taking a lock fails cleanly while that store is down. -->
저장소에서 오류가 발생하기 시작하면 Laravel이 경고를 기록합니다. 장애 조치 중에는 저장소 간에 값을 복사하지 않습니다. [atomic locks](#atomic-locks)는 절대 장애 조치되지 않습니다. 잠금은 항상 목록의 첫 번째 저장소를 사용하므로 해당 저장소가 중단된 동안에는 잠금 획득이 명확하게 실패합니다.

<a name="using-several-stores"></a>
<!-- ### Using several stores -->
### Using several stores

<!-- Most applications only need the store that `CACHE_STORE` selects. Sometimes you'll want a second store as well, for example keeping reports in the database while everything else is in Redis. Pass the store's name to `cache.Use`, which returns a `*cache.Cache` with a method for each function on this page: -->
대부분의 애플리케이션에는 `CACHE_STORE`가 선택하는 저장소만 있으면 됩니다. 때로는 두 번째 저장소도 필요할 수 있습니다. 예를 들어 보고서는 데이터베이스에 보관하고 나머지는 모두 Redis에 보관하는 경우입니다. 저장소 이름을 `cache.Use`에 전달하면 이 페이지의 각 함수에 해당하는 메서드를 갖춘 `*cache.Cache`가 반환됩니다:

```go
reports := cache.Use("database")

total, err := reports.Remember(
	r,
	"reports:total",
	time.Hour,
	func(ctx context.Context) (int, error) {
		return db.Table("orders").Count(ctx)
	},
)
```

<!-- `cache.Use` takes the name of any store in the [table of stores](#configuration), a [store of your own](#cache-stores-of-your-own), or a store that a [package](packages.md) added. Naming a store that doesn't exist, or the `database` store in an application without a database, panics when you call a method on it with a message that says what to fix. -->
`cache.Use`는 [table of stores](#configuration)에 있는 저장소, [store of your own](#cache-stores-of-your-own) 또는 [package](packages.md)가 추가한 저장소의 이름을 받습니다. 존재하지 않는 저장소를 지정하거나 데이터베이스가 없는 애플리케이션에서 `database` 저장소를 지정하면, 해당 저장소의 메서드를 호출할 때 수정할 내용을 알려주는 메시지와 함께 패닉이 발생합니다.

<a name="using-the-cache"></a>
<!-- ## Using the cache -->
## Using the cache

<!-- The `cache` package's functions (`Get`, `Remember`, and the rest) take a `context.Context` first and use the cache of the application that the context carries. In a handler, pass the request, `r`. A [queued job](queues.md), an [event listener](events.md), or a [console command](console.md) passes the `ctx` it receives, so the same caching code works in each of them. -->
`cache` 패키지의 함수(`Get`, `Remember` 등)는 첫 번째 인자로 `context.Context`를 받고, 해당 컨텍스트에 담긴 애플리케이션의 캐시를 사용합니다. 핸들러에서는 요청인 `r`를 전달하세요. [queued job](queues.md), [event listener](events.md) 또는 [console command](console.md)에서는 전달받은 `ctx`를 넘기므로, 각각에서 동일한 캐싱 코드를 사용할 수 있습니다.

<!-- If you'd like to use the cache in a goroutine that outlives the request, start the goroutine with [`r.Background`](context.md#background-work) and use the context it gives your function, rather than starting a goroutine of your own with `go`. -->
요청이 끝난 후에도 실행되는 고루틴에서 캐시를 사용하려면, `go`로 직접 고루틴을 시작하는 대신 [`r.Background`](context.md#background-work)로 고루틴을 시작하고 함수에 제공되는 컨텍스트를 사용하세요.

<a name="retrieving-items"></a>
<!-- ### Retrieving items -->
### Retrieving items

<!-- Use `cache.Get` to retrieve a value as the type you write in brackets. Go can't work out the type from a key, so the brackets are required. `Get` reports `false` when the key is missing or expired. You may check whether a key has a value using `cache.Has`: -->
대괄호 안에 지정한 타입으로 값을 조회하려면 `cache.Get`을 사용하세요. Go는 키로부터 타입을 추론할 수 없으므로 대괄호가 필요합니다. 키가 없거나 만료되면 `Get`은 `false`를 반환합니다. `cache.Has`로 키에 값이 있는지 확인할 수 있습니다.

```go
name, ok, err := cache.Get[string](r, "user:42:name")

cached, err := cache.Has(r, "user:42:name")
```

<!-- To retrieve a value and remove it from the cache in one call, use `cache.Pull`. For example, an invitation code should work only once: -->
한 번의 호출로 값을 조회하고 캐시에서 제거하려면 `cache.Pull`을 사용하세요. 예를 들어 초대 코드는 한 번만 사용할 수 있어야 합니다.

```go
code, ok, err := cache.Pull[string](r, "invitation:42:code")
```

<!-- To fetch several keys in a single call, use `cache.Many`. It returns a map from each key that has a value to that value, so a missing key is missing from the map: -->
한 번의 호출로 여러 키를 가져오려면 `cache.Many`를 사용하세요. 값이 있는 각 키를 해당 값에 매핑한 맵을 반환하므로 없는 키는 맵에도 포함되지 않습니다.

```go
names, err := cache.Many[string](r, "user:1:name", "user:2:name")
```

<a name="retrieve-and-store"></a>
<!-- ### Retrieve and store -->
### Retrieve and store

<!-- Frequently, you'll want to read a value from the cache and compute it when it's missing. `cache.Remember` handles both in one call: it returns the cached value if there is one, or calls your function and stores what the function returns for the given duration. For example, this caches the titles of your published posts for an hour: -->
캐시에서 값을 읽고 값이 없으면 계산해야 하는 경우가 많습니다. `cache.Remember`는 두 작업을 한 번의 호출로 처리합니다. 캐시된 값이 있으면 반환하고, 없으면 함수를 호출하여 그 반환값을 지정한 시간 동안 저장합니다. 예를 들어 다음 코드는 게시된 글의 제목을 한 시간 동안 캐시합니다.

```go
titles, err := cache.Remember(r, "posts:titles", time.Hour, func(ctx context.Context) ([]string, error) {
	return db.Table("posts").WhereNotNull("published_at").Pluck[string](ctx, "title")
})
```

<!-- If your function returns an error, `Remember` returns the error without caching anything. -->
함수가 오류를 반환하면 `Remember`는 아무것도 캐시하지 않고 오류를 반환합니다.

<!-- If several requests miss the cache at the same time, each of them calls the function. When the work should only run once at a time, coordinate it with an [atomic lock](#atomic-locks). -->
여러 요청에서 동시에 캐시 미스가 발생하면 각 요청이 함수를 호출합니다. 작업을 한 번에 하나만 실행해야 한다면 [atomic lock](#atomic-locks)으로 조율하세요.

<a name="stale-while-revalidate"></a>
<!-- ### Stale while revalidate -->
### Stale while revalidate

<!-- With `Remember`, the first request that finds an expired value must wait while your function recomputes it. For slow queries or API calls, `cache.Flexible` avoids that wait by serving the stale value right away while it refreshes the value in the background. Pass how long the value stays fresh, then how long Laravel may serve it in total: -->
`Remember`에서는 만료된 값을 처음 발견한 요청이 함수의 재계산을 기다려야 합니다. 느린 쿼리나 API 호출의 경우 `cache.Flexible`은 오래된 값을 즉시 제공하고 백그라운드에서 값을 갱신하여 이 대기 시간을 없앱니다. 값이 최신 상태로 유지되는 시간과 Laravel이 값을 제공할 수 있는 총시간을 순서대로 전달하세요.

```go
posts, err := cache.Flexible(
	r,
	"posts:count",
	5*time.Minute,
	10*time.Minute,
	func(ctx context.Context) (int, error) {
		return db.Table("posts").Count(ctx)
	},
)
```

<!-- For the first 5 minutes, `Flexible` returns the cached value directly. Between 5 and 10 minutes, it returns the stale value right away and calls your function in a new goroutine to replace it, so the request doesn't wait. After 10 minutes, the value expires, and the next request calls the function before `Flexible` returns, as `Remember` does. -->
처음 5분 동안 `Flexible`은 캐시된 값을 바로 반환합니다. 5분에서 10분 사이에는 오래된 값을 즉시 반환하고 새 고루틴에서 함수를 호출하여 교체하므로 요청이 기다리지 않습니다. 10분이 지나면 값이 만료되고, 다음 요청은 `Remember`와 마찬가지로 `Flexible`이 반환하기 전에 함수를 호출합니다.

<!-- Because the background call may finish after the response is sent, it receives a context that the end of the request doesn't cancel. Use that `ctx`, not the request, for the work inside your function. If the background call fails, Laravel logs the error and keeps serving the stale value. -->
백그라운드 호출은 응답을 보낸 뒤에 끝날 수도 있으므로 요청이 끝나도 취소되지 않는 컨텍스트를 받습니다. 함수 내부의 작업에는 요청 대신 해당 `ctx`를 사용하세요. 백그라운드 호출이 실패하면 Laravel은 오류를 기록하고 오래된 값을 계속 제공합니다.

<a name="storing-items"></a>
<!-- ### Storing items -->
### Storing items

<!-- Use `cache.Put` to store a value for a given lifetime. Every cached value needs a lifetime, so give values that rarely change a longer one: -->
지정한 수명 동안 값을 저장하려면 `cache.Put`을 사용하세요. 캐시하는 모든 값에는 수명이 필요하므로 거의 바뀌지 않는 값에는 긴 수명을 지정하세요.

```go
err := cache.Put(r, "user:42:name", "Taylor", 10*time.Minute)

err = cache.Put(r, "settings", map[string]string{"theme": "dark"}, 24*time.Hour)
```

<!-- Values are stored as JSON, so you may store anything that `encoding/json` can encode, and read it back as any type it decodes into. If `Get` finds a value that doesn't decode as the type you ask for, it returns an error rather than reporting `false`. By contrast, `Remember` and `Flexible` treat such a value as missing and compute it again, so a deploy that changes a struct's fields keeps working. -->
값은 JSON으로 저장되므로 `encoding/json`이 인코딩할 수 있는 모든 값을 저장하고, 디코딩할 수 있는 모든 타입으로 다시 읽을 수 있습니다. `Get`이 요청한 타입으로 디코딩할 수 없는 값을 찾으면 `false` 대신 오류를 반환합니다. 반면 `Remember`와 `Flexible`은 그런 값을 없는 것으로 처리하고 다시 계산하므로 구조체의 필드를 바꾸는 배포 후에도 계속 동작합니다.

<!-- Use `cache.Add` to store a value only if the key doesn't have one yet. Laravel checks and writes in one step, and `Add` reports `true` if it stored the value and `false` if another request got there first: -->
키에 아직 값이 없을 때만 저장하려면 `cache.Add`를 사용하세요. Laravel은 확인과 쓰기를 한 단계로 처리합니다. `Add`는 값을 저장했으면 `true`를, 다른 요청이 먼저 저장했으면 `false`를 반환합니다.

```go
started, err := cache.Add(r, "report:monthly:started", true, 10*time.Minute)
if err != nil {
	return web.Fail(err)
}
if started {
	// This request generates the report...
}
```

<!-- Use `cache.PutMany` to store several keys and values with a shared lifetime, and `cache.Touch` to give an existing key a new lifetime without rewriting its value. `Touch` reports whether the key had a value to touch: -->
여러 키와 값을 같은 수명으로 저장하려면 `cache.PutMany`를 사용하세요. 기존 키의 값을 다시 쓰지 않고 새 수명을 지정하려면 `cache.Touch`를 사용하세요. `Touch`는 수명을 갱신할 값이 키에 있었는지 반환합니다.

```go
err := cache.PutMany(r, map[string]any{
	"user:1:name": "Taylor",
	"user:2:name": "Abigail",
}, 10*time.Minute)

touched, err := cache.Touch(r, "report:monthly", 30*time.Minute)
```

<a name="counters"></a>
<!-- ### Counters -->
### Counters

<!-- Use `cache.IncrementOrAdd` to increment an integer counter and return its new value. If the counter doesn't exist yet, `IncrementOrAdd` creates it with the given amount and lifetime. For example, this counts a client's requests within a one-minute window: -->
정수 카운터를 증가시키고 새 값을 반환하려면 `cache.IncrementOrAdd`를 사용하세요. 카운터가 아직 없으면 `IncrementOrAdd`가 지정한 값과 수명으로 생성합니다. 예를 들어 다음 코드는 1분 구간 내 클라이언트의 요청 수를 셉니다.

```go
hits, err := cache.IncrementOrAdd(r, "hits:"+r.IP(), 1, time.Minute)
```

<!-- `cache.Increment` adjusts an existing counter without changing its lifetime, and reports `false` if the key doesn't exist. To decrement a counter, pass a negative amount: -->
`cache.Increment`는 수명을 바꾸지 않고 기존 카운터를 조정하며 키가 없으면 `false`를 반환합니다. 카운터를 감소시키려면 음수를 전달하세요.

```go
visits, ok, err := cache.Increment(r, "visits", 1)

remaining, ok, err := cache.Increment(r, "credits", -1)
```

<a name="removing-items"></a>
<!-- ### Removing items -->
### Removing items

<!-- Use `cache.Forget` to remove a single key, or `cache.Flush` to clear every value in the store: -->
키 하나를 제거하려면 `cache.Forget`을, 저장소의 모든 값을 지우려면 `cache.Flush`를 사용하세요.

```go
err := cache.Forget(r, "user:42:name")

err = cache.Flush(r)
```

<!-- You may also flush the default store, or a store by name, using the `cache:clear` command: -->
`cache:clear` 명령어로 기본 저장소나 이름을 지정한 저장소를 비울 수도 있습니다.

```shell
laravel cache:clear
laravel cache:clear database
```

<!-- Each running process keeps a `memory` store of its own, so `cache:clear` can't clear the `memory` store of a running web server. Restart the server to clear a `memory` store instead. -->
실행 중인 각 프로세스는 자체 `memory` 저장소를 유지하므로 `cache:clear`로 실행 중인 웹 서버의 `memory` 저장소를 지울 수는 없습니다. `memory` 저장소를 지우려면 서버를 재시작하세요.

<!--
> [!WARNING]
> Flushing ignores `CACHE_PREFIX`. Flushing a `database` store empties the entire cache table, including values written by other applications that share that table.
-->
> [!WARNING]
> 플러시는 `CACHE_PREFIX`을 무시합니다. `database` 저장소를 플러시하면 해당 테이블을 공유하는 다른 애플리케이션이 기록한 값을 포함하여 캐시 테이블 전체가 비워집니다.

<a name="memoizing-reads"></a>
<!-- ### Memoizing reads -->
### Memoizing reads

<!-- When a single request reads the same cache key several times (a settings value that a middleware, the layout, and the handler each need, for example), `cache.Memo` avoids the extra round trips to the store. It returns the default store with a memo, which keeps each value it reads in memory for the rest of the current request: -->
단일 요청에서 같은 캐시 키를 여러 번 읽는 경우(예를 들어 미들웨어, 레이아웃, 핸들러에서 각각 필요한 설정 값), `cache.Memo`을 사용하면 저장소와의 추가 왕복 통신을 피할 수 있습니다. 이는 메모가 연결된 기본 저장소를 반환하며, 이 메모는 읽은 각 값을 현재 요청이 끝날 때까지 메모리에 유지합니다:

```go
settings := cache.Memo()

theme, ok, err := settings.Get[string](r, "settings:theme") // Reads the store...
theme, ok, err = settings.Get[string](r, "settings:theme")  // Served from memory...
```

<!-- Every `cache.Memo()` in one request shares the same memo, so a middleware and a handler read the store once between them. To memoize another store, call `Memo` on it: `cache.Use("database").Memo()`. Writing or forgetting a key clears its memoized value, so the request always sees its own writes. -->
하나의 요청에 있는 모든 `cache.Memo()`은 같은 메모를 공유하므로, 미들웨어와 핸들러가 합쳐서 저장소를 한 번만 읽습니다. 다른 저장소에 메모이제이션을 적용하려면 해당 저장소에서 `Memo`을 호출하세요: `cache.Use("database").Memo()`. 키에 값을 쓰거나 키를 삭제하면 메모이제이션된 값이 지워지므로, 요청은 항상 자신이 쓴 값을 읽게 됩니다.

<a name="atomic-locks"></a>
<!-- ## Atomic locks -->
## Atomic locks

<!-- Atomic locks let you coordinate work so only one process runs a critical section at a time, like generating an expensive report that several users request at once. Locks on the `database` and `redis` stores are shared by every process and server. Locks on the `memory` store only coordinate within a single process, and the `discard` store doesn't enforce locks. -->
원자적 잠금을 사용하면 여러 사용자가 동시에 요청하는 비용이 많이 드는 보고서 생성과 같은 작업을 조율하여, 한 번에 하나의 프로세스만 임계 구역을 실행하도록 할 수 있습니다. `database` 및 `redis` 저장소의 잠금은 모든 프로세스와 서버에서 공유됩니다. `memory` 저장소의 잠금은 단일 프로세스 내에서만 작업을 조율하며, `discard` 저장소는 잠금을 강제하지 않습니다.

<a name="managing-locks"></a>
<!-- ### Managing locks -->
### Managing locks

<!-- Call `cache.Lock` with a lock name and the longest time to hold the lock. `Run` tries to acquire the lock, runs your function if it succeeds, and releases the lock automatically when the function returns or panics. In this example, a request that arrives while the report is being generated gets a message instead of generating the report a second time: -->
잠금 이름과 잠금을 유지할 최대 시간을 전달하여 `cache.Lock`을 호출하세요. `Run`은 잠금 획득을 시도하고, 성공하면 함수를 실행하며, 함수가 반환하거나 패닉이 발생하면 자동으로 잠금을 해제합니다. 이 예제에서는 보고서가 생성되는 동안 도착한 요청에 대해 보고서를 다시 생성하는 대신 메시지를 반환합니다:

```go
package reports

import (
	"context"
	"time"

	"go.laravel.com/cache"
	"go.laravel.com/web"
)

func Generate(r *web.Request) *web.Response {
	lock := cache.Lock("reports", 10*time.Second)

	acquired, err := lock.Run(r, func(ctx context.Context) error {
		// Generate the report...
		return nil
	})
	if err != nil {
		return web.Fail(err)
	}
	if !acquired {
		return web.Text("The report is already being generated.")
	}

	return web.Text("Report generated.")
}
```

<!-- If the lock is unavailable, you may wait for it with `BlockRun`, passing how long to wait and the function to run. If the lock can't be taken before the time runs out, `BlockRun` returns a `*cache.LockTimeoutError`, which Laravel renders as a `423 Locked` response when you pass it to `web.Fail`: -->
잠금을 사용할 수 없다면, 대기할 시간과 실행할 함수를 전달하여 `BlockRun`으로 잠금을 기다릴 수 있습니다. 시간이 만료되기 전에 잠금을 획득하지 못하면 `BlockRun`은 `*cache.LockTimeoutError`을 반환하며, 이를 `web.Fail`에 전달하면 Laravel은 `423 Locked` 응답으로 렌더링합니다:

```go
lock := cache.Lock("reports", 10*time.Second)
err := lock.BlockRun(r, 5*time.Second, func(ctx context.Context) error {
	// Lock acquired after waiting up to 5 seconds...
	return nil
})
if err != nil {
	return web.Fail(err)
}
```

<!-- To manage acquisition and release yourself, such as when [refreshing a lock](#refreshing-locks) or releasing it in another process, call `Acquire` or `Block` paired with `defer lock.Release(r)`. -->
[refreshing a lock](#refreshing-locks)하거나 다른 프로세스에서 잠금을 해제할 때처럼 획득과 해제를 직접 관리하려면, `Acquire` 또는 `Block`를 `defer lock.Release(r)`과 함께 호출하세요.

<!-- To handle a timeout yourself (to ask the user to try again later, for example), check the error with `errors.AsType`: -->
시간 초과를 직접 처리하려면(예를 들어 사용자에게 나중에 다시 시도하도록 요청하려면), `errors.AsType`으로 오류를 확인하세요:

```go
if _, ok := errors.AsType[*cache.LockTimeoutError](err); ok {
	// Unable to acquire the lock...
}
```

<!-- When protecting a [database transaction](database.md#transactions) with a lock, take the lock before you start the transaction, so the lock is released only after the transaction commits. -->
잠금으로 [database transaction](database.md#transactions)을 보호할 때는 트랜잭션을 시작하기 전에 잠금을 획득하여 트랜잭션이 커밋된 뒤에만 잠금이 해제되게 하세요.

<!--
> [!WARNING]
> When acquiring a lock manually with `Acquire` or `Block`, release every lock you take with `Release` (or prefer `Run` and `BlockRun`, which release automatically). A lock you don't release stays held until its time runs out, so choose a time longer than the work the lock protects, or [refresh](#refreshing-locks) the lock as the work progresses.
-->
> [!WARNING]
> `Acquire` 또는 `Block`로 락을 수동으로 획득할 때는 획득한 모든 락을 `Release`로 해제하세요(또는 자동으로 해제하는 `Run`와 `BlockRun`를 사용하는 것이 좋습니다). 해제하지 않은 락은 유효 시간이 만료될 때까지 유지되므로, 락이 보호하는 작업보다 긴 시간을 설정하거나 작업이 진행되는 동안 락에 [refresh](#refreshing-locks)를 사용하세요.

<a name="managing-locks-across-processes"></a>
<!-- ### Managing locks across processes -->
### Managing locks across processes

<!-- Sometimes you need to take a lock in one process and release it in another, like taking a lock in a handler and releasing it when a [queued job](queues.md) completes. `Owner` returns the token that identifies the lock's holder, so pass that token to the job: -->
때로는 한 프로세스에서 락을 획득하고 다른 프로세스에서 해제해야 합니다. 예를 들어 핸들러에서 락을 획득하고 [queued job](queues.md)가 완료되면 해제하는 경우입니다. `Owner`는 락 보유자를 식별하는 토큰을 반환하므로, 이 토큰을 작업에 전달하세요:

```go
package podcasts

import (
	"time"

	"go.laravel.com/cache"
	"go.laravel.com/queue"
	"go.laravel.com/web"

	"app/jobs"
)

func Process(r *web.Request) *web.Response {
	podcastID, err := r.PathInt("podcast")
	if err != nil {
		return web.Fail(err)
	}

	lock := cache.Lock("processing", 2*time.Minute)

	acquired, err := lock.Acquire(r)
	if err != nil {
		return web.Fail(err)
	}
	if acquired {
		job := jobs.ProcessPodcast{PodcastID: podcastID, Owner: lock.Owner()}

		if _, err := queue.Dispatch(r, job); err != nil {
			return web.Fail(err)
		}
	}

	return web.Back()
}
```

<!-- Inside the job, restore the lock with `cache.RestoreLock` and the owner token, and release it: -->
작업 내에서 `cache.RestoreLock`와 소유자 토큰으로 락을 복원하고 해제하세요:

```go
// jobs/process_podcast.go
package jobs

import (
	"context"

	"go.laravel.com/cache"
)

type ProcessPodcast struct {
	PodcastID int64
	Owner     string
}

func (j ProcessPodcast) Handle(ctx context.Context) error {
	// Process the podcast...

	_, err := cache.RestoreLock("processing", j.Owner).Release(ctx)

	return err
}
```

<!-- To release a lock regardless of its current owner, call `ForceReleaseLock`: -->
현재 소유자와 관계없이 락을 해제하려면 `ForceReleaseLock`를 호출하세요:

```go
err := cache.ForceReleaseLock(r, "processing")
```

<a name="refreshing-locks"></a>
<!-- ### Refreshing locks -->
### Refreshing locks

<!-- For long-running work, take a short lock and extend it as the work progresses rather than guessing a long time up front. `Refresh` extends the lock by its original lifetime from now, and reports `false` if another owner holds the lock: -->
오래 실행되는 작업의 경우, 처음부터 긴 시간을 추측해 설정하기보다는 유효 시간이 짧은 락을 획득하고 작업이 진행되는 동안 연장하세요. `Refresh`는 현재 시점부터 원래 유효 시간만큼 락을 연장하며, 다른 소유자가 락을 보유하고 있으면 `false`를 반환합니다:

```go
lock := cache.Lock("yearly-reports", time.Minute)

acquired, err := lock.Acquire(r)
if err != nil {
	return web.Fail(err)
}
if !acquired {
	return web.Text("The reports are already being generated.")
}
defer lock.Release(r)

for month := 1; month <= 12; month++ {
	refreshed, err := lock.Refresh(r)
	if err != nil {
		return web.Fail(err)
	}
	if !refreshed {
		return web.Text("Another process took over the reports.")
	}

	// Generate the month's report...
}
```

<!-- If the lock expired and nobody else took it in the meantime, `Refresh` takes it again and reports `true`. Another process could have done some of the work while the lock was free, so refresh before each step rather than after it. -->
락이 만료된 후 그사이에 다른 누구도 획득하지 않았다면, `Refresh`는 락을 다시 획득하고 `true`를 반환합니다. 락이 해제되어 있는 동안 다른 프로세스가 작업의 일부를 수행했을 수 있으므로, 각 단계가 끝난 후가 아니라 시작하기 전에 갱신하세요.

<!-- Because a restored lock doesn't know its original lifetime, extend it with `RefreshFor` instead (`RefreshFor(ctx, 2*time.Minute)`). -->
복원된 락은 원래 유효 시간을 알지 못하므로, 대신 `RefreshFor`로 연장하세요(`RefreshFor(ctx, 2*time.Minute)`).

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- The cache writes a `debug` [log](logging.md) line for every key it reads, writes, or removes. Each line includes the store's name and the key without `CACHE_PREFIX`, and leaves out cached values. A line written during a request carries the request's ID, so you may find every key one request read. Show these lines by setting the log level to `debug`: -->
캐시는 읽거나 쓰거나 제거하는 모든 키에 대해 `debug` [log](logging.md) 한 줄을 기록합니다. 각 줄에는 저장소 이름과 `CACHE_PREFIX`를 뺀 키가 포함되고 캐시된 값은 제외됩니다. 요청 중 기록된 줄에는 요청 ID가 포함되므로 하나의 요청이 읽은 모든 키를 찾을 수 있습니다. 로그 레벨을 `debug`로 설정하면 이 로그가 표시됩니다.

```ini
LOG_LEVEL=debug
```

<!--
| Message | Written when |
| --- | --- |
| `cache hit` | A read finds a value. |
| `cache missed` | A read finds no value. |
| `cache written` | A value is stored, or a counter changes. |
| `cache forgotten` | A key is removed. |
| `cache flushed` | A store is flushed. |
-->
| 메시지 | 기록되는 시점 |
| --- | --- |
| `cache hit` | 읽기 작업에서 값을 찾았을 때. |
| `cache missed` | 읽기 작업에서 값을 찾지 못했을 때. |
| `cache written` | 값이 저장되거나 카운터가 변경될 때. |
| `cache forgotten` | 키가 제거될 때. |
| `cache flushed` | 저장소가 플러시될 때. |

<a name="cache-stores-of-your-own"></a>
<!-- ## Cache stores of your own -->
## Cache stores of your own

<!-- To store cached values in a backend without a built-in store, like Memcached, implement the `cache.Store` interface. Your store only needs to keep bytes by key; Laravel handles JSON encoding, key prefixes, lifetimes, and logging for you: -->
Memcached처럼 기본 제공 저장소가 없는 백엔드에 캐시된 값을 저장하려면 `cache.Store` 인터페이스를 구현하세요. 저장소는 키별로 바이트를 보관하기만 하면 됩니다. Laravel이 JSON 인코딩, 키 접두사, 유효 기간, 로깅을 처리합니다:

```go
type Store interface {
	Get(ctx context.Context, key string) ([]byte, error)
	Put(ctx context.Context, key string, value []byte, ttl time.Duration) error
	CompareAndSwap(ctx context.Context, key string, old, value []byte, ttl time.Duration) (bool, error)
	Increment(ctx context.Context, key string, by int64) (int64, bool, error)
	Forget(ctx context.Context, key string) error
	Flush(ctx context.Context) error
	AcquireLock(ctx context.Context, name, owner string, ttl time.Duration) (bool, error)
	ReleaseLock(ctx context.Context, name, owner string) (bool, error)
	LockOwner(ctx context.Context, name string) (string, error)
}
```

<!-- Each method's doc comment says what the method must do. `CompareAndSwap` must check and write in one step, because `Add` and [rate limiting](rate-limiting.md) depend on it. If your backend can read and write several keys in one round trip, you may also implement the `GetMany` and `PutMany` methods of `cache.ManyStore`, and `cache.Many` and `cache.PutMany` will use them. If your backend keeps expired values until something deletes them, implement the `Prune` method of `cache.PruningStore`, and `cache:prune` will call it. -->
각 메서드의 문서 주석은 해당 메서드가 수행해야 할 작업을 설명합니다. `Add`와 [rate limiting](rate-limiting.md)이 의존하므로 `CompareAndSwap`은 확인과 쓰기를 한 단계로 수행해야 합니다. 백엔드가 한 번의 왕복으로 여러 키를 읽고 쓸 수 있다면 `cache.ManyStore`의 `GetMany`와 `PutMany` 메서드도 구현할 수 있습니다. 그러면 `cache.Many`와 `cache.PutMany`가 이를 사용합니다. 백엔드가 무언가 삭제할 때까지 만료된 값을 보관한다면 `cache.PruningStore`의 `Prune` 메서드를 구현하세요. `cache:prune`이 이를 호출합니다.

<!-- Register your store by name in the `Register` option of `bootstrap/app.go`. In this example, `stores` is a package of your own that holds the Memcached store: -->
`bootstrap/app.go`의 `Register` 옵션에서 저장소를 이름으로 등록하세요. 다음 예제의 `stores`는 Memcached 저장소를 담고 있는 직접 만든 패키지입니다.

```go
return laravel.Options{
	// ...

	Register: func(app *laravel.Registrar) error {
		app.CacheStore("memcached", stores.NewMemcachedStore(
			app.Env().String("MEMCACHED_ADDR", "127.0.0.1:11211"),
		))

		return nil
	},
}
```

<!-- A [package](packages.md#what-a-package-can-add) registers a store the same way inside its `Register` method with `app.CacheStore`. Next, select the store in your `.env` file: -->
[package](packages.md#what-a-package-can-add)는 `Register` 메서드 안에서 `app.CacheStore`로 같은 방식으로 저장소를 등록합니다. 그다음 `.env` 파일에서 저장소를 선택하세요.

```ini
CACHE_STORE=memcached
```

<!-- The name works everywhere else a store's name does, including `cache.Use("memcached")` and `CACHE_FAILOVER_STORES=memcached,memory`. A store with the name of a built-in store, like `redis`, replaces the built-in store. -->
이 이름은 `cache.Use("memcached")` 및 `CACHE_FAILOVER_STORES=memcached,memory`을 포함해 저장소 이름이 사용되는 모든 곳에서 사용할 수 있습니다. `redis`처럼 기본 제공 저장소와 이름이 같은 저장소는 해당 기본 제공 저장소를 대체합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store, as described in [configuring your tests](testing.md#configuring-your-tests). Each test runs with its own application and starts with an empty cache. `client.Context()` carries the test's application, so you may pass it to any function in the `cache` package inside your tests: -->
테스트는 [configuring your tests](testing.md#configuring-your-tests)의 설명대로 `memory` 저장소를 사용합니다. 각 테스트는 자체 애플리케이션으로 실행되며 빈 캐시로 시작합니다. `client.Context()`가 테스트의 애플리케이션을 담고 있으므로 테스트 안에서 `cache` 패키지의 모든 함수에 전달할 수 있습니다.

```go
package feature_test

import (
	"testing"

	"go.laravel.com/cache"

	"app/tests"
)

func TestReportsAreCached(t *testing.T) {
	client := tests.New(t)

	client.Get("/reports/monthly").AssertOK()

	cached, err := cache.Has(client.Context(), "report:monthly")
	if err != nil || !cached {
		t.Errorf("the monthly report isn't cached (%v)", err)
	}
}
```

<!-- Cached values expire on the application's clock, so you may test what happens once a value expires using [time travel](testing.md#time-travel) (`client.Travel(2 * time.Hour)`) instead of waiting. -->
캐시된 값은 애플리케이션의 시계를 기준으로 만료되므로, 기다리는 대신 [time travel](testing.md#time-travel)(`client.Travel(2 * time.Hour)`)을 사용하여 값이 만료된 후 어떤 일이 발생하는지 테스트할 수 있습니다.
