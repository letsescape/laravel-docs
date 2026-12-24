<!-- # Database: Migrations -->
# Database: Migrations

- [Introduction](#introduction)
- [Generating migrations](#generating-migrations)
- [Migration structure](#migration-structure)
    - [Framework tables](#framework-tables)
    - [Changing a migration that has run](#changing-a-migration-that-has-run)
    - [Running a migration without a transaction](#running-a-migration-without-a-transaction)
    - [Supporting several databases](#supporting-several-databases)
- [Running migrations](#running-migrations)
    - [Creating a missing database](#creating-a-missing-database)
    - [Checking which migrations have run](#checking-which-migrations-have-run)
    - [Rebuilding the database](#rebuilding-the-database)
    - [Choosing a connection](#choosing-a-connection)
    - [Running migrations in production](#running-migrations-in-production)
- [Registering migrations](#registering-migrations)
    - [Rebuilding after adding a migration](#rebuilding-after-adding-a-migration)
    - [Package migrations](#package-migrations)
- [Squashing migrations](#squashing-migrations)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Migrations are like version control for your database. They let your team define the schema in code and share it. If you've ever had to tell a teammate to add a column to their local database after they pulled your changes, you've faced the problem that migrations solve. -->
마이그레이션은 데이터베이스의 버전 관리와 같습니다. 팀이 스키마를 코드로 정의하고 공유하게 해줍니다. 변경 사항을 받은 팀원에게 로컬 데이터베이스에 컬럼을 추가하라고 알려줘야 했다면, 마이그레이션이 해결하는 문제를 겪은 것입니다.

<!-- Each migration is a Rust file in `database/migrations` that changes your schema with the [schema builder](schema.md) or with SQL. Laravel records each migration it runs in a `migrations` table, so the `migrate` command runs only the ones that a database hasn't seen. Migrations compile into your application's binary, so a deployed server runs them without your source files. -->
각 마이그레이션은 `database/migrations`에 있는 Rust 파일이며 [schema builder](schema.md)나 SQL로 스키마를 변경합니다. Laravel은 실행한 마이그레이션을 `migrations` 테이블에 기록하므로 `migrate` 명령어는 해당 데이터베이스에서 아직 실행하지 않은 항목만 실행합니다. 마이그레이션은 애플리케이션 바이너리에 컴파일되므로 배포 서버는 소스 파일 없이 실행할 수 있습니다.

<a name="generating-migrations"></a>
<!-- ## Generating migrations -->
## Generating migrations

<!-- You may use the `make:migration` command to generate a migration. It writes a file in `database/migrations` whose name starts with the current UTC time, so your migrations run in the order you create them: -->
`make:migration` 명령어로 마이그레이션을 생성할 수 있습니다. 생성 순서대로 실행되도록 현재 UTC 시각으로 시작하는 이름의 파일을 `database/migrations`에 만듭니다.

```shell
laravel make:migration create_posts_table
```

<!-- `make:migration` infers the target table and operation from the migration name. Names like `create_posts_table` or `create_posts` scaffold a new `posts` table with an `id` and timestamps, while names like `add_slug_to_posts_table` scaffold an `alter("posts", ..)` block by extracting the table name after the final `_to_`, `_from_`, or `_in_`. -->
`make:migration`는 마이그레이션 이름에서 대상 테이블과 작업을 추론합니다. `create_posts_table` 또는 `create_posts` 같은 이름은 `id`와 타임스탬프가 있는 새 `posts` 테이블의 기본 코드를 생성하고, `add_slug_to_posts_table` 같은 이름은 마지막 `_to_`, `_from_` 또는 `_in_` 뒤에 있는 테이블 이름을 추출하여 `alter("posts", ..)` 블록의 기본 코드를 생성합니다.

<!-- If the table cannot be inferred from the name, the generated migration starts empty. You can also specify the table explicitly with `--create=posts` for a new table or `--table=posts` for an existing one. -->
이름에서 테이블을 추론할 수 없으면 생성된 마이그레이션은 빈 상태로 시작합니다. 새 테이블에는 `--create=posts`를, 기존 테이블에는 `--table=posts`를 사용하여 테이블을 명시적으로 지정할 수도 있습니다.

<a name="migration-structure"></a>
<!-- ## Migration structure -->
## Migration structure

<!-- Each migration defines a single public `migrate` function that Laravel executes once per database. For example, this migration creates a `posts` table using the [schema builder](schema.md), generating the appropriate SQL for PostgreSQL, MySQL, MariaDB, or SQLite automatically: -->
각 마이그레이션은 Laravel이 데이터베이스마다 한 번 실행하는 공개 `migrate` 함수 하나를 정의합니다. 예를 들어 다음 마이그레이션은 [schema builder](schema.md)를 사용하여 `posts` 테이블을 만들고, PostgreSQL, MySQL, MariaDB 또는 SQLite에 적합한 SQL을 자동으로 생성합니다:

```rust
// database/migrations/2026_10_27_143000_create_posts_table.rs
use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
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

<!-- To see every column type, index, and constraint available on the table blueprint, check out the [Schema Builder](schema.md) guide. Migrations may also execute queries with the same [query API](database.md#raw-queries) as the rest of your application (for example, running `db::query!` to backfill a new column). Because `migrate` runs inside your application context, `config()` and container services are available as well. -->
테이블 블루프린트에서 사용할 수 있는 모든 컬럼 타입, 인덱스, 제약 조건은 [Schema Builder](schema.md) 가이드를 참고하세요. 마이그레이션에서도 애플리케이션의 나머지 부분과 동일한 [query API](database.md#raw-queries)를 사용하여 쿼리를 실행할 수 있습니다(예를 들어 새 컬럼의 데이터를 채우기 위해 `db::query!`를 실행할 수 있습니다). `migrate`는 애플리케이션 컨텍스트 내에서 실행되므로 `config()`와 컨테이너 서비스도 사용할 수 있습니다.

<!-- When `migrate` accepts `&mut Transaction<'_>`, Laravel wraps both your migration and its entry in the `migrations` table inside a single transaction. On PostgreSQL and SQLite, a failed migration rolls back cleanly without leaving partial schema changes behind, so you can fix the file and re-run `migrate`. Any query executed on the migration's connection automatically participates in the transaction. -->
`migrate`가 `&mut Transaction<'_>`를 받으면 Laravel은 마이그레이션과 `migrations` 테이블의 해당 항목을 하나의 트랜잭션으로 묶습니다. PostgreSQL과 SQLite에서는 마이그레이션이 실패하면 스키마 변경 사항이 일부만 남지 않고 깔끔하게 롤백되므로, 파일을 수정하고 `migrate`를 다시 실행할 수 있습니다. 마이그레이션의 커넥션에서 실행되는 모든 쿼리는 자동으로 트랜잭션에 참여합니다.

<!-- MySQL and MariaDB issue an implicit commit whenever a DDL statement like `CREATE TABLE` runs, so a failed migration on those engines can leave earlier statements applied. To avoid half-applied migrations on MySQL and MariaDB, keep each table change in its own migration file. -->
MySQL과 MariaDB는 `CREATE TABLE`와 같은 DDL 문이 실행될 때마다 암묵적으로 커밋하므로, 이 엔진에서 마이그레이션이 실패하면 앞서 실행된 문이 적용된 상태로 남을 수 있습니다. MySQL과 MariaDB에서 마이그레이션이 일부만 적용되는 것을 방지하려면 각 테이블 변경 사항을 별도의 마이그레이션 파일에 작성하세요.

<a name="framework-tables"></a>
<!-- ### Framework tables -->
### Framework tables

<!-- Some of Laravel's database drivers keep their data in tables you rarely change, such as the `database` cache store's `cache` table or the `database` queue driver's `jobs` table. Rather than copying each driver's schema into your application, you may create these tables with a migration that holds only the driver's macro: -->
Laravel의 일부 데이터베이스 드라이버는 `database` 캐시 저장소의 `cache` 테이블이나 `database` 큐 드라이버의 `jobs` 테이블처럼 거의 변경하지 않는 테이블에 데이터를 저장합니다. 각 드라이버의 스키마를 애플리케이션에 복사하는 대신 드라이버 매크로만 담은 마이그레이션으로 테이블을 만들 수 있습니다.

```rust
// database/migrations/0001_01_01_000001_create_cache_table.rs
laravel::cache::tables!();
```

<!--
| Macro | Creates |
| --- | --- |
| `laravel::auth::tokens_table!()` | The [personal access tokens](api-authentication.md#the-tokens-table) table |
| `laravel::cache::tables!()` | The [cache store's](cache.md#the-database-store) `cache` and `cache_locks` tables |
| `laravel::feature::table!()` | The [feature flag store's](feature-flags.md#the-features-table) `features` table |
| `laravel::queue::tables!()` | The [queue's](queues.md#the-jobs-table) `jobs`, `failed_jobs`, `job_batches`, and `job_batch_jobs` tables |
| `laravel::session::table!()` | The [session driver's](session.md#the-database-session-table) `sessions` table |
| `laravel::workflow::tables!()` | The [workflow store's](workflows.md#the-workflow-tables) five `workflow_*` tables |
-->
| 매크로 | 생성 대상 |
| --- | --- |
| `laravel::auth::tokens_table!()` | [personal access tokens](api-authentication.md#the-tokens-table) 테이블 |
| `laravel::cache::tables!()` | [cache store's](cache.md#the-database-store) `cache` 및 `cache_locks` 테이블 |
| `laravel::feature::table!()` | [feature flag store's](feature-flags.md#the-features-table) `features` 테이블 |
| `laravel::queue::tables!()` | [queue's](queues.md#the-jobs-table) `jobs`, `failed_jobs`, `job_batches` 및 `job_batch_jobs` 테이블 |
| `laravel::session::table!()` | [session driver's](session.md#the-database-session-table) `sessions` 테이블 |
| `laravel::workflow::tables!()` | [workflow store's](workflows.md#the-workflow-tables) `workflow_*` 테이블 5개 |

<!-- Each macro defines the migration's `migrate` function and runs it in a transaction. If you'd like to change one of these tables later (renaming it or adding a column, for example), replace the macro with the migration its guide shows and edit it. A migration that has already run doesn't run again, so make changes to a table that already exists in a new migration. -->
각 매크로는 마이그레이션의 `migrate` 함수를 정의하고 트랜잭션 내에서 실행합니다. 나중에 이러한 테이블 중 하나를 변경하려면(예: 이름 변경 또는 컬럼 추가), 매크로를 해당 가이드에 나오는 마이그레이션으로 교체하고 수정하세요. 이미 실행된 마이그레이션은 다시 실행되지 않으므로, 이미 존재하는 테이블은 새 마이그레이션에서 변경하세요.

<a name="changing-a-migration-that-has-run"></a>
<!-- ### Changing a migration that has run -->
### Changing a migration that has run

<!-- Migrations are forward-only: there is no `down` function or rollback command. Rolling back a schema change in production is often unsafe because dropping tables or columns risks losing live data, so modifying or undoing a previous migration in a live application is done by writing a new forward migration (for example, dropping a column added earlier): -->
마이그레이션은 정방향으로만 진행되며 `down` 함수나 롤백 명령어가 없습니다. 테이블이나 컬럼을 삭제하면 실제 데이터가 손실될 위험이 있으므로 프로덕션에서 스키마 변경 사항을 롤백하는 것은 안전하지 않은 경우가 많습니다. 따라서 운영 중인 애플리케이션에서 이전 마이그레이션을 수정하거나 되돌리려면 새로운 정방향 마이그레이션을 작성합니다(예를 들어 이전에 추가한 컬럼을 삭제합니다):

```rust
// database/migrations/2026_11_02_090000_drop_posts_published_at.rs
use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("posts", |table| {
            table.drop_column("published_at");
        })
        .await
}
```

<!-- Laravel tracks each migration by its filename (without `.rs`). Once a migration has run in a shared or production environment, never edit or rename it: an edited migration will not run again, and a renamed migration will run a second time. -->
Laravel은 각 마이그레이션을 파일 이름(`.rs` 제외)으로 추적합니다. 공유 환경이나 프로덕션 환경에서 마이그레이션이 한 번 실행된 후에는 절대 수정하거나 이름을 변경하지 마세요. 수정한 마이그레이션은 다시 실행되지 않으며, 이름을 변경한 마이그레이션은 다시 한번 실행됩니다.

<!--
> [!NOTE]
> During local development before your application has launched (or before a new migration has been deployed), you can modify the table's existing migration directly and run [`migrate:fresh`](#rebuilding-the-database) to rebuild your local database from scratch.
-->
> [!NOTE]
> 애플리케이션을 출시하기 전(또는 새 마이그레이션을 배포하기 전)의 로컬 개발 중에는 테이블의 기존 마이그레이션을 직접 수정하고 [`migrate:fresh`](#rebuilding-the-database)을 실행하여 로컬 데이터베이스를 처음부터 다시 구축할 수 있습니다.

<a name="running-a-migration-without-a-transaction"></a>
<!-- ### Running a migration without a transaction -->
### Running a migration without a transaction

<!-- Some statements cannot execute inside a transaction, such as an [`online`](schema.md#changing-large-tables) concurrent index build on PostgreSQL, and large data backfills often need to commit in batches rather than holding a single long-running transaction. To opt out of the automatic transaction, accept `&Connection` instead of `&mut Transaction<'_>`: -->
PostgreSQL에서 [`online`](schema.md#changing-large-tables)를 사용한 동시 인덱스 생성처럼 일부 문은 트랜잭션 내에서 실행할 수 없습니다. 또한 대량의 데이터를 채울 때는 하나의 장기 실행 트랜잭션을 유지하는 대신 배치 단위로 커밋해야 하는 경우가 많습니다. 자동 트랜잭션을 사용하지 않으려면 `&mut Transaction<'_>` 대신 `&Connection`를 받도록 하세요:

```rust
// database/migrations/2026_10_27_160000_index_posts_slug.rs
use laravel::db::Connection;

pub async fn migrate(db: &Connection) -> laravel::Result<()> {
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

<!-- Each statement commits immediately, and Laravel records the migration once `migrate` returns `Ok(())`. If a non-transactional migration fails partway through, statements that already ran remain applied and the next `migrate` run will execute the file from the top, so write these migrations to be idempotent (using `IF EXISTS` above, for example). -->
각 문은 즉시 커밋되며, `migrate`가 `Ok(())`를 반환하면 Laravel이 마이그레이션을 기록합니다. 트랜잭션을 사용하지 않는 마이그레이션이 도중에 실패하면 이미 실행된 문은 적용된 상태로 남고, 다음에 `migrate`를 실행할 때 파일이 처음부터 실행됩니다. 따라서 이러한 마이그레이션은 멱등성을 갖도록 작성하세요(예를 들어 위의 `IF EXISTS`를 사용합니다).

<a name="supporting-several-databases"></a>
<!-- ### Supporting several databases -->
### Supporting several databases

<!-- While most applications target a single database engine, packages often ship migrations that need to run on whichever database an application uses. The schema builder translates portable schema definitions for you, whereas raw SQL is sent as written. When a migration requires engine-specific SQL, branch on `tx.driver()`: -->
대부분의 애플리케이션은 단일 데이터베이스 엔진을 대상으로 하지만, 패키지에는 애플리케이션이 사용하는 데이터베이스가 무엇이든 실행되어야 하는 마이그레이션이 포함되는 경우가 많습니다. 스키마 빌더는 이식 가능한 스키마 정의를 변환하지만, 원시 SQL은 작성된 그대로 전송됩니다. 마이그레이션에 엔진별 SQL이 필요한 경우 `tx.driver()`에 따라 분기합니다:

```rust
// database/migrations/2026_10_28_090000_index_published_posts.rs
use laravel::db::{Transaction, Driver};

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    // MySQL and MariaDB have no partial indexes, so they index every row...
    let sql = match tx.driver() {
        Driver::Postgres | Driver::Sqlite => {
            "CREATE INDEX posts_published_at_index ON posts (published_at) WHERE published_at IS NOT NULL"
        }
        Driver::MySql | Driver::MariaDb => {
            "CREATE INDEX posts_published_at_index ON posts (published_at)"
        }
    };

    tx.query(sql).statement().await?;

    Ok(())
}
```

<a name="running-migrations"></a>
<!-- ## Running migrations -->
## Running migrations

<!-- To run every migration that hasn't run yet, use the `migrate` command: -->
아직 실행하지 않은 모든 마이그레이션을 실행하려면 `migrate` 명령어를 사용하세요.

```shell
laravel migrate
```

<!-- `migrate` creates the `migrations` table the first time, then runs the pending migrations in name order. If a migration fails, `migrate` stops and prints the database's error with the SQL that caused it. The migrations before it stay applied, so once you fix the failing migration, run `migrate` again to run the rest. -->
`migrate`는 처음에 `migrations` 테이블을 만든 뒤 대기 중인 마이그레이션을 이름순으로 실행합니다. 마이그레이션이 실패하면 `migrate`는 중단하고 원인이 된 SQL과 함께 데이터베이스 오류를 출력합니다. 앞선 마이그레이션은 적용된 상태로 남으므로 실패한 항목을 수정한 뒤 `migrate`를 다시 실행하면 나머지가 실행됩니다.

<a name="creating-a-missing-database"></a>
<!-- ### Creating a missing database -->
### Creating a missing database

<!-- On a new machine, your configuration may point to a database that doesn't exist yet. On PostgreSQL, MySQL, and MariaDB, `migrate` and `migrate:fresh` prompt to create it automatically, or pass `--force` to create it without prompting. The configured database user must have permission to create databases. -->
새 머신에서는 설정이 아직 존재하지 않는 데이터베이스를 가리킬 수 있습니다. PostgreSQL, MySQL, MariaDB에서 `migrate`와 `migrate:fresh`는 데이터베이스를 자동 생성할지 묻습니다. `--force`를 전달하면 묻지 않고 생성합니다. 설정한 데이터베이스 사용자에게 데이터베이스 생성 권한이 있어야 합니다.

<!-- SQLite creates the database file itself when the connection URL ends in `?mode=rwc`, as the [database guide](database.md#sqlite) shows. -->
SQLite는 [database guide](database.md#sqlite)에서 설명하듯 연결 URL이 `?mode=rwc`로 끝나면 데이터베이스 파일을 직접 생성합니다.

<a name="checking-which-migrations-have-run"></a>
<!-- ### Checking which migrations have run -->
### Checking which migrations have run

<!-- `migrate:status` lists every migration and whether it has run. Each time you run `migrate`, the migrations it runs share one batch number: -->
`migrate:status`는 모든 마이그레이션과 실행 여부를 나열합니다. 한 번의 `migrate` 실행에서 처리한 마이그레이션은 같은 배치 번호를 갖습니다.

```text
Migration                                  Batch  Status
2026_09_01_120000_create_audits_table      1      ran, not registered
2026_10_20_090000_create_teams_table       1      ran
2026_10_21_110000_add_team_to_users               pending, out of order
2026_10_27_143000_create_posts_table       2      ran
2026_10_28_101500_create_comments_table           pending
```

<!-- `pending, out of order` indicates a pending migration with an earlier timestamp than one that has already run (like a migration merged from another branch); `migrate` will still execute it. `ran, not registered` indicates a migration recorded in the database that is no longer present in your application, usually because its file was renamed or deleted. -->
`pending, out of order`은 이미 실행된 마이그레이션보다 타임스탬프가 이른 대기 중인 마이그레이션을 나타냅니다(예: 다른 브랜치에서 병합된 마이그레이션). `migrate`은 이 마이그레이션도 실행합니다. `ran, not registered`는 데이터베이스에 기록되어 있지만 애플리케이션에는 더 이상 존재하지 않는 마이그레이션을 나타내며, 대개 파일 이름이 변경되거나 파일이 삭제되었기 때문입니다.

<!-- After you [squash your migrations](#squashing-migrations), the migrations in the schema dump no longer have files. `migrate:status` leaves them out of the list and counts them on one line below it instead, like `42 migrations are squashed into the schema dump.` -->
[squash your migrations](#squashing-migrations) 후에는 스키마 덤프에 포함된 마이그레이션의 파일이 더 이상 존재하지 않습니다. `migrate:status`은 이러한 마이그레이션을 목록에서 제외하고, 대신 목록 아래 한 줄에 개수를 표시합니다. 예: `42 migrations are squashed into the schema dump.`

<a name="rebuilding-the-database"></a>
<!-- ### Rebuilding the database -->
### Rebuilding the database

<!-- During local development, you may want to rebuild your database from scratch. The `migrate:fresh` command drops every table and view in the database and then runs all migrations from the beginning: -->
로컬 개발 중에는 데이터베이스를 처음부터 다시 만들고 싶을 수 있습니다. `migrate:fresh` 명령어는 데이터베이스의 모든 테이블과 뷰를 삭제한 뒤 처음부터 모든 마이그레이션을 실행합니다.

```shell
laravel migrate:fresh
```

<!-- `migrate:fresh` drops all tables in the database, including tables created outside Laravel migrations, so avoid running it against a database shared with another application. On PostgreSQL, it also drops materialized views, foreign tables, functions, procedures, aggregates, custom types (including enums), domains, and sequences in the schemas on your search path while leaving installed extensions (like `citext` or PostGIS) and their objects intact. -->
`migrate:fresh`는 Laravel 마이그레이션 외부에서 생성된 테이블을 포함하여 데이터베이스의 모든 테이블을 삭제하므로, 다른 애플리케이션과 공유하는 데이터베이스에서는 실행하지 마세요. PostgreSQL에서는 설치된 확장(예: `citext` 또는 PostGIS)과 해당 객체는 그대로 유지하면서, 검색 경로에 있는 스키마의 구체화된 뷰, 외부 테이블, 함수, 프로시저, 집계, 사용자 정의 타입(enum 포함), 도메인, 시퀀스도 삭제합니다.

<!-- To seed the database immediately after rebuilding it, pass `--seed` to run your [default seeder](seeding.md), or pass `--seeder=posts` to run a specific seeder: -->
데이터베이스를 재구축한 직후 시딩하려면 `--seed`를 전달하여 [default seeder](seeding.md)를 실행하거나, `--seeder=posts`를 전달하여 특정 시더를 실행합니다:

```shell
laravel migrate:fresh --seed
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Migrations run against your default connection unless you pass `--database` to `migrate`, `migrate:fresh`, or `migrate:status`. That connection also becomes the default while the command runs, so raw `db::query!` calls inside migrations automatically target it as well: -->
`migrate`, `migrate:fresh`, `migrate:status`에 `--database`를 전달하지 않으면 기본 연결에서 마이그레이션이 실행됩니다. 지정한 연결은 명령어 실행 동안 기본 연결이 되므로 마이그레이션 안의 원시 `db::query!` 호출도 자동으로 해당 연결을 사용합니다.

```shell
laravel migrate --database reporting
```

<a name="running-migrations-in-production"></a>
<!-- ### Running migrations in production -->
### Running migrations in production

<!-- Because migrations can alter or drop production data, `migrate` and `migrate:fresh` ask for confirmation whenever `APP_ENV` is `production` or unset. Pass `--force` to run without prompting, for example in a deployment script (on a server, invoke your compiled binary directly rather than `laravel`): -->
마이그레이션은 프로덕션 데이터를 변경하거나 삭제할 수 있으므로, `migrate` 및 `migrate:fresh`은 `APP_ENV`가 `production`이거나 설정되지 않은 경우 항상 확인을 요청합니다. 배포 스크립트 등에서 확인 요청 없이 실행하려면 `--force`를 전달하세요(서버에서는 `laravel` 대신 컴파일된 바이너리를 직접 호출하세요):

```shell
./app migrate --force
```

<!-- When deploying across multiple servers, run `migrate` from a single server or deployment step. Because `migrate` does not acquire a distributed lock, running it concurrently from multiple instances can cause two servers to execute the same migration at once. -->
여러 서버에 배포할 때는 서버 하나 또는 배포 단계 하나에서 `migrate`를 실행하세요. `migrate`는 분산 잠금을 획득하지 않으므로 여러 인스턴스에서 동시에 실행하면 두 서버가 같은 마이그레이션을 동시에 실행할 수 있습니다.

<!--
> [!NOTE]
> When deploying on [Laravel Cloud](https://laravel.com/cloud), deployment commands automatically run once per deployment, so you do not need to coordinate this yourself.
-->
> [!NOTE]
> [Laravel Cloud](https://laravel.com/cloud)에 배포할 때는 배포 명령이 배포당 한 번씩 자동으로 실행되므로, 이를 직접 조정할 필요가 없습니다.

<a name="registering-migrations"></a>
<!-- ## Registering migrations -->
## Registering migrations

<!-- New applications register their `database/migrations` directory in `src/app.rs`, so every migration you add there runs automatically: -->
새 애플리케이션은 `src/app.rs`에 `database/migrations` 디렉터리를 등록하므로, 해당 디렉터리에 추가하는 모든 마이그레이션이 자동으로 실행됩니다:

```rust
use laravel::Application;
use laravel::foundation::ApplicationBuilder;

laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        // ...
}
```

<!-- The `migrations!` macro reads that directory at compile time, embeds every `.rs` file directly inside it, and defines the `migrations` function that returns them. Subdirectories are not scanned, so keep all migration files directly inside `database/migrations`. -->
`migrations!` 매크로는 컴파일 시점에 해당 디렉터리를 읽고, 그 안에 직접 위치한 모든 `.rs` 파일을 포함하며, 이를 반환하는 `migrations` 함수를 정의합니다. 하위 디렉터리는 검색하지 않으므로 모든 마이그레이션 파일을 `database/migrations` 바로 아래에 두세요.

<a name="rebuilding-after-adding-a-migration"></a>
<!-- ### Rebuilding after adding a migration -->
### Rebuilding after adding a migration

<!-- Cargo recompiles automatically when you edit an existing migration, but it does not detect newly added or deleted files on its own. Your application's `build.rs` instructs Cargo to watch the migrations directory: -->
Cargo는 기존 마이그레이션을 수정하면 자동으로 다시 컴파일하지만 새 파일 추가나 삭제는 직접 감지하지 못합니다. 애플리케이션의 `build.rs`는 Cargo에 마이그레이션 디렉터리를 감시하도록 지시합니다.

```rust
// build.rs
fn main() {
    println!("cargo::rerun-if-changed=database/migrations");
}
```

<!-- If you move your migrations to a different directory, update the path in both `src/app.rs` and `build.rs`. -->
마이그레이션을 다른 디렉터리로 옮기면 `src/app.rs`와 `build.rs`의 경로를 모두 갱신하세요.

<a name="package-migrations"></a>
<!-- ### Package migrations -->
### Package migrations

<!-- Packages can ship their own migrations and register them in their [service provider's](packages.md#service-providers) `register` method. Laravel runs package migrations alongside your application's migrations in filename order: -->
패키지는 자체 마이그레이션을 제공하고 [service provider's](packages.md#service-providers)의 `register` 메서드에서 이를 등록할 수 있습니다. Laravel은 패키지 마이그레이션을 애플리케이션의 마이그레이션과 함께 파일 이름 순서대로 실행합니다:

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

laravel::db::migrations!(fn migrations = "database/migrations");

impl ServiceProvider for InspireServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.migrations().add(migrations());
    }
}
```

<!-- The path is relative to the package's `Cargo.toml`, and the package needs a `build.rs` watching `database/migrations`, as covered in the [package development guide](packages.md#migrations). -->
경로는 패키지의 `Cargo.toml`을 기준으로 하며, [package development guide](packages.md#migrations)에서 설명한 대로 패키지에는 `database/migrations`를 감시하는 `build.rs`이 필요합니다.

<a name="squashing-migrations"></a>
<!-- ## Squashing migrations -->
## Squashing migrations

<!-- As you build your application, you may accumulate more and more migrations over time. This can lead to your `database/migrations` directory holding hundreds of migrations, which every new database (including your test databases) has to run. If you'd like, you may "squash" your migrations into a single SQL file. To get started, run the `schema:dump` command: -->
애플리케이션을 개발하다 보면 마이그레이션이 계속 늘어날 수 있습니다. `database/migrations`에 수백 개가 쌓이면 테스트 데이터베이스를 포함한 모든 새 데이터베이스에서 전부 실행해야 합니다. 원한다면 마이그레이션을 SQL 파일 하나로 압축할 수 있습니다. `schema:dump` 명령어로 시작하세요.

```shell
laravel schema:dump

# Dump the current database schema and prune all existing migrations...
laravel schema:dump --prune
```

<!-- When you run this command, Laravel writes a schema file to your application's `database/schema` directory named after the database connection, such as `database/schema/postgres-schema.sql`. The file contains your database's tables, indexes, and other objects, followed by the recorded rows from your `migrations` table. Pass `--path` to write the file to a different location, or `--without-migration-data` if you only want the schema without the `migrations` table rows. -->
이 명령어는 `database/schema/postgres-schema.sql`처럼 연결 이름을 사용한 스키마 파일을 애플리케이션의 `database/schema` 디렉터리에 생성합니다. 파일에는 테이블, 인덱스, 기타 객체와 이어서 `migrations` 테이블의 기록이 포함됩니다. 다른 위치에 저장하려면 `--path`를, `migrations` 테이블의 행 없이 스키마만 저장하려면 `--without-migration-data`를 전달하세요.

<!-- Passing `--prune` deletes the `.rs` migration files in `database/migrations` while leaving package migrations untouched. -->
`--prune`을 전달하면 패키지 마이그레이션은 유지하면서 `database/migrations`의 `.rs` 마이그레이션 파일을 삭제합니다.

<!-- When you migrate a database with no recorded migrations yet, Laravel first executes the SQL statements in your connection's schema file and then runs any remaining migrations added since the dump. `migrate:fresh` does the same after dropping your tables. You may pass `--schema-path` to load a different file, or `--schema-only` to load the schema without running pending migrations: -->
아직 마이그레이션 기록이 없는 데이터베이스에서는 Laravel이 먼저 해당 연결의 스키마 파일에 있는 SQL을 실행한 뒤 덤프 이후 추가된 나머지 마이그레이션을 실행합니다. `migrate:fresh`도 테이블 삭제 후 같은 방식으로 실행합니다. `--schema-path`로 다른 파일을 불러오거나 `--schema-only`로 대기 중인 마이그레이션을 실행하지 않고 스키마만 불러올 수 있습니다.

```shell
laravel migrate:fresh --schema-path=database/schema/archive-schema.sql
```

<!-- New applications embed `database/schema` into the compiled binary alongside your migrations so a server running only your binary can still build a new database after pruning. Both directories are registered in `src/app.rs` and watched in `build.rs`: -->
새 애플리케이션은 마이그레이션과 함께 `database/schema`을 컴파일된 바이너리에 포함하므로, 바이너리만 실행하는 서버에서도 정리 후에 새 데이터베이스를 구축할 수 있습니다. 두 디렉터리 모두 `src/app.rs`에 등록되고 `build.rs`에서 감시됩니다:

```rust
// src/app.rs
laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        // ...
}

// build.rs
fn main() {
    println!("cargo::rerun-if-changed=database/migrations");
    println!("cargo::rerun-if-changed=database/schema");
}
```

<!-- If no embedded schema file exists for a connection, Laravel reads `database/schema/<connection>-schema.sql` from disk instead. -->
연결에 해당하는 내장 스키마 파일이 없으면 Laravel은 대신 디스크에서 `database/schema/<connection>-schema.sql`을 읽습니다.

<!-- If your application's tests use a different database connection than local development, dump a schema file for that connection too so your tests can build their database from it: -->
테스트가 로컬 개발과 다른 데이터베이스 연결을 사용한다면 해당 연결의 스키마 파일도 덤프해 테스트 데이터베이스를 만들 때 사용하도록 하세요.

```shell
laravel schema:dump
laravel schema:dump --database=testing --prune
```

<!-- You should commit your schema files to source control so other developers on your team can quickly create your application's initial database structure. -->
다른 팀원이 애플리케이션의 초기 데이터베이스 구조를 빠르게 만들 수 있도록 스키마 파일을 소스 관리에 커밋해야 합니다.

<!--
> [!WARNING]
> Migration squashing supports PostgreSQL, MySQL, MariaDB, and SQLite, and uses the database's command-line client (`pg_dump` and `psql`, `mysqldump` and `mysql`, or `sqlite3`). Install the client on any machine that dumps or loads a schema, including CI and production servers. In-memory SQLite test databases load the schema file directly without the client.
-->
> [!WARNING]
> 마이그레이션 스쿼싱은 PostgreSQL, MySQL, MariaDB, SQLite를 지원하며, 데이터베이스의 명령줄 클라이언트(`pg_dump` 및 `psql`, `mysqldump` 및 `mysql`, 또는 `sqlite3`)를 사용합니다. CI 및 프로덕션 서버를 포함하여 스키마를 덤프하거나 로드하는 모든 머신에 클라이언트를 설치하세요. 인메모리 SQLite 테스트 데이터베이스는 클라이언트 없이 스키마 파일을 직접 로드합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To run your migrations automatically before each test, call [`refresh_database`](testing.md#refreshing-the-database) when building your test application. Laravel caches the migrated schema and re-runs migrations whenever a migration file changes. If you've [squashed your migrations](#squashing-migrations), Laravel loads the schema file first, then runs the migrations that came after it. -->
각 테스트 전에 마이그레이션을 자동 실행하려면 테스트 애플리케이션을 구성할 때 [`refresh_database`](testing.md#refreshing-the-database)를 호출하세요. Laravel은 마이그레이션된 스키마를 캐시하고 파일이 변경되면 마이그레이션을 다시 실행합니다. [squashed your migrations](#squashing-migrations) 상태라면 스키마 파일을 먼저 불러온 뒤 이후의 마이그레이션을 실행합니다.
