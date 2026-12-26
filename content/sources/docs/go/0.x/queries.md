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
## Introduction

Most database interactions come down to reading and writing rows: listing recent posts, counting orders, or archiving inactive records. The query builder lets you build these queries as Go method calls and scan the rows into your own structs.

Laravel writes the SQL for your database, binds every value as a parameter, and runs the query on PostgreSQL, MySQL, MariaDB, or SQLite, using the same connections, read replicas, and transactions as [raw queries](database.md#running-queries). Because [models](models.md) build on the query builder, the reads, updates, and deletes on this page work in model queries as well.

You may use `db.Table` to begin a query for a table. It returns a `*db.Query`, so you may chain clauses onto the query before you run it with a method like `Get`. For example, this handler lists the ten most popular published posts:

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

`Get` returns a slice of rows, matching columns to fields by name, as [mapping rows to structs](database.md#mapping-rows-to-structs) describes.

A query is an ordinary Go value. Each clause method returns a new query and leaves the original unchanged, so you may store a query, pass it to a function, and run it more than once. Nothing reaches the database until you call a method that takes a context (`Get`, `Count`, or `Update`). In a handler, pass the request `r`. In a job, a command, or a function of your own, pass the `context.Context` it receives. The query runs on the database the context carries, and joins any [transaction](#connections-and-transactions) the context is in:

```go
published := db.Table("posts").WhereNotNull("published_at")

total, err := published.Count(ctx)
if err != nil {
	return err
}

posts, err := published.OrderByDesc("votes").Limit(20).Get[Post](ctx)
```

<a name="running-queries"></a>
## Running queries

<a name="retrieving-rows"></a>
### Retrieving rows

Each of these methods runs the query and scans what it reads into the type you name in brackets:

| Method | Returns |
| --- | --- |
| `Get[T](ctx)` | Every row, as `[]T` |
| `First[T](ctx)` | The first row, as `T`. No row is a `*db.NotFoundError` |
| `Find[T](ctx, id)` | The row whose `id` column equals `id`, as `T`. No row is a `*db.NotFoundError` |
| `Sole[T](ctx)` | The only matching row, as `T`. No row is a `*db.NotFoundError`, and several are a `*db.MultipleRowsError` |
| `Value[V](ctx, column)` | One column of the first row. No row is a `*db.NotFoundError` |
| `Pluck[V](ctx, column)` | One column of every row, as `[]V` |
| `Exists(ctx)` | Whether any row matches |

For example, you might read a user's email address, or the titles of the featured posts:

```go
email, err := db.Table("users").WhereEq("name", "Taylor").Value[string](ctx, "email")

titles, err := db.Table("posts").WhereEq("featured", true).Pluck[string](ctx, "title")
```

For a column that may be `NULL`, read a pointer like `Value[*string]`, which is `nil` for `NULL`. (When scanning into an existing pointer, `GetInto`, `FirstInto`, `FindInto`, and `SoleInto` accept a pointer destination.)

A `*db.NotFoundError` responds with a `404`, so a handler that shows one record passes the error to `web.Fail` and needs no check of its own. Pass `Find` an integer from `r.PathInt` rather than the string from `r.PathValue`, because PostgreSQL rejects non-numeric text like `hello` for an integer column, and the request fails with a `500` instead of a `404`:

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
### Aggregates

`Count` and `CountDistinct` return an `int`. `Sum`, `Avg`, `Min`, and `Max` return the column's aggregate as the type in brackets:

```go
users, err := db.Table("users").Count(ctx)

votes, err := db.Table("posts").WhereEq("user_id", 42).Sum[int64](ctx, "votes")

rating, err := db.Table("reviews").Avg[*float64](ctx, "stars")

buyers, err := db.Table("orders").WhereMonth("created_at", "=", 11).CountDistinct(ctx, "user_id")
```

When no row matches, `Sum` returns `0`, but `Avg`, `Min`, and `Max` read `NULL`. If the query might match no rows, read a pointer from those methods (for example, `Max[*int64]`), which is `nil` for `NULL`.

Sum a `decimal` column, such as an order's total, into a [`numeric.Decimal`](database.md#dates-times-and-decimals), which keeps every digit that a `float64` would round:

```go
import "go.laravel.com/numeric"

revenue, err := db.Table("orders").WhereEq("status", "paid").Sum[numeric.Decimal](ctx, "total")
```

<a name="chunking-and-streaming"></a>
### Chunking and streaming

When you need to work through thousands of rows, you don't want them all in memory at once. `ChunkByID` returns an iterator over pages of rows ordered by a unique, non-null key, such as an integer, UUID, ULID, or string. Each page starts after the last key of the previous one, so the loop may update or delete the rows it reads. Give the row type in brackets:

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

To walk the keys from highest to lowest, use `ChunkByIDDesc`. `LazyByID` and `LazyByIDDesc` take the same arguments and yield one row at a time, while still querying one page at a time:

```go
for user, err := range db.Table("users").LazyByIDDesc[User](ctx, 500, "id") {
	if err != nil {
		return err
	}

	fmt.Println(user.ID, user.Email)
}
```

`Chunk(ctx, size)` pages with a limit and an offset instead, so the query needs an `OrderBy`. Use it only when the loop doesn't change which rows match. `Cursor` streams every row of one query and holds its connection until the loop ends. Inside a transaction, a query inside a cursor's loop fails with `db.ErrCursorOpen`, so read the rows with `Get` first when the loop needs to write.

<a name="select-statements"></a>
## Select statements

You may not always want to select every column from a database table. Use `Select` to name the columns you need, including optional `as` aliases, and `Distinct` to return only unique rows. Each call to `Select` adds to the columns the query already reads:

```go
type author struct {
	ID     int64
	Author string
}
authors, err := db.Table("users").Select("id", "users.name as author").Get[author](ctx)

roles, err := db.Table("users").Distinct().Pluck[string](ctx, "role")
```

Laravel quotes every name you pass to `Select`, so `Select("count(*)")` reads a column named `count(*)`. To select an expression, use `SelectRaw`:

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

> [!WARNING]
> Although Laravel quotes every table and column name to prevent SQL injection, passing untrusted request input as a column name can still expose columns users shouldn't be able to read or sort by. Always validate user-supplied column names against an explicit allowlist before passing them to a query.

<a name="conditions"></a>
## Conditions

<a name="comparing-columns-and-values"></a>
### Comparing columns and values

Use the operator helper methods for the common comparisons, or `Where` when you want to pass the operator explicitly:

```go
db.Table("users").WhereEq("active", true).WhereGe("votes", 100)

db.Table("users").Where("votes", ">=", 100)
```

| Helper | `Or` helper | Operator | SQL |
| --- | --- | --- | --- |
| `WhereEq(column, value)` | `OrWhereEq` | `=` | `=` |
| `WhereNe(column, value)` | `OrWhereNe` | `<>`, `!=` | `<>` |
| `WhereLt(column, value)` | `OrWhereLt` | `<` | `<` |
| `WhereLe(column, value)` | `OrWhereLe` | `<=` | `<=` |
| `WhereGt(column, value)` | `OrWhereGt` | `>` | `>` |
| `WhereGe(column, value)` | `OrWhereGe` | `>=` | `>=` |
| `Where(column, "like", value)` | `OrWhere` | `like`, `not like` | `like`, `not like` |

A query with any other operator fails when it runs, so an operator from a variable can't inject SQL.

The value of a `Where` is always a bound parameter, so a string there is never read as a column name. To compare two columns of the same row (for example, posts edited after they were created), use `WhereColumn`:

```go
db.Table("posts").WhereColumn("updated_at", ">", "created_at")
```

The `like` operator ignores case on MySQL and SQLite, but not on PostgreSQL, where `T%` doesn't match `taylor`. For a pattern that behaves the same on every database, use `WhereLike`, whose last argument says whether case matters. A search box usually ignores case, while a coupon code may not, so `SUMMER25` and `summer25` are different codes:

```go
db.Table("users").WhereLike("name", "%taylor%", false)
db.Table("coupons").WhereLike("code", "SUMMER%", true)
```

`WhereNotLike` takes the same arguments and keeps the rows that don't match. `OrWhereLike` and `OrWhereNotLike` join their conditions with `or`.

For a search box, use `WhereContains` to find the text anywhere in a column, ignoring case. It treats `%` and `_` literally, so a search for `50%` won't match `500`:

```go
db.Table("offers").WhereContains("title", "50%")
```

`WhereNull` checks for `NULL`, and `WhereNotNull` checks for `IS NOT NULL`. Comparing with `nil`, like `Where("deleted_at", "=", nil)`, also writes `is null`:

```go
db.Table("users").WhereNotNull("email_verified_at")
```

In SQL, `Where("team_id", "<>", 2)` leaves out rows where `team_id` is `NULL`. When you want those rows included, use `WhereDistinctFrom`, which treats `NULL` as a value of its own. `WhereNotDistinctFrom` is its opposite, an equality where `NULL` matches `NULL`:

```go
var teamID *int64 // nil for users without a team

db.Table("users").WhereDistinctFrom("team_id", 2)
db.Table("users").WhereNotDistinctFrom("team_id", teamID)
```

For database-specific operators that don't have a method, such as PostgreSQL's regex operator (`~*`), write the condition with [`WhereRaw`](#raw-expressions):

```go
db.Table("users").WhereRaw("email ~* ?", pattern)
```

<a name="combining-conditions"></a>
### Combining conditions

Each `Where` adds a condition joined with `and`, and `OrWhere` adds one joined with `or`. They group the way SQL does, where `and` comes before `or`, so `Where(a).OrWhere(b).Where(c)` evaluates as `a or (b and c)`. To group conditions yourself, pass a function to `WhereGroup`, which wraps the conditions the function adds in parentheses:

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

`OrWhereGroup` joins its group with `or`. When a query has other conditions beside an `OrWhere`, put the `OrWhere` inside a group, so a condition that a shared function adds later still applies to every row.

<a name="lists-and-ranges"></a>
### Lists and ranges

`WhereIn` keeps the rows whose value is in a slice, and `WhereNotIn` keeps the rows whose value isn't. An empty slice matches no rows in `WhereIn`, and every row in `WhereNotIn`:

```go
ids := []int64{3, 7, 42}

db.Table("users").WhereIn("id", ids)
db.Table("posts").WhereNotIn("status", []string{"draft", "archived"})
```

`WhereBetween` keeps the rows whose value is in an inclusive range:

```go
db.Table("users").WhereBetween("votes", 1, 100)
```

<a name="subqueries-and-exists"></a>
### Subqueries and exists

You may pass another query to `WhereIn` and `WhereNotIn` to filter against a subquery's results, or as the value in `Where` to compare with a subquery's single value. Build the subquery with `db.Table`, and leave off the method that runs it:

```go
following := db.Table("follows").Select("followed_id").WhereEq("follower_id", 42)

feed := db.Table("posts").WhereIn("user_id", following)

largest := db.Table("orders").SelectRaw("max(total)")

biggestOrders := db.Table("orders").WhereEq("total", largest)
```

When you want to put a subquery on the left side of a comparison, use `WhereSub`. The subquery refers to the outer query's columns by their table's name, with `WhereColumn`. For example, this query retrieves all users whose plan is named `"Pro"`:

```go
plan := db.Table("plans").Select("name").WhereColumn("plans.id", "=", "users.plan_id")

proUsers := db.Table("users").WhereSub(plan, "=", "Pro")
```

To select a subquery's value as a column, use `SelectSub` with an alias. For example, this query selects each user's name along with their total number of posts as `posts_count`:

```go
posts := db.Table("posts").SelectRaw("count(*)").WhereColumn("posts.user_id", "=", "users.id")

type author struct {
	Name       string
	PostsCount int64
}
authors, err := db.Table("users").Select("name").SelectSub(posts, "posts_count").Get[author](ctx)
```

To sort rows by a subquery's value, use `OrderBySub` or `OrderBySubDesc`. For example, this query lists users by their most recent login, starting with the user who logged in last:

```go
lastLogin := db.Table("logins").
	SelectRaw("max(created_at)").
	WhereColumn("logins.user_id", "=", "users.id")

users := db.Table("users").OrderBySubDesc(lastLogin)
```

`WhereExists` matches rows for which a subquery returns at least one row, and `WhereNotExists` matches the others. For example, this query retrieves every user who has placed at least one order:

```go
orders := db.Table("orders").WhereColumn("orders.user_id", "=", "users.id")

customers := db.Table("users").WhereExists(orders)
```

<a name="json-columns"></a>
### JSON columns

Use `->` in a column name to read inside a JSON column, and `[n]` for an array element. A column with a path works in `Where`, `WhereIn`, `WhereNull`, `Select`, `OrderBy`, `GroupBy`, and the aggregates:

```go
db.Table("users").WhereEq("options->language", "en")
db.Table("users").WhereEq("options->languages[0]", "en")
db.Table("users").WhereEq("options->notifications->mentions", true)
```

Compare with the type the document holds: a number for a JSON number, and a string for a JSON string. On SQLite, `WhereEq("options->size", "3")` doesn't match `{"size": 3}`.

You may also query JSON arrays and object keys. `WhereJSONContains` keeps the rows whose array holds a value, or every value of a slice, and `WhereJSONDoesntContain` keeps the other rows. `WhereJSONContainsKey` keeps the rows whose document has a key, even one that holds `null`, and `WhereJSONDoesntContainKey` keeps the others. `WhereJSONLength` compares an array's length:

```go
db.Table("users").WhereJSONContains("options->languages", "en")
db.Table("users").WhereJSONContains("options->languages", []string{"en", "de"})
db.Table("users").WhereJSONDoesntContainKey("options->theme")
db.Table("users").WhereJSONLength("options->languages", ">", 1)
```

A selected JSON path scans into a `string` when it holds text. To scan the path into a struct field, give it an alias that matches the field:

```go
type userLanguage struct {
	Name     string
	Language string
}
users, err := db.Table("users").Select("name", "options->language as language").Get[userLanguage](ctx)
```

<a name="dates"></a>
### Dates

You may compare part of a date and time column using `WhereDate`, `WhereTime`, `WhereYear`, `WhereMonth`, or `WhereDay`. `WhereDate` and `WhereTime` take text or a `time.Time`:

```go
db.Table("orders").WhereDate("created_at", "=", "2026-10-31")
db.Table("orders").WhereYear("created_at", "=", 2026)
```

These clauses wrap the column in a function, so the database can't use an index on it. On a large table, compare the column with a range instead, like `WhereBetween("created_at", start, end)`.

Many date conditions compare with the current time: overdue invoices or orders placed today, for example. `WherePast` and `WhereFuture` compare a column with now. `WhereToday`, `WhereBeforeToday`, and `WhereAfterToday` compare its date with today's date:

```go
db.Table("invoices").WherePast("due_at").WhereNull("paid_at")
db.Table("orders").WhereToday("created_at")
db.Table("events").WhereAfterToday("starts_at")
```

To include the present, use `WhereNowOrPast`, `WhereNowOrFuture`, `WhereTodayOrBefore`, or `WhereTodayOrAfter`. Rows with a `NULL` value in the date column match none of these conditions.

These conditions read Laravel's clock in UTC from the context when the query runs. When you need "today" in a specific user's timezone, query the range between the start and end of their day instead:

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
### Full-text search

A `like` condition gets slow on large text columns and can't rank its matches. For a search box over articles or posts, use a full-text search instead. A `db.FullText` describes a search that matches rows whose columns contain the search terms as words, not as an exact substring. It runs on PostgreSQL, MySQL, and MariaDB. Filtering by a search with `WhereFullText` doesn't sort the results, so pass the same search to `OrderByRelevance` if you want the most relevant matches first:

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

The columns need a full-text index on exactly the searched columns. Create it in a migration with [`table.FullText`](schema.md#creating-indexes), for example `table.FullText("title", "body")`.

You can customize how the database parses search terms with the `Mode` field of the `db.FullText`, and set PostgreSQL's text search configuration with its `Language` field, which is `english` unless you set another:

```go
search := db.FullText{
	Columns:  []string{"title", "body"},
	Terms:    `"query builder" -legacy`,
	Mode:     db.WebSearch,
	Language: "english",
}
```

| Mode | Database | Description |
| --- | --- | --- |
| `db.NaturalLanguage` | PostgreSQL, MySQL, MariaDB | The default. PostgreSQL matches rows with every word, while MySQL and MariaDB match rows with any of them |
| `db.WebSearch` | PostgreSQL | Search engine syntax: quotes for a phrase, `or`, and `-` to exclude a word |
| `db.Phrase` | PostgreSQL | Match the words next to each other, in order |
| `db.Boolean` | MySQL, MariaDB | Boolean mode: `+` before a required word, `-` before an excluded one, and `*` after a prefix |
| `db.Expanded` | MySQL, MariaDB | Expand the search with words from the best matches |

A query that uses another database's mode fails when it runs. PostgreSQL stems words, so "running" finds "run". MySQL doesn't, so search for `run*` in `db.Boolean` mode to match word beginnings.

MySQL and MariaDB can't search rows that aren't committed yet, and a test's rows never commit, so a test that inserts the rows it searches finds nothing. Insert them in a seeder that the test runs with [`laraveltest.SeedOnce`](testing.md#seeding-the-database), whose rows are committed.

> [!WARNING]
> `db.Boolean` mode fails with a syntax error on ordinary input such as `taylor@example.com` or `C++`. Use it only for terms your application writes. For text from a search box, use the default mode on MySQL, or `db.WebSearch` on PostgreSQL.

<a name="vector-similarity"></a>
### Vector similarity

Vector search finds rows by meaning rather than exact word matches. Store a vector embedding for each row and query for the rows closest to a target embedding. Vector queries run on PostgreSQL with the [pgvector](https://github.com/pgvector/pgvector) extension and on MariaDB 11.7 or later. Create the column with [`table.Vector`](schema.md#vector-columns).

With the [AI SDK](ai.md#querying-embeddings), wrap plain text in `db.Embed` when inserting or updating rows and Laravel generates the embedding automatically before running the query:

```go
err := db.Table("documents").Insert(ctx, db.Values{
	"title":     "Napa Valley Guide",
	"embedding": db.Embed("Napa Valley has great wine."),
})
```

`WhereVectorSimilarTo(column, target, minSimilarity)` filters to rows whose similarity to the target is at least `minSimilarity`, ordering the closest matches first. Cosine similarity ranges from -1 to 1, where vectors pointing in the same direction score 1, perpendicular vectors score 0, and opposite vectors score -1. Passing a plain string generates and caches the search embedding automatically:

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

If you already hold an embedding vector (such as a `db.Vector`, `ai.Embedding`, or `[]float32` read back from another row), pass it directly to `Insert`, `WhereVectorSimilarTo`, or `OrderByVectorDistance` instead:

```go
embedding := db.Vector{0.12, -0.53, 0.88}

documents, err := db.Table("documents").
	WhereVectorSimilarTo("embedding", embedding, 0.4).
	Limit(10).
	Get[Document](ctx)
```

The embedding you search with must have as many dimensions as the column. To find the closest rows however similar they are, such as the five documents nearest to a search phrase or to the document a reader is viewing, use `OrderByVectorDistance("embedding", document.Embedding)` (or pass a plain string) with a limit. A stored vector scans into a `db.Vector` field, which you may pass to either method as it is. To learn more about generating, caching, and querying embeddings, check out the [AI SDK guide](ai.md#querying-embeddings).

<a name="ordering-grouping-limit-and-offset"></a>
## Ordering, grouping, limit, and offset

`OrderBy` sorts query results by a column in ascending order, and `OrderByDesc` sorts in descending order. You may chain several calls to sort by more than one column:

```go
db.Table("users").OrderByDesc("created_at").OrderBy("name")
```

`Latest()` and `Oldest()` sort by `created_at`, newest or oldest first. You may pass another column, such as the date a post was published:

```go
db.Table("logins").Latest().Limit(10)
db.Table("posts").Oldest("published_at")
```

Sort by columns that can't be `NULL`, like `created_at`, because databases don't agree on where `NULL` goes.

To sort rows by a list of values in an order you choose (for example, ticket statuses in the order your support team works through them), use `InOrderOf`. Rows whose value isn't in the list come last:

```go
db.Table("tickets").InOrderOf("status", "escalated", "open", "pending").OrderBy("id")
```

You may use `InRandomOrder` to sort rows in random order. To remove the orderings from a reused query, like a shared feed query, call `Reorder`, and the `OrderBy` calls after it start a new ordering:

```go
quote, err := db.Table("quotes").InRandomOrder().Value[string](ctx, "body")

newest := db.Table("posts").Latest()
byTitle := newest.Reorder().OrderBy("title")
```

To sort in a direction from the request (like `?direction=desc`), parse it with `db.ParseDirection` and pass it to `OrderByDirection`. It accepts `asc` and `desc` in any case, and anything else is an error that responds with a `400`:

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

The `GroupBy` and `Having` methods group query results and filter the resulting groups. Repeat the aggregate expression in `Having` rather than referencing its alias, because PostgreSQL doesn't allow column aliases in `having` clauses. `OrHaving` joins a condition with `or`, and `HavingRaw` takes any other expression:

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

You may use `Limit` and `Offset` to restrict how many rows are returned or skip a given number of rows. The `ForPage(page, perPage)` method sets both at once using 1-based page numbers:

```go
db.Table("users").OrderBy("id").ForPage(3, 15) // limit 15 offset 30
```

A page that lists posts often shows each post's newest comments. `Limit(3)` would give you three comments in all, so add `LimitPer("post_id")` to apply the limit to each post's comments instead. When you load comments through a model relationship, a [constrained eager load](model-relationships.md#constraining-eager-loads) with a limit does this for you:

```go
newest := db.Table("comments").
	WhereIn("post_id", postIDs).
	Latest().
	Limit(3).
	LimitPer("post_id")
```

To read the current page from the request and generate pagination links automatically, use `Paginate` instead. To learn more, check out the [pagination](pagination.md) guide.

If you reuse a paged query for an export, call `WithoutLimit` to remove the row limit and `Offset(0)` to start at the first row. The original query still returns the requested page:

```go
page := db.Table("users").OrderBy("id").ForPage(3, 15)
allUsers := page.WithoutLimit().Offset(0)
```

<a name="conditional-clauses"></a>
## Conditional clauses

On a search page, visitors may fill in any combination of filters. `WhereContainsIf` and `WhereEqIf` apply their clauses only when the first argument is true.

For example, pass the `Present` field of a [`validation.Sometimes`](validation.md#fields-a-request-may-leave-out) value to distinguish `?votes=0` from a missing filter. The first finds posts without votes, while omitting `votes` lists posts with any number of votes:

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

If the author dropdown uses `0` for all authors, use `WhereEqIf(authorID != 0, "user_id", authorID)`. To apply several clauses together, use [`When`](models.md#scopes).

When several queries share the same constraints, extract them into a function that accepts and returns a `*db.Query`, and apply it with `Scope`:

```go
func published(q *db.Query) *db.Query {
	return q.WhereEq("status", "published").WhereNotNull("published_at")
}

posts := db.Table("posts").Scope(published).Latest("published_at").Limit(10)
count, err := db.Table("posts").Scope(published).WhereEq("user_id", 42).Count(ctx)
```

<a name="joins"></a>
## Joins

You may join other tables to your query using `Join`, `LeftJoin`, and `RightJoin`. Each method accepts a table name, which may have an alias, and two columns to compare with an operator. In a joined query, name each column with its table (for example, `o.id`) and scan a left join's columns into pointer fields, because they're `NULL` when no row matches:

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

When a join needs more than one condition, like matching only approved refunds, use `JoinOn`, `LeftJoinOn`, or `RightJoinOn`. The function you pass adds the join's conditions, with `WhereColumn` for columns and the other `Where` methods for values:

```go
refunds := db.Table("orders as o").
	LeftJoinOn("refunds as r", func(q *db.Query) *db.Query {
		return q.WhereColumn("r.order_id", "=", "o.id").WhereEq("r.status", "approved")
	}).
	Select("o.id", "r.amount as refunded")
```

For a Cartesian product with no join condition, use `CrossJoin`:

```go
variants := db.Table("sizes").CrossJoin("colors")
```

You may also join against a subquery with `JoinSub` or `LeftJoinSub`, giving it an alias. For example, this query joins each user with the timestamp of their most recent post:

```go
latest := db.Table("posts").
	Select("user_id").
	SelectRaw("max(created_at) as last_posted_at").
	GroupBy("user_id")

authors := db.Table("users").
	JoinSub(latest, "latest", "latest.user_id", "=", "users.id").
	Select("users.name", "latest.last_posted_at")
```

You may also pass a subquery and an alias to `db.TableSub` to query directly from a derived table, for example to find the customers who have spent more than 1,000 in total:

```go
totals := db.Table("orders").Select("user_id").SelectRaw("sum(total) as spent").GroupBy("user_id")

bigSpenders, err := db.TableSub(totals, "totals").WhereGt("spent", 1000).Pluck[int64](ctx, "user_id")
```

<a name="unions"></a>
## Unions

You may combine the results of two or more queries using `Union`, which removes duplicate rows, or `UnionAll`, which keeps all rows. The queries must select the same number of columns. The first query's order, limit, and offset apply to the combined result set, and `Count`, `Exists`, and the [paginators](pagination.md) count the combined rows:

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
## Raw expressions

Sometimes you may need to insert a SQL expression that the query builder doesn't directly model, such as a window function or custom arithmetic. The raw methods embed your SQL in the query, and bind a value for each `?`, as a [raw query](database.md#binding-values) does. To bind a list, pass it with [`db.In`](database.md#binding-values):

| Method | Adds |
| --- | --- |
| `SelectRaw(sql, args...)` | A selected column |
| `WhereRaw(sql, args...)`, `OrWhereRaw(sql, args...)` | A condition, in parentheses |
| `HavingRaw(sql, args...)` | A condition on the groups |
| `OrderByRaw(sql, args...)` | An ordering |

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

To use an expression where a value goes (for example, posts with more than twice as many votes as downvotes), wrap it in `db.Raw`. A `db.Raw` works as the value in `Where`, an insert, or an update:

```go
db.Table("posts").WhereGt("votes", db.Raw("downvotes * ?", 2))
```

> [!WARNING]
> Laravel embeds a raw expression's SQL in the query verbatim. Pass input as an argument for a `?`, and never build the SQL string from user input.

<a name="inserts"></a>
## Inserts

The write methods below operate directly on database tables via `db.Table`. If you're working with models, use [`model.Create`](models.md#creating-models) instead, so Laravel sets the model's timestamps for you. The query builder doesn't set timestamp columns like `created_at`, so include them yourself.

Use `Insert` with a `db.Values` map from column names to values to insert a new row into a table:

```go
err := db.Table("users").Insert(ctx, db.Values{
	"name":  "Taylor",
	"email": "taylor@example.com",
	"votes": 0,
})
```

To insert multiple rows in a single statement, pass several `db.Values` that all specify the same columns. When the rows come from a slice, pass it with `...`:

```go
emails := []string{"taylor@example.com", "abigail@example.com", "jess@example.com"}

rows := make([]db.Values, len(emails))
for i, email := range emails {
	rows[i] = db.Values{"email": email, "subscribed": true}
}

err := db.Table("subscribers").Insert(ctx, rows...)
```

Because each value is sent as a bound parameter, very large batch inserts can hit your database's parameter limit. For large imports, split the rows into chunks with `slices.Chunk(rows, 1000)` and run a separate `Insert` for each chunk.

If the table has an auto-incrementing ID, use `InsertGetID` to insert a row and retrieve its generated `id`, for example to redirect to the new row's page. On MySQL and MariaDB, `id` must be the table's auto-increment column:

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

In your application, [validate](validation.md) the input before you insert it.

To silently skip rows that would violate a unique index, use `InsertOrIgnore`. It returns how many rows it inserted:

```go
inserted, err := db.Table("users").InsertOrIgnore(ctx,
	db.Values{"id": 1, "email": "taylor@example.com"},
	db.Values{"id": 2, "email": "abigail@example.com"},
)
```

> [!WARNING]
> `InsertOrIgnore` may also hide errors other than duplicates. For example, MySQL and MariaDB may shorten a string that's too long for its column and insert the row anyway. Use `Insert` when invalid data must return an error.

To insert rows directly from the results of another query, use `InsertUsing`. It fills the columns you name in the same order as the subquery's selected columns, and returns how many rows it inserted:

```go
inactive := db.Table("users").Select("id", "email").WhereEq("active", false)

archived, err := db.Table("archived_users").InsertUsing(ctx, []string{"user_id", "email"}, inactive)
```

<a name="upserts"></a>
### Upserts

The `Upsert` method inserts rows that don't exist yet and updates matching rows that already do. The first argument after the context provides the rows to insert, the second lists the unique columns that identify existing records, and the third lists the columns to update when a matching row is found:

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

The identifying columns must have a unique index. Pass `nil` as the last argument to update every column that isn't one of them.

When you need to compute updated values from the existing row rather than replacing them outright, use `UpsertSet`, which takes the values to set instead of a list of columns, and reference the incoming values with `db.Excluded(column)`. Qualify existing columns with the table name so PostgreSQL can distinguish them from incoming values. For example, this upsert increments a page's view count when the path already exists:

```go
_, err := db.Table("page_views").UpsertSet(ctx,
	[]db.Values{{"path": "/", "views": 1}},
	[]string{"path"},
	db.Values{"views": db.Raw("page_views.views + ?", db.Excluded("views"))},
)
```

<a name="updates"></a>
## Updates

Use `Update` with `db.Values` to modify rows matching your query constraints. It returns the number of matched rows, and each value may be a Go value, a `db.Raw` expression, or a [`validation.Sometimes`](validation.md#fields-a-request-may-leave-out) field (which writes the value when present and omits the column when absent):

```go
_, err := db.Table("users").
	WhereEq("id", 1).
	Update(ctx, db.Values{"votes": db.Raw("votes + ?", 1), "name": "Taylor"})
```

For updating numeric columns such as counters or balances, the query builder provides `Increment` and `Decrement`. For money and other exact amounts, pass a `numeric.Decimal`:

```go
_, err := db.Table("users").WhereEq("id", 1).Increment(ctx, "votes", 5)

_, err = db.Table("accounts").WhereEq("id", 42).Decrement(ctx, "balance", numeric.MustParse("25.00"))
```

To update a single field inside a JSON column without overwriting the rest of the document, use `->` syntax in the column key:

```go
_, err := db.Table("users").WhereEq("id", 1).Update(ctx, db.Values{"options->theme": "dark"})
```

Table-level updates and deletes can't include joins, groups, ordering, or limits, and return an error if they do. If you need to constrain a write using those clauses, filter by a subquery like `WhereIn("id", db.Table(...))` instead.

<a name="update-or-insert"></a>
### Update or insert

If you want to update an existing record or insert it if no matching record exists, use `UpdateOrInsert`. The first `db.Values` argument defines the attributes used to locate an existing row, and the second provides the values to update or insert:

```go
err := db.Table("users").UpdateOrInsert(ctx,
	db.Values{"email": "taylor@example.com"},
	db.Values{"name": "Taylor", "votes": 2},
)
```

Because `UpdateOrInsert` checks for a matching row before writing, two concurrent requests may both insert. Prefer [`Upsert`](#upserts) when you need atomic conflict handling.

<a name="updating-from-another-source"></a>
### Updating from another source

Sometimes each row needs a different new value, and those values come from another table or query. For example, a store that processes a day of returns at once needs to add a different quantity to each product's stock. Use `UpdateFrom` to update every product in one statement. Pass it the source of the values, a function that pairs its rows with the table's rows, and the values to set:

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

The source may be a query, whose rows you read under its table's name or alias, or the name of a table. Products without a matching row keep their stock. Because the statement reads two sources, qualify each column you read with its table, as in `products.stock`. The source should have at most one row for each row you update, so group it first when it could have more. Model queries provide `UpdateFrom` too, and it sets the model's `updated_at` column.

If the new values are already in your application, such as the counts from a warehouse scan, you may pass them as a `db.Raw` source instead. On PostgreSQL, `unnest` turns slices into rows:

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
## Deletes

Use `Delete` to remove rows matching your query constraints. It returns the number of deleted rows. To remove every row from a table and reset its auto-increment counter, call `Truncate`:

```go
_, err := db.Table("users").WhereLt("votes", 10).Delete(ctx)

err = db.Table("sessions").Truncate(ctx)
```

On PostgreSQL and MySQL, `Truncate` fails on a table that another table's foreign key refers to, so empty such a table with `Delete` instead.

<a name="connections-and-transactions"></a>
## Connections and transactions

Queries run against your default database connection unless the context selects another configured connection. Use `db.Connection` to get a context whose queries run on a connection by name:

```go
reporting := db.Connection(ctx, "reporting")

signups, err := db.Table("events").WhereEq("kind", "signup").Count(reporting)
```

Inside a `db.Transaction` function, every query you run with the function's context runs within the transaction, so all statements commit or roll back together:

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

When a connection is configured with [read and write connections](database.md#read-and-write-connections), read queries use a replica automatically. To force a specific query to read from the writer instead, for example when reading a row another request recently wrote, pass `db.Writer(r)` as its context:

```go
order, err := db.Table("orders").Find[Order](db.Writer(r), id)
```

<a name="pessimistic-locking"></a>
### Pessimistic locking

When two concurrent requests read and update the same row, like an account balance, one write can silently overwrite the other. Inside a transaction, you can prevent race conditions with `LockForUpdate`, which blocks other transactions from changing or locking the selected rows until your transaction ends, or `SharedLock`, which allows other reads while preventing changes:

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

Locking queries always run against the writer. SQLite doesn't support row-level locks, so both methods do nothing there, but because it permits only one writer at a time, you can safely retry contested transactions with [`db.TransactionWithAttempts`](database.md#handling-deadlocks).

<a name="skipping-or-failing-on-locked-rows"></a>
#### Skipping or failing on locked rows

By default, a locking query waits until conflicting locks are released. Call `SkipLocked` to omit rows locked by other transactions, which is useful when multiple workers claim jobs from a shared table, or `NoWait` to fail immediately when a row is locked. For that error, `db.FailureOf` returns `db.LockTimeout`. Both methods lock the rows for update when the query has no lock of its own. On MySQL, both methods require MySQL 8.0 or later, and on MariaDB, they require MariaDB 10.6 or later:

```go
id, err := db.Table("exports").
	WhereNull("started_at").
	OrderBy("id").
	SkipLocked().
	Value[int64](ctx, "id")
```

<a name="locking-specific-tables"></a>
#### Locking specific tables

When a query joins other tables, a lock covers the rows of every table it reads. If you only intend to change one of them, call `LockOnly` with that table's name or alias, so other transactions may still lock the rest. For example, this query locks an order but not its customer. On MySQL, `LockOnly` requires MySQL 8.0 or later, and MariaDB locks the rows of every table regardless:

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
#### Non-key updates

On PostgreSQL, `LockForUpdate` also makes other transactions wait before they insert a row whose foreign key references the locked row, such as a new order for a locked customer. If you won't change the locked row's key or delete the row, use `LockForNoKeyUpdate` to let those inserts through. MySQL and MariaDB have no such lock, so there it works like `LockForUpdate`:

```go
credit, err := db.Table("customers").
	WhereEq("id", 7).
	LockForNoKeyUpdate().
	Value[int64](ctx, "credit")
```

<a name="debugging"></a>
## Debugging

To inspect the SQL and bound values a query will send to the database without running it, call `ToSQL`:

```go
sql, args, err := db.Table("users").WhereGt("votes", 100).ToSQL(ctx)

// On PostgreSQL, sql is: select * from "users" where "votes" > $1
// and args is []any{100}.
```

To see every query your application runs, set `LOG_LEVEL` to `debug`. To act on each query, for example to report slow queries, register a [query listener](database.md#listening-for-queries).
