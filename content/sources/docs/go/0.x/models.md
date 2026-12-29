# Database: Models

- [Introduction](#introduction)
- [Declaring models](#declaring-models)
    - [Table and column names](#table-and-column-names)
    - [Primary keys](#primary-keys)
    - [Defining fields](#defining-fields)
    - [Database defaults](#database-defaults)
    - [Timestamps](#timestamps)
    - [Enum columns](#enum-columns)
    - [JSON columns](#json-columns)
    - [Values over several columns](#values-over-several-columns)
- [Retrieving models](#retrieving-models)
    - [Filtering models](#filtering-models)
    - [Aggregates](#aggregates)
    - [Comparing with subqueries](#comparing-with-subqueries)
    - [Paginating results](#paginating-results)
    - [Scopes](#scopes)
    - [Chunking and streaming](#chunking-and-streaming)
    - [Ordering results](#ordering-results)
    - [Comparing models](#comparing-models)
- [Finding a model from a route](#finding-a-model-from-a-route)
    - [Customizing the key](#customizing-the-key)
    - [Nested models](#nested-models)
- [Creating models](#creating-models)
    - [Taking values from a form](#taking-values-from-a-form)
    - [Creating many models](#creating-many-models)
    - [Finding or creating models](#finding-or-creating-models)
    - [Upserts](#upserts)
    - [Replicating models](#replicating-models)
- [Updating models](#updating-models)
    - [Updating only the fields a request sends](#updating-only-the-fields-a-request-sends)
    - [Saving every column](#saving-every-column)
    - [Incrementing a column](#incrementing-a-column)
    - [Updating many rows](#updating-many-rows)
    - [Reloading from the database](#reloading-from-the-database)
- [Deleting models](#deleting-models)
- [Models in transactions](#models-in-transactions)
- [Serializing models](#serializing-models)
- [Hooks](#hooks)
- [Events](#events)
    - [Muting events](#muting-events)
    - [Which writes run hooks and events](#which-writes-run-hooks-and-events)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Laravel includes a built-in object-relational mapper (ORM) for working with your database using plain Go structs. Each database table has a corresponding model that lets you query, insert, update, and delete records cleanly without writing boilerplate SQL.

A model is a Go struct that represents a row in a database table. Embed `model.Model` so Laravel tracks which connection returned the row and which [relationships](model-relationships.md#reading-loaded-relationships) you've loaded. You define the columns yourself, including the primary key and timestamps.

Before getting started, [configure your database](database.md#configuration) and create the model's table with a [migration](migrations.md). Models live in your application's `models` package, one file per model, alongside the included `User` model:

```go
// models/post.go
package models

import (
	"time"

	"go.laravel.com/model"
)

type Post struct {
	model.Model

	ID          int64      `json:"id"`
	UserID      int64      `json:"user_id"`
	Title       string     `json:"title"`
	Body        *string    `json:"body"`
	Votes       int64      `json:"votes" db:",default"`
	PublishedAt *time.Time `json:"published_at"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`

	User *User `json:"user,omitzero" model:"belongs_to"`
}
```

Nullable columns use pointers (`*string`, `*time.Time`), which Go reads as `nil` for `NULL`. The `db:",default"` tag marks a column with a [database default](#database-defaults), allowing you to omit it when creating a record and receive the database-assigned value back. The `User` field is not a database column; it defines a [relationship](model-relationships.md#belongs-to) to the user who authored the post.

You can query a model directly from a route handler. Every `model` function takes a `context.Context` carrying your application's database connection, and `*web.Request` implements `context.Context`:

```go
package posts

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	posts, err := model.Query[models.Post]().
		WhereGt("votes", 100).
		WhereNotNull("published_at").
		Latest("published_at").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Index", inertia.Props{"posts": posts})
}
```

`Get` returns a `[]models.Post`. When no rows match, it returns an empty slice rather than `nil`, so JSON responses serialize as `[]` instead of `null`.

<a name="declaring-models"></a>
## Declaring models

Declare an `ID` field and a field for each additional [column](#defining-fields). Each field's Go type determines how Laravel reads and writes the column. The embedded `model.Model` adds no database columns or JSON fields.

You may also query and save a struct without `model.Model`. In that case, Laravel can only tell a relationship was loaded when its field is non-nil, and `model.Is` compares primary keys alone.

Models serialize to JSON using standard `json` struct tags. To control which fields appear in JSON and Inertia responses, check out [Serializing models](#serializing-models).

<a name="table-and-column-names"></a>
### Table and column names

Laravel infers table and column names by convention, so most models require no overrides:

| Convention | Rule | Override |
| --- | --- | --- |
| Table | The struct's name in snake case, made plural: `BlogPost` is `blog_posts`, and `Category` is `categories` | Implement `TableName() string` |
| Column | The field's name in snake case: `UserID` is `user_id`, `PublishedAt` is `published_at`, and `GitHubToken` is `git_hub_token` | `db:"is_admin"` tag on the field |
| Non-column field | Ignored by the ORM | `db:"-"`, or a `model` tag for a [relationship](model-relationships.md) |

```go
type Person struct {
	model.Model

	ID    int64  `json:"id"`
	Admin bool   `json:"admin" db:"is_admin"`
	Notes string `json:"-" db:"-"`
}

func (Person) TableName() string {
	return "members"
}
```

<a name="primary-keys"></a>
### Primary keys

Laravel determines how new primary keys are generated from the `ID` field's type and `db` tag. Most tables use an auto-incrementing `int64` key assigned by the database:

| Key field | New keys |
| --- | --- |
| `int64`, `int32`, and other integer types | Assigned by the database (for example, the auto-incrementing column created by `table.ID()`) |
| `uuid.UUID` | `Create`, `FirstOrCreate`, `InsertMany`, and `Upsert` generate a time-ordered version 7 UUID when zero (tag `db:",default"` to let the database assign one instead) |
| `string` tagged `db:",uuid"` | Generates a version 7 UUID string when empty |
| `string` tagged `db:",ulid"` | Generates a 26-character ULID string when empty |
| Plain `string` or custom type | Must be provided explicitly when creating the model |

If you set a `uuid.UUID`, `db:",uuid"`, or `db:",ulid"` key yourself before creating the model, Laravel preserves your value. A custom key type that implements `encoding.TextUnmarshaler` (like `uuid.UUID`) lets [`model.FromRoute`](#finding-a-model-from-a-route) parse it from route parameters.

<a name="defining-fields"></a>
### Defining fields

Use pointers (`*T`) for nullable columns, and tag columns that have a database default value with `db:",default"` so you can omit them when creating records.

For example, an `Invoice` model might combine numbers, exact decimals, calendar dates, IP addresses, and timestamps:

```go
// models/invoice.go
package models

import (
	"net/netip"
	"time"
	"uuid"

	"go.laravel.com/date"
	"go.laravel.com/model"
	"go.laravel.com/numeric"
)

type Invoice struct {
	model.Model

	ID         uuid.UUID       `json:"id"`
	Number     string          `json:"number"`
	Subtotal   numeric.Decimal `json:"subtotal"`
	Paid       bool            `json:"paid" db:",default"`
	DueOn      *date.Date      `json:"due_on"`
	BilledFrom *netip.Addr     `json:"billed_from"`
	CreatedAt  time.Time       `json:"created_at"`
	UpdatedAt  time.Time       `json:"updated_at"`
}
```

Laravel supports the following field types out of the box (any of them may be a pointer `*T` for nullable columns):

| Go type | Import | Column kind |
| --- | --- | --- |
| `int64`, `int32`, and other integer types | Built-in | Signed and unsigned integers |
| `float32`, `float64` | Built-in | Floating-point numbers |
| `numeric.Decimal` | `go.laravel.com/numeric` | Exact [decimals](database.md#dates-times-and-decimals) (money, rates) |
| `bool` | Built-in | Booleans |
| `string`, or a custom string type | Built-in | Text / `VARCHAR`, and [enum columns](#enum-columns) |
| `[]byte` | Built-in | Binary / `BLOB` / `BYTEA` |
| `time.Time` | `time` | Timestamps (`TIMESTAMPTZ` / `TIMESTAMP`) |
| `date.Date` | `go.laravel.com/date` | Calendar dates |
| `uuid.UUID` | `uuid` | [UUIDs](database.md#enums-uuids-and-ip-addresses) |
| `netip.Addr` | `net/netip` | [IP addresses](database.md#enums-uuids-and-ip-addresses) |
| `db.JSON[T]` | `go.laravel.com/db` | [JSON columns](#json-columns) |
| `db.Vector` | `go.laravel.com/db` | Vector embeddings (`pgvector` / MariaDB) |
| `crypt.Encrypted[T]` | `go.laravel.com/crypt` | [Encrypted columns](encryption.md#encrypting-model-columns) |

Custom types that implement `driver.Valuer` and `sql.Scanner` also work directly as model fields. When several models share columns such as `CreatedAt` and `UpdatedAt`, you may group them into an embedded struct; its fields map to columns as if declared directly on the model.

<a name="database-defaults"></a>
### Database defaults

By default, `model.Create` writes every column, including fields left at their zero value. When a column has a database default (like a `status` column defaulting to `'draft'`), writing Go's zero value would overwrite the default with `""`.

Tag those fields with `db:",default"`. When a tagged field holds its zero value, `model.Create` omits the column from the `INSERT` so the database default applies, then reads the stored value back into the struct:

```go
type Order struct {
	model.Model

	ID        int64     `json:"id"`
	Status    string    `json:"status" db:",default"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}
```

Setting the field explicitly (`Order{Status: "paid"}`) writes your value instead. You may combine `default` with a custom column name, as in `db:"state,default"`.

Because Go cannot distinguish an explicit zero value from an omitted field, use a pointer when you need to write a zero value to a defaulted column (for example, `Active *bool` when `active` defaults to `true`): `nil` uses the database default, while a pointer to `false` writes `false`.

<a name="timestamps"></a>
### Timestamps

If your model defines `CreatedAt` and `UpdatedAt` fields (as `time.Time` or `*time.Time` to match [`table.Timestamps()`](schema.md#column-types)), Laravel populates both automatically on `model.Create` and refreshes `UpdatedAt` on every update. If you explicitly set a timestamp before creating a model, Laravel preserves your value, which is useful when importing historical records.

Model query methods (`Update`, `Increment`, and `Decrement`) also maintain `updated_at`. Raw [`db.Table`](queries.md) queries do not set timestamps automatically, so supply them explicitly when needed.

<a name="enum-columns"></a>
### Enum columns

To store an enum in a text column, define a string type with constants for each variant. Named string types read and write directly as text without extra methods:

```go
// models/customer.go
package models

import "go.laravel.com/model"

type Plan string

const (
	Free Plan = "free"
	Pro  Plan = "pro"
)

type Customer struct {
	model.Model

	ID    int64  `json:"id"`
	Email string `json:"email"`
	Plan  Plan   `json:"plan"`
}
```

Enum fields work directly with queries and writes, like `WhereEq("plan", models.Pro)` and `db.Values{"plan": models.Pro}`. To store a structured value that carries additional fields, use a [JSON column](#json-columns) instead.

<a name="json-columns"></a>
### JSON columns

When a column stores structured JSON data, such as user preferences or integration settings, define a struct for the shape and wrap it in [`db.JSON[T]`](database.md#json-columns-and-types-of-your-own). Back the column with `table.JSON` or `table.JSONB` in your migration:

```go
// models/user.go
type Preferences struct {
	Theme         string `json:"theme"`
	Notifications bool   `json:"notifications"`
}

type User struct {
	model.Model

	ID          int64                `json:"id"`
	Email       string               `json:"email"`
	Preferences db.JSON[Preferences] `json:"preferences"`
}
```

`model.Create` serializes the value as JSON, and reading the model decodes it into `user.Preferences.V`. In `model.Update`, `model.Query[T]().Update`, `model.FirstOrCreate`, and `model.UpdateOrCreate`, you can pass the wrapped value (or a pointer to one, or a `validation.Sometimes` field) directly in `db.Values` without wrapping it in `db.NewJSON`. To update a single nested key in place without replacing the entire JSON document, use arrow notation (`column->key`) in [`model.Update`](#updating-models). Calling `model.Update` writes the change in SQL and reloads the column on the struct, while calling `Update` on a query updates all matching rows in a single statement:

```go
err := model.Update(r, &user, db.Values{"preferences->theme": "dark"})

_, err = model.Query[models.User]().
	WhereEq("id", user.ID).
	Update(r, db.Values{"preferences->notifications": false})
```

You can also filter models by JSON keys using the same arrow notation:

```go
darkModeUsers, err := model.Query[models.User]().
	WhereEq("preferences->theme", "dark").
	Get(r)
```

To learn more about JSON path expressions, `WhereJSONContains`, and `WhereJSONLength`, check out the [query builder's JSON columns section](queries.md#json-columns).

<a name="values-over-several-columns"></a>
### Values over several columns

When a value spans multiple columns (like a price with an amount and currency that you want to sum and index separately), define a struct holding those columns and tag the model field with `db:",embed"`:

```go
// models/order.go
type Money struct {
	Amount   int64  `json:"amount"`
	Currency string `json:"currency"`
}

type Order struct {
	model.Model

	ID       int64 `json:"id"`
	Total    Money `json:"total" db:",embed"`
	Refunded Money `json:"refunded" db:"refund,embed"`
}
```

By default, Laravel prefixes each embedded column with the model field's column name, so `Total` maps to `total_amount` and `total_currency`, and `Refunded` (tagged `db:"refund,embed"`) maps to `refund_amount` and `refund_currency`. To use the embedded struct's column names without a prefix, embed it anonymously (`struct { ID int64; Money }`).

Passing a `Money` value populates all of its underlying columns across `model.Create`, `model.Update`, and `WhereEq`, while individual sub-columns can be filtered, ordered, or plucked directly by name:

```go
order := models.Order{Total: models.Money{Amount: 1500, Currency: "USD"}}
err := model.Create(r, &order)

err = model.Update(r, &order, db.Values{"refund": models.Money{Amount: 500, Currency: "USD"}})

matching, err := model.Query[models.Order]().WhereEq("total", order.Total).Get(r)
large, err := model.Query[models.Order]().WhereGt("total_amount", 1000).Get(r)
```

JSON serialization represents embedded fields as nested objects (`"total": {"amount": 1500, "currency": "USD"}`). The `db:",embed"` tag works with [`db.Table`](queries.md) queries as well.

<a name="retrieving-models"></a>
## Retrieving models

Once you have declared a model and migrated its table, you can retrieve all records from the table using `model.Query` and `Get`:

```go
posts, err := model.Query[models.Post]().Get(r)
```

For filtering, ordering, limits, or [pagination](pagination.md), chain [query builder](queries.md) clauses before calling `Get`:

```go
posts, err := model.Query[models.Post]().
	WhereNotNull("published_at").
	Latest("published_at").
	Limit(10).
	Get(r)
```

To retrieve a single model by its primary key, call `model.Find`. If no row matches, `Find` returns a `*db.NotFoundError`, which `web.Fail` turns into a `404` response automatically:

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.Find[models.Post](r, r.PathValue("post"))
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

When a model's key comes from a route parameter, you will usually use [`model.FromRoute`](#finding-a-model-from-a-route) instead, which also returns a `404` when a parameter fails to parse (like `/posts/hello`). To handle a missing row yourself, check `db.IsNotFound(err)`, which matches both `*db.NotFoundError` and `sql.ErrNoRows`.

To retrieve several models by their IDs in a single query, pass the IDs to `FindMany`. It returns the matching models in the query's order and skips any ID with no row:

```go
posts, err := model.Query[models.Post]().OrderBy("title").FindMany(r, form.PostIDs)
```

To retrieve the first model matching a query, call `First` (returning `*db.NotFoundError` when no row matches). When a query must match exactly one row, call `Sole` instead, which also returns `*db.MultipleRowsError` if more than one row matches:

```go
post, err := model.Query[models.Post]().
	WhereGt("votes", 100).
	Latest("published_at").
	First(r)

post, err = model.Query[models.Post]().WhereEq("slug", slug).Sole(r)
```

To extract the primary keys from a slice of models, pass the slice to `model.Keys`:

```go
users, err := model.Query[models.User]().OrderBy("name").Limit(10).Get(r)
if err != nil {
	return web.Fail(err)
}

posts, err := model.Query[models.Post]().WhereIn("user_id", model.Keys(users)).Get(r)
```

To retrieve a single column without loading full models, call `Pluck` for a slice of values or `Value` for the first matching row's value:

```go
titles, err := model.Query[models.Post]().OrderBy("title").Pluck[string](r, "title")

title, err := model.Query[models.Post]().WhereEq("id", 1).Value[string](r, "title")
```

> [!NOTE]
> Model queries select every column to populate the struct. To include computed values from related rows (for example, each post's comment count), use [`WithCount` and the other relationship aggregates](model-relationships.md#counting-related-models). To select a subset of columns into a custom struct, use [`db.Table`](queries.md#retrieving-rows) instead.

<a name="filtering-models"></a>
### Filtering models

Use the operator helpers (`WhereEq`, `WhereNe`, `WhereLt`, `WhereLe`, `WhereGt`, `WhereGe`) or `Where` with an explicit operator to narrow results. Each clause you chain combines with `AND`:

```go
posts, err := model.Query[models.Post]().
	WhereEq("user_id", user.ID).
	WhereGe("votes", 10).
	WhereNotNull("published_at").
	Get(r)
```

Model queries support the same conditions as the query builder:

| Method | Matches models where the column |
| --- | --- |
| `WhereEq`, `WhereNe`, `WhereLt`, `WhereLe`, `WhereGt`, `WhereGe` | Compares with `value` using `=`, `<>`, `<`, `<=`, `>`, or `>=` |
| `Where(column, operator, value)` | Compares with `value` using `=`, `<>`, `<`, `<=`, `>`, `>=`, `like`, or `not like` |
| `WhereIn(column, values)`, `WhereNotIn` | Is (or isn't) in a slice or [subquery](#comparing-with-subqueries). An empty slice matches no rows in `WhereIn` and every row in `WhereNotIn` |
| `WhereBetween(column, low, high)` | Falls between two values |
| `WhereNull(column)`, `WhereNotNull` | Is (or isn't) `NULL` |
| `WhereLike(column, pattern, caseSensitive)` | Matches a `like` pattern (`OrWhereLike`, `WhereNotLike`, and `OrWhereNotLike` are also available) |
| `WhereColumn(first, operator, second)` | Compares with another column on the same row |
| `WherePast(column)`, `WhereFuture` | Is before (or after) the current time |
| `WhereToday(column)`, `WhereBeforeToday`, `WhereAfterToday` | Falls on, before, or after today in UTC |

Use `OrWhere` (and `OrWhereEq`, `OrWhereGt`, and so on) to join conditions with `OR`, and `WhereGroup` to wrap grouped conditions in parentheses:

```go
posts, err := model.Query[models.Post]().
	WhereNotNull("published_at").
	WhereGroup(func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereGt("votes", 100).OrWhereEq("user_id", user.ID)
	}).
	Get(r)
```

Laravel validates every column name against the model's schema when you build the query and panics immediately on a typo:

```text
model: Post has no column "vots": its columns are id, user_id, title, body, votes, published_at, created_at, updated_at
```

Because an unknown column panics, always validate user-supplied column names (such as sort parameters) against an allow-list before passing them to a query clause.

To filter by a joined table, prefix its columns with the table name. Unprefixed columns refer to the model's table:

```go
posts, err := model.Query[models.Post]().
	Join("users", "users.id", "=", "user_id").
	WhereEq("users.active", true).
	Get(r)
```

For database-specific expressions that aren't covered by query methods, use `WhereRaw` (which skips column validation):

```go
posts, err := model.Query[models.Post]().
	WhereGt("votes", 100).
	WhereRaw("extract(dow from created_at) = ?", 1).
	Get(r)
```

Model queries are immutable values: each clause returns a new builder without modifying the original, so you can store a base query in a variable and derive multiple queries from it.

<a name="aggregates"></a>
### Aggregates

Model queries expose the same aggregate methods as [`db.Table` queries](queries.md#aggregates): `Count`, `CountDistinct`, `Exists`, `Sum`, `Avg`, `Min`, and `Max`. `Sum`, `Avg`, `Min`, and `Max` take their result type as a type argument:

```go
published, err := model.Query[models.Post]().WhereNotNull("published_at").Count(r)

hasDrafts, err := model.Query[models.Post]().WhereNull("published_at").Exists(r)

totalVotes, err := model.Query[models.Post]().Sum[int64](r, "votes")
averageVotes, err := model.Query[models.Post]().Avg[*float64](r, "votes")
topVotes, err := model.Query[models.Post]().Max[*int64](r, "votes")
```

`Sum` returns `0` when no rows match. Because SQL returns `NULL` for `Avg`, `Min`, and `Max` on an empty set, request a pointer type (`*float64` or `*int64`) when the query may match zero rows.

<a name="comparing-with-subqueries"></a>
### Comparing with subqueries

When a filter depends on values from another table or an aggregate across rows, call `Select` on a model query (or a `db.Table` query) and pass it directly to `WhereIn` or `Where` so the database evaluates it as a subquery in a single statement:

```go
banned := model.Query[models.User]().WhereEq("banned", true).Select("id")

posts, err := model.Query[models.Post]().WhereIn("user_id", banned).Get(r)

average := db.Table("posts").SelectRaw("avg(votes)")

popular, err := model.Query[models.Post]().WhereGt("votes", average).Get(r)
```

`Select` validates its column names against the model's fields just like every other clause.

<a name="paginating-results"></a>
### Paginating results

For long lists of models, replace `Get` with `Paginate` to return one page of records along with pagination metadata. `r.Page` reads the current page number from the request:

```go
posts, err := model.Query[models.Post]().
	WhereNotNull("published_at").
	Latest("published_at").
	Paginate(r, r.Page(15))
```

You may also use `SimplePaginate` for previous and next links without a total row count, or `CursorPaginate` for large datasets. To learn more about rendering pagination links and customizing URLs, check out the [pagination guide](pagination.md).

<a name="scopes"></a>
### Scopes

Scopes let you encapsulate reusable query constraints as plain functions alongside your model and apply them with `Scope`:

```go
// models/post.go
func Popular(q *model.Builder[Post]) *model.Builder[Post] {
	return q.WhereGt("votes", 100)
}

func Published(q *model.Builder[Post]) *model.Builder[Post] {
	return q.WhereNotNull("published_at")
}
```

```go
posts, err := model.Query[models.Post]().
	Scope(models.Popular).
	Scope(models.Published).
	Latest("published_at").
	Get(r)
```

For parameterized scopes, return a scope function:

```go
func By(userID int64) func(*model.Builder[Post]) *model.Builder[Post] {
	return func(q *model.Builder[Post]) *model.Builder[Post] {
		return q.WhereEq("user_id", userID)
	}
}
```

Use [`WhereContainsIf`](queries.md#conditional-clauses) to search titles only when the visitor enters a search term. Laravel treats `%` and `_` as ordinary characters. To apply several clauses together, use `When`:

```go
posts, err := model.Query[models.Post]().
	WhereContainsIf(search != "", "title", search).
	When(publishedOnly, func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereNotNull("published_at").Latest("published_at")
	}).
	Get(r)
```

<a name="chunking-and-streaming"></a>
### Chunking and streaming

When processing thousands of rows in a [console command](console.md) or background job, load records in batches rather than holding the entire table in memory. `ChunkByID` walks the table in pages ordered by primary key, so you can safely update or delete rows while iterating:

```go
func DeleteUnvotedPosts(ctx context.Context) error {
	unvoted := model.Query[models.Post]().WhereEq("votes", 0)

	for posts, err := range unvoted.ChunkByID(ctx, 100) {
		if err != nil {
			return err
		}
		for _, post := range posts {
			if err := model.Delete(ctx, &post); err != nil {
				return err
			}
		}
	}

	return nil
}
```

`LazyByID` fetches the same pages behind the scenes while yielding one model at a time (`for post, err := range unvoted.LazyByID(ctx, 100)`). `ChunkByIDDesc` and `LazyByIDDesc` walk primary keys in descending order.

`Chunk` pages using the query's own `OrderBy` and `OFFSET`, which is useful for read-only passes in a custom order; avoid it when mutating or deleting rows that affect the query's filter or order. `Chunk`, `ChunkByID`, and `LazyByID` all support [eager loading](model-relationships.md#eager-loading).

`Cursor` executes a single query and streams one model at a time without buffering pages. It does not eager-load relationships and holds the database cursor open until iteration finishes, so keep work inside the loop brief.

<a name="ordering-results"></a>
### Ordering results

Use `OrderBy` for ascending order and `OrderByDesc` for descending order. Chained calls break ties in order:

```go
posts, err := model.Query[models.Post]().
	OrderByDesc("votes").
	OrderBy("title").
	Get(r)
```

`Latest()` and `Oldest()` sort by `created_at`, newest or oldest first. To sort by another column, pass its name, as in `Latest("published_at")`:

```go
posts, err := model.Query[models.Post]().Latest().Limit(10).Get(r)
```

To order models by a value from another table (for example, sorting users by their most recent login), pass a scalar [`db.Table`](queries.md) subquery to `OrderBySub` or `OrderBySubDesc`:

```go
lastLogin := db.Table("logins").
	SelectRaw("max(created_at)").
	WhereColumn("logins.user_id", "=", "users.id")

users, err := model.Query[models.User]().OrderBySubDesc(lastLogin).Get(r)
```

To sort by a relationship count, check out [ordering by a relationship count](model-relationships.md#filtering-by-the-number-of-related-models).

To sort rows in a custom domain order rather than alphabetically or numerically (like urgent support tickets before high-priority tickets), use `InOrderOf`. Rows whose value isn't in the list appear last:

```go
// models/ticket.go
package models

import (
	"time"

	"go.laravel.com/model"
)

type Priority string

const (
	Low    Priority = "low"
	Medium Priority = "medium"
	High   Priority = "high"
	Urgent Priority = "urgent"
)

type Ticket struct {
	model.Model

	ID        int64     `json:"id"`
	Priority  Priority  `json:"priority"`
	CreatedAt time.Time `json:"created_at"`
}
```

```go
tickets, err := model.Query[models.Ticket]().
	InOrderOf("priority", models.Urgent, models.High).
	OrderBy("created_at").
	Get(r)
```

This returns urgent tickets first, then high-priority tickets, and then low and medium tickets together, ordered oldest first within each group.

<a name="comparing-models"></a>
### Comparing models

To check whether two model instances represent the same database row (for example, verifying whether a comment's author also wrote the post), pass pointers to `model.Is`:

```go
post, err := model.Query[models.Post]().With("user", "comments.user").Find(r, r.PathValue("post"))
if err != nil {
	return web.Fail(err)
}

for _, comment := range post.Comments {
	fromAuthor := model.Is(comment.User, post.User)
	// ...
}
```

`model.Is` compares the primary keys and the database connections that returned the records. For example, a user from your archive database and a user from your main database may both have an ID of `1`. Laravel treats them as different users. A transaction and its parent connection count as the same connection.

Changing a field such as `Name` doesn't affect the comparison. `model.Is` returns `false` if either pointer is `nil`, either ID is zero, or only one model has a recorded connection. The connection you pass through the context still determines where subsequent queries run.

<a name="finding-a-model-from-a-route"></a>
## Finding a model from a route

`model.FromRoute` uses the snake-case name of the model type as the route parameter. For example, `BlogPost` reads `{blog_post}`. Here's how to load a `Post` from `/posts/{post}`:

```go
// routes/web.go
route.Get("/posts/{post}", posts.Show).Name("posts.show")
```

```go
func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{"post": post})
}
```

If the parameter has another name, pass it explicitly, as in `model.FromRoute[models.Post](r, "article")` for `/articles/{article}`.

`FromRoute` parses the parameter into the type of the model's `ID` field and returns `*db.NotFoundError` (a `404` response) when parsing fails or no row matches. When you already have a typed key (like `post.UserID`), call `model.Find` directly:

```go
author, err := model.Find[models.User](r, post.UserID)
```

<a name="customizing-the-key"></a>
### Customizing the key

If every route for a model should resolve by a column other than `id` (like `slug`), implement `RouteKeyName() string` on the model:

```go
// models/post.go
func (Post) RouteKeyName() string { return "slug" }
```

URL generation respects `RouteKeyName` automatically when you pass the model:

```go
return web.RedirectRoute("posts.show", &post) // /posts/hello-world
```

To bind by another column on a single route while keeping `id` elsewhere, name the column after a colon in the route path:

```go
// routes/web.go
route.Get("/blog/{post:slug}", posts.Show).Name("blog.show")
```

You can also specify the column explicitly with `model.FromRouteBy`, or scope the lookup through a model query (returning `404` for records that don't match the query):

```go
post, err := model.FromRouteBy[models.Post](r, "post", "slug")

post, err = model.Query[models.Post]().Scope(models.Published).FromRoute(r)
```

<a name="nested-models"></a>
### Nested models

For nested routes such as `/users/{user}/posts/{post}`, resolve the child through the parent's [relationship](model-relationships.md#querying-related-models). A request for another user's post returns `404`, and two users can each own a post with the same slug:

```go
func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r)
	if err != nil {
		return web.Fail(err)
	}

	post, err := model.Related[models.Post](&user).FromRoute(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{"user": user, "post": post})
}
```

If `User` has more than one relationship to `Post`, pass the relationship name to `Related`. You may also name the route parameter explicitly. For example, `model.Related[models.Post](&user, "published_posts").FromRoute(r, "article")` looks up `{article}` among the user's published posts.

This works across `belongs_to_many` relationships too (for example, `/teams/{team}/members/{user}`), matching only members of that team.

<a name="creating-models"></a>
## Creating models

`model.Create` inserts a row and populates the struct with its generated primary key, [timestamps](#timestamps), and [database defaults](#database-defaults):

```go
post := models.Post{Title: "My first post", UserID: user.ID}
if err := model.Create(r, &post); err != nil {
	return web.Fail(err)
}

return web.RedirectRoute("posts.show", &post)
```

When an insert violates a unique constraint (like a duplicate email address), `db.IsUniqueViolation(err)` returns `true` so you can return a friendly validation error instead of failing the request.

<a name="taking-values-from-a-form"></a>
### Taking values from a form

When creating models from request input, a client can submit fields your form never rendered. Validate the request into a dedicated form struct and copy only the allowed fields into the model:

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type StorePost struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

func (f *StorePost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Body, rule.Required),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StorePost]()
	if err != nil {
		return web.Fail(err)
	}

	post := models.Post{Title: form.Title, Body: &form.Body}
	if err := model.Create(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", &post)
}
```

Never validate request input directly into a model struct, as that would allow clients to populate sensitive columns such as `votes` or `is_admin`.

<a name="creating-many-models"></a>
### Creating many models

To insert several models in a single transaction, pass a slice to `model.CreateMany`. Each record runs its [hooks](#hooks), dispatches its [events](#events), and receives its generated key; if any insert fails, the transaction rolls back and the slice stays unchanged:

```go
posts := []models.Post{
	{Title: "Release notes", UserID: user.ID},
	{Title: "Upgrade guide", UserID: user.ID},
}
if err := model.CreateMany(r, posts); err != nil {
	return web.Fail(err)
}

// posts[0].ID and posts[1].ID hold the new IDs...
```

For bulk imports or seeders inserting thousands of rows, use `model.InsertMany` instead. It executes multi-row `INSERT` statements without reading generated keys back, and skips [hooks](#hooks) and [events](#events).

To create models through a relationship, check out [creating related models](model-relationships.md#creating-related-models).

<a name="finding-or-creating-models"></a>
### Finding or creating models

To retrieve a record matching a set of attributes or create it if no matching row exists, call `model.FirstOrCreate`. Pass the lookup attributes first and any additional attributes for new rows second (or `nil` if none are needed):

```go
// models/tag.go
type Tag struct {
	model.Model

	ID        int64     `json:"id"`
	Slug      string    `json:"slug"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}
```

```go
tag, _, err := model.FirstOrCreate[models.Tag](r,
	db.Values{"slug": form.Slug},
	db.Values{"name": form.Name},
)
```

`model.UpdateOrCreate` takes the same arguments, updating the existing row with the second set of attributes when a match is found:

```go
tag, _, err := model.UpdateOrCreate[models.Tag](r,
	db.Values{"slug": form.Slug},
	db.Values{"name": form.Name},
)
```

Both functions return a `bool` indicating whether a new row was created:

```go
user, created, err := model.FirstOrCreate[models.User](r,
	db.Values{"email": profile.Email},
	db.Values{"name": profile.Name},
)
if err != nil {
	return web.Fail(err)
}

if created {
	// Queue the welcome email to user.Email...
}
```

Add a unique index on the lookup columns (`slug` or `email`) so concurrent requests can't insert duplicate rows. If another request inserts the row first, Laravel reads that row. On MariaDB, this read can cause the database to roll back the transaction. Use [`db.TransactionWithAttempts`](database.md#handling-deadlocks) to retry the whole transaction.

<a name="upserts"></a>
### Upserts

To insert new rows and update existing ones in a single SQL statement (for example, syncing a product feed), call `model.Upsert` with the models, the unique identifying columns, and the columns to update on conflict:

```go
func ImportProducts(ctx context.Context) error {
	products := []models.Product{
		{SKU: "TSHIRT-M", Name: "T-shirt, medium", Price: 2500},
		{SKU: "TSHIRT-L", Name: "T-shirt, large", Price: 2500},
	}

	_, err := model.Upsert(ctx, products, []string{"sku"}, "name", "price")

	return err
}
```

The identifying columns must have a unique index. On conflict, `Upsert` updates the listed columns alongside `updated_at` (or every non-identifying column except `id` and `created_at` when no update columns are passed). Like `InsertMany`, `Upsert` does not populate generated IDs or run hooks and events.

<a name="replicating-models"></a>
### Replicating models

To copy an existing model into a new row (like creating a billing address from a shipping address), call `model.Replicate`. It returns a copy with zeroed ID, timestamps, and relationships that you can modify and insert with `model.Create`:

```go
billing := model.Replicate(shipping)
billing.Kind = "billing"
billing.Instructions = nil

if err := model.Create(r, &billing); err != nil {
	return web.Fail(err)
}
```

Any field you reset to its zero value (`Instructions = nil`) stores `NULL` or the column's database default when created.

<a name="updating-models"></a>
## Updating models

`model.Update` writes only the columns you specify along with `updated_at`, then reloads the updated fields onto the struct:

```go
package posts

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Update(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdatePost]()
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &post, db.Values{"title": form.Title}); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", &post)
}
```

If `values` is empty (or every [`validation.Sometimes`](#updating-only-the-fields-a-request-sends) entry is absent), `model.Update` skips the query, [`Updating` hook](#hooks), and [`Updated` event](#events). If the row no longer exists, `Update` returns `*db.NotFoundError`.

To update many rows in a single statement, check out [Updating many rows](#updating-many-rows).

<a name="updating-only-the-fields-a-request-sends"></a>
### Updating only the fields a request sends

For `PATCH` requests or partial forms where clients only send the fields they modified, wrap optional fields in [`validation.Sometimes`](validation.md#fields-a-request-may-leave-out) and pass them directly inside `db.Values`. Laravel unwraps each present field and omits any field the request left out:

```go
package profile

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type EditProfile struct {
	Name validation.Sometimes[string]  `json:"name"`
	Bio  validation.Sometimes[*string] `json:"bio"`
}

func (f *EditProfile) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Bio, rule.Max(1000)),
	)
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[EditProfile]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{
		"name": form.Name,
		"bio":  form.Bio,
	}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

With this form, `{"name": "Taylor"}` updates `name` without touching `bio`, while `{"bio": null}` clears `bio` without touching `name`. Passing `Sometimes` values directly in `db.Values` works across `model.Update`, `model.Query[T]().Update`, `model.UpdateJoinRow`, `model.AttachWith`, and `model.SyncWith`.

<a name="saving-every-column"></a>
### Saving every column

When you have already mutated several fields on a model struct, `model.Save` writes every column except `id` and `created_at`, refreshes `updated_at`, and reloads the stored row:

```go
published := date.Now(r)
post.Title = "Release notes"
post.PublishedAt = &published

err := model.Save(r, &post)
```

`Save` only updates existing rows and returns an error if the model has a zero ID; use `model.Create` for new records.

<a name="incrementing-a-column"></a>
### Incrementing a column

To atomically adjust a numeric counter (like a post's vote count) without lost updates under concurrency, use `model.Increment` or `model.Decrement`. Both run in SQL (`votes = votes + 1`), refresh `updated_at`, run [hooks](#hooks) and [events](#events), and update the struct with the stored value:

```go
err := model.Increment(r, &post, "votes", 1)
err = model.Decrement(r, &post, "votes", 1)
```

For other SQL expressions, pass `db.Raw` to `model.Update`: `db.Values{"rating": db.Raw("rating * ?", 1.1)}`.

<a name="updating-many-rows"></a>
### Updating many rows

To update every row matching a query in a single `UPDATE` statement without loading models into memory, call `Update` on a model query. It refreshes `updated_at` automatically (unless you set it explicitly) and returns the number of affected rows:

```go
package posts

import (
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func PublishDrafts(r *web.Request) *web.Response {
	user := r.User[models.User]()

	_, err := model.Query[models.Post]().
		WhereEq("user_id", user.ID).
		WhereNull("published_at").
		Update(r, db.Values{"published_at": date.Now(r)})
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

Queries also support `Increment` and `Decrement`:

```go
changed, err := model.Query[models.Post]().WhereNotNull("published_at").Increment(r, "votes", 1)
```

Query updates validate column names against the model's schema and support [JSON paths](#json-columns) and `db.Raw` expressions. Because they modify rows directly in SQL without hydrating models, they do not run [hooks](#hooks) or dispatch [events](#events). Query updates cannot include joins, `OrderBy`, or `Limit`.

<a name="reloading-from-the-database"></a>
### Reloading from the database

To reload a model and any loaded relationships from the database in place, call `model.Refresh`:

```go
if err := model.Refresh(r, &post); err != nil {
	return web.Fail(err)
}
```

To fetch a fresh copy from the database without mutating your existing struct (and without reloading relationships), call `model.Fresh`. Both return `*db.NotFoundError` if the row was deleted:

```go
stored, err := model.Fresh(r, &post)
```

<a name="deleting-models"></a>
## Deleting models

To delete a model instance, pass it to `model.Delete`. If the row has already been deleted, `Delete` returns `*db.NotFoundError`:

```go
func Destroy(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.index")
}
```

To delete several models by their primary keys while still running each model's [`Deleting` hook](#hooks) and [`Deleted` event](#events), call `model.Destroy`. It loads and deletes the matching rows in one transaction, returning the count deleted and skipping missing IDs:

```go
deleted, err := model.Destroy[models.Post](r, form.PostIDs...)
```

To delete matching rows directly in SQL without loading models, call `Delete` on a model query. Like [query updates](#updating-many-rows), query deletes skip hooks and events:

```go
deleted, err := model.Query[models.Post]().WhereNull("published_at").Delete(r)
```

<a name="models-in-transactions"></a>
## Models in transactions

Every function in the `model` package executes against the database connection carried by its `context.Context`. Inside [`db.Transaction`](database.md#transactions), pass the callback's `ctx` to each model call so all writes commit or roll back together:

```go
func Vote(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		vote := models.Vote{PostID: post.ID}
		if err := model.Create(ctx, &vote); err != nil {
			return err
		}

		return model.Increment(ctx, &post, "votes", 1)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

Any call that passes `r` instead of `ctx` runs outside the transaction and will not roll back on error.

<a name="serializing-models"></a>
## Serializing models

Models serialize directly to JSON when returned from `web.JSON` or passed as [Inertia](inertia.md) props using standard `json` struct tags.

To hide sensitive columns such as password hashes, remember tokens, or internal notes from JSON responses, tag them with `json:"-"`. A [`crypt.Encrypted`](encryption.md#encrypting-model-columns) field without `json:"-"` fails to marshal so encrypted secrets cannot leak to the browser by accident:

```go
// models/user.go
type User struct {
	model.Model

	ID            int64     `json:"id"`
	Name          string    `json:"name"`
	Email         string    `json:"email"`
	Password      string    `json:"-"`
	RememberToken *string   `json:"-"`
	InternalNotes *string   `json:"-"`
	CreatedAt     time.Time `json:"created_at"`
}
```

Standard `json` tag options work as usual, including `omitzero` (which omits unloaded [relationships](model-relationships.md#serializing-relationships) and zero values) and custom field names like `json:"createdAt"`.

When an endpoint needs a different JSON shape than your model, define a dedicated response struct and return it with `web.JSON`:

```go
type PublicProfile struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
}

func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(PublicProfile{ID: user.ID, Name: user.Name})
}
```

<a name="hooks"></a>
## Hooks

Some invariants should apply to every write of a model regardless of where it originates, such as keeping an article's slug in sync with its title or preventing edits to locked articles. Model hooks are pointer-receiver methods that run inside each single-model write before the row changes, allowing you to mutate pending values or return an error to abort the write. Implement only the hooks you need:

```go
// models/article.go
package models

import (
	"context"
	"errors"
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

var ErrLocked = errors.New("the article is locked")

type Article struct {
	model.Model

	ID        int64     `json:"id"`
	Title     string    `json:"title"`
	Slug      string    `json:"slug"`
	Locked    bool      `json:"locked"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (a *Article) Creating(ctx context.Context) error {
	a.Slug = slug(a.Title)

	return nil
}

func (a *Article) Updating(ctx context.Context, values db.Values) error {
	if a.Locked {
		return ErrLocked
	}
	if title, ok := values["title"].(string); ok {
		values["slug"] = slug(title)
	}

	return nil
}

func (a *Article) Deleting(ctx context.Context) error {
	if a.Locked {
		return ErrLocked
	}

	return nil
}

func slug(title string) string {
	return strings.ToLower(strings.Join(strings.Fields(title), "-"))
}
```

| Hook | Receives | Runs |
| --- | --- | --- |
| `Creating(ctx)` | The model about to be inserted | Before an insert; the insert writes any changes the hook makes |
| `Updating(ctx, values)` | The current model and the `db.Values` being written | Before an update; the update writes any changes made to `values` |
| `Deleting(ctx)` | The model | Before a delete |

During `Updating`, the model still holds its previous values while `values` contains the incoming changes (or every column for `model.Save`), so read updated fields from `values`.

Hooks run inside the same transaction as the write, and `ctx` carries that transaction so any database queries made inside a hook roll back if the write fails. To map a hook error like `ErrLocked` to a specific HTTP status, either check `errors.Is(err, models.ErrLocked)` in your handler or give the error a [`StatusCode() int`](errors.md#errors-with-their-own-status) method.

<a name="events"></a>
## Events

After each single-model write, Laravel dispatches a `model.Created[M]`, `model.Updated[M]`, or `model.Deleted[M]` [event](events.md). Register a listener to react to model writes without coupling side effects to your handlers (for example, sending a welcome email whenever a new user signs up):

```go
// listeners/send_welcome_email.go
package listeners

import (
	"context"

	"go.laravel.com/model"

	"app/models"
)

func SendWelcomeEmail(ctx context.Context, e model.Created[models.User]) error {
	// Send the welcome email to e.Model.Email...

	return nil
}
```

Register the listener in `listeners.All`:

```go
// listeners/listeners.go
var All = []laravel.Listener{
	laravel.Listen(SendWelcomeEmail),
}
```

Every model event exposes the affected record on `e.Model`. Inside a [transaction](#models-in-transactions), listeners wait until the transaction commits and are skipped if it rolls back, preventing emails from going out for failed sign-ups. To run a listener synchronously inside the transaction instead, register it with [`laravel.ListenAtDispatch`](events.md#running-listeners-in-the-transaction).

`model.Updated` events also include `e.Changes` and `e.Changed(column)` to inspect which columns changed along with their `Old` and `New` values:

```go
func NotifyPreviousEmail(ctx context.Context, e model.Updated[models.User]) error {
	change, ok := e.Changed("email")
	if !ok {
		return nil
	}

	// Notify change.Old.(string) that the account now uses e.Model.Email...

	return nil
}
```

<a name="muting-events"></a>
### Muting events

To perform writes without dispatching model events (for example, inside a [seeder](seeding.md) that shouldn't send welcome emails), pass `event.Muted(ctx)`. Model hooks still run, so derived fields like slugs are still populated:

```go
// database/seeders/users.go
package seeders

import (
	"context"

	"go.laravel.com/event"
	"go.laravel.com/model"

	"app/models"
)

func users(ctx context.Context) error {
	users := []models.User{
		{Name: "Taylor", Email: "taylor@laravel.com"},
		{Name: "Abigail", Email: "abigail@laravel.com"},
	}

	return model.CreateMany(event.Muted(ctx), users)
}
```

<a name="which-writes-run-hooks-and-events"></a>
### Which writes run hooks and events

Hooks and events run only for writes that operate on model instances. Bulk query writes, `model.Upsert`, and `model.InsertMany` modify rows directly in SQL without hydrating models, so they skip both:

| Write | Hook | Event |
| --- | --- | --- |
| `model.Create`, `model.CreateMany`, `model.CreateRelated`, and `model.CreateManyRelated` | `Creating` | `Created` |
| `model.FirstOrCreate` | `Creating` on insert | `Created` on insert |
| `model.UpdateOrCreate` | `Creating` on insert, `Updating` on update | `Created` on insert, `Updated` on update |
| `model.Update`, `model.Save`, `model.Increment`, and `model.Decrement` | `Updating` | `Updated` |
| `model.Delete` and `model.Destroy` | `Deleting` | `Deleted` for each model |
| `model.Upsert`, `model.InsertMany`, and `Update` / `Delete` on a query | None | None |

<a name="testing"></a>
## Testing

In your tests, seed records with [factories](factories.md), exercise your routes, and verify database state with [database assertions](testing.md#database-assertions). Your application's `tests.New` helper [refreshes the database](testing.md#refreshing-the-database) automatically so every test starts with a clean schema:

```go
// tests/feature/posts_test.go
func TestUsersCanDeleteTheirPosts(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	post := client.Create(factories.Post.For(user))

	client.ActingAs(&user).Delete(fmt.Sprintf("/posts/%d", post.ID)).AssertRedirect("/posts")

	client.AssertModelMissing(&post)
}
```

Because auto-increment sequences continue incrementing across tests, assert against the IDs returned by your factories (`post.ID`) rather than hard-coded numbers like `1`. To learn more about database assertions, refreshing and seeding test databases, and testing model events, check out the testing guide's section on [database assertions](testing.md#database-assertions).
