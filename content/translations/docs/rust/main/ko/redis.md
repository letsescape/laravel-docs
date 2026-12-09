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
애플리케이션이 둘 이상의 서버에서 실행되면 게시물 조회 수처럼 모든 요청에서 읽고 쓰는 값은 모든 서버가 접근할 수 있는 곳에 저장되어야 합니다. [Redis](https://redis.io)는 인메모리 키-값 저장소입니다. 키에 문자열, 해시, 리스트, 집합, 정렬된 집합을 저장하므로 카운터, 순위표, 잠금에 적합합니다. Laravel은 [`redis`](https://docs.rs/redis) 크레이트를 기반으로 [database connections](database.md)처럼 구성할 수 있는 이름이 지정된 Redis 연결을 제공합니다.

<!-- Redis support is the `redis` Cargo feature, which is off by default. Enable it in your `Cargo.toml`: -->
Redis 지원은 기본적으로 비활성화된 `redis` Cargo 기능으로 제공됩니다. `Cargo.toml`에서 활성화하세요:

```toml
[dependencies]
laravel-rust = { path = "../rust-framework", features = ["redis"] }
```

<!-- Without the feature, the `laravel::redis` module doesn't exist. The feature also lets the [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), and [queues](queues.md#redis) keep their data in Redis. -->
이 기능이 없으면 `laravel::redis` 모듈은 존재하지 않습니다. 이 기능을 사용하면 [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), [queues](queues.md#redis)도 데이터를 Redis에 저장할 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application's Redis settings live in `config.redis`. It defines two connections: `default`, which most code uses, and `cache`, which the cache store uses. Both read the same environment variables, and the defaults suit a local Redis server: -->
애플리케이션의 Redis 설정은 `config.redis`에 있습니다. 여기에는 대부분의 코드에서 사용하는 `default`와 캐시 저장소에서 사용하는 `cache`라는 두 연결이 정의되어 있습니다. 두 연결 모두 동일한 환경 변수를 읽으며, 기본값은 로컬 Redis 서버에 적합합니다:

<!--
| Connection | URL | Database, when the URL doesn't name one |
| --- | --- | --- |
| `default` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_DB`, or 0 |
| `cache` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_CACHE_DB`, or 1 |
-->
| 연결 | URL | URL에 지정되지 않은 경우의 데이터베이스 |
| --- | --- | --- |
| `default` | `REDIS_URL` 또는 `redis://127.0.0.1:6379` | `REDIS_DB` 또는 0 |
| `cache` | `REDIS_URL` 또는 `redis://127.0.0.1:6379` | `REDIS_CACHE_DB` 또는 1 |

<!-- The cache uses its own database, so clearing the cache doesn't erase your application's data. A database in the URL, such as the `2` in `redis://redis.internal:6379/2`, applies to both connections instead, so leave it out unless you want them to share one. -->
캐시는 별도의 데이터베이스를 사용하므로 캐시를 비워도 애플리케이션의 데이터는 삭제되지 않습니다. `redis://redis.internal:6379/2`의 `2`처럼 URL에 지정된 데이터베이스는 두 연결 모두에 적용되므로, 두 연결이 하나의 데이터베이스를 공유하게 하려는 경우가 아니라면 URL에서 데이터베이스를 생략하세요.

<!-- The URL also holds the scheme, the host, and any credentials. `redis://` connects over TCP, `rediss://` over TLS, and `redis+unix:///run/redis.sock` over a Unix socket: -->
URL에는 스킴, 호스트, 인증 정보도 포함됩니다. `redis://`는 TCP로, `rediss://`는 TLS로, `redis+unix:///run/redis.sock`는 Unix 소켓으로 연결합니다:

```ini
REDIS_URL=rediss://app:secret@redis.internal:6380
```

<!-- Percent-encode the characters that mean something in a URL, such as `@`, `:`, `/`, and `#`, so the password `p@ss` becomes `p%40ss`. -->
`@`, `:`, `/`, `#`처럼 URL에서 특별한 의미를 갖는 문자는 퍼센트 인코딩하세요. 따라서 비밀번호 `p@ss`는 `p%40ss`가 됩니다.

<!--
> [!WARNING]
> Queue keys, such as `queues:{default}`, and the keys you store yourself have no application prefix. If your production and staging environments share a Redis server, give each its own databases with `REDIS_DB` and `REDIS_CACHE_DB`. Otherwise one environment's queue workers run the other's jobs.
-->
> [!WARNING]
> `queues:{default}` 같은 큐 키와 직접 저장하는 키에는 애플리케이션 접두사가 없습니다. 프로덕션 환경과 스테이징 환경이 Redis 서버를 공유한다면, `REDIS_DB`와 `REDIS_CACHE_DB`를 사용하여 각 환경에 별도의 데이터베이스를 지정하세요. 그렇지 않으면 한 환경의 큐 워커가 다른 환경의 작업을 실행합니다.

<!-- To add a connection, edit the skeleton's `src/config/redis.rs` [config file](configuration.md#config-files). This one adds a `reports` connection on database 2: -->
연결을 추가하려면 스켈레톤의 `src/config/redis.rs` [config file](configuration.md#config-files)을 수정하세요. 다음 예제는 데이터베이스 2에 `reports` 연결을 추가합니다:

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
각 연결은 연결될 때까지 최대 1초, 각 명령의 응답을 받을 때까지 최대 5초를 기다립니다. 이 기본값은 대부분의 애플리케이션에 적합합니다. 변경하려면 `.response_timeout(10.seconds())`처럼 `ConnectionConfig`에서 `connect_timeout` 또는 `response_timeout`를 호출하세요.

<a name="clusters"></a>
<!-- ### Clusters -->
### Clusters

<!-- When one Redis server can't hold all your data, you may spread it across a [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/). In `src/config/redis.rs`, list some of the cluster's nodes, and the client discovers the rest: -->
Redis 서버 하나에 모든 데이터를 담을 수 없다면 [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/)에 분산할 수 있습니다. `src/config/redis.rs`에 클러스터 노드 일부를 나열하면 클라이언트가 나머지를 검색합니다:

```rust
redis.add_connection("sessions", ConnectionConfig::cluster([
    "redis://10.0.0.1:6379",
    "redis://10.0.0.2:6379",
]));
```

<!-- A cluster has only database 0. Commands that touch several keys, and transactions, must keep their keys in one hash slot, so give related keys a hash tag, such as `{user:42}:name` and `{user:42}:email`. Cluster connections don't support [Pub / Sub](#pubsub) or [blocking commands](#blocking-commands). -->
클러스터에는 데이터베이스 0만 있습니다. 여러 키를 다루는 명령과 트랜잭션은 사용하는 키가 하나의 해시 슬롯에 있어야 하므로, 관련 키에 `{user:42}:name` 및 `{user:42}:email`처럼 해시 태그를 지정하세요. 클러스터 연결은 [Pub / Sub](#pubsub) 또는 [blocking commands](#blocking-commands)를 지원하지 않습니다.

<a name="running-commands"></a>
<!-- ## Running commands -->
## Running commands

<!-- Import the `Commands` trait, then call any Redis command as a method on a connection. This handler counts a post's views and returns the new count: -->
`Commands` 트레이트를 가져온 다음, 연결에서 메서드로 Redis 명령을 호출하세요. 이 핸들러는 게시물의 조회수를 집계하고 새 조회수를 반환합니다:

```rust
use laravel::redis::{self, Commands};

pub async fn view(Params(id): Params<i64>) -> laravel::Result<Json<isize>> {
    let views = redis::default_connection()?.incr(format!("post:{id}:views"), 1).await?;

    Ok(Json(views))
}
```

<!-- Each method returns a fixed Rust type, such as `Option<String>` for `get`, `Vec<String>` for `lrange`, `isize` for `incr`, `bool` for `exists`, and `HashMap<String, String>` for `hgetall`. A missing key is `None` or an empty collection, not an error: -->
각 메서드는 고정된 Rust 타입을 반환합니다. 예를 들어 `get`은 `Option<String>`, `lrange`은 `Vec<String>`, `incr`은 `isize`, `exists`은 `bool`, `hgetall`은 `HashMap<String, String>`을 반환합니다. 키가 없으면 오류가 아니라 `None` 또는 빈 컬렉션을 반환합니다:

```rust
redis::default_connection()?.set("name", "Taylor").await?;

let name = redis::default_connection()?.get("name").await?;
let names = redis::default_connection()?.lrange("names", 5, 10).await?;
```

<!-- To give a key a lifetime, use `set_ex(key, value, seconds)` or `expire(key, seconds)`. Both take whole seconds, such as `300`, not a span such as `5.minutes()`. -->
키에 유효 기간을 지정하려면 `set_ex(key, value, seconds)` 또는 `expire(key, seconds)`을 사용하세요. 둘 다 `5.minutes()` 같은 시간 간격이 아니라 `300` 같은 정수 초 단위 값을 받습니다.

<!-- Redis stores strings, so serialize structured values yourself. These handlers store a user's preferences as JSON and read them back: -->
Redis는 문자열을 저장하므로 구조화된 값은 직접 직렬화하세요. 이 핸들러들은 사용자의 환경 설정을 JSON으로 저장하고 다시 읽어 옵니다:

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
`redis::default_connection()`은 기본 연결을 반환하고, `redis::connection`은 이름으로 연결을 반환합니다:

```rust
use laravel::redis::{self, Commands};

let mut reports = redis::connection("reports")?;

reports.hset("report:42", "status", "done").await?;
reports.expire("report:42", 3600).await?;
```

<!-- Every lookup of a name returns a handle to one connection that all requests share, so lookups are cheap. Look connections up where you use them, instead of keeping them in a struct. A lookup doesn't open the connection. Its first command does, so connection errors show up there. -->
이름으로 조회할 때마다 모든 요청이 공유하는 하나의 연결에 대한 핸들을 반환하므로 조회 비용이 낮습니다. 연결을 구조체에 보관하는 대신 사용하는 곳에서 조회하세요. 조회 자체는 연결을 열지 않습니다. 첫 번째 명령이 연결을 열므로 연결 오류는 그때 발생합니다.

<a name="other-commands-and-return-types"></a>
<!-- ### Other commands and return types -->
### Other commands and return types

<!-- To read a value as another type, such as bytes, call the method through `client::AsyncCommands`, which lets you choose the type: -->
값을 바이트 같은 다른 타입으로 읽으려면 타입을 선택할 수 있는 `client::AsyncCommands`을 통해 메서드를 호출하세요:

```rust
use laravel::redis::{self, client::AsyncCommands};

let mut redis = redis::default_connection()?;

let avatar: Option<Vec<u8>> = AsyncCommands::get(&mut redis, "avatar:42").await?;
```

<!-- For a command that has no method, build it with `command`, add its arguments with `arg`, and await it. Give the reply's type, or write `let () =` when you don't need the reply: -->
메서드가 없는 명령은 `command`으로 구성하고, `arg`으로 인수를 추가한 다음 await 하세요. 응답의 타입을 지정하거나, 응답이 필요하지 않으면 `let () =`을 작성하세요:

```rust
let info: String = redis.command("CLIENT").arg("INFO").await?;
```

<a name="pipelines-and-transactions"></a>
<!-- ## Pipelines and transactions -->
## Pipelines and transactions

<!-- Sometimes you need to run hundreds of commands at once. Instead of waiting for a round trip to Redis for each one, the `pipeline` method sends them all together. Redis runs them in order, but other clients' commands may run between them. This pipeline resets the view counts of a thousand posts. Mark a command with `ignore` to leave its result out, and write `let () =` when you need no results: -->
때로는 수백 개의 명령을 한 번에 실행해야 합니다. `pipeline` 메서드는 각 명령마다 Redis와의 왕복 통신을 기다리는 대신 모든 명령을 함께 전송합니다. Redis는 이 명령들을 순서대로 실행하지만, 그 사이에 다른 클라이언트의 명령이 실행될 수 있습니다. 이 파이프라인은 게시물 천 개의 조회수를 초기화합니다. 명령의 결과를 제외하려면 `ignore`을 지정하고, 결과가 전혀 필요하지 않으면 `let () =`를 작성하세요:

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
자신의 명령 사이에 다른 클라이언트의 명령이 실행되어서는 안 되는 경우에는 대신 `transaction`을 사용하세요. 이 메서드는 명령들을 하나의 `MULTI` 및 `EXEC` 트랜잭션으로 전송하고 그 결과를 반환합니다:

```rust
let (user_visits, total_visits): (i64, i64) = redis::default_connection()?
    .transaction(|tx| {
        tx.incr("user_visits", 1).incr("total_visits", 1);
    })
    .await?;
```

<!-- Redis runs a transaction's commands only once it receives the whole transaction, so one command can't use another's result. Use a Lua script for that. -->
Redis는 전체 트랜잭션을 수신한 후에만 트랜잭션의 명령들을 실행하므로, 한 명령에서 다른 명령의 결과를 사용할 수 없습니다. 그런 경우에는 Lua 스크립트를 사용하세요.

<a name="lua-scripts"></a>
<!-- ### Lua scripts -->
### Lua scripts

<!-- A Lua script also runs as one atomic operation, and it can read values while it runs and decide what to do next. Pass the script to `eval`, then add keys with `key` and other values with `arg`. The script reads them as `KEYS` and `ARGV`. This script increments a counter, and increments a second counter once the first passes five: -->
Lua 스크립트도 하나의 원자적 연산으로 실행되며, 실행 중에 값을 읽고 다음에 할 일을 결정할 수 있습니다. 스크립트를 `eval`에 전달한 다음, `key`로 키를 추가하고 `arg`로 다른 값을 추가하세요. 스크립트는 이를 `KEYS` 및 `ARGV`로 읽습니다. 이 스크립트는 카운터를 증가시키고, 첫 번째 카운터가 5를 넘으면 두 번째 카운터도 증가시킵니다:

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
스크립팅에 대한 자세한 내용은 [Redis documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/)을 참조하세요.

<a name="pubsub"></a>
<!-- ## Pub / Sub -->
## Pub / Sub

<!-- Redis can pass messages from one process to many others. A handler may announce that an order shipped, and every process that listens on the `orders` channel receives the announcement. Call `publish` on any connection to send a message. The message may be any type that implements `Serialize`. Strings and numbers go as plain text, and structs as JSON: -->
Redis는 한 프로세스에서 여러 다른 프로세스로 메시지를 전달할 수 있습니다. 핸들러가 주문이 발송되었음을 알리면, `orders` 채널을 수신하는 모든 프로세스가 이 알림을 받습니다. 메시지를 보내려면 아무 연결에서나 `publish`를 호출하세요. 메시지는 `Serialize`를 구현하는 어떤 타입이든 될 수 있습니다. 문자열과 숫자는 일반 텍스트로, 구조체는 JSON으로 전송됩니다:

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
`subscribe`는 자체 연결을 열고 메시지를 스트림으로 반환합니다. 구독자는 중지할 때까지 실행되므로 [console command](console.md)에서 구독하세요:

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
각 `Message`에는 다음 메서드가 있습니다:

<!--
| Method | Returns |
| --- | --- |
| `channel()` | The channel the message was published on |
| `pattern()` | The pattern it matched, for a pattern subscription, or `None` |
| `body()` | The message's bytes, as published |
| `text()` | The message as text |
| `json::<T>()` | The message deserialized from JSON |
-->
| 메서드 | 반환값 |
| --- | --- |
| `channel()` | 메시지가 발행된 채널 |
| `pattern()` | 패턴 구독의 경우 일치한 패턴, 또는 `None` |
| `body()` | 발행된 그대로의 메시지 바이트 |
| `text()` | 메시지를 텍스트로 반환 |
| `json::<T>()` | JSON에서 역직렬화된 메시지 |

<!-- To subscribe to several channels, pass a slice, such as `&["orders", "refunds"]`. To subscribe to every channel that matches a pattern, call `psubscribe("users.*")`. Dropping the stream unsubscribes. -->
여러 채널을 구독하려면 `&["orders", "refunds"]`와 같은 슬라이스를 전달하세요. 패턴과 일치하는 모든 채널을 구독하려면 `psubscribe("users.*")`을 호출하세요. 스트림을 드롭하면 구독이 해제됩니다.

<!-- If a subscription loses its connection, it tries to reconnect for 30 seconds. If it can't, the stream ends, and so does your `while let` loop. Redis doesn't keep messages for subscribers, so a message published while the subscription reconnects is lost. For messages that must arrive, use a [queue](queues.md) instead. -->
구독의 연결이 끊어지면 30초 동안 재연결을 시도합니다. 재연결하지 못하면 스트림이 종료되고 `while let` 루프도 종료됩니다. Redis는 구독자를 위해 메시지를 보관하지 않으므로 구독이 재연결되는 동안 발행된 메시지는 유실됩니다. 반드시 도착해야 하는 메시지에는 대신 [queue](queues.md)를 사용하세요.

<a name="blocking-commands"></a>
<!-- ## Blocking commands -->
## Blocking commands

<!-- Every request shares one connection per name. A blocking command such as `BLPOP` would make every other request's commands wait behind it, and a `WATCH` would apply to other requests' transactions. Run these commands on a dedicated connection instead. This one waits up to 5 seconds for an item on the `uploads` list, and returns the list's name and the item, or `None` when time runs out: -->
모든 요청은 이름별로 하나의 연결을 공유합니다. `BLPOP`와 같은 블로킹 명령은 다른 모든 요청의 명령을 자신의 실행이 끝날 때까지 기다리게 하며, `WATCH`는 다른 요청의 트랜잭션에도 적용됩니다. 이러한 명령은 대신 전용 연결에서 실행하세요. 다음 코드는 `uploads` 리스트에 항목이 들어올 때까지 최대 5초 동안 기다린 후 리스트 이름과 항목을 반환하며, 시간이 초과되면 `None`을 반환합니다:

```rust
use laravel::redis::{self, Commands};

let mut worker = redis::default_connection()?.dedicated().await?;

let upload: Option<[String; 2]> = worker.blpop("uploads", 5.0).await?;
```

<!-- `dedicated` opens a new connection to the same server and database, with no response timeout, and closes it when you drop it. It never reconnects, so if it fails, open another one. -->
`dedicated`는 동일한 서버와 데이터베이스에 응답 타임아웃이 없는 새 연결을 열고, 이를 드롭하면 연결을 닫습니다. 재연결은 전혀 하지 않으므로 연결에 실패하면 다른 연결을 여세요.

<a name="lost-connections"></a>
<!-- ## Lost connections -->
## Lost connections

<!-- When Redis restarts or fails over, the next command opens a new connection, so you don't reconnect yourself. A read such as `GET` that was running when the connection dropped runs once more. A write fails instead, because it may already have run. Handle errors from writes where retrying matters. -->
Redis가 다시 시작되거나 장애 조치가 발생하면 다음 명령이 새 연결을 열므로 직접 재연결할 필요가 없습니다. 연결이 끊어졌을 때 실행 중이던 `GET`와 같은 읽기는 한 번 더 실행됩니다. 쓰기는 이미 실행되었을 수 있으므로 대신 실패합니다. 재시도가 중요한 경우에는 쓰기에서 발생하는 오류를 처리하세요.

<a name="managing-connections-at-runtime"></a>
<a name="adding-connections-at-runtime"></a>
<!-- ## Adding connections at runtime -->
## Adding connections at runtime

<!-- Some connections aren't known until the application runs, such as one whose URL you load from your database. You may add or replace a connection from a `booted` hook in `src/app.rs`: -->
데이터베이스에서 URL을 불러오는 연결처럼 애플리케이션이 실행되어야 알 수 있는 연결도 있습니다. `src/app.rs`의 `booted` 훅에서 연결을 추가하거나 교체할 수 있습니다:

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
핸들러와 명령에서도 `redis::manager().add_connection(..)`를 호출할 수 있습니다. 이후 조회에는 새 설정이 사용되며, 이전에 조회한 핸들은 드롭할 때까지 기존 연결을 유지합니다.
