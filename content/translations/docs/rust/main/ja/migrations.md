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
マイグレーションは、データベースのバージョン管理のようなものです。チームでスキーマをコードとして定義し、共有できます。変更をプルしたチームメンバーに、ローカルのデータベースにカラムを追加するよう伝えたことがあるなら、それこそがマイグレーションで解決できる問題です。

<!-- Each migration is a Rust file in `database/migrations` that changes your schema with the [schema builder](schema.md) or with SQL. Laravel records each migration it runs in a `migrations` table, so the `migrate` command runs only the ones that a database hasn't seen. Migrations compile into your application's binary, so a deployed server runs them without your source files. -->
各マイグレーションは、[schema builder](schema.md)またはSQLでスキーマを変更する、`database/migrations`内のRustファイルです。Laravelは実行した各マイグレーションを`migrations`テーブルに記録するため、`migrate`コマンドはそのデータベースでまだ実行されていないものだけを実行します。マイグレーションはアプリケーションのバイナリにコンパイルされるため、デプロイ先のサーバーではソースファイルなしで実行できます。

<a name="generating-migrations"></a>
<!-- ## Generating migrations -->
## Generating migrations

<!-- You may use the `make:migration` command to generate a migration. It writes a file in `database/migrations` whose name starts with the current UTC time, so your migrations run in the order you create them: -->
`make:migration`コマンドを使用してマイグレーションを生成できます。このコマンドは、現在のUTC時刻で始まる名前のファイルを`database/migrations`に書き込むため、マイグレーションは作成した順に実行されます。

```shell
cargo run -- make:migration create_posts_table
```

<!-- `make:migration` uses the migration's name to guess the table and whether the migration creates it. A name such as `create_posts_table` or `create_posts` starts the migration with a new `posts` table that has an `id` and timestamps, ready for your columns. A name such as `add_slug_to_posts_table` starts it with an empty `alter("posts", ..)` for you to fill in, because Laravel takes the table from after the last `_to_`, `_from_`, or `_in_` in the name. -->
`make:migration`はマイグレーションの名前から、対象のテーブルと、そのテーブルを作成するかどうかを推測します。`create_posts_table`や`create_posts`のような名前の場合、`id`とタイムスタンプを持つ新しい`posts`テーブルがマイグレーションに用意され、カラムを追加できる状態になります。`add_slug_to_posts_table`のような名前の場合、内容を記述できる空の`alter("posts", ..)`が用意されます。これは、Laravelが名前に含まれる最後の`_to_`、`_from_`、または`_in_`より後の部分をテーブル名として取得するためです。

<!-- When the name doesn't say which table, the migration starts empty. You may also name the table yourself, with `--create=posts` for a new table or `--table=posts` for an existing one. -->
名前から対象のテーブルを判断できない場合、マイグレーションは空の状態で作成されます。新しいテーブルには`--create=posts`、既存のテーブルには`--table=posts`を使用して、テーブル名を自分で指定することもできます。

<a name="migration-structure"></a>
<!-- ## Migration structure -->
## Migration structure

<!-- A migration has one public `migrate` function, which Laravel calls once on each database. Here's the `create_posts_table` migration from above, after you add a post's columns. The [schema builder](schema.md) writes the SQL for your connection's database, so the same migration runs on PostgreSQL, MySQL, MariaDB, and SQLite: -->
マイグレーションには公開の`migrate`関数が1つあり、Laravelは各データベースでこの関数を1回呼び出します。以下は、投稿のカラムを追加した後の、先ほどの`create_posts_table`マイグレーションです。[schema builder](schema.md)は接続先のデータベースに合わせてSQLを生成するため、同じマイグレーションをPostgreSQL、MySQL、MariaDB、SQLiteで実行できます。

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
スキーマビルダーのガイドでは、追加できるすべてのカラム型、インデックス、制約を説明しています。マイグレーションでは、アプリケーションの他の部分と同じ[query API](database.md#raw-queries)を使ってSQLを実行することもできます。たとえば、`db::query!`を使って既存の行の新しいカラムに値を設定できます。`migrate`はアプリケーション内で実行されるため、そこでも`config()`とコンテナが機能します。

<!-- A migration that takes `&mut AnyTransaction<'_>`, as this one does, runs in a transaction, and Laravel records the migration in that same transaction. On PostgreSQL and SQLite, a failed migration leaves neither its changes nor its record behind, so you can fix the migration and run it again. Every query on the migration's connection joins the transaction, as in any [transaction](database.md#transactions). -->
このマイグレーションのように `&mut AnyTransaction<'_>` を受け取るマイグレーションは、トランザクション内で実行され、Laravel は同じトランザクション内でそのマイグレーションを記録します。PostgreSQL と SQLite では、マイグレーションが失敗しても変更も記録も残らないため、マイグレーションを修正して再実行できます。通常の [transaction](database.md#transactions) と同様に、マイグレーションの接続上のすべてのクエリがそのトランザクションに参加します。

<!-- MySQL and MariaDB commit the transaction when they run a statement that changes a table, such as `CREATE TABLE`, and each statement after it commits as it runs. On those databases, a failed migration can leave its earlier changes behind for you to undo by hand, so give each table change its own migration. -->
MySQL と MariaDB は、`CREATE TABLE` などのテーブルを変更する文を実行するとトランザクションをコミットし、それ以降の各文も実行時にコミットされます。これらのデータベースでは、マイグレーションが失敗すると、それまでの変更が残り、手動で元に戻す必要が生じることがあるため、テーブルの変更ごとに個別のマイグレーションを作成してください。

<a name="changing-a-migration-that-has-run"></a>
<!-- ### Changing a migration that has run -->
### Changing a migration that has run

<!-- Migrations only run forward. There's no `down` function and no command that rolls a migration back. To change or undo what a migration did, add a new migration, such as one that drops a column an earlier migration added: -->
マイグレーションは前方向にのみ実行されます。`down` 関数も、マイグレーションをロールバックするコマンドもありません。マイグレーションによる変更を修正したり元に戻したりするには、以前のマイグレーションで追加したカラムを削除するものなど、新しいマイグレーションを追加してください。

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
Laravel は、`.rs` を除いたファイル名で各マイグレーションを記録します。本番環境などの別のデータベースでマイグレーションが実行されたら、そのマイグレーションを編集したり名前を変更したりしないでください。そのデータベースでは、編集されたマイグレーションは再実行されず、名前を変更したマイグレーションはもう一度実行されます。開発用データベースでのみ実行済みの場合は、マイグレーションを編集してから、[`migrate:fresh`](#dropping-all-tables) でデータベースを再構築できます。

<a name="running-a-migration-without-a-transaction"></a>
<!-- ### Running a migration without a transaction -->
### Running a migration without a transaction

<!-- Some statements can't run in a transaction, such as an [`online`](schema.md#changing-large-tables) index build on PostgreSQL. A large backfill may also need to commit in chunks rather than hold one long transaction open. To run a migration without a transaction, take `&AnyConnection` instead: -->
PostgreSQL での [`online`](schema.md#changing-large-tables) インデックスの構築など、トランザクション内では実行できない文もあります。また、大量の既存データを補完する場合は、1 つの長いトランザクションを開いたままにするのではなく、分割してコミットする必要がある場合もあります。トランザクションなしでマイグレーションを実行するには、代わりに `&AnyConnection` を受け取るようにします。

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
各文は個別にコミットされ、`migrate` が `Ok` を返すと、Laravel がマイグレーションを記録します。マイグレーションが途中で失敗した場合、すでに実行された文の結果は残り、次の `migrate` でマイグレーション全体が再実行されます。上記の `IF EXISTS` のように、これらのマイグレーションは 2 回実行しても安全なように記述してください。

<a name="supporting-several-databases"></a>
<!-- ### Supporting several databases -->
### Supporting several databases

<!-- Most applications run on one database and can skip this section. A package's migrations, though, run on whichever database each application uses. The schema builder writes each database's SQL for you, but Laravel doesn't translate raw SQL. When a migration needs SQL that the schema builder doesn't write, match on the connection's driver: -->
ほとんどのアプリケーションは 1 つのデータベースで動作するため、このセクションは読み飛ばしてかまいません。ただし、パッケージのマイグレーションは、各アプリケーションが使用するデータベースで実行されます。スキーマビルダーは各データベース用の SQL を生成しますが、Laravel は生の SQL を変換しません。マイグレーションでスキーマビルダーが生成しない SQL が必要な場合は、接続のドライバーに対して match で分岐します。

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
まだ実行されていないすべてのマイグレーションを実行するには、`migrate` コマンドを使用します。

```shell
cargo run -- migrate
```

<!-- `migrate` creates the `migrations` table the first time, then runs the pending migrations in name order. If a migration fails, `migrate` stops and prints the database's error with the SQL that caused it. The migrations before it stay applied, so once you fix the failing migration, run `migrate` again to run the rest. -->
`migrate` は初回に `migrations` テーブルを作成し、その後、未実行のマイグレーションを名前順に実行します。マイグレーションが失敗すると、`migrate` は停止し、データベースのエラーとその原因となった SQL を表示します。それより前のマイグレーションは適用されたままなので、失敗したマイグレーションを修正したら、`migrate` を再度実行して残りを実行してください。

<a name="creating-a-missing-database"></a>
<!-- ### Creating a missing database -->
### Creating a missing database

<!-- On a new machine, your connection may name a database that doesn't exist yet. On PostgreSQL, MySQL, and MariaDB, `migrate` and `migrate:fresh` offer to create it, and `--force` creates it without asking. Laravel creates the database with the connection's credentials, so the connection's user needs permission to create databases. -->
新しいマシンでは、接続で指定したデータベースがまだ存在しない場合があります。PostgreSQL、MySQL、MariaDB では、`migrate` と `migrate:fresh` がデータベースの作成を提案し、`--force` は確認せずに作成します。Laravel は接続の認証情報を使ってデータベースを作成するため、接続ユーザーにはデータベースを作成する権限が必要です。

<!-- SQLite creates the database file itself when the connection URL ends in `?mode=rwc`, as the [database guide](database.md#sqlite) shows. -->
[database guide](database.md#sqlite) に示されているように、接続 URL が `?mode=rwc` で終わる場合、SQLite はデータベースファイルを自動的に作成します。

<a name="checking-which-migrations-have-run"></a>
<!-- ### Checking which migrations have run -->
### Checking which migrations have run

<!-- `migrate:status` lists every migration and whether it has run. Each time you run `migrate`, the migrations it runs share one batch number: -->
`migrate:status` はすべてのマイグレーションと、それぞれが実行済みかどうかを一覧表示します。`migrate` を実行するたびに、そのとき実行されるマイグレーションには同じバッチ番号が割り当てられます。

```text
Migration                                  Batch  Status
2026_09_01_120000_create_audits_table      1      Ran, not registered
2026_10_20_090000_create_teams_table       1      Ran
2026_10_21_110000_add_team_to_users               Pending, out of order
2026_10_27_143000_create_posts_table       2      Ran
2026_10_28_101500_create_comments_table           Pending
```

<!-- `Pending, out of order` marks a pending migration that's older than one that has already run, such as one merged from another branch. `migrate` still runs it. `Ran, not registered` marks a migration that the database has run but your application no longer includes, such as one whose file you deleted or renamed. -->
`Pending, out of order` は、別のブランチからマージされたものなど、実行済みのマイグレーションより古い未実行のマイグレーションを示します。`migrate` はそれも実行します。`Ran, not registered` は、ファイルを削除したり名前を変更したりしたものなど、データベースでは実行済みでも、アプリケーションには含まれなくなったマイグレーションを示します。

<a name="dropping-all-tables"></a>
<!-- ### Dropping all tables -->
### Dropping all tables

<!-- While you develop, you'll sometimes want to start over from an empty database. `migrate:fresh` drops every table and view in the database, then runs every migration: -->
開発中には、空のデータベースからやり直したくなることがあります。`migrate:fresh` はデータベース内のすべてのテーブルとビューを削除し、その後、すべてのマイグレーションを実行します。

```shell
cargo run -- migrate:fresh
```

<!-- `migrate:fresh` drops tables that no migration created too, and deletes all of their data, so don't run it against a database that another application shares. -->
`migrate:fresh` は、どのマイグレーションでも作成されていないテーブルも削除し、それらのデータをすべて削除するため、別のアプリケーションと共有しているデータベースに対しては実行しないでください。

<!-- To fill the rebuilt database, pass `--seed`, which runs your [default seeder](seeding.md) after the migrations. `--seeder=posts` runs another seeder instead: -->
再構築したデータベースにデータを投入するには、`--seed` を指定します。これにより、マイグレーションの後に [default seeder](seeding.md) が実行されます。`--seeder=posts` を指定すると、代わりに別のシーダーが実行されます。

```shell
cargo run -- migrate:fresh --seed
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Migrations run on the default connection. To run them on another, pass `--database` to `migrate`, `migrate:fresh`, or `migrate:status`. While the command runs, that connection is also the default, so a `db::query!` in a migration that names no connection uses it too: -->
マイグレーションはデフォルトの接続で実行されます。別の接続で実行するには、`migrate`、`migrate:fresh`、または`migrate:status`に`--database`を渡します。コマンドの実行中は、その接続がデフォルトにもなるため、マイグレーション内で接続を指定していない`db::query!`もその接続を使用します:

```shell
cargo run -- migrate --database reporting
```

<a name="running-migrations-in-production"></a>
<!-- ### Running migrations in production -->
### Running migrations in production

<!-- Some migrations destroy data, such as one that drops a column. To protect your production database, `migrate` and `migrate:fresh` ask for confirmation when `APP_ENV` is `production` or isn't set. To run without the prompt, such as in a deploy script, pass `--force`. On a server, you run your compiled binary instead of `cargo run`: -->
カラムを削除するものなど、一部のマイグレーションはデータを破壊します。本番環境のデータベースを保護するため、`migrate`と`migrate:fresh`は、`APP_ENV`が`production`であるか、設定されていない場合に確認を求めます。デプロイスクリプト内などで確認なしに実行するには、`--force`を渡します。サーバーでは、`cargo run`の代わりにコンパイル済みのバイナリを実行します:

```shell
./app migrate --force
```

<!-- If you deploy to several servers, run `migrate` from only one of them. `migrate` doesn't lock the database, so two servers that run it at the same time can both run the same migration. -->
複数のサーバーにデプロイする場合は、そのうち1台だけで`migrate`を実行してください。`migrate`はデータベースをロックしないため、2台のサーバーで同時に実行すると、両方で同じマイグレーションが実行される可能性があります。

<a name="registering-migrations"></a>
<!-- ## Registering migrations -->
## Registering migrations

<!-- The skeleton registers its `database/migrations` directory in `src/app.rs`, so every migration you add there runs without more setup: -->
スケルトンは`src/app.rs`で`database/migrations`ディレクトリを登録しているため、そこに追加したすべてのマイグレーションは追加の設定なしで実行されます:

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
`migrations!`はアプリケーションのコンパイル時にディレクトリを読み取り、その中の各`.rs`ファイルを取り込みます。サブディレクトリは読み取らないため、各マイグレーションはディレクトリの直下に配置してください。

<a name="rebuilding-after-adding-a-migration"></a>
<!-- ### Rebuilding after adding a migration -->
### Rebuilding after adding a migration

<!-- Cargo rebuilds your application when you edit a migration, but it doesn't notice an added or deleted one on its own. The skeleton's `build.rs` tells Cargo to watch the migrations directory: -->
Cargoはマイグレーションを編集するとアプリケーションを再ビルドしますが、マイグレーションの追加や削除はそれだけでは検知しません。スケルトンの`build.rs`は、マイグレーションのディレクトリを監視するようCargoに指示します:

```rust
// build.rs
fn main() {
    println!("cargo::rerun-if-changed=database/migrations");
}
```

<!-- If you move your migrations, change the path in both places. -->
マイグレーションを移動する場合は、両方の場所でパスを変更してください。

<a name="package-migrations"></a>
<!-- ### Package migrations -->
### Package migrations

<!-- A package that needs tables of its own may ship migrations with it. It registers them in its [service provider's](providers.md) `register` method, and applications run them along with their own, in name order: -->
独自のテーブルを必要とするパッケージは、マイグレーションを同梱できます。パッケージは自身の[service provider's](providers.md)の`register`メソッドでそれらを登録し、アプリケーションは自身のマイグレーションとともに名前順で実行します:

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.migrations().add(laravel::db::migrations!("database/migrations"));
}
```

<!-- The path is relative to the package's `Cargo.toml`, and the package needs the same `build.rs` as the skeleton, as [Packages](packages.md#migrations) shows. -->
パスはパッケージの `Cargo.toml` からの相対パスです。また、[Packages](packages.md#migrations) が示すように、パッケージにはスケルトンと同じ `build.rs` が必要です。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that call [`refresh_database`](testing.md#refreshing-the-database), as the skeleton's do, build their database from your migrations. They run the migrations again whenever one changes, so you don't need to rebuild the test database after you edit or add a migration. -->
スケルトンのテストと同様に [`refresh_database`](testing.md#refreshing-the-database) を呼び出すテストは、マイグレーションからデータベースを構築します。いずれかのマイグレーションが変更されるたびにマイグレーションを再実行するため、マイグレーションを編集または追加した後にテスト用データベースを再構築する必要はありません。
