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
アプリケーションが行う処理の中には、計算に数秒かかるレポートや、呼び出し頻度に制限のあるAPIへの呼び出しなど、時間がかかるものがあります。結果がリクエストのたびに変わらない場合は、しばらくキャッシュしておくことで、後続のリクエストでは同じ処理を繰り返さずに保存済みの値を読み取れます。

<!-- Laravel gives you one API for every cache store, so you may start with the memory store and move to a database or Redis without changing your code. For example, this dashboard handler counts the users at most once every 10 minutes: -->
Laravelはすべてのキャッシュストアに共通のAPIを提供しているため、メモリストアから始めて、コードを変更せずにデータベースやRedisへ移行できます。たとえば、次のダッシュボードハンドラは、10分間に最大1回だけユーザー数を数えます。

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
`.env`ファイルの`CACHE_STORE`変数で、キャッシュの値を保存する場所を選択します。Laravelには次のストアが含まれています:

<!--
| Store | Keeps values |
| --- | --- |
| `memory` | In each process's memory, for as long as the process runs. This is the default. |
| `database` | In a database table that every server shares, which you create as [the database store](#the-database-store) describes. |
| `redis` | In a [Redis](#the-redis-store) server that every server shares. |
| `failover` | In the first of several stores that works, as [the failover store](#the-failover-store) describes. |
| `discard` | Nowhere. Every read misses, which turns caching off. |
-->
| ストア | 値の保存先 |
| --- | --- |
| `memory` | 各プロセスのメモリ内に、そのプロセスが実行されている間保持します。これがデフォルトです。 |
| `database` | すべてのサーバーで共有するデータベーステーブル内。このテーブルは、[the database store](#the-database-store)の説明に従って作成します。 |
| `redis` | すべてのサーバーが共有する [Redis](#the-redis-store) サーバー内。 |
| `failover` | [the failover store](#the-failover-store)で説明されているように、複数のストアのうち最初に動作するストアに保存します。 |
| `discard` | どこにも保存しません。すべての読み取りがキャッシュミスとなり、キャッシュが無効になります。 |

<!-- The `memory` store is fine while your application runs on one server. Once you run several servers that should share cached values, [locks](#atomic-locks), and [rate limits](rate-limiting.md), switch to the `database` store, or to `redis` when you run a Redis server: -->
アプリケーションを1台のサーバーで実行している間は、`memory`ストアで十分です。キャッシュされた値、[locks](#atomic-locks)、[rate limits](rate-limiting.md)を共有する必要がある複数のサーバーで実行するようになったら、`database`ストアに切り替えるか、Redisサーバーを実行している場合は`redis`に切り替えてください:

```ini
CACHE_STORE=database
```

<!-- Laravel puts `CACHE_PREFIX` in front of every key, so applications that share a store don't read each other's values. The prefix defaults to one built from your application's name, such as `laravel_cache_`. -->
Laravelはすべてのキーの先頭に`CACHE_PREFIX`を付けるため、ストアを共有するアプリケーションが互いの値を読み取ることはありません。プレフィックスのデフォルトは、`laravel_cache_`など、アプリケーション名から作成されたものです。

<a name="the-database-store"></a>
<!-- ### The database store -->
### The database store

<!-- The `database` store keeps values in a `cache` table and [locks](#atomic-locks) in a `cache_locks` table, on the database that `DATABASE_URL` names. New applications don't include these tables, so create both before you switch to the store. Generate a [migration](migrations.md) first. The `make:migration` command creates the file and adds it to the `All` list in `database/migrations/migrations.go`: -->
`database`ストアは、`DATABASE_URL`で指定されたデータベースの`cache`テーブルに値を、`cache_locks`テーブルに[locks](#atomic-locks)を保存します。新しいアプリケーションにはこれらのテーブルが含まれていないため、このストアに切り替える前に両方を作成してください。まず[migration](migrations.md)を生成します。`make:migration`コマンドはファイルを作成し、`database/migrations/migrations.go`内の`All`リストに追加します:

```shell
go run . make:migration create_cache_table
```

<!-- Then create both tables in the migration's function, and run `go run . migrate`: -->
次に、マイグレーションの関数内で両方のテーブルを作成し、`go run . migrate`を実行します:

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
別のテーブル名を使いたい場合は、`DB_CACHE_TABLE`と`DB_CACHE_LOCK_TABLE`を設定してください。キャッシュを別のデータベースに保存するには、そのデータベースを[`cfg.Database.Connections`](database.md#using-more-than-one-database)に追加し、`DB_CACHE_CONNECTION`でその名前を指定してください。

<!-- The store deletes expired rows about once an hour, so you don't need to schedule a cleanup. If you'd like the expired rows gone at once, such as before you check the table's size, run `cache:prune`. Pass a store's name to prune that store instead of the store that `CACHE_STORE` names: -->
ストアは期限切れの行を約1時間に1回削除するため、クリーンアップをスケジュールする必要はありません。テーブルのサイズを確認する前など、期限切れの行をすぐに削除したい場合は、`cache:prune`を実行してください。`CACHE_STORE`で指定されたストアではなく、別のストアの期限切れの行を削除するには、そのストア名を渡してください:

```shell
go run . cache:prune
go run . cache:prune database
```

<a name="the-redis-store"></a>
<!-- ### The Redis store -->
### The Redis store

<!-- Redis keeps values in memory, so reads and writes are faster than a database's, and Redis expires each value on its own schedule. Managed Valkey on [Laravel Cloud](https://laravel.com/cloud) works as well. Once your [Redis connections](redis.md#connections) are configured, choose the store in your `.env` file: -->
Redisは値をメモリに保存するため、読み書きがデータベースより高速で、各値の有効期限を独自のスケジュールで処理します。[Laravel Cloud](https://laravel.com/cloud)上のマネージドValkeyも利用できます。[Redis connections](redis.md#connections)を設定したら、`.env`ファイルでストアを選択してください:

```ini
CACHE_STORE=redis
```

<!-- The store keeps values on the `cache` Redis connection, which uses database 1 unless you set `REDIS_CACHE_DB`. It keeps locks on the `default` connection. If you'd like to use other connections, name them in `REDIS_CACHE_CONNECTION` and `REDIS_CACHE_LOCK_CONNECTION`. -->
ストアは`cache` Redis接続に値を保存します。この接続は、`REDIS_CACHE_DB`を設定しない限り、データベース1を使用します。ロックは`default`接続に保存します。別の接続を使いたい場合は、`REDIS_CACHE_CONNECTION`と`REDIS_CACHE_LOCK_CONNECTION`でその名前を指定してください。

<!--
> [!WARNING]
> Flushing the `redis` store empties the whole Redis database of the `cache` connection, whatever each key's prefix. Keep your own Redis keys in another database. Locks stay on the `default` connection, so a flush doesn't release them.
-->
> [!WARNING]
> `redis`ストアをフラッシュすると、各キーのプレフィックスに関係なく、`cache`接続のRedisデータベース全体が空になります。独自のRedisキーは別のデータベースに保存してください。ロックは`default`接続に残るため、フラッシュしても解放されません。

<a name="the-failover-store"></a>
<!-- ### The failover store -->
### The failover store

<!-- When your cache's server goes down, every request that reads the cache fails too. The `failover` store keeps values in the first of several stores that works, so during an outage your application keeps caching in the next store: -->
キャッシュサーバーがダウンすると、キャッシュを読み取るすべてのリクエストも失敗します。`failover`ストアは、複数のストアのうち最初に動作するストアに値を保存するため、障害発生中もアプリケーションは次のストアでキャッシュを継続します。

```ini
CACHE_STORE=failover
CACHE_FAILOVER_STORES=redis,database
```

<!-- `CACHE_FAILOVER_STORES` lists the stores in order, and defaults to `database,memory`. When a store fails, Laravel logs a warning and tries the next store. Laravel always tries the last store, so when every store is down, the call returns the last store's error. -->
`CACHE_FAILOVER_STORES`はストアを順番に列挙し、デフォルトは`database,memory`です。ストアで障害が発生すると、Laravelは警告をログに記録し、次のストアを試します。Laravelは必ず最後のストアを試すため、すべてのストアがダウンしている場合、呼び出しは最後のストアのエラーを返します。

<!-- Locks don't fail over. They always use the first store, so taking a lock fails while that store is down. A lock in the second store couldn't stop another process from taking the same lock in the first store once the first store recovers. -->
ロックはフェイルオーバーしません。常に最初のストアを使用するため、そのストアがダウンしている間はロックの取得に失敗します。2番目のストアにあるロックでは、最初のストアが復旧した後に、別のプロセスが最初のストアで同じロックを取得することを防げません。

<a name="using-several-stores"></a>
<!-- ### Using several stores -->
### Using several stores

<!-- `CACHE_STORE` chooses the store that the `cache` package's functions use. Sometimes you'll want a second store as well, such as to keep reports in the database while everything else is in Redis. Pass the store's name to `cache.Named`, which returns a `*cache.Cache` with a method for each function on this page: -->
`CACHE_STORE`は、`cache`パッケージの関数が使用するストアを選択します。レポートはデータベースに保存し、それ以外はすべてRedisに保存する場合など、2つ目のストアも使用したいことがあります。ストア名を`cache.Named`に渡すと、このページの各関数に対応するメソッドを持つ`*cache.Cache`が返されます。

```go
reports := cache.Named(r, "database")

total, err := reports.Remember[int](r, "reports:total", time.Hour, func(ctx context.Context) (int, error) {
	return db.Table("orders").Count(ctx)
})
```

<!-- `cache.Named` takes the name of any store in the [table of stores](#configuration), or of a store that a [package](packages.md) added. Each store opens the first time you name it and stays open while the application runs, so naming the `memory` store twice gives you the same values both times. Naming a store that doesn't exist, or the `database` store in an application without a database, panics with a message that says what to fix. -->
`cache.Named`は、[table of stores](#configuration)内の任意のストアの名前、または[package](packages.md)が追加したストアの名前を受け取ります。各ストアは名前を初めて指定したときに開かれ、アプリケーションの実行中は開いたままになるため、`memory`ストアを2回指定すると、どちらも同じ値が得られます。存在しないストアを指定した場合や、データベースのないアプリケーションで`database`ストアを指定した場合は、修正すべき点を示すメッセージとともにパニックが発生します。

<a name="using-the-cache"></a>
<!-- ## Using the cache -->
## Using the cache

<!-- The `cache` package's functions, such as `Get` and `Remember`, take a context first and use the cache of the application that the context carries. In a handler, pass the request, `r`. A [job](queues.md), a [listener](events.md), or a [command](console.md) passes the `ctx` it receives, so the same caching code works in each of them. -->
`Get`や`Remember`などの`cache`パッケージの関数は、最初の引数にコンテキストを受け取り、そのコンテキストが保持するアプリケーションのキャッシュを使用します。ハンドラーでは、リクエストである`r`を渡します。[job](queues.md)、[listener](events.md)、または[command](console.md)は、受け取った`ctx`を渡すため、いずれでも同じキャッシュ処理のコードが動作します。

<a name="retrieving-items"></a>
<!-- ### Retrieving items -->
### Retrieving items

<!-- `Get` returns a value as the type you ask for, and reports `false` when the key is missing or expired. Go can't work out the type from a key, so write the type in brackets. `Has` tells you whether a key has a value: -->
`Get`は指定した型で値を返し、キーが存在しないか有効期限が切れている場合は`false`を返します。Goはキーから型を推論できないため、角括弧内に型を記述してください。`Has`は、キーに値があるかどうかを示します。

```go
name, ok, err := cache.Get[string](r, "user:42:name")

has, err := cache.Has(r, "user:42:name")
```

<!-- `Many` reads several keys at once and returns a map from each key it found to that key's value. A key with no value is missing from the map: -->
`Many` は複数のキーを一度に読み取り、見つかった各キーをその値に対応付けたマップを返します。値のないキーはマップに含まれません:

```go
names, err := cache.Many[string](r, "user:1:name", "user:2:name")
```

<!-- `Pull` retrieves a value and removes it in one call. Use it for a value that's good for only one use, such as an invitation code: -->
`Pull` は1回の呼び出しで値を取得し、削除します。招待コードなど、1回だけ使用できる値に使います:

```go
code, ok, err := cache.Pull[string](r, "invitation:42:code")
```

<!-- The cache stores values as JSON, so you may cache anything that `encoding/json` can encode, and read it back as any type it decodes into. A value that doesn't decode as the type you ask for is an error. -->
キャッシュは値を JSON として保存するため、`encoding/json` がエンコードできるものは何でもキャッシュでき、デコード可能な任意の型として読み出せます。指定した型にデコードできない値はエラーになります。

<a name="retrieve-and-store"></a>
<!-- ### Retrieve and store -->
### Retrieve and store

<!-- Most often, you'll want to read a value and compute it when it's missing. `Remember` does both: it returns the cached value, or calls your function and caches what the function returns. For example, this caches the titles of your published posts for an hour: -->
多くの場合、値を読み取り、存在しなければ計算したいでしょう。`Remember` はその両方を行います。キャッシュされた値を返すか、指定した関数を呼び出してその戻り値をキャッシュします。たとえば、次の例では公開済みの投稿のタイトルを1時間キャッシュします:

```go
titles, err := cache.Remember(r, "posts:titles", time.Hour, func(ctx context.Context) ([]string, error) {
	var titles []string
	err := db.Table("posts").WhereNotNull("published_at").Pluck(ctx, "title", &titles)

	return titles, err
})
```

<!-- When the function fails, `Remember` returns its error and caches nothing. A cached value that no longer decodes as the type you ask for, such as after a deploy changes a struct's fields, counts as missing, so `Remember` calls the function again. -->
関数が失敗すると、`Remember` はそのエラーを返し、何もキャッシュしません。デプロイで構造体のフィールドが変更された場合など、キャッシュされた値が指定した型にデコードできなくなると、その値は存在しないものとして扱われるため、`Remember` は関数を再度呼び出します。

<!-- When several requests miss at the same time, each of them calls the function. If the work must happen only once at a time, coordinate it with a [lock](#atomic-locks). -->
複数のリクエストで同時にキャッシュミスが発生すると、それぞれが関数を呼び出します。処理を同時に1つだけ実行する必要がある場合は、[lock](#atomic-locks) を使って実行を調整してください。

<a name="stale-while-revalidate"></a>
<!-- ### Stale while revalidate -->
### Stale while revalidate

<!-- With `Remember`, the first request that finds an expired value waits while your function runs. When the function takes seconds, that request is slow. `Flexible` avoids the wait by serving the old value while it computes a new one in the background. Pass how long the value stays fresh, then how long Laravel may serve the value in total: -->
`Remember` では、有効期限切れの値を最初に見つけたリクエストは、関数の実行中に待機します。関数の実行に数秒かかると、そのリクエストは遅くなります。`Flexible` は、バックグラウンドで新しい値を計算する間、古い値を返すことで待機を回避します。値が新鮮な状態を保つ期間と、Laravel がその値を返すことのできる合計期間を順に渡してください:

```go
posts, err := cache.Flexible(r, "posts:count", 5*time.Minute, 10*time.Minute, func(ctx context.Context) (int, error) {
	return db.Table("posts").Count(ctx)
})
```

<!-- For the first 5 minutes, `Flexible` returns the cached value. Between 5 and 10 minutes, it returns the cached value right away and calls the function in a new goroutine to replace it, so no request waits. After 10 minutes, the value has expired, and the function runs before `Flexible` returns, as with `Remember`. -->
最初の 5 分間は、`Flexible` はキャッシュされた値を返します。5 分から 10 分の間は、キャッシュされた値を即座に返し、新しい goroutine で関数を呼び出して値を置き換えるため、リクエストが待機することはありません。10 分を過ぎると値の有効期限が切れ、`Remember` と同様に、`Flexible` が戻る前に関数が実行されます。

<!-- The background call may finish after the response is sent, so it receives a context that the end of the request doesn't cancel. Use that context, not the request's, for the work inside the function. If the background call fails, Laravel logs the error and keeps serving the stale value. -->
バックグラウンド呼び出しはレスポンスの送信後に完了することがあるため、リクエストが終了してもキャンセルされないコンテキストを受け取ります。関数内の処理には、リクエストのコンテキストではなく、そのコンテキストを使用してください。バックグラウンド呼び出しが失敗した場合、Laravel はエラーをログに記録し、古い値を返し続けます。

<a name="storing-items"></a>
<!-- ### Storing items -->
### Storing items

<!-- `Put` stores a value for a length of time. Every value has a lifetime, so give a value that rarely changes a long one: -->
`Put` は指定した期間、値を保存します。すべての値には有効期間があるため、ほとんど変更されない値には長い有効期間を設定してください。

```go
err := cache.Put(r, "user:42:name", "Taylor", 10*time.Minute)

err = cache.Put(r, "settings", map[string]string{"theme": "dark"}, 24*time.Hour)
```

<!-- To store several values with the same lifetime, pass a map of keys and values to `PutMany`: -->
複数の値を同じ有効期間で保存するには、キーと値のマップを `PutMany` に渡します。

```go
err = cache.PutMany(r, map[string]any{"user:1:name": "Taylor", "user:2:name": "Abigail"}, 10*time.Minute)
```

<!-- `Add` stores a value only when the key doesn't have one, and reports whether it stored the value. Laravel checks and writes in one step, so when several requests race, exactly one of them wins. For example, this lets only one request start generating the monthly report: -->
`Add` はキーに値がない場合にのみ値を保存し、値を保存したかどうかを返します。Laravel は確認と書き込みを一度の操作で行うため、複数のリクエストが競合した場合、成功するのはそのうちのちょうど 1 つです。たとえば、これにより、月次レポートの生成を開始できるリクエストを 1 つだけにできます。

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
`Touch` はキャッシュされた値を変更せずに新しい有効期間を設定し、有効期間を更新する対象の値がキーにあったかどうかを返します。

```go
touched, err := cache.Touch(r, "report:monthly", 30*time.Minute)
```

<a name="counters"></a>
<!-- ### Counters -->
### Counters

<!-- `IncrementOrAdd` adds to a counter and returns the new value. When the counter is missing, `IncrementOrAdd` creates it with the amount and lifetime you give. For example, this counts a client's requests in the minute after the client's first request: -->
`IncrementOrAdd` はカウンターに加算し、新しい値を返します。カウンターが存在しない場合、`IncrementOrAdd` は指定された量と有効期間でカウンターを作成します。たとえば、これはクライアントの最初のリクエストから 1 分間、そのクライアントのリクエストを数えます。

```go
hits, err := cache.IncrementOrAdd(r, "hits:"+r.IP(), 1, time.Minute)
```

<!-- `Increment` changes only a counter that already exists, and keeps the counter's lifetime. It reports `false` when the key is missing. To subtract, pass a negative amount: -->
`Increment` は既存のカウンターのみを変更し、カウンターの有効期間を維持します。キーが存在しない場合は `false` を返します。減算するには、負の量を渡します。

```go
visits, ok, err := cache.Increment(r, "visits", 1)

credits, ok, err := cache.Increment(r, "credits", -1)
```

<!-- Every store adds to a counter in one step, so when two requests increment the same counter at once, both of them count. -->
どのストアもカウンターへの加算を一度の操作で行うため、2 つのリクエストが同じカウンターを同時に増加させても、両方がカウントされます。

<a name="removing-items"></a>
<!-- ### Removing items -->
### Removing items

<!-- `Forget` removes one key, and `Flush` removes every value in the store: -->
`Forget` は1つのキーを削除し、`Flush` はストア内のすべての値を削除します。

```go
err := cache.Forget(r, "user:42:name")

err = cache.Flush(r)
```

<!-- To flush the cache from the command line, such as after a deploy, run [`cache:clear`](console.md#clearing-the-cache). Pass a store's name to flush that store instead of the store that `CACHE_STORE` names: -->
デプロイ後などにコマンドラインからキャッシュをフラッシュするには、[`cache:clear`](console.md#clearing-the-cache) を実行します。`CACHE_STORE` で指定されたストアではなく、別のストアをフラッシュするには、そのストアの名前を渡します。

```shell
go run . cache:clear
go run . cache:clear database
```

<!-- Each process has a `memory` store of its own, so `cache:clear` can't empty the `memory` store of a server that's already running. Restart the server instead. -->
各プロセスは独自の `memory` ストアを持つため、`cache:clear` では、すでに稼働しているサーバーの `memory` ストアを空にできません。代わりにサーバーを再起動してください。

<!--
> [!WARNING]
> Flushing ignores `CACHE_PREFIX`. Flushing a `database` store empties its whole table, including values that other applications keep in the table.
-->
> [!WARNING]
> フラッシュは `CACHE_PREFIX` を無視します。`database` ストアをフラッシュすると、他のアプリケーションがそのテーブルに保存している値も含め、テーブル全体が空になります。

<a name="memoizing-reads"></a>
<!-- ### Memoizing reads -->
### Memoizing reads

<!-- Sometimes one request reads the same key several times, such as a settings value that the layout, a middleware, and the handler each need. Each read is a round trip to the database or Redis. `cache.Memo` returns the cache with a memo, which remembers each value it reads for the rest of the request, so only the first read reaches the store: -->
レイアウト、ミドルウェア、ハンドラーがそれぞれ必要とする設定値など、1つのリクエストで同じキーを何度も読み取る場合があります。読み取るたびに、データベースまたは Redis との往復通信が発生します。`cache.Memo` はメモ付きのキャッシュを返します。このメモは、読み取った各値をリクエストの残りの間記憶するため、ストアにアクセスするのは最初の読み取りだけです。

```go
settings := cache.Memo(r)

theme, ok, err := settings.Get[string](r, "settings:theme") // Reads the store...
theme, ok, err = settings.Get[string](r, "settings:theme")  // Returns the remembered value...
```

<!-- Every `cache.Memo` in one request shares the same memo, so a middleware and a handler that each call `cache.Memo(r)` read the store once between them. The memo remembers a missing key too. When the request writes or forgets a key through the cache, or flushes the cache, the memo forgets what it remembered, so the request always reads its own writes. The next request starts with an empty memo, so it sees what other processes wrote meanwhile. A job attempt and a command run have a memo of their own too. -->
1つのリクエスト内のすべての `cache.Memo` は同じメモを共有するため、ミドルウェアとハンドラーがそれぞれ `cache.Memo(r)` を呼び出しても、ストアからの読み取りは両者を合わせて1回だけです。メモはキーが存在しないことも記憶します。リクエストがキャッシュを通じてキーを書き込んだり削除したり、キャッシュをフラッシュしたりすると、メモは記憶した内容を破棄するため、リクエストは常に自分が書き込んだ内容を読み取れます。次のリクエストは空のメモで始まるため、その間に他のプロセスが書き込んだ内容を読み取れます。ジョブの各試行とコマンドの各実行も、それぞれ独自のメモを持ちます。

<!-- To memoize another store, call `Memo` on it, as in `cache.Named(r, "database").Memo()`. -->
別のストアをメモ化するには、`cache.Named(r, "database").Memo()` のように、そのストアで `Memo` を呼び出します。

<a name="atomic-locks"></a>
<!-- ## Atomic locks -->
## Atomic locks

<!-- Sometimes only one process should do a piece of work at a time, such as generating a report that several users ask for at once. A lock lets the first process claim the work, and tells the other processes that the work is taken. Locks in the `database` and `redis` stores are shared by every server. The `memory` store's locks cover only one process, and the `discard` store's locks never stop anyone. -->
複数のユーザーが同時に要求するレポートの生成など、ある作業を一度に1つのプロセスだけが実行すべき場合があります。ロックを使うと、最初のプロセスがその作業を確保し、他のプロセスには作業がすでに確保されていることを伝えられます。`database` ストアと `redis` ストアのロックは、すべてのサーバーで共有されます。`memory` ストアのロックは1つのプロセス内でのみ有効で、`discard` ストアのロックは誰の実行も妨げません。

<a name="managing-locks"></a>
<!-- ### Managing locks -->
### Managing locks

<!-- `Lock` takes a name and how long to hold the lock once you take it. `Acquire` tries to take the lock and reports whether it did. In this example, a request that arrives while the report is being generated gets a message instead of generating the report a second time: -->
`Lock` は、名前と、ロックを取得してから保持する時間を受け取ります。`Acquire` はロックの取得を試み、取得できたかどうかを返します。この例では、レポートの生成中に到着したリクエストには、レポートを再度生成する代わりにメッセージを返します。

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
取得したロックはすべて解放してください。defer で指定した `Release` は、ハンドラーが途中で return した場合やクライアントが切断した場合でも実行されます。解放しなかったロックは有効期限が切れるまで保持されるため、ロックで保護する処理よりも長い時間を指定してください。

<a name="waiting-for-a-lock"></a>
<!-- ### Waiting for a lock -->
### Waiting for a lock

<!-- When another process holds the lock, you may wait for it with `Block`, passing how long to wait. If the lock isn't free in time, `Block` returns a `*cache.LockTimeoutError`. Pass that error to `web.Fail`, and the client gets a `423 Locked` response: -->
別のプロセスがロックを保持している場合は、`Block` に待機時間を渡して、ロックが解放されるのを待つことができます。指定した時間内にロックが解放されなければ、`Block` は `*cache.LockTimeoutError` を返します。そのエラーを `web.Fail` に渡すと、クライアントには `423 Locked` レスポンスが返されます。

```go
lock := cache.Lock(r, "reports", 10*time.Second)
if err := lock.Block(r, 5*time.Second); err != nil {
	return web.Fail(err)
}
defer lock.Release(r)
```

<!-- To handle the timeout yourself, such as to ask the user to try again later, check for the error with `errors.AsType`: -->
ユーザーに後で再試行するよう促すなど、タイムアウトを自分で処理するには、`errors.AsType` でエラーを確認します。

```go
if _, ok := errors.AsType[*cache.LockTimeoutError](err); ok {
	// Unable to acquire the lock...
}
```

<!-- To protect a [database transaction](database.md#transactions) with a lock, take the lock before you start the transaction, and release the lock after the transaction commits. -->
[database transaction](database.md#transactions) をロックで保護するには、トランザクションを開始する前にロックを取得し、トランザクションがコミットされた後にロックを解放します。

<a name="managing-locks-across-processes"></a>
<!-- ### Managing locks across processes -->
### Managing locks across processes

<!-- Sometimes you take a lock in one request and release it in another, such as a handler that starts a video encoding and the webhook handler that the encoding service calls when it's done. `Owner` returns the token that identifies the lock's holder. Pass the owner token along with the work, and the other side restores the lock with `RestoreLock`: -->
あるリクエストでロックを取得し、別のリクエストで解放する場合があります。たとえば、動画のエンコードを開始するハンドラーと、エンコードの完了時にエンコードサービスが呼び出す Webhook ハンドラーの場合です。`Owner` は、ロックの保持者を識別するトークンを返します。処理とともに所有者トークンを渡すと、受け取った側は `RestoreLock` でロックを復元します。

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
Webhook ハンドラーはリクエストから所有者トークンを読み取り、ロックを復元して解放します。

```go
released, err := cache.RestoreLock(r, "processing", r.String("lock_owner")).Release(r)
```

<!-- If a lock gets stuck, such as when the encoding service never calls back, you may release the lock no matter who holds it with `ForceRelease`: -->
エンコードサービスからのコールバックが来ない場合など、ロックが解放されないままになった場合は、`ForceRelease` を使うと、誰が保持しているかにかかわらずロックを解放できます。

```go
err := cache.RestoreLock(r, "processing", "").ForceRelease(r)
```

<!-- To find out whether the encoding is still running, such as to show its status on a page, ask the lock. `IsLocked` reports whether anyone holds the lock, and `IsOwned` reports whether the lock's owner token holds it: -->
ページにステータスを表示する場合など、エンコードがまだ実行中かどうかを確認するには、ロックに問い合わせます。`IsLocked` は誰かがロックを保持しているかどうかを返し、`IsOwned` はそのロックの所有者トークンがロックを保持しているかどうかを返します。

```go
processing, err := cache.Lock(r, "processing", 2*time.Minute).IsLocked(r)

stillOurs, err := cache.RestoreLock(r, "processing", r.String("lock_owner")).IsOwned(r)
```

<a name="refreshing-locks"></a>
<!-- ### Refreshing locks -->
### Refreshing locks

<!-- For long work, take a short lock and extend it as the work makes progress, rather than guessing a long time up front. `Refresh` extends the lock by its lifetime from now, and returns `false` when someone else holds the lock. In this example, the lock lasts a minute, and each month's report refreshes it before the report starts: -->
長時間の処理では、最初から長い時間を見積もるのではなく、有効期間の短いロックを取得し、処理の進行に合わせて延長します。`Refresh` は現在の時刻からロックの有効期間分だけロックを延長し、他の誰かがロックを保持している場合は `false` を返します。この例では、ロックの有効期間は1分で、各月のレポートの生成を開始する前にロックを更新します。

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
ロックの有効期限が切れていて、他の誰も取得していない場合、`Refresh` はロックを再取得して `true` を返します。ロックが解放されていた間に別のプロセスが処理の一部を実行した可能性があるため、各ステップの後ではなく前に更新し、1ステップの所要時間より長い有効期間を選んでください。

<!-- A restored lock doesn't know the lifetime it was taken with, so `Refresh` fails for it. Pass the lifetime to `RefreshFor` instead. For example, an encoding service's progress webhook might keep the lock for another two minutes: -->
復元されたロックは、取得時の有効期間を把握していないため、`Refresh` は失敗します。代わりに、`RefreshFor` に有効期間を渡してください。たとえば、エンコードサービスの進捗Webhookで、ロックをさらに2分間保持できます。

```go
refreshed, err := cache.RestoreLock(r, "processing", r.String("lock_owner")).RefreshFor(r, 2*time.Minute)
```

<a name="cache-stores-of-your-own"></a>
<!-- ## Cache stores of your own -->
## Cache stores of your own

<!-- To keep values in a backend that Laravel has no store for, such as Memcached or DynamoDB, implement the `cache.Store` interface. Your store only keeps bytes by key, because Laravel adds the prefix and encodes each value as JSON before the value reaches the store: -->
MemcachedやDynamoDBなど、Laravelがストアを提供していないバックエンドに値を保存するには、`cache.Store` インターフェースを実装します。値がストアに渡される前にLaravelがプレフィックスを追加し、各値をJSONとしてエンコードするため、独自のストアはキーごとにバイト列を保存するだけです。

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
各メソッドのGoドキュメントコメントには、そのメソッドが行うべき処理が記載されています。`Add` と [rate limiting](rate-limiting.md) が依存しているため、`CompareAndSwap` は確認と書き込みを1つのステップで行う必要があります。バックエンドが1回のラウンドトリップで複数のキーを読み書きできる場合は、`cache.ManyStore` の `GetMany` メソッドと `PutMany` メソッドも実装でき、キャッシュの `Many` 関数と `PutMany` 関数がそれらを使用します。バックエンドが期限切れの値を何かによって削除されるまで保持する場合は、`cache.PruningStore` の `Prune` メソッドを実装すると、`cache:prune` がそれを呼び出します。

<!-- Give the store to your application in the `Cache` option of `bootstrap/app.go`. Laravel adds `CACHE_PREFIX` in front of every key, and the `cache` package's functions use your store. In this example, `stores` is a package of your own that holds the Memcached store: -->
`bootstrap/app.go` の `Cache` オプションで、アプリケーションにストアを渡します。Laravelはすべてのキーの先頭に `CACHE_PREFIX` を追加し、`cache` パッケージの関数は指定したストアを使用します。この例では、`stores` はMemcachedストアを含む独自のパッケージです。

```go
return laravel.Options{
	// ...

	Cache: stores.NewMemcachedStore("127.0.0.1:11211"),
}
```

<!-- When you set the `Cache` option, Laravel ignores `CACHE_STORE`. To fail over from your store to another store, wrap both stores yourself, as in `Cache: cache.NewFailoverStore(stores.NewMemcachedStore("127.0.0.1:11211"), cache.NewMemoryStore())`. -->
`Cache` オプションを設定すると、Laravelは `CACHE_STORE` を無視します。独自のストアから別のストアにフェイルオーバーするには、`Cache: cache.NewFailoverStore(stores.NewMemcachedStore("127.0.0.1:11211"), cache.NewMemoryStore())` のように両方のストアを自分でラップしてください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store, as [configuring your tests](testing.md#configuring-your-tests) describes. Each test builds its own application with an empty cache, so one test never sees another test's values. -->
[configuring your tests](testing.md#configuring-your-tests)で説明されているように、テストでは`memory`ストアを使用します。各テストは空のキャッシュを持つ独自のアプリケーションを構築するため、あるテストが別のテストの値を参照することはありません。

<!-- `client.Context()` carries the test's application, so you may pass it to any function in the `cache` package and read the cache as a handler would: -->
`client.Context()`はテストのアプリケーションを保持しているため、`cache`パッケージの任意の関数に渡して、ハンドラーと同じようにキャッシュを読み取ることができます。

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
値はアプリケーションの時計に従って期限切れになるため、値の期限が切れたときの動作をテストするには、待つ代わりに[travel in time](testing.md#time-travel)を使用します。ダッシュボードが件数を1時間キャッシュする場合、次のコードは2時間後にその件数がなくなっていることを確認します:

```go
client.Travel(2 * time.Hour)

if cached, err := cache.Has(client.Context(), "users:count"); err != nil || cached {
	t.Errorf("the user count is still cached (%v)", err)
}
```
