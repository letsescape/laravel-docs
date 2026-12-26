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
## Introduction

Almost every modern web application interacts with a database. Laravel provides first-party support for PostgreSQL, MySQL, MariaDB, and SQLite, whether you are working with raw SQL via `db::query!`, the fluent [query builder](queries.md), or [models](models.md).

Most of your application's queries will go through models and the query builder. This guide walks through configuring your database connections, working with transactions and read replicas, and writing raw SQL when a query is clearest in SQL itself. To create and modify tables, see [migrations](migrations.md).

<a name="configuration"></a>
## Configuration

Database settings live in `src/config/database.rs`. New applications define a single `postgres` connection by default. Configure the default connection name with `DB_CONNECTION` and its connection string with `DATABASE_URL`:

```ini
DB_CONNECTION=postgres
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

Laravel selects the driver from the URL scheme: `postgres://`, `mysql://`, `mariadb://`, or `sqlite:`. Although MySQL and MariaDB share a wire protocol, their SQL syntax differs in places, so use `mariadb://` for MariaDB servers so the query builder generates MariaDB-compatible SQL.

<a name="drivers"></a>
### Drivers

Each database driver is enabled via a Cargo feature on `laravel-rust` so your application only compiles the drivers it uses. New applications enable `database-postgres` in `Cargo.toml`. To switch drivers or add another database engine, update the feature list in `Cargo.toml`:

```toml
[dependencies]
laravel-rust = { version = "0.1", features = ["database-postgres", "database-sqlite"] }
```

| Feature | Databases |
| --- | --- |
| `database-postgres` | PostgreSQL |
| `database-mysql` | MySQL and MariaDB |
| `database-sqlite` | SQLite |

Without a driver feature, the `laravel::db` module doesn't exist, and the database session, cache, and queue drivers can't run.

<a name="sqlite"></a>
### SQLite

SQLite keeps the entire database in a single file with no separate server to run, making it convenient for local development and small applications. To use it instead of PostgreSQL, replace `database-postgres` with `database-sqlite` in `Cargo.toml`, then configure your `.env` file:

```ini
DB_CONNECTION=sqlite
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc
```

The path is relative to your application's root directory. `mode=rwc` creates the file on first use, provided the parent directory already exists.

You may also set SQLite's [`journal_mode`](https://www.sqlite.org/pragma.html#pragma_journal_mode), [`synchronous`](https://www.sqlite.org/pragma.html#pragma_synchronous), and `busy_timeout` (in milliseconds) in the URL. Options you leave out keep their defaults. For example, the `wal` journal mode lets reads continue while another connection writes:

```ini
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc&journal_mode=wal&synchronous=normal
```

To open the file through a particular [SQLite VFS](https://www.sqlite.org/vfs.html), name it with `vfs`. The VFS may be one that SQLite includes, such as `unix-dotfile`, or one your application registers before it connects:

```ini
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc&vfs=unix-dotfile
```

<a name="defining-more-connections"></a>
### Defining more connections

When your application talks to more than one database, such as a separate reporting database, register additional named connections in `src/config/database.rs`. Start from `Database::from_env(env)` so your default connection continues to read `DB_CONNECTION`, `DATABASE_URL`, `DB_MAX_CONNECTIONS`, `DB_TIME_PRECISION`, and the [read and write](#read-and-write-connections) variables from the environment:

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

By default, each connection maintains a pool of up to 10 open connections. Under heavy concurrency, you can raise the default connection's pool size with `DB_MAX_CONNECTIONS`, keeping the combined total across all application instances below your database server's connection limit:

```ini
DB_MAX_CONNECTIONS=20
```

For additional connections, chain `max_connections` on `ConnectionConfig`, as shown on `reporting` above. Queries wait up to 30 seconds to acquire a connection from the pool before returning an error. To adjust pool timeouts, call `acquire_timeout`, `idle_timeout`, or `max_lifetime` on `ConnectionConfig` (for example, `.acquire_timeout(5.seconds())`).

Laravel opens connection pools lazily on the first query, so an unreachable database does not prevent your application from booting unless your own boot hooks query it.

To run a query on a named connection, see [Using multiple connections](#driver-neutral-connections).

<a name="time-precision"></a>
### Time precision

By default, each database connection stores timestamps, date-times, and times with microsecond precision (6 fractional digits of seconds), matching the maximum precision supported by PostgreSQL and MySQL. Before sending a time value to the database, Laravel truncates it to the connection's precision rather than letting the database round it, and the [schema builder's](schema.md#column-types) time columns use the same precision by default. That way, a row written at `laravel::now()` is never rounded forward into the future, so a query for records up to `laravel::now()` always finds it.

To store whole seconds instead, or any other precision from `0` to `6`, set `DB_TIME_PRECISION` in your `.env` file:

```ini
DB_TIME_PRECISION=0
```

For additional connections, chain `time_precision` on `ConnectionConfig` in `src/config/database.rs`:

```rust
database.add_connection(
    "legacy",
    ConnectionConfig::new("mysql://app@10.0.0.5/legacy").time_precision(0),
);
```

When customizing a column with `.precision(n)` in a migration, give it at least the connection's precision. A column with less precision than its connection causes the database to round incoming values instead of truncating them, while a column with higher precision still only receives values truncated to the connection's precision.

> [!NOTE]
> If you change `DB_TIME_PRECISION` in an application that has already run migrations, write a new migration to update your existing time columns with `.precision(n).change()`.

<a name="typed-options-and-session-policy"></a>
### Connection options and session initialization

Configure TLS, timeouts, or driver-specific settings through URL query parameters (such as `sslmode=require` on PostgreSQL, `ssl-mode=REQUIRED` on MySQL, or `journal_mode=wal` and `busy_timeout=5000` on SQLite). When you need to run SQL statements each time the pool opens a new physical connection, call `initialize` in `src/config/database.rs`:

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

When replacing the default connection in code, set fields such as `max_connections` or `time_precision` on the `ConnectionConfig` if you need values other than the defaults.

PostgreSQL keeps its default `plan_cache_mode` (`auto`), which uses custom plans for the first five runs of a prepared statement and switches to a generic plan when PostgreSQL estimates it is as cheap. That default is right for most applications. If a query on a heavily skewed column, a partial index, or a `LIKE` prefix degrades after repeated executions, you may force custom plans per connection with `initialize("SET plan_cache_mode = 'force_custom_plan'")`. When connecting through a transaction-mode pooler such as PgBouncer, add `statement_cache_capacity=0` to the connection URL (or call `.statement_cache_capacity(0)` on `PostgresOptions`) so Laravel uses unnamed statements.

<a name="short-lived-passwords"></a>
### Short-lived passwords

Some databases log in with a password that expires, such as an [IAM authentication token](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html) for Amazon RDS or Aurora, which is valid for 15 minutes, or a password that a secrets manager rotates. Instead of putting the password in `DATABASE_URL`, give the connection a `password_provider`. The pool calls it each time it opens a physical connection, with the host, port, and user that connection logs in to, and logs in with the password it returns:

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

The provider only runs when a connection opens, so a connection that has logged in keeps working after its password expires. The connection's `max_lifetime`, 30 minutes by default, still replaces connections as usual, and each replacement asks for a new password. The provider runs within the connection's `acquire_timeout`, and when it returns an error, acquiring the connection fails with that error. Each reader and writer host gets its own request, so a token that's signed for one host isn't used for another. Schema dumps and loads pass the provider's password to `pg_dump`, `psql`, `mysqldump`, and `mysql` as well. SQLite connections don't have a password and refuse a provider.

For RDS and Aurora IAM authentication, sign tokens inside the provider (for example with `aws-sdk-rds`), leave the password out of `DATABASE_URL`, and require TLS:

```ini
DATABASE_URL=postgres://app@my-db.abc123.us-east-1.rds.amazonaws.com/app?sslmode=verify-full&sslrootcert=/etc/ssl/rds-global-bundle.pem
```

For MySQL or Aurora MySQL IAM authentication, add `enable_cleartext_plugin=true` to the connection URL alongside a TLS mode that encrypts the connection (`ssl-mode=require`, `verify-ca`, or `verify-full`), or call `.enable_cleartext_plugin(true)` on `MySqlOptions`:

```ini
DATABASE_URL=mysql://app@my-db.abc123.us-east-1.rds.amazonaws.com/app?ssl-mode=verify-full&ssl-ca=/etc/ssl/rds-global-bundle.pem&enable_cleartext_plugin=true
```

<a name="raw-queries"></a>
## Running queries

Once your connection is configured, you may run queries with the `db::query!` macro. Write your SQL as usual, and wrap any Rust variable in braces. The macro binds each one as a query parameter, so a variable can never inject SQL. This handler finds a user by the ID in the URL, and responds with a `404` when there's no such user:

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

The macro runs the query on your default connection. It doesn't check the SQL against your schema when you compile, so a misspelled column is an error when the query runs, not a compile error.

<a name="running-a-select-query"></a>
### Running a select query

`select` returns every matching row, and `select_one` returns the first, if there is one. Read a row's columns with `try_get`, by name or by zero-based position:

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

Most of the time you'll want rows as structs instead, as [Mapping rows to structs](#mapping-rows-to-structs) shows. When a query returns a single value (like a count), `scalar` returns it directly. It returns `None` when there's no row:

```rust
let count = db::query!("SELECT COUNT(*) FROM users").scalar::<i64>().await?.unwrap_or(0);
```

When calling a stored procedure that returns multiple result sets, use `select_result_sets` to collect each set in order and read its `rows`:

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
### Running insert, update, and delete statements

Use the `insert`, `update`, and `delete` methods to execute write statements against the database. Both `update` and `delete` return the number of rows affected by the query:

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

To get the new row's ID back, see [Returning inserted IDs and rows](#typed-and-bulk-returning-writes). For statements that return nothing (like `DROP TABLE`), use `statement`:

```rust
db::query!("DROP TABLE users").statement().await?;
```

To run multiple statements separated by semicolons, use `unprepared`. Because it sends the SQL directly as written without preparing it, it cannot bind values and returns an error if the query contains any captured variables:

```rust
db::query!(
    "CREATE TABLE audit_logs (id INTEGER PRIMARY KEY, message TEXT);
     CREATE INDEX audit_logs_message_index ON audit_logs (message);"
)
.unprepared()
.await?;
```

<a name="captured-bindings"></a>
### Binding values

A capture may name a variable or a field (`{email}`, `{user.id}`, or `{form.address.city}`). The macro borrows each one, so you can keep using your variables afterward. It accepts only names and fields, so compute anything else (like a method call) into a variable first.

To match against a list, spread a `Vec`, array, or slice with `{...name}`. It binds one parameter per item:

```rust
use laravel::db;

let roles = vec!["admin", "editor"];

let users = db::query!("SELECT * FROM users WHERE role IN ({...roles})")
    .select()
    .await?;
```

An empty list returns an error without running the query, so check for one first when the list comes from input. Place captures outside SQL quotes and comments, and write a literal brace as `{{` or `}}`.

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

<a name="bulk-row-expansion"></a>
#### Inserting many rows

To insert a collection in one statement, expand it with `{...users(name, email)}`. The expansion writes one parenthesized row per item, binding the fields you list:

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

Put the expansion directly after `VALUES`, without parentheses around it. Each field is a parameter, and PostgreSQL and MySQL allow 65,535 parameters in one query, while SQLite allows 32,766. Insert a larger collection in chunks.

<a name="mapping-rows-to-structs"></a>
### Mapping rows to structs

To map rows into your own structs, derive `db::FromRow` and call `select_as` or `select_one_as`. Fields map to columns by name, and `#[db(rename = "...")]` maps a field to a column with another name:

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

Mapping ignores extra columns. A missing column, or a NULL in a field that isn't an `Option`, returns an error. To read one column from every row, map each row to the column's type:

```rust
let ids = db::query!("SELECT id FROM users WHERE active").select_as::<i64>().await?;
```

`#[db(json)]` decodes a JSON column into any field that implements `Deserialize`. On an `Option` field, both SQL NULL and JSON `null` read as `None`:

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

To map a column into a single-field wrapper struct, derive `Newtype`, which the [prelude](prelude.md) imports. The struct then binds and decodes as the value it wraps, so it works as a `FromRow` field and as a [model](models.md) column:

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

For custom conversions, such as parsing an IANA timezone name from a text column into a `TimeZone`, implement `db::Decode`. `index` is the column's zero-based position in the row, which you can pass to `row.try_get` to read the underlying database value:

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
### Returning inserted IDs and rows

To retrieve the ID of a newly inserted row, call `insert_returning_id`. Include a `RETURNING id` clause on PostgreSQL and SQLite; on MySQL and MariaDB, omit the clause and Laravel automatically reads the auto-increment ID:

```rust
use laravel::db;

let name = "Taylor";

let id: Option<i64> = db::query!("INSERT INTO users (name) VALUES ({name}) RETURNING id")
    .insert_returning_id()
    .await?;
```

To get whole rows back from a write, write a `RETURNING` clause and use one of the returning methods. The `_as` methods map the rows with `db::FromRow`:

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

| Statement | First row, as `Option<T>` | Every row, as `Vec<T>` |
| --- | --- | --- |
| `INSERT` | `insert_returning_as` | `insert_returning_all_as` |
| `UPDATE` | `update_returning_as` | `update_returning_all_as` |
| `DELETE` | `delete_returning_as` | `delete_returning_all_as` |

Each method also has a raw variant without the `_as` suffix (`insert_returning` or `update_returning_all`), which returns `Row` values you can read with `try_get`:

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

PostgreSQL and SQLite support `RETURNING` on `INSERT`, `UPDATE`, and `DELETE`, MariaDB supports it on `INSERT` and `DELETE`, and MySQL does not support `RETURNING`.

<a name="json-collections-and-identifiers"></a>
### JSON columns

To store a custom Rust type as JSON, derive `db::Json` alongside Serde's traits. Bind it in queries as a standard parameter and read it back with `try_get` or as a `FromRow` field:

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

A `Vec` or other collection captured as `{roles}` binds as a single JSON value, while `{...roles}` spreads it into one parameter per item. PostgreSQL and MySQL store JSON in native JSON columns, and SQLite stores it as text.

<a name="uuids-and-ulids"></a>
### UUIDs and ULIDs

For UUIDs and ULIDs, use `laravel::str::Uuid` and `laravel::str::Ulid`. A `Uuid` binds as a native UUID on PostgreSQL and as text on other databases, and a `Ulid` always binds as text:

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
### Enums

To store an enum without fields as text, derive `Enum`, which the [prelude](prelude.md) imports. It uses the same names as Serde, so `#[serde(rename_all)]` and `#[serde(rename)]` decide what's stored:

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

This stores `pending_review`. Reading a string that matches no variant returns an error. For enums whose variants hold data, derive `db::Json` instead and store them in a JSON column (`table.json("payment_method")` or `table.jsonb("payment_method")`):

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
### IP addresses

Use `std::net::IpAddr` (or `Ipv4Addr` and `Ipv6Addr`) to read and write `ip_address` columns, whether your database stores them as PostgreSQL's native `inet` type or as text:

```rust
use std::net::IpAddr;

use laravel::db;

let ip_address: IpAddr = "203.0.113.7".parse()?;

db::query!("INSERT INTO logins (ip_address) VALUES ({ip_address})")
    .insert()
    .await?;
```

<a name="dates-and-timestamps"></a>
### Dates and timestamps

Dates and times use the types in [`laravel::time`](time.md):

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

| Rust type | What it holds | PostgreSQL | MySQL | SQLite |
| --- | --- | --- | --- | --- |
| `time::civil::Date` | A calendar date | `DATE` | `DATE` | Text |
| `time::civil::Time` | A time of day | `TIME` | `TIME` | Text |
| `time::civil::DateTime` | A date and time, without a timezone | `TIMESTAMP` | `DATETIME` | Text |
| `time::Timestamp` | An instant | `TIMESTAMPTZ` or `TIMESTAMP` | `TIMESTAMP` or `DATETIME` | Text |

Laravel stores times in UTC, so a `Timestamp` field reads the schema builder's `timestamps()` columns on every database, even though some of those columns have no timezone.

<a name="decimals"></a>
### Decimals

For exact decimals such as prices or account balances, use `laravel::numeric::Decimal` rather than floating-point numbers:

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

`Decimal` supports standard arithmetic (`+`, `-`, `*`, `/`), comparisons, and rounding helpers like `.round(2)` and `.with_scale(2)`. Borrow operands like `&subtotal + &tax` when you want to reuse them afterward.

`Decimal` maps to `NUMERIC` on PostgreSQL, `DECIMAL` on MySQL, and `NUMERIC` or text on SQLite. Parse decimals from strings rather than floats so they preserve every digit. Because SQLite has no native exact decimal type and stores fractional `NUMERIC` values as floating-point numbers (roughly 15 digits of precision), store higher-precision decimals in a text column on SQLite.

<a name="custom-database-types"></a>
### Custom database types

Your database may have column types that Laravel doesn't provide a Rust type for, especially if you use PostgreSQL extensions. For example, PostgreSQL's `ltree` extension stores a category's place in a tree as a path, such as `books.science`, and can find everything below `books` with a single condition. You may use a column like this in your queries and models by defining a Rust type for it.

First, create the column in a migration. The `raw_column` method accepts the column's type as SQL:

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

Next, define the Rust type and implement `db::Decode` to read it. The `row.raw` method returns the column's `bytes`, along with the `type_name` of the column so that you can reject a column of another type. PostgreSQL sends each type in its own binary format. An `ltree` arrives as a version number, which is always `1`, followed by the path's text:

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

Finally, convert the type into a `db::Value` so that you can save it and use it in conditions. PostgreSQL converts text to the column's type for you, so return the value as you would write it in SQL:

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

You may now use `CategoryPath` as a field on a [model](models.md) or a `db::FromRow` struct:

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

If the column is nullable, implement `db::Nullable` as well so that you can save an `Option<CategoryPath>`:

```rust
use laravel::db::Nullable;

impl Nullable for CategoryPath {
    fn null() -> Value<'static> {
        Value::Text(None)
    }
}
```

<a name="scalars-streaming-and-multiple-results"></a>
### Streaming results

`select` loads every matching row into memory at once, which can exhaust memory when processing large tables like a full subscriber list. To process rows one at a time, call `each` with an async closure; iteration stops immediately on the first error:

```rust
use laravel::db;

db::query!("SELECT email FROM subscribers").each(async |row| {
    let email: String = row.try_get("email")?;

    // Send the newsletter...

    Ok(())
}).await?;
```

`each` keeps a connection from the pool until it finishes, so keep slow work out of the closure. The closure can't change variables outside it. To collect rows, keep a running total, or stop early, use `cursor`, which returns a stream of rows:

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

To map each streamed row directly into a struct deriving `db::FromRow`, use `cursor_as`:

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
### Handling errors

Query failures return standard `laravel::Error` values, so propagating them with `?` from a handler produces a `500` response. Each error message includes the database error, connection name, driver, and SQL query (for example, `no such table: subscribers (Connection: primary, Driver: SQLite, SQL: INSERT INTO subscribers (email) VALUES (?))`). Bound values are omitted from the message, and the error tracks the call site that built the query. To handle specific constraint failures, like a duplicate email address, inspect the error with `db::is_unique_violation`:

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

Laravel provides helpers to classify common database errors across PostgreSQL, MySQL, MariaDB, and SQLite:

| Helper | Matches |
| --- | --- |
| `db::is_unique_violation(&error)` | Unique or primary key constraint violation |
| `db::is_foreign_key_violation(&error)` | Foreign key constraint violation |
| `db::is_check_violation(&error)` | `CHECK` constraint violation |
| `db::is_lost_connection(&error)` | Dropped connection, server restart, or failed-over read-only primary |

If Laravel loses the connection while running a query, it reconnects and tries the query once more. This applies to both reads and writes, except for cursors and queries inside a transaction.

If the database commits a write before the connection drops, the retry can apply it twice. For example, to prevent duplicate orders, give each order a unique reference and enforce it with a unique index.

<a name="transactions"></a>
## Transactions

When transferring funds between two accounts, both updates must succeed or fail together. Use `db::transaction` to run an async closure inside a database transaction on the default connection; Laravel commits automatically when the closure returns `Ok` and rolls back on error:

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

The closure may borrow your variables and return a value, which `db::transaction` returns after the commit:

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

To run a transaction on another connection, call `transaction` on that connection: `db::connection("reporting")?.transaction(async |tx| { .. })`.

Inside the closure, every query on the transaction's connection joins the transaction, even queries that don't go through `tx`. A helper function can run a plain `db::query!` or a model query and still see uncommitted rows, and its writes roll back with yours. The database session, cache, and queue stores, the `unique` and `exists` [validation rules](validation.md#database-records), and awaited listeners all participate in the active transaction.

Calling `db::transaction` inside another transaction's closure creates a savepoint. When the inner closure fails, only its writes roll back, and the outer transaction carries on. A function may wrap its own writes in `db::transaction`, and it works the same whether or not you call it inside your transaction.

To check whether a transaction is open on the default connection, call `db::in_transaction()`. To check another connection, call `in_transaction()` on that connection.

A few queries behave differently inside a transaction:

- A query from a task started with `task::spawn` fails, because the task could outlive the transaction. Await the work inside the transaction instead, or start it after the commit.
- To keep an audit entry even if the transaction rolls back, write it using `db::default_connection()?.outside_transaction()`. On SQLite, write the entry before or after the transaction instead. Laravel takes the write lock as soon as the transaction begins on a writable SQLite connection.
- On MySQL and SQLite, a query inside an `each` closure fails, because the cursor holds the transaction's connection. Read the rows with `select` first.
- MySQL commits the transaction when it runs a statement that changes a table (`CREATE TABLE`, for example), so keep schema changes out of transactions.

<a name="retrying-concurrency-failures"></a>
### Handling deadlocks

Under high concurrency, two transactions can deadlock and cause the database to abort one of them. `transaction_with_attempts` retries the closure automatically when a deadlock or MySQL/SQLite lock wait timeout occurs, up to the total number of attempts specified:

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

Each attempt runs a fresh copy of the closure, so the closure must be `Clone`. It may borrow your variables, but not change them. Other errors (like a constraint violation) don't retry. Keep side effects that can't run twice, including sending an email, out of the closure, and register them as [after-commit work](#after-commit-work-from-business-logic) instead.

<a name="after-commit-work-from-business-logic"></a>
### After-commit work

Some work should happen only once the data it describes is committed, such as sending an order confirmation. `db::after_commit` registers that work from anywhere inside a transaction, without passing the transaction around. This function records an order, and logs it once the order is committed:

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

When no transaction is active, the callback runs immediately. If the transaction rolls back, Laravel discards it. Inside a nested savepoint, the callback waits until the outermost transaction commits.

The callback runs after the connection is released, so it may query the committed data. Its closure must own what it captures, which is why the example uses `async move`. If the callback fails, `db::transaction` returns an `AfterCommitError`, while the committed data remains saved.

After-commit callbacks are held in memory, so they are lost if the process stops before they run. For durable follow-up work, [dispatch a queued job](queues.md) instead. Jobs dispatched inside a transaction automatically wait for the commit, and so do [events](events.md#database-transactions), except for listeners marked `at_dispatch`.

<a name="observing-a-transaction"></a>
### Observing a transaction

Sometimes you need to know whether a transaction committed or rolled back, such as recording metrics or writing an audit log. Call `db::observe_transaction()` inside a transaction to get a `TransactionObserver` you can await in a [background task](tasks.md#managed-background-work):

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

`db::observe_transaction()` returns `None` outside a transaction. If you're [managing the transaction yourself](#managing-a-transaction-yourself), call `transaction.observe()` directly.

`observer.wait().await` resolves once the transaction finishes and its connection returns to the pool. It yields `Committed` when the outermost transaction commits, `RolledBack` when it rolls back or is dropped, and `Unknown` if the connection drops before the database replies. Don't call `observer.wait().await` inside the transaction you're observing, since the transaction can't finish until its closure returns.

To check whether a transaction has finished without waiting, call `observer.outcome()`:

```rust
if let Some(outcome) = observer.outcome() {
    // The transaction has already finished...
}
```

<a name="managing-a-transaction-yourself"></a>
### Managing a transaction yourself

`db::transaction` commits and rolls back for you, and it's the right choice for most code. When you need to decide yourself when to commit or roll back, call `db::begin`, or `begin` on a connection. Calling `begin` on a transaction creates a savepoint:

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

Dropping a transaction you haven't committed rolls it back. Queries that don't go through the transaction, and `db::after_commit`, join it only inside `transaction.scope(async |tx| { .. })`.

<a name="driver-neutral-connections"></a>
## Using multiple connections

`db::query!` runs on your default connection. To run a query on another, look the connection up by name with `db::connection` and pass it before the SQL:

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

`db::default_connection()` returns the default connection. Connection handles are cheap to clone and do not open a pool until the first query runs. Because Laravel does not translate raw SQL across database engines, you can match on `connection.driver()` when writing database-specific SQL:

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
### Scoped default connections

Some applications keep each tenant in its own database, so every query in a request must go to that tenant's connection. `db::using_connection` changes the default connection while a future runs, for every query inside it, including the query builder's and your models':

```rust
use laravel::db;

db::using_connection("tenant_42", async {
    let count = db::query!("SELECT COUNT(*) FROM projects").scalar::<i64>().await?;

    // ...

    Ok::<_, laravel::Error>(())
})
.await?;
```

The default goes back to the previous one when the future finishes. Tasks you start with `task::spawn` inherit the override, but raw Tokio tasks don't.

<a name="laziness-and-dynamic-connections"></a>
### Adding connections at runtime

You can register and remove named connections at runtime by injecting `DatabaseManager`. Calling `add_connection` registers a connection lazily without opening its pool until the first query runs, and `remove_connection` unregisters it and closes its pool once active queries finish:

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

Registered connections remain in `DatabaseManager` until removed, so keep the number of named connections bounded. For one-off or temporary connections, such as importing from a customer-supplied database, call `database.connect` instead to create an unregistered connection whose pool closes automatically when the handle drops:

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
## Read and write connections

As your traffic grows, you may want to send `SELECT` statements to read replicas and every write to your primary database. List your replicas' hosts in `DB_READ_HOSTS`, separated by commas:

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,replica-2.internal:5433
```

Each replica connects with `DATABASE_URL`'s credentials, database, and options, and changes only the host, and the port when you give one. Laravel picks a replica at random for each new connection.

Sometimes a replica needs its own credentials (for example, a read-only user) or a different database name. For that replica, list its full URL instead of its host, and Laravel uses the URL as written. You may mix both forms in one list:

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,postgres://reader:secret@replica-2.internal/app
```

If your provider gives the primary its own URL (like a writer endpoint that fails over to a new primary), set it in `DB_WRITE_URL`. Writes and transactions then use `DB_WRITE_URL`, while host-only replicas still take their credentials, database, and options from `DATABASE_URL`:

```ini
DATABASE_URL=postgres://app:secret@db.internal/app
DB_WRITE_URL=postgres://app:secret@writer.db.internal/app
DB_READ_HOSTS=reader-1.db.internal,reader-2.db.internal
```

Every URL on a connection must use the same database driver, so you can't pair a PostgreSQL writer with MySQL replicas. Tests that refresh the database still create their databases from `DATABASE_URL`.

These variables configure the default connection. To give another connection replicas, or to configure them in code, give the connection a `read` endpoint, and optionally a `write` endpoint, in `src/config/database.rs`:

```rust
use laravel::config::database::{ConnectionConfig, Endpoint};

database.add_connection(
    "reporting",
    ConnectionConfig::new("postgres://app:password@reporting/app")
        .read(Endpoint::hosts(["reporting-replica-1", "reporting-replica-2"])),
);
```

`Endpoint::hosts` keeps the connection's credentials, database, and options, and changes only the host. To connect with other credentials, use `Endpoint::new(url)` instead. To read a list in the same format as `DB_READ_HOSTS` from a variable of your own, use `env.get::<Endpoint>("REPORTING_READ_HOSTS")`.

When you configure the default connection in code and call `apply_env`, each of these variables that's set replaces the setting it names, and the connection keeps the settings whose variables aren't set.

Laravel routes each query by the method that runs it. `select`, `select_one`, `scalar`, and cursors read from a replica. Writes, the returning methods, and every query in a transaction use the writer: `DB_WRITE_URL` when it's set, and `DATABASE_URL` otherwise. Raw queries, the query builder, and models all follow these rules.

Replicas can lag briefly behind the writer. So once a request, queued job, or console command writes to the connection, subsequent reads use the writer for the remainder of that request, job, or command, and it always reads its own writes. If you'd rather keep those reads on the replicas, set `DB_STICKY` to `false`, or call `.sticky(false)` on a connection you configure in code. To force a single query onto the writer (for example, reading a row written by another request), call `use_write_connection`:

```rust
use laravel::db;

let id = 42_i64;

let order = db::query!("SELECT * FROM orders WHERE id = {id}")
    .use_write_connection()
    .select_one()
    .await?;
```

To send every read to the writer for the rest of the request, call `use_write_connection_when_reading(true)` on the connection.

<a name="preventing-stale-database-reads"></a>
### Preventing stale reads across requests

If a user updates a post and then reloads the page, a read replica may still show the old title. The `sticky` option ends when the update request ends. To send the user's next requests to the writer while replicas catch up, append `PreventStaleDatabaseReads` to the `web` middleware group in `src/app.rs`:

```rust
use laravel::http::middleware::PreventStaleDatabaseReads;

.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(PreventStaleDatabaseReads::default());
    });
})
```

For two seconds after a write to the default connection, the middleware sends reads on that connection to the writer for requests in the same session. If your replicas need more time, pass a duration instead:

```rust
use laravel::time::ToSpan;

web.append(PreventStaleDatabaseReads::new(5.seconds()));
```

The middleware must run after `StartSession`. When you use the database session driver, Laravel loads the session from the writer even before the middleware runs. Reads from other sessions and on other connections keep their usual routing.

<a name="query-diagnostics"></a>
## Listening for queries

To see each query your application runs (for example, to log slow ones), register a listener with `db::listen`. Do it in a `booted` callback in `src/app.rs`, or in a service provider's `boot` method:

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

The listener receives a `QueryInfo` for every successful query across all connections, including the begins, commits, rollbacks, and savepoints of [transactions](#transactions), exposing `connection`, `sql`, `elapsed`, `location`, and `bindings`. Each entry in `query.bindings` provides the parameter's Rust `type_name` while leaving `value` as `None` by default so passwords and tokens stay out of your logs.

<a name="testing"></a>
## Testing

Tests that touch the database need tables to query and a clean slate each time. New applications call [`refresh_database`](testing.md#refreshing-the-database) in `src/testing.rs` so each test starts from your migrations and rolls back when it ends. For a complete overview of database assertions, seeding, and refreshing the database in tests, see [testing the database](testing.md#testing-the-database).
