<!-- # Session -->
# Session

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
HTTPはステートレスなため、セッションを使うと複数のリクエストにわたってユーザーの情報を保存できます。たとえば、ログイン中のユーザーの識別、選択したカラーテーマの保存、リダイレクト後へのステータスメッセージの受け渡しに使います。

<!-- Laravel's `StartSession` middleware loads the session at the beginning of each request and saves it when the response is sent. Because the `web` [middleware group](middleware.md#middleware-groups) includes `StartSession`, every route in `src/routes/web.rs` automatically has access to the session. Routes in `src/routes/api.rs` are stateless and don't start a session. -->
Laravelの `StartSession` ミドルウェアは各リクエストの開始時にセッションを読み込み、レスポンス送信時に保存します。`web` の[middleware group](middleware.md#middleware-groups)には `StartSession` が含まれるため、`src/routes/web.rs` のすべてのルートは自動的にセッションにアクセスできます。`src/routes/api.rs` のルートはステートレスで、セッションを開始しません。

<a name="configuration"></a>
<!-- ### Configuration -->
### Configuration

<!-- The `SESSION_DRIVER` environment variable configures where Laravel stores session data. New applications use the `database` driver, which is the right choice for most applications because every server shares the same sessions and sessions survive deploys. -->
`SESSION_DRIVER` 環境変数で、Laravelがセッションデータを保存する場所を設定します。新しいアプリケーションでは `database` ドライバーを使います。すべてのサーバーで同じセッションを共有し、デプロイ後もセッションを維持できるため、ほとんどのアプリケーションに適しています。

<!-- Laravel includes several built-in session drivers: -->
Laravelには複数のセッションドライバーが組み込まれています。

<!--
- `database` stores sessions in a [table](#the-database-session-table) in your database.
- `redis` stores sessions in [Redis / Valkey](#redis-sessions).
- `file` stores sessions on disk in `storage/framework/sessions`.
- `cookie` stores the session in an encrypted cookie, requiring no server-side storage. It's the default when `SESSION_DRIVER` isn't set.
- `memory` stores sessions in memory and clears them when the server restarts, making it ideal for tests.
-->
- `database` はデータベースの[table](#the-database-session-table)にセッションを保存します。
- `redis` は[Redis / Valkey](#redis-sessions)にセッションを保存します。
- `file` はディスク上の `storage/framework/sessions` にセッションを保存します。
- `cookie` は暗号化されたクッキーにセッションを保存するため、サーバー側のストレージが不要です。`SESSION_DRIVER` が未設定の場合のデフォルトです。
- `memory` はメモリにセッションを保存し、サーバーの再起動時に消去するため、テストに適しています。

<!-- Sessions expire after `SESSION_LIFETIME` minutes of inactivity (120 minutes by default). The `cookie` driver always encrypts session data. To encrypt session data stored by the other drivers as well, set `SESSION_ENCRYPT=true`: -->
セッションは `SESSION_LIFETIME` 分間操作がないと期限切れになります。デフォルトは120分です。`cookie` ドライバーは常にセッションデータを暗号化します。他のドライバーが保存するデータも暗号化するには、`SESSION_ENCRYPT=true` を設定してください。

```ini
SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_ENCRYPT=false
```

<!-- You may customize the session cookie itself using these environment variables, though the defaults work well for most applications: -->
ほとんどのアプリケーションにはデフォルト値で十分ですが、次の環境変数でセッションクッキー自体をカスタマイズできます。

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `SESSION_COOKIE` | The cookie's name | the app's name, as `my_app_session` |
| `SESSION_DOMAIN` | The cookie's `Domain` | none |
| `SESSION_SECURE_COOKIE` | Whether the cookie is sent only over HTTPS | when `APP_URL` is `https` |
| `SESSION_SAME_SITE` | The cookie's `SameSite` | `lax` |
| `SESSION_EXPIRE_ON_CLOSE` | Whether the session ends when the browser closes | `false` |
-->
| 変数 | 設定内容 | デフォルト |
| --- | --- | --- |
| `SESSION_COOKIE` | Cookie の名前 | アプリの名前（`my_app_session` 形式） |
| `SESSION_DOMAIN` | Cookie の `Domain` | なし |
| `SESSION_SECURE_COOKIE` | Cookie を HTTPS 経由でのみ送信するかどうか | `APP_URL` が `https` の場合 |
| `SESSION_SAME_SITE` | Cookie の `SameSite` | `lax` |
| `SESSION_EXPIRE_ON_CLOSE` | ブラウザーを閉じたときにセッションを終了するかどうか | `false` |

<!-- The `cookie` driver works well as long as your sessions stay small. Browsers ignore cookies larger than 4 KB, and that limit includes any old input and validation errors flashed after a failed form submission, so a single long text field can overflow the cookie. In debug mode and in tests, a session that exceeds the cookie size limit fails the request. If you run into this limit, store less in the session or switch to the `database` or `redis` driver. -->
`cookie` ドライバーは、セッションを小さく保てば問題なく機能します。ブラウザーは4KBを超えるクッキーを無視します。この上限にはフォーム送信失敗後にフラッシュする以前の入力値やバリデーションエラーも含まれるため、長いテキストフィールド一つで上限を超える場合があります。デバッグモードとテストでは、セッションがクッキーのサイズ制限を超えるとリクエストが失敗します。この制限に達したら、セッションに保存するデータを減らすか、`database` または `redis` ドライバーに切り替えてください。

<a name="the-database-session-table"></a>
<!-- ### The database session table -->
### The database session table

<!-- The `database` driver stores sessions in a `sessions` table. New applications include this table in their initial migration alongside the `users` table. If your application doesn't have it yet, add a [migration](migrations.md) that holds only the `session::table!` macro, which creates the table: -->
`database` ドライバーは `sessions` テーブルにセッションを保存します。新しいアプリケーションの初期マイグレーションには、`users` テーブルとともにこのテーブルが含まれます。まだない場合は、テーブルを作成する `session::table!` マクロだけを含む[migration](migrations.md)を追加してください。

```rust
// database/migrations/2026_01_01_000000_create_sessions_table.rs
laravel::session::table!();
```

<!-- If you'd like to change the table (for example, storing UUIDs in `user_id` because your users use UUIDs as primary keys), replace the macro with the migration it stands for and edit it. For UUIDs, define `user_id` with `table.uuid("user_id")`: -->
テーブルを変更したい場合（たとえば、ユーザーの主キーに UUID を使用しているため、`user_id` に UUID を保存する場合）は、マクロを、それが表すマイグレーションに置き換えて編集してください。UUID を使用する場合は、`table.uuid("user_id")` で `user_id` を定義します:

```rust
// database/migrations/2026_01_01_000000_create_sessions_table.rs
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("sessions", |table| {
            table.string("id").primary();
            table.big_integer("user_id").nullable().index();
            table.string("ip_address").length(45).nullable();
            table.text("user_agent").nullable();
            table.long_text("payload");
            table.timestamp("last_activity").index();
        })
        .await
}
```

<!-- Each row records the signed-in user's ID, IP address, and user agent from the session's most recent request, which makes it possible to display a list of active devices to your users. -->
各行には、セッションの直近のリクエストから取得したログイン中のユーザーID、IPアドレス、ユーザーエージェントが記録されるため、ユーザーにアクティブなデバイスの一覧を表示できます。

<!-- By default, the `database` driver uses your default [database connection](database.md#configuration) and a table named `sessions`. To use a different connection or table name, set `SESSION_CONNECTION` or `SESSION_TABLE`. -->
`database` ドライバーはデフォルトの[database connection](database.md#configuration)と `sessions` テーブルを使います。別の接続やテーブル名を使うには、`SESSION_CONNECTION` または `SESSION_TABLE` を設定してください。

<!-- You don't need to schedule a cleanup job, because Laravel automatically deletes expired rows on 2 out of every 100 requests using a [lottery](lottery.md). To customize these cleanup odds, set the `lottery` field in `src/config/session.rs`: -->
Laravelは[lottery](lottery.md)を使い、100リクエスト中2回の割合で期限切れの行を自動削除するため、クリーンアップジョブをスケジュールする必要はありません。この確率を変更するには、`src/config/session.rs` の `lottery` フィールドを設定してください。

```rust
// src/config/session.rs
use laravel::config::session::Session;
use laravel::config::{self, Env};
use laravel::lottery::Lottery;

#[config::section]
fn session(env: &Env) -> Session {
    Session {
        lottery: Lottery::odds(1, 50),
        ..Session::from_env(env)
    }
}
```

<a name="redis-sessions"></a>
<!-- ### Redis sessions -->
### Redis sessions

<!-- To store sessions in Redis, add Laravel's `redis` Cargo feature to `laravel-rust` in your `Cargo.toml`: -->
Redisにセッションを保存するには、`Cargo.toml` の `laravel-rust` にLaravelの `redis` Cargo機能を追加してください。

```toml
[dependencies]
laravel-rust = { version = "0.1", features = ["database-postgres", "redis"] }
```

<!-- Then select the `redis` driver in your `.env` file: -->
続いて、`.env` ファイルで `redis` ドライバーを選択します。

```ini
SESSION_DRIVER=redis
```

<!-- The driver uses your default [Redis connection](redis.md#configuration), or the connection named by `SESSION_CONNECTION`. Redis expires idle sessions automatically, and sessions use a separate Redis database from your cache by default so clearing your cache doesn't sign users out. -->
このドライバーはデフォルトの[Redis connection](redis.md#configuration)、または `SESSION_CONNECTION` で指定した接続を使います。Redisは使われていないセッションを自動的に失効させます。セッションはデフォルトでキャッシュとは別のRedisデータベースを使うため、キャッシュを消去してもユーザーはログアウトされません。

<a name="interacting-with-the-session"></a>
<!-- ## Interacting with the session -->
## Interacting with the session

<!-- To read or write session data in a handler, take a `Session` argument. `Session` is included in the [prelude](prelude.md): -->
ハンドラーでセッションデータを読み書きするには、`Session` 引数を受け取ります。`Session` は[prelude](prelude.md)に含まれています。

```rust
use laravel::prelude::*;

pub async fn show(session: Session) -> String {
    let theme: Option<String> = session.get("theme");

    format!("You're using the {} theme", theme.as_deref().unwrap_or("light"))
}
```

<!-- Route middleware may take a `Session` argument as well. Taking `Session` on a route that doesn't run `StartSession`, like an `api` route, fails the request with a server error. If your handler already takes a `Request` argument, or runs on a route that might not have a session, call `request.session()` instead, which returns a `laravel::Result<&Session>`. -->
ルートミドルウェアも `Session` 引数を受け取ることができます。`api` ルートのように `StartSession` を実行しないルートで `Session` を受け取ると、リクエストはサーバーエラーで失敗します。ハンドラーがすでに `Request` 引数を受け取っている場合や、セッションがない可能性のあるルートで実行される場合は、代わりに `request.session()` を呼び出してください。これは `laravel::Result<&Session>` を返します。

<!--
> [!NOTE]
> Laravel saves the session after your handler returns and before it sends the response body. If you return a [streamed response](responses.md#streamed-responses), make any session changes in the handler before returning the stream.
-->
> [!NOTE]
> Laravel は、ハンドラーが戻った後、レスポンスボディを送信する前にセッションを保存します。[streamed response](responses.md#streamed-responses) を返す場合は、ストリームを返す前にハンドラー内でセッションへの変更をすべて行ってください。

<a name="retrieving-data"></a>
<!-- ### Retrieving data -->
### Retrieving data

<!-- The `get` method retrieves an item from the session and deserializes it into the type you ask for. It returns `None` if the key is missing or if the stored value doesn't match the requested type. You may use "dot" notation to read nested values: -->
`get` メソッドはセッションから項目を取得し、指定した型にデシリアライズします。キーがない場合や保存された値が指定した型に合わない場合は `None` を返します。「ドット」記法でネストした値も読み取れます。

```rust
let theme: Option<String> = session.get("settings.theme");

let locale: String = session.get("settings.locale").unwrap_or_else(|| "en".to_owned());
```

<!-- To check whether an item is present and not `null`, use `has`. To check whether a key exists even if its value is `null`, use `exists`: -->
項目が存在して `null` でないことを確認するには `has` を使います。値が `null` でもキーが存在するかを確認するには `exists` を使います。

```rust
if session.has("settings") {
    // ...
}

if session.exists("settings") {
    // ...
}
```

<!-- To retrieve an item and remove it from the session in one step, use `pull`. To retrieve every item in the session as a JSON map, use `all`: -->
項目を取得すると同時にセッションから削除するには `pull` を使います。セッションの全項目をJSONマップとして取得するには `all` を使います。

```rust
let coupon: Option<String> = session.pull("coupon");

let data = session.all();
```

<a name="storing-data"></a>
<!-- ### Storing data -->
### Storing data

<!-- To store an item in the session, call `put` with a key and any value that implements `Serialize`: -->
セッションに項目を保存するには、キーと `Serialize` を実装する値を渡して `put` を呼び出します。

```rust
session.put("theme", "dark");
```

<!-- You may also use "dot" notation to store nested values. Laravel creates the nested JSON object automatically, so you may later read it back into a struct (or a `serde_json::Value`) with `session.get("settings")`: -->
ネストした値の保存にも「ドット」記法が使えます。LaravelがネストしたJSONオブジェクトを自動作成するため、後から `session.get("settings")` で構造体や `serde_json::Value` として読み取れます。

```rust
#[derive(Deserialize)]
pub struct Settings {
    pub theme: String,
    pub locale: String,
}

session.put("settings.theme", "dark");
session.put("settings.locale", "fr");

let settings: Option<Settings> = session.get("settings");
```

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- Sometimes you only want to store an item in the session for the next request, such as a confirmation banner after a form submission. The `flash` method stores a value for the current request and the next request, after which Laravel deletes it: -->
フォーム送信後の確認バナーのように、次のリクエストまでだけセッションに項目を保存したい場合があります。`flash` メソッドは現在と次のリクエストの間だけ値を保存し、その後Laravelが削除します。

```rust
use laravel::prelude::*;

pub async fn store(session: Session) -> laravel::Result<Redirect> {
    // Create the post...

    session.flash("status", "Post published!");

    Ok(Redirect::to("/posts"))
}
```

<!-- On the next request, read the flashed value with `session.get("status")`. You may also flash data directly on a redirect with [`with`](responses.md#redirecting-with-flashed-session-data): -->
次のリクエストで `session.get("status")` を使ってフラッシュ値を読み取ります。[`with`](responses.md#redirecting-with-flashed-session-data)を使い、リダイレクト時に直接データをフラッシュすることもできます。

```rust
Ok(Redirect::to("/posts").with("status", "Post published!"))
```

<!-- If you need to keep flash data around for an additional request, call `reflash` to keep all flashed items, or `keep` to preserve only specific keys: -->
フラッシュデータをもう1リクエスト維持するには、`reflash` で全項目を保持するか、`keep` で特定のキーだけを保持します。

```rust
session.reflash();
session.keep(["status", "error"]);
```

<!-- To flash an item for the current request only, use `now`: -->
現在のリクエストだけに項目をフラッシュするには `now` を使います。

```rust
session.now("status", "Post published!");
```

<a name="deleting-data"></a>
<!-- ### Deleting data -->
### Deleting data

<!-- To remove a single item from the session, call `forget`. To clear all data from the session at once, call `flush`. Calling `flush` preserves the session's [CSRF token](csrf.md), so forms the user already has open can still be submitted: -->
セッションから1項目を削除するには `forget` を呼び出します。全データを一度に消去するには `flush` を呼び出します。`flush` はセッションの[CSRF token](csrf.md)を維持するため、ユーザーがすでに開いているフォームも引き続き送信できます。

```rust
session.forget("coupon");

session.flush();
```

<a name="regenerating-the-session-id"></a>
<!-- ### Regenerating the session ID -->
### Regenerating the session ID

<!-- Regenerating the session ID prevents attackers from exploiting a session fixation attack by planting a known session ID in a user's browser before they log in. Laravel's [authentication](authentication.md) regenerates the session ID automatically when a user logs in, but if you build a custom login flow, call `regenerate`. Your existing session data is preserved under the new ID: -->
セッションIDを再生成すると、攻撃者がログイン前のユーザーのブラウザーに既知のセッションIDを仕込むセッション固定攻撃を防げます。Laravelの[authentication](authentication.md)はログイン時にセッションIDを自動再生成しますが、独自のログイン処理では `regenerate` を呼び出してください。既存のセッションデータは新しいIDのもとで維持されます。

```rust
session.regenerate()?;
```

<!-- When a user logs out, call `invalidate` to clear all session data and generate a new session ID in one step. If you're using Laravel's built-in authentication, [`auth.logout()`](authentication.md#logging-out) already calls `invalidate` for you: -->
ログアウト時は `invalidate` を呼び出し、全セッションデータの消去と新しいセッションIDの生成を一度に行います。Laravelの組み込み認証を使う場合、[`auth.logout()`](authentication.md#logging-out)がすでに `invalidate` を呼び出します。

```rust
session.invalidate()?;
```

<!-- Both `regenerate` and `invalidate` also generate a new CSRF token. With a server-side driver like `database` or `redis`, the old session ID stops working immediately. Because the `cookie` driver stores no state on the server, a copy of an old session cookie remains valid until it expires, so use a server-side driver when logging out must revoke the session everywhere. -->
`regenerate` と `invalidate` は、どちらも新しい CSRF トークンを生成します。`database` や `redis` のようなサーバー側ドライバーでは、古いセッション ID は即座に使用できなくなります。`cookie` ドライバーはサーバーに状態を保存しないため、古いセッション Cookie のコピーは有効期限が切れるまで有効なままです。そのため、ログアウト時にあらゆる場所でセッションを無効にする必要がある場合は、サーバー側ドライバーを使用してください。

<a name="session-stores-of-your-own"></a>
<!-- ## Session stores of your own -->
## Session stores of your own

<!-- If you need to store sessions in a backend that Laravel's built-in drivers don't cover, like Memcached, implement the `SessionStore` trait: -->
Memcached のように、Laravel の組み込みドライバーが対応していないバックエンドにセッションを保存する必要がある場合は、`SessionStore` トレイトを実装してください:

```rust
use std::time::Duration;

use laravel::session::{Identity, SessionStore, Write};

pub struct MemcachedStore {
    // Your Memcached client...
}

impl SessionStore for MemcachedStore {
    async fn read(&self, id: &str, lifetime: Duration) -> laravel::Result<Option<String>> {
        // Return the payload stored under the ID...
        todo!()
    }

    async fn write(
        &self,
        id: &str,
        payload: String,
        lifetime: Duration,
        identity: &Identity,
        write: Write,
    ) -> laravel::Result<()> {
        // Store the payload under the ID, and expire it after the lifetime...
        todo!()
    }

    async fn destroy(&self, id: &str) -> laravel::Result<()> {
        // Delete the payload stored under the ID...
        todo!()
    }
}
```

<!-- Laravel serializes and encrypts the session for you, so your store saves each payload and returns it unchanged: -->
Laravel がセッションのシリアライズと暗号化を行うため、ストアは各ペイロードを保存し、変更せずに返します:

<!--
- `read` returns the payload stored under the ID, or `None` when no session exists or when the session has been idle longer than `lifetime`.
- `write` stores the payload. When `write` is `Write::Existing`, update the record only if the session still exists so a session destroyed by a logout while the request ran stays destroyed. `identity` holds the user's ID, IP address, and user agent for stores that record them.
- `destroy` deletes a session (for example, after its ID is regenerated or invalidated).
-->
- `read` は、その ID に保存されているペイロードを返します。セッションが存在しない場合や、セッションが `lifetime` より長い間アイドル状態だった場合は、`None` を返します。
- `write` はペイロードを保存します。`write` が `Write::Existing` の場合は、セッションがまだ存在するときにのみレコードを更新してください。これにより、リクエストの実行中にログアウトによって破棄されたセッションが、破棄されたままになります。`identity` は、ユーザーの ID、IP アドレス、ユーザーエージェントを記録するストアのために、これらの情報を保持します。
- `destroy` はセッションを削除します（たとえば、ID が再生成された後や無効化された後など）。

<!-- Two additional methods are optional. Implement `collect_garbage` to delete expired sessions when your backend doesn't expire keys automatically, and implement `destroy_others` to delete a user's other sessions when they change their password if your store can look up sessions by user ID. -->
さらに、任意で実装できるメソッドが 2 つあります。バックエンドがキーを自動的に期限切れにしない場合は、期限切れのセッションを削除するために `collect_garbage` を実装してください。また、ストアがユーザー ID でセッションを検索できる場合は、ユーザーがパスワードを変更したときにそのユーザーの他のセッションを削除するために `destroy_others` を実装してください。

<!-- Once you've implemented the store, register it as a driver in `src/app.rs` and select it with `SESSION_DRIVER=memcached`: -->
ストアを実装したら、`src/app.rs` でドライバーとして登録し、`SESSION_DRIVER=memcached` で選択してください。

```rust
use laravel::prelude::*;

Application::configure()
    .with_services(|app| {
        app.sessions().extend("memcached", |_app| async { Ok(MemcachedStore {}) });
    })
```

<!-- The factory receives the [container](container.md), so it may resolve services like a client registered as a singleton. A package may register a custom driver by calling `app.sessions().extend(...)` inside its [service provider's](packages.md#service-providers) `register` method. -->
ファクトリは [container](container.md) を受け取るため、シングルトンとして登録されたクライアントなどのサービスを解決できます。パッケージは、その [service provider's](packages.md#service-providers) の `register` メソッド内で `app.sessions().extend(...)` を呼び出すことで、カスタムドライバを登録できます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` session driver by default. To seed a request with session data, call `with_session`. To assert what the request left in the session (including flash data), use `assert_session_has` and `assert_session_missing`: -->
テストではデフォルトで `memory` セッションドライバーを使います。リクエストに初期セッションデータを渡すには `with_session` を呼び出します。フラッシュデータを含め、リクエストがセッションに残した内容を検証するには、`assert_session_has` と `assert_session_missing` を使います。

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn placing_an_order_uses_the_coupon(app: Application) {
    app.post("/orders")
        .with_session(json!({ "coupon": "WELCOME10" }))
        .await
        .assert_session_has("status", "Order placed!")
        .assert_session_missing("coupon");
}
```

<!-- To verify only that a key exists in the session without asserting its exact value, use `assert_session_present`. To learn more about inspecting session values with custom assertions or carrying a session across multiple requests, check out the testing guide's section on [cookies and sessions](testing.md#cookies-and-sessions). -->
正確な値を検証せず、セッションにキーが存在することだけを確認するには `assert_session_present` を使います。独自のアサーションによるセッション値の検査や、複数のリクエストでセッションを引き継ぐ方法は、テストガイドの[cookies and sessions](testing.md#cookies-and-sessions)を参照してください。
