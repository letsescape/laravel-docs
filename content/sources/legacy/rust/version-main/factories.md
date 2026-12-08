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
## Introduction

When you test your application or seed your database, you need rows to work with. A test that checks that users can delete their own posts needs a user and a post, and a demo database needs fifty users with a few posts each. Writing out every column in every test makes each test name values it doesn't care about, and a new required column breaks all of them.

A model factory gives each model a default row. Your tests and seeders then ask for the rows they need, and name only the values they check:

```rust
let user = User::factory().create().await?;
let posts = Post::factory().count(3).for_(Post::user, &user).create().await?;
```

The skeleton defines a factory for its `User` model, below the model:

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

A factory is a unit struct with `#[factory(User)]`. The attribute adds `User::factory()`, which returns a `UserFactory`. Its `definition` returns the default row as a [`create!`](models.md#creating-models) literal, and it receives a `Faker` for [fake data](#fake-data). The other methods are [states](#factory-states).

A factory is a create builder with defaults. `User::factory().create()` returns the same create that `create!(User { .. })` returns, so hooks, events, and [nested creates](models.md#creating-related-models-together) work as they do in a handler. Each `create()` is one transaction, so the rows, their parents, and their children go in together, and an error rolls all of them back.

<a name="defining-factories"></a>
## Defining factories

<a name="where-factories-live"></a>
### Where factories live

Define each model's factory in the model's file, below the model, as the skeleton does for `User`. Export the factory from `src/models/mod.rs` next to its model:

```rust
// src/models/mod.rs
mod post;
mod user;

pub use post::{Post, PostFactory};
pub use user::{User, UserFactory};
```

The definition then sits next to the columns it fills, so when you add a required column, the error that the factory doesn't set it points at the same file.

`User::factory()` is a method on the model, so code that calls it imports `User`, not `UserFactory`. The export lets code name the factory's type, such as a seeder helper that takes one.

<a name="parents-in-a-definition"></a>
### Parents in a definition

A definition sets every column that has no default, as any `create!` does. Leaving one out fails to compile, so a factory can't fall behind your schema. A `#[belongs_to]` relationship takes another factory, so each post gets a user of its own. This factory goes below the `Post` model:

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

The user is created with the post, in its transaction. When an override, [`for_`](#belongs-to), or [`has`](#has-one-and-has-many) gives the post its user, the definition's `User::factory()` never runs.

A [`#[morph_to]`](model-relationships.md#polymorphic-relationships) relationship takes a factory the same way, so a comment's definition may set `commentable: Post::factory()`, and an override such as `create!(Comment::factory() { commentable: &video })` puts the comment on a video instead.

<a name="factory-states"></a>
### Factory states

A state is a change to the default row that tests may combine, such as a post that's published or a user who's suspended. Write each state as a method that returns `Self` and calls `state`. The closure gets the row's create and the `Faker`, and returns the create with the columns it changes:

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

States apply in the order you call them, after the definition, and a later value for a column replaces an earlier one. The closure runs once for each row, so a state that takes a value passes it to the setter by reference:

```rust
impl PostFactory {
    pub fn titled(self, title: impl Into<String>) -> Self {
        let title = title.into();
        self.state(move |post, _| post.title(&title))
    }
}
```

A test that needs a one-off change may call `state` inline:

```rust
let post = Post::factory().state(|post, _| post.title("Draft")).create().await?;
```

<a name="creating-models-with-factories"></a>
## Creating models with factories

`create` returns the model's create, and awaiting it returns the model. `count` creates several rows together, and returns a `Vec`:

```rust
use app::models::User;

let user = User::factory().create().await?;
let users = User::factory().unverified().count(3).create().await?;
```

Call the factory's own states before `count`. `count` returns a `Many<User>`, which has `state`, `sequence`, and the relationship methods below, but not your states, so `User::factory().count(3).unverified()` doesn't compile.

Hooks and `Created` events run for every row. To mute the events, call `quietly` on the create:

```rust
let users = User::factory().count(50).create().quietly().await?;
```

<a name="overriding-columns"></a>
### Overriding columns

To set columns of your own, use `create!` with the factory in place of the model. The macro checks the column names and value types, as it does for any create:

```rust
use laravel::model::create;

let taylor = create!(User::factory() { name: "Taylor", email: "taylor@laravel.com" }).await?;
```

A setter on the create does the same, which reads well after a state:

```rust
let abigail = User::factory().unverified().create().name("Abigail").await?;
```

The create still takes [`has`](#has-one-and-has-many), so a row with columns of your own gets related models too:

```rust
let user = create!(User::factory() { name: "Taylor" }).has(User::posts, Post::factory().count(3)).await?;
```

To create several rows, each with values of its own, give `create!` a list:

```rust
let users = create!([User::factory() { name: "Taylor" }, User::factory() { name: "Abigail" }]).await?;
```

<a name="sequences"></a>
### Sequences

A sequence varies a column from one row to the next. The closure gets the create, the `Faker`, and the row's index, counting from 0. This creates ten users and verifies every other one:

```rust
let users = User::factory()
    .count(10)
    .sequence(|user, _, index| user.email_verified_at((index % 2 == 0).then(laravel::now)))
    .create()
    .await?;
```

<a name="factory-relationships"></a>
## Factory relationships

<a name="belongs-to"></a>
### Belongs to

`for_` gives every row the same parent, through a `#[belongs_to]` relationship. It takes a model or a factory:

```rust
let user = User::factory().create().await?;

let posts = Post::factory().count(3).for_(Post::user, &user).create().await?;
let posts = Post::factory().count(3).for_(Post::user, User::factory().unverified()).create().await?;
```

The first call gives all three posts to `user`. The second creates one unverified user and gives it all three posts. In both, the definition's `user: User::factory()` doesn't run, so no other user is created.

`for_` also takes a [`#[morph_to]`](model-relationships.md#polymorphic-relationships) relationship and a model or factory of any type its enum lists, so every comment can go on one video:

```rust
let comments = Comment::factory().count(3).for_(Comment::commentable, &video).create().await?;
let comments = Comment::factory().count(3).for_(Comment::commentable, Post::factory()).create().await?;
```

`Post::user` is the relationship's typed method, as in `with(Post::user)`. A relationship that isn't a `#[belongs_to]` or `#[morph_to]` of `Post` fails to compile, and so does a create such as `create!(User { .. })` in place of the model or factory. A create makes one user, while a factory makes a new one for each `create`. When a model has relationships of several kinds to one model, such as a category's `parent` and `children`, the compiler can't tell them apart, so passing `Category::children` to `for_` panics with the fix instead.

<a name="has-one-and-has-many"></a>
### Has one and has many

`has` creates related models for each row, through a `#[has_one]` or `#[has_many]` relationship:

```rust
let user = User::factory().has(User::posts, Post::factory().published().count(3)).create().await?;

assert_eq!(user.posts.len(), 3);
```

Each post's `user_id` is the new user's key. The models a factory creates come back holding the relationships it wrote, so `user.posts` reads the three posts without a `load` query, and each post's `user` reads the new user. A child created through a `#[morph_one]` or `#[morph_many]` holds its parent in its `#[morph_to]` field the same way, so each comment of `Post::factory().has(Post::comments, ..)` reads its post from `commentable`. `has` nests, and it works after `count`:

```rust
let users = User::factory()
    .count(5)
    .has(User::posts, Post::factory().count(3).has(Post::comments, Comment::factory().count(2)))
    .create()
    .await?;
```

This creates 5 users, 15 posts, and 30 comments in one transaction. `has` takes only a factory of the relationship's model, so `has(User::posts, Comment::factory())` fails to compile.

A [`#[has_one]`](model-relationships.md#has-one-and-has-many) relationship holds one model, such as a user's `profile: HasOne<Option<Profile>>`, so `has` takes one factory through it, not `count` of one:

```rust
let user = User::factory().has(User::profile, Profile::factory()).create().await?;
```

<a name="belongs-to-many"></a>
### Belongs to many

Through a `#[belongs_to_many]` relationship, `has` creates the related models and their join rows, or attaches models that exist:

```rust
let post = Post::factory().has(Post::tags, Tag::factory().count(3)).create().await?;

let tags = Tag::factory().count(3).create().await?;
let posts = Post::factory().count(5).has(Post::tags, &tags).create().await?;
```

The second call attaches the same three tags to each of the five posts, and the created posts hold their tags. Like [`attach`](model-relationships.md#attaching-and-syncing-join-rows), `has` takes the models alone or in an array, `Vec`, or slice, by value or by reference, such as `[&rust, &release]` or `vec![&rust]`. To set columns on the join rows, pass a pair of the related models and their [`db::values!`](queries.md#inserts), as [`attach`](model-relationships.md#attaching-and-syncing-join-rows) takes:

```rust
use laravel::db;

let post = Post::factory().has(Post::tags, (Tag::factory().count(2), db::values! { pinned: true })).create().await?;
```

For values that vary by the related model's position, pass a closure of the index instead:

```rust
let post = Post::factory()
    .has(Post::tags, (&tags, |index: usize| db::values! { pinned: index == 0 }))
    .create()
    .await?;
```

When the relationship has a [join row](model-relationships.md#reading-join-row-columns), such as `BelongsToMany<Role, Membership>`, pass its values with `joined!` instead:

```rust
use laravel::model::joined;

let user = User::factory()
    .has(User::roles, (Role::factory(), joined!(Membership { level: "owner" })))
    .create()
    .await?;
```

The factory doesn't read the join rows back, so call `load(User::roles)` before you read them.

`has` works the same way through [`#[morph_to_many]` and `#[morphed_by_many]`](model-relationships.md#many-to-many-polymorphic-relationships) relationships, and writes the type column of each join row. A relationship declared with a join row, such as `MorphToMany<Tag, Tagging>`, doesn't hold the tags it created either, so call `load(Post::tags)` before you read them.

<a name="recycling-models"></a>
### Recycling models

A comment belongs to a post and a user, and the post belongs to a user too. Without help, `Comment::factory().create()` creates two users: the comment's author and the post's author. `recycle` gives every factory in the create, including nested parents and children, an existing model wherever it would create one of that model:

```rust
let user = User::factory().create().await?;

let comments = Comment::factory().count(3).recycle(&user).create().await?;
```

Every comment and every post belong to `user`. `recycle` also reaches the factory that you pass to `for_`, so `Comment::factory().for_(Comment::post, Post::factory()).recycle(&user)` creates one post for `user`. It also takes a list, such as `&users`, and picks one of its models at random for each parent.

`recycle` works on a create with overrides too, before or after the braces:

```rust
let comment = create!(Comment::factory() { body: "Thanks!" }).recycle(&user).await?;
```

<a name="after-creating-callbacks"></a>
## After creating callbacks

Some rows need work that isn't a column or a related model of this factory, such as linking a role that other users share. `after_creating` runs a closure with each model the factory creates, inside the create's transaction:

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

The model holds the relationships the factory wrote. An error from the closure rolls the create back, and the caller gets the error.

<a name="inserting-many-rows"></a>
## Inserting many rows

A seeder that needs thousands of rows doesn't need each one back as a model. `insert` writes the rows with multi-row inserts and returns nothing:

```rust
let users = User::factory().count(10).create().await?;
let posts = Post::factory().count(50).recycle(&users).create().await?;

Comment::factory().count(10_000).recycle(&users).recycle(&posts).insert().await?;
```

`insert` sets timestamps, and runs no hooks, no events, and no `after_creating` callbacks. It can't create related models, so give it parents that exist: recycle them, pass a model to `for_`, or set the foreign key in a state. Otherwise it fails before it writes.

<a name="fake-data"></a>
## Fake data

A factory's definition, states, and sequences receive a `Faker`, which makes random values that look like real data. The values differ on every run:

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

<a name="unique-values"></a>
### Unique values

For a column with a unique index, such as `email`, call `unique()` first. Its values don't repeat within the application:

```rust
create!(User { name: fake.name(), email: fake.unique().email(), password: "password" })
```

When a value repeats a few times in a row, `unique()` adds a number to it, as in `ayla.hirthe.2@example.net`, so it doesn't run out. `unique().number(..)` and `unique().alphanumeric(..)` can't add a number, so they panic once they've given out nearly every value they can make. `unique()` knows only the values it made, not the rows already in the table.

<a name="passwords"></a>
### Passwords

A factory that sets a `PasswordHash` column from text, such as `password: "password"`, hashes each password once per application, and every later row reuses the hash. Creating 1,000 users costs one bcrypt hash instead of 1,000. A create outside a factory still hashes every password.

<a name="testing-with-factories"></a>
## Testing with factories

In a test, create the rows you need with factories, make your request, then check the database. `assert_model_exists` and `assert_model_missing` find a model's row by its key, and join the other [database assertions](testing.md#testing-the-database):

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

Fake values change on every run, so assert the values your test set, or read them from the models the factory returned, as in `user.email`.
