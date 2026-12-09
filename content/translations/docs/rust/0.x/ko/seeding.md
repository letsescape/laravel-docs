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
Laravel은 시더 함수를 사용해 데이터베이스에 테스트 데이터를 채우는 기능을 제공합니다. 마이그레이션을 실행한 직후 테스트 계정, 샘플 레코드와 기본 참조 데이터를 준비할 수 있습니다.

<!-- A seeder is an async function annotated with `#[seeder]`. New applications place seeders in `database/seeders`, and `db:seed` runs the default `database` seeder unless you specify another: -->
시더는 `#[seeder]` 애노테이션이 붙은 비동기 함수입니다. 새 애플리케이션은 `database/seeders`에 시더를 두며, 다른 시더를 지정하지 않으면 `db:seed`는 기본 `database` 시더를 실행합니다.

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
기본 시더로 데이터베이스에 데이터를 채우려면 `db:seed` 명령어를 실행합니다.

```shell
laravel db:seed
```

<a name="writing-seeders"></a>
<!-- ## Writing seeders -->
## Writing seeders

<!-- A seeder takes no parameters and returns `laravel::Result<()>`. Inside a seeder, you may insert records using [`create!`](models.md#creating-models), the [query builder](queries.md), raw SQL, or [model factories](factories.md). The function's name serves as the seeder's CLI name. For example, this seeder creates your application's default roles: -->
시더는 파라미터를 받지 않고 `laravel::Result<()>`를 반환합니다. 시더 안에서는 [`create!`](models.md#creating-models), [query builder](queries.md), 원시 SQL 또는 [model factories](factories.md)를 사용해 레코드를 삽입할 수 있습니다. 함수 이름은 시더의 CLI 이름으로 사용됩니다. 예를 들어 다음 시더는 애플리케이션의 기본 역할을 생성합니다.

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
`upsert`는 `name`으로 역할을 일치시키므로(`name`에 고유 인덱스가 있다고 가정), 이 시더를 다시 실행해도 중복 행이 삽입되지 않습니다.

<!-- Seeders run inside your application context like [console commands](console.md), so `config()`, `laravel::resolve`, and your models are all available: -->
시더는 [console commands](console.md)처럼 애플리케이션 컨텍스트 안에서 실행되므로 `config()`, `laravel::resolve`와 모델을 모두 사용할 수 있습니다.

```rust
let importer = laravel::resolve::<CatalogImporter>().await?;
```

<a name="where-seeders-live"></a>
<!-- ### Where seeders live -->
### Where seeders live

<!-- New applications mount `database/seeders` as the `seeders` module in `src/lib.rs`: -->
새 애플리케이션은 `src/lib.rs`에서 `database/seeders`를 `seeders` 모듈로 연결합니다.

```rust
// src/lib.rs
#[path = "../database/seeders/mod.rs"]
pub mod seeders;
```

<!-- Laravel discovers every `#[seeder]` function compiled into your crate automatically, so adding a new seeder only requires declaring its module in `database/seeders/mod.rs`. Re-export the seeder function as well so other seeders and tests can invoke it: -->
Laravel은 크레이트에 컴파일된 모든 `#[seeder]` 함수를 자동으로 찾으므로, 새 시더를 추가할 때는 `database/seeders/mod.rs`에 모듈만 선언하면 됩니다. 다른 시더와 테스트에서도 호출할 수 있도록 시더 함수를 재내보내기합니다.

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
수십 개 레코드의 컬럼을 일일이 작성하는 작업은 금방 번거로워집니다. 시더 안에서 [model factories](factories.md)를 사용하면 실제와 유사한 테스트 데이터를 생성할 수 있습니다. 예를 들어 다음 시더는 각각 게시된 글이 다섯 개씩 있는 사용자 열 명을 생성합니다.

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
모델 인스턴스로 반환받을 필요가 없는 수천 개의 행을 시딩할 때는 팩토리의 `create` 대신 [`insert`](factories.md#inserting-many-rows)를 호출합니다. 이렇게 하면 레코드마다 한 번씩 삽입하는 대신 일괄 구문으로 행을 작성합니다.

<a name="calling-additional-seeders"></a>
<!-- ### Calling additional seeders -->
### Calling additional seeders

<!-- As your seed data grows, split it into focused seeder functions and invoke them in order from your default `database` seeder: -->
시드 데이터가 늘어나면 목적별 시더 함수로 나누고 기본 `database` 시더에서 순서대로 호출합니다.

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
여러 시더가 호출하더라도 각 시더는 한 번의 `db:seed` 실행에서 최대 한 번만 실행됩니다. 따라서 시더는 중복 레코드 생성 없이 자신이 의존하는 시더를 안전하게 호출할 수 있습니다. 예를 들어 `comments`가 `super::posts()`를 호출하면 `db:seed comments`만 실행해도 댓글을 달 게시물이 준비됩니다.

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
크기가 다른 두 팀을 만드는 것처럼, 다른 인수로 여러 번 실행할 재사용 가능한 헬퍼가 필요하다면 `#[seeder]` 대신 일반 `async fn`을 작성해 시더에서 호출합니다.

<a name="muting-model-events"></a>
<!-- ### Muting model events -->
### Muting model events

<!-- When seeding development data, you typically do not want model events firing side effects such as welcome emails. Adding `without_events` to `#[seeder(without_events)]` mutes [model events](models.md#muting-events) for that seeder and every seeder it calls, so listeners like `Created<User>` will not run: -->
개발 데이터를 시딩할 때는 일반적으로 환영 이메일과 같은 부수 효과를 모델 이벤트가 일으키지 않기를 원합니다. `#[seeder(without_events)]`에 `without_events`를 추가하면 해당 시더와 그 시더가 호출하는 모든 시더의 [model events](models.md#muting-events)가 음소거되므로 `Created<User>` 같은 리스너가 실행되지 않습니다.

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
모델 훅은 계속 실행되므로 `creating` 훅에서 채우는 필드(슬러그 등)도 그대로 설정됩니다. 기본 `database` 시더는 처음부터 `without_events`를 활성화합니다.

<a name="seeders-you-can-run-again"></a>
<!-- ### Seeders you can run again -->
### Seeders you can run again

<!-- Running the default seeder twice fails on the `email` column's unique index because the test user already exists. During local development, `migrate:fresh --seed` avoids this by starting from an empty database. For a seeder you intend to run in production, such as one that adds default roles, make it idempotent using [`first_or_create`](models.md#finding-or-creating-models), `update_or_create`, or `upsert` (as in the `roles` seeder above). -->
기본 시더를 두 번 실행하면 테스트 사용자가 이미 존재하므로 `email` 컬럼의 고유 인덱스에서 실패합니다. 로컬 개발에서는 `migrate:fresh --seed`로 빈 데이터베이스부터 시작해 이를 피할 수 있습니다. 기본 역할을 추가하는 시더처럼 운영 환경에서 실행할 시더는 [`first_or_create`](models.md#finding-or-creating-models), `update_or_create` 또는 위의 `roles` 시더에서 사용한 `upsert`로 멱등성을 갖추도록 작성합니다.

<!-- When passing a factory to `first_or_create`, include the lookup columns in the factory attributes as well: -->
`first_or_create`에 팩토리를 전달할 때는 조회에 사용하는 컬럼도 팩토리 속성에 포함합니다.

```rust
User::first_or_create(
    User::email.eq("test@example.com"),
    create!(User::factory() { name: "Test User", email: "test@example.com" }),
)
.await?;
```

<!-- Without overriding `email` in the factory, each run would generate a random email address and insert a duplicate user. -->
팩토리에서 `email`을 덮어쓰지 않으면 실행할 때마다 임의의 이메일 주소를 생성해 중복 사용자를 삽입하게 됩니다.

<!-- Required reference data that your application depends on before handling requests belongs in a [migration](migrations.md), so it runs once per database during every deployment. -->
요청을 처리하기 전에 애플리케이션이 필요로 하는 필수 참조 데이터는 [migration](migrations.md)에 두어 모든 배포 과정에서 데이터베이스당 한 번 실행되도록 합니다.

<a name="running-seeders"></a>
<!-- ## Running seeders -->
## Running seeders

<!-- Run `db:seed` to execute your default seeder, or pass a seeder's name to run only that seeder: -->
`db:seed`로 기본 시더를 실행하거나 시더 이름을 전달해 해당 시더만 실행합니다.

```shell
laravel db:seed
laravel db:seed posts
```

<!-- `db:seed` prints each completed seeder alongside its execution time: -->
`db:seed`는 완료된 각 시더와 실행 시간을 출력합니다.

```text
◆ roles  2.1ms
◆ posts  118.0ms
◆ comments  41.6ms
◆ database  163.2ms
◆ Database seeded.
```

<!-- Laravel wraps each `db:seed` invocation in a single transaction, so if any seeder fails, all changes are rolled back cleanly. On MySQL and MariaDB, statements like `TRUNCATE` or `CREATE TABLE` trigger an implicit commit, so rows inserted before them are kept. -->
Laravel은 각 `db:seed` 호출을 하나의 트랜잭션으로 감싸므로 시더 하나라도 실패하면 모든 변경 사항이 완전히 롤백됩니다. MySQL과 MariaDB에서는 `TRUNCATE`나 `CREATE TABLE` 같은 구문이 암묵적 커밋을 유발하므로 그전에 삽입된 행은 유지됩니다.

<!-- If foreign key constraints make insertion order difficult, wrap the operation in [`without_foreign_key_constraints`](schema.md#turning-foreign-key-checks-off) (on PostgreSQL, this applies only to foreign keys defined with `.deferrable()`). -->
외래 키 제약 때문에 삽입 순서를 정하기 어렵다면 작업을 [`without_foreign_key_constraints`](schema.md#turning-foreign-key-checks-off)로 감쌉니다. PostgreSQL에서는 `.deferrable()`로 정의한 외래 키에만 적용됩니다.

<a name="seeding-after-migrating"></a>
<!-- ### Seeding after migrating -->
### Seeding after migrating

<!-- To rebuild and seed your development database in one command, pass `--seed` to `migrate:fresh` (or `--seeder=posts` to run a specific seeder). The `migrate` command accepts the same options: -->
개발 데이터베이스를 한 명령어로 다시 만들고 시딩하려면 `migrate:fresh`에 `--seed`를 전달합니다. 특정 시더를 실행하려면 `--seeder=posts`를 전달합니다. `migrate` 명령어도 같은 옵션을 받습니다.

```shell
laravel migrate:fresh --seed
laravel migrate:fresh --seeder=posts
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Seeders run against your default connection unless you specify another with `--database`. While the command runs, that connection becomes the default so your models and queries target it automatically: -->
`--database`로 다른 연결을 지정하지 않으면 시더는 기본 연결을 사용합니다. 명령어를 실행하는 동안 해당 연결이 기본 연결이 되어 모델과 쿼리가 자동으로 그 연결을 사용합니다.

```shell
laravel db:seed --database=reporting
```

<a name="forcing-seeding-production"></a>
<!-- ### Forcing seeders to run in production -->
### Forcing seeders to run in production

<!-- Because seeding can modify or overwrite data, `db:seed` prompts for confirmation in production. Pass `--force` to run without prompting, such as in a deployment script: -->
시딩은 데이터를 변경하거나 덮어쓸 수 있으므로 `db:seed`는 운영 환경에서 확인을 요청합니다. 배포 스크립트처럼 확인 없이 실행하려면 `--force`를 전달합니다.

```shell
./app db:seed roles --force
```

<a name="seeding-in-tests"></a>
<!-- ## Seeding in tests -->
## Seeding in tests

<!-- To run seeders inside your test suite (for a single test, before every test, or once per test database), check out the [testing guide's section on seeding the database](testing.md#seeding-the-database). -->
테스트 모음 안에서 시더를 실행하려면(특정 테스트, 매 테스트 전 또는 테스트 데이터베이스당 한 번) [testing guide's section on seeding the database](testing.md#seeding-the-database)를 참조하세요.
