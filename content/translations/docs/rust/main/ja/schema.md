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
データベースごとに`CREATE TABLE`と`ALTER TABLE`の書き方が少し異なるため、PostgreSQL向けにSQLで記述したテーブルは、テストで使用するSQLiteデータベースでは実行できない場合があります。スキーマビルダーを使えば、Rustでテーブルを一度記述するだけで、Laravelが接続先のデータベースに合わせたSQLを生成するため、同じコードがPostgreSQL、MySQL、MariaDB、SQLiteで動作します。

<!-- You'll use it in [migrations](migrations.md) most of the time. Call `schema()` on the migration's transaction, describe the change, then `.await` it: -->
ほとんどの場合、[migrations](migrations.md)で使用します。マイグレーションのトランザクションで`schema()`を呼び出し、変更を記述してから、それを`.await`します。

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
このページのほかの例も、この例と同様にマイグレーションの`migrate`関数内に記述します。ここで、`tx`はマイグレーションのトランザクションです。各変更は`.await`すると実行されるため、次の変更では再び`schema()`を呼び出します。

```rust
tx.schema().drop_if_exists("drafts").await?;
tx.schema().rename("articles", "posts").await?;
```

<!-- To see the SQL a change would run, call `to_sql()` on it instead of awaiting it. -->
変更によって実行されるSQLを確認するには、awaitする代わりに、その変更に対して`to_sql()`を呼び出します。

<a name="tables"></a>
<!-- ## Tables -->
## Tables

<a name="creating-tables"></a>
<!-- ### Creating tables -->
### Creating tables

<!-- `create` takes the table's name and a closure. The closure receives a `Blueprint`, and adds the table's columns, indexes, and constraints to it: -->
`create`はテーブル名とクロージャを受け取ります。クロージャは`Blueprint`を受け取り、そこにテーブルのカラム、インデックス、制約を追加します。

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
既存のテーブルを変更するには、同じ種類のクロージャを渡して`alter`を呼び出します。`alter`は定義した各カラムをテーブルに追加し、`rename_column`や`drop_column`などのメソッドはテーブルの既存の要素を変更します。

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
SQLiteでは、カラムの変更や外部キーの追加など、一部の変更をその場で行うことができません。その場合、Laravelが行とインデックスを含めてテーブルを再構築します。

<a name="renaming-and-dropping-tables"></a>
<!-- ### Renaming and dropping tables -->
### Renaming and dropping tables

<!-- `rename` gives a table a new name, and `drop` deletes it with its rows: -->
`rename` はテーブルに新しい名前を付け、`drop` はテーブルを行とともに削除します。

```rust
tx.schema().rename("posts", "articles").await?;
tx.schema().drop("articles").await?;
tx.schema().drop_if_exists("drafts").await?;
```

<!-- `drop` fails when the table doesn't exist, and `drop_if_exists` doesn't. A renamed table's indexes and foreign keys keep the names they had, such as `posts_user_id_foreign`, so drop them by those names afterward. -->
`drop` はテーブルが存在しない場合に失敗しますが、`drop_if_exists` は失敗しません。名前を変更したテーブルのインデックスと外部キーは、`posts_user_id_foreign` などの元の名前を保持するため、その後に削除する際はそれらの名前を使用してください。

<a name="table-options"></a>
<!-- ### Table options -->
### Table options

<!-- You may set these options in `create`. MySQL and MariaDB use all of them, and other databases ignore the options they don't support: -->
`create` でこれらのオプションを設定できます。MySQL と MariaDB はすべてのオプションを使用し、その他のデータベースはサポートしていないオプションを無視します。

<!--
| Method | Effect |
| --- | --- |
| `table.temporary()` | Creates a temporary table, which only this database session sees |
| `table.engine("InnoDB")` | Sets the MySQL and MariaDB storage engine |
| `table.charset("utf8mb4")` | Sets the MySQL and MariaDB default character set |
| `table.collation("utf8mb4_unicode_ci")` | Sets the MySQL and MariaDB default collation |
| `table.comment("Blog posts")` | Adds a comment on PostgreSQL, MySQL, and MariaDB. It works in `alter` too |
-->
| メソッド | 効果 |
| --- | --- |
| `table.temporary()` | このデータベースセッションからのみ参照できる一時テーブルを作成します |
| `table.engine("InnoDB")` | MySQL と MariaDB のストレージエンジンを設定します |
| `table.charset("utf8mb4")` | MySQL と MariaDB のデフォルト文字セットを設定します |
| `table.collation("utf8mb4_unicode_ci")` | MySQL と MariaDB のデフォルトの照合順序を設定します |
| `table.comment("Blog posts")` | PostgreSQL、MySQL、MariaDBでコメントを追加します。`alter`でも機能します |

<a name="columns"></a>
<!-- ## Columns -->
## Columns

<a name="column-types"></a>
<!-- ### Column types -->
### Column types

<!-- Each column type is a blueprint method that takes the column's name: -->
各カラム型は、カラム名を受け取るブループリントのメソッドです:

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
| メソッド | カラム |
| --- | --- |
| `id()` | `id` という名前の自動インクリメントする大整数型の主キー |
| `increments`, `big_increments`, `medium_increments`, `small_increments`, `tiny_increments` | そのサイズの自動インクリメント整数主キー |
| `integer`, `big_integer`, `medium_integer`, `small_integer`, `tiny_integer` | そのサイズの整数 |
| `float`, `double` | 浮動小数点数 |
| `decimal(name, total, places)` | 全体で `total` 桁、うち小数点以下が `places` 桁の正確な小数 |
| `boolean` | 真偽値 |
| `char`, `string` | 最大 255 文字のテキスト。`.length(n)` で別の長さを設定 |
| `tiny_text`, `text`, `medium_text`, `long_text` | より長いテキスト。MySQL と MariaDB のみがサイズを区別します |
| `enumeration(name, ["draft", "published"])` | いずれかの値でなければならないテキスト |
| `set(name, values)` | MySQL と MariaDB の `set` |
| `json`, `jsonb` | JSONドキュメント。PostgreSQLのみが`jsonb`を区別します |
| `date`, `time`, `time_tz`, `date_time`, `date_time_tz`, `timestamp`, `timestamp_tz` | 日付と時刻。`_tz` 型のタイムゾーンを保存するのは PostgreSQL のみ |
| `timestamps()`, `timestamps_tz()` | NULL を許容する `created_at` 列と `updated_at` 列 |
| `soft_deletes()`, `soft_deletes_tz()` | NULL を許容する `deleted_at` カラム |
| `year` | 年 |
| `binary` | バイナリデータ |
| `uuid`, `ulid` | UUID または ULID |
| `foreign_id`, `foreign_uuid`, `foreign_ulid` | [a foreign key](#foreign-keys)に使用できる、別のテーブルのキー |
| `ip_address`, `mac_address` | テキストとして保存されるネットワークアドレス |
| `geometry`, `geography` | 空間値。PostgreSQL では PostGIS 拡張機能が必要 |
| `vector(name, dimensions)` | 埋め込み。[Vector columns](#vector-columns)を参照 |
| `morphs`、`uuid_morphs`、`ulid_morphs`、およびそれらの `nullable_` 形式 | 両方にインデックスが設定された `{name}_type` 列と `{name}_id` 列 |
| `remember_token()` | 100 文字の NULL 許容の `remember_token` |

<!-- Each column reads into the same Rust type on every database, in a [model](models.md) or a [`FromRow`](database.md#mapping-rows-to-structs) field: -->
各カラムは、どのデータベースでも、[model](models.md) または [`FromRow`](database.md#mapping-rows-to-structs) フィールドに同じ Rust 型として読み込まれます:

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
| カラム | Rustの型 |
| --- | --- |
| `id`、`foreign_id`、および整数型 | `i64`、または `i32` などのより小さい整数型 |
| `float`, `double` | `f64` |
| `decimal` | `laravel::numeric::Decimal` |
| `boolean` | `bool` |
| `char`、`string`、テキスト型、`enumeration`、`set`、および`mac_address` | `String` |
| `json`, `jsonb` | `serde_json::Value`、または `db::Json<T>` 内の独自の型 |
| `date` | `laravel::time::civil::Date` |
| `time`, `time_tz` | `laravel::time::civil::Time` |
| `timestamps()`、`soft_deletes()`、およびその他の日付と時刻の型 | `laravel::time::Timestamp`、または壁時計時刻の場合は `civil::DateTime` |
| `year` | `i32` |
| `binary` | `Vec<u8>` |
| `uuid`, `foreign_uuid` | `laravel::str::Uuid` |
| `ulid`, `foreign_ulid` | `laravel::str::Ulid` |
| `ip_address` | `std::net::IpAddr` |
| `vector` | `laravel::db::Vector` |

<!-- A nullable column reads into an `Option` of its type. -->
NULL を許容するカラムは、その型の `Option` として読み込まれます。

<a name="column-modifiers"></a>
<!-- ### Column modifiers -->
### Column modifiers

<!-- Columns are `not null` unless you say otherwise. Modifiers chain onto a column to change it: -->
特に指定しない限り、カラムは `not null` です。カラムに修飾子をチェーンして変更できます:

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
| 修飾子 | 効果 |
| --- | --- |
| `.nullable()` | NULL を許可 |
| `.default(value)` | 挿入時にカラムが設定されていない場合に使用する値を設定します。[Defaults](#defaults)を参照してください |
| `.use_current()` | 日付または時刻カラムのデフォルト値を現在時刻に設定します |
| `.use_current_on_update()` | MySQL と MariaDB で、行が変更されるたびにタイムスタンプを現在時刻に設定します |
| `.stored_as(expr)`, `.virtual_as(expr)` | カラムを生成します。[Generated columns](#generated-columns)を参照してください |
| `.unsigned()` | MySQL および MariaDB で整数を符号なしにする |
| `.auto_increment()` | 整数を自動インクリメントにし、同時に主キーにします |
| `.starting_value(1000)` | PostgreSQL、MySQL、MariaDB で自動インクリメント列の最初の値を設定します |
| `.length(n)` | `string`、`char`、または`binary`カラムの長さを設定します |
| `.precision(n)` | 時刻カラムが保持する秒の小数部の桁数、または浮動小数点数のビット数を設定します |
| `.comment(text)` | PostgreSQL、MySQL、MariaDB でコメントを追加します |
| `.charset(name)`, `.collation(name)` | MySQL および MariaDB でテキストカラムの文字セット、または照合順序を設定します |
| `.after(column)`, `.first()` | MySQL と MariaDB で新しいカラムを配置します |
| `.invisible()` | MySQL と MariaDB で、カラムを `select *` から除外する |
| `.instant()`, `.lock(Lock::None)` | MySQL と MariaDB で、テーブルをコピーせずに、または書き込みをブロックせずに、カラムを追加または変更します。[Changing large tables](#changing-large-tables) を参照 |
| `.primary()`, `.unique()`, `.index()`, `.full_text()`, `.spatial_index()` | カラムにインデックスを追加します。[Indexes](#indexes)を参照してください |

<!-- To place several new columns after one column on MySQL and MariaDB, add them in `table.after(column, |table| { .. })`. Each one follows the one before it: -->
MySQL と MariaDB で、あるカラムの後に複数の新しいカラムを配置するには、`table.after(column, |table| { .. })` 内で追加します。各カラムは、直前のカラムの後に配置されます:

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
デフォルト値は、挿入時にカラムが省略された場合にそのカラムを埋めます。`.default` は値または式を受け取ります。`0`、`false`、`"draft"` などの値はリテラルになり、Laravel がデータベースごとにエスケープします。Laravel は `db::raw!` の式を記述どおりに SQL にコピーするため、使用する各データベースで実行できる式を記述してください:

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
フィールドに [`#[default]`](models.md#table-and-column-names) を指定すると、モデルはそのカラムのデータベースのデフォルト値を読み取ります。

<a name="generated-columns"></a>
<!-- ### Generated columns -->
### Generated columns

<!-- A generated column computes its value from other columns. Pass an expression built with `col`: -->
生成カラムは、他のカラムから値を計算します。`col` で構築した式を渡してください:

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
`stored_as` は行の書き込み時に値を計算して保存します。`virtual_as` はカラムを読み取るたびに値を計算し、PostgreSQL ではバージョン 18 以降が必要です。

<a name="changing-columns"></a>
<!-- ### Changing columns -->
### Changing columns

<!-- To change an existing column, define it again in `alter` and end with `.change()`: -->
既存のカラムを変更するには、`alter` 内で再定義し、最後に `.change()` を付けます:

```rust
tx.schema()
    .alter("users", |table| {
        table.string("name").length(100).nullable().change();
    })
    .await?;
```

<!-- The new definition replaces the old one, so list every modifier the column should keep. A `nullable` column that you don't mark `nullable` again becomes `not null`. -->
新しい定義は古い定義を置き換えるため、カラムに保持する修飾子をすべて指定してください。`nullable` のカラムに再び `nullable` を指定しないと、`not null` になります。

<!-- When the type changes on PostgreSQL, `.using` converts the existing values: -->
PostgreSQL で型を変更する場合、`.using` が既存の値を変換します:

```rust
use laravel::db;

table.date("birthday").change().using(db::raw!("birthday::date"));
```

<a name="renaming-and-dropping-columns"></a>
<!-- ### Renaming and dropping columns -->
### Renaming and dropping columns

<!-- Rename and drop columns in `alter`: -->
`alter`でカラムの名前を変更したり、カラムを削除したりします:

```rust
tx.schema()
    .alter("users", |table| {
        table.rename_column("bio", "about");
        table.drop_column(["legacy_flags", "legacy_notes"]);
    })
    .await?;
```

<!-- `drop_column` takes one name or a list, and drops the indexes on those columns too. `drop_timestamps`, `drop_soft_deletes`, `drop_remember_token`, and `drop_morphs` drop the columns their counterparts add. -->
`drop_column`は1つの名前またはリストを受け取り、それらのカラムのインデックスも削除します。`drop_timestamps`、`drop_soft_deletes`、`drop_remember_token`、`drop_morphs`は、それぞれに対応するメソッドが追加するカラムを削除します。

<a name="indexes"></a>
<!-- ## Indexes -->
## Indexes

<a name="creating-indexes"></a>
<!-- ### Creating indexes -->
### Creating indexes

<!-- An index lets the database find rows without reading the whole table, and a unique index also refuses a second row with the same value. Add an index on one column with a modifier, or on several columns with a blueprint method: -->
インデックスを使うと、データベースはテーブル全体を読み取らずに行を見つけることができ、ユニークインデックスは同じ値を持つ2つ目の行も拒否します。修飾子を使って1つのカラムにインデックスを追加するか、ブループリントのメソッドを使って複数のカラムにインデックスを追加します:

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
| メソッド | インデックス |
| --- | --- |
| `primary(columns)` | 主キー |
| `unique(columns)` | 一意インデックス |
| `index(columns)` | インデックス |
| `full_text(columns)` | PostgreSQL、MySQL、MariaDB における [`db::search`](queries.md#full-text-search) 用の全文インデックス |
| `spatial_index(columns)` | 空間インデックス（SQLite を除く） |
| `vector_index(column)` | コサイン距離インデックス。[Vector columns](#vector-columns)を参照 |

<!-- Laravel names an index `{table}_{columns}_{kind}`, such as `users_email_unique` or `users_team_id_created_at_index`. Give it another name with `.name(..)`: -->
Laravel はインデックスに `{table}_{columns}_{kind}` という名前を付けます。たとえば、`users_email_unique` や `users_team_id_created_at_index` です。別の名前を付けるには `.name(..)` を使います:

```rust
table.unique(["team_id", "email"]).name("users_team_email_unique");
```

<!-- `.algorithm(..)` picks the kind of index, such as `gin` for a PostgreSQL `jsonb` column: -->
`.algorithm(..)` はインデックスの種類を指定します。たとえば、PostgreSQL の `jsonb` カラムには `gin` を指定します:

```rust
table.index("attributes").algorithm("gin");
```

<!-- A full-text index on PostgreSQL uses the `english` text search configuration. To use another, set it with `.language("simple")`, and pass the same one to the search, so searches use the index. -->
PostgreSQL の全文検索インデックスは、`english` テキスト検索設定を使用します。別の設定を使用するには、`.language("simple")` で設定し、検索にも同じ設定を渡してください。これにより、検索でインデックスが使用されます。

<a name="renaming-and-dropping-indexes"></a>
<!-- ### Renaming and dropping indexes -->
### Renaming and dropping indexes

<!-- Drop an index by its name, or pass its columns as a list to drop the index with the conventional name: -->
名前を指定してインデックスを削除するか、カラムのリストを渡して命名規則に従った名前のインデックスを削除します:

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
削除用のメソッドは `drop_unique`、`drop_index`、`drop_full_text`、`drop_spatial_index`、`drop_vector_index` です。テーブルには主キーが1つしかないため、`drop_primary()` は引数を取りません。

<a name="foreign-keys"></a>
<!-- ## Foreign keys -->
## Foreign keys

<!-- A foreign key makes the database check that a row's key refers to a row that exists. `constrained` adds one to a key column, and finds the table from the column's name, so `user_id` references `id` on `users`: -->
外部キーは、行のキーが実在する行を参照していることをデータベースに確認させます。`constrained` はキーカラムに外部キーを追加し、カラム名からテーブルを特定するため、`user_id` は `users` の `id` を参照します:

```rust
tx.schema()
    .create("posts", |table| {
        table.id();
        table.foreign_id("user_id").constrained().cascade_on_delete();
    })
    .await?;
```

<!-- `references` names the table instead, and `.column(..)` references a column other than `id`. `foreign` takes several columns and names the columns they reference. Chain column modifiers such as `.nullable()` before `constrained` or `references`, which return the foreign key rather than the column: -->
`references` では代わりにテーブル名を指定し、`.column(..)` では `id` 以外のカラムを参照します。`foreign` は複数のカラムを受け取り、それらが参照するカラムを指定します。`constrained` や `references` はカラムではなく外部キーを返すため、`.nullable()` などのカラム修飾子は、それらの前にチェーンしてください:

```rust
table.foreign_id("author_id").nullable().references("users").null_on_delete();
table.foreign_uuid("team_uuid").references("teams").column("uuid");
table.foreign(["order_number"]).references("orders", ["number"]).cascade_on_update();
```

<!-- These methods choose what happens when the referenced row is deleted or its key changes: -->
これらのメソッドは、参照先の行が削除されたとき、またはそのキーが変更されたときの動作を指定します:

<!--
| Method | Effect |
| --- | --- |
| `cascade_on_delete()`, `cascade_on_update()` | Deletes the row, or changes its key |
| `restrict_on_delete()`, `restrict_on_update()` | Refuses the change |
| `null_on_delete()`, `null_on_update()` | Sets the key to NULL |
| `no_action_on_delete()`, `no_action_on_update()` | Refuses the change, checked at the end of the statement |
-->
| メソッド | 効果 |
| --- | --- |
| `cascade_on_delete()`, `cascade_on_update()` | 行を削除するか、そのキーを変更する |
| `restrict_on_delete()`, `restrict_on_update()` | 変更を拒否する |
| `null_on_delete()`, `null_on_update()` | キーを NULL に設定する |
| `no_action_on_delete()`, `no_action_on_update()` | 変更を拒否し、文の終了時にチェックする |

<!-- Laravel names a foreign key `{table}_{columns}_foreign`, such as `posts_user_id_foreign`. Give it another name with `.name(..)`. Drop it by its name or by its columns. `drop_constrained_foreign_id` drops the foreign key, then the column: -->
Laravel は外部キーに `{table}_{columns}_foreign` という名前を付けます。たとえば `posts_user_id_foreign` です。`.name(..)` で別の名前を指定できます。名前またはカラムを指定して削除できます。`drop_constrained_foreign_id` は外部キーを削除してから、カラムを削除します:

```rust
table.drop_foreign("posts_user_id_foreign");
table.drop_foreign(["user_id"]);
table.drop_constrained_foreign_id("author_id");
```

<a name="turning-foreign-key-checks-off"></a>
<!-- ### Turning foreign key checks off -->
### Turning foreign key checks off

<!-- When you truncate or seed tables, foreign keys can force an awkward order. `without_foreign_key_constraints` runs your work in a transaction with the checks off, and turns them back on when the transaction ends, even if the work fails. Call it on a connection's schema, such as in a seeder or a console command: -->
テーブルを切り詰めたり、シードデータを投入したりする際、外部キーによって扱いにくい順序を強いられることがあります。`without_foreign_key_constraints` はチェックを無効にしたトランザクション内で処理を実行し、処理が失敗した場合でも、トランザクションの終了時にチェックを再び有効にします。シーダーやコンソールコマンドなどで、接続のスキーマに対して呼び出します:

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
PostgreSQL と SQLite では、処理が終了するまでにすべての参照が有効になるようにしてください。SQLite はコミット前にすべての参照をチェックします。PostgreSQL はチェックを無効にできないため、`.deferrable()` で作成された外部キーのチェックのみをコミットまで遅延させます。

<a name="check-constraints"></a>
<!-- ## Check constraints -->
## Check constraints

<!-- A check constraint is a condition every row must meet, such as a price that's never negative. The database refuses an insert or an update that breaks it. Write the condition as a [query builder condition](queries.md#conditions): -->
チェック制約は、価格が決して負にならないことなど、すべての行が満たさなければならない条件です。データベースは、その条件に違反する挿入や更新を拒否します。条件を [query builder condition](queries.md#conditions) として記述します:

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
`table.drop_check("products_price_check")` でチェック制約を削除します。

<a name="vector-columns"></a>
<!-- ## Vector columns -->
## Vector columns

<!-- A vector column stores an embedding for [vector similarity](queries.md#vector-similarity) search. Vector columns work on PostgreSQL with the pgvector extension, and on MariaDB 11.7 or later. `ensure_vector_extension` installs pgvector on PostgreSQL if it's missing: -->
ベクトルカラムは、[vector similarity](queries.md#vector-similarity) 検索用の埋め込みを格納します。ベクトルカラムは、pgvector 拡張機能を備えた PostgreSQL と、MariaDB 11.7 以降で使用できます。`ensure_vector_extension` は、PostgreSQL に pgvector がない場合にインストールします:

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
ベクトルカラムの `.index()` は、`vector_index` と同様にコサイン距離インデックスを追加します。MariaDB では、テーブルごとにインデックスを作成できるベクトルカラムは 1 つだけで、`not null` のカラムに限られます。

<a name="changing-large-tables"></a>
<!-- ## Changing large tables -->
## Changing large tables

<!-- A change that's instant on a new table can block a busy production table for minutes, because the database may copy every row or block writes until the change finishes. Each database has its own way to keep the table available. -->
新しいテーブルでは即座に完了する変更でも、使用頻度の高い本番環境のテーブルでは数分間ブロックすることがあります。データベースがすべての行をコピーしたり、変更が完了するまで書き込みをブロックしたりする可能性があるためです。テーブルを利用可能な状態に保つ方法は、データベースごとに異なります。

<!-- On PostgreSQL, building an index blocks writes to the table until the index is built. `.online()` builds it `concurrently`, so writes continue. PostgreSQL can't build an index that way inside a transaction, so put it in a [migration without one](migrations.md#running-a-migration-without-a-transaction), which takes the connection as `db`. Other databases ignore `.online()`: -->
PostgreSQL では、インデックスの作成が完了するまで、テーブルへの書き込みがブロックされます。`.online()` は `concurrently` でインデックスを作成するため、書き込みを継続できます。PostgreSQL では、トランザクション内でこの方法によるインデックスの作成はできないため、接続を `db` として受け取る [migration without one](migrations.md#running-a-migration-without-a-transaction) 内に記述してください。他のデータベースは `.online()` を無視します:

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
MySQL と MariaDB では、`.instant()` は行をコピーせず、テーブルのメタデータのみを更新してカラムを追加、変更、または削除します。カラム、インデックス、または外部キーに指定する `.lock(..)` は、変更によってブロックされ得る操作を制限します。`Lock::None` は読み取りと書き込みを継続できるようにし、`Lock::Shared` は読み取りを継続できるようにします。データベースがこの方法で変更できない場合、テーブルをコピーしたりロックしたりする代わりに、ステートメントが失敗します。他のデータベースは両方のオプションを無視します:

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
マイグレーションやコマンドでは、何がすでに存在しているかを知る必要がある場合があります。これらのメソッドは、データベースの現在のスキーマを読み取ります:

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
| メソッド | 戻り値 |
| --- | --- |
| `has_table(table)` | テーブルが存在するかどうか |
| `has_column(table, column)`, `has_columns(table, columns)` | テーブルにそのカラム、または指定されたすべてのカラムが存在するかどうか |
| `has_index(table, index)`, `has_unique(table, index)` | テーブルに、その名前の、またはそれらのカラムに対するインデックス、あるいは一意インデックスが存在するかどうか |
| `has_view(view)` | ビューが存在するかどうか |
| `tables()`, `views()`, `types()` | データベースのテーブル、ビュー、PostgreSQLの型 |
| `columns(table)`, `indexes(table)`, `foreign_keys(table)` | テーブルのカラム、インデックス、外部キー |

<!-- Types and defaults come back as each database reports them, so they differ between databases. -->
型とデフォルト値は各データベースが報告する形式で返されるため、データベースによって異なります。
