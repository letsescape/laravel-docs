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
애플리케이션의 데이터베이스 작업 대부분은 행을 읽고 쓰는 일입니다. 최신 게시물 목록을 가져오고, 사용자의 주문 수를 세고, 여러 레코드를 보관됨으로 표시하는 작업이 여기에 해당합니다. 쿼리 빌더를 사용하면 이러한 쿼리를 Rust 메서드 호출로 작성하고 타입이 지정된 행을 반환받을 수 있습니다. Laravel은 연결된 데이터베이스에 맞는 SQL을 작성하고, 모든 값을 매개변수로 바인딩한 다음 실행합니다. 동일한 쿼리가 PostgreSQL, MySQL, MariaDB, SQLite에서 작동하며, [raw queries](database.md#raw-queries)와 동일한 연결, 읽기 복제본, 트랜잭션을 사용합니다. [Models](models.md)도 이를 기반으로 하므로, 이 페이지의 읽기, 업데이트, 삭제 작업은 모델 쿼리에서도 작동합니다.

<!-- Start a query with `db::table`, add clauses, and finish with a method that runs it. This handler lists the ten most recent active users: -->
`db::table`로 쿼리를 시작하고, 절을 추가한 다음, 쿼리를 실행하는 메서드로 마무리합니다. 이 핸들러는 가장 최근의 활성 사용자 10명 목록을 반환합니다:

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
쿼리는 일반적인 Rust 값입니다. 저장하거나, 함수에서 반환하거나, 복제할 수 있습니다. `get`, `count`, `update` 같은 메서드를 await하기 전까지는 데이터베이스에 아무것도 전달되지 않으며, 쿼리를 실행할 때는 쿼리를 빌리기만 하므로 하나의 쿼리로 행 수를 센 다음 해당 행을 가져올 수 있습니다:

```rust
let active = db::table("users").filter(col("active").eq(true));

let total = active.count().await?;
let users: Vec<User> = active.order_by("id").limit(20).get().await?;
```

<!-- A query maps its rows with [`db::FromRow`](database.md#mapping-rows-to-structs), which every [model](models.md) implements, so a query that selects every column of `users` returns `User` values. When you select only some columns, map them into a struct of your own that derives `db::FromRow`. The examples on the rest of this page use `User` and the imports above. -->
쿼리는 모든 [model](models.md)이 구현하는 [`db::FromRow`](database.md#mapping-rows-to-structs)를 사용하여 행을 매핑하므로, `users`의 모든 열을 선택하는 쿼리는 `User` 값을 반환합니다. 일부 열만 선택할 때는 `db::FromRow`를 파생하는 자체 구조체에 매핑하세요. 이 페이지의 나머지 예제에서는 `User`와 위의 임포트를 사용합니다.

<a name="running-queries"></a>
<!-- ## Running queries -->
## Running queries

<a name="retrieving-rows"></a>
<!-- ### Retrieving rows -->
### Retrieving rows

<!-- `get` maps every row with [`db::FromRow`](database.md#mapping-rows-to-structs), so a query returns structs, or single values when it selects one column: -->
`get`는 [`db::FromRow`](database.md#mapping-rows-to-structs)을 사용하여 모든 행을 매핑하므로, 쿼리는 구조체를 반환하거나 열을 하나만 선택하는 경우 단일 값을 반환합니다:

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
| 메서드 | 반환값 |
| --- | --- |
| `get::<T>()` | 모든 행을 `Vec<T>` 형태로 반환 |
| `first::<T>()` | 첫 번째 행 또는 `None` |
| `find::<T>(id)` | `id` 열의 값이 `id`와 같은 행 또는 `None` |
| `sole::<T>()` | 유일하게 일치하는 행. 일치하는 행이 없으면 `404`로 실패하고, 여러 행이 일치하면 `500`로 실패합니다 |
| `value::<T>(column)` | 첫 번째 행의 한 열 또는 `None` |
| `pluck::<T>(column)` | 모든 행의 한 열을 `Vec<T>` 형태로 반환 |
| `exists()` | 일치하는 행이 있는지 여부 |

<!-- Give the row type with a type annotation or a turbofish, such as `first::<User>()`: -->
타입 어노테이션이나 `first::<User>()` 같은 터보피시 구문으로 행 타입을 지정하세요:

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
행이 없을 때 `404` 응답을 반환하려면 프렐루드의 `or_abort`를 사용하세요:

```rust
pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<User>> {
    let user: User = db::table("users").find(id).await?.or_abort(404)?;

    Ok(Json(user))
}
```

<!-- A tuple maps a row by position, one column per element. Collect pairs into a map to key one column by another: -->
튜플은 위치에 따라 행을 매핑하며, 각 요소는 열 하나에 대응합니다. 한 열을 다른 열의 키로 사용하려면 쌍을 맵으로 수집하세요:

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
`count`는 `u64`를 반환합니다. `min`, `max`, `sum`, `avg`는 열의 집계 값을 반환하며, 일치하는 행이 없으면 `None`를 반환합니다:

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
`avg`는 `f64`로 디코딩됩니다. 정수의 `sum`는 `i64` 또는 `Decimal`로 디코딩되고, 소수의 합계는 `Decimal`로 디코딩됩니다. 고유한 값의 개수를 세려면 `col("user_id").count_distinct()`를 선택하세요.

<a name="chunking-and-streaming"></a>
<!-- ### Chunking and streaming -->
### Chunking and streaming

<!-- When you need to work through thousands of rows, you don't want them all in memory at once. `chunk_by_id` returns a stream of pages of rows, ordered by an integer key. Each page starts after the last key of the previous one, so the loop may update or delete the rows it reads: -->
수천 개의 행을 처리해야 할 때는 모든 행을 한꺼번에 메모리에 올리고 싶지 않을 것입니다. `chunk_by_id`는 정수 키 순서로 정렬된 행 페이지의 스트림을 반환합니다. 각 페이지는 이전 페이지의 마지막 키 다음부터 시작하므로, 루프에서 읽은 행을 수정하거나 삭제할 수 있습니다:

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
쿼리는 키 열을 선택해야 합니다. 키를 가장 큰 값부터 가장 작은 값 순서로 순회하려면 `"id"` 대신 `col("id").desc()`를 전달하세요. `lazy_by_id`는 같은 인수를 받아 한 번에 행 하나씩 제공하며, 쿼리마다 한 페이지씩 가져옵니다:

```rust
let mut newest_first = db::table("users").lazy_by_id::<User>(500, col("id").desc());

while let Some(user) = newest_first.try_next().await? {
    println!("{}: {}", user.id, user.name);
}
```

<!-- `chunk(size)` pages with a limit and an offset instead, so the query needs an `order_by`. Use it only when the loop doesn't change which rows match. `cursor` streams every row of one query and holds its connection until the stream ends. -->
`chunk(size)`는 대신 제한과 오프셋을 사용해 페이지를 나누므로, 쿼리에 `order_by`가 필요합니다. 루프에서 조건에 일치하는 행이 바뀌지 않을 때만 사용하세요. `cursor`는 쿼리 하나의 모든 행을 스트리밍하며, 스트림이 끝날 때까지 연결을 유지합니다.

<a name="select-statements"></a>
<!-- ## Select statements -->
## Select statements

<!-- Without `select`, a query selects every column. `select` takes column names, each with an optional alias, and `add_select` adds to the list. `distinct` removes duplicate rows: -->
`select`이 없으면 쿼리는 모든 열을 선택합니다. `select`은 열 이름을 받으며, 각 이름에는 선택적으로 별칭을 지정할 수 있습니다. `add_select`은 이 목록에 열을 추가합니다. `distinct`은 중복 행을 제거합니다:

```rust
let users = db::table("users")
    .select(["id", "users.name as author"])
    .add_select(["email"])
    .distinct();
```

<!-- An array holds items of one type. To mix names and expressions, pass a tuple: -->
배열에는 한 가지 타입의 항목만 담을 수 있습니다. 이름과 표현식을 함께 사용하려면 튜플을 전달하세요:

```rust
let totals = db::table("orders")
    .select(("user_id", col("total").sum().alias("lifetime_total")))
    .group_by(["user_id"]);
```

<!-- Laravel quotes every table and column name, so a name can never run as SQL. -->
Laravel은 모든 테이블 이름과 열 이름을 따옴표로 감싸므로, 이름이 SQL로 실행되는 일은 절대 없습니다.

<!--
> [!WARNING]
> Quoting stops SQL injection, but a column name from a request can still read data it shouldn't. Ordering by `password`, for example, reveals the order of everyone's password hashes. Check request input against a list of allowed columns before you use it as a name.
-->
> [!WARNING]
> 따옴표로 감싸면 SQL 인젝션을 막을 수 있지만, 요청에서 받은 열 이름으로 여전히 읽어서는 안 되는 데이터를 읽을 수 있습니다. 예를 들어 `password`을 기준으로 정렬하면 모든 사용자의 비밀번호 해시 순서가 드러납니다. 요청 입력을 이름으로 사용하기 전에 허용된 열 목록과 대조하여 확인하세요.

<a name="conditions"></a>
<!-- ## Conditions -->
## Conditions

<a name="comparing-columns-and-values"></a>
<!-- ### Comparing columns and values -->
### Comparing columns and values

<!-- `filter` keeps the rows that meet a condition. Build a condition with `col` and a comparison method: -->
`filter`은 조건을 충족하는 행을 유지합니다. `col`과 비교 메서드로 조건을 만드세요:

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
| 메서드 | SQL |
| --- | --- |
| `eq`, `ne` | `=`, `<>` |
| `lt`, `le`, `gt`, `ge` | `<`, `<=`, `>`, `>=` |
| `like` | `like` 또는 PostgreSQL에서는 `ilike` |
| `is_in` | `in (...)` |
| `is_null` | `is null` |
| `between` | `between ... and ...` |

<!-- The argument of a comparison is a value, so a string there is a bound parameter. To compare two columns, wrap the other column in `col` too: -->
비교의 인수는 값이므로, 여기에 문자열을 넣으면 바인딩된 매개변수가 됩니다. 두 열을 비교하려면 다른 열도 `col`로 감싸세요:

```rust
db::table("posts").filter(col("updated_at").gt(col("created_at")));
```

<!-- `like` matches a pattern, ignoring case with each database's default settings. Comparing with `None`, such as an `Option` field that holds nothing, writes `is null`. -->
`like`는 각 데이터베이스의 기본 설정에서 대소문자를 구분하지 않고 패턴을 매칭합니다. 아무 값도 담고 있지 않은 `Option` 필드처럼 `None`과 비교하면 `is null`를 생성합니다.

<a name="combining-conditions"></a>
<!-- ### Combining conditions -->
### Combining conditions

<!-- Combine conditions with `&` for `and`, `|` for `or`, and `!` for `not`. They group the way SQL does, so `a & b | c` means `(a and b) or c`. Use parentheses to group differently: -->
`and`에는 `&`, `or`에는 `|`, `not`에는 `!`를 사용하여 조건을 조합하세요. SQL과 같은 방식으로 그룹화되므로 `a & b | c`는 `(a and b) or c`를 의미합니다. 다르게 그룹화하려면 괄호를 사용하세요:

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
각 `filter` 호출은 반드시 함께 충족해야 하는 조건을 별도의 괄호로 묶어 추가합니다. 한 호출의 `or`은 다른 호출의 조건을 완화할 수 없으므로, 공유 함수가 나중에 추가하는 필터는 항상 적용됩니다.

<!-- A condition is a value, so you may name it, pass it to a function, and build it in a loop. `db::any` and `db::all` combine a list of conditions, and `filter` skips a `None`. Together they suit a search form whose fields are all optional: -->
조건은 값이므로 이름을 붙이거나 함수에 전달하거나 루프에서 구성할 수 있습니다. `db::any`와 `db::all`는 조건 목록을 조합하고, `filter`는 `None`을 건너뜁니다. 이들을 함께 사용하면 모든 필드가 선택 사항인 검색 폼에 적합합니다:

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
핸들러는 필터링하기 전에 목록이 비어 있는지 확인합니다. 조건이 없는 `db::any`는 어떤 행과도 일치하지 않지만, 빈 검색 폼은 모든 사람을 보여 주어야 하기 때문입니다. 조건이 없는 `db::all`는 모든 행과 일치합니다.

<a name="lists-nulls-and-ranges"></a>
<!-- ### Lists, nulls, and ranges -->
### Lists, nulls, and ranges

<!-- `is_in` takes an array, a `Vec`, a slice, or a reference to one. An empty list matches no rows: -->
`is_in`는 배열, `Vec`, 슬라이스 또는 이들에 대한 참조를 받습니다. 빈 목록은 어떤 행과도 일치하지 않습니다:

```rust
let ids = vec![3, 7, 42];

db::table("users").filter(col("id").is_in(&ids));
db::table("posts").filter(!col("status").is_in(["draft", "archived"]));
```

<!-- `is_null` checks for NULL. Negate it for `is not null`: -->
`is_null`는 NULL인지 확인합니다. `is not null`를 확인하려면 이를 부정하세요:

```rust
db::table("users").filter(!col("email_verified_at").is_null());
```

<!-- In SQL, `col("team_id").ne(2)` leaves out the rows where `team_id` is NULL. When you want those rows too, use `is_distinct_from`, which treats NULL as a value of its own: -->
SQL에서 `col("team_id").ne(2)`는 `team_id`이 NULL인 행을 제외합니다. 이러한 행도 포함하려면 NULL을 그 자체로 하나의 값으로 취급하는 `is_distinct_from`를 사용하세요:

```rust
let team_id: Option<i64> = Some(2);

db::table("users").filter(col("team_id").is_distinct_from(team_id));
```

<!-- `between` takes an inclusive range. Its bounds may be values or columns: -->
`between`는 양 끝을 포함하는 범위를 받습니다. 범위의 경계에는 값이나 열을 사용할 수 있습니다:

```rust
db::table("users").filter(col("votes").between(1, 100));
db::table("patients").filter(col("weight").between(col("min_weight"), col("max_weight")));
```

<a name="subqueries-and-exists"></a>
<!-- ### Subqueries and exists -->
### Subqueries and exists

<!-- A query works as a list in `is_in`, and as a single value anywhere a value goes: -->
쿼리는 `is_in`에서 목록으로 사용되며, 값이 들어가는 모든 곳에서 단일 값으로 사용됩니다:

```rust
let user_id = 42;

let following = db::table("follows").select(["followed_id"]).filter(col("follower_id").eq(user_id));
let feed = db::table("posts").filter(col("user_id").is_in(following));

let largest = db::table("orders").select([col("total").max()]);
let biggest_orders = db::table("orders").filter(col("total").eq(largest));
```

<!-- To put a subquery or a plain value on the left of a comparison, wrap it in `db::expr`: -->
비교 연산의 왼쪽에 서브쿼리나 일반 값을 놓으려면 `db::expr`로 감싸세요:

```rust
let plan = db::table("plans").select(["name"]).filter(col("plans.id").eq(col("users.plan_id")));

let pro_users = db::table("users").filter(db::expr(plan).eq("Pro"));
```

<!-- To select a subquery's value as a column, name it with `alias`: -->
서브쿼리의 값을 열로 선택하려면 `alias`로 이름을 지정하세요:

```rust
let posts = db::table("posts").select([col("*").count()]).filter(col("posts.user_id").eq(col("users.id")));

let users = db::table("users").select(("name", posts.alias("posts_count")));
```

<!-- `db::exists` is true when its query returns a row. Refer to the outer query's columns with `col`: -->
`db::exists`는 해당 쿼리가 행을 반환하면 참입니다. `col`로 외부 쿼리의 열을 참조하세요:

```rust
let customers = db::table("users")
    .filter(db::exists(db::table("orders").filter(col("orders.user_id").eq(col("users.id")))));
```

<a name="json-columns"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- Use `->` in a column name to read inside a JSON column, and `[n]` for an array element: -->
JSON 열 내부의 값을 읽으려면 열 이름에 `->`를 사용하고, 배열 요소에는 `[n]`를 사용하세요:

```rust
db::table("users").filter(col("options->language").eq("en"));
db::table("users").filter(col("options->languages[0]").eq("en"));
db::table("users").filter(col("options->notifications->mentions").eq(true));
```

<!-- Compare with the type the document holds: a number for a JSON number, and a string for a JSON string. On SQLite, `col("options->size").eq("3")` doesn't match `{"size": 3}`. -->
문서에 저장된 타입으로 비교하세요. JSON 숫자에는 숫자를, JSON 문자열에는 문자열을 사용하세요. SQLite에서는 `col("options->size").eq("3")`가 `{"size": 3}`와 일치하지 않습니다.

<!-- `json_contains` checks for a value in an array, `json_has_key` checks that a key exists, and `json_length` returns an array's length. Negate the first two with `!`: -->
`json_contains`는 배열에 값이 있는지 확인하고, `json_has_key`는 키가 존재하는지 확인하며, `json_length`는 배열의 길이를 반환합니다. 처음 두 조건은 `!`로 부정할 수 있습니다:

```rust
db::table("users").filter(col("options->languages").json_contains("en"));
db::table("users").filter(col("options->languages").json_contains(["en", "de"]));
db::table("users").filter(!col("options->theme").json_has_key());
db::table("users").filter(col("options->languages").json_length().gt(1));
```

<!-- A selected JSON path decodes into a `String` when it holds text. Numbers and booleans come back as text on some databases and as numbers on others, so compare them in a condition rather than selecting them. -->
선택한 JSON 경로에 텍스트가 들어 있으면 `String`로 디코딩됩니다. 숫자와 불리언은 일부 데이터베이스에서는 텍스트로, 다른 데이터베이스에서는 숫자로 반환되므로, 선택하는 대신 조건에서 비교하세요.

<a name="dates"></a>
<!-- ### Dates -->
### Dates

<!-- `date`, `time`, `year`, `month`, and `day` take part of a date and time column, for comparison or selection: -->
`date`, `time`, `year`, `month`, `day`는 비교하거나 선택할 수 있도록 날짜 및 시간 컬럼의 일부를 추출합니다:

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
`like` 조건은 큰 텍스트 컬럼에서 느려지며 일치하는 결과의 순위를 매길 수 없습니다. 기사나 게시물을 대상으로 하는 검색창에는 대신 전문 검색을 사용하세요. `db::search(columns, terms)`는 컬럼에 검색어가 정확히 일치하는 부분 문자열이 아닌 단어로 포함된 행을 찾는 조건입니다. PostgreSQL, MySQL, MariaDB에서 동작합니다. 검색은 행을 필터링하지만 정렬하지는 않으므로, 관련성이 가장 높은 결과를 먼저 표시하려면 `order_by`에도 전달하세요:

```rust
let search = db::search(["title", "body"], "query builder");

let articles = db::table("articles").filter(search.clone()).order_by(search).limit(10);
```

<!-- The columns need a full-text index on exactly the searched columns. Create it in a migration with [`table.full_text`](schema.md#creating-indexes), such as `table.full_text(["title", "body"])`. -->
검색 대상 컬럼과 정확히 일치하는 컬럼들에 전문 인덱스가 필요합니다. 마이그레이션에서 [`table.full_text`](schema.md#creating-indexes)를 사용해 생성하세요. 예를 들면 `table.full_text(["title", "body"])`입니다.

<!-- A method on the search changes how the database reads the terms: -->
검색의 메서드를 사용하면 데이터베이스가 검색어를 해석하는 방식이 바뀝니다:

<!--
| Method | Database | Terms |
| --- | --- | --- |
| `websearch()` | PostgreSQL | Search engine syntax: quotes for a phrase, `or`, and `-` to exclude a word |
| `phrase()` | PostgreSQL | The words next to each other, in order |
| `language(name)` | PostgreSQL | The text search configuration, `english` unless you set one |
| `boolean()` | MySQL | `+` before a required word, `-` before an excluded one, and `*` after a prefix |
| `expanded()` | MySQL | The terms plus words from the best matches |
-->
| 메서드 | 데이터베이스 | 검색어 |
| --- | --- | --- |
| `websearch()` | PostgreSQL | 검색 엔진 구문: 구문 검색에는 따옴표, `or`, 단어 제외에는 `-` 사용 |
| `phrase()` | PostgreSQL | 순서대로 서로 인접한 단어 |
| `language(name)` | PostgreSQL | 텍스트 검색 구성, 별도로 설정하지 않으면 `english` |
| `boolean()` | MySQL | 필수 단어 앞에 `+`, 제외할 단어 앞에 `-`, 접두사 뒤에 `*` |
| `expanded()` | MySQL | 검색어와 가장 잘 일치하는 결과의 단어들 |

<!-- A query that uses another database's method fails when it runs. PostgreSQL stems words, so "running" finds "run". MySQL doesn't, so search for `run*` with `boolean()` to match word beginnings. `relevance()` returns the score as an expression that you may select. -->
다른 데이터베이스의 메서드를 사용하는 쿼리는 실행 시 실패합니다. PostgreSQL은 단어의 어간을 추출하므로 "running"으로 "run"을 찾을 수 있습니다. MySQL은 어간을 추출하지 않으므로 단어의 시작 부분과 일치시키려면 `boolean()`으로 `run*`을 검색하세요. `relevance()`은 선택할 수 있는 표현식으로 점수를 반환합니다.

<!--
> [!WARNING]
> MySQL's `boolean()` mode fails with a syntax error on ordinary input such as `taylor@example.com` or `C++`. Use it only for terms your application writes. For text from a search box, use the default mode on MySQL, or `websearch()` on PostgreSQL.
-->
> [!WARNING]
> MySQL의 `boolean()` 모드는 `taylor@example.com` 또는 `C++`과 같은 일반적인 입력에서 구문 오류로 실패합니다. 애플리케이션이 작성하는 검색어에만 사용하세요. 검색창에서 입력된 텍스트에는 MySQL의 기본 모드 또는 PostgreSQL의 `websearch()`을 사용하세요.

<!-- MySQL can't search rows that aren't committed yet, so a test that inserts rows in its own transaction finds nothing. Seed those rows outside the test's transaction. -->
MySQL은 아직 커밋되지 않은 행을 검색할 수 없으므로 자체 트랜잭션에서 행을 삽입하는 테스트는 아무것도 찾지 못합니다. 해당 행은 테스트의 트랜잭션 밖에서 시딩하세요.

<a name="vector-similarity"></a>
<!-- ### Vector similarity -->
### Vector similarity

<!-- Vector search finds rows by meaning rather than by matching words. You store an embedding for each row, such as the one an AI model returns for a piece of text, and then look for the rows closest to another embedding. Vector queries run on PostgreSQL with the [pgvector](https://github.com/pgvector/pgvector) extension, and on MariaDB 11.7 or later. -->
벡터 검색은 단어 일치가 아닌 의미를 기준으로 행을 찾습니다. AI 모델이 텍스트에 대해 반환하는 임베딩과 같은 임베딩을 각 행에 저장한 다음, 다른 임베딩과 가장 가까운 행을 찾습니다. 벡터 쿼리는 [pgvector](https://github.com/pgvector/pgvector) 확장이 설치된 PostgreSQL과 MariaDB 11.7 이상에서 실행됩니다.

<!-- To store an embedding, wrap it in `db::vector`: -->
임베딩을 저장하려면 `db::vector`으로 감싸세요:

```rust
use laravel::db::{self, values};

// The embedding your AI provider returns for the document's text...
let embedding: Vec<f32> = vec![0.12, -0.53, 0.88];

db::table("documents")
    .insert(values! { title: "Napa Valley wineries", embedding: db::vector(&embedding) })
    .await?;
```

<!-- `similar_to(column, embedding, min_similarity)` keeps the rows whose similarity to the embedding is at least `min_similarity`, and orders the most similar first. Similarity runs from 0 to 1, where 1 means the same meaning: -->
`similar_to(column, embedding, min_similarity)`은 임베딩과의 유사도가 `min_similarity` 이상인 행을 유지하고, 가장 유사한 행이 먼저 오도록 정렬합니다. 유사도의 범위는 0부터 1까지이며, 1는 의미가 같다는 뜻입니다:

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
검색에 사용하는 임베딩의 차원 수는 열의 차원 수와 같아야 합니다. 더 세밀하게 제어하려면 선택, 필터링, 정렬에 사용할 수 있는 표현식인 `col("embedding").cosine_distance(&embedding)`을 사용하세요. 저장된 벡터를 다시 읽으려면 `db::Vector`으로 디코딩하세요. 이를 그대로 `similar_to`에 전달할 수 있습니다.

<a name="ordering-grouping-limit-and-offset"></a>
<!-- ## Ordering, grouping, limit, and offset -->
## Ordering, grouping, limit, and offset

<!-- `order_by` takes a column name, which sorts ascending, or an expression with a direction. Each call adds to the ordering: -->
`order_by`은 오름차순으로 정렬할 열 이름 또는 정렬 방향이 지정된 표현식을 받습니다. 호출할 때마다 정렬 기준이 추가됩니다:

```rust
db::table("users").order_by(col("created_at").desc()).order_by("name");
```

<!-- `latest` and `oldest` sort by a date column, newest or oldest first, which covers most feeds and activity logs: -->
`latest`와 `oldest`는 날짜 열을 기준으로 최신순 또는 오래된순으로 정렬하며, 대부분의 피드와 활동 로그에 사용할 수 있습니다:

```rust
db::table("logins").latest("created_at").limit(10);
```

<!-- To sort rows by a list of values in an order you choose, such as ticket statuses in the order your support team works through them, use `in_order_of`. Rows whose value isn't in the list come last. The values may be strings, numbers, or `db::Enum` enums: -->
지원 팀이 처리하는 순서에 따른 티켓 상태처럼, 직접 지정한 값 목록의 순서대로 행을 정렬하려면 `in_order_of`를 사용하세요. 값이 목록에 없는 행은 마지막에 배치됩니다. 값은 문자열, 숫자 또는 `db::Enum` 열거형일 수 있습니다:

```rust
db::table("tickets").in_order_of("status", ["escalated", "open", "pending"]).order_by("id");
```

<!-- `db::random()` sorts rows in random order. `unordered` removes every ordering, so `order_by` calls after it start a new one: -->
`db::random()`는 행을 무작위 순서로 정렬합니다. `unordered`는 모든 정렬을 제거하므로, 그 이후의 `order_by` 호출은 새 정렬을 시작합니다:

```rust
let quote: Option<String> = db::table("quotes").order_by(db::random()).value("body").await?;
```

<!-- To sort in a direction from a request, parse it into `Direction`. Parsing accepts `asc` and `desc` in any case, and fails with a `400` otherwise: -->
요청에서 받은 방향으로 정렬하려면 해당 값을 `Direction`로 파싱하세요. 파싱 시 대소문자 구분 없이 `asc`와 `desc`를 허용하며, 그 외의 값은 `400` 오류로 실패합니다:

```rust
use laravel::db::Direction;

let direction: Direction = "desc".parse()?;

db::table("users").order_by(col("name").order(direction));
```

<!-- `group_by` groups rows, and `having` keeps the groups that meet a condition. Write the aggregate in `having` again rather than its alias, because PostgreSQL can't refer to an alias there: -->
`group_by`는 행을 그룹화하고, `having`는 조건을 충족하는 그룹만 유지합니다. PostgreSQL에서는 해당 위치에서 별칭을 참조할 수 없으므로, `having`에 별칭 대신 집계식을 다시 작성하세요:

```rust
let busy_days = db::table("orders")
    .select((col("created_at").date().alias("day"), col("*").count().alias("orders")))
    .group_by([col("created_at").date()])
    .having(col("*").count().gt(100));
```

<!-- `limit` and `offset` limit and skip rows, and `for_page(page, per_page)` sets both, counting pages from 1: -->
`limit`와 `offset`는 각각 행 수를 제한하고 행을 건너뛰며, `for_page(page, per_page)`는 페이지 번호를 1부터 세어 두 가지를 모두 설정합니다:

```rust
db::table("users").order_by("id").for_page(3, 15); // limit 15 offset 30
```

<!-- To read the page from the request and link to the other pages, use `paginate` instead, as [Pagination](pagination.md) describes. -->
요청에서 페이지를 읽고 다른 페이지로 연결되는 링크를 제공하려면, [Pagination](pagination.md)의 설명대로 `paginate`를 대신 사용하세요.

<a name="conditional-clauses"></a>
<!-- ## Conditional clauses -->
## Conditional clauses

<!-- Sometimes a clause should apply only in some cases, such as a filter for a field the request may leave out. `when` applies clauses only when a condition is true. `when_some` applies them with the value of an `Option`: -->
요청에서 생략할 수 있는 필드의 필터처럼, 특정 경우에만 절을 적용해야 할 때가 있습니다. `when`는 조건이 참일 때만 절을 적용합니다. `when_some`는 `Option`의 값과 함께 절을 적용합니다:

```rust
let only_verified = true;
let per_page: Option<u64> = Some(25);

let users = db::table("users")
    .when(only_verified, |query| query.filter(!col("email_verified_at").is_null()))
    .when_some(per_page, |query, per_page| query.limit(per_page));
```

<!-- When several queries share the same clauses, move the clauses into a function that takes a `db::Builder` and returns it: -->
여러 쿼리가 동일한 절을 공유하는 경우, `db::Builder`를 받아 반환하는 함수로 해당 절을 옮기세요:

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
`join`, `left_join`, `right_join`는 테이블과 조건을 받습니다. 이 조건은 다른 조건과 같으므로 열을 비교하거나, 값과 비교하거나, 그룹으로 묶을 수 있습니다:

```rust
let lines = db::table("orders as o")
    .join("users as u", col("u.id").eq(col("o.user_id")))
    .left_join("refunds as r", col("r.order_id").eq(col("o.id")) & col("r.status").eq("approved"))
    .select(["o.id", "u.email", "r.amount as refunded"]);
```

<!-- `cross_join(table)` takes no condition. To join a query, give it an alias with `db::sub`: -->
`cross_join(table)`는 조건을 받지 않습니다. 쿼리를 조인하려면 `db::sub`로 별칭을 지정하세요:

```rust
let latest = db::table("posts")
    .select(("user_id", col("created_at").max().alias("last_posted_at")))
    .group_by(["user_id"]);

let authors = db::table("users")
    .join(db::sub(latest, "latest"), col("latest.user_id").eq(col("users.id")))
    .select(["users.name", "latest.last_posted_at"]);
```

<!-- `db::sub` also works in `db::table`, to select from a query. -->
`db::sub`는 `db::table`에서도 사용할 수 있어 쿼리에서 데이터를 선택할 수 있습니다.

<a name="unions"></a>
<!-- ## Unions -->
## Unions

<!-- `union` adds another query's rows without duplicates, and `union_all` keeps duplicates. The first query's ordering, limit, and offset apply to the combined rows: -->
`union`는 다른 쿼리의 행을 중복 없이 추가하고, `union_all`는 중복을 유지합니다. 첫 번째 쿼리의 정렬, 제한, 오프셋은 결합된 행에 적용됩니다:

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
때로는 윈도 함수처럼 빌더가 모델링하지 않는 SQL이 필요합니다. `db::raw!`는 작성한 SQL을 쿼리에 삽입합니다. [`db::query!`](database.md#captured-bindings)처럼 Rust 변수를 중괄호로 감싸 바인딩하고, `{...name}`로 목록을 펼치세요. 원시 표현식은 조건, 값, 선택한 열, 정렬 또는 테이블로 사용할 수 있습니다:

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
원시 정렬은 오름차순으로 정렬하므로 SQL에 정렬 방향을 작성하는 대신 해당 표현식에 `desc()`를 호출하세요.

<!-- For SQL that you build at run time, wrap it in `AssertSqlSafe` once you've checked that no user input ends up in it. The builder copies that SQL as written, without bindings: -->
런타임에 구성하는 SQL은 사용자 입력이 포함되지 않았는지 확인한 후 `AssertSqlSafe`로 감싸세요. 빌더는 해당 SQL을 바인딩 없이 작성된 그대로 복사합니다:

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
이 페이지의 삽입 작업은 `db::table` 쿼리를 받습니다. 모델은 열을 확인하고 타임스탬프를 설정하는 [`create!`, `insert`, and `upsert`](models.md#creating-models)을 사용하여 행을 삽입합니다.

<!-- `db::values!` describes a row, with one `column: value` pair per column. Use a string key for a name that isn't a Rust identifier: -->
`db::values!`는 열마다 하나의 `column: value` 쌍으로 행을 표현합니다. Rust 식별자가 아닌 이름에는 문자열 키를 사용하세요:

```rust
use laravel::db::{self, values};

db::table("users").insert(values! { name: "Taylor", email: "taylor@example.com", votes: 0 }).await?;
```

<!-- Pass an array or a `Vec` of rows to insert several in one statement. Every row must have the same columns. `insert` returns the number of rows inserted: -->
하나의 구문으로 여러 행을 삽입하려면 행의 배열이나 `Vec`를 전달하세요. 모든 행은 동일한 열을 가져야 합니다. `insert`는 삽입된 행 수를 반환합니다:

```rust
db::table("users")
    .insert([
        values! { name: "Taylor", votes: 0 },
        values! { name: "Abigail", votes: 3 },
    ])
    .await?;
```

<!-- Each value is one bound parameter, and databases limit how many a statement can have: 65,535 on PostgreSQL and MySQL, and 32,766 on SQLite. Split a large insert into several calls. -->
각 값은 하나의 바인딩된 매개변수이며, 데이터베이스는 하나의 구문에 포함할 수 있는 매개변수 수를 제한합니다. PostgreSQL과 MySQL에서는 65,535개, SQLite에서는 32,766개입니다. 대량 삽입은 여러 번의 호출로 나누세요.

<!-- `insert_get_id` inserts one row and returns its integer key. Name the key column as the second argument. On MySQL, it must be the table's auto-increment column: -->
`insert_get_id`는 행 하나를 삽입하고 해당 행의 정수 키를 반환합니다. 두 번째 인수로 키 열의 이름을 지정하세요. MySQL에서는 이 열이 테이블의 자동 증가 열이어야 합니다:

```rust
let id = db::table("users").insert_get_id(values! { name: "Taylor" }, "id").await?;
```

<!-- `insert_or_ignore` skips rows that would violate a unique index. `insert_using` inserts the rows another query returns, filling the columns you name in the order the query selects them: -->
`insert_or_ignore`는 고유 인덱스를 위반하게 되는 행을 건너뜁니다. `insert_using`는 다른 쿼리가 반환하는 행을 삽입하며, 해당 쿼리가 열을 선택하는 순서대로 지정한 열을 채웁니다:

```rust
let inactive = db::table("users").select(["id", "email"]).filter(col("active").eq(false));

db::table("archived_users").insert_using(["user_id", "email"], inactive).await?;
```

<a name="upserts"></a>
<!-- ### Upserts -->
### Upserts

<!-- `upsert` inserts rows, and updates the rows that already exist instead. Its second argument lists the columns that identify a row, and its third lists the columns to update from the incoming row: -->
`upsert`는 행을 삽입하고, 이미 존재하는 행은 삽입 대신 업데이트합니다. 두 번째 인수에는 행을 식별하는 열을 나열하고, 세 번째 인수에는 입력되는 행의 값으로 업데이트할 열을 나열합니다:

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
행을 식별하는 열에는 고유 인덱스가 필요합니다. 기존 행을 바탕으로 업데이트할 값을 계산하려면 세 번째 인수로 `values!`를 전달하고, 입력되는 값에는 `db::excluded(column)`를 사용하세요. PostgreSQL이 기존 행의 열과 입력되는 행의 열을 구분할 수 있도록 기존 행의 열 앞에 테이블 이름을 붙이세요:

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
`update`는 일치하는 행을 변경하고 변경된 행 수를 반환합니다. 값은 표현식이므로 열을 참조할 수 있습니다:

```rust
db::table("users")
    .filter(col("id").eq(1))
    .update(values! { votes: col("votes") + 1, name: "Taylor" })
    .await?;
```

<!-- `increment` and `decrement` add to or subtract from one column: -->
`increment`와 `decrement`는 한 열의 값에 더하거나 뺍니다:

```rust
db::table("users").filter(col("id").eq(1)).increment("votes", 5).await?;
```

<!-- A JSON path key sets one key of a JSON column and leaves the rest. The path's parent key must already exist: -->
JSON 경로 키는 JSON 열의 키 하나를 설정하고 나머지는 그대로 둡니다. 경로의 부모 키는 이미 존재해야 합니다:

```rust
db::table("users").filter(col("id").eq(1)).update(values! { "options->theme": "dark" }).await?;
```

<!-- `update_or_insert(attributes, values)` updates the rows that match `attributes`, or inserts a row when none match. It checks first and writes second, so two requests at the same moment can both insert. Use `upsert` when that matters. -->
`update_or_insert(attributes, values)`는 `attributes`와 일치하는 행을 업데이트하거나, 일치하는 행이 없으면 행을 삽입합니다. 먼저 확인한 다음 쓰기 작업을 수행하므로 동시에 들어온 두 요청이 모두 행을 삽입할 수 있습니다. 이것이 문제가 되는 경우 `upsert`를 사용하세요.

<!-- An update or delete can't have joins, a `having`, a union, an ordering, or a limit. Filter with a subquery instead, such as `col("id").is_in(db::table(..))`. A [model query](models.md#deleting-models) writes that subquery for you, so it may join, order, and limit. -->
업데이트나 삭제에는 조인, `having`, 유니온, 정렬 또는 제한을 사용할 수 없습니다. 대신 `col("id").is_in(db::table(..))`와 같은 서브쿼리로 필터링하세요. [model query](models.md#deleting-models)는 해당 서브쿼리를 대신 작성해 주므로 조인, 정렬, 제한을 사용할 수 있습니다.

<a name="deletes"></a>
<!-- ## Deletes -->
## Deletes

<!-- `delete` removes the matching rows and returns how many it removed. `truncate` removes every row of the table and resets its auto-increment counter: -->
`delete`는 일치하는 행을 삭제하고 삭제한 행 수를 반환합니다. `truncate`는 테이블의 모든 행을 삭제하고 자동 증가 카운터를 초기화합니다:

```rust
db::table("users").filter(col("votes").lt(10)).delete().await?;

db::table("sessions").truncate().await?;
```

<a name="connections-and-transactions"></a>
<!-- ## Connections and transactions -->
## Connections and transactions

<!-- `db::table` runs on the default connection. To use another connection, name it: -->
`db::table`는 기본 연결에서 실행됩니다. 다른 연결을 사용하려면 연결 이름을 지정하세요:

```rust
let signups = db::table("events")
    .connection("reporting")
    .filter(col("kind").eq("signup"))
    .count()
    .await?;
```

<!-- Inside `db::transaction`, every query on that connection joins the transaction. Write `db::table` as usual, and the queries commit or roll back together: -->
`db::transaction` 내부에서는 해당 연결의 모든 쿼리가 트랜잭션에 참여합니다. 평소처럼 `db::table`를 작성하면 쿼리가 함께 커밋되거나 롤백됩니다:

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
연결에 [read replica](database.md#read-and-write-connections)이 있으면 읽기는 해당 대상으로 전달됩니다. 쓰기 서버에서 읽으려면 쿼리에서 `use_write_connection()`을 호출하세요.

<a name="pessimistic-locking"></a>
<!-- ### Pessimistic locking -->
### Pessimistic locking

<!-- When two requests read and then change the same row, such as an account balance, one can overwrite the other. Locking prevents that. Inside a transaction, `lock_for_update` locks the selected rows until the transaction ends, and `shared_lock` stops other transactions from changing them: -->
두 요청이 계좌 잔액처럼 동일한 행을 읽은 다음 변경하면, 한 요청이 다른 요청의 변경 사항을 덮어쓸 수 있습니다. 잠금은 이를 방지합니다. 트랜잭션 내에서 `lock_for_update`은 트랜잭션이 끝날 때까지 선택한 행을 잠그고, `shared_lock`은 다른 트랜잭션이 해당 행을 변경하지 못하게 합니다:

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
잠금을 사용하는 쿼리는 항상 쓰기 서버에서 읽습니다. SQLite에는 행 잠금이 없지만 한 번에 하나의 쓰기 작업만 허용하므로, [`db::transaction_with_attempts`](database.md#retrying-concurrency-failures)을 사용하여 트랜잭션을 재시도하세요.

<!-- Normally a query waits for rows that another transaction has locked. `skip_locked()` leaves those rows out instead, which lets several workers each claim different rows from one table, as a job queue does. `no_wait()` fails the query right away. They need MySQL 8.0, or MariaDB 10.6 for `skip_locked`: -->
일반적으로 쿼리는 다른 트랜잭션이 잠근 행의 잠금이 해제될 때까지 기다립니다. `skip_locked()`은 대신 해당 행을 제외하므로, 작업 큐처럼 여러 워커가 하나의 테이블에서 각기 다른 행을 차지할 수 있습니다. `no_wait()`은 쿼리를 즉시 실패하게 합니다. 이러한 기능에는 MySQL 8.0이 필요하며, `skip_locked`의 경우 MariaDB 10.6도 사용할 수 있습니다:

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
`to_sql`은 쿼리를 실행하지 않고, 쿼리가 연결에 전송할 SQL과 바인딩을 반환합니다:

```rust
let sql = db::table("users").filter(col("votes").gt(100)).to_sql()?;

assert_eq!(sql.text(), r#"select * from "users" where "votes" > $1"#); // On PostgreSQL.
```

<!-- Every query also reaches your [query listeners](database.md#query-diagnostics). -->
모든 쿼리는 사용자의 [query listeners](database.md#query-diagnostics)에도 전달됩니다.
