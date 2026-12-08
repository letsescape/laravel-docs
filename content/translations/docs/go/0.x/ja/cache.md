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
アプリケーションが行う処理には、数秒かかるレポートの生成や呼び出し頻度に制限がある外部 API の呼び出しなど、時間やコストがかかるものがあります。そのデータがリクエストごとに変わらなければ、しばらくキャッシュして、後続のリクエストで同じ処理を繰り返さずに保存済みの値を読み取れます。

<!-- Laravel gives you one API for every cache store, so you may start with the in-memory store and move to a database or Redis without changing your application's code. For example, this dashboard handler counts the users at most once every 10 minutes: -->
Laravel はすべてのキャッシュストアに共通の API を提供するため、インメモリストアから始めて、アプリケーションのコードを変更せずにデータベースや Redis に移行できます。たとえば、次のダッシュボードハンドラは、最大でも 10 分に 1 回だけユーザー数を数えます。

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
`CACHE_STORE` 環境変数は、`cache` パッケージの関数が使用するデフォルトのストアを選択します。Laravel には、いくつかの組み込みストアがあります。

<!--
| Store | Keeps values |
| --- | --- |
| `memory` | In each process's memory, for as long as the process runs. Laravel uses it when `CACHE_STORE` isn't set. |
| `database` | In a shared [database](database.md) table, as [the database store](#the-database-store) describes. |
| `redis` | On a shared [Redis](redis.md) server, as [the Redis store](#the-redis-store) describes. |
| `failover` | In the first of several stores that works, as [the failover store](#the-failover-store) describes. |
| `discard` | Nowhere. Every read misses, which turns caching off. |
-->
| ストア | 値の保持先 |
| --- | --- |
| `memory` | 各プロセスのメモリ内に、プロセスが実行されている間保持されます。Laravel は、`CACHE_STORE` が設定されていない場合にこれを使用します。 |
| `database` | [the database store](#the-database-store)で説明されているように、共有の[database](database.md)テーブル内。 |
| `redis` | [the Redis store](#the-redis-store) に記載されているように、共有の [Redis](redis.md) サーバー上。 |
| `failover` | [the failover store](#the-failover-store) で説明されているように、複数のストアのうち最初に動作するストアに保持します。 |
| `discard` | どこにも保持しません。すべての読み取りがキャッシュミスとなり、キャッシュが無効になります。 |

<!-- New applications use the `database` store, so every process and server shares cached values, [locks](#atomic-locks), and [rate limits](rate-limiting.md): -->
新しいアプリケーションは `database` ストアを使うため、すべてのプロセスとサーバーがキャッシュされた値、[locks](#atomic-locks)、[rate limits](rate-limiting.md) を共有します。

```ini
CACHE_STORE=database
```

<!-- The `memory` store works well while your application runs on a single server and doesn't need its cache to survive a restart. -->
`memory` ストアは、アプリケーションを単一のサーバーで実行し、再起動後もキャッシュを保持する必要がない場合に適しています。

<!-- Laravel puts `CACHE_PREFIX` in front of every cache key, so applications that share a store don't read each other's values. The prefix defaults to one built from your application's name (like `laravel_cache_`). -->
Laravel はすべてのキャッシュキーの先頭に `CACHE_PREFIX` を付けるため、ストアを共有するアプリケーションが互いの値を読み取ることはありません。プレフィックスのデフォルト値は、アプリケーション名から生成されます（`laravel_cache_` など）。

<a name="the-database-store"></a>
<!-- ### The database store -->
### The database store

<!-- The `database` store keeps cached values in a `cache` table and [atomic locks](#atomic-locks) in a `cache_locks` table. Your application's `create_cache_table` migration creates both tables using `cache.CreateTables(ctx)`, so run your migrations before you use the `database` store: -->
`database` ストアは、キャッシュされた値を `cache` テーブルに、[atomic locks](#atomic-locks) を `cache_locks` テーブルに保存します。アプリケーションの `create_cache_table` マイグレーションが `cache.CreateTables(ctx)` で両方のテーブルを作成するため、`database` ストアを使う前にマイグレーションを実行してください。

```shell
laravel migrate
```

<!-- If you need to add the cache tables to an existing application, call `cache.CreateTables(ctx)` inside a [migration](migrations.md). It creates both tables using your configured table names (`DB_CACHE_TABLE` and `DB_CACHE_LOCK_TABLE`). -->
既存のアプリケーションにキャッシュテーブルを追加する必要がある場合は、[migration](migrations.md) 内で `cache.CreateTables(ctx)` を呼び出してください。設定済みのテーブル名（`DB_CACHE_TABLE` と `DB_CACHE_LOCK_TABLE`）で両方のテーブルを作成します。

<!-- By default, the `database` store uses the database that `DATABASE_URL` names. You may give the tables other names with `DB_CACHE_TABLE` and `DB_CACHE_LOCK_TABLE`. To keep the cache on another database, add the database to [`cfg.Database.Connections`](database.md#defining-more-connections) and name it in `DB_CACHE_CONNECTION`. -->
デフォルトでは、`database` ストアは `DATABASE_URL` が指定するデータベースを使います。`DB_CACHE_TABLE` と `DB_CACHE_LOCK_TABLE` でテーブル名を変更できます。キャッシュを別のデータベースに保存するには、[`cfg.Database.Connections`](database.md#defining-more-connections) にデータベースを追加し、`DB_CACHE_CONNECTION` にその名前を指定してください。

<!-- Locks live on the same database as cached values. If you'd like to keep locks on another database, add that database to `cfg.Database.Connections` as well and name it in `DB_CACHE_LOCK_CONNECTION`: -->
ロックは、キャッシュされた値と同じデータベースに保存されます。ロックを別のデータベースに保存するには、そのデータベースも `cfg.Database.Connections` に追加し、`DB_CACHE_LOCK_CONNECTION` に名前を指定してください。

```ini
DB_CACHE_LOCK_CONNECTION=locks
```

<!-- Laravel deletes expired rows about once an hour, so no scheduled task is required. To delete expired rows right away, run `cache:prune`, passing an optional store name to prune that store instead of the default store: -->
Laravel は期限切れの行を約 1 時間に 1 回削除するため、スケジュールされたタスクは不要です。期限切れの行をすぐに削除するには、`cache:prune` を実行してください。任意でストア名を渡すと、デフォルトのストアの代わりにそのストアを整理します。

```shell
laravel cache:prune
laravel cache:prune database
```

<!--
> [!NOTE]
> Inside a [database transaction](database.md#transactions) on the store's database, cache writes join the transaction and roll back if the transaction fails. To keep cache writes independent of your transactions, keep the cache on another database with `DB_CACHE_CONNECTION`. [Locks](#atomic-locks) don't join your transactions, so other requests see a lock as soon as you take it, and a rollback doesn't release it. On SQLite, which allows only one write at a time, locks do join the transaction, because a lock taken outside would wait for the transaction to end.
-->
> [!NOTE]
> ストアのデータベース上の [database transaction](database.md#transactions) 内では、キャッシュへの書き込みはトランザクションに参加し、トランザクションが失敗するとロールバックされます。キャッシュへの書き込みをトランザクションから独立させるには、`DB_CACHE_CONNECTION` を使ってキャッシュを別のデータベースに保存してください。[Locks](#atomic-locks) はトランザクションに参加しないため、ロックを取得するとすぐに他のリクエストからもそのロックが見えるようになり、ロールバックしても解放されません。同時に 1 つの書き込みしか許可しない SQLite では、ロックはトランザクションに参加します。トランザクションの外でロックを取得しようとすると、トランザクションが終了するまで待機することになるためです。

<a name="the-redis-store"></a>
<!-- ### The Redis store -->
### The Redis store

<!-- The `redis` store keeps cached values on the `cache` [Redis connection](redis.md#configuration), which uses database 1 unless you set `REDIS_CACHE_DB`, and keeps locks on the `default` connection. It also works with Valkey, including managed Valkey on [Laravel Cloud](https://laravel.com/cloud). Once your Redis connections are configured, select the `redis` store in your `.env` file: -->
`redis` ストアは、キャッシュされた値を `cache` の [Redis connection](redis.md#configuration) に、ロックを `default` 接続に保存します。`REDIS_CACHE_DB` を設定しない限り、この接続はデータベース 1 を使います。[Laravel Cloud](https://laravel.com/cloud) のマネージド Valkey を含む Valkey でも動作します。Redis 接続を設定したら、`.env` ファイルで `redis` ストアを選択してください。

```ini
CACHE_STORE=redis
```

<!-- If you'd like to send values or locks to other Redis connections, name them in `REDIS_CACHE_CONNECTION` and `REDIS_CACHE_LOCK_CONNECTION`. Redis expires keys on its own, so no pruning is needed. -->
値やロックを別の Redis 接続に送るには、`REDIS_CACHE_CONNECTION` と `REDIS_CACHE_LOCK_CONNECTION` に接続名を指定してください。Redis が自動的にキーを期限切れにするため、整理は不要です。

<!--
> [!WARNING]
> Flushing the `redis` store deletes every key in the `cache` connection's Redis database, whatever its prefix. Keep the `cache` connection on a Redis database of its own, as the default configuration does, and keep your own Redis keys in another database.
-->
> [!WARNING]
> `redis` ストアをフラッシュすると、プレフィックスに関係なく、`cache` 接続の Redis データベース内のすべてのキーが削除されます。デフォルト設定と同様に、`cache` 接続には専用の Redis データベースを使用し、独自の Redis キーは別のデータベースに保存してください。

<a name="the-failover-store"></a>
<!-- ### The failover store -->
### The failover store

<!-- If your primary cache store becomes unavailable, every request that reads or writes the cache fails with it. The `failover` store tries a list of stores in order, and moves on to the next store whenever an operation fails. `CACHE_FAILOVER_STORES` lists the stores, and defaults to `database,memory`: -->
主となるキャッシュストアが利用できなくなると、キャッシュを読み書きするすべてのリクエストも失敗します。`failover` ストアはストアのリストを順番に試し、操作が失敗するたびに次のストアへ進みます。`CACHE_FAILOVER_STORES` がストアのリストを指定し、デフォルトは `database,memory` です。

```ini
CACHE_STORE=failover
CACHE_FAILOVER_STORES=redis,database
```

<!-- Laravel logs a warning when a store starts failing. Values aren't copied between stores during failover, and [atomic locks](#atomic-locks) never fail over: locks always use the first store in the list, so taking a lock fails cleanly while that store is down. -->
ストアでエラーが発生し始めると、Laravel は警告を記録します。フェイルオーバー中にストア間で値をコピーすることはなく、[atomic locks](#atomic-locks) は決してフェイルオーバーしません。ロックは常にリストの最初のストアを使うため、そのストアの停止中はロックの取得が明確に失敗します。

<a name="using-several-stores"></a>
<!-- ### Using several stores -->
### Using several stores

<!-- Most applications only need the store that `CACHE_STORE` selects. Sometimes you'll want a second store as well, for example keeping reports in the database while everything else is in Redis. Pass the store's name to `cache.Use`, which returns a `*cache.Cache` with a method for each function on this page: -->
ほとんどのアプリケーションでは、`CACHE_STORE` が選択するストアだけで十分です。ただし、レポートをデータベースに保存し、それ以外をすべて Redis に保存する場合など、2 つ目のストアも使いたいことがあります。`cache.Use` にストア名を渡すと、このページの各関数に対応するメソッドを持つ `*cache.Cache` が返されます。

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
`cache.Use` は、[table of stores](#configuration) 内の任意のストアの名前、[store of your own](#cache-stores-of-your-own)、または [package](packages.md) が追加したストアを受け取ります。存在しないストアを指定した場合や、データベースのないアプリケーションで `database` ストアを指定した場合は、そのメソッドを呼び出したときに、修正すべき内容を示すメッセージとともにパニックが発生します。

<a name="using-the-cache"></a>
<!-- ## Using the cache -->
## Using the cache

<!-- The `cache` package's functions (`Get`, `Remember`, and the rest) take a `context.Context` first and use the cache of the application that the context carries. In a handler, pass the request, `r`. A [queued job](queues.md), an [event listener](events.md), or a [console command](console.md) passes the `ctx` it receives, so the same caching code works in each of them. -->
`cache` パッケージの関数（`Get`、`Remember` など）は、最初の引数として `context.Context` を受け取り、そのコンテキストが保持するアプリケーションのキャッシュを使用します。ハンドラーでは、リクエスト `r` を渡してください。[queued job](queues.md)、[event listener](events.md)、[console command](console.md) では、受け取った `ctx` を渡すため、同じキャッシュ用コードがいずれでも動作します。

<!-- If you'd like to use the cache in a goroutine that outlives the request, start the goroutine with [`r.Background`](context.md#background-work) and use the context it gives your function, rather than starting a goroutine of your own with `go`. -->
リクエストの終了後も動作し続ける goroutine でキャッシュを使用したい場合は、`go` で独自に goroutine を起動する代わりに、[`r.Background`](context.md#background-work) で goroutine を起動し、関数に渡されるコンテキストを使用してください。

<a name="retrieving-items"></a>
<!-- ### Retrieving items -->
### Retrieving items

<!-- Use `cache.Get` to retrieve a value as the type you write in brackets. Go can't work out the type from a key, so the brackets are required. `Get` reports `false` when the key is missing or expired. You may check whether a key has a value using `cache.Has`: -->
角括弧内に指定した型で値を取得するには、`cache.Get` を使ってください。Go はキーから型を推論できないため、角括弧は必須です。キーが存在しないか期限切れの場合、`Get` は `false` を返します。`cache.Has` でキーに値があるか確認できます。

```go
name, ok, err := cache.Get[string](r, "user:42:name")

cached, err := cache.Has(r, "user:42:name")
```

<!-- To retrieve a value and remove it from the cache in one call, use `cache.Pull`. For example, an invitation code should work only once: -->
1 回の呼び出しで値を取得してキャッシュから削除するには、`cache.Pull` を使ってください。たとえば、招待コードは 1 回だけ使用できるようにするべきです。

```go
code, ok, err := cache.Pull[string](r, "invitation:42:code")
```

<!-- To fetch several keys in a single call, use `cache.Many`. It returns a map from each key that has a value to that value, so a missing key is missing from the map: -->
1 回の呼び出しで複数のキーを取得するには、`cache.Many` を使ってください。値が存在する各キーとその値のマップを返すため、存在しないキーはマップにも含まれません。

```go
names, err := cache.Many[string](r, "user:1:name", "user:2:name")
```

<a name="retrieve-and-store"></a>
<!-- ### Retrieve and store -->
### Retrieve and store

<!-- Frequently, you'll want to read a value from the cache and compute it when it's missing. `cache.Remember` handles both in one call: it returns the cached value if there is one, or calls your function and stores what the function returns for the given duration. For example, this caches the titles of your published posts for an hour: -->
キャッシュから値を読み取り、値がなければ計算したい場合はよくあります。`cache.Remember` は両方を 1 回の呼び出しで処理します。キャッシュされた値があれば返し、なければ関数を呼び出して、その戻り値を指定した期間保存します。たとえば、次のコードは公開済み投稿のタイトルを 1 時間キャッシュします。

```go
titles, err := cache.Remember(r, "posts:titles", time.Hour, func(ctx context.Context) ([]string, error) {
	return db.Table("posts").WhereNotNull("published_at").Pluck[string](ctx, "title")
})
```

<!-- If your function returns an error, `Remember` returns the error without caching anything. -->
関数がエラーを返すと、`Remember` は何もキャッシュせずにそのエラーを返します。

<!-- If several requests miss the cache at the same time, each of them calls the function. When the work should only run once at a time, coordinate it with an [atomic lock](#atomic-locks). -->
複数のリクエストで同時にキャッシュミスが発生すると、それぞれが関数を呼び出します。処理を一度に 1 つだけ実行する必要がある場合は、[atomic lock](#atomic-locks) で調整してください。

<a name="stale-while-revalidate"></a>
<!-- ### Stale while revalidate -->
### Stale while revalidate

<!-- With `Remember`, the first request that finds an expired value must wait while your function recomputes it. For slow queries or API calls, `cache.Flexible` avoids that wait by serving the stale value right away while it refreshes the value in the background. Pass how long the value stays fresh, then how long Laravel may serve it in total: -->
`Remember` では、期限切れの値を最初に見つけたリクエストは、関数が再計算する間待つ必要があります。遅いクエリや API 呼び出しでは、`cache.Flexible` が古い値をすぐに返しながらバックグラウンドで更新することで、この待ち時間をなくします。値を最新とみなす期間と、Laravel がその値を提供できる合計期間を順番に渡してください。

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
最初の 5 分間、`Flexible` はキャッシュされた値をそのまま返します。5 分から 10 分の間は、古い値をすぐに返し、新しい goroutine で関数を呼び出して値を置き換えるため、リクエストは待ちません。10 分後に値は期限切れになり、次のリクエストは `Remember` と同様に、`Flexible` が返る前に関数を呼び出します。

<!-- Because the background call may finish after the response is sent, it receives a context that the end of the request doesn't cancel. Use that `ctx`, not the request, for the work inside your function. If the background call fails, Laravel logs the error and keeps serving the stale value. -->
バックグラウンドの呼び出しはレスポンスの送信後に完了することもあるため、リクエストが終了してもキャンセルされないコンテキストを受け取ります。関数内の処理にはリクエストではなく、その `ctx` を使ってください。バックグラウンドの呼び出しが失敗すると、Laravel はエラーを記録し、古い値を引き続き提供します。

<a name="storing-items"></a>
<!-- ### Storing items -->
### Storing items

<!-- Use `cache.Put` to store a value for a given lifetime. Every cached value needs a lifetime, so give values that rarely change a longer one: -->
指定した有効期間で値を保存するには、`cache.Put` を使ってください。キャッシュするすべての値には有効期間が必要なため、ほとんど変わらない値には長い期間を指定してください。

```go
err := cache.Put(r, "user:42:name", "Taylor", 10*time.Minute)

err = cache.Put(r, "settings", map[string]string{"theme": "dark"}, 24*time.Hour)
```

<!-- Values are stored as JSON, so you may store anything that `encoding/json` can encode, and read it back as any type it decodes into. If `Get` finds a value that doesn't decode as the type you ask for, it returns an error rather than reporting `false`. By contrast, `Remember` and `Flexible` treat such a value as missing and compute it again, so a deploy that changes a struct's fields keeps working. -->
値は JSON として保存されるため、`encoding/json` がエンコードできるものを保存し、デコード可能な任意の型で読み取れます。`Get` が要求された型にデコードできない値を見つけると、`false` ではなくエラーを返します。一方、`Remember` と `Flexible` はそのような値を存在しないものとして再計算するため、構造体のフィールドを変更するデプロイ後も動作し続けます。

<!-- Use `cache.Add` to store a value only if the key doesn't have one yet. Laravel checks and writes in one step, and `Add` reports `true` if it stored the value and `false` if another request got there first: -->
キーにまだ値がない場合だけ保存するには、`cache.Add` を使ってください。Laravel は確認と書き込みを 1 つの操作で行います。`Add` は値を保存した場合に `true` を、別のリクエストが先に保存した場合に `false` を返します。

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
複数のキーと値を同じ有効期間で保存するには `cache.PutMany` を使い、既存のキーの値を書き直さずに新しい有効期間を設定するには `cache.Touch` を使ってください。`Touch` は、そのキーに有効期間を更新できる値があったかどうかを返します。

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
整数カウンタを増やして新しい値を返すには、`cache.IncrementOrAdd` を使ってください。カウンタがまだ存在しなければ、`IncrementOrAdd` が指定した値と有効期間で作成します。たとえば、次のコードは 1 分間の区間でクライアントのリクエスト数を数えます。

```go
hits, err := cache.IncrementOrAdd(r, "hits:"+r.IP(), 1, time.Minute)
```

<!-- `cache.Increment` adjusts an existing counter without changing its lifetime, and reports `false` if the key doesn't exist. To decrement a counter, pass a negative amount: -->
`cache.Increment` は有効期間を変えずに既存のカウンタを調整し、キーが存在しない場合は `false` を返します。カウンタを減らすには、負の値を渡してください。

```go
visits, ok, err := cache.Increment(r, "visits", 1)

remaining, ok, err := cache.Increment(r, "credits", -1)
```

<a name="removing-items"></a>
<!-- ### Removing items -->
### Removing items

<!-- Use `cache.Forget` to remove a single key, or `cache.Flush` to clear every value in the store: -->
1 つのキーを削除するには `cache.Forget` を、ストアのすべての値を消去するには `cache.Flush` を使ってください。

```go
err := cache.Forget(r, "user:42:name")

err = cache.Flush(r)
```

<!-- You may also flush the default store, or a store by name, using the `cache:clear` command: -->
`cache:clear` コマンドで、デフォルトのストアや名前を指定したストアをフラッシュすることもできます。

```shell
laravel cache:clear
laravel cache:clear database
```

<!-- Each running process keeps a `memory` store of its own, so `cache:clear` can't clear the `memory` store of a running web server. Restart the server to clear a `memory` store instead. -->
実行中の各プロセスは独自の `memory` ストアを保持するため、`cache:clear` では実行中のウェブサーバーの `memory` ストアを消去できません。`memory` ストアを消去するには、サーバーを再起動してください。

<!--
> [!WARNING]
> Flushing ignores `CACHE_PREFIX`. Flushing a `database` store empties the entire cache table, including values written by other applications that share that table.
-->
> [!WARNING]
> フラッシュは `CACHE_PREFIX` を無視します。`database` ストアをフラッシュすると、そのテーブルを共有する他のアプリケーションが書き込んだ値も含め、キャッシュテーブル全体が空になります。

<a name="memoizing-reads"></a>
<!-- ### Memoizing reads -->
### Memoizing reads

<!-- When a single request reads the same cache key several times (a settings value that a middleware, the layout, and the handler each need, for example), `cache.Memo` avoids the extra round trips to the store. It returns the default store with a memo, which keeps each value it reads in memory for the rest of the current request: -->
1 つのリクエストで同じキャッシュキーを何度も読み取る場合（たとえば、ミドルウェア、レイアウト、ハンドラーのそれぞれが必要とする設定値）、`cache.Memo` を使うとストアとの余分な往復を避けられます。これはメモ付きのデフォルトストアを返し、読み取った各値を現在のリクエストが終了するまでメモリに保持します:

```go
settings := cache.Memo()

theme, ok, err := settings.Get[string](r, "settings:theme") // Reads the store...
theme, ok, err = settings.Get[string](r, "settings:theme")  // Served from memory...
```

<!-- Every `cache.Memo()` in one request shares the same memo, so a middleware and a handler read the store once between them. To memoize another store, call `Memo` on it: `cache.Use("database").Memo()`. Writing or forgetting a key clears its memoized value, so the request always sees its own writes. -->
1 つのリクエスト内のすべての `cache.Memo()` は同じメモを共有するため、ミドルウェアとハンドラーを合わせてもストアの読み取りは 1 回だけです。別のストアをメモ化するには、そのストアで `Memo` を呼び出します: `cache.Use("database").Memo()`。キーへの書き込みやキーの削除を行うと、メモ化された値がクリアされるため、リクエストは常に自身の書き込みを参照できます。

<a name="atomic-locks"></a>
<!-- ## Atomic locks -->
## Atomic locks

<!-- Atomic locks let you coordinate work so only one process runs a critical section at a time, like generating an expensive report that several users request at once. Locks on the `database` and `redis` stores are shared by every process and server. Locks on the `memory` store only coordinate within a single process, and the `discard` store doesn't enforce locks. -->
アトミックロックを使うと、複数のユーザーが同時に要求する高コストなレポートの生成などで、一度に 1 つのプロセスだけがクリティカルセクションを実行するよう処理を調整できます。`database` ストアと `redis` ストアのロックは、すべてのプロセスとサーバーで共有されます。`memory` ストアのロックは単一のプロセス内でのみ調整を行い、`discard` ストアはロックを強制しません。

<a name="managing-locks"></a>
<!-- ### Managing locks -->
### Managing locks

<!-- Call `cache.Lock` with a lock name and the longest time to hold the lock. `Run` tries to acquire the lock, runs your function if it succeeds, and releases the lock automatically when the function returns or panics. In this example, a request that arrives while the report is being generated gets a message instead of generating the report a second time: -->
ロック名とロックを保持する最長時間を指定して `cache.Lock` を呼び出します。`Run` はロックの取得を試み、成功すると指定した関数を実行し、その関数が戻るかパニックを起こすとロックを自動的に解放します。この例では、レポートの生成中に届いたリクエストには、レポートを再度生成する代わりにメッセージを返します:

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
ロックが利用できない場合は、待機時間と実行する関数を渡して `BlockRun` で待機できます。時間切れになるまでにロックを取得できない場合、`BlockRun` は `*cache.LockTimeoutError` を返します。これを `web.Fail` に渡すと、Laravel は `423 Locked` レスポンスとしてレンダリングします:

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
[refreshing a lock](#refreshing-locks) 場合や別のプロセスでロックを解放する場合など、取得と解放を自分で管理するには、`Acquire` または `Block` を `defer lock.Release(r)` と組み合わせて呼び出します。

<!-- To handle a timeout yourself (to ask the user to try again later, for example), check the error with `errors.AsType`: -->
タイムアウトを自分で処理するには（たとえば、後でもう一度試すようユーザーに案内する場合）、`errors.AsType` でエラーを確認します:

```go
if _, ok := errors.AsType[*cache.LockTimeoutError](err); ok {
	// Unable to acquire the lock...
}
```

<!-- When protecting a [database transaction](database.md#transactions) with a lock, take the lock before you start the transaction, so the lock is released only after the transaction commits. -->
ロックで [database transaction](database.md#transactions) を保護する場合は、トランザクションを開始する前にロックを取得し、トランザクションのコミット後にだけロックが解放されるようにしてください。

<!--
> [!WARNING]
> When acquiring a lock manually with `Acquire` or `Block`, release every lock you take with `Release` (or prefer `Run` and `BlockRun`, which release automatically). A lock you don't release stays held until its time runs out, so choose a time longer than the work the lock protects, or [refresh](#refreshing-locks) the lock as the work progresses.
-->
> [!WARNING]
> `Acquire` または `Block` で手動でロックを取得する場合は、取得したすべてのロックを `Release` で解放してください（または、自動的に解放する `Run` と `BlockRun` を優先して使用してください）。解放しないロックは有効期間が切れるまで保持されるため、ロックで保護する処理よりも長い時間を選ぶか、処理の進行に合わせてロックを [refresh](#refreshing-locks) してください。

<a name="managing-locks-across-processes"></a>
<!-- ### Managing locks across processes -->
### Managing locks across processes

<!-- Sometimes you need to take a lock in one process and release it in another, like taking a lock in a handler and releasing it when a [queued job](queues.md) completes. `Owner` returns the token that identifies the lock's holder, so pass that token to the job: -->
ハンドラーでロックを取得し、[queued job](queues.md) が完了したときに解放する場合のように、あるプロセスでロックを取得し、別のプロセスで解放する必要があることもあります。`Owner` はロックの保持者を識別するトークンを返すので、そのトークンをジョブに渡してください。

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
ジョブ内で、`cache.RestoreLock` と所有者トークンを使ってロックを復元し、解放します。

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
現在の所有者に関係なくロックを解放するには、`ForceReleaseLock` を呼び出します。

```go
err := cache.ForceReleaseLock(r, "processing")
```

<a name="refreshing-locks"></a>
<!-- ### Refreshing locks -->
### Refreshing locks

<!-- For long-running work, take a short lock and extend it as the work progresses rather than guessing a long time up front. `Refresh` extends the lock by its original lifetime from now, and reports `false` if another owner holds the lock: -->
長時間実行される処理では、あらかじめ長い時間を推測するのではなく、有効期間の短いロックを取得し、処理の進行に合わせて延長してください。`Refresh` は現在の時点から元の有効期間分だけロックを延長し、別の所有者がロックを保持している場合は `false` を返します。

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
ロックの有効期間が切れ、その間に誰も取得していなかった場合、`Refresh` はロックを再取得し、`true` を返します。ロックが空いていた間に別のプロセスが処理の一部を実行した可能性があるため、各ステップの後ではなく前に更新してください。

<!-- Because a restored lock doesn't know its original lifetime, extend it with `RefreshFor` instead (`RefreshFor(ctx, 2*time.Minute)`). -->
復元されたロックは元の有効期間を認識していないため、代わりに `RefreshFor` で延長してください（`RefreshFor(ctx, 2*time.Minute)`）。

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- The cache writes a `debug` [log](logging.md) line for every key it reads, writes, or removes. Each line includes the store's name and the key without `CACHE_PREFIX`, and leaves out cached values. A line written during a request carries the request's ID, so you may find every key one request read. Show these lines by setting the log level to `debug`: -->
キャッシュは、読み取り、書き込み、削除を行うすべてのキーについて、`debug` の [log](logging.md) を 1 行記録します。各行にはストア名と `CACHE_PREFIX` を除いたキーが含まれ、キャッシュされた値は含まれません。リクエスト中に記録された行にはリクエスト ID が含まれるため、1 つのリクエストが読み取ったすべてのキーを探せます。ログレベルを `debug` に設定すると、これらの行が表示されます。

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
| メッセージ | 書き込まれるタイミング |
| --- | --- |
| `cache hit` | 読み取りで値が見つかったとき。 |
| `cache missed` | 読み取りで値が見つからなかったとき。 |
| `cache written` | 値が保存されたとき、またはカウンターが変化したとき。 |
| `cache forgotten` | キーが削除されたとき。 |
| `cache flushed` | ストアがフラッシュされたとき。 |

<a name="cache-stores-of-your-own"></a>
<!-- ## Cache stores of your own -->
## Cache stores of your own

<!-- To store cached values in a backend without a built-in store, like Memcached, implement the `cache.Store` interface. Your store only needs to keep bytes by key; Laravel handles JSON encoding, key prefixes, lifetimes, and logging for you: -->
Memcached のように組み込みのストアがないバックエンドにキャッシュ値を保存するには、`cache.Store` インターフェースを実装します。ストアはキーごとにバイト列を保持するだけで済みます。JSON エンコーディング、キーのプレフィックス、有効期間、ログ記録は Laravel が処理します。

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
各メソッドのドキュメントコメントには、そのメソッドが行うべき処理が記載されています。`Add` と [rate limiting](rate-limiting.md) が依存するため、`CompareAndSwap` は確認と書き込みを 1 つの操作で行う必要があります。バックエンドが 1 回の往復で複数のキーを読み書きできる場合は、`cache.ManyStore` の `GetMany` と `PutMany` メソッドも実装でき、`cache.Many` と `cache.PutMany` がそれらを使います。バックエンドが削除されるまで期限切れの値を保持する場合は、`cache.PruningStore` の `Prune` メソッドを実装してください。`cache:prune` がそれを呼び出します。

<!-- Register your store by name in the `Register` option of `bootstrap/app.go`. In this example, `stores` is a package of your own that holds the Memcached store: -->
`bootstrap/app.go` の `Register` オプションで、名前を指定してストアを登録してください。次の例の `stores` は、Memcached ストアを含む独自のパッケージです。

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
[package](packages.md#what-a-package-can-add) は、`Register` メソッド内で `app.CacheStore` を使い、同じ方法でストアを登録します。次に、`.env` ファイルでそのストアを選択してください。

```ini
CACHE_STORE=memcached
```

<!-- The name works everywhere else a store's name does, including `cache.Use("memcached")` and `CACHE_FAILOVER_STORES=memcached,memory`. A store with the name of a built-in store, like `redis`, replaces the built-in store. -->
この名前は、`cache.Use("memcached")` や `CACHE_FAILOVER_STORES=memcached,memory` を含め、ストア名を使用できるすべての場所で使用できます。`redis` のような組み込みストアと同じ名前のストアは、その組み込みストアを置き換えます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store, as described in [configuring your tests](testing.md#configuring-your-tests). Each test runs with its own application and starts with an empty cache. `client.Context()` carries the test's application, so you may pass it to any function in the `cache` package inside your tests: -->
テストは、[configuring your tests](testing.md#configuring-your-tests) で説明するように `memory` ストアを使います。各テストは独自のアプリケーションで実行し、空のキャッシュから始まります。`client.Context()` はテストのアプリケーションを保持するため、テスト内で `cache` パッケージの任意の関数に渡せます。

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
キャッシュ値はアプリケーションの時計に基づいて期限切れになるため、待つ代わりに [time travel](testing.md#time-travel)（`client.Travel(2 * time.Hour)`）を使用して、値の期限が切れた後の動作をテストできます。
