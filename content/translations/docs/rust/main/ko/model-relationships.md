<!-- # Database: Model Relationships -->
# Database: Model Relationships

<!--
- [Introduction](#introduction)
- [Declaring relationships](#declaring-relationships)
    - [Belongs to](#belongs-to)
    - [Has one and has many](#has-one-and-has-many)
    - [Belongs to many](#belongs-to-many)
    - [Has one of many](#has-one-of-many)
    - [Filtered relationships](#filtered-relationships)
    - [Has one through and has many through](#has-many-through)
- [Querying related models](#querying-related-models)
- [Filtering by related rows](#filtering-by-related-rows)
    - [Filtering by the number of related rows](#filtering-by-the-number-of-related-rows)
- [Eager loading](#eager-loading)
    - [Nested eager loading](#nested-eager-loading)
    - [Constraining eager loads](#constraining-eager-loads)
    - [Counting related rows](#counting-related-rows)
    - [Sums, extremes, averages, and existence](#other-aggregate-functions)
    - [Loading into models you already have](#loading-into-models-you-already-have)
    - [Reading loaded relationships](#reading-loaded-relationships)
- [Creating and updating related models](#creating-related-models)
- [Attaching and syncing join rows](#attaching-and-syncing-join-rows)
- [Reading join-row columns](#reading-join-row-columns)
    - [Filtering and ordering by join-row columns](#filtering-by-join-row-columns)
    - [Writing join-row columns](#writing-join-row-columns)
- [Polymorphic relationships](#polymorphic-relationships)
    - [Declaring polymorphic relationships](#declaring-polymorphic-relationships)
    - [Loading polymorphic relationships](#loading-polymorphic-relationships)
    - [Filtering by the model a relationship refers to](#filtering-polymorphic-relationships)
    - [Writing polymorphic relationships](#writing-polymorphic-relationships)
    - [Many-to-many polymorphic relationships](#many-to-many-polymorphic-relationships)
- [Serializing relationships](#serializing-relationships)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Declaring relationships](#declaring-relationships)
    - [Belongs to](#belongs-to)
    - [Has one and has many](#has-one-and-has-many)
    - [Belongs to many](#belongs-to-many)
    - [Has one of many](#has-one-of-many)
    - [Filtered relationships](#filtered-relationships)
    - [Has one through and has many through](#has-many-through)
- [Querying related models](#querying-related-models)
- [Filtering by related rows](#filtering-by-related-rows)
    - [Filtering by the number of related rows](#filtering-by-the-number-of-related-rows)
- [Eager loading](#eager-loading)
    - [Nested eager loading](#nested-eager-loading)
    - [Constraining eager loads](#constraining-eager-loads)
    - [Counting related rows](#counting-related-rows)
    - [Sums, extremes, averages, and existence](#other-aggregate-functions)
    - [Loading into models you already have](#loading-into-models-you-already-have)
    - [Reading loaded relationships](#reading-loaded-relationships)
- [Creating and updating related models](#creating-related-models)
- [Attaching and syncing join rows](#attaching-and-syncing-join-rows)
- [Reading join-row columns](#reading-join-row-columns)
    - [Filtering and ordering by join-row columns](#filtering-by-join-row-columns)
    - [Writing join-row columns](#writing-join-row-columns)
- [Polymorphic relationships](#polymorphic-relationships)
    - [Declaring polymorphic relationships](#declaring-polymorphic-relationships)
    - [Loading polymorphic relationships](#loading-polymorphic-relationships)
    - [Filtering by the model a relationship refers to](#filtering-polymorphic-relationships)
    - [Writing polymorphic relationships](#writing-polymorphic-relationships)
    - [Many-to-many polymorphic relationships](#many-to-many-polymorphic-relationships)
- [Serializing relationships](#serializing-relationships)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Tables are often related to each other. A blog post belongs to the user who wrote it, and it has many comments. Relationships let you declare these connections on your [models](models.md) once, then load, filter, and create the related models without writing those queries yourself. -->
테이블은 서로 관련되어 있는 경우가 많습니다. 블로그 게시물은 이를 작성한 사용자에게 속하며 여러 댓글을 가집니다. 관계를 사용하면 [models](models.md)에 이러한 연결을 한 번 선언한 다음, 직접 쿼리를 작성하지 않고도 관련 모델을 로드하고 필터링하고 생성할 수 있습니다.

<!-- A relationship is a field of a model, marked with an attribute such as `#[has_many]`. This `Post` belongs to a user and has many comments: -->
관계는 `#[has_many]` 같은 속성으로 표시된 모델의 필드입니다. 이 `Post`는 사용자에게 속하며 여러 댓글을 가집니다:

```rust
// src/models/post.rs
use laravel::model::{BelongsTo, HasMany, model};
use laravel::time::Timestamp;

use crate::models::{Comment, User};

#[model]
pub struct Post {
    pub id: i64,
    pub user_id: i64,
    pub title: String,
    #[default]
    pub votes: i64,
    pub published_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
    #[has_many]
    pub comments: HasMany<Comment>,
}
```

```rust
// src/models/comment.rs
use laravel::model::{BelongsTo, model};

use crate::models::User;

#[model]
pub struct Comment {
    pub id: i64,
    pub post_id: i64,
    pub user_id: i64,
    pub body: String,
    #[default]
    pub approved: bool,

    #[belongs_to]
    pub user: BelongsTo<User>,
}
```

<!-- Declaring `comments` gives you three ways to name it, and each one does a different job: -->
`comments`를 선언하면 이를 참조하는 세 가지 방식이 생기며, 각 방식은 서로 다른 역할을 합니다:

<!--
| You write | It is |
| --- | --- |
| `post.comments` | The comments that a query loaded. Reading them runs no query |
| `post.comments()` | A query of this post's comments |
| `Post::comments` | The relationship itself, which you pass to `with`, `has`, and `with_count`, and whose `count()` filters by the number of comments |
-->
| 작성하는 항목 | 의미 |
| --- | --- |
| `post.comments` | 쿼리로 불러온 댓글. 이를 읽을 때는 쿼리가 실행되지 않음 |
| `post.comments()` | 이 게시물의 댓글에 대한 쿼리 |
| `Post::comments` | 관계 자체로, `with`, `has`, `with_count`에 전달하며, 이 관계의 `count()`는 댓글 수를 기준으로 필터링합니다 |

<!-- This handler uses all three. It loads the post with its user and comments, then counts the approved comments with a query of its own: -->
이 핸들러는 세 가지를 모두 사용합니다. 게시물을 사용자 및 댓글과 함께 로드한 다음, 별도의 쿼리로 승인된 댓글 수를 셉니다:

```rust
use laravel::inertia::{self, props};

use crate::models::{Comment, Post};

pub async fn show(Params(id): Params<i64>) -> laravel::Result<inertia::Response> {
    let post = Post::query().with((Post::user, Post::comments)).find_or_fail(id).await?;

    let author = post.user.name.clone();
    let approved = post.comments().filter(Comment::approved.eq(true)).count().await?;

    inertia::render("Posts/Show", props! { post, author, approved })
}
```

<!-- Reading a relationship field never runs a query. Every query has an `.await`, so you can always see where one runs. -->
관계 필드를 읽을 때는 쿼리가 실행되지 않습니다. 모든 쿼리에는 `.await`가 있으므로, 쿼리가 실행되는 위치를 항상 확인할 수 있습니다.

<a name="declaring-relationships"></a>
<!-- ## Declaring relationships -->
## Declaring relationships

<!-- Mark a field with a relationship attribute, and give it the matching type: -->
필드에 관계 속성을 지정하고, 그에 맞는 타입을 부여하세요:

<!--
| Attribute | Field type | Reads like |
| --- | --- | --- |
| `#[belongs_to]` | `BelongsTo<User>` or `BelongsTo<Option<User>>` | `User` or `Option<User>` |
| `#[has_one]` | `HasOne<Profile>` or `HasOne<Option<Profile>>` | `Profile` or `Option<Profile>` |
| `#[has_many]` | `HasMany<Post>` | `[Post]` |
| `#[belongs_to_many]` | `BelongsToMany<Tag>`, or `BelongsToMany<Role, Membership>` with [join-row columns](#reading-join-row-columns) | `[Tag]`, or `[Joined<Role, Membership>]` |
| `#[has_one(latest_of_many)]` | `HasOne<Option<Order>>`, with [one row picked from many](#has-one-of-many) | `Option<Order>` |
| `#[has_one_through(Mechanic::car, Car::owner)]` | `HasOneThrough<Owner>` or `HasOneThrough<Option<Owner>>` | `Owner` or `Option<Owner>` |
| `#[has_many_through(Project::environments, Environment::deployments)]` | `HasManyThrough<Deployment>` | `[Deployment]` |
| `#[morph_to]` | `MorphTo<Commentable>` or `MorphTo<Option<Commentable>>`, with a [`#[morph]` enum](#polymorphic-relationships) | `Commentable` or `Option<Commentable>` |
| `#[morph_one(Image::imageable)]` | `MorphOne<Image>` or `MorphOne<Option<Image>>` | `Image` or `Option<Image>` |
| `#[morph_many(Comment::commentable)]` | `MorphMany<Comment>` | `[Comment]` |
| `#[morph_to_many(Tagging::taggable)]` | `MorphToMany<Tag>` or `MorphToMany<Tag, Tagging>` | `[Tag]` or `[Joined<Tag, Tagging>]` |
| `#[morphed_by_many(Tagging::taggable)]` | `MorphedByMany<Post>` or `MorphedByMany<Post, Tagging>` | `[Post]` or `[Joined<Post, Tagging>]` |
-->
| 속성 | 필드 타입 | 읽는 방식 |
| --- | --- | --- |
| `#[belongs_to]` | `BelongsTo<User>` 또는 `BelongsTo<Option<User>>` | `User` 또는 `Option<User>` |
| `#[has_one]` | `HasOne<Profile>` 또는 `HasOne<Option<Profile>>` | `Profile` 또는 `Option<Profile>` |
| `#[has_many]` | `HasMany<Post>` | `[Post]` |
| `#[belongs_to_many]` | `BelongsToMany<Tag>` 또는 [join-row columns](#reading-join-row-columns)가 있는 `BelongsToMany<Role, Membership>` | `[Tag]` 또는 `[Joined<Role, Membership>]` |
| `#[has_one(latest_of_many)]` | `HasOne<Option<Order>>`, [one row picked from many](#has-one-of-many) 포함 | `Option<Order>` |
| `#[has_one_through(Mechanic::car, Car::owner)]` | `HasOneThrough<Owner>` 또는 `HasOneThrough<Option<Owner>>` | `Owner` 또는 `Option<Owner>` |
| `#[has_many_through(Project::environments, Environment::deployments)]` | `HasManyThrough<Deployment>` | `[Deployment]` |
| `#[morph_to]` | `MorphTo<Commentable>` 또는 `MorphTo<Option<Commentable>>`, [`#[morph]` enum](#polymorphic-relationships) 포함 | `Commentable` 또는 `Option<Commentable>` |
| `#[morph_one(Image::imageable)]` | `MorphOne<Image>` 또는 `MorphOne<Option<Image>>` | `Image` 또는 `Option<Image>` |
| `#[morph_many(Comment::commentable)]` | `MorphMany<Comment>` | `[Comment]` |
| `#[morph_to_many(Tagging::taggable)]` | `MorphToMany<Tag>` 또는 `MorphToMany<Tag, Tagging>` | `[Tag]` 또는 `[Joined<Tag, Tagging>]` |
| `#[morphed_by_many(Tagging::taggable)]` | `MorphedByMany<Post>` 또는 `MorphedByMany<Post, Tagging>` | `[Post]` 또는 `[Joined<Post, Tagging>]` |

<!-- A relationship field isn't a column. A query returns each model with its relationships unloaded, until you ask for them with [eager loading](#eager-loading). -->
관계 필드는 열이 아닙니다. 쿼리는 [eager loading](#eager-loading)로 관계를 요청하기 전까지 각 모델의 관계가 로드되지 않은 상태로 모델을 반환합니다.

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- A `#[belongs_to]` relationship reads a foreign key column of this model. By default, the foreign key is the field's name followed by `_id`, and it holds the related model's key, so `user` reads `user_id`: -->
`#[belongs_to]` 관계는 이 모델의 외래 키 열을 읽습니다. 기본적으로 외래 키는 필드 이름 뒤에 `_id`를 붙인 이름이며, 관련 모델의 키를 저장하므로 `user`는 `user_id`를 읽습니다:

```rust
use laravel::model::{BelongsTo, model};

use crate::models::User;

#[model]
pub struct Post {
    pub id: i64,
    pub user_id: i64,
    pub editor_id: Option<i64>,

    #[belongs_to]
    pub user: BelongsTo<User>,
    #[belongs_to]
    pub editor: BelongsTo<Option<User>>,
}
```

<!-- Declare `BelongsTo<Option<User>>` for a nullable foreign key, as `editor` does, and whenever the related row may be missing. Loading a `BelongsTo<User>` fails when no user has the key. -->
`editor`처럼 null을 허용하는 외래 키에는 `BelongsTo<Option<User>>`를 선언하고, 관련 행이 없을 수 있는 경우에도 이렇게 선언하세요. 해당 키를 가진 사용자가 없으면 `BelongsTo<User>` 로드가 실패합니다.

<!-- When your columns don't follow the convention, name them. `foreign_key` is this model's column, and `owner_key` is the related model's column that it matches. This `author` reads the post's `author_email` column, which holds a user's `email` instead of their key: -->
열이 규칙을 따르지 않으면 이름을 지정하세요. `foreign_key`는 이 모델의 열이고, `owner_key`는 그 열과 일치하는 관련 모델의 열입니다. 이 `author`는 게시물의 `author_email` 열을 읽으며, 이 열은 사용자의 키 대신 `email`를 저장합니다:

```rust
#[belongs_to(foreign_key = "author_email", owner_key = "email")]
pub author: BelongsTo<User>,
```

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- A `#[has_many]` relationship is the other side of a `#[belongs_to]`. A user has many posts, and each post's `user_id` column holds the user's key. By default, the foreign key is this model's name in snake case followed by `_id`, such as `user_id` for `User` and `blog_post_id` for `BlogPost`. To give the skeleton's `User` its posts, add a field: -->
`#[has_many]` 관계는 `#[belongs_to]`의 반대쪽 관계입니다. 사용자에게는 여러 게시물이 있고, 각 게시물의 `user_id` 열은 사용자의 키를 저장합니다. 기본적으로 외래 키는 이 모델의 이름을 스네이크 케이스로 변환한 뒤 `_id`를 붙인 이름입니다. 예를 들어 `User`에는 `user_id`, `BlogPost`에는 `blog_post_id`를 사용합니다. 스켈레톤의 `User`에 게시물 관계를 추가하려면 필드를 추가하세요:

```rust
// src/models/user.rs
use laravel::auth::Authenticatable;
use laravel::model::{HasMany, model};

use crate::models::Post;

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: i64,
    pub name: String,
    pub email: String,
    // The skeleton's other fields...

    #[has_many]
    pub posts: HasMany<Post>,
}
```

<!-- A `#[has_one]` relationship works the same way, for a model with at most one row per user, such as a `Profile` with a `user_id` column. Loading a `HasOne<Profile>` fails when the user has no profile, so declare `HasOne<Option<Profile>>` when a profile may be missing: -->
`#[has_one]` 관계도 같은 방식으로 동작하며, `user_id` 열이 있는 `Profile`처럼 사용자당 행이 최대 하나인 모델에 사용합니다. 사용자에게 프로필이 없으면 `HasOne<Profile>` 로드가 실패하므로, 프로필이 없을 수 있다면 `HasOne<Option<Profile>>`를 선언하세요:

```rust
#[has_one]
pub profile: HasOne<Option<Profile>>,
```

<!-- When the related model's column has another name, or holds something other than this model's key, name them with `foreign_key` and `local_key`. These are the posts whose `author_email` column holds the user's `email`: -->
관련 모델의 열 이름이 다르거나 이 모델의 키가 아닌 다른 값을 저장한다면, `foreign_key`와 `local_key`로 이름을 지정하세요. 다음은 `author_email` 열에 사용자의 `email`를 저장하는 게시물입니다:

```rust
#[has_many(foreign_key = "author_email", local_key = "email")]
pub authored_posts: HasMany<Post>,
```

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- Some relationships go both ways. A post has many tags, and each tag is on many posts. A `#[belongs_to_many]` relationship links two models like these through a join table, where each row holds one key of each model: -->
일부 관계는 양방향입니다. 게시물에는 여러 태그가 있고, 각 태그는 여러 게시물에 붙어 있습니다. `#[belongs_to_many]` 관계는 조인 테이블을 통해 이러한 두 모델을 연결하며, 조인 테이블의 각 행은 각 모델의 키를 하나씩 저장합니다:

```rust
// src/models/post.rs
use laravel::model::{BelongsToMany, model};

use crate::models::Tag;

#[model]
pub struct Post {
    pub id: i64,
    // ...

    #[belongs_to_many]
    pub tags: BelongsToMany<Tag>,
}
```

```rust
// src/models/tag.rs
use laravel::model::model;

#[model]
pub struct Tag {
    pub id: i64,
    pub name: String,
}
```

<!-- The relationship expects these names for the join table and its columns: -->
이 관계는 조인 테이블과 해당 열에 다음 이름을 사용한다고 가정합니다:

<!--
| Option | Default | For `Post` and `Tag` |
| --- | --- | --- |
| `table` | Both models' names in snake case, in alphabetical order, joined by `_` | `post_tag` |
| `parent_column` | This model's name in snake case, followed by `_id` | `post_id` |
| `related_column` | The related model's name in snake case, followed by `_id` | `tag_id` |
-->
| 옵션 | 기본값 | `Post` 및 `Tag`의 경우 |
| --- | --- | --- |
| `table` | 두 모델의 이름을 스네이크 케이스로 변환하고 알파벳순으로 정렬한 뒤 `_`로 연결 | `post_tag` |
| `parent_column` | 이 모델의 이름을 스네이크 케이스로 표기한 뒤 `_id`을 붙인 값 | `post_id` |
| `related_column` | 관련 모델 이름을 스네이크 케이스로 변환한 뒤 `_id`을 붙인 이름 | `tag_id` |

<!-- Create the join table in a [migration](migrations.md). Give its two key columns a unique index, so a post can't get the same tag twice: -->
[migration](migrations.md)에서 조인 테이블을 생성하세요. 게시물에 같은 태그가 두 번 연결되지 않도록 두 키 열에 고유 인덱스를 지정하세요:

```rust
// database/migrations/2026_11_07_120000_create_post_tag_table.rs
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("post_tag", |table| {
            table.foreign_id("post_id").constrained().cascade_on_delete();
            table.foreign_id("tag_id").constrained().cascade_on_delete();

            table.unique(["post_id", "tag_id"]);
        })
        .await
}
```

<!-- To use other names, pass the options: -->
다른 이름을 사용하려면 옵션을 전달하세요:

```rust
#[belongs_to_many(table = "role_user", parent_column = "member_id", related_column = "role_id")]
pub roles: BelongsToMany<Role>,
```

<a name="has-one-of-many"></a>
<!-- ### Has one of many -->
### Has one of many

<!-- Sometimes a model has many related models, but you often need only one of them, such as a user's latest order. Declare a `#[has_one]` with `latest_of_many`, next to the `#[has_many]`: -->
모델에 관련 모델이 여러 개 있어도 사용자의 최신 주문처럼 그중 하나만 필요한 경우가 많습니다. `#[has_many]` 옆에 `latest_of_many`을 지정한 `#[has_one]`을 선언하세요:

```rust
// src/models/user.rs
use laravel::model::{HasMany, HasOne, model};

use crate::models::Order;

#[model]
pub struct User {
    pub id: i64,
    // ...

    #[has_many]
    pub orders: HasMany<Order>,
    #[has_one(latest_of_many)]
    pub latest_order: HasOne<Option<Order>>,
}
```

<!-- `latest_order` holds the order with the largest key, and `oldest_of_many` picks the smallest. Declare the field `HasOne<Option<Order>>`, unless every user has an order. To pick by another column, name it. These pick the most recently placed order and the most expensive one: -->
`latest_order`은 키가 가장 큰 주문을 담고, `oldest_of_many`은 키가 가장 작은 주문을 선택합니다. 모든 사용자에게 주문이 있는 경우가 아니라면 필드를 `HasOne<Option<Order>>`로 선언하세요. 다른 열을 기준으로 선택하려면 해당 열을 지정하세요. 다음은 가장 최근에 접수된 주문과 가장 비싼 주문을 선택합니다:

```rust
#[has_one(latest_of_many = Order::placed_at)]
pub latest_order: HasOne<Option<Order>>,
#[has_one(of_many(Order::price, max))]
pub largest_order: HasOne<Option<Order>>,
```

<!-- `of_many` takes `max` or `min`. When two orders share the largest price, the one with the larger key wins, and orders whose column is `NULL` are never picked. `#[morph_one]` and `#[has_one_through]` take the same options, as in `#[morph_one(Image::imageable, latest_of_many)]`. -->
`of_many`은 `max` 또는 `min`를 받습니다. 두 주문의 가격이 동일하게 가장 높으면 키가 더 큰 주문이 선택되며, 해당 열이 `NULL`인 주문은 절대 선택되지 않습니다. `#[morph_one]`와 `#[has_one_through]`도 `#[morph_one(Image::imageable, latest_of_many)]`처럼 같은 옵션을 받습니다.

<!-- A relationship that picks one of many works like any `#[has_one]`. You may load it with `with`, count it with `with_count`, and filter by it with `has_where`. A condition applies to the order the relationship picked, so this finds the users whose latest order is still pending, not the users with any pending order: -->
여러 항목 중 하나를 선택하는 관계는 다른 `#[has_one]`과 동일하게 작동합니다. `with`로 로드하고, `with_count`로 개수를 세고, `has_where`로 이 관계를 기준으로 필터링할 수 있습니다. 조건은 관계에서 선택한 주문에 적용되므로, 다음은 대기 중인 주문이 하나라도 있는 사용자가 아니라 최신 주문이 아직 대기 중인 사용자를 찾습니다:

```rust
use crate::models::{Order, User};

let waiting = User::query()
    .has_where(User::latest_order, Order::status.eq("pending"))
    .with(User::latest_order)
    .get()
    .await?;
```

<!-- The same goes for [constrained eager loads](#constraining-eager-loads). `User::latest_order.query(|orders| orders.filter(..))` loads the latest order only when it meets the filter. To declare the latest order that meets a condition, such as the latest paid order, give the relationship a [`filter`](#filtered-relationships), which applies before the pick. -->
[constrained eager loads](#constraining-eager-loads)에도 동일하게 적용됩니다. `User::latest_order.query(|orders| orders.filter(..))`은 최신 주문이 필터 조건을 충족할 때만 해당 주문을 로드합니다. 결제된 최신 주문처럼 조건을 충족하는 최신 주문을 선언하려면 관계에 [`filter`](#filtered-relationships)를 지정하세요. 이는 선택 전에 적용됩니다.

<a name="filtered-relationships"></a>
<!-- ### Filtered relationships -->
### Filtered relationships

<!-- Some relationships hold only some of the related rows, such as a user's published posts or the roles a user administers. Give the relationship a `filter`, a condition that every related row meets, and declare it next to the relationship that holds them all: -->
일부 관계는 사용자의 게시된 게시물이나 사용자가 관리하는 역할처럼 관련 행 중 일부만 담습니다. 관계에 모든 관련 행이 충족하는 조건인 `filter`를 지정하고, 모든 관련 행을 담는 관계 옆에 선언하세요:

```rust
// src/models/user.rs
use laravel::model::{HasMany, model};

use crate::models::Post;

#[model]
pub struct User {
    pub id: i64,
    // ...

    #[has_many]
    pub posts: HasMany<Post>,
    #[has_many(filter = !Post::published_at.is_null())]
    pub published_posts: HasMany<Post>,
}
```

<!-- `published_posts` works like any `#[has_many]`. `user.published_posts()` queries only the published posts, and `with`, `with_count`, `has`, `has_where`, and `doesnt_have_where` read only them. This lists the users who have published a post, with their published posts: -->
`published_posts`은 다른 `#[has_many]`과 동일하게 작동합니다. `user.published_posts()`은 게시된 게시물만 쿼리하며, `with`, `with_count`, `has`, `has_where`, `doesnt_have_where`도 해당 게시물만 읽습니다. 다음은 게시물을 게시한 사용자를 해당 사용자의 게시된 게시물과 함께 나열합니다:

```rust
use crate::models::User;

let authors = User::query()
    .has(User::published_posts)
    .with(User::published_posts)
    .get()
    .await?;
```

<!-- The filter is a condition built from typed columns, as a query's `filter` takes, so the compiler checks each column's name and the type of its value. Join conditions with `&`, or call a [scope](models.md#scopes), as in `filter = Post::published()`. Every relationship attribute takes `filter`, except `#[morph_to]`. -->
필터는 쿼리의 `filter`이 받는 조건처럼 타입이 지정된 열로 구성된 조건이므로, 컴파일러가 각 열의 이름과 값의 타입을 검사합니다. `&`로 조건을 결합하거나, `filter = Post::published()`처럼 [scope](models.md#scopes)를 호출하세요. `#[morph_to]`를 제외한 모든 관계 속성은 `filter`를 받습니다.

<!-- A `#[belongs_to_many]` filter may name the columns of its [join row](#reading-join-row-columns). These are the roles whose `role_user` row holds the level `admin`: -->
`#[belongs_to_many]` 필터는 해당 [join row](#reading-join-row-columns)의 열을 지정할 수 있습니다. 다음은 `role_user` 행의 수준이 `admin`인 역할입니다:

```rust
#[belongs_to_many(filter = Membership::level.eq("admin"))]
pub admin_roles: BelongsToMany<Role, Membership>,
```

<!-- Creating through a filtered relationship sets the columns that the filter compares with `eq`, so the new row belongs to the relationship. `create!(post.approved_comments() { body: "Thanks!" })` sets `approved` to `true`, even when the literal sets it too, and `user.admin_roles().attach(&role)` inserts a join row whose `level` is `admin`. Other comparisons set nothing, so a post created through `published_posts` is a draft until you set its `published_at`. -->
필터가 적용된 관계를 통해 생성하면 필터가 `eq`로 비교하는 열이 설정되므로 새 행이 해당 관계에 속하게 됩니다. `create!(post.approved_comments() { body: "Thanks!" })`은 리터럴에서도 해당 값을 설정하더라도 `approved`를 `true`로 설정하며, `user.admin_roles().attach(&role)`는 `level`가 `admin`인 조인 행을 삽입합니다. 다른 비교는 아무 값도 설정하지 않으므로, `published_posts`를 통해 생성된 게시물은 `published_at`를 설정할 때까지 초안 상태입니다.

<!-- The writes of a filtered `#[belongs_to_many]`, `detach`, `sync`, `toggle`, and `update_join_row`, touch only the join rows of the roles that meet the filter, so `user.admin_roles().sync(&input.role_ids)` leaves the user's other roles alone. A user has one `role_user` row per role, so attaching a role the user already holds at another level fails on the table's unique index. Change that row's level with `user.roles().update_join_row(..)` instead. -->
필터가 적용된 `#[belongs_to_many]`의 쓰기 작업인 `detach`, `sync`, `toggle`, `update_join_row`는 필터를 충족하는 역할의 조인 행에만 영향을 주므로, `user.admin_roles().sync(&input.role_ids)`는 사용자의 다른 역할을 그대로 둡니다. 사용자에게는 역할마다 하나의 `role_user` 행이 있으므로, 사용자가 이미 다른 수준으로 보유한 역할을 연결하면 테이블의 고유 인덱스로 인해 실패합니다. 대신 `user.roles().update_join_row(..)`로 해당 행의 수준을 변경하세요.

<!-- The filter applies wherever the relationship does. `#[has_one(latest_of_many, filter = !Post::published_at.is_null())]` holds the latest published post, a [through relationship](#has-many-through) such as `#[has_many_through(User::published_posts, Post::comments)]` reads only the comments on published posts, and a [nested route binding](models.md#nested-models) scoped through a filtered relationship binds only a row that meets the filter. -->
필터는 관계가 적용되는 모든 곳에 적용됩니다. `#[has_one(latest_of_many, filter = !Post::published_at.is_null())]`은 가장 최근에 게시된 게시물을 담고, `#[has_many_through(User::published_posts, Post::comments)]`와 같은 [through relationship](#has-many-through)는 게시된 게시물의 댓글만 읽으며, 필터가 적용된 관계를 통해 범위가 지정된 [nested route binding](models.md#nested-models)은 필터를 충족하는 행만 바인딩합니다.

<a name="has-many-through"></a>
<!-- ### Has one through and has many through -->
### Has one through and has many through

<!-- A through relationship reaches distant rows through an intermediate model. Say a project has many environments, and each environment has many deployments. A project has no column that deployments refer to, but its deployments are the deployments of its environments: -->
through 관계는 중간 모델을 통해 멀리 있는 행에 접근합니다. 프로젝트에 여러 환경이 있고 각 환경에 여러 배포가 있다고 가정해 보겠습니다. 프로젝트에는 배포가 참조하는 열이 없지만, 프로젝트의 배포는 해당 프로젝트에 속한 환경의 배포입니다:

```rust
// src/models/project.rs
use laravel::model::{HasMany, HasManyThrough, model};

use crate::models::{Deployment, Environment};

#[model]
pub struct Project {
    pub id: i64,
    pub name: String,

    #[has_many]
    pub environments: HasMany<Environment>,
    #[has_many_through(Project::environments, Environment::deployments)]
    pub deployments: HasManyThrough<Deployment>,
}
```

```rust
// src/models/environment.rs
use laravel::model::{HasMany, model};

use crate::models::Deployment;

#[model]
pub struct Environment {
    pub id: i64,
    pub project_id: i64,
    pub name: String,

    #[has_many]
    pub deployments: HasMany<Deployment>,
}
```

<!-- `#[has_many_through]` names two relationships: this model's relationship to the intermediate model, then the intermediate model's relationship to the related model. Each may be a `#[has_one]`, `#[has_many]`, `#[morph_one]`, or `#[morph_many]` that doesn't [pick one of many](#has-one-of-many) rows, and the keys and columns come from them, so a through relationship takes no key or column options. It does take [`filter`](#filtered-relationships), and `#[has_one_through]` takes the options that pick one of many rows. When the second relationship isn't a relationship of the first one's model, or isn't one of those, the attribute fails to compile. -->
`#[has_many_through]`은 두 관계를 지정합니다. 먼저 이 모델과 중간 모델의 관계를 지정하고, 그다음 중간 모델과 관련 모델의 관계를 지정합니다. 각 관계는 행을 [pick one of many](#has-one-of-many)하지 않는 `#[has_one]`, `#[has_many]`, `#[morph_one]` 또는 `#[morph_many]`일 수 있으며, 키와 열은 이 관계들에서 가져오므로 through 관계는 키나 열 옵션을 받지 않습니다. 다만 [`filter`](#filtered-relationships)는 받으며, `#[has_one_through]`은 여러 행 중 하나를 선택하는 옵션을 받습니다. 두 번째 관계가 첫 번째 관계의 모델에 속한 관계가 아니거나 위에 나열된 관계 중 하나가 아니면, 해당 속성은 컴파일에 실패합니다.

<!-- `#[has_one_through]` works the same way when there's at most one related row, such as a mechanic's car's owner, where a mechanic has one car and a car has one owner: -->
`#[has_one_through]`도 관련 행이 최대 하나일 때 같은 방식으로 동작합니다. 예를 들어 정비사에게 자동차가 한 대 있고 자동차에 소유자가 한 명 있는 경우, 정비사의 자동차 소유자가 이에 해당합니다:

```rust
#[has_one]
pub car: HasOne<Option<Car>>,
#[has_one_through(Mechanic::car, Car::owner)]
pub car_owner: HasOneThrough<Option<Owner>>,
```

<!-- To pick one of many rows through the intermediate model, such as a project's latest deployment in any environment, give `#[has_one_through]` the [option](#has-one-of-many) itself, as in `#[has_one_through(Project::environments, Environment::deployments, latest_of_many)]`. Naming an environment's own `latest_deployment` as the second relationship doesn't compile. -->
프로젝트의 모든 환경에서 가장 최근 배포를 선택하는 경우처럼 중간 모델을 통해 여러 행 중 하나를 선택하려면, `#[has_one_through(Project::environments, Environment::deployments, latest_of_many)]`와 같이 `#[has_one_through]`에 [option](#has-one-of-many) 자체를 지정하세요. 환경 자체의 `latest_deployment`를 두 번째 관계로 지정하면 컴파일되지 않습니다.

<!-- A through relationship reads like a `#[has_many]` or `#[has_one]`: `project.deployments` holds the loaded deployments, `project.deployments()` queries them, and `Project::deployments` works with `with`, `has`, and `with_count`. The query joins the intermediate table, so you may filter by its columns. These are the project's production deployments: -->
중간 모델을 거치는 관계는 `#[has_many]` 또는 `#[has_one]`처럼 읽습니다. `project.deployments`는 로드된 배포를 담고, `project.deployments()`는 해당 배포를 쿼리하며, `Project::deployments`는 `with`, `has`, `with_count`과 함께 사용할 수 있습니다. 쿼리는 중간 테이블을 조인하므로 해당 테이블의 열로 필터링할 수 있습니다. 다음은 프로젝트의 프로덕션 배포입니다:

```rust
let deployments = project.deployments().filter(Environment::name.eq("production")).get().await?;
```

<!-- A through relationship only reads, since it can't choose which environment a new deployment belongs to. To create a deployment, create it through its environment, as in `create!(environment.deployments() { .. })`. A create through `project.deployments()` fails before it inserts anything, with an error that names `Environment::deployments`. -->
중간 모델을 거치는 관계는 새 배포가 속할 환경을 선택할 수 없으므로 읽기만 수행합니다. 배포를 생성하려면 `create!(environment.deployments() { .. })`처럼 해당 환경을 통해 생성하세요. `project.deployments()`을 통한 생성은 아무것도 삽입하기 전에 실패하며, `Environment::deployments`를 명시하는 오류가 발생합니다.

<a name="querying-related-models"></a>
<!-- ## Querying related models -->
## Querying related models

<!-- The relationship method returns a query of the related rows. `user.posts()` is a `db::Builder<Post>` that already keeps only this user's posts, so every [query builder](queries.md) clause works on it. This handler lists the signed-in user's drafts, newest first: -->
관계 메서드는 관련 행의 쿼리를 반환합니다. `user.posts()`는 이미 이 사용자의 게시물만 남기도록 제한된 `db::Builder<Post>`이므로 모든 [query builder](queries.md) 절을 사용할 수 있습니다. 이 핸들러는 로그인한 사용자의 초안을 최신순으로 나열합니다:

```rust
use laravel::auth::Authenticated;

use crate::models::{Post, User};

pub async fn drafts(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<Vec<Post>>> {
    let drafts = user.posts().filter(Post::published_at.is_null()).order_by(Post::created_at.desc()).get().await?;

    Ok(Json(drafts))
}
```

<!-- Counting and deleting work the same way: -->
개수 세기와 삭제도 같은 방식으로 동작합니다:

```rust
let count = user.posts().count().await?;

user.posts().filter(Post::votes.lt(-10)).delete().await?;
```

<!-- A condition you add with `|` still matches only this user's posts, so `user.posts().filter(Post::votes.gt(100) | Post::title.eq("Hello"))` never returns another user's post. -->
`|`로 추가한 조건도 여전히 이 사용자의 게시물에만 일치하므로, `user.posts().filter(Post::votes.gt(100) | Post::title.eq("Hello"))`는 다른 사용자의 게시물을 절대 반환하지 않습니다.

<!-- For a `#[belongs_to_many]` relationship, the method returns a `model::ManyToMany`, which also [writes join rows](#attaching-and-syncing-join-rows). `post.tags().get()` and `post.tags().count()` work on it directly. To add clauses, call `query()` first: -->
`#[belongs_to_many]` 관계에서 이 메서드는 `model::ManyToMany`를 반환하며, 이는 [writes join rows](#attaching-and-syncing-join-rows)도 수행합니다. `post.tags().get()`와 `post.tags().count()`는 여기서 직접 사용할 수 있습니다. 절을 추가하려면 먼저 `query()`를 호출하세요:

```rust
let post = Post::find_or_fail(1).await?;

let tags = post.tags().query().order_by(Tag::name).get().await?;
```

<a name="filtering-by-related-rows"></a>
<!-- ## Filtering by related rows -->
## Filtering by related rows

<!-- You may want only the models that have related rows, such as the users who have written a post. Pass the relationship to `has`: -->
게시물을 작성한 사용자처럼 관련 행이 있는 모델만 필요할 수 있습니다. `has`에 관계를 전달하세요:

```rust
use crate::models::{Post, User};

let authors = User::query().has(User::posts).get().await?;
let popular = User::query().has_where(User::posts, Post::votes.gt(10)).get().await?;
let lurkers = User::query().doesnt_have(User::posts).get().await?;
let unrecognized = User::query().doesnt_have_where(User::posts, Post::votes.gt(10)).get().await?;
```

<!--
| Method | Keeps the models that have |
| --- | --- |
| `has(User::posts)` | At least one post |
| `has_where(User::posts, condition)` | At least one post that meets `condition` |
| `doesnt_have(User::posts)` | No posts |
| `doesnt_have_where(User::posts, condition)` | No post that meets `condition`, which includes having no posts |
-->
| 메서드 | 다음 조건을 충족하는 모델을 유지 |
| --- | --- |
| `has(User::posts)` | 하나 이상의 게시물 |
| `has_where(User::posts, condition)` | `condition`을 충족하는 게시물이 하나 이상 |
| `doesnt_have(User::posts)` | 게시물 없음 |
| `doesnt_have_where(User::posts, condition)` | `condition`을 충족하는 게시물이 없음. 게시물이 전혀 없는 경우도 포함 |

<!-- `User::posts.exists()` is the condition that `has` adds. It's a `db::Condition`, so you may combine it with `|`, `&`, and `!`, or nest it in `has_where`. These find the users who have a post or a `@laravel.com` address, and the users who have a post with comments: -->
`User::posts.exists()`는 `has`이 추가하는 조건입니다. `db::Condition`이므로 `|`, `&`, `!`와 결합하거나 `has_where` 안에 중첩할 수 있습니다. 다음 예제는 게시물이 있거나 `@laravel.com` 주소가 있는 사용자와, 댓글이 달린 게시물이 있는 사용자를 찾습니다:

```rust
let users = User::query().filter(User::posts.exists() | User::email.ends_with("@laravel.com")).get().await?;
let commented = User::query().has_where(User::posts, Post::comments.exists()).get().await?;
```

<!-- `exists_where` is the condition that `has_where` adds, and you may combine it the same way. This finds the users who have a post with more than 10 votes or a `@laravel.com` address: -->
`exists_where`는 `has_where`이 추가하는 조건이며, 같은 방식으로 결합할 수 있습니다. 다음 예제는 득표수가 10보다 많은 게시물이 있거나 `@laravel.com` 주소가 있는 사용자를 찾습니다:

```rust
let users = User::query()
    .filter(User::posts.exists_where(Post::votes.gt(10)) | User::email.ends_with("@laravel.com"))
    .get()
    .await?;
```

<a name="filtering-by-the-number-of-related-rows"></a>
<!-- ### Filtering by the number of related rows -->
### Filtering by the number of related rows

<!-- Sometimes one related row isn't enough, such as when a leaderboard lists only the users who have written three or more posts. `User::posts.count()` is the number of a user's posts, and you compare it with a number to get a condition: -->
순위표에 게시물을 세 개 이상 작성한 사용자만 표시하는 경우처럼, 관련 행 하나만으로는 충분하지 않을 때가 있습니다. `User::posts.count()`는 사용자의 게시물 수이며, 이를 숫자와 비교하면 조건을 얻을 수 있습니다:

```rust
use crate::models::{Post, User};

let prolific = User::query().filter(User::posts.count().ge(3)).get().await?;
```

<!-- To count only some of the rows, pass a condition to `count_where`. This finds the users with at least three posts that have more than 10 votes: -->
일부 행만 세려면 `count_where`에 조건을 전달하세요. 다음 예제는 득표수가 10보다 많은 게시물이 세 개 이상 있는 사용자를 찾습니다:

```rust
let popular = User::query()
    .filter(User::posts.count_where(Post::votes.gt(10)).ge(3))
    .get()
    .await?;
```

<!-- The comparison is a condition like any other, so it combines with `|` and nests in `has_where`. These find the users with exactly one post or a `@laravel.com` address, and the users who have a post with five or more comments: -->
비교 결과도 다른 조건과 같은 조건이므로 `|`와 결합하고 `has_where` 안에 중첩할 수 있습니다. 다음 예제는 게시물이 정확히 하나 있거나 `@laravel.com` 주소가 있는 사용자와, 댓글이 다섯 개 이상 달린 게시물이 있는 사용자를 찾습니다:

```rust
let users = User::query().filter(User::posts.count().eq(1) | User::email.ends_with("@laravel.com")).get().await?;
let discussed = User::query().has_where(User::posts, Post::comments.count().ge(5)).get().await?;
```

<!-- The count also orders a query. This lists the users with the most posts first: -->
개수를 기준으로 쿼리 결과를 정렬할 수도 있습니다. 다음 예제는 게시물이 가장 많은 사용자부터 나열합니다:

```rust
let busiest = User::query().order_by(User::posts.count().desc()).limit(10).get().await?;
```

<!-- The count takes `eq`, `ne`, `lt`, `le`, `gt`, `ge`, and `between`, each with a whole number. -->
개수에는 `eq`, `ne`, `lt`, `le`, `gt`, `ge`, `between`를 사용할 수 있으며, 각각 음이 아닌 정수를 받습니다.

<a name="eager-loading"></a>
<!-- ## Eager loading -->
## Eager loading

<!-- Say you list 25 posts with each author's name. If you queried each post's author in the loop, you'd run 26 queries: one for the posts and one for each author. Eager loading needs two. `with` loads a relationship into every model a query returns: -->
게시물 25개를 각 작성자의 이름과 함께 나열한다고 가정해 보겠습니다. 반복문 안에서 각 게시물의 작성자를 조회하면 게시물 조회에 한 번, 각 작성자 조회에 한 번씩 총 26번의 쿼리를 실행하게 됩니다. 즉시 로딩에는 두 번이면 됩니다. `with`는 쿼리가 반환하는 모든 모델에 관계를 로드합니다:

```rust
use crate::models::Post;

let posts = Post::query().with(Post::user).get().await?;

for post in &posts {
    println!("{} by {}", post.title, post.user.name);
}
```

<!-- The query of posts runs first. Then one query loads the users of all those posts, and puts each user in its post's `user` field. To load several relationships, pass them as a tuple, such as `.with((Post::user, Post::comments))`. Each relationship runs its own query. -->
게시물 쿼리가 먼저 실행됩니다. 그런 다음 하나의 쿼리로 해당 게시물 모두의 사용자를 로드하고, 각 사용자를 해당 게시물의 `user` 필드에 넣습니다. 여러 관계를 로드하려면 `.with((Post::user, Post::comments))`처럼 튜플로 전달하세요. 각 관계는 자체 쿼리를 실행합니다.

<a name="nested-eager-loading"></a>
<!-- ### Nested eager loading -->
### Nested eager loading

<!-- To load the relationships of the related models, call `with` on the relationship. This loads each user's posts, and each post's comments and tags: -->
관련 모델의 관계를 로드하려면 관계에서 `with`를 호출하세요. 다음은 각 사용자의 게시물과 각 게시물의 댓글 및 태그를 로드합니다:

```rust
use crate::models::{Post, User};

let users = User::query()
    .with(User::posts.with((Post::comments, Post::tags)))
    .get()
    .await?;
```

<a name="constraining-eager-loads"></a>
<!-- ### Constraining eager loads -->
### Constraining eager loads

<!-- To load only some related models, pass a closure to the relationship's `query`. The closure adds clauses to the query that loads them. This loads each user's three newest published posts: -->
관련 모델 중 일부만 로드하려면 관계의 `query`에 클로저를 전달하세요. 클로저는 해당 모델을 로드하는 쿼리에 절을 추가합니다. 다음은 각 사용자의 게시된 게시물 중 최신 3개를 로드합니다:

```rust
use crate::models::{Post, User};

let users = User::query()
    .with(User::posts.query(|posts| {
        posts.filter(!Post::published_at.is_null()).order_by(Post::published_at.desc()).limit(3)
    }))
    .get()
    .await?;
```

<!-- A `limit` or `offset` applies to each user's posts, not to all the posts together, so every user gets their own three. Give a limited load an `order_by`, so you choose which posts each user gets. -->
`limit` 또는 `offset`는 전체 게시물을 한데 모아 적용하는 것이 아니라 각 사용자의 게시물에 적용하므로, 모든 사용자가 각자 자신의 게시물 3개를 가져옵니다. 개수를 제한하여 로드할 때는 `order_by`를 지정하여 각 사용자에게 어떤 게시물을 가져올지 선택하세요.

<!-- `with` and `query` chain in either order, so `User::posts.with(Post::comments).query(|posts| posts.limit(3))` loads the comments of each user's three posts. -->
`with`와 `query`는 어느 순서로든 연결할 수 있으므로, `User::posts.with(Post::comments).query(|posts| posts.limit(3))`는 각 사용자의 게시물 3개에 달린 댓글을 로드합니다.

<a name="counting-related-rows"></a>
<!-- ### Counting related rows -->
### Counting related rows

<!-- To show how many comments each post has without loading them, use `with_count`, then read the number with the relationship field's `count()`: -->
댓글을 로드하지 않고 각 게시물의 댓글 수를 표시하려면 `with_count`를 사용한 다음, 관계 필드의 `count()`로 개수를 읽으세요:

```rust
use crate::models::Post;

let posts = Post::query().with_count(Post::comments).get().await?;

for post in &posts {
    println!("{} has {} comments", post.title, post.comments.count());
}
```

<!-- To count only some rows, pass a constrained relationship. This counts each post's approved comments: -->
일부 행만 세려면 제약 조건이 적용된 관계를 전달하세요. 다음은 각 게시물의 승인된 댓글 수를 셉니다:

```rust
use crate::models::{Comment, Post};

let posts = Post::query()
    .with_count(Post::comments.query(|comments| comments.filter(Comment::approved.eq(true))))
    .get()
    .await?;
```

<a name="other-aggregate-functions"></a>
<!-- ### Sums, extremes, averages, and existence -->
### Sums, extremes, averages, and existence

<!-- Besides counting, you may add up, average, or pick the largest or smallest value of a related model's column, without loading the related models. A list of authors may show each author's total votes across their posts, and when they last published. Pass the relationship and the related model's column to `with_sum`, `with_max`, `with_min`, or `with_avg`, then read the value back with the method of the same name on the relationship field: -->
개수를 세는 것 외에도 관련 모델을 로드하지 않고 관련 모델 열의 합계나 평균을 구하거나 최댓값 또는 최솟값을 선택할 수 있습니다. 작성자 목록에는 각 작성자의 게시물 전체에 대한 총 투표 수와 마지막으로 게시한 시점을 표시할 수 있습니다. 관계와 관련 모델의 열을 `with_sum`, `with_max`, `with_min` 또는 `with_avg`에 전달한 다음, 관계 필드에서 같은 이름의 메서드로 값을 읽으세요:

```rust
use laravel::time::Timestamp;

use crate::models::{Post, User};

let users = User::query()
    .with_sum(User::posts, Post::votes)
    .with_max(User::posts, Post::published_at)
    .get()
    .await?;

for user in &users {
    let votes: i64 = user.posts.sum(Post::votes);
    let latest: Option<Timestamp> = user.posts.max(Post::published_at);
}
```

<!-- The column's type decides what each value reads as: -->
각 값을 읽을 때의 타입은 열의 타입에 따라 결정됩니다:

<!--
| Method | Columns | Reads as |
| --- | --- | --- |
| `sum(column)` | Numbers | An `i64` for integers, an `f64` for floats, and a `Decimal` for decimals, which is 0 when no row has a value |
| `avg(column)` | Numbers | `Option<f64>` |
| `max(column)`, `min(column)` | Numbers, text, dates, and times | `Option` of the column's type, without its own `Option` |
-->
| 메서드 | 열 | 읽히는 타입 |
| --- | --- | --- |
| `sum(column)` | 숫자 | 정수는 `i64`, 부동소수점 수는 `f64`, 십진수는 `Decimal`이며, 값을 가진 행이 없으면 0 |
| `avg(column)` | 숫자 | `Option<f64>` |
| `max(column)`, `min(column)` | 숫자, 텍스트, 날짜 및 시간 | 자체 `Option` 없이 열의 타입에 해당하는 `Option` |

<!-- `with_exists` checks whether each model has any related rows, and the field's `exists()` returns the answer. Like `with_count`, it takes a tuple of relationships: -->
`with_exists`는 각 모델에 관련 행이 있는지 확인하고, 필드의 `exists()`는 그 결과를 반환합니다. `with_count`처럼 관계 튜플을 받습니다:

```rust
let users = User::query().with_exists((User::posts, User::profile)).get().await?;

let writers = users.iter().filter(|user| user.posts.exists()).count();
```

<!-- A constrained relationship works with each of these, as it does with `with_count`. The column may also be a [join-row column](#reading-join-row-columns), such as `with_max(User::roles, Membership::expires_at)`. A model can hold several values of one relationship at once, so `with_count(User::posts)` and `with_sum(User::posts, Post::votes)` both fill `user.posts`. -->
조건이 지정된 관계는 `with_count`에서와 마찬가지로 이들 각각에서도 작동합니다. 열은 `with_max(User::roles, Membership::expires_at)`처럼 [join-row column](#reading-join-row-columns)일 수도 있습니다. 모델은 한 관계의 여러 값을 동시에 보유할 수 있으므로, `with_count(User::posts)`와 `with_sum(User::posts, Post::votes)`는 모두 `user.posts`를 채웁니다.

<!-- A model query has no `select` or `add_select`, because a model reads only its own columns. When a page needs other values from the database, these methods cover the common cases. For anything else, query with [`db::table`](queries.md#retrieving-rows) and map the rows into a struct that derives `db::FromRow`. -->
모델은 자신의 열만 읽으므로 모델 쿼리에는 `select`나 `add_select`가 없습니다. 페이지에 데이터베이스의 다른 값이 필요할 때, 이 메서드들로 일반적인 경우를 처리할 수 있습니다. 그 밖의 경우에는 [`db::table`](queries.md#retrieving-rows)로 쿼리하고 행을 `db::FromRow`를 derive하는 구조체에 매핑하세요.

<a name="loading-into-models-you-already-have"></a>
<!-- ### Loading into models you already have -->
### Loading into models you already have

<!-- When you already have a model, such as one from [route model binding](models.md#route-model-binding), `load` loads its relationships. It also works on a `Vec` or slice of models, and takes what `with` takes, including a tuple: -->
[route model binding](models.md#route-model-binding)에서 얻은 모델처럼 이미 모델이 있는 경우, `load`는 해당 모델의 관계를 로드합니다. 모델의 `Vec`나 슬라이스에서도 작동하며, 튜플을 포함하여 `with`가 받는 것을 받습니다:

```rust
use laravel::inertia::{self, props};

use crate::models::{Post, User};

pub async fn show(mut user: User) -> laravel::Result<inertia::Response> {
    user.load(User::posts.with(Post::comments)).await?;

    inertia::render("Users/Show", props! { user })
}
```

```rust
let mut users = User::all().await?;

users.load((User::posts, User::profile)).await?;
```

<!-- `load` runs its query every time, and replaces what a model already holds. When some of your models may already hold a relationship, use `load_missing` instead. Say a helper renders posts with their authors, and some of its callers loaded the authors with `with`. `load_missing` loads the authors only into the posts that don't hold them yet, and runs no query when every post holds its author: -->
`load`는 매번 쿼리를 실행하고 모델이 이미 보유한 내용을 교체합니다. 일부 모델이 이미 관계를 보유하고 있을 수 있다면 대신 `load_missing`를 사용하세요. 헬퍼가 게시물을 작성자와 함께 렌더링하고, 이 헬퍼를 호출하는 일부 코드에서 `with`로 작성자를 로드했다고 가정해 보겠습니다. `load_missing`는 아직 작성자를 보유하지 않은 게시물에만 작성자를 로드하며, 모든 게시물이 작성자를 보유하고 있으면 쿼리를 실행하지 않습니다:

```rust
use laravel::inertia::{self, props};

use crate::models::Post;

pub async fn render_feed(mut posts: Vec<Post>) -> laravel::Result<inertia::Response> {
    posts.load_missing(Post::user).await?;

    inertia::render("Posts/Feed", props! { posts })
}
```

<!-- A nested relationship loads the same way at each level. This loads the posts of the users that don't hold them yet, then the comments of every post that doesn't hold them yet, including the posts the users already held: -->
중첩된 관계는 각 수준에서 같은 방식으로 로드됩니다. 다음은 아직 게시물을 보유하지 않은 사용자의 게시물을 로드한 다음, 사용자가 이미 보유한 게시물을 포함하여 아직 댓글을 보유하지 않은 모든 게시물의 댓글을 로드합니다:

```rust
users.load_missing(User::posts.with(Post::comments)).await?;
```

<!-- `load_count` counts a relationship's rows for models you already have, as `with_count` does in a query. `load_exists`, `load_sum`, `load_max`, `load_min`, and `load_avg` work the same way, and each also works on a `Vec` of models. This handler shows a user from route model binding with their number of posts and the posts' total votes: -->
`load_count`는 쿼리에서 `with_count`가 하는 것처럼 이미 보유한 모델에 대해 관계의 행 수를 셉니다. `load_exists`, `load_sum`, `load_max`, `load_min`, `load_avg`도 같은 방식으로 작동하며, 각각 모델의 `Vec`에서도 작동합니다. 이 핸들러는 라우트 모델 바인딩으로 얻은 사용자를 해당 사용자의 게시물 수 및 게시물의 총 투표 수와 함께 표시합니다:

```rust
use laravel::inertia::{self, props};

use crate::models::{Post, User};

pub async fn show(mut user: User) -> laravel::Result<inertia::Response> {
    user.load_count(User::posts).await?;
    user.load_sum(User::posts, Post::votes).await?;

    inertia::render("Users/Show", props! { user })
}
```

<!-- The same methods work on a relationship you've loaded, so you may count each post's comments after loading a user's posts: -->
이미 로드한 관계에서도 같은 메서드들이 작동하므로, 사용자의 게시물을 로드한 후 각 게시물의 댓글 수를 셀 수 있습니다:

```rust
user.load(User::posts).await?;
user.posts.load_count(Post::comments).await?;
```

<!-- A model that holds only a relationship's count from [`with_count`](#counting-related-rows) doesn't hold the relationship, so `load_missing` loads it. A constrained relationship's clauses apply only to the models that `load_missing` loads into. A model that already holds the relationship keeps it as it is, even when another query loaded it. To replace it, use `load`. -->
[`with_count`](#counting-related-rows)에서 가져온 관계의 개수만 보유한 모델은 관계 자체를 보유하지 않으므로 `load_missing`이 이를 로드합니다. 제약 조건이 있는 관계의 절은 `load_missing`이 관계를 로드해 넣는 모델에만 적용됩니다. 이미 관계를 보유한 모델은 다른 쿼리가 해당 관계를 로드했더라도 그대로 유지합니다. 이를 교체하려면 `load`을 사용하세요.

<a name="reading-loaded-relationships"></a>
<!-- ### Reading loaded relationships -->
### Reading loaded relationships

<!-- A loaded relationship field reads like its value. A `BelongsTo<User>` reads like a `User`, and a `HasMany<Comment>` like a slice of comments: -->
로드된 관계 필드는 해당 값처럼 읽을 수 있습니다. `BelongsTo<User>`은 `User`처럼, `HasMany<Comment>`은 댓글 슬라이스처럼 읽을 수 있습니다:

```rust
let post = Post::query().with((Post::user, Post::comments)).find_or_fail(1).await?;

let author = &post.user.name;
let count = post.comments.len();

for comment in &post.comments {
    // ...
}
```

<!-- Reading a relationship that the query didn't load panics. The message names the call to add: -->
쿼리가 로드하지 않은 관계를 읽으면 패닉이 발생합니다. 메시지에는 추가해야 할 호출이 명시됩니다:

```text
Post::comments isn't loaded; add `.with(Post::comments)` to the query
```

<!-- When loading depends on a condition, use the methods that don't panic: -->
조건에 따라 로드 여부가 달라지는 경우 패닉을 일으키지 않는 메서드를 사용하세요:

<!--
| Method | Returns |
| --- | --- |
| `is_loaded()` | Whether a query loaded the relationship |
| `try_loaded()` | `Some` of the loaded value, or `None` |
| `count()` | The number from [`with_count`](#counting-related-rows). On `HasMany` and `BelongsToMany`, without `with_count`, the number of loaded models |
| `exists()` | Whether a related row exists, from `with_exists`, `with_count`, or the loaded models |
| `sum(column)`, `max(column)`, `min(column)`, `avg(column)` | The value from [`with_sum` and its relatives](#other-aggregate-functions) |
-->
| 메서드 | 반환값 |
| --- | --- |
| `is_loaded()` | 쿼리가 관계를 로드했는지 여부 |
| `try_loaded()` | 로드된 값의 `Some` 또는 `None` |
| `count()` | [`with_count`](#counting-related-rows)의 숫자. `HasMany` 및 `BelongsToMany`에서는 `with_count`가 없으면 로드된 모델의 수 |
| `exists()` | `with_exists`, `with_count` 또는 로드된 모델에서 확인한 관련 행의 존재 여부 |
| `sum(column)`, `max(column)`, `min(column)`, `avg(column)` | [`with_sum` and its relatives](#other-aggregate-functions)의 값 |

<!-- Reading a value the query didn't compute panics too, and names the call to add, such as `` add `.with_max(User::posts, Post::votes)` to the query ``. -->
쿼리에서 계산하지 않은 값을 읽어도 패닉이 발생하며, `` add `.with_max(User::posts, Post::votes)` to the query ``처럼 추가해야 할 호출을 알려 줍니다.

<a name="creating-related-models"></a>
<!-- ## Creating and updating related models -->
## Creating and updating related models

<!-- To add a comment to a post, pass the post's `comments()` query to `create!`, followed by the comment's fields. The create sets the comment's `post_id` to the post's key: -->
게시물에 댓글을 추가하려면 게시물의 `comments()` 쿼리를 `create!`에 전달하고, 그 뒤에 댓글의 필드를 지정합니다. 생성 작업은 댓글의 `post_id`를 게시물의 키로 설정합니다:

```rust
use laravel::auth::Authenticated;
use laravel::model::create;

use crate::models::{Post, User};

pub async fn store(post: Post, Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    create!(post.comments() { body: "First!", user: &user }).await?;

    Ok(Redirect::back())
}
```

<!-- Creating through a relationship also works with a [fill struct](models.md#fill-structs), as in `create!(post.comments() { ..input })`, and with a list: -->
관계를 통한 생성은 `create!(post.comments() { ..input })`에서처럼 [fill struct](models.md#fill-structs)에서도 작동하며, 목록에서도 작동합니다:

```rust
let comments = create!([
    post.comments() { body: "One", user: &user },
    post.comments() { body: "Two", user: &user },
])
.await?;
```

<!-- Through a `#[belongs_to_many]` relationship, the create inserts the tag and the join row that links it to the post: -->
`#[belongs_to_many]` 관계를 통한 생성 작업은 태그와 이를 게시물에 연결하는 조인 행을 삽입합니다:

```rust
let tag = create!(post.tags() { name: "Rust" }).await?;
```

<!-- To build the create in steps, `post.comments().create()` returns the comment's create builder with the foreign key set. `create_many` takes a list of creates or fill structs, and inserts them in one transaction: -->
생성 작업을 단계별로 구성할 수 있도록 `post.comments().create()`는 외래 키가 설정된 댓글 생성 빌더를 반환합니다. `create_many`는 생성 작업 또는 채우기 구조체의 목록을 받아 하나의 트랜잭션에서 삽입합니다:

```rust
let comment = post.comments().create().body("Nice post!").user(&user).await?;
let tags = post.tags().create_many([Tag::create().name("Rust"), Tag::create().name("Laravel")]).await?;
```

<!-- To create a model with its related models in one call, such as a user with their first post, see [creating related models together](models.md#creating-related-models-together). -->
사용자와 그 사용자의 첫 게시물처럼 모델과 관련 모델을 한 번의 호출로 생성하려면 [creating related models together](models.md#creating-related-models-together)를 참조하세요.

<!-- To change which model a `#[belongs_to]` relationship refers to, such as to move a post to another author, update the relationship's field with the model: -->
게시물을 다른 작성자에게 옮기는 경우처럼 `#[belongs_to]` 관계가 참조하는 모델을 변경하려면 해당 모델로 관계 필드를 업데이트하세요:

```rust
use laravel::model::update;

update!(post { user: &user }).await?;
```

<!-- The update sets `user_id` to the user's key, and puts the user in `post.user`, so you can read `post.user` without loading it. -->
업데이트는 `user_id`를 사용자의 키로 설정하고 사용자를 `post.user`에 넣으므로, 별도로 로드하지 않고도 `post.user`를 읽을 수 있습니다.

<a name="attaching-and-syncing-join-rows"></a>
<!-- ## Attaching and syncing join rows -->
## Attaching and syncing join rows

<!-- A `#[belongs_to_many]` method also writes the join table. When a user saves a post with the tags they picked, `sync` links exactly those tags: -->
`#[belongs_to_many]` 메서드도 조인 테이블에 데이터를 씁니다. 사용자가 선택한 태그와 함께 게시물을 저장하면, `sync`는 정확히 해당 태그들만 연결합니다:

```rust
use laravel::validation::Valid;

use crate::models::Post;

#[laravel::form]
#[validate(anyone)]
pub struct PostTags {
    pub tag_ids: Vec<i64>,
}

pub async fn update(post: Post, Valid(input): Valid<PostTags>) -> laravel::Result<Redirect> {
    post.tags().sync(&input.tag_ids).await?;

    Ok(Redirect::back())
}
```

<!--
| Method | What it does |
| --- | --- |
| `attach(tags)` | Inserts a join row for each tag |
| `detach(tags)` | Deletes the join rows of the tags, and returns how many it deleted |
| `sync(tags)` | Links exactly `tags`. It attaches the tags that aren't linked, and detaches the linked tags that aren't in `tags` |
| `toggle(tags)` | Detaches the linked tags of `tags`, and attaches the others |
| `update_join_row(tag, values)` | Sets `values` on the join row of `tag`, such as a `pinned` column of `post_tag` |
-->
| 메서드 | 수행 작업 |
| --- | --- |
| `attach(tags)` | 각 태그에 대해 조인 행을 삽입합니다 |
| `detach(tags)` | 태그의 조인 행을 삭제하고 삭제한 행 수를 반환합니다 |
| `sync(tags)` | 정확히 `tags`만 연결합니다. 연결되지 않은 태그를 연결하고, 연결된 태그 중 `tags`에 없는 태그는 연결을 해제합니다 |
| `toggle(tags)` | `tags`의 연결된 태그를 분리하고 나머지를 연결합니다 |
| `update_join_row(tag, values)` | `tag`의 조인 행에 `values`을 설정합니다. 예를 들어 `post_tag`의 `pinned` 열에 설정합니다 |

<!-- Each method takes a model or its key, by value or by reference, alone or in an array, `Vec`, or slice: -->
각 메서드는 모델이나 모델의 키를 값 또는 참조로 받으며, 단독으로 전달하거나 배열, `Vec` 또는 슬라이스로 전달할 수 있습니다:

```rust
use laravel::db;
use laravel::model::create;

use crate::models::Tag;

let rust = create!(Tag { name: "Rust" }).await?;
let release = create!(Tag { name: "Release notes" }).await?;

post.tags().attach([&rust, &release]).await?;
post.tags().attach([1, 2]).await?;
post.tags().detach(&release).await?;
post.tags().update_join_row(&rust, db::values! { pinned: true }).await?;
```

<!-- To set columns of the join rows as you link them, pass a pair of the models and their values. `attach` and `toggle` set the values on the rows they insert, and `sync` sets them on every row it keeps, too: -->
조인 행을 연결하면서 해당 행의 컬럼을 설정하려면 모델과 그 값의 쌍을 전달하세요. `attach` 및 `toggle`은 삽입하는 행에 값을 설정하며, `sync`는 유지하는 모든 행에도 값을 설정합니다:

```rust
post.tags().attach((&rust, db::values! { pinned: true })).await?;
post.tags().sync([(&release, db::values! { pinned: true }), (&rust, db::values! { pinned: false })]).await?;
```

<!-- To read these columns back with the tags, and to have the compiler check their names and types, describe them in a [join row](#reading-join-row-columns). -->
이 컬럼들을 태그와 함께 다시 읽고 컴파일러가 컬럼의 이름과 타입을 검사하도록 하려면 [join row](#reading-join-row-columns)에 컬럼을 정의하세요.

<!-- `sync` and `toggle` return a `model::SyncChanges`, with the keys they `attached` and `detached`, and the keys whose values `sync` `updated`: -->
`sync` 및 `toggle`은 `model::SyncChanges`를 반환하며, 여기에는 `attached` 및 `detached`한 키와 `sync`가 값을 `updated`한 키가 포함됩니다:

```rust
let changes = post.tags().sync([2, 3]).await?;

if !changes.attached.is_empty() {
    // Tell the followers of the new tags...
}
```

<a name="reading-join-row-columns"></a>
<!-- ## Reading join-row columns -->
## Reading join-row columns

<!-- A join table often holds more than the two keys. A user's role may expire, so `role_user` has an `expires_at` column next to `user_id` and `role_id`, and the admin page shows each role with its expiry. To read these columns with the related models, describe them in a struct marked `#[join_row]`, with a field per column: -->
조인 테이블에는 두 키 외에도 다른 데이터가 저장되는 경우가 많습니다. 사용자의 역할은 만료될 수 있으므로 `role_user`에는 `user_id` 및 `role_id` 옆에 `expires_at` 컬럼이 있으며, 관리자 페이지에는 각 역할이 만료 시점과 함께 표시됩니다. 이 컬럼들을 관련 모델과 함께 읽으려면 `#[join_row]`가 지정된 구조체에 컬럼마다 필드를 하나씩 정의하세요:

```rust
// src/models/membership.rs
use laravel::model::join_row;
use laravel::time::Timestamp;

/// A row of `role_user`: a user's role, and when it expires.
#[join_row(table = "role_user")]
pub struct Membership {
    pub level: String,
    pub expires_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
```

<!-- The struct lists only the columns you use. By default, its table is the struct's name in snake case, so a `RoleUser` struct reads `role_user`. A struct with a name of its own, such as `Membership`, names its table with `#[join_row(table = "..")]`. A field's type is its cast, as on a model, and `#[column("..")]` and `#[default]` work as they do on a model's fields. Like `#[model]`, `#[join_row]` derives `Clone`, `Debug`, and `Serialize`, so a user's roles serialize with their rows under `join`. As with a model's timestamps, a `created_at` field gets the current time when a write inserts the join row, and an `updated_at` field gets it whenever a write inserts or changes the row. -->
구조체에는 사용하는 컬럼만 나열합니다. 기본적으로 테이블 이름은 구조체 이름을 스네이크 케이스로 변환한 것이므로, `RoleUser` 구조체는 `role_user`을 읽습니다. `Membership`처럼 고유한 이름을 가진 구조체는 `#[join_row(table = "..")]`로 테이블 이름을 지정합니다. 모델과 마찬가지로 필드의 타입이 해당 필드의 캐스트이며, `#[column("..")]` 및 `#[default]`는 모델의 필드에서와 동일하게 작동합니다. `#[model]`처럼 `#[join_row]`는 `Clone`, `Debug` 및 `Serialize`을 파생하므로, 사용자의 역할을 직렬화하면 해당 행도 `join` 아래에 포함됩니다. 모델의 타임스탬프와 마찬가지로 `created_at` 필드는 쓰기 작업으로 조인 행이 삽입될 때 현재 시간을 받고, `updated_at` 필드는 쓰기 작업으로 행이 삽입되거나 변경될 때마다 현재 시간을 받습니다.

<!-- Then name the struct as the relationship field's second type parameter, on both sides of the relationship: -->
그런 다음 관계의 양쪽에서 해당 구조체를 관계 필드의 두 번째 타입 매개변수로 지정하세요:

```rust
// src/models/user.rs
use laravel::model::{BelongsToMany, model};

use crate::models::{Membership, Role};

#[model]
pub struct User {
    pub id: i64,
    // ...

    #[belongs_to_many]
    pub roles: BelongsToMany<Role, Membership>,
}
```

```rust
// src/models/role.rs
#[model]
pub struct Role {
    pub id: i64,
    pub name: String,

    #[belongs_to_many]
    pub users: BelongsToMany<User, Membership>,
}
```

<!-- The relationship takes its table from the join row. -->
관계는 조인 행에서 테이블을 가져옵니다.

<!-- Eager loading reads the join row of each related model. Each item of `user.roles` is a `model::Joined<Role, Membership>`, which reads like a `Role` and holds its row in `join`: -->
즉시 로딩은 각 관련 모델의 조인 행을 읽습니다. `user.roles`의 각 항목은 `model::Joined<Role, Membership>`이며, `Role`처럼 읽을 수 있고 해당 행을 `join`에 보관합니다:

```rust
pub async fn show(mut user: User) -> laravel::Result<Response> {
    user.load(User::roles).await?;

    let admin_until = user
        .roles
        .iter()
        .find(|role| role.name == "admin")
        .and_then(|role| role.join.expires_at);

    inertia::render("Users/Show", props! { user, admin_until })
}
```

<!-- A role's methods work through it, and a `&Joined<Role, Membership>` passes where a function takes a `&Role`. The writes of `user.roles()` take a loaded role as they take a `Role`, so `user.roles().detach(&user.roles[0])` unlinks that role. -->
이를 통해 역할의 메서드를 사용할 수 있으며, 함수가 `&Role`을 받는 곳에 `&Joined<Role, Membership>`을 전달할 수 있습니다. `user.roles()`의 쓰기 작업은 `Role`을 받는 것처럼 로드된 역할을 받으므로, `user.roles().detach(&user.roles[0])`는 해당 역할과의 연결을 해제합니다.

<!-- To query one user's roles with their join rows without loading them into the user, such as to show them a page at a time, call `joined` on the relationship. Add clauses with `query`, then call `get`, `first`, `paginate`, `simple_paginate`, or `cursor`: -->
한 번에 한 페이지씩 표시하는 경우처럼, 한 사용자의 역할을 사용자에 로드하지 않고 조인 행과 함께 조회하려면 관계에서 `joined`을 호출하세요. `query`로 절을 추가한 다음 `get`, `first`, `paginate`, `simple_paginate` 또는 `cursor`을 호출하세요:

```rust
let roles = user
    .roles()
    .joined()
    .query(|roles| roles.order_by(Membership::created_at.desc()))
    .paginate(15)
    .await?;
```

<!-- `find` and `find_or_fail` read one related model with its row, by the model's key. `find` returns `None` when the user isn't linked to the role: -->
`find`과 `find_or_fail`은 모델의 키로 관련 모델 하나를 해당 행과 함께 읽습니다. 사용자가 해당 역할에 연결되어 있지 않으면 `find`는 `None`을 반환합니다:

```rust
let expires_at = user
    .roles()
    .joined()
    .find(2)
    .await?
    .and_then(|role| role.join.expires_at);
```

<!-- `user.roles().get()` still returns plain roles. -->
`user.roles().get()`는 여전히 일반 역할을 반환합니다.

<a name="filtering-by-join-row-columns"></a>
<!-- ### Filtering and ordering by join-row columns -->
### Filtering and ordering by join-row columns

<!-- `#[join_row]` gives the struct a typed column per field, such as `Membership::expires_at`. It works in every query that already joins the join table: the relationship's own query, the clauses of an eager load, `has_where`, `doesnt_have_where`, and `with_count`. A scope on the join row names a filter you use often, and a method on the join row checks one row you've loaded: -->
`#[join_row]`는 구조체의 각 필드에 `Membership::expires_at`과 같은 타입이 지정된 컬럼을 제공합니다. 이 컬럼은 조인 테이블을 이미 조인하는 모든 쿼리에서 사용할 수 있습니다. 여기에는 관계 자체의 쿼리, 즉시 로딩의 절, `has_where`, `doesnt_have_where`, `with_count`가 포함됩니다. 조인 행의 스코프는 자주 사용하는 필터에 이름을 붙이고, 조인 행의 메서드는 로드한 행 하나를 검사합니다:

```rust
use laravel::db::Condition;

impl Membership {
    /// Memberships that haven't expired.
    pub fn current() -> Condition {
        Membership::expires_at.is_null() | Membership::expires_at.gt(laravel::now())
    }

    /// Whether this membership hasn't expired.
    pub fn is_current(&self) -> bool {
        self.expires_at
            .is_none_or(|expires_at| expires_at > laravel::now().timestamp())
    }
}

let user = User::query()
    .with(User::roles.query(|roles| roles.filter(Membership::current()).order_by(Membership::created_at.desc())))
    .find_or_fail(1)
    .await?;

let admins = User::query().has_where(User::roles, Role::name.eq("admin") & Membership::current()).get().await?;
let lapsed = User::query().doesnt_have_where(User::roles, Membership::current()).get().await?;
```

<!-- After `user.load(User::roles)`, as in the `show` handler above, `is_current` picks out the expired roles: -->
위의 `show` 핸들러에서처럼 `user.load(User::roles)` 이후에는 `is_current`가 만료된 역할을 골라냅니다:

```rust
let expired: Vec<&str> = user
    .roles
    .iter()
    .filter(|role| !role.join.is_current())
    .map(|role| role.name.as_str())
    .collect();
```

<!-- To check one user's role without loading their roles, such as in a policy, filter the relationship's query: -->
정책에서처럼 사용자의 역할을 로드하지 않고 한 사용자의 역할을 확인하려면 관계의 쿼리에 필터를 적용하세요:

```rust
let is_admin = user
    .roles()
    .query()
    .filter(Role::name.eq("admin") & Membership::current())
    .exists()
    .await?;
```

<!-- `latest`, `oldest`, `pluck`, and `value` take join-row columns too: -->
`latest`, `oldest`, `pluck`, `value`도 조인 행의 열을 받습니다:

```rust
let newest: Vec<String> = user
    .roles()
    .query()
    .latest(Membership::created_at)
    .pluck(Role::name)
    .await?;
```

<a name="writing-join-row-columns"></a>
<!-- ### Writing join-row columns -->
### Writing join-row columns

<!-- To set a join row's columns in `attach`, `sync`, `toggle`, and `update_join_row`, pair the related model with `joined!`, followed by the join row's name and its columns. The compiler checks each column's name and the type of its value. As in a struct literal, a variable with the column's name may stand alone, as `level` does here: -->
`attach`, `sync`, `toggle`, `update_join_row`에서 조인 행의 열을 설정하려면 관련 모델을 `joined!`와 쌍으로 묶고, 그 뒤에 조인 행의 이름과 열을 지정합니다. 컴파일러는 각 열의 이름과 값의 타입을 검사합니다. 구조체 리터럴에서처럼 열과 이름이 같은 변수는 여기의 `level`처럼 단독으로 사용할 수 있습니다:

```rust
use laravel::model::joined;
use laravel::validation::Valid;

#[laravel::form]
#[validate(anyone)]
pub struct GrantRole {
    pub level: String,
}

pub async fn grant(user: User, role: Role, Valid(GrantRole { level }): Valid<GrantRole>) -> laravel::Result<Redirect> {
    user.roles()
        .attach((&role, joined!(Membership { level, expires_at: laravel::now().plus(30.days()) })))
        .await?;

    Ok(Redirect::back())
}
```

<!-- `sync` takes a list of pairs, one per role, and `update_join_row` takes the role and its values: -->
`sync`는 역할마다 하나씩 쌍으로 구성된 목록을 받고, `update_join_row`는 역할과 해당 값을 받습니다:

```rust
user.roles()
    .sync([
        (1, joined!(Membership { level: "owner", expires_at: None })),
        (2, joined!(Membership { level: "member", expires_at: laravel::now().plus(7.days()) })),
    ])
    .await?;

user.roles().update_join_row(&role, joined!(Membership { expires_at: None })).await?;
```

<!-- An edit form that sends only the fields that changed, such as a `PATCH` request, needs a [fill struct](models.md#fill-structs) for the join row, with [`Sometimes`](models.md#updating-only-the-fields-a-request-sends) fields. Put `..input` at the end of `joined!`, and a field the request leaves out keeps its column: -->
`PATCH` 요청처럼 변경된 필드만 보내는 편집 폼에는 [`Sometimes`](models.md#updating-only-the-fields-a-request-sends) 필드가 있는 조인 행용 [fill struct](models.md#fill-structs)가 필요합니다. `joined!` 끝에 `..input`를 넣으면 요청에서 생략한 필드의 열은 그대로 유지됩니다:

```rust
use laravel::validation::{Sometimes, Valid};

#[laravel::form(fills = Membership)]
#[validate(anyone)]
pub struct EditMembership {
    pub level: Sometimes<String>,
    pub expires_at: Sometimes<Option<Timestamp>>,
}

pub async fn update(user: User, role: Role, Valid(input): Valid<EditMembership>) -> laravel::Result<Redirect> {
    user.roles().update_join_row(&role, joined!(Membership { ..input })).await?;

    Ok(Redirect::back())
}
```

<!-- When your code decides which columns to set, build the values in steps. `Membership::values()` returns a builder with a setter for each column, and `.fill(input)` is the builder's `..input`. The writes take the builder as they take `joined!`: -->
코드에서 설정할 열을 결정할 때는 값을 단계별로 구성하세요. `Membership::values()`는 각 열의 세터가 있는 빌더를 반환하고, `.fill(input)`는 빌더의 `..input`입니다. 쓰기 작업은 `joined!`를 받는 것처럼 빌더를 받습니다:

```rust
let mut values = Membership::values().fill(input);

if role.name == "admin" {
    values = values.expires_at(laravel::now().plus(30.days()));
}

user.roles().update_join_row(&role, values).await?;
```

<!-- To create a role and link it with its join row's columns, create the role, then attach it, in a [transaction](database.md#transactions): -->
역할을 생성하고 조인 행의 열과 함께 연결하려면 [transaction](database.md#transactions) 안에서 역할을 생성한 다음 연결하세요:

```rust
use laravel::db;
use laravel::model::create;

let role = db::transaction(async |_| {
    let role = create!(Role { name: "Billing" }).await?;
    user.roles().attach((&role, joined!(Membership { level: "owner" }))).await?;

    Ok(role)
})
.await?;
```

<a name="polymorphic-relationships"></a>
<!-- ## Polymorphic relationships -->
## Polymorphic relationships

<!-- Sometimes one kind of model belongs to more than one kind of parent. Say your application lets users comment on both blog posts and videos. Rather than a `comments` table for each, a polymorphic relationship keeps every comment in one table, and each row says which kind of model it belongs to and which one. -->
때로는 한 종류의 모델이 여러 종류의 부모에 속합니다. 애플리케이션에서 사용자가 블로그 게시물과 동영상 모두에 댓글을 달 수 있다고 가정해 보세요. 다형성 관계는 각각에 대해 `comments` 테이블을 두는 대신 모든 댓글을 하나의 테이블에 저장하며, 각 행은 자신이 어떤 종류의 모델에 속하는지와 그중 어느 모델에 속하는지를 나타냅니다.

<!-- The `comments` table holds a type column and a key column for the parent. The schema builder's `morphs` adds both, with an index on the pair: -->
`comments` 테이블에는 부모의 타입 열과 키 열이 있습니다. 스키마 빌더의 `morphs`는 두 열을 모두 추가하고, 이 두 열의 조합에 인덱스를 생성합니다:

```rust
tx.schema()
    .create("comments", |table| {
        table.id();
        table.text("body");
        table.morphs("commentable");
        table.timestamps();
    })
    .await?;
```

<!-- `morphs("commentable")` adds `commentable_type`, a string, and `commentable_id`, a big integer. Use `uuid_morphs` or `ulid_morphs` when the parents have UUID or ULID keys, and the `nullable_` forms when a row may belong to nothing. -->
`morphs("commentable")`는 문자열인 `commentable_type`과 큰 정수인 `commentable_id`를 추가합니다. 부모의 키가 UUID 또는 ULID이면 `uuid_morphs` 또는 `ulid_morphs`를 사용하고, 행이 어디에도 속하지 않을 수 있다면 `nullable_` 형식을 사용하세요.

<a name="declaring-polymorphic-relationships"></a>
<!-- ### Declaring polymorphic relationships -->
### Declaring polymorphic relationships

<!-- First, list the models a comment may belong to as an enum, and mark it `#[morph]`. Each variant holds one model: -->
먼저 댓글이 속할 수 있는 모델을 열거형으로 나열하고 `#[morph]`로 표시하세요. 각 변형은 모델 하나를 담습니다:

```rust
// src/models/comment.rs
use laravel::model::{MorphTo, MorphType, model, morph};
use laravel::time::Timestamp;

use crate::models::{Post, Video};

#[morph]
pub enum Commentable {
    Post(Post),
    Video(Video),
}

#[model]
pub struct Comment {
    pub id: i64,
    pub body: String,
    pub commentable_type: MorphType<Commentable>,
    pub commentable_id: i64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[morph_to]
    pub commentable: MorphTo<Commentable>,
}
```

<!-- A `#[morph_to]` field reads the two columns named after it, so `commentable` reads `commentable_type` and `commentable_id`. When those columns are nullable, make both fields `Option`s and declare the relationship `MorphTo<Option<Commentable>>`. -->
`#[morph_to]` 필드는 자신의 이름을 기반으로 명명된 두 열을 읽으므로, `commentable`는 `commentable_type`와 `commentable_id`를 읽습니다. 이 열들이 null을 허용한다면 두 필드를 모두 `Option`로 만들고 관계를 `MorphTo<Option<Commentable>>`로 선언하세요.

<!-- The type column stores each model's morph name. A model's morph name is its struct's name in snake case, so `Post` stores `post` and `BlogPost` stores `blog_post`. To store another name, such as one that rows already hold, give it with `#[model(morph = "..")]`: -->
타입 열은 각 모델의 morph 이름을 저장합니다. 모델의 morph 이름은 구조체 이름을 스네이크 케이스로 변환한 것이므로, `Post`는 `post`를 저장하고 `BlogPost`는 `blog_post`를 저장합니다. 행에 이미 저장된 이름처럼 다른 이름을 저장하려면 `#[model(morph = "..")]`로 지정하세요:

```rust
#[model(morph = "clip")]
pub struct Video {
    // ...
}
```

<!-- The enum is the complete list. `MorphType<Commentable>` reads only `post` and `clip`, so a query that reads a comment with any other type fails, and a write can only store the name of a model the enum lists. Each of the enum's models needs the same key type, and two of them can't share a morph name. Renaming a struct changes its morph name, so a model that rows already refer to keeps its old name with `#[model(morph = "..")]`. -->
열거형이 전체 목록을 정의합니다. `MorphType<Commentable>`는 `post`와 `clip`만 읽으므로, 그 외의 타입을 가진 댓글을 읽는 쿼리는 실패하며, 쓰기 작업은 열거형에 나열된 모델의 이름만 저장할 수 있습니다. 열거형의 모든 모델은 같은 키 타입을 사용해야 하며, 두 모델이 같은 morph 이름을 공유할 수 없습니다. 구조체의 이름을 바꾸면 morph 이름도 바뀌므로, 행에서 이미 참조하는 모델은 `#[model(morph = "..")]`로 기존 이름을 유지합니다.

<!-- Then declare the other side on each parent. `#[morph_many]` names the `#[morph_to]` relationship that points back, so a typo, or a parent the enum doesn't list, fails to compile: -->
그런 다음 각 부모에 반대쪽 관계를 선언하세요. `#[morph_many]`는 자신을 다시 가리키는 `#[morph_to]` 관계의 이름을 지정하므로, 오타가 있거나 부모가 열거형에 나열되어 있지 않으면 컴파일에 실패합니다:

```rust
// src/models/post.rs
use laravel::model::{MorphMany, MorphOne, model};

use crate::models::{Comment, Image};

#[model]
pub struct Post {
    pub id: i64,
    pub title: String,

    #[morph_many(Comment::commentable)]
    pub comments: MorphMany<Comment>,
    #[morph_one(Image::imageable)]
    pub image: MorphOne<Option<Image>>,
}
```

<!-- `#[morph_one]` works the same way for a parent with at most one related row, such as a post's cover image. Both read like `#[has_many]` and `#[has_one]`: `post.comments` holds the loaded comments, `post.comments()` queries them, and `Post::comments` works with `with`, `has`, and `with_count`. They read only the rows whose type column holds the parent's morph name, so a video's comments never show up under the post with the same key. `local_key` names another column of the parent, as `#[has_many]` does, and `#[morph_one]` takes [`latest_of_many`](#has-one-of-many) and the other options that pick one of many rows. -->
`#[morph_one]`는 게시물의 표지 이미지처럼 관련 행이 최대 하나인 부모에 대해 같은 방식으로 작동합니다. 둘 다 `#[has_many]` 및 `#[has_one]`처럼 읽습니다. `post.comments`는 로드된 댓글을 담고, `post.comments()`는 댓글을 조회하며, `Post::comments`는 `with`, `has`, `with_count`와 함께 작동합니다. 타입 열에 부모의 morph 이름이 저장된 행만 읽으므로, 동영상의 댓글이 같은 키를 가진 게시물 아래에 나타나는 일은 없습니다. `local_key`는 `#[has_many]`처럼 부모의 다른 열 이름을 지정하며, `#[morph_one]`는 [`latest_of_many`](#has-one-of-many)와 여러 행 중 하나를 선택하는 다른 옵션을 받습니다.

<a name="loading-polymorphic-relationships"></a>
<!-- ### Loading polymorphic relationships -->
### Loading polymorphic relationships

<!-- Load a `#[morph_to]` relationship with `with`, like any other. The field derefs to the enum, so match on it to reach the model: -->
다른 관계와 마찬가지로 `with`로 `#[morph_to]` 관계를 로드하세요. 이 필드는 역참조하면 열거형이 되므로, 모델에 접근하려면 이를 대상으로 패턴 매칭하세요:

```rust
use crate::models::{Comment, Commentable};

pub async fn index() -> laravel::Result<inertia::Response> {
    let comments = Comment::query()
        .with(Comment::commentable)
        .order_by(Comment::created_at.desc())
        .limit(50)
        .get()
        .await?;

    for comment in &comments {
        let title = match &*comment.commentable {
            Commentable::Post(post) => post.title.as_str(),
            Commentable::Video(video) => video.name.as_str(),
        };
    }

    inertia::render("Comments/Index", props! { comments })
}
```

<!-- Loading `MorphTo<Commentable>` fails when a comment refers to a row that's gone. Declare `MorphTo<Option<Commentable>>` if that can happen. -->
댓글이 더 이상 존재하지 않는 행을 참조하면 `MorphTo<Commentable>` 로딩이 실패합니다. 이런 상황이 발생할 수 있다면 `MorphTo<Option<Commentable>>`을 선언하세요.

<!-- Each model in the enum has relationships of its own. To load them, name them with `morph_with`, once for each model whose relationships you need. A relationship of a model that the enum doesn't list fails to compile: -->
열거형의 각 모델에는 자체 관계가 있습니다. 이를 로드하려면 관계가 필요한 각 모델에 대해 `morph_with`으로 해당 관계를 지정하세요. 열거형에 나열되지 않은 모델의 관계를 지정하면 컴파일에 실패합니다:

```rust
let comments = Comment::query()
    .with(
        Comment::commentable
            .morph_with(Post::user)
            .morph_with((Video::channel, Video::tags)),
    )
    .get()
    .await?;
```

<!-- `query::<Post>(..)` adds clauses to one model's query, as `query` does for other relationships, such as `Comment::commentable.query::<Post>(|posts| posts.with(Post::user))`. `load` and `load_missing` take the same values, and `comment.commentable().first()` reads one comment's parent without loading it into the field. A `#[morph_to]` relationship refers to one row, so passing one to `with_count` fails to compile. Filter with `has` instead. -->
`query::<Post>(..)`은 한 모델의 쿼리에 절을 추가합니다. 이는 `query`이 `Comment::commentable.query::<Post>(|posts| posts.with(Post::user))` 같은 다른 관계에 대해 하는 것과 같습니다. `load`과 `load_missing`는 같은 값을 받으며, `comment.commentable().first()`는 댓글 하나의 부모를 필드에 로드하지 않고 읽습니다. `#[morph_to]` 관계는 행 하나를 참조하므로, 이 관계를 `with_count`에 전달하면 컴파일에 실패합니다. 대신 `has`로 필터링하세요.

<a name="filtering-polymorphic-relationships"></a>
<!-- ### Filtering by the model a relationship refers to -->
### Filtering by the model a relationship refers to

<!-- `has(Comment::commentable)` keeps the comments whose parent exists, and `doesnt_have` keeps the rest. To filter by the parent's columns, narrow the relationship to one model with `of`. That model's columns are the only ones the condition can name: -->
`has(Comment::commentable)`은 부모가 존재하는 댓글을 남기고, `doesnt_have`은 나머지 댓글을 남깁니다. 부모의 열을 기준으로 필터링하려면 `of`로 관계를 한 모델로 한정하세요. 조건에서는 해당 모델의 열만 지정할 수 있습니다:

```rust
let about_rust = Comment::query()
    .has_where(Comment::commentable.of::<Post>(), Post::title.contains("Rust"))
    .get()
    .await?;
```

<!-- `doesnt_have(Comment::commentable.of::<Post>())` keeps the comments on a post that's gone. It skips the comments on videos. `doesnt_have_where(Comment::commentable.of::<Post>(), Post::title.contains("Rust"))` also keeps the comments on posts whose title doesn't mention Rust. -->
`doesnt_have(Comment::commentable.of::<Post>())`은 더 이상 존재하지 않는 게시물의 댓글을 남깁니다. 동영상의 댓글은 제외합니다. `doesnt_have_where(Comment::commentable.of::<Post>(), Post::title.contains("Rust"))`은 제목에 Rust가 언급되지 않은 게시물의 댓글도 남깁니다.

<!-- To match on several models, combine conditions with `|`. `exists_where` is the condition form of `has_where`: -->
여러 모델을 대상으로 일치하는 항목을 찾으려면 `|`로 조건을 결합하세요. `exists_where`은 `has_where`의 조건 형식입니다:

```rust
let about_rust = Comment::query()
    .filter(
        Comment::commentable.of::<Post>().exists_where(Post::title.contains("Rust"))
            | Comment::commentable.of::<Video>().exists_where(Video::name.contains("Rust")),
    )
    .get()
    .await?;
```

<!-- To find the comments of one model you already have, filter with `is`. It compares both columns, so it never matches a comment on a video that shares the post's key: -->
이미 가지고 있는 모델 하나의 댓글을 찾으려면 `is`으로 필터링하세요. 두 열을 모두 비교하므로 게시물과 같은 키를 가진 동영상의 댓글은 절대 일치하지 않습니다:

```rust
let comments = Comment::query().filter(Comment::commentable.is(&post)).get().await?;
```

<!-- On the parent's side, `post.comments()` gives the same rows. To filter by type without a model, compare the type column with `MorphType::of`, as in `Comment::commentable_type.eq(MorphType::of::<Video>())`. -->
부모 쪽에서는 `post.comments()`이 같은 행을 반환합니다. 모델 없이 타입을 기준으로 필터링하려면 `Comment::commentable_type.eq(MorphType::of::<Video>())`처럼 타입 열을 `MorphType::of`과 비교하세요.

<a name="writing-polymorphic-relationships"></a>
<!-- ### Writing polymorphic relationships -->
### Writing polymorphic relationships

<!-- Creating a comment through its parent's relationship sets both columns: -->
부모의 관계를 통해 댓글을 생성하면 두 열이 모두 설정됩니다:

```rust
use laravel::model::create;

let comment = create!(post.comments() { body: "Great post!" }).await?;
```

<!-- To set the parent directly, give the `#[morph_to]` field a reference to any model the enum lists. The same works in `update!`, to move a comment to another parent: -->
부모를 직접 설정하려면 `#[morph_to]` 필드에 열거형에 나열된 모델 중 하나의 참조를 전달하세요. `update!`에서도 같은 방식으로 댓글을 다른 부모로 옮길 수 있습니다:

```rust
use laravel::model::{create, update};

let mut comment = create!(Comment { body: "Great video!", commentable: &video }).await?;

update!(comment { commentable: &post }).await?;
```

<!-- The field then holds the parent you passed, so reading `comment.commentable` runs no query. -->
그러면 필드가 전달한 부모를 보유하므로 `comment.commentable`을 읽을 때 쿼리가 실행되지 않습니다.

<!-- A post created with its comments works the same way as a `#[has_many]`. The post holds the comments, and each comment holds the post in `commentable`: -->
댓글과 함께 생성한 게시물은 `#[has_many]`과 같은 방식으로 동작합니다. 게시물은 댓글들을 보유하고, 각 댓글은 `commentable`에 게시물을 보유합니다:

```rust
let post = create!(Post {
    title: "Hello",
    user: &user,
    comments: [Comment { body: "First!" }, Comment { body: "Second!" }],
})
.await?;
```

<!-- The post in each comment's `commentable` doesn't hold its own relationships, so `post.comments` isn't loaded inside it. A [factory's `has`](factories.md#has-one-and-has-many) fills `commentable` too. A comment from `post.comments().create()` holds only the columns, so `with(Comment::commentable)` or `load` reads its parent. -->
각 댓글의 `commentable`에 있는 게시물은 자신의 관계를 보유하지 않으므로 그 안에는 `post.comments`이 로드되지 않습니다. [factory's `has`](factories.md#has-one-and-has-many)도 `commentable`을 채웁니다. `post.comments().create()`로 생성한 댓글은 열만 보유하므로 `with(Comment::commentable)` 또는 `load`으로 부모를 읽습니다.

<!-- The field also takes a create builder or a [factory](factories.md#parents-in-a-definition) of one of the enum's models, which is created first, in the same transaction. A factory's definition can then give each comment a post of its own, with `commentable: Post::factory()`. -->
이 필드는 열거형에 속한 모델 중 하나의 생성 빌더나 [factory](factories.md#parents-in-a-definition)도 받으며, 해당 모델은 같은 트랜잭션에서 먼저 생성됩니다. 그러면 팩토리 정의에서 `commentable: Post::factory()`을 사용하여 각 댓글에 개별 게시물을 제공할 수 있습니다.

<!-- When a form names the parent, such as an image's owner picked from a list, take the type and key as fields and find the model with the enum's `find`. A `MorphType` field accepts only the enum's morph names, so any other type fails validation before the handler runs: -->
목록에서 선택한 이미지 소유자처럼 폼에서 부모를 지정하는 경우, 타입과 키를 필드로 받아 열거형의 `find`으로 모델을 찾으세요. `MorphType` 필드는 열거형의 morph 이름만 허용하므로 다른 타입은 핸들러가 실행되기 전에 유효성 검사에 실패합니다:

```rust
use laravel::model::{MorphType, update};
use laravel::validation::Valid;

use crate::models::{Image, Imageable};

#[laravel::form]
#[validate(anyone)]
pub struct ImageOwner {
    pub imageable_type: MorphType<Imageable>,
    pub imageable_id: i64,
}

pub async fn update(mut image: Image, Valid(input): Valid<ImageOwner>) -> laravel::Result<Redirect> {
    let owner = Imageable::find(input.imageable_type, input.imageable_id).await?.or_abort(404)?;

    update!(image { imageable: &owner }).await?;

    Ok(Redirect::back())
}
```

<!-- `find` returns `None` when no row of that model has the key. -->
`find`은 해당 모델에서 그 키를 가진 행이 없으면 `None`을 반환합니다.

<a name="many-to-many-polymorphic-relationships"></a>
<!-- ### Many-to-many polymorphic relationships -->
### Many-to-many polymorphic relationships

<!-- Tags are a common use of a polymorphic many-to-many relationship. A post has many tags and a video has many tags, and each tag belongs to many posts and many videos. One `taggables` join table holds every link, with the tag's key and the type and key of the model it tags: -->
태그는 다형적 다대다 관계의 일반적인 사용 사례입니다. 게시글에는 여러 태그가 있고 동영상에도 여러 태그가 있으며, 각 태그는 여러 게시글과 여러 동영상에 속합니다. 하나의 `taggables` 조인 테이블이 태그의 키와 태그가 지정된 모델의 타입 및 키를 사용하여 모든 연결을 저장합니다:

```rust
tx.schema()
    .create("taggables", |table| {
        table.foreign_id("tag_id");
        table.morphs("taggable");
        table.timestamps();
    })
    .await?;
```

<!-- A join table has no model to hold a `#[morph_to]`, so its [join row](#reading-join-row-columns) holds the pair instead. Declare a `#[morph]` enum of the models that can be tagged, and give the join row a `MorphKey` field of it. The field reads the two columns named after it, so `taggable` reads `taggable_type` and `taggable_id`: -->
조인 테이블에는 `#[morph_to]`을 담을 모델이 없으므로, 대신 [join row](#reading-join-row-columns)이 그 쌍을 담습니다. 태그를 지정할 수 있는 모델들의 `#[morph]` 열거형을 선언하고, 조인 행에 해당 열거형을 사용하는 `MorphKey` 필드를 추가합니다. 이 필드는 자신의 이름을 바탕으로 명명된 두 열을 읽으므로, `taggable`는 `taggable_type`와 `taggable_id`를 읽습니다:

```rust
// src/models/tag.rs
use laravel::model::{MorphKey, MorphedByMany, join_row, model, morph};
use laravel::time::Timestamp;

use crate::models::{Post, Video};

#[morph]
pub enum Taggable {
    Post(Post),
    Video(Video),
}

#[join_row(table = "taggables")]
pub struct Tagging {
    pub taggable: MorphKey<Taggable>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct Tag {
    pub id: i64,
    pub name: String,

    #[morphed_by_many(Tagging::taggable)]
    pub posts: MorphedByMany<Post>,
    #[morphed_by_many(Tagging::taggable)]
    pub videos: MorphedByMany<Video>,
}
```

<!-- Each model that can be tagged declares `#[morph_to_many]`, naming the same field: -->
태그를 지정할 수 있는 각 모델은 같은 필드를 지정하여 `#[morph_to_many]`을 선언합니다:

```rust
// src/models/post.rs
use laravel::model::{MorphToMany, model};

use crate::models::{Tag, Tagging};

#[model]
pub struct Post {
    pub id: i64,
    pub title: String,

    #[morph_to_many(Tagging::taggable)]
    pub tags: MorphToMany<Tag, Tagging>,
}
```

<!-- The join row's table is the join table, and the tag's column is the related model's name followed by `_id`, so `tag_id`. Name another with `related_column` on `#[morph_to_many]`, or `parent_column` on `#[morphed_by_many]`. A tag declares one `#[morphed_by_many]` relationship per model type. There's no relationship that holds a tag's posts and videos together. -->
조인 행의 테이블이 조인 테이블이며, 태그의 열은 관련 모델의 이름 뒤에 `_id`을 붙인 것이므로 `tag_id`입니다. 다른 이름을 지정하려면 `#[morph_to_many]`의 `related_column` 또는 `#[morphed_by_many]`의 `parent_column`를 사용합니다. 태그는 모델 타입마다 하나의 `#[morphed_by_many]` 관계를 선언합니다. 태그의 게시글과 동영상을 함께 담는 관계는 없습니다.

<!-- These relationships work as [`#[belongs_to_many]`](#belongs-to-many) does, and read only the join rows that hold the model's morph name. `with`, `with_count`, `has`, `has_where`, `doesnt_have`, and `doesnt_have_where` take them. `post.tags()` returns the same writes, so `attach`, `detach`, `sync`, `toggle`, and `update_join_row` write the `taggable_type` column for you, and `sync` on a video never touches a post's tags: -->
이 관계들은 [`#[belongs_to_many]`](#belongs-to-many)과 같이 동작하며, 모델의 morph 이름을 담고 있는 조인 행만 읽습니다. `with`, `with_count`, `has`, `has_where`, `doesnt_have`, `doesnt_have_where`는 이 관계들을 받습니다. `post.tags()`은 동일한 쓰기 작업을 반환하므로, `attach`, `detach`, `sync`, `toggle`, `update_join_row`가 `taggable_type` 열을 대신 기록하며, 동영상에 대한 `sync`는 게시글의 태그를 절대 건드리지 않습니다:

```rust
use laravel::model::create;

post.tags().sync([rust.id, laravel.id]).await?;
video.tags().attach(&rust).await?;

let tag = create!(post.tags() { name: "Tutorial" }).await?;
```

<!-- As with `#[belongs_to_many]`, the second type parameter is optional. `MorphToMany<Tag, Tagging>` holds each tag with its row in `join`, where `tag.join.taggable.morph()` and `tag.join.taggable.key()` read the pair. Without it, `MorphToMany<Tag>` holds the tags alone, and it still writes the join row's other columns, such as its timestamps, because the attribute names the join row. [`joined!`](#writing-join-row-columns) writes those columns. The relationship writes the pair itself, so `joined!` has no field for it. -->
`#[belongs_to_many]`과 마찬가지로 두 번째 타입 매개변수는 선택 사항입니다. `MorphToMany<Tag, Tagging>`은 각 태그를 해당 행과 함께 `join`에 담으며, `tag.join.taggable.morph()`과 `tag.join.taggable.key()`로 그 쌍을 읽습니다. 두 번째 타입 매개변수가 없으면 `MorphToMany<Tag>`는 태그만 담지만, 속성에서 조인 행을 지정하므로 타임스탬프와 같은 조인 행의 다른 열도 여전히 기록합니다. [`joined!`](#writing-join-row-columns)가 해당 열들을 기록합니다. 관계가 그 쌍을 직접 기록하므로, `joined!`에는 이를 위한 필드가 없습니다.

<a name="serializing-relationships"></a>
<!-- ## Serializing relationships -->
## Serializing relationships

<!-- When you serialize a model, a loaded relationship serializes under its field's name, and a `with_count` count under the field's name with `_count` added. `with_exists` adds `_exists`, and the other aggregates add the function and the column, such as `posts_sum_votes` and `posts_max_published_at`. An unloaded relationship is left out, so a page gets only what you loaded: -->
모델을 직렬화하면 로드된 관계는 해당 필드 이름으로 직렬화되고, `with_count` 개수는 필드 이름에 `_count`을 붙인 이름으로 직렬화됩니다. `with_exists`는 `_exists`을 추가하고, 다른 집계는 `posts_sum_votes` 및 `posts_max_published_at`처럼 함수와 열을 추가합니다. 로드되지 않은 관계는 제외되므로 페이지에는 로드한 항목만 전달됩니다:

```rust
let user = User::query()
    .with(User::posts)
    .with_count(User::posts)
    .find_or_fail(1)
    .await?;

// {"id":1,"name":"Taylor","posts":[{"id":1,"user_id":1,"title":"Hello"}],"posts_count":1}
let json = serde_json::to_string(&user)?;
```

<!-- To serialize a model without the relationships it has loaded, call `without_relations`. It returns a copy with the same columns, and no relationships loaded or counted: -->
로드된 관계를 제외하고 모델을 직렬화하려면 `without_relations`을 호출합니다. 동일한 열을 가지며 로드되거나 개수가 집계된 관계가 없는 복사본을 반환합니다:

```rust
// {"id":1,"name":"Taylor"}
let json = serde_json::to_string(&user.without_relations())?;
```

<!-- A related model with a [join row](#reading-join-row-columns) serializes as its fields with the row under `join`: -->
[join row](#reading-join-row-columns)이 있는 관련 모델은 해당 모델의 필드와 `join` 아래에 배치된 행으로 직렬화됩니다:

```json
{"id":1,"name":"Taylor","roles":[{"id":2,"name":"admin","join":{"level":"owner","expires_at":null,"created_at":"2026-11-10T09:00:00Z","updated_at":"2026-11-10T09:00:00Z"}}]}
```

<!-- A loaded `#[morph_to]` relationship serializes as the model it holds, with no tag. The row's type column, such as `"commentable_type":"post"`, says which model it is: -->
로드된 `#[morph_to]` 관계는 태그 없이 자신이 보유한 모델로 직렬화됩니다. `"commentable_type":"post"`과 같은 행의 타입 열은 어떤 모델인지를 나타냅니다:

```json
{"id":4,"body":"Great video!","commentable_type":"clip","commentable_id":1,"commentable":{"id":1,"name":"Intro"}}
```

<!-- A join row's `MorphKey` field serializes as its type and key, such as `"taggable":{"type":"post","id":1}`. -->
조인 행의 `MorphKey` 필드는 `"taggable":{"type":"post","id":1}`과 같이 타입과 키로 직렬화됩니다.

<!-- A `#[serde(rename_all = "camelCase")]` on the model renames these keys as it renames the columns, so a `blog_posts` relationship serializes as `blogPosts`, `blogPostsCount`, and `blogPostsSumVotes`. -->
모델에 지정된 `#[serde(rename_all = "camelCase")]`은 열 이름을 변경하는 것처럼 이 키들의 이름도 변경하므로, `blog_posts` 관계는 `blogPosts`, `blogPostsCount`, `blogPostsSumVotes`로 직렬화됩니다.
