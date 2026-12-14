<!-- # Database: Models -->
# Database: Models

<!--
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
-->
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
<!-- ## Introduction -->
## Introduction

<!-- Nearly every page of an application reads or writes rows, such as the users who sign up and the posts they write. A model is a Rust struct marked `#[model]` that stands for one table. Each field is a column, and each value of the struct is one row. You read models with the same [query builder](queries.md) you use for any table, and you write them with `create!` and `update!`, which check your column names and types when your application compiles. -->
アプリケーションのほぼすべてのページは、登録したユーザーやそのユーザーが書いた投稿などの行を読み書きします。モデルは、1つのテーブルを表す、`#[model]`が付いたRustの構造体です。各フィールドがカラムに対応し、構造体の各値が1行に対応します。モデルの読み取りには、どのテーブルにも使うのと同じ[query builder](queries.md)を使用し、書き込みには`create!`と`update!`を使用します。これらは、アプリケーションのコンパイル時にカラム名と型をチェックします。

<!-- Before you start, [configure a database connection](database.md#configuration) and create the model's table with a [migration](migrations.md). Models usually live in `src/models`, one file per model, next to the `User` model that the skeleton gives you. Here's a `Post` model, which the examples on this page use: -->
始める前に、[configure a database connection](database.md#configuration)し、[migration](migrations.md)でモデルのテーブルを作成してください。モデルは通常、`src/models`にモデルごとに1つのファイルとして配置し、スケルトンが提供する`User`モデルと同じ場所に置きます。このページの例で使用する`Post`モデルは次のとおりです。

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

<!-- `#[default]` marks a column that has a default in the database, such as `votes` and `views`. A create may leave those columns out, and the created post holds the database's value. The `user` field isn't a column. It's a [relationship](model-relationships.md#belongs-to) to the user who wrote the post. -->
`#[default]`は、`votes`や`views`など、データベースにデフォルト値があるカラムを示します。作成時にはこれらのカラムを省略でき、作成された投稿にはデータベースの値が入ります。`user`フィールドはカラムではありません。投稿を書いたユーザーへの[relationship](model-relationships.md#belongs-to)です。

<!-- A handler queries the model, then uses the rows it gets back: -->
ハンドラーはモデルにクエリを実行し、返された行を使用します。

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

<!-- `Post::votes` and `Post::published_at` are [typed columns](#filtering-with-typed-columns). Comparing `Post::votes` with a string doesn't compile, so a typo or a type mismatch fails the build instead of the query. -->
`Post::votes`と`Post::published_at`は[typed columns](#filtering-with-typed-columns)です。`Post::votes`を文字列と比較するとコンパイルできないため、タイプミスや型の不一致がある場合は、クエリではなくビルドが失敗します。

<a name="declaring-models"></a>
<!-- ## Declaring models -->
## Declaring models

<!-- `#[model]` goes on a struct with named fields. A field's type decides how its column is read and written. Besides the usual integers, floats, `bool`, and `String`, a field may be a `Json<T>`, a `PasswordHash`, a `RememberToken`, an [`Encrypted<T>`](encryption.md#encrypting-model-columns), a `Decimal`, a `Uuid` or `Ulid`, or one of the `laravel::time` types, the same types that [`db::FromRow`](database.md) reads. It may also be a [type of your own](#column-types-of-your-own), such as an `Email` or a `Plan` enum. Wrap a field in `Option` when its column is nullable. -->
`#[model]`は名前付きフィールドを持つ構造体に付けます。フィールドの型によって、そのカラムの読み書きの方法が決まります。通常の整数、浮動小数点数、`bool`、`String`に加えて、フィールドには`Json<T>`、`PasswordHash`、`RememberToken`、[`Encrypted<T>`](encryption.md#encrypting-model-columns)、`Decimal`、`Uuid`または`Ulid`、あるいは`laravel::time`の型のいずれかを使用できます。これらは[`db::FromRow`](database.md)が読み取る型と同じです。`Email`や`Plan`列挙型などの[type of your own](#column-types-of-your-own)も使用できます。カラムがNULLを許容する場合は、フィールドを`Option`で包んでください。

<!-- `#[model]` derives `Clone`, `Debug`, and `Serialize` for the struct, so don't derive them yourself. A model includes every column when you send it to a page or return it as JSON. Mark the columns that must stay on the server `#[serde(skip)]`, as the skeleton's `User` does for its password and remember token. A `PasswordHash`, a `RememberToken`, and an `Encrypted<T>` don't implement `Serialize`, so the model doesn't compile until you skip them. Derive `Deserialize` only when you read a model back from JSON, such as from the [cache](cache.md). -->
`#[model]`は構造体に対して`Clone`、`Debug`、`Serialize`を導出するため、自分で導出しないでください。モデルをページに送信したりJSONとして返したりするときは、すべてのカラムが含まれます。スケルトンの`User`がパスワードとリメンバートークンに対して行っているように、サーバー上に留める必要があるカラムには`#[serde(skip)]`を付けてください。`PasswordHash`、`RememberToken`、`Encrypted<T>`は`Serialize`を実装していないため、これらをスキップしない限りモデルはコンパイルできません。[cache](cache.md)から読み取る場合など、JSONからモデルを読み戻す場合にのみ`Deserialize`を導出してください。

<a name="table-and-column-names"></a>
<!-- ### Table and column names -->
### Table and column names

<!-- Laravel names the table and the columns for you. Most models need none of these overrides: -->
Laravel はテーブル名とカラム名を自動的に設定します。ほとんどのモデルでは、以下のオーバーライドはどれも必要ありません。

<!--
| Convention | Rule | Override |
| --- | --- | --- |
| Table | The struct's name in snake case, made plural: `BlogPost` is `blog_posts`, and `Category` is `categories` | `#[model(table = "people")]` |
| Key | The `id` field | `#[key]` on another field |
| Column | The field's name | `#[column("is_admin")]` on the field |
| Connection | The default connection | `#[model(connection = "directory")]` |
| Route key | The key | `#[model(route_key = "slug")]` |
-->
| 規約 | ルール | オーバーライド |
| --- | --- | --- |
| テーブル | 構造体名をスネークケースにして複数形にしたもの: `BlogPost` は `blog_posts`、`Category` は `categories` | `#[model(table = "people")]` |
| キー | `id` フィールド | 別のフィールドに `#[key]` を指定 |
| カラム | フィールド名 | フィールドに `#[column("is_admin")]` を指定 |
| 接続 | デフォルトの接続 | `#[model(connection = "directory")]` |
| ルートキー | キー | `#[model(route_key = "slug")]` |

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

<!-- To read models from another connection for one query, call `connection` on the query. A model remembers the connection it was read from, so its updates, deletes, `fresh`, and `refresh` run there, and so do the queries, creates, and eager loads of its relationships, unless the related model names its own connection: -->
1 回のクエリで別の接続からモデルを読み取るには、クエリで `connection` を呼び出します。モデルは読み取り元の接続を記憶しているため、そのモデルの更新、削除、`fresh`、`refresh` はその接続で実行されます。リレーションシップのクエリ、作成、イーガーロードも、関連モデルが独自の接続を指定していない限り、その接続で実行されます。

```rust
let mut user = User::query().connection("archive").find_or_fail(id).await?;

update!(user { name: "Taylor" }).await?;
let posts = user.posts().get().await?;
```

<!-- `#[model]` keeps the connection in a hidden field, so a struct literal of a model ends with another model, as in `User { name: "Taylor".into(), ..user.clone() }`, and takes that model's connection. -->
`#[model]` は接続を隠しフィールドに保持するため、モデルの構造体リテラルは `User { name: "Taylor".into(), ..user.clone() }` のように別のモデルで終わり、そのモデルの接続を引き継ぎます。

<!-- `#[model]` adds functions and methods to the struct, such as `query`, `find`, `create`, `update`, and `delete`, so a field can't take one of their names. To keep a column named `query`, give the field another name and add `#[column("query")]`. -->
`#[model]` は `query`、`find`、`create`、`update`、`delete` などの関数やメソッドを構造体に追加するため、フィールドにはこれらの名前を使用できません。`query` という名前のカラムを維持するには、フィールドに別の名前を付け、`#[column("query")]` を追加します。

<a name="primary-keys"></a>
<!-- ### Primary keys -->
### Primary keys

<!-- The key field's type decides where a new row's key comes from. Most tables use an `i64` key that the database assigns: -->
キーフィールドの型によって、新しい行のキーの取得元が決まります。ほとんどのテーブルでは、データベースが割り当てる `i64` キーを使用します:

<!--
| Key type | New keys |
| --- | --- |
| `i64`, `i32`, and the other integer types | The database assigns them, such as with the auto-incrementing column that `table.id()` creates |
| `Uuid` | `create` generates a version 7 UUID, which sorts by creation time |
| `Ulid` | `create` generates a ULID |
| `String` | The create must set the key |
-->
| キーの型 | 新しいキー |
| --- | --- |
| `i64`、`i32`、その他の整数型 | `table.id()` が作成する自動インクリメント列などで、データベースが割り当てます |
| `Uuid` | `create` がバージョン 7 の UUID を生成します。これは作成時刻順に並びます |
| `Ulid` | `create` が ULID を生成 |
| `String` | 作成時にキーを設定する必要がある |

<!-- A key may also be a [`db::Newtype`](#column-types-of-your-own) over one of these types, such as `CustomerId(i64)`, so a customer's key can't be passed where an order's is expected. New keys come from the same place as the wrapped type's keys. The newtype needs `Eq`, `Hash`, and `Display`, besides the derives every column type needs. -->
キーには、`CustomerId(i64)` のように、これらの型のいずれかをラップする [`db::Newtype`](#column-types-of-your-own) も使えます。これにより、注文のキーが期待される場所に顧客のキーを渡すことはできなくなります。新しいキーは、ラップされる型のキーと同じ方法で生成されます。newtype には、すべてのカラム型に必要な derive に加えて、`Eq`、`Hash`、`Display` が必要です。

<a name="timestamps"></a>
<!-- ### Timestamps -->
### Timestamps

<!-- When a model has `created_at` and `updated_at` fields, `create` sets both, and every update sets `updated_at`, so you don't need to set them yourself. The fields may be `Timestamp` or `Option<Timestamp>`, to match the columns that [`table.timestamps()`](schema.md#column-types) creates. A create or an update that does set a timestamp keeps your value, which lets an import keep the original times. -->
モデルに `created_at` と `updated_at` フィールドがある場合、`create` は両方を設定し、更新のたびに `updated_at` が設定されるため、自分で設定する必要はありません。フィールドには、[`table.timestamps()`](schema.md#column-types) が作成するカラムに合わせて、`Timestamp` または `Option<Timestamp>` を使えます。作成時や更新時にタイムスタンプを明示的に設定した場合は、その値が保持されるため、インポート時に元の時刻を保持できます。

<!-- A model query's `update`, `increment`, and `decrement` set `updated_at` too. Its `insert` sets no timestamps, and neither does a [`db::table`](queries.md) query, so set them yourself there. -->
モデルクエリの `update`、`increment`、`decrement` も `updated_at` を設定します。モデルクエリの `insert` はタイムスタンプを設定せず、[`db::table`](queries.md) クエリも設定しないため、これらでは自分で設定してください。

<a name="column-types-of-your-own"></a>
<!-- ### Column types of your own -->
### Column types of your own

<!-- Many columns hold a value that means more than its storage type. An email address is a string, but a function that sends mail shouldn't accept a customer's name, and a balance in cents shouldn't add to a count of votes. Give each of those values a small type of its own, and the compiler catches the mix-up. A model field can hold the type directly, so the model reads and writes the column for you. -->
多くのカラムは、格納に使う型以上の意味を持つ値を保持します。メールアドレスは文字列ですが、メールを送信する関数が顧客の名前を受け取るべきではありませんし、セント単位の残高を得票数に加算するべきでもありません。これらの値それぞれに専用の小さな型を用意すると、コンパイラが取り違えを検出します。モデルのフィールドはその型を直接保持できるため、モデルがカラムの読み書きを行ってくれます。

<!-- Derive one of three traits on the type, depending on how the column stores it: -->
カラムでの格納方法に応じて、3つのトレイトのいずれかをその型で derive します。

<!--
| Derive | For | The column holds |
| --- | --- | --- |
| `db::Newtype` | A struct with one field, such as `Email(String)` or `Cents(i64)` | The field's value, in a column of the field's type |
| `db::Enum` | An enum without fields, such as `Plan` | The variant's Serde name as text, such as `pro` |
| `db::Json` | A struct, or an enum with fields, such as `Address` | JSON |
-->
| 導出するトレイト | 対象 | カラムが保持するもの |
| --- | --- | --- |
| `db::Newtype` | `Email(String)` や `Cents(i64)` のような、フィールドが1つの構造体 | フィールドの型のカラムに格納された、そのフィールドの値 |
| `db::Enum` | `Plan` などのフィールドを持たない列挙型 | `pro` などの、テキストとしてのバリアントの Serde 名 |
| `db::Json` | 構造体、または `Address` のようなフィールドを持つ列挙型 | JSON |

<!-- Each type also needs `Clone`, `Debug`, and `Serialize`, because the model derives them, and `Deserialize`, which reads it from a request or a JSON column. Here's a customer whose columns use all three: -->
モデルが導出するため、各型にも `Clone`、`Debug`、`Serialize` が必要です。また、リクエストや JSON カラムから値を読み取る `Deserialize` も必要です。以下は、カラムでこの 3 種類すべてを使用する顧客の例です。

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

<!-- Create each column with the [schema type](schema.md#column-types) that stores it: `string` for `email` and `plan`, `big_integer` for `balance` and `credit`, and `json` for `address`. A model sent to a page or returned as JSON holds each value as Serde writes it: `Email` as `"taylor@laravel.com"`, `Cents` as `1500`, `Plan` as `"pro"`, and `Address` as an object. -->
各カラムは、値の保存に対応する [schema type](schema.md#column-types) で作成します。`email` と `plan` には `string`、`balance` と `credit` には `big_integer`、`address` には `json` を使用します。ページに送信されるモデルや JSON として返されるモデルは、各値を Serde が書き出す形式で保持します。`Email` は `"taylor@laravel.com"`、`Cents` は `1500`、`Plan` は `"pro"`、`Address` はオブジェクトになります。

<!-- [Typed columns](#filtering-with-typed-columns) compare only with values of the column's type, so `Customer::balance.ge(Cents(1000))` compiles and `Customer::balance.ge(1000)` doesn't. A newtype over a `String` also matches text with `like`, `starts_with`, `ends_with`, and `contains`: -->
[Typed columns](#filtering-with-typed-columns) はカラムの型の値とだけ比較できるため、`Customer::balance.ge(Cents(1000))` はコンパイルできますが、`Customer::balance.ge(1000)` はコンパイルできません。`String` を包む newtype では、`like`、`starts_with`、`ends_with`、`contains` によるテキストのマッチングも可能です。

```rust
use crate::models::{Cents, Customer, Plan};

let customers = Customer::query()
    .filter(Customer::email.ends_with("@laravel.com") & Customer::plan.eq(Plan::Pro))
    .filter(Customer::balance.ge(Cents(1000)))
    .order_by(Customer::balance.desc())
    .get()
    .await?;
```

<!-- `create!`, `update!`, [fill structs](#fill-structs), and [factories](factories.md) take the type's values too. In `create!`, a struct literal names a [related model to create](#creating-related-models-together), so wrap a struct value, such as an `Address`, in parentheses: -->
`create!`、`update!`、[fill structs](#fill-structs)、[factories](factories.md) も、その型の値を受け取ります。`create!` では構造体リテラルが [related model to create](#creating-related-models-together) を指定するため、`Address` などの構造体の値は括弧で囲みます。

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

<!-- When a newtype over a number implements `Add` and `Sub`, `update!` also takes `+=` and `-=` on its columns, which add and subtract in the database as they do for a number: -->
数値を包む newtype が `Add` と `Sub` を実装している場合、`update!` はそのカラムで `+=` と `-=` も受け付けます。これらは数値の場合と同様に、データベース内で加算と減算を行います。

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

<!-- A newtype over a number also works with [`with_sum`, `with_max`, and their relatives](model-relationships.md#other-aggregate-functions). A sum reads as the field's sum would, so `customer.orders.sum(Order::total)` is an `i64`, and `max` and `min` read as the newtype, such as `Option<Cents>`. -->
数値を包む newtype は [`with_sum`, `with_max`, and their relatives](model-relationships.md#other-aggregate-functions) でも使用できます。合計はフィールドの合計と同じ型で読み取られるため、`customer.orders.sum(Order::total)` は `i64` になります。一方、`max` と `min` は、`Option<Cents>` などの newtype として読み取られます。

<!-- When a type accepts only some values, such as an `Email` that must contain an `@`, check the value in a `TryFrom` implementation and keep the field private, so other code can't skip the check. `#[serde(try_from = "String")]` sends a request's value through the same check: -->
`@` を含む必要がある `Email` のように、型が一部の値だけを受け付ける場合は、`TryFrom` の実装で値をチェックし、他のコードがチェックを省略できないようにフィールドを非公開にします。`#[serde(try_from = "String")]` は、リクエストの値にも同じチェックを適用します。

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

<!-- A fill struct field of type `Email` then rejects `"taylor"` with "The email field is invalid.", and `#[validate(unique(Customer::email))]` works on the field as it does on a `String`. Loading a model builds the value without the check, because the database holds values your code already accepted. -->
これにより、型が `Email` の fill 構造体のフィールドは、「The email field is invalid.」というメッセージで `"taylor"` を拒否し、`#[validate(unique(Customer::email))]` は `String` の場合と同様にそのフィールドで機能します。モデルを読み込む際は、データベースにコードがすでに受け入れた値が保持されているため、チェックせずに値を構築します。

<a name="retrieving-models"></a>
<!-- ## Retrieving models -->
## Retrieving models

<!-- Once you've declared a model and created its table, you may retrieve its rows. The model's associated functions cover the common lookups: -->
モデルを宣言し、そのテーブルを作成すると、行を取得できます。モデルの関連関数は、一般的な検索に対応しています。

```rust
use crate::models::Post;

let posts = Post::all().await?;
let post: Option<Post> = Post::find(1).await?;
let post: Post = Post::find_or_fail(1).await?;
let posts: Vec<Post> = Post::find_many([1, 2, 3]).await?;
let post: Option<Post> = Post::first_where(Post::title.eq("Hello")).await?;
```

<!-- `find` and its relatives look up rows by the model's key, whatever the key column is named. When no row has the key, `find_or_fail` fails with a `ModelNotFound` error. A handler that returns the error with `?` responds with a 404, so you don't need to check for `None` yourself. A JSON response's message reads ``No query results for model `Post` with the key `1`.``, and an error page says "404 Not Found". -->
`find` とその関連関数は、キー列の名前に関係なく、モデルのキーで行を検索します。そのキーを持つ行がない場合、`find_or_fail` は `ModelNotFound` エラーで失敗します。`?` でエラーを返すハンドラーは 404 を返すため、自分で `None` を確認する必要はありません。JSON レスポンスのメッセージは ``No query results for model `Post` with the key `1`.`` となり、エラーページには「404 Not Found」と表示されます。

<!-- For anything else, start with `Post::query()`. It's the [query builder](queries.md) on the model's table, so every clause from that guide works, and these methods return models: -->
それ以外の場合は、`Post::query()` から始めてください。これはモデルのテーブルに対する [query builder](queries.md) なので、そのガイドにあるすべての句を使用でき、以下のメソッドはモデルを返します。

<!--
| Method | Returns |
| --- | --- |
| `get()` | `Vec<Post>` |
| `first()` | `Option<Post>` |
| `find(key)` | `Option<Post>` |
| `find_or_fail(key)` | `Post`, or a `ModelNotFound` error |
| `find_many(keys)` | `Vec<Post>` |
| `sole()` | `Post`, or an error unless exactly one row matches |
| `paginate(per_page)`, `simple_paginate(per_page)`, `cursor_paginate(per_page)` | A page of posts. See [Pagination](pagination.md) |
-->
| メソッド | 戻り値 |
| --- | --- |
| `get()` | `Vec<Post>` |
| `first()` | `Option<Post>` |
| `find(key)` | `Option<Post>` |
| `find_or_fail(key)` | `Post`、または `ModelNotFound` エラー |
| `find_many(keys)` | `Vec<Post>` |
| `sole()` | `Post`、ただし一致する行がちょうど1行でなければエラー |
| `paginate(per_page)`, `simple_paginate(per_page)`, `cursor_paginate(per_page)` | 投稿の1ページ分。[Pagination](pagination.md)を参照 |

<!-- `count`, `exists`, and the other aggregates work as they do on any query. On a model query, `pluck` and `value` take a typed column and return values of its type, so `pluck(Post::title)` returns a `Vec<String>`: -->
`count`、`exists`、その他の集計関数は、どのクエリでも同じように動作します。モデルクエリでは、`pluck` と `value` は型付きカラムを受け取り、その型の値を返すため、`pluck(Post::title)` は `Vec<String>` を返します:

```rust
let published = Post::query().filter(!Post::published_at.is_null()).count().await?;

let titles = Post::query().order_by(Post::title).pluck(Post::title).await?;
let title = Post::query().filter(Post::id.eq(1)).value(Post::title).await?;
```

<!-- When you already have the models and need their keys, such as to filter another query by them, call `keys` on the list. It returns the keys in the list's order, as the key's type: -->
すでにモデルを取得していて、そのキーで別のクエリを絞り込む場合など、モデルのキーが必要なときは、リストに対して `keys` を呼び出します。キーの型で、リストの順序どおりにキーを返します:

```rust
let users = User::query().order_by(User::name).limit(10).get().await?;

let posts = Post::query().filter(Post::user_id.is_in(users.keys())).get().await?;
```

<!-- A model query always selects every column, because the model needs them all, so it has no `select` or `add_select`. To show values computed from related rows, such as each post's number of comments, use [`with_count` and its relatives](model-relationships.md#counting-related-rows). To read only some columns, or to map rows into another type, start with [`db::table`](queries.md#retrieving-rows) instead. -->
モデルクエリは、モデルがすべてのカラムを必要とするため、常にすべてのカラムを選択します。そのため、`select` や `add_select` はありません。各投稿のコメント数など、関連する行から計算した値を表示するには、[`with_count` and its relatives](model-relationships.md#counting-related-rows) を使用します。一部のカラムだけを読み取る場合や、行を別の型にマッピングする場合は、代わりに [`db::table`](queries.md#retrieving-rows) から始めてください。

<a name="filtering-with-typed-columns"></a>
<!-- ### Filtering with typed columns -->
### Filtering with typed columns

<!-- `#[model]` adds a constant for each field, such as `Post::title`. A typed column works wherever the query builder takes a column name, such as `order_by`, `pluck`, and the list that `group_by` takes, as in `group_by([Post::user_id])`. Its methods build conditions: -->
`#[model]` は、`Post::title` など、各フィールドに対応する定数を追加します。型付きカラムは、`order_by`、`pluck`、`group_by([Post::user_id])` のように `group_by` が受け取るリストなど、クエリビルダーがカラム名を受け取る場所ならどこでも使用できます。そのメソッドで条件を構築します:

<!--
| Method | Columns | SQL |
| --- | --- | --- |
| `eq`, `ne`, `lt`, `le`, `gt`, `ge` | Every column | `=`, `<>`, `<`, `<=`, `>`, `>=` |
| `is_in(values)` | Every column | `in (...)`. An empty list matches no rows |
| `between(low, high)` | Every column | `between ... and ...` |
| `is_null()` | `Option<T>` columns | `is null` |
| `like(pattern)` | `String` and `Option<String>` columns | `like`, where `%` and `_` are wildcards |
| `starts_with`, `ends_with`, `contains` | `String` and `Option<String>` columns | `like`, where `%` and `_` in the text match only themselves |
| `asc()`, `desc()` | Every column | An ordering |
-->
| メソッド | カラム | SQL |
| --- | --- | --- |
| `eq`, `ne`, `lt`, `le`, `gt`, `ge` | すべてのカラム | `=`, `<>`, `<`, `<=`, `>`, `>=` |
| `is_in(values)` | すべての列 | `in (...)`。空のリストはどの行にも一致しません |
| `between(low, high)` | すべてのカラム | `between ... and ...` |
| `is_null()` | `Option<T>` 型のカラム | `is null` |
| `like(pattern)` | `String` 型および `Option<String>` 型のカラム | `like`。ここで、`%` と `_` はワイルドカード |
| `starts_with`, `ends_with`, `contains` | `String` および `Option<String>` のカラム | `like`。テキスト内の `%` と `_` はそれぞれ自身にのみ一致 |
| `asc()`, `desc()` | すべてのカラム | 並び順 |

<!-- A column compares with a value of its type, a reference to one, or another column of the same type. A `String` column also takes a `&str`, and an `Option<T>` column also takes a `T`. Combine conditions with `&`, `|`, and `!`: -->
カラムは、その型の値、その値への参照、または同じ型の別のカラムと比較できます。`String` カラムは `&str` も受け付け、`Option<T>` カラムは `T` も受け付けます。条件は `&`、`|`、`!` で組み合わせます:

```rust
let posts = Post::query()
    .filter(Post::title.starts_with("Laravel") & Post::votes.ge(10))
    .filter(!Post::published_at.is_null())
    .filter(Post::updated_at.gt(Post::created_at))
    .order_by(Post::votes.desc())
    .get()
    .await?;
```

<!-- For SQL that typed columns don't cover, mix in an untyped condition with `db::raw!`: -->
型付きカラムで対応できない SQL には、`db::raw!` を使って型なしの条件を組み合わせます:

```rust
use laravel::db;

let posts = Post::query()
    .filter(Post::votes.gt(100) & db::raw!("extract(dow from created_at) = 1"))
    .get()
    .await?;
```

<a name="ordering-results"></a>
<!-- ### Ordering results -->
### Ordering results

<!-- A list page usually shows its rows in a set order, such as the most popular posts first. Pass a typed column to `order_by`, with `desc()` for descending order. Each later `order_by` sorts the rows that the earlier ones leave tied: -->
一覧ページでは通常、人気の高い投稿を先頭にするなど、決まった順序で行を表示します。`order_by` に型付きカラムを渡し、降順にする場合は `desc()` を付けます。後続の各 `order_by` は、それまでの並べ替えで同順位になった行を並べ替えます:

```rust
let posts = Post::query()
    .order_by(Post::votes.desc())
    .order_by(Post::title)
    .get()
    .await?;
```

<!-- To show the newest rows first, pass a timestamp column to `latest`. `oldest` sorts the other way: -->
新しい行から順に表示するには、`latest` にタイムスタンプのカラムを渡します。`oldest` は逆順に並べ替えます:

```rust
let posts = Post::query().latest(Post::created_at).limit(10).get().await?;
```

<!-- Some orders don't follow a column's values. A support team works through urgent tickets first, then high ones, but the text `"urgent"` doesn't sort before `"high"`. Here's a ticket whose priority is stored as text: -->
カラムの値の順序に従わない並び順もあります。サポートチームは緊急のチケットを最初に処理し、次に優先度の高いチケットを処理しますが、テキストの `"urgent"` は `"high"` より前には並びません。次は、優先度をテキストとして保存するチケットです:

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

<!-- `in_order_of` sorts the rows by where each row's value appears in a list you give. Rows whose value isn't in the list come last: -->
`in_order_of` は、指定したリスト内で各行の値が現れる位置に従って行を並べ替えます。値がリストにない行は最後に並びます:

```rust
use crate::models::{Priority, Ticket};

let tickets = Ticket::query()
    .in_order_of(Ticket::priority, [Priority::Urgent, Priority::High])
    .order_by(Ticket::created_at)
    .get()
    .await?;
```

<!-- Urgent tickets come first, then high ones, then low and medium tickets together, each group oldest first. The list takes values of the column's type, as comparisons do, so `[Priority::Urgent]` works and `["urgent"]` doesn't compile. -->
緊急のチケットが最初に、次に優先度の高いチケットが並び、その後に優先度の低いチケットと中程度のチケットがまとめて並びます。各グループ内では古いものから順に並びます。リストは比較と同様にカラムの型の値を受け付けるため、`[Priority::Urgent]` は動作しますが、`["urgent"]` はコンパイルできません。

<a name="scopes"></a>
<!-- ### Scopes -->
### Scopes

<!-- You'll often filter by the same condition in many places, such as posts that are popular or published. A scope gives that condition a name. Write it as an associated function on the model that returns a `db::Condition`, and use it in `filter` like any other condition: -->
人気のある投稿や公開済みの投稿など、同じ条件でさまざまな場所で絞り込むことはよくあります。スコープは、その条件に名前を付けるものです。`db::Condition` を返すモデルの関連関数として記述し、ほかの条件と同じように `filter` で使います:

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

<!-- A scope can't share a column's name, because `#[model]` already uses it for the typed column. Name the scope for the `published_at` column `is_published`, as above. -->
`#[model]` が型付きカラムにカラム名をすでに使用しているため、スコープにカラムと同じ名前は使えません。上記のように、`published_at` カラムのスコープには `is_published` という名前を付けてください。

<!-- A scope may take arguments, such as the user whose posts you want: -->
スコープは、取得したい投稿のユーザーなどを引数として受け取ることができます。

```rust
impl Post {
    pub fn by(user: &User) -> Condition {
        Post::user_id.eq(user.id)
    }
}
```

<!-- A scope that orders or limits the query takes the query and returns it: -->
クエリの並び順や件数を制限するスコープは、クエリを受け取り、それを返します。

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
<!-- ### Chunking and streaming -->
### Chunking and streaming

<!-- A command that cleans up old posts or backfills a column may need to work through tens of thousands of rows, more than you want to hold in memory at once. Stream them in pages instead. `chunk_by_id` reads the models in pages ordered by their key, so it stays correct while the loop changes or deletes the rows it reads: -->
古い投稿を削除したり、カラムの値を埋め戻したりするコマンドでは、一度にメモリに保持したい量を超える数万行の処理が必要になる場合があります。その場合は、ページ単位でストリーミングしてください。`chunk_by_id` はキー順に並べたモデルをページ単位で読み取るため、ループが読み取った行を変更または削除しても、正しく動作し続けます。

```rust
use laravel::stream::TryStreamExt;

let mut pages = Post::query().filter(Post::votes.eq(0)).chunk_by_id(100);

while let Some(posts) = pages.try_next().await? {
    for post in posts {
        post.delete().await?;
    }
}
```

<!-- `lazy_by_id` streams the same pages one model at a time, and `chunk` pages by the query's own order. These three load the query's [relationships](model-relationships.md#eager-loading) into each page. `cursor` reads one row at a time with a single query, so it can't load relationships. -->
`lazy_by_id` は同じページをモデルごとにストリーミングし、`chunk` はクエリ自体の並び順に従ってページ分割します。この3つは、クエリの [relationships](model-relationships.md#eager-loading) を各ページに読み込みます。`cursor` は単一のクエリで1行ずつ読み取るため、リレーションシップを読み込むことはできません。

<a name="creating-models"></a>
<!-- ## Creating models -->
## Creating models

<!-- `create!` inserts a row and returns the model as the database stored it, with its key, its [timestamps](#timestamps), and its database defaults. This handler creates a post for the logged-in user: -->
`create!` は行を挿入し、キー、[timestamps](#timestamps)、データベースのデフォルト値を含む、データベースに保存されたとおりのモデルを返します。このハンドラーは、ログイン中のユーザーの投稿を作成します。

```rust
use laravel::auth::Authenticated;
use laravel::model::create;

use crate::models::{Post, User};

pub async fn store(Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    let post = create!(Post { title: "My first post", user: &user }).await?;

    Ok(Redirect::route(posts::show, &post))
}
```

<!-- Each field sets the column of the same name, and the columns you leave out get NULL or their database default. A field name alone, such as `title`, takes the variable of that name, as in a Rust struct literal. A [`#[belongs_to]` relationship](model-relationships.md#belongs-to) takes the related model, so `user: &user` sets `user_id` to the user's key. -->
各フィールドは同名のカラムを設定し、省略したカラムには NULL またはデータベースのデフォルト値が入ります。`title` のようにフィールド名だけを指定すると、Rust の構造体リテラルと同様に、その名前の変数が使われます。[`#[belongs_to]` relationship](model-relationships.md#belongs-to) は関連するモデルを受け取るため、`user: &user` は `user_id` にユーザーのキーを設定します。

<!-- A field takes a value of its column's type or a reference to one, which it clones. It also takes the values you usually have on hand: a `&str` for a `String` column, a `T` for an `Option<T>` column, `laravel::now()` for a `Timestamp` column, and a plain-text password, such as a form's [`Password`](hashing.md#password-length), for a `PasswordHash` column. The create hashes the password with [`hash::make`](hashing.md) and never stores the plain text. When a value doesn't fit its column, the compiler error lists the types the column takes. -->
フィールドは、そのカラムの型の値、またはその値への参照を受け取り、参照の場合は値をクローンします。また、通常手元にある値も受け取れます。`String` カラムには `&str`、`Option<T>` カラムには `T`、`Timestamp` カラムには `laravel::now()`、`PasswordHash` カラムにはフォームの [`Password`](hashing.md#password-length) などの平文パスワードを指定できます。作成処理は [`hash::make`](hashing.md) でパスワードをハッシュ化し、平文を保存することはありません。値がカラムに適合しない場合、コンパイラのエラーにそのカラムが受け取れる型が列挙されます。

<a name="fill-structs"></a>
<!-- ### Fill structs -->
### Fill structs

<!-- Most creates take their values from a form, and a request can send fields that your form never showed. If a create wrote every field the request sent, a user could add `is_admin=1` and make themselves an administrator. A fill struct lists the columns a request may write. Declare it with `#[laravel::form(fills = Post)]`, which names the model and derives `Deserialize`, [`Validate`](validation.md), and `Fill`. Each field fills the column of the same name. Put `..input` at the end of `create!` to fill the columns from it: -->
ほとんどの作成処理ではフォームから値を受け取りますが、リクエストにはフォームに表示されていないフィールドも含められます。作成処理がリクエストで送信されたすべてのフィールドを書き込むと、ユーザーが `is_admin=1` を追加して自分を管理者にできてしまいます。fill 構造体は、リクエストが書き込めるカラムを列挙します。`#[laravel::form(fills = Post)]` で宣言すると、モデルが指定され、`Deserialize`、[`Validate`](validation.md)、`Fill` が導出されます。各フィールドは同名のカラムに値を設定します。`create!` の末尾に `..input` を置くと、この構造体からカラムに値を設定できます:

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

<!-- A request can't set a column that the fill struct leaves out, such as `user_id` here, so give each form its own fill struct with only the fields that form should write. The fields before `..input` replace its values, as in Rust's struct update syntax. -->
リクエストは、ここでの `user_id` のように fill 構造体に含まれていないカラムには値を設定できません。そのため、各フォームには、そのフォームが書き込むべきフィールドだけを持つ専用の fill 構造体を用意してください。Rust の構造体更新構文と同様に、`..input` より前のフィールドが、その値を置き換えます。

<!-- Two field attributes change which column a field fills: -->
次の 2 つのフィールド属性で、フィールドがどのカラムに値を設定するかを変更できます:

<!--
- `#[fill(column = "nickname")]` fills a column with another name.
- `#[fill(skip)]` fills no column, for a form field such as `tag_ids` that you handle yourself.
-->
- `#[fill(column = "nickname")]` は、別の名前のカラムに値を設定します。
- `#[fill(skip)]` は、どのカラムにも値を設定しません。`tag_ids` のように、自分で処理するフォームフィールドに使用します。

<!-- To keep using `input` after the create, fill from a reference with `..&input`, which fills the columns with clones of the fields. Then you can still read a `#[fill(skip)]` field afterward. This example attaches tags through a [`#[belongs_to_many]` relationship](model-relationships.md#belongs-to-many), a `pub tags: BelongsToMany<Tag>` field on `Post`: -->
作成後も `input` を使い続けるには、`..&input` を使って参照から値を設定します。これにより、各フィールドのクローンがカラムに設定されます。その後も `#[fill(skip)]` フィールドを読み取れます。この例では、`Post` 上の `pub tags: BelongsToMany<Tag>` フィールドである [`#[belongs_to_many]` relationship](model-relationships.md#belongs-to-many) を通じてタグを関連付けます:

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

<!-- `update!(post { ..&input })` and the builders' `fill(&input)` take a reference the same way. -->
`update!(post { ..&input })` とビルダーの `fill(&input)` も、同じように参照を受け取ります。

<!-- A `Sometimes` field fills its column only when the request sends the field, for an API or a form that sends only what changed. [Updating only the fields a request sends](#updating-only-the-fields-a-request-sends) shows how. -->
`Sometimes` フィールドは、変更された内容だけを送信する API やフォーム向けに、リクエストがそのフィールドを送信した場合にのみカラムに値を設定します。[Updating only the fields a request sends](#updating-only-the-fields-a-request-sends) でその方法を説明しています。

<a name="required-columns"></a>
<!-- ### Required columns -->
### Required columns

<!-- A column is required unless it's an `Option`, it has `#[default]`, it's a key that the database or `create` generates, or it's a timestamp. When `create!` leaves out a required column, your application doesn't compile, and the error names what's missing: -->
カラムは、`Option` である場合、`#[default]` を持つ場合、データベースまたは `create` が生成するキーである場合、またはタイムスタンプである場合を除き、必須です。`create!` が必須カラムを省略すると、アプリケーションはコンパイルされず、何が不足しているかがエラーに示されます:

```text
error[E0080]: evaluation panicked: can't create a `Post` without `user` (or `user_id`) and `title`
```

<!-- `create!` can't see a value that a fill struct, a [`creating` hook](#hooks), or a relationship such as `user.posts()` sets. In those cases, it checks the required columns when you await the create, and the create fails before it inserts the row. To skip the compile-time check yourself, end the fields with a bare `..`, as the [`first_or_create`](#finding-or-creating-models) example does. -->
`create!` は、fill 構造体、[`creating` hook](#hooks)、または `user.posts()` などのリレーションシップが設定する値を認識できません。その場合、作成処理を await するときに必須カラムをチェックし、行を挿入する前に作成処理が失敗します。コンパイル時のチェックを自分でスキップするには、[`first_or_create`](#finding-or-creating-models) の例のように、フィールドの末尾に単独の `..` を付けます。

<a name="creating-related-models-together"></a>
<!-- ### Creating related models together -->
### Creating related models together

<!-- A field set to a related model's struct literal creates that model too. `create!` creates a `#[belongs_to]` parent before the row, and `#[has_one]`, `#[has_many]`, and `#[belongs_to_many]` models, and their [polymorphic](model-relationships.md#polymorphic-relationships) forms, after it: -->
フィールドに関連モデルの構造体リテラルを設定すると、そのモデルも作成されます。`create!` は、行の作成前に `#[belongs_to]` の親モデルを作成し、行の作成後に `#[has_one]`、`#[has_many]`、`#[belongs_to_many]` のモデルと、それらの [polymorphic](model-relationships.md#polymorphic-relationships) 形式のモデルを作成します。

```rust
use laravel::model::create;

use crate::models::{Post, User};

let post = create!(Post {
    title: "Hello",
    user: User { name: "Abigail", email: "abigail@laravel.com", password: "secret" },
})
.await?;
```

<!-- To create several rows of one model, list them. The list returns a `Vec` of the models, in order: -->
同じモデルの行を複数作成するには、リストにします。このリストは、モデルを順番に格納した `Vec` を返します。

```rust
let posts = create!([Post { title: "One", user: &user }, Post { title: "Two", user: &user }]).await?;
```

<!-- Both forms insert every row in one transaction, so an error rolls back all of them. The created models hold the related models they wrote, so `post.user` above reads Abigail without a query. A child also holds the parent it was created with, in its `#[belongs_to]` or `#[morph_to]` field. -->
どちらの形式も、すべての行を1つのトランザクションで挿入するため、エラーが発生するとすべてがロールバックされます。作成されたモデルは、書き込んだ関連モデルを保持するため、上記の `post.user` はクエリを実行せずに Abigail を読み取ります。子モデルも、作成時に指定された親モデルを `#[belongs_to]` または `#[morph_to]` フィールドに保持します。

<a name="building-a-create-in-steps"></a>
<!-- ### Building a create in steps -->
### Building a create in steps

<!-- When your code decides which columns to set, build the create in steps. `Post::create()` returns a builder with a setter for each column and each relationship, and `.fill(input)` is the builder's `..input`. Awaiting the builder inserts the row. This version of the `store` handler from [Fill structs](#fill-structs) publishes the post right away when the user has verified their email: -->
設定するカラムをコードで決定する場合は、作成処理を段階的に組み立てます。`Post::create()` は、各カラムと各リレーションシップのセッターを持つビルダーを返し、`.fill(input)` はそのビルダーの `..input` です。ビルダーを await すると、行が挿入されます。[Fill structs](#fill-structs) にある `store` ハンドラーのこのバージョンでは、ユーザーがメールアドレスを確認済みの場合、投稿をすぐに公開します。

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
<!-- ### Finding or creating models -->
### Finding or creating models

<!-- Sometimes you want a row that may already exist, such as the user with an email address. `first_or_create` returns the first row that meets a condition, or creates one when no row does. Here, `email`, `name`, and `password` are `&str` values from a sign-up form: -->
メールアドレスに対応するユーザーなど、すでに存在する可能性のある行が必要になることがあります。`first_or_create` は、条件を満たす最初の行を返し、該当する行がなければ作成します。ここで、`email`、`name`、`password` は、サインアップフォームから取得した `&str` の値です。

```rust
use laravel::model::create;

use crate::models::User;

let user = User::first_or_create(User::email.eq(email), create!(User { name, password, .. })).await?;
```

<!-- The second argument is a create, as above, or a fill struct. A new row also takes the values of the condition's `eq` comparisons joined with `&`, so the create doesn't repeat `email`, and the bare `..` tells `create!` that the condition sets it. Other parts of the condition, such as `gt` or `|`, only find the row. -->
第2引数は、上記のような作成処理、または fill 構造体です。新しい行には、条件内の `&` で結合された `eq` 比較の値も設定されるため、作成処理で `email` を繰り返し指定する必要はありません。また、単独の `..` は、その値が条件によって設定されることを `create!` に伝えます。`gt` や `|` など、条件のほかの部分は、行の検索にのみ使用されます。

<!-- `update_or_create` takes the same arguments. When it finds the row, it updates the row with the values instead of returning it unchanged. -->
`update_or_create` は同じ引数を取ります。行が見つかった場合、その行を変更せずに返すのではなく、指定された値で更新します。

<!-- Add a unique index on the condition's columns, such as `email`. Two requests may both look for the row before either inserts it. With the index, the second insert fails, and the second call uses the row the other request inserted. Without the index, you get two rows. -->
`email` など、条件に使うカラムに一意インデックスを追加してください。2つのリクエストが、どちらも行を挿入する前にその行を検索する可能性があります。インデックスがあれば、2回目の挿入は失敗し、2回目の呼び出しではもう一方のリクエストが挿入した行を使用します。インデックスがなければ、行が2つ作成されます。

<a name="inserting-many-rows"></a>
<!-- ### Inserting many rows -->
### Inserting many rows

<!-- When you import a batch of rows, such as users from another system, creating them one by one is slow, and you rarely need the models back. `insert` writes many rows in one statement and returns how many it inserted. Write each row with `row!`, which takes the same fields as `create!`, or pass a [fill struct](#fill-structs): -->
別のシステムのユーザーなど、大量の行をインポートする場合、1行ずつ作成すると時間がかかり、モデルを返してもらう必要もほとんどありません。`insert` は1つのステートメントで多数の行を書き込み、挿入した行数を返します。`create!` と同じフィールドを受け取る `row!` で各行を記述するか、[fill struct](#fill-structs) を渡してください。

```rust
use laravel::model::row;

use crate::models::User;

let inserted = User::insert(row!([
    User { email: "taylor@laravel.com", name: "Taylor", password: "secret" },
    User { email: "abigail@laravel.com", name: "Abigail", password: "secret" },
]))
.await?;
```

<!-- `insert` sets both timestamps and hashes passwords, as `create!` does. `row!` checks the required columns at compile time, and a fill struct's row is checked before the statement runs. -->
`insert` は `create!` と同様に、両方のタイムスタンプを設定し、パスワードをハッシュ化します。`row!` はコンパイル時に必須カラムをチェックし、fill 構造体の行はステートメントの実行前にチェックされます。

<a name="upserts"></a>
<!-- Some of the rows may already exist. `upsert` inserts the rows in one statement, and updates the rows that already exist instead. Pass the rows, the columns that identify an existing row, and the columns to update. Pass columns of one type as an array, or columns of several types as a tuple, such as `(User::name, User::email_verified_at)`: -->
一部の行はすでに存在している可能性があります。`upsert` は1つのステートメントで行を挿入し、すでに存在する行については挿入の代わりに更新します。行、既存の行を識別するカラム、更新するカラムを渡してください。同じ型のカラムは配列として、複数の型のカラムは `(User::name, User::email_verified_at)` のようにタプルとして渡してください。

```rust
let rows = row!([
    User { email: "taylor@laravel.com", name: "Taylor Otwell", password: "secret" },
    User { email: "jess@laravel.com", name: "Jess", password: "secret" },
]);

let affected = User::upsert(rows, [User::email], [User::name]).await?;
```

<!-- For a user whose email exists, `upsert` updates only `name` and `updated_at` and keeps the rest of the row. The `email` column needs a unique index, as with the [query builder's `upsert`](queries.md#upserts). -->
メールアドレスがすでに存在するユーザーについては、`upsert` は `name` と `updated_at` のみを更新し、行の残りの部分は維持します。[query builder's `upsert`](queries.md#upserts) と同様に、`email` カラムには一意インデックスが必要です。

<!-- `insert` and `upsert` write rows without reading them back as models, so they run no [hooks](#hooks), dispatch no [events](#events), and can't create related models. They take `row!` instead of `create!` for that reason, and a related model's struct literal in `row!` doesn't compile. Pass a parent that exists, such as `user: &user`. Here's how the writes that create rows differ: -->
`insert` と `upsert` は行を書き込んだ後にモデルとして読み戻さないため、[hooks](#hooks) を実行せず、[events](#events) をディスパッチせず、関連モデルを作成することもできません。そのため、`create!` の代わりに `row!` を受け取り、`row!` 内に関連モデルの構造体リテラルを記述するとコンパイルできません。`user: &user` のように、既存の親を渡してください。行を作成する各書き込み方法には、次の違いがあります。

<!--
| Write | Hooks and events | Statements | Returns |
| --- | --- | --- | --- |
| `create!(Post { .. })` | `creating` and `Created` | One insert, and the related models' | The `Post` |
| `create!([..])` and a query's `create_many` | `creating` and `Created` for each row | One per row, in one transaction | A `Vec<Post>` |
| `Post::insert(rows)` | None | One | How many rows it inserted |
| `Post::upsert(rows, unique_by, updates)` | None | One | How many rows it inserted or updated. MySQL counts an updated row twice |
-->
| 書き込み | フックとイベント | ステートメント | 戻り値 |
| --- | --- | --- | --- |
| `create!(Post { .. })` | `creating` と `Created` | 1 つの insert と、関連モデルの分 | `Post` |
| `create!([..])` とクエリの `create_many` | 各行に対して `creating` と `Created` | 1 つのトランザクション内で、行ごとに 1 つ | `Vec<Post>` |
| `Post::insert(rows)` | なし | 1つ | 挿入した行数 |
| `Post::upsert(rows, unique_by, updates)` | なし | 1つ | 挿入または更新した行数。MySQL は更新した行を2回数えます |

<!-- All four set the timestamps, and an `upsert` that updates a row sets its `updated_at`. -->
4つともタイムスタンプを設定し、行を更新する `upsert` はその行の `updated_at` を設定します。

<a name="replicating-models"></a>
<!-- ### Replicating models -->
### Replicating models

<!-- Sometimes a new row shares most of its columns with a row you already have, such as a billing address that matches the shipping address. `replicate` copies a model's columns into a create. End `create!` with `..shipping.replicate()`, and set the columns that differ before it: -->
配送先住所と一致する請求先住所のように、新しい行のほとんどのカラムが既存の行と共通していることがあります。`replicate` はモデルのカラムを作成処理にコピーします。`create!` の末尾に `..shipping.replicate()` を置き、その前に異なるカラムを設定します。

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

<!-- The new row gets its own key and timestamps, as any create does, and the fields before `..shipping.replicate()` replace the copied values. The new model holds none of the relationships that `shipping` loaded, since a relationship such as the address's orders still belongs to the original row. [Load them](model-relationships.md#loading-into-models-you-already-have) on the new model when you need them. A create builder takes the copy with `.fill(shipping.replicate())`. -->
新しい行には、通常の作成処理と同様に、独自のキーとタイムスタンプが設定されます。また、`..shipping.replicate()` より前のフィールドが、コピーされた値を置き換えます。住所に紐づく注文などのリレーションは引き続き元の行に属するため、新しいモデルは `shipping` が読み込んだリレーションを一切保持しません。必要になったときに、新しいモデルで[Load them](model-relationships.md#loading-into-models-you-already-have)。作成ビルダーでは、`.fill(shipping.replicate())` でコピーを受け取ります。

<!-- To leave columns out of the copy, list them with `except`, and the new row takes their database defaults or NULL. Pass columns of one type as an array, or columns of several types as a tuple. This handler duplicates a flight without the time it last flew or its last pilot: -->
コピーからカラムを除外するには、`except` でそれらを列挙します。新しい行には、それらのカラムのデータベースのデフォルト値または NULL が設定されます。同じ型のカラムは配列として、複数の型のカラムはタプルとして渡します。このハンドラーは、最後に飛行した時刻と最後のパイロットを除いてフライトを複製します。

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
<!-- ## Updating models -->
## Updating models

<!-- `update!` sets columns on a model you have, then writes the columns that changed, along with `updated_at`. This handler takes the post from the route, as [route model binding](#route-model-binding) describes, and fills it from a form: -->
`update!` は既存のモデルにカラムを設定し、変更されたカラムを `updated_at` とともに書き込みます。このハンドラーは、[route model binding](#route-model-binding) で説明されているようにルートから投稿を受け取り、フォームの値を設定します。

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

<!-- The fields work as they do in `create!`, and a `None` clears an `Option` column. A `#[belongs_to]` relationship takes the related model, so `update!(post { user: &other })` sets `user_id`. After the update, `post` holds the new values. When nothing changed, the update runs no query, no hook, and no event. -->
フィールドは `create!` と同じように機能し、`None` は `Option` カラムをクリアします。`#[belongs_to]` リレーションは関連モデルを受け取るため、`update!(post { user: &other })` は `user_id` を設定します。更新後、`post` は新しい値を保持します。何も変更されなかった場合、更新処理ではクエリもフックもイベントも実行されません。

<!-- To change many rows at once, see [Updating many rows](#updating-many-rows). -->
複数の行を一度に変更するには、[Updating many rows](#updating-many-rows) を参照してください。

<a name="updating-only-the-fields-a-request-sends"></a>
<!-- ### Updating only the fields a request sends -->
### Updating only the fields a request sends

<!-- An `Option` field fills NULL when the request leaves it out. That suits an HTML form, which sends every field and turns an empty text input into `null`. A JSON `PATCH` request, or an Inertia form that sends only the changed fields, leaves the other fields out, so an `Option` field would clear their columns. -->
`Option` フィールドは、リクエストで省略されると NULL を設定します。これは、すべてのフィールドを送信し、空のテキスト入力を `null` に変換する HTML フォームに適しています。JSON の `PATCH` リクエストや、変更されたフィールドのみを送信する Inertia フォームは、ほかのフィールドを省略するため、`Option` フィールドではそれらのカラムがクリアされてしまいます。

<!-- Declare those fields as `Sometimes<T>`. A field the request leaves out is `Sometimes::Missing`, and `..input` skips it, so the column keeps its value. A field the request sends is `Sometimes::Present`. For a `Sometimes<Option<T>>` field, a `null` is `Present(None)`, which clears the column. This profile form assumes you've added a nullable `bio` column to `users` and a `pub bio: Option<String>` field to `User`: -->
これらのフィールドを `Sometimes<T>` として宣言します。リクエストで省略されたフィールドは `Sometimes::Missing` となり、`..input` はそれをスキップするため、カラムの値は維持されます。リクエストで送信されたフィールドは `Sometimes::Present` となります。`Sometimes<Option<T>>` フィールドの場合、`null` は `Present(None)` となり、カラムがクリアされます。このプロフィールフォームでは、`users` に NULL 許容の `bio` カラムを、`User` に `pub bio: Option<String>` フィールドを追加済みであることを前提としています:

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

<!-- A request with `{"name": "Taylor"}` changes the name and keeps the bio. A request with `{"bio": null}` clears the bio and keeps the name. -->
`{"name": "Taylor"}` を含むリクエストは名前を変更し、自己紹介を維持します。`{"bio": null}` を含むリクエストは自己紹介をクリアし、名前を維持します。

<!-- Validation skips a `Sometimes` field that the request leaves out, so `required` on `name` means "not empty, if sent". [Fields a request may leave out](validation.md#fields-a-request-may-leave-out) covers the rules, and the helpers such as `present()` that tell you what the request sent. -->
バリデーションは、リクエストで省略された `Sometimes` フィールドをスキップするため、`name` の `required` は「送信された場合は空でない」という意味になります。[Fields a request may leave out](validation.md#fields-a-request-may-leave-out) では、このルールと、リクエストで何が送信されたかを確認できる `present()` などのヘルパーについて説明しています。

<!-- A create skips a missing `Sometimes` field too, and the column gets its database default. Declare the fields that a create needs without `Sometimes`, so validation requires them. -->
作成時も、省略された `Sometimes` フィールドはスキップされ、カラムにはデータベースのデフォルト値が適用されます。作成に必要なフィールドは `Sometimes` を使わずに宣言し、バリデーションで必須となるようにします。

<a name="incrementing-a-column"></a>
<!-- ### Incrementing a column -->
### Incrementing a column

<!-- A counter such as a post's views goes up on every visit, and two visits can arrive at the same time. `+=` and `-=` add and subtract in the database, as `views = views + 1`, so two requests that increment at once don't overwrite each other. The update then applies the same change to the model: -->
投稿の閲覧数などのカウンターはアクセスのたびに増加しますが、2 件のアクセスが同時に発生することもあります。`+=` と `-=` は、`views = views + 1` のようにデータベース内で加算と減算を行うため、2 つのリクエストが同時に値を増やしても、互いの変更を上書きしません。その後、更新によって同じ変更がモデルにも適用されます:

```rust
update!(post { views += 1 }).await?;
update!(post { votes -= 1 }).await?;
```

<!-- `+=` and `-=` work on integer, float, and `Decimal` columns. `post.increment(Post::views, 1)` and `post.decrement(..)` do the same. -->
`+=` と `-=` は、整数、浮動小数点数、`Decimal` のカラムで使用できます。`post.increment(Post::views, 1)` と `post.decrement(..)` も同様に動作します。

<a name="building-an-update-in-steps"></a>
<!-- ### Building an update in steps -->
### Building an update in steps

<!-- As with creates, `post.update()` returns a builder with a setter for each column, along with `fill`, `increment`, and `decrement`. This version of the `update` handler from [Updating models](#updating-models) also hides a post that readers voted down: -->
作成時と同様に、`post.update()` は各カラムのセッターに加え、`fill`、`increment`、`decrement` を備えたビルダーを返します。[Updating models](#updating-models) の `update` ハンドラーを変更したこのバージョンでは、読者が低評価を付けた投稿を非表示にもします:

```rust
use laravel::time::Timestamp;

let hide = post.votes < -10;
let mut update = post.update().fill(input);

if hide {
    update = update.published_at(None::<Timestamp>);
}

update.await?;
```

<!-- An `Option` column's setter takes more than one kind of `Option`, so a `None` needs its type, as in `None::<Timestamp>`. -->
`Option` カラムのセッターは複数の種類の `Option` を受け取るため、`None` には `None::<Timestamp>` のように型を指定する必要があります。

<a name="updating-many-rows"></a>
<!-- ### Updating many rows -->
### Updating many rows

<!-- Sometimes a change applies to every row that matches a query, such as publishing all of a user's drafts. Pass the query to `update!` in place of a model, and it updates the matching rows in one statement, without loading them: -->
ユーザーの下書きをすべて公開する場合など、クエリに一致するすべての行に変更を適用することがあります。モデルの代わりにクエリを `update!` に渡すと、一致する行を読み込むことなく、1つのステートメントで更新します。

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

<!-- The update returns how many rows changed. The fields work as they do for one model, so a misspelled column or a value of the wrong type fails to compile, and `views += 1`, `..input`, and `user: &editor` all work. The update also sets `updated_at`, unless it sets the column itself. -->
更新は、変更された行数を返します。フィールドは単一のモデルの場合と同じように機能するため、カラム名のスペルミスや型の異なる値があるとコンパイルに失敗し、`views += 1`、`..input`、`user: &editor` はすべて使用できます。また、更新でそのカラム自体を設定しない限り、`updated_at` も設定されます。

<!-- The rows never become models, so a query update runs no [hooks](#hooks) and dispatches no [events](#events). When a listener needs to hear about each change, load the models and update each one. -->
行がモデルになることはないため、クエリによる更新では [hooks](#hooks) は実行されず、[events](#events) もディスパッチされません。リスナーが個々の変更の通知を受け取る必要がある場合は、モデルを読み込み、それぞれを更新してください。

<!-- A relationship's query works too, including a `#[belongs_to_many]` relationship's. `update!(post.tags() { featured: true })` updates only the post's tags. `Post::query().update()` returns a builder with a setter per column, as `post.update()` does, and `increment` and `decrement` start one. -->
リレーションのクエリも使用でき、`#[belongs_to_many]` リレーションのクエリも含まれます。`update!(post.tags() { featured: true })` は、その投稿のタグのみを更新します。`Post::query().update()` は、`post.update()` と同様に、カラムごとにセッターを備えたビルダーを返し、`increment` と `decrement` もビルダーを開始します。

<!-- A few writes have no setter, such as changing one key of a JSON column or setting a column to a value that SQL computes. For those, pass `db::values!` to `update_values`. The filter, the model's table and connection, and `updated_at` work as they do in `update!`, but the compiler doesn't check the columns or values, so use it only when `update!` can't express the write. This one assumes `posts` has a JSON `options` column and an integer `score` column: -->
JSON カラムの1つのキーを変更する場合や、SQL で計算した値をカラムに設定する場合など、一部の書き込みにはセッターがありません。そのような場合は、`db::values!` を `update_values` に渡してください。フィルター、モデルのテーブルと接続、および `updated_at` は `update!` と同じように機能しますが、コンパイラはカラムや値をチェックしないため、`update!` では書き込みを表現できない場合にのみ使用してください。この例では、`posts` に JSON 型の `options` カラムと整数型の `score` カラムがあることを前提としています。

```rust
use laravel::db::{col, values};

Post::query()
    .filter(Post::votes.gt(100))
    .update_values(values! { "options->theme": "dark", score: col("votes") * 2 })
    .await?;
```

<!-- A model has `update_values` too. It updates the model's row, then reloads the model as [`refresh`](#reloading-from-the-database) does, so the model holds the values the database wrote: -->
モデルにも `update_values` があります。モデルの行を更新した後、[`refresh`](#reloading-from-the-database) と同様にモデルを再読み込みするため、モデルはデータベースが書き込んだ値を保持します。

```rust
post.update_values(values! { "options->theme": "dark" }).await?;
```

<a name="reloading-from-the-database"></a>
<!-- ### Reloading from the database -->
### Reloading from the database

<!-- After a query update, a listener, or another request changes a row, the model you hold still has the old values. `fresh` reads the model's row again and returns it, or `None` when the row is gone. `refresh` replaces the model with its row, and loads its [loaded relationships](model-relationships.md#eager-loading) again: -->
クエリによる更新、リスナー、または別のリクエストが行を変更した後も、手元のモデルには古い値が残っています。`fresh` はモデルの行を再度読み込んで返し、行がなくなっている場合は `None` を返します。`refresh` はモデルをその行の内容で置き換え、その [loaded relationships](model-relationships.md#eager-loading) を再度読み込みます。

```rust
let latest: Option<Post> = post.fresh().await?;

post.refresh().await?;
```

<a name="deleting-models"></a>
<!-- ## Deleting models -->
## Deleting models

<!-- `delete` deletes the model's row. It takes the model by value, so you can't use the deleted model again: -->
`delete` はモデルの行を削除します。モデルを値で受け取るため、削除したモデルを再び使用することはできません。

```rust
post.delete().await?;
```

<!-- When you have only the keys, such as the IDs of the posts a user checked in a list, `destroy` deletes the models with those keys and returns how many it deleted. It loads each one first, so each model's [hooks](#hooks) and [events](#events) run, as with `delete`: -->
ユーザーがリストでチェックした投稿の ID など、キーだけがある場合、`destroy` はそのキーを持つモデルを削除し、削除した件数を返します。最初に各モデルを読み込むため、`delete` と同様に、各モデルの [hooks](#hooks) と [events](#events) が実行されます:

```rust
let deleted = Post::destroy([1, 2, 3]).await?;
```

<!-- To delete many rows without loading them, call `delete` on a query, such as `Post::query().filter(..).delete()`. It returns how many rows it deleted, and, like a [query update](#updating-many-rows), it runs no hooks and dispatches no events. A relationship's query works too. `post.tags().delete()` deletes the post's tags themselves, so to only unlink them, [`detach`](model-relationships.md#attaching-and-syncing-join-rows) them instead. -->
多数の行を読み込まずに削除するには、`Post::query().filter(..).delete()` のようにクエリで `delete` を呼び出します。削除した行数を返し、[query update](#updating-many-rows) と同様に、フックを実行せず、イベントもディスパッチしません。リレーションのクエリでも使用できます。`post.tags().delete()` は投稿のタグ自体を削除するため、関連付けだけを解除するには、代わりに [`detach`](model-relationships.md#attaching-and-syncing-join-rows) を使用します。

<!-- The query's ordering and limit pick the rows, so you may prune a table in batches. This deletes the 1,000 oldest posts: -->
クエリの並び順と件数制限によって対象の行が選ばれるため、テーブルの不要な行をバッチ単位で削除できます。次の例では、古い順に 1,000 件の投稿を削除します:

```rust
let deleted = Post::query().oldest(Post::created_at).limit(1000).delete().await?;
```

<!-- A [query update](#updating-many-rows) orders and limits the same way. This publishes the ten oldest drafts: -->
[query update](#updating-many-rows) でも同じように並び順と件数を制限できます。次の例では、古い順に 10 件の下書きを公開します:

```rust
let drafts = Post::query().filter(Post::published_at.is_null()).oldest(Post::created_at).limit(10);
update!(drafts { published_at: laravel::now() }).await?;
```

<a name="route-model-binding"></a>
<!-- ## Route model binding -->
## Route model binding

<!-- A route that shows or changes one model usually takes its key in the URL, such as `/posts/42`. Instead of looking up the post yourself, take it as a handler argument. Laravel finds it by the route parameter named after the model in snake case: `{post}` for `Post`, and `{blog_post}` for `BlogPost`. Define the route in a route file, and take the model in the handler: -->
1 つのモデルを表示または変更するルートは通常、`/posts/42` のように URL にそのキーを含めます。自分で投稿を検索する代わりに、ハンドラーの引数として受け取ります。Laravel は、モデル名をスネークケースにした名前のルートパラメーターでモデルを検索します。`Post` には `{post}`、`BlogPost` には `{blog_post}` を使用します。ルートファイルでルートを定義し、ハンドラーでモデルを受け取ります:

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

<!-- The parameter holds the model's key, or the field that `route_key` names. A key with no row gives a 404, and so does one that doesn't parse, such as `/posts/hello` for an `i64` key. -->
パラメーターにはモデルのキー、または `route_key` で指定されたフィールドが入ります。対応する行がないキーは 404 になり、`i64` 型のキーに対する `/posts/hello` のように、解析できないものも同様です。

<!-- A model is also a route parameter when you build URLs, so `url::route` and `Redirect::route` take it in place of its key: -->
URL を構築するときもモデルはルートパラメーターになるため、`url::route` と `Redirect::route` はキーの代わりにモデルを受け取ります:

```rust
Ok(Redirect::route(posts::show, &post)) // "/posts/42", or "/posts/hello-world" with route_key = "slug"
```

<!-- To bind two parameters of one model type, such as `/users/{user}/friends/{friend}`, take one as `user: User` and find the other with `request.model::<User>("friend").await?`. -->
`/users/{user}/friends/{friend}` のように、同じモデル型の 2 つのパラメーターをバインドするには、一方を `user: User` として受け取り、もう一方を `request.model::<User>("friend").await?` で検索します。

<a name="customizing-the-key"></a>
<!-- ### Customizing the key -->
### Customizing the key

<!-- Sometimes one route finds a model by another field. A blog may link to its posts by slug while the admin pages keep using the key. Name the field after a colon in the route's parameter, and the handler still takes `post: Post`: -->
あるルートで、別のフィールドを使ってモデルを検索したい場合があります。ブログではスラッグで投稿にリンクし、管理ページでは引き続きキーを使うことができます。ルートのパラメータでコロンの後にフィールド名を指定しても、ハンドラは引き続き `post: Post` を受け取ります。

```rust
// src/routes/web.rs
route.get("/blog/{post:slug}", blog::show);
route.get("/admin/posts/{post}", admin::posts::show);
```

<!-- The field's type parses the parameter, as the key's type does, so a field must hold text, an integer, a UUID, or a ULID. A route that names a field the model doesn't have fails with a 500 that names the field. -->
キーの型と同様に、フィールドの型がパラメータを解析するため、フィールドにはテキスト、整数、UUID、または ULID が格納されている必要があります。モデルに存在しないフィールドを指定したルートは、そのフィールド名を示す 500 で失敗します。

<!-- The placeholder decides what fills it when you build the URL, so the same post links to both routes: -->
URL を構築するときにプレースホルダへ何を埋め込むかは、そのプレースホルダによって決まるため、同じ投稿から両方のルートへのリンクを生成できます。

```rust
url::route(blog::show, &post)?;         // "http://localhost/blog/hello-world"
url::route(admin::posts::show, &post)?; // "http://localhost/admin/posts/42"
```

<!-- When every route should find the model by the same field, set `route_key` on the model instead, as [Table and column names](#table-and-column-names) shows. -->
すべてのルートで同じフィールドを使ってモデルを検索する場合は、[Table and column names](#table-and-column-names) に示すように、代わりにモデルで `route_key` を設定します。

<a name="nested-models"></a>
<!-- ### Nested models -->
### Nested models

<!-- A route can nest one model under another, such as `/users/{user}/blog/{post:slug}`. When the child's parameter has a [custom key](#customizing-the-key), as `{post:slug}` does, the post binds only when it belongs to the user. A request for another user's post gets a 404, the same as for a missing one, so two users may each have a post called `hello-world`: -->
ルートでは、`/users/{user}/blog/{post:slug}` のように、あるモデルを別のモデルの下にネストできます。`{post:slug}` のように子のパラメータに [custom key](#customizing-the-key) がある場合、投稿がそのユーザーに属しているときにのみバインドされます。別のユーザーの投稿へのリクエストには、投稿が存在しない場合と同じ 404 が返されるため、2 人のユーザーがそれぞれ `hello-world` という投稿を持つことができます。

```rust
route.get("/users/{user}/blog/{post:slug}", blog::show);

pub async fn show(user: User, post: Post) -> laravel::Result<inertia::Response> {
    inertia::render("Posts/Show", props! { user, post })
}
```

<!-- A child found by its key, as in `/users/{user}/posts/{post}`, binds on its own, so the route finds any post. To scope it to the user too, call `scope_bindings` on the route: -->
`/users/{user}/posts/{post}` のようにキーで検索される子は単独でバインドされるため、ルートはどの投稿でも検索できます。ユーザーにもスコープを限定するには、ルートで `scope_bindings` を呼び出します。

```rust
route.get("/users/{user}/posts/{post}", posts::show).scope_bindings();
```

<!-- To scope every route of a group, call `scope_bindings` before `group`: -->
グループのすべてのルートのスコープを限定するには、`group` の前に `scope_bindings` を呼び出します。

```rust
route.scope_bindings().group(|route| {
    route.get("/users/{user}/posts/{post}", posts::show);
    route.get("/teams/{team}/members/{user}", members::show);
});
```

<!-- Laravel finds the post through a relationship between the two models. It looks first for the parent's [relationship](model-relationships.md) named after the child's parameter in the plural, such as `User::posts` for `{post}`. That relationship may be a `#[has_one]`, a `#[has_many]`, a `#[belongs_to_many]`, or a [through relationship](model-relationships.md#has-many-through). With `scope_bindings`, `/teams/{team}/members/{user}` binds only a member of the team, through the join table, and `/projects/{project}/deployments/{deployment}` binds only a deployment of one of the project's environments. When the parent has no relationship with that name, Laravel uses the child's `#[belongs_to]` relationship to the parent, or the only relationship between the two models. A relationship that picks [one of many](model-relationships.md#has-one-of-many) rows, such as `latest_order`, never scopes a binding. A [filtered relationship](model-relationships.md#filtered-relationships) holds some of the rows of an unfiltered one, so a team's `admins` doesn't get in the way of its `members`, and `/teams/{team}/members/{user}` still binds any member. -->
Laravel は、2 つのモデル間のリレーションを通じて投稿を検索します。まず、`{post}` に対する `User::posts` のように、子のパラメータを複数形にした名前を持つ、親の [relationship](model-relationships.md) を探します。そのリレーションは、`#[has_one]`、`#[has_many]`、`#[belongs_to_many]`、または [through relationship](model-relationships.md#has-many-through) のいずれかです。`scope_bindings` を使うと、`/teams/{team}/members/{user}` は中間テーブルを通じてチームのメンバーのみをバインドし、`/projects/{project}/deployments/{deployment}` はプロジェクトのいずれかの環境のデプロイのみをバインドします。親にその名前のリレーションがない場合、Laravel は子から親への `#[belongs_to]` リレーション、または 2 つのモデル間にある唯一のリレーションを使います。`latest_order` のように [one of many](model-relationships.md#has-one-of-many) 行を選択するリレーションは、バインディングのスコープを限定することはありません。[filtered relationship](model-relationships.md#filtered-relationships) はフィルタリングされていないものの行の一部を保持するため、チームの `admins` がその `members` を妨げることはなく、`/teams/{team}/members/{user}` は引き続きどのメンバーでもバインドします。

<!-- The parent is the parameter before the child, and its parameter names its model, as `{user}` names a `User`. A parameter such as `{author}` names the model of the child's relationship with that name, so this route finds the post among its author's posts when `Post` has an `author` relationship: -->
親は子の前にあるパラメータで、そのパラメータはモデルを表します。たとえば、`{user}` は `User` を表します。`{author}` のようなパラメータは、子が持つ同名のリレーションのモデルを表すため、`Post` に `author` リレーションがある場合、このルートは投稿の著者の投稿の中からその投稿を検索します。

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

<!-- The handler takes `post: Post`, and finds the author with `request.model::<User>("author").await?`. -->
ハンドラは `post: Post` を受け取り、`request.model::<User>("author").await?` で著者を検索します。

<!-- When two models have more than one relationship and none is named after the parameters, the request fails with a 500 that lists them, so name one of them after the parameters. When no relationship connects the two models, the child binds without a scope. -->
2つのモデルの間に複数のリレーションがあり、パラメータにちなんだ名前のリレーションがない場合、リクエストはそれらを列挙する 500 で失敗するため、いずれかのリレーションにパラメータにちなんだ名前を付けてください。2つのモデルを結ぶリレーションがない場合、子はスコープなしでバインドされます。

<!-- To bind a child with a custom key on its own, call `without_scoped_bindings` on the route, or on a group before `group`. The route then finds any post with that slug: -->
カスタムキーを持つ子を単独でバインドするには、ルートで `without_scoped_bindings` を呼び出すか、グループで `group` の前に呼び出します。これにより、ルートはそのスラッグを持つ任意の投稿を検索します。

```rust
route.get("/users/{user}/blog/{post:slug}", blog::show).without_scoped_bindings();
```

<!-- A route's own call wins over its group's, so one route in a `scope_bindings` group can call `without_scoped_bindings`, and the other way around. -->
ルート自身での呼び出しはグループでの呼び出しより優先されるため、`scope_bindings` グループ内の1つのルートで `without_scoped_bindings` を呼び出すことができ、その逆も可能です。

<a name="hooks"></a>
<!-- ## Hooks -->
## Hooks

<!-- Some rules apply to every write of a model, wherever the write comes from, such as a slug that always follows the article's title, or a locked article that nobody may change. Hooks run inside a model's own writes, before the row changes. A hook may change what's written, or return an error to stop the write, and the caller gets the error. Declare the model `#[model(hooks)]` and implement `Hooks`. Every method has a default that does nothing, so implement only the ones you need: -->
常に記事のタイトルに合わせたスラッグや、誰も変更できないロックされた記事など、一部のルールは、書き込み元にかかわらず、モデルへのすべての書き込みに適用されます。フックは、モデル自身の書き込み処理の内部で、行が変更される前に実行されます。フックは書き込まれる内容を変更したり、エラーを返して書き込みを停止したりでき、そのエラーは呼び出し元に渡されます。モデルを `#[model(hooks)]` として宣言し、`Hooks` を実装してください。すべてのメソッドには何もしないデフォルト実装があるため、必要なものだけを実装してください。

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

<!--
| Hook | Receives | Runs |
| --- | --- | --- |
| `creating` | A `Draft` of the columns about to be inserted | Before an insert |
| `updating` | The model with its changes, and the `Changes` | Before an update. The update also writes the changes the hook makes to the model |
| `deleting` | The model | Before the delete |
-->
| フック | 受け取る値 | 実行タイミング |
| --- | --- | --- |
| `creating` | 挿入される列の `Draft` | 挿入前 |
| `updating` | 変更が反映されたモデルと `Changes` | 更新前。更新時には、フックがモデルに加えた変更も書き込まれる |
| `deleting` | モデル | 削除前 |

<!-- The slug needs both hooks. `creating` sets it from the new row's title, and `updating` sets it again when the title changes. `creating` receives a `Draft` instead of the model, because there's no model until the row is inserted. `draft.get(column)` returns the value the insert gives a column, or `None`, and `draft.set(column, value)` changes it. -->
スラッグには両方のフックが必要です。`creating` は新しい行のタイトルからスラッグを設定し、`updating` はタイトルが変更されたときに再設定します。行が挿入されるまでモデルは存在しないため、`creating` はモデルの代わりに `Draft` を受け取ります。`draft.get(column)` は挿入によってカラムに与えられる値、または `None` を返し、`draft.set(column, value)` はその値を変更します。

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- After each write of one model, Laravel dispatches an [event](events.md): `Created<Post>`, `Updated<Post>`, or `Deleted<Post>`, from `laravel::model`. Listen for them to react to a write without changing the code that makes it, such as to send a welcome email when a user signs up: -->
1つのモデルへの書き込みが行われるたびに、Laravel は `laravel::model` の [event](events.md)（`Created<Post>`、`Updated<Post>`、または `Deleted<Post>`）をディスパッチします。ユーザーの登録時にウェルカムメールを送信するなど、書き込みを行うコードを変更せずに書き込みに反応するには、これらのイベントをリッスンします。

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

<!-- Each event has a `model` field. `Created` holds the row as the database stored it, and `Deleted` holds the model whose row is gone. Inside a [transaction](database.md#transactions), the listener waits until the transaction around the write commits, and doesn't run after a rollback, so the email never goes out for a user who doesn't exist. A listener marked [`#[listener(at_dispatch)]`](events.md#running-listeners-in-the-transaction) runs during the write instead, so its own writes roll back with the transaction. -->
各イベントには `model` フィールドがあります。`Created` はデータベースに保存された状態の行を保持し、`Deleted` は行が削除されたモデルを保持します。[transaction](database.md#transactions) 内では、リスナーは書き込みを囲むトランザクションがコミットされるまで待機し、ロールバック後には実行されないため、存在しないユーザーにメールが送信されることはありません。[`#[listener(at_dispatch)]`](events.md#running-listeners-in-the-transaction) が付いたリスナーは、代わりに書き込み中に実行されるため、リスナー自身による書き込みもトランザクションとともにロールバックされます。

<!-- `Updated` also has `changes`, the columns whose values changed: -->
`Updated` には、値が変更されたカラムを表す `changes` もあります。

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

<!-- `changes.new(column)` returns the new value. Iterating `changes` gives each changed column with its `column` name and its `old` and `new` values, which suits an audit log. -->
`changes.new(column)` は新しい値を返します。`changes` を反復処理すると、変更された各カラムについて、`column` の名前と `old` および `new` の値が得られるため、監査ログに適しています。

<!-- To send the email from a worker instead, mark the listener [`#[listener(queued)]`](events.md#queued-listeners). The queue stores the model's key. The worker reads the row again before the listener runs. In a queued listener, `changes` has the names of the changed columns but not their values, so call `changes.has(column)` or `changes.columns()`. A queued listener can't take `Deleted`, because its row is gone. [Jobs](queues.md#models-in-jobs) may hold models the same way. -->
代わりにワーカーからメールを送信するには、リスナーに [`#[listener(queued)]`](events.md#queued-listeners) を付けます。キューはモデルのキーを保存します。ワーカーはリスナーが実行される前に行を再度読み込みます。キューに入れられたリスナーでは、`changes` に変更されたカラムの名前は含まれますが、値は含まれないため、`changes.has(column)` または `changes.columns()` を呼び出してください。`Deleted` は行が削除されているため、キューに入れられたリスナーでは受け取れません。[Jobs](queues.md#models-in-jobs) も同じ方法でモデルを保持できます。

<a name="muting-events"></a>
<!-- ### Muting events -->
### Muting events

<!-- To write without dispatching events, such as in a seeder that shouldn't send email, call `quietly` on a create or an update, or call `delete_quietly`: -->
メールを送信すべきでないシーダー内などで、イベントをディスパッチせずに書き込むには、作成または更新に対して `quietly` を呼び出すか、`delete_quietly` を呼び出します。

```rust
create!(Post { title: "Hello", user: &user }).quietly().await?;
update!(post { views += 1 }).quietly().await?;
post.delete_quietly().await?;
```

<!-- `model::without_events` mutes every model event in a block of work. Hooks still run, so a slug that `creating` sets is still written: -->
`model::without_events` は処理ブロック内のすべてのモデルイベントを抑制します。フックは引き続き実行されるため、`creating` が設定するスラッグも引き続き書き込まれます。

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
<!-- ### Which writes run hooks and events -->
### Which writes run hooks and events

<!-- Hooks and events run for writes of one model. Query writes, `insert`, and `upsert` change rows without reading them as models, so they run neither: -->
フックとイベントは、単一のモデルへの書き込み時に実行されます。クエリによる書き込み、`insert`、`upsert`は、行をモデルとして読み込まずに変更するため、どちらも実行されません:

<!--
| Write | Hooks | Event |
| --- | --- | --- |
| `create!`, `create`, lists, related models, and creates through a relationship | `creating` for each row | `Created` for each row |
| `first_or_create` and `update_or_create` | `creating` when they insert, `updating` when they update | `Created` when they insert, `Updated` when they change a row |
| `update!`, `update`, `increment`, and `decrement` | `updating` | `Updated` |
| `delete` and `destroy` | `deleting` | `Deleted` for each model |
| `insert`, `upsert`, `update_values`, and `update!`, `update`, and `delete` on a query | None | None |
-->
| 書き込み | フック | イベント |
| --- | --- | --- |
| `create!`、`create`、リスト、関連モデル、およびリレーションシップを介した作成 | 各行に対して `creating` | 各行に対して `Created` |
| `first_or_create` と `update_or_create` | 挿入時は `creating`、更新時は `updating` | 挿入時は `Created`、行を変更したときは `Updated` |
| `update!`、`update`、`increment`、および`decrement` | `updating` | `Updated` |
| `delete` と `destroy` | `deleting` | 各モデルに対して `Deleted` |
| クエリでの`insert`、`upsert`、`update_values`、および`update!`、`update`、および`delete` | なし | なし |

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In a test, create the rows you need with [factories](factories.md), make your request, then check the database with the [database assertions](testing.md#testing-the-database). Use [`refresh_database`](testing.md#refreshing-the-database) so each test starts from your migrations and its rows disappear when it ends: -->
テストでは、[factories](factories.md)で必要な行を作成し、リクエストを送信してから、[database assertions](testing.md#testing-the-database)でデータベースを確認します。各テストがマイグレーションに基づく状態で始まり、終了時にその行が削除されるように、[`refresh_database`](testing.md#refreshing-the-database)を使用します。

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

<!-- Auto-increment keys keep counting from one test to the next, so assert the keys of the rows you created, as above, rather than fixed ones such as `1`. -->
自動インクリメントのキーはテストをまたいで増え続けるため、`1`のような固定値ではなく、上記のように作成した行のキーをアサートしてください。
