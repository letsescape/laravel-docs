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
새 데이터베이스는 비어 있으므로, 애플리케이션을 복제한 새 팀원에게는 로그인할 계정이 없고 게시물 목록을 표시하는 모든 페이지는 빈 상태로 나타납니다. 시더는 작업에 필요한 행으로 데이터베이스를 채웁니다. 로그인할 사용자, 수십 개의 게시물, 애플리케이션에서 필요로 하는 역할 등이 여기에 해당합니다.

<!-- A seeder is an async function marked `#[seeder]`. The skeleton's seeders live in `database/seeders`, and its `database` seeder runs when you seed without naming one: -->
시더는 `#[seeder]`로 표시된 비동기 함수입니다. 스켈레톤의 시더는 `database/seeders`에 있으며, 시더 이름을 지정하지 않고 시딩하면 `database` 시더가 실행됩니다:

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
`db:seed` 명령으로 실행합니다:

```shell
cargo run -- db:seed
```

<a name="writing-seeders"></a>
<!-- ## Writing seeders -->
## Writing seeders

<!-- A seeder takes no parameters and returns `laravel::Result<()>`. Inside it, write rows however you like: with [`create!`](models.md#creating-models), the [query builder](queries.md), raw SQL, or [model factories](factories.md). The function's name is the seeder's name. This seeder creates the roles an application expects: -->
시더는 매개변수를 받지 않으며 `laravel::Result<()>`를 반환합니다. 시더 안에서는 [`create!`](models.md#creating-models), [query builder](queries.md), 원시 SQL 또는 [model factories](factories.md) 등 원하는 방식으로 행을 작성할 수 있습니다. 함수 이름이 시더 이름이 됩니다. 다음 시더는 애플리케이션에서 필요로 하는 역할을 생성합니다:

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
`upsert`는 `name`를 기준으로 역할을 매칭하며, 이 필드에는 고유 인덱스가 필요하므로 시더를 다시 실행해도 중복 항목이 추가되지 않습니다.

<!-- A seeder runs inside your application, like a [console command](console.md), so `config()`, `laravel::resolve`, and your models all work. To use a service, resolve it in the body: -->
시더는 [console command](console.md)처럼 애플리케이션 내부에서 실행되므로 `config()`, `laravel::resolve` 및 모델을 모두 사용할 수 있습니다. 서비스를 사용하려면 함수 본문에서 해당 서비스를 리졸브합니다:

```rust
let importer = laravel::resolve::<CatalogImporter>().await?;
```

<a name="where-seeders-live"></a>
<!-- ### Where seeders live -->
### Where seeders live

<!-- The skeleton mounts `database/seeders` as the `seeders` module in `src/lib.rs`: -->
스켈레톤은 `src/lib.rs`에서 `database/seeders`를 `seeders` 모듈로 연결합니다:

```rust
// src/lib.rs
#[path = "../database/seeders/mod.rs"]
pub mod seeders;
```

<!-- Your application finds every `#[seeder]` function in its crate on its own, so a new seeder needs only a file and a `mod` line. Declare each file in `database/seeders/mod.rs`, and export the seeder so other seeders and your tests can call it: -->
애플리케이션은 크레이트 내의 모든 `#[seeder]` 함수를 자동으로 찾으므로, 새 시더에는 파일 하나와 `mod` 줄 하나만 있으면 됩니다. 각 파일을 `database/seeders/mod.rs`에 선언하고, 다른 시더와 테스트에서 호출할 수 있도록 시더를 내보내세요:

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
사용자 50명의 모든 컬럼을 일일이 작성하는 것은 번거롭습니다. [Model factories](factories.md)는 실행할 때마다 달라지는 가짜 데이터로 행을 만들어 줍니다. 이 시더는 사용자 10명을 생성하며, 각 사용자에게는 게시된 게시물이 5개씩 있습니다:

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
수천 개의 행을 시딩하면서 결과를 모델로 돌려받을 필요가 없다면, 팩토리의 `create` 대신 [`insert`](factories.md#inserting-many-rows)를 사용하세요. 행마다 하나씩 구문을 실행하는 대신 몇 개의 구문으로 행을 기록합니다.

<a name="calling-additional-seeders"></a>
<!-- ### Calling additional seeders -->
### Calling additional seeders

<!-- As your seed data grows, you may split it into several seeders, so that no single one gets too long. To run one seeder from another, call it. Your `database` seeder can then run every other seeder in the order you choose: -->
시드 데이터가 늘어나면 어느 하나도 너무 길어지지 않도록 여러 시더로 나눌 수 있습니다. 한 시더에서 다른 시더를 실행하려면 해당 시더를 호출하세요. 그러면 `database` 시더에서 원하는 순서로 다른 모든 시더를 실행할 수 있습니다:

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
각 시더는 시딩할 때마다 최대 한 번만 실행되며, 두 시더가 같은 시더를 호출하더라도 마찬가지입니다. 따라서 시더가 자신이 의존하는 시더를 호출해도 해당 행은 한 번만 생성됩니다. 여기서는 `comments`에 게시물이 필요하므로, 댓글만 시딩할 때도 직접 `posts`를 실행합니다:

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
크기가 다른 두 팀처럼 같은 종류의 행이 서로 다른 값으로 여러 번 필요하다면, 해당 값을 받는 일반 `async fn`를 작성하고 시더에서 호출하세요.

<a name="muting-model-events"></a>
<!-- ### Muting model events -->
### Muting model events

<!-- Seeding fifty users shouldn't send fifty welcome emails. `#[seeder(without_events)]` mutes [model events](models.md#muting-events) while the seeder runs, including in every seeder it calls, so listeners for `Created<User>` don't run. Hooks still run, so a slug that `creating` sets is still written. The skeleton's `database` seeder mutes events this way. -->
사용자 50명을 시딩한다고 환영 이메일 50통이 전송되어서는 안 됩니다. `#[seeder(without_events)]`는 시더가 실행되는 동안 해당 시더가 호출하는 모든 시더를 포함하여 [model events](models.md#muting-events)를 비활성화하므로, `Created<User>`의 리스너가 실행되지 않습니다. 훅은 계속 실행되므로 `creating`에서 설정하는 슬러그는 여전히 기록됩니다. 스켈레톤의 `database` 시더는 이 방식으로 이벤트를 비활성화합니다.

<a name="seeders-you-can-run-again"></a>
<!-- ### Seeders you can run again -->
### Seeders you can run again

<!-- Running the skeleton's seeder twice fails on the `email` column's unique index, because the test user already exists. During development, that's rarely a problem: `migrate:fresh --seed` starts from an empty database. A seeder you run in production, such as one that adds new roles, should be safe to run again. Find or create its rows with [`first_or_create`](models.md#finding-or-creating-models), `update_or_create`, or `upsert`, as the `roles` seeder above does with `upsert`. -->
스켈레톤의 시더를 두 번 실행하면 테스트 사용자가 이미 존재하기 때문에 `email` 컬럼의 고유 인덱스로 인해 실패합니다. 개발 중에는 이 문제가 발생할 일이 드뭅니다. `migrate:fresh --seed`는 빈 데이터베이스에서 시작하기 때문입니다. 새 역할을 추가하는 시더처럼 프로덕션에서 실행하는 시더는 다시 실행해도 안전해야 합니다. 위의 `roles` 시더가 `upsert`에 대해 수행하는 것처럼, [`first_or_create`](models.md#finding-or-creating-models), `update_or_create` 또는 `upsert`로 행을 찾거나 생성하세요.

<!-- When the new row comes from a factory, set the columns you search by in the factory too: -->
새 행을 팩토리로 생성할 때는 검색에 사용하는 열을 팩토리에서도 설정하세요:

```rust
User::first_or_create(
    User::email.eq("test@example.com"),
    create!(User::factory() { name: "Test User", email: "test@example.com" }),
)
.await?;
```

<!-- Without `email` in the factory, it would give each new user a random email, and every run would create another one. -->
팩토리에 `email`가 없으면 새 사용자마다 임의의 이메일이 지정되고, 실행할 때마다 사용자가 하나씩 더 생성됩니다.

<!-- Data that your code needs before it can run, such as a row it reads on every request, belongs in a [migration](migrations.md), which runs once per database and runs in every deploy. -->
매 요청마다 읽는 행처럼 코드 실행에 앞서 필요한 데이터는 [migration](migrations.md)에 넣어야 합니다. 이는 데이터베이스마다 한 번 실행되며 모든 배포에서 실행됩니다.

<a name="running-seeders"></a>
<!-- ## Running seeders -->
## Running seeders

<!-- `db:seed` runs your default seeder. To run one seeder instead, name it: -->
`db:seed`는 기본 시더를 실행합니다. 대신 특정 시더 하나를 실행하려면 이름을 지정하세요:

```shell
cargo run -- db:seed
cargo run -- db:seed posts
```

<!-- `db:seed` prints a line for each seeder as it finishes, with how long it took: -->
`db:seed`는 각 시더가 완료될 때마다 소요 시간과 함께 한 줄씩 출력합니다:

```text
◆ roles  2.1ms
◆ posts  118.0ms
◆ comments  41.6ms
◆ database  163.2ms
◆ Database seeded.
```

<!-- Each run is one transaction, so if a seeder fails, nothing it or any other seeder wrote is kept. Fix the seeder, and run it again. On MySQL, `TRUNCATE` and statements such as `CREATE TABLE` commit the transaction early, so the rows written before them stay. -->
각 실행은 하나의 트랜잭션이므로 시더가 실패하면 해당 시더나 다른 시더가 기록한 내용은 아무것도 유지되지 않습니다. 시더를 수정한 후 다시 실행하세요. MySQL에서는 `TRUNCATE` 및 `CREATE TABLE` 같은 문이 트랜잭션을 조기에 커밋하므로, 그 전에 기록된 행은 남습니다.

<!-- When foreign keys get in the way of the order you want to insert rows, wrap the work in [`without_foreign_key_constraints`](schema.md#turning-foreign-key-checks-off). On PostgreSQL, this works only for foreign keys created with `.deferrable()`. -->
외래 키 때문에 원하는 순서로 행을 삽입할 수 없다면 작업을 [`without_foreign_key_constraints`](schema.md#turning-foreign-key-checks-off)로 감싸세요. PostgreSQL에서는 `.deferrable()`로 생성한 외래 키에만 이 방법을 사용할 수 있습니다.

<a name="seeding-after-migrating"></a>
<!-- ### Seeding after migrating -->
### Seeding after migrating

<!-- To rebuild your development database and seed it in one step, pass `--seed` to `migrate:fresh`. `--seeder` runs another seeder instead of the default. `migrate` takes the same options: -->
개발 데이터베이스를 다시 구축하고 시딩하는 작업을 한 번에 수행하려면 `migrate:fresh`에 `--seed`를 전달하세요. `--seeder`는 기본 시더 대신 다른 시더를 실행합니다. `migrate`도 동일한 옵션을 받습니다:

```shell
cargo run -- migrate:fresh --seed
cargo run -- migrate:fresh --seeder=posts
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Seeders write to your default connection. To seed another, pass `--database`. While the seeders run, that connection is the default, so your models and queries use it without naming it: -->
시더는 기본 연결에 데이터를 씁니다. 다른 연결에 데이터를 시딩하려면 `--database`을 전달하세요. 시더가 실행되는 동안 해당 연결이 기본 연결이 되므로 모델과 쿼리는 연결 이름을 지정하지 않아도 해당 연결을 사용합니다:

```shell
cargo run -- db:seed --database=reporting
```

<a name="forcing-seeding-production"></a>
<!-- ### Forcing seeders to run in production -->
### Forcing seeders to run in production

<!-- Seeding can change or replace data, so in production `db:seed` asks before it runs. To seed without the prompt, such as in a deploy script, pass `--force`: -->
시딩은 데이터를 변경하거나 대체할 수 있으므로 프로덕션에서는 `db:seed`이 실행 전에 확인을 요청합니다. 배포 스크립트 등에서 확인 메시지 없이 시딩하려면 `--force`을 전달하세요:

```shell
./app db:seed roles --force
```

<a name="seeding-in-tests"></a>
<!-- ## Seeding in tests -->
## Seeding in tests

<!-- Your tests can run seeders too: one seeder in one test, before every test, or once into each test database. The [testing guide](testing.md#seeding-the-database) shows how. -->
테스트에서도 시더를 실행할 수 있습니다. 특정 테스트에서 시더 하나를 실행하거나, 모든 테스트 전에 실행하거나, 각 테스트 데이터베이스에 한 번씩 실행할 수 있습니다. 방법은 [testing guide](testing.md#seeding-the-database)에 나와 있습니다.
