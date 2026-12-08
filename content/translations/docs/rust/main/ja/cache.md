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
アプリケーションが行う処理には、計算に数秒かかるレポートや、呼び出し頻度が制限されているAPIへの呼び出しなど、時間のかかるものがあります。結果がリクエストごとに変わらない場合は、しばらくキャッシュしておくことで、後続のリクエストでは同じ処理を繰り返す代わりに、保存された結果を読み取れます。

<!-- Laravel gives you one API for every cache store, so you may start with the in-memory store and move to a database or Redis without changing your code. This dashboard handler counts the users at most once every 10 minutes: -->
Laravelはすべてのキャッシュストアに共通のAPIを提供しているため、インメモリストアから始めて、コードを変更せずにデータベースやRedisへ移行できます。このダッシュボードハンドラーは、10分間に最大1回、ユーザー数をカウントします。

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
`CACHE_STORE`は、`laravel::cache`関数が使用するストアを指定します。Laravelでは、次のストアがあらかじめ定義されています。

<!--
| Store | Keeps values |
| --- | --- |
| `memory` | In each process's memory, for as long as the process runs. The default. |
| `database` | In a [database](database.md) table that every server shares. See [The database store](#the-database-store). |
| `redis` | In [Redis](redis.md), which every server shares. See [The Redis store](#the-redis-store). |
| `failover` | In the `database` store, or in `memory` while the database is down. See [Failing over](#failing-over). |
| `discard` | Nowhere. Every read misses, which turns caching off. |
-->
| ストア | 値の保持先 |
| --- | --- |
| `memory` | 各プロセスのメモリ内に、そのプロセスが実行されている間保持されます。デフォルトです。 |
| `database` | すべてのサーバーが共有する [database](database.md) テーブル内。[The database store](#the-database-store) を参照。 |
| `redis` | すべてのサーバーで共有される [Redis](redis.md) 内。[The Redis store](#the-redis-store) を参照してください。 |
| `failover` | `database`ストア内、またはデータベースが停止している間は`memory`内。[Failing over](#failing-over)を参照してください。 |
| `discard` | どこにも保持しません。読み取りは毎回キャッシュミスとなり、キャッシュが無効になります。 |

<!-- The `memory` store is fine while your application runs on one server. Once you run several servers or processes that should share cached values, switch to the `database` or `redis` store: -->
アプリケーションを1台のサーバーで実行している間は、`memory`ストアで問題ありません。キャッシュされた値を共有する必要がある複数のサーバーやプロセスを実行するようになったら、`database`ストアまたは`redis`ストアに切り替えてください。

```ini
CACHE_STORE=database
```

<!-- The skeleton defines its stores in `src/config/cache.rs`, where you may change them or add your own. This file adds a `reports` store that keeps its values in a `report_cache` table on the `reporting` database connection: -->
スケルトンでは`src/config/cache.rs`でストアを定義しており、そこで変更したり、独自のストアを追加したりできます。このファイルでは、`reporting`データベース接続の`report_cache`テーブルに値を保持する`reports`ストアを追加しています。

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
`CACHE_PREFIX`はすべてのキーの先頭に付加されるため、ストアを共有するアプリケーションが互いの値を読み取ることはありません。デフォルトは、`my_app_cache_`のようにアプリケーション名になります。

<a name="the-database-store"></a>
<a name="the-database-cache-table"></a>
<a name="the-database-lock-table"></a>
<a name="pruning-expired-entries"></a>
<!-- ### The database store -->
### The database store

<!-- The `database` store keeps values in a `cache` table and [locks](#atomic-locks) in a `cache_locks` table. The skeleton's migrations don't create them, so before you switch to the store, create both tables in a [migration](migrations.md): -->
`database`ストアは、値を`cache`テーブルに、[locks](#atomic-locks)を`cache_locks`テーブルに保持します。スケルトンのマイグレーションではこれらを作成しないため、このストアに切り替える前に、[migration](migrations.md)で両方のテーブルを作成してください。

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
このストアはデフォルトのデータベース接続を使用します。`DB_CACHE_CONNECTION`と`DB_CACHE_TABLE`で別の接続とテーブルを指定でき、`DB_CACHE_LOCK_CONNECTION`と`DB_CACHE_LOCK_TABLE`ではロック用に同様の指定ができます。

<!-- The store deletes expired rows about once an hour, so you don't need to schedule anything. To prune a store right away, run the `cache:prune` command, with a store's name or without one for the default store: -->
このストアは期限切れの行を約1時間に1回削除するため、何もスケジュールする必要はありません。ストアの期限切れの行をすぐに削除するには、ストア名を指定して`cache:prune`コマンドを実行します。デフォルトのストアの場合は、ストア名を省略してください。

```shell
cargo run -- cache:prune
cargo run -- cache:prune reports
```

<!--
> [!NOTE]
> Inside a [database transaction](database.md#transactions) on the store's connection, cache writes join the transaction, and a rollback discards them. To keep the cache out of your transactions, give the store its own connection with `DB_CACHE_CONNECTION`.
-->
> [!NOTE]
> ストアの接続上の[database transaction](database.md#transactions)内では、キャッシュへの書き込みはトランザクションに参加し、ロールバックによって破棄されます。キャッシュをトランザクションに含めないようにするには、`DB_CACHE_CONNECTION`でストア専用の接続を指定してください。

<a name="the-redis-store"></a>
<!-- ### The Redis store -->
### The Redis store

<!-- The `redis` store keeps values on the `cache` [Redis connection](redis.md#configuration) and locks on the `default` connection. Enable Laravel's `redis` Cargo feature, as the [Redis guide](redis.md) shows, then select the store: -->
`redis`ストアは、値を`cache` [Redis connection](redis.md#configuration)に、ロックを`default`接続に保持します。[Redis guide](redis.md)に示されているようにLaravelの`redis` Cargoフィーチャーを有効にしてから、このストアを選択してください。

```ini
CACHE_STORE=redis
```

<!-- `REDIS_CACHE_CONNECTION` and `REDIS_CACHE_LOCK_CONNECTION` name other connections. Redis deletes expired values itself, so there's nothing to prune. -->
`REDIS_CACHE_CONNECTION` と `REDIS_CACHE_LOCK_CONNECTION` は別の接続を指定します。Redis は期限切れの値を自動的に削除するため、クリーンアップするものはありません。

<!--
> [!WARNING]
> Flushing the `redis` store deletes every key in its connection's Redis database, whoever wrote it. Give the `cache` connection a database of its own, as the default configuration does. When values and locks share a database, as on a [cluster](redis.md#clusters), a value and a lock with the same name are the same Redis key. Give them different names.
-->
> [!WARNING]
> `redis` ストアをフラッシュすると、誰が書き込んだかにかかわらず、その接続先の Redis データベース内のすべてのキーが削除されます。デフォルト設定と同様に、`cache` 接続には専用のデータベースを割り当ててください。[cluster](redis.md#clusters) のように値とロックがデータベースを共有する場合、同じ名前の値とロックは同じ Redis キーになります。それぞれに異なる名前を付けてください。

<a name="failing-over"></a>
<!-- ### Failing over -->
### Failing over

<!-- When the database that holds your cache goes down, every request that reads the cache fails too. A `failover` store keeps the cache working by trying other stores in order. When an operation fails on one store, the operation runs on the next. The built-in `failover` store uses the `database` store, then `memory`: -->
キャッシュを保持するデータベースがダウンすると、キャッシュを読み取るすべてのリクエストも失敗します。`failover` ストアは、ほかのストアを順番に試すことでキャッシュの動作を維持します。あるストアで操作が失敗すると、次のストアでその操作が実行されます。組み込みの `failover` ストアは、`database` ストアを使用し、次に `memory` を使用します。

```ini
CACHE_STORE=failover
```

<!-- To fail over between other stores, define a store with `StoreConfig::failover` in `src/config/cache.rs`: -->
ほかのストア間でフェイルオーバーするには、`src/config/cache.rs` 内で `StoreConfig::failover` を使ってストアを定義します。

```rust
cache.add_store("failover", StoreConfig::failover(["redis", "database"]));
```

<!-- Laravel logs a warning when a store starts failing. It doesn't copy values between the stores. [Locks](#atomic-locks) don't fail over. They always use the first store, so while it's down, taking a lock fails. -->
Laravel は、ストアで障害が発生し始めると警告をログに記録します。ストア間で値をコピーすることはありません。[Locks](#atomic-locks) はフェイルオーバーしません。常に最初のストアを使用するため、そのストアがダウンしている間はロックの取得に失敗します。

<a name="using-the-cache"></a>
<!-- ## Using the cache -->
## Using the cache

<!-- The functions in `laravel::cache` use the default store. To use another store, pass its name to `cache::store`, which returns a store with the same methods: -->
`laravel::cache` の関数はデフォルトのストアを使用します。別のストアを使用するには、その名前を `cache::store` に渡します。同じメソッドを備えたストアが返されます。

```rust
use laravel::cache;

let report: Option<String> = cache::store("reports")?.get("monthly").await?;
```

<!-- You may use the cache in handlers, middleware, commands, jobs, and anywhere else your application's code runs. To use it in a task you start yourself, start the task with [`laravel::task::spawn`](tasks.md#spawned-tasks) rather than `tokio::spawn`. -->
キャッシュは、ハンドラー、ミドルウェア、コマンド、ジョブなど、アプリケーションのコードが実行されるあらゆる場所で使用できます。自分で起動するタスクで使用するには、`tokio::spawn` ではなく [`laravel::task::spawn`](tasks.md#spawned-tasks) でタスクを起動してください。

<a name="retrieving-items"></a>
<!-- ### Retrieving items -->
### Retrieving items

<!-- `get` returns a value as the type you ask for, or `None` when the key is missing or expired. `has` tells you whether a key has a value: -->
`get` は、指定した型で値を返します。キーが存在しないか期限切れの場合は `None` を返します。`has` は、キーに値があるかどうかを返します。

```rust
use laravel::cache;

let name: Option<String> = cache::get("user:42:name").await?;

if cache::has("user:42:name").await? {
    // ...
}
```

<!-- `pull` retrieves a value and removes it. `many` retrieves several values at once, in the order of their keys: -->
`pull` は値を取得して削除します。`many` は複数の値をキーの順序で一度に取得します:

```rust
let names: Vec<Option<String>> = cache::many(["user:1:name", "user:2:name"]).await?;
```

<a name="retrieve-and-store"></a>
<!-- ### Retrieve and store -->
### Retrieve and store

<!-- Most often, you'll want to read a value and compute it when it's missing. `remember` does both. It returns the cached value, or runs your callback and caches what the callback returns. This caches the titles of your published posts for an hour: -->
多くの場合、値を読み取り、値がなければ計算したいでしょう。`remember` はその両方を行います。キャッシュされた値を返すか、コールバックを実行してその戻り値をキャッシュします。次の例では、公開済みの投稿のタイトルを1時間キャッシュします:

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
コールバックは `laravel::Result` を返すため、その中で `?` を使用できます。コールバックが失敗すると、`remember` はエラーを返し、何もキャッシュしません。

<!-- When several requests miss at the same time, each of them runs the callback. If the work must happen only once, use a [lock](#atomic-locks). -->
複数のリクエストで同時にキャッシュミスが発生すると、それぞれがコールバックを実行します。処理を一度だけ実行する必要がある場合は、[lock](#atomic-locks) を使用してください。

<a name="stale-while-revalidate"></a>
<!-- ### Stale while revalidate -->
### Stale while revalidate

<!-- With `remember`, the request that finds the value expired waits while the callback runs. When the callback takes seconds, that request is slow. `flexible` instead serves the old value while it computes a new one in the background. It takes how long the value stays fresh, and how long after that it may still serve the value: -->
`remember` では、値の有効期限が切れていることを検出したリクエストは、コールバックの実行中に待機します。コールバックに数秒かかると、そのリクエストの処理が遅くなります。`flexible` は代わりに、バックグラウンドで新しい値を計算しながら古い値を返します。値を新鮮な状態として扱う期間と、その後も値を返すことができる期間を受け取ります:

```rust
use laravel::cache;
use laravel::prelude::*;

let posts: u64 = cache::flexible("posts:count", 5.minutes(), 10.minutes(), async || {
    Post::query().count().await
})
.await?;
```

<!-- For the first 5 minutes, `flexible` returns the cached value. Between 5 and 10 minutes, it returns the cached value right away while [background work](tasks.md#managed-background-work) recomputes it, so no request waits. After 10 minutes, the value has expired, and the callback runs before `flexible` returns, as with `remember`. -->
最初の 5 分間は、`flexible` はキャッシュされた値を返します。5 分から 10 分の間は、[background work](tasks.md#managed-background-work) が値を再計算する間もキャッシュされた値をすぐに返すため、どのリクエストも待機しません。10 分が経過すると値の有効期限が切れ、`remember` と同様に、`flexible` が戻る前にコールバックが実行されます。

<!-- The callback may run after the response is sent, so move or clone the values it uses into it. -->
コールバックはレスポンスの送信後に実行される場合があるため、使用する値をコールバック内にムーブまたはクローンしてください。

<a name="storing-items"></a>
<a name="values-and-expiration"></a>
<!-- ### Storing items -->
### Storing items

<!-- `put` stores a value for a length of time. Every value has a lifetime, so give a value that rarely changes a long one: -->
`put` は指定した期間、値を保存します。すべての値には有効期間があるため、めったに変わらない値には長い有効期間を設定してください:

```rust
use laravel::cache;
use laravel::prelude::*;

cache::put("user:42:name", "Taylor", 10.minutes()).await?;

cache::put("settings", json!({ "theme": "dark" }), 1.day()).await?;
```

<!-- The cache stores values as JSON, so you may cache anything that implements `Serialize`, and read it back as anything that implements `Deserialize`. When `get` finds a value it can't read as the type you ask for, it returns an error, not `None`. `remember` and `flexible` treat such a value as missing and replace it, so they keep working after a deploy changes a cached struct. -->
キャッシュは値を JSON として保存するため、`Serialize` を実装するものなら何でもキャッシュでき、`Deserialize` を実装する任意の型として読み戻せます。`get` が要求された型として読み取れない値を見つけた場合、`None` ではなくエラーを返します。`remember` と `flexible` はそのような値を存在しないものとして扱い、置き換えるため、デプロイによってキャッシュされた構造体が変更された後も動作し続けます。

<!-- `add` stores a value only if the key doesn't have one, and tells you whether it stored the value. The check and the write happen in one step, so when several requests race, exactly one of them wins: -->
`add` は、キーに値がない場合にのみ値を保存し、保存したかどうかを返します。確認と書き込みは 1 つのステップで行われるため、複数のリクエストが競合した場合、成功するのは必ず 1 つだけです。

```rust
if cache::add("report:monthly:started", true, 10.minutes()).await? {
    // This request generates the report...
}
```

<!-- `put_many` stores several values with one lifetime. `touch` gives an existing value a new lifetime without rewriting it: -->
`put_many` は、複数の値を共通の有効期間で保存します。`touch` は、既存の値を書き直さずに新しい有効期間を設定します。

```rust
cache::touch("report:monthly", 30.minutes()).await?;
```

<a name="counters"></a>
<!-- ### Counters -->
### Counters

<!-- `increment_or_add` adds to a counter, or creates it with that amount and lifetime when it's missing, and returns the new value. This counts a client's requests in the minute since its first one: -->
`increment_or_add` はカウンターに加算します。カウンターが存在しない場合は、指定された値と有効期間で作成し、新しい値を返します。次の例では、クライアントの最初のリクエストから 1 分間のリクエスト数を数えます。

```rust
use laravel::cache;
use laravel::prelude::*;

let hits = cache::increment_or_add("hits:203.0.113.7", 1, 1.minute()).await?;
```

<!-- `increment` and `decrement` change only a counter that already exists, and keep its lifetime. They return `None` when the key is missing, as in `cache::increment("visits", 1)`. -->
`increment` と `decrement` は、既存のカウンターのみを変更し、その有効期間を維持します。キーが存在しない場合は、`cache::increment("visits", 1)` のように `None` を返します。

<a name="removing-items"></a>
<a name="clearing-the-cache"></a>
<!-- ### Removing items -->
### Removing items

<!-- `forget` removes a key. `flush` removes every value in the store: -->
`forget` はキーを削除します。`flush` はストア内のすべての値を削除します。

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
> フラッシュはキャッシュのプレフィックスを無視します。`database` ストアをフラッシュすると、他のアプリケーションの値も含めて、そのテーブル全体が空になります。

<!-- The `cache:clear` command flushes the default store, or a store by name: -->
`cache:clear` コマンドは、デフォルトのストア、または名前で指定したストアをフラッシュします。

```shell
cargo run -- cache:clear
cargo run -- cache:clear reports
```

<!-- Each process has its own `memory` store, so `cache:clear` can't reach the one in your running server. Restart the server instead. -->
各プロセスは独自の `memory` ストアを持つため、`cache:clear` は実行中のサーバーのストアにアクセスできません。代わりにサーバーを再起動してください。

<a name="memoizing-reads"></a>
<!-- ### Memoizing reads -->
### Memoizing reads

<!-- When one request reads the same key several times, such as a settings value that several parts of a page need, `cache::memo()` saves the trips to the store. It returns the default store, and remembers what it reads for the rest of the request: -->
ページの複数の部分で必要になる設定値など、1つのリクエストで同じキーを何度も読み取る場合、`cache::memo()` を使うとストアへのアクセスを減らせます。デフォルトのストアを返し、読み取った内容をそのリクエストが終了するまで記憶します。

```rust
use laravel::cache;

let cache = cache::memo()?;

let theme: Option<String> = cache.get("settings:theme").await?; // Reads the store...
let theme: Option<String> = cache.get("settings:theme").await?; // Doesn't...
```

<!-- For another store, call `memo` on it: `cache::store("reports")?.memo()`. When you write a key, the memo forgets what it remembered for that key, so a request always reads its own writes. -->
別のストアを使う場合は、そのストアで `memo` を呼び出します: `cache::store("reports")?.memo()`。キーに書き込むと、メモはそのキーについて記憶していた内容を破棄するため、リクエストは常に自身が書き込んだ値を読み取ります。

<a name="atomic-locks"></a>
<!-- ## Atomic locks -->
## Atomic locks

<!-- Sometimes only one process should do a piece of work at a time, such as generating a report that several requests ask for at once. A lock lets the first process claim the work, and tells the others that it's taken. Every process that uses a `database` or `redis` store shares its locks. The `memory` store's locks cover only one process, and the `discard` store's locks exclude nothing. -->
複数のリクエストから同時に求められたレポートを生成する場合など、ある処理を一度に1つのプロセスだけで実行すべきことがあります。ロックを使うと、最初のプロセスがその処理を確保し、ほかのプロセスにはすでに確保されていることを伝えられます。`database` または `redis` ストアを使うすべてのプロセスは、そのストアのロックを共有します。`memory` ストアのロックは1つのプロセス内だけを対象とし、`discard` ストアのロックは何も排他しません。

<a name="managing-locks"></a>
<!-- ### Managing locks -->
### Managing locks

<!-- `cache::lock` takes a name and how long to hold the lock once you take it. `acquire` tries to take the lock and tells you whether it did: -->
`cache::lock` は、名前と、ロックを取得してから保持する期間を受け取ります。`acquire` はロックの取得を試み、取得できたかどうかを返します:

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
`get` はロックを取得してコールバックを実行し、コールバックが失敗した場合でも、その後ロックを解放します。ほかでロックが保持されている場合、`get` はコールバックを実行せずに `None` を返します:

```rust
let sent: Option<()> = cache::lock("invoices", 2.minutes())?
    .get(async || {
        // Send the invoices...

        Ok(())
    })
    .await?;
```

<!-- To wait for a lock that someone else holds, call `block` with how long to wait. When the lock isn't free in time, `block` fails with a `LockTimeout` error, and a handler that returns the error responds with `423 Locked`: -->
ほかで保持されているロックを待つには、待機時間を指定して `block` を呼び出します。時間内にロックが解放されない場合、`block` は `LockTimeout` エラーで失敗し、そのエラーを返すハンドラーは `423 Locked` で応答します:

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
タイムアウトを自分で処理するには、`block` を await し、`is::<LockTimeout>()` でエラーを確認します:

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
> `acquire`、または `block` を await してロックを取得した場合は、自分で解放してください。ロックをドロップしたり、保持中にパニックが発生したりしても、ロックは解放されず、有効期限が切れるまで保持されます。ロックが保護する処理よりも長い時間を設定するか、処理の進行に合わせてロックを [refresh](#refreshing-locks) してください。`get` は、リクエストが待機をやめた場合でも、ロックを自動的に解放します。

<!-- To protect a [database transaction](database.md#transactions) with a lock, take the lock first and run the transaction inside it, so the lock is released only after the commit. -->
[database transaction](database.md#transactions) をロックで保護するには、先にロックを取得し、その中でトランザクションを実行します。これにより、コミット後にのみロックが解放されます。

<a name="managing-locks-across-processes"></a>
<!-- ### Managing locks across processes -->
### Managing locks across processes

<!-- Sometimes you take a lock in one process and release it in another. For example, a handler may take a lock and dispatch a [queued job](queues.md) that releases the lock when it finishes. This handler passes the lock's `owner` token to the `ProcessPodcast` job below: -->
あるプロセスでロックを取得し、別のプロセスで解放することがあります。たとえば、ハンドラーでロックを取得し、完了時にロックを解放する [queued job](queues.md) をディスパッチできます。このハンドラーは、ロックの `owner` トークンを以下の `ProcessPodcast` ジョブに渡します。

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
ジョブ内で、トークンを使ってロックを復元し、解放します。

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
誰が保持しているかにかかわらずロックを解放するには、`force_release` を呼び出します。

<a name="refreshing-locks"></a>
<!-- ### Refreshing locks -->
### Refreshing locks

<!-- For long work, take a short lock and extend it as the work makes progress, rather than guessing a long time up front. `refresh` extends the lock by its original time from now, and returns `false` when the lock has expired or someone else holds it: -->
長時間の処理では、あらかじめ長い時間を見積もるのではなく、有効期間の短いロックを取得し、処理の進行に合わせて延長します。`refresh` は、現在から元の有効期間の分だけロックを延長し、ロックの有効期限が切れているか、ほかの誰かが保持している場合は `false` を返します。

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
復元されたロックには独自の有効期間がないため、`refresh_for(1.minute())` で更新してください。

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- The cache writes a `debug` [log line](logging.md#framework-log-lines) on the `laravel::cache` target for each key it reads, writes, or removes. Each line has the store's name and the key, without the prefix. The cache never logs values. To see the lines, raise the cache's level: -->
キャッシュは、読み取り、書き込み、または削除を行うキーごとに、`laravel::cache` ターゲットに `debug` の [log line](logging.md#framework-log-lines) を書き込みます。各行には、ストア名と、プレフィックスを除いたキーが含まれます。キャッシュが値をログに記録することはありません。これらの行を表示するには、キャッシュのレベルを上げます。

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
| メッセージ | 記録されるタイミング |
| --- | --- |
| `Cache hit` | 読み取りで値が見つかったとき |
| `Cache missed` | 読み取りで値が見つからなかったとき |
| `Cache key written` | 値が保存されたとき |
| `Cache key forgotten` | キーが削除されたとき |
| `Cache flushed` | ストアがフラッシュされたとき |

<a name="custom-drivers"></a>
<a name="several-stores-one-driver"></a>
<!-- ## Custom drivers -->
## Custom drivers

<!-- To keep values in a backend that Laravel has no driver for, such as Memcached, write a driver. A driver is a type that implements `laravel::cache::Store`, which keeps encoded string values by key. The cache handles serialization, prefixes, lifetimes, and logging for you: -->
Memcached など、Laravel にドライバーが用意されていないバックエンドに値を保存するには、ドライバーを作成します。ドライバーは `laravel::cache::Store` を実装する型で、エンコードされた文字列値をキーごとに保持します。シリアライズ、プレフィックス、有効期間、ログ記録はキャッシュが処理します。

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
ロックと [rate limiting](rate-limiting.md) はオプションです。ストアは、`acquire_lock` から `lock_owner` までの5つのロックメソッドを実装することでロックをサポートし、`compare_and_swap` を実装することでレート制限をサポートします。

<!-- Register the driver by name in `src/app.rs`. Its factory creates the store the first time your application uses it: -->
`src/app.rs` でドライバーを名前で登録します。そのファクトリーは、アプリケーションが初めてストアを使用するときにストアを作成します。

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
パッケージも同じ方法で、その [service provider's](providers.md) の `register` メソッドでドライバーを登録します。次に、`src/config/cache.rs` でそのドライバーを使用するストアを定義し、選択します。

```rust
cache.add_store("memcached", StoreConfig::custom("memcached"));
```

```ini
CACHE_STORE=memcached
```

<!-- When several stores use one driver with different settings, such as two Memcached servers, give each store its own settings with `StoreConfig::custom("memcached").settings(..)`, and read them in the factory with `definition.settings::<T>()`. -->
2台の Memcached サーバーなど、複数のストアが異なる設定で1つのドライバーを使用する場合は、`StoreConfig::custom("memcached").settings(..)` で各ストアに独自の設定を指定し、ファクトリー内で `definition.settings::<T>()` を使ってその設定を読み取ります。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that use [`for_testing`](testing.md#configuring-your-tests), as the skeleton's do, use the `memory` store. Each test gets its own application, so each test starts with an empty cache, and you may use the cache in a test as you do in your application: -->
スケルトンのテストと同様に [`for_testing`](testing.md#configuring-your-tests) を使用するテストは、`memory` ストアを使用します。各テストには専用のアプリケーションが用意されるため、どのテストも空のキャッシュから始まり、アプリケーションと同じようにテスト内でキャッシュを使用できます。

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
値はアプリケーションの時計に基づいて期限切れになるため、値の期限が切れた後の動作をテストするには、待つ代わりに [travel in time](testing.md#time-travel)。
