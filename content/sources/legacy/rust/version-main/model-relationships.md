# Database: Model Relationships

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
## Introduction

Tables are often related to each other. A blog post belongs to the user who wrote it, and it has many comments. Relationships let you declare these connections on your [models](models.md) once, then load, filter, and create the related models without writing those queries yourself.

A relationship is a field of a model, marked with an attribute such as `#[has_many]`. This `Post` belongs to a user and has many comments:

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

Declaring `comments` gives you three ways to name it, and each one does a different job:

| You write | It is |
| --- | --- |
| `post.comments` | The comments that a query loaded. Reading them runs no query |
| `post.comments()` | A query of this post's comments |
| `Post::comments` | The relationship itself, which you pass to `with`, `has`, and `with_count`, and whose `count()` filters by the number of comments |

This handler uses all three. It loads the post with its user and comments, then counts the approved comments with a query of its own:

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

Reading a relationship field never runs a query. Every query has an `.await`, so you can always see where one runs.

<a name="declaring-relationships"></a>
## Declaring relationships

Mark a field with a relationship attribute, and give it the matching type:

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

A relationship field isn't a column. A query returns each model with its relationships unloaded, until you ask for them with [eager loading](#eager-loading).

<a name="belongs-to"></a>
### Belongs to

A `#[belongs_to]` relationship reads a foreign key column of this model. By default, the foreign key is the field's name followed by `_id`, and it holds the related model's key, so `user` reads `user_id`:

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

Declare `BelongsTo<Option<User>>` for a nullable foreign key, as `editor` does, and whenever the related row may be missing. Loading a `BelongsTo<User>` fails when no user has the key.

When your columns don't follow the convention, name them. `foreign_key` is this model's column, and `owner_key` is the related model's column that it matches. This `author` reads the post's `author_email` column, which holds a user's `email` instead of their key:

```rust
#[belongs_to(foreign_key = "author_email", owner_key = "email")]
pub author: BelongsTo<User>,
```

<a name="has-one-and-has-many"></a>
### Has one and has many

A `#[has_many]` relationship is the other side of a `#[belongs_to]`. A user has many posts, and each post's `user_id` column holds the user's key. By default, the foreign key is this model's name in snake case followed by `_id`, such as `user_id` for `User` and `blog_post_id` for `BlogPost`. To give the skeleton's `User` its posts, add a field:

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

A `#[has_one]` relationship works the same way, for a model with at most one row per user, such as a `Profile` with a `user_id` column. Loading a `HasOne<Profile>` fails when the user has no profile, so declare `HasOne<Option<Profile>>` when a profile may be missing:

```rust
#[has_one]
pub profile: HasOne<Option<Profile>>,
```

When the related model's column has another name, or holds something other than this model's key, name them with `foreign_key` and `local_key`. These are the posts whose `author_email` column holds the user's `email`:

```rust
#[has_many(foreign_key = "author_email", local_key = "email")]
pub authored_posts: HasMany<Post>,
```

<a name="belongs-to-many"></a>
### Belongs to many

Some relationships go both ways. A post has many tags, and each tag is on many posts. A `#[belongs_to_many]` relationship links two models like these through a join table, where each row holds one key of each model:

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

The relationship expects these names for the join table and its columns:

| Option | Default | For `Post` and `Tag` |
| --- | --- | --- |
| `table` | Both models' names in snake case, in alphabetical order, joined by `_` | `post_tag` |
| `parent_column` | This model's name in snake case, followed by `_id` | `post_id` |
| `related_column` | The related model's name in snake case, followed by `_id` | `tag_id` |

Create the join table in a [migration](migrations.md). Give its two key columns a unique index, so a post can't get the same tag twice:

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

To use other names, pass the options:

```rust
#[belongs_to_many(table = "role_user", parent_column = "member_id", related_column = "role_id")]
pub roles: BelongsToMany<Role>,
```

<a name="has-one-of-many"></a>
### Has one of many

Sometimes a model has many related models, but you often need only one of them, such as a user's latest order. Declare a `#[has_one]` with `latest_of_many`, next to the `#[has_many]`:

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

`latest_order` holds the order with the largest key, and `oldest_of_many` picks the smallest. Declare the field `HasOne<Option<Order>>`, unless every user has an order. To pick by another column, name it. These pick the most recently placed order and the most expensive one:

```rust
#[has_one(latest_of_many = Order::placed_at)]
pub latest_order: HasOne<Option<Order>>,
#[has_one(of_many(Order::price, max))]
pub largest_order: HasOne<Option<Order>>,
```

`of_many` takes `max` or `min`. When two orders share the largest price, the one with the larger key wins, and orders whose column is `NULL` are never picked. `#[morph_one]` and `#[has_one_through]` take the same options, as in `#[morph_one(Image::imageable, latest_of_many)]`.

A relationship that picks one of many works like any `#[has_one]`. You may load it with `with`, count it with `with_count`, and filter by it with `has_where`. A condition applies to the order the relationship picked, so this finds the users whose latest order is still pending, not the users with any pending order:

```rust
use crate::models::{Order, User};

let waiting = User::query()
    .has_where(User::latest_order, Order::status.eq("pending"))
    .with(User::latest_order)
    .get()
    .await?;
```

The same goes for [constrained eager loads](#constraining-eager-loads). `User::latest_order.query(|orders| orders.filter(..))` loads the latest order only when it meets the filter. To declare the latest order that meets a condition, such as the latest paid order, give the relationship a [`filter`](#filtered-relationships), which applies before the pick.

<a name="filtered-relationships"></a>
### Filtered relationships

Some relationships hold only some of the related rows, such as a user's published posts or the roles a user administers. Give the relationship a `filter`, a condition that every related row meets, and declare it next to the relationship that holds them all:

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

`published_posts` works like any `#[has_many]`. `user.published_posts()` queries only the published posts, and `with`, `with_count`, `has`, `has_where`, and `doesnt_have_where` read only them. This lists the users who have published a post, with their published posts:

```rust
use crate::models::User;

let authors = User::query()
    .has(User::published_posts)
    .with(User::published_posts)
    .get()
    .await?;
```

The filter is a condition built from typed columns, as a query's `filter` takes, so the compiler checks each column's name and the type of its value. Join conditions with `&`, or call a [scope](models.md#scopes), as in `filter = Post::published()`. Every relationship attribute takes `filter`, except `#[morph_to]`.

A `#[belongs_to_many]` filter may name the columns of its [join row](#reading-join-row-columns). These are the roles whose `role_user` row holds the level `admin`:

```rust
#[belongs_to_many(filter = Membership::level.eq("admin"))]
pub admin_roles: BelongsToMany<Role, Membership>,
```

Creating through a filtered relationship sets the columns that the filter compares with `eq`, so the new row belongs to the relationship. `create!(post.approved_comments() { body: "Thanks!" })` sets `approved` to `true`, even when the literal sets it too, and `user.admin_roles().attach(&role)` inserts a join row whose `level` is `admin`. Other comparisons set nothing, so a post created through `published_posts` is a draft until you set its `published_at`.

The writes of a filtered `#[belongs_to_many]`, `detach`, `sync`, `toggle`, and `update_join_row`, touch only the join rows of the roles that meet the filter, so `user.admin_roles().sync(&input.role_ids)` leaves the user's other roles alone. A user has one `role_user` row per role, so attaching a role the user already holds at another level fails on the table's unique index. Change that row's level with `user.roles().update_join_row(..)` instead.

The filter applies wherever the relationship does. `#[has_one(latest_of_many, filter = !Post::published_at.is_null())]` holds the latest published post, a [through relationship](#has-many-through) such as `#[has_many_through(User::published_posts, Post::comments)]` reads only the comments on published posts, and a [nested route binding](models.md#nested-models) scoped through a filtered relationship binds only a row that meets the filter.

<a name="has-many-through"></a>
### Has one through and has many through

A through relationship reaches distant rows through an intermediate model. Say a project has many environments, and each environment has many deployments. A project has no column that deployments refer to, but its deployments are the deployments of its environments:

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

`#[has_many_through]` names two relationships: this model's relationship to the intermediate model, then the intermediate model's relationship to the related model. Each may be a `#[has_one]`, `#[has_many]`, `#[morph_one]`, or `#[morph_many]` that doesn't [pick one of many](#has-one-of-many) rows, and the keys and columns come from them, so a through relationship takes no key or column options. It does take [`filter`](#filtered-relationships), and `#[has_one_through]` takes the options that pick one of many rows. When the second relationship isn't a relationship of the first one's model, or isn't one of those, the attribute fails to compile.

`#[has_one_through]` works the same way when there's at most one related row, such as a mechanic's car's owner, where a mechanic has one car and a car has one owner:

```rust
#[has_one]
pub car: HasOne<Option<Car>>,
#[has_one_through(Mechanic::car, Car::owner)]
pub car_owner: HasOneThrough<Option<Owner>>,
```

To pick one of many rows through the intermediate model, such as a project's latest deployment in any environment, give `#[has_one_through]` the [option](#has-one-of-many) itself, as in `#[has_one_through(Project::environments, Environment::deployments, latest_of_many)]`. Naming an environment's own `latest_deployment` as the second relationship doesn't compile.

A through relationship reads like a `#[has_many]` or `#[has_one]`: `project.deployments` holds the loaded deployments, `project.deployments()` queries them, and `Project::deployments` works with `with`, `has`, and `with_count`. The query joins the intermediate table, so you may filter by its columns. These are the project's production deployments:

```rust
let deployments = project.deployments().filter(Environment::name.eq("production")).get().await?;
```

A through relationship only reads, since it can't choose which environment a new deployment belongs to. To create a deployment, create it through its environment, as in `create!(environment.deployments() { .. })`. A create through `project.deployments()` fails before it inserts anything, with an error that names `Environment::deployments`.

<a name="querying-related-models"></a>
## Querying related models

The relationship method returns a query of the related rows. `user.posts()` is a `db::Builder<Post>` that already keeps only this user's posts, so every [query builder](queries.md) clause works on it. This handler lists the signed-in user's drafts, newest first:

```rust
use laravel::auth::Authenticated;

use crate::models::{Post, User};

pub async fn drafts(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<Vec<Post>>> {
    let drafts = user.posts().filter(Post::published_at.is_null()).order_by(Post::created_at.desc()).get().await?;

    Ok(Json(drafts))
}
```

Counting and deleting work the same way:

```rust
let count = user.posts().count().await?;

user.posts().filter(Post::votes.lt(-10)).delete().await?;
```

A condition you add with `|` still matches only this user's posts, so `user.posts().filter(Post::votes.gt(100) | Post::title.eq("Hello"))` never returns another user's post.

For a `#[belongs_to_many]` relationship, the method returns a `model::ManyToMany`, which also [writes join rows](#attaching-and-syncing-join-rows). `post.tags().get()` and `post.tags().count()` work on it directly. To add clauses, call `query()` first:

```rust
let post = Post::find_or_fail(1).await?;

let tags = post.tags().query().order_by(Tag::name).get().await?;
```

<a name="filtering-by-related-rows"></a>
## Filtering by related rows

You may want only the models that have related rows, such as the users who have written a post. Pass the relationship to `has`:

```rust
use crate::models::{Post, User};

let authors = User::query().has(User::posts).get().await?;
let popular = User::query().has_where(User::posts, Post::votes.gt(10)).get().await?;
let lurkers = User::query().doesnt_have(User::posts).get().await?;
let unrecognized = User::query().doesnt_have_where(User::posts, Post::votes.gt(10)).get().await?;
```

| Method | Keeps the models that have |
| --- | --- |
| `has(User::posts)` | At least one post |
| `has_where(User::posts, condition)` | At least one post that meets `condition` |
| `doesnt_have(User::posts)` | No posts |
| `doesnt_have_where(User::posts, condition)` | No post that meets `condition`, which includes having no posts |

`User::posts.exists()` is the condition that `has` adds. It's a `db::Condition`, so you may combine it with `|`, `&`, and `!`, or nest it in `has_where`. These find the users who have a post or a `@laravel.com` address, and the users who have a post with comments:

```rust
let users = User::query().filter(User::posts.exists() | User::email.ends_with("@laravel.com")).get().await?;
let commented = User::query().has_where(User::posts, Post::comments.exists()).get().await?;
```

`exists_where` is the condition that `has_where` adds, and you may combine it the same way. This finds the users who have a post with more than 10 votes or a `@laravel.com` address:

```rust
let users = User::query()
    .filter(User::posts.exists_where(Post::votes.gt(10)) | User::email.ends_with("@laravel.com"))
    .get()
    .await?;
```

<a name="filtering-by-the-number-of-related-rows"></a>
### Filtering by the number of related rows

Sometimes one related row isn't enough, such as when a leaderboard lists only the users who have written three or more posts. `User::posts.count()` is the number of a user's posts, and you compare it with a number to get a condition:

```rust
use crate::models::{Post, User};

let prolific = User::query().filter(User::posts.count().ge(3)).get().await?;
```

To count only some of the rows, pass a condition to `count_where`. This finds the users with at least three posts that have more than 10 votes:

```rust
let popular = User::query()
    .filter(User::posts.count_where(Post::votes.gt(10)).ge(3))
    .get()
    .await?;
```

The comparison is a condition like any other, so it combines with `|` and nests in `has_where`. These find the users with exactly one post or a `@laravel.com` address, and the users who have a post with five or more comments:

```rust
let users = User::query().filter(User::posts.count().eq(1) | User::email.ends_with("@laravel.com")).get().await?;
let discussed = User::query().has_where(User::posts, Post::comments.count().ge(5)).get().await?;
```

The count also orders a query. This lists the users with the most posts first:

```rust
let busiest = User::query().order_by(User::posts.count().desc()).limit(10).get().await?;
```

The count takes `eq`, `ne`, `lt`, `le`, `gt`, `ge`, and `between`, each with a whole number.

<a name="eager-loading"></a>
## Eager loading

Say you list 25 posts with each author's name. If you queried each post's author in the loop, you'd run 26 queries: one for the posts and one for each author. Eager loading needs two. `with` loads a relationship into every model a query returns:

```rust
use crate::models::Post;

let posts = Post::query().with(Post::user).get().await?;

for post in &posts {
    println!("{} by {}", post.title, post.user.name);
}
```

The query of posts runs first. Then one query loads the users of all those posts, and puts each user in its post's `user` field. To load several relationships, pass them as a tuple, such as `.with((Post::user, Post::comments))`. Each relationship runs its own query.

<a name="nested-eager-loading"></a>
### Nested eager loading

To load the relationships of the related models, call `with` on the relationship. This loads each user's posts, and each post's comments and tags:

```rust
use crate::models::{Post, User};

let users = User::query()
    .with(User::posts.with((Post::comments, Post::tags)))
    .get()
    .await?;
```

<a name="constraining-eager-loads"></a>
### Constraining eager loads

To load only some related models, pass a closure to the relationship's `query`. The closure adds clauses to the query that loads them. This loads each user's three newest published posts:

```rust
use crate::models::{Post, User};

let users = User::query()
    .with(User::posts.query(|posts| {
        posts.filter(!Post::published_at.is_null()).order_by(Post::published_at.desc()).limit(3)
    }))
    .get()
    .await?;
```

A `limit` or `offset` applies to each user's posts, not to all the posts together, so every user gets their own three. Give a limited load an `order_by`, so you choose which posts each user gets.

`with` and `query` chain in either order, so `User::posts.with(Post::comments).query(|posts| posts.limit(3))` loads the comments of each user's three posts.

<a name="counting-related-rows"></a>
### Counting related rows

To show how many comments each post has without loading them, use `with_count`, then read the number with the relationship field's `count()`:

```rust
use crate::models::Post;

let posts = Post::query().with_count(Post::comments).get().await?;

for post in &posts {
    println!("{} has {} comments", post.title, post.comments.count());
}
```

To count only some rows, pass a constrained relationship. This counts each post's approved comments:

```rust
use crate::models::{Comment, Post};

let posts = Post::query()
    .with_count(Post::comments.query(|comments| comments.filter(Comment::approved.eq(true))))
    .get()
    .await?;
```

<a name="other-aggregate-functions"></a>
### Sums, extremes, averages, and existence

Besides counting, you may add up, average, or pick the largest or smallest value of a related model's column, without loading the related models. A list of authors may show each author's total votes across their posts, and when they last published. Pass the relationship and the related model's column to `with_sum`, `with_max`, `with_min`, or `with_avg`, then read the value back with the method of the same name on the relationship field:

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

The column's type decides what each value reads as:

| Method | Columns | Reads as |
| --- | --- | --- |
| `sum(column)` | Numbers | An `i64` for integers, an `f64` for floats, and a `Decimal` for decimals, which is 0 when no row has a value |
| `avg(column)` | Numbers | `Option<f64>` |
| `max(column)`, `min(column)` | Numbers, text, dates, and times | `Option` of the column's type, without its own `Option` |

`with_exists` checks whether each model has any related rows, and the field's `exists()` returns the answer. Like `with_count`, it takes a tuple of relationships:

```rust
let users = User::query().with_exists((User::posts, User::profile)).get().await?;

let writers = users.iter().filter(|user| user.posts.exists()).count();
```

A constrained relationship works with each of these, as it does with `with_count`. The column may also be a [join-row column](#reading-join-row-columns), such as `with_max(User::roles, Membership::expires_at)`. A model can hold several values of one relationship at once, so `with_count(User::posts)` and `with_sum(User::posts, Post::votes)` both fill `user.posts`.

A model query has no `select` or `add_select`, because a model reads only its own columns. When a page needs other values from the database, these methods cover the common cases. For anything else, query with [`db::table`](queries.md#retrieving-rows) and map the rows into a struct that derives `db::FromRow`.

<a name="loading-into-models-you-already-have"></a>
### Loading into models you already have

When you already have a model, such as one from [route model binding](models.md#route-model-binding), `load` loads its relationships. It also works on a `Vec` or slice of models, and takes what `with` takes, including a tuple:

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

`load` runs its query every time, and replaces what a model already holds. When some of your models may already hold a relationship, use `load_missing` instead. Say a helper renders posts with their authors, and some of its callers loaded the authors with `with`. `load_missing` loads the authors only into the posts that don't hold them yet, and runs no query when every post holds its author:

```rust
use laravel::inertia::{self, props};

use crate::models::Post;

pub async fn render_feed(mut posts: Vec<Post>) -> laravel::Result<inertia::Response> {
    posts.load_missing(Post::user).await?;

    inertia::render("Posts/Feed", props! { posts })
}
```

A nested relationship loads the same way at each level. This loads the posts of the users that don't hold them yet, then the comments of every post that doesn't hold them yet, including the posts the users already held:

```rust
users.load_missing(User::posts.with(Post::comments)).await?;
```

`load_count` counts a relationship's rows for models you already have, as `with_count` does in a query. `load_exists`, `load_sum`, `load_max`, `load_min`, and `load_avg` work the same way, and each also works on a `Vec` of models. This handler shows a user from route model binding with their number of posts and the posts' total votes:

```rust
use laravel::inertia::{self, props};

use crate::models::{Post, User};

pub async fn show(mut user: User) -> laravel::Result<inertia::Response> {
    user.load_count(User::posts).await?;
    user.load_sum(User::posts, Post::votes).await?;

    inertia::render("Users/Show", props! { user })
}
```

The same methods work on a relationship you've loaded, so you may count each post's comments after loading a user's posts:

```rust
user.load(User::posts).await?;
user.posts.load_count(Post::comments).await?;
```

A model that holds only a relationship's count from [`with_count`](#counting-related-rows) doesn't hold the relationship, so `load_missing` loads it. A constrained relationship's clauses apply only to the models that `load_missing` loads into. A model that already holds the relationship keeps it as it is, even when another query loaded it. To replace it, use `load`.

<a name="reading-loaded-relationships"></a>
### Reading loaded relationships

A loaded relationship field reads like its value. A `BelongsTo<User>` reads like a `User`, and a `HasMany<Comment>` like a slice of comments:

```rust
let post = Post::query().with((Post::user, Post::comments)).find_or_fail(1).await?;

let author = &post.user.name;
let count = post.comments.len();

for comment in &post.comments {
    // ...
}
```

Reading a relationship that the query didn't load panics. The message names the call to add:

```text
Post::comments isn't loaded; add `.with(Post::comments)` to the query
```

When loading depends on a condition, use the methods that don't panic:

| Method | Returns |
| --- | --- |
| `is_loaded()` | Whether a query loaded the relationship |
| `try_loaded()` | `Some` of the loaded value, or `None` |
| `count()` | The number from [`with_count`](#counting-related-rows). On `HasMany` and `BelongsToMany`, without `with_count`, the number of loaded models |
| `exists()` | Whether a related row exists, from `with_exists`, `with_count`, or the loaded models |
| `sum(column)`, `max(column)`, `min(column)`, `avg(column)` | The value from [`with_sum` and its relatives](#other-aggregate-functions) |

Reading a value the query didn't compute panics too, and names the call to add, such as `` add `.with_max(User::posts, Post::votes)` to the query ``.

<a name="creating-related-models"></a>
## Creating and updating related models

To add a comment to a post, pass the post's `comments()` query to `create!`, followed by the comment's fields. The create sets the comment's `post_id` to the post's key:

```rust
use laravel::auth::Authenticated;
use laravel::model::create;

use crate::models::{Post, User};

pub async fn store(post: Post, Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    create!(post.comments() { body: "First!", user: &user }).await?;

    Ok(Redirect::back())
}
```

Creating through a relationship also works with a [fill struct](models.md#fill-structs), as in `create!(post.comments() { ..input })`, and with a list:

```rust
let comments = create!([
    post.comments() { body: "One", user: &user },
    post.comments() { body: "Two", user: &user },
])
.await?;
```

Through a `#[belongs_to_many]` relationship, the create inserts the tag and the join row that links it to the post:

```rust
let tag = create!(post.tags() { name: "Rust" }).await?;
```

To build the create in steps, `post.comments().create()` returns the comment's create builder with the foreign key set. `create_many` takes a list of creates or fill structs, and inserts them in one transaction:

```rust
let comment = post.comments().create().body("Nice post!").user(&user).await?;
let tags = post.tags().create_many([Tag::create().name("Rust"), Tag::create().name("Laravel")]).await?;
```

To create a model with its related models in one call, such as a user with their first post, see [creating related models together](models.md#creating-related-models-together).

To change which model a `#[belongs_to]` relationship refers to, such as to move a post to another author, update the relationship's field with the model:

```rust
use laravel::model::update;

update!(post { user: &user }).await?;
```

The update sets `user_id` to the user's key, and puts the user in `post.user`, so you can read `post.user` without loading it.

<a name="attaching-and-syncing-join-rows"></a>
## Attaching and syncing join rows

A `#[belongs_to_many]` method also writes the join table. When a user saves a post with the tags they picked, `sync` links exactly those tags:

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

| Method | What it does |
| --- | --- |
| `attach(tags)` | Inserts a join row for each tag |
| `detach(tags)` | Deletes the join rows of the tags, and returns how many it deleted |
| `sync(tags)` | Links exactly `tags`. It attaches the tags that aren't linked, and detaches the linked tags that aren't in `tags` |
| `toggle(tags)` | Detaches the linked tags of `tags`, and attaches the others |
| `update_join_row(tag, values)` | Sets `values` on the join row of `tag`, such as a `pinned` column of `post_tag` |

Each method takes a model or its key, by value or by reference, alone or in an array, `Vec`, or slice:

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

To set columns of the join rows as you link them, pass a pair of the models and their values. `attach` and `toggle` set the values on the rows they insert, and `sync` sets them on every row it keeps, too:

```rust
post.tags().attach((&rust, db::values! { pinned: true })).await?;
post.tags().sync([(&release, db::values! { pinned: true }), (&rust, db::values! { pinned: false })]).await?;
```

To read these columns back with the tags, and to have the compiler check their names and types, describe them in a [join row](#reading-join-row-columns).

`sync` and `toggle` return a `model::SyncChanges`, with the keys they `attached` and `detached`, and the keys whose values `sync` `updated`:

```rust
let changes = post.tags().sync([2, 3]).await?;

if !changes.attached.is_empty() {
    // Tell the followers of the new tags...
}
```

<a name="reading-join-row-columns"></a>
## Reading join-row columns

A join table often holds more than the two keys. A user's role may expire, so `role_user` has an `expires_at` column next to `user_id` and `role_id`, and the admin page shows each role with its expiry. To read these columns with the related models, describe them in a struct marked `#[join_row]`, with a field per column:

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

The struct lists only the columns you use. By default, its table is the struct's name in snake case, so a `RoleUser` struct reads `role_user`. A struct with a name of its own, such as `Membership`, names its table with `#[join_row(table = "..")]`. A field's type is its cast, as on a model, and `#[column("..")]` and `#[default]` work as they do on a model's fields. Like `#[model]`, `#[join_row]` derives `Clone`, `Debug`, and `Serialize`, so a user's roles serialize with their rows under `join`. As with a model's timestamps, a `created_at` field gets the current time when a write inserts the join row, and an `updated_at` field gets it whenever a write inserts or changes the row.

Then name the struct as the relationship field's second type parameter, on both sides of the relationship:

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

The relationship takes its table from the join row.

Eager loading reads the join row of each related model. Each item of `user.roles` is a `model::Joined<Role, Membership>`, which reads like a `Role` and holds its row in `join`:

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

A role's methods work through it, and a `&Joined<Role, Membership>` passes where a function takes a `&Role`. The writes of `user.roles()` take a loaded role as they take a `Role`, so `user.roles().detach(&user.roles[0])` unlinks that role.

To query one user's roles with their join rows without loading them into the user, such as to show them a page at a time, call `joined` on the relationship. Add clauses with `query`, then call `get`, `first`, `paginate`, `simple_paginate`, or `cursor`:

```rust
let roles = user
    .roles()
    .joined()
    .query(|roles| roles.order_by(Membership::created_at.desc()))
    .paginate(15)
    .await?;
```

`find` and `find_or_fail` read one related model with its row, by the model's key. `find` returns `None` when the user isn't linked to the role:

```rust
let expires_at = user
    .roles()
    .joined()
    .find(2)
    .await?
    .and_then(|role| role.join.expires_at);
```

`user.roles().get()` still returns plain roles.

<a name="filtering-by-join-row-columns"></a>
### Filtering and ordering by join-row columns

`#[join_row]` gives the struct a typed column per field, such as `Membership::expires_at`. It works in every query that already joins the join table: the relationship's own query, the clauses of an eager load, `has_where`, `doesnt_have_where`, and `with_count`. A scope on the join row names a filter you use often, and a method on the join row checks one row you've loaded:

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

After `user.load(User::roles)`, as in the `show` handler above, `is_current` picks out the expired roles:

```rust
let expired: Vec<&str> = user
    .roles
    .iter()
    .filter(|role| !role.join.is_current())
    .map(|role| role.name.as_str())
    .collect();
```

To check one user's role without loading their roles, such as in a policy, filter the relationship's query:

```rust
let is_admin = user
    .roles()
    .query()
    .filter(Role::name.eq("admin") & Membership::current())
    .exists()
    .await?;
```

`latest`, `oldest`, `pluck`, and `value` take join-row columns too:

```rust
let newest: Vec<String> = user
    .roles()
    .query()
    .latest(Membership::created_at)
    .pluck(Role::name)
    .await?;
```

<a name="writing-join-row-columns"></a>
### Writing join-row columns

To set a join row's columns in `attach`, `sync`, `toggle`, and `update_join_row`, pair the related model with `joined!`, followed by the join row's name and its columns. The compiler checks each column's name and the type of its value. As in a struct literal, a variable with the column's name may stand alone, as `level` does here:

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

`sync` takes a list of pairs, one per role, and `update_join_row` takes the role and its values:

```rust
user.roles()
    .sync([
        (1, joined!(Membership { level: "owner", expires_at: None })),
        (2, joined!(Membership { level: "member", expires_at: laravel::now().plus(7.days()) })),
    ])
    .await?;

user.roles().update_join_row(&role, joined!(Membership { expires_at: None })).await?;
```

An edit form that sends only the fields that changed, such as a `PATCH` request, needs a [fill struct](models.md#fill-structs) for the join row, with [`Sometimes`](models.md#updating-only-the-fields-a-request-sends) fields. Put `..input` at the end of `joined!`, and a field the request leaves out keeps its column:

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

When your code decides which columns to set, build the values in steps. `Membership::values()` returns a builder with a setter for each column, and `.fill(input)` is the builder's `..input`. The writes take the builder as they take `joined!`:

```rust
let mut values = Membership::values().fill(input);

if role.name == "admin" {
    values = values.expires_at(laravel::now().plus(30.days()));
}

user.roles().update_join_row(&role, values).await?;
```

To create a role and link it with its join row's columns, create the role, then attach it, in a [transaction](database.md#transactions):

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
## Polymorphic relationships

Sometimes one kind of model belongs to more than one kind of parent. Say your application lets users comment on both blog posts and videos. Rather than a `comments` table for each, a polymorphic relationship keeps every comment in one table, and each row says which kind of model it belongs to and which one.

The `comments` table holds a type column and a key column for the parent. The schema builder's `morphs` adds both, with an index on the pair:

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

`morphs("commentable")` adds `commentable_type`, a string, and `commentable_id`, a big integer. Use `uuid_morphs` or `ulid_morphs` when the parents have UUID or ULID keys, and the `nullable_` forms when a row may belong to nothing.

<a name="declaring-polymorphic-relationships"></a>
### Declaring polymorphic relationships

First, list the models a comment may belong to as an enum, and mark it `#[morph]`. Each variant holds one model:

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

A `#[morph_to]` field reads the two columns named after it, so `commentable` reads `commentable_type` and `commentable_id`. When those columns are nullable, make both fields `Option`s and declare the relationship `MorphTo<Option<Commentable>>`.

The type column stores each model's morph name. A model's morph name is its struct's name in snake case, so `Post` stores `post` and `BlogPost` stores `blog_post`. To store another name, such as one that rows already hold, give it with `#[model(morph = "..")]`:

```rust
#[model(morph = "clip")]
pub struct Video {
    // ...
}
```

The enum is the complete list. `MorphType<Commentable>` reads only `post` and `clip`, so a query that reads a comment with any other type fails, and a write can only store the name of a model the enum lists. Each of the enum's models needs the same key type, and two of them can't share a morph name. Renaming a struct changes its morph name, so a model that rows already refer to keeps its old name with `#[model(morph = "..")]`.

Then declare the other side on each parent. `#[morph_many]` names the `#[morph_to]` relationship that points back, so a typo, or a parent the enum doesn't list, fails to compile:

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

`#[morph_one]` works the same way for a parent with at most one related row, such as a post's cover image. Both read like `#[has_many]` and `#[has_one]`: `post.comments` holds the loaded comments, `post.comments()` queries them, and `Post::comments` works with `with`, `has`, and `with_count`. They read only the rows whose type column holds the parent's morph name, so a video's comments never show up under the post with the same key. `local_key` names another column of the parent, as `#[has_many]` does, and `#[morph_one]` takes [`latest_of_many`](#has-one-of-many) and the other options that pick one of many rows.

<a name="loading-polymorphic-relationships"></a>
### Loading polymorphic relationships

Load a `#[morph_to]` relationship with `with`, like any other. The field derefs to the enum, so match on it to reach the model:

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

Loading `MorphTo<Commentable>` fails when a comment refers to a row that's gone. Declare `MorphTo<Option<Commentable>>` if that can happen.

Each model in the enum has relationships of its own. To load them, name them with `morph_with`, once for each model whose relationships you need. A relationship of a model that the enum doesn't list fails to compile:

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

`query::<Post>(..)` adds clauses to one model's query, as `query` does for other relationships, such as `Comment::commentable.query::<Post>(|posts| posts.with(Post::user))`. `load` and `load_missing` take the same values, and `comment.commentable().first()` reads one comment's parent without loading it into the field. A `#[morph_to]` relationship refers to one row, so passing one to `with_count` fails to compile. Filter with `has` instead.

<a name="filtering-polymorphic-relationships"></a>
### Filtering by the model a relationship refers to

`has(Comment::commentable)` keeps the comments whose parent exists, and `doesnt_have` keeps the rest. To filter by the parent's columns, narrow the relationship to one model with `of`. That model's columns are the only ones the condition can name:

```rust
let about_rust = Comment::query()
    .has_where(Comment::commentable.of::<Post>(), Post::title.contains("Rust"))
    .get()
    .await?;
```

`doesnt_have(Comment::commentable.of::<Post>())` keeps the comments on a post that's gone. It skips the comments on videos. `doesnt_have_where(Comment::commentable.of::<Post>(), Post::title.contains("Rust"))` also keeps the comments on posts whose title doesn't mention Rust.

To match on several models, combine conditions with `|`. `exists_where` is the condition form of `has_where`:

```rust
let about_rust = Comment::query()
    .filter(
        Comment::commentable.of::<Post>().exists_where(Post::title.contains("Rust"))
            | Comment::commentable.of::<Video>().exists_where(Video::name.contains("Rust")),
    )
    .get()
    .await?;
```

To find the comments of one model you already have, filter with `is`. It compares both columns, so it never matches a comment on a video that shares the post's key:

```rust
let comments = Comment::query().filter(Comment::commentable.is(&post)).get().await?;
```

On the parent's side, `post.comments()` gives the same rows. To filter by type without a model, compare the type column with `MorphType::of`, as in `Comment::commentable_type.eq(MorphType::of::<Video>())`.

<a name="writing-polymorphic-relationships"></a>
### Writing polymorphic relationships

Creating a comment through its parent's relationship sets both columns:

```rust
use laravel::model::create;

let comment = create!(post.comments() { body: "Great post!" }).await?;
```

To set the parent directly, give the `#[morph_to]` field a reference to any model the enum lists. The same works in `update!`, to move a comment to another parent:

```rust
use laravel::model::{create, update};

let mut comment = create!(Comment { body: "Great video!", commentable: &video }).await?;

update!(comment { commentable: &post }).await?;
```

The field then holds the parent you passed, so reading `comment.commentable` runs no query.

A post created with its comments works the same way as a `#[has_many]`. The post holds the comments, and each comment holds the post in `commentable`:

```rust
let post = create!(Post {
    title: "Hello",
    user: &user,
    comments: [Comment { body: "First!" }, Comment { body: "Second!" }],
})
.await?;
```

The post in each comment's `commentable` doesn't hold its own relationships, so `post.comments` isn't loaded inside it. A [factory's `has`](factories.md#has-one-and-has-many) fills `commentable` too. A comment from `post.comments().create()` holds only the columns, so `with(Comment::commentable)` or `load` reads its parent.

The field also takes a create builder or a [factory](factories.md#parents-in-a-definition) of one of the enum's models, which is created first, in the same transaction. A factory's definition can then give each comment a post of its own, with `commentable: Post::factory()`.

When a form names the parent, such as an image's owner picked from a list, take the type and key as fields and find the model with the enum's `find`. A `MorphType` field accepts only the enum's morph names, so any other type fails validation before the handler runs:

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

`find` returns `None` when no row of that model has the key.

<a name="many-to-many-polymorphic-relationships"></a>
### Many-to-many polymorphic relationships

Tags are a common use of a polymorphic many-to-many relationship. A post has many tags and a video has many tags, and each tag belongs to many posts and many videos. One `taggables` join table holds every link, with the tag's key and the type and key of the model it tags:

```rust
tx.schema()
    .create("taggables", |table| {
        table.foreign_id("tag_id");
        table.morphs("taggable");
        table.timestamps();
    })
    .await?;
```

A join table has no model to hold a `#[morph_to]`, so its [join row](#reading-join-row-columns) holds the pair instead. Declare a `#[morph]` enum of the models that can be tagged, and give the join row a `MorphKey` field of it. The field reads the two columns named after it, so `taggable` reads `taggable_type` and `taggable_id`:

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

Each model that can be tagged declares `#[morph_to_many]`, naming the same field:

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

The join row's table is the join table, and the tag's column is the related model's name followed by `_id`, so `tag_id`. Name another with `related_column` on `#[morph_to_many]`, or `parent_column` on `#[morphed_by_many]`. A tag declares one `#[morphed_by_many]` relationship per model type. There's no relationship that holds a tag's posts and videos together.

These relationships work as [`#[belongs_to_many]`](#belongs-to-many) does, and read only the join rows that hold the model's morph name. `with`, `with_count`, `has`, `has_where`, `doesnt_have`, and `doesnt_have_where` take them. `post.tags()` returns the same writes, so `attach`, `detach`, `sync`, `toggle`, and `update_join_row` write the `taggable_type` column for you, and `sync` on a video never touches a post's tags:

```rust
use laravel::model::create;

post.tags().sync([rust.id, laravel.id]).await?;
video.tags().attach(&rust).await?;

let tag = create!(post.tags() { name: "Tutorial" }).await?;
```

As with `#[belongs_to_many]`, the second type parameter is optional. `MorphToMany<Tag, Tagging>` holds each tag with its row in `join`, where `tag.join.taggable.morph()` and `tag.join.taggable.key()` read the pair. Without it, `MorphToMany<Tag>` holds the tags alone, and it still writes the join row's other columns, such as its timestamps, because the attribute names the join row. [`joined!`](#writing-join-row-columns) writes those columns. The relationship writes the pair itself, so `joined!` has no field for it.

<a name="serializing-relationships"></a>
## Serializing relationships

When you serialize a model, a loaded relationship serializes under its field's name, and a `with_count` count under the field's name with `_count` added. `with_exists` adds `_exists`, and the other aggregates add the function and the column, such as `posts_sum_votes` and `posts_max_published_at`. An unloaded relationship is left out, so a page gets only what you loaded:

```rust
let user = User::query()
    .with(User::posts)
    .with_count(User::posts)
    .find_or_fail(1)
    .await?;

// {"id":1,"name":"Taylor","posts":[{"id":1,"user_id":1,"title":"Hello"}],"posts_count":1}
let json = serde_json::to_string(&user)?;
```

To serialize a model without the relationships it has loaded, call `without_relations`. It returns a copy with the same columns, and no relationships loaded or counted:

```rust
// {"id":1,"name":"Taylor"}
let json = serde_json::to_string(&user.without_relations())?;
```

A related model with a [join row](#reading-join-row-columns) serializes as its fields with the row under `join`:

```json
{"id":1,"name":"Taylor","roles":[{"id":2,"name":"admin","join":{"level":"owner","expires_at":null,"created_at":"2026-11-10T09:00:00Z","updated_at":"2026-11-10T09:00:00Z"}}]}
```

A loaded `#[morph_to]` relationship serializes as the model it holds, with no tag. The row's type column, such as `"commentable_type":"post"`, says which model it is:

```json
{"id":4,"body":"Great video!","commentable_type":"clip","commentable_id":1,"commentable":{"id":1,"name":"Intro"}}
```

A join row's `MorphKey` field serializes as its type and key, such as `"taggable":{"type":"post","id":1}`.

A `#[serde(rename_all = "camelCase")]` on the model renames these keys as it renames the columns, so a `blog_posts` relationship serializes as `blogPosts`, `blogPostsCount`, and `blogPostsSumVotes`.
