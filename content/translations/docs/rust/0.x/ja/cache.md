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
数秒かかるレポート生成や、呼び出し回数が制限された外部 API へのアクセスなど、アプリケーションの処理には時間やコストがかかるものがあります。データが毎回変わらない場合は一定期間キャッシュし、後続のリクエストで処理を繰り返さず保存済みの値を読めます。

<!-- Laravel provides a single, unified API across every cache backend, allowing you to start with the in-memory store and move to a database or Redis without changing your application code. For example, this dashboard handler counts users at most once every 10 minutes: -->
Laravel はすべてのキャッシュバックエンドに統一 API を提供するため、インメモリストアから始め、アプリケーションのコードを変えずにデータベースや Redis へ移行できます。たとえば次のダッシュボードハンドラーは、最大でも10分に1回だけユーザー数を数えます。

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
`CACHE_STORE` 環境変数で、`laravel::cache` の関数が使用するデフォルトストアを選択します。Laravel には複数の組み込みストアがあります。

<!--
| Store | Storage |
| --- | --- |
| `memory` | In each process's memory for the lifetime of the process. Laravel uses it when `CACHE_STORE` isn't set. |
| `database` | In a shared [database](database.md) table configured for [the database store](#the-database-store). |
| `redis` | In a shared [Redis](redis.md) server configured for [the Redis store](#the-redis-store). |
| `failover` | In the `database` store, falling back to `memory` when [failing over](#failing-over). |
| `discard` | Nowhere. Every read misses, effectively disabling caching. |
-->
| ストア | ストレージ |
| --- | --- |
| `memory` | 各プロセスのメモリ内に、そのプロセスの存続期間中保存されます。`CACHE_STORE` が設定されていない場合、Laravel はこれを使用します。 |
| `database` | [the database store](#the-database-store) 用に設定された共有の [database](database.md) テーブル内。 |
| `redis` | [the Redis store](#the-redis-store) 用に構成された共有の [Redis](redis.md) サーバー内。 |
| `failover` | `database`ストア内。[failing over](#failing-over)の場合は`memory`にフォールバックします。 |
| `discard` | どこにも保存されません。すべての読み取りがキャッシュミスとなり、実質的にキャッシュが無効になります。 |

<!-- New applications use the `database` store, so every process and server shares cached data: -->
新しいアプリケーションは `database` ストアを使い、すべてのプロセスとサーバーでキャッシュデータを共有します。

```ini
CACHE_STORE=database
```

<!-- The `memory` store works well when your application runs on a single server and doesn't need its cache to survive a restart. -->
`memory` ストアは、アプリケーションが単一のサーバーで動作し、再起動後もキャッシュを保持する必要がない場合に適しています。

<!-- `CACHE_PREFIX` is prepended to every cache key so multiple applications sharing a store don't collide. It defaults to a prefix derived from your application's name, like `my_app_cache_`. -->
`CACHE_PREFIX` はすべてのキャッシュキーの先頭に付加され、ストアを共有する複数のアプリケーション間での衝突を防ぎます。デフォルトでは、`my_app_cache_` のように、アプリケーション名に由来するプレフィックスが使用されます。

<a name="the-database-store"></a>
<!-- ### The database store -->
### The database store

<!-- The `database` store keeps cached values in a `cache` table and [atomic locks](#atomic-locks) in a `cache_locks` table. New applications create both tables in their `create_cache_table` migration, which holds only the `cache::tables!` macro: -->
`database` ストアはキャッシュ値を `cache` テーブルに、[atomic locks](#atomic-locks) を `cache_locks` テーブルに保存します。新しいアプリケーションは、`cache::tables!` マクロだけを含む `create_cache_table` マイグレーションで両テーブルを作成します。

```rust
// database/migrations/0001_01_01_000001_create_cache_table.rs
laravel::cache::tables!();
```

<!-- Run your migrations before using the `database` store: -->
`database` ストアを使用する前にマイグレーションを実行します。

```shell
laravel migrate
```

<!-- By default, the `database` store uses your default database connection. You may point it at another connection or table using `DB_CACHE_CONNECTION` and `DB_CACHE_TABLE`, and customize locks independently with `DB_CACHE_LOCK_CONNECTION` and `DB_CACHE_LOCK_TABLE`. If you rename a table, replace the macro with the migration it stands for and change the table names to match: -->
デフォルトでは、`database`ストアはデフォルトのデータベース接続を使用します。`DB_CACHE_CONNECTION`と`DB_CACHE_TABLE`を使用して別の接続やテーブルを指定したり、`DB_CACHE_LOCK_CONNECTION`と`DB_CACHE_LOCK_TABLE`でロックを個別にカスタマイズしたりできます。テーブル名を変更する場合は、マクロをそれが表すマイグレーションに置き換え、テーブル名を合わせて変更してください。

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
Laravelは期限切れの行をおよそ1時間に1回自動的に削除するため、スケジュールされたタスクは不要です。期限切れのエントリをすぐに削除するには、`cache:prune`を実行します（特定のストアを対象にするには、任意のストア名を渡します）。

```shell
laravel cache:prune
laravel cache:prune reports
```

<!--
> [!NOTE]
> Inside a [database transaction](database.md#transactions) on the store's connection, cache writes participate in the transaction and roll back if the transaction fails. To keep cache writes independent of your transactions, assign the cache store a separate connection via `DB_CACHE_CONNECTION`.
-->
> [!NOTE]
> ストアの接続上の [database transaction](database.md#transactions) 内では、キャッシュへの書き込みはトランザクションに参加し、トランザクションが失敗するとロールバックされます。キャッシュへの書き込みをトランザクションから独立させるには、`DB_CACHE_CONNECTION` を使用してキャッシュストアに別の接続を割り当ててください。

<a name="the-redis-store"></a>
<!-- ### The Redis store -->
### The Redis store

<!-- The `redis` store keeps cached values on the `cache` [Redis connection](redis.md#configuration) and locks on the `default` connection. It is also fully compatible with Valkey, including managed Laravel Valkey on [Laravel Cloud](https://laravel.com/cloud). After enabling Laravel's `redis` Cargo feature (covered in the [Redis guide](redis.md)), select the `redis` store in your `.env` file: -->
`redis` ストアはキャッシュ値を `cache` の [Redis connection](redis.md#configuration) に、ロックを `default` 接続に保存します。[Laravel Cloud](https://laravel.com/cloud) のマネージド Laravel Valkey を含む Valkey とも完全に互換性があります。[Redis guide](redis.md) に従って Laravel の `redis` Cargo 機能を有効にし、`.env` で `redis` ストアを選択します。

```ini
CACHE_STORE=redis
```

<!-- Use `REDIS_CACHE_CONNECTION` and `REDIS_CACHE_LOCK_CONNECTION` if you want to route values or locks to different Redis connections. Redis expires keys automatically, so no pruning is needed. -->
値やロックを別の Redis 接続に振り分ける場合は、`REDIS_CACHE_CONNECTION` と `REDIS_CACHE_LOCK_CONNECTION` を使用してください。Redis はキーを自動的に期限切れにするため、プルーニングは不要です。

<!--
> [!WARNING]
> Flushing the `redis` store deletes every key in that connection's Redis database, regardless of prefix. Keep the `cache` connection on its own Redis database, as the default configuration does. When values and locks share a database (for example, on a [cluster](redis.md#clusters)), a cached value and a lock with the same name share the same Redis key, so give them distinct names.
-->
> [!WARNING]
> `redis` ストアをフラッシュすると、プレフィックスに関係なく、その接続の Redis データベース内のすべてのキーが削除されます。デフォルト設定と同様に、`cache` 接続には専用の Redis データベースを使用してください。値とロックがデータベースを共有する場合（たとえば [cluster](redis.md#clusters) 上）、同じ名前のキャッシュ値とロックは同じ Redis キーを共有するため、それぞれに異なる名前を付けてください。

<a name="failing-over"></a>
<!-- ### Failing over -->
### Failing over

<!-- If your primary cache store becomes unavailable, requests that read or write the cache will fail unless you configure failover. A `failover` store tries a list of stores in order, falling back to the next store whenever an operation fails. The built-in `failover` store tries `database` first, then `memory`: -->
メインのキャッシュストアが利用できなくなると、フェイルオーバーを設定していない限り、読み書きするリクエストは失敗します。`failover` ストアは一覧の順に試し、操作に失敗すると次のストアへ切り替えます。組み込みの `failover` ストアは最初に `database`、次に `memory` を使います。

```ini
CACHE_STORE=failover
```

<!-- To fail over between other stores, [define a custom `failover` store](#defining-your-own-stores): -->
ほかのストア間で切り替えるには、[define a custom `failover` store](#defining-your-own-stores) を参考に独自のストアを定義します。

```rust
cache.add_store("failover", StoreConfig::failover(["redis", "database"]));
```

<!-- Laravel logs a warning whenever a store starts failing. Values are not copied between stores during failover, and [atomic locks](#atomic-locks) never fail over: locks always target the first store in the list so locking fails cleanly while that store is down. -->
Laravel はストアで障害が起き始めると警告を記録します。フェイルオーバー中にストア間で値はコピーされず、[atomic locks](#atomic-locks) の切り替えも行いません。ロックは常に一覧の最初のストアを対象とするため、そのストアの停止中はロック操作が明確に失敗します。

<a name="defining-your-own-stores"></a>
<!-- ### Defining your own stores -->
### Defining your own stores

<!-- Most applications only need the built-in stores. When you need an additional store, like a dedicated table for cached reports, create a `src/config/cache.rs` [configuration file](configuration.md#config-files) starting from `Cache::from_env` and add your store: -->
ほとんどのアプリケーションでは、組み込みのストアだけで十分です。キャッシュされたレポート専用のテーブルなど、追加のストアが必要な場合は、`Cache::from_env` を基に `src/config/cache.rs` [configuration file](configuration.md#config-files) を作成し、ストアを追加してください。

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
`src/config/mod.rs` にモジュールを登録します。

```rust
mod cache;
```

<!-- You can then access the store by name using `cache::store("reports")`. -->
これで `cache::store("reports")` を使い、名前でストアにアクセスできます。

<a name="using-the-cache"></a>
<!-- ## Using the cache -->
## Using the cache

<!-- The top-level functions in `laravel::cache` operate on your default cache store. To interact with another store, call `cache::store` with the store's name; it returns a repository with the same methods: -->
`laravel::cache` のトップレベル関数はデフォルトストアで動作します。別のストアを使うには、名前を指定して `cache::store` を呼び出します。同じメソッドを持つリポジトリを返します。

```rust
use laravel::cache;

let report: Option<String> = cache::store("reports")?.get("monthly").await?;
```

<!-- You may use the cache from handlers, middleware, console commands, queued jobs, and anywhere else your application runs. If you spawn your own async task and want to access the cache inside it, use [`laravel::task::spawn`](tasks.md#spawned-tasks) rather than `tokio::spawn`. -->
ハンドラー、ミドルウェア、コンソールコマンド、キュージョブなど、アプリケーションが動作するどこからでもキャッシュを利用できます。独自の非同期タスク内で使う場合は、`tokio::spawn` の代わりに [`laravel::task::spawn`](tasks.md#spawned-tasks) を使用してください。

<a name="retrieving-items"></a>
<!-- ### Retrieving items -->
### Retrieving items

<!-- Use `cache::get` to retrieve a value as the requested type. If the key is missing or expired, `get` returns `None`. You may check whether a key exists using `cache::has`: -->
`cache::get` で指定した型の値を取得します。キーが存在しないか期限切れなら `get` は `None` を返します。`cache::has` でキーの有無を確認できます。

```rust
use laravel::cache;

let name: Option<String> = cache::get("user:42:name").await?;

if cache::has("user:42:name").await? {
    // ...
}
```

<!-- To retrieve a value and immediately remove it from the cache, use `cache::pull`: -->
取得した直後に値をキャッシュから削除するには、`cache::pull` を使います。

```rust
let token: Option<String> = cache::pull("invite:42").await?;
```

<!-- To fetch several keys in a single call, use `cache::many`, which returns values in the same order as the requested keys: -->
`cache::many` で複数のキーを一度に取得すると、指定したキーと同じ順序で値を返します。

```rust
let names: Vec<Option<String>> = cache::many(["user:1:name", "user:2:name"]).await?;
```

<a name="retrieve-and-store"></a>
<!-- ### Retrieve and store -->
### Retrieve and store

<!-- Frequently, you'll want to read an item from the cache and compute it when it's missing. `cache::remember` handles both in one call: it returns the cached value if present, or runs your closure and stores the returned value for the given duration. For example, this caches published post titles for an hour: -->
キャッシュから項目を読み、なければ計算する処理はよく使われます。`cache::remember` は両方を一度に行い、値があれば返し、なければクロージャを実行して結果を指定期間保存します。たとえば次のコードは公開済み記事のタイトルを1時間キャッシュします。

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
クロージャは `laravel::Result` を返すため、内部で `?` を使えます。エラーを返すと `remember` は何も保存せずエラーを伝播します。

<!-- If several concurrent requests miss the cache at the same time, each runs the closure. When the work should only run once at a time, coordinate it with an [atomic lock](#atomic-locks). -->
並行する複数のリクエストで同時にキャッシュミスが起きると、それぞれがクロージャを実行します。同時に1つだけ実行する必要がある場合は、[atomic lock](#atomic-locks) で調整します。

<a name="stale-while-revalidate"></a>
<!-- ### Stale while revalidate -->
### Stale while revalidate

<!-- With `remember`, the first request that sees an expired entry must wait while the closure recomputes it. For slow queries or API calls, `cache::flexible` avoids that latency spike by serving the stale value immediately while refreshing it in the background. Pass both the fresh duration and the total grace duration: -->
`remember` では、期限切れの項目を最初に見つけたリクエストが再計算を待ちます。遅いクエリや API 呼び出しには、`cache::flexible` が古い値を即座に返し、バックグラウンドで更新することで遅延の急増を防ぎます。新鮮とみなす期間と、合計の猶予期間を指定します。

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
最初の5分間、`flexible` はキャッシュ値をそのまま返します。5分から10分の間は古い値を即座に返し、[managed background work](tasks.md#managed-background-work) が新しい値を計算するため、リクエストは待ちません。10分後に項目が失効すると、次のリクエストが `remember` と同様にその場で再計算します。

<!-- Because the closure may execute after the HTTP response is sent, move or clone any captured data into the closure. -->
HTTP レスポンスの送信後にクロージャが実行される場合があるため、キャプチャするデータをクロージャに移動または複製してください。

<a name="storing-items"></a>
<!-- ### Storing items -->
### Storing items

<!-- Use `cache::put` to store a value for a given lifetime. Every cached item requires an expiration duration, so give values that rarely change a longer lifetime: -->
`cache::put` で指定した期間、値を保存します。すべての項目に有効期間が必要なので、変更が少ない値には長い期間を設定してください。

```rust
use laravel::cache;
use laravel::prelude::*;
use serde_json::json;

cache::put("user:42:name", "Taylor", 10.minutes()).await?;

cache::put("settings", json!({ "theme": "dark" }), 1.day()).await?;
```

<!-- Values are serialized as JSON, so you may store any type implementing `Serialize` and read it back as any type implementing `Deserialize`. If `get` finds a stored value that cannot deserialize into the requested type, it returns an error rather than `None`. By contrast, `remember` and `flexible` treat incompatible cached values as a miss and recompute them, so deploys that change a struct's shape recover gracefully. -->
値は JSON にシリアライズされるため、`Serialize` を実装する型を保存し、`Deserialize` を実装する型として読み取れます。保存値を指定した型に復元できない場合、`get` は `None` ではなくエラーを返します。一方、`remember` と `flexible` は互換性のない値をミスとして再計算するため、構造体を変更したデプロイでも適切に復旧します。

<!-- Use `cache::add` to store a value only if the key does not already exist. The check and write happen atomically, returning `true` if the value was stored and `false` if another request beat it: -->
キーがまだ存在しない場合だけ保存するには、`cache::add` を使います。確認と書き込みはアトミックに行われ、保存できれば `true`、別のリクエストが先に保存していれば `false` を返します。

```rust
if cache::add("report:monthly:started", true, 10.minutes()).await? {
    // This request generates the report...
}
```

<!-- Use `cache::put_many` to store several key-value pairs with a shared lifetime, and `cache::touch` to extend an existing key's lifetime without rewriting its value: -->
複数のキーと値を同じ有効期間で保存するには `cache::put_many`、値を書き直さず既存キーの有効期間を延長するには `cache::touch` を使います。

```rust
cache::put_many([("user:1:name", "Taylor"), ("user:2:name", "Abigail")], 10.minutes()).await?;

cache::touch("report:monthly", 30.minutes()).await?;
```

<a name="counters"></a>
<!-- ### Counters -->
### Counters

<!-- Use `cache::increment_or_add` to increment an integer counter, creating it with the given initial amount and lifetime if it doesn't exist yet, and returning the new value. For example, this counts a client's requests within a one-minute window: -->
`cache::increment_or_add` は整数カウンターを増やし、新しい値を返します。存在しなければ指定した初期値と有効期間で作成します。たとえば次のコードは1分間のクライアントのリクエスト数を数えます。

```rust
use laravel::cache;
use laravel::prelude::*;

let hits = cache::increment_or_add("hits:203.0.113.7", 1, 1.minute()).await?;
```

<!-- `cache::increment` and `cache::decrement` adjust an existing counter without changing its expiration, returning `None` if the key does not exist: -->
`cache::increment` と `cache::decrement` は有効期限を変えずに既存カウンターを増減し、キーがなければ `None` を返します。

```rust
let visits: Option<i64> = cache::increment("visits", 1).await?;
let remaining: Option<i64> = cache::decrement("credits", 1).await?;
```

<a name="removing-items"></a>
<!-- ### Removing items -->
### Removing items

<!-- Use `cache::forget` to remove a single key, or `cache::flush` to clear every entry in the store: -->
キーを1つ削除するには `cache::forget`、ストアの全項目を消去するには `cache::flush` を使います。

```rust
use laravel::cache;

cache::forget("user:42:name").await?;

cache::flush().await?;
```

<!-- You may also flush the default store, or a specific store by name, using the `cache:clear` command: -->
`cache:clear` コマンドでも、デフォルトまたは名前で指定したストアを消去できます。

```shell
laravel cache:clear
laravel cache:clear reports
```

<!-- Each running process keeps a separate `memory` store, so `cache:clear` cannot clear the in-memory cache of a running web server. Restart the server to clear a `memory` store instead. -->
各プロセスは別々の `memory` ストアを持つため、`cache:clear` では稼働中の Web サーバーのインメモリキャッシュを消去できません。`memory` ストアを消去するにはサーバーを再起動します。

<!--
> [!WARNING]
> Flushing ignores `CACHE_PREFIX`. Flushing a `database` store empties the entire cache table, including entries written by other applications sharing that table.
-->
> [!WARNING]
> フラッシュでは `CACHE_PREFIX` が無視されます。`database` ストアをフラッシュすると、そのテーブルを共有する他のアプリケーションが書き込んだエントリも含め、キャッシュテーブル全体が空になります。

<a name="memoizing-reads"></a>
<!-- ### Memoizing reads -->
### Memoizing reads

<!-- When a single request reads the same cache key multiple times (for example, a configuration value needed across several components), `cache::memo()` avoids redundant round trips to the store. It wraps the default store and keeps read results in memory for the remainder of the current request: -->
単一のリクエストで同じキャッシュキーを複数回読み取る場合（たとえば、複数のコンポーネントで必要な設定値）、`cache::memo()` はストアへの冗長な往復を回避します。デフォルトのストアをラップし、現在のリクエストが終了するまで読み取り結果をメモリに保持します。

```rust
use laravel::cache;

let cache = cache::memo()?;

let theme: Option<String> = cache.get("settings:theme").await?; // Reads the store...
let theme: Option<String> = cache.get("settings:theme").await?; // Served from memory...
```

<!-- To memoize another store, call `.memo()` on it: `cache::store("reports")?.memo()`. Writing or forgetting a key clears its memoized entry so the request always sees its own writes. -->
別のストアをメモ化するには、そのストアで `.memo()` を呼び出します: `cache::store("reports")?.memo()`。キーへの書き込みやキーの削除を行うと、メモ化されたエントリがクリアされるため、リクエストは常に自身の書き込みを参照できます。

<a name="atomic-locks"></a>
<!-- ## Atomic locks -->
## Atomic locks

<!-- Atomic locks let you coordinate distributed work so only one process executes a critical section at a time, like generating an expensive report requested by several users at once. Locks on the `database` and `redis` stores are shared across all processes and servers. Locks on the `memory` store only coordinate within a single process, and the `discard` store does not enforce locks. -->
アトミックロックを使うと、複数のユーザーが同時に要求した高コストなレポートの生成など、分散処理を調整して、一度に1つのプロセスだけがクリティカルセクションを実行するようにできます。`database` ストアと `redis` ストアのロックは、すべてのプロセスとサーバーで共有されます。`memory` ストアのロックは単一のプロセス内でのみ調整を行い、`discard` ストアはロックを強制しません。

<a name="managing-locks"></a>
<!-- ### Managing locks -->
### Managing locks

<!-- Call `cache::lock` with a lock name and a maximum duration to hold the lock. Calling `acquire` attempts to claim the lock immediately and returns `true` if successful: -->
ロック名と最大保持時間を指定して `cache::lock` を呼び出します。`acquire` は直ちに取得を試み、成功すれば `true` を返します。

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
または `get` にクロージャを渡せます。Laravel はロックを取得してクロージャを実行し、エラーを返した場合も自動で解放します。別プロセスが保持していれば、`get` はクロージャを実行せず `None` を返します。

```rust
let sent: Option<()> = cache::lock("invoices", 2.minutes())?
    .get(async || {
        // Send the invoices...

        Ok(())
    })
    .await?;
```

<!-- If the lock is unavailable, you may instruct Laravel to wait for a given number of seconds using `block`. If the lock cannot be acquired before the timeout expires, `block` fails with a `LockTimeout` error, which Laravel renders as a `423 Locked` response if returned from a handler: -->
ロックを取得できない場合は、`block` で指定秒数だけ待機できます。時間内に取得できなければ `block` は `LockTimeout` エラーになり、ハンドラーがそれを返すと Laravel は `423 Locked` レスポンスを返します。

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
タイムアウトを自分で処理するには、`block` を直接待機し、`is::<LockTimeout>()` でエラーを確認します。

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
[database transaction](database.md#transactions) をロックで保護する場合は、開始前にロックを取得し、コミット後にのみ解放されるようにします。

<!--
> [!WARNING]
> Locks acquired via `acquire` or by awaiting `block` must be released explicitly with `release`. Dropping a lock or panicking does not release it, so it remains held until its duration expires. Choose a duration longer than the protected work, or [refresh](#refreshing-locks) the lock as work progresses. Using `get` releases the lock automatically, even if the request is cancelled.
-->
> [!WARNING]
> `acquire` を通じて、または `block` を await して取得したロックは、`release` で明示的に解放する必要があります。ロックをドロップしたりパニックが発生したりしてもロックは解放されず、有効期間が切れるまで保持されます。保護対象の処理よりも長い有効期間を選択するか、処理の進行に合わせてロックに対して [refresh](#refreshing-locks) を実行してください。`get` を使うと、リクエストがキャンセルされた場合でもロックが自動的に解放されます。

<a name="managing-locks-across-processes"></a>
<!-- ### Managing locks across processes -->
### Managing locks across processes

<!-- Sometimes you need to acquire a lock in one process and release it in another, such as acquiring a lock in an HTTP handler and releasing it when a [queued job](queues.md) completes. Pass the lock's `owner` token to the job: -->
HTTP ハンドラーで取得し、[queued job](queues.md) の完了時に解放するなど、別のプロセスでロックを解放したい場合があります。ロックの `owner` トークンをジョブに渡します。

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
ジョブ内で所有者トークンを使ってロックを復元し、解放します。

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
現在の所有者に関係なく解放するには、`force_release` を呼び出します。

<a name="refreshing-locks"></a>
<!-- ### Refreshing locks -->
### Refreshing locks

<!-- For long-running tasks, acquire a short-lived lock and extend it as work progresses rather than guessing an overly long duration up front. `refresh` resets the lock's expiration to its original duration from the current time, returning `false` if the lock has already expired or is held by another owner: -->
長時間のタスクでは、最初から過度に長い期間を予測する代わりに、短いロックを取得し、処理の進行に合わせて延長します。`refresh` は現在時刻から元の有効期間だけ期限を再設定し、すでに期限切れか別の所有者が保持している場合は `false` を返します。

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
復元したロックは元の有効期間を知らないため、`refresh_for(1.minute())` で延長します。

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- The cache writes a `debug` [log line](logging.md#framework-log-lines) under the `laravel::cache` target for every key it reads, writes, or removes. Each entry includes the store name and unprefixed key, without logging cached values. Enable these logs by raising the `laravel::cache` log level: -->
キャッシュはキーの読み取り、書き込み、削除ごとに、`laravel::cache` を対象とする `debug` の [log line](logging.md#framework-log-lines) を記録します。ストア名と接頭辞なしのキーを含み、キャッシュ値は記録しません。`laravel::cache` のログレベルを上げて有効にします。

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
| メッセージ | 記録されるタイミング |
| --- | --- |
| `Cache hit` | 読み取りで値が見つかったとき。 |
| `Cache missed` | 読み取りで値が見つからなかったとき。 |
| `Cache key written` | 値が保存されたとき。 |
| `Cache key forgotten` | キーが削除されたとき。 |
| `Cache flushed` | ストアがフラッシュされたとき。 |

<a name="custom-drivers"></a>
<!-- ## Custom drivers -->
## Custom drivers

<!-- To store cached values in a backend without a built-in driver, like Memcached, implement the `laravel::cache::Store` trait. Your driver only needs to store and retrieve encoded strings by key; Laravel handles JSON serialization, key prefixes, durations, and logging for you: -->
Memcached のように組み込みドライバーがないバックエンドにキャッシュ値を保存するには、`laravel::cache::Store` トレイトを実装します。ドライバーは、エンコードされた文字列をキーに基づいて保存・取得するだけで済みます。JSON シリアライズ、キーのプレフィックス、期間、ログ記録は Laravel が処理します。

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
アトミックロックと [rate limiting](rate-limiting.md) への対応は任意です。ロックに対応するには `Store` の `acquire_lock`、`release_lock`、`force_release_lock`、`refresh_lock`、`lock_owner` も実装します。レート制限には `compare_and_swap` を実装します。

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
`src/app.rs` に名前でドライバを登録します。アプリケーションがそのドライバのストアに初めてアクセスしたとき、Laravel がファクトリを遅延呼び出しします。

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
パッケージは [service provider's](packages.md#service-providers) `register` メソッドでドライバを登録できます。次に [define a store](#defining-your-own-stores) に従ってドライバ名を参照するストアを定義し、`.env` で選択します。

```rust
cache.add_store("memcached", StoreConfig::custom("memcached"));
```

```ini
CACHE_STORE=memcached
```

<!-- If multiple stores share one driver with different settings (for example, two Memcached servers), attach per-store settings with `StoreConfig::custom("memcached").settings(..)` and read them inside your factory via `definition.settings::<T>()`. -->
複数のストアが異なる設定で同じドライバーを共有する場合（たとえば、2 台の Memcached サーバー）、`StoreConfig::custom("memcached").settings(..)` でストアごとの設定を付加し、ファクトリー内で `definition.settings::<T>()` を介して読み取ります。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store by default, as described in [configuring your tests](testing.md#configuring-your-tests). Each test runs with an isolated application and starts with an empty cache, so you can interact with the cache directly inside your tests: -->
[configuring your tests](testing.md#configuring-your-tests) のとおり、テストはデフォルトで `memory` ストアを使用します。各テストは分離されたアプリケーションと空のキャッシュで開始するため、テスト内で直接キャッシュを操作できます。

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
キャッシュの期限はアプリケーションの時計に従うため、待機する代わりに [time travel](testing.md#time-travel) で失効動作をテストできます。
