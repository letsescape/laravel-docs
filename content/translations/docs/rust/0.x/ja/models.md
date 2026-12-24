<!-- # Database: Models -->
# Database: Models

- [Introduction](#introduction)
- [Declaring models](#declaring-models)
    - [Table and column names](#table-and-column-names)
    - [Primary keys](#primary-keys)
    - [Defining fields](#defining-fields)
    - [Timestamps](#timestamps)
    - [Enum columns](#enum-columns)
    - [JSON columns](#json-columns)
    - [Values over several columns](#values-over-several-columns)
- [Retrieving models](#retrieving-models)
    - [Filtering with typed columns](#filtering-with-typed-columns)
    - [Aggregates](#aggregates)
    - [Comparing with subqueries](#comparing-with-subqueries)
    - [Paginating results](#paginating-results)
    - [Scopes](#scopes)
    - [Chunking and streaming](#chunking-and-streaming)
    - [Ordering results](#ordering-results)
    - [Comparing models](#comparing-models)
- [Route model binding](#route-model-binding)
    - [Customizing the key](#customizing-the-key)
    - [Nested models](#nested-models)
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
- [Serializing models](#serializing-models)
- [Hooks](#hooks)
- [Events](#events)
    - [Muting events](#muting-events)
    - [Which writes run hooks and events](#which-writes-run-hooks-and-events)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel includes a built-in object-relational mapper (ORM) for working with your database using typed Rust structs. Each database table has a corresponding model that lets you query, insert, update, and delete records while checking column names, relationships, and types at compile time. -->
Laravelには、型付きのRust構造体でデータベースを操作するためのオブジェクトリレーショナルマッパー（ORM）が組み込まれています。各データベーステーブルには対応するモデルがあり、コンパイル時にカラム名、リレーション、型を検査しながら、レコードの検索、挿入、更新、削除を行えます。

<!-- A model is a Rust struct annotated with `#[model]`, where each field maps to a column and each instance represents a row. Models build on the same [query builder](queries.md) used for raw tables, and use the `create!` and `update!` macros to write changes safely. -->
モデルは `#[model]` を付けたRust構造体です。各フィールドがカラムに対応し、各インスタンスが1行を表します。モデルは通常のテーブルに使用するものと同じ[query builder](queries.md)を基盤とし、`create!` と `update!` マクロで変更を安全に書き込みます。

<!-- Before getting started, [configure a database connection](database.md#configuration) and create the model's table with a [migration](migrations.md). Models live in `src/models/`, one file per model, alongside the included `User` model: -->
まずデータベース接続を設定し（[configure a database connection](database.md#configuration)）、[migration](migrations.md)でモデルのテーブルを作成してください。モデルは、付属の `User` モデルとともに `src/models/` にモデルごとに1ファイルずつ配置します。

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

<!-- `#[default]` marks a column that has a database default (`votes` and `views`, for example), allowing you to omit those fields in `create!` and receive the database-assigned value back. The `user` field is not a database column; it defines a [relationship](model-relationships.md#belongs-to) to the user who authored the post. -->
`#[default]` は、データベースのデフォルト値を持つカラム（例：`votes` と `views`）を示します。これにより、`create!` でこれらのフィールドを省略し、データベースが割り当てた値を受け取ることができます。`user` フィールドはデータベースのカラムではなく、投稿を作成したユーザーへの [relationship](model-relationships.md#belongs-to) を定義します。

<!-- You can query a model directly from a route handler: -->
ルートハンドラから直接モデルに対してクエリを実行できます：

```rust
use laravel::inertia::{self, Page, props};

use crate::models::Post;

pub async fn index() -> laravel::Result<Page> {
    let posts = Post::query()
        .filter(Post::votes.gt(100) & Post::published_at.is_not_null())
        .order_by(Post::published_at.desc())
        .get()
        .await?;

    Ok(inertia::render("Posts/Index", props! { posts }))
}
```

<!-- `Post::votes` and `Post::published_at` are [typed columns](#filtering-with-typed-columns). Because each column carries its Rust type, comparing `Post::votes` against a string fails at compile time rather than failing at runtime. -->
`Post::votes` と `Post::published_at` は[typed columns](#filtering-with-typed-columns)です。各カラムがRustの型情報を持つため、`Post::votes` を文字列と比較すると、実行時ではなくコンパイル時に失敗します。

<a name="declaring-models"></a>
<!-- ## Declaring models -->
## Declaring models

<!-- Apply `#[model]` to a struct with named [fields](#defining-fields). Each field's Rust type determines how its column is read and written, and nullable columns are wrapped in `Option<T>`. -->
名前付きの[fields](#defining-fields)を持つ構造体に `#[model]` を付けてください。各フィールドのRust型によってカラムの読み書きの方法が決まり、NULLを許容するカラムは `Option<T>` で包みます。

<!-- The `#[model]` macro derives `Clone`, `Debug`, and `Serialize` automatically, so you do not need to derive them yourself. To control which fields appear in JSON and Inertia responses, check out [Serializing models](#serializing-models). -->
`#[model]` マクロは `Clone`、`Debug`、`Serialize` を自動的に導出するため、自分で導出する必要はありません。JSONやInertiaのレスポンスに含めるフィールドの制御については、[Serializing models](#serializing-models)を参照してください。

<a name="table-and-column-names"></a>
<!-- ### Table and column names -->
### Table and column names

<!-- Laravel infers table, primary key, and column names by convention, so most models require no overrides: -->
Laravelは規約に従ってテーブル名、主キー、カラム名を推論するため、ほとんどのモデルでは上書き指定が不要です。

<!--
| Convention | Rule | Override |
| --- | --- | --- |
| Connection | The default connection | `#[model(connection = "directory")]` |
| Table | The struct's name in snake case, made plural: `BlogPost` is `blog_posts`, and `Category` is `categories` | `#[model(table = "people")]` |
| Key | The `id` field | `#[key]` on another field |
| Column | The field's name | `#[column("is_admin")]` on the field |
| Route key | The key | `#[model(route_key = "slug")]` |
-->
| 規約 | ルール | オーバーライド |
| --- | --- | --- |
| 接続 | デフォルトの接続 | `#[model(connection = "directory")]` |
| テーブル | 構造体名をスネークケースにして複数形にしたもの: `BlogPost` は `blog_posts`、`Category` は `categories` | `#[model(table = "people")]` |
| キー | `id` フィールド | 別のフィールドに `#[key]` を指定 |
| カラム | フィールド名 | フィールドに `#[column("is_admin")]` を指定 |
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

<!-- `#[model]` generates associated functions and methods such as `query`, `find`, `create`, `update`, and `delete`, so a struct field cannot reuse those names. If a table has a column named `query`, name the Rust field something else and annotate it with `#[column("query")]`. -->
`#[model]` は `query`、`find`、`create`、`update`、`delete` などの関連関数やメソッドを生成するため、構造体のフィールドにはそれらの名前を再利用できません。テーブルに `query` というカラムがある場合は、Rustのフィールドに別の名前を付け、`#[column("query")]` を指定してください。

<a name="primary-keys"></a>
<!-- ### Primary keys -->
### Primary keys

<!-- Laravel determines how new primary keys are generated from the key field's type. Most tables use an auto-incrementing `i64` key assigned by the database: -->
Laravel は、キーのフィールドの型に基づいて、新しい主キーの生成方法を決定します。ほとんどのテーブルでは、データベースによって割り当てられる自動インクリメントの `i64` キーを使用します:

<!--
| Key type | New keys |
| --- | --- |
| `i64`, `i32`, and the other integer types | Assigned by the database, like the auto-incrementing column created by `table.id()` |
| `Uuid` | `create` generates a time-ordered version 7 UUID |
| `Ulid` | `create` generates a ULID |
| `String` | Must be provided explicitly when creating the model |
-->
| キーの型 | 新しいキー |
| --- | --- |
| `i64`、`i32`、およびその他の整数型 | `table.id()` によって作成される自動インクリメント列のように、データベースによって割り当てられる |
| `Uuid` | `create` が時系列順のバージョン 7 UUID を生成 |
| `Ulid` | `create` が ULID を生成 |
| `String` | モデルの作成時に明示的に指定する必要があります |

<a name="defining-fields"></a>
<!-- ### Defining fields -->
### Defining fields

<!-- Each field on a model struct corresponds to a column in its database table. Wrap nullable columns in `Option<T>`, and annotate columns that have a database default value with `#[default]` so you can omit them when creating records. -->
モデル構造体の各フィールドは、データベーステーブルのカラムに対応します。NULLを許容するカラムは `Option<T>` で包み、データベースのデフォルト値を持つカラムには `#[default]` を付けて、レコード作成時に省略できるようにしてください。

<!-- For example, an `Invoice` model might combine numbers, exact decimals, calendar dates, IP addresses, and timestamps: -->
たとえば、`Invoice` モデルには数値、正確な十進数、暦日、IPアドレス、タイムスタンプを組み合わせられます。

```rust
use std::net::IpAddr;

use laravel::model::model;
use laravel::numeric::Decimal;
use laravel::str::Uuid;
use laravel::time::{Timestamp, civil::Date};

#[model]
pub struct Invoice {
    pub id: Uuid,
    pub number: String,
    pub subtotal: Decimal,
    #[default]
    pub paid: bool,
    pub due_on: Option<Date>,
    pub billed_from: Option<IpAddr>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
```

<!-- Laravel supports the following field types out of the box (any of them may be wrapped in `Option<T>` for nullable columns): -->
Laravelは次のフィールド型を標準でサポートします。NULLを許容するカラムでは、どの型も `Option<T>` で包めます。

<!--
| Rust type | Import | Column kind |
| --- | --- | --- |
| `i8`, `i16`, `i32`, `i64` | Prelude | Signed integers |
| `u8`, `u16`, `u32`, `u64`, `usize` | Prelude | Unsigned integers |
| `f32`, `f64` | Prelude | Floating-point numbers |
| `Decimal` | `laravel::numeric::Decimal` | Exact [decimals](database.md#decimals) (money, rates) |
| `bool` | Prelude | Booleans |
| `String` | Prelude | Text / `VARCHAR` |
| `Vec<u8>` | Prelude | Binary / `BLOB` / `BYTEA` |
| `Timestamp` | `laravel::time::Timestamp` | Timestamps (`TIMESTAMPTZ` / `TIMESTAMP`) |
| `civil::Date`, `civil::Time`, `civil::DateTime` | `laravel::time::civil` | Calendar dates, times, and datetimes |
| `Uuid`, `Ulid` | `laravel::str` | UUIDs and ULIDs |
| `IpAddr`, `Ipv4Addr`, `Ipv6Addr` | `std::net` | IP addresses |
| `Json<T>`, `serde_json::Value`, `#[derive(db::Json)]` | `laravel::db` | [JSON columns](#json-columns) |
| `#[derive(Enum)]` | Prelude | [Enum columns](#enum-columns) |
| `Vector` | `laravel::db::Vector` | Vector embeddings (`pgvector` / MariaDB) |
| `Encrypted<T>` | `laravel::crypt::Encrypted` | [Encrypted columns](encryption.md#encrypting-model-columns) |
| `PasswordHash` | `laravel::hash::PasswordHash` | Hashed passwords |
| `RememberToken` | `laravel::auth::RememberToken` | Authentication remember tokens |
-->
| Rustの型 | インポート | カラムの種類 |
| --- | --- | --- |
| `i8`, `i16`, `i32`, `i64` | プレリュード | 符号付き整数 |
| `u8`, `u16`, `u32`, `u64`, `usize` | Prelude | 符号なし整数 |
| `f32`, `f64` | プレリュード | 浮動小数点数 |
| `Decimal` | `laravel::numeric::Decimal` | 正確な [decimals](database.md#decimals)（金額、レート） |
| `bool` | プレリュード | 真偽値 |
| `String` | プレリュード | テキスト / `VARCHAR` |
| `Vec<u8>` | プレリュード | バイナリ / `BLOB` / `BYTEA` |
| `Timestamp` | `laravel::time::Timestamp` | タイムスタンプ (`TIMESTAMPTZ` / `TIMESTAMP`) |
| `civil::Date`, `civil::Time`, `civil::DateTime` | `laravel::time::civil` | 暦日、時刻、日時 |
| `Uuid`, `Ulid` | `laravel::str` | UUIDとULID |
| `IpAddr`, `Ipv4Addr`, `Ipv6Addr` | `std::net` | IPアドレス |
| `Json<T>`, `serde_json::Value`, `#[derive(db::Json)]` | `laravel::db` | [JSON columns](#json-columns) |
| `#[derive(Enum)]` | プレリュード | [Enum columns](#enum-columns) |
| `Vector` | `laravel::db::Vector` | ベクトル埋め込み (`pgvector` / MariaDB) |
| `Encrypted<T>` | `laravel::crypt::Encrypted` | [Encrypted columns](encryption.md#encrypting-model-columns) |
| `PasswordHash` | `laravel::hash::PasswordHash` | ハッシュ化されたパスワード |
| `RememberToken` | `laravel::auth::RememberToken` | 認証状態を保持するためのトークン |

<a name="timestamps"></a>
<!-- ### Timestamps -->
### Timestamps

<!-- If your model defines `created_at` and `updated_at` fields (as `Timestamp` or `Option<Timestamp>` to match [`table.timestamps()`](schema.md#column-types)), Laravel populates both automatically on `create!` and refreshes `updated_at` on every update. If you explicitly pass a timestamp during a create or update, Laravel preserves your value, which is useful when importing historical records. Laravel truncates model timestamps to the connection's [time precision](database.md#time-precision) so they match what the database stores. -->
モデルに `created_at` と `updated_at` フィールドを定義すると（[`table.timestamps()`](schema.md#column-types)に合わせて `Timestamp` または `Option<Timestamp>` を使用）、Laravelは `create!` 時に両方を自動設定し、更新のたびに `updated_at` を更新します。作成や更新時にタイムスタンプを明示的に渡した場合は、その値が保持されるため、過去のレコードのインポートに役立ちます。Laravelは、データベースに保存される値と一致するよう、モデルのタイムスタンプを接続の[time precision](database.md#time-precision)で切り捨てます。

<!-- Model query methods (`update`, `increment`, and `decrement`) also maintain `updated_at`. Bulk `insert` calls and raw [`db::table`](queries.md) queries do not set timestamps automatically, so supply them explicitly when needed. -->
モデルのクエリメソッド（`update`、`increment`、`decrement`）も `updated_at` を管理します。一括 `insert` 呼び出しと生の [`db::table`](queries.md) クエリはタイムスタンプを自動設定しないため、必要に応じて明示的に指定してください。

<a name="enum-columns"></a>
<!-- ### Enum columns -->
### Enum columns

<!-- To store a Rust enum in a text column, derive `Enum` alongside `Clone`, `Debug`, `Serialize`, and `Deserialize`. Laravel stores each variant using its Serde name (`"pro"` with `#[serde(rename_all = "snake_case")]`): -->
Rust の列挙型をテキストカラムに保存するには、`Clone`、`Debug`、`Serialize`、`Deserialize` とともに `Enum` を derive します。Laravel は各バリアントをその Serde 名（`#[serde(rename_all = "snake_case")]` を指定した場合は `"pro"`）で保存します:

```rust
// src/models/customer.rs
use laravel::prelude::*;
use laravel::model::model;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Plan {
    Free,
    Pro,
}

#[model]
pub struct Customer {
    pub id: i64,
    pub email: String,
    pub plan: Plan,
}
```

<!-- Enum columns work with typed queries and writes, like `Customer::plan.eq(Plan::Pro)` and `update!(customer { plan: Plan::Pro })`. To store an enum whose variants carry data, derive [`db::Json`](#json-columns) and store it in a JSON column instead. -->
列挙型カラムは、`Customer::plan.eq(Plan::Pro)` や `update!(customer { plan: Plan::Pro })` など、型付きのクエリや書き込みで使用できます。バリアントがデータを持つ列挙型を保存するには、[`db::Json`](#json-columns) を derive し、代わりに JSON カラムに保存します。

<a name="json-columns"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- When a column stores structured JSON data, such as user preferences or integration settings, define a Rust struct for the shape and derive `db::Json` alongside `Clone`, `Debug`, `Serialize`, and `Deserialize`. Back the column with `table.json(..)` or `table.jsonb(..)` in your migration: -->
ユーザー設定や連携設定などの構造化されたJSONデータをカラムに保存する場合は、その形に合うRust構造体を定義し、`Clone`、`Debug`、`Serialize`、`Deserialize` とともに `db::Json` を導出します。マイグレーションでは `table.json(..)` または `table.jsonb(..)` でカラムを作成してください。

```rust
// src/models/user.rs
use laravel::db;
use laravel::model::model;
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, db::Json)]
pub struct Preferences {
    pub theme: String,
    pub notifications: bool,
}

#[model]
pub struct User {
    pub id: i64,
    pub email: String,
    pub preferences: Preferences,
}
```

<!-- If you don't need a dedicated struct, fields may also use `Json<Vec<T>>`, `Json<HashMap<K, V>>`, or `serde_json::Value`. You can pass a plain `T` or `&T` to a `Json<T>` column in `create!`, `update!`, and fill structs, so a form's `tags: Vec<String>` validated with `each(..)` fills a `tags: Json<Vec<String>>` column. -->
専用の構造体が不要な場合は、フィールドに `Json<Vec<T>>`、`Json<HashMap<K, V>>`、または `serde_json::Value` を使用することもできます。`create!`、`update!`、および fill 構造体の `Json<T>` カラムには、通常の `T` または `&T` を渡せるため、`each(..)` でバリデーションされたフォームの `tags: Vec<String>` で `tags: Json<Vec<String>>` カラムを埋められます。

<!-- To fill a JSON column from a form, mark its struct `#[laravel::input]` instead of deriving `Deserialize`. Each field can then have its own [validation rules](validation.md#nested-objects): -->
フォームから JSON カラムに値を設定するには、`Deserialize` を derive する代わりに、その構造体に `#[laravel::input]` を付けます。これにより、各フィールドに独自の [validation rules](validation.md#nested-objects) を設定できます:

```rust
#[laravel::input]
#[derive(Clone, Debug, PartialEq, Serialize, db::Json)]
pub struct Preferences {
    #[validate(one_of(["light", "dark"]))]
    pub theme: String,
    pub notifications: bool,
}
```

<!-- When creating a model with a `db::Json` field, pass a variable or wrap an inline struct literal in parentheses inside `create!` so it isn't parsed as a nested [related model](#creating-related-models-together): -->
`db::Json` フィールドを持つモデルを作成する場合は、変数を渡すか、`create!` 内でインラインの構造体リテラルを括弧で囲み、ネストされた [related model](#creating-related-models-together) として解析されないようにします:

```rust
use laravel::model::create;

let preferences = Preferences {
    theme: "light".into(),
    notifications: true,
};

let mut user = create!(User { email: "taylor@laravel.com", preferences }).await?;
```

<!-- To replace the whole JSON value, pass the updated struct to `update!`: -->
JSON値全体を置き換えるには、変更後の構造体を `update!` に渡してください。

```rust
use laravel::model::update;

let mut preferences = user.preferences.clone();
preferences.theme = "dark".into();

update!(user { preferences }).await?;
```

<!-- To update a single nested key in place without replacing the entire JSON document, call `update_values` with `db::values!` and arrow notation (`column->key`). Calling `update_values` on a model writes the change in SQL and reloads the model in place, while calling it on a query updates all matching rows in a single statement: -->
JSONドキュメント全体を置き換えずにネストしたキーを1つだけ更新するには、`db::values!` と矢印表記（`column->key`）を使って `update_values` を呼び出します。モデルで `update_values` を呼ぶと、SQLで変更を書き込み、そのモデルをその場で再読み込みします。クエリで呼ぶと、一致するすべての行を1つの文で更新します。

```rust
use laravel::db::values;

user.update_values(values! { "preferences->theme": "dark" }).await?;

User::query()
    .filter(User::id.eq(user.id))
    .update_values(values! { "preferences->notifications": false })
    .await?;
```

<!-- You can also filter models by JSON keys directly on the typed column with `path`, separating nested keys with `->` and indexing arrays with `[n]`, or check JSON array membership and length with `json_contains` and `json_length`: -->
型付きカラムで `path` を使い、JSONキーによってモデルを直接絞り込むこともできます。ネストしたキーは `->` で区切り、配列は `[n]` で要素を指定します。また、`json_contains` と `json_length` でJSON配列への値の包含や長さを確認できます。

```rust
let dark_mode_users = User::query()
    .filter(User::preferences.path("theme").eq("dark"))
    .get()
    .await?;

let email_subscribers = User::query()
    .filter(User::preferences.path("notifications->email").eq(true))
    .filter(User::preferences.path("languages[0]").eq("en"))
    .get()
    .await?;
```

<!-- To learn more about JSON path expressions, `json_contains`, and `json_length`, check out the [query builder's JSON columns section](queries.md#json-columns). -->
JSONパス式、`json_contains`、`json_length` の詳細は、[query builder's JSON columns section](queries.md#json-columns)を参照してください。

<a name="values-over-several-columns"></a>
<!-- ### Values over several columns -->
### Values over several columns

<!-- When a value spans multiple columns (like a price with an amount and currency that you want to sum and index separately), derive `db::Embed` on a struct holding those columns and mark the model field `#[embed]`: -->
値が複数のカラムにまたがる場合（金額と通貨を個別に集計したりインデックスを付けたりしたい価格など）は、それらのカラムを保持する構造体で `db::Embed` を derive し、モデルのフィールドに `#[embed]` を付けます:

```rust
// src/models/order.rs
use laravel::db;
use laravel::model::model;
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, db::Embed)]
pub struct Money {
    pub amount: i64,
    pub currency: String,
}

#[model]
pub struct Order {
    pub id: i64,
    #[embed]
    pub total: Money,
    #[embed(prefix = "refunded")]
    pub refunded: Money,
}
```

<!-- By default, Laravel prefixes each embedded column with the model's field name, so `total` maps to `total_amount` and `total_currency`, and `refunded` maps to `refunded_amount` and `refunded_currency`. Pass `#[embed(prefix = "")]` to use the embedded struct's field names without a prefix. The embedded struct should derive `Clone`, `Debug`, `Serialize`, and `Deserialize` alongside `db::Embed`, and each of its fields must be a valid column type. -->
Laravelはデフォルトで、埋め込みカラムの名前にモデルのフィールド名を接頭辞として付けます。そのため、`total` は `total_amount` と `total_currency` に、`refunded` は `refunded_amount` と `refunded_currency` に対応します。接頭辞なしで埋め込み構造体のフィールド名を使うには、`#[embed(prefix = "")]` を指定します。埋め込み構造体では `db::Embed` とともに `Clone`、`Debug`、`Serialize`、`Deserialize` を導出し、各フィールドを有効なカラム型にする必要があります。

<!-- Passing a single `Money` value populates all of its underlying columns across `create!`, `update!`, [fill structs](#fill-structs), and query updates. Wrap a struct literal in parentheses inside `create!` so it is not parsed as a nested related model: -->
1つの `Money` 値を渡すと、`create!`、`update!`、[fill structs](#fill-structs)、クエリによる更新のいずれでも、その値を構成するすべてのカラムが設定されます。`create!` 内では構造体リテラルを丸括弧で囲み、ネストした関連モデルとして解析されないようにしてください。

```rust
use laravel::model::{create, update};

let usd = |amount| Money { amount, currency: "USD".into() };

let mut order = create!(Order {
    total: usd(1500),
    refunded: (Money { amount: 0, currency: "USD".into() }),
})
.await?;

update!(order { refunded: usd(500) }).await?;
```

<!-- `Order::total` exposes a typed column for each embedded field, allowing you to filter or pluck individual sub-columns, or compare the entire embedded value at once with `eq` and `ne`: -->
`Order::total` は埋め込みフィールドごとに型付きカラムを公開するため、個々のサブカラムの絞り込みやpluck、あるいは `eq` と `ne` による埋め込み値全体の比較ができます。

```rust
let large_orders = Order::query()
    .filter(Order::total.amount.gt(1000))
    .get()
    .await?;

let currencies = Order::query()
    .pluck(Order::total.currency)
    .await?;

let price = Money { amount: 1500, currency: "USD".into() };

let matching = Order::query().filter(Order::total.eq(&price)).get().await?;
let others = Order::query().filter(Order::total.ne(&price)).get().await?;
```

<!-- Updates only write the sub-columns that actually changed, and JSON serialization represents the field as a nested object (`"total": { "amount": 1500, "currency": "USD" }`). -->
更新時には実際に変更されたサブカラムだけが書き込まれ、JSON シリアライズではフィールドがネストされたオブジェクト（`"total": { "amount": 1500, "currency": "USD" }`）として表現されます。

<a name="retrieving-models"></a>
<!-- ## Retrieving models -->
## Retrieving models

<!-- Once you have declared a model and migrated its table, you can retrieve all records from the table using `all`: -->
モデルを宣言してテーブルのマイグレーションを実行したら、`all` でテーブルの全レコードを取得できます。

```rust
use crate::models::Post;

let posts = Post::all().await?;
```

<!-- For filtering, ordering, limits, or [pagination](pagination.md), begin a query with `Post::query()`, which wraps the [query builder](queries.md) for the model's table, and finish it with `get`: -->
絞り込み、並べ替え、件数制限、[pagination](pagination.md)を行うには、モデルのテーブル用の[query builder](queries.md)を包む `Post::query()` でクエリを開始し、最後に `get` を呼びます。

```rust
let posts = Post::query()
    .filter(Post::published_at.is_not_null())
    .order_by(Post::published_at.desc())
    .limit(10)
    .get()
    .await?;
```

<!-- To retrieve a single model by its primary key, call `find`, which returns `Option<Post>`: -->
主キーで1つのモデルを取得するには、`Option<Post>` を返す `find` を呼び出してください。

```rust
let post: Option<Post> = Post::find(1).await?;
```

<!-- If you'd rather fail with a `404` response when no matching row exists, use `find_or_fail`. It returns a `ModelNotFound` error that Laravel automatically converts into a `404` response (rendering ``No query results for model `Post` with the key `1`.`` for JSON clients or a 404 error page for browsers): -->
一致する行がない場合に `404` レスポンスで失敗させるには、`find_or_fail` を使用します。このメソッドは `ModelNotFound` エラーを返し、Laravelが自動的に `404` レスポンスへ変換します。JSONクライアントには ``No query results for model `Post` with the key `1`.`` を、ブラウザには404エラーページを表示します。

```rust
use laravel::prelude::*;

use crate::models::Post;

pub async fn show(Params(id): Params<i64>) -> laravel::Result<Json<Post>> {
    // Returns a 404 response automatically if no post has this ID...
    let post = Post::find_or_fail(id).await?;

    Ok(Json(post))
}
```

<!-- When a model's ID comes directly from a route parameter like this, you'll usually let [route model binding](#route-model-binding) load the model and return the `404` for you automatically. -->
このようにモデルIDをルートパラメータから直接受け取る場合は、通常、[route model binding](#route-model-binding)によるモデルの読み込みと `404` の自動返却を利用します。

<!-- To retrieve multiple models by their primary keys in a single query, pass a list of keys to `find_many`: -->
主キーから複数のモデルを1つのクエリで取得するには、キーのリストを `find_many` に渡してください。

```rust
let posts = Post::find_many([1, 2, 3]).await?;
```

<!-- To retrieve the first model matching a condition, use `first_where`, or chain `first` or `first_or_fail` onto a query. Like `find_or_fail`, `first_or_fail` responds with a `404` when no row matches: -->
条件に一致する最初のモデルを取得するには、`first_where` を使うか、クエリに `first` または `first_or_fail` をチェーンします。`find_or_fail` と同様に、`first_or_fail` も一致する行がない場合は `404` を返します。

```rust
let post = Post::first_where(Post::title.eq("Hello")).await?;

let post = Post::query()
    .filter(Post::votes.gt(100))
    .order_by(Post::published_at.desc())
    .first()
    .await?;

let post = Post::query()
    .filter(Post::slug.eq(slug))
    .first_or_fail()
    .await?;
```

<!-- When you already have a collection of models and need their primary keys, call `keys()` on the slice or `Vec` to extract them in order: -->
すでにモデルのコレクションがあり、その主キーが必要な場合は、スライスや `Vec` で `keys()` を呼び出して順番に取り出します。

```rust
let users = User::query()
    .order_by(User::name)
    .limit(10)
    .get()
    .await?;

let posts = Post::query()
    .filter(Post::user_id.is_in(users.keys()))
    .get()
    .await?;
```

<!-- To retrieve a single column's values without hydrating full models, pass a typed column to `pluck` (returning `Vec<T>`) or `value` (returning `Option<T>`). Both infer the column's exact Rust type automatically: -->
モデル全体をハイドレーションせずに1つのカラムの値を取得するには、型付きカラムを `pluck`（`Vec<T>` を返す）または `value`（`Option<T>` を返す）に渡します。どちらもカラムの正確なRust型を自動的に推論します。

```rust
let titles = Post::query()
    .order_by(Post::title)
    .pluck(Post::title)
    .await?;

let title = Post::query()
    .filter(Post::id.eq(1))
    .value(Post::title)
    .await?;
```

<!--
> [!NOTE]
> Because hydrating a model requires every column, model queries always select all columns and do not expose `select` or `add_select`. To include computed values from related records, such as each post's comment count, use [`with_count` and other relationship aggregates](model-relationships.md#counting-related-rows). To select only a subset of columns into a custom struct, use [`db::table`](queries.md#retrieving-rows) instead.
-->
> [!NOTE]
> モデルのハイドレーションにはすべてのカラムが必要なため、モデルのクエリは常にすべてのカラムを選択し、`select` や `add_select` は公開していません。各投稿のコメント数など、関連レコードから計算した値を含めるには、[`with_count` and other relationship aggregates](model-relationships.md#counting-related-rows) を使用します。一部のカラムだけを選択してカスタム構造体に格納するには、代わりに [`db::table`](queries.md#retrieving-rows) を使用します。

<a name="filtering-with-typed-columns"></a>
<!-- ### Filtering with typed columns -->
### Filtering with typed columns

<!-- `#[model]` generates a typed column constant for every field on your struct (for example, `Post::title` and `Post::votes`). Each column provides type-checked comparison methods like `eq`, `ne`, `lt`, `gt`, `is_in`, and `is_null`, so comparing a column against the wrong type fails at compile time: -->
`#[model]` は、構造体の各フィールドに対して型付きのカラム定数（たとえば `Post::title` や `Post::votes`）を生成します。各カラムは、`eq`、`ne`、`lt`、`gt`、`is_in`、`is_null` などの型チェック付き比較メソッドを提供するため、カラムを誤った型の値と比較するとコンパイル時にエラーになります:

```rust
let posts = Post::query()
    .filter(Post::user_id.eq(user.id))
    .filter(Post::votes.ge(10))
    .filter(Post::published_at.is_not_null())
    .get()
    .await?;

let selected = Post::query()
    .filter(Post::id.is_in([1, 2, 3]))
    .filter(Post::title.ne("Draft"))
    .get()
    .await?;
```

<!-- Each comparison accepts an owned value, a reference, or another column of the same type; `String` columns also accept `&str`, and `Option<T>` columns accept `T`. Combine conditions with `&`, `|`, and `!`: -->
各比較には、所有する値、参照、または同じ型の別のカラムを渡せます。`String` カラムは `&str`、`Option<T>` カラムは `T` も受け取ります。条件は `&`、`|`、`!` で組み合わせます。

```rust
let posts = Post::query()
    .filter(Post::title.starts_with("Laravel") & Post::votes.ge(10))
    .filter(Post::updated_at.gt(Post::created_at))
    .order_by(Post::votes.desc())
    .get()
    .await?;
```

<!-- Here are all of the comparison and ordering methods available on typed columns: -->
型付きカラムで使用できる比較および並べ替えのメソッドは次のとおりです。

<!--
| Method | Columns | SQL |
| --- | --- | --- |
| `eq`, `ne`, `lt`, `le`, `gt`, `ge` | Every column | `=`, `<>`, `<`, `<=`, `>`, `>=` |
| `is_distinct_from(value)` | Every column | A null-safe `<>`, such as `is distinct from` on PostgreSQL |
| `is_in(values)`, `is_not_in(values)` | Every column | `in (...)`, `not in (...)`. An empty `is_in` matches no rows, an empty `is_not_in` matches every row, and a [subquery](#comparing-with-subqueries) matches the rows it returns |
| `between(low, high)` | Every column | `between ... and ...` |
| `is_null()`, `is_not_null()` | `Option<T>` columns | `is null`, `is not null` |
| `like(pattern)` | `String` and `Option<String>` columns | `like`, where `%` and `_` are wildcards |
| `like_case_sensitive(pattern)` | `String` and `Option<String>` columns | Case-sensitive `like` across all databases |
| `starts_with`, `ends_with`, `contains` | `String` and `Option<String>` columns | `like`, where `%` and `_` in the text match only themselves |
| `is_past()`, `is_future()` | `Timestamp` and `Option<Timestamp>` columns | `<` or `>` the [current time](queries.md#dates) |
| `is_today()`, `is_before_today()`, `is_after_today()` | `Timestamp` and `Option<Timestamp>` columns | The column's date `=`, `<`, or `>` today's date in UTC |
| `asc()`, `desc()` | Every column | An ordering |
-->
| メソッド | カラム | SQL |
| --- | --- | --- |
| `eq`, `ne`, `lt`, `le`, `gt`, `ge` | すべてのカラム | `=`, `<>`, `<`, `<=`, `>`, `>=` |
| `is_distinct_from(value)` | すべてのカラム | PostgreSQL の `is distinct from` のような、null セーフな `<>` |
| `is_in(values)`, `is_not_in(values)` | すべてのカラム | `in (...)`, `not in (...)`。空の `is_in` はどの行にも一致せず、空の `is_not_in` はすべての行に一致し、[subquery](#comparing-with-subqueries) はそれが返す行に一致します |
| `between(low, high)` | すべてのカラム | `between ... and ...` |
| `is_null()`, `is_not_null()` | `Option<T>` カラム | `is null`, `is not null` |
| `like(pattern)` | `String` と `Option<String>` のカラム | `like`。`%` と `_` はワイルドカードです |
| `like_case_sensitive(pattern)` | `String` と `Option<String>` のカラム | すべてのデータベースで大文字と小文字を区別する `like` |
| `starts_with`, `ends_with`, `contains` | `String` と `Option<String>` のカラム | `like`。テキスト内の `%` と `_` はそれぞれ自身にのみ一致します |
| `is_past()`, `is_future()` | `Timestamp` と `Option<Timestamp>` のカラム | [current time](queries.md#dates) を `<` または `>` |
| `is_today()`, `is_before_today()`, `is_after_today()` | `Timestamp` と `Option<Timestamp>` のカラム | カラムの日付が UTC の今日の日付に対して `=`、`<`、または `>` |
| `asc()`, `desc()` | すべてのカラム | 並べ替え |

<!-- You may also pass typed columns anywhere the query builder expects a column, including `order_by`, `pluck`, and `group_by([Post::user_id])`. -->
`order_by`、`pluck`、`group_by([Post::user_id])` など、クエリビルダがカラムを受け取る場所であれば、どこでも型付きカラムを渡せます。

<!-- When you need a SQL condition that typed columns do not model, combine them with `db::raw!`: -->
型付きカラムで表現できないSQL条件が必要な場合は、`db::raw!` と組み合わせてください。

```rust
use laravel::db;

let posts = Post::query()
    .filter(Post::votes.gt(100) & db::raw!("extract(dow from created_at) = 1"))
    .get()
    .await?;
```

<a name="aggregates"></a>
<!-- ### Aggregates -->
### Aggregates

<!-- Model queries support the same aggregate methods as [`db::table`](queries.md#aggregates), including `count`, `exists`, `sum`, `avg`, `min`, and `max`: -->
モデルクエリは、`count`、`exists`、`sum`、`avg`、`min`、`max` など、[`db::table`](queries.md#aggregates)と同じ集計メソッドに対応します。

```rust
let published = Post::query()
    .filter(Post::published_at.is_not_null())
    .count()
    .await?;

let has_drafts = Post::query()
    .filter(Post::published_at.is_null())
    .exists()
    .await?;

let total_votes: Option<i64> = Post::query().sum(Post::votes).await?;
let average_votes: Option<f64> = Post::query().avg(Post::votes).await?;
let top_votes: Option<i64> = Post::query().max(Post::votes).await?;
```

<a name="comparing-with-subqueries"></a>
<!-- ### Comparing with subqueries -->
### Comparing with subqueries

<!-- Sometimes the value you want to compare against lives in another table or requires an aggregate across rows. For example, you might list the posts written by anyone who has commented on a featured post, or the posts with more votes than the site's average. Rather than loading those values first, call `select_column` on a model query to narrow it to a single column or aggregate expression, and pass it to `is_in` or any comparison so the database runs it as a subquery: -->
比較対象の値が別のテーブルにあったり、複数行の集計で求める必要があったりします。たとえば、注目の投稿にコメントした人の投稿や、サイトの平均より多く投票された投稿を一覧にする場合です。先に値を読み込む代わりに、モデルクエリで `select_column` を呼んで1つのカラムまたは集計式に絞り、それを `is_in` や比較メソッドに渡すと、データベースがサブクエリとして実行します。

```rust
let commented = Comment::query()
    .join("posts", Post::id.eq(Comment::post_id))
    .filter(Post::featured.eq(true))
    .select_column(Comment::user_id);

let posts = Post::query()
    .filter(Post::user_id.is_in(commented))
    .get()
    .await?;

let average = Post::query().select_column(Post::votes.avg());

let popular = Post::query()
    .filter(Post::votes.gt(average))
    .get()
    .await?;
```

<!-- You may pass any typed column, column aggregate (`count`, `count_distinct`, `sum`, `avg`, `min`, `max`), or `db::table` query selecting a single column. -->
任意の型付きカラム、カラムの集計（`count`、`count_distinct`、`sum`、`avg`、`min`、`max`）、または1つのカラムを選択する `db::table` クエリを渡せます。

<a name="paginating-results"></a>
<!-- ### Paginating results -->
### Paginating results

<!-- When displaying a long list of models, call `paginate` on a model query to return a single page of records along with page links and totals: -->
長いモデル一覧を表示するには、モデルクエリで `paginate` を呼び出し、ページリンクと総件数を含む1ページ分のレコードを取得します。

```rust
let posts = Post::query()
    .filter(Post::published_at.is_not_null())
    .order_by(Post::published_at.desc())
    .paginate(15)
    .await?;
```

<!-- You may also call `simple_paginate` for previous/next pagination without a total count query, or `cursor_paginate` for cursor-based pagination on large datasets. To learn more about rendering pagination links, infinite scroll, and customizing page URLs, check out the [pagination guide](pagination.md). -->
総件数のクエリなしで前後のページを表示するには `simple_paginate`、大規模データセットでカーソルベースのページネーションを行うには `cursor_paginate` も使用できます。ページリンクの表示、無限スクロール、ページURLのカスタマイズについては、[pagination guide](pagination.md)を参照してください。

<a name="scopes"></a>
<!-- ### Scopes -->
### Scopes

<!-- If you find yourself reusing the same filter across queries, like popular or published posts, you can define a scope as an associated function on your model returning `db::Condition`, then pass it to `filter`: -->
人気の投稿や公開済みの投稿など、同じフィルターを複数のクエリで再利用する場合は、`db::Condition`を返すモデルの関連関数としてスコープを定義し、それを`filter`に渡すことができます。

```rust
use laravel::db::Condition;

impl Post {
    pub fn popular() -> Condition {
        Post::votes.gt(100)
    }

    pub fn is_published() -> Condition {
        Post::published_at.is_not_null()
    }
}

let posts = Post::query()
    .filter(Post::popular() & Post::is_published())
    .get()
    .await?;
```

<!-- Because `#[model]` defines a typed column constant for every field, give scopes distinct names from column fields (`is_published` rather than `published_at`). -->
`#[model]`はすべてのフィールドに対して型付きのカラム定数を定義するため、スコープにはカラムフィールドとは異なる名前を付けてください（`published_at`ではなく`is_published`）。

<!-- Scopes may also accept parameters, such as filtering posts by a specific author: -->
スコープは、特定の著者で投稿を絞り込む場合などに、パラメーターを受け取ることもできます。

```rust
impl Post {
    pub fn by(user: &User) -> Condition {
        Post::user_id.eq(user.id)
    }
}

let posts = Post::query()
    .filter(Post::by(&user) & Post::is_published())
    .get()
    .await?;
```

<!-- If a reusable scope needs to apply ordering, limits, or eager loads in addition to filters, accept and return `Builder<Self>`, and chain it onto any query with `scope`: -->
再利用するスコープで、絞り込みに加えて並べ替え、件数制限、Eager Loadingを適用するには、`Builder<Self>` を受け取って返す関数を用意し、`scope` でクエリにチェーンします。

```rust
use laravel::db::Builder;

impl Post {
    pub fn trending(query: Builder<Post>) -> Builder<Post> {
        query.filter(Post::votes.gt(10)).order_by(Post::votes.desc()).limit(10)
    }
}

let posts = Post::query()
    .filter(Post::is_published())
    .scope(Post::trending)
    .get()
    .await?;
```

<a name="chunking-and-streaming"></a>
<!-- ### Chunking and streaming -->
### Chunking and streaming

<!-- When a console command or background job needs to process tens of thousands of models, loading them all into memory at once is impractical. Instead, stream models in pages with `chunk_by_id`, which paginates by primary key so it remains safe even if your loop updates or deletes rows as it goes: -->
コンソールコマンドやバックグラウンドジョブで数万件のモデルを処理するとき、すべてを一度にメモリへ読み込むのは現実的ではありません。`chunk_by_id` でページ単位にモデルをストリーミングしてください。主キーでページを区切るため、ループ中に行を更新や削除しても安全です。

```rust
use laravel::stream::TryStreamExt;

let mut pages = Post::query().filter(Post::votes.eq(0)).chunk_by_id(100);

while let Some(posts) = pages.try_next().await? {
    for post in posts {
        post.delete().await?;
    }
}
```

<!-- `lazy_by_id` yields the same paged results one model at a time, and `chunk` paginates using the query's own `order_by` clause. Use `chunk_by_id_desc` or `lazy_by_id_desc` to walk primary keys from highest to lowest. All of these chunked methods eager-load any [relationships](model-relationships.md#eager-loading) requested with `with` for each page. By contrast, `cursor` streams individual rows over a single query and therefore cannot eager-load relationships. -->
`lazy_by_id` は同じページ単位の結果をモデルごとに返し、`chunk` はクエリ自身の `order_by` 句でページを区切ります。主キーを大きい順に走査するには `chunk_by_id_desc` または `lazy_by_id_desc` を使用します。これらのチャンクメソッドはすべて、各ページで `with` に指定した[relationships](model-relationships.md#eager-loading)をEager Loadingします。一方、`cursor` は1つのクエリで行を個別にストリーミングするため、リレーションをEager Loadingできません。

<a name="ordering-results"></a>
<!-- ### Ordering results -->
### Ordering results

<!-- To sort model queries, pass a typed column to `order_by` (ascending by default, or call `.desc()` for descending order). Chaining multiple `order_by` calls adds tie-breakers in order: -->
モデルクエリを並べ替えるには、型付きカラムを `order_by` に渡します。デフォルトは昇順で、降順にするには `.desc()` を呼びます。複数の `order_by` をチェーンすると、先の条件で同じ順位になる行の並べ替え基準が順番に追加されます。

```rust
let posts = Post::query()
    .order_by(Post::votes.desc())
    .order_by(Post::title)
    .get()
    .await?;
```

<!-- For sorting by a timestamp column, `latest` orders newest first and `oldest` orders oldest first: -->
タイムスタンプのカラムで並べ替える場合、`latest` は新しい順、`oldest` は古い順に並べます。

```rust
let posts = Post::query().latest(Post::created_at).limit(10).get().await?;
```

<!-- Sometimes you need to sort rows in a custom domain order rather than alphabetically or numerically. For example, a support queue should display urgent tickets before high-priority tickets, even though `"urgent"` sorts after `"high"` alphabetically: -->
行をアルファベット順や数値順ではなく、ドメイン独自の順序で並べる必要がある場合があります。たとえば、サポートキューでは、アルファベット順では `"urgent"` が `"high"` より後になっても、緊急のチケットを優先度の高いチケットより先に表示すべきです。

```rust
// src/models/ticket.rs
use laravel::prelude::*;
use laravel::model::model;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Serialize, Deserialize, Enum)]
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

<!-- Use `in_order_of` to sort rows according to the position of their column value in a list. Any rows whose value is not in the list appear last: -->
`in_order_of` を使うと、リスト内でのカラム値の位置に従って行を並べます。リストにない値を持つ行は最後に表示されます。

```rust
use crate::models::{Priority, Ticket};

let tickets = Ticket::query()
    .in_order_of(Ticket::priority, [Priority::Urgent, Priority::High])
    .order_by(Ticket::created_at)
    .get()
    .await?;
```

<!-- This query returns urgent tickets first, followed by high-priority tickets, and then low and medium tickets together (ordered oldest first within each group). Because `in_order_of` is type-checked against the column, `[Priority::Urgent]` compiles while `["urgent"]` does not. -->
このクエリは、緊急のチケット、優先度の高いチケット、低・中優先度のチケットをまとめたグループの順に返します。各グループ内は古い順です。`in_order_of` はカラムに対して型を検査するため、`[Priority::Urgent]` はコンパイルできますが、`["urgent"]` はコンパイルできません。

<a name="comparing-models"></a>
<!-- ### Comparing models -->
### Comparing models

<!-- To check whether two model instances represent the same database record (for example, whether a comment's author also wrote the post), call `is` or `is_not`. Loaded `#[belongs_to]` and `#[has_one]` relationships support both methods directly: -->
2つのモデルインスタンスが同じデータベースレコードを表しているかどうか（たとえば、コメントの著者がその投稿も書いたかどうか）を確認するには、`is`または`is_not`を呼び出します。読み込み済みの`#[belongs_to]`および`#[has_one]`リレーションシップでは、両方のメソッドを直接使用できます。

```rust
let post = Post::query()
    .with(Post::user)
    .with(Post::comments.with(Comment::user))
    .find_or_fail(id)
    .await?;

for comment in &post.comments {
    let from_author = comment.user.is(&post.user);
}
```

<!-- `is` compares only the models' primary keys and database connections, so a user loaded from an `archive` connection is not considered equal to a user with the same key on the default connection, while a model whose other columns were updated still matches its original record. If you want value-level comparison across every field (for example in tests), derive `PartialEq` and use `==`. When a `#[belongs_to]` relationship is not loaded, compare the foreign key directly (`post.user_id == user.id`). -->
`is` が比較するのはモデルの主キーとデータベース接続だけです。そのため、`archive` 接続から読み込んだユーザーは、デフォルト接続にある同じキーのユーザーとは同一と見なされません。一方、他のカラムが更新されたモデルは元のレコードと一致します。テストなどですべてのフィールドを値で比較する場合は、`PartialEq` を導出して `==` を使います。`#[belongs_to]` リレーションを読み込んでいない場合は、外部キーを直接比較してください（`post.user_id == user.id`）。

<a name="route-model-binding"></a>
<!-- ## Route model binding -->
## Route model binding

<!-- Routes that inspect or modify a model typically include its key in the URL, like `/posts/42`. Instead of querying the post manually, declare it as a handler parameter. Laravel resolves the model from the route parameter matching the struct name in snake case: `{post}` for `Post`, or `{blog_post}` for `BlogPost`: -->
モデルを参照または変更するルートには、通常、`/posts/42`のようにURLにそのキーが含まれます。投稿を手動でクエリする代わりに、ハンドラーのパラメーターとして宣言します。Laravelは、構造体名をスネークケースにした名前と一致するルートパラメーターからモデルを解決します。`Post`の場合は`{post}`、`BlogPost`の場合は`{blog_post}`です。

```rust
// src/routes/web.rs
route.get("/posts/{post}", posts::show);
```

```rust
use laravel::inertia::{self, Page, props};

use crate::models::Post;

pub async fn show(post: Post) -> Page {
    inertia::render("Posts/Show", props! { post })
}
```

<!-- Laravel matches the parameter against the model's primary key or configured `route_key`. A missing record or an unparseable value (like `/posts/hello` for an `i64` key) returns a `404` response automatically. -->
Laravelは、パラメーターをモデルの主キーまたは設定された`route_key`と照合します。レコードが存在しない場合や値を解析できない場合（`i64`キーに対する`/posts/hello`など）は、自動的に`404`レスポンスを返します。

<!-- You may also pass a model directly to `route!` and `redirect!` in place of its raw key: -->
生のキーの代わりに、モデルを`route!`および`redirect!`に直接渡すこともできます。

```rust
// "/posts/42", or "/posts/hello-world" with route_key = "slug"
Ok(redirect!(posts::show, &post))
```

<!-- When a route binds two parameters of the same model type, like `/users/{user}/friends/{friend}`, extract one as `user: User` and resolve the other with `request.model::<User>("friend").await?`. -->
`/users/{user}/friends/{friend}`のように、ルートが同じモデル型の2つのパラメーターをバインドする場合は、一方を`user: User`として抽出し、もう一方を`request.model::<User>("friend").await?`で解決します。

<a name="customizing-the-key"></a>
<!-- ### Customizing the key -->
### Customizing the key

<!-- Sometimes a single route should resolve a model by a different column. For example, a public blog route might look up posts by `slug` while admin routes continue using the primary key. Specify the column name after a colon in the route parameter while still extracting `post: Post` in the handler: -->
特定のルートだけ、別のカラムでモデルを解決したい場合があります。たとえば、公開ブログのルートでは `slug` で投稿を検索し、管理用ルートでは主キーを使い続ける場合です。ハンドラーでは引き続き `post: Post` を抽出し、ルートパラメータのコロンの後にカラム名を指定してください。

```rust
// src/routes/web.rs
route.get("/blog/{post:slug}", blog::show);
route.get("/admin/posts/{post}", admin::posts::show);
```

<!-- Laravel parses the route segment using that column's Rust type, which must be text, an integer, a UUID, or a ULID. Naming a field that does not exist on the model fails with a `500` error naming the unknown field. -->
LaravelはそのカラムのRust型でルートセグメントを解析します。型はテキスト、整数、UUID、ULIDのいずれかである必要があります。モデルに存在しないフィールド名を指定すると、その不明なフィールド名を示す `500` エラーになります。

<!-- URL generation respects each route's parameter syntax automatically, so passing the same `Post` generates the right URL for both routes: -->
URL生成は各ルートのパラメータ構文に自動的に従うため、同じ `Post` を渡しても、両方のルートで適切なURLを生成します。

```rust
route!(blog::show, &post)?;         // "http://localhost/blog/hello-world"
route!(admin::posts::show, &post)?; // "http://localhost/admin/posts/42"
```

<!-- If every route should bind a model by the same column, set `route_key` on `#[model]` instead as shown in [Table and column names](#table-and-column-names). -->
すべてのルートで同じカラムによってモデルをバインドする場合は、[Table and column names](#table-and-column-names)で示したように、`#[model]` に `route_key` を設定してください。

<a name="nested-models"></a>
<!-- ### Nested models -->
### Nested models

<!-- A route can nest one model under another, like `/users/{user}/blog/{post:slug}`. When the child parameter uses a [custom key](#customizing-the-key) like `{post:slug}`, Laravel scopes the post to that user automatically. A request for another user's post returns `404`, allowing two users to each own a post with the slug `hello-world`: -->
ルートでは、`/users/{user}/blog/{post:slug}` のように、あるモデルを別のモデルの下にネストできます。子パラメータが `{post:slug}` のような [custom key](#customizing-the-key) を使用する場合、Laravel は投稿のスコープをそのユーザーに自動的に限定します。別のユーザーの投稿へのリクエストは `404` を返すため、2 人のユーザーがそれぞれスラッグ `hello-world` の投稿を所有できます:

```rust
route.get("/users/{user}/blog/{post:slug}", blog::show);

pub async fn show(user: User, post: Post) -> Page {
    inertia::render("Posts/Show", props! { user, post })
}
```

<!-- When the child parameter binds by primary key (`/users/{user}/posts/{post}`), Laravel binds it independently by default. To require that the child belong to the parent, call `scope_bindings` on the route or nested [`resource!`](routing.md#nested-resources): -->
子パラメータが主キー（`/users/{user}/posts/{post}`）でバインドされる場合、Laravel はデフォルトでそれを独立してバインドします。子が親に属することを必須にするには、ルートまたはネストされた [`resource!`](routing.md#nested-resources) で `scope_bindings` を呼び出します:

```rust
route.get("/users/{user}/posts/{post}", posts::show).scope_bindings();

resource!(users::posts).scope_bindings();
```

<!-- To enable scoped bindings for an entire group of routes, call `scope_bindings` before `group`: -->
ルートグループ全体でスコープ付きバインディングを有効にするには、`group` の前に `scope_bindings` を呼び出します。

```rust
route.scope_bindings().group(|route| {
    route.get("/users/{user}/posts/{post}", posts::show);
    route.get("/teams/{team}/members/{user}", members::show);
});
```

<!-- Laravel resolves the scoped child through a [relationship](model-relationships.md) connecting the two models. First, it looks for a relationship on the parent matching the pluralized child parameter name (`User::posts` for `{post}`), supporting `#[has_one]`, `#[has_many]`, `#[belongs_to_many]`, and [through relationships](model-relationships.md#has-many-through). With `scope_bindings`, `/teams/{team}/members/{user}` matches only members of that team, and `/projects/{project}/deployments/{deployment}` matches only deployments belonging to that project's environments. If the parent has no matching relationship name, Laravel falls back to the child's `#[belongs_to]` relationship pointing to the parent, or to the sole relationship between the two models. [Has-one-of-many](model-relationships.md#has-one-of-many) relationships like `latest_order` are never used to scope bindings, and [filtered relationships](model-relationships.md#filtered-relationships) like `admins` never shadow an unfiltered relationship like `members`. -->
Laravel は、2 つのモデルを接続する [relationship](model-relationships.md) を通じて、スコープが限定された子を解決します。まず、子パラメータ名を複数形にした名前（`{post}` に対して `User::posts`）に一致するリレーションを親で探します。`#[has_one]`、`#[has_many]`、`#[belongs_to_many]`、[through relationships](model-relationships.md#has-many-through) がサポートされています。`scope_bindings` を使用すると、`/teams/{team}/members/{user}` はそのチームのメンバーにのみ一致し、`/projects/{project}/deployments/{deployment}` はそのプロジェクトの環境に属するデプロイにのみ一致します。親に一致するリレーション名がない場合、Laravel は親を指す子の `#[belongs_to]` リレーション、または 2 つのモデル間の唯一のリレーションにフォールバックします。`latest_order` のような [Has-one-of-many](model-relationships.md#has-one-of-many) リレーションがバインディングのスコープの限定に使用されることはなく、`admins` のような [filtered relationships](model-relationships.md#filtered-relationships) が `members` のようなフィルタリングされていないリレーションを隠すこともありません。

<!-- The parent parameter is the parameter immediately preceding the child, named after its model (`{user}` for `User`). You may also name the parent parameter after a `#[belongs_to]` relationship on the child, such as `{author}` when `Post` declares an `author` relationship: -->
親パラメータは、子の直前にあるパラメータで、そのモデルにちなんだ名前（`User` に対して `{user}`）が付けられています。親パラメータには、子の `#[belongs_to]` リレーションにちなんだ名前を付けることもできます。たとえば、`Post` が `author` リレーションを宣言している場合は `{author}` にできます:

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

<!-- In this handler, extract `post: Post` and look up the author with `request.model::<User>("author").await?`. If you use a parent parameter name that matches neither the parent model's parameter name nor a `#[belongs_to]` relationship on the child, Laravel cannot match the two models and binds the child without scoping. -->
このハンドラでは、`post: Post` を抽出し、`request.model::<User>("author").await?` で author を検索します。親パラメータの名前が、親モデルのパラメータ名にも子の `#[belongs_to]` リレーションにも一致しない場合、Laravel は両方のモデルを対応付けられず、スコープを適用せずに子をバインドします。

<!-- If two bound models share multiple relationships and none matches the parameter names, Laravel responds with a `500` error listing the ambiguous relationships. If the handler binds both models and no relationship exists between them, Laravel also responds with a `500` error instead of binding a record the parent does not own. When the preceding parameter is a plain parameter rather than a bound model, such as `/locales/{locale}/posts/{post}`, the child binds without scoping. -->
バインドされた2つのモデルの間に複数のリレーションがあり、そのどれもパラメータ名と一致しない場合、Laravel は曖昧なリレーションを列挙した `500` エラーを返します。ハンドラが両方のモデルをバインドし、それらの間にリレーションが存在しない場合も、Laravel は親が所有していないレコードをバインドする代わりに `500` エラーを返します。`/locales/{locale}/posts/{post}` のように、直前のパラメータがバインドされたモデルではなく通常のパラメータである場合、子はスコープを適用せずにバインドされます。

<!-- To disable automatic scoping on a route with a custom key, call `without_scoped_bindings` on the route or group: -->
独自のキーを持つルートで自動スコープを無効にするには、ルートやグループで `without_scoped_bindings` を呼び出します。

```rust
route.get("/users/{user}/blog/{post:slug}", blog::show).without_scoped_bindings();
```

<!-- A route-level call overrides its group's setting, so an individual route inside a `scope_bindings` group can opt out with `without_scoped_bindings` and vice versa. -->
ルートでの呼び出しはグループの設定を上書きします。そのため、`scope_bindings` グループ内の個別ルートで `without_scoped_bindings` によって無効にでき、その逆も可能です。

<a name="creating-models"></a>
<!-- ## Creating models -->
## Creating models

<!-- `create!` inserts a row and returns the stored model populated with its generated key, [timestamps](#timestamps), and database defaults. This handler creates a post for the logged-in user: -->
`create!` は行を挿入し、生成されたキー、[timestamps](#timestamps)、データベースのデフォルト値が設定された保存済みモデルを返します。次のハンドラーは、ログイン中のユーザーの投稿を作成します。

```rust
use laravel::model::create;
use laravel::prelude::*;

use crate::models::{Post, User};

pub async fn store(Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    let post = create!(Post { title: "My first post", user: &user }).await?;

    Ok(redirect!(posts::show, &post))
}
```

<!-- Each field sets the column of the same name, and any omitted columns receive `NULL` or their database default. Shorthand field syntax works as in standard Rust struct literals, and a [`#[belongs_to]` relationship](model-relationships.md#belongs-to) accepts the related model so `user: &user` populates `user_id`. -->
各フィールドは同名のカラムを設定し、省略したカラムには `NULL` またはデータベースのデフォルト値が入ります。フィールドの省略記法は標準のRust構造体リテラルと同様に使えます。[`#[belongs_to]` relationship](model-relationships.md#belongs-to)は関連モデルを受け取るため、`user: &user` で `user_id` が設定されます。

<!-- Each field accepts a value of its column's type or a reference to clone from, along with common conversions: `&str` for `String`, `T` for `Option<T>`, `laravel::now()` for `Timestamp`, and a plain-text password or [`Password`](hashing.md#password-fields) for `PasswordHash`, which Laravel hashes with [`hash::make`](hashing.md) before storing. If a value does not match the column, the compiler error lists the accepted types. -->
各フィールドには、カラム型の値または複製元の参照を渡せます。一般的な変換もサポートされ、`String` に `&str`、`Option<T>` に `T`、`Timestamp` に `laravel::now()` を渡せます。`PasswordHash` には平文のパスワードまたは [`Password`](hashing.md#password-fields) を渡し、Laravelが保存前に [`hash::make`](hashing.md) でハッシュ化します。値がカラムに適合しなければ、コンパイルエラーに許可される型が表示されます。

<a name="fill-structs"></a>
<!-- ### Fill structs -->
### Fill structs

<!-- When creating models from request input, a client can submit fields your form never rendered. Allowing arbitrary fields to populate a model would let an attacker send `is_admin=1` and escalate their privileges. -->
リクエスト入力からモデルを作成する場合、クライアントはフォームに表示していないフィールドも送信できます。任意のフィールドでモデルを設定できるようにすると、攻撃者が `is_admin=1` を送信して権限を昇格できてしまいます。

<!-- A fill struct explicitly lists the columns a request is allowed to write. Annotate it with `#[laravel::input(fills = Post)]` to target the model and derive `Deserialize`, [`Validate`](validation.md), and `Fill`, then spread `..input` at the end of `create!`: -->
fill構造体は、リクエストが書き込めるカラムを明示的に列挙します。`#[laravel::input(fills = Post)]` を付けて対象モデルを指定し、`Deserialize`、[`Validate`](validation.md)、`Fill` を導出したうえで、`create!` の最後に `..input` を展開してください。

```rust
use laravel::model::create;
use laravel::prelude::*;

use crate::models::{Post, User};

#[laravel::input(fills = Post)]
#[validate(authenticated)]
pub struct NewPost {
    #[validate(required, max_length(255))]
    pub title: String,
    #[validate(required)]
    pub body: String,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Redirect> {
    let post = create!(Post { user: &user, ..input }).await?;

    Ok(redirect!(posts::show, &post))
}
```

<!-- Because a fill struct only writes the fields you declare on it, columns like `user_id` cannot be tampered with by the client. Define a dedicated fill struct for each form containing only the fields that form is allowed to modify. Explicit fields placed before `..input` override values from `input`, matching Rust's struct update syntax. -->
fill構造体は宣言したフィールドだけを書き込むため、クライアントは `user_id` などのカラムを改ざんできません。各フォームに、そのフォームで変更を許可するフィールドだけを含む専用のfill構造体を定義してください。`..input` の前に明示したフィールドは、Rustの構造体更新構文と同様に、`input` の値を上書きします。

<!-- Two field attributes customize how a field maps to the model: -->
2つのフィールド属性で、フィールドをモデルに対応付ける方法を変更できます。

<!--
- `#[fill(column = "nickname")]` maps the form field to a differently named column on the model.
- `#[fill(skip)]` excludes the field from the model write, which is useful for extra inputs like `tag_ids` that you handle separately.
-->
- `#[fill(column = "nickname")]` は、フォームフィールドをモデル上の異なる名前のカラムにマッピングします。
- `#[fill(skip)]` は、モデルへの書き込みからフィールドを除外します。これは、個別に処理する `tag_ids` のような追加の入力に便利です。

<!-- If you need to keep using `input` after creating the model, for example to read a `#[fill(skip)]` field, borrow it with `..&input` instead. For example, this handler creates a post and then attaches tags through a [`#[belongs_to_many]` relationship](model-relationships.md#belongs-to-many): -->
モデルの作成後も `input` を使用し続ける必要がある場合、たとえば `#[fill(skip)]` フィールドを読み取る場合は、代わりに `..&input` で借用してください。たとえば、このハンドラは投稿を作成し、その後 [`#[belongs_to_many]` relationship](model-relationships.md#belongs-to-many) を通じてタグを関連付けます:

```rust
use crate::models::Tag;

#[laravel::input(fills = Post)]
#[validate(authenticated)]
pub struct NewPost {
    #[validate(required, max_length(255))]
    pub title: String,
    #[fill(skip)]
    #[serde(default)]
    #[validate(max_items(10), each(exists(Tag::id)))]
    pub tag_ids: Vec<i64>,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Redirect> {
    let post = create!(Post { user: &user, ..&input }).await?;

    post.tags().attach(&input.tag_ids).await?;

    Ok(redirect!(posts::show, &post))
}
```

<!-- `update!(post { ..&input })` and the builder's `fill(&input)` accept a borrowed reference as well. -->
`update!(post { ..&input })` とビルダの `fill(&input)` も借用した参照を受け取ります。

<!-- When building partial-update endpoints that only submit changed fields, wrap optional form fields in `Sometimes<T>`. To learn more, check out [Updating only the fields a request sends](#updating-only-the-fields-a-request-sends). -->
変更したフィールドだけを送信する部分更新エンドポイントを作る場合は、省略可能なフォームフィールドを `Sometimes<T>` で包みます。詳細は[Updating only the fields a request sends](#updating-only-the-fields-a-request-sends)を参照してください。

<!-- To learn more about `#[laravel::input]` structs, validation rules, authorization, and custom error messages, check out the [validation guide](validation.md#validation-quickstart). -->
`#[laravel::input]` 構造体、バリデーションルール、認可、独自のエラーメッセージの詳細は、[validation guide](validation.md#validation-quickstart)を参照してください。

<a name="fill-structs-outside-a-request"></a>
<!-- #### Fill structs outside a request -->
#### Fill structs outside a request

<!-- When a fill struct doesn't come from an HTTP request (for example, a domain struct used by a console command or background job), derive `Fill` directly with `#[fills(Post)]`, and add `Validate` if you also want to check its fields with [`validate`](validation.md#validating-outside-a-request): -->
fill 構造体が HTTP リクエストに由来しない場合（たとえば、コンソールコマンドやバックグラウンドジョブで使用されるドメイン構造体の場合）は、`#[fills(Post)]` を指定して `Fill` を直接導出し、[`validate`](validation.md#validating-outside-a-request) でフィールドもチェックしたい場合は `Validate` を追加します:

```rust
use laravel::model::{Fill, create};
use laravel::validation::Validate;

use crate::models::{Post, User};

#[derive(Validate, Fill)]
#[fills(Post)]
pub struct PublishPost {
    #[validate(required, max_length(255))]
    pub title: String,
    #[validate(required)]
    pub body: String,
}

pub async fn publish(author: &User, input: PublishPost) -> laravel::Result<Post> {
    input.validate().await?;

    create!(Post {
        user: author,
        ..input
    })
    .await
}
```

<a name="required-columns"></a>
<!-- ### Required columns -->
### Required columns

<!-- Every non-nullable column is required unless it carries `#[default]`, is a generated primary key, or is a managed timestamp. If you omit a required column in `create!`, compilation fails with a message listing the missing fields: -->
NULLを許容しないカラムは、`#[default]` が付いている場合、生成される主キーである場合、管理対象のタイムスタンプである場合を除いて、すべて必須です。`create!` で必須カラムを省略すると、欠けているフィールドの一覧とともにコンパイルが失敗します。

```text
error[E0080]: evaluation panicked: can't create a `Post` without `user` (or `user_id`) and `title`
```

<!-- When a required column is supplied dynamically by a fill struct, a [`creating` hook](#hooks), or a relationship builder like `user.posts()`, Laravel defers the check until runtime and returns an error before executing the insert if anything is missing. You may also opt out of the compile-time check explicitly by ending the fields with `..`, as shown in [`first_or_create`](#finding-or-creating-models). -->
必須カラムが fill 構造体、[`creating` hook](#hooks)、または `user.posts()` のようなリレーションビルダーによって動的に指定される場合、Laravel はチェックを実行時まで延期し、不足があれば挿入を実行する前にエラーを返します。[`first_or_create`](#finding-or-creating-models) に示すように、フィールドの末尾に `..` を指定することで、コンパイル時のチェックを明示的に無効にすることもできます。

<a name="creating-related-models-together"></a>
<!-- ### Creating related models together -->
### Creating related models together

<!-- Passing a struct literal for a relationship field inside `create!` inserts that related record automatically. Laravel inserts `#[belongs_to]` parents before the main row, and inserts `#[has_one]`, `#[has_many]`, `#[belongs_to_many]`, and their [polymorphic](model-relationships.md#polymorphic-relationships) counterparts afterward: -->
`create!` 内でリレーションフィールドに構造体リテラルを渡すと、関連レコードを自動挿入します。Laravelは主となる行より先に `#[belongs_to]` の親を挿入し、その後に `#[has_one]`、`#[has_many]`、`#[belongs_to_many]` とそれらに対応する[polymorphic](model-relationships.md#polymorphic-relationships)リレーションを挿入します。

```rust
use laravel::model::create;

use crate::models::{Post, User};

let post = create!(Post {
    title: "Hello",
    user: User { name: "Abigail", email: "abigail@laravel.com", password: "secret" },
})
.await?;
```

<!-- To insert multiple models of the same type at once, pass a bracketed list to `create!`, which returns a `Vec` of the created models in order: -->
同じ型の複数モデルを一度に挿入するには、角括弧で囲んだリストを `create!` に渡します。作成したモデルを順番に格納した `Vec` が返されます。

```rust
let posts = create!([
    Post { title: "One", user: &user },
    Post { title: "Two", user: &user },
])
.await?;
```

<!-- Both forms wrap all inserts in a single transaction so any failure rolls everything back. The returned models already have their newly created relationships hydrated in memory, so reading `post.user` above requires no extra query, and child models created alongside a parent already hold that parent in their `#[belongs_to]` or `#[morph_to]` field. -->
どちらの形式も、すべての挿入を1つのトランザクションで包むため、いずれかが失敗すると全体がロールバックされます。返されるモデルは、新しく作成したリレーションをすでにメモリにハイドレーションしているので、上の `post.user` の参照に追加クエリは不要です。親と同時に作成した子モデルも、その親を `#[belongs_to]` または `#[morph_to]` フィールドに保持しています。

<a name="building-a-create-in-steps"></a>
<!-- ### Building a create in steps -->
### Building a create in steps

<!-- When the columns to set depend on runtime conditions, use the builder returned by `Post::create()` instead of `create!`. It exposes a setter for every column and relationship, plus `.fill(input)` as the builder equivalent of `..input`. This version of the `store` handler publishes the post immediately if the author's email is verified: -->
設定するカラムが実行時の条件によって変わる場合は、`create!` の代わりに `Post::create()` が返すビルダを使います。全カラムとリレーションのsetterに加え、`..input` に相当する `.fill(input)` を提供します。次の `store` ハンドラーは、作成者のメールアドレスが確認済みなら投稿をすぐに公開します。

```rust
use laravel::prelude::*;

use crate::models::{Post, User};

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Redirect> {
    let mut create = Post::create().user(&user).fill(input);

    if user.email_verified_at.is_some() {
        create = create.published_at(laravel::now());
    }

    let post = create.await?;

    Ok(redirect!(posts::show, &post))
}
```

<a name="finding-or-creating-models"></a>
<!-- ### Finding or creating models -->
### Finding or creating models

<!-- Sometimes you want to retrieve an existing record matching a condition, or insert it if no match exists (for example, looking up a user by email). Pass a condition and a `create!` expression or fill struct to `first_or_create`: -->
条件に一致する既存のレコードを取得し、一致するものがなければ挿入したい場合があります（たとえば、メールアドレスでユーザーを検索する場合）。条件と、`create!` 式または fill 構造体を `first_or_create` に渡します。

```rust
use laravel::model::create;

use crate::models::User;

let user = User::first_or_create(
    User::email.eq(email),
    create!(User { name, password, .. }),
)
.await?;
```

<!-- When inserting a new row, Laravel automatically copies any `eq` values combined with `&` from the lookup condition, so you do not need to repeat `email` inside `create!` (the trailing `..` tells `create!` that the condition supplies it). Non-equality clauses such as `gt` or `|` are used only for the lookup. -->
新しい行を挿入するとき、Laravelは検索条件で `&` によって結合された `eq` の値を自動コピーするため、`create!` 内で `email` を繰り返す必要はありません。末尾の `..` は、その値を条件が供給することを `create!` に伝えます。`gt` や `|` などの等価条件以外の句は、検索のみに使います。

<!-- `update_or_create` accepts the same arguments, but updates the matching row with the provided values if it already exists instead of returning it unchanged: -->
`update_or_create` は同じ引数を受け取りますが、一致する行がすでに存在する場合、そのまま返すのではなく、指定した値で更新します。

```rust
let user = User::update_or_create(
    User::email.eq("taylor@laravel.com"),
    create!(User { name: "Taylor Otwell", password: "secret", .. }),
)
.await?;
```

<!-- When you need to know whether the record was newly created or already existed (for example, to send a welcome email only on creation), chain `.found_or_created()` before awaiting. It returns `FoundOrCreated::Created(model)` or `FoundOrCreated::Found(model)`: -->
新規作成時だけウェルカムメールを送る場合など、レコードが新しく作成されたか、すでに存在していたかを知るには、awaitの前に `.found_or_created()` をチェーンします。`FoundOrCreated::Created(model)` または `FoundOrCreated::Found(model)` が返されます。

```rust
use laravel::mail;
use laravel::model::FoundOrCreated;

use crate::mail::Welcome;

let user = User::first_or_create(User::email.eq(email), create!(User { name, password, .. }))
    .found_or_created()
    .await?;

if let FoundOrCreated::Created(user) = &user {
    mail::to(user).queue(Welcome::new(user)?).await?;
}

let user = user.into_model();
```

<!-- If another concurrent request inserts the row between the lookup and the insert, the losing request resolves to `Found`, ensuring the welcome email is sent only once. -->
検索から挿入までの間に別の同時リクエストが行を挿入した場合、競合に負けたリクエストは `Found` に解決され、ウェルカムメールが一度だけ送信されることが保証されます。

<!-- Add a unique index on the lookup columns (`email`, for example) so concurrent requests cannot insert duplicate rows. With a unique index in place, Laravel catches the constraint violation from the losing insert and fetches the winning row automatically. -->
検索に使うカラム（たとえば `email`）に一意インデックスを追加し、同時リクエストが重複する行を挿入できないようにします。一意インデックスがあれば、Laravel は競合に負けた挿入による制約違反を捕捉し、競合に勝った行を自動的に取得します。

<a name="inserting-many-rows"></a>
<!-- ### Inserting many rows -->
### Inserting many rows

<!-- When importing a large batch of records, inserting them one by one with `create!` is slow and you rarely need every hydrated model back. Use `insert` with the `row!` macro (or a list of [fill structs](#fill-structs)) to write all rows in a single SQL statement and return the number of inserted rows: -->
大量のレコードをインポートするとき、`create!` で1件ずつ挿入するのは遅く、ハイドレーション済みの全モデルが必要になることもまれです。`row!` マクロ、または[fill structs](#fill-structs)のリストとともに `insert` を使うと、1つのSQL文で全行を書き込み、挿入した行数を返します。

```rust
use laravel::model::row;

use crate::models::User;

let inserted = User::insert(row!([
    User { email: "taylor@laravel.com", name: "Taylor", password: "secret" },
    User { email: "abigail@laravel.com", name: "Abigail", password: "secret" },
]))
.await?;
```

<!-- When inserting a dynamic list of records (like rows parsed from a CSV), map each item with a single-row `row!(User { .. })` instead: -->
動的なレコードのリスト（CSV から解析した行など）を挿入する場合は、代わりに単一行の `row!(User { .. })` を使って各項目をマッピングします。

```rust
let rows = imports.into_iter().map(|item| {
    row!(User {
        email: item.email,
        name: item.name,
        password: item.password,
    })
});

let inserted = User::insert(rows).await?;
```

<!-- `insert` still sets timestamps and hashes `PasswordHash` columns automatically. `row!` verifies required columns at compile time, while fill structs are validated before the statement executes. -->
`insert` でもタイムスタンプの設定と `PasswordHash` カラムのハッシュ化は自動で行われます。`row!` はコンパイル時に必須カラムを検査し、fill構造体は文の実行前に検証されます。

<a name="upserts"></a>
<!-- When some incoming rows may already exist, use `upsert` to insert new rows and update existing ones in a single statement. Pass the rows, the unique columns that identify existing records, and the columns to update on conflict: -->
入力する行の一部がすでに存在する可能性がある場合は、`upsert` で新規挿入と既存行の更新を1つの文にまとめます。行、既存レコードを識別する一意なカラム、競合時に更新するカラムを渡してください。

```rust
let rows = row!([
    User { email: "taylor@laravel.com", name: "Taylor Otwell", password: "secret" },
    User { email: "jess@laravel.com", name: "Jess", password: "secret" },
]);

let affected = User::upsert(rows, [User::email], [User::name]).await?;
```

<!-- Because typed columns carry their Rust type, Rust arrays only accept columns of the same type. When matching on or updating columns with different types (for example, a `String` and an `Option<Timestamp>`), pass a tuple instead: -->
型付きカラムはそれぞれの Rust の型を保持するため、Rust の配列には同じ型のカラムしか格納できません。異なる型のカラム（たとえば `String` と `Option<Timestamp>`）を照合または更新する場合は、代わりにタプルを渡します。

```rust
// Same column types (`i64` and `i64`): pass an array...
Post::upsert(posts, [Post::id], [Post::votes, Post::views]).await?;

// Mixed column types (`String` and `Option<Timestamp>`): pass a tuple...
User::upsert(users, [User::email], (User::name, User::email_verified_at)).await?;
```

<!-- When a user with a matching email already exists, `upsert` updates only `name` and `updated_at` while leaving all other columns untouched. PostgreSQL and SQLite require a unique index on the identifying columns. MySQL and MariaDB detect conflicts using every primary or unique index on the table, as with the [query builder's `upsert`](queries.md#upserts). -->
メールアドレスが一致するユーザーがすでに存在する場合、`upsert` は `name` と `updated_at` のみを更新し、ほかのすべてのカラムは変更しません。PostgreSQL と SQLite では、識別に使うカラムに一意インデックスが必要です。MySQL と MariaDB は、[query builder's `upsert`](queries.md#upserts) と同様に、テーブル上のすべての主キーインデックスまたは一意インデックスを使って競合を検出します。

<!-- Because `insert` and `upsert` write rows without hydrating models, they do not run [hooks](#hooks), dispatch [events](#events), or create nested related models (pass an existing parent like `user: &user` instead). -->
`insert` と `upsert` はモデルをハイドレートせずに行を書き込むため、[hooks](#hooks) の実行、[events](#events) のディスパッチ、ネストされた関連モデルの作成は行いません（代わりに `user: &user` のように既存の親を渡してください）。

<a name="replicating-models"></a>
<!-- ### Replicating models -->
### Replicating models

<!-- When you want to create a new record that shares most of its attributes with an existing model (like duplicating a shipping address as a billing address), spread `..shipping.replicate()` at the end of `create!` and override only the fields that differ: -->
既存のモデルと属性の大部分を共有する新しいレコードを作成したい場合（配送先住所を請求先住所として複製する場合など）は、`create!` の末尾で `..shipping.replicate()` を展開し、異なるフィールドだけを上書きします。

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

<!-- The new row receives a fresh primary key and timestamps, and any fields before `..shipping.replicate()` override the copied columns. Loaded relationships from `shipping` are not copied because related rows such as orders remain linked to the original row; [load them](model-relationships.md#loading-into-models-you-already-have) on the new model when needed. A create builder also accepts the copy via `.fill(shipping.replicate())`. -->
新しい行には新しい主キーとタイムスタンプが設定され、`..shipping.replicate()` の前に置いたフィールドがコピーしたカラムを上書きします。注文などの関連行は元の行に関連付けられたままなので、`shipping` の読み込み済みリレーションはコピーされません。必要な場合は新しいモデルで読み込んでください（[load them](model-relationships.md#loading-into-models-you-already-have)）。作成ビルダでも `.fill(shipping.replicate())` でコピーを受け取れます。

<!-- To exclude specific columns from the copy so they fall back to their database defaults or `NULL`, chain `.except(...)` with an array (for columns of one type) or a tuple (for mixed types). For example, this handler duplicates a flight without copying its last flight time or pilot: -->
特定のカラムをコピーから除外してデータベースのデフォルト値または `NULL` にするには、`.except(...)` に配列（同じ型のカラム）またはタプル（異なる型のカラム）を渡してチェーンします。たとえば、次のハンドラーは最終飛行時刻とパイロットをコピーせずにフライトを複製します。

```rust
use laravel::model::create;
use laravel::prelude::*;

use crate::models::Flight;

pub async fn duplicate(flight: Flight) -> laravel::Result<Redirect> {
    let copy = create!(Flight {
        ..flight.replicate().except((Flight::last_flown_at, Flight::last_pilot_id))
    })
    .await?;

    Ok(redirect!(flights::show, &copy))
}
```

<a name="updating-models"></a>
<!-- ## Updating models -->
## Updating models

<!-- `update!` modifies an existing model and writes only the columns that changed along with `updated_at`. For example, this handler resolves a post via [route model binding](#route-model-binding) and updates it from a validated form: -->
`update!` は既存モデルを変更し、変わったカラムと `updated_at` だけを書き込みます。たとえば、次のハンドラーは[route model binding](#route-model-binding)で投稿を解決し、検証済みのフォームから更新します。

```rust
use laravel::model::update;
use laravel::prelude::*;

use crate::models::Post;

#[laravel::input(fills = Post)]
#[validate(anyone)]
pub struct EditPost {
    #[validate(required, max_length(255))]
    pub title: String,
}

pub async fn update(
    mut post: Post,
    Valid(input): Valid<EditPost>,
) -> laravel::Result<Redirect> {
    update!(post { published_at: laravel::now(), ..input }).await?;

    Ok(redirect!(posts::show, &post))
}
```

<!-- Field assignments follow the same rules as `create!`: passing `None` clears an `Option` column, and passing a related model to a `#[belongs_to]` field (`user: &other`) updates `user_id`. After awaiting, `post` reflects the updated values in memory. If no field values actually changed, Laravel skips the query, hooks, and events completely. -->
フィールドへの代入は `create!` と同じルールに従います。`None` を渡すと `Option` カラムがクリアされ、`#[belongs_to]` フィールドに関連モデルを渡すと（`user: &other`）、`user_id` が更新されます。await 後、`post` には更新後の値がメモリ上で反映されます。フィールドの値が実際には何も変更されていない場合、Laravel はクエリ、フック、イベントをすべてスキップします。

<!-- To update multiple records in a single query, check out [Updating many rows](#updating-many-rows). -->
単一のクエリで複数のレコードを更新するには、[Updating many rows](#updating-many-rows) を参照してください。

<a name="updating-only-the-fields-a-request-sends"></a>
<!-- ### Updating only the fields a request sends -->
### Updating only the fields a request sends

<!-- An `Option` field writes `NULL` when omitted from the request. This matches HTML forms, which submit every field and send empty text inputs as `null`. A JSON `PATCH` request or an Inertia form sending only changed fields omits untouched fields, so an `Option` field would clear those columns. -->
`Option` フィールドは、リクエストから省略されると `NULL` を書き込みます。これは、全フィールドを送信し、空のテキスト入力を `null` として送るHTMLフォームに合う動作です。JSONの `PATCH` リクエストや変更フィールドだけを送るInertiaフォームは、未変更のフィールドを省略するため、`Option` フィールドではそのカラムを空にしてしまいます。

<!-- To distinguish omitted fields from explicit `null` values, declare those fields as `Sometimes<T>`. Omitted fields decode as `Sometimes::Missing` and are skipped by `..input`, preserving their existing column values, while submitted fields decode as `Sometimes::Present`. For a `Sometimes<Option<T>>` field, an explicit `null` decodes as `Present(None)` and clears the column. For example, assuming `users` has a nullable `bio` column: -->
省略したフィールドと明示的な `null` を区別するには、フィールドを `Sometimes<T>` として宣言します。省略したフィールドは `Sometimes::Missing` にデコードされ、`..input` がスキップするので既存のカラム値を保持します。送信されたフィールドは `Sometimes::Present` になります。`Sometimes<Option<T>>` フィールドでは、明示的な `null` は `Present(None)` にデコードされてカラムを空にします。たとえば、`users` にNULLを許容する `bio` カラムがあるとします。

```rust
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::Sometimes;

use crate::models::User;

#[laravel::input(fills = User)]
#[validate(authenticated)]
pub struct EditProfile {
    #[validate(required, max_length(255))]
    pub name: Sometimes<String>,
    #[validate(max_length(1000))]
    pub bio: Sometimes<Option<String>>,
}

pub async fn update(
    Authenticated(mut user): Authenticated<User>,
    Valid(input): Valid<EditProfile>,
) -> laravel::Result<Redirect> {
    update!(user { ..input }).await?;

    Ok(Redirect::back())
}
```

<!-- With this form, sending `{"name": "Taylor"}` updates `name` without touching `bio`, whereas sending `{"bio": null}` clears `bio` without touching `name`. -->
このフォームでは、`{"name": "Taylor"}` を送信すると `bio` を変更せずに `name` が更新され、`{"bio": null}` を送信すると `name` を変更せずに `bio` がクリアされます。

<!-- Validation skips any `Sometimes` field omitted from the request, so `required` on `name` means the value cannot be empty when it is present. To learn more about validation rules and helper methods like `present()`, check out [Fields a request may leave out](validation.md#fields-a-request-may-leave-out). -->
バリデーションでは、リクエストから省略された `Sometimes` フィールドはすべてスキップされるため、`name` に指定した `required` は、値が存在する場合に空であってはならないことを意味します。バリデーションルールや `present()` などのヘルパーメソッドについて詳しくは、[Fields a request may leave out](validation.md#fields-a-request-may-leave-out) を参照してください。

<!-- `create!` also skips missing `Sometimes` fields so their columns receive database defaults. Omit `Sometimes` on fields that a creation form must always supply. -->
`create!` も欠落している `Sometimes` フィールドをスキップするため、それらのカラムにはデータベースのデフォルト値が適用されます。作成フォームで必ず指定しなければならないフィールドには、`Sometimes` を付けないでください。

<a name="incrementing-a-column"></a>
<!-- ### Incrementing a column -->
### Incrementing a column

<!-- Counters like a post's view count are frequently updated by concurrent requests. Using `+=` or `-=` inside `update!` emits an atomic database update (`views = views + 1`) so concurrent increments never overwrite each other, and updates the in-memory model afterward: -->
投稿の閲覧数などのカウンターは、同時に発生するリクエストによって頻繁に更新されます。`update!` 内で `+=` または `-=` を使用すると、アトミックなデータベース更新（`views = views + 1`）が実行されるため、同時に行われるインクリメントが互いを上書きすることはなく、その後メモリ上のモデルが更新されます。

```rust
update!(post { views += 1 }).await?;
update!(post { votes -= 1 }).await?;
```

<!-- `+=` and `-=` work on integer, floating-point, and `Decimal` columns. You may also call `post.increment(Post::views, 1)` or `post.decrement(Post::votes, 1)` directly. -->
`+=` と `-=` は、整数、浮動小数点、`Decimal` のカラムで使えます。`post.increment(Post::views, 1)` や `post.decrement(Post::votes, 1)` を直接呼ぶこともできます。

<a name="building-an-update-in-steps"></a>
<!-- ### Building an update in steps -->
### Building an update in steps

<!-- Just as `Post::create()` builds an insert dynamically, `post.update()` returns a builder exposing a setter for every column along with `fill`, `increment`, and `decrement`. For example, this code updates a post from a form and clears `published_at` when saving it as a draft: -->
`Post::create()` が挿入を動的に構築するのと同様に、`post.update()` は全カラムのsetterと `fill`、`increment`、`decrement` を公開するビルダを返します。たとえば、次のコードはフォームから投稿を更新し、下書きとして保存するときに `published_at` を空にします。

```rust
use laravel::time::Timestamp;

let mut update = post.update().fill(&input);

if input.draft {
    update = update.published_at(None::<Timestamp>);
}

update.await?;
```

<!-- Because an `Option` column's setter accepts multiple optional types, annotate `None` with its inner type (`None::<Timestamp>`). -->
`Option` カラムのセッターは複数のオプショナル型を受け付けるため、`None` に内部の型を注釈として付けてください（`None::<Timestamp>`）。

<a name="updating-many-rows"></a>
<!-- ### Updating many rows -->
### Updating many rows

<!-- When you need to apply the same change to every record matching a query (for example, publishing all of a user's drafts), pass the query to `update!` instead of a single model to execute one bulk `UPDATE` statement without loading rows into memory: -->
クエリに一致するすべてのレコードに同じ変更を適用する必要がある場合（たとえば、あるユーザーの下書きをすべて公開する場合）は、単一のモデルの代わりにクエリを `update!` に渡すことで、行をメモリに読み込まずに、一括処理する `UPDATE` 文を1つ実行できます。

```rust
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{Post, User};

pub async fn publish_drafts(
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Redirect> {
    update!(user.posts().filter(Post::published_at.is_null()) {
        published_at: laravel::now(),
    })
    .await?;

    Ok(Redirect::back())
}
```

<!-- `update!` returns the number of affected rows. Fields work like single-model updates, so misspelled columns and mismatched types fail to compile, and `views += 1`, `..input`, and `user: &editor` all work. Laravel also updates `updated_at` automatically unless you set it explicitly: -->
`update!` は影響を受けた行数を返します。フィールドは単一モデルの更新と同様に動作するため、カラム名の誤記や型の不一致はコンパイルエラーになり、`views += 1`、`..input`、`user: &editor` はいずれも利用できます。`updated_at` を明示的に設定しなければ、Laravelが自動更新します。

```rust
update!(Post::query().filter(Post::user_id.eq(old_author.id)) {
    user: &new_author,
})
.await?;

update!(Post::query().filter(!Post::published_at.is_null()) {
    views += 1,
})
.await?;
```

<!-- Because bulk query updates never instantiate models, they do not run [hooks](#hooks) or dispatch [events](#events). When listeners must receive events for each changed record, load the models and update them individually. -->
一括クエリ更新ではモデルをインスタンス化しないため、[hooks](#hooks)の実行や[events](#events)のディスパッチは行いません。変更された各レコードのイベントをリスナで受け取る必要がある場合は、モデルを読み込んで個別に更新してください。

<!-- You may also pass a relationship query to `update!`, including `#[belongs_to_many]` relationships, or build a bulk update dynamically with `update()`, `increment`, and `decrement`: -->
`#[belongs_to_many]` を含むリレーションクエリを `update!` に渡すことも、`update()`、`increment`、`decrement` で一括更新を動的に構築することもできます。

```rust
update!(post.tags() { featured: true }).await?;

Post::query()
    .filter(Post::published_at.is_null())
    .update()
    .published_at(laravel::now())
    .await?;

Post::query()
    .filter(!Post::published_at.is_null())
    .increment(Post::views, 1)
    .await?;
```

<!-- For writes that typed setters cannot express, such as updating a single JSON path or computing a column from another column in SQL, call `update_values` with `db::values!`. Your query's filters, table, connection, and `updated_at` timestamp still apply, though column names and value types are not checked at compile time: -->
単一のJSONパスの更新やSQLで別カラムから値を計算する場合など、型付きsetterで表現できない書き込みには、`db::values!` とともに `update_values` を呼び出します。クエリのフィルター、テーブル、接続、`updated_at` タイムスタンプは適用されますが、カラム名と値の型はコンパイル時に検査されません。

```rust
use laravel::db::{col, values};

Post::query()
    .filter(Post::votes.gt(100))
    .update_values(values! { "options->theme": "dark", score: col("votes") * 2 })
    .await?;
```

<!-- Models also provide `update_values`, which updates the row and reloads it like [`refresh`](#reloading-from-the-database) so the model reflects database-written columns: -->
モデルにも `update_values` があります。行を更新し、[`refresh`](#reloading-from-the-database)と同様に再読み込みすることで、データベースに書き込まれたカラムをモデルに反映します。

```rust
post.update_values(values! { "options->theme": "dark" }).await?;
```

<a name="reloading-from-the-database"></a>
<!-- ### Reloading from the database -->
### Reloading from the database

<!-- If another request, listener, or bulk query updates a record after you loaded it, use `fresh` to fetch a brand-new `Option<Post>` from the database (returning `None` if the row was deleted), or `refresh` to reload the existing model and any [loaded relationships](model-relationships.md#eager-loading) in place: -->
読み込んだ後のレコードを別のリクエスト、リスナ、一括クエリが更新した場合は、`fresh` で新しい `Option<Post>` をデータベースから取得できます。行が削除されていれば `None` を返します。または、`refresh` で既存モデルと[loaded relationships](model-relationships.md#eager-loading)をその場で再読み込みできます。

```rust
let latest: Option<Post> = post.fresh().await?;

post.refresh().await?;
```

<a name="deleting-models"></a>
<!-- ## Deleting models -->
## Deleting models

<!-- Call `delete` on a model to remove its row from the database. Because `delete` consumes the model by value, Rust prevents you from accidentally using the deleted model afterward: -->
モデルで `delete` を呼び出すと、データベースからその行を削除します。`delete` はモデルを値として消費するため、削除したモデルをその後誤って使うことをRustが防ぎます。

```rust
post.delete().await?;
```

<!-- If you already know the primary keys of the records to delete (like IDs selected in a bulk action), pass them to `destroy`. It loads each model before deleting it so [hooks](#hooks) and [events](#events) still run, and returns the number of deleted records: -->
削除するレコードの主キーがすでにわかっている場合（一括操作で選択した ID など）は、それらを `destroy` に渡します。各モデルを読み込んでから削除するため、[hooks](#hooks) と [events](#events) も引き続き実行され、削除されたレコード数が返されます。

```rust
let deleted = Post::destroy([1, 2, 3]).await?;
```

<!-- To delete matching rows directly in SQL without loading them, call `delete` on a query. It returns the number of deleted rows and, like [bulk updates](#updating-many-rows), skips hooks and events: -->
行を読み込まずに一致する行をSQLで直接削除するには、クエリで `delete` を呼びます。削除した行数を返し、[bulk updates](#updating-many-rows)と同様にフックとイベントを省略します。

```rust
let deleted = Post::query()
    .filter(Post::votes.eq(0))
    .delete()
    .await?;
```

<!-- Note that calling `post.tags().delete()` on a `#[belongs_to_many]` relationship deletes the `Tag` rows themselves; to only unlink tags from the post, call [`detach`](model-relationships.md#attaching-and-syncing-join-rows) instead. -->
`#[belongs_to_many]` リレーションで `post.tags().delete()` を呼ぶと、`Tag` の行自体を削除する点に注意してください。投稿とタグの関連付けだけを解除するには、[`detach`](model-relationships.md#attaching-and-syncing-join-rows)を呼びます。

<!-- Model query deletes also support `order_by` and `limit`, making it easy to prune old rows in bounded batches. For example, this query deletes the 1,000 oldest posts: -->
モデルクエリによる削除は `order_by` と `limit` にも対応するため、古い行を件数制限付きのバッチで簡単に削除できます。たとえば、次のクエリは最も古い投稿を1,000件削除します。

```rust
let deleted = Post::query().oldest(Post::created_at).limit(1000).delete().await?;
```

<!-- [Bulk updates](#updating-many-rows) support `order_by` and `limit` as well. For example, this query publishes the ten oldest drafts: -->
[Bulk updates](#updating-many-rows)も `order_by` と `limit` をサポートします。たとえば、次のクエリは最も古い下書きを10件公開します。

```rust
let drafts = Post::query()
    .filter(Post::published_at.is_null())
    .oldest(Post::created_at)
    .limit(10);

update!(drafts { published_at: laravel::now() }).await?;
```

<a name="serializing-models"></a>
<!-- ## Serializing models -->
## Serializing models

<!-- Because `#[model]` derives `Serialize` automatically, you can return models directly from JSON endpoints (`Json(post)`) or pass them to Inertia pages (`props! { post }`) and views (`data! { post }`). By default, every column on your struct is included in the serialized output. -->
`#[model]` は `Serialize` を自動的に導出するため、JSON エンドポイントからモデルを直接返したり（`Json(post)`）、Inertia ページ（`props! { post }`）やビュー（`data! { post }`）に渡したりできます。デフォルトでは、構造体のすべてのカラムがシリアライズされた出力に含まれます。

<!-- To hide a column from serialized responses, like an internal note or billing identifier, annotate it with `#[serde(skip)]` (or `#[serde(skip_serializing)]` if the model also derives `Deserialize`): -->
内部メモや請求用の識別子などのカラムをシリアライズされたレスポンスから隠すには、`#[serde(skip)]`（モデルが `Deserialize` も導出する場合は `#[serde(skip_serializing)]`）を付けます。

```rust
use laravel::auth::RememberToken;
use laravel::crypt::Encrypted;
use laravel::hash::PasswordHash;
use laravel::model::model;

#[model]
pub struct User {
    pub id: i64,
    pub name: String,
    pub email: String,
    #[serde(skip)]
    pub password: PasswordHash,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    #[serde(skip)]
    pub api_secret: Option<Encrypted<String>>,
    #[serde(skip)]
    pub internal_notes: Option<String>,
}
```

<!-- Sensitive wrapper types (`PasswordHash`, `RememberToken`, and `Encrypted<T>`) deliberately do not implement `Serialize`, and `#[model]` rejects them at compile time unless they are marked `#[serde(skip)]`, preventing secrets from leaking to the frontend by accident. -->
機密値を包む型（`PasswordHash`、`RememberToken`、`Encrypted<T>`）は意図的に `Serialize` を実装していません。`#[serde(skip)]` を指定しなければ `#[model]` がコンパイル時に拒否し、秘密情報が誤ってフロントエンドへ漏れるのを防ぎます。

<!-- A few fields are skipped automatically without any attribute: -->
一部のフィールドは、属性を付けなくても自動的にスキップされます。

<!--
- **Unloaded relationships:** `BelongsTo`, `HasOne`, `HasMany`, and other relationship fields are omitted from JSON unless you eager-load them with `with` (and relationship aggregates like `posts_count` appear only when requested with `with_count`).
- **Framework metadata:** Internal fields added by `#[model]`, such as the database connection the record was loaded from, are always skipped.
-->
- **未読み込みのリレーション:** `BelongsTo`、`HasOne`、`HasMany` などのリレーションフィールドは、`with` で Eager ロードしない限り JSON から省略されます（また、`posts_count` などのリレーションの集計値は、`with_count` で要求した場合にのみ含まれます）。
- **フレームワークのメタデータ:** レコードの読み込み元のデータベース接続など、`#[model]` によって追加される内部フィールドは常にスキップされます。

<!-- Standard Serde attributes also work on models: use `#[serde(rename = "...")]` on a column, `#[serde(rename_all = "camelCase")]` on the struct (which renames columns, loaded relationships, and relationship aggregates), or `#[serde(skip_serializing_if = "Option::is_none")]` to omit `None` values. Derive `Deserialize` on a model only when you need to deserialize it back from JSON, for example when storing it in the [cache](cache.md). -->
標準の Serde 属性もモデルで使用できます。カラムには `#[serde(rename = "...")]`、構造体には `#[serde(rename_all = "camelCase")]`（カラム、読み込み済みのリレーション、リレーションの集計値の名前を変更します）を使用し、`None` 値を省略するには `#[serde(skip_serializing_if = "Option::is_none")]` を使用します。モデルで `Deserialize` を導出するのは、[cache](cache.md) に保存する場合など、JSON からモデルへデシリアライズする必要がある場合だけにしてください。

<!-- When an endpoint needs a different JSON shape than your model (for example, exposing extra fields only to administrators or including computed properties), define a dedicated response struct deriving `Serialize` and return it with `Json`: -->
エンドポイントでモデルとは異なる JSON 構造が必要な場合（管理者にのみ追加のフィールドを公開する場合や、計算されたプロパティを含める場合など）は、`Serialize` を導出する専用のレスポンス構造体を定義し、`Json` で返します。

```rust
use laravel::prelude::*;
use serde::Serialize;

use crate::models::User;

#[derive(Serialize)]
pub struct PublicProfile {
    pub id: i64,
    pub name: String,
}

impl From<User> for PublicProfile {
    fn from(user: User) -> Self {
        Self {
            id: user.id,
            name: user.name,
        }
    }
}

pub async fn show(user: User) -> Json<PublicProfile> {
    Json(user.into())
}
```

<a name="hooks"></a>
<!-- ## Hooks -->
## Hooks

<!-- Some invariants should apply to every write of a model regardless of where it originates: keeping an article's slug in sync with its title, or preventing edits to locked articles. Model hooks run before a model write executes and may mutate the pending values or return an error to abort the operation. Annotate the model with `#[model(hooks)]` and implement `Hooks`. Every method has a default no-op implementation, so implement only the hooks you need: -->
記事のスラッグをタイトルと同期させたり、ロックされた記事の編集を防いだりするなど、一部の不変条件は、書き込み元に関係なくモデルのすべての書き込みに適用されるべきです。モデルフックはモデルの書き込みが実行される前に動作し、書き込み予定の値を変更したり、エラーを返して操作を中止したりできます。モデルに `#[model(hooks)]` を付け、`Hooks` を実装してください。すべてのメソッドには何もしないデフォルト実装があるため、必要なフックだけを実装します。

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
| フック | 受け取る引数 | 実行タイミング |
| --- | --- | --- |
| `creating` | 挿入される列の `Draft` | 挿入前 |
| `updating` | 変更が適用されたモデルと`Changes` | 更新前。フックがモデルに加えた変更も、この更新で書き込まれます |
| `deleting` | モデル | 削除前 |

<!-- Because no model instance exists before an insert, `creating` receives a `Draft` instead of `&mut Self`. Call `draft.get(column)` to inspect a pending column value (returning `Option`) and `draft.set(column, value)` to modify it. Implementing both `creating` and `updating` keeps `slug` in sync when a record is inserted and whenever its title changes. -->
挿入前にはモデルインスタンスが存在しないため、`creating` は `&mut Self` の代わりに `Draft` を受け取ります。`draft.get(column)` で書き込み予定のカラム値を調べ（`Option` を返します）、`draft.set(column, value)` で変更します。`creating` と `updating` の両方を実装すると、挿入時とタイトル変更時に `slug` を同期できます。

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- After each single-model write, Laravel dispatches a `Created<M>`, `Updated<M>`, or `Deleted<M>` [event](events.md) from `laravel::model`. Register a listener to react to model writes without coupling side effects to your handlers, such as sending a welcome email whenever a new user signs up: -->
単一モデルへの各書き込みの後、Laravelは `laravel::model` の `Created<M>`、`Updated<M>`、`Deleted<M>` の[event](events.md)をディスパッチします。ユーザー登録時にウェルカムメールを送る場合など、副作用をハンドラーと結合せずにモデルの書き込みへ反応するには、リスナを登録してください。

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

<!-- Every model event exposes the affected record on `event.model`. Inside a [transaction](database.md#transactions), model event listeners wait until the transaction commits and are skipped if it rolls back, preventing emails from going out for failed sign-ups. To run a listener synchronously inside the transaction instead so its own database writes roll back together, annotate it with [`#[listener(at_dispatch)]`](events.md#running-listeners-in-the-transaction). -->
すべてのモデルイベントは、対象レコードを `event.model` で公開します。[transaction](database.md#transactions)内のモデルイベントリスナはコミットまで待機し、ロールバック時は実行されないため、登録に失敗したユーザーへメールが送られるのを防ぎます。リスナ自身のデータベース書き込みも一緒にロールバックできるよう、トランザクション内で同期実行したい場合は、[`#[listener(at_dispatch)]`](events.md#running-listeners-in-the-transaction)を指定してください。

<!-- `Updated` events also include `event.changes`, detailing which columns changed during the update: -->
`Updated` イベントには、更新で変更されたカラムの詳細を示す `event.changes` も含まれます。

```rust
use laravel::event::{Event, listener};
use laravel::model::Updated;

#[listener]
async fn verify_new_email(event: Event<Updated<User>>) -> laravel::Result<()> {
    if event.changes.has(User::email) {
        let previous: &str = event.changes.old(User::email);

        // Notify the previous address about the change...
    }

    Ok(())
}
```

<!-- Use `changes.new(column)` to inspect the updated value, or iterate over `changes` to receive each changed column's name alongside its previous and new values (useful for writing audit logs). -->
`changes.new(column)` で更新後の値を調べたり、`changes` を走査して変更された各カラムの名前と以前の値、新しい値を取得したりできます。監査ログの記録に便利です。

<!-- To handle an event asynchronously on a queue worker, mark the listener [`#[listener(queued)]`](events.md#queued-listeners). Laravel serializes only the model's key and reloads the record when the job runs. In a queued listener, `changes` tracks changed column names without their values, so inspect it with `changes.has(column)` or `changes.columns()`. Queued listeners cannot subscribe to `Deleted` because the record no longer exists in the database. [Queued jobs](queues.md#models-in-jobs) serialize and reload models using the same key-based lookup. -->
キューワーカーでイベントを非同期に処理するには、リスナに [`#[listener(queued)]`](events.md#queued-listeners) を指定します。Laravelはモデルのキーだけをシリアライズし、ジョブの実行時にレコードを再取得します。キューで実行するリスナの `changes` は、値を持たず変更カラム名だけを追跡するため、`changes.has(column)` や `changes.columns()` で確認します。`Deleted` ではレコードがデータベースにもう存在しないため、キューのリスナは購読できません。[Queued jobs](queues.md#models-in-jobs)も同じキーによる検索でモデルをシリアライズし、再読み込みします。

<a name="muting-events"></a>
<!-- ### Muting events -->
### Muting events

<!-- To perform a write without dispatching model events (for example, inside a seeder that shouldn't send emails), chain `quietly()` on a create or update, or call `delete_quietly()`: -->
メールを送信すべきでないシーダ内など、モデルイベントをディスパッチせずに書き込むには、作成や更新に `quietly()` をチェーンするか、`delete_quietly()` を呼び出します。

```rust
create!(Post { title: "Hello", user: &user }).quietly().await?;
update!(post { views += 1 }).quietly().await?;
post.delete_quietly().await?;
```

<!-- To mute model events across multiple operations, wrap the async block in `model::without_events`. Model hooks still execute inside the block, so derived fields like slugs are still populated: -->
複数の操作にわたってモデルイベントを抑制するには、async ブロックを `model::without_events` で囲みます。ブロック内でもモデルフックは引き続き実行されるため、スラッグなどの派生フィールドにも引き続き値が設定されます:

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

<!-- Hooks and events run only for writes that operate on model instances. Bulk query writes, `insert`, and `upsert` modify rows directly in SQL without hydrating models, so they skip both: -->
フックとイベントが実行されるのは、モデルインスタンスを操作する書き込みだけです。一括クエリによる書き込み、`insert`、`upsert` は、モデルをハイドレーションせずSQLで直接行を変更するため、どちらも省略します。

<!--
| Write | Hooks | Event |
| --- | --- | --- |
| `create!`, `create`, lists, related models, and creates through a relationship | `creating` for each row | `Created` for each row |
| `first_or_create` and `update_or_create` | `creating` on insert, `updating` on update | `Created` on insert, `Updated` on update |
| `update!`, `update`, `increment`, and `decrement` | `updating` | `Updated` |
| `delete` and `destroy` | `deleting` | `Deleted` for each model |
| `insert`, `upsert`, `update_values`, and `update!`, `update`, and `delete` on a query | None | None |
-->
| 書き込み | フック | イベント |
| --- | --- | --- |
| `create!`、`create`、リスト、関連モデル、およびリレーションシップを通じた作成 | 各行に対して `creating` | 各行に対して `Created` |
| `first_or_create` と `update_or_create` | 挿入時は `creating`、更新時は `updating` | 挿入時は `Created`、更新時は `Updated` |
| `update!`、`update`、`increment`、および`decrement` | `updating` | `Updated` |
| `delete` と `destroy` | `deleting` | モデルごとに `Deleted` |
| クエリに対する `insert`、`upsert`、`update_values`、および `update!`、`update`、および `delete` | なし | なし |

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In your tests, seed records with [factories](factories.md), exercise your routes, and verify database state with the [database assertions](testing.md#database-assertions). Enable [`refresh_database`](testing.md#refreshing-the-database) so every test runs against a clean migrated schema: -->
テストでは、[factories](factories.md)でレコードを投入し、ルートを実行して、[database assertions](testing.md#database-assertions)でデータベースの状態を確認します。すべてのテストをマイグレーション済みのクリーンなスキーマで実行するため、[`refresh_database`](testing.md#refreshing-the-database)を有効にしてください。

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

<!-- Because auto-increment sequences continue incrementing across tests, assert against the keys returned by the models you created rather than hard-coded IDs like `1`. -->
自動増分シーケンスはテストをまたいで増え続けるため、`1` のように固定したIDではなく、作成したモデルが返したキーで検証してください。

<!-- To learn more about database assertions, refreshing and seeding test databases, and testing model events, check out the [testing guide's database testing section](testing.md#testing-the-database). -->
データベースのアサーション、テスト用データベースの初期化とシーディング、モデルイベントのテストについては、[testing guide's database testing section](testing.md#testing-the-database)を参照してください。
