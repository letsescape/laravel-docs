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
거의 모든 최신 웹 애플리케이션은 데이터베이스와 상호작용합니다. Laravel은 `db::query!`를 통한 원시 SQL, 플루언트 [query builder](queries.md) 또는 [models](models.md) 중 무엇을 사용하든 PostgreSQL, MySQL, MariaDB, SQLite를 공식 지원합니다.

<!-- Most of your application's queries will go through models and the query builder. This guide walks through configuring your database connections, working with transactions and read replicas, and writing raw SQL when a query is clearest in SQL itself. To create and modify tables, see [migrations](migrations.md). -->
애플리케이션의 쿼리는 대부분 모델과 쿼리 빌더를 통해 실행됩니다. 이 가이드에서는 데이터베이스 연결을 설정하고, 트랜잭션과 읽기 복제본을 사용하며, SQL로 직접 표현하는 것이 가장 명확한 쿼리에 원시 SQL을 작성하는 방법을 설명합니다. 테이블을 생성하고 수정하려면 [migrations](migrations.md)를 참조하세요.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Database settings live in `src/config/database.rs`. New applications define a single `postgres` connection by default. Configure the default connection name with `DB_CONNECTION` and its connection string with `DATABASE_URL`: -->
데이터베이스 설정은 `src/config/database.rs`에 있습니다. 새 애플리케이션은 기본적으로 `postgres` 연결 하나를 정의합니다. `DB_CONNECTION`으로 기본 연결 이름을, `DATABASE_URL`로 연결 문자열을 설정하세요.

```ini
DB_CONNECTION=postgres
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- Laravel selects the driver from the URL scheme: `postgres://`, `mysql://`, `mariadb://`, or `sqlite:`. Although MySQL and MariaDB share a wire protocol, their SQL syntax differs in places, so use `mariadb://` for MariaDB servers so the query builder generates MariaDB-compatible SQL. -->
Laravel은 URL 스킴 `postgres://`, `mysql://`, `mariadb://`, `sqlite:`로 드라이버를 선택합니다. MySQL과 MariaDB는 통신 프로토콜을 공유하지만 일부 SQL 문법은 다르므로 MariaDB 서버에는 `mariadb://`를 사용하여 호환 SQL을 생성하게 하세요.

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Each database driver is enabled via a Cargo feature on `laravel-rust` so your application only compiles the drivers it uses. New applications enable `database-postgres` in `Cargo.toml`. To switch drivers or add another database engine, update the feature list in `Cargo.toml`: -->
각 드라이버는 `laravel-rust`의 Cargo 기능으로 활성화되므로 사용하는 드라이버만 컴파일합니다. 새 애플리케이션은 `Cargo.toml`에서 `database-postgres`를 활성화합니다. 드라이버를 바꾸거나 다른 엔진을 추가하려면 `Cargo.toml`의 기능 목록을 갱신하세요.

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
| 기능 | 데이터베이스 |
| --- | --- |
| `database-postgres` | 포스트그레스큐엘 |
| `database-mysql` | MySQL 및 MariaDB |
| `database-sqlite` | 에스큐엘라이트 |

<!-- Without a driver feature, the `laravel::db` module doesn't exist, and the database session, cache, and queue drivers can't run. -->
드라이버 기능이 없으면 `laravel::db` 모듈이 존재하지 않으며 데이터베이스 세션, 캐시, 큐 드라이버를 실행할 수 없습니다.

<a name="sqlite"></a>
<!-- ### SQLite -->
### SQLite

<!-- SQLite keeps the entire database in a single file with no separate server to run, making it convenient for local development and small applications. To use it instead of PostgreSQL, replace `database-postgres` with `database-sqlite` in `Cargo.toml`, then configure your `.env` file: -->
SQLite는 별도 서버 없이 데이터베이스 전체를 한 파일에 저장하므로 로컬 개발과 작은 애플리케이션에 편리합니다. PostgreSQL 대신 사용하려면 `Cargo.toml`에서 `database-postgres`를 `database-sqlite`로 교체하고 `.env`를 설정하세요.

```ini
DB_CONNECTION=sqlite
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc
```

<!-- The path is relative to your application's root directory. `mode=rwc` creates the file on first use, provided the parent directory already exists. -->
경로는 애플리케이션 루트 기준 상대 경로입니다. 부모 디렉터리가 이미 있으면 `mode=rwc`가 첫 사용 시 파일을 만듭니다.

<!-- You may also set SQLite's [`journal_mode`](https://www.sqlite.org/pragma.html#pragma_journal_mode), [`synchronous`](https://www.sqlite.org/pragma.html#pragma_synchronous), and `busy_timeout` (in milliseconds) in the URL. Options you leave out keep their defaults. For example, the `wal` journal mode lets reads continue while another connection writes: -->
URL에서 SQLite의 [`journal_mode`](https://www.sqlite.org/pragma.html#pragma_journal_mode), [`synchronous`](https://www.sqlite.org/pragma.html#pragma_synchronous), `busy_timeout`(밀리초)도 설정할 수 있습니다. 생략한 옵션은 기본값을 유지합니다. 예를 들어 `wal` 저널 모드는 다른 연결이 쓰는 동안에도 읽기를 허용합니다.

```ini
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc&journal_mode=wal&synchronous=normal
```

<!-- To open the file through a particular [SQLite VFS](https://www.sqlite.org/vfs.html), name it with `vfs`. The VFS may be one that SQLite includes, such as `unix-dotfile`, or one your application registers before it connects: -->
특정 [SQLite VFS](https://www.sqlite.org/vfs.html)를 통해 파일을 열려면 `vfs`로 이름을 지정합니다. VFS는 `unix-dotfile`처럼 SQLite에 포함된 것이거나 애플리케이션이 연결 전에 등록한 것일 수 있습니다:

```ini
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc&vfs=unix-dotfile
```

<a name="defining-more-connections"></a>
<!-- ### Defining more connections -->
### Defining more connections

<!-- When your application talks to more than one database, such as a separate reporting database, register additional named connections in `src/config/database.rs`. Start from `Database::from_env(env)` so your default connection continues to read `DB_CONNECTION`, `DATABASE_URL`, `DB_MAX_CONNECTIONS`, `DB_TIME_PRECISION`, and the [read and write](#read-and-write-connections) variables from the environment: -->
별도의 보고용 데이터베이스처럼 애플리케이션이 둘 이상의 데이터베이스와 통신하는 경우, `src/config/database.rs`에 이름이 지정된 연결을 추가로 등록합니다. 기본 연결이 환경에서 `DB_CONNECTION`, `DATABASE_URL`, `DB_MAX_CONNECTIONS`, `DB_TIME_PRECISION` 및 [read and write](#read-and-write-connections) 변수를 계속 읽도록 `Database::from_env(env)`에서 시작합니다:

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
기본적으로 각 연결은 최대 10개의 열린 연결로 구성된 풀을 유지합니다. 동시 요청이 많은 경우 `DB_MAX_CONNECTIONS`로 기본 연결의 풀 크기를 늘릴 수 있으며, 이때 모든 애플리케이션 인스턴스의 연결 수 합계는 데이터베이스 서버의 연결 제한 미만으로 유지해야 합니다:

```ini
DB_MAX_CONNECTIONS=20
```

<!-- For additional connections, chain `max_connections` on `ConnectionConfig`, as shown on `reporting` above. Queries wait up to 30 seconds to acquire a connection from the pool before returning an error. To adjust pool timeouts, call `acquire_timeout`, `idle_timeout`, or `max_lifetime` on `ConnectionConfig` (for example, `.acquire_timeout(5.seconds())`). -->
추가 연결의 경우, 위의 `reporting`에 표시된 것처럼 `ConnectionConfig`에 `max_connections`를 체이닝하세요. 쿼리는 풀에서 연결을 가져오기 위해 최대 30초 동안 기다린 후 오류를 반환합니다. 풀의 타임아웃을 조정하려면 `ConnectionConfig`에서 `acquire_timeout`, `idle_timeout` 또는 `max_lifetime`를 호출하세요(예: `.acquire_timeout(5.seconds())`).

<!-- Laravel opens connection pools lazily on the first query, so an unreachable database does not prevent your application from booting unless your own boot hooks query it. -->
Laravel은 첫 번째 쿼리가 실행될 때 연결 풀을 지연 초기화하므로, 직접 작성한 부팅 훅에서 데이터베이스에 쿼리하지 않는 한 데이터베이스에 연결할 수 없어도 애플리케이션 부팅이 차단되지 않습니다.

<!-- To run a query on a named connection, see [Using multiple connections](#driver-neutral-connections). -->
이름이 있는 연결에서 조회하는 방법은 [Using multiple connections](#driver-neutral-connections)를 참고하세요.

<a name="time-precision"></a>
<!-- ### Time precision -->
### Time precision

<!-- By default, each database connection stores timestamps, date-times, and times with microsecond precision (6 fractional digits of seconds), matching the maximum precision supported by PostgreSQL and MySQL. Before sending a time value to the database, Laravel truncates it to the connection's precision rather than letting the database round it, and the [schema builder's](schema.md#column-types) time columns use the same precision by default. That way, a row written at `laravel::now()` is never rounded forward into the future, so a query for records up to `laravel::now()` always finds it. -->
각 연결은 기본적으로 PostgreSQL과 MySQL의 최대 정밀도에 맞춰 타임스탬프, 날짜·시간, 시간을 마이크로초 정밀도(초 소수점 이하 6자리)로 저장합니다. Laravel은 데이터베이스의 반올림에 맡기는 대신 전송 전에 연결의 정밀도로 잘라내며 [schema builder's](schema.md#column-types) 시간 컬럼도 기본적으로 같은 정밀도를 사용합니다. 따라서 `laravel::now()`에 기록한 행이 미래로 반올림되지 않아 `laravel::now()`까지의 레코드를 찾는 쿼리에 항상 포함됩니다.

<!-- To store whole seconds instead, or any other precision from `0` to `6`, set `DB_TIME_PRECISION` in your `.env` file: -->
초 단위 또는 `0`부터 `6`까지의 다른 정밀도로 저장하려면 `.env`의 `DB_TIME_PRECISION`을 설정하세요.

```ini
DB_TIME_PRECISION=0
```

<!-- For additional connections, chain `time_precision` on `ConnectionConfig` in `src/config/database.rs`: -->
추가 연결은 `src/config/database.rs`의 `ConnectionConfig`에 `time_precision`을 연결하세요.

```rust
database.add_connection(
    "legacy",
    ConnectionConfig::new("mysql://app@10.0.0.5/legacy").time_precision(0),
);
```

<!-- When customizing a column with `.precision(n)` in a migration, give it at least the connection's precision. A column with less precision than its connection causes the database to round incoming values instead of truncating them, while a column with higher precision still only receives values truncated to the connection's precision. -->
마이그레이션에서 `.precision(n)`으로 컬럼을 지정할 때는 연결 이상의 정밀도를 주세요. 더 낮으면 데이터베이스가 값을 자르지 않고 반올림하며, 더 높아도 연결 정밀도로 잘라낸 값만 전달받습니다.

<!--
> [!NOTE]
> If you change `DB_TIME_PRECISION` in an application that has already run migrations, write a new migration to update your existing time columns with `.precision(n).change()`.
-->
> [!NOTE]
> 이미 마이그레이션을 실행한 애플리케이션에서 `DB_TIME_PRECISION`를 변경하는 경우, 기존 시간 컬럼을 `.precision(n).change()`로 업데이트하는 새 마이그레이션을 작성하세요.

<a name="typed-options-and-session-policy"></a>
<!-- ### Connection options and session initialization -->
### Connection options and session initialization

<!-- Configure TLS, timeouts, or driver-specific settings through URL query parameters (such as `sslmode=require` on PostgreSQL, `ssl-mode=REQUIRED` on MySQL, or `journal_mode=wal` and `busy_timeout=5000` on SQLite). When you need to run SQL statements each time the pool opens a new physical connection, call `initialize` in `src/config/database.rs`: -->
TLS, 타임아웃 또는 드라이버별 설정은 URL 쿼리 파라미터를 통해 구성합니다. 예를 들어 PostgreSQL에서는 `sslmode=require`, MySQL에서는 `ssl-mode=REQUIRED`, SQLite에서는 `journal_mode=wal`와 `busy_timeout=5000`를 사용합니다. 풀이 새 물리적 연결을 열 때마다 SQL 문을 실행해야 한다면 `src/config/database.rs`에서 `initialize`를 호출합니다:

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
코드에서 기본 연결을 교체할 때 기본값이 아닌 값이 필요하다면 `ConnectionConfig`에 `max_connections` 또는 `time_precision`과 같은 필드를 설정합니다.

<!-- PostgreSQL keeps its default `plan_cache_mode` (`auto`), which uses custom plans for the first five runs of a prepared statement and switches to a generic plan when PostgreSQL estimates it is as cheap. That default is right for most applications. If a query on a heavily skewed column, a partial index, or a `LIKE` prefix degrades after repeated executions, you may force custom plans per connection with `initialize("SET plan_cache_mode = 'force_custom_plan'")`. When connecting through a transaction-mode pooler such as PgBouncer, add `statement_cache_capacity=0` to the connection URL (or call `.statement_cache_capacity(0)` on `PostgresOptions`) so Laravel uses unnamed statements. -->
PostgreSQL은 기본 `plan_cache_mode`(`auto`)를 유지합니다. 이 설정은 준비된 문을 처음 다섯 번 실행할 때 커스텀 플랜을 사용하고, PostgreSQL이 제네릭 플랜의 비용이 같다고 추정하면 제네릭 플랜으로 전환합니다. 이 기본값은 대부분의 애플리케이션에 적합합니다. 데이터가 심하게 편중된 컬럼, 부분 인덱스 또는 `LIKE` 접두사를 사용하는 쿼리의 성능이 반복 실행 후 저하된다면, `initialize("SET plan_cache_mode = 'force_custom_plan'")`을 사용해 연결별로 커스텀 플랜을 강제할 수 있습니다. PgBouncer와 같은 트랜잭션 모드 풀러를 통해 연결할 때는 연결 URL에 `statement_cache_capacity=0`를 추가하거나 `PostgresOptions`에서 `.statement_cache_capacity(0)`를 호출하여 Laravel이 이름 없는 문을 사용하도록 합니다.

<a name="short-lived-passwords"></a>
<!-- ### Short-lived passwords -->
### Short-lived passwords

<!-- Some databases log in with a password that expires, such as an [IAM authentication token](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html) for Amazon RDS or Aurora, which is valid for 15 minutes, or a password that a secrets manager rotates. Instead of putting the password in `DATABASE_URL`, give the connection a `password_provider`. The pool calls it each time it opens a physical connection, with the host, port, and user that connection logs in to, and logs in with the password it returns: -->
일부 데이터베이스는 15분 동안 유효한 Amazon RDS 또는 Aurora용 [IAM authentication token](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html)이나 시크릿 관리자가 교체하는 비밀번호처럼 만료되는 비밀번호로 로그인합니다. 비밀번호를 `DATABASE_URL`에 넣는 대신 연결에 `password_provider`를 지정합니다. 풀은 물리적 연결을 열 때마다 해당 연결이 로그인할 호스트, 포트, 사용자 정보와 함께 이를 호출하고, 반환된 비밀번호로 로그인합니다:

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
프로바이더는 연결을 열 때만 실행되므로, 로그인한 연결은 비밀번호가 만료된 후에도 계속 작동합니다. 연결은 기존과 같이 `max_lifetime`(기본값 30분)에 따라 교체되며, 교체할 때마다 새 비밀번호를 요청합니다. 프로바이더는 연결의 `acquire_timeout` 내에서 실행되며, 오류를 반환하면 해당 오류와 함께 연결 획득이 실패합니다. 각 읽기 및 쓰기 호스트에는 별도의 요청이 전달되므로 한 호스트에 대해 서명된 토큰이 다른 호스트에 사용되지 않습니다. 스키마 덤프와 로드에서도 프로바이더의 비밀번호가 `pg_dump`, `psql`, `mysqldump`, `mysql`에 전달됩니다. SQLite 연결에는 비밀번호가 없으며 프로바이더를 허용하지 않습니다.

<!-- For RDS and Aurora IAM authentication, sign tokens inside the provider (for example with `aws-sdk-rds`), leave the password out of `DATABASE_URL`, and require TLS: -->
RDS 및 Aurora IAM 인증의 경우 프로바이더 내부에서 토큰에 서명하고(예: `aws-sdk-rds` 사용), `DATABASE_URL`에 비밀번호를 포함하지 않으며, TLS를 필수로 설정합니다:

```ini
DATABASE_URL=postgres://app@my-db.abc123.us-east-1.rds.amazonaws.com/app?sslmode=verify-full&sslrootcert=/etc/ssl/rds-global-bundle.pem
```

<!-- For MySQL or Aurora MySQL IAM authentication, add `enable_cleartext_plugin=true` to the connection URL alongside a TLS mode that encrypts the connection (`ssl-mode=require`, `verify-ca`, or `verify-full`), or call `.enable_cleartext_plugin(true)` on `MySqlOptions`: -->
MySQL 또는 Aurora MySQL IAM 인증의 경우 연결을 암호화하는 TLS 모드(`ssl-mode=require`, `verify-ca` 또는 `verify-full`)와 함께 연결 URL에 `enable_cleartext_plugin=true`를 추가하거나, `MySqlOptions`에서 `.enable_cleartext_plugin(true)`를 호출합니다:

```ini
DATABASE_URL=mysql://app@my-db.abc123.us-east-1.rds.amazonaws.com/app?ssl-mode=verify-full&ssl-ca=/etc/ssl/rds-global-bundle.pem&enable_cleartext_plugin=true
```

<a name="raw-queries"></a>
<!-- ## Running queries -->
## Running queries

<!-- Once your connection is configured, you may run queries with the `db::query!` macro. Write your SQL as usual, and wrap any Rust variable in braces. The macro binds each one as a query parameter, so a variable can never inject SQL. This handler finds a user by the ID in the URL, and responds with a `404` when there's no such user: -->
연결을 구성한 후에는 `db::query!` 매크로로 쿼리를 실행할 수 있습니다. 평소처럼 SQL을 작성하고 Rust 변수를 중괄호로 감싸세요. 매크로가 각 변수를 쿼리 매개변수로 바인딩하므로 변수를 통해 SQL이 주입되는 일은 없습니다. 이 핸들러는 URL의 ID로 사용자를 찾고, 해당 사용자가 없으면 `404`로 응답합니다:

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
매크로는 기본 연결에서 실행합니다. 컴파일 시 스키마와 SQL을 대조하지 않으므로 컬럼 오타는 컴파일 오류가 아닌 실행 시 오류가 됩니다.

<a name="running-a-select-query"></a>
<!-- ### Running a select query -->
### Running a select query

<!-- `select` returns every matching row, and `select_one` returns the first, if there is one. Read a row's columns with `try_get`, by name or by zero-based position: -->
`select`는 일치하는 모든 행을, `select_one`은 있으면 첫 행을 반환합니다. `try_get`으로 이름이나 0부터 시작하는 위치를 지정해 컬럼을 읽으세요.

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
대부분의 경우에는 [Mapping rows to structs](#mapping-rows-to-structs)에 나온 것처럼 행을 구조체로 받는 것이 좋습니다. 쿼리가 개수와 같은 단일 값을 반환하면 `scalar`가 그 값을 직접 반환합니다. 행이 없으면 `None`를 반환합니다:

```rust
let count = db::query!("SELECT COUNT(*) FROM users").scalar::<i64>().await?.unwrap_or(0);
```

<!-- When calling a stored procedure that returns multiple result sets, use `select_result_sets` to collect each set in order and read its `rows`: -->
여러 결과 집합을 반환하는 저장 프로시저는 `select_result_sets`로 각 집합을 순서대로 모으고 `rows`를 읽으세요.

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
데이터베이스 쓰기는 `insert`, `update`, `delete`로 실행하세요. `update`와 `delete`는 영향을 받은 행 수를 반환합니다.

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
새 행의 ID를 반환받으려면 [Returning inserted IDs and rows](#typed-and-bulk-returning-writes)를 참고하세요. `DROP TABLE`처럼 아무것도 반환하지 않는 문에는 `statement`를 사용하세요:

```rust
db::query!("DROP TABLE users").statement().await?;
```

<!-- To run multiple statements separated by semicolons, use `unprepared`. Because it sends the SQL directly as written without preparing it, it cannot bind values and returns an error if the query contains any captured variables: -->
세미콜론으로 구분된 여러 문장은 `unprepared`로 실행하세요. 준비 과정 없이 SQL을 작성된 대로 전송하므로 값을 바인딩할 수 없으며 캡처된 변수가 있으면 오류를 반환합니다.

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
캡처에는 변수나 필드(`{email}`, `{user.id}` 또는 `{form.address.city}`)를 지정할 수 있습니다. 매크로는 각각을 빌리므로 이후에도 변수를 계속 사용할 수 있습니다. 이름과 필드만 허용하므로, 메서드 호출과 같은 다른 표현식은 먼저 계산하여 변수에 저장하세요.

<!-- To match against a list, spread a `Vec`, array, or slice with `{...name}`. It binds one parameter per item: -->
목록과 대조하려면 `{...name}`로 `Vec`, 배열 또는 슬라이스를 펼치세요. 항목마다 하나의 매개변수를 바인딩합니다:

```rust
use laravel::db;

let roles = vec!["admin", "editor"];

let users = db::query!("SELECT * FROM users WHERE role IN ({...roles})")
    .select()
    .await?;
```

<!-- An empty list returns an error without running the query, so check for one first when the list comes from input. Place captures outside SQL quotes and comments, and write a literal brace as `{{` or `}}`. -->
빈 리스트는 쿼리를 실행하지 않고 오류를 반환하므로, 리스트가 입력에서 온 경우 먼저 비어 있는지 확인합니다. 캡처는 SQL 인용부호와 주석 밖에 배치하고, 리터럴 중괄호는 `{{` 또는 `}}`로 작성합니다.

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
> PostgreSQL에서 문자열, `Ulid`, JSON, `Vector` 바인딩은 PostgreSQL이 SQL 타입을 추론하도록 하므로 네이티브 enum, `citext`, `char(n)` 인덱스가 cast 없이 동작합니다. `concat('%', {search}, '%')` 또는 `({status} IS NULL OR status = {status})`처럼 원시 SQL 표현식에 PostgreSQL이 타입을 추론할 컬럼이나 연산자가 없는 경우에는 SQL에서 플레이스홀더를 cast합니다.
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
컬렉션을 한 문장으로 삽입하려면 `{...users(name, email)}`로 펼치세요. 항목마다 괄호로 묶인 행을 만들고 나열한 필드를 바인딩합니다.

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
확장 구문은 괄호로 감싸지 않고 `VALUES` 바로 뒤에 두세요. 필드마다 파라미터를 사용하며 PostgreSQL과 MySQL은 쿼리당 65,535개, SQLite는 32,766개까지 허용합니다. 더 큰 컬렉션은 청크로 나눠 삽입하세요.

<a name="mapping-rows-to-structs"></a>
<!-- ### Mapping rows to structs -->
### Mapping rows to structs

<!-- To map rows into your own structs, derive `db::FromRow` and call `select_as` or `select_one_as`. Fields map to columns by name, and `#[db(rename = "...")]` maps a field to a column with another name: -->
행을 직접 만든 구조체에 매핑하려면 `db::FromRow`를 파생하고 `select_as` 또는 `select_one_as`를 호출하세요. 필드는 이름으로 컬럼에 매핑되며 `#[db(rename = "...")]`으로 다른 이름의 컬럼을 지정합니다.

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
추가 컬럼은 무시합니다. 컬럼이 없거나 `Option`이 아닌 필드에 NULL이 있으면 오류입니다. 각 행에서 컬럼 하나를 읽으려면 해당 타입으로 매핑하세요.

```rust
let ids = db::query!("SELECT id FROM users WHERE active").select_as::<i64>().await?;
```

<!-- `#[db(json)]` decodes a JSON column into any field that implements `Deserialize`. On an `Option` field, both SQL NULL and JSON `null` read as `None`: -->
`#[db(json)]`은 JSON 컬럼을 `Deserialize` 구현 필드로 디코딩합니다. `Option` 필드에서는 SQL NULL과 JSON `null` 모두 `None`으로 읽습니다.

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
컬럼을 단일 필드 래퍼 구조체에 매핑하려면 [prelude](prelude.md)가 임포트하는 `Newtype`을 파생하세요. 감싼 값으로 바인딩·디코딩되므로 `FromRow` 필드와 [model](models.md) 컬럼으로 사용할 수 있습니다.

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
텍스트 컬럼의 IANA 시간대 이름을 파싱하여 `TimeZone`로 변환하는 등 사용자 정의 변환을 수행하려면 `db::Decode`을 구현합니다. `index`는 행에서 0부터 시작하는 컬럼의 위치이며, 이를 `row.try_get`에 전달하여 기본 데이터베이스 값을 읽을 수 있습니다.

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
새 행의 ID는 `insert_returning_id`로 가져오세요. PostgreSQL과 SQLite에는 `RETURNING id`를 넣고 MySQL과 MariaDB에서는 생략하면 Laravel이 자동 증가 ID를 읽습니다.

```rust
use laravel::db;

let name = "Taylor";

let id: Option<i64> = db::query!("INSERT INTO users (name) VALUES ({name}) RETURNING id")
    .insert_returning_id()
    .await?;
```

<!-- To get whole rows back from a write, write a `RETURNING` clause and use one of the returning methods. The `_as` methods map the rows with `db::FromRow`: -->
쓰기에서 행 전체를 반환받으려면 `RETURNING` 절과 반환용 메서드를 사용하세요. `_as` 메서드는 `db::FromRow`로 매핑합니다.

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
| 문 | `Option<T>` 타입의 첫 번째 행 | `Vec<T>` 타입의 모든 행 |
| --- | --- | --- |
| `INSERT` | `insert_returning_as` | `insert_returning_all_as` |
| `UPDATE` | `update_returning_as` | `update_returning_all_as` |
| `DELETE` | `delete_returning_as` | `delete_returning_all_as` |

<!-- Each method also has a raw variant without the `_as` suffix (`insert_returning` or `update_returning_all`), which returns `Row` values you can read with `try_get`: -->
각 메서드에는 `_as` 접미사가 없는 raw 변형(`insert_returning` 또는 `update_returning_all`)도 있으며, `try_get`로 읽을 수 있는 `Row` 값을 반환합니다:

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
PostgreSQL과 SQLite는 `INSERT`, `UPDATE`, `DELETE`의 `RETURNING`을 지원하고, MariaDB는 `INSERT`, `DELETE`만 지원하며 MySQL은 `RETURNING`을 지원하지 않습니다.

<a name="json-collections-and-identifiers"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- To store a custom Rust type as JSON, derive `db::Json` alongside Serde's traits. Bind it in queries as a standard parameter and read it back with `try_get` or as a `FromRow` field: -->
사용자 정의 Rust 타입을 JSON으로 저장하려면 Serde 트레이트와 함께 `db::Json`을 파생하세요. 일반 파라미터로 바인딩하고 `try_get`이나 `FromRow` 필드로 읽으세요.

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
`{roles}`로 캡처한 `Vec` 등 컬렉션은 단일 JSON 값으로 바인딩되고 `{...roles}`는 항목별 파라미터로 펼칩니다. PostgreSQL과 MySQL은 네이티브 JSON 컬럼에, SQLite는 텍스트로 저장합니다.

<a name="uuids-and-ulids"></a>
<!-- ### UUIDs and ULIDs -->
### UUIDs and ULIDs

<!-- For UUIDs and ULIDs, use `laravel::str::Uuid` and `laravel::str::Ulid`. A `Uuid` binds as a native UUID on PostgreSQL and as text on other databases, and a `Ulid` always binds as text: -->
UUID와 ULID에는 `laravel::str::Uuid`와 `laravel::str::Ulid`을 사용합니다. `Uuid`는 PostgreSQL에서 네이티브 UUID로, 다른 데이터베이스에서는 텍스트로 바인딩되며, `Ulid`는 항상 텍스트로 바인딩됩니다:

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
필드 없는 열거형을 텍스트로 저장하려면 [prelude](prelude.md)의 `Enum`을 파생하세요. Serde와 같은 이름을 사용하므로 `#[serde(rename_all)]`과 `#[serde(rename)]`으로 저장값을 정합니다.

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
이렇게 하면 `pending_review`을 저장합니다. 어떤 변형과도 일치하지 않는 문자열을 읽으면 오류가 반환됩니다. 변형에 데이터가 포함된 열거형의 경우, 대신 `db::Json`을 derive하고 JSON 열(`table.json("payment_method")` 또는 `table.jsonb("payment_method")`)에 저장하세요:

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
데이터베이스가 `ip_address` 컬럼을 PostgreSQL의 네이티브 `inet` 타입으로 저장하든 텍스트로 저장하든, `std::net::IpAddr` 또는 `Ipv4Addr`와 `Ipv6Addr`를 사용하여 해당 컬럼을 읽고 씁니다:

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
날짜와 시간은 [`laravel::time`](time.md)의 타입을 사용합니다.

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
| Rust 타입 | 저장하는 값 | PostgreSQL | MySQL | SQLite |
| --- | --- | --- | --- | --- |
| `time::civil::Date` | 달력 날짜 | `DATE` | `DATE` | 텍스트 |
| `time::civil::Time` | 하루 중 시각 | `TIME` | `TIME` | 텍스트 |
| `time::civil::DateTime` | 시간대가 없는 날짜와 시간 | `TIMESTAMP` | `DATETIME` | 텍스트 |
| `time::Timestamp` | 특정 시점 | `TIMESTAMPTZ` 또는 `TIMESTAMP` | `TIMESTAMP` 또는 `DATETIME` | 텍스트 |

<!-- Laravel stores times in UTC, so a `Timestamp` field reads the schema builder's `timestamps()` columns on every database, even though some of those columns have no timezone. -->
Laravel은 UTC로 저장하므로 `Timestamp` 필드는 시간대가 없는 컬럼을 포함하여 모든 데이터베이스의 `timestamps()` 컬럼을 읽습니다.

<a name="decimals"></a>
<!-- ### Decimals -->
### Decimals

<!-- For exact decimals such as prices or account balances, use `laravel::numeric::Decimal` rather than floating-point numbers: -->
가격이나 잔액 같은 정확한 십진수에는 부동소수점 대신 `laravel::numeric::Decimal`을 사용하세요.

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
`Decimal`는 기본 산술 연산(`+`, `-`, `*`, `/`), 비교, 그리고 `.round(2)` 및 `.with_scale(2)` 같은 반올림 헬퍼를 지원합니다. 나중에 피연산자를 재사용하려면 `&subtotal + &tax`처럼 빌려서 사용하세요.

<!-- `Decimal` maps to `NUMERIC` on PostgreSQL, `DECIMAL` on MySQL, and `NUMERIC` or text on SQLite. Parse decimals from strings rather than floats so they preserve every digit. Because SQLite has no native exact decimal type and stores fractional `NUMERIC` values as floating-point numbers (roughly 15 digits of precision), store higher-precision decimals in a text column on SQLite. -->
`Decimal`는 PostgreSQL에서 `NUMERIC`에, MySQL에서 `DECIMAL`에, SQLite에서 `NUMERIC` 또는 텍스트에 매핑됩니다. 모든 자릿수를 보존하도록 소수를 부동소수점 숫자 대신 문자열에서 파싱하세요. SQLite에는 정확한 소수를 표현하는 네이티브 타입이 없고 소수 부분이 있는 `NUMERIC` 값을 부동소수점 숫자(약 15자리 정밀도)로 저장하므로, SQLite에서 더 높은 정밀도의 소수는 텍스트 컬럼에 저장하세요.

<a name="custom-database-types"></a>
<!-- ### Custom database types -->
### Custom database types

<!-- Your database may have column types that Laravel doesn't provide a Rust type for, especially if you use PostgreSQL extensions. For example, PostgreSQL's `ltree` extension stores a category's place in a tree as a path, such as `books.science`, and can find everything below `books` with a single condition. You may use a column like this in your queries and models by defining a Rust type for it. -->
데이터베이스에 Laravel이 Rust 타입을 제공하지 않는 컬럼 타입이 있을 수 있으며, 특히 PostgreSQL 확장 기능을 사용하는 경우에 그렇습니다. 예를 들어 PostgreSQL의 `ltree` 확장 기능은 트리에서 카테고리의 위치를 `books.science`과 같은 경로로 저장하며, 단일 조건으로 `books` 아래의 모든 항목을 찾을 수 있습니다. 이 컬럼에 대한 Rust 타입을 정의하면 쿼리와 모델에서 사용할 수 있습니다.

<!-- First, create the column in a migration. The `raw_column` method accepts the column's type as SQL: -->
먼저 마이그레이션에서 컬럼을 생성합니다. `raw_column` 메서드는 컬럼의 타입을 SQL로 받습니다:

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
다음으로 Rust 타입을 정의하고 이를 읽을 수 있도록 `db::Decode`를 구현합니다. `row.raw` 메서드는 컬럼의 `bytes`와 함께 `type_name`을 반환하므로 다른 타입의 컬럼을 거부할 수 있습니다. PostgreSQL은 각 타입을 고유한 바이너리 형식으로 전송합니다. `ltree`는 항상 `1`인 버전 번호 다음에 경로의 텍스트가 오는 형식으로 전달됩니다:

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
마지막으로 타입을 `db::Value`로 변환하여 저장하고 조건에 사용할 수 있도록 합니다. PostgreSQL이 텍스트를 컬럼의 타입으로 변환하므로 SQL에서 작성하는 것처럼 값을 반환합니다:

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
이제 `CategoryPath`를 [model](models.md) 또는 `db::FromRow` 구조체의 필드로 사용할 수 있습니다:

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
컬럼이 nullable인 경우 `Option<CategoryPath>`을 저장할 수 있도록 `db::Nullable`도 구현합니다:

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
`select`는 일치하는 모든 행을 한 번에 메모리에 로드하므로, 전체 구독자 목록과 같은 큰 테이블을 처리할 때 메모리가 고갈될 수 있습니다. 행을 한 번에 하나씩 처리하려면 비동기 클로저를 전달하여 `each`를 호출하세요. 첫 번째 오류가 발생하면 반복이 즉시 중단됩니다:

```rust
use laravel::db;

db::query!("SELECT email FROM subscribers").each(async |row| {
    let email: String = row.try_get("email")?;

    // Send the newsletter...

    Ok(())
}).await?;
```

<!-- `each` keeps a connection from the pool until it finishes, so keep slow work out of the closure. The closure can't change variables outside it. To collect rows, keep a running total, or stop early, use `cursor`, which returns a stream of rows: -->
`each`는 끝날 때까지 풀의 연결을 유지하므로 클로저에서 느린 작업은 피하세요. 클로저는 바깥 변수를 변경할 수 없습니다. 행 수집, 누적 합계, 조기 종료에는 행 스트림을 반환하는 `cursor`를 사용하세요.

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
스트리밍 행을 `db::FromRow` 구조체로 바로 매핑하려면 `cursor_as`를 사용하세요.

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
쿼리 실패 시 표준 `laravel::Error` 값이 반환되므로, 핸들러에서 `?`로 이를 전파하면 `500` 응답이 생성됩니다. 각 오류 메시지에는 데이터베이스 오류, 연결 이름, 드라이버, SQL 쿼리(예: `no such table: subscribers (Connection: primary, Driver: SQLite, SQL: INSERT INTO subscribers (email) VALUES (?))`)가 포함됩니다. 바인딩된 값은 메시지에서 생략되며, 오류는 쿼리를 구성한 호출 위치를 추적합니다. 중복 이메일 주소와 같은 특정 제약 조건 위반을 처리하려면 `db::is_unique_violation`로 오류를 검사하세요:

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
Laravel은 PostgreSQL, MySQL, MariaDB, SQLite의 일반적인 오류를 분류하는 헬퍼를 제공합니다.

<!--
| Helper | Matches |
| --- | --- |
| `db::is_unique_violation(&error)` | Unique or primary key constraint violation |
| `db::is_foreign_key_violation(&error)` | Foreign key constraint violation |
| `db::is_check_violation(&error)` | `CHECK` constraint violation |
| `db::is_lost_connection(&error)` | Dropped connection, server restart, or failed-over read-only primary |
-->
| 헬퍼 | 일치하는 오류 |
| --- | --- |
| `db::is_unique_violation(&error)` | 고유 키 또는 기본 키 제약 조건 위반 |
| `db::is_foreign_key_violation(&error)` | 외래 키 제약 조건 위반 |
| `db::is_check_violation(&error)` | `CHECK` 제약 조건 위반 |
| `db::is_lost_connection(&error)` | 연결 끊김, 서버 재시작 또는 장애 조치된 읽기 전용 프라이머리 |

<!-- If Laravel loses the connection while running a query, it reconnects and tries the query once more. This applies to both reads and writes, except for cursors and queries inside a transaction. -->
Laravel이 쿼리를 실행하는 동안 연결이 끊어지면 다시 연결하고 쿼리를 한 번 더 실행합니다. 이는 커서와 트랜잭션 내부의 쿼리를 제외한 읽기와 쓰기 모두에 적용됩니다.

<!-- If the database commits a write before the connection drops, the retry can apply it twice. For example, to prevent duplicate orders, give each order a unique reference and enforce it with a unique index. -->
연결이 끊어지기 전에 데이터베이스가 쓰기를 커밋하면 재시도로 인해 쓰기가 두 번 적용될 수 있습니다. 예를 들어 중복 주문을 방지하려면 각 주문에 고유한 참조를 부여하고 고유 인덱스로 이를 강제합니다.

<a name="transactions"></a>
<!-- ## Transactions -->
## Transactions

<!-- When transferring funds between two accounts, both updates must succeed or fail together. Use `db::transaction` to run an async closure inside a database transaction on the default connection; Laravel commits automatically when the closure returns `Ok` and rolls back on error: -->
두 계좌 간 이체에서는 두 갱신이 함께 성공하거나 실패해야 합니다. `db::transaction`으로 기본 연결의 트랜잭션 안에서 비동기 클로저를 실행하세요. `Ok`를 반환하면 자동 커밋하고 오류면 롤백합니다.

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
클로저는 변수를 빌리고 값을 반환할 수 있으며 `db::transaction`은 커밋 후 그 값을 반환합니다.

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
다른 연결에서는 `db::connection("reporting")?.transaction(async |tx| { .. })`처럼 해당 연결의 `transaction`을 호출하세요.

<!-- Inside the closure, every query on the transaction's connection joins the transaction, even queries that don't go through `tx`. A helper function can run a plain `db::query!` or a model query and still see uncommitted rows, and its writes roll back with yours. The database session, cache, and queue stores, the `unique` and `exists` [validation rules](validation.md#database-records), and awaited listeners all participate in the active transaction. -->
클로저 안에서 해당 연결의 모든 쿼리는 `tx`를 거치지 않아도 트랜잭션에 참여합니다. 헬퍼 함수의 일반 `db::query!`나 모델 쿼리도 미커밋 행을 볼 수 있고 쓰기도 함께 롤백됩니다. 데이터베이스 세션, 캐시, 큐 저장소, `unique`와 `exists` [validation rules](validation.md#database-records), 대기하는 리스너도 활성 트랜잭션에 참여합니다.

<!-- Calling `db::transaction` inside another transaction's closure creates a savepoint. When the inner closure fails, only its writes roll back, and the outer transaction carries on. A function may wrap its own writes in `db::transaction`, and it works the same whether or not you call it inside your transaction. -->
다른 트랜잭션의 클로저 안에서 `db::transaction`을 호출하면 세이브포인트가 생성됩니다. 내부 클로저가 실패하면 해당 클로저의 쓰기 작업만 롤백되고 외부 트랜잭션은 계속 진행됩니다. 함수는 자체 쓰기 작업을 `db::transaction`으로 감쌀 수 있으며, 트랜잭션 안에서 호출하는지 여부와 관계없이 동일하게 동작합니다.

<!-- To check whether a transaction is open on the default connection, call `db::in_transaction()`. To check another connection, call `in_transaction()` on that connection. -->
기본 연결에서 트랜잭션이 열려 있는지 확인하려면 `db::in_transaction()`을 호출합니다. 다른 연결을 확인하려면 해당 연결에서 `in_transaction()`을 호출합니다.

<!-- A few queries behave differently inside a transaction: -->
일부 쿼리는 트랜잭션 안에서 다르게 동작합니다:

<!--
- A query from a task started with `task::spawn` fails, because the task could outlive the transaction. Await the work inside the transaction instead, or start it after the commit.
- To keep an audit entry even if the transaction rolls back, write it using `db::default_connection()?.outside_transaction()`. On SQLite, write the entry before or after the transaction instead. Laravel takes the write lock as soon as the transaction begins on a writable SQLite connection.
- On MySQL and SQLite, a query inside an `each` closure fails, because the cursor holds the transaction's connection. Read the rows with `select` first.
- MySQL commits the transaction when it runs a statement that changes a table (`CREATE TABLE`, for example), so keep schema changes out of transactions.

<a name="retrying-concurrency-failures"></a>
-->
- `task::spawn`으로 시작한 작업의 쿼리는 실패합니다. 작업이 트랜잭션보다 오래 지속될 수 있기 때문입니다. 대신 트랜잭션 내부에서 작업이 완료될 때까지 기다리거나 커밋 후에 작업을 시작합니다.
- 트랜잭션이 롤백되더라도 감사 항목을 유지하려면 `db::default_connection()?.outside_transaction()`을 사용하여 기록합니다. SQLite에서는 대신 트랜잭션 전이나 후에 항목을 기록합니다. Laravel은 쓰기 가능한 SQLite 연결에서 트랜잭션이 시작되자마자 쓰기 잠금을 획득합니다.
- MySQL과 SQLite에서는 `each` 클로저 내부의 쿼리가 실패합니다. 커서가 트랜잭션의 연결을 점유하기 때문입니다. 먼저 `select`로 행을 읽습니다.
- MySQL은 테이블을 변경하는 구문(예: `CREATE TABLE`)을 실행할 때 트랜잭션을 커밋하므로, 스키마 변경은 트랜잭션 밖에서 수행합니다.

<a name="retrying-concurrency-failures"></a>
<!-- ### Handling deadlocks -->
### Handling deadlocks

<!-- Under high concurrency, two transactions can deadlock and cause the database to abort one of them. `transaction_with_attempts` retries the closure automatically when a deadlock or MySQL/SQLite lock wait timeout occurs, up to the total number of attempts specified: -->
동시성이 높으면 두 트랜잭션이 데드락을 일으켜 하나가 중단될 수 있습니다. `transaction_with_attempts`는 데드락이나 MySQL/SQLite 잠금 대기 시간 초과 시 지정한 총 시도 횟수까지 클로저를 자동 재시도합니다.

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
각 시도는 클로저의 새 복사본을 실행하므로 클로저는 `Clone`이어야 합니다. 클로저는 변수를 빌릴 수 있지만 변경할 수는 없습니다. 다른 오류(예: 제약 조건 위반)가 발생하면 재시도하지 않습니다. 이메일 전송을 비롯해 두 번 실행되어서는 안 되는 부수 효과는 클로저 밖에 두고, 대신 [after-commit work](#after-commit-work-from-business-logic)로 등록하세요.

<a name="after-commit-work-from-business-logic"></a>
<!-- ### After-commit work -->
### After-commit work

<!-- Some work should happen only once the data it describes is committed, such as sending an order confirmation. `db::after_commit` registers that work from anywhere inside a transaction, without passing the transaction around. This function records an order, and logs it once the order is committed: -->
주문 확인 전송처럼 관련 데이터가 커밋된 후에만 해야 하는 일도 있습니다. `db::after_commit`은 트랜잭션을 전달하지 않고도 내부 어디서나 작업을 등록합니다. 다음 함수는 주문을 기록하고 커밋되면 로그를 남깁니다.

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
활성 트랜잭션이 없으면 즉시 실행합니다. 롤백되면 버립니다. 중첩 세이브포인트에서는 최외곽 트랜잭션의 커밋까지 기다립니다.

<!-- The callback runs after the connection is released, so it may query the committed data. Its closure must own what it captures, which is why the example uses `async move`. If the callback fails, `db::transaction` returns an `AfterCommitError`, while the committed data remains saved. -->
콜백은 연결 해제 후 실행되므로 커밋된 데이터를 조회할 수 있습니다. 캡처한 값을 소유해야 하므로 예제는 `async move`를 사용합니다. 콜백이 실패하면 데이터는 저장된 채 `db::transaction`이 `AfterCommitError`를 반환합니다.

<!-- After-commit callbacks are held in memory, so they are lost if the process stops before they run. For durable follow-up work, [dispatch a queued job](queues.md) instead. Jobs dispatched inside a transaction automatically wait for the commit, and so do [events](events.md#database-transactions), except for listeners marked `at_dispatch`. -->
커밋 후 콜백은 메모리에 있어 실행 전에 프로세스가 멈추면 사라집니다. 지속성이 필요하면 [dispatch a queued job](queues.md)으로 큐 잡을 보내세요. 트랜잭션 안에서 디스패치한 잡은 자동으로 커밋을 기다리며 [events](events.md#database-transactions)도 `at_dispatch` 리스너를 제외하면 같습니다.

<a name="observing-a-transaction"></a>
<!-- ### Observing a transaction -->
### Observing a transaction

<!-- Sometimes you need to know whether a transaction committed or rolled back, such as recording metrics or writing an audit log. Call `db::observe_transaction()` inside a transaction to get a `TransactionObserver` you can await in a [background task](tasks.md#managed-background-work): -->
메트릭을 기록하거나 감사 로그를 작성하는 경우처럼 트랜잭션이 커밋되었는지 롤백되었는지 알아야 할 때가 있습니다. 트랜잭션 내부에서 `db::observe_transaction()`을 호출하면 [background task](tasks.md#managed-background-work)에서 완료를 기다릴 수 있는 `TransactionObserver`를 얻습니다:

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
`db::observe_transaction()`은 트랜잭션 외부에서 `None`을 반환합니다. 트랜잭션을 직접 관리하는 경우([managing the transaction yourself](#managing-a-transaction-yourself))에는 `transaction.observe()`를 직접 호출하세요.

<!-- `observer.wait().await` resolves once the transaction finishes and its connection returns to the pool. It yields `Committed` when the outermost transaction commits, `RolledBack` when it rolls back or is dropped, and `Unknown` if the connection drops before the database replies. Don't call `observer.wait().await` inside the transaction you're observing, since the transaction can't finish until its closure returns. -->
`observer.wait().await`는 트랜잭션이 종료되고 해당 연결이 풀로 반환되면 완료됩니다. 가장 바깥쪽 트랜잭션이 커밋되면 `Committed`를, 롤백되거나 드롭되면 `RolledBack`을, 데이터베이스가 응답하기 전에 연결이 끊어지면 `Unknown`을 반환합니다. 트랜잭션은 클로저가 반환될 때까지 종료될 수 없으므로 관찰 중인 트랜잭션 내부에서 `observer.wait().await`를 호출하지 마세요.

<!-- To check whether a transaction has finished without waiting, call `observer.outcome()`: -->
기다리지 않고 트랜잭션이 종료되었는지 확인하려면 `observer.outcome()`을 호출하세요:

```rust
if let Some(outcome) = observer.outcome() {
    // The transaction has already finished...
}
```

<a name="managing-a-transaction-yourself"></a>
<!-- ### Managing a transaction yourself -->
### Managing a transaction yourself

<!-- `db::transaction` commits and rolls back for you, and it's the right choice for most code. When you need to decide yourself when to commit or roll back, call `db::begin`, or `begin` on a connection. Calling `begin` on a transaction creates a savepoint: -->
`db::transaction`은 커밋과 롤백을 처리하므로 대부분의 코드에 적합합니다. 시점을 직접 결정하려면 `db::begin` 또는 연결의 `begin`을 호출하세요. 트랜잭션의 `begin`은 세이브포인트를 만듭니다.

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
커밋하지 않은 트랜잭션을 버리면 롤백됩니다. 트랜잭션을 거치지 않는 쿼리와 `db::after_commit`은 `transaction.scope(async |tx| { .. })` 안에서만 참여합니다.

<a name="driver-neutral-connections"></a>
<!-- ## Using multiple connections -->
## Using multiple connections

<!-- `db::query!` runs on your default connection. To run a query on another, look the connection up by name with `db::connection` and pass it before the SQL: -->
`db::query!`는 기본 연결에서 실행됩니다. 다른 연결은 `db::connection`으로 이름을 찾아 SQL 앞에 전달하세요.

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
`db::default_connection()`은 기본 연결을 반환합니다. 핸들 복제는 비용이 적고 첫 쿼리 전에는 풀을 열지 않습니다. Laravel은 엔진 간 원시 SQL을 변환하지 않으므로 전용 SQL을 작성할 때 `connection.driver()`로 분기할 수 있습니다.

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
테넌트마다 별도 데이터베이스를 두는 애플리케이션은 요청의 모든 쿼리를 해당 연결로 보내야 합니다. `db::using_connection`은 future 실행 동안 쿼리 빌더와 모델을 포함한 내부 모든 쿼리의 기본 연결을 바꿉니다.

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
future가 끝나면 이전 기본값으로 돌아갑니다. `task::spawn`으로 만든 태스크는 재정의를 상속하지만 원시 Tokio 태스크는 상속하지 않습니다.

<a name="laziness-and-dynamic-connections"></a>
<!-- ### Adding connections at runtime -->
### Adding connections at runtime

<!-- You can register and remove named connections at runtime by injecting `DatabaseManager`. Calling `add_connection` registers a connection lazily without opening its pool until the first query runs, and `remove_connection` unregisters it and closes its pool once active queries finish: -->
`DatabaseManager`를 주입하여 실행 중 이름이 있는 연결을 등록·제거할 수 있습니다. `add_connection`은 첫 쿼리 전에는 풀을 열지 않고 지연 등록하며, `remove_connection`은 등록 해제 후 활성 쿼리가 끝나면 풀을 닫습니다.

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
등록 연결은 제거할 때까지 `DatabaseManager`에 남으므로 개수를 제한하세요. 고객 제공 데이터베이스에서 가져오는 일회성·임시 연결은 `database.connect`로 미등록 연결을 만드세요. 핸들을 버리면 풀이 자동으로 닫힙니다.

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
트래픽이 증가하면 `SELECT` 문은 읽기 복제본으로, 모든 쓰기는 기본 데이터베이스로 보내고 싶을 수 있습니다. `DB_READ_HOSTS`에 복제본의 호스트를 쉼표로 구분하여 나열하세요:

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,replica-2.internal:5433
```

<!-- Each replica connects with `DATABASE_URL`'s credentials, database, and options, and changes only the host, and the port when you give one. Laravel picks a replica at random for each new connection. -->
각 복제본은 `DATABASE_URL`의 자격 증명, 데이터베이스, 옵션으로 연결하며, 호스트만 변경하고 포트를 지정한 경우에는 포트도 변경합니다. Laravel은 새 연결마다 복제본을 무작위로 선택합니다.

<!-- Sometimes a replica needs its own credentials (for example, a read-only user) or a different database name. For that replica, list its full URL instead of its host, and Laravel uses the URL as written. You may mix both forms in one list: -->
복제본에 자체 자격 증명(예: 읽기 전용 사용자)이나 다른 데이터베이스 이름이 필요한 경우가 있습니다. 이런 복제본은 호스트 대신 전체 URL을 나열하면 Laravel이 해당 URL을 작성된 그대로 사용합니다. 하나의 목록에 두 형식을 함께 사용할 수 있습니다:

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,postgres://reader:secret@replica-2.internal/app
```

<!-- If your provider gives the primary its own URL (like a writer endpoint that fails over to a new primary), set it in `DB_WRITE_URL`. Writes and transactions then use `DB_WRITE_URL`, while host-only replicas still take their credentials, database, and options from `DATABASE_URL`: -->
제공업체가 기본 데이터베이스에 별도의 URL(예: 새 기본 데이터베이스로 장애 조치되는 쓰기 엔드포인트)을 제공하는 경우 `DB_WRITE_URL`에 설정하세요. 그러면 쓰기와 트랜잭션은 `DB_WRITE_URL`을 사용하고, 호스트만 지정한 복제본은 계속 `DATABASE_URL`에서 자격 증명, 데이터베이스, 옵션을 가져옵니다:

```ini
DATABASE_URL=postgres://app:secret@db.internal/app
DB_WRITE_URL=postgres://app:secret@writer.db.internal/app
DB_READ_HOSTS=reader-1.db.internal,reader-2.db.internal
```

<!-- Every URL on a connection must use the same database driver, so you can't pair a PostgreSQL writer with MySQL replicas. Tests that refresh the database still create their databases from `DATABASE_URL`. -->
한 연결의 모든 URL은 같은 드라이버를 써야 하므로 PostgreSQL 쓰기 서버와 MySQL 복제본을 조합할 수 없습니다. 데이터베이스를 새로 만드는 테스트는 계속 `DATABASE_URL`을 사용합니다.

<!-- These variables configure the default connection. To give another connection replicas, or to configure them in code, give the connection a `read` endpoint, and optionally a `write` endpoint, in `src/config/database.rs`: -->
이 변수들은 기본 연결을 구성합니다. 다른 연결에 복제본을 지정하거나 코드에서 복제본을 구성하려면 `src/config/database.rs`에서 해당 연결에 `read` 엔드포인트를 지정하고, 선택적으로 `write` 엔드포인트도 지정하세요:

```rust
use laravel::config::database::{ConnectionConfig, Endpoint};

database.add_connection(
    "reporting",
    ConnectionConfig::new("postgres://app:password@reporting/app")
        .read(Endpoint::hosts(["reporting-replica-1", "reporting-replica-2"])),
);
```

<!-- `Endpoint::hosts` keeps the connection's credentials, database, and options, and changes only the host. To connect with other credentials, use `Endpoint::new(url)` instead. To read a list in the same format as `DB_READ_HOSTS` from a variable of your own, use `env.get::<Endpoint>("REPORTING_READ_HOSTS")`. -->
`Endpoint::hosts`은 연결의 자격 증명, 데이터베이스, 옵션을 유지하고 호스트만 변경합니다. 다른 자격 증명으로 연결하려면 대신 `Endpoint::new(url)`을 사용하세요. 직접 정의한 변수에서 `DB_READ_HOSTS`와 같은 형식의 목록을 읽으려면 `env.get::<Endpoint>("REPORTING_READ_HOSTS")`을 사용하세요.

<!-- When you configure the default connection in code and call `apply_env`, each of these variables that's set replaces the setting it names, and the connection keeps the settings whose variables aren't set. -->
코드에서 기본 연결을 설정하고 `apply_env`를 호출하면 지정된 환경 변수만 해당 설정을 대체하며, 없는 변수의 설정은 유지합니다.

<!-- Laravel routes each query by the method that runs it. `select`, `select_one`, `scalar`, and cursors read from a replica. Writes, the returning methods, and every query in a transaction use the writer: `DB_WRITE_URL` when it's set, and `DATABASE_URL` otherwise. Raw queries, the query builder, and models all follow these rules. -->
Laravel은 각 쿼리를 실행하는 메서드에 따라 쿼리를 라우팅합니다. `select`, `select_one`, `scalar` 및 커서는 복제본에서 읽습니다. 쓰기, 반환 메서드, 트랜잭션 내의 모든 쿼리는 쓰기 서버를 사용합니다. `DB_WRITE_URL`이 설정되어 있으면 이를 사용하고, 그렇지 않으면 `DATABASE_URL`를 사용합니다. 원시 쿼리, 쿼리 빌더, 모델 모두 이 규칙을 따릅니다.

<!-- Replicas can lag briefly behind the writer. So once a request, queued job, or console command writes to the connection, subsequent reads use the writer for the remainder of that request, job, or command, and it always reads its own writes. If you'd rather keep those reads on the replicas, set `DB_STICKY` to `false`, or call `.sticky(false)` on a connection you configure in code. To force a single query onto the writer (for example, reading a row written by another request), call `use_write_connection`: -->
복제본은 쓰기 서버보다 잠시 뒤처질 수 있습니다. 따라서 요청, 큐에 대기 중인 작업 또는 콘솔 명령이 연결에 쓰기를 수행하면, 해당 요청, 작업 또는 명령이 끝날 때까지 이후의 읽기는 쓰기 서버를 사용하므로 항상 자신이 쓴 데이터를 읽습니다. 이러한 읽기를 계속 복제본에서 수행하려면 `DB_STICKY`을 `false`로 설정하거나 코드에서 구성하는 연결에 `.sticky(false)`를 호출하세요. 단일 쿼리를 강제로 쓰기 서버에서 실행하려면(예: 다른 요청이 쓴 행을 읽는 경우) `use_write_connection`을 호출하세요:

```rust
use laravel::db;

let id = 42_i64;

let order = db::query!("SELECT * FROM orders WHERE id = {id}")
    .use_write_connection()
    .select_one()
    .await?;
```

<!-- To send every read to the writer for the rest of the request, call `use_write_connection_when_reading(true)` on the connection. -->
요청의 남은 처리 동안 모든 읽기를 쓰기 서버로 보내려면 연결에서 `use_write_connection_when_reading(true)`를 호출하세요.

<a name="preventing-stale-database-reads"></a>
<!-- ### Preventing stale reads across requests -->
### Preventing stale reads across requests

<!-- If a user updates a post and then reloads the page, a read replica may still show the old title. The `sticky` option ends when the update request ends. To send the user's next requests to the writer while replicas catch up, append `PreventStaleDatabaseReads` to the `web` middleware group in `src/app.rs`: -->
게시물을 수정한 뒤 새로고침해도 복제본은 이전 제목을 보여줄 수 있습니다. `sticky`는 갱신 요청 종료와 함께 끝납니다. 복제본이 따라잡는 동안 다음 요청도 쓰기 서버로 보내려면 `src/app.rs`의 `web` 미들웨어 그룹에 `PreventStaleDatabaseReads`를 추가하세요.

```rust
use laravel::http::middleware::PreventStaleDatabaseReads;

.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(PreventStaleDatabaseReads::default());
    });
})
```

<!-- For two seconds after a write to the default connection, the middleware sends reads on that connection to the writer for requests in the same session. If your replicas need more time, pass a duration instead: -->
기본 연결에 쓴 후 2초 동안 같은 세션의 요청에서 해당 연결의 읽기를 쓰기 서버로 보냅니다. 복제본에 더 긴 시간이 필요하면 기간을 전달하세요.

```rust
use laravel::time::ToSpan;

web.append(PreventStaleDatabaseReads::new(5.seconds()));
```

<!-- The middleware must run after `StartSession`. When you use the database session driver, Laravel loads the session from the writer even before the middleware runs. Reads from other sessions and on other connections keep their usual routing. -->
`StartSession` 뒤에서 실행해야 합니다. 데이터베이스 세션 드라이버를 사용하면 미들웨어 실행 전에도 쓰기 서버에서 세션을 로드합니다. 다른 세션이나 다른 연결의 읽기는 기존 경로를 따릅니다.

<a name="query-diagnostics"></a>
<!-- ## Listening for queries -->
## Listening for queries

<!-- To see each query your application runs (for example, to log slow ones), register a listener with `db::listen`. Do it in a `booted` callback in `src/app.rs`, or in a service provider's `boot` method: -->
애플리케이션이 실행하는 각 쿼리를 확인하려면(예: 느린 쿼리를 기록하려는 경우) `db::listen`으로 리스너를 등록하세요. `src/app.rs`의 `booted` 콜백이나 서비스 프로바이더의 `boot` 메서드에서 등록하세요:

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
리스너는 모든 연결에서 성공한 쿼리마다 `QueryInfo`을 받습니다. 여기에는 [transactions](#transactions)의 시작, 커밋, 롤백, 세이브포인트도 포함되며, `connection`, `sql`, `elapsed`, `location`, `bindings`에 접근할 수 있습니다. `query.bindings`의 각 항목은 파라미터의 Rust `type_name`을 제공하면서 `value`은 기본적으로 `None`으로 유지하므로 비밀번호와 토큰이 로그에 남지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that touch the database need tables to query and a clean slate each time. New applications call [`refresh_database`](testing.md#refreshing-the-database) in `src/testing.rs` so each test starts from your migrations and rolls back when it ends. For a complete overview of database assertions, seeding, and refreshing the database in tests, see [testing the database](testing.md#testing-the-database). -->
데이터베이스 테스트에는 조회할 테이블과 매번 깨끗한 상태가 필요합니다. 새 애플리케이션은 `src/testing.rs`에서 [`refresh_database`](testing.md#refreshing-the-database)를 호출하여 마이그레이션으로 시작하고 종료 시 롤백합니다. 데이터베이스 어서션, 시딩, 초기화 전체 설명은 [testing the database](testing.md#testing-the-database)를 참고하세요.
