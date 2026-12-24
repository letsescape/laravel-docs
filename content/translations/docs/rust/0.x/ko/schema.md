<!-- # Database: Schema Builder -->
# Database: Schema Builder

- [Introduction](#introduction)
- [Tables](#tables)
    - [Creating tables](#creating-tables)
    - [Changing tables](#changing-tables)
    - [Renaming and dropping tables](#renaming-and-dropping-tables)
    - [Table options](#table-options)
- [Columns](#columns)
    - [Column types](#column-types)
    - [Column modifiers](#column-modifiers)
    - [Defaults](#defaults)
    - [Generated columns](#generated-columns)
    - [Changing columns](#changing-columns)
    - [Renaming and dropping columns](#renaming-and-dropping-columns)
- [Indexes](#indexes)
    - [Creating indexes](#creating-indexes)
    - [Renaming and dropping indexes](#renaming-and-dropping-indexes)
- [Foreign keys](#foreign-keys)
    - [Turning foreign key checks off](#turning-foreign-key-checks-off)
- [Check constraints](#check-constraints)
- [Vector columns](#vector-columns)
- [Changing large tables](#changing-large-tables)
- [Inspecting the schema](#inspecting-the-schema)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every database engine uses slightly different DDL syntax for `CREATE TABLE` and `ALTER TABLE`, so raw schema SQL written for PostgreSQL may fail against the SQLite database used in local tests. Laravel's schema builder lets you define tables, columns, and indexes once in Rust while generating database-specific SQL for PostgreSQL, MySQL, MariaDB, and SQLite. -->
데이터베이스 엔진마다 `CREATE TABLE`과 `ALTER TABLE`의 DDL 문법이 조금씩 다르므로 PostgreSQL용 원시 스키마 SQL이 로컬 테스트의 SQLite에서는 실패할 수 있습니다. Laravel 스키마 빌더는 Rust로 테이블, 컬럼, 인덱스를 한 번 정의하면 PostgreSQL, MySQL, MariaDB, SQLite에 맞는 SQL을 생성합니다.

<!-- Most schema changes live inside [migrations](migrations.md). You may call `schema()` on the migration's transaction to create or alter tables: -->
대부분의 스키마 변경은 [migrations](migrations.md) 안에서 이루어집니다. 마이그레이션의 트랜잭션에서 `schema()`을 호출하여 테이블을 생성하거나 변경할 수 있습니다:

```rust
// database/migrations/2026_10_27_143000_create_posts_table.rs
use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("posts", |table| {
            table.id();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("title");
            table.string("slug").unique();
            table.text("body").nullable();
            table.timestamp("published_at").nullable();
            table.timestamps();

            table.index(["user_id", "published_at"]);
        })
        .await
}
```

<!-- Each schema operation runs when you `.await` it, so call `tx.schema()` again for each additional statement inside your migration's `migrate` function: -->
각 스키마 작업은 `.await`할 때 실행되므로, 마이그레이션의 `migrate` 함수 안에서 구문을 추가할 때마다 `tx.schema()`을 다시 호출합니다:

```rust
tx.schema().drop_if_exists("drafts").await?;
tx.schema().rename("articles", "posts").await?;
```

<!-- To inspect the SQL a schema operation will execute without running it, call `to_sql()` instead of awaiting it. -->
스키마 작업을 실행하지 않고 SQL만 확인하려면 await 대신 `to_sql()`을 호출하세요.

<a name="tables"></a>
<!-- ## Tables -->
## Tables

<a name="creating-tables"></a>
<!-- ### Creating tables -->
### Creating tables

<!-- To create a new database table, pass the table name and a closure to `create`. The closure receives a `Blueprint` instance that you may use to define the table's columns, indexes, and constraints: -->
새 데이터베이스 테이블을 만들려면 `create`에 테이블 이름과 클로저를 전달하세요. 클로저가 받는 `Blueprint` 인스턴스로 컬럼, 인덱스, 제약 조건을 정의할 수 있습니다.

```rust
tx.schema()
    .create("flights", |table| {
        table.id();
        table.string("name");
        table.string("airline");
        table.timestamps();
    })
    .await?;
```

<a name="changing-tables"></a>
<!-- ### Changing tables -->
### Changing tables

<!-- To modify an existing table, call `alter` with the table name and a `Blueprint` closure. Defining columns inside `alter` adds them to the table, while methods such as `rename_column` and `drop_column` modify existing columns: -->
기존 테이블을 변경하려면 테이블 이름과 `Blueprint` 클로저로 `alter`를 호출하세요. `alter` 안에서 컬럼을 정의하면 테이블에 추가하며, `rename_column`이나 `drop_column`은 기존 컬럼을 수정합니다.

```rust
tx.schema()
    .alter("users", |table| {
        table.integer("votes").default(0);
        table.rename_column("bio", "about");
        table.drop_column("legacy_flags");
    })
    .await?;
```

<!-- SQLite cannot perform some alterations in place, such as changing a column type or adding a foreign key. For those operations, Laravel rebuilds the table automatically while preserving its rows and indexes. -->
SQLite는 컬럼 타입 변경이나 외래 키 추가 같은 일부 작업을 제자리에서 수행할 수 없습니다. 이 경우 Laravel이 행과 인덱스를 보존하면서 테이블을 자동으로 재구성합니다.

<a name="renaming-and-dropping-tables"></a>
<!-- ### Renaming and dropping tables -->
### Renaming and dropping tables

<!-- Use `rename` to rename an existing table, and `drop` or `drop_if_exists` to remove a table and its data: -->
테이블 이름 변경은 `rename`, 테이블과 데이터 삭제는 `drop`이나 `drop_if_exists`를 사용하세요.

```rust
tx.schema().rename("posts", "articles").await?;
tx.schema().drop("articles").await?;
tx.schema().drop_if_exists("drafts").await?;
```

<!-- Calling `drop` returns an error if the table does not exist, while `drop_if_exists` succeeds silently. Because renaming a table does not rename its existing indexes or foreign keys (such as `posts_user_id_foreign`), reference them by their original names if you drop them in a later migration. -->
테이블이 없으면 `drop`은 오류를 반환하지만 `drop_if_exists`는 별도 알림 없이 성공합니다. 테이블 이름을 바꿔도 `posts_user_id_foreign` 같은 기존 인덱스나 외래 키 이름은 바뀌지 않으므로 나중에 삭제할 때 원래 이름으로 참조하세요.

<a name="table-options"></a>
<!-- ### Table options -->
### Table options

<!-- You may configure these table options inside `create`. MySQL and MariaDB honor all of them, while other databases ignore options they do not support: -->
`create` 안에서 다음 테이블 옵션을 설정할 수 있습니다. MySQL과 MariaDB는 모두 적용하고, 다른 데이터베이스는 지원하지 않는 옵션을 무시합니다.

<!--
| Method | Effect |
| --- | --- |
| `table.temporary()` | Creates a temporary table, which only this database session sees |
| `table.engine("InnoDB")` | Sets the MySQL and MariaDB storage engine |
| `table.charset("utf8mb4")` | Sets the MySQL and MariaDB default character set |
| `table.collation("utf8mb4_unicode_ci")` | Sets the MySQL and MariaDB default collation |
| `table.comment("Blog posts")` | Adds a comment on PostgreSQL, MySQL, and MariaDB. It works in `alter` too |
-->
| 메서드 | 효과 |
| --- | --- |
| `table.temporary()` | 현재 데이터베이스 세션에서만 볼 수 있는 임시 테이블을 생성합니다 |
| `table.engine("InnoDB")` | MySQL과 MariaDB의 스토리지 엔진을 설정합니다 |
| `table.charset("utf8mb4")` | MySQL과 MariaDB의 기본 문자 집합을 설정합니다 |
| `table.collation("utf8mb4_unicode_ci")` | MySQL과 MariaDB의 기본 콜레이션을 설정합니다 |
| `table.comment("Blog posts")` | PostgreSQL, MySQL, MariaDB에서 주석을 추가합니다. `alter`에서도 동작합니다 |

<a name="columns"></a>
<!-- ## Columns -->
## Columns

<a name="column-types"></a>
<!-- ### Column types -->
### Column types

<!-- The schema builder provides methods for adding every common column type to your table blueprint. Unless noted with `()`, each method accepts the column's name: -->
스키마 빌더는 테이블 블루프린트에 일반적인 모든 컬럼 타입을 추가하는 메서드를 제공합니다. `()`로 표시한 경우를 제외하면 각 메서드는 컬럼 이름을 받습니다.

<!--
| Method | Column |
| --- | --- |
| `id()` | An auto-incrementing big integer primary key named `id` |
| `increments`, `big_increments`, `medium_increments`, `small_increments`, `tiny_increments` | An auto-incrementing integer primary key of that size |
| `integer`, `big_integer`, `medium_integer`, `small_integer`, `tiny_integer` | An integer of that size |
| `float`, `double` | A floating-point number |
| `decimal(name, total, places)` | An exact decimal with `total` digits, `places` of them after the decimal point |
| `boolean` | A boolean |
| `char`, `string` | Text of up to 255 characters. Set another length with `.length(n)` |
| `tiny_text`, `text`, `medium_text`, `long_text` | Longer text. Only MySQL and MariaDB distinguish the sizes |
| `enumeration(name, ["draft", "published"])` | Text restricted to the listed allowed values |
| `set(name, values)` | A MySQL and MariaDB `set` |
| `json`, `jsonb` | A JSON document. Only PostgreSQL distinguishes `jsonb` |
| `date`, `time`, `time_tz` | A calendar date or a time of day. Only PostgreSQL stores the time zone of `time_tz`, and Laravel reads the value as its time in UTC |
| `date_time` | A wall-clock date and time without a time zone, such as an appointment at 9:00 wherever it takes place |
| `timestamp` | A moment in time, which Laravel writes in UTC: `timestamp` on PostgreSQL, and `datetime` on MySQL, MariaDB, and SQLite |
| `timestamps()` | Nullable `created_at` and `updated_at` timestamps |
| `soft_deletes()` | A nullable `deleted_at` timestamp |
| `timestamp_tz`, `timestamps_tz()`, `soft_deletes_tz()` | The same columns with a time zone: `timestamp with time zone` on PostgreSQL, and the same as `timestamp` on other databases |
| `year` | A year |
| `binary` | Binary data |
| `uuid`, `ulid` | A UUID or ULID |
| `foreign_id`, `foreign_uuid`, `foreign_ulid` | A key of another table, ready for [a foreign key](#foreign-keys) |
| `ip_address` | An IPv4 or IPv6 address, stored as `inet` on PostgreSQL and as text on other databases |
| `mac_address` | A MAC address stored as text |
| `geometry`, `geography` | A spatial value. PostgreSQL needs the PostGIS extension |
| `vector(name, dimensions)` | A fixed-length embedding for [vector columns](#vector-columns) |
| `morphs`, `uuid_morphs`, `ulid_morphs`, and their `nullable_` forms | `{name}_type` and `{name}_id` columns with an index on both |
| `remember_token()` | A nullable `remember_token` of 100 characters |
| `raw_column(name, "ltree")` | Any other type your database supports, written as SQL. To read the column, [define a Rust type for it](database.md#custom-database-types) |
-->
| 메서드 | 컬럼 |
| --- | --- |
| `id()` | 이름이 `id`인 자동 증가 큰 정수 기본 키 |
| `increments`, `big_increments`, `medium_increments`, `small_increments`, `tiny_increments` | 해당 크기의 자동 증가 정수 기본 키 |
| `integer`, `big_integer`, `medium_integer`, `small_integer`, `tiny_integer` | 해당 크기의 정수 |
| `float`, `double` | 부동 소수점 숫자 |
| `decimal(name, total, places)` | 전체 자릿수가 `total`이고 소수점 이하 자릿수가 `places`인 정확한 십진수 |
| `boolean` | 불리언 |
| `char`, `string` | 최대 255자의 텍스트. `.length(n)`로 다른 길이를 설정할 수 있습니다 |
| `tiny_text`, `text`, `medium_text`, `long_text` | 더 긴 텍스트. MySQL과 MariaDB만 크기를 구분합니다 |
| `enumeration(name, ["draft", "published"])` | 나열된 허용 값으로 제한되는 텍스트 |
| `set(name, values)` | MySQL과 MariaDB의 `set` |
| `json`, `jsonb` | JSON 문서. PostgreSQL만 `jsonb`를 구분합니다 |
| `date`, `time`, `time_tz` | 달력상의 날짜 또는 하루 중 시각. PostgreSQL만 `time_tz`의 시간대를 저장하며, Laravel은 값을 UTC 기준 시각으로 읽습니다 |
| `date_time` | 시간대가 없는 현지 날짜와 시각. 예를 들어 장소에 관계없이 9:00에 잡힌 약속 |
| `timestamp` | Laravel이 UTC로 기록하는 특정 시점. PostgreSQL에서는 `timestamp`, MySQL, MariaDB, SQLite에서는 `datetime` |
| `timestamps()` | nullable `created_at` 및 `updated_at` 타임스탬프 |
| `soft_deletes()` | nullable `deleted_at` 타임스탬프 |
| `timestamp_tz`, `timestamps_tz()`, `soft_deletes_tz()` | 시간대가 포함된 동일한 컬럼. PostgreSQL에서는 `timestamp with time zone`, 다른 데이터베이스에서는 `timestamp`와 동일 |
| `year` | 연도 |
| `binary` | 바이너리 데이터 |
| `uuid`, `ulid` | UUID 또는 ULID |
| `foreign_id`, `foreign_uuid`, `foreign_ulid` | 외래 키로 사용할 수 있는 다른 테이블의 키([a foreign key](#foreign-keys)) |
| `ip_address` | IPv4 또는 IPv6 주소. PostgreSQL에서는 `inet`으로, 다른 데이터베이스에서는 텍스트로 저장됩니다 |
| `mac_address` | 텍스트로 저장되는 MAC 주소 |
| `geometry`, `geography` | 공간 값. PostgreSQL에는 PostGIS 확장이 필요합니다 |
| `vector(name, dimensions)` | 벡터 컬럼용 고정 길이 임베딩([vector columns](#vector-columns)) |
| `morphs`, `uuid_morphs`, `ulid_morphs` 및 이들의 `nullable_` 형태 | `{name}_type` 및 `{name}_id` 컬럼. 두 컬럼에 인덱스가 설정됩니다 |
| `remember_token()` | 100자의 nullable `remember_token` |
| `raw_column(name, "ltree")` | 데이터베이스가 지원하는 그 밖의 타입을 SQL로 작성한 것. 컬럼을 읽으려면 해당 Rust 타입을 정의합니다([define a Rust type for it](database.md#custom-database-types)) |

<!-- Each column decodes into the same Rust type across every supported database, whether you map it onto a [model](models.md) or a [`db::FromRow`](database.md#mapping-rows-to-structs) struct: -->
각 컬럼은 [model](models.md)이나 [`db::FromRow`](database.md#mapping-rows-to-structs) 구조체에 매핑하든 지원하는 모든 데이터베이스에서 같은 Rust 타입으로 디코딩됩니다.

<!--
| Columns | Rust type |
| --- | --- |
| `id`, `foreign_id`, and the integers | `i64`, or a smaller integer such as `i32` |
| `float`, `double` | `f64` |
| `decimal` | `laravel::numeric::Decimal` |
| `boolean` | `bool` |
| `char`, `string`, the text types, `enumeration`, `set`, and `mac_address` | `String` |
| `json`, `jsonb` | `serde_json::Value`, or your own type in `db::Json<T>` |
| `date` | `laravel::time::civil::Date` |
| `time`, `time_tz` | `laravel::time::civil::Time` |
| `timestamps()`, `soft_deletes()`, their `_tz` forms, and the other date and time types | `laravel::time::Timestamp`, or `civil::DateTime` for a wall-clock time |
| `year` | `i32` |
| `binary` | `Vec<u8>` |
| `uuid`, `foreign_uuid` | `laravel::str::Uuid` |
| `ulid`, `foreign_ulid` | `laravel::str::Ulid` |
| `ip_address` | `std::net::IpAddr` |
| `vector` | `laravel::db::Vector` |
-->
| 컬럼 | Rust 타입 |
| --- | --- |
| `id`, `foreign_id` 및 정수 타입 | `i64` 또는 `i32`과 같은 더 작은 정수 타입 |
| `float`, `double` | `f64` |
| `decimal` | `laravel::numeric::Decimal` |
| `boolean` | `bool` |
| `char`, `string`, 텍스트 타입, `enumeration`, `set` 및 `mac_address` | `String` |
| `json`, `jsonb` | `serde_json::Value` 또는 `db::Json<T>`의 사용자 정의 타입 |
| `date` | `laravel::time::civil::Date` |
| `time`, `time_tz` | `laravel::time::civil::Time` |
| `timestamps()`, `soft_deletes()`, 해당 타입의 `_tz` 형태 및 기타 날짜와 시간 타입 | `laravel::time::Timestamp` 또는 시계상의 시각에는 `civil::DateTime` |
| `year` | `i32` |
| `binary` | `Vec<u8>` |
| `uuid`, `foreign_uuid` | `laravel::str::Uuid` |
| `ulid`, `foreign_ulid` | `laravel::str::Ulid` |
| `ip_address` | `std::net::IpAddr` |
| `vector` | `laravel::db::Vector` |

<!-- When a column is marked `.nullable()`, wrap its corresponding Rust field type in `Option<T>`. -->
컬럼이 `.nullable()`로 표시된 경우, 해당 Rust 필드 타입을 `Option<T>`로 감쌉니다.

<a name="column-modifiers"></a>
<!-- ### Column modifiers -->
### Column modifiers

<!-- Columns are `NOT NULL` by default. Chain column modifiers to customize a column's definition: -->
컬럼은 기본적으로 `NOT NULL`입니다. 컬럼 수정자를 연결해 정의를 조정하세요.

```rust
tx.schema()
    .alter("users", |table| {
        table.string("nickname").length(50).nullable().comment("Shown next to posts");
    })
    .await?;
```

<!--
| Modifier | Effect |
| --- | --- |
| `.nullable()` | Allows NULL |
| `.default(value)` | Sets a column's [default value](#defaults) when omitted on insert |
| `.use_current()` | Defaults a date or time column to the current time |
| `.use_current_on_update()` | On MySQL and MariaDB, sets a timestamp to the current time whenever its row changes |
| `.stored_as(expr)`, `.virtual_as(expr)` | Defines a [generated column](#generated-columns) |
| `.unsigned()` | Makes an integer unsigned on MySQL and MariaDB |
| `.auto_increment()` | Makes an integer auto-incrementing, which also makes it the primary key |
| `.starting_value(1000)` | Sets the first value of an auto-incrementing column on PostgreSQL, MySQL, and MariaDB |
| `.length(n)` | Sets the length of a `string`, `char`, or `binary` column |
| `.precision(n)` | Sets the fractional digits of seconds for a time column (overriding the connection's [time precision](database.md#time-precision)), or sets the bits of a float |
| `.comment(text)` | Adds a comment on PostgreSQL, MySQL, and MariaDB |
| `.charset(name)`, `.collation(name)` | Sets a text column's character set on MySQL and MariaDB, or its collation |
| `.after(column)`, `.first()` | Places a new column on MySQL and MariaDB |
| `.invisible()` | Leaves the column out of `select *` on MySQL and MariaDB |
| `.instant()`, `.lock(Lock::None)` | On MySQL and MariaDB, alters [large tables](#changing-large-tables) without copying rows or blocking writes |
| `.primary()`, `.unique()`, `.index()`, `.full_text()`, `.spatial_index()` | Adds an [index](#indexes) on the column |
-->
| 수정자 | 효과 |
| --- | --- |
| `.nullable()` | NULL을 허용합니다 |
| `.default(value)` | 삽입 시 생략된 컬럼의 [default value](#defaults)을 설정합니다 |
| `.use_current()` | 날짜 또는 시간 컬럼의 기본값을 현재 시간으로 설정합니다 |
| `.use_current_on_update()` | MySQL과 MariaDB에서 행이 변경될 때마다 타임스탬프를 현재 시간으로 설정합니다 |
| `.stored_as(expr)`, `.virtual_as(expr)` | [generated column](#generated-columns)을 정의합니다 |
| `.unsigned()` | MySQL과 MariaDB에서 정수를 부호 없는 정수로 만듭니다 |
| `.auto_increment()` | 정수가 자동 증가하도록 설정하며, 해당 컬럼을 기본 키로도 만듭니다 |
| `.starting_value(1000)` | PostgreSQL, MySQL, MariaDB에서 자동 증가 컬럼의 첫 번째 값을 설정합니다 |
| `.length(n)` | `string`, `char` 또는 `binary` 컬럼의 길이를 설정합니다 |
| `.precision(n)` | 시간 컬럼의 초 단위 소수 자릿수를 설정하여 연결의 [time precision](database.md#time-precision)을 재정의하거나, 부동 소수점 수의 비트 수를 설정합니다 |
| `.comment(text)` | PostgreSQL, MySQL, MariaDB에서 주석을 추가합니다 |
| `.charset(name)`, `.collation(name)` | MySQL과 MariaDB에서 텍스트 컬럼의 문자 집합 또는 콜레이션을 설정합니다 |
| `.after(column)`, `.first()` | MySQL과 MariaDB에서 새 컬럼의 위치를 지정합니다 |
| `.invisible()` | MySQL과 MariaDB에서 `select *`에 컬럼을 포함하지 않습니다 |
| `.instant()`, `.lock(Lock::None)` | MySQL과 MariaDB에서 행을 복사하거나 쓰기를 차단하지 않고 [large tables](#changing-large-tables)을 변경합니다 |
| `.primary()`, `.unique()`, `.index()`, `.full_text()`, `.spatial_index()` | 컬럼에 [index](#indexes)을 추가합니다 |

<!-- To place several new columns after a given column on MySQL and MariaDB, add them inside `table.after(column, |table| { .. })`, where each column is placed immediately after the previous column: -->
MySQL과 MariaDB에서 특정 컬럼 뒤에 여러 컬럼을 추가하려면 `table.after(column, |table| { .. })` 안에 정의하세요. 각 컬럼은 바로 앞 컬럼 뒤에 배치됩니다.

```rust
table.after("password", |table| {
    table.string("address_line1");
    table.string("address_line2").nullable();
    table.string("city");
});
```

<a name="defaults"></a>
<!-- ### Defaults -->
### Defaults

<!-- Default values populate a column when an insert omits it. `.default` accepts either a literal value or a raw expression. Literal values such as `0`, `false`, or `"draft"` are escaped for the active database, while `db::raw!` expressions are emitted verbatim: -->
삽입할 때 컬럼을 생략하면 기본값이 채워집니다. `.default`는 리터럴 값이나 원시 표현식을 받습니다. `0`, `false`, `"draft"` 같은 리터럴 값은 현재 데이터베이스에 맞게 이스케이프하고, `db::raw!` 표현식은 그대로 출력합니다.

```rust
use laravel::db;

tx.schema()
    .create("flights", |table| {
        table.id();
        table.string("status").default("scheduled");
        table.integer("seats").default(180);
        table.boolean("international").default(false);
        table.json("movies").default("[]");
        table.date("booked_on").default(db::raw!("current_date"));
    })
    .await?;
```

<!-- A model reads a column's database default when you mark its field [`#[default]`](models.md#table-and-column-names). -->
필드에 [`#[default]`](models.md#table-and-column-names)를 붙이면 모델이 컬럼의 데이터베이스 기본값을 읽습니다.

<a name="generated-columns"></a>
<!-- ### Generated columns -->
### Generated columns

<!-- Generated columns derive their values automatically from other columns in the same row. Pass an expression built with `col` to `stored_as` or `virtual_as`: -->
생성 컬럼은 같은 행의 다른 컬럼에서 값을 자동 계산합니다. `col`로 만든 표현식을 `stored_as` 또는 `virtual_as`에 전달하세요.

```rust
use laravel::db::col;

tx.schema()
    .create("line_items", |table| {
        table.id();
        table.integer("price");
        table.integer("quantity");
        table.integer("total").stored_as(col("price") * col("quantity"));
    })
    .await?;
```

<!-- `stored_as` computes and persists the value whenever a row is inserted or updated. `virtual_as` computes the value on read and requires PostgreSQL 18 or later when used on PostgreSQL. -->
`stored_as`는 행을 삽입하거나 갱신할 때 값을 계산하고 저장합니다. `virtual_as`는 읽을 때 계산하며 PostgreSQL에서는 18 이상이 필요합니다.

<a name="changing-columns"></a>
<!-- ### Changing columns -->
### Changing columns

<!-- To modify an existing column's type or attributes, redefine it inside `alter` and chain `.change()`: -->
기존 컬럼의 타입이나 속성을 바꾸려면 `alter` 안에서 다시 정의하고 `.change()`를 연결하세요.

```rust
tx.schema()
    .alter("users", |table| {
        table.string("name").length(100).nullable().change();
    })
    .await?;
```

<!-- Because `.change()` replaces the column's full definition, include every modifier the column should retain. Any modifier you omit is removed; for example, omitting `.nullable()` changes a nullable column back to `NOT NULL`. -->
`.change()`는 컬럼의 전체 정의를 대체하므로 유지할 모든 수정자를 포함해야 합니다. 생략한 수정자는 제거됩니다. 예를 들어 `.nullable()`을 생략하면 nullable 컬럼이 `NOT NULL`로 돌아갑니다.

<!-- When changing a column's type on PostgreSQL requires an explicit cast, chain `.using(...)` to convert existing values: -->
PostgreSQL에서 컬럼 타입 변경에 명시적 cast가 필요하면 `.using(...)`을 연결해 기존 값을 변환하세요.

```rust
use laravel::db;

table.date("birthday").change().using(db::raw!("birthday::date"));
```

<a name="renaming-and-dropping-columns"></a>
<!-- ### Renaming and dropping columns -->
### Renaming and dropping columns

<!-- Use `rename_column` and `drop_column` inside `alter` to rename or remove existing columns on a table: -->
기존 컬럼의 이름을 바꾸거나 삭제하려면 `alter` 안에서 `rename_column`과 `drop_column`을 사용하세요.

```rust
tx.schema()
    .alter("users", |table| {
        table.rename_column("bio", "about");
        table.drop_column(["legacy_flags", "legacy_notes"]);
    })
    .await?;
```

<!-- `drop_column` accepts either a single column name or a list of names. When you drop a column from a composite index, MySQL and MariaDB can keep the index on the remaining columns. Drop the index first if you want to remove it on every database. -->
`drop_column`은 컬럼 이름 하나 또는 이름 목록을 받습니다. 복합 인덱스에서 컬럼을 삭제하면 MySQL과 MariaDB는 나머지 컬럼의 인덱스를 유지할 수 있습니다. 모든 데이터베이스에서 제거하려면 먼저 인덱스를 삭제하세요.

<!-- You may also use `drop_timestamps`, `drop_soft_deletes`, `drop_remember_token`, and `drop_morphs` to remove the columns created by their corresponding helper methods. -->
`drop_timestamps`, `drop_soft_deletes`, `drop_remember_token`, `drop_morphs`로 대응하는 헬퍼가 생성한 컬럼을 삭제할 수도 있습니다.

<a name="indexes"></a>
<!-- ## Indexes -->
## Indexes

<a name="creating-indexes"></a>
<!-- ### Creating indexes -->
### Creating indexes

<!-- Indexes let the database locate matching rows without scanning the entire table, and unique indexes also prevent duplicate values. You may attach an index to a single column with a column modifier, or define composite indexes across multiple columns on the blueprint: -->
인덱스를 사용하면 데이터베이스가 테이블 전체를 훑지 않고 일치하는 행을 찾으며, 고유 인덱스는 중복 값도 막습니다. 컬럼 수정자로 단일 컬럼에 인덱스를 추가하거나 블루프린트에서 여러 컬럼의 복합 인덱스를 정의할 수 있습니다.

```rust
tx.schema()
    .create("users", |table| {
        table.id();
        table.string("email").unique();
        table.foreign_id("team_id");
        table.timestamps();

        table.index(["team_id", "created_at"]);
    })
    .await?;
```

<!--
| Method | Index |
| --- | --- |
| `primary(columns)` | The primary key |
| `unique(columns)` | A unique index |
| `index(columns)` | An index |
| `full_text(columns)` | A full-text index for [`db::search`](queries.md#full-text-search), on PostgreSQL, MySQL, and MariaDB |
| `spatial_index(columns)` | A spatial index, except on SQLite |
| `vector_index(column)` | Cosine-distance index for [vector columns](#vector-columns) |
-->
| 메서드 | 인덱스 |
| --- | --- |
| `primary(columns)` | 기본 키 |
| `unique(columns)` | 고유 인덱스 |
| `index(columns)` | 인덱스 |
| `full_text(columns)` | PostgreSQL, MySQL, MariaDB에서 [`db::search`](queries.md#full-text-search)에 대한 전문 인덱스 |
| `spatial_index(columns)` | SQLite를 제외한 공간 인덱스 |
| `vector_index(column)` | [vector columns](#vector-columns)에 대한 코사인 거리 인덱스 |

<!-- Laravel generates index names using the convention `{table}_{columns}_{kind}`, such as `users_email_unique` or `users_team_id_created_at_index`. You can specify a custom name with `.name(..)`: -->
Laravel은 `users_email_unique`나 `users_team_id_created_at_index`처럼 `{table}_{columns}_{kind}` 규칙으로 인덱스 이름을 생성합니다. `.name(..)`으로 직접 이름을 지정할 수 있습니다.

```rust
table.unique(["team_id", "email"]).name("users_team_email_unique");
```

<!-- To choose a specific index algorithm, such as `gin` for a PostgreSQL `jsonb` column, chain `.algorithm(..)`: -->
PostgreSQL의 `jsonb` 컬럼용 `gin`처럼 특정 인덱스 알고리즘을 선택하려면 `.algorithm(..)`을 연결하세요.

```rust
table.index("attributes").algorithm("gin");
```

<!-- On PostgreSQL, full-text indexes use the `english` text search configuration by default. To use a different configuration, chain `.language("simple")` on the index and pass the same language to [`db::search`](queries.md#full-text-search) so queries can use the index. -->
PostgreSQL의 전문 검색 인덱스는 기본적으로 `english` 텍스트 검색 설정을 사용합니다. 다른 설정을 사용하려면 인덱스에 `.language("simple")`을 연결하고 [`db::search`](queries.md#full-text-search)에도 같은 언어를 전달해 쿼리가 인덱스를 사용할 수 있게 하세요.

<a name="renaming-and-dropping-indexes"></a>
<!-- ### Renaming and dropping indexes -->
### Renaming and dropping indexes

<!-- To drop an index, pass either its explicit name or the list of indexed columns so Laravel can derive its conventional name: -->
인덱스를 삭제하려면 명시적 이름이나 Laravel이 규칙에 따라 이름을 추론할 수 있도록 인덱스 컬럼 목록을 전달하세요.

```rust
tx.schema()
    .alter("users", |table| {
        table.drop_unique(["email"]);
        table.drop_index("users_team_id_created_at_index");
        table.rename_index("users_name_index", "users_display_name_index");
    })
    .await?;
```

<!-- Alongside `drop_index` and `drop_unique`, the blueprint provides `drop_full_text`, `drop_spatial_index`, `drop_vector_index`, and `drop_primary()` (which takes no arguments since a table has only one primary key). -->
블루프린트는 `drop_index`, `drop_unique` 외에 `drop_full_text`, `drop_spatial_index`, `drop_vector_index`, `drop_primary()`도 제공합니다. 테이블의 기본 키는 하나뿐이므로 마지막 메서드는 인수를 받지 않습니다.

<a name="foreign-keys"></a>
<!-- ## Foreign keys -->
## Foreign keys

<!-- Foreign key constraints enforce referential integrity across tables. Calling `constrained` infers the referenced table from the column name, so `user_id` automatically references `id` on `users`: -->
외래 키 제약 조건은 테이블 간 참조 무결성을 강제합니다. `constrained`는 컬럼 이름으로 참조 테이블을 추론하므로 `user_id`는 자동으로 `users`의 `id`를 참조합니다.

```rust
tx.schema()
    .create("posts", |table| {
        table.id();
        table.foreign_id("user_id").constrained().cascade_on_delete();
    })
    .await?;
```

<!-- Use `references` to target an explicit table, `.column(..)` to reference a column other than `id`, or `foreign` for composite keys. Chain column modifiers such as `.nullable()` before `constrained` or `references`, since those methods transition the builder to the foreign key constraint: -->
특정 테이블은 `references`, `id` 외의 컬럼은 `.column(..)`, 복합 키는 `foreign`으로 지정합니다. `constrained`와 `references`는 빌더를 외래 키 제약 조건으로 전환하므로 `.nullable()` 같은 컬럼 수정자는 그 전에 연결하세요.

```rust
table.foreign_id("author_id").nullable().references("users").null_on_delete();
table.foreign_uuid("team_uuid").references("teams").column("uuid");
table.foreign(["order_number"]).references("orders", ["number"]).cascade_on_update();
```

<!-- Configure delete and update actions with these methods: -->
다음 메서드로 삭제와 갱신 동작을 설정합니다.

<!--
| Method | Effect |
| --- | --- |
| `cascade_on_delete()`, `cascade_on_update()` | Deletes the row, or changes its key |
| `restrict_on_delete()`, `restrict_on_update()` | Refuses the change |
| `null_on_delete()`, `null_on_update()` | Sets the key to NULL |
| `no_action_on_delete()`, `no_action_on_update()` | Refuses the change, checked at the end of the statement |
-->
| 메서드 | 효과 |
| --- | --- |
| `cascade_on_delete()`, `cascade_on_update()` | 행을 삭제하거나 키를 변경합니다 |
| `restrict_on_delete()`, `restrict_on_update()` | 변경을 거부합니다 |
| `null_on_delete()`, `null_on_update()` | 키를 NULL로 설정합니다 |
| `no_action_on_delete()`, `no_action_on_update()` | 변경을 거부하며, 문의 끝에서 검사합니다 |

<!-- Laravel generates foreign key names using the convention `{table}_{columns}_foreign` (such as `posts_user_id_foreign`), or you can specify a custom name with `.name(..)`. You may drop a foreign key by name or by its columns, or call `drop_constrained_foreign_id` to drop both the constraint and its column in one step: -->
Laravel은 `posts_user_id_foreign`처럼 `{table}_{columns}_foreign` 규칙으로 외래 키 이름을 생성하며 `.name(..)`으로 직접 지정할 수도 있습니다. 이름이나 컬럼으로 외래 키를 삭제하거나 `drop_constrained_foreign_id`로 제약 조건과 컬럼을 한 번에 삭제할 수 있습니다.

```rust
table.drop_foreign("posts_user_id_foreign");
table.drop_foreign(["user_id"]);
table.drop_constrained_foreign_id("author_id");
```

<a name="turning-foreign-key-checks-off"></a>
<!-- ### Turning foreign key checks off -->
### Turning foreign key checks off

<!-- When truncating or seeding related tables, foreign key constraints can force an awkward execution order. `without_foreign_key_constraints` runs your callback inside a transaction with foreign key checks disabled and restores them automatically when the transaction finishes, even if the callback returns an error. Call it on a connection's schema, such as in a seeder or console command: -->
연관된 테이블을 비우거나 시딩할 때 외래 키 제약 조건으로 실행 순서가 까다로워질 수 있습니다. `without_foreign_key_constraints`는 외래 키 검사를 끈 트랜잭션에서 콜백을 실행하고, 콜백이 오류를 반환해도 트랜잭션이 끝나면 검사를 자동 복원합니다. 시더나 콘솔 명령어에서처럼 연결의 스키마에 호출하세요.

```rust
use laravel::db;

db::default_connection()?
    .schema()
    .without_foreign_key_constraints(async |_| {
        db::table("posts").truncate().await?;
        db::table("users").truncate().await
    })
    .await?;
```

<!-- On PostgreSQL and SQLite, all foreign key references must be valid again before the transaction commits. SQLite verifies every reference at commit time, while PostgreSQL only defers checks for foreign keys created with `.deferrable()`. -->
PostgreSQL과 SQLite에서는 커밋 전에 모든 외래 키 참조가 다시 유효해야 합니다. SQLite는 커밋 시 모든 참조를 검사하고 PostgreSQL은 `.deferrable()`로 생성한 외래 키의 검사만 미룹니다.

<a name="check-constraints"></a>
<!-- ## Check constraints -->
## Check constraints

<!-- Check constraints enforce a condition on every row written to a table, such as ensuring a product's price is never negative. The database rejects any insert or update that violates the constraint. Build the expression using the [query builder condition API](queries.md#conditions): -->
체크 제약 조건은 제품 가격이 음수가 될 수 없다는 것처럼 테이블에 쓰는 모든 행에 조건을 강제합니다. 이를 위반하는 삽입이나 갱신은 데이터베이스가 거부합니다. [query builder condition API](queries.md#conditions)로 표현식을 작성하세요.

```rust
use laravel::db::col;

tx.schema()
    .create("products", |table| {
        table.id();
        table.decimal("price", 8, 2);
        table.check("products_price_check", col("price").ge(0));
    })
    .await?;
```

<!-- To remove an existing check constraint, call `table.drop_check("products_price_check")`. -->
기존 체크 제약 조건을 제거하려면 `table.drop_check("products_price_check")`를 호출하세요.

<a name="vector-columns"></a>
<!-- ## Vector columns -->
## Vector columns

<!-- Vector columns store fixed-length embeddings for [vector similarity](queries.md#vector-similarity) queries. They are supported on PostgreSQL (with the `pgvector` extension) and MariaDB 11.7 or later. On PostgreSQL, install `pgvector` on the server, then call `ensure_vector_extension` to enable it for your database. MariaDB has built-in vector support, so skip that call: -->
벡터 컬럼은 [vector similarity](queries.md#vector-similarity) 쿼리용 고정 길이 임베딩을 저장합니다. PostgreSQL(`pgvector` 확장 필요)과 MariaDB 11.7 이상에서 지원합니다. PostgreSQL 서버에 `pgvector`를 설치한 뒤 `ensure_vector_extension`으로 데이터베이스에 활성화하세요. MariaDB는 벡터를 기본 지원하므로 이 호출을 생략합니다.

```rust
use laravel::db::Driver;

if tx.driver() == Driver::Postgres {
    tx.schema().ensure_vector_extension().await?;
}

tx.schema()
    .create("documents", |table| {
        table.id();
        table.string("title");
        table.vector("embedding", 3).index();
    })
    .await?;
```

<!-- Use the number of dimensions your embedding model returns. This example uses the three-dimensional embedding from the [vector similarity example](queries.md#vector-similarity). -->
임베딩 모델이 반환하는 차원 수를 사용하세요. 이 예제는 [vector similarity example](queries.md#vector-similarity)의 3차원 임베딩을 사용합니다.

<!-- Chaining `.index()` directly on a `vector` column automatically creates a cosine-distance vector index (HNSW with `vector_cosine_ops` on PostgreSQL, or `VECTOR INDEX ... DISTANCE=cosine` on MariaDB). When adding a vector index to an existing column inside `alter`, call `table.vector_index("embedding")` instead of `table.index("embedding")`. MariaDB supports indexing at most one vector column per table, and the column must be `NOT NULL`. -->
`vector` 컬럼에 `.index()`를 직접 연결하면 코사인 거리 벡터 인덱스를 자동 생성합니다. PostgreSQL에서는 `vector_cosine_ops`를 사용하는 HNSW, MariaDB에서는 `VECTOR INDEX ... DISTANCE=cosine`입니다. `alter`에서 기존 컬럼에 벡터 인덱스를 추가하려면 `table.index("embedding")` 대신 `table.vector_index("embedding")`을 호출하세요. MariaDB는 테이블당 벡터 컬럼 하나까지만 인덱싱하며 해당 컬럼은 `NOT NULL`이어야 합니다.

<a name="changing-large-tables"></a>
<!-- ## Changing large tables -->
## Changing large tables

<!-- A change that completes instantly on a new table can block a busy production table for minutes if the database rewrites rows or locks writes. Each database engine provides specific options to keep tables available during alterations. -->
새 테이블에서는 즉시 완료되는 변경이라도 데이터베이스가 행을 다시 쓰거나 쓰기를 잠그면 사용량이 많은 프로덕션 테이블을 몇 분 동안 차단할 수 있습니다. 각 데이터베이스 엔진은 변경 중에도 테이블을 사용할 수 있도록 특정 옵션을 제공합니다.

<!-- On PostgreSQL, creating an index normally blocks writes to the table until the index finishes building. Chain `.online()` to emit `CREATE INDEX CONCURRENTLY` so writes can continue. Because PostgreSQL does not allow concurrent index creation inside a transaction, place it in a [non-transactional migration](migrations.md#running-a-migration-without-a-transaction) that accepts `&Connection`. Other databases ignore `.online()`: -->
PostgreSQL에서는 인덱스를 생성할 때 일반적으로 인덱스 빌드가 완료될 때까지 테이블에 대한 쓰기가 차단됩니다. 쓰기를 계속할 수 있도록 `.online()`을 체이닝하여 `CREATE INDEX CONCURRENTLY`를 출력합니다. PostgreSQL은 트랜잭션 내에서 동시 인덱스 생성을 허용하지 않으므로, `&Connection`을 받는 [non-transactional migration](migrations.md#running-a-migration-without-a-transaction)에 작성합니다. 다른 데이터베이스는 `.online()`을 무시합니다:

```rust
use laravel::db::Connection;

pub async fn migrate(db: &Connection) -> laravel::Result<()> {
    db.schema()
        .alter("users", |table| {
            table.index("last_seen_at").online();
        })
        .await
}
```

<!-- On MySQL and MariaDB, chaining `.instant()` adds, modifies, or drops a column by updating only table metadata without copying rows. Chaining `.lock(..)` on a column, index, or foreign key caps the locking level allowed for the statement: `Lock::None` permits concurrent reads and writes, while `Lock::Shared` permits concurrent reads. If the database cannot perform the operation under those constraints, the statement fails instead of copying or locking the table. Other databases ignore both options: -->
MySQL과 MariaDB에서는 `.instant()`을 체이닝하여 행을 복사하지 않고 테이블 메타데이터만 업데이트해 컬럼을 추가, 수정 또는 삭제합니다. 컬럼, 인덱스 또는 외래 키에 `.lock(..)`을 체이닝하면 해당 문에 허용되는 잠금 수준의 상한이 설정됩니다. `Lock::None`는 동시 읽기와 쓰기를 허용하고, `Lock::Shared`는 동시 읽기를 허용합니다. 데이터베이스가 이러한 제약 조건에서 작업을 수행할 수 없으면 테이블을 복사하거나 잠그는 대신 문이 실패합니다. 다른 데이터베이스는 두 옵션을 모두 무시합니다:

```rust
use laravel::db::schema::Lock;

tx.schema()
    .alter("orders", |table| {
        table.string("coupon").nullable().instant();
        table.index("coupon").lock(Lock::None);
    })
    .await?;
```

<a name="inspecting-the-schema"></a>
<!-- ## Inspecting the schema -->
## Inspecting the schema

<!-- You may inspect your database's existing tables, columns, and indexes from migrations or console commands: -->
마이그레이션이나 콘솔 명령어에서 기존 테이블, 컬럼, 인덱스를 검사할 수 있습니다.

```rust
if !tx.schema().has_table("flights").await? {
    // ...
}

if tx.schema().has_column("users", "email").await? {
    // ...
}
```

<!--
| Method | Returns |
| --- | --- |
| `has_table(table)` | Whether the table exists |
| `has_column(table, column)`, `has_columns(table, columns)` | Whether the table has the given column, or all of the given columns |
| `has_index(table, index)`, `has_unique(table, index)` | Whether the table has an index or unique index with that name or on those columns |
| `has_view(view)` | Whether the view exists |
| `tables()`, `views()`, `types()` | The database's tables, views, and PostgreSQL types |
| `columns(table)`, `indexes(table)`, `foreign_keys(table)` | The table's columns, indexes, and foreign keys |
-->
| 메서드 | 반환값 |
| --- | --- |
| `has_table(table)` | 테이블 존재 여부 |
| `has_column(table, column)`, `has_columns(table, columns)` | 테이블에 지정된 컬럼 또는 지정된 모든 컬럼이 있는지 여부 |
| `has_index(table, index)`, `has_unique(table, index)` | 테이블에 해당 이름의 인덱스나 고유 인덱스가 있거나 해당 컬럼에 대한 인덱스나 고유 인덱스가 있는지 여부 |
| `has_view(view)` | 뷰 존재 여부 |
| `tables()`, `views()`, `types()` | 데이터베이스의 테이블, 뷰, PostgreSQL 타입 |
| `columns(table)`, `indexes(table)`, `foreign_keys(table)` | 테이블의 컬럼, 인덱스, 외래 키 |

<!-- Column type names and default expressions are returned in each database engine's native format, so they vary across PostgreSQL, MySQL, MariaDB, and SQLite. -->
컬럼 타입 이름과 기본값 표현식은 각 엔진의 고유 형식으로 반환하므로 PostgreSQL, MySQL, MariaDB, SQLite마다 다릅니다.
