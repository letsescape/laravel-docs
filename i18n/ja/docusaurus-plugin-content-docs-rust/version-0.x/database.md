<!-- # Database -->
# Database

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Drivers](#drivers)
    - [SQLite](#sqlite)
    - [Defining more connections](#defining-more-connections)
    - [Time precision](#time-precision)
    - [Driver options](#typed-options-and-session-policy)
- [Running queries](#raw-queries)
    - [Running a select query](#running-a-select-query)
    - [Running insert, update, and delete statements](#running-insert-update-and-delete-statements)
    - [Binding values](#captured-bindings)
    - [Mapping rows to structs](#mapping-rows-to-structs)
    - [Returning inserted IDs and rows](#typed-and-bulk-returning-writes)
    - [JSON columns](#json-collections-and-identifiers)
    - [Enums, UUIDs, and IP addresses](#enums-and-ip-addresses)
    - [Dates and timestamps](#dates-and-timestamps)
    - [Decimals](#decimals)
    - [Streaming results](#scalars-streaming-and-multiple-results)
    - [Handling errors](#metadata-errors-and-escaping)
- [Transactions](#transactions)
    - [Handling deadlocks](#retrying-concurrency-failures)
    - [After-commit work](#after-commit-work-from-business-logic)
    - [Managing a transaction yourself](#managing-a-transaction-yourself)
- [Using multiple connections](#driver-neutral-connections)
    - [Scoped default connections](#scoped-default-connections)
    - [Adding connections at runtime](#laziness-and-dynamic-connections)
- [Read and write connections](#read-and-write-connections)
    - [Preventing stale reads across requests](#preventing-stale-database-reads)
- [Listening for queries](#query-diagnostics)
- [Native SQLx access](#native-sqlx-access)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Almost every modern web application interacts with a database. Built on [SQLx](https://github.com/launchbadge/sqlx), Laravel provides first-party support for PostgreSQL, MySQL, MariaDB, and SQLite, whether you are working with raw SQL via `db::query!`, the fluent [query builder](queries.md), or [models](models.md). -->
ほぼすべての現代的な Web アプリケーションはデータベースとやり取りします。[SQLx](https://github.com/launchbadge/sqlx) を基盤とする Laravel は、`db::query!` の生 SQL、Fluent [query builder](queries.md)、[models](models.md) のいずれでも PostgreSQL、MySQL、MariaDB、SQLite を公式サポートします。

<!-- Most of your application's queries will go through models and the query builder. This guide walks through configuring your database connections, working with transactions and read replicas, and writing raw SQL when a query is clearest in SQL itself. To create and modify tables, see [migrations](migrations.md). -->
大半のクエリはモデルとクエリビルダを使います。このガイドでは接続設定、トランザクションと読み取りレプリカ、SQL で表すのが最も明確な場合の生 SQL の書き方を説明します。テーブルの作成と変更は [migrations](migrations.md) を参照してください。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Database settings live in `src/config/database.rs`. New applications define a single `postgres` connection by default. Configure the default connection name with `DB_CONNECTION` and its connection string with `DATABASE_URL`: -->
設定は `src/config/database.rs` にあります。新規アプリケーションはデフォルトで `postgres` 接続を 1 つ定義します。`DB_CONNECTION` で既定の接続名、`DATABASE_URL` で接続文字列を設定してください。

```ini
DB_CONNECTION=postgres
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- Laravel selects the driver from the URL scheme: `postgres://`, `mysql://`, `mariadb://`, or `sqlite:`. Although MySQL and MariaDB share a wire protocol, their SQL syntax differs in places, so use `mariadb://` for MariaDB servers so the query builder generates MariaDB-compatible SQL. -->
Laravel は URL スキームの `postgres://`、`mysql://`、`mariadb://`、`sqlite:` からドライバを選びます。MySQL と MariaDB は通信プロトコルを共有しますが SQL の一部が異なるため、MariaDB には `mariadb://` を使って互換 SQL を生成させてください。

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Each database driver is enabled via a Cargo feature on `laravel-rust` so your application only compiles the drivers it uses. New applications enable `database-postgres` in `Cargo.toml`. To switch drivers or add another database engine, update the feature list in `Cargo.toml`: -->
ドライバは `laravel-rust` の Cargo 機能で有効化するため、使用するものだけをコンパイルします。新規アプリでは `Cargo.toml` の `database-postgres` が有効です。変更や別エンジンの追加には `Cargo.toml` の機能一覧を更新してください。

```toml
[dependencies]
laravel-rust = { version = "0.1", features = ["database-postgres", "database-sqlite"] }
```

| 機能 | データベース |
| --- | --- |
| `database-postgres` | PostgreSQL |
| `database-mysql` | MySQL と MariaDB |
| `database-sqlite` | SQLite |

<!-- Without a driver feature, the `laravel::db` module doesn't exist, and the database session, cache, and queue drivers can't run. -->
ドライバ機能がなければ `laravel::db` モジュールは存在せず、データベースのセッション、キャッシュ、キュードライバも動作しません。

<a name="sqlite"></a>
<!-- ### SQLite -->
### SQLite

<!-- SQLite keeps the entire database in a single file with no separate server to run, making it convenient for local development and small applications. To use it instead of PostgreSQL, replace `database-postgres` with `database-sqlite` in `Cargo.toml`, then configure your `.env` file: -->
SQLite はサーバー不要で全データを 1 ファイルに保存するため、ローカル開発や小規模アプリに便利です。PostgreSQL から切り替えるには、`Cargo.toml` の `database-postgres` を `database-sqlite` に変え、`.env` を設定します。

```ini
DB_CONNECTION=sqlite
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc
```

<!-- The path is relative to your application's root directory. `mode=rwc` creates the file on first use, provided the parent directory already exists. -->
パスはアプリケーションのルートからの相対パスです。親ディレクトリが存在すれば `mode=rwc` が初回使用時にファイルを作成します。

<!-- You may also set SQLite's [`journal_mode`](https://www.sqlite.org/pragma.html#pragma_journal_mode), [`synchronous`](https://www.sqlite.org/pragma.html#pragma_synchronous), and `busy_timeout` (in milliseconds) in the URL. Options you leave out keep their defaults. For example, the `wal` journal mode lets reads continue while another connection writes: -->
URL で SQLite の [`journal_mode`](https://www.sqlite.org/pragma.html#pragma_journal_mode)、[`synchronous`](https://www.sqlite.org/pragma.html#pragma_synchronous)、`busy_timeout`（ミリ秒）も設定できます。省略した項目はデフォルトを維持します。たとえば `wal` は別接続の書き込み中も読み取りを許可します。

```ini
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc&journal_mode=wal&synchronous=normal
```

<a name="defining-more-connections"></a>
<!-- ### Defining more connections -->
### Defining more connections

<!-- When your application talks to more than one database, such as a separate reporting database, register additional named connections in `src/config/database.rs`. Start from `Database::from_env(env)` so your default connection continues to read `DB_CONNECTION`, `DATABASE_URL`, `DB_MAX_CONNECTIONS`, `DB_TIME_PRECISION`, and the [read and write](#read-and-write-connections) variables from the environment: -->
報告用データベースなど複数のデータベースと通信するなら、`src/config/database.rs` に名前付き接続を追加します。デフォルト接続が `DB_CONNECTION`、`DATABASE_URL`、`DB_MAX_CONNECTIONS`、`DB_TIME_PRECISION` と [read and write](#read-and-write-connections) の変数を読み続けるよう、`Database::from_env(env)` から始めてください。

```rust
use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);

    database.add_connection(
        "reporting",
        ConnectionConfig::new(env.get("REPORTING_DATABASE_URL").unwrap_or_default())
            .max_connections(20),
    );

    database
}
```

<!-- By default, each connection maintains a pool of up to 10 open connections. Under heavy concurrency, you can raise the default connection's pool size with `DB_MAX_CONNECTIONS`, keeping the combined total across all application instances below your database server's connection limit: -->
各接続はデフォルトで最大 10 本の接続プールを維持します。同時実行が多い場合、`DB_MAX_CONNECTIONS` で増やせますが、全アプリケーションインスタンスの合計をサーバーの接続上限未満に保ってください。

```ini
DB_MAX_CONNECTIONS=20
```

<!-- For additional connections, chain `max_connections` on `ConnectionConfig`, as shown on `reporting` above. Queries wait up to 30 seconds to acquire a connection from the pool before returning an error. To adjust pool timeouts, call `acquire_timeout`, `idle_timeout`, or `max_lifetime` on `ConnectionConfig`, such as `.acquire_timeout(5.seconds())`. -->
追加接続は上の `reporting` のように `ConnectionConfig` へ `max_connections` をチェーンします。クエリは接続取得を最大 30 秒待ち、その後エラーを返します。調整には `.acquire_timeout(5.seconds())` のように `ConnectionConfig` の `acquire_timeout`、`idle_timeout`、`max_lifetime` を呼びます。

<!-- Laravel opens connection pools lazily on the first query, so an unreachable database does not prevent your application from booting unless your own boot hooks query it. -->
Laravel は初回クエリでプールを遅延開設するため、独自の起動フックで問い合わせない限り、接続不能でも起動を妨げません。

<!-- To run a query on a named connection, see [Using multiple connections](#driver-neutral-connections). -->
名前付き接続での実行は [Using multiple connections](#driver-neutral-connections) を参照してください。

<a name="time-precision"></a>
<!-- ### Time precision -->
### Time precision

<!-- By default, each database connection stores timestamps, date-times, and times with microsecond precision (6 fractional digits of seconds), matching the maximum precision supported by PostgreSQL and MySQL. Before sending a time value to the database, Laravel truncates it to the connection's precision rather than letting the database round it, and the [schema builder's](schema.md#column-types) time columns use the same precision by default. That way, a row written at `laravel::now()` is never rounded forward into the future, so a query for records up to `laravel::now()` always finds it. -->
各接続はデフォルトで PostgreSQL と MySQL の最大精度に合わせ、タイムスタンプ、日時、時刻をマイクロ秒精度（秒の小数 6 桁）で保存します。Laravel は送信前に接続の精度へ切り捨て、データベースに丸めさせません。[schema builder's](schema.md#column-types) 時刻カラムも同じ精度です。これにより `laravel::now()` で保存した行が未来へ丸められず、`laravel::now()` までを検索するクエリで常に見つかります。

<!-- To store whole seconds instead, or any other precision from `0` to `6`, set `DB_TIME_PRECISION` in your `.env` file: -->
秒単位、または `0` から `6` の別の精度で保存するには `.env` の `DB_TIME_PRECISION` を設定します。

```ini
DB_TIME_PRECISION=0
```

<!-- For additional connections, chain `time_precision` on `ConnectionConfig` in `src/config/database.rs`: -->
追加接続は `src/config/database.rs` の `ConnectionConfig` に `time_precision` をチェーンします。

```rust
database.add_connection(
    "legacy",
    ConnectionConfig::new("mysql://app@10.0.0.5/legacy").time_precision(0),
);
```

<!-- When customizing a column with `.precision(n)` in a migration, give it at least the connection's precision. A column with less precision than its connection causes the database to round incoming values instead of truncating them, while a column with higher precision still only receives values truncated to the connection's precision. -->
マイグレーションで `.precision(n)` を指定する場合は、接続以上の精度にしてください。低いとデータベースが切り捨てず丸め、高くても接続の精度に切り捨てた値しか受け取りません。

> [!NOTE]
> マイグレーション済みのアプリで `DB_TIME_PRECISION` を変える場合は、`.precision(n).change()` で既存の時刻カラムを更新するマイグレーションを追加してください。

<a name="typed-options-and-session-policy"></a>
<!-- ### Driver options -->
### Driver options

<!-- For TLS, Unix sockets, or other settings that don't fit in a URL, build the connection in `src/config/database.rs` from SQLx's options for your driver. `initialize` runs SQL each time the pool opens a new connection: -->
TLS、Unix ソケットなど URL で表しにくい設定は、`src/config/database.rs` で SQLx のドライバオプションから構築します。`initialize` は新しい接続を開くたびに SQL を実行します。

```rust
use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};
use laravel::db::sqlx::postgres::{PgConnectOptions, PgSslMode};

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);

    let postgres = ConnectionConfig::postgres(
        PgConnectOptions::new()
            .host("db.internal")
            .username("app")
            .database("app")
            .ssl_mode(PgSslMode::Require),
    )
    .initialize("SET search_path TO app, public");

    database.add_connection("postgres", postgres);

    database
}
```

<!-- `ConnectionConfig::mysql`, `ConnectionConfig::mariadb`, and `ConnectionConfig::sqlite` accept the same builder options. When replacing the default connection with driver options, chain `max_connections` or `time_precision` directly on the `ConnectionConfig` if you need a custom pool size or time precision. -->
`ConnectionConfig::mysql`、`ConnectionConfig::mariadb`、`ConnectionConfig::sqlite` も同じビルダオプションを受け取ります。既定接続をオプションで置き換えて独自のプールサイズや精度が必要な場合は、`ConnectionConfig` へ `max_connections` や `time_precision` を直接チェーンします。

<a name="raw-queries"></a>
<!-- ## Running queries -->
## Running queries

<!-- Once your connection is configured, you may run queries with the `db::query!` macro. Write your SQL as usual, and wrap any Rust variable in braces. The macro binds each one as a query parameter, so a variable can never inject SQL. This handler finds a user by the ID in the URL, and responds with a `404` when there's no such user: -->
設定後は `db::query!` で実行できます。通常の SQL に Rust 変数を波括弧で入れます。各値はパラメータにバインドされるため SQL インジェクションはできません。次のハンドラーは URL の ID でユーザーを検索し、なければ `404` を返します。

```rust
use laravel::db;
use laravel::prelude::*;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<String> {
    let user = db::query!("SELECT id, name FROM users WHERE id = {id}")
        .select_one()
        .await?
        .or_abort(404)?;

    let name: String = user.try_get("name")?;

    Ok(name)
}
```

<!-- The macro runs the query on your default connection. It doesn't check the SQL against your schema when you compile, so a misspelled column is an error when the query runs, not a compile error. -->
マクロはデフォルト接続で実行します。コンパイル時にスキーマと照合しないため、カラム名の誤記は実行時エラーになります。

<a name="running-a-select-query"></a>
<!-- ### Running a select query -->
### Running a select query

<!-- `select` returns every matching row, and `select_one` returns the first, if there is one. Read a row's columns with `try_get`, by name or by zero-based position: -->
`select` は一致する全行、`select_one` は存在すれば最初の行を返します。`try_get` に名前か 0 始まりの位置を渡して読みます。

```rust
use laravel::db;

let active = true;

let users = db::query!("SELECT id, name FROM users WHERE active = {active}")
    .select()
    .await?;

for user in users {
    let name: String = user.try_get("name")?;
}
```

<!-- Most of the time you'll want rows as structs instead, as [Mapping rows to structs](#mapping-rows-to-structs) shows. When a query returns a single value, such as a count, `scalar` returns it directly. It returns `None` when there's no row: -->
多くの場合は [Mapping rows to structs](#mapping-rows-to-structs) のように構造体が便利です。件数など単一値のクエリには `scalar` を使い、行がなければ `None` が返ります。

```rust
let count = db::query!("SELECT COUNT(*) FROM users").scalar::<i64>().await?.unwrap_or(0);
```

<!-- When calling a stored procedure that returns multiple result sets, use `select_result_sets` to collect each set in order and read its `rows`: -->
複数の結果セットを返すストアドプロシージャは、`select_result_sets` で順番に収集し、その `rows` を読みます。

```rust
let account_id = 42;

let sets = db::query!("CALL account_summary({account_id})")
    .select_result_sets()
    .await?;

for row in &sets[0].rows {
    let balance: i64 = row.try_get("balance")?;
}

for row in &sets[1].rows {
    let invoice_id: i64 = row.try_get("id")?;
}
```

<a name="running-insert-update-and-delete-statements"></a>
<!-- ### Running insert, update, and delete statements -->
### Running insert, update, and delete statements

<!-- Use the `insert`, `update`, and `delete` methods to execute write statements against the database. Both `update` and `delete` return the number of rows affected by the query: -->
書き込みには `insert`、`update`、`delete` を使います。`update` と `delete` は影響した行数を返します。

```rust
use laravel::db;

let (name, email) = ("Taylor", "taylor@example.com");

db::query!("INSERT INTO users (name, email) VALUES ({name}, {email})")
    .insert()
    .await?;

let updated = db::query!("UPDATE users SET votes = 100 WHERE name = {name}")
    .update()
    .await?;

let deleted = db::query!("DELETE FROM users WHERE votes < 10").delete().await?;
```

<!-- To get the new row's ID back, see [Returning inserted IDs and rows](#typed-and-bulk-returning-writes). For statements that return nothing, such as `DROP TABLE`, use `statement`: -->
新規行の ID 取得は [Returning inserted IDs and rows](#typed-and-bulk-returning-writes) を参照してください。`DROP TABLE` など戻り値のない文には `statement` を使います。

```rust
db::query!("DROP TABLE users").statement().await?;
```

<!-- To run multiple statements separated by semicolons, use `unprepared`. Because it sends the SQL directly as written without preparing it, it cannot bind values and returns an error if the query contains any captured variables: -->
セミコロンで区切った複数文には `unprepared` を使います。準備せずそのまま送るため値をバインドできず、キャプチャ変数があるとエラーになります。

```rust
db::query!(
    "CREATE TABLE audit_logs (id INTEGER PRIMARY KEY, message TEXT);
     CREATE INDEX audit_logs_message_index ON audit_logs (message);"
)
.unprepared()
.await?;
```

<a name="captured-bindings"></a>
<!-- ### Binding values -->
### Binding values

<!-- A capture may name a variable or a field, such as `{email}`, `{user.id}`, or `{form.address.city}`. The macro borrows each one, so you can keep using your variables afterward. It accepts only names and fields, so compute anything else, such as a method call, into a variable first. -->
キャプチャは `{email}`、`{user.id}`、`{form.address.city}` のような変数やフィールドです。借用するため後でも使えます。名前とフィールドしか許容しないため、メソッド呼び出しなどは先に変数へ計算してください。

<!-- To match against a list, spread a `Vec`, array, or slice with `{...name}`. It binds one parameter per item: -->
リストと照合するには `{...name}` で `Vec`、配列、スライスを展開します。項目ごとに 1 パラメータをバインドします。

```rust
use laravel::db;

let roles = vec!["admin", "editor"];

let users = db::query!("SELECT * FROM users WHERE role IN ({...roles})")
    .select()
    .await?;
```

<!-- An empty list returns an error without running the query, so check for one first when the list comes from input. Place captures outside SQL quotes and comments, and write a literal brace as `{{` or `}}`. -->
空リストは実行せずエラーになるため、入力由来なら先に確認します。キャプチャは SQL の引用符やコメントの外に置き、波括弧そのものは `{{` または `}}` と書きます。

<a name="bulk-row-expansion"></a>
<!-- #### Inserting many rows -->
#### Inserting many rows

<!-- To insert a collection in one statement, expand it with `{...users(name, email)}`. The expansion writes one parenthesized row per item, binding the fields you list: -->
コレクションを 1 文で挿入するには `{...users(name, email)}` で展開します。各項目の括弧付き行を作り、指定フィールドをバインドします。

```rust
use laravel::db;

struct NewUser {
    name: String,
    email: String,
}

let users = vec![
    NewUser { name: "Taylor".into(), email: "taylor@example.com".into() },
    NewUser { name: "Jess".into(), email: "jess@example.com".into() },
];

let inserted = db::query!("INSERT INTO users (name, email) VALUES {...users(name, email)}")
    .insert()
    .await?;

let count = inserted.rows_affected();
```

<!-- Put the expansion directly after `VALUES`, without parentheses around it. Each field is a parameter, and PostgreSQL and MySQL allow 65,535 parameters in one query, while SQLite allows 32,766. Insert a larger collection in chunks. -->
展開は括弧で囲まず `VALUES` 直後に置きます。各フィールドはパラメータになり、PostgreSQL と MySQL は 65,535 個、SQLite は 32,766 個までです。大きいコレクションは分割してください。

<a name="mapping-rows-to-structs"></a>
<!-- ### Mapping rows to structs -->
### Mapping rows to structs

<!-- To map rows into your own structs, derive `db::FromRow` and call `select_as` or `select_one_as`. Fields map to columns by name, and `#[db(rename = "...")]` maps a field to a column with another name: -->
構造体へマッピングするには `db::FromRow` を導出し `select_as` または `select_one_as` を呼びます。名前で対応し、`#[db(rename = "...")]` で異なるカラム名を指定できます。

```rust
use laravel::db;

#[derive(Debug, db::FromRow)]
struct Subscriber {
    id: i64,
    #[db(rename = "email_address")]
    email: String,
    nickname: Option<String>,
}

let id = 42;

let subscriber: Option<Subscriber> =
    db::query!("SELECT id, email_address, nickname FROM subscribers WHERE id = {id}")
        .select_one_as()
        .await?;

let subscribers = db::query!("SELECT id, email_address, nickname FROM subscribers")
    .select_as::<Subscriber>()
    .await?;
```

<!-- Mapping ignores extra columns. A missing column, or a NULL in a field that isn't an `Option`, returns an error. To read one column from every row, map each row to the column's type: -->
余分なカラムは無視します。カラムの欠落や `Option` 以外のフィールドの NULL はエラーです。各行の単一カラムを読むには、その型へマッピングします。

```rust
let ids = db::query!("SELECT id FROM users WHERE active").select_as::<i64>().await?;
```

<!-- `#[db(json)]` decodes a JSON column into any field that implements `Deserialize`. On an `Option` field, both SQL NULL and JSON `null` read as `None`: -->
`#[db(json)]` は JSON カラムを `Deserialize` 実装フィールドへデコードします。`Option` では SQL NULL と JSON `null` はともに `None` です。

```rust
#[derive(db::FromRow)]
struct User {
    id: i64,
    #[db(json)]
    roles: Vec<String>,
    #[db(json)]
    preferences: Option<serde_json::Value>,
}
```

<!-- To map a column into a single-field wrapper struct, derive `Newtype`, which the [prelude](prelude.md) imports. The struct then binds and decodes as the value it wraps, so it works as a `FromRow` field and as a [model](models.md) column: -->
単一フィールドのラッパー構造体にするには [prelude](prelude.md) の `Newtype` を導出します。内包する値としてバインド・デコードされ、`FromRow` のフィールドや [model](models.md) のカラムとして使えます。

```rust
use laravel::db;
use laravel::prelude::*;

#[derive(Debug, Newtype)]
struct Email(String);

#[derive(Debug, db::FromRow)]
struct Subscriber {
    id: i64,
    email: Email,
}
```

<!-- For custom conversions, such as parsing an IANA timezone name from a text column into a `TimeZone`, implement `db::Decode`. `index` is the column's zero-based position in the row, which you can pass to `row.try_get` to read the underlying database value: -->
文字列の IANA 時間帯名を `TimeZone` に解析するなどの変換には `db::Decode` を実装します。`index` は 0 始まりのカラム位置で、`row.try_get` へ渡して元の値を読めます。

```rust
use laravel::db::{AnyRow, Decode};
use laravel::time::tz::TimeZone;

struct UserTimeZone(TimeZone);

impl Decode for UserTimeZone {
    fn decode(row: &AnyRow, index: usize) -> laravel::Result<Self> {
        let name: String = row.try_get(index)?;

        Ok(Self(TimeZone::get(&name)?))
    }
}
```

<a name="typed-and-bulk-returning-writes"></a>
<!-- ### Returning inserted IDs and rows -->
### Returning inserted IDs and rows

<!-- To retrieve the ID of a newly inserted row, call `insert_returning_id`. Include a `RETURNING id` clause on PostgreSQL and SQLite; on MySQL and MariaDB, omit the clause and Laravel automatically reads the auto-increment ID: -->
新規行の ID は `insert_returning_id` で取得します。PostgreSQL と SQLite には `RETURNING id` を含め、MySQL と MariaDB では省略すると自動採番 ID を読み取ります。

```rust
use laravel::db;

let name = "Taylor";

let id: Option<i64> = db::query!("INSERT INTO users (name) VALUES ({name}) RETURNING id")
    .insert_returning_id()
    .await?;
```

<!-- To get whole rows back from a write, write a `RETURNING` clause and use one of the returning methods. The `_as` methods map the rows with `db::FromRow`: -->
行全体を返すには `RETURNING` と返却用メソッドを使います。`_as` は `db::FromRow` でマッピングします。

```rust
#[derive(db::FromRow)]
struct User {
    id: i64,
    name: String,
}

let (id, name) = (42, "Taylor Otwell");

let user = db::query!("UPDATE users SET name = {name} WHERE id = {id} RETURNING id, name")
    .update_returning_as::<User>()
    .await?;
```

| 文 | 最初の行 `Option<T>` | 全行 `Vec<T>` |
| --- | --- | --- |
| `INSERT` | `insert_returning_as` | `insert_returning_all_as` |
| `UPDATE` | `update_returning_as` | `update_returning_all_as` |
| `DELETE` | `delete_returning_as` | `delete_returning_all_as` |

<!-- Each method also has a raw variant without the `_as` suffix, such as `insert_returning` or `update_returning_all`, which returns `AnyRow` values you can read with `try_get`: -->
各メソッドには `insert_returning` や `update_returning_all` のような `_as` なしの形式もあり、`try_get` で読む `AnyRow` を返します。

```rust
if let Some(row) = db::query!(
    "UPDATE users SET name = {name} WHERE id = {id} RETURNING id, name"
)
.update_returning()
.await?
{
    let updated_name: String = row.try_get("name")?;
}
```

<!-- PostgreSQL and SQLite support `RETURNING` on `INSERT`, `UPDATE`, and `DELETE`, MariaDB supports it on `INSERT` and `DELETE`, and MySQL does not support `RETURNING`. -->
PostgreSQL と SQLite は `INSERT`、`UPDATE`、`DELETE` の `RETURNING`、MariaDB は `INSERT` と `DELETE` をサポートし、MySQL は `RETURNING` 非対応です。

<a name="json-collections-and-identifiers"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- To store a custom Rust type as JSON, derive `db::Json` alongside Serde's traits. Bind it in queries as a standard parameter and read it back with `try_get` or as a `FromRow` field: -->
独自の型を JSON にするには、Serde のトレイトとともに `db::Json` を導出します。通常のパラメータとしてバインドし、`try_get` または `FromRow` フィールドで読みます。

```rust
use laravel::db;
use laravel::prelude::*;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, db::Json)]
struct Preferences {
    theme: String,
    notifications: bool,
}

let id = 42;
let preferences = Preferences { theme: "dark".into(), notifications: true };

db::query!("UPDATE users SET preferences = {preferences} WHERE id = {id}")
    .update()
    .await?;

let row = db::query!("SELECT preferences FROM users WHERE id = {id}")
    .select_one()
    .await?
    .or_abort(404)?;

let preferences: Preferences = row.try_get("preferences")?;
```

<!-- A `Vec` or other collection captured as `{roles}` binds as a single JSON value, while `{...roles}` spreads it into one parameter per item. PostgreSQL and MySQL store JSON in native JSON columns, and SQLite stores it as text. -->
`{roles}` の `Vec` などは単一 JSON 値としてバインドし、`{...roles}` は項目ごとに展開します。PostgreSQL と MySQL はネイティブ JSON カラム、SQLite はテキストで保存します。

<a name="enums-and-ip-addresses"></a>
<!-- ### Enums, UUIDs, and IP addresses -->
### Enums, UUIDs, and IP addresses

<!-- To store an enum without fields as text, derive `Enum`, which the [prelude](prelude.md) imports. It uses the same names as Serde, so `#[serde(rename_all)]` and `#[serde(rename)]` decide what's stored: -->
フィールドなしの列挙型をテキスト保存するには [prelude](prelude.md) の `Enum` を導出します。Serde と同じ名前を使うため `#[serde(rename_all)]` と `#[serde(rename)]` が保存値を決めます。

```rust
use laravel::db;
use laravel::prelude::*;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
enum Status {
    PendingReview,
    Active,
}

let id = 42;
let status = Status::PendingReview;

db::query!("UPDATE posts SET status = {status} WHERE id = {id}")
    .update()
    .await?;
```

<!-- This stores `pending_review`. Reading a string that matches no variant returns an error. For enums whose variants hold data, derive `db::Json` instead and store them in a JSON column such as `table.json("payment_method")` or `table.jsonb("payment_method")`: -->
これは `pending_review` を保存します。一致するバリアントがない文字列はエラーです。データを持つ列挙型は `db::Json` を導出し、`table.json("payment_method")` や `table.jsonb("payment_method")` の JSON カラムに保存します。

```rust
use laravel::db;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, db::Json)]
enum PaymentMethod {
    Card { last4: String },
    BankTransfer,
}

let id = 42;
let method = PaymentMethod::Card { last4: "4242".into() };

db::query!("UPDATE orders SET payment_method = {method} WHERE id = {id}")
    .update()
    .await?;
```

<!-- For UUIDs and ULIDs, use `laravel::str::Uuid` and `laravel::str::Ulid`. A `Uuid` binds as a native UUID on PostgreSQL and as text on other databases, and a `Ulid` always binds as text. `IpAddr` binds as text too, so store it in a text column, as the schema builder's `ip_address` column does: -->
UUID と ULID には `laravel::str::Uuid`、`laravel::str::Ulid` を使います。`Uuid` は PostgreSQL でネイティブ UUID、それ以外はテキスト、`Ulid` は常にテキストです。`IpAddr` もテキストなので、スキーマビルダの `ip_address` と同様にテキストカラムに保存します。

```rust
use std::net::IpAddr;

use laravel::db;
use laravel::str::{self, Ulid, Uuid};

let id: Uuid = str::uuid();
let trace_id: Ulid = str::ulid();
let ip_address: IpAddr = "203.0.113.7".parse()?;

db::query!(
    "INSERT INTO logins (id, trace_id, ip_address) VALUES ({id}, {trace_id}, {ip_address})"
)
.insert()
.await?;
```

<a name="dates-and-timestamps"></a>
<!-- ### Dates and timestamps -->
### Dates and timestamps

<!-- Dates and times use the types in [`laravel::time`](time.md): -->
日時には [`laravel::time`](time.md) の型を使います。

```rust
use laravel::db;
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::time::civil::Date;

let id = 42;
let ships_on: Date = "2026-11-20".parse()?;
let paid_at = laravel::now().timestamp();

db::query!("UPDATE orders SET ships_on = {ships_on}, paid_at = {paid_at} WHERE id = {id}")
    .update()
    .await?;

let order = db::query!("SELECT ships_on, paid_at FROM orders WHERE id = {id}")
    .select_one()
    .await?
    .or_abort(404)?;

let paid_at: Option<Timestamp> = order.try_get("paid_at")?;
```

| Rust の型 | 保持する値 | PostgreSQL | MySQL | SQLite |
| --- | --- | --- | --- | --- |
| `time::civil::Date` | 暦日 | `DATE` | `DATE` | テキスト |
| `time::civil::Time` | 一日の時刻 | `TIME` | `TIME` | テキスト |
| `time::civil::DateTime` | 時間帯なしの日時 | `TIMESTAMP` | `DATETIME` | テキスト |
| `time::Timestamp` | 特定の瞬間 | `TIMESTAMPTZ` または `TIMESTAMP` | `TIMESTAMP` または `DATETIME` | テキスト |

<!-- Laravel stores times in UTC, so a `Timestamp` field reads the schema builder's `timestamps()` columns on every database, even though some of those columns have no timezone. -->
Laravel は UTC で保存するため、`Timestamp` は時間帯のないカラムも含め、全データベースの `timestamps()` を読み取れます。

<a name="decimals"></a>
<!-- ### Decimals -->
### Decimals

<!-- For exact decimals such as prices or account balances, use `laravel::numeric::Decimal` rather than floating-point numbers: -->
価格や残高など正確な十進数には、浮動小数点ではなく `laravel::numeric::Decimal` を使います。

```rust
use laravel::db;
use laravel::numeric::Decimal;
use laravel::prelude::*;

let id = 42;
let subtotal: Decimal = "149.99".parse()?;
let tax: Decimal = "12.37".parse()?;
let total = (&subtotal + &tax).round(2);

db::query!("UPDATE orders SET total = {total} WHERE id = {id}")
    .update()
    .await?;

let order = db::query!("SELECT total FROM orders WHERE id = {id}")
    .select_one()
    .await?
    .or_abort(404)?;

let total: Decimal = order.try_get("total")?;
```

<!-- `Decimal` supports standard arithmetic (`+`, `-`, `*`, `/`), comparisons, and rounding helpers such as `.round(2)` and `.with_scale(2)`. Borrow operands like `&subtotal + &tax` when you want to reuse them afterward. -->
`Decimal` は算術（`+`、`-`、`*`、`/`）、比較、`.round(2)` や `.with_scale(2)` などに対応します。再利用する場合は `&subtotal + &tax` のようにオペランドを借用します。

<!-- `Decimal` maps to `NUMERIC` on PostgreSQL, `DECIMAL` on MySQL, and `NUMERIC` or text on SQLite. Parse decimals from strings rather than floats so they preserve every digit. Because SQLite has no native exact decimal type and stores fractional `NUMERIC` values as floating-point numbers (roughly 15 digits of precision), store higher-precision decimals in a text column on SQLite. -->
`Decimal` は PostgreSQL の `NUMERIC`、MySQL の `DECIMAL`、SQLite の `NUMERIC` またはテキストへ対応します。全桁を保つには浮動小数点ではなく文字列から解析してください。SQLite は正確な十進数型がなく、小数の `NUMERIC` は約 15 桁の浮動小数点になるため、より高精度ならテキストカラムに保存します。

<a name="scalars-streaming-and-multiple-results"></a>
<!-- ### Streaming results -->
### Streaming results

<!-- `select` loads every matching row into memory at once, which can exhaust memory when processing large tables such as a full subscriber list. To process rows one at a time, call `each` with an async closure; iteration stops immediately on the first error: -->
`select` は全行を一度にメモリへ載せるため、全購読者など大きな表ではメモリ不足になる場合があります。1 行ずつなら非同期クロージャを `each` に渡します。最初のエラーで停止します。

```rust
use laravel::db;

db::query!("SELECT email FROM subscribers").each(async |row| {
    let email: String = row.try_get("email")?;

    // Send the newsletter...

    Ok(())
}).await?;
```

<!-- `each` keeps a connection from the pool until it finishes, so keep slow work out of the closure. The closure can't change variables outside it. To collect rows, keep a running total, or stop early, use `cursor`, which returns a stream of rows: -->
`each` は完了まで接続を保持するため、クロージャで遅い処理を避けてください。外の変数も変更できません。収集、累計、早期終了には行ストリームを返す `cursor` を使います。

```rust
use laravel::db;
use laravel::stream::TryStreamExt;

let mut cursor = db::query!("SELECT id, email FROM subscribers ORDER BY id").cursor();
let mut sent = 0;

while let Some(row) = cursor.try_next().await? {
    let email: String = row.try_get("email")?;

    // Send the newsletter...

    sent += 1;
}
```

<!-- To map each streamed row directly into a struct deriving `db::FromRow`, use `cursor_as`: -->
ストリームの各行を `db::FromRow` の構造体へ直接マッピングするには `cursor_as` を使います。

```rust
use laravel::db;
use laravel::stream::TryStreamExt;

#[derive(db::FromRow)]
struct Subscriber {
    id: i64,
    email: String,
}

let mut cursor = db::query!("SELECT id, email FROM subscribers ORDER BY id")
    .cursor_as::<Subscriber>();

while let Some(subscriber) = cursor.try_next().await? {
    tracing::info!(id = subscriber.id, email = %subscriber.email, "Processing subscriber");
}
```

<a name="metadata-errors-and-escaping"></a>
<!-- ### Handling errors -->
### Handling errors

<!-- Query failures return standard `laravel::Error` values, so propagating them with `?` from a handler produces a `500` response. Each error message includes the database error, connection name, driver, and SQL query, such as `no such table: subscribers (Connection: primary, Driver: SQLite, SQL: INSERT INTO subscribers (email) VALUES (?))`. Bound values are omitted from the message, and the error tracks the call site that built the query. To handle specific constraint failures, such as a duplicate email address, inspect the error with `db::is_unique_violation`: -->
失敗は通常の `laravel::Error` なので、ハンドラーで `?` を使うと `500` になります。メッセージには `no such table: subscribers (Connection: primary, Driver: SQLite, SQL: INSERT INTO subscribers (email) VALUES (?))` のように DB エラー、接続名、ドライバ、SQL が含まれます。バインド値は省略し、構築した呼び出し位置を追跡します。メール重複などの制約違反は `db::is_unique_violation` で調べます。

```rust
use laravel::db;
use laravel::prelude::*;

#[laravel::input]
#[validate(anyone)]
pub struct Subscribe {
    #[validate(required, email)]
    email: String,
}

pub async fn subscribe(
    Valid(Subscribe { email }): Valid<Subscribe>,
) -> laravel::Result<Redirect> {
    match db::query!("INSERT INTO subscribers (email) VALUES ({email})").insert().await {
        Ok(_) => {}
        Err(error) if db::is_unique_violation(&error) => {
            // Already subscribed...
        }
        Err(error) => return Err(error),
    }

    Ok(Redirect::back())
}
```

<!-- Laravel provides helpers to classify common database errors across PostgreSQL, MySQL, MariaDB, and SQLite: -->
Laravel は PostgreSQL、MySQL、MariaDB、SQLite に共通するエラー分類ヘルパを提供します。

| ヘルパ | 対象 |
| --- | --- |
| `db::is_unique_violation(&error)` | 一意キーまたは主キー制約違反 |
| `db::is_foreign_key_violation(&error)` | 外部キー制約違反 |
| `db::is_check_violation(&error)` | `CHECK` 制約違反 |
| `db::is_lost_connection(&error)` | 接続断、サーバー再起動、フェイルオーバーで読み取り専用になったプライマリ |

<a name="transactions"></a>
<!-- ## Transactions -->
## Transactions

<!-- When transferring funds between two accounts, both updates must succeed or fail together. Use `db::transaction` to run an async closure inside a database transaction on the default connection; Laravel commits automatically when the closure returns `Ok` and rolls back on error: -->
口座間送金では両方の更新が一緒に成功または失敗する必要があります。`db::transaction` で既定接続のトランザクション内で非同期クロージャを実行します。`Ok` なら自動コミット、エラーならロールバックします。

```rust
use laravel::db;

let (from, to, amount) = (1_i64, 2_i64, 25_i64);

db::transaction(async |tx| {
    db::query!(tx, "UPDATE accounts SET balance = balance - {amount} WHERE id = {from}")
        .update()
        .await?;

    db::query!(tx, "UPDATE accounts SET balance = balance + {amount} WHERE id = {to}")
        .update()
        .await?;

    Ok(())
})
.await?;
```

<!-- The closure may borrow your variables and return a value, which `db::transaction` returns after the commit: -->
クロージャは変数を借用して値を返せ、`db::transaction` がコミット後にその値を返します。

```rust
let order_id: i64 = db::transaction(async |tx| {
    let order_id = db::query!(
        tx,
        "INSERT INTO orders (user_id, total) VALUES ({user_id}, {total}) RETURNING id"
    )
        .insert_returning_id()
        .await?
        .expect("inserted order ID");

    db::query!(tx, "INSERT INTO order_items (order_id, sku) VALUES ({order_id}, {sku})")
        .insert()
        .await?;

    Ok(order_id)
})
.await?;
```

<!-- To run a transaction on another connection, call `transaction` on that connection: `db::connection("reporting")?.transaction(async |tx| { .. })`. -->
別の接続では `db::connection("reporting")?.transaction(async |tx| { .. })` のように、その `transaction` を呼びます。

<!-- Inside the closure, every query on the transaction's connection joins the transaction, even queries that don't go through `tx`. A helper function can run a plain `db::query!` or a model query and still see uncommitted rows, and its writes roll back with yours. The database session, cache, and queue stores, the `unique` and `exists` [validation rules](validation.md#database-records), and awaited listeners all participate in the active transaction. -->
クロージャ内の同じ接続のクエリは `tx` を経由しなくても参加します。ヘルパの通常の `db::query!` やモデルのクエリでも未コミット行が見え、書き込みは一緒にロールバックされます。DB セッション、キャッシュ、キューストア、`unique` と `exists` の [validation rules](validation.md#database-records)、await するリスナも参加します。

<!-- Calling `db::transaction` inside another transaction's closure creates a savepoint. When the inner closure fails, only its writes roll back, and the outer transaction carries on. A function may wrap its own writes in `db::transaction`, and it works the same whether or not you call it inside your transaction. -->
トランザクション内で `db::transaction` を呼ぶとセーブポイントになります。内側が失敗すると内側の書き込みだけを戻し、外側は続きます。関数で書き込みを `db::transaction` に包めば、外側の有無にかかわらず同様に動作します。

<!-- A few queries behave differently inside a transaction: -->
トランザクション内で動作が変わるクエリもあります。

<!--
- A query from a task started with `task::spawn` fails, because the task could outlive the transaction. Await the work inside the transaction instead, or start it after the commit.
- To write something that must survive a rollback, such as an audit entry, run it on `db::default_connection()?.outside_transaction()`.
- On MySQL and SQLite, a query inside an `each` closure fails, because the cursor holds the transaction's connection. Read the rows with `select` first.
- MySQL commits the transaction when it runs a statement that changes a table, such as `CREATE TABLE`, so keep schema changes out of transactions.
-->
- `task::spawn` のタスクはトランザクションより長く続く可能性があるためクエリが失敗します。内部で await するかコミット後に開始してください。
- 監査記録などロールバック後も残す書き込みは `db::default_connection()?.outside_transaction()` で実行します。
- MySQL と SQLite ではカーソルが接続を保持するため `each` 内のクエリが失敗します。先に `select` で取得してください。
- MySQL は `CREATE TABLE` などの表変更文でコミットするため、スキーマ変更はトランザクション外で行います。

<a name="retrying-concurrency-failures"></a>
<!-- ### Handling deadlocks -->
### Handling deadlocks

<!-- Under high concurrency, two transactions can deadlock and cause the database to abort one of them. `transaction_with_attempts` retries the closure automatically when a deadlock or MySQL/SQLite lock wait timeout occurs, up to the total number of attempts specified: -->
同時実行が多いとデッドロックで一方が中止される場合があります。`transaction_with_attempts` はデッドロックや MySQL/SQLite のロック待機タイムアウト時、指定総回数まで自動再試行します。

```rust
use laravel::db;

let id = 42_i64;

db::transaction_with_attempts(3, async |tx| {
    db::query!(tx, "UPDATE accounts SET balance = balance + 1 WHERE id = {id}")
        .update()
        .await?;

    Ok(())
})
.await?;
```

<!-- Each attempt runs a fresh copy of the closure, so the closure must be `Clone`. It may borrow your variables, but not change them. Other errors, such as a constraint violation, don't retry. Keep side effects that can't run twice, such as sending an email, out of the closure, and register them as [after-commit work](#after-commit-work-from-business-logic) instead. -->
試行ごとに新しいコピーを使うため `Clone` が必要です。変数の借用はできますが変更はできません。制約違反などは再試行しません。メール送信など二重実行できない副作用は外に出し、[after-commit work](#after-commit-work-from-business-logic) に登録してください。

<a name="after-commit-work-from-business-logic"></a>
<!-- ### After-commit work -->
### After-commit work

<!-- Some work should happen only once the data it describes is committed, such as sending an order confirmation. `db::after_commit` registers that work from anywhere inside a transaction, without passing the transaction around. This function records an order, and logs it once the order is committed: -->
注文確認の送信など、データのコミット後だけに行う処理もあります。`db::after_commit` はトランザクションを引き回さず内部のどこからでも登録できます。次の関数は注文を記録し、コミット後にログを残します。

```rust
use laravel::db;

pub async fn place_order(user_id: i64, total: i64) -> laravel::Result<()> {
    db::query!("INSERT INTO orders (user_id, total) VALUES ({user_id}, {total})")
        .insert()
        .await?;

    db::after_commit(async move || {
        tracing::info!(user_id, "Order placed");

        Ok(())
    })
    .await
}

db::transaction(async |_| place_order(1, 4_999).await).await?;
```

<!-- When no transaction is active, the callback runs immediately. If the transaction rolls back, Laravel discards it. Inside a nested savepoint, the callback waits until the outermost transaction commits. -->
トランザクションがなければ即時実行し、ロールバック時は破棄します。ネストしたセーブポイントでは最外側のコミットまで待ちます。

<!-- The callback runs after the connection is released, so it may query the committed data. Its closure must own what it captures, which is why the example uses `async move`. If the callback fails, `db::transaction` returns an `AfterCommitError`, while the committed data remains saved. -->
コールバックは接続解放後に動くためコミット済みデータを検索できます。キャプチャを所有する必要があり、例では `async move` を使います。失敗するとデータは保存されたまま `db::transaction` が `AfterCommitError` を返します。

<!-- After-commit callbacks are held in memory, so they are lost if the process stops before they run. For durable follow-up work, [dispatch a queued job](queues.md) instead. Jobs dispatched inside a transaction automatically wait for the commit, and so do [events](events.md#database-transactions), except for listeners marked `at_dispatch`. -->
コミット後コールバックはメモリ内にあり、実行前に停止すると失われます。永続性が必要なら [dispatch a queued job](queues.md) を使います。トランザクション内のジョブは自動的にコミットを待ち、[events](events.md#database-transactions) も `at_dispatch` のリスナ以外は同じです。

<a name="managing-a-transaction-yourself"></a>
<!-- ### Managing a transaction yourself -->
### Managing a transaction yourself

<!-- `db::transaction` commits and rolls back for you, and it's the right choice for most code. When you need to decide yourself when to commit or roll back, call `db::begin`, or `begin` on a connection. Calling `begin` on a transaction creates a savepoint: -->
`db::transaction` はコミットとロールバックを任せられ、多くのコードに適しています。自分で決める場合は `db::begin` または接続の `begin` を使います。トランザクションの `begin` はセーブポイントを作ります。

```rust
use laravel::db;

let mut transaction = db::begin().await?;

db::query!(transaction, "INSERT INTO notes (body) VALUES ('Keep this note')")
    .insert()
    .await?;

let mut savepoint = transaction.begin().await?;

db::query!(savepoint, "INSERT INTO notes (body) VALUES ('Discard this note')")
    .insert()
    .await?;

savepoint.rollback().await?;

transaction.commit().await?;
```

<!-- Dropping a transaction you haven't committed rolls it back. Queries that don't go through the transaction, and `db::after_commit`, join it only inside `transaction.scope(async |tx| { .. })`. -->
未コミットのトランザクションを破棄するとロールバックされます。直接経由しないクエリと `db::after_commit` は `transaction.scope(async |tx| { .. })` 内でだけ参加します。

<a name="driver-neutral-connections"></a>
<!-- ## Using multiple connections -->
## Using multiple connections

<!-- `db::query!` runs on your default connection. To run a query on another, look the connection up by name with `db::connection` and pass it before the SQL: -->
`db::query!` は既定接続を使います。別の接続は `db::connection` で名前を指定して SQL の前に渡します。

```rust
use laravel::db;

let reporting = db::connection("reporting")?;
let month = "2026-10";

let totals = db::query!(
    reporting,
    "SELECT region, SUM(total) FROM sales WHERE month = {month} GROUP BY region"
)
.select()
.await?;
```

<!-- `db::default_connection()` returns the default connection. Connection handles are cheap to clone and do not open a pool until the first query runs. Because Laravel does not translate raw SQL across database engines, you can match on `connection.driver()` when writing database-specific SQL: -->
`db::default_connection()` は既定接続を返します。ハンドルは低コストで複製でき、初回クエリまでプールを開きません。生 SQL をエンジン間で変換しないため、専用 SQL には `connection.driver()` で分岐できます。

```rust
use laravel::db::{self, Driver};

let connection = db::default_connection()?;

let version = match connection.driver() {
    Driver::Postgres => db::query!(connection, "SELECT version()")
        .scalar::<String>()
        .await?,
    Driver::MySql | Driver::MariaDb => db::query!(connection, "SELECT VERSION()")
        .scalar::<String>()
        .await?,
    Driver::Sqlite => db::query!(connection, "SELECT sqlite_version()")
        .scalar::<String>()
        .await?,
};
```

<a name="scoped-default-connections"></a>
<!-- ### Scoped default connections -->
### Scoped default connections

<!-- Some applications keep each tenant in its own database, so every query in a request must go to that tenant's connection. `db::using_connection` changes the default connection while a future runs, for every query inside it, including the query builder's and your models': -->
テナントごとの DB を使う場合、リクエストの全クエリをその接続へ送る必要があります。`db::using_connection` は future 実行中、ビルダやモデルを含む内部の全クエリの既定接続を変更します。

```rust
use laravel::db;

db::using_connection("tenant_42", async {
    let count = db::query!("SELECT COUNT(*) FROM projects").scalar::<i64>().await?;

    // ...

    Ok::<_, laravel::Error>(())
})
.await?;
```

<!-- The default goes back to the previous one when the future finishes. Tasks you start with `task::spawn` inherit the override, but raw Tokio tasks don't. -->
future 終了後は元に戻ります。`task::spawn` のタスクは上書きを継承しますが、生の Tokio タスクは継承しません。

<a name="laziness-and-dynamic-connections"></a>
<!-- ### Adding connections at runtime -->
### Adding connections at runtime

<!-- You can register and remove named connections at runtime by injecting `DatabaseManager`. Calling `add_connection` registers a connection lazily without opening its pool until the first query runs, and `remove_connection` unregisters it and closes its pool once active queries finish: -->
`DatabaseManager` を注入して実行中に登録・削除できます。`add_connection` は初回クエリまで開かず遅延登録し、`remove_connection` は登録解除して実行中クエリ完了後にプールを閉じます。

```rust
use laravel::config::database::ConnectionConfig;
use laravel::container::Inject;
use laravel::db::DatabaseManager;

pub async fn connect_shard(database: Inject<DatabaseManager>, shard: &str, url: String) {
    database.add_connection(shard, ConnectionConfig::new(url));
}

pub async fn disconnect_shard(database: Inject<DatabaseManager>, shard: &str) {
    database.remove_connection(shard);
}
```

<!-- Registered connections remain in `DatabaseManager` until removed, so keep the number of named connections bounded. For one-off or temporary connections, such as importing from a customer-supplied database, call `database.connect` instead to create an unregistered connection whose pool closes automatically when the handle drops: -->
登録した接続は削除まで `DatabaseManager` に残るため、数を制限してください。顧客提供 DB の取り込みなど一時接続には `database.connect` で未登録接続を作ります。ハンドルの破棄で自動的に閉じます。

```rust
use laravel::config::database::ConnectionConfig;
use laravel::container::Inject;
use laravel::db::{self, DatabaseManager};

pub async fn import_from(
    database: Inject<DatabaseManager>,
    url: String,
) -> laravel::Result<i64> {
    let external = database.connect(ConnectionConfig::new(url))?;

    let count = db::query!(external, "SELECT COUNT(*) FROM customers")
        .scalar::<i64>()
        .await?
        .unwrap_or(0);

    Ok(count)
}
```

<a name="read-and-write-connections"></a>
<!-- ## Read and write connections -->
## Read and write connections

<!-- As your traffic grows, you may want to send `SELECT` statements to read replicas and every write to your primary database. List your replicas' hosts in `DB_READ_HOSTS`, separated by commas: -->
負荷が増えたら `SELECT` をレプリカ、書き込みをプライマリに分けられます。`DB_READ_HOSTS` にホストをカンマ区切りで指定します。

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,replica-2.internal:5433
DB_STICKY=true
```

<!-- Each replica connects with `DATABASE_URL`'s credentials, database, and options, and changes only the host, and the port when you give one. Laravel picks a replica at random for each new connection. -->
レプリカは `DATABASE_URL` の認証情報、DB、オプションを使い、ホストと指定ポートだけを変更します。新しい接続ごとにランダム選択します。

<!-- Sometimes a replica needs its own credentials, such as a read-only user, or a different database name. For that replica, list its full URL instead of its host, and Laravel uses the URL as written. You may mix both forms in one list: -->
読み取り専用ユーザーなど独自の認証情報や DB 名が必要なら、ホストの代わりに完全 URL を指定します。そのまま使用され、両形式を混在できます。

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,postgres://reader:secret@replica-2.internal/app
```

<!-- If your provider gives the primary its own URL, such as a writer endpoint that fails over to a new primary, set it in `DB_WRITE_URL`. Writes and transactions then use `DB_WRITE_URL`, while host-only replicas still take their credentials, database, and options from `DATABASE_URL`: -->
プロバイダが新しいプライマリへフェイルオーバーする書き込み先など独自 URL を提供する場合は `DB_WRITE_URL` に指定します。書き込みとトランザクションは `DB_WRITE_URL` を使い、ホストのみのレプリカは引き続き `DATABASE_URL` の認証情報、DB、オプションを使います。

```ini
DATABASE_URL=postgres://app:secret@db.internal/app
DB_WRITE_URL=postgres://app:secret@writer.db.internal/app
DB_READ_HOSTS=reader-1.db.internal,reader-2.db.internal
```

<!-- Every URL on a connection must use the same database driver, so you can't pair a PostgreSQL writer with MySQL replicas. Tests that refresh the database still create their databases from `DATABASE_URL`. -->
同一接続の URL は同じドライバが必須で、PostgreSQL の書き込み先と MySQL レプリカは組み合わせられません。DB をリフレッシュするテストは引き続き `DATABASE_URL` から作成します。

<!-- These variables configure the default connection. To give another connection replicas, or to configure them in code, give the connection a `read` endpoint, and optionally a `write` endpoint, in `src/config/database.rs`: -->
これらは既定接続用です。ほかの接続やコードで設定する場合は、`src/config/database.rs` に `read` と任意の `write` エンドポイントを渡します。

```rust
use laravel::config::database::{ConnectionConfig, Endpoint};

database.add_connection(
    "reporting",
    ConnectionConfig::new("postgres://app:password@reporting/app")
        .read(Endpoint::hosts(["reporting-replica-1", "reporting-replica-2"]))
        .sticky(true),
);
```

<!-- `Endpoint::hosts` keeps the connection's credentials, database, and options, and changes only the host. To connect with other credentials, use `Endpoint::new(url)` instead. To read a list in the same format as `DB_READ_HOSTS` from a variable of your own, use `env.get::<Endpoint>("REPORTING_READ_HOSTS")`. -->
`Endpoint::hosts` は認証情報、DB、オプションを維持してホストだけ変えます。別の認証情報には `Endpoint::new(url)` を使います。独自変数で `DB_READ_HOSTS` 形式を読むには `env.get::<Endpoint>("REPORTING_READ_HOSTS")` を使います。

<!-- When you configure the default connection in code and call `apply_env`, each of these variables that's set replaces the setting it names, and the connection keeps the settings whose variables aren't set. -->
コードで既定接続を設定して `apply_env` を呼ぶと、存在する変数だけが該当設定を上書きし、未設定項目は維持します。

<!-- Laravel routes each query by the method that runs it. `select`, `select_one`, `scalar`, and cursors read from a replica. Writes, the returning methods, and every query in a transaction use the writer: `DB_WRITE_URL` when it's set, and `DATABASE_URL` otherwise. Raw queries, the query builder, and models all follow these rules. -->
Laravel は実行メソッドで振り分けます。`select`、`select_one`、`scalar`、カーソルはレプリカ、書き込み、返却メソッド、全トランザクションクエリは書き込み先です。`DB_WRITE_URL` があれば使い、なければ `DATABASE_URL` です。生クエリ、ビルダ、モデルすべてに適用します。

<!-- Replicas can lag briefly behind the writer. With `sticky` enabled, once a request, queued job, or console command writes to the connection, subsequent reads use the writer for the remainder of that request, job, or command so it always reads its own writes. To force a single query onto the writer, such as reading a row written by another request, call `use_write_connection`: -->
レプリカには短い遅延があり得ます。`sticky` 有効時、リクエスト、キュージョブ、コマンドで書くと、その実行の残りの読み取りは書き込み先になり、自分の更新を読めます。別リクエストが書いた行など単一クエリだけ強制するには `use_write_connection` を呼びます。

```rust
use laravel::db;

let id = 42_i64;

let order = db::query!("SELECT * FROM orders WHERE id = {id}")
    .use_write_connection()
    .select_one()
    .await?;
```

<!-- To send every read to the writer for the rest of the request, call `use_write_connection_when_reading(true)` on the connection. -->
残りのリクエストの全読み取りを変更するには接続の `use_write_connection_when_reading(true)` を呼びます。

<a name="preventing-stale-database-reads"></a>
<!-- ### Preventing stale reads across requests -->
### Preventing stale reads across requests

<!-- If a user updates a post and then reloads the page, a read replica may still show the old title. The `sticky` option ends when the update request ends. To send the user's next requests to the writer while replicas catch up, append `PreventStaleDatabaseReads` to the `web` middleware group in `src/app.rs`: -->
投稿更新後の再読み込みでも古い題名が見える場合があります。`sticky` は更新リクエスト終了で切れます。レプリカが追いつくまで次のリクエストも書き込み先にするには、`src/app.rs` の `web` グループへ `PreventStaleDatabaseReads` を追加します。

```rust
use laravel::http::middleware::PreventStaleDatabaseReads;

.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(PreventStaleDatabaseReads::default());
    });
})
```

<!-- For two seconds after a write to the default connection, the middleware sends reads on that connection to the writer for requests in the same session. If your replicas need more time, pass a duration instead: -->
既定接続への書き込み後 2 秒間、同じセッションのその接続への読み取りを書き込み先へ送ります。より長く必要なら期間を渡します。

```rust
use laravel::time::ToSpan;

web.append(PreventStaleDatabaseReads::new(5.seconds()));
```

<!-- The middleware must run after `StartSession`. When you use the database session driver, Laravel loads the session from the writer even before the middleware runs. Reads from other sessions and on other connections keep their usual routing. -->
`StartSession` の後に実行してください。DB セッションドライバでは実行前にも書き込み先からセッションをロードします。別セッションや別接続の読み取りは通常どおりです。

<a name="query-diagnostics"></a>
<!-- ## Listening for queries -->
## Listening for queries

<!-- To see each query your application runs, such as to log slow ones, register a listener with `db::listen`. Do it in a `booted` callback in `src/app.rs`, or in a service provider's `boot` method: -->
遅いクエリの記録など、実行する各クエリを確認するには `db::listen` を登録します。`src/app.rs` の `booted` かサービスプロバイダの `boot` で行います。

```rust
use laravel::db;
use laravel::time::ToSpan;

.booted(async |_| {
    db::listen(|query| {
        if query.elapsed > 500.milliseconds() {
            let types: Vec<_> = query
                .bindings
                .iter()
                .map(|binding| binding.type_name)
                .collect();

            tracing::warn!(
                connection = %query.connection,
                sql = %query.sql,
                bindings = ?types,
                elapsed = %query.elapsed,
                location = %query.location,
                "Slow query",
            );
        }
    });
})
```

<!-- The listener receives a `QueryInfo` for every successful query across all connections, including the begins, commits, rollbacks, and savepoints of [transactions](#transactions), exposing `connection`, `sql`, `elapsed`, `location`, and `bindings`. Each entry in `query.bindings` provides the parameter's Rust `type_name` while leaving `value` as `None` by default so passwords and tokens stay out of your logs. -->
リスナは全接続の成功した各クエリで `QueryInfo` を受け取ります。[transactions](#transactions) の開始・コミット・ロールバック・セーブポイントも含み、`connection`、`sql`、`elapsed`、`location`、`bindings` を公開します。`query.bindings` の各要素は Rust の `type_name` を示しますが、秘密がログへ出ないよう `value` はデフォルトで `None` です。

<a name="native-sqlx-access"></a>
<!-- ## Native SQLx access -->
## Native SQLx access

<!-- When you need something Laravel doesn't wrap, such as a type only one database has, use SQLx directly. Laravel re-exports it as `laravel::db::sqlx`. `db::default_connection_for` and `db::connection_for` return a connection for one driver, whose queries bind values with `bind` and return SQLx's own rows: -->
特定 DB 専用型などラッパーのない機能には SQLx を直接使います。`laravel::db::sqlx` で再公開されています。`db::default_connection_for` と `db::connection_for` は単一ドライバの接続を返し、`bind` で値を渡して SQLx の行を返します。

```rust
use laravel::db::{self, sqlx::{Postgres, Row}};

let connection = db::default_connection_for::<Postgres>()?;

let rows = connection
    .query("SELECT name FROM users WHERE tags @> $1")
    .bind(vec!["beta"])
    .select()
    .await?;

let names = rows.iter().map(|row| row.try_get("name")).collect::<Result<Vec<String>, _>>()?;
```

<!-- PostgreSQL numbers its placeholders `$1`, `$2`, and so on, while MySQL and SQLite use `?`. For SQLx's own query functions, check out a native connection from the pool with `acquire`. It goes back to the pool when you drop it, so drop it as soon as you're done: -->
PostgreSQL は `$1`、`$2` など、MySQL と SQLite は `?` を使います。SQLx の関数には `acquire` でネイティブ接続を取得します。破棄時にプールへ戻るため、終了次第解放してください。

```rust
let mut native = connection.acquire().await?;

let count: i64 = db::sqlx::query_scalar("SELECT count(*) FROM users")
    .fetch_one(&mut *native)
    .await?;
```

<!-- In a transaction that you begin on such a connection, run SQLx queries on `tx.native()` instead, so they join the transaction. -->
その接続で開始したトランザクションでは、参加できるよう SQLx のクエリを `tx.native()` で実行します。

<!-- Queries you run on a native connection skip Laravel's query listeners and sticky reads. After writing through one on a sticky connection, call `connection.set_record_modification_state(true)`. -->
ネイティブ接続は Laravel のリスナと sticky 読み取りを経由しません。sticky 接続で書いた後は `connection.set_record_modification_state(true)` を呼んでください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that touch the database need tables to query and a clean slate each time. New applications call [`refresh_database`](testing.md#refreshing-the-database) in `src/testing.rs` so each test starts from your migrations and rolls back when it ends. For a complete overview of database assertions, seeding, and refreshing the database in tests, see [testing the database](testing.md#testing-the-database). -->
データベースのテストにはテーブルと毎回初期化された状態が必要です。新規アプリは `src/testing.rs` で [`refresh_database`](testing.md#refreshing-the-database) を呼び、マイグレーションから開始して終了時にロールバックします。アサーション、シーディング、初期化の全体像は [testing the database](testing.md#testing-the-database) を参照してください。
