<!-- # Database: schema builder -->
# Database: schema builder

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

<!-- Each database spells `CREATE TABLE` and `ALTER TABLE` a little differently, so a table written in SQL for PostgreSQL may not run on the SQLite database on a teammate's laptop. Laravel's schema builder lets you describe your tables, columns, and indexes once in Go. Laravel then writes the SQL for your database, so the same code runs on PostgreSQL, MySQL, MariaDB, and SQLite. -->
데이터베이스마다 `CREATE TABLE`와 `ALTER TABLE`의 구문이 조금씩 다르므로, PostgreSQL용 SQL로 작성한 테이블은 팀원의 노트북에 있는 SQLite 데이터베이스에서 실행되지 않을 수 있습니다. Laravel의 스키마 빌더를 사용하면 테이블, 컬럼, 인덱스를 Go로 한 번만 정의하면 됩니다. 그러면 Laravel이 해당 데이터베이스에 맞는 SQL을 작성하므로 동일한 코드가 PostgreSQL, MySQL, MariaDB, SQLite에서 실행됩니다.

<!-- You'll use the schema builder in [migrations](migrations.md) most of the time. The functions of the `schema` package change the tables of the database that `ctx` runs on, which in a migration is the migration's transaction. For example, this migration passes `schema.Create` a function that describes a `posts` table: -->
스키마 빌더는 대부분 [migrations](migrations.md)에서 사용하게 됩니다. `schema` 패키지의 함수는 `ctx`가 실행되는 데이터베이스의 테이블을 변경하며, 마이그레이션에서는 마이그레이션의 트랜잭션에서 실행됩니다. 예를 들어, 다음 마이그레이션은 `posts` 테이블을 정의하는 함수를 `schema.Create`에 전달합니다:

```go
// database/migrations/2026_11_10_120000_create_posts_table.go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
)

func createPostsTable(ctx context.Context) error {
	return schema.Create(ctx, "posts", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.String("title")
		table.String("slug").Unique()
		table.Text("body").Nullable()
		table.Timestamp("published_at").Nullable()
		table.Timestamps()

		table.Index("user_id", "published_at")
	})
}
```

<!-- Each function in the `schema` package runs its change as soon as you call it and returns an error, so a migration that makes several changes checks each error before it makes the next change: -->
`schema` 패키지의 각 함수는 호출하는 즉시 변경 사항을 실행하고 오류를 반환하므로, 여러 변경을 수행하는 마이그레이션은 다음 변경을 수행하기 전에 각 오류를 확인합니다:

```go
if err := schema.DropIfExists(ctx, "drafts"); err != nil {
	return err
}

return schema.Rename(ctx, "articles", "posts")
```

<a name="tables"></a>
<!-- ## Tables -->
## Tables

<a name="creating-tables"></a>
<!-- ### Creating tables -->
### Creating tables

<!-- To create a new table, pass `schema.Create` the table's name and a function. The function receives a `*schema.Blueprint`, and you add the table's columns, indexes, and foreign keys to the blueprint: -->
새 테이블을 만들려면 `schema.Create`에 테이블 이름과 함수를 전달합니다. 이 함수는 `*schema.Blueprint`를 받으며, 이 블루프린트에 테이블의 컬럼, 인덱스, 외래 키를 추가합니다:

```go
return schema.Create(ctx, "flights", func(table *schema.Blueprint) {
	table.ID()
	table.String("name")
	table.String("airline")
	table.Timestamps()
})
```

<a name="changing-tables"></a>
<!-- ### Changing tables -->
### Changing tables

<!-- To change a table that already exists, call `schema.Alter` with the same kind of function. `Alter` adds each column you define to the table, while methods such as `RenameColumn` and `DropColumn` change the columns the table already has: -->
기존 테이블을 변경하려면 같은 형식의 함수를 전달하여 `schema.Alter`를 호출합니다. `Alter`는 정의한 각 컬럼을 테이블에 추가하고, `RenameColumn`와 `DropColumn` 같은 메서드는 테이블의 기존 컬럼을 변경합니다:

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.Integer("votes").Default(0)
	table.RenameColumn("bio", "about")
	table.DropColumn("legacy_flags")
})
```

<!-- SQLite can't change a column, drop a column, or add a foreign key in place. For those changes, Laravel rebuilds the table and copies its rows for you. Make these changes in a [migration](migrations.md), so SQLite can rebuild a table that other tables refer to. -->
SQLite는 테이블을 그대로 둔 채 컬럼을 변경하거나 삭제하거나 외래 키를 추가할 수 없습니다. 이러한 변경의 경우 Laravel이 테이블을 다시 만들고 행을 복사해 줍니다. SQLite가 다른 테이블에서 참조하는 테이블을 다시 만들 수 있도록 [migration](migrations.md)에서 이러한 변경을 수행하세요.

<a name="renaming-and-dropping-tables"></a>
<!-- ### Renaming and dropping tables -->
### Renaming and dropping tables

<!-- To give a table a new name, call `schema.Rename`. To delete a table and its rows, call `schema.Drop` or `schema.DropIfExists`: -->
테이블의 이름을 바꾸려면 `schema.Rename`를 호출합니다. 테이블과 해당 행을 삭제하려면 `schema.Drop` 또는 `schema.DropIfExists`를 호출합니다:

```go
if err := schema.Rename(ctx, "articles", "posts"); err != nil {
	return err
}

return schema.Drop(ctx, "legacy_posts")
```

<!-- `Drop` returns an error when the table doesn't exist, and `DropIfExists` doesn't. Renaming a table doesn't rename its indexes or foreign keys, so a later migration drops them by their old names, such as `articles_user_id_foreign`. -->
테이블이 존재하지 않으면 `Drop`은 오류를 반환하지만, `DropIfExists`은 오류를 반환하지 않습니다. 테이블 이름을 변경해도 해당 테이블의 인덱스나 외래 키 이름은 변경되지 않으므로, 이후 마이그레이션에서는 `articles_user_id_foreign`과 같은 기존 이름으로 이를 삭제합니다.

<a name="table-options"></a>
<!-- ### Table options -->
### Table options

<!-- You may set these options on the blueprint in `Create`. MySQL and MariaDB use all of them, and other databases ignore the options they don't support: -->
`Create`의 블루프린트에서 다음 옵션을 설정할 수 있습니다. MySQL과 MariaDB는 이 옵션을 모두 사용하며, 다른 데이터베이스는 지원하지 않는 옵션을 무시합니다:

<!--
| Method | Effect |
| --- | --- |
| `table.Temporary()` | Creates a temporary table, which only this database session sees |
| `table.Engine("InnoDB")` | Sets the MySQL and MariaDB storage engine |
| `table.Charset("utf8mb4")` | Sets the MySQL and MariaDB default character set |
| `table.Collation("utf8mb4_unicode_ci")` | Sets the MySQL and MariaDB default collation |
| `table.Comment("Blog posts")` | Adds a comment on PostgreSQL, MySQL, and MariaDB. It works in `Alter` too |
-->
| 메서드 | 효과 |
| --- | --- |
| `table.Temporary()` | 현재 데이터베이스 세션에서만 볼 수 있는 임시 테이블을 생성합니다 |
| `table.Engine("InnoDB")` | MySQL 및 MariaDB의 스토리지 엔진을 설정합니다 |
| `table.Charset("utf8mb4")` | MySQL 및 MariaDB의 기본 문자 집합을 설정합니다 |
| `table.Collation("utf8mb4_unicode_ci")` | MySQL 및 MariaDB의 기본 콜레이션을 설정합니다 |
| `table.Comment("Blog posts")` | PostgreSQL, MySQL, MariaDB에서 주석을 추가합니다. `Alter`에서도 작동합니다 |

<a name="columns"></a>
<!-- ## Columns -->
## Columns

<a name="column-types"></a>
<!-- ### Column types -->
### Column types

<!-- The blueprint has a method for each common column type. Unless the method is shown with `()`, it takes the column's name: -->
블루프린트에는 일반적인 각 컬럼 타입에 해당하는 메서드가 있습니다. 메서드가 `()`와 함께 표시되지 않은 경우, 컬럼 이름을 인수로 받습니다:

<!--
| Method | Column |
| --- | --- |
| `ID()` | An auto-incrementing big integer primary key named `id` |
| `Increments`, `BigIncrements`, `MediumIncrements`, `SmallIncrements`, `TinyIncrements` | An auto-incrementing integer primary key of that size |
| `Integer`, `BigInteger`, `MediumInteger`, `SmallInteger`, `TinyInteger` | An integer of that size |
| `Float`, `Double` | A floating-point number |
| `Decimal(name, total, places)` | An exact decimal with `total` digits, `places` of them after the decimal point |
| `Boolean` | A boolean |
| `Char`, `String` | Text of up to 255 characters. Set another length with `.Length(n)` |
| `TinyText`, `Text`, `MediumText`, `LongText` | Longer text. Only MySQL and MariaDB distinguish the sizes |
| `Enum(name, "draft", "published")` | Text that must be one of the listed values |
| `Set(name, "parking", "wifi")` | Any number of the listed values, on MySQL and MariaDB |
| `JSON`, `JSONB` | A JSON document. Only PostgreSQL distinguishes `JSONB` |
| `Date`, `Time`, `TimeTZ`, `DateTime`, `DateTimeTZ`, `Timestamp`, `TimestampTZ` | Dates and times. Only PostgreSQL stores the time zone of the `TZ` types |
| `Timestamps()`, `TimestampsTZ()` | Nullable `created_at` and `updated_at` columns |
| `SoftDeletes()`, `SoftDeletesTZ()` | A nullable `deleted_at` column |
| `Year` | A year |
| `Binary` | Binary data |
| `UUID`, `ULID` | A UUID or ULID |
| `ForeignID`, `ForeignUUID`, `ForeignULID` | A key of another table, ready for [a foreign key](#foreign-keys) |
| `IPAddress`, `MACAddress` | A network address |
| `Geometry`, `Geography` | A spatial value. PostgreSQL needs the PostGIS extension |
| `Vector(name, dimensions)` | An embedding, on PostgreSQL with pgvector and on MariaDB 11.7 or later. See [Vector columns](#vector-columns) |
| `Morphs`, `UUIDMorphs`, `ULIDMorphs`, and their `Nullable` forms | `{name}_type` and `{name}_id` columns, with an index on both, for a row of any of several tables |
| `RememberToken()` | A nullable `remember_token` of 100 characters |
-->
| 메서드 | 컬럼 |
| --- | --- |
| `ID()` | 이름이 `id`인 자동 증가 큰 정수 기본 키 |
| `Increments`, `BigIncrements`, `MediumIncrements`, `SmallIncrements`, `TinyIncrements` | 해당 크기의 자동 증가 정수 기본 키 |
| `Integer`, `BigInteger`, `MediumInteger`, `SmallInteger`, `TinyInteger` | 해당 크기의 정수 |
| `Float`, `Double` | 부동소수점 숫자 |
| `Decimal(name, total, places)` | 전체 자릿수가 `total`이고 소수점 이하 자릿수가 `places`인 정확한 십진수 |
| `Boolean` | 불리언 |
| `Char`, `String` | 최대 255자의 텍스트. `.Length(n)`로 다른 길이 설정 |
| `TinyText`, `Text`, `MediumText`, `LongText` | 더 긴 텍스트. MySQL과 MariaDB만 크기를 구분함 |
| `Enum(name, "draft", "published")` | 나열된 값 중 하나여야 하는 텍스트 |
| `Set(name, "parking", "wifi")` | MySQL 및 MariaDB에서 나열된 값 중 임의 개수 |
| `JSON`, `JSONB` | JSON 문서. PostgreSQL만 `JSONB`을 구분합니다 |
| `Date`, `Time`, `TimeTZ`, `DateTime`, `DateTimeTZ`, `Timestamp`, `TimestampTZ` | 날짜와 시간. PostgreSQL만 `TZ` 타입의 시간대를 저장합니다 |
| `Timestamps()`, `TimestampsTZ()` | NULL을 허용하는 `created_at` 및 `updated_at` 열 |
| `SoftDeletes()`, `SoftDeletesTZ()` | NULL을 허용하는 `deleted_at` 컬럼 |
| `Year` | 연도 |
| `Binary` | 바이너리 데이터 |
| `UUID`, `ULID` | UUID 또는 ULID |
| `ForeignID`, `ForeignUUID`, `ForeignULID` | [a foreign key](#foreign-keys)에 사용할 수 있는 다른 테이블의 키 |
| `IPAddress`, `MACAddress` | 네트워크 주소 |
| `Geometry`, `Geography` | 공간 값. PostgreSQL에는 PostGIS 확장이 필요합니다 |
| `Vector(name, dimensions)` | pgvector를 사용하는 PostgreSQL 및 MariaDB 11.7 이상에서의 임베딩. [Vector columns](#vector-columns) 참조 |
| `Morphs`, `UUIDMorphs`, `ULIDMorphs` 및 각각의 `Nullable` 형태 | 여러 테이블 중 어느 하나의 행을 위한 `{name}_type` 및 `{name}_id` 열로, 두 열에 인덱스가 있음 |
| `RememberToken()` | NULL을 허용하는 100자 길이의 `remember_token` |

<!-- Each column reads into the same Go type on every database, whether you scan it into a [model](models.md) or your own struct: -->
각 컬럼은 [model](models.md) 또는 직접 정의한 구조체로 스캔하는지에 관계없이 모든 데이터베이스에서 동일한 Go 타입으로 읽힙니다:

<!--
| Columns | Go type |
| --- | --- |
| `ID`, `ForeignID`, and the integers | `int64`, or a smaller integer such as `int32` |
| `Float`, `Double` | `float64` |
| `Decimal` | `string`, so no digits are lost |
| `Boolean` | `bool` |
| `Char`, `String`, the text types, `Enum`, `Set`, `UUID`, `ULID`, `IPAddress`, and `MACAddress` | `string` |
| `JSON`, `JSONB` | `string` or `[]byte` |
| `Date`, `DateTime`, `Timestamp`, and their `TZ` forms, and the columns of `Timestamps()` and `SoftDeletes()` | `time.Time` |
| `Time`, `TimeTZ` | `string` |
| `Year` | `int64` |
| `Binary` | `[]byte` |
| `Vector` | `db.Vector` |
-->
| 열 | Go 타입 |
| --- | --- |
| `ID`, `ForeignID` 및 정수형 | `int64` 또는 `int32` 같은 더 작은 정수형 |
| `Float`, `Double` | `float64` |
| `Decimal` | `string`이므로 자릿수 손실이 없음 |
| `Boolean` | `bool` |
| `Char`, `String`, 텍스트 타입, `Enum`, `Set`, `UUID`, `ULID`, `IPAddress` 및 `MACAddress` | `string` |
| `JSON`, `JSONB` | `string` 또는 `[]byte` |
| `Date`, `DateTime`, `Timestamp` 및 이들의 `TZ` 형태, 그리고 `Timestamps()` 및 `SoftDeletes()`의 열 | `time.Time` |
| `Time`, `TimeTZ` | `string` |
| `Year` | `int64` |
| `Binary` | `[]byte` |
| `Vector` | `db.Vector` |

<!-- When a column is `.Nullable()`, read it into a pointer to its type, such as `*string` or `*time.Time`. The pointer is nil when the column holds NULL. -->
열이 `.Nullable()`인 경우, `*string` 또는 `*time.Time`와 같이 해당 타입의 포인터로 읽어 들이세요. 열의 값이 NULL이면 포인터는 nil입니다.

<a name="column-modifiers"></a>
<!-- ### Column modifiers -->
### Column modifiers

<!-- Columns are `not null` unless you say otherwise. To change a column's definition, chain modifiers onto the column. For example, this column holds up to 50 characters, allows NULL, and has a comment: -->
별도로 지정하지 않으면 열은 `not null`입니다. 열의 정의를 변경하려면 열에 수정자를 체이닝하세요. 예를 들어, 이 열은 최대 50자를 저장하고, NULL을 허용하며, 주석이 있습니다:

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.String("nickname").Length(50).Nullable().Comment("Shown next to posts")
})
```

<!--
| Modifier | Effect |
| --- | --- |
| `.Nullable()` | Allows NULL |
| `.Default(value)` | Sets the value an insert gets when it doesn't set the column. See [Defaults](#defaults) |
| `.UseCurrent()` | Defaults a date or time column to the current time |
| `.UseCurrentOnUpdate()` | On MySQL and MariaDB, sets a timestamp to the current time whenever its row changes |
| `.StoredAs(expr)`, `.VirtualAs(expr)` | Generates the column. See [Generated columns](#generated-columns) |
| `.Unsigned()` | Makes a number unsigned on MySQL and MariaDB |
| `.AutoIncrement()` | Makes an integer auto-incrementing, which also makes it the primary key |
| `.StartingValue(1000)` | Sets the first value of an auto-incrementing column on PostgreSQL, MySQL, and MariaDB |
| `.Length(n)` | Sets the length of a `String`, `Char`, or `Binary` column |
| `.Precision(n)` | Sets the fractional digits of seconds a time column keeps, in place of the connection's [time precision](database.md#time-precision), or the bits of a `Float` |
| `.Fixed()` | Makes a `Binary` column hold exactly its `.Length(n)` bytes on MySQL and MariaDB |
| `.Comment(text)` | Adds a comment on PostgreSQL, MySQL, and MariaDB |
| `.Charset(name)`, `.Collation(name)` | Sets a text column's character set on MySQL and MariaDB, or its collation |
| `.After(column)`, `.First()` | Places a new column on MySQL and MariaDB |
| `.Invisible()` | Leaves the column out of `select *` on MySQL and MariaDB |
| `.Instant()`, `.Lock(schema.LockNone)` | On MySQL and MariaDB, changes a [large table](#changing-large-tables) without copying its rows or blocking writes |
| `.Primary()`, `.Unique()`, `.Index()`, `.FullText()`, `.SpatialIndex()` | Adds an index on the column. See [Indexes](#indexes) |
-->
| 수정자 | 효과 |
| --- | --- |
| `.Nullable()` | NULL 허용 |
| `.Default(value)` | 삽입 시 해당 컬럼을 설정하지 않으면 사용할 값을 설정합니다. [Defaults](#defaults) 참조 |
| `.UseCurrent()` | 날짜 또는 시간 컬럼의 기본값을 현재 시간으로 설정합니다 |
| `.UseCurrentOnUpdate()` | MySQL과 MariaDB에서 해당 행이 변경될 때마다 타임스탬프를 현재 시간으로 설정합니다 |
| `.StoredAs(expr)`, `.VirtualAs(expr)` | 열을 생성합니다. [Generated columns](#generated-columns) 참조 |
| `.Unsigned()` | MySQL과 MariaDB에서 숫자를 부호 없는 형식으로 만듭니다 |
| `.AutoIncrement()` | 정수를 자동 증가하도록 설정하며, 기본 키로도 지정합니다 |
| `.StartingValue(1000)` | PostgreSQL, MySQL, MariaDB에서 자동 증가 컬럼의 첫 번째 값을 설정합니다 |
| `.Length(n)` | `String`, `Char` 또는 `Binary` 컬럼의 길이를 설정합니다 |
| `.Precision(n)` | 연결의 [time precision](database.md#time-precision) 대신 시간 컬럼이 저장할 초의 소수 자릿수 또는 `Float`의 비트 수를 설정합니다 |
| `.Fixed()` | MySQL과 MariaDB에서 `Binary` 컬럼이 정확히 `.Length(n)`바이트를 저장하도록 합니다 |
| `.Comment(text)` | PostgreSQL, MySQL, MariaDB에서 주석을 추가합니다 |
| `.Charset(name)`, `.Collation(name)` | MySQL 및 MariaDB에서 텍스트 열의 문자 집합 또는 콜레이션을 설정합니다 |
| `.After(column)`, `.First()` | MySQL 및 MariaDB에서 새 컬럼을 배치합니다 |
| `.Invisible()` | MySQL과 MariaDB에서 `select *`에 해당 컬럼을 포함하지 않음 |
| `.Instant()`, `.Lock(schema.LockNone)` | MySQL과 MariaDB에서 행을 복사하거나 쓰기를 차단하지 않고 [large table](#changing-large-tables)을 변경합니다 |
| `.Primary()`, `.Unique()`, `.Index()`, `.FullText()`, `.SpatialIndex()` | 열에 인덱스를 추가합니다. [Indexes](#indexes) 참조 |

<!-- When you add several columns to the middle of a MySQL or MariaDB table, such as the lines of an address after `password`, put them inside `table.After`. Each column goes after the one before it, so the columns keep the order you write them in. Other databases add the columns at the end of the table: -->
MySQL 또는 MariaDB 테이블 중간에 여러 컬럼을 추가할 때, 예를 들어 `password` 뒤에 주소의 각 줄을 추가하려면 `table.After` 안에 넣으세요. 각 컬럼은 바로 앞 컬럼 뒤에 배치되므로 작성한 순서가 유지됩니다. 다른 데이터베이스에서는 테이블 끝에 컬럼을 추가합니다:

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.After("password", func(table *schema.Blueprint) {
		table.String("address_line1")
		table.String("address_line2").Nullable()
		table.String("city")
	})
})
```


<a name="defaults"></a>
<!-- ### Defaults -->
### Defaults

<!-- A default fills a column when an insert leaves the column out. `.Default` takes a string, a number, a bool, or an expression from `db.Raw`. Laravel writes a string, number, or bool as a literal that each database understands. Laravel copies an expression into the SQL exactly as you wrote it, so write an expression that runs on each of your databases: -->
기본값은 삽입 시 컬럼을 생략하면 해당 컬럼을 채웁니다. `.Default`에는 문자열, 숫자, 불리언 또는 `db.Raw`의 표현식을 전달할 수 있습니다. Laravel은 문자열, 숫자 또는 불리언을 각 데이터베이스가 이해하는 리터럴로 작성합니다. Laravel은 표현식을 작성한 그대로 SQL에 복사하므로 사용하는 모든 데이터베이스에서 실행되는 표현식을 작성하세요:

```go
return schema.Create(ctx, "flights", func(table *schema.Blueprint) {
	table.ID()
	table.String("status").Default("scheduled")
	table.Integer("seats").Default(180)
	table.Boolean("international").Default(false)
	table.JSON("movies").Default("[]")
	table.Date("booked_on").Default(db.Raw("(current_date)"))
	table.Timestamp("checked_at").UseCurrent()
})
```

<!-- MySQL needs an expression default in parentheses, such as `(current_date)` in this example. PostgreSQL and SQLite accept the parentheses too. -->
MySQL에서는 이 예제의 `(current_date)`처럼 표현식 기본값을 괄호로 감싸야 합니다. PostgreSQL과 SQLite에서도 괄호를 허용합니다.

<a name="generated-columns"></a>
<!-- ### Generated columns -->
### Generated columns

<!-- Sometimes a column's value always follows from other columns in the same row, such as a line item's total. A generated column lets the database compute that value for you. Pass the SQL expression to `StoredAs` or `VirtualAs`: -->
품목의 합계처럼 컬럼 값이 항상 같은 행의 다른 컬럼에 의해 결정되는 경우가 있습니다. 생성 컬럼을 사용하면 데이터베이스가 이 값을 계산하게 할 수 있습니다. SQL 표현식을 `StoredAs` 또는 `VirtualAs`에 전달하세요:

```go
return schema.Create(ctx, "line_items", func(table *schema.Blueprint) {
	table.ID()
	table.Integer("price")
	table.Integer("quantity")
	table.Integer("total").StoredAs("price * quantity")
})
```

<!-- `StoredAs` computes the value whenever a row is inserted or updated, and stores the value in the table. `VirtualAs` computes the value each time you read the column, and needs PostgreSQL 18 or later on PostgreSQL. -->
`StoredAs`는 행이 삽입되거나 업데이트될 때마다 값을 계산하고 테이블에 저장합니다. `VirtualAs`는 컬럼을 읽을 때마다 값을 계산하며, PostgreSQL에서는 PostgreSQL 18 이상이 필요합니다.

<a name="changing-columns"></a>
<!-- ### Changing columns -->
### Changing columns

<!-- To change an existing column's type or modifiers, define the column again in `Alter` and end the chain with `.Change()`: -->
기존 컬럼의 타입이나 수정자를 변경하려면 `Alter`에서 컬럼을 다시 정의하고 `.Change()`로 체인을 끝내세요:

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.String("name").Length(100).Nullable().Change()
})
```

<!-- The new definition replaces the old one, so list every modifier the column should keep. For example, a nullable column that you don't mark `.Nullable()` again becomes `not null`. -->
새 정의가 이전 정의를 대체하므로 컬럼에 유지할 수정자를 모두 나열하세요. 예를 들어, null을 허용하는 컬럼에 `.Nullable()`를 다시 지정하지 않으면 `not null`이 됩니다.

<!-- When PostgreSQL can't convert a column's existing values to the new type on its own, pass a cast to `.Using`: -->
PostgreSQL이 컬럼의 기존 값을 새 타입으로 자체 변환할 수 없는 경우 `.Using`에 캐스트를 전달하세요:

```go
table.Date("birthday").Change().Using("birthday::date")
```

<a name="renaming-and-dropping-columns"></a>
<!-- ### Renaming and dropping columns -->
### Renaming and dropping columns

<!-- To rename or remove columns, call `RenameColumn` and `DropColumn` in `Alter`: -->
컬럼의 이름을 변경하거나 컬럼을 삭제하려면 `Alter`에서 `RenameColumn`과 `DropColumn`을 호출하세요:

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.RenameColumn("bio", "about")
	table.DropColumn("legacy_flags", "legacy_notes")
})
```

<!-- `DropColumn` takes one name or several, and also drops the indexes on those columns. You may also call `DropTimestamps`, `DropSoftDeletes`, `DropRememberToken`, and `DropMorphs` to drop the columns that `Timestamps`, `SoftDeletes`, `RememberToken`, and `Morphs` add. -->
`DropColumn`은 하나 또는 여러 개의 이름을 받으며, 해당 컬럼의 인덱스도 삭제합니다. 또한 `DropTimestamps`, `DropSoftDeletes`, `DropRememberToken`, `DropMorphs`를 호출하여 `Timestamps`, `SoftDeletes`, `RememberToken`, `Morphs`이 추가하는 컬럼을 삭제할 수 있습니다.

<a name="indexes"></a>
<!-- ## Indexes -->
## Indexes

<a name="creating-indexes"></a>
<!-- ### Creating indexes -->
### Creating indexes

<!-- An index lets the database find rows without reading the whole table, and a unique index also refuses a second row with the same value. You may add an index on one column with a column modifier, or an index on several columns with a blueprint method: -->
인덱스를 사용하면 데이터베이스가 전체 테이블을 읽지 않고도 행을 찾을 수 있으며, 고유 인덱스는 동일한 값을 가진 두 번째 행도 허용하지 않습니다. 컬럼 수정자로 단일 컬럼에 인덱스를 추가하거나, 블루프린트 메서드로 여러 컬럼에 인덱스를 추가할 수 있습니다:

```go
return schema.Create(ctx, "users", func(table *schema.Blueprint) {
	table.ID()
	table.String("email").Unique()
	table.ForeignID("team_id")
	table.Timestamps()

	table.Index("team_id", "created_at")
})
```

<!--
| Method | Index |
| --- | --- |
| `Primary(columns...)` | The primary key |
| `Unique(columns...)` | A unique index |
| `Index(columns...)` | An index |
| `FullText(columns...)` | A full-text index for a [full-text search](queries.md#full-text-search), on PostgreSQL, MySQL, and MariaDB |
| `SpatialIndex(columns...)` | A spatial index on a `Geometry` or `Geography` column, except on SQLite |
| `VectorIndex(column)` | A cosine-distance index for [vector similarity](queries.md#vector-similarity) search, on PostgreSQL and MariaDB |
-->
| 메서드 | 인덱스 |
| --- | --- |
| `Primary(columns...)` | 기본 키 |
| `Unique(columns...)` | 고유 인덱스 |
| `Index(columns...)` | 인덱스 |
| `FullText(columns...)` | PostgreSQL, MySQL 및 MariaDB에서 [full-text search](queries.md#full-text-search)에 대한 전문 검색 인덱스 |
| `SpatialIndex(columns...)` | SQLite를 제외한 데이터베이스에서 `Geometry` 또는 `Geography` 열에 생성하는 공간 인덱스 |
| `VectorIndex(column)` | PostgreSQL과 MariaDB에서 [vector similarity](queries.md#vector-similarity) 검색을 위한 코사인 거리 인덱스 |

<!-- Laravel names an index `{table}_{columns}_{kind}`, such as `users_email_unique` or `users_team_id_created_at_index`. To give an index another name, call `.Name`: -->
Laravel은 인덱스 이름을 `{table}_{columns}_{kind}` 형식으로 지정합니다. 예를 들면 `users_email_unique` 또는 `users_team_id_created_at_index`입니다. 인덱스에 다른 이름을 지정하려면 `.Name`을 호출하세요:

```go
table.Unique("team_id", "email").Name("users_team_email_unique")
```

<!-- To choose an index algorithm, such as `gin` for a PostgreSQL `JSONB` column, call `.Algorithm`: -->
PostgreSQL의 `JSONB` 컬럼에 사용할 `gin` 같은 인덱스 알고리즘을 선택하려면 `.Algorithm`를 호출하세요:

```go
table.Index("attributes").Algorithm("gin")
```

<!-- On PostgreSQL, a full-text index uses the `english` text search configuration. To use another configuration, call `.Language("simple")` on the index, and give your [full-text search](queries.md#full-text-search) the same language so the search uses the index. -->
PostgreSQL에서 전문 인덱스는 `english` 텍스트 검색 구성을 사용합니다. 다른 구성을 사용하려면 인덱스에서 `.Language("simple")`을 호출하고, 검색에서 인덱스를 사용하도록 [full-text search](queries.md#full-text-search)에도 같은 언어를 지정하세요.

<!-- On PostgreSQL, building an index blocks writes to the table until the index is ready, which can stall a busy production table for minutes. Call `.Online()` to build the index while writes continue. PostgreSQL can't build an index this way inside a transaction, so put the index in a [migration that runs without a transaction](migrations.md#running-a-migration-without-a-transaction). Other databases ignore `.Online()`: -->
PostgreSQL에서 인덱스를 생성하면 인덱스가 준비될 때까지 테이블 쓰기가 차단되므로, 사용량이 많은 프로덕션 테이블이 몇 분 동안 멈출 수 있습니다. 쓰기가 계속되는 동안 인덱스를 생성하려면 `.Online()`을 호출하세요. PostgreSQL은 트랜잭션 안에서 이 방식으로 인덱스를 생성할 수 없으므로, 인덱스를 [migration that runs without a transaction](migrations.md#running-a-migration-without-a-transaction)에 넣으세요. 다른 데이터베이스는 `.Online()`을 무시합니다:

```go
table.Index("last_seen_at").Online()
```

<a name="renaming-and-dropping-indexes"></a>
<!-- ### Renaming and dropping indexes -->
### Renaming and dropping indexes

<!-- To drop or rename an index, pass the index's name in `Alter`: -->
인덱스를 삭제하거나 이름을 변경하려면 `Alter`에 인덱스 이름을 전달하세요:

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.DropUnique("users_email_unique")
	table.DropIndex("users_team_id_created_at_index")
	table.RenameIndex("users_name_index", "users_display_name_index")
})
```

<!-- Use the drop method that matches the kind of index: `DropUnique` for a unique index, `DropFullText`, `DropSpatialIndex`, or `DropVectorIndex` for those kinds, and `DropIndex` for any other index. `DropPrimary()` takes no arguments, because a table has only one primary key. -->
인덱스 종류에 맞는 삭제 메서드를 사용하세요. 고유 인덱스에는 `DropUnique`을, 해당 종류의 인덱스에는 `DropFullText`, `DropSpatialIndex` 또는 `DropVectorIndex`을, 그 밖의 인덱스에는 `DropIndex`를 사용하세요. 테이블에는 기본 키가 하나뿐이므로 `DropPrimary()`는 인수를 받지 않습니다.

<a name="foreign-keys"></a>
<!-- ## Foreign keys -->
## Foreign keys

<!-- A foreign key makes the database check that a row's key refers to a row that exists. For example, every post belongs to a user, so a post's `user_id` should always match a user's `id`. `Constrained` adds a foreign key to a key column, and finds the referenced table from the column's name, so `user_id` references `id` on `users`: -->
외래 키는 행의 키가 실제로 존재하는 행을 참조하는지 데이터베이스가 확인하게 합니다. 예를 들어 모든 게시물은 사용자에게 속하므로, 게시물의 `user_id`는 항상 사용자의 `id`와 일치해야 합니다. `Constrained`는 키 컬럼에 외래 키를 추가하고 컬럼 이름으로 참조할 테이블을 찾으므로, `user_id`는 `users`의 `id`를 참조합니다:

```go
return schema.Create(ctx, "posts", func(table *schema.Blueprint) {
	table.ID()
	table.ForeignID("user_id").Constrained().CascadeOnDelete()
})
```

<!-- When the column's name doesn't match the table, call `References` with the table's name, and the referenced column if it isn't `id`. To add a foreign key on columns you've already defined, such as a key made of several columns, pass the columns to `Foreign`. Chain column modifiers such as `.Nullable()` before `Constrained` or `References`, because those methods return the foreign key rather than the column: -->
컬럼 이름이 테이블과 일치하지 않으면 `References`에 테이블 이름을 전달하여 호출하고, 참조할 컬럼이 `id`가 아니면 해당 컬럼도 전달하세요. 여러 컬럼으로 구성된 키처럼 이미 정의한 컬럼에 외래 키를 추가하려면 `Foreign`에 컬럼을 전달하세요. `Constrained` 또는 `References`는 컬럼이 아닌 외래 키를 반환하므로, `.Nullable()` 같은 컬럼 수정자는 이 메서드들보다 앞에 연결하세요:

```go
table.ForeignID("author_id").Nullable().References("users").NullOnDelete()
table.ForeignUUID("team_uuid").References("teams", "uuid")
table.Foreign("order_number").References("orders", "number").CascadeOnUpdate()
```

<!-- When the referenced row is deleted or its key changes, the database needs to know what to do with the rows that refer to it. Choose with these methods: -->
참조된 행이 삭제되거나 해당 행의 키가 변경되면, 데이터베이스는 이를 참조하는 행을 어떻게 처리할지 알아야 합니다. 다음 메서드로 처리 방식을 선택하세요:

<!--
| Method | Effect |
| --- | --- |
| `CascadeOnDelete()`, `CascadeOnUpdate()` | Deletes the row, or changes its key |
| `RestrictOnDelete()`, `RestrictOnUpdate()` | Refuses the change |
| `NullOnDelete()`, `NullOnUpdate()` | Sets the key to NULL |
| `NoActionOnDelete()`, `NoActionOnUpdate()` | Refuses the change, checked at the end of the statement |
-->
| 메서드 | 효과 |
| --- | --- |
| `CascadeOnDelete()`, `CascadeOnUpdate()` | 행을 삭제하거나 해당 행의 키를 변경합니다 |
| `RestrictOnDelete()`, `RestrictOnUpdate()` | 변경을 거부함 |
| `NullOnDelete()`, `NullOnUpdate()` | 키를 NULL로 설정 |
| `NoActionOnDelete()`, `NoActionOnUpdate()` | 문 실행이 끝날 때 검사하여 변경을 거부함 |

<!-- Laravel names a foreign key `{table}_{columns}_foreign`, such as `posts_user_id_foreign`, and you may give it another name with `.Name`. To drop a foreign key, pass its name to `DropForeign`. To drop a foreign key and its column together, call `DropConstrainedForeignID` with the column's name: -->
Laravel은 외래 키의 이름을 `posts_user_id_foreign`처럼 `{table}_{columns}_foreign` 형식으로 지정하며, `.Name`로 다른 이름을 지정할 수 있습니다. 외래 키를 삭제하려면 해당 이름을 `DropForeign`에 전달하세요. 외래 키와 해당 컬럼을 함께 삭제하려면 컬럼 이름으로 `DropConstrainedForeignID`를 호출하세요:

```go
table.DropForeign("posts_user_id_foreign")
table.DropConstrainedForeignID("author_id")
```

<a name="turning-foreign-key-checks-off"></a>
<!-- ### Turning foreign key checks off -->
### Turning foreign key checks off

<!-- When you clear or seed related tables, foreign keys force an order on you. For example, you'd have to delete the comments before the posts they belong to. `schema.WithoutForeignKeyConstraints` runs your function in a transaction with foreign key checks off, and turns the checks back on when the transaction ends, even if your function returns an error. You may call it in a migration, a [seeder](seeding.md), or a console command: -->
관련 테이블을 비우거나 초기 데이터를 채울 때는 외래 키 때문에 정해진 순서를 따라야 합니다. 예를 들어 게시글을 삭제하기 전에 해당 게시글에 속한 댓글을 먼저 삭제해야 합니다. `schema.WithoutForeignKeyConstraints`는 외래 키 검사를 끈 상태로 트랜잭션 안에서 함수를 실행하고, 함수가 오류를 반환하더라도 트랜잭션이 끝나면 검사를 다시 켭니다. 마이그레이션, [seeder](seeding.md) 또는 콘솔 명령에서 호출할 수 있습니다:

```go
err := schema.WithoutForeignKeyConstraints(ctx, func(ctx context.Context) error {
	if _, err := db.Table("posts").Delete(ctx); err != nil {
		return err
	}

	_, err := db.Table("comments").Delete(ctx)

	return err
})
```

<!-- Run the queries inside with the function's `ctx`, because the checks are off only on the transaction's connection. -->
검사는 트랜잭션의 연결에서만 꺼지므로, 함수 내부의 쿼리는 해당 함수의 `ctx`를 사용하여 실행하세요.

<!-- On PostgreSQL and SQLite, every reference must be valid again by the time your function returns. SQLite checks every reference before the commit. PostgreSQL can't turn checks off, so it only delays the checks of foreign keys created with `.Deferrable()` until the commit: -->
PostgreSQL과 SQLite에서는 함수가 반환될 때까지 모든 참조가 다시 유효해져야 합니다. SQLite는 커밋 전에 모든 참조를 검사합니다. PostgreSQL은 검사를 끌 수 없으므로, `.Deferrable()`로 생성한 외래 키의 검사만 커밋 시점까지 지연합니다:

```go
table.ForeignID("post_id").Constrained().Deferrable()
```

<a name="check-constraints"></a>
<!-- ## Check constraints -->
## Check constraints

<!-- A check constraint is a condition every row must meet, such as a product price that's never negative. The database refuses any insert or update that breaks the condition, no matter which code writes the row. Give the check a name, and write its condition in SQL: -->
체크 제약 조건은 제품 가격이 음수가 되어서는 안 된다는 조건처럼 모든 행이 충족해야 하는 조건입니다. 데이터베이스는 어떤 코드가 행을 쓰는지에 관계없이 이 조건을 위반하는 모든 삽입이나 업데이트를 거부합니다. 체크 제약 조건에 이름을 지정하고 조건을 SQL로 작성하세요:

```go
return schema.Create(ctx, "products", func(table *schema.Blueprint) {
	table.ID()
	table.Decimal("price", 8, 2)
	table.Check("products_price_check", "price >= 0")
})
```

<!-- A check's condition can't take bound arguments, so write each value into the SQL. To remove a check, pass its name to `table.DropCheck("products_price_check")` in `Alter`. -->
체크 제약 조건에는 바인딩된 인수를 사용할 수 없으므로 각 값을 SQL에 직접 작성하세요. 체크 제약 조건을 제거하려면 `Alter`에서 해당 이름을 `table.DropCheck("products_price_check")`에 전달하세요.

<a name="vector-columns"></a>
<!-- ## Vector columns -->
## Vector columns

<!-- If your application searches documents by meaning, such as finding help articles similar to a user's question, you'll store an embedding for each document in a vector column. A vector column holds the number of dimensions your AI model's embeddings have, and works with [vector similarity](queries.md#vector-similarity) queries. Vector columns work on PostgreSQL with the pgvector extension, and on MariaDB 11.7 or later. -->
애플리케이션에서 사용자의 질문과 유사한 도움말 문서를 찾는 것처럼 의미를 기준으로 문서를 검색한다면, 각 문서의 임베딩을 벡터 컬럼에 저장하게 됩니다. 벡터 컬럼은 AI 모델의 임베딩이 갖는 차원 수를 담으며, [vector similarity](queries.md#vector-similarity) 쿼리와 함께 사용할 수 있습니다. 벡터 컬럼은 pgvector 확장을 사용하는 PostgreSQL과 MariaDB 11.7 이상에서 작동합니다.

<!-- On PostgreSQL, `schema.EnsureVectorExtension` installs pgvector if the database doesn't have the extension yet. MariaDB has vectors built in, so on MariaDB the function does nothing: -->
PostgreSQL에서는 데이터베이스에 아직 pgvector 확장이 없으면 `schema.EnsureVectorExtension`가 이를 설치합니다. MariaDB에는 벡터가 내장되어 있으므로 MariaDB에서는 이 함수가 아무 작업도 하지 않습니다:

```go
func createDocumentsTable(ctx context.Context) error {
	if err := schema.EnsureVectorExtension(ctx); err != nil {
		return err
	}

	return schema.Create(ctx, "documents", func(table *schema.Blueprint) {
		table.ID()
		table.String("title")
		table.Vector("embedding", 1536).Index()
	})
}
```

<!-- Calling `.Index()` on a vector column adds a cosine-distance index, so similarity searches don't read every row. To index a vector column that already exists, call `table.VectorIndex("embedding")` in `Alter`. -->
벡터 컬럼에서 `.Index()`을 호출하면 코사인 거리 인덱스가 추가되어 유사도 검색 시 모든 행을 읽지 않습니다. 이미 존재하는 벡터 컬럼에 인덱스를 생성하려면 `Alter`에서 `table.VectorIndex("embedding")`을 호출하세요.

<a name="changing-large-tables"></a>
<!-- ## Changing large tables -->
## Changing large tables

<!-- A change that finishes at once on a new table can block a busy production table for minutes, while the database copies its rows or holds a lock on it. On PostgreSQL, build indexes with [`.Online()`](#creating-indexes). -->
새 테이블에서는 즉시 완료되는 변경도 사용량이 많은 운영 테이블에서는 데이터베이스가 행을 복사하거나 테이블에 잠금을 유지하는 동안 몇 분간 작업을 차단할 수 있습니다. PostgreSQL에서는 [`.Online()`](#creating-indexes)을 사용하여 인덱스를 생성하세요.

<!-- On MySQL and MariaDB, `.Instant()` adds, changes, or drops a column by changing only the table's metadata, without copying its rows. `.Lock(...)` on a column, an index, or a foreign key sets the strongest lock the database may take while it makes the change: `schema.LockNone` lets reads and writes go on, and `schema.LockShared` lets reads go on while writes wait. If the database can't make the change within those limits, the statement fails rather than copy or lock the table, so you find out before a deploy stalls. Other databases ignore both: -->
MySQL과 MariaDB에서 `.Instant()`은 행을 복사하지 않고 테이블의 메타데이터만 변경하여 컬럼을 추가, 변경 또는 삭제합니다. 컬럼, 인덱스 또는 외래 키에 지정하는 `.Lock(...)`은 변경 중 데이터베이스가 획득할 수 있는 잠금의 최대 강도를 설정합니다. `schema.LockNone`는 읽기와 쓰기가 계속 진행되도록 허용하고, `schema.LockShared`은 쓰기가 대기하는 동안 읽기가 계속 진행되도록 허용합니다. 데이터베이스가 이러한 제한 내에서 변경을 수행할 수 없으면 테이블을 복사하거나 잠그는 대신 해당 구문이 실패하므로 배포가 멈추기 전에 문제를 알 수 있습니다. 다른 데이터베이스는 둘 다 무시합니다:

```go
return schema.Alter(ctx, "orders", func(table *schema.Blueprint) {
	table.String("coupon").Nullable().Instant()
	table.Index("coupon").Lock(schema.LockNone)
	table.DropColumn("legacy_notes").Instant()
})
```

<a name="inspecting-the-schema"></a>
<!-- ## Inspecting the schema -->
## Inspecting the schema

<!-- Sometimes a migration needs to know what the database already has, such as whether an earlier deploy added a column by hand. `schema.HasTable` and `schema.HasColumn` read the database's current schema: -->
마이그레이션에서는 이전 배포 때 컬럼을 수동으로 추가했는지 등 데이터베이스에 이미 무엇이 있는지 알아야 할 때가 있습니다. `schema.HasTable`과 `schema.HasColumn`은 데이터베이스의 현재 스키마를 읽습니다:

```go
has, err := schema.HasColumn(ctx, "users", "email")
if err != nil {
	return err
}
if !has {
	return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
		table.String("email").Nullable()
	})
}

return nil
```

<!-- The `schema` package has these functions for reading the database's schema: -->
`schema` 패키지는 데이터베이스의 스키마를 읽기 위한 다음 함수를 제공합니다:

<!--
| Function | Returns |
| --- | --- |
| `HasTable(ctx, table)` | Whether the table exists |
| `HasColumn(ctx, table, column)`, `HasColumns(ctx, table, columns...)` | Whether the table has the column, or every one of the columns |
| `HasView(ctx, view)` | Whether the view exists |
| `HasIndex(ctx, table, nameOrColumns...)`, `HasUnique(...)` | Whether the table has an index, or a unique index, with that name or on those columns in order |
| `Tables(ctx)`, `Views(ctx)` | The database's tables and views |
| `Columns(ctx, table)`, `Indexes(ctx, table)`, `ForeignKeys(ctx, table)` | The table's columns, indexes, and foreign keys |
| `Types(ctx)` | A PostgreSQL database's own types, such as its enums |
-->
| 함수 | 반환값 |
| --- | --- |
| `HasTable(ctx, table)` | 테이블 존재 여부 |
| `HasColumn(ctx, table, column)`, `HasColumns(ctx, table, columns...)` | 테이블에 해당 열이 있는지 또는 지정된 모든 열이 있는지 여부 |
| `HasView(ctx, view)` | 뷰의 존재 여부 |
| `HasIndex(ctx, table, nameOrColumns...)`, `HasUnique(...)` | 테이블에 해당 이름의 인덱스 또는 고유 인덱스가 있는지, 혹은 해당 열을 지정된 순서로 포함하는 인덱스 또는 고유 인덱스가 있는지 여부 |
| `Tables(ctx)`, `Views(ctx)` | 데이터베이스의 테이블과 뷰 |
| `Columns(ctx, table)`, `Indexes(ctx, table)`, `ForeignKeys(ctx, table)` | 테이블의 열, 인덱스 및 외래 키 |
| `Types(ctx)` | 열거형과 같은 PostgreSQL 데이터베이스 자체 타입 |

<!-- `HasIndex` takes either an index's name or the columns it covers, in order: -->
`HasIndex`는 인덱스 이름 또는 해당 인덱스를 구성하는 열을 순서대로 받습니다:

```go
indexed, err := schema.HasIndex(ctx, "orders", "user_id", "created_at")
```

<!-- `Columns` returns each column's type and default as the database reports them, so the same column reads differently on PostgreSQL, MySQL, MariaDB, and SQLite. -->
`Columns`는 각 열의 타입과 기본값을 데이터베이스가 보고하는 그대로 반환하므로, 같은 열도 PostgreSQL, MySQL, MariaDB, SQLite에서 다르게 표시됩니다.
