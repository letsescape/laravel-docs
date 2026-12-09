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
アプリケーションのデータベース処理の大半は、最新の投稿の一覧表示、ユーザーの注文数の集計、複数のレコードをまとめてアーカイブ済みにするなど、行の読み書きです。クエリビルダーを使うと、これらのクエリをGoのメソッド呼び出しとして記述し、行を独自の構造体にスキャンできます。Laravelはデータベースに応じたSQLを生成し、すべての値をパラメーターとしてバインドして、クエリを実行します。同じクエリがPostgreSQL、MySQL、MariaDB、SQLiteで動作し、[raw queries](database.md#running-queries)と同じ接続とトランザクションを使用します。[models](models.md)はクエリビルダーを基盤としているため、このページの句はモデルのクエリでも使用できます。

<!-- You may start a query with `db.Table`, add clauses to it, and finish with a method that runs it. For example, this handler lists the ten most popular published posts: -->
`db.Table`でクエリを開始し、句を追加して、最後に実行用のメソッドを呼び出せます。たとえば、次のハンドラーは公開済みの投稿のうち、人気の高い上位10件を一覧表示します。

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
`Get`は、[Mapping rows to structs](database.md#mapping-rows-to-structs)で説明されているように、名前でカラムとフィールドを対応付け、渡されたスライスに行をスキャンします。

<!-- A query is an ordinary Go value. Each clause method returns a new query and leaves the original query unchanged, so you may keep a query, pass it to a function, and run it more than once. Nothing reaches the database until you call a method that takes a context, such as `Get`, `Count`, or `Update`. The query runs on the database that the context carries, and joins any [transaction](database.md#transactions) the context is in. In a handler, pass the request `r`. In a job, a command, or a function of your own, pass the `context.Context` it receives: -->
クエリは通常のGoの値です。各句のメソッドは新しいクエリを返し、元のクエリを変更しないため、クエリを保持したり、関数に渡したり、複数回実行したりできます。`Get`、`Count`、`Update`など、コンテキストを受け取るメソッドを呼び出すまで、データベースには何も送信されません。クエリはコンテキストが保持するデータベース上で実行され、コンテキストが[transaction](database.md#transactions)内にある場合はそのトランザクションに参加します。ハンドラーでは、リクエスト`r`を渡してください。ジョブ、コマンド、独自の関数では、それが受け取る`context.Context`を渡してください。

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
クエリを組み立てたら、それを実行して行を取得するメソッドが必要です。これらのメソッドはそれぞれ、スキャン先へのポインターを受け取ります。すべての行を取得する場合はスライスへのポインター、1行を取得する場合は構造体または単一の値へのポインターを渡します。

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
| メソッド | スキャン先 |
| --- | --- |
| `Get(ctx, &rows)` | すべての行をスライスに格納 |
| `First(ctx, &row)` | 最初の行。行がない場合は `*db.NotFoundError` |
| `Find(ctx, &row, id)` | `id` 列が `id` と等しい行。行がない場合は `*db.NotFoundError` |
| `Sole(ctx, &row)` | 一致する唯一の行。行がない場合は `*db.NotFoundError`、複数ある場合は `*db.MultipleRowsError` |
| `Value(ctx, column, &value)` | 最初の行の1つの列。行がない場合は `*db.NotFoundError` |
| `Pluck(ctx, column, &values)` | すべての行の1つのカラムをスライスに読み込む |

<!-- A `*db.NotFoundError` responds with a `404`, so a handler that shows one record passes the error to `web.Fail` and needs no check of its own: -->
`*db.NotFoundError` は `404` で応答するため、1 件のレコードを表示するハンドラはエラーを `web.Fail` に渡すだけで、独自のチェックは必要ありません:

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
`Find` には、`r.PathValue` からの文字列ではなく、`r.PathInt` からの整数を渡してください。PostgreSQL は整数カラムに対して `hello` のような文字列を受け付けず、リクエストは `404` ではなく `500` で失敗します。

<!-- Sometimes you need only one column, such as a user's email address or the titles of the featured posts. `Value` reads one column of the first row, and `Pluck` reads one column of every row: -->
ユーザーのメールアドレスや注目の投稿のタイトルなど、1 つのカラムだけが必要な場合もあります。`Value` は最初の行の 1 つのカラムを読み取り、`Pluck` はすべての行の 1 つのカラムを読み取ります:

```go
var email string
err := db.Table("users").Where("name", "=", "Taylor").Value(ctx, "email", &email)

var titles []string
err = db.Table("posts").Where("featured", "=", true).OrderBy("title").Pluck(ctx, "title", &titles)
```

<!-- To read a column that may be `NULL` with `Value`, pass a pointer to a pointer, such as a `**string`, which is `nil` for `NULL`. -->
`NULL` の可能性があるカラムを `Value` で読み取るには、`**string` のようなポインタへのポインタを渡してください。これは `NULL` の場合に `nil` になります。

<!-- When you only need to know whether a row exists, such as whether an email address is already registered, call `Exists`: -->
メールアドレスがすでに登録されているかどうかなど、行が存在するかどうかだけを知りたい場合は、`Exists` を呼び出してください:

```go
exists, err := db.Table("users").Where("email", "=", "taylor@laravel.com").Exists(ctx)
```

<a name="aggregates"></a>
<!-- ### Aggregates -->
### Aggregates

<!-- Dashboards and reports often need a single number, such as how many users signed up or how many votes an author's posts received. `Count` returns how many rows match. `Sum`, `Min`, `Max`, and `Avg` scan a column's aggregate into the value you pass: -->
ダッシュボードやレポートでは、登録したユーザー数や、ある著者の投稿が獲得した票数など、単一の数値が必要になることがよくあります。`Count` は一致する行数を返します。`Sum`、`Min`、`Max`、`Avg` は、カラムの集計結果を渡された値に読み込みます:

```go
users, err := db.Table("users").Count(ctx)

var votes int64
err = db.Table("posts").Where("user_id", "=", 42).Sum(ctx, "votes", &votes)

var average float64
err = db.Table("posts").Avg(ctx, "votes", &average)
```

<!-- When no row matches, `Sum` scans `0`, but `Min`, `Max`, and `Avg` scan `NULL`. If the query might match no rows, pass those methods a pointer to a pointer, which is `nil` for `NULL`: -->
一致する行がない場合、`Sum` は `0` を読み込みますが、`Min`、`Max`、`Avg` は `NULL` を読み込みます。クエリに一致する行がない可能性がある場合は、これらのメソッドにポインタへのポインタを渡してください。これは `NULL` の場合に `nil` になります:

```go
var highest *int64
err := db.Table("posts").Where("user_id", "=", 42).Max(ctx, "votes", &highest)
```

<!-- Sum a `decimal` column, such as an order's total, into a [`numeric.Decimal`](database.md#dates-times-and-decimals), which keeps every digit that a `float64` would round: -->
注文の合計金額などの `decimal` カラムを合計して [`numeric.Decimal`](database.md#dates-times-and-decimals) に格納すると、`float64` では丸められる桁もすべて保持されます:

```go
import "github.com/laravel/go-framework/numeric"

var revenue numeric.Decimal
err := db.Table("orders").Where("status", "=", "paid").Sum(ctx, "total", &revenue)
```

<!-- `CountDistinct` counts the different values a column holds, such as how many customers placed this month's orders. It leaves out `NULL`: -->
`CountDistinct` は、今月の注文を行った顧客数など、カラムに含まれる異なる値の数を数えます。`NULL` は除外されます:

```go
buyers, err := db.Table("orders").WhereMonth("created_at", "=", 11).CountDistinct(ctx, "user_id")
```

<a name="chunking-and-streaming"></a>
<!-- ### Chunking and streaming -->
### Chunking and streaming

<!-- When you need to work through thousands of rows, you don't want them all in memory at once. `ChunkByID` returns an iterator over pages of rows, ordered by an integer key column. Each page starts after the last key of the page before, so the loop may update or delete the rows it reads. Give the row type in brackets: -->
数千行を処理する必要がある場合、すべての行を一度にメモリに保持することは避けたいものです。`ChunkByID` は、整数のキーカラムで並べられた行をページ単位で返すイテレータを返します。各ページは前のページの最後のキーの後から始まるため、ループ内で読み取った行を更新したり削除したりできます。角括弧内に行の型を指定してください:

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
クエリはキーカラムを読み取る必要があり、行の型にはそのカラムに対応するフィールドが必要です。`ChunkByID` は、クエリに設定された並び順に代えて、キー自体で行を並べます。

<!-- If you'd rather handle one row at a time, `LazyByID` takes the same arguments and yields each row on its own, while it still reads a page of rows per query: -->
1行ずつ処理したい場合は、`LazyByID` が同じ引数を受け取り、各行を個別に返します。この場合も、クエリごとに1ページ分の行を読み取ります:

```go
for user, err := range db.Table("users").LazyByID[User](ctx, 500, "id") {
	if err != nil {
		return err
	}

	fmt.Println(user.ID, user.Email)
}
```

<!-- To walk the keys from the largest to the smallest, such as the newest users first, use `ChunkByIDDesc` and `LazyByIDDesc`, which take the same arguments. -->
新しいユーザーから順に処理する場合など、キーを大きい順にたどるには、同じ引数を受け取る `ChunkByIDDesc` と `LazyByIDDesc` を使用してください。

<!-- `Chunk(ctx, size)` reads pages in the query's own order. It pages with a limit and an offset, so the query needs an `OrderBy`. Use it only when the loop doesn't change which rows match, because a row that stops matching shifts every later page. -->
`Chunk(ctx, size)` は、クエリ自体の並び順でページを読み取ります。件数制限とオフセットを使ってページ分割するため、クエリには `OrderBy` が必要です。条件に一致しなくなる行があると、それ以降のすべてのページがずれるため、ループによって条件に一致する行が変わらない場合にのみ使用してください。

<!-- When you only read the rows, such as to send a newsletter to every subscriber, `Cursor` runs a single query and yields its rows one at a time as the database sends them: -->
すべての購読者にニュースレターを送信する場合など、行を読み取るだけの場合、`Cursor` は単一のクエリを実行し、データベースから行が送られてくるたびに1行ずつ返します:

```go
for email, err := range db.Table("subscribers").Select("email").OrderBy("id").Cursor[string](ctx) {
	if err != nil {
		return err
	}

	// Send the newsletter...
}
```

<!-- A cursor holds a connection from the pool until the loop ends, so keep slow work out of the loop. Inside a transaction, the loop can't run other queries, since the cursor holds the transaction's connection. Read the rows with `Get` first when the loop needs to write. -->
カーソルはループが終了するまでプールから取得した接続を保持するため、時間のかかる処理はループの外で行ってください。トランザクション内では、カーソルがトランザクションの接続を保持するため、ループ内でほかのクエリを実行できません。ループ内で書き込みが必要な場合は、先に `Get` で行を読み取ってください。

<a name="select-statements"></a>
<!-- ## Select statements -->
## Select statements

<!-- Without `Select`, a query reads every column. When you need only a few columns, such as a user's ID and name for a list of authors, name them with `Select`. Each column may have an alias, and each call adds to the list. `Distinct` returns each distinct row only once: -->
`Select`を指定しない場合、クエリはすべてのカラムを読み取ります。著者一覧に使うユーザーのIDと名前など、一部のカラムだけが必要な場合は、`Select`で指定します。各カラムにはエイリアスを付けることができ、呼び出すたびにリストに追加されます。`Distinct`は重複する行を除き、各行を一度だけ返します:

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
PostgreSQLは`json`カラムの値を比較できないため、そのカラムを読み取るクエリでは`Distinct`と[`Union`](#unions)が失敗します。代わりに[`table.JSONB`](schema.md#column-types)でカラムを作成するか、選択対象からそのカラムを除外してください。

<!-- Laravel quotes every table and column name, so `Select("count(*)")` reads a column named `count(*)`. Write an expression with `SelectRaw` instead: -->
Laravelはすべてのテーブル名とカラム名を引用符で囲むため、`Select("count(*)")`は`count(*)`という名前のカラムを読み取ります。式を書くには、代わりに`SelectRaw`を使ってください:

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
> 引用符で囲むことでSQLインジェクションは防げますが、リクエストから取得したカラム名を使うと、読み取るべきでないデータを読み取れてしまう可能性があります。たとえば、`password`で並べ替えると、全員のパスワードハッシュの順序が明らかになります。リクエストの入力を名前として使う前に、許可されたカラムのリストと照合してください。

<a name="conditions"></a>
<!-- ## Conditions -->
## Conditions

<a name="comparing-columns-and-values"></a>
<!-- ### Comparing columns and values -->
### Comparing columns and values

<!-- Most queries keep only some rows, such as the users with at least 100 votes. `Where` takes a column, an operator, and a value, and keeps the rows where the comparison is true: -->
ほとんどのクエリは、得票数が100以上のユーザーなど、一部の行だけを残します。`Where`はカラム、演算子、値を受け取り、比較結果が真になる行を残します:

```go
db.Table("users").Where("votes", ">=", 100)
db.Table("users").Where("role", "<>", "admin")
db.Table("users").Where("name", "like", "T%")
```

<!-- The operators are `=`, `<>`, `!=`, `<`, `<=`, `>`, `>=`, `like`, and `not like`. A query with any other operator fails with an error when it runs, so an operator from a variable can't inject SQL. The `like` operator ignores case on MySQL and SQLite, but not on PostgreSQL, where `T%` doesn't match `taylor`. -->
使用できる演算子は`=`、`<>`、`!=`、`<`、`<=`、`>`、`>=`、`like`、`not like`です。それ以外の演算子を含むクエリは実行時にエラーで失敗するため、変数から取得した演算子でSQLを注入することはできません。`like`演算子はMySQLとSQLiteでは大文字と小文字を区別しませんが、PostgreSQLでは区別するため、`T%`は`taylor`に一致しません。

<!-- For a pattern that ignores case, or respects it, on every database, use `WhereLike`. Its last argument says whether case matters. A search box usually ignores case, while a coupon code may not, so `SUMMER25` and `summer25` are different codes: -->
すべてのデータベースで、大文字と小文字を区別しない、または区別するパターンを使うには、`WhereLike`を使用します。最後の引数で、大文字と小文字を区別するかどうかを指定します。検索ボックスでは通常、大文字と小文字を区別しませんが、クーポンコードでは区別する場合があり、その場合は`SUMMER25`と`summer25`は異なるコードになります:

```go
db.Table("users").WhereLike("name", "%taylor%", false)
db.Table("coupons").WhereLike("code", "SUMMER%", true)
```

<!-- `WhereNotLike` takes the same arguments and keeps the rows that don't match. -->
`WhereNotLike`は同じ引数を受け取り、一致しない行を残します。

<!-- Comparing with `nil` checks for `NULL`. `Where("deleted_at", "=", nil)` writes `is null`, and `Where("deleted_at", "<>", nil)` writes `is not null`. -->
`nil`との比較は`NULL`をチェックします。`Where("deleted_at", "=", nil)`は`is null`を出力し、`Where("deleted_at", "<>", nil)`は`is not null`を出力します。

<!-- `Where` always binds its value as a parameter, so a string value is never read as a column name. To compare two columns of the same row, such as posts edited after they were created, use `WhereColumn`: -->
`Where`は常に値をパラメータとしてバインドするため、文字列値がカラム名として解釈されることはありません。作成後に編集された投稿など、同じ行の2つのカラムを比較するには、`WhereColumn`を使用します。

```go
db.Table("posts").WhereColumn("updated_at", ">", "created_at")
```

<a name="combining-conditions"></a>
<!-- ### Combining conditions -->
### Combining conditions

<!-- Each `Where` adds a condition joined with `and`, and `OrWhere` joins one with `or`. They group the way SQL does, where `and` comes before `or`, so `Where(a).OrWhere(b).Where(c)` means `a or (b and c)`. To group conditions yourself, pass a function to `WhereGroup`. It adds the conditions that the function adds, in parentheses: -->
各`Where`は`and`で結合される条件を追加し、`OrWhere`は`or`で条件を結合します。条件はSQLと同じようにグループ化され、`and`が`or`より優先されるため、`Where(a).OrWhere(b).Where(c)`は`a or (b and c)`を意味します。条件を自分でグループ化するには、`WhereGroup`に関数を渡します。その関数が追加する条件が、括弧で囲まれて追加されます。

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
`OrWhereGroup`は、そのグループを`or`で結合します。クエリに`OrWhere`以外の条件がある場合は、`OrWhere`をグループ内に入れてください。そうすれば、共有関数が後から追加するフィルタも引き続きすべての行に適用されます。

<a name="lists-nulls-and-ranges"></a>
<!-- ### Lists, nulls, and ranges -->
### Lists, nulls, and ranges

<!-- To keep the rows whose value is in a list, such as a few chosen user IDs, pass a slice to `WhereIn`. It binds one value per item, and an empty slice matches no rows. `WhereNotIn` keeps the rows whose value isn't in the slice, and an empty slice matches every row: -->
選択したいくつかのユーザーIDなど、値がリストに含まれる行を残すには、`WhereIn`にスライスを渡します。要素ごとに1つの値がバインドされ、空のスライスはどの行にも一致しません。`WhereNotIn`は値がスライスに含まれない行を残し、空のスライスはすべての行に一致します。

```go
db.Table("users").WhereIn("id", []int64{3, 7, 42})
db.Table("posts").WhereNotIn("status", []string{"draft", "archived"})
```

<!-- `WhereNull` and `WhereNotNull` check for `NULL`: -->
`WhereNull`と`WhereNotNull`は`NULL`をチェックします。

```go
db.Table("users").WhereNotNull("email_verified_at")
```

<!-- `WhereBetween` keeps the rows whose value is in a range, including both ends: -->
`WhereBetween`は、両端を含む範囲内に値がある行を残します。

```go
db.Table("users").WhereBetween("votes", 1, 100)
```

<!-- In SQL, `Where("team_id", "<>", 2)` leaves out the rows whose `team_id` is `NULL`. When you want those rows too, such as every user who isn't on team 2, use `WhereDistinctFrom`, which treats `NULL` as a value of its own. `WhereNotDistinctFrom` is its opposite, an equality where `NULL` matches `NULL`: -->
SQLでは、`Where("team_id", "<>", 2)`は`team_id`が`NULL`である行を除外します。チーム2に所属していないすべてのユーザーなど、それらの行も含めたい場合は、`NULL`を独立した値として扱う`WhereDistinctFrom`を使用します。`WhereNotDistinctFrom`はその逆で、`NULL`が`NULL`と一致する等価比較です。

```go
var teamID *int64 // nil for users without a team

db.Table("users").WhereDistinctFrom("team_id", 2)
db.Table("users").WhereNotDistinctFrom("team_id", teamID)
```

<a name="subqueries-and-exists"></a>
<!-- ### Subqueries and exists -->
### Subqueries and exists

<!-- Sometimes the list or value you compare with comes from another table, such as the users someone follows. You may pass a query as the list in `WhereIn` and `WhereNotIn`, or as the value in `Where`. Build the subquery with `db.Table`, and leave off the method that runs it: -->
比較対象のリストや値が、あるユーザーがフォローしているユーザーなど、別のテーブルから取得される場合があります。`WhereIn` と `WhereNotIn` にはリストとして、`Where` には値としてクエリを渡せます。`db.Table` でサブクエリを組み立て、実行するメソッドは付けずにおきます:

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
注文したことがあるユーザーを抽出するには、注文に対するクエリを `WhereExists` に渡します。サブクエリでは、`WhereColumn` を使い、テーブル名を指定して外側のクエリのカラムを参照します。`WhereNotExists` は注文したことがないユーザーを抽出します:

```go
orders := db.Table("orders").WhereColumn("orders.user_id", "=", "users.id")

var customers []User
err := db.Table("users").WhereExists(orders).Get(ctx, &customers)
```

<!-- To compare a subquery's value with a value, such as the name of each user's plan, use `WhereSub`. The subquery reads one column of one row: -->
各ユーザーのプラン名など、サブクエリの値をある値と比較するには、`WhereSub` を使います。サブクエリは 1 行の 1 カラムを読み取ります:

```go
plan := db.Table("plans").Select("name").WhereColumn("plans.id", "=", "users.plan_id")

db.Table("users").WhereSub(plan, "=", "Pro")
```

<!-- `SelectSub` reads a subquery's value as a column, under an alias, such as how many posts each user wrote: -->
`SelectSub` は、各ユーザーが書いた投稿の数など、サブクエリの値をエイリアス付きのカラムとして読み取ります:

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
JSON カラムには、ユーザーの設定などのドキュメントが格納されます。ドキュメント内の値を読み取るには、カラムと各キーの間に `->` を記述し、配列の要素には `[n]` を記述します。たとえば、`options->languages[0]` は最初の言語を読み取ります。パスを指定したカラムは、`Where`、`WhereIn`、`WhereNull`、`Select`、`OrderBy`、`GroupBy`、および集約で使用できます:

```go
db.Table("users").Where("options->language", "=", "en")
db.Table("users").Where("options->languages[0]", "=", "en")
db.Table("users").Where("options->notifications->mentions", "=", true)
```

<!-- Compare a path with a Go value of the type the document holds, such as a number for a JSON number and a string for a JSON string. On SQLite, `Where("options->size", "=", "3")` doesn't match `{"size": 3}`. -->
パスは、JSON の数値には数値、JSON の文字列には文字列というように、ドキュメントに格納されている型の Go の値と比較します。SQLite では、`Where("options->size", "=", "3")` は `{"size": 3}` に一致しません。

<!-- JSON arrays and keys have conditions of their own. `WhereJSONContains` keeps the rows whose array holds a value, or holds every value of a slice. `WhereJSONDoesntContain` keeps the other rows, including rows without the path. `WhereJSONContainsKey` keeps the rows whose document has a key, even a key that holds `null`, and `WhereJSONDoesntContainKey` keeps the other rows. `WhereJSONLength` compares an array's length: -->
JSON の配列とキーには専用の条件があります。`WhereJSONContains` は、配列に指定した値、またはスライスのすべての値が含まれる行を抽出します。`WhereJSONDoesntContain` は、そのパスが存在しない行も含め、それ以外の行を抽出します。`WhereJSONContainsKey` は、ドキュメントにキーが存在する行を、そのキーの値が `null` であっても抽出し、`WhereJSONDoesntContainKey` はそれ以外の行を抽出します。`WhereJSONLength` は配列の長さを比較します:

```go
db.Table("users").WhereJSONContains("options->languages", "en")
db.Table("users").WhereJSONContains("options->languages", []string{"en", "de"})
db.Table("users").WhereJSONDoesntContain("roles", "admin")
db.Table("users").WhereJSONContainsKey("options->theme")
db.Table("users").WhereJSONLength("options->languages", ">", 1)
```

<!-- A selected path scans into a `string` when it holds text. To scan the path into a struct field, give it an alias that matches the field: -->
選択したパスにテキストが格納されている場合、その値は `string` にスキャンされます。パスの値を構造体のフィールドにスキャンするには、そのフィールドに一致するエイリアスを付けます:

```go
var users []struct {
	Name     string
	Language string
}
err := db.Table("users").Select("name", "options->language as language").Get(ctx, &users)
```

<!-- To [update](#updates) one key of a document and keep the others, name the path in the update's values. -->
ドキュメントの1つのキーを[update](#updates)し、他のキーを保持するには、更新値でパスを指定します。

<a name="dates"></a>
<!-- ### Dates -->
### Dates

<!-- Reports often filter by part of a timestamp, such as the orders placed on one day or in one month. `WhereDate`, `WhereTime`, `WhereYear`, `WhereMonth`, and `WhereDay` compare that part of a date and time column: -->
レポートでは、特定の日や月に行われた注文など、タイムスタンプの一部で絞り込むことがよくあります。`WhereDate`、`WhereTime`、`WhereYear`、`WhereMonth`、`WhereDay`は、日時カラムの該当部分を比較します。

```go
db.Table("orders").WhereDate("created_at", "=", "2026-10-31")
db.Table("orders").WhereDate("created_at", "=", date.Now(ctx))
db.Table("orders").WhereTime("created_at", ">=", "17:00:00")
db.Table("orders").WhereYear("created_at", "=", 2026)
db.Table("orders").WhereMonth("created_at", "=", 10)
db.Table("orders").WhereDay("created_at", "<=", 15)
```

<!-- `WhereDate` and `WhereTime` take text or a `time.Time`. A `time.Time` compares by its date or time of day in its own location. Laravel stores times in UTC, so a `time.Time` in another location may fall on a different date than the stored value. When you mean the stored date, convert the `time.Time` with `.UTC()` first. -->
`WhereDate`と`WhereTime`は、テキストまたは`time.Time`を受け取ります。`time.Time`は、それ自身のロケーションでの日付または時刻で比較します。Laravelは時刻をUTCで保存するため、別のロケーションの`time.Time`は、保存された値とは異なる日付になる場合があります。保存された日付を意図する場合は、まず`time.Time`を`.UTC()`で変換してください。

<!-- These clauses wrap the column in a function, so the database can't use an index on it. On a large table, compare the column with a range instead, such as `WhereBetween("created_at", start, end)`. -->
これらの句はカラムを関数でラップするため、データベースはそのカラムのインデックスを使用できません。大きなテーブルでは、代わりに`WhereBetween("created_at", start, end)`などを使ってカラムを範囲と比較してください。

<!-- Many date conditions compare with the current time, such as the invoices that are overdue or the orders placed today. `WherePast` and `WhereFuture` compare a column with now. `WhereToday`, `WhereBeforeToday`, and `WhereAfterToday` compare its date with today's date: -->
日付条件の多くは、支払期限を過ぎた請求書や今日行われた注文など、現在の時刻と比較します。`WherePast`と`WhereFuture`はカラムを現在の時刻と比較します。`WhereToday`、`WhereBeforeToday`、`WhereAfterToday`は、その日付を今日の日付と比較します。

```go
db.Table("invoices").WherePast("due_at").WhereNull("paid_at")
db.Table("orders").WhereToday("created_at")
db.Table("events").WhereAfterToday("starts_at")
```

<!-- To include the present, use `WhereNowOrPast`, `WhereNowOrFuture`, `WhereTodayOrBefore`, or `WhereTodayOrAfter`. A `NULL` date matches none of these conditions. -->
現在を含めるには、`WhereNowOrPast`、`WhereNowOrFuture`、`WhereTodayOrBefore`、または`WhereTodayOrAfter`を使用します。`NULL`の日付は、これらのどの条件にも一致しません。

<!-- The query reads the time when it runs, from the context you run it with, so a query you keep and run tomorrow compares with tomorrow. Today is the date in UTC, the timezone Laravel stores times in. For a user's day in their own timezone, compare with the start and end of that day instead: -->
クエリは実行時に、実行に使用するコンテキストから時刻を読み取るため、保持しておいて明日実行するクエリは、明日と比較します。今日は、Laravelが時刻を保存するタイムゾーンであるUTCでの日付です。ユーザー自身のタイムゾーンでの1日を対象にするには、代わりにその日の開始と終了と比較してください。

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
`like`条件は、大きなテキストカラムでは遅くなり、検索結果に順位を付けることもできません。記事や投稿を対象とした検索ボックスには、代わりに全文検索を使用してください。全文検索は、検索語を完全一致する部分文字列としてではなく、単語として含むカラムを持つ行に一致します。`db.FullText`で検索を記述し、それを`WhereFullText`に渡して一致する行を残し、`OrderByRelevance`に渡して最もよく一致する行を先頭に配置します。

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
全文検索は PostgreSQL、MySQL、MariaDB で動作します。検索対象の列と完全に一致する列に全文インデックスが必要です。マイグレーションで [`table.FullText`](schema.md#creating-indexes) を使用して作成します。たとえば、`table.FullText("title", "body")` のようにします。

<!-- By default, the database reads the terms as plain words. When you need phrases, required words, or words to leave out, set the `Mode` field of the `db.FullText`: -->
デフォルトでは、データベースは検索語を通常の単語として解釈します。フレーズ、必須の単語、または除外する単語が必要な場合は、`db.FullText` の `Mode` フィールドを設定します。

<!--
| Mode | Database | Terms |
| --- | --- | --- |
| `db.NaturalLanguage` | Every database | Words to find. The default. PostgreSQL keeps the rows that have every word, while MySQL and MariaDB keep those with any of them and rank the rows with more first |
| `db.WebSearch` | PostgreSQL | Search engine syntax: quotes for a phrase, `or`, and `-` to leave out a word |
| `db.Phrase` | PostgreSQL | The words next to each other, in order |
| `db.Boolean` | MySQL and MariaDB | `+` before a required word, `-` before one to leave out, and `*` after a prefix |
| `db.Expanded` | MySQL and MariaDB | The terms, plus words from the best matches |
-->
| モード | データベース | 検索語 |
| --- | --- | --- |
| `db.NaturalLanguage` | すべてのデータベース | 検索する単語。デフォルト。PostgreSQL はすべての単語を含む行を保持しますが、MySQL と MariaDB はいずれかの単語を含む行を保持し、含まれる単語が多い行を上位に配置します |
| `db.WebSearch` | PostgreSQL | 検索エンジン構文: フレーズには引用符、`or`、単語を除外するには `-` |
| `db.Phrase` | PostgreSQL | 指定された順序で隣接する単語 |
| `db.Boolean` | MySQL と MariaDB | 必須の単語の前に `+`、除外する単語の前に `-`、接頭辞の後に `*` |
| `db.Expanded` | MySQL と MariaDB | 検索語に、最もよく一致する結果に含まれる単語を加えたもの |

<!-- A search that uses a mode your database doesn't support fails when it runs. PostgreSQL finds other forms of a word, so "running" finds "run". The `Language` field sets PostgreSQL's text search configuration, which is `english` unless you set another. MySQL and MariaDB don't find other forms of a word, so search for `run*` in `db.Boolean` mode to match the beginning of a word. -->
データベースがサポートしていないモードを使った検索は、実行時に失敗します。PostgreSQL は単語の別の形も検索するため、"running" で "run" が見つかります。`Language` フィールドは PostgreSQL のテキスト検索設定を指定し、別の設定を指定しない限り `english` が使われます。MySQL と MariaDB は単語の別の形を検索しないため、単語の先頭に一致させるには `db.Boolean` モードで `run*` を検索します。

<!--
> [!WARNING]
> `db.Boolean` mode fails with a syntax error on ordinary input such as `taylor@example.com` or `C++`. Use it only for terms your application writes. For text from a search box, use the default mode, or `db.WebSearch` on PostgreSQL.
-->
> [!WARNING]
> `db.Boolean` モードは、`taylor@example.com` や `C++` のような通常の入力で構文エラーになり、失敗します。アプリケーションが生成する検索語にのみ使用してください。検索ボックスからのテキストには、デフォルトのモード、または PostgreSQL の場合は `db.WebSearch` を使用してください。

<!-- MySQL and MariaDB can't search rows that aren't committed yet, and a test's rows never commit, so a test that inserts the rows it searches finds nothing. Insert them in a seeder that the test runs with [`laraveltest.SeedOnce`](testing.md#seeding-the-database), whose rows are committed. -->
MySQL と MariaDB はまだコミットされていない行を検索できず、テストの行はコミットされないため、検索対象の行を挿入するテストでは何も見つかりません。テストが [`laraveltest.SeedOnce`](testing.md#seeding-the-database) で実行するシーダーで行を挿入してください。その行はコミットされます。

<a name="vector-similarity"></a>
<!-- ### Vector similarity -->
### Vector similarity

<!-- A full-text search finds the words you typed, so a search for "car" misses a document about automobiles. Vector search finds rows by meaning instead. You store an embedding for each row, the list of numbers an AI model returns for a piece of text, and then look for the rows whose embeddings are closest to the embedding of the search. Vector search runs on PostgreSQL with the [pgvector](https://github.com/pgvector/pgvector) extension, and on MariaDB 11.7 or later. Create the column with [`table.Vector`](schema.md#vector-columns). -->
全文検索は入力した単語を探すため、"car" を検索しても自動車についてのドキュメントは見つかりません。一方、ベクトル検索は意味に基づいて行を探します。各行に埋め込み（AI モデルがテキストに対して返す数値のリスト）を保存し、検索の埋め込みに最も近い埋め込みを持つ行を探します。ベクトル検索は、[pgvector](https://github.com/pgvector/pgvector) 拡張機能を備えた PostgreSQL と、MariaDB 11.7 以降で動作します。[`table.Vector`](schema.md#vector-columns) でカラムを作成してください。

<!-- Store an embedding as a `db.Vector`, which is a `[]float32`: -->
埋め込みは、`[]float32` である `db.Vector` として保存します:

```go
// The embedding your AI provider returns for the document's text...
embedding := []float32{0.12, -0.53, 0.88}

err := db.Table("documents").Insert(ctx, db.Values{
	"title":     "Napa Valley wineries",
	"embedding": db.Vector(embedding),
})
```

<!-- `WhereVectorSimilarTo(column, embedding, minSimilarity)` keeps the rows whose similarity to the embedding is at least `minSimilarity`, and puts the most similar first. Similarity runs from 0 to 1, where 1 means the same meaning, and 0.4 is a reasonable start for embeddings of text. A stored embedding reads back into a `db.Vector` field: -->
`WhereVectorSimilarTo(column, embedding, minSimilarity)` は、埋め込みとの類似度が `minSimilarity` 以上の行を残し、最も類似した行を先頭に並べます。類似度の範囲は 0 から 1 で、1 は同じ意味であることを示し、テキストの埋め込みでは 0.4 が妥当な開始値です。保存した埋め込みは `db.Vector` フィールドに読み込まれます:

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
類似度にかかわらず最も近い行を見つけるには、`OrderByVectorDistance` を件数制限とともに使用します。たとえば、このハンドラーは、読者が閲覧しているドキュメントに最も近い 5 件のドキュメントを一覧表示します:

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
検索に使用する埋め込みの次元数は、カラムの次元数と同じでなければなりません。MySQL または SQLite でのベクトル検索は、クエリの実行時に失敗します。

<a name="ordering-grouping-limit-and-offset"></a>
<!-- ## Ordering, grouping, limit, and offset -->
## Ordering, grouping, limit, and offset

<!-- `OrderBy` sorts by a column, smallest first, and `OrderByDesc` sorts largest first. You may chain several calls, and each call sorts the rows that the calls before it leave tied. For example, this query lists the newest users first, and sorts users who signed up at the same moment by name: -->
`OrderBy` は列を基準に小さい順に並べ替え、`OrderByDesc` は大きい順に並べ替えます。複数の呼び出しをチェーンでき、各呼び出しは、それまでの呼び出しで同順位になった行を並べ替えます。たとえば、このクエリは新しいユーザーから順に表示し、同じ時刻に登録したユーザーを名前順に並べ替えます。

```go
db.Table("users").OrderByDesc("created_at").OrderBy("name")
```

<!-- `Latest` and `Oldest` sort by a date column, newest or oldest first, which covers most feeds and activity logs: -->
`Latest` と `Oldest` は日付列を基準に新しい順または古い順に並べ替えます。これで、ほとんどのフィードやアクティビティログに対応できます。

```go
db.Table("logins").Latest("created_at").Limit(10)
```

<!-- Sort by columns that can't be `NULL`, such as `created_at`, because databases don't agree on where `NULL` goes. To sort posts by a nullable `published_at`, add `WhereNotNull("published_at")` to leave out the drafts. -->
データベースによって `NULL` の配置位置が異なるため、`created_at` など、`NULL` にならない列で並べ替えてください。NULL を許容する `published_at` で投稿を並べ替えるには、`WhereNotNull("published_at")` を追加して下書きを除外します。

<!-- To sort rows by a list of values in an order you choose, such as ticket statuses in the order your support team works through them, use `InOrderOf`. Rows whose value isn't in the list come last: -->
サポートチームが処理する順にチケットのステータスを並べる場合など、値のリストを使って任意の順序で行を並べ替えるには、`InOrderOf` を使用します。値がリストに含まれていない行は最後に配置されます。

```go
db.Table("tickets").InOrderOf("status", "escalated", "open", "pending").OrderBy("id")
```

<!-- Sometimes the value to sort by lives in another table, such as the time each user last logged in. `OrderBySub` sorts by a subquery that reads one value for each row, in the direction you give it. For example, this query lists the users who logged in most recently first: -->
各ユーザーの最終ログイン時刻など、並べ替えの基準となる値が別のテーブルにある場合もあります。`OrderBySub` は、各行につき1つの値を読み取るサブクエリを基準に、指定した方向で並べ替えます。たとえば、このクエリは直近にログインしたユーザーから順に表示します。

```go
lastLogin := db.Table("logins").SelectRaw("max(created_at)").WhereColumn("logins.user_id", "=", "users.id")

err := db.Table("users").OrderBySub(lastLogin, db.Desc).Get(ctx, &users)
```

<!-- `InRandomOrder` sorts rows in a random order, such as to show a random quote. When you reuse a query that already has an order, such as a shared feed query, `Reorder` removes every order, so the `OrderBy` calls after it start a new one: -->
`InRandomOrder` は、ランダムな引用文を表示する場合などに、行をランダムな順序に並べ替えます。共有のフィードクエリなど、すでに並び順が設定されているクエリを再利用する際に、`Reorder` はすべての並び順を削除するため、その後の `OrderBy` の呼び出しで新しい並び順を設定できます。

```go
var quote string
err := db.Table("quotes").InRandomOrder().Value(ctx, "body", &quote)

newest := db.Table("posts").Latest("created_at")
byTitle := newest.Reorder().OrderBy("title")
```

<!-- To sort in a direction from the request, such as `?direction=desc`, parse it with `db.ParseDirection`. It accepts `asc` and `desc` in any case, and anything else, including an empty string, is an error that responds with a `400`. A link to the page usually leaves the direction out, so give it a default with `cmp.Or`: -->
`?direction=desc` など、リクエストで指定された方向に並べ替えるには、`db.ParseDirection` で解析します。大文字と小文字を区別せずに `asc` と `desc` を受け付け、それ以外は空文字列も含めてエラーとなり、`400` を返します。ページへのリンクでは通常、方向が省略されるため、`cmp.Or` でデフォルト値を指定してください。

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
`GroupBy` は行をグループ化し、`Having` は条件を満たすグループを残します。`Having` に渡す列には、グループ化された列、または `count(*)` や列の `count`、`sum`、`avg`、`min`、`max` などの集約を指定できます。PostgreSQL では `having` 内でエイリアスを参照できないため、エイリアスではなく集約をもう一度記述してください。たとえば、このクエリは投稿数が10件を超える著者を検索します。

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
`OrHaving` は条件を `or` で結合し、`HavingRaw` は各値を `?` で表した任意の式を受け取ります。

<!-- `Limit` caps how many rows a query returns, and `Offset` skips rows. `ForPage(page, perPage)` sets both, counting pages from 1. For example, the third page of fifteen users skips the first thirty: -->
`Limit` はクエリが返す行数の上限を設定し、`Offset` は行をスキップします。`ForPage(page, perPage)` はその両方を設定し、ページは 1 から数えます。たとえば、1ページあたり15人のユーザーを表示する場合、3ページ目では最初の30人をスキップします:

```go
db.Table("users").OrderBy("id").ForPage(3, 15) // limit 15 offset 30
```

<!-- To show a list a page at a time, with links to the other pages, [paginate](pagination.md) the query instead. `Paginate` reads the page that the request asks for and counts the pages for you. -->
他のページへのリンク付きでリストを1ページずつ表示するには、代わりにクエリに対して [paginate](pagination.md) を使用します。`Paginate` はリクエストで指定されたページを読み取り、ページ数を数えます。

<a name="limiting-each-group"></a>
<!-- ### Limiting each group -->
### Limiting each group

<!-- A page that lists posts often shows each post's newest comments. `Limit` counts all the rows together, so `Limit(3)` would give you three comments in all. `LimitPer` applies the limit, and any offset, to each group of rows with the same value in a column instead. This query reads the three newest comments of each post in one query: -->
投稿を一覧表示するページでは、各投稿の最新コメントも表示することがよくあります。`Limit` はすべての行をまとめて数えるため、`Limit(3)` では合計3件のコメントが取得されます。`LimitPer` は代わりに、あるカラムの値が同じ行のグループごとに、件数制限とオフセットを適用します。このクエリは、各投稿の最新コメント3件を1回のクエリで読み取ります:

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
各グループの行はクエリの並び順に従います。行はグループをまたいで順位順に返されます。まず各投稿の最新コメント、次に各投稿の2番目に新しいコメント、という順です。ページ上でグループごとにまとめて表示する場合は、Goで `post_id` を基準に並べ替えてください。モデルのリレーションシップを通じてコメントを読み込む場合は、件数制限を設定した [constrained eager load](model-relationships.md#constraining-eager-loads) がこれを行います。

<a name="conditional-clauses"></a>
<!-- ## Conditional clauses -->
## Conditional clauses

<!-- Sometimes a clause should apply only in some cases, such as a filter for a field the request may leave out. `When` applies a function's clauses only when its condition is true. This handler searches posts by any of the filters in the query string: -->
リクエストで省略される可能性のあるフィールドのフィルターなど、特定の場合にのみ句を適用したいことがあります。`When` は条件が真の場合にのみ、関数内の句を適用します。このハンドラーは、クエリ文字列に指定されたフィルターを使って投稿を検索します:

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
`When` は条件が偽の場合、クエリを変更せずに返すため、フィルターなしで検索するとすべての投稿が一覧表示されます。

<!-- When several queries share the same clauses, such as the conditions that make a post published, you may move the clauses into a function that takes a `*db.Query` and returns a `*db.Query`: -->
投稿を公開済みとする条件など、複数のクエリで同じ句を共有する場合は、`*db.Query` を受け取り `*db.Query` を返す関数にそれらの句を移すことができます:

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
各注文とその顧客のメールアドレスのように、必要な行が複数のテーブルにまたがる場合は、テーブルを結合します。`Join` は内部結合を追加し、`LeftJoin` は左結合を追加します。各メソッドは、エイリアスを指定できるテーブルと、演算子で比較する2つのカラムを受け取ります:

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
左結合のカラムは、一致する行がない場合に `NULL` になるため、ポインタフィールドにスキャンしてください。結合クエリでは、`id` のようなカラムが複数のテーブルに存在するため、`o.id` のように各カラム名にテーブル名を付けてください。`Find` はカラム名を自身で指定し、最初のテーブルの `id` を比較します。

<!-- `RightJoin` also keeps the joined table's rows that no row of the query matches, and `CrossJoin(table)` pairs every row with every row of the other table. -->
`RightJoin` は、クエリのどの行にも一致しない結合先テーブルの行も保持し、`CrossJoin(table)` は各行をもう一方のテーブルのすべての行と組み合わせます。

<!-- When a join needs more than one condition, such as only the approved refunds, use `JoinOn`, `LeftJoinOn`, or `RightJoinOn`. The function you pass adds the join's conditions, with `WhereColumn` for columns and the other `Where` methods for values: -->
承認済みの返金だけを対象にする場合など、結合に複数の条件が必要な場合は、`JoinOn`、`LeftJoinOn`、または `RightJoinOn` を使用します。渡す関数は、カラムには `WhereColumn` を、値にはその他の `Where` メソッドを使用して、結合条件を追加します:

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
各著者の最新の投稿のように、結合する行自体がクエリの結果である場合もあります。`JoinSub` と `LeftJoinSub` はエイリアスを付けてクエリを結合し、クエリの残りの部分ではそのエイリアスを使ってカラムを指定します:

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
合計支出が 1,000 を超える顧客を見つける場合など、クエリの結果をさらに絞り込んだり集計したりするには、`db.TableSub` を使用して、その結果に対する新しいクエリを開始します。これは `JoinSub` と同様に、内部クエリとエイリアスを受け取ります。`db.TableSub` から作成したクエリは行を読み取れますが、挿入、更新、削除はできません:

```go
totals := db.Table("orders").Select("user_id").SelectRaw("sum(total) as spent").GroupBy("user_id")

var bigSpenders []int64
err := db.TableSub(totals, "totals").Where("spent", ">", 1000).Pluck(ctx, "user_id", &bigSpenders)
```

<a name="unions"></a>
<!-- ## Unions -->
## Unions

<!-- Sometimes you need the rows of two queries in one list, such as every user who is missing either a first name or a last name. `Union` adds another query's rows and returns each distinct row once, while `UnionAll` keeps duplicate rows. The queries must read the same number of columns. The first query's order, limit, and offset apply to the combined rows: -->
名または姓のいずれかが欠けているすべてのユーザーのように、2つのクエリの行を1つのリストにまとめる必要がある場合があります。`Union` は別のクエリの行を追加し、重複を除いた各行を1回だけ返します。一方、`UnionAll` は重複する行を保持します。各クエリは同じ数のカラムを読み取る必要があります。最初のクエリの並び順、件数制限、オフセットは、結合後の行に適用されます:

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
`Count`、`Exists`、および [paginators](pagination.md) は、結合後の行をカウントします。

<a name="raw-expressions"></a>
<!-- ## Raw expressions -->
## Raw expressions

<!-- Sometimes you need SQL that the query builder doesn't model, such as a window function. The raw methods write your SQL into the query as it is. Write a `?` for each value, as you would in a [raw query](database.md#binding-values): -->
ウィンドウ関数など、クエリビルダーでは表現できない SQL が必要になることがあります。raw メソッドは、指定した SQL をそのままクエリに書き込みます。[raw query](database.md#binding-values) の場合と同様に、各値に対して `?` を記述してください:

<!--
| Method | Adds |
| --- | --- |
| `SelectRaw(sql, args...)` | A column |
| `WhereRaw(sql, args...)`, `OrWhereRaw(sql, args...)` | A condition, in parentheses |
| `HavingRaw(sql, args...)` | A condition on the groups |
| `OrderByRaw(sql, args...)` | An ordering |
-->
| メソッド | 追加する内容 |
| --- | --- |
| `SelectRaw(sql, args...)` | 列 |
| `WhereRaw(sql, args...)`, `OrWhereRaw(sql, args...)` | 括弧で囲まれた条件 |
| `HavingRaw(sql, args...)` | グループに対する条件 |
| `OrderByRaw(sql, args...)` | 並び順 |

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
反対票の2倍を超える賛成票を持つ投稿など、カラムを値ではなく式と比較するには、式を `db.Raw` で囲みます。`db.Raw` は、`Where`、挿入、更新で値として使用できます。

```go
db.Table("posts").Where("votes", ">", db.Raw("downvotes * ?", 2))
```

<!-- To match a raw condition against a list, pass the list with [`db.In`](database.md#binding-values), which binds one value per item: -->
生の条件をリストと照合するには、[`db.In`](database.md#binding-values) を使ってリストを渡します。これにより、各要素につき1つの値がバインドされます。

```go
db.Table("players").WhereRaw("season in (?)", db.In([]int{2025, 2026}))
```

<!--
> [!WARNING]
> Laravel writes a raw expression's SQL into the query without quoting it. Pass input as an argument for a `?`, and never build the SQL string from input.
-->
> [!WARNING]
> Laravel は、生の式の SQL を引用符で囲まずにクエリに書き込みます。入力は `?` の引数として渡し、入力から SQL 文字列を組み立てることは絶対に避けてください。

<a name="inserts"></a>
<!-- ## Inserts -->
## Inserts

<!-- To insert rows, describe each row as a `db.Values` map from column names to values. `Insert` inserts one or more rows, and every row must have the same columns: -->
行を挿入するには、各行をカラム名から値への `db.Values` マップとして記述します。`Insert` は1行以上を挿入し、すべての行が同じカラムを持つ必要があります。

```go
err := db.Table("users").Insert(ctx, db.Values{"name": "Taylor", "email": "taylor@laravel.com", "votes": 0})

err = db.Table("users").Insert(ctx,
	db.Values{"name": "Taylor", "email": "taylor@laravel.com"},
	db.Values{"name": "Abigail", "email": "abigail@laravel.com"},
)
```

<!-- To insert a slice of rows, pass it with `...`, as in `Insert(ctx, rows...)`. Databases limit how many values one statement may bind, so split an import of thousands of rows into several calls. -->
行のスライスを挿入するには、`Insert(ctx, rows...)` のように `...` を付けて渡します。データベースでは1つのステートメントでバインドできる値の数に制限があるため、数千行のインポートは複数回の呼び出しに分割してください。

<!-- The query builder doesn't set timestamp columns such as `created_at` for you, so include them in each `db.Values`. -->
クエリビルダーは `created_at` などのタイムスタンプカラムを自動で設定しないため、各 `db.Values` に含めてください。

<!-- After an insert, you'll often redirect to the new row's page, which needs the row's ID. `InsertGetID` inserts one row and returns its `id` column. On MySQL and MariaDB, `id` must be the table's auto-increment column. In your application, [validate](validation.md) the input before you insert it: -->
挿入後は、新しい行のページにリダイレクトすることがよくあり、その際には行の ID が必要になります。`InsertGetID` は1行を挿入し、その `id` カラムを返します。MySQL と MariaDB では、`id` はテーブルの自動インクリメントカラムである必要があります。アプリケーションでは、挿入する前に入力を [validate](validation.md) してください。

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
以前のインポートと重複するインポート内の購読者など、一部の行がすでに存在する可能性がある場合、`InsertOrIgnore` は一意インデックスに違反する行をスキップします。挿入した行数を返します。

```go
inserted, err := db.Table("subscribers").InsertOrIgnore(ctx,
	db.Values{"email_address": "taylor@laravel.com"},
	db.Values{"email_address": "abigail@laravel.com"},
)
```

<!-- To copy rows from one table into another, such as moving inactive users into an archive, `InsertUsing` inserts the rows another query reads, without loading them into Go. It fills the columns you name, in the order the query selects them, and returns how many rows it inserted: -->
非アクティブなユーザーをアーカイブに移す場合など、あるテーブルから別のテーブルに行をコピーするには、`InsertUsing` を使用します。別のクエリが読み取る行を、Go に読み込まずに挿入します。指定したカラムに、クエリが選択する順序で値を格納し、挿入した行数を返します:

```go
inactive := db.Table("users").Select("id", "email").Where("active", "=", false)

archived, err := db.Table("archived_users").InsertUsing(ctx, []string{"user_id", "email"}, inactive)
```

<a name="upserts"></a>
<!-- ### Upserts -->
### Upserts

<!-- When you sync data from another system, such as flight prices from a supplier, some rows are new and others already exist. `Upsert` inserts the new rows and updates the existing ones in one statement. After the rows, it takes the columns that identify a row, and then the columns to update from the incoming row: -->
サプライヤーからの航空運賃など、別のシステムからデータを同期する際には、新しい行と既存の行が混在します。`Upsert` は、1 つのステートメントで新しい行を挿入し、既存の行を更新します。行の後に、行を識別するカラム、次に入力行の値で更新するカラムを受け取ります:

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
行を識別するカラムには一意のインデックスが必要です。最後の引数に `nil` を渡すと、識別用のカラム以外のすべてのカラムを更新し、空のリストを渡すと、既存の行をそのまま維持します。

<!-- Sometimes the new value depends on the row that's already there, such as a page's view count that each upsert adds to. `UpsertSet` takes the values to set on an existing row instead of a list of columns. `db.Excluded` reads a column of the incoming row, and a `db.Raw` expression may combine it with the stored row's columns. Qualify the stored row's columns with the table's name, because PostgreSQL can't tell an unqualified column from the incoming one: -->
upsert のたびに加算されるページの閲覧数など、新しい値が既存の行に依存する場合があります。`UpsertSet` は、カラムのリストの代わりに、既存の行に設定する値を受け取ります。`db.Excluded` は入力行のカラムを読み取り、`db.Raw` 式ではその値を保存済みの行のカラムと組み合わせることができます。PostgreSQL は修飾されていないカラムを入力行のカラムと区別できないため、保存済みの行のカラムはテーブル名で修飾してください:

```go
_, err := db.Table("page_views").UpsertSet(ctx,
	[]db.Values{{"path": "/pricing", "views": 1}},
	[]string{"path"},
	db.Values{"views": db.Raw("page_views.views + ?", db.Excluded("views"))},
)
```

<!-- The first upsert for `/pricing` inserts a row with 1 view, and each one after it adds 1 to the stored count. -->
`/pricing` に対する最初の upsert は閲覧数が 1 の行を挿入し、それ以降は毎回、保存されている閲覧数に 1 を加算します。

<a name="updates"></a>
<!-- ## Updates -->
## Updates

<!-- `Update` sets columns on the matching rows, and returns how many rows matched, including rows that already held the new values. A value may be a `db.Raw` expression, so the new value may refer to the row's own columns: -->
`Update` は一致する行のカラムを設定し、すでに新しい値を保持していた行も含め、一致した行数を返します。値には `db.Raw` 式を使用できるため、新しい値からその行自身のカラムを参照できます:

```go
changed, err := db.Table("users").
	Where("id", "=", 1).
	Update(ctx, db.Values{"name": "Taylor", "votes": db.Raw("votes * ?", 2)})
```

<!-- A column with a [JSON path](#json-columns) sets one key of the document and keeps the rest. The value is written as JSON, so a number stays a number: -->
[JSON path](#json-columns) を含むカラムは、ドキュメントの 1 つのキーを設定し、残りを保持します。値は JSON として書き込まれるため、数値は数値のまま保持されます:

```go
_, err := db.Table("users").
	Where("id", "=", 1).
	Update(ctx, db.Values{"options->language": "es", "options->notifications->mentions": false})
```

<!-- `Increment` and `Decrement` add to or subtract from one column, in the database, so two requests that change the same row at once don't overwrite each other: -->
`Increment` と `Decrement` は、データベース内で 1 つのカラムに対して加算または減算を行うため、2 つのリクエストが同じ行を同時に変更しても、互いの変更を上書きしません:

```go
_, err := db.Table("posts").Where("id", "=", 1).Increment(ctx, "votes", 1)
```

<!-- The amount may be any integer or float. For money and other exact amounts, such as an account's balance, pass a `numeric.Decimal`, so the amount keeps every digit: -->
増減量には任意の整数または浮動小数点数を指定できます。口座残高など、金額やその他の正確な値には、すべての桁を保持できるように `numeric.Decimal` を渡してください:

```go
_, err := db.Table("accounts").Where("id", "=", 42).Decrement(ctx, "balance", numeric.MustParse("25.00"))
```

<!-- `UpdateOrInsert` takes two sets of values. It updates the rows that match the first set with the second, or inserts a row that holds both when no row matches. It checks first and writes second, so two requests at the same moment can both insert. When that matters, use [`Upsert`](#upserts) and a unique index: -->
`UpdateOrInsert` は2組の値を受け取ります。最初の組に一致する行を2番目の組の値で更新し、一致する行がない場合は両方の値を持つ行を挿入します。確認してから書き込むため、同時に2つのリクエストが来ると、両方が挿入する可能性があります。それが問題になる場合は、[`Upsert`](#upserts) と一意インデックスを使用してください:

```go
err := db.Table("users").UpdateOrInsert(ctx,
	db.Values{"email": "taylor@laravel.com"},
	db.Values{"name": "Taylor"},
)
```

<!-- An update or delete can't have joins, groups, an ordering, or a limit, and returns an error if it does. Filter with a subquery instead, such as `WhereIn("id", db.Table(...))`. -->
更新や削除には、結合、グループ化、並べ替え、件数制限を指定できません。指定するとエラーが返されます。代わりに、`WhereIn("id", db.Table(...))` などのサブクエリで絞り込んでください。

<a name="deletes"></a>
<!-- ## Deletes -->
## Deletes

<!-- `Delete` deletes the matching rows, and returns how many rows it deleted. To empty a whole table, such as a table of expired sessions, `Truncate` deletes every row and resets the table's auto-increment counter: -->
`Delete` は一致する行を削除し、削除した行数を返します。期限切れのセッションを格納したテーブルなど、テーブル全体を空にするには、`Truncate` を使用します。すべての行を削除し、テーブルの自動インクリメントカウンターをリセットします:

```go
deleted, err := db.Table("users").Where("votes", "<", 10).Delete(ctx)

err = db.Table("sessions").Truncate(ctx)
```

<!-- On PostgreSQL and MySQL, `Truncate` fails on a table that another table's foreign key refers to, so empty such a table with `Delete` instead. -->
PostgreSQL と MySQL では、別のテーブルの外部キーから参照されているテーブルに対して `Truncate` を実行すると失敗するため、そのようなテーブルを空にするには、代わりに `Delete` を使用してください。

<a name="returning-the-rows-a-write-changes"></a>
<!-- ## Returning the rows a write changes -->
## Returning the rows a write changes

<!-- After a write, you'll sometimes need the rows as the database stored them, with their defaults and generated keys, such as to return a new post as JSON. `InsertReturning`, `UpdateReturning`, and `DeleteReturning` run the write and scan the rows it changed in one statement. Pass a pointer to a struct for the first row, or to a slice for every row: -->
書き込み後に、新しい投稿を JSON として返す場合など、デフォルト値や生成されたキーを含む、データベースに保存された状態の行が必要になることがあります。`InsertReturning`、`UpdateReturning`、`DeleteReturning` は、1つのステートメントで書き込みを実行し、変更された行をスキャンします。最初の行を取得するには構造体へのポインタを、すべての行を取得するにはスライスへのポインタを渡してください:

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
これらのメソッドは、`Select` でカラムを指定しない限り、すべてのカラムをスキャンします。たとえば、次の更新は投票数が10未満の投稿をアーカイブし、アーカイブされた投稿の ID をスキャンします:

```go
var archived []int64
err := db.Table("posts").Select("id").Where("votes", "<", 10).UpdateReturning(ctx, &archived, db.Values{"archived": true})
```

<!-- PostgreSQL and SQLite support all three. MariaDB supports `InsertReturning` and `DeleteReturning`, and MySQL supports none of them, so on MySQL run the write, then read the rows. With a struct, `UpdateReturning` and `DeleteReturning` return a `*db.NotFoundError` when no row matched. -->
PostgreSQL と SQLite は3つすべてをサポートしています。MariaDB は `InsertReturning` と `DeleteReturning` をサポートしていますが、MySQL はいずれもサポートしていないため、MySQL では書き込みを実行してから行を読み取ってください。構造体を使用する場合、`UpdateReturning` と `DeleteReturning` は、一致する行がないと `*db.NotFoundError` を返します。

<a name="pessimistic-locking"></a>
<!-- ## Pessimistic locking -->
## Pessimistic locking

<!-- When two requests read and then change the same row, such as an account balance, one can overwrite the other. Locking prevents that. Inside a [transaction](database.md#transactions), `LockForUpdate` locks the rows a query reads until the transaction ends, so no other transaction can change or lock them. `SharedLock` stops other transactions from changing them, but lets them read: -->
2つのリクエストが口座残高などの同じ行を読み取ってから変更すると、一方が他方の変更を上書きすることがあります。ロックはこれを防ぎます。[transaction](database.md#transactions)内では、`LockForUpdate`がクエリで読み取る行をトランザクションの終了までロックするため、他のトランザクションはその行を変更したりロックしたりできません。`SharedLock`は、他のトランザクションによる変更を防ぎますが、読み取りは許可します:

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
SQLiteでは一度に1つのトランザクションだけが書き込めるため、どちらのメソッドも何もしません。ロックの待機時間が長すぎるトランザクションは、[`TransactionWithAttempts`](database.md#handling-deadlocks)で再試行してください。

<!-- Normally a query waits for rows that another transaction has locked. `SkipLocked` leaves those rows out instead, which lets several workers each claim a different row from one table, as a job queue does. `NoWait` fails the query right away rather than waiting. For that error, `db.FailureOf` returns `db.LockTimeout`. Both methods lock the rows for update when the query has no lock of its own, and both need MySQL 8.0 or MariaDB 10.6 or later. For example, this function lets each export worker claim the oldest export that no other worker has started: -->
通常、クエリは別のトランザクションがロックしている行を待機します。`SkipLocked`は代わりにその行を除外するため、ジョブキューのように、複数のワーカーが1つのテーブルからそれぞれ異なる行を確保できます。`NoWait`は待機せずにクエリを即座に失敗させます。このエラーに対して、`db.FailureOf`は`db.LockTimeout`を返します。どちらのメソッドも、クエリ自体にロックが指定されていない場合は更新用に行をロックし、MySQL 8.0以降またはMariaDB 10.6以降が必要です。たとえば、この関数を使うと、各エクスポートワーカーは他のワーカーがまだ開始していない最も古いエクスポートを確保できます:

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
クエリが期待した行を返さない場合は、Laravelが生成したSQLを確認すると役立ちます。`ToSQL`は、クエリを実行せずに、そのクエリがデータベースに送信するSQLとバインドされた値を返します:

```go
sql, args, err := db.Table("users").Where("votes", ">", 100).ToSQL(ctx)

// On PostgreSQL, sql is: select * from "users" where "votes" > $1
// and args is []any{100}.
```

<!-- To see the queries your application runs, set `LOG_LEVEL` to `debug`. To act on each query, such as to report the slow ones, register a [query listener](database.md#listening-for-queries). -->
アプリケーションが実行するクエリを確認するには、`LOG_LEVEL`を`debug`に設定してください。遅いクエリの報告など、各クエリに対して処理を行うには、[query listener](database.md#listening-for-queries)を登録してください。
