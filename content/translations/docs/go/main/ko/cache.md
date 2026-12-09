<!-- # Cache -->
# Cache

<!--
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
    - [Waiting for a lock](#waiting-for-a-lock)
    - [Managing locks across processes](#managing-locks-across-processes)
    - [Refreshing locks](#refreshing-locks)
- [Cache stores of your own](#cache-stores-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
-->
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
    - [Waiting for a lock](#waiting-for-a-lock)
    - [Managing locks across processes](#managing-locks-across-processes)
    - [Refreshing locks](#refreshing-locks)
- [Cache stores of your own](#cache-stores-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Some of the work your application does is slow, such as a report that takes seconds to compute, or a call to an API that limits how often you may call it. When the answer doesn't change on every request, you may cache it for a while, so later requests read the stored value instead of doing the work again. -->
애플리케이션이 수행하는 작업 중에는 계산에 몇 초가 걸리는 보고서나 호출 빈도가 제한된 API 호출처럼 느린 작업도 있습니다. 요청마다 결과가 바뀌지 않는다면 잠시 캐시해 두어, 이후 요청에서는 작업을 다시 수행하는 대신 저장된 값을 읽도록 할 수 있습니다.

<!-- Laravel gives you one API for every cache store, so you may start with the memory store and move to a database or Redis without changing your code. For example, this dashboard handler counts the users at most once every 10 minutes: -->
Laravel은 모든 캐시 저장소에 공통 API를 제공하므로, 메모리 저장소로 시작한 뒤 코드를 변경하지 않고 데이터베이스나 Redis로 옮길 수 있습니다. 예를 들어, 이 대시보드 핸들러는 10분마다 최대 한 번 사용자 수를 집계합니다:

```go
package dashboard

import (
	"context"
	"fmt"
	"time"

	"github.com/laravel/go-framework/cache"
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/web"
)

func Show(r *web.Request) *web.Response {
	users, err := cache.Remember(r, "users:count", 10*time.Minute, func(ctx context.Context) (int, error) {
		return db.Table("users").Count(ctx)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(fmt.Sprintf("%d users", users))
}
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The `CACHE_STORE` variable in your `.env` file chooses where the cache keeps its values. Laravel includes these stores: -->
`.env` 파일의 `CACHE_STORE` 변수는 캐시가 값을 보관할 위치를 선택합니다. Laravel에는 다음 저장소가 포함되어 있습니다:

<!--
| Store | Keeps values |
| --- | --- |
| `memory` | In each process's memory, for as long as the process runs. This is the default. |
| `database` | In a database table that every server shares, which you create as [the database store](#the-database-store) describes. |
| `redis` | In a [Redis](#the-redis-store) server that every server shares. |
| `failover` | In the first of several stores that works, as [the failover store](#the-failover-store) describes. |
| `discard` | Nowhere. Every read misses, which turns caching off. |
-->
| 저장소 | 값 보관 방식 |
| --- | --- |
| `memory` | 프로세스가 실행되는 동안 각 프로세스의 메모리에 보관합니다. 기본값입니다. |
| `database` | 모든 서버가 공유하는 데이터베이스 테이블에 값을 저장하며, 이 테이블은 [the database store](#the-database-store)에 설명된 대로 생성합니다. |
| `redis` | 모든 서버가 공유하는 [Redis](#the-redis-store) 서버에 저장합니다. |
| `failover` | [the failover store](#the-failover-store)의 설명대로, 여러 저장소 중 작동하는 첫 번째 저장소에 저장합니다. |
| `discard` | 어디에도 저장하지 않습니다. 모든 읽기에서 캐시 미스가 발생하므로 캐싱이 비활성화됩니다. |

<!-- The `memory` store is fine while your application runs on one server. Once you run several servers that should share cached values, [locks](#atomic-locks), and [rate limits](rate-limiting.md), switch to the `database` store, or to `redis` when you run a Redis server: -->
애플리케이션이 서버 한 대에서 실행되는 동안에는 `memory` 저장소로 충분합니다. 캐시된 값, [locks](#atomic-locks) 및 [rate limits](rate-limiting.md)을 공유해야 하는 여러 서버를 실행하게 되면 `database` 저장소로 전환하거나, Redis 서버를 실행하는 경우 `redis`로 전환하세요:

```ini
CACHE_STORE=database
```

<!-- Laravel puts `CACHE_PREFIX` in front of every key, so applications that share a store don't read each other's values. The prefix defaults to one built from your application's name, such as `laravel_cache_`. -->
Laravel은 모든 키 앞에 `CACHE_PREFIX`을 붙여 같은 저장소를 공유하는 애플리케이션이 서로의 값을 읽지 않도록 합니다. 기본 접두사는 `laravel_cache_`처럼 애플리케이션 이름을 바탕으로 만들어집니다.

<a name="the-database-store"></a>
<!-- ### The database store -->
### The database store

<!-- The `database` store keeps values in a `cache` table and [locks](#atomic-locks) in a `cache_locks` table, on the database that `DATABASE_URL` names. New applications don't include these tables, so create both before you switch to the store. Generate a [migration](migrations.md) first. The `make:migration` command creates the file and adds it to the `All` list in `database/migrations/migrations.go`: -->
`database` 저장소는 `DATABASE_URL`에 지정된 데이터베이스의 `cache` 테이블에 값을 저장하고, `cache_locks` 테이블에 [locks](#atomic-locks)을 저장합니다. 새 애플리케이션에는 이 테이블들이 포함되어 있지 않으므로 저장소로 전환하기 전에 두 테이블을 모두 생성하세요. 먼저 [migration](migrations.md)을 생성하세요. `make:migration` 명령은 파일을 생성하고 `database/migrations/migrations.go`의 `All` 목록에 추가합니다:

```shell
go run . make:migration create_cache_table
```

<!-- Then create both tables in the migration's function, and run `go run . migrate`: -->
그런 다음 마이그레이션 함수에서 두 테이블을 모두 생성하고 `go run . migrate`을 실행하세요:

```go
// database/migrations/2026_11_10_000001_create_cache_table.go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
)

func createCacheTable(ctx context.Context) error {
	err := schema.Create(ctx, "cache", func(table *schema.Blueprint) {
		table.String("key").Primary()
		table.MediumText("value")
		table.BigInteger("expiration").Index()
	})
	if err != nil {
		return err
	}

	return schema.Create(ctx, "cache_locks", func(table *schema.Blueprint) {
		table.String("key").Primary()
		table.String("owner")
		table.BigInteger("expiration").Index()
	})
}
```

<!-- If you'd like other table names, set `DB_CACHE_TABLE` and `DB_CACHE_LOCK_TABLE`. To keep the cache on another database, add the database to [`cfg.Database.Connections`](database.md#using-more-than-one-database) and name it in `DB_CACHE_CONNECTION`. -->
다른 테이블 이름을 사용하려면 `DB_CACHE_TABLE`과 `DB_CACHE_LOCK_TABLE`을 설정하세요. 다른 데이터베이스에 캐시를 저장하려면 해당 데이터베이스를 [`cfg.Database.Connections`](database.md#using-more-than-one-database)에 추가하고 `DB_CACHE_CONNECTION`에 그 이름을 지정하세요.

<!-- The store deletes expired rows about once an hour, so you don't need to schedule a cleanup. If you'd like the expired rows gone at once, such as before you check the table's size, run `cache:prune`. Pass a store's name to prune that store instead of the store that `CACHE_STORE` names: -->
저장소는 약 한 시간에 한 번 만료된 행을 삭제하므로 정리 작업을 예약할 필요가 없습니다. 테이블 크기를 확인하기 전과 같이 만료된 행을 즉시 삭제하려면 `cache:prune`을 실행하세요. `CACHE_STORE`에 지정된 저장소 대신 다른 저장소를 정리하려면 해당 저장소의 이름을 전달하세요:

```shell
go run . cache:prune
go run . cache:prune database
```

<a name="the-redis-store"></a>
<!-- ### The Redis store -->
### The Redis store

<!-- Redis keeps values in memory, so reads and writes are faster than a database's, and Redis expires each value on its own schedule. Managed Valkey on [Laravel Cloud](https://laravel.com/cloud) works as well. Once your [Redis connections](redis.md#connections) are configured, choose the store in your `.env` file: -->
Redis는 값을 메모리에 저장하므로 데이터베이스보다 읽기와 쓰기가 빠르며, 자체 일정에 따라 각 값을 만료시킵니다. [Laravel Cloud](https://laravel.com/cloud)의 관리형 Valkey도 사용할 수 있습니다. [Redis connections](redis.md#connections) 구성을 마치면 `.env` 파일에서 저장소를 선택하세요:

```ini
CACHE_STORE=redis
```

<!-- The store keeps values on the `cache` Redis connection, which uses database 1 unless you set `REDIS_CACHE_DB`. It keeps locks on the `default` connection. If you'd like to use other connections, name them in `REDIS_CACHE_CONNECTION` and `REDIS_CACHE_LOCK_CONNECTION`. -->
저장소는 `cache` Redis 연결에 값을 저장하며, 이 연결은 `REDIS_CACHE_DB`을 설정하지 않으면 데이터베이스 1을 사용합니다. 잠금은 `default` 연결에 저장합니다. 다른 연결을 사용하려면 `REDIS_CACHE_CONNECTION`와 `REDIS_CACHE_LOCK_CONNECTION`에 해당 연결의 이름을 지정하세요.

<!--
> [!WARNING]
> Flushing the `redis` store empties the whole Redis database of the `cache` connection, whatever each key's prefix. Keep your own Redis keys in another database. Locks stay on the `default` connection, so a flush doesn't release them.
-->
> [!WARNING]
> `redis` 저장소를 플러시하면 각 키의 접두사와 관계없이 `cache` 연결의 Redis 데이터베이스 전체가 비워집니다. 직접 사용하는 Redis 키는 다른 데이터베이스에 보관하세요. 잠금은 `default` 연결에 그대로 유지되므로 플러시해도 해제되지 않습니다.

<a name="the-failover-store"></a>
<!-- ### The failover store -->
### The failover store

<!-- When your cache's server goes down, every request that reads the cache fails too. The `failover` store keeps values in the first of several stores that works, so during an outage your application keeps caching in the next store: -->
캐시 서버가 중단되면 캐시를 읽는 모든 요청도 실패합니다. `failover` 저장소는 여러 저장소 중 정상 작동하는 첫 번째 저장소에 값을 보관하므로, 장애가 발생해도 애플리케이션은 다음 저장소에서 계속 캐싱합니다:

```ini
CACHE_STORE=failover
CACHE_FAILOVER_STORES=redis,database
```

<!-- `CACHE_FAILOVER_STORES` lists the stores in order, and defaults to `database,memory`. When a store fails, Laravel logs a warning and tries the next store. Laravel always tries the last store, so when every store is down, the call returns the last store's error. -->
`CACHE_FAILOVER_STORES`는 저장소를 순서대로 나열하며, 기본값은 `database,memory`입니다. 저장소에 장애가 발생하면 Laravel은 경고를 기록하고 다음 저장소를 시도합니다. Laravel은 항상 마지막 저장소를 시도하므로, 모든 저장소가 중단된 경우 호출은 마지막 저장소의 오류를 반환합니다.

<!-- Locks don't fail over. They always use the first store, so taking a lock fails while that store is down. A lock in the second store couldn't stop another process from taking the same lock in the first store once the first store recovers. -->
잠금에는 장애 조치가 적용되지 않습니다. 잠금은 항상 첫 번째 저장소를 사용하므로 해당 저장소가 중단된 동안에는 잠금 획득이 실패합니다. 두 번째 저장소의 잠금으로는 첫 번째 저장소가 복구된 후 다른 프로세스가 첫 번째 저장소에서 동일한 잠금을 획득하는 것을 막을 수 없습니다.

<a name="using-several-stores"></a>
<!-- ### Using several stores -->
### Using several stores

<!-- `CACHE_STORE` chooses the store that the `cache` package's functions use. Sometimes you'll want a second store as well, such as to keep reports in the database while everything else is in Redis. Pass the store's name to `cache.Named`, which returns a `*cache.Cache` with a method for each function on this page: -->
`CACHE_STORE`는 `cache` 패키지의 함수가 사용할 저장소를 선택합니다. 보고서는 데이터베이스에 보관하고 나머지는 모두 Redis에 보관하는 경우처럼, 두 번째 저장소도 필요할 때가 있습니다. 저장소 이름을 `cache.Named`에 전달하면 이 페이지의 각 함수에 대응하는 메서드를 갖춘 `*cache.Cache`를 반환합니다:

```go
reports := cache.Named(r, "database")

total, err := reports.Remember[int](r, "reports:total", time.Hour, func(ctx context.Context) (int, error) {
	return db.Table("orders").Count(ctx)
})
```

<!-- `cache.Named` takes the name of any store in the [table of stores](#configuration), or of a store that a [package](packages.md) added. Each store opens the first time you name it and stays open while the application runs, so naming the `memory` store twice gives you the same values both times. Naming a store that doesn't exist, or the `database` store in an application without a database, panics with a message that says what to fix. -->
`cache.Named`는 [table of stores](#configuration)에 있는 저장소 또는 [package](packages.md)가 추가한 저장소의 이름을 받습니다. 각 저장소는 처음 이름을 지정할 때 열리고 애플리케이션이 실행되는 동안 열린 상태를 유지하므로, `memory` 저장소의 이름을 두 번 지정하면 두 번 모두 동일한 값을 얻게 됩니다. 존재하지 않는 저장소의 이름을 지정하거나 데이터베이스가 없는 애플리케이션에서 `database` 저장소의 이름을 지정하면, 수정할 내용을 알려 주는 메시지와 함께 패닉이 발생합니다.

<a name="using-the-cache"></a>
<!-- ## Using the cache -->
## Using the cache

<!-- The `cache` package's functions, such as `Get` and `Remember`, take a context first and use the cache of the application that the context carries. In a handler, pass the request, `r`. A [job](queues.md), a [listener](events.md), or a [command](console.md) passes the `ctx` it receives, so the same caching code works in each of them. -->
`Get` 및 `Remember`와 같은 `cache` 패키지의 함수는 첫 번째 인수로 컨텍스트를 받고, 해당 컨텍스트에 담긴 애플리케이션의 캐시를 사용합니다. 핸들러에서는 요청인 `r`를 전달하세요. [job](queues.md), [listener](events.md) 또는 [command](console.md)는 자신이 받은 `ctx`를 전달하므로, 각각에서 동일한 캐싱 코드가 작동합니다.

<a name="retrieving-items"></a>
<!-- ### Retrieving items -->
### Retrieving items

<!-- `Get` returns a value as the type you ask for, and reports `false` when the key is missing or expired. Go can't work out the type from a key, so write the type in brackets. `Has` tells you whether a key has a value: -->
`Get`는 요청한 타입으로 값을 반환하며, 키가 없거나 만료된 경우 `false`를 반환합니다. Go는 키로부터 타입을 추론할 수 없으므로 대괄호 안에 타입을 작성하세요. `Has`는 키에 값이 있는지 알려 줍니다:

```go
name, ok, err := cache.Get[string](r, "user:42:name")

has, err := cache.Has(r, "user:42:name")
```

<!-- `Many` reads several keys at once and returns a map from each key it found to that key's value. A key with no value is missing from the map: -->
`Many`는 여러 키를 한 번에 읽고, 찾은 각 키를 해당 키의 값에 매핑한 맵을 반환합니다. 값이 없는 키는 맵에 포함되지 않습니다:

```go
names, err := cache.Many[string](r, "user:1:name", "user:2:name")
```

<!-- `Pull` retrieves a value and removes it in one call. Use it for a value that's good for only one use, such as an invitation code: -->
`Pull`는 한 번의 호출로 값을 가져오고 삭제합니다. 초대 코드처럼 한 번만 사용할 수 있는 값에 사용하세요:

```go
code, ok, err := cache.Pull[string](r, "invitation:42:code")
```

<!-- The cache stores values as JSON, so you may cache anything that `encoding/json` can encode, and read it back as any type it decodes into. A value that doesn't decode as the type you ask for is an error. -->
캐시는 값을 JSON으로 저장하므로, `encoding/json`가 인코딩할 수 있는 값은 무엇이든 캐시하고 디코딩할 수 있는 모든 타입으로 다시 읽을 수 있습니다. 요청한 타입으로 디코딩되지 않는 값은 오류로 처리됩니다.

<a name="retrieve-and-store"></a>
<!-- ### Retrieve and store -->
### Retrieve and store

<!-- Most often, you'll want to read a value and compute it when it's missing. `Remember` does both: it returns the cached value, or calls your function and caches what the function returns. For example, this caches the titles of your published posts for an hour: -->
대부분의 경우 값을 읽고, 값이 없으면 계산하고 싶을 것입니다. `Remember`는 두 작업을 모두 수행합니다. 캐시된 값을 반환하거나 함수를 호출하고 그 함수가 반환한 값을 캐시합니다. 예를 들어, 다음 코드는 게시된 글의 제목을 한 시간 동안 캐시합니다:

```go
titles, err := cache.Remember(r, "posts:titles", time.Hour, func(ctx context.Context) ([]string, error) {
	var titles []string
	err := db.Table("posts").WhereNotNull("published_at").Pluck(ctx, "title", &titles)

	return titles, err
})
```

<!-- When the function fails, `Remember` returns its error and caches nothing. A cached value that no longer decodes as the type you ask for, such as after a deploy changes a struct's fields, counts as missing, so `Remember` calls the function again. -->
함수가 실패하면 `Remember`는 해당 오류를 반환하고 아무것도 캐시하지 않습니다. 배포 후 구조체의 필드가 변경된 경우처럼 캐시된 값이 더 이상 요청한 타입으로 디코딩되지 않으면 값이 없는 것으로 간주하므로, `Remember`는 함수를 다시 호출합니다.

<!-- When several requests miss at the same time, each of them calls the function. If the work must happen only once at a time, coordinate it with a [lock](#atomic-locks). -->
여러 요청에서 동시에 캐시된 값을 찾지 못하면 각 요청이 함수를 호출합니다. 작업이 한 번에 하나씩만 실행되어야 한다면 [lock](#atomic-locks)을 사용해 조정하세요.

<a name="stale-while-revalidate"></a>
<!-- ### Stale while revalidate -->
### Stale while revalidate

<!-- With `Remember`, the first request that finds an expired value waits while your function runs. When the function takes seconds, that request is slow. `Flexible` avoids the wait by serving the old value while it computes a new one in the background. Pass how long the value stays fresh, then how long Laravel may serve the value in total: -->
`Remember`를 사용하면 만료된 값을 처음 발견한 요청은 함수가 실행되는 동안 기다립니다. 함수 실행에 몇 초가 걸리면 해당 요청의 처리가 느려집니다. `Flexible`는 백그라운드에서 새 값을 계산하는 동안 이전 값을 제공하여 대기를 방지합니다. 값이 최신 상태로 유지되는 시간을 전달한 다음, Laravel이 해당 값을 제공할 수 있는 총시간을 전달하세요:

```go
posts, err := cache.Flexible(r, "posts:count", 5*time.Minute, 10*time.Minute, func(ctx context.Context) (int, error) {
	return db.Table("posts").Count(ctx)
})
```

<!-- For the first 5 minutes, `Flexible` returns the cached value. Between 5 and 10 minutes, it returns the cached value right away and calls the function in a new goroutine to replace it, so no request waits. After 10 minutes, the value has expired, and the function runs before `Flexible` returns, as with `Remember`. -->
처음 5분 동안 `Flexible`는 캐시된 값을 반환합니다. 5분부터 10분 사이에는 캐시된 값을 즉시 반환하고 새 고루틴에서 함수를 호출하여 값을 교체하므로 어떤 요청도 기다리지 않습니다. 10분이 지나면 값이 만료되며, `Remember`와 마찬가지로 `Flexible`가 반환되기 전에 함수가 실행됩니다.

<!-- The background call may finish after the response is sent, so it receives a context that the end of the request doesn't cancel. Use that context, not the request's, for the work inside the function. If the background call fails, Laravel logs the error and keeps serving the stale value. -->
백그라운드 호출은 응답이 전송된 후에 완료될 수 있으므로, 요청이 끝나도 취소되지 않는 컨텍스트를 받습니다. 함수 내부 작업에는 요청의 컨텍스트가 아닌 이 컨텍스트를 사용하세요. 백그라운드 호출이 실패하면 Laravel은 오류를 로그에 기록하고 오래된 값을 계속 제공합니다.

<a name="storing-items"></a>
<!-- ### Storing items -->
### Storing items

<!-- `Put` stores a value for a length of time. Every value has a lifetime, so give a value that rarely changes a long one: -->
`Put`는 일정 기간 동안 값을 저장합니다. 모든 값에는 유효 기간이 있으므로, 거의 바뀌지 않는 값에는 긴 유효 기간을 지정하세요:

```go
err := cache.Put(r, "user:42:name", "Taylor", 10*time.Minute)

err = cache.Put(r, "settings", map[string]string{"theme": "dark"}, 24*time.Hour)
```

<!-- To store several values with the same lifetime, pass a map of keys and values to `PutMany`: -->
여러 값을 동일한 유효 기간으로 저장하려면 키와 값의 맵을 `PutMany`에 전달하세요:

```go
err = cache.PutMany(r, map[string]any{"user:1:name": "Taylor", "user:2:name": "Abigail"}, 10*time.Minute)
```

<!-- `Add` stores a value only when the key doesn't have one, and reports whether it stored the value. Laravel checks and writes in one step, so when several requests race, exactly one of them wins. For example, this lets only one request start generating the monthly report: -->
`Add`는 키에 값이 없을 때만 값을 저장하고, 값을 저장했는지 여부를 반환합니다. Laravel은 확인과 쓰기를 한 단계로 수행하므로, 여러 요청이 경합할 때 정확히 하나의 요청만 성공합니다. 예를 들어, 이를 통해 하나의 요청만 월간 보고서 생성을 시작하도록 할 수 있습니다:

```go
started, err := cache.Add(r, "report:monthly:started", true, 10*time.Minute)
if err != nil {
	return web.Fail(err)
}
if started {
	// This request generates the report...
}
```

<!-- `Touch` gives a cached value a new lifetime without changing the value, and reports whether the key had a value to touch: -->
`Touch`는 캐시된 값을 변경하지 않고 새 유효 기간을 부여하며, 해당 키에 유효 기간을 갱신할 값이 있었는지 여부를 반환합니다:

```go
touched, err := cache.Touch(r, "report:monthly", 30*time.Minute)
```

<a name="counters"></a>
<!-- ### Counters -->
### Counters

<!-- `IncrementOrAdd` adds to a counter and returns the new value. When the counter is missing, `IncrementOrAdd` creates it with the amount and lifetime you give. For example, this counts a client's requests in the minute after the client's first request: -->
`IncrementOrAdd`는 카운터에 값을 더하고 새 값을 반환합니다. 카운터가 없으면 `IncrementOrAdd`는 지정한 증가량과 유효 기간으로 카운터를 생성합니다. 예를 들어, 다음은 클라이언트의 첫 번째 요청 이후 1분 동안 해당 클라이언트의 요청 수를 셉니다:

```go
hits, err := cache.IncrementOrAdd(r, "hits:"+r.IP(), 1, time.Minute)
```

<!-- `Increment` changes only a counter that already exists, and keeps the counter's lifetime. It reports `false` when the key is missing. To subtract, pass a negative amount: -->
`Increment`는 이미 존재하는 카운터만 변경하고 카운터의 유효 기간을 유지합니다. 키가 없으면 `false`를 반환합니다. 값을 빼려면 음수 값을 전달하세요:

```go
visits, ok, err := cache.Increment(r, "visits", 1)

credits, ok, err := cache.Increment(r, "credits", -1)
```

<!-- Every store adds to a counter in one step, so when two requests increment the same counter at once, both of them count. -->
모든 저장소는 카운터에 값을 더하는 작업을 한 단계로 수행하므로, 두 요청이 동시에 같은 카운터를 증가시켜도 두 요청 모두 집계됩니다.

<a name="removing-items"></a>
<!-- ### Removing items -->
### Removing items

<!-- `Forget` removes one key, and `Flush` removes every value in the store: -->
`Forget`는 키 하나를 제거하고, `Flush`는 저장소의 모든 값을 제거합니다:

```go
err := cache.Forget(r, "user:42:name")

err = cache.Flush(r)
```

<!-- To flush the cache from the command line, such as after a deploy, run [`cache:clear`](console.md#clearing-the-cache). Pass a store's name to flush that store instead of the store that `CACHE_STORE` names: -->
배포 후와 같이 명령줄에서 캐시를 비우려면 [`cache:clear`](console.md#clearing-the-cache)를 실행하세요. `CACHE_STORE`에 지정된 저장소 대신 다른 저장소를 비우려면 해당 저장소의 이름을 전달하세요:

```shell
go run . cache:clear
go run . cache:clear database
```

<!-- Each process has a `memory` store of its own, so `cache:clear` can't empty the `memory` store of a server that's already running. Restart the server instead. -->
각 프로세스에는 자체 `memory` 저장소가 있으므로, `cache:clear`로는 이미 실행 중인 서버의 `memory` 저장소를 비울 수 없습니다. 대신 서버를 다시 시작하세요.

<!--
> [!WARNING]
> Flushing ignores `CACHE_PREFIX`. Flushing a `database` store empties its whole table, including values that other applications keep in the table.
-->
> [!WARNING]
> 캐시를 비울 때는 `CACHE_PREFIX`를 무시합니다. `database` 저장소를 비우면 다른 애플리케이션이 해당 테이블에 보관하는 값을 포함하여 테이블 전체가 비워집니다.

<a name="memoizing-reads"></a>
<!-- ### Memoizing reads -->
### Memoizing reads

<!-- Sometimes one request reads the same key several times, such as a settings value that the layout, a middleware, and the handler each need. Each read is a round trip to the database or Redis. `cache.Memo` returns the cache with a memo, which remembers each value it reads for the rest of the request, so only the first read reaches the store: -->
레이아웃, 미들웨어, 핸들러가 각각 필요로 하는 설정값처럼, 하나의 요청에서 같은 키를 여러 번 읽는 경우가 있습니다. 읽을 때마다 데이터베이스나 Redis와 왕복 통신이 발생합니다. `cache.Memo`는 메모가 있는 캐시를 반환합니다. 이 메모는 읽은 각 값을 요청이 끝날 때까지 기억하므로, 첫 번째 읽기만 저장소에 접근합니다:

```go
settings := cache.Memo(r)

theme, ok, err := settings.Get[string](r, "settings:theme") // Reads the store...
theme, ok, err = settings.Get[string](r, "settings:theme")  // Returns the remembered value...
```

<!-- Every `cache.Memo` in one request shares the same memo, so a middleware and a handler that each call `cache.Memo(r)` read the store once between them. The memo remembers a missing key too. When the request writes or forgets a key through the cache, or flushes the cache, the memo forgets what it remembered, so the request always reads its own writes. The next request starts with an empty memo, so it sees what other processes wrote meanwhile. A job attempt and a command run have a memo of their own too. -->
하나의 요청에 있는 모든 `cache.Memo`는 같은 메모를 공유하므로, 미들웨어와 핸들러가 각각 `cache.Memo(r)`를 호출해도 둘을 통틀어 저장소를 한 번만 읽습니다. 메모는 키가 없다는 사실도 기억합니다. 요청이 캐시를 통해 키를 쓰거나 삭제하거나 캐시를 비우면, 메모는 기억한 내용을 지우므로 요청은 항상 자신이 쓴 값을 읽습니다. 다음 요청은 빈 메모로 시작하므로 그동안 다른 프로세스가 쓴 값을 읽습니다. 작업 시도와 명령 실행에도 각각 자체 메모가 있습니다.

<!-- To memoize another store, call `Memo` on it, as in `cache.Named(r, "database").Memo()`. -->
다른 저장소에 메모이제이션을 적용하려면 `cache.Named(r, "database").Memo()`처럼 해당 저장소에서 `Memo`를 호출하세요.

<a name="atomic-locks"></a>
<!-- ## Atomic locks -->
## Atomic locks

<!-- Sometimes only one process should do a piece of work at a time, such as generating a report that several users ask for at once. A lock lets the first process claim the work, and tells the other processes that the work is taken. Locks in the `database` and `redis` stores are shared by every server. The `memory` store's locks cover only one process, and the `discard` store's locks never stop anyone. -->
여러 사용자가 동시에 요청하는 보고서를 생성하는 경우처럼, 한 번에 하나의 프로세스만 작업을 수행해야 할 때가 있습니다. 잠금을 사용하면 첫 번째 프로세스가 작업을 선점하고, 다른 프로세스에는 해당 작업이 이미 선점되었음을 알립니다. `database` 및 `redis` 저장소의 잠금은 모든 서버가 공유합니다. `memory` 저장소의 잠금은 하나의 프로세스에만 적용되며, `discard` 저장소의 잠금은 아무도 막지 않습니다.

<a name="managing-locks"></a>
<!-- ### Managing locks -->
### Managing locks

<!-- `Lock` takes a name and how long to hold the lock once you take it. `Acquire` tries to take the lock and reports whether it did. In this example, a request that arrives while the report is being generated gets a message instead of generating the report a second time: -->
`Lock`는 이름과 락을 획득한 뒤 유지할 시간을 받습니다. `Acquire`는 락 획득을 시도하고 성공 여부를 반환합니다. 이 예제에서는 보고서를 생성하는 동안 도착한 요청에 대해 보고서를 다시 생성하는 대신 메시지를 반환합니다:

```go
package reports

import (
	"time"

	"github.com/laravel/go-framework/cache"
	"github.com/laravel/go-framework/web"
)

func Generate(r *web.Request) *web.Response {
	lock := cache.Lock(r, "reports", 10*time.Second)

	acquired, err := lock.Acquire(r)
	if err != nil {
		return web.Fail(err)
	}
	if !acquired {
		return web.Text("The report is already being generated.")
	}
	defer lock.Release(r)

	// Generate the report...

	return web.Text("Report generated.")
}
```

<!-- Release every lock you take. A deferred `Release` runs even when the handler returns early or the client disconnects. A lock you don't release stays held until its time runs out, so choose a time longer than the work the lock protects. -->
획득한 락은 모두 해제하세요. defer로 지연 실행하도록 한 `Release`는 핸들러가 조기에 반환되거나 클라이언트 연결이 끊어져도 실행됩니다. 해제하지 않은 락은 지정한 시간이 만료될 때까지 유지되므로, 락이 보호하는 작업에 걸리는 시간보다 긴 시간을 지정하세요.

<a name="waiting-for-a-lock"></a>
<!-- ### Waiting for a lock -->
### Waiting for a lock

<!-- When another process holds the lock, you may wait for it with `Block`, passing how long to wait. If the lock isn't free in time, `Block` returns a `*cache.LockTimeoutError`. Pass that error to `web.Fail`, and the client gets a `423 Locked` response: -->
다른 프로세스가 락을 보유하고 있으면 `Block`에 대기 시간을 전달하여 기다릴 수 있습니다. 제한 시간 내에 락이 해제되지 않으면 `Block`는 `*cache.LockTimeoutError`를 반환합니다. 이 오류를 `web.Fail`에 전달하면 클라이언트는 `423 Locked` 응답을 받습니다:

```go
lock := cache.Lock(r, "reports", 10*time.Second)
if err := lock.Block(r, 5*time.Second); err != nil {
	return web.Fail(err)
}
defer lock.Release(r)
```

<!-- To handle the timeout yourself, such as to ask the user to try again later, check for the error with `errors.AsType`: -->
사용자에게 나중에 다시 시도하도록 안내하는 등 시간 초과를 직접 처리하려면 `errors.AsType`로 오류를 확인하세요:

```go
if _, ok := errors.AsType[*cache.LockTimeoutError](err); ok {
	// Unable to acquire the lock...
}
```

<!-- To protect a [database transaction](database.md#transactions) with a lock, take the lock before you start the transaction, and release the lock after the transaction commits. -->
[database transaction](database.md#transactions)를 락으로 보호하려면 트랜잭션을 시작하기 전에 락을 획득하고, 트랜잭션이 커밋된 후에 락을 해제하세요.

<a name="managing-locks-across-processes"></a>
<!-- ### Managing locks across processes -->
### Managing locks across processes

<!-- Sometimes you take a lock in one request and release it in another, such as a handler that starts a video encoding and the webhook handler that the encoding service calls when it's done. `Owner` returns the token that identifies the lock's holder. Pass the owner token along with the work, and the other side restores the lock with `RestoreLock`: -->
한 요청에서 락을 획득하고 다른 요청에서 해제하는 경우도 있습니다. 예를 들어 한 핸들러가 동영상 인코딩을 시작하고, 인코딩 서비스가 작업을 완료하면 웹훅 핸들러를 호출하는 경우입니다. `Owner`는 락 보유자를 식별하는 토큰을 반환합니다. 작업과 함께 소유자 토큰을 전달하면 상대편에서 `RestoreLock`로 락을 복원합니다:

```go
lock := cache.Lock(r, "processing", 2*time.Minute)

acquired, err := lock.Acquire(r)
if err != nil {
	return web.Fail(err)
}
if acquired {
	owner := lock.Owner()

	// Send owner to the encoding service, which passes it back to your webhook...
}
```

<!-- The webhook handler reads the owner token from the request, restores the lock, and releases it: -->
웹훅 핸들러는 요청에서 소유자 토큰을 읽고, 락을 복원한 다음 해제합니다:

```go
released, err := cache.RestoreLock(r, "processing", r.String("lock_owner")).Release(r)
```

<!-- If a lock gets stuck, such as when the encoding service never calls back, you may release the lock no matter who holds it with `ForceRelease`: -->
인코딩 서비스가 콜백을 전혀 호출하지 않는 경우처럼 락이 해제되지 않은 채로 남아 있으면, `ForceRelease`로 보유자와 관계없이 락을 해제할 수 있습니다:

```go
err := cache.RestoreLock(r, "processing", "").ForceRelease(r)
```

<!-- To find out whether the encoding is still running, such as to show its status on a page, ask the lock. `IsLocked` reports whether anyone holds the lock, and `IsOwned` reports whether the lock's owner token holds it: -->
페이지에 상태를 표시하는 등의 목적으로 인코딩이 아직 실행 중인지 확인하려면 잠금에 질의하세요. `IsLocked`는 누군가 잠금을 보유하고 있는지 알려 주고, `IsOwned`는 잠금의 소유자 토큰이 해당 잠금을 보유하고 있는지 알려 줍니다:

```go
processing, err := cache.Lock(r, "processing", 2*time.Minute).IsLocked(r)

stillOurs, err := cache.RestoreLock(r, "processing", r.String("lock_owner")).IsOwned(r)
```

<a name="refreshing-locks"></a>
<!-- ### Refreshing locks -->
### Refreshing locks

<!-- For long work, take a short lock and extend it as the work makes progress, rather than guessing a long time up front. `Refresh` extends the lock by its lifetime from now, and returns `false` when someone else holds the lock. In this example, the lock lasts a minute, and each month's report refreshes it before the report starts: -->
오래 걸리는 작업에는 처음부터 긴 시간을 추측해서 설정하기보다 짧은 잠금을 획득하고 작업이 진행됨에 따라 연장하세요. `Refresh`는 현재 시점부터 잠금의 유효 기간만큼 잠금을 연장하고, 다른 누군가가 잠금을 보유하고 있으면 `false`를 반환합니다. 이 예제에서 잠금은 1분 동안 유지되며, 각 월별 보고서는 생성이 시작되기 전에 잠금을 갱신합니다:

```go
lock := cache.Lock(r, "yearly-reports", time.Minute)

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

<!-- When the lock has expired and nobody else has taken it, `Refresh` takes it again and returns `true`. Another process could have done some of the work while the lock was free, so refresh before each step, not after it, and choose a lifetime longer than one step takes. -->
잠금이 만료되었고 다른 누구도 획득하지 않았다면 `Refresh`는 잠금을 다시 획득하고 `true`를 반환합니다. 잠금이 해제된 동안 다른 프로세스가 작업의 일부를 수행했을 수 있으므로 각 단계가 끝난 후가 아니라 시작하기 전에 갱신하고, 한 단계를 수행하는 데 걸리는 시간보다 긴 유효 기간을 선택하세요.

<!-- A restored lock doesn't know the lifetime it was taken with, so `Refresh` fails for it. Pass the lifetime to `RefreshFor` instead. For example, an encoding service's progress webhook might keep the lock for another two minutes: -->
복원된 잠금은 획득 당시의 유효 기간을 모르므로 `Refresh`가 실패합니다. 대신 `RefreshFor`에 유효 기간을 전달하세요. 예를 들어 인코딩 서비스의 진행 상황 웹훅은 잠금을 2분 더 유지할 수 있습니다:

```go
refreshed, err := cache.RestoreLock(r, "processing", r.String("lock_owner")).RefreshFor(r, 2*time.Minute)
```

<a name="cache-stores-of-your-own"></a>
<!-- ## Cache stores of your own -->
## Cache stores of your own

<!-- To keep values in a backend that Laravel has no store for, such as Memcached or DynamoDB, implement the `cache.Store` interface. Your store only keeps bytes by key, because Laravel adds the prefix and encodes each value as JSON before the value reaches the store: -->
Memcached나 DynamoDB처럼 Laravel이 저장소를 제공하지 않는 백엔드에 값을 보관하려면 `cache.Store` 인터페이스를 구현하세요. 값이 저장소에 도달하기 전에 Laravel이 접두사를 추가하고 각 값을 JSON으로 인코딩하므로, 저장소는 키별로 바이트만 보관합니다:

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

<!-- Each method's Go doc comment says what the method must do. `CompareAndSwap` must check and write in one step, because `Add` and [rate limiting](rate-limiting.md) depend on it. If your backend can read and write several keys in one round trip, you may also implement the `GetMany` and `PutMany` methods of `cache.ManyStore`, and the cache's `Many` and `PutMany` functions will use them. If your backend keeps expired values until something deletes them, implement the `Prune` method of `cache.PruningStore`, and `cache:prune` will call it. -->
각 메서드의 Go 문서 주석에는 해당 메서드가 해야 할 일이 명시되어 있습니다. `Add`와 [rate limiting](rate-limiting.md)가 의존하므로 `CompareAndSwap`는 확인과 쓰기를 한 단계로 수행해야 합니다. 백엔드가 한 번의 왕복 통신으로 여러 키를 읽고 쓸 수 있다면 `cache.ManyStore`의 `GetMany` 및 `PutMany` 메서드도 구현할 수 있으며, 캐시의 `Many` 및 `PutMany` 함수가 이를 사용합니다. 백엔드가 만료된 값을 무언가가 삭제할 때까지 유지한다면 `cache.PruningStore`의 `Prune` 메서드를 구현하세요. 그러면 `cache:prune`가 이를 호출합니다.

<!-- Give the store to your application in the `Cache` option of `bootstrap/app.go`. Laravel adds `CACHE_PREFIX` in front of every key, and the `cache` package's functions use your store. In this example, `stores` is a package of your own that holds the Memcached store: -->
`bootstrap/app.go`의 `Cache` 옵션으로 애플리케이션에 저장소를 전달하세요. Laravel은 모든 키 앞에 `CACHE_PREFIX`를 추가하며, `cache` 패키지의 함수는 이 저장소를 사용합니다. 이 예제에서 `stores`는 Memcached 저장소가 들어 있는 직접 만든 패키지입니다:

```go
return laravel.Options{
	// ...

	Cache: stores.NewMemcachedStore("127.0.0.1:11211"),
}
```

<!-- When you set the `Cache` option, Laravel ignores `CACHE_STORE`. To fail over from your store to another store, wrap both stores yourself, as in `Cache: cache.NewFailoverStore(stores.NewMemcachedStore("127.0.0.1:11211"), cache.NewMemoryStore())`. -->
`Cache` 옵션을 설정하면 Laravel은 `CACHE_STORE`를 무시합니다. 저장소에 장애가 발생했을 때 다른 저장소로 전환하려면 `Cache: cache.NewFailoverStore(stores.NewMemcachedStore("127.0.0.1:11211"), cache.NewMemoryStore())`에서처럼 두 저장소를 직접 감싸세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store, as [configuring your tests](testing.md#configuring-your-tests) describes. Each test builds its own application with an empty cache, so one test never sees another test's values. -->
[configuring your tests](testing.md#configuring-your-tests)에서 설명하는 대로 테스트는 `memory` 저장소를 사용합니다. 각 테스트는 빈 캐시가 있는 자체 애플리케이션을 생성하므로 한 테스트에서 다른 테스트의 값을 보게 되는 일은 없습니다.

<!-- `client.Context()` carries the test's application, so you may pass it to any function in the `cache` package and read the cache as a handler would: -->
`client.Context()`에는 테스트의 애플리케이션이 담겨 있으므로, 이를 `cache` 패키지의 어떤 함수에든 전달하여 핸들러처럼 캐시를 읽을 수 있습니다:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/cache"

	"app/tests"
)

func TestTheUserCountIsCached(t *testing.T) {
	client := tests.New(t)

	client.Get("/dashboard").AssertOK()

	cached, err := cache.Has(client.Context(), "users:count")
	if err != nil || !cached {
		t.Errorf("the user count isn't cached (%v)", err)
	}
}
```

<!-- Values expire on the application's clock, so to test what happens once a value expires, [travel in time](testing.md#time-travel) rather than wait. If the dashboard caches the count for an hour, this checks that the count is gone two hours later: -->
값은 애플리케이션의 시계를 기준으로 만료되므로, 값이 만료된 후 어떤 일이 일어나는지 테스트하려면 기다리는 대신 [travel in time](testing.md#time-travel). 대시보드가 개수를 한 시간 동안 캐시한다면, 다음 코드는 두 시간 후에 해당 개수가 사라졌는지 확인합니다:

```go
client.Travel(2 * time.Hour)

if cached, err := cache.Has(client.Context(), "users:count"); err != nil || cached {
	t.Errorf("the user count is still cached (%v)", err)
}
```
