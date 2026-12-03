<!-- # Redis -->
# Redis

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Clusters](#clusters)
- [Running commands](#running-commands)
    - [Choosing a connection](#choosing-a-connection)
    - [Other commands and return types](#other-commands-and-return-types)
- [Pipelines and transactions](#pipelines-and-transactions)
    - [Lua scripts](#lua-scripts)
- [Pub / Sub](#pubsub)
- [Blocking commands](#blocking-commands)
- [Lost connections](#lost-connections)
- [Adding connections at runtime](#adding-connections-at-runtime)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- [Redis](https://redis.io) is an open source, in-memory key-value store that supports strings, hashes, lists, sets, and sorted sets, making it a great fit for shared counters, leaderboards, and distributed locks across multiple application servers. Laravel provides named Redis connections, configured similarly to [database connections](database.md), on top of the [`redis`](https://docs.rs/redis) crate. -->
[Redis](https://redis.io) は、文字列、ハッシュ、リスト、集合、ソート済み集合をサポートするオープンソースのインメモリキーバリューストアです。複数のアプリケーションサーバー間で共有するカウンター、ランキング、分散ロックに適しています。Laravelは [`redis`](https://docs.rs/redis) クレートを基盤に、[database connections](database.md) と同様に設定できる名前付きRedis接続を提供します。

<!-- Redis support is enabled through the `redis` Cargo feature, which is off by default. Enable it in your `Cargo.toml`: -->
Redisサポートは、デフォルトで無効な `redis` Cargoフィーチャーで有効化します。`Cargo.toml` で有効にしてください。

```toml
[dependencies]
laravel-rust = { version = "0.1", features = ["redis"] }
```

<!-- Without the feature, the `laravel::redis` module is not compiled. Enabling it also allows the [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), and [queues](queues.md#redis) to store their data in Redis. -->
このフィーチャーがない場合、`laravel::redis` モジュールはコンパイルされません。有効にすると、[cache](cache.md#the-redis-store)、[sessions](session.md#redis-sessions)、[queues](queues.md#redis) もRedisにデータを保存できます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application's Redis settings live in `config.redis`, which is also fully compatible with Valkey, including managed Laravel Valkey on [Laravel Cloud](https://laravel.com/cloud). It defines two connections: `default`, which most code uses, and `cache`, which the cache store uses. Both read the same environment variables, with defaults preconfigured for a local Redis server: -->
アプリケーションのRedis設定は `config.redis` にあり、[Laravel Cloud](https://laravel.com/cloud) のマネージドLaravel Valkeyを含むValkeyとも完全に互換性があります。ほとんどのコードで使う `default` と、キャッシュストアで使う `cache` の2つの接続を定義します。どちらも同じ環境変数を読み取り、デフォルト値はローカルRedisサーバー用に設定されています。

| 接続 | URL | デフォルトデータベース |
| --- | --- | --- |
| `default` | `REDIS_URL`、または `redis://127.0.0.1:6379` | `REDIS_DB`、または0 |
| `cache` | `REDIS_URL`、または `redis://127.0.0.1:6379` | `REDIS_CACHE_DB`、または1 |

<!-- The cache uses its own database, so clearing the cache doesn't erase your application's data. A database in the URL, such as the `2` in `redis://redis.internal:6379/2`, applies to both connections instead, so leave it out unless you want them to share one. -->
キャッシュは専用のデータベースを使うため、キャッシュを消去してもアプリケーションのデータは削除されません。`redis://redis.internal:6379/2` の `2` のようにURLで指定したデータベースは両方の接続に適用されるため、共有したい場合以外は省略してください。

<!-- The URL also holds the scheme, the host, and any credentials. `redis://` connects over TCP, `rediss://` over TLS, and `redis+unix:///run/redis.sock` over a Unix socket: -->
URLにはスキーム、ホスト、認証情報も含まれます。`redis://` はTCP、`rediss://` はTLS、`redis+unix:///run/redis.sock` はUnixソケットで接続します。

```ini
REDIS_URL=rediss://app:secret@redis.internal:6380
```

<!-- Percent-encode the characters that mean something in a URL, such as `@`, `:`, `/`, and `#`, so the password `p@ss` becomes `p%40ss`. -->
`@`、`:`、`/`、`#` などURLで意味を持つ文字はパーセントエンコードします。たとえば、パスワード `p@ss` は `p%40ss` になります。

<!-- When you need an additional Redis connection beyond `default` and `cache`, create a `src/config/redis.rs` [configuration file](configuration.md#config-files). Start from `Redis::from_env`, which already includes those two connections, and add yours. This one adds a `reports` connection on database 2: -->
`default` と `cache` 以外にRedis接続が必要な場合は、`src/config/redis.rs` [configuration file](configuration.md#config-files) を作成します。この2つの接続をすでに含む `Redis::from_env` を起点に、接続を追加してください。次の例はデータベース2に `reports` 接続を追加します。

```rust
// src/config/redis.rs
use laravel::config::redis::{ConnectionConfig, Redis};
use laravel::config::{self, Env};

#[config::section]
fn redis(env: &Env) -> Redis {
    let mut redis = Redis::from_env(env);

    redis.add_connection(
        "reports",
        ConnectionConfig::new("redis://reports.internal:6379").database(2),
    );

    redis
}
```

<!-- Then add the file to `src/config/mod.rs`: -->
続いて、このファイルを `src/config/mod.rs` に追加してください。

```rust
mod redis;
```

<!-- By default, connections use a 1-second connect timeout and a 5-second response timeout. You can override either on `ConnectionConfig`, such as `.response_timeout(10.seconds())`. -->
接続のデフォルトは、接続タイムアウトが1秒、応答タイムアウトが5秒です。`.response_timeout(10.seconds())` のように、どちらも `ConnectionConfig` で変更できます。

> [!WARNING]
> `queues:{default}` などのキューキーや自分で保存したキーには、アプリケーションのプレフィックスがありません。本番環境とステージング環境でRedisサーバーを共有する場合は、`REDIS_DB` と `REDIS_CACHE_DB` でそれぞれに専用データベースを割り当ててください。そうしないと、一方の環境のキューワーカーがもう一方のジョブを実行してしまいます。

<a name="clusters"></a>
<!-- ### Clusters -->
### Clusters

<!-- If your application uses a [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/), list one or more seed nodes in `src/config/redis.rs` and the client will discover the rest of the topology automatically: -->
アプリケーションで [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/) を使う場合は、`src/config/redis.rs` に1つ以上のシードノードを列挙してください。クライアントが残りのトポロジーを自動的に検出します。

```rust
redis.add_connection("sessions", ConnectionConfig::cluster([
    "redis://10.0.0.1:6379",
    "redis://10.0.0.2:6379",
]));
```

<!-- Redis Cluster supports only database `0`. Multi-key commands and transactions require all involved keys to live in the same hash slot, so group related keys with a hash tag such as `{user:42}:name` and `{user:42}:email`. Cluster connections do not support [Pub / Sub](#pubsub) or [blocking commands](#blocking-commands). -->
Redis Clusterはデータベース `0` のみをサポートします。複数キーのコマンドやトランザクションでは、すべてのキーが同じハッシュスロットにある必要があります。`{user:42}:name` や `{user:42}:email` のようなハッシュタグで関連キーをまとめてください。クラスター接続は [Pub / Sub](#pubsub) と [blocking commands](#blocking-commands) をサポートしません。

<a name="running-commands"></a>
<!-- ## Running commands -->
## Running commands

<!-- Call everyday Redis commands directly on `laravel::redis` to run them against your default connection. For example, this handler increments a post's view counter and returns the updated count: -->
一般的なRedisコマンドは `laravel::redis` から直接呼び出し、デフォルト接続で実行します。たとえば、次のハンドラーは投稿の閲覧数を増やし、更新後の値を返します。

```rust
use laravel::prelude::*;
use laravel::redis;

pub async fn view(Params(id): Params<i64>) -> laravel::Result<Json<isize>> {
    let views = redis::incr(format!("post:{id}:views"), 1).await?;

    Ok(Json(views))
}
```

<!-- Each helper returns a concrete Rust type, such as `Option<String>` for `get`, `Vec<String>` for `lrange`, `isize` for `incr`, `bool` for `exists`, and `HashMap<String, String>` for `hgetall`. Looking up a missing key returns `None` or an empty collection rather than an error: -->
各ヘルパは具体的なRust型を返します。たとえば `get` は `Option<String>`、`lrange` は `Vec<String>`、`incr` は `isize`、`exists` は `bool`、`hgetall` は `HashMap<String, String>` です。存在しないキーを参照すると、エラーではなく `None` または空のコレクションを返します。

```rust
redis::set("name", "Taylor").await?;

let name = redis::get("name").await?;
let names = redis::lrange("names", 5, 10).await?;
```

<!-- Top-level helpers cover strings and keys (`get`, `set`, `set_ex`, `set_nx`, `del`, `exists`, `expire`, `ttl`, `incr`, `decr`), hashes (`hget`, `hset`, `hdel`, `hgetall`), lists (`lpush`, `rpush`, `lpop`, `rpop`, `lrange`, `llen`), sets (`sadd`, `srem`, `smembers`, `sismember`), and sorted sets (`zadd`, `zrem`, `zrange`, `zscore`). To run any other Redis command on the default connection, import `Commands` and call it on `redis::default_connection()?`: -->
トップレベルのヘルパは、文字列とキー（`get`、`set`、`set_ex`、`set_nx`、`del`、`exists`、`expire`、`ttl`、`incr`、`decr`）、ハッシュ（`hget`、`hset`、`hdel`、`hgetall`）、リスト（`lpush`、`rpush`、`lpop`、`rpop`、`lrange`、`llen`）、集合（`sadd`、`srem`、`smembers`、`sismember`）、ソート済み集合（`zadd`、`zrem`、`zrange`、`zscore`）に対応します。それ以外のRedisコマンドをデフォルト接続で実行するには、`Commands` をインポートして `redis::default_connection()?` で呼び出してください。

```rust
use laravel::redis::{self, Commands};

let mut redis = redis::default_connection()?;

let names = redis.mget(&["user:1:name", "user:2:name"]).await?;
let token = redis.get_del("invite:42").await?;
```

<!-- To expire a key automatically, pass a duration such as `5.minutes()` to `set_ex` or `expire`: -->
キーを自動的に失効させるには、`set_ex` または `expire` に `5.minutes()` などの期間を渡します。

```rust
redis::expire("name", 5.minutes()).await?;
```

<!-- Because Redis values are stored as strings, serialize structured Rust types yourself when storing them. For example, these handlers store and retrieve a user's preferences as JSON: -->
Redisの値は文字列として保存されるため、構造化されたRust型を保存するときは自分でシリアライズします。たとえば、次のハンドラーはユーザー設定をJSONとして保存し、取得します。

```rust
use laravel::prelude::*;
use laravel::redis;
use serde::Serialize;

#[laravel::input]
#[derive(Serialize)]
pub struct Preferences {
    pub theme: String,
}

pub async fn update(
    Params(id): Params<i64>,
    Json(preferences): Json<Preferences>,
) -> laravel::Result<()> {
    let json = serde_json::to_string(&preferences)?;

    redis::set(format!("user:{id}:preferences"), json).await?;

    Ok(())
}

pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<Option<Preferences>>> {
    let json = redis::get(format!("user:{id}:preferences")).await?;

    Ok(Json(json.map(|json| serde_json::from_str(&json)).transpose()?))
}
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Call `redis::default_connection()` to access the default connection, or `redis::connection(name)` to access another configured connection: -->
デフォルト接続へアクセスするには `redis::default_connection()` を、設定済みの別の接続へアクセスするには `redis::connection(name)` を呼び出します。

```rust
use laravel::redis::{self, Commands};

let mut reports = redis::connection("reports")?;

reports.hset("report:42", "status", "done").await?;
reports.expire("report:42", 3600).await?;
```

<!-- Lookups are cheap and return a lightweight handle to the shared connection, so look connections up wherever you need them rather than storing them on structs. Laravel waits until your first command to connect to Redis, so you won't see connection errors until a command actually runs. -->
接続の参照は低コストで、共有接続への軽量なハンドルを返します。そのため、構造体に保持するのではなく、必要な場所で取得してください。Laravelは最初のコマンドまでRedisへの接続を待つため、コマンドが実際に実行されるまで接続エラーは発生しません。

<a name="other-commands-and-return-types"></a>
<!-- ### Other commands and return types -->
### Other commands and return types

<!-- To decode a reply into a different type, such as raw bytes, invoke the command through `client::AsyncCommands`: -->
応答を生のバイト列など別の型にデコードするには、`client::AsyncCommands` 経由でコマンドを呼び出します。

```rust
use laravel::redis::{self, client::AsyncCommands};

let mut redis = redis::default_connection()?;

let avatar: Option<Vec<u8>> = AsyncCommands::get(&mut redis, "avatar:42").await?;
```

<!-- For commands without a typed helper method, build the command with `command`, attach arguments with `arg`, and await it. Annotate the expected return type, or bind the reply with `let () =` to ignore it: -->
型付きヘルパメソッドのないコマンドは `command` で構築し、`arg` で引数を追加してawaitします。期待する戻り値の型を指定するか、`let () =` で応答を受け取って破棄してください。

```rust
let info: String = redis.command("CLIENT").arg("INFO").await?;
```

<a name="pipelines-and-transactions"></a>
<!-- ## Pipelines and transactions -->
## Pipelines and transactions

<!-- When you need to send many commands to Redis at once, use `pipeline` to batch them into a single round trip instead of awaiting each command individually. Redis executes pipelined commands in order, though commands from other clients may interleave between them. For example, this pipeline resets the view counters of a thousand posts (calling `ignore` on each command so its reply is discarded): -->
Redisへ多数のコマンドを一度に送る場合は、個別にawaitせず、`pipeline` でまとめて1回のラウンドトリップで処理します。Redisはパイプライン内のコマンドを順番に実行しますが、その間に別のクライアントのコマンドが実行される場合があります。たとえば、次のパイプラインは1,000件の投稿の閲覧数をリセットし、各コマンドで `ignore` を呼び出して応答を破棄します。

```rust
use laravel::redis;

let () = redis::default_connection()?
    .pipeline(|pipe| {
        for id in 1..=1000 {
            pipe.set(format!("post:{id}:views"), 0).ignore();
        }
    })
    .await?;
```

<!-- When your commands must execute atomically without other clients interleaving between them, use `transaction` instead. It sends all commands in a single `MULTI` / `EXEC` block and returns their results as a tuple: -->
別のクライアントのコマンドを挟まずに原子的に実行する必要がある場合は、`transaction` を使用してください。すべてのコマンドを1つの `MULTI` / `EXEC` ブロックで送信し、結果をタプルとして返します。

```rust
let (user_visits, total_visits): (i64, i64) = redis::default_connection()?
    .transaction(|tx| {
        tx.incr("user_visits", 1).incr("total_visits", 1);
    })
    .await?;
```

<!-- Because Redis executes every command in a transaction together after receiving the entire block, one command cannot inspect the result of an earlier command in the same transaction. Use a Lua script when you need conditional logic based on intermediate values. -->
Redisはブロック全体を受信してからトランザクション内のすべてのコマンドをまとめて実行するため、あるコマンドから同じトランザクション内の先行コマンドの結果を確認することはできません。途中の値に応じた条件分岐が必要な場合はLuaスクリプトを使用してください。

<a name="lua-scripts"></a>
<!-- ### Lua scripts -->
### Lua scripts

<!-- Lua scripts execute atomically on the Redis server while allowing you to read values and branch on the results. Pass the script to `eval`, attach key names with `key` (exposed as `KEYS` in Lua) and additional arguments with `arg` (exposed as `ARGV`). For example, this script increments one counter and also increments a second counter once the first exceeds five: -->
LuaスクリプトはRedisサーバー上で原子的に実行され、値を読み取り、その結果で分岐できます。スクリプトを `eval` に渡し、`key` でキー名（Luaでは `KEYS`）、`arg` で追加引数（`ARGV`）を指定します。たとえば、次のスクリプトは1つ目のカウンターを増やし、それが5を超えたら2つ目のカウンターも増やします。

```rust
use laravel::redis;

let counter: i64 = redis::default_connection()?
    .eval(r#"
        local counter = redis.call("incr", KEYS[1])

        if counter > 5 then
            redis.call("incr", KEYS[2])
        end

        return counter
    "#)
    .key("first-counter")
    .key("second-counter")
    .await?;
```

<!-- To learn more about writing Redis scripts, check out the [Redis Lua scripting documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/). -->
Redisスクリプトの作成については、[Redis Lua scripting documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/) を参照してください。

<a name="pubsub"></a>
<!-- ## Pub / Sub -->
## Pub / Sub

<!-- Redis Pub / Sub lets one process broadcast messages to any number of listening processes. For example, a handler may publish an event when an order ships so every process subscribed to the `orders` channel receives it. Call `publish` with any `Serialize` value; strings and numbers are sent as plain text, while structs are serialized as JSON: -->
Redis Pub / Subを使うと、1つのプロセスから任意の数の待機中プロセスへメッセージを配信できます。たとえば、注文の発送時にハンドラーがイベントを発行すると、`orders` チャネルを購読するすべてのプロセスが受信します。任意の `Serialize` 値で `publish` を呼び出してください。文字列と数値はプレーンテキストで送信され、構造体はJSONにシリアライズされます。

```rust
use laravel::redis;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub struct OrderShipped {
    pub id: i64,
}

redis::default_connection()?.publish("orders", OrderShipped { id: 42 }).await?;
redis::default_connection()?.publish("news", "We're open").await?;
```

<!-- Calling `subscribe` opens a dedicated connection and returns an async stream of incoming messages. Because a subscriber listens indefinitely until stopped, run it inside a [console command](console.md): -->
`subscribe` を呼び出すと専用接続が開き、受信メッセージの非同期ストリームが返されます。購読者は停止するまで無期限に待機するため、[console command](console.md) 内で実行してください。

```rust
use laravel::redis;
use laravel::stream::StreamExt;

let mut messages = redis::default_connection()?.subscribe("orders").await?;

while let Some(message) = messages.next().await {
    let order: OrderShipped = message.json()?;

    // Handle the shipped order...
}
```

<!-- Each `Message` provides these methods: -->
各 `Message` は次のメソッドを提供します。

| メソッド | 戻り値 |
| --- | --- |
| `channel()` | メッセージが発行されたチャネル |
| `pattern()` | パターン購読で一致したパターン、または `None` |
| `body()` | 発行されたメッセージの生バイト列 |
| `text()` | UTF-8テキストとしてのメッセージペイロード |
| `json::<T>()` | JSONからデシリアライズしたメッセージペイロード |

<!-- You may pass a slice such as `&["orders", "refunds"]` to subscribe to multiple channels at once, or call `psubscribe("users.*")` to subscribe to every channel matching a glob pattern. Dropping the stream unsubscribes automatically. -->
`&["orders", "refunds"]` のようなスライスを渡して複数チャネルを一度に購読したり、`psubscribe("users.*")` を呼び出してglobパターンに一致するすべてのチャネルを購読したりできます。ストリームをドロップすると自動的に購読を解除します。

<!-- If a subscription loses its connection, it attempts to reconnect for up to 30 seconds before ending the stream and exiting your `while let` loop. Because Redis does not buffer messages while a subscriber is disconnected, messages published during a reconnect are lost. For guaranteed delivery, use a [queue](queues.md) instead. -->
購読の接続が切れると、最大30秒間再接続を試み、その後ストリームを終了して `while let` ループを抜けます。Redisは購読者の切断中にメッセージをバッファリングしないため、再接続中に発行されたメッセージは失われます。配信の保証が必要な場合は [queue](queues.md) を使用してください。

<a name="blocking-commands"></a>
<!-- ## Blocking commands -->
## Blocking commands

<!-- By default, every request shares a single multiplexed connection per named Redis connection. Running a blocking command such as `BLPOP` on that shared connection would stall other requests waiting on it, and `WATCH` would interfere with other requests' transactions. Run blocking commands on a dedicated connection instead. -->
デフォルトでは、名前付きRedis接続ごとに1つの多重化接続をすべてのリクエストで共有します。その共有接続で `BLPOP` などのブロッキングコマンドを実行すると、接続を待つほかのリクエストが停止し、`WATCH` はほかのリクエストのトランザクションに干渉します。ブロッキングコマンドは専用接続で実行してください。

<!-- For example, this worker waits up to 5 seconds for an item on the `uploads` list, returning the list name and item or `None` on timeout: -->
たとえば、次のワーカーは `uploads` リストの項目を最大5秒待機し、リスト名と項目を返します。タイムアウトした場合は `None` を返します。

```rust
use laravel::redis::{self, Commands};

let mut worker = redis::default_connection()?.dedicated().await?;

let upload: Option<[String; 2]> = worker.blpop("uploads", 5.0).await?;
```

<!-- `dedicated` opens a standalone connection to the same server and database with no response timeout and closes it when dropped. Dedicated connections do not reconnect automatically, so open a new one if an error occurs. -->
`dedicated` は同じサーバーとデータベースへ応答タイムアウトのない独立接続を開き、ドロップ時に閉じます。専用接続は自動再接続しないため、エラーが発生した場合は新しい接続を開いてください。

<a name="lost-connections"></a>
<!-- ## Lost connections -->
## Lost connections

<!-- When Redis restarts or fails over, Laravel automatically opens a fresh connection on the next command. Read commands such as `GET` that were in flight when the connection dropped are retried once, while write commands return an error because the server may already have executed them. -->
Redisが再起動したりフェイルオーバーしたりすると、Laravelは次のコマンドで自動的に新しい接続を開きます。切断時に実行中だった `GET` などの読み取りコマンドは1回再試行しますが、書き込みコマンドはサーバーがすでに実行した可能性があるためエラーを返します。

<!-- Some Redis servers and proxies close idle connections. If the server hasn't answered for over five seconds, Laravel sends a `PING` before the next command. If the connection is lost, Laravel opens a new one before sending the command. -->
一部のRedisサーバーやプロキシはアイドル接続を閉じます。サーバーからの応答が5秒を超えてない場合、Laravelは次のコマンドの前に `PING` を送信します。接続が失われていれば、コマンドを送信する前に新しい接続を開きます。

<a name="adding-connections-at-runtime"></a>
<!-- ## Adding connections at runtime -->
## Adding connections at runtime

<!-- When a Redis connection's URL is not known until startup, such as a connection loaded from your database, you may add or replace connections inside a `booted` hook in `src/app.rs`: -->
データベースから読み込む接続など、起動時までRedis接続のURLが分からない場合は、`src/app.rs` の `booted` フック内で接続を追加または置換できます。

```rust
use laravel::config::redis::ConnectionConfig;
use laravel::redis::RedisManager;

Application::configure().booted(async |app| {
    app.resolve::<RedisManager>().await?.add_connection(
        "reports",
        ConnectionConfig::new("redis://reports.internal:6379"),
    );

    Ok(())
});
```

<!-- You can also call `redis::manager().add_connection(..)` and `redis::manager().remove_connection(..)` directly from handlers or console commands. Any requests already using a replaced or removed connection will finish normally, and the old connection closes once they're done. Because registered connections stay in memory until removed, be sure to call `remove_connection` when retiring dynamic connections such as per-tenant servers. -->
ハンドラーやコンソールコマンドから `redis::manager().add_connection(..)` と `redis::manager().remove_connection(..)` を直接呼び出すこともできます。置換または削除された接続をすでに使用しているリクエストは正常に完了し、その後に古い接続が閉じます。登録済みの接続は削除するまでメモリに残るため、テナントごとのサーバーなどの動的接続を廃止するときは、必ず `remove_connection` を呼び出してください。
