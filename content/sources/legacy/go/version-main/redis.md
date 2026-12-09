# Redis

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
## Introduction

Once your application runs on more than one server, a value that every request reads and writes, such as a post's view count, has to live somewhere every server can reach. [Redis](https://redis.io) is an open source, in-memory key-value store. Its keys hold strings, hashes, lists, sets, and sorted sets, so Redis is a good fit for shared counters, leaderboards, and locks.

Laravel gives you a [go-redis](https://redis.uptrace.dev) client for each Redis connection you configure. For example, a handler may ask for the `default` connection's client and call `Incr` on it to count a view. The client runs every Redis command, pipeline, script, and subscription. The same connections also let the [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), and [queues](queues.md#redis) keep their data in Redis.

<a name="connections"></a>
## Configuration

Your application's Redis connections live in `cfg.Redis.Connections`, and work with Valkey too, including Laravel Valkey on [Laravel Cloud](https://laravel.com/cloud). New applications have two connections: `default`, which most of your code uses, and `cache`, which the cache store uses. Both connections read `REDIS_URL`, so the defaults suit a local Redis server. Laravel waits for a connection's first command before it connects, so an application that doesn't use Redis never connects:

| Connection | Server | Database, when the URL doesn't name one |
| --- | --- | --- |
| `default` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_DB`, or 0 |
| `cache` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_CACHE_DB`, or 1 |

The cache uses its own database, so clearing the cache doesn't erase your application's data. A database in the URL, such as the `2` in `redis://redis.internal:6379/2`, applies to both connections instead, so leave the database out of the URL unless you want both connections to share one database.

The URL also holds the scheme, the host, and any credentials. `redis://` connects over TCP, `rediss://` connects over TLS, and `unix:///run/redis.sock` connects over a Unix socket. Percent-encode characters such as `@` and `:` in a password, so `p@ss` becomes `p%40ss`:

```ini
REDIS_URL=rediss://app:p%40ss@redis.internal:6380
```

The URL's query may set the client's other options, such as `?read_timeout=10s&pool_size=20`. By default, a command waits up to 5 seconds for its reply, which suits most applications.

When you need a connection beyond `default` and `cache`, such as a separate server for reports, add it to `cfg.Redis.Connections` in your options' [`configure` function](configuration.md#changing-laravels-configuration), as you'd add a [second database](database.md#using-more-than-one-database). For example, this function adds a `reports` connection on database 2 of another server:

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Redis.Connections["reports"] = config.RedisConnection{
		URL: env.String("REDIS_REPORTS_URL", "redis://reports.internal:6379"),
		DB:  2,
	}
}
```

> [!WARNING]
> Queue keys, such as `queues:{default}`, and the keys you store yourself have no application prefix. If your production and staging environments share a Redis server, give each environment its own databases with `REDIS_DB` and `REDIS_CACHE_DB`. Otherwise one environment's queue workers run the other environment's jobs.

<a name="clusters"></a>
### Clusters

When one Redis server can't hold all your data, you may spread the data across a [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/). List some of the cluster's nodes in the connection's `Cluster` field, in place of its `URL`, and the client discovers the other nodes. For example, this function keeps the cache in a cluster:

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Redis.Connections["cache"] = config.RedisConnection{
		Cluster: []string{"redis://10.0.0.1:6379", "redis://10.0.0.2:6379"},
	}
}
```

The first node's credentials and query apply to every node. A cluster has only database 0, so a cluster connection that sets `DB` fails. Commands that touch several keys, and transactions, must keep their keys in one hash slot, so give related keys a hash tag, such as `{user:42}:name` and `{user:42}:email`. Laravel's [queue](queues.md#redis) keys already have a hash tag.

`redis.Connection` returns a `redis.Client`, which runs the same commands on a single server and on a cluster. For a method that only a cluster has, such as `ForEachMaster`, assert the client to `*goredis.ClusterClient`.

<a name="running-commands"></a>
## Running commands

To run a Redis command, call `redis.Connection` with a context and a connection's name, such as `"default"`. In a handler, pass the request as the context. `redis.Connection` returns the connection's client, which has a method for every Redis command. Each method also takes the context, and returns a command whose `Result` method waits for the reply. For example, this handler counts a post's views and returns the new count:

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

Every call with the same name returns the same client, with a pool of connections that every request shares, so you don't need to store the client or close it. `redis.Connection` panics for a name that `cfg.Redis.Connections` doesn't have.

Each command's reply has a Go type, such as `string` for `Get`, `int64` for `Incr`, and `[]string` for `LRange`. To read a reply as another type, call methods such as `Int`, `Bytes`, and `Bool` instead of `Result`. When a key has no value, `Get` returns the error `redis.Nil`, so check for `redis.Nil` when a missing key is expected. For example, this code falls back to a guest's name:

```go
name, err := redis.Connection(r, "default").Get(r, "user:42:name").Result()
if errors.Is(err, redis.Nil) {
	name = "Guest"
} else if err != nil {
	return web.Fail(err)
}
```

To make a key expire, pass a lifetime to `Set`, as in `Set(ctx, "report:42", data, 10*time.Minute)`, or call `Expire`. Redis stores strings, so encode structured values yourself, such as with `json.Marshal`. If you'd rather not encode values yourself, keep them in the [cache](cache.md), which encodes them for you.

For a command the client has no method for, `Do` sends any command with its arguments:

```go
info, err := redis.Connection(r, "default").Do(r, "CLIENT", "INFO").Text()
```

<a name="commands-and-jobs"></a>
### Commands and jobs

Code that runs outside a request, such as a [console command](console.md) or a [job](queues.md), passes the `ctx` it receives to `redis.Connection`, and gets the same clients that handlers get. For example, this command clears the trending posts:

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

A job's `Handle` method passes its own `ctx` to `redis.Connection` too:

```go
func (j RecordView) Handle(ctx context.Context) error {
	return redis.Connection(ctx, "default").ZIncrBy(ctx, "posts:trending", 1, strconv.FormatInt(j.PostID, 10)).Err()
}
```

<a name="pipelines-and-transactions"></a>
## Pipelines and transactions

Sometimes you need to run hundreds of commands at once. Instead of waiting for a round trip to Redis for each command, `Pipelined` sends the commands together. Redis runs them in order, but other clients' commands may run between them.

A pipeline's function takes go-redis's `Pipeliner`, so import `github.com/redis/go-redis/v9`. Import the package as `goredis`, so the name doesn't clash with Laravel's `redis` package. For example, this command's `Run` method resets the view counts of a thousand posts:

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

When no other client's command may run between yours, use `TxPipelined` instead. `TxPipelined` sends the commands in one `MULTI` and `EXEC` transaction, and each command holds its reply once `TxPipelined` returns. For example, this handler counts a user's visits and the total visits together:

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

Redis runs a transaction's commands only once it receives the whole transaction, so one command can't use an earlier command's result. When you need to decide what to do based on a value, use a Lua script instead.

<a name="lua-scripts"></a>
### Lua scripts

A Lua script runs as one atomic operation on the Redis server, and the script can read values and decide what to do next. Define the script once with `goredis.NewScript`, then run the script with its keys and arguments, which the script reads as `KEYS` and `ARGV`. For example, this script increments a counter, and increments a second counter once the first counter passes five:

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

To learn more about writing Redis scripts, check out the [Redis Lua scripting documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/).

<a name="pubsub"></a>
## Pub / Sub

Redis can pass messages from one process to any number of listening processes. For example, a handler may announce that an order shipped, and every process that listens on the `orders` channel receives the announcement. `Publish` sends a message as a string or bytes, so encode a struct of your own, such as `OrderShipped`, as JSON first:

```go
message, err := json.Marshal(OrderShipped{ID: 42})
if err != nil {
	return web.Fail(err)
}

if err := redis.Connection(r, "default").Publish(r, "orders", message).Err(); err != nil {
	return web.Fail(err)
}
```

`Subscribe` opens a separate connection and delivers the subscription's messages on a Go channel. A subscriber runs until you stop it, so subscribe from a console command, whose context ends when you press Ctrl+C:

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

To subscribe to several channels, pass each name, as in `Subscribe(ctx, "orders", "refunds")`. To subscribe to every channel that matches a pattern, call `PSubscribe(ctx, "users.*")`.

If a subscription loses its connection, the client reconnects for you. Redis doesn't keep messages for disconnected subscribers, though, so a message published while the subscriber reconnects is lost. For messages that must arrive, use a [queue](queues.md) instead.

<a name="blocking-commands"></a>
## Blocking commands

A blocking command such as `BLPOP` waits until a value arrives. The command holds one of the client's pooled connections while it waits, so other requests' commands keep running on the other connections. For example, this call waits up to 5 seconds for an item on the `uploads` list. It returns the list's name and the item, or `redis.Nil` when the 5 seconds run out:

```go
upload, err := redis.Connection(ctx, "default").BLPop(ctx, 5*time.Second, "uploads").Result()
```

A blocking command waits for as long as you ask, even past the client's read timeout, and stops waiting when its context ends.

<a name="lost-connections"></a>
## Lost connections

When Redis restarts or fails over, the client opens new connections for the commands that follow, so you don't need to reconnect yourself. The client retries a command whose connection fails up to three times, so a write that reached Redis just before the connection dropped may run twice. Where a double count would matter, prefer writes that are safe to repeat, such as `SET` over `INCR`.

<a name="adding-connections-at-runtime"></a>
## Adding connections at runtime

Sometimes you won't know a connection's URL until your application runs, such as when each team in your application has its own Redis server, and you load the URL from your database. `redis.From` returns your application's connections, and `Add` adds a connection or replaces the connection with the same name:

```go
redis.From(ctx).Add("reports", config.RedisConnection{URL: team.RedisURL})

count, err := redis.Connection(ctx, "reports").DBSize(ctx).Result()
```

Later calls to `redis.Connection` use the new settings. A client you received earlier keeps talking to the old server until your application closes, and so do the cache and session stores, which Laravel connects when your application starts.

If you add a connection with the settings it already has, Laravel keeps the existing client. So you may add a team's connection in every request that needs it, without opening a new pool of connections each time. Give each server's connection its own name, such as `"team:" + team.Slug`, because reusing one name for different servers opens a new pool each time the settings change.

To add a cluster, list its nodes in `Cluster`:

```go
redis.From(ctx).Add("warehouse:"+warehouse.Code, config.RedisConnection{Cluster: strings.Split(warehouse.RedisNodes, ",")})
```

<a name="testing"></a>
## Testing

Tests that run Redis commands need a Redis server. Point the connection at a database that your application doesn't use, so a test may clear that database, and pass the configuration in the test's options. For example, this test clears database 15 and checks that a view is counted:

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

When the test ends, `laraveltest.New` closes the application, which also closes its Redis clients.
