<!-- # Database: Query Builder -->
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
    - [Lists and ranges](#lists-and-ranges)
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
    - [Capturing expressions](#capturing-expressions)
- [Inserts](#inserts)
    - [Upserts](#upserts)
- [Updates](#updates)
    - [Update or insert](#update-or-insert)
    - [Updating from another source](#updating-from-another-source)
- [Deletes](#deletes)
- [Connections and transactions](#connections-and-transactions)
    - [Pessimistic locking](#pessimistic-locking)
- [Debugging](#debugging)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most database interactions come down to reading and writing rows: listing recent posts, counting orders, or archiving inactive records. The query builder lets you build these queries fluently in Rust and decode typed rows back. -->
データベース操作の多くは、最近の投稿の一覧、注文数の集計、非アクティブなレコードの保管など、行の読み書きです。クエリビルダを使うと Rust で流れるようにクエリを組み立て、型付きの行へデコードできます。

<!-- Laravel generates the SQL for your active database driver, binds all values as parameters, and runs the query across PostgreSQL, MySQL, MariaDB, and SQLite using the same connections, read replicas, and transactions as [raw queries](database.md#raw-queries). Because [models](models.md) build on the query builder, the reads, updates, and deletes on this page apply to model queries as well. -->
Laravel は使用中のドライバに適した SQL を生成し、すべての値をパラメータにバインドします。PostgreSQL、MySQL、MariaDB、SQLite で [raw queries](database.md#raw-queries) と同じ接続、読み取りレプリカ、トランザクションを使って実行します。[models](models.md) はクエリビルダを基盤とするため、このページの読み取り、更新、削除はモデルのクエリにも適用できます。

<!-- You may use `db::table` to begin a query for a table. It returns a fluent query builder, allowing you to chain constraints onto the query before retrieving the results with `get`. For example, this handler lists the ten most recent active users: -->
`db::table` でテーブルへのクエリを開始できます。Fluent なクエリビルダを返すため、条件を連結してから `get` で結果を取得できます。例えば次のハンドラーは、最新のアクティブユーザー 10 人を一覧します。

```rust
use laravel::db::{self, col};
use laravel::prelude::*;
use serde::Serialize;

#[derive(db::FromRow, Serialize)]
struct User {
    id: i64,
    name: String,
    email: String,
}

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

<!-- A query is an ordinary Rust value. You may store it, return it from a function, and clone it. Nothing reaches the database until you await a method like `get`, `count`, or `update`, and running a query only borrows it, so one query can count rows and then fetch them: -->
クエリは通常の Rust の値です。保存したり、関数から返したり、クローンしたりできます。`get`、`count`、`update` のようなメソッドを await するまで、データベースには何も送信されません。また、クエリの実行時には借用されるだけなので、1 つのクエリで行数を数えてから、それらの行を取得できます。

```rust
let active = db::table("users").filter(col("active").eq(true));

let total = active.count().await?;
let users: Vec<User> = active.order_by("id").limit(20).get().await?;
```

<a name="running-queries"></a>
<!-- ## Running queries -->
## Running queries

<a name="retrieving-rows"></a>
<!-- ### Retrieving rows -->
### Retrieving rows

<!-- `get` maps every row with [`db::FromRow`](database.md#mapping-rows-to-structs), so a query returns structs, or single values when it selects one column: -->
`get` は [`db::FromRow`](database.md#mapping-rows-to-structs) で各行をマッピングするため、クエリは構造体を返します。カラムを一つ選択した場合は単一の値を返します。

<!--
| Method | Returns |
| --- | --- |
| `get::<T>()` | Every row, as `Vec<T>` |
| `first::<T>()` | The first row, or `None` |
| `first_or_fail::<T>()` | The first row, or a `404` if no row matches |
| `find::<T>(id)` | The row whose `id` column equals `id`, or `None` |
| `find_or_fail::<T>(id)` | The row with the given `id`, or a `404` if no row matches |
| `sole::<T>()` | The only matching row. Fails with a `404` when no row matches, and a `500` when several do |
| `value::<T>(column)` | One column of the first row, or `None` |
| `pluck::<T>(column)` | One column of every row, as `Vec<T>` |
| `exists()` | Whether any row matches |
-->
| メソッド | 戻り値 |
| --- | --- |
| `get::<T>()` | すべての行を`Vec<T>`として返します |
| `first::<T>()` | 最初の行、または`None`を返します |
| `first_or_fail::<T>()` | 最初の行を返します。一致する行がない場合は`404`を返します |
| `find::<T>(id)` | `id`カラムが`id`に等しい行、または`None`を返します |
| `find_or_fail::<T>(id)` | 指定された`id`を持つ行を返します。一致する行がない場合は`404`を返します |
| `sole::<T>()` | 一致する唯一の行を返します。一致する行がない場合は`404`、複数ある場合は`500`で失敗します |
| `value::<T>(column)` | 最初の行の1つのカラム、または`None`を返します |
| `pluck::<T>(column)` | すべての行の1つのカラムを`Vec<T>`として返します |
| `exists()` | 一致する行があるかどうかを返します |

<!-- Specify the row type with a type annotation or turbofish (`first::<User>()`): -->
型注釈または turbofish（`first::<User>()`）で行の型を指定します。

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

<!-- If the page needs a particular row, use `find_or_fail` to look it up by ID. When the row is missing, Laravel returns a `404` response: -->
ページに特定の行が必要な場合は、`find_or_fail`を使用してIDで検索します。行が見つからない場合、Laravelは`404`レスポンスを返します：

```rust
pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<User>> {
    let user: User = db::table("users").find_or_fail(id).await?;

    Ok(Json(user))
}
```

<!-- To return a `404` when no row matches another condition, use `first_or_fail`: -->
別の条件に一致する行がない場合に`404`を返すには、`first_or_fail`を使用します：

```rust
let user: User = db::table("users")
    .filter(col("email").eq("taylor@laravel.com"))
    .first_or_fail()
    .await?;
```

<!-- You may also decode rows into a tuple, matching the selected columns in order. For example, you can select two columns as pairs and collect them into a `HashMap`: -->
選択したカラムの順序に合わせて、行をタプルへデコードすることもできます。例えば二つのカラムをペアで選択し、`HashMap` に集められます。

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

<!-- `count` returns a `u64`, and `avg` returns `Option<f64>`. `min`, `max`, and `sum` are generic over the column's decoded type and return `Option<T>` (for any type implementing [`db::Decode`](database.md#mapping-rows-to-structs)), returning `None` when no rows match: -->
`count` は `u64`、`avg` は `Option<f64>` を返します。`min`、`max`、`sum` はデコード先の型を型引数に取り、[`db::Decode`](database.md#mapping-rows-to-structs) を実装する型に対して `Option<T>` を返します。一致する行がなければ `None` です。

```rust
use laravel::numeric::Decimal;

let users: u64 = db::table("users").count().await?;

let highest: Option<i64> = db::table("users").max("votes").await?;

let revenue: Option<Decimal> = db::table("orders")
    .filter(col("status").eq("paid"))
    .sum("total")
    .await?;

let rating: Option<f64> = db::table("reviews").avg("stars").await?;
```

<!-- A `sum` of integers decodes into `i64` or `Decimal`, and a sum of decimals into `Decimal`. To count distinct values, select `col("user_id").count_distinct()`. -->
整数の `sum` は `i64` または `Decimal` に、小数の合計は `Decimal` にデコードされます。重複を除いた値の数を求めるには `col("user_id").count_distinct()` を選択します。

<a name="chunking-and-streaming"></a>
<!-- ### Chunking and streaming -->
### Chunking and streaming

<!-- When you need to work through thousands of rows, you don't want them all in memory at once. `chunk_by_id` returns a stream of pages of rows ordered by a unique, non-null key, such as an integer, UUID, ULID, or string. Each page starts after the last key of the previous one, so the loop may update or delete the rows it reads: -->
数千行を処理する場合、すべての行を一度にメモリに保持するのは避けたいものです。`chunk_by_id`は、整数、UUID、ULID、文字列などの一意でnullではないキーで並べられた行のページのストリームを返します。各ページは前のページの最後のキーの次から始まるため、ループ内で読み取った行を更新または削除できます：

```rust
use laravel::db::{self, col, values};
use laravel::stream::TryStreamExt;

let mut pages = db::table("users")
    .filter(col("active").eq(false))
    .chunk_by_id::<User>(100, "id");

while let Some(users) = pages.try_next().await? {
    let ids: Vec<i64> = users.iter().map(|user| user.id).collect();

    db::table("users")
        .filter(col("id").is_in(&ids))
        .update(values! { archived: true })
        .await?;
}
```

<!-- The query must select the key column. To iterate from highest to lowest key, pass `col("id").desc()` instead of `"id"`. `lazy_by_id` takes the same arguments and yields one row at a time while still querying one page at a time: -->
クエリではキーカラムを選択する必要があります。キーの降順に処理するには `"id"` の代わりに `col("id").desc()` を渡します。`lazy_by_id` は同じ引数を受け取り、ページごとに問い合わせながら一行ずつ返します。

```rust
let mut newest_first = db::table("users").lazy_by_id::<User>(500, col("id").desc());

while let Some(user) = newest_first.try_next().await? {
    println!("{}: {}", user.id, user.name);
}
```

<!-- `chunk(size)` pages with a limit and an offset instead, so the query needs an `order_by`. Use it only when the loop doesn't change which rows match. `cursor` streams every row of one query and holds its connection until the stream ends. -->
`chunk(size)` は limit と offset でページを分けるため、クエリに `order_by` が必要です。ループ内で一致する行の集合が変わらない場合だけ使ってください。`cursor` は一つのクエリの全行をストリームで返し、終了まで接続を保持します。

<a name="select-statements"></a>
<!-- ## Select statements -->
## Select statements

<!-- You may not always want to select every column from a database table. Use `select` to specify the columns you need (including optional `as` aliases), `add_select` to append more columns to an existing select clause, and `distinct` to return only unique rows: -->
常にテーブルの全カラムが必要とは限りません。`select` で必要なカラムと任意の `as` 別名を指定し、`add_select` で既存の選択句へ追加し、`distinct` で重複しない行だけを返せます。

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

<!--
> [!WARNING]
> Although Laravel quotes every table and column name to prevent SQL injection, passing untrusted request input as a column name can still expose columns users shouldn't be able to read or sort by. Always validate user-supplied column names against an explicit allowlist before passing them to a query.
-->
> [!WARNING]
> Laravel は SQL インジェクションを防ぐためにすべてのテーブル名とカラム名を引用符で囲みますが、信頼できないリクエスト入力をカラム名として渡すと、ユーザーが読み取りや並べ替えに使用できてはならないカラムが公開される可能性があります。ユーザーが指定したカラム名は、クエリに渡す前に必ず明示的な許可リストと照合して検証してください。

<a name="conditions"></a>
<!-- ## Conditions -->
## Conditions

<a name="comparing-columns-and-values"></a>
<!-- ### Comparing columns and values -->
### Comparing columns and values

<!-- `filter` restricts the query to rows matching a condition. Build conditions using `col` and a comparison method: -->
`filter` はクエリを条件に一致する行へ絞り込みます。`col` と比較メソッドで条件を作成します。

```rust
db::table("users").filter(col("votes").ge(100));
```

<!--
| Method | SQL |
| --- | --- |
| `eq`, `ne` | `=`, `<>` |
| `lt`, `le`, `gt`, `ge` | `<`, `<=`, `>`, `>=` |
| `like` | `like`, or `ilike` on PostgreSQL |
| `starts_with`, `ends_with`, `contains` | `like` with `%` and `_` escaped automatically |
| `like_case_sensitive` | `like`, or `glob` on SQLite |
| `is_in`, `is_not_in` | `in (...)`, `not in (...)` |
| `is_null`, `is_not_null` | `is null`, `is not null` |
| `between` | `between ... and ...` |
-->
| メソッド | SQL |
| --- | --- |
| `eq`, `ne` | `=`, `<>` |
| `lt`, `le`, `gt`, `ge` | `<`, `<=`, `>`, `>=` |
| `like` | `like`、または PostgreSQL では `ilike` |
| `starts_with`, `ends_with`, `contains` | `%` と `_` が自動的にエスケープされる `like` |
| `like_case_sensitive` | `like`、SQLite では `glob` |
| `is_in`, `is_not_in` | `in (...)`, `not in (...)` |
| `is_null`, `is_not_null` | `is null`, `is not null` |
| `between` | `between ... and ...` |

<!-- The argument of a comparison is a value, so a string there is a bound parameter. To compare two columns, wrap the other column in `col` too: -->
比較の引数は値であり、文字列もバインドされるパラメータになります。二つのカラムを比較するには、もう一方も `col` で囲みます。

```rust
db::table("posts").filter(col("updated_at").gt(col("created_at")));
```

<!-- `like` matches a pattern, ignoring case with each database's default settings. For literal prefix, suffix, or substring matching against user input, use `starts_with`, `ends_with`, or `contains`, which escape `%`, `_`, and `\` automatically. -->
`like` は、各データベースのデフォルト設定で大文字と小文字を区別せずにパターンに一致するかを調べます。ユーザー入力に対して接頭辞、接尾辞、または部分文字列をリテラルとして照合するには、`starts_with`、`ends_with`、または `contains` を使用します。これらは `%`、`_`、`\` を自動的にエスケープします。

<!-- When case matters (for coupon codes, for example), use `like_case_sensitive`. It distinguishes `SUMMER25` from `summer25` on every database regardless of the column's collation: -->
大文字と小文字の区別が必要な場合（たとえばクーポンコード）は、`like_case_sensitive` を使用します。カラムの照合順序に関係なく、すべてのデータベースで `SUMMER25` と `summer25` を区別します。

```rust
db::table("coupons").filter(col("code").like_case_sensitive("SUMMER%"));
```

<!-- On SQLite, its pattern must be a value (like a string) rather than another column. -->
SQLite では、そのパターンは別のカラムではなく、文字列などの値である必要があります。

<!-- `is_null` and `is_not_null` check for `NULL` and `NOT NULL`. Comparing with `None` (an `Option` field, for example) also writes `is null`: -->
`is_null` と `is_not_null` は、`NULL` と `NOT NULL` をチェックします。`None`（たとえば `Option` フィールド）との比較でも `is null` が出力されます。

```rust
db::table("users").filter(col("email_verified_at").is_not_null());
```

<!-- In SQL, `col("team_id").ne(2)` leaves out rows where `team_id` is `NULL`. When you want those rows included, use `is_distinct_from`, which treats `NULL` as a value of its own: -->
SQL の `col("team_id").ne(2)` は `team_id` が `NULL` の行を除外します。それらも含めるには `NULL` を独立した値として扱う `is_distinct_from` を使います。

```rust
let team_id: Option<i64> = Some(2);

db::table("users").filter(col("team_id").is_distinct_from(team_id));
```

<!-- For database-specific or custom operators that don't have a dedicated method, such as PostgreSQL's regex operator (`~*`), pass a [`db::raw!`](#raw-expressions) condition to `filter`: -->
PostgreSQL の正規表現演算子（`~*`）など、専用メソッドがないデータベース固有や独自の演算子は、[`db::raw!`](#raw-expressions) の条件として `filter` に渡します。

```rust
db::table("users").filter(db::raw!("email ~* {pattern}"));
```

<a name="combining-conditions"></a>
<!-- ### Combining conditions -->
### Combining conditions

<!-- Combine conditions with `&` for `and`, `|` for `or`, and `!` for `not`. Operator precedence matches SQL, so `a & b | c` evaluates as `(a and b) or c`, and you may wrap sub-expressions in parentheses to group conditions explicitly: -->
条件は `and` に `&`、`or` に `|`、`not` に `!` を使って結合します。優先順位は SQL と同じなので `a & b | c` は `(a and b) or c` と評価されます。部分式を括弧で囲んで明示的にグループ化することもできます。

```rust
use laravel::time::Timestamp;

let since: Timestamp = "2026-10-01T00:00:00Z".parse()?;

let posts = db::table("posts")
    .filter(col("published").eq(true))
    .filter(
        col("status").eq("featured")
            | (col("votes").ge(50) & col("created_at").gt(since)),
    );
```

```sql
select * from "posts"
where "published" = $1
  and ("status" = $2 or ("votes" >= $3 and "created_at" > $4))
```

<!-- Multiple `filter` calls are combined with `and`, and each call is wrapped in its own parentheses in the generated SQL. Because each call is isolated this way, an `or` (`|`) inside one `filter` call will never bypass constraints added by another `filter` call. -->
複数の `filter` 呼び出しは `and` で結合され、生成 SQL では各呼び出しが個別の括弧で囲まれます。そのため、一つの `filter` 内の `or`（`|`）が別の `filter` の条件を迂回することはありません。

<!-- A condition is a value, so you may name it, pass it to a function, and build it in a loop. To match any condition in a list, use `db::any`. To match every condition, use `db::all`. -->
条件は値なので、名前を付けたり、関数に渡したり、ループ内で組み立てたりできます。リスト内のいずれかの条件に一致させるには、`db::any`を使用します。すべての条件に一致させるには、`db::all`を使用します。

<!-- On a search form, you usually want to skip fields the user left blank. `eq_if_some` and `contains_if_some` apply `eq` and `contains` only when you supply a value. For `None`, they return `None`, which `filter` skips. -->
検索フォームでは通常、ユーザーが空欄のままにしたフィールドをスキップします。`eq_if_some`と`contains_if_some`は、値が指定された場合にのみ、それぞれ`eq`と`contains`を適用します。`None`の場合は`None`を返し、`filter`はそれをスキップします。

<!-- For example, this handler reads its filters from the [query string](requests.md#query-string-input). A request to `/users?role=admin&name=Taylor` finds admins whose names contain "Taylor". If you supply both a name and an email address, `db::any_present` joins those conditions with `or`. If you supply neither, Laravel filters only by role: -->
たとえば、このハンドラは[query string](requests.md#query-string-input)からフィルタを読み取ります。`/users?role=admin&name=Taylor`へのリクエストは、名前に「Taylor」を含む管理者を検索します。名前とメールアドレスの両方を指定すると、`db::any_present`はそれらの条件を`or`で結合します。どちらも指定しない場合、Laravelはロールのみでフィルタリングします：

```rust
use laravel::db::{self, col};
use laravel::prelude::*;

#[laravel::query]
pub struct UserSearch {
    role: Option<String>,
    name: Option<String>,
    email: Option<String>,
}

pub async fn index(
    Query(search): Query<UserSearch>,
) -> laravel::Result<Json<Vec<User>>> {
    let users = db::table("users")
        .filter(col("role").eq_if_some(search.role))
        .filter(db::any_present([
            col("name").contains_if_some(search.name),
            col("email").contains_if_some(search.email),
        ]))
        .get()
        .await?;

    Ok(Json(users))
}
```

<!-- An empty search form shows everyone. In contrast, `db::any` with no conditions matches no rows. `db::all` with no conditions matches every row. -->
空の検索フォームでは全員が表示されます。これに対し、条件のない`db::any`はいずれの行にも一致しません。条件のない`db::all`はすべての行に一致します。

<a name="lists-and-ranges"></a>
<!-- ### Lists and ranges -->
### Lists and ranges

<!-- `is_in` and `is_not_in` take an array, a `Vec`, a slice, or a reference to one. An empty `is_in` list matches no rows, and an empty `is_not_in` list matches every row: -->
`is_in` と `is_not_in` は配列、`Vec`、スライス、またはそれらの参照を受け取ります。空の `is_in` はどの行にも一致せず、空の `is_not_in` はすべての行に一致します。

```rust
let ids = vec![3, 7, 42];

db::table("users").filter(col("id").is_in(&ids));
db::table("posts").filter(col("status").is_not_in(["draft", "archived"]));
```

<!-- `between` takes an inclusive range. Its bounds may be values or columns: -->
`between` は両端を含む範囲を受け取ります。境界には値またはカラムを使えます。

```rust
db::table("users").filter(col("votes").between(1, 100));
db::table("patients").filter(col("weight").between(col("min_weight"), col("max_weight")));
```

<a name="subqueries-and-exists"></a>
<!-- ### Subqueries and exists -->
### Subqueries and exists

<!-- You may pass another query directly into `is_in` to filter against a subquery's results, or pass a scalar subquery anywhere a comparison expects a value: -->
別のクエリを `is_in` へ直接渡してサブクエリの結果で絞り込んだり、比較が値を受け取る場所にスカラーサブクエリを渡したりできます。

```rust
let user_id = 42;

let following = db::table("follows")
    .select(["followed_id"])
    .filter(col("follower_id").eq(user_id));

let feed = db::table("posts").filter(col("user_id").is_in(following));

let largest = db::table("orders").select([col("total").max()]);

let biggest_orders = db::table("orders").filter(col("total").eq(largest));
```

<!-- When you want to put a subquery or a plain value on the left side of a comparison, wrap it in `db::expr`. For example, this query retrieves all users whose plan is named `"Pro"`: -->
比較の左辺にサブクエリや通常の値を置くには `db::expr` で囲みます。例えば次のクエリは、プラン名が `"Pro"` のすべてのユーザーを取得します。

```rust
let plan = db::table("plans")
    .select(["name"])
    .filter(col("plans.id").eq(col("users.plan_id")));

let pro_users = db::table("users").filter(db::expr(plan).eq("Pro"));
```

<!-- To select a subquery's value as a column, give it a name with `alias`. For example, this query selects each user's name along with their total number of posts as `posts_count`: -->
サブクエリの値をカラムとして選択するには `alias` で名前を付けます。例えば次のクエリは各ユーザーの名前と、投稿の総数を `posts_count` として選択します。

```rust
let posts = db::table("posts")
    .select([col("*").count()])
    .filter(col("posts.user_id").eq(col("users.id")));

let users = db::table("users").select(("name", posts.alias("posts_count")));
```

<!-- If you want to keep all of the table's columns and append the subquery as an extra column, pass the subquery to `add_select`: -->
テーブルの全カラムを保持しながらサブクエリを追加するには、`add_select` にサブクエリを渡します。

```rust
let users = db::table("users").add_select([posts.alias("posts_count")]);
```

<!-- To sort rows by a subquery's value, call `asc` or `desc` on the subquery inside `order_by`. For example, this query lists users by their most recent login, starting with the user who logged in last: -->
サブクエリの値で並べ替えるには、`order_by` 内でその `asc` または `desc` を呼び出します。例えば次のクエリは、最後にログインしたユーザーから順に並べます。

```rust
let last_login = db::table("logins")
    .select([col("created_at").max()])
    .filter(col("logins.user_id").eq(col("users.id")));

let users = db::table("users").order_by(last_login.desc());
```

<!-- `db::exists` matches rows for which a subquery returns at least one row, and you may reference the outer query's columns with `col`. For example, this query retrieves every user who has placed at least one order: -->
`db::exists` はサブクエリが 1 行以上を返す行に一致し、`col` で外側のクエリのカラムを参照できます。例えば次のクエリは、一度以上注文したすべてのユーザーを取得します。

```rust
let customers = db::table("users")
    .filter(db::exists(db::table("orders").filter(col("orders.user_id").eq(col("users.id")))));
```

<a name="json-columns"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- Use `->` in a column name to read inside a JSON column, and `[n]` for an array element: -->
カラム名の `->` で JSON 内部を、`[n]` で配列の要素を読み取ります。

```rust
db::table("users").filter(col("options->language").eq("en"));
db::table("users").filter(col("options->languages[0]").eq("en"));
db::table("users").filter(col("options->notifications->mentions").eq(true));
```

<!-- Compare with the type the document holds: a number for a JSON number, and a string for a JSON string. On SQLite, `col("options->size").eq("3")` doesn't match `{"size": 3}`. -->
JSON の数値には数値、文字列には文字列というように、文書内の型に合わせて比較します。SQLite では `col("options->size").eq("3")` は `{"size": 3}` に一致しません。

<!-- You may also query JSON arrays and object keys using `json_contains`, `json_has_key`, and `json_length`. Like other conditions, `json_contains` and `json_has_key` may be negated with `!`: -->
`json_contains`、`json_has_key`、`json_length` で JSON 配列やオブジェクトのキーも検索できます。他の条件と同じく、`json_contains` と `json_has_key` は `!` で否定できます。

```rust
db::table("users").filter(col("options->languages").json_contains("en"));
db::table("users").filter(col("options->languages").json_contains(["en", "de"]));
db::table("users").filter(!col("options->theme").json_has_key());
db::table("users").filter(col("options->languages").json_length().gt(1));
```

<!-- On PostgreSQL, MySQL, and MariaDB, `json_contains` can also match partial JSON objects, like `col("options").json_contains(json!({ "theme": "dark" }))`. SQLite supports only single values and arrays of values, so passing a JSON object returns an error. -->
PostgreSQL、MySQL、MariaDBでは、`json_contains`を使用して、`col("options").json_contains(json!({ "theme": "dark" }))`のようにJSONオブジェクトの一部分にもマッチさせることができます。SQLiteは単一の値と値の配列のみをサポートするため、JSONオブジェクトを渡すとエラーが返されます。

<!-- A selected JSON path decodes into a `String` when it holds text. PostgreSQL, MySQL, and MariaDB return extracted JSON numbers and booleans as text, whereas SQLite returns them as numbers (`1` or `0` for booleans), so compare non-text JSON values in a condition rather than selecting them directly. A JSON `null` reads as `NULL` on every database, so it decodes into `None` and matches `is_null`, not the text `"null"`. On MySQL and MariaDB, these reads don't use a functional index on `json_unquote(json_extract(..))`, so to index a JSON path, add an indexed generated column and filter on that column. -->
選択したJSONパスにテキストが含まれている場合、その値は`String`にデコードされます。PostgreSQL、MySQL、MariaDBは抽出したJSONの数値と真偽値をテキストとして返しますが、SQLiteは数値として返します（真偽値の場合は`1`または`0`）。そのため、テキスト以外のJSON値は直接選択せず、条件で比較してください。JSONの`null`はどのデータベースでも`NULL`として読み取られるため、`None`にデコードされ、テキストの`"null"`ではなく`is_null`にマッチします。MySQLとMariaDBでは、これらの読み取りに`json_unquote(json_extract(..))`の関数インデックスは使用されません。そのため、JSONパスにインデックスを付けるには、インデックス付きの生成カラムを追加し、そのカラムで絞り込んでください。

<a name="dates"></a>
<!-- ### Dates -->
### Dates

<!-- You may extract part of a date or timestamp column using `date`, `time`, `year`, `month`, or `day` to filter or select by that component: -->
`date`、`time`、`year`、`month`、`day` で日付やタイムスタンプの一部を取り出し、その要素で絞り込みや選択ができます。

```rust
use laravel::time::civil::Date;

let halloween: Date = "2026-10-31".parse()?;

db::table("orders").filter(col("created_at").date().eq(halloween));
db::table("orders").filter(col("created_at").year().eq(2026));
```

<!-- Many date conditions compare with the current time, like overdue invoices or orders placed today. `is_past` and `is_future` compare a column with `laravel::now()`. `is_today`, `is_before_today`, and `is_after_today` compare its date with today's date: -->
多くの日付条件では、支払期限を過ぎた請求書や今日行われた注文のように、現在の時刻との比較を行います。`is_past` と `is_future` はカラムを `laravel::now()` と比較します。`is_today`、`is_before_today`、`is_after_today` は、その日付を今日の日付と比較します。

```rust
db::table("invoices").filter(col("due_at").is_past() & col("paid_at").is_null());
db::table("orders").filter(col("created_at").is_today());
db::table("events").filter(col("starts_at").is_after_today());
```

<!-- Negate a condition with `!` to include the present: `!col("starts_at").is_future()` matches events that start now or earlier, and `!col("due_at").is_before_today()` matches invoices due today or later. Rows with a `NULL` value in the date column are excluded even when the condition is negated. -->
現在も含めるには `!` で条件を否定します。`!col("starts_at").is_future()` は現在以前に開始するイベント、`!col("due_at").is_before_today()` は今日以降が期限の請求書に一致します。日付カラムが `NULL` の行は、否定した場合も除外されます。

<!-- These helpers evaluate against Laravel's application clock in UTC when the condition is built. When you need "today" in a specific user's timezone, query the range between the start and end of their day instead: -->
これらのヘルパは条件の構築時に、Laravel のアプリケーション時計の UTC 時刻で評価します。特定ユーザーのタイムゾーンでの「今日」が必要なら、その日の始まりと終わりの範囲で問い合わせてください。

```rust
use laravel::time::{Dates, ToSpan};

let start = laravel::now().in_tz("America/Chicago")?.start_of_day()?;
let end = start.plus(1.day());

db::table("orders").filter(col("created_at").ge(&start) & col("created_at").lt(&end));
```

<a name="full-text-search"></a>
<!-- ### Full-text search -->
### Full-text search

<!-- A `like` condition gets slow on large text columns and can't rank its matches. For a search box over articles or posts, use a full-text search instead. `db::search(columns, terms)` is a condition that matches rows whose columns contain the search terms as words, not as an exact substring. It runs on PostgreSQL, MySQL, and MariaDB. Filtering by a search does not sort the results, so pass the same search to `order_by` if you want the most relevant matches first: -->
`like` は大きなテキストカラムでは遅く、一致結果の順位も付けられません。記事や投稿の検索には全文検索を使います。`db::search(columns, terms)` は正確な部分文字列ではなく単語として検索語を含む行に一致する条件です。PostgreSQL、MySQL、MariaDB で動作します。検索で絞り込んでも並べ替えはされないため、関連度順にするには同じ検索を `order_by` へ渡してください。

```rust
let search = db::search(["title", "body"], "query builder");

let articles = db::table("articles").filter(search.clone()).order_by(search).limit(10);
```

<!-- The columns need a full-text index on exactly the searched columns. Create it in a migration with [`table.full_text`](schema.md#creating-indexes), for example `table.full_text(["title", "body"])`. -->
カラムには、検索対象のカラムと完全に一致するカラム構成の全文インデックスが必要です。マイグレーションで [`table.full_text`](schema.md#creating-indexes) を使用して作成します。たとえば、`table.full_text(["title", "body"])` のように指定します。

<!-- You can customize how the database parses search terms by chaining a variety of methods on `db::search`: -->
`db::search` にさまざまなメソッドをチェーンすることで、データベースが検索語を解析する方法をカスタマイズできます:

```rust
let search = db::search(["title", "body"], "\"query builder\" -legacy")
    .language("english")
    .websearch();

let articles = db::table("articles")
    .select(("title", search.relevance().alias("score")))
    .filter(search.clone())
    .order_by(search)
    .limit(10);
```

<!--
| Method | Database | Description |
| --- | --- | --- |
| `websearch()` | PostgreSQL | Search engine syntax: quotes for a phrase, `or`, and `-` to exclude a word |
| `phrase()` | PostgreSQL | Match the words next to each other, in order |
| `language(name)` | PostgreSQL | Set the text search configuration (`english` by default) |
| `boolean()` | MySQL, MariaDB | Boolean mode: `+` before a required word, `-` before an excluded one, and `*` after a prefix |
| `expanded()` | MySQL, MariaDB | Expand the search with words from the best matches |
| `relevance()` | PostgreSQL, MySQL, MariaDB | Return the relevance score as an expression you may select |
-->
| メソッド | データベース | 説明 |
| --- | --- | --- |
| `websearch()` | PostgreSQL | 検索エンジンの構文：フレーズには引用符、`or`、単語の除外には`-`を使用 |
| `phrase()` | PostgreSQL | 単語が順番どおりに隣接している場合に一致 |
| `language(name)` | PostgreSQL | テキスト検索設定を指定する（デフォルトは`english`） |
| `boolean()` | MySQL, MariaDB | ブールモード: 必須の単語の前に `+`、除外する単語の前に `-`、接頭辞の後に `*` を付ける |
| `expanded()` | MySQL, MariaDB | 最も一致度の高い結果に含まれる単語で検索を拡張する |
| `relevance()` | PostgreSQL, MySQL, MariaDB | 関連度スコアを選択可能な式として返す |

<!-- A query that uses another database's method fails when it runs. PostgreSQL stems words, so "running" finds "run". MySQL doesn't, so search for `run*` with `boolean()` to match word beginnings. -->
別のデータベース用のメソッドを使用するクエリは、実行時に失敗します。PostgreSQL は単語の語幹処理を行うため、"running" で "run" が見つかります。MySQL は語幹処理を行わないため、単語の先頭部分に一致させるには、`boolean()` を使用して `run*` を検索してください。

<!--
> [!WARNING]
> MySQL's `boolean()` mode fails with a syntax error on ordinary input like `taylor@example.com` or `C++`. Use it only for terms your application writes. For text from a search box, use the default mode on MySQL, or `websearch()` on PostgreSQL.
-->
> [!WARNING]
> MySQL の `boolean()` モードは、`taylor@example.com` や `C++` のような一般的な入力で構文エラーが発生し、失敗します。アプリケーションが生成する検索語にのみ使用してください。検索ボックスからのテキストには、MySQL ではデフォルトのモード、PostgreSQL では `websearch()` を使用してください。

<a name="vector-similarity"></a>
<!-- ### Vector similarity -->
### Vector similarity

<!-- Vector search finds rows by meaning rather than exact word matches. Store a vector embedding for each row and query for the rows closest to a target embedding. Vector queries run on PostgreSQL with the [pgvector](https://github.com/pgvector/pgvector) extension and on MariaDB 11.7 or later. -->
ベクトル検索は、単語の完全一致ではなく意味に基づいて行を検索します。各行のベクトル埋め込みを保存し、対象の埋め込みに最も近い行をクエリします。ベクトルクエリは、[pgvector](https://github.com/pgvector/pgvector)拡張機能を使用したPostgreSQLと、MariaDB 11.7以降で実行できます。

<!-- With the [AI SDK](ai.md#querying-embeddings) (`ai` feature) enabled, you can pass a plain string directly to `db::vector` when inserting rows, and Laravel generates the embedding automatically before running the query: -->
[AI SDK](ai.md#querying-embeddings)（`ai`機能）を有効にすると、行を挿入する際に通常の文字列を`db::vector`に直接渡すことができ、Laravelはクエリを実行する前に埋め込みを自動的に生成します:

```rust
use laravel::db::{self, values};

db::table("documents")
    .insert(values! {
        title: "Napa Valley Guide",
        embedding: db::vector("Napa Valley has great wine."),
    })
    .await?;
```

<!-- `similar_to(column, embedding, min_similarity)` filters to rows whose similarity to the target is at least `min_similarity`, ordering the closest matches first. Cosine similarity ranges from -1 to 1, where vectors pointing in the same direction score 1, perpendicular vectors score 0, and opposite vectors score -1. Passing a plain string generates and caches the search embedding automatically: -->
`similar_to(column, embedding, min_similarity)`は、対象との類似度が`min_similarity`以上の行に絞り込み、最も近いものから順に並べます。コサイン類似度の範囲は-1から1で、同じ方向を向くベクトルのスコアは1、直交するベクトルは0、反対方向のベクトルは-1です。通常の文字列を渡すと、検索用の埋め込みが自動的に生成され、キャッシュされます:

```rust
#[derive(db::FromRow)]
pub struct Document {
    id: i64,
    title: String,
}

let documents: Vec<Document> = db::table("documents")
    .similar_to("embedding", "best wineries in Napa Valley", 0.4)
    .limit(10)
    .get()
    .await?;
```

<!-- If you already have an embedding vector (such as an `ai::Embedding`, `Vec<f32>`, `&[f32]`, or a `db::Vector` read back from another row), pass it directly to `db::vector` or `similar_to` instead: -->
すでに埋め込みベクトル（`ai::Embedding`、`Vec<f32>`、`&[f32]`、または別の行から読み出した`db::Vector`など）がある場合は、代わりにそれを`db::vector`または`similar_to`に直接渡します:

```rust
let embedding: Vec<f32> = vec![0.12, -0.53, 0.88];

let documents: Vec<Document> = db::table("documents")
    .similar_to("embedding", &embedding, 0.4)
    .limit(10)
    .get()
    .await?;
```

<!-- The embedding you search with must have as many dimensions as the column. For more control, `col("embedding").cosine_distance(...)` accepts either a string or a vector and returns an expression you may select, filter, and order by. To learn more about generating, caching, and querying embeddings, check out the [AI SDK guide](ai.md#querying-embeddings). -->
検索に使用する埋め込みの次元数は、カラムの次元数と同じでなければなりません。より細かく制御するには、`col("embedding").cosine_distance(...)`に文字列またはベクトルを渡します。選択、フィルタリング、並べ替えに使用できる式が返されます。埋め込みの生成、キャッシュ、クエリについて詳しくは、[AI SDK guide](ai.md#querying-embeddings)を参照してください。

<a name="ordering-grouping-limit-and-offset"></a>
<!-- ## Ordering, grouping, limit, and offset -->
## Ordering, grouping, limit, and offset

<!-- The `order_by` method sorts query results by a given column. Passing a column name sorts in ascending order, or you may pass a `col` expression with `.asc()` or `.desc()` to choose the direction. You may chain multiple `order_by` calls to sort by more than one column: -->
`order_by` は指定したカラムで結果を並べ替えます。名前だけなら昇順で、`col` 式の `.asc()` または `.desc()` で方向を選べます。複数の `order_by` を連結すると複数カラムで並べ替えられます。

```rust
db::table("users").order_by(col("created_at").desc()).order_by("name");
```

<!-- `latest` and `oldest` sort by a date column, newest or oldest first, which covers most feeds and activity logs: -->
`latest` と `oldest` は日付カラムで新しい順または古い順に並べ替えます。これで、ほとんどのフィードやアクティビティログに対応できます:

```rust
db::table("logins").latest("created_at").limit(10);
```

<!-- Like `order_by`, `latest` and `oldest` also accept column expressions and raw SQL. For example, you might sort forum threads by their most recent reply, falling back to `created_at` when a thread has no replies yet: -->
`order_by` と同じく `latest` と `oldest` はカラム式と生の SQL も受け取ります。例えばフォーラムのスレッドを最新返信順に並べ、返信がなければ `created_at` を使えます。

```rust
db::table("threads").latest(db::raw!("coalesce(last_reply_at, created_at)"));
```

<!-- To sort rows by a list of values in an order you choose, such as ticket statuses in the order your support team works through them, use `in_order_of`. Rows whose value isn't in the list come last. The values may be strings, numbers, or enums that derive `Enum`: -->
サポートチームの処理順に合わせたチケット状態など、指定した値の一覧順に並べるには `in_order_of` を使います。一覧にない値は最後になります。値には文字列、数値、`Enum` を派生する列挙型を使えます。

```rust
db::table("tickets").in_order_of("status", ["escalated", "open", "pending"]).order_by("id");
```

<!-- You may use `db::random()` to sort rows in random order: -->
`db::random()` で行をランダムに並べ替えられます。

```rust
let quote: Option<String> = db::table("quotes").order_by(db::random()).value("body").await?;
```

<!-- To remove any existing `order_by` clauses from a query and optionally apply a new ordering, call `unordered`: -->
既存の `order_by` 句をすべて除去し、必要に応じて新しい並び順を適用するには `unordered` を呼び出します。

```rust
let query = db::table("users").order_by("name");

let unordered_users: Vec<User> = query.clone().unordered().get().await?;
let reordered_users: Vec<User> = query.unordered().order_by("email").get().await?;
```

<!-- The `group_by` and `having` methods may be used to group query results and filter the resulting groups. Repeat the aggregate expression in `having` rather than referencing its alias, because PostgreSQL does not allow column aliases in `HAVING` clauses: -->
`group_by` と `having` で結果をグループ化し、グループを絞り込めます。PostgreSQL は `HAVING` でカラムの別名を許可しないため、`having` では別名でなく集計式を再度記述してください。

```rust
let busy_days = db::table("orders")
    .select((col("created_at").date().alias("day"), col("*").count().alias("orders")))
    .group_by([col("created_at").date()])
    .having(col("*").count().gt(100));
```

<!-- You may use `limit` and `offset` to restrict how many rows are returned or skip a given number of rows. The `for_page(page, per_page)` method sets both at once using 1-based page numbers: -->
`limit` と `offset` で返す行数を制限したり、指定した数の行をスキップできます。`for_page(page, per_page)` は 1 始まりのページ番号で両方をまとめて設定します。

```rust
db::table("users").order_by("id").for_page(3, 15); // limit 15 offset 30
```

<!-- To read the current page from the request and generate pagination links automatically, use `paginate` instead. To learn more, check out the [Pagination](pagination.md) guide. -->
リクエストから現在のページを読み、ページネーションリンクを自動生成するには `paginate` を使います。詳しくは [Pagination](pagination.md) ガイドを参照してください。

<!-- To remove a limit or offset that a query already has, such as one set by a shared helper, call `without_limit` or `without_offset`: -->
共有ヘルパで設定されたものなど、クエリにすでに設定されている制限またはオフセットを削除するには、`without_limit`または`without_offset`を呼び出します:

```rust
let page = db::table("users").order_by("id").for_page(3, 15);

let every_user = page.without_limit().without_offset();
```

<a name="conditional-clauses"></a>
<!-- ## Conditional clauses -->
## Conditional clauses

<!-- Sometimes you may want query clauses to apply only when a condition is met, like filtering by an optional parameter from an incoming request. Use `when` to apply clauses when a boolean is true, and `when_some` to apply them when an `Option` contains a value: -->
受信したリクエストの任意のパラメーターで絞り込む場合など、条件を満たす場合にのみクエリの句を適用したいことがあります。真偽値が true の場合に句を適用するには `when` を、`Option` に値が含まれている場合に適用するには `when_some` を使用します。

```rust
let only_verified = true;
let per_page: Option<u64> = Some(25);

let users = db::table("users")
    .when(only_verified, |query| query.filter(!col("email_verified_at").is_null()))
    .when_some(per_page, |query, per_page| query.limit(per_page));
```

<!-- When several queries share the same constraints, extract them into a helper function that accepts and returns a `db::Builder`: -->
複数のクエリが同じ条件を共有する場合、`db::Builder` を受け取り返すヘルパ関数へ抽出します。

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

<!-- You may join other tables to your query using `join`, `left_join`, and `right_join`. Each method accepts a table name (with an optional alias) and a join condition built with the same condition API as `filter`. For example, this query joins orders with their users and any approved refunds: -->
`join`、`left_join`、`right_join` で他のテーブルを結合できます。各メソッドは任意の別名を伴うテーブル名と、`filter` と同じ API で作った結合条件を受け取ります。例えば次のクエリは注文にユーザーと承認済み返金を結合します。

```rust
let lines = db::table("orders as o")
    .join("users as u", col("u.id").eq(col("o.user_id")))
    .left_join(
        "refunds as r",
        col("r.order_id").eq(col("o.id")) & col("r.status").eq("approved"),
    )
    .select(["o.id", "u.email", "r.amount as refunded"]);
```

<!-- For a Cartesian product with no join condition, use `cross_join`: -->
結合条件のない直積には `cross_join` を使います。

```rust
let variants = db::table("sizes").cross_join("colors");
```

<!-- You may also join against a subquery by giving it an alias with `db::sub`. For example, this query joins each user with the timestamp of their most recent post: -->
`db::sub` で別名を付ければサブクエリとも結合できます。例えば次のクエリは、各ユーザーに最新投稿のタイムスタンプを結合します。

```rust
let latest = db::table("posts")
    .select(("user_id", col("created_at").max().alias("last_posted_at")))
    .group_by(["user_id"]);

let authors = db::table("users")
    .join(db::sub(latest, "latest"), col("latest.user_id").eq(col("users.id")))
    .select(["users.name", "latest.last_posted_at"]);
```

<!-- You may also pass `db::sub` to `db::table` to query directly from a derived table. -->
`db::sub` を `db::table` へ渡して、派生テーブルから直接問い合わせることもできます。

<a name="unions"></a>
<!-- ## Unions -->
## Unions

<!-- You may combine the results of two or more queries using `db::union` (which removes duplicate rows) or `db::union_all` (which keeps all rows). Any clauses you chain onto the union (`order_by`, `limit`, or `filter`, for example) apply to the combined result set: -->
`db::union`（重複する行を削除）または `db::union_all`（すべての行を保持）を使用して、2 つ以上のクエリの結果を結合できます。union にチェーンした句（たとえば、`order_by`、`limit`、`filter`）は、結合された結果セットに適用されます。

```rust
use laravel::db::{self, col};

let no_first_name = db::table("users").filter(col("first_name").is_null());
let no_last_name = db::table("users").filter(col("last_name").is_null());

let users = db::union([no_first_name, no_last_name]).order_by("id");
```

<!-- Each query in the union may define its own ordering and limit. For example, this query returns the three largest orders alongside the three smallest: -->
union 内の各クエリは独自の並び順や件数制限を定義できます。例えば次のクエリは、最大の注文 3 件と最小の注文 3 件を一緒に返します。

```rust
let largest = db::table("orders").order_by(col("total").desc()).limit(3);
let smallest = db::table("orders").order_by("total").limit(3);

let extremes = db::union_all([largest, smallest]);
```

<!-- The queries must select the same number of columns. When you combine model queries (`db::union([Post::query().filter(..), Post::query().filter(..)])`), the union returns models. -->
各クエリで選択する列の数は同じである必要があります。モデルクエリ（`db::union([Post::query().filter(..), Post::query().filter(..)])`）を結合すると、union はモデルを返します。

<a name="raw-expressions"></a>
<!-- ## Raw expressions -->
## Raw expressions

<!-- Sometimes you may need to insert a SQL expression that the query builder does not directly model, such as a window function or custom arithmetic. Use `db::raw!` to embed raw SQL while binding Rust variables safely with `{name}` (or spreading a list with `{...name}`), like [`db::query!`](database.md#captured-bindings). You may pass a raw expression wherever the builder expects a condition, value, selected column, ordering, or table: -->
ウィンドウ関数や独自計算など、ビルダが直接表現できない SQL 式が必要な場合があります。`db::raw!` を使うと、[`db::query!`](database.md#captured-bindings) と同様に `{name}` で Rust の変数を安全にバインドし、`{...name}` で一覧を展開しながら生の SQL を埋め込めます。条件、値、選択カラム、並び順、テーブルを受け取る場所に渡せます。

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

<!-- Raw orderings sort in ascending order by default, so chain `.desc()` on `db::raw!` instead of writing `DESC` inside the SQL string. -->
生の並び順はデフォルトで昇順のため、SQL 文字列に `DESC` を書かず、`db::raw!` に `.desc()` を連結してください。

<!-- You may combine `db::raw!` conditions with other conditions using `&`, `|`, and `!`. For example, this query retrieves popular posts that are not drafts: -->
`db::raw!` の条件は `&`、`|`、`!` で他の条件と結合できます。例えば次のクエリは下書きではない人気投稿を取得します。

```rust
let views = 1000;

let popular = db::table("posts").filter(db::raw!("views > {views}") & col("draft").eq(false));
```

<a name="capturing-expressions"></a>
<!-- ### Capturing expressions -->
### Capturing expressions

<!-- When you write a reusable helper for a database-specific function or operator, such as a PostGIS spatial check or a PostgreSQL `ltree` operator, you don't want to hard-code column names into the SQL string. Captures in `db::raw!` accept query expressions such as columns, conditions, subqueries, and other raw fragments in addition to bound values. -->
PostGISの空間チェックやPostgreSQLの`ltree`演算子など、データベース固有の関数や演算子に対する再利用可能なヘルパを書く場合、SQL文字列にカラム名をハードコードすることは避けたいものです。`db::raw!`のキャプチャは、バインドされた値に加えて、カラム、条件、サブクエリ、その他の生の断片などのクエリ式を受け入れます。

<!-- Accept `impl db::IntoExpr` in your helper, convert each argument with `into_expr()`, and embed it in `db::raw!`. Laravel quotes column identifiers, binds values as parameters, and updates table aliases automatically, whether you pass `col(...)` or a typed [model](models.md) column: -->
ヘルパで`impl db::IntoExpr`を受け取り、各引数を`into_expr()`で変換して、`db::raw!`に埋め込みます。`col(...)`を渡す場合も、型付きの[model](models.md)カラムを渡す場合も、Laravelはカラム識別子を引用符で囲み、値をパラメータとしてバインドし、テーブルのエイリアスを自動的に更新します。

```rust
use laravel::db::{self, Condition, IntoExpr, col};

pub fn intersects(left: impl IntoExpr, right: impl IntoExpr) -> Condition {
    let (left, right) = (left.into_expr(), right.into_expr());

    db::raw!("st_intersects({left}, {right})").into()
}

let nearby = db::table("stores")
    .filter(intersects(col("stores.location"), delivery_zone))
    .get()
    .await?;

let nearby = Store::query()
    .filter(intersects(Store::location, delivery_zone))
    .get()
    .await?;
```

<!-- When you need to construct raw SQL dynamically at runtime, wrap the string in `AssertSqlSafe` after verifying that it contains no untrusted user input. Laravel embeds the string verbatim without parameter bindings: -->
実行時に生のSQLを動的に構築する必要がある場合は、信頼できないユーザー入力が含まれていないことを確認したうえで、文字列を`AssertSqlSafe`でラップしてください。Laravelはパラメータをバインドせずに、文字列をそのまま埋め込みます。

```rust
use laravel::db::AssertSqlSafe;

let latest = true;
let function = if latest { "max" } else { "min" };

db::table("posts").select([
    db::raw!(AssertSqlSafe(format!("{function}(created_at)"))).alias("at"),
]);
```

<a name="inserts"></a>
<!-- ## Inserts -->
## Inserts

<!-- The write methods below operate directly on database tables via `db::table`. If you are working with models, use [`create!`, `insert`, and `upsert`](models.md#creating-models) instead so Laravel checks columns and manages timestamps automatically. -->
以下の書き込みメソッドは `db::table` を通じてテーブルを直接操作します。モデルでは、カラムの検査とタイムスタンプ管理を Laravel が行うよう、[`create!`, `insert`, and `upsert`](models.md#creating-models) を使ってください。

<!-- Use `insert` with the `db::values!` macro to insert a new row into a table. Write each column as a `column: value` pair, using a quoted string key when a column name is not a valid Rust identifier: -->
`insert` と `db::values!` マクロで新しい行を挿入します。各カラムは `column: value` の組で書き、カラム名が Rust の有効な識別子でなければ引用符付き文字列のキーを使います。

```rust
use laravel::db::{self, values};

db::table("users")
    .insert(values! {
        name: "Taylor",
        email: "taylor@example.com",
        votes: 0,
    })
    .await?;
```

<!-- To insert multiple rows in a single statement, pass an array or `Vec` of `values!` rows that all specify the same columns. The `insert` method returns the number of inserted rows: -->
複数行を一文で挿入するには、同じカラムを指定した `values!` 行の配列か `Vec` を渡します。`insert` は挿入した行数を返します。

```rust
db::table("users")
    .insert([
        values! { name: "Taylor", votes: 0 },
        values! { name: "Abigail", votes: 3 },
    ])
    .await?;
```

<!-- When the rows come from a dynamic collection like a `Vec`, map each item into `values!` and collect into a `Vec`: -->
行が `Vec` のような動的なコレクションから取得される場合は、各要素を `values!` にマッピングし、`Vec` に収集します。

```rust
let emails = vec!["taylor@example.com", "abigail@example.com", "jess@example.com"];

let rows: Vec<_> = emails
    .iter()
    .map(|email| values! { email: *email, subscribed: true })
    .collect();

db::table("subscribers").insert(rows).await?;
```

<!-- Because each value is sent as a bound parameter, very large batch inserts can hit your database's parameter limit (65,535 on PostgreSQL and MySQL, and 32,766 on SQLite). For large imports, iterate in chunks (`emails.chunks(1_000)`, for example) and run a separate `insert` for each chunk. -->
各値はバインドパラメータとして送信されるため、非常に大きなバッチ挿入はデータベースのパラメータ数の上限（PostgreSQL と MySQL では 65,535、SQLite では 32,766）に達することがあります。大量のデータをインポートする場合は、チャンク単位で反復処理し（例：`emails.chunks(1_000)`）、チャンクごとに個別の `insert` を実行してください。

<!-- If the table has an auto-incrementing ID, use `insert_get_id` to insert a row and immediately retrieve its generated key, passing the key column name as the second argument (on MySQL, this must be the table's auto-increment column): -->
テーブルに自動インクリメントの ID がある場合は、`insert_get_id` を使用すると、行を挿入して生成されたキーをすぐに取得できます。キーのカラム名を第2引数として渡してください（MySQL では、テーブルの自動インクリメントカラムである必要があります）：

```rust
let id = db::table("users").insert_get_id(values! { name: "Taylor" }, "id").await?;
```

<!-- To skip rows that would violate a unique constraint, use `insert_or_ignore`: -->
一意制約に違反する行をスキップするには `insert_or_ignore` を使います。

```rust
db::table("users")
    .insert_or_ignore([
        values! { id: 1, email: "taylor@example.com" },
        values! { id: 2, email: "abigail@example.com" },
    ])
    .await?;
```

<!--
> [!WARNING]
> `insert_or_ignore` may suppress errors other than duplicate keys. For example, MySQL may substitute a default for an invalid value and insert the row. Use `insert` when invalid input must fail the write.
-->
> [!WARNING]
> `insert_or_ignore` はキーの重複以外のエラーも抑制することがあります。たとえば、MySQL は無効な値をデフォルト値に置き換えて行を挿入することがあります。無効な入力に対して書き込みを失敗させる必要がある場合は、`insert` を使用してください。

<!-- To insert rows directly from the results of another query, use `insert_using`. The target column names are populated in the same order as the subquery's selected columns: -->
別のクエリの結果から直接挿入するには `insert_using` を使います。対象のカラムはサブクエリで選択したカラムと同じ順序で埋められます。

```rust
let inactive = db::table("users").select(["id", "email"]).filter(col("active").eq(false));

db::table("archived_users").insert_using(["user_id", "email"], inactive).await?;
```

<a name="upserts"></a>
<!-- ### Upserts -->
### Upserts

<!-- The `upsert` method inserts rows that do not yet exist and updates matching rows that already do. The first argument provides the rows to insert, the second lists the unique columns that identify existing records, and the third lists the columns to update when a matching row is found: -->
`upsert` は存在しない行を挿入し、すでに一致する行があれば更新します。第 1 引数は挿入する行、第 2 引数は既存レコードを識別する一意カラムの一覧、第 3 引数は一致時に更新するカラムの一覧です。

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

<!-- The identifying columns must have a unique index. When an incoming row conflicts with an existing row on another unique index, `upsert` fails with a unique violation. -->
識別に使用するカラムには一意インデックスが必要です。入力行が別の一意インデックスで既存の行と競合すると、`upsert`は一意制約違反で失敗します。

<!-- When you need to compute updated values from the existing row rather than replacing them outright, pass `values!` as the third argument and reference the incoming values with `db::excluded(column)`. Qualify existing columns with the table name so PostgreSQL can distinguish them from incoming values. For example, this upsert increments a page's view count when the path already exists: -->
単純な置き換えでなく既存行から更新値を計算するには、第 3 引数に `values!` を渡し、`db::excluded(column)` で新しい入力値を参照します。PostgreSQL が入力値と区別できるよう、既存カラムにはテーブル名を付けてください。例えば次の upsert は、パスが存在する場合に閲覧数を加算します。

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

<!-- Use `update` with `db::values!` to modify rows matching your query constraints. It returns the number of affected rows, and each value may be either a literal or a column expression: -->
`update` と `db::values!` でクエリ条件に一致する行を変更します。変更された行数を返し、各値にはリテラルかカラム式を使えます。

```rust
db::table("users")
    .filter(col("id").eq(1))
    .update(values! { votes: col("votes") + 1, name: "Taylor" })
    .await?;
```

<!-- For updating numeric columns like counters or balances, the query builder provides `increment` and `decrement`: -->
カウンターや残高などの数値カラムを更新するために、クエリビルダーは `increment` と `decrement` を提供しています：

```rust
db::table("users").filter(col("id").eq(1)).increment("votes", 5).await?;
```

<!-- To update a single field inside a JSON column without overwriting the rest of the document, use `->` syntax in the column key: -->
ドキュメントの残りの部分を上書きせずにJSONカラム内の単一のフィールドを更新するには、カラムキーで`->`構文を使用します。

```rust
db::table("users").filter(col("id").eq(1)).update(values! { "options->theme": "dark" }).await?;
```

<!-- Table-level updates and deletes cannot include joins, `having`, unions, ordering, or limits. If you need to constrain a write using those clauses, filter by a subquery (`col("id").is_in(db::table(..))`) instead. [Model queries](models.md#deleting-models) wrap the query in a subquery for you automatically, so they support joins, ordering, and limits directly. -->
テーブルレベルの更新と削除には、結合、`having`、ユニオン、並べ替え、件数制限を含めることはできません。これらの句を使用して書き込み対象を制限する必要がある場合は、代わりにサブクエリ（`col("id").is_in(db::table(..))`）で絞り込んでください。[Model queries](models.md#deleting-models) はクエリを自動的にサブクエリでラップするため、結合、並べ替え、件数制限を直接サポートしています。

<a name="update-or-insert"></a>
<!-- ### Update or insert -->
### Update or insert

<!-- If you want to update an existing record or insert it if no matching record exists, use `update_or_insert`. The first `values!` argument defines the attributes used to locate an existing row, and the second provides the values to update or insert: -->
既存レコードを更新し、なければ挿入するには `update_or_insert` を使います。最初の `values!` 引数で既存行を検索する属性を定義し、次の引数で更新または挿入する値を指定します。

```rust
db::table("users")
    .update_or_insert(
        values! { email: "taylor@example.com" },
        values! { name: "Taylor", votes: 2 },
    )
    .await?;
```

<!-- Because `update_or_insert` checks for a matching row before writing, two concurrent requests may both insert. Prefer [`upsert`](#upserts) when you need atomic conflict handling. -->
`update_or_insert` は書き込み前に一致する行を確認するため、同時に実行される2つのリクエストが両方とも挿入を行う可能性があります。アトミックな競合処理が必要な場合は、[`upsert`](#upserts) を優先してください。

<a name="updating-from-another-source"></a>
<!-- ### Updating from another source -->
### Updating from another source

<!-- Sometimes each row needs a different new value, and those values come from another table or query. For example, a store that processes a day of returns at once needs to add a different quantity to each product's stock. Use `update_from` to update every product in one statement. Pass it the source of the values, the condition that pairs its rows with the table's rows, and the values to set: -->
各行に異なる新しい値が必要で、その値が別のテーブルやクエリから取得されることがあります。たとえば、一日分の返品をまとめて処理する店舗では、各商品の在庫にそれぞれ異なる数量を加算する必要があります。`update_from`を使用すると、すべての商品を一つのステートメントで更新できます。値のソース、そのソースの行とテーブルの行を対応付ける条件、設定する値を渡します。

```rust
use laravel::db::{self, col, values};

let returned = db::table("returns")
    .select(("product_id", col("quantity").sum().alias("quantity")))
    .filter(col("processed_at").is_null())
    .group_by(["product_id"]);

db::table("products")
    .update_from(
        db::sub(returned, "returned"),
        col("returned.product_id").eq(col("products.id")),
        values! { stock: col("products.stock") + col("returned.quantity") },
    )
    .await?;
```

<!-- Products without a matching row keep their stock. Because the statement reads two sources, qualify each column you read with its table, as in `products.stock`. The source should have at most one row for each row you update, so group it first when it could have more. Model queries provide `update_from` too, and it sets the model's `updated_at` timestamp. -->
一致する行がない商品の在庫は変わりません。このステートメントは二つのソースを読み取るため、`products.stock`のように、読み取る各カラムをテーブル名で修飾します。ソースには、更新する各行に対して最大一行しか含まれないようにする必要があるため、複数行になる可能性がある場合は、先にグループ化します。モデルクエリでも`update_from`を使用でき、モデルの`updated_at`タイムスタンプが設定されます。

<!-- If the new values are already in your application, such as the counts from a warehouse scan, you may pass them as a raw source instead. On PostgreSQL, `unnest` turns lists into rows: -->
倉庫のスキャンによる数量など、新しい値がすでにアプリケーション内にある場合は、代わりにそれらを生のソースとして渡すこともできます。PostgreSQLでは、`unnest`がリストを行に変換します。

```rust
let ids = vec![1_i64, 2, 3];
let counts = vec![40_i64, 12, 0];

let source = db::raw!(
    "unnest(array[{...ids}]::bigint[], array[{...counts}]::bigint[]) \
     as counted (id, stock)"
);

db::table("products")
    .update_from(
        source,
        col("counted.id").eq(col("products.id")),
        values! { stock: col("counted.stock") },
    )
    .await?;
```

<a name="deletes"></a>
<!-- ## Deletes -->
## Deletes

<!-- Use `delete` to remove rows matching your query constraints; it returns the number of deleted rows. To remove every row from a table and reset its auto-increment counter, call `truncate`: -->
クエリ条件に一致する行を削除するには、削除数を返す `delete` を使います。テーブルの全行を削除して自動増分カウンターもリセットするには `truncate` を呼び出します。

```rust
db::table("users").filter(col("votes").lt(10)).delete().await?;

db::table("sessions").truncate().await?;
```

<!-- `truncate` always empties the whole table, so calling it on a query with a filter, join, `having`, order, limit, or offset returns an error instead of running. Use `delete` to remove only the rows a query matches. -->
`truncate` は常に全行を消すため、フィルター、結合、`having`、並び順、limit、offset を持つクエリで呼ぶと、実行せずエラーを返します。一致する行だけを削除するには `delete` を使ってください。

<!-- On PostgreSQL, `truncate` also truncates tables with foreign keys that reference the target table. On SQLite, Laravel deletes the rows and resets the counter in one transaction, so any guards registered with `before_starting_transaction` apply. -->
PostgreSQL の `truncate` は、対象テーブルを参照する外部キーを持つテーブルも空にします。SQLite では一つのトランザクションで削除とカウンターのリセットを行うため、`before_starting_transaction` で登録したガードが適用されます。

<a name="connections-and-transactions"></a>
<!-- ## Connections and transactions -->
## Connections and transactions

<!-- Queries run against your default database connection unless you select another configured connection with `connection`: -->
`connection` で他の設定済み接続を選ばない限り、デフォルトのデータベース接続で実行されます。

```rust
let signups = db::table("events")
    .connection("reporting")
    .filter(col("kind").eq("signup"))
    .count()
    .await?;
```

<!-- Inside a `db::transaction` callback, every query builder call on that connection automatically runs within the transaction so all statements commit or roll back together: -->
`db::transaction` コールバック内では、その接続でのクエリビルダ呼び出しがすべてトランザクション内で実行され、まとめてコミットまたはロールバックされます。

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

<!-- When a connection is configured with [read and write replicas](database.md#read-and-write-connections), read queries use a replica automatically. To force a specific query to read from the primary writer instead, chain `use_write_connection()` onto the query. -->
[read and write replicas](database.md#read-and-write-connections) が設定されている接続では、読み取りは自動的にレプリカを使います。特定のクエリをプライマリへ向けるには `use_write_connection()` を連結します。

<a name="pessimistic-locking"></a>
<!-- ### Pessimistic locking -->
### Pessimistic locking

<!-- When two concurrent requests read and update the same row, such as an account balance, one write can silently overwrite the other. Inside a transaction, you can prevent race conditions with `lock_for_update` (which blocks other transactions from modifying or locking the selected rows until your transaction ends) or `shared_lock` (which allows other reads while preventing modifications): -->
残高など同じ行を二つのリクエストが同時に読み書きすると、一方の書き込みが他方を気付かず上書きすることがあります。トランザクション内の `lock_for_update` は終了まで他のトランザクションによる変更やロックを防ぎ、`shared_lock` は他の読み取りを許可しながら変更を防ぐことで競合を回避します。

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

<!-- Locking queries always run against the primary writer connection. SQLite does not support row-level locks, but because it permits only one writer at a time, you can safely retry contested transactions with [`db::transaction_with_attempts`](database.md#retrying-concurrency-failures). -->
ロックするクエリは常にプライマリの書き込み接続で実行されます。SQLite は行単位ロックをサポートしませんが、同時に一つの書き込みしか許可しないため、[`db::transaction_with_attempts`](database.md#retrying-concurrency-failures) で競合したトランザクションを安全に再試行できます。

<a name="skipping-or-failing-on-locked-rows"></a>
<!-- #### Skipping or failing on locked rows -->
#### Skipping or failing on locked rows

<!-- By default, a locking query waits until conflicting locks are released. Call `skip_locked()` to omit rows locked by other transactions, which is useful when multiple workers claim jobs from a shared table, or call `no_wait()` to fail immediately when a row is locked. On MySQL, both methods require MySQL 8.0 or later; on MariaDB, `skip_locked` requires MariaDB 10.6 or later: -->
デフォルトでは競合するロックが解除されるまで待ちます。複数ワーカーが共有テーブルからジョブを取得する場合など、他のトランザクションがロック中の行を飛ばすには `skip_locked()` を使います。ロック中なら即座に失敗させるには `no_wait()` を使います。MySQL はどちらも 8.0 以降、MariaDB の `skip_locked` は 10.6 以降が必要です。

```rust
let next: Option<i64> = db::table("exports")
    .filter(col("started_at").is_null())
    .order_by("id")
    .skip_locked()
    .value("id")
    .await?;
```

<a name="locking-specific-tables"></a>
<!-- #### Locking specific tables -->
#### Locking specific tables

<!-- When a query joins other tables, a lock covers the rows of every table it reads. If you only intend to change one of them, call `lock_only` with that table's name or alias, so other transactions may still lock the rest. For example, this query locks an order but not its customer. On MySQL, `lock_only` requires MySQL 8.0 or later, and MariaDB locks the rows of every table regardless: -->
クエリが他のテーブルを結合する場合、ロックは読み取るすべてのテーブルの行に適用されます。そのうち一つだけを変更する場合は、そのテーブルの名前またはエイリアスを指定して`lock_only`を呼び出すと、他のトランザクションは残りのテーブルを引き続きロックできます。たとえば、次のクエリは注文をロックしますが、その顧客はロックしません。MySQLでは、`lock_only`にMySQL 8.0以降が必要です。また、MariaDBではこれにかかわらずすべてのテーブルの行がロックされます。

```rust
let status: Option<String> = db::table("orders as o")
    .join("customers as c", col("c.id").eq(col("o.customer_id")))
    .filter(col("o.id").eq(42) & col("c.active").eq(true))
    .lock_for_update()
    .lock_only(["o"])
    .value("o.status")
    .await?;
```

<a name="non-key-updates"></a>
<!-- #### Non-key updates -->
#### Non-key updates

<!-- On PostgreSQL, `lock_for_update` also makes other transactions wait before they insert a row whose foreign key references the locked row, such as a new order for a locked customer. If you won't change the locked row's key or delete the row, use `lock_for_no_key_update` to let those inserts through. MySQL and MariaDB have no such lock, so there it works like `lock_for_update`: -->
PostgreSQLでは、`lock_for_update`により、ロックされた顧客に対する新しい注文など、外部キーがロックされた行を参照する行を挿入する前にも、他のトランザクションが待機します。ロックされた行のキーを変更せず、行も削除しない場合は、`lock_for_no_key_update`を使用して、それらの挿入を許可します。MySQLとMariaDBにはそのようなロックがないため、そこでは`lock_for_update`と同じように動作します。

```rust
let credit: Option<i64> = db::table("customers")
    .filter(col("id").eq(7))
    .lock_for_no_key_update()
    .value("credit")
    .await?;
```

<a name="debugging"></a>
<!-- ## Debugging -->
## Debugging

<!-- To inspect the SQL and bound parameters a query will send to the database without executing it, call `to_sql`: -->
実行せずに送信予定の SQL とバインドしたパラメータを確認するには `to_sql` を呼び出します。

```rust
let sql = db::table("users").filter(col("votes").gt(100)).to_sql()?;

assert_eq!(sql.text(), r#"select * from "users" where "votes" > $1"#); // On PostgreSQL.
```

<!-- Every executed query is also dispatched to your [query listeners](database.md#query-diagnostics). -->
実行したすべてのクエリは [query listeners](database.md#query-diagnostics) にも送られます。
