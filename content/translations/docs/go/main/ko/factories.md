<!-- # Database: model factories -->
# Database: model factories

<!--
- [Introduction](#introduction)
- [Defining factories](#defining-factories)
    - [Generating factories](#generating-factories)
    - [Parents in a factory](#parents-in-a-factory)
    - [Factory states](#factory-states)
- [Creating models with factories](#creating-models-with-factories)
    - [Overriding columns](#overriding-columns)
    - [Making models without saving them](#making-models-without-saving-them)
    - [Sequences](#sequences)
- [Factory relationships](#factory-relationships)
    - [Belongs to](#belongs-to)
    - [Has one and has many](#has-one-and-has-many)
    - [Belongs to many](#belongs-to-many)
    - [Recycling models](#recycling-models)
- [Callbacks](#callbacks)
- [Inserting many rows](#inserting-many-rows)
- [Using factories in seeders](#using-factories-in-seeders)
- [Fake data](#fake-data)
    - [Unique values](#unique-values)
    - [Passwords](#passwords)
    - [Repeatable values](#repeatable-values)
- [Testing with factories](#testing-with-factories)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Defining factories](#defining-factories)
    - [Generating factories](#generating-factories)
    - [Parents in a factory](#parents-in-a-factory)
    - [Factory states](#factory-states)
- [Creating models with factories](#creating-models-with-factories)
    - [Overriding columns](#overriding-columns)
    - [Making models without saving them](#making-models-without-saving-them)
    - [Sequences](#sequences)
- [Factory relationships](#factory-relationships)
    - [Belongs to](#belongs-to)
    - [Has one and has many](#has-one-and-has-many)
    - [Belongs to many](#belongs-to-many)
    - [Recycling models](#recycling-models)
- [Callbacks](#callbacks)
- [Inserting many rows](#inserting-many-rows)
- [Using factories in seeders](#using-factories-in-seeders)
- [Fake data](#fake-data)
    - [Unique values](#unique-values)
    - [Passwords](#passwords)
    - [Repeatable values](#repeatable-values)
- [Testing with factories](#testing-with-factories)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When you test your application or seed your database, you need rows to work with. For example, a test that checks that users can delete their own posts needs a user and a post, and a demo database needs fifty users with a few posts each. If you write out every column in every test, each test names values it doesn't care about, and when a column becomes required, every one of those tests breaks. -->
애플리케이션을 테스트하거나 데이터베이스를 시딩할 때는 작업에 사용할 행이 필요합니다. 예를 들어, 사용자가 자신의 게시물을 삭제할 수 있는지 확인하는 테스트에는 사용자와 게시물이 필요하고, 데모 데이터베이스에는 각각 게시물을 몇 개씩 가진 사용자 50명이 필요합니다. 모든 테스트에서 모든 컬럼의 값을 일일이 작성하면 각 테스트는 관심 없는 값까지 명시하게 되고, 어떤 컬럼이 필수가 되면 해당 테스트가 모두 실패합니다.

<!-- A model factory gives a model a default value for each column. Your tests and seeders then ask for the rows they need and name only the values they check: -->
모델 팩토리는 모델의 각 컬럼에 기본값을 제공합니다. 그러면 테스트와 시더는 필요한 행을 요청하고 확인할 값만 명시하면 됩니다:

```go
user := client.Create(factories.User)
posts := client.CreateMany(3, factories.Post.For("user", user))
```

<!-- New applications include a factory for the `User` model in `database/factories/user.go`: -->
새 애플리케이션에는 `database/factories/user.go`에 `User` 모델의 팩토리가 포함되어 있습니다:

```go
// database/factories/user.go
package factories

import (
	"github.com/laravel/go-framework/factory"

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

<!-- `factory.New` takes the factory's definition, which is a function that receives a `*factory.Faker` for [fake data](#fake-data) and returns the model with a value in each column. `factory.New` returns a `*factory.Factory[models.User]`. `Unverified` is a [state](#factory-states), a plain function that receives the faker and changes a model that the factory built. You don't register factories or states anywhere. -->
`factory.New`는 팩토리 정의를 받습니다. 이 정의는 [fake data](#fake-data)를 위한 `*factory.Faker`를 받아 각 컬럼에 값이 설정된 모델을 반환하는 함수입니다. `factory.New`는 `*factory.Factory[models.User]`를 반환합니다. `Unverified`는 [state](#factory-states)이며, faker를 받아 팩토리가 만든 모델을 변경하는 일반 함수입니다. 팩토리나 상태는 어디에도 등록하지 않습니다.

<!-- Factories insert their models with [`model.Create`](models.md#creating-models), so [hooks](models.md#hooks), [events](models.md#events), timestamps, and database defaults behave as they do in a handler. Each `Create` or `CreateMany` call runs in one transaction, so a model, its parents, and its children go in together, and an error rolls all of them back. -->
팩토리는 [`model.Create`](models.md#creating-models)로 모델을 삽입하므로 [hooks](models.md#hooks), [events](models.md#events), 타임스탬프, 데이터베이스 기본값은 핸들러에서와 동일하게 동작합니다. 각 `Create` 또는 `CreateMany` 호출은 하나의 트랜잭션에서 실행되므로 모델과 그 부모 및 자식이 함께 삽입되며, 오류가 발생하면 모두 롤백됩니다.

<a name="defining-factories"></a>
<!-- ## Defining factories -->
## Defining factories

<!-- Keep each model's factory and its states in `database/factories`, in a file named for the model, such as `database/factories/post.go`. A definition sets each column that has no default in the database. The definition leaves out the ID and the timestamps, which the database and `model.Create` fill, and the columns that you tag `db:",default"`. -->
각 모델의 팩토리와 상태는 `database/factories` 안에 `database/factories/post.go`처럼 모델 이름을 딴 파일에 보관하세요. 정의에서는 데이터베이스에 기본값이 없는 각 컬럼의 값을 설정합니다. 데이터베이스와 `model.Create`가 채우는 ID 및 타임스탬프와 `db:",default"` 태그를 지정한 컬럼은 정의에서 제외합니다.

<a name="generating-factories"></a>
<!-- ### Generating factories -->
### Generating factories

<!-- You may write a factory by hand, but `make:factory` gives you a head start. Run the command with the model's name, and it reads the model's fields in `models` and writes a factory with a fake value for each column it can fill: -->
팩토리를 직접 작성해도 되지만, `make:factory`를 사용하면 더 수월하게 시작할 수 있습니다. 모델 이름을 지정하여 명령을 실행하면 `models`에서 모델의 필드를 읽고, 값을 채울 수 있는 각 컬럼에 가짜 값을 설정한 팩토리를 작성합니다:

```shell
go run . make:factory Post
```

```text
◆ Factory created at `database/factories/post.go`.
```

<!-- The command picks each fake value from the field's name and type, such as `fake.Unique().Email()` for `Email` and `fake.Sentence()` for `Title`. The generated factory leaves out the ID, the timestamps, foreign keys such as `UserID`, relationships, and pointer fields, whose columns may be NULL. -->
이 명령은 `Email`에는 `fake.Unique().Email()`을, `Title`에는 `fake.Sentence()`를 사용하는 식으로 필드의 이름과 타입에 따라 각 가짜 값을 선택합니다. 생성된 팩토리에서는 ID, 타임스탬프, `UserID`와 같은 외래 키, 관계, 그리고 컬럼이 NULL일 수 있는 포인터 필드를 제외합니다.

<!-- For each `belongs_to` or `morph_to` relationship whose key can't be NULL, the command ends the factory with a [`For`](#parents-in-a-factory) that creates the parent with the parent's factory, such as `For("user", User)`. If the parent has no factory yet, the command tells you to run `make:factory` for the parent and add the `For` yourself. Afterward, read the generated factory and adjust its values to fit your data. -->
키가 NULL일 수 없는 각 `belongs_to` 또는 `morph_to` 관계에 대해, 이 명령은 `For("user", User)`처럼 부모의 팩토리로 부모를 생성하는 [`For`](#parents-in-a-factory)를 팩토리 끝에 추가합니다. 부모의 팩토리가 아직 없으면, 부모에 대해 `make:factory`를 실행하고 `For`를 직접 추가하라는 안내를 표시합니다. 그런 다음 생성된 팩토리를 읽고 데이터에 맞게 값을 조정하세요.

<a name="parents-in-a-factory"></a>
<!-- ### Parents in a factory -->
### Parents in a factory

<!-- A post belongs to a user, so a post's factory needs a user to create each post with. For example, here's a factory for a `Post` model like the one in the [model relationships guide](model-relationships.md#belongs-to), which has a `UserID` column, a `PublishedAt` column that may be NULL, and a `User` field tagged `model:"belongs_to"`: -->
게시물은 사용자에게 속하므로, 게시물 팩토리에는 각 게시물을 생성할 때 연결할 사용자가 필요합니다. 예를 들어, 다음은 [model relationships guide](model-relationships.md#belongs-to)에 나오는 것과 같은 `Post` 모델의 팩토리입니다. 이 모델에는 `UserID` 컬럼, NULL일 수 있는 `PublishedAt` 컬럼, 그리고 `model:"belongs_to"` 태그가 지정된 `User` 필드가 있습니다:

```go
// database/factories/post.go
package factories

import (
	"github.com/laravel/go-framework/factory"

	"app/models"
)

// Post makes a draft post, with a user of its own.
var Post = factory.New(func(fake *factory.Faker) models.Post {
	return models.Post{Title: fake.Sentence()}
}).For("user", User)

// Published makes the post published a day ago.
func Published(fake *factory.Faker, post *models.Post) {
	post.PublishedAt = new(fake.Now().AddDate(0, 0, -1))
}
```

<!-- Before the factory inserts each post, `For("user", User)` creates a user with the `User` factory, sets the post's `user_id`, and puts the user in the post's `User` field. Each post gets a user of its own. When a test gives the post its user, with [`For`](#belongs-to) or a state that sets `UserID`, the `User` factory doesn't run. -->
팩토리가 각 게시물을 삽입하기 전에, `For("user", User)`은 `User` 팩토리로 사용자를 생성하고 게시물의 `user_id`를 설정한 다음 게시물의 `User` 필드에 사용자를 넣습니다. 각 게시물에는 별도의 사용자가 연결됩니다. 테스트에서 [`For`](#belongs-to) 또는 `UserID`를 설정하는 상태를 통해 게시물에 사용자를 지정하면, `User` 팩토리는 실행되지 않습니다.

<!-- You may also end a factory with `For` on a [`morph_to`](model-relationships.md#polymorphic-relationships) relationship. For example, a comment's factory may end with `For("commentable", Post)`, so each comment gets a post of its own. A test that passes `For("commentable", video)` puts the comment on a video instead. -->
[`morph_to`](model-relationships.md#polymorphic-relationships) 관계에 대한 `For`을 팩토리 끝에 추가할 수도 있습니다. 예를 들어, 댓글 팩토리 끝에 `For("commentable", Post)`를 추가하면 각 댓글에 별도의 게시물이 연결됩니다. 테스트에서 `For("commentable", video)`를 전달하면 댓글이 대신 동영상에 연결됩니다.

<a name="factory-states"></a>
<!-- ### Factory states -->
### Factory states

<!-- Many tests need a variation of a model, such as a post that's published or a user who hasn't verified their email address. A state is a named change to the model that tests can combine. Write each state as a function that takes the faker and a pointer to the model and sets the columns it changes, as `Published` in `database/factories/post.go` and `Unverified` in `database/factories/user.go` do. -->
많은 테스트에서는 게시된 게시물이나 이메일 주소를 인증하지 않은 사용자처럼 모델의 변형이 필요합니다. 상태는 테스트에서 조합할 수 있는, 이름이 지정된 모델 변경 사항입니다. `database/factories/post.go`의 `Published`과 `database/factories/user.go`의 `Unverified`처럼, 각 상태를 faker와 모델 포인터를 받아 변경할 컬럼을 설정하는 함수로 작성하세요.

<!-- To apply states, pass them to the factory's `State` method. The states apply in order after the definition, so when two states set the same column, the later state's value wins: -->
상태를 적용하려면 팩토리의 `State` 메서드에 전달하세요. 상태는 정의가 적용된 후 순서대로 적용되므로, 두 상태가 같은 컬럼을 설정하면 나중 상태의 값이 우선합니다:

```go
user := client.Create(factories.User.State(factories.Unverified))
post := client.Create(factories.Post.State(factories.Published))
```

<!-- A state that sets a time should read the time from `fake.Now()`, which returns the application's time, rather than from `time.Now()`. In a test that [travels in time](testing.md#time-travel), `Published` then sets a time a day before the test's time. For example, say your `/posts/recent` page lists the posts published in the last week. This test travels to a day in 2030 before it creates the post, and the post still shows, because `Published` dated the post the day before: -->
시간을 설정하는 상태는 `time.Now()` 대신 애플리케이션의 시간을 반환하는 `fake.Now()`에서 시간을 읽어야 합니다. [travels in time](testing.md#time-travel)하는 테스트에서는 `Published`가 테스트 시간보다 하루 전으로 시간을 설정합니다. 예를 들어, `/posts/recent` 페이지에 지난 일주일 동안 게시된 게시물이 표시된다고 가정해 보겠습니다. 이 테스트는 게시물을 생성하기 전에 2030의 어느 날로 이동하며, `Published`가 게시물의 날짜를 그 전날로 설정했으므로 게시물이 여전히 표시됩니다:

```go
client := tests.New(t).TravelTo(time.Date(2030, time.March, 4, 9, 0, 0, 0, time.UTC))
client.Create(factories.Post.State(factories.Published), func(p *models.Post) { p.Title = "Hello" })

client.Get("/posts/recent").AssertSee("Hello")
```

<!-- The function literal after the factory sets the post's title for that one call, as the [overriding columns](#overriding-columns) section explains. -->
팩토리 뒤에 오는 함수 리터럴은 [overriding columns](#overriding-columns) 섹션에서 설명하는 것처럼 해당 호출에 한해 게시물의 제목을 설정합니다.

<!-- A factory's methods return a new factory and leave the factory you call them on unchanged. To name a variation that several tests use, call `State` and keep the new factory in a variable: -->
팩토리의 메서드는 새 팩토리를 반환하며, 메서드를 호출한 원래 팩토리는 변경하지 않습니다. 여러 테스트에서 사용하는 변형에 이름을 붙이려면 `State`를 호출하고 새 팩토리를 변수에 저장하세요:

```go
// database/factories/post.go
var PublishedPost = Post.State(Published)
```

<a name="creating-models-with-factories"></a>
<!-- ## Creating models with factories -->
## Creating models with factories

<!-- In a test, create models with the test client's `Create` and `CreateMany` methods. Both insert through the client's database, so with [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database), the rows disappear when the test ends. Both also fail the test when an insert fails, so you don't check an error: -->
테스트에서는 테스트 클라이언트의 `Create` 및 `CreateMany` 메서드로 모델을 생성합니다. 두 메서드 모두 클라이언트의 데이터베이스를 통해 삽입하므로, [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database)를 사용하면 테스트가 끝날 때 행이 사라집니다. 또한 두 메서드 모두 삽입에 실패하면 테스트를 실패 처리하므로 오류를 확인할 필요가 없습니다:

```go
user := client.Create(factories.User)
users := client.CreateMany(3, factories.User.State(factories.Unverified))
```

<!-- `Create` returns the model as the database stored it, with its ID, timestamps, and defaults. `CreateMany` creates all of its models in one transaction, so when one insert fails, none of the models stay. -->
`Create`는 ID, 타임스탬프, 기본값을 포함하여 데이터베이스에 저장된 상태의 모델을 반환합니다. `CreateMany`는 모든 모델을 하나의 트랜잭션에서 생성하므로, 삽입이 하나라도 실패하면 어떤 모델도 남지 않습니다.

<a name="overriding-columns"></a>
<!-- ### Overriding columns -->
### Overriding columns

<!-- Sometimes a test checks a specific value, such as a user's name on their profile page. To set a column for one call, pass a function literal after the factory. The function takes only the model and may set any field, and the compiler checks each field's name and type: -->
때로는 테스트에서 프로필 페이지에 표시되는 사용자 이름처럼 특정 값을 확인합니다. 한 번의 호출에 대해 열 값을 설정하려면 팩토리 뒤에 함수 리터럴을 전달하세요. 이 함수는 모델만 인수로 받으며 모든 필드를 설정할 수 있고, 컴파일러가 각 필드의 이름과 타입을 검사합니다:

```go
taylor := client.Create(factories.User, func(u *models.User) {
	u.Name = "Taylor"
	u.Email = "taylor@laravel.com"
})
```

<!-- When tests need the same change in several places, make it a named state in `database/factories`, and apply it with `State`. -->
테스트의 여러 곳에서 같은 변경이 필요하다면 `database/factories`에 이름이 있는 상태로 정의하고 `State`로 적용하세요.

<a name="making-models-without-saving-them"></a>
<!-- ### Making models without saving them -->
### Making models without saving them

<!-- Some code takes a model but never reads the database, such as a [policy](authorization.md) or a function that formats a user's name. `Make` builds the model with the definition and states but doesn't insert it, so its ID is zero. `Make` creates no parents, so the post below has no user unless you pass `For` a user that exists: -->
[policy](authorization.md)나 사용자 이름의 형식을 지정하는 함수처럼, 모델을 받지만 데이터베이스를 전혀 읽지 않는 코드도 있습니다. `Make`는 정의와 상태를 사용해 모델을 구성하지만 삽입하지 않으므로 ID는 0입니다. `Make`는 부모를 생성하지 않으므로, `For`에 기존 사용자를 전달하지 않으면 아래 게시물에는 사용자가 없습니다:

```go
post := client.Make(factories.Post.State(factories.Published))
```

<a name="sequences"></a>
<!-- ### Sequences -->
### Sequences

<!-- Sometimes each model of a call needs a different value, such as a list where every other post is published. `Sequence` returns a factory that calls your function with the faker, each model, and the model's index in the call, counting from 0: -->
게시물이 하나씩 번갈아 게시 상태인 목록처럼, 한 호출에서 생성하는 각 모델에 서로 다른 값이 필요할 때가 있습니다. `Sequence`는 faker, 각 모델, 그리고 0부터 세는 호출 내 모델 인덱스를 인수로 전달하여 지정한 함수를 호출하는 팩토리를 반환합니다:

```go
posts := client.CreateMany(10, factories.Post.Sequence(func(fake *factory.Faker, post *models.Post, i int) {
	if i%2 == 0 {
		factories.Published(fake, post)
	}
}))
```

<!-- Five of the ten posts are published. Each `CreateMany` counts from 0 again. -->
게시물 열 개 중 다섯 개가 게시됩니다. 각 `CreateMany`는 0부터 다시 셉니다.

<a name="factory-relationships"></a>
<!-- ## Factory relationships -->
## Factory relationships

<!-- Most tests need related rows, such as a user with a few posts or a post with tags. A factory's relationship methods create those rows along with the model. Each method takes the name of a relationship field in snake case, as `model.Load` does, such as `"user"` for `User` and `"posts"` for `Posts`. When the model has no relationship by that name, or the relationship is of the wrong kind, the method panics with a message that names the fix, so the first test that uses the factory finds the mistake. -->
대부분의 테스트에는 게시물이 몇 개 있는 사용자나 태그가 있는 게시물처럼 연관된 행이 필요합니다. 팩토리의 관계 메서드는 모델과 함께 이러한 행을 생성합니다. 각 메서드는 `model.Load`처럼 관계 필드의 이름을 스네이크 케이스로 받습니다. 예를 들어 `User`에는 `"user"`을, `Posts`에는 `"posts"`을 사용합니다. 모델에 해당 이름의 관계가 없거나 관계의 종류가 잘못된 경우, 메서드는 수정 방법을 알려 주는 메시지와 함께 패닉을 발생시키므로 해당 팩토리를 사용하는 첫 번째 테스트에서 실수를 발견하게 됩니다.

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- `For` gives every model a parent through a `belongs_to` relationship. You may pass `For` a model that exists or a factory that creates the parent: -->
`For`는 `belongs_to` 관계를 통해 모든 모델에 부모를 지정합니다. `For`에 기존 모델이나 부모를 생성하는 팩토리를 전달할 수 있습니다:

```go
user := client.Create(factories.User)

posts := client.CreateMany(3, factories.Post.For("user", user))
posts = client.CreateMany(3, factories.Post.For("user", factories.User.State(factories.Unverified)))
```

<!-- The first call gives all three posts to `user`. The second call creates an unverified user for each post. In both calls, the `For("user", User)` in the `Post` factory doesn't run, because a later `For` on the same relationship replaces it. To give several models one new parent, create the parent first and pass the model, as the first call does. -->
첫 번째 호출은 게시물 세 개 모두를 `user`에 연결합니다. 두 번째 호출은 각 게시물에 대해 인증되지 않은 사용자를 생성합니다. 두 호출 모두에서 `Post` 팩토리의 `For("user", User)`은 실행되지 않습니다. 같은 관계에 나중에 적용한 `For`가 이를 대체하기 때문입니다. 여러 모델에 하나의 새 부모를 지정하려면 첫 번째 호출처럼 부모를 먼저 생성한 다음 해당 모델을 전달하세요.

<!-- `For` also takes a [`morph_to`](model-relationships.md#polymorphic-relationships) relationship. For the parent, pass a model or a factory of any model that implements the relationship's interface. `For` sets the type column along with the key. In this example, the first call puts all three comments on `video`, and the second call creates a post for each comment: -->
`For`는 [`morph_to`](model-relationships.md#polymorphic-relationships) 관계도 받습니다. 부모로는 해당 관계의 인터페이스를 구현하는 모델이나 그러한 모델의 팩토리를 전달하세요. `For`는 키와 함께 타입 열도 설정합니다. 이 예제에서 첫 번째 호출은 댓글 세 개 모두를 `video`에 연결하고, 두 번째 호출은 각 댓글에 대해 게시물을 생성합니다:

```go
video := client.Create(factories.Video)

comments := client.CreateMany(3, factories.Comment.For("commentable", video))
comments = client.CreateMany(3, factories.Comment.For("commentable", factories.Post))
```

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- `Has` creates related models for each model through a `has_one` or `has_many` relationship. Pass `Has` the relationship, how many related models to create, and their factory: -->
`Has`는 `has_one` 또는 `has_many` 관계를 통해 각 모델에 대한 연관 모델을 생성합니다. `Has`에 관계, 생성할 연관 모델의 수, 해당 모델의 팩토리를 전달하세요:

```go
user := client.Create(factories.User.Has("posts", 3, factories.Post.State(factories.Published)))

fmt.Println(len(user.Posts)) // 3
```

<!-- Each post's `user_id` is the new user's ID, so the post factory's own `For("user", User)` doesn't create another user. The models a factory creates come back holding the relationships that the factory wrote, so `user.Posts` holds the three posts without a query, and each post's `User` holds the user. -->
각 게시물의 `user_id`는 새 사용자의 ID이므로 게시물 팩토리 자체의 `For("user", User)`은 다른 사용자를 생성하지 않습니다. 팩토리가 생성한 모델은 팩토리가 기록한 관계를 담은 상태로 반환되므로, `user.Posts`에는 쿼리 없이 게시물 세 개가 담겨 있고 각 게시물의 `User`에는 사용자가 담겨 있습니다.

<!-- `Has` also creates children through a `morph_one` or `morph_many` relationship, and sets each child's type column too. For example, `factories.Post.Has("comments", 2, factories.Comment)` puts both comments on the new post, so the comment factory's `For("commentable", Post)` creates no other post. Each comment's `Commentable` field holds the new post. -->
`Has`는 `morph_one` 또는 `morph_many` 관계를 통해 자식도 생성하며, 각 자식의 타입 열도 설정합니다. 예를 들어 `factories.Post.Has("comments", 2, factories.Comment)`는 두 댓글 모두를 새 게시물에 연결하므로 댓글 팩토리의 `For("commentable", Post)`는 다른 게시물을 생성하지 않습니다. 각 댓글의 `Commentable` 필드에는 새 게시물이 담겨 있습니다.

<!-- You may nest `Has` calls to build several levels of rows at once: -->
`Has` 호출을 중첩하여 여러 수준의 행을 한 번에 생성할 수 있습니다:

```go
users := client.CreateMany(5, factories.User.Has("posts", 3, factories.Post.Has("comments", 2, factories.Comment)))
```

<!-- This creates 5 users, 15 posts, and 30 comments in one transaction. -->
이렇게 하면 하나의 트랜잭션에서 사용자 5명, 게시물 15개, 댓글 30개가 생성됩니다.

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- A post may have several tags, and each tag may belong to many posts. Through a `belongs_to_many` relationship, `Has` creates the related models and their join rows. To link models that already exist, pass their keys to `Attach`: -->
게시물에는 여러 태그가 있을 수 있으며, 각 태그는 여러 게시물에 속할 수 있습니다. `belongs_to_many` 관계를 통해 `Has`는 관련 모델과 해당 조인 행을 생성합니다. 이미 존재하는 모델을 연결하려면 해당 모델의 키를 `Attach`에 전달하세요:

```go
post := client.Create(factories.Post.Has("tags", 3, factories.Tag))

tags := client.CreateMany(3, factories.Tag)
posts := client.CreateMany(5, factories.Post.Attach("tags", tags[0].ID, tags[1].ID, tags[2].ID))
```

<!-- The second call links the same three tags to each of the five posts, and each post comes back holding its tags. `Has` and `Attach` also work through [`morph_to_many` and `morphed_by_many`](model-relationships.md#many-to-many-polymorphic-relationships) relationships, and write the type column of each join row. -->
두 번째 호출은 동일한 태그 세 개를 다섯 개의 게시물 각각에 연결하며, 각 게시물은 해당 태그를 담은 상태로 반환됩니다. `Has`와 `Attach`는 [`morph_to_many` and `morphed_by_many`](model-relationships.md#many-to-many-polymorphic-relationships) 관계를 통해서도 작동하며, 각 조인 행의 타입 컬럼에 값을 기록합니다.

<!-- Sometimes the join rows have columns of their own, such as whether a tag is pinned to the post. `HasWith` takes a function that returns the join row's values for each related model by the model's index. In this example, the first tag is pinned and the second isn't: -->
조인 행에는 태그가 게시물에 고정되어 있는지 여부와 같은 자체 컬럼이 있는 경우도 있습니다. `HasWith`는 각 관련 모델의 인덱스를 기준으로 해당 모델의 조인 행 값을 반환하는 함수를 받습니다. 이 예제에서는 첫 번째 태그는 고정되고 두 번째 태그는 고정되지 않습니다:

```go
post := client.Create(factories.Post.HasWith("tags", 2, factories.Tag, func(i int) db.Values {
	return db.Values{"pinned": i == 0}
}))
```

<!-- To set join row columns while linking tags that exist, pass `AttachWith` a map of each tag's key to its values, as [`model.AttachWith`](model-relationships.md#attaching-and-syncing-join-rows) takes: -->
기존 태그를 연결하면서 조인 행의 컬럼을 설정하려면, [`model.AttachWith`](model-relationships.md#attaching-and-syncing-join-rows)에서 받는 것처럼 각 태그의 키를 해당 값에 매핑한 맵을 `AttachWith`에 전달하세요:

```go
posts := client.CreateMany(5, factories.Post.AttachWith("tags", map[int64]db.Values{
	tags[0].ID: {"pinned": true},
	tags[1].ID: {"pinned": false},
}))
```

<a name="recycling-models"></a>
<!-- ### Recycling models -->
### Recycling models

<!-- A comment belongs to a post and a user, and the post belongs to a user too. So when you create a comment with its factory, the factory creates two users, one for the comment's author and one for the post's author. `Recycle` hands an existing model to every `For` in the create, including the parents' own `For` calls, wherever the `For` would create a model of that type: -->
댓글은 게시물과 사용자에 속하며, 게시물도 사용자에 속합니다. 따라서 팩토리로 댓글을 생성하면 팩토리는 댓글 작성자와 게시물 작성자에 해당하는 사용자 두 명을 생성합니다. `Recycle`는 생성 과정에서 `For`가 해당 타입의 모델을 생성하려는 모든 곳에서, 부모 자체의 `For` 호출을 포함한 모든 `For`에 기존 모델을 전달합니다:

```go
user := client.Create(factories.User)

comments := client.CreateMany(3, factories.Comment.Recycle(user))
```

<!-- Every comment and every post belong to `user`. You may also pass `Recycle` a slice, such as `users`, and the factory picks one of the slice's models at random for each parent. -->
모든 댓글과 모든 게시물은 `user`에 속합니다. `Recycle`에 `users`와 같은 슬라이스를 전달할 수도 있으며, 팩토리는 각 부모에 대해 슬라이스의 모델 중 하나를 무작위로 선택합니다.

<a name="callbacks"></a>
<!-- ## Callbacks -->
## Callbacks

<!-- Sometimes a created model needs work beyond its columns and related models, such as linking a user to an admin role that other users share. `AfterCreating` runs a function with each model that the factory creates, inside the create's transaction: -->
생성된 모델에는 컬럼과 연관 모델 외에도 작업이 필요한 경우가 있습니다. 예를 들어 다른 사용자들과 공유하는 관리자 역할에 사용자를 연결하는 작업이 있습니다. `AfterCreating`는 생성 트랜잭션 내에서 팩토리가 생성하는 각 모델을 대상으로 함수를 실행합니다:

```go
// database/factories/user.go
var Admin = User.AfterCreating(func(ctx context.Context, user *models.User) error {
	role, _, err := model.FirstOrCreate[models.Role](ctx, db.Values{"name": "admin"}, nil)
	if err != nil {
		return err
	}

	return model.Attach(ctx, user, "roles", role.ID)
})
```

<!-- When the function runs, the model already holds the relationships that the factory wrote with `Has`. Write with the function's `ctx`, so the work joins the create's transaction. If the function returns an error, the create rolls back and the caller gets the error. -->
함수가 실행될 때 모델에는 팩토리가 `Has`로 기록한 관계가 이미 포함되어 있습니다. 작업이 생성 트랜잭션에 참여하도록 함수의 `ctx`를 사용해 쓰기 작업을 수행하세요. 함수가 오류를 반환하면 생성 작업이 롤백되고 호출자가 오류를 받습니다.

<a name="inserting-many-rows"></a>
<!-- ## Inserting many rows -->
## Inserting many rows

<!-- A seeder that needs thousands of rows doesn't need each row back as a model. `InsertMany` writes the rows with multi-row inserts and returns only an error. For example, this [seeder](#using-factories-in-seeders) spreads ten thousand comments over ten users and fifty posts: -->
수천 개의 행이 필요한 시더는 각 행을 모델로 돌려받을 필요가 없습니다. `InsertMany`는 다중 행 삽입으로 행을 기록하고 오류만 반환합니다. 예를 들어 이 [seeder](#using-factories-in-seeders)는 댓글 1만 개를 사용자 10명과 게시물 50개에 분산합니다:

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

<!-- `InsertMany` sets timestamps but runs no hooks, events, or `AfterCreating` callbacks. `InsertMany` can't create related models, so give the factory parents that exist. You may recycle the parents, pass a model to `For`, or set the foreign key in a state. Otherwise, `InsertMany` returns an error before it writes any rows. In a test, `client.InsertMany` writes the rows as the factory's `InsertMany` does, and fails the test on an error. -->
`InsertMany`는 타임스탬프를 설정하지만 훅, 이벤트 또는 `AfterCreating` 콜백은 실행하지 않습니다. `InsertMany`는 연관 모델을 생성할 수 없으므로 팩토리에 기존 부모 모델을 제공하세요. 부모 모델을 재사용하거나, `For`에 모델을 전달하거나, 상태에서 외래 키를 설정할 수 있습니다. 그렇지 않으면 `InsertMany`는 행을 기록하기 전에 오류를 반환합니다. 테스트에서 `client.InsertMany`는 팩토리의 `InsertMany`와 같은 방식으로 행을 기록하며, 오류가 발생하면 테스트를 실패 처리합니다.

<a name="using-factories-in-seeders"></a>
<!-- ## Using factories in seeders -->
## Using factories in seeders

<!-- A [seeder](seeding.md) has no test client, so it calls the factory's own `Create`, `CreateMany`, and `InsertMany` methods, which take a context and return an error. These methods write with the context, so a seeder's rows belong to the run's transaction. For example, this seeder creates ten users with three posts each: -->
[seeder](seeding.md)에는 테스트 클라이언트가 없으므로 컨텍스트를 받고 오류를 반환하는 팩토리 자체의 `Create`, `CreateMany`, `InsertMany` 메서드를 호출합니다. 이 메서드들은 해당 컨텍스트로 쓰기 작업을 수행하므로 시더의 행은 해당 실행의 트랜잭션에 속합니다. 예를 들어 이 시더는 게시물을 각각 3개씩 가진 사용자 10명을 생성합니다:

```go
// database/seeders/users.go
package seeders

import (
	"context"

	"app/database/factories"
)

func users(ctx context.Context) error {
	_, err := factories.User.Has("posts", 3, factories.Post).CreateMany(ctx, 10)

	return err
}
```

<!-- Every factory in one `db:seed` run shares the run's faker. The shared faker's [unique values](#unique-values) don't repeat across seeders, and the faker hashes the password once with your application's [hasher](hashing.md). Writes through a factory dispatch [model events](models.md#events), so to seed without events, pass `event.Muted(ctx)` in place of `ctx`. -->
한 번의 `db:seed` 실행에 포함된 모든 팩토리는 해당 실행의 faker를 공유합니다. 공유 faker의 [unique values](#unique-values)는 시더 간에 중복되지 않으며, faker는 애플리케이션의 [hasher](hashing.md)로 비밀번호를 한 번 해싱합니다. 팩토리를 통한 쓰기 작업은 [model events](models.md#events)를 디스패치하므로, 이벤트 없이 시딩하려면 `ctx` 대신 `event.Muted(ctx)`를 전달하세요.

<a name="fake-data"></a>
<!-- ## Fake data -->
## Fake data

<!-- A factory needs values that look like real data, such as a person's name for a user or a sentence for a post's title. A factory's definition, states, and sequences receive a `*factory.Faker`, which makes those values at random. Call the faker's methods for each column: -->
팩토리에는 사용자의 이름이나 게시물 제목에 사용할 문장처럼 실제 데이터와 유사한 값이 필요합니다. 팩토리의 정의, 상태, 시퀀스는 이러한 값을 무작위로 생성하는 `*factory.Faker`를 받습니다. 각 컬럼에 대해 faker의 메서드를 호출하세요:

<!--
| Method | Returns |
| --- | --- |
| `Name()`, `FirstName()`, `LastName()`, `UserName()` | A person's name, or part of one |
| `Email()` | An address at `example.com`, `example.org`, or `example.net`, which can't receive mail |
| `Word()`, `Words(5)`, `Sentence()`, `Paragraph()`, `Paragraphs(3)` | Lorem ipsum text |
| `Number(1, 100)` | A whole number from 1 to 100 |
| `Boolean(25)` | `true` 25% of the time |
| `Pick("draft", "review", "live")` | One of the values |
| `Past(30 * 24 * time.Hour)`, `Future(7 * 24 * time.Hour)` | A `time.Time` within the span before or after the application's time |
| `Company()`, `City()`, `StreetAddress()`, `PhoneNumber()`, `URL()` | Address book data |
| `UUID()`, `Alphanumeric(10)` | Identifiers |
| `Password()` | A hash of `"password"` |
-->
| 메서드 | 반환값 |
| --- | --- |
| `Name()`, `FirstName()`, `LastName()`, `UserName()` | 사람의 이름 또는 그 일부 |
| `Email()` | 메일을 수신할 수 없는 `example.com`, `example.org` 또는 `example.net`의 주소 |
| `Word()`, `Words(5)`, `Sentence()`, `Paragraph()`, `Paragraphs(3)` | 로렘 입숨 텍스트 |
| `Number(1, 100)` | 1부터 100까지의 정수 |
| `Boolean(25)` | 25%의 확률로 `true` |
| `Pick("draft", "review", "live")` | 값 중 하나 |
| `Past(30 * 24 * time.Hour)`, `Future(7 * 24 * time.Hour)` | 애플리케이션의 시각을 기준으로 이전 또는 이후의 지정된 기간 내에 있는 `time.Time` |
| `Company()`, `City()`, `StreetAddress()`, `PhoneNumber()`, `URL()` | 주소록 데이터 |
| `UUID()`, `Alphanumeric(10)` | 식별자 |
| `Password()` | `"password"`의 해시 |

<!-- `Past` and `Future` count from the application's clock, so in a test that [travels in time](testing.md#time-travel), a factory's `PublishedAt: fake.Past(7 * 24 * time.Hour)` is still a week before the test's time. -->
`Past` 및 `Future`은 애플리케이션의 시계를 기준으로 계산하므로, [travels in time](testing.md#time-travel)하는 테스트에서도 팩토리의 `PublishedAt: fake.Past(7 * 24 * time.Hour)`은 여전히 테스트 시간보다 일주일 전입니다.

<a name="unique-values"></a>
<!-- ### Unique values -->
### Unique values

<!-- A column with a unique index, such as `email`, fails an insert when two rows get the same value. For those columns, call `Unique()` before the method. The values that `Unique()` returns don't repeat for that faker: -->
`email`처럼 고유 인덱스가 있는 열은 두 행에 같은 값이 들어가면 삽입에 실패합니다. 이런 열에서는 메서드 앞에 `Unique()`을 호출하세요. `Unique()`이 반환하는 값은 해당 faker 내에서 중복되지 않습니다:

```go
Email: fake.Unique().Email(),
```

<!-- When `Unique()` runs short of new values, it adds a number to a value, as in `ayla.hirthe.2@example.net`. `Unique().Number(1, 10)` can't add a number, so it panics once it has given out every number in the range. `Unique()` only checks against the values it made, so a value can still match a row that's already in the table. -->
`Unique()`은 새로운 값이 부족해지면 `ayla.hirthe.2@example.net`처럼 값에 숫자를 덧붙입니다. `Unique().Number(1, 10)`은 숫자를 덧붙일 수 없으므로 범위 내의 모든 숫자를 반환하고 나면 패닉을 발생시킵니다. `Unique()`은 자신이 생성한 값만 확인하므로, 값이 테이블에 이미 있는 행의 값과 일치할 수도 있습니다.

<a name="passwords"></a>
<!-- ### Passwords -->
### Passwords

<!-- `Password()` returns a bcrypt hash of `"password"`, so a test can log in as a factory's user with that password. The faker hashes the password once with your application's hasher and returns the same hash after that, so creating a thousand users costs one hash instead of a thousand. The hash uses the rounds that your `BCRYPT_ROUNDS` variable sets. In a test, [`laraveltest.Config`](testing.md#configuring-your-tests) gives the hasher bcrypt's fewest rounds, so tests stay fast. -->
`Password()`은 `"password"`의 bcrypt 해시를 반환하므로, 테스트에서 해당 비밀번호로 팩토리가 생성한 사용자로 로그인할 수 있습니다. faker는 애플리케이션의 해셔로 비밀번호를 한 번 해시한 뒤 같은 해시를 반환하므로, 사용자 천 명을 생성해도 해시 연산은 천 번이 아닌 한 번만 수행됩니다. 해시는 `BCRYPT_ROUNDS` 변수에 설정된 라운드 수를 사용합니다. 테스트에서는 [`laraveltest.Config`](testing.md#configuring-your-tests)이 해셔에 bcrypt의 최소 라운드 수를 지정하므로 테스트가 빠르게 실행됩니다.

<a name="repeatable-values"></a>
<!-- ### Repeatable values -->
### Repeatable values

<!-- When a test fails on a fake value, you want the next run to fail on that value again. The test client seeds its faker from the test's name, so a test gets the same fake values each time it runs. Every client in one test shares that faker, which `client.Faker()` returns, so the clients' unique values don't repeat either. -->
가짜 값 때문에 테스트가 실패하면 다음 실행에서도 같은 값으로 실패하기를 원할 것입니다. 테스트 클라이언트는 테스트 이름을 기반으로 faker의 시드를 설정하므로, 테스트는 실행할 때마다 같은 가짜 값을 받습니다. 하나의 테스트에 있는 모든 클라이언트는 `client.Faker()`이 반환하는 해당 faker를 공유하므로, 클라이언트들의 고유 값도 중복되지 않습니다.

<!-- To make the same values outside a test, such as in a seeder that builds a demo database, give the factories a faker with a `Seed` of your own through `factory.WithFaker`: -->
데모 데이터베이스를 구축하는 시더처럼 테스트 외부에서도 같은 값을 생성하려면, `factory.WithFaker`을 통해 직접 지정한 `Seed`을 가진 faker를 팩토리에 제공하세요:

```go
ctx = factory.WithFaker(ctx, &factory.Faker{Hasher: hash.Hasher{Rounds: config.From(ctx).Hashing.Rounds}, Seed: 42})
```

<a name="testing-with-factories"></a>
<!-- ## Testing with factories -->
## Testing with factories

<!-- In a test, create the rows you need with factories, make your request, then check the database. `AssertModelExists` and `AssertModelMissing` look up a model's row by its ID, and work beside the other [database assertions](testing.md#database-assertions). For example, this test checks that a user can delete their own post: -->
테스트에서는 팩토리로 필요한 행을 생성하고 요청을 보낸 다음 데이터베이스를 확인하세요. `AssertModelExists` 및 `AssertModelMissing`은 ID로 모델의 행을 조회하며, 다른 [database assertions](testing.md#database-assertions)과 함께 사용할 수 있습니다. 예를 들어, 다음 테스트는 사용자가 자신의 게시물을 삭제할 수 있는지 확인합니다:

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
	post := client.Create(factories.Post.For("user", user))

	client.ActingAs(&user).Delete(fmt.Sprintf("/posts/%d", post.ID)).AssertRedirect("/posts")

	client.AssertModelMissing(&post)
}
```

<!-- Fake values change from one test to the next, so assert the values your test set, or read the values from the models that the factory returned, as in `user.Email`. -->
가짜 값은 테스트마다 달라지므로, 테스트에서 설정한 값을 검증하거나 `user.Email`처럼 팩토리가 반환한 모델에서 값을 읽으세요.
