# Database: Query Builder

- [Introduction](#introduction)
- [Running queries](#running-queries)
    - [Retrieving rows](#retrieving-rows)
    - [Aggregates](#aggregates)
    - [Chunking and streaming](#chunking-and-streaming)
- [Select statements](#select-statements)
- [Conditions](#conditions)
    - [Comparing columns and values](#comparing-columns-and-values)
    - [Combining conditions](#combining-conditions)
    - [Lists, nulls, and ranges](#lists-nulls-and-ranges)
    - [Subqueries and exists](#subqueries-and-exists)
    - [JSON columns](#json-columns)
    - [Dates](#dates)
    - [Full-text search](#full-text-search)
    - [Vector similarity](#vector-similarity)
- [Ordering, grouping, limit, and offset](#ordering-grouping-limit-and-offset)
- [Conditional clauses](#conditional-clauses)
- [Joins](#joins)
- [Unions](#unions)
- [Raw expressions](#raw-expressions)
- [Inserts](#inserts)
    - [Upserts](#upserts)
- [Updates](#updates)
- [Deletes](#deletes)
- [Connections and transactions](#connections-and-transactions)
    - [Pessimistic locking](#pessimistic-locking)
- [Debugging](#debugging)

<a name="introduction"></a>
## Introduction

Most of an application's database work is reading and writing rows: listing the newest posts, counting a user's orders, marking a batch of records as archived. The query builder lets you write those queries as Rust method calls and get typed rows back. Laravel writes the SQL for your connection's database, binds every value as a parameter, and runs it. The same query works on PostgreSQL, MySQL, MariaDB, and SQLite, and it uses the same connections, read replicas, and transactions as [raw queries](database.md#raw-queries). [Models](models.md) build on it, so the reads, updates, and deletes on this page work on a model query too.

Start a query with `db::table`, add clauses, and finish with a method that runs it. This handler lists the ten most recent active users:

```rust
use laravel::db::{self, col};
use laravel::prelude::*;

use crate::models::User;

pub async fn index() -> laravel::Result<Json<Vec<User>>> {
    let users: Vec<User> = db::table("users")
        .filter(col("active").eq(true) & col("votes").gt(100))
        .order_by(col("created_at").desc())
        .limit(10)
        .get()
        .await?;

    Ok(Json(users))
}
```

A query is an ordinary Rust value. You may store it, return it from a function, and clone it. Nothing reaches the database until you await a method such as `get`, `count`, or `update`, and running a query only borrows it, so one query can count rows and then fetch them:

```rust
let active = db::table("users").filter(col("active").eq(true));

let total = active.count().await?;
let users: Vec<User> = active.order_by("id").limit(20).get().await?;
```

A query maps its rows with [`db::FromRow`](database.md#mapping-rows-to-structs), which every [model](models.md) implements, so a query that selects every column of `users` returns `User` values. When you select only some columns, map them into a struct of your own that derives `db::FromRow`. The examples on the rest of this page use `User` and the imports above.

<a name="running-queries"></a>
## Running queries

<a name="retrieving-rows"></a>
### Retrieving rows

`get` maps every row with [`db::FromRow`](database.md#mapping-rows-to-structs), so a query returns structs, or single values when it selects one column:

| Method | Returns |
| --- | --- |
| `get::<T>()` | Every row, as `Vec<T>` |
| `first::<T>()` | The first row, or `None` |
| `find::<T>(id)` | The row whose `id` column equals `id`, or `None` |
| `sole::<T>()` | The only matching row. Fails with a `404` when no row matches, and a `500` when several do |
| `value::<T>(column)` | One column of the first row, or `None` |
| `pluck::<T>(column)` | One column of every row, as `Vec<T>` |
| `exists()` | Whether any row matches |

Give the row type with a type annotation or a turbofish, such as `first::<User>()`:

```rust
let user: Option<User> = db::table("users").find(42).await?;

let email: Option<String> = db::table("users")
    .filter(col("name").eq("Taylor"))
    .value("email")
    .await?;

let titles: Vec<String> = db::table("posts")
    .filter(col("featured").eq(true))
    .pluck("title")
    .await?;
```

To turn a missing row into a `404` response, use `or_abort` from the prelude:

```rust
pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<User>> {
    let user: User = db::table("users").find(id).await?.or_abort(404)?;

    Ok(Json(user))
}
```

A tuple maps a row by position, one column per element. Collect pairs into a map to key one column by another:

```rust
use std::collections::HashMap;

let titles: HashMap<String, String> = db::table("roles")
    .select(["name", "title"])
    .get::<(String, String)>()
    .await?
    .into_iter()
    .collect();
```

<a name="aggregates"></a>
### Aggregates

`count` returns a `u64`. `min`, `max`, `sum`, and `avg` return a column's aggregate, or `None` when no row matches:

```rust
use laravel::numeric::Decimal;

let users = db::table("users").count().await?;

let highest: Option<i64> = db::table("users").max("votes").await?;

let revenue: Option<Decimal> = db::table("orders")
    .filter(col("status").eq("paid"))
    .sum("total")
    .await?;
```

`avg` decodes into `f64`. A `sum` of integers decodes into `i64` or `Decimal`, and a sum of decimals into `Decimal`. To count distinct values, select `col("user_id").count_distinct()`.

<a name="chunking-and-streaming"></a>
### Chunking and streaming

When you need to work through thousands of rows, you don't want them all in memory at once. `chunk_by_id` returns a stream of pages of rows, ordered by an integer key. Each page starts after the last key of the previous one, so the loop may update or delete the rows it reads:

```rust
use laravel::db::{self, col, values};
use laravel::stream::TryStreamExt;

let mut archived = 0;
let mut pages = db::table("users").filter(col("active").eq(false)).chunk_by_id::<User>(100, "id");

while let Some(users) = pages.try_next().await? {
    let ids: Vec<i64> = users.iter().map(|user| user.id).collect();

    archived += db::table("users")
        .filter(col("id").is_in(&ids))
        .update(values! { archived: true })
        .await?;
}
```

The query must select the key column. To walk the keys from highest to lowest, pass `col("id").desc()` instead of `"id"`. `lazy_by_id` takes the same arguments and hands you one row at a time, while still fetching a page per query:

```rust
let mut newest_first = db::table("users").lazy_by_id::<User>(500, col("id").desc());

while let Some(user) = newest_first.try_next().await? {
    println!("{}: {}", user.id, user.name);
}
```

`chunk(size)` pages with a limit and an offset instead, so the query needs an `order_by`. Use it only when the loop doesn't change which rows match. `cursor` streams every row of one query and holds its connection until the stream ends.

<a name="select-statements"></a>
## Select statements

Without `select`, a query selects every column. `select` takes column names, each with an optional alias, and `add_select` adds to the list. `distinct` removes duplicate rows:

```rust
let users = db::table("users")
    .select(["id", "users.name as author"])
    .add_select(["email"])
    .distinct();
```

An array holds items of one type. To mix names and expressions, pass a tuple:

```rust
let totals = db::table("orders")
    .select(("user_id", col("total").sum().alias("lifetime_total")))
    .group_by(["user_id"]);
```

Laravel quotes every table and column name, so a name can never run as SQL.

> [!WARNING]
> Quoting stops SQL injection, but a column name from a request can still read data it shouldn't. Ordering by `password`, for example, reveals the order of everyone's password hashes. Check request input against a list of allowed columns before you use it as a name.

<a name="conditions"></a>
## Conditions

<a name="comparing-columns-and-values"></a>
### Comparing columns and values

`filter` keeps the rows that meet a condition. Build a condition with `col` and a comparison method:

```rust
db::table("users").filter(col("votes").ge(100));
```

| Method | SQL |
| --- | --- |
| `eq`, `ne` | `=`, `<>` |
| `lt`, `le`, `gt`, `ge` | `<`, `<=`, `>`, `>=` |
| `like` | `like`, or `ilike` on PostgreSQL |
| `is_in` | `in (...)` |
| `is_null` | `is null` |
| `between` | `between ... and ...` |

The argument of a comparison is a value, so a string there is a bound parameter. To compare two columns, wrap the other column in `col` too:

```rust
db::table("posts").filter(col("updated_at").gt(col("created_at")));
```

`like` matches a pattern, ignoring case with each database's default settings. Comparing with `None`, such as an `Option` field that holds nothing, writes `is null`.

<a name="combining-conditions"></a>
### Combining conditions

Combine conditions with `&` for `and`, `|` for `or`, and `!` for `not`. They group the way SQL does, so `a & b | c` means `(a and b) or c`. Use parentheses to group differently:

```rust
use laravel::time::Timestamp;

let since: Timestamp = "2026-10-01T00:00:00Z".parse()?;

let posts = db::table("posts")
    .filter(col("published").eq(true))
    .filter(col("status").eq("featured") | (col("votes").ge(50) & col("created_at").gt(since)));
```

```sql
select * from "posts" where "published" = $1 and ("status" = $2 or ("votes" >= $3 and "created_at" > $4))
```

Each `filter` call adds a condition that must also hold, in its own parentheses. An `or` in one call can't loosen a condition from another, so a filter that a shared function adds later always applies.

A condition is a value, so you may name it, pass it to a function, and build it in a loop. `db::any` and `db::all` combine a list of conditions, and `filter` skips a `None`. Together they suit a search form whose fields are all optional:

```rust
use laravel::db::{self, Condition, col};
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(anyone)]
pub struct UserSearch {
    role: Option<String>,
    name: Option<String>,
    email: Option<String>,
}

pub async fn index(Valid(search): Valid<UserSearch>) -> laravel::Result<Json<Vec<User>>> {
    let terms: Vec<Condition> = [
        search.name.as_deref().map(|name| col("name").like(format!("%{name}%"))),
        search.email.as_deref().map(|email| col("email").like(format!("%{email}%"))),
    ]
    .into_iter()
    .flatten()
    .collect();

    let users = db::table("users")
        .filter(search.role.as_deref().map(|role| col("role").eq(role)))
        .when(!terms.is_empty(), |query| query.filter(db::any(terms)))
        .get()
        .await?;

    Ok(Json(users))
}
```

The handler checks for an empty list before it filters, because `db::any` of no conditions matches no rows, while an empty search form should show everyone. `db::all` of no conditions matches every row.

<a name="lists-nulls-and-ranges"></a>
### Lists, nulls, and ranges

`is_in` takes an array, a `Vec`, a slice, or a reference to one. An empty list matches no rows:

```rust
let ids = vec![3, 7, 42];

db::table("users").filter(col("id").is_in(&ids));
db::table("posts").filter(!col("status").is_in(["draft", "archived"]));
```

`is_null` checks for NULL. Negate it for `is not null`:

```rust
db::table("users").filter(!col("email_verified_at").is_null());
```

In SQL, `col("team_id").ne(2)` leaves out the rows where `team_id` is NULL. When you want those rows too, use `is_distinct_from`, which treats NULL as a value of its own:

```rust
let team_id: Option<i64> = Some(2);

db::table("users").filter(col("team_id").is_distinct_from(team_id));
```

`between` takes an inclusive range. Its bounds may be values or columns:

```rust
db::table("users").filter(col("votes").between(1, 100));
db::table("patients").filter(col("weight").between(col("min_weight"), col("max_weight")));
```

<a name="subqueries-and-exists"></a>
### Subqueries and exists

A query works as a list in `is_in`, and as a single value anywhere a value goes:

```rust
let user_id = 42;

let following = db::table("follows").select(["followed_id"]).filter(col("follower_id").eq(user_id));
let feed = db::table("posts").filter(col("user_id").is_in(following));

let largest = db::table("orders").select([col("total").max()]);
let biggest_orders = db::table("orders").filter(col("total").eq(largest));
```

To put a subquery or a plain value on the left of a comparison, wrap it in `db::expr`:

```rust
let plan = db::table("plans").select(["name"]).filter(col("plans.id").eq(col("users.plan_id")));

let pro_users = db::table("users").filter(db::expr(plan).eq("Pro"));
```

To select a subquery's value as a column, name it with `alias`:

```rust
let posts = db::table("posts").select([col("*").count()]).filter(col("posts.user_id").eq(col("users.id")));

let users = db::table("users").select(("name", posts.alias("posts_count")));
```

`db::exists` is true when its query returns a row. Refer to the outer query's columns with `col`:

```rust
let customers = db::table("users")
    .filter(db::exists(db::table("orders").filter(col("orders.user_id").eq(col("users.id")))));
```

<a name="json-columns"></a>
### JSON columns

Use `->` in a column name to read inside a JSON column, and `[n]` for an array element:

```rust
db::table("users").filter(col("options->language").eq("en"));
db::table("users").filter(col("options->languages[0]").eq("en"));
db::table("users").filter(col("options->notifications->mentions").eq(true));
```

Compare with the type the document holds: a number for a JSON number, and a string for a JSON string. On SQLite, `col("options->size").eq("3")` doesn't match `{"size": 3}`.

`json_contains` checks for a value in an array, `json_has_key` checks that a key exists, and `json_length` returns an array's length. Negate the first two with `!`:

```rust
db::table("users").filter(col("options->languages").json_contains("en"));
db::table("users").filter(col("options->languages").json_contains(["en", "de"]));
db::table("users").filter(!col("options->theme").json_has_key());
db::table("users").filter(col("options->languages").json_length().gt(1));
```

A selected JSON path decodes into a `String` when it holds text. Numbers and booleans come back as text on some databases and as numbers on others, so compare them in a condition rather than selecting them.

<a name="dates"></a>
### Dates

`date`, `time`, `year`, `month`, and `day` take part of a date and time column, for comparison or selection:

```rust
use laravel::time::civil::Date;

let halloween: Date = "2026-10-31".parse()?;

db::table("orders").filter(col("created_at").date().eq(halloween));
db::table("orders").filter(col("created_at").year().eq(2026));
```

<a name="full-text-search"></a>
### Full-text search

A `like` condition gets slow on large text columns and can't rank its matches. For a search box over articles or posts, use a full-text search instead. `db::search(columns, terms)` is a condition that matches rows whose columns contain the search terms as words, not as an exact substring. It runs on PostgreSQL, MySQL, and MariaDB. A search filters rows but doesn't order them, so pass it to `order_by` too, to put the most relevant first:

```rust
let search = db::search(["title", "body"], "query builder");

let articles = db::table("articles").filter(search.clone()).order_by(search).limit(10);
```

The columns need a full-text index on exactly the searched columns. Create it in a migration with [`table.full_text`](schema.md#creating-indexes), such as `table.full_text(["title", "body"])`.

A method on the search changes how the database reads the terms:

| Method | Database | Terms |
| --- | --- | --- |
| `websearch()` | PostgreSQL | Search engine syntax: quotes for a phrase, `or`, and `-` to exclude a word |
| `phrase()` | PostgreSQL | The words next to each other, in order |
| `language(name)` | PostgreSQL | The text search configuration, `english` unless you set one |
| `boolean()` | MySQL | `+` before a required word, `-` before an excluded one, and `*` after a prefix |
| `expanded()` | MySQL | The terms plus words from the best matches |

A query that uses another database's method fails when it runs. PostgreSQL stems words, so "running" finds "run". MySQL doesn't, so search for `run*` with `boolean()` to match word beginnings. `relevance()` returns the score as an expression that you may select.

> [!WARNING]
> MySQL's `boolean()` mode fails with a syntax error on ordinary input such as `taylor@example.com` or `C++`. Use it only for terms your application writes. For text from a search box, use the default mode on MySQL, or `websearch()` on PostgreSQL.

MySQL can't search rows that aren't committed yet, so a test that inserts rows in its own transaction finds nothing. Seed those rows outside the test's transaction.

<a name="vector-similarity"></a>
### Vector similarity

Vector search finds rows by meaning rather than by matching words. You store an embedding for each row, such as the one an AI model returns for a piece of text, and then look for the rows closest to another embedding. Vector queries run on PostgreSQL with the [pgvector](https://github.com/pgvector/pgvector) extension, and on MariaDB 11.7 or later.

To store an embedding, wrap it in `db::vector`:

```rust
use laravel::db::{self, values};

// The embedding your AI provider returns for the document's text...
let embedding: Vec<f32> = vec![0.12, -0.53, 0.88];

db::table("documents")
    .insert(values! { title: "Napa Valley wineries", embedding: db::vector(&embedding) })
    .await?;
```

`similar_to(column, embedding, min_similarity)` keeps the rows whose similarity to the embedding is at least `min_similarity`, and orders the most similar first. Similarity runs from 0 to 1, where 1 means the same meaning:

```rust
#[derive(db::FromRow)]
pub struct Document {
    id: i64,
    title: String,
}

let documents: Vec<Document> = db::table("documents")
    .similar_to("embedding", &embedding, 0.4)
    .limit(10)
    .get()
    .await?;
```

The embedding you search with must have as many dimensions as the column. For more control, `col("embedding").cosine_distance(&embedding)` is an expression you may select, filter, and order by. To read a stored vector back, decode it into `db::Vector`, which you may pass to `similar_to` as it is.

<a name="ordering-grouping-limit-and-offset"></a>
## Ordering, grouping, limit, and offset

`order_by` takes a column name, which sorts ascending, or an expression with a direction. Each call adds to the ordering:

```rust
db::table("users").order_by(col("created_at").desc()).order_by("name");
```

`latest` and `oldest` sort by a date column, newest or oldest first, which covers most feeds and activity logs:

```rust
db::table("logins").latest("created_at").limit(10);
```

To sort rows by a list of values in an order you choose, such as ticket statuses in the order your support team works through them, use `in_order_of`. Rows whose value isn't in the list come last. The values may be strings, numbers, or `db::Enum` enums:

```rust
db::table("tickets").in_order_of("status", ["escalated", "open", "pending"]).order_by("id");
```

`db::random()` sorts rows in random order. `unordered` removes every ordering, so `order_by` calls after it start a new one:

```rust
let quote: Option<String> = db::table("quotes").order_by(db::random()).value("body").await?;
```

To sort in a direction from a request, parse it into `Direction`. Parsing accepts `asc` and `desc` in any case, and fails with a `400` otherwise:

```rust
use laravel::db::Direction;

let direction: Direction = "desc".parse()?;

db::table("users").order_by(col("name").order(direction));
```

`group_by` groups rows, and `having` keeps the groups that meet a condition. Write the aggregate in `having` again rather than its alias, because PostgreSQL can't refer to an alias there:

```rust
let busy_days = db::table("orders")
    .select((col("created_at").date().alias("day"), col("*").count().alias("orders")))
    .group_by([col("created_at").date()])
    .having(col("*").count().gt(100));
```

`limit` and `offset` limit and skip rows, and `for_page(page, per_page)` sets both, counting pages from 1:

```rust
db::table("users").order_by("id").for_page(3, 15); // limit 15 offset 30
```

To read the page from the request and link to the other pages, use `paginate` instead, as [Pagination](pagination.md) describes.

<a name="conditional-clauses"></a>
## Conditional clauses

Sometimes a clause should apply only in some cases, such as a filter for a field the request may leave out. `when` applies clauses only when a condition is true. `when_some` applies them with the value of an `Option`:

```rust
let only_verified = true;
let per_page: Option<u64> = Some(25);

let users = db::table("users")
    .when(only_verified, |query| query.filter(!col("email_verified_at").is_null()))
    .when_some(per_page, |query, per_page| query.limit(per_page));
```

When several queries share the same clauses, move the clauses into a function that takes a `db::Builder` and returns it:

```rust
use laravel::db::{self, col};

fn published(query: db::Builder) -> db::Builder {
    query.filter(col("published").eq(true) & !col("published_at").is_null())
}

let posts = published(db::table("posts")).latest("published_at").limit(10);
let count = published(db::table("posts")).filter(col("user_id").eq(42)).count().await?;
```

<a name="joins"></a>
## Joins

`join`, `left_join`, and `right_join` take a table and a condition. The condition is like any other, so it may compare columns, compare with values, and group:

```rust
let lines = db::table("orders as o")
    .join("users as u", col("u.id").eq(col("o.user_id")))
    .left_join("refunds as r", col("r.order_id").eq(col("o.id")) & col("r.status").eq("approved"))
    .select(["o.id", "u.email", "r.amount as refunded"]);
```

`cross_join(table)` takes no condition. To join a query, give it an alias with `db::sub`:

```rust
let latest = db::table("posts")
    .select(("user_id", col("created_at").max().alias("last_posted_at")))
    .group_by(["user_id"]);

let authors = db::table("users")
    .join(db::sub(latest, "latest"), col("latest.user_id").eq(col("users.id")))
    .select(["users.name", "latest.last_posted_at"]);
```

`db::sub` also works in `db::table`, to select from a query.

<a name="unions"></a>
## Unions

`union` adds another query's rows without duplicates, and `union_all` keeps duplicates. The first query's ordering, limit, and offset apply to the combined rows:

```rust
let first = db::table("users").filter(col("first_name").is_null());

let users = db::table("users")
    .filter(col("last_name").is_null())
    .union(first)
    .order_by("id");
```

<a name="raw-expressions"></a>
## Raw expressions

Sometimes you need SQL the builder doesn't model, such as a window function. `db::raw!` writes your SQL into the query. Wrap a Rust variable in braces to bind it, as in [`db::query!`](database.md#captured-bindings), and spread a list with `{...name}`. A raw expression works as a condition, a value, a selected column, an ordering, or a table:

```rust
let (multiplier, minimum) = (1.5, 1000);
let seasons = [2025, 2026];

let ranked = db::table("players")
    .select(["name"])
    .add_select([db::raw!("rank() over (order by score desc)").alias("position")])
    .filter(db::raw!("score * {multiplier} > {minimum}"))
    .filter(db::raw!("season in ({...seasons})"))
    .order_by(db::raw!("score * {multiplier}").desc());
```

A raw ordering sorts ascending, so call `desc()` on it rather than writing the direction in the SQL.

For SQL that you build at run time, wrap it in `AssertSqlSafe` once you've checked that no user input ends up in it. The builder copies that SQL as written, without bindings:

```rust
use laravel::db::sqlx::AssertSqlSafe;

let latest = true;
let function = if latest { "max" } else { "min" };

db::table("posts").select([db::raw!(AssertSqlSafe(format!("{function}(created_at)"))).alias("at")]);
```

<a name="inserts"></a>
## Inserts

The inserts on this page take a `db::table` query. A model inserts its rows with [`create!`, `insert`, and `upsert`](models.md#creating-models), which check the columns and set the timestamps.

`db::values!` describes a row, with one `column: value` pair per column. Use a string key for a name that isn't a Rust identifier:

```rust
use laravel::db::{self, values};

db::table("users").insert(values! { name: "Taylor", email: "taylor@example.com", votes: 0 }).await?;
```

Pass an array or a `Vec` of rows to insert several in one statement. Every row must have the same columns. `insert` returns the number of rows inserted:

```rust
db::table("users")
    .insert([
        values! { name: "Taylor", votes: 0 },
        values! { name: "Abigail", votes: 3 },
    ])
    .await?;
```

Each value is one bound parameter, and databases limit how many a statement can have: 65,535 on PostgreSQL and MySQL, and 32,766 on SQLite. Split a large insert into several calls.

`insert_get_id` inserts one row and returns its integer key. Name the key column as the second argument. On MySQL, it must be the table's auto-increment column:

```rust
let id = db::table("users").insert_get_id(values! { name: "Taylor" }, "id").await?;
```

`insert_or_ignore` skips rows that would violate a unique index. `insert_using` inserts the rows another query returns, filling the columns you name in the order the query selects them:

```rust
let inactive = db::table("users").select(["id", "email"]).filter(col("active").eq(false));

db::table("archived_users").insert_using(["user_id", "email"], inactive).await?;
```

<a name="upserts"></a>
### Upserts

`upsert` inserts rows, and updates the rows that already exist instead. Its second argument lists the columns that identify a row, and its third lists the columns to update from the incoming row:

```rust
db::table("flights")
    .upsert(
        [
            values! { departure: "Oakland", destination: "San Diego", price: 99 },
            values! { departure: "Chicago", destination: "New York", price: 150 },
        ],
        ["departure", "destination"],
        ["price"],
    )
    .await?;
```

The identifying columns need a unique index. To compute the update from the existing row, pass `values!` as the third argument, and use `db::excluded(column)` for the incoming value. Prefix the existing row's columns with the table name, so PostgreSQL can tell them apart from the incoming ones:

```rust
db::table("page_views")
    .upsert(
        values! { path: "/", views: 1 },
        ["path"],
        values! { views: col("page_views.views") + db::excluded("views") },
    )
    .await?;
```

<a name="updates"></a>
## Updates

`update` changes the matching rows and returns how many changed. Values are expressions, so they may refer to columns:

```rust
db::table("users")
    .filter(col("id").eq(1))
    .update(values! { votes: col("votes") + 1, name: "Taylor" })
    .await?;
```

`increment` and `decrement` add to or subtract from one column:

```rust
db::table("users").filter(col("id").eq(1)).increment("votes", 5).await?;
```

A JSON path key sets one key of a JSON column and leaves the rest. The path's parent key must already exist:

```rust
db::table("users").filter(col("id").eq(1)).update(values! { "options->theme": "dark" }).await?;
```

`update_or_insert(attributes, values)` updates the rows that match `attributes`, or inserts a row when none match. It checks first and writes second, so two requests at the same moment can both insert. Use `upsert` when that matters.

An update or delete can't have joins, a `having`, a union, an ordering, or a limit. Filter with a subquery instead, such as `col("id").is_in(db::table(..))`. A [model query](models.md#deleting-models) writes that subquery for you, so it may join, order, and limit.

<a name="deletes"></a>
## Deletes

`delete` removes the matching rows and returns how many it removed. `truncate` removes every row of the table and resets its auto-increment counter:

```rust
db::table("users").filter(col("votes").lt(10)).delete().await?;

db::table("sessions").truncate().await?;
```

<a name="connections-and-transactions"></a>
## Connections and transactions

`db::table` runs on the default connection. To use another connection, name it:

```rust
let signups = db::table("events")
    .connection("reporting")
    .filter(col("kind").eq("signup"))
    .count()
    .await?;
```

Inside `db::transaction`, every query on that connection joins the transaction. Write `db::table` as usual, and the queries commit or roll back together:

```rust
use laravel::db::{self, col, values};

let (from, to, amount) = (1_i64, 2_i64, 25_i64);

db::transaction(async |_| {
    db::table("accounts").filter(col("id").eq(from)).decrement("balance", amount).await?;
    db::table("accounts").filter(col("id").eq(to)).increment("balance", amount).await?;

    db::table("transfers").insert(values! { from_id: from, to_id: to, amount: amount }).await?;

    Ok(())
})
.await?;
```

Reads go to a [read replica](database.md#read-and-write-connections) when the connection has one. To read from the writer, call `use_write_connection()` on the query.

<a name="pessimistic-locking"></a>
### Pessimistic locking

When two requests read and then change the same row, such as an account balance, one can overwrite the other. Locking prevents that. Inside a transaction, `lock_for_update` locks the selected rows until the transaction ends, and `shared_lock` stops other transactions from changing them:

```rust
use laravel::db::{self, col};
use laravel::numeric::Decimal;

let (id, amount) = (1_i64, Decimal::from(25));

db::transaction(async |_| {
    let balance: Decimal = db::table("accounts")
        .filter(col("id").eq(id))
        .lock_for_update()
        .value("balance")
        .await?
        .or_abort(404)?;

    if balance >= amount {
        db::table("accounts").filter(col("id").eq(id)).decrement("balance", &amount).await?;
    }

    Ok(())
})
.await?;
```

Locking queries always read from the writer. SQLite has no row locks, but it allows only one writer at a time, so retry its transactions with [`db::transaction_with_attempts`](database.md#retrying-concurrency-failures).

Normally a query waits for rows that another transaction has locked. `skip_locked()` leaves those rows out instead, which lets several workers each claim different rows from one table, as a job queue does. `no_wait()` fails the query right away. They need MySQL 8.0, or MariaDB 10.6 for `skip_locked`:

```rust
let next: Option<i64> = db::table("exports")
    .filter(col("started_at").is_null())
    .order_by("id")
    .skip_locked()
    .value("id")
    .await?;
```

<a name="debugging"></a>
## Debugging

`to_sql` returns the SQL and bindings that a query would send to its connection, without running it:

```rust
let sql = db::table("users").filter(col("votes").gt(100)).to_sql()?;

assert_eq!(sql.text(), r#"select * from "users" where "votes" > $1"#); // On PostgreSQL.
```

Every query also reaches your [query listeners](database.md#query-diagnostics).
