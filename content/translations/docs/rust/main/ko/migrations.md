<!-- # Database: Migrations -->
# Database: Migrations

<!--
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
    - [Rebuilding after adding a migration](#rebuilding-after-adding-a-migration)
    - [Package migrations](#package-migrations)
- [Testing](#testing)

<a name="introduction"></a>
-->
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
    - [Rebuilding after adding a migration](#rebuilding-after-adding-a-migration)
    - [Package migrations](#package-migrations)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Migrations are like version control for your database. They let your team define the schema in code and share it. If you've ever had to tell a teammate to add a column to their local database after they pulled your changes, you've faced the problem that migrations solve. -->
마이그레이션은 데이터베이스의 버전 관리와 같습니다. 팀이 스키마를 코드로 정의하고 공유할 수 있게 해 줍니다. 팀원이 변경 사항을 가져온 후 로컬 데이터베이스에 컬럼을 추가하라고 알려 줘야 했던 적이 있다면, 마이그레이션이 해결하는 문제를 겪어 본 것입니다.

<!-- Each migration is a Rust file in `database/migrations` that changes your schema with the [schema builder](schema.md) or with SQL. Laravel records each migration it runs in a `migrations` table, so the `migrate` command runs only the ones that a database hasn't seen. Migrations compile into your application's binary, so a deployed server runs them without your source files. -->
각 마이그레이션은 `database/migrations`에 있는 Rust 파일로, [schema builder](schema.md) 또는 SQL로 스키마를 변경합니다. Laravel은 실행한 각 마이그레이션을 `migrations` 테이블에 기록하므로, `migrate` 명령은 해당 데이터베이스에서 아직 실행하지 않은 마이그레이션만 실행합니다. 마이그레이션은 애플리케이션 바이너리에 포함되어 컴파일되므로, 배포된 서버에서는 소스 파일 없이도 실행할 수 있습니다.

<a name="generating-migrations"></a>
<!-- ## Generating migrations -->
## Generating migrations

<!-- You may use the `make:migration` command to generate a migration. It writes a file in `database/migrations` whose name starts with the current UTC time, so your migrations run in the order you create them: -->
`make:migration` 명령으로 마이그레이션을 생성할 수 있습니다. 이 명령은 `database/migrations`에 현재 UTC 시간으로 시작하는 이름의 파일을 작성하므로, 마이그레이션은 생성한 순서대로 실행됩니다:

```shell
cargo run -- make:migration create_posts_table
```

<!-- `make:migration` uses the migration's name to guess the table and whether the migration creates it. A name such as `create_posts_table` or `create_posts` starts the migration with a new `posts` table that has an `id` and timestamps, ready for your columns. A name such as `add_slug_to_posts_table` starts it with an empty `alter("posts", ..)` for you to fill in, because Laravel takes the table from after the last `_to_`, `_from_`, or `_in_` in the name. -->
`make:migration`는 마이그레이션 이름을 사용해 테이블과 해당 마이그레이션이 테이블을 생성하는지 여부를 추정합니다. `create_posts_table` 또는 `create_posts`와 같은 이름을 사용하면, `id` 및 타임스탬프가 있고 컬럼을 추가할 준비가 된 새 `posts` 테이블로 마이그레이션이 시작됩니다. `add_slug_to_posts_table`와 같은 이름을 사용하면 직접 내용을 채울 수 있도록 비어 있는 `alter("posts", ..)`로 시작됩니다. Laravel이 이름에서 마지막 `_to_`, `_from_` 또는 `_in_` 뒤에 오는 부분을 테이블 이름으로 사용하기 때문입니다.

<!-- When the name doesn't say which table, the migration starts empty. You may also name the table yourself, with `--create=posts` for a new table or `--table=posts` for an existing one. -->
이름에 어떤 테이블인지 나타나 있지 않으면 마이그레이션은 빈 상태로 시작됩니다. 새 테이블에는 `--create=posts`를, 기존 테이블에는 `--table=posts`를 사용해 테이블 이름을 직접 지정할 수도 있습니다.

<a name="migration-structure"></a>
<!-- ## Migration structure -->
## Migration structure

<!-- A migration has one public `migrate` function, which Laravel calls once on each database. Here's the `create_posts_table` migration from above, after you add a post's columns. The [schema builder](schema.md) writes the SQL for your connection's database, so the same migration runs on PostgreSQL, MySQL, MariaDB, and SQLite: -->
마이그레이션에는 공개 `migrate` 함수가 하나 있으며, Laravel은 각 데이터베이스에서 이 함수를 한 번 호출합니다. 다음은 위의 `create_posts_table` 마이그레이션에 게시물의 컬럼을 추가한 모습입니다. [schema builder](schema.md)는 연결된 데이터베이스에 맞는 SQL을 작성하므로, 동일한 마이그레이션을 PostgreSQL, MySQL, MariaDB, SQLite에서 실행할 수 있습니다:

```rust
// database/migrations/2026_10_27_143000_create_posts_table.rs
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("posts", |table| {
            table.id();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("title");
            table.timestamp("published_at").nullable();
            table.timestamps();

            table.index(["user_id", "published_at"]);
        })
        .await
}
```

<!-- The schema builder guide covers every column type, index, and constraint you can add. A migration may also run SQL with the same [query API](database.md#raw-queries) as the rest of your application, such as `db::query!` to fill in a new column for existing rows. `migrate` runs inside your application, so `config()` and the container work there too. -->
스키마 빌더 가이드에서는 추가할 수 있는 모든 컬럼 타입, 인덱스, 제약 조건을 다룹니다. 마이그레이션은 애플리케이션의 다른 부분과 동일한 [query API](database.md#raw-queries)를 사용해 SQL을 실행할 수도 있습니다. 예를 들어 `db::query!`로 기존 행의 새 컬럼을 채울 수 있습니다. `migrate`는 애플리케이션 내부에서 실행되므로, 그 안에서도 `config()`와 컨테이너가 작동합니다.

<!-- A migration that takes `&mut AnyTransaction<'_>`, as this one does, runs in a transaction, and Laravel records the migration in that same transaction. On PostgreSQL and SQLite, a failed migration leaves neither its changes nor its record behind, so you can fix the migration and run it again. Every query on the migration's connection joins the transaction, as in any [transaction](database.md#transactions). -->
이 마이그레이션처럼 `&mut AnyTransaction<'_>`를 받는 마이그레이션은 트랜잭션 안에서 실행되며, Laravel은 동일한 트랜잭션에 마이그레이션을 기록합니다. PostgreSQL과 SQLite에서는 마이그레이션이 실패하면 변경 사항도 실행 기록도 남지 않으므로, 마이그레이션을 수정한 뒤 다시 실행할 수 있습니다. 모든 [transaction](database.md#transactions)에서와 마찬가지로, 마이그레이션의 연결에서 실행되는 모든 쿼리는 해당 트랜잭션에 참여합니다.

<!-- MySQL and MariaDB commit the transaction when they run a statement that changes a table, such as `CREATE TABLE`, and each statement after it commits as it runs. On those databases, a failed migration can leave its earlier changes behind for you to undo by hand, so give each table change its own migration. -->
MySQL과 MariaDB는 `CREATE TABLE`처럼 테이블을 변경하는 문을 실행할 때 트랜잭션을 커밋하며, 그 이후의 각 문도 실행될 때마다 커밋됩니다. 이러한 데이터베이스에서는 마이그레이션이 실패해도 앞서 수행한 변경 사항이 남아 수동으로 되돌려야 할 수 있으므로, 각 테이블 변경을 별도의 마이그레이션으로 작성하세요.

<a name="changing-a-migration-that-has-run"></a>
<!-- ### Changing a migration that has run -->
### Changing a migration that has run

<!-- Migrations only run forward. There's no `down` function and no command that rolls a migration back. To change or undo what a migration did, add a new migration, such as one that drops a column an earlier migration added: -->
마이그레이션은 순방향으로만 실행됩니다. `down` 함수도 없고 마이그레이션을 롤백하는 명령도 없습니다. 마이그레이션이 수행한 작업을 변경하거나 되돌리려면, 이전 마이그레이션에서 추가한 컬럼을 삭제하는 다음 예와 같이 새 마이그레이션을 추가하세요:

```rust
// database/migrations/2026_11_02_090000_drop_posts_published_at.rs
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("posts", |table| {
            table.drop_column("published_at");
        })
        .await
}
```

<!-- Laravel records each migration by its file name, without `.rs`. Once another database, such as production, has run a migration, don't edit or rename it. That database never runs an edited migration, and it runs a renamed one a second time. When only your development database has run it, you may edit the migration, then rebuild the database with [`migrate:fresh`](#dropping-all-tables). -->
Laravel은 `.rs`를 제외한 파일 이름으로 각 마이그레이션을 기록합니다. 프로덕션 같은 다른 데이터베이스에서 마이그레이션을 실행한 뒤에는 해당 마이그레이션을 수정하거나 이름을 바꾸지 마세요. 해당 데이터베이스는 수정된 마이그레이션을 다시 실행하지 않으며, 이름이 바뀐 마이그레이션은 한 번 더 실행합니다. 개발 데이터베이스에서만 실행한 경우에는 마이그레이션을 수정한 다음 [`migrate:fresh`](#dropping-all-tables)로 데이터베이스를 다시 구축할 수 있습니다.

<a name="running-a-migration-without-a-transaction"></a>
<!-- ### Running a migration without a transaction -->
### Running a migration without a transaction

<!-- Some statements can't run in a transaction, such as an [`online`](schema.md#changing-large-tables) index build on PostgreSQL. A large backfill may also need to commit in chunks rather than hold one long transaction open. To run a migration without a transaction, take `&AnyConnection` instead: -->
PostgreSQL의 [`online`](schema.md#changing-large-tables) 인덱스 생성처럼 일부 문은 트랜잭션 안에서 실행할 수 없습니다. 대규모 백필 작업도 하나의 트랜잭션을 오래 열어 두는 대신 나누어 커밋해야 할 수 있습니다. 트랜잭션 없이 마이그레이션을 실행하려면 대신 `&AnyConnection`를 받도록 하세요:

```rust
// database/migrations/2026_10_27_160000_index_posts_slug.rs
use laravel::db::AnyConnection;

pub async fn migrate(db: &AnyConnection) -> laravel::Result<()> {
    // A failed concurrent build leaves an invalid index behind, so drop it before trying again.
    db.query("DROP INDEX CONCURRENTLY IF EXISTS posts_slug_index").statement().await?;

    db.schema()
        .alter("posts", |table| {
            table.index("slug").online();
        })
        .await?;

    Ok(())
}
```

<!-- Each statement commits on its own, and Laravel records the migration once `migrate` returns `Ok`. If the migration fails partway, the statements that already ran stay, and the next `migrate` runs the whole migration again. Write these migrations so they're safe to run twice, as the `IF EXISTS` above does. -->
각 문은 개별적으로 커밋되며, Laravel은 `migrate`가 `Ok`를 반환하면 마이그레이션을 기록합니다. 마이그레이션이 도중에 실패하면 이미 실행된 문의 결과는 그대로 남고, 다음 `migrate` 실행 시 마이그레이션 전체가 다시 실행됩니다. 위의 `IF EXISTS`처럼 두 번 실행해도 안전하도록 이러한 마이그레이션을 작성하세요.

<a name="supporting-several-databases"></a>
<!-- ### Supporting several databases -->
### Supporting several databases

<!-- Most applications run on one database and can skip this section. A package's migrations, though, run on whichever database each application uses. The schema builder writes each database's SQL for you, but Laravel doesn't translate raw SQL. When a migration needs SQL that the schema builder doesn't write, match on the connection's driver: -->
대부분의 애플리케이션은 하나의 데이터베이스에서 실행되므로 이 절을 건너뛰어도 됩니다. 하지만 패키지의 마이그레이션은 각 애플리케이션이 사용하는 데이터베이스에서 실행됩니다. 스키마 빌더는 각 데이터베이스에 맞는 SQL을 작성해 주지만, Laravel은 원시 SQL을 변환하지 않습니다. 마이그레이션에 스키마 빌더가 작성하지 않는 SQL이 필요하다면 연결의 드라이버를 기준으로 match를 사용하세요:

```rust
// database/migrations/2026_10_28_090000_index_published_posts.rs
use laravel::db::{AnyTransaction, Driver};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    // MySQL and MariaDB have no partial indexes, so they index every row...
    let sql = match tx.driver() {
        Driver::Postgres | Driver::Sqlite => {
            "CREATE INDEX posts_published_at_index ON posts (published_at) WHERE published_at IS NOT NULL"
        }
        Driver::MySql | Driver::MariaDb => "CREATE INDEX posts_published_at_index ON posts (published_at)",
    };

    tx.query(sql).statement().await?;

    Ok(())
}
```

<a name="running-migrations"></a>
<!-- ## Running migrations -->
## Running migrations

<!-- To run every migration that hasn't run yet, use the `migrate` command: -->
아직 실행되지 않은 모든 마이그레이션을 실행하려면 `migrate` 명령을 사용하세요:

```shell
cargo run -- migrate
```

<!-- `migrate` creates the `migrations` table the first time, then runs the pending migrations in name order. If a migration fails, `migrate` stops and prints the database's error with the SQL that caused it. The migrations before it stay applied, so once you fix the failing migration, run `migrate` again to run the rest. -->
`migrate`는 처음 실행할 때 `migrations` 테이블을 생성한 다음, 대기 중인 마이그레이션을 이름순으로 실행합니다. 마이그레이션이 실패하면 `migrate`가 중단되고 데이터베이스의 오류와 오류를 일으킨 SQL을 출력합니다. 그 전에 실행된 마이그레이션은 적용된 상태로 유지되므로, 실패한 마이그레이션을 수정한 후 `migrate`를 다시 실행하여 나머지를 실행하세요.

<a name="creating-a-missing-database"></a>
<!-- ### Creating a missing database -->
### Creating a missing database

<!-- On a new machine, your connection may name a database that doesn't exist yet. On PostgreSQL, MySQL, and MariaDB, `migrate` and `migrate:fresh` offer to create it, and `--force` creates it without asking. Laravel creates the database with the connection's credentials, so the connection's user needs permission to create databases. -->
새 머신에서는 연결 설정이 아직 존재하지 않는 데이터베이스를 지정할 수 있습니다. PostgreSQL, MySQL, MariaDB에서는 `migrate`와 `migrate:fresh`가 데이터베이스를 생성할지 묻고, `--force`는 묻지 않고 생성합니다. Laravel은 연결의 자격 증명으로 데이터베이스를 생성하므로, 연결에 사용되는 사용자에게 데이터베이스 생성 권한이 필요합니다.

<!-- SQLite creates the database file itself when the connection URL ends in `?mode=rwc`, as the [database guide](database.md#sqlite) shows. -->
[database guide](database.md#sqlite)에 나와 있듯이, 연결 URL이 `?mode=rwc`로 끝나면 SQLite가 데이터베이스 파일을 직접 생성합니다.

<a name="checking-which-migrations-have-run"></a>
<!-- ### Checking which migrations have run -->
### Checking which migrations have run

<!-- `migrate:status` lists every migration and whether it has run. Each time you run `migrate`, the migrations it runs share one batch number: -->
`migrate:status`는 모든 마이그레이션과 각각의 실행 여부를 나열합니다. `migrate`를 실행할 때마다 해당 실행에서 수행되는 마이그레이션은 하나의 배치 번호를 공유합니다:

```text
Migration                                  Batch  Status
2026_09_01_120000_create_audits_table      1      Ran, not registered
2026_10_20_090000_create_teams_table       1      Ran
2026_10_21_110000_add_team_to_users               Pending, out of order
2026_10_27_143000_create_posts_table       2      Ran
2026_10_28_101500_create_comments_table           Pending
```

<!-- `Pending, out of order` marks a pending migration that's older than one that has already run, such as one merged from another branch. `migrate` still runs it. `Ran, not registered` marks a migration that the database has run but your application no longer includes, such as one whose file you deleted or renamed. -->
`Pending, out of order`는 다른 브랜치에서 병합된 마이그레이션처럼 이미 실행된 마이그레이션보다 오래된 대기 중인 마이그레이션을 표시합니다. `migrate`는 이러한 마이그레이션도 실행합니다. `Ran, not registered`는 파일을 삭제하거나 이름을 바꾼 마이그레이션처럼 데이터베이스에서는 실행되었지만 애플리케이션에는 더 이상 포함되어 있지 않은 마이그레이션을 표시합니다.

<a name="dropping-all-tables"></a>
<!-- ### Dropping all tables -->
### Dropping all tables

<!-- While you develop, you'll sometimes want to start over from an empty database. `migrate:fresh` drops every table and view in the database, then runs every migration: -->
개발 중에는 빈 데이터베이스에서 다시 시작하고 싶을 때가 있습니다. `migrate:fresh`는 데이터베이스의 모든 테이블과 뷰를 삭제한 다음, 모든 마이그레이션을 실행합니다:

```shell
cargo run -- migrate:fresh
```

<!-- `migrate:fresh` drops tables that no migration created too, and deletes all of their data, so don't run it against a database that another application shares. -->
`migrate:fresh`는 마이그레이션으로 생성하지 않은 테이블도 삭제하고 해당 테이블의 모든 데이터도 삭제하므로, 다른 애플리케이션이 공유하는 데이터베이스에서는 실행하지 마세요.

<!-- To fill the rebuilt database, pass `--seed`, which runs your [default seeder](seeding.md) after the migrations. `--seeder=posts` runs another seeder instead: -->
다시 구축한 데이터베이스에 데이터를 채우려면 `--seed`를 전달하세요. 그러면 마이그레이션 이후에 [default seeder](seeding.md)가 실행됩니다. `--seeder=posts`는 대신 다른 시더를 실행합니다:

```shell
cargo run -- migrate:fresh --seed
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Migrations run on the default connection. To run them on another, pass `--database` to `migrate`, `migrate:fresh`, or `migrate:status`. While the command runs, that connection is also the default, so a `db::query!` in a migration that names no connection uses it too: -->
마이그레이션은 기본 연결에서 실행됩니다. 다른 연결에서 실행하려면 `migrate`, `migrate:fresh` 또는 `migrate:status`에 `--database`을 전달하세요. 명령이 실행되는 동안에는 해당 연결이 기본 연결이 되므로, 연결을 지정하지 않은 마이그레이션의 `db::query!`도 해당 연결을 사용합니다:

```shell
cargo run -- migrate --database reporting
```

<a name="running-migrations-in-production"></a>
<!-- ### Running migrations in production -->
### Running migrations in production

<!-- Some migrations destroy data, such as one that drops a column. To protect your production database, `migrate` and `migrate:fresh` ask for confirmation when `APP_ENV` is `production` or isn't set. To run without the prompt, such as in a deploy script, pass `--force`. On a server, you run your compiled binary instead of `cargo run`: -->
열을 삭제하는 마이그레이션처럼 일부 마이그레이션은 데이터를 파괴합니다. 프로덕션 데이터베이스를 보호하기 위해 `migrate`과 `migrate:fresh`은 `APP_ENV`가 `production`이거나 설정되지 않은 경우 확인을 요청합니다. 배포 스크립트에서처럼 확인 메시지 없이 실행하려면 `--force`을 전달하세요. 서버에서는 `cargo run` 대신 컴파일된 바이너리를 실행합니다:

```shell
./app migrate --force
```

<!-- If you deploy to several servers, run `migrate` from only one of them. `migrate` doesn't lock the database, so two servers that run it at the same time can both run the same migration. -->
여러 서버에 배포하는 경우, 그중 한 서버에서만 `migrate`을 실행하세요. `migrate`은 데이터베이스를 잠그지 않으므로, 두 서버에서 동시에 실행하면 양쪽 모두 같은 마이그레이션을 실행할 수 있습니다.

<a name="registering-migrations"></a>
<!-- ## Registering migrations -->
## Registering migrations

<!-- The skeleton registers its `database/migrations` directory in `src/app.rs`, so every migration you add there runs without more setup: -->
스켈레톤은 `src/app.rs`에 `database/migrations` 디렉터리를 등록하므로, 해당 디렉터리에 추가하는 모든 마이그레이션은 추가 설정 없이 실행됩니다:

```rust
use laravel::Application;
use laravel::foundation::ApplicationBuilder;

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(laravel::db::migrations!("database/migrations"))
        // ...
}
```

<!-- `migrations!` reads the directory when your application compiles and includes each `.rs` file in it. It doesn't read subdirectories, so keep each migration directly in the directory. -->
`migrations!`은 애플리케이션이 컴파일될 때 디렉터리를 읽고 그 안의 각 `.rs` 파일을 포함합니다. 하위 디렉터리는 읽지 않으므로 각 마이그레이션을 해당 디렉터리에 직접 저장하세요.

<a name="rebuilding-after-adding-a-migration"></a>
<!-- ### Rebuilding after adding a migration -->
### Rebuilding after adding a migration

<!-- Cargo rebuilds your application when you edit a migration, but it doesn't notice an added or deleted one on its own. The skeleton's `build.rs` tells Cargo to watch the migrations directory: -->
Cargo는 마이그레이션을 수정하면 애플리케이션을 다시 빌드하지만, 마이그레이션이 추가되거나 삭제된 것은 자체적으로 감지하지 못합니다. 스켈레톤의 `build.rs`은 Cargo에 마이그레이션 디렉터리를 감시하도록 지시합니다:

```rust
// build.rs
fn main() {
    println!("cargo::rerun-if-changed=database/migrations");
}
```

<!-- If you move your migrations, change the path in both places. -->
마이그레이션을 이동하면 두 곳의 경로를 모두 변경하세요.

<a name="package-migrations"></a>
<!-- ### Package migrations -->
### Package migrations

<!-- A package that needs tables of its own may ship migrations with it. It registers them in its [service provider's](providers.md) `register` method, and applications run them along with their own, in name order: -->
자체 테이블이 필요한 패키지는 마이그레이션을 함께 제공할 수 있습니다. 패키지는 자신의 [service provider's](providers.md) `register` 메서드에서 마이그레이션을 등록하며, 애플리케이션은 이를 자체 마이그레이션과 함께 이름순으로 실행합니다:

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.migrations().add(laravel::db::migrations!("database/migrations"));
}
```

<!-- The path is relative to the package's `Cargo.toml`, and the package needs the same `build.rs` as the skeleton, as [Packages](packages.md#migrations) shows. -->
경로는 패키지의 `Cargo.toml`을 기준으로 한 상대 경로이며, [Packages](packages.md#migrations)에 나와 있듯이 패키지에는 스켈레톤과 동일한 `build.rs`이 필요합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that call [`refresh_database`](testing.md#refreshing-the-database), as the skeleton's do, build their database from your migrations. They run the migrations again whenever one changes, so you don't need to rebuild the test database after you edit or add a migration. -->
스켈레톤의 테스트처럼 [`refresh_database`](testing.md#refreshing-the-database)을 호출하는 테스트는 마이그레이션을 기반으로 데이터베이스를 구축합니다. 마이그레이션 중 하나라도 변경되면 마이그레이션을 다시 실행하므로, 마이그레이션을 수정하거나 추가한 후 테스트 데이터베이스를 다시 구축할 필요가 없습니다.
