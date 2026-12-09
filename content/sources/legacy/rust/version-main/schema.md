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
## Introduction

Each database spells `CREATE TABLE` and `ALTER TABLE` a little differently, so a table written in SQL for PostgreSQL may not run on the SQLite database your tests use. The schema builder lets you describe a table once in Rust, and Laravel writes the SQL for your connection's database, so the same code runs on PostgreSQL, MySQL, MariaDB, and SQLite.

You'll use it in [migrations](migrations.md) most of the time. Call `schema()` on the migration's transaction, describe the change, then `.await` it:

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

The other examples on this page go in a migration's `migrate` function like this one, where `tx` is the migration's transaction. Each change runs when you `.await` it, so call `schema()` again for the next change:

```rust
tx.schema().drop_if_exists("drafts").await?;
tx.schema().rename("articles", "posts").await?;
```

To see the SQL a change would run, call `to_sql()` on it instead of awaiting it.

<a name="tables"></a>
## Tables

<a name="creating-tables"></a>
### Creating tables

`create` takes the table's name and a closure. The closure receives a `Blueprint`, and adds the table's columns, indexes, and constraints to it:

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
### Changing tables

To change a table that already exists, call `alter` with the same kind of closure. `alter` adds each column you define to the table, and methods such as `rename_column` and `drop_column` change what the table already has:

```rust
tx.schema()
    .alter("users", |table| {
        table.integer("votes").default(0);
        table.rename_column("bio", "about");
        table.drop_column("legacy_flags");
    })
    .await?;
```

SQLite can't make some changes in place, such as changing a column or adding a foreign key. For those, Laravel rebuilds the table for you, with its rows and indexes.

<a name="renaming-and-dropping-tables"></a>
### Renaming and dropping tables

`rename` gives a table a new name, and `drop` deletes it with its rows:

```rust
tx.schema().rename("posts", "articles").await?;
tx.schema().drop("articles").await?;
tx.schema().drop_if_exists("drafts").await?;
```

`drop` fails when the table doesn't exist, and `drop_if_exists` doesn't. A renamed table's indexes and foreign keys keep the names they had, such as `posts_user_id_foreign`, so drop them by those names afterward.

<a name="table-options"></a>
### Table options

You may set these options in `create`. MySQL and MariaDB use all of them, and other databases ignore the options they don't support:

| Method | Effect |
| --- | --- |
| `table.temporary()` | Creates a temporary table, which only this database session sees |
| `table.engine("InnoDB")` | Sets the MySQL and MariaDB storage engine |
| `table.charset("utf8mb4")` | Sets the MySQL and MariaDB default character set |
| `table.collation("utf8mb4_unicode_ci")` | Sets the MySQL and MariaDB default collation |
| `table.comment("Blog posts")` | Adds a comment on PostgreSQL, MySQL, and MariaDB. It works in `alter` too |

<a name="columns"></a>
## Columns

<a name="column-types"></a>
### Column types

Each column type is a blueprint method that takes the column's name:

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

Each column reads into the same Rust type on every database, in a [model](models.md) or a [`FromRow`](database.md#mapping-rows-to-structs) field:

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

A nullable column reads into an `Option` of its type.

<a name="column-modifiers"></a>
### Column modifiers

Columns are `not null` unless you say otherwise. Modifiers chain onto a column to change it:

```rust
tx.schema()
    .alter("users", |table| {
        table.string("nickname").length(50).nullable().comment("Shown next to posts");
    })
    .await?;
```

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

To place several new columns after one column on MySQL and MariaDB, add them in `table.after(column, |table| { .. })`. Each one follows the one before it:

```rust
table.after("password", |table| {
    table.string("address_line1");
    table.string("address_line2").nullable();
    table.string("city");
});
```

<a name="defaults"></a>
### Defaults

A default fills a column when an insert leaves it out. `.default` takes a value or an expression. A value, such as `0`, `false`, or `"draft"`, becomes a literal that Laravel escapes for each database. Laravel copies an expression from `db::raw!` into the SQL as you wrote it, so write one that runs on each of your databases:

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

A model reads a column's database default when you mark its field [`#[default]`](models.md#table-and-column-names).

<a name="generated-columns"></a>
### Generated columns

A generated column computes its value from other columns. Pass an expression built with `col`:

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

`stored_as` computes the value when you write the row and stores it. `virtual_as` computes it each time you read the column, and needs version 18 or later on PostgreSQL.

<a name="changing-columns"></a>
### Changing columns

To change an existing column, define it again in `alter` and end with `.change()`:

```rust
tx.schema()
    .alter("users", |table| {
        table.string("name").length(100).nullable().change();
    })
    .await?;
```

The new definition replaces the old one, so list every modifier the column should keep. A `nullable` column that you don't mark `nullable` again becomes `not null`.

When the type changes on PostgreSQL, `.using` converts the existing values:

```rust
use laravel::db;

table.date("birthday").change().using(db::raw!("birthday::date"));
```

<a name="renaming-and-dropping-columns"></a>
### Renaming and dropping columns

Rename and drop columns in `alter`:

```rust
tx.schema()
    .alter("users", |table| {
        table.rename_column("bio", "about");
        table.drop_column(["legacy_flags", "legacy_notes"]);
    })
    .await?;
```

`drop_column` takes one name or a list, and drops the indexes on those columns too. `drop_timestamps`, `drop_soft_deletes`, `drop_remember_token`, and `drop_morphs` drop the columns their counterparts add.

<a name="indexes"></a>
## Indexes

<a name="creating-indexes"></a>
### Creating indexes

An index lets the database find rows without reading the whole table, and a unique index also refuses a second row with the same value. Add an index on one column with a modifier, or on several columns with a blueprint method:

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

| Method | Index |
| --- | --- |
| `primary(columns)` | The primary key |
| `unique(columns)` | A unique index |
| `index(columns)` | An index |
| `full_text(columns)` | A full-text index for [`db::search`](queries.md#full-text-search), on PostgreSQL, MySQL, and MariaDB |
| `spatial_index(columns)` | A spatial index, except on SQLite |
| `vector_index(column)` | A cosine-distance index. See [Vector columns](#vector-columns) |

Laravel names an index `{table}_{columns}_{kind}`, such as `users_email_unique` or `users_team_id_created_at_index`. Give it another name with `.name(..)`:

```rust
table.unique(["team_id", "email"]).name("users_team_email_unique");
```

`.algorithm(..)` picks the kind of index, such as `gin` for a PostgreSQL `jsonb` column:

```rust
table.index("attributes").algorithm("gin");
```

A full-text index on PostgreSQL uses the `english` text search configuration. To use another, set it with `.language("simple")`, and pass the same one to the search, so searches use the index.

<a name="renaming-and-dropping-indexes"></a>
### Renaming and dropping indexes

Drop an index by its name, or pass its columns as a list to drop the index with the conventional name:

```rust
tx.schema()
    .alter("users", |table| {
        table.drop_unique(["email"]);
        table.drop_index("users_team_id_created_at_index");
        table.rename_index("users_name_index", "users_display_name_index");
    })
    .await?;
```

The drop methods are `drop_unique`, `drop_index`, `drop_full_text`, `drop_spatial_index`, and `drop_vector_index`. `drop_primary()` takes no arguments, because a table has only one primary key.

<a name="foreign-keys"></a>
## Foreign keys

A foreign key makes the database check that a row's key refers to a row that exists. `constrained` adds one to a key column, and finds the table from the column's name, so `user_id` references `id` on `users`:

```rust
tx.schema()
    .create("posts", |table| {
        table.id();
        table.foreign_id("user_id").constrained().cascade_on_delete();
    })
    .await?;
```

`references` names the table instead, and `.column(..)` references a column other than `id`. `foreign` takes several columns and names the columns they reference. Chain column modifiers such as `.nullable()` before `constrained` or `references`, which return the foreign key rather than the column:

```rust
table.foreign_id("author_id").nullable().references("users").null_on_delete();
table.foreign_uuid("team_uuid").references("teams").column("uuid");
table.foreign(["order_number"]).references("orders", ["number"]).cascade_on_update();
```

These methods choose what happens when the referenced row is deleted or its key changes:

| Method | Effect |
| --- | --- |
| `cascade_on_delete()`, `cascade_on_update()` | Deletes the row, or changes its key |
| `restrict_on_delete()`, `restrict_on_update()` | Refuses the change |
| `null_on_delete()`, `null_on_update()` | Sets the key to NULL |
| `no_action_on_delete()`, `no_action_on_update()` | Refuses the change, checked at the end of the statement |

Laravel names a foreign key `{table}_{columns}_foreign`, such as `posts_user_id_foreign`. Give it another name with `.name(..)`. Drop it by its name or by its columns. `drop_constrained_foreign_id` drops the foreign key, then the column:

```rust
table.drop_foreign("posts_user_id_foreign");
table.drop_foreign(["user_id"]);
table.drop_constrained_foreign_id("author_id");
```

<a name="turning-foreign-key-checks-off"></a>
### Turning foreign key checks off

When you truncate or seed tables, foreign keys can force an awkward order. `without_foreign_key_constraints` runs your work in a transaction with the checks off, and turns them back on when the transaction ends, even if the work fails. Call it on a connection's schema, such as in a seeder or a console command:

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

On PostgreSQL and SQLite, leave every reference valid by the time the work ends. SQLite checks every reference before the commit. PostgreSQL can't turn checks off, so it delays only the checks of foreign keys created with `.deferrable()` until the commit.

<a name="check-constraints"></a>
## Check constraints

A check constraint is a condition every row must meet, such as a price that's never negative. The database refuses an insert or an update that breaks it. Write the condition as a [query builder condition](queries.md#conditions):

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

Drop a check with `table.drop_check("products_price_check")`.

<a name="vector-columns"></a>
## Vector columns

A vector column stores an embedding for [vector similarity](queries.md#vector-similarity) search. Vector columns work on PostgreSQL with the pgvector extension, and on MariaDB 11.7 or later. `ensure_vector_extension` installs pgvector on PostgreSQL if it's missing:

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

`.index()` on a vector column adds a cosine-distance index, as `vector_index` does. MariaDB can index only one vector column per table, and only a `not null` one.

<a name="changing-large-tables"></a>
## Changing large tables

A change that's instant on a new table can block a busy production table for minutes, because the database may copy every row or block writes until the change finishes. Each database has its own way to keep the table available.

On PostgreSQL, building an index blocks writes to the table until the index is built. `.online()` builds it `concurrently`, so writes continue. PostgreSQL can't build an index that way inside a transaction, so put it in a [migration without one](migrations.md#running-a-migration-without-a-transaction), which takes the connection as `db`. Other databases ignore `.online()`:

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

On MySQL and MariaDB, `.instant()` adds, changes, or drops a column by updating only the table's metadata, without copying its rows. `.lock(..)` on a column, an index, or a foreign key limits what the change may block: `Lock::None` keeps reads and writes going, and `Lock::Shared` keeps reads going. If the database can't make the change that way, the statement fails instead of copying or locking the table. Other databases ignore both options:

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
## Inspecting the schema

Sometimes a migration or a command needs to know what's already there. These methods read the database's current schema:

```rust
if !tx.schema().has_table("flights").await? {
    // ...
}

if tx.schema().has_column("users", "email").await? {
    // ...
}
```

| Method | Returns |
| --- | --- |
| `has_table(table)` | Whether the table exists |
| `has_column(table, column)`, `has_columns(table, columns)` | Whether the table has the column, or every one of the columns |
| `has_index(table, index)`, `has_unique(table, index)` | Whether the table has an index, or a unique index, with that name or on those columns |
| `has_view(view)` | Whether the view exists |
| `tables()`, `views()`, `types()` | The database's tables, views, and PostgreSQL types |
| `columns(table)`, `indexes(table)`, `foreign_keys(table)` | The table's columns, indexes, and foreign keys |

Types and defaults come back as each database reports them, so they differ between databases.
