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
거의 모든 웹 애플리케이션은 데이터를 데이터베이스에 저장합니다. Laravel은 PostgreSQL, MySQL, MariaDB, SQLite를 지원하며, 이들을 사용하는 세 가지 방법을 제공합니다. 바로 `db::query!` 매크로를 통한 원시 SQL, [query builder](queries.md), [models](models.md)입니다. 이 세 가지 방법은 모두 이 가이드에서 설명하는 연결, 트랜잭션, 읽기 복제본을 공유합니다.

<!-- Most of your application's queries will go through models and the query builder. This guide covers setting up your connections, and the raw SQL you'll write when a query is easier to say in SQL. Laravel builds its connections on [SQLx](https://github.com/launchbadge/sqlx). To create and change tables, write [migrations](migrations.md). -->
애플리케이션의 쿼리는 대부분 모델과 쿼리 빌더를 통해 실행됩니다. 이 가이드에서는 연결 설정과, 쿼리를 SQL로 표현하는 것이 더 쉬울 때 작성할 원시 SQL을 다룹니다. Laravel은 [SQLx](https://github.com/launchbadge/sqlx)를 기반으로 연결을 구성합니다. 테이블을 생성하고 변경하려면 [migrations](migrations.md)을 작성하세요.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Database settings live in `src/config/database.rs`. The skeleton defines one connection, named `postgres`. `DB_CONNECTION` names the default connection, and `DATABASE_URL` sets that connection's URL: -->
데이터베이스 설정은 `src/config/database.rs`에 있습니다. 스켈레톤은 `postgres`이라는 이름의 연결 하나를 정의합니다. `DB_CONNECTION`는 기본 연결의 이름을 지정하고, `DATABASE_URL`은 해당 연결의 URL을 설정합니다:

```ini
DB_CONNECTION=postgres
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- The URL's scheme picks the driver: `postgres://`, `mysql://`, `mariadb://`, or `sqlite:`. MySQL and MariaDB share a driver, but each accepts statements the other rejects, so use `mariadb://` for a MariaDB server. The query builder then writes MariaDB's SQL. -->
URL의 스킴에 따라 드라이버가 선택됩니다: `postgres://`, `mysql://`, `mariadb://` 또는 `sqlite:`. MySQL과 MariaDB는 드라이버를 공유하지만, 각각 상대방이 허용하지 않는 구문을 허용하므로 MariaDB 서버에는 `mariadb://`를 사용하세요. 그러면 쿼리 빌더가 MariaDB의 SQL을 작성합니다.

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Each driver is a Cargo feature on `laravel-rust`, and no driver is on by default. The skeleton enables `database-postgres`. To add a driver, list its feature in `Cargo.toml`: -->
각 드라이버는 `laravel-rust`의 Cargo 기능이며, 기본적으로 활성화된 드라이버는 없습니다. 스켈레톤은 `database-postgres`을 활성화합니다. 드라이버를 추가하려면 `Cargo.toml`에 해당 기능을 나열하세요:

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
| 기능 | 데이터베이스 |
| --- | --- |
| `database-postgres` | 포스트그레SQL |
| `database-mysql` | MySQL 및 MariaDB |
| `database-sqlite` | 에스큐엘라이트 |

<!-- Without a driver feature, the `laravel::db` module doesn't exist, and the database session, cache, and queue drivers can't run. -->
드라이버 기능이 없으면 `laravel::db` 모듈이 존재하지 않으며, 데이터베이스 세션, 캐시, 큐 드라이버를 실행할 수 없습니다.

<a name="sqlite"></a>
<!-- ### SQLite -->
### SQLite

<!-- SQLite keeps the whole database in one file, which suits local development and small applications. To use it instead of PostgreSQL, replace `database-postgres` with `database-sqlite` in `Cargo.toml`, then point both variables at the file: -->
SQLite는 전체 데이터베이스를 하나의 파일에 저장하므로 로컬 개발과 소규모 애플리케이션에 적합합니다. PostgreSQL 대신 사용하려면 `Cargo.toml`에서 `database-postgres`을 `database-sqlite`로 바꾼 다음 두 변수가 모두 해당 파일을 가리키도록 설정하세요:

```ini
DB_CONNECTION=sqlite
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc
```

<!-- The path is relative to your application's root directory. `mode=rwc` creates the file on first use, but the directory must already exist. SQLite connections enforce foreign key constraints. -->
이 경로는 애플리케이션의 루트 디렉터리를 기준으로 한 상대 경로입니다. `mode=rwc`는 처음 사용할 때 파일을 생성하지만, 디렉터리는 이미 존재해야 합니다. SQLite 연결은 외래 키 제약 조건을 적용합니다.

<a name="defining-more-connections"></a>
<!-- ### Defining more connections -->
### Defining more connections

<!-- When your application talks to more than one database, such as a separate reporting database, give each one a named connection. Add them in `src/config/database.rs`, before the call to `apply_env`, so that `DATABASE_URL` and `DB_MAX_CONNECTIONS` still apply to the default connection: -->
애플리케이션이 별도의 보고용 데이터베이스처럼 둘 이상의 데이터베이스와 통신하는 경우, 각 데이터베이스에 이름이 지정된 연결을 할당하세요. `DATABASE_URL`와 `DB_MAX_CONNECTIONS`이 계속 기본 연결에 적용되도록 `src/config/database.rs`에서 `apply_env` 호출 전에 연결을 추가하세요:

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
각 연결은 열린 연결을 최대 10개까지 유지하는 풀을 가지며, 이는 대부분의 애플리케이션에 적합합니다. 부하가 많은 애플리케이션이 데이터베이스를 기다리는 경우, `DB_MAX_CONNECTIONS`로 기본 연결의 한도를 높일 수 있습니다. 모든 서버에 걸친 총 연결 수는 데이터베이스 자체의 연결 한도보다 낮게 유지하세요:

```ini
DB_MAX_CONNECTIONS=20
```

<!-- For other connections, set `max_connections` on their `ConnectionConfig`, as the `reporting` connection above does. A query waits up to 30 seconds for a connection before it fails. To return an error sooner when the database is busy or unreachable, call `acquire_timeout` on the `ConnectionConfig`, as in `.acquire_timeout(5.seconds())`. `idle_timeout` and `max_lifetime` take spans the same way, and set how long the pool keeps unused and old connections. -->
다른 연결의 경우, 위의 `reporting` 연결처럼 해당 `ConnectionConfig`에 `max_connections`을 설정하세요. 쿼리는 연결을 얻기 위해 최대 30초 동안 기다린 후 실패합니다. 데이터베이스가 바쁘거나 연결할 수 없을 때 오류를 더 빨리 반환하려면 `.acquire_timeout(5.seconds())`처럼 `ConnectionConfig`에서 `acquire_timeout`을 호출하세요. `idle_timeout`과 `max_lifetime`도 같은 방식으로 시간 간격을 받으며, 풀이 사용하지 않는 연결과 오래된 연결을 유지하는 시간을 설정합니다.

<!-- Laravel opens a connection the first time a query needs one, so a database that's down doesn't stop your application from booting, unless your own boot code queries it. -->
Laravel은 쿼리에 연결이 처음 필요할 때 연결을 열기 때문에, 직접 작성한 부팅 코드가 데이터베이스를 쿼리하지 않는 한 데이터베이스가 중단되어도 애플리케이션 부팅이 멈추지 않습니다.

<!-- To run a query on a named connection, see [Using multiple connections](#driver-neutral-connections). -->
이름이 지정된 연결에서 쿼리를 실행하려면 [Using multiple connections](#driver-neutral-connections)을 참조하세요.

<a name="typed-options-and-session-policy"></a>
<!-- ### Driver options -->
### Driver options

<!-- For TLS, Unix sockets, or other settings that don't fit in a URL, build the connection in `src/config/database.rs` from SQLx's options for your driver. `initialize` runs SQL each time the pool opens a new connection: -->
TLS, Unix 소켓 또는 URL에 담기 어려운 기타 설정의 경우, 드라이버에 맞는 SQLx 옵션을 사용하여 `src/config/database.rs`에서 연결을 구성하세요. `initialize`는 풀이 새 연결을 열 때마다 SQL을 실행합니다:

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
`ConnectionConfig::mysql`, `ConnectionConfig::mariadb`, `ConnectionConfig::sqlite`도 같은 방식으로 작동합니다. 여기서는 `apply_env` 호출을 생략하세요. 그렇지 않으면 `DATABASE_URL`가 이 옵션들을 자신의 URL로 대체합니다. 해당 호출이 없으면 `DB_MAX_CONNECTIONS`도 적용되지 않으므로, 대신 구성에서 `max_connections`를 설정하세요.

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
매크로는 기본 연결에서 쿼리를 실행합니다. 컴파일할 때 스키마를 기준으로 SQL을 검사하지 않으므로, 열 이름에 오타가 있으면 컴파일 오류가 아니라 쿼리 실행 시 오류가 발생합니다.

<a name="running-a-select-query"></a>
<!-- ### Running a select query -->
### Running a select query

<!-- `select` returns every matching row, and `select_one` returns the first, if there is one. Read a row's columns with `try_get`, by name or by zero-based position: -->
`select`는 조건에 맞는 모든 행을 반환하고, `select_one`는 행이 있으면 첫 번째 행을 반환합니다. `try_get`를 사용하여 이름이나 0부터 시작하는 위치로 행의 열을 읽으세요:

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
대부분의 경우에는 [Mapping rows to structs](#mapping-rows-to-structs)에서 보여 주듯이 행을 구조체로 받는 것이 좋습니다. 쿼리가 개수와 같은 단일 값을 반환하면 `scalar`가 그 값을 직접 반환합니다. 행이 없으면 `None`를 반환합니다:

```rust
let count = db::query!("SELECT COUNT(*) FROM users").scalar::<i64>().await?.unwrap_or(0);
```

<!-- To call a stored procedure that returns several result sets, use `select_result_sets`. It returns each set's rows in order. -->
여러 결과 집합을 반환하는 저장 프로시저를 호출하려면 `select_result_sets`를 사용하세요. 각 집합의 행을 순서대로 반환합니다.

<a name="running-insert-update-and-delete-statements"></a>
<!-- ### Running insert, update, and delete statements -->
### Running insert, update, and delete statements

<!-- The `insert`, `update`, and `delete` methods run a write. `update` and `delete` return the number of rows they affected: -->
`insert`, `update`, `delete` 메서드는 쓰기 작업을 실행합니다. `update`와 `delete`는 영향을 받은 행 수를 반환합니다:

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
새 행의 ID를 반환받으려면 [Returning inserted IDs and rows](#typed-and-bulk-returning-writes)을 참고하세요. `DROP TABLE`처럼 아무것도 반환하지 않는 문에는 `statement`을 사용하세요:

```rust
db::query!("DROP TABLE users").statement().await?;
```

<!-- To run several statements separated by semicolons, such as a SQL file you load at startup, use `unprepared`. It sends the SQL as written, so it can't bind values, and a query with a capture returns an error. -->
시작 시 불러오는 SQL 파일처럼 세미콜론으로 구분된 여러 문을 실행하려면 `unprepared`을 사용하세요. SQL을 작성된 그대로 전송하므로 값을 바인딩할 수 없으며, 캡처가 포함된 쿼리는 오류를 반환합니다.

<a name="captured-bindings"></a>
<!-- ### Binding values -->
### Binding values

<!-- A capture may name a variable or a field, such as `{email}`, `{user.id}`, or `{form.address.city}`. The macro borrows each one, so you can keep using your variables afterward. It accepts only names and fields, so compute anything else, such as a method call, into a variable first. -->
캡처는 `{email}`, `{user.id}` 또는 `{form.address.city}`처럼 변수나 필드를 지정할 수 있습니다. 매크로는 각각을 빌리므로 이후에도 변수를 계속 사용할 수 있습니다. 이름과 필드만 허용하므로 메서드 호출과 같은 다른 표현식은 먼저 계산하여 변수에 저장하세요.

<!-- To match against a list, spread a `Vec`, array, or slice with `{...name}`. It binds one parameter per item: -->
목록과 대조하려면 `{...name}`을 사용하여 `Vec`, 배열 또는 슬라이스를 펼치세요. 항목마다 매개변수 하나를 바인딩합니다:

```rust
use laravel::db;

let roles = vec!["admin", "editor"];

let users = db::query!("SELECT * FROM users WHERE role IN ({...roles})")
    .select()
    .await?;
```

<!-- An empty list returns an error without running the query, so check for one first when the list comes from input. Place captures outside SQL quotes and comments, and write a literal brace as `{{` or `}}`. -->
빈 목록은 쿼리를 실행하지 않고 오류를 반환하므로, 목록이 입력에서 오는 경우 먼저 비어 있는지 확인하세요. 캡처는 SQL 따옴표와 주석 밖에 배치하고, 리터럴 중괄호는 `{{` 또는 `}}`로 작성하세요.

<a name="bulk-row-expansion"></a>
<!-- #### Inserting many rows -->
#### Inserting many rows

<!-- To insert a collection in one statement, expand it with `{...users(name, email)}`. The expansion writes one parenthesized row per item, binding the fields you list: -->
하나의 문으로 컬렉션을 삽입하려면 `{...users(name, email)}`으로 확장하세요. 확장 시 항목마다 괄호로 묶인 행 하나를 작성하고, 나열한 필드를 바인딩합니다:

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
확장 구문을 괄호로 감싸지 않고 `VALUES` 바로 뒤에 배치하세요. 각 필드는 매개변수이며, 하나의 쿼리에서 PostgreSQL과 MySQL은 65,535개의 매개변수를 허용하고 SQLite는 32,766개를 허용합니다. 더 큰 컬렉션은 나누어 삽입하세요.

<a name="mapping-rows-to-structs"></a>
<!-- ### Mapping rows to structs -->
### Mapping rows to structs

<!-- To map rows into your own structs, derive `db::FromRow` and call `select_as` or `select_one_as`. Fields map to columns by name, and `#[db(rename = "...")]` maps a field to a column with another name: -->
행을 직접 정의한 구조체에 매핑하려면 `db::FromRow`을 derive하고 `select_as` 또는 `select_one_as`을 호출하세요. 필드는 이름을 기준으로 열에 매핑되며, `#[db(rename = "...")]`은 필드를 다른 이름의 열에 매핑합니다:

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
매핑 시 추가 열은 무시됩니다. 열이 누락되었거나 `Option`이 아닌 필드에 NULL이 있으면 오류를 반환합니다. 모든 행에서 하나의 열을 읽으려면 각 행을 해당 열의 타입으로 매핑하세요:

```rust
let ids = db::query!("SELECT id FROM users WHERE active").select_as::<i64>().await?;
```

<!-- `#[db(json)]` decodes a JSON column into any field that implements `Deserialize`. On an `Option` field, both SQL NULL and JSON `null` read as `None`: -->
`#[db(json)]`는 JSON 열을 `Deserialize`를 구현하는 필드로 디코딩합니다. `Option` 필드에서는 SQL NULL과 JSON `null`이 모두 `None`로 읽힙니다:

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
열을 `struct Email(String)`처럼 필드가 하나인 사용자 정의 구조체로 매핑하려면 해당 구조체에 `db::Newtype`를 derive하세요. 그러면 구조체는 감싸고 있는 값으로 바인딩되고 디코딩되므로 `FromRow` 필드와 [model column](models.md#column-types-of-your-own)로 사용할 수 있습니다. 그 외의 변환이 필요하면 해당 타입에 `db::Decode`를 구현하세요.

<a name="typed-and-bulk-returning-writes"></a>
<!-- ### Returning inserted IDs and rows -->
### Returning inserted IDs and rows

<!-- After an insert, you'll often need the new row's ID, such as to redirect to the page that shows it. `insert_returning_id` returns that ID. On PostgreSQL and SQLite, add a `RETURNING id` clause. On MySQL and MariaDB, leave it off, and Laravel reads the auto-increment ID: -->
삽입 후에는 새 행을 보여 주는 페이지로 리디렉션하는 등의 작업을 위해 새 행의 ID가 필요한 경우가 많습니다. `insert_returning_id`는 해당 ID를 반환합니다. PostgreSQL과 SQLite에서는 `RETURNING id` 절을 추가하세요. MySQL과 MariaDB에서는 이 절을 생략하면 Laravel이 자동 증가 ID를 읽습니다:

```rust
use laravel::db;

let name = "Taylor";

let id: Option<i64> = db::query!("INSERT INTO users (name) VALUES ({name}) RETURNING id")
    .insert_returning_id()
    .await?;
```

<!-- To get whole rows back from a write, write a `RETURNING` clause and use one of the returning methods. The `_as` methods map the rows with `db::FromRow`: -->
쓰기 작업에서 전체 행을 반환받으려면 `RETURNING` 절을 작성하고 반환 메서드 중 하나를 사용하세요. `_as` 메서드는 `db::FromRow`를 사용해 행을 매핑합니다:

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
| 구문 | 첫 번째 행, `Option<T>` 형식 | 모든 행, `Vec<T>` 형식 |
| --- | --- | --- |
| `INSERT` | `insert_returning_as` | `insert_returning_all_as` |
| `UPDATE` | `update_returning_as` | `update_returning_all_as` |
| `DELETE` | `delete_returning_as` | `delete_returning_all_as` |

<!-- Without `_as`, the methods return rows that you read with `try_get`. PostgreSQL and SQLite support `RETURNING` on all three statements, and MariaDB on `INSERT` and `DELETE`. MySQL doesn't support it. -->
`_as`가 없으면 메서드는 `try_get`로 읽을 수 있는 행을 반환합니다. PostgreSQL과 SQLite는 세 구문 모두에서 `RETURNING`을 지원하며, MariaDB는 `INSERT`와 `DELETE`에서 지원합니다. MySQL은 이를 지원하지 않습니다.

<a name="json-collections-and-identifiers"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- To store one of your own types as JSON, derive `db::Json` along with Serde's traits. Bind it like any other value, and read it back with `try_get` or as a `FromRow` field: -->
직접 정의한 타입을 JSON으로 저장하려면 Serde의 트레이트와 함께 `db::Json`를 파생하세요. 다른 값처럼 바인딩하고, `try_get`로 또는 `FromRow` 필드로 다시 읽으세요:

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
`{roles}`로 캡처한 `Vec` 또는 다른 컬렉션은 단일 JSON 값으로 바인딩되는 반면, `{...roles}`는 이를 항목당 하나의 매개변수로 펼칩니다. 파생을 적용할 수 없는 타입은 `db::Json(value)`로 감싸서 바인딩하고, `db::Json<T>`로 읽으세요. PostgreSQL과 MySQL은 JSON을 네이티브 JSON 컬럼에 저장하고, SQLite는 텍스트로 저장합니다.

<a name="enums-and-ip-addresses"></a>
<!-- ### Enums, UUIDs, and IP addresses -->
### Enums, UUIDs, and IP addresses

<!-- To store an enum without fields as text, derive `db::Enum`. It uses the same names as Serde, so `#[serde(rename_all)]` and `#[serde(rename)]` decide what's stored: -->
필드가 없는 열거형을 텍스트로 저장하려면 `db::Enum`를 파생하세요. Serde와 동일한 이름을 사용하므로 `#[serde(rename_all)]`와 `#[serde(rename)]`가 저장되는 값을 결정합니다:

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
이 코드는 `pending_review`를 저장합니다. 어떤 변형과도 일치하지 않는 문자열을 읽으면 오류가 반환됩니다. 변형이 데이터를 담는 열거형에는 대신 `db::Json`를 사용하세요.

<!-- For UUIDs and ULIDs, use `laravel::str::Uuid` and `laravel::str::Ulid`. A `Uuid` binds as a native UUID on PostgreSQL and as text on other databases, and a `Ulid` always binds as text. `IpAddr` binds as text too, so store it in a text column, as the schema builder's `ip_address` column does. -->
UUID와 ULID에는 `laravel::str::Uuid`와 `laravel::str::Ulid`를 사용하세요. `Uuid`는 PostgreSQL에서 네이티브 UUID로, 다른 데이터베이스에서는 텍스트로 바인딩되며, `Ulid`는 항상 텍스트로 바인딩됩니다. `IpAddr`도 텍스트로 바인딩되므로 스키마 빌더의 `ip_address` 컬럼처럼 텍스트 컬럼에 저장하세요.

<a name="dates-timestamps-and-decimals"></a>
<!-- ### Dates, timestamps, and decimals -->
### Dates, timestamps, and decimals

<!-- Dates and times use the types in [`laravel::time`](time.md), and exact decimals, such as prices, use `laravel::numeric::Decimal`: -->
날짜와 시간에는 [`laravel::time`](time.md)의 타입을 사용하고, 가격처럼 정확한 소수 값에는 `laravel::numeric::Decimal`를 사용하세요:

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
| Rust 타입 | 저장하는 값 | PostgreSQL | MySQL | SQLite |
| --- | --- | --- | --- | --- |
| `time::civil::Date` | 달력 날짜 | `DATE` | `DATE` | 텍스트 |
| `time::civil::Time` | 하루 중 시각 | `TIME` | `TIME` | 텍스트 |
| `time::civil::DateTime` | 시간대가 없는 날짜와 시간 | `TIMESTAMP` | `DATETIME` | 텍스트 |
| `time::Timestamp` | 특정 시점 | `TIMESTAMPTZ` 또는 `TIMESTAMP` | `TIMESTAMP` 또는 `DATETIME` | 텍스트 |
| `numeric::Decimal` | 정확한 십진수 | `NUMERIC` | `DECIMAL` | `NUMERIC` 또는 텍스트 |

<!-- Laravel stores times in UTC, so a `Timestamp` field reads the schema builder's `timestamps()` columns on every database, even though some of those columns have no timezone. -->
Laravel은 시간을 UTC로 저장하므로, `Timestamp` 필드는 일부 열에 시간대가 없더라도 모든 데이터베이스에서 스키마 빌더의 `timestamps()` 열을 읽습니다.

<!-- Parse decimals from strings, never from floats, so they keep every digit. SQLite has no exact decimal type and stores a `decimal` column's fractions as floating-point numbers, which keep about 15 digits. That's enough for prices, but store larger decimals in a text column on SQLite. -->
모든 자릿수를 유지하려면 소수는 반드시 문자열에서 파싱하고, 부동 소수점 숫자에서는 파싱하지 마세요. SQLite에는 정확한 소수 타입이 없으며, `decimal` 열의 소수 부분을 약 15자리까지 유지하는 부동 소수점 숫자로 저장합니다. 가격에는 충분하지만, SQLite에서 더 큰 소수는 텍스트 열에 저장하세요.

<a name="scalars-streaming-and-multiple-results"></a>
<!-- ### Streaming results -->
### Streaming results

<!-- `select` loads every row into memory, which is too much when you send a newsletter to every subscriber. To work through a large table one row at a time, use `each`, which calls an async closure for each row and stops at the first error: -->
`select`는 모든 행을 메모리에 로드하므로, 모든 구독자에게 뉴스레터를 보낼 때는 메모리 사용량이 너무 많습니다. 큰 테이블을 한 번에 한 행씩 처리하려면 `each`를 사용하세요. 각 행마다 비동기 클로저를 호출하고 첫 번째 오류에서 중단합니다:

```rust
use laravel::db;

db::query!("SELECT email FROM subscribers").each(async |row| {
    let email: String = row.try_get("email")?;

    // Send the newsletter...

    Ok(())
}).await?;
```

<!-- `each` keeps a connection from the pool until it finishes, so keep slow work out of the closure. The closure can't change variables outside it. To collect rows, keep a running total, or stop early, use `cursor`, which returns a stream of rows. `cursor_as` maps each row with `db::FromRow`: -->
`each`는 완료될 때까지 풀에서 가져온 연결을 유지하므로, 느린 작업은 클로저 밖에서 처리하세요. 클로저는 외부 변수를 변경할 수 없습니다. 행을 수집하거나, 누적 합계를 유지하거나, 조기에 중단하려면 행 스트림을 반환하는 `cursor`를 사용하세요. `cursor_as`는 `db::FromRow`로 각 행을 매핑합니다:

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
쿼리 오류는 일반적인 `laravel::Error` 값이므로, `?`는 핸들러에서 이를 `500` 응답으로 반환합니다. 오류 메시지는 데이터베이스가 제공한 원인으로 시작하고, 그 뒤에 연결, 드라이버, SQL이 이어집니다. 예를 들면 ``no such table: subscribers (Connection: primary, Driver: SQLite, SQL: INSERT INTO subscribers (email) VALUES (?))``와 같습니다. 바인딩된 값은 메시지에 포함되지 않으며, 오류는 쿼리를 구성한 코드 줄을 가리킵니다. 이메일 주소 중복과 같은 특정 실패에 대응하려면 `db::is_unique_violation`로 오류를 확인하세요:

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
두 계좌 사이에서 돈을 이체할 때는 두 업데이트가 모두 이루어지거나, 둘 다 이루어지지 않아야 합니다. 트랜잭션은 관련 쓰기 작업이 함께 성공하거나 실패하도록 합니다. `db::transaction`는 기본 연결의 트랜잭션에서 비동기 클로저를 실행합니다. 클로저가 `Ok`를 반환하면 커밋하고, 오류를 반환하면 롤백합니다:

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
클로저는 변수를 빌려 쓰고 값을 반환할 수 있으며, `db::transaction`는 커밋 후 그 값을 반환합니다. 다른 연결에서 트랜잭션을 실행하려면 해당 연결에서 `transaction`를 호출하세요: `db::connection("reporting")?.transaction(async |tx| { .. })`.

<!-- Inside the closure, every query on the transaction's connection joins the transaction, even one that doesn't go through `tx`. A function you call can run a plain `db::query!`, or a model query, and still see the rows you just wrote, and its writes roll back with yours. The database session, cache, and queue stores, the `unique` and `exists` [validation rules](validation.md#database-records), and listeners you dispatch and await all join the same way. -->
클로저 내부에서는 트랜잭션의 연결에서 실행되는 모든 쿼리가 트랜잭션에 참여하며, `tx`를 거치지 않는 쿼리도 마찬가지입니다. 호출한 함수가 일반 `db::query!` 또는 모델 쿼리를 실행해도 방금 작성한 행을 볼 수 있으며, 해당 함수의 쓰기 작업도 자신의 쓰기 작업과 함께 롤백됩니다. 데이터베이스 세션, 캐시 및 큐 저장소, `unique` 및 `exists` [validation rules](validation.md#database-records), 그리고 디스패치한 후 완료를 기다리는 리스너도 모두 같은 방식으로 참여합니다.

<!-- Calling `db::transaction` inside another transaction's closure creates a savepoint. When the inner closure fails, only its writes roll back, and the outer transaction carries on. A function may wrap its own writes in `db::transaction`, and it works the same whether or not you call it inside your transaction. -->
다른 트랜잭션의 클로저 안에서 `db::transaction`를 호출하면 세이브포인트가 생성됩니다. 내부 클로저가 실패하면 해당 클로저의 쓰기 작업만 롤백되고 외부 트랜잭션은 계속 진행됩니다. 함수는 자체 쓰기 작업을 `db::transaction`로 감쌀 수 있으며, 이 함수를 트랜잭션 안에서 호출하는지 여부와 관계없이 동일하게 동작합니다.

<!-- A few queries behave differently inside a transaction: -->
일부 쿼리는 트랜잭션 안에서 다르게 동작합니다:

<!--
- A query from a task started with `task::spawn` fails, because the task could outlive the transaction. Await the work inside the transaction instead, or start it after the commit.
- To write something that must survive a rollback, such as an audit entry, run it on `db::default_connection()?.outside_transaction()`.
- On MySQL and SQLite, a query inside an `each` closure fails, because the cursor holds the transaction's connection. Read the rows with `select` first.
- MySQL commits the transaction when it runs a statement that changes a table, such as `CREATE TABLE`, so keep schema changes out of transactions.

<a name="retrying-concurrency-failures"></a>
-->
- `task::spawn`로 시작한 태스크에서 실행하는 쿼리는 실패합니다. 태스크가 트랜잭션보다 오래 지속될 수 있기 때문입니다. 대신 트랜잭션 안에서 작업을 await하거나 커밋 후에 작업을 시작하세요.
- 감사 기록처럼 롤백 후에도 유지되어야 하는 데이터를 쓰려면 `db::default_connection()?.outside_transaction()`에서 실행하세요.
- MySQL과 SQLite에서는 커서가 트랜잭션의 연결을 점유하므로 `each` 클로저 안에서 실행하는 쿼리가 실패합니다. 먼저 `select`로 행을 읽으세요.
- MySQL은 `CREATE TABLE`처럼 테이블을 변경하는 문을 실행할 때 트랜잭션을 커밋하므로 스키마 변경은 트랜잭션 밖에서 수행하세요.

<a name="retrying-concurrency-failures"></a>
<!-- ### Handling deadlocks -->
### Handling deadlocks

<!-- Busy applications sometimes see two transactions deadlock, and the database cancels one of them. `transaction_with_attempts` runs the whole closure again when that happens, up to the number of attempts you give it, counting the first. It also retries when a MySQL or SQLite transaction gives up waiting for a lock: -->
부하가 많은 애플리케이션에서는 두 트랜잭션 사이에 교착 상태가 발생하여 데이터베이스가 그중 하나를 취소하는 경우가 있습니다. 이때 `transaction_with_attempts`는 첫 시도를 포함하여 지정한 시도 횟수까지 클로저 전체를 다시 실행합니다. MySQL이나 SQLite 트랜잭션이 잠금 대기를 포기한 경우에도 재시도합니다:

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
각 시도는 클로저의 새 복사본을 실행하므로 클로저는 `Clone`여야 합니다. 클로저는 변수를 빌릴 수 있지만 변경할 수는 없습니다. 제약 조건 위반 같은 다른 오류는 재시도하지 않습니다. 이메일 전송처럼 두 번 실행해서는 안 되는 부수 효과는 클로저 밖에 두고, 대신 [after-commit work](#after-commit-work-from-business-logic)로 등록하세요.

<a name="after-commit-work-from-business-logic"></a>
<!-- ### After-commit work -->
### After-commit work

<!-- Some work should happen only once the data it describes is committed, such as sending an order confirmation. `db::after_commit` registers that work from anywhere inside a transaction, without passing the transaction around. This function records an order, and logs it once the order is committed: -->
주문 확인 전송과 같은 일부 작업은 관련 데이터가 커밋된 후에만 실행되어야 합니다. `db::after_commit`는 트랜잭션을 전달하지 않고도 트랜잭션 내부 어디에서나 이러한 작업을 등록합니다. 이 함수는 주문을 기록하고, 주문이 커밋되면 로그를 남깁니다:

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
열린 트랜잭션이 없으면 작업이 즉시 실행됩니다. 트랜잭션이 롤백되면 Laravel은 작업을 폐기합니다. 세이브포인트 안에서는 가장 바깥쪽 트랜잭션이 커밋될 때까지 작업이 대기합니다.

<!-- The work runs after the connection is released, so it may query the committed data. Its closure must own what it captures, which is why the example uses `async move`. If the work fails, `db::transaction` returns an `AfterCommitError`, but the data stays committed. -->
작업은 연결이 반환된 후에 실행되므로 커밋된 데이터를 조회할 수 있습니다. 작업의 클로저는 캡처한 값의 소유권을 가져야 하며, 예제에서 `async move`를 사용하는 이유도 이 때문입니다. 작업이 실패하면 `db::transaction`는 `AfterCommitError`를 반환하지만 데이터는 커밋된 상태로 유지됩니다.

<!-- The work lives in memory, so it's lost if the process stops before it runs. For work that must not be lost, [dispatch a job](queues.md) instead. A job dispatched in a transaction waits for the commit, and so do [events](events.md#database-transactions), except for listeners marked `at_dispatch`. -->
이 작업은 메모리에 있으므로 실행되기 전에 프로세스가 중지되면 사라집니다. 유실되어서는 안 되는 작업에는 대신 [dispatch a job](queues.md). 트랜잭션에서 디스패치된 작업은 커밋을 기다리며, [events](events.md#database-transactions)도 마찬가지입니다. 단, `at_dispatch`로 표시된 리스너는 예외입니다.

<a name="managing-a-transaction-yourself"></a>
<!-- ### Managing a transaction yourself -->
### Managing a transaction yourself

<!-- `db::transaction` commits and rolls back for you, and it's the right choice for most code. When you need to decide yourself when to commit or roll back, call `db::begin`, or `begin` on a connection. Calling `begin` on a transaction creates a savepoint: -->
`db::transaction`는 커밋과 롤백을 대신 처리하며, 대부분의 코드에 적합한 선택입니다. 커밋하거나 롤백할 시점을 직접 결정해야 한다면 `db::begin`를 호출하거나 연결에서 `begin`를 호출하세요. 트랜잭션에서 `begin`를 호출하면 세이브포인트가 생성됩니다:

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
커밋하지 않은 트랜잭션을 드롭하면 롤백됩니다. 트랜잭션을 통하지 않는 쿼리와 `db::after_commit`는 `transaction.scope(async |tx| { .. })` 내부에서만 해당 트랜잭션에 참여합니다.

<a name="driver-neutral-connections"></a>
<!-- ## Using multiple connections -->
## Using multiple connections

<!-- `db::query!` runs on your default connection. To run a query on another, look the connection up by name with `db::connection` and pass it before the SQL: -->
`db::query!`는 기본 연결에서 실행됩니다. 다른 연결에서 쿼리를 실행하려면 `db::connection`로 이름을 사용해 연결을 조회하고 SQL 앞에 전달하세요:

```rust
use laravel::db;

let reporting = db::connection("reporting")?;
let month = "2026-10";

let totals = db::query!(reporting, "SELECT region, SUM(total) FROM sales WHERE month = {month} GROUP BY region")
    .select()
    .await?;
```

<!-- `db::default_connection()` returns the default connection. A connection is cheap to clone, and looking one up doesn't open it. Laravel doesn't translate SQL between databases, so when you write SQL for more than one, `connection.driver()` tells you which one you're talking to. -->
`db::default_connection()`는 기본 연결을 반환합니다. 연결은 복제 비용이 적으며, 조회한다고 해서 연결이 열리지는 않습니다. Laravel은 데이터베이스 간에 SQL을 변환하지 않으므로, 여러 데이터베이스를 대상으로 SQL을 작성할 때 `connection.driver()`로 어느 데이터베이스와 통신하고 있는지 알 수 있습니다.

<a name="scoped-default-connections"></a>
<!-- ### Scoped default connections -->
### Scoped default connections

<!-- Some applications keep each tenant in its own database, so every query in a request must go to that tenant's connection. `db::using_connection` changes the default connection while a future runs, for every query inside it, including the query builder's and your models': -->
일부 애플리케이션은 테넌트마다 별도의 데이터베이스를 사용하므로, 요청 내의 모든 쿼리는 해당 테넌트의 연결로 보내야 합니다. `db::using_connection`는 퓨처가 실행되는 동안 기본 연결을 변경하며, 쿼리 빌더와 모델의 쿼리를 포함해 그 안의 모든 쿼리에 적용됩니다:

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
퓨처가 완료되면 기본 연결은 이전 연결로 돌아갑니다. `task::spawn`로 시작한 태스크는 이 재정의를 상속하지만, 직접 생성한 Tokio 태스크는 상속하지 않습니다.

<a name="laziness-and-dynamic-connections"></a>
<!-- ### Adding connections at runtime -->
### Adding connections at runtime

<!-- You may also add connections while your application runs, such as when connection details live in another database. A `booted` callback in `src/app.rs` can add them with the database manager: -->
연결 정보가 다른 데이터베이스에 저장되어 있는 경우처럼 애플리케이션 실행 중에도 연결을 추가할 수 있습니다. `src/app.rs`의 `booted` 콜백에서 데이터베이스 매니저를 사용해 연결을 추가할 수 있습니다:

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
핸들러는 대신 `Inject<DatabaseManager>` 인수를 받을 수 있습니다. 연결을 추가해도 연결이 열리지는 않습니다. Laravel은 각 풀이 필요한 첫 쿼리에서 해당 풀을 열고, 서버나 콘솔 명령이 종료될 때 모든 풀을 닫습니다. 매니저의 Rustdoc에서는 연결 교체, 제거, 닫기를 다룹니다.

<a name="read-and-write-connections"></a>
<!-- ## Read and write connections -->
## Read and write connections

<!-- As your traffic grows, you may want to send `SELECT` statements to read replicas and every write to your primary database. Give a connection a `read` endpoint, and optionally a `write` endpoint, in `src/config/database.rs`: -->
트래픽이 증가하면 `SELECT` 문은 읽기 복제본으로, 모든 쓰기는 기본 데이터베이스로 보내고 싶을 수 있습니다. `src/config/database.rs`에서 연결에 `read` 엔드포인트를 지정하고, 선택적으로 `write` 엔드포인트도 지정하세요:

```rust
use laravel::config::database::{ConnectionConfig, Endpoint};

let mut postgres = ConnectionConfig::new("postgres://app:password@primary/app");
postgres.read = Some(Endpoint::hosts(["replica-1", "replica-2"]));
postgres.sticky = true;

database.add_connection("postgres", postgres);
```

<!-- `Endpoint::hosts` keeps the URL's credentials, database, and options, and changes only the host. Laravel picks a host at random for each new connection. To connect with other credentials, use `Endpoint::new(url)` instead. -->
`Endpoint::hosts`는 URL의 자격 증명, 데이터베이스, 옵션을 유지하고 호스트만 변경합니다. Laravel은 새 연결마다 호스트를 무작위로 선택합니다. 다른 자격 증명으로 연결하려면 대신 `Endpoint::new(url)`를 사용하세요.

<!-- Laravel routes each query by the method that runs it. `select`, `select_one`, `scalar`, and cursors read from a replica. Writes, the returning methods, and every query in a transaction use the writer. Raw queries, the query builder, and models all follow these rules. -->
Laravel은 쿼리를 실행하는 메서드에 따라 각 쿼리를 라우팅합니다. `select`, `select_one`, `scalar` 및 커서는 복제본에서 읽습니다. 쓰기, returning 메서드 및 트랜잭션 내의 모든 쿼리는 쓰기 서버를 사용합니다. 원시 쿼리, 쿼리 빌더, 모델 모두 이 규칙을 따릅니다.

<!-- Replicas can lag a moment behind the writer. With `sticky` on, once a request or console command writes to the connection, its later reads use the writer, so it reads its own writes. To read from the writer for a single query, such as one that must see a row another request just wrote, call `use_write_connection`: -->
복제본은 쓰기 서버보다 잠시 뒤처질 수 있습니다. `sticky`가 켜져 있으면 요청이나 콘솔 명령이 해당 연결에 쓰기를 수행한 이후의 읽기는 쓰기 서버를 사용하므로, 자신이 쓴 데이터를 읽게 됩니다. 다른 요청이 방금 쓴 행을 확인해야 하는 쿼리처럼 단일 쿼리에서 쓰기 서버로부터 읽으려면 `use_write_connection`를 호출하세요:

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

<a name="query-diagnostics"></a>
<!-- ## Listening for queries -->
## Listening for queries

<!-- To see each query your application runs, such as to log slow ones, register a listener with `db::listen`. Do it in a `booted` callback in `src/app.rs`, or in a service provider's `boot` method: -->
느린 쿼리를 로깅하는 등의 목적으로 애플리케이션이 실행하는 각 쿼리를 확인하려면 `db::listen`로 리스너를 등록하세요. `src/app.rs`의 `booted` 콜백이나 서비스 프로바이더의 `boot` 메서드에서 등록하세요:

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
리스너는 모든 연결에서 성공한 모든 쿼리와 함께 해당 SQL, 연결 이름, 실행 시간, 코드에서 쿼리를 구성한 위치를 확인할 수 있습니다. 각 바인딩의 타입은 확인할 수 있지만 값은 확인할 수 없으므로 비밀번호와 토큰이 로그에 남지 않습니다. 바인딩의 값을 표시하려면 `bind_visible`로 바인딩하세요.

<a name="native-sqlx-access"></a>
<!-- ## Native SQLx access -->
## Native SQLx access

<!-- When you need something Laravel doesn't wrap, such as a type only one database has, use SQLx directly. Laravel re-exports it as `laravel::db::sqlx`. `db::default_connection_for` and `db::connection_for` return a connection for one driver, whose queries bind values with `bind` and return SQLx's own rows: -->
특정 데이터베이스에만 있는 타입처럼 Laravel이 래핑하지 않는 기능이 필요할 때는 SQLx를 직접 사용하세요. Laravel은 이를 `laravel::db::sqlx`로 다시 내보냅니다. `db::default_connection_for`과 `db::connection_for`는 단일 드라이버용 연결을 반환하며, 이 연결의 쿼리는 `bind`로 값을 바인딩하고 SQLx 자체의 행을 반환합니다:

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
PostgreSQL은 플레이스홀더에 `$1`, `$2` 등의 번호를 붙이는 반면, MySQL과 SQLite는 `?`를 사용합니다. SQLx 자체의 쿼리 함수를 사용하려면 `acquire`로 풀에서 네이티브 연결을 가져오세요. 연결을 드롭하면 풀로 반환되므로 사용을 마치는 즉시 드롭하세요:

```rust
let mut native = connection.acquire().await?;

let count: i64 = db::sqlx::query_scalar("SELECT count(*) FROM users")
    .fetch_one(&mut *native)
    .await?;
```

<!-- In a transaction that you begin on such a connection, run SQLx queries on `tx.native()` instead, so they join the transaction. -->
이러한 연결에서 시작한 트랜잭션에서는 SQLx 쿼리가 트랜잭션에 참여하도록 `tx.native()`에서 실행하세요.

<!-- Queries you run on a native connection skip Laravel's query listeners and sticky reads. After writing through one on a sticky connection, call `connection.set_record_modification_state(true)`. -->
네이티브 연결에서 실행하는 쿼리는 Laravel의 쿼리 리스너와 스티키 읽기를 건너뜁니다. 스티키 연결에서 네이티브 연결을 통해 쓰기를 수행한 후에는 `connection.set_record_modification_state(true)`를 호출하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that touch the database need tables to query and a clean slate each time. Call [`refresh_database`](testing.md#refreshing-the-database) in `src/testing.rs`, as the skeleton does, so each test starts from your migrations and its rows disappear when it ends. To check what a request wrote, use `assert_database_has` and the other [database assertions](testing.md#database-assertions). -->
데이터베이스에 접근하는 테스트에는 쿼리할 테이블과 매번 깨끗한 초기 상태가 필요합니다. 스켈레톤에서처럼 `src/testing.rs`에서 [`refresh_database`](testing.md#refreshing-the-database)를 호출하면 각 테스트가 마이그레이션을 기반으로 시작하고 종료 시 해당 행이 사라집니다. 요청이 기록한 내용을 확인하려면 `assert_database_has`와 다른 [database assertions](testing.md#database-assertions)를 사용하세요.
