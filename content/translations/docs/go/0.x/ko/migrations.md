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
    - [Package migrations](#package-migrations)
- [Squashing migrations](#squashing-migrations)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Migrations are like version control for your database. They let your team define the schema in code and share it. If you've ever had to tell a teammate to add a column to their local database after they pulled your changes, you've faced the problem that migrations solve. -->
마이그레이션은 데이터베이스의 버전 관리와 같습니다. 팀이 스키마를 코드로 정의하고 공유하게 해줍니다. 변경 사항을 받은 팀원에게 로컬 데이터베이스에 컬럼을 추가하라고 알려줘야 했다면, 마이그레이션이 해결하는 문제를 겪은 것입니다.

<!-- Each migration is a Go function in `database/migrations` that changes your schema with the [schema builder](schema.md) or with SQL. Laravel records each migration it runs in a `migrations` table, so the `migrate` command runs only the ones that a database hasn't seen. Migrations compile into your application's binary, so a deployed server runs them without your source files. -->
각 마이그레이션은 `database/migrations`에 있는 Go 함수이며, [schema builder](schema.md) 또는 SQL로 스키마를 변경합니다. Laravel은 실행한 각 마이그레이션을 `migrations` 테이블에 기록하므로, `migrate` 명령어는 데이터베이스에서 아직 실행하지 않은 마이그레이션만 실행합니다. 마이그레이션은 애플리케이션 바이너리에 함께 컴파일되므로, 배포된 서버에서는 소스 파일 없이 실행할 수 있습니다.

<a name="generating-migrations"></a>
<!-- ## Generating migrations -->
## Generating migrations

<!-- You may use the `make:migration` command to generate a migration. It writes a file in `database/migrations` whose name starts with the current UTC time, so your migrations run in the order you create them: -->
`make:migration` 명령어로 마이그레이션을 생성할 수 있습니다. 생성 순서대로 실행되도록 현재 UTC 시각으로 시작하는 이름의 파일을 `database/migrations`에 만듭니다.

```shell
laravel make:migration create_posts_table
```

<!-- The command also adds the new migration to the `All` list in `database/migrations/migrations.go`, which is how your application finds it. To learn more about that list, check out the section on [registering migrations](#registering-migrations). -->
이 명령은 `database/migrations/migrations.go`의 `All` 목록에도 새 마이그레이션을 추가하며, 애플리케이션은 이 목록을 통해 마이그레이션을 찾습니다. 이 목록에 대한 자세한 내용은 [registering migrations](#registering-migrations) 섹션을 참고하세요.

<!-- `make:migration` uses the migration's name to guess the table and whether the migration creates it. Names like `create_posts_table` or `create_posts` start the migration with a new `posts` table that has an `id` and timestamps, while names like `add_slug_to_posts_table` start it with an empty `schema.Alter` of `posts`, taking the table name after the final `_to_`, `_from_`, or `_in_`. -->
`make:migration`은 마이그레이션 이름을 사용하여 테이블과 해당 마이그레이션이 테이블을 생성하는지 여부를 추론합니다. `create_posts_table` 또는 `create_posts` 같은 이름을 사용하면 `id`와 타임스탬프가 있는 새 `posts` 테이블로 마이그레이션을 시작합니다. 반면 `add_slug_to_posts_table` 같은 이름을 사용하면 마지막 `_to_`, `_from_` 또는 `_in_` 뒤에 오는 부분을 테이블 이름으로 사용하여 `posts`에 대한 빈 `schema.Alter`로 마이그레이션을 시작합니다.

<!-- If the name doesn't say which table, the generated migration starts empty. You may also name the table yourself, with `--create=posts` for a new table or `--table=posts` for an existing one: -->
이름에 어떤 테이블인지 명시되어 있지 않으면 생성된 마이그레이션은 빈 상태로 시작합니다. 새 테이블에는 `--create=posts`을, 기존 테이블에는 `--table=posts`을 사용하여 테이블 이름을 직접 지정할 수도 있습니다:

```shell
laravel make:migration add_featured_flag --table=posts
```

<a name="migration-structure"></a>
<!-- ## Migration structure -->
## Migration structure

<!-- Each migration is a function that takes a context and returns an error, and Laravel calls it once on each database. `make:migration` names the function after the migration, so `create_posts_table` becomes `createPostsTable`. For example, this migration creates a `posts` table with the [schema builder](schema.md), which writes the right SQL for PostgreSQL, MySQL, MariaDB, or SQLite: -->
각 마이그레이션은 컨텍스트를 받고 오류를 반환하는 함수이며, Laravel은 데이터베이스마다 이 함수를 한 번 호출합니다. `make:migration`은 마이그레이션에 따라 함수 이름을 지정하므로 `create_posts_table`은 `createPostsTable`이 됩니다. 예를 들어 다음 마이그레이션은 PostgreSQL, MySQL, MariaDB, SQLite에 맞는 SQL을 작성하는 [schema builder](schema.md)로 `posts` 테이블을 생성합니다:

```go
// database/migrations/2026_11_10_120000_create_posts_table.go
package migrations

import (
	"context"

	"go.laravel.com/schema"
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

<!-- To see every column type, index, and constraint you may add to a table, check out the [schema builder guide](schema.md). Migrations may also query the database as the rest of your application does, with [`db.Exec`](database.md#running-queries), the [query builder](queries.md), or [models](models.md) (for example, to fill in a new column for existing rows). -->
테이블에 추가할 수 있는 모든 컬럼 타입, 인덱스, 제약 조건을 보려면 [schema builder guide](schema.md)를 참고하세요. 마이그레이션에서도 애플리케이션의 다른 부분과 마찬가지로 [`db.Exec`](database.md#running-queries), [query builder](queries.md) 또는 [models](models.md)을 사용하여 데이터베이스를 쿼리할 수 있습니다(예를 들어 기존 행의 새 컬럼을 채우는 경우).

<!-- Laravel runs each migration and its entry in the `migrations` table in a single transaction, which the migration's `ctx` carries. Every schema builder call, query, and model write that you run with `ctx` joins that transaction. On PostgreSQL and SQLite, a failed migration rolls back cleanly without leaving partial schema changes behind, so you can fix the migration and run `migrate` again. -->
Laravel은 각 마이그레이션의 실행과 `migrations` 테이블의 해당 항목 기록을 하나의 트랜잭션에서 처리하며, 이 트랜잭션은 마이그레이션의 `ctx`를 통해 전달됩니다. `ctx`를 사용하여 실행하는 모든 스키마 빌더 호출, 쿼리, 모델 쓰기는 해당 트랜잭션에 참여합니다. PostgreSQL과 SQLite에서는 실패한 마이그레이션이 부분적인 스키마 변경을 남기지 않고 완전히 롤백되므로, 마이그레이션을 수정하고 `migrate`를 다시 실행할 수 있습니다.

<!-- MySQL and MariaDB commit the transaction whenever they run a statement that changes a table (like `CREATE TABLE`), so a failed migration on those databases can leave its earlier statements applied. To avoid half-applied migrations on MySQL and MariaDB, keep each table change in its own migration. -->
MySQL과 MariaDB는 테이블을 변경하는 문(예: `CREATE TABLE`)을 실행할 때마다 트랜잭션을 커밋하므로, 이러한 데이터베이스에서는 마이그레이션이 실패해도 앞서 실행한 문이 적용된 상태로 남을 수 있습니다. MySQL과 MariaDB에서 마이그레이션이 일부만 적용되는 것을 방지하려면 각 테이블 변경을 별도의 마이그레이션으로 분리하세요.

<a name="framework-tables"></a>
<!-- ### Framework tables -->
### Framework tables

<!-- Some of Laravel's database drivers keep their data in tables you rarely change, such as the `database` cache store's `cache` table or the `database` queue driver's `jobs` table. Rather than writing out each driver's columns in your application, you may pass the driver's migration helper directly as `Run` in `database/migrations/migrations.go`: -->
Laravel의 일부 데이터베이스 드라이버는 `database` 캐시 저장소의 `cache` 테이블이나 `database` 큐 드라이버의 `jobs` 테이블처럼 거의 변경하지 않는 테이블에 데이터를 저장합니다. 애플리케이션에 각 드라이버의 컬럼을 직접 작성하는 대신, `database/migrations/migrations.go`의 `Run`에 드라이버의 마이그레이션 헬퍼를 바로 전달할 수 있습니다:

```go
// database/migrations/migrations.go
package migrations

import (
	"go.laravel.com/cache"
	"go.laravel.com/db"
	"go.laravel.com/queue"
)

var All = []db.Migration{
	{Name: "0001_01_01_000001_create_cache_table", Run: cache.CreateTables},
	{Name: "0001_01_01_000002_create_jobs_table", Run: queue.CreateTables},
}
```

<!--
| Helper | Creates |
| --- | --- |
| `auth.CreateTokensTable` | The [personal access tokens](api-authentication.md#the-tokens-table) table |
| `cache.CreateTables` | The [cache store's](cache.md#the-database-store) `cache` and `cache_locks` tables |
| `feature.CreateTable` | The [feature flag store's](feature-flags.md#the-features-table) `features` table |
| `queue.CreateTables` | The [queue's](queues.md#the-jobs-table) `jobs`, `failed_jobs`, `job_batches`, and `job_batch_jobs` tables |
| `session.CreateTable` | The [session driver's](session.md#the-database-session-table) `sessions` table |
| `workflow.CreateTables` | The [workflow store's](workflows.md#the-workflow-tables) five `workflow_*` tables |
-->
| 헬퍼 | 생성하는 항목 |
| --- | --- |
| `auth.CreateTokensTable` | [personal access tokens](api-authentication.md#the-tokens-table) 테이블 |
| `cache.CreateTables` | [cache store's](cache.md#the-database-store) `cache` 및 `cache_locks` 테이블 |
| `feature.CreateTable` | [feature flag store's](feature-flags.md#the-features-table) `features` 테이블 |
| `queue.CreateTables` | [queue's](queues.md#the-jobs-table) `jobs`, `failed_jobs`, `job_batches` 및 `job_batch_jobs` 테이블 |
| `session.CreateTable` | [session driver's](session.md#the-database-session-table) `sessions` 테이블 |
| `workflow.CreateTables` | [workflow store's](workflows.md#the-workflow-tables) 다섯 개의 `workflow_*` 테이블 |

<!-- If you'd like to customize one of these tables later (adding an index or a column, for instance), write a new forward migration after it has run. -->
나중에 이러한 테이블 중 하나를 사용자 정의하려면(예: 인덱스나 컬럼 추가), 해당 마이그레이션이 실행된 후 새 정방향 마이그레이션을 작성하세요.

<a name="changing-a-migration-that-has-run"></a>
<!-- ### Changing a migration that has run -->
### Changing a migration that has run

<!-- Migrations only run forward: there's no `down` function or rollback command. Rolling back a schema change in production is often unsafe, because dropping tables or columns risks losing live data. To change or undo what an earlier migration did in a live application, write a new migration, like one that drops a column an earlier migration added: -->
마이그레이션은 정방향으로만 실행됩니다. `down` 함수나 롤백 명령은 없습니다. 테이블이나 컬럼을 삭제하면 실제 운영 데이터가 손실될 위험이 있으므로, 프로덕션에서 스키마 변경을 롤백하는 것은 안전하지 않은 경우가 많습니다. 운영 중인 애플리케이션에서 이전 마이그레이션이 수행한 작업을 변경하거나 되돌리려면, 이전 마이그레이션이 추가한 컬럼을 삭제하는 것과 같은 새 마이그레이션을 작성하세요:

```go
// database/migrations/2026_11_12_090000_drop_posts_published_at.go
func dropPostsPublishedAt(ctx context.Context) error {
	return schema.Alter(ctx, "posts", func(table *schema.Blueprint) {
		table.DropColumn("published_at")
	})
}
```

<!-- Laravel tracks each migration by the `Name` its entry in `All` gives it, which `make:migration` sets to the file's name without `.go`. Once a migration has run in a shared or production environment, never edit or rename it: an edited migration won't run again, and a renamed migration will run a second time. -->
Laravel은 `All`의 각 항목에 지정된 `Name`으로 마이그레이션을 추적합니다. `make:migration`은 이 값을 파일 이름에서 `.go`를 뺀 이름으로 설정합니다. 공유 환경이나 운영 환경에서 실행한 마이그레이션은 절대 수정하거나 이름을 바꾸지 마세요. 수정한 마이그레이션은 다시 실행되지 않으며, 이름을 바꾼 마이그레이션은 두 번째로 실행됩니다.

<!--
> [!NOTE]
> During local development, before your application has launched or before a new migration has been deployed, you may edit the table's existing migration directly and run [`migrate:fresh`](#rebuilding-the-database) to rebuild your local database from scratch.
-->
> [!NOTE]
> 로컬 개발 중에 애플리케이션을 출시하기 전이나 새 마이그레이션을 배포하기 전이라면, 테이블의 기존 마이그레이션을 직접 수정하고 [`migrate:fresh`](#rebuilding-the-database)를 실행하여 로컬 데이터베이스를 처음부터 다시 구축할 수 있습니다.

<a name="running-a-migration-without-a-transaction"></a>
<!-- ### Running a migration without a transaction -->
### Running a migration without a transaction

<!-- Some statements can't run inside a transaction, such as an [`Online`](schema.md#changing-large-tables) index build on PostgreSQL, and a large backfill often needs to commit in batches rather than hold one long transaction open. To run a migration without the automatic transaction, set `NoTransaction` on its entry in `All`: -->
PostgreSQL의 [`Online`](schema.md#changing-large-tables) 인덱스 생성처럼 일부 구문은 트랜잭션 안에서 실행할 수 없습니다. 대규모 백필도 긴 트랜잭션 하나를 유지하기보다 배치 단위로 커밋해야 하는 경우가 많습니다. 자동 트랜잭션 없이 마이그레이션을 실행하려면 `All`의 해당 항목에 `NoTransaction`을 설정하세요:

```go
// database/migrations/migrations.go
var All = []db.Migration{
	// ...
	{Name: "2026_11_10_160000_index_posts_slug", Run: indexPostsSlug, NoTransaction: true},
}
```

<!-- The migration's `ctx` then carries the connection pool instead of a transaction. For example, this migration builds an index on PostgreSQL without blocking writes to `posts`: -->
그러면 마이그레이션의 `ctx`는 트랜잭션 대신 커넥션 풀을 전달합니다. 예를 들어 다음 마이그레이션은 `posts`에 대한 쓰기를 차단하지 않고 PostgreSQL에 인덱스를 생성합니다:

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

<!-- Each statement commits immediately, and Laravel records the migration once the function returns `nil`. If a migration without a transaction fails partway through, the statements that already ran stay applied, and the next `migrate` runs the whole migration again from the top. Write these migrations so they're safe to run twice (for example, using `if exists` as above). -->
각 구문은 즉시 커밋되며, 함수가 `nil`을 반환하면 Laravel이 마이그레이션을 기록합니다. 트랜잭션 없이 실행되는 마이그레이션이 도중에 실패하면 이미 실행된 구문은 적용된 상태로 유지되며, 다음 `migrate` 실행 시 전체 마이그레이션이 처음부터 다시 실행됩니다. 이러한 마이그레이션은 두 번 실행해도 안전하도록 작성하세요(예: 위와 같이 `if exists` 사용).

<a name="supporting-several-databases"></a>
<!-- ### Supporting several databases -->
### Supporting several databases

<!-- While most applications target a single database, [packages](#package-migrations) often ship migrations that need to run on whichever database an application uses. The schema builder translates portable schema definitions for you, but Laravel sends the SQL you pass to `db.Exec` exactly as you wrote it. When a migration needs SQL for one database, check the connection's dialect with `db.From(ctx).Dialect()`: -->
대부분의 애플리케이션은 하나의 데이터베이스를 대상으로 하지만, [packages](#package-migrations)는 애플리케이션이 사용하는 어떤 데이터베이스에서도 실행되어야 하는 마이그레이션을 제공하는 경우가 많습니다. 스키마 빌더는 이식 가능한 스키마 정의를 변환해 주지만, Laravel은 `db.Exec`에 전달한 SQL을 작성한 그대로 보냅니다. 마이그레이션에서 특정 데이터베이스용 SQL이 필요하다면 `db.From(ctx).Dialect()`로 커넥션의 방언을 확인하세요:

```go
// database/migrations/2026_11_11_090000_index_published_posts.go
func indexPublishedPosts(ctx context.Context) error {
	var query string

	switch db.From(ctx).Dialect() {
	case db.Postgres, db.SQLite:
		query = "create index posts_published_at_index on posts (published_at) " +
			"where published_at is not null"
	case db.MySQL, db.MariaDB:
		// MySQL and MariaDB have no partial indexes, so they index every row.
		query = "create index posts_published_at_index on posts (published_at)"
	}

	_, err := db.Exec(ctx, query)

	return err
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

<!-- On a new machine, `DATABASE_URL` may name a database that doesn't exist yet. On PostgreSQL, MySQL, and MariaDB, `migrate` and `migrate:fresh` offer to create it, or you may pass `--force` to create it without asking. Laravel connects with the URL's credentials, so the URL's user must have permission to create databases. -->
새 머신에서는 `DATABASE_URL`이 아직 없는 데이터베이스를 가리킬 수 있습니다. PostgreSQL, MySQL, MariaDB에서는 `migrate`와 `migrate:fresh`가 데이터베이스 생성을 제안합니다. `--force`를 전달하면 확인 없이 생성할 수 있습니다. Laravel은 URL의 자격 증명으로 연결하므로 URL의 사용자에게 데이터베이스 생성 권한이 있어야 합니다.

<!-- SQLite creates the database file itself the first time your application opens it, as long as the file's directory exists, as the [database guide](database.md#sqlite) shows. -->
SQLite는 파일을 담을 디렉터리가 존재하면 애플리케이션이 처음 열 때 데이터베이스 파일을 직접 생성합니다. 자세한 내용은 [database guide](database.md#sqlite)를 참고하세요.

<a name="checking-which-migrations-have-run"></a>
<!-- ### Checking which migrations have run -->
### Checking which migrations have run

<!-- `migrate:status` lists every migration and whether it has run. Each time you run `migrate`, the migrations it runs share one batch number: -->
`migrate:status`는 모든 마이그레이션과 실행 여부를 나열합니다. 한 번의 `migrate` 실행에서 처리한 마이그레이션은 같은 배치 번호를 갖습니다.

```text
Migration                                Batch  Status
2026_09_01_120000_create_audits_table    1      ran, not registered
2026_10_20_090000_create_teams_table     1      ran
2026_10_21_110000_add_team_to_users             pending, out of order
2026_10_27_143000_create_posts_table     2      ran
2026_10_28_101500_create_comments_table         pending
```

<!-- `pending, out of order` marks a pending migration that's older than one that has already run (like a migration merged from another branch), and `migrate` will still run it. `ran, not registered` marks a migration that the database has run but `All` no longer lists, usually because you renamed or deleted it. -->
`pending, out of order`는 이미 실행된 마이그레이션보다 오래된 대기 중인 마이그레이션(예: 다른 브랜치에서 병합된 마이그레이션)을 나타내며, `migrate`는 이 마이그레이션도 실행합니다. `ran, not registered`는 데이터베이스에서 실행되었지만 `All`에 더 이상 나열되지 않는 마이그레이션을 나타내며, 대개 이름을 바꾸거나 삭제했기 때문에 발생합니다.

<!-- When `database/migrations` has a migration file that `All` doesn't list (one you added by hand, for example), `migrate:status` warns you about it, because `migrate` won't run it until you add it to `All`. -->
`database/migrations`에 `All`에 나열되지 않은 마이그레이션 파일(예: 직접 추가한 파일)이 있으면 `migrate:status`가 경고합니다. `All`에 추가하기 전까지는 `migrate`가 해당 마이그레이션을 실행하지 않기 때문입니다.

<a name="rebuilding-the-database"></a>
<!-- ### Rebuilding the database -->
### Rebuilding the database

<!-- During local development, you may want to rebuild your database from scratch. The `migrate:fresh` command drops every table and view in the database, then runs all of your migrations from the beginning. On PostgreSQL, it also drops materialized views, foreign tables, functions, procedures, aggregates, custom types (including enums), domains, and sequences in the schemas on your search path while leaving installed extensions (like `citext` or PostGIS) and their objects intact: -->
로컬 개발 중에 데이터베이스를 처음부터 다시 구축하고 싶을 수 있습니다. `migrate:fresh` 명령어는 데이터베이스의 모든 테이블과 뷰를 삭제한 다음 모든 마이그레이션을 처음부터 실행합니다. PostgreSQL에서는 검색 경로에 있는 스키마의 구체화된 뷰, 외부 테이블, 함수, 프로시저, 집계 함수, 사용자 정의 타입(enum 포함), 도메인, 시퀀스도 삭제하지만 설치된 확장 프로그램(`citext` 또는 PostGIS 등)과 그 객체는 그대로 유지합니다:

```shell
laravel migrate:fresh
```

<!-- `migrate:fresh` drops every table in the database, including tables that no migration created, so don't run it against a database that another application shares. -->
`migrate:fresh`는 마이그레이션으로 생성하지 않은 테이블을 포함하여 데이터베이스의 모든 테이블을 삭제하므로, 다른 애플리케이션과 공유하는 데이터베이스에서는 실행하지 마세요.

<!-- To seed the database right after rebuilding it, pass `--seed` to run your [seeders](seeding.md), or pass `--seeder=posts` to run one seeder by name: -->
데이터베이스를 다시 구축한 직후 시딩하려면 `--seed`를 전달하여 [seeders](seeding.md)를 실행하거나, `--seeder=posts`를 전달하여 이름으로 지정한 시더 하나를 실행하세요:

```shell
laravel migrate:fresh --seed
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Migrations run on your default database, the one `DATABASE_URL` names, unless you pass `--database` to `migrate`, `migrate:fresh`, or `migrate:status` with the name of [another connection](database.md#using-more-than-one-database), like a reporting database: -->
마이그레이션은 기본 데이터베이스, 즉 `DATABASE_URL`에 지정된 데이터베이스에서 실행됩니다. 보고용 데이터베이스와 같은 [another connection](database.md#using-more-than-one-database)의 이름을 `--database` 옵션으로 `migrate`, `migrate:fresh` 또는 `migrate:status`에 전달하면 해당 데이터베이스에서 실행됩니다:

```shell
laravel migrate --database reporting
```

<!-- The migration's `ctx` carries that connection, so the schema builder and `db.Exec` calls inside your migrations target it as well. Each connection keeps its own `migrations` table, so each database records which migrations it has run. -->
마이그레이션의 `ctx`는 해당 커넥션을 전달하므로, 마이그레이션 안의 스키마 빌더와 `db.Exec` 호출도 같은 커넥션을 대상으로 합니다. 각 커넥션은 자체 `migrations` 테이블을 유지하므로 데이터베이스마다 실행한 마이그레이션을 기록합니다.

<a name="running-migrations-in-production"></a>
<!-- ### Running migrations in production -->
### Running migrations in production

<!-- Because migrations can change or drop production data, `migrate` and `migrate:fresh` ask for confirmation whenever `APP_ENV` is `production` or isn't set. Pass `--force` to run without the prompt (in a deploy script, for example). Without `--force`, a deploy script that has no terminal to answer the prompt fails rather than migrating. On a server, run your compiled binary directly rather than `laravel`: -->
마이그레이션은 프로덕션 데이터를 변경하거나 삭제할 수 있으므로, `migrate` 및 `migrate:fresh`는 `APP_ENV`가 `production`이거나 설정되지 않은 경우 항상 확인을 요청합니다. 확인 메시지 없이 실행하려면(예를 들어 배포 스크립트에서) `--force`를 전달하세요. `--force`가 없으면 확인 메시지에 응답할 터미널이 없는 배포 스크립트는 마이그레이션을 수행하지 않고 실패합니다. 서버에서는 `laravel` 대신 컴파일된 바이너리를 직접 실행하세요:

```shell
./app migrate --force
```

<!-- When you deploy to several servers, run `migrate` from a single server or deploy step. If two servers do run it at once, `migrate` holds a database lock while it runs, so each migration still runs only once. -->
여러 서버에 배포할 때는 한 서버나 하나의 배포 단계에서 `migrate`를 실행하세요. 두 서버가 동시에 실행하더라도 `migrate`는 실행 중 데이터베이스 잠금을 유지하므로 각 마이그레이션은 여전히 한 번만 실행됩니다.

<!--
> [!NOTE]
> When you deploy on [Laravel Cloud](https://laravel.com/cloud), put `./app migrate --force` in your deploy commands. Cloud runs them once per deploy, however many instances you have, so you don't need to coordinate this yourself.
-->
> [!NOTE]
> [Laravel Cloud](https://laravel.com/cloud)에 배포할 때는 배포 명령에 `./app migrate --force`를 넣으세요. Cloud는 인스턴스 수에 관계없이 배포마다 이 명령을 한 번 실행하므로, 이를 직접 조율할 필요가 없습니다.

<a name="registering-migrations"></a>
<!-- ## Registering migrations -->
## Registering migrations

<!-- Go can't discover the functions in a directory at run time, so `database/migrations/migrations.go` lists your migrations in `All`, and `make:migration` adds each new migration to the end of the list: -->
Go는 런타임에 디렉터리의 함수를 찾아낼 수 없으므로, `database/migrations/migrations.go`가 `All`에 마이그레이션을 나열하며 `make:migration`은 각 새 마이그레이션을 목록 끝에 추가합니다:

```go
// database/migrations/migrations.go
package migrations

import "go.laravel.com/db"

// All are the application's migrations, which migrate runs in name order.
var All = []db.Migration{
	{Name: "2026_11_10_120000_create_posts_table", Run: createPostsTable},
	{Name: "2026_11_10_160000_index_posts_slug", Run: indexPostsSlug, NoTransaction: true},
}
```

<!-- New applications pass the list to Laravel in `bootstrap/app.go`, so every migration in `All` runs automatically: -->
새 애플리케이션은 `bootstrap/app.go`에서 이 목록을 Laravel에 전달하므로 `All`의 모든 마이그레이션이 자동으로 실행됩니다:

```go
return laravel.Options{
	// ...
	Migrations: migrations.All,
}
```

<!-- `migrate` runs the migrations in name order, whatever their order in `All`, so a migration you merge from another branch may go anywhere in the list. If two migrations share a name, `migrate` refuses to run. -->
`migrate`는 `All` 안의 순서에 관계없이 이름순으로 마이그레이션을 실행하므로, 다른 브랜치에서 병합한 마이그레이션은 목록의 어느 위치에나 놓을 수 있습니다. 이름이 같은 마이그레이션이 두 개 있으면 `migrate`는 실행을 거부합니다.

<a name="package-migrations"></a>
<!-- ### Package migrations -->
### Package migrations

<!-- Packages may ship their own migrations, such as the table a billing package stores invoices in, and add them from their [`Register` method](packages.md#the-register-method). Laravel runs package migrations alongside your application's migrations, in name order: -->
패키지는 청구 패키지가 송장을 저장하는 테이블 등 자체 마이그레이션을 제공하고, [`Register` method](packages.md#the-register-method)에서 이를 추가할 수 있습니다. Laravel은 패키지 마이그레이션을 애플리케이션 마이그레이션과 함께 이름순으로 실행합니다:

```go
func (b *Billing) Register(app *laravel.Registrar) error {
	app.Migrations(migrations.All...)

	return nil
}
```

<!-- The package keeps its migrations in a `migrations` package of its own, which has an `All` list like your application's. To learn more, check out the [package development guide's section on migrations](packages.md#migrations). -->
패키지는 애플리케이션처럼 `All` 목록을 가진 자체 `migrations` 패키지에 마이그레이션을 보관합니다. 자세한 내용은 [package development guide's section on migrations](packages.md#migrations)를 참고하세요.

<a name="squashing-migrations"></a>
<!-- ## Squashing migrations -->
## Squashing migrations

<!-- As you build your application, your `database/migrations` directory may collect hundreds of migrations, which every new database (including your test databases) has to run. If you'd like, you may squash your migrations into a single SQL file with the `schema:dump` command: -->
애플리케이션을 개발하다 보면 `database/migrations` 디렉터리에 수백 개의 마이그레이션이 쌓일 수 있습니다. 테스트 데이터베이스를 포함한 모든 새 데이터베이스는 이를 모두 실행해야 합니다. 원한다면 `schema:dump` 명령어로 마이그레이션을 하나의 SQL 파일로 통합할 수 있습니다:

```shell
laravel schema:dump

# Dump the database schema and delete the migrations it holds...
laravel schema:dump --prune
```

<!-- When you run this command, Laravel writes your database's schema and the rows from its `migrations` table to `database/schema/<connection>-schema.sql`. For the default connection, this file is `database/schema/default-schema.sql` (or `<name>-schema.sql` when `DB_CONNECTION` selects a named [connection](database.md#using-more-than-one-database)). Pass `--database` to dump a different connection, `--path` to write the file elsewhere, or `--without-migration-data` to omit the `migrations` table rows. -->
이 명령어를 실행하면 Laravel은 데이터베이스의 스키마와 `migrations` 테이블의 행을 `database/schema/<connection>-schema.sql`에 기록합니다. 기본 커넥션에서는 `database/schema/default-schema.sql`을 사용합니다. `DB_CONNECTION`이 이름이 있는 [connection](database.md#using-more-than-one-database)을 선택한 경우에는 `<name>-schema.sql`을 사용합니다. 다른 커넥션을 덤프하려면 `--database`를, 다른 위치에 파일을 쓰려면 `--path`를, `migrations` 테이블의 행을 제외하려면 `--without-migration-data`를 전달하세요.

<!-- Passing `--prune` deletes the migration files in `database/migrations` (leaving `migrations.go` and any `_test.go` files in place) and empties `All` so the package continues to compile. -->
`--prune`를 전달하면 `database/migrations`의 마이그레이션 파일이 삭제되고(`migrations.go` 및 모든 `_test.go` 파일은 그대로 유지됨), 패키지를 계속 컴파일할 수 있도록 `All`가 비워집니다.

<!-- When you run `migrate` on a database whose `migrations` table is empty (a new database, or right after `migrate:fresh`), Laravel first loads your connection's schema file and then runs any migrations added since the dump. `migrate:status` omits squashed migrations from the table and summarizes them on one line: -->
`migrations` 테이블이 비어 있는 데이터베이스(새 데이터베이스 또는 `migrate:fresh` 직후의 데이터베이스)에서 `migrate`를 실행하면 Laravel은 먼저 해당 연결의 스키마 파일을 로드한 다음 덤프 이후 추가된 마이그레이션을 실행합니다. `migrate:status`는 통합된 마이그레이션을 표에서 생략하고 한 줄로 요약합니다:

```text
Migration                              Batch  Status
2026_11_20_090000_add_avatar_to_users         pending

42 migrations are squashed into the schema dump.
```

<!-- New applications embed `database/schema` in `database/schema/schema.go` and pass it to Laravel in `bootstrap/app.go` so a server running only your compiled binary can still build a new database from the dump: -->
새 애플리케이션은 `database/schema/schema.go`에서 `database/schema`를 임베딩하고 `bootstrap/app.go`에서 Laravel에 전달합니다. 따라서 컴파일된 바이너리만 실행하는 서버도 덤프로 새 데이터베이스를 만들 수 있습니다:

```go
return laravel.Options{
	// ...
	Migrations: migrations.All,
	Schema:     schema.Dumps,
}
```

<!-- Rebuild the binary after dumping the schema, as you would after adding a migration. If no embedded dump exists for a connection, Laravel reads `database/schema/<connection>-schema.sql` from disk instead. You may pass `--schema-path` to `migrate` or `migrate:fresh` to load a specific file, or `--schema-only` to load the schema without running pending migrations. -->
마이그레이션을 추가했을 때와 마찬가지로, 스키마를 덤프한 뒤에는 바이너리를 다시 빌드하세요. 커넥션에 임베딩된 덤프가 없으면 Laravel은 디스크에서 `database/schema/<connection>-schema.sql`을 읽습니다. `migrate` 또는 `migrate:fresh`에 `--schema-path`를 전달하면 특정 파일을 불러올 수 있으며, `--schema-only`를 전달하면 대기 중인 마이그레이션을 실행하지 않고 스키마만 불러옵니다.

<!-- You should commit your schema file to source control so other developers on your team can quickly create your application's initial database structure. -->
팀의 다른 개발자가 애플리케이션의 초기 데이터베이스 구조를 빠르게 만들 수 있도록 스키마 파일을 소스 관리에 커밋해야 합니다.

<!-- Your tests load the default connection's schema file too. If your tests use a different database driver than local development, such as SQLite while you develop on PostgreSQL, define a dedicated [connection](database.md#defining-more-connections) in `bootstrap/app.go` so it gets its own schema file: -->
테스트도 기본 커넥션의 스키마 파일을 불러옵니다. PostgreSQL로 개발하면서 테스트에는 SQLite를 사용하는 경우처럼, 테스트와 로컬 개발에서 다른 데이터베이스 드라이버를 사용한다면 `bootstrap/app.go`에 전용 [connection](database.md#defining-more-connections)을 정의하여 별도의 스키마 파일을 갖도록 하세요:

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Database.Connections = map[string]config.Connection{
		"testing": {
			URL: env.String("TESTING_DATABASE_URL", "sqlite:database/testing.sqlite"),
		},
	}
}
```

<!-- Select that connection in [`.env.testing`](testing.md#configuring-your-tests): -->
[`.env.testing`](testing.md#configuring-your-tests)에서 이 커넥션을 선택하세요:

```ini
DB_CONNECTION=testing
```

<!-- Then dump both connections so `laraveltest.RefreshDatabase` loads `database/schema/testing-schema.sql` into each test database: -->
그런 다음 두 커넥션을 모두 덤프하면 `laraveltest.RefreshDatabase`가 각 테스트 데이터베이스에 `database/schema/testing-schema.sql`을 불러옵니다:

```shell
laravel schema:dump
laravel migrate --database=testing
laravel schema:dump --database=testing --prune
```

<!--
> [!WARNING]
> Migration squashing supports PostgreSQL, MySQL, MariaDB, and SQLite, and uses the database's command-line client (`pg_dump` and `psql`, `mysqldump` and `mysql`, or `sqlite3`). Install the client on any machine that dumps or loads a schema, including CI and production servers. In-memory SQLite test databases load the schema file directly without the client.
-->
> [!WARNING]
> 마이그레이션 통합은 PostgreSQL, MySQL, MariaDB 및 SQLite를 지원하며, 데이터베이스의 명령줄 클라이언트(`pg_dump` 및 `psql`, `mysqldump` 및 `mysql` 또는 `sqlite3`)를 사용합니다. CI 및 프로덕션 서버를 포함하여 스키마를 덤프하거나 로드하는 모든 머신에 클라이언트를 설치하세요. 인메모리 SQLite 테스트 데이터베이스는 클라이언트 없이 스키마 파일을 직접 로드합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To run your migrations before your tests, pass [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database) when building your test client, as new applications do. Laravel keeps the migrated test database between runs and rebuilds it from your [schema file](#squashing-migrations) and every migration whenever your code or schema file changes, so you don't need to migrate the test database yourself. -->
테스트 전에 마이그레이션을 실행하려면 새 애플리케이션처럼 테스트 클라이언트를 만들 때 [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database)를 전달하세요. Laravel은 테스트 실행 사이에 마이그레이션된 테스트 데이터베이스를 유지합니다. 코드나 스키마 파일이 바뀌면 [schema file](#squashing-migrations)과 모든 마이그레이션으로 데이터베이스를 다시 만들므로, 직접 테스트 데이터베이스를 마이그레이션할 필요가 없습니다.
