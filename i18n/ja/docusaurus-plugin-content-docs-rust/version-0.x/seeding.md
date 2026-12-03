<!-- # Database: Seeding -->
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
<!-- ## Introduction -->
## Introduction

<!-- Laravel includes the ability to seed your database with test data using seeder functions, giving you a test account, sample records, and baseline reference data right after running migrations. -->
Laravel はシーダー関数を使ってデータベースにテストデータを投入する機能を備えています。マイグレーションの実行直後に、テストアカウント、サンプルレコード、基本的な参照データを用意できます。

<!-- A seeder is an async function annotated with `#[seeder]`. New applications place seeders in `database/seeders`, and `db:seed` runs the default `database` seeder unless you specify another: -->
シーダーは `#[seeder]` が付いた非同期関数です。新しいアプリケーションでは `database/seeders` にシーダーを配置し、別のシーダーを指定しない限り `db:seed` はデフォルトの `database` シーダーを実行します。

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

<!-- To populate your database using your default seeder, execute the `db:seed` command: -->
デフォルトのシーダーでデータベースにデータを投入するには、`db:seed` コマンドを実行します。

```shell
laravel db:seed
```

<a name="writing-seeders"></a>
<!-- ## Writing seeders -->
## Writing seeders

<!-- A seeder takes no parameters and returns `laravel::Result<()>`. Inside a seeder, you may insert records using [`create!`](models.md#creating-models), the [query builder](queries.md), raw SQL, or [model factories](factories.md). The function's name serves as the seeder's CLI name. For example, this seeder creates your application's default roles: -->
シーダーは引数を受け取らず、`laravel::Result<()>` を返します。シーダー内では [`create!`](models.md#creating-models)、[query builder](queries.md)、生の SQL、[model factories](factories.md) を使ってレコードを挿入できます。関数名がシーダーの CLI 名になります。たとえば、次のシーダーはアプリケーションのデフォルトのロールを作成します。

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

<!-- Because `upsert` matches roles by `name` (assuming a unique index on `name`), re-running this seeder will not insert duplicate rows. -->
`upsert` は `name` でロールを照合するため（`name` に一意インデックスがあることが前提）、このシーダーを再実行しても重複する行は挿入されません。

<!-- Seeders run inside your application context like [console commands](console.md), so `config()`, `laravel::resolve`, and your models are all available: -->
シーダーは [console commands](console.md) と同様にアプリケーションのコンテキスト内で実行されるため、`config()`、`laravel::resolve`、モデルをすべて利用できます。

```rust
let importer = laravel::resolve::<CatalogImporter>().await?;
```

<a name="where-seeders-live"></a>
<!-- ### Where seeders live -->
### Where seeders live

<!-- New applications mount `database/seeders` as the `seeders` module in `src/lib.rs`: -->
新しいアプリケーションでは、`src/lib.rs` で `database/seeders` を `seeders` モジュールとして読み込みます。

```rust
// src/lib.rs
#[path = "../database/seeders/mod.rs"]
pub mod seeders;
```

<!-- Laravel discovers every `#[seeder]` function compiled into your crate automatically, so adding a new seeder only requires declaring its module in `database/seeders/mod.rs`. Re-export the seeder function as well so other seeders and tests can invoke it: -->
Laravel はクレートにコンパイルされたすべての `#[seeder]` 関数を自動検出するため、新しいシーダーを追加するときは `database/seeders/mod.rs` にモジュールを宣言するだけです。ほかのシーダーやテストから呼び出せるように、シーダー関数も再エクスポートしてください。

```rust
// database/seeders/mod.rs
mod posts;
mod roles;

pub use posts::posts;
pub use roles::roles;
```

<a name="using-model-factories"></a>
<!-- ### Using model factories -->
### Using model factories

<!-- Writing out columns for dozens of records by hand quickly becomes tedious. You may use [model factories](factories.md) inside seeders to generate realistic test data. For example, this seeder creates ten users with five published posts each: -->
何十件ものレコードのカラムを手作業で記述するのは手間がかかります。シーダー内で [model factories](factories.md) を使うと、現実的なテストデータを生成できます。たとえば、次のシーダーは公開済みの投稿をそれぞれ五件持つユーザーを十人作成します。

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

<!-- When seeding thousands of rows that you do not need returned as model instances, call [`insert`](factories.md#inserting-many-rows) on the factory instead of `create` to write rows in bulk statements rather than one insert per record. -->
モデルインスタンスとして返す必要のない数千行をシーディングする場合は、ファクトリーの `create` の代わりに [`insert`](factories.md#inserting-many-rows) を呼び出します。レコードごとに挿入する代わりに、一括の SQL 文で行を書き込みます。

<a name="calling-additional-seeders"></a>
<!-- ### Calling additional seeders -->
### Calling additional seeders

<!-- As your seed data grows, split it into focused seeder functions and invoke them in order from your default `database` seeder: -->
シードデータが増えたら、目的ごとにシーダー関数を分け、デフォルトの `database` シーダーから順に呼び出します。

```rust
#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    roles().await?;
    posts().await?;
    comments().await?;

    Ok(())
}
```

<!-- Each seeder executes at most once per `db:seed` run, even when multiple seeders call it. That means a seeder can safely call the seeders it depends on without creating duplicate records. For example, `comments` calls `super::posts()` so running `db:seed comments` on its own still has posts to comment on: -->
複数のシーダーから呼び出されても、各シーダーは一回の `db:seed` 実行につき最大一回だけ実行されます。そのため、重複レコードを作ることなく、依存するシーダーを安全に呼び出せます。たとえば `comments` が `super::posts()` を呼び出すと、`db:seed comments` だけを実行してもコメント対象の投稿が用意されます。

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

<!-- If you need a reusable helper that runs multiple times with different arguments, such as creating two teams of different sizes, write a regular `async fn` instead of a `#[seeder]` and call it from your seeders. -->
人数の異なる二つのチームを作る場合など、異なる引数で何度も実行できるヘルパーが必要なら、`#[seeder]` ではなく通常の `async fn` を作成し、シーダーから呼び出します。

<a name="muting-model-events"></a>
<!-- ### Muting model events -->
### Muting model events

<!-- When seeding development data, you typically do not want model events firing side effects such as welcome emails. Adding `without_events` to `#[seeder(without_events)]` mutes [model events](models.md#muting-events) for that seeder and every seeder it calls, so listeners like `Created<User>` will not run: -->
開発用データのシーディングでは、通常、ウェルカムメールなどの副作用をモデルイベントに起こさせたくありません。`#[seeder(without_events)]` のように `without_events` を追加すると、そのシーダーと呼び出し先の全シーダーで [model events](models.md#muting-events) が抑制され、`Created<User>` などのリスナーが実行されなくなります。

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

<!-- Model hooks still execute, so fields populated in a `creating` hook (such as slugs) are still set. The default `database` seeder enables `without_events` out of the box. -->
モデルフックは引き続き実行されるため、`creating` フックで設定するフィールド（スラッグなど）には値が入ります。デフォルトの `database` シーダーでは、最初から `without_events` が有効になっています。

<a name="seeders-you-can-run-again"></a>
<!-- ### Seeders you can run again -->
### Seeders you can run again

<!-- Running the default seeder twice fails on the `email` column's unique index because the test user already exists. During local development, `migrate:fresh --seed` avoids this by starting from an empty database. For a seeder you intend to run in production, such as one that adds default roles, make it idempotent using [`first_or_create`](models.md#finding-or-creating-models), `update_or_create`, or `upsert` (as in the `roles` seeder above). -->
デフォルトのシーダーを二回実行すると、テストユーザーがすでに存在するため、`email` カラムの一意インデックスで失敗します。ローカル開発では `migrate:fresh --seed` で空のデータベースから始めることで回避できます。デフォルトのロールを追加するなど、本番で実行するシーダーには [`first_or_create`](models.md#finding-or-creating-models)、`update_or_create`、または上記の `roles` シーダーのような `upsert` を使い、冪等性を持たせてください。

<!-- When passing a factory to `first_or_create`, include the lookup columns in the factory attributes as well: -->
`first_or_create` にファクトリーを渡すときは、検索に使うカラムをファクトリーの属性にも含めます。

```rust
User::first_or_create(
    User::email.eq("test@example.com"),
    create!(User::factory() { name: "Test User", email: "test@example.com" }),
)
.await?;
```

<!-- Without overriding `email` in the factory, each run would generate a random email address and insert a duplicate user. -->
ファクトリーで `email` を上書きしないと、実行するたびにランダムなメールアドレスが生成され、重複するユーザーが挿入されます。

<!-- Required reference data that your application depends on before handling requests belongs in a [migration](migrations.md), so it runs once per database during every deployment. -->
リクエスト処理の前提となる必須の参照データは [migration](migrations.md) に配置し、各デプロイでデータベースにつき一回実行されるようにします。

<a name="running-seeders"></a>
<!-- ## Running seeders -->
## Running seeders

<!-- Run `db:seed` to execute your default seeder, or pass a seeder's name to run only that seeder: -->
`db:seed` でデフォルトのシーダーを実行するか、シーダー名を渡してそのシーダーだけを実行します。

```shell
laravel db:seed
laravel db:seed posts
```

<!-- `db:seed` prints each completed seeder alongside its execution time: -->
`db:seed` は完了した各シーダーと実行時間を表示します。

```text
◆ roles  2.1ms
◆ posts  118.0ms
◆ comments  41.6ms
◆ database  163.2ms
◆ Database seeded.
```

<!-- Laravel wraps each `db:seed` invocation in a single transaction, so if any seeder fails, all changes are rolled back cleanly. On MySQL and MariaDB, statements like `TRUNCATE` or `CREATE TABLE` trigger an implicit commit, so rows inserted before them are kept. -->
Laravel は `db:seed` の各呼び出しを一つのトランザクションで囲むため、一つでもシーダーが失敗すると、すべての変更が完全にロールバックされます。MySQL と MariaDB では `TRUNCATE` や `CREATE TABLE` などの文が暗黙的なコミットを引き起こすため、その前に挿入した行は残ります。

<!-- If foreign key constraints make insertion order difficult, wrap the operation in [`without_foreign_key_constraints`](schema.md#turning-foreign-key-checks-off) (on PostgreSQL, this applies only to foreign keys defined with `.deferrable()`). -->
外部キー制約により挿入順序の調整が難しい場合は、処理を [`without_foreign_key_constraints`](schema.md#turning-foreign-key-checks-off) で囲みます（PostgreSQL では `.deferrable()` で定義された外部キーにのみ適用されます）。

<a name="seeding-after-migrating"></a>
<!-- ### Seeding after migrating -->
### Seeding after migrating

<!-- To rebuild and seed your development database in one command, pass `--seed` to `migrate:fresh` (or `--seeder=posts` to run a specific seeder). The `migrate` command accepts the same options: -->
開発用データベースの再作成とシーディングを一つのコマンドで行うには、`migrate:fresh` に `--seed` を渡します（特定のシーダーを実行する場合は `--seeder=posts`）。`migrate` コマンドでも同じオプションを使えます。

```shell
laravel migrate:fresh --seed
laravel migrate:fresh --seeder=posts
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Seeders run against your default connection unless you specify another with `--database`. While the command runs, that connection becomes the default so your models and queries target it automatically: -->
`--database` で別の接続を指定しない限り、シーダーはデフォルトの接続に対して実行されます。コマンドの実行中は指定した接続がデフォルトになるため、モデルとクエリも自動的にその接続を使用します。

```shell
laravel db:seed --database=reporting
```

<a name="forcing-seeding-production"></a>
<!-- ### Forcing seeders to run in production -->
### Forcing seeders to run in production

<!-- Because seeding can modify or overwrite data, `db:seed` prompts for confirmation in production. Pass `--force` to run without prompting, such as in a deployment script: -->
シーディングではデータを変更または上書きできるため、本番環境の `db:seed` は確認を求めます。デプロイスクリプトなどで確認なしに実行するには、`--force` を渡します。

```shell
./app db:seed roles --force
```

<a name="seeding-in-tests"></a>
<!-- ## Seeding in tests -->
## Seeding in tests

<!-- To run seeders inside your test suite (for a single test, before every test, or once per test database), check out the [testing guide's section on seeding the database](testing.md#seeding-the-database). -->
テストスイート内でシーダーを実行する方法（単一のテスト、各テストの前、テストデータベースごとに一回）については、[testing guide's section on seeding the database](testing.md#seeding-the-database) を参照してください。
