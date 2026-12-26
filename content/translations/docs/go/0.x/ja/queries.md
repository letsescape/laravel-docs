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
データベースとのやり取りの多くは、最近の投稿の一覧取得、注文件数の集計、非アクティブなレコードのアーカイブなど、行の読み書きです。クエリビルダを使うと、Goのメソッド呼び出しでクエリを構築し、行を独自の構造体へ読み込めます。

<!-- Laravel writes the SQL for your database, binds every value as a parameter, and runs the query on PostgreSQL, MySQL, MariaDB, or SQLite, using the same connections, read replicas, and transactions as [raw queries](database.md#running-queries). Because [models](models.md) build on the query builder, the reads, updates, and deletes on this page work in model queries as well. -->
Laravelはデータベース用のSQLを生成し、すべての値をパラメータとしてバインドして、[raw queries](database.md#running-queries)と同じ接続、読み取りレプリカ、トランザクションを使用してPostgreSQL、MySQL、MariaDB、またはSQLiteでクエリを実行します。[models](models.md)はクエリビルダを基盤としているため、このページで紹介する読み取り、更新、削除はモデルのクエリでも使用できます。

<!-- You may use `db.Table` to begin a query for a table. It returns a `*db.Query`, so you may chain clauses onto the query before you run it with a method like `Get`. For example, this handler lists the ten most popular published posts: -->
`db.Table`を使用して、テーブルに対するクエリを開始できます。これは`*db.Query`を返すため、`Get`などのメソッドで実行する前に、クエリに句をチェーンできます。たとえば、次のハンドラは公開済みの投稿のうち、人気の高い上位10件を一覧表示します。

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
`Get`は、[mapping rows to structs](database.md#mapping-rows-to-structs)で説明されているように、名前でカラムとフィールドを対応付けて、行のスライスを返します。

<!-- A query is an ordinary Go value. Each clause method returns a new query and leaves the original unchanged, so you may store a query, pass it to a function, and run it more than once. Nothing reaches the database until you call a method that takes a context (`Get`, `Count`, or `Update`). In a handler, pass the request `r`. In a job, a command, or a function of your own, pass the `context.Context` it receives. The query runs on the database the context carries, and joins any [transaction](#connections-and-transactions) the context is in: -->
クエリは通常のGoの値です。各句のメソッドは新しいクエリを返し、元のクエリを変更しないため、クエリを保存したり、関数に渡したり、複数回実行したりできます。コンテキストを受け取るメソッド（`Get`、`Count`、または`Update`）を呼び出すまで、データベースには何も送信されません。ハンドラでは、リクエスト`r`を渡します。ジョブ、コマンド、または独自の関数では、それが受け取る`context.Context`を渡します。クエリはコンテキストが保持するデータベースで実行され、コンテキストが参加している[transaction](#connections-and-transactions)があれば、そのトランザクションに参加します。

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
次の各メソッドはクエリを実行し、結果を角括弧で指定した型に読み込みます。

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
| メソッド | 戻り値 |
| --- | --- |
| `Get[T](ctx)` | すべての行を `[]T` として返す |
| `First[T](ctx)` | 最初の行を `T` として返します。行がない場合は `*db.NotFoundError` です |
| `Find[T](ctx, id)` | `id` 列が `id` と等しい行を `T` として返します。行がない場合は `*db.NotFoundError` です |
| `Sole[T](ctx)` | 一致する唯一の行を `T` として返します。行がない場合は `*db.NotFoundError`、複数ある場合は `*db.MultipleRowsError` です |
| `Value[V](ctx, column)` | 最初の行の1つの列。行がない場合は `*db.NotFoundError` |
| `Pluck[V](ctx, column)` | すべての行の1つのカラムを `[]V` として返す |
| `Exists(ctx)` | 条件に一致する行が存在するかどうか |

<!-- For example, you might read a user's email address, or the titles of the featured posts: -->
たとえば、ユーザーのメールアドレスや、おすすめ投稿のタイトルを読み取れます。

```go
email, err := db.Table("users").WhereEq("name", "Taylor").Value[string](ctx, "email")

titles, err := db.Table("posts").WhereEq("featured", true).Pluck[string](ctx, "title")
```

<!-- For a column that may be `NULL`, read a pointer like `Value[*string]`, which is `nil` for `NULL`. (When scanning into an existing pointer, `GetInto`, `FirstInto`, `FindInto`, and `SoleInto` accept a pointer destination.) -->
`NULL` になる可能性があるカラムでは、`Value[*string]` のようなポインタを読み取ります。`NULL` の場合は `nil` になります。（既存のポインタにスキャンする場合、`GetInto`、`FirstInto`、`FindInto`、`SoleInto` は格納先としてポインタを受け付けます。）

<!-- A `*db.NotFoundError` responds with a `404`, so a handler that shows one record passes the error to `web.Fail` and needs no check of its own. Pass `Find` an integer from `r.PathInt` rather than the string from `r.PathValue`, because PostgreSQL rejects non-numeric text like `hello` for an integer column, and the request fails with a `500` instead of a `404`: -->
`*db.NotFoundError` は `404` を返すため、1 件のレコードを表示するハンドラはエラーを `web.Fail` に渡すだけでよく、独自のチェックは必要ありません。`Find` には、`r.PathValue` から取得した文字列ではなく、`r.PathInt` から取得した整数を渡してください。PostgreSQL は整数カラムに対して `hello` のような数値ではないテキストを拒否するため、リクエストが `404` ではなく `500` で失敗するからです。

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
`Count` と `CountDistinct` は `int` を返します。`Sum`、`Avg`、`Min`、`Max` は、カラムの集計結果を角括弧内の型で返します。

```go
users, err := db.Table("users").Count(ctx)

votes, err := db.Table("posts").WhereEq("user_id", 42).Sum[int64](ctx, "votes")

rating, err := db.Table("reviews").Avg[*float64](ctx, "stars")

buyers, err := db.Table("orders").WhereMonth("created_at", "=", 11).CountDistinct(ctx, "user_id")
```

<!-- When no row matches, `Sum` returns `0`, but `Avg`, `Min`, and `Max` read `NULL`. If the query might match no rows, read a pointer from those methods (for example, `Max[*int64]`), which is `nil` for `NULL`. -->
一致する行がない場合、`Sum` は `0` を返しますが、`Avg`、`Min`、`Max` は `NULL` を読み取ります。クエリに一致する行がない可能性がある場合は、これらのメソッドでポインタを読み取ってください（例：`Max[*int64]`）。`NULL` の場合は `nil` になります。

<!-- Sum a `decimal` column, such as an order's total, into a [`numeric.Decimal`](database.md#dates-times-and-decimals), which keeps every digit that a `float64` would round: -->
注文の合計金額などの `decimal` カラムを合計し、[`numeric.Decimal`](database.md#dates-times-and-decimals) に格納します。これにより、`float64` では丸められてしまう桁もすべて保持されます。

```go
import "go.laravel.com/numeric"

revenue, err := db.Table("orders").WhereEq("status", "paid").Sum[numeric.Decimal](ctx, "total")
```

<a name="chunking-and-streaming"></a>
<!-- ### Chunking and streaming -->
### Chunking and streaming

<!-- When you need to work through thousands of rows, you don't want them all in memory at once. `ChunkByID` returns an iterator over pages of rows ordered by a unique, non-null key, such as an integer, UUID, ULID, or string. Each page starts after the last key of the previous one, so the loop may update or delete the rows it reads. Give the row type in brackets: -->
数千行を処理する場合、すべての行を一度にメモリに読み込むのは避けたいものです。`ChunkByID`は、整数、UUID、ULID、文字列などの一意でnullではないキーで並べられた行を、ページ単位で取得するイテレータを返します。各ページは前のページの最後のキーの次から始まるため、ループ内で読み取った行を更新または削除できます。行の型を角括弧内に指定します。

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
キーを大きい順にたどるには `ChunkByIDDesc` を使います。`LazyByID` と `LazyByIDDesc` は同じ引数を受け取り、ページ単位でクエリしながら1行ずつ返します。

```go
for user, err := range db.Table("users").LazyByIDDesc[User](ctx, 500, "id") {
	if err != nil {
		return err
	}

	fmt.Println(user.ID, user.Email)
}
```

<!-- `Chunk(ctx, size)` pages with a limit and an offset instead, so the query needs an `OrderBy`. Use it only when the loop doesn't change which rows match. `Cursor` streams every row of one query and holds its connection until the loop ends. Inside a transaction, a query inside a cursor's loop fails with `db.ErrCursorOpen`, so read the rows with `Get` first when the loop needs to write. -->
`Chunk(ctx, size)` はlimitとoffsetでページ分割するため、クエリには `OrderBy` が必要です。ループが一致する行を変えない場合にのみ使ってください。`Cursor` は1つのクエリの全行をストリームし、ループ終了まで接続を保持します。トランザクション内では、カーソルのループ内のクエリが `db.ErrCursorOpen` で失敗します。書き込みが必要なループでは、先に `Get` で行を読み取ってください。

<a name="select-statements"></a>
<!-- ## Select statements -->
## Select statements

<!-- You may not always want to select every column from a database table. Use `Select` to name the columns you need, including optional `as` aliases, and `Distinct` to return only unique rows. Each call to `Select` adds to the columns the query already reads: -->
常にテーブルの全カラムが必要とは限りません。`Select` で必要なカラムと任意の `as` エイリアスを指定し、重複のない行だけを返すには `Distinct` を使います。`Select` を呼び出すたびに、クエリが読む既存のカラム一覧へ追加されます。

```go
type author struct {
	ID     int64
	Author string
}
authors, err := db.Table("users").Select("id", "users.name as author").Get[author](ctx)

roles, err := db.Table("users").Distinct().Pluck[string](ctx, "role")
```

<!-- Laravel quotes every name you pass to `Select`, so `Select("count(*)")` reads a column named `count(*)`. To select an expression, use `SelectRaw`: -->
Laravelは `Select` に渡されたすべての名前を引用するため、`Select("count(*)")` は `count(*)` という名前のカラムを読みます。式を選択するには `SelectRaw` を使います。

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
> Laravel は SQL インジェクションを防ぐためにすべてのテーブル名とカラム名を引用符で囲みますが、信頼できないリクエスト入力をカラム名として渡すと、ユーザーが読み取ったり並べ替えに使ったりできるべきではないカラムが公開されるおそれがあります。ユーザーが指定したカラム名は、クエリに渡す前に必ず明示的な許可リストと照合して検証してください。

<a name="conditions"></a>
<!-- ## Conditions -->
## Conditions

<a name="comparing-columns-and-values"></a>
<!-- ### Comparing columns and values -->
### Comparing columns and values

<!-- Use the operator helper methods for the common comparisons, or `Where` when you want to pass the operator explicitly: -->
一般的な比較には演算子ヘルパメソッドを使い、演算子を明示的に渡す場合は `Where` を使います。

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
| ヘルパー | `Or` ヘルパー | 演算子 | SQL |
| --- | --- | --- | --- |
| `WhereEq(column, value)` | `OrWhereEq` | `=` | `=` |
| `WhereNe(column, value)` | `OrWhereNe` | `<>`, `!=` | `<>` |
| `WhereLt(column, value)` | `OrWhereLt` | `<` | `<` |
| `WhereLe(column, value)` | `OrWhereLe` | `<=` | `<=` |
| `WhereGt(column, value)` | `OrWhereGt` | `>` | `>` |
| `WhereGe(column, value)` | `OrWhereGe` | `>=` | `>=` |
| `Where(column, "like", value)` | `OrWhere` | `like`, `not like` | `like`, `not like` |

<!-- A query with any other operator fails when it runs, so an operator from a variable can't inject SQL. -->
それ以外の演算子を使ったクエリは実行時に失敗するため、変数から渡された演算子によって SQL が注入されることはありません。

<!-- The value of a `Where` is always a bound parameter, so a string there is never read as a column name. To compare two columns of the same row (for example, posts edited after they were created), use `WhereColumn`: -->
`Where` の値は常にバインドパラメータなので、そこに指定した文字列がカラム名として解釈されることはありません。同じ行の 2 つのカラムを比較するには（たとえば、作成後に編集された投稿を調べる場合）、`WhereColumn` を使います:

```go
db.Table("posts").WhereColumn("updated_at", ">", "created_at")
```

<!-- The `like` operator ignores case on MySQL and SQLite, but not on PostgreSQL, where `T%` doesn't match `taylor`. For a pattern that behaves the same on every database, use `WhereLike`, whose last argument says whether case matters. A search box usually ignores case, while a coupon code may not, so `SUMMER25` and `summer25` are different codes: -->
`like` 演算子はMySQLとSQLiteでは大文字と小文字を区別しませんが、PostgreSQLでは区別するため、`T%` は `taylor` に一致しません。どのデータベースでも同じように動くパターンには `WhereLike` を使い、最後の引数で大文字と小文字を区別するか指定します。検索欄では通常区別しませんが、クーポンコードでは区別し、`SUMMER25` と `summer25` を別のコードとして扱う場合があります。

```go
db.Table("users").WhereLike("name", "%taylor%", false)
db.Table("coupons").WhereLike("code", "SUMMER%", true)
```

<!-- `WhereNotLike` takes the same arguments and keeps the rows that don't match. `OrWhereLike` and `OrWhereNotLike` join their conditions with `or`. -->
`WhereNotLike` は同じ引数を取り、一致しない行を残します。`OrWhereLike` と `OrWhereNotLike` は、条件を `or` で結合します。

<!-- For a search box, use `WhereContains` to find the text anywhere in a column, ignoring case. It treats `%` and `_` literally, so a search for `50%` won't match `500`: -->
検索ボックスでは、`WhereContains`を使用して、カラム内の任意の位置にあるテキストを大文字と小文字を区別せずに検索できます。`%`と`_`は文字どおりに扱われるため、`50%`を検索しても`500`には一致しません。

```go
db.Table("offers").WhereContains("title", "50%")
```

<!-- `WhereNull` checks for `NULL`, and `WhereNotNull` checks for `IS NOT NULL`. Comparing with `nil`, like `Where("deleted_at", "=", nil)`, also writes `is null`: -->
`WhereNull` は `NULL` をチェックし、`WhereNotNull` は `IS NOT NULL` をチェックします。`Where("deleted_at", "=", nil)` のように `nil` と比較した場合も、`is null` が出力されます:

```go
db.Table("users").WhereNotNull("email_verified_at")
```

<!-- In SQL, `Where("team_id", "<>", 2)` leaves out rows where `team_id` is `NULL`. When you want those rows included, use `WhereDistinctFrom`, which treats `NULL` as a value of its own. `WhereNotDistinctFrom` is its opposite, an equality where `NULL` matches `NULL`: -->
SQLでは、`Where("team_id", "<>", 2)` は `team_id` が `NULL` の行を除外します。含めたい場合は、`NULL` を独立した値として扱う `WhereDistinctFrom` を使います。逆の `WhereNotDistinctFrom` は、`NULL` と `NULL` が一致する等価比較です。

```go
var teamID *int64 // nil for users without a team

db.Table("users").WhereDistinctFrom("team_id", 2)
db.Table("users").WhereNotDistinctFrom("team_id", teamID)
```

<!-- For database-specific operators that don't have a method, such as PostgreSQL's regex operator (`~*`), write the condition with [`WhereRaw`](#raw-expressions): -->
PostgreSQLの正規表現演算子（`~*`）など、専用メソッドのないデータベース固有の演算子は、[`WhereRaw`](#raw-expressions) で条件を記述します。

```go
db.Table("users").WhereRaw("email ~* ?", pattern)
```

<a name="combining-conditions"></a>
<!-- ### Combining conditions -->
### Combining conditions

<!-- Each `Where` adds a condition joined with `and`, and `OrWhere` adds one joined with `or`. They group the way SQL does, where `and` comes before `or`, so `Where(a).OrWhere(b).Where(c)` evaluates as `a or (b and c)`. To group conditions yourself, pass a function to `WhereGroup`, which wraps the conditions the function adds in parentheses: -->
各 `Where` は `and` で、`OrWhere` は `or` で結んだ条件を追加します。SQLと同様に `and` が `or` より優先されるため、`Where(a).OrWhere(b).Where(c)` は `a or (b and c)` として評価されます。自分で条件をまとめるには `WhereGroup` に関数を渡します。関数が追加した条件が括弧で囲まれます。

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
`OrWhereGroup` はグループを `or` で結びます。クエリに `OrWhere` 以外の条件もある場合、`OrWhere` をグループ内に置いてください。後から共通の関数が追加する条件も、すべての行に適用されます。

<a name="lists-and-ranges"></a>
<!-- ### Lists and ranges -->
### Lists and ranges

<!-- `WhereIn` keeps the rows whose value is in a slice, and `WhereNotIn` keeps the rows whose value isn't. An empty slice matches no rows in `WhereIn`, and every row in `WhereNotIn`: -->
`WhereIn` は値がスライスに含まれる行を、`WhereNotIn` は含まれない行を残します。空のスライスは `WhereIn` ではどの行にも一致せず、`WhereNotIn` ではすべての行に一致します。

```go
ids := []int64{3, 7, 42}

db.Table("users").WhereIn("id", ids)
db.Table("posts").WhereNotIn("status", []string{"draft", "archived"})
```

<!-- `WhereBetween` keeps the rows whose value is in an inclusive range: -->
`WhereBetween` は、両端を含む範囲内に値がある行を残します。

```go
db.Table("users").WhereBetween("votes", 1, 100)
```

<a name="subqueries-and-exists"></a>
<!-- ### Subqueries and exists -->
### Subqueries and exists

<!-- You may pass another query to `WhereIn` and `WhereNotIn` to filter against a subquery's results, or as the value in `Where` to compare with a subquery's single value. Build the subquery with `db.Table`, and leave off the method that runs it: -->
`WhereIn` と `WhereNotIn` に別のクエリを渡して、サブクエリの結果で絞り込めます。`Where` の値として渡せば、サブクエリの単一の値と比較できます。`db.Table` でサブクエリを構築し、実行するメソッドは付けません。

```go
following := db.Table("follows").Select("followed_id").WhereEq("follower_id", 42)

feed := db.Table("posts").WhereIn("user_id", following)

largest := db.Table("orders").SelectRaw("max(total)")

biggestOrders := db.Table("orders").WhereEq("total", largest)
```

<!-- When you want to put a subquery on the left side of a comparison, use `WhereSub`. The subquery refers to the outer query's columns by their table's name, with `WhereColumn`. For example, this query retrieves all users whose plan is named `"Pro"`: -->
比較の左側にサブクエリを置くには `WhereSub` を使います。サブクエリは `WhereColumn` でテーブル名を使って外側のクエリのカラムを参照します。たとえば次のクエリは、プラン名が `"Pro"` の全ユーザーを取得します。

```go
plan := db.Table("plans").Select("name").WhereColumn("plans.id", "=", "users.plan_id")

proUsers := db.Table("users").WhereSub(plan, "=", "Pro")
```

<!-- To select a subquery's value as a column, use `SelectSub` with an alias. For example, this query selects each user's name along with their total number of posts as `posts_count`: -->
サブクエリの値をカラムとして選択するには、エイリアスとともに `SelectSub` を使います。たとえば次のクエリは、各ユーザーの名前と投稿総数を `posts_count` として選択します。

```go
posts := db.Table("posts").SelectRaw("count(*)").WhereColumn("posts.user_id", "=", "users.id")

type author struct {
	Name       string
	PostsCount int64
}
authors, err := db.Table("users").Select("name").SelectSub(posts, "posts_count").Get[author](ctx)
```

<!-- To sort rows by a subquery's value, use `OrderBySub` or `OrderBySubDesc`. For example, this query lists users by their most recent login, starting with the user who logged in last: -->
サブクエリの値で行を並べるには `OrderBySub` または `OrderBySubDesc` を使います。たとえば次のクエリは、最後にログインしたユーザーから順に、最新ログイン時刻で一覧にします。

```go
lastLogin := db.Table("logins").
	SelectRaw("max(created_at)").
	WhereColumn("logins.user_id", "=", "users.id")

users := db.Table("users").OrderBySubDesc(lastLogin)
```

<!-- `WhereExists` matches rows for which a subquery returns at least one row, and `WhereNotExists` matches the others. For example, this query retrieves every user who has placed at least one order: -->
`WhereExists` はサブクエリが1行以上を返す行に一致し、`WhereNotExists` はそれ以外に一致します。たとえば次のクエリは、1件以上注文した全ユーザーを取得します。

```go
orders := db.Table("orders").WhereColumn("orders.user_id", "=", "users.id")

customers := db.Table("users").WhereExists(orders)
```

<a name="json-columns"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- Use `->` in a column name to read inside a JSON column, and `[n]` for an array element. A column with a path works in `Where`, `WhereIn`, `WhereNull`, `Select`, `OrderBy`, `GroupBy`, and the aggregates: -->
JSONカラムの内部を読むにはカラム名に `->` を使い、配列要素には `[n]` を使います。パス付きのカラムは、`Where`、`WhereIn`、`WhereNull`、`Select`、`OrderBy`、`GroupBy`、集計メソッドで使えます。

```go
db.Table("users").WhereEq("options->language", "en")
db.Table("users").WhereEq("options->languages[0]", "en")
db.Table("users").WhereEq("options->notifications->mentions", true)
```

<!-- Compare with the type the document holds: a number for a JSON number, and a string for a JSON string. On SQLite, `WhereEq("options->size", "3")` doesn't match `{"size": 3}`. -->
ドキュメントが持つ型で比較してください。JSONの数値には数値、文字列には文字列を使います。SQLiteでは `WhereEq("options->size", "3")` は `{"size": 3}` に一致しません。

<!-- You may also query JSON arrays and object keys. `WhereJSONContains` keeps the rows whose array holds a value, or every value of a slice, and `WhereJSONDoesntContain` keeps the other rows. `WhereJSONContainsKey` keeps the rows whose document has a key, even one that holds `null`, and `WhereJSONDoesntContainKey` keeps the others. `WhereJSONLength` compares an array's length: -->
JSON配列やオブジェクトのキーにもクエリできます。`WhereJSONContains` は配列が指定の値、またはスライスのすべての値を含む行を残し、`WhereJSONDoesntContain` はそれ以外を残します。`WhereJSONContainsKey` は、値が `null` でもドキュメントにキーがある行を残し、`WhereJSONDoesntContainKey` はそれ以外を残します。`WhereJSONLength` は配列の長さを比較します。

```go
db.Table("users").WhereJSONContains("options->languages", "en")
db.Table("users").WhereJSONContains("options->languages", []string{"en", "de"})
db.Table("users").WhereJSONDoesntContainKey("options->theme")
db.Table("users").WhereJSONLength("options->languages", ">", 1)
```

<!-- A selected JSON path scans into a `string` when it holds text. To scan the path into a struct field, give it an alias that matches the field: -->
選択したJSONパスがテキストを持つ場合、`string` に読み込まれます。構造体のフィールドへ読み込むには、フィールドに一致するエイリアスを付けます。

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
`WhereDate`、`WhereTime`、`WhereYear`、`WhereMonth`、`WhereDay` で日時カラムの一部を比較できます。`WhereDate` と `WhereTime` はテキストまたは `time.Time` を受け取ります。

```go
db.Table("orders").WhereDate("created_at", "=", "2026-10-31")
db.Table("orders").WhereYear("created_at", "=", 2026)
```

<!-- These clauses wrap the column in a function, so the database can't use an index on it. On a large table, compare the column with a range instead, like `WhereBetween("created_at", start, end)`. -->
これらの句はカラムを関数で囲むため、データベースはそのカラムのインデックスを使用できません。大きなテーブルでは、代わりに `WhereBetween("created_at", start, end)` のようにカラムを範囲と比較してください。

<!-- Many date conditions compare with the current time: overdue invoices or orders placed today, for example. `WherePast` and `WhereFuture` compare a column with now. `WhereToday`, `WhereBeforeToday`, and `WhereAfterToday` compare its date with today's date: -->
日付条件の多くは現在時刻と比較します。たとえば、支払期限を過ぎた請求書や今日行われた注文などです。`WherePast` と `WhereFuture` はカラムを現在時刻と比較します。`WhereToday`、`WhereBeforeToday`、`WhereAfterToday` は、そのカラムの日付を今日の日付と比較します:

```go
db.Table("invoices").WherePast("due_at").WhereNull("paid_at")
db.Table("orders").WhereToday("created_at")
db.Table("events").WhereAfterToday("starts_at")
```

<!-- To include the present, use `WhereNowOrPast`, `WhereNowOrFuture`, `WhereTodayOrBefore`, or `WhereTodayOrAfter`. Rows with a `NULL` value in the date column match none of these conditions. -->
現在を含めるには、`WhereNowOrPast`、`WhereNowOrFuture`、`WhereTodayOrBefore`、`WhereTodayOrAfter` を使います。日付カラムの値が `NULL` の行は、これらのどの条件にも一致しません。

<!-- These conditions read Laravel's clock in UTC from the context when the query runs. When you need "today" in a specific user's timezone, query the range between the start and end of their day instead: -->
これらの条件は、クエリ実行時にコンテキストからLaravelの時計をUTCで読みます。特定ユーザーのタイムゾーンで「今日」が必要な場合は、その日の開始から終了までの範囲をクエリしてください。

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
`like` 条件は大きなテキストカラムでは遅くなり、結果の順位も付けられません。記事や投稿の検索欄には全文検索を使ってください。`db.FullText` は、完全一致の部分文字列ではなく、検索語を単語としてカラムに含む行を検索します。PostgreSQL、MySQL、MariaDBで動作します。`WhereFullText` による絞り込みは結果を並べ替えないため、関連度の高い順に表示するには同じ検索を `OrderByRelevance` に渡します。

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
検索対象のカラムと完全に一致するカラム構成の全文検索インデックスが必要です。マイグレーションで [`table.FullText`](schema.md#creating-indexes) を使い、たとえば `table.FullText("title", "body")` のように作成します。

<!-- You can customize how the database parses search terms with the `Mode` field of the `db.FullText`, and set PostgreSQL's text search configuration with its `Language` field, which is `english` unless you set another: -->
`db.FullText` の `Mode` フィールドでデータベースによる検索語の解析方法をカスタマイズし、`Language` フィールドで PostgreSQL のテキスト検索設定を指定できます。この設定は、別の値を指定しない限り `english` です:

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
| モード | データベース | 説明 |
| --- | --- | --- |
| `db.NaturalLanguage` | PostgreSQL, MySQL, MariaDB | デフォルト。PostgreSQL はすべての単語を含む行に一致し、MySQL と MariaDB はいずれかの単語を含む行に一致します |
| `db.WebSearch` | PostgreSQL | 検索エンジンの構文：フレーズには引用符、`or`、単語を除外するには `-` を使用 |
| `db.Phrase` | PostgreSQL | 単語が指定された順序で隣接している場合に一致 |
| `db.Boolean` | MySQL, MariaDB | ブールモード: 必須の単語の前に `+`、除外する単語の前に `-`、接頭辞の後に `*` を付ける |
| `db.Expanded` | MySQL, MariaDB | 最もよく一致する結果に含まれる単語で検索を拡張 |

<!-- A query that uses another database's mode fails when it runs. PostgreSQL stems words, so "running" finds "run". MySQL doesn't, so search for `run*` in `db.Boolean` mode to match word beginnings. -->
別のデータベース用のモードを使ったクエリは実行時に失敗します。PostgreSQLは語幹処理を行うため、「running」で「run」が見つかります。MySQLは行わないため、単語の先頭に一致させるには `db.Boolean` モードで `run*` を検索します。

<!-- MySQL and MariaDB can't search rows that aren't committed yet, and a test's rows never commit, so a test that inserts the rows it searches finds nothing. Insert them in a seeder that the test runs with [`laraveltest.SeedOnce`](testing.md#seeding-the-database), whose rows are committed. -->
MySQLとMariaDBは未コミットの行を検索できず、テストの行はコミットされません。そのため、検索対象の行をテスト内で挿入しても何も見つかりません。[`laraveltest.SeedOnce`](testing.md#seeding-the-database) でテストが実行するシーダに挿入してください。その行はコミットされます。

<!--
> [!WARNING]
> `db.Boolean` mode fails with a syntax error on ordinary input such as `taylor@example.com` or `C++`. Use it only for terms your application writes. For text from a search box, use the default mode on MySQL, or `db.WebSearch` on PostgreSQL.
-->
> [!WARNING]
> `db.Boolean` モードは、`taylor@example.com` や `C++` のような通常の入力で構文エラーになります。アプリケーションが生成する語句にのみ使用してください。検索ボックスからのテキストには、MySQL ではデフォルトのモードを、PostgreSQL では `db.WebSearch` を使用してください。

<a name="vector-similarity"></a>
<!-- ### Vector similarity -->
### Vector similarity

<!-- Vector search finds rows by meaning rather than exact word matches. Store a vector embedding for each row and query for the rows closest to a target embedding. Vector queries run on PostgreSQL with the [pgvector](https://github.com/pgvector/pgvector) extension and on MariaDB 11.7 or later. Create the column with [`table.Vector`](schema.md#vector-columns). -->
ベクトル検索は、単語の完全一致ではなく意味に基づいて行を検索します。各行にベクトル埋め込みを保存し、対象の埋め込みに最も近い行をクエリします。ベクトルクエリは、[pgvector](https://github.com/pgvector/pgvector)拡張機能を使用するPostgreSQLと、MariaDB 11.7以降で実行できます。カラムは[`table.Vector`](schema.md#vector-columns)で作成します。

<!-- With the [AI SDK](ai.md#querying-embeddings), wrap plain text in `db.Embed` when inserting or updating rows and Laravel generates the embedding automatically before running the query: -->
[AI SDK](ai.md#querying-embeddings)を使用する場合、行の挿入時または更新時にプレーンテキストを`db.Embed`で囲むと、Laravelはクエリの実行前に埋め込みを自動的に生成します。

```go
err := db.Table("documents").Insert(ctx, db.Values{
	"title":     "Napa Valley Guide",
	"embedding": db.Embed("Napa Valley has great wine."),
})
```

<!-- `WhereVectorSimilarTo(column, target, minSimilarity)` filters to rows whose similarity to the target is at least `minSimilarity`, ordering the closest matches first. Cosine similarity ranges from -1 to 1, where vectors pointing in the same direction score 1, perpendicular vectors score 0, and opposite vectors score -1. Passing a plain string generates and caches the search embedding automatically: -->
`WhereVectorSimilarTo(column, target, minSimilarity)`は、対象との類似度が`minSimilarity`以上の行に絞り込み、最も近いものから順に並べます。コサイン類似度の範囲は-1から1で、同じ方向を向くベクトルは1、垂直なベクトルは0、反対方向を向くベクトルは-1になります。プレーンな文字列を渡すと、検索用の埋め込みが自動的に生成され、キャッシュされます。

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
すでに埋め込みベクトルを持っている場合（別の行から読み戻した`db.Vector`、`ai.Embedding`、`[]float32`など）は、代わりにそれを`Insert`、`WhereVectorSimilarTo`、`OrderByVectorDistance`に直接渡します。

```go
embedding := db.Vector{0.12, -0.53, 0.88}

documents, err := db.Table("documents").
	WhereVectorSimilarTo("embedding", embedding, 0.4).
	Limit(10).
	Get[Document](ctx)
```

<!-- The embedding you search with must have as many dimensions as the column. To find the closest rows however similar they are, such as the five documents nearest to a search phrase or to the document a reader is viewing, use `OrderByVectorDistance("embedding", document.Embedding)` (or pass a plain string) with a limit. A stored vector scans into a `db.Vector` field, which you may pass to either method as it is. To learn more about generating, caching, and querying embeddings, check out the [AI SDK guide](ai.md#querying-embeddings). -->
検索に使用する埋め込みは、カラムと同じ次元数である必要があります。検索フレーズや読者が表示している文書に最も近い5件の文書など、類似度にかかわらず最も近い行を検索するには、`OrderByVectorDistance("embedding", document.Embedding)`を件数制限とともに使用します（またはプレーンな文字列を渡します）。保存されたベクトルは`db.Vector`フィールドにスキャンされ、そのままどちらのメソッドにも渡せます。埋め込みの生成、キャッシュ、クエリの詳細については、[AI SDK guide](ai.md#querying-embeddings)を参照してください。

<a name="ordering-grouping-limit-and-offset"></a>
<!-- ## Ordering, grouping, limit, and offset -->
## Ordering, grouping, limit, and offset

<!-- `OrderBy` sorts query results by a column in ascending order, and `OrderByDesc` sorts in descending order. You may chain several calls to sort by more than one column: -->
`OrderBy` はカラムでクエリ結果を昇順に並べ、`OrderByDesc` は降順に並べます。複数のカラムで並べるには、呼び出しをチェーンします。

```go
db.Table("users").OrderByDesc("created_at").OrderBy("name")
```

<!-- `Latest()` and `Oldest()` sort by `created_at`, newest or oldest first. You may pass another column, such as the date a post was published: -->
`Latest()`と`Oldest()`は`created_at`で、それぞれ新しい順または古い順にソートします。投稿の公開日など、別のカラムを渡すこともできます。

```go
db.Table("logins").Latest().Limit(10)
db.Table("posts").Oldest("published_at")
```

<!-- Sort by columns that can't be `NULL`, like `created_at`, because databases don't agree on where `NULL` goes. -->
`NULL` の並び順はデータベースによって異なるため、`created_at` のように `NULL` にならないカラムでソートしてください。

<!-- To sort rows by a list of values in an order you choose (for example, ticket statuses in the order your support team works through them), use `InOrderOf`. Rows whose value isn't in the list come last: -->
値のリストを使って任意の順序で行をソートするには（たとえば、サポートチームが処理する順にチケットのステータスを並べる場合）、`InOrderOf` を使用します。値がリストに含まれない行は最後に配置されます。

```go
db.Table("tickets").InOrderOf("status", "escalated", "open", "pending").OrderBy("id")
```

<!-- You may use `InRandomOrder` to sort rows in random order. To remove the orderings from a reused query, like a shared feed query, call `Reorder`, and the `OrderBy` calls after it start a new ordering: -->
`InRandomOrder` を使うと、行をランダムな順序でソートできます。共有のフィードクエリなど、再利用するクエリからソート順を削除するには、`Reorder` を呼び出します。その後の `OrderBy` の呼び出しから、新しいソート順が始まります。

```go
quote, err := db.Table("quotes").InRandomOrder().Value[string](ctx, "body")

newest := db.Table("posts").Latest()
byTitle := newest.Reorder().OrderBy("title")
```

<!-- To sort in a direction from the request (like `?direction=desc`), parse it with `db.ParseDirection` and pass it to `OrderByDirection`. It accepts `asc` and `desc` in any case, and anything else is an error that responds with a `400`: -->
リクエストで指定された方向（`?direction=desc` など）でソートするには、`db.ParseDirection` で解析して `OrderByDirection` に渡します。大文字と小文字を区別せずに `asc` と `desc` を受け付け、それ以外はエラーとなり、`400` を返します。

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
`GroupBy` と `Having` はクエリ結果をグループ化し、結果のグループを絞り込みます。PostgreSQLは `having` 句でカラムのエイリアスを許可しないため、`Having` ではエイリアスではなく集計式を繰り返してください。`OrHaving` は条件を `or` で結び、`HavingRaw` はその他の式を受け取ります。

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
`Limit` と `Offset` で返す行数を制限したり、指定数の行を飛ばしたりできます。`ForPage(page, perPage)` は1始まりのページ番号で両方を一度に設定します。

```go
db.Table("users").OrderBy("id").ForPage(3, 15) // limit 15 offset 30
```

<!-- A page that lists posts often shows each post's newest comments. `Limit(3)` would give you three comments in all, so add `LimitPer("post_id")` to apply the limit to each post's comments instead. When you load comments through a model relationship, a [constrained eager load](model-relationships.md#constraining-eager-loads) with a limit does this for you: -->
投稿一覧のページでは、各投稿の最新コメントを表示することがよくあります。`Limit(3)` では全体で3件になるため、`LimitPer("post_id")` を追加し、投稿ごとのコメントに制限を適用してください。モデルのリレーションでコメントを読み込む場合は、limitを指定した [constrained eager load](model-relationships.md#constraining-eager-loads) がこの処理を行います。

```go
newest := db.Table("comments").
	WhereIn("post_id", postIDs).
	Latest().
	Limit(3).
	LimitPer("post_id")
```

<!-- To read the current page from the request and generate pagination links automatically, use `Paginate` instead. To learn more, check out the [pagination](pagination.md) guide. -->
リクエストから現在のページを読み、ページネーションリンクを自動生成するには `Paginate` を使います。詳しくは [pagination](pagination.md) ガイドを参照してください。

<!-- If you reuse a paged query for an export, call `WithoutLimit` to remove the row limit and `Offset(0)` to start at the first row. The original query still returns the requested page: -->
ページ分割されたクエリをエクスポートに再利用する場合は、`WithoutLimit`を呼び出して行数の制限を解除し、`Offset(0)`を呼び出して最初の行から開始します。元のクエリは引き続き要求されたページを返します。

```go
page := db.Table("users").OrderBy("id").ForPage(3, 15)
allUsers := page.WithoutLimit().Offset(0)
```

<a name="conditional-clauses"></a>
<!-- ## Conditional clauses -->
## Conditional clauses

<!-- On a search page, visitors may fill in any combination of filters. `WhereContainsIf` and `WhereEqIf` apply their clauses only when the first argument is true. -->
検索ページでは、訪問者が任意の組み合わせでフィルタを入力できます。`WhereContainsIf`と`WhereEqIf`は、最初の引数がtrueの場合にのみ、それぞれの句を適用します。

<!-- For example, pass the `Present` field of a [`validation.Sometimes`](validation.md#fields-a-request-may-leave-out) value to distinguish `?votes=0` from a missing filter. The first finds posts without votes, while omitting `votes` lists posts with any number of votes: -->
たとえば、[`validation.Sometimes`](validation.md#fields-a-request-may-leave-out)値の`Present`フィールドを渡すと、`?votes=0`とフィルタが指定されていない場合を区別できます。前者は投票のない投稿を検索し、`votes`を省略すると、投票数に関係なく投稿を一覧表示します。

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
投稿者のドロップダウンで、すべての投稿者を表す値に`0`を使用している場合は、`WhereEqIf(authorID != 0, "user_id", authorID)`を使用します。複数の句をまとめて適用するには、[`When`](models.md#scopes)を使用します。

<!-- When several queries share the same constraints, extract them into a function that accepts and returns a `*db.Query`, and apply it with `Scope`: -->
複数のクエリが同じ制約を共有する場合、`*db.Query` を受け取って返す関数に抽出し、`Scope` で適用します。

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
`Join`、`LeftJoin`、`RightJoin` を使って、クエリにほかのテーブルを結合できます。各メソッドは、エイリアスを付けることもできるテーブル名と、演算子で比較する2つのカラムを受け取ります。結合を行うクエリでは、各カラム名にテーブル名を付け（例: `o.id`）、左結合のカラムはポインターフィールドにスキャンしてください。一致する行がない場合、それらのカラムは `NULL` になるためです:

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
承認済みの返金だけを一致させる場合など、結合に複数の条件が必要な場合は、`JoinOn`、`LeftJoinOn`、または `RightJoinOn` を使います。渡した関数内で、カラムには `WhereColumn` を、値にはほかの `Where` メソッドを使って、結合条件を追加します:

```go
refunds := db.Table("orders as o").
	LeftJoinOn("refunds as r", func(q *db.Query) *db.Query {
		return q.WhereColumn("r.order_id", "=", "o.id").WhereEq("r.status", "approved")
	}).
	Select("o.id", "r.amount as refunded")
```

<!-- For a Cartesian product with no join condition, use `CrossJoin`: -->
結合条件のない直積には `CrossJoin` を使います。

```go
variants := db.Table("sizes").CrossJoin("colors")
```

<!-- You may also join against a subquery with `JoinSub` or `LeftJoinSub`, giving it an alias. For example, this query joins each user with the timestamp of their most recent post: -->
エイリアスを指定して `JoinSub` または `LeftJoinSub` でサブクエリと結合することもできます。たとえば次のクエリは、各ユーザーに最新投稿のタイムスタンプを結合します。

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
`db.TableSub` にサブクエリとエイリアスを渡すことで、派生テーブルから直接クエリを実行することもできます。たとえば、支出の合計が 1,000 を超える顧客を検索できます:

```go
totals := db.Table("orders").Select("user_id").SelectRaw("sum(total) as spent").GroupBy("user_id")

bigSpenders, err := db.TableSub(totals, "totals").WhereGt("spent", 1000).Pluck[int64](ctx, "user_id")
```

<a name="unions"></a>
<!-- ## Unions -->
## Unions

<!-- You may combine the results of two or more queries using `Union`, which removes duplicate rows, or `UnionAll`, which keeps all rows. The queries must select the same number of columns. The first query's order, limit, and offset apply to the combined result set, and `Count`, `Exists`, and the [paginators](pagination.md) count the combined rows: -->
重複行を除く `Union`、またはすべての行を残す `UnionAll` で、複数のクエリ結果を結合できます。各クエリが選択するカラム数は同じである必要があります。最初のクエリの並び順、limit、offsetが結合結果に適用され、`Count`、`Exists`、[paginators](pagination.md) は結合した行を対象に計算します。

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
ウィンドウ関数や独自の算術計算など、クエリビルダが直接表現しないSQL式が必要な場合があります。rawメソッドはSQLをクエリへ埋め込み、[raw query](database.md#binding-values) と同様に各 `?` に値をバインドします。一覧をバインドするには [`db.In`](database.md#binding-values) で渡します。

<!--
| Method | Adds |
| --- | --- |
| `SelectRaw(sql, args...)` | A selected column |
| `WhereRaw(sql, args...)`, `OrWhereRaw(sql, args...)` | A condition, in parentheses |
| `HavingRaw(sql, args...)` | A condition on the groups |
| `OrderByRaw(sql, args...)` | An ordering |
-->
| メソッド | 追加する内容 |
| --- | --- |
| `SelectRaw(sql, args...)` | 選択する列 |
| `WhereRaw(sql, args...)`, `OrWhereRaw(sql, args...)` | 括弧で囲まれた条件 |
| `HavingRaw(sql, args...)` | グループに対する条件 |
| `OrderByRaw(sql, args...)` | 並び順 |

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
値を指定する箇所で式を使用するには（たとえば、賛成票数が反対票数の2倍を超える投稿）、その式を `db.Raw` で囲みます。`db.Raw` は、`Where`、挿入、更新の値として使用できます。

```go
db.Table("posts").WhereGt("votes", db.Raw("downvotes * ?", 2))
```

<!--
> [!WARNING]
> Laravel embeds a raw expression's SQL in the query verbatim. Pass input as an argument for a `?`, and never build the SQL string from user input.
-->
> [!WARNING]
> Laravel は、生の式の SQL をそのままクエリに埋め込みます。入力は `?` の引数として渡し、ユーザー入力から SQL 文字列を組み立てることは絶対に避けてください。

<a name="inserts"></a>
<!-- ## Inserts -->
## Inserts

<!-- The write methods below operate directly on database tables via `db.Table`. If you're working with models, use [`model.Create`](models.md#creating-models) instead, so Laravel sets the model's timestamps for you. The query builder doesn't set timestamp columns like `created_at`, so include them yourself. -->
以下の書き込みメソッドは、`db.Table` を介してデータベースのテーブルを直接操作します。モデルを扱う場合は、代わりに [`model.Create`](models.md#creating-models) を使用すると、Laravel がモデルのタイムスタンプを設定します。クエリビルダーは `created_at` などのタイムスタンプカラムを設定しないため、自分で含めてください。

<!-- Use `Insert` with a `db.Values` map from column names to values to insert a new row into a table: -->
カラム名と値を対応付ける `db.Values` マップとともに `Insert` を使用して、テーブルに新しい行を挿入します。

```go
err := db.Table("users").Insert(ctx, db.Values{
	"name":  "Taylor",
	"email": "taylor@example.com",
	"votes": 0,
})
```

<!-- To insert multiple rows in a single statement, pass several `db.Values` that all specify the same columns. When the rows come from a slice, pass it with `...`: -->
複数行を1文で挿入するには、すべて同じカラムを指定する複数の `db.Values` を渡します。行がスライスに入っている場合は `...` で渡してください。

```go
emails := []string{"taylor@example.com", "abigail@example.com", "jess@example.com"}

rows := make([]db.Values, len(emails))
for i, email := range emails {
	rows[i] = db.Values{"email": email, "subscribed": true}
}

err := db.Table("subscribers").Insert(ctx, rows...)
```

<!-- Because each value is sent as a bound parameter, very large batch inserts can hit your database's parameter limit. For large imports, split the rows into chunks with `slices.Chunk(rows, 1000)` and run a separate `Insert` for each chunk. -->
各値はバインドされたパラメータとして送信されるため、非常に大きなバッチ挿入では、データベースのパラメータ数の上限に達することがあります。大量のデータをインポートする場合は、`slices.Chunk(rows, 1000)` で行をチャンクに分割し、各チャンクに対して個別に `Insert` を実行してください。

<!-- If the table has an auto-incrementing ID, use `InsertGetID` to insert a row and retrieve its generated `id`, for example to redirect to the new row's page. On MySQL and MariaDB, `id` must be the table's auto-increment column: -->
テーブルに自動インクリメントの ID がある場合は、`InsertGetID` を使用して行を挿入し、生成された `id` を取得します。たとえば、新しい行のページへのリダイレクトに使用できます。MySQL と MariaDB では、`id` はテーブルの自動インクリメントカラムである必要があります。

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
アプリケーションでは、挿入前に入力を [validate](validation.md) してください。

<!-- To silently skip rows that would violate a unique index, use `InsertOrIgnore`. It returns how many rows it inserted: -->
ユニークインデックスに違反する行をエラーなしで飛ばすには、`InsertOrIgnore` を使います。挿入した行数を返します。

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
> `InsertOrIgnore`は重複以外のエラーも隠す場合があります。たとえば、MySQLとMariaDBは、カラムに対して長すぎる文字列を短縮し、そのまま行を挿入する場合があります。無効なデータに対してエラーを返す必要がある場合は、`Insert`を使用してください。

<!-- To insert rows directly from the results of another query, use `InsertUsing`. It fills the columns you name in the same order as the subquery's selected columns, and returns how many rows it inserted: -->
別のクエリ結果から直接行を挿入するには `InsertUsing` を使います。指定したカラムをサブクエリが選択するカラムと同じ順序で埋め、挿入した行数を返します。

```go
inactive := db.Table("users").Select("id", "email").WhereEq("active", false)

archived, err := db.Table("archived_users").InsertUsing(ctx, []string{"user_id", "email"}, inactive)
```

<a name="upserts"></a>
<!-- ### Upserts -->
### Upserts

<!-- The `Upsert` method inserts rows that don't exist yet and updates matching rows that already do. The first argument after the context provides the rows to insert, the second lists the unique columns that identify existing records, and the third lists the columns to update when a matching row is found: -->
`Upsert` は、まだ存在しない行を挿入し、一致する既存の行を更新します。コンテキストの次の第1引数は挿入する行、第2引数は既存のレコードを識別する一意のカラム一覧、第3引数は一致する行がある場合に更新するカラム一覧です。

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
識別用のカラムにはユニークインデックスが必要です。最後の引数に `nil` を渡すと、それら以外のすべてのカラムを更新します。

<!-- When you need to compute updated values from the existing row rather than replacing them outright, use `UpsertSet`, which takes the values to set instead of a list of columns, and reference the incoming values with `db.Excluded(column)`. Qualify existing columns with the table name so PostgreSQL can distinguish them from incoming values. For example, this upsert increments a page's view count when the path already exists: -->
単に置き換えるのではなく既存の行から更新値を計算するには、カラム一覧ではなく設定する値を受け取る `UpsertSet` を使い、`db.Excluded(column)` で入力される値を参照します。PostgreSQLが入力値と区別できるよう、既存のカラムにはテーブル名を付けてください。たとえば次のupsertは、パスがすでに存在する場合にページの閲覧数を増やします。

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
クエリの制約に一致する行を変更するには、`db.Values` とともに `Update` を使います。一致した行数を返します。各値にはGoの値、`db.Raw` 式、または [`validation.Sometimes`](validation.md#fields-a-request-may-leave-out) フィールドを使えます。このフィールドは値がある場合に書き込み、ない場合はカラムを省略します。

```go
_, err := db.Table("users").
	WhereEq("id", 1).
	Update(ctx, db.Values{"votes": db.Raw("votes + ?", 1), "name": "Taylor"})
```

<!-- For updating numeric columns such as counters or balances, the query builder provides `Increment` and `Decrement`. For money and other exact amounts, pass a `numeric.Decimal`: -->
カウンタや残高などの数値カラムを更新するため、クエリビルダは `Increment` と `Decrement` を提供します。金額など正確な量には `numeric.Decimal` を渡してください。

```go
_, err := db.Table("users").WhereEq("id", 1).Increment(ctx, "votes", 5)

_, err = db.Table("accounts").WhereEq("id", 42).Decrement(ctx, "balance", numeric.MustParse("25.00"))
```

<!-- To update a single field inside a JSON column without overwriting the rest of the document, use `->` syntax in the column key: -->
JSONドキュメントの残りを上書きせず、カラム内の1フィールドだけを更新するには、カラムキーに `->` 構文を使います。

```go
_, err := db.Table("users").WhereEq("id", 1).Update(ctx, db.Values{"options->theme": "dark"})
```

<!-- Table-level updates and deletes can't include joins, groups, ordering, or limits, and return an error if they do. If you need to constrain a write using those clauses, filter by a subquery like `WhereIn("id", db.Table(...))` instead. -->
テーブルレベルの更新と削除には、結合、グループ化、並べ替え、件数制限を含めることはできず、含まれている場合はエラーが返されます。これらの句を使用して書き込み対象を制限する必要がある場合は、代わりに `WhereIn("id", db.Table(...))` のようなサブクエリで絞り込んでください。

<a name="update-or-insert"></a>
<!-- ### Update or insert -->
### Update or insert

<!-- If you want to update an existing record or insert it if no matching record exists, use `UpdateOrInsert`. The first `db.Values` argument defines the attributes used to locate an existing row, and the second provides the values to update or insert: -->
既存レコードを更新し、一致するものがなければ挿入するには `UpdateOrInsert` を使います。最初の `db.Values` 引数は既存行を探す属性を定義し、2つ目は更新または挿入する値を指定します。

```go
err := db.Table("users").UpdateOrInsert(ctx,
	db.Values{"email": "taylor@example.com"},
	db.Values{"name": "Taylor", "votes": 2},
)
```

<!-- Because `UpdateOrInsert` checks for a matching row before writing, two concurrent requests may both insert. Prefer [`Upsert`](#upserts) when you need atomic conflict handling. -->
`UpdateOrInsert` は書き込み前に一致する行を確認するため、2つの同時リクエストが両方とも挿入を行う可能性があります。アトミックな競合処理が必要な場合は、[`Upsert`](#upserts) を優先して使用してください。

<a name="updating-from-another-source"></a>
<!-- ### Updating from another source -->
### Updating from another source

<!-- Sometimes each row needs a different new value, and those values come from another table or query. For example, a store that processes a day of returns at once needs to add a different quantity to each product's stock. Use `UpdateFrom` to update every product in one statement. Pass it the source of the values, a function that pairs its rows with the table's rows, and the values to set: -->
各行に異なる新しい値が必要で、その値が別のテーブルやクエリから得られる場合があります。たとえば、1日分の返品をまとめて処理する店舗では、各商品の在庫にそれぞれ異なる数量を追加する必要があります。`UpdateFrom`を使用すると、1つのステートメントですべての商品を更新できます。値のソース、その行とテーブルの行を対応付ける関数、および設定する値を渡します。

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
ソースにはクエリまたはテーブル名を指定できます。クエリの場合、その行はテーブル名またはエイリアスを使って読み取ります。対応する行がない商品の在庫は変更されません。このステートメントは2つのソースを読み取るため、`products.stock`のように、読み取る各カラムをテーブル名で修飾してください。ソースには、更新する各行に対して最大1行だけが存在するようにしてください。複数行になる可能性がある場合は、先にグループ化してください。モデルのクエリでも`UpdateFrom`を使用でき、モデルの`updated_at`カラムが設定されます。

<!-- If the new values are already in your application, such as the counts from a warehouse scan, you may pass them as a `db.Raw` source instead. On PostgreSQL, `unnest` turns slices into rows: -->
倉庫でのスキャンによる数量など、新しい値がすでにアプリケーション内にある場合は、代わりに`db.Raw`ソースとして渡すことができます。PostgreSQLでは、`unnest`によってスライスが行に変換されます。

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
クエリの制約に一致する行を削除するには `Delete` を使います。削除した行数を返します。テーブルの全行を削除し、自動増分カウンタをリセットするには `Truncate` を呼び出します。

```go
_, err := db.Table("users").WhereLt("votes", 10).Delete(ctx)

err = db.Table("sessions").Truncate(ctx)
```

<!-- On PostgreSQL and MySQL, `Truncate` fails on a table that another table's foreign key refers to, so empty such a table with `Delete` instead. -->
PostgreSQLとMySQLでは、別のテーブルの外部キーが参照しているテーブルで `Truncate` が失敗するため、そのようなテーブルは `Delete` で空にしてください。

<a name="connections-and-transactions"></a>
<!-- ## Connections and transactions -->
## Connections and transactions

<!-- Queries run against your default database connection unless the context selects another configured connection. Use `db.Connection` to get a context whose queries run on a connection by name: -->
コンテキストで別の設定済み接続を選択しなければ、クエリはデフォルトのデータベース接続で実行されます。`db.Connection` で、指定した名前の接続を使うコンテキストを取得します。

```go
reporting := db.Connection(ctx, "reporting")

signups, err := db.Table("events").WhereEq("kind", "signup").Count(reporting)
```

<!-- Inside a `db.Transaction` function, every query you run with the function's context runs within the transaction, so all statements commit or roll back together: -->
`db.Transaction` の関数内で、その関数のコンテキストを使って実行したクエリはすべてトランザクション内で実行されるため、すべての文がまとめてコミットまたはロールバックされます。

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
接続が [read and write connections](database.md#read-and-write-connections) で設定されている場合、読み取りクエリは自動的にレプリカを使用します。別のリクエストが最近書き込んだ行を読み取る場合など、特定のクエリでライターから強制的に読み取るには、そのクエリのコンテキストとして `db.Writer(r)` を渡します。

```go
order, err := db.Table("orders").Find[Order](db.Writer(r), id)
```

<a name="pessimistic-locking"></a>
<!-- ### Pessimistic locking -->
### Pessimistic locking

<!-- When two concurrent requests read and update the same row, like an account balance, one write can silently overwrite the other. Inside a transaction, you can prevent race conditions with `LockForUpdate`, which blocks other transactions from changing or locking the selected rows until your transaction ends, or `SharedLock`, which allows other reads while preventing changes: -->
同時に実行される2つのリクエストが、口座残高などの同じ行を読み取って更新すると、一方の書き込みがもう一方を気付かないうちに上書きすることがあります。トランザクション内では、トランザクションが終了するまで他のトランザクションによる選択された行の変更やロックをブロックする `LockForUpdate`、または変更を防ぎながら他の読み取りを許可する `SharedLock` を使用して、競合状態を防ぐことができます。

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
ロックするクエリは常にライタで実行されます。SQLiteは行レベルのロックをサポートしないため、どちらのメソッドも何もしません。ただし、書き込みは同時に1つだけ許可されるため、[`db.TransactionWithAttempts`](database.md#handling-deadlocks) で競合したトランザクションを安全に再試行できます。

<a name="skipping-or-failing-on-locked-rows"></a>
<!-- #### Skipping or failing on locked rows -->
#### Skipping or failing on locked rows

<!-- By default, a locking query waits until conflicting locks are released. Call `SkipLocked` to omit rows locked by other transactions, which is useful when multiple workers claim jobs from a shared table, or `NoWait` to fail immediately when a row is locked. For that error, `db.FailureOf` returns `db.LockTimeout`. Both methods lock the rows for update when the query has no lock of its own. On MySQL, both methods require MySQL 8.0 or later, and on MariaDB, they require MariaDB 10.6 or later: -->
デフォルトでは、ロックするクエリは競合するロックが解除されるまで待ちます。他のトランザクションがロックした行を除くには `SkipLocked` を呼び出します。複数のワーカーが共有テーブルからジョブを取得する場合に役立ちます。行がロックされていたら直ちに失敗させるには `NoWait` を呼び出します。このエラーに対して `db.FailureOf` は `db.LockTimeout` を返します。クエリに独自のロックがない場合、どちらも更新用に行をロックします。両メソッドともMySQLでは8.0以降、MariaDBでは10.6以降が必要です。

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
クエリが他のテーブルを結合する場合、ロックは読み取るすべてのテーブルの行に適用されます。そのうち1つだけを変更する場合は、そのテーブル名またはエイリアスを指定して`LockOnly`を呼び出すと、他のトランザクションは残りのテーブルを引き続きロックできます。たとえば、このクエリは注文をロックしますが、その顧客はロックしません。MySQLでは、`LockOnly`にはMySQL 8.0以降が必要です。また、MariaDBでは指定にかかわらずすべてのテーブルの行がロックされます。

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
PostgreSQLでは、`LockForUpdate`は、ロックされた顧客に対する新しい注文など、外部キーがロックされた行を参照する行を他のトランザクションが挿入する際にも、待機させます。ロックされた行のキーを変更せず、行も削除しない場合は、`LockForNoKeyUpdate`を使用すると、それらの挿入を許可できます。MySQLとMariaDBにはこのようなロックがないため、`LockForUpdate`と同じように動作します。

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
実行せずにデータベースへ送るSQLとバインド値を確認するには、`ToSQL` を呼び出します。

```go
sql, args, err := db.Table("users").WhereGt("votes", 100).ToSQL(ctx)

// On PostgreSQL, sql is: select * from "users" where "votes" > $1
// and args is []any{100}.
```

<!-- To see every query your application runs, set `LOG_LEVEL` to `debug`. To act on each query, for example to report slow queries, register a [query listener](database.md#listening-for-queries). -->
アプリケーションが実行するすべてのクエリを確認するには、`LOG_LEVEL` を `debug` に設定します。低速なクエリを報告する場合など、各クエリに対して処理を行うには、[query listener](database.md#listening-for-queries) を登録します。
