<!-- # Redis -->
# Redis

<!--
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
-->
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

<!-- Once your application runs on more than one server, a value that every request reads and writes, such as a post's view count, has to live somewhere every server can reach. [Redis](https://redis.io) is an in-memory key-value store. Its keys hold strings, hashes, lists, sets, and sorted sets, so it's a good fit for counters, leaderboards, and locks. Laravel gives you named Redis connections, configured like [database connections](database.md), on top of the [`redis`](https://docs.rs/redis) crate. -->
アプリケーションが複数のサーバーで動作するようになると、投稿の閲覧数など、すべてのリクエストで読み書きする値は、すべてのサーバーからアクセスできる場所に保存する必要があります。[Redis](https://redis.io)はインメモリのキーバリューストアです。キーには文字列、ハッシュ、リスト、セット、ソート済みセットを格納できるため、カウンター、ランキング、ロックに適しています。Laravelは[`redis`](https://docs.rs/redis)クレートを基盤として、[database connections](database.md)と同様に設定できる名前付きのRedis接続を提供します。

<!-- Redis support is the `redis` Cargo feature, which is off by default. Enable it in your `Cargo.toml`: -->
Redisのサポートは、デフォルトでは無効になっている`redis` Cargoフィーチャーで提供されます。`Cargo.toml`で有効にしてください:

```toml
[dependencies]
laravel-rust = { path = "../rust-framework", features = ["redis"] }
```

<!-- Without the feature, the `laravel::redis` module doesn't exist. The feature also lets the [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), and [queues](queues.md#redis) keep their data in Redis. -->
このフィーチャーがない場合、`laravel::redis`モジュールは存在しません。また、このフィーチャーにより、[cache](cache.md#the-redis-store)、[sessions](session.md#redis-sessions)、[queues](queues.md#redis)がデータをRedisに保存できるようになります。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application's Redis settings live in `config.redis`. It defines two connections: `default`, which most code uses, and `cache`, which the cache store uses. Both read the same environment variables, and the defaults suit a local Redis server: -->
アプリケーションのRedis設定は`config.redis`にあります。ここでは、ほとんどのコードが使用する`default`と、キャッシュストアが使用する`cache`の2つの接続が定義されています。どちらも同じ環境変数を読み取り、デフォルト値はローカルのRedisサーバーに適しています:

<!--
| Connection | URL | Database, when the URL doesn't name one |
| --- | --- | --- |
| `default` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_DB`, or 0 |
| `cache` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_CACHE_DB`, or 1 |
-->
| 接続 | URL | URL で指定されていない場合のデータベース |
| --- | --- | --- |
| `default` | `REDIS_URL`、または `redis://127.0.0.1:6379` | `REDIS_DB`、または 0 |
| `cache` | `REDIS_URL`、または `redis://127.0.0.1:6379` | `REDIS_CACHE_DB`、または 1 |

<!-- The cache uses its own database, so clearing the cache doesn't erase your application's data. A database in the URL, such as the `2` in `redis://redis.internal:6379/2`, applies to both connections instead, so leave it out unless you want them to share one. -->
キャッシュは専用のデータベースを使用するため、キャッシュをクリアしてもアプリケーションのデータは消去されません。一方、`redis://redis.internal:6379/2` の `2` のように URL にデータベースを指定すると、両方の接続に適用されるため、同じデータベースを共有させたい場合を除き、省略してください。

<!-- The URL also holds the scheme, the host, and any credentials. `redis://` connects over TCP, `rediss://` over TLS, and `redis+unix:///run/redis.sock` over a Unix socket: -->
URL にはスキーム、ホスト、認証情報も含まれます。`redis://` は TCP 経由、`rediss://` は TLS 経由、`redis+unix:///run/redis.sock` は Unix ソケット経由で接続します。

```ini
REDIS_URL=rediss://app:secret@redis.internal:6380
```

<!-- Percent-encode the characters that mean something in a URL, such as `@`, `:`, `/`, and `#`, so the password `p@ss` becomes `p%40ss`. -->
`@`、`:`、`/`、`#` など、URL 内で意味を持つ文字はパーセントエンコードしてください。たとえば、パスワード `p@ss` は `p%40ss` になります。

<!--
> [!WARNING]
> Queue keys, such as `queues:{default}`, and the keys you store yourself have no application prefix. If your production and staging environments share a Redis server, give each its own databases with `REDIS_DB` and `REDIS_CACHE_DB`. Otherwise one environment's queue workers run the other's jobs.
-->
> [!WARNING]
> `queues:{default}` などのキューのキーや、自分で保存するキーには、アプリケーションのプレフィックスが付きません。本番環境とステージング環境で Redis サーバーを共有する場合は、`REDIS_DB` と `REDIS_CACHE_DB` を使って、それぞれに専用のデータベースを割り当ててください。そうしないと、一方の環境のキューワーカーがもう一方の環境のジョブを実行してしまいます。

<!-- To add a connection, edit the skeleton's `src/config/redis.rs` [config file](configuration.md#config-files). This one adds a `reports` connection on database 2: -->
接続を追加するには、スケルトンの `src/config/redis.rs` [config file](configuration.md#config-files) を編集します。この例では、データベース 2 に `reports` 接続を追加します。

```rust
// src/config/redis.rs
use laravel::config::redis::{ConnectionConfig, Redis};
use laravel::config::{self, Env};

#[config::section]
fn redis(env: &Env) -> Redis {
    let mut redis = Redis::from_env(env);

    redis.add_connection("reports", ConnectionConfig::new("redis://reports.internal:6379").database(2));

    redis
}
```

<!-- Each connection waits up to 1 second to connect and 5 seconds for each command's response. These defaults are fine for most applications. To change them, call `connect_timeout` or `response_timeout` on the `ConnectionConfig`, as in `.response_timeout(10.seconds())`. -->
各接続は、接続の確立を最大 1 秒、各コマンドの応答を最大 5 秒待ちます。これらのデフォルト値は、ほとんどのアプリケーションに適しています。変更するには、`.response_timeout(10.seconds())` のように、`ConnectionConfig` で `connect_timeout` または `response_timeout` を呼び出します。

<a name="clusters"></a>
<!-- ### Clusters -->
### Clusters

<!-- When one Redis server can't hold all your data, you may spread it across a [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/). In `src/config/redis.rs`, list some of the cluster's nodes, and the client discovers the rest: -->
1 台の Redis サーバーにすべてのデータを格納できない場合は、[Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/) に分散できます。`src/config/redis.rs` にクラスターのノードをいくつか列挙すると、クライアントが残りのノードを検出します。

```rust
redis.add_connection("sessions", ConnectionConfig::cluster([
    "redis://10.0.0.1:6379",
    "redis://10.0.0.2:6379",
]));
```

<!-- A cluster has only database 0. Commands that touch several keys, and transactions, must keep their keys in one hash slot, so give related keys a hash tag, such as `{user:42}:name` and `{user:42}:email`. Cluster connections don't support [Pub / Sub](#pubsub) or [blocking commands](#blocking-commands). -->
クラスターにはデータベース 0 しかありません。複数のキーを扱うコマンドやトランザクションでは、対象のキーを 1 つのハッシュスロットに収める必要があるため、`{user:42}:name` や `{user:42}:email` のように、関連するキーにハッシュタグを付けてください。クラスター接続は [Pub / Sub](#pubsub) や [blocking commands](#blocking-commands) をサポートしていません。

<a name="running-commands"></a>
<!-- ## Running commands -->
## Running commands

<!-- Import the `Commands` trait, then call any Redis command as a method on a connection. This handler counts a post's views and returns the new count: -->
`Commands` トレイトをインポートし、接続のメソッドとして任意の Redis コマンドを呼び出します。このハンドラーは投稿の閲覧数をカウントし、更新後のカウントを返します:

```rust
use laravel::redis::{self, Commands};

pub async fn view(Params(id): Params<i64>) -> laravel::Result<Json<isize>> {
    let views = redis::default_connection()?.incr(format!("post:{id}:views"), 1).await?;

    Ok(Json(views))
}
```

<!-- Each method returns a fixed Rust type, such as `Option<String>` for `get`, `Vec<String>` for `lrange`, `isize` for `incr`, `bool` for `exists`, and `HashMap<String, String>` for `hgetall`. A missing key is `None` or an empty collection, not an error: -->
各メソッドは固定の Rust 型を返します。たとえば、`get` は `Option<String>`、`lrange` は `Vec<String>`、`incr` は `isize`、`exists` は `bool`、`hgetall` は `HashMap<String, String>` を返します。キーが存在しない場合は、エラーではなく `None` または空のコレクションになります:

```rust
redis::default_connection()?.set("name", "Taylor").await?;

let name = redis::default_connection()?.get("name").await?;
let names = redis::default_connection()?.lrange("names", 5, 10).await?;
```

<!-- To give a key a lifetime, use `set_ex(key, value, seconds)` or `expire(key, seconds)`. Both take whole seconds, such as `300`, not a span such as `5.minutes()`. -->
キーに有効期間を設定するには、`set_ex(key, value, seconds)` または `expire(key, seconds)` を使用します。どちらも `5.minutes()` のような期間ではなく、`300` のような整数の秒数を受け取ります。

<!-- Redis stores strings, so serialize structured values yourself. These handlers store a user's preferences as JSON and read them back: -->
Redis は文字列を保存するため、構造化された値は自分でシリアライズしてください。これらのハンドラーはユーザーの設定を JSON として保存し、読み戻します:

```rust
use laravel::redis::{self, Commands};

#[derive(Serialize, Deserialize)]
pub struct Preferences {
    pub theme: String,
}

pub async fn update(Params(id): Params<i64>, Json(preferences): Json<Preferences>) -> laravel::Result<()> {
    let json = serde_json::to_string(&preferences)?;

    redis::default_connection()?.set(format!("user:{id}:preferences"), json).await?;

    Ok(())
}

pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<Option<Preferences>>> {
    let json = redis::default_connection()?.get(format!("user:{id}:preferences")).await?;

    Ok(Json(json.map(|json| serde_json::from_str(&json)).transpose()?))
}
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- `redis::default_connection()` returns the default connection, and `redis::connection` returns one by name: -->
`redis::default_connection()` はデフォルトの接続を返し、`redis::connection` は名前で指定した接続を返します:

```rust
use laravel::redis::{self, Commands};

let mut reports = redis::connection("reports")?;

reports.hset("report:42", "status", "done").await?;
reports.expire("report:42", 3600).await?;
```

<!-- Every lookup of a name returns a handle to one connection that all requests share, so lookups are cheap. Look connections up where you use them, instead of keeping them in a struct. A lookup doesn't open the connection. Its first command does, so connection errors show up there. -->
名前による検索は毎回、すべてのリクエストが共有する単一の接続へのハンドルを返すため、検索のコストは低く抑えられます。接続を構造体に保持するのではなく、使用する場所で検索してください。検索時には接続は開かれません。最初のコマンドで接続が開かれるため、接続エラーはそこで発生します。

<a name="other-commands-and-return-types"></a>
<!-- ### Other commands and return types -->
### Other commands and return types

<!-- To read a value as another type, such as bytes, call the method through `client::AsyncCommands`, which lets you choose the type: -->
値をバイト列などの別の型として読み取るには、型を選択できる `client::AsyncCommands` を通じてメソッドを呼び出します:

```rust
use laravel::redis::{self, client::AsyncCommands};

let mut redis = redis::default_connection()?;

let avatar: Option<Vec<u8>> = AsyncCommands::get(&mut redis, "avatar:42").await?;
```

<!-- For a command that has no method, build it with `command`, add its arguments with `arg`, and await it. Give the reply's type, or write `let () =` when you don't need the reply: -->
メソッドが用意されていないコマンドは、`command` で組み立て、`arg` で引数を追加し、await します。応答の型を指定するか、応答が不要な場合は `let () =` と記述します:

```rust
let info: String = redis.command("CLIENT").arg("INFO").await?;
```

<a name="pipelines-and-transactions"></a>
<!-- ## Pipelines and transactions -->
## Pipelines and transactions

<!-- Sometimes you need to run hundreds of commands at once. Instead of waiting for a round trip to Redis for each one, the `pipeline` method sends them all together. Redis runs them in order, but other clients' commands may run between them. This pipeline resets the view counts of a thousand posts. Mark a command with `ignore` to leave its result out, and write `let () =` when you need no results: -->
何百ものコマンドを一度に実行する必要がある場合があります。`pipeline` メソッドは、コマンドごとに Redis との往復通信を待つ代わりに、すべてをまとめて送信します。Redis はそれらを順番に実行しますが、途中で他のクライアントのコマンドが実行されることがあります。このパイプラインは、1000 件の投稿の閲覧数をリセットします。コマンドに `ignore` を付けると、その結果を除外できます。結果が一切不要な場合は `let () =` と記述します:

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

<!-- When no other client's command may run between yours, use `transaction` instead. It sends the commands in one `MULTI` and `EXEC` transaction, and returns their results: -->
自分のコマンドの間に他のクライアントのコマンドが実行されてはならない場合は、代わりに `transaction` を使用します。これは、`MULTI` と `EXEC` による 1 つのトランザクションでコマンドを送信し、それらの結果を返します:

```rust
let (user_visits, total_visits): (i64, i64) = redis::default_connection()?
    .transaction(|tx| {
        tx.incr("user_visits", 1).incr("total_visits", 1);
    })
    .await?;
```

<!-- Redis runs a transaction's commands only once it receives the whole transaction, so one command can't use another's result. Use a Lua script for that. -->
Redis はトランザクション全体を受信してから、そのトランザクションのコマンドを実行するため、あるコマンドが別のコマンドの結果を使用することはできません。その場合は Lua スクリプトを使用してください。

<a name="lua-scripts"></a>
<!-- ### Lua scripts -->
### Lua scripts

<!-- A Lua script also runs as one atomic operation, and it can read values while it runs and decide what to do next. Pass the script to `eval`, then add keys with `key` and other values with `arg`. The script reads them as `KEYS` and `ARGV`. This script increments a counter, and increments a second counter once the first passes five: -->
Lua スクリプトも 1 つのアトミックな操作として実行され、実行中に値を読み取って次に何をするかを決定できます。スクリプトを `eval` に渡し、`key` でキーを、`arg` でその他の値を追加します。スクリプトはそれらを `KEYS` と `ARGV` として読み取ります。このスクリプトはカウンターをインクリメントし、最初のカウンターが 5 を超えると、2 つ目のカウンターもインクリメントします:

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

<!-- See the [Redis documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/) for more on scripting. -->
スクリプトの詳細については、[Redis documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/) を参照してください。

<a name="pubsub"></a>
<!-- ## Pub / Sub -->
## Pub / Sub

<!-- Redis can pass messages from one process to many others. A handler may announce that an order shipped, and every process that listens on the `orders` channel receives the announcement. Call `publish` on any connection to send a message. The message may be any type that implements `Serialize`. Strings and numbers go as plain text, and structs as JSON: -->
Redis は、あるプロセスから他の多くのプロセスへメッセージを渡すことができます。ハンドラーが注文の発送を通知すると、`orders` チャネルで待ち受けているすべてのプロセスがその通知を受信します。メッセージを送信するには、任意の接続で `publish` を呼び出します。メッセージには、`Serialize` を実装する任意の型を使用できます。文字列と数値はプレーンテキストとして、構造体は JSON として送信されます:

```rust
use laravel::redis;

#[derive(Serialize, Deserialize)]
pub struct OrderShipped {
    pub id: i64,
}

redis::default_connection()?.publish("orders", OrderShipped { id: 42 }).await?;
redis::default_connection()?.publish("news", "We're open").await?;
```

<!-- `subscribe` opens a connection of its own and returns its messages as a stream. A subscriber runs until you stop it, so subscribe from a [console command](console.md): -->
`subscribe` は専用の接続を開き、そのメッセージをストリームとして返します。サブスクライバーは停止するまで実行され続けるため、[console command](console.md) から購読してください:

```rust
use laravel::redis;
use laravel::stream::StreamExt;

let mut messages = redis::default_connection()?.subscribe("orders").await?;

while let Some(message) = messages.next().await {
    let order: OrderShipped = message.json()?;

    // Handle the shipped order...
}
```

<!-- Each `Message` has these methods: -->
各 `Message` には次のメソッドがあります:

<!--
| Method | Returns |
| --- | --- |
| `channel()` | The channel the message was published on |
| `pattern()` | The pattern it matched, for a pattern subscription, or `None` |
| `body()` | The message's bytes, as published |
| `text()` | The message as text |
| `json::<T>()` | The message deserialized from JSON |
-->
| メソッド | 戻り値 |
| --- | --- |
| `channel()` | メッセージが発行されたチャンネル |
| `pattern()` | パターンによるサブスクリプションの場合は一致したパターン、それ以外の場合は `None` |
| `body()` | パブリッシュされたままのメッセージのバイト列 |
| `text()` | テキスト形式のメッセージ |
| `json::<T>()` | JSON からデシリアライズされたメッセージ |

<!-- To subscribe to several channels, pass a slice, such as `&["orders", "refunds"]`. To subscribe to every channel that matches a pattern, call `psubscribe("users.*")`. Dropping the stream unsubscribes. -->
複数のチャンネルを購読するには、`&["orders", "refunds"]` などのスライスを渡します。パターンに一致するすべてのチャンネルを購読するには、`psubscribe("users.*")` を呼び出します。ストリームをドロップすると購読が解除されます。

<!-- If a subscription loses its connection, it tries to reconnect for 30 seconds. If it can't, the stream ends, and so does your `while let` loop. Redis doesn't keep messages for subscribers, so a message published while the subscription reconnects is lost. For messages that must arrive, use a [queue](queues.md) instead. -->
購読の接続が切れると、30 秒間、再接続を試みます。再接続できなければストリームが終了し、`while let` ループも終了します。Redis は購読者のためにメッセージを保持しないため、購読が再接続している間に発行されたメッセージは失われます。必ず届く必要があるメッセージには、代わりに [queue](queues.md) を使用してください。

<a name="blocking-commands"></a>
<!-- ## Blocking commands -->
## Blocking commands

<!-- Every request shares one connection per name. A blocking command such as `BLPOP` would make every other request's commands wait behind it, and a `WATCH` would apply to other requests' transactions. Run these commands on a dedicated connection instead. This one waits up to 5 seconds for an item on the `uploads` list, and returns the list's name and the item, or `None` when time runs out: -->
すべてのリクエストは、名前ごとに1つの接続を共有します。`BLPOP` のようなブロッキングコマンドは、他のすべてのリクエストのコマンドをその完了まで待たせ、`WATCH` は他のリクエストのトランザクションにも適用されます。これらのコマンドは、代わりに専用の接続で実行してください。次の例では、`uploads` リストの項目を最大 5 秒間待ち、リスト名と項目を返します。時間切れの場合は `None` を返します。

```rust
use laravel::redis::{self, Commands};

let mut worker = redis::default_connection()?.dedicated().await?;

let upload: Option<[String; 2]> = worker.blpop("uploads", 5.0).await?;
```

<!-- `dedicated` opens a new connection to the same server and database, with no response timeout, and closes it when you drop it. It never reconnects, so if it fails, open another one. -->
`dedicated` は、同じサーバーとデータベースへの新しい接続を、応答タイムアウトなしで開き、ドロップ時に閉じます。再接続は一切行わないため、接続が失敗した場合は別の接続を開いてください。

<a name="lost-connections"></a>
<!-- ## Lost connections -->
## Lost connections

<!-- When Redis restarts or fails over, the next command opens a new connection, so you don't reconnect yourself. A read such as `GET` that was running when the connection dropped runs once more. A write fails instead, because it may already have run. Handle errors from writes where retrying matters. -->
Redis が再起動またはフェイルオーバーすると、次のコマンドが新しい接続を開くため、自分で再接続する必要はありません。接続が切れたときに実行中だった `GET` などの読み取りは、もう一度実行されます。一方、書き込みはすでに実行されている可能性があるため、失敗します。再試行が重要な書き込みでは、エラーを処理してください。

<a name="managing-connections-at-runtime"></a>
<a name="adding-connections-at-runtime"></a>
<!-- ## Adding connections at runtime -->
## Adding connections at runtime

<!-- Some connections aren't known until the application runs, such as one whose URL you load from your database. You may add or replace a connection from a `booted` hook in `src/app.rs`: -->
データベースから URL を読み込む接続など、アプリケーションが実行されるまで判明しない接続もあります。`src/app.rs` の `booted` フックから接続を追加または置き換えることができます。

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

<!-- Handlers and commands may call `redis::manager().add_connection(..)` too. Later lookups use the new configuration, and handles you looked up earlier keep the old connection until you drop them. -->
ハンドラーやコマンドからも `redis::manager().add_connection(..)` を呼び出せます。それ以降の検索では新しい設定が使用され、以前に検索して取得したハンドルは、ドロップされるまで古い接続を保持します。
