<!-- # Database -->
# Database

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Drivers](#drivers)
    - [SQLite](#sqlite)
    - [Defining more connections](#defining-more-connections)
    - [Driver options](#typed-options-and-session-policy)
- [Running queries](#raw-queries)
    - [Running a select query](#running-a-select-query)
    - [Running insert, update, and delete statements](#running-insert-update-and-delete-statements)
    - [Binding values](#captured-bindings)
    - [Mapping rows to structs](#mapping-rows-to-structs)
    - [Returning inserted IDs and rows](#typed-and-bulk-returning-writes)
    - [JSON columns](#json-collections-and-identifiers)
    - [Enums, UUIDs, and IP addresses](#enums-and-ip-addresses)
    - [Dates, timestamps, and decimals](#dates-timestamps-and-decimals)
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
- [Listening for queries](#query-diagnostics)
- [Native SQLx access](#native-sqlx-access)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Drivers](#drivers)
    - [SQLite](#sqlite)
    - [Defining more connections](#defining-more-connections)
    - [Driver options](#typed-options-and-session-policy)
- [Running queries](#raw-queries)
    - [Running a select query](#running-a-select-query)
    - [Running insert, update, and delete statements](#running-insert-update-and-delete-statements)
    - [Binding values](#captured-bindings)
    - [Mapping rows to structs](#mapping-rows-to-structs)
    - [Returning inserted IDs and rows](#typed-and-bulk-returning-writes)
    - [JSON columns](#json-collections-and-identifiers)
    - [Enums, UUIDs, and IP addresses](#enums-and-ip-addresses)
    - [Dates, timestamps, and decimals](#dates-timestamps-and-decimals)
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
- [Listening for queries](#query-diagnostics)
- [Native SQLx access](#native-sqlx-access)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Almost every web application stores its data in a database. Laravel supports PostgreSQL, MySQL, MariaDB, and SQLite, and gives you three ways to work with them: raw SQL through the `db::query!` macro, the [query builder](queries.md), and [models](models.md). All three share the connections, transactions, and read replicas this guide describes. -->
ほぼすべてのWebアプリケーションは、データをデータベースに保存します。LaravelはPostgreSQL、MySQL、MariaDB、SQLiteをサポートしており、これらを操作する方法として、`db::query!`マクロによる生のSQL、[query builder](queries.md)、[models](models.md)の3つを提供しています。これら3つの方法はすべて、このガイドで説明する接続、トランザクション、リードレプリカを共有します。

<!-- Most of your application's queries will go through models and the query builder. This guide covers setting up your connections, and the raw SQL you'll write when a query is easier to say in SQL. Laravel builds its connections on [SQLx](https://github.com/launchbadge/sqlx). To create and change tables, write [migrations](migrations.md). -->
アプリケーションのクエリの大半は、モデルとクエリビルダーを通じて実行されます。このガイドでは、接続の設定と、SQLのほうがクエリを簡単に表現できる場合に記述する生のSQLについて説明します。Laravelは[SQLx](https://github.com/launchbadge/sqlx)を基盤として接続を構築します。テーブルの作成や変更には、[migrations](migrations.md)を記述します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Database settings live in `src/config/database.rs`. The skeleton defines one connection, named `postgres`. `DB_CONNECTION` names the default connection, and `DATABASE_URL` sets that connection's URL: -->
データベースの設定は`src/config/database.rs`にあります。スケルトンには、`postgres`という名前の接続が1つ定義されています。`DB_CONNECTION`でデフォルトの接続名を指定し、`DATABASE_URL`でその接続のURLを設定します：

```ini
DB_CONNECTION=postgres
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- The URL's scheme picks the driver: `postgres://`, `mysql://`, `mariadb://`, or `sqlite:`. MySQL and MariaDB share a driver, but each accepts statements the other rejects, so use `mariadb://` for a MariaDB server. The query builder then writes MariaDB's SQL. -->
URLのスキームによって、`postgres://`、`mysql://`、`mariadb://`、`sqlite:`のいずれかのドライバーが選択されます。MySQLとMariaDBはドライバーを共有していますが、それぞれに、もう一方では受け付けられないステートメントがあるため、MariaDBサーバーには`mariadb://`を使用してください。これにより、クエリビルダーはMariaDBのSQLを生成します。

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Each driver is a Cargo feature on `laravel-rust`, and no driver is on by default. The skeleton enables `database-postgres`. To add a driver, list its feature in `Cargo.toml`: -->
各ドライバーは`laravel-rust`のCargoフィーチャーであり、デフォルトではどのドライバーも有効になっていません。スケルトンでは`database-postgres`が有効になっています。ドライバーを追加するには、そのフィーチャーを`Cargo.toml`に列挙します：

```toml
[dependencies]
laravel-rust = { path = "../rust-framework", features = ["database-postgres", "database-sqlite"] }
```

<!--
| Feature | Databases |
| --- | --- |
| `database-postgres` | PostgreSQL |
| `database-mysql` | MySQL and MariaDB |
| `database-sqlite` | SQLite |
-->
| 機能 | データベース |
| --- | --- |
| `database-postgres` | ポストグレスキューエル |
| `database-mysql` | MySQL と MariaDB |
| `database-sqlite` | エスキューライト |

<!-- Without a driver feature, the `laravel::db` module doesn't exist, and the database session, cache, and queue drivers can't run. -->
ドライバーのフィーチャーがない場合、`laravel::db` モジュールは存在せず、データベースのセッション、キャッシュ、キュードライバーは実行できません。

<a name="sqlite"></a>
<!-- ### SQLite -->
### SQLite

<!-- SQLite keeps the whole database in one file, which suits local development and small applications. To use it instead of PostgreSQL, replace `database-postgres` with `database-sqlite` in `Cargo.toml`, then point both variables at the file: -->
SQLite はデータベース全体を1つのファイルに保存するため、ローカル開発や小規模なアプリケーションに適しています。PostgreSQL の代わりに使用するには、`Cargo.toml` 内の `database-postgres` を `database-sqlite` に置き換えてから、両方の変数でそのファイルを指定します。

```ini
DB_CONNECTION=sqlite
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc
```

<!-- The path is relative to your application's root directory. `mode=rwc` creates the file on first use, but the directory must already exist. SQLite connections enforce foreign key constraints. -->
パスはアプリケーションのルートディレクトリからの相対パスです。`mode=rwc` は初回使用時にファイルを作成しますが、ディレクトリはあらかじめ存在している必要があります。SQLite 接続では外部キー制約が強制されます。

<a name="defining-more-connections"></a>
<!-- ### Defining more connections -->
### Defining more connections

<!-- When your application talks to more than one database, such as a separate reporting database, give each one a named connection. Add them in `src/config/database.rs`, before the call to `apply_env`, so that `DATABASE_URL` and `DB_MAX_CONNECTIONS` still apply to the default connection: -->
レポート用の別データベースなど、アプリケーションが複数のデータベースと通信する場合は、それぞれに名前付き接続を割り当てます。`DATABASE_URL` と `DB_MAX_CONNECTIONS` が引き続きデフォルト接続に適用されるように、`src/config/database.rs` 内で `apply_env` の呼び出しより前に追加します。

```rust
use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);

    let mut reporting = ConnectionConfig::new("postgres://reports@10.0.0.5/reporting");
    reporting.max_connections = 20;

    database
        .add_connection("postgres", ConnectionConfig::new("postgres://postgres@127.0.0.1/laravel"))
        .add_connection("reporting", reporting)
        .apply_env(env);

    database
}
```

<!-- Each connection keeps a pool of up to 10 open connections, which is fine for most applications. When a busy application waits on the database, you may raise the default connection's limit with `DB_MAX_CONNECTIONS`. Keep the total across every server below your database's own connection limit: -->
各接続は、開いている接続を最大 10 まで保持するプールを維持します。これはほとんどのアプリケーションに適しています。負荷の高いアプリケーションでデータベースの待ちが発生する場合は、`DB_MAX_CONNECTIONS` でデフォルト接続の上限を引き上げることができます。すべてのサーバーにわたる合計を、データベース自体の接続上限未満に保ってください。

```ini
DB_MAX_CONNECTIONS=20
```

<!-- For other connections, set `max_connections` on their `ConnectionConfig`, as the `reporting` connection above does. A query waits up to 30 seconds for a connection before it fails. To return an error sooner when the database is busy or unreachable, call `acquire_timeout` on the `ConnectionConfig`, as in `.acquire_timeout(5.seconds())`. `idle_timeout` and `max_lifetime` take spans the same way, and set how long the pool keeps unused and old connections. -->
他の接続については、上記の `reporting` 接続と同様に、それぞれの `ConnectionConfig` で `max_connections` を設定します。クエリは接続を最大 30 秒待機し、取得できなければ失敗します。データベースがビジー状態または到達不能な場合に、より早くエラーを返すには、`.acquire_timeout(5.seconds())` のように `ConnectionConfig` で `acquire_timeout` を呼び出します。`idle_timeout` と `max_lifetime` も同様に時間幅を受け取り、プールが未使用の接続や古い接続を保持する期間を設定します。

<!-- Laravel opens a connection the first time a query needs one, so a database that's down doesn't stop your application from booting, unless your own boot code queries it. -->
Laravel はクエリが初めて接続を必要としたときに接続を開くため、独自の起動コードでそのデータベースにクエリを実行しない限り、データベースが停止していてもアプリケーションの起動は妨げられません。

<!-- To run a query on a named connection, see [Using multiple connections](#driver-neutral-connections). -->
名前付き接続でクエリを実行するには、[Using multiple connections](#driver-neutral-connections) を参照してください。

<a name="typed-options-and-session-policy"></a>
<!-- ### Driver options -->
### Driver options

<!-- For TLS, Unix sockets, or other settings that don't fit in a URL, build the connection in `src/config/database.rs` from SQLx's options for your driver. `initialize` runs SQL each time the pool opens a new connection: -->
TLS、Unixソケット、その他URLでは指定できない設定には、使用するドライバーのSQLxオプションから`src/config/database.rs`で接続を構築します。`initialize`は、プールが新しい接続を開くたびにSQLを実行します:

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

<!-- `ConnectionConfig::mysql`, `ConnectionConfig::mariadb`, and `ConnectionConfig::sqlite` work the same way. Leave out the call to `apply_env` here, or `DATABASE_URL` replaces these options with its URL. Without that call, `DB_MAX_CONNECTIONS` doesn't apply either, so set `max_connections` on the configuration instead. -->
`ConnectionConfig::mysql`、`ConnectionConfig::mariadb`、`ConnectionConfig::sqlite`も同じように動作します。ここでは`apply_env`の呼び出しを省略してください。そうしないと、`DATABASE_URL`がこれらのオプションを自身のURLで置き換えます。この呼び出しがない場合、`DB_MAX_CONNECTIONS`も適用されないため、代わりに設定で`max_connections`を指定してください。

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

<!-- Most of the time you'll want rows as structs instead, as [Mapping rows to structs](#mapping-rows-to-structs) shows. When a query returns a single value, such as a count, `scalar` returns it directly. It returns `None` when there's no row: -->
ほとんどの場合、[Mapping rows to structs](#mapping-rows-to-structs)で示すように、行を構造体として取得したいでしょう。件数など、クエリが単一の値を返す場合、`scalar`はその値を直接返します。行がない場合は`None`を返します:

```rust
let count = db::query!("SELECT COUNT(*) FROM users").scalar::<i64>().await?.unwrap_or(0);
```

<!-- To call a stored procedure that returns several result sets, use `select_result_sets`. It returns each set's rows in order. -->
複数の結果セットを返すストアドプロシージャを呼び出すには、`select_result_sets`を使います。各結果セットの行を順番に返します。

<a name="running-insert-update-and-delete-statements"></a>
<!-- ### Running insert, update, and delete statements -->
### Running insert, update, and delete statements

<!-- The `insert`, `update`, and `delete` methods run a write. `update` and `delete` return the number of rows they affected: -->
`insert`、`update`、`delete`メソッドは書き込みを実行します。`update`と`delete`は、影響を受けた行数を返します:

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
新しい行の ID を取得するには、[Returning inserted IDs and rows](#typed-and-bulk-returning-writes)を参照してください。`DROP TABLE`など、何も返さない文には`statement`を使用します:

```rust
db::query!("DROP TABLE users").statement().await?;
```

<!-- To run several statements separated by semicolons, such as a SQL file you load at startup, use `unprepared`. It sends the SQL as written, so it can't bind values, and a query with a capture returns an error. -->
起動時に読み込む SQL ファイルなど、セミコロンで区切られた複数の文を実行するには、`unprepared`を使用します。SQL を記述されたとおりに送信するため、値をバインドできず、キャプチャを含むクエリはエラーを返します。

<a name="captured-bindings"></a>
<!-- ### Binding values -->
### Binding values

<!-- A capture may name a variable or a field, such as `{email}`, `{user.id}`, or `{form.address.city}`. The macro borrows each one, so you can keep using your variables afterward. It accepts only names and fields, so compute anything else, such as a method call, into a variable first. -->
キャプチャには、`{email}`、`{user.id}`、`{form.address.city}`などの変数名やフィールド名を指定できます。マクロはそれぞれを借用するため、その後も変数を使い続けられます。受け付けるのは名前とフィールドのみなので、メソッド呼び出しなど、それ以外のものは先に計算して変数に格納してください。

<!-- To match against a list, spread a `Vec`, array, or slice with `{...name}`. It binds one parameter per item: -->
リストと照合するには、`Vec`、配列、またはスライスを`{...name}`で展開します。要素ごとに 1 つのパラメータをバインドします:

```rust
use laravel::db;

let roles = vec!["admin", "editor"];

let users = db::query!("SELECT * FROM users WHERE role IN ({...roles})")
    .select()
    .await?;
```

<!-- An empty list returns an error without running the query, so check for one first when the list comes from input. Place captures outside SQL quotes and comments, and write a literal brace as `{{` or `}}`. -->
空のリストはクエリを実行せずにエラーを返すため、リストが入力に由来する場合は、まず空かどうかを確認してください。キャプチャは SQL の引用符やコメントの外に配置し、リテラルの波括弧は`{{`または`}}`と記述してください。

<a name="bulk-row-expansion"></a>
<!-- #### Inserting many rows -->
#### Inserting many rows

<!-- To insert a collection in one statement, expand it with `{...users(name, email)}`. The expansion writes one parenthesized row per item, binding the fields you list: -->
コレクションを 1 つの文で挿入するには、`{...users(name, email)}`で展開します。この展開は要素ごとに括弧で囲まれた行を 1 つ生成し、指定したフィールドをバインドします:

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
展開は括弧で囲まずに`VALUES`の直後に配置してください。各フィールドはパラメータとなり、1 つのクエリで PostgreSQL と MySQL は65,535個、SQLite は32,766個のパラメータを許容します。それより大きなコレクションは分割して挿入してください。

<a name="mapping-rows-to-structs"></a>
<!-- ### Mapping rows to structs -->
### Mapping rows to structs

<!-- To map rows into your own structs, derive `db::FromRow` and call `select_as` or `select_one_as`. Fields map to columns by name, and `#[db(rename = "...")]` maps a field to a column with another name: -->
行を独自の構造体にマッピングするには、`db::FromRow`を導出し、`select_as`または`select_one_as`を呼び出します。フィールドは名前でカラムにマッピングされ、`#[db(rename = "...")]`はフィールドを別の名前のカラムにマッピングします:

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
マッピングでは余分なカラムは無視されます。カラムが存在しない場合、または `Option` ではないフィールドに NULL がある場合は、エラーが返されます。すべての行から1つのカラムを読み取るには、各行をそのカラムの型にマッピングします。

```rust
let ids = db::query!("SELECT id FROM users WHERE active").select_as::<i64>().await?;
```

<!-- `#[db(json)]` decodes a JSON column into any field that implements `Deserialize`. On an `Option` field, both SQL NULL and JSON `null` read as `None`: -->
`#[db(json)]` は、JSON カラムを `Deserialize` を実装する任意のフィールドにデコードします。`Option` フィールドでは、SQL の NULL と JSON の `null` はどちらも `None` として読み取られます。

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

<!-- To map a column into a struct of your own with one field, such as `struct Email(String)`, derive `db::Newtype` on it. The struct then binds and decodes as the value it wraps, so it works as a `FromRow` field and as a [model column](models.md#column-types-of-your-own). For any other conversion, implement `db::Decode` for the type. -->
カラムを `struct Email(String)` のようなフィールドが1つの独自の構造体にマッピングするには、その構造体で `db::Newtype` を導出します。すると、その構造体はラップする値としてバインドおよびデコードされるため、`FromRow` フィールドとしても [model column](models.md#column-types-of-your-own) としても機能します。それ以外の変換には、その型に `db::Decode` を実装してください。

<a name="typed-and-bulk-returning-writes"></a>
<!-- ### Returning inserted IDs and rows -->
### Returning inserted IDs and rows

<!-- After an insert, you'll often need the new row's ID, such as to redirect to the page that shows it. `insert_returning_id` returns that ID. On PostgreSQL and SQLite, add a `RETURNING id` clause. On MySQL and MariaDB, leave it off, and Laravel reads the auto-increment ID: -->
挿入後には、新しい行を表示するページにリダイレクトする場合など、その行の ID が必要になることがよくあります。`insert_returning_id` はその ID を返します。PostgreSQL と SQLite では、`RETURNING id` 句を追加してください。MySQL と MariaDB ではこの句を省略すると、Laravel が自動インクリメントの ID を読み取ります。

```rust
use laravel::db;

let name = "Taylor";

let id: Option<i64> = db::query!("INSERT INTO users (name) VALUES ({name}) RETURNING id")
    .insert_returning_id()
    .await?;
```

<!-- To get whole rows back from a write, write a `RETURNING` clause and use one of the returning methods. The `_as` methods map the rows with `db::FromRow`: -->
書き込みで行全体を取得するには、`RETURNING` 句を記述し、結果を返すメソッドのいずれかを使用します。`_as` メソッドは、`db::FromRow` を使って行をマッピングします。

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
| ステートメント | 最初の行（`Option<T>`） | すべての行（`Vec<T>`） |
| --- | --- | --- |
| `INSERT` | `insert_returning_as` | `insert_returning_all_as` |
| `UPDATE` | `update_returning_as` | `update_returning_all_as` |
| `DELETE` | `delete_returning_as` | `delete_returning_all_as` |

<!-- Without `_as`, the methods return rows that you read with `try_get`. PostgreSQL and SQLite support `RETURNING` on all three statements, and MariaDB on `INSERT` and `DELETE`. MySQL doesn't support it. -->
`_as` を指定しない場合、これらのメソッドは `try_get` で読み取る行を返します。PostgreSQL と SQLite は 3 つのステートメントすべてで `RETURNING` をサポートし、MariaDB は `INSERT` と `DELETE` でサポートしています。MySQL はサポートしていません。

<a name="json-collections-and-identifiers"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- To store one of your own types as JSON, derive `db::Json` along with Serde's traits. Bind it like any other value, and read it back with `try_get` or as a `FromRow` field: -->
独自の型を JSON として保存するには、Serde のトレイトとともに `db::Json` を derive します。他の値と同じようにバインドし、`try_get` または `FromRow` のフィールドとして読み取ります。

```rust
use laravel::db;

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

<!-- A `Vec` or other collection captured as `{roles}` binds as a single JSON value, while `{...roles}` spreads it into one parameter per item. For a type you can't derive on, wrap it in `db::Json(value)` to bind it, and read it as `db::Json<T>`. PostgreSQL and MySQL store JSON in native JSON columns, and SQLite stores it as text. -->
`{roles}` としてキャプチャされた `Vec` やその他のコレクションは、単一の JSON 値としてバインドされます。一方、`{...roles}` はコレクションを展開し、各要素をそれぞれ 1 つのパラメータにします。derive できない型の場合は、`db::Json(value)` でラップしてバインドし、`db::Json<T>` として読み取ります。PostgreSQL と MySQL は JSON をネイティブの JSON カラムに保存し、SQLite はテキストとして保存します。

<a name="enums-and-ip-addresses"></a>
<!-- ### Enums, UUIDs, and IP addresses -->
### Enums, UUIDs, and IP addresses

<!-- To store an enum without fields as text, derive `db::Enum`. It uses the same names as Serde, so `#[serde(rename_all)]` and `#[serde(rename)]` decide what's stored: -->
フィールドを持たない列挙型をテキストとして保存するには、`db::Enum` を derive します。Serde と同じ名前を使用するため、`#[serde(rename_all)]` と `#[serde(rename)]` によって保存される内容が決まります。

```rust
use laravel::db;

#[derive(Serialize, Deserialize, db::Enum)]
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

<!-- This stores `pending_review`. Reading a string that matches no variant returns an error. For enums whose variants hold data, use `db::Json` instead. -->
これにより `pending_review` が保存されます。どのバリアントにも一致しない文字列を読み取ると、エラーが返されます。バリアントがデータを保持する列挙型には、代わりに `db::Json` を使用してください。

<!-- For UUIDs and ULIDs, use `laravel::str::Uuid` and `laravel::str::Ulid`. A `Uuid` binds as a native UUID on PostgreSQL and as text on other databases, and a `Ulid` always binds as text. `IpAddr` binds as text too, so store it in a text column, as the schema builder's `ip_address` column does. -->
UUID と ULID には、`laravel::str::Uuid` と `laravel::str::Ulid` を使用してください。`Uuid` は PostgreSQL ではネイティブの UUID として、他のデータベースではテキストとしてバインドされ、`Ulid` は常にテキストとしてバインドされます。`IpAddr` もテキストとしてバインドされるため、スキーマビルダーの `ip_address` カラムと同様に、テキストカラムに保存してください。

<a name="dates-timestamps-and-decimals"></a>
<!-- ### Dates, timestamps, and decimals -->
### Dates, timestamps, and decimals

<!-- Dates and times use the types in [`laravel::time`](time.md), and exact decimals, such as prices, use `laravel::numeric::Decimal`: -->
日付と時刻には [`laravel::time`](time.md) の型を使用し、価格などの正確な小数には `laravel::numeric::Decimal` を使用します。

```rust
use laravel::db;
use laravel::numeric::Decimal;
use laravel::time::Timestamp;
use laravel::time::civil::Date;

let id = 42;
let ships_on: Date = "2026-11-20".parse()?;
let paid_at = laravel::now().timestamp();
let total: Decimal = "149.99".parse()?;

db::query!("UPDATE orders SET ships_on = {ships_on}, paid_at = {paid_at}, total = {total} WHERE id = {id}")
    .update()
    .await?;

let order = db::query!("SELECT ships_on, paid_at, total FROM orders WHERE id = {id}")
    .select_one()
    .await?
    .or_abort(404)?;

let paid_at: Option<Timestamp> = order.try_get("paid_at")?;
let total: Decimal = order.try_get("total")?;
```

<!--
| Rust type | What it holds | PostgreSQL | MySQL | SQLite |
| --- | --- | --- | --- | --- |
| `time::civil::Date` | A calendar date | `DATE` | `DATE` | Text |
| `time::civil::Time` | A time of day | `TIME` | `TIME` | Text |
| `time::civil::DateTime` | A date and time, without a timezone | `TIMESTAMP` | `DATETIME` | Text |
| `time::Timestamp` | An instant | `TIMESTAMPTZ` or `TIMESTAMP` | `TIMESTAMP` or `DATETIME` | Text |
| `numeric::Decimal` | An exact decimal | `NUMERIC` | `DECIMAL` | `NUMERIC` or text |
-->
| Rust の型 | 格納する内容 | PostgreSQL | MySQL | SQLite |
| --- | --- | --- | --- | --- |
| `time::civil::Date` | 暦日 | `DATE` | `DATE` | テキスト |
| `time::civil::Time` | 時刻 | `TIME` | `TIME` | テキスト |
| `time::civil::DateTime` | タイムゾーンを含まない日付と時刻 | `TIMESTAMP` | `DATETIME` | テキスト |
| `time::Timestamp` | ある瞬間の時刻 | `TIMESTAMPTZ` または `TIMESTAMP` | `TIMESTAMP` または `DATETIME` | テキスト |
| `numeric::Decimal` | 正確な10進数 | `NUMERIC` | `DECIMAL` | `NUMERIC` またはテキスト |

<!-- Laravel stores times in UTC, so a `Timestamp` field reads the schema builder's `timestamps()` columns on every database, even though some of those columns have no timezone. -->
Laravelは時刻をUTCで保存するため、`Timestamp`フィールドは、どのデータベースでもスキーマビルダーの`timestamps()`カラムを読み取れます。これらのカラムの一部にタイムゾーンがなくても同様です。

<!-- Parse decimals from strings, never from floats, so they keep every digit. SQLite has no exact decimal type and stores a `decimal` column's fractions as floating-point numbers, which keep about 15 digits. That's enough for prices, but store larger decimals in a text column on SQLite. -->
すべての桁を保持するため、小数は必ず文字列から解析し、浮動小数点数からは解析しないでください。SQLiteには正確な小数型がなく、`decimal`カラムの小数は浮動小数点数として保存され、約15桁が保持されます。価格には十分ですが、SQLiteでそれより桁数の多い小数を保存する場合は、テキストカラムを使用してください。

<a name="scalars-streaming-and-multiple-results"></a>
<!-- ### Streaming results -->
### Streaming results

<!-- `select` loads every row into memory, which is too much when you send a newsletter to every subscriber. To work through a large table one row at a time, use `each`, which calls an async closure for each row and stops at the first error: -->
`select`はすべての行をメモリに読み込むため、すべての購読者にニュースレターを送信する場合には負荷が大きすぎます。大きなテーブルを1行ずつ処理するには、`each`を使用します。これは行ごとに非同期クロージャを呼び出し、最初のエラーで停止します。

```rust
use laravel::db;

db::query!("SELECT email FROM subscribers").each(async |row| {
    let email: String = row.try_get("email")?;

    // Send the newsletter...

    Ok(())
}).await?;
```

<!-- `each` keeps a connection from the pool until it finishes, so keep slow work out of the closure. The closure can't change variables outside it. To collect rows, keep a running total, or stop early, use `cursor`, which returns a stream of rows. `cursor_as` maps each row with `db::FromRow`: -->
`each`は処理が完了するまでプールから取得した接続を保持するため、時間のかかる処理はクロージャの外で行ってください。クロージャは外部の変数を変更できません。行を収集したり、累計を保持したり、途中で停止したりするには、行のストリームを返す`cursor`を使用します。`cursor_as`は`db::FromRow`で各行をマッピングします。

```rust
use laravel::stream::TryStreamExt;

let mut cursor = db::query!("SELECT id, email FROM subscribers ORDER BY id").cursor();
let mut sent = 0;

while let Some(row) = cursor.try_next().await? {
    let email: String = row.try_get("email")?;

    // Send the newsletter...

    sent += 1;
}
```

<a name="metadata-errors-and-escaping"></a>
<!-- ### Handling errors -->
### Handling errors

<!-- Query errors are ordinary `laravel::Error` values, so `?` returns them from a handler as a `500` response. Their message leads with the database's reason, followed by the connection, the driver, and the SQL, such as ``no such table: subscribers (Connection: primary, Driver: SQLite, SQL: INSERT INTO subscribers (email) VALUES (?))``. Bound values stay out of the message, and the error points at the line of your code that built the query. To act on a specific failure, such as a duplicate email address, check the error with `db::is_unique_violation`: -->
クエリエラーは通常の`laravel::Error`値なので、`?`はそれらをハンドラーから`500`レスポンスとして返します。メッセージには、``no such table: subscribers (Connection: primary, Driver: SQLite, SQL: INSERT INTO subscribers (email) VALUES (?))``のように、まずデータベースが示す理由が記載され、その後に接続、ドライバー、SQLが続きます。バインドされた値はメッセージに含まれず、エラーはクエリを構築したコードの行を指します。メールアドレスの重複など、特定の失敗に対処するには、`db::is_unique_violation`でエラーを確認します。

```rust
use laravel::db;
use laravel::prelude::*;

pub async fn subscribe(request: Request) -> laravel::Result<Redirect> {
    let email = request.string("email").or_abort(422)?;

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

<a name="transactions"></a>
<!-- ## Transactions -->
## Transactions

<!-- When you move money between two accounts, both updates must happen, or neither may. A transaction makes related writes succeed or fail together. `db::transaction` runs an async closure in a transaction on the default connection. It commits when the closure returns `Ok`, and rolls back when it returns an error: -->
2つの口座間で送金するときは、両方の更新を実行するか、どちらも実行しないかのいずれかでなければなりません。トランザクションは、関連する書き込みをまとめて成功または失敗させます。`db::transaction`は、デフォルト接続のトランザクション内で非同期クロージャを実行します。クロージャが`Ok`を返すとコミットし、エラーを返すとロールバックします。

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

<!-- The closure may borrow your variables and return a value, which `db::transaction` returns after the commit. To run a transaction on another connection, call `transaction` on that connection: `db::connection("reporting")?.transaction(async |tx| { .. })`. -->
クロージャは変数を借用して値を返すことができ、その値はコミット後に`db::transaction`から返されます。別の接続でトランザクションを実行するには、その接続で`transaction`を呼び出します：`db::connection("reporting")?.transaction(async |tx| { .. })`。

<!-- Inside the closure, every query on the transaction's connection joins the transaction, even one that doesn't go through `tx`. A function you call can run a plain `db::query!`, or a model query, and still see the rows you just wrote, and its writes roll back with yours. The database session, cache, and queue stores, the `unique` and `exists` [validation rules](validation.md#database-records), and listeners you dispatch and await all join the same way. -->
クロージャ内では、トランザクションの接続上のすべてのクエリが、`tx`を経由しないものも含めて、そのトランザクションに参加します。呼び出した関数が通常の`db::query!`やモデルクエリを実行しても、直前に書き込んだ行を参照でき、その関数の書き込みも呼び出し元の書き込みと一緒にロールバックされます。データベースのセッション、キャッシュ、キューの各ストア、`unique`と`exists`の[validation rules](validation.md#database-records)、そしてディスパッチして完了を待機するリスナーも、すべて同じように参加します。

<!-- Calling `db::transaction` inside another transaction's closure creates a savepoint. When the inner closure fails, only its writes roll back, and the outer transaction carries on. A function may wrap its own writes in `db::transaction`, and it works the same whether or not you call it inside your transaction. -->
別のトランザクションのクロージャ内で `db::transaction` を呼び出すと、セーブポイントが作成されます。内側のクロージャが失敗すると、その書き込みだけがロールバックされ、外側のトランザクションは続行されます。関数は自身の書き込みを `db::transaction` で囲むことができ、その関数をトランザクション内で呼び出すかどうかにかかわらず、同じように動作します。

<!-- A few queries behave differently inside a transaction: -->
トランザクション内では、一部のクエリの動作が異なります。

<!--
- A query from a task started with `task::spawn` fails, because the task could outlive the transaction. Await the work inside the transaction instead, or start it after the commit.
- To write something that must survive a rollback, such as an audit entry, run it on `db::default_connection()?.outside_transaction()`.
- On MySQL and SQLite, a query inside an `each` closure fails, because the cursor holds the transaction's connection. Read the rows with `select` first.
- MySQL commits the transaction when it runs a statement that changes a table, such as `CREATE TABLE`, so keep schema changes out of transactions.

<a name="retrying-concurrency-failures"></a>
-->
- `task::spawn` で開始したタスクからのクエリは失敗します。タスクがトランザクションの終了後も存続する可能性があるためです。代わりに、トランザクション内で処理を await するか、コミット後に開始してください。
- 監査エントリなど、ロールバック後も残す必要があるものを書き込むには、`db::default_connection()?.outside_transaction()` で実行してください。
- MySQL と SQLite では、`each` クロージャ内のクエリは失敗します。カーソルがトランザクションの接続を保持しているためです。先に `select` で行を読み取ってください。
- MySQL は、`CREATE TABLE` などのテーブルを変更するステートメントを実行するとトランザクションをコミットするため、スキーマの変更はトランザクションの外で行ってください。

<a name="retrying-concurrency-failures"></a>
<!-- ### Handling deadlocks -->
### Handling deadlocks

<!-- Busy applications sometimes see two transactions deadlock, and the database cancels one of them. `transaction_with_attempts` runs the whole closure again when that happens, up to the number of attempts you give it, counting the first. It also retries when a MySQL or SQLite transaction gives up waiting for a lock: -->
負荷の高いアプリケーションでは、2 つのトランザクションがデッドロックし、データベースがその一方をキャンセルすることがあります。その場合、`transaction_with_attempts` は、初回を含めて指定した試行回数を上限として、クロージャ全体を再実行します。MySQL または SQLite のトランザクションがロックの待機を断念した場合も再試行します。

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
各試行ではクロージャの新しいコピーを実行するため、クロージャは `Clone` である必要があります。変数を借用することはできますが、変更することはできません。制約違反など、その他のエラーでは再試行しません。メールの送信など、2 回実行できない副作用はクロージャに含めず、代わりに [after-commit work](#after-commit-work-from-business-logic) として登録してください。

<a name="after-commit-work-from-business-logic"></a>
<!-- ### After-commit work -->
### After-commit work

<!-- Some work should happen only once the data it describes is committed, such as sending an order confirmation. `db::after_commit` registers that work from anywhere inside a transaction, without passing the transaction around. This function records an order, and logs it once the order is committed: -->
注文確認の送信など、対象のデータがコミットされて初めて実行すべき処理もあります。`db::after_commit` は、トランザクションを引き回すことなく、トランザクション内のどこからでもその処理を登録できます。この関数は注文を記録し、注文がコミットされるとログに記録します。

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

<!-- When no transaction is open, the work runs right away. When the transaction rolls back, Laravel discards the work. Inside a savepoint, the work waits for the outermost transaction to commit. -->
トランザクションが開かれていない場合、処理はすぐに実行されます。トランザクションがロールバックされると、Laravel はその処理を破棄します。セーブポイント内では、処理は最も外側のトランザクションがコミットされるまで待機します。

<!-- The work runs after the connection is released, so it may query the committed data. Its closure must own what it captures, which is why the example uses `async move`. If the work fails, `db::transaction` returns an `AfterCommitError`, but the data stays committed. -->
処理は接続が解放された後に実行されるため、コミット済みのデータに対してクエリを実行できます。そのクロージャはキャプチャするものの所有権を持つ必要があるため、この例では `async move` を使用しています。処理が失敗すると、`db::transaction` は `AfterCommitError` を返しますが、データはコミットされたままです。

<!-- The work lives in memory, so it's lost if the process stops before it runs. For work that must not be lost, [dispatch a job](queues.md) instead. A job dispatched in a transaction waits for the commit, and so do [events](events.md#database-transactions), except for listeners marked `at_dispatch`. -->
この処理はメモリ内に保持されるため、実行前にプロセスが停止すると失われます。失われてはならない処理には、代わりに[dispatch a job](queues.md)。トランザクション内でディスパッチされたジョブはコミットを待ち、[events](events.md#database-transactions)も同様ですが、`at_dispatch`と指定されたリスナーは例外です。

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
コミットしていないトランザクションをドロップすると、ロールバックされます。トランザクションを経由しないクエリと`db::after_commit`は、`transaction.scope(async |tx| { .. })`の内部でのみそのトランザクションに参加します。

<a name="driver-neutral-connections"></a>
<!-- ## Using multiple connections -->
## Using multiple connections

<!-- `db::query!` runs on your default connection. To run a query on another, look the connection up by name with `db::connection` and pass it before the SQL: -->
`db::query!`はデフォルトの接続で実行されます。別の接続でクエリを実行するには、`db::connection`で名前を指定して接続を取得し、SQLの前に渡します。

```rust
use laravel::db;

let reporting = db::connection("reporting")?;
let month = "2026-10";

let totals = db::query!(reporting, "SELECT region, SUM(total) FROM sales WHERE month = {month} GROUP BY region")
    .select()
    .await?;
```

<!-- `db::default_connection()` returns the default connection. A connection is cheap to clone, and looking one up doesn't open it. Laravel doesn't translate SQL between databases, so when you write SQL for more than one, `connection.driver()` tells you which one you're talking to. -->
`db::default_connection()`はデフォルトの接続を返します。接続のクローンは低コストで、接続を取得するだけでは接続は開かれません。Laravelはデータベース間でSQLを変換しないため、複数のデータベース向けにSQLを書く場合は、`connection.driver()`でどのデータベースを使用しているかがわかります。

<a name="scoped-default-connections"></a>
<!-- ### Scoped default connections -->
### Scoped default connections

<!-- Some applications keep each tenant in its own database, so every query in a request must go to that tenant's connection. `db::using_connection` changes the default connection while a future runs, for every query inside it, including the query builder's and your models': -->
アプリケーションによっては、テナントごとに個別のデータベースを使用するため、リクエスト内のすべてのクエリをそのテナントの接続に送る必要があります。`db::using_connection`は、Futureの実行中、その内部のすべてのクエリに対してデフォルトの接続を変更します。これには、クエリビルダーやモデルのクエリも含まれます。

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

<!-- You may also add connections while your application runs, such as when connection details live in another database. A `booted` callback in `src/app.rs` can add them with the database manager: -->
接続情報が別のデータベースに保存されている場合など、アプリケーションの実行中に接続を追加することもできます。`src/app.rs`内の`booted`コールバックでは、データベースマネージャーを使って接続を追加できます。

```rust
use laravel::config::database::ConnectionConfig;
use laravel::db::DatabaseManager;

.booted(async |app| {
    let database = app.resolve::<DatabaseManager>().await?;

    database.add_connection("tenant_42", ConnectionConfig::new("postgres://app@10.0.0.42/tenant_42"));

    Ok::<_, laravel::Error>(())
})
```

<!-- Handlers may take an `Inject<DatabaseManager>` argument instead. Adding a connection doesn't open it. Laravel opens each pool on the first query that needs it, and closes every pool when the server or a console command shuts down. The manager's Rustdoc covers replacing, removing, and closing connections. -->
ハンドラーは代わりに `Inject<DatabaseManager>` 引数を受け取ることもできます。接続を追加しても、その接続は開かれません。Laravel は、各プールを必要とする最初のクエリでそのプールを開き、サーバーまたはコンソールコマンドが終了するとすべてのプールを閉じます。マネージャーの Rustdoc では、接続の置き換え、削除、クローズについて説明しています。

<a name="read-and-write-connections"></a>
<!-- ## Read and write connections -->
## Read and write connections

<!-- As your traffic grows, you may want to send `SELECT` statements to read replicas and every write to your primary database. Give a connection a `read` endpoint, and optionally a `write` endpoint, in `src/config/database.rs`: -->
トラフィックが増えると、`SELECT` 文をリードレプリカに送り、すべての書き込みをプライマリデータベースに送りたくなることがあります。`src/config/database.rs` で、接続に `read` エンドポイントと、必要に応じて `write` エンドポイントを設定します。

```rust
use laravel::config::database::{ConnectionConfig, Endpoint};

let mut postgres = ConnectionConfig::new("postgres://app:password@primary/app");
postgres.read = Some(Endpoint::hosts(["replica-1", "replica-2"]));
postgres.sticky = true;

database.add_connection("postgres", postgres);
```

<!-- `Endpoint::hosts` keeps the URL's credentials, database, and options, and changes only the host. Laravel picks a host at random for each new connection. To connect with other credentials, use `Endpoint::new(url)` instead. -->
`Endpoint::hosts` は URL の認証情報、データベース、オプションを保持し、ホストだけを変更します。Laravel は新しい接続ごとにホストをランダムに選択します。別の認証情報で接続するには、代わりに `Endpoint::new(url)` を使用します。

<!-- Laravel routes each query by the method that runs it. `select`, `select_one`, `scalar`, and cursors read from a replica. Writes, the returning methods, and every query in a transaction use the writer. Raw queries, the query builder, and models all follow these rules. -->
Laravel は、クエリを実行するメソッドに応じて各クエリの送信先を決定します。`select`、`select_one`、`scalar`、およびカーソルはレプリカから読み取ります。書き込み、returning メソッド、およびトランザクション内のすべてのクエリは書き込み先を使用します。生のクエリ、クエリビルダー、モデルはすべてこれらのルールに従います。

<!-- Replicas can lag a moment behind the writer. With `sticky` on, once a request or console command writes to the connection, its later reads use the writer, so it reads its own writes. To read from the writer for a single query, such as one that must see a row another request just wrote, call `use_write_connection`: -->
レプリカは書き込み先よりわずかに遅れることがあります。`sticky` が有効な場合、リクエストまたはコンソールコマンドがその接続に一度書き込むと、それ以降の読み取りには書き込み先が使用されるため、自身の書き込みを読み取れます。別のリクエストが書き込んだばかりの行を参照する必要がある場合など、単一のクエリで書き込み先から読み取るには、`use_write_connection` を呼び出します。

```rust
use laravel::db;

let id = 42_i64;

let order = db::query!("SELECT * FROM orders WHERE id = {id}")
    .use_write_connection()
    .select_one()
    .await?;
```

<!-- To send every read to the writer for the rest of the request, call `use_write_connection_when_reading(true)` on the connection. -->
リクエストの残りの処理ですべての読み取りを書き込み先に送るには、接続で `use_write_connection_when_reading(true)` を呼び出します。

<a name="query-diagnostics"></a>
<!-- ## Listening for queries -->
## Listening for queries

<!-- To see each query your application runs, such as to log slow ones, register a listener with `db::listen`. Do it in a `booted` callback in `src/app.rs`, or in a service provider's `boot` method: -->
遅いクエリをログに記録する場合など、アプリケーションが実行する各クエリを確認するには、`db::listen` でリスナーを登録します。`src/app.rs` の `booted` コールバック内、またはサービスプロバイダーの `boot` メソッド内で登録してください。

```rust
use laravel::db;
use laravel::time::ToSpan;

.booted(async |_| {
    db::listen(|query| {
        if query.elapsed > 500.milliseconds() {
            tracing::warn!(sql = %query.sql, elapsed = %query.elapsed, location = %query.location, "Slow query");
        }
    });
})
```

<!-- The listener sees every successful query on every connection, with its SQL, its connection's name, how long it ran, and where your code built it. It sees each binding's type, but not its value, so passwords and tokens stay out of your logs. To show a binding's value, bind it with `bind_visible`. -->
リスナーは、すべての接続で成功したすべてのクエリについて、SQL、接続名、実行時間、コード内でそのクエリを構築した場所を確認できます。各バインド値の型は確認できますが、値そのものは確認できないため、パスワードやトークンがログに含まれることはありません。バインド値を表示するには、`bind_visible` を使ってバインドします。

<a name="native-sqlx-access"></a>
<!-- ## Native SQLx access -->
## Native SQLx access

<!-- When you need something Laravel doesn't wrap, such as a type only one database has, use SQLx directly. Laravel re-exports it as `laravel::db::sqlx`. `db::default_connection_for` and `db::connection_for` return a connection for one driver, whose queries bind values with `bind` and return SQLx's own rows: -->
特定のデータベースにしかない型など、Laravelがラップしていないものが必要な場合は、SQLxを直接使用してください。LaravelはSQLxを`laravel::db::sqlx`として再エクスポートしています。`db::default_connection_for`と`db::connection_for`は、単一のドライバー用の接続を返します。その接続のクエリは、`bind`で値をバインドし、SQLx独自の行を返します。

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
PostgreSQLではプレースホルダーに`$1`、`$2`のように番号を付けますが、MySQLとSQLiteでは`?`を使用します。SQLx独自のクエリ関数を使用するには、`acquire`でプールからネイティブ接続を取得してください。接続はドロップするとプールに戻るため、使い終わったらすぐにドロップしてください。

```rust
let mut native = connection.acquire().await?;

let count: i64 = db::sqlx::query_scalar("SELECT count(*) FROM users")
    .fetch_one(&mut *native)
    .await?;
```

<!-- In a transaction that you begin on such a connection, run SQLx queries on `tx.native()` instead, so they join the transaction. -->
このような接続で開始したトランザクション内では、SQLxのクエリがそのトランザクションに参加するように、代わりに`tx.native()`上で実行してください。

<!-- Queries you run on a native connection skip Laravel's query listeners and sticky reads. After writing through one on a sticky connection, call `connection.set_record_modification_state(true)`. -->
ネイティブ接続で実行するクエリは、Laravelのクエリリスナーとスティッキー読み取りをスキップします。スティッキー接続でネイティブ接続を介して書き込みを行った後は、`connection.set_record_modification_state(true)`を呼び出してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that touch the database need tables to query and a clean slate each time. Call [`refresh_database`](testing.md#refreshing-the-database) in `src/testing.rs`, as the skeleton does, so each test starts from your migrations and its rows disappear when it ends. To check what a request wrote, use `assert_database_has` and the other [database assertions](testing.md#database-assertions). -->
データベースにアクセスするテストには、クエリ対象のテーブルと、毎回初期化された状態が必要です。スケルトンと同様に、`src/testing.rs`内で[`refresh_database`](testing.md#refreshing-the-database)を呼び出してください。これにより、各テストはマイグレーションに基づく状態から始まり、終了時にはその行が削除されます。リクエストが書き込んだ内容を確認するには、`assert_database_has`とその他の[database assertions](testing.md#database-assertions)を使用してください。
