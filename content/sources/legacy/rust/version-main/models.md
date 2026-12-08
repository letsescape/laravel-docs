# Database: Models

- [Introduction](#introduction)
- [Declaring models](#declaring-models)
    - [Table and column names](#table-and-column-names)
    - [Primary keys](#primary-keys)
    - [Timestamps](#timestamps)
    - [Column types of your own](#column-types-of-your-own)
- [Retrieving models](#retrieving-models)
    - [Filtering with typed columns](#filtering-with-typed-columns)
    - [Ordering results](#ordering-results)
    - [Scopes](#scopes)
    - [Chunking and streaming](#chunking-and-streaming)
- [Creating models](#creating-models)
    - [Fill structs](#fill-structs)
    - [Required columns](#required-columns)
    - [Creating related models together](#creating-related-models-together)
    - [Building a create in steps](#building-a-create-in-steps)
    - [Finding or creating models](#finding-or-creating-models)
    - [Inserting many rows](#inserting-many-rows)
    - [Replicating models](#replicating-models)
- [Updating models](#updating-models)
    - [Updating only the fields a request sends](#updating-only-the-fields-a-request-sends)
    - [Incrementing a column](#incrementing-a-column)
    - [Building an update in steps](#building-an-update-in-steps)
    - [Updating many rows](#updating-many-rows)
    - [Reloading from the database](#reloading-from-the-database)
- [Deleting models](#deleting-models)
- [Route model binding](#route-model-binding)
    - [Customizing the key](#customizing-the-key)
    - [Nested models](#nested-models)
- [Hooks](#hooks)
- [Events](#events)
    - [Muting events](#muting-events)
    - [Which writes run hooks and events](#which-writes-run-hooks-and-events)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Nearly every page of an application reads or writes rows, such as the users who sign up and the posts they write. A model is a Rust struct marked `#[model]` that stands for one table. Each field is a column, and each value of the struct is one row. You read models with the same [query builder](queries.md) you use for any table, and you write them with `create!` and `update!`, which check your column names and types when your application compiles.

Before you start, [configure a database connection](database.md#configuration) and create the model's table with a [migration](migrations.md). Models usually live in `src/models`, one file per model, next to the `User` model that the skeleton gives you. Here's a `Post` model, which the examples on this page use:

```rust
// src/models/post.rs
use laravel::model::{BelongsTo, model};
use laravel::time::Timestamp;

use crate::models::User;

#[model]
pub struct Post {
    pub id: i64,
    pub user_id: i64,
    pub title: String,
    pub body: Option<String>,
    #[default]
    pub votes: i64,
    #[default]
    pub views: i64,
    pub published_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
}
```

`#[default]` marks a column that has a default in the database, such as `votes` and `views`. A create may leave those columns out, and the created post holds the database's value. The `user` field isn't a column. It's a [relationship](model-relationships.md#belongs-to) to the user who wrote the post.

A handler queries the model, then uses the rows it gets back:

```rust
use laravel::inertia::{self, props};

use crate::models::Post;

pub async fn index() -> laravel::Result<inertia::Response> {
    let posts = Post::query()
        .filter(Post::votes.gt(100) & !Post::published_at.is_null())
        .order_by(Post::published_at.desc())
        .get()
        .await?;

    inertia::render("Posts/Index", props! { posts })
}
```

`Post::votes` and `Post::published_at` are [typed columns](#filtering-with-typed-columns). Comparing `Post::votes` with a string doesn't compile, so a typo or a type mismatch fails the build instead of the query.

<a name="declaring-models"></a>
## Declaring models

`#[model]` goes on a struct with named fields. A field's type decides how its column is read and written. Besides the usual integers, floats, `bool`, and `String`, a field may be a `Json<T>`, a `PasswordHash`, a `RememberToken`, an [`Encrypted<T>`](encryption.md#encrypting-model-columns), a `Decimal`, a `Uuid` or `Ulid`, or one of the `laravel::time` types, the same types that [`db::FromRow`](database.md) reads. It may also be a [type of your own](#column-types-of-your-own), such as an `Email` or a `Plan` enum. Wrap a field in `Option` when its column is nullable.

`#[model]` derives `Clone`, `Debug`, and `Serialize` for the struct, so don't derive them yourself. A model includes every column when you send it to a page or return it as JSON. Mark the columns that must stay on the server `#[serde(skip)]`, as the skeleton's `User` does for its password and remember token. A `PasswordHash`, a `RememberToken`, and an `Encrypted<T>` don't implement `Serialize`, so the model doesn't compile until you skip them. Derive `Deserialize` only when you read a model back from JSON, such as from the [cache](cache.md).

<a name="table-and-column-names"></a>
### Table and column names

Laravel names the table and the columns for you. Most models need none of these overrides:

| Convention | Rule | Override |
| --- | --- | --- |
| Table | The struct's name in snake case, made plural: `BlogPost` is `blog_posts`, and `Category` is `categories` | `#[model(table = "people")]` |
| Key | The `id` field | `#[key]` on another field |
| Column | The field's name | `#[column("is_admin")]` on the field |
| Connection | The default connection | `#[model(connection = "directory")]` |
| Route key | The key | `#[model(route_key = "slug")]` |

```rust
use laravel::model::model;
use laravel::str::Uuid;

#[model(table = "people", connection = "directory", route_key = "slug")]
pub struct Person {
    #[key]
    pub uuid: Uuid,
    pub slug: String,
    #[column("is_admin")]
    pub admin: bool,
}
```

To read models from another connection for one query, call `connection` on the query. A model remembers the connection it was read from, so its updates, deletes, `fresh`, and `refresh` run there, and so do the queries, creates, and eager loads of its relationships, unless the related model names its own connection:

```rust
let mut user = User::query().connection("archive").find_or_fail(id).await?;

update!(user { name: "Taylor" }).await?;
let posts = user.posts().get().await?;
```

`#[model]` keeps the connection in a hidden field, so a struct literal of a model ends with another model, as in `User { name: "Taylor".into(), ..user.clone() }`, and takes that model's connection.

`#[model]` adds functions and methods to the struct, such as `query`, `find`, `create`, `update`, and `delete`, so a field can't take one of their names. To keep a column named `query`, give the field another name and add `#[column("query")]`.

<a name="primary-keys"></a>
### Primary keys

The key field's type decides where a new row's key comes from. Most tables use an `i64` key that the database assigns:

| Key type | New keys |
| --- | --- |
| `i64`, `i32`, and the other integer types | The database assigns them, such as with the auto-incrementing column that `table.id()` creates |
| `Uuid` | `create` generates a version 7 UUID, which sorts by creation time |
| `Ulid` | `create` generates a ULID |
| `String` | The create must set the key |

A key may also be a [`db::Newtype`](#column-types-of-your-own) over one of these types, such as `CustomerId(i64)`, so a customer's key can't be passed where an order's is expected. New keys come from the same place as the wrapped type's keys. The newtype needs `Eq`, `Hash`, and `Display`, besides the derives every column type needs.

<a name="timestamps"></a>
### Timestamps

When a model has `created_at` and `updated_at` fields, `create` sets both, and every update sets `updated_at`, so you don't need to set them yourself. The fields may be `Timestamp` or `Option<Timestamp>`, to match the columns that [`table.timestamps()`](schema.md#column-types) creates. A create or an update that does set a timestamp keeps your value, which lets an import keep the original times.

A model query's `update`, `increment`, and `decrement` set `updated_at` too. Its `insert` sets no timestamps, and neither does a [`db::table`](queries.md) query, so set them yourself there.

<a name="column-types-of-your-own"></a>
### Column types of your own

Many columns hold a value that means more than its storage type. An email address is a string, but a function that sends mail shouldn't accept a customer's name, and a balance in cents shouldn't add to a count of votes. Give each of those values a small type of its own, and the compiler catches the mix-up. A model field can hold the type directly, so the model reads and writes the column for you.

Derive one of three traits on the type, depending on how the column stores it:

| Derive | For | The column holds |
| --- | --- | --- |
| `db::Newtype` | A struct with one field, such as `Email(String)` or `Cents(i64)` | The field's value, in a column of the field's type |
| `db::Enum` | An enum without fields, such as `Plan` | The variant's Serde name as text, such as `pro` |
| `db::Json` | A struct, or an enum with fields, such as `Address` | JSON |

Each type also needs `Clone`, `Debug`, and `Serialize`, because the model derives them, and `Deserialize`, which reads it from a request or a JSON column. Here's a customer whose columns use all three:

```rust
// src/models/customer.rs
use laravel::db;
use laravel::model::model;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, db::Newtype)]
pub struct Email(pub String);

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, db::Newtype)]
pub struct Cents(pub i64);

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, db::Enum)]
#[serde(rename_all = "snake_case")]
pub enum Plan {
    Free,
    Pro,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, db::Json)]
pub struct Address {
    pub city: String,
    pub country: String,
}

#[model]
pub struct Customer {
    pub id: i64,
    pub email: Email,
    pub balance: Cents,
    pub credit: Option<Cents>,
    pub plan: Plan,
    pub address: Address,
}
```

Create each column with the [schema type](schema.md#column-types) that stores it: `string` for `email` and `plan`, `big_integer` for `balance` and `credit`, and `json` for `address`. A model sent to a page or returned as JSON holds each value as Serde writes it: `Email` as `"taylor@laravel.com"`, `Cents` as `1500`, `Plan` as `"pro"`, and `Address` as an object.

[Typed columns](#filtering-with-typed-columns) compare only with values of the column's type, so `Customer::balance.ge(Cents(1000))` compiles and `Customer::balance.ge(1000)` doesn't. A newtype over a `String` also matches text with `like`, `starts_with`, `ends_with`, and `contains`:

```rust
use crate::models::{Cents, Customer, Plan};

let customers = Customer::query()
    .filter(Customer::email.ends_with("@laravel.com") & Customer::plan.eq(Plan::Pro))
    .filter(Customer::balance.ge(Cents(1000)))
    .order_by(Customer::balance.desc())
    .get()
    .await?;
```

`create!`, `update!`, [fill structs](#fill-structs), and [factories](factories.md) take the type's values too. In `create!`, a struct literal names a [related model to create](#creating-related-models-together), so wrap a struct value, such as an `Address`, in parentheses:

```rust
use laravel::model::{create, update};

use crate::models::{Address, Cents, Customer, Email, Plan};

let mut customer = create!(Customer {
    email: Email("taylor@laravel.com".into()),
    balance: Cents(0),
    plan: Plan::Free,
    address: (Address { city: "Little Rock".into(), country: "US".into() }),
})
.await?;

update!(customer { balance: Cents(1500), plan: Plan::Pro }).await?;
```

When a newtype over a number implements `Add` and `Sub`, `update!` also takes `+=` and `-=` on its columns, which add and subtract in the database as they do for a number:

```rust
use std::ops::Add;

impl Add for Cents {
    type Output = Self;

    fn add(self, other: Self) -> Self {
        Self(self.0 + other.0)
    }
}

update!(customer { balance += Cents(500) }).await?;
```

A newtype over a number also works with [`with_sum`, `with_max`, and their relatives](model-relationships.md#other-aggregate-functions). A sum reads as the field's sum would, so `customer.orders.sum(Order::total)` is an `i64`, and `max` and `min` read as the newtype, such as `Option<Cents>`.

When a type accepts only some values, such as an `Email` that must contain an `@`, check the value in a `TryFrom` implementation and keep the field private, so other code can't skip the check. `#[serde(try_from = "String")]` sends a request's value through the same check:

```rust
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, db::Newtype)]
#[serde(try_from = "String")]
pub struct Email(String);

impl TryFrom<String> for Email {
    type Error = &'static str;

    fn try_from(address: String) -> Result<Self, Self::Error> {
        if address.contains('@') {
            Ok(Self(address))
        } else {
            Err("expected an email address")
        }
    }
}
```

A fill struct field of type `Email` then rejects `"taylor"` with "The email field is invalid.", and `#[validate(unique(Customer::email))]` works on the field as it does on a `String`. Loading a model builds the value without the check, because the database holds values your code already accepted.

<a name="retrieving-models"></a>
## Retrieving models

Once you've declared a model and created its table, you may retrieve its rows. The model's associated functions cover the common lookups:

```rust
use crate::models::Post;

let posts = Post::all().await?;
let post: Option<Post> = Post::find(1).await?;
let post: Post = Post::find_or_fail(1).await?;
let posts: Vec<Post> = Post::find_many([1, 2, 3]).await?;
let post: Option<Post> = Post::first_where(Post::title.eq("Hello")).await?;
```

`find` and its relatives look up rows by the model's key, whatever the key column is named. When no row has the key, `find_or_fail` fails with a `ModelNotFound` error. A handler that returns the error with `?` responds with a 404, so you don't need to check for `None` yourself. A JSON response's message reads ``No query results for model `Post` with the key `1`.``, and an error page says "404 Not Found".

For anything else, start with `Post::query()`. It's the [query builder](queries.md) on the model's table, so every clause from that guide works, and these methods return models:

| Method | Returns |
| --- | --- |
| `get()` | `Vec<Post>` |
| `first()` | `Option<Post>` |
| `find(key)` | `Option<Post>` |
| `find_or_fail(key)` | `Post`, or a `ModelNotFound` error |
| `find_many(keys)` | `Vec<Post>` |
| `sole()` | `Post`, or an error unless exactly one row matches |
| `paginate(per_page)`, `simple_paginate(per_page)`, `cursor_paginate(per_page)` | A page of posts. See [Pagination](pagination.md) |

`count`, `exists`, and the other aggregates work as they do on any query. On a model query, `pluck` and `value` take a typed column and return values of its type, so `pluck(Post::title)` returns a `Vec<String>`:

```rust
let published = Post::query().filter(!Post::published_at.is_null()).count().await?;

let titles = Post::query().order_by(Post::title).pluck(Post::title).await?;
let title = Post::query().filter(Post::id.eq(1)).value(Post::title).await?;
```

When you already have the models and need their keys, such as to filter another query by them, call `keys` on the list. It returns the keys in the list's order, as the key's type:

```rust
let users = User::query().order_by(User::name).limit(10).get().await?;

let posts = Post::query().filter(Post::user_id.is_in(users.keys())).get().await?;
```

A model query always selects every column, because the model needs them all, so it has no `select` or `add_select`. To show values computed from related rows, such as each post's number of comments, use [`with_count` and its relatives](model-relationships.md#counting-related-rows). To read only some columns, or to map rows into another type, start with [`db::table`](queries.md#retrieving-rows) instead.

<a name="filtering-with-typed-columns"></a>
### Filtering with typed columns

`#[model]` adds a constant for each field, such as `Post::title`. A typed column works wherever the query builder takes a column name, such as `order_by`, `pluck`, and the list that `group_by` takes, as in `group_by([Post::user_id])`. Its methods build conditions:

| Method | Columns | SQL |
| --- | --- | --- |
| `eq`, `ne`, `lt`, `le`, `gt`, `ge` | Every column | `=`, `<>`, `<`, `<=`, `>`, `>=` |
| `is_in(values)` | Every column | `in (...)`. An empty list matches no rows |
| `between(low, high)` | Every column | `between ... and ...` |
| `is_null()` | `Option<T>` columns | `is null` |
| `like(pattern)` | `String` and `Option<String>` columns | `like`, where `%` and `_` are wildcards |
| `starts_with`, `ends_with`, `contains` | `String` and `Option<String>` columns | `like`, where `%` and `_` in the text match only themselves |
| `asc()`, `desc()` | Every column | An ordering |

A column compares with a value of its type, a reference to one, or another column of the same type. A `String` column also takes a `&str`, and an `Option<T>` column also takes a `T`. Combine conditions with `&`, `|`, and `!`:

```rust
let posts = Post::query()
    .filter(Post::title.starts_with("Laravel") & Post::votes.ge(10))
    .filter(!Post::published_at.is_null())
    .filter(Post::updated_at.gt(Post::created_at))
    .order_by(Post::votes.desc())
    .get()
    .await?;
```

For SQL that typed columns don't cover, mix in an untyped condition with `db::raw!`:

```rust
use laravel::db;

let posts = Post::query()
    .filter(Post::votes.gt(100) & db::raw!("extract(dow from created_at) = 1"))
    .get()
    .await?;
```

<a name="ordering-results"></a>
### Ordering results

A list page usually shows its rows in a set order, such as the most popular posts first. Pass a typed column to `order_by`, with `desc()` for descending order. Each later `order_by` sorts the rows that the earlier ones leave tied:

```rust
let posts = Post::query()
    .order_by(Post::votes.desc())
    .order_by(Post::title)
    .get()
    .await?;
```

To show the newest rows first, pass a timestamp column to `latest`. `oldest` sorts the other way:

```rust
let posts = Post::query().latest(Post::created_at).limit(10).get().await?;
```

Some orders don't follow a column's values. A support team works through urgent tickets first, then high ones, but the text `"urgent"` doesn't sort before `"high"`. Here's a ticket whose priority is stored as text:

```rust
// src/models/ticket.rs
use laravel::db;
use laravel::model::model;
use laravel::time::Timestamp;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, db::Enum)]
#[serde(rename_all = "snake_case")]
pub enum Priority {
    Low,
    Medium,
    High,
    Urgent,
}

#[model]
pub struct Ticket {
    pub id: i64,
    pub priority: Priority,
    pub created_at: Timestamp,
}
```

`in_order_of` sorts the rows by where each row's value appears in a list you give. Rows whose value isn't in the list come last:

```rust
use crate::models::{Priority, Ticket};

let tickets = Ticket::query()
    .in_order_of(Ticket::priority, [Priority::Urgent, Priority::High])
    .order_by(Ticket::created_at)
    .get()
    .await?;
```

Urgent tickets come first, then high ones, then low and medium tickets together, each group oldest first. The list takes values of the column's type, as comparisons do, so `[Priority::Urgent]` works and `["urgent"]` doesn't compile.

<a name="scopes"></a>
### Scopes

You'll often filter by the same condition in many places, such as posts that are popular or published. A scope gives that condition a name. Write it as an associated function on the model that returns a `db::Condition`, and use it in `filter` like any other condition:

```rust
use laravel::db::Condition;

impl Post {
    pub fn popular() -> Condition {
        Post::votes.gt(100)
    }

    pub fn is_published() -> Condition {
        !Post::published_at.is_null()
    }
}

let posts = Post::query().filter(Post::popular() & Post::is_published()).get().await?;
```

A scope can't share a column's name, because `#[model]` already uses it for the typed column. Name the scope for the `published_at` column `is_published`, as above.

A scope may take arguments, such as the user whose posts you want:

```rust
impl Post {
    pub fn by(user: &User) -> Condition {
        Post::user_id.eq(user.id)
    }
}
```

A scope that orders or limits the query takes the query and returns it:

```rust
use laravel::db::Builder;

impl Post {
    pub fn trending(query: Builder<Post>) -> Builder<Post> {
        query.filter(Post::votes.gt(10)).order_by(Post::votes.desc()).limit(10)
    }
}

let posts = Post::trending(Post::query()).get().await?;
```

<a name="chunking-and-streaming"></a>
### Chunking and streaming

A command that cleans up old posts or backfills a column may need to work through tens of thousands of rows, more than you want to hold in memory at once. Stream them in pages instead. `chunk_by_id` reads the models in pages ordered by their key, so it stays correct while the loop changes or deletes the rows it reads:

```rust
use laravel::stream::TryStreamExt;

let mut pages = Post::query().filter(Post::votes.eq(0)).chunk_by_id(100);

while let Some(posts) = pages.try_next().await? {
    for post in posts {
        post.delete().await?;
    }
}
```

`lazy_by_id` streams the same pages one model at a time, and `chunk` pages by the query's own order. These three load the query's [relationships](model-relationships.md#eager-loading) into each page. `cursor` reads one row at a time with a single query, so it can't load relationships.

<a name="creating-models"></a>
## Creating models

`create!` inserts a row and returns the model as the database stored it, with its key, its [timestamps](#timestamps), and its database defaults. This handler creates a post for the logged-in user:

```rust
use laravel::auth::Authenticated;
use laravel::model::create;

use crate::models::{Post, User};

pub async fn store(Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    let post = create!(Post { title: "My first post", user: &user }).await?;

    Ok(Redirect::route(posts::show, &post))
}
```

Each field sets the column of the same name, and the columns you leave out get NULL or their database default. A field name alone, such as `title`, takes the variable of that name, as in a Rust struct literal. A [`#[belongs_to]` relationship](model-relationships.md#belongs-to) takes the related model, so `user: &user` sets `user_id` to the user's key.

A field takes a value of its column's type or a reference to one, which it clones. It also takes the values you usually have on hand: a `&str` for a `String` column, a `T` for an `Option<T>` column, `laravel::now()` for a `Timestamp` column, and a plain-text password, such as a form's [`Password`](hashing.md#password-length), for a `PasswordHash` column. The create hashes the password with [`hash::make`](hashing.md) and never stores the plain text. When a value doesn't fit its column, the compiler error lists the types the column takes.

<a name="fill-structs"></a>
### Fill structs

Most creates take their values from a form, and a request can send fields that your form never showed. If a create wrote every field the request sent, a user could add `is_admin=1` and make themselves an administrator. A fill struct lists the columns a request may write. Declare it with `#[laravel::form(fills = Post)]`, which names the model and derives `Deserialize`, [`Validate`](validation.md), and `Fill`. Each field fills the column of the same name. Put `..input` at the end of `create!` to fill the columns from it:

```rust
use laravel::auth::Authenticated;
use laravel::model::create;
use laravel::validation::Valid;

use crate::models::{Post, User};

#[laravel::form(fills = Post)]
#[validate(authenticated)]
pub struct NewPost {
    #[validate(required, max_length = 255)]
    pub title: String,
    #[validate(required)]
    pub body: String,
}

pub async fn store(Authenticated(user): Authenticated<User>, Valid(input): Valid<NewPost>) -> laravel::Result<Redirect> {
    let post = create!(Post { user: &user, ..input }).await?;

    Ok(Redirect::route(posts::show, &post))
}
```

A request can't set a column that the fill struct leaves out, such as `user_id` here, so give each form its own fill struct with only the fields that form should write. The fields before `..input` replace its values, as in Rust's struct update syntax.

Two field attributes change which column a field fills:

- `#[fill(column = "nickname")]` fills a column with another name.
- `#[fill(skip)]` fills no column, for a form field such as `tag_ids` that you handle yourself.

To keep using `input` after the create, fill from a reference with `..&input`, which fills the columns with clones of the fields. Then you can still read a `#[fill(skip)]` field afterward. This example attaches tags through a [`#[belongs_to_many]` relationship](model-relationships.md#belongs-to-many), a `pub tags: BelongsToMany<Tag>` field on `Post`:

```rust
use crate::models::Tag;

#[laravel::form(fills = Post)]
#[validate(authenticated)]
pub struct NewPost {
    #[validate(required, max_length = 255)]
    pub title: String,
    #[fill(skip)]
    #[serde(default)]
    #[validate(max_items = 10, each(exists(Tag::id)))]
    pub tag_ids: Vec<i64>,
}

pub async fn store(Authenticated(user): Authenticated<User>, Valid(input): Valid<NewPost>) -> laravel::Result<Redirect> {
    let post = create!(Post { user: &user, ..&input }).await?;

    post.tags().attach(&input.tag_ids).await?;

    Ok(Redirect::route(posts::show, &post))
}
```

`update!(post { ..&input })` and the builders' `fill(&input)` take a reference the same way.

A `Sometimes` field fills its column only when the request sends the field, for an API or a form that sends only what changed. [Updating only the fields a request sends](#updating-only-the-fields-a-request-sends) shows how.

<a name="required-columns"></a>
### Required columns

A column is required unless it's an `Option`, it has `#[default]`, it's a key that the database or `create` generates, or it's a timestamp. When `create!` leaves out a required column, your application doesn't compile, and the error names what's missing:

```text
error[E0080]: evaluation panicked: can't create a `Post` without `user` (or `user_id`) and `title`
```

`create!` can't see a value that a fill struct, a [`creating` hook](#hooks), or a relationship such as `user.posts()` sets. In those cases, it checks the required columns when you await the create, and the create fails before it inserts the row. To skip the compile-time check yourself, end the fields with a bare `..`, as the [`first_or_create`](#finding-or-creating-models) example does.

<a name="creating-related-models-together"></a>
### Creating related models together

A field set to a related model's struct literal creates that model too. `create!` creates a `#[belongs_to]` parent before the row, and `#[has_one]`, `#[has_many]`, and `#[belongs_to_many]` models, and their [polymorphic](model-relationships.md#polymorphic-relationships) forms, after it:

```rust
use laravel::model::create;

use crate::models::{Post, User};

let post = create!(Post {
    title: "Hello",
    user: User { name: "Abigail", email: "abigail@laravel.com", password: "secret" },
})
.await?;
```

To create several rows of one model, list them. The list returns a `Vec` of the models, in order:

```rust
let posts = create!([Post { title: "One", user: &user }, Post { title: "Two", user: &user }]).await?;
```

Both forms insert every row in one transaction, so an error rolls back all of them. The created models hold the related models they wrote, so `post.user` above reads Abigail without a query. A child also holds the parent it was created with, in its `#[belongs_to]` or `#[morph_to]` field.

<a name="building-a-create-in-steps"></a>
### Building a create in steps

When your code decides which columns to set, build the create in steps. `Post::create()` returns a builder with a setter for each column and each relationship, and `.fill(input)` is the builder's `..input`. Awaiting the builder inserts the row. This version of the `store` handler from [Fill structs](#fill-structs) publishes the post right away when the user has verified their email:

```rust
use laravel::auth::Authenticated;
use laravel::validation::Valid;

use crate::models::{Post, User};

pub async fn store(Authenticated(user): Authenticated<User>, Valid(input): Valid<NewPost>) -> laravel::Result<Redirect> {
    let mut create = Post::create().user(&user).fill(input);

    if user.email_verified_at.is_some() {
        create = create.published_at(laravel::now());
    }

    let post = create.await?;

    Ok(Redirect::route(posts::show, &post))
}
```

<a name="finding-or-creating-models"></a>
### Finding or creating models

Sometimes you want a row that may already exist, such as the user with an email address. `first_or_create` returns the first row that meets a condition, or creates one when no row does. Here, `email`, `name`, and `password` are `&str` values from a sign-up form:

```rust
use laravel::model::create;

use crate::models::User;

let user = User::first_or_create(User::email.eq(email), create!(User { name, password, .. })).await?;
```

The second argument is a create, as above, or a fill struct. A new row also takes the values of the condition's `eq` comparisons joined with `&`, so the create doesn't repeat `email`, and the bare `..` tells `create!` that the condition sets it. Other parts of the condition, such as `gt` or `|`, only find the row.

`update_or_create` takes the same arguments. When it finds the row, it updates the row with the values instead of returning it unchanged.

Add a unique index on the condition's columns, such as `email`. Two requests may both look for the row before either inserts it. With the index, the second insert fails, and the second call uses the row the other request inserted. Without the index, you get two rows.

<a name="inserting-many-rows"></a>
### Inserting many rows

When you import a batch of rows, such as users from another system, creating them one by one is slow, and you rarely need the models back. `insert` writes many rows in one statement and returns how many it inserted. Write each row with `row!`, which takes the same fields as `create!`, or pass a [fill struct](#fill-structs):

```rust
use laravel::model::row;

use crate::models::User;

let inserted = User::insert(row!([
    User { email: "taylor@laravel.com", name: "Taylor", password: "secret" },
    User { email: "abigail@laravel.com", name: "Abigail", password: "secret" },
]))
.await?;
```

`insert` sets both timestamps and hashes passwords, as `create!` does. `row!` checks the required columns at compile time, and a fill struct's row is checked before the statement runs.

<a name="upserts"></a>
Some of the rows may already exist. `upsert` inserts the rows in one statement, and updates the rows that already exist instead. Pass the rows, the columns that identify an existing row, and the columns to update. Pass columns of one type as an array, or columns of several types as a tuple, such as `(User::name, User::email_verified_at)`:

```rust
let rows = row!([
    User { email: "taylor@laravel.com", name: "Taylor Otwell", password: "secret" },
    User { email: "jess@laravel.com", name: "Jess", password: "secret" },
]);

let affected = User::upsert(rows, [User::email], [User::name]).await?;
```

For a user whose email exists, `upsert` updates only `name` and `updated_at` and keeps the rest of the row. The `email` column needs a unique index, as with the [query builder's `upsert`](queries.md#upserts).

`insert` and `upsert` write rows without reading them back as models, so they run no [hooks](#hooks), dispatch no [events](#events), and can't create related models. They take `row!` instead of `create!` for that reason, and a related model's struct literal in `row!` doesn't compile. Pass a parent that exists, such as `user: &user`. Here's how the writes that create rows differ:

| Write | Hooks and events | Statements | Returns |
| --- | --- | --- | --- |
| `create!(Post { .. })` | `creating` and `Created` | One insert, and the related models' | The `Post` |
| `create!([..])` and a query's `create_many` | `creating` and `Created` for each row | One per row, in one transaction | A `Vec<Post>` |
| `Post::insert(rows)` | None | One | How many rows it inserted |
| `Post::upsert(rows, unique_by, updates)` | None | One | How many rows it inserted or updated. MySQL counts an updated row twice |

All four set the timestamps, and an `upsert` that updates a row sets its `updated_at`.

<a name="replicating-models"></a>
### Replicating models

Sometimes a new row shares most of its columns with a row you already have, such as a billing address that matches the shipping address. `replicate` copies a model's columns into a create. End `create!` with `..shipping.replicate()`, and set the columns that differ before it:

```rust
use laravel::model::create;

use crate::models::Address;

let shipping = create!(Address {
    kind: "shipping",
    line_1: "123 Example Street",
    city: "Victorville",
    state: "CA",
    postcode: "90001",
})
.await?;

let billing = create!(Address { kind: "billing", ..shipping.replicate() }).await?;
```

The new row gets its own key and timestamps, as any create does, and the fields before `..shipping.replicate()` replace the copied values. The new model holds none of the relationships that `shipping` loaded, since a relationship such as the address's orders still belongs to the original row. [Load them](model-relationships.md#loading-into-models-you-already-have) on the new model when you need them. A create builder takes the copy with `.fill(shipping.replicate())`.

To leave columns out of the copy, list them with `except`, and the new row takes their database defaults or NULL. Pass columns of one type as an array, or columns of several types as a tuple. This handler duplicates a flight without the time it last flew or its last pilot:

```rust
use crate::models::Flight;

pub async fn duplicate(flight: Flight) -> laravel::Result<Redirect> {
    let copy = create!(Flight {
        ..flight.replicate().except((Flight::last_flown_at, Flight::last_pilot_id))
    })
    .await?;

    Ok(Redirect::route(flights::show, &copy))
}
```

<a name="updating-models"></a>
## Updating models

`update!` sets columns on a model you have, then writes the columns that changed, along with `updated_at`. This handler takes the post from the route, as [route model binding](#route-model-binding) describes, and fills it from a form:

```rust
use laravel::model::update;
use laravel::validation::Valid;

use crate::models::Post;

#[laravel::form(fills = Post)]
#[validate(anyone)]
pub struct EditPost {
    #[validate(required, max_length = 255)]
    pub title: String,
}

pub async fn update(mut post: Post, Valid(input): Valid<EditPost>) -> laravel::Result<Redirect> {
    update!(post { published_at: laravel::now(), ..input }).await?;

    Ok(Redirect::route(posts::show, &post))
}
```

The fields work as they do in `create!`, and a `None` clears an `Option` column. A `#[belongs_to]` relationship takes the related model, so `update!(post { user: &other })` sets `user_id`. After the update, `post` holds the new values. When nothing changed, the update runs no query, no hook, and no event.

To change many rows at once, see [Updating many rows](#updating-many-rows).

<a name="updating-only-the-fields-a-request-sends"></a>
### Updating only the fields a request sends

An `Option` field fills NULL when the request leaves it out. That suits an HTML form, which sends every field and turns an empty text input into `null`. A JSON `PATCH` request, or an Inertia form that sends only the changed fields, leaves the other fields out, so an `Option` field would clear their columns.

Declare those fields as `Sometimes<T>`. A field the request leaves out is `Sometimes::Missing`, and `..input` skips it, so the column keeps its value. A field the request sends is `Sometimes::Present`. For a `Sometimes<Option<T>>` field, a `null` is `Present(None)`, which clears the column. This profile form assumes you've added a nullable `bio` column to `users` and a `pub bio: Option<String>` field to `User`:

```rust
use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::validation::{Sometimes, Valid};

use crate::models::User;

#[laravel::form(fills = User)]
#[validate(authenticated)]
pub struct EditProfile {
    #[validate(required, max_length = 255)]
    pub name: Sometimes<String>,
    #[validate(max_length = 1000)]
    pub bio: Sometimes<Option<String>>,
}

pub async fn update(Authenticated(mut user): Authenticated<User>, Valid(input): Valid<EditProfile>) -> laravel::Result<Redirect> {
    update!(user { ..input }).await?;

    Ok(Redirect::back())
}
```

A request with `{"name": "Taylor"}` changes the name and keeps the bio. A request with `{"bio": null}` clears the bio and keeps the name.

Validation skips a `Sometimes` field that the request leaves out, so `required` on `name` means "not empty, if sent". [Fields a request may leave out](validation.md#fields-a-request-may-leave-out) covers the rules, and the helpers such as `present()` that tell you what the request sent.

A create skips a missing `Sometimes` field too, and the column gets its database default. Declare the fields that a create needs without `Sometimes`, so validation requires them.

<a name="incrementing-a-column"></a>
### Incrementing a column

A counter such as a post's views goes up on every visit, and two visits can arrive at the same time. `+=` and `-=` add and subtract in the database, as `views = views + 1`, so two requests that increment at once don't overwrite each other. The update then applies the same change to the model:

```rust
update!(post { views += 1 }).await?;
update!(post { votes -= 1 }).await?;
```

`+=` and `-=` work on integer, float, and `Decimal` columns. `post.increment(Post::views, 1)` and `post.decrement(..)` do the same.

<a name="building-an-update-in-steps"></a>
### Building an update in steps

As with creates, `post.update()` returns a builder with a setter for each column, along with `fill`, `increment`, and `decrement`. This version of the `update` handler from [Updating models](#updating-models) also hides a post that readers voted down:

```rust
use laravel::time::Timestamp;

let hide = post.votes < -10;
let mut update = post.update().fill(input);

if hide {
    update = update.published_at(None::<Timestamp>);
}

update.await?;
```

An `Option` column's setter takes more than one kind of `Option`, so a `None` needs its type, as in `None::<Timestamp>`.

<a name="updating-many-rows"></a>
### Updating many rows

Sometimes a change applies to every row that matches a query, such as publishing all of a user's drafts. Pass the query to `update!` in place of a model, and it updates the matching rows in one statement, without loading them:

```rust
use laravel::auth::Authenticated;
use laravel::model::update;

use crate::models::{Post, User};

pub async fn publish_drafts(Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    let drafts = user.posts().filter(Post::published_at.is_null());
    let published = update!(drafts { published_at: laravel::now() }).await?;

    tracing::info!(published, "published the drafts");

    Ok(Redirect::back())
}
```

The update returns how many rows changed. The fields work as they do for one model, so a misspelled column or a value of the wrong type fails to compile, and `views += 1`, `..input`, and `user: &editor` all work. The update also sets `updated_at`, unless it sets the column itself.

The rows never become models, so a query update runs no [hooks](#hooks) and dispatches no [events](#events). When a listener needs to hear about each change, load the models and update each one.

A relationship's query works too, including a `#[belongs_to_many]` relationship's. `update!(post.tags() { featured: true })` updates only the post's tags. `Post::query().update()` returns a builder with a setter per column, as `post.update()` does, and `increment` and `decrement` start one.

A few writes have no setter, such as changing one key of a JSON column or setting a column to a value that SQL computes. For those, pass `db::values!` to `update_values`. The filter, the model's table and connection, and `updated_at` work as they do in `update!`, but the compiler doesn't check the columns or values, so use it only when `update!` can't express the write. This one assumes `posts` has a JSON `options` column and an integer `score` column:

```rust
use laravel::db::{col, values};

Post::query()
    .filter(Post::votes.gt(100))
    .update_values(values! { "options->theme": "dark", score: col("votes") * 2 })
    .await?;
```

A model has `update_values` too. It updates the model's row, then reloads the model as [`refresh`](#reloading-from-the-database) does, so the model holds the values the database wrote:

```rust
post.update_values(values! { "options->theme": "dark" }).await?;
```

<a name="reloading-from-the-database"></a>
### Reloading from the database

After a query update, a listener, or another request changes a row, the model you hold still has the old values. `fresh` reads the model's row again and returns it, or `None` when the row is gone. `refresh` replaces the model with its row, and loads its [loaded relationships](model-relationships.md#eager-loading) again:

```rust
let latest: Option<Post> = post.fresh().await?;

post.refresh().await?;
```

<a name="deleting-models"></a>
## Deleting models

`delete` deletes the model's row. It takes the model by value, so you can't use the deleted model again:

```rust
post.delete().await?;
```

When you have only the keys, such as the IDs of the posts a user checked in a list, `destroy` deletes the models with those keys and returns how many it deleted. It loads each one first, so each model's [hooks](#hooks) and [events](#events) run, as with `delete`:

```rust
let deleted = Post::destroy([1, 2, 3]).await?;
```

To delete many rows without loading them, call `delete` on a query, such as `Post::query().filter(..).delete()`. It returns how many rows it deleted, and, like a [query update](#updating-many-rows), it runs no hooks and dispatches no events. A relationship's query works too. `post.tags().delete()` deletes the post's tags themselves, so to only unlink them, [`detach`](model-relationships.md#attaching-and-syncing-join-rows) them instead.

The query's ordering and limit pick the rows, so you may prune a table in batches. This deletes the 1,000 oldest posts:

```rust
let deleted = Post::query().oldest(Post::created_at).limit(1000).delete().await?;
```

A [query update](#updating-many-rows) orders and limits the same way. This publishes the ten oldest drafts:

```rust
let drafts = Post::query().filter(Post::published_at.is_null()).oldest(Post::created_at).limit(10);
update!(drafts { published_at: laravel::now() }).await?;
```

<a name="route-model-binding"></a>
## Route model binding

A route that shows or changes one model usually takes its key in the URL, such as `/posts/42`. Instead of looking up the post yourself, take it as a handler argument. Laravel finds it by the route parameter named after the model in snake case: `{post}` for `Post`, and `{blog_post}` for `BlogPost`. Define the route in a route file, and take the model in the handler:

```rust
// src/routes/web.rs
route.get("/posts/{post}", posts::show);
```

```rust
use laravel::inertia::{self, props};

use crate::models::Post;

pub async fn show(post: Post) -> laravel::Result<inertia::Response> {
    inertia::render("Posts/Show", props! { post })
}
```

The parameter holds the model's key, or the field that `route_key` names. A key with no row gives a 404, and so does one that doesn't parse, such as `/posts/hello` for an `i64` key.

A model is also a route parameter when you build URLs, so `url::route` and `Redirect::route` take it in place of its key:

```rust
Ok(Redirect::route(posts::show, &post)) // "/posts/42", or "/posts/hello-world" with route_key = "slug"
```

To bind two parameters of one model type, such as `/users/{user}/friends/{friend}`, take one as `user: User` and find the other with `request.model::<User>("friend").await?`.

<a name="customizing-the-key"></a>
### Customizing the key

Sometimes one route finds a model by another field. A blog may link to its posts by slug while the admin pages keep using the key. Name the field after a colon in the route's parameter, and the handler still takes `post: Post`:

```rust
// src/routes/web.rs
route.get("/blog/{post:slug}", blog::show);
route.get("/admin/posts/{post}", admin::posts::show);
```

The field's type parses the parameter, as the key's type does, so a field must hold text, an integer, a UUID, or a ULID. A route that names a field the model doesn't have fails with a 500 that names the field.

The placeholder decides what fills it when you build the URL, so the same post links to both routes:

```rust
url::route(blog::show, &post)?;         // "http://localhost/blog/hello-world"
url::route(admin::posts::show, &post)?; // "http://localhost/admin/posts/42"
```

When every route should find the model by the same field, set `route_key` on the model instead, as [Table and column names](#table-and-column-names) shows.

<a name="nested-models"></a>
### Nested models

A route can nest one model under another, such as `/users/{user}/blog/{post:slug}`. When the child's parameter has a [custom key](#customizing-the-key), as `{post:slug}` does, the post binds only when it belongs to the user. A request for another user's post gets a 404, the same as for a missing one, so two users may each have a post called `hello-world`:

```rust
route.get("/users/{user}/blog/{post:slug}", blog::show);

pub async fn show(user: User, post: Post) -> laravel::Result<inertia::Response> {
    inertia::render("Posts/Show", props! { user, post })
}
```

A child found by its key, as in `/users/{user}/posts/{post}`, binds on its own, so the route finds any post. To scope it to the user too, call `scope_bindings` on the route:

```rust
route.get("/users/{user}/posts/{post}", posts::show).scope_bindings();
```

To scope every route of a group, call `scope_bindings` before `group`:

```rust
route.scope_bindings().group(|route| {
    route.get("/users/{user}/posts/{post}", posts::show);
    route.get("/teams/{team}/members/{user}", members::show);
});
```

Laravel finds the post through a relationship between the two models. It looks first for the parent's [relationship](model-relationships.md) named after the child's parameter in the plural, such as `User::posts` for `{post}`. That relationship may be a `#[has_one]`, a `#[has_many]`, a `#[belongs_to_many]`, or a [through relationship](model-relationships.md#has-many-through). With `scope_bindings`, `/teams/{team}/members/{user}` binds only a member of the team, through the join table, and `/projects/{project}/deployments/{deployment}` binds only a deployment of one of the project's environments. When the parent has no relationship with that name, Laravel uses the child's `#[belongs_to]` relationship to the parent, or the only relationship between the two models. A relationship that picks [one of many](model-relationships.md#has-one-of-many) rows, such as `latest_order`, never scopes a binding. A [filtered relationship](model-relationships.md#filtered-relationships) holds some of the rows of an unfiltered one, so a team's `admins` doesn't get in the way of its `members`, and `/teams/{team}/members/{user}` still binds any member.

The parent is the parameter before the child, and its parameter names its model, as `{user}` names a `User`. A parameter such as `{author}` names the model of the child's relationship with that name, so this route finds the post among its author's posts when `Post` has an `author` relationship:

```rust
use laravel::model::{BelongsTo, model};

#[model]
pub struct Post {
    pub id: i64,
    pub author_id: i64,
    pub title: String,
    #[belongs_to]
    pub author: BelongsTo<User>,
}
```

```rust
route.get("/authors/{author}/posts/{post}", posts::show).scope_bindings();
```

The handler takes `post: Post`, and finds the author with `request.model::<User>("author").await?`.

When two models have more than one relationship and none is named after the parameters, the request fails with a 500 that lists them, so name one of them after the parameters. When no relationship connects the two models, the child binds without a scope.

To bind a child with a custom key on its own, call `without_scoped_bindings` on the route, or on a group before `group`. The route then finds any post with that slug:

```rust
route.get("/users/{user}/blog/{post:slug}", blog::show).without_scoped_bindings();
```

A route's own call wins over its group's, so one route in a `scope_bindings` group can call `without_scoped_bindings`, and the other way around.

<a name="hooks"></a>
## Hooks

Some rules apply to every write of a model, wherever the write comes from, such as a slug that always follows the article's title, or a locked article that nobody may change. Hooks run inside a model's own writes, before the row changes. A hook may change what's written, or return an error to stop the write, and the caller gets the error. Declare the model `#[model(hooks)]` and implement `Hooks`. Every method has a default that does nothing, so implement only the ones you need:

```rust
use laravel::model::{Changes, Draft, Hooks, model};
use laravel::str::Str;

#[model(hooks)]
pub struct Article {
    pub id: i64,
    pub title: String,
    pub slug: String,
    pub locked: bool,
}

impl Hooks for Article {
    async fn creating(article: &mut Draft<Self>) -> laravel::Result<()> {
        if let Some(slug) = article.get(Article::title).map(|title| title.slug()) {
            article.set(Article::slug, slug);
        }

        Ok(())
    }

    async fn updating(&mut self, changes: &Changes<Self>) -> laravel::Result<()> {
        if changes.has(Article::title) {
            laravel::abort_if(self.locked, 409)?;

            self.slug = self.title.slug();
        }

        Ok(())
    }

    async fn deleting(&self) -> laravel::Result<()> {
        laravel::abort_if(self.locked, 409)
    }
}
```

| Hook | Receives | Runs |
| --- | --- | --- |
| `creating` | A `Draft` of the columns about to be inserted | Before an insert |
| `updating` | The model with its changes, and the `Changes` | Before an update. The update also writes the changes the hook makes to the model |
| `deleting` | The model | Before the delete |

The slug needs both hooks. `creating` sets it from the new row's title, and `updating` sets it again when the title changes. `creating` receives a `Draft` instead of the model, because there's no model until the row is inserted. `draft.get(column)` returns the value the insert gives a column, or `None`, and `draft.set(column, value)` changes it.

<a name="events"></a>
## Events

After each write of one model, Laravel dispatches an [event](events.md): `Created<Post>`, `Updated<Post>`, or `Deleted<Post>`, from `laravel::model`. Listen for them to react to a write without changing the code that makes it, such as to send a welcome email when a user signs up:

```rust
// src/listeners/send_welcome_email.rs
use laravel::event::{Event, listener};
use laravel::model::Created;

use crate::models::User;

#[listener]
async fn send_welcome_email(event: Event<Created<User>>) -> laravel::Result<()> {
    let user = &event.model;

    // Send the welcome email to user.email...

    Ok(())
}
```

Each event has a `model` field. `Created` holds the row as the database stored it, and `Deleted` holds the model whose row is gone. Inside a [transaction](database.md#transactions), the listener waits until the transaction around the write commits, and doesn't run after a rollback, so the email never goes out for a user who doesn't exist. A listener marked [`#[listener(at_dispatch)]`](events.md#running-listeners-in-the-transaction) runs during the write instead, so its own writes roll back with the transaction.

`Updated` also has `changes`, the columns whose values changed:

```rust
use laravel::event::{Event, listener};
use laravel::model::Updated;

#[listener]
async fn verify_new_email(event: Event<Updated<User>>) -> laravel::Result<()> {
    if event.changes.has(User::email) {
        let previous: &str = event.changes.old(User::email);

        // Tell the previous address about the change...
    }

    Ok(())
}
```

`changes.new(column)` returns the new value. Iterating `changes` gives each changed column with its `column` name and its `old` and `new` values, which suits an audit log.

To send the email from a worker instead, mark the listener [`#[listener(queued)]`](events.md#queued-listeners). The queue stores the model's key. The worker reads the row again before the listener runs. In a queued listener, `changes` has the names of the changed columns but not their values, so call `changes.has(column)` or `changes.columns()`. A queued listener can't take `Deleted`, because its row is gone. [Jobs](queues.md#models-in-jobs) may hold models the same way.

<a name="muting-events"></a>
### Muting events

To write without dispatching events, such as in a seeder that shouldn't send email, call `quietly` on a create or an update, or call `delete_quietly`:

```rust
create!(Post { title: "Hello", user: &user }).quietly().await?;
update!(post { views += 1 }).quietly().await?;
post.delete_quietly().await?;
```

`model::without_events` mutes every model event in a block of work. Hooks still run, so a slug that `creating` sets is still written:

```rust
use laravel::model::{self, create};

model::without_events(async {
    create!(User { name: "Taylor", email: "taylor@laravel.com", password: "secret" }).await?;
    create!(User { name: "Abigail", email: "abigail@laravel.com", password: "secret" }).await?;

    Ok::<_, laravel::Error>(())
})
.await?;
```

<a name="which-writes-run-hooks-and-events"></a>
### Which writes run hooks and events

Hooks and events run for writes of one model. Query writes, `insert`, and `upsert` change rows without reading them as models, so they run neither:

| Write | Hooks | Event |
| --- | --- | --- |
| `create!`, `create`, lists, related models, and creates through a relationship | `creating` for each row | `Created` for each row |
| `first_or_create` and `update_or_create` | `creating` when they insert, `updating` when they update | `Created` when they insert, `Updated` when they change a row |
| `update!`, `update`, `increment`, and `decrement` | `updating` | `Updated` |
| `delete` and `destroy` | `deleting` | `Deleted` for each model |
| `insert`, `upsert`, `update_values`, and `update!`, `update`, and `delete` on a query | None | None |

<a name="testing"></a>
## Testing

In a test, create the rows you need with [factories](factories.md), make your request, then check the database with the [database assertions](testing.md#testing-the-database). Use [`refresh_database`](testing.md#refreshing-the-database) so each test starts from your migrations and its rows disappear when it ends:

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

Auto-increment keys keep counting from one test to the next, so assert the keys of the rows you created, as above, rather than fixed ones such as `1`.
