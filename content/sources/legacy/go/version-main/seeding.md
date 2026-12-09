# Database: seeding

- [Introduction](#introduction)
- [Writing seeders](#writing-seeders)
    - [Writing many rows](#writing-many-rows)
    - [Calling other seeders](#calling-other-seeders)
    - [Seeders you can run again](#seeders-you-can-run-again)
- [Running seeders](#running-seeders)
    - [Seeding after migrating](#seeding-after-migrating)
    - [Choosing a connection](#choosing-a-connection)
    - [Forcing seeders to run in production](#forcing-seeders-to-run-in-production)
- [Seeding in tests](#seeding-in-tests)

<a name="introduction"></a>
## Introduction

A fresh database is empty, so a new teammate who clones your application has nothing to work with, and every page that lists products shows an empty state. Laravel lets you fill the database with seeders. For example, one seeder might create the roles your application expects, and another might add a catalog of products for you to browse while you develop.

A seeder is a named function that writes rows. Like [migrations](migrations.md), seeders are listed in one place, `database/seeders/seeders.go`, and the `db:seed` command runs them in the order of the list:

```go
// database/seeders/seeders.go
package seeders

import laravel "github.com/laravel/go-framework"

var All = []laravel.Seeder{
	{Name: "roles", Run: roles},
	{Name: "products", Run: products},
}
```

New applications pass the list to Laravel in `bootstrap/app.go`:

```go
return laravel.Options{
	// ...
	Migrations: migrations.All,
	Seeders:    seeders.All,
}
```

To run every seeder in the list, use the `db:seed` command:

```shell
go run . db:seed
```

<a name="writing-seeders"></a>
## Writing seeders

A seeder's `Run` function takes a context and returns an error. The context carries the seeding run's transaction, so every row you write with that context commits or rolls back with the rest of the run. You may write rows with [models](models.md), the [query builder](queries.md), or raw SQL. Give each seeder a file of its own in `database/seeders`. For example, this seeder creates the roles your application expects:

```go
// database/seeders/roles.go
package seeders

import (
	"context"

	"github.com/laravel/go-framework/db"
)

func roles(ctx context.Context) error {
	_, err := db.Table("roles").InsertOrIgnore(ctx,
		db.Values{"name": "admin"},
		db.Values{"name": "editor"},
		db.Values{"name": "viewer"},
	)

	return err
}
```

Then add the seeder to `All`, as `{Name: "roles", Run: roles}`. If you call a helper function of your own with `ctx`, the helper's writes join the run's transaction too.

A seeder's `ctx` reaches the rest of your application, as a [console command's](console.md) does, so you may call `config.From(ctx)` or `storage.From(ctx)` in a seeder.

When a seeder writes through the `model` package, Laravel runs the models' [hooks](models.md#hooks), so a slug that a `Creating` hook sets is set on seeded rows too. Laravel also dispatches model events, and a listener might send a welcome email to every seeded user. To write without events, pass the writes `event.Muted(ctx)`. For example, this seeder creates a user without dispatching events, and hashes the user's password with your application's [hasher](hashing.md), so the hash uses the rounds that `BCRYPT_ROUNDS` sets:

```go
// database/seeders/users.go
package seeders

import (
	"context"

	"github.com/laravel/go-framework/event"
	"github.com/laravel/go-framework/hash"
	"github.com/laravel/go-framework/model"

	"app/models"
)

func users(ctx context.Context) error {
	password, err := hash.Make(ctx, "password")
	if err != nil {
		return err
	}

	user := models.User{Name: "Taylor", Email: "taylor@laravel.com", Password: password}

	return model.Create(event.Muted(ctx), &user)
}
```

<a name="writing-many-rows"></a>
### Writing many rows

Writing out fifty products by hand is tedious, so build them in a loop instead. For example, this seeder creates fifty products with the `Product` model from the [models guide](models.md#upserts), each with a random price:

```go
// database/seeders/products.go
package seeders

import (
	"context"
	"fmt"
	"math/rand/v2"

	"github.com/laravel/go-framework/model"

	"app/models"
)

func products(ctx context.Context) error {
	for i := range 50 {
		product := models.Product{
			SKU:   fmt.Sprintf("SKU-%03d", i+1),
			Name:  fmt.Sprintf("Product %d", i+1),
			Price: rand.Int64N(10_000) + 100,
		}
		if err := model.Create(ctx, &product); err != nil {
			return err
		}
	}

	return nil
}
```

If you'd like realistic values in each column, such as names and email addresses, use [model factories](factories.md#using-factories-in-seeders). A user factory also hashes the password once and reuses the hash for every user it creates.

`model.Create` runs one insert for each product. When you seed thousands of rows and don't need them back as models, build a slice and pass it to [`model.InsertMany`](models.md#creating-many-models), which writes many rows in each statement. `InsertMany` sets the timestamps, but runs no hooks and dispatches no events.

<a name="calling-other-seeders"></a>
### Calling other seeders

When a seeder needs rows that another seeder writes, you may run the other seeder first. For example, comments need posts to belong to. Call `laravel.CallSeeder` with your `ctx` and the other seeder's name. The other seeder's rows join the run's transaction:

```go
// database/seeders/comments.go
package seeders

import (
	"context"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/db"
)

func comments(ctx context.Context) error {
	if err := laravel.CallSeeder(ctx, "posts"); err != nil {
		return err
	}

	var posts []int64
	if err := db.Table("posts").Pluck(ctx, "id", &posts); err != nil {
		return err
	}
	for _, post := range posts {
		if err := db.Table("comments").Insert(ctx, db.Values{"post_id": post, "body": "First!"}); err != nil {
			return err
		}
	}

	return nil
}
```

Each seeder runs at most once each time you seed, even when `All` lists the seeder and other seeders call it too. So `go run . db:seed comments` seeds the posts first, and `go run . db:seed` with `posts` and `comments` both in `All` still writes the posts only once. The seeder you call runs with the `ctx` you pass, so passing `event.Muted(ctx)` mutes that seeder's events too.

`CallSeeder` returns an error for a name that isn't one of your seeders. It needs a seeding run's `ctx`, so call it from a seeder, not from a command or a handler.

When two seeders need similar rows with different values, such as two teams of different sizes, write a plain function that takes those values as arguments, and call the function from both seeders.

<a name="seeders-you-can-run-again"></a>
### Seeders you can run again

Running the products seeder twice fails on the `sku` column's unique index, because the products already exist. During development, that's rarely a problem, because `migrate:fresh --seed` starts from an empty database.

A seeder you run in production, such as one that adds new roles, should be safe to run again. Find or create its rows with [`model.FirstOrCreate`](models.md#finding-or-creating-models), `model.UpdateOrCreate`, or `model.Upsert`, or insert them with `InsertOrIgnore`, as the `roles` seeder on this page does. Each of these functions needs a unique index on the columns that identify a row.

Rows that your code needs before it can run, such as a setting it reads on every request, belong in a [migration](migrations.md) instead. A migration runs once on every database, as part of every deploy.

<a name="running-seeders"></a>
## Running seeders

`db:seed` runs every seeder in `All`, in order. To run only one seeder, pass its name:

```shell
go run . db:seed
go run . db:seed roles
```

`db:seed` prints each seeder as it starts:

```text
◇ Seeding `roles`...
◇ Seeding `products`...
◆ Database seeded.
```

When you run one seeder alone, the seeders listed before it don't run, so the rows it needs, such as the users that posts belong to, must already exist. To make a seeder bring its own dependencies, call them with [`CallSeeder`](#calling-other-seeders).

An installed [package](packages.md#seeders) may add seeders of its own, such as a billing package's plans. `db:seed` runs the package's seeders before yours, so your seeders may use their rows.

Every seeder in a run shares one transaction, so if one seeder fails, Laravel keeps nothing that any seeder wrote. Fix the seeder, and run `db:seed` again. On MySQL and MariaDB, a statement that changes a table, such as `truncate`, commits the transaction early, so the rows written before that statement stay.

<a name="seeding-after-migrating"></a>
### Seeding after migrating

To rebuild your development database and seed it in one step, pass `--seed` to `migrate:fresh`. `migrate` takes `--seed` too, and seeds the database after it runs the pending migrations:

```shell
go run . migrate:fresh --seed
```

To run one seeder instead of every seeder in `All`, such as the seeder that fills your posts, pass its name to `--seeder`. Laravel checks the name before it migrates, so a misspelled seeder doesn't leave you with an empty database:

```shell
go run . migrate:fresh --seeder posts
```

<a name="choosing-a-connection"></a>
### Choosing a connection

Seeders write to the default database. To seed another [connection](database.md#using-more-than-one-database), such as a reporting database, pass its name to `--database`. The seeders' `ctx` then carries a transaction on that connection:

```shell
go run . db:seed --database reporting
```

<a name="forcing-seeders-to-run-in-production"></a>
### Forcing seeders to run in production

Seeding can change or replace data, so `db:seed` asks for confirmation in production, as `migrate` does. To seed without the prompt, such as in a deploy script, pass `--force`. On a server, run your compiled binary instead of `go run .`:

```shell
./app db:seed roles --force
```

<a name="seeding-in-tests"></a>
## Seeding in tests

A test that checks a page of products needs products in the database. The test client's `Seed` method runs your seeders by name in the test's transaction. With [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database), Laravel rolls back that transaction when the test ends, so the seeded rows disappear. With no names, `Seed` runs every seeder, as `db:seed` does:

```go
// tests/feature/products_test.go
package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheCatalogListsTheProducts(t *testing.T) {
	client := tests.New(t)

	client.Seed("products").Get("/products").AssertOK()
	client.AssertDatabaseCount("products", 50)
}
```

When most of your tests need the same rows, such as your roles, you may seed each copy of the test database once, right after its migrations, with `laraveltest.SeedOnce("roles")`. To learn where to pass that option, check out the [testing guide's section on seeding the database](testing.md#seeding-the-database).
