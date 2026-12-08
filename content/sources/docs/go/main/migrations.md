# Database: migrations

- [Introduction](#introduction)
- [Generating migrations](#generating-migrations)
- [Migration structure](#migration-structure)
    - [Changing a migration that has run](#changing-a-migration-that-has-run)
    - [Running a migration without a transaction](#running-a-migration-without-a-transaction)
    - [Supporting several databases](#supporting-several-databases)
- [Running migrations](#running-migrations)
    - [Creating a missing database](#creating-a-missing-database)
    - [Checking which migrations have run](#checking-which-migrations-have-run)
    - [Dropping all tables](#dropping-all-tables)
    - [Choosing a connection](#choosing-a-connection)
    - [Running migrations in production](#running-migrations-in-production)
- [Registering migrations](#registering-migrations)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Migrations are like version control for your database. They let your team define the schema in code and share it. If you've ever had to tell a teammate to add a column to their local database after they pulled your changes, you've faced the problem that migrations solve.

Each migration is a Go function in `database/migrations` that changes your schema with the [schema builder](schema.md) or with SQL. Laravel records each migration it runs in a `migrations` table, so the `migrate` command runs only the ones that a database hasn't seen. Migrations compile into your application's binary, so a deployed server runs them without your source files.

<a name="generating-migrations"></a>
## Generating migrations

You may use the `make:migration` command to generate a migration. It writes a file in `database/migrations` whose name starts with the current UTC time, so your migrations run in the order you create them:

```shell
go run . make:migration create_posts_table
```

The command also adds the migration to the `All` list in `database/migrations/migrations.go`, which is how your application finds the migration. To learn why Go migrations need a list and how your application reads it, check out [Registering migrations](#registering-migrations).

`make:migration` uses the migration's name to guess the table and whether the migration creates that table. A name such as `create_posts_table` starts the migration with a new `posts` table that has an `id` and timestamps, ready for your columns. A name such as `add_slug_to_posts_table` starts the migration with an empty `Alter` of `posts` for you to fill in.

If the name doesn't say which table, you may name the table yourself, with `--create=posts` for a new table or `--table=posts` for an existing one:

```shell
go run . make:migration add_featured_flag --table=posts
```

<a name="migration-structure"></a>
## Migration structure

A migration is a function that takes a context and returns an error, and Laravel calls the function once on each database. `make:migration` names the function after the migration, so `create_posts_table` becomes `createPostsTable`. For example, this is the `create_posts_table` migration after you add a post's columns. The [schema builder](schema.md) writes the SQL for your database, so the same migration runs on PostgreSQL, MySQL, MariaDB, and SQLite:

```go
// database/migrations/2026_11_10_120000_create_posts_table.go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
)

func createPostsTable(ctx context.Context) error {
	return schema.Create(ctx, "posts", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.String("title")
		table.Timestamp("published_at").Nullable()
		table.Timestamps()

		table.Index("user_id", "published_at")
	})
}
```

To see every column type, index, and foreign key you may add, check out the [schema builder guide](schema.md). A migration may also run SQL with `db.Exec`, or read and write rows with [`db.Table`](queries.md) or [models](models.md), such as to fill in a new column for existing rows. The migration's `ctx` carries its transaction, so the schema builder calls, queries, and model writes that run with `ctx` all join that transaction.

Laravel records the migration in the same transaction. On PostgreSQL and SQLite, a failed migration leaves neither its changes nor its record behind, so you can fix the migration and run `migrate` again.

MySQL and MariaDB commit the transaction when they run a statement that changes a table, such as `CREATE TABLE`. On those databases, a failed migration can leave its earlier changes behind for you to undo by hand, so give each table change its own migration.

<a name="changing-a-migration-that-has-run"></a>
### Changing a migration that has run

Migrations only run forward. There's no `down` function and no command that rolls a migration back. To change or undo what a migration did, add a new migration, such as one that drops a column an earlier migration added:

```go
// database/migrations/2026_11_12_090000_drop_posts_published_at.go
func dropPostsPublishedAt(ctx context.Context) error {
	return schema.Alter(ctx, "posts", func(table *schema.Blueprint) {
		table.DropColumn("published_at")
	})
}
```

Laravel records each migration by the `Name` that `All` gives it, which `make:migration` sets to the file's name without `.go`. Once another database, such as production, has run a migration, don't edit or rename that migration. The other database never runs an edited migration again, and it runs a renamed migration a second time.

If only your development database has run the migration, you may edit the migration, then rebuild your database with [`migrate:fresh`](#dropping-all-tables).

<a name="running-a-migration-without-a-transaction"></a>
### Running a migration without a transaction

Some statements can't run in a transaction, such as an [`Online`](schema.md#creating-indexes) index build on PostgreSQL. A large backfill may also need to commit in chunks rather than hold one long transaction open. To run a migration without a transaction, set `NoTransaction` on its entry in `All`:

```go
// database/migrations/migrations.go
var All = []db.Migration{
	// ...
	{Name: "2026_11_10_160000_index_posts_slug", Run: indexPostsSlug, NoTransaction: true},
}
```

The migration's `ctx` then carries the connection pool instead of a transaction. For example, this migration builds an index on PostgreSQL without blocking writes to `posts`:

```go
// database/migrations/2026_11_10_160000_index_posts_slug.go
func indexPostsSlug(ctx context.Context) error {
	// A failed concurrent build leaves an invalid index behind, so drop it before trying again.
	if _, err := db.Exec(ctx, "drop index concurrently if exists posts_slug_index"); err != nil {
		return err
	}

	return schema.Alter(ctx, "posts", func(table *schema.Blueprint) {
		table.Index("slug").Online()
	})
}
```

Each statement commits on its own, and Laravel records the migration once the function returns nil. If the migration fails partway, the statements that already ran stay applied, and the next `migrate` runs the whole migration again. Write these migrations so they're safe to run twice, such as with the `if exists` in this example.

<a name="supporting-several-databases"></a>
### Supporting several databases

Most applications run on one database and can skip this section. A [package's](packages.md) migrations, though, run on whichever database each application uses. The schema builder writes each database's SQL for you, but Laravel sends the SQL you pass to `db.Exec` exactly as you wrote it. When a migration needs SQL that the schema builder doesn't write, check the connection's dialect with `db.From(ctx).Dialect()`:

```go
// database/migrations/2026_11_11_090000_index_published_posts.go
func indexPublishedPosts(ctx context.Context) error {
	sql := "create index posts_published_at_index on posts (published_at) where published_at is not null"
	if dialect := db.From(ctx).Dialect(); dialect == db.MySQL || dialect == db.MariaDB {
		// MySQL and MariaDB have no partial indexes, so they index every row.
		sql = "create index posts_published_at_index on posts (published_at)"
	}

	_, err := db.Exec(ctx, sql)

	return err
}
```

<a name="running-migrations"></a>
## Running migrations

To run every migration that hasn't run yet, use the `migrate` command:

```shell
go run . migrate
```

`migrate` creates the `migrations` table the first time, then runs the pending migrations in name order. If a migration fails, `migrate` stops and prints the database's error with the SQL that caused it. The migrations before it stay applied, so once you fix the failing migration, run `migrate` again to run the rest.

When several servers deploy at once, each server may run `migrate`. The command holds a database lock while it runs, so each migration still runs only once.

<a name="creating-a-missing-database"></a>
### Creating a missing database

On a new machine, `DATABASE_URL` may name a database that doesn't exist yet. `migrate` and `migrate:fresh` offer to create the database, and `--force` creates the database without asking. Laravel connects with the URL's credentials, so the URL's user needs permission to create databases. A SQLite database is never missing, because SQLite creates the file when it opens the database.

<a name="checking-which-migrations-have-run"></a>
### Checking which migrations have run

To see which migrations a database has run, use the `migrate:status` command. Each time you run `migrate`, the migrations that run together share one batch number:

```text
Migration                                Batch  Status
2026_09_01_120000_create_audits_table    1      Ran, not registered
2026_10_20_090000_create_teams_table     1      Ran
2026_10_21_110000_add_team_to_users             Pending, out of order
2026_10_27_143000_create_posts_table     2      Ran
2026_10_28_101500_create_comments_table         Pending
```

`Pending, out of order` marks a pending migration that's older than one that has already run, such as one merged from another branch. `migrate` still runs it. `Ran, not registered` marks a migration that the database has run but `All` no longer lists, such as one you deleted or renamed.

When `database/migrations` has a migration file that `All` doesn't list, `migrate:status` warns about it, because `migrate` doesn't run it.

<a name="dropping-all-tables"></a>
### Dropping all tables

While you develop, you'll sometimes want to start over from an empty database. `migrate:fresh` drops every table and view in the database, then runs every migration:

```shell
go run . migrate:fresh
```

`migrate:fresh` also drops tables that no migration created, and deletes all of their data, so don't run the command against a database that another application shares.

To fill the new tables with rows to work with, pass `--seed`, which runs your [seeders](seeding.md) after the migrations. `migrate` takes `--seed` too:

```shell
go run . migrate:fresh --seed
```

To run one seeder instead of all of them, such as the seeder that fills your posts, pass its name to `--seeder`:

```shell
go run . migrate:fresh --seeder posts
```

<a name="choosing-a-connection"></a>
### Choosing a connection

Migrations run on the default database, the one that `DATABASE_URL` names. When your application has [another connection](database.md#using-more-than-one-database), such as a reporting database, pass its name to `--database`, which `migrate`, `migrate:fresh`, and `migrate:status` all take:

```shell
go run . migrate --database reporting
```

The command runs every migration in `All` on that connection and keeps a separate `migrations` table there, so each database records which migrations it has run. Each migration runs on the connection its `ctx` carries, so the migration changes whichever database the command chose.

<a name="running-migrations-in-production"></a>
### Running migrations in production

Some migrations destroy data, such as a migration that drops a column. To protect your production database, `migrate` and `migrate:fresh` ask for confirmation when `APP_ENV` is `production` or isn't set. To run without the prompt, such as in a deploy script, pass `--force`. On a server, run your compiled binary instead of `go run .`:

```shell
./app migrate --force
```

If there's no terminal to ask for confirmation, the command stops, so a deploy script without `--force` fails rather than waiting.

<a name="registering-migrations"></a>
## Registering migrations

Go can't discover the functions in a directory at run time, so `database/migrations/migrations.go` lists your migrations in `All`. `make:migration` adds each new migration to the end of the list:

```go
// database/migrations/migrations.go
package migrations

import "github.com/laravel/go-framework/db"

// All are the application's migrations, which migrate runs in name order.
var All = []db.Migration{
	{Name: "2026_11_10_120000_create_posts_table", Run: createPostsTable},
	{Name: "2026_11_10_160000_index_posts_slug", Run: indexPostsSlug, NoTransaction: true},
}
```

New applications pass the list to Laravel in `bootstrap/app.go`:

```go
return laravel.Options{
	// ...
	Migrations: migrations.All,
}
```

`migrate` runs the migrations in name order, whatever their order in `All`, so a migration you merge from another branch may go anywhere in the list. If two migrations share a name, `migrate` refuses to run either one.

An installed [package](packages.md#migrations) may add migrations of its own, such as the table a billing package stores invoices in. `migrate` runs the package's migrations together with yours, in name order.

<a name="testing"></a>
## Testing

Tests that use [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database) build their database from your migrations. Whenever your code has changed, the test binary rebuilds its test database from every migration, so you don't need to migrate the test database yourself after you add or edit a migration.
