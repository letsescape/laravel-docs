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
アプリケーションが複数のサーバーで動作するようになると、投稿の閲覧数など、すべてのリクエストで読み書きする値は、すべてのサーバーからアクセスできる場所に保存する必要があります。[Redis](https://redis.io)は、オープンソースのインメモリキーバリューストアです。キーには文字列、ハッシュ、リスト、セット、ソート済みセットを格納できるため、Redisは共有カウンター、ランキング、ロックに適しています。

<!-- Laravel gives you a [go-redis](https://redis.uptrace.dev) client for each Redis connection you configure. For example, a handler may ask for the `default` connection's client and call `Incr` on it to count a view. The client runs every Redis command, pipeline, script, and subscription. The same connections also let the [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), and [queues](queues.md#redis) keep their data in Redis. -->
Laravelは、設定したRedis接続ごとに[go-redis](https://redis.uptrace.dev)クライアントを提供します。たとえば、ハンドラーは`default`接続のクライアントを取得し、そのクライアントで`Incr`を呼び出して閲覧数をカウントできます。このクライアントは、すべてのRedisコマンド、パイプライン、スクリプト、サブスクリプションを実行します。同じ接続を使って、[cache](cache.md#the-redis-store)、[sessions](session.md#redis-sessions)、[queues](queues.md#redis)もデータをRedisに保存できます。

<a name="connections"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application's Redis connections live in `cfg.Redis.Connections`, and work with Valkey too, including Laravel Valkey on [Laravel Cloud](https://laravel.com/cloud). New applications have two connections: `default`, which most of your code uses, and `cache`, which the cache store uses. Both connections read `REDIS_URL`, so the defaults suit a local Redis server. Laravel waits for a connection's first command before it connects, so an application that doesn't use Redis never connects: -->
アプリケーションのRedis接続は`cfg.Redis.Connections`に定義されており、[Laravel Cloud](https://laravel.com/cloud)上のLaravel Valkeyを含むValkeyでも動作します。新規アプリケーションには、コードの大部分で使用する`default`と、キャッシュストアで使用する`cache`の2つの接続があります。どちらの接続も`REDIS_URL`を読み取るため、デフォルト設定はローカルのRedisサーバーに適しています。Laravelは、接続の最初のコマンドが実行されるまで接続を確立しないため、Redisを使用しないアプリケーションが接続することはありません:

<!--
| Connection | Server | Database, when the URL doesn't name one |
| --- | --- | --- |
| `default` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_DB`, or 0 |
| `cache` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_CACHE_DB`, or 1 |
-->
| 接続 | サーバー | URL で指定されていない場合のデータベース |
| --- | --- | --- |
| `default` | `REDIS_URL`、または`redis://127.0.0.1:6379` | `REDIS_DB`、または0 |
| `cache` | `REDIS_URL`、または`redis://127.0.0.1:6379` | `REDIS_CACHE_DB`、または1 |

<!-- The cache uses its own database, so clearing the cache doesn't erase your application's data. A database in the URL, such as the `2` in `redis://redis.internal:6379/2`, applies to both connections instead, so leave the database out of the URL unless you want both connections to share one database. -->
キャッシュは専用のデータベースを使用するため、キャッシュをクリアしてもアプリケーションのデータは消去されません。一方、`redis://redis.internal:6379/2` の `2` のように URL に指定されたデータベースは両方の接続に適用されるため、両方の接続で同じデータベースを共有したい場合を除き、URL にデータベースを含めないでください。

<!-- The URL also holds the scheme, the host, and any credentials. `redis://` connects over TCP, `rediss://` connects over TLS, and `unix:///run/redis.sock` connects over a Unix socket. Percent-encode characters such as `@` and `:` in a password, so `p@ss` becomes `p%40ss`: -->
URL には、スキーム、ホスト、認証情報も含まれます。`redis://` は TCP 経由、`rediss://` は TLS 経由、`unix:///run/redis.sock` は Unix ソケット経由で接続します。パスワード内の `@` や `:` などの文字はパーセントエンコードしてください。たとえば、`p@ss` は `p%40ss` になります。

```ini
REDIS_URL=rediss://app:p%40ss@redis.internal:6380
```

<!-- The URL's query may set the client's other options, such as `?read_timeout=10s&pool_size=20`. By default, a command waits up to 5 seconds for its reply, which suits most applications. -->
URL のクエリでは、`?read_timeout=10s&pool_size=20` など、クライアントのその他のオプションを設定できます。デフォルトでは、コマンドは応答を最大 5 秒間待ちます。これはほとんどのアプリケーションに適しています。

<!-- When you need a connection beyond `default` and `cache`, such as a separate server for reports, add it to `cfg.Redis.Connections` in your options' [`configure` function](configuration.md#changing-laravels-configuration), as you'd add a [second database](database.md#using-more-than-one-database). For example, this function adds a `reports` connection on database 2 of another server: -->
レポート用の別サーバーなど、`default` と `cache` 以外の接続が必要な場合は、[second database](database.md#using-more-than-one-database) を追加するのと同様に、オプションの [`configure` function](configuration.md#changing-laravels-configuration) 内で `cfg.Redis.Connections` に追加してください。たとえば、次の関数は別のサーバーのデータベース 2 に `reports` 接続を追加します。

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
> `queues:{default}` などのキューのキーや、自分で保存するキーには、アプリケーションのプレフィックスが付きません。本番環境とステージング環境で Redis サーバーを共有する場合は、`REDIS_DB` と `REDIS_CACHE_DB` を使って各環境に専用のデータベースを割り当ててください。そうしないと、一方の環境のキューワーカーが、もう一方の環境のジョブを実行してしまいます。

<a name="clusters"></a>
<!-- ### Clusters -->
### Clusters

<!-- When one Redis server can't hold all your data, you may spread the data across a [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/). List some of the cluster's nodes in the connection's `Cluster` field, in place of its `URL`, and the client discovers the other nodes. For example, this function keeps the cache in a cluster: -->
1 台の Redis サーバーにすべてのデータを保存できない場合は、[Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/) にデータを分散できます。接続の `URL` の代わりに `Cluster` フィールドにクラスターのノードをいくつか列挙すると、クライアントが残りのノードを検出します。たとえば、次の関数はキャッシュをクラスターに保存します。

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Redis.Connections["cache"] = config.RedisConnection{
		Cluster: []string{"redis://10.0.0.1:6379", "redis://10.0.0.2:6379"},
	}
}
```

<!-- The first node's credentials and query apply to every node. A cluster has only database 0, so a cluster connection that sets `DB` fails. Commands that touch several keys, and transactions, must keep their keys in one hash slot, so give related keys a hash tag, such as `{user:42}:name` and `{user:42}:email`. Laravel's [queue](queues.md#redis) keys already have a hash tag. -->
最初のノードの認証情報とクエリは、すべてのノードに適用されます。クラスターにはデータベース 0 しかないため、`DB` を設定したクラスター接続は失敗します。複数のキーを扱うコマンドやトランザクションでは、キーを同じハッシュスロットに収める必要があるため、関連するキーには `{user:42}:name` や `{user:42}:email` のようなハッシュタグを付けてください。Laravel の [queue](queues.md#redis) のキーには、すでにハッシュタグが付いています。

<!-- `redis.Connection` returns a `redis.Client`, which runs the same commands on a single server and on a cluster. For a method that only a cluster has, such as `ForEachMaster`, assert the client to `*goredis.ClusterClient`. -->
`redis.Connection` は `redis.Client` を返します。これは、単一のサーバーでもクラスターでも同じコマンドを実行します。`ForEachMaster` など、クラスターにしかないメソッドを使う場合は、クライアントを `*goredis.ClusterClient` に型アサーションしてください。

<a name="running-commands"></a>
<!-- ## Running commands -->
## Running commands

<!-- To run a Redis command, call `redis.Connection` with a context and a connection's name, such as `"default"`. In a handler, pass the request as the context. `redis.Connection` returns the connection's client, which has a method for every Redis command. Each method also takes the context, and returns a command whose `Result` method waits for the reply. For example, this handler counts a post's views and returns the new count: -->
Redisコマンドを実行するには、コンテキストと`"default"`などの接続名を指定して`redis.Connection`を呼び出します。ハンドラーでは、リクエストをコンテキストとして渡します。`redis.Connection`は接続のクライアントを返します。このクライアントには、すべてのRedisコマンドに対応するメソッドがあります。各メソッドもコンテキストを受け取り、コマンドを返します。そのコマンドの`Result`メソッドは応答を待ちます。たとえば、次のハンドラーは投稿の閲覧回数をカウントし、新しい回数を返します:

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
同じ名前で呼び出すと、毎回同じクライアントが返されます。このクライアントは、すべてのリクエストで共有される接続プールを持つため、クライアントを保存したり閉じたりする必要はありません。`cfg.Redis.Connections`に存在しない名前を指定すると、`redis.Connection`はパニックを起こします。

<!-- Each command's reply has a Go type, such as `string` for `Get`, `int64` for `Incr`, and `[]string` for `LRange`. To read a reply as another type, call methods such as `Int`, `Bytes`, and `Bool` instead of `Result`. When a key has no value, `Get` returns the error `redis.Nil`, so check for `redis.Nil` when a missing key is expected. For example, this code falls back to a guest's name: -->
各コマンドの応答にはGoの型があり、`Get`なら`string`、`Incr`なら`int64`、`LRange`なら`[]string`となります。応答を別の型として読み取るには、`Result`の代わりに`Int`、`Bytes`、`Bool`などのメソッドを呼び出します。キーに値がない場合、`Get`はエラー`redis.Nil`を返すため、キーが存在しないことが想定される場合は`redis.Nil`を確認してください。たとえば、次のコードはゲストの名前にフォールバックします:

```go
name, err := redis.Connection(r, "default").Get(r, "user:42:name").Result()
if errors.Is(err, redis.Nil) {
	name = "Guest"
} else if err != nil {
	return web.Fail(err)
}
```

<!-- To make a key expire, pass a lifetime to `Set`, as in `Set(ctx, "report:42", data, 10*time.Minute)`, or call `Expire`. Redis stores strings, so encode structured values yourself, such as with `json.Marshal`. If you'd rather not encode values yourself, keep them in the [cache](cache.md), which encodes them for you. -->
キーに有効期限を設定するには、`Set(ctx, "report:42", data, 10*time.Minute)`のように`Set`に有効期間を渡すか、`Expire`を呼び出します。Redisは文字列を保存するため、構造化された値は`json.Marshal`などを使って自分でエンコードしてください。自分で値をエンコードしたくない場合は、代わりにエンコードしてくれる[cache](cache.md)に保存してください。

<!-- For a command the client has no method for, `Do` sends any command with its arguments: -->
クライアントに対応するメソッドがないコマンドについては、`Do`で任意のコマンドを引数とともに送信できます:

```go
info, err := redis.Connection(r, "default").Do(r, "CLIENT", "INFO").Text()
```

<a name="commands-and-jobs"></a>
<!-- ### Commands and jobs -->
### Commands and jobs

<!-- Code that runs outside a request, such as a [console command](console.md) or a [job](queues.md), passes the `ctx` it receives to `redis.Connection`, and gets the same clients that handlers get. For example, this command clears the trending posts: -->
[console command](console.md)や[job](queues.md)など、リクエストの外で実行されるコードは、受け取った`ctx`を`redis.Connection`に渡し、ハンドラーと同じクライアントを取得します。たとえば、次のコマンドはトレンドの投稿をクリアします:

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
ジョブの`Handle`メソッドも、自身の`ctx`を`redis.Connection`に渡します:

```go
func (j RecordView) Handle(ctx context.Context) error {
	return redis.Connection(ctx, "default").ZIncrBy(ctx, "posts:trending", 1, strconv.FormatInt(j.PostID, 10)).Err()
}
```

<a name="pipelines-and-transactions"></a>
<!-- ## Pipelines and transactions -->
## Pipelines and transactions

<!-- Sometimes you need to run hundreds of commands at once. Instead of waiting for a round trip to Redis for each command, `Pipelined` sends the commands together. Redis runs them in order, but other clients' commands may run between them. -->
数百のコマンドを一度に実行する必要がある場合もあります。`Pipelined`は、コマンドごとにRedisとの往復通信を待つ代わりに、コマンドをまとめて送信します。Redisはそれらを順番に実行しますが、その間に他のクライアントのコマンドが実行されることがあります。

<!-- A pipeline's function takes go-redis's `Pipeliner`, so import `github.com/redis/go-redis/v9`. Import the package as `goredis`, so the name doesn't clash with Laravel's `redis` package. For example, this command's `Run` method resets the view counts of a thousand posts: -->
パイプラインの関数は go-redis の `Pipeliner` を受け取るため、`github.com/redis/go-redis/v9` をインポートしてください。Laravel の `redis` パッケージと名前が衝突しないように、パッケージを `goredis` という名前でインポートします。たとえば、このコマンドの `Run` メソッドは、1000 件の投稿の閲覧数をリセットします。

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
自分のコマンドの間にほかのクライアントのコマンドが実行されてはならない場合は、代わりに `TxPipelined` を使用します。`TxPipelined` は、`MULTI` と `EXEC` による 1 つのトランザクションでコマンドを送信し、`TxPipelined` が戻ると、各コマンドがそれぞれの応答を保持します。たとえば、このハンドラーは、ユーザーの訪問回数と全体の訪問回数をまとめてカウントします。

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
Redis はトランザクション全体を受信して初めて、そのトランザクションのコマンドを実行するため、あるコマンドで先行するコマンドの結果を使用することはできません。値に基づいて処理を決める必要がある場合は、代わりに Lua スクリプトを使用してください。

<a name="lua-scripts"></a>
<!-- ### Lua scripts -->
### Lua scripts

<!-- A Lua script runs as one atomic operation on the Redis server, and the script can read values and decide what to do next. Define the script once with `goredis.NewScript`, then run the script with its keys and arguments, which the script reads as `KEYS` and `ARGV`. For example, this script increments a counter, and increments a second counter once the first counter passes five: -->
Lua スクリプトは Redis サーバー上で 1 つのアトミックな操作として実行され、値を読み取って次の処理を決めることができます。`goredis.NewScript` でスクリプトを一度定義し、キーと引数を渡して実行します。スクリプトはそれらを `KEYS` と `ARGV` として読み取ります。たとえば、このスクリプトはカウンターをインクリメントし、最初のカウンターが 5 を超えると、2 つ目のカウンターもインクリメントします。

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
Redis スクリプトの書き方について詳しくは、[Redis Lua scripting documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/) を参照してください。

<a name="pubsub"></a>
<!-- ## Pub / Sub -->
## Pub / Sub

<!-- Redis can pass messages from one process to any number of listening processes. For example, a handler may announce that an order shipped, and every process that listens on the `orders` channel receives the announcement. `Publish` sends a message as a string or bytes, so encode a struct of your own, such as `OrderShipped`, as JSON first: -->
Redis は、あるプロセスから、メッセージを待ち受ける任意の数のプロセスにメッセージを渡すことができます。たとえば、ハンドラーが注文の発送を通知すると、`orders` チャンネルを待ち受けているすべてのプロセスがその通知を受け取ります。`Publish` はメッセージを文字列またはバイト列として送信するため、まず `OrderShipped` などの独自の構造体を JSON にエンコードしてください。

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
`Subscribe` は別の接続を開き、購読したメッセージを Go のチャネルで配信します。購読側は停止するまで動作し続けるため、Ctrl+C を押すとコンテキストが終了するコンソールコマンドから購読してください。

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
複数のチャンネルを購読するには、`Subscribe(ctx, "orders", "refunds")` のように各チャンネル名を渡します。パターンに一致するすべてのチャンネルを購読するには、`PSubscribe(ctx, "users.*")` を呼び出します。

<!-- If a subscription loses its connection, the client reconnects for you. Redis doesn't keep messages for disconnected subscribers, though, so a message published while the subscriber reconnects is lost. For messages that must arrive, use a [queue](queues.md) instead. -->
サブスクリプションの接続が失われると、クライアントが自動的に再接続します。ただし、Redis は切断されたサブスクライバーのメッセージを保持しないため、サブスクライバーが再接続している間に発行されたメッセージは失われます。確実に届く必要があるメッセージには、代わりに [queue](queues.md) を使用してください。

<a name="blocking-commands"></a>
<!-- ## Blocking commands -->
## Blocking commands

<!-- A blocking command such as `BLPOP` waits until a value arrives. The command holds one of the client's pooled connections while it waits, so other requests' commands keep running on the other connections. For example, this call waits up to 5 seconds for an item on the `uploads` list. It returns the list's name and the item, or `redis.Nil` when the 5 seconds run out: -->
`BLPOP` などのブロッキングコマンドは、値が届くまで待機します。待機中はクライアントのプール内の接続を1つ占有するため、ほかのリクエストのコマンドはほかの接続で引き続き実行されます。たとえば、次の呼び出しは `uploads` リストに項目が届くまで最大 5 秒待機します。リスト名と項目を返し、5 秒が経過すると `redis.Nil` を返します。

```go
upload, err := redis.Connection(ctx, "default").BLPop(ctx, 5*time.Second, "uploads").Result()
```

<!-- A blocking command waits for as long as you ask, even past the client's read timeout, and stops waiting when its context ends. -->
ブロッキングコマンドは、クライアントの読み取りタイムアウトを超えても指定された時間だけ待機し、そのコンテキストが終了すると待機を停止します。

<a name="lost-connections"></a>
<!-- ## Lost connections -->
## Lost connections

<!-- When Redis restarts or fails over, the client opens new connections for the commands that follow, so you don't need to reconnect yourself. The client retries a command whose connection fails up to three times, so a write that reached Redis just before the connection dropped may run twice. Where a double count would matter, prefer writes that are safe to repeat, such as `SET` over `INCR`. -->
Redis が再起動またはフェイルオーバーすると、クライアントはそれ以降のコマンド用に新しい接続を開くため、自分で再接続する必要はありません。クライアントは接続に失敗したコマンドを最大3回再試行するため、接続が切れる直前に Redis に届いた書き込みが2回実行される可能性があります。二重カウントが問題になる場合は、`INCR` よりも `SET` のような、繰り返しても安全な書き込みを優先してください。

<a name="adding-connections-at-runtime"></a>
<!-- ## Adding connections at runtime -->
## Adding connections at runtime

<!-- Sometimes you won't know a connection's URL until your application runs, such as when each team in your application has its own Redis server, and you load the URL from your database. `redis.From` returns your application's connections, and `Add` adds a connection or replaces the connection with the same name: -->
アプリケーション内の各チームが独自の Redis サーバーを持ち、その URL をデータベースから読み込む場合など、アプリケーションが実行されるまで接続先の URL がわからないことがあります。`redis.From` はアプリケーションの接続を返し、`Add` は接続を追加するか、同じ名前の接続を置き換えます。

```go
redis.From(ctx).Add("reports", config.RedisConnection{URL: team.RedisURL})

count, err := redis.Connection(ctx, "reports").DBSize(ctx).Result()
```

<!-- Later calls to `redis.Connection` use the new settings. A client you received earlier keeps talking to the old server until your application closes, and so do the cache and session stores, which Laravel connects when your application starts. -->
それ以降の `redis.Connection` の呼び出しでは、新しい設定が使用されます。以前に取得したクライアントは、アプリケーションが終了するまで古いサーバーと通信し続けます。Laravel がアプリケーションの起動時に接続するキャッシュストアとセッションストアも同様です。

<!-- If you add a connection with the settings it already has, Laravel keeps the existing client. So you may add a team's connection in every request that needs it, without opening a new pool of connections each time. Give each server's connection its own name, such as `"team:" + team.Slug`, because reusing one name for different servers opens a new pool each time the settings change. -->
既存の設定と同じ設定で接続を追加すると、Laravel は既存のクライアントを保持します。そのため、毎回新しい接続プールを開くことなく、チームの接続を必要とするすべてのリクエストでその接続を追加できます。異なるサーバーに同じ名前を再利用すると、設定が変わるたびに新しいプールが開かれるため、各サーバーの接続には `"team:" + team.Slug` などの固有の名前を付けてください。

<!-- To add a cluster, list its nodes in `Cluster`: -->
クラスターを追加するには、`Cluster` にそのノードを列挙します。

```go
redis.From(ctx).Add("warehouse:"+warehouse.Code, config.RedisConnection{Cluster: strings.Split(warehouse.RedisNodes, ",")})
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that run Redis commands need a Redis server. Point the connection at a database that your application doesn't use, so a test may clear that database, and pass the configuration in the test's options. For example, this test clears database 15 and checks that a view is counted: -->
Redisコマンドを実行するテストには、Redisサーバーが必要です。テストでデータベースをクリアできるように、アプリケーションが使用していないデータベースに接続先を設定し、その設定をテストのオプションで渡してください。たとえば、次のテストはデータベース15をクリアし、閲覧がカウントされることを確認します。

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
テストが終了すると、`laraveltest.New`がアプリケーションを閉じ、それに伴いRedisクライアントも閉じられます。
