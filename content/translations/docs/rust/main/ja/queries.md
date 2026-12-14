<!-- # Database: Query Builder -->
# Database: Query Builder

<!--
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
-->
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
<!-- ## Introduction -->
## Introduction

<!-- Most of an application's database work is reading and writing rows: listing the newest posts, counting a user's orders, marking a batch of records as archived. The query builder lets you write those queries as Rust method calls and get typed rows back. Laravel writes the SQL for your connection's database, binds every value as a parameter, and runs it. The same query works on PostgreSQL, MySQL, MariaDB, and SQLite, and it uses the same connections, read replicas, and transactions as [raw queries](database.md#raw-queries). [Models](models.md) build on it, so the reads, updates, and deletes on this page work on a model query too. -->
アプリケーションのデータベース処理の大半は、最新の投稿の一覧表示、ユーザーの注文数の集計、一連のレコードをアーカイブ済みとしてマークするなど、行の読み書きです。クエリビルダーを使うと、こうしたクエリをRustのメソッド呼び出しとして記述し、型付きの行を取得できます。Laravelは接続先のデータベースに合わせたSQLを生成し、すべての値をパラメータとしてバインドして実行します。同じクエリがPostgreSQL、MySQL、MariaDB、SQLiteで動作し、[raw queries](database.md#raw-queries)と同じ接続、リードレプリカ、トランザクションを使用します。[Models](models.md)はこの仕組みを基盤としているため、このページの読み取り、更新、削除はモデルのクエリでも動作します。

<!-- Start a query with `db::table`, add clauses, and finish with a method that runs it. This handler lists the ten most recent active users: -->
`db::table`でクエリを開始し、句を追加して、最後にクエリを実行するメソッドを呼び出します。このハンドラーは、アクティブなユーザーを新しい順に10人一覧表示します:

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

<!-- A query is an ordinary Rust value. You may store it, return it from a function, and clone it. Nothing reaches the database until you await a method such as `get`, `count`, or `update`, and running a query only borrows it, so one query can count rows and then fetch them: -->
クエリは通常のRustの値です。保存したり、関数から返したり、クローンしたりできます。`get`、`count`、`update`などのメソッドをawaitするまで、データベースには何も送信されません。また、クエリの実行はクエリを借用するだけなので、1つのクエリで行数を数えた後に、その行を取得できます:

```rust
let active = db::table("users").filter(col("active").eq(true));

let total = active.count().await?;
let users: Vec<User> = active.order_by("id").limit(20).get().await?;
```

<!-- A query maps its rows with [`db::FromRow`](database.md#mapping-rows-to-structs), which every [model](models.md) implements, so a query that selects every column of `users` returns `User` values. When you select only some columns, map them into a struct of your own that derives `db::FromRow`. The examples on the rest of this page use `User` and the imports above. -->
クエリは、すべての[model](models.md)が実装する[`db::FromRow`](database.md#mapping-rows-to-structs)を使って行をマッピングするため、`users`のすべてのカラムを選択するクエリは`User`の値を返します。一部のカラムだけを選択する場合は、`db::FromRow`をderiveする独自の構造体にマッピングしてください。このページの以降の例では、`User`と上記のインポートを使用します。

<a name="running-queries"></a>
<!-- ## Running queries -->
## Running queries

<a name="retrieving-rows"></a>
<!-- ### Retrieving rows -->
### Retrieving rows

<!-- `get` maps every row with [`db::FromRow`](database.md#mapping-rows-to-structs), so a query returns structs, or single values when it selects one column: -->
`get`は[`db::FromRow`](database.md#mapping-rows-to-structs)を使って各行をマッピングするため、クエリは構造体を返し、1つのカラムを選択する場合は単一の値を返します:

<!--
| Method | Returns |
| --- | --- |
| `get::<T>()` | Every row, as `Vec<T>` |
| `first::<T>()` | The first row, or `None` |
| `find::<T>(id)` | The row whose `id` column equals `id`, or `None` |
| `sole::<T>()` | The only matching row. Fails with a `404` when no row matches, and a `500` when several do |
| `value::<T>(column)` | One column of the first row, or `None` |
| `pluck::<T>(column)` | One column of every row, as `Vec<T>` |
| `exists()` | Whether any row matches |
-->
| メソッド | 戻り値 |
| --- | --- |
| `get::<T>()` | すべての行を `Vec<T>` として返す |
| `first::<T>()` | 最初の行、または `None` |
| `find::<T>(id)` | `id` 列が `id` と等しい行、または `None` |
| `sole::<T>()` | 条件に一致する唯一の行。一致する行がない場合は `404` で失敗し、複数ある場合は `500` で失敗する |
| `value::<T>(column)` | 最初の行の1つのカラム、または `None` |
| `pluck::<T>(column)` | 各行の1列を`Vec<T>`として返す |
| `exists()` | 条件に一致する行が存在するかどうか |

<!-- Give the row type with a type annotation or a turbofish, such as `first::<User>()`: -->
型注釈または `first::<User>()` のような turbofish で行の型を指定します:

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

<!-- To turn a missing row into a `404` response, use `or_abort` from the prelude: -->
行が存在しない場合に `404` レスポンスへ変換するには、prelude の `or_abort` を使います。

```rust
pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<User>> {
    let user: User = db::table("users").find(id).await?.or_abort(404)?;

    Ok(Json(user))
}
```

<!-- A tuple maps a row by position, one column per element. Collect pairs into a map to key one column by another: -->
タプルは、各要素に1つのカラムを対応させ、位置に基づいて行をマッピングします。あるカラムをキーとして別のカラムの値を格納するには、ペアをマップに収集します:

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
<!-- ### Aggregates -->
### Aggregates

<!-- `count` returns a `u64`. `min`, `max`, `sum`, and `avg` return a column's aggregate, or `None` when no row matches: -->
`count` は `u64` を返します。`min`、`max`、`sum`、`avg` はカラムの集計値を返し、一致する行がない場合は `None` を返します:

```rust
use laravel::numeric::Decimal;

let users = db::table("users").count().await?;

let highest: Option<i64> = db::table("users").max("votes").await?;

let revenue: Option<Decimal> = db::table("orders")
    .filter(col("status").eq("paid"))
    .sum("total")
    .await?;
```

<!-- `avg` decodes into `f64`. A `sum` of integers decodes into `i64` or `Decimal`, and a sum of decimals into `Decimal`. To count distinct values, select `col("user_id").count_distinct()`. -->
`avg` は `f64` にデコードされます。整数の `sum` は `i64` または `Decimal` に、小数の合計は `Decimal` にデコードされます。重複を除いた値の数を数えるには、`col("user_id").count_distinct()` を選択します。

<a name="chunking-and-streaming"></a>
<!-- ### Chunking and streaming -->
### Chunking and streaming

<!-- When you need to work through thousands of rows, you don't want them all in memory at once. `chunk_by_id` returns a stream of pages of rows, ordered by an integer key. Each page starts after the last key of the previous one, so the loop may update or delete the rows it reads: -->
数千行を処理する必要がある場合、すべての行を一度にメモリに保持するのは避けたいものです。`chunk_by_id` は、整数キーで並べられた行をページ単位のストリームとして返します。各ページは前のページの最後のキーより後から始まるため、ループ内で読み取った行を更新または削除できます:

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

<!-- The query must select the key column. To walk the keys from highest to lowest, pass `col("id").desc()` instead of `"id"`. `lazy_by_id` takes the same arguments and hands you one row at a time, while still fetching a page per query: -->
クエリではキーカラムを選択する必要があります。キーを大きい順にたどるには、`"id"` の代わりに `col("id").desc()` を渡します。`lazy_by_id` は同じ引数を受け取り、クエリごとに1ページを取得しながら、行を1つずつ返します:

```rust
let mut newest_first = db::table("users").lazy_by_id::<User>(500, col("id").desc());

while let Some(user) = newest_first.try_next().await? {
    println!("{}: {}", user.id, user.name);
}
```

<!-- `chunk(size)` pages with a limit and an offset instead, so the query needs an `order_by`. Use it only when the loop doesn't change which rows match. `cursor` streams every row of one query and holds its connection until the stream ends. -->
`chunk(size)` は代わりにリミットとオフセットを使ってページ分割するため、クエリには `order_by` が必要です。ループによって条件に一致する行が変わらない場合にのみ使ってください。`cursor` は1つのクエリのすべての行をストリームとして返し、ストリームが終了するまで接続を保持します。

<a name="select-statements"></a>
<!-- ## Select statements -->
## Select statements

<!-- Without `select`, a query selects every column. `select` takes column names, each with an optional alias, and `add_select` adds to the list. `distinct` removes duplicate rows: -->
`select` がない場合、クエリはすべてのカラムを選択します。`select` はカラム名を受け取り、それぞれに任意でエイリアスを指定できます。`add_select` はそのリストに追加します。`distinct` は重複する行を削除します:

```rust
let users = db::table("users")
    .select(["id", "users.name as author"])
    .add_select(["email"])
    .distinct();
```

<!-- An array holds items of one type. To mix names and expressions, pass a tuple: -->
配列の要素は同じ型でなければなりません。名前と式を混在させるにはタプルを渡します。

```rust
let totals = db::table("orders")
    .select(("user_id", col("total").sum().alias("lifetime_total")))
    .group_by(["user_id"]);
```

<!-- Laravel quotes every table and column name, so a name can never run as SQL. -->
Laravel はすべてのテーブル名とカラム名を引用符で囲むため、名前が SQL として実行されることはありません。

<!--
> [!WARNING]
> Quoting stops SQL injection, but a column name from a request can still read data it shouldn't. Ordering by `password`, for example, reveals the order of everyone's password hashes. Check request input against a list of allowed columns before you use it as a name.
-->
> [!WARNING]
> 引用符で囲むことで SQL インジェクションを防げますが、リクエストに含まれるカラム名を使うと、読み取るべきでないデータを読み取れてしまう可能性があります。たとえば、`password` で並べ替えると、全員のパスワードハッシュの順序が明らかになります。リクエストの入力を名前として使用する前に、許可されたカラムのリストと照合してください。

<a name="conditions"></a>
<!-- ## Conditions -->
## Conditions

<a name="comparing-columns-and-values"></a>
<!-- ### Comparing columns and values -->
### Comparing columns and values

<!-- `filter` keeps the rows that meet a condition. Build a condition with `col` and a comparison method: -->
`filter` は条件を満たす行を残します。`col` と比較メソッドを使って条件を組み立てます:

```rust
db::table("users").filter(col("votes").ge(100));
```

<!--
| Method | SQL |
| --- | --- |
| `eq`, `ne` | `=`, `<>` |
| `lt`, `le`, `gt`, `ge` | `<`, `<=`, `>`, `>=` |
| `like` | `like`, or `ilike` on PostgreSQL |
| `is_in` | `in (...)` |
| `is_null` | `is null` |
| `between` | `between ... and ...` |
-->
| メソッド | SQL |
| --- | --- |
| `eq`, `ne` | `=`, `<>` |
| `lt`, `le`, `gt`, `ge` | `<`, `<=`, `>`, `>=` |
| `like` | `like`、または PostgreSQL では `ilike` |
| `is_in` | `in (...)` |
| `is_null` | `is null` |
| `between` | `between ... and ...` |

<!-- The argument of a comparison is a value, so a string there is a bound parameter. To compare two columns, wrap the other column in `col` too: -->
比較の引数は値なので、そこに指定した文字列はバインドパラメータになります。2つのカラムを比較するには、もう一方のカラムも `col` でラップします:

```rust
db::table("posts").filter(col("updated_at").gt(col("created_at")));
```

<!-- `like` matches a pattern, ignoring case with each database's default settings. Comparing with `None`, such as an `Option` field that holds nothing, writes `is null`. -->
`like` は、各データベースのデフォルト設定で大文字と小文字を区別せずにパターンマッチングを行います。値を持たない `Option` フィールドなど、`None` との比較は `is null` と記述されます。

<a name="combining-conditions"></a>
<!-- ### Combining conditions -->
### Combining conditions

<!-- Combine conditions with `&` for `and`, `|` for `or`, and `!` for `not`. They group the way SQL does, so `a & b | c` means `(a and b) or c`. Use parentheses to group differently: -->
`and` には `&`、`or` には `|`、`not` には `!` を使って条件を組み合わせます。SQL と同じようにグループ化されるため、`a & b | c` は `(a and b) or c` を意味します。異なるグループ化を行うには括弧を使います:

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

<!-- Each `filter` call adds a condition that must also hold, in its own parentheses. An `or` in one call can't loosen a condition from another, so a filter that a shared function adds later always applies. -->
`filter` を呼び出すたびに、独立した括弧で囲まれた、同時に満たす必要のある条件が追加されます。ある呼び出し内の `or` が別の呼び出しの条件を緩めることはないため、共通関数が後から追加するフィルターは常に適用されます。

<!-- A condition is a value, so you may name it, pass it to a function, and build it in a loop. `db::any` and `db::all` combine a list of conditions, and `filter` skips a `None`. Together they suit a search form whose fields are all optional: -->
条件は値なので、名前を付けたり、関数に渡したり、ループ内で組み立てたりできます。`db::any` と `db::all` は条件のリストを組み合わせ、`filter` は `None` をスキップします。これらを組み合わせると、すべてのフィールドが任意入力の検索フォームに適しています:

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

<!-- The handler checks for an empty list before it filters, because `db::any` of no conditions matches no rows, while an empty search form should show everyone. `db::all` of no conditions matches every row. -->
ハンドラーはフィルタリングの前にリストが空かどうかを確認します。条件がない場合の `db::any` はどの行にも一致しませんが、空の検索フォームでは全員を表示する必要があるためです。条件がない場合の `db::all` はすべての行に一致します。

<a name="lists-nulls-and-ranges"></a>
<!-- ### Lists, nulls, and ranges -->
### Lists, nulls, and ranges

<!-- `is_in` takes an array, a `Vec`, a slice, or a reference to one. An empty list matches no rows: -->
`is_in` は、配列、`Vec`、スライス、またはそれらへの参照を受け取ります。空のリストはどの行にも一致しません:

```rust
let ids = vec![3, 7, 42];

db::table("users").filter(col("id").is_in(&ids));
db::table("posts").filter(!col("status").is_in(["draft", "archived"]));
```

<!-- `is_null` checks for NULL. Negate it for `is not null`: -->
`is_null` は NULL かどうかを確認します。`is not null` にするには、これを否定します:

```rust
db::table("users").filter(!col("email_verified_at").is_null());
```

<!-- In SQL, `col("team_id").ne(2)` leaves out the rows where `team_id` is NULL. When you want those rows too, use `is_distinct_from`, which treats NULL as a value of its own: -->
SQL では、`col("team_id").ne(2)` は `team_id` が NULL の行を除外します。それらの行も含めたい場合は、NULL を独立した値として扱う `is_distinct_from` を使います。

```rust
let team_id: Option<i64> = Some(2);

db::table("users").filter(col("team_id").is_distinct_from(team_id));
```

<!-- `between` takes an inclusive range. Its bounds may be values or columns: -->
`between` は両端を含む範囲を受け取ります。範囲の境界には値またはカラムを指定できます。

```rust
db::table("users").filter(col("votes").between(1, 100));
db::table("patients").filter(col("weight").between(col("min_weight"), col("max_weight")));
```

<a name="subqueries-and-exists"></a>
<!-- ### Subqueries and exists -->
### Subqueries and exists

<!-- A query works as a list in `is_in`, and as a single value anywhere a value goes: -->
クエリは `is_in` 内ではリストとして機能し、値を指定できる場所では単一の値として機能します。

```rust
let user_id = 42;

let following = db::table("follows").select(["followed_id"]).filter(col("follower_id").eq(user_id));
let feed = db::table("posts").filter(col("user_id").is_in(following));

let largest = db::table("orders").select([col("total").max()]);
let biggest_orders = db::table("orders").filter(col("total").eq(largest));
```

<!-- To put a subquery or a plain value on the left of a comparison, wrap it in `db::expr`: -->
サブクエリや通常の値を比較の左辺に置くには、`db::expr` で囲みます。

```rust
let plan = db::table("plans").select(["name"]).filter(col("plans.id").eq(col("users.plan_id")));

let pro_users = db::table("users").filter(db::expr(plan).eq("Pro"));
```

<!-- To select a subquery's value as a column, name it with `alias`: -->
サブクエリの値をカラムとして選択するには、`alias` で名前を付けます。

```rust
let posts = db::table("posts").select([col("*").count()]).filter(col("posts.user_id").eq(col("users.id")));

let users = db::table("users").select(("name", posts.alias("posts_count")));
```

<!-- `db::exists` is true when its query returns a row. Refer to the outer query's columns with `col`: -->
`db::exists` は、そのクエリが行を返すと true になります。外側のクエリのカラムは `col` で参照します。

```rust
let customers = db::table("users")
    .filter(db::exists(db::table("orders").filter(col("orders.user_id").eq(col("users.id")))));
```

<a name="json-columns"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- Use `->` in a column name to read inside a JSON column, and `[n]` for an array element: -->
JSON カラムの内部を読み取るにはカラム名に `->` を使い、配列の要素には `[n]` を使います。

```rust
db::table("users").filter(col("options->language").eq("en"));
db::table("users").filter(col("options->languages[0]").eq("en"));
db::table("users").filter(col("options->notifications->mentions").eq(true));
```

<!-- Compare with the type the document holds: a number for a JSON number, and a string for a JSON string. On SQLite, `col("options->size").eq("3")` doesn't match `{"size": 3}`. -->
ドキュメントに格納されている型に合わせて比較します。JSON の数値には数値を、JSON の文字列には文字列を使います。SQLite では、`col("options->size").eq("3")` は `{"size": 3}` と一致しません。

<!-- `json_contains` checks for a value in an array, `json_has_key` checks that a key exists, and `json_length` returns an array's length. Negate the first two with `!`: -->
`json_contains` は配列内に値があるかを確認し、`json_has_key` はキーが存在するかを確認し、`json_length` は配列の長さを返します。最初の2つは `!` で否定できます:

```rust
db::table("users").filter(col("options->languages").json_contains("en"));
db::table("users").filter(col("options->languages").json_contains(["en", "de"]));
db::table("users").filter(!col("options->theme").json_has_key());
db::table("users").filter(col("options->languages").json_length().gt(1));
```

<!-- A selected JSON path decodes into a `String` when it holds text. Numbers and booleans come back as text on some databases and as numbers on others, so compare them in a condition rather than selecting them. -->
選択した JSON パスにテキストが含まれている場合は、`String` にデコードされます。数値と真偽値は、データベースによってテキストとして返される場合と数値として返される場合があるため、選択するのではなく条件内で比較してください。

<a name="dates"></a>
<!-- ### Dates -->
### Dates

<!-- `date`, `time`, `year`, `month`, and `day` take part of a date and time column, for comparison or selection: -->
`date`、`time`、`year`、`month`、`day` は、比較や選択のために日時カラムの一部を取り出します:

```rust
use laravel::time::civil::Date;

let halloween: Date = "2026-10-31".parse()?;

db::table("orders").filter(col("created_at").date().eq(halloween));
db::table("orders").filter(col("created_at").year().eq(2026));
```

<a name="full-text-search"></a>
<!-- ### Full-text search -->
### Full-text search

<!-- A `like` condition gets slow on large text columns and can't rank its matches. For a search box over articles or posts, use a full-text search instead. `db::search(columns, terms)` is a condition that matches rows whose columns contain the search terms as words, not as an exact substring. It runs on PostgreSQL, MySQL, and MariaDB. A search filters rows but doesn't order them, so pass it to `order_by` too, to put the most relevant first: -->
`like` 条件は、大きなテキストカラムでは遅くなり、一致した結果に順位を付けることもできません。記事や投稿を対象とする検索ボックスには、代わりに全文検索を使用してください。`db::search(columns, terms)` は、検索語が完全に一致する部分文字列としてではなく、単語としてカラムに含まれる行に一致する条件です。PostgreSQL、MySQL、MariaDB で動作します。検索は行を絞り込みますが、並べ替えは行わないため、関連性の高いものを先頭にするには `order_by` にも渡してください:

```rust
let search = db::search(["title", "body"], "query builder");

let articles = db::table("articles").filter(search.clone()).order_by(search).limit(10);
```

<!-- The columns need a full-text index on exactly the searched columns. Create it in a migration with [`table.full_text`](schema.md#creating-indexes), such as `table.full_text(["title", "body"])`. -->
検索対象のカラムとまったく同じカラムを対象とする全文インデックスが必要です。マイグレーション内で [`table.full_text`](schema.md#creating-indexes) を使い、`table.full_text(["title", "body"])` のように作成してください。

<!-- A method on the search changes how the database reads the terms: -->
検索のメソッドによって、データベースによる検索語の解釈方法が変わります:

<!--
| Method | Database | Terms |
| --- | --- | --- |
| `websearch()` | PostgreSQL | Search engine syntax: quotes for a phrase, `or`, and `-` to exclude a word |
| `phrase()` | PostgreSQL | The words next to each other, in order |
| `language(name)` | PostgreSQL | The text search configuration, `english` unless you set one |
| `boolean()` | MySQL | `+` before a required word, `-` before an excluded one, and `*` after a prefix |
| `expanded()` | MySQL | The terms plus words from the best matches |
-->
| メソッド | データベース | 検索語 |
| --- | --- | --- |
| `websearch()` | PostgreSQL | 検索エンジンの構文: フレーズには引用符、`or`、単語を除外するには`-` |
| `phrase()` | PostgreSQL | 指定された順序で互いに隣接する単語 |
| `language(name)` | PostgreSQL | テキスト検索設定。設定しない場合は `english` |
| `boolean()` | MySQL | 必須の単語の前に `+`、除外する単語の前に `-`、接頭辞の後に `*` |
| `expanded()` | MySQL | 検索語に、最もよく一致する結果に含まれる単語を加えたもの |

<!-- A query that uses another database's method fails when it runs. PostgreSQL stems words, so "running" finds "run". MySQL doesn't, so search for `run*` with `boolean()` to match word beginnings. `relevance()` returns the score as an expression that you may select. -->
別のデータベース用のメソッドを使うクエリは、実行時に失敗します。PostgreSQL は単語の語幹処理を行うため、"running" で "run" が見つかります。MySQL は語幹処理を行わないため、単語の先頭部分に一致させるには、`boolean()` で `run*` を検索してください。`relevance()` は、選択可能な式としてスコアを返します。

<!--
> [!WARNING]
> MySQL's `boolean()` mode fails with a syntax error on ordinary input such as `taylor@example.com` or `C++`. Use it only for terms your application writes. For text from a search box, use the default mode on MySQL, or `websearch()` on PostgreSQL.
-->
> [!WARNING]
> MySQL の `boolean()` モードは、`taylor@example.com` や `C++` などの一般的な入力で構文エラーとなり、失敗します。アプリケーションが生成する検索語にのみ使用してください。検索ボックスからのテキストには、MySQL ではデフォルトモードを、PostgreSQL では `websearch()` を使用してください。

<!-- MySQL can't search rows that aren't committed yet, so a test that inserts rows in its own transaction finds nothing. Seed those rows outside the test's transaction. -->
MySQL はまだコミットされていない行を検索できないため、独自のトランザクション内で行を挿入するテストでは何も見つかりません。それらの行は、テストのトランザクションの外で投入してください。

<a name="vector-similarity"></a>
<!-- ### Vector similarity -->
### Vector similarity

<!-- Vector search finds rows by meaning rather than by matching words. You store an embedding for each row, such as the one an AI model returns for a piece of text, and then look for the rows closest to another embedding. Vector queries run on PostgreSQL with the [pgvector](https://github.com/pgvector/pgvector) extension, and on MariaDB 11.7 or later. -->
ベクトル検索は、単語の一致ではなく意味に基づいて行を見つけます。AI モデルがテキストに対して返すものなど、各行の埋め込みを保存し、別の埋め込みに最も近い行を探します。ベクトルクエリは、[pgvector](https://github.com/pgvector/pgvector) 拡張機能を備えた PostgreSQL と、MariaDB 11.7 以降で実行できます。

<!-- To store an embedding, wrap it in `db::vector`: -->
埋め込みを保存するには、`db::vector` でラップします。

```rust
use laravel::db::{self, values};

// The embedding your AI provider returns for the document's text...
let embedding: Vec<f32> = vec![0.12, -0.53, 0.88];

db::table("documents")
    .insert(values! { title: "Napa Valley wineries", embedding: db::vector(&embedding) })
    .await?;
```

<!-- `similar_to(column, embedding, min_similarity)` keeps the rows whose similarity to the embedding is at least `min_similarity`, and orders the most similar first. Similarity runs from 0 to 1, where 1 means the same meaning: -->
`similar_to(column, embedding, min_similarity)` は、埋め込みとの類似度が `min_similarity` 以上の行を残し、最も類似している行から順に並べます。類似度は 0 から 1 の範囲で、1 は同じ意味であることを表します。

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

<!-- The embedding you search with must have as many dimensions as the column. For more control, `col("embedding").cosine_distance(&embedding)` is an expression you may select, filter, and order by. To read a stored vector back, decode it into `db::Vector`, which you may pass to `similar_to` as it is. -->
検索に使う埋め込みの次元数は、カラムの次元数と同じでなければなりません。より細かく制御するには、選択、絞り込み、並べ替えに使える式である `col("embedding").cosine_distance(&embedding)` を使用します。保存されたベクトルを読み戻すには、`db::Vector` にデコードします。これはそのまま `similar_to` に渡せます。

<a name="ordering-grouping-limit-and-offset"></a>
<!-- ## Ordering, grouping, limit, and offset -->
## Ordering, grouping, limit, and offset

<!-- `order_by` takes a column name, which sorts ascending, or an expression with a direction. Each call adds to the ordering: -->
`order_by` は、昇順で並べ替えるカラム名、または並べ替え方向を指定した式を受け取ります。呼び出すたびに並べ替え条件が追加されます。

```rust
db::table("users").order_by(col("created_at").desc()).order_by("name");
```

<!-- `latest` and `oldest` sort by a date column, newest or oldest first, which covers most feeds and activity logs: -->
`latest` と `oldest` は日付カラムで新しい順または古い順に並べ替えます。これで、ほとんどのフィードやアクティビティログに対応できます:

```rust
db::table("logins").latest("created_at").limit(10);
```

<!-- To sort rows by a list of values in an order you choose, such as ticket statuses in the order your support team works through them, use `in_order_of`. Rows whose value isn't in the list come last. The values may be strings, numbers, or `db::Enum` enums: -->
サポートチームが処理する順にチケットのステータスを並べるなど、指定した値のリストの順序で行を並べ替えるには、`in_order_of` を使います。値がリストに含まれていない行は最後に配置されます。値には文字列、数値、または `db::Enum` 列挙型を使用できます:

```rust
db::table("tickets").in_order_of("status", ["escalated", "open", "pending"]).order_by("id");
```

<!-- `db::random()` sorts rows in random order. `unordered` removes every ordering, so `order_by` calls after it start a new one: -->
`db::random()` は行をランダムな順序に並べ替えます。`unordered` はすべての並べ替えを削除するため、その後の `order_by` の呼び出しは新しい並べ替えを開始します:

```rust
let quote: Option<String> = db::table("quotes").order_by(db::random()).value("body").await?;
```

<!-- To sort in a direction from a request, parse it into `Direction`. Parsing accepts `asc` and `desc` in any case, and fails with a `400` otherwise: -->
リクエストで指定された方向で並べ替えるには、その値を `Direction` にパースします。パースでは大文字と小文字を区別せずに `asc` と `desc` を受け入れ、それ以外の場合は `400` で失敗します:

```rust
use laravel::db::Direction;

let direction: Direction = "desc".parse()?;

db::table("users").order_by(col("name").order(direction));
```

<!-- `group_by` groups rows, and `having` keeps the groups that meet a condition. Write the aggregate in `having` again rather than its alias, because PostgreSQL can't refer to an alias there: -->
`group_by` は行をグループ化し、`having` は条件を満たすグループを残します。PostgreSQL では `having` 内でエイリアスを参照できないため、エイリアスではなく集約式をもう一度記述してください:

```rust
let busy_days = db::table("orders")
    .select((col("created_at").date().alias("day"), col("*").count().alias("orders")))
    .group_by([col("created_at").date()])
    .having(col("*").count().gt(100));
```

<!-- `limit` and `offset` limit and skip rows, and `for_page(page, per_page)` sets both, counting pages from 1: -->
`limit` と `offset` は行数の制限と行のスキップを行い、`for_page(page, per_page)` はページを 1 から数えて両方を設定します:

```rust
db::table("users").order_by("id").for_page(3, 15); // limit 15 offset 30
```

<!-- To read the page from the request and link to the other pages, use `paginate` instead, as [Pagination](pagination.md) describes. -->
リクエストからページを読み取り、他のページへのリンクを作成するには、[Pagination](pagination.md) で説明されているように、代わりに `paginate` を使います。

<a name="conditional-clauses"></a>
<!-- ## Conditional clauses -->
## Conditional clauses

<!-- Sometimes a clause should apply only in some cases, such as a filter for a field the request may leave out. `when` applies clauses only when a condition is true. `when_some` applies them with the value of an `Option`: -->
リクエストで省略される可能性のあるフィールドのフィルターなど、特定の場合にのみ句を適用したいことがあります。`when` は条件が真の場合にのみ句を適用します。`when_some` は `Option` の値を使って句を適用します:

```rust
let only_verified = true;
let per_page: Option<u64> = Some(25);

let users = db::table("users")
    .when(only_verified, |query| query.filter(!col("email_verified_at").is_null()))
    .when_some(per_page, |query, per_page| query.limit(per_page));
```

<!-- When several queries share the same clauses, move the clauses into a function that takes a `db::Builder` and returns it: -->
複数のクエリで同じ句を共有する場合は、`db::Builder` を受け取って返す関数にその句を移します。

```rust
use laravel::db::{self, col};

fn published(query: db::Builder) -> db::Builder {
    query.filter(col("published").eq(true) & !col("published_at").is_null())
}

let posts = published(db::table("posts")).latest("published_at").limit(10);
let count = published(db::table("posts")).filter(col("user_id").eq(42)).count().await?;
```

<a name="joins"></a>
<!-- ## Joins -->
## Joins

<!-- `join`, `left_join`, and `right_join` take a table and a condition. The condition is like any other, so it may compare columns, compare with values, and group: -->
`join`、`left_join`、`right_join` は、テーブルと条件を受け取ります。この条件はほかの条件と同様に、カラム同士の比較、値との比較、グループ化ができます。

```rust
let lines = db::table("orders as o")
    .join("users as u", col("u.id").eq(col("o.user_id")))
    .left_join("refunds as r", col("r.order_id").eq(col("o.id")) & col("r.status").eq("approved"))
    .select(["o.id", "u.email", "r.amount as refunded"]);
```

<!-- `cross_join(table)` takes no condition. To join a query, give it an alias with `db::sub`: -->
`cross_join(table)` は条件を受け取りません。クエリを結合するには、`db::sub` でエイリアスを付けます。

```rust
let latest = db::table("posts")
    .select(("user_id", col("created_at").max().alias("last_posted_at")))
    .group_by(["user_id"]);

let authors = db::table("users")
    .join(db::sub(latest, "latest"), col("latest.user_id").eq(col("users.id")))
    .select(["users.name", "latest.last_posted_at"]);
```

<!-- `db::sub` also works in `db::table`, to select from a query. -->
`db::sub` は `db::table` でも使用でき、クエリから選択できます。

<a name="unions"></a>
<!-- ## Unions -->
## Unions

<!-- `union` adds another query's rows without duplicates, and `union_all` keeps duplicates. The first query's ordering, limit, and offset apply to the combined rows: -->
`union` は重複を除いて別のクエリの行を追加し、`union_all` は重複を保持します。最初のクエリの並び順、件数制限、オフセットは、結合後の行に適用されます。

```rust
let first = db::table("users").filter(col("first_name").is_null());

let users = db::table("users")
    .filter(col("last_name").is_null())
    .union(first)
    .order_by("id");
```

<a name="raw-expressions"></a>
<!-- ## Raw expressions -->
## Raw expressions

<!-- Sometimes you need SQL the builder doesn't model, such as a window function. `db::raw!` writes your SQL into the query. Wrap a Rust variable in braces to bind it, as in [`db::query!`](database.md#captured-bindings), and spread a list with `{...name}`. A raw expression works as a condition, a value, a selected column, an ordering, or a table: -->
ウィンドウ関数など、ビルダーでは表現できない SQL が必要になることがあります。`db::raw!` は、指定した SQL をクエリに書き込みます。[`db::query!`](database.md#captured-bindings) のように Rust の変数を波括弧で囲むとバインドでき、`{...name}` でリストを展開できます。生の式は、条件、値、選択するカラム、並び順、テーブルとして使用できます。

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

<!-- A raw ordering sorts ascending, so call `desc()` on it rather than writing the direction in the SQL. -->
生の並び順指定では昇順でソートされるため、SQL に方向を記述する代わりに、その式に対して `desc()` を呼び出します。

<!-- For SQL that you build at run time, wrap it in `AssertSqlSafe` once you've checked that no user input ends up in it. The builder copies that SQL as written, without bindings: -->
実行時に組み立てる SQL は、ユーザー入力が含まれていないことを確認してから `AssertSqlSafe` でラップします。ビルダーはバインディングを使わず、その SQL を記述どおりにコピーします。

```rust
use laravel::db::sqlx::AssertSqlSafe;

let latest = true;
let function = if latest { "max" } else { "min" };

db::table("posts").select([db::raw!(AssertSqlSafe(format!("{function}(created_at)"))).alias("at")]);
```

<a name="inserts"></a>
<!-- ## Inserts -->
## Inserts

<!-- The inserts on this page take a `db::table` query. A model inserts its rows with [`create!`, `insert`, and `upsert`](models.md#creating-models), which check the columns and set the timestamps. -->
このページの挿入処理は、`db::table` クエリを受け取ります。モデルは [`create!`, `insert`, and `upsert`](models.md#creating-models) を使って行を挿入します。これらはカラムをチェックし、タイムスタンプを設定します。

<!-- `db::values!` describes a row, with one `column: value` pair per column. Use a string key for a name that isn't a Rust identifier: -->
`db::values!` は、カラムごとに1つの `column: value` ペアで行を記述します。Rust の識別子ではない名前には、文字列キーを使用してください:

```rust
use laravel::db::{self, values};

db::table("users").insert(values! { name: "Taylor", email: "taylor@example.com", votes: 0 }).await?;
```

<!-- Pass an array or a `Vec` of rows to insert several in one statement. Every row must have the same columns. `insert` returns the number of rows inserted: -->
行の配列または `Vec` を渡すと、1つのステートメントで複数の行を挿入できます。すべての行に同じカラムが必要です。`insert` は挿入された行数を返します:

```rust
db::table("users")
    .insert([
        values! { name: "Taylor", votes: 0 },
        values! { name: "Abigail", votes: 3 },
    ])
    .await?;
```

<!-- Each value is one bound parameter, and databases limit how many a statement can have: 65,535 on PostgreSQL and MySQL, and 32,766 on SQLite. Split a large insert into several calls. -->
各値は1つのバインドパラメータとなり、データベースは1つのステートメントに含められるパラメータ数を制限しています。PostgreSQL と MySQL では 65,535、SQLite では 32,766 です。大量の挿入は複数の呼び出しに分割してください。

<!-- `insert_get_id` inserts one row and returns its integer key. Name the key column as the second argument. On MySQL, it must be the table's auto-increment column: -->
`insert_get_id` は1行を挿入し、その整数キーを返します。第2引数にキーカラム名を指定してください。MySQL では、テーブルの自動インクリメントカラムである必要があります:

```rust
let id = db::table("users").insert_get_id(values! { name: "Taylor" }, "id").await?;
```

<!-- `insert_or_ignore` skips rows that would violate a unique index. `insert_using` inserts the rows another query returns, filling the columns you name in the order the query selects them: -->
`insert_or_ignore` は、一意インデックスに違反する行をスキップします。`insert_using` は別のクエリが返す行を挿入し、そのクエリが選択する順序で、指定したカラムに値を設定します:

```rust
let inactive = db::table("users").select(["id", "email"]).filter(col("active").eq(false));

db::table("archived_users").insert_using(["user_id", "email"], inactive).await?;
```

<a name="upserts"></a>
<!-- ### Upserts -->
### Upserts

<!-- `upsert` inserts rows, and updates the rows that already exist instead. Its second argument lists the columns that identify a row, and its third lists the columns to update from the incoming row: -->
`upsert` は行を挿入し、すでに存在する行については代わりに更新します。第2引数には行を識別するカラムを列挙し、第3引数には入力行の値で更新するカラムを列挙します:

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

<!-- The identifying columns need a unique index. To compute the update from the existing row, pass `values!` as the third argument, and use `db::excluded(column)` for the incoming value. Prefix the existing row's columns with the table name, so PostgreSQL can tell them apart from the incoming ones: -->
行を識別するカラムには一意インデックスが必要です。既存の行から更新値を計算するには、第3引数に `values!` を渡し、入力値には `db::excluded(column)` を使用してください。PostgreSQL が入力行のカラムと区別できるように、既存の行のカラムにはテーブル名を接頭辞として付けてください:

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
<!-- ## Updates -->
## Updates

<!-- `update` changes the matching rows and returns how many changed. Values are expressions, so they may refer to columns: -->
`update` は一致する行を変更し、変更した行数を返します。値は式なので、カラムを参照できます:

```rust
db::table("users")
    .filter(col("id").eq(1))
    .update(values! { votes: col("votes") + 1, name: "Taylor" })
    .await?;
```

<!-- `increment` and `decrement` add to or subtract from one column: -->
`increment` と `decrement` は、1 つのカラムの値に加算または減算します:

```rust
db::table("users").filter(col("id").eq(1)).increment("votes", 5).await?;
```

<!-- A JSON path key sets one key of a JSON column and leaves the rest. The path's parent key must already exist: -->
JSON パスキーは、JSON カラムの 1 つのキーを設定し、残りはそのままにします。パスの親キーは、すでに存在している必要があります:

```rust
db::table("users").filter(col("id").eq(1)).update(values! { "options->theme": "dark" }).await?;
```

<!-- `update_or_insert(attributes, values)` updates the rows that match `attributes`, or inserts a row when none match. It checks first and writes second, so two requests at the same moment can both insert. Use `upsert` when that matters. -->
`update_or_insert(attributes, values)` は、`attributes` に一致する行を更新し、一致する行がない場合は行を挿入します。最初に確認してから書き込むため、同時に発生した 2 つのリクエストが両方とも挿入を行う可能性があります。それが問題になる場合は、`upsert` を使用してください。

<!-- An update or delete can't have joins, a `having`, a union, an ordering, or a limit. Filter with a subquery instead, such as `col("id").is_in(db::table(..))`. A [model query](models.md#deleting-models) writes that subquery for you, so it may join, order, and limit. -->
更新や削除には、結合、`having`、ユニオン、並べ替え、件数制限を指定できません。代わりに、`col("id").is_in(db::table(..))` などのサブクエリで絞り込んでください。[model query](models.md#deleting-models) はそのサブクエリを生成するため、結合、並べ替え、件数制限を使用できます。

<a name="deletes"></a>
<!-- ## Deletes -->
## Deletes

<!-- `delete` removes the matching rows and returns how many it removed. `truncate` removes every row of the table and resets its auto-increment counter: -->
`delete` は一致する行を削除し、削除した行数を返します。`truncate` はテーブルのすべての行を削除し、自動インクリメントカウンターをリセットします:

```rust
db::table("users").filter(col("votes").lt(10)).delete().await?;

db::table("sessions").truncate().await?;
```

<a name="connections-and-transactions"></a>
<!-- ## Connections and transactions -->
## Connections and transactions

<!-- `db::table` runs on the default connection. To use another connection, name it: -->
`db::table` はデフォルトの接続で実行されます。別の接続を使用するには、その名前を指定します:

```rust
let signups = db::table("events")
    .connection("reporting")
    .filter(col("kind").eq("signup"))
    .count()
    .await?;
```

<!-- Inside `db::transaction`, every query on that connection joins the transaction. Write `db::table` as usual, and the queries commit or roll back together: -->
`db::transaction` 内では、その接続で実行されるすべてのクエリがトランザクションに参加します。通常どおりに `db::table` を記述すると、クエリはまとめてコミットまたはロールバックされます:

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

<!-- Reads go to a [read replica](database.md#read-and-write-connections) when the connection has one. To read from the writer, call `use_write_connection()` on the query. -->
接続に[read replica](database.md#read-and-write-connections)がある場合、読み取りはそこに送られます。ライターから読み取るには、クエリで`use_write_connection()`を呼び出します。

<a name="pessimistic-locking"></a>
<!-- ### Pessimistic locking -->
### Pessimistic locking

<!-- When two requests read and then change the same row, such as an account balance, one can overwrite the other. Locking prevents that. Inside a transaction, `lock_for_update` locks the selected rows until the transaction ends, and `shared_lock` stops other transactions from changing them: -->
2つのリクエストが口座残高などの同じ行を読み取ってから変更すると、一方が他方の変更を上書きすることがあります。ロックはこれを防ぎます。トランザクション内では、`lock_for_update`が選択した行をトランザクションの終了までロックし、`shared_lock`が他のトランザクションによるそれらの行の変更を防ぎます:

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

<!-- Locking queries always read from the writer. SQLite has no row locks, but it allows only one writer at a time, so retry its transactions with [`db::transaction_with_attempts`](database.md#retrying-concurrency-failures). -->
ロックを使用するクエリは常にライターから読み取ります。SQLiteには行ロックがありませんが、同時に許可されるライターは1つだけなので、[`db::transaction_with_attempts`](database.md#retrying-concurrency-failures)を使ってトランザクションを再試行してください。

<!-- Normally a query waits for rows that another transaction has locked. `skip_locked()` leaves those rows out instead, which lets several workers each claim different rows from one table, as a job queue does. `no_wait()` fails the query right away. They need MySQL 8.0, or MariaDB 10.6 for `skip_locked`: -->
通常、クエリは別のトランザクションがロックした行を待ちます。`skip_locked()`は代わりにそれらの行を除外するため、ジョブキューのように、複数のワーカーが1つのテーブルからそれぞれ異なる行を確保できます。`no_wait()`はクエリを即座に失敗させます。これらにはMySQL 8.0が必要で、`skip_locked`にはMariaDB 10.6も使用できます:

```rust
let next: Option<i64> = db::table("exports")
    .filter(col("started_at").is_null())
    .order_by("id")
    .skip_locked()
    .value("id")
    .await?;
```

<a name="debugging"></a>
<!-- ## Debugging -->
## Debugging

<!-- `to_sql` returns the SQL and bindings that a query would send to its connection, without running it: -->
`to_sql`は、クエリを実行せずに、そのクエリが接続先に送信するSQLとバインディングを返します:

```rust
let sql = db::table("users").filter(col("votes").gt(100)).to_sql()?;

assert_eq!(sql.text(), r#"select * from "users" where "votes" > $1"#); // On PostgreSQL.
```

<!-- Every query also reaches your [query listeners](database.md#query-diagnostics). -->
すべてのクエリは、あなたの[query listeners](database.md#query-diagnostics)にも届きます。
