# Database: Seeding

- [Introduction](#introduction)
- [Writing seeders](#writing-seeders)
    - [Where seeders live](#where-seeders-live)
    - [Using model factories](#using-model-factories)
    - [Calling additional seeders](#calling-additional-seeders)
    - [Muting model events](#muting-model-events)
    - [Seeders you can run again](#seeders-you-can-run-again)
- [Running seeders](#running-seeders)
    - [Seeding after migrating](#seeding-after-migrating)
    - [Choosing a connection](#choosing-a-connection)
    - [Forcing seeders to run in production](#forcing-seeding-production)
- [Seeding in tests](#seeding-in-tests)

<a name="introduction"></a>
## Introduction

Laravel includes the ability to seed your database with test data using seeder functions, giving you a test account, sample records, and baseline reference data right after running migrations.

A seeder is an async function annotated with `#[seeder]`. New applications place seeders in `database/seeders`, and `db:seed` runs the default `database` seeder unless you specify another:

```rust
// database/seeders/mod.rs
use laravel::db::seeder;
use laravel::model::create;

use crate::models::User;

/// Seed the application's database.
#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    // User::factory().count(10).create().await?;

    create!(User::factory() {
        name: "Test User",
        email: "test@example.com",
    })
    .await?;

    Ok(())
}
```

To populate your database using your default seeder, execute the `db:seed` command:

```shell
laravel db:seed
```

<a name="writing-seeders"></a>
## Writing seeders

A seeder takes no parameters and returns `laravel::Result<()>`. Inside a seeder, you may insert records using [`create!`](models.md#creating-models), the [query builder](queries.md), raw SQL, or [model factories](factories.md). The function's name serves as the seeder's CLI name. For example, this seeder creates your application's default roles:

```rust
// database/seeders/roles.rs
use laravel::db::seeder;
use laravel::model::row;

use crate::models::Role;

#[seeder]
pub async fn roles() -> laravel::Result<()> {
    let roles = ["admin", "editor", "viewer"].map(|name| row!(Role { name }));

    Role::upsert(roles, [Role::name], [Role::name]).await?;

    Ok(())
}
```

Because `upsert` matches roles by `name` (assuming a unique index on `name`), re-running this seeder will not insert duplicate rows.

Seeders run inside your application context like [console commands](console.md), so `config()`, `laravel::resolve`, and your models are all available:

```rust
let importer = laravel::resolve::<CatalogImporter>().await?;
```

<a name="where-seeders-live"></a>
### Where seeders live

New applications mount `database/seeders` as the `seeders` module in `src/lib.rs`:

```rust
// src/lib.rs
#[path = "../database/seeders/mod.rs"]
pub mod seeders;
```

Laravel discovers every `#[seeder]` function compiled into your crate automatically, so adding a new seeder only requires declaring its module in `database/seeders/mod.rs`. Re-export the seeder function as well so other seeders and tests can invoke it:

```rust
// database/seeders/mod.rs
mod posts;
mod roles;

pub use posts::posts;
pub use roles::roles;
```

<a name="using-model-factories"></a>
### Using model factories

Writing out columns for dozens of records by hand quickly becomes tedious. You may use [model factories](factories.md) inside seeders to generate realistic test data. For example, this seeder creates ten users with five published posts each:

```rust
// database/seeders/posts.rs
use laravel::db::seeder;

use crate::models::{Post, User};

#[seeder]
pub async fn posts() -> laravel::Result<()> {
    User::factory()
        .count(10)
        .has(User::posts, Post::factory().published().count(5))
        .create()
        .await?;

    Ok(())
}
```

When seeding thousands of rows that you do not need returned as model instances, call [`insert`](factories.md#inserting-many-rows) on the factory instead of `create` to write rows in bulk statements rather than one insert per record.

<a name="calling-additional-seeders"></a>
### Calling additional seeders

As your seed data grows, split it into focused seeder functions and invoke them in order from your default `database` seeder:

```rust
#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    roles().await?;
    posts().await?;
    comments().await?;

    Ok(())
}
```

Each seeder executes at most once per `db:seed` run, even when multiple seeders call it. That means a seeder can safely call the seeders it depends on without creating duplicate records. For example, `comments` calls `super::posts()` so running `db:seed comments` on its own still has posts to comment on:

```rust
// database/seeders/comments.rs
use laravel::db::seeder;

use crate::models::{Comment, Post, User};

#[seeder]
pub async fn comments() -> laravel::Result<()> {
    super::posts().await?;

    let users = User::all().await?;
    let posts = Post::all().await?;

    Comment::factory()
        .count(300)
        .recycle(&users)
        .recycle(&posts)
        .insert()
        .await?;

    Ok(())
}
```

If you need a reusable helper that runs multiple times with different arguments, such as creating two teams of different sizes, write a regular `async fn` instead of a `#[seeder]` and call it from your seeders.

<a name="muting-model-events"></a>
### Muting model events

When seeding development data, you typically do not want model events firing side effects such as welcome emails. Adding `without_events` to `#[seeder(without_events)]` mutes [model events](models.md#muting-events) for that seeder and every seeder it calls, so listeners like `Created<User>` will not run:

```rust
// database/seeders/users.rs
use laravel::db::seeder;

use crate::models::User;

#[seeder(without_events)]
pub async fn users() -> laravel::Result<()> {
    User::factory().count(50).create().await?;

    Ok(())
}
```

Model hooks still execute, so fields populated in a `creating` hook (such as slugs) are still set. The default `database` seeder enables `without_events` out of the box.

<a name="seeders-you-can-run-again"></a>
### Seeders you can run again

Running the default seeder twice fails on the `email` column's unique index because the test user already exists. During local development, `migrate:fresh --seed` avoids this by starting from an empty database. For a seeder you intend to run in production, such as one that adds default roles, make it idempotent using [`first_or_create`](models.md#finding-or-creating-models), `update_or_create`, or `upsert` (as in the `roles` seeder above).

When passing a factory to `first_or_create`, include the lookup columns in the factory attributes as well:

```rust
User::first_or_create(
    User::email.eq("test@example.com"),
    create!(User::factory() { name: "Test User", email: "test@example.com" }),
)
.await?;
```

Without overriding `email` in the factory, each run would generate a random email address and insert a duplicate user.

Required reference data that your application depends on before handling requests belongs in a [migration](migrations.md), so it runs once per database during every deployment.

<a name="running-seeders"></a>
## Running seeders

Run `db:seed` to execute your default seeder, or pass a seeder's name to run only that seeder:

```shell
laravel db:seed
laravel db:seed posts
```

`db:seed` prints each completed seeder alongside its execution time:

```text
◆ roles  2.1ms
◆ posts  118.0ms
◆ comments  41.6ms
◆ database  163.2ms
◆ Database seeded.
```

Laravel wraps each `db:seed` invocation in a single transaction, so if any seeder fails, all changes are rolled back cleanly. On MySQL and MariaDB, statements like `TRUNCATE` or `CREATE TABLE` trigger an implicit commit, so rows inserted before them are kept.

If foreign key constraints make insertion order difficult, wrap the operation in [`without_foreign_key_constraints`](schema.md#turning-foreign-key-checks-off) (on PostgreSQL, this applies only to foreign keys defined with `.deferrable()`).

<a name="seeding-after-migrating"></a>
### Seeding after migrating

To rebuild and seed your development database in one command, pass `--seed` to `migrate:fresh` (or `--seeder=posts` to run a specific seeder). The `migrate` command accepts the same options:

```shell
laravel migrate:fresh --seed
laravel migrate:fresh --seeder=posts
```

<a name="choosing-a-connection"></a>
### Choosing a connection

Seeders run against your default connection unless you specify another with `--database`. While the command runs, that connection becomes the default so your models and queries target it automatically:

```shell
laravel db:seed --database=reporting
```

<a name="forcing-seeding-production"></a>
### Forcing seeders to run in production

Because seeding can modify or overwrite data, `db:seed` prompts for confirmation in production. Pass `--force` to run without prompting, such as in a deployment script:

```shell
./app db:seed roles --force
```

<a name="seeding-in-tests"></a>
## Seeding in tests

To run seeders inside your test suite (for a single test, before every test, or once per test database), check out the [testing guide's section on seeding the database](testing.md#seeding-the-database).
