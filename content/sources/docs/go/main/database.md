# Database

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Drivers](#drivers)
    - [SQLite](#sqlite)
    - [The connection pool](#the-connection-pool)
    - [Time precision](#time-precision)
    - [Driver options](#driver-options)
- [Running queries](#running-queries)
    - [Running a select query](#running-a-select-query)
    - [Running insert, update, and delete statements](#running-insert-update-and-delete-statements)
    - [Binding values](#binding-values)
    - [Mapping rows to structs](#mapping-rows-to-structs)
    - [Returning inserted IDs](#returning-inserted-ids)
    - [JSON columns and types of your own](#json-columns-and-types-of-your-own)
    - [Dates, times, and decimals](#dates-times-and-decimals)
    - [Handling errors](#handling-errors)
- [Transactions](#transactions)
    - [Handling deadlocks](#handling-deadlocks)
    - [Managing a transaction yourself](#managing-a-transaction-yourself)
    - [Work after the commit](#after-commit-work)
    - [Work outside the transaction](#work-outside-the-transaction)
- [Using more than one database](#using-more-than-one-database)
    - [Opening databases at runtime](#opening-databases-at-runtime)
- [Read and write connections](#read-and-write-connections)
- [Queries outside a request](#queries-outside-a-request)
- [Logging queries](#logging-queries)
- [Listening for queries](#listening-for-queries)
- [Using database/sql directly](#using-databasesql-directly)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Almost every web application stores its data in a database. Laravel supports PostgreSQL, MySQL, MariaDB, and SQLite, and gives you three ways to work with them: raw SQL, the [query builder](queries.md), and [models](models.md). All three find the database in the context you run them with, and join the transaction that context is in.

Most of your application's queries will go through models and the query builder. This guide covers connecting to your database, the raw SQL you'll write when a query is easier to say in SQL, and transactions. To create and change tables, write [migrations](migrations.md).

<a name="configuration"></a>
## Configuration

`DATABASE_URL` in your `.env` file names the database. A new application points it at PostgreSQL:

```ini
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

When your application defines [named connections](#using-more-than-one-database), `DB_CONNECTION` may name one of them as the default database instead, such as to switch between a local SQLite file and PostgreSQL. The named connection's URL and settings then replace `DATABASE_URL`'s:

```ini
DB_CONNECTION=sqlite
```

If `DB_CONNECTION` names a connection that your application doesn't define, the application refuses to start, and the error names the missing connection.

Tests ignore `DB_CONNECTION`, because [`RefreshDatabase`](#testing) names its test database after `DATABASE_URL`. To run your tests on another database, set `DATABASE_URL` for that run:

```shell
DATABASE_URL=mysql://root@127.0.0.1/laravel go test ./...
```

The URL's scheme picks the driver: `postgres://`, `mysql://`, `mariadb://`, or `sqlite:`. MySQL and MariaDB share a driver, but each one accepts some SQL that the other rejects. For a MariaDB server, use `mariadb://` so the query builder writes MariaDB's SQL.

<a name="drivers"></a>
### Drivers

Each driver is a package of its own, so your program compiles only the drivers you use. List the drivers your application needs in the `Drivers` field of its options in `bootstrap/app.go`. New applications list the PostgreSQL driver:

```go
// bootstrap/app.go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/db/postgres"

	"app/database/migrations"
	"app/database/seeders"
)

func Options() laravel.Options {
	return laravel.Options{
		// ...
		Drivers:    []db.Driver{postgres.Driver},
		Migrations: migrations.All,
		Seeders:    seeders.All,
	}
}
```

| Package | Driver | Databases | URL schemes |
| --- | --- | --- | --- |
| `db/postgres` | `postgres.Driver` | PostgreSQL | `postgres://`, `postgresql://` |
| `db/mysql` | `mysql.Driver` | MySQL and MariaDB | `mysql://`, `mariadb://` |
| `db/sqlite` | `sqlite.Driver` | SQLite | `sqlite:` |

If `DATABASE_URL` uses a scheme that no driver in the list handles, the application refuses to start, and the error names the driver to add.

<a name="sqlite"></a>
### SQLite

SQLite keeps the whole database in one file and needs no database server, so it's a good fit for local development and small applications. Its driver is written in Go, so it needs no C compiler. To use it instead of PostgreSQL, list `sqlite.Driver` in place of `postgres.Driver` in `bootstrap/app.go`, then point `DATABASE_URL` at the file:

```ini
DATABASE_URL=sqlite:storage/database.sqlite
```

The path is relative to your application's [base path](configuration.md#the-base-path), and a URL such as `sqlite:///var/data/app.sqlite` holds an absolute path. Laravel creates the file on first use, but the directory must already exist. Laravel turns on foreign key constraints for SQLite connections, so SQLite enforces them as the other databases do.

<a name="the-connection-pool"></a>
### The connection pool

Laravel keeps a pool of up to 10 open connections, which is fine for most applications. A busy server may need more, as long as your database server allows that many connections from every copy of your application combined. Set `DB_MAX_CONNECTIONS` to change the limit:

```ini
DB_MAX_CONNECTIONS=25
```

Laravel opens a connection the first time a query needs one, so a database that's down doesn't stop your application from starting.

<a name="time-precision"></a>
### Time precision

Laravel keeps times to the microsecond, the finest that PostgreSQL and MySQL store. Before a query writes a `time.Time`, Laravel truncates it to that precision instead of letting the database round it, and the [schema builder's](schema.md#column-types) time columns keep the same number of digits. That way, a row written at `date.Now(ctx)` is never stored a moment in the future, so a query for the rows up to now always finds it.

To keep whole seconds instead, or any number of fractional digits from `0` to `6`, set `DB_TIME_PRECISION`:

```ini
DB_TIME_PRECISION=0
```

For a [named connection](#using-more-than-one-database), set the `TimePrecision` field of its `config.Connection`, such as `time.Second`. If you change the precision after your migrations have run, write a migration that changes your time columns with `.Precision(n).Change()`, because a column with fewer digits than its connection rounds the times it receives.

<a name="driver-options"></a>
### Driver options

Your database host may require TLS, or you may want a shorter connection timeout than the default. Put settings like these in the URL's query string. Each driver reads its own parameter names:

```ini
# PostgreSQL
DATABASE_URL=postgres://app:secret@db.internal/app?sslmode=require

# MySQL and MariaDB
DATABASE_URL=mysql://app:secret@db.internal/app?tls=true
```

PostgreSQL takes the same parameters as its `psql` tool, such as `sslmode` and `connect_timeout`. MySQL and MariaDB take the [options of Go's MySQL driver](https://github.com/go-sql-driver/mysql#parameters), such as `tls` and `timeout`.

If your password contains characters such as `@`, `/`, or `:`, percent-encode it in the URL, so `p@ss` becomes `p%40ss`.

<a name="running-queries"></a>
## Running queries

Once `DATABASE_URL` is set, you may run SQL with `db.Select`, `db.SelectOne`, and `db.Exec`. Write a `?` in the SQL for each value. Laravel binds each value as a query parameter, so a value can never inject SQL. For example, this handler shows a user by the ID in the URL, and responds with a `404` when there's no such user:

```go
// handlers/users/users.go
package users

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	id, err := r.PathInt("user")
	if err != nil {
		return web.Fail(err)
	}

	var user models.User
	if err := db.SelectOne(r, &user, "select * from users where id = ?", id); err != nil {
		return web.Fail(err)
	}

	return web.JSON(user)
}
```

`?` works on every database. On PostgreSQL, Laravel numbers the placeholders `$1`, `$2`, and so on before it sends the query, so that's what you'll see in its errors and your log.

The request is a `context.Context` that carries the application, and `db` finds your database through that context. Pass the request to every query, so the query also stops when [the request ends](context.md#when-a-request-ends). Code below your handlers takes a `context.Context` rather than the request, and runs its queries with that context:

```go
// orders/orders.go
package orders

import (
	"context"

	"github.com/laravel/go-framework/db"
)

func Ship(ctx context.Context, id int64) error {
	_, err := db.Exec(ctx, "update orders set status = 'shipped' where id = ?", id)

	return err
}
```

A handler calls `orders.Ship(r, id)`. Console commands, queued jobs, listeners, and tests also receive a context that carries the application, so they may call `orders.Ship` too. When the caller is inside a [transaction](#transactions), the function's queries join that transaction.

The [query builder](queries.md) and [models](models.md) also find your database through the context. You build a query without a connection, and the query runs on the database of the context you pass to the method that runs it, such as `Update`:

```go
_, err := db.Table("orders").Where("id", "=", id).Update(ctx, db.Values{"status": "shipped"})
```

<a name="running-a-select-query"></a>
### Running a select query

To read rows, pass `Select` a pointer to a slice, and it scans every row into the slice. `SelectOne` scans only the first row. Each row scans into a struct by column name, as [Mapping rows to structs](#mapping-rows-to-structs) describes:

```go
import (
	"context"

	"github.com/laravel/go-framework/db"

	"app/models"
)

func Verified(ctx context.Context) ([]models.User, error) {
	var users []models.User
	err := db.Select(ctx, &users, "select * from users where email_verified_at is not null order by name")

	return users, err
}
```

When a query selects one column, such as each user's email address or a count, each row scans into a plain value instead:

```go
var emails []string
err := db.Select(ctx, &emails, "select email from users where name like ?", "T%")

var count int64
err = db.SelectOne(ctx, &count, "select count(*) from users")
```

When no row matches, `Select` leaves the slice empty, and `SelectOne` returns a `*db.NotFoundError`, which responds with a `404`, as [Handling errors](#handling-errors) describes.

`Select` loads every row into memory, which is too much when you send a newsletter to every user. `db.Cursor` yields the rows one at a time as the database sends them, each scanned into the type you name, and you range over it with a `for` loop:

```go
for user, err := range db.Cursor[models.User](ctx, "select * from users order by id") {
	if err != nil {
		return err
	}

	// Send the newsletter...
}
```

The cursor holds a connection until the loop ends, so keep slow work out of the loop. Inside a transaction, the loop can't run other queries, because the cursor holds the transaction's connection. To update the rows as you go, use the query builder's [`LazyByID`](queries.md#chunking-and-streaming), which reads a page of rows at a time.

A stored procedure on MySQL or MariaDB may return several result sets, such as a customer's details and then their orders. `db.SelectSets` scans each result set into the slice at the same position in its list:

```go
var users []models.User
var orders []models.Order
err := db.SelectSets(ctx, []any{&users, &orders}, "call customer_summary(?)", 42)
```

<a name="running-insert-update-and-delete-statements"></a>
### Running insert, update, and delete statements

`Exec` runs a statement that changes rows, and returns a `sql.Result`. Its `RowsAffected` method returns how many rows the statement changed:

```go
_, err := db.Exec(ctx, "insert into posts (user_id, title) values (?, ?)", 42, "Hello")

result, err := db.Exec(ctx, "update posts set votes = votes + 1 where user_id = ?", 42)
if err != nil {
	return err
}

updated, err := result.RowsAffected()
```

Run statements that return nothing, such as `drop table`, with `Exec` too. To get the new row's ID back, check out [Returning inserted IDs](#returning-inserted-ids).

<a name="binding-values"></a>
### Binding values

Each `?` binds one value, in the order you pass them. A value may be a string, a number, a `bool`, a `time.Time`, a `[]byte`, or a pointer to one of those, and a `nil` pointer binds `NULL`:

```go
var nickname *string // nil, so the column becomes NULL

_, err := db.Exec(ctx, "update users set nickname = ?, updated_at = ? where id = ?", nickname, date.Now(ctx), 42)
```

Laravel writes every `time.Time` in UTC, whatever its location, and reads times back in UTC.

Sometimes you need to match a column against a list, such as the users who have any of several roles. Wrap the slice in `db.In`, and it binds one value per item in place of its `?`:

```go
roles := []string{"admin", "editor"}

var users []models.User
err := db.Select(ctx, &users, "select * from users where role in (?)", db.In(roles))
```

An empty slice makes the query fail before it reaches the database, because `in ()` isn't valid SQL. When the list comes from input, check for an empty slice first. If you pass a slice without `db.In`, it binds as a single value, which most drivers refuse.

When you import a list of users or send a batch of invitations, you may need to insert many rows at once. One `insert` per row means one round trip per row, so pass the rows with `db.Rows` after `values` instead. `db.Rows` writes one parenthesized row per item, holding the columns you name in that order. Each item is either a struct, whose fields map to columns as [Mapping rows to structs](#mapping-rows-to-structs) describes, or a `db.Values`:

```go
type NewUser struct {
	Name  string
	Email string
}

users := []NewUser{
	{Name: "Taylor", Email: "taylor@laravel.com"},
	{Name: "Jess", Email: "jess@laravel.com"},
}

result, err := db.Exec(ctx, "insert into users (name, email) values ?", db.Rows(users, "name", "email"))
```

Each column of each row is a parameter. PostgreSQL and MySQL allow 65,535 parameters in one statement, and SQLite allows 32,766, so insert a larger slice in several calls.

<a name="mapping-rows-to-structs"></a>
### Mapping rows to structs

Most queries read rows into your own structs. Laravel matches each field to the column with the field's name in snake case, so `CreatedAt` reads `created_at` and `UserID` reads `user_id`. A `db` tag names another column, and `db:"-"` skips the field. Give a column that may be `NULL` a pointer field, which is `nil` for `NULL`:

```go
type Subscriber struct {
	ID          int64      `json:"id"`
	Email       string     `json:"email" db:"email_address"`
	Nickname    *string    `json:"nickname"`
	GitHubLogin string     `json:"github_login" db:"github_login"`
	ConfirmedAt *time.Time `json:"confirmed_at"`
	Unread      int        `json:"unread" db:"-"`
}

var subscribers []Subscriber
err := db.Select(ctx, &subscribers, "select * from subscribers order by id")
```

Watch for names that Go capitalizes inside a word: `GitHubLogin` reads `git_hub_login` unless a tag says `github_login`. The `db` and `json` tags are separate, so a struct that you return as JSON needs both.

Laravel skips a column that has no field. When a [model](models.md) or a [query builder](queries.md) query reads every column, a field without a column is an error, so a misspelled tag fails with `db: subscribers has no column git_hub_login for Subscriber.GitHubLogin`. Tag a field that isn't a column with `db:"-"`, as the example does for `Unread`. A `NULL` in a field that isn't a pointer is an error too.

When several tables share columns, such as `created_at` and `updated_at`, you may put those fields in a struct of their own and embed it. The embedded struct's fields map to columns as if the outer struct declared them:

```go
type Timestamps struct {
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type Post struct {
	ID    int64  `json:"id"`
	Title string `json:"title"`
	Timestamps
}
```

<a name="returning-inserted-ids"></a>
### Returning inserted IDs

After an insert, you'll often need the new row's ID, such as to redirect to the page that shows it. The query builder's [`InsertGetID`](queries.md#inserts) returns it on every database. In raw SQL, PostgreSQL, SQLite, and MariaDB return the ID from a `returning` clause, which `SelectOne` reads:

```go
var id int64
err := db.SelectOne(ctx, &id, "insert into posts (title) values (?) returning id", "Hello")
```

MySQL has no `returning` clause. Run the insert with `Exec`, and read the auto-increment ID with the `sql.Result`'s `LastInsertId` method, which works on MySQL, MariaDB, and SQLite:

```go
result, err := db.Exec(ctx, "insert into posts (title) values (?)", "Hello")
if err != nil {
	return err
}

id, err := result.LastInsertId()
```

To get whole rows back from an insert, update, or delete, including the defaults and keys the database filled in, use the query builder's [returning writes](queries.md#returning-the-rows-a-write-changes).

<a name="json-columns-and-types-of-your-own"></a>
### JSON columns and types of your own

Some data has a shape but no columns of its own, such as the steps a customer took before they hit a bug, or a user's notification preferences. Store it in a `json` column, and declare its field as a `db.JSON` of the Go type it holds:

```go
import "github.com/laravel/go-framework/db"

type Preferences struct {
	Theme         string `json:"theme"`
	Notifications bool   `json:"notifications"`
}

type User struct {
	ID          int64                 `json:"id"`
	Name        string                `json:"name"`
	Roles       db.JSON[[]string]     `json:"roles"`
	Preferences *db.JSON[Preferences] `json:"preferences"`
}
```

A `db.JSON` holds its value in the field `V`, as the standard library's `sql.Null` does. A query writes `V` as JSON and decodes the column back into `V`, so you bind a `db.JSON` the way you bind a string or a number, and read `V` once the row is scanned:

```go
preferences := db.JSON[Preferences]{V: Preferences{Theme: "dark", Notifications: true}}

_, err := db.Exec(ctx, "update users set preferences = ? where id = ?", preferences, 42)

var user User
err = db.SelectOne(ctx, &user, "select * from users where id = ?", 42)

theme := user.Preferences.V.Theme
```

Declare a nullable column's field as a pointer, such as `*db.JSON[Preferences]`, which is `nil` for `NULL`. When you return the user as JSON, a `db.JSON` field encodes as the value it holds, such as `"roles": ["admin", "billing"]`, rather than as an object with a `V` key.

To learn more about filtering by a key inside the document, such as every user whose theme is dark, check out the query builder's section on [JSON columns](queries.md#json-columns).

Sometimes a value has a Go type of your own but lives in a plain column, such as a brand color stored as text like `#ff2d20`. Give the type a `Value` method, which returns what to write, and a `Scan` method, which reads the column back. These are the standard library's `driver.Valuer` and `sql.Scanner` interfaces:

```go
import (
	"database/sql/driver"
	"fmt"
)

type Color struct {
	R, G, B uint8
}

func (c Color) Value() (driver.Value, error) {
	return fmt.Sprintf("#%02x%02x%02x", c.R, c.G, c.B), nil
}

func (c *Color) Scan(src any) error {
	var text string
	switch src := src.(type) {
	case string:
		text = src
	case []byte:
		text = string(src)
	default:
		return fmt.Errorf("color: can't scan a %T", src)
	}

	_, err := fmt.Sscanf(text, "#%02x%02x%02x", &c.R, &c.G, &c.B)

	return err
}
```

`Scan` accepts both a string and bytes, because some drivers return a text column as a string and others as bytes.

<a name="dates-times-and-decimals"></a>
### Dates, times, and decimals

Dates and times read and write as `time.Time`, in UTC.

Money and other exact amounts, such as a price of `149.99`, can't be a `float64`, because floats round: `0.1 + 0.2` is `0.30000000000000004`. Store exact amounts in a `decimal` column, and read and write them as `numeric.Decimal`. For example, this function adds a shipping charge to an order's total:

```go
import (
	"context"

	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/numeric"
)

type Order struct {
	ID    int64            `json:"id"`
	Total numeric.Decimal  `json:"total"`
	Tip   *numeric.Decimal `json:"tip"`
}

func AddShipping(ctx context.Context, id int64) error {
	var order Order
	if err := db.Table("orders").Find(ctx, &order, id); err != nil {
		return err
	}

	total := order.Total.Add(numeric.MustParse("4.99"))
	_, err := db.Table("orders").Where("id", "=", id).Update(ctx, db.Values{"total": total})

	return err
}
```

Parse decimals from text with `numeric.Parse`, never from a float, so they keep every digit. `Add`, `Sub`, and `Mul` are exact, while `Div` and `Round` round half away from zero to the number of places you give them. Compare decimals with `Cmp` or `Equal` rather than `==`, because `==` can report two equal amounts, such as `1.5` and `1.50`, as different. Give a nullable column a `*numeric.Decimal` field, as the example does for `Tip`.

A `Decimal` encodes to JSON as a string, such as `"149.99"`, so a JavaScript client keeps every digit. It decodes from a JSON string, a JSON number, or a form field.

When a form has a `Decimal` field, [validation](validation.md#sizes-and-numbers) treats the field as a number. `rule.Min(0)` and `rule.Max(100)` compare its value, and `rule.DecimalBetween(0, 2)` limits how many decimal places it may have. Text that isn't a number fails with "The price field must be a number." A JSON number reaches the form as a `float64`, which holds about 15 digits, so a client that sends larger amounts should send them as strings:

```go
import (
	"github.com/laravel/go-framework/numeric"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
)

type StoreProduct struct {
	Price numeric.Decimal `json:"price"`
}

func (StoreProduct) Rules() validation.Rules {
	return validation.Rules{"price": {rule.Required, rule.DecimalBetween(0, 2), rule.Min(0)}}
}
```

SQLite has no exact decimal type and keeps a `decimal` column's fractions as floats, which hold about 15 digits. That's enough for prices, but store larger decimals in a text column on SQLite.

<a name="handling-errors"></a>
### Handling errors

A query that fails returns a `*db.QueryError`. Its message includes the SQL but leaves out the bound values, so passwords and tokens stay out of your log. Pass the error to `web.Fail`, and Laravel responds with a `500` and reports the error.

Two kinds of failure usually need a different answer than a `500`, and `db` recognizes both on every database:

- When `SelectOne` finds no row, it returns a `*db.NotFoundError`. It responds with a `404`, so a handler that shows a record needs no check of its own. To handle a missing row yourself, check `errors.Is(err, sql.ErrNoRows)`, which matches it.
- When a write breaks a unique index, such as a second account with one email address, `db.IsUniqueViolation(err)` reports it.

For example, this handler subscribes an email address to a newsletter. When the address is already subscribed, the handler shows the user a validation error instead of a `500`:

```go
// handlers/subscribers/subscribers.go
package subscribers

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type Subscribe struct {
	Email string `json:"email"`
}

func (Subscribe) Rules() validation.Rules {
	return validation.Rules{"email": {rule.Required, rule.Email}}
}

func Store(r *web.Request) *web.Response {
	var form Subscribe
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	_, err := db.Exec(r, "insert into subscribers (email_address) values (?)", form.Email)
	if db.IsUniqueViolation(err) {
		return web.Invalid("email", "That email address is already subscribed.")
	}
	if err != nil {
		return web.Fail(err)
	}

	return web.Back().With("status", "You're subscribed!")
}
```

For other failures, `db.FailureOf(err)` returns the kind:

| Failure | Matches |
| --- | --- |
| `db.UniqueViolation` | A row that a unique index or primary key already has |
| `db.ForeignKeyViolation` | A row whose foreign key matches nothing, or a delete of a row that others refer to |
| `db.CheckViolation` | A row that a [check constraint](schema.md#check-constraints) refuses |
| `db.Deadlock`, `db.LockTimeout` | A transaction the database cancelled, or a statement that gave up waiting for a lock |
| `db.ConnectionFailure`, `db.MissingDatabase` | A connection that couldn't open, or a database that doesn't exist |
| `db.LostConnection` | A connection that broke while in use, or a failed-over primary that now refuses writes |
| `db.InvalidValue` | A value that a column's type can't hold |

<a name="transactions"></a>
## Transactions

When you move money between two accounts, both updates must happen, or neither may. A transaction makes related writes succeed or fail together. `db.Transaction` runs a function in a transaction. It commits when the function returns `nil`, and rolls back when the function returns an error or panics. The function receives a context that's in the transaction, and every query you run with it joins the transaction:

```go
// accounts/accounts.go
package accounts

import (
	"context"

	"github.com/laravel/go-framework/db"
)

func Transfer(ctx context.Context, from, to, amount int64) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		_, err := db.Exec(ctx, "update accounts set balance = balance - ? where id = ?", amount, from)
		if err != nil {
			return err
		}

		_, err = db.Exec(ctx, "update accounts set balance = balance + ? where id = ?", amount, to)

		return err
	})
}
```

`Transaction` returns the function's error as it is, so a `*db.NotFoundError` inside still responds with a `404`, and `errors.Is` still matches your own errors.

Everything that runs with the function's context joins the transaction. That includes raw queries, the [query builder](queries.md), [model](models.md) writes and their hooks, [factories](factories.md), and any function of yours that you pass the context to.

When a handler calls `accounts.Transfer` with `r`, the function runs a transaction of its own. When code that's already in a transaction calls `accounts.Transfer`, its `db.Transaction` call creates a savepoint inside the outer transaction instead. If the savepoint's function fails, only that function's writes roll back, and the outer transaction carries on.

A transaction runs one query at a time, so don't run queries with its context from several goroutines at once. On MySQL and MariaDB, keep statements that change a table, such as `create table`, out of transactions, because they commit the transaction as they run.

<a name="handling-deadlocks"></a>
### Handling deadlocks

Busy applications sometimes see two transactions deadlock, and the database cancels one of them. `TransactionWithAttempts` runs the whole function again when that happens, up to the number of attempts you give it, counting the first. It also retries when a transaction gives up waiting for a lock:

```go
err := db.TransactionWithAttempts(ctx, 3, func(ctx context.Context) error {
	_, err := db.Exec(ctx, "update accounts set balance = balance + ? where id = ?", 25, 42)

	return err
})
```

Other errors, such as a unique violation, don't retry. Keep work that can't run twice, such as sending an email, out of the function, or hold it until the commit with [`AfterCommit`](#after-commit-work).

<a name="managing-a-transaction-yourself"></a>
### Managing a transaction yourself

`Transaction` commits and rolls back for you, and it's the right choice for most code. When you need to decide yourself when to commit, call `Begin` on the `*db.DB` that `db.From` returns. Then call `Commit` or `Rollback` on the transaction that `Begin` returns. Rolling back a transaction that has already committed does nothing, so defer `Rollback` right after `Begin`. Any early return then rolls the transaction back:

```go
tx, err := db.From(ctx).Begin(ctx)
if err != nil {
	return err
}
defer tx.Rollback(ctx)

if _, err := tx.Exec(ctx, "update accounts set balance = balance - ? where id = ?", 25, 42); err != nil {
	return err
}
if _, err := tx.Exec(ctx, "update accounts set balance = balance + ? where id = ?", 25, 7); err != nil {
	return err
}

return tx.Commit(ctx)
```

Calling `Begin` on a transaction creates a savepoint, whose `Rollback` undoes only the writes since the savepoint began. To run the query builder and models in the transaction, give them `tx.Context(ctx)`, which returns a copy of the context whose queries run on `tx`.

<a name="after-commit-work"></a>
### Work after the commit

Some work should happen only once a transaction's writes are saved, such as emailing a receipt for an order. If the transaction rolled back after the email went out, the customer would have a receipt for an order that doesn't exist. `AfterCommit` holds a function until the transaction commits, and a rollback discards it:

```go
import (
	"context"

	"github.com/laravel/go-framework/db"

	"app/store"
)

func PlaceOrder(ctx context.Context, email string, total int64) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		if _, err := db.Exec(ctx, "insert into orders (email, total) values (?, ?)", email, total); err != nil {
			return err
		}

		return db.AfterCommit(ctx, func(ctx context.Context) error {
			return store.SendReceipt(ctx, email, total)
		})
	})
}
```

Outside a transaction, `AfterCommit` runs the function at once, so `PlaceOrder` sends the receipt whether or not its caller is in a transaction. Inside a savepoint, the function waits for the outermost transaction to commit.

If a held function fails, the data is already committed, so there's nothing for the caller to undo or retry. `Transaction` [reports](errors.md#reporting-and-carrying-on) the error to your report hook as a `*db.AfterCommitError` and returns `nil`, and the held functions after the failed one don't run. In a test, check the report with `AssertReported`.

You won't need `AfterCommit` for [events](events.md#database-transactions) and [jobs](queues.md#jobs-and-database-transactions). When you dispatch an event or a job with a context that's in a transaction, Laravel holds it until the commit.

<a name="work-outside-the-transaction"></a>
### Work outside the transaction

Some writes must stay even when the transaction rolls back, such as a record of a failed payment attempt. `db.Outside` returns a copy of the context whose queries run outside the transaction, on the connection it began on:

```go
import (
	"context"

	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/db"

	"app/store"
)

func Pay(ctx context.Context, orderID int64) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		attempt := db.Values{"order_id": orderID, "attempted_at": date.Now(ctx)}
		if err := db.Table("payment_attempts").Insert(db.Outside(ctx), attempt); err != nil {
			return err
		}

		return store.Charge(ctx, orderID)
	})
}
```

SQLite lets only one transaction write at a time, and the transaction holds that lock from the moment it begins. A write with `db.Outside` from inside the transaction's function waits for that lock, and fails after five seconds. On SQLite, make such writes before `Transaction` begins or after it returns.

Work that outlives the transaction never runs in it. [`r.Background`](context.md#background-work) work, functions that `AfterCommit` holds, and queued jobs all run outside their caller's transaction. A goroutine that you start yourself gets no such treatment. If the goroutine queries with the function's context after `Transaction` returns, its queries fail with `db.ErrTransactionEnded`, so give the goroutine `db.Outside(ctx)` instead.

<a name="using-more-than-one-database"></a>
## Using more than one database

Some applications read from a second database, such as a reporting database that another system fills. Give each extra database a named connection in `config.Database.Connections`, in your options' [`configure` function](configuration.md#changing-laravels-configuration), which Laravel runs for your application and its tests. Read each connection's URL from a variable of your choosing:

```go
// bootstrap/app.go
package bootstrap

import "github.com/laravel/go-framework/config"

func configure(cfg *config.Config, env *config.Env) {
	cfg.Database.Connections = map[string]config.Connection{
		"reporting": {URL: env.String("REPORTING_DATABASE_URL", ""), MaxConnections: 20},
	}
}
```

A named connection uses the drivers in `Options.Drivers`, so list the driver for each URL's scheme. Like the default database, a named connection doesn't connect until its first query. If the connection's URL is empty, such as when the variable isn't set on your machine, each query fails with an error that says so.

To run queries on a named connection, pass a context and the connection's name to `db.Connection`. It returns a copy of the context whose queries run on that connection. Raw SQL, the [query builder](queries.md), [models](models.md), and transactions all run on the named connection when you give them that context:

```go
func Totals(r *web.Request) *web.Response {
	var totals []struct {
		Region string `json:"region"`
		Total  int64  `json:"total"`
	}
	reporting := db.Connection(r, "reporting")
	err := db.Select(reporting, &totals, "select region, sum(total) as total from sales group by region")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(totals)
}
```

`db.Connection` takes any context that carries the application, such as a command's or a job's. A name that isn't in `config.Database.Connections` panics with the names that are, because a misspelled name is a mistake in your code rather than in the request.

To run your [migrations](migrations.md#choosing-a-connection) on a named connection, pass the connection's name to `migrate --database`.

[`laraveltest.RefreshDatabase`](#testing) gives a test a transaction on the default database only. Point each named connection at a separate database while your tests run, so a test can't write to the database you develop with.

<a name="opening-databases-at-runtime"></a>
### Opening databases at runtime

Some applications keep each customer in a database of its own, and store each customer's database URL in a table rather than in configuration. Open such a database with `db.Open`, which takes the URL and the drivers to choose from. A `*db.DB`'s `Context` method returns a copy of a context whose queries run on it, so raw SQL, the query builder, models, and transactions all run on the customer's database:

```go
conn, err := db.Open(db.Config{URL: databaseURL, MaxConnections: 5}, postgres.Driver)
if err != nil {
	return err
}

ctx = conn.Context(ctx)
invoices, err := db.Table("invoices").Where("paid", "=", false).Count(ctx)
```

A `*db.DB` is a pool of connections, and `db.Open` doesn't connect until the first query. Open each customer's database once, such as in a map that one of your [services](structure.md#the-services-directory) keeps behind a mutex, and reuse it. Opening one for each request would leave its connections open.

<a name="read-and-write-connections"></a>
## Read and write connections

As your traffic grows, you may want to send `select` statements to read replicas and every write to your primary database. List the replicas' hosts in `DB_READ_HOSTS`:

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,replica-2.internal:5433
DB_STICKY=true
```

Each replica connects with `DATABASE_URL`'s credentials, database, and options, and changes only the host. Laravel picks a replica at random for each select. For a named connection, set the `ReadHosts` and `Sticky` fields of its `config.Connection` instead.

A select outside a transaction reads from a replica, unless it locks rows with `LockForUpdate` or `SharedLock`. Every other statement, and every query in a transaction, uses the primary. Raw queries, the query builder, and models all follow these rules, so your handlers don't change.

Replicas can lag a moment behind the primary, so a page that saves a form and then reads the row back might not find the row yet. With `DB_STICKY` set to `true`, once a request, console command, or queued job writes to a connection, its later reads on that connection use the primary, so it always sees its own writes. To run a single query on the primary, such as one that reads a row another request wrote a moment ago, run the query on the connection's `Writer`:

```go
var post models.Post
err := db.Table("posts").On(db.From(r).Writer()).Find(r, &post, id)
```

To send every read to the primary for the rest of the request, call `db.ReadFromWriter` with the request:

```go
db.ReadFromWriter(r)
```

<a name="queries-outside-a-request"></a>
## Queries outside a request

Console commands, queued jobs, and listeners receive a context that carries the application, so they run queries the way handlers do. A program of your own with its own `main`, such as one that your server's cron runs each morning, has no such context. Build the application with `laravel.New`, and `app.Context` returns a context that carries it:

```go
// cmd/shipping/main.go
package main

import (
	"context"
	"fmt"
	"log"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/db"

	"app/bootstrap"
)

func main() {
	app, err := laravel.New(bootstrap.Options())
	if err != nil {
		log.Fatal(err)
	}
	defer app.Close()

	ctx := app.Context(context.Background())

	var pending int64
	err = db.SelectOne(ctx, &pending, "select count(*) from orders where status = ?", "pending")
	if err != nil {
		log.Fatal(err)
	}

	fmt.Printf("%d orders are waiting to ship.\n", pending)
}
```

`laravel.New` reads your `.env` file and opens the pool, and `app.Close` closes the pool. For most work of this kind, write a [console command](console.md) instead. A command such as `go run . orders:pending` receives a context that carries the application, so it needs no `main` of its own.

<a name="logging-queries"></a>
## Logging queries

To see each query your application runs, set `LOG_LEVEL` to `debug`:

```ini
LOG_LEVEL=debug
```

Laravel then [logs](logging.md) each query with its SQL and how long it took. The log line leaves out the bound values, so passwords and tokens stay out of your log. A query that a handler runs carries the request's ID, so you can find every query that one request made:

```text
time=2026-11-10T14:03:27.512Z level=DEBUG msg=query sql="select * from users where id = $1" duration_ms=0.42 dialect=postgres request_id=6f1c0a9d2b3e4f5a8c7d9e0f1a2b3c4d
```

<a name="listening-for-queries"></a>
## Listening for queries

To act on each query your application runs, such as to report the slow ones to your error tracker, give your options a `QueryListener`. Laravel calls the listener after each query that succeeds, on every connection, including the commits and savepoints of [transactions](#transactions). The listener receives the context that ran the query, and a `db.ExecutedQuery` with the query's SQL and duration:

```go
// bootstrap/app.go
package bootstrap

import (
	"context"
	"log/slog"
	"time"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/db"
)

func Options() laravel.Options {
	return laravel.Options{
		// ...
		QueryListener: func(ctx context.Context, q db.ExecutedQuery) {
			if q.Duration > 500*time.Millisecond {
				slog.WarnContext(ctx, "slow query", "sql", q.SQL, "duration", q.Duration)
			}
		},
	}
}
```

The listener sees the SQL with its placeholders but not the bound values, so passwords and tokens stay out of what it logs. `q.Connection` names the connection that ran the query, such as `default` or `reporting`. The listener runs before the query returns, so keep it fast. For a connection you open yourself with `db.Open`, set the `Listener` field of its `db.Config`.

<a name="using-databasesql-directly"></a>
## Using database/sql directly

When you need something Laravel doesn't wrap, use `database/sql`'s own methods. A `*db.DB` has `ExecContext`, `QueryContext`, `QueryRowContext`, and `PrepareContext`, so you may pass it to a library that calls those methods, such as the code that [sqlc](https://sqlc.dev) generates. `db.From` returns the context's `*db.DB`. Inside `db.Transaction`, that `*db.DB` is the transaction, so the library's queries join the transaction:

```go
// sqlc generated the queries package from your SQL.
post, err := queries.New(db.From(r)).FindPost(r, id)
```

These methods send the SQL to the driver as written, so a query uses the driver's own placeholders: `$1` on PostgreSQL, and `?` on MySQL and SQLite. A missing row is `sql.ErrNoRows`, which isn't a `*db.NotFoundError`, so check for it with `errors.Is` and answer with `web.Abort(http.StatusNotFound)` when that's what you want.

If a library needs a `*sql.DB`, the `Pool` method returns the underlying one. Queries on that `*sql.DB` never join a transaction, even when you call `Pool` on a transaction.

<a name="testing"></a>
## Testing

Tests that touch the database need a database of their own, so a test run can't change the rows you develop with. In new applications, `tests.New` in `tests/tests.go` passes [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database). Each test then gets a database beside yours, such as `laravel_test_1`, that your [migrations](migrations.md) built. Laravel runs each test in a transaction and rolls the transaction back when the test ends. The test's requests and `client.Context()` run in that transaction:

```go
// tests/feature/posts_test.go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/db"

	"app/tests"
)

func TestPostsAreListed(t *testing.T) {
	client := tests.New(t)

	if err := db.Table("posts").Insert(client.Context(), db.Values{"title": "Hello"}); err != nil {
		t.Fatal(err)
	}

	client.Get("/api/posts").AssertOK().AssertJSONPath("0.title", "Hello")
}
```

To learn more about seeding the database and asserting on its rows in tests, check out the testing guide's section on [testing the database](testing.md#testing-the-database).
