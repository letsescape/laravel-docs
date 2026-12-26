<!-- # Database -->
# Database

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Drivers](#drivers)
    - [SQLite](#sqlite)
    - [Defining more connections](#defining-more-connections)
    - [Time precision](#time-precision)
    - [Connection options and session initialization](#typed-options-and-session-policy)
    - [Short-lived passwords](#short-lived-passwords)
- [Running queries](#raw-queries)
    - [Running a select query](#running-a-select-query)
    - [Running insert, update, and delete statements](#running-insert-update-and-delete-statements)
    - [Binding values](#captured-bindings)
    - [Mapping rows to structs](#mapping-rows-to-structs)
    - [Returning inserted IDs and rows](#typed-and-bulk-returning-writes)
    - [JSON columns](#json-collections-and-identifiers)
    - [UUIDs and ULIDs](#uuids-and-ulids)
    - [Enums](#enums)
    - [IP addresses](#ip-addresses)
    - [Dates and timestamps](#dates-and-timestamps)
    - [Decimals](#decimals)
    - [Custom database types](#custom-database-types)
    - [Streaming results](#scalars-streaming-and-multiple-results)
    - [Handling errors](#metadata-errors-and-escaping)
- [Transactions](#transactions)
    - [Handling deadlocks](#retrying-concurrency-failures)
    - [After-commit work](#after-commit-work-from-business-logic)
    - [Observing a transaction](#observing-a-transaction)
    - [Managing a transaction yourself](#managing-a-transaction-yourself)
- [Using multiple connections](#driver-neutral-connections)
    - [Scoped default connections](#scoped-default-connections)
    - [Adding connections at runtime](#laziness-and-dynamic-connections)
- [Read and write connections](#read-and-write-connections)
    - [Preventing stale reads across requests](#preventing-stale-database-reads)
- [Listening for queries](#query-diagnostics)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Almost every modern web application interacts with a database. Laravel provides first-party support for PostgreSQL, MySQL, MariaDB, and SQLite, whether you are working with raw SQL via `db::query!`, the fluent [query builder](queries.md), or [models](models.md). -->
現代のWebアプリケーションは、ほぼすべてデータベースとやり取りします。Laravelは、`db::query!`を使用した生のSQL、流れるように記述できる[query builder](queries.md)、[models](models.md)のいずれを使用する場合でも、PostgreSQL、MySQL、MariaDB、SQLiteを公式にサポートしています。

<!-- Most of your application's queries will go through models and the query builder. This guide walks through configuring your database connections, working with transactions and read replicas, and writing raw SQL when a query is clearest in SQL itself. To create and modify tables, see [migrations](migrations.md). -->
アプリケーションのクエリのほとんどは、モデルとクエリビルダを通して実行されます。このガイドでは、データベース接続の設定、トランザクションと読み取りレプリカの操作、SQL自体で記述するのが最もわかりやすいクエリのための生のSQLの記述について説明します。テーブルの作成と変更については、[migrations](migrations.md)を参照してください。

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

<!--
| Feature | Databases |
| --- | --- |
| `database-postgres` | PostgreSQL |
| `database-mysql` | MySQL and MariaDB |
| `database-sqlite` | SQLite |
-->
| フィーチャー | データベース |
| --- | --- |
| `database-postgres` | ポストグレスキューエル |
| `database-mysql` | MySQL と MariaDB |
| `database-sqlite` | エスキューライト |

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

<!-- To open the file through a particular [SQLite VFS](https://www.sqlite.org/vfs.html), name it with `vfs`. The VFS may be one that SQLite includes, such as `unix-dotfile`, or one your application registers before it connects: -->
特定の[SQLite VFS](https://www.sqlite.org/vfs.html)を使用してファイルを開くには、`vfs`で指定します。VFSには、`unix-dotfile`のようにSQLiteに含まれるものか、アプリケーションが接続前に登録するものを指定できます。

```ini
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc&vfs=unix-dotfile
```

<a name="defining-more-connections"></a>
<!-- ### Defining more connections -->
### Defining more connections

<!-- When your application talks to more than one database, such as a separate reporting database, register additional named connections in `src/config/database.rs`. Start from `Database::from_env(env)` so your default connection continues to read `DB_CONNECTION`, `DATABASE_URL`, `DB_MAX_CONNECTIONS`, `DB_TIME_PRECISION`, and the [read and write](#read-and-write-connections) variables from the environment: -->
アプリケーションが、別のレポート用データベースなど、複数のデータベースと通信する場合は、`src/config/database.rs`に追加の名前付き接続を登録します。デフォルト接続が引き続き環境から`DB_CONNECTION`、`DATABASE_URL`、`DB_MAX_CONNECTIONS`、`DB_TIME_PRECISION`、および[read and write](#read-and-write-connections)変数を読み取るように、`Database::from_env(env)`から始めます。

```rust
use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);

    database.add_connection(
        "reporting",
        ConnectionConfig::new(env.get::<String>("REPORTING_DATABASE_URL").unwrap_or_default())
            .max_connections(20),
    );

    database
}
```

<!-- By default, each connection maintains a pool of up to 10 open connections. Under heavy concurrency, you can raise the default connection's pool size with `DB_MAX_CONNECTIONS`, keeping the combined total across all application instances below your database server's connection limit: -->
デフォルトでは、各接続は最大10個のオープンな接続を保持するプールを維持します。同時実行数が多い場合は、`DB_MAX_CONNECTIONS`を使用してデフォルト接続のプールサイズを増やせます。その際、すべてのアプリケーションインスタンスの合計がデータベースサーバの接続数の上限未満になるようにしてください。

```ini
DB_MAX_CONNECTIONS=20
```

<!-- For additional connections, chain `max_connections` on `ConnectionConfig`, as shown on `reporting` above. Queries wait up to 30 seconds to acquire a connection from the pool before returning an error. To adjust pool timeouts, call `acquire_timeout`, `idle_timeout`, or `max_lifetime` on `ConnectionConfig` (for example, `.acquire_timeout(5.seconds())`). -->
追加の接続では、上記の `reporting` で示したように、`ConnectionConfig` に `max_connections` をチェーンします。クエリは、プールから接続を取得するために最大 30 秒待機してから、エラーを返します。プールのタイムアウトを調整するには、`ConnectionConfig` で `acquire_timeout`、`idle_timeout`、または `max_lifetime` を呼び出します（例：`.acquire_timeout(5.seconds())`）。

<!-- Laravel opens connection pools lazily on the first query, so an unreachable database does not prevent your application from booting unless your own boot hooks query it. -->
Laravel は最初のクエリ時に接続プールを遅延して開くため、独自の起動フックでデータベースにクエリを実行しない限り、データベースに到達できなくてもアプリケーションの起動は妨げられません。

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

<!--
> [!NOTE]
> If you change `DB_TIME_PRECISION` in an application that has already run migrations, write a new migration to update your existing time columns with `.precision(n).change()`.
-->
> [!NOTE]
> すでにマイグレーションを実行したアプリケーションで`DB_TIME_PRECISION`を変更する場合は、`.precision(n).change()`を使用して既存の時刻カラムを更新する新しいマイグレーションを作成してください。

<a name="typed-options-and-session-policy"></a>
<!-- ### Connection options and session initialization -->
### Connection options and session initialization

<!-- Configure TLS, timeouts, or driver-specific settings through URL query parameters (such as `sslmode=require` on PostgreSQL, `ssl-mode=REQUIRED` on MySQL, or `journal_mode=wal` and `busy_timeout=5000` on SQLite). When you need to run SQL statements each time the pool opens a new physical connection, call `initialize` in `src/config/database.rs`: -->
TLS、タイムアウト、ドライバ固有の設定は、URLのクエリパラメータ（PostgreSQLの`sslmode=require`、MySQLの`ssl-mode=REQUIRED`、SQLiteの`journal_mode=wal`や`busy_timeout=5000`など）で設定します。プールが新しい物理接続を開くたびにSQL文を実行する必要がある場合は、`src/config/database.rs`で`initialize`を呼び出します。

```rust
use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);

    let postgres = ConnectionConfig::new(env.require::<String>("DATABASE_URL"))
        .initialize("SET search_path TO app, public");

    database.add_connection("postgres", postgres);

    database
}
```

<!-- When replacing the default connection in code, set fields such as `max_connections` or `time_precision` on the `ConnectionConfig` if you need values other than the defaults. -->
コード内でデフォルト接続を置き換える場合、デフォルト以外の値が必要であれば、`ConnectionConfig`に`max_connections`や`time_precision`などのフィールドを設定してください。

<!-- PostgreSQL keeps its default `plan_cache_mode` (`auto`), which uses custom plans for the first five runs of a prepared statement and switches to a generic plan when PostgreSQL estimates it is as cheap. That default is right for most applications. If a query on a heavily skewed column, a partial index, or a `LIKE` prefix degrades after repeated executions, you may force custom plans per connection with `initialize("SET plan_cache_mode = 'force_custom_plan'")`. When connecting through a transaction-mode pooler such as PgBouncer, add `statement_cache_capacity=0` to the connection URL (or call `.statement_cache_capacity(0)` on `PostgresOptions`) so Laravel uses unnamed statements. -->
PostgreSQL はデフォルトの `plan_cache_mode`（`auto`）を維持します。この設定では、プリペアドステートメントの最初の5回の実行にカスタムプランを使用し、PostgreSQL が同程度のコストと見積もった場合は汎用プランに切り替えます。このデフォルト設定は、ほとんどのアプリケーションに適しています。値の分布に大きな偏りがあるカラム、部分インデックス、または `LIKE` プレフィックスに対するクエリの性能が繰り返し実行するうちに低下する場合は、`initialize("SET plan_cache_mode = 'force_custom_plan'")` を使って接続ごとにカスタムプランを強制できます。PgBouncer のようなトランザクションモードのプーラーを介して接続する場合は、接続 URL に `statement_cache_capacity=0` を追加するか、`PostgresOptions` で `.statement_cache_capacity(0)` を呼び出して、Laravel が名前なしステートメントを使用するようにします。

<a name="short-lived-passwords"></a>
<!-- ### Short-lived passwords -->
### Short-lived passwords

<!-- Some databases log in with a password that expires, such as an [IAM authentication token](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html) for Amazon RDS or Aurora, which is valid for 15 minutes, or a password that a secrets manager rotates. Instead of putting the password in `DATABASE_URL`, give the connection a `password_provider`. The pool calls it each time it opens a physical connection, with the host, port, and user that connection logs in to, and logs in with the password it returns: -->
一部のデータベースでは、有効期限が15分のAmazon RDSやAuroraの[IAM authentication token](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html)、またはシークレットマネージャがローテーションするパスワードなど、期限付きのパスワードでログインします。パスワードを`DATABASE_URL`に設定する代わりに、接続に`password_provider`を指定します。プールは物理接続を開くたびに、接続先のホスト、ポート、ユーザを渡してこれを呼び出し、返されたパスワードでログインします。

```rust
use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);

    let postgres = ConnectionConfig::new(env.require::<String>("DATABASE_URL"))
        .password_provider(|request| async move {
            // Retrieve the password from AWS RDS IAM auth, a secrets manager, etc...
            let password = fetch_password(
                &request.host,
                request.port,
                &request.username,
            )
            .await?;

            Ok(password)
        });

    database.add_connection("postgres", postgres).apply_env(env);

    database
}
```

<!-- The provider only runs when a connection opens, so a connection that has logged in keeps working after its password expires. The connection's `max_lifetime`, 30 minutes by default, still replaces connections as usual, and each replacement asks for a new password. The provider runs within the connection's `acquire_timeout`, and when it returns an error, acquiring the connection fails with that error. Each reader and writer host gets its own request, so a token that's signed for one host isn't used for another. Schema dumps and loads pass the provider's password to `pg_dump`, `psql`, `mysqldump`, and `mysql` as well. SQLite connections don't have a password and refuse a provider. -->
プロバイダは接続を開くときにのみ実行されるため、ログイン済みの接続はパスワードの有効期限が切れた後も引き続き使用できます。接続の`max_lifetime`（デフォルトでは30分）により、接続は通常どおり置き換えられ、置き換えのたびに新しいパスワードが要求されます。プロバイダは接続の`acquire_timeout`の制限時間内に実行され、エラーを返すと、そのエラーによって接続の取得が失敗します。各リーダおよびライタホストにはそれぞれ独立したリクエストが送られるため、あるホスト用に署名されたトークンが別のホストに使用されることはありません。スキーマのダンプとロードでも、プロバイダのパスワードが`pg_dump`、`psql`、`mysqldump`、`mysql`に渡されます。SQLite接続にはパスワードがないため、プロバイダは受け付けられません。

<!-- For RDS and Aurora IAM authentication, sign tokens inside the provider (for example with `aws-sdk-rds`), leave the password out of `DATABASE_URL`, and require TLS: -->
RDSおよびAuroraのIAM認証では、プロバイダ内でトークンに署名し（例えば`aws-sdk-rds`を使用）、`DATABASE_URL`にパスワードを含めず、TLSを必須にします。

```ini
DATABASE_URL=postgres://app@my-db.abc123.us-east-1.rds.amazonaws.com/app?sslmode=verify-full&sslrootcert=/etc/ssl/rds-global-bundle.pem
```

<!-- For MySQL or Aurora MySQL IAM authentication, add `enable_cleartext_plugin=true` to the connection URL alongside a TLS mode that encrypts the connection (`ssl-mode=require`, `verify-ca`, or `verify-full`), or call `.enable_cleartext_plugin(true)` on `MySqlOptions`: -->
MySQLまたはAurora MySQLのIAM認証では、接続を暗号化するTLSモード（`ssl-mode=require`、`verify-ca`、または`verify-full`）とともに`enable_cleartext_plugin=true`を接続URLに追加するか、`MySqlOptions`で`.enable_cleartext_plugin(true)`を呼び出します。

```ini
DATABASE_URL=mysql://app@my-db.abc123.us-east-1.rds.amazonaws.com/app?ssl-mode=verify-full&ssl-ca=/etc/ssl/rds-global-bundle.pem&enable_cleartext_plugin=true
```

<a name="raw-queries"></a>
<!-- ## Running queries -->
## Running queries

<!-- Once your connection is configured, you may run queries with the `db::query!` macro. Write your SQL as usual, and wrap any Rust variable in braces. The macro binds each one as a query parameter, so a variable can never inject SQL. This handler finds a user by the ID in the URL, and responds with a `404` when there's no such user: -->
接続を設定すると、`db::query!`マクロでクエリを実行できます。通常どおりにSQLを記述し、Rust変数を波括弧で囲みます。マクロは各変数をクエリパラメーターとしてバインドするため、変数によってSQLが注入されることはありません。このハンドラーはURL内のIDでユーザーを検索し、該当するユーザーがいない場合は`404`を返します:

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
マクロはデフォルトの接続でクエリを実行します。コンパイル時にSQLをスキーマと照合しないため、カラム名のスペルミスはコンパイルエラーではなく、クエリ実行時のエラーになります。

<a name="running-a-select-query"></a>
<!-- ### Running a select query -->
### Running a select query

<!-- `select` returns every matching row, and `select_one` returns the first, if there is one. Read a row's columns with `try_get`, by name or by zero-based position: -->
`select`は一致するすべての行を返し、`select_one`は行があれば最初の行を返します。行のカラムは、`try_get`を使って名前または0から始まる位置で読み取ります:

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

<!-- Most of the time you'll want rows as structs instead, as [Mapping rows to structs](#mapping-rows-to-structs) shows. When a query returns a single value (like a count), `scalar` returns it directly. It returns `None` when there's no row: -->
ほとんどの場合、[Mapping rows to structs](#mapping-rows-to-structs) で示すように、行を構造体として取得したいでしょう。クエリが単一の値（件数など）を返す場合、`scalar` はその値を直接返します。行がない場合は `None` を返します。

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

<!-- To get the new row's ID back, see [Returning inserted IDs and rows](#typed-and-bulk-returning-writes). For statements that return nothing (like `DROP TABLE`), use `statement`: -->
新しい行の ID を取得するには、[Returning inserted IDs and rows](#typed-and-bulk-returning-writes) を参照してください。何も返さない文（`DROP TABLE` など）には、`statement` を使用します。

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

<!-- A capture may name a variable or a field (`{email}`, `{user.id}`, or `{form.address.city}`). The macro borrows each one, so you can keep using your variables afterward. It accepts only names and fields, so compute anything else (like a method call) into a variable first. -->
キャプチャには変数名またはフィールド（`{email}`、`{user.id}`、または `{form.address.city}`）を指定できます。マクロはそれぞれを借用するため、その後も変数を使い続けることができます。受け付けるのは名前とフィールドのみなので、それ以外のもの（メソッド呼び出しなど）は、先に計算して変数に格納してください。

<!-- To match against a list, spread a `Vec`, array, or slice with `{...name}`. It binds one parameter per item: -->
リストと照合するには、`{...name}` を使って `Vec`、配列、またはスライスを展開します。各要素に対して 1 つのパラメータがバインドされます。

```rust
use laravel::db;

let roles = vec!["admin", "editor"];

let users = db::query!("SELECT * FROM users WHERE role IN ({...roles})")
    .select()
    .await?;
```

<!-- An empty list returns an error without running the query, so check for one first when the list comes from input. Place captures outside SQL quotes and comments, and write a literal brace as `{{` or `}}`. -->
空のリストではクエリを実行せずにエラーが返されるため、リストが入力から渡される場合は、事前に空かどうかを確認してください。キャプチャは SQL の引用符やコメントの外に置き、波括弧のリテラルは `{{` または `}}` と記述します。

<!--
> [!NOTE]
> On PostgreSQL, string, `Ulid`, JSON, and `Vector` bindings leave their SQL type for PostgreSQL to infer so native enums, `citext`, and `char(n)` indexes work without casts. When a raw SQL expression gives PostgreSQL no column or operator to infer the type from, such as `concat('%', {search}, '%')` or `({status} IS NULL OR status = {status})`, cast the placeholder in SQL:
>
> ```rust
> let search = "taylor";
>
> let users = db::query!(
>     "SELECT * FROM users WHERE name ILIKE concat('%', {search}::text, '%')"
> )
> .select()
> .await?;
> ```
-->
> [!NOTE]
> PostgreSQL では、文字列、`Ulid`、JSON、`Vector` のバインディングの SQL 型は PostgreSQL による推論に任されるため、ネイティブ enum、`citext`、`char(n)` のインデックスは cast なしで機能します。`concat('%', {search}, '%')` や `({status} IS NULL OR status = {status})` のように、生の SQL 式に PostgreSQL が型を推論するためのカラムや演算子がない場合は、SQL 内でプレースホルダを cast してください。
>
> ```rust
> let search = "taylor";
>
> let users = db::query!(
>     "SELECT * FROM users WHERE name ILIKE concat('%', {search}::text, '%')"
> )
> .select()
> .await?;
> ```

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
テキストカラムから IANA タイムゾーン名を解析して `TimeZone` に変換するなど、カスタム変換を行うには、`db::Decode` を実装します。`index` は行内のカラムのゼロから始まる位置であり、これを `row.try_get` に渡して基になるデータベースの値を読み取ることができます。

```rust
use laravel::db::{Decode, Row};
use laravel::time::tz::TimeZone;

struct UserTimeZone(TimeZone);

impl Decode for UserTimeZone {
    fn decode(row: &Row, index: usize) -> laravel::Result<Self> {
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

<!--
| Statement | First row, as `Option<T>` | Every row, as `Vec<T>` |
| --- | --- | --- |
| `INSERT` | `insert_returning_as` | `insert_returning_all_as` |
| `UPDATE` | `update_returning_as` | `update_returning_all_as` |
| `DELETE` | `delete_returning_as` | `delete_returning_all_as` |
-->
| ステートメント | 最初の行を `Option<T>` として取得 | すべての行を `Vec<T>` として取得 |
| --- | --- | --- |
| `INSERT` | `insert_returning_as` | `insert_returning_all_as` |
| `UPDATE` | `update_returning_as` | `update_returning_all_as` |
| `DELETE` | `delete_returning_as` | `delete_returning_all_as` |

<!-- Each method also has a raw variant without the `_as` suffix (`insert_returning` or `update_returning_all`), which returns `Row` values you can read with `try_get`: -->
各メソッドには、接尾辞 `_as` のない raw バリアント（`insert_returning` または `update_returning_all`）もあります。これは `try_get` で読み取れる `Row` の値を返します。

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

<a name="uuids-and-ulids"></a>
<!-- ### UUIDs and ULIDs -->
### UUIDs and ULIDs

<!-- For UUIDs and ULIDs, use `laravel::str::Uuid` and `laravel::str::Ulid`. A `Uuid` binds as a native UUID on PostgreSQL and as text on other databases, and a `Ulid` always binds as text: -->
UUIDとULIDには、それぞれ`laravel::str::Uuid`と`laravel::str::Ulid`を使用します。`Uuid`はPostgreSQLではネイティブのUUIDとして、その他のデータベースではテキストとしてバインドされます。`Ulid`は常にテキストとしてバインドされます。

```rust
use laravel::db;
use laravel::str::{self, Ulid, Uuid};

let id: Uuid = str::uuid();
let trace_id: Ulid = str::ulid();

db::query!("INSERT INTO logins (id, trace_id) VALUES ({id}, {trace_id})")
    .insert()
    .await?;
```

<a name="enums"></a>
<!-- ### Enums -->
### Enums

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

<!-- This stores `pending_review`. Reading a string that matches no variant returns an error. For enums whose variants hold data, derive `db::Json` instead and store them in a JSON column (`table.json("payment_method")` or `table.jsonb("payment_method")`): -->
これにより `pending_review` が保存されます。どのバリアントにも一致しない文字列を読み取ると、エラーが返されます。バリアントがデータを保持する列挙型では、代わりに `db::Json` を derive し、JSON カラム（`table.json("payment_method")` または `table.jsonb("payment_method")`）に保存します。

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

<a name="ip-addresses"></a>
<!-- ### IP addresses -->
### IP addresses

<!-- Use `std::net::IpAddr` (or `Ipv4Addr` and `Ipv6Addr`) to read and write `ip_address` columns, whether your database stores them as PostgreSQL's native `inet` type or as text: -->
`ip_address`カラムの読み書きには、データベースがPostgreSQLのネイティブ`inet`型とテキストのどちらで保存しているかにかかわらず、`std::net::IpAddr`（または`Ipv4Addr`と`Ipv6Addr`）を使用します。

```rust
use std::net::IpAddr;

use laravel::db;

let ip_address: IpAddr = "203.0.113.7".parse()?;

db::query!("INSERT INTO logins (ip_address) VALUES ({ip_address})")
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

<!--
| Rust type | What it holds | PostgreSQL | MySQL | SQLite |
| --- | --- | --- | --- | --- |
| `time::civil::Date` | A calendar date | `DATE` | `DATE` | Text |
| `time::civil::Time` | A time of day | `TIME` | `TIME` | Text |
| `time::civil::DateTime` | A date and time, without a timezone | `TIMESTAMP` | `DATETIME` | Text |
| `time::Timestamp` | An instant | `TIMESTAMPTZ` or `TIMESTAMP` | `TIMESTAMP` or `DATETIME` | Text |
-->
| Rustの型 | 格納する内容 | PostgreSQL | MySQL | SQLite |
| --- | --- | --- | --- | --- |
| `time::civil::Date` | 暦日 | `DATE` | `DATE` | テキスト |
| `time::civil::Time` | 時刻 | `TIME` | `TIME` | テキスト |
| `time::civil::DateTime` | タイムゾーンを含まない日付と時刻 | `TIMESTAMP` | `DATETIME` | テキスト |
| `time::Timestamp` | ある瞬間 | `TIMESTAMPTZ` または `TIMESTAMP` | `TIMESTAMP` または `DATETIME` | テキスト |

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

<!-- `Decimal` supports standard arithmetic (`+`, `-`, `*`, `/`), comparisons, and rounding helpers like `.round(2)` and `.with_scale(2)`. Borrow operands like `&subtotal + &tax` when you want to reuse them afterward. -->
`Decimal` は、標準的な算術演算（`+`、`-`、`*`、`/`）、比較、および `.round(2)` や `.with_scale(2)` などの丸め用ヘルパーをサポートしています。後でオペランドを再利用したい場合は、`&subtotal + &tax` のように借用してください。

<!-- `Decimal` maps to `NUMERIC` on PostgreSQL, `DECIMAL` on MySQL, and `NUMERIC` or text on SQLite. Parse decimals from strings rather than floats so they preserve every digit. Because SQLite has no native exact decimal type and stores fractional `NUMERIC` values as floating-point numbers (roughly 15 digits of precision), store higher-precision decimals in a text column on SQLite. -->
`Decimal` は、PostgreSQL では `NUMERIC`、MySQL では `DECIMAL`、SQLite では `NUMERIC` またはテキストにマッピングされます。すべての桁を保持できるよう、小数は浮動小数点数ではなく文字列からパースしてください。SQLite にはネイティブの正確な小数型がなく、小数部分を持つ `NUMERIC` 値は浮動小数点数（精度は約 15 桁）として格納されるため、SQLite ではより高精度な小数をテキスト列に格納してください。

<a name="custom-database-types"></a>
<!-- ### Custom database types -->
### Custom database types

<!-- Your database may have column types that Laravel doesn't provide a Rust type for, especially if you use PostgreSQL extensions. For example, PostgreSQL's `ltree` extension stores a category's place in a tree as a path, such as `books.science`, and can find everything below `books` with a single condition. You may use a column like this in your queries and models by defining a Rust type for it. -->
データベースには、LaravelがRustの型を提供していないカラム型がある場合があります。特にPostgreSQLの拡張機能を使用している場合はそうです。例えば、PostgreSQLの`ltree`拡張機能は、ツリー内のカテゴリの位置を`books.science`のようなパスとして保存し、単一の条件で`books`の下にあるすべての項目を検索できます。このようなカラムにはRustの型を定義することで、クエリやモデルで使用できます。

<!-- First, create the column in a migration. The `raw_column` method accepts the column's type as SQL: -->
まず、マイグレーションでカラムを作成します。`raw_column`メソッドはカラムの型をSQLとして受け取ります。

```rust
tx.query("CREATE EXTENSION IF NOT EXISTS ltree").statement().await?;

tx.schema()
    .create("categories", |table| {
        table.id();
        table.string("name");
        table.raw_column("path", "ltree").unique();
    })
    .await?;
```

<!-- Next, define the Rust type and implement `db::Decode` to read it. The `row.raw` method returns the column's `bytes`, along with the `type_name` of the column so that you can reject a column of another type. PostgreSQL sends each type in its own binary format. An `ltree` arrives as a version number, which is always `1`, followed by the path's text: -->
次に、Rustの型を定義し、それを読み取るために`db::Decode`を実装します。`row.raw`メソッドは、カラムの`bytes`と`type_name`を返します。これにより、別の型のカラムを拒否できます。PostgreSQLは各型をそれぞれ固有のバイナリ形式で送信します。`ltree`は、常に`1`であるバージョン番号に続いてパスのテキストが送られます。

```rust
use laravel::db::{Decode, Row, Value};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct CategoryPath(pub String);

impl Decode for CategoryPath {
    fn decode(row: &Row, index: usize) -> laravel::Result<Self> {
        let column = row.raw(index)?;

        match (column.type_name, column.bytes) {
            ("ltree", [1, path @ ..]) => {
                Ok(Self(std::str::from_utf8(path)?.to_owned()))
            }
            (name, _) => Err(laravel::Error::msg(format!(
                "can't read `{name}` as a category path"
            ))),
        }
    }
}
```

<!-- Finally, convert the type into a `db::Value` so that you can save it and use it in conditions. PostgreSQL converts text to the column's type for you, so return the value as you would write it in SQL: -->
最後に、型を`db::Value`に変換して、保存したり条件で使用したりできるようにします。PostgreSQLがテキストをカラムの型に変換するため、SQLで記述するのと同じ形式で値を返します。

```rust
impl From<&CategoryPath> for Value<'_> {
    fn from(path: &CategoryPath) -> Self {
        path.0.clone().into()
    }
}

impl From<CategoryPath> for Value<'_> {
    fn from(path: CategoryPath) -> Self {
        path.0.into()
    }
}
```

<!-- You may now use `CategoryPath` as a field on a [model](models.md) or a `db::FromRow` struct: -->
これで、`CategoryPath`を[model](models.md)または`db::FromRow`構造体のフィールドとして使用できます。

```rust
#[model]
pub struct Category {
    pub id: i64,
    pub name: String,
    pub path: CategoryPath,
}

let science = CategoryPath("books.science".into());

let category = Category::first_where(Category::path.eq(science)).await?;
```

<!-- If the column is nullable, implement `db::Nullable` as well so that you can save an `Option<CategoryPath>`: -->
カラムがnullを許容する場合は、`Option<CategoryPath>`を保存できるように、`db::Nullable`も実装します。

```rust
use laravel::db::Nullable;

impl Nullable for CategoryPath {
    fn null() -> Value<'static> {
        Value::Text(None)
    }
}
```

<a name="scalars-streaming-and-multiple-results"></a>
<!-- ### Streaming results -->
### Streaming results

<!-- `select` loads every matching row into memory at once, which can exhaust memory when processing large tables like a full subscriber list. To process rows one at a time, call `each` with an async closure; iteration stops immediately on the first error: -->
`select` は一致するすべての行を一度にメモリに読み込むため、購読者リスト全体のような大きなテーブルを処理すると、メモリを使い果たす可能性があります。行を1つずつ処理するには、非同期クロージャを渡して `each` を呼び出します。最初のエラーが発生すると、反復処理は直ちに停止します。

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

<!-- Query failures return standard `laravel::Error` values, so propagating them with `?` from a handler produces a `500` response. Each error message includes the database error, connection name, driver, and SQL query (for example, `no such table: subscribers (Connection: primary, Driver: SQLite, SQL: INSERT INTO subscribers (email) VALUES (?))`). Bound values are omitted from the message, and the error tracks the call site that built the query. To handle specific constraint failures, like a duplicate email address, inspect the error with `db::is_unique_violation`: -->
クエリの失敗は標準の `laravel::Error` 値を返すため、ハンドラから `?` で伝播させると、`500` レスポンスが生成されます。各エラーメッセージには、データベースエラー、接続名、ドライバ、SQL クエリ（例：`no such table: subscribers (Connection: primary, Driver: SQLite, SQL: INSERT INTO subscribers (email) VALUES (?))`）が含まれます。バインドされた値はメッセージから省略され、エラーはクエリを構築した呼び出し箇所を追跡します。メールアドレスの重複など、特定の制約違反を処理するには、`db::is_unique_violation` でエラーを調べます。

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

<!--
| Helper | Matches |
| --- | --- |
| `db::is_unique_violation(&error)` | Unique or primary key constraint violation |
| `db::is_foreign_key_violation(&error)` | Foreign key constraint violation |
| `db::is_check_violation(&error)` | `CHECK` constraint violation |
| `db::is_lost_connection(&error)` | Dropped connection, server restart, or failed-over read-only primary |
-->
| ヘルパー | 一致するエラー |
| --- | --- |
| `db::is_unique_violation(&error)` | 一意制約または主キー制約の違反 |
| `db::is_foreign_key_violation(&error)` | 外部キー制約違反 |
| `db::is_check_violation(&error)` | `CHECK` 制約違反 |
| `db::is_lost_connection(&error)` | 接続の切断、サーバーの再起動、またはフェイルオーバーした読み取り専用のプライマリ |

<!-- If Laravel loses the connection while running a query, it reconnects and tries the query once more. This applies to both reads and writes, except for cursors and queries inside a transaction. -->
Laravelがクエリの実行中に接続を失った場合、再接続してクエリをもう一度実行します。これは読み取りと書き込みの両方に適用されますが、カーソルとトランザクション内のクエリは除きます。

<!-- If the database commits a write before the connection drops, the retry can apply it twice. For example, to prevent duplicate orders, give each order a unique reference and enforce it with a unique index. -->
接続が切断される前にデータベースが書き込みをコミットした場合、再試行によって書き込みが二重に適用される可能性があります。例えば、注文の重複を防ぐには、各注文に一意の参照を付け、一意インデックスでその一意性を保証します。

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
別のトランザクションのクロージャ内で `db::transaction` を呼び出すと、セーブポイントが作成されます。内側のクロージャが失敗すると、その書き込みだけがロールバックされ、外側のトランザクションは続行されます。関数は自身の書き込みを `db::transaction` で囲むことができ、トランザクション内で呼び出したかどうかにかかわらず同じように動作します。

<!-- To check whether a transaction is open on the default connection, call `db::in_transaction()`. To check another connection, call `in_transaction()` on that connection. -->
デフォルト接続でトランザクションが開いているかどうかを確認するには、`db::in_transaction()` を呼び出します。別の接続を確認するには、その接続で `in_transaction()` を呼び出します。

<!-- A few queries behave differently inside a transaction: -->
一部のクエリは、トランザクション内では異なる動作をします。

<!--
- A query from a task started with `task::spawn` fails, because the task could outlive the transaction. Await the work inside the transaction instead, or start it after the commit.
- To keep an audit entry even if the transaction rolls back, write it using `db::default_connection()?.outside_transaction()`. On SQLite, write the entry before or after the transaction instead. Laravel takes the write lock as soon as the transaction begins on a writable SQLite connection.
- On MySQL and SQLite, a query inside an `each` closure fails, because the cursor holds the transaction's connection. Read the rows with `select` first.
- MySQL commits the transaction when it runs a statement that changes a table (`CREATE TABLE`, for example), so keep schema changes out of transactions.

<a name="retrying-concurrency-failures"></a>
-->
- `task::spawn`で開始されたタスクからのクエリは、タスクがトランザクションより長く存続する可能性があるため失敗します。代わりに、トランザクション内で処理の完了を待つか、コミット後に処理を開始してください。
- トランザクションがロールバックされた場合でも監査エントリを保持するには、`db::default_connection()?.outside_transaction()`を使って書き込みます。SQLiteでは、代わりにトランザクションの前または後にエントリを書き込みます。Laravelは、書き込み可能なSQLite接続でトランザクションが開始されるとすぐに書き込みロックを取得します。
- MySQLとSQLiteでは、カーソルがトランザクションの接続を保持するため、`each`クロージャ内のクエリは失敗します。先に`select`で行を読み取ってください。
- MySQLはテーブルを変更するステートメント（例えば`CREATE TABLE`）を実行するとトランザクションをコミットするため、スキーマの変更はトランザクションの外で行ってください。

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

<!-- Each attempt runs a fresh copy of the closure, so the closure must be `Clone`. It may borrow your variables, but not change them. Other errors (like a constraint violation) don't retry. Keep side effects that can't run twice, including sending an email, out of the closure, and register them as [after-commit work](#after-commit-work-from-business-logic) instead. -->
各試行ではクロージャの新しいコピーが実行されるため、クロージャは `Clone` である必要があります。変数を借用することはできますが、変更することはできません。その他のエラー（制約違反など）では再試行されません。メールの送信など、2 回実行できない副作用はクロージャの外に置き、代わりに [after-commit work](#after-commit-work-from-business-logic) として登録してください。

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

<a name="observing-a-transaction"></a>
<!-- ### Observing a transaction -->
### Observing a transaction

<!-- Sometimes you need to know whether a transaction committed or rolled back, such as recording metrics or writing an audit log. Call `db::observe_transaction()` inside a transaction to get a `TransactionObserver` you can await in a [background task](tasks.md#managed-background-work): -->
メトリクスの記録や監査ログの書き込みなど、トランザクションがコミットされたかロールバックされたかを知る必要がある場合があります。トランザクション内で`db::observe_transaction()`を呼び出すと、[background task](tasks.md#managed-background-work)内で完了を待てる`TransactionObserver`を取得できます。

```rust
use laravel::db::{self, TransactionOutcome};
use laravel::task;

pub fn track_order_outcome(order_id: i64) -> laravel::Result<()> {
    let Some(observer) = db::observe_transaction() else {
        return Ok(());
    };

    task::background(async move {
        match observer.wait().await {
            TransactionOutcome::Committed => {
                tracing::info!(order_id, "Order committed");
            }
            TransactionOutcome::RolledBack => {
                tracing::warn!(order_id, "Order rolled back");
            }
            TransactionOutcome::Unknown => {
                tracing::warn!(order_id, "Order outcome unknown");
            }
        }

        Ok(())
    })
}
```

<!-- `db::observe_transaction()` returns `None` outside a transaction. If you're [managing the transaction yourself](#managing-a-transaction-yourself), call `transaction.observe()` directly. -->
`db::observe_transaction()` はトランザクションの外では `None` を返します。トランザクションを自分で管理する場合（[managing the transaction yourself](#managing-a-transaction-yourself)）は、`transaction.observe()` を直接呼び出してください。

<!-- `observer.wait().await` resolves once the transaction finishes and its connection returns to the pool. It yields `Committed` when the outermost transaction commits, `RolledBack` when it rolls back or is dropped, and `Unknown` if the connection drops before the database replies. Don't call `observer.wait().await` inside the transaction you're observing, since the transaction can't finish until its closure returns. -->
`observer.wait().await` は、トランザクションが終了し、その接続がプールに戻ると完了します。最も外側のトランザクションがコミットされると `Committed`、ロールバックまたはドロップされると `RolledBack`、データベースが応答する前に接続が切断されると `Unknown` を返します。トランザクションはクロージャが戻るまで終了できないため、監視対象のトランザクション内で `observer.wait().await` を呼び出さないでください。

<!-- To check whether a transaction has finished without waiting, call `observer.outcome()`: -->
トランザクションが終了したかどうかを待機せずに確認するには、`observer.outcome()` を呼び出します。

```rust
if let Some(outcome) = observer.outcome() {
    // The transaction has already finished...
}
```

<a name="managing-a-transaction-yourself"></a>
<!-- ### Managing a transaction yourself -->
### Managing a transaction yourself

<!-- `db::transaction` commits and rolls back for you, and it's the right choice for most code. When you need to decide yourself when to commit or roll back, call `db::begin`, or `begin` on a connection. Calling `begin` on a transaction creates a savepoint: -->
`db::transaction`はコミットとロールバックを自動で行うため、ほとんどのコードに適しています。コミットやロールバックのタイミングを自分で決める必要がある場合は、`db::begin`を呼び出すか、接続上で`begin`を呼び出します。トランザクション上で`begin`を呼び出すと、セーブポイントが作成されます。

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
Futureが終了すると、デフォルトの接続は以前の接続に戻ります。`task::spawn`で開始したタスクはこの上書きを引き継ぎますが、Tokioのタスクを直接開始した場合は引き継ぎません。

<a name="laziness-and-dynamic-connections"></a>
<!-- ### Adding connections at runtime -->
### Adding connections at runtime

<!-- You can register and remove named connections at runtime by injecting `DatabaseManager`. Calling `add_connection` registers a connection lazily without opening its pool until the first query runs, and `remove_connection` unregisters it and closes its pool once active queries finish: -->
`DatabaseManager` を注入すると、実行時に名前付き接続を登録・削除できます。`add_connection` は接続を遅延登録し、初回クエリまでプールを開きません。`remove_connection` は登録を解除し、実行中のクエリが完了するとプールを閉じます。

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
トラフィックが増えるにつれて、`SELECT` ステートメントをリードレプリカに送り、すべての書き込みをプライマリデータベースに送るようにしたくなることがあります。`DB_READ_HOSTS` にレプリカのホストをカンマ区切りで指定してください。

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,replica-2.internal:5433
```

<!-- Each replica connects with `DATABASE_URL`'s credentials, database, and options, and changes only the host, and the port when you give one. Laravel picks a replica at random for each new connection. -->
各レプリカは `DATABASE_URL` の認証情報、データベース、オプションを使用して接続し、ホストと、ポートが指定されている場合はポートだけを変更します。Laravel は、新しい接続ごとにレプリカをランダムに選択します。

<!-- Sometimes a replica needs its own credentials (for example, a read-only user) or a different database name. For that replica, list its full URL instead of its host, and Laravel uses the URL as written. You may mix both forms in one list: -->
レプリカに独自の認証情報（読み取り専用ユーザーなど）や別のデータベース名が必要になることがあります。そのレプリカには、ホストの代わりに完全な URL を指定すると、Laravel は記載されたとおりにその URL を使用します。1 つのリストに両方の形式を混在させることができます。

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,postgres://reader:secret@replica-2.internal/app
```

<!-- If your provider gives the primary its own URL (like a writer endpoint that fails over to a new primary), set it in `DB_WRITE_URL`. Writes and transactions then use `DB_WRITE_URL`, while host-only replicas still take their credentials, database, and options from `DATABASE_URL`: -->
プロバイダーがプライマリ専用の URL（新しいプライマリにフェイルオーバーするライターエンドポイントなど）を提供している場合は、`DB_WRITE_URL` に設定してください。書き込みとトランザクションには `DB_WRITE_URL` が使用されるようになりますが、ホストのみを指定したレプリカは引き続き `DATABASE_URL` から認証情報、データベース、オプションを取得します。

```ini
DATABASE_URL=postgres://app:secret@db.internal/app
DB_WRITE_URL=postgres://app:secret@writer.db.internal/app
DB_READ_HOSTS=reader-1.db.internal,reader-2.db.internal
```

<!-- Every URL on a connection must use the same database driver, so you can't pair a PostgreSQL writer with MySQL replicas. Tests that refresh the database still create their databases from `DATABASE_URL`. -->
同一接続の URL は同じドライバが必須で、PostgreSQL の書き込み先と MySQL レプリカは組み合わせられません。DB をリフレッシュするテストは引き続き `DATABASE_URL` から作成します。

<!-- These variables configure the default connection. To give another connection replicas, or to configure them in code, give the connection a `read` endpoint, and optionally a `write` endpoint, in `src/config/database.rs`: -->
これらの変数はデフォルト接続を設定します。別の接続にレプリカを設定する場合や、コードで設定する場合は、`src/config/database.rs` でその接続に `read` エンドポイントを指定し、必要に応じて `write` エンドポイントも指定してください。

```rust
use laravel::config::database::{ConnectionConfig, Endpoint};

database.add_connection(
    "reporting",
    ConnectionConfig::new("postgres://app:password@reporting/app")
        .read(Endpoint::hosts(["reporting-replica-1", "reporting-replica-2"])),
);
```

<!-- `Endpoint::hosts` keeps the connection's credentials, database, and options, and changes only the host. To connect with other credentials, use `Endpoint::new(url)` instead. To read a list in the same format as `DB_READ_HOSTS` from a variable of your own, use `env.get::<Endpoint>("REPORTING_READ_HOSTS")`. -->
`Endpoint::hosts` は接続の認証情報、データベース、オプションを維持し、ホストだけを変更します。別の認証情報で接続するには、代わりに `Endpoint::new(url)` を使用します。独自の変数から `DB_READ_HOSTS` と同じ形式のリストを読み取るには、`env.get::<Endpoint>("REPORTING_READ_HOSTS")` を使用します。

<!-- When you configure the default connection in code and call `apply_env`, each of these variables that's set replaces the setting it names, and the connection keeps the settings whose variables aren't set. -->
コードで既定接続を設定して `apply_env` を呼ぶと、存在する変数だけが該当設定を上書きし、未設定項目は維持します。

<!-- Laravel routes each query by the method that runs it. `select`, `select_one`, `scalar`, and cursors read from a replica. Writes, the returning methods, and every query in a transaction use the writer: `DB_WRITE_URL` when it's set, and `DATABASE_URL` otherwise. Raw queries, the query builder, and models all follow these rules. -->
Laravel は各クエリを、実行するメソッドに応じて振り分けます。`select`、`select_one`、`scalar`、およびカーソルはレプリカから読み取ります。書き込み、returning 系のメソッド、およびトランザクション内のすべてのクエリは、書き込み先を使用します。`DB_WRITE_URL` が設定されていればそれを使用し、そうでなければ `DATABASE_URL` を使用します。生のクエリ、クエリビルダー、モデルは、すべてこのルールに従います。

<!-- Replicas can lag briefly behind the writer. So once a request, queued job, or console command writes to the connection, subsequent reads use the writer for the remainder of that request, job, or command, and it always reads its own writes. If you'd rather keep those reads on the replicas, set `DB_STICKY` to `false`, or call `.sticky(false)` on a connection you configure in code. To force a single query onto the writer (for example, reading a row written by another request), call `use_write_connection`: -->
レプリカは、書き込み先への反映からわずかに遅れることがあります。そのため、リクエスト、キューに入れられたジョブ、またはコンソールコマンドが接続に書き込むと、そのリクエスト、ジョブ、またはコマンドの残りの処理では、以降の読み取りに書き込み先が使用され、自身が書き込んだ内容を常に読み取れます。これらの読み取りでも引き続きレプリカを使用したい場合は、`DB_STICKY` を `false` に設定するか、コードで設定する接続に対して `.sticky(false)` を呼び出します。単一のクエリで強制的に書き込み先を使用するには（たとえば、別のリクエストが書き込んだ行を読み取る場合）、`use_write_connection` を呼び出します。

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

<!-- To see each query your application runs (for example, to log slow ones), register a listener with `db::listen`. Do it in a `booted` callback in `src/app.rs`, or in a service provider's `boot` method: -->
アプリケーションが実行する各クエリを確認するには（たとえば、遅いクエリをログに記録するために）、`db::listen` でリスナーを登録します。これは、`src/app.rs` 内の `booted` コールバック、またはサービスプロバイダーの `boot` メソッドで行います。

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
リスナは、[transactions](#transactions) の開始、コミット、ロールバック、セーブポイントを含む、すべての接続で成功した各クエリについて `QueryInfo` を受け取ります。これにより、`connection`、`sql`、`elapsed`、`location`、`bindings` にアクセスできます。`query.bindings` の各エントリはパラメータの Rust `type_name` を提供します。また、パスワードやトークンがログに記録されないよう、`value` はデフォルトで `None` のままにされます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that touch the database need tables to query and a clean slate each time. New applications call [`refresh_database`](testing.md#refreshing-the-database) in `src/testing.rs` so each test starts from your migrations and rolls back when it ends. For a complete overview of database assertions, seeding, and refreshing the database in tests, see [testing the database](testing.md#testing-the-database). -->
データベースのテストにはテーブルと毎回初期化された状態が必要です。新規アプリは `src/testing.rs` で [`refresh_database`](testing.md#refreshing-the-database) を呼び、マイグレーションから開始して終了時にロールバックします。アサーション、シーディング、初期化の全体像は [testing the database](testing.md#testing-the-database) を参照してください。
