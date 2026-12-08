<!-- # Database: Seeding -->
# Database: Seeding

- [Introduction](#introduction)
- [Writing seeders](#writing-seeders)
    - [Where seeders live](#where-seeders-live)
    - [Using model factories](#using-model-factories)
    - [Calling other seeders](#calling-other-seeders)
    - [Muting model events](#muting-model-events)
    - [Seeders you can run again](#seeders-you-can-run-again)
- [Running seeders](#running-seeders)
    - [Seeding after migrating](#seeding-after-migrating)
    - [Choosing a connection](#choosing-a-connection)
    - [Forcing seeders to run in production](#forcing-seeders-to-run-in-production)
- [Seeding in tests](#seeding-in-tests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel includes the ability to seed your database with test data using seeders, giving you a test account, sample records, and baseline reference data right after running migrations. -->
Laravel은 시더를 사용해 데이터베이스에 테스트 데이터를 채우는 기능을 제공하므로, 마이그레이션을 실행한 직후 테스트 계정, 샘플 레코드, 기본 참조 데이터를 사용할 수 있습니다.

<!-- A seeder is a named function that populates your database with initial or test data. New applications list their seeders in `database/seeders/seeders.go`, and `db:seed` runs every seeder in the list, in order. For example, this seeder creates a test user with the `User` [factory](factories.md) that new applications include: -->
시더는 데이터베이스에 초기 데이터나 테스트 데이터를 채우는 이름이 있는 함수입니다. 새 애플리케이션은 `database/seeders/seeders.go`에 시더 목록을 정의하며, `db:seed`는 목록에 있는 모든 시더를 순서대로 실행합니다. 예를 들어, 이 시더는 새 애플리케이션에 포함된 `User` [factory](factories.md)를 사용해 테스트 사용자를 생성합니다:

```go
// database/seeders/seeders.go
package seeders

import (
	"context"

	laravel "go.laravel.com"

	"app/database/factories"
	"app/models"
)

var All = []laravel.Seeder{
	{Name: "users", Run: users},
}

func users(ctx context.Context) error {
	_, err := factories.User.Create(ctx, func(user *models.User) {
		user.Name = "Test User"
		user.Email = "test@example.com"
	})

	return err
}
```

<!-- To populate your database with every seeder in the list, run the `db:seed` command: -->
목록의 모든 시더로 데이터베이스를 채우려면 `db:seed` 명령어를 실행하세요.

```shell
laravel db:seed
```

<a name="writing-seeders"></a>
<!-- ## Writing seeders -->
## Writing seeders

<!-- A seeder's `Run` function takes a context and returns an error. The context carries the seeding run's transaction, so every row you write with that `ctx` commits or rolls back with the rest of the run. Inside a seeder, you may write rows with [models](models.md), the [query builder](queries.md), raw SQL, or [model factories](factories.md). The seeder's `Name` is the name you pass to `db:seed` to run it alone. For example, this seeder creates your application's default roles: -->
시더의 `Run` 함수는 컨텍스트를 받고 오류를 반환합니다. 컨텍스트에는 시딩 실행의 트랜잭션이 들어 있으므로 해당 `ctx`로 쓴 모든 행은 실행의 나머지 변경과 함께 커밋되거나 롤백됩니다. 시더에서는 [models](models.md), [query builder](queries.md), 원시 SQL, [model factories](factories.md)를 사용할 수 있습니다. `Name`은 단독 실행할 때 `db:seed`에 넘기는 이름입니다. 다음 시더는 애플리케이션의 기본 역할을 만듭니다.

```go
// database/seeders/roles.go
package seeders

import (
	"context"

	"go.laravel.com/db"
)

func roles(ctx context.Context) error {
	_, err := db.Table("roles").InsertOrIgnore(ctx,
		db.Values{"name": "admin"},
		db.Values{"name": "editor"},
		db.Values{"name": "viewer"},
	)

	return err
}
```

<!-- Because `InsertOrIgnore` skips a row that already exists (assuming a unique index on `name`), running this seeder again won't insert duplicate roles. -->
`InsertOrIgnore`는 `name`에 고유 인덱스가 있다면 기존 행을 건너뛰므로 다시 실행해도 역할이 중복 삽입되지 않습니다.

<!-- A seeder's `ctx` reaches the rest of your application, as a [console command's](console.md) does, so you may call `config.From(ctx)`, `storage.From(ctx)`, and your models in a seeder: -->
시더의 `ctx`는 [console command's](console.md) 컨텍스트처럼 애플리케이션 전체에 전달되므로 시더에서 `config.From(ctx)`, `storage.From(ctx)`, 모델을 호출할 수 있습니다.

```go
disk := storage.From(ctx)
```

<a name="where-seeders-live"></a>
<!-- ### Where seeders live -->
### Where seeders live

<!-- New applications give each seeder a file of its own in `database/seeders`, and list them in `All` in `database/seeders/seeders.go`. Adding a seeder takes two steps: write its function, and add it to `All`. `db:seed` runs the seeders in the order of the list, so put a seeder after the seeders whose rows it needs: -->
새 애플리케이션은 각 시더를 `database/seeders`의 별도 파일에 두고 `database/seeders/seeders.go`의 `All`에 나열합니다. 시더를 추가하려면 함수를 작성하고 `All`에 추가하는 두 단계가 필요합니다. `db:seed`는 목록순으로 실행하므로 필요한 행을 만드는 시더 뒤에 배치하세요.

```go
// database/seeders/seeders.go
var All = []laravel.Seeder{
	{Name: "users", Run: users},
	{Name: "roles", Run: roles},
	{Name: "posts", Run: posts},
}
```

<!-- New applications pass the list to Laravel in `bootstrap/app.go`: -->
새 애플리케이션은 `bootstrap/app.go`에서 목록을 Laravel에 전달합니다.

```go
// bootstrap/app.go
return laravel.Options{
	// ...
	Migrations: migrations.All,
	Seeders:    seeders.All,
}
```

<!-- An installed [package](packages.md#seeders) may add seeders of its own, such as a billing package's plans. `db:seed` runs the package's seeders before yours, so your seeders may use their rows. -->
설치된 [package](packages.md#seeders)는 결제 패키지의 요금제처럼 자체 시더를 추가할 수 있습니다. `db:seed`는 패키지 시더를 먼저 실행하므로 애플리케이션 시더에서 그 행을 사용할 수 있습니다.

<a name="using-model-factories"></a>
<!-- ### Using model factories -->
### Using model factories

<!-- Writing out columns for dozens of records by hand quickly becomes tedious. You may use [model factories](factories.md#using-factories-in-seeders) inside seeders to generate realistic test data. For example, this seeder uses the `User` factory and a `Post` factory like the one in the factories guide to create ten users with five published posts each: -->
수십 레코드의 컬럼을 직접 작성하면 번거롭습니다. 시더에서 [model factories](factories.md#using-factories-in-seeders)로 실제 같은 테스트 데이터를 만들 수 있습니다. 다음 예는 `User` 팩토리와 팩토리 가이드 같은 `Post` 팩토리로 사용자 10명과 각자 공개 게시물 5개를 만듭니다.

```go
// database/seeders/posts.go
package seeders

import (
	"context"

	"app/database/factories"
)

func posts(ctx context.Context) error {
	published := factories.Post.State(factories.Published)

	_, err := factories.User.Has("posts", 5, published).CreateMany(ctx, 10)

	return err
}
```

<!-- When seeding thousands of rows that you don't need back as models, call [`InsertMany`](factories.md#inserting-many-rows) on the factory instead of `CreateMany`, which writes many rows in each statement rather than one insert per model. -->
모델로 돌려받을 필요가 없는 수천 행을 넣을 때는 `CreateMany` 대신 [`InsertMany`](factories.md#inserting-many-rows)를 호출하세요. 모델별로 삽입하지 않고 구문 하나에 여러 행을 씁니다.

<a name="calling-other-seeders"></a>
<!-- ### Calling other seeders -->
### Calling other seeders

<!-- When a seeder needs rows that another seeder writes, you may run the other seeder first. Call `laravel.CallSeeder` with the `ctx` your seeder received and the other seeder's name. The other seeder's rows join the run's transaction. -->
다른 시더의 행이 필요하면 그 시더를 먼저 실행할 수 있습니다. 받은 `ctx`와 시더 이름으로 `laravel.CallSeeder`를 호출하면 다른 시더의 행도 같은 실행 트랜잭션에 참여합니다.

<!-- Each seeder runs at most once per `db:seed` run, even when `All` lists it and other seeders call it too. That means a seeder can safely call the seeders it depends on without creating duplicate records. For example, `comments` calls the `posts` seeder, so running `db:seed comments` on its own still has posts to comment on. It then uses a `Comment` factory like the one in the [factories guide's section on recycling models](factories.md#recycling-models) to spread three hundred comments over the existing users and posts: -->
각 시더는 `All`에 있고 다른 시더도 호출하더라도 `db:seed` 한 번에 최대 한 번만 실행됩니다. 따라서 의존하는 시더를 호출해도 레코드가 중복되지 않습니다. 예를 들어 `comments`는 `posts`를 호출하므로 `db:seed comments`만 실행해도 댓글 대상 게시물이 있습니다. 그런 다음 [factories guide's section on recycling models](factories.md#recycling-models) 같은 `Comment` 팩토리로 기존 사용자와 게시물에 댓글 300개를 분산합니다.

```go
// database/seeders/comments.go
package seeders

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/model"

	"app/database/factories"
	"app/models"
)

func comments(ctx context.Context) error {
	if err := laravel.CallSeeder(ctx, "posts"); err != nil {
		return err
	}

	users, err := model.Query[models.User]().Get(ctx)
	if err != nil {
		return err
	}

	posts, err := model.Query[models.Post]().Get(ctx)
	if err != nil {
		return err
	}

	return factories.Comment.Recycle(users, posts).InsertMany(ctx, 300)
}
```

<!-- If you need a reusable helper that runs more than once with different arguments, such as creating two teams of different sizes, write a plain function that takes `ctx` and those values instead of a seeder, and call it from your seeders. Its writes join the run's transaction too. -->
크기가 다른 팀 두 개를 만드는 것처럼 다른 인수로 여러 번 실행할 헬퍼가 필요하면 시더 대신 `ctx`와 값을 받는 일반 함수를 작성해 시더에서 호출하세요. 그 쓰기도 실행의 트랜잭션에 참여합니다.

<a name="muting-model-events"></a>
<!-- ### Muting model events -->
### Muting model events

<!-- When seeding development data, you typically don't want model events firing side effects such as welcome emails. Set `WithoutEvents: true` on a seeder in `database/seeders/seeders.go` to mute [model events](models.md#muting-events) for the whole seeder, or wrap individual writes with `event.Muted(ctx)`: -->
개발 데이터를 시드할 때는 보통 환영 이메일 같은 모델 이벤트 부작용을 원하지 않습니다. `database/seeders/seeders.go`의 시더에 `WithoutEvents: true`를 설정하면 전체 [model events](models.md#muting-events)를 억제하며, 개별 쓰기는 `event.Muted(ctx)`로 감쌀 수 있습니다.

```go
// database/seeders/users.go
package seeders

import (
	"context"

	"go.laravel.com/event"

	"app/database/factories"
)

func users(ctx context.Context) error {
	_, err := factories.User.CreateMany(event.Muted(ctx), 50)

	return err
}
```

<!-- Model [hooks](models.md#hooks) still run, so fields set in a `Creating` hook (such as slugs) are still set. To mute the seeders that a seeder calls as well, pass `event.Muted(ctx)` to `laravel.CallSeeder`. -->
모델 [hooks](models.md#hooks)는 계속 실행하므로 `Creating` 훅에서 지정하는 슬러그 같은 필드도 설정됩니다. 호출하는 다른 시더까지 억제하려면 `laravel.CallSeeder`에 `event.Muted(ctx)`를 전달하세요.

<a name="seeders-you-can-run-again"></a>
<!-- ### Seeders you can run again -->
### Seeders you can run again

<!-- Running the `users` seeder from the introduction twice fails on the `email` column's unique index, because the test user already exists. During local development, `migrate:fresh --seed` avoids this by starting from an empty database. For a seeder you intend to run in production, such as one that adds default roles, make it safe to run again with [`model.FirstOrCreate`](models.md#finding-or-creating-models), `model.UpdateOrCreate`, `model.Upsert`, or `InsertOrIgnore` (as in the `roles` seeder above). -->
소개 부분의 `users` 시더를 두 번 실행하면 테스트 사용자가 이미 있어 `email` 고유 인덱스에서 실패합니다. 로컬 개발에서는 `migrate:fresh --seed`로 빈 데이터베이스에서 시작해 피할 수 있습니다. 기본 역할 추가처럼 프로덕션용 시더는 [`model.FirstOrCreate`](models.md#finding-or-creating-models), `model.UpdateOrCreate`, `model.Upsert`, 위 `roles` 시더의 `InsertOrIgnore`로 반복 실행해도 안전하게 만드세요.

<!-- For example, this version of the `users` seeder looks up the test user by email address, and creates the user from both sets of values only when no row matches: -->
다음 `users` 시더는 이메일로 테스트 사용자를 조회하고 일치하는 행이 없을 때만 두 값 집합을 합쳐 사용자를 만듭니다.

```go
password, err := hash.Make(ctx, "password")
if err != nil {
	return err
}

_, _, err = model.FirstOrCreate[models.User](ctx,
	db.Values{"email": "test@example.com"},
	db.Values{"name": "Test User", "password": password},
)
```

<!-- Rows that your application needs before it can handle requests belong in a [migration](migrations.md) instead, so they're written once on every database, as part of every deployment. -->
요청 처리 전에 반드시 필요한 행은 [migration](migrations.md)에 넣어 배포 과정에서 모든 데이터베이스에 한 번씩 기록되도록 해야 합니다.

<a name="running-seeders"></a>
<!-- ## Running seeders -->
## Running seeders

<!-- Run `db:seed` to run every seeder in `All`, or pass a seeder's name to run only that seeder: -->
`db:seed`는 `All`의 모든 시더를 실행하며 이름을 전달하면 해당 시더만 실행합니다.

```shell
laravel db:seed
laravel db:seed posts
```

<!-- `db:seed` prints each seeder as it finishes, with how long it took. A seeder that [calls another](#calling-other-seeders) finishes after the seeder it calls: -->
`db:seed`는 각 시더가 끝나면 소요 시간과 함께 출력합니다. [calls another](#calling-other-seeders) 형태로 다른 시더를 호출하면 호출된 시더가 먼저 끝납니다.

```text
◆ roles  2.1ms
◆ posts  118.0ms
◆ comments  41.6ms
◆ Database seeded.
```

<!-- Laravel wraps each `db:seed` run in a single transaction, so if any seeder fails, Laravel rolls back everything the run wrote. On MySQL and MariaDB, statements that change a table, such as `TRUNCATE` or `CREATE TABLE`, commit the transaction early, so the rows written before them are kept. -->
Laravel은 `db:seed` 한 번을 하나의 트랜잭션으로 감싸므로 시더 하나라도 실패하면 해당 실행의 모든 쓰기를 롤백합니다. MySQL과 MariaDB에서는 `TRUNCATE`, `CREATE TABLE` 같은 테이블 변경 구문이 먼저 커밋하므로 그 전의 행은 남습니다.

<!-- If foreign key constraints make the order of your inserts difficult, wrap the writes in [`schema.WithoutForeignKeyConstraints`](schema.md#turning-foreign-key-checks-off). On PostgreSQL, this applies only to foreign keys created with `.Deferrable()`. -->
외래 키 제약으로 삽입 순서가 복잡해지면 [`schema.WithoutForeignKeyConstraints`](schema.md#turning-foreign-key-checks-off)로 쓰기를 감싸세요. PostgreSQL에서는 `.Deferrable()`로 만든 외래 키에만 적용됩니다.

<a name="seeding-after-migrating"></a>
<!-- ### Seeding after migrating -->
### Seeding after migrating

<!-- To rebuild and seed your development database in one command, pass `--seed` to `migrate:fresh`, or pass `--seeder` with a seeder's name to run only that seeder. The `migrate` command accepts the same options: -->
개발 데이터베이스 재생성과 시딩을 한 번에 하려면 `migrate:fresh`에 `--seed`를 전달하거나 `--seeder`에 이름을 지정해 하나만 실행하세요. `migrate`도 같은 옵션을 받습니다.

```shell
laravel migrate:fresh --seed
laravel migrate:fresh --seeder posts
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Seeders write to your default database unless you name another [connection](database.md#using-more-than-one-database) with `--database`. While the command runs, the seeders' `ctx` carries a transaction on that connection, so your models and queries write to it: -->
`--database`로 다른 [connection](database.md#using-more-than-one-database)을 지정하지 않으면 시더는 기본 데이터베이스에 씁니다. 실행 중 시더의 `ctx`에는 해당 연결의 트랜잭션이 들어 있어 모델과 쿼리도 그곳에 씁니다.

```shell
laravel db:seed --database reporting
```

<a name="forcing-seeders-to-run-in-production"></a>
<!-- ### Forcing seeders to run in production -->
### Forcing seeders to run in production

<!-- Because seeding can change or replace data, `db:seed` asks for confirmation in production. Pass `--force` to run without the prompt, such as in a deployment script. On a server, run your compiled binary instead of `laravel`: -->
시딩은 데이터를 변경하거나 대체할 수 있어 프로덕션의 `db:seed`는 확인을 요청합니다. 배포 스크립트 등에서는 `--force`로 확인 없이 실행하세요. 서버에서는 `laravel` 대신 컴파일한 바이너리를 실행합니다.

```shell
./app db:seed roles --force
```

<a name="seeding-in-tests"></a>
<!-- ## Seeding in tests -->
## Seeding in tests

<!-- To run seeders inside your test suite (for a single test, or once for each copy of the test database), check out the [testing guide's section on seeding the database](testing.md#seeding-the-database). -->
테스트 하나 또는 테스트 데이터베이스 복사본마다 한 번 시더를 실행하려면 [testing guide's section on seeding the database](testing.md#seeding-the-database)를 참고하세요.
