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
データベースごとに `CREATE TABLE` と `ALTER TABLE` の構文が少し異なるため、PostgreSQL 用の SQL で記述したテーブルが、チームメンバーのノートパソコンの SQLite データベースでは動作しないことがあります。Laravel のスキーマビルダーを使えば、テーブル、カラム、インデックスを Go で一度だけ定義できます。Laravel が使用するデータベース向けの SQL を生成するため、同じコードが PostgreSQL、MySQL、MariaDB、SQLite で動作します。

<!-- You'll use the schema builder in [migrations](migrations.md) most of the time. The functions of the `schema` package change the tables of the database that `ctx` runs on, which in a migration is the migration's transaction. For example, this migration passes `schema.Create` a function that describes a `posts` table: -->
スキーマビルダーは主に [migrations](migrations.md) で使います。`schema` パッケージの関数は、`ctx` が実行されるデータベースのテーブルを変更します。マイグレーションでは、そのマイグレーションのトランザクション内で実行されます。例えば、次のマイグレーションは `posts` テーブルを定義する関数を `schema.Create` に渡します。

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
`schema` パッケージの各関数は、呼び出されるとすぐに変更を実行してエラーを返します。そのため、複数の変更を行うマイグレーションでは、次の変更に進む前に各エラーを確認します。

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
新しいテーブルを作成するには、`schema.Create` にテーブル名と関数を渡してください。関数は `*schema.Blueprint` を受け取り、このブループリントにテーブルのカラム、インデックス、外部キーを追加します。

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
既存のテーブルを変更するには、同じ形式の関数で `schema.Alter` を呼び出してください。`Alter` は定義した各カラムをテーブルに追加し、`RenameColumn` や `DropColumn` などのメソッドは既存のカラムを変更します。

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.Integer("votes").Default(0)
	table.RenameColumn("bio", "about")
	table.DropColumn("legacy_flags")
})
```

<!-- SQLite can't make some changes in place, such as changing or dropping a column or adding a foreign key. For those changes, Laravel rebuilds the table for you and keeps its rows and indexes. -->
SQLite は、カラムの変更や削除、外部キーの追加など、一部の変更をその場で行えません。このような変更では、Laravel が行とインデックスを維持しながらテーブルを再構築します。

<a name="renaming-and-dropping-tables"></a>
<!-- ### Renaming and dropping tables -->
### Renaming and dropping tables

<!-- To give a table a new name, call `schema.Rename`. To delete a table and its rows, call `schema.Drop` or `schema.DropIfExists`: -->
テーブル名を変更するには、`schema.Rename` を呼び出してください。テーブルとその行を削除するには、`schema.Drop` または `schema.DropIfExists` を呼び出してください。

```go
if err := schema.Rename(ctx, "articles", "posts"); err != nil {
	return err
}

return schema.Drop(ctx, "legacy_posts")
```

<!-- `Drop` returns an error when the table doesn't exist, and `DropIfExists` doesn't. Renaming a table doesn't rename its indexes or foreign keys, so a later migration drops them by their old names, such as `articles_user_id_foreign`. -->
テーブルが存在しない場合、`Drop` はエラーを返しますが、`DropIfExists` は返しません。テーブル名を変更してもインデックスや外部キーの名前は変わらないため、後のマイグレーションで削除するときは `articles_user_id_foreign` などの元の名前を使います。

<a name="table-options"></a>
<!-- ### Table options -->
### Table options

<!-- You may set these options on the blueprint in `Create`. MySQL and MariaDB use all of them, and other databases ignore the options they don't support: -->
`Create` のブループリントで、次のオプションを設定できます。MySQL と MariaDB はすべてのオプションを使い、その他のデータベースは対応していないオプションを無視します。

<!--
| Method | Effect |
| --- | --- |
| `table.Temporary()` | Creates a temporary table, which only this database session sees |
| `table.Engine("InnoDB")` | Sets the MySQL and MariaDB storage engine |
| `table.Charset("utf8mb4")` | Sets the MySQL and MariaDB default character set |
| `table.Collation("utf8mb4_unicode_ci")` | Sets the MySQL and MariaDB default collation |
| `table.Comment("Blog posts")` | Adds a comment on PostgreSQL, MySQL, and MariaDB. It works in `Alter` too |
-->
| メソッド | 効果 |
| --- | --- |
| `table.Temporary()` | このデータベースセッションからのみ参照できる一時テーブルを作成します |
| `table.Engine("InnoDB")` | MySQLとMariaDBのストレージエンジンを設定します |
| `table.Charset("utf8mb4")` | MySQLとMariaDBのデフォルトの文字セットを設定します |
| `table.Collation("utf8mb4_unicode_ci")` | MySQLとMariaDBのデフォルトの照合順序を設定します |
| `table.Comment("Blog posts")` | PostgreSQL、MySQL、MariaDBでコメントを追加します。`Alter`でも機能します |

<a name="columns"></a>
<!-- ## Columns -->
## Columns

<a name="column-types"></a>
<!-- ### Column types -->
### Column types

<!-- The blueprint has a method for each common column type. Unless the method is shown with `()`, it takes the column's name: -->
ブループリントには、一般的な各カラム型に対応するメソッドがあります。`()` 付きで示したメソッド以外は、カラム名を受け取ります。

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
| メソッド | カラム |
| --- | --- |
| `ID()` | `id`という名前の自動インクリメントする大きな整数の主キー |
| `Increments`, `BigIncrements`, `MediumIncrements`, `SmallIncrements`, `TinyIncrements` | 指定されたサイズの自動インクリメントする整数の主キー |
| `Integer`, `BigInteger`, `MediumInteger`, `SmallInteger`, `TinyInteger` | 指定されたサイズの整数 |
| `Float`, `Double` | 浮動小数点数 |
| `Decimal(name, total, places)` | 全体で`total`桁、そのうち小数点以下が`places`桁の正確な十進数 |
| `Boolean` | 真偽値 |
| `Char`, `String` | 最大255文字のテキスト。`.Length(n)`で別の長さを設定できます |
| `TinyText`, `Text`, `MediumText`, `LongText` | より長いテキスト。サイズを区別するのはMySQLとMariaDBのみです |
| `Enum(name, "draft", "published")` | 列挙された値のいずれかでなければならないテキスト |
| `Set(name, "parking", "wifi")` | MySQLとMariaDBでは、列挙された値を任意の数だけ指定できます |
| `JSON`, `JSONB` | JSONドキュメント。`JSONB`を区別するのはPostgreSQLのみです |
| `Date`, `Time`, `TimeTZ` | 日付または時刻。`TimeTZ`のタイムゾーンを保存するのはPostgreSQLのみです |
| `DateTime` | 開催場所にかかわらず9:00に行われる予定のような、タイムゾーンを持たない現地の日付と時刻 |
| `Timestamp` | LaravelがUTCで書き込む時点。PostgreSQLでは`timestamp`、MySQL、MariaDB、SQLiteでは`datetime` |
| `Timestamps()` | nullを許容する`created_at`と`updated_at`のタイムスタンプ |
| `SoftDeletes()` | nullを許容する`deleted_at`タイムスタンプ |
| `TimestampTZ`, `TimestampsTZ()`, `SoftDeletesTZ()` | タイムゾーン付きの同じカラム。PostgreSQLでは`timestamp with time zone`、その他のデータベースでは`Timestamp`と同じです |
| `Year` | 年 |
| `Binary` | バイナリデータ |
| `UUID`, `ULID` | UUIDまたはULID |
| `ForeignID`, `ForeignUUID`, `ForeignULID` | [a foreign key](#foreign-keys)に使用できる、別のテーブルのキー |
| `IPAddress`, `MACAddress` | ネットワークアドレス |
| `Geometry`, `Geography` | 空間値。PostgreSQLにはPostGIS拡張が必要です |
| `Vector(name, dimensions)` | [vector columns](#vector-columns)用の固定長の埋め込み |
| `Morphs`, `UUIDMorphs`, `ULIDMorphs`とその`Nullable`形式 | 両方にインデックスが設定された`{name}_type`と`{name}_id`のカラム |
| `RememberToken()` | nullを許容する100文字の`remember_token` |

<!-- Each column reads into the same Go type on every database, whether you scan it into a [model](models.md) or your own struct: -->
[model](models.md) に読み取る場合も独自の構造体に読み取る場合も、各カラムはどのデータベースでも同じ Go の型に読み取られます。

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
| カラム | Goの型 |
| --- | --- |
| `ID`、`ForeignID`、および整数型 | `int64`、または`int32`のようなより小さい整数型 |
| `Float`、`Double` | `float64` |
| `Decimal` | [`numeric.Decimal`](database.md#dates-times-and-decimals)。桁が失われることはありません |
| `Boolean` | `bool` |
| `Char`、`String`、テキスト型、`Enum`、`Set`、`ULID`、および`MACAddress` | `string` |
| `UUID`、`ForeignUUID` | 標準ライブラリの`uuid`パッケージにある`uuid.UUID` |
| `IPAddress` | `net/netip`の`netip.Addr` |
| `JSON`、`JSONB` | [`db.JSON`](database.md#json-columns-and-types-of-your-own)内の独自の型、または`string`か`[]byte` |
| `Date` | [`date.Date`](time.md#calendar-dates)、または`time.Time` |
| `DateTime`、`Timestamp`、`TimestampTZ`、および`Timestamps()`、`SoftDeletes()`とその`TZ`形式のカラム | `time.Time` |
| `Time`、`TimeTZ` | `string` |
| `Year` | `int64` |
| `Binary` | `[]byte` |
| `Vector` | `db.Vector` |

<!-- When a column is `.Nullable()`, read it into a pointer to its type, such as `*string` or `*time.Time`. The pointer is nil when the column holds NULL. -->
カラムが`.Nullable()`の場合は、`*string`や`*time.Time`のように、その型へのポインタに読み込みます。カラムの値がNULLの場合、ポインタはnilになります。

<a name="column-modifiers"></a>
<!-- ### Column modifiers -->
### Column modifiers

<!-- Columns are `not null` unless you say otherwise. To change a column's definition, chain modifiers onto the column. For example, this column holds up to 50 characters, allows NULL, and has a comment: -->
特に指定しなければ、カラムは `not null` です。カラム定義を変更するには、カラムに修飾子をチェーンしてください。例えば、次のカラムは最大 50 文字を格納し、NULL を許可し、コメントを持ちます。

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
| 修飾子 | 効果 |
| --- | --- |
| `.Nullable()` | NULLを許可します |
| `.Default(value)` | カラムを省略した挿入時に使用する[default value](#defaults)を設定します |
| `.UseCurrent()` | 日付または時刻カラムのデフォルト値を現在時刻に設定します |
| `.UseCurrentOnUpdate()` | MySQLとMariaDBでは、行が変更されるたびにタイムスタンプを現在時刻に設定します |
| `.StoredAs(expr)`, `.VirtualAs(expr)` | [generated column](#generated-columns)を定義します |
| `.Unsigned()` | MySQLとMariaDBで数値を符号なしにします |
| `.AutoIncrement()` | 整数を自動インクリメントにし、主キーにも設定します |
| `.StartingValue(1000)` | PostgreSQL、MySQL、MariaDBで自動インクリメントカラムの初期値を設定します |
| `.Length(n)` | `String`、`Char`、`Binary`カラムの長さを設定します |
| `.Precision(n)` | 接続の[time precision](database.md#time-precision)の代わりに時刻カラムが保持する秒の小数部の桁数、または`Float`のビット数を設定します |
| `.Comment(text)` | PostgreSQL、MySQL、MariaDBでコメントを追加します |
| `.Charset(name)`, `.Collation(name)` | MySQLとMariaDBでテキストカラムの文字セットまたは照合順序を設定します |
| `.After(column)`, `.First()` | MySQLとMariaDBで新しいカラムを配置します |
| `.Invisible()` | MySQLとMariaDBでカラムを`select *`から除外します |
| `.Instant()`, `.Lock(schema.LockNone)` | MySQLとMariaDBで、行をコピーせず、書き込みをブロックせずに[large table](#changing-large-tables)を変更します |
| `.Primary()`, `.Unique()`, `.Index()`, `.FullText()`, `.SpatialIndex()` | カラムに[index](#indexes)を追加します |

<!-- To add several columns after a given column on MySQL or MariaDB, such as the lines of an address after `password`, define them inside `table.After`. Each column goes right after the column before it, so the columns keep the order you write them in. Other databases add the columns at the end of the table: -->
MySQL や MariaDB で、`password` の後に住所の各行を追加するなど、特定のカラムの後に複数のカラムを追加するには、`table.After` の中で定義してください。各カラムは直前のカラムのすぐ後に配置されるため、記述した順序が維持されます。その他のデータベースでは、テーブルの末尾にカラムを追加します。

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
デフォルト値は、挿入時にカラムを省略したときにそのカラムを埋めます。`.Default` は、文字列、数値、bool、または `db.Raw` の生の式を受け取ります。Laravel は文字列、数値、bool をデータベースのリテラルとしてエスケープし、`db.Raw` の式は記述したとおりに SQL へコピーします。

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
MySQL は、この例の `(current_date)` のように括弧で囲まれた式だけをデフォルト値として受け付けます。PostgreSQL と SQLite もこの括弧を受け付けます。

<!-- For a [model](models.md) to leave a column out of its insert so the database's default applies, tag the model's field [`db:",default"`](models.md#database-defaults). -->
[model](models.md) が挿入時にカラムを省略してデータベースのデフォルト値を適用するには、モデルのフィールドに [`db:",default"`](models.md#database-defaults) タグを付けてください。

<a name="generated-columns"></a>
<!-- ### Generated columns -->
### Generated columns

<!-- Sometimes a column's value always follows from other columns in the same row, such as a line item's total. A generated column lets the database compute that value for you. Pass the SQL expression to `StoredAs` or `VirtualAs`: -->
明細項目の合計など、カラムの値が常に同じ行のほかのカラムから決まる場合があります。生成カラムを使うと、データベースにその値を計算させられます。`StoredAs` または `VirtualAs` に SQL 式を渡してください。

```go
return schema.Create(ctx, "line_items", func(table *schema.Blueprint) {
	table.ID()
	table.Integer("price")
	table.Integer("quantity")
	table.Integer("total").StoredAs("price * quantity")
})
```

<!-- `StoredAs` computes the value whenever a row is inserted or updated, and stores the value in the table. `VirtualAs` computes the value each time you read the column, and needs PostgreSQL 18 or later on PostgreSQL. -->
`StoredAs` は、行が挿入または更新されるたびに値を計算し、テーブルに保存します。`VirtualAs` はカラムを読み取るたびに値を計算し、PostgreSQL では PostgreSQL 18 以降が必要です。

<a name="changing-columns"></a>
<!-- ### Changing columns -->
### Changing columns

<!-- To change an existing column's type or modifiers, define the column again in `Alter` and end the chain with `.Change()`: -->
既存のカラムの型や修飾子を変更するには、`Alter` でカラムを再定義し、チェーンを `.Change()` で終えてください。

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.String("name").Length(100).Nullable().Change()
})
```

<!-- The new definition replaces the old one, so list every modifier the column should keep. For example, a nullable column that you don't mark `.Nullable()` again becomes `not null`. -->
新しい定義は以前の定義を置き換えるため、カラムで維持する修飾子をすべて指定してください。例えば、NULL を許可するカラムに再び `.Nullable()` を付けないと、`not null` になります。

<!-- When PostgreSQL can't convert a column's existing values to the new type on its own, pass a cast to `.Using`: -->
PostgreSQL がカラムの既存の値を新しい型に自動で変換できない場合は、`.Using` にキャストを渡してください。

```go
table.Date("birthday").Change().Using("birthday::date")
```

<a name="renaming-and-dropping-columns"></a>
<!-- ### Renaming and dropping columns -->
### Renaming and dropping columns

<!-- To rename or remove columns, call `RenameColumn` and `DropColumn` in `Alter`: -->
カラムの名前変更や削除には、`Alter` で `RenameColumn` と `DropColumn` を呼び出してください。

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.RenameColumn("bio", "about")
	table.DropColumn("legacy_flags", "legacy_notes")
})
```

<!-- `DropColumn` takes one name or several, and also drops the indexes on those columns. You may also call `DropTimestamps`, `DropSoftDeletes`, `DropRememberToken`, and `DropMorphs` to drop the columns that `Timestamps`, `SoftDeletes`, `RememberToken`, and `Morphs` add. -->
`DropColumn` は 1 つまたは複数の名前を受け取り、それらのカラムのインデックスも削除します。`DropTimestamps`、`DropSoftDeletes`、`DropRememberToken`、`DropMorphs` を呼び出して、それぞれ `Timestamps`、`SoftDeletes`、`RememberToken`、`Morphs` が追加するカラムを削除することもできます。

<a name="indexes"></a>
<!-- ## Indexes -->
## Indexes

<a name="creating-indexes"></a>
<!-- ### Creating indexes -->
### Creating indexes

<!-- An index lets the database find rows without reading the whole table, and a unique index also refuses a second row with the same value. You may add an index on one column with a column modifier, or an index on several columns with a blueprint method: -->
インデックスを使うと、データベースはテーブル全体を読まずに行を検索でき、一意インデックスは同じ値を持つ 2 番目の行も拒否します。カラム修飾子で単一カラムにインデックスを追加したり、ブループリントのメソッドで複数のカラムにインデックスを追加したりできます。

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
| メソッド | インデックス |
| --- | --- |
| `Primary(columns...)` | 主キー |
| `Unique(columns...)` | ユニークインデックス |
| `Index(columns...)` | インデックス |
| `FullText(columns...)` | PostgreSQL、MySQL、MariaDBにおける[full-text search](queries.md#full-text-search)の全文検索インデックス |
| `SpatialIndex(columns...)` | SQLiteを除く、`Geometry`または`Geography`カラムの空間インデックス |
| `VectorIndex(column)` | PostgreSQLとMariaDBにおける[vector similarity](queries.md#vector-similarity)検索用のコサイン距離インデックス |

<!-- Laravel names an index `{table}_{columns}_{kind}`, such as `users_email_unique` or `users_team_id_created_at_index`. To give an index another name, call `.Name`: -->
Laravel は、`users_email_unique` や `users_team_id_created_at_index` のように、インデックスを `{table}_{columns}_{kind}` と命名します。別の名前を付けるには、`.Name` を呼び出してください。

```go
table.Unique("team_id", "email").Name("users_team_email_unique")
```

<!-- To choose an index algorithm, such as `gin` for a PostgreSQL `JSONB` column, call `.Algorithm`: -->
PostgreSQL の `JSONB` カラムに使う `gin` などのインデックスアルゴリズムを選ぶには、`.Algorithm` を呼び出してください。

```go
table.Index("attributes").Algorithm("gin")
```

<!-- On PostgreSQL, a full-text index uses the `english` text search configuration by default. To use another configuration, call `.Language("simple")` on the index, and give your [full-text search](queries.md#full-text-search) the same language so the search can use the index. -->
PostgreSQL の全文インデックスは、デフォルトで `english` のテキスト検索設定を使います。別の設定を使うには、インデックスで `.Language("simple")` を呼び出し、検索でインデックスを利用できるように [full-text search](queries.md#full-text-search) にも同じ言語を指定してください。

<a name="renaming-and-dropping-indexes"></a>
<!-- ### Renaming and dropping indexes -->
### Renaming and dropping indexes

<!-- To drop or rename an index, pass the index's name in `Alter`: -->
インデックスの削除や名前変更には、`Alter` でインデックス名を渡してください。

```go
return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
	table.DropUnique("users_email_unique")
	table.DropIndex("users_team_id_created_at_index")
	table.RenameIndex("users_name_index", "users_display_name_index")
})
```

<!-- Use the drop method that matches the kind of index: `DropUnique` for a unique index, `DropFullText`, `DropSpatialIndex`, or `DropVectorIndex` for those kinds, and `DropIndex` for a plain index. `DropPrimary()` takes no arguments, because a table has only one primary key. -->
インデックスの種類に対応する削除メソッドを使ってください。一意インデックスには `DropUnique`、それぞれの種類には `DropFullText`、`DropSpatialIndex`、`DropVectorIndex`、通常のインデックスには `DropIndex` を使います。テーブルの主キーは 1 つだけなので、`DropPrimary()` は引数を取りません。

<a name="foreign-keys"></a>
<!-- ## Foreign keys -->
## Foreign keys

<!-- A foreign key makes the database check that a row's key refers to a row that exists. For example, every post belongs to a user, so a post's `user_id` should always match a user's `id`. `Constrained` adds a foreign key to a key column, and finds the referenced table from the column's name, so `user_id` references `id` on `users`: -->
外部キーは、行のキーが実在する行を参照していることをデータベースに確認させます。例えば、すべての記事はユーザーに属するため、記事の `user_id` は常にユーザーの `id` と一致する必要があります。`Constrained` はキーカラムに外部キーを追加し、カラム名から参照先テーブルを特定するため、`user_id` は `users` の `id` を参照します。

```go
return schema.Create(ctx, "posts", func(table *schema.Blueprint) {
	table.ID()
	table.ForeignID("user_id").Constrained().CascadeOnDelete()
})
```

<!-- When the column's name doesn't match the table, call `References` with the table's name, and the referenced column if it isn't `id`. To add a foreign key on columns you've already defined, such as a key made of several columns, pass the columns to `Foreign`. Chain column modifiers such as `.Nullable()` before `Constrained` or `References`, because those methods return the foreign key rather than the column: -->
カラム名がテーブルと一致しない場合は、テーブル名を渡して `References` を呼び出し、参照先のカラムが `id` でなければそのカラムも渡してください。複数カラムからなるキーなど、定義済みのカラムに外部キーを追加するには、`Foreign` にカラムを渡してください。`Constrained` や `References` はカラムではなく外部キーを返すため、`.Nullable()` などのカラム修飾子はそれらのメソッドの前にチェーンしてください。

```go
table.ForeignID("author_id").Nullable().References("users").NullOnDelete()
table.ForeignUUID("team_uuid").References("teams", "uuid")
table.Foreign("order_number").References("orders", "number").CascadeOnUpdate()
```

<!-- When the referenced row is deleted or its key changes, the database needs to know what to do with the rows that refer to it. Choose with these methods: -->
参照先の行が削除されたり、そのキーが変わったりした場合、データベースは参照元の行をどう扱うかを知る必要があります。次のメソッドで選択してください。

<!--
| Method | Effect |
| --- | --- |
| `CascadeOnDelete()`, `CascadeOnUpdate()` | Deletes the row, or changes its key |
| `RestrictOnDelete()`, `RestrictOnUpdate()` | Refuses the change |
| `NullOnDelete()`, `NullOnUpdate()` | Sets the key to NULL |
| `NoActionOnDelete()`, `NoActionOnUpdate()` | Refuses the change, checked at the end of the statement |
-->
| メソッド | 効果 |
| --- | --- |
| `CascadeOnDelete()`, `CascadeOnUpdate()` | 行を削除するか、そのキーを変更します |
| `RestrictOnDelete()`, `RestrictOnUpdate()` | 変更を拒否します |
| `NullOnDelete()`, `NullOnUpdate()` | キーをNULLに設定します |
| `NoActionOnDelete()`, `NoActionOnUpdate()` | 変更を拒否します。チェックはステートメントの終了時に行われます |

<!-- Laravel names a foreign key `{table}_{columns}_foreign`, such as `posts_user_id_foreign`, and you may give it another name with `.Name`. To drop a foreign key, pass its name to `DropForeign`. To drop a foreign key and its column together, call `DropConstrainedForeignID` with the column's name: -->
Laravel は、`posts_user_id_foreign` のように外部キーを `{table}_{columns}_foreign` と命名します。`.Name` で別の名前を付けることもできます。外部キーを削除するには、`DropForeign` に名前を渡してください。外部キーとそのカラムを一緒に削除するには、カラム名を渡して `DropConstrainedForeignID` を呼び出してください。

```go
table.DropForeign("posts_user_id_foreign")
table.DropConstrainedForeignID("author_id")
```

<a name="turning-foreign-key-checks-off"></a>
<!-- ### Turning foreign key checks off -->
### Turning foreign key checks off

<!-- When you clear or seed related tables, foreign keys force an order on you. For example, you'd have to delete the comments before the posts they belong to. `schema.WithoutForeignKeyConstraints` runs your function in a transaction with foreign key checks off, and turns the checks back on when the transaction ends, even if your function returns an error. You may call it in a migration, a [seeder](seeding.md), or a console command: -->
関連するテーブルを空にしたりシードデータを投入したりするとき、外部キーによって処理順序が制約されます。例えば、記事を削除する前に、その記事のコメントを削除する必要があります。`schema.WithoutForeignKeyConstraints` は、外部キー検査を無効にしたトランザクションで関数を実行し、関数がエラーを返してもトランザクション終了時に検査を再び有効にします。マイグレーション、[seeder](seeding.md)、コンソールコマンドで呼び出せます。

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
検査が無効になるのはトランザクションの接続だけなので、内部のクエリは関数の `ctx` で実行してください。

<!-- On PostgreSQL and SQLite, every reference must be valid again by the time your function returns. SQLite checks every reference before the commit. PostgreSQL can't turn checks off, so it only delays the checks of foreign keys created with `.Deferrable()` until the commit: -->
PostgreSQL と SQLite では、関数が返るまでにすべての参照が再び有効になる必要があります。SQLite はコミット前にすべての参照を検査します。PostgreSQL は検査を無効にできないため、`.Deferrable()` で作成した外部キーの検査だけをコミットまで遅延します。

```go
table.ForeignID("post_id").Constrained().Deferrable()
```

<a name="check-constraints"></a>
<!-- ## Check constraints -->
## Check constraints

<!-- A check constraint is a condition every row must meet, such as a product price that's never negative. The database refuses any insert or update that breaks the condition, no matter which code writes the row. Give the check a name, and write its condition in SQL: -->
チェック制約は、商品価格が負にならないことなど、すべての行が満たす必要のある条件です。どのコードが行を書き込んでも、データベースは条件に違反する挿入や更新を拒否します。チェックに名前を付け、条件を SQL で記述してください。

```go
return schema.Create(ctx, "products", func(table *schema.Blueprint) {
	table.ID()
	table.Decimal("price", 8, 2)
	table.Check("products_price_check", "price >= 0")
})
```

<!-- A check's condition can't take bound arguments, so write each value into the SQL. To remove a check, pass its name to `table.DropCheck("products_price_check")` in `Alter`. -->
チェック条件はバインドされた引数を受け取れないため、各値を SQL に直接記述してください。チェックを削除するには、`Alter` 内で `table.DropCheck("products_price_check")` に名前を渡してください。

<a name="vector-columns"></a>
<!-- ## Vector columns -->
## Vector columns

<!-- If your application searches documents by meaning, such as finding help articles similar to a user's question, you'll store an embedding for each document in a vector column. A vector column holds the number of dimensions your AI model's embeddings have, and works with [vector similarity](queries.md#vector-similarity) queries. Vector columns work on PostgreSQL with the pgvector extension, and on MariaDB 11.7 or later. -->
ユーザーの質問に似たヘルプ記事を探すなど、アプリケーションが意味に基づいてドキュメントを検索する場合は、各ドキュメントの埋め込みをベクトルカラムに保存します。ベクトルカラムは AI モデルの埋め込みの次元数に合わせて値を保持し、[vector similarity](queries.md#vector-similarity) クエリとともに使います。ベクトルカラムは、pgvector 拡張を備えた PostgreSQL と MariaDB 11.7 以降で動作します。

<!-- On PostgreSQL, `schema.EnsureVectorExtension` installs pgvector if the database doesn't have the extension yet. MariaDB has vectors built in, so on MariaDB the function does nothing: -->
PostgreSQL では、データベースにまだ拡張がなければ `schema.EnsureVectorExtension` が pgvector をインストールします。MariaDB はベクトルを組み込んでいるため、この関数は MariaDB では何もしません。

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
ベクトルカラムで `.Index()` を呼び出すとコサイン距離インデックスが追加されるため、類似度検索で全行を読む必要がなくなります。既存のベクトルカラムにインデックスを付けるには、`Alter` で `table.Index("embedding")` ではなく `table.VectorIndex("embedding")` を呼び出してください。MariaDB はテーブルごとに最大 1 つのベクトルカラムにインデックスを付け、そのカラムは `not null` である必要があります。

<a name="changing-large-tables"></a>
<!-- ## Changing large tables -->
## Changing large tables

<!-- A change that finishes at once on a new table can block a busy production table for minutes, while the database copies its rows or holds a lock on it. PostgreSQL, MySQL, and MariaDB each offer options that keep a table available while you change it. -->
新しいテーブルではすぐに終わる変更でも、使用頻度の高い本番テーブルでは、データベースが行をコピーしたりロックを保持したりする間、数分間テーブルをブロックすることがあります。PostgreSQL、MySQL、MariaDB はそれぞれ、変更中もテーブルを利用可能に保つオプションを提供します。

<!-- On PostgreSQL, building an index blocks writes to the table until the index is ready. Call `.Online()` to build the index concurrently, so writes continue. PostgreSQL can't build an index concurrently inside a transaction, so set `NoTransaction` on the migration's entry in `All` to [run the migration without a transaction](migrations.md#running-a-migration-without-a-transaction). Other databases ignore `.Online()`: -->
PostgreSQL でインデックスを作成すると、準備が完了するまでテーブルへの書き込みがブロックされます。書き込みを継続するには、`.Online()` を呼び出してインデックスを並行して作成してください。PostgreSQL はトランザクション内でインデックスを並行作成できないため、`All` のマイグレーション項目に `NoTransaction` を設定して [run the migration without a transaction](migrations.md#running-a-migration-without-a-transaction) を適用してください。その他のデータベースは `.Online()` を無視します。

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
MySQL と MariaDB では、`.Instant()` が行をコピーせずにテーブルのメタデータだけを変更して、カラムを追加、変更、削除します。カラム、インデックス、外部キーに指定する `.Lock(...)` は、変更中にデータベースが取得できる最も強いロックを設定します。`schema.LockNone` は読み書きを継続させ、`schema.LockShared` は書き込みを待機させつつ読み取りを許可します。その制限内で変更できない場合、テーブルをコピーまたはロックする代わりに文が失敗するため、デプロイが停滞する前に検知できます。その他のデータベースは両方を無視します。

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
以前のデプロイで手作業でカラムを追加したかどうかなど、マイグレーションでデータベースの既存の構成を知る必要がある場合があります。`schema.HasTable` と `schema.HasColumn` はデータベースの現在のスキーマを読み取ります。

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
`schema` パッケージには、データベースのスキーマを読み取るための次の関数があります。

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
| 関数 | 戻り値 |
| --- | --- |
| `HasTable(ctx, table)` | テーブルが存在するかどうか |
| `HasColumn(ctx, table, column)`, `HasColumns(ctx, table, columns...)` | テーブルにそのカラム、または指定されたすべてのカラムがあるかどうか |
| `HasView(ctx, view)` | ビューが存在するかどうか |
| `HasIndex(ctx, table, nameOrColumns...)`, `HasUnique(...)` | テーブルにその名前の、または指定されたカラムをその順序で対象とするインデックスまたはユニークインデックスがあるかどうか |
| `Tables(ctx)`, `Views(ctx)` | データベースのテーブルとビュー |
| `Columns(ctx, table)`, `Indexes(ctx, table)`, `ForeignKeys(ctx, table)` | テーブルのカラム、インデックス、外部キー |
| `Types(ctx)` | PostgreSQL データベース固有の enum などの型 |

<!-- `Columns` returns each column's type and default as the database reports them, so the same column reads differently on PostgreSQL, MySQL, MariaDB, and SQLite. -->
`Columns` は、各カラムの型とデフォルト値をデータベースが報告したまま返すため、同じカラムでも PostgreSQL、MySQL、MariaDB、SQLite では異なる値として読み取られます。
