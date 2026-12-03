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
データベースエンジンごとに `CREATE TABLE` や `ALTER TABLE` のDDL構文が少し異なるため、PostgreSQL向けの生のスキーマSQLがローカルテストのSQLiteでは失敗する場合があります。Laravelのスキーマビルダでは、Rustでテーブル、カラム、インデックスを一度定義するだけで、PostgreSQL、MySQL、MariaDB、SQLiteに応じたSQLを生成できます。

<!-- Most schema changes live inside [migrations](migrations.md). You may call `schema()` on the migration's transaction to create or alter tables: -->
スキーマの変更は通常[migrations](migrations.md)内に記述します。マイグレーションのトランザクションで `schema()` を呼び出し、テーブルの作成や変更を行えます。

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

<!-- Each schema operation runs when you `.await` it, so call `tx.schema()` again for each additional statement inside your migration's `migrate` function: -->
各スキーマ操作は `.await` で実行されるため、マイグレーションの `migrate` 関数内で文を追加するたびに `tx.schema()` を呼び出してください。

```rust
tx.schema().drop_if_exists("drafts").await?;
tx.schema().rename("articles", "posts").await?;
```

<!-- To inspect the SQL a schema operation will execute without running it, call `to_sql()` instead of awaiting it. -->
操作を実行せずSQLだけを確認するには、awaitの代わりに `to_sql()` を呼び出してください。

<a name="tables"></a>
<!-- ## Tables -->
## Tables

<a name="creating-tables"></a>
<!-- ### Creating tables -->
### Creating tables

<!-- To create a new database table, pass the table name and a closure to `create`. The closure receives a `Blueprint` instance that you may use to define the table's columns, indexes, and constraints: -->
新しいテーブルを作るには、`create` にテーブル名とクロージャを渡します。クロージャが受け取る `Blueprint` インスタンスでカラム、インデックス、制約を定義できます。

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
既存のテーブルを変更するには、テーブル名と `Blueprint` のクロージャを渡して `alter` を呼び出します。`alter` 内でカラムを定義すると追加され、`rename_column` や `drop_column` などは既存のカラムを変更します。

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
SQLiteはカラム型の変更や外部キーの追加など、一部の変更をその場では行えません。その場合Laravelが行とインデックスを保持してテーブルを自動再構築します。

<a name="renaming-and-dropping-tables"></a>
<!-- ### Renaming and dropping tables -->
### Renaming and dropping tables

<!-- Use `rename` to rename an existing table, and `drop` or `drop_if_exists` to remove a table and its data: -->
テーブル名を変えるには `rename`、テーブルとデータを削除するには `drop` または `drop_if_exists` を使います。

```rust
tx.schema().rename("posts", "articles").await?;
tx.schema().drop("articles").await?;
tx.schema().drop_if_exists("drafts").await?;
```

<!-- Calling `drop` returns an error if the table does not exist, while `drop_if_exists` succeeds silently. Because renaming a table does not rename its existing indexes or foreign keys (such as `posts_user_id_foreign`), reference them by their original names if you drop them in a later migration. -->
テーブルが存在しなければ `drop` はエラーを返しますが、`drop_if_exists` は何もせず成功します。テーブル名を変えても `posts_user_id_foreign` などの既存インデックスや外部キーの名前は変わらないため、後のマイグレーションで削除するときは元の名前を参照してください。

<a name="table-options"></a>
<!-- ### Table options -->
### Table options

<!-- You may configure these table options inside `create`. MySQL and MariaDB honor all of them, while other databases ignore options they do not support: -->
`create` 内で次のテーブルオプションを指定できます。MySQLとMariaDBはすべてを反映し、他のデータベースは対応しないオプションを無視します。

| メソッド | 効果 |
| --- | --- |
| `table.temporary()` | 現在のデータベースセッションだけが参照できる一時テーブルを作成 |
| `table.engine("InnoDB")` | MySQLとMariaDBのストレージエンジンを設定 |
| `table.charset("utf8mb4")` | MySQLとMariaDBのデフォルト文字セットを設定 |
| `table.collation("utf8mb4_unicode_ci")` | MySQLとMariaDBのデフォルト照合順序を設定 |
| `table.comment("Blog posts")` | PostgreSQL、MySQL、MariaDBでコメントを追加。`alter` でも使用可能 |

<a name="columns"></a>
<!-- ## Columns -->
## Columns

<a name="column-types"></a>
<!-- ### Column types -->
### Column types

<!-- The schema builder provides methods for adding every common column type to your table blueprint. Unless noted with `()`, each method accepts the column's name: -->
スキーマビルダは、一般的なカラム型をテーブルのBlueprintに追加するメソッドを提供します。`()` と記したものを除き、各メソッドはカラム名を受け取ります。

| メソッド | カラム |
| --- | --- |
| `id()` | `id` という名前の自動増分の大きな整数の主キー |
| `increments`、`big_increments`、`medium_increments`、`small_increments`、`tiny_increments` | 対応するサイズの自動増分整数の主キー |
| `integer`、`big_integer`、`medium_integer`、`small_integer`、`tiny_integer` | 対応するサイズの整数 |
| `float`、`double` | 浮動小数点数 |
| `decimal(name, total, places)` | 全体が `total` 桁、そのうち小数部が `places` 桁の正確な十進数 |
| `boolean` | 真偽値 |
| `char`、`string` | 最大255文字のテキスト。`.length(n)` で長さを変更 |
| `tiny_text`、`text`、`medium_text`、`long_text` | 長いテキスト。サイズを区別するのはMySQLとMariaDBのみ |
| `enumeration(name, ["draft", "published"])` | 列挙した許可値に制限したテキスト |
| `set(name, values)` | MySQLとMariaDBの `set` |
| `json`、`jsonb` | JSONドキュメント。`jsonb` を区別するのはPostgreSQLのみ |
| `date`、`time`、`time_tz` | 暦の日付または時刻。`time_tz` のタイムゾーンを保存するのはPostgreSQLのみ |
| `date_time` | 場所にかかわらず9時の予定など、タイムゾーンのない暦上の日付と時刻 |
| `timestamp` | LaravelがUTCで書き込む時点。PostgreSQLは `timestamp`、MySQL、MariaDB、SQLiteは `datetime` |
| `timestamps()` | NULL許容の `created_at` と `updated_at` タイムスタンプ |
| `soft_deletes()` | NULL許容の `deleted_at` タイムスタンプ |
| `year` | 年 |
| `binary` | バイナリデータ |
| `uuid`、`ulid` | UUIDまたはULID |
| `foreign_id`、`foreign_uuid`、`foreign_ulid` | 外部キーに使う別テーブルのキー（[a foreign key](#foreign-keys)） |
| `ip_address`、`mac_address` | テキストで保存するネットワークアドレス |
| `geometry`、`geography` | 空間値。PostgreSQLではPostGIS拡張が必要 |
| `vector(name, dimensions)` | [vector columns](#vector-columns)用の固定長の埋め込み |
| `morphs`、`uuid_morphs`、`ulid_morphs` と各 `nullable_` 形式 | 両方にインデックスを持つ `{name}_type` と `{name}_id` カラム |
| `remember_token()` | NULL許容の100文字の `remember_token` |

<!-- Each column decodes into the same Rust type across every supported database, whether you map it onto a [model](models.md) or a [`db::FromRow`](database.md#mapping-rows-to-structs) struct: -->
各カラムは[model](models.md)にマッピングしても、[`db::FromRow`](database.md#mapping-rows-to-structs)構造体にマッピングしても、すべての対応データベースで同じRust型にデコードされます。

| カラム | Rustの型 |
| --- | --- |
| `id`、`foreign_id` と整数型 | `i64` または `i32` などの小さい整数 |
| `float`, `double` | `f64` |
| `decimal` | `laravel::numeric::Decimal` |
| `boolean` | `bool` |
| `char`、`string`、テキスト型、`enumeration`、`set`、`mac_address` | `String` |
| `json`、`jsonb` | `serde_json::Value` または `db::Json<T>` で囲んだ独自の型 |
| `date` | `laravel::time::civil::Date` |
| `time`, `time_tz` | `laravel::time::civil::Time` |
| `timestamps()`、`soft_deletes()` などの日付・時刻型 | `laravel::time::Timestamp`、暦上の時刻には `civil::DateTime` |
| `year` | `i32` |
| `binary` | `Vec<u8>` |
| `uuid`, `foreign_uuid` | `laravel::str::Uuid` |
| `ulid`, `foreign_ulid` | `laravel::str::Ulid` |
| `ip_address` | `std::net::IpAddr` |
| `vector` | `laravel::db::Vector` |

<!-- When a column is marked `.nullable()`, wrap its corresponding Rust field type in `Option<T>`. -->
カラムを `.nullable()` にした場合、対応するRustのフィールド型を `Option<T>` で囲んでください。

<a name="column-modifiers"></a>
<!-- ### Column modifiers -->
### Column modifiers

<!-- Columns are `NOT NULL` by default. Chain column modifiers to customize a column's definition: -->
カラムはデフォルトで `NOT NULL` です。修飾子をチェーンして定義をカスタマイズできます。

```rust
tx.schema()
    .alter("users", |table| {
        table.string("nickname").length(50).nullable().comment("Shown next to posts");
    })
    .await?;
```

| 修飾子 | 効果 |
| --- | --- |
| `.nullable()` | NULLを許可 |
| `.default(value)` | 挿入時に省略したカラムの[default value](#defaults)を設定 |
| `.use_current()` | 日付・時刻カラムのデフォルトを現在時刻に設定 |
| `.use_current_on_update()` | MySQLとMariaDBで、行の変更時にタイムスタンプを現在時刻に設定 |
| `.stored_as(expr)`、`.virtual_as(expr)` | [generated column](#generated-columns)を定義 |
| `.unsigned()` | MySQLとMariaDBで整数を符号なしに設定 |
| `.auto_increment()` | 整数を自動増分にし、主キーにも設定 |
| `.starting_value(1000)` | PostgreSQL、MySQL、MariaDBで自動増分の開始値を設定 |
| `.length(n)` | `string`、`char`、`binary` カラムの長さを設定 |
| `.precision(n)` | 接続の[time precision](database.md#time-precision)を上書きして時刻カラムの秒の小数桁数を設定、または浮動小数点数のビット数を設定 |
| `.comment(text)` | PostgreSQL、MySQL、MariaDBでコメントを追加 |
| `.charset(name)`、`.collation(name)` | MySQLとMariaDBでテキストカラムの文字セット、または照合順序を設定 |
| `.after(column)`、`.first()` | MySQLとMariaDBで新規カラムの位置を指定 |
| `.invisible()` | MySQLとMariaDBで `select *` の対象からカラムを除外 |
| `.instant()`、`.lock(Lock::None)` | MySQLとMariaDBで行のコピーや書き込みのブロックをせず[large tables](#changing-large-tables)を変更 |
| `.primary()`、`.unique()`、`.index()`、`.full_text()`、`.spatial_index()` | カラムに[index](#indexes)を追加 |

<!-- To place several new columns after a given column on MySQL and MariaDB, add them inside `table.after(column, |table| { .. })`, where each column is placed immediately after the previous column: -->
MySQLとMariaDBで特定のカラムの後に複数のカラムを追加するには、`table.after(column, |table| { .. })` 内で定義します。各カラムは直前のカラムのすぐ後ろに配置されます。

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
挿入時に省略されたカラムにはデフォルト値が入ります。`.default` はリテラル値か生の式を受け取ります。`0`、`false`、`"draft"` などのリテラルは使用中のデータベース向けにエスケープし、`db::raw!` の式はそのまま出力します。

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
フィールドに[`#[default]`](models.md#table-and-column-names)を付けると、モデルはそのカラムのデータベースのデフォルト値を読み取ります。

<a name="generated-columns"></a>
<!-- ### Generated columns -->
### Generated columns

<!-- Generated columns derive their values automatically from other columns in the same row. Pass an expression built with `col` to `stored_as` or `virtual_as`: -->
生成カラムは同じ行の他のカラムから値を自動計算します。`col` で作った式を `stored_as` または `virtual_as` に渡してください。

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
`stored_as` は行の挿入や更新時に値を計算して保存します。`virtual_as` は読み取り時に計算し、PostgreSQLでは18以降が必要です。

<a name="changing-columns"></a>
<!-- ### Changing columns -->
### Changing columns

<!-- To modify an existing column's type or attributes, redefine it inside `alter` and chain `.change()`: -->
既存カラムの型や属性を変えるには、`alter` 内で再定義して `.change()` をチェーンします。

```rust
tx.schema()
    .alter("users", |table| {
        table.string("name").length(100).nullable().change();
    })
    .await?;
```

<!-- Because `.change()` replaces the column's full definition, include every modifier the column should retain. Any modifier you omit is removed; for example, omitting `.nullable()` changes a nullable column back to `NOT NULL`. -->
`.change()` はカラム定義全体を置き換えるため、維持する修飾子をすべて含めてください。省略した修飾子は削除されます。たとえば `.nullable()` を省くと、NULL許容カラムは `NOT NULL` に戻ります。

<!-- When changing a column's type on PostgreSQL requires an explicit cast, chain `.using(...)` to convert existing values: -->
PostgreSQLで型変更に明示的なcastが必要な場合は、`.using(...)` で既存の値を変換してください。

```rust
use laravel::db;

table.date("birthday").change().using(db::raw!("birthday::date"));
```

<a name="renaming-and-dropping-columns"></a>
<!-- ### Renaming and dropping columns -->
### Renaming and dropping columns

<!-- Use `rename_column` and `drop_column` inside `alter` to rename or remove existing columns on a table: -->
既存カラムの名前変更や削除には、`alter` 内で `rename_column` と `drop_column` を使います。

```rust
tx.schema()
    .alter("users", |table| {
        table.rename_column("bio", "about");
        table.drop_column(["legacy_flags", "legacy_notes"]);
    })
    .await?;
```

<!-- `drop_column` accepts either a single column name or a list of names. When you drop a column from a composite index, MySQL and MariaDB can keep the index on the remaining columns. Drop the index first if you want to remove it on every database. -->
`drop_column` はカラム名一つか名前のリストを受け取ります。複合インデックスのカラムを削除すると、MySQLとMariaDBでは残るカラムのインデックスを維持できる場合があります。全データベースで削除するには、先にインデックスを削除してください。

<!-- You may also use `drop_timestamps`, `drop_soft_deletes`, `drop_remember_token`, and `drop_morphs` to remove the columns created by their corresponding helper methods. -->
`drop_timestamps`、`drop_soft_deletes`、`drop_remember_token`、`drop_morphs` で、対応するヘルパが作成したカラムを削除することもできます。

<a name="indexes"></a>
<!-- ## Indexes -->
## Indexes

<a name="creating-indexes"></a>
<!-- ### Creating indexes -->
### Creating indexes

<!-- Indexes let the database locate matching rows without scanning the entire table, and unique indexes also prevent duplicate values. You may attach an index to a single column with a column modifier, or define composite indexes across multiple columns on the blueprint: -->
インデックスにより全テーブルを走査せずに該当行を検索でき、ユニークインデックスは重複値も防ぎます。カラム修飾子で単一カラムに追加するか、Blueprintで複数カラムの複合インデックスを定義できます。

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

| メソッド | インデックス |
| --- | --- |
| `primary(columns)` | 主キー |
| `unique(columns)` | ユニークインデックス |
| `index(columns)` | インデックス |
| `full_text(columns)` | PostgreSQL、MySQL、MariaDBの[`db::search`](queries.md#full-text-search)用全文検索インデックス |
| `spatial_index(columns)` | SQLite以外の空間インデックス |
| `vector_index(column)` | [vector columns](#vector-columns)用コサイン距離インデックス |

<!-- Laravel generates index names using the convention `{table}_{columns}_{kind}`, such as `users_email_unique` or `users_team_id_created_at_index`. You can specify a custom name with `.name(..)`: -->
Laravelは `users_email_unique` や `users_team_id_created_at_index` のように、`{table}_{columns}_{kind}` の規則で名前を生成します。`.name(..)` で独自の名前を指定できます。

```rust
table.unique(["team_id", "email"]).name("users_team_email_unique");
```

<!-- To choose a specific index algorithm, such as `gin` for a PostgreSQL `jsonb` column, chain `.algorithm(..)`: -->
PostgreSQLの `jsonb` カラムに対する `gin` など、特定のアルゴリズムを選ぶには `.algorithm(..)` をチェーンします。

```rust
table.index("attributes").algorithm("gin");
```

<!-- On PostgreSQL, full-text indexes use the `english` text search configuration by default. To use a different configuration, chain `.language("simple")` on the index and pass the same language to [`db::search`](queries.md#full-text-search) so queries can use the index. -->
PostgreSQLの全文検索インデックスはデフォルトで `english` の検索設定を使います。別の設定ではインデックスに `.language("simple")` を指定し、クエリでそのインデックスを使えるよう[`db::search`](queries.md#full-text-search)にも同じ言語を渡してください。

<a name="renaming-and-dropping-indexes"></a>
<!-- ### Renaming and dropping indexes -->
### Renaming and dropping indexes

<!-- To drop an index, pass either its explicit name or the list of indexed columns so Laravel can derive its conventional name: -->
インデックスを削除するには、明示的な名前か、Laravelが規則に沿って名前を導出できるカラムのリストを渡します。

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
Blueprintは `drop_index` と `drop_unique` に加え、`drop_full_text`、`drop_spatial_index`、`drop_vector_index`、`drop_primary()` を提供します。主キーはテーブルに一つだけなので、最後のメソッドは引数を取りません。

<a name="foreign-keys"></a>
<!-- ## Foreign keys -->
## Foreign keys

<!-- Foreign key constraints enforce referential integrity across tables. Calling `constrained` infers the referenced table from the column name, so `user_id` automatically references `id` on `users`: -->
外部キー制約はテーブル間の参照整合性を保証します。`constrained` はカラム名から参照先を推論するため、`user_id` は自動的に `users` の `id` を参照します。

```rust
tx.schema()
    .create("posts", |table| {
        table.id();
        table.foreign_id("user_id").constrained().cascade_on_delete();
    })
    .await?;
```

<!-- Use `references` to target an explicit table, `.column(..)` to reference a column other than `id`, or `foreign` for composite keys. Chain column modifiers such as `.nullable()` before `constrained` or `references`, since those methods transition the builder to the foreign key constraint: -->
特定のテーブルには `references`、`id` 以外のカラムには `.column(..)`、複合キーには `foreign` を使います。`constrained` や `references` はビルダを外部キー制約へ切り替えるため、`.nullable()` などの修飾子はそれより前にチェーンしてください。

```rust
table.foreign_id("author_id").nullable().references("users").null_on_delete();
table.foreign_uuid("team_uuid").references("teams").column("uuid");
table.foreign(["order_number"]).references("orders", ["number"]).cascade_on_update();
```

<!-- Configure delete and update actions with these methods: -->
次のメソッドで削除と更新の動作を設定します。

| メソッド | 効果 |
| --- | --- |
| `cascade_on_delete()`、`cascade_on_update()` | 行の削除またはキーの変更 |
| `restrict_on_delete()`、`restrict_on_update()` | 変更を拒否 |
| `null_on_delete()`、`null_on_update()` | キーをNULLに設定 |
| `no_action_on_delete()`、`no_action_on_update()` | 文の終了時に検査し、変更を拒否 |

<!-- Laravel generates foreign key names using the convention `{table}_{columns}_foreign` (such as `posts_user_id_foreign`), or you can specify a custom name with `.name(..)`. You may drop a foreign key by name or by its columns, or call `drop_constrained_foreign_id` to drop both the constraint and its column in one step: -->
Laravelは `posts_user_id_foreign` のように `{table}_{columns}_foreign` の規則で外部キー名を生成し、`.name(..)` で独自に指定することもできます。名前やカラムで外部キーを削除するか、`drop_constrained_foreign_id` で制約とカラムを一度に削除できます。

```rust
table.drop_foreign("posts_user_id_foreign");
table.drop_foreign(["user_id"]);
table.drop_constrained_foreign_id("author_id");
```

<a name="turning-foreign-key-checks-off"></a>
<!-- ### Turning foreign key checks off -->
### Turning foreign key checks off

<!-- When truncating or seeding related tables, foreign key constraints can force an awkward execution order. `without_foreign_key_constraints` runs your callback inside a transaction with foreign key checks disabled and restores them automatically when the transaction finishes, even if the callback returns an error. Call it on a connection's schema, such as in a seeder or console command: -->
関連するテーブルの全件削除やシーディングでは、外部キー制約によって実行順序が難しくなる場合があります。`without_foreign_key_constraints` は外部キー検査を無効にしたトランザクションでコールバックを実行し、エラーが返っても終了時に検査を自動復元します。シーダやコンソールコマンドなどで、接続のスキーマに対して呼び出してください。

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
PostgreSQLとSQLiteでは、コミット前にすべての外部キー参照が再び有効でなければなりません。SQLiteはコミット時に全参照を検査し、PostgreSQLは `.deferrable()` で作成した外部キーの検査だけを延期します。

<a name="check-constraints"></a>
<!-- ## Check constraints -->
## Check constraints

<!-- Check constraints enforce a condition on every row written to a table, such as ensuring a product's price is never negative. The database rejects any insert or update that violates the constraint. Build the expression using the [query builder condition API](queries.md#conditions): -->
CHECK制約は、商品価格が負にならないことなど、書き込む全行に条件を強制します。違反する挿入や更新はデータベースが拒否します。[query builder condition API](queries.md#conditions)で式を作ってください。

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
既存のCHECK制約を削除するには、`table.drop_check("products_price_check")` を呼び出します。

<a name="vector-columns"></a>
<!-- ## Vector columns -->
## Vector columns

<!-- Vector columns store fixed-length embeddings for [vector similarity](queries.md#vector-similarity) queries. They are supported on PostgreSQL (with the `pgvector` extension) and MariaDB 11.7 or later. On PostgreSQL, install `pgvector` on the server, then call `ensure_vector_extension` to enable it for your database. MariaDB has built-in vector support, so skip that call: -->
ベクトルカラムは[vector similarity](queries.md#vector-similarity)クエリ用の固定長の埋め込みを保存します。PostgreSQL（`pgvector` 拡張が必要）とMariaDB 11.7以降で対応しています。PostgreSQLではサーバーに `pgvector` をインストールし、`ensure_vector_extension` でデータベースに有効化してください。MariaDBは組み込みで対応するため、この呼び出しを省きます。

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
埋め込みモデルが返す次元数を使ってください。この例は[vector similarity example](queries.md#vector-similarity)の3次元の埋め込みを使います。

<!-- Chaining `.index()` directly on a `vector` column automatically creates a cosine-distance vector index (HNSW with `vector_cosine_ops` on PostgreSQL, or `VECTOR INDEX ... DISTANCE=cosine` on MariaDB). When adding a vector index to an existing column inside `alter`, call `table.vector_index("embedding")` instead of `table.index("embedding")`. MariaDB supports indexing at most one vector column per table, and the column must be `NOT NULL`. -->
`vector` カラムに直接 `.index()` をチェーンすると、コサイン距離のベクトルインデックスを自動作成します。PostgreSQLでは `vector_cosine_ops` のHNSW、MariaDBでは `VECTOR INDEX ... DISTANCE=cosine` です。`alter` 内で既存カラムに追加する場合、`table.index("embedding")` ではなく `table.vector_index("embedding")` を呼び出してください。MariaDBでは1テーブルにつきベクトルカラム一つだけをインデックス化でき、そのカラムは `NOT NULL` である必要があります。

<a name="changing-large-tables"></a>
<!-- ## Changing large tables -->
## Changing large tables

<!-- A change that completes instantly on a new table can block a busy production table for minutes if the database rewrites rows or locks writes. Each database engine provides specific options to keep tables available during alterations. -->
新しいテーブルなら即座に終わる変更も、行の書き換えや書き込みロックが発生すると、アクセスの多い本番テーブルを数分間ブロックする場合があります。各エンジンは変更中もテーブルを利用可能に保つための固有のオプションを提供します。

<!-- On PostgreSQL, creating an index normally blocks writes to the table until the index finishes building. Chain `.online()` to emit `CREATE INDEX CONCURRENTLY` so writes can continue. Because PostgreSQL does not allow concurrent index creation inside a transaction, place it in a [non-transactional migration](migrations.md#running-a-migration-without-a-transaction) that accepts `&AnyConnection`. Other databases ignore `.online()`: -->
PostgreSQLで通常のインデックスを作成すると、完成までテーブルへの書き込みをブロックします。`.online()` をチェーンすると `CREATE INDEX CONCURRENTLY` を生成し、書き込みを継続できます。トランザクション内での同時作成は許されないため、`&AnyConnection` を受け取る[non-transactional migration](migrations.md#running-a-migration-without-a-transaction)に配置してください。他のデータベースは `.online()` を無視します。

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

<!-- On MySQL and MariaDB, chaining `.instant()` adds, modifies, or drops a column by updating only table metadata without copying rows. Chaining `.lock(..)` on a column, index, or foreign key caps the locking level allowed for the statement: `Lock::None` permits concurrent reads and writes, while `Lock::Shared` permits concurrent reads. If the database cannot perform the operation under those constraints, the statement fails instead of copying or locking the table. Other databases ignore both options: -->
MySQLとMariaDBで `.instant()` を指定すると、行をコピーせずテーブルのメタデータだけを更新してカラムを追加、変更、削除します。カラム、インデックス、外部キーに `.lock(..)` を指定すると、文に許可するロックレベルを制限できます。`Lock::None` は同時読み書き、`Lock::Shared` は同時読み取りを許可します。その制約内で実行できなければ、テーブルをコピーしたりロックしたりせず文が失敗します。他のデータベースは両方を無視します。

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
マイグレーションやコンソールコマンドから、既存のテーブル、カラム、インデックスを調べられます。

```rust
if !tx.schema().has_table("flights").await? {
    // ...
}

if tx.schema().has_column("users", "email").await? {
    // ...
}
```

| メソッド | 戻り値 |
| --- | --- |
| `has_table(table)` | テーブルが存在するか |
| `has_column(table, column)`、`has_columns(table, columns)` | 指定カラム、または指定した全カラムを持つか |
| `has_index(table, index)`、`has_unique(table, index)` | 指定名、または指定カラムのインデックスやユニークインデックスを持つか |
| `has_view(view)` | ビューが存在するか |
| `tables()`、`views()`、`types()` | データベースのテーブル、ビュー、PostgreSQLの型 |
| `columns(table)`、`indexes(table)`、`foreign_keys(table)` | テーブルのカラム、インデックス、外部キー |

<!-- Column type names and default expressions are returned in each database engine's native format, so they vary across PostgreSQL, MySQL, MariaDB, and SQLite. -->
カラム型名とデフォルト式は各エンジン固有の形式で返されるため、PostgreSQL、MySQL、MariaDB、SQLiteで異なります。
