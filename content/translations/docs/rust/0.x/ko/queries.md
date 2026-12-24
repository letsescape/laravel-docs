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
대부분의 데이터베이스 작업은 최근 게시물 나열, 주문 수 집계, 비활성 레코드 보관처럼 행을 읽고 쓰는 일입니다. 쿼리 빌더를 사용하면 Rust에서 플루언트 방식으로 쿼리를 구성하고 결과를 타입이 지정된 행으로 디코딩할 수 있습니다.

<!-- Laravel generates the SQL for your active database driver, binds all values as parameters, and runs the query across PostgreSQL, MySQL, MariaDB, and SQLite using the same connections, read replicas, and transactions as [raw queries](database.md#raw-queries). Because [models](models.md) build on the query builder, the reads, updates, and deletes on this page apply to model queries as well. -->
Laravel은 사용 중인 데이터베이스 드라이버에 맞는 SQL을 생성하고 모든 값을 파라미터로 바인딩합니다. PostgreSQL, MySQL, MariaDB, SQLite에서 [raw queries](database.md#raw-queries)와 동일한 연결, 읽기 복제본, 트랜잭션을 사용해 실행합니다. [models](models.md)는 쿼리 빌더를 기반으로 하므로 이 페이지의 읽기, 갱신, 삭제는 모델 쿼리에도 적용됩니다.

<!-- You may use `db::table` to begin a query for a table. It returns a fluent query builder, allowing you to chain constraints onto the query before retrieving the results with `get`. For example, this handler lists the ten most recent active users: -->
`db::table`로 테이블 쿼리를 시작할 수 있습니다. 플루언트 쿼리 빌더를 반환하므로 조건을 연이어 추가한 뒤 `get`으로 결과를 가져옵니다. 예를 들어 다음 핸들러는 가장 최근의 활성 사용자 10명을 나열합니다.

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
쿼리는 일반적인 Rust 값입니다. 저장하거나 함수에서 반환하거나 복제할 수 있습니다. `get`, `count` 또는 `update` 같은 메서드를 await하기 전까지는 데이터베이스에 아무것도 전달되지 않으며, 쿼리를 실행할 때는 쿼리를 빌리기만 하므로 하나의 쿼리로 행 수를 센 다음 해당 행들을 가져올 수 있습니다:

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
`get`은 [`db::FromRow`](database.md#mapping-rows-to-structs)로 각 행을 매핑하므로 쿼리는 구조체를 반환하고, 컬럼 하나를 선택하면 단일 값을 반환합니다.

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
| 메서드 | 반환값 |
| --- | --- |
| `get::<T>()` | 모든 행을 `Vec<T>`로 반환 |
| `first::<T>()` | 첫 번째 행 또는 `None` |
| `first_or_fail::<T>()` | 첫 번째 행. 일치하는 행이 없으면 `404` |
| `find::<T>(id)` | `id` 컬럼이 `id`와 같은 행 또는 `None` |
| `find_or_fail::<T>(id)` | 지정된 `id`를 가진 행. 일치하는 행이 없으면 `404` |
| `sole::<T>()` | 일치하는 유일한 행. 일치하는 행이 없으면 `404`로, 여러 행이 일치하면 `500`으로 실패 |
| `value::<T>(column)` | 첫 번째 행의 한 컬럼 또는 `None` |
| `pluck::<T>(column)` | 모든 행의 한 컬럼을 `Vec<T>`로 반환 |
| `exists()` | 일치하는 행이 있는지 여부 |

<!-- Specify the row type with a type annotation or turbofish (`first::<User>()`): -->
타입 어노테이션이나 터보피시(`first::<User>()`)로 행 타입을 지정하세요:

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
페이지에 특정 행이 필요한 경우 `find_or_fail`을 사용하여 ID로 조회합니다. 행이 없으면 Laravel은 `404` 응답을 반환합니다:

```rust
pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<User>> {
    let user: User = db::table("users").find_or_fail(id).await?;

    Ok(Json(user))
}
```

<!-- To return a `404` when no row matches another condition, use `first_or_fail`: -->
다른 조건과 일치하는 행이 없을 때 `404`를 반환하려면 `first_or_fail`을 사용합니다:

```rust
let user: User = db::table("users")
    .filter(col("email").eq("taylor@laravel.com"))
    .first_or_fail()
    .await?;
```

<!-- You may also decode rows into a tuple, matching the selected columns in order. For example, you can select two columns as pairs and collect them into a `HashMap`: -->
선택한 컬럼 순서에 맞춰 행을 튜플로 디코딩할 수도 있습니다. 예를 들어 두 컬럼을 쌍으로 선택하여 `HashMap`에 모을 수 있습니다.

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
`count`는 `u64`, `avg`는 `Option<f64>`를 반환합니다. `min`, `max`, `sum`은 컬럼의 디코딩 타입에 대한 제네릭이며 [`db::Decode`](database.md#mapping-rows-to-structs)를 구현하는 모든 타입에 대해 `Option<T>`를 반환하고, 일치하는 행이 없으면 `None`을 반환합니다.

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
정수의 `sum`은 `i64` 또는 `Decimal`로, 소수의 합계는 `Decimal`로 디코딩됩니다. 고유한 값의 개수를 세려면 `col("user_id").count_distinct()`를 선택하세요.

<a name="chunking-and-streaming"></a>
<!-- ### Chunking and streaming -->
### Chunking and streaming

<!-- When you need to work through thousands of rows, you don't want them all in memory at once. `chunk_by_id` returns a stream of pages of rows ordered by a unique, non-null key, such as an integer, UUID, ULID, or string. Each page starts after the last key of the previous one, so the loop may update or delete the rows it reads: -->
수천 개의 행을 처리해야 할 때는 모든 행을 한 번에 메모리에 올리지 않는 것이 좋습니다. `chunk_by_id`는 정수, UUID, ULID 또는 문자열과 같이 고유하고 null이 아닌 키를 기준으로 정렬된 행의 페이지 스트림을 반환합니다. 각 페이지는 이전 페이지의 마지막 키 다음에서 시작하므로 반복문에서 읽은 행을 업데이트하거나 삭제할 수 있습니다:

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
쿼리에서 키 컬럼을 선택해야 합니다. 큰 키부터 작은 키 순으로 반복하려면 `"id"` 대신 `col("id").desc()`를 전달하세요. `lazy_by_id`는 같은 인수를 받아 페이지 단위로 조회하되 행을 하나씩 제공합니다.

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

<!-- You may not always want to select every column from a database table. Use `select` to specify the columns you need (including optional `as` aliases), `add_select` to append more columns to an existing select clause, and `distinct` to return only unique rows: -->
항상 테이블의 모든 컬럼을 선택할 필요는 없습니다. `select`로 필요한 컬럼과 선택적인 `as` 별칭을 지정하고, `add_select`로 기존 선택 절에 컬럼을 추가하며, `distinct`로 고유한 행만 반환하세요.

```rust
let users = db::table("users")
    .select(["id", "users.name as author"])
    .add_select(["email"])
    .distinct();
```

<!-- An array holds items of one type. To mix names and expressions, pass a tuple: -->
배열의 항목은 하나의 타입이어야 합니다. 이름과 표현식을 섞으려면 튜플을 전달하세요.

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
> Laravel은 SQL 인젝션을 방지하기 위해 모든 테이블 이름과 열 이름을 따옴표로 감싸지만, 신뢰할 수 없는 요청 입력을 열 이름으로 전달하면 사용자가 읽거나 정렬 기준으로 사용할 수 없어야 하는 열이 노출될 수 있습니다. 사용자가 제공한 열 이름을 쿼리에 전달하기 전에 항상 명시적인 허용 목록에 있는지 검증하세요.

<a name="conditions"></a>
<!-- ## Conditions -->
## Conditions

<a name="comparing-columns-and-values"></a>
<!-- ### Comparing columns and values -->
### Comparing columns and values

<!-- `filter` restricts the query to rows matching a condition. Build conditions using `col` and a comparison method: -->
`filter`는 쿼리를 조건에 일치하는 행으로 제한합니다. `col`과 비교 메서드로 조건을 구성하세요.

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
| 메서드 | SQL |
| --- | --- |
| `eq`, `ne` | `=`, `<>` |
| `lt`, `le`, `gt`, `ge` | `<`, `<=`, `>`, `>=` |
| `like` | `like` 또는 PostgreSQL에서는 `ilike` |
| `starts_with`, `ends_with`, `contains` | `%` 및 `_`가 자동으로 이스케이프되는 `like` |
| `like_case_sensitive` | `like`, 또는 SQLite에서는 `glob` |
| `is_in`, `is_not_in` | `in (...)`, `not in (...)` |
| `is_null`, `is_not_null` | `is null`, `is not null` |
| `between` | `between ... and ...` |

<!-- The argument of a comparison is a value, so a string there is a bound parameter. To compare two columns, wrap the other column in `col` too: -->
비교의 인수는 값이므로 문자열도 바인딩된 파라미터로 처리됩니다. 두 컬럼을 비교하려면 다른 컬럼도 `col`로 감싸세요.

```rust
db::table("posts").filter(col("updated_at").gt(col("created_at")));
```

<!-- `like` matches a pattern, ignoring case with each database's default settings. For literal prefix, suffix, or substring matching against user input, use `starts_with`, `ends_with`, or `contains`, which escape `%`, `_`, and `\` automatically. -->
`like`는 각 데이터베이스의 기본 설정에 따라 대소문자를 구분하지 않고 패턴을 일치시킵니다. 사용자 입력을 대상으로 접두사, 접미사 또는 부분 문자열을 리터럴로 일치시키려면 `starts_with`, `ends_with` 또는 `contains`를 사용하세요. 이 메서드들은 `%`, `_` 및 `\`를 자동으로 이스케이프합니다.

<!-- When case matters (for coupon codes, for example), use `like_case_sensitive`. It distinguishes `SUMMER25` from `summer25` on every database regardless of the column's collation: -->
대소문자 구분이 중요한 경우(예: 쿠폰 코드)에는 `like_case_sensitive`를 사용하세요. 이 메서드는 열의 콜레이션에 관계없이 모든 데이터베이스에서 `SUMMER25`와 `summer25`를 구분합니다:

```rust
db::table("coupons").filter(col("code").like_case_sensitive("SUMMER%"));
```

<!-- On SQLite, its pattern must be a value (like a string) rather than another column. -->
SQLite에서는 패턴이 다른 열이 아닌 값(예: 문자열)이어야 합니다.

<!-- `is_null` and `is_not_null` check for `NULL` and `NOT NULL`. Comparing with `None` (an `Option` field, for example) also writes `is null`: -->
`is_null`와 `is_not_null`는 `NULL`와 `NOT NULL`를 확인합니다. `None`와 비교하는 경우(예: `Option` 필드)에도 `is null`를 작성합니다:

```rust
db::table("users").filter(col("email_verified_at").is_not_null());
```

<!-- In SQL, `col("team_id").ne(2)` leaves out rows where `team_id` is `NULL`. When you want those rows included, use `is_distinct_from`, which treats `NULL` as a value of its own: -->
SQL의 `col("team_id").ne(2)`는 `team_id`가 `NULL`인 행을 제외합니다. 그런 행도 포함하려면 `NULL`을 독립된 값으로 취급하는 `is_distinct_from`을 사용하세요.

```rust
let team_id: Option<i64> = Some(2);

db::table("users").filter(col("team_id").is_distinct_from(team_id));
```

<!-- For database-specific or custom operators that don't have a dedicated method, such as PostgreSQL's regex operator (`~*`), pass a [`db::raw!`](#raw-expressions) condition to `filter`: -->
PostgreSQL의 정규식 연산자(`~*`)처럼 전용 메서드가 없는 데이터베이스별 연산자나 사용자 지정 연산자는 `filter`에 [`db::raw!`](#raw-expressions) 조건으로 전달하세요.

```rust
db::table("users").filter(db::raw!("email ~* {pattern}"));
```

<a name="combining-conditions"></a>
<!-- ### Combining conditions -->
### Combining conditions

<!-- Combine conditions with `&` for `and`, `|` for `or`, and `!` for `not`. Operator precedence matches SQL, so `a & b | c` evaluates as `(a and b) or c`, and you may wrap sub-expressions in parentheses to group conditions explicitly: -->
`and`에는 `&`, `or`에는 `|`, `not`에는 `!`를 사용하여 조건을 결합합니다. 연산자 우선순위는 SQL과 같으므로 `a & b | c`는 `(a and b) or c`로 평가됩니다. 하위 표현식을 괄호로 감싸 명시적으로 그룹화할 수도 있습니다.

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
여러 `filter` 호출은 `and`로 결합되며 생성되는 SQL에서 각 호출은 별도의 괄호로 감싸집니다. 이렇게 분리되므로 한 `filter` 안의 `or`(`|`)가 다른 `filter`로 추가한 조건을 우회하지 않습니다.

<!-- A condition is a value, so you may name it, pass it to a function, and build it in a loop. To match any condition in a list, use `db::any`. To match every condition, use `db::all`. -->
조건은 값이므로 이름을 붙이거나 함수에 전달하고 반복문에서 만들 수 있습니다. 목록의 조건 중 하나라도 일치시키려면 `db::any`를 사용합니다. 모든 조건을 일치시키려면 `db::all`을 사용합니다.

<!-- On a search form, you usually want to skip fields the user left blank. `eq_if_some` and `contains_if_some` apply `eq` and `contains` only when you supply a value. For `None`, they return `None`, which `filter` skips. -->
검색 폼에서는 보통 사용자가 비워 둔 필드를 건너뜁니다. `eq_if_some`과 `contains_if_some`은 값을 제공한 경우에만 각각 `eq`와 `contains`를 적용합니다. `None`인 경우에는 `None`을 반환하며, `filter`는 이를 건너뜁니다.

<!-- For example, this handler reads its filters from the [query string](requests.md#query-string-input). A request to `/users?role=admin&name=Taylor` finds admins whose names contain "Taylor". If you supply both a name and an email address, `db::any_present` joins those conditions with `or`. If you supply neither, Laravel filters only by role: -->
예를 들어 이 핸들러는 [query string](requests.md#query-string-input)에서 필터를 읽습니다. `/users?role=admin&name=Taylor`에 대한 요청은 이름에 "Taylor"가 포함된 관리자를 찾습니다. 이름과 이메일 주소를 모두 제공하면 `db::any_present`가 해당 조건을 `or`로 결합합니다. 어느 것도 제공하지 않으면 Laravel은 역할로만 필터링합니다:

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
검색 폼이 비어 있으면 모든 사용자가 표시됩니다. 반면 조건이 없는 `db::any`는 어떤 행과도 일치하지 않습니다. 조건이 없는 `db::all`은 모든 행과 일치합니다.

<a name="lists-and-ranges"></a>
<!-- ### Lists and ranges -->
### Lists and ranges

<!-- `is_in` and `is_not_in` take an array, a `Vec`, a slice, or a reference to one. An empty `is_in` list matches no rows, and an empty `is_not_in` list matches every row: -->
`is_in`과 `is_not_in`은 배열, `Vec`, 슬라이스 또는 그 참조를 받습니다. 빈 `is_in` 목록은 어떤 행과도 일치하지 않고 빈 `is_not_in` 목록은 모든 행과 일치합니다.

```rust
let ids = vec![3, 7, 42];

db::table("users").filter(col("id").is_in(&ids));
db::table("posts").filter(col("status").is_not_in(["draft", "archived"]));
```

<!-- `between` takes an inclusive range. Its bounds may be values or columns: -->
`between`은 양 끝을 포함하는 범위를 받습니다. 경계에는 값이나 컬럼을 사용할 수 있습니다.

```rust
db::table("users").filter(col("votes").between(1, 100));
db::table("patients").filter(col("weight").between(col("min_weight"), col("max_weight")));
```

<a name="subqueries-and-exists"></a>
<!-- ### Subqueries and exists -->
### Subqueries and exists

<!-- You may pass another query directly into `is_in` to filter against a subquery's results, or pass a scalar subquery anywhere a comparison expects a value: -->
다른 쿼리를 `is_in`에 직접 전달해 서브쿼리 결과로 필터링하거나, 비교에 값이 필요한 곳에 스칼라 서브쿼리를 전달할 수 있습니다.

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
비교 왼쪽에 서브쿼리나 일반 값을 배치하려면 `db::expr`로 감싸세요. 예를 들어 다음 쿼리는 요금제 이름이 `"Pro"`인 모든 사용자를 가져옵니다.

```rust
let plan = db::table("plans")
    .select(["name"])
    .filter(col("plans.id").eq(col("users.plan_id")));

let pro_users = db::table("users").filter(db::expr(plan).eq("Pro"));
```

<!-- To select a subquery's value as a column, give it a name with `alias`. For example, this query selects each user's name along with their total number of posts as `posts_count`: -->
서브쿼리 값을 컬럼으로 선택하려면 `alias`로 이름을 지정하세요. 예를 들어 다음 쿼리는 사용자 이름과 총 게시물 수를 `posts_count`로 선택합니다.

```rust
let posts = db::table("posts")
    .select([col("*").count()])
    .filter(col("posts.user_id").eq(col("users.id")));

let users = db::table("users").select(("name", posts.alias("posts_count")));
```

<!-- If you want to keep all of the table's columns and append the subquery as an extra column, pass the subquery to `add_select`: -->
테이블의 모든 컬럼을 유지하며 서브쿼리를 추가 컬럼으로 붙이려면 `add_select`에 서브쿼리를 전달하세요.

```rust
let users = db::table("users").add_select([posts.alias("posts_count")]);
```

<!-- To sort rows by a subquery's value, call `asc` or `desc` on the subquery inside `order_by`. For example, this query lists users by their most recent login, starting with the user who logged in last: -->
서브쿼리 값으로 행을 정렬하려면 `order_by` 안에서 서브쿼리의 `asc`나 `desc`를 호출하세요. 예를 들어 다음 쿼리는 가장 최근 로그인한 사용자부터 로그인 시각 순으로 나열합니다.

```rust
let last_login = db::table("logins")
    .select([col("created_at").max()])
    .filter(col("logins.user_id").eq(col("users.id")));

let users = db::table("users").order_by(last_login.desc());
```

<!-- `db::exists` matches rows for which a subquery returns at least one row, and you may reference the outer query's columns with `col`. For example, this query retrieves every user who has placed at least one order: -->
`db::exists`는 서브쿼리가 한 행 이상 반환하는 행과 일치하며 `col`로 외부 쿼리의 컬럼을 참조할 수 있습니다. 예를 들어 다음 쿼리는 한 번 이상 주문한 모든 사용자를 가져옵니다.

```rust
let customers = db::table("users")
    .filter(db::exists(db::table("orders").filter(col("orders.user_id").eq(col("users.id")))));
```

<a name="json-columns"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- Use `->` in a column name to read inside a JSON column, and `[n]` for an array element: -->
컬럼명에 `->`를 사용하면 JSON 컬럼 내부를 읽고, `[n]`을 사용하면 배열 요소를 읽습니다.

```rust
db::table("users").filter(col("options->language").eq("en"));
db::table("users").filter(col("options->languages[0]").eq("en"));
db::table("users").filter(col("options->notifications->mentions").eq(true));
```

<!-- Compare with the type the document holds: a number for a JSON number, and a string for a JSON string. On SQLite, `col("options->size").eq("3")` doesn't match `{"size": 3}`. -->
문서가 보관하는 타입에 맞춰 JSON 숫자는 숫자로, JSON 문자열은 문자열로 비교하세요. SQLite에서 `col("options->size").eq("3")`는 `{"size": 3}`과 일치하지 않습니다.

<!-- You may also query JSON arrays and object keys using `json_contains`, `json_has_key`, and `json_length`. Like other conditions, `json_contains` and `json_has_key` may be negated with `!`: -->
`json_contains`, `json_has_key`, `json_length`로 JSON 배열과 객체 키를 조회할 수도 있습니다. 다른 조건처럼 `json_contains`와 `json_has_key`는 `!`로 부정할 수 있습니다.

```rust
db::table("users").filter(col("options->languages").json_contains("en"));
db::table("users").filter(col("options->languages").json_contains(["en", "de"]));
db::table("users").filter(!col("options->theme").json_has_key());
db::table("users").filter(col("options->languages").json_length().gt(1));
```

<!-- On PostgreSQL, MySQL, and MariaDB, `json_contains` can also match partial JSON objects, like `col("options").json_contains(json!({ "theme": "dark" }))`. SQLite supports only single values and arrays of values, so passing a JSON object returns an error. -->
PostgreSQL, MySQL, MariaDB에서는 `json_contains`를 사용해 `col("options").json_contains(json!({ "theme": "dark" }))`처럼 부분적인 JSON 객체도 일치시킬 수 있습니다. SQLite는 단일 값과 값의 배열만 지원하므로 JSON 객체를 전달하면 오류가 반환됩니다.

<!-- A selected JSON path decodes into a `String` when it holds text. PostgreSQL, MySQL, and MariaDB return extracted JSON numbers and booleans as text, whereas SQLite returns them as numbers (`1` or `0` for booleans), so compare non-text JSON values in a condition rather than selecting them directly. A JSON `null` reads as `NULL` on every database, so it decodes into `None` and matches `is_null`, not the text `"null"`. On MySQL and MariaDB, these reads don't use a functional index on `json_unquote(json_extract(..))`, so to index a JSON path, add an indexed generated column and filter on that column. -->
선택한 JSON 경로에 텍스트가 들어 있으면 `String`으로 디코딩됩니다. PostgreSQL, MySQL, MariaDB는 추출한 JSON 숫자와 불리언을 텍스트로 반환하는 반면, SQLite는 숫자(불리언의 경우 `1` 또는 `0`)로 반환합니다. 따라서 텍스트가 아닌 JSON 값은 직접 선택하지 말고 조건에서 비교하세요. JSON `null`은 모든 데이터베이스에서 `NULL`로 읽히므로 `None`으로 디코딩되며, 텍스트 `"null"`이 아니라 `is_null`에 일치합니다. MySQL과 MariaDB에서는 이러한 읽기에 `json_unquote(json_extract(..))`의 함수형 인덱스를 사용하지 않으므로, JSON 경로에 인덱스를 적용하려면 인덱스가 있는 생성 컬럼을 추가하고 해당 컬럼으로 필터링하세요.

<a name="dates"></a>
<!-- ### Dates -->
### Dates

<!-- You may extract part of a date or timestamp column using `date`, `time`, `year`, `month`, or `day` to filter or select by that component: -->
`date`, `time`, `year`, `month`, `day`로 날짜나 타임스탬프 컬럼의 일부를 추출하여 해당 요소로 필터링하거나 선택할 수 있습니다.

```rust
use laravel::time::civil::Date;

let halloween: Date = "2026-10-31".parse()?;

db::table("orders").filter(col("created_at").date().eq(halloween));
db::table("orders").filter(col("created_at").year().eq(2026));
```

<!-- Many date conditions compare with the current time, like overdue invoices or orders placed today. `is_past` and `is_future` compare a column with `laravel::now()`. `is_today`, `is_before_today`, and `is_after_today` compare its date with today's date: -->
기한이 지난 청구서나 오늘 접수된 주문처럼 많은 날짜 조건은 현재 시간과 비교합니다. `is_past`와 `is_future`는 열을 `laravel::now()`와 비교합니다. `is_today`, `is_before_today` 및 `is_after_today`는 해당 열의 날짜를 오늘 날짜와 비교합니다:

```rust
db::table("invoices").filter(col("due_at").is_past() & col("paid_at").is_null());
db::table("orders").filter(col("created_at").is_today());
db::table("events").filter(col("starts_at").is_after_today());
```

<!-- Negate a condition with `!` to include the present: `!col("starts_at").is_future()` matches events that start now or earlier, and `!col("due_at").is_before_today()` matches invoices due today or later. Rows with a `NULL` value in the date column are excluded even when the condition is negated. -->
현재도 포함하려면 `!`로 조건을 부정하세요. `!col("starts_at").is_future()`는 지금 또는 이전에 시작하는 이벤트와 일치하고 `!col("due_at").is_before_today()`는 오늘 이후가 기한인 청구서와 일치합니다. 날짜 컬럼이 `NULL`인 행은 조건을 부정해도 제외됩니다.

<!-- These helpers evaluate against Laravel's application clock in UTC when the condition is built. When you need "today" in a specific user's timezone, query the range between the start and end of their day instead: -->
이 헬퍼들은 조건 구성 시점에 Laravel 애플리케이션 시계의 UTC 시각을 기준으로 평가합니다. 특정 사용자 시간대의 "오늘"이 필요하면 해당 날짜의 시작과 끝 사이를 조회하세요.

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
`like` 조건은 큰 텍스트 컬럼에서 느리고 일치 결과의 순위를 매길 수 없습니다. 기사나 게시물 검색에는 전문 검색을 사용하세요. `db::search(columns, terms)`는 정확한 부분 문자열이 아닌 단어로 검색어를 포함하는 행에 일치하는 조건입니다. PostgreSQL, MySQL, MariaDB에서 동작합니다. 검색 조건으로 필터링해도 정렬되지는 않으므로 관련성이 높은 결과부터 보려면 같은 검색을 `order_by`에 전달하세요.

```rust
let search = db::search(["title", "body"], "query builder");

let articles = db::table("articles").filter(search.clone()).order_by(search).limit(10);
```

<!-- The columns need a full-text index on exactly the searched columns. Create it in a migration with [`table.full_text`](schema.md#creating-indexes), for example `table.full_text(["title", "body"])`. -->
열에는 검색 대상 열과 정확히 일치하는 전문 검색 인덱스가 필요합니다. 마이그레이션에서 [`table.full_text`](schema.md#creating-indexes)를 사용하여 생성하세요. 예를 들면 `table.full_text(["title", "body"])`입니다.

<!-- You can customize how the database parses search terms by chaining a variety of methods on `db::search`: -->
`db::search`에 다양한 메서드를 체이닝하여 데이터베이스가 검색어를 파싱하는 방식을 사용자 지정할 수 있습니다:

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
| 메서드 | 데이터베이스 | 설명 |
| --- | --- | --- |
| `websearch()` | PostgreSQL | 검색 엔진 구문: 구문에는 따옴표, `or`, 단어를 제외하려면 `-` 사용 |
| `phrase()` | PostgreSQL | 단어들이 순서대로 서로 인접한 경우 일치 |
| `language(name)` | PostgreSQL | 텍스트 검색 구성 설정 (기본값: `english`) |
| `boolean()` | MySQL, MariaDB | 불리언 모드: 필수 단어 앞에는 `+`, 제외할 단어 앞에는 `-`, 접두사 뒤에는 `*` |
| `expanded()` | MySQL, MariaDB | 가장 잘 일치하는 결과의 단어로 검색 확장 |
| `relevance()` | PostgreSQL, MySQL, MariaDB | 관련성 점수를 선택할 수 있는 표현식으로 반환 |

<!-- A query that uses another database's method fails when it runs. PostgreSQL stems words, so "running" finds "run". MySQL doesn't, so search for `run*` with `boolean()` to match word beginnings. -->
다른 데이터베이스의 메서드를 사용하는 쿼리는 실행 시 실패합니다. PostgreSQL은 단어의 어간을 추출하므로 "running"으로 "run"을 찾을 수 있습니다. MySQL은 어간을 추출하지 않으므로 단어의 시작 부분을 일치시키려면 `boolean()`을 사용하여 `run*`을 검색하세요.

<!--
> [!WARNING]
> MySQL's `boolean()` mode fails with a syntax error on ordinary input like `taylor@example.com` or `C++`. Use it only for terms your application writes. For text from a search box, use the default mode on MySQL, or `websearch()` on PostgreSQL.
-->
> [!WARNING]
> MySQL의 `boolean()` 모드는 `taylor@example.com` 또는 `C++` 같은 일반적인 입력에서 구문 오류로 실패합니다. 애플리케이션이 작성하는 검색어에만 사용하세요. 검색창에서 입력한 텍스트에는 MySQL의 기본 모드 또는 PostgreSQL의 `websearch()`을 사용하세요.

<a name="vector-similarity"></a>
<!-- ### Vector similarity -->
### Vector similarity

<!-- Vector search finds rows by meaning rather than exact word matches. Store a vector embedding for each row and query for the rows closest to a target embedding. Vector queries run on PostgreSQL with the [pgvector](https://github.com/pgvector/pgvector) extension and on MariaDB 11.7 or later. -->
벡터 검색은 단어의 정확한 일치 여부가 아니라 의미를 기준으로 행을 찾습니다. 각 행에 벡터 임베딩을 저장하고 대상 임베딩에 가장 가까운 행을 쿼리합니다. 벡터 쿼리는 [pgvector](https://github.com/pgvector/pgvector) 확장 기능이 설치된 PostgreSQL과 MariaDB 11.7 이상에서 실행됩니다.

<!-- With the [AI SDK](ai.md#querying-embeddings) (`ai` feature) enabled, you can pass a plain string directly to `db::vector` when inserting rows, and Laravel generates the embedding automatically before running the query: -->
[AI SDK](ai.md#querying-embeddings)(`ai` 기능)를 활성화하면 행을 삽입할 때 일반 문자열을 `db::vector`에 직접 전달할 수 있으며, Laravel은 쿼리를 실행하기 전에 임베딩을 자동으로 생성합니다:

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
`similar_to(column, embedding, min_similarity)`는 대상과의 유사도가 `min_similarity` 이상인 행만 남기고 가장 유사한 결과부터 정렬합니다. 코사인 유사도의 범위는 -1부터 1까지이며, 같은 방향을 가리키는 벡터의 점수는 1, 서로 수직인 벡터의 점수는 0, 반대 방향인 벡터의 점수는 -1입니다. 일반 문자열을 전달하면 검색 임베딩이 자동으로 생성되고 캐시됩니다:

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
이미 임베딩 벡터가 있다면(예: `ai::Embedding`, `Vec<f32>`, `&[f32]` 또는 다른 행에서 읽어 온 `db::Vector`) 대신 이를 `db::vector` 또는 `similar_to`에 직접 전달합니다:

```rust
let embedding: Vec<f32> = vec![0.12, -0.53, 0.88];

let documents: Vec<Document> = db::table("documents")
    .similar_to("embedding", &embedding, 0.4)
    .limit(10)
    .get()
    .await?;
```

<!-- The embedding you search with must have as many dimensions as the column. For more control, `col("embedding").cosine_distance(...)` accepts either a string or a vector and returns an expression you may select, filter, and order by. To learn more about generating, caching, and querying embeddings, check out the [AI SDK guide](ai.md#querying-embeddings). -->
검색에 사용하는 임베딩의 차원 수는 컬럼의 차원 수와 같아야 합니다. 더 세밀하게 제어하려면 문자열 또는 벡터를 받아 선택, 필터링, 정렬에 사용할 수 있는 표현식을 반환하는 `col("embedding").cosine_distance(...)`를 사용합니다. 임베딩의 생성, 캐싱, 쿼리에 대한 자세한 내용은 [AI SDK guide](ai.md#querying-embeddings)를 참고하세요.

<a name="ordering-grouping-limit-and-offset"></a>
<!-- ## Ordering, grouping, limit, and offset -->
## Ordering, grouping, limit, and offset

<!-- The `order_by` method sorts query results by a given column. Passing a column name sorts in ascending order, or you may pass a `col` expression with `.asc()` or `.desc()` to choose the direction. You may chain multiple `order_by` calls to sort by more than one column: -->
`order_by`는 지정한 컬럼으로 결과를 정렬합니다. 컬럼명을 전달하면 오름차순이고, `col` 표현식에 `.asc()`나 `.desc()`를 호출해 방향을 선택할 수 있습니다. 여러 `order_by`를 연결하면 여러 컬럼으로 정렬합니다.

```rust
db::table("users").order_by(col("created_at").desc()).order_by("name");
```

<!-- `latest` and `oldest` sort by a date column, newest or oldest first, which covers most feeds and activity logs: -->
`latest`와 `oldest`는 날짜 열을 기준으로 최신순 또는 오래된순으로 정렬하며, 대부분의 피드와 활동 로그에 사용할 수 있습니다:

```rust
db::table("logins").latest("created_at").limit(10);
```

<!-- Like `order_by`, `latest` and `oldest` also accept column expressions and raw SQL. For example, you might sort forum threads by their most recent reply, falling back to `created_at` when a thread has no replies yet: -->
`order_by`처럼 `latest`와 `oldest`도 컬럼 표현식과 원시 SQL을 받습니다. 예를 들어 포럼 글을 최근 답변 순으로 정렬하고 답변이 없으면 `created_at`을 사용할 수 있습니다.

```rust
db::table("threads").latest(db::raw!("coalesce(last_reply_at, created_at)"));
```

<!-- To sort rows by a list of values in an order you choose, such as ticket statuses in the order your support team works through them, use `in_order_of`. Rows whose value isn't in the list come last. The values may be strings, numbers, or enums that derive `Enum`: -->
지원팀의 처리 순서에 맞춘 티켓 상태처럼 지정한 값 목록 순서로 정렬하려면 `in_order_of`를 사용하세요. 목록에 없는 값의 행은 마지막에 옵니다. 값에는 문자열, 숫자, `Enum`을 파생하는 열거형을 사용할 수 있습니다.

```rust
db::table("tickets").in_order_of("status", ["escalated", "open", "pending"]).order_by("id");
```

<!-- You may use `db::random()` to sort rows in random order: -->
`db::random()`으로 행을 무작위 순서로 정렬할 수 있습니다.

```rust
let quote: Option<String> = db::table("quotes").order_by(db::random()).value("body").await?;
```

<!-- To remove any existing `order_by` clauses from a query and optionally apply a new ordering, call `unordered`: -->
기존 `order_by` 절을 모두 제거하고 필요하면 새 정렬을 적용하려면 `unordered`를 호출하세요.

```rust
let query = db::table("users").order_by("name");

let unordered_users: Vec<User> = query.clone().unordered().get().await?;
let reordered_users: Vec<User> = query.unordered().order_by("email").get().await?;
```

<!-- The `group_by` and `having` methods may be used to group query results and filter the resulting groups. Repeat the aggregate expression in `having` rather than referencing its alias, because PostgreSQL does not allow column aliases in `HAVING` clauses: -->
`group_by`와 `having`으로 결과를 그룹화하고 그룹을 필터링할 수 있습니다. PostgreSQL은 `HAVING` 절의 컬럼 별칭을 허용하지 않으므로 `having`에서 별칭 대신 집계 표현식을 반복하세요.

```rust
let busy_days = db::table("orders")
    .select((col("created_at").date().alias("day"), col("*").count().alias("orders")))
    .group_by([col("created_at").date()])
    .having(col("*").count().gt(100));
```

<!-- You may use `limit` and `offset` to restrict how many rows are returned or skip a given number of rows. The `for_page(page, per_page)` method sets both at once using 1-based page numbers: -->
`limit`와 `offset`으로 반환 행 수를 제한하거나 지정한 수만큼 건너뛸 수 있습니다. `for_page(page, per_page)`는 1부터 시작하는 페이지 번호로 두 값을 한 번에 설정합니다.

```rust
db::table("users").order_by("id").for_page(3, 15); // limit 15 offset 30
```

<!-- To read the current page from the request and generate pagination links automatically, use `paginate` instead. To learn more, check out the [Pagination](pagination.md) guide. -->
요청에서 현재 페이지를 읽고 페이지네이션 링크를 자동 생성하려면 `paginate`를 사용하세요. 자세한 내용은 [Pagination](pagination.md) 가이드를 참고하세요.

<!-- To remove a limit or offset that a query already has, such as one set by a shared helper, call `without_limit` or `without_offset`: -->
공유 헬퍼에서 설정한 제한이나 오프셋처럼 쿼리에 이미 설정된 제한 또는 오프셋을 제거하려면 `without_limit` 또는 `without_offset`을 호출합니다:

```rust
let page = db::table("users").order_by("id").for_page(3, 15);

let every_user = page.without_limit().without_offset();
```

<a name="conditional-clauses"></a>
<!-- ## Conditional clauses -->
## Conditional clauses

<!-- Sometimes you may want query clauses to apply only when a condition is met, like filtering by an optional parameter from an incoming request. Use `when` to apply clauses when a boolean is true, and `when_some` to apply them when an `Option` contains a value: -->
들어오는 요청의 선택적 매개변수로 필터링하는 경우처럼, 조건이 충족될 때만 쿼리 절을 적용하고 싶을 때가 있습니다. 불리언이 참일 때 절을 적용하려면 `when`을 사용하고, `Option`에 값이 있을 때 절을 적용하려면 `when_some`을 사용하세요:

```rust
let only_verified = true;
let per_page: Option<u64> = Some(25);

let users = db::table("users")
    .when(only_verified, |query| query.filter(!col("email_verified_at").is_null()))
    .when_some(per_page, |query, per_page| query.limit(per_page));
```

<!-- When several queries share the same constraints, extract them into a helper function that accepts and returns a `db::Builder`: -->
여러 쿼리가 같은 조건을 공유하면 `db::Builder`를 받아 반환하는 헬퍼 함수로 추출하세요.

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
`join`, `left_join`, `right_join`으로 다른 테이블을 조인할 수 있습니다. 각 메서드는 선택적 별칭이 있는 테이블명과 `filter`와 같은 조건 API로 만든 조인 조건을 받습니다. 예를 들어 다음 쿼리는 주문에 사용자와 승인된 환불을 조인합니다.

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
조인 조건 없는 데카르트 곱에는 `cross_join`을 사용하세요.

```rust
let variants = db::table("sizes").cross_join("colors");
```

<!-- You may also join against a subquery by giving it an alias with `db::sub`. For example, this query joins each user with the timestamp of their most recent post: -->
`db::sub`로 별칭을 지정하여 서브쿼리와 조인할 수도 있습니다. 예를 들어 다음 쿼리는 각 사용자에 가장 최근 게시물의 타임스탬프를 조인합니다.

```rust
let latest = db::table("posts")
    .select(("user_id", col("created_at").max().alias("last_posted_at")))
    .group_by(["user_id"]);

let authors = db::table("users")
    .join(db::sub(latest, "latest"), col("latest.user_id").eq(col("users.id")))
    .select(["users.name", "latest.last_posted_at"]);
```

<!-- You may also pass `db::sub` to `db::table` to query directly from a derived table. -->
`db::sub`를 `db::table`에 전달해 파생 테이블에서 직접 조회할 수도 있습니다.

<a name="unions"></a>
<!-- ## Unions -->
## Unions

<!-- You may combine the results of two or more queries using `db::union` (which removes duplicate rows) or `db::union_all` (which keeps all rows). Any clauses you chain onto the union (`order_by`, `limit`, or `filter`, for example) apply to the combined result set: -->
`db::union`(중복 행 제거) 또는 `db::union_all`(모든 행 유지)을 사용하여 둘 이상의 쿼리 결과를 결합할 수 있습니다. 유니온에 체이닝하는 모든 절(예: `order_by`, `limit` 또는 `filter`)은 결합된 결과 집합에 적용됩니다:

```rust
use laravel::db::{self, col};

let no_first_name = db::table("users").filter(col("first_name").is_null());
let no_last_name = db::table("users").filter(col("last_name").is_null());

let users = db::union([no_first_name, no_last_name]).order_by("id");
```

<!-- Each query in the union may define its own ordering and limit. For example, this query returns the three largest orders alongside the three smallest: -->
union의 각 쿼리는 자체 정렬과 제한을 정의할 수 있습니다. 예를 들어 다음 쿼리는 가장 큰 주문 세 개와 가장 작은 주문 세 개를 함께 반환합니다.

```rust
let largest = db::table("orders").order_by(col("total").desc()).limit(3);
let smallest = db::table("orders").order_by("total").limit(3);

let extremes = db::union_all([largest, smallest]);
```

<!-- The queries must select the same number of columns. When you combine model queries (`db::union([Post::query().filter(..), Post::query().filter(..)])`), the union returns models. -->
쿼리는 동일한 수의 열을 선택해야 합니다. 모델 쿼리(`db::union([Post::query().filter(..), Post::query().filter(..)])`)를 결합하면 유니온은 모델을 반환합니다.

<a name="raw-expressions"></a>
<!-- ## Raw expressions -->
## Raw expressions

<!-- Sometimes you may need to insert a SQL expression that the query builder does not directly model, such as a window function or custom arithmetic. Use `db::raw!` to embed raw SQL while binding Rust variables safely with `{name}` (or spreading a list with `{...name}`), like [`db::query!`](database.md#captured-bindings). You may pass a raw expression wherever the builder expects a condition, value, selected column, ordering, or table: -->
윈도우 함수나 사용자 지정 산술 연산처럼 쿼리 빌더가 직접 표현하지 않는 SQL 표현식이 필요할 수 있습니다. [`db::query!`](database.md#captured-bindings)처럼 `{name}`으로 Rust 변수를 안전하게 바인딩하고 `{...name}`으로 목록을 펼치면서 원시 SQL을 넣으려면 `db::raw!`를 사용하세요. 빌더가 조건, 값, 선택 컬럼, 정렬, 테이블을 기대하는 곳에 원시 표현식을 전달할 수 있습니다.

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
원시 정렬은 기본적으로 오름차순이므로 SQL 문자열에 `DESC`를 넣는 대신 `db::raw!`에 `.desc()`를 연결하세요.

<!-- You may combine `db::raw!` conditions with other conditions using `&`, `|`, and `!`. For example, this query retrieves popular posts that are not drafts: -->
`db::raw!` 조건은 `&`, `|`, `!`로 다른 조건과 결합할 수 있습니다. 예를 들어 다음 쿼리는 초안이 아닌 인기 게시물을 가져옵니다.

```rust
let views = 1000;

let popular = db::table("posts").filter(db::raw!("views > {views}") & col("draft").eq(false));
```

<a name="capturing-expressions"></a>
<!-- ### Capturing expressions -->
### Capturing expressions

<!-- When you write a reusable helper for a database-specific function or operator, such as a PostGIS spatial check or a PostgreSQL `ltree` operator, you don't want to hard-code column names into the SQL string. Captures in `db::raw!` accept query expressions such as columns, conditions, subqueries, and other raw fragments in addition to bound values. -->
PostGIS 공간 검사나 PostgreSQL `ltree` 연산자처럼 데이터베이스별 함수나 연산자를 위한 재사용 가능한 헬퍼를 작성할 때는 컬럼 이름을 SQL 문자열에 하드코딩하지 않는 것이 좋습니다. `db::raw!`의 캡처는 바인딩된 값뿐 아니라 컬럼, 조건, 서브쿼리 및 기타 원시 구문과 같은 쿼리 표현식도 받습니다.

<!-- Accept `impl db::IntoExpr` in your helper, convert each argument with `into_expr()`, and embed it in `db::raw!`. Laravel quotes column identifiers, binds values as parameters, and updates table aliases automatically, whether you pass `col(...)` or a typed [model](models.md) column: -->
헬퍼에서 `impl db::IntoExpr`을 받고, 각 인수를 `into_expr()`로 변환한 다음 `db::raw!`에 삽입합니다. `col(...)` 또는 타입이 지정된 [model](models.md) 컬럼 중 어느 것을 전달하든 Laravel은 컬럼 식별자를 따옴표로 감싸고, 값을 파라미터로 바인딩하며, 테이블 별칭을 자동으로 갱신합니다:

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
런타임에 원시 SQL을 동적으로 구성해야 하는 경우, 문자열에 신뢰할 수 없는 사용자 입력이 포함되어 있지 않은지 확인한 후 `AssertSqlSafe`으로 감싸세요. Laravel은 파라미터 바인딩 없이 문자열을 그대로 삽입합니다:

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
아래 쓰기 메서드는 `db::table`로 테이블을 직접 조작합니다. 모델을 사용한다면 Laravel이 컬럼을 검사하고 타임스탬프를 자동 관리하도록 [`create!`, `insert`, and `upsert`](models.md#creating-models)를 사용하세요.

<!-- Use `insert` with the `db::values!` macro to insert a new row into a table. Write each column as a `column: value` pair, using a quoted string key when a column name is not a valid Rust identifier: -->
`insert`와 `db::values!` 매크로로 새 행을 삽입하세요. 각 컬럼은 `column: value` 쌍으로 작성하며, 컬럼명이 유효한 Rust 식별자가 아니면 따옴표로 감싼 문자열 키를 사용합니다.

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
여러 행을 한 문장으로 삽입하려면 같은 컬럼을 지정한 `values!` 행의 배열이나 `Vec`를 전달하세요. `insert`는 삽입한 행 수를 반환합니다.

```rust
db::table("users")
    .insert([
        values! { name: "Taylor", votes: 0 },
        values! { name: "Abigail", votes: 3 },
    ])
    .await?;
```

<!-- When the rows come from a dynamic collection like a `Vec`, map each item into `values!` and collect into a `Vec`: -->
행이 `Vec` 같은 동적 컬렉션에서 오는 경우, 각 항목을 `values!`으로 매핑하고 `Vec`로 수집하세요:

```rust
let emails = vec!["taylor@example.com", "abigail@example.com", "jess@example.com"];

let rows: Vec<_> = emails
    .iter()
    .map(|email| values! { email: *email, subscribed: true })
    .collect();

db::table("subscribers").insert(rows).await?;
```

<!-- Because each value is sent as a bound parameter, very large batch inserts can hit your database's parameter limit (65,535 on PostgreSQL and MySQL, and 32,766 on SQLite). For large imports, iterate in chunks (`emails.chunks(1_000)`, for example) and run a separate `insert` for each chunk. -->
각 값은 바인딩된 매개변수로 전송되므로, 매우 큰 일괄 삽입은 데이터베이스의 매개변수 제한(PostgreSQL과 MySQL에서는 65,535, SQLite에서는 32,766)에 도달할 수 있습니다. 대량으로 가져올 때는 청크 단위로 순회하고(예: `emails.chunks(1_000)`) 각 청크마다 별도의 `insert`를 실행하세요.

<!-- If the table has an auto-incrementing ID, use `insert_get_id` to insert a row and immediately retrieve its generated key, passing the key column name as the second argument (on MySQL, this must be the table's auto-increment column): -->
테이블에 자동 증가 ID가 있다면, `insert_get_id`를 사용하여 행을 삽입하고 생성된 키를 즉시 가져올 수 있습니다. 두 번째 인수로 키 열 이름을 전달하세요(MySQL에서는 이 열이 테이블의 자동 증가 열이어야 합니다):

```rust
let id = db::table("users").insert_get_id(values! { name: "Taylor" }, "id").await?;
```

<!-- To skip rows that would violate a unique constraint, use `insert_or_ignore`: -->
고유 제약 조건을 위반할 행을 건너뛰려면 `insert_or_ignore`를 사용하세요.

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
> `insert_or_ignore`는 중복 키 이외의 오류도 무시할 수 있습니다. 예를 들어 MySQL은 잘못된 값을 기본값으로 대체하고 행을 삽입할 수 있습니다. 잘못된 입력으로 인해 쓰기가 반드시 실패해야 한다면 `insert`를 사용하세요.

<!-- To insert rows directly from the results of another query, use `insert_using`. The target column names are populated in the same order as the subquery's selected columns: -->
다른 쿼리 결과에서 행을 직접 삽입하려면 `insert_using`을 사용하세요. 대상 컬럼은 서브쿼리가 선택한 컬럼과 같은 순서로 채워집니다.

```rust
let inactive = db::table("users").select(["id", "email"]).filter(col("active").eq(false));

db::table("archived_users").insert_using(["user_id", "email"], inactive).await?;
```

<a name="upserts"></a>
<!-- ### Upserts -->
### Upserts

<!-- The `upsert` method inserts rows that do not yet exist and updates matching rows that already do. The first argument provides the rows to insert, the second lists the unique columns that identify existing records, and the third lists the columns to update when a matching row is found: -->
`upsert`는 없는 행을 삽입하고 이미 일치하는 행은 갱신합니다. 첫 인수는 삽입할 행, 두 번째는 기존 레코드를 식별하는 고유 컬럼 목록, 세 번째는 일치하는 행이 있을 때 갱신할 컬럼 목록입니다.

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
식별 컬럼에는 고유 인덱스가 있어야 합니다. 새로 들어오는 행이 다른 고유 인덱스에서 기존 행과 충돌하면 `upsert`는 고유 제약 조건 위반으로 실패합니다.

<!-- When you need to compute updated values from the existing row rather than replacing them outright, pass `values!` as the third argument and reference the incoming values with `db::excluded(column)`. Qualify existing columns with the table name so PostgreSQL can distinguish them from incoming values. For example, this upsert increments a page's view count when the path already exists: -->
기존 값을 그대로 교체하지 않고 계산하여 갱신하려면 세 번째 인수에 `values!`를 전달하고 `db::excluded(column)`으로 새 입력값을 참조하세요. PostgreSQL이 기존 컬럼과 새 값을 구분하도록 기존 컬럼에는 테이블명을 붙이세요. 예를 들어 다음 upsert는 경로가 이미 있으면 페이지 조회 수를 증가시킵니다.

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
`update`와 `db::values!`로 쿼리 조건에 맞는 행을 변경하세요. 영향받은 행 수를 반환하며 각 값에는 리터럴이나 컬럼 표현식을 사용할 수 있습니다.

```rust
db::table("users")
    .filter(col("id").eq(1))
    .update(values! { votes: col("votes") + 1, name: "Taylor" })
    .await?;
```

<!-- For updating numeric columns like counters or balances, the query builder provides `increment` and `decrement`: -->
카운터나 잔액 같은 숫자 열을 업데이트할 수 있도록 쿼리 빌더는 `increment`와 `decrement`를 제공합니다:

```rust
db::table("users").filter(col("id").eq(1)).increment("votes", 5).await?;
```

<!-- To update a single field inside a JSON column without overwriting the rest of the document, use `->` syntax in the column key: -->
문서의 나머지 부분을 덮어쓰지 않고 JSON 컬럼 내부의 단일 필드를 업데이트하려면 컬럼 키에 `->` 구문을 사용하세요:

```rust
db::table("users").filter(col("id").eq(1)).update(values! { "options->theme": "dark" }).await?;
```

<!-- Table-level updates and deletes cannot include joins, `having`, unions, ordering, or limits. If you need to constrain a write using those clauses, filter by a subquery (`col("id").is_in(db::table(..))`) instead. [Model queries](models.md#deleting-models) wrap the query in a subquery for you automatically, so they support joins, ordering, and limits directly. -->
테이블 수준의 업데이트와 삭제에는 조인, `having`, 유니온, 정렬 또는 제한을 포함할 수 없습니다. 이러한 절을 사용하여 쓰기 대상을 제한해야 한다면, 대신 하위 쿼리(`col("id").is_in(db::table(..))`)로 필터링하세요. [Model queries](models.md#deleting-models)는 쿼리를 자동으로 하위 쿼리로 감싸므로 조인, 정렬 및 제한을 직접 지원합니다.

<a name="update-or-insert"></a>
<!-- ### Update or insert -->
### Update or insert

<!-- If you want to update an existing record or insert it if no matching record exists, use `update_or_insert`. The first `values!` argument defines the attributes used to locate an existing row, and the second provides the values to update or insert: -->
기존 레코드를 갱신하고 없으면 삽입하려면 `update_or_insert`를 사용하세요. 첫 번째 `values!` 인수는 기존 행을 찾을 속성을 정의하고, 두 번째는 갱신하거나 삽입할 값을 제공합니다.

```rust
db::table("users")
    .update_or_insert(
        values! { email: "taylor@example.com" },
        values! { name: "Taylor", votes: 2 },
    )
    .await?;
```

<!-- Because `update_or_insert` checks for a matching row before writing, two concurrent requests may both insert. Prefer [`upsert`](#upserts) when you need atomic conflict handling. -->
`update_or_insert`는 쓰기 전에 일치하는 행을 확인하므로, 동시에 들어온 두 요청이 모두 삽입을 수행할 수 있습니다. 원자적 충돌 처리가 필요하다면 [`upsert`](#upserts)를 사용하는 것이 좋습니다.

<a name="updating-from-another-source"></a>
<!-- ### Updating from another source -->
### Updating from another source

<!-- Sometimes each row needs a different new value, and those values come from another table or query. For example, a store that processes a day of returns at once needs to add a different quantity to each product's stock. Use `update_from` to update every product in one statement. Pass it the source of the values, the condition that pairs its rows with the table's rows, and the values to set: -->
각 행에 서로 다른 새 값이 필요하고 그 값이 다른 테이블이나 쿼리에서 오는 경우가 있습니다. 예를 들어 하루치 반품을 한꺼번에 처리하는 상점은 각 상품의 재고에 서로 다른 수량을 더해야 합니다. `update_from`을 사용하면 한 문으로 모든 상품을 갱신할 수 있습니다. 값의 소스, 소스의 행과 테이블의 행을 연결하는 조건, 설정할 값을 전달합니다:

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
일치하는 행이 없는 상품은 재고를 그대로 유지합니다. 이 문은 두 소스를 읽으므로 `products.stock`처럼 읽는 각 컬럼에 테이블 이름을 명시합니다. 소스에는 갱신할 각 행에 대해 최대 한 행만 있어야 하므로, 그보다 많을 수 있다면 먼저 그룹화합니다. 모델 쿼리도 `update_from`을 제공하며, 이 메서드는 모델의 `updated_at` 타임스탬프를 설정합니다.

<!-- If the new values are already in your application, such as the counts from a warehouse scan, you may pass them as a raw source instead. On PostgreSQL, `unnest` turns lists into rows: -->
창고 스캔으로 얻은 수량처럼 새 값이 이미 애플리케이션에 있다면 대신 원시 소스로 전달할 수 있습니다. PostgreSQL에서 `unnest`은 리스트를 행으로 변환합니다:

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
쿼리 조건에 맞는 행을 삭제하려면 삭제한 행 수를 반환하는 `delete`를 사용하세요. 테이블의 모든 행을 지우고 자동 증가 카운터를 초기화하려면 `truncate`를 호출하세요.

```rust
db::table("users").filter(col("votes").lt(10)).delete().await?;

db::table("sessions").truncate().await?;
```

<!-- `truncate` always empties the whole table, so calling it on a query with a filter, join, `having`, order, limit, or offset returns an error instead of running. Use `delete` to remove only the rows a query matches. -->
`truncate`는 항상 테이블 전체를 비우므로 필터, 조인, `having`, 정렬, limit, offset이 있는 쿼리에서 호출하면 실행하지 않고 오류를 반환합니다. 쿼리에 맞는 행만 삭제하려면 `delete`를 사용하세요.

<!-- On PostgreSQL, `truncate` also truncates tables with foreign keys that reference the target table. On SQLite, Laravel deletes the rows and resets the counter in one transaction, so any guards registered with `before_starting_transaction` apply. -->
PostgreSQL의 `truncate`는 대상 테이블을 참조하는 외래 키가 있는 테이블도 비웁니다. SQLite에서는 Laravel이 하나의 트랜잭션에서 행을 삭제하고 카운터를 초기화하므로 `before_starting_transaction`으로 등록한 가드가 적용됩니다.

<a name="connections-and-transactions"></a>
<!-- ## Connections and transactions -->
## Connections and transactions

<!-- Queries run against your default database connection unless you select another configured connection with `connection`: -->
`connection`으로 다른 설정된 연결을 선택하지 않으면 쿼리는 기본 데이터베이스 연결에서 실행됩니다.

```rust
let signups = db::table("events")
    .connection("reporting")
    .filter(col("kind").eq("signup"))
    .count()
    .await?;
```

<!-- Inside a `db::transaction` callback, every query builder call on that connection automatically runs within the transaction so all statements commit or roll back together: -->
`db::transaction` 콜백 안에서는 해당 연결의 모든 쿼리 빌더 호출이 자동으로 트랜잭션에 포함되므로 모든 문장이 함께 커밋되거나 롤백됩니다.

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
[read and write replicas](database.md#read-and-write-connections)가 설정된 연결에서는 읽기 쿼리가 자동으로 복제본을 사용합니다. 특정 쿼리를 기본 쓰기 연결에서 읽게 하려면 `use_write_connection()`을 연결하세요.

<a name="pessimistic-locking"></a>
<!-- ### Pessimistic locking -->
### Pessimistic locking

<!-- When two concurrent requests read and update the same row, such as an account balance, one write can silently overwrite the other. Inside a transaction, you can prevent race conditions with `lock_for_update` (which blocks other transactions from modifying or locking the selected rows until your transaction ends) or `shared_lock` (which allows other reads while preventing modifications): -->
잔액처럼 같은 행을 두 요청이 동시에 읽고 갱신하면 한 쓰기가 다른 쓰기를 조용히 덮어쓸 수 있습니다. 트랜잭션 안에서 `lock_for_update`로 종료까지 다른 트랜잭션의 수정과 잠금을 막거나, `shared_lock`으로 다른 읽기는 허용하면서 수정을 막아 경합을 방지할 수 있습니다.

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
잠금 쿼리는 항상 기본 쓰기 연결에서 실행됩니다. SQLite는 행 단위 잠금을 지원하지 않지만 동시에 하나의 쓰기만 허용하므로 [`db::transaction_with_attempts`](database.md#retrying-concurrency-failures)로 충돌한 트랜잭션을 안전하게 재시도할 수 있습니다.

<a name="skipping-or-failing-on-locked-rows"></a>
<!-- #### Skipping or failing on locked rows -->
#### Skipping or failing on locked rows

<!-- By default, a locking query waits until conflicting locks are released. Call `skip_locked()` to omit rows locked by other transactions, which is useful when multiple workers claim jobs from a shared table, or call `no_wait()` to fail immediately when a row is locked. On MySQL, both methods require MySQL 8.0 or later; on MariaDB, `skip_locked` requires MariaDB 10.6 or later: -->
기본적으로 잠금 쿼리는 충돌하는 잠금이 해제될 때까지 기다립니다. 여러 워커가 공유 테이블에서 잡을 가져가는 경우처럼 다른 트랜잭션이 잠근 행을 제외하려면 `skip_locked()`를 호출하세요. 잠긴 행에서 즉시 실패하려면 `no_wait()`를 호출합니다. MySQL에서는 둘 다 8.0 이상이 필요하며, MariaDB의 `skip_locked`는 10.6 이상이 필요합니다.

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
쿼리가 다른 테이블을 조인하면 잠금은 읽는 모든 테이블의 행에 적용됩니다. 그중 하나만 변경할 예정이라면 해당 테이블의 이름이나 별칭을 인수로 `lock_only`를 호출하여 다른 트랜잭션이 나머지 테이블을 잠글 수 있도록 합니다. 예를 들어 다음 쿼리는 주문은 잠그지만 해당 고객은 잠그지 않습니다. MySQL에서 `lock_only`는 MySQL 8.0 이상이 필요하며, MariaDB는 이와 관계없이 모든 테이블의 행을 잠급니다:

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
PostgreSQL에서 `lock_for_update`은 잠긴 고객의 새 주문처럼 잠긴 행을 외래 키로 참조하는 행을 다른 트랜잭션이 삽입하기 전에도 대기하게 합니다. 잠긴 행의 키를 변경하거나 행을 삭제하지 않을 예정이라면 `lock_for_no_key_update`을 사용하여 이러한 삽입을 허용합니다. MySQL과 MariaDB에는 이러한 잠금이 없으므로 해당 데이터베이스에서는 `lock_for_update`처럼 동작합니다:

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
실행하지 않고 데이터베이스로 보낼 SQL과 바인딩된 파라미터를 확인하려면 `to_sql`을 호출하세요.

```rust
let sql = db::table("users").filter(col("votes").gt(100)).to_sql()?;

assert_eq!(sql.text(), r#"select * from "users" where "votes" > $1"#); // On PostgreSQL.
```

<!-- Every executed query is also dispatched to your [query listeners](database.md#query-diagnostics). -->
실행된 모든 쿼리는 [query listeners](database.md#query-diagnostics)에도 전달됩니다.
