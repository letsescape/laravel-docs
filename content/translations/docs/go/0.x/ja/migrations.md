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
マイグレーションはデータベースのバージョン管理のようなものです。チームでスキーマをコードとして定義し、共有できます。変更を取り込んだチームメンバーにローカルデータベースへのカラム追加を依頼したことがあれば、それがマイグレーションで解決できる問題です。

<!-- Each migration is a Go function in `database/migrations` that changes your schema with the [schema builder](schema.md) or with SQL. Laravel records each migration it runs in a `migrations` table, so the `migrate` command runs only the ones that a database hasn't seen. Migrations compile into your application's binary, so a deployed server runs them without your source files. -->
各マイグレーションは `database/migrations` にある Go 関数で、[schema builder](schema.md) または SQL を使ってスキーマを変更します。Laravel は実行したマイグレーションを `migrations` テーブルに記録するため、`migrate` コマンドはそのデータベースで未実行のものだけを実行します。マイグレーションはアプリケーションのバイナリにコンパイルされるため、デプロイ先のサーバーはソースファイルなしで実行できます。

<a name="generating-migrations"></a>
<!-- ## Generating migrations -->
## Generating migrations

<!-- You may use the `make:migration` command to generate a migration. It writes a file in `database/migrations` whose name starts with the current UTC time, so your migrations run in the order you create them: -->
`make:migration` コマンドでマイグレーションを生成できます。作成順に実行されるよう、現在の UTC 時刻で始まる名前のファイルを `database/migrations` に作成します。

```shell
laravel make:migration create_posts_table
```

<!-- The command also adds the new migration to the `All` list in `database/migrations/migrations.go`, which is how your application finds it. To learn more about that list, check out the section on [registering migrations](#registering-migrations). -->
このコマンドは、新しいマイグレーションを `database/migrations/migrations.go` の `All` リストにも追加します。アプリケーションはこのリストを使ってマイグレーションを見つけます。このリストの詳細については、[registering migrations](#registering-migrations)のセクションを参照してください。

<!-- `make:migration` uses the migration's name to guess the table and whether the migration creates it. Names like `create_posts_table` or `create_posts` start the migration with a new `posts` table that has an `id` and timestamps, while names like `add_slug_to_posts_table` start it with an empty `schema.Alter` of `posts`, taking the table name after the final `_to_`, `_from_`, or `_in_`. -->
`make:migration` は、マイグレーションの名前からテーブルと、そのマイグレーションがテーブルを作成するかどうかを推測します。`create_posts_table` や `create_posts` のような名前では、`id` とタイムスタンプを持つ新しい `posts` テーブルを作成する内容でマイグレーションが始まります。一方、`add_slug_to_posts_table` のような名前では、最後の `_to_`、`_from_`、または `_in_` の後にあるテーブル名を使い、`posts` に対する空の `schema.Alter` で始まります。

<!-- If the name doesn't say which table, the generated migration starts empty. You may also name the table yourself, with `--create=posts` for a new table or `--table=posts` for an existing one: -->
名前からテーブルを特定できない場合、生成されるマイグレーションは空の状態で始まります。新しいテーブルには `--create=posts`、既存のテーブルには `--table=posts` を使って、テーブル名を自分で指定することもできます。

```shell
laravel make:migration add_featured_flag --table=posts
```

<a name="migration-structure"></a>
<!-- ## Migration structure -->
## Migration structure

<!-- Each migration is a function that takes a context and returns an error, and Laravel calls it once on each database. `make:migration` names the function after the migration, so `create_posts_table` becomes `createPostsTable`. For example, this migration creates a `posts` table with the [schema builder](schema.md), which writes the right SQL for PostgreSQL, MySQL, MariaDB, or SQLite: -->
各マイグレーションはコンテキストを受け取りエラーを返す関数で、Laravel はデータベースごとに 1 回呼び出します。`make:migration` はマイグレーションに基づいて関数名を付けるため、`create_posts_table` は `createPostsTable` になります。たとえば、次のマイグレーションは、PostgreSQL、MySQL、MariaDB、SQLite に適した SQL を生成する [schema builder](schema.md) で `posts` テーブルを作成します。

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
テーブルに追加できるすべてのカラム型、インデックス、制約については、[schema builder guide](schema.md)を参照してください。マイグレーションでも、アプリケーションの他の部分と同様に、[`db.Exec`](database.md#running-queries)、[query builder](queries.md)、または[models](models.md)を使ってデータベースにクエリを実行できます（たとえば、既存の行の新しいカラムに値を設定する場合など）。

<!-- Laravel runs each migration and its entry in the `migrations` table in a single transaction, which the migration's `ctx` carries. Every schema builder call, query, and model write that you run with `ctx` joins that transaction. On PostgreSQL and SQLite, a failed migration rolls back cleanly without leaving partial schema changes behind, so you can fix the migration and run `migrate` again. -->
Laravel は、各マイグレーションの実行と `migrations` テーブルへの記録を単一のトランザクションで行い、そのトランザクションはマイグレーションの `ctx` によって引き継がれます。`ctx` を使って実行するすべてのスキーマビルダー呼び出し、クエリ、モデルの書き込みは、そのトランザクションに参加します。PostgreSQL と SQLite では、失敗したマイグレーションはスキーマの変更を部分的に残すことなく完全にロールバックされるため、マイグレーションを修正して `migrate` を再実行できます。

<!-- MySQL and MariaDB commit the transaction whenever they run a statement that changes a table (like `CREATE TABLE`), so a failed migration on those databases can leave its earlier statements applied. To avoid half-applied migrations on MySQL and MariaDB, keep each table change in its own migration. -->
MySQL と MariaDB は、テーブルを変更する文（`CREATE TABLE` など）を実行するたびにトランザクションをコミットするため、これらのデータベースでマイグレーションが失敗すると、それ以前の文が適用されたままになることがあります。MySQL と MariaDB でマイグレーションが部分的に適用されるのを避けるには、各テーブル変更をそれぞれ個別のマイグレーションにしてください。

<a name="framework-tables"></a>
<!-- ### Framework tables -->
### Framework tables

<!-- Some of Laravel's database drivers keep their data in tables you rarely change, such as the `database` cache store's `cache` table or the `database` queue driver's `jobs` table. Rather than writing out each driver's columns in your application, you may pass the driver's migration helper directly as `Run` in `database/migrations/migrations.go`: -->
Laravel の一部のデータベースドライバーは、`database` キャッシュストアの `cache` テーブルや `database` キュードライバーの `jobs` テーブルなど、ほとんど変更しないテーブルにデータを保存します。アプリケーションで各ドライバーのカラムを記述する代わりに、`database/migrations/migrations.go` の `Run` にドライバーのマイグレーションヘルパーを直接渡せます。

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
| ヘルパ | 作成するもの |
| --- | --- |
| `auth.CreateTokensTable` | [personal access tokens](api-authentication.md#the-tokens-table)テーブル |
| `cache.CreateTables` | [cache store's](cache.md#the-database-store) `cache`と`cache_locks`テーブル |
| `feature.CreateTable` | [feature flag store's](feature-flags.md#the-features-table) `features`テーブル |
| `queue.CreateTables` | [queue's](queues.md#the-jobs-table) `jobs`、`failed_jobs`、`job_batches`、`job_batch_jobs`テーブル |
| `session.CreateTable` | [session driver's](session.md#the-database-session-table) `sessions`テーブル |
| `workflow.CreateTables` | [workflow store's](workflows.md#the-workflow-tables)の5つの`workflow_*`テーブル |

<!-- If you'd like to customize one of these tables later (adding an index or a column, for instance), write a new forward migration after it has run. -->
後でこれらのテーブルのいずれかをカスタマイズする場合（インデックスやカラムの追加など）は、そのマイグレーションの実行後に、新しい前進用のマイグレーションを作成してください。

<a name="changing-a-migration-that-has-run"></a>
<!-- ### Changing a migration that has run -->
### Changing a migration that has run

<!-- Migrations only run forward: there's no `down` function or rollback command. Rolling back a schema change in production is often unsafe, because dropping tables or columns risks losing live data. To change or undo what an earlier migration did in a live application, write a new migration, like one that drops a column an earlier migration added: -->
マイグレーションは前進方向にのみ実行されます。`down` 関数やロールバックコマンドはありません。本番環境でスキーマ変更をロールバックすることは、テーブルやカラムの削除によって稼働中のデータが失われるリスクがあるため、安全でない場合が多くあります。稼働中のアプリケーションで以前のマイグレーションによる変更を修正したり元に戻したりするには、以前のマイグレーションで追加したカラムを削除するものなど、新しいマイグレーションを作成してください。

```go
// database/migrations/2026_11_12_090000_drop_posts_published_at.go
func dropPostsPublishedAt(ctx context.Context) error {
	return schema.Alter(ctx, "posts", func(table *schema.Blueprint) {
		table.DropColumn("published_at")
	})
}
```

<!-- Laravel tracks each migration by the `Name` its entry in `All` gives it, which `make:migration` sets to the file's name without `.go`. Once a migration has run in a shared or production environment, never edit or rename it: an edited migration won't run again, and a renamed migration will run a second time. -->
Laravel は `All` の各エントリーで指定された `Name` によってマイグレーションを追跡します。`make:migration` はこの値をファイル名から `.go` を除いた名前に設定します。共有環境や本番環境で実行済みのマイグレーションは、編集や名前の変更をしないでください。編集したマイグレーションは再実行されず、名前を変更したマイグレーションはもう一度実行されます。

<!--
> [!NOTE]
> During local development, before your application has launched or before a new migration has been deployed, you may edit the table's existing migration directly and run [`migrate:fresh`](#rebuilding-the-database) to rebuild your local database from scratch.
-->
> [!NOTE]
> ローカル開発中で、アプリケーションをまだ公開していない場合や、新しいマイグレーションをまだデプロイしていない場合は、テーブルの既存のマイグレーションを直接編集し、[`migrate:fresh`](#rebuilding-the-database) を実行してローカルデータベースを最初から再構築できます。

<a name="running-a-migration-without-a-transaction"></a>
<!-- ### Running a migration without a transaction -->
### Running a migration without a transaction

<!-- Some statements can't run inside a transaction, such as an [`Online`](schema.md#changing-large-tables) index build on PostgreSQL, and a large backfill often needs to commit in batches rather than hold one long transaction open. To run a migration without the automatic transaction, set `NoTransaction` on its entry in `All`: -->
PostgreSQL の [`Online`](schema.md#changing-large-tables) インデックス作成など、トランザクション内では実行できない文があります。また、大量の既存データを埋める処理では、長いトランザクションを一つ維持するより、バッチごとにコミットする必要がよくあります。自動トランザクションなしでマイグレーションを実行するには、`All` の該当エントリーに `NoTransaction` を設定してください。

```go
// database/migrations/migrations.go
var All = []db.Migration{
	// ...
	{Name: "2026_11_10_160000_index_posts_slug", Run: indexPostsSlug, NoTransaction: true},
}
```

<!-- The migration's `ctx` then carries the connection pool instead of a transaction. For example, this migration builds an index on PostgreSQL without blocking writes to `posts`: -->
これにより、マイグレーションの `ctx` はトランザクションの代わりにコネクションプールを保持します。たとえば、次のマイグレーションは `posts` への書き込みをブロックせずに PostgreSQL でインデックスを作成します。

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
各ステートメントは即座にコミットされ、関数が `nil` を返すと、Laravel がそのマイグレーションを記録します。トランザクションを使用しないマイグレーションが途中で失敗した場合、すでに実行されたステートメントは適用されたままとなり、次の `migrate` でマイグレーション全体が最初から再実行されます。これらのマイグレーションは、2 回実行しても安全なように作成してください（たとえば、上記のように `if exists` を使用します）。

<a name="supporting-several-databases"></a>
<!-- ### Supporting several databases -->
### Supporting several databases

<!-- While most applications target a single database, [packages](#package-migrations) often ship migrations that need to run on whichever database an application uses. The schema builder translates portable schema definitions for you, but Laravel sends the SQL you pass to `db.Exec` exactly as you wrote it. When a migration needs SQL for one database, check the connection's dialect with `db.From(ctx).Dialect()`: -->
ほとんどのアプリケーションは一つのデータベースを対象にしますが、[packages](#package-migrations) は、アプリケーションがどのデータベースを使っていても動作する必要があるマイグレーションを提供することがよくあります。スキーマビルダーは移植可能なスキーマ定義を変換しますが、Laravel は `db.Exec` に渡した SQL を記述どおりに送信します。特定のデータベース向け SQL が必要な場合は、`db.From(ctx).Dialect()` で接続の方言を確認してください。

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
未実行のマイグレーションをすべて実行するには、`migrate` コマンドを使います。

```shell
laravel migrate
```

<!-- `migrate` creates the `migrations` table the first time, then runs the pending migrations in name order. If a migration fails, `migrate` stops and prints the database's error with the SQL that caused it. The migrations before it stay applied, so once you fix the failing migration, run `migrate` again to run the rest. -->
`migrate` は初回に `migrations` テーブルを作成し、保留中のマイグレーションを名前順に実行します。失敗すると `migrate` は処理を停止し、原因となった SQL とデータベースのエラーを表示します。それ以前のマイグレーションは適用されたままなので、失敗したものを修正し、`migrate` を再実行して残りを実行します。

<a name="creating-a-missing-database"></a>
<!-- ### Creating a missing database -->
### Creating a missing database

<!-- On a new machine, `DATABASE_URL` may name a database that doesn't exist yet. On PostgreSQL, MySQL, and MariaDB, `migrate` and `migrate:fresh` offer to create it, or you may pass `--force` to create it without asking. Laravel connects with the URL's credentials, so the URL's user must have permission to create databases. -->
新しいマシンでは、`DATABASE_URL` がまだ存在しないデータベースを指定していることがあります。PostgreSQL、MySQL、MariaDB では、`migrate` と `migrate:fresh` がデータベースの作成を提案します。`--force` を渡せば、確認せずに作成できます。Laravel は URL の認証情報で接続するため、そのユーザーにはデータベースの作成権限が必要です。

<!-- SQLite creates the database file itself the first time your application opens it, as long as the file's directory exists, as the [database guide](database.md#sqlite) shows. -->
SQLite は、ファイルを置くディレクトリが存在すれば、アプリケーションが初めて開くときにデータベースファイルを自動で作成します。詳細は [database guide](database.md#sqlite) に示されています。

<a name="checking-which-migrations-have-run"></a>
<!-- ### Checking which migrations have run -->
### Checking which migrations have run

<!-- `migrate:status` lists every migration and whether it has run. Each time you run `migrate`, the migrations it runs share one batch number: -->
`migrate:status` はすべてのマイグレーションと実行状況を表示します。1回の `migrate` で実行したマイグレーションには同じバッチ番号が付きます。

```text
Migration                                Batch  Status
2026_09_01_120000_create_audits_table    1      ran, not registered
2026_10_20_090000_create_teams_table     1      ran
2026_10_21_110000_add_team_to_users             pending, out of order
2026_10_27_143000_create_posts_table     2      ran
2026_10_28_101500_create_comments_table         pending
```

<!-- `pending, out of order` marks a pending migration that's older than one that has already run (like a migration merged from another branch), and `migrate` will still run it. `ran, not registered` marks a migration that the database has run but `All` no longer lists, usually because you renamed or deleted it. -->
`pending, out of order` は、すでに実行されたマイグレーションよりも古い未実行のマイグレーション（別のブランチからマージされたマイグレーションなど）を示し、`migrate` はそのマイグレーションも実行します。`ran, not registered` は、データベースで実行済みであるものの、通常は名前の変更や削除によって、`All` に記載されなくなったマイグレーションを示します。

<!-- When `database/migrations` has a migration file that `All` doesn't list (one you added by hand, for example), `migrate:status` warns you about it, because `migrate` won't run it until you add it to `All`. -->
`database/migrations` に、`All` に記載されていないマイグレーションファイル（たとえば手動で追加したもの）がある場合、`migrate:status` が警告を表示します。これは、`All` に追加するまで、`migrate` がそのマイグレーションを実行しないためです。

<a name="rebuilding-the-database"></a>
<!-- ### Rebuilding the database -->
### Rebuilding the database

<!-- During local development, you may want to rebuild your database from scratch. The `migrate:fresh` command drops every table and view in the database, then runs all of your migrations from the beginning. On PostgreSQL, it also drops materialized views, foreign tables, functions, procedures, aggregates, custom types (including enums), domains, and sequences in the schemas on your search path while leaving installed extensions (like `citext` or PostGIS) and their objects intact: -->
ローカル開発中に、データベースを最初から再構築したい場合があります。`migrate:fresh`コマンドはデータベース内のすべてのテーブルとビューを削除し、すべてのマイグレーションを最初から実行します。PostgreSQLでは、検索パス上のスキーマにあるマテリアライズドビュー、外部テーブル、関数、プロシージャ、集約、カスタム型（enumを含む）、ドメイン、シーケンスも削除しますが、インストール済みの拡張機能（`citext`やPostGISなど）とそのオブジェクトはそのまま残します:

```shell
laravel migrate:fresh
```

<!-- `migrate:fresh` drops every table in the database, including tables that no migration created, so don't run it against a database that another application shares. -->
`migrate:fresh` は、どのマイグレーションでも作成されていないテーブルを含め、データベース内のすべてのテーブルを削除するため、別のアプリケーションと共有しているデータベースに対して実行しないでください。

<!-- To seed the database right after rebuilding it, pass `--seed` to run your [seeders](seeding.md), or pass `--seeder=posts` to run one seeder by name: -->
データベースの再構築直後にシード処理を実行するには、`--seed` を渡して [seeders](seeding.md) を実行するか、`--seeder=posts` を渡して名前を指定したシーダーを1つ実行します。

```shell
laravel migrate:fresh --seed
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Migrations run on your default database, the one `DATABASE_URL` names, unless you pass `--database` to `migrate`, `migrate:fresh`, or `migrate:status` with the name of [another connection](database.md#using-more-than-one-database), like a reporting database: -->
マイグレーションは、`DATABASE_URL` で指定されたデフォルトのデータベースで実行されます。ただし、`migrate`、`migrate:fresh`、または `migrate:status` に `--database` を渡し、レポート用データベースなどの [another connection](database.md#using-more-than-one-database) の名前を指定した場合は、そのデータベースで実行されます。

```shell
laravel migrate --database reporting
```

<!-- The migration's `ctx` carries that connection, so the schema builder and `db.Exec` calls inside your migrations target it as well. Each connection keeps its own `migrations` table, so each database records which migrations it has run. -->
マイグレーションの `ctx` はその接続を保持するため、マイグレーション内のスキーマビルダーや `db.Exec` の呼び出しも同じ接続を対象にします。接続ごとに独自の `migrations` テーブルを持ち、それぞれのデータベースで実行したマイグレーションを記録します。

<a name="running-migrations-in-production"></a>
<!-- ### Running migrations in production -->
### Running migrations in production

<!-- Because migrations can change or drop production data, `migrate` and `migrate:fresh` ask for confirmation whenever `APP_ENV` is `production` or isn't set. Pass `--force` to run without the prompt (in a deploy script, for example). Without `--force`, a deploy script that has no terminal to answer the prompt fails rather than migrating. On a server, run your compiled binary directly rather than `laravel`: -->
マイグレーションは本番データを変更または削除する可能性があるため、`migrate` と `migrate:fresh` は、`APP_ENV` が `production` の場合、または未設定の場合に、毎回確認を求めます。確認プロンプトを表示せずに実行するには（たとえばデプロイスクリプト内で）、`--force` を渡します。`--force` を指定しない場合、プロンプトに応答するための端末がないデプロイスクリプトは、マイグレーションを実行せずに失敗します。サーバーでは、`laravel` ではなく、コンパイル済みのバイナリを直接実行してください。

```shell
./app migrate --force
```

<!-- When you deploy to several servers, run `migrate` from a single server or deploy step. If two servers do run it at once, `migrate` holds a database lock while it runs, so each migration still runs only once. -->
複数のサーバーにデプロイする場合は、一つのサーバーまたはデプロイステップで `migrate` を実行してください。2 台のサーバーが同時に実行しても、`migrate` は実行中にデータベースのロックを保持するため、各マイグレーションは 1 回だけ実行されます。

<!--
> [!NOTE]
> When you deploy on [Laravel Cloud](https://laravel.com/cloud), put `./app migrate --force` in your deploy commands. Cloud runs them once per deploy, however many instances you have, so you don't need to coordinate this yourself.
-->
> [!NOTE]
> [Laravel Cloud](https://laravel.com/cloud) にデプロイする場合は、デプロイコマンドに `./app migrate --force` を含めてください。Cloud はインスタンス数にかかわらず、デプロイごとにこれらのコマンドを1回実行するため、自分で実行を調整する必要はありません。

<a name="registering-migrations"></a>
<!-- ## Registering migrations -->
## Registering migrations

<!-- Go can't discover the functions in a directory at run time, so `database/migrations/migrations.go` lists your migrations in `All`, and `make:migration` adds each new migration to the end of the list: -->
Go は実行時にディレクトリ内の関数を検出できないため、`database/migrations/migrations.go` の `All` にマイグレーションを列挙し、`make:migration` は新しいマイグレーションをリストの末尾に追加します。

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
新しいアプリケーションは `bootstrap/app.go` でこのリストを Laravel に渡すため、`All` のすべてのマイグレーションが自動的に実行されます。

```go
return laravel.Options{
	// ...
	Migrations: migrations.All,
}
```

<!-- `migrate` runs the migrations in name order, whatever their order in `All`, so a migration you merge from another branch may go anywhere in the list. If two migrations share a name, `migrate` refuses to run. -->
`migrate` は `All` 内の順序に関係なく名前順にマイグレーションを実行するため、別のブランチからマージしたマイグレーションはリストのどこに置いてもかまいません。同じ名前のマイグレーションが二つある場合、`migrate` は実行を拒否します。

<a name="package-migrations"></a>
<!-- ### Package migrations -->
### Package migrations

<!-- Packages may ship their own migrations, such as the table a billing package stores invoices in, and add them from their [`Register` method](packages.md#the-register-method). Laravel runs package migrations alongside your application's migrations, in name order: -->
パッケージは、請求パッケージが請求書を保存するテーブルなどの独自のマイグレーションを提供し、[`Register` method](packages.md#the-register-method) で追加できます。Laravel はパッケージのマイグレーションをアプリケーションのマイグレーションと合わせて名前順に実行します。

```go
func (b *Billing) Register(app *laravel.Registrar) error {
	app.Migrations(migrations.All...)

	return nil
}
```

<!-- The package keeps its migrations in a `migrations` package of its own, which has an `All` list like your application's. To learn more, check out the [package development guide's section on migrations](packages.md#migrations). -->
パッケージは、アプリケーションと同様に `All` リストを持つ独自の `migrations` パッケージにマイグレーションを保存します。詳しくは、[package development guide's section on migrations](packages.md#migrations) を参照してください。

<a name="squashing-migrations"></a>
<!-- ## Squashing migrations -->
## Squashing migrations

<!-- As you build your application, your `database/migrations` directory may collect hundreds of migrations, which every new database (including your test databases) has to run. If you'd like, you may squash your migrations into a single SQL file with the `schema:dump` command: -->
アプリケーションを開発するにつれ、`database/migrations` ディレクトリに数百のマイグレーションが蓄積することがあります。テスト用を含むすべての新しいデータベースは、これらを実行する必要があります。必要であれば、`schema:dump` コマンドでマイグレーションを一つの SQL ファイルにまとめられます。

```shell
laravel schema:dump

# Dump the database schema and delete the migrations it holds...
laravel schema:dump --prune
```

<!-- When you run this command, Laravel writes your database's schema and the rows from its `migrations` table to `database/schema/<connection>-schema.sql`. For the default connection, this file is `database/schema/default-schema.sql` (or `<name>-schema.sql` when `DB_CONNECTION` selects a named [connection](database.md#using-more-than-one-database)). Pass `--database` to dump a different connection, `--path` to write the file elsewhere, or `--without-migration-data` to omit the `migrations` table rows. -->
このコマンドを実行すると、Laravel はデータベースのスキーマと `migrations` テーブルの行を `database/schema/<connection>-schema.sql` に書き込みます。デフォルト接続では `database/schema/default-schema.sql` を使用します。`DB_CONNECTION` が名前付きの [connection](database.md#using-more-than-one-database) を選択している場合は `<name>-schema.sql` です。別の接続をダンプするには `--database`、別の場所に書き込むには `--path`、`migrations` テーブルの行を省くには `--without-migration-data` を渡してください。

<!-- Passing `--prune` deletes the migration files in `database/migrations` (leaving `migrations.go` and any `_test.go` files in place) and empties `All` so the package continues to compile. -->
`--prune` を渡すと、`database/migrations` 内のマイグレーションファイルが削除され（`migrations.go` とすべての `_test.go` ファイルはそのまま残ります）、パッケージを引き続きコンパイルできるように `All` が空になります。

<!-- When you run `migrate` on a database whose `migrations` table is empty (a new database, or right after `migrate:fresh`), Laravel first loads your connection's schema file and then runs any migrations added since the dump. `migrate:status` omits squashed migrations from the table and summarizes them on one line: -->
`migrations` テーブルが空のデータベース（新しいデータベース、または `migrate:fresh` の直後のデータベース）で `migrate` を実行すると、Laravel は最初に接続のスキーマファイルを読み込み、その後、ダンプ以降に追加されたマイグレーションを実行します。`migrate:status` は、スカッシュされたマイグレーションを表から省略し、1行にまとめて表示します。

```text
Migration                              Batch  Status
2026_11_20_090000_add_avatar_to_users         pending

42 migrations are squashed into the schema dump.
```

<!-- New applications embed `database/schema` in `database/schema/schema.go` and pass it to Laravel in `bootstrap/app.go` so a server running only your compiled binary can still build a new database from the dump: -->
新しいアプリケーションは `database/schema/schema.go` で `database/schema` を埋め込み、`bootstrap/app.go` で Laravel に渡します。これにより、コンパイル済みバイナリだけを実行するサーバーでも、ダンプから新しいデータベースを作成できます。

```go
return laravel.Options{
	// ...
	Migrations: migrations.All,
	Schema:     schema.Dumps,
}
```

<!-- Rebuild the binary after dumping the schema, as you would after adding a migration. If no embedded dump exists for a connection, Laravel reads `database/schema/<connection>-schema.sql` from disk instead. You may pass `--schema-path` to `migrate` or `migrate:fresh` to load a specific file, or `--schema-only` to load the schema without running pending migrations. -->
マイグレーションを追加した場合と同様に、スキーマをダンプした後はバイナリを再ビルドしてください。接続の埋め込みダンプがない場合、Laravel はディスク上の `database/schema/<connection>-schema.sql` を読み取ります。`migrate` または `migrate:fresh` に `--schema-path` を渡して特定のファイルを読み込むことも、`--schema-only` を渡して未実行のマイグレーションを実行せずにスキーマだけを読み込むこともできます。

<!-- You should commit your schema file to source control so other developers on your team can quickly create your application's initial database structure. -->
チームのほかの開発者がアプリケーションの初期データベース構造を素早く作成できるよう、スキーマファイルをソース管理にコミットしてください。

<!-- Your tests load the default connection's schema file too. If your tests use a different database driver than local development, such as SQLite while you develop on PostgreSQL, define a dedicated [connection](database.md#defining-more-connections) in `bootstrap/app.go` so it gets its own schema file: -->
テストもデフォルト接続のスキーマファイルを読み込みます。PostgreSQL で開発しながらテストでは SQLite を使うなど、テストとローカル開発で異なるデータベースドライバーを使う場合は、`bootstrap/app.go` に専用の [connection](database.md#defining-more-connections) を定義し、独自のスキーマファイルを持たせてください。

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
[`.env.testing`](testing.md#configuring-your-tests) でその接続を選択してください。

```ini
DB_CONNECTION=testing
```

<!-- Then dump both connections so `laraveltest.RefreshDatabase` loads `database/schema/testing-schema.sql` into each test database: -->
続いて両方の接続をダンプすると、`laraveltest.RefreshDatabase` が各テストデータベースに `database/schema/testing-schema.sql` を読み込みます。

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
> マイグレーションのスカッシュは PostgreSQL、MySQL、MariaDB、SQLite をサポートし、データベースのコマンドラインクライアント（`pg_dump` と `psql`、`mysqldump` と `mysql`、または `sqlite3`）を使用します。CI や本番サーバーを含め、スキーマをダンプまたは読み込むすべてのマシンにクライアントをインストールしてください。インメモリの SQLite テストデータベースは、クライアントを使用せずにスキーマファイルを直接読み込みます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To run your migrations before your tests, pass [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database) when building your test client, as new applications do. Laravel keeps the migrated test database between runs and rebuilds it from your [schema file](#squashing-migrations) and every migration whenever your code or schema file changes, so you don't need to migrate the test database yourself. -->
テストの前にマイグレーションを実行するには、新しいアプリケーションと同様に、テストクライアントの作成時に [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database) を渡してください。Laravel はテストの実行間でマイグレーション済みのテストデータベースを維持します。コードやスキーマファイルが変更されると、[schema file](#squashing-migrations) とすべてのマイグレーションから再構築するため、テストデータベースを自分でマイグレーションする必要はありません。
