<!-- # Sessions -->
# Sessions

<!--
- [Introduction](#introduction)
    - [Configuration](#configuration)
    - [The database session table](#the-database-session-table)
    - [Redis sessions](#redis-sessions)
- [Interacting with the session](#interacting-with-the-session)
    - [Retrieving data](#retrieving-data)
    - [Storing data](#storing-data)
    - [Flash data](#flash-data)
    - [Deleting data](#deleting-data)
    - [Regenerating the session ID](#regenerating-the-session-id)
- [Concurrent requests](#concurrent-requests)
- [Session stores of your own](#session-stores-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
    - [Configuration](#configuration)
    - [The database session table](#the-database-session-table)
    - [Redis sessions](#redis-sessions)
- [Interacting with the session](#interacting-with-the-session)
    - [Retrieving data](#retrieving-data)
    - [Storing data](#storing-data)
    - [Flash data](#flash-data)
    - [Deleting data](#deleting-data)
    - [Regenerating the session ID](#regenerating-the-session-id)
- [Concurrent requests](#concurrent-requests)
- [Session stores of your own](#session-stores-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Since HTTP is stateless, sessions provide a way to store information about a user across multiple requests. For example, a session keeps track of who is logged in, stores what is in a shopping cart, or carries a status message across a redirect. -->
HTTPはステートレスであるため、セッションは複数のリクエストにわたってユーザーに関する情報を保存する手段を提供します。たとえば、セッションは誰がログインしているかを追跡したり、ショッピングカートの中身を保存したり、リダイレクトをまたいでステータスメッセージを引き継いだりします。

<!-- Laravel's `StartSession` middleware loads the session before your handler runs and saves it afterward. Because the `web` [middleware group](middleware.md#middleware-groups) includes `StartSession`, every route in `routes/web.go` has a session. Routes in the `api` group don't start a session, because API clients identify themselves with each request. -->
Laravelの`StartSession`ミドルウェアは、ハンドラーの実行前にセッションを読み込み、実行後に保存します。`web`の[middleware group](middleware.md#middleware-groups)には`StartSession`が含まれるため、`routes/web.go`内のすべてのルートにセッションがあります。APIクライアントはリクエストごとに自身を識別するため、`api`グループのルートはセッションを開始しません。

<a name="configuration"></a>
<!-- ### Configuration -->
### Configuration

<!-- The `SESSION_DRIVER` environment variable configures where Laravel stores session data. New applications use the `database` driver, which is the right choice for most applications, because every server shares the same sessions and sessions survive deploys. Laravel includes these drivers: -->
`SESSION_DRIVER`環境変数は、Laravelがセッションデータを保存する場所を設定します。新しいアプリケーションは`database`ドライバーを使用します。すべてのサーバーが同じセッションを共有し、デプロイ後もセッションが維持されるため、これはほとんどのアプリケーションに適した選択肢です。Laravelには次のドライバーが含まれています。

<!--
| Driver | Where the data is kept |
| --- | --- |
| `cookie` | In an encrypted cookie in the user's browser. It needs no storage on the server, and it's the default when `SESSION_DRIVER` isn't set. |
| `file` | In files under `storage/framework/sessions`. |
| `database` | In a [table](#the-database-session-table) in the database that `DATABASE_URL` names. New applications select this driver in `.env.example`. |
| `redis` | In [Redis](#redis-sessions). |
| `memory` | In the process's memory, which Laravel clears when the server restarts. Tests use this driver. |
-->
| ドライバー | データの保存先 |
| --- | --- |
| `cookie` | ユーザーのブラウザ内の暗号化された Cookie に保存されます。サーバー上のストレージは不要で、`SESSION_DRIVER` が設定されていない場合のデフォルトです。 |
| `file` | `storage/framework/sessions` 配下のファイル内。 |
| `database` | `DATABASE_URL` が指定するデータベース内の [table](#the-database-session-table)。新しいアプリケーションでは、`.env.example` でこのドライバーが選択されています。 |
| `redis` | [Redis](#redis-sessions)内。 |
| `memory` | プロセスのメモリ内。サーバーの再起動時に Laravel が消去します。テストではこのドライバーを使用します。 |

<!-- The `cookie` driver works well as long as your sessions stay small. Browsers ignore cookies larger than 4 KB, and that limit includes any old input and validation errors flashed after a failed form, so a single long text field can overflow the cookie. A session past the limit fails the request. Use the `database` or `redis` driver if your sessions grow larger, if your application must be able to end a session from the server, or if your application runs on several servers, which can't share the `file` driver's disk. -->
`cookie` ドライバーは、セッションのサイズが小さい限り問題なく機能します。ブラウザーは 4 KB を超える Cookie を無視します。この制限には、フォームの処理が失敗した後にフラッシュデータとして保存される以前の入力値やバリデーションエラーも含まれるため、長いテキストフィールドが 1 つあるだけで Cookie の容量を超えることがあります。セッションが制限を超えると、リクエストは失敗します。セッションのサイズが大きくなる場合、アプリケーションでサーバー側からセッションを終了できる必要がある場合、または `file` ドライバーのディスクを共有できない複数のサーバーでアプリケーションを実行する場合は、`database` または `redis` ドライバーを使用してください。

<!-- You may configure the session with these environment variables. Laravel reads them once at startup into [`cfg.Session`](configuration.md#the-built-in-settings): -->
これらの環境変数でセッションを設定できます。Laravel は起動時に一度だけ、これらを [`cfg.Session`](configuration.md#the-built-in-settings) に読み込みます:

<!--
| Variable | Default | Purpose |
| --- | --- | --- |
| `SESSION_DRIVER` | `cookie` | Where session data is kept. |
| `SESSION_LIFETIME` | `120` | How many minutes an idle session lasts. |
| `SESSION_ENCRYPT` | `false` | Encrypt the data before it is stored. The `cookie` driver always encrypts. |
| `SESSION_DOMAIN` | none | The domain the cookie is sent to. Set it to `.example.com` to share a session across subdomains. |
| `SESSION_CONNECTION` | none | The `database` driver's [connection](database.md#using-more-than-one-database), or the `redis` driver's [connection](redis.md#connections), when it isn't the default one. |
| `SESSION_TABLE` | `sessions` | The `database` driver's table. |
-->
| 変数 | デフォルト | 用途 |
| --- | --- | --- |
| `SESSION_DRIVER` | `cookie` | セッションデータの保存場所。 |
| `SESSION_LIFETIME` | `120` | アイドル状態のセッションが持続する時間（分）。 |
| `SESSION_ENCRYPT` | `false` | 保存する前にデータを暗号化します。`cookie` ドライバーは常に暗号化します。 |
| `SESSION_DOMAIN` | なし | Cookie の送信先ドメイン。サブドメイン間でセッションを共有するには、`.example.com` に設定します。 |
| `SESSION_CONNECTION` | なし | デフォルトのものではない場合の、`database` ドライバーの [connection](database.md#using-more-than-one-database)、または `redis` ドライバーの [connection](redis.md#connections)。 |
| `SESSION_TABLE` | `sessions` | `database` ドライバーのテーブル。 |

<!-- The other `SESSION_` variables set the cookie's name and attributes, such as `SESSION_SECURE_COOKIE` and `SESSION_SAME_SITE`. Their defaults work for most applications, and the `config.Session` documentation describes each one. -->
その他の `SESSION_` 変数は、Cookie の名前や、`SESSION_SECURE_COOKIE`、`SESSION_SAME_SITE` などの属性を設定します。デフォルト値はほとんどのアプリケーションに適しており、それぞれの変数については `config.Session` のドキュメントで説明されています。

<a name="the-database-session-table"></a>
<!-- ### The database session table -->
### The database session table

<!-- The `database` driver stores sessions in a `sessions` table. New applications create this table in their first migration, alongside the `users` table. If your application doesn't have it yet, generate a migration: -->
`database` ドライバーは、`sessions` テーブルにセッションを保存します。新しいアプリケーションでは、最初のマイグレーションで `users` テーブルとともにこのテーブルを作成します。アプリケーションにまだこのテーブルがない場合は、マイグレーションを生成してください。

```shell
go run . make:migration create_sessions_table
```

<!-- Then replace the columns the migration starts with by the ones the driver reads and writes: -->
次に、マイグレーションに最初から含まれているカラムを、ドライバーが読み書きするカラムに置き換えます。

```go
// database/migrations/2026_11_10_000000_create_sessions_table.go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
)

func createSessionsTable(ctx context.Context) error {
	return schema.Create(ctx, "sessions", func(table *schema.Blueprint) {
		table.String("id").Primary()
		table.BigInteger("user_id").Nullable().Index()
		table.String("ip_address").Length(45).Nullable()
		table.Text("user_agent").Nullable()
		table.LongText("payload")
		table.Integer("last_activity").Index()
	})
}
```

<!-- Run `go run . migrate` to create the table, then select the driver: -->
`go run . migrate` を実行してテーブルを作成し、ドライバーを選択します。

```ini
SESSION_DRIVER=database
```

<!-- Each row also records the logged-in user's ID, and the time, IP address, and user agent of the session's latest request, so you may use the table to show users the devices they're logged in on. When a user [changes their password](authentication.md#changing-a-password), Laravel deletes their other sessions. Laravel also deletes sessions that have been idle longer than `SESSION_LIFETIME`, on about 1 request in 50 that a [lottery](lottery.md) picks, so you don't need to schedule a cleanup. -->
各行には、ログインしているユーザーの ID と、そのセッションの最新のリクエストの時刻、IP アドレス、ユーザーエージェントも記録されるため、このテーブルを使って、ユーザーがログインしているデバイスを表示できます。ユーザーが [changes their password](authentication.md#changing-a-password) すると、Laravel はそのユーザーの他のセッションを削除します。また、Laravel は、[lottery](lottery.md) が選ぶ約 50 リクエストに 1 回のリクエストで、`SESSION_LIFETIME` より長く使用されていないセッションを削除するため、クリーンアップをスケジュールする必要はありません。

<a name="redis-sessions"></a>
<!-- ### Redis sessions -->
### Redis sessions

<!-- The `redis` driver keeps each session in Redis, which every server shares, and Redis expires the sessions that go idle, so nothing has to clean them up. Set the driver: -->
`redis` ドライバーは、すべてのサーバーで共有する Redis に各セッションを保存します。使用されなくなったセッションは Redis が期限切れにするため、クリーンアップは不要です。ドライバーを設定してください。

```ini
SESSION_DRIVER=redis
```

<!-- Sessions go on the `default` [Redis connection](redis.md#connections). The cache's [Redis store](cache.md#the-redis-store) uses another Redis database, so clearing the cache keeps your visitors signed in. -->
セッションは `default` [Redis connection](redis.md#connections) に保存されます。キャッシュの [Redis store](cache.md#the-redis-store) は別の Redis データベースを使用するため、キャッシュをクリアしても訪問者のログイン状態は維持されます。

<a name="interacting-with-the-session"></a>
<!-- ## Interacting with the session -->
## Interacting with the session

<!-- A handler reads the session from the request. This one stores the language a visitor picks, and the next request reads it back: -->
ハンドラーはリクエストからセッションを読み取ります。このハンドラーは訪問者が選択した言語を保存し、次のリクエストでそれを読み取ります。

```go
package locale

import (
	"github.com/laravel/go-framework/session"
	"github.com/laravel/go-framework/web"
)

func Update(r *web.Request) *web.Response {
	r.Session().Put("locale", r.String("locale"))

	return web.Back()
}

func Show(r *web.Request) *web.Response {
	locale, ok := session.Value[string](r.Session(), "locale")
	if !ok {
		locale = "en"
	}

	return web.JSON(map[string]string{"locale": locale})
}
```

<!-- `r.Session()` panics on a route outside the `web` group, which has no session. Middleware that runs on both kinds of routes may check `r.HasSession()` first. -->
`r.Session()` は、セッションを持たない `web` グループ外のルートではパニックを起こします。両方の種類のルートで実行されるミドルウェアでは、先に `r.HasSession()` を確認できます。

<a name="retrieving-data"></a>
<!-- ### Retrieving data -->
### Retrieving data

<!-- The session keeps its data as JSON, so a value you read has the type JSON gave it: a number you stored as an `int` comes back as a `float64`, and a struct comes back as a map. `session.Value` converts the value back to the type you ask for, and reports `false` when the key is missing or holds something else: -->
セッションはデータを JSON として保持するため、読み取った値は JSON によって与えられた型になります。`int` として保存した数値は `float64` として返され、構造体はマップとして返されます。`session.Value` は値を指定した型に変換し直し、キーが存在しない場合や別のものが格納されている場合は `false` を返します。

```go
visits, ok := session.Value[int](r.Session(), "visits")

cart, ok := session.Value[store.Cart](r.Session(), "cart")
```

<!-- `Get` returns the value with its JSON type, or `nil` when there is none, which is enough for a string you only print: -->
`Get` は JSON の型のまま値を返し、値がない場合は `nil` を返します。表示するだけの文字列であれば、これで十分です。

```go
s := r.Session()

s.Get("status")    // any
s.Has("status")    // true when the key holds a value other than nil
s.Exists("status") // true when the key is present, even when its value is nil
s.All()            // a copy of everything in the session
```

<!-- You may use "dot" notation to read nested values, so `"cart.items"` reads the `items` key of the `cart` map. -->
「ドット」記法を使ってネストされた値を読み取れます。したがって、`"cart.items"` は `cart` マップの `items` キーを読み取ります。

<!-- To retrieve a value and remove it from the session in one step, such as a value you only use once, call `Pull`: -->
一度しか使わない値などを取得すると同時にセッションから削除するには、`Pull` を呼び出します。

```go
intended, _ := r.Session().Pull("url.intended").(string)
```

<a name="storing-data"></a>
<!-- ### Storing data -->
### Storing data

<!-- To store a value in the session, call `Put` with a key and the value. The value stays until you remove it or the session expires: -->
セッションに値を保存するには、キーと値を指定して `Put` を呼び出します。値は、削除するかセッションの有効期限が切れるまで保持されます。

```go
r.Session().Put("locale", "fr")
r.Session().Put("cart.items", []string{"keyboard", "mouse"})
```

<!-- The session stores values as JSON, so store strings, numbers, booleans, slices, maps, and structs with exported fields. `Put` stores a copy, so changing a slice after you store it leaves the session alone until you `Put` it again. -->
セッションは値を JSON として保存するため、文字列、数値、真偽値、スライス、マップ、およびエクスポートされたフィールドを持つ構造体を保存してください。`Put` はコピーを保存するため、保存後にスライスを変更しても、再び `Put` するまでセッションには影響しません。

<!-- Keep the session small. Laravel loads and saves the whole session with every request, so data that belongs in your database should stay there. -->
セッションは小さく保ってください。Laravel はリクエストごとにセッション全体を読み込んで保存するため、データベースに置くべきデータはデータベースに保持してください。

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- Sometimes you only want to store a value for the next request, such as a confirmation banner after a form submission. The `Flash` method stores a value for the current request and the next one, after which Laravel deletes it: -->
フォーム送信後の確認バナーなど、次のリクエストのためだけに値を保存したい場合があります。`Flash` メソッドは、現在のリクエストと次のリクエストの間、値を保存し、その後 Laravel が削除します。

```go
package posts

import "github.com/laravel/go-framework/web"

func Store(r *web.Request) *web.Response {
	// Create the post...

	r.Session().Flash("status", "Post published!")

	return web.Redirect("/posts")
}
```

<!-- On the next request, read the flashed message with `Get` or `session.Value`, as you would read a value you stored with `Put`. You may also flash data as part of the redirect, with [`With`](responses.md#redirecting-with-flashed-session-data): -->
次のリクエストでは、`Put` で保存した値を読み取るのと同じように、`Get` または `session.Value` でフラッシュメッセージを読み取ります。[`With`](responses.md#redirecting-with-flashed-session-data) を使って、リダイレクトの一部としてデータをフラッシュすることもできます。

```go
return web.Redirect("/posts").With("status", "Post published!")
```

<!-- To keep all of the flash data for another request, use `Reflash`. To keep only some of it, use `Keep`. To flash data for the current request only, use `Now`: -->
すべてのフラッシュデータをさらに次のリクエストまで保持するには、`Reflash` を使います。一部だけを保持するには、`Keep` を使います。現在のリクエストだけでデータをフラッシュするには、`Now` を使います。

```go
s := r.Session()

s.Reflash()
s.Keep("status", "error")

s.Now("status", "Post published!")
```

<!-- The input that a failed form [flashes](responses.md#redirecting-with-flashed-session-data) is flash data too. The [requests guide](requests.md#old-input) shows how the next page reads it. -->
失敗したフォームが [flashes](responses.md#redirecting-with-flashed-session-data) 入力もフラッシュデータです。[requests guide](requests.md#old-input) では、次のページでそれを読み取る方法を示しています。

<a name="deleting-data"></a>
<!-- ### Deleting data -->
### Deleting data

<!-- `Forget` removes the keys you name, and `Flush` removes all of the session's data. `Flush` keeps the [CSRF token](csrf.md), so the forms the visitor has open still submit: -->
`Forget` は指定したキーを削除し、`Flush` はセッションのすべてのデータを削除します。`Flush` は [CSRF token](csrf.md) を保持するため、訪問者が開いているフォームは引き続き送信できます。

```go
r.Session().Forget("coupon", "cart.items")

r.Session().Flush()
```

<a name="regenerating-the-session-id"></a>
<!-- ### Regenerating the session ID -->
### Regenerating the session ID

<!-- Give the session a new ID when a visitor signs in, so that an attacker who planted a session ID in the visitor's browser can't use it. [Authentication](authentication.md) does this for you when users log in. If you write your own login, call `Regenerate`. It keeps the session's data under the new ID: -->
訪問者がサインインしたときにセッションに新しい ID を割り当て、訪問者のブラウザにセッション ID を仕込んだ攻撃者がその ID を使用できないようにします。[Authentication](authentication.md) は、ユーザーのログイン時にこれを自動で行います。独自のログイン処理を実装する場合は、`Regenerate` を呼び出してください。セッションのデータは新しい ID の下で保持されます。

```go
r.Session().Regenerate()
```

<!-- When a visitor signs out, `Invalidate` removes the session's data and gives it a new ID. Authentication's `auth.Logout` calls it for you: -->
訪問者がサインアウトするとき、`Invalidate` はセッションのデータを削除し、新しい ID を割り当てます。認証の `auth.Logout` がこれを自動で呼び出します。

```go
r.Session().Invalidate()
```

<!-- Both methods also give the session a new CSRF token. With a server-side driver, such as `database`, the old ID stops working. The `cookie` driver keeps no data on the server, so a copy of an old session cookie keeps working until it expires. Use a server-side store when signing out must end the session everywhere. -->
どちらのメソッドも、セッションに新しい CSRF トークンを割り当てます。`database` などのサーバー側ドライバーでは、古い ID は使えなくなります。`cookie` ドライバーはサーバーにデータを保持しないため、古いセッション Cookie のコピーは有効期限が切れるまで使い続けられます。サインアウト時にすべての場所でセッションを終了する必要がある場合は、サーバー側のストアを使用してください。

<a name="concurrent-requests"></a>
<!-- ## Concurrent requests -->
## Concurrent requests

<!-- Each request reads the session when it starts and saves the whole session when it finishes. When two requests for the same session overlap, such as a page's parallel API calls, the request that finishes last overwrites the other's changes. Keep data that overlapping requests change, such as a shopping cart, in your database. -->
各リクエストは開始時にセッションを読み込み、終了時にセッション全体を保存します。ページからの並列 API 呼び出しなど、同じセッションに対する 2 つのリクエストが重なると、最後に終了したリクエストがもう一方の変更を上書きします。ショッピングカートなど、重なり合うリクエストが変更するデータは、データベースに保存してください。

<a name="session-stores-of-your-own"></a>
<!-- ## Session stores of your own -->
## Session stores of your own

<!-- To keep sessions somewhere the built-in drivers don't cover, such as DynamoDB, implement `session.Store`. A store reads, writes, and removes one session's data by its ID, and never needs to understand the data: -->
DynamoDB など、組み込みドライバーが対応していない場所にセッションを保存するには、`session.Store` を実装します。ストアは ID を使って 1 つのセッションのデータを読み込み、書き込み、削除します。データの内容を理解する必要はありません。

```go
package sessions

import (
	"context"
	"time"

	"github.com/laravel/go-framework/session"

	"app/store"
)

// A DynamoStore keeps sessions in a DynamoDB table.
type DynamoStore struct {
	Lifetime time.Duration
}

func (s DynamoStore) Read(ctx context.Context, id string) ([]byte, error) {
	return store.DynamoGet(ctx, "session:"+id)
}

func (s DynamoStore) Write(ctx context.Context, id string, payload []byte, write session.Write) error {
	if write.Existing {
		// A conditional write that fails when the item is gone...
		return store.DynamoPutIfExists(ctx, "session:"+id, payload, s.Lifetime)
	}

	return store.DynamoPut(ctx, "session:"+id, payload, s.Lifetime)
}

func (s DynamoStore) Destroy(ctx context.Context, id string) error {
	return store.DynamoDelete(ctx, "session:"+id)
}
```

<!-- Here, the `store` functions stand for your own DynamoDB code. Each method receives the request's context, so that code may reach a DynamoDB client in your [services](handlers.md#handlers-with-dependencies) with `services.From(ctx)`. -->
ここで、`store` 関数は独自の DynamoDB コードを表しています。各メソッドはリクエストのコンテキストを受け取るため、そのコードから `services.From(ctx)` を使って [services](handlers.md#handlers-with-dependencies) 内の DynamoDB クライアントにアクセスできます。

<!-- `Read` returns `nil` and no error when it has no session with that ID or the session has expired. The store is responsible for expiring sessions. Laravel calls `Write` with every request, so if you set the lifetime on each write, the session expires once it has been idle that long. -->
`Read` は、その ID のセッションが存在しない場合、またはセッションの有効期限が切れている場合、`nil` を返し、エラーは返しません。セッションの有効期限を管理するのはストアの責任です。Laravel はリクエストごとに `Write` を呼び出すため、書き込みのたびに有効期間を設定すると、その期間だけセッションが使用されなかった時点で有効期限が切れます。

<!-- When `write.Existing` is `true`, store the payload only if the session is still there, as `store.DynamoPutIfExists` does above. Another request may have signed the visitor out since this one started, and an unconditional write would bring the signed-out session back. `session.Write` also carries the client's IP address, user agent, and user ID, for a store that keeps them. -->
`write.Existing` が `true` の場合は、上記の `store.DynamoPutIfExists` と同様に、セッションがまだ存在する場合にのみペイロードを保存してください。このリクエストの開始後に、別のリクエストが訪問者をサインアウトさせている可能性があり、無条件に書き込むとサインアウト済みのセッションが復活してしまいます。`session.Write` には、クライアントの IP アドレス、ユーザーエージェント、ユーザー ID も含まれており、これらを保存するストアで利用できます。

<!-- Register the store by replacing the `StartSession` middleware in your application's [`Middleware` option](middleware.md#customizing-the-defaults), in `bootstrap/app.go`: -->
`bootstrap/app.go` にあるアプリケーションの [`Middleware` option](middleware.md#customizing-the-defaults) で `StartSession` ミドルウェアを置き換えて、ストアを登録します。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.StartSession{
		Store: sessions.DynamoStore{Lifetime: cfg.Session.Lifetime},
	})
},
```

<!-- Once `StartSession` has a store of its own, `SESSION_DRIVER` may name it, as in `SESSION_DRIVER=dynamodb`. When `SESSION_ENCRYPT` is `true`, Laravel encrypts the payload before it reaches your store. A store that can't expire sessions by itself may also implement `session.GarbageCollector`, and one that keeps user IDs may implement `session.UserSessions`, so a password change ends the user's other sessions. -->
`StartSession` に独自のストアを設定すると、`SESSION_DRIVER=dynamodb` のように `SESSION_DRIVER` でその名前を指定できます。`SESSION_ENCRYPT` が `true` の場合、Laravel はストアに渡す前にペイロードを暗号化します。セッションの有効期限を自力で管理できないストアは `session.GarbageCollector` も実装できます。また、ユーザー ID を保存するストアは `session.UserSessions` を実装することで、パスワードの変更時にそのユーザーの他のセッションを終了させることができます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- The [test client](testing.md) keeps its cookies between requests, as a browser does, so one test can follow a session across several requests. `AssertSessionHas` and `AssertSessionMissing` check the session as the request left it, flash data included: -->
[test client](testing.md) はブラウザーと同様にリクエスト間で Cookie を保持するため、1 つのテストで複数のリクエストにわたってセッションを追跡できます。`AssertSessionHas` と `AssertSessionMissing` は、フラッシュデータも含め、リクエスト終了時の状態のセッションを確認します。

```go
package feature_test

import (
	"net/url"
	"testing"

	"app/tests"
)

func TestPublishingAPostFlashesAStatus(t *testing.T) {
	client := tests.New(t)

	client.Post("/posts", url.Values{"title": {"Hello"}}).
		AssertRedirect("/posts").
		AssertSessionHas("status", "Post published!")

	client.Get("/posts").AssertSee("Post published!")
	client.Get("/posts").AssertDontSee("Post published!")
}
```

<!-- To start a request with data already in the session, such as a coupon that an earlier page stored, call `WithSession`. The client's next requests carry that session: -->
前のページで保存されたクーポンなど、セッションにすでにデータがある状態でリクエストを開始するには、`WithSession` を呼び出します。クライアントの以降のリクエストは、そのセッションを引き継ぎます:

```go
func TestPlacingAnOrderUsesTheCoupon(t *testing.T) {
	client := tests.New(t)

	client.WithSession(map[string]any{"coupon": "WELCOME10"}).
		Post("/orders", url.Values{"product": {"42"}}).
		AssertSessionHas("status", "Order placed!").
		AssertSessionMissing("coupon")
}
```

<!-- Tests keep sessions in memory, and each call to `tests.New` builds a new application, so tests share no sessions. `WithSession` needs a session store, so it fails a test whose configuration sets `SESSION_DRIVER` to `cookie`. -->
テストではセッションをメモリ内に保持し、`tests.New` を呼び出すたびに新しいアプリケーションが構築されるため、テスト間でセッションは共有されません。`WithSession` にはセッションストアが必要なため、設定で `SESSION_DRIVER` が `cookie` に設定されているテストは失敗します。
