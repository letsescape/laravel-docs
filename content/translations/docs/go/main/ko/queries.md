<!-- # Database: query builder -->
# Database: query builder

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
    - [Limiting each group](#limiting-each-group)
- [Conditional clauses](#conditional-clauses)
- [Joins](#joins)
    - [Subquery joins and sources](#subquery-joins-and-sources)
- [Unions](#unions)
- [Raw expressions](#raw-expressions)
- [Inserts](#inserts)
    - [Upserts](#upserts)
- [Updates](#updates)
- [Deletes](#deletes)
- [Returning the rows a write changes](#returning-the-rows-a-write-changes)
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
    - [Limiting each group](#limiting-each-group)
- [Conditional clauses](#conditional-clauses)
- [Joins](#joins)
    - [Subquery joins and sources](#subquery-joins-and-sources)
- [Unions](#unions)
- [Raw expressions](#raw-expressions)
- [Inserts](#inserts)
    - [Upserts](#upserts)
- [Updates](#updates)
- [Deletes](#deletes)
- [Returning the rows a write changes](#returning-the-rows-a-write-changes)
- [Pessimistic locking](#pessimistic-locking)
- [Debugging](#debugging)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most of an application's database work is reading and writing rows, such as listing the newest posts, counting a user's orders, or marking a batch of records as archived. The query builder lets you write those queries as Go method calls and scan the rows into your own structs. Laravel writes the SQL for your database, binds every value as a parameter, and runs the query. The same query works on PostgreSQL, MySQL, MariaDB, and SQLite, on the same connections and in the same transactions as [raw queries](database.md#running-queries). Because [models](models.md) build on the query builder, the clauses on this page work in model queries too. -->
애플리케이션의 데이터베이스 작업은 대부분 최신 게시물 목록 조회, 사용자의 주문 수 집계, 여러 레코드를 보관된 상태로 표시하는 것처럼 행을 읽고 쓰는 작업입니다. 쿼리 빌더를 사용하면 이러한 쿼리를 Go 메서드 호출로 작성하고 행을 직접 정의한 구조체로 스캔할 수 있습니다. Laravel은 데이터베이스에 맞는 SQL을 작성하고, 모든 값을 매개변수로 바인딩한 다음 쿼리를 실행합니다. 동일한 쿼리가 PostgreSQL, MySQL, MariaDB, SQLite에서 작동하며, [raw queries](database.md#running-queries)와 동일한 연결 및 트랜잭션에서 실행됩니다. [models](models.md)은 쿼리 빌더를 기반으로 하므로 이 페이지의 절은 모델 쿼리에서도 사용할 수 있습니다.

<!-- You may start a query with `db.Table`, add clauses to it, and finish with a method that runs it. For example, this handler lists the ten most popular published posts: -->
`db.Table`로 쿼리를 시작하고, 절을 추가한 다음, 쿼리를 실행하는 메서드로 마무리할 수 있습니다. 예를 들어, 이 핸들러는 게시된 게시물 중 가장 인기 있는 10개의 목록을 조회합니다:

```go
// handlers/posts/posts.go
package posts

import (
	"time"

	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/web"
)

type Post struct {
	ID          int64      `json:"id"`
	UserID      int64      `json:"user_id"`
	Title       string     `json:"title"`
	Votes       int64      `json:"votes"`
	PublishedAt *time.Time `json:"published_at"`
}

func Index(r *web.Request) *web.Response {
	var posts []Post
	err := db.Table("posts").
		Where("votes", ">", 100).
		WhereNotNull("published_at").
		OrderByDesc("votes").
		Limit(10).
		Get(r, &posts)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(posts)
}
```

<!-- `Get` scans the rows into the slice you pass, matching columns to fields by name, as [Mapping rows to structs](database.md#mapping-rows-to-structs) describes. -->
`Get`는 [Mapping rows to structs](database.md#mapping-rows-to-structs)에서 설명하는 것처럼 이름으로 열과 필드를 연결하여 전달한 슬라이스로 행을 스캔합니다.

<!-- A query is an ordinary Go value. Each clause method returns a new query and leaves the original query unchanged, so you may keep a query, pass it to a function, and run it more than once. Nothing reaches the database until you call a method that takes a context, such as `Get`, `Count`, or `Update`. The query runs on the database that the context carries, and joins any [transaction](database.md#transactions) the context is in. In a handler, pass the request `r`. In a job, a command, or a function of your own, pass the `context.Context` it receives: -->
쿼리는 일반적인 Go 값입니다. 각 절 메서드는 새 쿼리를 반환하고 원래 쿼리는 변경하지 않으므로, 쿼리를 보관하거나 함수에 전달하거나 여러 번 실행할 수 있습니다. `Get`, `Count`, `Update`처럼 컨텍스트를 받는 메서드를 호출하기 전까지는 데이터베이스로 아무것도 전달되지 않습니다. 쿼리는 컨텍스트에 담긴 데이터베이스에서 실행되며, 컨텍스트가 속한 [transaction](database.md#transactions)에 참여합니다. 핸들러에서는 요청 `r`을 전달하세요. 작업, 명령 또는 직접 작성한 함수에서는 해당 코드가 전달받은 `context.Context`를 전달하세요:

```go
published := db.Table("posts").WhereNotNull("published_at")

total, err := published.Count(ctx)
if err != nil {
	return err
}

var posts []Post
err = published.OrderByDesc("votes").Limit(20).Get(ctx, &posts)
```

<a name="running-queries"></a>
<!-- ## Running queries -->
## Running queries

<a name="retrieving-rows"></a>
<!-- ### Retrieving rows -->
### Retrieving rows

<!-- Once you've built a query, you need a method that runs it and hands you the rows. Each of these methods takes a pointer to scan into, which is a slice when you want every row, and a struct or a single value when you want one: -->
쿼리를 구성한 다음에는 이를 실행하고 행을 반환하는 메서드가 필요합니다. 이 메서드들은 각각 스캔 대상의 포인터를 받습니다. 모든 행을 가져오려면 슬라이스를, 하나를 가져오려면 구조체나 단일 값을 사용합니다:

<!--
| Method | Scans |
| --- | --- |
| `Get(ctx, &rows)` | Every row, into a slice |
| `First(ctx, &row)` | The first row. No row is a `*db.NotFoundError` |
| `Find(ctx, &row, id)` | The row whose `id` column equals `id`. No row is a `*db.NotFoundError` |
| `Sole(ctx, &row)` | The only matching row. No row is a `*db.NotFoundError`, and several are a `*db.MultipleRowsError` |
| `Value(ctx, column, &value)` | One column of the first row. No row is a `*db.NotFoundError` |
| `Pluck(ctx, column, &values)` | One column of every row, into a slice |
-->
| 메서드 | 스캔 대상 |
| --- | --- |
| `Get(ctx, &rows)` | 모든 행을 슬라이스에 스캔 |
| `First(ctx, &row)` | 첫 번째 행. 행이 없으면 `*db.NotFoundError` |
| `Find(ctx, &row, id)` | `id` 열이 `id`와 같은 행. 행이 없으면 `*db.NotFoundError` |
| `Sole(ctx, &row)` | 조건에 일치하는 유일한 행. 행이 없으면 `*db.NotFoundError`, 여러 개이면 `*db.MultipleRowsError` |
| `Value(ctx, column, &value)` | 첫 번째 행의 열 하나. 행이 없으면 `*db.NotFoundError` |
| `Pluck(ctx, column, &values)` | 모든 행의 한 열을 슬라이스로 스캔 |

<!-- A `*db.NotFoundError` responds with a `404`, so a handler that shows one record passes the error to `web.Fail` and needs no check of its own: -->
`*db.NotFoundError`는 `404`로 응답하므로, 레코드 하나를 표시하는 핸들러는 오류를 `web.Fail`에 전달하면 되고 자체적으로 확인할 필요가 없습니다:

```go
func Show(r *web.Request) *web.Response {
	id, err := r.PathInt("post")
	if err != nil {
		return web.Fail(err)
	}

	var post Post
	if err := db.Table("posts").Find(r, &post, id); err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

<!-- Pass `Find` an integer from `r.PathInt`, not the string from `r.PathValue`. PostgreSQL refuses a string such as `hello` for an integer column, and the request fails with a `500` instead of a `404`. -->
`Find`에 `r.PathValue`에서 얻은 문자열이 아니라 `r.PathInt`에서 얻은 정수를 전달하세요. PostgreSQL은 정수 열에 `hello` 같은 문자열을 허용하지 않으며, 요청은 `404` 대신 `500`로 실패합니다.

<!-- Sometimes you need only one column, such as a user's email address or the titles of the featured posts. `Value` reads one column of the first row, and `Pluck` reads one column of every row: -->
사용자의 이메일 주소나 추천 게시물의 제목처럼 열 하나만 필요한 경우가 있습니다. `Value`는 첫 번째 행의 열 하나를 읽고, `Pluck`는 모든 행의 열 하나를 읽습니다:

```go
var email string
err := db.Table("users").Where("name", "=", "Taylor").Value(ctx, "email", &email)

var titles []string
err = db.Table("posts").Where("featured", "=", true).OrderBy("title").Pluck(ctx, "title", &titles)
```

<!-- To read a column that may be `NULL` with `Value`, pass a pointer to a pointer, such as a `**string`, which is `nil` for `NULL`. -->
`NULL`일 수 있는 열을 `Value`로 읽으려면 `**string`처럼 포인터에 대한 포인터를 전달하세요. 이 포인터는 `NULL`일 때 `nil`이 됩니다.

<!-- When you only need to know whether a row exists, such as whether an email address is already registered, call `Exists`: -->
이메일 주소가 이미 등록되어 있는지 확인하는 경우처럼 행의 존재 여부만 알아야 할 때는 `Exists`를 호출하세요:

```go
exists, err := db.Table("users").Where("email", "=", "taylor@laravel.com").Exists(ctx)
```

<a name="aggregates"></a>
<!-- ### Aggregates -->
### Aggregates

<!-- Dashboards and reports often need a single number, such as how many users signed up or how many votes an author's posts received. `Count` returns how many rows match. `Sum`, `Min`, `Max`, and `Avg` scan a column's aggregate into the value you pass: -->
대시보드와 보고서에서는 가입한 사용자 수나 작성자의 게시물이 받은 투표 수처럼 숫자 하나가 필요한 경우가 많습니다. `Count`는 조건에 일치하는 행 수를 반환합니다. `Sum`, `Min`, `Max`, `Avg`는 열의 집계 결과를 전달한 값으로 스캔합니다:

```go
users, err := db.Table("users").Count(ctx)

var votes int64
err = db.Table("posts").Where("user_id", "=", 42).Sum(ctx, "votes", &votes)

var average float64
err = db.Table("posts").Avg(ctx, "votes", &average)
```

<!-- When no row matches, `Sum` scans `0`, but `Min`, `Max`, and `Avg` scan `NULL`. If the query might match no rows, pass those methods a pointer to a pointer, which is `nil` for `NULL`: -->
조건에 일치하는 행이 없으면 `Sum`는 `0`을 스캔하지만, `Min`, `Max`, `Avg`는 `NULL`을 스캔합니다. 쿼리 조건에 일치하는 행이 없을 수 있다면 이 메서드들에 포인터에 대한 포인터를 전달하세요. 이 포인터는 `NULL`일 때 `nil`이 됩니다:

```go
var highest *int64
err := db.Table("posts").Where("user_id", "=", 42).Max(ctx, "votes", &highest)
```

<!-- Sum a `decimal` column, such as an order's total, into a [`numeric.Decimal`](database.md#dates-times-and-decimals), which keeps every digit that a `float64` would round: -->
주문의 총액과 같은 `decimal` 열의 합계를 [`numeric.Decimal`](database.md#dates-times-and-decimals)에 저장하세요. 이렇게 하면 `float64`에서 반올림될 모든 자릿수가 유지됩니다:

```go
import "github.com/laravel/go-framework/numeric"

var revenue numeric.Decimal
err := db.Table("orders").Where("status", "=", "paid").Sum(ctx, "total", &revenue)
```

<!-- `CountDistinct` counts the different values a column holds, such as how many customers placed this month's orders. It leaves out `NULL`: -->
`CountDistinct`는 이번 달에 주문한 고객 수처럼 열에 있는 서로 다른 값의 개수를 셉니다. `NULL`은 제외합니다:

```go
buyers, err := db.Table("orders").WhereMonth("created_at", "=", 11).CountDistinct(ctx, "user_id")
```

<a name="chunking-and-streaming"></a>
<!-- ### Chunking and streaming -->
### Chunking and streaming

<!-- When you need to work through thousands of rows, you don't want them all in memory at once. `ChunkByID` returns an iterator over pages of rows, ordered by an integer key column. Each page starts after the last key of the page before, so the loop may update or delete the rows it reads. Give the row type in brackets: -->
수천 개의 행을 처리해야 할 때 모든 행을 한꺼번에 메모리에 올리는 것은 바람직하지 않습니다. `ChunkByID`는 정수 키 열을 기준으로 정렬된 행 페이지를 순회하는 이터레이터를 반환합니다. 각 페이지는 이전 페이지의 마지막 키 다음부터 시작하므로 루프에서 읽은 행을 업데이트하거나 삭제할 수 있습니다. 대괄호 안에 행 타입을 지정하세요:

```go
type User struct {
	ID    int64
	Email string
}

inactive := db.Table("users").Where("active", "=", false)

for users, err := range inactive.ChunkByID[User](ctx, 100, "id") {
	if err != nil {
		return err
	}

	ids := make([]int64, len(users))
	for i, user := range users {
		ids[i] = user.ID
	}

	if _, err := db.Table("users").WhereIn("id", ids).Update(ctx, db.Values{"archived": true}); err != nil {
		return err
	}
}
```

<!-- The query must read the key column, and the row type needs a field for it. `ChunkByID` orders the rows by the key itself, in place of any order the query has. -->
쿼리는 키 열을 읽어야 하며, 행 타입에는 해당 열에 대응하는 필드가 필요합니다. `ChunkByID`는 쿼리에 지정된 정렬 순서 대신 키 자체를 기준으로 행을 정렬합니다.

<!-- If you'd rather handle one row at a time, `LazyByID` takes the same arguments and yields each row on its own, while it still reads a page of rows per query: -->
한 번에 한 행씩 처리하고 싶다면 `LazyByID`를 사용하세요. 동일한 인수를 받으며, 쿼리마다 한 페이지의 행을 읽되 각 행을 하나씩 반환합니다:

```go
for user, err := range db.Table("users").LazyByID[User](ctx, 500, "id") {
	if err != nil {
		return err
	}

	fmt.Println(user.ID, user.Email)
}
```

<!-- To walk the keys from the largest to the smallest, such as the newest users first, use `ChunkByIDDesc` and `LazyByIDDesc`, which take the same arguments. -->
최신 사용자부터 처리하는 경우처럼 키를 큰 값에서 작은 값 순으로 순회하려면 동일한 인수를 받는 `ChunkByIDDesc`와 `LazyByIDDesc`를 사용하세요.

<!-- `Chunk(ctx, size)` reads pages in the query's own order. It pages with a limit and an offset, so the query needs an `OrderBy`. Use it only when the loop doesn't change which rows match, because a row that stops matching shifts every later page. -->
`Chunk(ctx, size)`는 쿼리 자체의 정렬 순서대로 페이지를 읽습니다. limit과 offset으로 페이지를 나누므로 쿼리에 `OrderBy`가 필요합니다. 조건에 더 이상 일치하지 않는 행이 생기면 이후 모든 페이지가 밀리므로, 루프에서 어떤 행이 조건에 일치하는지 바꾸지 않는 경우에만 사용하세요.

<!-- When you only read the rows, such as to send a newsletter to every subscriber, `Cursor` runs a single query and yields its rows one at a time as the database sends them: -->
모든 구독자에게 뉴스레터를 보내는 경우처럼 행을 읽기만 한다면, `Cursor`는 단일 쿼리를 실행하고 데이터베이스가 행을 보내는 대로 하나씩 반환합니다:

```go
for email, err := range db.Table("subscribers").Select("email").OrderBy("id").Cursor[string](ctx) {
	if err != nil {
		return err
	}

	// Send the newsletter...
}
```

<!-- A cursor holds a connection from the pool until the loop ends, so keep slow work out of the loop. Inside a transaction, the loop can't run other queries, since the cursor holds the transaction's connection. Read the rows with `Get` first when the loop needs to write. -->
커서는 루프가 끝날 때까지 풀의 연결을 점유하므로, 시간이 오래 걸리는 작업은 루프 밖에서 처리하세요. 트랜잭션 내부에서는 커서가 트랜잭션의 연결을 점유하므로 루프에서 다른 쿼리를 실행할 수 없습니다. 루프에서 쓰기 작업이 필요하다면 먼저 `Get`로 행을 읽으세요.

<a name="select-statements"></a>
<!-- ## Select statements -->
## Select statements

<!-- Without `Select`, a query reads every column. When you need only a few columns, such as a user's ID and name for a list of authors, name them with `Select`. Each column may have an alias, and each call adds to the list. `Distinct` returns each distinct row only once: -->
`Select`이 없으면 쿼리는 모든 열을 읽습니다. 작성자 목록에 사용할 사용자의 ID와 이름처럼 몇 개의 열만 필요하다면 `Select`으로 해당 열을 지정하세요. 각 열에 별칭을 지정할 수 있으며, 호출할 때마다 목록에 열이 추가됩니다. `Distinct`는 중복을 제외한 각 행을 한 번씩만 반환합니다:

```go
var authors []struct {
	ID     int64
	Author string
}
err := db.Table("users").Select("id", "users.name as author").Get(ctx, &authors)

var roles []string
err = db.Table("users").Distinct().Pluck(ctx, "role", &roles)
```

<!-- PostgreSQL can't compare values in a `json` column, so `Distinct` and [`Union`](#unions) fail on a query that reads one. Create the column with [`table.JSONB`](schema.md#column-types) instead, or leave it out of the select. -->
PostgreSQL은 `json` 열의 값을 비교할 수 없으므로, 해당 열을 읽는 쿼리에서는 `Distinct`과 [`Union`](#unions)가 실패합니다. 대신 [`table.JSONB`](schema.md#column-types)으로 열을 생성하거나 조회 대상에서 해당 열을 제외하세요.

<!-- Laravel quotes every table and column name, so `Select("count(*)")` reads a column named `count(*)`. Write an expression with `SelectRaw` instead: -->
Laravel은 모든 테이블 이름과 열 이름을 따옴표로 감싸므로, `Select("count(*)")`은 이름이 `count(*)`인 열을 읽습니다. 표현식을 작성하려면 대신 `SelectRaw`을 사용하세요:

```go
var totals []struct {
	UserID        int64
	LifetimeTotal int64
}
err := db.Table("orders").Select("user_id").SelectRaw("sum(total) as lifetime_total").GroupBy("user_id").Get(ctx, &totals)
```

<!--
> [!WARNING]
> Quoting stops SQL injection, but a column name from a request can still read data it shouldn't. Ordering by `password`, for example, reveals the order of everyone's password hashes. Check request input against a list of allowed columns before you use it as a name.
-->
> [!WARNING]
> 따옴표로 감싸면 SQL 인젝션을 막을 수 있지만, 요청에서 받은 열 이름으로는 여전히 읽어서는 안 되는 데이터를 읽을 수 있습니다. 예를 들어 `password`로 정렬하면 모든 사용자의 비밀번호 해시 순서가 드러납니다. 요청 입력을 이름으로 사용하기 전에 허용된 열 목록과 대조하여 확인하세요.

<a name="conditions"></a>
<!-- ## Conditions -->
## Conditions

<a name="comparing-columns-and-values"></a>
<!-- ### Comparing columns and values -->
### Comparing columns and values

<!-- Most queries keep only some rows, such as the users with at least 100 votes. `Where` takes a column, an operator, and a value, and keeps the rows where the comparison is true: -->
대부분의 쿼리는 득표수가 100 이상인 사용자처럼 일부 행만 남깁니다. `Where`는 열, 연산자, 값을 인수로 받아 비교 결과가 참인 행을 남깁니다:

```go
db.Table("users").Where("votes", ">=", 100)
db.Table("users").Where("role", "<>", "admin")
db.Table("users").Where("name", "like", "T%")
```

<!-- The operators are `=`, `<>`, `!=`, `<`, `<=`, `>`, `>=`, `like`, and `not like`. A query with any other operator fails with an error when it runs, so an operator from a variable can't inject SQL. The `like` operator ignores case on MySQL and SQLite, but not on PostgreSQL, where `T%` doesn't match `taylor`. -->
연산자는 `=`, `<>`, `!=`, `<`, `<=`, `>`, `>=`, `like`, `not like`입니다. 다른 연산자를 사용하는 쿼리는 실행 시 오류가 발생하여 실패하므로, 변수에서 가져온 연산자로 SQL을 주입할 수 없습니다. `like` 연산자는 MySQL과 SQLite에서는 대소문자를 구분하지 않지만, PostgreSQL에서는 구분하므로 `T%`은 `taylor`과 일치하지 않습니다.

<!-- For a pattern that ignores case, or respects it, on every database, use `WhereLike`. Its last argument says whether case matters. A search box usually ignores case, while a coupon code may not, so `SUMMER25` and `summer25` are different codes: -->
모든 데이터베이스에서 대소문자를 구분하지 않거나 구분하는 패턴을 사용하려면 `WhereLike`을 사용하세요. 마지막 인수는 대소문자를 구분할지 지정합니다. 검색창은 보통 대소문자를 구분하지 않지만, 쿠폰 코드는 구분할 수 있으므로 `SUMMER25`와 `summer25`는 서로 다른 코드입니다:

```go
db.Table("users").WhereLike("name", "%taylor%", false)
db.Table("coupons").WhereLike("code", "SUMMER%", true)
```

<!-- `WhereNotLike` takes the same arguments and keeps the rows that don't match. -->
`WhereNotLike`는 동일한 인수를 받아 일치하지 않는 행을 남깁니다.

<!-- Comparing with `nil` checks for `NULL`. `Where("deleted_at", "=", nil)` writes `is null`, and `Where("deleted_at", "<>", nil)` writes `is not null`. -->
`nil`과 비교하면 `NULL` 여부를 확인합니다. `Where("deleted_at", "=", nil)`는 `is null`을 생성하고, `Where("deleted_at", "<>", nil)`는 `is not null`을 생성합니다.

<!-- `Where` always binds its value as a parameter, so a string value is never read as a column name. To compare two columns of the same row, such as posts edited after they were created, use `WhereColumn`: -->
`Where`는 항상 값을 매개변수로 바인딩하므로 문자열 값을 열 이름으로 해석하는 일은 없습니다. 생성된 후 수정된 게시물을 찾는 경우처럼 같은 행의 두 열을 비교하려면 `WhereColumn`을 사용하세요:

```go
db.Table("posts").WhereColumn("updated_at", ">", "created_at")
```

<a name="combining-conditions"></a>
<!-- ### Combining conditions -->
### Combining conditions

<!-- Each `Where` adds a condition joined with `and`, and `OrWhere` joins one with `or`. They group the way SQL does, where `and` comes before `or`, so `Where(a).OrWhere(b).Where(c)` means `a or (b and c)`. To group conditions yourself, pass a function to `WhereGroup`. It adds the conditions that the function adds, in parentheses: -->
각 `Where`는 `and`로 연결되는 조건을 추가하고, `OrWhere`는 `or`로 조건을 연결합니다. SQL과 같은 방식으로 그룹화되며, `and`가 `or`보다 우선하므로 `Where(a).OrWhere(b).Where(c)`는 `a or (b and c)`을 의미합니다. 조건을 직접 그룹화하려면 `WhereGroup`에 함수를 전달하세요. 이 함수가 추가하는 조건들을 괄호로 묶어 추가합니다:

```go
posts := db.Table("posts").
	WhereNotNull("published_at").
	WhereGroup(func(q *db.Query) *db.Query {
		return q.Where("featured", "=", true).OrWhere("votes", ">=", 50)
	})
```

```sql
select * from "posts" where "published_at" is not null and ("featured" = $1 or "votes" >= $2)
```

<!-- `OrWhereGroup` joins its group with `or`. When a query has other conditions beside an `OrWhere`, put the `OrWhere` inside a group. A filter that a shared function adds later then still applies to every row. -->
`OrWhereGroup`는 해당 그룹을 `or`로 연결합니다. 쿼리에 `OrWhere` 외에 다른 조건이 있다면 `OrWhere`를 그룹 안에 넣으세요. 그러면 공유 함수가 나중에 추가하는 필터도 여전히 모든 행에 적용됩니다.

<a name="lists-nulls-and-ranges"></a>
<!-- ### Lists, nulls, and ranges -->
### Lists, nulls, and ranges

<!-- To keep the rows whose value is in a list, such as a few chosen user IDs, pass a slice to `WhereIn`. It binds one value per item, and an empty slice matches no rows. `WhereNotIn` keeps the rows whose value isn't in the slice, and an empty slice matches every row: -->
선택한 몇 개의 사용자 ID처럼 값이 목록에 있는 행을 유지하려면 `WhereIn`에 슬라이스를 전달하세요. 항목마다 하나의 값을 바인딩하며, 빈 슬라이스는 어떤 행과도 일치하지 않습니다. `WhereNotIn`는 값이 슬라이스에 없는 행을 유지하며, 빈 슬라이스는 모든 행과 일치합니다:

```go
db.Table("users").WhereIn("id", []int64{3, 7, 42})
db.Table("posts").WhereNotIn("status", []string{"draft", "archived"})
```

<!-- `WhereNull` and `WhereNotNull` check for `NULL`: -->
`WhereNull`와 `WhereNotNull`는 `NULL` 여부를 확인합니다:

```go
db.Table("users").WhereNotNull("email_verified_at")
```

<!-- `WhereBetween` keeps the rows whose value is in a range, including both ends: -->
`WhereBetween`는 양 끝값을 포함한 범위 안에 값이 있는 행을 유지합니다:

```go
db.Table("users").WhereBetween("votes", 1, 100)
```

<!-- In SQL, `Where("team_id", "<>", 2)` leaves out the rows whose `team_id` is `NULL`. When you want those rows too, such as every user who isn't on team 2, use `WhereDistinctFrom`, which treats `NULL` as a value of its own. `WhereNotDistinctFrom` is its opposite, an equality where `NULL` matches `NULL`: -->
SQL에서 `Where("team_id", "<>", 2)`는 `team_id`이 `NULL`인 행을 제외합니다. 팀 2에 속하지 않은 모든 사용자를 찾는 경우처럼 이러한 행도 포함하려면 `WhereDistinctFrom`를 사용하세요. 이는 `NULL`를 독립적인 값으로 취급합니다. `WhereNotDistinctFrom`는 그 반대로, `NULL`이 `NULL`과 일치하는 동등 비교입니다:

```go
var teamID *int64 // nil for users without a team

db.Table("users").WhereDistinctFrom("team_id", 2)
db.Table("users").WhereNotDistinctFrom("team_id", teamID)
```

<a name="subqueries-and-exists"></a>
<!-- ### Subqueries and exists -->
### Subqueries and exists

<!-- Sometimes the list or value you compare with comes from another table, such as the users someone follows. You may pass a query as the list in `WhereIn` and `WhereNotIn`, or as the value in `Where`. Build the subquery with `db.Table`, and leave off the method that runs it: -->
비교할 목록이나 값이 다른 테이블에서 오는 경우가 있습니다. 예를 들어 누군가가 팔로우하는 사용자 목록이 그렇습니다. `WhereIn`과 `WhereNotIn`에는 목록으로, `Where`에는 값으로 쿼리를 전달할 수 있습니다. `db.Table`으로 서브쿼리를 구성하고, 이를 실행하는 메서드는 생략하세요:

```go
following := db.Table("follows").Select("followed_id").Where("follower_id", "=", 42)

var feed []Post
err := db.Table("posts").WhereIn("user_id", following).Latest("created_at").Get(ctx, &feed)
```

```go
largest := db.Table("orders").SelectRaw("max(total)")

db.Table("orders").Where("total", "=", largest)
```

<!-- To keep the users who have placed an order, pass a query on the orders to `WhereExists`. The subquery refers to the outer query's columns by their table's name, with `WhereColumn`. `WhereNotExists` keeps the users without one: -->
주문한 적이 있는 사용자만 남기려면 주문에 대한 쿼리를 `WhereExists`에 전달하세요. 서브쿼리는 `WhereColumn`을 사용하여 테이블 이름으로 외부 쿼리의 열을 참조합니다. `WhereNotExists`는 주문한 적이 없는 사용자만 남깁니다:

```go
orders := db.Table("orders").WhereColumn("orders.user_id", "=", "users.id")

var customers []User
err := db.Table("users").WhereExists(orders).Get(ctx, &customers)
```

<!-- To compare a subquery's value with a value, such as the name of each user's plan, use `WhereSub`. The subquery reads one column of one row: -->
각 사용자의 요금제 이름처럼 서브쿼리가 반환하는 값을 다른 값과 비교하려면 `WhereSub`을 사용하세요. 서브쿼리는 한 행의 한 열을 읽습니다:

```go
plan := db.Table("plans").Select("name").WhereColumn("plans.id", "=", "users.plan_id")

db.Table("users").WhereSub(plan, "=", "Pro")
```

<!-- `SelectSub` reads a subquery's value as a column, under an alias, such as how many posts each user wrote: -->
`SelectSub`은 각 사용자가 작성한 게시물 수와 같은 서브쿼리의 값을 별칭이 지정된 열로 읽습니다:

```go
posts := db.Table("posts").SelectRaw("count(*)").WhereColumn("posts.user_id", "=", "users.id")

var authors []struct {
	Name       string
	PostsCount int64
}
err := db.Table("users").Select("name").SelectSub(posts, "posts_count").Get(ctx, &authors)
```

<a name="json-columns"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- A JSON column holds a document, such as a user's preferences. To read a value inside the document, write `->` between the column and each key, and `[n]` for an element of an array. For example, `options->languages[0]` reads the first language. A column with a path works in `Where`, `WhereIn`, `WhereNull`, `Select`, `OrderBy`, `GroupBy`, and the aggregates: -->
JSON 열은 사용자의 환경 설정과 같은 문서를 저장합니다. 문서 내부의 값을 읽으려면 열과 각 키 사이에 `->`을 쓰고, 배열의 요소에는 `[n]`을 쓰세요. 예를 들어 `options->languages[0]`는 첫 번째 언어를 읽습니다. 경로가 포함된 열은 `Where`, `WhereIn`, `WhereNull`, `Select`, `OrderBy`, `GroupBy` 및 집계 함수에서 사용할 수 있습니다:

```go
db.Table("users").Where("options->language", "=", "en")
db.Table("users").Where("options->languages[0]", "=", "en")
db.Table("users").Where("options->notifications->mentions", "=", true)
```

<!-- Compare a path with a Go value of the type the document holds, such as a number for a JSON number and a string for a JSON string. On SQLite, `Where("options->size", "=", "3")` doesn't match `{"size": 3}`. -->
경로는 문서에 저장된 타입에 맞는 Go 값과 비교하세요. 예를 들어 JSON 숫자는 숫자와, JSON 문자열은 문자열과 비교합니다. SQLite에서 `Where("options->size", "=", "3")`는 `{"size": 3}`와 일치하지 않습니다.

<!-- JSON arrays and keys have conditions of their own. `WhereJSONContains` keeps the rows whose array holds a value, or holds every value of a slice. `WhereJSONDoesntContain` keeps the other rows, including rows without the path. `WhereJSONContainsKey` keeps the rows whose document has a key, even a key that holds `null`, and `WhereJSONDoesntContainKey` keeps the other rows. `WhereJSONLength` compares an array's length: -->
JSON 배열과 키에는 각각 전용 조건이 있습니다. `WhereJSONContains`은 배열이 특정 값을 포함하거나 슬라이스의 모든 값을 포함하는 행만 남깁니다. `WhereJSONDoesntContain`은 해당 경로가 없는 행을 포함하여 나머지 행을 남깁니다. `WhereJSONContainsKey`는 문서에 키가 있는 행만 남기며, 그 키의 값이 `null`인 경우도 포함합니다. `WhereJSONDoesntContainKey`는 나머지 행을 남깁니다. `WhereJSONLength`는 배열의 길이를 비교합니다:

```go
db.Table("users").WhereJSONContains("options->languages", "en")
db.Table("users").WhereJSONContains("options->languages", []string{"en", "de"})
db.Table("users").WhereJSONDoesntContain("roles", "admin")
db.Table("users").WhereJSONContainsKey("options->theme")
db.Table("users").WhereJSONLength("options->languages", ">", 1)
```

<!-- A selected path scans into a `string` when it holds text. To scan the path into a struct field, give it an alias that matches the field: -->
선택한 경로에 텍스트가 있으면 `string`으로 스캔됩니다. 경로를 구조체 필드로 스캔하려면 필드와 일치하는 별칭을 지정하세요:

```go
var users []struct {
	Name     string
	Language string
}
err := db.Table("users").Select("name", "options->language as language").Get(ctx, &users)
```

<!-- To [update](#updates) one key of a document and keep the others, name the path in the update's values. -->
문서의 키 하나를 [update](#updates)하고 나머지는 유지하려면 업데이트 값에 경로를 지정하세요.

<a name="dates"></a>
<!-- ### Dates -->
### Dates

<!-- Reports often filter by part of a timestamp, such as the orders placed on one day or in one month. `WhereDate`, `WhereTime`, `WhereYear`, `WhereMonth`, and `WhereDay` compare that part of a date and time column: -->
보고서에서는 특정 날짜나 특정 월에 접수된 주문처럼 타임스탬프의 일부를 기준으로 필터링하는 경우가 많습니다. `WhereDate`, `WhereTime`, `WhereYear`, `WhereMonth`, `WhereDay`는 날짜 및 시간 컬럼에서 해당 부분을 비교합니다:

```go
db.Table("orders").WhereDate("created_at", "=", "2026-10-31")
db.Table("orders").WhereDate("created_at", "=", date.Now(ctx))
db.Table("orders").WhereTime("created_at", ">=", "17:00:00")
db.Table("orders").WhereYear("created_at", "=", 2026)
db.Table("orders").WhereMonth("created_at", "=", 10)
db.Table("orders").WhereDay("created_at", "<=", 15)
```

<!-- `WhereDate` and `WhereTime` take text or a `time.Time`. A `time.Time` compares by its date or time of day in its own location. Laravel stores times in UTC, so a `time.Time` in another location may fall on a different date than the stored value. When you mean the stored date, convert the `time.Time` with `.UTC()` first. -->
`WhereDate`와 `WhereTime`은 텍스트 또는 `time.Time`를 받습니다. `time.Time`는 자체 시간대의 날짜 또는 하루 중 시각을 기준으로 비교합니다. Laravel은 시간을 UTC로 저장하므로 다른 시간대의 `time.Time`는 저장된 값과 날짜가 다를 수 있습니다. 저장된 날짜를 기준으로 하려면 먼저 `.UTC()`을 사용해 `time.Time`를 변환하세요.

<!-- These clauses wrap the column in a function, so the database can't use an index on it. On a large table, compare the column with a range instead, such as `WhereBetween("created_at", start, end)`. -->
이 절들은 컬럼을 함수로 감싸므로 데이터베이스가 해당 컬럼의 인덱스를 사용할 수 없습니다. 큰 테이블에서는 대신 `WhereBetween("created_at", start, end)`처럼 컬럼을 범위와 비교하세요.

<!-- Many date conditions compare with the current time, such as the invoices that are overdue or the orders placed today. `WherePast` and `WhereFuture` compare a column with now. `WhereToday`, `WhereBeforeToday`, and `WhereAfterToday` compare its date with today's date: -->
기한이 지난 청구서나 오늘 접수된 주문처럼 많은 날짜 조건은 현재 시간과 비교합니다. `WherePast`와 `WhereFuture`은 컬럼을 현재 시각과 비교합니다. `WhereToday`, `WhereBeforeToday`, `WhereAfterToday`는 컬럼의 날짜를 오늘 날짜와 비교합니다:

```go
db.Table("invoices").WherePast("due_at").WhereNull("paid_at")
db.Table("orders").WhereToday("created_at")
db.Table("events").WhereAfterToday("starts_at")
```

<!-- To include the present, use `WhereNowOrPast`, `WhereNowOrFuture`, `WhereTodayOrBefore`, or `WhereTodayOrAfter`. A `NULL` date matches none of these conditions. -->
현재를 포함하려면 `WhereNowOrPast`, `WhereNowOrFuture`, `WhereTodayOrBefore` 또는 `WhereTodayOrAfter`을 사용하세요. 날짜가 `NULL`이면 이 조건 중 어느 것에도 일치하지 않습니다.

<!-- The query reads the time when it runs, from the context you run it with, so a query you keep and run tomorrow compares with tomorrow. Today is the date in UTC, the timezone Laravel stores times in. For a user's day in their own timezone, compare with the start and end of that day instead: -->
쿼리는 실행 시 함께 전달된 컨텍스트에서 시간을 읽으므로 쿼리를 보관해 두었다가 내일 실행하면 내일을 기준으로 비교합니다. 오늘은 Laravel이 시간을 저장하는 시간대인 UTC 기준 날짜입니다. 사용자 시간대의 하루를 기준으로 하려면 대신 해당 날짜의 시작과 끝을 비교하세요:

```go
chicago, err := time.LoadLocation("America/Chicago")
if err != nil {
	return err
}

start := date.TodayIn(ctx, chicago)

db.Table("orders").Where("created_at", ">=", start).Where("created_at", "<", start.AddDate(0, 0, 1))
```

<a name="full-text-search"></a>
<!-- ### Full-text search -->
### Full-text search

<!-- A `like` condition gets slow on large text columns and can't rank what it finds. For a search box over articles or posts, use a full-text search instead. It matches rows whose columns hold the search terms as words, not as an exact substring. Describe the search with a `db.FullText`, then pass it to `WhereFullText` to keep the matching rows, and to `OrderByRelevance` to put the best matches first: -->
`like` 조건은 큰 텍스트 컬럼에서 느려지며 검색 결과의 순위를 매길 수 없습니다. 기사나 게시물을 검색하는 검색창에는 대신 전문 검색을 사용하세요. 전문 검색은 컬럼에 검색어가 정확한 부분 문자열이 아닌 단어로 포함된 행과 일치합니다. `db.FullText`로 검색을 정의한 다음, 이를 `WhereFullText`에 전달해 일치하는 행을 유지하고 `OrderByRelevance`에 전달해 가장 잘 일치하는 결과를 먼저 표시하세요:

```go
func Search(r *web.Request) *web.Response {
	search := db.FullText{Columns: []string{"title", "body"}, Terms: r.Query("q")}

	var posts []Post
	err := db.Table("posts").
		WhereFullText(search).
		OrderByRelevance(search).
		Limit(10).
		Get(r, &posts)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(posts)
}
```

<!-- Full-text search runs on PostgreSQL, MySQL, and MariaDB. The columns need a full-text index on exactly the searched columns. Create it in a migration with [`table.FullText`](schema.md#creating-indexes), such as `table.FullText("title", "body")`. -->
전체 텍스트 검색은 PostgreSQL, MySQL, MariaDB에서 실행됩니다. 검색하는 열과 정확히 일치하는 열에 전체 텍스트 인덱스가 필요합니다. 마이그레이션에서 [`table.FullText`](schema.md#creating-indexes)를 사용하여 생성하세요. 예를 들면 `table.FullText("title", "body")`와 같습니다.

<!-- By default, the database reads the terms as plain words. When you need phrases, required words, or words to leave out, set the `Mode` field of the `db.FullText`: -->
기본적으로 데이터베이스는 검색어를 일반 단어로 해석합니다. 구문, 필수 단어 또는 제외할 단어가 필요한 경우 `db.FullText`의 `Mode` 필드를 설정하세요:

<!--
| Mode | Database | Terms |
| --- | --- | --- |
| `db.NaturalLanguage` | Every database | Words to find. The default. PostgreSQL keeps the rows that have every word, while MySQL and MariaDB keep those with any of them and rank the rows with more first |
| `db.WebSearch` | PostgreSQL | Search engine syntax: quotes for a phrase, `or`, and `-` to leave out a word |
| `db.Phrase` | PostgreSQL | The words next to each other, in order |
| `db.Boolean` | MySQL and MariaDB | `+` before a required word, `-` before one to leave out, and `*` after a prefix |
| `db.Expanded` | MySQL and MariaDB | The terms, plus words from the best matches |
-->
| 모드 | 데이터베이스 | 검색어 |
| --- | --- | --- |
| `db.NaturalLanguage` | 모든 데이터베이스 | 찾을 단어. 기본값. PostgreSQL은 모든 단어가 포함된 행을 유지하고, MySQL과 MariaDB는 단어 중 하나라도 포함된 행을 유지하며 더 많은 단어가 포함된 행을 먼저 표시합니다 |
| `db.WebSearch` | PostgreSQL | 검색 엔진 구문: 구문에는 따옴표, `or`, 단어를 제외하려면 `-` 사용 |
| `db.Phrase` | PostgreSQL | 순서대로 서로 인접한 단어 |
| `db.Boolean` | MySQL 및 MariaDB | 필수 단어 앞에 `+`, 제외할 단어 앞에 `-`, 접두사 뒤에 `*` |
| `db.Expanded` | MySQL 및 MariaDB | 검색어와 가장 잘 일치하는 결과에서 가져온 단어 |

<!-- A search that uses a mode your database doesn't support fails when it runs. PostgreSQL finds other forms of a word, so "running" finds "run". The `Language` field sets PostgreSQL's text search configuration, which is `english` unless you set another. MySQL and MariaDB don't find other forms of a word, so search for `run*` in `db.Boolean` mode to match the beginning of a word. -->
데이터베이스에서 지원하지 않는 모드를 사용하는 검색은 실행 시 실패합니다. PostgreSQL은 단어의 다른 형태도 찾으므로 "running"으로 "run"을 찾을 수 있습니다. `Language` 필드는 PostgreSQL의 텍스트 검색 구성을 설정하며, 다른 값을 설정하지 않으면 `english`입니다. MySQL과 MariaDB는 단어의 다른 형태를 찾지 않으므로, 단어의 시작 부분과 일치하는 항목을 찾으려면 `db.Boolean` 모드에서 `run*`를 검색하세요.

<!--
> [!WARNING]
> `db.Boolean` mode fails with a syntax error on ordinary input such as `taylor@example.com` or `C++`. Use it only for terms your application writes. For text from a search box, use the default mode, or `db.WebSearch` on PostgreSQL.
-->
> [!WARNING]
> `db.Boolean` 모드는 `taylor@example.com` 또는 `C++` 같은 일반적인 입력에서 구문 오류로 실패합니다. 애플리케이션이 작성하는 검색어에만 사용하세요. 검색창에서 입력한 텍스트에는 기본 모드를 사용하거나, PostgreSQL에서는 `db.WebSearch`를 사용하세요.

<!-- MySQL and MariaDB can't search rows that aren't committed yet, and a test's rows never commit, so a test that inserts the rows it searches finds nothing. Insert them in a seeder that the test runs with [`laraveltest.SeedOnce`](testing.md#seeding-the-database), whose rows are committed. -->
MySQL과 MariaDB는 아직 커밋되지 않은 행을 검색할 수 없고, 테스트의 행은 커밋되지 않으므로, 검색할 행을 직접 삽입하는 테스트에서는 아무것도 찾지 못합니다. 테스트에서 [`laraveltest.SeedOnce`](testing.md#seeding-the-database)로 실행하는 시더에 해당 행을 삽입하세요. 이 시더의 행은 커밋됩니다.

<a name="vector-similarity"></a>
<!-- ### Vector similarity -->
### Vector similarity

<!-- A full-text search finds the words you typed, so a search for "car" misses a document about automobiles. Vector search finds rows by meaning instead. You store an embedding for each row, the list of numbers an AI model returns for a piece of text, and then look for the rows whose embeddings are closest to the embedding of the search. Vector search runs on PostgreSQL with the [pgvector](https://github.com/pgvector/pgvector) extension, and on MariaDB 11.7 or later. Create the column with [`table.Vector`](schema.md#vector-columns). -->
전체 텍스트 검색은 입력한 단어를 찾으므로, "car"를 검색하면 자동차에 관한 문서를 놓칩니다. 벡터 검색은 의미를 기준으로 행을 찾습니다. 각 행에 임베딩, 즉 AI 모델이 텍스트에 대해 반환하는 숫자 목록을 저장한 다음, 검색어의 임베딩과 가장 가까운 임베딩을 가진 행을 찾습니다. 벡터 검색은 [pgvector](https://github.com/pgvector/pgvector) 확장을 설치한 PostgreSQL과 MariaDB 11.7 이상에서 실행됩니다. [`table.Vector`](schema.md#vector-columns)로 컬럼을 생성하세요.

<!-- Store an embedding as a `db.Vector`, which is a `[]float32`: -->
임베딩을 `[]float32`인 `db.Vector`로 저장하세요:

```go
// The embedding your AI provider returns for the document's text...
embedding := []float32{0.12, -0.53, 0.88}

err := db.Table("documents").Insert(ctx, db.Values{
	"title":     "Napa Valley wineries",
	"embedding": db.Vector(embedding),
})
```

<!-- `WhereVectorSimilarTo(column, embedding, minSimilarity)` keeps the rows whose similarity to the embedding is at least `minSimilarity`, and puts the most similar first. Similarity runs from 0 to 1, where 1 means the same meaning, and 0.4 is a reasonable start for embeddings of text. A stored embedding reads back into a `db.Vector` field: -->
`WhereVectorSimilarTo(column, embedding, minSimilarity)`는 임베딩과의 유사도가 `minSimilarity` 이상인 행을 유지하고, 가장 유사한 행을 먼저 배치합니다. 유사도의 범위는 0부터 1까지이며, 1는 의미가 같다는 뜻이고, 텍스트 임베딩에는 0.4가 적절한 시작 값입니다. 저장된 임베딩은 `db.Vector` 필드로 다시 읽어옵니다:

```go
type Document struct {
	ID        int64     `json:"id"`
	Title     string    `json:"title"`
	Embedding db.Vector `json:"-"`
}

func Search(r *web.Request) *web.Response {
	// The embedding your AI provider returns for the search box's text...
	embedding := []float32{0.12, -0.53, 0.88}

	var documents []Document
	err := db.Table("documents").
		WhereVectorSimilarTo("embedding", embedding, 0.4).
		Limit(10).
		Get(r, &documents)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(documents)
}
```

<!-- To find the closest rows however similar they are, use `OrderByVectorDistance` with a limit. For example, this handler lists the five documents nearest to the document a reader is viewing: -->
유사도에 관계없이 가장 가까운 행을 찾으려면 `OrderByVectorDistance`를 개수 제한과 함께 사용하세요. 예를 들어, 이 핸들러는 독자가 보고 있는 문서와 가장 가까운 문서 다섯 개를 나열합니다:

```go
func Related(r *web.Request) *web.Response {
	id, err := r.PathInt("document")
	if err != nil {
		return web.Fail(err)
	}

	var document Document
	if err := db.Table("documents").Find(r, &document, id); err != nil {
		return web.Fail(err)
	}

	var related []Document
	err = db.Table("documents").
		Where("id", "<>", document.ID).
		OrderByVectorDistance("embedding", document.Embedding).
		Limit(5).
		Get(r, &related)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(related)
}
```

<!-- The embedding you search with must have as many dimensions as the column. Vector search on MySQL or SQLite fails when the query runs. -->
검색에 사용하는 임베딩의 차원 수는 컬럼의 차원 수와 같아야 합니다. MySQL이나 SQLite에서 벡터 검색을 수행하면 쿼리 실행 시 실패합니다.

<a name="ordering-grouping-limit-and-offset"></a>
<!-- ## Ordering, grouping, limit, and offset -->
## Ordering, grouping, limit, and offset

<!-- `OrderBy` sorts by a column, smallest first, and `OrderByDesc` sorts largest first. You may chain several calls, and each call sorts the rows that the calls before it leave tied. For example, this query lists the newest users first, and sorts users who signed up at the same moment by name: -->
`OrderBy`는 열을 기준으로 작은 값부터 정렬하고, `OrderByDesc`는 큰 값부터 정렬합니다. 여러 호출을 연결할 수 있으며, 각 호출은 앞선 호출에서 순위가 같았던 행들을 정렬합니다. 예를 들어, 이 쿼리는 가장 최근에 가입한 사용자를 먼저 나열하고, 같은 시각에 가입한 사용자는 이름순으로 정렬합니다:

```go
db.Table("users").OrderByDesc("created_at").OrderBy("name")
```

<!-- `Latest` and `Oldest` sort by a date column, newest or oldest first, which covers most feeds and activity logs: -->
`Latest`와 `Oldest`는 날짜 열을 기준으로 최신순 또는 오래된 순으로 정렬하므로, 대부분의 피드와 활동 로그에 사용할 수 있습니다:

```go
db.Table("logins").Latest("created_at").Limit(10)
```

<!-- Sort by columns that can't be `NULL`, such as `created_at`, because databases don't agree on where `NULL` goes. To sort posts by a nullable `published_at`, add `WhereNotNull("published_at")` to leave out the drafts. -->
데이터베이스마다 `NULL`를 배치하는 위치가 다르므로, `created_at`처럼 `NULL`이 될 수 없는 열을 기준으로 정렬하세요. null을 허용하는 `published_at`를 기준으로 게시물을 정렬하려면, `WhereNotNull("published_at")`를 추가하여 초안을 제외하세요.

<!-- To sort rows by a list of values in an order you choose, such as ticket statuses in the order your support team works through them, use `InOrderOf`. Rows whose value isn't in the list come last: -->
지원팀이 티켓을 처리하는 순서에 따른 티켓 상태처럼, 원하는 순서로 지정한 값 목록을 기준으로 행을 정렬하려면 `InOrderOf`를 사용하세요. 값이 목록에 없는 행은 마지막에 배치됩니다:

```go
db.Table("tickets").InOrderOf("status", "escalated", "open", "pending").OrderBy("id")
```

<!-- Sometimes the value to sort by lives in another table, such as the time each user last logged in. `OrderBySub` sorts by a subquery that reads one value for each row, in the direction you give it. For example, this query lists the users who logged in most recently first: -->
각 사용자가 마지막으로 로그인한 시각처럼, 정렬 기준이 되는 값이 다른 테이블에 있는 경우도 있습니다. `OrderBySub`는 각 행에 대해 하나의 값을 읽는 서브쿼리를 기준으로 지정한 방향으로 정렬합니다. 예를 들어, 이 쿼리는 가장 최근에 로그인한 사용자를 먼저 나열합니다:

```go
lastLogin := db.Table("logins").SelectRaw("max(created_at)").WhereColumn("logins.user_id", "=", "users.id")

err := db.Table("users").OrderBySub(lastLogin, db.Desc).Get(ctx, &users)
```

<!-- `InRandomOrder` sorts rows in a random order, such as to show a random quote. When you reuse a query that already has an order, such as a shared feed query, `Reorder` removes every order, so the `OrderBy` calls after it start a new one: -->
`InRandomOrder`는 임의의 인용문을 표시하는 경우처럼 행을 무작위 순서로 정렬합니다. 공유 피드 쿼리처럼 이미 정렬이 지정된 쿼리를 재사용할 때, `Reorder`는 모든 정렬을 제거하므로 그 뒤의 `OrderBy` 호출은 새로운 정렬을 시작합니다:

```go
var quote string
err := db.Table("quotes").InRandomOrder().Value(ctx, "body", &quote)

newest := db.Table("posts").Latest("created_at")
byTitle := newest.Reorder().OrderBy("title")
```

<!-- To sort in a direction from the request, such as `?direction=desc`, parse it with `db.ParseDirection`. It accepts `asc` and `desc` in any case, and anything else, including an empty string, is an error that responds with a `400`. A link to the page usually leaves the direction out, so give it a default with `cmp.Or`: -->
`?direction=desc`처럼 요청에서 받은 방향으로 정렬하려면 `db.ParseDirection`로 파싱하세요. 대소문자에 관계없이 `asc`와 `desc`를 허용하며, 빈 문자열을 포함한 그 밖의 값은 모두 `400`로 응답하는 오류가 됩니다. 페이지 링크에는 보통 방향이 생략되므로, `cmp.Or`로 기본값을 지정하세요:

```go
import (
	"cmp"

	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/web"
)

func Index(r *web.Request) *web.Response {
	direction, err := db.ParseDirection(cmp.Or(r.Query("direction"), "asc"))
	if err != nil {
		return web.Fail(err)
	}

	var posts []Post
	if err := db.Table("posts").OrderByDirection("title", direction).Get(r, &posts); err != nil {
		return web.Fail(err)
	}

	return web.JSON(posts)
}
```

<!-- `GroupBy` groups rows, and `Having` keeps the groups that meet a condition. The column you pass `Having` may be a grouped column or an aggregate, such as `count(*)`, or `count`, `sum`, `avg`, `min`, or `max` of a column. Write the aggregate again rather than its alias, because PostgreSQL can't refer to an alias in `having`. For example, this query finds the authors of more than ten posts: -->
`GroupBy`는 행을 그룹화하고, `Having`는 조건을 충족하는 그룹을 유지합니다. `Having`에 전달하는 열은 그룹화된 열이나 `count(*)` 같은 집계, 또는 열의 `count`, `sum`, `avg`, `min`, `max`일 수 있습니다. PostgreSQL은 `having`에서 별칭을 참조할 수 없으므로 별칭 대신 집계식을 다시 작성하세요. 예를 들어, 이 쿼리는 게시물을 10개 넘게 작성한 작성자를 찾습니다:

```go
var authors []struct {
	UserID int64
	Posts  int64
}
err := db.Table("posts").
	Select("user_id").
	SelectRaw("count(*) as posts").
	GroupBy("user_id").
	Having("count(*)", ">", 10).
	Get(ctx, &authors)
```

<!-- `OrHaving` joins a condition with `or`, and `HavingRaw` takes any other expression, written with a `?` for each value. -->
`OrHaving`는 `or`로 조건을 연결하고, `HavingRaw`는 각 값에 `?`를 사용하여 작성한 다른 표현식을 받습니다.

<!-- `Limit` caps how many rows a query returns, and `Offset` skips rows. `ForPage(page, perPage)` sets both, counting pages from 1. For example, the third page of fifteen users skips the first thirty: -->
`Limit`는 쿼리가 반환하는 행 수를 제한하고, `Offset`는 행을 건너뜁니다. `ForPage(page, perPage)`는 페이지 번호를 1부터 세며 두 값을 모두 설정합니다. 예를 들어, 페이지당 사용자가 15명인 경우 세 번째 페이지는 처음 30명을 건너뜁니다:

```go
db.Table("users").OrderBy("id").ForPage(3, 15) // limit 15 offset 30
```

<!-- To show a list a page at a time, with links to the other pages, [paginate](pagination.md) the query instead. `Paginate` reads the page that the request asks for and counts the pages for you. -->
다른 페이지로 이동하는 링크와 함께 목록을 한 페이지씩 표시하려면 쿼리에 [paginate](pagination.md)를 대신 사용하세요. `Paginate`는 요청에서 지정한 페이지를 읽고 페이지 수를 계산해 줍니다.

<a name="limiting-each-group"></a>
<!-- ### Limiting each group -->
### Limiting each group

<!-- A page that lists posts often shows each post's newest comments. `Limit` counts all the rows together, so `Limit(3)` would give you three comments in all. `LimitPer` applies the limit, and any offset, to each group of rows with the same value in a column instead. This query reads the three newest comments of each post in one query: -->
게시물 목록을 표시하는 페이지에서는 각 게시물의 최신 댓글을 함께 보여 주는 경우가 많습니다. `Limit`는 모든 행을 합쳐서 세므로, `Limit(3)`는 총 세 개의 댓글을 반환합니다. `LimitPer`는 대신 열의 값이 같은 행 그룹마다 제한과 오프셋을 적용합니다. 다음 쿼리는 한 번의 쿼리로 각 게시물의 최신 댓글 세 개를 읽습니다:

```go
type Comment struct {
	ID     int64  `json:"id"`
	PostID int64  `json:"post_id"`
	Body   string `json:"body"`
}

func NewestComments(ctx context.Context, postIDs []int64) ([]Comment, error) {
	var comments []Comment
	err := db.Table("comments").
		WhereIn("post_id", postIDs).
		Latest("created_at").
		Limit(3).
		LimitPer("post_id").
		Get(ctx, &comments)

	return comments, err
}
```

<!-- Each group's rows follow the query's order. The rows come back ranked across the groups: each post's newest comment first, then each post's second newest, and so on. Sort them by `post_id` in Go when the page shows them grouped. When you load comments through a model relationship, a [constrained eager load](model-relationships.md#constraining-eager-loads) with a limit does this for you. -->
각 그룹의 행은 쿼리의 정렬 순서를 따릅니다. 행은 그룹 전체에 걸쳐 순위별로 반환됩니다. 각 게시물의 최신 댓글이 먼저 나오고, 그다음 각 게시물의 두 번째로 최신인 댓글이 나오는 식입니다. 페이지에서 그룹별로 표시할 때는 Go에서 `post_id`를 기준으로 정렬하세요. 모델 관계를 통해 댓글을 로드할 때는 제한이 설정된 [constrained eager load](model-relationships.md#constraining-eager-loads)가 이 작업을 대신 수행합니다.

<a name="conditional-clauses"></a>
<!-- ## Conditional clauses -->
## Conditional clauses

<!-- Sometimes a clause should apply only in some cases, such as a filter for a field the request may leave out. `When` applies a function's clauses only when its condition is true. This handler searches posts by any of the filters in the query string: -->
요청에서 생략할 수 있는 필드의 필터처럼, 특정 경우에만 절을 적용해야 할 때가 있습니다. `When`는 조건이 참일 때만 함수의 절을 적용합니다. 다음 핸들러는 쿼리 문자열에 있는 필터를 사용하여 게시물을 검색합니다:

```go
func Search(r *web.Request) *web.Response {
	title := r.Query("title")
	author := r.Int("author")

	var posts []Post
	err := db.Table("posts").
		When(title != "", func(q *db.Query) *db.Query {
			return q.Where("title", "like", "%"+title+"%")
		}).
		When(author != 0, func(q *db.Query) *db.Query {
			return q.Where("user_id", "=", author)
		}).
		Latest("created_at").
		Get(r, &posts)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(posts)
}
```

<!-- `When` returns the query unchanged when the condition is false, so the search with no filters lists every post. -->
`When`는 조건이 거짓이면 쿼리를 변경하지 않고 반환하므로, 필터 없이 검색하면 모든 게시물이 나열됩니다.

<!-- When several queries share the same clauses, such as the conditions that make a post published, you may move the clauses into a function that takes a `*db.Query` and returns a `*db.Query`: -->
게시물이 게시된 상태가 되게 하는 조건처럼 여러 쿼리가 같은 절을 공유한다면, 해당 절을 `*db.Query`를 받아 `*db.Query`를 반환하는 함수로 옮길 수 있습니다:

```go
func published(q *db.Query) *db.Query {
	return q.Where("status", "=", "published").WhereNotNull("published_at")
}

var posts []Post
err := published(db.Table("posts")).Latest("published_at").Limit(10).Get(ctx, &posts)

count, err := published(db.Table("posts")).Where("user_id", "=", 42).Count(ctx)
```

<a name="joins"></a>
<!-- ## Joins -->
## Joins

<!-- When the rows you need span tables, such as each order with its customer's email address, join the tables. `Join` adds an inner join, and `LeftJoin` adds a left join. Each method takes the table, which may have an alias, and then two columns to compare with an operator: -->
각 주문과 해당 고객의 이메일 주소처럼 필요한 행이 여러 테이블에 걸쳐 있으면 테이블을 조인하세요. `Join`는 내부 조인을 추가하고, `LeftJoin`는 왼쪽 조인을 추가합니다. 각 메서드는 별칭을 지정할 수 있는 테이블을 받은 다음, 연산자로 비교할 두 열을 받습니다:

```go
var lines []struct {
	ID       int64
	Email    string
	Refunded *int64
}
err := db.Table("orders as o").
	Join("users as u", "u.id", "=", "o.user_id").
	LeftJoin("refunds as r", "r.order_id", "=", "o.id").
	Select("o.id", "u.email", "r.amount as refunded").
	Get(ctx, &lines)
```

<!-- A left join's columns are `NULL` when no row matches, so scan them into pointer fields. In a joined query, name each column with its table, as in `o.id`, because a column such as `id` is in more than one table. `Find` names the column itself and compares the first table's `id`. -->
왼쪽 조인의 열은 일치하는 행이 없으면 `NULL`이므로 포인터 필드로 스캔하세요. 조인된 쿼리에서는 `id` 같은 열이 여러 테이블에 있으므로 `o.id`처럼 각 열의 이름에 테이블을 함께 지정하세요. `Find`는 열 이름을 자체적으로 지정하고 첫 번째 테이블의 `id`를 비교합니다.

<!-- `RightJoin` also keeps the joined table's rows that no row of the query matches, and `CrossJoin(table)` pairs every row with every row of the other table. -->
`RightJoin`는 쿼리의 어떤 행과도 일치하지 않는 조인 대상 테이블의 행도 유지하며, `CrossJoin(table)`는 각 행을 다른 테이블의 모든 행과 짝짓습니다.

<!-- When a join needs more than one condition, such as only the approved refunds, use `JoinOn`, `LeftJoinOn`, or `RightJoinOn`. The function you pass adds the join's conditions, with `WhereColumn` for columns and the other `Where` methods for values: -->
승인된 환불만 포함하는 경우처럼 조인에 둘 이상의 조건이 필요하면 `JoinOn`, `LeftJoinOn` 또는 `RightJoinOn`를 사용하세요. 전달한 함수는 열에는 `WhereColumn`를, 값에는 다른 `Where` 메서드를 사용하여 조인 조건을 추가합니다:

```go
err := db.Table("orders as o").
	LeftJoinOn("refunds as r", func(q *db.Query) *db.Query {
		return q.WhereColumn("r.order_id", "=", "o.id").Where("r.status", "=", "approved")
	}).
	Select("o.id", "r.amount as refunded").
	Get(ctx, &lines)
```

<a name="subquery-joins-and-sources"></a>
<!-- ### Subquery joins and sources -->
### Subquery joins and sources

<!-- Sometimes the rows you join are themselves a query's result, such as each author's most recent post. `JoinSub` and `LeftJoinSub` join a query under an alias, which names its columns in the rest of the query: -->
각 작성자의 가장 최근 게시물처럼 조인할 행 자체가 쿼리 결과인 경우도 있습니다. `JoinSub`와 `LeftJoinSub`는 쿼리에 별칭을 지정하여 조인하며, 쿼리의 나머지 부분에서는 이 별칭으로 해당 열을 지정합니다:

```go
latest := db.Table("posts").
	Select("user_id").
	SelectRaw("max(created_at) as last_posted_at").
	GroupBy("user_id")

var authors []struct {
	Name         string
	LastPostedAt time.Time
}
err := db.Table("users").
	JoinSub(latest, "latest", "latest.user_id", "=", "users.id").
	Select("users.name", "latest.last_posted_at").
	Get(ctx, &authors)
```

<!-- To filter or aggregate a query's results again, such as to find the customers whose total spending is over 1,000, start a new query on those results with `db.TableSub`. It takes the inner query and an alias, as `JoinSub` does. A query from `db.TableSub` can read rows, but can't insert, update, or delete them: -->
총지출이 1,000을 초과하는 고객을 찾는 경우처럼 쿼리 결과를 다시 필터링하거나 집계하려면 `db.TableSub`로 해당 결과에 대한 새 쿼리를 시작하세요. 이 메서드는 `JoinSub`처럼 내부 쿼리와 별칭을 받습니다. `db.TableSub`로 만든 쿼리는 행을 읽을 수 있지만 삽입, 업데이트 또는 삭제할 수는 없습니다:

```go
totals := db.Table("orders").Select("user_id").SelectRaw("sum(total) as spent").GroupBy("user_id")

var bigSpenders []int64
err := db.TableSub(totals, "totals").Where("spent", ">", 1000).Pluck(ctx, "user_id", &bigSpenders)
```

<a name="unions"></a>
<!-- ## Unions -->
## Unions

<!-- Sometimes you need the rows of two queries in one list, such as every user who is missing either a first name or a last name. `Union` adds another query's rows and returns each distinct row once, while `UnionAll` keeps duplicate rows. The queries must read the same number of columns. The first query's order, limit, and offset apply to the combined rows: -->
이름이나 성이 누락된 모든 사용자처럼 두 쿼리의 행을 하나의 목록으로 가져와야 하는 경우가 있습니다. `Union`는 다른 쿼리의 행을 추가하고 서로 다른 각 행을 한 번씩 반환하며, `UnionAll`는 중복 행을 유지합니다. 두 쿼리는 동일한 수의 열을 읽어야 합니다. 첫 번째 쿼리의 정렬 순서, 제한 및 오프셋은 결합된 행에 적용됩니다:

```go
unnamed := db.Table("users").Select("id", "email").WhereNull("first_name")

var users []struct {
	ID    int64
	Email string
}
err := db.Table("users").
	Select("id", "email").
	WhereNull("last_name").
	Union(unnamed).
	OrderBy("id").
	Get(ctx, &users)
```

<!-- `Count`, `Exists`, and the [paginators](pagination.md) count the combined rows. -->
`Count`, `Exists` 및 [paginators](pagination.md)는 결합된 행의 수를 셉니다.

<a name="raw-expressions"></a>
<!-- ## Raw expressions -->
## Raw expressions

<!-- Sometimes you need SQL that the query builder doesn't model, such as a window function. The raw methods write your SQL into the query as it is. Write a `?` for each value, as you would in a [raw query](database.md#binding-values): -->
때로는 윈도우 함수처럼 쿼리 빌더가 지원하지 않는 SQL이 필요합니다. Raw 메서드는 작성한 SQL을 쿼리에 그대로 삽입합니다. [raw query](database.md#binding-values)에서와 마찬가지로 각 값에 대해 `?`를 작성하세요:

<!--
| Method | Adds |
| --- | --- |
| `SelectRaw(sql, args...)` | A column |
| `WhereRaw(sql, args...)`, `OrWhereRaw(sql, args...)` | A condition, in parentheses |
| `HavingRaw(sql, args...)` | A condition on the groups |
| `OrderByRaw(sql, args...)` | An ordering |
-->
| 메서드 | 추가하는 내용 |
| --- | --- |
| `SelectRaw(sql, args...)` | 열 |
| `WhereRaw(sql, args...)`, `OrWhereRaw(sql, args...)` | 괄호로 묶인 조건 |
| `HavingRaw(sql, args...)` | 그룹에 대한 조건 |
| `OrderByRaw(sql, args...)` | 정렬 순서 |

```go
var ranked []struct {
	Name     string
	Position int64
}
err := db.Table("players").
	Select("name").
	SelectRaw("rank() over (order by score desc) as position").
	WhereRaw("score * ? > ?", 2, 1000).
	OrderByRaw("score desc").
	Get(ctx, &ranked)
```

<!-- To compare a column with an expression rather than a value, such as posts with more than twice as many votes as downvotes, wrap the expression in `db.Raw`. A `db.Raw` works as the value in `Where`, an insert, or an update: -->
반대표 수의 두 배보다 많은 득표 수를 가진 게시물을 찾는 경우처럼, 컬럼을 값이 아닌 표현식과 비교하려면 표현식을 `db.Raw`로 감싸세요. `db.Raw`는 `Where`, 삽입 또는 업데이트에서 값으로 사용할 수 있습니다:

```go
db.Table("posts").Where("votes", ">", db.Raw("downvotes * ?", 2))
```

<!-- To match a raw condition against a list, pass the list with [`db.In`](database.md#binding-values), which binds one value per item: -->
원시 조건을 목록과 대조하려면 [`db.In`](database.md#binding-values)로 목록을 전달하세요. 이렇게 하면 항목마다 값 하나가 바인딩됩니다:

```go
db.Table("players").WhereRaw("season in (?)", db.In([]int{2025, 2026}))
```

<!--
> [!WARNING]
> Laravel writes a raw expression's SQL into the query without quoting it. Pass input as an argument for a `?`, and never build the SQL string from input.
-->
> [!WARNING]
> Laravel은 원시 표현식의 SQL을 따옴표로 감싸지 않고 쿼리에 삽입합니다. 입력은 `?`의 인수로 전달하고, 입력으로 SQL 문자열을 구성하지 마세요.

<a name="inserts"></a>
<!-- ## Inserts -->
## Inserts

<!-- To insert rows, describe each row as a `db.Values` map from column names to values. `Insert` inserts one or more rows, and every row must have the same columns: -->
행을 삽입하려면 각 행을 컬럼 이름과 값을 연결하는 `db.Values` 맵으로 표현하세요. `Insert`는 하나 이상의 행을 삽입하며, 모든 행은 동일한 컬럼을 가져야 합니다:

```go
err := db.Table("users").Insert(ctx, db.Values{"name": "Taylor", "email": "taylor@laravel.com", "votes": 0})

err = db.Table("users").Insert(ctx,
	db.Values{"name": "Taylor", "email": "taylor@laravel.com"},
	db.Values{"name": "Abigail", "email": "abigail@laravel.com"},
)
```

<!-- To insert a slice of rows, pass it with `...`, as in `Insert(ctx, rows...)`. Databases limit how many values one statement may bind, so split an import of thousands of rows into several calls. -->
행 슬라이스를 삽입하려면 `Insert(ctx, rows...)`처럼 `...`를 사용하여 전달하세요. 데이터베이스는 하나의 문에 바인딩할 수 있는 값의 수를 제한하므로, 수천 개의 행을 가져올 때는 여러 호출로 나누세요.

<!-- The query builder doesn't set timestamp columns such as `created_at` for you, so include them in each `db.Values`. -->
쿼리 빌더는 `created_at` 같은 타임스탬프 컬럼을 자동으로 설정하지 않으므로, 각 `db.Values`에 포함하세요.

<!-- After an insert, you'll often redirect to the new row's page, which needs the row's ID. `InsertGetID` inserts one row and returns its `id` column. On MySQL and MariaDB, `id` must be the table's auto-increment column. In your application, [validate](validation.md) the input before you insert it: -->
삽입 후에는 새 행의 페이지로 리디렉션하는 경우가 많으며, 이때 해당 행의 ID가 필요합니다. `InsertGetID`는 행 하나를 삽입하고 해당 행의 `id` 컬럼을 반환합니다. MySQL과 MariaDB에서는 `id`가 테이블의 자동 증가 컬럼이어야 합니다. 애플리케이션에서 입력을 삽입하기 전에 [validate](validation.md)하세요:

```go
func Store(r *web.Request) *web.Response {
	now := date.Now(r)

	id, err := db.Table("posts").InsertGetID(r, db.Values{
		"title":      r.String("title"),
		"created_at": now,
		"updated_at": now,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", "post", id)
}
```

<!-- When some rows may already exist, such as subscribers in an import that overlaps an earlier one, `InsertOrIgnore` skips the rows that would break a unique index. It returns how many rows it inserted: -->
이전에 가져온 데이터와 겹치는 구독자 데이터를 가져오는 경우처럼 일부 행이 이미 존재할 수 있다면, `InsertOrIgnore`는 고유 인덱스를 위반하게 되는 행을 건너뜁니다. 삽입한 행의 수를 반환합니다:

```go
inserted, err := db.Table("subscribers").InsertOrIgnore(ctx,
	db.Values{"email_address": "taylor@laravel.com"},
	db.Values{"email_address": "abigail@laravel.com"},
)
```

<!-- To copy rows from one table into another, such as moving inactive users into an archive, `InsertUsing` inserts the rows another query reads, without loading them into Go. It fills the columns you name, in the order the query selects them, and returns how many rows it inserted: -->
비활성 사용자를 보관 테이블로 옮기는 것처럼 한 테이블의 행을 다른 테이블로 복사할 때, `InsertUsing`는 다른 쿼리가 읽은 행을 Go로 로드하지 않고 삽입합니다. 쿼리가 선택하는 순서대로 지정한 열을 채우고, 삽입한 행 수를 반환합니다:

```go
inactive := db.Table("users").Select("id", "email").Where("active", "=", false)

archived, err := db.Table("archived_users").InsertUsing(ctx, []string{"user_id", "email"}, inactive)
```

<a name="upserts"></a>
<!-- ### Upserts -->
### Upserts

<!-- When you sync data from another system, such as flight prices from a supplier, some rows are new and others already exist. `Upsert` inserts the new rows and updates the existing ones in one statement. After the rows, it takes the columns that identify a row, and then the columns to update from the incoming row: -->
공급업체의 항공편 가격처럼 다른 시스템의 데이터를 동기화할 때는 새 행도 있고 이미 존재하는 행도 있습니다. `Upsert`는 하나의 구문으로 새 행을 삽입하고 기존 행을 업데이트합니다. 행 데이터 다음에는 행을 식별하는 열을 받고, 그다음에는 들어오는 행의 값으로 업데이트할 열을 받습니다:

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

<!-- The identifying columns need a unique index. Pass `nil` as the last argument to update every column that isn't one of them, or an empty list to leave the rows that exist as they are. -->
행을 식별하는 열에는 고유 인덱스가 필요합니다. 마지막 인수로 `nil`를 전달하면 식별 열을 제외한 모든 열을 업데이트하고, 빈 목록을 전달하면 기존 행을 그대로 둡니다.

<!-- Sometimes the new value depends on the row that's already there, such as a page's view count that each upsert adds to. `UpsertSet` takes the values to set on an existing row instead of a list of columns. `db.Excluded` reads a column of the incoming row, and a `db.Raw` expression may combine it with the stored row's columns. Qualify the stored row's columns with the table's name, because PostgreSQL can't tell an unqualified column from the incoming one: -->
업서트할 때마다 증가하는 페이지 조회 수처럼 새 값이 기존 행에 따라 달라지는 경우도 있습니다. `UpsertSet`는 열 목록 대신 기존 행에 설정할 값을 받습니다. `db.Excluded`는 들어오는 행의 열을 읽으며, `db.Raw` 표현식은 이를 저장된 행의 열과 조합할 수 있습니다. PostgreSQL은 테이블 이름이 붙지 않은 열을 들어오는 행의 열과 구분할 수 없으므로, 저장된 행의 열에는 테이블 이름을 붙이세요:

```go
_, err := db.Table("page_views").UpsertSet(ctx,
	[]db.Values{{"path": "/pricing", "views": 1}},
	[]string{"path"},
	db.Values{"views": db.Raw("page_views.views + ?", db.Excluded("views"))},
)
```

<!-- The first upsert for `/pricing` inserts a row with 1 view, and each one after it adds 1 to the stored count. -->
`/pricing`에 대한 첫 번째 업서트는 조회 수가 1인 행을 삽입하고, 이후 업서트할 때마다 저장된 조회 수에 1를 더합니다.

<a name="updates"></a>
<!-- ## Updates -->
## Updates

<!-- `Update` sets columns on the matching rows, and returns how many rows matched, including rows that already held the new values. A value may be a `db.Raw` expression, so the new value may refer to the row's own columns: -->
`Update`는 조건에 일치하는 행의 열 값을 설정하고, 이미 새 값을 가지고 있던 행을 포함하여 조건에 일치한 행 수를 반환합니다. 값으로 `db.Raw` 표현식을 사용할 수 있으므로, 새 값에서 해당 행 자체의 열을 참조할 수 있습니다:

```go
changed, err := db.Table("users").
	Where("id", "=", 1).
	Update(ctx, db.Values{"name": "Taylor", "votes": db.Raw("votes * ?", 2)})
```

<!-- A column with a [JSON path](#json-columns) sets one key of the document and keeps the rest. The value is written as JSON, so a number stays a number: -->
[JSON path](#json-columns)가 포함된 열은 문서의 키 하나를 설정하고 나머지는 유지합니다. 값은 JSON으로 기록되므로 숫자는 숫자로 유지됩니다:

```go
_, err := db.Table("users").
	Where("id", "=", 1).
	Update(ctx, db.Values{"options->language": "es", "options->notifications->mentions": false})
```

<!-- `Increment` and `Decrement` add to or subtract from one column, in the database, so two requests that change the same row at once don't overwrite each other: -->
`Increment`와 `Decrement`는 데이터베이스에서 하나의 열 값을 더하거나 빼므로, 두 요청이 동시에 같은 행을 변경해도 서로 덮어쓰지 않습니다:

```go
_, err := db.Table("posts").Where("id", "=", 1).Increment(ctx, "votes", 1)
```

<!-- The amount may be any integer or float. For money and other exact amounts, such as an account's balance, pass a `numeric.Decimal`, so the amount keeps every digit: -->
값은 정수나 부동소수점 수일 수 있습니다. 계좌 잔액처럼 금액이나 그 밖의 정확한 값이 필요한 경우에는 모든 자릿수가 유지되도록 `numeric.Decimal`를 전달하세요:

```go
_, err := db.Table("accounts").Where("id", "=", 42).Decrement(ctx, "balance", numeric.MustParse("25.00"))
```

<!-- `UpdateOrInsert` takes two sets of values. It updates the rows that match the first set with the second, or inserts a row that holds both when no row matches. It checks first and writes second, so two requests at the same moment can both insert. When that matters, use [`Upsert`](#upserts) and a unique index: -->
`UpdateOrInsert`는 두 값 집합을 받습니다. 첫 번째 집합과 일치하는 행을 두 번째 집합의 값으로 업데이트하거나, 일치하는 행이 없으면 두 집합을 모두 포함하는 행을 삽입합니다. 먼저 확인한 다음 쓰기를 수행하므로, 동시에 들어온 두 요청이 모두 행을 삽입할 수 있습니다. 이것이 문제가 된다면 [`Upsert`](#upserts)와 고유 인덱스를 사용하세요:

```go
err := db.Table("users").UpdateOrInsert(ctx,
	db.Values{"email": "taylor@laravel.com"},
	db.Values{"name": "Taylor"},
)
```

<!-- An update or delete can't have joins, groups, an ordering, or a limit, and returns an error if it does. Filter with a subquery instead, such as `WhereIn("id", db.Table(...))`. -->
업데이트나 삭제에는 조인, 그룹화, 정렬 또는 개수 제한을 사용할 수 없으며, 이러한 항목이 있으면 오류를 반환합니다. 대신 `WhereIn("id", db.Table(...))`와 같은 서브쿼리로 필터링하세요.

<a name="deletes"></a>
<!-- ## Deletes -->
## Deletes

<!-- `Delete` deletes the matching rows, and returns how many rows it deleted. To empty a whole table, such as a table of expired sessions, `Truncate` deletes every row and resets the table's auto-increment counter: -->
`Delete`는 일치하는 행을 삭제하고 삭제한 행 수를 반환합니다. 만료된 세션 테이블처럼 테이블 전체를 비우려면 `Truncate`를 사용하세요. 모든 행을 삭제하고 테이블의 자동 증가 카운터를 초기화합니다:

```go
deleted, err := db.Table("users").Where("votes", "<", 10).Delete(ctx)

err = db.Table("sessions").Truncate(ctx)
```

<!-- On PostgreSQL and MySQL, `Truncate` fails on a table that another table's foreign key refers to, so empty such a table with `Delete` instead. -->
PostgreSQL과 MySQL에서는 다른 테이블의 외래 키가 참조하는 테이블에 `Truncate`를 사용하면 실패하므로, 이런 테이블은 대신 `Delete`로 비우세요.

<a name="returning-the-rows-a-write-changes"></a>
<!-- ## Returning the rows a write changes -->
## Returning the rows a write changes

<!-- After a write, you'll sometimes need the rows as the database stored them, with their defaults and generated keys, such as to return a new post as JSON. `InsertReturning`, `UpdateReturning`, and `DeleteReturning` run the write and scan the rows it changed in one statement. Pass a pointer to a struct for the first row, or to a slice for every row: -->
쓰기 후에는 새 게시물을 JSON으로 반환할 때처럼 기본값과 생성된 키를 포함하여 데이터베이스에 저장된 그대로의 행이 필요할 때가 있습니다. `InsertReturning`, `UpdateReturning`, `DeleteReturning`는 하나의 문으로 쓰기를 실행하고 변경된 행을 스캔합니다. 첫 번째 행을 가져오려면 구조체 포인터를, 모든 행을 가져오려면 슬라이스 포인터를 전달하세요:

```go
func Store(r *web.Request) *web.Response {
	var post Post
	err := db.Table("posts").InsertReturning(r, &post, db.Values{"title": r.String("title"), "user_id": 42})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

<!-- These methods scan every column, unless you name the columns with `Select`. For example, this update archives the posts with fewer than ten votes and scans the archived posts' IDs: -->
이 메서드들은 `Select`로 열을 지정하지 않으면 모든 열을 스캔합니다. 예를 들어, 다음 업데이트는 투표 수가 10개 미만인 게시물을 보관 처리하고 보관 처리된 게시물의 ID를 스캔합니다:

```go
var archived []int64
err := db.Table("posts").Select("id").Where("votes", "<", 10).UpdateReturning(ctx, &archived, db.Values{"archived": true})
```

<!-- PostgreSQL and SQLite support all three. MariaDB supports `InsertReturning` and `DeleteReturning`, and MySQL supports none of them, so on MySQL run the write, then read the rows. With a struct, `UpdateReturning` and `DeleteReturning` return a `*db.NotFoundError` when no row matched. -->
PostgreSQL과 SQLite는 세 가지 모두를 지원합니다. MariaDB는 `InsertReturning`와 `DeleteReturning`를 지원하며, MySQL은 어느 것도 지원하지 않으므로 MySQL에서는 쓰기를 실행한 다음 행을 읽으세요. 구조체를 사용하는 경우, 일치하는 행이 없으면 `UpdateReturning`와 `DeleteReturning`는 `*db.NotFoundError`를 반환합니다.

<a name="pessimistic-locking"></a>
<!-- ## Pessimistic locking -->
## Pessimistic locking

<!-- When two requests read and then change the same row, such as an account balance, one can overwrite the other. Locking prevents that. Inside a [transaction](database.md#transactions), `LockForUpdate` locks the rows a query reads until the transaction ends, so no other transaction can change or lock them. `SharedLock` stops other transactions from changing them, but lets them read: -->
두 요청이 계정 잔액과 같은 동일한 행을 읽은 다음 변경하면, 한 요청이 다른 요청의 변경 사항을 덮어쓸 수 있습니다. 잠금은 이를 방지합니다. [transaction](database.md#transactions) 내에서 `LockForUpdate`은 트랜잭션이 끝날 때까지 쿼리가 읽는 행을 잠가 다른 트랜잭션이 해당 행을 변경하거나 잠글 수 없게 합니다. `SharedLock`는 다른 트랜잭션이 해당 행을 변경하지 못하게 하지만 읽는 것은 허용합니다:

```go
import (
	"context"
	"errors"

	"github.com/laravel/go-framework/db"
)

var ErrInsufficientFunds = errors.New("the account's balance is too low")

func Withdraw(ctx context.Context, id, amount int64) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		var balance int64
		err := db.Table("accounts").Where("id", "=", id).LockForUpdate().Value(ctx, "balance", &balance)
		if err != nil {
			return err
		}
		if balance < amount {
			return ErrInsufficientFunds
		}

		_, err = db.Table("accounts").Where("id", "=", id).Decrement(ctx, "balance", amount)

		return err
	})
}
```

<!-- SQLite lets one transaction write at a time, so both methods do nothing there. Retry transactions that wait too long for a lock with [`TransactionWithAttempts`](database.md#handling-deadlocks). -->
SQLite는 한 번에 하나의 트랜잭션만 쓰기를 수행하도록 허용하므로, 두 메서드 모두 SQLite에서는 아무 동작도 하지 않습니다. 잠금을 너무 오래 기다리는 트랜잭션은 [`TransactionWithAttempts`](database.md#handling-deadlocks)을 사용하여 재시도하세요.

<!-- Normally a query waits for rows that another transaction has locked. `SkipLocked` leaves those rows out instead, which lets several workers each claim a different row from one table, as a job queue does. `NoWait` fails the query right away rather than waiting. For that error, `db.FailureOf` returns `db.LockTimeout`. Both methods lock the rows for update when the query has no lock of its own, and both need MySQL 8.0 or MariaDB 10.6 or later. For example, this function lets each export worker claim the oldest export that no other worker has started: -->
일반적으로 쿼리는 다른 트랜잭션이 잠근 행을 기다립니다. `SkipLocked`은 대신 해당 행을 제외하므로, 작업 큐처럼 여러 워커가 하나의 테이블에서 각기 다른 행을 가져가 처리할 수 있습니다. `NoWait`은 기다리지 않고 쿼리를 즉시 실패하게 합니다. 이 오류에 대해 `db.FailureOf`는 `db.LockTimeout`을 반환합니다. 두 메서드 모두 쿼리 자체에 잠금이 없으면 행에 업데이트용 잠금을 설정하며, MySQL 8.0 또는 MariaDB 10.6 이상이 필요합니다. 예를 들어, 이 함수는 각 내보내기 워커가 다른 워커가 아직 시작하지 않은 가장 오래된 내보내기를 가져가 처리하도록 합니다:

```go
func ClaimExport(ctx context.Context, worker string) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		var id int64
		err := db.Table("exports").WhereNull("started_at").OrderBy("id").SkipLocked().Value(ctx, "id", &id)
		if err != nil {
			return err // a *db.NotFoundError when every export is taken
		}

		_, err = db.Table("exports").Where("id", "=", id).Update(ctx, db.Values{"started_at": date.Now(ctx), "worker": worker})

		return err
	})
}
```

<a name="debugging"></a>
<!-- ## Debugging -->
## Debugging

<!-- When a query doesn't return the rows you expect, it helps to see the SQL that Laravel wrote. `ToSQL` returns the SQL and the bound values that a query would send to your database, without running it: -->
쿼리가 예상한 행을 반환하지 않을 때는 Laravel이 작성한 SQL을 확인하면 도움이 됩니다. `ToSQL`은 쿼리를 실행하지 않고, 해당 쿼리가 데이터베이스에 전송할 SQL과 바인딩된 값을 반환합니다:

```go
sql, args, err := db.Table("users").Where("votes", ">", 100).ToSQL(ctx)

// On PostgreSQL, sql is: select * from "users" where "votes" > $1
// and args is []any{100}.
```

<!-- To see the queries your application runs, set `LOG_LEVEL` to `debug`. To act on each query, such as to report the slow ones, register a [query listener](database.md#listening-for-queries). -->
애플리케이션이 실행하는 쿼리를 보려면 `LOG_LEVEL`을 `debug`로 설정하세요. 느린 쿼리를 보고하는 등 각 쿼리에 대해 작업을 수행하려면 [query listener](database.md#listening-for-queries)을 등록하세요.
