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
アプリケーションのテストやデータベースのシーディングでは、認可テスト用のユーザーと投稿、ローカルデモ用の 50 人のユーザーなど、現実的なレコードがよく必要になります。すべてのテストで必須カラムを列挙すると定型コードが増え、必須カラムの追加で無リレーションなテストも失敗します。

<!-- Model factories define sensible defaults for each model so your tests and seeders only specify the columns they care about: -->
モデルファクトリは各モデルに適切なデフォルト値を定義するため、テストやシーダーは必要なカラムだけを指定できます。

```rust
let user = User::factory().create().await?;

let posts = Post::factory()
    .count(3)
    .for_(Post::user, &user)
    .create()
    .await?;
```

<!-- New applications include a factory for the `User` model right below the model definition: -->
新しいアプリケーションには、モデル定義のすぐ下に `User` モデルのファクトリが含まれています。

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
ファクトリは `#[factory(User)]` を付けたユニット構造体で、モデルに `User::factory()` を生成します。`definition` メソッドは [fake data](#fake-data) を生成する `Faker` インスタンスを受け取り、デフォルト属性を [`create!`](models.md#creating-models) 式として返します。追加のメソッドで再利用可能な [states](#factory-states) を定義します。

<!-- Because `User::factory().create()` produces the same create builder as `create!(User { .. })`, model hooks, events, and [nested creates](models.md#creating-related-models-together) all run automatically. Each `create()` call executes inside a single transaction, so parent and child records commit or roll back together. -->
`User::factory().create()` は `create!(User { .. })` と同じ作成ビルダを生成するため、モデルフック、イベント、[nested creates](models.md#creating-related-models-together) がすべて自動実行されます。各 `create()` 呼び出しは単一トランザクション内で実行され、親子のレコードは一緒にコミットまたはロールバックされます。

<a name="defining-factories"></a>
<!-- ## Defining factories -->
## Defining factories

<a name="where-factories-live"></a>
<!-- ### Where factories live -->
### Where factories live

<!-- Define each model's factory directly below its model struct (as `User` does) and re-export it from `src/models/mod.rs`: -->
`User` と同様に、各モデル構造体のすぐ下にファクトリを定義し、`src/models/mod.rs` から再エクスポートしてください。

```rust
// src/models/mod.rs
mod post;
mod user;

pub use post::{Post, PostFactory};
pub use user::{User, UserFactory};
```

<!-- Keeping the factory next to the model means that when you add a new required column, the compiler error pointing to the factory is right in the same file. -->
ファクトリをモデルの隣に置くと、必須カラムの追加時にファクトリを指すコンパイルエラーが同じファイルに表示されます。

<!-- Callers using `User::factory()` only need to import `User`; exporting `UserFactory` allows helper functions and seeders to reference the factory type directly. -->
`User::factory()` の呼び出し側は `User` だけをインポートすれば十分です。`UserFactory` を公開すると、ヘルパ関数やシーダーからファクトリの型を直接参照できます。

<a name="parents-in-a-definition"></a>
<!-- ### Parents in a definition -->
### Parents in a definition

<!-- Like any `create!` call, a factory definition must provide every required column without a database default, ensuring your factories stay in sync with your schema at compile time. For a `#[belongs_to]` relationship, you may assign another factory so each created post automatically gets its own author: -->
ほかの `create!` 呼び出しと同様、ファクトリ定義にはデータベースのデフォルト値がないすべての必須カラムが必要で、コンパイル時にスキーマとの整合性が保証されます。`#[belongs_to]` リレーションには別のファクトリを代入でき、各投稿に専用の著者を自動生成できます。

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
親ユーザーは投稿と同じトランザクション内で挿入されます。呼び出し側が上書き、[`for_`](#belongs-to)、[`has`](#has-one-and-has-many) で既存ユーザーを渡す場合、Laravel は定義内の `User::factory()` を完全にスキップします。

<!-- [`#[morph_to]`](model-relationships.md#polymorphic-relationships) relationships also accept a factory, so a comment's definition may set `commentable: Post::factory()` while an override like `create!(Comment::factory() { commentable: &video })` attaches the comment to a video instead. -->
[`#[morph_to]`](model-relationships.md#polymorphic-relationships) リレーションもファクトリを受け取るため、コメントの定義で `commentable: Post::factory()` を設定でき、`create!(Comment::factory() { commentable: &video })` のような上書きで動画に関連付けることもできます。

<a name="factory-states"></a>
<!-- ### Factory states -->
### Factory states

<!-- Factory states let you define reusable modifications to a model's default attributes, like a published post or a suspended user. Write each state as a method returning `Self` that calls `self.state(...)`, passing a closure that receives the create builder and `Faker`: -->
ファクトリの状態を使うと、公開済みの投稿や利用停止中のユーザーなど、モデルのデフォルト属性に対する再利用可能な変更を定義できます。各状態は、`Self` を返すメソッドとして記述し、その中で `self.state(...)` を呼び出して、作成ビルダーと `Faker` を受け取るクロージャを渡します。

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
状態は `definition` の後にチェーン順で実行され、後の状態が同じカラムの前の値を上書きします。クロージャは作成する行ごとに実行されるため、状態の引数を値でキャプチャし、カラムのセッターへは参照で渡してください。

```rust
impl PostFactory {
    pub fn titled(self, title: impl Into<String>) -> Self {
        let title = title.into();
        self.state(move |post, _| post.title(&title))
    }
}
```

<!-- For a one-off tweak inside a test, call `state` inline: -->
テスト内で一度だけ変更するには、`state` をインラインで呼び出してください。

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
モデルを挿入して返すには、`create()` を呼んで await してください。複数のレコードを挿入して `Vec` を返すには、`create()` の前に `count(n)` をチェーンします。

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
カスタム状態メソッドは必ず `count` の前に呼び出してください。`count` はビルダを `Many<User>` に変換します。この型は `state`、`sequence`、リレーションヘルパをサポートしますが、`UserFactory` のカスタムメソッドはサポートしません。そのため `User::factory().count(3).unverified()` はコンパイルできません。

<!-- Model hooks and `Created` events fire for every created record. To suppress events when creating models, chain `quietly()`: -->
作成するレコードごとにモデルフックと `Created` イベントが発火します。モデル作成時のイベントを抑止するには `quietly()` をチェーンしてください。

```rust
let users = User::factory().count(50).create().quietly().await?;
```

<!--
> [!NOTE]
> When running factories inside a [database seeder](seeding.md#muting-model-events), you can mute model events for the entire seeder using `#[seeder(without_events)]` instead of chaining `quietly()` on each call.
-->
> [!NOTE]
> [database seeder](seeding.md#muting-model-events) 内でファクトリを実行する場合、各呼び出しに `quietly()` をチェーンする代わりに、`#[seeder(without_events)]` を使ってシーダー全体のモデルイベントを抑制できます。

<a name="overriding-columns"></a>
<!-- ### Overriding columns -->
### Overriding columns

<!-- To override specific attributes when creating a record, pass the factory to `create!`. Column names and value types are still checked at compile time: -->
レコード作成時に特定の属性を上書きするには、ファクトリを `create!` に渡します。カラム名と値の型は引き続きコンパイル時に検査されます。

```rust
use laravel::model::create;

let taylor = create!(User::factory() {
    name: "Taylor",
    email: "taylor@laravel.com",
})
.await?;
```

<!-- You may also chain column setters directly after `create()`, which pairs naturally with factory states: -->
`create()` の後にカラムのセッターを直接チェーンすることもでき、ファクトリの状態と自然に組み合わせられます。

```rust
let abigail = User::factory()
    .unverified()
    .create()
    .name("Abigail")
    .await?;
```

<!-- You can combine attribute overrides with [`has`](#has-one-and-has-many) to create related models at the same time: -->
属性の上書きと [`has`](#has-one-and-has-many) を組み合わせて、関連モデルを同時に作成できます。

```rust
let user = create!(User::factory() { name: "Taylor" })
    .has(User::posts, Post::factory().count(3))
    .await?;
```

<!-- To create multiple records with distinct overrides, pass a list to `create!`: -->
異なる上書き値で複数レコードを作成するには、`create!` にリストを渡します。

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
生成するレコードごとに属性を変えるには `sequence` を使います。クロージャは作成ビルダ、`Faker`、0 始まりの行インデックスを受け取ります。次の例は 10 人のユーザーを作成し、2 人ごとに認証済みにします。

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
`#[has_one]` または `#[has_many]` リレーションで、各親の関連子モデルを作成するには `has` を使います。

```rust
let user = User::factory()
    .has(User::posts, Post::factory().published().count(3))
    .create()
    .await?;

assert_eq!(user.posts.len(), 3);
```

<!-- Laravel sets each child's foreign key to the new parent's ID and hydrates the relationship on the returned models automatically, so `user.posts` holds the three posts and each post's `user` holds the new user without extra queries. Children created through `#[morph_one]` or `#[morph_many]` also populate their `#[morph_to]` field automatically. You may nest `has` calls and combine them with `count` to build multi-level trees: -->
Laravel は子の外部キーを新しい親の ID に設定し、返すモデルにリレーションを自動設定します。そのため追加クエリなしで `user.posts` に 3 件の投稿が、各投稿の `user` に新しいユーザーが入ります。`#[morph_one]` や `#[morph_many]` で作成した子も `#[morph_to]` フィールドが自動設定されます。`has` をネストして `count` と組み合わせ、多階層のツリーを作れます。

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
これにより、1つのトランザクションで 5 人のユーザー、15 件の投稿、30 件のコメントが作成されます。誤ったモデル型のファクトリを渡すと（例：`has(User::posts, Comment::factory())`）、コンパイルに失敗します。

<!-- Because a [`#[has_one]`](model-relationships.md#has-one-and-has-many) relationship holds a single record (like `profile: HasOne<Option<Profile>>`), pass a single factory without `count`: -->
[`#[has_one]`](model-relationships.md#has-one-and-has-many) リレーションは単一のレコードを保持するため（`profile: HasOne<Option<Profile>>` など）、`count` を付けずに単一のファクトリを渡します。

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
`#[belongs_to]` リレーションで作成したモデルを共通の親へ関連付けるには `for_` を使います。既存モデルか別のファクトリを受け取れます。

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
最初の呼び出しは 3 件の投稿をすべて `user` に関連付けます。2 番目は未認証ユーザーを 1 人作り、3 件の投稿をそのユーザーに割り当てます。いずれも定義のデフォルト値 `user: User::factory()` をスキップするため、余分なユーザーは作成されません。

<!-- `for_` also supports [`#[morph_to]`](model-relationships.md#polymorphic-relationships) relationships with any target model or factory listed in the polymorphic enum: -->
`for_` は、ポリモーフィック列挙型に列挙された対象モデルやファクトリによる [`#[morph_to]`](model-relationships.md#polymorphic-relationships) リレーションもサポートします。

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
最初の引数は、モデル上の `#[belongs_to]` または `#[morph_to]` のリレーション記述子（`Post::user` など）である必要があります。モデルやファクトリの代わりに `create!` 式を渡すと、コンパイルに失敗します。モデルが同じ対象の型に対して複数のリレーションを持つ場合（カテゴリの `parent` と `children` など）、誤った方向（`Category::children`）を渡すと、修正方法を示すメッセージとともにパニックが発生します。

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- When called on a `#[belongs_to_many]` relationship, `has` either creates new related models and attaches them via the join table, or attaches existing models: -->
`#[belongs_to_many]` リレーションで `has` を呼ぶと、関連モデルを新規作成して中間テーブル経由で関連付けるか、既存モデルを関連付けます。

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
2 番目の呼び出しは同じ 3 個のタグを 5 件すべての投稿に関連付け、返す各投稿の `post.tags` を設定します。[`attach`](model-relationships.md#attaching-and-syncing-join-rows) と同様に、`has` は単一モデル、配列、`Vec`、スライスを値または参照で受け取ります。中間テーブルの追加カラムを設定するには、関連モデルと [`db::values!`](queries.md#inserts) のタプルを渡してください。

```rust
use laravel::db;

let post = Post::factory()
    .has(Post::tags, (Tag::factory().count(2), db::values! { pinned: true }))
    .create()
    .await?;
```

<!-- If the join columns depend on each attached model's position, pass a closure receiving the zero-based index instead: -->
結合カラムが各関連モデルの位置に依存する場合は、代わりに 0 始まりのインデックスを受け取るクロージャを渡します。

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
`BelongsToMany<Role, Membership>` のように [typed join row](model-relationships.md#defining-join-row-models) を指定して宣言されたリレーションでは、`joined!` を使って結合属性を渡します。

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
ファクトリは型付きの結合行を挿入した後に再クエリしないため、結合行のフィールドを読み取る前に `load(User::roles)` を呼び出してください。

<!-- `has` also works across [`#[morph_to_many]` and `#[morphed_by_many]`](model-relationships.md#many-to-many-polymorphic-relationships) relationships and populates the type column on each join row. Relationships declared with a join row (for example, `MorphToMany<Tag, Tagging>`) do not hydrate the created tags automatically, so call `load(Post::tags)` before reading them. -->
`has` は [`#[morph_to_many]` and `#[morphed_by_many]`](model-relationships.md#many-to-many-polymorphic-relationships) リレーションでも機能し、各結合行の型カラムに値を設定します。結合行を指定して宣言されたリレーション（`MorphToMany<Tag, Tagging>` など）では、作成されたタグが自動的にハイドレートされないため、読み取る前に `load(Post::tags)` を呼び出してください。

<a name="recycling-models"></a>
<!-- ### Recycling models -->
### Recycling models

<!-- When a comment references both a post and a user, and the post also references a user, `Comment::factory().create()` would normally create two separate users. `recycle` reuses an existing model across every factory in the create tree, including nested parents and children, wherever that model type would otherwise be created: -->
コメントが投稿とユーザーを参照し、投稿もユーザーを参照する場合、通常 `Comment::factory().create()` は 2 人の別々のユーザーを作ります。`recycle` はネストした親子を含む作成ツリー全体で、その型を新規作成する箇所に既存モデルを再利用します。

```rust
let user = User::factory().create().await?;

let comments = Comment::factory()
    .count(3)
    .recycle(&user)
    .create()
    .await?;
```

<!-- Every comment and every post is now associated with `user`. `recycle` also reaches factories passed to `for_`, so `Comment::factory().for_(Comment::post, Post::factory()).recycle(&user)` creates one post for `user`. You may also pass a slice like `&users` to pick one model at random for each parent. -->
すべてのコメントとすべての投稿が `user` に関連付けられます。`recycle` は `for_` に渡されたファクトリにも適用されるため、`Comment::factory().for_(Comment::post, Post::factory()).recycle(&user)` は `user` の投稿を1件作成します。また、`&users` のようなスライスを渡すと、各親に対してモデルを1つランダムに選択できます。

<!-- You may also call `recycle` on a `create!` override: -->
`create!` のオーバーライドで `recycle` を呼び出すこともできます。

```rust
let comment = create!(Comment::factory() { body: "Thanks!" })
    .recycle(&user)
    .await?;
```

<a name="after-creating-callbacks"></a>
<!-- ## After creating callbacks -->
## After creating callbacks

<!-- When creating a row requires extra work beyond its columns or direct relationships, use `after_creating` to run an async closure with each created model inside the factory's transaction. For example, the `admin` state below finds or creates a shared `"admin"` role and attaches it to every user created with `User::factory().admin()`: -->
カラムや直接のリレーション以外に追加処理が必要なら、`after_creating` でファクトリのトランザクション内で各作成モデルを受け取る非同期クロージャを実行してください。次の `admin` 状態は共通の `"admin"` ロールを検索または作成し、`User::factory().admin()` で作った各ユーザーに関連付けます。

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
クロージャはファクトリで作成したリレーションが読み込み済みの各モデルを受け取ります。コールバックがエラーを返すとトランザクション全体がロールバックされ、呼び出し側にエラーが返ります。

<a name="inserting-many-rows"></a>
<!-- ## Inserting many rows -->
## Inserting many rows

<!-- When seeding thousands of rows that you do not need returned as hydrated models, call `insert()` instead of `create()`. It writes rows using batched multi-row `INSERT` statements and returns `()`: -->
モデルとして読み込んだ戻り値が不要な数千行をシーディングするには、`create()` の代わりに `insert()` を呼びます。複数行の `INSERT` 文をバッチ実行し、`()` を返します。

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
`insert` はタイムスタンプを自動設定しますが、モデルフック、イベント、`after_creating` コールバックをスキップします。ネストした親行を作成できないため、`recycle`、`for_`、または状態内の明示的な外部キーで既存の親を渡してください。そうしなければ実行前にエラーを返します。

<a name="fake-data"></a>
<!-- ## Fake data -->
## Fake data

<!-- Factory definitions, states, and sequences receive a `Faker` instance that generates realistic random values on every run: -->
ファクトリの定義、状態、シーケンスは、実行ごとに現実的なランダム値を生成する `Faker` インスタンスを受け取ります。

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
| メソッド | 戻り値 |
| --- | --- |
| `name()`, `first_name()`, `last_name()`, `user_name()` | 人の名前、またはその一部 |
| `email()` | `example.com`、`example.org`、または`example.net`のアドレス（メールを受信できません） |
| `word()`, `words(5)`, `slug()`, `sentence()`, `paragraph()`, `paragraphs(3)` | Lorem ipsumのテキストとハイフン区切りのスラッグ |
| `number(1..=100)`, `decimal(1..=999, 2)`, `float(0.0..=5.0)` | 範囲内の整数、`Decimal`、または`f64` |
| `boolean(25)` | 25% の確率で `true` |
| `pick(&["draft", "review", "live"])` | 項目のいずれか1つ |
| `past(30.days())`, `future(1.week())`, `between(start, end)` | 指定時刻より前、後、または時刻間の `Timestamp` |
| `past_date(30.days())`, `future_date(1.year())`, `date_between(start, end)` | 暦日より前、後、または暦日の間の `Date` |
| `company()`, `street_address()`, `city()`, `state()`, `postal_code()`, `country()`, `country_code()`, `phone_number()` | アドレス帳データ |
| `url()`, `ipv4()`, `ipv6()` | 例やドキュメント用に予約された Web アドレスとネットワークアドレス |
| `uuid()`, `ulid()`, `alphanumeric(10)` | 識別子 |

<a name="unique-values"></a>
<!-- ### Unique values -->
### Unique values

<!-- For columns with a unique index, like `email`, chain `unique()` on `Faker` so generated values do not repeat within the running application: -->
`email`のような一意インデックスを持つカラムでは、`Faker`に`unique()`をチェーンすることで、実行中のアプリケーション内で生成される値が重複しないようにします。

```rust
create!(User {
    name: fake.name(),
    email: fake.unique().email(),
    password: "password",
})
```

<!-- When a generated value repeats several times in a row, `unique()` appends a number (for example, `ayla.hirthe.2@example.net`) so it never runs out. `unique().number(..)` and `unique().alphanumeric(..)` cannot append a suffix and panic once their range is nearly exhausted. Note that `unique()` only tracks values generated in memory, not existing rows already in the database table. -->
生成された値が何度か連続して重複すると、`unique()`は数値を付加する（例：`ayla.hirthe.2@example.net`）ため、値が枯渇することはありません。`unique().number(..)`と`unique().alphanumeric(..)`は接尾辞を付加できないため、値の範囲をほぼ使い切るとパニックが発生します。なお、`unique()`が追跡するのはメモリ内で生成された値のみで、データベーステーブルにすでに存在する行は追跡しません。

<a name="passwords"></a>
<!-- ### Passwords -->
### Passwords

<!-- When a factory assigns a plain-text string to a `PasswordHash` column (like `password: "password"`), Laravel caches the bcrypt hash per application so creating 1,000 test users computes only one hash instead of 1,000. Calls to `create!` outside a factory always compute a fresh hash. -->
ファクトリが`PasswordHash`カラムに平文の文字列（`password: "password"`など）を代入すると、Laravelはアプリケーションごとにbcryptハッシュをキャッシュするため、1,000人のテストユーザーを作成しても、ハッシュの計算は1,000回ではなく1回だけ行われます。ファクトリの外で`create!`を呼び出すと、常に新しいハッシュが計算されます。

<a name="repeatable-values"></a>
<!-- ### Repeatable values -->
### Repeatable values

<!-- When a test fails on a fake value, you want the next run to fail on that value again. Tests marked with `#[laravel::test]` seed the application's faker from the test's name, so a test gets the same fake values each time it runs. -->
テストがフェイク値によって失敗した場合、次の実行でも同じ値で失敗してほしいものです。`#[laravel::test]`が付けられたテストは、テスト名をもとにアプリケーションのfakerにシードを設定するため、実行するたびに同じフェイク値が得られます。

<!-- If you'd like repeatable values outside a test (for example, in a seeder that builds a demo database), call `Faker::seed` with a seed of your own: -->
テストの外（たとえば、デモ用データベースを構築するシーダー）で再現可能な値を使いたい場合は、独自のシードを指定して`Faker::seed`を呼び出してください。

```rust
use laravel::model::Faker;

Faker::seed(42);
```

<a name="testing-with-factories"></a>
<!-- ## Testing with factories -->
## Testing with factories

<!-- In tests, use factories to set up your database state, send requests, and verify the result with [`assert_model_exists`, `assert_model_missing`, and the other database assertions](testing.md#database-assertions): -->
テストではファクトリでデータベースの状態を準備してリクエストを送り、[`assert_model_exists`, `assert_model_missing`, and the other database assertions](testing.md#database-assertions) で結果を検証してください。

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
偽データはテスト実行ごとに変わるため、テストで明示設定した値か、返されたモデルから読んだ値（`user.email` など）を使って検証してください。
