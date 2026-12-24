<!-- # Database: Model Factories -->
# Database: Model Factories

- [Introduction](#introduction)
- [Defining factories](#defining-factories)
    - [Where factories live](#where-factories-live)
    - [Parents in a factory](#parents-in-a-factory)
    - [Factory states](#factory-states)
- [Creating models with factories](#creating-models-with-factories)
    - [Using factories in seeders](#using-factories-in-seeders)
    - [Overriding columns](#overriding-columns)
    - [Making models without saving them](#making-models-without-saving-them)
    - [Sequences](#sequences)
- [Factory relationships](#factory-relationships)
    - [Has one and has many](#has-one-and-has-many)
    - [Belongs to](#belongs-to)
    - [Belongs to many](#belongs-to-many)
    - [Recycling models](#recycling-models)
- [After creating callbacks](#after-creating-callbacks)
- [Inserting many rows](#inserting-many-rows)
- [Fake data](#fake-data)
    - [Unique values](#unique-values)
    - [Passwords](#passwords)
    - [Repeatable values](#repeatable-values)
- [Testing with factories](#testing-with-factories)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When you test your application or seed your database, you often need realistic rows to work with, such as a user and a post for an authorization test or fifty users for a local demo. Writing out every column in every test adds boilerplate, and when you add a required column, every one of those tests breaks. -->
애플리케이션을 테스트하거나 데이터베이스를 시딩할 때는 권한 테스트용 사용자와 게시글, 로컬 데모용 사용자 50명처럼 실제와 비슷한 데이터가 자주 필요합니다. 테스트마다 모든 컬럼을 작성하면 반복 코드가 늘어나고, 필수 컬럼을 추가할 때 해당 테스트가 모두 실패합니다.

<!-- Model factories give each model a sensible default for each column, so your tests and seeders only set the columns they care about. In a test, you create models through the test client: -->
모델 팩토리는 각 모델의 컬럼에 적절한 기본값을 제공합니다. 테스트와 시더는 필요한 컬럼만 설정하면 됩니다. 테스트에서는 테스트 클라이언트로 모델을 만듭니다.

```go
user := client.Create(factories.User)
posts := client.CreateMany(3, factories.Post.For(user))
```

<!-- `For(user)` gives all three posts to the same user. If a post belongs to a user as both an author and an editor, choose the relationship by name, as in `factories.Post.For(user, "author")`. -->
`For(user)`은 세 게시물을 모두 같은 사용자에게 연결합니다. 게시물이 작성자와 편집자로서 모두 사용자에게 속하는 경우, `factories.Post.For(user, "author")`처럼 이름으로 연관관계를 선택합니다.

<!-- New applications include a factory for the `User` model in `database/factories/user.go`: -->
새 애플리케이션에는 `database/factories/user.go`에 `User` 모델의 팩토리가 포함됩니다.

```go
// database/factories/user.go
package factories

import (
	"go.laravel.com/factory"

	"app/models"
)

// User makes a verified user whose password is "password".
var User = factory.New(func(fake *factory.Faker) models.User {
	return models.User{
		Name:            fake.Name(),
		Email:           fake.Unique().Email(),
		EmailVerifiedAt: new(fake.Now()),
		Password:        fake.Password(),
	}
})

// Unverified makes the user's email address unverified.
func Unverified(_ *factory.Faker, user *models.User) {
	user.EmailVerifiedAt = nil
}
```

<!-- `factory.New` takes the factory's definition, a function that receives a `*factory.Faker` for generating [fake data](#fake-data) and returns the model with its default values. It returns a `*factory.Factory[models.User]`, which you keep in a package variable. `Unverified` is a reusable [state](#factory-states), a plain function that changes a model the factory built. You don't register factories or states anywhere. -->
`factory.New`는 팩토리 정의 함수를 받습니다. 이 함수는 [fake data](#fake-data)를 만드는 `*factory.Faker`를 받아 기본값을 채운 모델을 반환합니다. 반환된 `*factory.Factory[models.User]`는 패키지 변수에 저장합니다. `Unverified`는 팩토리가 만든 모델을 변경하는 일반 함수이며 재사용 가능한 [state](#factory-states)입니다. 팩토리와 상태를 별도로 등록할 필요는 없습니다.

<!-- Factories insert their models with [`model.Create`](models.md#creating-models), so [hooks](models.md#hooks), [events](models.md#events), timestamps, and database defaults behave as they do in a handler. Each `Create` or `CreateMany` call runs in a single transaction, so a model, its parents, and its children commit or roll back together. -->
팩토리는 [`model.Create`](models.md#creating-models)로 모델을 삽입하므로 [hooks](models.md#hooks), [events](models.md#events), 타임스탬프, 데이터베이스 기본값이 핸들러에서와 같이 동작합니다. 각 `Create` 또는 `CreateMany` 호출은 하나의 트랜잭션에서 실행되므로 모델과 부모, 자식이 함께 커밋되거나 롤백됩니다.

<a name="defining-factories"></a>
<!-- ## Defining factories -->
## Defining factories

<a name="where-factories-live"></a>
<!-- ### Where factories live -->
### Where factories live

<!-- Keep each model's factory and its states in `database/factories`, in a file named for the model (for example, `database/factories/post.go`). Every file in the directory belongs to the `factories` package, so tests and seeders import `app/database/factories` once and reach each factory by name, like `factories.Post`. -->
각 모델의 팩토리와 상태는 `database/factories`에 모델 이름을 딴 파일(예: `database/factories/post.go`)로 보관하세요. 이 디렉터리의 모든 파일은 `factories` 패키지에 속하므로, 테스트와 시더에서는 `app/database/factories`를 한 번만 임포트하고 `factories.Post`처럼 이름으로 각 팩토리에 접근할 수 있습니다.

<!-- A definition sets each column that has no default in the database. Leave out the ID and the timestamps, which the database and `model.Create` fill in, and any column you've tagged `db:",default"`. When you add a required column to a model, add it to the model's factory too, so the tests that use the factory keep passing. -->
정의에서는 데이터베이스에 기본값이 없는 각 컬럼을 설정합니다. 데이터베이스와 `model.Create`가 채우는 ID와 타임스탬프, 그리고 `db:",default"` 태그를 지정한 컬럼은 제외하세요. 모델에 필수 컬럼을 추가할 때는 해당 모델의 팩토리에도 추가하여, 팩토리를 사용하는 테스트가 계속 통과하도록 하세요.

<a name="parents-in-a-factory"></a>
<!-- ### Parents in a factory -->
### Parents in a factory

<!-- A post belongs to a user, so a post's factory needs a user for each post it creates. For example, here's a factory for a `Post` model like the one in the [model relationships guide](model-relationships.md#belongs-to), which has a `UserID` column, a `PublishedAt` column that may be NULL, and a `User` field tagged `model:"belongs_to"`. Ending the factory with `For(User)` gives each post a user of its own: -->
게시물은 사용자에게 속하므로 게시물 팩토리는 생성하는 각 게시물에 사용자가 필요합니다. 예를 들어 다음은 [model relationships guide](model-relationships.md#belongs-to)에 있는 것과 같은 `Post` 모델의 팩토리입니다. 이 모델에는 `UserID` 컬럼, NULL일 수 있는 `PublishedAt` 컬럼, `model:"belongs_to"` 태그가 지정된 `User` 필드가 있습니다. 팩토리를 `For(User)`로 끝내면 각 게시물에 별도의 사용자가 연결됩니다:

```go
// database/factories/post.go
package factories

import (
	"go.laravel.com/factory"

	"app/models"
)

// Post makes a draft post, with a user of its own.
var Post = factory.New(func(fake *factory.Faker) models.Post {
	return models.Post{Title: fake.Sentence()}
}).For(User)
```

<!-- Before the factory inserts each post, it creates a user with the `User` factory in the same transaction, sets the post's `user_id`, and puts the user in the post's `User` field. Whenever a caller supplies a user itself, through a later [`For`](#belongs-to), [`Has`](#has-one-and-has-many), or a state that sets `UserID`, Laravel skips the `User` factory completely. -->
팩토리는 각 게시글을 삽입하기 전에 같은 트랜잭션에서 `User` 팩토리로 사용자를 만들고, 게시글의 `user_id`를 설정한 뒤 `User` 필드에 사용자를 넣습니다. 호출자가 나중에 [`For`](#belongs-to), [`Has`](#has-one-and-has-many), 또는 `UserID`를 설정하는 상태로 사용자를 제공하면 Laravel은 `User` 팩토리를 완전히 건너뜁니다.

<!-- [`morph_to`](model-relationships.md#polymorphic-relationships) relationships also accept a factory, so a comment's factory may end with `For(Post)`, while a test that calls `For(video)` attaches the comment to a video instead. -->
[`morph_to`](model-relationships.md#polymorphic-relationships) 연관관계도 팩토리를 허용하므로 댓글 팩토리를 `For(Post)`로 끝낼 수 있으며, `For(video)`를 호출하는 테스트에서는 대신 댓글을 동영상에 연결합니다.

<a name="factory-states"></a>
<!-- ### Factory states -->
### Factory states

<!-- Factory states let you define reusable changes to a model's default values, like a published post or a user who hasn't verified their email address. Write each state as a function that takes the faker and a pointer to the model and sets the columns it changes: -->
팩토리 상태를 사용하면 게시된 게시물이나 이메일 주소를 인증하지 않은 사용자처럼 모델의 기본값에 적용할 재사용 가능한 변경 사항을 정의할 수 있습니다. 각 상태는 faker와 모델 포인터를 받아 변경할 컬럼을 설정하는 함수로 작성하세요:

```go
// database/factories/post.go
func Published(fake *factory.Faker, post *models.Post) {
	post.PublishedAt = new(fake.Now().AddDate(0, 0, -1))
}

func Scheduled(fake *factory.Faker, post *models.Post) {
	post.PublishedAt = new(fake.Future(7 * 24 * time.Hour))
}
```

<!-- To apply states, pass them to the factory's `State` method. States run after the definition in the order you pass them, so when two states set the same column, the later state's value wins: -->
상태를 적용하려면 팩토리의 `State` 메서드에 전달합니다. 상태는 정의 이후 전달한 순서대로 실행되므로 둘이 같은 컬럼을 설정하면 나중 상태의 값이 적용됩니다.

```go
post := client.Create(factories.Post.State(factories.Published))
```

<!-- If a state needs a value from the caller (like a post's title), write a function that takes the value and returns the state: -->
상태에 호출자가 제공하는 값(예: 게시물 제목)이 필요하다면, 해당 값을 받아 상태를 반환하는 함수를 작성하세요:

```go
// database/factories/post.go
func Titled(title string) func(*factory.Faker, *models.Post) {
	return func(_ *factory.Faker, post *models.Post) {
		post.Title = title
	}
}
```

<!-- Then pass the returned state to `State` as you would any other: `factories.Post.State(factories.Titled("Hello"))`. -->
그런 다음 다른 상태와 마찬가지로 반환된 상태를 `State`에 전달하세요: `factories.Post.State(factories.Titled("Hello"))`.

<!-- A factory's methods return a new factory and leave the factory you call them on unchanged. If several tests use the same variation, you may call `State` once and keep the new factory in a variable: -->
팩토리의 메서드는 새 팩토리를 반환하며, 메서드를 호출한 원래 팩토리는 변경하지 않습니다. 여러 테스트에서 동일한 변형을 사용한다면, `State`를 한 번 호출하고 새 팩토리를 변수에 저장해 둘 수 있습니다:

```go
// database/factories/post.go
var PublishedPost = Post.State(Published)
```

<!--
> [!NOTE]
> A state that sets a time should read it from `fake.Now()`, `fake.Past`, or `fake.Future` rather than from `time.Now()`. The faker counts from your application's clock, so in a test that [travels in time](testing.md#time-travel), `Published` still dates the post a day before the test's time.
-->
> [!NOTE]
> 시간을 설정하는 상태는 `time.Now()` 대신 `fake.Now()`, `fake.Past` 또는 `fake.Future`에서 시간을 읽어야 합니다. faker는 애플리케이션의 시계를 기준으로 시간을 계산하므로, [travels in time](testing.md#time-travel)하는 테스트에서도 `Published`는 게시물의 날짜를 테스트 시각보다 하루 전으로 설정합니다.

<a name="creating-models-with-factories"></a>
<!-- ## Creating models with factories -->
## Creating models with factories

<!-- In a test, create models with the test client's `Create` and `CreateMany` methods. `Create` inserts a single model and returns it as the database stored it, with its ID, timestamps, and defaults. `CreateMany` inserts the number of models you ask for and returns a slice: -->
테스트에서는 테스트 클라이언트의 `Create`와 `CreateMany`로 모델을 만듭니다. `Create`는 모델 하나를 삽입하고 ID, 타임스탬프, 기본값을 포함한 데이터베이스 저장 결과를 반환합니다. `CreateMany`는 요청한 수만큼 삽입하고 슬라이스를 반환합니다.

```go
user := client.Create(factories.User)

users := client.CreateMany(3, factories.User.State(factories.Unverified))
```

<!-- Both methods insert through the client's database, so with [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database), the rows disappear when the test ends. Both also fail the test when an insert fails, so you don't check an error. `CreateMany` creates all of its models in one transaction, so when one insert fails, none of the models stay. -->
두 메서드 모두 클라이언트의 데이터베이스를 사용하므로 [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database)를 적용하면 테스트 종료 시 행이 사라집니다. 삽입 실패 시 테스트도 실패하므로 오류를 직접 확인할 필요가 없습니다. `CreateMany`는 모든 모델을 한 트랜잭션에서 만들므로 하나라도 삽입에 실패하면 어떤 모델도 남지 않습니다.

<a name="using-factories-in-seeders"></a>
<!-- ### Using factories in seeders -->
### Using factories in seeders

<!-- A [seeder](seeding.md) has no test client, so it calls the factory's own `Create`, `CreateMany`, and `InsertMany` methods, which take a `context.Context` and return an error. The methods write through that context, so the rows join the seeder's transaction. For example, this seeder creates ten users with three posts each: -->
[seeder](seeding.md)에는 테스트 클라이언트가 없으므로 팩토리 자체의 `Create`, `CreateMany`, `InsertMany`를 호출합니다. 이 메서드는 `context.Context`를 받고 오류를 반환합니다. 해당 컨텍스트로 쓰므로 시더 트랜잭션에 포함됩니다. 다음 시더는 사용자 10명과 각 사용자의 게시글 3개를 만듭니다.

```go
// database/seeders/users.go
package seeders

import (
	"context"

	"app/database/factories"
)

func users(ctx context.Context) error {
	_, err := factories.User.Has(3, factories.Post).CreateMany(ctx, 10)

	return err
}
```

<!-- Every factory in one `db:seed` run shares the run's faker, so the faker's [unique values](#unique-values) don't repeat across seeders, and it hashes the [password](#passwords) only once. -->
한 번의 `db:seed` 실행에서 모든 팩토리는 같은 faker를 공유합니다. 따라서 시더 사이에서 [unique values](#unique-values)가 반복되지 않고 [password](#passwords)는 한 번만 해시합니다.

<!--
> [!NOTE]
> Factories dispatch [model events](models.md#events) for every model they create, so a listener might send a welcome email to each seeded user. To seed without events, pass `event.Muted(ctx)` in place of `ctx`.
-->
> [!NOTE]
> 팩토리는 생성하는 모든 모델에 대해 [model events](models.md#events)를 디스패치하므로, 리스너가 시딩된 각 사용자에게 환영 이메일을 보낼 수 있습니다. 이벤트 없이 시딩하려면 `ctx` 대신 `event.Muted(ctx)`를 전달하세요.

<a name="overriding-columns"></a>
<!-- ### Overriding columns -->
### Overriding columns

<!-- To set specific columns for one call (for example, a user's name that a test checks on their profile page), pass a function literal after the factory. The function receives the model after the factory's states have run, and the compiler checks each field's name and type: -->
한 번의 호출에서 특정 컬럼을 설정하려면(예를 들어 테스트에서 프로필 페이지에 표시되는 사용자 이름을 확인하는 경우), 팩토리 뒤에 함수 리터럴을 전달하세요. 이 함수는 팩토리의 상태가 적용된 후 모델을 전달받으며, 컴파일러가 각 필드의 이름과 타입을 검사합니다:

```go
taylor := client.Create(factories.User, func(u *models.User) {
	u.Name = "Taylor"
	u.Email = "taylor@laravel.com"
})
```

<!-- You may combine overrides with [`Has`](#has-one-and-has-many) to create related models at the same time: -->
재정의를 [`Has`](#has-one-and-has-many)와 조합하여 관련 모델을 함께 만들 수 있습니다.

```go
user := client.Create(factories.User.Has(3, factories.Post), func(u *models.User) {
	u.Name = "Taylor"
})
```

<!-- An override passed to `CreateMany` applies to every model it creates. To give each model a different value, use a [sequence](#sequences) instead. -->
`CreateMany`에 전달한 재정의는 생성하는 모든 모델에 적용됩니다. 모델마다 다른 값을 주려면 [sequence](#sequences)를 사용하세요.

<a name="making-models-without-saving-them"></a>
<!-- ### Making models without saving them -->
### Making models without saving them

<!-- Some code takes a model but never reads the database, such as a [policy](authorization.md) or a function that formats a user's name. For that code, `Make` builds the model with the definition and states but doesn't insert it, so its ID is zero: -->
[policy](authorization.md)나 사용자 이름을 표시하는 함수처럼 모델을 받아도 데이터베이스를 읽지 않는 코드가 있습니다. 이때 `Make`는 정의와 상태로 모델을 구성하지만 삽입하지 않으므로 ID는 0입니다.

```go
post := client.Make(factories.Post.State(factories.Published))
```

<!-- `Make` creates no parents, so the post above has no user unless you pass `For` a user that already exists. -->
`Make`는 부모를 만들지 않으므로 `For`에 기존 사용자를 전달하지 않으면 위 게시글에는 사용자가 없습니다.

<a name="sequences"></a>
<!-- ### Sequences -->
### Sequences

<!-- Use `Sequence` when a column should vary from one created model to the next. The function receives the faker, each model, and the model's zero-based index in the call. For example, this creates ten users with every second user unverified: -->
만드는 모델마다 컬럼 값이 달라야 하면 `Sequence`를 사용합니다. 함수는 faker, 각 모델, 해당 호출에서 0부터 시작하는 모델 인덱스를 받습니다. 다음은 사용자 10명을 만들면서 두 번째 사용자마다 미확인 상태로 설정합니다.

```go
users := client.CreateMany(10, factories.User.Sequence(func(_ *factory.Faker, user *models.User, i int) {
	if i%2 == 1 {
		user.EmailVerifiedAt = nil
	}
}))
```

<a name="factory-relationships"></a>
<!-- ## Factory relationships -->
## Factory relationships

<!-- Most tests need related rows, like a user with a few posts or a post with tags. `For`, `Has`, `HasOne`, and `HasWith` infer the relationship from the model or factory you pass. If several relationships match, Laravel panics and lists their names. Pass the relationship's name in snake case as the last argument to choose one. -->
대부분의 테스트에는 게시물이 몇 개 있는 사용자나 태그가 있는 게시물처럼 연관된 행이 필요합니다. `For`, `Has`, `HasOne`, `HasWith`은 전달된 모델이나 팩토리에서 연관관계를 추론합니다. 일치하는 연관관계가 여러 개라면 Laravel은 패닉을 발생시키고 해당 연관관계의 이름을 나열합니다. 하나를 선택하려면 연관관계 이름을 스네이크 케이스로 마지막 인수에 전달합니다.

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- Use `Has` to create related child models for each model. Pass the number of children and their factory. For example, `factories.User.Has(3, factories.Post, "posts")` creates three posts per user. If only one writable relationship holds posts, you may omit the name: -->
`Has`를 사용하여 각 모델에 연관된 자식 모델을 생성합니다. 자식의 수와 팩토리를 전달합니다. 예를 들어 `factories.User.Has(3, factories.Post, "posts")`은 사용자마다 게시물 세 개를 생성합니다. 게시물을 담는 쓰기 가능한 연관관계가 하나뿐이라면 이름을 생략할 수 있습니다:

```go
user := client.Create(factories.User.Has(3, factories.Post.State(factories.Published)))

fmt.Println(len(user.Posts)) // 3
```

<!-- Laravel sets each child's foreign key to the new parent's ID, so the post factory's own `For(User)` doesn't create another user. The returned models hold the relationships that the factory wrote, so `user.Posts` holds the three posts and each post's `User` holds the new user without extra queries. Children created through a `morph_one` or `morph_many` relationship get their type column and their `morph_to` field set too. You may nest `Has` calls to build multi-level trees: -->
Laravel은 각 자식의 외래 키를 새 부모의 ID로 설정하므로 게시물 팩토리 자체의 `For(User)`은 다른 사용자를 생성하지 않습니다. 반환된 모델에는 팩토리가 기록한 연관관계가 담겨 있으므로 `user.Posts`에는 세 게시물이, 각 게시물의 `User`에는 추가 쿼리 없이 새 사용자가 담깁니다. `morph_one` 또는 `morph_many` 연관관계를 통해 생성된 자식은 타입 컬럼과 `morph_to` 필드도 설정됩니다. `Has` 호출을 중첩하여 여러 계층의 트리를 구성할 수 있습니다:

```go
users := client.CreateMany(5, factories.User.Has(
	3, factories.Post.Has(2, factories.Comment),
))
```

<!-- This creates 5 users, 15 posts, and 30 comments in one transaction. -->
이렇게 하면 하나의 트랜잭션에서 사용자 5명, 게시물 15개, 댓글 30개가 생성됩니다.

<!-- To create a single profile through a `has_one` relationship, use `HasOne`. You may name the relationship explicitly, as in `factories.User.HasOne(factories.Profile, "profile")`, or let Laravel infer it: -->
`has_one` 연관관계를 통해 프로필 하나를 생성하려면 `HasOne`을 사용합니다. `factories.User.HasOne(factories.Profile, "profile")`처럼 연관관계의 이름을 명시하거나 Laravel이 추론하도록 할 수 있습니다:

```go
user := client.Create(factories.User.HasOne(factories.Profile))
```

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- Use `For` to give created models a parent through a `belongs_to` relationship. `For` accepts either a model that exists or another factory: -->
`belongs_to` 연관관계로 생성 모델에 부모를 지정하려면 `For`를 사용합니다. `For`는 기존 모델이나 다른 팩토리를 받습니다.

```go
user := client.Create(factories.User)

posts := client.CreateMany(3, factories.Post.For(user))

posts = client.CreateMany(3, factories.Post.For(factories.User.State(factories.Unverified)))
```

<!-- The first call gives all three posts to `user`. The second call creates an unverified user for each post. In both calls, the `For(User)` in the `Post` factory doesn't run, because a later `For` on the same relationship replaces it. To give several models one new parent, create the parent first and pass the model, as the first call does. -->
첫 번째 호출은 세 게시물을 모두 `user`에 연결합니다. 두 번째 호출은 각 게시물에 대해 인증되지 않은 사용자를 생성합니다. 두 호출 모두에서 `Post` 팩토리의 `For(User)`은 실행되지 않습니다. 나중에 같은 연관관계에 적용된 `For`이 이를 대체하기 때문입니다. 여러 모델에 새 부모 하나를 연결하려면 첫 번째 호출처럼 부모를 먼저 생성하고 해당 모델을 전달합니다.

<!-- `For` also accepts a [`morph_to`](model-relationships.md#polymorphic-relationships) relationship, with a model or a factory of any model that implements the relationship's interface. `For` sets the type column along with the key: -->
`For`는 [`morph_to`](model-relationships.md#polymorphic-relationships)도 받습니다. 연관관계 인터페이스를 구현한 모델이나 그 팩토리를 전달할 수 있습니다. `For`는 키와 함께 타입 컬럼도 설정합니다.

```go
video := client.Create(factories.Video)

comments := client.CreateMany(3, factories.Comment.For(video))

comments = client.CreateMany(3, factories.Comment.For(factories.Post))
```

<!-- The first call puts all three comments on `video`, and the second creates a post for each comment. `For` panics when you pass it a model whose ID is zero, since a model that doesn't exist yet can't be a parent. Create the model first, or pass its factory. -->
첫 호출은 댓글 3개를 모두 `video`에 연결하며, 두 번째 호출은 댓글마다 게시글을 만듭니다. 아직 존재하지 않는 모델은 부모가 될 수 없으므로 ID가 0인 모델을 `For`에 전달하면 패닉이 발생합니다. 모델을 먼저 만들거나 팩토리를 전달하세요.

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- Through a `belongs_to_many` relationship, `Has` creates new related models and links each one with a join row. To link models that already exist, pass them to `Attach`: -->
`belongs_to_many` 연관관계를 통해 `Has`는 새로운 관련 모델을 생성하고 각각을 조인 행으로 연결합니다. 이미 존재하는 모델을 연결하려면 `Attach`에 전달합니다:

```go
post := client.Create(factories.Post.Has(3, factories.Tag))

tags := client.CreateMany(3, factories.Tag)

posts := client.CreateMany(5, factories.Post.Attach(tags...))
```

<!-- The second call links the same three tags to every one of the five posts, and each returned post holds its tags. If you have IDs or several relationships hold tags, name the relationship with `factories.Post.AttachTo("tags", ids...)` or `factories.Post.AttachTo("tags", tags...)`. -->
두 번째 호출은 동일한 세 태그를 다섯 게시물 각각에 연결하며, 반환된 각 게시물은 해당 태그를 보유합니다. ID가 있거나 여러 연관관계가 태그를 보유하는 경우 `factories.Post.AttachTo("tags", ids...)` 또는 `factories.Post.AttachTo("tags", tags...)`로 연관관계의 이름을 지정합니다.

<!-- To set extra columns on the join table, like whether a tag is pinned to the post, use `HasWith`, which takes a function that returns each join row's values by the related model's zero-based index. In this example, the first tag is pinned and the second isn't: -->
태그가 게시물에 고정되어 있는지 여부와 같이 조인 테이블에 추가 컬럼을 설정하려면 `HasWith`를 사용합니다. 이 메서드는 관련 모델의 0부터 시작하는 인덱스에 따라 각 조인 행의 값을 반환하는 함수를 받습니다. 이 예제에서는 첫 번째 태그는 고정되고 두 번째 태그는 고정되지 않습니다:

```go
pinned := func(i int) db.Values {
	return db.Values{"pinned": i == 0}
}

post := client.Create(factories.Post.HasWith(2, factories.Tag, pinned))
```

<!-- If the post has several join tables for tags, pass the relationship name after the callback, as in `factories.Post.HasWith(2, factories.Tag, pinned, "tags")`. -->
게시물에 태그를 위한 조인 테이블이 여러 개 있다면 `factories.Post.HasWith(2, factories.Tag, pinned, "tags")`와 같이 콜백 뒤에 연관관계 이름을 전달합니다.

<!-- To set join row columns for existing tags, pass `AttachWith` a map from each tag to its values. As with [`model.AttachWith`](model-relationships.md#writing-join-row-columns), pass the name last if you use IDs as keys: -->
기존 태그의 조인 행 컬럼을 설정하려면 각 태그를 해당 값에 매핑하는 맵을 `AttachWith`에 전달합니다. [`model.AttachWith`](model-relationships.md#writing-join-row-columns)와 마찬가지로 ID를 키로 사용하는 경우 이름을 마지막에 전달합니다:

```go
posts := client.CreateMany(5, factories.Post.AttachWith(map[*models.Tag]db.Values{
	&tags[0]: {"pinned": true},
	&tags[1]: {"pinned": false},
}))
```

<!-- `Has` and `Attach` also work across [`morph_to_many` and `morphed_by_many`](model-relationships.md#many-to-many-polymorphic-relationships) relationships, and set the type column on each join row. -->
`Has`와 `Attach`는 [`morph_to_many` and `morphed_by_many`](model-relationships.md#many-to-many-polymorphic-relationships)에서도 동작하며 각 조인 행의 타입 컬럼을 설정합니다.

<a name="recycling-models"></a>
<!-- ### Recycling models -->
### Recycling models

<!-- When a comment belongs to both a user and a post, and the post also belongs to a user, creating a comment with its factory would normally create two separate users. `Recycle` hands an existing model to every `For` in the create, including the parents' own factories, wherever that `For` would otherwise create a model of the same type: -->
댓글이 사용자와 게시글에 속하고 게시글도 사용자에 속하면 댓글 팩토리는 보통 서로 다른 사용자 두 명을 만듭니다. `Recycle`은 부모 팩토리를 포함하여 생성 과정의 모든 `For` 에 기존 모델을 전달합니다. 해당 `For`가 같은 타입의 모델을 만들려는 경우에 적용됩니다.

```go
user := client.Create(factories.User)

comments := client.CreateMany(3, factories.Comment.Recycle(user))
```

<!-- Every comment and every post now belongs to `user`. `Recycle` also reaches factories you pass to `For`, so `factories.Comment.For(factories.PublishedPost).Recycle(user)` creates a published post by `user` for each comment. You may also pass `Recycle` a slice (like `users`) to pick one of its models at random for each parent. -->
이제 모든 댓글과 게시물은 `user`에 속합니다. `Recycle`는 `For`에 전달하는 팩토리에도 적용되므로, `factories.Comment.For(factories.PublishedPost).Recycle(user)`는 각 댓글에 대해 `user`가 작성한 게시된 게시물을 생성합니다. 또한 각 부모에 대해 모델 중 하나를 무작위로 선택하도록 `Recycle`에 슬라이스(예: `users`)를 전달할 수도 있습니다.

<a name="after-creating-callbacks"></a>
<!-- ## After creating callbacks -->
## After creating callbacks

<!-- When creating a model requires work beyond its columns and direct relationships, use `AfterCreating` to run a function with each created model inside the create's transaction. For example, the `Admin` factory below finds or creates a shared `admin` role and links it to every user it creates: -->
모델 생성에 컬럼과 직접 연관관계 외의 작업이 필요하면 `AfterCreating`으로 생성 트랜잭션 안에서 각 모델에 대한 함수를 실행합니다. 다음 `Admin` 팩토리는 공통 `admin` 역할을 찾거나 만들고 생성하는 모든 사용자에 연결합니다.

```go
// database/factories/user.go
var Admin = User.AfterCreating(func(ctx context.Context, user *models.User) error {
	role, _, err := model.FirstOrCreate[models.Role](ctx, db.Values{"name": "admin"}, nil)
	if err != nil {
		return err
	}

	return model.Attach(ctx, user, role)
})
```

<!-- The function receives each model with the relationships that the factory wrote with `Has` already loaded. Write with the function's `ctx`, so the work joins the create's transaction. If the function returns an error, the entire create rolls back and the caller gets the error. -->
함수는 팩토리가 `Has`로 작성한 연관관계가 로드된 각 모델을 받습니다. 함수의 `ctx`로 쓰면 생성 트랜잭션에 포함됩니다. 함수가 오류를 반환하면 전체 생성이 롤백되고 호출자가 오류를 받습니다.

<a name="inserting-many-rows"></a>
<!-- ## Inserting many rows -->
## Inserting many rows

<!-- When seeding thousands of rows that you don't need back as models, call `InsertMany` instead of `CreateMany`. It writes the rows with batched multi-row inserts and returns only an error. For example, this [seeder](#using-factories-in-seeders) spreads ten thousand comments over ten users and fifty posts: -->
수천 행을 시딩하며 결과 모델이 필요하지 않다면 `CreateMany` 대신 `InsertMany`를 호출합니다. 여러 행을 배치로 삽입하고 오류만 반환합니다. 다음 [seeder](#using-factories-in-seeders)는 사용자 10명과 게시글 50개에 댓글 1만 개를 분산하여 만듭니다.

```go
func comments(ctx context.Context) error {
	users, err := factories.User.CreateMany(ctx, 10)
	if err != nil {
		return err
	}

	posts, err := factories.Post.Recycle(users).CreateMany(ctx, 50)
	if err != nil {
		return err
	}

	return factories.Comment.Recycle(users, posts).InsertMany(ctx, 10_000)
}
```

<!-- `InsertMany` sets timestamps, but skips hooks, events, and `AfterCreating` callbacks. Because it can't create related models, give the factory parents that exist, with `Recycle`, a model passed to `For`, or a state that sets the foreign key. Otherwise, `InsertMany` returns an error before it writes any rows. In a test, `client.InsertMany` writes the rows the same way and fails the test on an error. -->
`InsertMany`는 타임스탬프를 설정하지만 훅, 이벤트, `AfterCreating` 콜백은 건너뜁니다. 관련 모델을 만들 수 없으므로 `Recycle`, 모델을 전달한 `For`, 외래 키를 설정하는 상태로 기존 부모를 제공하세요. 그렇지 않으면 `InsertMany`는 행을 쓰기 전에 오류를 반환합니다. 테스트에서 `client.InsertMany`도 같은 방식으로 행을 쓰며 오류가 발생하면 테스트를 실패시킵니다.

<a name="fake-data"></a>
<!-- ## Fake data -->
## Fake data

<!-- Factory definitions, states, and sequences receive a `*factory.Faker`, which generates realistic random values on every run: -->
팩토리 정의, 상태, 시퀀스는 실행할 때마다 실제와 비슷한 무작위 값을 생성하는 `*factory.Faker`를 받습니다.

<!--
| Method | Returns |
| --- | --- |
| `Name()`, `FirstName()`, `LastName()`, `UserName()` | A person's name, or part of one |
| `Email()` | An address at `example.com`, `example.org`, or `example.net`, which can't receive mail |
| `Word()`, `Words(5)`, `Slug()`, `Sentence()`, `Paragraph()`, `Paragraphs(3)` | Lorem ipsum text, and three words joined by hyphens for a slug |
| `Number(1, 100)`, `Decimal(1, 999, 2)`, `Float(0, 5)` | An `int`, a `numeric.Decimal` with two digits after its point, or a `float64` in the range |
| `Boolean(25)` | `true` 25% of the time |
| `Pick("draft", "review", "live")` | One of the values |
| `Past(30 * 24 * time.Hour)`, `Future(7 * 24 * time.Hour)`, `Between(start, end)` | A `time.Time` before or after the application's time, or between two times |
| `PastDate(30 * 24 * time.Hour)`, `FutureDate(365 * 24 * time.Hour)`, `DateBetween(start, end)` | A `date.Date` before or after today, or between two calendar dates |
| `Company()`, `StreetAddress()`, `City()`, `State()`, `PostalCode()`, `Country()`, `CountryCode()`, `PhoneNumber()` | Address book data |
| `URL()`, `IPv4()`, `IPv6()` | Web and network addresses reserved for examples and documentation |
| `UUID()`, `ULID()`, `Alphanumeric(10)` | Identifiers |
| `Password()` | A hash of `"password"` |
-->
| 메서드 | 반환값 |
| --- | --- |
| `Name()`, `FirstName()`, `LastName()`, `UserName()` | 사람의 이름 또는 그 일부 |
| `Email()` | 메일을 수신할 수 없는 `example.com`, `example.org` 또는 `example.net`의 주소 |
| `Word()`, `Words(5)`, `Slug()`, `Sentence()`, `Paragraph()`, `Paragraphs(3)` | Lorem ipsum 텍스트, 슬러그용으로 하이픈으로 연결한 세 단어 |
| `Number(1, 100)`, `Decimal(1, 999, 2)`, `Float(0, 5)` | 범위 내의 `int`, 소수점 이하 두 자리의 `numeric.Decimal` 또는 `float64` |
| `Boolean(25)` | 25%의 확률로 `true` |
| `Pick("draft", "review", "live")` | 값 중 하나 |
| `Past(30 * 24 * time.Hour)`, `Future(7 * 24 * time.Hour)`, `Between(start, end)` | 애플리케이션의 시각 이전이나 이후 또는 두 시각 사이의 `time.Time` |
| `PastDate(30 * 24 * time.Hour)`, `FutureDate(365 * 24 * time.Hour)`, `DateBetween(start, end)` | 오늘 이전이나 이후 또는 두 달력 날짜 사이의 `date.Date` |
| `Company()`, `StreetAddress()`, `City()`, `State()`, `PostalCode()`, `Country()`, `CountryCode()`, `PhoneNumber()` | 주소록 데이터 |
| `URL()`, `IPv4()`, `IPv6()` | 예제 및 문서용으로 예약된 웹 및 네트워크 주소 |
| `UUID()`, `ULID()`, `Alphanumeric(10)` | 식별자 |
| `Password()` | `"password"`의 해시 |

<a name="unique-values"></a>
<!-- ### Unique values -->
### Unique values

<!-- For columns with a unique index, such as `email`, call `Unique()` before the method so the faker doesn't give out the same value twice: -->
`email` 같은 고유 인덱스 컬럼에는 메서드 앞에 `Unique()`를 호출하여 faker가 같은 값을 두 번 생성하지 않게 합니다.

```go
Email: fake.Unique().Email(),
```

<!-- When a generated value repeats several times in a row, `Unique()` appends a number (like `ayla.hirthe.2@example.net`) so it never runs out. `Unique().Number(..)` and `Unique().Alphanumeric(..)` can't append a number without changing the value's shape, so they panic once their range is nearly exhausted. Note that `Unique()` only tracks the values the faker generated, not rows already in the database table. -->
생성된 값이 여러 번 연속으로 반복되면 `Unique()`은 숫자(예: `ayla.hirthe.2@example.net`)를 덧붙여 값이 고갈되지 않도록 합니다. `Unique().Number(..)`과 `Unique().Alphanumeric(..)`은 값의 형식을 바꾸지 않고는 숫자를 덧붙일 수 없으므로, 범위가 거의 소진되면 패닉을 발생시킵니다. `Unique()`은 faker가 생성한 값만 추적하며, 데이터베이스 테이블에 이미 있는 행은 추적하지 않습니다.

<a name="passwords"></a>
<!-- ### Passwords -->
### Passwords

<!-- `Password()` returns a bcrypt hash of `"password"`, so a test can log in as a factory's user with that password. The faker hashes the password once with your application's [hasher](hashing.md) and reuses the hash, so creating 1,000 test users computes one hash instead of 1,000. -->
`Password()`는 `"password"`의 bcrypt 해시를 반환하므로 테스트에서 이 비밀번호로 팩토리 사용자를 로그인시킬 수 있습니다. faker는 애플리케이션의 [hasher](hashing.md)로 비밀번호를 한 번 해시하고 재사용합니다. 테스트 사용자 1,000명을 만들어도 해시 계산은 1,000번이 아닌 한 번입니다.

<a name="repeatable-values"></a>
<!-- ### Repeatable values -->
### Repeatable values

<!-- When a test fails on a fake value, you want the next run to fail on that value again. The test client seeds its faker from the test's name, so a test gets the same fake values each time it runs. -->
가짜 값 때문에 테스트가 실패하면 다음 실행에서도 그 값으로 다시 실패하기를 원할 것입니다. 테스트 클라이언트는 테스트 이름을 기반으로 faker의 시드를 설정하므로, 테스트는 실행할 때마다 동일한 가짜 값을 받습니다.

<!-- If you'd like the same values outside a test (for example, in a seeder that builds a demo database), give the factories a faker with a `Seed` of your own through `factory.WithFaker`: -->
테스트 외부에서도 동일한 값을 사용하려면(예: 데모 데이터베이스를 구축하는 시더에서), `factory.WithFaker`을 통해 직접 지정한 `Seed`이 설정된 faker를 팩토리에 전달하세요:

```go
ctx = factory.WithFaker(ctx, &factory.Faker{Hasher: hash.From(ctx), Seed: 42})
```

<a name="testing-with-factories"></a>
<!-- ## Testing with factories -->
## Testing with factories

<!-- In tests, use factories to set up your database, send requests, and verify the result with `AssertModelExists`, `AssertModelMissing`, and the other [database assertions](testing.md#database-assertions): -->
테스트에서는 팩토리로 데이터베이스를 준비하고 요청을 보낸 뒤 `AssertModelExists`, `AssertModelMissing` 및 다른 [database assertions](testing.md#database-assertions)로 결과를 검증합니다.

```go
// tests/feature/posts_test.go
package feature_test

import (
	"fmt"
	"testing"

	"app/database/factories"
	"app/tests"
)

func TestUsersCanDeleteTheirPosts(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	post := client.Create(factories.Post.For(user))

	client.ActingAs(&user).Delete(fmt.Sprintf("/posts/%d", post.ID)).AssertRedirect("/posts")

	client.AssertModelMissing(&post)
}
```

<!-- Because fake values vary from one test to the next, assert against values your test set, or read them from the models the factory returned, like `user.Email`. -->
가짜 값은 테스트마다 달라지므로, 테스트에서 설정한 값을 기준으로 검증하거나 `user.Email`처럼 팩토리가 반환한 모델에서 값을 읽어 검증하세요.
