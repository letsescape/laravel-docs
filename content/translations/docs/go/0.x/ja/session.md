<!-- # Sessions -->
# Sessions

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
- [Session stores of your own](#session-stores-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Since HTTP is stateless, sessions provide a way to store information about a user across multiple requests. For example, sessions keep track of who is logged in, store the color theme a user selected, or carry a status message across a redirect. -->
HTTPは状態を持たないため、セッションを使うと複数のリクエストにわたってユーザー情報を保存できます。たとえばログイン中のユーザーを追跡したり、選択した配色テーマを保存したり、リダイレクトをまたいでステータスメッセージを渡したりできます。

<!-- Laravel's `StartSession` middleware loads the session at the beginning of each request and saves it when the response is sent. Because the `web` [middleware group](middleware.md#middleware-groups) includes `StartSession`, every route in `routes/web.go` automatically has access to the session. Routes in `routes/api.go` are stateless by default. -->
Laravelの`StartSession`ミドルウェアは、各リクエストの開始時にセッションを読み込み、レスポンスの送信時に保存します。`web`の[middleware group](middleware.md#middleware-groups)には`StartSession`が含まれているため、`routes/web.go`のすべてのルートは自動的にセッションにアクセスできます。`routes/api.go`のルートはデフォルトでステートレスです。

<a name="configuration"></a>
<!-- ### Configuration -->
### Configuration

<!-- The `SESSION_DRIVER` environment variable configures where Laravel stores session data. New applications use the `database` driver, which is the right choice for most applications because every server shares the same sessions and sessions survive deploys. -->
`SESSION_DRIVER`環境変数でLaravelのセッションデータの保存先を設定します。新しいアプリケーションは`database`ドライバーを使います。すべてのサーバーでセッションを共有でき、デプロイ後も保持されるため、ほとんどのアプリケーションに適しています。

<!-- Laravel includes several built-in session drivers: -->
Laravelには複数のセッションドライバーが組み込まれています。

<!--
- `database` stores sessions in a [table](#the-database-session-table) in your database.
- `redis` stores sessions in [Redis / Valkey](#redis-sessions).
- `file` stores sessions on disk in `storage/framework/sessions`.
- `cookie` stores the session in an encrypted cookie, requiring no server-side storage. It's the default when `SESSION_DRIVER` isn't set.
- `memory` stores sessions in memory and clears them when the server restarts, making it ideal for tests.
-->
- `database`はデータベースの[table](#the-database-session-table)にセッションを保存します。
- `redis`は[Redis / Valkey](#redis-sessions)にセッションを保存します。
- `file`はディスク上の`storage/framework/sessions`にセッションを保存します。
- `cookie`は暗号化されたクッキーにセッションを保存するため、サーバー側のストレージは不要です。`SESSION_DRIVER`が未設定の場合のデフォルトです。
- `memory`はメモリにセッションを保存し、サーバーの再起動時に消去するため、テストに適しています。

<!-- Sessions expire after `SESSION_LIFETIME` minutes of inactivity (120 minutes by default). The `cookie` driver always encrypts session data. To encrypt session data stored by the other drivers as well, set `SESSION_ENCRYPT=true`: -->
セッションは`SESSION_LIFETIME`分（デフォルト120分）間操作がないと失効します。`cookie`ドライバーは常にセッションデータを暗号化します。他のドライバーが保存するセッションデータも暗号化するには、`SESSION_ENCRYPT=true`を設定してください。

```ini
SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_ENCRYPT=false
```

<!-- You may customize the session cookie itself using these environment variables, though the defaults work well for most applications: -->
次の環境変数でセッションクッキー自体をカスタマイズできますが、デフォルト値はほとんどのアプリケーションに適しています。

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `SESSION_COOKIE` | The cookie's name | the app's name, as `laravel_session` |
| `SESSION_DOMAIN` | The cookie's `Domain` | none |
| `SESSION_SECURE_COOKIE` | Whether the cookie is sent only over HTTPS | when the request arrived over HTTPS |
| `SESSION_SAME_SITE` | The cookie's `SameSite` | `lax` |
| `SESSION_EXPIRE_ON_CLOSE` | Whether the session ends when the browser closes | `false` |
-->
| 変数 | 設定項目 | デフォルト |
| --- | --- | --- |
| `SESSION_COOKIE` | Cookie の名前 | アプリ名（`laravel_session` 形式） |
| `SESSION_DOMAIN` | Cookie の `Domain` | なし |
| `SESSION_SECURE_COOKIE` | Cookie を HTTPS 経由でのみ送信するかどうか | リクエストが HTTPS 経由で届いた場合 |
| `SESSION_SAME_SITE` | Cookie の `SameSite` | `lax` |
| `SESSION_EXPIRE_ON_CLOSE` | ブラウザを閉じたときにセッションを終了するかどうか | `false` |

<!-- The `cookie` driver works well as long as your sessions stay small. Browsers ignore cookies larger than 4 KB, and that limit includes any old input and validation errors flashed after a failed form submission, so a single long text field can overflow the cookie. In debug mode and in tests, a session that exceeds the cookie size limit fails the request. If you run into this limit, store less in the session or switch to the `database` or `redis` driver. -->
`cookie`ドライバーはセッションを小さく保てる限り問題なく使えます。ブラウザーは4KBを超えるクッキーを無視します。この制限にはフォーム送信の失敗後にフラッシュされた以前の入力やバリデーションエラーも含まれるため、長いテキストフィールド1つだけで上限を超える場合があります。デバッグモードやテストでは、セッションがクッキーのサイズ制限を超えるとリクエストが失敗します。この制限に達する場合は、保存する量を減らすか`database`または`redis`ドライバーに切り替えてください。

<a name="the-database-session-table"></a>
<!-- ### The database session table -->
### The database session table

<!-- The `database` driver stores sessions in a `sessions` table. New applications include a migration that creates this table. If your application doesn't have it yet, generate a [migration](migrations.md), which `make:migration` also adds to the `All` list in `database/migrations/migrations.go`: -->
`database`ドライバはセッションを`sessions`テーブルに保存します。新しいアプリケーションには、このテーブルを作成するマイグレーションが含まれています。アプリケーションにまだマイグレーションがない場合は、[migration](migrations.md)を生成してください。`make:migration`はこれを`database/migrations/migrations.go`の`All`リストにも追加します。

```shell
laravel make:migration create_sessions_table
```

<!-- Then call `session.CreateTable(ctx)` in the migration to create the `sessions` table with the columns the `database` driver expects: -->
続いてマイグレーションで`session.CreateTable(ctx)`を呼び出し、`database`ドライバーが必要とするカラムを備えた`sessions`テーブルを作成してください。

```go
// database/migrations/2026_01_01_000000_create_sessions_table.go
package migrations

import (
	"context"

	"go.laravel.com/session"
)

func createSessionsTable(ctx context.Context) error {
	return session.CreateTable(ctx)
}
```

<!-- The helper defines `user_id` with `table.ForeignID("user_id").Nullable().Index()`, matching the default `users.id` type without adding a foreign key constraint. If your users use UUIDs as primary keys, create the table with `schema.Create` and define `user_id` with `table.UUID("user_id")` instead. Each row records the signed-in user's ID, IP address, and user agent from the session's most recent request, which makes it possible to display a list of active devices to your users. -->
このヘルパは、外部キー制約を追加せずに、デフォルトの `users.id` 型に合わせて `user_id` を `table.ForeignID("user_id").Nullable().Index()` で定義します。ユーザーの主キーに UUID を使用している場合は、代わりに `schema.Create` でテーブルを作成し、`user_id` を `table.UUID("user_id")` で定義してください。各行には、セッションの直近のリクエストから、サインインしたユーザーの ID、IP アドレス、ユーザーエージェントが記録されます。これにより、ユーザーにアクティブなデバイスの一覧を表示できます。

<!-- By default, the `database` driver uses your default [database connection](database.md#configuration) and a table named `sessions`. To use a [different connection](database.md#using-more-than-one-database) or table name, set `SESSION_CONNECTION` or `SESSION_TABLE`. -->
デフォルトで`database`ドライバーは既定の[database connection](database.md#configuration)と`sessions`というテーブルを使います。[different connection](database.md#using-more-than-one-database)や別のテーブル名を使う場合は、`SESSION_CONNECTION`または`SESSION_TABLE`を設定してください。

<!-- You don't need to schedule a cleanup job, because Laravel automatically deletes expired rows on 2 out of every 100 requests using a [lottery](lottery.md). To customize these cleanup odds, set `cfg.Session.Lottery` in your options' [`Configure` function](configuration.md#changing-laravels-configuration) in `bootstrap/app.go`: -->
Laravelは[lottery](lottery.md)を使い、100回のリクエストのうち2回、期限切れの行を自動削除するため、クリーンアップジョブのスケジュール設定は不要です。この確率を変更するには、`bootstrap/app.go`にあるオプションの[`Configure` function](configuration.md#changing-laravels-configuration)で`cfg.Session.Lottery`を設定してください。

```go
import (
	"go.laravel.com/config"
	"go.laravel.com/lottery"
)

func configure(cfg *config.Config, env *config.Env) {
	cfg.Session.Lottery = lottery.Odds(1, 50)
}
```

<a name="redis-sessions"></a>
<!-- ### Redis sessions -->
### Redis sessions

<!-- To store sessions in Redis, select the `redis` driver in your `.env` file: -->
Redisにセッションを保存するには、`.env`ファイルで`redis`ドライバーを選択してください。

```ini
SESSION_DRIVER=redis
```

<!-- The driver uses your `default` [Redis connection](redis.md#configuration), which reads `REDIS_URL`, or the connection named by `SESSION_CONNECTION`. Redis expires idle sessions automatically, and sessions use a separate Redis database from your [cache](cache.md#the-redis-store) by default so clearing your cache doesn't sign users out. -->
このドライバーは、`REDIS_URL`を読み取る`default`の[Redis connection](redis.md#configuration)、または`SESSION_CONNECTION`で指定した接続を使います。Redisはアイドル状態のセッションを自動的に失効させます。デフォルトでセッションは[cache](cache.md#the-redis-store)とは別のRedisデータベースを使うため、キャッシュを消去してもユーザーはログアウトされません。

<a name="interacting-with-the-session"></a>
<!-- ## Interacting with the session -->
## Interacting with the session

<!-- To read or write session data in a handler, call `r.Session()` on the request. The `Value` method reads an item as the type you name in brackets and tells you whether it succeeded. For example, this handler reads the user's preferred theme as a string and uses the light theme if `ok` is `false`: -->
ハンドラでセッションデータを読み書きするには、リクエストに対して `r.Session()` を呼び出します。`Value` メソッドは、角括弧内に指定した型でアイテムを読み取り、成功したかどうかを返します。たとえば、次のハンドラはユーザーが選択したテーマを文字列として読み取り、`ok` が `false` の場合はライトテーマを使用します。

```go
package settings

import (
	"fmt"

	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	theme, ok := r.Session().Value[string]("theme")
	if !ok {
		theme = "light"
	}

	return web.Text(fmt.Sprintf("You're using the %s theme", theme))
}
```

<!-- Route middleware may call `r.Session()` as well. Calling `r.Session()` on a route that doesn't run `StartSession` (like an `api` route) panics, and the request fails with a server error. If your middleware runs on routes that might not have a session, check `r.HasSession()` first. -->
ルートミドルウェアでも `r.Session()` を呼び出せます。`StartSession` を実行しないルート（`api` ルートなど）で `r.Session()` を呼び出すとパニックが発生し、リクエストはサーバーエラーで失敗します。セッションがない可能性のあるルートでミドルウェアを実行する場合は、まず `r.HasSession()` を確認してください。

<!--
> [!NOTE]
> Laravel saves the session after your handler returns and before it sends the response. If you return a [streamed response](responses.md#streamed-responses), make any session changes in the handler before returning `web.Stream`, because Laravel calls the stream's function after the session is saved.
-->
> [!NOTE]
> Laravel は、ハンドラーが戻った後、レスポンスを送信する前にセッションを保存します。[streamed response](responses.md#streamed-responses) を返す場合は、`web.Stream` を返す前にハンドラー内でセッションへの変更をすべて行ってください。Laravel はセッションの保存後にストリームの関数を呼び出すためです。

<a name="retrieving-data"></a>
<!-- ### Retrieving data -->
### Retrieving data

<!-- The second result of `Value` is `false` if the key is missing, holds `nil`, or can't be converted to the requested type. You may use "dot" notation to read a nested value: -->
キーが存在しない場合、`nil` を保持している場合、または要求された型に変換できない場合、`Value` の2つ目の戻り値は `false` になります。ネストされた値を読み取るには、「ドット」記法を使用できます。

```go
locale, ok := r.Session().Value[string]("settings.locale")
```

<!-- If you only check `ok` to supply a default, use `ValueOr` instead. Go infers the type from the default, so you can shorten the theme example above to one line: -->
デフォルト値を指定するためだけに `ok` を確認している場合は、代わりに `ValueOr` を使用してください。Go はデフォルト値から型を推論するため、上記のテーマの例を1行に短縮できます。

```go
theme := r.Session().ValueOr("theme", "light")
```

<!-- `ValueOr` returns the default only when `Value` would report `false` for `ok`. For example, if the user turned off compact mode, this call returns the stored `false` even though the default is `true`: -->
`ValueOr` がデフォルト値を返すのは、`Value` が `ok` について `false` を返す場合だけです。たとえば、ユーザーがコンパクトモードをオフにした場合、この呼び出しはデフォルト値が `true` であっても、保存されている `false` を返します。

```go
compact := r.Session().ValueOr("settings.compact", true)
```

<!-- The session stores its data as JSON. The `Get` method returns the item as JSON decoded it, or `nil` when it's missing. A number you stored as an `int` comes back from `Get` as a `float64`, and a struct comes back as a `map[string]any`: -->
セッションはデータを JSON として保存します。`Get` メソッドは、JSON からデコードされた状態のアイテムを返し、アイテムが存在しない場合は `nil` を返します。`int` として保存した数値は `Get` から `float64` として返され、構造体は `map[string]any` として返されます。

```go
status := r.Session().Get("status")
```

<!-- To check whether an item is present and not `nil`, use `Has`. To check whether a key exists even if its value is `nil`, use `Exists`: -->
項目が存在し、`nil`でないことを確認するには`Has`を使います。値が`nil`でもキーが存在するかを確認するには`Exists`を使ってください。

```go
if r.Session().Has("settings") {
	// ...
}

if r.Session().Exists("settings") {
	// ...
}
```

<!-- To retrieve a typed item and remove it from the session in one step, use `Pull`. Like `Value`, it converts the stored value into the type you name in brackets and returns `false` if the key is missing or doesn't fit. To retrieve a copy of every item in the session as a map, use `All`: -->
型付きの項目を取得すると同時にセッションから削除するには、`Pull`を使います。`Value`と同様に保存値を角括弧で指定した型に変換し、キーが存在しない場合や型が合わない場合は`false`を返します。セッション内の全項目のコピーをマップとして取得するには`All`を使ってください。

```go
coupon, ok := r.Session().Pull[string]("coupon")

data := r.Session().All()
```

<a name="storing-data"></a>
<!-- ### Storing data -->
### Storing data

<!-- To store an item in the session, call `Put` with a key and any value that JSON can encode, such as a string, a number, a slice, a map, or a struct with exported fields: -->
セッションに項目を保存するには、キーとJSONにエンコードできる値を`Put`に渡してください。文字列、数値、スライス、マップ、公開フィールドを持つ構造体などを使用できます。

```go
r.Session().Put("theme", "dark")
```

<!-- You may also use "dot" notation to store nested values. Laravel creates the nested JSON object automatically, so you may later read it back into a struct with `Value`: -->
「ドット」記法でネストした値を保存することもできます。LaravelがネストしたJSONオブジェクトを自動作成するため、後から`Value`で構造体に読み込めます。

```go
type Settings struct {
	Theme  string `json:"theme"`
	Locale string `json:"locale"`
}

r.Session().Put("settings.theme", "dark")
r.Session().Put("settings.locale", "fr")

settings, ok := r.Session().Value[Settings]("settings")
```

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- Sometimes you only want to store an item in the session for the next request, like a confirmation banner after a form submission. The `Flash` method stores a value for the current request and the next request, after which Laravel deletes it: -->
フォーム送信後の確認バナーのように、次のリクエストまでの間だけセッションに項目を保存したい場合があります。`Flash` メソッドは、現在のリクエストと次のリクエストの間、値を保存し、その後 Laravel が削除します。

```go
package posts

import "go.laravel.com/web"

func Store(r *web.Request) *web.Response {
	// Create the post...

	r.Session().Flash("status", "Post published!")

	return web.Redirect("/posts")
}
```

<!-- On the next request, read the flashed value with `r.Session().Value[string]("status")`. You may also flash data directly on a redirect with [`With`](responses.md#redirecting-with-flashed-session-data): -->
次のリクエストでは`r.Session().Value[string]("status")`でフラッシュ値を読み取ります。[`With`](responses.md#redirecting-with-flashed-session-data)を使い、リダイレクトに直接データをフラッシュすることもできます。

```go
return web.Redirect("/posts").With("status", "Post published!")
```

<!-- If you need to keep flash data around for an additional request, call `Reflash` to keep all flashed items, or `Keep` to preserve only specific keys: -->
フラッシュデータをさらに1回のリクエストまで保持するには、`Reflash`ですべてのフラッシュ項目を保持するか、`Keep`で特定のキーだけを保持してください。

```go
r.Session().Reflash()
r.Session().Keep("status", "error")
```

<!-- To flash an item for the current request only, use `Now`: -->
現在のリクエストに対してだけ項目をフラッシュするには、`Now`を使ってください。

```go
r.Session().Now("status", "Post published!")
```

<a name="deleting-data"></a>
<!-- ### Deleting data -->
### Deleting data

<!-- To remove items from the session, pass their keys to `Forget`. To clear all data from the session at once, call `Flush`. Calling `Flush` preserves the session's [CSRF token](csrf.md), so forms the user already has open can still be submitted: -->
セッションから項目を削除するには、そのキーを`Forget`に渡します。すべてのデータを一度に消去するには`Flush`を呼び出してください。`Flush`はセッションの[CSRF token](csrf.md)を保持するため、ユーザーがすでに開いているフォームも引き続き送信できます。

```go
r.Session().Forget("coupon")

r.Session().Flush()
```

<a name="regenerating-the-session-id"></a>
<!-- ### Regenerating the session ID -->
### Regenerating the session ID

<!-- Regenerating the session ID prevents attackers from exploiting a session fixation attack by planting a known session ID in a user's browser before they log in. Laravel's [authentication](authentication.md) regenerates the session ID automatically when a user logs in, but if you build a custom login flow, call `Regenerate`. Your existing session data is preserved under the new ID: -->
セッションIDを再生成すると、ログイン前のユーザーのブラウザーに既知のセッションIDを仕込むセッション固定攻撃を防げます。Laravelの[authentication](authentication.md)はログイン時にセッションIDを自動再生成しますが、独自のログインフローでは`Regenerate`を呼び出してください。既存のセッションデータは新しいIDで保持されます。

```go
r.Session().Regenerate()
```

<!-- When a user logs out, call `Invalidate` to clear all session data and generate a new session ID in one step. If you're using Laravel's built-in authentication, [`auth.Logout`](authentication.md#logging-out) already calls `Invalidate` for you: -->
ユーザーのログアウト時は`Invalidate`を呼び、全セッションデータの消去と新しいセッションIDの生成を一度に行ってください。Laravel組み込みの認証を使う場合、[`auth.Logout`](authentication.md#logging-out)がすでに`Invalidate`を呼び出しています。

```go
r.Session().Invalidate()
```

<!-- Both `Regenerate` and `Invalidate` also generate a new CSRF token. With a server-side driver like `database` or `redis`, the old session ID stops working immediately. Because the `cookie` driver stores no state on the server, a copy of an old session cookie remains valid until it expires, so use a server-side driver when logging out must revoke the session everywhere. -->
`Regenerate` と `Invalidate` はどちらも、新しい CSRF トークンも生成します。`database` や `redis` などのサーバー側ドライバーでは、古いセッション ID は即座に使用できなくなります。`cookie` ドライバーはサーバーに状態を保存しないため、古いセッション Cookie のコピーは有効期限が切れるまで有効です。そのため、ログアウト時にすべての場所でセッションを無効にする必要がある場合は、サーバー側ドライバーを使用してください。

<a name="session-stores-of-your-own"></a>
<!-- ## Session stores of your own -->
## Session stores of your own

<!-- If you need to store sessions in a backend that Laravel's built-in drivers don't cover (Memcached, for example), implement the `session.Store` interface: -->
Laravel の組み込みドライバーが対応していないバックエンド（Memcached など）にセッションを保存する必要がある場合は、`session.Store` インターフェースを実装してください。

```go
package sessions

import (
	"context"
	"time"

	"go.laravel.com/session"
)

type MemcachedStore struct {
	Addr     string
	Lifetime time.Duration
	// Your Memcached client...
}

func (s *MemcachedStore) Read(ctx context.Context, id string) ([]byte, error) {
	// Return the payload stored under the ID...
	return nil, nil
}

func (s *MemcachedStore) Write(
	ctx context.Context,
	id string,
	payload []byte,
	write session.Write,
) error {
	// Store the payload under the ID, and expire it after the lifetime...
	return nil
}

func (s *MemcachedStore) Destroy(ctx context.Context, id string) error {
	// Delete the payload stored under the ID...
	return nil
}
```

<!-- Laravel encodes the session for you, and encrypts it when `SESSION_ENCRYPT` is `true`, so your store saves each payload and returns it unchanged: -->
Laravel がセッションをエンコードし、`SESSION_ENCRYPT` が `true` の場合は暗号化も行うため、ストアでは各ペイロードを保存し、変更せずに返します。

<!--
- `Read` returns the payload stored under the ID, or `nil` and no error when no session exists or when the session has been idle longer than its lifetime.
- `Write` stores the payload. When `write.Existing` is `true`, update the record only if the session still exists so a session destroyed by a logout while the request ran stays destroyed. `write` also holds the user's ID, IP address, and user agent for stores that record them.
- `Destroy` deletes a session (for example, after its ID is regenerated or invalidated).
-->
- `Read` は、その ID で保存されているペイロードを返します。セッションが存在しない場合や、セッションのアイドル時間が有効期間を超えている場合は、エラーなしで `nil` を返します。
- `Write` はペイロードを保存します。`write.Existing` が `true` の場合は、セッションがまだ存在する場合にのみレコードを更新してください。これにより、リクエストの実行中にログアウトによって破棄されたセッションは、破棄されたままになります。`write` は、それらを記録するストア向けに、ユーザーの ID、IP アドレス、ユーザーエージェントも保持します。
- `Destroy` はセッションを削除します（たとえば、セッション ID が再生成または無効化された後）。

<!-- Each method receives the request's context, so your store may reach a client in your [services](services.md#in-jobs-commands-and-domain-packages) with `services.From(ctx)`. -->
各メソッドはリクエストのコンテキストを受け取るため、ストアでは `services.From(ctx)` を使って [services](services.md#in-jobs-commands-and-domain-packages) 内のクライアントにアクセスできます。

<!-- Two additional interfaces are optional. Implement `session.GarbageCollector` to delete expired sessions when your backend doesn't expire keys automatically, and implement `session.UserSessions` to delete a user's other sessions when they change their password if your store can look up sessions by user ID. -->
追加の2つのインターフェイスは任意です。バックエンドがキーを自動失効させない場合は、`session.GarbageCollector`を実装して期限切れのセッションを削除します。ユーザーIDでセッションを検索できるストアでは、`session.UserSessions`を実装し、パスワード変更時にそのユーザーの他のセッションを削除します。

<!-- Once you've implemented the store, register it under a name in your options' `Register` function in `bootstrap/app.go`, then select it with `SESSION_DRIVER=memcached`: -->
ストアを実装したら、`bootstrap/app.go`にあるオプションの`Register`関数で名前を付けて登録し、`SESSION_DRIVER=memcached`で選択してください。

```go
Register: func(app *laravel.Registrar) error {
	app.SessionStore("memcached", &sessions.MemcachedStore{
		Addr:     app.Env().String("MEMCACHED_ADDR", "127.0.0.1:11211"),
		Lifetime: 2 * time.Hour,
	})

	return nil
},
```

<!-- Because `SESSION_DRIVER` chooses the store, your tests stay on the `memory` driver they select for you. A package registers a custom driver the same way with `app.SessionStore("memcached", store)` inside its `Register` method. To learn more, check out the packages guide's section on [what a package can add](packages.md#what-a-package-can-add). -->
`SESSION_DRIVER`がストアを選択するため、テストではテスト側で選択された`memory`ドライバーが引き続き使われます。パッケージでも同様に、`Register`メソッド内で`app.SessionStore("memcached", store)`を呼び出して独自のドライバーを登録します。詳細はパッケージガイドの[what a package can add](packages.md#what-a-package-can-add)を参照してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` session driver by default. To seed a request with session data, call `WithSession`. To assert what the request left in the session (including flash data), use `AssertSessionHas` and `AssertSessionMissing`: -->
テストはデフォルトで`memory`セッションドライバーを使います。リクエストにセッションデータを設定するには`WithSession`を呼び出してください。リクエスト後にセッションに残った値（フラッシュデータを含む）を検証するには、`AssertSessionHas`と`AssertSessionMissing`を使います。

```go
package feature_test

import (
	"net/url"
	"testing"

	"app/tests"
)

func TestPlacingAnOrderUsesTheCoupon(t *testing.T) {
	client := tests.New(t)

	client.WithSession(map[string]any{"coupon": "WELCOME10"}).
		Post("/orders", url.Values{"product": {"42"}}).
		AssertSessionHas("status", "Order placed!").
		AssertSessionMissing("coupon")
}
```

<!-- To verify only that a key exists in the session without asserting its exact value, use `AssertSessionPresent`. To learn more about carrying a session across multiple requests or following a second browser, check out the testing guide's section on [cookies and sessions](testing.md#cookies-and-sessions). -->
具体的な値を検証せず、セッションにキーが存在することだけを確認するには`AssertSessionPresent`を使ってください。複数のリクエストにセッションを引き継ぐ方法や、2つ目のブラウザーを追跡する方法については、テストガイドの[cookies and sessions](testing.md#cookies-and-sessions)を参照してください。
