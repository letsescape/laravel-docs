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

<!-- Most database interactions come down to reading and writing rows: listing recent posts, counting orders, or archiving inactive records. The query builder lets you build these queries as Go method calls and scan the rows into your own structs. -->
대부분의 데이터베이스 상호작용은 최근 게시물 목록 조회, 주문 수 집계, 비활성 레코드 보관처럼 행을 읽고 쓰는 작업입니다. 쿼리 빌더를 사용하면 Go 메서드 호출로 이러한 쿼리를 구성하고 행을 직접 정의한 구조체로 읽어 들일 수 있습니다.

<!-- Laravel writes the SQL for your database, binds every value as a parameter, and runs the query on PostgreSQL, MySQL, MariaDB, or SQLite, using the same connections, read replicas, and transactions as [raw queries](database.md#running-queries). Because [models](models.md) build on the query builder, the reads, updates, and deletes on this page work in model queries as well. -->
Laravel은 데이터베이스에 맞는 SQL을 작성하고, 모든 값을 매개변수로 바인딩하며, [raw queries](database.md#running-queries)와 동일한 연결, 읽기 복제본, 트랜잭션을 사용하여 PostgreSQL, MySQL, MariaDB 또는 SQLite에서 쿼리를 실행합니다. [models](models.md)은 쿼리 빌더를 기반으로 하므로, 이 페이지의 조회, 업데이트, 삭제 작업은 모델 쿼리에서도 사용할 수 있습니다.

<!-- You may use `db.Table` to begin a query for a table. It returns a `*db.Query`, so you may chain clauses onto the query before you run it with a method like `Get`. For example, this handler lists the ten most popular published posts: -->
`db.Table`를 사용하여 테이블에 대한 쿼리를 시작할 수 있습니다. 이 메서드는 `*db.Query`를 반환하므로, `Get` 같은 메서드로 실행하기 전에 쿼리에 절을 연결할 수 있습니다. 예를 들어, 이 핸들러는 게시된 게시물 중 가장 인기 있는 열 개를 나열합니다:

```go
// handlers/posts/posts.go
package posts

import (
	"time"

	"go.laravel.com/db"
	"go.laravel.com/web"
)

type Post struct {
	ID          int64      `json:"id"`
	UserID      int64      `json:"user_id"`
	Title       string     `json:"title"`
	Votes       int64      `json:"votes"`
	PublishedAt *time.Time `json:"published_at"`
}

func Index(r *web.Request) *web.Response {
	posts, err := db.Table("posts").
		WhereGt("votes", 100).
		WhereNotNull("published_at").
		OrderByDesc("votes").
		Limit(10).
		Get[Post](r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(posts)
}
```

<!-- `Get` returns a slice of rows, matching columns to fields by name, as [mapping rows to structs](database.md#mapping-rows-to-structs) describes. -->
`Get`는 [mapping rows to structs](database.md#mapping-rows-to-structs)에서 설명하는 대로 이름을 기준으로 열을 필드에 매핑하여 행 슬라이스를 반환합니다.

<!-- A query is an ordinary Go value. Each clause method returns a new query and leaves the original unchanged, so you may store a query, pass it to a function, and run it more than once. Nothing reaches the database until you call a method that takes a context (`Get`, `Count`, or `Update`). In a handler, pass the request `r`. In a job, a command, or a function of your own, pass the `context.Context` it receives. The query runs on the database the context carries, and joins any [transaction](#connections-and-transactions) the context is in: -->
쿼리는 일반적인 Go 값입니다. 각 절 메서드는 새 쿼리를 반환하고 원본은 변경하지 않으므로, 쿼리를 저장하거나 함수에 전달하거나 여러 번 실행할 수 있습니다. 컨텍스트를 받는 메서드(`Get`, `Count` 또는 `Update`)를 호출하기 전까지는 데이터베이스에 아무것도 전달되지 않습니다. 핸들러에서는 요청 `r`를 전달하세요. 작업, 명령 또는 직접 작성한 함수에서는 해당 코드가 받은 `context.Context`를 전달하세요. 쿼리는 컨텍스트에 담긴 데이터베이스에서 실행되며, 컨텍스트가 속한 [transaction](#connections-and-transactions)이 있으면 해당 트랜잭션에 참여합니다:

```go
published := db.Table("posts").WhereNotNull("published_at")

total, err := published.Count(ctx)
if err != nil {
	return err
}

posts, err := published.OrderByDesc("votes").Limit(20).Get[Post](ctx)
```

<a name="running-queries"></a>
<!-- ## Running queries -->
## Running queries

<a name="retrieving-rows"></a>
<!-- ### Retrieving rows -->
### Retrieving rows

<!-- Each of these methods runs the query and scans what it reads into the type you name in brackets: -->
다음 메서드는 각각 쿼리를 실행하고 읽은 결과를 대괄호 안에 지정한 타입으로 읽어 들입니다.

<!--
| Method | Returns |
| --- | --- |
| `Get[T](ctx)` | Every row, as `[]T` |
| `First[T](ctx)` | The first row, as `T`. No row is a `*db.NotFoundError` |
| `Find[T](ctx, id)` | The row whose `id` column equals `id`, as `T`. No row is a `*db.NotFoundError` |
| `Sole[T](ctx)` | The only matching row, as `T`. No row is a `*db.NotFoundError`, and several are a `*db.MultipleRowsError` |
| `Value[V](ctx, column)` | One column of the first row. No row is a `*db.NotFoundError` |
| `Pluck[V](ctx, column)` | One column of every row, as `[]V` |
| `Exists(ctx)` | Whether any row matches |
-->
| 메서드 | 반환값 |
| --- | --- |
| `Get[T](ctx)` | 모든 행을 `[]T` 형식으로 반환 |
| `First[T](ctx)` | 첫 번째 행을 `T` 형식으로 반환. 행이 없으면 `*db.NotFoundError` |
| `Find[T](ctx, id)` | `id` 열의 값이 `id`와 같은 행을 `T` 형식으로 반환합니다. 행이 없으면 `*db.NotFoundError`입니다 |
| `Sole[T](ctx)` | 일치하는 유일한 행을 `T`로 반환합니다. 행이 없으면 `*db.NotFoundError`이고, 여러 개이면 `*db.MultipleRowsError`입니다 |
| `Value[V](ctx, column)` | 첫 번째 행의 열 하나. 행이 없으면 `*db.NotFoundError` |
| `Pluck[V](ctx, column)` | 모든 행의 한 열을 `[]V` 형식으로 반환 |
| `Exists(ctx)` | 조건에 일치하는 행이 있는지 여부 |

<!-- For example, you might read a user's email address, or the titles of the featured posts: -->
예를 들어 사용자의 이메일 주소나 추천 게시물의 제목들을 읽을 수 있습니다.

```go
email, err := db.Table("users").WhereEq("name", "Taylor").Value[string](ctx, "email")

titles, err := db.Table("posts").WhereEq("featured", true).Pluck[string](ctx, "title")
```

<!-- For a column that may be `NULL`, read a pointer like `Value[*string]`, which is `nil` for `NULL`. (When scanning into an existing pointer, `GetInto`, `FirstInto`, `FindInto`, and `SoleInto` accept a pointer destination.) -->
`NULL`일 수 있는 열은 `Value[*string]`처럼 포인터로 읽으세요. 이 포인터는 `NULL`일 때 `nil`이 됩니다. (기존 포인터로 스캔할 때 `GetInto`, `FirstInto`, `FindInto`, `SoleInto`은 포인터를 대상으로 받습니다.)

<!-- A `*db.NotFoundError` responds with a `404`, so a handler that shows one record passes the error to `web.Fail` and needs no check of its own. Pass `Find` an integer from `r.PathInt` rather than the string from `r.PathValue`, because PostgreSQL rejects non-numeric text like `hello` for an integer column, and the request fails with a `500` instead of a `404`: -->
`*db.NotFoundError`는 `404`로 응답하므로, 레코드 하나를 보여 주는 핸들러는 오류를 `web.Fail`에 전달하면 되며 자체적으로 확인할 필요가 없습니다. `Find`에는 `r.PathValue`의 문자열 대신 `r.PathInt`의 정수를 전달하세요. PostgreSQL은 정수 열에 대해 `hello` 같은 숫자가 아닌 텍스트를 거부하므로, 요청이 `404` 대신 `500`로 실패하기 때문입니다:

```go
func Show(r *web.Request) *web.Response {
	id, err := r.PathInt("post")
	if err != nil {
		return web.Fail(err)
	}

	post, err := db.Table("posts").Find[Post](r, id)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

<a name="aggregates"></a>
<!-- ### Aggregates -->
### Aggregates

<!-- `Count` and `CountDistinct` return an `int`. `Sum`, `Avg`, `Min`, and `Max` return the column's aggregate as the type in brackets: -->
`Count`와 `CountDistinct`는 `int`를 반환합니다. `Sum`, `Avg`, `Min`, `Max`는 컬럼의 집계 결과를 대괄호 안의 타입으로 반환합니다.

```go
users, err := db.Table("users").Count(ctx)

votes, err := db.Table("posts").WhereEq("user_id", 42).Sum[int64](ctx, "votes")

rating, err := db.Table("reviews").Avg[*float64](ctx, "stars")

buyers, err := db.Table("orders").WhereMonth("created_at", "=", 11).CountDistinct(ctx, "user_id")
```

<!-- When no row matches, `Sum` returns `0`, but `Avg`, `Min`, and `Max` read `NULL`. If the query might match no rows, read a pointer from those methods (for example, `Max[*int64]`), which is `nil` for `NULL`. -->
일치하는 행이 없으면 `Sum`은 `0`을 반환하지만, `Avg`, `Min`, `Max`는 `NULL`을 읽습니다. 쿼리에 일치하는 행이 없을 수도 있다면 이러한 메서드에서 포인터를 읽으세요(예: `Max[*int64]`). 이 포인터는 `NULL`일 때 `nil`이 됩니다.

<!-- Sum a `decimal` column, such as an order's total, into a [`numeric.Decimal`](database.md#dates-times-and-decimals), which keeps every digit that a `float64` would round: -->
주문 총액과 같은 `decimal` 열의 합계를 [`numeric.Decimal`](database.md#dates-times-and-decimals) 타입으로 구하세요. 이 타입은 `float64`가 반올림할 모든 자릿수를 보존합니다:

```go
import "go.laravel.com/numeric"

revenue, err := db.Table("orders").WhereEq("status", "paid").Sum[numeric.Decimal](ctx, "total")
```

<a name="chunking-and-streaming"></a>
<!-- ### Chunking and streaming -->
### Chunking and streaming

<!-- When you need to work through thousands of rows, you don't want them all in memory at once. `ChunkByID` returns an iterator over pages of rows ordered by a unique, non-null key, such as an integer, UUID, ULID, or string. Each page starts after the last key of the previous one, so the loop may update or delete the rows it reads. Give the row type in brackets: -->
수천 개의 행을 처리할 때는 모든 행을 한꺼번에 메모리에 올리지 않는 것이 좋습니다. `ChunkByID`는 정수, UUID, ULID 또는 문자열과 같은 고유하고 null이 아닌 키를 기준으로 정렬된 행의 페이지를 순회하는 반복자를 반환합니다. 각 페이지는 이전 페이지의 마지막 키 다음에서 시작하므로, 반복문에서 읽은 행을 업데이트하거나 삭제할 수 있습니다. 대괄호 안에 행 타입을 지정합니다:

```go
type User struct {
	ID    int64
	Email string
}

inactive := db.Table("users").WhereEq("active", false)

for users, err := range inactive.ChunkByID[User](ctx, 100, "id") {
	if err != nil {
		return err
	}

	ids := make([]int64, len(users))
	for i, user := range users {
		ids[i] = user.ID
	}

	_, err = db.Table("users").
		WhereIn("id", ids).
		Update(ctx, db.Values{"archived": true})
	if err != nil {
		return err
	}
}
```

<!-- To walk the keys from highest to lowest, use `ChunkByIDDesc`. `LazyByID` and `LazyByIDDesc` take the same arguments and yield one row at a time, while still querying one page at a time: -->
키를 큰 값부터 작은 값으로 순회하려면 `ChunkByIDDesc`를 사용하세요. `LazyByID`와 `LazyByIDDesc`는 같은 인수를 받으며 한 번에 한 페이지씩 쿼리하면서 한 행씩 반환합니다.

```go
for user, err := range db.Table("users").LazyByIDDesc[User](ctx, 500, "id") {
	if err != nil {
		return err
	}

	fmt.Println(user.ID, user.Email)
}
```

<!-- `Chunk(ctx, size)` pages with a limit and an offset instead, so the query needs an `OrderBy`. Use it only when the loop doesn't change which rows match. `Cursor` streams every row of one query and holds its connection until the loop ends. Inside a transaction, a query inside a cursor's loop fails with `db.ErrCursorOpen`, so read the rows with `Get` first when the loop needs to write. -->
`Chunk(ctx, size)`는 대신 limit과 offset으로 페이지를 나누므로 쿼리에 `OrderBy`가 필요합니다. 반복문에서 일치하는 행의 구성을 바꾸지 않을 때만 사용하세요. `Cursor`는 한 쿼리의 모든 행을 스트리밍하고 반복문이 끝날 때까지 연결을 유지합니다. 트랜잭션 안에서는 커서 반복문 안의 쿼리가 `db.ErrCursorOpen`으로 실패하므로 반복문에서 쓰기가 필요하면 먼저 `Get`으로 행을 읽으세요.

<a name="select-statements"></a>
<!-- ## Select statements -->
## Select statements

<!-- You may not always want to select every column from a database table. Use `Select` to name the columns you need, including optional `as` aliases, and `Distinct` to return only unique rows. Each call to `Select` adds to the columns the query already reads: -->
항상 테이블의 모든 컬럼을 선택할 필요는 없습니다. `Select`에 필요한 컬럼과 선택적 `as` 별칭을 지정하고, 고유한 행만 반환하려면 `Distinct`를 사용하세요. `Select`를 호출할 때마다 쿼리가 이미 읽는 컬럼 목록에 추가됩니다.

```go
type author struct {
	ID     int64
	Author string
}
authors, err := db.Table("users").Select("id", "users.name as author").Get[author](ctx)

roles, err := db.Table("users").Distinct().Pluck[string](ctx, "role")
```

<!-- Laravel quotes every name you pass to `Select`, so `Select("count(*)")` reads a column named `count(*)`. To select an expression, use `SelectRaw`: -->
Laravel은 `Select`에 전달된 모든 이름을 인용 처리하므로 `Select("count(*)")`는 이름이 `count(*)`인 컬럼을 읽습니다. 표현식을 선택하려면 `SelectRaw`를 사용하세요.

```go
type userTotal struct {
	UserID        int64
	LifetimeTotal int64
}
totals, err := db.Table("orders").
	Select("user_id").
	SelectRaw("sum(total) as lifetime_total").
	GroupBy("user_id").
	Get[userTotal](ctx)
```

<!--
> [!WARNING]
> Although Laravel quotes every table and column name to prevent SQL injection, passing untrusted request input as a column name can still expose columns users shouldn't be able to read or sort by. Always validate user-supplied column names against an explicit allowlist before passing them to a query.
-->
> [!WARNING]
> Laravel은 SQL 주입을 방지하기 위해 모든 테이블과 열 이름을 인용 부호로 감싸지만, 신뢰할 수 없는 요청 입력을 열 이름으로 전달하면 사용자가 읽거나 정렬 기준으로 사용할 수 없어야 하는 열이 여전히 노출될 수 있습니다. 사용자가 제공한 열 이름을 쿼리에 전달하기 전에 항상 명시적인 허용 목록과 대조하여 검증하세요.

<a name="conditions"></a>
<!-- ## Conditions -->
## Conditions

<a name="comparing-columns-and-values"></a>
<!-- ### Comparing columns and values -->
### Comparing columns and values

<!-- Use the operator helper methods for the common comparisons, or `Where` when you want to pass the operator explicitly: -->
일반적인 비교에는 연산자 헬퍼 메서드를 사용하고, 연산자를 직접 전달하려면 `Where`를 사용하세요.

```go
db.Table("users").WhereEq("active", true).WhereGe("votes", 100)

db.Table("users").Where("votes", ">=", 100)
```

<!--
| Helper | `Or` helper | Operator | SQL |
| --- | --- | --- | --- |
| `WhereEq(column, value)` | `OrWhereEq` | `=` | `=` |
| `WhereNe(column, value)` | `OrWhereNe` | `<>`, `!=` | `<>` |
| `WhereLt(column, value)` | `OrWhereLt` | `<` | `<` |
| `WhereLe(column, value)` | `OrWhereLe` | `<=` | `<=` |
| `WhereGt(column, value)` | `OrWhereGt` | `>` | `>` |
| `WhereGe(column, value)` | `OrWhereGe` | `>=` | `>=` |
| `Where(column, "like", value)` | `OrWhere` | `like`, `not like` | `like`, `not like` |
-->
| 헬퍼 | `Or` 헬퍼 | 연산자 | SQL |
| --- | --- | --- | --- |
| `WhereEq(column, value)` | `OrWhereEq` | `=` | `=` |
| `WhereNe(column, value)` | `OrWhereNe` | `<>`, `!=` | `<>` |
| `WhereLt(column, value)` | `OrWhereLt` | `<` | `<` |
| `WhereLe(column, value)` | `OrWhereLe` | `<=` | `<=` |
| `WhereGt(column, value)` | `OrWhereGt` | `>` | `>` |
| `WhereGe(column, value)` | `OrWhereGe` | `>=` | `>=` |
| `Where(column, "like", value)` | `OrWhere` | `like`, `not like` | `like`, `not like` |

<!-- A query with any other operator fails when it runs, so an operator from a variable can't inject SQL. -->
다른 연산자를 사용하는 쿼리는 실행 시 실패하므로, 변수에서 가져온 연산자로는 SQL을 주입할 수 없습니다.

<!-- The value of a `Where` is always a bound parameter, so a string there is never read as a column name. To compare two columns of the same row (for example, posts edited after they were created), use `WhereColumn`: -->
`Where`의 값은 항상 바인딩된 매개변수이므로, 여기에 있는 문자열은 절대 열 이름으로 해석되지 않습니다. 같은 행의 두 열을 비교하려면(예: 생성 후 수정된 게시물) `WhereColumn`을 사용하세요:

```go
db.Table("posts").WhereColumn("updated_at", ">", "created_at")
```

<!-- The `like` operator ignores case on MySQL and SQLite, but not on PostgreSQL, where `T%` doesn't match `taylor`. For a pattern that behaves the same on every database, use `WhereLike`, whose last argument says whether case matters. A search box usually ignores case, while a coupon code may not, so `SUMMER25` and `summer25` are different codes: -->
`like` 연산자는 MySQL과 SQLite에서는 대소문자를 무시하지만 PostgreSQL에서는 구분하므로 `T%`는 `taylor`와 일치하지 않습니다. 모든 데이터베이스에서 동일하게 작동하는 패턴에는 `WhereLike`를 사용하세요. 마지막 인수로 대소문자 구분 여부를 지정합니다. 검색창은 보통 대소문자를 무시하지만 쿠폰 코드는 구분하여 `SUMMER25`와 `summer25`를 다른 코드로 볼 수 있습니다.

```go
db.Table("users").WhereLike("name", "%taylor%", false)
db.Table("coupons").WhereLike("code", "SUMMER%", true)
```

<!-- `WhereNotLike` takes the same arguments and keeps the rows that don't match. `OrWhereLike` and `OrWhereNotLike` join their conditions with `or`. -->
`WhereNotLike`은 같은 인수를 받고 일치하지 않는 행을 유지합니다. `OrWhereLike`과 `OrWhereNotLike`는 조건을 `or`로 연결합니다.

<!-- For a search box, use `WhereContains` to find the text anywhere in a column, ignoring case. It treats `%` and `_` literally, so a search for `50%` won't match `500`: -->
검색 상자에서 대소문자를 구분하지 않고 컬럼의 어느 위치에든 있는 텍스트를 찾으려면 `WhereContains`를 사용합니다. 이 메서드는 `%`와 `_`를 문자 그대로 취급하므로, `50%`를 검색해도 `500`와 일치하지 않습니다:

```go
db.Table("offers").WhereContains("title", "50%")
```

<!-- `WhereNull` checks for `NULL`, and `WhereNotNull` checks for `IS NOT NULL`. Comparing with `nil`, like `Where("deleted_at", "=", nil)`, also writes `is null`: -->
`WhereNull`은 `NULL`을 확인하고, `WhereNotNull`는 `IS NOT NULL`을 확인합니다. `Where("deleted_at", "=", nil)`처럼 `nil`와 비교해도 `is null`을 작성합니다:

```go
db.Table("users").WhereNotNull("email_verified_at")
```

<!-- In SQL, `Where("team_id", "<>", 2)` leaves out rows where `team_id` is `NULL`. When you want those rows included, use `WhereDistinctFrom`, which treats `NULL` as a value of its own. `WhereNotDistinctFrom` is its opposite, an equality where `NULL` matches `NULL`: -->
SQL에서 `Where("team_id", "<>", 2)`는 `team_id`가 `NULL`인 행을 제외합니다. 이 행도 포함하려면 `NULL`을 독립된 값으로 취급하는 `WhereDistinctFrom`을 사용하세요. 반대인 `WhereNotDistinctFrom`은 `NULL`과 `NULL`이 일치하는 동등 비교입니다.

```go
var teamID *int64 // nil for users without a team

db.Table("users").WhereDistinctFrom("team_id", 2)
db.Table("users").WhereNotDistinctFrom("team_id", teamID)
```

<!-- For database-specific operators that don't have a method, such as PostgreSQL's regex operator (`~*`), write the condition with [`WhereRaw`](#raw-expressions): -->
PostgreSQL의 정규식 연산자(`~*`)처럼 전용 메서드가 없는 데이터베이스별 연산자는 [`WhereRaw`](#raw-expressions)로 조건을 작성하세요.

```go
db.Table("users").WhereRaw("email ~* ?", pattern)
```

<a name="combining-conditions"></a>
<!-- ### Combining conditions -->
### Combining conditions

<!-- Each `Where` adds a condition joined with `and`, and `OrWhere` adds one joined with `or`. They group the way SQL does, where `and` comes before `or`, so `Where(a).OrWhere(b).Where(c)` evaluates as `a or (b and c)`. To group conditions yourself, pass a function to `WhereGroup`, which wraps the conditions the function adds in parentheses: -->
각 `Where`는 `and`로 연결한 조건을, `OrWhere`는 `or`로 연결한 조건을 추가합니다. SQL처럼 `and`가 `or`보다 먼저 적용되므로 `Where(a).OrWhere(b).Where(c)`는 `a or (b and c)`로 평가됩니다. 직접 조건을 그룹화하려면 `WhereGroup`에 함수를 전달하세요. 함수가 추가하는 조건들을 괄호로 감쌉니다.

```go
posts := db.Table("posts").
	WhereNotNull("published_at").
	WhereGroup(func(q *db.Query) *db.Query {
		return q.WhereEq("featured", true).OrWhereGe("votes", 50)
	})
```

```sql
select * from "posts" where "published_at" is not null and ("featured" = $1 or "votes" >= $2)
```

<!-- `OrWhereGroup` joins its group with `or`. When a query has other conditions beside an `OrWhere`, put the `OrWhere` inside a group, so a condition that a shared function adds later still applies to every row. -->
`OrWhereGroup`은 그룹을 `or`로 연결합니다. 쿼리에 `OrWhere` 외의 다른 조건이 있다면 `OrWhere`를 그룹 안에 넣으세요. 그래야 공유 함수가 나중에 추가하는 조건도 모든 행에 적용됩니다.

<a name="lists-and-ranges"></a>
<!-- ### Lists and ranges -->
### Lists and ranges

<!-- `WhereIn` keeps the rows whose value is in a slice, and `WhereNotIn` keeps the rows whose value isn't. An empty slice matches no rows in `WhereIn`, and every row in `WhereNotIn`: -->
`WhereIn`은 값이 슬라이스에 있는 행을, `WhereNotIn`은 없는 행을 유지합니다. 빈 슬라이스는 `WhereIn`에서 어떤 행과도 일치하지 않고 `WhereNotIn`에서는 모든 행과 일치합니다.

```go
ids := []int64{3, 7, 42}

db.Table("users").WhereIn("id", ids)
db.Table("posts").WhereNotIn("status", []string{"draft", "archived"})
```

<!-- `WhereBetween` keeps the rows whose value is in an inclusive range: -->
`WhereBetween`은 값이 양 끝을 포함하는 범위 안에 있는 행을 유지합니다.

```go
db.Table("users").WhereBetween("votes", 1, 100)
```

<a name="subqueries-and-exists"></a>
<!-- ### Subqueries and exists -->
### Subqueries and exists

<!-- You may pass another query to `WhereIn` and `WhereNotIn` to filter against a subquery's results, or as the value in `Where` to compare with a subquery's single value. Build the subquery with `db.Table`, and leave off the method that runs it: -->
`WhereIn`과 `WhereNotIn`에 다른 쿼리를 전달하여 서브쿼리 결과로 필터링할 수 있습니다. `Where`의 값으로 전달하면 서브쿼리의 단일 값과 비교할 수 있습니다. `db.Table`로 서브쿼리를 구성하고 실행 메서드는 생략하세요.

```go
following := db.Table("follows").Select("followed_id").WhereEq("follower_id", 42)

feed := db.Table("posts").WhereIn("user_id", following)

largest := db.Table("orders").SelectRaw("max(total)")

biggestOrders := db.Table("orders").WhereEq("total", largest)
```

<!-- When you want to put a subquery on the left side of a comparison, use `WhereSub`. The subquery refers to the outer query's columns by their table's name, with `WhereColumn`. For example, this query retrieves all users whose plan is named `"Pro"`: -->
비교의 왼쪽에 서브쿼리를 놓으려면 `WhereSub`를 사용하세요. 서브쿼리는 `WhereColumn`에서 테이블 이름으로 외부 쿼리의 컬럼을 참조합니다. 예를 들어 다음 쿼리는 요금제 이름이 `"Pro"`인 모든 사용자를 조회합니다.

```go
plan := db.Table("plans").Select("name").WhereColumn("plans.id", "=", "users.plan_id")

proUsers := db.Table("users").WhereSub(plan, "=", "Pro")
```

<!-- To select a subquery's value as a column, use `SelectSub` with an alias. For example, this query selects each user's name along with their total number of posts as `posts_count`: -->
서브쿼리의 값을 컬럼으로 선택하려면 별칭과 함께 `SelectSub`를 사용하세요. 예를 들어 다음 쿼리는 각 사용자의 이름과 총 게시물 수를 `posts_count`로 선택합니다.

```go
posts := db.Table("posts").SelectRaw("count(*)").WhereColumn("posts.user_id", "=", "users.id")

type author struct {
	Name       string
	PostsCount int64
}
authors, err := db.Table("users").Select("name").SelectSub(posts, "posts_count").Get[author](ctx)
```

<!-- To sort rows by a subquery's value, use `OrderBySub` or `OrderBySubDesc`. For example, this query lists users by their most recent login, starting with the user who logged in last: -->
서브쿼리의 값으로 행을 정렬하려면 `OrderBySub` 또는 `OrderBySubDesc`를 사용하세요. 예를 들어 다음 쿼리는 가장 최근에 로그인한 사용자부터 최근 로그인 순서로 사용자를 나열합니다.

```go
lastLogin := db.Table("logins").
	SelectRaw("max(created_at)").
	WhereColumn("logins.user_id", "=", "users.id")

users := db.Table("users").OrderBySubDesc(lastLogin)
```

<!-- `WhereExists` matches rows for which a subquery returns at least one row, and `WhereNotExists` matches the others. For example, this query retrieves every user who has placed at least one order: -->
`WhereExists`는 서브쿼리가 최소 한 행을 반환하는 행과 일치하고 `WhereNotExists`는 나머지 행과 일치합니다. 예를 들어 다음 쿼리는 주문을 한 번 이상 한 모든 사용자를 조회합니다.

```go
orders := db.Table("orders").WhereColumn("orders.user_id", "=", "users.id")

customers := db.Table("users").WhereExists(orders)
```

<a name="json-columns"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- Use `->` in a column name to read inside a JSON column, and `[n]` for an array element. A column with a path works in `Where`, `WhereIn`, `WhereNull`, `Select`, `OrderBy`, `GroupBy`, and the aggregates: -->
JSON 컬럼 내부를 읽으려면 컬럼 이름에 `->`를 사용하고 배열 요소에는 `[n]`을 사용하세요. 경로가 있는 컬럼은 `Where`, `WhereIn`, `WhereNull`, `Select`, `OrderBy`, `GroupBy`와 집계 메서드에서 작동합니다.

```go
db.Table("users").WhereEq("options->language", "en")
db.Table("users").WhereEq("options->languages[0]", "en")
db.Table("users").WhereEq("options->notifications->mentions", true)
```

<!-- Compare with the type the document holds: a number for a JSON number, and a string for a JSON string. On SQLite, `WhereEq("options->size", "3")` doesn't match `{"size": 3}`. -->
문서에 저장된 타입과 비교하세요. JSON 숫자에는 숫자, JSON 문자열에는 문자열을 사용합니다. SQLite에서 `WhereEq("options->size", "3")`는 `{"size": 3}`과 일치하지 않습니다.

<!-- You may also query JSON arrays and object keys. `WhereJSONContains` keeps the rows whose array holds a value, or every value of a slice, and `WhereJSONDoesntContain` keeps the other rows. `WhereJSONContainsKey` keeps the rows whose document has a key, even one that holds `null`, and `WhereJSONDoesntContainKey` keeps the others. `WhereJSONLength` compares an array's length: -->
JSON 배열과 객체 키도 쿼리할 수 있습니다. `WhereJSONContains`는 배열에 지정한 값 또는 슬라이스의 모든 값이 포함된 행을 유지하고, `WhereJSONDoesntContain`은 나머지 행을 유지합니다. `WhereJSONContainsKey`는 값이 `null`이더라도 문서에 해당 키가 있는 행을 유지하며 `WhereJSONDoesntContainKey`는 나머지를 유지합니다. `WhereJSONLength`는 배열 길이를 비교합니다.

```go
db.Table("users").WhereJSONContains("options->languages", "en")
db.Table("users").WhereJSONContains("options->languages", []string{"en", "de"})
db.Table("users").WhereJSONDoesntContainKey("options->theme")
db.Table("users").WhereJSONLength("options->languages", ">", 1)
```

<!-- A selected JSON path scans into a `string` when it holds text. To scan the path into a struct field, give it an alias that matches the field: -->
선택한 JSON 경로에 텍스트가 있으면 `string`으로 읽어 들입니다. 경로를 구조체 필드로 읽으려면 필드와 일치하는 별칭을 지정하세요.

```go
type userLanguage struct {
	Name     string
	Language string
}
users, err := db.Table("users").Select("name", "options->language as language").Get[userLanguage](ctx)
```

<a name="dates"></a>
<!-- ### Dates -->
### Dates

<!-- You may compare part of a date and time column using `WhereDate`, `WhereTime`, `WhereYear`, `WhereMonth`, or `WhereDay`. `WhereDate` and `WhereTime` take text or a `time.Time`: -->
`WhereDate`, `WhereTime`, `WhereYear`, `WhereMonth`, `WhereDay`로 날짜·시간 컬럼의 일부를 비교할 수 있습니다. `WhereDate`와 `WhereTime`은 텍스트 또는 `time.Time`을 받습니다.

```go
db.Table("orders").WhereDate("created_at", "=", "2026-10-31")
db.Table("orders").WhereYear("created_at", "=", 2026)
```

<!-- These clauses wrap the column in a function, so the database can't use an index on it. On a large table, compare the column with a range instead, like `WhereBetween("created_at", start, end)`. -->
이 절들은 열을 함수로 감싸므로 데이터베이스가 해당 열의 인덱스를 사용할 수 없습니다. 큰 테이블에서는 대신 `WhereBetween("created_at", start, end)`처럼 열을 범위와 비교하세요.

<!-- Many date conditions compare with the current time: overdue invoices or orders placed today, for example. `WherePast` and `WhereFuture` compare a column with now. `WhereToday`, `WhereBeforeToday`, and `WhereAfterToday` compare its date with today's date: -->
많은 날짜 조건은 현재 시간과 비교합니다. 예를 들어 기한이 지난 청구서나 오늘 접수된 주문을 확인할 때 사용합니다. `WherePast`과 `WhereFuture`은 열을 현재 시간과 비교합니다. `WhereToday`, `WhereBeforeToday`, `WhereAfterToday`는 해당 열의 날짜를 오늘 날짜와 비교합니다:

```go
db.Table("invoices").WherePast("due_at").WhereNull("paid_at")
db.Table("orders").WhereToday("created_at")
db.Table("events").WhereAfterToday("starts_at")
```

<!-- To include the present, use `WhereNowOrPast`, `WhereNowOrFuture`, `WhereTodayOrBefore`, or `WhereTodayOrAfter`. Rows with a `NULL` value in the date column match none of these conditions. -->
현재를 포함하려면 `WhereNowOrPast`, `WhereNowOrFuture`, `WhereTodayOrBefore`, `WhereTodayOrAfter`를 사용하세요. 날짜 컬럼 값이 `NULL`인 행은 이 조건들 어느 것과도 일치하지 않습니다.

<!-- These conditions read Laravel's clock in UTC from the context when the query runs. When you need "today" in a specific user's timezone, query the range between the start and end of their day instead: -->
이 조건들은 쿼리 실행 시 컨텍스트에서 Laravel 시계의 UTC 시간을 읽습니다. 특정 사용자의 시간대에서 "오늘"이 필요하다면 해당 날짜의 시작과 끝 사이의 범위로 쿼리하세요.

```go
chicago, err := time.LoadLocation("America/Chicago")
if err != nil {
	return err
}

start := date.TodayIn(ctx, chicago).In(chicago)
end := start.AddDate(0, 0, 1)

db.Table("orders").WhereGe("created_at", start).WhereLt("created_at", end)
```

<a name="full-text-search"></a>
<!-- ### Full-text search -->
### Full-text search

<!-- A `like` condition gets slow on large text columns and can't rank its matches. For a search box over articles or posts, use a full-text search instead. A `db.FullText` describes a search that matches rows whose columns contain the search terms as words, not as an exact substring. It runs on PostgreSQL, MySQL, and MariaDB. Filtering by a search with `WhereFullText` doesn't sort the results, so pass the same search to `OrderByRelevance` if you want the most relevant matches first: -->
`like` 조건은 큰 텍스트 컬럼에서 느려지며 일치한 결과의 순위를 매길 수 없습니다. 기사나 게시물 검색창에는 전문 검색을 사용하세요. `db.FullText`는 정확한 부분 문자열이 아니라 검색어가 단어로 컬럼에 포함된 행을 찾는 검색을 정의합니다. PostgreSQL, MySQL, MariaDB에서 실행됩니다. `WhereFullText`로 검색 필터를 적용해도 결과는 정렬되지 않습니다. 관련성이 높은 결과를 먼저 보려면 같은 검색을 `OrderByRelevance`에 전달하세요.

```go
func Search(r *web.Request) *web.Response {
	var params struct {
		Q string `json:"q"`
	}
	if err := r.QueryInto(&params); err != nil {
		return web.Fail(err)
	}

	search := db.FullText{Columns: []string{"title", "body"}, Terms: params.Q}

	posts, err := db.Table("posts").
		WhereFullText(search).
		OrderByRelevance(search).
		Limit(10).
		Get[Post](r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(posts)
}
```

<!-- The columns need a full-text index on exactly the searched columns. Create it in a migration with [`table.FullText`](schema.md#creating-indexes), for example `table.FullText("title", "body")`. -->
검색 대상 열에는 정확히 해당 열들로 구성된 전문 검색 인덱스가 필요합니다. 마이그레이션에서 [`table.FullText`](schema.md#creating-indexes)을 사용해 생성하세요. 예를 들면 `table.FullText("title", "body")`입니다.

<!-- You can customize how the database parses search terms with the `Mode` field of the `db.FullText`, and set PostgreSQL's text search configuration with its `Language` field, which is `english` unless you set another: -->
`db.FullText`의 `Mode` 필드로 데이터베이스가 검색어를 파싱하는 방식을 사용자 지정하고, `Language` 필드로 PostgreSQL의 텍스트 검색 구성을 설정할 수 있습니다. 다른 값을 설정하지 않으면 `english`입니다:

```go
search := db.FullText{
	Columns:  []string{"title", "body"},
	Terms:    `"query builder" -legacy`,
	Mode:     db.WebSearch,
	Language: "english",
}
```

<!--
| Mode | Database | Description |
| --- | --- | --- |
| `db.NaturalLanguage` | PostgreSQL, MySQL, MariaDB | The default. PostgreSQL matches rows with every word, while MySQL and MariaDB match rows with any of them |
| `db.WebSearch` | PostgreSQL | Search engine syntax: quotes for a phrase, `or`, and `-` to exclude a word |
| `db.Phrase` | PostgreSQL | Match the words next to each other, in order |
| `db.Boolean` | MySQL, MariaDB | Boolean mode: `+` before a required word, `-` before an excluded one, and `*` after a prefix |
| `db.Expanded` | MySQL, MariaDB | Expand the search with words from the best matches |
-->
| 모드 | 데이터베이스 | 설명 |
| --- | --- | --- |
| `db.NaturalLanguage` | PostgreSQL, MySQL, MariaDB | 기본값입니다. PostgreSQL은 모든 단어가 포함된 행을 찾고, MySQL과 MariaDB는 단어 중 하나라도 포함된 행을 찾습니다 |
| `db.WebSearch` | PostgreSQL | 검색 엔진 구문: 구문 검색에는 따옴표, `or`, 단어 제외에는 `-` 사용 |
| `db.Phrase` | PostgreSQL | 단어가 순서대로 서로 인접한 경우 일치 |
| `db.Boolean` | MySQL, MariaDB | 불리언 모드: 필수 단어 앞에 `+`, 제외할 단어 앞에 `-`, 접두사 뒤에 `*` 사용 |
| `db.Expanded` | MySQL, MariaDB | 가장 잘 일치하는 결과의 단어로 검색 확장 |

<!-- A query that uses another database's mode fails when it runs. PostgreSQL stems words, so "running" finds "run". MySQL doesn't, so search for `run*` in `db.Boolean` mode to match word beginnings. -->
다른 데이터베이스의 모드를 사용하는 쿼리는 실행 시 실패합니다. PostgreSQL은 어간을 추출하므로 "running"으로 "run"을 찾습니다. MySQL은 어간을 추출하지 않으므로 단어의 시작 부분과 일치시키려면 `db.Boolean` 모드에서 `run*`를 검색하세요.

<!-- MySQL and MariaDB can't search rows that aren't committed yet, and a test's rows never commit, so a test that inserts the rows it searches finds nothing. Insert them in a seeder that the test runs with [`laraveltest.SeedOnce`](testing.md#seeding-the-database), whose rows are committed. -->
MySQL과 MariaDB는 커밋되지 않은 행을 검색할 수 없으며 테스트의 행은 커밋되지 않습니다. 따라서 검색할 행을 테스트에서 삽입하면 아무것도 찾지 못합니다. 테스트에서 [`laraveltest.SeedOnce`](testing.md#seeding-the-database)로 실행하는 시더에 행을 삽입하세요. 이 행들은 커밋됩니다.

<!--
> [!WARNING]
> `db.Boolean` mode fails with a syntax error on ordinary input such as `taylor@example.com` or `C++`. Use it only for terms your application writes. For text from a search box, use the default mode on MySQL, or `db.WebSearch` on PostgreSQL.
-->
> [!WARNING]
> `db.Boolean` 모드는 `taylor@example.com` 또는 `C++` 같은 일반적인 입력에서 구문 오류로 실패합니다. 애플리케이션이 작성하는 검색어에만 사용하세요. 검색창에서 입력한 텍스트에는 MySQL의 기본 모드 또는 PostgreSQL의 `db.WebSearch`을 사용하세요.

<a name="vector-similarity"></a>
<!-- ### Vector similarity -->
### Vector similarity

<!-- Vector search finds rows by meaning rather than exact word matches. Store a vector embedding for each row and query for the rows closest to a target embedding. Vector queries run on PostgreSQL with the [pgvector](https://github.com/pgvector/pgvector) extension and on MariaDB 11.7 or later. Create the column with [`table.Vector`](schema.md#vector-columns). -->
벡터 검색은 단어의 정확한 일치 여부가 아니라 의미를 기준으로 행을 찾습니다. 각 행에 벡터 임베딩을 저장하고 대상 임베딩에 가장 가까운 행을 조회합니다. 벡터 쿼리는 [pgvector](https://github.com/pgvector/pgvector) 확장을 사용하는 PostgreSQL과 MariaDB 11.7 이상에서 실행됩니다. [`table.Vector`](schema.md#vector-columns)를 사용하여 컬럼을 생성합니다.

<!-- With the [AI SDK](ai.md#querying-embeddings), wrap plain text in `db.Embed` when inserting or updating rows and Laravel generates the embedding automatically before running the query: -->
[AI SDK](ai.md#querying-embeddings)를 사용하면 행을 삽입하거나 업데이트할 때 일반 텍스트를 `db.Embed`로 감쌀 수 있으며, Laravel이 쿼리를 실행하기 전에 임베딩을 자동으로 생성합니다:

```go
err := db.Table("documents").Insert(ctx, db.Values{
	"title":     "Napa Valley Guide",
	"embedding": db.Embed("Napa Valley has great wine."),
})
```

<!-- `WhereVectorSimilarTo(column, target, minSimilarity)` filters to rows whose similarity to the target is at least `minSimilarity`, ordering the closest matches first. Cosine similarity ranges from -1 to 1, where vectors pointing in the same direction score 1, perpendicular vectors score 0, and opposite vectors score -1. Passing a plain string generates and caches the search embedding automatically: -->
`WhereVectorSimilarTo(column, target, minSimilarity)`는 대상과의 유사도가 `minSimilarity` 이상인 행만 남기고 가장 유사한 결과부터 정렬합니다. 코사인 유사도의 범위는 -1에서 1까지이며, 같은 방향을 가리키는 벡터의 점수는 1, 수직인 벡터의 점수는 0, 반대 방향인 벡터의 점수는 -1입니다. 일반 문자열을 전달하면 검색 임베딩을 자동으로 생성하고 캐시합니다:

```go
type Document struct {
	ID        int64     `json:"id"`
	Title     string    `json:"title"`
	Embedding db.Vector `json:"-"`
}

documents, err := db.Table("documents").
	WhereVectorSimilarTo("embedding", "best wineries in Napa Valley", 0.4).
	Limit(10).
	Get[Document](ctx)
```

<!-- If you already hold an embedding vector (such as a `db.Vector`, `ai.Embedding`, or `[]float32` read back from another row), pass it directly to `Insert`, `WhereVectorSimilarTo`, or `OrderByVectorDistance` instead: -->
다른 행에서 읽어 온 `db.Vector`, `ai.Embedding` 또는 `[]float32`와 같이 이미 임베딩 벡터를 보유하고 있다면, 대신 `Insert`, `WhereVectorSimilarTo` 또는 `OrderByVectorDistance`에 직접 전달합니다:

```go
embedding := db.Vector{0.12, -0.53, 0.88}

documents, err := db.Table("documents").
	WhereVectorSimilarTo("embedding", embedding, 0.4).
	Limit(10).
	Get[Document](ctx)
```

<!-- The embedding you search with must have as many dimensions as the column. To find the closest rows however similar they are, such as the five documents nearest to a search phrase or to the document a reader is viewing, use `OrderByVectorDistance("embedding", document.Embedding)` (or pass a plain string) with a limit. A stored vector scans into a `db.Vector` field, which you may pass to either method as it is. To learn more about generating, caching, and querying embeddings, check out the [AI SDK guide](ai.md#querying-embeddings). -->
검색에 사용하는 임베딩의 차원 수는 컬럼의 차원 수와 같아야 합니다. 유사도와 관계없이 가장 가까운 행을 일정 개수만큼 찾으려면 `OrderByVectorDistance("embedding", document.Embedding)`를 사용하고 반환할 행 수를 제한합니다. 벡터 대신 일반 문자열을 전달해도 됩니다. 예를 들어 검색 문구나 독자가 보고 있는 문서에 가장 가까운 문서 다섯 개를 찾을 수 있습니다. 저장된 벡터는 `db.Vector` 필드로 스캔되며, 이를 두 메서드 중 어느 쪽에든 그대로 전달할 수 있습니다. 임베딩 생성, 캐싱, 쿼리에 관한 자세한 내용은 [AI SDK guide](ai.md#querying-embeddings)를 참고하세요.

<a name="ordering-grouping-limit-and-offset"></a>
<!-- ## Ordering, grouping, limit, and offset -->
## Ordering, grouping, limit, and offset

<!-- `OrderBy` sorts query results by a column in ascending order, and `OrderByDesc` sorts in descending order. You may chain several calls to sort by more than one column: -->
`OrderBy`는 컬럼을 기준으로 쿼리 결과를 오름차순 정렬하고 `OrderByDesc`는 내림차순으로 정렬합니다. 여러 컬럼으로 정렬하려면 여러 호출을 체이닝하세요.

```go
db.Table("users").OrderByDesc("created_at").OrderBy("name")
```

<!-- `Latest()` and `Oldest()` sort by `created_at`, newest or oldest first. You may pass another column, such as the date a post was published: -->
`Latest()`와 `Oldest()`는 `created_at`를 기준으로 각각 최신순과 오래된 순으로 정렬합니다. 게시물의 발행일과 같은 다른 컬럼을 전달할 수도 있습니다:

```go
db.Table("logins").Latest().Limit(10)
db.Table("posts").Oldest("published_at")
```

<!-- Sort by columns that can't be `NULL`, like `created_at`, because databases don't agree on where `NULL` goes. -->
데이터베이스마다 `NULL`의 정렬 위치가 다르므로, `created_at`처럼 `NULL`이 될 수 없는 컬럼을 기준으로 정렬하세요.

<!-- To sort rows by a list of values in an order you choose (for example, ticket statuses in the order your support team works through them), use `InOrderOf`. Rows whose value isn't in the list come last: -->
값 목록을 기준으로 원하는 순서대로 행을 정렬하려면(예: 지원팀이 처리하는 순서대로 티켓 상태 정렬) `InOrderOf`를 사용하세요. 값이 목록에 없는 행은 마지막에 배치됩니다:

```go
db.Table("tickets").InOrderOf("status", "escalated", "open", "pending").OrderBy("id")
```

<!-- You may use `InRandomOrder` to sort rows in random order. To remove the orderings from a reused query, like a shared feed query, call `Reorder`, and the `OrderBy` calls after it start a new ordering: -->
`InRandomOrder`를 사용하면 행을 무작위 순서로 정렬할 수 있습니다. 공유 피드 쿼리처럼 재사용하는 쿼리에서 정렬을 제거하려면 `Reorder`를 호출하세요. 그 이후의 `OrderBy` 호출부터 새 정렬이 시작됩니다:

```go
quote, err := db.Table("quotes").InRandomOrder().Value[string](ctx, "body")

newest := db.Table("posts").Latest()
byTitle := newest.Reorder().OrderBy("title")
```

<!-- To sort in a direction from the request (like `?direction=desc`), parse it with `db.ParseDirection` and pass it to `OrderByDirection`. It accepts `asc` and `desc` in any case, and anything else is an error that responds with a `400`: -->
요청에 포함된 방향(예: `?direction=desc`)으로 정렬하려면 `db.ParseDirection`로 파싱한 뒤 `OrderByDirection`에 전달하세요. 대소문자에 관계없이 `asc`와 `desc`를 허용하며, 그 외의 값은 모두 오류로 처리되어 `400`로 응답합니다:

```go
var params struct {
	Direction string `json:"direction"`
}
if err := r.QueryInto(&params); err != nil {
	return web.Fail(err)
}

direction, err := db.ParseDirection(cmp.Or(params.Direction, "asc"))
if err != nil {
	return web.Fail(err)
}

posts := db.Table("posts").OrderByDirection("title", direction)
```

<!-- The `GroupBy` and `Having` methods group query results and filter the resulting groups. Repeat the aggregate expression in `Having` rather than referencing its alias, because PostgreSQL doesn't allow column aliases in `having` clauses. `OrHaving` joins a condition with `or`, and `HavingRaw` takes any other expression: -->
`GroupBy`와 `Having`은 쿼리 결과를 그룹화하고 생성된 그룹을 필터링합니다. PostgreSQL은 `having` 절에서 컬럼 별칭을 허용하지 않으므로 `Having`에서는 별칭 대신 집계 표현식을 반복하세요. `OrHaving`은 조건을 `or`로 연결하며 `HavingRaw`는 그 외의 표현식을 받습니다.

```go
type authorCount struct {
	UserID int64
	Posts  int64
}
authors, err := db.Table("posts").
	Select("user_id").
	SelectRaw("count(*) as posts").
	GroupBy("user_id").
	Having("count(*)", ">", 10).
	Get[authorCount](ctx)
```

<!-- You may use `Limit` and `Offset` to restrict how many rows are returned or skip a given number of rows. The `ForPage(page, perPage)` method sets both at once using 1-based page numbers: -->
`Limit`과 `Offset`으로 반환할 행 수를 제한하거나 지정한 수의 행을 건너뛸 수 있습니다. `ForPage(page, perPage)`는 1부터 시작하는 페이지 번호로 둘을 한 번에 설정합니다.

```go
db.Table("users").OrderBy("id").ForPage(3, 15) // limit 15 offset 30
```

<!-- A page that lists posts often shows each post's newest comments. `Limit(3)` would give you three comments in all, so add `LimitPer("post_id")` to apply the limit to each post's comments instead. When you load comments through a model relationship, a [constrained eager load](model-relationships.md#constraining-eager-loads) with a limit does this for you: -->
게시물 목록 페이지에서는 각 게시물의 최신 댓글을 보여주는 경우가 많습니다. `Limit(3)`은 전체 댓글 세 개만 반환하므로 `LimitPer("post_id")`를 추가하여 게시물별 댓글에 제한을 적용하세요. 모델 연관관계로 댓글을 불러올 때는 limit을 지정한 [constrained eager load](model-relationships.md#constraining-eager-loads)가 이를 처리합니다.

```go
newest := db.Table("comments").
	WhereIn("post_id", postIDs).
	Latest().
	Limit(3).
	LimitPer("post_id")
```

<!-- To read the current page from the request and generate pagination links automatically, use `Paginate` instead. To learn more, check out the [pagination](pagination.md) guide. -->
요청에서 현재 페이지를 읽고 페이지네이션 링크를 자동 생성하려면 `Paginate`를 사용하세요. 자세한 내용은 [pagination](pagination.md) 가이드를 참고하세요.

<!-- If you reuse a paged query for an export, call `WithoutLimit` to remove the row limit and `Offset(0)` to start at the first row. The original query still returns the requested page: -->
페이지가 지정된 쿼리를 내보내기에 재사용할 경우, `WithoutLimit`를 호출해 행 제한을 제거하고 `Offset(0)`을 호출해 첫 번째 행부터 시작합니다. 원래 쿼리는 여전히 요청된 페이지를 반환합니다:

```go
page := db.Table("users").OrderBy("id").ForPage(3, 15)
allUsers := page.WithoutLimit().Offset(0)
```

<a name="conditional-clauses"></a>
<!-- ## Conditional clauses -->
## Conditional clauses

<!-- On a search page, visitors may fill in any combination of filters. `WhereContainsIf` and `WhereEqIf` apply their clauses only when the first argument is true. -->
검색 페이지에서 방문자는 필터를 자유롭게 조합해 입력할 수 있습니다. `WhereContainsIf`와 `WhereEqIf`는 첫 번째 인수가 true일 때만 해당 절을 적용합니다.

<!-- For example, pass the `Present` field of a [`validation.Sometimes`](validation.md#fields-a-request-may-leave-out) value to distinguish `?votes=0` from a missing filter. The first finds posts without votes, while omitting `votes` lists posts with any number of votes: -->
예를 들어 `?votes=0`와 필터가 없는 경우를 구분하려면 [`validation.Sometimes`](validation.md#fields-a-request-may-leave-out) 값의 `Present` 필드를 전달합니다. 전자는 투표가 없는 게시물을 찾고, `votes`를 생략하면 투표 수에 관계없이 게시물을 나열합니다:

```go
func Search(r *web.Request) *web.Response {
	var filters struct {
		Title string                    `json:"title"`
		Votes validation.Sometimes[int] `json:"votes"`
	}
	if err := r.QueryInto(&filters); err != nil {
		return web.Fail(err)
	}

	posts, err := db.Table("posts").
		WhereContainsIf(filters.Title != "", "title", filters.Title).
		WhereEqIf(filters.Votes.Present, "votes", filters.Votes.Value).
		Latest().
		Get[Post](r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(posts)
}
```

<!-- If the author dropdown uses `0` for all authors, use `WhereEqIf(authorID != 0, "user_id", authorID)`. To apply several clauses together, use [`When`](models.md#scopes). -->
작성자 드롭다운에서 모든 작성자를 나타내는 데 `0`를 사용한다면 `WhereEqIf(authorID != 0, "user_id", authorID)`을 사용합니다. 여러 절을 함께 적용하려면 [`When`](models.md#scopes)를 사용합니다.

<!-- When several queries share the same constraints, extract them into a function that accepts and returns a `*db.Query`, and apply it with `Scope`: -->
여러 쿼리가 같은 제약 조건을 공유한다면 `*db.Query`를 받아 반환하는 함수로 추출하고 `Scope`로 적용하세요.

```go
func published(q *db.Query) *db.Query {
	return q.WhereEq("status", "published").WhereNotNull("published_at")
}

posts := db.Table("posts").Scope(published).Latest("published_at").Limit(10)
count, err := db.Table("posts").Scope(published).WhereEq("user_id", 42).Count(ctx)
```

<a name="joins"></a>
<!-- ## Joins -->
## Joins

<!-- You may join other tables to your query using `Join`, `LeftJoin`, and `RightJoin`. Each method accepts a table name, which may have an alias, and two columns to compare with an operator. In a joined query, name each column with its table (for example, `o.id`) and scan a left join's columns into pointer fields, because they're `NULL` when no row matches: -->
`Join`, `LeftJoin`, `RightJoin`를 사용하여 쿼리에 다른 테이블을 조인할 수 있습니다. 각 메서드는 별칭을 지정할 수 있는 테이블 이름과 연산자로 비교할 두 열을 받습니다. 조인된 쿼리에서는 각 열의 이름에 테이블을 함께 지정하고(예: `o.id`), 왼쪽 조인의 열은 일치하는 행이 없을 때 `NULL`이므로 포인터 필드로 스캔하세요:

```go
type orderLine struct {
	ID       int64
	Email    string
	Refunded *int64
}
lines, err := db.Table("orders as o").
	Join("users as u", "u.id", "=", "o.user_id").
	LeftJoin("refunds as r", "r.order_id", "=", "o.id").
	Select("o.id", "u.email", "r.amount as refunded").
	Get[orderLine](ctx)
```

<!-- When a join needs more than one condition, like matching only approved refunds, use `JoinOn`, `LeftJoinOn`, or `RightJoinOn`. The function you pass adds the join's conditions, with `WhereColumn` for columns and the other `Where` methods for values: -->
승인된 환불만 일치시키는 경우처럼 조인에 둘 이상의 조건이 필요하면 `JoinOn`, `LeftJoinOn` 또는 `RightJoinOn`를 사용하세요. 전달한 함수는 열에는 `WhereColumn`를, 값에는 다른 `Where` 메서드를 사용하여 조인 조건을 추가합니다:

```go
refunds := db.Table("orders as o").
	LeftJoinOn("refunds as r", func(q *db.Query) *db.Query {
		return q.WhereColumn("r.order_id", "=", "o.id").WhereEq("r.status", "approved")
	}).
	Select("o.id", "r.amount as refunded")
```

<!-- For a Cartesian product with no join condition, use `CrossJoin`: -->
조인 조건 없는 데카르트 곱에는 `CrossJoin`을 사용하세요.

```go
variants := db.Table("sizes").CrossJoin("colors")
```

<!-- You may also join against a subquery with `JoinSub` or `LeftJoinSub`, giving it an alias. For example, this query joins each user with the timestamp of their most recent post: -->
별칭과 함께 `JoinSub`나 `LeftJoinSub`를 사용하여 서브쿼리를 조인할 수도 있습니다. 예를 들어 다음 쿼리는 각 사용자와 가장 최근 게시물의 타임스탬프를 조인합니다.

```go
latest := db.Table("posts").
	Select("user_id").
	SelectRaw("max(created_at) as last_posted_at").
	GroupBy("user_id")

authors := db.Table("users").
	JoinSub(latest, "latest", "latest.user_id", "=", "users.id").
	Select("users.name", "latest.last_posted_at")
```

<!-- You may also pass a subquery and an alias to `db.TableSub` to query directly from a derived table, for example to find the customers who have spent more than 1,000 in total: -->
`db.TableSub`에 하위 쿼리와 별칭을 전달하여 파생 테이블에서 직접 쿼리할 수도 있습니다. 예를 들어, 총 지출액이 1,000를 초과하는 고객을 찾을 수 있습니다:

```go
totals := db.Table("orders").Select("user_id").SelectRaw("sum(total) as spent").GroupBy("user_id")

bigSpenders, err := db.TableSub(totals, "totals").WhereGt("spent", 1000).Pluck[int64](ctx, "user_id")
```

<a name="unions"></a>
<!-- ## Unions -->
## Unions

<!-- You may combine the results of two or more queries using `Union`, which removes duplicate rows, or `UnionAll`, which keeps all rows. The queries must select the same number of columns. The first query's order, limit, and offset apply to the combined result set, and `Count`, `Exists`, and the [paginators](pagination.md) count the combined rows: -->
중복 행을 제거하는 `Union`이나 모든 행을 유지하는 `UnionAll`로 두 개 이상의 쿼리 결과를 결합할 수 있습니다. 쿼리들이 선택하는 컬럼 수는 같아야 합니다. 첫 쿼리의 정렬, limit, offset은 결합한 결과 집합에 적용되고 `Count`, `Exists`, [paginators](pagination.md)는 결합한 행을 기준으로 계산합니다.

```go
noFirstName := db.Table("users").Select("id", "email").WhereNull("first_name")

type userEmail struct {
	ID    int64
	Email string
}
users, err := db.Table("users").
	Select("id", "email").
	WhereNull("last_name").
	Union(noFirstName).
	OrderBy("id").
	Get[userEmail](ctx)
```

<a name="raw-expressions"></a>
<!-- ## Raw expressions -->
## Raw expressions

<!-- Sometimes you may need to insert a SQL expression that the query builder doesn't directly model, such as a window function or custom arithmetic. The raw methods embed your SQL in the query, and bind a value for each `?`, as a [raw query](database.md#binding-values) does. To bind a list, pass it with [`db.In`](database.md#binding-values): -->
윈도 함수나 사용자 정의 산술 연산처럼 쿼리 빌더가 직접 표현하지 않는 SQL 표현식을 넣어야 할 수 있습니다. raw 메서드는 SQL을 쿼리에 삽입하고 [raw query](database.md#binding-values)처럼 각 `?`에 값을 바인딩합니다. 목록을 바인딩하려면 [`db.In`](database.md#binding-values)으로 전달하세요.

<!--
| Method | Adds |
| --- | --- |
| `SelectRaw(sql, args...)` | A selected column |
| `WhereRaw(sql, args...)`, `OrWhereRaw(sql, args...)` | A condition, in parentheses |
| `HavingRaw(sql, args...)` | A condition on the groups |
| `OrderByRaw(sql, args...)` | An ordering |
-->
| 메서드 | 추가 항목 |
| --- | --- |
| `SelectRaw(sql, args...)` | 선택한 열 |
| `WhereRaw(sql, args...)`, `OrWhereRaw(sql, args...)` | 괄호로 묶인 조건 |
| `HavingRaw(sql, args...)` | 그룹에 대한 조건 |
| `OrderByRaw(sql, args...)` | 정렬 |

```go
multiplier, minimum := 1.5, 1000
seasons := []int{2025, 2026}

type rankedPlayer struct {
	Name     string
	Position int64
}
ranked, err := db.Table("players").
	Select("name").
	SelectRaw("rank() over (order by score desc) as position").
	WhereRaw("score * ? > ?", multiplier, minimum).
	WhereRaw("season in (?)", db.In(seasons)).
	OrderByRaw("score * ? desc", multiplier).
	Get[rankedPlayer](ctx)
```

<!-- To use an expression where a value goes (for example, posts with more than twice as many votes as downvotes), wrap it in `db.Raw`. A `db.Raw` works as the value in `Where`, an insert, or an update: -->
값이 들어갈 자리에 표현식을 사용하려면(예: 추천 수가 비추천 수의 두 배보다 많은 게시물), 표현식을 `db.Raw`로 감싸세요. `db.Raw`는 `Where`, 삽입 또는 업데이트에서 값으로 사용할 수 있습니다:

```go
db.Table("posts").WhereGt("votes", db.Raw("downvotes * ?", 2))
```

<!--
> [!WARNING]
> Laravel embeds a raw expression's SQL in the query verbatim. Pass input as an argument for a `?`, and never build the SQL string from user input.
-->
> [!WARNING]
> Laravel은 원시 표현식의 SQL을 쿼리에 그대로 삽입합니다. 입력은 `?`의 인수로 전달하고, 사용자 입력으로 SQL 문자열을 만들지 마세요.

<a name="inserts"></a>
<!-- ## Inserts -->
## Inserts

<!-- The write methods below operate directly on database tables via `db.Table`. If you're working with models, use [`model.Create`](models.md#creating-models) instead, so Laravel sets the model's timestamps for you. The query builder doesn't set timestamp columns like `created_at`, so include them yourself. -->
아래 쓰기 메서드는 `db.Table`를 통해 데이터베이스 테이블에서 직접 동작합니다. 모델을 사용하는 경우에는 대신 [`model.Create`](models.md#creating-models)를 사용하면 Laravel이 모델의 타임스탬프를 설정해 줍니다. 쿼리 빌더는 `created_at`와 같은 타임스탬프 컬럼을 설정하지 않으므로 직접 포함하세요.

<!-- Use `Insert` with a `db.Values` map from column names to values to insert a new row into a table: -->
테이블에 새 행을 삽입하려면 컬럼 이름을 값에 매핑하는 `db.Values` 맵과 함께 `Insert`를 사용하세요:

```go
err := db.Table("users").Insert(ctx, db.Values{
	"name":  "Taylor",
	"email": "taylor@example.com",
	"votes": 0,
})
```

<!-- To insert multiple rows in a single statement, pass several `db.Values` that all specify the same columns. When the rows come from a slice, pass it with `...`: -->
여러 행을 한 문장으로 삽입하려면 동일한 컬럼을 지정하는 `db.Values` 여러 개를 전달하세요. 행들이 슬라이스에 있다면 `...`로 전달하세요.

```go
emails := []string{"taylor@example.com", "abigail@example.com", "jess@example.com"}

rows := make([]db.Values, len(emails))
for i, email := range emails {
	rows[i] = db.Values{"email": email, "subscribed": true}
}

err := db.Table("subscribers").Insert(ctx, rows...)
```

<!-- Because each value is sent as a bound parameter, very large batch inserts can hit your database's parameter limit. For large imports, split the rows into chunks with `slices.Chunk(rows, 1000)` and run a separate `Insert` for each chunk. -->
각 값이 바인딩된 매개변수로 전송되므로, 매우 큰 일괄 삽입은 데이터베이스의 매개변수 한도에 도달할 수 있습니다. 대량의 데이터를 가져올 때는 `slices.Chunk(rows, 1000)`로 행을 청크로 나누고 각 청크에 대해 별도의 `Insert`를 실행하세요.

<!-- If the table has an auto-incrementing ID, use `InsertGetID` to insert a row and retrieve its generated `id`, for example to redirect to the new row's page. On MySQL and MariaDB, `id` must be the table's auto-increment column: -->
테이블에 자동 증가 ID가 있다면 `InsertGetID`를 사용하여 행을 삽입하고 생성된 `id`를 가져오세요. 예를 들어 새 행의 페이지로 리디렉션할 때 사용할 수 있습니다. MySQL과 MariaDB에서는 `id`가 테이블의 자동 증가 컬럼이어야 합니다:

```go
func Store(r *web.Request) *web.Response {
	var form struct {
		Title string `json:"title"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}

	now := date.Now(r)

	id, err := db.Table("posts").InsertGetID(r, db.Values{
		"title":      form.Title,
		"created_at": now,
		"updated_at": now,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", id)
}
```

<!-- In your application, [validate](validation.md) the input before you insert it. -->
애플리케이션에서 입력을 삽입하기 전에 [validate](validation.md)하세요.

<!-- To silently skip rows that would violate a unique index, use `InsertOrIgnore`. It returns how many rows it inserted: -->
유니크 인덱스를 위반하는 행을 조용히 건너뛰려면 `InsertOrIgnore`를 사용하세요. 삽입한 행 수를 반환합니다.

```go
inserted, err := db.Table("users").InsertOrIgnore(ctx,
	db.Values{"id": 1, "email": "taylor@example.com"},
	db.Values{"id": 2, "email": "abigail@example.com"},
)
```

<!--
> [!WARNING]
> `InsertOrIgnore` may also hide errors other than duplicates. For example, MySQL and MariaDB may shorten a string that's too long for its column and insert the row anyway. Use `Insert` when invalid data must return an error.
-->
> [!WARNING]
> `InsertOrIgnore`는 중복 외의 오류도 숨길 수 있습니다. 예를 들어 MySQL과 MariaDB는 컬럼에 비해 너무 긴 문자열을 줄이고 행을 그대로 삽입할 수 있습니다. 유효하지 않은 데이터에 대해 오류를 반환해야 한다면 `Insert`를 사용합니다.

<!-- To insert rows directly from the results of another query, use `InsertUsing`. It fills the columns you name in the same order as the subquery's selected columns, and returns how many rows it inserted: -->
다른 쿼리 결과에서 직접 행을 삽입하려면 `InsertUsing`을 사용하세요. 지정한 컬럼을 서브쿼리가 선택한 컬럼 순서대로 채우고 삽입한 행 수를 반환합니다.

```go
inactive := db.Table("users").Select("id", "email").WhereEq("active", false)

archived, err := db.Table("archived_users").InsertUsing(ctx, []string{"user_id", "email"}, inactive)
```

<a name="upserts"></a>
<!-- ### Upserts -->
### Upserts

<!-- The `Upsert` method inserts rows that don't exist yet and updates matching rows that already do. The first argument after the context provides the rows to insert, the second lists the unique columns that identify existing records, and the third lists the columns to update when a matching row is found: -->
`Upsert`는 아직 없는 행은 삽입하고 이미 일치하는 행이 있으면 갱신합니다. 컨텍스트 다음의 첫 번째 인수는 삽입할 행, 두 번째는 기존 레코드를 식별하는 고유 컬럼 목록, 세 번째는 일치하는 행을 찾았을 때 갱신할 컬럼 목록입니다.

```go
_, err := db.Table("flights").Upsert(ctx,
	[]db.Values{
		{"departure": "Oakland", "destination": "San Diego", "price": 99},
		{"departure": "Chicago", "destination": "New York", "price": 150},
	},
	[]string{"departure", "destination"},
	[]string{"price"},
)
```

<!-- The identifying columns must have a unique index. Pass `nil` as the last argument to update every column that isn't one of them. -->
식별 컬럼에는 유니크 인덱스가 있어야 합니다. 마지막 인수에 `nil`을 전달하면 식별 컬럼을 제외한 모든 컬럼을 갱신합니다.

<!-- When you need to compute updated values from the existing row rather than replacing them outright, use `UpsertSet`, which takes the values to set instead of a list of columns, and reference the incoming values with `db.Excluded(column)`. Qualify existing columns with the table name so PostgreSQL can distinguish them from incoming values. For example, this upsert increments a page's view count when the path already exists: -->
단순히 값을 대체하지 않고 기존 행을 바탕으로 새 값을 계산해야 한다면 컬럼 목록 대신 설정할 값을 받는 `UpsertSet`을 사용하고, `db.Excluded(column)`으로 들어오는 값을 참조하세요. PostgreSQL이 들어오는 값과 구분할 수 있도록 기존 컬럼에는 테이블 이름을 붙이세요. 예를 들어 다음 upsert는 경로가 이미 존재하면 페이지 조회 수를 증가시킵니다.

```go
_, err := db.Table("page_views").UpsertSet(ctx,
	[]db.Values{{"path": "/", "views": 1}},
	[]string{"path"},
	db.Values{"views": db.Raw("page_views.views + ?", db.Excluded("views"))},
)
```

<a name="updates"></a>
<!-- ## Updates -->
## Updates

<!-- Use `Update` with `db.Values` to modify rows matching your query constraints. It returns the number of matched rows, and each value may be a Go value, a `db.Raw` expression, or a [`validation.Sometimes`](validation.md#fields-a-request-may-leave-out) field (which writes the value when present and omits the column when absent): -->
쿼리 제약 조건에 일치하는 행을 수정하려면 `db.Values`와 함께 `Update`를 사용하세요. 일치한 행 수를 반환하며 각 값에는 Go 값, `db.Raw` 표현식 또는 [`validation.Sometimes`](validation.md#fields-a-request-may-leave-out) 필드를 사용할 수 있습니다. 이 필드는 값이 있으면 쓰고 없으면 컬럼을 생략합니다.

```go
_, err := db.Table("users").
	WhereEq("id", 1).
	Update(ctx, db.Values{"votes": db.Raw("votes + ?", 1), "name": "Taylor"})
```

<!-- For updating numeric columns such as counters or balances, the query builder provides `Increment` and `Decrement`. For money and other exact amounts, pass a `numeric.Decimal`: -->
카운터나 잔액 같은 숫자 컬럼을 갱신할 수 있도록 쿼리 빌더는 `Increment`와 `Decrement`를 제공합니다. 금액이나 다른 정확한 수량에는 `numeric.Decimal`을 전달하세요.

```go
_, err := db.Table("users").WhereEq("id", 1).Increment(ctx, "votes", 5)

_, err = db.Table("accounts").WhereEq("id", 42).Decrement(ctx, "balance", numeric.MustParse("25.00"))
```

<!-- To update a single field inside a JSON column without overwriting the rest of the document, use `->` syntax in the column key: -->
JSON 문서의 나머지를 덮어쓰지 않고 컬럼 내부의 필드 하나만 갱신하려면 컬럼 키에 `->` 구문을 사용하세요.

```go
_, err := db.Table("users").WhereEq("id", 1).Update(ctx, db.Values{"options->theme": "dark"})
```

<!-- Table-level updates and deletes can't include joins, groups, ordering, or limits, and return an error if they do. If you need to constrain a write using those clauses, filter by a subquery like `WhereIn("id", db.Table(...))` instead. -->
테이블 수준의 업데이트와 삭제에는 조인, 그룹화, 정렬 또는 제한을 포함할 수 없으며, 포함하면 오류를 반환합니다. 이러한 절을 사용하여 쓰기 대상을 제한해야 한다면 대신 `WhereIn("id", db.Table(...))`와 같은 서브쿼리로 필터링하세요.

<a name="update-or-insert"></a>
<!-- ### Update or insert -->
### Update or insert

<!-- If you want to update an existing record or insert it if no matching record exists, use `UpdateOrInsert`. The first `db.Values` argument defines the attributes used to locate an existing row, and the second provides the values to update or insert: -->
기존 레코드를 갱신하고, 일치하는 레코드가 없으면 삽입하려면 `UpdateOrInsert`를 사용하세요. 첫 번째 `db.Values` 인수는 기존 행을 찾는 속성을 정의하고 두 번째 인수는 갱신하거나 삽입할 값을 제공합니다.

```go
err := db.Table("users").UpdateOrInsert(ctx,
	db.Values{"email": "taylor@example.com"},
	db.Values{"name": "Taylor", "votes": 2},
)
```

<!-- Because `UpdateOrInsert` checks for a matching row before writing, two concurrent requests may both insert. Prefer [`Upsert`](#upserts) when you need atomic conflict handling. -->
`UpdateOrInsert`는 쓰기 전에 일치하는 행이 있는지 확인하므로, 두 개의 동시 요청이 모두 삽입을 수행할 수 있습니다. 원자적 충돌 처리가 필요할 때는 [`Upsert`](#upserts)를 우선 사용하세요.

<a name="updating-from-another-source"></a>
<!-- ### Updating from another source -->
### Updating from another source

<!-- Sometimes each row needs a different new value, and those values come from another table or query. For example, a store that processes a day of returns at once needs to add a different quantity to each product's stock. Use `UpdateFrom` to update every product in one statement. Pass it the source of the values, a function that pairs its rows with the table's rows, and the values to set: -->
각 행에 서로 다른 새 값이 필요하고, 그 값이 다른 테이블이나 쿼리에서 오는 경우가 있습니다. 예를 들어 하루 동안의 반품을 한꺼번에 처리하는 상점에서는 각 상품의 재고에 서로 다른 수량을 더해야 합니다. `UpdateFrom`를 사용하면 하나의 구문으로 모든 상품을 업데이트할 수 있습니다. 값의 소스, 소스의 행과 테이블의 행을 연결하는 함수, 설정할 값을 전달합니다:

```go
returned := db.Table("returns as r").
	Select("product_id").
	SelectRaw("sum(quantity) as quantity").
	WhereNull("processed_at").
	GroupBy("product_id")

updated, err := db.Table("products").UpdateFrom(ctx, returned,
	func(q *db.Query) *db.Query {
		return q.WhereColumn("r.product_id", "=", "products.id")
	},
	db.Values{"stock": db.Raw("products.stock + r.quantity")},
)
```

<!-- The source may be a query, whose rows you read under its table's name or alias, or the name of a table. Products without a matching row keep their stock. Because the statement reads two sources, qualify each column you read with its table, as in `products.stock`. The source should have at most one row for each row you update, so group it first when it could have more. Model queries provide `UpdateFrom` too, and it sets the model's `updated_at` column. -->
소스는 쿼리이거나 테이블 이름일 수 있습니다. 쿼리인 경우 해당 테이블의 이름이나 별칭으로 행을 읽습니다. 일치하는 행이 없는 상품의 재고는 그대로 유지됩니다. 이 구문은 두 소스를 읽으므로 `products.stock`처럼 읽는 각 컬럼에 테이블을 명시해야 합니다. 소스에는 업데이트할 각 행에 대해 최대 하나의 행이 있어야 하므로, 행이 더 있을 수 있다면 먼저 그룹화합니다. 모델 쿼리도 `UpdateFrom`를 제공하며, 이 메서드는 모델의 `updated_at` 컬럼을 설정합니다.

<!-- If the new values are already in your application, such as the counts from a warehouse scan, you may pass them as a `db.Raw` source instead. On PostgreSQL, `unnest` turns slices into rows: -->
창고 스캔에서 얻은 수량처럼 새 값이 이미 애플리케이션에 있다면 대신 `db.Raw` 소스로 전달할 수 있습니다. PostgreSQL에서는 `unnest`이 슬라이스를 행으로 변환합니다:

```go
ids := []int64{1, 2, 3}
counts := []int64{40, 12, 0}

_, err := db.Table("products").UpdateFrom(ctx,
	db.Raw("unnest(?::bigint[], ?::bigint[]) as counted (id, stock)", ids, counts),
	func(q *db.Query) *db.Query {
		return q.WhereColumn("counted.id", "=", "products.id")
	},
	db.Values{"stock": db.Raw("counted.stock")},
)
```

<a name="deletes"></a>
<!-- ## Deletes -->
## Deletes

<!-- Use `Delete` to remove rows matching your query constraints. It returns the number of deleted rows. To remove every row from a table and reset its auto-increment counter, call `Truncate`: -->
쿼리 제약 조건에 일치하는 행을 제거하려면 `Delete`를 사용하세요. 삭제된 행 수를 반환합니다. 테이블의 모든 행을 제거하고 자동 증가 카운터를 초기화하려면 `Truncate`를 호출하세요.

```go
_, err := db.Table("users").WhereLt("votes", 10).Delete(ctx)

err = db.Table("sessions").Truncate(ctx)
```

<!-- On PostgreSQL and MySQL, `Truncate` fails on a table that another table's foreign key refers to, so empty such a table with `Delete` instead. -->
PostgreSQL과 MySQL에서 다른 테이블의 외래 키가 참조하는 테이블에 `Truncate`를 실행하면 실패하므로, 이런 테이블은 `Delete`로 비우세요.

<a name="connections-and-transactions"></a>
<!-- ## Connections and transactions -->
## Connections and transactions

<!-- Queries run against your default database connection unless the context selects another configured connection. Use `db.Connection` to get a context whose queries run on a connection by name: -->
컨텍스트에서 설정된 다른 연결을 선택하지 않으면 쿼리는 기본 데이터베이스 연결에서 실행됩니다. `db.Connection`으로 이름에 해당하는 연결에서 쿼리하는 컨텍스트를 얻으세요.

```go
reporting := db.Connection(ctx, "reporting")

signups, err := db.Table("events").WhereEq("kind", "signup").Count(reporting)
```

<!-- Inside a `db.Transaction` function, every query you run with the function's context runs within the transaction, so all statements commit or roll back together: -->
`db.Transaction` 함수 안에서 해당 함수의 컨텍스트로 실행하는 모든 쿼리는 트랜잭션에 포함되므로 모든 문장이 함께 커밋되거나 롤백됩니다.

```go
func Transfer(ctx context.Context, from, to, amount int64) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		_, err := db.Table("accounts").
			WhereEq("id", from).
			Decrement(ctx, "balance", amount)
		if err != nil {
			return err
		}

		_, err = db.Table("accounts").
			WhereEq("id", to).
			Increment(ctx, "balance", amount)
		if err != nil {
			return err
		}

		return db.Table("transfers").Insert(ctx, db.Values{
			"from_id": from,
			"to_id":   to,
			"amount":  amount,
		})
	})
}
```

<!-- When a connection is configured with [read and write connections](database.md#read-and-write-connections), read queries use a replica automatically. To force a specific query to read from the writer instead, for example when reading a row another request recently wrote, pass `db.Writer(r)` as its context: -->
연결에 [read and write connections](database.md#read-and-write-connections)이 구성되어 있으면 읽기 쿼리는 자동으로 복제본을 사용합니다. 예를 들어 다른 요청이 최근에 쓴 행을 읽을 때처럼 특정 쿼리가 대신 쓰기 서버에서 읽도록 강제하려면 컨텍스트로 `db.Writer(r)`을 전달하세요:

```go
order, err := db.Table("orders").Find[Order](db.Writer(r), id)
```

<a name="pessimistic-locking"></a>
<!-- ### Pessimistic locking -->
### Pessimistic locking

<!-- When two concurrent requests read and update the same row, like an account balance, one write can silently overwrite the other. Inside a transaction, you can prevent race conditions with `LockForUpdate`, which blocks other transactions from changing or locking the selected rows until your transaction ends, or `SharedLock`, which allows other reads while preventing changes: -->
동시에 실행되는 두 요청이 계좌 잔액처럼 동일한 행을 읽고 업데이트하면 한 쓰기가 다른 쓰기를 아무런 경고 없이 덮어쓸 수 있습니다. 트랜잭션 내에서는 트랜잭션이 끝날 때까지 다른 트랜잭션이 선택한 행을 변경하거나 잠그지 못하도록 하는 `LockForUpdate` 또는 다른 읽기는 허용하면서 변경은 막는 `SharedLock`을 사용하여 경쟁 상태를 방지할 수 있습니다:

```go
var ErrInsufficientFunds = errors.New("the account's balance is too low")

func Withdraw(ctx context.Context, id, amount int64) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		balance, err := db.Table("accounts").
			WhereEq("id", id).
			LockForUpdate().
			Value[int64](ctx, "balance")
		if err != nil {
			return err
		}
		if balance < amount {
			return ErrInsufficientFunds
		}

		_, err = db.Table("accounts").WhereEq("id", id).Decrement(ctx, "balance", amount)

		return err
	})
}
```

<!-- Locking queries always run against the writer. SQLite doesn't support row-level locks, so both methods do nothing there, but because it permits only one writer at a time, you can safely retry contested transactions with [`db.TransactionWithAttempts`](database.md#handling-deadlocks). -->
잠금 쿼리는 항상 쓰기 연결에서 실행됩니다. SQLite는 행 수준 잠금을 지원하지 않으므로 두 메서드 모두 아무 작업도 하지 않습니다. 하지만 한 번에 쓰기 작업 하나만 허용하므로 [`db.TransactionWithAttempts`](database.md#handling-deadlocks)로 충돌한 트랜잭션을 안전하게 재시도할 수 있습니다.

<a name="skipping-or-failing-on-locked-rows"></a>
<!-- #### Skipping or failing on locked rows -->
#### Skipping or failing on locked rows

<!-- By default, a locking query waits until conflicting locks are released. Call `SkipLocked` to omit rows locked by other transactions, which is useful when multiple workers claim jobs from a shared table, or `NoWait` to fail immediately when a row is locked. For that error, `db.FailureOf` returns `db.LockTimeout`. Both methods lock the rows for update when the query has no lock of its own. On MySQL, both methods require MySQL 8.0 or later, and on MariaDB, they require MariaDB 10.6 or later: -->
기본적으로 잠금 쿼리는 충돌하는 잠금이 해제될 때까지 기다립니다. 다른 트랜잭션이 잠근 행을 제외하려면 `SkipLocked`를 호출하세요. 여러 워커가 공유 테이블에서 잡을 가져올 때 유용합니다. 행이 잠겨 있으면 즉시 실패하게 하려면 `NoWait`를 호출하세요. 이 오류에 대해 `db.FailureOf`는 `db.LockTimeout`을 반환합니다. 쿼리에 자체 잠금이 없으면 두 메서드는 갱신용으로 행을 잠급니다. MySQL에서는 두 메서드 모두 MySQL 8.0 이상, MariaDB에서는 MariaDB 10.6 이상이 필요합니다.

```go
id, err := db.Table("exports").
	WhereNull("started_at").
	OrderBy("id").
	SkipLocked().
	Value[int64](ctx, "id")
```

<a name="locking-specific-tables"></a>
<!-- #### Locking specific tables -->
#### Locking specific tables

<!-- When a query joins other tables, a lock covers the rows of every table it reads. If you only intend to change one of them, call `LockOnly` with that table's name or alias, so other transactions may still lock the rest. For example, this query locks an order but not its customer. On MySQL, `LockOnly` requires MySQL 8.0 or later, and MariaDB locks the rows of every table regardless: -->
쿼리가 다른 테이블을 조인하면 읽는 모든 테이블의 행에 잠금이 적용됩니다. 그중 하나만 변경하려는 경우 해당 테이블의 이름이나 별칭을 지정해 `LockOnly`를 호출하면 다른 트랜잭션이 나머지 테이블을 잠글 수 있습니다. 예를 들어 다음 쿼리는 주문을 잠그지만 해당 고객은 잠그지 않습니다. MySQL에서 `LockOnly`를 사용하려면 MySQL 8.0 이상이 필요하며, MariaDB는 이와 관계없이 모든 테이블의 행을 잠급니다:

```go
status, err := db.Table("orders as o").
	Join("customers as c", "c.id", "=", "o.customer_id").
	WhereEq("o.id", 42).
	WhereEq("c.active", true).
	LockForUpdate().
	LockOnly("o").
	Value[string](ctx, "o.status")
```

<a name="non-key-updates"></a>
<!-- #### Non-key updates -->
#### Non-key updates

<!-- On PostgreSQL, `LockForUpdate` also makes other transactions wait before they insert a row whose foreign key references the locked row, such as a new order for a locked customer. If you won't change the locked row's key or delete the row, use `LockForNoKeyUpdate` to let those inserts through. MySQL and MariaDB have no such lock, so there it works like `LockForUpdate`: -->
PostgreSQL에서 `LockForUpdate`는 잠긴 고객의 새 주문처럼 외래 키가 잠긴 행을 참조하는 행을 다른 트랜잭션이 삽입하기 전에 해당 트랜잭션을 대기시키기도 합니다. 잠긴 행의 키를 변경하거나 행을 삭제하지 않을 예정이라면 `LockForNoKeyUpdate`를 사용하여 그런 삽입을 허용합니다. MySQL과 MariaDB에는 이러한 잠금이 없으므로 해당 데이터베이스에서는 `LockForUpdate`처럼 동작합니다:

```go
credit, err := db.Table("customers").
	WhereEq("id", 7).
	LockForNoKeyUpdate().
	Value[int64](ctx, "credit")
```

<a name="debugging"></a>
<!-- ## Debugging -->
## Debugging

<!-- To inspect the SQL and bound values a query will send to the database without running it, call `ToSQL`: -->
쿼리를 실행하지 않고 데이터베이스에 보낼 SQL과 바인딩 값을 확인하려면 `ToSQL`을 호출하세요.

```go
sql, args, err := db.Table("users").WhereGt("votes", 100).ToSQL(ctx)

// On PostgreSQL, sql is: select * from "users" where "votes" > $1
// and args is []any{100}.
```

<!-- To see every query your application runs, set `LOG_LEVEL` to `debug`. To act on each query, for example to report slow queries, register a [query listener](database.md#listening-for-queries). -->
애플리케이션이 실행하는 모든 쿼리를 보려면 `LOG_LEVEL`을 `debug`로 설정하세요. 예를 들어 느린 쿼리를 보고하는 등 각 쿼리에 대해 작업을 수행하려면 [query listener](database.md#listening-for-queries)을 등록하세요.
