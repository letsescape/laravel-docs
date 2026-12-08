<!-- # Redis -->
# Redis

<!--
- [Introduction](#introduction)
- [Configuration](#connections)
    - [Clusters](#clusters)
- [Running commands](#running-commands)
    - [Commands and jobs](#commands-and-jobs)
- [Pipelines and transactions](#pipelines-and-transactions)
    - [Lua scripts](#lua-scripts)
- [Pub / Sub](#pubsub)
- [Blocking commands](#blocking-commands)
- [Lost connections](#lost-connections)
- [Adding connections at runtime](#adding-connections-at-runtime)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Configuration](#connections)
    - [Clusters](#clusters)
- [Running commands](#running-commands)
    - [Commands and jobs](#commands-and-jobs)
- [Pipelines and transactions](#pipelines-and-transactions)
    - [Lua scripts](#lua-scripts)
- [Pub / Sub](#pubsub)
- [Blocking commands](#blocking-commands)
- [Lost connections](#lost-connections)
- [Adding connections at runtime](#adding-connections-at-runtime)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Once your application runs on more than one server, a value that every request reads and writes, such as a post's view count, has to live somewhere every server can reach. [Redis](https://redis.io) is an open source, in-memory key-value store. Its keys hold strings, hashes, lists, sets, and sorted sets, so Redis is a good fit for shared counters, leaderboards, and locks. -->
애플리케이션이 둘 이상의 서버에서 실행되면 게시물의 조회 수처럼 모든 요청에서 읽고 쓰는 값은 모든 서버가 접근할 수 있는 곳에 저장되어야 합니다. [Redis](https://redis.io)는 오픈 소스 인메모리 키-값 저장소입니다. 키에는 문자열, 해시, 리스트, 집합, 정렬된 집합을 저장할 수 있으므로 Redis는 공유 카운터, 순위표, 잠금에 적합합니다.

<!-- Laravel gives you a [go-redis](https://redis.uptrace.dev) client for each Redis connection you configure. For example, a handler may ask for the `default` connection's client and call `Incr` on it to count a view. The client runs every Redis command, pipeline, script, and subscription. The same connections also let the [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), and [queues](queues.md#redis) keep their data in Redis. -->
Laravel은 구성한 각 Redis 연결에 대해 [go-redis](https://redis.uptrace.dev) 클라이언트를 제공합니다. 예를 들어 핸들러는 `default` 연결의 클라이언트를 요청하고 해당 클라이언트에서 `Incr`를 호출하여 조회 수를 셀 수 있습니다. 클라이언트는 모든 Redis 명령, 파이프라인, 스크립트, 구독을 실행합니다. 같은 연결을 통해 [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), [queues](queues.md#redis)도 데이터를 Redis에 저장할 수 있습니다.

<a name="connections"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application's Redis connections live in `cfg.Redis.Connections`, and work with Valkey too, including Laravel Valkey on [Laravel Cloud](https://laravel.com/cloud). New applications have two connections: `default`, which most of your code uses, and `cache`, which the cache store uses. Both connections read `REDIS_URL`, so the defaults suit a local Redis server. Laravel waits for a connection's first command before it connects, so an application that doesn't use Redis never connects: -->
애플리케이션의 Redis 연결은 `cfg.Redis.Connections`에 정의되며, [Laravel Cloud](https://laravel.com/cloud)의 Laravel Valkey를 비롯한 Valkey에서도 작동합니다. 새 애플리케이션에는 두 개의 연결이 있습니다. 대부분의 코드에서 사용하는 `default`와 캐시 저장소에서 사용하는 `cache`입니다. 두 연결 모두 `REDIS_URL`를 읽으므로 기본값은 로컬 Redis 서버에 적합합니다. Laravel은 연결의 첫 번째 명령이 실행될 때까지 연결을 미루므로 Redis를 사용하지 않는 애플리케이션은 연결하지 않습니다:

<!--
| Connection | Server | Database, when the URL doesn't name one |
| --- | --- | --- |
| `default` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_DB`, or 0 |
| `cache` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_CACHE_DB`, or 1 |
-->
| 연결 | 서버 | URL에 데이터베이스가 지정되지 않은 경우의 데이터베이스 |
| --- | --- | --- |
| `default` | `REDIS_URL` 또는 `redis://127.0.0.1:6379` | `REDIS_DB` 또는 0 |
| `cache` | `REDIS_URL` 또는 `redis://127.0.0.1:6379` | `REDIS_CACHE_DB` 또는 1 |

<!-- The cache uses its own database, so clearing the cache doesn't erase your application's data. A database in the URL, such as the `2` in `redis://redis.internal:6379/2`, applies to both connections instead, so leave the database out of the URL unless you want both connections to share one database. -->
캐시는 자체 데이터베이스를 사용하므로 캐시를 지워도 애플리케이션의 데이터는 지워지지 않습니다. `redis://redis.internal:6379/2`의 `2`처럼 URL에 지정된 데이터베이스는 두 연결 모두에 적용되므로, 두 연결이 하나의 데이터베이스를 공유하게 하려는 경우가 아니라면 URL에서 데이터베이스를 생략하세요.

<!-- The URL also holds the scheme, the host, and any credentials. `redis://` connects over TCP, `rediss://` connects over TLS, and `unix:///run/redis.sock` connects over a Unix socket. Percent-encode characters such as `@` and `:` in a password, so `p@ss` becomes `p%40ss`: -->
URL에는 스킴, 호스트, 자격 증명도 포함됩니다. `redis://`는 TCP로, `rediss://`는 TLS로, `unix:///run/redis.sock`는 Unix 소켓으로 연결합니다. 비밀번호에 포함된 `@` 및 `:` 같은 문자는 퍼센트 인코딩하세요. 예를 들어 `p@ss`는 `p%40ss`가 됩니다:

```ini
REDIS_URL=rediss://app:p%40ss@redis.internal:6380
```

<!-- The URL's query may set the client's other options, such as `?read_timeout=10s&pool_size=20`. By default, a command waits up to 5 seconds for its reply, which suits most applications. -->
URL의 쿼리로 `?read_timeout=10s&pool_size=20` 같은 클라이언트의 다른 옵션을 설정할 수 있습니다. 기본적으로 명령은 응답을 최대 5초 동안 기다리며, 이는 대부분의 애플리케이션에 적합합니다.

<!-- When you need a connection beyond `default` and `cache`, such as a separate server for reports, add it to `cfg.Redis.Connections` in your options' [`configure` function](configuration.md#changing-laravels-configuration), as you'd add a [second database](database.md#using-more-than-one-database). For example, this function adds a `reports` connection on database 2 of another server: -->
보고서용 별도 서버처럼 `default` 및 `cache` 이외의 연결이 필요하면, [second database](database.md#using-more-than-one-database)를 추가할 때처럼 옵션의 [`configure` function](configuration.md#changing-laravels-configuration)에서 `cfg.Redis.Connections`에 연결을 추가하세요. 예를 들어 다음 함수는 다른 서버의 데이터베이스 2에 `reports` 연결을 추가합니다:

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Redis.Connections["reports"] = config.RedisConnection{
		URL: env.String("REDIS_REPORTS_URL", "redis://reports.internal:6379"),
		DB:  2,
	}
}
```

<!--
> [!WARNING]
> Queue keys, such as `queues:{default}`, and the keys you store yourself have no application prefix. If your production and staging environments share a Redis server, give each environment its own databases with `REDIS_DB` and `REDIS_CACHE_DB`. Otherwise one environment's queue workers run the other environment's jobs.
-->
> [!WARNING]
> `queues:{default}` 같은 큐 키와 직접 저장하는 키에는 애플리케이션 접두사가 없습니다. 프로덕션 환경과 스테이징 환경이 Redis 서버를 공유한다면 `REDIS_DB` 및 `REDIS_CACHE_DB`를 사용해 각 환경에 별도의 데이터베이스를 지정하세요. 그렇지 않으면 한 환경의 큐 워커가 다른 환경의 작업을 실행합니다.

<a name="clusters"></a>
<!-- ### Clusters -->
### Clusters

<!-- When one Redis server can't hold all your data, you may spread the data across a [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/). List some of the cluster's nodes in the connection's `Cluster` field, in place of its `URL`, and the client discovers the other nodes. For example, this function keeps the cache in a cluster: -->
Redis 서버 하나에 모든 데이터를 담을 수 없다면 [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/)에 데이터를 분산할 수 있습니다. 연결의 `URL` 대신 `Cluster` 필드에 클러스터 노드 몇 개를 나열하면 클라이언트가 나머지 노드를 검색합니다. 예를 들어 다음 함수는 캐시를 클러스터에 저장합니다:

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Redis.Connections["cache"] = config.RedisConnection{
		Cluster: []string{"redis://10.0.0.1:6379", "redis://10.0.0.2:6379"},
	}
}
```

<!-- The first node's credentials and query apply to every node. A cluster has only database 0, so a cluster connection that sets `DB` fails. Commands that touch several keys, and transactions, must keep their keys in one hash slot, so give related keys a hash tag, such as `{user:42}:name` and `{user:42}:email`. Laravel's [queue](queues.md#redis) keys already have a hash tag. -->
첫 번째 노드의 자격 증명과 쿼리는 모든 노드에 적용됩니다. 클러스터에는 데이터베이스 0만 있으므로 `DB`를 설정한 클러스터 연결은 실패합니다. 여러 키를 다루는 명령과 트랜잭션은 키를 하나의 해시 슬롯에 유지해야 하므로, 관련 키에 `{user:42}:name` 및 `{user:42}:email`처럼 해시 태그를 지정하세요. Laravel의 [queue](queues.md#redis) 키에는 이미 해시 태그가 있습니다.

<!-- `redis.Connection` returns a `redis.Client`, which runs the same commands on a single server and on a cluster. For a method that only a cluster has, such as `ForEachMaster`, assert the client to `*goredis.ClusterClient`. -->
`redis.Connection`는 `redis.Client`를 반환하며, 이는 단일 서버와 클러스터에서 동일한 명령을 실행합니다. `ForEachMaster`처럼 클러스터에만 있는 메서드를 사용하려면 클라이언트에 대해 `*goredis.ClusterClient`로 타입 단언을 수행하세요.

<a name="running-commands"></a>
<!-- ## Running commands -->
## Running commands

<!-- To run a Redis command, call `redis.Connection` with a context and a connection's name, such as `"default"`. In a handler, pass the request as the context. `redis.Connection` returns the connection's client, which has a method for every Redis command. Each method also takes the context, and returns a command whose `Result` method waits for the reply. For example, this handler counts a post's views and returns the new count: -->
Redis 명령을 실행하려면 컨텍스트와 `"default"` 같은 연결 이름을 전달하여 `redis.Connection`를 호출하세요. 핸들러에서는 요청을 컨텍스트로 전달하세요. `redis.Connection`는 연결의 클라이언트를 반환하며, 이 클라이언트에는 모든 Redis 명령에 해당하는 메서드가 있습니다. 각 메서드도 컨텍스트를 받고 명령을 반환하며, 반환된 명령의 `Result` 메서드는 응답을 기다립니다. 예를 들어, 다음 핸들러는 게시물의 조회수를 집계하고 새 조회수를 반환합니다:

```go
package posts

import (
	"fmt"

	"github.com/laravel/go-framework/redis"
	"github.com/laravel/go-framework/web"
)

func View(r *web.Request) *web.Response {
	id, err := r.PathInt("post")
	if err != nil {
		return web.Fail(err)
	}

	views, err := redis.Connection(r, "default").Incr(r, fmt.Sprintf("post:%d:views", id)).Result()
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(views)
}
```

<!-- Every call with the same name returns the same client, with a pool of connections that every request shares, so you don't need to store the client or close it. `redis.Connection` panics for a name that `cfg.Redis.Connections` doesn't have. -->
같은 이름으로 호출할 때마다 모든 요청이 공유하는 연결 풀을 가진 동일한 클라이언트를 반환하므로, 클라이언트를 저장하거나 닫을 필요가 없습니다. `redis.Connection`는 `cfg.Redis.Connections`에 없는 이름을 지정하면 패닉을 발생시킵니다.

<!-- Each command's reply has a Go type, such as `string` for `Get`, `int64` for `Incr`, and `[]string` for `LRange`. To read a reply as another type, call methods such as `Int`, `Bytes`, and `Bool` instead of `Result`. When a key has no value, `Get` returns the error `redis.Nil`, so check for `redis.Nil` when a missing key is expected. For example, this code falls back to a guest's name: -->
각 명령의 응답에는 Go 타입이 있으며, 예를 들어 `Get`는 `string`, `Incr`는 `int64`, `LRange`는 `[]string` 타입을 사용합니다. 응답을 다른 타입으로 읽으려면 `Result` 대신 `Int`, `Bytes`, `Bool` 같은 메서드를 호출하세요. 키에 값이 없으면 `Get`는 `redis.Nil` 오류를 반환하므로, 키가 없을 수 있는 경우에는 `redis.Nil`인지 확인하세요. 예를 들어, 다음 코드는 대체 값으로 게스트 이름을 사용합니다:

```go
name, err := redis.Connection(r, "default").Get(r, "user:42:name").Result()
if errors.Is(err, redis.Nil) {
	name = "Guest"
} else if err != nil {
	return web.Fail(err)
}
```

<!-- To make a key expire, pass a lifetime to `Set`, as in `Set(ctx, "report:42", data, 10*time.Minute)`, or call `Expire`. Redis stores strings, so encode structured values yourself, such as with `json.Marshal`. If you'd rather not encode values yourself, keep them in the [cache](cache.md), which encodes them for you. -->
키가 만료되도록 하려면 `Set(ctx, "report:42", data, 10*time.Minute)`처럼 `Set`에 유효 기간을 전달하거나 `Expire`를 호출하세요. Redis는 문자열을 저장하므로, 구조화된 값은 `json.Marshal` 등을 사용하여 직접 인코딩하세요. 값을 직접 인코딩하고 싶지 않다면, 값을 대신 인코딩해 주는 [cache](cache.md)에 저장하세요.

<!-- For a command the client has no method for, `Do` sends any command with its arguments: -->
클라이언트에 해당 메서드가 없는 명령의 경우, `Do`로 어떤 명령이든 인수와 함께 전송할 수 있습니다:

```go
info, err := redis.Connection(r, "default").Do(r, "CLIENT", "INFO").Text()
```

<a name="commands-and-jobs"></a>
<!-- ### Commands and jobs -->
### Commands and jobs

<!-- Code that runs outside a request, such as a [console command](console.md) or a [job](queues.md), passes the `ctx` it receives to `redis.Connection`, and gets the same clients that handlers get. For example, this command clears the trending posts: -->
[console command](console.md) 또는 [job](queues.md)처럼 요청 외부에서 실행되는 코드는 전달받은 `ctx`를 `redis.Connection`에 전달하여 핸들러와 동일한 클라이언트를 얻습니다. 예를 들어, 다음 명령은 인기 게시물을 지웁니다:

```go
// commands/trending.go
package commands

import (
	"context"

	"github.com/laravel/go-framework/console"
	"github.com/laravel/go-framework/redis"
)

// ResetTrending clears the trending posts.
type ResetTrending struct{}

func (*ResetTrending) Name() string        { return "posts:reset-trending" }
func (*ResetTrending) Description() string { return "Clear the trending posts" }

func (*ResetTrending) Run(ctx context.Context, c *console.Console) error {
	return redis.Connection(ctx, "default").Del(ctx, "posts:trending").Err()
}
```

<!-- A job's `Handle` method passes its own `ctx` to `redis.Connection` too: -->
작업의 `Handle` 메서드도 자신의 `ctx`를 `redis.Connection`에 전달합니다:

```go
func (j RecordView) Handle(ctx context.Context) error {
	return redis.Connection(ctx, "default").ZIncrBy(ctx, "posts:trending", 1, strconv.FormatInt(j.PostID, 10)).Err()
}
```

<a name="pipelines-and-transactions"></a>
<!-- ## Pipelines and transactions -->
## Pipelines and transactions

<!-- Sometimes you need to run hundreds of commands at once. Instead of waiting for a round trip to Redis for each command, `Pipelined` sends the commands together. Redis runs them in order, but other clients' commands may run between them. -->
때로는 수백 개의 명령을 한 번에 실행해야 합니다. `Pipelined`는 각 명령마다 Redis와의 왕복 통신을 기다리는 대신 명령들을 함께 전송합니다. Redis는 이 명령들을 순서대로 실행하지만, 그 사이에 다른 클라이언트의 명령이 실행될 수 있습니다.

<!-- A pipeline's function takes go-redis's `Pipeliner`, so import `github.com/redis/go-redis/v9`. Import the package as `goredis`, so the name doesn't clash with Laravel's `redis` package. For example, this command's `Run` method resets the view counts of a thousand posts: -->
파이프라인의 함수는 go-redis의 `Pipeliner`을 받으므로 `github.com/redis/go-redis/v9`을 임포트하세요. 이름이 Laravel의 `redis` 패키지와 충돌하지 않도록 패키지를 `goredis`이라는 이름으로 임포트하세요. 예를 들어, 이 명령의 `Run` 메서드는 게시물 천 개의 조회 수를 초기화합니다:

```go
import goredis "github.com/redis/go-redis/v9"

func (*ResetViews) Run(ctx context.Context, c *console.Console) error {
	_, err := redis.Connection(ctx, "default").Pipelined(ctx, func(pipe goredis.Pipeliner) error {
		for id := 1; id <= 1000; id++ {
			pipe.Set(ctx, fmt.Sprintf("post:%d:views", id), 0, 0)
		}

		return nil
	})

	return err
}
```

<!-- When no other client's command may run between yours, use `TxPipelined` instead. `TxPipelined` sends the commands in one `MULTI` and `EXEC` transaction, and each command holds its reply once `TxPipelined` returns. For example, this handler counts a user's visits and the total visits together: -->
자신의 명령 사이에 다른 클라이언트의 명령이 실행되면 안 되는 경우에는 `TxPipelined`을 사용하세요. `TxPipelined`은 명령들을 하나의 `MULTI` 및 `EXEC` 트랜잭션으로 전송하며, `TxPipelined`이 반환되면 각 명령은 자신의 응답을 보관합니다. 예를 들어, 이 핸들러는 사용자의 방문 횟수와 전체 방문 횟수를 함께 집계합니다:

```go
func Visit(r *web.Request) *web.Response {
	var userVisits, totalVisits *goredis.IntCmd
	_, err := redis.Connection(r, "default").TxPipelined(r, func(tx goredis.Pipeliner) error {
		userVisits = tx.Incr(r, fmt.Sprintf("user:%d:visits", r.User[models.User]().ID))
		totalVisits = tx.Incr(r, "visits")

		return nil
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]int64{"yours": userVisits.Val(), "total": totalVisits.Val()})
}
```

<!-- Redis runs a transaction's commands only once it receives the whole transaction, so one command can't use an earlier command's result. When you need to decide what to do based on a value, use a Lua script instead. -->
Redis는 트랜잭션 전체를 수신한 후에만 해당 트랜잭션의 명령들을 실행하므로, 한 명령에서 앞선 명령의 결과를 사용할 수 없습니다. 값을 바탕으로 수행할 작업을 결정해야 한다면 Lua 스크립트를 사용하세요.

<a name="lua-scripts"></a>
<!-- ### Lua scripts -->
### Lua scripts

<!-- A Lua script runs as one atomic operation on the Redis server, and the script can read values and decide what to do next. Define the script once with `goredis.NewScript`, then run the script with its keys and arguments, which the script reads as `KEYS` and `ARGV`. For example, this script increments a counter, and increments a second counter once the first counter passes five: -->
Lua 스크립트는 Redis 서버에서 하나의 원자적 연산으로 실행되며, 스크립트는 값을 읽고 다음에 수행할 작업을 결정할 수 있습니다. `goredis.NewScript`으로 스크립트를 한 번 정의한 다음 키와 인수를 전달하여 실행하세요. 스크립트에서는 이를 `KEYS`과 `ARGV`로 읽습니다. 예를 들어, 이 스크립트는 카운터를 증가시키고 첫 번째 카운터가 5를 넘으면 두 번째 카운터도 증가시킵니다:

```go
var countVisit = goredis.NewScript(`
local counter = redis.call("incr", KEYS[1])

if counter > 5 then
	redis.call("incr", KEYS[2])
end

return counter
`)

counter, err := countVisit.Run(r, redis.Connection(r, "default"), []string{"first-counter", "second-counter"}).Int64()
```

<!-- To learn more about writing Redis scripts, check out the [Redis Lua scripting documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/). -->
Redis 스크립트 작성에 대해 자세히 알아보려면 [Redis Lua scripting documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/)을 참고하세요.

<a name="pubsub"></a>
<!-- ## Pub / Sub -->
## Pub / Sub

<!-- Redis can pass messages from one process to any number of listening processes. For example, a handler may announce that an order shipped, and every process that listens on the `orders` channel receives the announcement. `Publish` sends a message as a string or bytes, so encode a struct of your own, such as `OrderShipped`, as JSON first: -->
Redis는 한 프로세스에서 메시지를 수신 대기 중인 여러 프로세스로 전달할 수 있습니다. 예를 들어, 핸들러가 주문이 발송되었음을 알리면 `orders` 채널에서 수신 대기 중인 모든 프로세스가 이 알림을 받습니다. `Publish`은 메시지를 문자열이나 바이트로 전송하므로, 먼저 `OrderShipped`와 같이 직접 정의한 구조체를 JSON으로 인코딩하세요:

```go
message, err := json.Marshal(OrderShipped{ID: 42})
if err != nil {
	return web.Fail(err)
}

if err := redis.Connection(r, "default").Publish(r, "orders", message).Err(); err != nil {
	return web.Fail(err)
}
```

<!-- `Subscribe` opens a separate connection and delivers the subscription's messages on a Go channel. A subscriber runs until you stop it, so subscribe from a console command, whose context ends when you press Ctrl+C: -->
`Subscribe`은 별도의 연결을 열고 구독한 메시지를 Go 채널로 전달합니다. 구독자는 중지할 때까지 실행되므로 콘솔 명령에서 구독하세요. 콘솔 명령의 컨텍스트는 Ctrl+C를 누르면 종료됩니다:

```go
func (*WatchOrders) Run(ctx context.Context, c *console.Console) error {
	subscription := redis.Connection(ctx, "default").Subscribe(ctx, "orders")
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

<!-- To subscribe to several channels, pass each name, as in `Subscribe(ctx, "orders", "refunds")`. To subscribe to every channel that matches a pattern, call `PSubscribe(ctx, "users.*")`. -->
여러 채널을 구독하려면 `Subscribe(ctx, "orders", "refunds")`과 같이 각 이름을 전달하세요. 패턴과 일치하는 모든 채널을 구독하려면 `PSubscribe(ctx, "users.*")`을 호출하세요.

<!-- If a subscription loses its connection, the client reconnects for you. Redis doesn't keep messages for disconnected subscribers, though, so a message published while the subscriber reconnects is lost. For messages that must arrive, use a [queue](queues.md) instead. -->
구독 연결이 끊어지면 클라이언트가 자동으로 다시 연결합니다. 하지만 Redis는 연결이 끊긴 구독자를 위해 메시지를 보관하지 않으므로, 구독자가 다시 연결하는 동안 발행된 메시지는 유실됩니다. 반드시 전달되어야 하는 메시지에는 대신 [queue](queues.md)를 사용하세요.

<a name="blocking-commands"></a>
<!-- ## Blocking commands -->
## Blocking commands

<!-- A blocking command such as `BLPOP` waits until a value arrives. The command holds one of the client's pooled connections while it waits, so other requests' commands keep running on the other connections. For example, this call waits up to 5 seconds for an item on the `uploads` list. It returns the list's name and the item, or `redis.Nil` when the 5 seconds run out: -->
`BLPOP`와 같은 블로킹 명령은 값이 도착할 때까지 기다립니다. 이 명령은 기다리는 동안 클라이언트의 연결 풀에 있는 연결 하나를 점유하므로, 다른 요청의 명령은 나머지 연결에서 계속 실행됩니다. 예를 들어, 이 호출은 `uploads` 리스트에 항목이 들어올 때까지 최대 5초 동안 기다립니다. 리스트 이름과 항목을 반환하며, 5초가 지나면 `redis.Nil`를 반환합니다:

```go
upload, err := redis.Connection(ctx, "default").BLPop(ctx, 5*time.Second, "uploads").Result()
```

<!-- A blocking command waits for as long as you ask, even past the client's read timeout, and stops waiting when its context ends. -->
블로킹 명령은 클라이언트의 읽기 타임아웃을 넘기더라도 지정한 시간만큼 기다리며, 컨텍스트가 종료되면 대기를 멈춥니다.

<a name="lost-connections"></a>
<!-- ## Lost connections -->
## Lost connections

<!-- When Redis restarts or fails over, the client opens new connections for the commands that follow, so you don't need to reconnect yourself. The client retries a command whose connection fails up to three times, so a write that reached Redis just before the connection dropped may run twice. Where a double count would matter, prefer writes that are safe to repeat, such as `SET` over `INCR`. -->
Redis가 재시작되거나 장애 조치가 발생하면 클라이언트가 이후 명령을 위해 새 연결을 열므로, 직접 다시 연결할 필요가 없습니다. 클라이언트는 연결에 실패한 명령을 최대 세 번 재시도하므로, 연결이 끊기기 직전에 Redis에 도달한 쓰기 작업은 두 번 실행될 수 있습니다. 중복 집계가 문제가 되는 경우에는 `INCR`보다 `SET`처럼 반복해도 안전한 쓰기 작업을 사용하는 것이 좋습니다.

<a name="adding-connections-at-runtime"></a>
<!-- ## Adding connections at runtime -->
## Adding connections at runtime

<!-- Sometimes you won't know a connection's URL until your application runs, such as when each team in your application has its own Redis server, and you load the URL from your database. `redis.From` returns your application's connections, and `Add` adds a connection or replaces the connection with the same name: -->
애플리케이션의 각 팀이 자체 Redis 서버를 사용하고 데이터베이스에서 URL을 불러오는 경우처럼, 애플리케이션이 실행될 때까지 연결 URL을 알 수 없는 경우도 있습니다. `redis.From`는 애플리케이션의 연결들을 반환하고, `Add`는 연결을 추가하거나 같은 이름의 연결을 교체합니다:

```go
redis.From(ctx).Add("reports", config.RedisConnection{URL: team.RedisURL})

count, err := redis.Connection(ctx, "reports").DBSize(ctx).Result()
```

<!-- Later calls to `redis.Connection` use the new settings. A client you received earlier keeps talking to the old server until your application closes, and so do the cache and session stores, which Laravel connects when your application starts. -->
이후 `redis.Connection` 호출은 새 설정을 사용합니다. 이전에 받은 클라이언트는 애플리케이션이 종료될 때까지 기존 서버와 계속 통신하며, Laravel이 애플리케이션 시작 시 연결하는 캐시 및 세션 저장소도 마찬가지입니다.

<!-- If you add a connection with the settings it already has, Laravel keeps the existing client. So you may add a team's connection in every request that needs it, without opening a new pool of connections each time. Give each server's connection its own name, such as `"team:" + team.Slug`, because reusing one name for different servers opens a new pool each time the settings change. -->
기존 설정과 동일한 설정으로 연결을 추가하면 Laravel은 기존 클라이언트를 유지합니다. 따라서 팀의 연결이 필요한 요청마다 해당 연결을 추가해도 매번 새 연결 풀이 열리지는 않습니다. 서로 다른 서버에 같은 이름을 재사용하면 설정이 변경될 때마다 새 풀이 열리므로, 각 서버의 연결에는 `"team:" + team.Slug`처럼 고유한 이름을 지정하세요.

<!-- To add a cluster, list its nodes in `Cluster`: -->
클러스터를 추가하려면 `Cluster`에 노드를 나열하세요:

```go
redis.From(ctx).Add("warehouse:"+warehouse.Code, config.RedisConnection{Cluster: strings.Split(warehouse.RedisNodes, ",")})
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that run Redis commands need a Redis server. Point the connection at a database that your application doesn't use, so a test may clear that database, and pass the configuration in the test's options. For example, this test clears database 15 and checks that a view is counted: -->
Redis 명령을 실행하는 테스트에는 Redis 서버가 필요합니다. 테스트에서 해당 데이터베이스를 비울 수 있도록 애플리케이션에서 사용하지 않는 데이터베이스에 연결하도록 설정하고, 테스트 옵션에 구성을 전달하세요. 예를 들어, 다음 테스트는 데이터베이스 15을 비우고 조회수가 집계되는지 확인합니다:

```go
// tests/feature/views_test.go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/laraveltest"
	"github.com/laravel/go-framework/redis"

	"app/bootstrap"
)

func TestAViewIsCounted(t *testing.T) {
	cfg := laraveltest.Config()
	cfg.Redis.Connections["default"] = config.RedisConnection{URL: "redis://127.0.0.1:6379", DB: 15}
	options := bootstrap.Options()
	options.Config = cfg

	client := laraveltest.New(t, options)
	ctx := client.Context()

	if err := redis.Connection(ctx, "default").FlushDB(ctx).Err(); err != nil {
		t.Fatal(err)
	}

	client.Post("/posts/42/views", nil).AssertOK().AssertSee("1")
}
```

<!-- When the test ends, `laraveltest.New` closes the application, which also closes its Redis clients. -->
테스트가 끝나면 `laraveltest.New`이 애플리케이션을 종료하며, 이때 애플리케이션의 Redis 클라이언트도 종료됩니다.
