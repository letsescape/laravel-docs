<!-- # Database: migrations -->
# Database: migrations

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
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Migrations are like version control for your database. They let your team define the schema in code and share it. If you've ever had to tell a teammate to add a column to their local database after they pulled your changes, you've faced the problem that migrations solve. -->
마이그레이션은 데이터베이스의 버전 관리와 같습니다. 팀에서 스키마를 코드로 정의하고 공유할 수 있게 해 줍니다. 팀원이 변경 사항을 가져온 후 로컬 데이터베이스에 컬럼을 추가하라고 알려 줘야 했던 적이 있다면, 마이그레이션이 해결하는 문제를 이미 경험한 것입니다.

<!-- Each migration is a Go function in `database/migrations` that changes your schema with the [schema builder](schema.md) or with SQL. Laravel records each migration it runs in a `migrations` table, so the `migrate` command runs only the ones that a database hasn't seen. Migrations compile into your application's binary, so a deployed server runs them without your source files. -->
각 마이그레이션은 `database/migrations`에 있는 Go 함수로, [schema builder](schema.md) 또는 SQL을 사용하여 스키마를 변경합니다. Laravel은 실행한 각 마이그레이션을 `migrations` 테이블에 기록하므로, `migrate` 명령은 해당 데이터베이스에서 아직 실행되지 않은 마이그레이션만 실행합니다. 마이그레이션은 애플리케이션 바이너리에 포함되어 컴파일되므로, 배포된 서버에서는 소스 파일 없이도 실행할 수 있습니다.

<a name="generating-migrations"></a>
<!-- ## Generating migrations -->
## Generating migrations

<!-- You may use the `make:migration` command to generate a migration. It writes a file in `database/migrations` whose name starts with the current UTC time, so your migrations run in the order you create them: -->
`make:migration` 명령을 사용하여 마이그레이션을 생성할 수 있습니다. 이 명령은 `database/migrations`에 현재 UTC 시간으로 시작하는 이름의 파일을 작성하므로, 마이그레이션은 생성한 순서대로 실행됩니다:

```shell
go run . make:migration create_posts_table
```

<!-- The command also adds the migration to the `All` list in `database/migrations/migrations.go`, which is how your application finds the migration. To learn why Go migrations need a list and how your application reads it, check out [Registering migrations](#registering-migrations). -->
이 명령은 `database/migrations/migrations.go`의 `All` 목록에도 마이그레이션을 추가하며, 애플리케이션은 이 목록을 통해 마이그레이션을 찾습니다. Go 마이그레이션에 목록이 필요한 이유와 애플리케이션이 이 목록을 읽는 방법을 알아보려면 [Registering migrations](#registering-migrations)을 참고하세요.

<!-- `make:migration` uses the migration's name to guess the table and whether the migration creates that table. A name such as `create_posts_table` starts the migration with a new `posts` table that has an `id` and timestamps, ready for your columns. A name such as `add_slug_to_posts_table` starts the migration with an empty `Alter` of `posts` for you to fill in. -->
`make:migration`는 마이그레이션 이름을 사용하여 테이블과 해당 마이그레이션이 그 테이블을 생성하는지 여부를 추정합니다. `create_posts_table`과 같은 이름을 사용하면 `id`와 타임스탬프가 있고 컬럼을 추가할 준비가 된 새 `posts` 테이블로 마이그레이션을 시작합니다. `add_slug_to_posts_table`와 같은 이름을 사용하면 직접 내용을 채울 수 있도록 `posts`에 대한 빈 `Alter`로 마이그레이션을 시작합니다.

<!-- If the name doesn't say which table, you may name the table yourself, with `--create=posts` for a new table or `--table=posts` for an existing one: -->
이름에 어떤 테이블인지 드러나지 않는 경우, 새 테이블에는 `--create=posts`를, 기존 테이블에는 `--table=posts`를 사용하여 테이블을 직접 지정할 수 있습니다:

```shell
go run . make:migration add_featured_flag --table=posts
```

<a name="migration-structure"></a>
<!-- ## Migration structure -->
## Migration structure

<!-- A migration is a function that takes a context and returns an error, and Laravel calls the function once on each database. `make:migration` names the function after the migration, so `create_posts_table` becomes `createPostsTable`. For example, this is the `create_posts_table` migration after you add a post's columns. The [schema builder](schema.md) writes the SQL for your database, so the same migration runs on PostgreSQL, MySQL, MariaDB, and SQLite: -->
마이그레이션은 컨텍스트를 받아 오류를 반환하는 함수이며, Laravel은 각 데이터베이스에서 이 함수를 한 번 호출합니다. `make:migration`는 마이그레이션 이름을 바탕으로 함수 이름을 지정하므로, `create_posts_table`은 `createPostsTable`가 됩니다. 예를 들어, 다음은 게시물의 컬럼을 추가한 후의 `create_posts_table` 마이그레이션입니다. [schema builder](schema.md)가 데이터베이스에 맞는 SQL을 작성하므로, 동일한 마이그레이션이 PostgreSQL, MySQL, MariaDB, SQLite에서 실행됩니다:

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

<!-- To see every column type, index, and foreign key you may add, check out the [schema builder guide](schema.md). A migration may also run SQL with `db.Exec`, or read and write rows with [`db.Table`](queries.md) or [models](models.md), such as to fill in a new column for existing rows. The migration's `ctx` carries its transaction, so the schema builder calls, queries, and model writes that run with `ctx` all join that transaction. -->
추가할 수 있는 모든 컬럼 타입, 인덱스, 외래 키를 확인하려면 [schema builder guide](schema.md)를 참고하세요. 마이그레이션에서는 `db.Exec`로 SQL을 실행하거나, [`db.Table`](queries.md) 또는 [models](models.md)로 행을 읽고 쓸 수도 있습니다. 예를 들어 기존 행의 새 컬럼에 값을 채울 수 있습니다. 마이그레이션의 `ctx`에는 해당 트랜잭션이 포함되므로, `ctx`를 사용해 실행하는 스키마 빌더 호출, 쿼리, 모델 쓰기는 모두 해당 트랜잭션에 참여합니다.

<!-- Laravel records the migration in the same transaction. On PostgreSQL and SQLite, a failed migration leaves neither its changes nor its record behind, so you can fix the migration and run `migrate` again. -->
Laravel은 같은 트랜잭션에서 마이그레이션을 기록합니다. PostgreSQL과 SQLite에서는 마이그레이션이 실패하면 변경 사항과 기록이 모두 남지 않으므로, 마이그레이션을 수정한 뒤 `migrate`를 다시 실행할 수 있습니다.

<!-- MySQL and MariaDB commit the transaction when they run a statement that changes a table, such as `CREATE TABLE`. On those databases, a failed migration can leave its earlier changes behind for you to undo by hand, so give each table change its own migration. -->
MySQL과 MariaDB는 `CREATE TABLE`처럼 테이블을 변경하는 문을 실행할 때 트랜잭션을 커밋합니다. 이러한 데이터베이스에서는 마이그레이션이 실패해도 앞서 적용한 변경 사항이 남아 수동으로 되돌려야 할 수 있으므로, 각 테이블 변경을 별도의 마이그레이션으로 만드세요.

<a name="changing-a-migration-that-has-run"></a>
<!-- ### Changing a migration that has run -->
### Changing a migration that has run

<!-- Migrations only run forward. There's no `down` function and no command that rolls a migration back. To change or undo what a migration did, add a new migration, such as one that drops a column an earlier migration added: -->
마이그레이션은 정방향으로만 실행됩니다. `down` 함수도 없고 마이그레이션을 롤백하는 명령어도 없습니다. 마이그레이션이 수행한 작업을 변경하거나 되돌리려면, 이전 마이그레이션에서 추가한 컬럼을 삭제하는 것과 같은 새 마이그레이션을 추가하세요:

```go
// database/migrations/2026_11_12_090000_drop_posts_published_at.go
func dropPostsPublishedAt(ctx context.Context) error {
	return schema.Alter(ctx, "posts", func(table *schema.Blueprint) {
		table.DropColumn("published_at")
	})
}
```

<!-- Laravel records each migration by the `Name` that `All` gives it, which `make:migration` sets to the file's name without `.go`. Once another database, such as production, has run a migration, don't edit or rename that migration. The other database never runs an edited migration again, and it runs a renamed migration a second time. -->
Laravel은 `All`에서 지정한 `Name`으로 각 마이그레이션을 기록하며, `make:migration`는 이 값을 파일 이름에서 `.go`를 제외한 이름으로 설정합니다. 프로덕션과 같은 다른 데이터베이스에서 마이그레이션을 실행한 후에는 해당 마이그레이션을 수정하거나 이름을 바꾸지 마세요. 다른 데이터베이스는 수정된 마이그레이션을 다시 실행하지 않으며, 이름이 바뀐 마이그레이션은 두 번째로 실행합니다.

<!-- If only your development database has run the migration, you may edit the migration, then rebuild your database with [`migrate:fresh`](#dropping-all-tables). -->
개발 데이터베이스에서만 해당 마이그레이션을 실행했다면, 마이그레이션을 수정한 다음 [`migrate:fresh`](#dropping-all-tables)로 데이터베이스를 다시 구축할 수 있습니다.

<a name="running-a-migration-without-a-transaction"></a>
<!-- ### Running a migration without a transaction -->
### Running a migration without a transaction

<!-- Some statements can't run in a transaction, such as an [`Online`](schema.md#creating-indexes) index build on PostgreSQL. A large backfill may also need to commit in chunks rather than hold one long transaction open. To run a migration without a transaction, set `NoTransaction` on its entry in `All`: -->
PostgreSQL의 [`Online`](schema.md#creating-indexes) 인덱스 생성처럼 일부 문은 트랜잭션 내에서 실행할 수 없습니다. 대규모 백필 역시 하나의 트랜잭션을 오랫동안 열어 두는 대신 여러 묶음으로 나누어 커밋해야 할 수 있습니다. 트랜잭션 없이 마이그레이션을 실행하려면 `All`의 해당 항목에 `NoTransaction`을 설정하세요:

```go
// database/migrations/migrations.go
var All = []db.Migration{
	// ...
	{Name: "2026_11_10_160000_index_posts_slug", Run: indexPostsSlug, NoTransaction: true},
}
```

<!-- The migration's `ctx` then carries the connection pool instead of a transaction. For example, this migration builds an index on PostgreSQL without blocking writes to `posts`: -->
그러면 마이그레이션의 `ctx`에는 트랜잭션 대신 연결 풀이 포함됩니다. 예를 들어 다음 마이그레이션은 PostgreSQL에서 `posts`에 대한 쓰기를 차단하지 않고 인덱스를 생성합니다:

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

<!-- Each statement commits on its own, and Laravel records the migration once the function returns nil. If the migration fails partway, the statements that already ran stay applied, and the next `migrate` runs the whole migration again. Write these migrations so they're safe to run twice, such as with the `if exists` in this example. -->
각 문은 개별적으로 커밋되며, 함수가 nil을 반환하면 Laravel이 마이그레이션을 기록합니다. 마이그레이션이 도중에 실패하면 이미 실행된 문은 적용된 상태로 유지되고, 다음 `migrate` 실행 시 전체 마이그레이션이 다시 실행됩니다. 이 예제의 `if exists`처럼 두 번 실행해도 안전하도록 이러한 마이그레이션을 작성하세요.

<a name="supporting-several-databases"></a>
<!-- ### Supporting several databases -->
### Supporting several databases

<!-- Most applications run on one database and can skip this section. A [package's](packages.md) migrations, though, run on whichever database each application uses. The schema builder writes each database's SQL for you, but Laravel sends the SQL you pass to `db.Exec` exactly as you wrote it. When a migration needs SQL that the schema builder doesn't write, check the connection's dialect with `db.From(ctx).Dialect()`: -->
대부분의 애플리케이션은 하나의 데이터베이스에서 실행되므로 이 섹션을 건너뛰어도 됩니다. 하지만 [package's](packages.md) 마이그레이션은 각 애플리케이션이 사용하는 데이터베이스에서 실행됩니다. 스키마 빌더는 각 데이터베이스의 SQL을 대신 작성해 주지만, Laravel은 `db.Exec`에 전달한 SQL을 작성된 그대로 전송합니다. 마이그레이션에 스키마 빌더가 작성하지 않는 SQL이 필요한 경우, `db.From(ctx).Dialect()`로 연결의 SQL 방언을 확인하세요:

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
<!-- ## Running migrations -->
## Running migrations

<!-- To run every migration that hasn't run yet, use the `migrate` command: -->
아직 실행되지 않은 모든 마이그레이션을 실행하려면 `migrate` 명령을 사용하세요:

```shell
go run . migrate
```

<!-- `migrate` creates the `migrations` table the first time, then runs the pending migrations in name order. If a migration fails, `migrate` stops and prints the database's error with the SQL that caused it. The migrations before it stay applied, so once you fix the failing migration, run `migrate` again to run the rest. -->
`migrate`는 처음 실행할 때 `migrations` 테이블을 생성한 다음, 대기 중인 마이그레이션을 이름순으로 실행합니다. 마이그레이션이 실패하면 `migrate`가 중단되고 데이터베이스 오류와 그 원인이 된 SQL을 출력합니다. 그 이전의 마이그레이션은 적용된 상태로 유지되므로, 실패한 마이그레이션을 수정한 후 `migrate`를 다시 실행하여 나머지를 실행하세요.

<!-- When several servers deploy at once, each server may run `migrate`. The command holds a database lock while it runs, so each migration still runs only once. -->
여러 서버가 동시에 배포될 때 각 서버에서 `migrate`를 실행할 수 있습니다. 이 명령은 실행되는 동안 데이터베이스 잠금을 유지하므로, 이 경우에도 각 마이그레이션은 한 번만 실행됩니다.

<a name="creating-a-missing-database"></a>
<!-- ### Creating a missing database -->
### Creating a missing database

<!-- On a new machine, `DATABASE_URL` may name a database that doesn't exist yet. `migrate` and `migrate:fresh` offer to create the database, and `--force` creates the database without asking. Laravel connects with the URL's credentials, so the URL's user needs permission to create databases. A SQLite database is never missing, because SQLite creates the file when it opens the database. -->
새 머신에서는 `DATABASE_URL`가 아직 존재하지 않는 데이터베이스를 지정할 수 있습니다. `migrate`와 `migrate:fresh`는 데이터베이스를 생성할지 묻고, `--force`는 묻지 않고 데이터베이스를 생성합니다. Laravel은 URL의 자격 증명으로 연결하므로, URL에 지정된 사용자에게 데이터베이스 생성 권한이 있어야 합니다. SQLite는 데이터베이스를 열 때 파일을 생성하므로 SQLite 데이터베이스가 없는 경우는 없습니다.

<a name="checking-which-migrations-have-run"></a>
<!-- ### Checking which migrations have run -->
### Checking which migrations have run

<!-- To see which migrations a database has run, use the `migrate:status` command. Each time you run `migrate`, the migrations that run together share one batch number: -->
데이터베이스에서 어떤 마이그레이션이 실행되었는지 확인하려면 `migrate:status` 명령을 사용하세요. `migrate`를 실행할 때마다 함께 실행되는 마이그레이션은 하나의 배치 번호를 공유합니다:

```text
Migration                                Batch  Status
2026_09_01_120000_create_audits_table    1      Ran, not registered
2026_10_20_090000_create_teams_table     1      Ran
2026_10_21_110000_add_team_to_users             Pending, out of order
2026_10_27_143000_create_posts_table     2      Ran
2026_10_28_101500_create_comments_table         Pending
```

<!-- `Pending, out of order` marks a pending migration that's older than one that has already run, such as one merged from another branch. `migrate` still runs it. `Ran, not registered` marks a migration that the database has run but `All` no longer lists, such as one you deleted or renamed. -->
`Pending, out of order`는 다른 브랜치에서 병합된 마이그레이션처럼, 이미 실행된 마이그레이션보다 오래된 대기 중인 마이그레이션을 표시합니다. `migrate`는 이러한 마이그레이션도 실행합니다. `Ran, not registered`는 삭제하거나 이름을 변경한 마이그레이션처럼, 데이터베이스에서 실행되었지만 `All`에는 더 이상 나열되지 않는 마이그레이션을 표시합니다.

<!-- When `database/migrations` has a migration file that `All` doesn't list, `migrate:status` warns about it, because `migrate` doesn't run it. -->
`database/migrations`에 `All`에 나열되지 않은 마이그레이션 파일이 있으면 `migrate:status`가 경고합니다. `migrate`가 해당 파일을 실행하지 않기 때문입니다.

<a name="dropping-all-tables"></a>
<!-- ### Dropping all tables -->
### Dropping all tables

<!-- While you develop, you'll sometimes want to start over from an empty database. `migrate:fresh` drops every table and view in the database, then runs every migration: -->
개발 중에는 빈 데이터베이스에서 다시 시작하고 싶을 때가 있습니다. `migrate:fresh`는 데이터베이스의 모든 테이블과 뷰를 삭제한 다음 모든 마이그레이션을 실행합니다:

```shell
go run . migrate:fresh
```

<!-- `migrate:fresh` also drops tables that no migration created, and deletes all of their data, so don't run the command against a database that another application shares. -->
`migrate:fresh`는 마이그레이션으로 생성하지 않은 테이블도 삭제하고 해당 테이블의 모든 데이터도 삭제하므로, 다른 애플리케이션과 공유하는 데이터베이스에서는 이 명령을 실행하지 마세요.

<!-- To fill the new tables with rows to work with, pass `--seed`, which runs your [seeders](seeding.md) after the migrations. `migrate` takes `--seed` too: -->
새 테이블을 작업에 사용할 행으로 채우려면 `--seed`를 전달하세요. 그러면 마이그레이션 후에 [seeders](seeding.md)가 실행됩니다. `migrate`도 `--seed`를 받습니다:

```shell
go run . migrate:fresh --seed
```

<!-- To run one seeder instead of all of them, such as the seeder that fills your posts, pass its name to `--seeder`: -->
모든 시더 대신 게시물을 채우는 시더와 같은 특정 시더 하나만 실행하려면 해당 이름을 `--seeder`에 전달하세요:

```shell
go run . migrate:fresh --seeder posts
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Migrations run on the default database, the one that `DATABASE_URL` names. When your application has [another connection](database.md#using-more-than-one-database), such as a reporting database, pass its name to `--database`, which `migrate`, `migrate:fresh`, and `migrate:status` all take: -->
마이그레이션은 `DATABASE_URL`에 지정된 기본 데이터베이스에서 실행됩니다. 애플리케이션에 보고용 데이터베이스와 같은 [another connection](database.md#using-more-than-one-database)가 있으면 해당 이름을 `--database`에 전달하세요. `migrate`, `migrate:fresh`, `migrate:status` 모두 이 옵션을 받습니다:

```shell
go run . migrate --database reporting
```

<!-- The command runs every migration in `All` on that connection and keeps a separate `migrations` table there, so each database records which migrations it has run. Each migration runs on the connection its `ctx` carries, so the migration changes whichever database the command chose. -->
이 명령은 해당 연결에서 `All`의 모든 마이그레이션을 실행하고 그곳에 별도의 `migrations` 테이블을 유지하므로, 각 데이터베이스는 자신이 실행한 마이그레이션을 기록합니다. 각 마이그레이션은 자신의 `ctx`에 담긴 연결에서 실행되므로, 명령이 선택한 데이터베이스를 변경합니다.

<a name="running-migrations-in-production"></a>
<!-- ### Running migrations in production -->
### Running migrations in production

<!-- Some migrations destroy data, such as a migration that drops a column. To protect your production database, `migrate` and `migrate:fresh` ask for confirmation when `APP_ENV` is `production` or isn't set. To run without the prompt, such as in a deploy script, pass `--force`. On a server, run your compiled binary instead of `go run .`: -->
열을 삭제하는 마이그레이션처럼 일부 마이그레이션은 데이터를 파괴합니다. 프로덕션 데이터베이스를 보호하기 위해 `migrate`와 `migrate:fresh`는 `APP_ENV`가 `production`이거나 설정되지 않은 경우 확인을 요청합니다. 배포 스크립트에서처럼 확인 프롬프트 없이 실행하려면 `--force`를 전달하세요. 서버에서는 `go run .` 대신 컴파일된 바이너리를 실행하세요:

```shell
./app migrate --force
```

<!-- If there's no terminal to ask for confirmation, the command stops, so a deploy script without `--force` fails rather than waiting. -->
확인을 요청할 터미널이 없으면 명령이 중지되므로, `--force`이 없는 배포 스크립트는 대기하지 않고 실패합니다.

<a name="registering-migrations"></a>
<!-- ## Registering migrations -->
## Registering migrations

<!-- Go can't discover the functions in a directory at run time, so `database/migrations/migrations.go` lists your migrations in `All`. `make:migration` adds each new migration to the end of the list: -->
Go는 런타임에 디렉터리의 함수를 찾아낼 수 없으므로, `database/migrations/migrations.go`은 `All`에 마이그레이션을 나열합니다. `make:migration`은 새 마이그레이션을 목록 끝에 추가합니다:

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

<!-- New applications pass the list to Laravel in `bootstrap/app.go`: -->
새 애플리케이션은 `bootstrap/app.go`에서 Laravel에 목록을 전달합니다:

```go
return laravel.Options{
	// ...
	Migrations: migrations.All,
}
```

<!-- `migrate` runs the migrations in name order, whatever their order in `All`, so a migration you merge from another branch may go anywhere in the list. If two migrations share a name, `migrate` refuses to run either one. -->
`migrate`은 `All`에서의 순서와 관계없이 이름순으로 마이그레이션을 실행하므로, 다른 브랜치에서 병합한 마이그레이션은 목록의 어느 위치에나 둘 수 있습니다. 두 마이그레이션의 이름이 같으면 `migrate`은 둘 다 실행하지 않습니다.

<!-- An installed [package](packages.md#migrations) may add migrations of its own, such as the table a billing package stores invoices in. `migrate` runs the package's migrations together with yours, in name order. -->
설치된 [package](packages.md#migrations)은 청구 패키지가 청구서를 저장하는 테이블과 같은 자체 마이그레이션을 추가할 수 있습니다. `migrate`은 패키지의 마이그레이션을 여러분의 마이그레이션과 함께 이름순으로 실행합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that use [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database) build their database from your migrations. Whenever your code has changed, the test binary rebuilds its test database from every migration, so you don't need to migrate the test database yourself after you add or edit a migration. -->
[`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database)을 사용하는 테스트는 여러분의 마이그레이션으로 데이터베이스를 구축합니다. 코드가 변경될 때마다 테스트 바이너리는 모든 마이그레이션을 사용해 테스트 데이터베이스를 다시 구축하므로, 마이그레이션을 추가하거나 수정한 후 테스트 데이터베이스를 직접 마이그레이션할 필요가 없습니다.
