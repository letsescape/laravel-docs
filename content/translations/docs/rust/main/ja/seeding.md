<!-- # Database: Seeding -->
# Database: Seeding

<!--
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
-->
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

<!-- A fresh database is empty, so a new teammate who clones your application has nothing to log in with, and every page that lists posts shows an empty state. A seeder fills the database with the rows you need to work: a user to log in as, a few dozen posts, the roles your application expects. -->
新しいデータベースは空なので、アプリケーションをクローンした新しいチームメンバーにはログインに使うアカウントがなく、投稿を一覧表示するどのページにも空の状態が表示されます。シーダーは、作業に必要な行をデータベースに追加します。ログイン用のユーザー、数十件の投稿、アプリケーションが想定するロールなどです。

<!-- A seeder is an async function marked `#[seeder]`. The skeleton's seeders live in `database/seeders`, and its `database` seeder runs when you seed without naming one: -->
シーダーは、`#[seeder]`が付けられた非同期関数です。スケルトンのシーダーは`database/seeders`にあり、名前を指定せずにシーディングを実行すると、`database`シーダーが実行されます。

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

<!-- Run it with the `db:seed` command: -->
`db:seed`コマンドで実行します。

```shell
cargo run -- db:seed
```

<a name="writing-seeders"></a>
<!-- ## Writing seeders -->
## Writing seeders

<!-- A seeder takes no parameters and returns `laravel::Result<()>`. Inside it, write rows however you like: with [`create!`](models.md#creating-models), the [query builder](queries.md), raw SQL, or [model factories](factories.md). The function's name is the seeder's name. This seeder creates the roles an application expects: -->
シーダーはパラメーターを受け取らず、`laravel::Result<()>`を返します。その中では、[`create!`](models.md#creating-models)、[query builder](queries.md)、生のSQL、[model factories](factories.md)など、好きな方法で行を書き込めます。関数名がシーダーの名前になります。このシーダーは、アプリケーションが想定するロールを作成します。

```rust
// database/seeders/roles.rs
use laravel::db::seeder;
use laravel::model::row;

use crate::models::Role;

/// The roles every user is given one of.
#[seeder]
pub async fn roles() -> laravel::Result<()> {
    let roles = ["admin", "editor", "viewer"].map(|name| row!(Role { name }));
    Role::upsert(roles, [Role::name], [Role::name]).await?;

    Ok(())
}
```

<!-- `upsert` matches roles by `name`, which needs a unique index, so running the seeder again adds no duplicates. -->
`upsert`は`name`でロールを照合します。これには一意インデックスが必要なため、シーダーを再実行しても重複は追加されません。

<!-- A seeder runs inside your application, like a [console command](console.md), so `config()`, `laravel::resolve`, and your models all work. To use a service, resolve it in the body: -->
シーダーは[console command](console.md)と同様にアプリケーション内で実行されるため、`config()`、`laravel::resolve`、モデルはすべて動作します。サービスを使用するには、関数本体で解決します。

```rust
let importer = laravel::resolve::<CatalogImporter>().await?;
```

<a name="where-seeders-live"></a>
<!-- ### Where seeders live -->
### Where seeders live

<!-- The skeleton mounts `database/seeders` as the `seeders` module in `src/lib.rs`: -->
スケルトンは、`src/lib.rs`内で`database/seeders`を`seeders`モジュールとしてマウントします。

```rust
// src/lib.rs
#[path = "../database/seeders/mod.rs"]
pub mod seeders;
```

<!-- Your application finds every `#[seeder]` function in its crate on its own, so a new seeder needs only a file and a `mod` line. Declare each file in `database/seeders/mod.rs`, and export the seeder so other seeders and your tests can call it: -->
アプリケーションは、クレート内のすべての `#[seeder]` 関数を自動的に検出するため、新しいシーダーに必要なのはファイルと `mod` の行だけです。各ファイルを `database/seeders/mod.rs` で宣言し、他のシーダーやテストから呼び出せるようにシーダーをエクスポートします。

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

<!-- Writing out every column of fifty users is tedious. [Model factories](factories.md) make the rows for you, with fake data that's different on every run. This seeder creates ten users, each with five published posts: -->
50 人のユーザーのすべてのカラムを記述するのは面倒です。[Model factories](factories.md) を使うと、実行するたびに異なるダミーデータで行を作成できます。このシーダーは、それぞれが 5 件の公開済み投稿を持つユーザーを 10 人作成します。

```rust
// database/seeders/posts.rs
use laravel::db::seeder;

use crate::models::{Post, User};

/// Ten users, each with five published posts.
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

<!-- When you seed thousands of rows and don't need them back as models, use the factory's [`insert`](factories.md#inserting-many-rows) instead of `create`. It writes the rows in a few statements instead of one per row. -->
数千行のデータを投入し、それらをモデルとして取得する必要がない場合は、ファクトリの `create` の代わりに [`insert`](factories.md#inserting-many-rows) を使います。行ごとに 1 つのステートメントを実行する代わりに、少数のステートメントで行を書き込みます。

<a name="calling-additional-seeders"></a>
<!-- ### Calling additional seeders -->
### Calling additional seeders

<!-- As your seed data grows, you may split it into several seeders, so that no single one gets too long. To run one seeder from another, call it. Your `database` seeder can then run every other seeder in the order you choose: -->
シードデータが増えてきたら、個々のシーダーが長くなりすぎないように、複数のシーダーに分割できます。あるシーダーから別のシーダーを実行するには、そのシーダーを呼び出します。こうすると、`database` シーダーから、選んだ順序で他のすべてのシーダーを実行できます。

```rust
/// Seed the application's database.
#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    roles().await?;
    posts().await?;
    comments().await?;

    Ok(())
}
```

<!-- Each seeder runs at most once each time you seed, even when two seeders call it. So a seeder may call the seeders it depends on, and their rows still appear once. Here, `comments` needs posts, so it runs `posts` itself when you seed only the comments: -->
各シーダーは、2 つのシーダーから呼び出されても、1 回のシード処理につき最大 1 回しか実行されません。そのため、シーダーから依存先のシーダーを呼び出しても、それらの行は 1 回だけ作成されます。ここでは、`comments` は投稿を必要とするため、コメントだけを投入する場合には自身で `posts` を実行します。

```rust
// database/seeders/comments.rs
use laravel::db::seeder;

use crate::models::{Comment, Post, User};

/// Three hundred comments on the existing posts.
#[seeder]
pub async fn comments() -> laravel::Result<()> {
    super::posts().await?;

    let users = User::all().await?;
    let posts = Post::all().await?;

    Comment::factory().count(300).recycle(&users).recycle(&posts).insert().await?;

    Ok(())
}
```

<!-- When you need the same rows several times with different values, such as two teams of different sizes, write a plain `async fn` that takes them, and call it from your seeders. -->
人数の異なる 2 つのチームなど、同じ行を異なる値で何度か作成する必要がある場合は、それらの値を受け取る通常の `async fn` を記述し、シーダーから呼び出します。

<a name="muting-model-events"></a>
<!-- ### Muting model events -->
### Muting model events

<!-- Seeding fifty users shouldn't send fifty welcome emails. `#[seeder(without_events)]` mutes [model events](models.md#muting-events) while the seeder runs, including in every seeder it calls, so listeners for `Created<User>` don't run. Hooks still run, so a slug that `creating` sets is still written. The skeleton's `database` seeder mutes events this way. -->
50 人のユーザーを投入する際に、50 通のウェルカムメールを送信すべきではありません。`#[seeder(without_events)]` は、シーダーの実行中、そのシーダーが呼び出すすべてのシーダー内も含めて [model events](models.md#muting-events) を抑制するため、`Created<User>` のリスナーは実行されません。フックは引き続き実行されるため、`creating` が設定するスラッグは書き込まれます。スケルトンの `database` シーダーは、この方法でイベントを抑制します。

<a name="seeders-you-can-run-again"></a>
<!-- ### Seeders you can run again -->
### Seeders you can run again

<!-- Running the skeleton's seeder twice fails on the `email` column's unique index, because the test user already exists. During development, that's rarely a problem: `migrate:fresh --seed` starts from an empty database. A seeder you run in production, such as one that adds new roles, should be safe to run again. Find or create its rows with [`first_or_create`](models.md#finding-or-creating-models), `update_or_create`, or `upsert`, as the `roles` seeder above does with `upsert`. -->
スケルトンのシーダーを 2 回実行すると、テストユーザーがすでに存在するため、`email` カラムのユニークインデックスでエラーになります。開発中は、これが問題になることはほとんどありません。`migrate:fresh --seed` は空のデータベースから開始するためです。新しいロールを追加するシーダーなど、本番環境で実行するシーダーは、安全に再実行できるようにする必要があります。上記の `roles` シーダーが `upsert` に対して行っているように、[`first_or_create`](models.md#finding-or-creating-models)、`update_or_create`、または `upsert` を使って行を検索または作成します。

<!-- When the new row comes from a factory, set the columns you search by in the factory too: -->
新しい行をファクトリから作成する場合は、検索に使うカラムもファクトリで設定します。

```rust
User::first_or_create(
    User::email.eq("test@example.com"),
    create!(User::factory() { name: "Test User", email: "test@example.com" }),
)
.await?;
```

<!-- Without `email` in the factory, it would give each new user a random email, and every run would create another one. -->
ファクトリに `email` がないと、新しいユーザーごとにランダムなメールアドレスが割り当てられ、実行するたびに別のユーザーが作成されます。

<!-- Data that your code needs before it can run, such as a row it reads on every request, belongs in a [migration](migrations.md), which runs once per database and runs in every deploy. -->
リクエストごとに読み取る行など、コードの実行前に必要なデータは、[migration](migrations.md) に含めます。これはデータベースごとに一度実行され、デプロイのたびに実行されます。

<a name="running-seeders"></a>
<!-- ## Running seeders -->
## Running seeders

<!-- `db:seed` runs your default seeder. To run one seeder instead, name it: -->
`db:seed` はデフォルトのシーダーを実行します。代わりに特定のシーダーを1つ実行するには、その名前を指定します。

```shell
cargo run -- db:seed
cargo run -- db:seed posts
```

<!-- `db:seed` prints a line for each seeder as it finishes, with how long it took: -->
`db:seed` は各シーダーの完了時に、所要時間を含む行を出力します。

```text
◆ roles  2.1ms
◆ posts  118.0ms
◆ comments  41.6ms
◆ database  163.2ms
◆ Database seeded.
```

<!-- Each run is one transaction, so if a seeder fails, nothing it or any other seeder wrote is kept. Fix the seeder, and run it again. On MySQL, `TRUNCATE` and statements such as `CREATE TABLE` commit the transaction early, so the rows written before them stay. -->
各実行は1つのトランザクションなので、シーダーが失敗すると、そのシーダーや他のシーダーが書き込んだ内容は一切保持されません。シーダーを修正して、再実行してください。MySQL では、`TRUNCATE` や `CREATE TABLE` などのステートメントがトランザクションを途中でコミットするため、それらより前に書き込まれた行は残ります。

<!-- When foreign keys get in the way of the order you want to insert rows, wrap the work in [`without_foreign_key_constraints`](schema.md#turning-foreign-key-checks-off). On PostgreSQL, this works only for foreign keys created with `.deferrable()`. -->
外部キーが、行を挿入したい順序の妨げになる場合は、処理を [`without_foreign_key_constraints`](schema.md#turning-foreign-key-checks-off) で囲みます。PostgreSQL では、これは `.deferrable()` で作成された外部キーに対してのみ機能します。

<a name="seeding-after-migrating"></a>
<!-- ### Seeding after migrating -->
### Seeding after migrating

<!-- To rebuild your development database and seed it in one step, pass `--seed` to `migrate:fresh`. `--seeder` runs another seeder instead of the default. `migrate` takes the same options: -->
開発用データベースの再構築とシーディングを一度に行うには、`migrate:fresh` に `--seed` を渡します。`--seeder` はデフォルトのシーダーの代わりに別のシーダーを実行します。`migrate` も同じオプションを受け付けます。

```shell
cargo run -- migrate:fresh --seed
cargo run -- migrate:fresh --seeder=posts
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Seeders write to your default connection. To seed another, pass `--database`. While the seeders run, that connection is the default, so your models and queries use it without naming it: -->
シーダーはデフォルトの接続先に書き込みます。別の接続先にシードデータを投入するには、`--database`を渡します。シーダーの実行中は、その接続がデフォルトになるため、モデルやクエリでは接続名を指定せずにその接続を使用できます。

```shell
cargo run -- db:seed --database=reporting
```

<a name="forcing-seeding-production"></a>
<!-- ### Forcing seeders to run in production -->
### Forcing seeders to run in production

<!-- Seeding can change or replace data, so in production `db:seed` asks before it runs. To seed without the prompt, such as in a deploy script, pass `--force`: -->
シードデータの投入によってデータが変更または置換される可能性があるため、本番環境では`db:seed`が実行前に確認を求めます。デプロイスクリプトなどで確認プロンプトを表示せずにシードデータを投入するには、`--force`を渡します。

```shell
./app db:seed roles --force
```

<a name="seeding-in-tests"></a>
<!-- ## Seeding in tests -->
## Seeding in tests

<!-- Your tests can run seeders too: one seeder in one test, before every test, or once into each test database. The [testing guide](testing.md#seeding-the-database) shows how. -->
テストでもシーダーを実行できます。1つのテストで1つのシーダーを実行する、各テストの前に実行する、または各テストデータベースに対して1回だけ実行するといった方法があります。[testing guide](testing.md#seeding-the-database)でその方法を説明しています。
