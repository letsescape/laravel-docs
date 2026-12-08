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
テーブルは互いに関連していることがよくあります。ブログ投稿は、それを書いたユーザーに属し、多くのコメントを持ちます。リレーションシップを使うと、こうした関連を[models](models.md)で一度宣言するだけで、クエリを自分で書かずに、関連するモデルの読み込み、絞り込み、作成ができます。

<!-- A relationship is a field of a model, marked with an attribute such as `#[has_many]`. This `Post` belongs to a user and has many comments: -->
リレーションシップは、`#[has_many]`などの属性が付けられたモデルのフィールドです。この`Post`はユーザーに属し、多くのコメントを持ちます。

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
`comments`を宣言すると、それを参照する方法が3つ用意され、それぞれ異なる役割を果たします。

<!--
| You write | It is |
| --- | --- |
| `post.comments` | The comments that a query loaded. Reading them runs no query |
| `post.comments()` | A query of this post's comments |
| `Post::comments` | The relationship itself, which you pass to `with`, `has`, and `with_count`, and whose `count()` filters by the number of comments |
-->
| 記述するもの | その役割 |
| --- | --- |
| `post.comments` | クエリで読み込まれたコメント。これらを参照してもクエリは実行されません |
| `post.comments()` | この投稿のコメントに対するクエリ |
| `Post::comments` | リレーションシップそのもの。`with`、`has`、`with_count`に渡すもので、その`count()`はコメント数で絞り込みます |

<!-- This handler uses all three. It loads the post with its user and comments, then counts the approved comments with a query of its own: -->
このハンドラーでは、3つすべてを使用しています。投稿をそのユーザーとコメントとともに読み込み、その後、専用のクエリで承認済みコメントの数を数えます。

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
リレーションシップのフィールドを読み取っても、クエリは実行されません。すべてのクエリには `.await` があるため、どこで実行されるかを常に確認できます。

<a name="declaring-relationships"></a>
<!-- ## Declaring relationships -->
## Declaring relationships

<!-- Mark a field with a relationship attribute, and give it the matching type: -->
フィールドにリレーションシップ属性を付け、対応する型を指定します。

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
| 属性 | フィールドの型 | 読み方 |
| --- | --- | --- |
| `#[belongs_to]` | `BelongsTo<User>` または `BelongsTo<Option<User>>` | `User` または `Option<User>` |
| `#[has_one]` | `HasOne<Profile>` または `HasOne<Option<Profile>>` | `Profile` または `Option<Profile>` |
| `#[has_many]` | `HasMany<Post>` | `[Post]` |
| `#[belongs_to_many]` | `BelongsToMany<Tag>`、または [join-row columns](#reading-join-row-columns) を指定した `BelongsToMany<Role, Membership>` | `[Tag]`、または `[Joined<Role, Membership>]` |
| `#[has_one(latest_of_many)]` | `HasOne<Option<Order>>`（[one row picked from many](#has-one-of-many) を伴う） | `Option<Order>` |
| `#[has_one_through(Mechanic::car, Car::owner)]` | `HasOneThrough<Owner>` または `HasOneThrough<Option<Owner>>` | `Owner` または `Option<Owner>` |
| `#[has_many_through(Project::environments, Environment::deployments)]` | `HasManyThrough<Deployment>` | `[Deployment]` |
| `#[morph_to]` | `MorphTo<Commentable>` または `MorphTo<Option<Commentable>>`、[`#[morph]` enum](#polymorphic-relationships) を伴う | `Commentable` または `Option<Commentable>` |
| `#[morph_one(Image::imageable)]` | `MorphOne<Image>` または `MorphOne<Option<Image>>` | `Image` または `Option<Image>` |
| `#[morph_many(Comment::commentable)]` | `MorphMany<Comment>` | `[Comment]` |
| `#[morph_to_many(Tagging::taggable)]` | `MorphToMany<Tag>` または `MorphToMany<Tag, Tagging>` | `[Tag]` または `[Joined<Tag, Tagging>]` |
| `#[morphed_by_many(Tagging::taggable)]` | `MorphedByMany<Post>` または `MorphedByMany<Post, Tagging>` | `[Post]` または `[Joined<Post, Tagging>]` |

<!-- A relationship field isn't a column. A query returns each model with its relationships unloaded, until you ask for them with [eager loading](#eager-loading). -->
リレーションシップのフィールドはカラムではありません。クエリは、[eager loading](#eager-loading)でリレーションシップを要求するまで、リレーションシップが読み込まれていない状態で各モデルを返します。

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- A `#[belongs_to]` relationship reads a foreign key column of this model. By default, the foreign key is the field's name followed by `_id`, and it holds the related model's key, so `user` reads `user_id`: -->
`#[belongs_to]`リレーションシップは、このモデルの外部キーカラムを読み取ります。デフォルトでは、外部キーはフィールド名に`_id`を付けた名前で、関連モデルのキーを格納するため、`user`は`user_id`を読み取ります。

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
`editor`のように外部キーがNULLを許容する場合や、関連する行が存在しない可能性がある場合は、`BelongsTo<Option<User>>`を宣言します。そのキーを持つユーザーが存在しない場合、`BelongsTo<User>`の読み込みは失敗します。

<!-- When your columns don't follow the convention, name them. `foreign_key` is this model's column, and `owner_key` is the related model's column that it matches. This `author` reads the post's `author_email` column, which holds a user's `email` instead of their key: -->
カラムが規約に従っていない場合は、カラム名を指定します。`foreign_key`はこのモデルのカラムで、`owner_key`はそれと一致する関連モデルのカラムです。この`author`は投稿の`author_email`カラムを読み取ります。このカラムには、ユーザーのキーの代わりに`email`が格納されています。

```rust
#[belongs_to(foreign_key = "author_email", owner_key = "email")]
pub author: BelongsTo<User>,
```

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- A `#[has_many]` relationship is the other side of a `#[belongs_to]`. A user has many posts, and each post's `user_id` column holds the user's key. By default, the foreign key is this model's name in snake case followed by `_id`, such as `user_id` for `User` and `blog_post_id` for `BlogPost`. To give the skeleton's `User` its posts, add a field: -->
`#[has_many]`リレーションシップは、`#[belongs_to]`の反対側にあたります。ユーザーは複数の投稿を持ち、各投稿の`user_id`カラムにはユーザーのキーが格納されます。デフォルトでは、外部キーはこのモデル名をスネークケースにして`_id`を付けた名前になります。たとえば、`User`では`user_id`、`BlogPost`では`blog_post_id`です。スケルトンの`User`に投稿を持たせるには、フィールドを追加します。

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
`#[has_one]`リレーションシップも同じように動作し、`user_id`カラムを持つ`Profile`など、ユーザーごとに最大1行を持つモデルに使用します。ユーザーにプロフィールがない場合、`HasOne<Profile>`の読み込みは失敗するため、プロフィールが存在しない可能性がある場合は`HasOne<Option<Profile>>`を宣言します。

```rust
#[has_one]
pub profile: HasOne<Option<Profile>>,
```

<!-- When the related model's column has another name, or holds something other than this model's key, name them with `foreign_key` and `local_key`. These are the posts whose `author_email` column holds the user's `email`: -->
関連モデルのカラムが別の名前である場合や、このモデルのキー以外のものを格納する場合は、`foreign_key`と`local_key`でカラム名を指定します。これらは、`author_email`カラムにユーザーの`email`が格納されている投稿です。

```rust
#[has_many(foreign_key = "author_email", local_key = "email")]
pub authored_posts: HasMany<Post>,
```

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- Some relationships go both ways. A post has many tags, and each tag is on many posts. A `#[belongs_to_many]` relationship links two models like these through a join table, where each row holds one key of each model: -->
リレーションシップには双方向のものもあります。投稿には複数のタグがあり、各タグは複数の投稿に付いています。`#[belongs_to_many]`リレーションシップは、結合テーブルを介してこのような2つのモデルを結び付けます。結合テーブルの各行には、それぞれのモデルのキーが1つずつ格納されます。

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
このリレーションシップでは、中間テーブルとそのカラムに次の名前を想定しています。

<!--
| Option | Default | For `Post` and `Tag` |
| --- | --- | --- |
| `table` | Both models' names in snake case, in alphabetical order, joined by `_` | `post_tag` |
| `parent_column` | This model's name in snake case, followed by `_id` | `post_id` |
| `related_column` | The related model's name in snake case, followed by `_id` | `tag_id` |
-->
| オプション | デフォルト | `Post` と `Tag` の場合 |
| --- | --- | --- |
| `table` | 両モデルの名前をスネークケースにし、アルファベット順に並べて `_` で連結したもの | `post_tag` |
| `parent_column` | このモデル名をスネークケースにしたものの後に `_id` を付けたもの | `post_id` |
| `related_column` | 関連モデル名をスネークケースにし、その後に `_id` を付けたもの | `tag_id` |

<!-- Create the join table in a [migration](migrations.md). Give its two key columns a unique index, so a post can't get the same tag twice: -->
[migration](migrations.md)で中間テーブルを作成します。投稿に同じタグが二重に付かないように、2つのキー列に一意インデックスを設定します:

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
別の名前を使うには、オプションを渡します:

```rust
#[belongs_to_many(table = "role_user", parent_column = "member_id", related_column = "role_id")]
pub roles: BelongsToMany<Role>,
```

<a name="has-one-of-many"></a>
<!-- ### Has one of many -->
### Has one of many

<!-- Sometimes a model has many related models, but you often need only one of them, such as a user's latest order. Declare a `#[has_one]` with `latest_of_many`, next to the `#[has_many]`: -->
モデルに多数の関連モデルがあっても、ユーザーの最新の注文など、そのうちの1つだけが必要になることがよくあります。`#[has_many]`の隣に、`latest_of_many`を指定した`#[has_one]`を宣言します:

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
`latest_order`はキーが最大の注文を保持し、`oldest_of_many`はキーが最小の注文を選びます。すべてのユーザーに注文がある場合を除き、フィールドを`HasOne<Option<Order>>`として宣言します。別の列で選ぶには、その列を指定します。次の例では、最も最近行われた注文と最も高額な注文を選びます:

```rust
#[has_one(latest_of_many = Order::placed_at)]
pub latest_order: HasOne<Option<Order>>,
#[has_one(of_many(Order::price, max))]
pub largest_order: HasOne<Option<Order>>,
```

<!-- `of_many` takes `max` or `min`. When two orders share the largest price, the one with the larger key wins, and orders whose column is `NULL` are never picked. `#[morph_one]` and `#[has_one_through]` take the same options, as in `#[morph_one(Image::imageable, latest_of_many)]`. -->
`of_many`は`max`または`min`を受け取ります。2つの注文が同じ最高価格の場合、キーが大きい方が選ばれ、対象の列が`NULL`の注文は選ばれません。`#[morph_one]`と`#[has_one_through]`も、`#[morph_one(Image::imageable, latest_of_many)]`のように同じオプションを受け取ります。

<!-- A relationship that picks one of many works like any `#[has_one]`. You may load it with `with`, count it with `with_count`, and filter by it with `has_where`. A condition applies to the order the relationship picked, so this finds the users whose latest order is still pending, not the users with any pending order: -->
多数の中から1つを選ぶリレーションは、通常の`#[has_one]`と同じように動作します。`with`で読み込み、`with_count`で件数を数え、`has_where`でそのリレーションに基づいて絞り込めます。条件はリレーションが選んだ注文に適用されるため、次の例では、保留中の注文があるユーザーではなく、最新の注文がまだ保留中のユーザーを取得します:

```rust
use crate::models::{Order, User};

let waiting = User::query()
    .has_where(User::latest_order, Order::status.eq("pending"))
    .with(User::latest_order)
    .get()
    .await?;
```

<!-- The same goes for [constrained eager loads](#constraining-eager-loads). `User::latest_order.query(|orders| orders.filter(..))` loads the latest order only when it meets the filter. To declare the latest order that meets a condition, such as the latest paid order, give the relationship a [`filter`](#filtered-relationships), which applies before the pick. -->
[constrained eager loads](#constraining-eager-loads)にも同じことが当てはまります。`User::latest_order.query(|orders| orders.filter(..))`は、最新の注文がフィルター条件を満たす場合にのみ、その注文を読み込みます。最新の支払い済み注文など、条件を満たす最新の注文を宣言するには、リレーションに[`filter`](#filtered-relationships)を指定します。これは選択前に適用されます。

<a name="filtered-relationships"></a>
<!-- ### Filtered relationships -->
### Filtered relationships

<!-- Some relationships hold only some of the related rows, such as a user's published posts or the roles a user administers. Give the relationship a `filter`, a condition that every related row meets, and declare it next to the relationship that holds them all: -->
ユーザーの公開済み投稿やユーザーが管理するロールなど、関連する行の一部だけを保持するリレーションもあります。関連するすべての行が満たす条件である`filter`をリレーションに指定し、すべての行を保持するリレーションの隣に宣言します:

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
`published_posts` は他の `#[has_many]` と同じように動作します。`user.published_posts()` は公開済みの投稿のみをクエリし、`with`、`with_count`、`has`、`has_where`、`doesnt_have_where` もそれらのみを読み取ります。以下は、投稿を公開したユーザーを、その公開済みの投稿とともに一覧表示します:

```rust
use crate::models::User;

let authors = User::query()
    .has(User::published_posts)
    .with(User::published_posts)
    .get()
    .await?;
```

<!-- The filter is a condition built from typed columns, as a query's `filter` takes, so the compiler checks each column's name and the type of its value. Join conditions with `&`, or call a [scope](models.md#scopes), as in `filter = Post::published()`. Every relationship attribute takes `filter`, except `#[morph_to]`. -->
フィルターは、クエリの `filter` が受け取るものと同じく、型付きカラムから構築される条件なので、コンパイラーが各カラムの名前とその値の型をチェックします。条件は `&` で結合するか、`filter = Post::published()` のように [scope](models.md#scopes) を呼び出します。`#[morph_to]` を除くすべてのリレーション属性で `filter` を指定できます。

<!-- A `#[belongs_to_many]` filter may name the columns of its [join row](#reading-join-row-columns). These are the roles whose `role_user` row holds the level `admin`: -->
`#[belongs_to_many]` のフィルターでは、その [join row](#reading-join-row-columns) のカラムを指定できます。以下は、`role_user` 行のレベルが `admin` であるロールです:

```rust
#[belongs_to_many(filter = Membership::level.eq("admin"))]
pub admin_roles: BelongsToMany<Role, Membership>,
```

<!-- Creating through a filtered relationship sets the columns that the filter compares with `eq`, so the new row belongs to the relationship. `create!(post.approved_comments() { body: "Thanks!" })` sets `approved` to `true`, even when the literal sets it too, and `user.admin_roles().attach(&role)` inserts a join row whose `level` is `admin`. Other comparisons set nothing, so a post created through `published_posts` is a draft until you set its `published_at`. -->
フィルター付きリレーションを通じて作成すると、フィルターが `eq` で比較するカラムが設定されるため、新しい行はそのリレーションに属します。`create!(post.approved_comments() { body: "Thanks!" })` は、リテラルでも値が設定されている場合でも `approved` を `true` に設定し、`user.admin_roles().attach(&role)` は `level` が `admin` である結合行を挿入します。他の比較では何も設定されないため、`published_posts` を通じて作成された投稿は、`published_at` を設定するまで下書きのままです。

<!-- The writes of a filtered `#[belongs_to_many]`, `detach`, `sync`, `toggle`, and `update_join_row`, touch only the join rows of the roles that meet the filter, so `user.admin_roles().sync(&input.role_ids)` leaves the user's other roles alone. A user has one `role_user` row per role, so attaching a role the user already holds at another level fails on the table's unique index. Change that row's level with `user.roles().update_join_row(..)` instead. -->
フィルター付き `#[belongs_to_many]` の書き込み操作である `detach`、`sync`、`toggle`、`update_join_row` は、フィルターを満たすロールの結合行のみを対象とするため、`user.admin_roles().sync(&input.role_ids)` はユーザーの他のロールに影響しません。ユーザーにはロールごとに `role_user` 行が1つあるため、ユーザーがすでに別のレベルで持っているロールをアタッチすると、テーブルの一意インデックスにより失敗します。代わりに `user.roles().update_join_row(..)` でその行のレベルを変更してください。

<!-- The filter applies wherever the relationship does. `#[has_one(latest_of_many, filter = !Post::published_at.is_null())]` holds the latest published post, a [through relationship](#has-many-through) such as `#[has_many_through(User::published_posts, Post::comments)]` reads only the comments on published posts, and a [nested route binding](models.md#nested-models) scoped through a filtered relationship binds only a row that meets the filter. -->
フィルターは、リレーションが適用されるすべての場所で適用されます。`#[has_one(latest_of_many, filter = !Post::published_at.is_null())]` は最新の公開済み投稿を保持し、`#[has_many_through(User::published_posts, Post::comments)]` のような [through relationship](#has-many-through) は公開済み投稿のコメントのみを読み取り、フィルター付きリレーションを通じてスコープが限定された [nested route binding](models.md#nested-models) はフィルターを満たす行のみをバインドします。

<a name="has-many-through"></a>
<!-- ### Has one through and has many through -->
### Has one through and has many through

<!-- A through relationship reaches distant rows through an intermediate model. Say a project has many environments, and each environment has many deployments. A project has no column that deployments refer to, but its deployments are the deployments of its environments: -->
through リレーションは、中間モデルを通じて離れた行にアクセスします。プロジェクトに複数の環境があり、各環境に複数のデプロイがあるとします。プロジェクトにはデプロイが参照するカラムはありませんが、そのプロジェクトのデプロイは、その環境のデプロイです:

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
`#[has_many_through]` は2つのリレーションを指定します。最初にこのモデルから中間モデルへのリレーション、次に中間モデルから関連モデルへのリレーションです。それぞれ、行を [pick one of many](#has-one-of-many) しない `#[has_one]`、`#[has_many]`、`#[morph_one]`、または `#[morph_many]` を指定でき、キーとカラムはこれらのリレーションから取得されるため、through リレーションにはキーやカラムのオプションはありません。[`filter`](#filtered-relationships) は指定でき、`#[has_one_through]` には複数の行から1つを選ぶオプションを指定できます。2つ目のリレーションが1つ目のリレーションのモデルに属するリレーションではない場合、またはこれらのいずれでもない場合、その属性はコンパイルに失敗します。

<!-- `#[has_one_through]` works the same way when there's at most one related row, such as a mechanic's car's owner, where a mechanic has one car and a car has one owner: -->
`#[has_one_through]` は、関連する行が最大1つの場合にも同じように機能します。たとえば、整備士が1台の車を持ち、車に1人の所有者がいる場合の、整備士の車の所有者がこれに当たります:

```rust
#[has_one]
pub car: HasOne<Option<Car>>,
#[has_one_through(Mechanic::car, Car::owner)]
pub car_owner: HasOneThrough<Option<Owner>>,
```

<!-- To pick one of many rows through the intermediate model, such as a project's latest deployment in any environment, give `#[has_one_through]` the [option](#has-one-of-many) itself, as in `#[has_one_through(Project::environments, Environment::deployments, latest_of_many)]`. Naming an environment's own `latest_deployment` as the second relationship doesn't compile. -->
任意の環境におけるプロジェクトの最新のデプロイなど、中間モデルを経由して複数の行から1つを選ぶには、`#[has_one_through(Project::environments, Environment::deployments, latest_of_many)]` のように、`#[has_one_through]` に [option](#has-one-of-many) 自体を指定します。環境自身の `latest_deployment` を2番目のリレーションシップとして指定すると、コンパイルできません。

<!-- A through relationship reads like a `#[has_many]` or `#[has_one]`: `project.deployments` holds the loaded deployments, `project.deployments()` queries them, and `Project::deployments` works with `with`, `has`, and `with_count`. The query joins the intermediate table, so you may filter by its columns. These are the project's production deployments: -->
through リレーションシップは、`#[has_many]` や `#[has_one]` と同じように読み取れます。`project.deployments` は読み込み済みのデプロイを保持し、`project.deployments()` はそれらをクエリし、`Project::deployments` は `with`、`has`、`with_count` と組み合わせて使用できます。クエリは中間テーブルを結合するため、そのカラムで絞り込めます。以下は、プロジェクトの本番環境のデプロイです:

```rust
let deployments = project.deployments().filter(Environment::name.eq("production")).get().await?;
```

<!-- A through relationship only reads, since it can't choose which environment a new deployment belongs to. To create a deployment, create it through its environment, as in `create!(environment.deployments() { .. })`. A create through `project.deployments()` fails before it inserts anything, with an error that names `Environment::deployments`. -->
through リレーションシップは、新しいデプロイがどの環境に属するかを選択できないため、読み取り専用です。デプロイを作成するには、`create!(environment.deployments() { .. })` のように、その環境を経由して作成します。`project.deployments()` を経由した作成は、何も挿入される前に失敗し、`Environment::deployments` を示すエラーが発生します。

<a name="querying-related-models"></a>
<!-- ## Querying related models -->
## Querying related models

<!-- The relationship method returns a query of the related rows. `user.posts()` is a `db::Builder<Post>` that already keeps only this user's posts, so every [query builder](queries.md) clause works on it. This handler lists the signed-in user's drafts, newest first: -->
リレーションシップメソッドは、関連する行のクエリを返します。`user.posts()` は、このユーザーの投稿だけにすでに絞り込まれた `db::Builder<Post>` なので、すべての [query builder](queries.md) 句を使用できます。このハンドラーは、サインインしているユーザーの下書きを新しい順に一覧表示します:

```rust
use laravel::auth::Authenticated;

use crate::models::{Post, User};

pub async fn drafts(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<Vec<Post>>> {
    let drafts = user.posts().filter(Post::published_at.is_null()).order_by(Post::created_at.desc()).get().await?;

    Ok(Json(drafts))
}
```

<!-- Counting and deleting work the same way: -->
件数の取得と削除も同じように機能します:

```rust
let count = user.posts().count().await?;

user.posts().filter(Post::votes.lt(-10)).delete().await?;
```

<!-- A condition you add with `|` still matches only this user's posts, so `user.posts().filter(Post::votes.gt(100) | Post::title.eq("Hello"))` never returns another user's post. -->
`|` で追加した条件も、このユーザーの投稿だけに一致するため、`user.posts().filter(Post::votes.gt(100) | Post::title.eq("Hello"))` が別のユーザーの投稿を返すことはありません。

<!-- For a `#[belongs_to_many]` relationship, the method returns a `model::ManyToMany`, which also [writes join rows](#attaching-and-syncing-join-rows). `post.tags().get()` and `post.tags().count()` work on it directly. To add clauses, call `query()` first: -->
`#[belongs_to_many]` リレーションシップの場合、メソッドは `model::ManyToMany` を返し、これは [writes join rows](#attaching-and-syncing-join-rows) こともできます。`post.tags().get()` と `post.tags().count()` は、これに対して直接使用できます。句を追加するには、まず `query()` を呼び出します:

```rust
let post = Post::find_or_fail(1).await?;

let tags = post.tags().query().order_by(Tag::name).get().await?;
```

<a name="filtering-by-related-rows"></a>
<!-- ## Filtering by related rows -->
## Filtering by related rows

<!-- You may want only the models that have related rows, such as the users who have written a post. Pass the relationship to `has`: -->
投稿を書いたユーザーなど、関連する行があるモデルだけを取得したい場合があります。リレーションシップを `has` に渡します。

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
| メソッド | 保持されるモデルの条件 |
| --- | --- |
| `has(User::posts)` | 少なくとも1件の投稿 |
| `has_where(User::posts, condition)` | `condition` を満たす投稿が少なくとも1件ある |
| `doesnt_have(User::posts)` | 投稿がない |
| `doesnt_have_where(User::posts, condition)` | `condition` を満たす投稿がない（投稿がまったくない場合も含む） |

<!-- `User::posts.exists()` is the condition that `has` adds. It's a `db::Condition`, so you may combine it with `|`, `&`, and `!`, or nest it in `has_where`. These find the users who have a post or a `@laravel.com` address, and the users who have a post with comments: -->
`User::posts.exists()` は、`has` が追加する条件です。これは `db::Condition` なので、`|`、`&`、`!` と組み合わせたり、`has_where` の中にネストしたりできます。次の例では、投稿があるか `@laravel.com` のアドレスを持つユーザーと、コメント付きの投稿があるユーザーを取得します。

```rust
let users = User::query().filter(User::posts.exists() | User::email.ends_with("@laravel.com")).get().await?;
let commented = User::query().has_where(User::posts, Post::comments.exists()).get().await?;
```

<!-- `exists_where` is the condition that `has_where` adds, and you may combine it the same way. This finds the users who have a post with more than 10 votes or a `@laravel.com` address: -->
`exists_where` は、`has_where` が追加する条件で、同じように組み合わせることができます。次の例では、投票数が 10 を超える投稿があるか、`@laravel.com` のアドレスを持つユーザーを取得します。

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
ランキングに投稿を3件以上書いたユーザーだけを表示する場合など、関連する行が1件あるだけでは不十分なことがあります。`User::posts.count()` はユーザーの投稿数で、これを数値と比較すると条件になります。

```rust
use crate::models::{Post, User};

let prolific = User::query().filter(User::posts.count().ge(3)).get().await?;
```

<!-- To count only some of the rows, pass a condition to `count_where`. This finds the users with at least three posts that have more than 10 votes: -->
一部の行だけを数えるには、`count_where` に条件を渡します。次の例では、投票数が 10 を超える投稿が3件以上あるユーザーを取得します。

```rust
let popular = User::query()
    .filter(User::posts.count_where(Post::votes.gt(10)).ge(3))
    .get()
    .await?;
```

<!-- The comparison is a condition like any other, so it combines with `|` and nests in `has_where`. These find the users with exactly one post or a `@laravel.com` address, and the users who have a post with five or more comments: -->
この比較もほかと同じ条件なので、`|` と組み合わせたり、`has_where` の中にネストしたりできます。次の例では、投稿がちょうど1件あるか `@laravel.com` のアドレスを持つユーザーと、コメントが5件以上付いた投稿があるユーザーを取得します。

```rust
let users = User::query().filter(User::posts.count().eq(1) | User::email.ends_with("@laravel.com")).get().await?;
let discussed = User::query().has_where(User::posts, Post::comments.count().ge(5)).get().await?;
```

<!-- The count also orders a query. This lists the users with the most posts first: -->
件数はクエリの並べ替えにも使えます。次の例では、投稿数の多いユーザーから順に表示します。

```rust
let busiest = User::query().order_by(User::posts.count().desc()).limit(10).get().await?;
```

<!-- The count takes `eq`, `ne`, `lt`, `le`, `gt`, `ge`, and `between`, each with a whole number. -->
件数には `eq`、`ne`、`lt`、`le`、`gt`、`ge`、`between` を使え、それぞれに整数を指定します。

<a name="eager-loading"></a>
<!-- ## Eager loading -->
## Eager loading

<!-- Say you list 25 posts with each author's name. If you queried each post's author in the loop, you'd run 26 queries: one for the posts and one for each author. Eager loading needs two. `with` loads a relationship into every model a query returns: -->
25 件の投稿を、それぞれの著者名とともに一覧表示するとします。ループ内で各投稿の著者を取得すると、投稿を取得するクエリ1回と各著者を取得するクエリで、合計 26 回のクエリが実行されます。Eager loading なら2回で済みます。`with` は、クエリが返す各モデルにリレーションを読み込みます。

```rust
use crate::models::Post;

let posts = Post::query().with(Post::user).get().await?;

for post in &posts {
    println!("{} by {}", post.title, post.user.name);
}
```

<!-- The query of posts runs first. Then one query loads the users of all those posts, and puts each user in its post's `user` field. To load several relationships, pass them as a tuple, such as `.with((Post::user, Post::comments))`. Each relationship runs its own query. -->
まず投稿のクエリが実行されます。次に、1つのクエリでそれらすべての投稿のユーザーを読み込み、各ユーザーを対応する投稿の `user` フィールドに格納します。複数のリレーションシップを読み込むには、`.with((Post::user, Post::comments))` のようにタプルとして渡します。各リレーションシップはそれぞれ独自のクエリを実行します。

<a name="nested-eager-loading"></a>
<!-- ### Nested eager loading -->
### Nested eager loading

<!-- To load the relationships of the related models, call `with` on the relationship. This loads each user's posts, and each post's comments and tags: -->
関連モデルのリレーションシップを読み込むには、そのリレーションシップで `with` を呼び出します。これにより、各ユーザーの投稿と、各投稿のコメントおよびタグが読み込まれます。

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
関連モデルの一部だけを読み込むには、リレーションシップの `query` にクロージャを渡します。このクロージャは、それらを読み込むクエリに句を追加します。これにより、各ユーザーの公開済み投稿のうち、最新の3件が読み込まれます。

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
`limit` または `offset` は、すべての投稿をまとめたものではなく、各ユーザーの投稿に適用されるため、各ユーザーについてそれぞれ3件が取得されます。件数を制限して読み込む場合は `order_by` を指定して、各ユーザーのどの投稿を取得するかを選択します。

<!-- `with` and `query` chain in either order, so `User::posts.with(Post::comments).query(|posts| posts.limit(3))` loads the comments of each user's three posts. -->
`with` と `query` はどちらの順序でもチェーンできるため、`User::posts.with(Post::comments).query(|posts| posts.limit(3))` は各ユーザーの3件の投稿のコメントを読み込みます。

<a name="counting-related-rows"></a>
<!-- ### Counting related rows -->
### Counting related rows

<!-- To show how many comments each post has without loading them, use `with_count`, then read the number with the relationship field's `count()`: -->
コメントを読み込まずに各投稿のコメント数を表示するには、`with_count` を使用し、リレーションシップフィールドの `count()` で件数を取得します。

```rust
use crate::models::Post;

let posts = Post::query().with_count(Post::comments).get().await?;

for post in &posts {
    println!("{} has {} comments", post.title, post.comments.count());
}
```

<!-- To count only some rows, pass a constrained relationship. This counts each post's approved comments: -->
一部の行だけを数えるには、制約を設定したリレーションシップを渡します。これにより、各投稿の承認済みコメントが数えられます。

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
件数を数えるほかに、関連モデルを読み込まずに、関連モデルのカラムの合計や平均を求めたり、最大値や最小値を取得したりできます。著者一覧では、各著者の投稿全体での総投票数や、最後に公開した日時を表示できます。リレーションシップと関連モデルのカラムを `with_sum`、`with_max`、`with_min`、または `with_avg` に渡し、リレーションシップフィールドの同名のメソッドで値を取得します。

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
各値をどの型として読み取るかは、カラムの型によって決まります。

<!--
| Method | Columns | Reads as |
| --- | --- | --- |
| `sum(column)` | Numbers | An `i64` for integers, an `f64` for floats, and a `Decimal` for decimals, which is 0 when no row has a value |
| `avg(column)` | Numbers | `Option<f64>` |
| `max(column)`, `min(column)` | Numbers, text, dates, and times | `Option` of the column's type, without its own `Option` |
-->
| メソッド | カラム | 読み取られる型 |
| --- | --- | --- |
| `sum(column)` | 数値 | 整数の場合は `i64`、浮動小数点数の場合は `f64`、小数の場合は `Decimal`。どの行にも値がない場合は 0 |
| `avg(column)` | 数値 | `Option<f64>` |
| `max(column)`, `min(column)` | 数値、テキスト、日付、時刻 | 列の型の `Option`（独自の `Option` なし） |

<!-- `with_exists` checks whether each model has any related rows, and the field's `exists()` returns the answer. Like `with_count`, it takes a tuple of relationships: -->
`with_exists` は各モデルに関連する行があるかどうかを確認し、フィールドの `exists()` がその結果を返します。`with_count` と同様に、リレーションシップのタプルを受け取ります:

```rust
let users = User::query().with_exists((User::posts, User::profile)).get().await?;

let writers = users.iter().filter(|user| user.posts.exists()).count();
```

<!-- A constrained relationship works with each of these, as it does with `with_count`. The column may also be a [join-row column](#reading-join-row-columns), such as `with_max(User::roles, Membership::expires_at)`. A model can hold several values of one relationship at once, so `with_count(User::posts)` and `with_sum(User::posts, Post::votes)` both fill `user.posts`. -->
制約付きのリレーションシップは、`with_count` と同様に、これらのいずれでも使用できます。カラムには、`with_max(User::roles, Membership::expires_at)` のように [join-row column](#reading-join-row-columns) も指定できます。モデルは1つのリレーションシップの複数の値を同時に保持できるため、`with_count(User::posts)` と `with_sum(User::posts, Post::votes)` はどちらも `user.posts` に値を設定します。

<!-- A model query has no `select` or `add_select`, because a model reads only its own columns. When a page needs other values from the database, these methods cover the common cases. For anything else, query with [`db::table`](queries.md#retrieving-rows) and map the rows into a struct that derives `db::FromRow`. -->
モデルは自身のカラムのみを読み取るため、モデルクエリには `select` や `add_select` がありません。ページでデータベースのほかの値が必要な場合、一般的なケースはこれらのメソッドで対応できます。それ以外の場合は、[`db::table`](queries.md#retrieving-rows) でクエリを実行し、行を `db::FromRow` を導出する構造体にマッピングしてください。

<a name="loading-into-models-you-already-have"></a>
<!-- ### Loading into models you already have -->
### Loading into models you already have

<!-- When you already have a model, such as one from [route model binding](models.md#route-model-binding), `load` loads its relationships. It also works on a `Vec` or slice of models, and takes what `with` takes, including a tuple: -->
[route model binding](models.md#route-model-binding) から取得したモデルなど、すでにモデルがある場合は、`load` でそのリレーションシップを読み込みます。モデルの `Vec` やスライスでも使用でき、タプルを含め、`with` と同じ引数を受け取ります:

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
`load` は毎回クエリを実行し、モデルがすでに保持している内容を置き換えます。一部のモデルがすでにリレーションシップを保持している可能性がある場合は、代わりに `load_missing` を使用してください。たとえば、投稿とその著者を表示するヘルパーがあり、その呼び出し元の一部が `with` で著者を読み込んでいるとします。`load_missing` は、まだ著者を保持していない投稿にのみ著者を読み込み、すべての投稿が著者を保持している場合はクエリを実行しません:

```rust
use laravel::inertia::{self, props};

use crate::models::Post;

pub async fn render_feed(mut posts: Vec<Post>) -> laravel::Result<inertia::Response> {
    posts.load_missing(Post::user).await?;

    inertia::render("Posts/Feed", props! { posts })
}
```

<!-- A nested relationship loads the same way at each level. This loads the posts of the users that don't hold them yet, then the comments of every post that doesn't hold them yet, including the posts the users already held: -->
ネストされたリレーションシップは、各階層で同じように読み込まれます。次のコードは、まだ投稿を保持していないユーザーの投稿を読み込み、その後、ユーザーがすでに保持していた投稿も含め、まだコメントを保持していないすべての投稿のコメントを読み込みます:

```rust
users.load_missing(User::posts.with(Post::comments)).await?;
```

<!-- `load_count` counts a relationship's rows for models you already have, as `with_count` does in a query. `load_exists`, `load_sum`, `load_max`, `load_min`, and `load_avg` work the same way, and each also works on a `Vec` of models. This handler shows a user from route model binding with their number of posts and the posts' total votes: -->
`load_count` は、クエリ内での `with_count` と同様に、すでに取得済みのモデルについてリレーションシップの行数を数えます。`load_exists`、`load_sum`、`load_max`、`load_min`、`load_avg` も同じように動作し、それぞれモデルの `Vec` でも使用できます。このハンドラーは、ルートモデルバインディングで取得したユーザーを、その投稿数および投稿の合計投票数とともに表示します:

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
読み込み済みのリレーションシップでも同じメソッドを使用できるため、ユーザーの投稿を読み込んだ後に、各投稿のコメント数を数えることができます:

```rust
user.load(User::posts).await?;
user.posts.load_count(Post::comments).await?;
```

<!-- A model that holds only a relationship's count from [`with_count`](#counting-related-rows) doesn't hold the relationship, so `load_missing` loads it. A constrained relationship's clauses apply only to the models that `load_missing` loads into. A model that already holds the relationship keeps it as it is, even when another query loaded it. To replace it, use `load`. -->
[`with_count`](#counting-related-rows) によるリレーションの件数だけを保持しているモデルは、そのリレーション自体を保持していないため、`load_missing` によって読み込まれます。制約付きリレーションの句は、`load_missing` の読み込み先となるモデルにのみ適用されます。すでにリレーションを保持しているモデルは、別のクエリによって読み込まれた場合でも、そのリレーションをそのまま保持します。置き換えるには、`load` を使用してください。

<a name="reading-loaded-relationships"></a>
<!-- ### Reading loaded relationships -->
### Reading loaded relationships

<!-- A loaded relationship field reads like its value. A `BelongsTo<User>` reads like a `User`, and a `HasMany<Comment>` like a slice of comments: -->
読み込み済みのリレーションフィールドは、その値と同じように参照できます。`BelongsTo<User>` は `User` と同じように、`HasMany<Comment>` はコメントのスライスと同じように参照できます。

```rust
let post = Post::query().with((Post::user, Post::comments)).find_or_fail(1).await?;

let author = &post.user.name;
let count = post.comments.len();

for comment in &post.comments {
    // ...
}
```

<!-- Reading a relationship that the query didn't load panics. The message names the call to add: -->
クエリで読み込まれなかったリレーションを参照すると、パニックが発生します。メッセージには、追加すべき呼び出しが示されます。

```text
Post::comments isn't loaded; add `.with(Post::comments)` to the query
```

<!-- When loading depends on a condition, use the methods that don't panic: -->
読み込みが条件に依存する場合は、パニックを起こさないメソッドを使用してください。

<!--
| Method | Returns |
| --- | --- |
| `is_loaded()` | Whether a query loaded the relationship |
| `try_loaded()` | `Some` of the loaded value, or `None` |
| `count()` | The number from [`with_count`](#counting-related-rows). On `HasMany` and `BelongsToMany`, without `with_count`, the number of loaded models |
| `exists()` | Whether a related row exists, from `with_exists`, `with_count`, or the loaded models |
| `sum(column)`, `max(column)`, `min(column)`, `avg(column)` | The value from [`with_sum` and its relatives](#other-aggregate-functions) |
-->
| メソッド | 戻り値 |
| --- | --- |
| `is_loaded()` | クエリがリレーションシップを読み込んだかどうか |
| `try_loaded()` | 読み込まれた値の `Some`、または `None` |
| `count()` | [`with_count`](#counting-related-rows) から得られる数値。`HasMany` と `BelongsToMany` では、`with_count` がない場合、読み込まれたモデルの数 |
| `exists()` | `with_exists`、`with_count`、または読み込まれたモデルに基づく、関連する行の存在有無 |
| `sum(column)`, `max(column)`, `min(column)`, `avg(column)` | [`with_sum` and its relatives](#other-aggregate-functions)からの値 |

<!-- Reading a value the query didn't compute panics too, and names the call to add, such as `` add `.with_max(User::posts, Post::votes)` to the query ``. -->
クエリで計算されなかった値を読み取った場合もパニックが発生し、`` add `.with_max(User::posts, Post::votes)` to the query `` など、追加すべき呼び出しが示されます。

<a name="creating-related-models"></a>
<!-- ## Creating and updating related models -->
## Creating and updating related models

<!-- To add a comment to a post, pass the post's `comments()` query to `create!`, followed by the comment's fields. The create sets the comment's `post_id` to the post's key: -->
投稿にコメントを追加するには、投稿の `comments()` クエリを `create!` に渡し、その後にコメントのフィールドを指定します。この作成処理により、コメントの `post_id` が投稿のキーに設定されます。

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
リレーションを通じた作成は、`create!(post.comments() { ..input })` のように [fill struct](models.md#fill-structs) でも、リストでも行えます。

```rust
let comments = create!([
    post.comments() { body: "One", user: &user },
    post.comments() { body: "Two", user: &user },
])
.await?;
```

<!-- Through a `#[belongs_to_many]` relationship, the create inserts the tag and the join row that links it to the post: -->
`#[belongs_to_many]` リレーションを通じた作成処理では、タグと、そのタグを投稿に関連付ける結合行が挿入されます。

```rust
let tag = create!(post.tags() { name: "Rust" }).await?;
```

<!-- To build the create in steps, `post.comments().create()` returns the comment's create builder with the foreign key set. `create_many` takes a list of creates or fill structs, and inserts them in one transaction: -->
作成処理を段階的に組み立てるために、`post.comments().create()` は外部キーが設定されたコメントの作成ビルダーを返します。`create_many` は作成ビルダーまたは fill 構造体のリストを受け取り、1 つのトランザクションで挿入します。

```rust
let comment = post.comments().create().body("Nice post!").user(&user).await?;
let tags = post.tags().create_many([Tag::create().name("Rust"), Tag::create().name("Laravel")]).await?;
```

<!-- To create a model with its related models in one call, such as a user with their first post, see [creating related models together](models.md#creating-related-models-together). -->
ユーザーとその最初の投稿など、モデルとその関連モデルを 1 回の呼び出しで作成するには、[creating related models together](models.md#creating-related-models-together) を参照してください。

<!-- To change which model a `#[belongs_to]` relationship refers to, such as to move a post to another author, update the relationship's field with the model: -->
投稿の著者を別の著者に変更するなど、`#[belongs_to]` リレーションが参照するモデルを変更するには、そのモデルでリレーションのフィールドを更新します。

```rust
use laravel::model::update;

update!(post { user: &user }).await?;
```

<!-- The update sets `user_id` to the user's key, and puts the user in `post.user`, so you can read `post.user` without loading it. -->
この更新により、`user_id` がユーザーのキーに設定され、ユーザーが `post.user` に格納されるため、ロードせずに `post.user` を読み取れます。

<a name="attaching-and-syncing-join-rows"></a>
<!-- ## Attaching and syncing join rows -->
## Attaching and syncing join rows

<!-- A `#[belongs_to_many]` method also writes the join table. When a user saves a post with the tags they picked, `sync` links exactly those tags: -->
`#[belongs_to_many]`メソッドも結合テーブルに書き込みます。ユーザーが選択したタグとともに投稿を保存すると、`sync`はそれらのタグだけを関連付けます:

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
| メソッド | 動作 |
| --- | --- |
| `attach(tags)` | 各タグの中間テーブル行を挿入します |
| `detach(tags)` | タグの中間テーブルの行を削除し、削除した行数を返します |
| `sync(tags)` | `tags` のみを関連付けます。関連付けられていないタグを関連付け、関連付けられているタグのうち `tags` に含まれていないタグの関連付けを解除します |
| `toggle(tags)` | `tags` のリンク済みタグをデタッチし、それ以外をアタッチします |
| `update_join_row(tag, values)` | `tag` の中間行に `values` を設定します（`post_tag` の `pinned` カラムなど） |

<!-- Each method takes a model or its key, by value or by reference, alone or in an array, `Vec`, or slice: -->
各メソッドは、モデルまたはそのキーを、値または参照として、単独、または配列、`Vec`、スライスで受け取ります:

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
リンク時に結合行のカラムを設定するには、モデルとその値のペアを渡します。`attach` と `toggle` は挿入する行に値を設定し、`sync` は保持するすべての行にも値を設定します:

```rust
post.tags().attach((&rust, db::values! { pinned: true })).await?;
post.tags().sync([(&release, db::values! { pinned: true }), (&rust, db::values! { pinned: false })]).await?;
```

<!-- To read these columns back with the tags, and to have the compiler check their names and types, describe them in a [join row](#reading-join-row-columns). -->
これらのカラムをタグとともに読み取り、コンパイラに名前と型をチェックさせるには、[join row](#reading-join-row-columns) に記述します。

<!-- `sync` and `toggle` return a `model::SyncChanges`, with the keys they `attached` and `detached`, and the keys whose values `sync` `updated`: -->
`sync` と `toggle` は、`attached` および `detached` したキーと、`sync` が値を `updated` したキーを含む `model::SyncChanges` を返します:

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
結合テーブルには、2つのキー以外の情報も格納されることがよくあります。ユーザーのロールには有効期限がある場合があるため、`role_user` には `user_id` と `role_id` に加えて `expires_at` カラムがあり、管理ページには各ロールがその有効期限とともに表示されます。これらのカラムを関連モデルとともに読み取るには、`#[join_row]` を付けた構造体に、カラムごとにフィールドを1つ記述します:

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
構造体には使用するカラムだけを列挙します。デフォルトでは、テーブル名は構造体名をスネークケースにしたものなので、`RoleUser` 構造体は `role_user` を読み取ります。`Membership` のように独自の名前を持つ構造体では、`#[join_row(table = "..")]` でテーブル名を指定します。モデルと同様に、フィールドの型がそのキャストとなり、`#[column("..")]` と `#[default]` はモデルのフィールドと同じように機能します。`#[model]` と同様に、`#[join_row]` は `Clone`、`Debug`、`Serialize` を導出するため、ユーザーのロールは、その行を `join` の下に含めてシリアライズされます。モデルのタイムスタンプと同様に、`created_at` フィールドには書き込みで結合行が挿入されるときに現在時刻が設定され、`updated_at` フィールドには書き込みで行が挿入または変更されるたびに現在時刻が設定されます。

<!-- Then name the struct as the relationship field's second type parameter, on both sides of the relationship: -->
次に、リレーションシップの両側で、リレーションシップフィールドの2番目の型パラメータにその構造体を指定します:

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
リレーションシップは、結合行からテーブルを取得します。

<!-- Eager loading reads the join row of each related model. Each item of `user.roles` is a `model::Joined<Role, Membership>`, which reads like a `Role` and holds its row in `join`: -->
Eager Loading は、関連する各モデルの中間行を読み込みます。`user.roles` の各項目は `model::Joined<Role, Membership>` で、`Role` のように読み取ることができ、その行を `join` に保持します:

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
ロールのメソッドはこれを通じて利用でき、関数が `&Role` を受け取る箇所には `&Joined<Role, Membership>` を渡せます。`user.roles()` の書き込み操作は、`Role` と同じように読み込み済みのロールを受け取るため、`user.roles().detach(&user.roles[0])` はそのロールとの関連付けを解除します。

<!-- To query one user's roles with their join rows without loading them into the user, such as to show them a page at a time, call `joined` on the relationship. Add clauses with `query`, then call `get`, `first`, `paginate`, `simple_paginate`, or `cursor`: -->
たとえばページ単位で表示するために、あるユーザーのロールをユーザーに読み込まずに中間行とともにクエリするには、リレーションシップで `joined` を呼び出します。`query` で句を追加し、続いて `get`、`first`、`paginate`、`simple_paginate`、または `cursor` を呼び出します:

```rust
let roles = user
    .roles()
    .joined()
    .query(|roles| roles.order_by(Membership::created_at.desc()))
    .paginate(15)
    .await?;
```

<!-- `find` and `find_or_fail` read one related model with its row, by the model's key. `find` returns `None` when the user isn't linked to the role: -->
`find` と `find_or_fail` は、モデルのキーを使って、関連するモデルをその行とともに1件読み取ります。ユーザーがそのロールに関連付けられていない場合、`find` は `None` を返します:

```rust
let expires_at = user
    .roles()
    .joined()
    .find(2)
    .await?
    .and_then(|role| role.join.expires_at);
```

<!-- `user.roles().get()` still returns plain roles. -->
`user.roles().get()` は引き続き通常のロールを返します。

<a name="filtering-by-join-row-columns"></a>
<!-- ### Filtering and ordering by join-row columns -->
### Filtering and ordering by join-row columns

<!-- `#[join_row]` gives the struct a typed column per field, such as `Membership::expires_at`. It works in every query that already joins the join table: the relationship's own query, the clauses of an eager load, `has_where`, `doesnt_have_where`, and `with_count`. A scope on the join row names a filter you use often, and a method on the join row checks one row you've loaded: -->
`#[join_row]` は、`Membership::expires_at` のような型付きカラムを構造体の各フィールドに提供します。これは、中間テーブルをすでに結合しているすべてのクエリで使えます。リレーションシップ自体のクエリ、Eager Loading の句、`has_where`、`doesnt_have_where`、`with_count` が該当します。中間行のスコープはよく使うフィルターに名前を付け、中間行のメソッドは読み込み済みの1行をチェックします:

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
上記の `show` ハンドラーのように `user.load(User::roles)` を実行した後、`is_current` は期限切れのロールを抽出します:

```rust
let expired: Vec<&str> = user
    .roles
    .iter()
    .filter(|role| !role.join.is_current())
    .map(|role| role.name.as_str())
    .collect();
```

<!-- To check one user's role without loading their roles, such as in a policy, filter the relationship's query: -->
たとえばポリシー内で、あるユーザーのロールを読み込まずにそのロールをチェックするには、リレーションシップのクエリをフィルタリングします:

```rust
let is_admin = user
    .roles()
    .query()
    .filter(Role::name.eq("admin") & Membership::current())
    .exists()
    .await?;
```

<!-- `latest`, `oldest`, `pluck`, and `value` take join-row columns too: -->
`latest`、`oldest`、`pluck`、`value`は、結合行のカラムも受け取ります。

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
`attach`、`sync`、`toggle`、`update_join_row`で結合行のカラムを設定するには、関連モデルと`joined!`をペアにし、その後に結合行の名前とカラムを指定します。コンパイラは各カラムの名前と値の型をチェックします。構造体リテラルと同様に、カラムと同じ名前の変数は、ここでの`level`のように単独で記述できます。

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
`sync`はロールごとに1つのペアを含むリストを受け取り、`update_join_row`はロールとその値を受け取ります。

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
`PATCH`リクエストのように、変更されたフィールドだけを送信する編集フォームには、[`Sometimes`](models.md#updating-only-the-fields-a-request-sends)フィールドを持つ、結合行用の[fill struct](models.md#fill-structs)が必要です。`joined!`の末尾に`..input`を置くと、リクエストで省略されたフィールドはそのカラムを保持します。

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
設定するカラムをコードで決定する場合は、値を段階的に組み立てます。`Membership::values()`は各カラムのセッターを持つビルダーを返し、`.fill(input)`はそのビルダーの`..input`です。書き込み操作は、`joined!`と同様にビルダーを受け取ります。

```rust
let mut values = Membership::values().fill(input);

if role.name == "admin" {
    values = values.expires_at(laravel::now().plus(30.days()));
}

user.roles().update_join_row(&role, values).await?;
```

<!-- To create a role and link it with its join row's columns, create the role, then attach it, in a [transaction](database.md#transactions): -->
ロールを作成し、結合行のカラムとともに関連付けるには、[transaction](database.md#transactions)内でロールを作成してからアタッチします。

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
1種類のモデルが複数の種類の親に属することがあります。たとえば、アプリケーションでユーザーがブログ記事と動画の両方にコメントできるとします。それぞれに`comments`テーブルを用意する代わりに、ポリモーフィックリレーションシップではすべてのコメントを1つのテーブルに保存し、各行で、属するモデルの種類と、その種類のどのモデルに属するかを示します。

<!-- The `comments` table holds a type column and a key column for the parent. The schema builder's `morphs` adds both, with an index on the pair: -->
`comments`テーブルには、親の型を表すカラムとキーを表すカラムがあります。スキーマビルダーの`morphs`は、この両方と、その組み合わせに対するインデックスを追加します。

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
`morphs("commentable")` は、文字列の `commentable_type` と大整数の `commentable_id` を追加します。親のキーが UUID または ULID の場合は `uuid_morphs` または `ulid_morphs` を使用し、行がどこにも属さない可能性がある場合は `nullable_` 形式を使用します。

<a name="declaring-polymorphic-relationships"></a>
<!-- ### Declaring polymorphic relationships -->
### Declaring polymorphic relationships

<!-- First, list the models a comment may belong to as an enum, and mark it `#[morph]`. Each variant holds one model: -->
まず、コメントが属する可能性のあるモデルを列挙型として列挙し、`#[morph]` を付けます。各バリアントは1つのモデルを保持します。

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
`#[morph_to]` フィールドは、自身の名前に基づく2つのカラムを読み取るため、`commentable` は `commentable_type` と `commentable_id` を読み取ります。これらのカラムが NULL を許容する場合は、両方のフィールドを `Option` にし、リレーションシップを `MorphTo<Option<Commentable>>` として宣言します。

<!-- The type column stores each model's morph name. A model's morph name is its struct's name in snake case, so `Post` stores `post` and `BlogPost` stores `blog_post`. To store another name, such as one that rows already hold, give it with `#[model(morph = "..")]`: -->
型カラムには、各モデルの morph 名が格納されます。モデルの morph 名は、その構造体名をスネークケースにしたものなので、`Post` は `post` を、`BlogPost` は `blog_post` を格納します。行がすでに保持している名前など、別の名前を格納するには、`#[model(morph = "..")]` で指定します。

```rust
#[model(morph = "clip")]
pub struct Video {
    // ...
}
```

<!-- The enum is the complete list. `MorphType<Commentable>` reads only `post` and `clip`, so a query that reads a comment with any other type fails, and a write can only store the name of a model the enum lists. Each of the enum's models needs the same key type, and two of them can't share a morph name. Renaming a struct changes its morph name, so a model that rows already refer to keeps its old name with `#[model(morph = "..")]`. -->
この列挙型が完全な一覧です。`MorphType<Commentable>` は `post` と `clip` のみを読み取るため、それ以外の型を持つコメントを読み取るクエリは失敗し、書き込みでは列挙型に含まれるモデルの名前のみを格納できます。列挙型内の各モデルは同じキー型を持つ必要があり、2つのモデルが同じ morph 名を共有することはできません。構造体の名前を変更すると morph 名も変わるため、行からすでに参照されているモデルでは、`#[model(morph = "..")]` で以前の名前を維持します。

<!-- Then declare the other side on each parent. `#[morph_many]` names the `#[morph_to]` relationship that points back, so a typo, or a parent the enum doesn't list, fails to compile: -->
次に、各親で反対側のリレーションシップを宣言します。`#[morph_many]` は、その親を参照する `#[morph_to]` リレーションシップを指定するため、タイプミスがある場合や、親が列挙型に含まれていない場合はコンパイルに失敗します。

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
`#[morph_one]` は、投稿のカバー画像など、関連する行を最大1つ持つ親に対して同様に機能します。どちらも `#[has_many]` や `#[has_one]` と同じように読み取れます。`post.comments` は読み込まれたコメントを保持し、`post.comments()` はそれらをクエリし、`Post::comments` は `with`、`has`、`with_count` と組み合わせて使用できます。型カラムに親の morph 名が格納されている行のみを読み取るため、動画のコメントが同じキーを持つ投稿の下に表示されることはありません。`local_key` は `#[has_many]` と同様に親の別のカラムを指定し、`#[morph_one]` は [`latest_of_many`](#has-one-of-many) と、複数の行から1つを選ぶその他のオプションを受け取ります。

<a name="loading-polymorphic-relationships"></a>
<!-- ### Loading polymorphic relationships -->
### Loading polymorphic relationships

<!-- Load a `#[morph_to]` relationship with `with`, like any other. The field derefs to the enum, so match on it to reach the model: -->
`#[morph_to]` リレーションシップは、他のリレーションシップと同様に `with` で読み込みます。このフィールドは参照外しによって列挙型になるため、それに対してパターンマッチを行ってモデルにアクセスします。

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
コメントがすでに存在しない行を参照している場合、`MorphTo<Commentable>` の読み込みは失敗します。その可能性がある場合は、`MorphTo<Option<Commentable>>` を宣言してください。

<!-- Each model in the enum has relationships of its own. To load them, name them with `morph_with`, once for each model whose relationships you need. A relationship of a model that the enum doesn't list fails to compile: -->
列挙型内の各モデルには、それぞれ独自のリレーションがあります。それらを読み込むには、リレーションが必要なモデルごとに `morph_with` で指定します。列挙型に含まれていないモデルのリレーションを指定すると、コンパイルに失敗します:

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
`query::<Post>(..)` は、`query` が `Comment::commentable.query::<Post>(|posts| posts.with(Post::user))` などの他のリレーションに対して行うのと同様に、1つのモデルのクエリに句を追加します。`load` と `load_missing` は同じ値を受け取り、`comment.commentable().first()` は1つのコメントの親をフィールドに読み込まずに取得します。`#[morph_to]` リレーションは1行を参照するため、これを `with_count` に渡すとコンパイルに失敗します。代わりに `has` で絞り込んでください。

<a name="filtering-polymorphic-relationships"></a>
<!-- ### Filtering by the model a relationship refers to -->
### Filtering by the model a relationship refers to

<!-- `has(Comment::commentable)` keeps the comments whose parent exists, and `doesnt_have` keeps the rest. To filter by the parent's columns, narrow the relationship to one model with `of`. That model's columns are the only ones the condition can name: -->
`has(Comment::commentable)` は親が存在するコメントを残し、`doesnt_have` はそれ以外を残します。親のカラムで絞り込むには、`of` でリレーションを1つのモデルに限定します。条件で指定できるのは、そのモデルのカラムだけです:

```rust
let about_rust = Comment::query()
    .has_where(Comment::commentable.of::<Post>(), Post::title.contains("Rust"))
    .get()
    .await?;
```

<!-- `doesnt_have(Comment::commentable.of::<Post>())` keeps the comments on a post that's gone. It skips the comments on videos. `doesnt_have_where(Comment::commentable.of::<Post>(), Post::title.contains("Rust"))` also keeps the comments on posts whose title doesn't mention Rust. -->
`doesnt_have(Comment::commentable.of::<Post>())` は、すでに存在しない投稿へのコメントを残します。動画へのコメントは除外します。`doesnt_have_where(Comment::commentable.of::<Post>(), Post::title.contains("Rust"))` は、タイトルに Rust が含まれていない投稿へのコメントも残します。

<!-- To match on several models, combine conditions with `|`. `exists_where` is the condition form of `has_where`: -->
複数のモデルを対象に一致を判定するには、`|` で条件を組み合わせます。`exists_where` は `has_where` の条件形式です:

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
すでに取得している1つのモデルのコメントを見つけるには、`is` で絞り込みます。両方のカラムを比較するため、投稿と同じキーを持つ動画へのコメントが一致することはありません:

```rust
let comments = Comment::query().filter(Comment::commentable.is(&post)).get().await?;
```

<!-- On the parent's side, `post.comments()` gives the same rows. To filter by type without a model, compare the type column with `MorphType::of`, as in `Comment::commentable_type.eq(MorphType::of::<Video>())`. -->
親側では、`post.comments()` で同じ行を取得できます。モデルを使わずに型で絞り込むには、`Comment::commentable_type.eq(MorphType::of::<Video>())` のように、型カラムを `MorphType::of` と比較します。

<a name="writing-polymorphic-relationships"></a>
<!-- ### Writing polymorphic relationships -->
### Writing polymorphic relationships

<!-- Creating a comment through its parent's relationship sets both columns: -->
親のリレーションを通じてコメントを作成すると、両方のカラムが設定されます:

```rust
use laravel::model::create;

let comment = create!(post.comments() { body: "Great post!" }).await?;
```

<!-- To set the parent directly, give the `#[morph_to]` field a reference to any model the enum lists. The same works in `update!`, to move a comment to another parent: -->
親を直接設定するには、`#[morph_to]` フィールドに、列挙型に含まれるいずれかのモデルへの参照を渡します。`update!` でも同様に、コメントを別の親に移動できます:

```rust
use laravel::model::{create, update};

let mut comment = create!(Comment { body: "Great video!", commentable: &video }).await?;

update!(comment { commentable: &post }).await?;
```

<!-- The field then holds the parent you passed, so reading `comment.commentable` runs no query. -->
このフィールドは渡された親を保持するため、`comment.commentable` を読み取ってもクエリは実行されません。

<!-- A post created with its comments works the same way as a `#[has_many]`. The post holds the comments, and each comment holds the post in `commentable`: -->
コメントとともに作成された投稿は、`#[has_many]` と同じように動作します。投稿はコメントを保持し、各コメントは `commentable` に投稿を保持します:

```rust
let post = create!(Post {
    title: "Hello",
    user: &user,
    comments: [Comment { body: "First!" }, Comment { body: "Second!" }],
})
.await?;
```

<!-- The post in each comment's `commentable` doesn't hold its own relationships, so `post.comments` isn't loaded inside it. A [factory's `has`](factories.md#has-one-and-has-many) fills `commentable` too. A comment from `post.comments().create()` holds only the columns, so `with(Comment::commentable)` or `load` reads its parent. -->
各コメントの `commentable` にある投稿は、それ自身のリレーションを保持しないため、その中では `post.comments` は読み込まれていません。[factory's `has`](factories.md#has-one-and-has-many) も `commentable` を設定します。`post.comments().create()` から作成されたコメントはカラムのみを保持するため、`with(Comment::commentable)` または `load` で親を読み取ります。

<!-- The field also takes a create builder or a [factory](factories.md#parents-in-a-definition) of one of the enum's models, which is created first, in the same transaction. A factory's definition can then give each comment a post of its own, with `commentable: Post::factory()`. -->
このフィールドには、列挙型に含まれるいずれかのモデルの作成ビルダーや [factory](factories.md#parents-in-a-definition) も渡せます。そのモデルは同じトランザクション内で先に作成されます。これにより、ファクトリの定義で `commentable: Post::factory()` を指定すると、各コメントにそれぞれ専用の投稿を与えられます。

<!-- When a form names the parent, such as an image's owner picked from a list, take the type and key as fields and find the model with the enum's `find`. A `MorphType` field accepts only the enum's morph names, so any other type fails validation before the handler runs: -->
リストから選択した画像の所有者など、フォームで親を指定する場合は、型とキーをフィールドとして受け取り、列挙型の `find` でモデルを検索します。`MorphType` フィールドは列挙型のモーフ名のみを受け付けるため、それ以外の型はハンドラーが実行される前にバリデーションに失敗します:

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
そのモデルに該当するキーを持つ行がない場合、`find` は `None` を返します。

<a name="many-to-many-polymorphic-relationships"></a>
<!-- ### Many-to-many polymorphic relationships -->
### Many-to-many polymorphic relationships

<!-- Tags are a common use of a polymorphic many-to-many relationship. A post has many tags and a video has many tags, and each tag belongs to many posts and many videos. One `taggables` join table holds every link, with the tag's key and the type and key of the model it tags: -->
タグは、ポリモーフィックな多対多リレーションシップの一般的な用途です。投稿には複数のタグがあり、動画にも複数のタグがあり、各タグは複数の投稿と複数の動画に属します。1つの `taggables` 結合テーブルが、タグのキーと、タグ付けされるモデルの型およびキーを使って、すべての関連付けを保持します:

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
結合テーブルには `#[morph_to]` を保持するモデルがないため、代わりにその [join row](#reading-join-row-columns) がペアを保持します。タグ付け可能なモデルの `#[morph]` enum を宣言し、結合行にその enum の `MorphKey` フィールドを追加します。このフィールドは、自身の名前に基づく2つのカラムを読み取るため、`taggable` は `taggable_type` と `taggable_id` を読み取ります:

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
タグ付け可能な各モデルは、同じフィールドを指定して `#[morph_to_many]` を宣言します:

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
結合行のテーブルが結合テーブルとなり、タグのカラム名は関連モデル名に `_id` を付けたもの、つまり `tag_id` になります。別の名前を指定するには、`#[morph_to_many]` の `related_column`、または `#[morphed_by_many]` の `parent_column` を使います。タグは、モデルの型ごとに1つの `#[morphed_by_many]` リレーションシップを宣言します。タグの投稿と動画をまとめて保持するリレーションシップはありません。

<!-- These relationships work as [`#[belongs_to_many]`](#belongs-to-many) does, and read only the join rows that hold the model's morph name. `with`, `with_count`, `has`, `has_where`, `doesnt_have`, and `doesnt_have_where` take them. `post.tags()` returns the same writes, so `attach`, `detach`, `sync`, `toggle`, and `update_join_row` write the `taggable_type` column for you, and `sync` on a video never touches a post's tags: -->
これらのリレーションシップは [`#[belongs_to_many]`](#belongs-to-many) と同様に動作し、モデルの morph 名を保持する結合行だけを読み取ります。`with`、`with_count`、`has`、`has_where`、`doesnt_have`、`doesnt_have_where` は、これらを受け取ります。`post.tags()` は同じ書き込み操作を返すため、`attach`、`detach`、`sync`、`toggle`、`update_join_row` が `taggable_type` カラムへの書き込みを行い、動画に対する `sync` が投稿のタグに触れることはありません:

```rust
use laravel::model::create;

post.tags().sync([rust.id, laravel.id]).await?;
video.tags().attach(&rust).await?;

let tag = create!(post.tags() { name: "Tutorial" }).await?;
```

<!-- As with `#[belongs_to_many]`, the second type parameter is optional. `MorphToMany<Tag, Tagging>` holds each tag with its row in `join`, where `tag.join.taggable.morph()` and `tag.join.taggable.key()` read the pair. Without it, `MorphToMany<Tag>` holds the tags alone, and it still writes the join row's other columns, such as its timestamps, because the attribute names the join row. [`joined!`](#writing-join-row-columns) writes those columns. The relationship writes the pair itself, so `joined!` has no field for it. -->
`#[belongs_to_many]` と同様に、2つ目の型パラメータは省略可能です。`MorphToMany<Tag, Tagging>` は各タグとその行を `join` に保持し、`tag.join.taggable.morph()` と `tag.join.taggable.key()` がそのペアを読み取ります。省略すると、`MorphToMany<Tag>` はタグだけを保持しますが、属性が結合行を指定しているため、タイムスタンプなど、結合行のほかのカラムへの書き込みも引き続き行います。[`joined!`](#writing-join-row-columns) がそれらのカラムに書き込みます。リレーションシップ自体がペアを書き込むため、`joined!` にはそのためのフィールドがありません。

<a name="serializing-relationships"></a>
<!-- ## Serializing relationships -->
## Serializing relationships

<!-- When you serialize a model, a loaded relationship serializes under its field's name, and a `with_count` count under the field's name with `_count` added. `with_exists` adds `_exists`, and the other aggregates add the function and the column, such as `posts_sum_votes` and `posts_max_published_at`. An unloaded relationship is left out, so a page gets only what you loaded: -->
モデルをシリアライズすると、読み込み済みのリレーションシップはそのフィールド名でシリアライズされ、`with_count` の件数はフィールド名に `_count` を付けた名前でシリアライズされます。`with_exists` は `_exists` を追加し、ほかの集計では、`posts_sum_votes` や `posts_max_published_at` のように関数名とカラム名を追加します。読み込まれていないリレーションシップは除外されるため、ページが受け取るのは読み込んだものだけです:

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
読み込み済みのリレーションシップを含めずにモデルをシリアライズするには、`without_relations` を呼び出します。同じカラムを持ち、リレーションシップの読み込みも件数のカウントも行われていないコピーを返します:

```rust
// {"id":1,"name":"Taylor"}
let json = serde_json::to_string(&user.without_relations())?;
```

<!-- A related model with a [join row](#reading-join-row-columns) serializes as its fields with the row under `join`: -->
[join row](#reading-join-row-columns) を持つ関連モデルは、そのモデルのフィールドと、`join` の下に配置された行としてシリアライズされます。

```json
{"id":1,"name":"Taylor","roles":[{"id":2,"name":"admin","join":{"level":"owner","expires_at":null,"created_at":"2026-11-10T09:00:00Z","updated_at":"2026-11-10T09:00:00Z"}}]}
```

<!-- A loaded `#[morph_to]` relationship serializes as the model it holds, with no tag. The row's type column, such as `"commentable_type":"post"`, says which model it is: -->
読み込み済みの `#[morph_to]` リレーションシップは、タグなしで、保持しているモデルとしてシリアライズされます。`"commentable_type":"post"` などの行の型カラムが、どのモデルであるかを示します。

```json
{"id":4,"body":"Great video!","commentable_type":"clip","commentable_id":1,"commentable":{"id":1,"name":"Intro"}}
```

<!-- A join row's `MorphKey` field serializes as its type and key, such as `"taggable":{"type":"post","id":1}`. -->
結合行の `MorphKey` フィールドは、`"taggable":{"type":"post","id":1}` のように、その型とキーとしてシリアライズされます。

<!-- A `#[serde(rename_all = "camelCase")]` on the model renames these keys as it renames the columns, so a `blog_posts` relationship serializes as `blogPosts`, `blogPostsCount`, and `blogPostsSumVotes`. -->
モデルに指定された `#[serde(rename_all = "camelCase")]` は、カラムの名前を変更するのと同様にこれらのキーの名前も変更するため、`blog_posts` リレーションシップは `blogPosts`、`blogPostsCount`、`blogPostsSumVotes` としてシリアライズされます。
