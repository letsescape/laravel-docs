<!-- # Database: Schema Builder -->
# Database: Schema Builder

<!--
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
-->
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

<!-- Each database spells `CREATE TABLE` and `ALTER TABLE` a little differently, so a table written in SQL for PostgreSQL may not run on the SQLite database your tests use. The schema builder lets you describe a table once in Rust, and Laravel writes the SQL for your connection's database, so the same code runs on PostgreSQL, MySQL, MariaDB, and SQLite. -->
데이터베이스마다 `CREATE TABLE` 및 `ALTER TABLE` 구문이 조금씩 다르므로, PostgreSQL용 SQL로 작성한 테이블은 테스트에서 사용하는 SQLite 데이터베이스에서 실행되지 않을 수 있습니다. 스키마 빌더를 사용하면 Rust로 테이블을 한 번만 정의하면 됩니다. Laravel이 연결된 데이터베이스에 맞는 SQL을 작성하므로 동일한 코드가 PostgreSQL, MySQL, MariaDB, SQLite에서 실행됩니다.

<!-- You'll use it in [migrations](migrations.md) most of the time. Call `schema()` on the migration's transaction, describe the change, then `.await` it: -->
대부분 [migrations](migrations.md)에서 사용하게 됩니다. 마이그레이션의 트랜잭션에서 `schema()`을 호출하고 변경 사항을 정의한 다음, `.await`로 실행하세요:

```rust
// database/migrations/2026_10_27_143000_create_posts_table.rs
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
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

<!-- The other examples on this page go in a migration's `migrate` function like this one, where `tx` is the migration's transaction. Each change runs when you `.await` it, so call `schema()` again for the next change: -->
이 페이지의 다른 예제도 이 예제처럼 마이그레이션의 `migrate` 함수에 작성하며, 여기서 `tx`는 마이그레이션의 트랜잭션입니다. 각 변경 사항은 `.await`할 때 실행되므로, 다음 변경을 위해 `schema()`을 다시 호출하세요:

```rust
tx.schema().drop_if_exists("drafts").await?;
tx.schema().rename("articles", "posts").await?;
```

<!-- To see the SQL a change would run, call `to_sql()` on it instead of awaiting it. -->
변경 시 실행될 SQL을 확인하려면 await하는 대신 해당 변경에 `to_sql()`을 호출하세요.

<a name="tables"></a>
<!-- ## Tables -->
## Tables

<a name="creating-tables"></a>
<!-- ### Creating tables -->
### Creating tables

<!-- `create` takes the table's name and a closure. The closure receives a `Blueprint`, and adds the table's columns, indexes, and constraints to it: -->
`create`는 테이블 이름과 클로저를 받습니다. 클로저는 `Blueprint`를 받아 여기에 테이블의 열, 인덱스, 제약 조건을 추가합니다:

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

<!-- To change a table that already exists, call `alter` with the same kind of closure. `alter` adds each column you define to the table, and methods such as `rename_column` and `drop_column` change what the table already has: -->
이미 존재하는 테이블을 변경하려면 같은 형태의 클로저로 `alter`를 호출하세요. `alter`는 정의한 각 열을 테이블에 추가하고, `rename_column` 및 `drop_column` 같은 메서드는 테이블의 기존 요소를 변경합니다:

```rust
tx.schema()
    .alter("users", |table| {
        table.integer("votes").default(0);
        table.rename_column("bio", "about");
        table.drop_column("legacy_flags");
    })
    .await?;
```

<!-- SQLite can't make some changes in place, such as changing a column or adding a foreign key. For those, Laravel rebuilds the table for you, with its rows and indexes. -->
SQLite는 열 변경이나 외래 키 추가와 같은 일부 변경을 테이블에 직접 적용할 수 없습니다. 이러한 경우 Laravel이 행과 인덱스를 포함해 테이블을 재구성해 줍니다.

<a name="renaming-and-dropping-tables"></a>
<!-- ### Renaming and dropping tables -->
### Renaming and dropping tables

<!-- `rename` gives a table a new name, and `drop` deletes it with its rows: -->
`rename`는 테이블에 새 이름을 지정하고, `drop`는 테이블을 해당 행과 함께 삭제합니다:

```rust
tx.schema().rename("posts", "articles").await?;
tx.schema().drop("articles").await?;
tx.schema().drop_if_exists("drafts").await?;
```

<!-- `drop` fails when the table doesn't exist, and `drop_if_exists` doesn't. A renamed table's indexes and foreign keys keep the names they had, such as `posts_user_id_foreign`, so drop them by those names afterward. -->
테이블이 존재하지 않으면 `drop`는 실패하지만, `drop_if_exists`는 실패하지 않습니다. 이름이 변경된 테이블의 인덱스와 외래 키는 `posts_user_id_foreign`와 같은 기존 이름을 유지하므로, 이후에는 해당 이름으로 삭제하세요.

<a name="table-options"></a>
<!-- ### Table options -->
### Table options

<!-- You may set these options in `create`. MySQL and MariaDB use all of them, and other databases ignore the options they don't support: -->
`create`에서 다음 옵션을 설정할 수 있습니다. MySQL과 MariaDB는 이 옵션을 모두 사용하며, 다른 데이터베이스는 지원하지 않는 옵션을 무시합니다:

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
| `table.temporary()` | 이 데이터베이스 세션에서만 볼 수 있는 임시 테이블을 생성합니다 |
| `table.engine("InnoDB")` | MySQL 및 MariaDB의 스토리지 엔진을 설정합니다 |
| `table.charset("utf8mb4")` | MySQL 및 MariaDB의 기본 문자 집합을 설정합니다 |
| `table.collation("utf8mb4_unicode_ci")` | MySQL 및 MariaDB의 기본 콜레이션을 설정합니다 |
| `table.comment("Blog posts")` | PostgreSQL, MySQL 및 MariaDB에서 주석을 추가합니다. `alter`에서도 작동합니다 |

<a name="columns"></a>
<!-- ## Columns -->
## Columns

<a name="column-types"></a>
<!-- ### Column types -->
### Column types

<!-- Each column type is a blueprint method that takes the column's name: -->
각 컬럼 타입은 컬럼 이름을 인수로 받는 블루프린트 메서드입니다:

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
| `enumeration(name, ["draft", "published"])` | Text that must be one of the values |
| `set(name, values)` | A MySQL and MariaDB `set` |
| `json`, `jsonb` | A JSON document. Only PostgreSQL distinguishes `jsonb` |
| `date`, `time`, `time_tz`, `date_time`, `date_time_tz`, `timestamp`, `timestamp_tz` | Dates and times. Only PostgreSQL stores the time zone of the `_tz` types |
| `timestamps()`, `timestamps_tz()` | Nullable `created_at` and `updated_at` columns |
| `soft_deletes()`, `soft_deletes_tz()` | A nullable `deleted_at` column |
| `year` | A year |
| `binary` | Binary data |
| `uuid`, `ulid` | A UUID or ULID |
| `foreign_id`, `foreign_uuid`, `foreign_ulid` | A key of another table, ready for [a foreign key](#foreign-keys) |
| `ip_address`, `mac_address` | A network address, stored as text |
| `geometry`, `geography` | A spatial value. PostgreSQL needs the PostGIS extension |
| `vector(name, dimensions)` | An embedding. See [Vector columns](#vector-columns) |
| `morphs`, `uuid_morphs`, `ulid_morphs`, and their `nullable_` forms | `{name}_type` and `{name}_id` columns with an index on both |
| `remember_token()` | A nullable `remember_token` of 100 characters |
-->
| 메서드 | 열 |
| --- | --- |
| `id()` | 이름이 `id`인 자동 증가 큰 정수 기본 키 |
| `increments`, `big_increments`, `medium_increments`, `small_increments`, `tiny_increments` | 해당 크기의 자동 증가 정수 기본 키 |
| `integer`, `big_integer`, `medium_integer`, `small_integer`, `tiny_integer` | 해당 크기의 정수 |
| `float`, `double` | 부동소수점 숫자 |
| `decimal(name, total, places)` | 전체 `total`자리 중 소수점 이하가 `places`자리인 정확한 십진수 |
| `boolean` | 불리언 |
| `char`, `string` | 최대 255자의 텍스트. `.length(n)`으로 다른 길이 설정 |
| `tiny_text`, `text`, `medium_text`, `long_text` | 더 긴 텍스트. MySQL과 MariaDB만 크기를 구분함 |
| `enumeration(name, ["draft", "published"])` | 지정된 값 중 하나여야 하는 텍스트 |
| `set(name, values)` | MySQL 및 MariaDB의 `set` |
| `json`, `jsonb` | JSON 문서. PostgreSQL만 `jsonb`를 구분함 |
| `date`, `time`, `time_tz`, `date_time`, `date_time_tz`, `timestamp`, `timestamp_tz` | 날짜와 시간. PostgreSQL만 `_tz` 타입의 시간대를 저장합니다 |
| `timestamps()`, `timestamps_tz()` | NULL을 허용하는 `created_at` 및 `updated_at` 열 |
| `soft_deletes()`, `soft_deletes_tz()` | null을 허용하는 `deleted_at` 컬럼 |
| `year` | 연도 |
| `binary` | 바이너리 데이터 |
| `uuid`, `ulid` | UUID 또는 ULID |
| `foreign_id`, `foreign_uuid`, `foreign_ulid` | [a foreign key](#foreign-keys)에 사용할 수 있는 다른 테이블의 키 |
| `ip_address`, `mac_address` | 텍스트로 저장되는 네트워크 주소 |
| `geometry`, `geography` | 공간 값. PostgreSQL에는 PostGIS 확장이 필요함 |
| `vector(name, dimensions)` | 임베딩. [Vector columns](#vector-columns) 참조 |
| `morphs`, `uuid_morphs`, `ulid_morphs` 및 각각의 `nullable_` 형식 | 두 열 모두에 인덱스가 있는 `{name}_type` 및 `{name}_id` 열 |
| `remember_token()` | NULL을 허용하는 100자 길이의 `remember_token` |

<!-- Each column reads into the same Rust type on every database, in a [model](models.md) or a [`FromRow`](database.md#mapping-rows-to-structs) field: -->
각 컬럼은 모든 데이터베이스에서 [model](models.md) 또는 [`FromRow`](database.md#mapping-rows-to-structs) 필드의 동일한 Rust 타입으로 읽힙니다:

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
| `timestamps()`, `soft_deletes()`, and the other date and time types | `laravel::time::Timestamp`, or `civil::DateTime` for a wall-clock time |
| `year` | `i32` |
| `binary` | `Vec<u8>` |
| `uuid`, `foreign_uuid` | `laravel::str::Uuid` |
| `ulid`, `foreign_ulid` | `laravel::str::Ulid` |
| `ip_address` | `std::net::IpAddr` |
| `vector` | `laravel::db::Vector` |
-->
| 열 | Rust 타입 |
| --- | --- |
| `id`, `foreign_id` 및 정수형 | `i64` 또는 `i32` 같은 더 작은 정수형 |
| `float`, `double` | `f64` |
| `decimal` | `laravel::numeric::Decimal` |
| `boolean` | `bool` |
| `char`, `string`, 텍스트 타입, `enumeration`, `set` 및 `mac_address` | `String` |
| `json`, `jsonb` | `serde_json::Value` 또는 `db::Json<T>`의 사용자 정의 타입 |
| `date` | `laravel::time::civil::Date` |
| `time`, `time_tz` | `laravel::time::civil::Time` |
| `timestamps()`, `soft_deletes()` 및 기타 날짜와 시간 타입 | `laravel::time::Timestamp` 또는 벽시계 시간의 경우 `civil::DateTime` |
| `year` | `i32` |
| `binary` | `Vec<u8>` |
| `uuid`, `foreign_uuid` | `laravel::str::Uuid` |
| `ulid`, `foreign_ulid` | `laravel::str::Ulid` |
| `ip_address` | `std::net::IpAddr` |
| `vector` | `laravel::db::Vector` |

<!-- A nullable column reads into an `Option` of its type. -->
NULL을 허용하는 컬럼은 해당 타입의 `Option`으로 읽힙니다.

<a name="column-modifiers"></a>
<!-- ### Column modifiers -->
### Column modifiers

<!-- Columns are `not null` unless you say otherwise. Modifiers chain onto a column to change it: -->
별도로 지정하지 않으면 컬럼은 `not null`입니다. 컬럼에 수정자를 체이닝하여 변경할 수 있습니다:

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
| `.default(value)` | Sets the value an insert gets when it doesn't set the column. See [Defaults](#defaults) |
| `.use_current()` | Defaults a date or time column to the current time |
| `.use_current_on_update()` | On MySQL and MariaDB, sets a timestamp to the current time whenever its row changes |
| `.stored_as(expr)`, `.virtual_as(expr)` | Generates the column. See [Generated columns](#generated-columns) |
| `.unsigned()` | Makes an integer unsigned on MySQL and MariaDB |
| `.auto_increment()` | Makes an integer auto-incrementing, which also makes it the primary key |
| `.starting_value(1000)` | Sets the first value of an auto-incrementing column on PostgreSQL, MySQL, and MariaDB |
| `.length(n)` | Sets the length of a `string`, `char`, or `binary` column |
| `.precision(n)` | Sets the fractional digits of seconds a time column keeps, or the bits of a float |
| `.comment(text)` | Adds a comment on PostgreSQL, MySQL, and MariaDB |
| `.charset(name)`, `.collation(name)` | Sets a text column's character set on MySQL and MariaDB, or its collation |
| `.after(column)`, `.first()` | Places a new column on MySQL and MariaDB |
| `.invisible()` | Leaves the column out of `select *` on MySQL and MariaDB |
| `.instant()`, `.lock(Lock::None)` | On MySQL and MariaDB, adds or changes the column without copying the table, or without blocking writes. See [Changing large tables](#changing-large-tables) |
| `.primary()`, `.unique()`, `.index()`, `.full_text()`, `.spatial_index()` | Adds an index on the column. See [Indexes](#indexes) |
-->
| 수정자 | 효과 |
| --- | --- |
| `.nullable()` | NULL 허용 |
| `.default(value)` | 삽입 시 열 값을 지정하지 않으면 사용할 값을 설정합니다. [Defaults](#defaults) 참조 |
| `.use_current()` | 날짜 또는 시간 컬럼의 기본값을 현재 시간으로 설정 |
| `.use_current_on_update()` | MySQL과 MariaDB에서 해당 행이 변경될 때마다 타임스탬프를 현재 시간으로 설정합니다 |
| `.stored_as(expr)`, `.virtual_as(expr)` | 열을 생성합니다. [Generated columns](#generated-columns) 참조 |
| `.unsigned()` | MySQL 및 MariaDB에서 정수를 부호 없는 정수로 만듭니다 |
| `.auto_increment()` | 정수를 자동 증가하도록 설정하며, 동시에 기본 키로 지정합니다 |
| `.starting_value(1000)` | PostgreSQL, MySQL 및 MariaDB에서 자동 증가 컬럼의 첫 번째 값을 설정합니다 |
| `.length(n)` | `string`, `char` 또는 `binary` 컬럼의 길이를 설정합니다 |
| `.precision(n)` | 시간 컬럼이 유지하는 초의 소수 자릿수 또는 부동소수점의 비트 수를 설정합니다 |
| `.comment(text)` | PostgreSQL, MySQL 및 MariaDB에서 주석을 추가합니다 |
| `.charset(name)`, `.collation(name)` | MySQL과 MariaDB에서 텍스트 컬럼의 문자 집합 또는 콜레이션을 설정합니다 |
| `.after(column)`, `.first()` | MySQL 및 MariaDB에서 새 열의 위치를 지정합니다 |
| `.invisible()` | MySQL 및 MariaDB에서 `select *`에 해당 컬럼을 포함하지 않음 |
| `.instant()`, `.lock(Lock::None)` | MySQL과 MariaDB에서 테이블을 복사하지 않거나 쓰기를 차단하지 않고 열을 추가하거나 변경합니다. [Changing large tables](#changing-large-tables) 참조 |
| `.primary()`, `.unique()`, `.index()`, `.full_text()`, `.spatial_index()` | 컬럼에 인덱스를 추가합니다. [Indexes](#indexes) 참조 |

<!-- To place several new columns after one column on MySQL and MariaDB, add them in `table.after(column, |table| { .. })`. Each one follows the one before it: -->
MySQL과 MariaDB에서 여러 새 열을 한 열 뒤에 배치하려면 `table.after(column, |table| { .. })` 안에 추가하세요. 각 열은 바로 앞에 추가한 열 뒤에 배치됩니다:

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

<!-- A default fills a column when an insert leaves it out. `.default` takes a value or an expression. A value, such as `0`, `false`, or `"draft"`, becomes a literal that Laravel escapes for each database. Laravel copies an expression from `db::raw!` into the SQL as you wrote it, so write one that runs on each of your databases: -->
기본값은 삽입 시 열이 생략되면 해당 열을 채웁니다. `.default`는 값이나 표현식을 받습니다. `0`, `false` 또는 `"draft"` 같은 값은 Laravel이 각 데이터베이스에 맞게 이스케이프하는 리터럴이 됩니다. Laravel은 `db::raw!`의 표현식을 작성한 그대로 SQL에 복사하므로 사용하는 모든 데이터베이스에서 실행되는 표현식을 작성하세요:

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
모델의 필드에 [`#[default]`](models.md#table-and-column-names)를 지정하면 모델이 해당 열의 데이터베이스 기본값을 읽습니다.

<a name="generated-columns"></a>
<!-- ### Generated columns -->
### Generated columns

<!-- A generated column computes its value from other columns. Pass an expression built with `col`: -->
생성 열은 다른 열을 기반으로 값을 계산합니다. `col`로 만든 표현식을 전달하세요:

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

<!-- `stored_as` computes the value when you write the row and stores it. `virtual_as` computes it each time you read the column, and needs version 18 or later on PostgreSQL. -->
`stored_as`는 행을 쓸 때 값을 계산하고 저장합니다. `virtual_as`는 열을 읽을 때마다 값을 계산하며, PostgreSQL에서는 18 이상의 버전이 필요합니다.

<a name="changing-columns"></a>
<!-- ### Changing columns -->
### Changing columns

<!-- To change an existing column, define it again in `alter` and end with `.change()`: -->
기존 열을 변경하려면 `alter`에서 다시 정의하고 `.change()`로 끝내세요:

```rust
tx.schema()
    .alter("users", |table| {
        table.string("name").length(100).nullable().change();
    })
    .await?;
```

<!-- The new definition replaces the old one, so list every modifier the column should keep. A `nullable` column that you don't mark `nullable` again becomes `not null`. -->
새 정의가 기존 정의를 대체하므로 열에 유지할 모든 수정자를 나열하세요. `nullable` 열에 `nullable`를 다시 지정하지 않으면 `not null`이 됩니다.

<!-- When the type changes on PostgreSQL, `.using` converts the existing values: -->
PostgreSQL에서 타입이 변경되면 `.using`가 기존 값을 변환합니다:

```rust
use laravel::db;

table.date("birthday").change().using(db::raw!("birthday::date"));
```

<a name="renaming-and-dropping-columns"></a>
<!-- ### Renaming and dropping columns -->
### Renaming and dropping columns

<!-- Rename and drop columns in `alter`: -->
`alter`에서 컬럼 이름을 변경하고 컬럼을 삭제합니다:

```rust
tx.schema()
    .alter("users", |table| {
        table.rename_column("bio", "about");
        table.drop_column(["legacy_flags", "legacy_notes"]);
    })
    .await?;
```

<!-- `drop_column` takes one name or a list, and drops the indexes on those columns too. `drop_timestamps`, `drop_soft_deletes`, `drop_remember_token`, and `drop_morphs` drop the columns their counterparts add. -->
`drop_column`는 이름 하나 또는 목록을 받아 해당 컬럼의 인덱스도 함께 삭제합니다. `drop_timestamps`, `drop_soft_deletes`, `drop_remember_token`, `drop_morphs`는 각각 대응하는 메서드가 추가하는 컬럼을 삭제합니다.

<a name="indexes"></a>
<!-- ## Indexes -->
## Indexes

<a name="creating-indexes"></a>
<!-- ### Creating indexes -->
### Creating indexes

<!-- An index lets the database find rows without reading the whole table, and a unique index also refuses a second row with the same value. Add an index on one column with a modifier, or on several columns with a blueprint method: -->
인덱스를 사용하면 데이터베이스가 테이블 전체를 읽지 않고도 행을 찾을 수 있으며, 고유 인덱스는 동일한 값을 가진 두 번째 행도 허용하지 않습니다. 수정자로 단일 컬럼에 인덱스를 추가하거나, 블루프린트 메서드로 여러 컬럼에 인덱스를 추가합니다:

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
| `vector_index(column)` | A cosine-distance index. See [Vector columns](#vector-columns) |
-->
| 메서드 | 인덱스 |
| --- | --- |
| `primary(columns)` | 기본 키 |
| `unique(columns)` | 고유 인덱스 |
| `index(columns)` | 인덱스 |
| `full_text(columns)` | PostgreSQL, MySQL 및 MariaDB에서 [`db::search`](queries.md#full-text-search)에 대한 전문 검색 인덱스 |
| `spatial_index(columns)` | 공간 인덱스, SQLite 제외 |
| `vector_index(column)` | 코사인 거리 인덱스. [Vector columns](#vector-columns) 참조 |

<!-- Laravel names an index `{table}_{columns}_{kind}`, such as `users_email_unique` or `users_team_id_created_at_index`. Give it another name with `.name(..)`: -->
Laravel은 인덱스 이름을 `{table}_{columns}_{kind}` 형식으로 지정합니다. 예를 들면 `users_email_unique` 또는 `users_team_id_created_at_index`입니다. `.name(..)`로 다른 이름을 지정할 수 있습니다:

```rust
table.unique(["team_id", "email"]).name("users_team_email_unique");
```

<!-- `.algorithm(..)` picks the kind of index, such as `gin` for a PostgreSQL `jsonb` column: -->
`.algorithm(..)`는 인덱스 종류를 선택합니다. 예를 들어 PostgreSQL의 `jsonb` 컬럼에는 `gin`을 사용할 수 있습니다:

```rust
table.index("attributes").algorithm("gin");
```

<!-- A full-text index on PostgreSQL uses the `english` text search configuration. To use another, set it with `.language("simple")`, and pass the same one to the search, so searches use the index. -->
PostgreSQL의 전문 검색 인덱스는 `english` 텍스트 검색 구성을 사용합니다. 다른 구성을 사용하려면 `.language("simple")`로 설정하고 검색에도 동일한 구성을 전달하여 검색 시 인덱스를 사용하도록 하세요.

<a name="renaming-and-dropping-indexes"></a>
<!-- ### Renaming and dropping indexes -->
### Renaming and dropping indexes

<!-- Drop an index by its name, or pass its columns as a list to drop the index with the conventional name: -->
이름으로 인덱스를 삭제하거나, 컬럼 목록을 전달하여 명명 규칙에 따른 이름의 인덱스를 삭제할 수 있습니다:

```rust
tx.schema()
    .alter("users", |table| {
        table.drop_unique(["email"]);
        table.drop_index("users_team_id_created_at_index");
        table.rename_index("users_name_index", "users_display_name_index");
    })
    .await?;
```

<!-- The drop methods are `drop_unique`, `drop_index`, `drop_full_text`, `drop_spatial_index`, and `drop_vector_index`. `drop_primary()` takes no arguments, because a table has only one primary key. -->
삭제 메서드는 `drop_unique`, `drop_index`, `drop_full_text`, `drop_spatial_index`, `drop_vector_index`입니다. 테이블에는 기본 키가 하나만 있으므로 `drop_primary()`는 인수를 받지 않습니다.

<a name="foreign-keys"></a>
<!-- ## Foreign keys -->
## Foreign keys

<!-- A foreign key makes the database check that a row's key refers to a row that exists. `constrained` adds one to a key column, and finds the table from the column's name, so `user_id` references `id` on `users`: -->
외래 키는 행의 키가 존재하는 행을 참조하는지 데이터베이스에서 확인하도록 합니다. `constrained`는 키 컬럼에 외래 키를 추가하고 컬럼 이름에서 테이블을 찾으므로, `user_id`은 `users`의 `id`를 참조합니다:

```rust
tx.schema()
    .create("posts", |table| {
        table.id();
        table.foreign_id("user_id").constrained().cascade_on_delete();
    })
    .await?;
```

<!-- `references` names the table instead, and `.column(..)` references a column other than `id`. `foreign` takes several columns and names the columns they reference. Chain column modifiers such as `.nullable()` before `constrained` or `references`, which return the foreign key rather than the column: -->
`references`는 테이블 이름을 직접 지정하며, `.column(..)`는 `id` 이외의 컬럼을 참조합니다. `foreign`는 여러 컬럼을 받고 해당 컬럼들이 참조하는 컬럼의 이름을 지정합니다. `constrained` 또는 `references`는 컬럼 대신 외래 키를 반환하므로, `.nullable()`와 같은 컬럼 수정자는 그 앞에 연결하세요:

```rust
table.foreign_id("author_id").nullable().references("users").null_on_delete();
table.foreign_uuid("team_uuid").references("teams").column("uuid");
table.foreign(["order_number"]).references("orders", ["number"]).cascade_on_update();
```

<!-- These methods choose what happens when the referenced row is deleted or its key changes: -->
다음 메서드는 참조되는 행이 삭제되거나 해당 행의 키가 변경될 때 수행할 동작을 선택합니다:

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
| `cascade_on_delete()`, `cascade_on_update()` | 행을 삭제하거나 해당 행의 키를 변경합니다 |
| `restrict_on_delete()`, `restrict_on_update()` | 변경을 거부함 |
| `null_on_delete()`, `null_on_update()` | 키를 NULL로 설정 |
| `no_action_on_delete()`, `no_action_on_update()` | 변경을 거부하며, 명령문이 끝날 때 검사함 |

<!-- Laravel names a foreign key `{table}_{columns}_foreign`, such as `posts_user_id_foreign`. Give it another name with `.name(..)`. Drop it by its name or by its columns. `drop_constrained_foreign_id` drops the foreign key, then the column: -->
Laravel은 외래 키 이름을 `{table}_{columns}_foreign` 형식으로 지정합니다. 예를 들면 `posts_user_id_foreign`입니다. `.name(..)`로 다른 이름을 지정할 수 있습니다. 이름이나 열을 기준으로 외래 키를 삭제할 수 있습니다. `drop_constrained_foreign_id`는 외래 키를 삭제한 다음 열을 삭제합니다:

```rust
table.drop_foreign("posts_user_id_foreign");
table.drop_foreign(["user_id"]);
table.drop_constrained_foreign_id("author_id");
```

<a name="turning-foreign-key-checks-off"></a>
<!-- ### Turning foreign key checks off -->
### Turning foreign key checks off

<!-- When you truncate or seed tables, foreign keys can force an awkward order. `without_foreign_key_constraints` runs your work in a transaction with the checks off, and turns them back on when the transaction ends, even if the work fails. Call it on a connection's schema, such as in a seeder or a console command: -->
테이블을 비우거나 시드 데이터를 넣을 때 외래 키 때문에 번거로운 순서를 따라야 할 수 있습니다. `without_foreign_key_constraints`는 검사를 끈 상태로 트랜잭션에서 작업을 실행하고, 작업이 실패하더라도 트랜잭션이 끝나면 검사를 다시 켭니다. 시더나 콘솔 명령 등에서 연결의 스키마에 대해 호출하세요:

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

<!-- On PostgreSQL and SQLite, leave every reference valid by the time the work ends. SQLite checks every reference before the commit. PostgreSQL can't turn checks off, so it delays only the checks of foreign keys created with `.deferrable()` until the commit. -->
PostgreSQL과 SQLite에서는 작업이 끝날 때까지 모든 참조가 유효한 상태가 되도록 해야 합니다. SQLite는 커밋 전에 모든 참조를 검사합니다. PostgreSQL은 검사를 끌 수 없으므로 `.deferrable()`로 생성한 외래 키의 검사만 커밋 시점까지 지연합니다.

<a name="check-constraints"></a>
<!-- ## Check constraints -->
## Check constraints

<!-- A check constraint is a condition every row must meet, such as a price that's never negative. The database refuses an insert or an update that breaks it. Write the condition as a [query builder condition](queries.md#conditions): -->
체크 제약 조건은 가격이 음수가 아니어야 한다는 조건처럼 모든 행이 충족해야 하는 조건입니다. 데이터베이스는 이 조건을 위반하는 삽입이나 업데이트를 거부합니다. 조건을 [query builder condition](queries.md#conditions)로 작성하세요:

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

<!-- Drop a check with `table.drop_check("products_price_check")`. -->
`table.drop_check("products_price_check")`로 체크 제약 조건을 삭제하세요.

<a name="vector-columns"></a>
<!-- ## Vector columns -->
## Vector columns

<!-- A vector column stores an embedding for [vector similarity](queries.md#vector-similarity) search. Vector columns work on PostgreSQL with the pgvector extension, and on MariaDB 11.7 or later. `ensure_vector_extension` installs pgvector on PostgreSQL if it's missing: -->
벡터 열은 [vector similarity](queries.md#vector-similarity) 검색을 위한 임베딩을 저장합니다. 벡터 열은 pgvector 확장을 사용하는 PostgreSQL과 MariaDB 11.7 이상에서 작동합니다. `ensure_vector_extension`는 PostgreSQL에 pgvector가 없으면 설치합니다:

```rust
tx.schema().ensure_vector_extension().await?;

tx.schema()
    .create("documents", |table| {
        table.id();
        table.text("body");
        table.vector("embedding", 1536).index();
    })
    .await?;
```

<!-- `.index()` on a vector column adds a cosine-distance index, as `vector_index` does. MariaDB can index only one vector column per table, and only a `not null` one. -->
벡터 열의 `.index()`는 `vector_index`와 마찬가지로 코사인 거리 인덱스를 추가합니다. MariaDB는 테이블당 벡터 열 하나에만 인덱스를 생성할 수 있으며, 해당 열은 `not null`여야 합니다.

<a name="changing-large-tables"></a>
<!-- ## Changing large tables -->
## Changing large tables

<!-- A change that's instant on a new table can block a busy production table for minutes, because the database may copy every row or block writes until the change finishes. Each database has its own way to keep the table available. -->
새 테이블에서는 즉시 완료되는 변경도 사용량이 많은 프로덕션 테이블에서는 몇 분 동안 작업을 차단할 수 있습니다. 데이터베이스가 모든 행을 복사하거나 변경이 끝날 때까지 쓰기를 차단할 수 있기 때문입니다. 각 데이터베이스에는 테이블을 계속 사용할 수 있도록 하는 고유한 방법이 있습니다.

<!-- On PostgreSQL, building an index blocks writes to the table until the index is built. `.online()` builds it `concurrently`, so writes continue. PostgreSQL can't build an index that way inside a transaction, so put it in a [migration without one](migrations.md#running-a-migration-without-a-transaction), which takes the connection as `db`. Other databases ignore `.online()`: -->
PostgreSQL에서 인덱스를 생성하면 생성이 완료될 때까지 테이블에 대한 쓰기가 차단됩니다. `.online()`는 인덱스를 `concurrently` 방식으로 생성하므로 쓰기가 계속됩니다. PostgreSQL은 트랜잭션 내에서 이 방식으로 인덱스를 생성할 수 없으므로, 연결을 `db`로 받는 [migration without one](migrations.md#running-a-migration-without-a-transaction)에 넣으세요. 다른 데이터베이스는 `.online()`를 무시합니다:

```rust
use laravel::db::AnyConnection;

pub async fn migrate(db: &AnyConnection) -> laravel::Result<()> {
    db.schema()
        .alter("users", |table| {
            table.index("last_seen_at").online();
        })
        .await
}
```

<!-- On MySQL and MariaDB, `.instant()` adds, changes, or drops a column by updating only the table's metadata, without copying its rows. `.lock(..)` on a column, an index, or a foreign key limits what the change may block: `Lock::None` keeps reads and writes going, and `Lock::Shared` keeps reads going. If the database can't make the change that way, the statement fails instead of copying or locking the table. Other databases ignore both options: -->
MySQL과 MariaDB에서 `.instant()`는 행을 복사하지 않고 테이블의 메타데이터만 업데이트하여 열을 추가, 변경 또는 삭제합니다. 열, 인덱스 또는 외래 키에 지정하는 `.lock(..)`는 변경 작업이 차단할 수 있는 작업을 제한합니다. `Lock::None`는 읽기와 쓰기를 계속 허용하고, `Lock::Shared`는 읽기를 계속 허용합니다. 데이터베이스가 해당 방식으로 변경할 수 없으면 테이블을 복사하거나 잠그는 대신 해당 구문이 실패합니다. 다른 데이터베이스는 두 옵션을 모두 무시합니다:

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

<!-- Sometimes a migration or a command needs to know what's already there. These methods read the database's current schema: -->
마이그레이션이나 명령에서 이미 무엇이 있는지 알아야 할 때가 있습니다. 다음 메서드는 데이터베이스의 현재 스키마를 읽습니다:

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
| `has_column(table, column)`, `has_columns(table, columns)` | Whether the table has the column, or every one of the columns |
| `has_index(table, index)`, `has_unique(table, index)` | Whether the table has an index, or a unique index, with that name or on those columns |
| `has_view(view)` | Whether the view exists |
| `tables()`, `views()`, `types()` | The database's tables, views, and PostgreSQL types |
| `columns(table)`, `indexes(table)`, `foreign_keys(table)` | The table's columns, indexes, and foreign keys |
-->
| 메서드 | 반환값 |
| --- | --- |
| `has_table(table)` | 테이블 존재 여부 |
| `has_column(table, column)`, `has_columns(table, columns)` | 테이블에 해당 열 또는 지정된 모든 열이 있는지 여부 |
| `has_index(table, index)`, `has_unique(table, index)` | 테이블에 해당 이름을 가진 인덱스 또는 고유 인덱스가 있거나, 해당 열에 대한 인덱스 또는 고유 인덱스가 있는지 여부 |
| `has_view(view)` | 뷰의 존재 여부 |
| `tables()`, `views()`, `types()` | 데이터베이스의 테이블, 뷰 및 PostgreSQL 타입 |
| `columns(table)`, `indexes(table)`, `foreign_keys(table)` | 테이블의 열, 인덱스 및 외래 키 |

<!-- Types and defaults come back as each database reports them, so they differ between databases. -->
타입과 기본값은 각 데이터베이스가 보고하는 그대로 반환되므로 데이터베이스마다 다릅니다.
