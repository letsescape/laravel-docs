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

<!-- Each database spells `CREATE TABLE` and `ALTER TABLE` a little differently, so a table written in SQL for PostgreSQL may not run on the SQLite database on a teammate's laptop. Laravel's schema builder lets you describe your tables, columns, and indexes once in Go. Laravel then writes the SQL for your database, so the same code runs on PostgreSQL, MySQL, MariaDB, and SQLite. -->
데이터베이스마다 `CREATE TABLE`과 `ALTER TABLE`의 문법이 조금씩 달라, PostgreSQL용 SQL로 작성한 테이블이 팀원 노트북의 SQLite 데이터베이스에서는 실행되지 않을 수 있습니다. Laravel의 스키마 빌더를 사용하면 Go로 테이블, 컬럼, 인덱스를 한 번만 정의할 수 있습니다. Laravel이 사용하는 데이터베이스에 맞는 SQL을 작성하므로 같은 코드가 PostgreSQL, MySQL, MariaDB, SQLite에서 실행됩니다.

<!-- You'll use the schema builder in [migrations](migrations.md) most of the time. The functions of the `schema` package change the tables of the database that `ctx` runs on, which in a migration is the migration's transaction. For example, this migration passes `schema.Create` a function that describes a `posts` table: -->
스키마 빌더는 대부분 [migrations](migrations.md)에서 사용합니다. `schema` 패키지의 함수는 `ctx`가 실행되는 데이터베이스의 테이블을 변경하며, 마이그레이션에서는 해당 마이그레이션의 트랜잭션에서 실행됩니다. 예를 들어 다음 마이그레이션은 `posts` 테이블을 정의하는 함수를 `schema.Create`에 전달합니다.

```go
// database/migrations/2026_11_10_120000_create_posts_table.go
package migrations

import (
	"context"

	"go.laravel.com/schema"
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
`schema` 패키지의 각 함수는 호출하는 즉시 변경을 실행하고 오류를 반환하므로, 여러 변경을 수행하는 마이그레이션에서는 다음 변경을 하기 전에 각각의 오류를 확인합니다.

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
새 테이블을 만들려면 `schema.Create`에 테이블 이름과 함수를 전달하세요. 이 함수는 `*schema.Blueprint`를 받으며, 여기에 테이블의 컬럼, 인덱스, 외래 키를 추가합니다.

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
기존 테이블을 변경하려면 같은 형태의 함수를 사용하여 `schema.Alter`를 호출하세요. `Alter`는 정의한 각 컬럼을 테이블에 추가하며, `RenameColumn`과 `DropColumn` 같은 메서드는 테이블의 기존 컬럼을 변경합니다.

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.Integer("votes").Default(0)
	table.RenameColumn("bio", "about")
	table.DropColumn("legacy_flags")
})
```

<!-- SQLite can't make some changes in place, such as changing or dropping a column or adding a foreign key. For those changes, Laravel rebuilds the table for you and keeps its rows and indexes. -->
SQLite는 컬럼 변경 또는 삭제, 외래 키 추가 같은 일부 변경을 제자리에서 수행할 수 없습니다. 이러한 변경에서는 Laravel이 행과 인덱스를 유지하면서 테이블을 재구성합니다.

<a name="renaming-and-dropping-tables"></a>
<!-- ### Renaming and dropping tables -->
### Renaming and dropping tables

<!-- To give a table a new name, call `schema.Rename`. To delete a table and its rows, call `schema.Drop` or `schema.DropIfExists`: -->
테이블 이름을 바꾸려면 `schema.Rename`을 호출하세요. 테이블과 그 행을 삭제하려면 `schema.Drop`이나 `schema.DropIfExists`를 호출하세요.

```go
if err := schema.Rename(ctx, "articles", "posts"); err != nil {
	return err
}

return schema.Drop(ctx, "legacy_posts")
```

<!-- `Drop` returns an error when the table doesn't exist, and `DropIfExists` doesn't. Renaming a table doesn't rename its indexes or foreign keys, so a later migration drops them by their old names, such as `articles_user_id_foreign`. -->
테이블이 없으면 `Drop`은 오류를 반환하지만 `DropIfExists`는 반환하지 않습니다. 테이블 이름을 바꿔도 인덱스나 외래 키의 이름은 바뀌지 않으므로, 이후 마이그레이션에서 삭제할 때는 `articles_user_id_foreign` 같은 기존 이름을 사용합니다.

<a name="table-options"></a>
<!-- ### Table options -->
### Table options

<!-- You may set these options on the blueprint in `Create`. MySQL and MariaDB use all of them, and other databases ignore the options they don't support: -->
`Create`의 블루프린트에서 다음 옵션을 설정할 수 있습니다. MySQL과 MariaDB는 모든 옵션을 사용하며, 다른 데이터베이스는 지원하지 않는 옵션을 무시합니다.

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
| `table.Engine("InnoDB")` | MySQL과 MariaDB의 스토리지 엔진을 설정합니다 |
| `table.Charset("utf8mb4")` | MySQL과 MariaDB의 기본 문자 집합을 설정합니다 |
| `table.Collation("utf8mb4_unicode_ci")` | MySQL과 MariaDB의 기본 콜레이션을 설정합니다 |
| `table.Comment("Blog posts")` | PostgreSQL, MySQL, MariaDB에서 주석을 추가합니다. `Alter`에서도 작동합니다 |

<a name="columns"></a>
<!-- ## Columns -->
## Columns

<a name="column-types"></a>
<!-- ### Column types -->
### Column types

<!-- The blueprint has a method for each common column type. Unless the method is shown with `()`, it takes the column's name: -->
블루프린트는 일반적인 각 컬럼 타입에 해당하는 메서드를 제공합니다. `()`로 표시한 메서드가 아니면 컬럼 이름을 받습니다.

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
| `Date`, `Time`, `TimeTZ` | A calendar date or a time of day. Only PostgreSQL stores the time zone of `TimeTZ` |
| `DateTime` | A wall-clock date and time without a time zone, such as an appointment at 9:00 wherever it takes place |
| `Timestamp` | A moment in time, which Laravel writes in UTC: `timestamp` on PostgreSQL, and `datetime` on MySQL, MariaDB, and SQLite |
| `Timestamps()` | Nullable `created_at` and `updated_at` timestamps |
| `SoftDeletes()` | A nullable `deleted_at` timestamp |
| `TimestampTZ`, `TimestampsTZ()`, `SoftDeletesTZ()` | The same columns with a time zone: `timestamp with time zone` on PostgreSQL, and the same as `Timestamp` on other databases |
| `Year` | A year |
| `Binary` | Binary data |
| `UUID`, `ULID` | A UUID or ULID |
| `ForeignID`, `ForeignUUID`, `ForeignULID` | A key of another table, ready for [a foreign key](#foreign-keys) |
| `IPAddress`, `MACAddress` | A network address |
| `Geometry`, `Geography` | A spatial value. PostgreSQL needs the PostGIS extension |
| `Vector(name, dimensions)` | A fixed-length embedding for [vector columns](#vector-columns) |
| `Morphs`, `UUIDMorphs`, `ULIDMorphs`, and their `Nullable` forms | `{name}_type` and `{name}_id` columns with an index on both |
| `RememberToken()` | A nullable `remember_token` of 100 characters |
-->
| 메서드 | 컬럼 |
| --- | --- |
| `ID()` | 이름이 `id`인 자동 증가 큰 정수 기본 키 |
| `Increments`, `BigIncrements`, `MediumIncrements`, `SmallIncrements`, `TinyIncrements` | 해당 크기의 자동 증가 정수 기본 키 |
| `Integer`, `BigInteger`, `MediumInteger`, `SmallInteger`, `TinyInteger` | 해당 크기의 정수 |
| `Float`, `Double` | 부동 소수점 숫자 |
| `Decimal(name, total, places)` | 전체 `total`자리 중 소수점 이하가 `places`자리인 정확한 십진수 |
| `Boolean` | 불리언 |
| `Char`, `String` | 최대 255자의 텍스트. `.Length(n)`으로 다른 길이를 설정할 수 있습니다 |
| `TinyText`, `Text`, `MediumText`, `LongText` | 더 긴 텍스트. MySQL과 MariaDB에서만 크기를 구분합니다 |
| `Enum(name, "draft", "published")` | 나열된 값 중 하나여야 하는 텍스트 |
| `Set(name, "parking", "wifi")` | MySQL과 MariaDB에서 나열된 값 중 임의의 개수만큼 선택한 값 |
| `JSON`, `JSONB` | JSON 문서. PostgreSQL에서만 `JSONB`를 구분합니다 |
| `Date`, `Time`, `TimeTZ` | 달력 날짜 또는 시각. PostgreSQL에서만 `TimeTZ`의 시간대를 저장합니다 |
| `DateTime` | 장소에 관계없이 9:00에 잡힌 약속과 같이, 시간대가 없는 현지 날짜와 시각 |
| `Timestamp` | Laravel이 UTC로 기록하는 특정 시점. PostgreSQL에서는 `timestamp`, MySQL, MariaDB, SQLite에서는 `datetime` |
| `Timestamps()` | nullable `created_at` 및 `updated_at` 타임스탬프 |
| `SoftDeletes()` | nullable `deleted_at` 타임스탬프 |
| `TimestampTZ`, `TimestampsTZ()`, `SoftDeletesTZ()` | 시간대가 있는 동일한 컬럼. PostgreSQL에서는 `timestamp with time zone`이며, 다른 데이터베이스에서는 `Timestamp`와 동일합니다 |
| `Year` | 연도 |
| `Binary` | 바이너리 데이터 |
| `UUID`, `ULID` | UUID 또는 ULID |
| `ForeignID`, `ForeignUUID`, `ForeignULID` | [a foreign key](#foreign-keys)에 사용할 수 있는 다른 테이블의 키 |
| `IPAddress`, `MACAddress` | 네트워크 주소 |
| `Geometry`, `Geography` | 공간 값. PostgreSQL에는 PostGIS 확장 프로그램이 필요합니다 |
| `Vector(name, dimensions)` | [vector columns](#vector-columns)에 사용할 고정 길이 임베딩 |
| `Morphs`, `UUIDMorphs`, `ULIDMorphs` 및 이들의 `Nullable` 형태 | 두 컬럼에 인덱스가 설정된 `{name}_type` 및 `{name}_id` 컬럼 |
| `RememberToken()` | 100자의 nullable `remember_token` |

<!-- Each column reads into the same Go type on every database, whether you scan it into a [model](models.md) or your own struct: -->
컬럼을 [model](models.md)로 읽든 자체 구조체로 읽든, 모든 데이터베이스에서 각 컬럼은 같은 Go 타입으로 읽힙니다.

<!--
| Columns | Go type |
| --- | --- |
| `ID`, `ForeignID`, and the integers | `int64`, or a smaller integer such as `int32` |
| `Float`, `Double` | `float64` |
| `Decimal` | [`numeric.Decimal`](database.md#dates-times-and-decimals), so no digits are lost |
| `Boolean` | `bool` |
| `Char`, `String`, the text types, `Enum`, `Set`, `ULID`, and `MACAddress` | `string` |
| `UUID`, `ForeignUUID` | `uuid.UUID`, from the standard library's `uuid` package |
| `IPAddress` | `netip.Addr`, from `net/netip` |
| `JSON`, `JSONB` | Your own type in [`db.JSON`](database.md#json-columns-and-types-of-your-own), or `string` or `[]byte` |
| `Date` | [`date.Date`](time.md#calendar-dates), or `time.Time` |
| `DateTime`, `Timestamp`, `TimestampTZ`, and the columns of `Timestamps()`, `SoftDeletes()`, and their `TZ` forms | `time.Time` |
| `Time`, `TimeTZ` | `string` |
| `Year` | `int64` |
| `Binary` | `[]byte` |
| `Vector` | `db.Vector` |
-->
| 컬럼 | Go 타입 |
| --- | --- |
| `ID`, `ForeignID` 및 정수 타입 | `int64` 또는 `int32`과 같은 더 작은 정수 타입 |
| `Float`, `Double` | `float64` |
| `Decimal` | 자릿수 손실이 없는 [`numeric.Decimal`](database.md#dates-times-and-decimals) |
| `Boolean` | `bool` |
| `Char`, `String`, 텍스트 타입, `Enum`, `Set`, `ULID` 및 `MACAddress` | `string` |
| `UUID`, `ForeignUUID` | 표준 라이브러리의 `uuid` 패키지에 있는 `uuid.UUID` |
| `IPAddress` | `net/netip`의 `netip.Addr` |
| `JSON`, `JSONB` | [`db.JSON`](database.md#json-columns-and-types-of-your-own)의 자체 타입 또는 `string`이나 `[]byte` |
| `Date` | [`date.Date`](time.md#calendar-dates) 또는 `time.Time` |
| `DateTime`, `Timestamp`, `TimestampTZ` 및 `Timestamps()`, `SoftDeletes()`와 그 `TZ` 형태의 컬럼 | `time.Time` |
| `Time`, `TimeTZ` | `string` |
| `Year` | `int64` |
| `Binary` | `[]byte` |
| `Vector` | `db.Vector` |

<!-- When a column is `.Nullable()`, read it into a pointer to its type, such as `*string` or `*time.Time`. The pointer is nil when the column holds NULL. -->
컬럼이 `.Nullable()`인 경우 `*string` 또는 `*time.Time`와 같이 해당 타입의 포인터로 읽습니다. 컬럼에 NULL이 들어 있으면 포인터는 nil입니다.

<a name="column-modifiers"></a>
<!-- ### Column modifiers -->
### Column modifiers

<!-- Columns are `not null` unless you say otherwise. To change a column's definition, chain modifiers onto the column. For example, this column holds up to 50 characters, allows NULL, and has a comment: -->
별도로 지정하지 않으면 컬럼은 `not null`입니다. 컬럼 정의를 변경하려면 컬럼에 수정자를 연결하세요. 예를 들어 다음 컬럼은 최대 50자를 저장하고 NULL을 허용하며 주석이 있습니다.

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.String("nickname").Length(50).Nullable().Comment("Shown next to posts")
})
```

<!--
| Modifier | Effect |
| --- | --- |
| `.Nullable()` | Allows NULL |
| `.Default(value)` | Sets the column's [default value](#defaults) for an insert that leaves it out |
| `.UseCurrent()` | Defaults a date or time column to the current time |
| `.UseCurrentOnUpdate()` | On MySQL and MariaDB, sets a timestamp to the current time whenever its row changes |
| `.StoredAs(expr)`, `.VirtualAs(expr)` | Defines a [generated column](#generated-columns) |
| `.Unsigned()` | Makes a number unsigned on MySQL and MariaDB |
| `.AutoIncrement()` | Makes an integer auto-incrementing, which also makes it the primary key |
| `.StartingValue(1000)` | Sets the first value of an auto-incrementing column on PostgreSQL, MySQL, and MariaDB |
| `.Length(n)` | Sets the length of a `String`, `Char`, or `Binary` column |
| `.Precision(n)` | Sets the fractional digits of seconds a time column keeps, in place of the connection's [time precision](database.md#time-precision), or the bits of a `Float` |
| `.Comment(text)` | Adds a comment on PostgreSQL, MySQL, and MariaDB |
| `.Charset(name)`, `.Collation(name)` | Sets a text column's character set on MySQL and MariaDB, or its collation |
| `.After(column)`, `.First()` | Places a new column on MySQL and MariaDB |
| `.Invisible()` | Leaves the column out of `select *` on MySQL and MariaDB |
| `.Instant()`, `.Lock(schema.LockNone)` | On MySQL and MariaDB, changes a [large table](#changing-large-tables) without copying its rows or blocking writes |
| `.Primary()`, `.Unique()`, `.Index()`, `.FullText()`, `.SpatialIndex()` | Adds an [index](#indexes) on the column |
-->
| 수정자 | 효과 |
| --- | --- |
| `.Nullable()` | NULL을 허용합니다 |
| `.Default(value)` | 컬럼을 생략한 삽입에 사용할 컬럼의 [default value](#defaults)을 설정합니다 |
| `.UseCurrent()` | 날짜 또는 시간 컬럼의 기본값을 현재 시간으로 설정합니다 |
| `.UseCurrentOnUpdate()` | MySQL과 MariaDB에서 행이 변경될 때마다 타임스탬프를 현재 시간으로 설정합니다 |
| `.StoredAs(expr)`, `.VirtualAs(expr)` | [generated column](#generated-columns)을 정의합니다 |
| `.Unsigned()` | MySQL과 MariaDB에서 숫자를 부호 없는 숫자로 만듭니다 |
| `.AutoIncrement()` | 정수를 자동 증가하도록 설정하며, 이 경우 해당 컬럼이 기본 키가 됩니다 |
| `.StartingValue(1000)` | PostgreSQL, MySQL, MariaDB에서 자동 증가 컬럼의 첫 번째 값을 설정합니다 |
| `.Length(n)` | `String`, `Char` 또는 `Binary` 컬럼의 길이를 설정합니다 |
| `.Precision(n)` | 연결의 [time precision](database.md#time-precision) 대신 시간 컬럼에 저장할 초의 소수 자릿수를 설정하거나, `Float`의 비트 수를 설정합니다 |
| `.Comment(text)` | PostgreSQL, MySQL, MariaDB에서 주석을 추가합니다 |
| `.Charset(name)`, `.Collation(name)` | MySQL과 MariaDB에서 텍스트 컬럼의 문자 집합 또는 콜레이션을 설정합니다 |
| `.After(column)`, `.First()` | MySQL과 MariaDB에서 새 컬럼의 위치를 지정합니다 |
| `.Invisible()` | MySQL과 MariaDB에서 `select *`에 컬럼을 포함하지 않습니다 |
| `.Instant()`, `.Lock(schema.LockNone)` | MySQL과 MariaDB에서 행을 복사하거나 쓰기를 차단하지 않고 [large table](#changing-large-tables)을 변경합니다 |
| `.Primary()`, `.Unique()`, `.Index()`, `.FullText()`, `.SpatialIndex()` | 컬럼에 [index](#indexes)을 추가합니다 |

<!-- To add several columns after a given column on MySQL or MariaDB, such as the lines of an address after `password`, define them inside `table.After`. Each column goes right after the column before it, so the columns keep the order you write them in. Other databases add the columns at the end of the table: -->
MySQL이나 MariaDB에서 `password` 뒤에 주소의 각 줄을 추가하는 것처럼 특정 컬럼 뒤에 여러 컬럼을 추가하려면 `table.After` 안에서 정의하세요. 각 컬럼은 이전 컬럼 바로 뒤에 배치되므로 작성한 순서가 유지됩니다. 다른 데이터베이스는 테이블 끝에 컬럼을 추가합니다.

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

<!-- A default fills a column when an insert leaves the column out. `.Default` takes a string, a number, a bool, or a raw expression from `db.Raw`. Laravel escapes a string, number, or bool as a literal for your database, and copies a `db.Raw` expression into the SQL exactly as you wrote it: -->
기본값은 삽입 시 컬럼을 생략하면 해당 컬럼을 채웁니다. `.Default`는 문자열, 숫자, bool 또는 `db.Raw`의 원시 표현식을 받습니다. Laravel은 문자열, 숫자, bool을 데이터베이스의 리터럴로 이스케이프하고, `db.Raw` 표현식은 작성한 그대로 SQL에 복사합니다.

```go
return schema.Create(ctx, "flights", func(table *schema.Blueprint) {
	table.ID()
	table.String("status").Default("scheduled")
	table.Integer("seats").Default(180)
	table.Boolean("international").Default(false)
	table.JSON("movies").Default("[]")
	table.Date("booked_on").Default(db.Raw("(current_date)"))
})
```

<!-- MySQL accepts an expression default only in parentheses, such as `(current_date)` in this example, and PostgreSQL and SQLite accept the parentheses too. -->
MySQL은 이 예제의 `(current_date)`처럼 괄호로 감싼 표현식만 기본값으로 허용하며, PostgreSQL과 SQLite도 괄호를 허용합니다.

<!-- For a [model](models.md) to leave a column out of its insert so the database's default applies, tag the model's field [`db:",default"`](models.md#database-defaults). -->
[model](models.md)이 삽입 시 컬럼을 생략하여 데이터베이스 기본값을 적용하게 하려면 모델 필드에 [`db:",default"`](models.md#database-defaults) 태그를 지정하세요.

<a name="generated-columns"></a>
<!-- ### Generated columns -->
### Generated columns

<!-- Sometimes a column's value always follows from other columns in the same row, such as a line item's total. A generated column lets the database compute that value for you. Pass the SQL expression to `StoredAs` or `VirtualAs`: -->
품목별 합계처럼 컬럼 값이 항상 같은 행의 다른 컬럼으로 결정되는 경우가 있습니다. 생성 컬럼을 사용하면 데이터베이스가 그 값을 계산합니다. `StoredAs`나 `VirtualAs`에 SQL 표현식을 전달하세요.

```go
return schema.Create(ctx, "line_items", func(table *schema.Blueprint) {
	table.ID()
	table.Integer("price")
	table.Integer("quantity")
	table.Integer("total").StoredAs("price * quantity")
})
```

<!-- `StoredAs` computes the value whenever a row is inserted or updated, and stores the value in the table. `VirtualAs` computes the value each time you read the column, and needs PostgreSQL 18 or later on PostgreSQL. -->
`StoredAs`는 행을 삽입하거나 갱신할 때마다 값을 계산하여 테이블에 저장합니다. `VirtualAs`는 컬럼을 읽을 때마다 값을 계산하며, PostgreSQL에서는 PostgreSQL 18 이상이 필요합니다.

<a name="changing-columns"></a>
<!-- ### Changing columns -->
### Changing columns

<!-- To change an existing column's type or modifiers, define the column again in `Alter` and end the chain with `.Change()`: -->
기존 컬럼의 타입이나 수정자를 변경하려면 `Alter`에서 컬럼을 다시 정의하고 체인을 `.Change()`로 끝내세요.

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.String("name").Length(100).Nullable().Change()
})
```

<!-- The new definition replaces the old one, so list every modifier the column should keep. For example, a nullable column that you don't mark `.Nullable()` again becomes `not null`. -->
새 정의는 기존 정의를 대체하므로 컬럼이 유지해야 하는 수정자를 모두 나열하세요. 예를 들어 NULL을 허용하는 컬럼에 `.Nullable()`을 다시 표시하지 않으면 `not null`이 됩니다.

<!-- When PostgreSQL can't convert a column's existing values to the new type on its own, pass a cast to `.Using`: -->
PostgreSQL이 컬럼의 기존 값을 새 타입으로 직접 변환하지 못하면 `.Using`에 형 변환식을 전달하세요.

```go
table.Date("birthday").Change().Using("birthday::date")
```

<a name="renaming-and-dropping-columns"></a>
<!-- ### Renaming and dropping columns -->
### Renaming and dropping columns

<!-- To rename or remove columns, call `RenameColumn` and `DropColumn` in `Alter`: -->
컬럼의 이름을 바꾸거나 삭제하려면 `Alter`에서 `RenameColumn`과 `DropColumn`을 호출하세요.

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.RenameColumn("bio", "about")
	table.DropColumn("legacy_flags", "legacy_notes")
})
```

<!-- `DropColumn` takes one name or several, and also drops the indexes on those columns. You may also call `DropTimestamps`, `DropSoftDeletes`, `DropRememberToken`, and `DropMorphs` to drop the columns that `Timestamps`, `SoftDeletes`, `RememberToken`, and `Morphs` add. -->
`DropColumn`은 하나 또는 여러 이름을 받으며 해당 컬럼의 인덱스도 삭제합니다. `DropTimestamps`, `DropSoftDeletes`, `DropRememberToken`, `DropMorphs`를 호출하여 각각 `Timestamps`, `SoftDeletes`, `RememberToken`, `Morphs`가 추가한 컬럼을 삭제할 수도 있습니다.

<a name="indexes"></a>
<!-- ## Indexes -->
## Indexes

<a name="creating-indexes"></a>
<!-- ### Creating indexes -->
### Creating indexes

<!-- An index lets the database find rows without reading the whole table, and a unique index also refuses a second row with the same value. You may add an index on one column with a column modifier, or an index on several columns with a blueprint method: -->
인덱스를 사용하면 데이터베이스가 테이블 전체를 읽지 않고 행을 찾을 수 있으며, 고유 인덱스는 같은 값을 가진 두 번째 행도 거부합니다. 컬럼 수정자로 한 컬럼에 인덱스를 추가하거나 블루프린트 메서드로 여러 컬럼에 인덱스를 추가할 수 있습니다.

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
| `FullText(columns...)` | PostgreSQL, MySQL, MariaDB에서 [full-text search](queries.md#full-text-search)에 대한 전문 검색 인덱스 |
| `SpatialIndex(columns...)` | SQLite를 제외한 데이터베이스에서 `Geometry` 또는 `Geography` 컬럼에 대한 공간 인덱스 |
| `VectorIndex(column)` | PostgreSQL과 MariaDB에서 [vector similarity](queries.md#vector-similarity) 검색을 위한 코사인 거리 인덱스 |

<!-- Laravel names an index `{table}_{columns}_{kind}`, such as `users_email_unique` or `users_team_id_created_at_index`. To give an index another name, call `.Name`: -->
Laravel은 `users_email_unique`나 `users_team_id_created_at_index`처럼 인덱스 이름을 `{table}_{columns}_{kind}`로 지정합니다. 다른 이름을 지정하려면 `.Name`을 호출하세요.

```go
table.Unique("team_id", "email").Name("users_team_email_unique")
```

<!-- To choose an index algorithm, such as `gin` for a PostgreSQL `JSONB` column, call `.Algorithm`: -->
PostgreSQL의 `JSONB` 컬럼에 사용하는 `gin`처럼 인덱스 알고리즘을 선택하려면 `.Algorithm`을 호출하세요.

```go
table.Index("attributes").Algorithm("gin")
```

<!-- On PostgreSQL, a full-text index uses the `english` text search configuration by default. To use another configuration, call `.Language("simple")` on the index, and give your [full-text search](queries.md#full-text-search) the same language so the search can use the index. -->
PostgreSQL의 전문 인덱스는 기본적으로 `english` 텍스트 검색 설정을 사용합니다. 다른 설정을 사용하려면 인덱스에서 `.Language("simple")`을 호출하고, 검색이 인덱스를 사용할 수 있도록 [full-text search](queries.md#full-text-search)에도 같은 언어를 지정하세요.

<a name="renaming-and-dropping-indexes"></a>
<!-- ### Renaming and dropping indexes -->
### Renaming and dropping indexes

<!-- To drop or rename an index, pass the index's name in `Alter`: -->
인덱스를 삭제하거나 이름을 바꾸려면 `Alter`에서 인덱스 이름을 전달하세요.

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.DropUnique("users_email_unique")
	table.DropIndex("users_team_id_created_at_index")
	table.RenameIndex("users_name_index", "users_display_name_index")
})
```

<!-- Use the drop method that matches the kind of index: `DropUnique` for a unique index, `DropFullText`, `DropSpatialIndex`, or `DropVectorIndex` for those kinds, and `DropIndex` for a plain index. `DropPrimary()` takes no arguments, because a table has only one primary key. -->
인덱스 종류에 맞는 삭제 메서드를 사용하세요. 고유 인덱스에는 `DropUnique`, 각 종류에는 `DropFullText`, `DropSpatialIndex`, `DropVectorIndex`, 일반 인덱스에는 `DropIndex`를 사용합니다. 테이블에는 기본 키가 하나뿐이므로 `DropPrimary()`는 인수를 받지 않습니다.

<a name="foreign-keys"></a>
<!-- ## Foreign keys -->
## Foreign keys

<!-- A foreign key makes the database check that a row's key refers to a row that exists. For example, every post belongs to a user, so a post's `user_id` should always match a user's `id`. `Constrained` adds a foreign key to a key column, and finds the referenced table from the column's name, so `user_id` references `id` on `users`: -->
외래 키를 사용하면 데이터베이스가 행의 키가 실제로 존재하는 행을 참조하는지 확인합니다. 예를 들어 모든 게시물은 사용자에게 속하므로 게시물의 `user_id`는 항상 사용자의 `id`와 일치해야 합니다. `Constrained`는 키 컬럼에 외래 키를 추가하고 컬럼 이름으로 참조 테이블을 찾으므로, `user_id`는 `users`의 `id`를 참조합니다.

```go
return schema.Create(ctx, "posts", func(table *schema.Blueprint) {
	table.ID()
	table.ForeignID("user_id").Constrained().CascadeOnDelete()
})
```

<!-- When the column's name doesn't match the table, call `References` with the table's name, and the referenced column if it isn't `id`. To add a foreign key on columns you've already defined, such as a key made of several columns, pass the columns to `Foreign`. Chain column modifiers such as `.Nullable()` before `Constrained` or `References`, because those methods return the foreign key rather than the column: -->
컬럼 이름이 테이블과 일치하지 않으면 테이블 이름을 전달하여 `References`를 호출하고, 참조 컬럼이 `id`가 아니면 그 컬럼도 전달하세요. 여러 컬럼으로 구성된 키처럼 이미 정의한 컬럼에 외래 키를 추가하려면 `Foreign`에 컬럼을 전달하세요. `Constrained`나 `References`는 컬럼 대신 외래 키를 반환하므로, `.Nullable()` 같은 컬럼 수정자는 이 메서드들 앞에 연결하세요.

```go
table.ForeignID("author_id").Nullable().References("users").NullOnDelete()
table.ForeignUUID("team_uuid").References("teams", "uuid")
table.Foreign("order_number").References("orders", "number").CascadeOnUpdate()
```

<!-- When the referenced row is deleted or its key changes, the database needs to know what to do with the rows that refer to it. Choose with these methods: -->
참조 대상 행이 삭제되거나 키가 변경될 때, 데이터베이스는 이를 참조하는 행을 어떻게 처리할지 알아야 합니다. 다음 메서드로 선택하세요.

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
| `CascadeOnDelete()`, `CascadeOnUpdate()` | 행을 삭제하거나 해당 키를 변경합니다 |
| `RestrictOnDelete()`, `RestrictOnUpdate()` | 변경을 거부합니다 |
| `NullOnDelete()`, `NullOnUpdate()` | 키를 NULL로 설정합니다 |
| `NoActionOnDelete()`, `NoActionOnUpdate()` | 변경을 거부하며, 명령문이 끝날 때 검사합니다 |

<!-- Laravel names a foreign key `{table}_{columns}_foreign`, such as `posts_user_id_foreign`, and you may give it another name with `.Name`. To drop a foreign key, pass its name to `DropForeign`. To drop a foreign key and its column together, call `DropConstrainedForeignID` with the column's name: -->
Laravel은 `posts_user_id_foreign`처럼 외래 키 이름을 `{table}_{columns}_foreign`으로 지정하며, `.Name`으로 다른 이름을 지정할 수 있습니다. 외래 키를 삭제하려면 `DropForeign`에 이름을 전달하세요. 외래 키와 컬럼을 함께 삭제하려면 컬럼 이름을 전달하여 `DropConstrainedForeignID`를 호출하세요.

```go
table.DropForeign("posts_user_id_foreign")
table.DropConstrainedForeignID("author_id")
```

<a name="turning-foreign-key-checks-off"></a>
<!-- ### Turning foreign key checks off -->
### Turning foreign key checks off

<!-- When you clear or seed related tables, foreign keys force an order on you. For example, you'd have to delete the comments before the posts they belong to. `schema.WithoutForeignKeyConstraints` runs your function in a transaction with foreign key checks off, and turns the checks back on when the transaction ends, even if your function returns an error. You may call it in a migration, a [seeder](seeding.md), or a console command: -->
관련 테이블을 비우거나 시드 데이터를 넣을 때 외래 키는 처리 순서를 강제합니다. 예를 들어 게시물을 삭제하기 전에 그 게시물의 댓글을 삭제해야 합니다. `schema.WithoutForeignKeyConstraints`는 외래 키 검사를 끈 트랜잭션에서 함수를 실행하며, 함수가 오류를 반환하더라도 트랜잭션이 끝나면 검사를 다시 켭니다. 마이그레이션, [seeder](seeding.md), 콘솔 명령어에서 호출할 수 있습니다.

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
외래 키 검사는 트랜잭션의 연결에서만 꺼지므로, 내부 쿼리는 함수의 `ctx`로 실행하세요.

<!-- On PostgreSQL and SQLite, every reference must be valid again by the time your function returns. SQLite checks every reference before the commit. PostgreSQL can't turn checks off, so it only delays the checks of foreign keys created with `.Deferrable()` until the commit: -->
PostgreSQL과 SQLite에서는 함수가 반환될 때까지 모든 참조가 다시 유효해야 합니다. SQLite는 커밋 전에 모든 참조를 검사합니다. PostgreSQL은 검사를 끌 수 없으므로, `.Deferrable()`로 만든 외래 키의 검사만 커밋까지 지연합니다.

```go
table.ForeignID("post_id").Constrained().Deferrable()
```

<a name="check-constraints"></a>
<!-- ## Check constraints -->
## Check constraints

<!-- A check constraint is a condition every row must meet, such as a product price that's never negative. The database refuses any insert or update that breaks the condition, no matter which code writes the row. Give the check a name, and write its condition in SQL: -->
검사 제약 조건은 상품 가격이 음수가 되지 않는 것처럼 모든 행이 충족해야 하는 조건입니다. 어떤 코드가 행을 기록하든 데이터베이스는 이 조건을 어기는 삽입이나 갱신을 거부합니다. 검사에 이름을 지정하고 조건을 SQL로 작성하세요.

```go
return schema.Create(ctx, "products", func(table *schema.Blueprint) {
	table.ID()
	table.Decimal("price", 8, 2)
	table.Check("products_price_check", "price >= 0")
})
```

<!-- A check's condition can't take bound arguments, so write each value into the SQL. To remove a check, pass its name to `table.DropCheck("products_price_check")` in `Alter`. -->
검사 조건은 바인딩된 인수를 받을 수 없으므로 각 값을 SQL에 직접 작성하세요. 검사를 제거하려면 `Alter` 안에서 `table.DropCheck("products_price_check")`에 이름을 전달하세요.

<a name="vector-columns"></a>
<!-- ## Vector columns -->
## Vector columns

<!-- If your application searches documents by meaning, such as finding help articles similar to a user's question, you'll store an embedding for each document in a vector column. A vector column holds the number of dimensions your AI model's embeddings have, and works with [vector similarity](queries.md#vector-similarity) queries. Vector columns work on PostgreSQL with the pgvector extension, and on MariaDB 11.7 or later. -->
사용자 질문과 유사한 도움말을 찾는 것처럼 애플리케이션이 의미로 문서를 검색한다면 각 문서의 임베딩을 벡터 컬럼에 저장합니다. 벡터 컬럼은 AI 모델의 임베딩 차원 수에 맞춰 값을 저장하고 [vector similarity](queries.md#vector-similarity) 쿼리와 함께 사용합니다. 벡터 컬럼은 pgvector 확장을 설치한 PostgreSQL과 MariaDB 11.7 이상에서 동작합니다.

<!-- On PostgreSQL, `schema.EnsureVectorExtension` installs pgvector if the database doesn't have the extension yet. MariaDB has vectors built in, so on MariaDB the function does nothing: -->
PostgreSQL에서 데이터베이스에 확장이 아직 없으면 `schema.EnsureVectorExtension`이 pgvector를 설치합니다. MariaDB는 벡터를 기본 제공하므로 이 함수는 MariaDB에서 아무 작업도 하지 않습니다.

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

<!-- Calling `.Index()` on a vector column adds a cosine-distance index, so similarity searches don't read every row. To index a vector column that already exists, call `table.VectorIndex("embedding")` in `Alter` rather than `table.Index("embedding")`. MariaDB indexes at most one vector column per table, and the column must be `not null`. -->
벡터 컬럼에서 `.Index()`를 호출하면 코사인 거리 인덱스를 추가하므로 유사도 검색에서 모든 행을 읽지 않습니다. 기존 벡터 컬럼에 인덱스를 추가하려면 `Alter`에서 `table.Index("embedding")` 대신 `table.VectorIndex("embedding")`를 호출하세요. MariaDB는 테이블당 최대 하나의 벡터 컬럼에 인덱스를 만들며, 그 컬럼은 `not null`이어야 합니다.

<a name="changing-large-tables"></a>
<!-- ## Changing large tables -->
## Changing large tables

<!-- A change that finishes at once on a new table can block a busy production table for minutes, while the database copies its rows or holds a lock on it. PostgreSQL, MySQL, and MariaDB each offer options that keep a table available while you change it. -->
새 테이블에서 즉시 끝나는 변경이라도 사용량이 많은 운영 테이블에서는 데이터베이스가 행을 복사하거나 잠금을 유지하는 동안 몇 분간 테이블을 차단할 수 있습니다. PostgreSQL, MySQL, MariaDB는 각각 변경 중에도 테이블을 사용할 수 있게 하는 옵션을 제공합니다.

<!-- On PostgreSQL, building an index blocks writes to the table until the index is ready. Call `.Online()` to build the index concurrently, so writes continue. PostgreSQL can't build an index concurrently inside a transaction, so set `NoTransaction` on the migration's entry in `All` to [run the migration without a transaction](migrations.md#running-a-migration-without-a-transaction). Other databases ignore `.Online()`: -->
PostgreSQL에서 인덱스를 생성하면 인덱스가 준비될 때까지 테이블 쓰기가 차단됩니다. 쓰기를 계속하려면 `.Online()`을 호출하여 인덱스를 동시에 생성하세요. PostgreSQL은 트랜잭션 안에서 인덱스를 동시에 생성할 수 없으므로, `All`의 마이그레이션 항목에 `NoTransaction`을 설정하여 [run the migration without a transaction](migrations.md#running-a-migration-without-a-transaction)을 적용하세요. 다른 데이터베이스는 `.Online()`을 무시합니다.

```go
// database/migrations/migrations.go
var All = []db.Migration{
	// ...
	{Name: "2026_11_12_090000_index_users_last_seen_at", Run: indexUsersLastSeenAt, NoTransaction: true},
}
```

```go
// database/migrations/2026_11_12_090000_index_users_last_seen_at.go
func indexUsersLastSeenAt(ctx context.Context) error {
	return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
		table.Index("last_seen_at").Online()
	})
}
```

<!-- On MySQL and MariaDB, `.Instant()` adds, changes, or drops a column by changing only the table's metadata, without copying its rows. `.Lock(...)` on a column, an index, or a foreign key sets the strongest lock the database may take while it makes the change: `schema.LockNone` lets reads and writes go on, and `schema.LockShared` lets reads go on while writes wait. If the database can't make the change within those limits, the statement fails rather than copy or lock the table, so you find out before a deploy stalls. Other databases ignore both: -->
MySQL과 MariaDB에서 `.Instant()`는 행을 복사하지 않고 테이블 메타데이터만 변경하여 컬럼을 추가, 변경, 삭제합니다. 컬럼, 인덱스, 외래 키에 지정한 `.Lock(...)`은 변경 중 데이터베이스가 획득할 수 있는 최대 잠금 수준을 설정합니다. `schema.LockNone`은 읽기와 쓰기를 계속 허용하고, `schema.LockShared`는 쓰기를 대기시키면서 읽기를 허용합니다. 데이터베이스가 이 제한 내에서 변경할 수 없으면 테이블을 복사하거나 잠그는 대신 문장이 실패하므로 배포가 멈추기 전에 알 수 있습니다. 다른 데이터베이스는 두 옵션을 모두 무시합니다.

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
이전 배포에서 수동으로 컬럼을 추가했는지 확인하는 등, 마이그레이션이 데이터베이스의 현재 구성을 알아야 할 때가 있습니다. `schema.HasTable`과 `schema.HasColumn`은 데이터베이스의 현재 스키마를 읽습니다.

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
`schema` 패키지는 데이터베이스 스키마를 읽는 다음 함수를 제공합니다.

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
| `HasColumn(ctx, table, column)`, `HasColumns(ctx, table, columns...)` | 테이블에 해당 컬럼 또는 지정된 모든 컬럼이 있는지 여부 |
| `HasView(ctx, view)` | 뷰 존재 여부 |
| `HasIndex(ctx, table, nameOrColumns...)`, `HasUnique(...)` | 테이블에 해당 이름의 인덱스 또는 고유 인덱스가 있거나, 지정된 컬럼에 해당 순서대로 인덱스 또는 고유 인덱스가 있는지 여부 |
| `Tables(ctx)`, `Views(ctx)` | 데이터베이스의 테이블과 뷰 |
| `Columns(ctx, table)`, `Indexes(ctx, table)`, `ForeignKeys(ctx, table)` | 테이블의 컬럼, 인덱스, 외래 키 |
| `Types(ctx)` | enum과 같은 PostgreSQL 데이터베이스 자체의 타입 |

<!-- `Columns` returns each column's type and default as the database reports them, so the same column reads differently on PostgreSQL, MySQL, MariaDB, and SQLite. -->
`Columns`는 데이터베이스가 보고하는 각 컬럼의 타입과 기본값을 그대로 반환하므로, 같은 컬럼도 PostgreSQL, MySQL, MariaDB, SQLite에서 다르게 읽힙니다.
