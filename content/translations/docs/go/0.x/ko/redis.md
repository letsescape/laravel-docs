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

<!-- [Redis](https://redis.io) is an open source, in-memory key-value store that supports strings, hashes, lists, sets, and sorted sets, making it a great fit for shared counters, leaderboards, and distributed locks across multiple application servers. Laravel provides named Redis connections, configured similarly to [database connections](database.md), and gives you a [go-redis](https://redis.uptrace.dev) client for each one. -->
[Redis](https://redis.io)는 문자열, 해시, 리스트, 집합, 정렬된 집합을 지원하는 오픈 소스 인메모리 키-값 저장소입니다. 여러 애플리케이션 서버에서 사용하는 공유 카운터, 순위표, 분산 잠금에 적합합니다. Laravel은 [database connections](database.md)와 비슷하게 설정하는 이름 있는 Redis 연결을 제공하고, 각 연결에 [go-redis](https://redis.uptrace.dev) 클라이언트를 제공합니다.

<!-- The client runs every Redis command, pipeline, script, and subscription. The same connections also let the [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), and [queues](queues.md#redis) store their data in Redis. -->
클라이언트는 모든 Redis 명령어, 파이프라인, 스크립트, 구독을 실행합니다. 같은 연결을 사용하여 [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), [queues](queues.md#redis)도 Redis에 데이터를 저장할 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application's Redis settings live in `cfg.Redis.Connections`, which also works with Valkey, including managed Laravel Valkey on [Laravel Cloud](https://laravel.com/cloud). New applications have two connections: `default`, which most code uses, and `cache`, which the cache store uses. Both read the same environment variables, with defaults preconfigured for a local Redis server: -->
애플리케이션의 Redis 설정은 `cfg.Redis.Connections`에 있습니다. 이 설정은 [Laravel Cloud](https://laravel.com/cloud)의 관리형 Laravel Valkey를 비롯한 Valkey에서도 작동합니다. 새 애플리케이션에는 대부분의 코드에서 사용하는 `default`와 캐시 저장소에서 사용하는 `cache`, 두 연결이 있습니다. 두 연결은 같은 환경 변수를 읽으며 로컬 Redis 서버에 맞는 기본값이 미리 설정되어 있습니다.

<!--
| Connection | URL | Default database |
| --- | --- | --- |
| `default` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_DB`, or 0 |
| `cache` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_CACHE_DB`, or 1 |
-->
| 연결 | URL | 기본 데이터베이스 |
| --- | --- | --- |
| `default` | `REDIS_URL` 또는 `redis://127.0.0.1:6379` | `REDIS_DB` 또는 0 |
| `cache` | `REDIS_URL` 또는 `redis://127.0.0.1:6379` | `REDIS_CACHE_DB` 또는 1 |

<!-- The cache uses its own database, so clearing the cache doesn't erase your application's data. A database in the URL, such as the `2` in `redis://redis.internal:6379/2`, applies to both connections instead, so leave it out unless you want them to share one. -->
캐시는 별도 데이터베이스를 사용하므로 캐시를 비워도 애플리케이션 데이터가 지워지지 않습니다. `redis://redis.internal:6379/2`의 `2`처럼 URL에 데이터베이스를 지정하면 두 연결 모두에 적용되므로 하나를 공유하려는 경우가 아니라면 생략하세요.

<!-- The URL also holds the scheme, the host, and any credentials. `redis://` connects over TCP, `rediss://` over TLS, and `unix:///run/redis.sock` over a Unix socket: -->
URL에는 스킴, 호스트, 인증 정보도 포함됩니다. `redis://`는 TCP로, `rediss://`는 TLS로, `unix:///run/redis.sock`은 Unix 소켓으로 연결합니다.

```ini
REDIS_URL=rediss://app:secret@redis.internal:6380
```

<!-- Percent-encode the characters that mean something in a URL, such as `@`, `:`, `/`, and `#`, so the password `p@ss` becomes `p%40ss`. -->
`@`, `:`, `/`, `#`처럼 URL에서 의미가 있는 문자는 퍼센트 인코딩하세요. 예를 들어 비밀번호 `p@ss`는 `p%40ss`가 됩니다.

<!-- When you need an additional Redis connection beyond `default` and `cache`, add it to `cfg.Redis.Connections` in your options' [`Configure` function](configuration.md#changing-laravels-configuration) in `bootstrap/app.go`. This one adds a `reports` connection on database 2: -->
`default`와 `cache` 외에 Redis 연결이 필요하면 `bootstrap/app.go`의 옵션에 있는 [`Configure` function](configuration.md#changing-laravels-configuration)에서 `cfg.Redis.Connections`에 추가하세요. 다음 예제는 데이터베이스 2를 사용하는 `reports` 연결을 추가합니다.

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Redis.Connections["reports"] = config.RedisConnection{
		URL: env.String("REDIS_REPORTS_URL", "redis://reports.internal:6379"),
		DB:  2,
	}
}
```

<!-- By default, connections use a 5-second connect timeout and a 5-second response timeout. You can override either in the URL's query, such as `?read_timeout=10s`, which also accepts the client's other options, such as `pool_size=20`. -->
연결은 기본적으로 연결 타임아웃 5초와 응답 타임아웃 5초를 사용합니다. `?read_timeout=10s`처럼 URL 쿼리에서 각각 재정의할 수 있습니다. 쿼리에는 `pool_size=20` 같은 클라이언트의 다른 옵션도 지정할 수 있습니다.

<!--
> [!WARNING]
> Queue keys, such as `queues:{default}`, and the keys you store yourself have no application prefix. If your production and staging environments share a Redis server, give each its own databases with `REDIS_DB` and `REDIS_CACHE_DB`. Otherwise one environment's queue workers run the other's jobs.
-->
> [!WARNING]
> `queues:{default}` 같은 큐 키와 직접 저장하는 키에는 애플리케이션 접두사가 없습니다. 프로덕션 환경과 스테이징 환경이 Redis 서버를 공유한다면 `REDIS_DB`와 `REDIS_CACHE_DB`를 사용해 각 환경에 별도의 데이터베이스를 지정하세요. 그렇지 않으면 한 환경의 큐 워커가 다른 환경의 작업을 실행합니다.

<a name="clusters"></a>
<!-- ### Clusters -->
### Clusters

<!-- If your application uses a [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/), list one or more seed nodes in the connection's `Cluster` field, in place of its `URL`, and the client will discover the rest of the topology automatically: -->
애플리케이션에서 [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/)를 사용한다면 연결의 `URL` 대신 `Cluster` 필드에 시드 노드를 하나 이상 나열하세요. 클라이언트가 나머지 토폴로지를 자동으로 탐색합니다.

```go
cfg.Redis.Connections["sessions"] = config.RedisConnection{
	Cluster: []string{"redis://10.0.0.1:6379", "redis://10.0.0.2:6379"},
}
```

<!-- The first node's credentials and query apply to every node. Redis Cluster supports only database 0, so a cluster connection that sets `DB` fails. Multi-key commands and transactions require all involved keys to live in the same hash slot, so group related keys with a hash tag such as `{user:42}:name` and `{user:42}:email`. -->
첫 번째 노드의 인증 정보와 쿼리는 모든 노드에 적용됩니다. Redis Cluster는 데이터베이스 0만 지원하므로 `DB`를 설정한 클러스터 연결은 실패합니다. 여러 키를 사용하는 명령어와 트랜잭션에서는 관련된 모든 키가 같은 해시 슬롯에 있어야 하므로, `{user:42}:name`과 `{user:42}:email`처럼 해시 태그로 관련 키를 묶으세요.

<a name="running-commands"></a>
<!-- ## Running commands -->
## Running commands

<!-- Call `redis.From` with a context to get your default connection's client, which has a method for every Redis command. In a handler, pass the request as the context. Each method takes the context too, and returns a command whose `Result` method waits for the reply. For example, this handler increments a post's view counter and returns the updated count: -->
컨텍스트를 전달하여 `redis.From`를 호출하면 기본 연결의 클라이언트를 가져올 수 있습니다. 이 클라이언트에는 모든 Redis 명령에 해당하는 메서드가 있습니다. 핸들러에서는 요청을 컨텍스트로 전달하세요. 각 메서드도 컨텍스트를 인수로 받고 명령을 반환하며, 이 명령의 `Result` 메서드는 응답을 기다립니다. 예를 들어, 다음 핸들러는 게시물의 조회 수를 증가시키고 갱신된 조회 수를 반환합니다:

```go
package posts

import (
	"fmt"

	"go.laravel.com/redis"
	"go.laravel.com/web"
)

func View(r *web.Request) *web.Response {
	id, err := r.PathInt("post")
	if err != nil {
		return web.Fail(err)
	}

	views, err := redis.From(r).Incr(r, fmt.Sprintf("post:%d:views", id)).Result()
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(views)
}
```

<!-- Outside a request, such as in a [console command](console.md) or a [job](queues.md), pass the `ctx` that your `Run` or `Handle` method receives instead. -->
[console command](console.md) 또는 [job](queues.md) 같은 요청 외부에서는 대신 `Run` 또는 `Handle` 메서드가 받는 `ctx`를 전달하세요.

<!-- Each command's reply has a Go type, such as `string` for `Get`, `[]string` for `LRange`, `int64` for `Incr`, and `map[string]string` for `HGetAll`. Looking up a missing list or hash returns an empty collection, but `Get` on a missing key returns the error `redis.Nil`, so check for it when a missing key is expected: -->
각 명령의 응답에는 Go 타입이 있습니다. 예를 들어 `Get`은 `string`, `LRange`은 `[]string`, `Incr`은 `int64`, `HGetAll`은 `map[string]string` 타입입니다. 존재하지 않는 리스트나 해시를 조회하면 빈 컬렉션이 반환되지만, 존재하지 않는 키에 `Get`을 사용하면 `redis.Nil` 오류가 반환되므로 키가 없을 수 있는 경우 이 오류를 확인하세요:

```go
name, err := redis.From(r).Get(r, "user:42:name").Result()
if errors.Is(err, redis.Nil) {
	name = "Guest"
} else if err != nil {
	return web.Fail(err)
}
```

<!-- To expire a key automatically, pass a lifetime to `Set`, as in `Set(r, "report:42", data, 10*time.Minute)`, or call `Expire`. Pass `0` to `Set` to keep the key until you delete it. -->
키가 자동으로 만료되도록 하려면 `Set(r, "report:42", data, 10*time.Minute)`처럼 `Set`에 유효 기간을 전달하거나 `Expire`를 호출하세요. 키를 삭제할 때까지 유지하려면 `Set`에 `0`을 전달하세요.

<!-- Because Redis values are stored as strings, encode structured values yourself when storing them. For example, these handlers store and retrieve a user's preferences as JSON: -->
Redis 값은 문자열로 저장되므로 구조화된 값은 저장할 때 직접 인코딩하세요. 예를 들어 다음 핸들러는 사용자 설정을 JSON으로 저장하고 조회합니다.

```go
package preferences

import (
	"encoding/json/v2"
	"errors"
	"fmt"

	"go.laravel.com/redis"
	"go.laravel.com/web"
)

type Preferences struct {
	Theme string `json:"theme"`
}

func Update(r *web.Request) *web.Response {
	id, err := r.PathInt("user")
	if err != nil {
		return web.Fail(err)
	}

	preferences, err := r.Bind[Preferences]()
	if err != nil {
		return web.Fail(err)
	}

	data, err := json.Marshal(preferences)
	if err != nil {
		return web.Fail(err)
	}

	key := fmt.Sprintf("user:%d:preferences", id)
	if err := redis.From(r).Set(r, key, data, 0).Err(); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

func Show(r *web.Request) *web.Response {
	id, err := r.PathInt("user")
	if err != nil {
		return web.Fail(err)
	}

	data, err := redis.From(r).Get(r, fmt.Sprintf("user:%d:preferences", id)).Bytes()
	if errors.Is(err, redis.Nil) {
		return web.JSON(Preferences{Theme: "light"})
	} else if err != nil {
		return web.Fail(err)
	}

	var preferences Preferences
	if err := json.Unmarshal(data, &preferences); err != nil {
		return web.Fail(err)
	}

	return web.JSON(preferences)
}
```

<!-- If you'd rather not encode values yourself, keep them in the [cache](cache.md), which encodes them for you. -->
값을 직접 인코딩하고 싶지 않다면 대신 인코딩해 주는 [cache](cache.md)에 저장하세요.

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Call `redis.From` to access the default connection, or `redis.Connection` with a name to access another configured connection: -->
기본 연결에 접근하려면 `redis.From`를 호출하고, 설정된 다른 연결에 접근하려면 이름을 전달하여 `redis.Connection`를 호출하세요:

```go
reports := redis.Connection(r, "reports")

if err := reports.HSet(r, "report:42", "status", "done").Err(); err != nil {
	return web.Fail(err)
}
if err := reports.Expire(r, "report:42", time.Hour).Err(); err != nil {
	return web.Fail(err)
}
```

<!-- Every call with the same name returns the same client, which keeps a pool of connections that all requests share, so look clients up wherever you need them rather than storing them on structs, and don't close them. `redis.Connection` panics for a name that `cfg.Redis.Connections` doesn't have. Laravel waits until your first command to connect to Redis, so you won't see connection errors until a command actually runs. -->
같은 이름으로 호출할 때마다 같은 클라이언트가 반환됩니다. 클라이언트는 모든 요청이 공유하는 연결 풀을 유지하므로 구조체에 저장하지 말고 필요한 곳에서 조회하며, 닫지 마세요. `cfg.Redis.Connections`에 없는 이름을 지정하면 `redis.Connection`에서 패닉이 발생합니다. Laravel은 첫 명령어가 실행될 때까지 Redis 연결을 미루므로 실제로 명령어를 실행하기 전에는 연결 오류가 나타나지 않습니다.

<a name="other-commands-and-return-types"></a>
<!-- ### Other commands and return types -->
### Other commands and return types

<!-- To decode a reply into a different type, such as raw bytes or a number, call a method such as `Bytes`, `Int`, or `Bool` in place of `Result`: -->
응답을 원시 바이트나 숫자 같은 다른 타입으로 디코딩하려면 `Result` 대신 `Bytes`, `Int` 또는 `Bool` 같은 메서드를 호출하세요:

```go
avatar, err := redis.From(r).Get(r, "avatar:42").Bytes()
```

<!-- For commands without a method on the client, pass the command and its arguments to `Do`, then read the reply with `Text`, `Int64`, `Slice`, or another of its methods: -->
클라이언트에 메서드가 없는 명령은 명령과 인수를 `Do`에 전달한 다음, `Text`, `Int64`, `Slice` 또는 다른 메서드로 응답을 읽으세요:

```go
info, err := redis.From(r).Do(r, "CLIENT", "INFO").Text()
```

<a name="pipelines-and-transactions"></a>
<!-- ## Pipelines and transactions -->
## Pipelines and transactions

<!-- When you need to send many commands to Redis at once, use `Pipelined` to batch them into a single round trip instead of waiting for each command individually. Redis executes pipelined commands in order, though commands from other clients may interleave between them. -->
여러 명령어를 Redis에 한꺼번에 보내려면 각 명령어를 개별적으로 기다리지 말고 `Pipelined`를 사용하여 한 번의 왕복으로 묶으세요. Redis는 파이프라인 명령어를 순서대로 실행하지만 그 사이에 다른 클라이언트의 명령어가 끼어들 수 있습니다.

<!-- The pipeline's function receives a `redis.Pipeliner`, re-exported from Laravel's `redis` package so you don't need an extra import. For example, this console command's `Run` method resets the view counters of a thousand posts: -->
파이프라인의 함수는 `redis.Pipeliner`를 받습니다. 이는 Laravel의 `redis` 패키지에서 다시 내보내므로 추가로 임포트할 필요가 없습니다. 예를 들어, 이 콘솔 명령의 `Run` 메서드는 게시물 천 개의 조회수 카운터를 초기화합니다:

```go
func (*ResetViews) Run(ctx context.Context, c *console.Console) error {
	_, err := redis.From(ctx).Pipelined(ctx, func(pipe redis.Pipeliner) error {
		for id := 1; id <= 1000; id++ {
			pipe.Set(ctx, fmt.Sprintf("post:%d:views", id), 0, 0)
		}

		return nil
	})

	return err
}
```

<!-- When your commands must execute atomically without other clients interleaving between them, use `TxPipelined` instead. It sends all commands in a single `MULTI` / `EXEC` block, and each command holds its reply once `TxPipelined` returns: -->
다른 클라이언트의 명령이 중간에 끼어들지 않고 명령들이 원자적으로 실행되어야 한다면, 대신 `TxPipelined`를 사용하세요. 모든 명령을 하나의 `MULTI` / `EXEC` 블록으로 전송하며, `TxPipelined`가 반환되면 각 명령에 응답이 저장됩니다:

```go
var userVisits, totalVisits *redis.IntCmd

_, err := redis.From(r).TxPipelined(r, func(tx redis.Pipeliner) error {
	userVisits = tx.Incr(r, "user_visits")
	totalVisits = tx.Incr(r, "total_visits")

	return nil
})
if err != nil {
	return web.Fail(err)
}

return web.JSON(map[string]int64{"user": userVisits.Val(), "total": totalVisits.Val()})
```

<!-- Because Redis executes every command in a transaction together after receiving the entire block, one command cannot inspect the result of an earlier command in the same transaction. Use a Lua script when you need conditional logic based on intermediate values. -->
Redis는 전체 블록을 받은 후 트랜잭션의 모든 명령을 함께 실행하므로, 한 명령이 같은 트랜잭션에서 앞서 실행된 명령의 결과를 확인할 수는 없습니다. 중간 값을 기반으로 하는 조건부 로직이 필요하면 Lua 스크립트를 사용하세요.

<a name="lua-scripts"></a>
<!-- ### Lua scripts -->
### Lua scripts

<!-- Lua scripts execute atomically on the Redis server while allowing you to read values and branch on the results. Define the script once with `redis.NewScript`, then call its `Run` method with the client, the key names (exposed as `KEYS` in Lua), and any additional arguments (exposed as `ARGV`). For example, this script increments one counter and also increments a second counter once the first exceeds five: -->
Lua 스크립트는 Redis 서버에서 원자적으로 실행되며, 값을 읽고 그 결과에 따라 분기할 수 있습니다. `redis.NewScript`로 스크립트를 한 번 정의한 다음, 클라이언트, 키 이름(Lua에서 `KEYS`로 제공됨), 추가 인수(`ARGV`로 제공됨)를 전달하여 `Run` 메서드를 호출하세요. 예를 들어, 이 스크립트는 첫 번째 카운터를 증가시키고, 첫 번째 카운터가 5를 초과하면 두 번째 카운터도 증가시킵니다:

```go
var countVisit = redis.NewScript(`
local counter = redis.call("incr", KEYS[1])

if counter > 5 then
	redis.call("incr", KEYS[2])
end

return counter
`)

counter, err := countVisit.Run(r, redis.From(r), []string{"first-counter", "second-counter"}).Int64()
```

<!-- To learn more about writing Redis scripts, check out the [Redis Lua scripting documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/). -->
Redis 스크립트 작성에 대해 자세히 알아보려면 [Redis Lua scripting documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/)를 참고하세요.

<a name="pubsub"></a>
<!-- ## Pub / Sub -->
## Pub / Sub

<!-- Redis Pub / Sub lets one process broadcast messages to any number of listening processes. For example, a handler may publish an event when an order ships so every process subscribed to the `orders` channel receives it. `Publish` sends a string or bytes, so encode a struct as JSON first: -->
Redis Pub / Sub를 사용하면 한 프로세스가 수에 제한 없이 수신 대기 중인 프로세스들에 메시지를 브로드캐스트할 수 있습니다. 예를 들어, 핸들러가 주문이 배송될 때 이벤트를 발행하면 `orders` 채널을 구독하는 모든 프로세스가 이를 수신합니다. `Publish`는 문자열이나 바이트를 전송하므로 먼저 구조체를 JSON으로 인코딩하세요:

```go
type OrderShipped struct {
	ID int64 `json:"id"`
}

message, err := json.Marshal(OrderShipped{ID: 42})
if err != nil {
	return web.Fail(err)
}

if err := redis.From(r).Publish(r, "orders", message).Err(); err != nil {
	return web.Fail(err)
}
```

<!-- Calling `Subscribe` opens a dedicated connection and delivers incoming messages on a Go channel. Because a subscriber listens until stopped, run it inside a [console command](console.md), whose context ends when you press Ctrl+C: -->
`Subscribe`를 호출하면 전용 연결이 열리고 수신 메시지가 Go 채널로 전달됩니다. 구독자는 중지될 때까지 수신 대기하므로, Ctrl+C를 누르면 컨텍스트가 종료되는 [console command](console.md) 안에서 실행하세요:

```go
func (*WatchOrders) Run(ctx context.Context, c *console.Console) error {
	subscription := redis.From(ctx).Subscribe(ctx, "orders")
	defer subscription.Close()

	messages := subscription.Channel()
	for {
		select {
		case <-ctx.Done():
			return nil
		case message := <-messages:
			var order OrderShipped
			if err := json.Unmarshal([]byte(message.Payload), &order); err != nil {
				return err
			}

			// Handle the shipped order...
		}
	}
}
```

<!-- Each message has these fields: -->
각 메시지에는 다음 필드가 있습니다:

<!--
| Field | Holds |
| --- | --- |
| `Channel` | The channel the message was published on |
| `Pattern` | The pattern it matched for a pattern subscription, or an empty string |
| `Payload` | The message as published, as a string |
-->
| 필드 | 내용 |
| --- | --- |
| `Channel` | 메시지가 발행된 채널 |
| `Pattern` | 패턴 구독에서 일치한 패턴 또는 빈 문자열 |
| `Payload` | 발행된 메시지 원문(문자열) |

<!-- You may pass several names to subscribe to multiple channels at once, as in `Subscribe(ctx, "orders", "refunds")`, or call `PSubscribe(ctx, "users.*")` to subscribe to every channel matching a glob pattern. Closing the subscription unsubscribes and closes its connection. -->
`Subscribe(ctx, "orders", "refunds")`처럼 이름을 여러 개 전달하여 여러 채널을 동시에 구독하거나, `PSubscribe(ctx, "users.*")`를 호출하여 glob 패턴과 일치하는 모든 채널을 구독할 수 있습니다. 구독을 닫으면 구독을 해제하고 연결도 닫습니다.

<!-- If a subscription loses its connection, the client reconnects for you. Because Redis does not buffer messages while a subscriber is disconnected, messages published during a reconnect are lost. For guaranteed delivery, use a [queue](queues.md) instead. -->
구독의 연결이 끊어지면 클라이언트가 다시 연결합니다. Redis는 구독자의 연결이 끊어진 동안 메시지를 버퍼링하지 않으므로 재연결 중에 발행된 메시지는 유실됩니다. 전달을 보장하려면 [queue](queues.md)를 사용하세요.

<a name="blocking-commands"></a>
<!-- ## Blocking commands -->
## Blocking commands

<!-- A blocking command such as `BLPOP` waits until a value arrives. The command holds one of the client's pooled connections while it waits, so other requests keep running their commands on the pool's other connections, and you don't need to open a connection of your own. -->
`BLPOP` 같은 블로킹 명령어는 값이 도착할 때까지 기다립니다. 기다리는 동안 클라이언트의 풀 연결 하나를 점유하므로, 다른 요청은 풀의 다른 연결에서 계속 명령어를 실행할 수 있으며 별도의 연결을 직접 열 필요가 없습니다.

<!-- For example, this worker waits up to 5 seconds for an item on the `uploads` list, returning the list name and the item, or `redis.Nil` on timeout: -->
예를 들어, 이 워커는 `uploads` 리스트에 항목이 들어올 때까지 최대 5초 동안 기다린 후 리스트 이름과 항목을 반환하며, 시간이 초과되면 `redis.Nil`을 반환합니다:

```go
upload, err := redis.From(ctx).BLPop(ctx, 5*time.Second, "uploads").Result()
```

<!-- A blocking command waits for as long as you ask, even past the client's response timeout, and stops waiting when its context ends. -->
블로킹 명령은 클라이언트의 응답 제한 시간을 넘기더라도 요청한 시간만큼 기다리며, 컨텍스트가 종료되면 대기를 중단합니다.

<a name="lost-connections"></a>
<!-- ## Lost connections -->
## Lost connections

<!-- When Redis restarts or fails over, the client automatically opens fresh connections for the commands that follow. A command whose connection fails is retried up to three times, including writes, so a write that reached Redis before the connection dropped may run twice. Where a double count would matter, prefer writes that are safe to repeat, such as `SET` over `INCR`. -->
Redis가 재시작되거나 장애 조치되면 클라이언트는 이후 명령어에 사용할 새 연결을 자동으로 엽니다. 연결에 실패한 명령어는 쓰기 명령어를 포함하여 최대 세 번 재시도합니다. 따라서 연결이 끊어지기 전에 Redis에 도달한 쓰기는 두 번 실행될 수 있습니다. 중복 집계가 문제가 되는 경우 `INCR`보다 `SET`처럼 반복해도 안전한 쓰기를 사용하세요.

<a name="adding-connections-at-runtime"></a>
<!-- ## Adding connections at runtime -->
## Adding connections at runtime

<!-- When a Redis connection's URL is not known until your application runs, such as a team's own server loaded from your database, you may add or replace connections with `Add` on `redis.Manager`. You can call it from handlers, console commands, or jobs: -->
데이터베이스에서 불러오는 팀 자체 서버처럼 애플리케이션이 실행되어야 Redis 연결의 URL을 알 수 있는 경우, `redis.Manager`의 `Add`을 사용해 연결을 추가하거나 교체할 수 있습니다. 핸들러, 콘솔 명령 또는 작업에서 호출할 수 있습니다:

```go
redis.Manager(ctx).Add("team:"+team.Slug, config.RedisConnection{URL: team.RedisURL})

keys, err := redis.Connection(ctx, "team:"+team.Slug).DBSize(ctx).Result()
```

<!-- Later calls to `redis.Connection` use the new settings. A client you received earlier keeps talking to the old server until your application closes, and so do the cache and session stores. Adding a connection with the settings it already has keeps the existing client, so you may add a team's connection on every request that needs it without opening a new pool each time. Give each server its own connection name, because reusing one name for different servers opens a new pool whenever the settings change. -->
이후 `redis.Connection` 호출에는 새 설정이 사용됩니다. 이전에 받은 클라이언트는 애플리케이션이 종료될 때까지 기존 서버와 계속 통신하며, 캐시 및 세션 저장소도 마찬가지입니다. 이미 적용된 설정으로 연결을 추가하면 기존 클라이언트가 유지되므로, 팀의 연결이 필요한 요청마다 해당 연결을 추가해도 매번 새 풀을 열지 않습니다. 서로 다른 서버에 같은 이름을 재사용하면 설정이 바뀔 때마다 새 풀이 열리므로, 각 서버에 고유한 연결 이름을 지정하세요.

<!-- Because added connections stay in memory until removed, be sure to call `Remove` when retiring dynamic connections, such as after you delete a team. `Remove` closes the connection's client, and any command still running on it fails: -->
추가된 연결은 제거할 때까지 메모리에 남아 있으므로, 팀을 삭제한 후와 같이 동적 연결을 더 이상 사용하지 않을 때는 반드시 `Remove`을 호출하세요. `Remove`은 해당 연결의 클라이언트를 닫으며, 이 클라이언트에서 아직 실행 중인 명령은 모두 실패합니다:

```go
if err := redis.Manager(ctx).Remove("team:" + team.Slug); err != nil {
	return err
}
```
