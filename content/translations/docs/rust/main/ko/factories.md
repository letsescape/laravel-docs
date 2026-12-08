<!-- # Database: Model Factories -->
# Database: Model Factories

<!--
- [Introduction](#introduction)
- [Defining factories](#defining-factories)
    - [Where factories live](#where-factories-live)
    - [Parents in a definition](#parents-in-a-definition)
    - [Factory states](#factory-states)
- [Creating models with factories](#creating-models-with-factories)
    - [Overriding columns](#overriding-columns)
    - [Sequences](#sequences)
- [Factory relationships](#factory-relationships)
    - [Belongs to](#belongs-to)
    - [Has one and has many](#has-one-and-has-many)
    - [Belongs to many](#belongs-to-many)
    - [Recycling models](#recycling-models)
- [After creating callbacks](#after-creating-callbacks)
- [Inserting many rows](#inserting-many-rows)
- [Fake data](#fake-data)
    - [Unique values](#unique-values)
    - [Passwords](#passwords)
- [Testing with factories](#testing-with-factories)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Defining factories](#defining-factories)
    - [Where factories live](#where-factories-live)
    - [Parents in a definition](#parents-in-a-definition)
    - [Factory states](#factory-states)
- [Creating models with factories](#creating-models-with-factories)
    - [Overriding columns](#overriding-columns)
    - [Sequences](#sequences)
- [Factory relationships](#factory-relationships)
    - [Belongs to](#belongs-to)
    - [Has one and has many](#has-one-and-has-many)
    - [Belongs to many](#belongs-to-many)
    - [Recycling models](#recycling-models)
- [After creating callbacks](#after-creating-callbacks)
- [Inserting many rows](#inserting-many-rows)
- [Fake data](#fake-data)
    - [Unique values](#unique-values)
    - [Passwords](#passwords)
- [Testing with factories](#testing-with-factories)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When you test your application or seed your database, you need rows to work with. A test that checks that users can delete their own posts needs a user and a post, and a demo database needs fifty users with a few posts each. Writing out every column in every test makes each test name values it doesn't care about, and a new required column breaks all of them. -->
애플리케이션을 테스트하거나 데이터베이스를 시딩할 때는 작업에 사용할 행이 필요합니다. 사용자가 자신의 게시물을 삭제할 수 있는지 확인하는 테스트에는 사용자와 게시물이 필요하고, 데모 데이터베이스에는 각각 게시물이 몇 개씩 있는 사용자 50명이 필요합니다. 모든 테스트에서 모든 컬럼을 일일이 작성하면 각 테스트에서 관심 없는 값까지 명시해야 하며, 필수 컬럼이 새로 추가되면 모든 테스트가 실패합니다.

<!-- A model factory gives each model a default row. Your tests and seeders then ask for the rows they need, and name only the values they check: -->
모델 팩토리는 각 모델에 기본 행을 제공합니다. 그러면 테스트와 시더는 필요한 행을 요청하고, 확인할 값만 명시하면 됩니다:

```rust
let user = User::factory().create().await?;
let posts = Post::factory().count(3).for_(Post::user, &user).create().await?;
```

<!-- The skeleton defines a factory for its `User` model, below the model: -->
스켈레톤은 `User` 모델 아래에 해당 모델의 팩토리를 정의합니다:

```rust
// src/models/user.rs
use laravel::auth::{Authenticatable, RememberToken};
use laravel::hash::PasswordHash;
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: i64,
    pub name: String,
    pub email: String,
    pub email_verified_at: Option<Timestamp>,
    #[serde(skip)]
    pub password: PasswordHash,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[factory(User)]
pub struct UserFactory;

impl UserFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<User> {
        create!(User {
            name: fake.name(),
            email: fake.unique().email(),
            email_verified_at: laravel::now(),
            password: "password",
        })
    }

    pub fn unverified(self) -> Self {
        self.state(|user, _| user.email_verified_at(None::<Timestamp>))
    }
}
```

<!-- A factory is a unit struct with `#[factory(User)]`. The attribute adds `User::factory()`, which returns a `UserFactory`. Its `definition` returns the default row as a [`create!`](models.md#creating-models) literal, and it receives a `Faker` for [fake data](#fake-data). The other methods are [states](#factory-states). -->
팩토리는 `#[factory(User)]`이 붙은 유닛 구조체입니다. 이 속성은 `UserFactory`를 반환하는 `User::factory()`을 추가합니다. 팩토리의 `definition`은 기본 행을 [`create!`](models.md#creating-models) 리터럴로 반환하며, [fake data](#fake-data)에 사용할 `Faker`를 받습니다. 나머지 메서드는 [states](#factory-states)입니다.

<!-- A factory is a create builder with defaults. `User::factory().create()` returns the same create that `create!(User { .. })` returns, so hooks, events, and [nested creates](models.md#creating-related-models-together) work as they do in a handler. Each `create()` is one transaction, so the rows, their parents, and their children go in together, and an error rolls all of them back. -->
팩토리는 기본값이 있는 생성 빌더입니다. `User::factory().create()`은 `create!(User { .. })`이 반환하는 것과 동일한 생성 빌더를 반환하므로, 훅, 이벤트, [nested creates](models.md#creating-related-models-together)은 핸들러에서와 똑같이 작동합니다. 각 `create()`은 하나의 트랜잭션이므로 행과 그 부모 및 자식이 함께 삽입되며, 오류가 발생하면 모두 롤백됩니다.

<a name="defining-factories"></a>
<!-- ## Defining factories -->
## Defining factories

<a name="where-factories-live"></a>
<!-- ### Where factories live -->
### Where factories live

<!-- Define each model's factory in the model's file, below the model, as the skeleton does for `User`. Export the factory from `src/models/mod.rs` next to its model: -->
스켈레톤에서 `User`에 대해 정의한 것처럼, 각 모델의 팩토리를 해당 모델 파일에서 모델 아래에 정의하세요. `src/models/mod.rs`에서 모델과 나란히 팩토리를 내보내세요:

```rust
// src/models/mod.rs
mod post;
mod user;

pub use post::{Post, PostFactory};
pub use user::{User, UserFactory};
```

<!-- The definition then sits next to the columns it fills, so when you add a required column, the error that the factory doesn't set it points at the same file. -->
이렇게 하면 정의가 값을 채우는 컬럼 바로 옆에 위치하므로, 필수 컬럼을 추가했을 때 팩토리가 해당 컬럼을 설정하지 않았다는 오류가 같은 파일을 가리킵니다.

<!-- `User::factory()` is a method on the model, so code that calls it imports `User`, not `UserFactory`. The export lets code name the factory's type, such as a seeder helper that takes one. -->
`User::factory()`는 모델의 메서드이므로, 이를 호출하는 코드는 `UserFactory`가 아니라 `User`를 가져옵니다. 내보내기를 통해 팩토리를 인자로 받는 시더 헬퍼 같은 코드에서 팩토리의 타입을 이름으로 참조할 수 있습니다.

<a name="parents-in-a-definition"></a>
<!-- ### Parents in a definition -->
### Parents in a definition

<!-- A definition sets every column that has no default, as any `create!` does. Leaving one out fails to compile, so a factory can't fall behind your schema. A `#[belongs_to]` relationship takes another factory, so each post gets a user of its own. This factory goes below the `Post` model: -->
정의는 모든 `create!`와 마찬가지로 기본값이 없는 모든 열을 설정합니다. 하나라도 빠뜨리면 컴파일에 실패하므로 팩토리가 스키마 변경을 따라가지 못하는 일이 없습니다. `#[belongs_to]` 관계는 다른 팩토리를 받으므로 각 게시물에는 자체 사용자가 생성됩니다. 이 팩토리는 `Post` 모델 아래에 작성합니다:

```rust
// src/models/post.rs
use laravel::model::{Faker, IntoCreate, create, factory};

use crate::models::User;

#[factory(Post)]
pub struct PostFactory;

impl PostFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Post> {
        create!(Post { title: fake.sentence(), body: fake.paragraph(), user: User::factory() })
    }
}
```

<!-- The user is created with the post, in its transaction. When an override, [`for_`](#belongs-to), or [`has`](#has-one-and-has-many) gives the post its user, the definition's `User::factory()` never runs. -->
사용자는 게시물과 함께 게시물의 트랜잭션 안에서 생성됩니다. 재정의, [`for_`](#belongs-to) 또는 [`has`](#has-one-and-has-many)로 게시물에 사용자를 지정하면 정의의 `User::factory()`는 실행되지 않습니다.

<!-- A [`#[morph_to]`](model-relationships.md#polymorphic-relationships) relationship takes a factory the same way, so a comment's definition may set `commentable: Post::factory()`, and an override such as `create!(Comment::factory() { commentable: &video })` puts the comment on a video instead. -->
[`#[morph_to]`](model-relationships.md#polymorphic-relationships) 관계도 같은 방식으로 팩토리를 받으므로 댓글 정의에서 `commentable: Post::factory()`를 설정할 수 있으며, `create!(Comment::factory() { commentable: &video })`와 같이 재정의하면 댓글이 대신 동영상에 연결됩니다.

<a name="factory-states"></a>
<!-- ### Factory states -->
### Factory states

<!-- A state is a change to the default row that tests may combine, such as a post that's published or a user who's suspended. Write each state as a method that returns `Self` and calls `state`. The closure gets the row's create and the `Faker`, and returns the create with the columns it changes: -->
상태는 게시된 게시물이나 정지된 사용자처럼 테스트에서 조합할 수 있는 기본 행에 대한 변경입니다. 각 상태를 `Self`를 반환하고 `state`를 호출하는 메서드로 작성합니다. 클로저는 행의 create와 `Faker`를 받아, 변경할 열을 설정한 create를 반환합니다:

```rust
// src/models/post.rs
use laravel::time::ToSpan;

impl PostFactory {
    pub fn published(self) -> Self {
        self.state(|post, _| post.published_at(laravel::now()))
    }

    pub fn scheduled(self) -> Self {
        self.state(|post, fake| post.published_at(fake.future(1.week())))
    }
}
```

<!-- States apply in the order you call them, after the definition, and a later value for a column replaces an earlier one. The closure runs once for each row, so a state that takes a value passes it to the setter by reference: -->
상태는 정의 이후에 호출한 순서대로 적용되며, 열에 나중에 지정한 값이 이전 값을 대체합니다. 클로저는 각 행마다 한 번씩 실행되므로 값을 받는 상태는 해당 값을 참조로 세터에 전달합니다:

```rust
impl PostFactory {
    pub fn titled(self, title: impl Into<String>) -> Self {
        let title = title.into();
        self.state(move |post, _| post.title(&title))
    }
}
```

<!-- A test that needs a one-off change may call `state` inline: -->
일회성 변경이 필요한 테스트에서는 `state`를 인라인으로 호출할 수 있습니다:

```rust
let post = Post::factory().state(|post, _| post.title("Draft")).create().await?;
```

<a name="creating-models-with-factories"></a>
<!-- ## Creating models with factories -->
## Creating models with factories

<!-- `create` returns the model's create, and awaiting it returns the model. `count` creates several rows together, and returns a `Vec`: -->
`create`는 모델의 create를 반환하며, 이를 await하면 모델이 반환됩니다. `count`는 여러 행을 함께 생성하고 `Vec`를 반환합니다:

```rust
use app::models::User;

let user = User::factory().create().await?;
let users = User::factory().unverified().count(3).create().await?;
```

<!-- Call the factory's own states before `count`. `count` returns a `Many<User>`, which has `state`, `sequence`, and the relationship methods below, but not your states, so `User::factory().count(3).unverified()` doesn't compile. -->
`count` 전에 팩토리 자체의 상태를 호출하세요. `count`는 `Many<User>`를 반환하며, 여기에는 `state`, `sequence` 및 아래의 관계 메서드가 있지만 직접 정의한 상태는 없으므로 `User::factory().count(3).unverified()`는 컴파일되지 않습니다.

<!-- Hooks and `Created` events run for every row. To mute the events, call `quietly` on the create: -->
훅과 `Created` 이벤트는 모든 행에 대해 실행됩니다. 이벤트를 발생시키지 않으려면 create에서 `quietly`를 호출하세요:

```rust
let users = User::factory().count(50).create().quietly().await?;
```

<a name="overriding-columns"></a>
<!-- ### Overriding columns -->
### Overriding columns

<!-- To set columns of your own, use `create!` with the factory in place of the model. The macro checks the column names and value types, as it does for any create: -->
열 값을 직접 설정하려면 모델 대신 팩토리를 넣어 `create!`를 사용하세요. 이 매크로는 다른 create에서와 마찬가지로 열 이름과 값의 타입을 검사합니다:

```rust
use laravel::model::create;

let taylor = create!(User::factory() { name: "Taylor", email: "taylor@laravel.com" }).await?;
```

<!-- A setter on the create does the same, which reads well after a state: -->
create의 세터도 같은 역할을 하며, 상태 뒤에 이어 쓰면 읽기 좋습니다:

```rust
let abigail = User::factory().unverified().create().name("Abigail").await?;
```

<!-- The create still takes [`has`](#has-one-and-has-many), so a row with columns of your own gets related models too: -->
create는 여전히 [`has`](#has-one-and-has-many)를 받으므로, 열 값을 직접 설정한 행에도 관련 모델을 추가할 수 있습니다:

```rust
let user = create!(User::factory() { name: "Taylor" }).has(User::posts, Post::factory().count(3)).await?;
```

<!-- To create several rows, each with values of its own, give `create!` a list: -->
각각 고유한 값을 가진 여러 행을 생성하려면 `create!`에 목록을 전달하세요:

```rust
let users = create!([User::factory() { name: "Taylor" }, User::factory() { name: "Abigail" }]).await?;
```

<a name="sequences"></a>
<!-- ### Sequences -->
### Sequences

<!-- A sequence varies a column from one row to the next. The closure gets the create, the `Faker`, and the row's index, counting from 0. This creates ten users and verifies every other one: -->
시퀀스는 행마다 열 값을 다르게 설정합니다. 클로저는 create, `Faker`, 그리고 0부터 시작하는 행 인덱스를 받습니다. 다음은 사용자 10명을 생성하고 한 명씩 건너뛰며 인증합니다:

```rust
let users = User::factory()
    .count(10)
    .sequence(|user, _, index| user.email_verified_at((index % 2 == 0).then(laravel::now)))
    .create()
    .await?;
```

<a name="factory-relationships"></a>
<!-- ## Factory relationships -->
## Factory relationships

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- `for_` gives every row the same parent, through a `#[belongs_to]` relationship. It takes a model or a factory: -->
`for_`는 `#[belongs_to]` 관계를 통해 모든 행에 동일한 부모를 지정합니다. 모델 또는 팩토리를 인수로 받습니다:

```rust
let user = User::factory().create().await?;

let posts = Post::factory().count(3).for_(Post::user, &user).create().await?;
let posts = Post::factory().count(3).for_(Post::user, User::factory().unverified()).create().await?;
```

<!-- The first call gives all three posts to `user`. The second creates one unverified user and gives it all three posts. In both, the definition's `user: User::factory()` doesn't run, so no other user is created. -->
첫 번째 호출은 게시물 세 개를 모두 `user`에 연결합니다. 두 번째 호출은 인증되지 않은 사용자 한 명을 생성하고 게시물 세 개를 모두 해당 사용자에게 연결합니다. 두 경우 모두 정의에 있는 `user: User::factory()`이 실행되지 않으므로 다른 사용자는 생성되지 않습니다.

<!-- `for_` also takes a [`#[morph_to]`](model-relationships.md#polymorphic-relationships) relationship and a model or factory of any type its enum lists, so every comment can go on one video: -->
`for_`은 [`#[morph_to]`](model-relationships.md#polymorphic-relationships) 관계와 해당 열거형에 나열된 모든 타입의 모델 또는 팩토리도 받으므로, 모든 댓글을 동영상 하나에 연결할 수 있습니다:

```rust
let comments = Comment::factory().count(3).for_(Comment::commentable, &video).create().await?;
let comments = Comment::factory().count(3).for_(Comment::commentable, Post::factory()).create().await?;
```

<!-- `Post::user` is the relationship's typed method, as in `with(Post::user)`. A relationship that isn't a `#[belongs_to]` or `#[morph_to]` of `Post` fails to compile, and so does a create such as `create!(User { .. })` in place of the model or factory. A create makes one user, while a factory makes a new one for each `create`. When a model has relationships of several kinds to one model, such as a category's `parent` and `children`, the compiler can't tell them apart, so passing `Category::children` to `for_` panics with the fix instead. -->
`Post::user`은 `with(Post::user)`에서처럼 관계의 타입이 지정된 메서드입니다. `Post`의 `#[belongs_to]` 또는 `#[morph_to]`이 아닌 관계는 컴파일에 실패하며, 모델이나 팩토리 대신 `create!(User { .. })` 같은 create를 사용해도 컴파일에 실패합니다. create는 사용자 한 명을 생성하지만, 팩토리는 각 `create`마다 새 사용자를 생성합니다. 범주의 `parent`과 `children`처럼 모델이 하나의 모델에 대해 여러 종류의 관계를 가지면 컴파일러는 이를 구분할 수 없으므로, `Category::children`을 `for_`에 전달하면 대신 해결 방법과 함께 패닉이 발생합니다.

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- `has` creates related models for each row, through a `#[has_one]` or `#[has_many]` relationship: -->
`has`은 `#[has_one]` 또는 `#[has_many]` 관계를 통해 각 행에 대한 관련 모델을 생성합니다:

```rust
let user = User::factory().has(User::posts, Post::factory().published().count(3)).create().await?;

assert_eq!(user.posts.len(), 3);
```

<!-- Each post's `user_id` is the new user's key. The models a factory creates come back holding the relationships it wrote, so `user.posts` reads the three posts without a `load` query, and each post's `user` reads the new user. A child created through a `#[morph_one]` or `#[morph_many]` holds its parent in its `#[morph_to]` field the same way, so each comment of `Post::factory().has(Post::comments, ..)` reads its post from `commentable`. `has` nests, and it works after `count`: -->
각 게시물의 `user_id`은 새 사용자의 키입니다. 팩토리가 생성한 모델은 팩토리가 기록한 관계를 보유한 상태로 반환되므로, `user.posts`은 `load` 쿼리 없이 게시물 세 개를 읽고, 각 게시물의 `user`은 새 사용자를 읽습니다. `#[morph_one]` 또는 `#[morph_many]`를 통해 생성된 자식도 같은 방식으로 `#[morph_to]` 필드에 부모를 보유하므로, `Post::factory().has(Post::comments, ..)`의 각 댓글은 `commentable`에서 자신의 게시물을 읽습니다. `has`은 중첩할 수 있으며, `count` 뒤에서도 작동합니다:

```rust
let users = User::factory()
    .count(5)
    .has(User::posts, Post::factory().count(3).has(Post::comments, Comment::factory().count(2)))
    .create()
    .await?;
```

<!-- This creates 5 users, 15 posts, and 30 comments in one transaction. `has` takes only a factory of the relationship's model, so `has(User::posts, Comment::factory())` fails to compile. -->
이렇게 하면 하나의 트랜잭션에서 사용자 5명, 게시물 15개, 댓글 30개가 생성됩니다. `has`은 관계의 모델에 대한 팩토리만 받으므로, `has(User::posts, Comment::factory())`은 컴파일에 실패합니다.

<!-- A [`#[has_one]`](model-relationships.md#has-one-and-has-many) relationship holds one model, such as a user's `profile: HasOne<Option<Profile>>`, so `has` takes one factory through it, not `count` of one: -->
[`#[has_one]`](model-relationships.md#has-one-and-has-many) 관계는 사용자의 `profile: HasOne<Option<Profile>>`처럼 모델 하나를 보유하므로, `has`은 이 관계를 통해 값이 1인 `count`이 아니라 팩토리 하나를 받습니다:

```rust
let user = User::factory().has(User::profile, Profile::factory()).create().await?;
```

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- Through a `#[belongs_to_many]` relationship, `has` creates the related models and their join rows, or attaches models that exist: -->
`#[belongs_to_many]` 관계를 통해 `has`은 관련 모델과 해당 조인 행을 생성하거나, 기존 모델을 연결합니다:

```rust
let post = Post::factory().has(Post::tags, Tag::factory().count(3)).create().await?;

let tags = Tag::factory().count(3).create().await?;
let posts = Post::factory().count(5).has(Post::tags, &tags).create().await?;
```

<!-- The second call attaches the same three tags to each of the five posts, and the created posts hold their tags. Like [`attach`](model-relationships.md#attaching-and-syncing-join-rows), `has` takes the models alone or in an array, `Vec`, or slice, by value or by reference, such as `[&rust, &release]` or `vec![&rust]`. To set columns on the join rows, pass a pair of the related models and their [`db::values!`](queries.md#inserts), as [`attach`](model-relationships.md#attaching-and-syncing-join-rows) takes: -->
두 번째 호출은 다섯 게시물 각각에 동일한 태그 세 개를 연결하며, 생성된 게시물은 자신의 태그를 보유합니다. [`attach`](model-relationships.md#attaching-and-syncing-join-rows)와 마찬가지로, `has`은 모델을 개별적으로 또는 배열, `Vec`, 슬라이스 형태로 받으며, `[&rust, &release]` 또는 `vec![&rust]`처럼 값이나 참조로 받습니다. 조인 행의 열을 설정하려면 [`attach`](model-relationships.md#attaching-and-syncing-join-rows)이 받는 것처럼 관련 모델과 해당 [`db::values!`](queries.md#inserts)를 쌍으로 전달하세요:

```rust
use laravel::db;

let post = Post::factory().has(Post::tags, (Tag::factory().count(2), db::values! { pinned: true })).create().await?;
```

<!-- For values that vary by the related model's position, pass a closure of the index instead: -->
관련 모델의 위치에 따라 값이 달라지는 경우, 대신 인덱스를 받는 클로저를 전달하세요:

```rust
let post = Post::factory()
    .has(Post::tags, (&tags, |index: usize| db::values! { pinned: index == 0 }))
    .create()
    .await?;
```

<!-- When the relationship has a [join row](model-relationships.md#reading-join-row-columns), such as `BelongsToMany<Role, Membership>`, pass its values with `joined!` instead: -->
관계에 `BelongsToMany<Role, Membership>`과 같은 [join row](model-relationships.md#reading-join-row-columns)가 있는 경우, 대신 `joined!`로 값을 전달하세요:

```rust
use laravel::model::joined;

let user = User::factory()
    .has(User::roles, (Role::factory(), joined!(Membership { level: "owner" })))
    .create()
    .await?;
```

<!-- The factory doesn't read the join rows back, so call `load(User::roles)` before you read them. -->
팩토리는 조인 행을 다시 읽어 오지 않으므로, 조인 행을 읽기 전에 `load(User::roles)`를 호출하세요.

<!-- `has` works the same way through [`#[morph_to_many]` and `#[morphed_by_many]`](model-relationships.md#many-to-many-polymorphic-relationships) relationships, and writes the type column of each join row. A relationship declared with a join row, such as `MorphToMany<Tag, Tagging>`, doesn't hold the tags it created either, so call `load(Post::tags)` before you read them. -->
`has`는 [`#[morph_to_many]` and `#[morphed_by_many]`](model-relationships.md#many-to-many-polymorphic-relationships) 관계에서도 동일하게 작동하며, 각 조인 행의 타입 열을 기록합니다. `MorphToMany<Tag, Tagging>`처럼 조인 행을 사용해 선언한 관계도 생성한 태그를 보유하지 않으므로, 태그를 읽기 전에 `load(Post::tags)`를 호출하세요.

<a name="recycling-models"></a>
<!-- ### Recycling models -->
### Recycling models

<!-- A comment belongs to a post and a user, and the post belongs to a user too. Without help, `Comment::factory().create()` creates two users: the comment's author and the post's author. `recycle` gives every factory in the create, including nested parents and children, an existing model wherever it would create one of that model: -->
댓글은 게시물과 사용자에 속하며, 게시물도 사용자에 속합니다. 별도의 조치가 없으면 `Comment::factory().create()`는 댓글 작성자와 게시물 작성자라는 두 명의 사용자를 생성합니다. `recycle`은 중첩된 부모와 자식을 포함하여 생성 작업에 참여하는 모든 팩토리에서 해당 모델의 인스턴스를 생성하려는 곳마다 기존 모델을 제공합니다:

```rust
let user = User::factory().create().await?;

let comments = Comment::factory().count(3).recycle(&user).create().await?;
```

<!-- Every comment and every post belong to `user`. `recycle` also reaches the factory that you pass to `for_`, so `Comment::factory().for_(Comment::post, Post::factory()).recycle(&user)` creates one post for `user`. It also takes a list, such as `&users`, and picks one of its models at random for each parent. -->
모든 댓글과 모든 게시물은 `user`에 속합니다. `recycle`은 `for_`에 전달한 팩토리에도 적용되므로, `Comment::factory().for_(Comment::post, Post::factory()).recycle(&user)`는 `user`에 대한 게시물 하나를 생성합니다. 또한 `&users`와 같은 목록도 받으며, 각 부모에 대해 목록의 모델 중 하나를 무작위로 선택합니다.

<!-- `recycle` works on a create with overrides too, before or after the braces: -->
`recycle`는 값을 재정의하는 생성 작업에서도 중괄호 앞이나 뒤에서 작동합니다:

```rust
let comment = create!(Comment::factory() { body: "Thanks!" }).recycle(&user).await?;
```

<a name="after-creating-callbacks"></a>
<!-- ## After creating callbacks -->
## After creating callbacks

<!-- Some rows need work that isn't a column or a related model of this factory, such as linking a role that other users share. `after_creating` runs a closure with each model the factory creates, inside the create's transaction: -->
일부 행에는 다른 사용자들과 공유하는 역할을 연결하는 것처럼, 이 팩토리의 컬럼이나 관련 모델에 해당하지 않는 작업이 필요합니다. `after_creating`는 생성 작업의 트랜잭션 안에서 팩토리가 생성하는 각 모델에 대해 클로저를 실행합니다:

```rust
// src/models/user.rs
use crate::models::Role;

impl UserFactory {
    pub fn admin(self) -> Self {
        self.after_creating(|user| async move {
            let role = Role::first_or_create(Role::name.eq("admin"), create!(Role { name: "admin" })).await?;
            user.roles().attach(&role).await?;

            Ok(())
        })
    }
}
```

<!-- The model holds the relationships the factory wrote. An error from the closure rolls the create back, and the caller gets the error. -->
모델은 팩토리가 기록한 관계를 보유합니다. 클로저에서 오류가 발생하면 생성 작업이 롤백되고 호출자에게 오류가 전달됩니다.

<a name="inserting-many-rows"></a>
<!-- ## Inserting many rows -->
## Inserting many rows

<!-- A seeder that needs thousands of rows doesn't need each one back as a model. `insert` writes the rows with multi-row inserts and returns nothing: -->
수천 개의 행이 필요한 시더는 각 행을 모델로 돌려받을 필요가 없습니다. `insert`는 다중 행 삽입으로 행을 기록하며 아무것도 반환하지 않습니다:

```rust
let users = User::factory().count(10).create().await?;
let posts = Post::factory().count(50).recycle(&users).create().await?;

Comment::factory().count(10_000).recycle(&users).recycle(&posts).insert().await?;
```

<!-- `insert` sets timestamps, and runs no hooks, no events, and no `after_creating` callbacks. It can't create related models, so give it parents that exist: recycle them, pass a model to `for_`, or set the foreign key in a state. Otherwise it fails before it writes. -->
`insert`는 타임스탬프를 설정하며 훅, 이벤트, `after_creating` 콜백을 실행하지 않습니다. 관련 모델을 생성할 수 없으므로 기존 부모 모델을 제공해야 합니다. 부모 모델을 재사용하거나, `for_`에 모델을 전달하거나, 상태에서 외래 키를 설정하세요. 그렇지 않으면 기록하기 전에 실패합니다.

<a name="fake-data"></a>
<!-- ## Fake data -->
## Fake data

<!-- A factory's definition, states, and sequences receive a `Faker`, which makes random values that look like real data. The values differ on every run: -->
팩토리의 정의, 상태, 시퀀스는 실제 데이터처럼 보이는 임의의 값을 만드는 `Faker`를 전달받습니다. 값은 실행할 때마다 달라집니다:

<!--
| Method | Returns |
| --- | --- |
| `name()`, `first_name()`, `last_name()`, `user_name()` | A person's name, or part of one |
| `email()` | An address at `example.com`, `example.org`, or `example.net`, which can't receive mail |
| `word()`, `sentence()`, `paragraph()`, `paragraphs(3)` | Lorem ipsum text |
| `number(1..=100)` | An integer in the range |
| `boolean(25)` | `true` 25% of the time |
| `pick(&["draft", "review", "live"])` | One of the items |
| `past(30.days())`, `future(1.week())` | A `Timestamp` before or after `laravel::now()` |
| `company()`, `city()`, `street_address()`, `phone_number()`, `url()` | Address book data |
| `uuid()`, `alphanumeric(10)` | Identifiers |
-->
| 메서드 | 반환값 |
| --- | --- |
| `name()`, `first_name()`, `last_name()`, `user_name()` | 사람의 이름 또는 이름의 일부 |
| `email()` | 메일을 수신할 수 없는 `example.com`, `example.org` 또는 `example.net`의 주소 |
| `word()`, `sentence()`, `paragraph()`, `paragraphs(3)` | Lorem ipsum 텍스트 |
| `number(1..=100)` | 범위 내의 정수 |
| `boolean(25)` | 25%의 확률로 `true` |
| `pick(&["draft", "review", "live"])` | 항목 중 하나 |
| `past(30.days())`, `future(1.week())` | `laravel::now()` 이전 또는 이후의 `Timestamp` |
| `company()`, `city()`, `street_address()`, `phone_number()`, `url()` | 주소록 데이터 |
| `uuid()`, `alphanumeric(10)` | 식별자 |

<a name="unique-values"></a>
<!-- ### Unique values -->
### Unique values

<!-- For a column with a unique index, such as `email`, call `unique()` first. Its values don't repeat within the application: -->
`email`처럼 고유 인덱스가 있는 열에는 먼저 `unique()`을 호출하세요. 이 값들은 애플리케이션 내에서 중복되지 않습니다:

```rust
create!(User { name: fake.name(), email: fake.unique().email(), password: "password" })
```

<!-- When a value repeats a few times in a row, `unique()` adds a number to it, as in `ayla.hirthe.2@example.net`, so it doesn't run out. `unique().number(..)` and `unique().alphanumeric(..)` can't add a number, so they panic once they've given out nearly every value they can make. `unique()` knows only the values it made, not the rows already in the table. -->
값이 몇 번 연속으로 반복되면 `unique()`은 `ayla.hirthe.2@example.net`처럼 값에 숫자를 추가하여 값이 고갈되지 않도록 합니다. `unique().number(..)`와 `unique().alphanumeric(..)`은 숫자를 추가할 수 없으므로 생성할 수 있는 거의 모든 값을 반환하고 나면 패닉이 발생합니다. `unique()`는 자신이 만든 값만 알고 있으며, 테이블에 이미 있는 행은 알지 못합니다.

<a name="passwords"></a>
<!-- ### Passwords -->
### Passwords

<!-- A factory that sets a `PasswordHash` column from text, such as `password: "password"`, hashes each password once per application, and every later row reuses the hash. Creating 1,000 users costs one bcrypt hash instead of 1,000. A create outside a factory still hashes every password. -->
`password: "password"`처럼 텍스트로 `PasswordHash` 열을 설정하는 팩토리는 애플리케이션당 각 비밀번호를 한 번씩 해시하고, 이후의 모든 행은 해당 해시를 재사용합니다. 사용자 1,000명을 생성할 때 bcrypt 해시 연산은 1,000번이 아닌 한 번만 수행됩니다. 팩토리 외부에서 생성할 때는 여전히 모든 비밀번호를 해시합니다.

<a name="testing-with-factories"></a>
<!-- ## Testing with factories -->
## Testing with factories

<!-- In a test, create the rows you need with factories, make your request, then check the database. `assert_model_exists` and `assert_model_missing` find a model's row by its key, and join the other [database assertions](testing.md#testing-the-database): -->
테스트에서는 팩토리로 필요한 행을 생성하고 요청을 보낸 다음 데이터베이스를 확인하세요. `assert_model_exists`와 `assert_model_missing`은 모델의 키로 해당 행을 찾으며, 다른 [database assertions](testing.md#testing-the-database)와 함께 사용할 수 있습니다:

```rust
// tests/posts.rs
use laravel::testing::prelude::*;

use app::models::{Post, User};

#[laravel::test]
async fn users_can_delete_their_posts(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let post = Post::factory().for_(Post::user, &user).create().await?;

    app.delete(&format!("/posts/{}", post.id)).acting_as(&user).await.assert_redirect();

    app.assert_model_missing(&post).await;

    Ok(())
}
```

<!-- Fake values change on every run, so assert the values your test set, or read them from the models the factory returned, as in `user.email`. -->
가짜 값은 실행할 때마다 달라지므로, 테스트에서 설정한 값을 검증하거나 `user.email`처럼 팩토리가 반환한 모델에서 값을 읽으세요.
