<!-- # Upgrade guide -->
# Upgrade guide

<!-- This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Rust (`laravel-rust`). -->
このガイドでは、Laravel for Rust (`laravel-rust`) のリリース間における破壊的な API 変更、デフォルトの動作の変更、および主な移行事項を記録しています。

<!-- When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest. -->
複数のバージョンをまたいでアップグレードする場合は、以前のバージョンから対象バージョンまでの各バージョンのセクションを、古い順に適用してください。

---

<a name="unreleased"></a>
<!-- ## Unreleased -->
## Unreleased

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### `laravel::str::Ulid` is now `ulid` 3 -->
#### `laravel::str::Ulid` is now `ulid` 3

<!-- Laravel now depends on `ulid` 3, and `laravel::str::Ulid` re-exports its `Ulid`. A few of its methods changed: -->
Laravel は `ulid` 3 に依存するようになり、`laravel::str::Ulid` はその `Ulid` を再エクスポートします。いくつかのメソッドが変更されました：

<!--
| Before | After |
| --- | --- |
| `Ulid::new()` | `Ulid::generate()` |
| `ulid.to_str(&mut buf)` | `ulid.array_to_str(&mut buf)`, which takes a `[u8; 26]` and can't fail |
| `ulid.increment()` returns `Option<Ulid>` | returns `Result<Ulid, Ulid>` |
| `Ulid::with_source(&mut rng)` takes a `rand` 0.9 RNG | takes a `rand` 0.10 RNG |
-->
| 変更前 | 変更後 |
| --- | --- |
| `Ulid::new()` | `Ulid::generate()` |
| `ulid.to_str(&mut buf)` | `ulid.array_to_str(&mut buf)`。`[u8; 26]`を受け取り、失敗することはありません |
| `ulid.increment()`は`Option<Ulid>`を返します | `Result<Ulid, Ulid>`を返します |
| `Ulid::with_source(&mut rng)`は`rand` 0.9のRNGを受け取ります | `rand` 0.10のRNGを受け取ります |

<!-- **What to search for:** `Ulid::new(`, `.to_str(`, `.increment()`, and `with_source` across `src/`, `database/`, and `tests/`, and `ulid =` in `Cargo.toml`. -->
**検索対象:** `src/`、`database/`、`tests/` 内の `Ulid::new(`、`.to_str(`、`.increment()`、`with_source` と、`Cargo.toml` 内の `ulid =`。

<!-- If your `Cargo.toml` depends on `ulid` directly, for example to use `ulid::Ulid` as a model key, bump it to `"3"`. A `Ulid` from `ulid` 1 is a different type, so it no longer implements `ModelKey` or converts to and from database values. -->
モデルキーとして `ulid::Ulid` を使用するためなど、`Cargo.toml` が `ulid` に直接依存している場合は、バージョンを `"3"` に上げてください。`ulid` 1 の `Ulid` は別の型であるため、`ModelKey` を実装せず、データベースの値との相互変換もできなくなります。

---

<a name="v0-3-0"></a>
<!-- ## v0.3.0 -->
## v0.3.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### CSRF token mismatches return `403` with `TokenMismatch` -->
#### CSRF token mismatches return `403` with `TokenMismatch`

<!-- `PreventRequestForgery` now rejects missing or mismatched CSRF tokens with `403 Forbidden`, the `laravel::http::middleware::TokenMismatch` error, and an `X-CSRF-Error: token-mismatch` response header instead of the non-standard `419 Page Expired` status code. The built-in `419 => "Page Expired"` reason phrase override has also been removed because IETF `draft-ietf-httpbis-pre-denied` assigns `419` to `Purpose Declined`. -->
`PreventRequestForgery` は、CSRF トークンが存在しない場合や一致しない場合、非標準のステータスコード `419 Page Expired` の代わりに、`403 Forbidden`、`laravel::http::middleware::TokenMismatch` エラー、`X-CSRF-Error: token-mismatch` レスポンスヘッダを返してリクエストを拒否するようになりました。IETF の `draft-ietf-httpbis-pre-denied` では `419` が `Purpose Declined` に割り当てられているため、組み込みの `419 => "Page Expired"` 理由フレーズのオーバーライドも削除されました。

<!-- **What to search for:** `419` and `Page Expired` across `src/` and `tests/`. -->
**検索対象:** `src/` と `tests/` 内の `419` と `Page Expired`。

<!-- If you handle expired Inertia forms in `src/app.rs`, match `TokenMismatch` in `errors.render` (or `error.is::<TokenMismatch>()` in `errors.respond`) instead of checking `response.status() == 419` so other `403` responses, such as authorization denials, are not redirected: -->
`src/app.rs` で期限切れの Inertia フォームを処理している場合は、認可の拒否など、他の `403` レスポンスがリダイレクトされないように、`response.status() == 419` をチェックする代わりに、`errors.render` で `TokenMismatch` にマッチさせてください（または `errors.respond` で `error.is::<TokenMismatch>()` を使用してください）。

```rust
use laravel::http::middleware::TokenMismatch;
use laravel::prelude::*;

Application::configure()
    .with_errors(|errors, _| {
        errors.render(|_: &TokenMismatch, request, _| {
            if request.header("X-Inertia").is_some() {
                return Some(
                    Redirect::back()
                        .status(303)
                        .with("status", "The page expired. Please try again."),
                );
            }

            None
        });
    })
```

<!-- Frontend code that checked for `status === 419` (such as an Inertia `httpException` listener or `fetch` handler) should check the `X-CSRF-Error` response header (`headers["x-csrf-error"] === "token-mismatch"`) instead. -->
`status === 419` をチェックしていたフロントエンドコード（Inertia の `httpException` リスナや `fetch` ハンドラなど）では、代わりに `X-CSRF-Error` レスポンスヘッダ（`headers["x-csrf-error"] === "token-mismatch"`）をチェックしてください。

<!-- #### Unified database API and removal of `laravel::db::sqlx` -->
#### Unified database API and removal of `laravel::db::sqlx`

<!-- Laravel replaced `sqlx` with its own internal driver layer over `tokio-postgres`, `mysql_async`, and `rusqlite`. The dual `Any*` and generic `Connection<DB>` APIs have collapsed into one set of concrete types under `laravel::db`, and `laravel::db::sqlx` and `laravel::db::Backend` have been removed. -->
Laravel は `sqlx` を、`tokio-postgres`、`mysql_async`、`rusqlite` を基盤とする独自の内部ドライバ層に置き換えました。`Any*` とジェネリックな `Connection<DB>` の二系統の API は、`laravel::db` 配下の一組の具象型に統合され、`laravel::db::sqlx` と `laravel::db::Backend` は削除されました。

<!-- **What to search for:** `AnyConnection`, `AnyTransaction`, `AnyQuery`, `AnyRow`, `AnyQueryResult`, `AnyResultSet`, `connection_for`, `default_connection_for`, `db::sqlx`, `sqlx::`, `PgConnectOptions`, `MySqlConnectOptions`, `SqliteConnectOptions`, and `Backend` across `src/`, `database/`, and `tests/`. -->
**検索対象:** `src/`、`database/`、`tests/` 内の `AnyConnection`、`AnyTransaction`、`AnyQuery`、`AnyRow`、`AnyQueryResult`、`AnyResultSet`、`connection_for`、`default_connection_for`、`db::sqlx`、`sqlx::`、`PgConnectOptions`、`MySqlConnectOptions`、`SqliteConnectOptions`、`Backend`。

<!--
| Before | After |
| --- | --- |
| `laravel::db::AnyConnection` | `laravel::db::Connection` |
| `laravel::db::AnyTransaction<'_>` | `laravel::db::Transaction<'_>` |
| `laravel::db::AnyQuery<'_>` | `laravel::db::Query<'_>` |
| `laravel::db::AnyRow` | `laravel::db::Row` |
| `laravel::db::AnyQueryResult` | `laravel::db::QueryResult` |
| `laravel::db::AnyResultSet` | `laravel::db::ResultSet` |
| `laravel::db::connection_for::<DB>(name)` | `laravel::db::connection(name)` |
| `laravel::db::default_connection_for::<DB>()` | `laravel::db::default_connection()` |
| `laravel::db::sqlx::AssertSqlSafe` | `laravel::db::AssertSqlSafe` |
| `laravel::db::sqlx::Error` | `laravel::db::DatabaseError` |
| `sqlx::postgres::PgConnectOptions` | `laravel::config::database::PostgresOptions` |
| `sqlx::mysql::MySqlConnectOptions` | `laravel::config::database::MySqlOptions` |
| `sqlx::sqlite::SqliteConnectOptions` | `laravel::config::database::SqliteOptions` |
-->
| 変更前 | 変更後 |
| --- | --- |
| `laravel::db::AnyConnection` | `laravel::db::Connection` |
| `laravel::db::AnyTransaction<'_>` | `laravel::db::Transaction<'_>` |
| `laravel::db::AnyQuery<'_>` | `laravel::db::Query<'_>` |
| `laravel::db::AnyRow` | `laravel::db::Row` |
| `laravel::db::AnyQueryResult` | `laravel::db::QueryResult` |
| `laravel::db::AnyResultSet` | `laravel::db::ResultSet` |
| `laravel::db::connection_for::<DB>(name)` | `laravel::db::connection(name)` |
| `laravel::db::default_connection_for::<DB>()` | `laravel::db::default_connection()` |
| `laravel::db::sqlx::AssertSqlSafe` | `laravel::db::AssertSqlSafe` |
| `laravel::db::sqlx::Error` | `laravel::db::DatabaseError` |
| `sqlx::postgres::PgConnectOptions` | `laravel::config::database::PostgresOptions` |
| `sqlx::mysql::MySqlConnectOptions` | `laravel::config::database::MySqlOptions` |
| `sqlx::sqlite::SqliteConnectOptions` | `laravel::config::database::SqliteOptions` |

<!-- Update migration signatures in `database/migrations/` to take `&mut Transaction<'_>` or `&Connection`: -->
`database/migrations/`のマイグレーションシグネチャを更新し、`&mut Transaction<'_>`または`&Connection`を受け取るようにします。

```rust
// Before (database/migrations/0001_01_01_000000_create_users_table.rs)
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema().create("users", |table| {
        table.id();
        table.string("email").unique();
    }).await?;

    Ok(())
}
```

```rust
// After (database/migrations/0001_01_01_000000_create_users_table.rs)
use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema().create("users", |table| {
        table.id();
        table.string("email").unique();
    }).await?;

    Ok(())
}
```

<!-- Replace `connection_for`, `default_connection_for`, `AnyConnection`, `AnyRow`, and `sqlx::AssertSqlSafe` in application code, repositories, and manual `FromRow` or `Decode` implementations: -->
アプリケーションコード、リポジトリ、および`FromRow`または`Decode`の手動実装で、`connection_for`、`default_connection_for`、`AnyConnection`、`AnyRow`、`sqlx::AssertSqlSafe`を置き換えます。

```rust
// Before
use laravel::db::{self, AnyRow, FromRow};
use laravel::db::sqlx::AssertSqlSafe;

let connection = db::default_connection_for::<db::sqlx::Postgres>()?;

let rows: Vec<AnyRow> = connection
    .query(AssertSqlSafe(format!("SELECT id FROM {table}")))
    .select()
    .await?;

impl FromRow for Summary {
    fn from_row(row: &AnyRow) -> laravel::Result<Self> {
        Ok(Self { id: row.try_get("id")? })
    }
}
```

```rust
// After
use laravel::db::{self, AssertSqlSafe, FromRow, Row};

let connection = db::default_connection()?;

let rows: Vec<Row> = connection
    .query(AssertSqlSafe(format!("SELECT id FROM {table}")))
    .select()
    .await?;

impl FromRow for Summary {
    fn from_row(row: &Row) -> laravel::Result<Self> {
        Ok(Self { id: row.try_get("id")? })
    }
}
```

<!-- Replace `sqlx::Error` downcasts with `laravel::db::DatabaseError` and `as_server_error()` (or use the helper functions `db::is_unique_violation`, `db::is_foreign_key_violation`, `db::is_check_violation`, and `db::is_lost_connection`): -->
`sqlx::Error`へのダウンキャストを`laravel::db::DatabaseError`と`as_server_error()`に置き換えます（またはヘルパ関数`db::is_unique_violation`、`db::is_foreign_key_violation`、`db::is_check_violation`、`db::is_lost_connection`を使用します）。

```rust
// Before
if let Some(error) = err.downcast_ref::<laravel::db::sqlx::Error>() {
    if let Some(db_error) = error.as_database_error() {
        let code = db_error.code();
    }
}
```

```rust
// After
if let Some(error) = err.downcast_ref::<laravel::db::DatabaseError>() {
    if let Some(server) = error.as_server_error() {
        let code = server.code.as_deref();
    }
}
```

<!-- If your application configures connections programmatically with `ConnectionConfig::postgres`, `ConnectionConfig::mysql`, `ConnectionConfig::mariadb`, or `ConnectionConfig::sqlite`, switch from `sqlx`'s connect options to Laravel's option types in `laravel::config::database`: -->
アプリケーションで`ConnectionConfig::postgres`、`ConnectionConfig::mysql`、`ConnectionConfig::mariadb`、または`ConnectionConfig::sqlite`を使用してプログラムから接続を設定している場合は、`sqlx`の接続オプションから`laravel::config::database`にあるLaravelのオプション型に切り替えます。

```rust
// Before
use laravel::config::database::ConnectionConfig;
use laravel::db::sqlx::postgres::{PgConnectOptions, PgSslMode};

let config = ConnectionConfig::postgres(
    PgConnectOptions::new()
        .host("db.internal")
        .database("app")
        .ssl_mode(PgSslMode::VerifyFull),
);
```

```rust
// After
use laravel::config::database::{ConnectionConfig, PostgresOptions, SslMode};

let config = ConnectionConfig::postgres(
    PostgresOptions::new()
        .host("db.internal")
        .database("app")
        .ssl_mode(SslMode::VerifyFull),
);
```

<!-- URL-based configuration (`DATABASE_URL` and `ConnectionConfig::url(...)`) did not change. If your `Cargo.toml` imported `sqlx` only to name types re-exported by Laravel, remove that dependency. -->
URLベースの設定（`DATABASE_URL`と`ConnectionConfig::url(...)`）に変更はありません。`Cargo.toml`がLaravelによって再エクスポートされた型を指定するためだけに`sqlx`をインポートしていた場合は、その依存関係を削除してください。

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **PostgreSQL type-aware statement caching, query plans, and native enums.** Connections keep PostgreSQL's default `plan_cache_mode` (`auto`), cache prepared statements by SQL text and parameter types, and retry once outside a transaction when DDL invalidates a cached plan (`0A000` or `26000`). If an application needs custom query plans on every execution for skewed columns or partial indexes, configure `.initialize("SET plan_cache_mode = 'force_custom_plan'")` on the connection. Adding `statement_cache_capacity=0` to the connection URL (or calling `.statement_cache_capacity(0)` on `PostgresOptions`) uses unnamed statements for transaction-mode poolers such as PgBouncer. Native PostgreSQL `ENUM` columns bind and cursor-paginate from Rust string and `#[derive(Enum)]` values without manual casts. Because string, `Ulid`, JSON, and `Vector` bindings let PostgreSQL infer their SQL type from context, raw SQL expressions that give no type hint for those parameters, such as `concat('%', $1, '%')` or `($1 IS NULL OR status = $2)`, need an explicit cast like `$1::text`.
- **Fallbacks handle only `GET` and `HEAD`.** Any other request to an unknown URI, such as a form posted to a page that doesn't exist, now gets a `404` without running the fallback or its middleware, so it no longer gets a `403` from `PreventRequestForgery`. If a fallback must accept other methods, such as one that forwards requests to another application, register it with `route.any("/{*path}", ..)` instead.
- **Laravel answers unknown API URIs with a JSON `404`.** When your application registers API routes, Laravel registers a fallback under the API prefix, so a request for a URI such as `/api/missing` gets `{"message":"Not Found"}` without starting a session. A fallback in `src/routes/api.rs` still takes its place. `route:list` now lists `/api/{fallback}`.
- **The server closes idle connections after 75 seconds.** A connection that sends no request for 75 seconds is now closed, while active requests, event streams, and upgraded connections such as WebSockets stay open. If a reverse proxy or load balancer sits in front of `serve`, keep `SERVER_IDLE_TIMEOUT` above the proxy's upstream idle timeout, or set it to `0` to keep idle connections open.
- **API routes answer a wrong method with a JSON `405`.** A request such as `POST /api/version` for a `GET` route now gets `{"message":"Method Not Allowed"}` instead of an HTML page.
- **Remove the fallback workarounds (optional).** Remove `.without_middleware::<PreventRequestForgery>()` from the fallback in `src/routes/web.rs`, and remove `route.fallback(async || laravel::abort(404))` from `src/routes/api.rs`:
-->
- **PostgreSQLの型を考慮したステートメントキャッシュ、クエリプラン、ネイティブenum。** 接続はPostgreSQLのデフォルトの`plan_cache_mode`（`auto`）を維持し、SQLテキストとパラメータの型に基づいてプリペアドステートメントをキャッシュします。また、DDLによってキャッシュ済みプランが無効になった場合（`0A000`または`26000`）は、トランザクションの外で一度再試行します。アプリケーションが偏りのあるカラムや部分インデックスのために、実行のたびにカスタムクエリプランを必要とする場合は、接続で`.initialize("SET plan_cache_mode = 'force_custom_plan'")`を設定してください。接続URLに`statement_cache_capacity=0`を追加するか、`PostgresOptions`で`.statement_cache_capacity(0)`を呼び出すと、PgBouncerなどのトランザクションモードのプーラで無名ステートメントを使用します。PostgreSQLネイティブの`ENUM`カラムは、手動でcastすることなく、Rustの文字列と`#[derive(Enum)]`の値からバインドおよびカーソルページネーションを行えます。文字列、`Ulid`、JSON、`Vector`のバインディングでは、PostgreSQLがコンテキストからSQL型を推論するため、`concat('%', $1, '%')`や`($1 IS NULL OR status = $2)`のように、それらのパラメータに型のヒントを与えない生のSQL式には、`$1::text`のような明示的なcastが必要です。
- **フォールバックは`GET`と`HEAD`のみを処理します。** 存在しないページにフォームを送信する場合など、未知のURIに対するその他のリクエストは、フォールバックやそのミドルウェアを実行せずに`404`を返すようになりました。そのため、`PreventRequestForgery`から`403`が返されることはなくなりました。リクエストを別のアプリケーションに転送するフォールバックなど、他のメソッドも受け入れる必要がある場合は、代わりに`route.any("/{*path}", ..)`で登録してください。
- **Laravelは未知のAPI URIにJSONの`404`を返します。** アプリケーションがAPIルートを登録すると、LaravelはAPIプレフィックスの下にフォールバックを登録します。そのため、`/api/missing`のようなURIへのリクエストには、セッションを開始せずに`{"message":"Not Found"}`が返されます。`src/routes/api.rs`にフォールバックがある場合は、引き続きそちらが使われます。`route:list`には`/api/{fallback}`が表示されるようになりました。
- **サーバは75秒後にアイドル接続を閉じます。** 75秒間リクエストを送信しない接続は閉じられるようになりました。一方、処理中のリクエスト、イベントストリーム、WebSocketなどのアップグレードされた接続は開いたままになります。`serve`の前段にリバースプロキシやロードバランサがある場合は、`SERVER_IDLE_TIMEOUT`をプロキシの上流アイドルタイムアウトより大きくするか、`0`に設定してアイドル接続を開いたままにしてください。
- **APIルートは誤ったメソッドにJSONの`405`を返します。** `GET`ルートに対する`POST /api/version`のようなリクエストには、HTMLページの代わりに`{"message":"Method Not Allowed"}`が返されるようになりました。
- **フォールバックの回避策を削除します（任意）。** `src/routes/web.rs`のフォールバックから`.without_middleware::<PreventRequestForgery>()`を削除し、`src/routes/api.rs`から`route.fallback(async || laravel::abort(404))`を削除します。

```rust
// Before
route
    .fallback(async || laravel::abort(404))
    .without_middleware::<PreventRequestForgery>();

// After
route.fallback(async || laravel::abort(404));
```

---

<a name="v0-2-0"></a>
<!-- ## v0.2.0 -->
## v0.2.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### Declare `laravel::db::migrations!` at module level -->
#### Declare `laravel::db::migrations!` at module level

<!-- `laravel::db::migrations!` has moved from an expression-position macro (`laravel::db::migrations!("database/migrations")`) to a module-level declaration (`laravel::db::migrations!(fn migrations = "database/migrations");`) that defines a function returning `Migrations`. Moving the generated migration modules out of function bodies lets `rust-analyzer` index your migration files for completion, hover, go-to-definition, and inline diagnostics without `E0583` path errors. -->
`laravel::db::migrations!` は、式の位置で使用するマクロ (`laravel::db::migrations!("database/migrations")`) から、`Migrations` を返す関数を定義するモジュールレベルの宣言 (`laravel::db::migrations!(fn migrations = "database/migrations");`) に変更されました。生成されるマイグレーションモジュールを関数本体の外に移動することで、`rust-analyzer` が `E0583` パスエラーを起こすことなく、補完、ホバー、定義への移動、インライン診断のためにマイグレーションファイルをインデックスできるようになります。

<!-- **What to search for:** `migrations!(` across `src/` (especially `src/app.rs`, service providers implementing `ServiceProvider::register`, and any custom test helpers). -->
**検索対象:** `src/` 全体の `migrations!(` (特に `src/app.rs`、`ServiceProvider::register` を実装するサービスプロバイダー、およびカスタムのテストヘルパー)。

```rust
// Before (src/app.rs)
pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(laravel::db::migrations!("database/migrations"))
        .with_schema(laravel::db::schema!("database/schema"))
        // ...
}
```

```rust
// After (src/app.rs)
laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        // ...
}
```

<!-- Update service providers that register package or module migrations in the same way: -->
パッケージまたはモジュールのマイグレーションを登録するサービスプロバイダーも、同じように更新してください。

```rust
// Before (service provider)
impl ServiceProvider for BillingServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.migrations().add(laravel::db::migrations!("database/migrations"));
    }
}
```

```rust
// After (service provider)
laravel::db::migrations!(fn migrations = "database/migrations");

impl ServiceProvider for BillingServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.migrations().add(migrations());
    }
}
```

<!-- You may add a visibility modifier (`pub fn migrations = "..."` or `pub(crate) fn migrations = "..."`) if you need to call the generated function from another module. `laravel::db::schema!("database/schema")` did not change. -->
生成された関数を別のモジュールから呼び出す必要がある場合は、可視性修飾子 (`pub fn migrations = "..."` または `pub(crate) fn migrations = "..."`) を追加できます。`laravel::db::schema!("database/schema")` は変更されていません。

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Sticky database connections default to `true`.** Requests, console commands, and queued jobs that write to a database connection with read replicas now automatically read from the writer for the remainder of that unit of work. `first_or_create` and `update_or_create` also pin their initial lookup to the write connection. Set `DB_STICKY=false` (or call `.sticky(false)` on a `ConnectionConfig`) if your application intentionally relies on non-sticky reads.
- **Zero `Decimal` values preserve their scale when displayed or serialized.** A `Decimal` holding zero with a positive scale (such as a `DECIMAL(10, 2)` column holding `0.00`) now formats and serializes as `"0.00"` rather than `"0"`. Zero values with scale `0` still format as `"0"`. Check any tests or JSON snapshots asserting stringified zero decimals.
- **JSON key byte budget scales with `LimitBody`.** For JSON request bodies, the cumulative length of all keys (each counted with its parent prefixes) is now capped at ten times the route's `LimitBody` (20 MB at the default 2 MB limit; uncapped under `LimitBody::none()`), returning `413 Content Too Large` when exceeded. Validation error payloads are also capped at 256 KB of cumulative error bytes alongside the 1,000-field limit (always keeping at least the first error).
- **Database queue `jobs` table index changed to `(queue, id)` (optional).** `laravel::queue::tables!()` now creates a composite index on `("queue", "id")` instead of a single-column index on `"queue"` for faster ordered PostgreSQL queue polling. Existing PostgreSQL applications using the database queue driver may add a new migration indexing `jobs (queue, id)`.
-->
- **スティッキーデータベース接続のデフォルトが `true` になりました。** リードレプリカを持つデータベース接続に書き込むリクエスト、コンソールコマンド、およびキューに入れられたジョブは、その作業単位の残りの処理で、自動的に書き込み先から読み取るようになりました。`first_or_create` と `update_or_create` も、最初の検索を書き込み接続に固定します。アプリケーションが意図的に非スティッキーな読み取りに依存している場合は、`DB_STICKY=false` を設定してください (または `ConnectionConfig` で `.sticky(false)` を呼び出してください)。
- **ゼロの `Decimal` 値は、表示時またはシリアライズ時にスケールを保持します。** 正のスケールを持つゼロを格納した `Decimal` (たとえば、`0.00` を格納した `DECIMAL(10, 2)` 列) は、`"0"` ではなく `"0.00"` としてフォーマットおよびシリアライズされるようになりました。スケールが `0` のゼロ値は、引き続き `"0"` としてフォーマットされます。文字列化されたゼロの小数値を検証するテストや JSON スナップショットを確認してください。
- **JSON キーのバイト数上限が `LimitBody` に応じて変わります。** JSON リクエストボディでは、すべてのキーの累積長 (各キーに親のプレフィックスを含めて計算) が、ルートの `LimitBody` の 10 倍に制限されるようになり (デフォルトの 2 MB の制限では 20 MB、`LimitBody::none()` の場合は無制限)、超過すると `413 Content Too Large` を返します。バリデーションエラーのペイロードも、1,000 フィールドの制限に加え、エラーの累積バイト数が 256 KB に制限されます (常に少なくとも最初のエラーは保持されます)。
- **データベースキューの `jobs` テーブルのインデックスが `(queue, id)` に変更されました (任意)。** `laravel::queue::tables!()` は、PostgreSQL での順序付きキューポーリングを高速化するため、`"queue"` の単一列インデックスの代わりに、`("queue", "id")` の複合インデックスを作成するようになりました。データベースキュードライバーを使用する既存の PostgreSQL アプリケーションでは、`jobs (queue, id)` にインデックスを作成する新しいマイグレーションを追加できます。
