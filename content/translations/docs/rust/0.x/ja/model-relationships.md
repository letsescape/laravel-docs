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
テーブルは互いに関連することが多く、ブログ投稿には著者や複数のコメントがあります。リレーションを [models](models.md) に一度宣言すれば、JOIN クエリを手書きせずに関連モデルの読み込み、絞り込み、作成ができます。

<!-- A relationship is a field on a model annotated with an attribute such as `#[belongs_to]` or `#[has_many]`. For example, this `Post` belongs to a user and has many comments: -->
リレーションは `#[belongs_to]` や `#[has_many]` などの属性を付けたモデルのフィールドです。次の `Post` は一人のユーザーに属し、複数のコメントを持ちます。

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
宣言したリレーションは、モデルのクエリ時に Eager Loading できます。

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
リレーションがバックグラウンドで遅延ロードされることはありません。必要なリレーションは `with` で事前にロードする（または `post.comments()` などのメソッドで直接クエリする）ことで、意図しない N+1 クエリを設計上防ぎます。

<a name="declaring-relationships"></a>
<!-- ## Declaring relationships -->
## Declaring relationships

<!-- Annotate a model field with the relationship attribute and its matching wrapper type (`#[belongs_to]` with `BelongsTo<User>`, or `#[has_many]` with `HasMany<Comment>`). Relationship fields are not database columns, and queries return them unloaded by default until you request them through [eager loading](#eager-loading). -->
モデルのフィールドに、リレーション属性とそれに対応するラッパー型（`#[belongs_to]` と `BelongsTo<User>`、または `#[has_many]` と `HasMany<Comment>`）を指定します。リレーションフィールドはデータベースのカラムではなく、[eager loading](#eager-loading) で要求するまでは、クエリはデフォルトでそれらを未ロードの状態で返します。

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- A `#[has_many]` relationship connects a parent model to any number of child records. For example, a user has many posts where each post's `user_id` column stores the user's primary key. By default, Laravel expects the foreign key on the child table to match the parent struct's snake-case name plus `_id` (`user_id` for `User`, `blog_post_id` for `BlogPost`): -->
`#[has_many]` は親モデルを任意の数の子レコードに結び付けます。たとえばユーザーは複数の投稿を持ち、各投稿の `user_id` にユーザーの主キーを保存します。デフォルトの外部キーは親構造体のスネークケース名に `_id` を加えたもので、`User` は `user_id`、`BlogPost` は `blog_post_id` です。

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
`#[has_one]` リレーションも、親ごとに関連する行が最大1行存在する場合（たとえば、`user_id` カラムを持つ `Profile`）に同じ命名規則に従います。レコードが存在しない可能性がある場合は、対象の型を `Option` でラップしてください（`HasOne<Option<Profile>>`）。省略不可の `HasOne<Profile>` をロードすると、プロフィールが見つからない場合に失敗するためです。

```rust
#[has_one]
pub profile: HasOne<Option<Profile>>,
```

<!-- If the foreign key or parent key uses a non-default column name, override them with `foreign_key` and `local_key`. For example, this matches posts whose `author_email` column equals the user's `email`: -->
外部キーや親キーのカラム名が標準と異なる場合は、`foreign_key` と `local_key` で指定します。次の例は投稿の `author_email` とユーザーの `email` を照合します。

```rust
#[has_many(foreign_key = "author_email", local_key = "email")]
pub authored_posts: HasMany<Post>,
```

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- A `#[belongs_to]` relationship is the inverse of `#[has_one]` and `#[has_many]`, linking a foreign key column on the current model to another model's primary key. By convention, Laravel appends `_id` to the field name, so `user` reads `user_id`: -->
`#[belongs_to]` は `#[has_one]` と `#[has_many]` の逆で、現在のモデルの外部キーを別モデルの主キーに結び付けます。規約ではフィールド名に `_id` を追加するため、`user` は `user_id` を読みます。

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
上記の `editor_id` のように外部キーが nullable、または参照先が存在しない可能性がある場合は `BelongsTo<Option<User>>` を使います。非オプションの `BelongsTo<User>` は親行がないと Eager Loading 時にエラーを返します。

<!-- If your table uses non-standard column names, specify them explicitly. `foreign_key` is the column on this model, and `owner_key` is the referenced column on the related model. Here, `author` matches the post's `author_email` column against the user's `email` column: -->
非標準のカラム名は明示します。`foreign_key` はこのモデルのカラム、`owner_key` は関連モデルの参照先カラムです。ここでは `author` が投稿の `author_email` とユーザーの `email` を照合します。

```rust
#[belongs_to(foreign_key = "author_email", owner_key = "email")]
pub author: BelongsTo<User>,
```

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- Many-to-many relationships connect models in both directions through an intermediate join table. For example, a post may have many tags, and each tag may belong to many posts: -->
多対多のリレーションは中間の結合テーブルでモデルを双方向に結び付けます。たとえば投稿は複数のタグを持ち、各タグは複数の投稿に属せます。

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
デフォルトの結合テーブル名は、両モデルのスネークケース名をアルファベット順にアンダースコアで連結します。`Post` と `Tag` は `post_tag` を使い、外部キーは各モデル名に `_id` を付けた `post_id` と `tag_id` になります。

<!-- Create the join table in a [migration](migrations.md), adding a unique index on the pair of foreign keys so the same tag cannot be attached to a post twice: -->
[migration](migrations.md)で結合テーブルを作成し、同じタグを投稿に2回関連付けられないように、外部キーの組み合わせにユニークインデックスを追加します:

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
結合テーブル名やカラム名をカスタマイズするには、属性の引数として指定します:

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
関連行が複数ある場合、ユーザーの最新注文など代表的な一件へ簡単にアクセスしたいことがあります。`#[has_many]` と併せて `#[has_one(latest_of_many)]` を宣言します。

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
`latest_of_many` は主キーが最大の注文、`oldest_of_many` は最小の注文を選びます。全ユーザーに注文がある保証がなければ `HasOne<Option<Order>>` として宣言します。

<!-- To order by a timestamp or other column instead of the primary key, pass the column to `latest_of_many` or `oldest_of_many`: -->
主キー以外のタイムスタンプなどで並べる場合は、`latest_of_many` または `oldest_of_many` にカラムを渡します。

```rust
#[has_one(latest_of_many = Order::placed_at)]
pub latest_order: HasOne<Option<Order>>,
```

<!-- To select a record by the largest or smallest value of a column (like a user's largest order by price), use `of_many` with `max` or `min`: -->
カラムの最大値または最小値でレコードを選択するには（たとえば、あるユーザーの価格が最も高い注文）、`of_many` を `max` または `min` とともに使用します。

```rust
#[has_one(of_many(Order::price, max))]
pub largest_order: HasOne<Option<Order>>,
```

<!-- Ties are broken by the larger primary key for `max` and `latest_of_many`, and by the smaller primary key for `min` and `oldest_of_many`. Rows where the ordering column is `NULL` are excluded. `#[morph_one]` and `#[has_one_through]` accept the same options (`#[morph_one(Image::imageable, latest_of_many)]`). -->
値が同じ場合、`max` と `latest_of_many` では主キーが大きい方が、`min` と `oldest_of_many` では主キーが小さい方が選ばれます。並べ替えに使うカラムが `NULL` の行は除外されます。`#[morph_one]` と `#[has_one_through]` も同じオプションを受け付けます（`#[morph_one(Image::imageable, latest_of_many)]`）。

<!-- A has-one-of-many relationship works like any other `#[has_one]` with `with`, `with_count`, and `has_where`. Conditions apply specifically to the single selected row, so this query finds users whose latest order is pending rather than users who have any pending order: -->
has-one-of-many リレーションは、ほかの `#[has_one]` と同様に、`with`、`with_count`、`has_where` とともに使用できます。条件は選択された単一の行に対してのみ適用されるため、このクエリは保留中の注文があるユーザーではなく、最新の注文が保留中のユーザーを検索します。

```rust
use crate::models::{Order, User};

let waiting = User::query()
    .has_where(User::latest_order, Order::status.eq("pending"))
    .with(User::latest_order)
    .get()
    .await?;
```

<!-- [Constrained eager loads](#constraining-eager-loads) also apply after the row is chosen: `User::latest_order.query(|orders| orders.filter(..))` picks the latest order first and loads it only if it satisfies the filter. If you want the latest order *among* rows matching a condition (like the latest paid order), declare a [`filter`](#filtered-relationships) on the relationship attribute so the filter runs before the selection. -->
[Constrained eager loads](#constraining-eager-loads) も行の選択後に適用されます。`User::latest_order.query(|orders| orders.filter(..))` はまず最新の注文を選び、その注文がフィルターの条件を満たす場合にのみロードします。条件に一致する行の*中で*最新の注文（たとえば、支払い済みの最新の注文）が必要な場合は、リレーション属性に [`filter`](#filtered-relationships) を宣言して、選択前にフィルターが実行されるようにします。

<a name="has-many-through"></a>
<!-- ### Has one through and has many through -->
### Has one through and has many through

<!-- A through relationship reaches distant rows via an intermediate model. For example, suppose a project has many environments and each environment has many deployments. Even though `deployments` does not reference `projects` directly, a project can query all of its deployments through its environments: -->
through リレーションは中間モデルを経由して離れた行へアクセスします。プロジェクトに複数の環境、各環境に複数のデプロイがあるとします。`deployments` が `projects` を直接参照していなくても、環境を通して全デプロイをクエリできます。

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
`#[has_many_through]` は、親から中間モデルへのリレーション、続いて中間モデルから対象モデルへのリレーションという、既存の2つのリレーションを参照します。どちらの段階も `#[has_one]`、`#[has_many]`、`#[morph_one]`、または `#[morph_many]` にできます（[has-one-of-many](#has-one-of-many) リレーションを除く）。キーはこれら2つのリレーションから継承されるため、through 属性はキーのオプションを受け付けません。

<!-- `#[has_one_through]` follows the same pattern when at most one related row exists, like reaching a car's owner through a mechanic's car: -->
`#[has_one_through]` も、整備士の車を通じてその車の所有者を取得する場合のように、関連する行が最大で1つの場合には同じパターンに従います。

```rust
#[has_one]
pub car: HasOne<Option<Car>>,
#[has_one_through(Mechanic::car, Car::owner)]
pub car_owner: HasOneThrough<Option<Owner>>,
```

<!-- To pick one of many rows through the intermediate model (for example, a project's latest deployment across all environments), place the [`latest_of_many`](#has-one-of-many) option directly on `#[has_one_through]` rather than referencing a `latest_of_many` relationship as the second step: -->
中間モデルを通じて複数の行から1つを選ぶには（たとえば、プロジェクトのすべての環境にわたる最新のデプロイ）、2番目のステップで `latest_of_many` リレーションシップを参照するのではなく、[`latest_of_many`](#has-one-of-many) オプションを `#[has_one_through]` に直接指定します。

```rust
#[has_one_through(
    Project::environments,
    Environment::deployments,
    latest_of_many,
)]
pub latest_deployment: HasOneThrough<Option<Deployment>>,
```

<!-- A through relationship queries and eager-loads like `#[has_many]` or `#[has_one]`: `project.deployments` reads loaded deployments, `project.deployments()` builds a query, and `Project::deployments` works with `with`, `has`, and `with_count`. Because the query joins the intermediate table, you may also filter on its columns (for example, fetching only deployments in the production environment): -->
through リレーションのクエリと Eager Loading は `#[has_many]` や `#[has_one]` と同様です。`project.deployments` は読込済みデプロイ、`project.deployments()` はクエリの構築、`Project::deployments` は `with`、`has`、`with_count` に使います。中間テーブルを JOIN するため、本番環境のデプロイだけ取得するなど、そのカラムでも絞り込めます。

```rust
let deployments = project
    .deployments()
    .filter(Environment::name.eq("production"))
    .get()
    .await?;
```

<!-- A through relationship is read-only because it cannot determine which intermediate environment should own a new deployment. Create deployments through their environment instead (`create!(environment.deployments() { .. })`). Attempting to create through `project.deployments()` fails before inserting anything and returns an error naming `Environment::deployments`. -->
through リレーションシップは、新しいデプロイをどの中間環境に属させるべきか判断できないため、読み取り専用です。代わりに、デプロイが属する環境を通じて作成してください（`create!(environment.deployments() { .. })`）。`project.deployments()` を通じて作成しようとすると、何も挿入される前に失敗し、`Environment::deployments` を明示したエラーが返されます。

<a name="filtered-relationships"></a>
<!-- ### Filtered relationships -->
### Filtered relationships

<!-- Sometimes you want a named relationship that exposes only a subset of related rows, such as a user's published posts or admin roles. Pass a `filter` condition to the relationship attribute alongside the unfiltered relationship: -->
公開済み投稿や管理者ロールなど、関連行の一部だけを表す名前付きリレーションが必要な場合があります。フィルターなしのリレーションと併せて、属性に `filter` 条件を指定します。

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
Laravelは、リレーションのレコードをクエリ、カウント、またはロードするたびに、そのフィルタを適用します。たとえば、`with(User::published_posts)`は公開済みの投稿のみをロードしますが、何も公開していないユーザーも返します。

<!-- To eager load a relationship and exclude models that have no related records, use `with_required`. Here, Laravel retrieves only users with at least one published post and loads their published posts: -->
リレーションをEagerロードし、関連レコードのないモデルを除外するには、`with_required`を使用します。ここでは、Laravelは公開済みの投稿が少なくとも1件あるユーザーのみを取得し、その公開済みの投稿をロードします:

```rust
use crate::models::User;

let authors = User::query()
    .with_required(User::published_posts)
    .get()
    .await?;
```

<!-- The `filter` expression uses typed columns like `query().filter(...)`, so column names and value types are verified at compile time. You may combine conditions with `&` or call a [scope](models.md#scopes) like `filter = Post::published()`. Every relationship attribute except `#[morph_to]` supports `filter`. -->
`filter` 式は `query().filter(...)` のような型付きカラムを使用するため、カラム名と値の型はコンパイル時に検証されます。`&` で条件を組み合わせたり、`filter = Post::published()` のような [scope](models.md#scopes) を呼び出したりできます。`#[morph_to]` を除くすべてのリレーションシップ属性が `filter` をサポートしています。

<!-- #### Filtering join-row columns -->
#### Filtering join-row columns

<!-- On `#[belongs_to_many]`, `filter` may also constrain columns on the [join row](#defining-join-row-models). For example, this relationship returns only roles where the user's `role_user` membership has `level = "admin"`: -->
`#[belongs_to_many]` の `filter` は [join row](#defining-join-row-models) のカラムも絞れます。次の例は `role_user` のメンバーシップが `level = "admin"` のロールのみ返します。

```rust
#[belongs_to_many(filter = Membership::level.eq("admin"))]
pub admin_roles: BelongsToMany<Role, Membership>,
```

<!-- #### Creating and updating through filtered relationships -->
#### Creating and updating through filtered relationships

<!-- When you create records through a filtered relationship, Laravel automatically populates any columns constrained with `eq` so the inserted row satisfies the filter: -->
フィルター付きリレーションから作成すると、Laravel は `eq` で制約したカラムを自動設定し、挿入行がフィルターを満たすようにします。

```rust
use laravel::model::create;

// Automatically sets `approved` to `true`...
let comment = create!(post.approved_comments() { body: "Thanks!" }).await?;

// Automatically sets `level` to `"admin"` on the join row...
user.admin_roles().attach(&role).await?;
```

<!-- Non-equality filters like `!Post::published_at.is_null()` are not populated automatically, so a post created via `user.published_posts()` remains a draft unless you set `published_at` yourself. -->
`!Post::published_at.is_null()` のような等価条件以外のフィルターでは値が自動的に設定されないため、`user.published_posts()` を通じて作成した投稿は、`published_at` を自分で設定しない限り下書きのままです。

<!-- On a filtered `#[belongs_to_many]` relationship, Laravel only updates or removes join rows that match the filter: -->
フィルタ付きの`#[belongs_to_many]`リレーションでは、Laravelはフィルタに一致する中間テーブルの行のみを更新または削除します:

```rust
// Replaces only the user's admin roles, leaving non-admin roles intact...
user.admin_roles().sync(&input.role_ids).await?;
```

<!-- Because a user has only one `role_user` row per role, calling `attach` on a role the user already holds at another level violates the unique index. To promote an existing membership instead, update the join row through the unfiltered relationship: -->
ユーザーは各ロールにつき `role_user` 行を一つだけ持つため、別のレベルですでに持つロールへ `attach` すると一意制約に違反します。既存の所属を昇格するには、フィルターなしのリレーションで結合行を更新します。

```rust
use laravel::model::joined;

user.roles()
    .update_join_row(&role, joined!(Membership { level: "admin" }))
    .await?;
```

<!-- #### Combining filters with other relationships -->
#### Combining filters with other relationships

<!-- You may combine `filter` with [has-one-of-many](#has-one-of-many) and [through relationships](#has-many-through): -->
`filter` は [has-one-of-many](#has-one-of-many) や [through relationships](#has-many-through) と組み合わせられます。

```rust
// Selects the latest published post...
#[has_one(latest_of_many, filter = !Post::published_at.is_null())]
pub latest_published_post: HasOne<Option<Post>>,

// Fetches comments only on the user's published posts...
#[has_many_through(User::published_posts, Post::comments)]
pub published_comments: HasManyThrough<Comment>,
```

<!-- [Nested route bindings](models.md#nested-models) scoped through a filtered relationship also resolve only matching rows. -->
フィルター付きリレーションでスコープした [Nested route bindings](models.md#nested-models) も、一致する行だけを解決します。

<a name="querying-related-models"></a>
<!-- ## Querying related models -->
## Querying related models

<!-- Calling a relationship as a method returns a query builder already scoped to that parent model. For example, `user.posts()` returns a `db::Builder<Post>` restricted to that user's posts, supporting every [query builder](queries.md) clause. This handler returns the signed-in user's drafts, newest first: -->
リレーションをメソッドとして呼ぶと、親モデルにスコープされたクエリビルダを返します。`user.posts()` はそのユーザーの投稿に限定した `db::Builder<Post>` を返し、全 [query builder](queries.md) 句を使えます。次のハンドラーはログインユーザーの下書きを新しい順に返します。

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
関連行のカウントや削除も同じパターンです。

```rust
let count = user.posts().count().await?;

user.posts().filter(Post::votes.lt(-10)).delete().await?;
```

<!-- Because Laravel wraps each `filter` call in its own parentheses, combining conditions with `|` still restricts results to that user's posts: `user.posts().filter(Post::votes.gt(100) | Post::title.eq("Hello"))` will never match another user's post. -->
Laravel は各 `filter` を括弧で囲むため、`|` で組み合わせても対象はそのユーザーの投稿に限定されます。`user.posts().filter(Post::votes.gt(100) | Post::title.eq("Hello"))` が別ユーザーの投稿に一致することはありません。

<!-- On a `#[belongs_to_many]` relationship, the method returns `model::ManyToMany`, which exposes both [join-table writes](#attaching-and-syncing-join-rows) and shortcuts like `get()` and `count()`. To chain additional query clauses such as `filter` or `order_by`, call `query()` first: -->
`#[belongs_to_many]` のメソッドは `model::ManyToMany` を返し、[join-table writes](#attaching-and-syncing-join-rows) と `get()`、`count()` などを提供します。`filter` や `order_by` などをつなぐ前には `query()` を呼びます。

```rust
let post = Post::find_or_fail(1).await?;

let tags = post.tags().query().order_by(Tag::name).get().await?;
```

<a name="filtering-by-related-rows"></a>
<!-- ## Filtering by related rows -->
## Filtering by related rows

<!-- You can filter a model query based on whether related records exist using `has`, `has_where`, `doesnt_have`, and `doesnt_have_where`: -->
`has`、`has_where`、`doesnt_have`、`doesnt_have_where` で関連レコードの有無によってモデルを絞れます。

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
`User::posts.exists()` は同じ検査を組合せ可能な `db::Condition` にし、`|`、`&`、`!` で結合したり `has_where` に入れられます。次の例は投稿を持つか `@laravel.com` アドレスを持つユーザーと、コメント付き投稿を一件以上持つユーザーを探します。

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
`exists_where` は `has_where` の条件形式を作り、`|` などと組み合わせられます。次の例は投票数が 10 を超える投稿、または `@laravel.com` アドレスを持つユーザーを探します。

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
関連する行が少なくとも1つあるかどうかの確認だけでは不十分な場合（たとえば、投稿が3件以上ある著者を一覧表示するランキング）には、`User::posts.count()` を使用して数値と比較します。

```rust
use crate::models::{Post, User};

let prolific = User::query()
    .filter(User::posts.count().ge(3))
    .get()
    .await?;
```

<!-- To count only related rows matching a condition, use `count_where`. For example, this finds users who have at least three posts with more than 10 votes: -->
条件に合う関連行だけを数えるには `count_where` を使います。次の例は投票数が 10 を超える投稿を三件以上持つユーザーを探します。

```rust
let popular = User::query()
    .filter(User::posts.count_where(Post::votes.gt(10)).ge(3))
    .get()
    .await?;
```

<!-- Because count comparisons return a standard `db::Condition`, you can combine them with `|` or nest them inside `has_where`. These queries find users who have either exactly one post or a `@laravel.com` address, and users who have a post with at least five comments: -->
件数比較は通常の `db::Condition` を返すので、`|` で結合したり `has_where` に入れられます。次の例は投稿がちょうど一件またはアドレスが `@laravel.com` のユーザーと、コメントが五件以上の投稿を持つユーザーを探します。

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
`order_by` にリレーションの件数を渡して関連レコード数で並べることもできます。次の例は投稿数の多い上位十人を取得します。

```rust
let busiest = User::query()
    .order_by(User::posts.count().desc())
    .limit(10)
    .get()
    .await?;
```

<!-- Relationship counts support `eq`, `ne`, `lt`, `le`, `gt`, `ge`, and `between` with whole numbers. You may also filter and sort by a relationship's [sum, average, minimum, or maximum](#other-aggregate-functions). -->
リレーションの件数では、非負の整数に対して`eq`、`ne`、`lt`、`le`、`gt`、`ge`、`between`を使用できます。また、リレーションの[sum, average, minimum, or maximum](#other-aggregate-functions)でフィルタリングやソートを行うこともできます。

<a name="eager-loading"></a>
<!-- ## Eager loading -->
## Eager loading

<!-- Suppose you list 25 posts alongside each author's name. Querying each post's author inside the loop would run 26 queries: one for the posts and one per author. Eager loading reduces this to two queries. Pass a relationship to `with` to load it across every model returned by the query: -->
25 件の投稿と著者名を表示するとします。ループ内で著者をクエリすると投稿用一回と著者ごとの計 26 回になります。Eager Loading はこれを二回に減らします。`with` にリレーションを渡し、結果の全モデルで読み込みます。

```rust
use crate::models::Post;

let posts = Post::query().with(Post::user).get().await?;

for post in &posts {
    println!("{} by {}", post.title, post.user.name);
}
```

<!-- Laravel runs the `posts` query first, then runs a single query to fetch all referenced users and populates each post's `user` field. To eager-load multiple relationships at once, pass them as a tuple (one query runs per relationship): -->
Laravel は `posts` を先に取得し、参照する全ユーザーを一つのクエリで読んで各投稿の `user` に入れます。複数をまとめて読むにはタプルで渡します（リレーションごとに一回のクエリ）。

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
関連モデルのリレーションも読むには、リレーション記述子に `with` をつなぎます。次の例は各ユーザーの投稿と、投稿のコメントとタグを読みます。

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
著者一覧に公開済みの投稿のみを表示する場合があります。すべてのユーザーについて、その投稿をロードするには`with_where`を使用します。何も公開していないユーザーも、投稿のリストが空の状態で一覧に表示されます:

```rust
use crate::models::{Post, User};

let users = User::query()
    .with_where(User::posts, Post::published_at.is_not_null())
    .get()
    .await?;
```

<!-- To list only users who have at least one post, use `with_required`. Laravel loads all of their posts, including drafts: -->
投稿が少なくとも1件あるユーザーのみを一覧表示するには、`with_required`を使用します。Laravelは下書きを含む、そのユーザーのすべての投稿をロードします:

```rust
let authors = User::query().with_required(User::posts).get().await?;
```

<!-- If the directory should include only authors with at least one published post, use `with_required_where`. Laravel applies the condition both when finding authors and when loading their posts, so drafts never appear: -->
公開済みの投稿が少なくとも1件ある著者のみを一覧に含めるには、`with_required_where`を使用します。Laravelは著者の検索時と投稿のロード時の両方に条件を適用するため、下書きは表示されません:

```rust
let authors = User::query()
    .with_required_where(User::posts, Post::published_at.is_not_null())
    .get()
    .await?;
```

<!-- To sort or limit the posts as well, pass a closure to the relationship's `query` method. For example, this loads each user's three most recent published posts: -->
投稿の並べ替えや件数の制限も行うには、リレーションの`query`メソッドにクロージャを渡します。たとえば、以下は各ユーザーの公開済み投稿のうち、最新の3件をロードします:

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
Eager Loading 内の `limit` と `offset` は親レコード単位なので、各ユーザーに最大三件が返ります。選択を確定的にするため、制限するときは常に `order_by` を含めてください。

<!-- You may chain `with` and `query` in either order and nest constraints at multiple levels. For example, this loads each user's three most recent published posts along with only the approved comments on those posts: -->
`with` と `query` はどちらの順でもつなげられ、複数階層に制約を置けます。次の例は各ユーザーの最新の公開投稿三件と、それらの承認済みコメントだけを読みます。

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
レコード自体を読まずに件数を取得するには、クエリで `with_count` を呼び、リレーションフィールドの `count()` で読みます。

```rust
use crate::models::Post;

let posts = Post::query().with_count(Post::comments).get().await?;

for post in &posts {
    println!("{} has {} comments", post.title, post.comments.count());
}
```

<!-- Use `with_count_where` to count only the rows that meet a condition. For example, this counts each post's approved comments: -->
条件を満たす行のみをカウントするには、`with_count_where`を使用します。たとえば、以下は各投稿の承認済みコメントをカウントします:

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
Laravel は関連行を読まずにカラムの合計、平均、最小、最大も計算できます。著者一覧なら `with_sum`、`with_max`、`with_min`、`with_avg` を呼び、フィールドの対応メソッドで読むことで、ユーザーごとの総投票数や最新公開日時を取得できます。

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
返却型は集計とカラムの型で決まります。

<!--
| Method | Columns | Return type |
| --- | --- | --- |
| `sum(column)` | Numeric columns | `i64` for integers, `f64` for floats, `Decimal` for decimals (`0` when no related rows exist) |
| `avg(column)` | Numeric columns | `Option<f64>` |
| `max(column)`, `min(column)` | Numbers, text, dates, and times | `Option<T>` for the column's inner type |
-->
| メソッド | カラム | 戻り値の型 |
| --- | --- | --- |
| `sum(column)` | 数値型のカラム | 整数の場合は`i64`、浮動小数点数の場合は`f64`、小数の場合は`Decimal`（関連する行が存在しない場合は`0`） |
| `avg(column)` | 数値型のカラム | `Option<f64>` |
| `max(column)`, `min(column)` | 数値、テキスト、日付、時刻 | カラムの内部型に対する `Option<T>` |

<!-- You may also call `sum`, `avg`, `min`, or `max` on the relationship itself to sort or filter the parent query (using the same comparisons as [relationship counts](#filtering-by-the-number-of-related-rows)). For models with no related rows, `sum` evaluates to `0` while `avg`, `min`, and `max` evaluate to `NULL`, so add `.has(...)` when you want to exclude them: -->
リレーション自体に対して`sum`、`avg`、`min`、`max`を呼び出し、親クエリのソートやフィルタリングを行うこともできます（[relationship counts](#filtering-by-the-number-of-related-rows)と同じ比較を使用します）。関連する行がないモデルでは、`sum`は`0`に評価され、`avg`、`min`、`max`は`NULL`に評価されるため、これらのモデルを除外する場合は`.has(...)`を追加します：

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
`with_exists` で関連行の存在を調べ、`exists()` で真偽値を読みます。`with_count` 同様、単一リレーションかタプルを受け取ります。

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
制約付きのリレーションシップはすべての集計メソッドで使用でき、`with_max(User::roles, Membership::expires_at)`のように[join-row columns](#defining-join-row-models)を集計することもできます。1つのリレーションシップフィールドには、計算された複数の集計値を同時に格納できます（たとえば、`with_count(User::posts)`と`with_sum(User::posts, Post::votes)`の両方）。

<!-- Because model queries hydrate every column of the model, they do not expose `select` or `add_select`. These relationship aggregate methods cover most summary views; for arbitrary custom projections, query [`db::table`](queries.md#retrieving-rows) into a struct deriving `db::FromRow`. -->
モデルクエリはモデルのすべてのカラムに値を読み込むため、`select`や`add_select`を公開していません。これらのリレーションシップ集計メソッドは、ほとんどのサマリービューに対応しています。任意のカスタムプロジェクションを使用する場合は、[`db::table`](queries.md#retrieving-rows)をクエリし、結果を`db::FromRow`を導出する構造体に読み込んでください。

<a name="loading-into-models-you-already-have"></a>
<!-- ### Loading into models you already have -->
### Loading into models you already have

<!-- When you already hold a model (like one injected via [route model binding](models.md#route-model-binding)) or a `Vec` of models, call `load` with any relationship or tuple accepted by `with`: -->
モデル（[route model binding](models.md#route-model-binding)経由で注入されたものなど）またはモデルの`Vec`をすでに保持している場合は、`with`が受け付ける任意のリレーションシップまたはタプルを指定して`load`を呼び出してください。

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
公開済みの投稿のみを読み込むには、単一のユーザーまたはユーザーのリストに対して`load_where`を呼び出します。

```rust
users.load_where(User::posts, Post::published_at.is_not_null()).await?;
```

<!-- To sort or limit the posts as well, pass a [constrained relationship](#constraining-eager-loads) to `load`: -->
投稿の並べ替えや件数の制限も行うには、[constrained relationship](#constraining-eager-loads)を`load`に渡します。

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
`load` は常にクエリして以前の値を置き換えます。ロード済みの可能性があれば `load_missing` を使います。著者付き投稿を表示するヘルパで、一部の呼び出し元が `Post::user` を取得済みなら、`load_missing` は不足分だけをクエリし、全件揃っていればクエリ自体を省きます。

```rust
use laravel::inertia::{self, Page, props};

use crate::models::Post;

pub async fn render_feed(mut posts: Vec<Post>) -> laravel::Result<Page> {
    posts.load_missing(Post::user).await?;

    Ok(inertia::render("Posts/Feed", props! { posts }))
}
```

<!-- Nested relationships also skip already-loaded relations at each level. This loads posts for users that haven't loaded them yet, then loads comments for every post missing them, including posts that were already loaded: -->
ネストしたリレーションでも各階層でロード済みを省きます。次の例は未取得のユーザーの投稿を読み、その後、以前から読み込み済みの投稿も含め、コメントが未取得の全投稿についてコメントを読みます。

```rust
users.load_missing(User::posts.with(Post::comments)).await?;
```

<!-- #### Loading counts and aggregates -->
#### Loading counts and aggregates

<!-- `load_count` counts related rows on models you already hold, mirroring `with_count` on queries. `load_exists`, `load_sum`, `load_max`, `load_min`, and `load_avg` also work on single models and `Vec` slices. This handler shows a user from route model binding with their post count and total votes: -->
`load_count` は取得済みモデルの関連行を数え、クエリの `with_count` に対応します。`load_exists`、`load_sum`、`load_max`、`load_min`、`load_avg` も単一モデルと `Vec` スライスで使えます。次のハンドラーはルートモデルバインディングのユーザーと投稿数、総投票数を表示します。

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
読み込み済みのリレーションフィールドにも呼べます。たとえばユーザーの投稿を読んだ後、投稿ごとのコメント数を取得できます。

```rust
user.load(User::posts).await?;
user.posts.load_count(Post::comments).await?;
```

<!-- Having a count from [`with_count`](#counting-related-rows) does not mark the relationship itself as loaded, so `load_missing` will still load the related models. Constraints passed to `load_missing` apply only to models that do not yet have the relationship loaded; models that already hold loaded records keep them unchanged unless you call `load`. -->
[`with_count`](#counting-related-rows) の件数があってもリレーション自体はロード済みとならず、`load_missing` はモデルを取得します。`load_missing` の制約は未ロードのモデルだけに適用され、ロード済みは `load` を呼ばない限り保持されます。

<a name="reading-loaded-relationships"></a>
<!-- ### Reading loaded relationships -->
### Reading loaded relationships

<!-- Once loaded, a relationship field dereferences directly to its underlying value (`User` for `BelongsTo<User>`, `&[Comment]` for `HasMany<Comment>`): -->
ロード済みフィールドは内部の値へ直接逆参照できます。`BelongsTo<User>` なら `User`、`HasMany<Comment>` なら `&[Comment]` です。

```rust
let post = Post::query().with((Post::user, Post::comments)).find_or_fail(1).await?;

let author = &post.user.name;
let count = post.comments.len();

for comment in &post.comments {
    // ...
}
```

<!-- Accessing a relationship that has not been loaded panics with a message naming the missing eager load: -->
未ロードのリレーションにアクセスすると、不足する Eager Loading を示すメッセージでパニックになります。

```text
Post::comments isn't loaded; add `.with(Post::comments)` to the query
```

<!-- When a relationship might or might not have been loaded, check `is_loaded()` or read it safely with `try_loaded()`, which returns `Option<&T>` without panicking: -->
ロード済みか不明なら `is_loaded()` を確認するか、パニックせず `Option<&T>` を返す `try_loaded()` で安全に読みます。

```rust
if post.user.is_loaded() {
    println!("Author: {}", post.user.name);
}

if let Some(comments) = post.comments.try_loaded() {
    println!("{} comments loaded", comments.len());
}
```

<!-- If you loaded a relationship rather than calling `with_count` or `with_exists`, `post.comments.count()` and `post.comments.exists()` still work by inspecting the loaded records. Reading any other aggregate (`sum`, `max`, `min`, or `avg`) that was not requested panics with the exact call to add (for example, ``add `.with_max(User::posts, Post::votes)` to the query``). -->
`with_count`や`with_exists`を呼び出す代わりにリレーションシップを読み込んだ場合でも、`post.comments.count()`と`post.comments.exists()`は読み込まれたレコードを調べることで動作します。要求していないその他の集計値（`sum`、`max`、`min`、または`avg`）を読み取ると、追加すべき具体的な呼び出し（たとえば、``add `.with_max(User::posts, Post::votes)` to the query``）を示してパニックが発生します。

<a name="creating-related-models"></a>
<!-- ## Creating and updating related models -->
## Creating and updating related models

<!-- To insert a child record belonging to an existing parent, pass the parent's relationship query to `create!`. Laravel populates the foreign key (`post_id`) automatically: -->
既存の親に属する子レコードを挿入するには、親のリレーションクエリを `create!` に渡します。Laravel は外部キー（`post_id`）を自動設定します。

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
リレーションからの作成では [fill struct](models.md#fill-structs)（`create!(post.comments() { ..input })`）やレコードのリストも使えます。

```rust
let comments = create!([
    post.comments() { body: "One", user: &user },
    post.comments() { body: "Two", user: &user },
])
.await?;
```

<!-- On a `#[belongs_to_many]` relationship, `create!` inserts both the new related model and its linking row in the join table: -->
`#[belongs_to_many]` の `create!` は新しい関連モデルと結合テーブルのリンク行を両方挿入します。

```rust
let tag = create!(post.tags() { name: "Rust" }).await?;
```

<!-- When you need to build the insert dynamically, call `post.comments().create()` for a pre-populated create builder, or `create_many` to insert a list of builders or fill structs inside one transaction: -->
挿入を動的に構築する場合は、値が設定済みの作成ビルダを得る `post.comments().create()`、またはビルダや fill 構造体のリストを一つのトランザクションで挿入する `create_many` を呼びます。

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
リレーションフィールドに構造体リテラルを入れ子にすると、一回の `create!` で親と関連モデルを挿入できます。すべて同一トランザクションで実行され、メモリ内のリレーションもハイドレーションされます。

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
ネストした作成やバッチでの作成について詳しくは、[Creating related models together](models.md#creating-related-models-together)を参照してください。

<!-- To reassign a `#[belongs_to]` relationship to a different parent (for example, transferring a post to another author), assign the new parent model inside `update!`: -->
`#[belongs_to]`リレーションシップを別の親に再割り当てするには（たとえば、投稿を別の著者に移す場合）、`update!`内で新しい親モデルを代入してください。

```rust
use laravel::model::update;

update!(post { user: &user }).await?;
```

<!-- Laravel updates `user_id` in the database and refreshes `post.user` in memory so you can read it immediately without another query. -->
Laravel はデータベースの `user_id` とメモリの `post.user` を更新するため、追加クエリなしで直ちに読めます。

<a name="attaching-and-syncing-join-rows"></a>
<!-- ## Attaching and syncing join rows -->
## Attaching and syncing join rows

<!-- Unlike one-to-many relationships where a foreign key lives directly on the child table, many-to-many relationships store their links in an intermediate join table (`post_tag` connecting `posts` and `tags`, for example). Rather than inserting and deleting rows in that join table manually, Laravel provides helper methods directly on your `#[belongs_to_many]` relationship for attaching, detaching, syncing, toggling, and updating join rows. -->
外部キーが子テーブルに直接存在する1対多のリレーションシップとは異なり、多対多のリレーションシップでは、中間結合テーブル（たとえば、`posts`と`tags`を結ぶ`post_tag`）に関連付けを格納します。その結合テーブルの行を手動で挿入・削除する代わりに、Laravelでは、結合行の関連付け、関連付けの解除、同期、関連付け状態の切り替え、更新を行うヘルパーメソッドを`#[belongs_to_many]`リレーションシップ上で直接利用できます。

<!-- To link one or more related records to a model, pass a model, a primary key, or an array, `Vec`, or slice of either to `attach`: -->
1つ以上の関連レコードをモデルに関連付けるには、モデル、主キー、またはそれらのいずれかを要素とする配列、`Vec`、スライスを`attach`に渡してください。

```rust
post.tags().attach(&rust).await?;
post.tags().attach([&rust, &release]).await?;
post.tags().attach([1, 2]).await?;
```

<!-- To remove links from the join table without deleting the related models themselves, call `detach`. It accepts the same arguments as `attach` and returns the number of removed join rows: -->
モデル自体を削除せずリンクだけを除くには `detach` を呼びます。`attach` と同じ引数を受け取り、削除した結合行数を返します。

```rust
post.tags().detach(&release).await?;
post.tags().detach([1, 2]).await?;
```

<!-- When a form submits the complete set of related records a model should have, such as the tags selected when editing a post, use `sync`. It attaches any IDs that are not yet linked and detaches any existing links omitted from the list: -->
投稿編集で選んだタグなど、関連レコードの完全な集合をフォームが送信する場合は `sync` を使います。未接続の ID を追加し、一覧から抜けた既存のリンクを外します。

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
投稿にすでにタグの一部が付いている可能性がある場合は、`attach_missing`を使用すると、既存のタグを削除せずに残りのタグを追加できます。

```rust
post.tags().attach_missing([2, 3]).await?;
```

<!-- If you want to flip the link state for a set of records, detaching any that are currently linked and attaching any that are not, call `toggle`: -->
接続済みは解除し、未接続は追加するようにリンク状態を反転するには `toggle` を呼びます。

```rust
post.tags().toggle([&rust, &release]).await?;
```

<!-- `attach_missing`, `sync`, and `toggle` return a `model::SyncChanges` struct listing the `attached`, `detached`, and `updated` keys: -->
`attach_missing`、`sync`、`toggle`は、`attached`、`detached`、`updated`のキーを一覧にした`model::SyncChanges`構造体を返します。

```rust
let changes = post.tags().sync([2, 3]).await?;

if !changes.attached.is_empty() {
    // Notify followers of the new tags...
}
```

<!-- To set extra columns on join rows as you link them, pair each model or key with `db::values!`. `attach` and `toggle` write those columns on new rows. `attach_missing` and `sync` also update existing rows for the keys you pass: -->
関連付ける際に結合行の追加カラムを設定するには、各モデルまたはキーを`db::values!`と組み合わせます。`attach`と`toggle`は、新しい行にそれらのカラムを書き込みます。`attach_missing`と`sync`は、渡されたキーに対応する既存の行も更新します。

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
リンクを追加・解除せず既存の結合行の追加カラムを更新するには、`update_join_row` を呼びます。

```rust
post.tags()
    .update_join_row(&rust, db::values! { pinned: true })
    .await?;
```

<!-- To read these columns back with the related models and have the compiler check their names and types, describe them in a [join row](#defining-join-row-models). -->
これらを関連モデルとともに読み、名前と型をコンパイラーに検査させるには [join row](#defining-join-row-models) に定義します。

<a name="defining-join-row-models"></a>
<!-- ## Defining join-row models -->
## Defining join-row models

<!-- A join table often holds more than the two foreign keys. For example, a user's role may expire via an `expires_at` column on `role_user`. To read extra join columns alongside related models, define a struct annotated with `#[join_row]` containing a field for each column: -->
結合テーブルは二つの外部キー以外も持つことがあります。たとえば `role_user` の `expires_at` でロールの期限を設定できます。追加カラムをモデルとともに読むには、各カラムのフィールドを持つ構造体に `#[join_row]` を付けます。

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
必要な結合テーブルのカラムのみを列挙します。規約では、テーブル名は構造体名をスネークケースにしたものです（`RoleUser` の場合は `role_user`）。別のテーブル名を指定するには `#[join_row(table = "..")]` を使用します。フィールドの型、`#[column("..")]`、`#[default]`、および `created_at` / `updated_at` タイムスタンプはモデルのフィールドと同様に機能し、`#[join_row]` は `Clone`、`Debug`、`Serialize` を自動的に導出するため、結合属性は [serialize under a `join` key](#serializing-relationships)。

<!-- When defining the relationship on the model, pass the join-row struct as the second type parameter on both sides of the relationship (the relationship automatically inherits the table name from the join row): -->
モデルでリレーションシップを定義する際は、リレーションシップの両側で結合行の構造体を第2型パラメータとして渡します（リレーションシップは結合行からテーブル名を自動的に継承します）。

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
Eager Loading は `user.roles` の各項目を `model::Joined<Role, Membership>` にします。`Role` へ逆参照でき、`.join` で結合テーブルの属性にアクセスできます。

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
`Joined<Role, Membership>` は `Role` へ逆参照されるので、フィールドやメソッドを直接使えます。`&Role` を要求する場所へ `&Joined<Role, Membership>` を渡せ、リレーションの書き込みにも直接使えます。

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
長い一覧のページ分割など、`user` にハイドレーションせずロールと結合行を読むには `joined()` を呼びます。`query` で句をつなぎ、`get`、`first`、`paginate`、`simple_paginate`、`cursor` で完了します。次の例は所属の作成日時順に 15 件ずつ取得し、各 `Role` と `Membership` の組を返します。

```rust
let roles = user
    .roles()
    .joined()
    .query(|roles| roles.order_by(Membership::created_at.desc()))
    .paginate(15)
    .await?;
```

<!-- `find` and `find_or_fail` fetch a single attached model along with its join row by primary key, with `find` returning `None` if the records are not linked: -->
`find` と `find_or_fail` は主キーで接続済みモデルと結合行を一件取得します。未接続なら `find` は `None` を返します。

```rust
let expires_at = user
    .roles()
    .joined()
    .find(2)
    .await?
    .and_then(|role| role.join.expires_at);
```

<!-- Calling `user.roles().get()` directly continues to return plain `Role` models without join rows. -->
`user.roles().get()` を直接呼ぶと、従来どおり結合行を含まない通常の `Role` を返します。

<a name="filtering-by-join-row-columns"></a>
<!-- ### Filtering and ordering by join-row columns -->
### Filtering and ordering by join-row columns

<!-- `#[join_row]` generates typed column constants (like `Membership::expires_at`) that work in any query joining the join table: relationship queries, constrained eager loads, `has_where`, `doesnt_have_where`, and `with_count`. You may define reusable query scopes and instance methods directly on the join-row struct: -->
`#[join_row]` は、結合テーブルを結合するあらゆるクエリで使用できる型付きカラム定数（`Membership::expires_at` など）を生成します。リレーションシップクエリ、制約付きの Eager ロード、`has_where`、`doesnt_have_where`、`with_count` で使用できます。再利用可能なクエリスコープとインスタンスメソッドは、結合行の構造体に直接定義できます。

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
`user.roles` の読み込み後は、`is_current` で期限切れロールをメモリ上で絞り込めます。

```rust
let expired: Vec<&str> = user
    .roles
    .iter()
    .filter(|role| !role.join.is_current())
    .map(|role| role.name.as_str())
    .collect();
```

<!-- To check whether a user holds an active role without loading all of their roles (for instance inside an authorization policy), filter the relationship query and call `exists`: -->
認可ポリシーなどで全ロールを読まずに有効なロールがあるか調べるには、クエリを絞って `exists` を呼びます。

```rust
let is_admin = user
    .roles()
    .query()
    .filter(Role::name.eq("admin") & Membership::current())
    .exists()
    .await?;
```

<!-- `latest`, `oldest`, `pluck`, and `value` accept join-row columns as well: -->
`latest`、`oldest`、`pluck`、`value` も結合行のカラムを受け取れます。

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
コンパイル時の型チェックを伴って結合テーブルのカラムに値を設定するには、各関連モデルを`joined!`と組み合わせます。ここでは標準のRustのフィールド省略記法も使用できます。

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
`sync` には組の配列を、`update_join_row` には関連モデルと `joined!` の値を渡します。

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
結合行の値を持つ動的なロール一覧を同期するには、組を `Vec` に集めてから `sync` に渡します。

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
`PATCH` フォームのような部分更新では、[`Sometimes`](models.md#updating-only-the-fields-a-request-sends) フィールドを持ち、結合行を対象とする [fill struct](models.md#fill-structs) を定義し、`joined!` の末尾で `..input` を展開することで、省略されたフィールドが既存の値を保持するようにします。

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
書き込むカラムを実行時に決めるには `Membership::values()` を呼びます。カラムのセッターと `.fill(input)` を備える Fluent ビルダで、`joined!` を受け取る場所すべてに渡せます。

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
新しいロールの作成と結合行の設定をアトミックに行うには、両書き込みを [transaction](database.md#transactions) で包みます。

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
投稿と動画の両方にコメントするように、一つのモデルが複数の親型へ関連付く場合があります。ポリモーフィックリレーションでは、個別の `comments` テーブルを作らず、一つに全コメントと親の型・キーを保存します。

<!-- The `comments` table holds a type column and a key column for the parent. The schema builder's `morphs` helper adds both columns and indexes the pair: -->
`comments` は親の型カラムとキーカラムを持ちます。スキーマビルダの `morphs` が両方を追加し、その組にインデックスを作ります。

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
`morphs("commentable")` は文字列の `commentable_type` と大きな整数の `commentable_id` を追加します。UUID や ULID なら `uuid_morphs`、`ulid_morphs`、親が任意なら `nullable_` の派生を使います。

<a name="declaring-polymorphic-relationships"></a>
<!-- ### Declaring polymorphic relationships -->
### Declaring polymorphic relationships

<!-- First, list every parent model a comment can attach to in an enum marked `#[morph]`, where each variant holds one model: -->
まず `#[morph]` の列挙型に接続可能な全親モデルを列挙し、各バリアントに一つのモデルを格納します。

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
`#[morph_to]` はフィールド名に基づく `commentable_type` と `commentable_id` を読みます。親が任意の場合、両カラムとリレーション（`MorphTo<Option<Commentable>>`）を `Option` にします。

<!-- The type column stores each model's morph name, defaulting to the struct's snake-case name (`post` for `Post`, `blog_post` for `BlogPost`). To customize the stored name (for example, to preserve existing values in the database), annotate the model with `#[model(morph = "..")]`: -->
型カラムはモデルの morph 名を保存し、標準では構造体のスネークケース（`Post` は `post`、`BlogPost` は `blog_post`）です。既存データの維持などで変更するには `#[model(morph = "..")]` を付けます。

```rust
#[model(morph = "clip")]
pub struct Video {
    // ...
}
```

<!-- The `#[morph]` enum defines the complete set of allowed parents: `MorphType<Commentable>` only decodes and writes names listed in the enum (`post` and `clip`), and all models in the enum must share the same primary key type and distinct morph names. If you later rename a model struct, keep its original database identifier with `#[model(morph = "..")]`. -->
`#[morph]` は許可する親の完全な集合を定義します。`MorphType<Commentable>` は列挙型の `post` と `clip` のみ読み書きし、全モデルは同じ主キー型と異なる morph 名を必要とします。後に構造体名を変えても、`#[model(morph = "..")]` で元の識別子を保持してください。

<!-- Next, declare the inverse relationship on each parent model by pointing `#[morph_many]` or `#[morph_one]` at the child's `#[morph_to]` descriptor (typos or unlisted parents fail at compile time): -->
次に各親で、`#[morph_many]` または `#[morph_one]` が子の `#[morph_to]` 記述子を指す逆向きリレーションを宣言します。タイプミスや未登録の親はコンパイルエラーになります。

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
`#[morph_many]` と `#[morph_one]` は `#[has_many]` と `#[has_one]` に対応し、親の型で自動的に絞るため、同じ ID の投稿に動画のコメントが混ざりません。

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
親キーが標準外のカラム名なら `local_key` を渡します。

```rust
#[morph_many(Comment::commentable, local_key = "uuid")]
pub comments: MorphMany<Comment>,
```

<!-- On `#[morph_one]`, you may also use [`latest_of_many`](#has-one-of-many) and the other `of_many` options to pick a single standout record: -->
`#[morph_one]` でも [`latest_of_many`](#has-one-of-many) などの `of_many` オプションで代表の一件を選べます。

```rust
#[morph_one(Image::imageable, latest_of_many)]
pub latest_image: MorphOne<Option<Image>>,
```

<a name="loading-polymorphic-relationships"></a>
<!-- ### Loading polymorphic relationships -->
### Loading polymorphic relationships

<!-- Load a `#[morph_to]` relationship with `with` as you would a `#[belongs_to]`. The loaded field dereferences to the morph enum, so you can `match` on it to handle each parent type: -->
`#[morph_to]` は `#[belongs_to]` と同じく `with` で読みます。フィールドは morph 列挙型へ逆参照されるため、`match` で親型ごとに処理できます。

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
非オプションの `MorphTo<Commentable>` は削除された親を指すと読み込みに失敗します。孤立したレコードがあり得るなら `MorphTo<Option<Commentable>>` を使います。

<!-- To eager-load nested relationships specific to each parent variant, chain `morph_with` for each target model (relationships belonging to models outside the morph enum fail to compile). The example below loads every comment along with its parent, eager-loading the `user` relationship for posts and the `channel` and `tags` relationships for videos: -->
親バリアントごとのネストしたリレーションを読むには、各モデルに `morph_with` をつなぎます。列挙型外のモデルはコンパイルエラーになります。次の例は全コメントと親を読み、投稿の `user`、動画の `channel` と `tags` を Eager Loading します。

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
`query::<T>` で特定の親型のクエリも調整できます。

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
`load` と `load_missing` は取得済みモデルでも同じ記述子を受け取り、`comment.commentable().first()` は必要時に一件のコメントの親を取得します。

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
`#[morph_to]` は一件を指すので `with_count` に渡すとコンパイルエラーです。代わりに `has` を使います。

<a name="filtering-polymorphic-relationships"></a>
<!-- ### Filtering by the model a relationship refers to -->
### Filtering by the model a relationship refers to

<!-- `has(Comment::commentable)` matches comments whose parent exists, while `doesnt_have` matches comments whose parent is missing. To filter on a specific parent type's columns, narrow the relationship with `of::<Post>()`. Both `has_where` and `doesnt_have_where` restrict the query to comments belonging to that parent type (comments on videos are excluded): -->
`has(Comment::commentable)` は親が存在するコメント、`doesnt_have` は存在しないものに一致します。特定型のカラムを絞るには `of::<Post>()` を使います。`has_where` と `doesnt_have_where` はどちらもその親型に限定され、動画のコメントは除外されます。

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
一つのクエリで複数の親型に一致させるには `exists_where` を `|` で結合します。次の例はタイトルに `"Rust"` を含む投稿、または名前に `"Rust"` を含む動画の全コメントを取得します。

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
特定モデルのコメントに絞るには `is(&post)` を使います。`commentable_type` と `commentable_id` の両方を照合し、同一 ID の動画との衝突を防ぎます。

```rust
let comments = Comment::query().filter(Comment::commentable.is(&post)).get().await?;
```

<!-- Calling `post.comments()` queries the same rows from the parent side. -->
`post.comments()` は親側から同じ行をクエリします。

<!-- To filter solely by parent type without a model instance, compare the type column against `MorphType::of`: -->
モデルインスタンスなしで親型だけを絞るには、型カラムを `MorphType::of` と比較します。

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
親のリレーションからコメントを作ると、型と ID の両カラムを自動設定します。

```rust
use laravel::model::create;

let comment = create!(post.comments() { body: "Great post!" }).await?;
```

<!-- You may also assign any model in the morph enum directly to the `#[morph_to]` field in `create!` or `update!`: -->
`create!` または `update!` で、列挙型内のモデルを `#[morph_to]` フィールドへ直接割り当てることもできます。

```rust
use laravel::model::{create, update};

let mut comment = create!(Comment { body: "Great video!", commentable: &video }).await?;

update!(comment { commentable: &post }).await?;
```

<!-- Laravel hydrates `comment.commentable` with the assigned model immediately, so reading it requires no extra query. -->
Laravel は割り当てたモデルで `comment.commentable` を直ちにハイドレーションするため、追加クエリなしで読めます。

<!-- Nested creation works like `#[has_many]`: creating a post with inline comments populates `post.comments` as well as each comment's `commentable` field: -->
ネストした作成は `#[has_many]` と同じで、コメントをインラインに指定すると `post.comments` と各コメントの `commentable` を設定します。

```rust
let post = create!(Post {
    title: "Hello",
    user: &user,
    comments: [Comment { body: "First!" }, Comment { body: "Second!" }],
})
.await?;
```

<!-- The `Post` inside each comment's `commentable` field does not carry its own loaded relationships, so `post.comments` is unloaded there. [Factory `has` calls](factories.md#has-one-and-has-many) hydrate `commentable` as well, whereas `post.comments().create()` returns only the comment's columns until you load `Comment::commentable`. -->
各コメントの `commentable` 内の `Post` は独自のロード済みリレーションを持たず、その `post.comments` は未ロードです。[Factory `has` calls](factories.md#has-one-and-has-many) も `commentable` をハイドレーションしますが、`post.comments().create()` は `Comment::commentable` を読むまでコメントのカラムだけを返します。

<!-- You may also pass a `create!` builder or a [factory](factories.md#parents-in-a-definition) to a `#[morph_to]` field, inserting the parent first inside the same transaction: -->
`#[morph_to]` に `create!` ビルダや [factory](factories.md#parents-in-a-definition) を渡し、同一トランザクション内で先に親を挿入することもできます。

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
タグはポリモーフィック多対多の代表例です。投稿と動画がタグを共有し、各タグは複数の投稿や動画に適用できます。一つの `taggables` テーブルに全リンクを保存し、`morphs("taggable")` で `tag_id` に加えて `taggable_type` と `taggable_id` を作ります。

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
結合テーブルには `#[morph_to]` 用の独立モデルがないため、[join row](#defining-join-row-models) の `MorphKey<Taggable>` で `taggable_type` と `taggable_id` を `(type, id)` の組にまとめます。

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
各タグ付け対象モデルで、同じ `MorphKey` を指す `#[morph_to_many]` を宣言します。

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
テーブル名は `Tagging` から継承し、関連キーカラムは `tag_id` を想定します。`#[morph_to_many]` の `related_join_key` または `#[morphed_by_many]` の `foreign_join_key` で変更できます。`Tag` では対象モデル型ごとに `#[morphed_by_many]` を宣言します。

<!-- Polymorphic many-to-many relationships support the same query and write methods as [`#[belongs_to_many]`](#belongs-to-many), automatically scoping every query and write by `taggable_type` so syncing a video's tags never touches a post's tags: -->
ポリモーフィック多対多は [`#[belongs_to_many]`](#belongs-to-many) と同じクエリ・書き込みをサポートします。全処理を `taggable_type` で自動スコープするため、動画のタグ同期が投稿のタグを変更することはありません。

```rust
use laravel::model::create;

post.tags().sync([rust.id, laravel.id]).await?;
video.tags().attach(&rust).await?;

let tag = create!(post.tags() { name: "Tutorial" }).await?;
```

<!-- Because `Post::tags` includes `Tagging` in its field type (`MorphToMany<Tag, Tagging>`), each loaded tag exposes its join-table row on `.join`, where you can read timestamps, any extra join columns, or the morph pair through `morph()` and `key()`: -->
`Post::tags` の型 `MorphToMany<Tag, Tagging>` は `Tagging` を含むため、ロードしたタグの `.join` で結合行を取得できます。日時や追加カラム、`morph()` と `key()` による morph の組を読めます。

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
反復時に結合カラムが不要なら `Tagging` を型から外し、`MorphToMany<Tag>`（`Tag` 側は `MorphedByMany<Post>`）と書けます。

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
`MorphToMany<Tag>` では `&video.tags` の反復は `.join` のない通常の `Tag` を返します。`#[morph_to_many(Tagging::taggable)]` は引き続き `Tagging` を指すので、結合行の日時は自動設定され、追加カラムには [`joined!`](#writing-join-row-columns) も使えます。

<a name="serializing-relationships"></a>
<!-- ## Serializing relationships -->
## Serializing relationships

<!-- When a model is serialized to JSON (for example, in a `Json` response or Inertia props), loaded relationships appear under their field names, while unloaded relationships are omitted automatically so responses only contain data you explicitly loaded: -->
モデルを JSON（`Json` レスポンスや Inertia props など）へシリアライズすると、ロード済みのリレーションはフィールド名で表示され、未ロードは自動で省かれるため、明示的に取得したデータだけが含まれます。

```rust
use laravel::prelude::*;

use crate::models::User;

pub async fn show(mut user: User) -> laravel::Result<Json<User>> {
    user.load(User::posts).await?;

    Ok(Json(user))
}
```

<!-- That handler returns a JSON response containing the user along with its loaded `posts` array: -->
このハンドラーはユーザーとロード済みの `posts` 配列を含む JSON レスポンスを返します。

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
関連モデルも最上位のモデルと同じ [serialization rules](models.md#serializing-models) に従い、`#[serde(skip)]` や `#[serde(skip_serializing)]` が付いたフィールドはレスポンスから除外されます。`#[serde(rename_all = "camelCase")]` はリレーションや集計キーにも適用され、`blogPosts`、`blogPostsCount`、`blogPostsSumVotes` などになります。

<!-- #### Serializing aggregates -->
#### Serializing aggregates

<!-- Loaded relationship aggregates appear alongside the model's columns with suffixes such as `_count`, `_exists`, `_sum_<column>`, and `_max_<column>` (for example, `posts_count`, `posts_sum_votes`, and `posts_max_published_at`): -->
ロードした集計はカラムとともに `_count`、`_exists`、`_sum_<column>`、`_max_<column>` などの接尾辞で表示されます。例は `posts_count`、`posts_sum_votes`、`posts_max_published_at` です。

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
リレーションや集計なしでシリアライズするには `without_relations()` を呼びます。モデルのカラムだけのコピーを返します。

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
[join row](#defining-join-row-models) を含む場合、各関連モデルは `join` の下に結合属性を入れてシリアライズします。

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
ロード済みの `#[morph_to]` は列挙型のラッパータグなしで内部モデルを直接シリアライズし、`commentable_type` がそのモデルを示します。

```rust
use laravel::prelude::*;

use crate::models::Comment;

pub async fn show(mut comment: Comment) -> laravel::Result<Json<Comment>> {
    comment.load(Comment::commentable).await?;

    Ok(Json(comment))
}
```

<!-- For a comment belonging to a `Video`, that handler returns: -->
`Video` に属するコメントでは、ハンドラーは次を返します。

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
結合行（`MorphToMany<Tag, Tagging>`）を含むポリモーフィックな多対多リレーションシップでは、結合行の `MorphKey` フィールドは、`type` と `id` を含むオブジェクトとしてシリアライズされます。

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
