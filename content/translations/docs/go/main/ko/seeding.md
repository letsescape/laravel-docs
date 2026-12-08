<!-- # Database: seeding -->
# Database: seeding

<!--
- [Introduction](#introduction)
- [Writing seeders](#writing-seeders)
    - [Writing many rows](#writing-many-rows)
    - [Calling other seeders](#calling-other-seeders)
    - [Seeders you can run again](#seeders-you-can-run-again)
- [Running seeders](#running-seeders)
    - [Seeding after migrating](#seeding-after-migrating)
    - [Choosing a connection](#choosing-a-connection)
    - [Forcing seeders to run in production](#forcing-seeders-to-run-in-production)
- [Seeding in tests](#seeding-in-tests)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Writing seeders](#writing-seeders)
    - [Writing many rows](#writing-many-rows)
    - [Calling other seeders](#calling-other-seeders)
    - [Seeders you can run again](#seeders-you-can-run-again)
- [Running seeders](#running-seeders)
    - [Seeding after migrating](#seeding-after-migrating)
    - [Choosing a connection](#choosing-a-connection)
    - [Forcing seeders to run in production](#forcing-seeders-to-run-in-production)
- [Seeding in tests](#seeding-in-tests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- A fresh database is empty, so a new teammate who clones your application has nothing to work with, and every page that lists products shows an empty state. Laravel lets you fill the database with seeders. For example, one seeder might create the roles your application expects, and another might add a catalog of products for you to browse while you develop. -->
새 데이터베이스는 비어 있으므로 애플리케이션을 복제한 새 팀원은 작업에 사용할 데이터가 없고, 제품 목록을 표시하는 모든 페이지는 빈 상태로 나타납니다. Laravel에서는 시더로 데이터베이스를 채울 수 있습니다. 예를 들어, 한 시더는 애플리케이션에 필요한 역할을 생성하고, 다른 시더는 개발 중에 살펴볼 제품 카탈로그를 추가할 수 있습니다.

<!-- A seeder is a named function that writes rows. Like [migrations](migrations.md), seeders are listed in one place, `database/seeders/seeders.go`, and the `db:seed` command runs them in the order of the list: -->
시더는 행을 쓰는 이름 있는 함수입니다. [migrations](migrations.md)과 마찬가지로 시더는 `database/seeders/seeders.go` 한 곳에 나열되며, `db:seed` 명령은 목록 순서대로 시더를 실행합니다:

```go
// database/seeders/seeders.go
package seeders

import laravel "github.com/laravel/go-framework"

var All = []laravel.Seeder{
	{Name: "roles", Run: roles},
	{Name: "products", Run: products},
}
```

<!-- New applications pass the list to Laravel in `bootstrap/app.go`: -->
새 애플리케이션은 `bootstrap/app.go`에서 Laravel에 목록을 전달합니다:

```go
return laravel.Options{
	// ...
	Migrations: migrations.All,
	Seeders:    seeders.All,
}
```

<!-- To run every seeder in the list, use the `db:seed` command: -->
목록의 모든 시더를 실행하려면 `db:seed` 명령을 사용하세요:

```shell
go run . db:seed
```

<a name="writing-seeders"></a>
<!-- ## Writing seeders -->
## Writing seeders

<!-- A seeder's `Run` function takes a context and returns an error. The context carries the seeding run's transaction, so every row you write with that context commits or rolls back with the rest of the run. You may write rows with [models](models.md), the [query builder](queries.md), or raw SQL. Give each seeder a file of its own in `database/seeders`. For example, this seeder creates the roles your application expects: -->
시더의 `Run` 함수는 컨텍스트를 받아 오류를 반환합니다. 이 컨텍스트에는 시딩 실행의 트랜잭션이 담겨 있으므로, 해당 컨텍스트로 쓰는 모든 행은 같은 실행의 나머지 작업과 함께 커밋되거나 롤백됩니다. [models](models.md), [query builder](queries.md) 또는 원시 SQL로 행을 쓸 수 있습니다. `database/seeders`에 각 시더의 개별 파일을 만드세요. 예를 들어, 이 시더는 애플리케이션에 필요한 역할을 생성합니다:

```go
// database/seeders/roles.go
package seeders

import (
	"context"

	"github.com/laravel/go-framework/db"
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

<!-- Then add the seeder to `All`, as `{Name: "roles", Run: roles}`. If you call a helper function of your own with `ctx`, the helper's writes join the run's transaction too. -->
그런 다음 시더를 `All`에 `{Name: "roles", Run: roles}` 형태로 추가하세요. 직접 만든 헬퍼 함수를 `ctx`로 호출하면 헬퍼의 쓰기 작업도 해당 실행의 트랜잭션에 참여합니다.

<!-- A seeder's `ctx` reaches the rest of your application, as a [console command's](console.md) does, so you may call `config.From(ctx)` or `storage.From(ctx)` in a seeder. -->
시더의 `ctx`는 [console command's](console.md)의 경우처럼 애플리케이션의 다른 부분에도 전달되므로, 시더에서 `config.From(ctx)` 또는 `storage.From(ctx)`를 호출할 수 있습니다.

<!-- When a seeder writes through the `model` package, Laravel runs the models' [hooks](models.md#hooks), so a slug that a `Creating` hook sets is set on seeded rows too. Laravel also dispatches model events, and a listener might send a welcome email to every seeded user. To write without events, pass the writes `event.Muted(ctx)`. For example, this seeder creates a user without dispatching events, and hashes the user's password with your application's [hasher](hashing.md), so the hash uses the rounds that `BCRYPT_ROUNDS` sets: -->
시더가 `model` 패키지를 통해 데이터를 쓰면 Laravel은 모델의 [hooks](models.md#hooks)을 실행하므로, `Creating` 훅에서 설정하는 슬러그는 시딩된 행에도 설정됩니다. Laravel은 모델 이벤트도 디스패치하며, 리스너가 시딩된 모든 사용자에게 환영 이메일을 보낼 수도 있습니다. 이벤트 없이 데이터를 쓰려면 쓰기 작업에 `event.Muted(ctx)`을 전달하세요. 예를 들어, 이 시더는 이벤트를 디스패치하지 않고 사용자를 생성하며 애플리케이션의 [hasher](hashing.md)으로 사용자 비밀번호를 해싱하므로, 해시에는 `BCRYPT_ROUNDS`에서 설정한 반복 횟수가 사용됩니다:

```go
// database/seeders/users.go
package seeders

import (
	"context"

	"github.com/laravel/go-framework/event"
	"github.com/laravel/go-framework/hash"
	"github.com/laravel/go-framework/model"

	"app/models"
)

func users(ctx context.Context) error {
	password, err := hash.Make(ctx, "password")
	if err != nil {
		return err
	}

	user := models.User{Name: "Taylor", Email: "taylor@laravel.com", Password: password}

	return model.Create(event.Muted(ctx), &user)
}
```

<a name="writing-many-rows"></a>
<!-- ### Writing many rows -->
### Writing many rows

<!-- Writing out fifty products by hand is tedious, so build them in a loop instead. For example, this seeder creates fifty products with the `Product` model from the [models guide](models.md#upserts), each with a random price: -->
상품 50개를 일일이 작성하는 것은 번거로우므로 루프에서 생성하세요. 예를 들어, 이 시더는 [models guide](models.md#upserts)의 `Product` 모델을 사용하여 각각 임의의 가격을 가진 상품 50개를 생성합니다:

```go
// database/seeders/products.go
package seeders

import (
	"context"
	"fmt"
	"math/rand/v2"

	"github.com/laravel/go-framework/model"

	"app/models"
)

func products(ctx context.Context) error {
	for i := range 50 {
		product := models.Product{
			SKU:   fmt.Sprintf("SKU-%03d", i+1),
			Name:  fmt.Sprintf("Product %d", i+1),
			Price: rand.Int64N(10_000) + 100,
		}
		if err := model.Create(ctx, &product); err != nil {
			return err
		}
	}

	return nil
}
```

<!-- If you'd like realistic values in each column, such as names and email addresses, use [model factories](factories.md#using-factories-in-seeders). A user factory also hashes the password once and reuses the hash for every user it creates. -->
각 열에 이름이나 이메일 주소 같은 현실적인 값을 넣으려면 [model factories](factories.md#using-factories-in-seeders)을 사용하세요. 사용자 팩토리는 비밀번호를 한 번만 해싱하고, 생성하는 모든 사용자에 대해 해당 해시를 재사용하기도 합니다.

<!-- `model.Create` runs one insert for each product. When you seed thousands of rows and don't need them back as models, build a slice and pass it to [`model.InsertMany`](models.md#creating-many-models), which writes many rows in each statement. `InsertMany` sets the timestamps, but runs no hooks and dispatches no events. -->
`model.Create`은 각 상품에 대해 삽입 작업을 한 번씩 실행합니다. 수천 개의 행을 시딩하면서 해당 행을 모델로 돌려받을 필요가 없다면, 슬라이스를 만들어 각 구문에서 여러 행을 쓰는 [`model.InsertMany`](models.md#creating-many-models)에 전달하세요. `InsertMany`는 타임스탬프를 설정하지만 훅을 실행하지 않고 이벤트도 디스패치하지 않습니다.

<a name="calling-other-seeders"></a>
<!-- ### Calling other seeders -->
### Calling other seeders

<!-- When a seeder needs rows that another seeder writes, you may run the other seeder first. For example, comments need posts to belong to. Call `laravel.CallSeeder` with your `ctx` and the other seeder's name. The other seeder's rows join the run's transaction: -->
시더에 다른 시더가 쓰는 행이 필요하면 다른 시더를 먼저 실행할 수 있습니다. 예를 들어, 댓글에는 해당 댓글이 속할 게시물이 필요합니다. `ctx`과 다른 시더의 이름을 전달하여 `laravel.CallSeeder`을 호출하세요. 다른 시더의 행도 해당 실행의 트랜잭션에 포함됩니다:

```go
// database/seeders/comments.go
package seeders

import (
	"context"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/db"
)

func comments(ctx context.Context) error {
	if err := laravel.CallSeeder(ctx, "posts"); err != nil {
		return err
	}

	var posts []int64
	if err := db.Table("posts").Pluck(ctx, "id", &posts); err != nil {
		return err
	}
	for _, post := range posts {
		if err := db.Table("comments").Insert(ctx, db.Values{"post_id": post, "body": "First!"}); err != nil {
			return err
		}
	}

	return nil
}
```

<!-- Each seeder runs at most once each time you seed, even when `All` lists the seeder and other seeders call it too. So `go run . db:seed comments` seeds the posts first, and `go run . db:seed` with `posts` and `comments` both in `All` still writes the posts only once. The seeder you call runs with the `ctx` you pass, so passing `event.Muted(ctx)` mutes that seeder's events too. -->
각 시더는 시딩할 때마다 최대 한 번만 실행되며, `All`에 나열되어 있고 다른 시더에서도 호출하는 경우에도 마찬가지입니다. 따라서 `go run . db:seed comments`은 게시물을 먼저 시딩하며, `All`에 `posts`과 `comments`이 모두 포함된 상태에서 `go run . db:seed`를 실행해도 게시물은 한 번만 기록됩니다. 호출한 시더는 전달받은 `ctx`으로 실행되므로, `event.Muted(ctx)`을 전달하면 해당 시더의 이벤트도 비활성화됩니다.

<!-- `CallSeeder` returns an error for a name that isn't one of your seeders. It needs a seeding run's `ctx`, so call it from a seeder, not from a command or a handler. -->
`CallSeeder`은 등록된 시더 중에 없는 이름에 대해 오류를 반환합니다. 시딩 실행의 `ctx`이 필요하므로 명령이나 핸들러가 아닌 시더에서 호출하세요.

<!-- When two seeders need similar rows with different values, such as two teams of different sizes, write a plain function that takes those values as arguments, and call the function from both seeders. -->
규모가 다른 두 팀처럼 두 시더에 값이 서로 다른 유사한 행이 필요하다면, 해당 값을 인수로 받는 일반 함수를 작성하고 두 시더에서 모두 호출하세요.

<a name="seeders-you-can-run-again"></a>
<!-- ### Seeders you can run again -->
### Seeders you can run again

<!-- Running the products seeder twice fails on the `sku` column's unique index, because the products already exist. During development, that's rarely a problem, because `migrate:fresh --seed` starts from an empty database. -->
products 시더를 두 번 실행하면 제품이 이미 존재하므로 `sku` 열의 고유 인덱스 때문에 실패합니다. 개발 중에는 `migrate:fresh --seed`가 빈 데이터베이스에서 시작하므로 이 문제가 발생해도 대개 큰 문제가 되지 않습니다.

<!-- A seeder you run in production, such as one that adds new roles, should be safe to run again. Find or create its rows with [`model.FirstOrCreate`](models.md#finding-or-creating-models), `model.UpdateOrCreate`, or `model.Upsert`, or insert them with `InsertOrIgnore`, as the `roles` seeder on this page does. Each of these functions needs a unique index on the columns that identify a row. -->
새 역할을 추가하는 시더처럼 프로덕션에서 실행하는 시더는 다시 실행해도 안전해야 합니다. [`model.FirstOrCreate`](models.md#finding-or-creating-models), `model.UpdateOrCreate` 또는 `model.Upsert`로 행을 찾거나 생성하거나, 이 페이지의 `roles` 시더처럼 `InsertOrIgnore`로 행을 삽입하세요. 이러한 각 함수에는 행을 식별하는 열에 고유 인덱스가 필요합니다.

<!-- Rows that your code needs before it can run, such as a setting it reads on every request, belong in a [migration](migrations.md) instead. A migration runs once on every database, as part of every deploy. -->
매 요청마다 읽는 설정처럼 코드가 실행되기 전에 필요한 행은 대신 [migration](migrations.md)에 포함해야 합니다. 마이그레이션은 매 배포 과정의 일부로 각 데이터베이스에서 한 번 실행됩니다.

<a name="running-seeders"></a>
<!-- ## Running seeders -->
## Running seeders

<!-- `db:seed` runs every seeder in `All`, in order. To run only one seeder, pass its name: -->
`db:seed`는 `All`의 모든 시더를 순서대로 실행합니다. 시더 하나만 실행하려면 이름을 전달하세요:

```shell
go run . db:seed
go run . db:seed roles
```

<!-- `db:seed` prints each seeder as it starts: -->
`db:seed`는 각 시더가 시작될 때 해당 시더를 출력합니다:

```text
◇ Seeding `roles`...
◇ Seeding `products`...
◆ Database seeded.
```

<!-- When you run one seeder alone, the seeders listed before it don't run, so the rows it needs, such as the users that posts belong to, must already exist. To make a seeder bring its own dependencies, call them with [`CallSeeder`](#calling-other-seeders). -->
시더 하나만 실행하면 그 앞에 나열된 시더는 실행되지 않으므로 게시물이 속한 사용자처럼 해당 시더에 필요한 행이 이미 존재해야 합니다. 시더가 자체 의존성을 준비하도록 하려면 [`CallSeeder`](#calling-other-seeders)로 해당 시더들을 호출하세요.

<!-- An installed [package](packages.md#seeders) may add seeders of its own, such as a billing package's plans. `db:seed` runs the package's seeders before yours, so your seeders may use their rows. -->
설치된 [package](packages.md#seeders)는 결제 패키지의 요금제처럼 자체 시더를 추가할 수 있습니다. `db:seed`는 사용자의 시더보다 패키지의 시더를 먼저 실행하므로 사용자의 시더에서 해당 행을 사용할 수 있습니다.

<!-- Every seeder in a run shares one transaction, so if one seeder fails, Laravel keeps nothing that any seeder wrote. Fix the seeder, and run `db:seed` again. On MySQL and MariaDB, a statement that changes a table, such as `truncate`, commits the transaction early, so the rows written before that statement stay. -->
한 번의 실행에 포함된 모든 시더는 하나의 트랜잭션을 공유하므로 시더 하나가 실패하면 Laravel은 어떤 시더가 기록한 내용도 유지하지 않습니다. 시더를 수정하고 `db:seed`를 다시 실행하세요. MySQL과 MariaDB에서는 `truncate`처럼 테이블을 변경하는 문이 트랜잭션을 조기에 커밋하므로 해당 문 이전에 기록된 행은 남습니다.

<a name="seeding-after-migrating"></a>
<!-- ### Seeding after migrating -->
### Seeding after migrating

<!-- To rebuild your development database and seed it in one step, pass `--seed` to `migrate:fresh`. `migrate` takes `--seed` too, and seeds the database after it runs the pending migrations: -->
개발 데이터베이스를 다시 구축하고 한 번에 시딩하려면 `migrate:fresh`에 `--seed`을 전달하세요. `migrate`도 `--seed`을 받아 대기 중인 마이그레이션을 실행한 후 데이터베이스를 시딩합니다:

```shell
go run . migrate:fresh --seed
```

<!-- To run one seeder instead of every seeder in `All`, such as the seeder that fills your posts, pass its name to `--seeder`. Laravel checks the name before it migrates, so a misspelled seeder doesn't leave you with an empty database: -->
`All`의 모든 시더 대신 게시글을 채우는 시더처럼 특정 시더 하나를 실행하려면 `--seeder`에 해당 이름을 전달하세요. Laravel은 마이그레이션 전에 이름을 확인하므로 시더 이름을 잘못 입력해도 데이터베이스가 빈 상태로 남지 않습니다:

```shell
go run . migrate:fresh --seeder posts
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Seeders write to the default database. To seed another [connection](database.md#using-more-than-one-database), such as a reporting database, pass its name to `--database`. The seeders' `ctx` then carries a transaction on that connection: -->
시더는 기본 데이터베이스에 데이터를 씁니다. 보고용 데이터베이스와 같은 다른 [connection](database.md#using-more-than-one-database)을 시딩하려면 `--database`에 해당 이름을 전달하세요. 그러면 시더의 `ctx`가 해당 연결의 트랜잭션을 포함하게 됩니다:

```shell
go run . db:seed --database reporting
```

<a name="forcing-seeders-to-run-in-production"></a>
<!-- ### Forcing seeders to run in production -->
### Forcing seeders to run in production

<!-- Seeding can change or replace data, so `db:seed` asks for confirmation in production, as `migrate` does. To seed without the prompt, such as in a deploy script, pass `--force`. On a server, run your compiled binary instead of `go run .`: -->
시딩은 데이터를 변경하거나 대체할 수 있으므로 `db:seed`은 `migrate`과 마찬가지로 프로덕션 환경에서 확인을 요청합니다. 배포 스크립트에서처럼 확인 메시지 없이 시딩하려면 `--force`을 전달하세요. 서버에서는 `go run .` 대신 컴파일된 바이너리를 실행하세요:

```shell
./app db:seed roles --force
```

<a name="seeding-in-tests"></a>
<!-- ## Seeding in tests -->
## Seeding in tests

<!-- A test that checks a page of products needs products in the database. The test client's `Seed` method runs your seeders by name in the test's transaction. With [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database), Laravel rolls back that transaction when the test ends, so the seeded rows disappear. With no names, `Seed` runs every seeder, as `db:seed` does: -->
상품 페이지를 확인하는 테스트에는 데이터베이스에 상품이 있어야 합니다. 테스트 클라이언트의 `Seed` 메서드는 테스트의 트랜잭션 내에서 이름으로 지정한 시더를 실행합니다. [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database)을 사용하면 Laravel이 테스트 종료 시 해당 트랜잭션을 롤백하므로 시딩된 행이 사라집니다. 이름을 지정하지 않으면 `Seed`는 `db:seed`과 마찬가지로 모든 시더를 실행합니다:

```go
// tests/feature/products_test.go
package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheCatalogListsTheProducts(t *testing.T) {
	client := tests.New(t)

	client.Seed("products").Get("/products").AssertOK()
	client.AssertDatabaseCount("products", 50)
}
```

<!-- When most of your tests need the same rows, such as your roles, you may seed each copy of the test database once, right after its migrations, with `laraveltest.SeedOnce("roles")`. To learn where to pass that option, check out the [testing guide's section on seeding the database](testing.md#seeding-the-database). -->
대부분의 테스트에 역할과 같은 동일한 행이 필요하다면 `laraveltest.SeedOnce("roles")`을 사용해 각 테스트 데이터베이스 복사본의 마이그레이션 직후에 한 번씩 시딩할 수 있습니다. 해당 옵션을 어디에 전달하는지 알아보려면 [testing guide's section on seeding the database](testing.md#seeding-the-database)을 참고하세요.
