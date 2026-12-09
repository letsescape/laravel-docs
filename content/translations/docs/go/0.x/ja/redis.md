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
[Redis](https://redis.io) は、文字列、ハッシュ、リスト、セット、ソート済みセットをサポートするオープンソースのインメモリキー・バリューストアです。複数のアプリケーションサーバー間で共有するカウンタ、ランキング、分散ロックに適しています。Laravelは [database connections](database.md) と同様に設定できる名前付きRedis接続を提供し、接続ごとに [go-redis](https://redis.uptrace.dev) クライアントを提供します。

<!-- The client runs every Redis command, pipeline, script, and subscription. The same connections also let the [cache](cache.md#the-redis-store), [sessions](session.md#redis-sessions), and [queues](queues.md#redis) store their data in Redis. -->
クライアントはすべてのRedisコマンド、パイプライン、スクリプト、サブスクリプションを実行します。同じ接続を使い、[cache](cache.md#the-redis-store)、[sessions](session.md#redis-sessions)、[queues](queues.md#redis) もデータをRedisに保存できます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application's Redis settings live in `cfg.Redis.Connections`, which also works with Valkey, including managed Laravel Valkey on [Laravel Cloud](https://laravel.com/cloud). New applications have two connections: `default`, which most code uses, and `cache`, which the cache store uses. Both read the same environment variables, with defaults preconfigured for a local Redis server: -->
アプリケーションのRedis設定は `cfg.Redis.Connections` にあり、[Laravel Cloud](https://laravel.com/cloud) のマネージドLaravel Valkeyを含むValkeyでも動作します。新しいアプリケーションには、ほとんどのコードが使う `default` と、キャッシュストアが使う `cache` の2つの接続があります。どちらも同じ環境変数を読み取り、ローカルRedisサーバー向けのデフォルト値があらかじめ設定されています。

<!--
| Connection | URL | Default database |
| --- | --- | --- |
| `default` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_DB`, or 0 |
| `cache` | `REDIS_URL`, or `redis://127.0.0.1:6379` | `REDIS_CACHE_DB`, or 1 |
-->
| 接続 | URL | デフォルトのデータベース |
| --- | --- | --- |
| `default` | `REDIS_URL`、または `redis://127.0.0.1:6379` | `REDIS_DB`、または 0 |
| `cache` | `REDIS_URL`、または`redis://127.0.0.1:6379` | `REDIS_CACHE_DB`、または1 |

<!-- The cache uses its own database, so clearing the cache doesn't erase your application's data. A database in the URL, such as the `2` in `redis://redis.internal:6379/2`, applies to both connections instead, so leave it out unless you want them to share one. -->
キャッシュは専用のデータベースを使うため、キャッシュを消去してもアプリケーションのデータは削除されません。`redis://redis.internal:6379/2` の `2` のようにURLで指定したデータベースは両方の接続に適用されるため、共有したい場合以外は省略してください。

<!-- The URL also holds the scheme, the host, and any credentials. `redis://` connects over TCP, `rediss://` over TLS, and `unix:///run/redis.sock` over a Unix socket: -->
URLにはスキーム、ホスト、認証情報も含まれます。`redis://` はTCP、`rediss://` はTLS、`unix:///run/redis.sock` はUnixソケットで接続します。

```ini
REDIS_URL=rediss://app:secret@redis.internal:6380
```

<!-- Percent-encode the characters that mean something in a URL, such as `@`, `:`, `/`, and `#`, so the password `p@ss` becomes `p%40ss`. -->
`@`、`:`、`/`、`#` などURLで意味を持つ文字はパーセントエンコードします。たとえば、パスワード `p@ss` は `p%40ss` になります。

<!-- When you need an additional Redis connection beyond `default` and `cache`, add it to `cfg.Redis.Connections` in your options' [`Configure` function](configuration.md#changing-laravels-configuration) in `bootstrap/app.go`. This one adds a `reports` connection on database 2: -->
`default` と `cache` 以外にRedis接続が必要な場合は、`bootstrap/app.go` にあるオプションの [`Configure` function](configuration.md#changing-laravels-configuration) で `cfg.Redis.Connections` に追加してください。この例では、データベース2を使う `reports` 接続を追加します。

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Redis.Connections["reports"] = config.RedisConnection{
		URL: env.String("REDIS_REPORTS_URL", "redis://reports.internal:6379"),
		DB:  2,
	}
}
```

<!-- By default, connections use a 5-second connect timeout and a 5-second response timeout. You can override either in the URL's query, such as `?read_timeout=10s`, which also accepts the client's other options, such as `pool_size=20`. -->
接続はデフォルトで5秒の接続タイムアウトと5秒の応答タイムアウトを使用します。`?read_timeout=10s` のようにURLのクエリでどちらも上書きできます。クエリには `pool_size=20` など、クライアントのほかのオプションも指定できます。

<!--
> [!WARNING]
> Queue keys, such as `queues:{default}`, and the keys you store yourself have no application prefix. If your production and staging environments share a Redis server, give each its own databases with `REDIS_DB` and `REDIS_CACHE_DB`. Otherwise one environment's queue workers run the other's jobs.
-->
> [!WARNING]
> `queues:{default}` などのキューのキーや、自分で保存するキーには、アプリケーションのプレフィックスが付きません。本番環境とステージング環境で Redis サーバーを共有している場合は、`REDIS_DB` と `REDIS_CACHE_DB` を使って、それぞれに専用のデータベースを割り当ててください。そうしないと、一方の環境のキューワーカーがもう一方の環境のジョブを実行してしまいます。

<a name="clusters"></a>
<!-- ### Clusters -->
### Clusters

<!-- If your application uses a [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/), list one or more seed nodes in the connection's `Cluster` field, in place of its `URL`, and the client will discover the rest of the topology automatically: -->
アプリケーションで [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/) を使う場合は、接続の `URL` の代わりに `Cluster` フィールドへ1つ以上のシードノードを指定してください。クライアントが残りのトポロジーを自動で検出します。

```go
cfg.Redis.Connections["sessions"] = config.RedisConnection{
	Cluster: []string{"redis://10.0.0.1:6379", "redis://10.0.0.2:6379"},
}
```

<!-- The first node's credentials and query apply to every node. Redis Cluster supports only database 0, so a cluster connection that sets `DB` fails. Multi-key commands and transactions require all involved keys to live in the same hash slot, so group related keys with a hash tag such as `{user:42}:name` and `{user:42}:email`. -->
最初のノードの認証情報とクエリは、すべてのノードに適用されます。Redis Clusterはデータベース0のみをサポートするため、`DB` を設定したクラスタ接続は失敗します。複数キーのコマンドやトランザクションでは、関係するすべてのキーが同じハッシュスロットにある必要があります。`{user:42}:name` と `{user:42}:email` のようなハッシュタグで関連キーをまとめてください。

<a name="running-commands"></a>
<!-- ## Running commands -->
## Running commands

<!-- Call `redis.From` with a context to get your default connection's client, which has a method for every Redis command. In a handler, pass the request as the context. Each method takes the context too, and returns a command whose `Result` method waits for the reply. For example, this handler increments a post's view counter and returns the updated count: -->
コンテキストを渡して `redis.From` を呼び出すと、デフォルト接続のクライアントを取得できます。このクライアントには、すべての Redis コマンドに対応するメソッドがあります。ハンドラーでは、リクエストをコンテキストとして渡します。各メソッドもコンテキストを受け取り、コマンドを返します。そのコマンドの `Result` メソッドは応答を待ちます。たとえば、次のハンドラーは投稿の閲覧カウンターをインクリメントし、更新後のカウントを返します。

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
[console command](console.md) や [job](queues.md) など、リクエストの外部では、代わりに `Run` または `Handle` メソッドが受け取る `ctx` を渡します。

<!-- Each command's reply has a Go type, such as `string` for `Get`, `[]string` for `LRange`, `int64` for `Incr`, and `map[string]string` for `HGetAll`. Looking up a missing list or hash returns an empty collection, but `Get` on a missing key returns the error `redis.Nil`, so check for it when a missing key is expected: -->
各コマンドの応答には Go の型があり、たとえば `Get` では `string`、`LRange` では `[]string`、`Incr` では `int64`、`HGetAll` では `map[string]string` です。存在しないリストやハッシュを検索すると空のコレクションが返されますが、存在しないキーに対して `Get` を実行するとエラー `redis.Nil` が返されます。そのため、キーが存在しないことが想定される場合は、このエラーを確認してください。

```go
name, err := redis.From(r).Get(r, "user:42:name").Result()
if errors.Is(err, redis.Nil) {
	name = "Guest"
} else if err != nil {
	return web.Fail(err)
}
```

<!-- To expire a key automatically, pass a lifetime to `Set`, as in `Set(r, "report:42", data, 10*time.Minute)`, or call `Expire`. Pass `0` to `Set` to keep the key until you delete it. -->
キーを自動的に期限切れにするには、`Set(r, "report:42", data, 10*time.Minute)` のように `Set` に有効期間を渡すか、`Expire` を呼び出します。削除するまでキーを保持するには、`Set` に `0` を渡します。

<!-- Because Redis values are stored as strings, encode structured values yourself when storing them. For example, these handlers store and retrieve a user's preferences as JSON: -->
Redisの値は文字列として保存されるため、構造化された値は保存時に自分でエンコードしてください。たとえば、次のハンドラはユーザー設定をJSONとして保存・取得します。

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
値を自分でエンコードしたくない場合は、代わりにエンコードしてくれる [cache](cache.md) に保存してください。

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Call `redis.From` to access the default connection, or `redis.Connection` with a name to access another configured connection: -->
デフォルト接続にアクセスするには `redis.From` を呼び出し、設定済みの別の接続にアクセスするには名前を指定して `redis.Connection` を呼び出します。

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
同じ名前で呼び出すと、常に同じクライアントが返ります。クライアントはすべてのリクエストで共有する接続プールを保持するため、構造体に保存せず、必要な場所で取得し、閉じないでください。`cfg.Redis.Connections` にない名前を指定すると、`redis.Connection` はパニックを起こします。Laravelは最初のコマンドまでRedisへの接続を待つため、コマンドを実際に実行するまで接続エラーは発生しません。

<a name="other-commands-and-return-types"></a>
<!-- ### Other commands and return types -->
### Other commands and return types

<!-- To decode a reply into a different type, such as raw bytes or a number, call a method such as `Bytes`, `Int`, or `Bool` in place of `Result`: -->
応答を生のバイト列や数値などの別の型にデコードするには、`Result` の代わりに `Bytes`、`Int`、`Bool` などのメソッドを呼び出します。

```go
avatar, err := redis.From(r).Get(r, "avatar:42").Bytes()
```

<!-- For commands without a method on the client, pass the command and its arguments to `Do`, then read the reply with `Text`, `Int64`, `Slice`, or another of its methods: -->
クライアントにメソッドが用意されていないコマンドについては、コマンドとその引数を `Do` に渡し、`Text`、`Int64`、`Slice`、またはその他のメソッドで応答を読み取ります:

```go
info, err := redis.From(r).Do(r, "CLIENT", "INFO").Text()
```

<a name="pipelines-and-transactions"></a>
<!-- ## Pipelines and transactions -->
## Pipelines and transactions

<!-- When you need to send many commands to Redis at once, use `Pipelined` to batch them into a single round trip instead of waiting for each command individually. Redis executes pipelined commands in order, though commands from other clients may interleave between them. -->
多数のコマンドをRedisへ一度に送る場合は、各コマンドを個別に待つ代わりに `Pipelined` を使い、1回の往復にまとめてください。Redisはパイプラインのコマンドを順番に実行しますが、その間にほかのクライアントのコマンドが挟まることがあります。

<!-- The pipeline's function receives a `redis.Pipeliner`, re-exported from Laravel's `redis` package so you don't need an extra import. For example, this console command's `Run` method resets the view counters of a thousand posts: -->
パイプラインの関数は `redis.Pipeliner` を受け取ります。これは Laravel の `redis` パッケージから再エクスポートされているため、追加のインポートは不要です。たとえば、このコンソールコマンドの `Run` メソッドは、1000 件の投稿の閲覧カウンターをリセットします:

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
他のクライアントのコマンドが途中に割り込むことなく、コマンドをアトミックに実行する必要がある場合は、代わりに `TxPipelined` を使います。すべてのコマンドを単一の `MULTI` / `EXEC` ブロックで送信し、`TxPipelined` が戻ると、各コマンドにその応答が保持されます:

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
Redis はブロック全体を受信してからトランザクション内のすべてのコマンドをまとめて実行するため、あるコマンドが同じトランザクション内の先行するコマンドの結果を確認することはできません。中間値に基づく条件分岐が必要な場合は、Lua スクリプトを使います。

<a name="lua-scripts"></a>
<!-- ### Lua scripts -->
### Lua scripts

<!-- Lua scripts execute atomically on the Redis server while allowing you to read values and branch on the results. Define the script once with `redis.NewScript`, then call its `Run` method with the client, the key names (exposed as `KEYS` in Lua), and any additional arguments (exposed as `ARGV`). For example, this script increments one counter and also increments a second counter once the first exceeds five: -->
Lua スクリプトは Redis サーバー上でアトミックに実行され、値の読み取りやその結果に基づく分岐も行えます。`redis.NewScript` でスクリプトを一度定義し、その `Run` メソッドを呼び出して、クライアント、キー名（Lua では `KEYS` として公開）、追加の引数（`ARGV` として公開）を渡します。たとえば、このスクリプトは一方のカウンターをインクリメントし、その値が 5 を超えると、もう一方のカウンターもインクリメントします:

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
Redis スクリプトの書き方について詳しくは、[Redis Lua scripting documentation](https://redis.io/docs/latest/develop/programmability/eval-intro/) を参照してください。

<a name="pubsub"></a>
<!-- ## Pub / Sub -->
## Pub / Sub

<!-- Redis Pub / Sub lets one process broadcast messages to any number of listening processes. For example, a handler may publish an event when an order ships so every process subscribed to the `orders` channel receives it. `Publish` sends a string or bytes, so encode a struct as JSON first: -->
Redis Pub / Sub を使うと、1 つのプロセスから任意の数の待ち受け中のプロセスにメッセージをブロードキャストできます。たとえば、注文が発送されたときにハンドラーがイベントを発行すると、`orders` チャンネルを購読しているすべてのプロセスがそのイベントを受信します。`Publish` は文字列またはバイト列を送信するため、まず構造体を JSON にエンコードします:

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
`Subscribe` を呼び出すと専用の接続が開かれ、受信メッセージが Go のチャネルに配信されます。サブスクライバーは停止されるまで待ち受けを続けるため、Ctrl+C を押すとコンテキストが終了する [console command](console.md) の中で実行します:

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
各メッセージには次のフィールドがあります。

<!--
| Field | Holds |
| --- | --- |
| `Channel` | The channel the message was published on |
| `Pattern` | The pattern it matched for a pattern subscription, or an empty string |
| `Payload` | The message as published, as a string |
-->
| フィールド | 内容 |
| --- | --- |
| `Channel` | メッセージが発行されたチャンネル |
| `Pattern` | パターンサブスクリプションで一致したパターン、または空文字列 |
| `Payload` | パブリッシュされたメッセージをそのまま文字列として格納 |

<!-- You may pass several names to subscribe to multiple channels at once, as in `Subscribe(ctx, "orders", "refunds")`, or call `PSubscribe(ctx, "users.*")` to subscribe to every channel matching a glob pattern. Closing the subscription unsubscribes and closes its connection. -->
`Subscribe(ctx, "orders", "refunds")` のように複数の名前を渡して複数チャネルを同時に購読したり、`PSubscribe(ctx, "users.*")` を呼び出してglobパターンに一致するすべてのチャネルを購読したりできます。サブスクリプションを閉じると、購読を解除し、接続も閉じます。

<!-- If a subscription loses its connection, the client reconnects for you. Because Redis does not buffer messages while a subscriber is disconnected, messages published during a reconnect are lost. For guaranteed delivery, use a [queue](queues.md) instead. -->
サブスクリプションの接続が失われると、クライアントが再接続します。Redisは購読者が切断されている間のメッセージをバッファしないため、再接続中に発行されたメッセージは失われます。配信を保証するには [queue](queues.md) を使用してください。

<a name="blocking-commands"></a>
<!-- ## Blocking commands -->
## Blocking commands

<!-- A blocking command such as `BLPOP` waits until a value arrives. The command holds one of the client's pooled connections while it waits, so other requests keep running their commands on the pool's other connections, and you don't need to open a connection of your own. -->
`BLPOP` のようなブロッキングコマンドは、値が到着するまで待機します。待機中はクライアントのプール内の接続を1つ保持するため、ほかのリクエストはプール内の別の接続でコマンドを実行し続けることができ、自分で専用の接続を開く必要はありません。

<!-- For example, this worker waits up to 5 seconds for an item on the `uploads` list, returning the list name and the item, or `redis.Nil` on timeout: -->
たとえば、このワーカーは `uploads` リストに項目が届くまで最大 5 秒間待機し、リスト名と項目を返します。タイムアウトした場合は `redis.Nil` を返します。

```go
upload, err := redis.From(ctx).BLPop(ctx, 5*time.Second, "uploads").Result()
```

<!-- A blocking command waits for as long as you ask, even past the client's response timeout, and stops waiting when its context ends. -->
ブロッキングコマンドは、クライアントの応答タイムアウトを超えても、指定された時間だけ待機し、コンテキストが終了すると待機を停止します。

<a name="lost-connections"></a>
<!-- ## Lost connections -->
## Lost connections

<!-- When Redis restarts or fails over, the client automatically opens fresh connections for the commands that follow. A command whose connection fails is retried up to three times, including writes, so a write that reached Redis before the connection dropped may run twice. Where a double count would matter, prefer writes that are safe to repeat, such as `SET` over `INCR`. -->
Redisの再起動やフェイルオーバーが発生すると、クライアントは後続のコマンド向けに新しい接続を自動で開きます。接続が失敗したコマンドは書き込みも含めて最大3回再試行されるため、切断前にRedisへ届いた書き込みが2回実行される可能性があります。二重カウントが問題になる場合は、`INCR` より `SET` のような、繰り返しても安全な書き込みを優先してください。

<a name="adding-connections-at-runtime"></a>
<!-- ## Adding connections at runtime -->
## Adding connections at runtime

<!-- When a Redis connection's URL is not known until your application runs, such as a team's own server loaded from your database, you may add or replace connections with `Add` on `redis.Manager`. You can call it from handlers, console commands, or jobs: -->
データベースから読み込まれるチーム独自のサーバーなど、アプリケーションの実行時まで Redis 接続の URL がわからない場合は、`redis.Manager` の `Add` で接続を追加または置き換えることができます。ハンドラー、コンソールコマンド、ジョブから呼び出せます。

```go
redis.Manager(ctx).Add("team:"+team.Slug, config.RedisConnection{URL: team.RedisURL})

keys, err := redis.Connection(ctx, "team:"+team.Slug).DBSize(ctx).Result()
```

<!-- Later calls to `redis.Connection` use the new settings. A client you received earlier keeps talking to the old server until your application closes, and so do the cache and session stores. Adding a connection with the settings it already has keeps the existing client, so you may add a team's connection on every request that needs it without opening a new pool each time. Give each server its own connection name, because reusing one name for different servers opens a new pool whenever the settings change. -->
それ以降の `redis.Connection` の呼び出しでは、新しい設定が使用されます。以前に取得したクライアントは、アプリケーションが終了するまで古いサーバーと通信し続けます。キャッシュストアとセッションストアも同様です。既存の設定と同じ設定で接続を追加した場合は既存のクライアントが維持されるため、チームの接続が必要なリクエストごとにその接続を追加しても、毎回新しいプールを開く必要はありません。異なるサーバーに同じ名前を使い回すと、設定が変わるたびに新しいプールが開かれるため、サーバーごとに固有の接続名を付けてください。

<!-- Because added connections stay in memory until removed, be sure to call `Remove` when retiring dynamic connections, such as after you delete a team. `Remove` closes the connection's client, and any command still running on it fails: -->
追加した接続は削除するまでメモリに残るため、チームを削除した後など、動的な接続の使用を終了するときは、必ず `Remove` を呼び出してください。`Remove` は接続のクライアントを閉じ、そのクライアントでまだ実行中のコマンドはすべて失敗します。

```go
if err := redis.Manager(ctx).Remove("team:" + team.Slug); err != nil {
	return err
}
```
