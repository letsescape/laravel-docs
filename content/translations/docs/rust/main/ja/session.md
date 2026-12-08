<!-- # Session -->
# Session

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

<!-- HTTP is stateless, so each request arrives knowing nothing about the requests before it. Sessions let your application remember a user from one request to the next: who is signed in, the theme they picked, or a status message to show after a redirect. -->
HTTPはステートレスなので、各リクエストはそれ以前のリクエストについて何も知らない状態で届きます。セッションを使うと、アプリケーションはリクエストをまたいでユーザーに関する情報を記憶できます。たとえば、誰がサインインしているか、どのテーマを選んだか、リダイレクト後に表示するステータスメッセージなどです。

<!-- The `StartSession` middleware starts the session. The `web` [middleware group](middleware.md#middleware-groups) includes it, so every route in your web route file has a session. Routes in the `api` group are stateless and have none. -->
`StartSession`ミドルウェアがセッションを開始します。`web`の[middleware group](middleware.md#middleware-groups)に含まれているため、Webルートファイル内のすべてのルートにはセッションがあります。`api`グループのルートはステートレスで、セッションはありません。

<a name="configuration"></a>
<!-- ### Configuration -->
### Configuration

<!-- The `SESSION_DRIVER` environment variable sets where Laravel keeps session data: -->
`SESSION_DRIVER`環境変数は、Laravelがセッションデータを保存する場所を設定します。

<!--
- `cookie`, the default, keeps the session in an encrypted cookie, so it needs no storage.
- `file` keeps sessions in `storage/framework/sessions`.
- `database` keeps sessions in a [table](#the-database-session-table) in your database.
- `redis` keeps sessions in [Redis](#redis-sessions).
- `memory` keeps sessions in the server's memory and loses them when it restarts, so it's for tests.
-->
- デフォルトの`cookie`は、暗号化されたCookieにセッションを保存するため、ストレージは不要です。
- `file`は、`storage/framework/sessions`にセッションを保存します。
- `database`は、データベース内の[table](#the-database-session-table)にセッションを保存します。
- `redis`は、[Redis](#redis-sessions)にセッションを保存します。
- `memory`は、サーバーのメモリにセッションを保存し、サーバーの再起動時に失われるため、テスト用です。

<!-- Sessions expire after `SESSION_LIFETIME` minutes without a request, 120 by default. The `cookie` driver always encrypts the session. To encrypt the data that the other drivers store too, set `SESSION_ENCRYPT=true`: -->
リクエストがないまま`SESSION_LIFETIME`分が経過すると、セッションは有効期限切れになります。デフォルトは120です。`cookie`ドライバーは常にセッションを暗号化します。他のドライバーが保存するデータも暗号化するには、`SESSION_ENCRYPT=true`を設定します。

```ini
SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_ENCRYPT=false
```

<!-- The session cookie's own settings come from these variables. The defaults are right for most applications: -->
セッションCookie自体の設定は、次の変数から取得されます。デフォルト値は、ほとんどのアプリケーションに適しています。

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `SESSION_COOKIE` | The cookie's name | the app's name, as `my_app_session` |
| `SESSION_DOMAIN` | The cookie's `Domain` | none |
| `SESSION_SECURE_COOKIE` | Whether the cookie is sent only over HTTPS | when `APP_URL` is `https` |
| `SESSION_SAME_SITE` | The cookie's `SameSite` | `lax` |
| `SESSION_EXPIRE_ON_CLOSE` | Whether the session ends when the browser closes | `false` |
-->
| 変数 | 設定項目 | デフォルト |
| --- | --- | --- |
| `SESSION_COOKIE` | Cookie の名前 | アプリの名前（`my_app_session` 形式） |
| `SESSION_DOMAIN` | Cookie の `Domain` | なし |
| `SESSION_SECURE_COOKIE` | Cookie を HTTPS 経由でのみ送信するかどうか | `APP_URL` が `https` の場合 |
| `SESSION_SAME_SITE` | Cookie の `SameSite` | `lax` |
| `SESSION_EXPIRE_ON_CLOSE` | ブラウザーを閉じたときにセッションを終了するかどうか | `false` |

<!-- The `cookie` driver is fine while your sessions stay small. Browsers ignore cookies larger than 4 KB, and the limit includes the input and errors that a failed form flashes, so one long text field can fill the cookie. In debug mode and in tests, a session too large for its cookie fails the request. If you see this error, store less in the session, or switch to the `database` or `redis` driver. -->
セッションが小さいうちは、`cookie` ドライバーで十分です。ブラウザーは 4 KB を超える Cookie を無視します。この上限には、フォームの送信に失敗した際にフラッシュデータとして保存される入力値とエラーも含まれるため、長いテキストフィールドが 1 つあるだけで Cookie がいっぱいになることがあります。デバッグモードとテストでは、セッションが Cookie に収まらないほど大きいと、リクエストが失敗します。このエラーが発生した場合は、セッションに保存するデータを減らすか、`database` または `redis` ドライバーに切り替えてください。

<a name="the-database-session-table"></a>
<!-- ### The database session table -->
### The database session table

<!-- The `database` driver needs a table to hold the sessions. Create it in a [migration](migrations.md): -->
`database` ドライバーには、セッションを保存するテーブルが必要です。[migration](migrations.md) で作成してください:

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
            table.medium_text("payload");
            table.big_integer("last_activity").index();
        })
        .await
}
```

<!-- If your users have UUIDs, create `user_id` with `table.uuid("user_id")` instead. Each row records the signed-in user's ID, IP address, and user agent as of the session's latest request, so you may use the table to show users the devices they're signed in on. -->
ユーザーに UUID を使用している場合は、代わりに `table.uuid("user_id")` で `user_id` を作成してください。各行には、セッションの最新のリクエスト時点での、サインインしているユーザーの ID、IP アドレス、ユーザーエージェントが記録されるため、このテーブルを使って、ユーザーがサインインしているデバイスを表示できます。

<!-- The driver uses your default [database connection](database.md#configuration) and a table named `sessions`. To use another connection or table, set `SESSION_CONNECTION` or `SESSION_TABLE`. You don't need to schedule a cleanup, because Laravel deletes expired rows on 2 requests in 100. -->
このドライバーは、デフォルトの [database connection](database.md#configuration) と `sessions` という名前のテーブルを使用します。別の接続やテーブルを使用するには、`SESSION_CONNECTION` または `SESSION_TABLE` を設定してください。Laravel は 100 回のリクエストのうち 2 回、期限切れの行を削除するため、クリーンアップをスケジュールする必要はありません。

<a name="redis-sessions"></a>
<!-- ### Redis sessions -->
### Redis sessions

<!-- The `redis` driver needs Laravel's `redis` Cargo feature. Then select it in your environment: -->
`redis` ドライバーには、Laravel の `redis` Cargo フィーチャーが必要です。その後、環境設定でこのドライバーを選択してください:

```ini
SESSION_DRIVER=redis
```

<!-- The driver uses your default [Redis connection](redis.md#configuration), or the one `SESSION_CONNECTION` names. Redis expires idle sessions itself. Sessions and the cache use different Redis databases by default, so clearing your cache doesn't sign anyone out. -->
このドライバーは、デフォルトの [Redis connection](redis.md#configuration)、または `SESSION_CONNECTION` で指定されたものを使用します。Redis は、使われていないセッションを自動的に期限切れにします。セッションとキャッシュは、デフォルトでは異なる Redis データベースを使用するため、キャッシュをクリアしても、誰もサインアウトされません。

<a name="interacting-with-the-session"></a>
<!-- ## Interacting with the session -->
## Interacting with the session

<!-- To use the session, take a `Session` argument in your handler. `Session` is in the [prelude](prelude.md): -->
セッションを使用するには、ハンドラーで `Session` 引数を受け取ります。`Session` は [prelude](prelude.md) に含まれています:

```rust
use laravel::prelude::*;

pub async fn show(session: Session) -> String {
    let theme: Option<String> = session.get("theme");

    format!("You're using the {} theme", theme.as_deref().unwrap_or("light"))
}
```

<!-- Route middleware may take a `Session` argument too. On a route without a session, such as an `api` route, the request fails with a server error that says the session is missing. Where a request may have no session, call `request.session()` instead, which returns a `Result`. -->
ルートミドルウェアでも `Session` 引数を受け取れます。`api` ルートなど、セッションのないルートでは、セッションがないことを示すサーバーエラーでリクエストが失敗します。リクエストにセッションがない可能性がある場合は、代わりに `request.session()` を呼び出してください。これは `Result` を返します。

<!-- Laravel saves the session after your handler returns, before it sends the response body. If you return a [streamed response](responses.md#streamed-responses), change the session before you return it. -->
Laravel は、ハンドラーが処理を返した後、レスポンスボディを送信する前にセッションを保存します。[streamed response](responses.md#streamed-responses) を返す場合は、それを返す前にセッションを変更してください。

<a name="retrieving-data"></a>
<!-- ### Retrieving data -->
### Retrieving data

<!-- The `get` method returns an item as the type you ask for. It returns `None` when the session doesn't have the item, and also when the item holds another type, such as a number you read as a `String`. Keys may use "dot" notation to reach into nested data: -->
`get` メソッドは、指定した型で項目を返します。セッションにその項目がない場合や、数値を `String` として読み取ろうとするなど、項目が別の型の値を保持している場合は、`None` を返します。キーでは「ドット」記法を使用して、ネストされたデータにアクセスできます:

```rust
let theme: Option<String> = session.get("settings.theme");

let locale: String = session.get("settings.locale").unwrap_or_else(|| "en".to_owned());
```

<!-- To determine whether the session has an item, use `has`. It returns `false` when the item is `null`. To include `null` items, use `exists`: -->
セッションに項目があるかどうかを確認するには、`has` を使用します。項目が `null` の場合は、`false` を返します。`null` の項目も含めるには、`exists` を使用します:

```rust
if session.has("settings") {
    // ...
}
```

<!-- To retrieve an item and delete it in one call, use `pull`. To retrieve all of the session's data as a JSON map, use `all`: -->
1 回の呼び出しで項目を取得して削除するには、`pull` を使用します。セッションのすべてのデータを JSON マップとして取得するには、`all` を使用します:

```rust
let coupon: Option<String> = session.pull("coupon");
```

<a name="storing-data"></a>
<!-- ### Storing data -->
### Storing data

<!-- To store an item in the session, use `put`. It accepts any value that implements `Serialize`, and a dotted key creates the nested data, so `get("settings")` returns both of these items: -->
セッションに項目を保存するには、`put` を使用します。`Serialize` を実装する任意の値を受け取ることができ、ドット区切りのキーはネストされたデータを作成するため、`get("settings")` はこれら両方の項目を返します:

```rust
session.put("settings.theme", "dark");
session.put("settings.locale", "fr");
```

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- Sometimes you need an item only for the next request, such as a status message after a form submission. The `flash` method stores an item for the current request and the next one, then the session deletes it: -->
フォーム送信後のステータスメッセージなど、次のリクエストでのみ項目が必要になることがあります。`flash` メソッドは、現在のリクエストと次のリクエストの間、項目を保存し、その後セッションがその項目を削除します:

```rust
use laravel::prelude::*;

pub async fn store(session: Session) -> laravel::Result<Redirect> {
    // Create the post...

    session.flash("status", "Post published!");

    Ok(Redirect::to("/posts"))
}
```

<!-- The next page reads the message with `get`, like any other item. You may also flash data as part of the redirect, with [`with`](responses.md#redirecting-with-flashed-session-data): -->
次のページでは、他の項目と同様に `get` でメッセージを読み取ります。[`with`](responses.md#redirecting-with-flashed-session-data) を使用して、リダイレクトの一部としてフラッシュデータを保存することもできます:

```rust
Ok(Redirect::to("/posts").with("status", "Post published!"))
```

<!-- To keep all of the flash data for another request, use `reflash`. To keep only some of it, use `keep`. To flash data for the current request only, use `now`: -->
すべてのフラッシュデータをさらに次のリクエストまで保持するには、`reflash` を使用します。一部だけを保持するには、`keep` を使用します。現在のリクエストでのみ使用するフラッシュデータを保存するには、`now` を使用します:

```rust
session.reflash();
session.keep(["status", "error"]);

session.now("status", "Post published!");
```

<a name="deleting-data"></a>
<!-- ### Deleting data -->
### Deleting data

<!-- The `forget` method removes an item from the session. To remove all of the session's data, use `flush`. It keeps the [CSRF token](csrf.md), so the user's open forms still submit: -->
`forget` メソッドはセッションから項目を削除します。セッションのすべてのデータを削除するには、`flush` を使用します。[CSRF token](csrf.md) は保持されるため、ユーザーが開いているフォームは引き続き送信できます:

```rust
session.forget("coupon");

session.flush();
```

<a name="regenerating-the-session-id"></a>
<!-- ### Regenerating the session ID -->
### Regenerating the session ID

<!-- Give the session a new ID when a user logs in, so that an attacker who planted a session ID in the user's browser can't use it. [Authentication](authentication.md) does this for you when users log in. If you write your own login, call `regenerate`. The session keeps its data under the new ID: -->
ユーザーがログインしたときにセッションに新しい ID を割り当て、ユーザーのブラウザーにセッション ID を仕込んだ攻撃者がその ID を使用できないようにします。[Authentication](authentication.md) は、ユーザーのログイン時にこれを自動的に行います。独自のログイン処理を実装する場合は、`regenerate` を呼び出してください。セッションのデータは新しい ID の下で保持されます:

```rust
session.regenerate()?;
```

<!-- When a user logs out, `invalidate` removes the session's data and gives it a new ID. Authentication's `logout` calls it for you: -->
ユーザーがログアウトすると、`invalidate` はセッションのデータを削除し、新しい ID を割り当てます。認証の `logout` がこれを自動的に呼び出します:

```rust
session.invalidate()?;
```

<!-- Both methods also give the session a new CSRF token. With a server-side driver, such as `database`, the old ID stops working. The `cookie` driver keeps no data on the server, so a copy of an old session cookie keeps working until it expires. Use a server-side driver when logging out must end the session everywhere. -->
どちらのメソッドも、セッションに新しい CSRF トークンを割り当てます。`database` などのサーバー側ドライバーでは、古い ID は使えなくなります。`cookie` ドライバーはサーバーにデータを保持しないため、古いセッション Cookie のコピーは有効期限が切れるまで引き続き使えます。ログアウト時にすべての場所でセッションを終了する必要がある場合は、サーバー側ドライバーを使用してください。

<a name="concurrent-requests"></a>
<!-- ## Concurrent requests -->
## Concurrent requests

<!-- Each request reads the session when it starts and saves the whole session when it finishes. When two requests for the same session overlap, such as a page's parallel API calls, the request that finishes last overwrites the other's changes. Keep data that overlapping requests change, such as a shopping cart, in your database instead of the session. -->
各リクエストは開始時にセッションを読み込み、終了時にセッション全体を保存します。ページからの並列 API 呼び出しなど、同じセッションに対する 2 つのリクエストが重なると、最後に終了したリクエストがもう一方の変更を上書きします。ショッピングカートなど、重なって実行されるリクエストが変更するデータは、セッションではなくデータベースに保存してください。

<a name="session-stores-of-your-own"></a>
<!-- ## Session stores of your own -->
## Session stores of your own

<!-- To keep sessions somewhere the built-in drivers don't cover, such as Memcached, implement the `SessionStore` trait: -->
Memcached など、組み込みドライバーが対応していない場所にセッションを保存するには、`SessionStore` トレイトを実装します:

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
- `read` returns the payload stored under the ID. It returns `None` when there's none, or when the session has been idle longer than `lifetime`.
- `write` stores the payload. When `write` is `Write::Existing`, store it only if the session is still stored, so a session that a logout destroyed while the request ran stays destroyed. `identity` holds the user's ID, IP address, and user agent, for stores that keep them.
- `destroy` deletes a session, such as after its ID is regenerated.
-->
- `read` は、その ID に紐づけて保存されたペイロードを返します。ペイロードがない場合、またはセッションが `lifetime` より長く使用されていない場合は、`None` を返します。
- `write` はペイロードを保存します。`write` が `Write::Existing` の場合は、セッションがまだ保存されているときにのみ保存してください。これにより、リクエストの実行中にログアウトによって破棄されたセッションは、破棄されたままになります。`identity` は、ユーザーの ID、IP アドレス、ユーザーエージェントを保持し、これらを保存するストアで使用できます。
- `destroy` は、ID の再生成後などにセッションを削除します。

<!-- Two more methods are optional. Implement `collect_garbage` to delete expired sessions when your storage doesn't expire them itself. Implement `destroy_others` to delete a user's other sessions when they change their password, if your store can find sessions by user. -->
さらに2つのメソッドが任意で実装できます。ストレージ自体がセッションを期限切れにしない場合は、`collect_garbage`を実装して期限切れのセッションを削除します。ストアがユーザーごとにセッションを検索できる場合は、`destroy_others`を実装して、ユーザーがパスワードを変更したときにそのユーザーの他のセッションを削除します。

<!-- Then register the store as a driver in `src/app.rs`, and select it with `SESSION_DRIVER=memcached`: -->
次に、`src/app.rs`でストアをドライバーとして登録し、`SESSION_DRIVER=memcached`で選択します。

```rust
Application::configure()
    .with_services(|app| {
        app.sessions().extend("memcached", |_app| async { Ok(MemcachedStore {}) });
    })
```

<!-- The factory receives the [container](container.md), so it may resolve services, such as a client you registered as a singleton. A package registers its driver the same way, in its [service provider's](providers.md) `register` method. -->
ファクトリーは[container](container.md)を受け取るため、シングルトンとして登録したクライアントなどのサービスを解決できます。パッケージも同様に、[service provider's](providers.md)の`register`メソッドでドライバーを登録します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` driver. To start a request with session data, use `with_session`. To check what the request left in the session, including flash data, use `assert_session_has` and `assert_session_missing`: -->
テストでは`memory`ドライバーを使用します。セッションデータを持たせてリクエストを開始するには、`with_session`を使用します。フラッシュデータを含め、リクエストがセッションに残した内容を確認するには、`assert_session_has`と`assert_session_missing`を使用します。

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

<!-- [Testing](testing.md#cookies-and-sessions) shows how to carry a session from one request to the next. -->
[Testing](testing.md#cookies-and-sessions)では、あるリクエストから次のリクエストへセッションを引き継ぐ方法を示しています。
