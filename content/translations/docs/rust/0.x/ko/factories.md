<!-- # Database: Model Factories -->
# Database: Model Factories

- [Introduction](#introduction)
- [Defining factories](#defining-factories)
    - [Where factories live](#where-factories-live)
    - [Parents in a definition](#parents-in-a-definition)
    - [Factory states](#factory-states)
- [Creating models with factories](#creating-models-with-factories)
    - [Overriding columns](#overriding-columns)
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

<!-- When testing your application or seeding your database, you often need realistic records to work with, such as a user and post for an authorization test or fifty users for a local demo. Spelling out every required column in every test adds boilerplate and makes adding a new required column break unrelated tests. -->
애플리케이션 테스트나 데이터베이스 시딩에는 인가 테스트용 사용자와 게시물, 로컬 데모용 사용자 50명처럼 실제와 유사한 레코드가 자주 필요합니다. 모든 테스트에서 필수 컬럼을 일일이 지정하면 반복 코드가 늘고 새 필수 컬럼을 추가할 때 관련 없는 테스트까지 실패합니다.

<!-- Model factories define sensible defaults for each model so your tests and seeders only specify the columns they care about: -->
모델 팩토리는 각 모델에 적절한 기본값을 정의하므로 테스트와 시더는 필요한 컬럼만 지정하면 됩니다.

```rust
let user = User::factory().create().await?;

let posts = Post::factory()
    .count(3)
    .for_(Post::user, &user)
    .create()
    .await?;
```

<!-- New applications include a factory for the `User` model right below the model definition: -->
새 애플리케이션에는 모델 정의 바로 아래에 `User` 모델의 팩토리가 포함됩니다.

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

<!-- A factory is a unit struct annotated with `#[factory(User)]`, which generates `User::factory()` on the model. Its `definition` method receives a `Faker` instance for generating [fake data](#fake-data) and returns the default attributes as a [`create!`](models.md#creating-models) expression. Additional methods on the factory define reusable [states](#factory-states). -->
팩토리는 `#[factory(User)]`를 지정한 유닛 구조체로, 모델에 `User::factory()`를 생성합니다. `definition` 메서드는 [fake data](#fake-data)를 생성하는 `Faker` 인스턴스를 받고 기본 속성을 [`create!`](models.md#creating-models) 표현식으로 반환합니다. 팩토리의 추가 메서드로 재사용할 [states](#factory-states)를 정의합니다.

<!-- Because `User::factory().create()` produces the same create builder as `create!(User { .. })`, model hooks, events, and [nested creates](models.md#creating-related-models-together) all run automatically. Each `create()` call executes inside a single transaction, so parent and child records commit or roll back together. -->
`User::factory().create()`는 `create!(User { .. })`와 같은 생성 빌더를 만들므로 모델 훅, 이벤트, [nested creates](models.md#creating-related-models-together)가 모두 자동으로 실행됩니다. 각 `create()` 호출은 단일 트랜잭션에서 실행되므로 부모와 자식 레코드가 함께 커밋되거나 롤백됩니다.

<a name="defining-factories"></a>
<!-- ## Defining factories -->
## Defining factories

<a name="where-factories-live"></a>
<!-- ### Where factories live -->
### Where factories live

<!-- Define each model's factory directly below its model struct (as `User` does) and re-export it from `src/models/mod.rs`: -->
`User`처럼 각 모델 구조체 바로 아래에 팩토리를 정의하고 `src/models/mod.rs`에서 재노출하세요.

```rust
// src/models/mod.rs
mod post;
mod user;

pub use post::{Post, PostFactory};
pub use user::{User, UserFactory};
```

<!-- Keeping the factory next to the model means that when you add a new required column, the compiler error pointing to the factory is right in the same file. -->
팩토리를 모델 옆에 두면 새 필수 컬럼을 추가했을 때 팩토리를 가리키는 컴파일러 오류가 같은 파일에 표시됩니다.

<!-- Callers using `User::factory()` only need to import `User`; exporting `UserFactory` allows helper functions and seeders to reference the factory type directly. -->
`User::factory()`를 호출하는 코드는 `User`만 임포트하면 됩니다. `UserFactory`를 노출하면 헬퍼 함수와 시더가 팩토리 타입을 직접 참조할 수 있습니다.

<a name="parents-in-a-definition"></a>
<!-- ### Parents in a definition -->
### Parents in a definition

<!-- Like any `create!` call, a factory definition must provide every required column without a database default, ensuring your factories stay in sync with your schema at compile time. For a `#[belongs_to]` relationship, you may assign another factory so each created post automatically gets its own author: -->
모든 `create!` 호출처럼 팩토리 정의는 데이터베이스 기본값이 없는 모든 필수 컬럼을 제공해야 하므로, 컴파일 시점에 팩토리와 스키마의 일치를 보장합니다. `#[belongs_to]` 연관관계에는 다른 팩토리를 할당하여 생성되는 각 게시물에 작성자를 자동으로 만들 수 있습니다.

```rust
// src/models/post.rs
use laravel::model::{Faker, IntoCreate, create, factory};

use crate::models::User;

#[factory(Post)]
pub struct PostFactory;

impl PostFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Post> {
        create!(Post {
            user: User::factory(),
            title: fake.sentence(),
            body: fake.paragraph(),
        })
    }
}
```

<!-- The parent user is inserted alongside the post in the same transaction. Whenever a caller supplies an existing user through an override, [`for_`](#belongs-to), or [`has`](#has-one-and-has-many), Laravel skips the definition's `User::factory()` completely. -->
부모 사용자는 게시물과 함께 같은 트랜잭션에서 삽입됩니다. 호출자가 재정의, [`for_`](#belongs-to), [`has`](#has-one-and-has-many)를 통해 기존 사용자를 제공하면 Laravel은 정의의 `User::factory()`를 완전히 건너뜁니다.

<!-- [`#[morph_to]`](model-relationships.md#polymorphic-relationships) relationships also accept a factory, so a comment's definition may set `commentable: Post::factory()` while an override like `create!(Comment::factory() { commentable: &video })` attaches the comment to a video instead. -->
[`#[morph_to]`](model-relationships.md#polymorphic-relationships) 연관관계도 팩토리를 받으므로 댓글 정의에 `commentable: Post::factory()`를 설정할 수 있으며, `create!(Comment::factory() { commentable: &video })` 같은 재정의로 댓글을 동영상에 연결할 수도 있습니다.

<a name="factory-states"></a>
<!-- ### Factory states -->
### Factory states

<!-- Factory states let you define reusable modifications to a model's default attributes, like a published post or a suspended user. Write each state as a method returning `Self` that calls `self.state(...)`, passing a closure that receives the create builder and `Faker`: -->
팩토리 상태를 사용하면 게시된 게시물이나 정지된 사용자처럼 모델의 기본 속성에 적용할 재사용 가능한 변경 사항을 정의할 수 있습니다. 각 상태는 `Self`을 반환하고 `self.state(...)`을 호출하는 메서드로 작성하며, 생성 빌더와 `Faker`을 받는 클로저를 전달합니다:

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

<!-- States run after `definition` in the order you chain them, with later states overriding earlier values for the same column. Because the closure executes once per created row, capture any state parameter by value and pass it to the column setter by reference: -->
상태는 `definition` 뒤에 체인 순서대로 실행되며, 나중 상태가 같은 컬럼의 이전 값을 덮어씁니다. 클로저는 생성되는 행마다 한 번씩 실행되므로 상태 파라미터를 값으로 캡처하고 컬럼 세터에는 참조로 전달하세요.

```rust
impl PostFactory {
    pub fn titled(self, title: impl Into<String>) -> Self {
        let title = title.into();
        self.state(move |post, _| post.title(&title))
    }
}
```

<!-- For a one-off tweak inside a test, call `state` inline: -->
테스트 안에서 일회성으로 변경하려면 `state`를 인라인으로 호출하세요.

```rust
let post = Post::factory()
    .state(|post, _| post.title("Draft"))
    .create()
    .await?;
```

<a name="creating-models-with-factories"></a>
<!-- ## Creating models with factories -->
## Creating models with factories

<!-- Call `create()` and await it to insert a model and return it, or chain `count(n)` before `create()` to insert multiple records and return a `Vec`: -->
모델을 삽입하고 반환하려면 `create()`를 호출하고 기다리세요. 여러 레코드를 삽입하여 `Vec`로 반환하려면 `create()` 앞에 `count(n)`을 연결하세요.

```rust
use app::models::User;

let user = User::factory().create().await?;

let users = User::factory()
    .unverified()
    .count(3)
    .create()
    .await?;
```

<!-- Always call custom factory state methods before `count`. Calling `count` transitions the builder into `Many<User>`, which supports `state`, `sequence`, and relationship helpers, but not custom methods defined on `UserFactory` (so `User::factory().count(3).unverified()` will not compile). -->
사용자 정의 팩토리 상태 메서드는 항상 `count` 전에 호출하세요. `count` 호출은 빌더를 `Many<User>`로 전환합니다. 이 타입은 `state`, `sequence`, 연관관계 헬퍼를 지원하지만 `UserFactory`에 정의한 사용자 정의 메서드는 지원하지 않습니다. 따라서 `User::factory().count(3).unverified()`는 컴파일되지 않습니다.

<!-- Model hooks and `Created` events fire for every created record. To suppress events when creating models, chain `quietly()`: -->
생성된 각 레코드에 모델 훅과 `Created` 이벤트가 실행됩니다. 생성 중 이벤트를 억제하려면 `quietly()`를 연결하세요.

```rust
let users = User::factory().count(50).create().quietly().await?;
```

<!--
> [!NOTE]
> When running factories inside a [database seeder](seeding.md#muting-model-events), you can mute model events for the entire seeder using `#[seeder(without_events)]` instead of chaining `quietly()` on each call.
-->
> [!NOTE]
> [database seeder](seeding.md#muting-model-events) 내에서 팩토리를 실행할 때는 각 호출에 `quietly()`을 체이닝하는 대신 `#[seeder(without_events)]`을 사용하여 시더 전체의 모델 이벤트를 비활성화할 수 있습니다.

<a name="overriding-columns"></a>
<!-- ### Overriding columns -->
### Overriding columns

<!-- To override specific attributes when creating a record, pass the factory to `create!`. Column names and value types are still checked at compile time: -->
레코드 생성 시 특정 속성을 덮어쓰려면 팩토리를 `create!`에 전달하세요. 컬럼 이름과 값 타입은 계속 컴파일 시점에 검사됩니다.

```rust
use laravel::model::create;

let taylor = create!(User::factory() {
    name: "Taylor",
    email: "taylor@laravel.com",
})
.await?;
```

<!-- You may also chain column setters directly after `create()`, which pairs naturally with factory states: -->
`create()` 뒤에 컬럼 세터를 직접 연결할 수도 있으며 팩토리 상태와 자연스럽게 함께 사용할 수 있습니다.

```rust
let abigail = User::factory()
    .unverified()
    .create()
    .name("Abigail")
    .await?;
```

<!-- You can combine attribute overrides with [`has`](#has-one-and-has-many) to create related models at the same time: -->
속성 재정의와 [`has`](#has-one-and-has-many)를 조합하여 관련 모델을 함께 생성할 수 있습니다.

```rust
let user = create!(User::factory() { name: "Taylor" })
    .has(User::posts, Post::factory().count(3))
    .await?;
```

<!-- To create multiple records with distinct overrides, pass a list to `create!`: -->
각기 다른 재정의 값을 가진 여러 레코드를 생성하려면 `create!`에 목록을 전달하세요.

```rust
let users = create!([
    User::factory() { name: "Taylor" },
    User::factory() { name: "Abigail" },
])
.await?;
```

<a name="sequences"></a>
<!-- ### Sequences -->
### Sequences

<!-- Use `sequence` when an attribute should vary from one generated record to the next. The closure receives the create builder, `Faker`, and the zero-based row index. For example, this creates ten users with every second user verified: -->
생성되는 레코드마다 속성이 달라야 하면 `sequence`를 사용하세요. 클로저는 생성 빌더, `Faker`, 0부터 시작하는 행 인덱스를 받습니다. 예를 들어 다음 코드는 사용자를 10명 생성하면서 두 번째 사용자마다 인증된 상태로 만듭니다.

```rust
let users = User::factory()
    .count(10)
    .sequence(|user, _, index| {
        user.email_verified_at((index % 2 == 0).then(laravel::now))
    })
    .create()
    .await?;
```

<a name="factory-relationships"></a>
<!-- ## Factory relationships -->
## Factory relationships

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- Use `has` to create related child models for each parent record through a `#[has_one]` or `#[has_many]` relationship: -->
`#[has_one]` 또는 `#[has_many]` 연관관계를 통해 각 부모에 관련 자식 모델을 생성하려면 `has`를 사용하세요.

```rust
let user = User::factory()
    .has(User::posts, Post::factory().published().count(3))
    .create()
    .await?;

assert_eq!(user.posts.len(), 3);
```

<!-- Laravel sets each child's foreign key to the new parent's ID and hydrates the relationship on the returned models automatically, so `user.posts` holds the three posts and each post's `user` holds the new user without extra queries. Children created through `#[morph_one]` or `#[morph_many]` also populate their `#[morph_to]` field automatically. You may nest `has` calls and combine them with `count` to build multi-level trees: -->
Laravel은 각 자식의 외래 키를 새 부모 ID로 설정하고 반환 모델에 연관관계를 자동으로 채웁니다. 따라서 추가 쿼리 없이 `user.posts`에 게시물 3개가 담기고 각 게시물의 `user`에 새 사용자가 담깁니다. `#[morph_one]`이나 `#[morph_many]`로 생성한 자식도 `#[morph_to]` 필드가 자동으로 채워집니다. `has`를 중첩하고 `count`와 조합하여 다단계 트리를 만들 수 있습니다.

```rust
let users = User::factory()
    .count(5)
    .has(
        User::posts,
        Post::factory()
            .count(3)
            .has(Post::comments, Comment::factory().count(2)),
    )
    .create()
    .await?;
```

<!-- This creates 5 users, 15 posts, and 30 comments in one transaction. Passing a factory for the wrong model type (for example, `has(User::posts, Comment::factory())`) fails to compile. -->
이렇게 하면 하나의 트랜잭션에서 사용자 5명, 게시물 15개, 댓글 30개가 생성됩니다. 잘못된 모델 타입의 팩토리를 전달하면(예: `has(User::posts, Comment::factory())`) 컴파일에 실패합니다.

<!-- Because a [`#[has_one]`](model-relationships.md#has-one-and-has-many) relationship holds a single record (like `profile: HasOne<Option<Profile>>`), pass a single factory without `count`: -->
[`#[has_one]`](model-relationships.md#has-one-and-has-many) 관계는 단일 레코드를 담으므로(예: `profile: HasOne<Option<Profile>>`), `count` 없이 단일 팩토리를 전달하세요:

```rust
let user = User::factory()
    .has(User::profile, Profile::factory())
    .create()
    .await?;
```

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- Use `for_` to associate created models with a shared parent through a `#[belongs_to]` relationship. It accepts either an existing model or another factory: -->
`#[belongs_to]` 연관관계를 통해 생성 모델을 공유 부모에 연결하려면 `for_`를 사용하세요. 기존 모델이나 다른 팩토리를 받을 수 있습니다.

```rust
let user = User::factory().create().await?;

let posts = Post::factory()
    .count(3)
    .for_(Post::user, &user)
    .create()
    .await?;

let posts = Post::factory()
    .count(3)
    .for_(Post::user, User::factory().unverified())
    .create()
    .await?;
```

<!-- The first call associates all three posts with `user`. The second creates a single unverified user and assigns all three posts to that user. In both cases, the definition's default `user: User::factory()` is skipped so no extra users are created. -->
첫 호출은 게시물 3개를 모두 `user`에 연결합니다. 두 번째 호출은 미인증 사용자 한 명을 만들고 게시물 3개를 모두 그 사용자에 할당합니다. 두 경우 모두 정의의 기본값 `user: User::factory()`를 건너뛰므로 추가 사용자가 생성되지 않습니다.

<!-- `for_` also supports [`#[morph_to]`](model-relationships.md#polymorphic-relationships) relationships with any target model or factory listed in the polymorphic enum: -->
`for_`는 다형성 열거형에 나열된 대상 모델이나 팩토리를 사용한 [`#[morph_to]`](model-relationships.md#polymorphic-relationships) 연관관계도 지원합니다.

```rust
let comments = Comment::factory()
    .count(3)
    .for_(Comment::commentable, &video)
    .create()
    .await?;

let comments = Comment::factory()
    .count(3)
    .for_(Comment::commentable, Post::factory())
    .create()
    .await?;
```

<!-- The first argument must be a `#[belongs_to]` or `#[morph_to]` relationship descriptor on the model (like `Post::user`), and passing a `create!` expression instead of a model or factory fails to compile. If a model has multiple relationships to the same target type (for example, a category's `parent` and `children`), passing the wrong direction (`Category::children`) panics with a message pointing to the fix. -->
첫 번째 인수는 모델의 `#[belongs_to]` 또는 `#[morph_to]` 관계 디스크립터(예: `Post::user`)여야 하며, 모델이나 팩토리 대신 `create!` 표현식을 전달하면 컴파일에 실패합니다. 모델에 동일한 대상 타입을 가리키는 관계가 여러 개 있는 경우(예: 카테고리의 `parent` 및 `children`), 잘못된 방향(`Category::children`)을 전달하면 해결 방법을 안내하는 메시지와 함께 패닉이 발생합니다.

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- When called on a `#[belongs_to_many]` relationship, `has` either creates new related models and attaches them via the join table, or attaches existing models: -->
`#[belongs_to_many]` 연관관계에서 `has`를 호출하면 관련 모델을 새로 만들어 중간 테이블로 연결하거나 기존 모델을 연결합니다.

```rust
let post = Post::factory()
    .has(Post::tags, Tag::factory().count(3))
    .create()
    .await?;

let tags = Tag::factory().count(3).create().await?;

let posts = Post::factory()
    .count(5)
    .has(Post::tags, &tags)
    .create()
    .await?;
```

<!-- The second call attaches the same three tags to every one of the five posts, with `post.tags` populated on each returned post. Just like [`attach`](model-relationships.md#attaching-and-syncing-join-rows), `has` accepts a single model, an array, a `Vec`, or a slice by value or by reference. To populate extra columns on the join table, pass a tuple containing the related models and [`db::values!`](queries.md#inserts): -->
두 번째 호출은 같은 태그 3개를 게시물 5개 모두에 연결하고 반환된 각 게시물의 `post.tags`를 채웁니다. [`attach`](model-relationships.md#attaching-and-syncing-join-rows)처럼 `has`는 단일 모델, 배열, `Vec`, 슬라이스를 값이나 참조로 받습니다. 중간 테이블의 추가 컬럼을 채우려면 관련 모델과 [`db::values!`](queries.md#inserts)를 담은 튜플을 전달하세요.

```rust
use laravel::db;

let post = Post::factory()
    .has(Post::tags, (Tag::factory().count(2), db::values! { pinned: true }))
    .create()
    .await?;
```

<!-- If the join columns depend on each attached model's position, pass a closure receiving the zero-based index instead: -->
결합 컬럼이 연결된 각 모델의 위치에 따라 달라지면 0부터 시작하는 인덱스를 받는 클로저를 전달하세요.

```rust
let post = Post::factory()
    .has(
        Post::tags,
        (&tags, |index: usize| db::values! { pinned: index == 0 }),
    )
    .create()
    .await?;
```

<!-- For relationships declared with a [typed join row](model-relationships.md#defining-join-row-models) like `BelongsToMany<Role, Membership>`, pass the join attributes using `joined!`: -->
`BelongsToMany<Role, Membership>`처럼 [typed join row](model-relationships.md#defining-join-row-models)으로 선언된 관계에서는 `joined!`을 사용하여 조인 속성을 전달하세요:

```rust
use laravel::model::joined;

let user = User::factory()
    .has(
        User::roles,
        (Role::factory(), joined!(Membership { level: "owner" })),
    )
    .create()
    .await?;
```

<!-- Because the factory does not re-query typed join rows after inserting them, call `load(User::roles)` before reading join row fields. -->
팩토리는 타입이 지정된 조인 행을 삽입한 후 다시 조회하지 않으므로, 조인 행의 필드를 읽기 전에 `load(User::roles)`을 호출하세요.

<!-- `has` also works across [`#[morph_to_many]` and `#[morphed_by_many]`](model-relationships.md#many-to-many-polymorphic-relationships) relationships and populates the type column on each join row. Relationships declared with a join row (for example, `MorphToMany<Tag, Tagging>`) do not hydrate the created tags automatically, so call `load(Post::tags)` before reading them. -->
`has`은 [`#[morph_to_many]` and `#[morphed_by_many]`](model-relationships.md#many-to-many-polymorphic-relationships) 관계에서도 작동하며 각 조인 행의 타입 열을 채웁니다. 조인 행으로 선언된 관계(예: `MorphToMany<Tag, Tagging>`)는 생성된 태그를 자동으로 로드하지 않으므로, 태그를 읽기 전에 `load(Post::tags)`을 호출하세요.

<a name="recycling-models"></a>
<!-- ### Recycling models -->
### Recycling models

<!-- When a comment references both a post and a user, and the post also references a user, `Comment::factory().create()` would normally create two separate users. `recycle` reuses an existing model across every factory in the create tree, including nested parents and children, wherever that model type would otherwise be created: -->
댓글이 게시물과 사용자를 모두 참조하고 게시물도 사용자를 참조하면, 일반적으로 `Comment::factory().create()`는 서로 다른 사용자 두 명을 만듭니다. `recycle`은 중첩 부모와 자식을 포함한 생성 트리 전체에서 해당 모델 타입이 생성될 자리에 기존 모델을 재사용합니다.

```rust
let user = User::factory().create().await?;

let comments = Comment::factory()
    .count(3)
    .recycle(&user)
    .create()
    .await?;
```

<!-- Every comment and every post is now associated with `user`. `recycle` also reaches factories passed to `for_`, so `Comment::factory().for_(Comment::post, Post::factory()).recycle(&user)` creates one post for `user`. You may also pass a slice like `&users` to pick one model at random for each parent. -->
이제 모든 댓글과 모든 게시물이 `user`와 연결됩니다. `recycle`는 `for_`에 전달된 팩터리에도 적용되므로, `Comment::factory().for_(Comment::post, Post::factory()).recycle(&user)`는 `user`에 대한 게시물 하나를 생성합니다. `&users`와 같은 슬라이스를 전달하여 각 부모에 대해 모델 하나를 무작위로 선택할 수도 있습니다.

<!-- You may also call `recycle` on a `create!` override: -->
`create!` 재정의에서도 `recycle`를 호출할 수 있습니다:

```rust
let comment = create!(Comment::factory() { body: "Thanks!" })
    .recycle(&user)
    .await?;
```

<a name="after-creating-callbacks"></a>
<!-- ## After creating callbacks -->
## After creating callbacks

<!-- When creating a row requires extra work beyond its columns or direct relationships, use `after_creating` to run an async closure with each created model inside the factory's transaction. For example, the `admin` state below finds or creates a shared `"admin"` role and attaches it to every user created with `User::factory().admin()`: -->
행 생성에 컬럼이나 직접적인 연관관계 외의 작업이 필요하면 `after_creating`으로 팩토리 트랜잭션 안에서 생성된 각 모델을 받는 비동기 클로저를 실행하세요. 예를 들어 다음 `admin` 상태는 공유 `"admin"` 역할을 찾거나 생성하고 `User::factory().admin()`으로 만든 각 사용자에 연결합니다.

```rust
// src/models/user.rs
use crate::models::Role;

impl UserFactory {
    pub fn admin(self) -> Self {
        self.after_creating(|user| async move {
            let role = Role::first_or_create(
                Role::name.eq("admin"),
                create!(Role { name: "admin" }),
            )
            .await?;

            user.roles().attach(&role).await?;

            Ok(())
        })
    }
}
```

<!-- The closure receives each model with any factory-created relationships already loaded. If the callback returns an error, the entire transaction rolls back and the error is returned to the caller. -->
클로저는 팩토리로 생성한 연관관계가 이미 로드된 각 모델을 받습니다. 콜백이 오류를 반환하면 전체 트랜잭션이 롤백되고 호출자에게 오류가 반환됩니다.

<a name="inserting-many-rows"></a>
<!-- ## Inserting many rows -->
## Inserting many rows

<!-- When seeding thousands of rows that you do not need returned as hydrated models, call `insert()` instead of `create()`. It writes rows using batched multi-row `INSERT` statements and returns `()`: -->
모델로 채워서 반환받을 필요가 없는 수천 개 행을 시딩할 때는 `create()` 대신 `insert()`를 호출하세요. 여러 행을 묶은 `INSERT` 문으로 기록하고 `()`를 반환합니다.

```rust
let users = User::factory().count(10).create().await?;
let posts = Post::factory().count(50).recycle(&users).create().await?;

Comment::factory()
    .count(10_000)
    .recycle(&users)
    .recycle(&posts)
    .insert()
    .await?;
```

<!-- `insert` sets timestamps automatically, but skips model hooks, events, and `after_creating` callbacks. Because it cannot create nested parent rows, supply existing parents via `recycle`, `for_`, or explicit foreign keys in a state; otherwise the call returns an error before executing. -->
`insert`는 타임스탬프를 자동 설정하지만 모델 훅, 이벤트, `after_creating` 콜백은 건너뜁니다. 중첩된 부모 행을 생성할 수 없으므로 `recycle`, `for_` 또는 상태의 명시적인 외래 키로 기존 부모를 제공하세요. 그렇지 않으면 실행 전에 오류를 반환합니다.

<a name="fake-data"></a>
<!-- ## Fake data -->
## Fake data

<!-- Factory definitions, states, and sequences receive a `Faker` instance that generates realistic random values on every run: -->
팩토리 정의, 상태, 시퀀스는 실행할 때마다 현실적인 무작위 값을 생성하는 `Faker` 인스턴스를 받습니다.

<!--
| Method | Returns |
| --- | --- |
| `name()`, `first_name()`, `last_name()`, `user_name()` | A person's name, or part of one |
| `email()` | An address at `example.com`, `example.org`, or `example.net`, which can't receive mail |
| `word()`, `words(5)`, `slug()`, `sentence()`, `paragraph()`, `paragraphs(3)` | Lorem ipsum text and hyphenated slugs |
| `number(1..=100)`, `decimal(1..=999, 2)`, `float(0.0..=5.0)` | An integer, `Decimal`, or `f64` in the range |
| `boolean(25)` | `true` 25% of the time |
| `pick(&["draft", "review", "live"])` | One of the items |
| `past(30.days())`, `future(1.week())`, `between(start, end)` | A `Timestamp` before, after, or between times |
| `past_date(30.days())`, `future_date(1.year())`, `date_between(start, end)` | A `Date` before, after, or between calendar dates |
| `company()`, `street_address()`, `city()`, `state()`, `postal_code()`, `country()`, `country_code()`, `phone_number()` | Address book data |
| `url()`, `ipv4()`, `ipv6()` | Web and network addresses reserved for examples and documentation |
| `uuid()`, `ulid()`, `alphanumeric(10)` | Identifiers |
-->
| 메서드 | 반환값 |
| --- | --- |
| `name()`, `first_name()`, `last_name()`, `user_name()` | 사람의 이름 또는 그 일부 |
| `email()` | 메일을 수신할 수 없는 `example.com`, `example.org` 또는 `example.net`의 주소 |
| `word()`, `words(5)`, `slug()`, `sentence()`, `paragraph()`, `paragraphs(3)` | Lorem ipsum 텍스트와 하이픈으로 연결된 슬러그 |
| `number(1..=100)`, `decimal(1..=999, 2)`, `float(0.0..=5.0)` | 범위 내의 정수, `Decimal` 또는 `f64` |
| `boolean(25)` | 25%의 확률로 `true` |
| `pick(&["draft", "review", "live"])` | 항목 중 하나 |
| `past(30.days())`, `future(1.week())`, `between(start, end)` | 특정 시각 이전, 이후 또는 두 시각 사이의 `Timestamp` |
| `past_date(30.days())`, `future_date(1.year())`, `date_between(start, end)` | 달력 날짜 이전, 이후 또는 사이의 `Date` |
| `company()`, `street_address()`, `city()`, `state()`, `postal_code()`, `country()`, `country_code()`, `phone_number()` | 주소록 데이터 |
| `url()`, `ipv4()`, `ipv6()` | 예제와 문서용으로 예약된 웹 및 네트워크 주소 |
| `uuid()`, `ulid()`, `alphanumeric(10)` | 식별자 |

<a name="unique-values"></a>
<!-- ### Unique values -->
### Unique values

<!-- For columns with a unique index, like `email`, chain `unique()` on `Faker` so generated values do not repeat within the running application: -->
`email`처럼 고유 인덱스가 있는 열의 경우, 실행 중인 애플리케이션 내에서 생성된 값이 중복되지 않도록 `Faker`에 `unique()`을 체이닝하세요:

```rust
create!(User {
    name: fake.name(),
    email: fake.unique().email(),
    password: "password",
})
```

<!-- When a generated value repeats several times in a row, `unique()` appends a number (for example, `ayla.hirthe.2@example.net`) so it never runs out. `unique().number(..)` and `unique().alphanumeric(..)` cannot append a suffix and panic once their range is nearly exhausted. Note that `unique()` only tracks values generated in memory, not existing rows already in the database table. -->
생성된 값이 연속으로 여러 번 반복되면 `unique()`은 숫자를 덧붙여(예: `ayla.hirthe.2@example.net`) 생성할 값이 고갈되지 않도록 합니다. `unique().number(..)` 및 `unique().alphanumeric(..)`은 접미사를 덧붙일 수 없으며, 범위가 거의 소진되면 패닉이 발생합니다. `unique()`은 메모리에서 생성된 값만 추적하며, 데이터베이스 테이블에 이미 존재하는 행은 추적하지 않는다는 점에 유의하세요.

<a name="passwords"></a>
<!-- ### Passwords -->
### Passwords

<!-- When a factory assigns a plain-text string to a `PasswordHash` column (like `password: "password"`), Laravel caches the bcrypt hash per application so creating 1,000 test users computes only one hash instead of 1,000. Calls to `create!` outside a factory always compute a fresh hash. -->
팩토리가 `PasswordHash` 열에 일반 텍스트 문자열(예: `password: "password"`)을 할당하면 Laravel은 애플리케이션별로 bcrypt 해시를 캐싱하므로, 테스트 사용자 1,000명을 생성할 때 해시를 1,000개 대신 하나만 계산합니다. 팩토리 외부에서 `create!`을 호출하면 항상 새 해시를 계산합니다.

<a name="repeatable-values"></a>
<!-- ### Repeatable values -->
### Repeatable values

<!-- When a test fails on a fake value, you want the next run to fail on that value again. Tests marked with `#[laravel::test]` seed the application's faker from the test's name, so a test gets the same fake values each time it runs. -->
테스트가 가짜 값으로 인해 실패하면 다음 실행에서도 해당 값으로 다시 실패하기를 원할 것입니다. `#[laravel::test]`으로 표시된 테스트는 테스트 이름을 바탕으로 애플리케이션의 faker에 시드를 설정하므로, 테스트를 실행할 때마다 동일한 가짜 값을 얻습니다.

<!-- If you'd like repeatable values outside a test (for example, in a seeder that builds a demo database), call `Faker::seed` with a seed of your own: -->
테스트 외부에서 재현 가능한 값을 사용하려면(예: 데모 데이터베이스를 구축하는 시더에서), 원하는 시드로 `Faker::seed`을 호출하세요:

```rust
use laravel::model::Faker;

Faker::seed(42);
```

<a name="testing-with-factories"></a>
<!-- ## Testing with factories -->
## Testing with factories

<!-- In tests, use factories to set up your database state, send requests, and verify the result with [`assert_model_exists`, `assert_model_missing`, and the other database assertions](testing.md#database-assertions): -->
테스트에서는 팩토리로 데이터베이스 상태를 설정하고 요청을 보낸 뒤 [`assert_model_exists`, `assert_model_missing`, and the other database assertions](testing.md#database-assertions)로 결과를 검증하세요.

```rust
// tests/posts.rs
use laravel::testing::prelude::*;

use app::models::{Post, User};

#[laravel::test]
async fn users_can_delete_their_posts(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let post = Post::factory().for_(Post::user, &user).create().await?;

    app.delete(&format!("/posts/{}", post.id))
        .acting_as(&user)
        .await
        .assert_redirect();

    app.assert_model_missing(&post).await;

    Ok(())
}
```

<!-- Because fake values vary on every test run, assert against values your test set explicitly or read them from the returned factory models (such as `user.email`). -->
가짜 값은 테스트 실행마다 달라지므로 테스트가 명시적으로 설정한 값이나 팩토리가 반환한 모델에서 읽은 값(`user.email` 등)으로 검증하세요.
