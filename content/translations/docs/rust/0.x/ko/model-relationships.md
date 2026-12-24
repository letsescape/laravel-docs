<!-- # Database: Model Relationships -->
# Database: Model Relationships

- [Introduction](#introduction)
- [Declaring relationships](#declaring-relationships)
    - [Has one and has many](#has-one-and-has-many)
    - [Belongs to](#belongs-to)
    - [Belongs to many](#belongs-to-many)
    - [Has one of many](#has-one-of-many)
    - [Has one through and has many through](#has-many-through)
    - [Filtered relationships](#filtered-relationships)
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
- [Defining join-row models](#defining-join-row-models)
    - [Accessing join-row attributes](#accessing-join-row-attributes)
    - [Querying join rows directly](#querying-join-rows-directly)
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

<!-- Tables are often related to each other: a blog post has an author and many comments. Relationships let you declare these connections on your [models](models.md) once, then load, filter, and create related models without writing join queries by hand. -->
테이블은 서로 연결되는 경우가 많습니다. 블로그 게시물에는 작성자와 여러 댓글이 있습니다. 연관관계를 사용하면 [models](models.md)에 연결을 한 번 선언한 뒤 조인 쿼리를 직접 작성하지 않고 관련 모델을 로드하고 필터링하고 생성할 수 있습니다.

<!-- A relationship is a field on a model annotated with an attribute such as `#[belongs_to]` or `#[has_many]`. For example, this `Post` belongs to a user and has many comments: -->
연관관계는 `#[belongs_to]`, `#[has_many]` 같은 속성을 붙인 모델 필드입니다. 다음 `Post`는 한 사용자에게 속하고 여러 댓글을 가집니다.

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

<!-- Once a relationship is declared, you can eager-load it when querying the model: -->
연관관계를 선언하면 모델을 쿼리할 때 즉시 로딩할 수 있습니다.

```rust
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::models::Post;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<Page> {
    let post = Post::query()
        .with((Post::user, Post::comments))
        .find_or_fail(id)
        .await?;

    Ok(inertia::render("Posts/Show", props! { post }))
}
```

<!-- Relationships are never lazy-loaded behind the scenes. Load the relationships you need up front with `with` (or query them directly through methods like `post.comments()`), preventing accidental N+1 queries by design. -->
관계는 내부적으로 지연 로딩되지 않습니다. 필요한 관계는 `with`로 미리 로드하거나 `post.comments()` 같은 메서드로 직접 쿼리하여, 의도치 않은 N+1 쿼리가 발생하지 않도록 설계되었습니다.

<a name="declaring-relationships"></a>
<!-- ## Declaring relationships -->
## Declaring relationships

<!-- Annotate a model field with the relationship attribute and its matching wrapper type (`#[belongs_to]` with `BelongsTo<User>`, or `#[has_many]` with `HasMany<Comment>`). Relationship fields are not database columns, and queries return them unloaded by default until you request them through [eager loading](#eager-loading). -->
모델 필드에 관계 속성과 그에 맞는 래퍼 타입(`#[belongs_to]`와 `BelongsTo<User>` 또는 `#[has_many]`와 `HasMany<Comment>`)을 지정하세요. 관계 필드는 데이터베이스 열이 아니며, [eager loading](#eager-loading)를 통해 요청하기 전까지 쿼리는 기본적으로 관계를 로드하지 않은 상태로 반환합니다.

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- A `#[has_many]` relationship connects a parent model to any number of child records. For example, a user has many posts where each post's `user_id` column stores the user's primary key. By default, Laravel expects the foreign key on the child table to match the parent struct's snake-case name plus `_id` (`user_id` for `User`, `blog_post_id` for `BlogPost`): -->
`#[has_many]`는 부모 모델과 임의 개수의 자식 레코드를 연결합니다. 예를 들어 사용자는 여러 게시물을 가지며 각 게시물의 `user_id`는 사용자 기본 키를 저장합니다. 기본적으로 자식 테이블의 외래 키는 부모 구조체의 스네이크 케이스 이름에 `_id`를 붙인 이름입니다. `User`는 `user_id`, `BlogPost`는 `blog_post_id`입니다.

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
    // Other fields...

    #[has_many]
    pub posts: HasMany<Post>,
}
```

<!-- A `#[has_one]` relationship follows the same naming convention when at most one related row exists per parent (for example, a `Profile` with a `user_id` column). Wrap the target type in `Option` (`HasOne<Option<Profile>>`) whenever a record may not exist, because loading a non-optional `HasOne<Profile>` fails if no profile is found: -->
부모마다 관련 행이 최대 하나만 존재하는 경우(예: `user_id` 열이 있는 `Profile`), `#[has_one]` 관계도 같은 명명 규칙을 따릅니다. 레코드가 존재하지 않을 수 있다면 대상 타입을 `Option`로 감싸세요(`HasOne<Option<Profile>>`). 프로필을 찾지 못하면 선택적이지 않은 `HasOne<Profile>`를 로드하는 데 실패하기 때문입니다:

```rust
#[has_one]
pub profile: HasOne<Option<Profile>>,
```

<!-- If the foreign key or parent key uses a non-default column name, override them with `foreign_key` and `local_key`. For example, this matches posts whose `author_email` column equals the user's `email`: -->
외래 키나 부모 키의 컬럼명이 기본값과 다르면 `foreign_key`, `local_key`로 지정합니다. 다음은 게시물의 `author_email`과 사용자의 `email`을 일치시킵니다.

```rust
#[has_many(foreign_key = "author_email", local_key = "email")]
pub authored_posts: HasMany<Post>,
```

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- A `#[belongs_to]` relationship is the inverse of `#[has_one]` and `#[has_many]`, linking a foreign key column on the current model to another model's primary key. By convention, Laravel appends `_id` to the field name, so `user` reads `user_id`: -->
`#[belongs_to]`는 `#[has_one]`, `#[has_many]`의 역방향으로, 현재 모델의 외래 키를 다른 모델의 기본 키와 연결합니다. 관례상 필드명에 `_id`를 붙이므로 `user`는 `user_id`를 읽습니다.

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

<!-- Use `BelongsTo<Option<User>>` whenever the foreign key is nullable (like `editor_id` above) or the referenced record might not exist, since eager loading a non-optional `BelongsTo<User>` returns an error if the parent row is missing. -->
위의 `editor_id`처럼 외래 키가 nullable이거나 참조 레코드가 없을 수 있으면 `BelongsTo<Option<User>>`를 사용합니다. 선택형이 아닌 `BelongsTo<User>`는 부모 행이 없을 때 즉시 로딩에서 오류를 반환합니다.

<!-- If your table uses non-standard column names, specify them explicitly. `foreign_key` is the column on this model, and `owner_key` is the referenced column on the related model. Here, `author` matches the post's `author_email` column against the user's `email` column: -->
비표준 컬럼명은 명시합니다. `foreign_key`는 현재 모델의 컬럼, `owner_key`는 관련 모델의 참조 컬럼입니다. 여기서 `author`는 게시물의 `author_email`과 사용자의 `email`을 일치시킵니다.

```rust
#[belongs_to(foreign_key = "author_email", owner_key = "email")]
pub author: BelongsTo<User>,
```

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- Many-to-many relationships connect models in both directions through an intermediate join table. For example, a post may have many tags, and each tag may belong to many posts: -->
다대다 연관관계는 중간 조인 테이블을 통해 모델을 양방향으로 연결합니다. 예를 들어 게시물에는 여러 태그가 있고 각 태그는 여러 게시물에 속할 수 있습니다.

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

<!-- By default, Laravel determines the join table name by joining both models' snake-case names in alphabetical order with an underscore (so `Post` and `Tag` use `post_tag`), and expects foreign key columns named after each model plus `_id` (`post_id` and `tag_id`). -->
기본적으로 두 모델의 스네이크 케이스 이름을 알파벳순으로 밑줄로 연결해 조인 테이블명을 만듭니다. 따라서 `Post`, `Tag`는 `post_tag`를 사용하며, 외래 키는 각 모델명에 `_id`를 붙인 `post_id`, `tag_id`입니다.

<!-- Create the join table in a [migration](migrations.md), adding a unique index on the pair of foreign keys so the same tag cannot be attached to a post twice: -->
[migration](migrations.md)에서 조인 테이블을 생성하고 외래 키 쌍에 고유 인덱스를 추가하여 같은 태그를 게시물에 두 번 연결할 수 없도록 합니다:

```rust
// database/migrations/2026_11_07_120000_create_post_tag_table.rs
use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("post_tag", |table| {
            table.foreign_id("post_id").constrained().cascade_on_delete();
            table.foreign_id("tag_id").constrained().cascade_on_delete();

            table.unique(["post_id", "tag_id"]);
        })
        .await
}
```

<!-- To customize the join table or column names, pass them as attribute arguments: -->
조인 테이블이나 컬럼 이름을 사용자 지정하려면 속성 인수로 전달합니다:

```rust
#[belongs_to_many(
    table = "role_user",
    foreign_join_key = "member_id",
    related_join_key = "role_id",
)]
pub roles: BelongsToMany<Role>,
```

<a name="has-one-of-many"></a>
<!-- ### Has one of many -->
### Has one of many

<!-- When a model has many related rows, you often need easy access to a single standout record, such as a user's most recent order. Declare a `#[has_one(latest_of_many)]` relationship alongside the `#[has_many]` relationship: -->
관련 행이 여러 개일 때 사용자의 가장 최근 주문처럼 대표 레코드 하나에 쉽게 접근해야 하는 경우가 많습니다. `#[has_many]`와 함께 `#[has_one(latest_of_many)]` 연관관계를 선언합니다.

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

<!-- `latest_of_many` selects the order with the largest primary key, while `oldest_of_many` selects the smallest. Declare the field as `HasOne<Option<Order>>` unless every user is guaranteed to have an order. -->
`latest_of_many`는 기본 키가 가장 큰 주문을, `oldest_of_many`는 가장 작은 주문을 선택합니다. 모든 사용자에게 주문이 있음을 보장하지 못하면 `HasOne<Option<Order>>`로 선언합니다.

<!-- To order by a timestamp or other column instead of the primary key, pass the column to `latest_of_many` or `oldest_of_many`: -->
기본 키 대신 타임스탬프 등 다른 컬럼으로 정렬하려면 `latest_of_many`나 `oldest_of_many`에 컬럼을 전달합니다.

```rust
#[has_one(latest_of_many = Order::placed_at)]
pub latest_order: HasOne<Option<Order>>,
```

<!-- To select a record by the largest or smallest value of a column (like a user's largest order by price), use `of_many` with `max` or `min`: -->
열의 최댓값이나 최솟값을 기준으로 레코드를 선택하려면(예: 사용자의 주문 중 가격이 가장 높은 주문), `of_many`를 `max` 또는 `min`와 함께 사용하세요:

```rust
#[has_one(of_many(Order::price, max))]
pub largest_order: HasOne<Option<Order>>,
```

<!-- Ties are broken by the larger primary key for `max` and `latest_of_many`, and by the smaller primary key for `min` and `oldest_of_many`. Rows where the ordering column is `NULL` are excluded. `#[morph_one]` and `#[has_one_through]` accept the same options (`#[morph_one(Image::imageable, latest_of_many)]`). -->
값이 같으면 `max`와 `latest_of_many`는 기본 키가 더 큰 행을, `min`와 `oldest_of_many`는 기본 키가 더 작은 행을 선택합니다. 정렬 기준 열이 `NULL`인 행은 제외됩니다. `#[morph_one]`와 `#[has_one_through]`도 같은 옵션을 지원합니다(`#[morph_one(Image::imageable, latest_of_many)]`).

<!-- A has-one-of-many relationship works like any other `#[has_one]` with `with`, `with_count`, and `has_where`. Conditions apply specifically to the single selected row, so this query finds users whose latest order is pending rather than users who have any pending order: -->
has-one-of-many 관계는 다른 `#[has_one]`와 마찬가지로 `with`, `with_count`, `has_where`와 함께 작동합니다. 조건은 선택된 단일 행에만 적용되므로, 이 쿼리는 대기 중인 주문이 하나라도 있는 사용자가 아니라 가장 최근 주문이 대기 중인 사용자를 찾습니다:

```rust
use crate::models::{Order, User};

let waiting = User::query()
    .has_where(User::latest_order, Order::status.eq("pending"))
    .with(User::latest_order)
    .get()
    .await?;
```

<!-- [Constrained eager loads](#constraining-eager-loads) also apply after the row is chosen: `User::latest_order.query(|orders| orders.filter(..))` picks the latest order first and loads it only if it satisfies the filter. If you want the latest order *among* rows matching a condition (like the latest paid order), declare a [`filter`](#filtered-relationships) on the relationship attribute so the filter runs before the selection. -->
[Constrained eager loads](#constraining-eager-loads)도 행을 선택한 후에 적용됩니다. `User::latest_order.query(|orders| orders.filter(..))`는 가장 최근 주문을 먼저 선택하고, 필터를 충족하는 경우에만 로드합니다. 조건에 맞는 행 *중에서* 가장 최근 주문(예: 결제된 주문 중 가장 최근 주문)을 원한다면, 관계 속성에 [`filter`](#filtered-relationships)를 선언하여 선택 전에 필터가 실행되도록 하세요.

<a name="has-many-through"></a>
<!-- ### Has one through and has many through -->
### Has one through and has many through

<!-- A through relationship reaches distant rows via an intermediate model. For example, suppose a project has many environments and each environment has many deployments. Even though `deployments` does not reference `projects` directly, a project can query all of its deployments through its environments: -->
through 연관관계는 중간 모델을 거쳐 떨어진 행에 접근합니다. 예를 들어 프로젝트에 여러 환경이 있고 각 환경에 여러 배포가 있다고 가정합니다. `deployments`가 `projects`를 직접 참조하지 않아도 프로젝트는 환경을 통해 모든 배포를 쿼리할 수 있습니다.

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

<!-- `#[has_many_through]` references two existing relationships: the parent's relationship to the intermediate model, followed by the intermediate model's relationship to the target model. Both steps may be `#[has_one]`, `#[has_many]`, `#[morph_one]`, or `#[morph_many]` (excluding [has-one-of-many](#has-one-of-many) relationships). Because keys are inherited from those two relationships, through attributes take no key options. -->
`#[has_many_through]`는 기존 관계 두 개를 참조합니다. 먼저 부모에서 중간 모델로의 관계를 참조하고, 이어서 중간 모델에서 대상 모델로의 관계를 참조합니다. 두 단계 모두 `#[has_one]`, `#[has_many]`, `#[morph_one]` 또는 `#[morph_many]`일 수 있습니다([has-one-of-many](#has-one-of-many) 관계 제외). 키는 이 두 관계에서 상속되므로, through 속성은 키 옵션을 받지 않습니다.

<!-- `#[has_one_through]` follows the same pattern when at most one related row exists, like reaching a car's owner through a mechanic's car: -->
관련 행이 최대 하나만 존재하는 경우, 정비사의 자동차를 통해 자동차 소유자에 접근하는 것처럼 `#[has_one_through]`도 같은 패턴을 따릅니다:

```rust
#[has_one]
pub car: HasOne<Option<Car>>,
#[has_one_through(Mechanic::car, Car::owner)]
pub car_owner: HasOneThrough<Option<Owner>>,
```

<!-- To pick one of many rows through the intermediate model (for example, a project's latest deployment across all environments), place the [`latest_of_many`](#has-one-of-many) option directly on `#[has_one_through]` rather than referencing a `latest_of_many` relationship as the second step: -->
중간 모델을 통해 여러 행 중 하나를 선택하려면(예: 모든 환경에 걸쳐 프로젝트의 최신 배포 선택), 두 번째 단계에서 `latest_of_many` 관계를 참조하는 대신 `#[has_one_through]`에 [`latest_of_many`](#has-one-of-many) 옵션을 직접 지정하세요:

```rust
#[has_one_through(
    Project::environments,
    Environment::deployments,
    latest_of_many,
)]
pub latest_deployment: HasOneThrough<Option<Deployment>>,
```

<!-- A through relationship queries and eager-loads like `#[has_many]` or `#[has_one]`: `project.deployments` reads loaded deployments, `project.deployments()` builds a query, and `Project::deployments` works with `with`, `has`, and `with_count`. Because the query joins the intermediate table, you may also filter on its columns (for example, fetching only deployments in the production environment): -->
through 연관관계는 `#[has_many]`, `#[has_one]`처럼 쿼리하고 즉시 로딩합니다. `project.deployments`는 로드된 배포를 읽고, `project.deployments()`는 쿼리를 구성하며, `Project::deployments`는 `with`, `has`, `with_count`에 사용합니다. 쿼리가 중간 테이블을 조인하므로 운영 환경의 배포만 가져오는 것처럼 그 컬럼으로도 필터링할 수 있습니다.

```rust
let deployments = project
    .deployments()
    .filter(Environment::name.eq("production"))
    .get()
    .await?;
```

<!-- A through relationship is read-only because it cannot determine which intermediate environment should own a new deployment. Create deployments through their environment instead (`create!(environment.deployments() { .. })`). Attempting to create through `project.deployments()` fails before inserting anything and returns an error naming `Environment::deployments`. -->
through 관계는 어떤 중간 환경이 새 배포를 소유해야 하는지 결정할 수 없으므로 읽기 전용입니다. 대신 해당 환경을 통해 배포를 생성하세요(`create!(environment.deployments() { .. })`). `project.deployments()`을 통해 생성을 시도하면 아무것도 삽입하기 전에 실패하며, `Environment::deployments`을 명시하는 오류를 반환합니다.

<a name="filtered-relationships"></a>
<!-- ### Filtered relationships -->
### Filtered relationships

<!-- Sometimes you want a named relationship that exposes only a subset of related rows, such as a user's published posts or admin roles. Pass a `filter` condition to the relationship attribute alongside the unfiltered relationship: -->
사용자의 공개 게시물이나 관리자 역할처럼 관련 행의 일부만 보여주는 이름 있는 연관관계가 필요할 수 있습니다. 필터 없는 연관관계 옆에 `filter` 조건이 있는 연관관계 속성을 추가합니다.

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

<!-- Laravel applies the relationship's filter whenever you query, count, or load its records. For example, `with(User::published_posts)` loads only published posts but still returns users who haven't published anything. -->
Laravel은 연관된 레코드를 쿼리하거나, 개수를 세거나, 로드할 때마다 연관관계의 필터를 적용합니다. 예를 들어 `with(User::published_posts)`는 게시된 포스트만 로드하지만, 아무것도 게시하지 않은 사용자도 반환합니다.

<!-- To eager load a relationship and exclude models that have no related records, use `with_required`. Here, Laravel retrieves only users with at least one published post and loads their published posts: -->
연관관계를 즉시 로드하면서 연관된 레코드가 없는 모델을 제외하려면 `with_required`를 사용합니다. 이 예제에서 Laravel은 게시된 포스트가 하나 이상인 사용자만 조회하고 해당 사용자의 게시된 포스트를 로드합니다:

```rust
use crate::models::User;

let authors = User::query()
    .with_required(User::published_posts)
    .get()
    .await?;
```

<!-- The `filter` expression uses typed columns like `query().filter(...)`, so column names and value types are verified at compile time. You may combine conditions with `&` or call a [scope](models.md#scopes) like `filter = Post::published()`. Every relationship attribute except `#[morph_to]` supports `filter`. -->
`filter` 표현식은 `query().filter(...)`처럼 타입이 지정된 컬럼을 사용하므로, 컴파일 시점에 컬럼 이름과 값 타입이 검증됩니다. `&`로 조건을 결합하거나 `filter = Post::published()` 같은 [scope](models.md#scopes)을 호출할 수 있습니다. `#[morph_to]`를 제외한 모든 관계 속성은 `filter`을 지원합니다.

<!-- #### Filtering join-row columns -->
#### Filtering join-row columns

<!-- On `#[belongs_to_many]`, `filter` may also constrain columns on the [join row](#defining-join-row-models). For example, this relationship returns only roles where the user's `role_user` membership has `level = "admin"`: -->
`#[belongs_to_many]`의 `filter`는 [join row](#defining-join-row-models) 컬럼도 제한할 수 있습니다. 다음은 사용자의 `role_user` 멤버십에 `level = "admin"`이 있는 역할만 반환합니다.

```rust
#[belongs_to_many(filter = Membership::level.eq("admin"))]
pub admin_roles: BelongsToMany<Role, Membership>,
```

<!-- #### Creating and updating through filtered relationships -->
#### Creating and updating through filtered relationships

<!-- When you create records through a filtered relationship, Laravel automatically populates any columns constrained with `eq` so the inserted row satisfies the filter: -->
필터 연관관계로 레코드를 생성하면 Laravel은 `eq`로 제한한 컬럼을 자동으로 채워 삽입 행이 필터를 만족하게 합니다.

```rust
use laravel::model::create;

// Automatically sets `approved` to `true`...
let comment = create!(post.approved_comments() { body: "Thanks!" }).await?;

// Automatically sets `level` to `"admin"` on the join row...
user.admin_roles().attach(&role).await?;
```

<!-- Non-equality filters like `!Post::published_at.is_null()` are not populated automatically, so a post created via `user.published_posts()` remains a draft unless you set `published_at` yourself. -->
`!Post::published_at.is_null()` 같은 동등 비교가 아닌 필터는 값을 자동으로 채우지 않으므로, `user.published_posts()`을 통해 생성한 게시물은 `published_at`을 직접 설정하지 않는 한 초안으로 남습니다.

<!-- On a filtered `#[belongs_to_many]` relationship, Laravel only updates or removes join rows that match the filter: -->
필터가 적용된 `#[belongs_to_many]` 연관관계에서 Laravel은 필터와 일치하는 조인 행만 업데이트하거나 삭제합니다:

```rust
// Replaces only the user's admin roles, leaving non-admin roles intact...
user.admin_roles().sync(&input.role_ids).await?;
```

<!-- Because a user has only one `role_user` row per role, calling `attach` on a role the user already holds at another level violates the unique index. To promote an existing membership instead, update the join row through the unfiltered relationship: -->
사용자는 역할마다 `role_user` 행이 하나뿐이므로 이미 다른 수준으로 가진 역할에 `attach`를 호출하면 고유 인덱스를 위반합니다. 기존 멤버십을 승격하려면 필터 없는 연관관계로 조인 행을 갱신합니다.

```rust
use laravel::model::joined;

user.roles()
    .update_join_row(&role, joined!(Membership { level: "admin" }))
    .await?;
```

<!-- #### Combining filters with other relationships -->
#### Combining filters with other relationships

<!-- You may combine `filter` with [has-one-of-many](#has-one-of-many) and [through relationships](#has-many-through): -->
`filter`는 [has-one-of-many](#has-one-of-many), [through relationships](#has-many-through)와 조합할 수 있습니다.

```rust
// Selects the latest published post...
#[has_one(latest_of_many, filter = !Post::published_at.is_null())]
pub latest_published_post: HasOne<Option<Post>>,

// Fetches comments only on the user's published posts...
#[has_many_through(User::published_posts, Post::comments)]
pub published_comments: HasManyThrough<Comment>,
```

<!-- [Nested route bindings](models.md#nested-models) scoped through a filtered relationship also resolve only matching rows. -->
필터 연관관계로 범위를 지정한 [Nested route bindings](models.md#nested-models)도 일치하는 행만 해석합니다.

<a name="querying-related-models"></a>
<!-- ## Querying related models -->
## Querying related models

<!-- Calling a relationship as a method returns a query builder already scoped to that parent model. For example, `user.posts()` returns a `db::Builder<Post>` restricted to that user's posts, supporting every [query builder](queries.md) clause. This handler returns the signed-in user's drafts, newest first: -->
연관관계를 메서드로 호출하면 부모 모델로 범위가 제한된 쿼리 빌더를 반환합니다. `user.posts()`는 해당 사용자 게시물로 제한한 `db::Builder<Post>`를 반환하며 모든 [query builder](queries.md) 절을 지원합니다. 다음 핸들러는 로그인한 사용자의 초안을 최신순으로 반환합니다.

```rust
use laravel::prelude::*;

use crate::models::{Post, User};

pub async fn drafts(
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Json<Vec<Post>>> {
    let drafts = user
        .posts()
        .filter(Post::published_at.is_null())
        .order_by(Post::created_at.desc())
        .get()
        .await?;

    Ok(Json(drafts))
}
```

<!-- Counting and deleting related rows follow the same pattern: -->
관련 행 개수 계산과 삭제도 같은 패턴을 따릅니다.

```rust
let count = user.posts().count().await?;

user.posts().filter(Post::votes.lt(-10)).delete().await?;
```

<!-- Because Laravel wraps each `filter` call in its own parentheses, combining conditions with `|` still restricts results to that user's posts: `user.posts().filter(Post::votes.gt(100) | Post::title.eq("Hello"))` will never match another user's post. -->
Laravel이 각 `filter` 호출을 괄호로 감싸므로 `|`로 결합해도 해당 사용자의 게시물로 제한됩니다. `user.posts().filter(Post::votes.gt(100) | Post::title.eq("Hello"))`는 다른 사용자의 게시물과 절대 일치하지 않습니다.

<!-- On a `#[belongs_to_many]` relationship, the method returns `model::ManyToMany`, which exposes both [join-table writes](#attaching-and-syncing-join-rows) and shortcuts like `get()` and `count()`. To chain additional query clauses such as `filter` or `order_by`, call `query()` first: -->
`#[belongs_to_many]` 메서드는 `model::ManyToMany`를 반환하며 [join-table writes](#attaching-and-syncing-join-rows)와 `get()`, `count()` 같은 단축 메서드를 제공합니다. `filter`, `order_by` 등의 쿼리 절을 연결하려면 먼저 `query()`를 호출합니다.

```rust
let post = Post::find_or_fail(1).await?;

let tags = post.tags().query().order_by(Tag::name).get().await?;
```

<a name="filtering-by-related-rows"></a>
<!-- ## Filtering by related rows -->
## Filtering by related rows

<!-- You can filter a model query based on whether related records exist using `has`, `has_where`, `doesnt_have`, and `doesnt_have_where`: -->
`has`, `has_where`, `doesnt_have`, `doesnt_have_where`로 관련 레코드의 존재 여부에 따라 모델 쿼리를 필터링할 수 있습니다.

```rust
use crate::models::{Post, User};

let authors = User::query()
    .has(User::posts)
    .get()
    .await?;

let popular = User::query()
    .has_where(User::posts, Post::votes.gt(10))
    .get()
    .await?;

let lurkers = User::query()
    .doesnt_have(User::posts)
    .get()
    .await?;

let unrecognized = User::query()
    .doesnt_have_where(User::posts, Post::votes.gt(10))
    .get()
    .await?;
```

<!-- `User::posts.exists()` produces the same check as a composable `db::Condition`, allowing you to combine it with `|`, `&`, and `!` or nest it inside `has_where`. For example, these queries find users who either have a post or a `@laravel.com` address, and users who have at least one post with comments: -->
`User::posts.exists()`는 같은 검사를 조합 가능한 `db::Condition`으로 만들어 `|`, `&`, `!`로 결합하거나 `has_where` 안에 중첩할 수 있습니다. 다음은 게시물이 있거나 주소가 `@laravel.com`인 사용자와, 댓글이 달린 게시물이 하나 이상인 사용자를 찾습니다.

```rust
let users = User::query()
    .filter(User::posts.exists() | User::email.ends_with("@laravel.com"))
    .get()
    .await?;

let commented = User::query()
    .has_where(User::posts, Post::comments.exists())
    .get()
    .await?;
```

<!-- `exists_where` builds the condition form of `has_where` so you can combine it with `|` or other filters. For example, this finds users who either have a post with more than 10 votes or a `@laravel.com` address: -->
`exists_where`는 `has_where`의 조건 형태를 만들어 `|`나 다른 필터와 조합하게 합니다. 다음은 투표 수가 10을 초과하는 게시물이 있거나 주소가 `@laravel.com`인 사용자를 찾습니다.

```rust
let users = User::query()
    .filter(
        User::posts.exists_where(Post::votes.gt(10))
            | User::email.ends_with("@laravel.com"),
    )
    .get()
    .await?;
```

<a name="filtering-by-the-number-of-related-rows"></a>
<!-- ### Filtering by the number of related rows -->
### Filtering by the number of related rows

<!-- When checking for at least one related row isn't enough (for example, a leaderboard listing authors with three or more posts), use `User::posts.count()` and compare it against a number: -->
관련 행이 하나 이상 존재하는지 확인하는 것만으로 충분하지 않은 경우(예: 게시물이 3개 이상인 작성자를 나열하는 순위표), `User::posts.count()`을 사용하여 숫자와 비교하세요:

```rust
use crate::models::{Post, User};

let prolific = User::query()
    .filter(User::posts.count().ge(3))
    .get()
    .await?;
```

<!-- To count only related rows matching a condition, use `count_where`. For example, this finds users who have at least three posts with more than 10 votes: -->
조건에 맞는 관련 행만 세려면 `count_where`를 사용합니다. 다음은 투표 수가 10을 초과하는 게시물이 세 개 이상인 사용자를 찾습니다.

```rust
let popular = User::query()
    .filter(User::posts.count_where(Post::votes.gt(10)).ge(3))
    .get()
    .await?;
```

<!-- Because count comparisons return a standard `db::Condition`, you can combine them with `|` or nest them inside `has_where`. These queries find users who have either exactly one post or a `@laravel.com` address, and users who have a post with at least five comments: -->
개수 비교는 일반 `db::Condition`을 반환하므로 `|`로 결합하거나 `has_where`에 중첩할 수 있습니다. 다음은 게시물이 정확히 한 개이거나 주소가 `@laravel.com`인 사용자와, 댓글이 다섯 개 이상 달린 게시물이 있는 사용자를 찾습니다.

```rust
let users = User::query()
    .filter(User::posts.count().eq(1) | User::email.ends_with("@laravel.com"))
    .get()
    .await?;

let discussed = User::query()
    .has_where(User::posts, Post::comments.count().ge(5))
    .get()
    .await?;
```

<!-- You may also pass a relationship count to `order_by` to sort models by how many related records they have. For example, this retrieves the ten users with the most posts: -->
`order_by`에 연관관계 개수를 전달해 관련 레코드 수로 정렬할 수도 있습니다. 다음은 게시물이 가장 많은 사용자 열 명을 가져옵니다.

```rust
let busiest = User::query()
    .order_by(User::posts.count().desc())
    .limit(10)
    .get()
    .await?;
```

<!-- Relationship counts support `eq`, `ne`, `lt`, `le`, `gt`, `ge`, and `between` with whole numbers. You may also filter and sort by a relationship's [sum, average, minimum, or maximum](#other-aggregate-functions). -->
연관관계의 개수는 0 이상의 정수를 사용한 `eq`, `ne`, `lt`, `le`, `gt`, `ge` 및 `between`를 지원합니다. 연관관계의 [sum, average, minimum, or maximum](#other-aggregate-functions)을 기준으로 필터링하고 정렬할 수도 있습니다.

<a name="eager-loading"></a>
<!-- ## Eager loading -->
## Eager loading

<!-- Suppose you list 25 posts alongside each author's name. Querying each post's author inside the loop would run 26 queries: one for the posts and one per author. Eager loading reduces this to two queries. Pass a relationship to `with` to load it across every model returned by the query: -->
게시물 25개와 작성자 이름을 나열한다고 가정합니다. 반복문에서 각 작성자를 쿼리하면 게시물용 하나와 작성자별 하나씩 총 26개 쿼리가 실행됩니다. 즉시 로딩은 이를 두 개로 줄입니다. 쿼리에서 반환되는 모든 모델에 로드하려면 `with`에 연관관계를 전달합니다.

```rust
use crate::models::Post;

let posts = Post::query().with(Post::user).get().await?;

for post in &posts {
    println!("{} by {}", post.title, post.user.name);
}
```

<!-- Laravel runs the `posts` query first, then runs a single query to fetch all referenced users and populates each post's `user` field. To eager-load multiple relationships at once, pass them as a tuple (one query runs per relationship): -->
Laravel은 `posts` 쿼리를 먼저 실행한 뒤 참조하는 모든 사용자를 단일 쿼리로 가져와 각 게시물의 `user`를 채웁니다. 여러 연관관계는 튜플로 전달하면 각각 한 번씩 쿼리합니다.

```rust
let posts = Post::query()
    .with((Post::user, Post::comments))
    .get()
    .await?;
```

<a name="nested-eager-loading"></a>
<!-- ### Nested eager loading -->
### Nested eager loading

<!-- To eager-load relationships of related models, chain `with` on the relationship descriptor. For example, this loads every user's posts along with each post's comments and tags: -->
관련 모델의 연관관계까지 로드하려면 연관관계 설명자에 `with`를 연결합니다. 다음은 사용자별 게시물과 각 게시물의 댓글, 태그를 로드합니다.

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

<!-- An author directory might show only published posts. Use `with_where` to load those posts for every user. Users who haven't published anything still appear in the directory with an empty list of posts: -->
작성자 디렉터리에 게시된 포스트만 표시할 수 있습니다. `with_where`를 사용하면 모든 사용자의 해당 포스트를 로드합니다. 아무것도 게시하지 않은 사용자도 빈 포스트 목록과 함께 디렉터리에 표시됩니다:

```rust
use crate::models::{Post, User};

let users = User::query()
    .with_where(User::posts, Post::published_at.is_not_null())
    .get()
    .await?;
```

<!-- To list only users who have at least one post, use `with_required`. Laravel loads all of their posts, including drafts: -->
포스트가 하나 이상인 사용자만 나열하려면 `with_required`를 사용합니다. Laravel은 임시 저장된 포스트를 포함하여 해당 사용자의 모든 포스트를 로드합니다:

```rust
let authors = User::query().with_required(User::posts).get().await?;
```

<!-- If the directory should include only authors with at least one published post, use `with_required_where`. Laravel applies the condition both when finding authors and when loading their posts, so drafts never appear: -->
디렉터리에 게시된 포스트가 하나 이상인 작성자만 포함해야 한다면 `with_required_where`를 사용합니다. Laravel은 작성자를 찾을 때와 포스트를 로드할 때 모두 조건을 적용하므로 임시 저장된 포스트는 표시되지 않습니다:

```rust
let authors = User::query()
    .with_required_where(User::posts, Post::published_at.is_not_null())
    .get()
    .await?;
```

<!-- To sort or limit the posts as well, pass a closure to the relationship's `query` method. For example, this loads each user's three most recent published posts: -->
포스트를 정렬하거나 개수를 제한하려면 연관관계의 `query` 메서드에 클로저를 전달합니다. 예를 들어 다음 코드는 각 사용자가 게시한 포스트 중 가장 최근의 포스트 세 개를 로드합니다:

```rust
let users = User::query()
    .with(User::posts.query(|posts| {
        posts
            .filter(!Post::published_at.is_null())
            .order_by(Post::published_at.desc())
            .limit(3)
    }))
    .get()
    .await?;
```

<!-- `limit` and `offset` inside an eager load apply per parent record rather than globally, so every user receives up to three posts. Always include an `order_by` when limiting an eager load so the selection is deterministic. -->
즉시 로딩의 `limit`, `offset`은 전체가 아닌 부모 레코드별로 적용되므로 각 사용자에게 최대 세 개의 게시물이 제공됩니다. 선택이 결정적이도록 제한 시 항상 `order_by`를 포함합니다.

<!-- You may chain `with` and `query` in either order and nest constraints at multiple levels. For example, this loads each user's three most recent published posts along with only the approved comments on those posts: -->
`with`, `query`는 어느 순서든 연결할 수 있고 여러 단계에 제약을 중첩할 수 있습니다. 다음은 사용자별 최근 공개 게시물 세 개와 그 게시물의 승인된 댓글만 로드합니다.

```rust
use crate::models::{Comment, Post, User};

let users = User::query()
    .with(
        User::posts
            .query(|posts| {
                posts
                    .filter(!Post::published_at.is_null())
                    .order_by(Post::published_at.desc())
                    .limit(3)
            })
            .with(Post::comments.query(|comments| {
                comments.filter(Comment::approved.eq(true))
            })),
    )
    .get()
    .await?;
```

<a name="counting-related-rows"></a>
<!-- ### Counting related rows -->
### Counting related rows

<!-- To retrieve the number of related records without loading the records themselves, call `with_count` on the query and read the result with `count()` on the relationship field: -->
레코드를 로드하지 않고 관련 레코드 수를 얻으려면 쿼리에서 `with_count`를 호출하고 연관관계 필드의 `count()`로 결과를 읽습니다.

```rust
use crate::models::Post;

let posts = Post::query().with_count(Post::comments).get().await?;

for post in &posts {
    println!("{} has {} comments", post.title, post.comments.count());
}
```

<!-- Use `with_count_where` to count only the rows that meet a condition. For example, this counts each post's approved comments: -->
`with_count_where`를 사용하면 조건을 충족하는 행만 셀 수 있습니다. 예를 들어 다음 코드는 각 포스트의 승인된 댓글 수를 셉니다:

```rust
use crate::models::{Comment, Post};

let posts = Post::query()
    .with_count_where(Post::comments, Comment::approved.eq(true))
    .get()
    .await?;
```

<a name="other-aggregate-functions"></a>
<!-- ### Sums, extremes, averages, and existence -->
### Sums, extremes, averages, and existence

<!-- Alongside counts, Laravel can compute sums, averages, minimums, and maximums over a related model's columns without loading the related rows. For example, an author directory can fetch each user's total post votes and most recent publication timestamp by calling `with_sum`, `with_max`, `with_min`, or `with_avg` and reading the value from the matching method on the relationship field: -->
Laravel은 관련 행을 로드하지 않고 컬럼의 합계, 평균, 최솟값, 최댓값도 계산합니다. 예를 들어 작성자 목록에서 `with_sum`, `with_max`, `with_min`, `with_avg`를 호출하고 연관관계 필드의 대응 메서드로 값을 읽으면 사용자별 게시물 투표 총수와 최근 게시 시각을 얻을 수 있습니다.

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

<!-- The return type depends on the aggregate and column type: -->
반환 타입은 집계 함수와 컬럼 타입에 따라 달라집니다.

<!--
| Method | Columns | Return type |
| --- | --- | --- |
| `sum(column)` | Numeric columns | `i64` for integers, `f64` for floats, `Decimal` for decimals (`0` when no related rows exist) |
| `avg(column)` | Numeric columns | `Option<f64>` |
| `max(column)`, `min(column)` | Numbers, text, dates, and times | `Option<T>` for the column's inner type |
-->
| 메서드 | 열 | 반환 타입 |
| --- | --- | --- |
| `sum(column)` | 숫자형 열 | 정수는 `i64`, 부동소수점 수는 `f64`, 십진수는 `Decimal` (관련 행이 없으면 `0`) |
| `avg(column)` | 숫자형 열 | `Option<f64>` |
| `max(column)`, `min(column)` | 숫자, 텍스트, 날짜 및 시간 | 열의 내부 타입에 대한 `Option<T>` |

<!-- You may also call `sum`, `avg`, `min`, or `max` on the relationship itself to sort or filter the parent query (using the same comparisons as [relationship counts](#filtering-by-the-number-of-related-rows)). For models with no related rows, `sum` evaluates to `0` while `avg`, `min`, and `max` evaluate to `NULL`, so add `.has(...)` when you want to exclude them: -->
연관관계 자체에서 `sum`, `avg`, `min` 또는 `max`를 호출하여 부모 쿼리를 정렬하거나 필터링할 수도 있습니다([relationship counts](#filtering-by-the-number-of-related-rows)와 동일한 비교 사용). 관련 행이 없는 모델의 경우 `sum`는 `0`으로 평가되는 반면, `avg`, `min`, `max`는 `NULL`로 평가되므로 이러한 모델을 제외하려면 `.has(...)`를 추가합니다:

```rust
let top_authors = User::query()
    .with_sum(User::posts, Post::votes)
    .order_by(User::posts.sum(Post::votes).desc())
    .paginate(25)
    .await?;

let admired = User::query()
    .filter(User::posts.avg(Post::votes).ge(10.0))
    .get()
    .await?;
```

<!-- Use `with_exists` to check whether any related row exists and read the boolean via `exists()`. Like `with_count`, it accepts a single relationship or a tuple: -->
`with_exists`로 관련 행 존재 여부를 확인하고 `exists()`로 불리언을 읽습니다. `with_count`처럼 단일 연관관계나 튜플을 받습니다.

```rust
let users = User::query()
    .with_exists((User::posts, User::profile))
    .get()
    .await?;

let writers = users
    .iter()
    .filter(|user| user.posts.exists())
    .count();
```

<!-- Constrained relationships work with every aggregate method, and you may also aggregate [join-row columns](#defining-join-row-models) like `with_max(User::roles, Membership::expires_at)`. A single relationship field can store multiple computed aggregates simultaneously (for example, both `with_count(User::posts)` and `with_sum(User::posts, Post::votes)`). -->
제약 조건이 있는 관계는 모든 집계 메서드에서 작동하며, `with_max(User::roles, Membership::expires_at)`처럼 [join-row columns](#defining-join-row-models)도 집계할 수 있습니다. 하나의 관계 필드에 여러 계산된 집계 값을 동시에 저장할 수 있습니다(예: `with_count(User::posts)`와 `with_sum(User::posts, Post::votes)` 모두).

<!-- Because model queries hydrate every column of the model, they do not expose `select` or `add_select`. These relationship aggregate methods cover most summary views; for arbitrary custom projections, query [`db::table`](queries.md#retrieving-rows) into a struct deriving `db::FromRow`. -->
모델 쿼리는 모델의 모든 열을 채우므로 `select`나 `add_select`을 노출하지 않습니다. 이러한 관계 집계 메서드는 대부분의 요약 뷰를 지원합니다. 임의의 사용자 정의 프로젝션이 필요한 경우, [`db::table`](queries.md#retrieving-rows)를 쿼리하여 결과를 `db::FromRow`을 파생하는 구조체에 담으세요.

<a name="loading-into-models-you-already-have"></a>
<!-- ### Loading into models you already have -->
### Loading into models you already have

<!-- When you already hold a model (like one injected via [route model binding](models.md#route-model-binding)) or a `Vec` of models, call `load` with any relationship or tuple accepted by `with`: -->
이미 모델(예: [route model binding](models.md#route-model-binding)을 통해 주입된 모델)이나 모델의 `Vec`를 보유하고 있다면, `with`에서 허용하는 관계 또는 튜플을 전달하여 `load`를 호출하세요:

```rust
use laravel::inertia::{self, Page, props};

use crate::models::{Post, User};

pub async fn show(mut user: User) -> laravel::Result<Page> {
    user.load(User::posts.with(Post::comments)).await?;

    Ok(inertia::render("Users/Show", props! { user }))
}
```

```rust
let mut users = User::all().await?;

users.load((User::posts, User::profile)).await?;
```

<!-- To load only published posts, call `load_where` on a single user or a list of users: -->
게시된 게시물만 로드하려면 단일 사용자 또는 사용자 목록에서 `load_where`를 호출합니다:

```rust
users.load_where(User::posts, Post::published_at.is_not_null()).await?;
```

<!-- To sort or limit the posts as well, pass a [constrained relationship](#constraining-eager-loads) to `load`: -->
게시물 정렬이나 개수 제한도 적용하려면 `load`에 [constrained relationship](#constraining-eager-loads)를 전달합니다:

```rust
user.load(User::posts.query(|posts| {
    posts
        .filter(Post::published_at.is_not_null())
        .order_by(Post::published_at.desc())
        .limit(5)
}))
.await?;
```

<!-- `load` always executes its query and replaces any previously loaded values. When some models may already have a relationship loaded, use `load_missing` instead. For example, if a helper renders posts with their authors and some callers have already eager-loaded `Post::user`, `load_missing` queries only the missing authors and skips the query altogether when every post already has one: -->
`load`는 항상 쿼리하며 이전 값을 대체합니다. 이미 연관관계를 로드한 모델이 있을 수 있다면 `load_missing`을 사용합니다. 예를 들어 작성자와 게시물을 렌더링하는 헬퍼에서 일부 호출자가 `Post::user`를 미리 로드했다면 `load_missing`은 빠진 작성자만 쿼리하고 전부 있으면 쿼리 자체를 생략합니다.

```rust
use laravel::inertia::{self, Page, props};

use crate::models::Post;

pub async fn render_feed(mut posts: Vec<Post>) -> laravel::Result<Page> {
    posts.load_missing(Post::user).await?;

    Ok(inertia::render("Posts/Feed", props! { posts }))
}
```

<!-- Nested relationships also skip already-loaded relations at each level. This loads posts for users that haven't loaded them yet, then loads comments for every post missing them, including posts that were already loaded: -->
중첩 연관관계도 각 단계에서 이미 로드한 항목을 건너뜁니다. 다음은 아직 게시물을 로드하지 않은 사용자의 게시물을 로드한 뒤, 기존에 로드된 게시물을 포함해 댓글이 없는 모든 게시물의 댓글을 로드합니다.

```rust
users.load_missing(User::posts.with(Post::comments)).await?;
```

<!-- #### Loading counts and aggregates -->
#### Loading counts and aggregates

<!-- `load_count` counts related rows on models you already hold, mirroring `with_count` on queries. `load_exists`, `load_sum`, `load_max`, `load_min`, and `load_avg` also work on single models and `Vec` slices. This handler shows a user from route model binding with their post count and total votes: -->
`load_count`는 보유한 모델의 관련 행을 세며 쿼리의 `with_count`에 대응합니다. `load_exists`, `load_sum`, `load_max`, `load_min`, `load_avg`도 단일 모델과 `Vec` 슬라이스에 사용할 수 있습니다. 다음 핸들러는 라우트 모델 바인딩으로 얻은 사용자와 게시물 수, 총 투표 수를 표시합니다.

```rust
use laravel::inertia::{self, Page, props};

use crate::models::{Post, User};

pub async fn show(mut user: User) -> laravel::Result<Page> {
    user.load_count(User::posts).await?;
    user.load_sum(User::posts, Post::votes).await?;

    Ok(inertia::render("Users/Show", props! { user }))
}
```

<!-- You may also call these loaders on an already-loaded relationship field, for example counting each post's comments after loading a user's posts: -->
이미 로드한 연관관계 필드에도 이 로더를 호출할 수 있습니다. 예를 들어 사용자 게시물 로드 후 게시물별 댓글 수를 셀 수 있습니다.

```rust
user.load(User::posts).await?;
user.posts.load_count(Post::comments).await?;
```

<!-- Having a count from [`with_count`](#counting-related-rows) does not mark the relationship itself as loaded, so `load_missing` will still load the related models. Constraints passed to `load_missing` apply only to models that do not yet have the relationship loaded; models that already hold loaded records keep them unchanged unless you call `load`. -->
[`with_count`](#counting-related-rows)로 개수를 얻어도 연관관계 자체는 로드됨으로 표시되지 않으므로 `load_missing`은 관련 모델을 로드합니다. `load_missing` 제약은 아직 로드하지 않은 모델에만 적용됩니다. 이미 레코드를 가진 모델은 `load`를 호출하기 전까지 값을 유지합니다.

<a name="reading-loaded-relationships"></a>
<!-- ### Reading loaded relationships -->
### Reading loaded relationships

<!-- Once loaded, a relationship field dereferences directly to its underlying value (`User` for `BelongsTo<User>`, `&[Comment]` for `HasMany<Comment>`): -->
로드한 연관관계 필드는 내부 값으로 직접 역참조됩니다. `BelongsTo<User>`는 `User`, `HasMany<Comment>`는 `&[Comment]`입니다.

```rust
let post = Post::query().with((Post::user, Post::comments)).find_or_fail(1).await?;

let author = &post.user.name;
let count = post.comments.len();

for comment in &post.comments {
    // ...
}
```

<!-- Accessing a relationship that has not been loaded panics with a message naming the missing eager load: -->
로드하지 않은 연관관계에 접근하면 필요한 즉시 로딩을 명시하는 메시지와 함께 패닉이 발생합니다.

```text
Post::comments isn't loaded; add `.with(Post::comments)` to the query
```

<!-- When a relationship might or might not have been loaded, check `is_loaded()` or read it safely with `try_loaded()`, which returns `Option<&T>` without panicking: -->
로드 여부가 불확실하면 `is_loaded()`를 확인하거나, 패닉 없이 `Option<&T>`를 반환하는 `try_loaded()`로 안전하게 읽습니다.

```rust
if post.user.is_loaded() {
    println!("Author: {}", post.user.name);
}

if let Some(comments) = post.comments.try_loaded() {
    println!("{} comments loaded", comments.len());
}
```

<!-- If you loaded a relationship rather than calling `with_count` or `with_exists`, `post.comments.count()` and `post.comments.exists()` still work by inspecting the loaded records. Reading any other aggregate (`sum`, `max`, `min`, or `avg`) that was not requested panics with the exact call to add (for example, ``add `.with_max(User::posts, Post::votes)` to the query``). -->
`with_count`나 `with_exists`을 호출하는 대신 관계를 로드한 경우에도 `post.comments.count()`와 `post.comments.exists()`는 로드된 레코드를 검사하여 작동합니다. 요청하지 않은 다른 집계 값(`sum`, `max`, `min` 또는 `avg`)을 읽으면 추가해야 할 정확한 호출(예: ``add `.with_max(User::posts, Post::votes)` to the query``)을 안내하는 패닉이 발생합니다.

<a name="creating-related-models"></a>
<!-- ## Creating and updating related models -->
## Creating and updating related models

<!-- To insert a child record belonging to an existing parent, pass the parent's relationship query to `create!`. Laravel populates the foreign key (`post_id`) automatically: -->
기존 부모에 속하는 자식 레코드를 삽입하려면 부모의 연관관계 쿼리를 `create!`에 전달합니다. Laravel은 외래 키 `post_id`를 자동으로 채웁니다.

```rust
use laravel::model::create;
use laravel::prelude::*;

use crate::models::{Post, User};

pub async fn store(
    post: Post,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Redirect> {
    create!(post.comments() { body: "First!", user: &user }).await?;

    Ok(Redirect::back())
}
```

<!-- Relationship creates also accept a [fill struct](models.md#fill-structs) (`create!(post.comments() { ..input })`) or a list of records: -->
연관관계 생성은 [fill struct](models.md#fill-structs)(`create!(post.comments() { ..input })`)나 레코드 목록도 받습니다.

```rust
let comments = create!([
    post.comments() { body: "One", user: &user },
    post.comments() { body: "Two", user: &user },
])
.await?;
```

<!-- On a `#[belongs_to_many]` relationship, `create!` inserts both the new related model and its linking row in the join table: -->
`#[belongs_to_many]`에서 `create!`는 새 관련 모델과 조인 테이블의 연결 행을 모두 삽입합니다.

```rust
let tag = create!(post.tags() { name: "Rust" }).await?;
```

<!-- When you need to build the insert dynamically, call `post.comments().create()` for a pre-populated create builder, or `create_many` to insert a list of builders or fill structs inside one transaction: -->
삽입을 동적으로 구성해야 한다면 값이 미리 채워진 생성 빌더를 얻는 `post.comments().create()`나, 빌더 또는 fill 구조체 목록을 한 트랜잭션에서 삽입하는 `create_many`를 호출합니다.

```rust
let comment = post
    .comments()
    .create()
    .body("Nice post!")
    .user(&user)
    .await?;

let tags = post
    .tags()
    .create_many([
        Tag::create().name("Rust"),
        Tag::create().name("Laravel"),
    ])
    .await?;
```

<!-- You may also insert a parent and its related models in a single `create!` call by nesting a struct literal for the relationship field. All inserts run in one transaction and hydrate the relationship in memory: -->
연관관계 필드에 구조체 리터럴을 중첩하면 한 번의 `create!`로 부모와 관련 모델을 함께 삽입할 수 있습니다. 모든 삽입은 한 트랜잭션에서 실행되며 메모리의 연관관계를 하이드레이션합니다.

```rust
let post = create!(Post {
    title: "Hello",
    user: User {
        name: "Abigail",
        email: "abigail@laravel.com",
        password: "secret",
    },
})
.await?;
```

<!-- To learn more about nested and batched creates, check out [Creating related models together](models.md#creating-related-models-together). -->
중첩 생성과 일괄 생성에 대해 자세히 알아보려면 [Creating related models together](models.md#creating-related-models-together)를 확인하세요.

<!-- To reassign a `#[belongs_to]` relationship to a different parent (for example, transferring a post to another author), assign the new parent model inside `update!`: -->
`#[belongs_to]` 관계를 다른 부모에 다시 할당하려면(예: 게시물을 다른 작성자에게 이전하는 경우), `update!` 안에서 새 부모 모델을 할당하세요:

```rust
use laravel::model::update;

update!(post { user: &user }).await?;
```

<!-- Laravel updates `user_id` in the database and refreshes `post.user` in memory so you can read it immediately without another query. -->
Laravel은 데이터베이스의 `user_id`와 메모리의 `post.user`를 갱신하므로 추가 쿼리 없이 즉시 읽을 수 있습니다.

<a name="attaching-and-syncing-join-rows"></a>
<!-- ## Attaching and syncing join rows -->
## Attaching and syncing join rows

<!-- Unlike one-to-many relationships where a foreign key lives directly on the child table, many-to-many relationships store their links in an intermediate join table (`post_tag` connecting `posts` and `tags`, for example). Rather than inserting and deleting rows in that join table manually, Laravel provides helper methods directly on your `#[belongs_to_many]` relationship for attaching, detaching, syncing, toggling, and updating join rows. -->
외래 키가 자식 테이블에 직접 있는 일대다 관계와 달리, 다대다 관계는 중간 조인 테이블에 연결을 저장합니다(예: `posts`와 `tags`를 연결하는 `post_tag`). 해당 조인 테이블에서 행을 수동으로 삽입하고 삭제하는 대신, Laravel은 조인 행의 연결, 연결 해제, 동기화, 토글 및 업데이트를 위한 헬퍼 메서드를 `#[belongs_to_many]` 관계에 직접 제공합니다.

<!-- To link one or more related records to a model, pass a model, a primary key, or an array, `Vec`, or slice of either to `attach`: -->
하나 이상의 관련 레코드를 모델에 연결하려면, 모델이나 기본 키 또는 둘 중 한 유형의 배열, `Vec` 또는 슬라이스를 `attach`에 전달하세요:

```rust
post.tags().attach(&rust).await?;
post.tags().attach([&rust, &release]).await?;
post.tags().attach([1, 2]).await?;
```

<!-- To remove links from the join table without deleting the related models themselves, call `detach`. It accepts the same arguments as `attach` and returns the number of removed join rows: -->
관련 모델을 삭제하지 않고 조인 테이블의 연결만 제거하려면 `detach`를 호출합니다. `attach`와 같은 인수를 받고 제거한 조인 행 수를 반환합니다.

```rust
post.tags().detach(&release).await?;
post.tags().detach([1, 2]).await?;
```

<!-- When a form submits the complete set of related records a model should have, such as the tags selected when editing a post, use `sync`. It attaches any IDs that are not yet linked and detaches any existing links omitted from the list: -->
게시물 수정 시 선택한 태그처럼 폼이 모델에 연결할 전체 레코드 집합을 제출한다면 `sync`를 사용합니다. 아직 연결되지 않은 ID를 추가하고 목록에서 빠진 기존 연결은 제거합니다.

```rust
use laravel::prelude::*;

use crate::models::Post;

#[laravel::input]
#[validate(anyone)]
pub struct PostTags {
    pub tag_ids: Vec<i64>,
}

pub async fn update(post: Post, Valid(input): Valid<PostTags>) -> laravel::Result<Redirect> {
    post.tags().sync(&input.tag_ids).await?;

    Ok(Redirect::back())
}
```

<!-- If the post may already have some of the tags, use `attach_missing` to add the others without removing any existing tags: -->
게시물에 일부 태그가 이미 있을 수 있다면 `attach_missing`을 사용하여 기존 태그를 제거하지 않고 나머지 태그를 추가합니다:

```rust
post.tags().attach_missing([2, 3]).await?;
```

<!-- If you want to flip the link state for a set of records, detaching any that are currently linked and attaching any that are not, call `toggle`: -->
현재 연결된 레코드는 해제하고 연결되지 않은 레코드는 연결하는 식으로 상태를 뒤집으려면 `toggle`을 호출합니다.

```rust
post.tags().toggle([&rust, &release]).await?;
```

<!-- `attach_missing`, `sync`, and `toggle` return a `model::SyncChanges` struct listing the `attached`, `detached`, and `updated` keys: -->
`attach_missing`, `sync`, `toggle`은 `attached`, `detached`, `updated` 키를 나열하는 `model::SyncChanges` 구조체를 반환합니다:

```rust
let changes = post.tags().sync([2, 3]).await?;

if !changes.attached.is_empty() {
    // Notify followers of the new tags...
}
```

<!-- To set extra columns on join rows as you link them, pair each model or key with `db::values!`. `attach` and `toggle` write those columns on new rows. `attach_missing` and `sync` also update existing rows for the keys you pass: -->
연결할 때 조인 행에 추가 컬럼을 설정하려면 각 모델 또는 키를 `db::values!`와 짝지어 전달합니다. `attach`와 `toggle`은 새 행에 해당 컬럼을 기록합니다. `attach_missing`과 `sync`는 전달한 키에 해당하는 기존 행도 업데이트합니다:

```rust
use laravel::db;

post.tags()
    .attach((&rust, db::values! { pinned: true }))
    .await?;

post.tags()
    .sync([
        (&release, db::values! { pinned: true }),
        (&rust, db::values! { pinned: false }),
    ])
    .await?;
```

<!-- To update extra columns on an existing join row without attaching or detaching any records, call `update_join_row`: -->
연결을 추가하거나 해제하지 않고 기존 조인 행의 추가 컬럼만 갱신하려면 `update_join_row`를 호출합니다.

```rust
post.tags()
    .update_join_row(&rust, db::values! { pinned: true })
    .await?;
```

<!-- To read these columns back with the related models and have the compiler check their names and types, describe them in a [join row](#defining-join-row-models). -->
이 컬럼들을 관련 모델과 함께 읽고 컴파일러가 이름과 타입을 검사하게 하려면 [join row](#defining-join-row-models)에 정의합니다.

<a name="defining-join-row-models"></a>
<!-- ## Defining join-row models -->
## Defining join-row models

<!-- A join table often holds more than the two foreign keys. For example, a user's role may expire via an `expires_at` column on `role_user`. To read extra join columns alongside related models, define a struct annotated with `#[join_row]` containing a field for each column: -->
조인 테이블에는 두 외래 키 외의 값도 저장하는 경우가 많습니다. 예를 들어 `role_user`의 `expires_at`으로 사용자 역할의 만료를 지정할 수 있습니다. 추가 컬럼을 모델과 함께 읽으려면 각 컬럼의 필드를 담은 구조체에 `#[join_row]`를 붙입니다.

```rust
// src/models/membership.rs
use laravel::model::join_row;
use laravel::time::Timestamp;

#[join_row(table = "role_user")]
pub struct Membership {
    pub level: String,
    pub expires_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
```

<!-- List only the join-table columns you care about. By convention, the table name is the snake-case struct name (`role_user` for `RoleUser`); use `#[join_row(table = "..")]` to specify a different table name. Field types, `#[column("..")]`, `#[default]`, and `created_at` / `updated_at` timestamps work like model fields, and `#[join_row]` automatically derives `Clone`, `Debug`, and `Serialize` so join attributes [serialize under a `join` key](#serializing-relationships). -->
필요한 조인 테이블 열만 나열하세요. 관례상 테이블 이름은 구조체 이름을 스네이크 케이스로 변환한 것입니다(`RoleUser`의 경우 `role_user`). 다른 테이블 이름을 지정하려면 `#[join_row(table = "..")]`를 사용하세요. 필드 타입, `#[column("..")]`, `#[default]`, `created_at` / `updated_at` 타임스탬프는 모델 필드처럼 작동하며, `#[join_row]`는 `Clone`, `Debug`, `Serialize`를 자동으로 파생하므로 조인 속성이 [serialize under a `join` key](#serializing-relationships).

<!-- When defining the relationship on the model, pass the join-row struct as the second type parameter on both sides of the relationship (the relationship automatically inherits the table name from the join row): -->
모델에서 관계를 정의할 때 관계 양쪽에서 조인 행 구조체를 두 번째 타입 매개변수로 전달하세요(관계는 조인 행에서 테이블 이름을 자동으로 상속합니다):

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

<a name="accessing-join-row-attributes"></a>
<!-- ### Accessing join-row attributes -->
### Accessing join-row attributes

<!-- Eager loading populates each item of `user.roles` as a `model::Joined<Role, Membership>`, which dereferences to `Role` and exposes the join-table attributes on `.join`: -->
즉시 로딩은 `user.roles`의 각 항목을 `model::Joined<Role, Membership>`으로 채웁니다. 이는 `Role`로 역참조되고 `.join`에서 조인 테이블 속성을 제공합니다.

```rust
pub async fn show(mut user: User) -> laravel::Result<Page> {
    user.load(User::roles).await?;

    let admin_until = user
        .roles
        .iter()
        .find(|role| role.name == "admin")
        .and_then(|role| role.join.expires_at);

    Ok(inertia::render("Users/Show", props! { user, admin_until }))
}
```

<!-- Because `Joined<Role, Membership>` dereferences to `Role`, role fields and methods work directly on it, `&Joined<Role, Membership>` passes anywhere `&Role` is expected, and relationship writes accept it directly: -->
`Joined<Role, Membership>`은 `Role`로 역참조되므로 역할 필드와 메서드를 바로 사용할 수 있습니다. `&Role`이 필요한 곳에 `&Joined<Role, Membership>`을 전달할 수 있고 연관관계 쓰기도 직접 받습니다.

```rust
let role = &user.roles[0];

println!("{} ({})", role.name, role.join.level);

audit_role(role); // accepts `&Role`

user.roles().detach(role).await?;
```

<a name="querying-join-rows-directly"></a>
<!-- ### Querying join rows directly -->
### Querying join rows directly

<!-- To query a user's roles together with their join rows without hydrating them onto `user` (for example, when paginating a long list), call `joined()` on the relationship, chain optional clauses with `query`, and finish with `get`, `first`, `paginate`, `simple_paginate`, or `cursor`. For example, this query paginates the user's roles 15 at a time, ordered by when each membership was created, and returns each `Role` paired with its `Membership` join row: -->
긴 목록의 페이지네이션처럼 `user`에 하이드레이션하지 않고 역할과 조인 행을 쿼리하려면 연관관계의 `joined()`를 호출합니다. `query`로 절을 연결한 뒤 `get`, `first`, `paginate`, `simple_paginate`, `cursor`로 끝냅니다. 다음은 가입 생성 시각순으로 역할을 15개씩 페이지네이션하며 각 `Role`과 `Membership` 조인 행을 짝지어 반환합니다.

```rust
let roles = user
    .roles()
    .joined()
    .query(|roles| roles.order_by(Membership::created_at.desc()))
    .paginate(15)
    .await?;
```

<!-- `find` and `find_or_fail` fetch a single attached model along with its join row by primary key, with `find` returning `None` if the records are not linked: -->
`find`, `find_or_fail`은 기본 키로 연결된 모델 하나와 조인 행을 가져옵니다. `find`는 연결이 없으면 `None`을 반환합니다.

```rust
let expires_at = user
    .roles()
    .joined()
    .find(2)
    .await?
    .and_then(|role| role.join.expires_at);
```

<!-- Calling `user.roles().get()` directly continues to return plain `Role` models without join rows. -->
`user.roles().get()`을 직접 호출하면 조인 행 없는 일반 `Role` 모델을 계속 반환합니다.

<a name="filtering-by-join-row-columns"></a>
<!-- ### Filtering and ordering by join-row columns -->
### Filtering and ordering by join-row columns

<!-- `#[join_row]` generates typed column constants (like `Membership::expires_at`) that work in any query joining the join table: relationship queries, constrained eager loads, `has_where`, `doesnt_have_where`, and `with_count`. You may define reusable query scopes and instance methods directly on the join-row struct: -->
`#[join_row]`는 조인 테이블을 조인하는 모든 쿼리에서 사용할 수 있는 타입이 지정된 열 상수(예: `Membership::expires_at`)를 생성합니다. 여기에는 관계 쿼리, 제약 조건이 적용된 즉시 로딩, `has_where`, `doesnt_have_where`, `with_count`가 포함됩니다. 조인 행 구조체에 재사용 가능한 쿼리 스코프와 인스턴스 메서드를 직접 정의할 수 있습니다:

```rust
use laravel::db::Condition;

impl Membership {
    /// Memberships that haven't expired...
    pub fn current() -> Condition {
        Membership::expires_at.is_null() | Membership::expires_at.gt(laravel::now())
    }

    /// Whether this membership hasn't expired...
    pub fn is_current(&self) -> bool {
        self.expires_at
            .is_none_or(|expires_at| expires_at > laravel::now().timestamp())
    }
}

// Load the user's active roles, newest first...
let user = User::query()
    .with(User::roles.query(|roles| {
        roles
            .filter(Membership::current())
            .order_by(Membership::created_at.desc())
    }))
    .find_or_fail(1)
    .await?;

// Find users with an active admin role...
let admins = User::query()
    .has_where(User::roles, Role::name.eq("admin") & Membership::current())
    .get()
    .await?;

// Find users with no active roles...
let lapsed = User::query()
    .doesnt_have_where(User::roles, Membership::current())
    .get()
    .await?;
```

<!-- Once `user.roles` is loaded, `is_current` lets you filter expired roles in memory: -->
`user.roles`를 로드하면 `is_current`로 메모리에서 만료된 역할을 필터링할 수 있습니다.

```rust
let expired: Vec<&str> = user
    .roles
    .iter()
    .filter(|role| !role.join.is_current())
    .map(|role| role.name.as_str())
    .collect();
```

<!-- To check whether a user holds an active role without loading all of their roles (for instance inside an authorization policy), filter the relationship query and call `exists`: -->
인가 폴리시 안에서처럼 모든 역할을 로드하지 않고 활성 역할의 존재를 확인하려면 연관관계 쿼리를 필터링하고 `exists`를 호출합니다.

```rust
let is_admin = user
    .roles()
    .query()
    .filter(Role::name.eq("admin") & Membership::current())
    .exists()
    .await?;
```

<!-- `latest`, `oldest`, `pluck`, and `value` accept join-row columns as well: -->
`latest`, `oldest`, `pluck`, `value`도 조인 행 컬럼을 받습니다.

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

<!-- To populate join-table columns with compile-time type checking, pair each related model with `joined!`. Standard Rust field shorthand works here as well: -->
컴파일 시점에 타입을 검사하면서 조인 테이블의 컬럼을 채우려면 각 관련 모델을 `joined!`와 짝지어 전달합니다. 여기서도 표준 Rust 필드 축약 구문을 사용할 수 있습니다:

```rust
use laravel::model::joined;
use laravel::prelude::*;

#[laravel::input]
#[validate(anyone)]
pub struct GrantRole {
    pub level: String,
}

pub async fn grant(
    user: User,
    role: Role,
    Valid(GrantRole { level }): Valid<GrantRole>,
) -> laravel::Result<Redirect> {
    user.roles()
        .attach((
            &role,
            joined!(Membership {
                level,
                expires_at: laravel::now().plus(30.days()),
            }),
        ))
        .await?;

    Ok(Redirect::back())
}
```

<!-- #### Syncing and updating join rows -->
#### Syncing and updating join rows

<!-- Pass an array of pairs to `sync`, or pass the related model and `joined!` values to `update_join_row`: -->
`sync`에는 쌍의 배열을 전달하고 `update_join_row`에는 관련 모델과 `joined!` 값을 전달합니다.

```rust
user.roles()
    .sync([
        (1, joined!(Membership { level: "owner", expires_at: None })),
        (
            2,
            joined!(Membership {
                level: "member",
                expires_at: laravel::now().plus(7.days()),
            }),
        ),
    ])
    .await?;

user.roles()
    .update_join_row(&role, joined!(Membership { expires_at: None }))
    .await?;
```

<!-- When syncing a dynamic list of roles with join-row values, collect the pairs into a `Vec` before passing them to `sync`: -->
조인 행 값이 있는 동적인 역할 목록을 동기화할 때는 쌍을 `Vec`으로 모은 뒤 `sync`에 전달합니다.

```rust
let memberships: Vec<_> = input
    .roles
    .into_iter()
    .map(|role| {
        (
            role.id,
            joined!(Membership {
                level: role.level,
                expires_at: role.expires_at,
            }),
        )
    })
    .collect();

user.roles().sync(memberships).await?;
```

<!-- #### Partial updates with fill structs -->
#### Partial updates with fill structs

<!-- For partial updates like `PATCH` forms, define a [fill struct](models.md#fill-structs) targeting the join row with [`Sometimes`](models.md#updating-only-the-fields-a-request-sends) fields and spread `..input` at the end of `joined!` so omitted fields keep their existing values: -->
`PATCH` 폼과 같은 부분 업데이트의 경우, [`Sometimes`](models.md#updating-only-the-fields-a-request-sends) 필드를 사용하여 조인 행을 대상으로 하는 [fill struct](models.md#fill-structs)를 정의하고 `joined!` 끝에서 `..input`를 펼쳐 생략된 필드가 기존 값을 유지하도록 하세요:

```rust
use laravel::prelude::*;
use laravel::validation::Sometimes;

#[laravel::input(fills = Membership)]
#[validate(anyone)]
pub struct EditMembership {
    pub level: Sometimes<String>,
    pub expires_at: Sometimes<Option<Timestamp>>,
}

pub async fn update(
    user: User,
    role: Role,
    Valid(input): Valid<EditMembership>,
) -> laravel::Result<Redirect> {
    user.roles().update_join_row(&role, joined!(Membership { ..input })).await?;

    Ok(Redirect::back())
}
```

<!-- #### Building join-row values dynamically -->
#### Building join-row values dynamically

<!-- When the join columns to write depend on runtime logic, call `Membership::values()` for a fluent builder with column setters and `.fill(input)`, which can be passed anywhere `joined!` is accepted: -->
쓸 조인 컬럼을 런타임에 결정한다면 `Membership::values()`로 컬럼 세터와 `.fill(input)`을 제공하는 플루언트 빌더를 얻습니다. `joined!`를 받는 모든 위치에 전달할 수 있습니다.

```rust
let mut values = Membership::values().fill(input);

if role.name == "admin" {
    values = values.expires_at(laravel::now().plus(30.days()));
}

user.roles().update_join_row(&role, values).await?;
```

<!-- #### Creating and attaching in a transaction -->
#### Creating and attaching in a transaction

<!-- To create a new role and attach it with join-row columns atomically, wrap both writes in a [transaction](database.md#transactions): -->
새 역할을 생성하고 조인 행 컬럼과 함께 원자적으로 연결하려면 두 쓰기를 [transaction](database.md#transactions)으로 감쌉니다.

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

<!-- Sometimes one model can attach to multiple parent types, such as users commenting on both blog posts and videos. Rather than creating separate `comments` tables, a polymorphic relationship stores every comment in one table, recording each parent's type and key. -->
사용자가 게시물과 동영상 모두에 댓글을 다는 것처럼 모델이 여러 부모 타입에 연결될 수 있습니다. 다형성 연관관계는 `comments` 테이블을 따로 만들지 않고 한 테이블에 모든 댓글을 저장하며 부모의 타입과 키를 기록합니다.

<!-- The `comments` table holds a type column and a key column for the parent. The schema builder's `morphs` helper adds both columns and indexes the pair: -->
`comments` 테이블에는 부모의 타입 컬럼과 키 컬럼이 있습니다. 스키마 빌더의 `morphs`는 두 컬럼을 추가하고 그 쌍에 인덱스를 만듭니다.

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

<!-- `morphs("commentable")` adds a string `commentable_type` column and a big integer `commentable_id` column. Use `uuid_morphs` or `ulid_morphs` when parents use UUID or ULID keys, and the `nullable_` variants when the parent is optional. -->
`morphs("commentable")`은 문자열 `commentable_type`과 큰 정수 `commentable_id`를 추가합니다. 부모가 UUID나 ULID를 쓰면 `uuid_morphs`, `ulid_morphs`를 사용하고 부모가 선택 사항이면 `nullable_` 변형을 사용합니다.

<a name="declaring-polymorphic-relationships"></a>
<!-- ### Declaring polymorphic relationships -->
### Declaring polymorphic relationships

<!-- First, list every parent model a comment can attach to in an enum marked `#[morph]`, where each variant holds one model: -->
먼저 `#[morph]` 열거형에 연결 가능한 부모 모델을 모두 나열하고 각 변형에 모델 하나를 넣습니다.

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

<!-- A `#[morph_to]` field reads the two columns named after it (`commentable_type` and `commentable_id`). If the parent is optional, wrap both columns and the relationship (`MorphTo<Option<Commentable>>`) in `Option`. -->
`#[morph_to]` 필드는 필드명으로 된 두 컬럼 `commentable_type`, `commentable_id`를 읽습니다. 부모가 선택 사항이면 두 컬럼과 연관관계(`MorphTo<Option<Commentable>>`)를 모두 `Option`으로 감쌉니다.

<!-- The type column stores each model's morph name, defaulting to the struct's snake-case name (`post` for `Post`, `blog_post` for `BlogPost`). To customize the stored name (for example, to preserve existing values in the database), annotate the model with `#[model(morph = "..")]`: -->
타입 컬럼은 모델의 morph 이름을 저장하며 기본값은 구조체의 스네이크 케이스입니다. `Post`는 `post`, `BlogPost`는 `blog_post`입니다. 기존 데이터베이스 값 보존 등으로 이름을 바꾸려면 `#[model(morph = "..")]`를 모델에 붙입니다.

```rust
#[model(morph = "clip")]
pub struct Video {
    // ...
}
```

<!-- The `#[morph]` enum defines the complete set of allowed parents: `MorphType<Commentable>` only decodes and writes names listed in the enum (`post` and `clip`), and all models in the enum must share the same primary key type and distinct morph names. If you later rename a model struct, keep its original database identifier with `#[model(morph = "..")]`. -->
`#[morph]` 열거형은 허용하는 부모 전체를 정의합니다. `MorphType<Commentable>`은 열거형의 `post`, `clip` 이름만 읽고 쓰며, 모든 모델은 같은 기본 키 타입과 서로 다른 morph 이름을 가져야 합니다. 나중에 모델 구조체 이름을 바꾸면 `#[model(morph = "..")]`로 기존 데이터베이스 식별자를 유지합니다.

<!-- Next, declare the inverse relationship on each parent model by pointing `#[morph_many]` or `#[morph_one]` at the child's `#[morph_to]` descriptor (typos or unlisted parents fail at compile time): -->
그다음 각 부모에서 `#[morph_many]`나 `#[morph_one]`이 자식의 `#[morph_to]` 설명자를 가리키도록 역방향 연관관계를 선언합니다. 오타나 나열되지 않은 부모는 컴파일 시 실패합니다.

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

<!-- `#[morph_many]` and `#[morph_one]` mirror `#[has_many]` and `#[has_one]`, filtering by the parent's morph type automatically so a video's comments never appear under a post sharing the same ID: -->
`#[morph_many]`, `#[morph_one]`은 `#[has_many]`, `#[has_one]`에 대응하며 부모 morph 타입으로 자동 필터링하므로 같은 ID를 가진 게시물에 동영상 댓글이 나타나지 않습니다.

```rust
let post = Post::query()
    .with((Post::comments, Post::image))
    .find_or_fail(id)
    .await?;

let recent = post
    .comments()
    .order_by(Comment::created_at.desc())
    .limit(10)
    .get()
    .await?;
```

<!-- If the parent key uses a non-default column name, pass `local_key`: -->
부모 키가 비표준 컬럼명이면 `local_key`를 전달합니다.

```rust
#[morph_many(Comment::commentable, local_key = "uuid")]
pub comments: MorphMany<Comment>,
```

<!-- On `#[morph_one]`, you may also use [`latest_of_many`](#has-one-of-many) and the other `of_many` options to pick a single standout record: -->
`#[morph_one]`에도 [`latest_of_many`](#has-one-of-many)와 다른 `of_many` 옵션을 사용해 대표 레코드 하나를 선택할 수 있습니다.

```rust
#[morph_one(Image::imageable, latest_of_many)]
pub latest_image: MorphOne<Option<Image>>,
```

<a name="loading-polymorphic-relationships"></a>
<!-- ### Loading polymorphic relationships -->
### Loading polymorphic relationships

<!-- Load a `#[morph_to]` relationship with `with` as you would a `#[belongs_to]`. The loaded field dereferences to the morph enum, so you can `match` on it to handle each parent type: -->
`#[morph_to]`는 `#[belongs_to]`처럼 `with`로 로드합니다. 필드는 morph 열거형으로 역참조되므로 `match`로 부모 타입별 처리를 할 수 있습니다.

```rust
use crate::models::{Comment, Commentable};

pub async fn index() -> laravel::Result<Page> {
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

    Ok(inertia::render("Comments/Index", props! { comments }))
}
```

<!-- Loading a non-optional `MorphTo<Commentable>` fails if a comment points to a deleted parent; use `MorphTo<Option<Commentable>>` if orphaned records are possible. -->
선택형이 아닌 `MorphTo<Commentable>`은 삭제된 부모를 가리키면 로드에 실패합니다. 고아 레코드가 가능하면 `MorphTo<Option<Commentable>>`를 사용합니다.

<!-- To eager-load nested relationships specific to each parent variant, chain `morph_with` for each target model (relationships belonging to models outside the morph enum fail to compile). The example below loads every comment along with its parent, eager-loading the `user` relationship for posts and the `channel` and `tags` relationships for videos: -->
부모 변형별로 다른 중첩 연관관계를 즉시 로딩하려면 각 대상 모델에 `morph_with`를 연결합니다. 열거형 밖 모델의 연관관계는 컴파일에 실패합니다. 다음은 댓글과 부모를 로드하면서 게시물에는 `user`, 동영상에는 `channel`과 `tags`를 즉시 로딩합니다.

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

<!-- You may also customize the query for a specific parent type using `query::<T>`: -->
`query::<T>`로 특정 부모 타입의 쿼리를 조정할 수도 있습니다.

```rust
let comments = Comment::query()
    .with(
        Comment::commentable.query::<Post>(|posts| {
            posts.with(Post::user).with_count(Post::comments)
        }),
    )
    .get()
    .await?;
```

<!-- `load` and `load_missing` accept the same descriptors when eager-loading onto models you have already retrieved, and `comment.commentable().first()` fetches a single comment's parent on demand: -->
`load`, `load_missing`은 이미 가져온 모델에 같은 설명자로 즉시 로딩하며, `comment.commentable().first()`는 필요할 때 댓글 하나의 부모를 가져옵니다.

```rust
// Eager-load missing parents (and each post's author) onto an existing collection...
comments
    .load_missing(Comment::commentable.morph_with(Post::user))
    .await?;

// Fetch a single comment's parent on demand...
match comment.commentable().first().await? {
    Some(Commentable::Post(post)) => {
        // ...
    }
    Some(Commentable::Video(video)) => {
        // ...
    }
    None => {
        // The parent was deleted or the morph columns are null...
    }
}
```

<!-- Because `#[morph_to]` points to one record, passing it to `with_count` fails to compile; use `has` instead. -->
`#[morph_to]`는 한 레코드를 가리키므로 `with_count`에 전달하면 컴파일 실패합니다. 대신 `has`를 사용합니다.

<a name="filtering-polymorphic-relationships"></a>
<!-- ### Filtering by the model a relationship refers to -->
### Filtering by the model a relationship refers to

<!-- `has(Comment::commentable)` matches comments whose parent exists, while `doesnt_have` matches comments whose parent is missing. To filter on a specific parent type's columns, narrow the relationship with `of::<Post>()`. Both `has_where` and `doesnt_have_where` restrict the query to comments belonging to that parent type (comments on videos are excluded): -->
`has(Comment::commentable)`은 부모가 있는 댓글, `doesnt_have`는 없는 댓글과 일치합니다. 특정 부모 타입의 컬럼을 필터링하려면 `of::<Post>()`로 좁힙니다. `has_where`, `doesnt_have_where` 모두 해당 부모 타입의 댓글로 제한하므로 동영상 댓글은 제외됩니다.

```rust
// Comments on posts whose title mentions Rust...
let about_rust = Comment::query()
    .has_where(Comment::commentable.of::<Post>(), Post::title.contains("Rust"))
    .get()
    .await?;

// Comments on posts whose title does not mention Rust...
let other_posts = Comment::query()
    .doesnt_have_where(Comment::commentable.of::<Post>(), Post::title.contains("Rust"))
    .get()
    .await?;
```

<!-- To match across multiple parent types in one query, combine `exists_where` conditions with `|`. The example below retrieves every comment that belongs either to a post whose title contains `"Rust"` or to a video whose name contains `"Rust"`: -->
한 쿼리에서 여러 부모 타입과 일치시키려면 `exists_where`를 `|`로 결합합니다. 다음은 제목에 `"Rust"`가 있는 게시물 또는 이름에 `"Rust"`가 있는 동영상의 모든 댓글을 가져옵니다.

```rust
let about_rust = Comment::query()
    .filter(
        Comment::commentable.of::<Post>().exists_where(Post::title.contains("Rust"))
            | Comment::commentable.of::<Video>().exists_where(Video::name.contains("Rust")),
    )
    .get()
    .await?;
```

<!-- To filter comments belonging to a specific model instance, use `is(&post)`. It matches both `commentable_type` and `commentable_id`, preventing collisions with a video sharing the same ID: -->
특정 모델 인스턴스의 댓글로 제한하려면 `is(&post)`를 사용합니다. `commentable_type`, `commentable_id` 모두 일치시켜 같은 ID의 동영상과 충돌하지 않게 합니다.

```rust
let comments = Comment::query().filter(Comment::commentable.is(&post)).get().await?;
```

<!-- Calling `post.comments()` queries the same rows from the parent side. -->
`post.comments()`는 부모 쪽에서 같은 행을 쿼리합니다.

<!-- To filter solely by parent type without a model instance, compare the type column against `MorphType::of`: -->
모델 인스턴스 없이 부모 타입만으로 제한하려면 타입 컬럼과 `MorphType::of`를 비교합니다.

```rust
// Comments belonging to videos...
let video_comments = Comment::query()
    .filter(Comment::commentable_type.eq(MorphType::of::<Video>()))
    .get()
    .await?;

// Comments belonging to any parent type except posts...
let non_post_comments = Comment::query()
    .filter(Comment::commentable_type.ne(MorphType::of::<Post>()))
    .get()
    .await?;
```

<a name="writing-polymorphic-relationships"></a>
<!-- ### Writing polymorphic relationships -->
### Writing polymorphic relationships

<!-- Creating a comment through its parent's relationship populates both the type and ID columns automatically: -->
부모 연관관계로 댓글을 만들면 타입과 ID 컬럼이 모두 자동으로 채워집니다.

```rust
use laravel::model::create;

let comment = create!(post.comments() { body: "Great post!" }).await?;
```

<!-- You may also assign any model in the morph enum directly to the `#[morph_to]` field in `create!` or `update!`: -->
`create!`나 `update!`에서 morph 열거형의 모델을 `#[morph_to]` 필드에 직접 할당할 수도 있습니다.

```rust
use laravel::model::{create, update};

let mut comment = create!(Comment { body: "Great video!", commentable: &video }).await?;

update!(comment { commentable: &post }).await?;
```

<!-- Laravel hydrates `comment.commentable` with the assigned model immediately, so reading it requires no extra query. -->
Laravel은 할당 모델로 `comment.commentable`을 즉시 하이드레이션하므로 추가 쿼리 없이 읽을 수 있습니다.

<!-- Nested creation works like `#[has_many]`: creating a post with inline comments populates `post.comments` as well as each comment's `commentable` field: -->
중첩 생성은 `#[has_many]`와 같습니다. 게시물 안에 댓글을 넣어 생성하면 `post.comments`와 각 댓글의 `commentable`을 모두 채웁니다.

```rust
let post = create!(Post {
    title: "Hello",
    user: &user,
    comments: [Comment { body: "First!" }, Comment { body: "Second!" }],
})
.await?;
```

<!-- The `Post` inside each comment's `commentable` field does not carry its own loaded relationships, so `post.comments` is unloaded there. [Factory `has` calls](factories.md#has-one-and-has-many) hydrate `commentable` as well, whereas `post.comments().create()` returns only the comment's columns until you load `Comment::commentable`. -->
각 댓글의 `commentable`에 있는 `Post`에는 자체 연관관계가 로드되지 않으므로 그곳의 `post.comments`는 미로드 상태입니다. [Factory `has` calls](factories.md#has-one-and-has-many)도 `commentable`을 하이드레이션하지만, `post.comments().create()`는 `Comment::commentable`을 로드하기 전까지 댓글 컬럼만 반환합니다.

<!-- You may also pass a `create!` builder or a [factory](factories.md#parents-in-a-definition) to a `#[morph_to]` field, inserting the parent first inside the same transaction: -->
`#[morph_to]`에 `create!` 빌더나 [factory](factories.md#parents-in-a-definition)를 전달해 같은 트랜잭션 안에서 부모를 먼저 삽입할 수도 있습니다.

```rust
// Insert a new video and comment together in one transaction...
let comment = create!(Comment {
    body: "First!",
    commentable: create!(Video { name: "Premiere" }),
})
.await?;

// Or default a comment factory's parent to a new post...
#[factory(Comment)]
pub struct CommentFactory;

impl CommentFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Comment> {
        create!(Comment {
            body: fake.sentence(),
            commentable: Post::factory(),
        })
    }
}
```

<a name="many-to-many-polymorphic-relationships"></a>
<!-- ### Many-to-many polymorphic relationships -->
### Many-to-many polymorphic relationships

<!-- Tags are a classic example of a polymorphic many-to-many relationship: posts and videos can share tags, and each tag can be applied to many posts and videos. One `taggables` join table stores every link, using `morphs("taggable")` to create the two polymorphic columns (`taggable_type` and `taggable_id`) alongside `tag_id`: -->
태그는 다형성 다대다 연관관계의 대표 예입니다. 게시물과 동영상이 태그를 공유하며 각 태그는 여러 게시물과 동영상에 적용됩니다. 하나의 `taggables` 테이블이 모든 연결을 저장합니다. `morphs("taggable")`로 `tag_id` 옆에 `taggable_type`, `taggable_id`를 만듭니다.

```rust
tx.schema()
    .create("taggables", |table| {
        table.foreign_id("tag_id");
        table.morphs("taggable");
        table.timestamps();
    })
    .await?;
```

<!-- Because a join table has no standalone model for `#[morph_to]`, its [join row](#defining-join-row-models) holds a `MorphKey<Taggable>` field that bundles the `taggable_type` and `taggable_id` columns into a single `(type, id)` pair: -->
조인 테이블에는 `#[morph_to]`용 독립 모델이 없으므로 [join row](#defining-join-row-models)에 `MorphKey<Taggable>` 필드를 두어 `taggable_type`, `taggable_id`를 `(type, id)` 쌍으로 묶습니다.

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

<!-- On each taggable model, declare `#[morph_to_many]` pointing at the same `MorphKey` field: -->
태그를 붙일 각 모델에 같은 `MorphKey` 필드를 가리키는 `#[morph_to_many]`를 선언합니다.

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

<!-- The relationship inherits the join table name from `Tagging` and expects the related key column to be `tag_id` (override it with `related_join_key` on `#[morph_to_many]` or `foreign_join_key` on `#[morphed_by_many]`). On `Tag`, declare one `#[morphed_by_many]` field per taggable model type. -->
연관관계는 `Tagging`의 테이블명을 상속하며 관련 키 컬럼 기본값은 `tag_id`입니다. `#[morph_to_many]`의 `related_join_key` 또는 `#[morphed_by_many]`의 `foreign_join_key`로 바꿀 수 있습니다. `Tag`에는 태그 대상 모델 타입마다 `#[morphed_by_many]` 필드를 선언합니다.

<!-- Polymorphic many-to-many relationships support the same query and write methods as [`#[belongs_to_many]`](#belongs-to-many), automatically scoping every query and write by `taggable_type` so syncing a video's tags never touches a post's tags: -->
다형성 다대다는 [`#[belongs_to_many]`](#belongs-to-many)와 같은 쿼리·쓰기 메서드를 지원합니다. 모든 작업을 `taggable_type`으로 자동 제한하므로 동영상 태그 동기화가 게시물 태그에 영향을 주지 않습니다.

```rust
use laravel::model::create;

post.tags().sync([rust.id, laravel.id]).await?;
video.tags().attach(&rust).await?;

let tag = create!(post.tags() { name: "Tutorial" }).await?;
```

<!-- Because `Post::tags` includes `Tagging` in its field type (`MorphToMany<Tag, Tagging>`), each loaded tag exposes its join-table row on `.join`, where you can read timestamps, any extra join columns, or the morph pair through `morph()` and `key()`: -->
`Post::tags`는 필드 타입 `MorphToMany<Tag, Tagging>`에 `Tagging`을 포함하므로 로드한 각 태그의 `.join`에서 조인 행을 읽을 수 있습니다. 타임스탬프와 추가 컬럼 또는 `morph()`, `key()`로 morph 쌍에 접근합니다.

```rust
let post = Post::query().with(Post::tags).find_or_fail(1).await?;

for tag in &post.tags {
    let name = &tag.name;
    let tagged_at = tag.join.created_at;
    let morph = tag.join.taggable.morph(); // MorphType<Taggable> ("post")
    let id = tag.join.taggable.key();      // &i64 (1)
}
```

<!-- If you do not need to read join-table columns when iterating over tags, you may leave `Tagging` out of the field type and write `MorphToMany<Tag>` (or `MorphedByMany<Post>` on `Tag`): -->
태그 반복 중 조인 컬럼을 읽을 필요가 없으면 `Tagging`을 생략한 `MorphToMany<Tag>`를 사용합니다. `Tag` 쪽은 `MorphedByMany<Post>`입니다.

```rust
#[model]
pub struct Video {
    pub id: i64,
    pub name: String,

    #[morph_to_many(Tagging::taggable)]
    pub tags: MorphToMany<Tag>,
}
```

<!-- With `MorphToMany<Tag>`, iterating `&video.tags` yields plain `Tag` models without `.join`. Because the `#[morph_to_many(Tagging::taggable)]` attribute still points to `Tagging`, Laravel continues to populate join-table timestamps automatically and still accepts [`joined!`](#writing-join-row-columns) values when writing extra columns. -->
`MorphToMany<Tag>`에서 `&video.tags`를 반복하면 `.join` 없는 일반 `Tag` 모델이 나옵니다. `#[morph_to_many(Tagging::taggable)]`는 여전히 `Tagging`을 가리키므로 조인 타임스탬프는 자동으로 채워지고 추가 컬럼을 쓸 때 [`joined!`](#writing-join-row-columns) 값도 받습니다.

<a name="serializing-relationships"></a>
<!-- ## Serializing relationships -->
## Serializing relationships

<!-- When a model is serialized to JSON (for example, in a `Json` response or Inertia props), loaded relationships appear under their field names, while unloaded relationships are omitted automatically so responses only contain data you explicitly loaded: -->
모델을 `Json` 응답이나 Inertia prop 등으로 직렬화하면 로드된 연관관계는 필드명으로 나타나고 미로드 항목은 자동 생략되어 명시적으로 읽은 데이터만 포함됩니다.

```rust
use laravel::prelude::*;

use crate::models::User;

pub async fn show(mut user: User) -> laravel::Result<Json<User>> {
    user.load(User::posts).await?;

    Ok(Json(user))
}
```

<!-- That handler returns a JSON response containing the user along with its loaded `posts` array: -->
이 핸들러는 사용자와 로드된 `posts` 배열을 포함한 JSON 응답을 반환합니다.

```json
{
    "id": 1,
    "name": "Taylor",
    "posts": [
        {
            "id": 1,
            "user_id": 1,
            "title": "Hello"
        }
    ]
}
```

<!-- Related models follow the same [serialization rules](models.md#serializing-models) as top-level models, so any fields marked `#[serde(skip)]` or `#[serde(skip_serializing)]` on a related model are also omitted from the response. If a model specifies `#[serde(rename_all = "camelCase")]`, relationship and aggregate keys follow the same casing rule (for example, `blogPosts`, `blogPostsCount`, and `blogPostsSumVotes`). -->
관련 모델도 최상위와 같은 [serialization rules](models.md#serializing-models)를 따르므로 `#[serde(skip)]`, `#[serde(skip_serializing)]` 필드는 응답에서 제외됩니다. `#[serde(rename_all = "camelCase")]`이면 연관관계와 집계 키에도 적용되어 `blogPosts`, `blogPostsCount`, `blogPostsSumVotes`처럼 표시됩니다.

<!-- #### Serializing aggregates -->
#### Serializing aggregates

<!-- Loaded relationship aggregates appear alongside the model's columns with suffixes such as `_count`, `_exists`, `_sum_<column>`, and `_max_<column>` (for example, `posts_count`, `posts_sum_votes`, and `posts_max_published_at`): -->
로드한 집계는 컬럼과 함께 `_count`, `_exists`, `_sum_<column>`, `_max_<column>` 같은 접미사로 나타납니다. 예를 들면 `posts_count`, `posts_sum_votes`, `posts_max_published_at`입니다.

```rust
let user = User::query()
    .with_count(User::posts)
    .find_or_fail(1)
    .await?;
```

```json
{
    "id": 1,
    "name": "Taylor",
    "posts_count": 1
}
```

<!-- #### Omitting loaded relationships -->
#### Omitting loaded relationships

<!-- To serialize a model without any loaded relationships or aggregates, call `without_relations()`, which returns a copy containing only the model's columns: -->
로드된 연관관계와 집계 없이 직렬화하려면 `without_relations()`를 호출합니다. 모델 컬럼만 담은 복사본을 반환합니다.

```rust
Ok(Json(user.without_relations()))
```

```json
{
    "id": 1,
    "name": "Taylor"
}
```

<!-- #### Serializing join rows -->
#### Serializing join rows

<!-- When a relationship includes a [join row](#defining-join-row-models), each related model serializes with its join attributes nested under `join`: -->
[join row](#defining-join-row-models)를 포함한 연관관계는 각 관련 모델의 `join` 아래에 조인 속성을 중첩해 직렬화합니다.

```json
{
    "id": 1,
    "name": "Taylor",
    "roles": [
        {
            "id": 2,
            "name": "admin",
            "join": {
                "level": "owner",
                "expires_at": null,
                "created_at": "2026-11-10T09:00:00Z",
                "updated_at": "2026-11-10T09:00:00Z"
            }
        }
    ]
}
```

<!-- #### Serializing polymorphic relationships -->
#### Serializing polymorphic relationships

<!-- A loaded `#[morph_to]` relationship serializes directly as its underlying model without an enum wrapper tag; the type column (`commentable_type`) indicates which model the nested object represents: -->
로드된 `#[morph_to]`는 열거형 래퍼 태그 없이 내부 모델로 직렬화됩니다. 타입 컬럼 `commentable_type`이 중첩 객체의 모델을 나타냅니다.

```rust
use laravel::prelude::*;

use crate::models::Comment;

pub async fn show(mut comment: Comment) -> laravel::Result<Json<Comment>> {
    comment.load(Comment::commentable).await?;

    Ok(Json(comment))
}
```

<!-- For a comment belonging to a `Video`, that handler returns: -->
`Video`에 속한 댓글이면 핸들러는 다음을 반환합니다.

```json
{
    "id": 4,
    "body": "Great video!",
    "commentable_type": "video",
    "commentable_id": 1,
    "commentable": {
        "id": 1,
        "name": "Intro"
    }
}
```

<!-- For a polymorphic many-to-many relationship that includes a join row (`MorphToMany<Tag, Tagging>`), the join row's `MorphKey` field serializes as an object containing `type` and `id`: -->
조인 행(`MorphToMany<Tag, Tagging>`)을 포함하는 다형적 다대다 관계에서는 조인 행의 `MorphKey` 필드가 `type`와 `id`를 포함하는 객체로 직렬화됩니다:

```rust
pub async fn show(mut post: Post) -> laravel::Result<Json<Post>> {
    post.load(Post::tags).await?;

    Ok(Json(post))
}
```

```json
{
    "id": 1,
    "title": "Hello",
    "tags": [
        {
            "id": 1,
            "name": "Rust",
            "join": {
                "taggable": {
                    "type": "post",
                    "id": 1
                },
                "created_at": "2026-11-10T09:00:00Z",
                "updated_at": "2026-11-10T09:00:00Z"
            }
        }
    ]
}
```
