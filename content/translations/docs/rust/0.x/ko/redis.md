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
[Redis](https://redis.io)는 문자열, 해시, 목록, 집합, 정렬 집합을 지원하는 오픈 소스 인메모리 키-값 저장소입니다. 여러 애플리케이션 서버의 공유 카운터, 순위표, 분산 잠금에 적합합니다. Laravel은 [`redis`](https://docs.rs/redis) 크레이트 위에서 [database connections](database.md)와 비슷하게 구성하는 이름 있는 Redis 연결을 제공합니다.

<!-- Redis support is enabled through the `redis` Cargo feature, which is off by default. Enable it in your `Cargo.toml`: -->
Redis 지원은 기본적으로 꺼져 있는 `redis` Cargo 기능으로 활성화합니다. `Cargo.toml`에서 활성화하세요.

```toml
[dependencies]
laravel-rust = { version = "0.1", features = ["redis"] }
```

<!-- Without the feature, the `laravel::redis` module is not compiled. Enabling it also allows the [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), and [queues](queues.md#redis) to store their data in Redis. -->
이 기능 없이는 `laravel::redis` 모듈이 컴파일되지 않습니다. 활성화하면 [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), [queues](queues.md#redis)도 Redis에 데이터를 저장할 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application's Redis settings live in `config.redis`, which is also fully compatible with Valkey, including managed Laravel Valkey on [Laravel Cloud](https://laravel.com/cloud). It defines two connections: `default`, which most code uses, and `cache`, which the cache store uses. Both read the same environment variables, with defaults preconfigured for a local Redis server: -->
애플리케이션의 Redis 설정은 `config.redis`에 있으며 [Laravel Cloud](https://laravel.com/cloud)의 관리형 Laravel Valkey를 포함한 Valkey와 완전히 호환됩니다. 대부분의 코드에서 사용하는 `default` 연결과 캐시 저장소에서 사용하는 `cache` 연결을 정의합니다. 두 연결은 같은 환경 변수를 읽고 기본값은 로컬 Redis 서버에 맞게 설정되어 있습니다.

| 연결 | URL | 기본 데이터베이스 |
| --- | --- | --- |
| `default` | `REDIS_URL` 또는 `redis://127.0.0.1:6379` | `REDIS_DB` 또는 0 |
| `cache` | `REDIS_URL` 또는 `redis://127.0.0.1:6379` | `REDIS_CACHE_DB` 또는 1 |

<!-- The cache uses its own database, so clearing the cache doesn't erase your application's data. A database in the URL, such as the `2` in `redis://redis.internal:6379/2`, applies to both connections instead, so leave it out unless you want them to share one. -->
캐시는 별도 데이터베이스를 사용하므로 캐시를 비워도 애플리케이션 데이터가 지워지지 않습니다. `redis://redis.internal:6379/2`의 `2`처럼 URL에 데이터베이스를 지정하면 두 연결 모두에 적용되므로 하나를 공유하려는 경우가 아니라면 생략하세요.

<!-- The URL also holds the scheme, the host, and any credentials. `redis://` connects over TCP, `rediss://` over TLS, and `redis+unix:///run/redis.sock` over a Unix socket: -->
URL에는 스킴, 호스트, 인증 정보도 포함됩니다. `redis://`는 TCP, `rediss://`는 TLS, `redis+unix:///run/redis.sock`는 Unix 소켓으로 연결합니다.

```ini
REDIS_URL=rediss://app:secret@redis.internal:6380
```

<!-- Percent-encode the characters that mean something in a URL, such as `@`, `:`, `/`, and `#`, so the password `p@ss` becomes `p%40ss`. -->
`@`, `:`, `/`, `#`처럼 URL에서 의미가 있는 문자는 퍼센트 인코딩하세요. 예를 들어 비밀번호 `p@ss`는 `p%40ss`가 됩니다.

<!-- When you need an additional Redis connection beyond `default` and `cache`, create a `src/config/redis.rs` [configuration file](configuration.md#config-files). Start from `Redis::from_env`, which already includes those two connections, and add yours. This one adds a `reports` connection on database 2: -->
`default`와 `cache` 외에 Redis 연결이 더 필요하다면 `src/config/redis.rs` [configuration file](configuration.md#config-files)을 만드세요. 두 연결이 이미 포함된 `Redis::from_env`로 시작해 연결을 추가합니다. 다음 예제는 데이터베이스 2에 `reports` 연결을 추가합니다.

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
그런 다음 파일을 `src/config/mod.rs`에 추가하세요.

```rust
mod redis;
```

<!-- By default, connections use a 1-second connect timeout and a 5-second response timeout. You can override either on `ConnectionConfig`, such as `.response_timeout(10.seconds())`. -->
연결은 기본적으로 연결 타임아웃 1초와 응답 타임아웃 5초를 사용합니다. `.response_timeout(10.seconds())`처럼 `ConnectionConfig`에서 각각을 변경할 수 있습니다.

> [!WARNING]
> `queues:{default}` 같은 큐 키와 직접 저장한 키에는 애플리케이션 접두사가 없습니다. 프로덕션과 스테이징 환경이 Redis 서버를 공유한다면 `REDIS_DB`와 `REDIS_CACHE_DB`로 각각 별도 데이터베이스를 지정하세요. 그렇지 않으면 한 환경의 큐 워커가 다른 환경의 잡을 실행합니다.

<a name="clusters"></a>
<!-- ### Clusters -->
### Clusters

<!-- If your application uses a [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/), list one or more seed nodes in `src/config/redis.rs` and the client will discover the rest of the topology automatically: -->
애플리케이션이 [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/)를 사용한다면 `src/config/redis.rs`에 시드 노드를 하나 이상 나열하세요. 클라이언트가 나머지 토폴로지를 자동으로 탐색합니다.

```rust
redis.add_connection("sessions", ConnectionConfig::cluster([
    "redis://10.0.0.1:6379",
    "redis://10.0.0.2:6379",
]));
```

<!-- Redis Cluster supports only database `0`. Multi-key commands and transactions require all involved keys to live in the same hash slot, so group related keys with a hash tag such as `{user:42}:name` and `{user:42}:email`. Cluster connections do not support [Pub / Sub](#pubsub) or [blocking commands](#blocking-commands). -->
Redis Cluster는 데이터베이스 `0`만 지원합니다. 여러 키를 사용하는 명령어와 트랜잭션에서는 모든 키가 같은 해시 슬롯에 있어야 하므로 `{user:42}:name`과 `{user:42}:email` 같은 해시 태그로 관련 키를 묶으세요. 클러스터 연결은 [Pub / Sub](#pubsub)이나 [blocking commands](#blocking-commands)를 지원하지 않습니다.

<a name="running-commands"></a>
<!-- ## Running commands -->
## Running commands

<!-- Call everyday Redis commands directly on `laravel::redis` to run them against your default connection. For example, this handler increments a post's view counter and returns the updated count: -->
일반적인 Redis 명령어는 `laravel::redis`에서 직접 호출하여 기본 연결로 실행합니다. 예를 들어 다음 핸들러는 게시물 조회수를 증가시키고 갱신된 값을 반환합니다.

```rust
use laravel::prelude::*;
use laravel::redis;

pub async fn view(Params(id): Params<i64>) -> laravel::Result<Json<isize>> {
    let views = redis::incr(format!("post:{id}:views"), 1).await?;

    Ok(Json(views))
}
```

<!-- Each helper returns a concrete Rust type, such as `Option<String>` for `get`, `Vec<String>` for `lrange`, `isize` for `incr`, `bool` for `exists`, and `HashMap<String, String>` for `hgetall`. Looking up a missing key returns `None` or an empty collection rather than an error: -->
각 헬퍼는 구체적인 Rust 타입을 반환합니다. 예를 들어 `get`은 `Option<String>`, `lrange`는 `Vec<String>`, `incr`는 `isize`, `exists`는 `bool`, `hgetall`은 `HashMap<String, String>`을 반환합니다. 존재하지 않는 키를 조회하면 오류 대신 `None`이나 빈 컬렉션을 반환합니다.

```rust
redis::set("name", "Taylor").await?;

let name = redis::get("name").await?;
let names = redis::lrange("names", 5, 10).await?;
```

<!-- Top-level helpers cover strings and keys (`get`, `set`, `set_ex`, `set_nx`, `del`, `exists`, `expire`, `ttl`, `incr`, `decr`), hashes (`hget`, `hset`, `hdel`, `hgetall`), lists (`lpush`, `rpush`, `lpop`, `rpop`, `lrange`, `llen`), sets (`sadd`, `srem`, `smembers`, `sismember`), and sorted sets (`zadd`, `zrem`, `zrange`, `zscore`). To run any other Redis command on the default connection, import `Commands` and call it on `redis::default_connection()?`: -->
최상위 헬퍼는 문자열과 키(`get`, `set`, `set_ex`, `set_nx`, `del`, `exists`, `expire`, `ttl`, `incr`, `decr`), 해시(`hget`, `hset`, `hdel`, `hgetall`), 목록(`lpush`, `rpush`, `lpop`, `rpop`, `lrange`, `llen`), 집합(`sadd`, `srem`, `smembers`, `sismember`), 정렬 집합(`zadd`, `zrem`, `zrange`, `zscore`)을 지원합니다. 기본 연결에서 그 밖의 Redis 명령어를 실행하려면 `Commands`를 가져와 `redis::default_connection()?`에서 호출하세요.

```rust
use laravel::redis::{self, Commands};

let mut redis = redis::default_connection()?;

let names = redis.mget(&["user:1:name", "user:2:name"]).await?;
let token = redis.get_del("invite:42").await?;
```

<!-- To expire a key automatically, pass a duration such as `5.minutes()` to `set_ex` or `expire`: -->
키를 자동 만료시키려면 `set_ex` 또는 `expire`에 `5.minutes()` 같은 기간을 전달하세요.

```rust
redis::expire("name", 5.minutes()).await?;
```

<!-- Because Redis values are stored as strings, serialize structured Rust types yourself when storing them. For example, these handlers store and retrieve a user's preferences as JSON: -->
Redis 값은 문자열로 저장되므로 구조화된 Rust 타입을 저장할 때는 직접 직렬화하세요. 예를 들어 다음 핸들러는 사용자의 기본 설정을 JSON으로 저장하고 조회합니다.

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
기본 연결에 접근하려면 `redis::default_connection()`을, 다른 설정된 연결에 접근하려면 `redis::connection(name)`을 호출하세요.

```rust
use laravel::redis::{self, Commands};

let mut reports = redis::connection("reports")?;

reports.hset("report:42", "status", "done").await?;
reports.expire("report:42", 3600).await?;
```

<!-- Lookups are cheap and return a lightweight handle to the shared connection, so look connections up wherever you need them rather than storing them on structs. Laravel waits until your first command to connect to Redis, so you won't see connection errors until a command actually runs. -->
연결 조회는 비용이 적고 공유 연결의 경량 핸들을 반환하므로 구조체에 저장하지 않고 필요할 때마다 조회하면 됩니다. Laravel은 첫 명령어까지 Redis 연결을 지연하므로 명령어를 실제로 실행할 때까지 연결 오류가 나타나지 않습니다.

<a name="other-commands-and-return-types"></a>
<!-- ### Other commands and return types -->
### Other commands and return types

<!-- To decode a reply into a different type, such as raw bytes, invoke the command through `client::AsyncCommands`: -->
응답을 원시 바이트 같은 다른 타입으로 디코딩하려면 `client::AsyncCommands`를 통해 명령어를 호출하세요.

```rust
use laravel::redis::{self, client::AsyncCommands};

let mut redis = redis::default_connection()?;

let avatar: Option<Vec<u8>> = AsyncCommands::get(&mut redis, "avatar:42").await?;
```

<!-- For commands without a typed helper method, build the command with `command`, attach arguments with `arg`, and await it. Annotate the expected return type, or bind the reply with `let () =` to ignore it: -->
타입 지정 헬퍼 메서드가 없는 명령어는 `command`로 만들고 `arg`로 인수를 추가한 뒤 await합니다. 예상 반환 타입을 명시하거나 `let () =`로 응답을 바인딩하여 무시하세요.

```rust
let info: String = redis.command("CLIENT").arg("INFO").await?;
```

<a name="pipelines-and-transactions"></a>
<!-- ## Pipelines and transactions -->
## Pipelines and transactions

<!-- When you need to send many commands to Redis at once, use `pipeline` to batch them into a single round trip instead of awaiting each command individually. Redis executes pipelined commands in order, though commands from other clients may interleave between them. For example, this pipeline resets the view counters of a thousand posts (calling `ignore` on each command so its reply is discarded): -->
Redis에 많은 명령어를 한꺼번에 보내야 한다면 각 명령어를 개별적으로 await하는 대신 `pipeline`으로 묶어 한 번의 왕복으로 처리하세요. Redis는 파이프라인 명령어를 순서대로 실행하지만 그 사이에 다른 클라이언트의 명령어가 끼어들 수 있습니다. 예를 들어 다음 파이프라인은 게시물 천 개의 조회수를 초기화합니다. 각 명령어에 `ignore`를 호출해 응답을 버립니다.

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
다른 클라이언트의 명령어가 끼어들지 않도록 원자적으로 실행해야 한다면 `transaction`을 사용하세요. 모든 명령어를 하나의 `MULTI` / `EXEC` 블록으로 보내고 결과를 튜플로 반환합니다.

```rust
let (user_visits, total_visits): (i64, i64) = redis::default_connection()?
    .transaction(|tx| {
        tx.incr("user_visits", 1).incr("total_visits", 1);
    })
    .await?;
```

<!-- Because Redis executes every command in a transaction together after receiving the entire block, one command cannot inspect the result of an earlier command in the same transaction. Use a Lua script when you need conditional logic based on intermediate values. -->
Redis는 전체 블록을 수신한 뒤 트랜잭션의 모든 명령어를 함께 실행하므로 한 명령어에서 같은 트랜잭션의 앞선 명령어 결과를 확인할 수 없습니다. 중간 값을 바탕으로 조건부 로직이 필요하면 Lua 스크립트를 사용하세요.

<a name="lua-scripts"></a>
<!-- ### Lua scripts -->
### Lua scripts

<!-- Lua scripts execute atomically on the Redis server while allowing you to read values and branch on the results. Pass the script to `eval`, attach key names with `key` (exposed as `KEYS` in Lua) and additional arguments with `arg` (exposed as `ARGV`). For example, this script increments one counter and also increments a second counter once the first exceeds five: -->
Lua 스크립트는 Redis 서버에서 원자적으로 실행되며 값을 읽고 결과에 따라 분기할 수 있습니다. `eval`에 스크립트를 전달하고 `key`로 키 이름(Lua에서는 `KEYS`), `arg`로 추가 인수(`ARGV`)를 지정하세요. 예를 들어 다음 스크립트는 카운터 하나를 증가시키고 그 값이 5를 초과하면 두 번째 카운터도 증가시킵니다.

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
Redis 스크립트 작성 방법은 [Redis Lua scripting documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/)을 확인하세요.

<a name="pubsub"></a>
<!-- ## Pub / Sub -->
## Pub / Sub

<!-- Redis Pub / Sub lets one process broadcast messages to any number of listening processes. For example, a handler may publish an event when an order ships so every process subscribed to the `orders` channel receives it. Call `publish` with any `Serialize` value; strings and numbers are sent as plain text, while structs are serialized as JSON: -->
Redis Pub / Sub를 사용하면 한 프로세스가 수신 대기 중인 여러 프로세스에 메시지를 브로드캐스트할 수 있습니다. 예를 들어 주문이 배송되면 핸들러가 이벤트를 발행하여 `orders` 채널을 구독한 모든 프로세스가 수신하도록 할 수 있습니다. `Serialize` 값을 `publish`에 전달하세요. 문자열과 숫자는 일반 텍스트로 전송하며 구조체는 JSON으로 직렬화합니다.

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
`subscribe`를 호출하면 전용 연결을 열고 수신 메시지의 비동기 스트림을 반환합니다. 구독자는 중지할 때까지 계속 수신 대기하므로 [console command](console.md) 안에서 실행하세요.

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
각 `Message`는 다음 메서드를 제공합니다.

| 메서드 | 반환값 |
| --- | --- |
| `channel()` | 메시지가 발행된 채널 |
| `pattern()` | 패턴 구독에서 일치한 패턴 또는 `None` |
| `body()` | 발행된 원시 메시지 바이트 |
| `text()` | UTF-8 텍스트 형태의 메시지 페이로드 |
| `json::<T>()` | JSON에서 역직렬화한 메시지 페이로드 |

<!-- You may pass a slice such as `&["orders", "refunds"]` to subscribe to multiple channels at once, or call `psubscribe("users.*")` to subscribe to every channel matching a glob pattern. Dropping the stream unsubscribes automatically. -->
`&["orders", "refunds"]` 같은 슬라이스를 전달해 여러 채널을 한꺼번에 구독하거나 `psubscribe("users.*")`를 호출해 glob 패턴과 일치하는 모든 채널을 구독할 수 있습니다. 스트림을 드롭하면 자동으로 구독을 해제합니다.

<!-- If a subscription loses its connection, it attempts to reconnect for up to 30 seconds before ending the stream and exiting your `while let` loop. Because Redis does not buffer messages while a subscriber is disconnected, messages published during a reconnect are lost. For guaranteed delivery, use a [queue](queues.md) instead. -->
구독 연결이 끊기면 최대 30초 동안 재연결을 시도한 뒤 스트림을 종료하고 `while let` 루프에서 나옵니다. Redis는 구독자의 연결이 끊긴 동안 메시지를 버퍼링하지 않으므로 재연결 중 발행한 메시지는 유실됩니다. 전달 보장이 필요하면 [queue](queues.md)를 사용하세요.

<a name="blocking-commands"></a>
<!-- ## Blocking commands -->
## Blocking commands

<!-- By default, every request shares a single multiplexed connection per named Redis connection. Running a blocking command such as `BLPOP` on that shared connection would stall other requests waiting on it, and `WATCH` would interfere with other requests' transactions. Run blocking commands on a dedicated connection instead. -->
기본적으로 모든 요청은 이름 있는 Redis 연결별로 하나의 멀티플렉싱 연결을 공유합니다. 이 공유 연결에서 `BLPOP` 같은 블로킹 명령어를 실행하면 기다리는 다른 요청이 멈추고, `WATCH`는 다른 요청의 트랜잭션을 방해합니다. 블로킹 명령어는 전용 연결에서 실행하세요.

<!-- For example, this worker waits up to 5 seconds for an item on the `uploads` list, returning the list name and item or `None` on timeout: -->
예를 들어 다음 워커는 `uploads` 목록에서 항목을 최대 5초 동안 기다리고 목록 이름과 항목을 반환하며, 타임아웃이면 `None`을 반환합니다.

```rust
use laravel::redis::{self, Commands};

let mut worker = redis::default_connection()?.dedicated().await?;

let upload: Option<[String; 2]> = worker.blpop("uploads", 5.0).await?;
```

<!-- `dedicated` opens a standalone connection to the same server and database with no response timeout and closes it when dropped. Dedicated connections do not reconnect automatically, so open a new one if an error occurs. -->
`dedicated`는 같은 서버와 데이터베이스에 응답 타임아웃이 없는 독립 연결을 열고 드롭 시 닫습니다. 전용 연결은 자동으로 재연결하지 않으므로 오류가 발생하면 새 연결을 여세요.

<a name="lost-connections"></a>
<!-- ## Lost connections -->
## Lost connections

<!-- When Redis restarts or fails over, Laravel automatically opens a fresh connection on the next command. Read commands such as `GET` that were in flight when the connection dropped are retried once, while write commands return an error because the server may already have executed them. -->
Redis가 재시작되거나 장애 조치되면 Laravel은 다음 명령어에서 자동으로 새 연결을 엽니다. 연결이 끊겼을 때 실행 중이던 `GET` 같은 읽기 명령어는 한 번 재시도하지만, 쓰기 명령어는 서버가 이미 실행했을 수 있으므로 오류를 반환합니다.

<!-- Some Redis servers and proxies close idle connections. If the server hasn't answered for over five seconds, Laravel sends a `PING` before the next command. If the connection is lost, Laravel opens a new one before sending the command. -->
일부 Redis 서버와 프록시는 유휴 연결을 닫습니다. 서버가 5초 넘게 응답하지 않았다면 Laravel은 다음 명령어 전에 `PING`을 보냅니다. 연결이 끊겼다면 명령어를 보내기 전에 새 연결을 엽니다.

<a name="adding-connections-at-runtime"></a>
<!-- ## Adding connections at runtime -->
## Adding connections at runtime

<!-- When a Redis connection's URL is not known until startup, such as a connection loaded from your database, you may add or replace connections inside a `booted` hook in `src/app.rs`: -->
데이터베이스에서 불러오는 연결처럼 시작할 때까지 Redis 연결 URL을 알 수 없다면 `src/app.rs`의 `booted` 훅 안에서 연결을 추가하거나 교체할 수 있습니다.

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
핸들러나 콘솔 명령어에서 `redis::manager().add_connection(..)`과 `redis::manager().remove_connection(..)`을 직접 호출할 수도 있습니다. 교체되거나 제거된 연결을 이미 사용하는 요청은 정상적으로 완료되며 완료 후 이전 연결이 닫힙니다. 등록된 연결은 제거할 때까지 메모리에 남으므로 테넌트별 서버 같은 동적 연결을 폐기할 때 `remove_connection`을 호출하세요.
