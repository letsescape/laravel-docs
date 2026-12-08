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
    - [Waiting for a lock](#waiting-for-a-lock)
    - [Managing locks across processes](#managing-locks-across-processes)
    - [Refreshing locks](#refreshing-locks)
- [Cache stores of your own](#cache-stores-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Some of the work your application does is slow, such as a report that takes seconds to compute, or a call to an API that limits how often you may call it. When the answer doesn't change on every request, you may cache it for a while, so later requests read the stored value instead of doing the work again.

Laravel gives you one API for every cache store, so you may start with the memory store and move to a database or Redis without changing your code. For example, this dashboard handler counts the users at most once every 10 minutes:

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
## Configuration

The `CACHE_STORE` variable in your `.env` file chooses where the cache keeps its values. Laravel includes these stores:

| Store | Keeps values |
| --- | --- |
| `memory` | In each process's memory, for as long as the process runs. This is the default. |
| `database` | In a database table that every server shares, which you create as [the database store](#the-database-store) describes. |
| `redis` | In a [Redis](#the-redis-store) server that every server shares. |
| `failover` | In the first of several stores that works, as [the failover store](#the-failover-store) describes. |
| `discard` | Nowhere. Every read misses, which turns caching off. |

The `memory` store is fine while your application runs on one server. Once you run several servers that should share cached values, [locks](#atomic-locks), and [rate limits](rate-limiting.md), switch to the `database` store, or to `redis` when you run a Redis server:

```ini
CACHE_STORE=database
```

Laravel puts `CACHE_PREFIX` in front of every key, so applications that share a store don't read each other's values. The prefix defaults to one built from your application's name, such as `laravel_cache_`.

<a name="the-database-store"></a>
### The database store

The `database` store keeps values in a `cache` table and [locks](#atomic-locks) in a `cache_locks` table, on the database that `DATABASE_URL` names. New applications don't include these tables, so create both before you switch to the store. Generate a [migration](migrations.md) first. The `make:migration` command creates the file and adds it to the `All` list in `database/migrations/migrations.go`:

```shell
go run . make:migration create_cache_table
```

Then create both tables in the migration's function, and run `go run . migrate`:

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

If you'd like other table names, set `DB_CACHE_TABLE` and `DB_CACHE_LOCK_TABLE`. To keep the cache on another database, add the database to [`cfg.Database.Connections`](database.md#using-more-than-one-database) and name it in `DB_CACHE_CONNECTION`.

The store deletes expired rows about once an hour, so you don't need to schedule a cleanup. If you'd like the expired rows gone at once, such as before you check the table's size, run `cache:prune`. Pass a store's name to prune that store instead of the store that `CACHE_STORE` names:

```shell
go run . cache:prune
go run . cache:prune database
```

<a name="the-redis-store"></a>
### The Redis store

Redis keeps values in memory, so reads and writes are faster than a database's, and Redis expires each value on its own schedule. Managed Valkey on [Laravel Cloud](https://laravel.com/cloud) works as well. Once your [Redis connections](redis.md#connections) are configured, choose the store in your `.env` file:

```ini
CACHE_STORE=redis
```

The store keeps values on the `cache` Redis connection, which uses database 1 unless you set `REDIS_CACHE_DB`. It keeps locks on the `default` connection. If you'd like to use other connections, name them in `REDIS_CACHE_CONNECTION` and `REDIS_CACHE_LOCK_CONNECTION`.

> [!WARNING]
> Flushing the `redis` store empties the whole Redis database of the `cache` connection, whatever each key's prefix. Keep your own Redis keys in another database. Locks stay on the `default` connection, so a flush doesn't release them.

<a name="the-failover-store"></a>
### The failover store

When your cache's server goes down, every request that reads the cache fails too. The `failover` store keeps values in the first of several stores that works, so during an outage your application keeps caching in the next store:

```ini
CACHE_STORE=failover
CACHE_FAILOVER_STORES=redis,database
```

`CACHE_FAILOVER_STORES` lists the stores in order, and defaults to `database,memory`. When a store fails, Laravel logs a warning and tries the next store. Laravel always tries the last store, so when every store is down, the call returns the last store's error.

Locks don't fail over. They always use the first store, so taking a lock fails while that store is down. A lock in the second store couldn't stop another process from taking the same lock in the first store once the first store recovers.

<a name="using-several-stores"></a>
### Using several stores

`CACHE_STORE` chooses the store that the `cache` package's functions use. Sometimes you'll want a second store as well, such as to keep reports in the database while everything else is in Redis. Pass the store's name to `cache.Named`, which returns a `*cache.Cache` with a method for each function on this page:

```go
reports := cache.Named(r, "database")

total, err := reports.Remember[int](r, "reports:total", time.Hour, func(ctx context.Context) (int, error) {
	return db.Table("orders").Count(ctx)
})
```

`cache.Named` takes the name of any store in the [table of stores](#configuration), or of a store that a [package](packages.md) added. Each store opens the first time you name it and stays open while the application runs, so naming the `memory` store twice gives you the same values both times. Naming a store that doesn't exist, or the `database` store in an application without a database, panics with a message that says what to fix.

<a name="using-the-cache"></a>
## Using the cache

The `cache` package's functions, such as `Get` and `Remember`, take a context first and use the cache of the application that the context carries. In a handler, pass the request, `r`. A [job](queues.md), a [listener](events.md), or a [command](console.md) passes the `ctx` it receives, so the same caching code works in each of them.

<a name="retrieving-items"></a>
### Retrieving items

`Get` returns a value as the type you ask for, and reports `false` when the key is missing or expired. Go can't work out the type from a key, so write the type in brackets. `Has` tells you whether a key has a value:

```go
name, ok, err := cache.Get[string](r, "user:42:name")

has, err := cache.Has(r, "user:42:name")
```

`Many` reads several keys at once and returns a map from each key it found to that key's value. A key with no value is missing from the map:

```go
names, err := cache.Many[string](r, "user:1:name", "user:2:name")
```

`Pull` retrieves a value and removes it in one call. Use it for a value that's good for only one use, such as an invitation code:

```go
code, ok, err := cache.Pull[string](r, "invitation:42:code")
```

The cache stores values as JSON, so you may cache anything that `encoding/json` can encode, and read it back as any type it decodes into. A value that doesn't decode as the type you ask for is an error.

<a name="retrieve-and-store"></a>
### Retrieve and store

Most often, you'll want to read a value and compute it when it's missing. `Remember` does both: it returns the cached value, or calls your function and caches what the function returns. For example, this caches the titles of your published posts for an hour:

```go
titles, err := cache.Remember(r, "posts:titles", time.Hour, func(ctx context.Context) ([]string, error) {
	var titles []string
	err := db.Table("posts").WhereNotNull("published_at").Pluck(ctx, "title", &titles)

	return titles, err
})
```

When the function fails, `Remember` returns its error and caches nothing. A cached value that no longer decodes as the type you ask for, such as after a deploy changes a struct's fields, counts as missing, so `Remember` calls the function again.

When several requests miss at the same time, each of them calls the function. If the work must happen only once at a time, coordinate it with a [lock](#atomic-locks).

<a name="stale-while-revalidate"></a>
### Stale while revalidate

With `Remember`, the first request that finds an expired value waits while your function runs. When the function takes seconds, that request is slow. `Flexible` avoids the wait by serving the old value while it computes a new one in the background. Pass how long the value stays fresh, then how long Laravel may serve the value in total:

```go
posts, err := cache.Flexible(r, "posts:count", 5*time.Minute, 10*time.Minute, func(ctx context.Context) (int, error) {
	return db.Table("posts").Count(ctx)
})
```

For the first 5 minutes, `Flexible` returns the cached value. Between 5 and 10 minutes, it returns the cached value right away and calls the function in a new goroutine to replace it, so no request waits. After 10 minutes, the value has expired, and the function runs before `Flexible` returns, as with `Remember`.

The background call may finish after the response is sent, so it receives a context that the end of the request doesn't cancel. Use that context, not the request's, for the work inside the function. If the background call fails, Laravel logs the error and keeps serving the stale value.

<a name="storing-items"></a>
### Storing items

`Put` stores a value for a length of time. Every value has a lifetime, so give a value that rarely changes a long one:

```go
err := cache.Put(r, "user:42:name", "Taylor", 10*time.Minute)

err = cache.Put(r, "settings", map[string]string{"theme": "dark"}, 24*time.Hour)
```

To store several values with the same lifetime, pass a map of keys and values to `PutMany`:

```go
err = cache.PutMany(r, map[string]any{"user:1:name": "Taylor", "user:2:name": "Abigail"}, 10*time.Minute)
```

`Add` stores a value only when the key doesn't have one, and reports whether it stored the value. Laravel checks and writes in one step, so when several requests race, exactly one of them wins. For example, this lets only one request start generating the monthly report:

```go
started, err := cache.Add(r, "report:monthly:started", true, 10*time.Minute)
if err != nil {
	return web.Fail(err)
}
if started {
	// This request generates the report...
}
```

`Touch` gives a cached value a new lifetime without changing the value, and reports whether the key had a value to touch:

```go
touched, err := cache.Touch(r, "report:monthly", 30*time.Minute)
```

<a name="counters"></a>
### Counters

`IncrementOrAdd` adds to a counter and returns the new value. When the counter is missing, `IncrementOrAdd` creates it with the amount and lifetime you give. For example, this counts a client's requests in the minute after the client's first request:

```go
hits, err := cache.IncrementOrAdd(r, "hits:"+r.IP(), 1, time.Minute)
```

`Increment` changes only a counter that already exists, and keeps the counter's lifetime. It reports `false` when the key is missing. To subtract, pass a negative amount:

```go
visits, ok, err := cache.Increment(r, "visits", 1)

credits, ok, err := cache.Increment(r, "credits", -1)
```

Every store adds to a counter in one step, so when two requests increment the same counter at once, both of them count.

<a name="removing-items"></a>
### Removing items

`Forget` removes one key, and `Flush` removes every value in the store:

```go
err := cache.Forget(r, "user:42:name")

err = cache.Flush(r)
```

To flush the cache from the command line, such as after a deploy, run [`cache:clear`](console.md#clearing-the-cache). Pass a store's name to flush that store instead of the store that `CACHE_STORE` names:

```shell
go run . cache:clear
go run . cache:clear database
```

Each process has a `memory` store of its own, so `cache:clear` can't empty the `memory` store of a server that's already running. Restart the server instead.

> [!WARNING]
> Flushing ignores `CACHE_PREFIX`. Flushing a `database` store empties its whole table, including values that other applications keep in the table.

<a name="memoizing-reads"></a>
### Memoizing reads

Sometimes one request reads the same key several times, such as a settings value that the layout, a middleware, and the handler each need. Each read is a round trip to the database or Redis. `cache.Memo` returns the cache with a memo, which remembers each value it reads for the rest of the request, so only the first read reaches the store:

```go
settings := cache.Memo(r)

theme, ok, err := settings.Get[string](r, "settings:theme") // Reads the store...
theme, ok, err = settings.Get[string](r, "settings:theme")  // Returns the remembered value...
```

Every `cache.Memo` in one request shares the same memo, so a middleware and a handler that each call `cache.Memo(r)` read the store once between them. The memo remembers a missing key too. When the request writes or forgets a key through the cache, or flushes the cache, the memo forgets what it remembered, so the request always reads its own writes. The next request starts with an empty memo, so it sees what other processes wrote meanwhile. A job attempt and a command run have a memo of their own too.

To memoize another store, call `Memo` on it, as in `cache.Named(r, "database").Memo()`.

<a name="atomic-locks"></a>
## Atomic locks

Sometimes only one process should do a piece of work at a time, such as generating a report that several users ask for at once. A lock lets the first process claim the work, and tells the other processes that the work is taken. Locks in the `database` and `redis` stores are shared by every server. The `memory` store's locks cover only one process, and the `discard` store's locks never stop anyone.

<a name="managing-locks"></a>
### Managing locks

`Lock` takes a name and how long to hold the lock once you take it. `Acquire` tries to take the lock and reports whether it did. In this example, a request that arrives while the report is being generated gets a message instead of generating the report a second time:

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

Release every lock you take. A deferred `Release` runs even when the handler returns early or the client disconnects. A lock you don't release stays held until its time runs out, so choose a time longer than the work the lock protects.

<a name="waiting-for-a-lock"></a>
### Waiting for a lock

When another process holds the lock, you may wait for it with `Block`, passing how long to wait. If the lock isn't free in time, `Block` returns a `*cache.LockTimeoutError`. Pass that error to `web.Fail`, and the client gets a `423 Locked` response:

```go
lock := cache.Lock(r, "reports", 10*time.Second)
if err := lock.Block(r, 5*time.Second); err != nil {
	return web.Fail(err)
}
defer lock.Release(r)
```

To handle the timeout yourself, such as to ask the user to try again later, check for the error with `errors.AsType`:

```go
if _, ok := errors.AsType[*cache.LockTimeoutError](err); ok {
	// Unable to acquire the lock...
}
```

To protect a [database transaction](database.md#transactions) with a lock, take the lock before you start the transaction, and release the lock after the transaction commits.

<a name="managing-locks-across-processes"></a>
### Managing locks across processes

Sometimes you take a lock in one request and release it in another, such as a handler that starts a video encoding and the webhook handler that the encoding service calls when it's done. `Owner` returns the token that identifies the lock's holder. Pass the owner token along with the work, and the other side restores the lock with `RestoreLock`:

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

The webhook handler reads the owner token from the request, restores the lock, and releases it:

```go
released, err := cache.RestoreLock(r, "processing", r.String("lock_owner")).Release(r)
```

If a lock gets stuck, such as when the encoding service never calls back, you may release the lock no matter who holds it with `ForceRelease`:

```go
err := cache.RestoreLock(r, "processing", "").ForceRelease(r)
```

To find out whether the encoding is still running, such as to show its status on a page, ask the lock. `IsLocked` reports whether anyone holds the lock, and `IsOwned` reports whether the lock's owner token holds it:

```go
processing, err := cache.Lock(r, "processing", 2*time.Minute).IsLocked(r)

stillOurs, err := cache.RestoreLock(r, "processing", r.String("lock_owner")).IsOwned(r)
```

<a name="refreshing-locks"></a>
### Refreshing locks

For long work, take a short lock and extend it as the work makes progress, rather than guessing a long time up front. `Refresh` extends the lock by its lifetime from now, and returns `false` when someone else holds the lock. In this example, the lock lasts a minute, and each month's report refreshes it before the report starts:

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

When the lock has expired and nobody else has taken it, `Refresh` takes it again and returns `true`. Another process could have done some of the work while the lock was free, so refresh before each step, not after it, and choose a lifetime longer than one step takes.

A restored lock doesn't know the lifetime it was taken with, so `Refresh` fails for it. Pass the lifetime to `RefreshFor` instead. For example, an encoding service's progress webhook might keep the lock for another two minutes:

```go
refreshed, err := cache.RestoreLock(r, "processing", r.String("lock_owner")).RefreshFor(r, 2*time.Minute)
```

<a name="cache-stores-of-your-own"></a>
## Cache stores of your own

To keep values in a backend that Laravel has no store for, such as Memcached or DynamoDB, implement the `cache.Store` interface. Your store only keeps bytes by key, because Laravel adds the prefix and encodes each value as JSON before the value reaches the store:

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

Each method's Go doc comment says what the method must do. `CompareAndSwap` must check and write in one step, because `Add` and [rate limiting](rate-limiting.md) depend on it. If your backend can read and write several keys in one round trip, you may also implement the `GetMany` and `PutMany` methods of `cache.ManyStore`, and the cache's `Many` and `PutMany` functions will use them. If your backend keeps expired values until something deletes them, implement the `Prune` method of `cache.PruningStore`, and `cache:prune` will call it.

Give the store to your application in the `Cache` option of `bootstrap/app.go`. Laravel adds `CACHE_PREFIX` in front of every key, and the `cache` package's functions use your store. In this example, `stores` is a package of your own that holds the Memcached store:

```go
return laravel.Options{
	// ...

	Cache: stores.NewMemcachedStore("127.0.0.1:11211"),
}
```

When you set the `Cache` option, Laravel ignores `CACHE_STORE`. To fail over from your store to another store, wrap both stores yourself, as in `Cache: cache.NewFailoverStore(stores.NewMemcachedStore("127.0.0.1:11211"), cache.NewMemoryStore())`.

<a name="testing"></a>
## Testing

Tests use the `memory` store, as [configuring your tests](testing.md#configuring-your-tests) describes. Each test builds its own application with an empty cache, so one test never sees another test's values.

`client.Context()` carries the test's application, so you may pass it to any function in the `cache` package and read the cache as a handler would:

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

Values expire on the application's clock, so to test what happens once a value expires, [travel in time](testing.md#time-travel) rather than wait. If the dashboard caches the count for an hour, this checks that the count is gone two hours later:

```go
client.Travel(2 * time.Hour)

if cached, err := cache.Has(client.Context(), "users:count"); err != nil || cached {
	t.Errorf("the user count is still cached (%v)", err)
}
```
