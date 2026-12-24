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
マイグレーションはデータベースのバージョン管理のようなものです。チームでスキーマをコードとして定義し、共有できます。変更を取り込んだチームメンバーにローカルデータベースへのカラム追加を依頼したことがあれば、それがマイグレーションで解決できる問題です。

<!-- Each migration is a Rust file in `database/migrations` that changes your schema with the [schema builder](schema.md) or with SQL. Laravel records each migration it runs in a `migrations` table, so the `migrate` command runs only the ones that a database hasn't seen. Migrations compile into your application's binary, so a deployed server runs them without your source files. -->
各マイグレーションは `database/migrations` 内の Rust ファイルで、[schema builder](schema.md) または SQL を使ってスキーマを変更します。Laravel は実行したマイグレーションを `migrations` テーブルに記録するため、`migrate` コマンドはそのデータベースで未実行のものだけを実行します。マイグレーションはアプリケーションのバイナリにコンパイルされるため、デプロイ先ではソースファイルなしで実行できます。

<a name="generating-migrations"></a>
<!-- ## Generating migrations -->
## Generating migrations

<!-- You may use the `make:migration` command to generate a migration. It writes a file in `database/migrations` whose name starts with the current UTC time, so your migrations run in the order you create them: -->
`make:migration` コマンドでマイグレーションを生成できます。作成順に実行されるよう、現在の UTC 時刻で始まる名前のファイルを `database/migrations` に作成します。

```shell
laravel make:migration create_posts_table
```

<!-- `make:migration` infers the target table and operation from the migration name. Names like `create_posts_table` or `create_posts` scaffold a new `posts` table with an `id` and timestamps, while names like `add_slug_to_posts_table` scaffold an `alter("posts", ..)` block by extracting the table name after the final `_to_`, `_from_`, or `_in_`. -->
`make:migration` は、マイグレーション名から対象のテーブルと操作を推論します。`create_posts_table` や `create_posts` のような名前の場合、`id` とタイムスタンプを持つ新しい `posts` テーブルの雛形を生成します。一方、`add_slug_to_posts_table` のような名前の場合、最後の `_to_`、`_from_`、または `_in_` の後にあるテーブル名を抽出し、`alter("posts", ..)` ブロックの雛形を生成します。

<!-- If the table cannot be inferred from the name, the generated migration starts empty. You can also specify the table explicitly with `--create=posts` for a new table or `--table=posts` for an existing one. -->
名前からテーブルを推論できない場合、生成されるマイグレーションは空の状態になります。新しいテーブルには `--create=posts`、既存のテーブルには `--table=posts` を使用して、テーブルを明示的に指定することもできます。

<a name="migration-structure"></a>
<!-- ## Migration structure -->
## Migration structure

<!-- Each migration defines a single public `migrate` function that Laravel executes once per database. For example, this migration creates a `posts` table using the [schema builder](schema.md), generating the appropriate SQL for PostgreSQL, MySQL, MariaDB, or SQLite automatically: -->
各マイグレーションは、Laravelがデータベースごとに一度実行する単一の公開`migrate`関数を定義します。たとえば、次のマイグレーションは[schema builder](schema.md)を使用して`posts`テーブルを作成し、PostgreSQL、MySQL、MariaDB、SQLiteに適したSQLを自動的に生成します。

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
テーブルのブループリントで使用できるすべてのカラム型、インデックス、制約については、[Schema Builder](schema.md)ガイドを参照してください。マイグレーションでは、アプリケーションの他の部分と同じ[query API](database.md#raw-queries)を使ってクエリを実行することもできます（たとえば、`db::query!`を実行して新しいカラムにデータを補完できます）。`migrate`はアプリケーションのコンテキスト内で実行されるため、`config()`やコンテナのサービスも使用できます。

<!-- When `migrate` accepts `&mut Transaction<'_>`, Laravel wraps both your migration and its entry in the `migrations` table inside a single transaction. On PostgreSQL and SQLite, a failed migration rolls back cleanly without leaving partial schema changes behind, so you can fix the file and re-run `migrate`. Any query executed on the migration's connection automatically participates in the transaction. -->
`migrate`が`&mut Transaction<'_>`を受け取る場合、Laravelはマイグレーションと`migrations`テーブル内のそのエントリを単一のトランザクションにまとめます。PostgreSQLとSQLiteでは、マイグレーションが失敗するとスキーマの変更が中途半端に残ることなくロールバックされるため、ファイルを修正して`migrate`を再実行できます。マイグレーションの接続で実行されるクエリはすべて、自動的にトランザクションに参加します。

<!-- MySQL and MariaDB issue an implicit commit whenever a DDL statement like `CREATE TABLE` runs, so a failed migration on those engines can leave earlier statements applied. To avoid half-applied migrations on MySQL and MariaDB, keep each table change in its own migration file. -->
MySQLとMariaDBは、`CREATE TABLE`のようなDDL文が実行されるたびに暗黙的なコミットを行うため、これらのデータベースエンジンではマイグレーションが失敗しても、それ以前の文が適用されたままになることがあります。MySQLとMariaDBでマイグレーションが中途半端に適用されるのを避けるため、テーブルの変更はそれぞれ個別のマイグレーションファイルに記述してください。

<a name="framework-tables"></a>
<!-- ### Framework tables -->
### Framework tables

<!-- Some of Laravel's database drivers keep their data in tables you rarely change, such as the `database` cache store's `cache` table or the `database` queue driver's `jobs` table. Rather than copying each driver's schema into your application, you may create these tables with a migration that holds only the driver's macro: -->
Laravel の一部のデータベースドライバーは、`database` キャッシュストアの `cache` テーブルや `database` キュードライバーの `jobs` テーブルのように、ほとんど変更しないテーブルにデータを保存します。各ドライバーのスキーマをコピーする代わりに、ドライバーのマクロだけを含むマイグレーションでテーブルを作成できます。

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
| マクロ | 作成されるもの |
| --- | --- |
| `laravel::auth::tokens_table!()` | [personal access tokens](api-authentication.md#the-tokens-table)テーブル |
| `laravel::cache::tables!()` | [cache store's](cache.md#the-database-store)`cache`テーブルと`cache_locks`テーブル |
| `laravel::feature::table!()` | [feature flag store's](feature-flags.md#the-features-table)`features`テーブル |
| `laravel::queue::tables!()` | [queue's](queues.md#the-jobs-table)`jobs`、`failed_jobs`、`job_batches`、`job_batch_jobs`テーブル |
| `laravel::session::table!()` | [session driver's](session.md#the-database-session-table)`sessions`テーブル |
| `laravel::workflow::tables!()` | [workflow store's](workflows.md#the-workflow-tables)5つの`workflow_*`テーブル |

<!-- Each macro defines the migration's `migrate` function and runs it in a transaction. If you'd like to change one of these tables later (renaming it or adding a column, for example), replace the macro with the migration its guide shows and edit it. A migration that has already run doesn't run again, so make changes to a table that already exists in a new migration. -->
各マクロはマイグレーションの `migrate` 関数を定義し、トランザクション内で実行します。後でこれらのテーブルを変更する場合（名前の変更やカラムの追加など）は、マクロをそのガイドに示されているマイグレーションに置き換えて編集してください。実行済みのマイグレーションは再実行されないため、既存のテーブルへの変更は新しいマイグレーションで行ってください。

<a name="changing-a-migration-that-has-run"></a>
<!-- ### Changing a migration that has run -->
### Changing a migration that has run

<!-- Migrations are forward-only: there is no `down` function or rollback command. Rolling back a schema change in production is often unsafe because dropping tables or columns risks losing live data, so modifying or undoing a previous migration in a live application is done by writing a new forward migration (for example, dropping a column added earlier): -->
マイグレーションは前方への変更のみを扱います。`down`関数やロールバックコマンドはありません。本番環境でスキーマの変更をロールバックすると、テーブルやカラムの削除によって稼働中のデータが失われるおそれがあり、安全でないことが多いため、稼働中のアプリケーションで以前のマイグレーションを変更または取り消すには、新しい前方へのマイグレーションを作成します（たとえば、以前追加したカラムを削除します）。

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
Laravelは各マイグレーションをファイル名（`.rs`を除く）で追跡します。共有環境または本番環境で実行されたマイグレーションは、決して編集したり名前を変更したりしないでください。編集したマイグレーションは再実行されず、名前を変更したマイグレーションはもう一度実行されます。

<!--
> [!NOTE]
> During local development before your application has launched (or before a new migration has been deployed), you can modify the table's existing migration directly and run [`migrate:fresh`](#rebuilding-the-database) to rebuild your local database from scratch.
-->
> [!NOTE]
> アプリケーションの公開前（または新しいマイグレーションのデプロイ前）のローカル開発中は、テーブルの既存のマイグレーションを直接変更し、[`migrate:fresh`](#rebuilding-the-database) を実行してローカルデータベースを最初から再構築できます。

<a name="running-a-migration-without-a-transaction"></a>
<!-- ### Running a migration without a transaction -->
### Running a migration without a transaction

<!-- Some statements cannot execute inside a transaction, such as an [`online`](schema.md#changing-large-tables) concurrent index build on PostgreSQL, and large data backfills often need to commit in batches rather than holding a single long-running transaction. To opt out of the automatic transaction, accept `&Connection` instead of `&mut Transaction<'_>`: -->
PostgreSQLでの[`online`](schema.md#changing-large-tables)を使用した並行インデックス構築など、一部の文はトランザクション内で実行できません。また、大量のデータを補完する場合は、単一の長時間実行されるトランザクションを維持するのではなく、バッチ単位でコミットする必要があることが多くあります。自動トランザクションを無効にするには、`&mut Transaction<'_>`の代わりに`&Connection`を受け取ります。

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
各文は直ちにコミットされ、`migrate`が`Ok(())`を返すとLaravelがマイグレーションを記録します。トランザクションを使用しないマイグレーションが途中で失敗した場合、すでに実行された文は適用されたままとなり、次回の`migrate`実行時にはファイルが先頭から実行されます。そのため、これらのマイグレーションは冪等になるように記述してください（たとえば、上記の`IF EXISTS`を使用します）。

<a name="supporting-several-databases"></a>
<!-- ### Supporting several databases -->
### Supporting several databases

<!-- While most applications target a single database engine, packages often ship migrations that need to run on whichever database an application uses. The schema builder translates portable schema definitions for you, whereas raw SQL is sent as written. When a migration requires engine-specific SQL, branch on `tx.driver()`: -->
ほとんどのアプリケーションは単一のデータベースエンジンを対象としますが、パッケージにはアプリケーションが使用するどのデータベースでも実行できる必要があるマイグレーションが含まれることがよくあります。スキーマビルダは移植可能なスキーマ定義を変換しますが、生の SQL は記述されたまま送信されます。マイグレーションにエンジン固有の SQL が必要な場合は、`tx.driver()`に応じて分岐します:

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
未実行のマイグレーションをすべて実行するには、`migrate` コマンドを使います。

```shell
laravel migrate
```

<!-- `migrate` creates the `migrations` table the first time, then runs the pending migrations in name order. If a migration fails, `migrate` stops and prints the database's error with the SQL that caused it. The migrations before it stay applied, so once you fix the failing migration, run `migrate` again to run the rest. -->
`migrate` は初回に `migrations` テーブルを作成し、保留中のマイグレーションを名前順に実行します。失敗すると `migrate` は処理を停止し、原因となった SQL とデータベースのエラーを表示します。それ以前のマイグレーションは適用されたままなので、失敗したものを修正し、`migrate` を再実行して残りを実行します。

<a name="creating-a-missing-database"></a>
<!-- ### Creating a missing database -->
### Creating a missing database

<!-- On a new machine, your configuration may point to a database that doesn't exist yet. On PostgreSQL, MySQL, and MariaDB, `migrate` and `migrate:fresh` prompt to create it automatically, or pass `--force` to create it without prompting. The configured database user must have permission to create databases. -->
新しいマシンでは、まだ存在しないデータベースを設定で指定していることがあります。PostgreSQL、MySQL、MariaDB では、`migrate` と `migrate:fresh` がデータベースを自動作成するか確認します。`--force` を渡すと確認なしで作成します。設定されたユーザーにはデータベース作成権限が必要です。

<!-- SQLite creates the database file itself when the connection URL ends in `?mode=rwc`, as the [database guide](database.md#sqlite) shows. -->
SQLite は、[database guide](database.md#sqlite) に記載されているように、接続 URL の末尾が `?mode=rwc` の場合、データベースファイルを自動で作成します。

<a name="checking-which-migrations-have-run"></a>
<!-- ### Checking which migrations have run -->
### Checking which migrations have run

<!-- `migrate:status` lists every migration and whether it has run. Each time you run `migrate`, the migrations it runs share one batch number: -->
`migrate:status` はすべてのマイグレーションと実行状況を表示します。1回の `migrate` で実行したマイグレーションには同じバッチ番号が付きます。

```text
Migration                                  Batch  Status
2026_09_01_120000_create_audits_table      1      ran, not registered
2026_10_20_090000_create_teams_table       1      ran
2026_10_21_110000_add_team_to_users               pending, out of order
2026_10_27_143000_create_posts_table       2      ran
2026_10_28_101500_create_comments_table           pending
```

<!-- `pending, out of order` indicates a pending migration with an earlier timestamp than one that has already run (like a migration merged from another branch); `migrate` will still execute it. `ran, not registered` indicates a migration recorded in the database that is no longer present in your application, usually because its file was renamed or deleted. -->
`pending, out of order` は、実行済みのマイグレーションよりも古いタイムスタンプを持つ未実行のマイグレーション（別のブランチからマージされたマイグレーションなど）を示します。`migrate` はそれも実行します。`ran, not registered` は、データベースに記録されているものの、アプリケーションには存在しなくなったマイグレーションを示します。通常は、ファイルの名前が変更されたか、削除されたことが原因です。

<!-- After you [squash your migrations](#squashing-migrations), the migrations in the schema dump no longer have files. `migrate:status` leaves them out of the list and counts them on one line below it instead, like `42 migrations are squashed into the schema dump.` -->
[squash your migrations](#squashing-migrations)すると、スキーマダンプに含まれるマイグレーションのファイルはなくなります。`migrate:status` はそれらを一覧から除外し、代わりに一覧の下の1行に、`42 migrations are squashed into the schema dump.` のように件数を表示します。

<a name="rebuilding-the-database"></a>
<!-- ### Rebuilding the database -->
### Rebuilding the database

<!-- During local development, you may want to rebuild your database from scratch. The `migrate:fresh` command drops every table and view in the database and then runs all migrations from the beginning: -->
ローカル開発中にはデータベースを最初から作り直したい場合があります。`migrate:fresh` はデータベース内のすべてのテーブルとビューを削除し、すべてのマイグレーションを最初から実行します。

```shell
laravel migrate:fresh
```

<!-- `migrate:fresh` drops all tables in the database, including tables created outside Laravel migrations, so avoid running it against a database shared with another application. On PostgreSQL, it also drops materialized views, foreign tables, functions, procedures, aggregates, custom types (including enums), domains, and sequences in the schemas on your search path while leaving installed extensions (like `citext` or PostGIS) and their objects intact. -->
`migrate:fresh`は、Laravel のマイグレーション以外で作成されたテーブルを含め、データベース内のすべてのテーブルを削除するため、別のアプリケーションと共有しているデータベースに対して実行することは避けてください。PostgreSQL では、検索パス上のスキーマにあるマテリアライズドビュー、外部テーブル、関数、プロシージャ、集約、カスタム型（列挙型を含む）、ドメイン、シーケンスも削除しますが、インストール済みの拡張機能（`citext`や PostGIS など）とそのオブジェクトはそのまま残します。

<!-- To seed the database immediately after rebuilding it, pass `--seed` to run your [default seeder](seeding.md), or pass `--seeder=posts` to run a specific seeder: -->
データベースの再構築直後にシードするには、`--seed`を渡して[default seeder](seeding.md)を実行するか、`--seeder=posts`を渡して特定のシーダを実行します:

```shell
laravel migrate:fresh --seed
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Migrations run against your default connection unless you pass `--database` to `migrate`, `migrate:fresh`, or `migrate:status`. That connection also becomes the default while the command runs, so raw `db::query!` calls inside migrations automatically target it as well: -->
`migrate`、`migrate:fresh`、`migrate:status` に `--database` を渡さなければ、マイグレーションはデフォルト接続で実行されます。指定した接続はコマンド実行中のデフォルトにもなるため、マイグレーション内の生の `db::query!` 呼び出しも自動的にその接続を使います。

```shell
laravel migrate --database reporting
```

<a name="running-migrations-in-production"></a>
<!-- ### Running migrations in production -->
### Running migrations in production

<!-- Because migrations can alter or drop production data, `migrate` and `migrate:fresh` ask for confirmation whenever `APP_ENV` is `production` or unset. Pass `--force` to run without prompting, for example in a deployment script (on a server, invoke your compiled binary directly rather than `laravel`): -->
マイグレーションは本番環境のデータを変更または削除する可能性があるため、`migrate` と `migrate:fresh` は、`APP_ENV` が `production` または未設定の場合、必ず確認を求めます。デプロイスクリプトなどで確認なしに実行するには、`--force` を渡してください（サーバー上では、`laravel` ではなくコンパイル済みバイナリを直接呼び出してください）。

```shell
./app migrate --force
```

<!-- When deploying across multiple servers, run `migrate` from a single server or deployment step. Because `migrate` does not acquire a distributed lock, running it concurrently from multiple instances can cause two servers to execute the same migration at once. -->
複数サーバーへデプロイするときは、1台のサーバーまたは1つのデプロイステップから `migrate` を実行します。`migrate` は分散ロックを取得しないため、複数インスタンスで並行実行すると、2台のサーバーが同じマイグレーションを同時に実行する可能性があります。

<!--
> [!NOTE]
> When deploying on [Laravel Cloud](https://laravel.com/cloud), deployment commands automatically run once per deployment, so you do not need to coordinate this yourself.
-->
> [!NOTE]
> [Laravel Cloud](https://laravel.com/cloud) にデプロイする場合、デプロイコマンドはデプロイごとに自動的に一度だけ実行されるため、自分で調整する必要はありません。

<a name="registering-migrations"></a>
<!-- ## Registering migrations -->
## Registering migrations

<!-- New applications register their `database/migrations` directory in `src/app.rs`, so every migration you add there runs automatically: -->
新しいアプリケーションでは、`src/app.rs` に `database/migrations` ディレクトリが登録されているため、そこに追加したすべてのマイグレーションが自動的に実行されます。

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
`migrations!` マクロはコンパイル時にそのディレクトリを読み取り、直下にあるすべての `.rs` ファイルを埋め込み、それらを返す `migrations` 関数を定義します。サブディレクトリは走査されないため、すべてのマイグレーションファイルを `database/migrations` の直下に配置してください。

<a name="rebuilding-after-adding-a-migration"></a>
<!-- ### Rebuilding after adding a migration -->
### Rebuilding after adding a migration

<!-- Cargo recompiles automatically when you edit an existing migration, but it does not detect newly added or deleted files on its own. Your application's `build.rs` instructs Cargo to watch the migrations directory: -->
Cargo は既存のマイグレーションの編集時には自動で再コンパイルしますが、ファイルの追加や削除は単独では検出しません。アプリケーションの `build.rs` で、マイグレーションディレクトリを監視するよう Cargo に指示します。

```rust
// build.rs
fn main() {
    println!("cargo::rerun-if-changed=database/migrations");
}
```

<!-- If you move your migrations to a different directory, update the path in both `src/app.rs` and `build.rs`. -->
マイグレーションを別のディレクトリへ移動する場合は、`src/app.rs` と `build.rs` の両方のパスを更新します。

<a name="package-migrations"></a>
<!-- ### Package migrations -->
### Package migrations

<!-- Packages can ship their own migrations and register them in their [service provider's](packages.md#service-providers) `register` method. Laravel runs package migrations alongside your application's migrations in filename order: -->
パッケージは独自のマイグレーションを同梱し、[service provider's](packages.md#service-providers) の `register` メソッドで登録できます。Laravel は、パッケージのマイグレーションをアプリケーションのマイグレーションとともにファイル名順で実行します。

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
パスはパッケージの `Cargo.toml` からの相対パスです。また、[package development guide](packages.md#migrations) で説明されているように、パッケージには `database/migrations` を監視する `build.rs` が必要です。

<a name="squashing-migrations"></a>
<!-- ## Squashing migrations -->
## Squashing migrations

<!-- As you build your application, you may accumulate more and more migrations over time. This can lead to your `database/migrations` directory holding hundreds of migrations, which every new database (including your test databases) has to run. If you'd like, you may "squash" your migrations into a single SQL file. To get started, run the `schema:dump` command: -->
開発を続けるとマイグレーションが増え、`database/migrations` に数百件のファイルが蓄積することがあります。テスト用を含む新しいデータベースは、そのすべてを実行する必要があります。必要ならマイグレーションを単一の SQL ファイルに集約できます。まず `schema:dump` コマンドを実行します。

```shell
laravel schema:dump

# Dump the current database schema and prune all existing migrations...
laravel schema:dump --prune
```

<!-- When you run this command, Laravel writes a schema file to your application's `database/schema` directory named after the database connection, such as `database/schema/postgres-schema.sql`. The file contains your database's tables, indexes, and other objects, followed by the recorded rows from your `migrations` table. Pass `--path` to write the file to a different location, or `--without-migration-data` if you only want the schema without the `migrations` table rows. -->
このコマンドは `database/schema/postgres-schema.sql` のように、接続名に基づくスキーマファイルをアプリケーションの `database/schema` ディレクトリへ書き出します。ファイルにはテーブル、インデックスなどのオブジェクトと、その後に `migrations` テーブルの記録が含まれます。別の場所に保存するには `--path`、`migrations` テーブルの行を除いたスキーマだけを保存するには `--without-migration-data` を渡します。

<!-- Passing `--prune` deletes the `.rs` migration files in `database/migrations` while leaving package migrations untouched. -->
`--prune` を渡すと、パッケージのマイグレーションは維持したまま、`database/migrations` の `.rs` マイグレーションファイルを削除します。

<!-- When you migrate a database with no recorded migrations yet, Laravel first executes the SQL statements in your connection's schema file and then runs any remaining migrations added since the dump. `migrate:fresh` does the same after dropping your tables. You may pass `--schema-path` to load a different file, or `--schema-only` to load the schema without running pending migrations: -->
マイグレーションの記録がまだないデータベースでは、まず接続に対応するスキーマファイルの SQL を実行し、その後にダンプ以降の残りのマイグレーションを実行します。`migrate:fresh` もテーブル削除後に同じ処理を行います。`--schema-path` で別のファイルを読み込むか、`--schema-only` で保留中のマイグレーションを実行せずスキーマだけを読み込めます。

```shell
laravel migrate:fresh --schema-path=database/schema/archive-schema.sql
```

<!-- New applications embed `database/schema` into the compiled binary alongside your migrations so a server running only your binary can still build a new database after pruning. Both directories are registered in `src/app.rs` and watched in `build.rs`: -->
新しいアプリケーションでは、マイグレーションとともに `database/schema` がコンパイル済みバイナリに埋め込まれるため、バイナリのみを実行するサーバーでも、プルーニング後に新しいデータベースを構築できます。両方のディレクトリは `src/app.rs` に登録され、`build.rs` で監視されます。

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
接続に対応する埋め込みスキーマファイルが存在しない場合、Laravel は代わりにディスクから `database/schema/<connection>-schema.sql` を読み取ります。

<!-- If your application's tests use a different database connection than local development, dump a schema file for that connection too so your tests can build their database from it: -->
テストでローカル開発とは異なる接続を使う場合は、その接続用のスキーマもダンプし、テストのデータベース構築に使えるようにします。

```shell
laravel schema:dump
laravel schema:dump --database=testing --prune
```

<!-- You should commit your schema files to source control so other developers on your team can quickly create your application's initial database structure. -->
チームのほかの開発者が初期データベース構造を素早く作成できるよう、スキーマファイルをソース管理にコミットしてください。

<!--
> [!WARNING]
> Migration squashing supports PostgreSQL, MySQL, MariaDB, and SQLite, and uses the database's command-line client (`pg_dump` and `psql`, `mysqldump` and `mysql`, or `sqlite3`). Install the client on any machine that dumps or loads a schema, including CI and production servers. In-memory SQLite test databases load the schema file directly without the client.
-->
> [!WARNING]
> マイグレーションのスカッシュは PostgreSQL、MySQL、MariaDB、SQLite をサポートしており、データベースのコマンドラインクライアント（`pg_dump` と `psql`、`mysqldump` と `mysql`、または `sqlite3`）を使用します。CI サーバーや本番サーバーを含め、スキーマをダンプまたは読み込むすべてのマシンにクライアントをインストールしてください。インメモリの SQLite テストデータベースは、クライアントを使用せずにスキーマファイルを直接読み込みます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To run your migrations automatically before each test, call [`refresh_database`](testing.md#refreshing-the-database) when building your test application. Laravel caches the migrated schema and re-runs migrations whenever a migration file changes. If you've [squashed your migrations](#squashing-migrations), Laravel loads the schema file first, then runs the migrations that came after it. -->
各テストの前に自動でマイグレーションを実行するには、テストアプリケーションの構築時に [`refresh_database`](testing.md#refreshing-the-database) を呼び出します。Laravel は構築済みのスキーマをキャッシュし、ファイルが変更されるとマイグレーションを再実行します。[squashed your migrations](#squashing-migrations) を行っている場合は、スキーマファイルを先に読み込み、その後のマイグレーションを実行します。
