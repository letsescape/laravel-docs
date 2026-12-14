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
애플리케이션의 거의 모든 페이지는 가입한 사용자와 그들이 작성한 게시물 같은 행을 읽거나 씁니다. 모델은 하나의 테이블을 나타내며 `#[model]`로 표시된 Rust 구조체입니다. 각 필드는 열이고, 구조체의 각 값은 하나의 행입니다. 다른 테이블에 사용하는 것과 동일한 [query builder](queries.md)로 모델을 읽고, 애플리케이션 컴파일 시 열 이름과 타입을 검사하는 `create!`와 `update!`로 모델을 씁니다.

<!-- Before you start, [configure a database connection](database.md#configuration) and create the model's table with a [migration](migrations.md). Models usually live in `src/models`, one file per model, next to the `User` model that the skeleton gives you. Here's a `Post` model, which the examples on this page use: -->
시작하기 전에 [configure a database connection](database.md#configuration)하고 [migration](migrations.md)으로 모델의 테이블을 생성하세요. 모델은 보통 `src/models`에 모델당 하나의 파일로 두며, 스켈레톤이 제공하는 `User` 모델과 나란히 위치합니다. 이 페이지의 예제에서 사용하는 `Post` 모델은 다음과 같습니다:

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
`#[default]`는 `votes`와 `views`처럼 데이터베이스에 기본값이 있는 열을 표시합니다. 생성 시 이러한 열을 생략할 수 있으며, 생성된 게시물에는 데이터베이스의 값이 담깁니다. `user` 필드는 열이 아닙니다. 게시물을 작성한 사용자와의 [relationship](model-relationships.md#belongs-to)입니다.

<!-- A handler queries the model, then uses the rows it gets back: -->
핸들러는 모델을 조회한 다음 반환된 행을 사용합니다:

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
`Post::votes`와 `Post::published_at`는 [typed columns](#filtering-with-typed-columns)입니다. `Post::votes`를 문자열과 비교하면 컴파일되지 않으므로, 오타나 타입 불일치가 있으면 쿼리 대신 빌드가 실패합니다.

<a name="declaring-models"></a>
<!-- ## Declaring models -->
## Declaring models

<!-- `#[model]` goes on a struct with named fields. A field's type decides how its column is read and written. Besides the usual integers, floats, `bool`, and `String`, a field may be a `Json<T>`, a `PasswordHash`, a `RememberToken`, an [`Encrypted<T>`](encryption.md#encrypting-model-columns), a `Decimal`, a `Uuid` or `Ulid`, or one of the `laravel::time` types, the same types that [`db::FromRow`](database.md) reads. It may also be a [type of your own](#column-types-of-your-own), such as an `Email` or a `Plan` enum. Wrap a field in `Option` when its column is nullable. -->
`#[model]`는 이름 있는 필드를 가진 구조체에 붙입니다. 필드의 타입은 해당 열을 읽고 쓰는 방식을 결정합니다. 일반적인 정수, 부동소수점 수, `bool`, `String` 외에도 필드는 `Json<T>`, `PasswordHash`, `RememberToken`, [`Encrypted<T>`](encryption.md#encrypting-model-columns), `Decimal`, `Uuid` 또는 `Ulid`이거나 `laravel::time` 타입 중 하나일 수 있으며, 이는 [`db::FromRow`](database.md)가 읽는 타입과 동일합니다. `Email`이나 `Plan` 열거형 같은 [type of your own](#column-types-of-your-own)일 수도 있습니다. 열이 null을 허용하면 필드를 `Option`으로 감싸세요.

<!-- `#[model]` derives `Clone`, `Debug`, and `Serialize` for the struct, so don't derive them yourself. A model includes every column when you send it to a page or return it as JSON. Mark the columns that must stay on the server `#[serde(skip)]`, as the skeleton's `User` does for its password and remember token. A `PasswordHash`, a `RememberToken`, and an `Encrypted<T>` don't implement `Serialize`, so the model doesn't compile until you skip them. Derive `Deserialize` only when you read a model back from JSON, such as from the [cache](cache.md). -->
`#[model]`는 구조체에 대해 `Clone`, `Debug`, `Serialize`를 자동으로 파생하므로 직접 파생하지 마세요. 모델을 페이지에 보내거나 JSON으로 반환하면 모든 열이 포함됩니다. 스켈레톤의 `User`가 비밀번호와 로그인 유지 토큰에 적용하는 것처럼, 서버에 남아 있어야 하는 열은 `#[serde(skip)]`로 표시하세요. `PasswordHash`, `RememberToken`, `Encrypted<T>`는 `Serialize`를 구현하지 않으므로, 이들을 제외하기 전까지는 모델이 컴파일되지 않습니다. [cache](cache.md)에서 읽는 경우처럼 JSON에서 모델을 다시 읽을 때만 `Deserialize`를 파생하세요.

<a name="table-and-column-names"></a>
<!-- ### Table and column names -->
### Table and column names

<!-- Laravel names the table and the columns for you. Most models need none of these overrides: -->
Laravel은 테이블과 열의 이름을 자동으로 지정합니다. 대부분의 모델에서는 다음 재정의 설정이 필요하지 않습니다:

<!--
| Convention | Rule | Override |
| --- | --- | --- |
| Table | The struct's name in snake case, made plural: `BlogPost` is `blog_posts`, and `Category` is `categories` | `#[model(table = "people")]` |
| Key | The `id` field | `#[key]` on another field |
| Column | The field's name | `#[column("is_admin")]` on the field |
| Connection | The default connection | `#[model(connection = "directory")]` |
| Route key | The key | `#[model(route_key = "slug")]` |
-->
| 규칙 | 적용 방식 | 재정의 |
| --- | --- | --- |
| 테이블 | 구조체 이름을 스네이크 케이스로 변환한 뒤 복수형으로 만듭니다: `BlogPost`는 `blog_posts`, `Category`는 `categories`이 됩니다 | `#[model(table = "people")]` |
| 키 | `id` 필드 | 다른 필드에 `#[key]` 지정 |
| 열 | 필드 이름 | 필드에 `#[column("is_admin")]` 지정 |
| 연결 | 기본 연결 | `#[model(connection = "directory")]` |
| 라우트 키 | 키 | `#[model(route_key = "slug")]` |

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
단일 쿼리에서 다른 연결로부터 모델을 읽으려면 쿼리에 `connection`을 호출하세요. 모델은 자신을 읽어 온 연결을 기억하므로 업데이트, 삭제, `fresh`, `refresh`가 해당 연결에서 실행됩니다. 관계의 쿼리, 생성, 즉시 로딩도 해당 연결에서 실행되지만, 관련 모델이 자체 연결을 지정한 경우는 예외입니다:

```rust
let mut user = User::query().connection("archive").find_or_fail(id).await?;

update!(user { name: "Taylor" }).await?;
let posts = user.posts().get().await?;
```

<!-- `#[model]` keeps the connection in a hidden field, so a struct literal of a model ends with another model, as in `User { name: "Taylor".into(), ..user.clone() }`, and takes that model's connection. -->
`#[model]`은 숨겨진 필드에 연결을 저장하므로 모델의 구조체 리터럴은 `User { name: "Taylor".into(), ..user.clone() }`처럼 다른 모델로 끝나며, 해당 모델의 연결을 사용합니다.

<!-- `#[model]` adds functions and methods to the struct, such as `query`, `find`, `create`, `update`, and `delete`, so a field can't take one of their names. To keep a column named `query`, give the field another name and add `#[column("query")]`. -->
`#[model]`은 구조체에 `query`, `find`, `create`, `update`, `delete` 같은 함수와 메서드를 추가하므로 필드에는 이 이름들을 사용할 수 없습니다. 이름이 `query`인 열을 유지하려면 필드에 다른 이름을 지정하고 `#[column("query")]`을 추가하세요.

<a name="primary-keys"></a>
<!-- ### Primary keys -->
### Primary keys

<!-- The key field's type decides where a new row's key comes from. Most tables use an `i64` key that the database assigns: -->
키 필드의 타입에 따라 새 행의 키를 어디서 가져올지가 결정됩니다. 대부분의 테이블은 데이터베이스가 할당하는 `i64` 키를 사용합니다:

<!--
| Key type | New keys |
| --- | --- |
| `i64`, `i32`, and the other integer types | The database assigns them, such as with the auto-incrementing column that `table.id()` creates |
| `Uuid` | `create` generates a version 7 UUID, which sorts by creation time |
| `Ulid` | `create` generates a ULID |
| `String` | The create must set the key |
-->
| 키 타입 | 새 키 |
| --- | --- |
| `i64`, `i32` 및 기타 정수 타입 | `table.id()`가 생성하는 자동 증가 열과 같은 방식으로 데이터베이스가 할당합니다 |
| `Uuid` | `create`이(가) 생성 시간순으로 정렬되는 버전 7 UUID를 생성 |
| `Ulid` | `create`가 ULID를 생성 |
| `String` | 생성 시 키를 설정해야 함 |

<!-- A key may also be a [`db::Newtype`](#column-types-of-your-own) over one of these types, such as `CustomerId(i64)`, so a customer's key can't be passed where an order's is expected. New keys come from the same place as the wrapped type's keys. The newtype needs `Eq`, `Hash`, and `Display`, besides the derives every column type needs. -->
키는 `CustomerId(i64)`처럼 이러한 타입 중 하나를 감싸는 [`db::Newtype`](#column-types-of-your-own)일 수도 있으므로, 주문 키가 필요한 곳에 고객 키를 전달할 수 없습니다. 새 키는 감싼 타입의 키와 같은 방식으로 생성됩니다. 이 뉴타입에는 모든 컬럼 타입에 필요한 derive 외에도 `Eq`, `Hash`, `Display`가 필요합니다.

<a name="timestamps"></a>
<!-- ### Timestamps -->
### Timestamps

<!-- When a model has `created_at` and `updated_at` fields, `create` sets both, and every update sets `updated_at`, so you don't need to set them yourself. The fields may be `Timestamp` or `Option<Timestamp>`, to match the columns that [`table.timestamps()`](schema.md#column-types) creates. A create or an update that does set a timestamp keeps your value, which lets an import keep the original times. -->
모델에 `created_at` 및 `updated_at` 필드가 있으면 `create`가 둘 다 설정하고, 업데이트할 때마다 `updated_at`가 설정되므로 직접 설정할 필요가 없습니다. 필드는 [`table.timestamps()`](schema.md#column-types)가 생성하는 컬럼에 맞춰 `Timestamp` 또는 `Option<Timestamp>` 타입일 수 있습니다. 생성이나 업데이트 시 타임스탬프를 직접 설정하면 지정한 값이 유지되므로, 데이터를 가져올 때 원래 시간을 유지할 수 있습니다.

<!-- A model query's `update`, `increment`, and `decrement` set `updated_at` too. Its `insert` sets no timestamps, and neither does a [`db::table`](queries.md) query, so set them yourself there. -->
모델 쿼리의 `update`, `increment`, `decrement`도 `updated_at`를 설정합니다. 모델 쿼리의 `insert`는 타임스탬프를 설정하지 않으며, [`db::table`](queries.md) 쿼리도 마찬가지이므로 이 경우에는 직접 설정하세요.

<a name="column-types-of-your-own"></a>
<!-- ### Column types of your own -->
### Column types of your own

<!-- Many columns hold a value that means more than its storage type. An email address is a string, but a function that sends mail shouldn't accept a customer's name, and a balance in cents shouldn't add to a count of votes. Give each of those values a small type of its own, and the compiler catches the mix-up. A model field can hold the type directly, so the model reads and writes the column for you. -->
많은 컬럼은 저장 타입 이상의 의미를 지닌 값을 담습니다. 이메일 주소는 문자열이지만 메일을 보내는 함수가 고객 이름을 받아서는 안 되며, 센트 단위 잔액을 득표수에 더해서도 안 됩니다. 이러한 값마다 별도의 작은 타입을 정의하면 컴파일러가 혼동을 잡아냅니다. 모델 필드에 이 타입을 직접 사용할 수 있으므로 모델이 해당 컬럼의 읽기와 쓰기를 처리해 줍니다.

<!-- Derive one of three traits on the type, depending on how the column stores it: -->
컬럼에 저장되는 방식에 따라 타입에 세 가지 트레이트 중 하나를 derive하세요:

<!--
| Derive | For | The column holds |
| --- | --- | --- |
| `db::Newtype` | A struct with one field, such as `Email(String)` or `Cents(i64)` | The field's value, in a column of the field's type |
| `db::Enum` | An enum without fields, such as `Plan` | The variant's Serde name as text, such as `pro` |
| `db::Json` | A struct, or an enum with fields, such as `Address` | JSON |
-->
| Derive | 대상 | 열에 저장되는 값 |
| --- | --- | --- |
| `db::Newtype` | `Email(String)` 또는 `Cents(i64)`처럼 필드가 하나인 구조체 | 해당 필드 타입의 컬럼에 저장되는 필드의 값 |
| `db::Enum` | `Plan`과 같이 필드가 없는 열거형 | `pro`와 같이 텍스트로 표현된 배리언트의 Serde 이름 |
| `db::Json` | 구조체 또는 `Address`과 같이 필드가 있는 열거형 | JSON |

<!-- Each type also needs `Clone`, `Debug`, and `Serialize`, because the model derives them, and `Deserialize`, which reads it from a request or a JSON column. Here's a customer whose columns use all three: -->
모델에서 `Clone`, `Debug`, `Serialize`를 derive하므로 각 타입에도 이들이 필요하며, 요청이나 JSON 컬럼에서 값을 읽어 오는 `Deserialize`도 필요합니다. 다음은 컬럼에 세 가지 타입을 모두 사용하는 고객 모델입니다:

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
각 컬럼은 값을 저장하는 [schema type](schema.md#column-types)으로 생성하세요. `email`와 `plan`에는 `string`을, `balance`와 `credit`에는 `big_integer`를, `address`에는 `json`을 사용합니다. 페이지로 전송되거나 JSON으로 반환되는 모델은 각 값을 Serde가 쓰는 형태로 담습니다. `Email`는 `"taylor@laravel.com"`으로, `Cents`는 `1500`로, `Plan`은 `"pro"`로, `Address`는 객체로 담습니다.

<!-- [Typed columns](#filtering-with-typed-columns) compare only with values of the column's type, so `Customer::balance.ge(Cents(1000))` compiles and `Customer::balance.ge(1000)` doesn't. A newtype over a `String` also matches text with `like`, `starts_with`, `ends_with`, and `contains`: -->
[Typed columns](#filtering-with-typed-columns)는 해당 컬럼 타입의 값과만 비교하므로 `Customer::balance.ge(Cents(1000))`은 컴파일되지만 `Customer::balance.ge(1000)`는 컴파일되지 않습니다. `String`을 감싼 뉴타입은 `like`, `starts_with`, `ends_with`, `contains`을 사용한 텍스트 매칭도 지원합니다:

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
`create!`, `update!`, [fill structs](#fill-structs), [factories](factories.md)도 해당 타입의 값을 받습니다. `create!`에서는 구조체 리터럴이 [related model to create](#creating-related-models-together)를 지정하므로, `Address` 같은 구조체 값은 괄호로 감싸세요:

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
숫자를 감싼 뉴타입이 `Add`과 `Sub`을 구현하면, `update!`는 해당 컬럼에 `+=`와 `-=`도 허용하며, 이 연산들은 숫자에서와 마찬가지로 데이터베이스에서 덧셈과 뺄셈을 수행합니다:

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
숫자를 감싼 뉴타입은 [`with_sum`, `with_max`, and their relatives](model-relationships.md#other-aggregate-functions)과도 함께 사용할 수 있습니다. 합계는 필드의 합계와 같은 타입으로 읽히므로 `customer.orders.sum(Order::total)`은 `i64`이며, `max`과 `min`는 `Option<Cents>`처럼 뉴타입으로 읽힙니다.

<!-- When a type accepts only some values, such as an `Email` that must contain an `@`, check the value in a `TryFrom` implementation and keep the field private, so other code can't skip the check. `#[serde(try_from = "String")]` sends a request's value through the same check: -->
`@`을 반드시 포함해야 하는 `Email`처럼 타입이 일부 값만 허용한다면, `TryFrom` 구현에서 값을 검사하고 다른 코드가 검사를 건너뛸 수 없도록 필드를 비공개로 유지하세요. `#[serde(try_from = "String")]`은 요청의 값이 같은 검사를 거치도록 합니다:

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
그러면 타입이 `Email`인 fill 구조체 필드는 "The email field is invalid."라는 메시지와 함께 `"taylor"`을 거부하며, `#[validate(unique(Customer::email))]`는 `String`에서와 마찬가지로 해당 필드에서도 작동합니다. 데이터베이스에는 코드에서 이미 허용한 값이 저장되어 있으므로, 모델을 로드할 때는 검사 없이 값을 생성합니다.

<a name="retrieving-models"></a>
<!-- ## Retrieving models -->
## Retrieving models

<!-- Once you've declared a model and created its table, you may retrieve its rows. The model's associated functions cover the common lookups: -->
모델을 선언하고 해당 테이블을 생성하면 행을 조회할 수 있습니다. 모델의 연관 함수는 일반적인 조회를 지원합니다:

```rust
use crate::models::Post;

let posts = Post::all().await?;
let post: Option<Post> = Post::find(1).await?;
let post: Post = Post::find_or_fail(1).await?;
let posts: Vec<Post> = Post::find_many([1, 2, 3]).await?;
let post: Option<Post> = Post::first_where(Post::title.eq("Hello")).await?;
```

<!-- `find` and its relatives look up rows by the model's key, whatever the key column is named. When no row has the key, `find_or_fail` fails with a `ModelNotFound` error. A handler that returns the error with `?` responds with a 404, so you don't need to check for `None` yourself. A JSON response's message reads ``No query results for model `Post` with the key `1`.``, and an error page says "404 Not Found". -->
`find` 및 관련 함수는 키 열의 이름과 관계없이 모델의 키로 행을 조회합니다. 해당 키를 가진 행이 없으면 `find_or_fail`은 `ModelNotFound` 오류와 함께 실패합니다. `?`로 오류를 반환하는 핸들러는 404로 응답하므로 직접 `None`인지 확인할 필요가 없습니다. JSON 응답의 메시지는 ``No query results for model `Post` with the key `1`.``이며, 오류 페이지에는 "404 Not Found"가 표시됩니다.

<!-- For anything else, start with `Post::query()`. It's the [query builder](queries.md) on the model's table, so every clause from that guide works, and these methods return models: -->
그 외의 경우에는 `Post::query()`로 시작하세요. 모델의 테이블에 대한 [query builder](queries.md)이므로 해당 가이드의 모든 절을 사용할 수 있으며, 다음 메서드는 모델을 반환합니다:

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
| 메서드 | 반환값 |
| --- | --- |
| `get()` | `Vec<Post>` |
| `first()` | `Option<Post>` |
| `find(key)` | `Option<Post>` |
| `find_or_fail(key)` | `Post` 또는 `ModelNotFound` 오류 |
| `find_many(keys)` | `Vec<Post>` |
| `sole()` | `Post`, 단, 일치하는 행이 정확히 하나가 아니면 오류 |
| `paginate(per_page)`, `simple_paginate(per_page)`, `cursor_paginate(per_page)` | 게시물 한 페이지. [Pagination](pagination.md) 참조 |

<!-- `count`, `exists`, and the other aggregates work as they do on any query. On a model query, `pluck` and `value` take a typed column and return values of its type, so `pluck(Post::title)` returns a `Vec<String>`: -->
`count`, `exists` 및 기타 집계는 다른 쿼리에서와 동일하게 작동합니다. 모델 쿼리에서 `pluck`와 `value`는 타입이 지정된 컬럼을 받아 해당 타입의 값을 반환하므로, `pluck(Post::title)`는 `Vec<String>`를 반환합니다:

```rust
let published = Post::query().filter(!Post::published_at.is_null()).count().await?;

let titles = Post::query().order_by(Post::title).pluck(Post::title).await?;
let title = Post::query().filter(Post::id.eq(1)).value(Post::title).await?;
```

<!-- When you already have the models and need their keys, such as to filter another query by them, call `keys` on the list. It returns the keys in the list's order, as the key's type: -->
모델을 이미 가지고 있고 해당 키로 다른 쿼리를 필터링하는 등의 작업을 위해 키가 필요하다면, 목록에서 `keys`를 호출하세요. 키를 목록 순서대로, 키의 타입으로 반환합니다:

```rust
let users = User::query().order_by(User::name).limit(10).get().await?;

let posts = Post::query().filter(Post::user_id.is_in(users.keys())).get().await?;
```

<!-- A model query always selects every column, because the model needs them all, so it has no `select` or `add_select`. To show values computed from related rows, such as each post's number of comments, use [`with_count` and its relatives](model-relationships.md#counting-related-rows). To read only some columns, or to map rows into another type, start with [`db::table`](queries.md#retrieving-rows) instead. -->
모델 쿼리는 모델에 모든 컬럼이 필요하므로 항상 모든 컬럼을 선택하며, 따라서 `select`나 `add_select`가 없습니다. 각 게시물의 댓글 수처럼 관련 행에서 계산한 값을 표시하려면 [`with_count` and its relatives](model-relationships.md#counting-related-rows)를 사용하세요. 일부 컬럼만 읽거나 행을 다른 타입으로 매핑하려면 대신 [`db::table`](queries.md#retrieving-rows)로 시작하세요.

<a name="filtering-with-typed-columns"></a>
<!-- ### Filtering with typed columns -->
### Filtering with typed columns

<!-- `#[model]` adds a constant for each field, such as `Post::title`. A typed column works wherever the query builder takes a column name, such as `order_by`, `pluck`, and the list that `group_by` takes, as in `group_by([Post::user_id])`. Its methods build conditions: -->
`#[model]`는 각 필드에 대해 `Post::title`와 같은 상수를 추가합니다. 타입이 지정된 컬럼은 쿼리 빌더가 컬럼 이름을 받는 모든 곳에서 사용할 수 있습니다. 예를 들어 `order_by`, `pluck`, 그리고 `group_by([Post::user_id])`에서처럼 `group_by`가 받는 목록에서 사용할 수 있습니다. 이 컬럼의 메서드는 조건을 구성합니다:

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
| 메서드 | 열 | SQL |
| --- | --- | --- |
| `eq`, `ne`, `lt`, `le`, `gt`, `ge` | 모든 열 | `=`, `<>`, `<`, `<=`, `>`, `>=` |
| `is_in(values)` | 모든 열 | `in (...)`. 빈 목록은 어떤 행과도 일치하지 않음 |
| `between(low, high)` | 모든 열 | `between ... and ...` |
| `is_null()` | `Option<T>` 열 | `is null` |
| `like(pattern)` | `String` 및 `Option<String>` 열 | `like`, 여기서 `%` 및 `_`는 와일드카드 |
| `starts_with`, `ends_with`, `contains` | `String` 및 `Option<String>` 열 | `like`, 텍스트의 `%` 및 `_`은 자기 자신과만 일치 |
| `asc()`, `desc()` | 모든 열 | 정렬 |

<!-- A column compares with a value of its type, a reference to one, or another column of the same type. A `String` column also takes a `&str`, and an `Option<T>` column also takes a `T`. Combine conditions with `&`, `|`, and `!`: -->
컬럼은 해당 타입의 값, 그 값에 대한 참조 또는 같은 타입의 다른 컬럼과 비교할 수 있습니다. `String` 컬럼은 `&str`도 받고, `Option<T>` 컬럼은 `T`도 받습니다. `&`, `|`, `!`로 조건을 조합하세요:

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
타입이 지정된 컬럼으로 표현할 수 없는 SQL의 경우, `db::raw!`로 타입이 지정되지 않은 조건을 함께 사용하세요:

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
목록 페이지는 보통 가장 인기 있는 게시물을 먼저 표시하는 것처럼 정해진 순서로 행을 보여 줍니다. `order_by`에 타입이 지정된 컬럼을 전달하고, 내림차순으로 정렬하려면 `desc()`를 사용하세요. 뒤에 오는 각 `order_by`는 앞선 정렬 기준에서 순위가 같은 행을 정렬합니다:

```rust
let posts = Post::query()
    .order_by(Post::votes.desc())
    .order_by(Post::title)
    .get()
    .await?;
```

<!-- To show the newest rows first, pass a timestamp column to `latest`. `oldest` sorts the other way: -->
가장 최근 행을 먼저 표시하려면 `latest`에 타임스탬프 컬럼을 전달하세요. `oldest`는 반대 순서로 정렬합니다:

```rust
let posts = Post::query().latest(Post::created_at).limit(10).get().await?;
```

<!-- Some orders don't follow a column's values. A support team works through urgent tickets first, then high ones, but the text `"urgent"` doesn't sort before `"high"`. Here's a ticket whose priority is stored as text: -->
일부 정렬 순서는 컬럼의 값 순서를 따르지 않습니다. 지원팀은 긴급 티켓을 먼저 처리한 다음 우선순위가 높은 티켓을 처리하지만, 텍스트 `"urgent"`는 `"high"`보다 앞에 정렬되지 않습니다. 다음은 우선순위가 텍스트로 저장되는 티켓입니다:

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
`in_order_of`는 전달한 목록에서 각 행의 값이 나타나는 위치에 따라 행을 정렬합니다. 값이 목록에 없는 행은 마지막에 옵니다:

```rust
use crate::models::{Priority, Ticket};

let tickets = Ticket::query()
    .in_order_of(Ticket::priority, [Priority::Urgent, Priority::High])
    .order_by(Ticket::created_at)
    .get()
    .await?;
```

<!-- Urgent tickets come first, then high ones, then low and medium tickets together, each group oldest first. The list takes values of the column's type, as comparisons do, so `[Priority::Urgent]` works and `["urgent"]` doesn't compile. -->
긴급 티켓이 먼저 오고, 그다음 우선순위가 높은 티켓, 마지막으로 우선순위가 낮은 티켓과 중간인 티켓이 함께 오며, 각 그룹에서는 가장 오래된 티켓이 먼저 옵니다. 목록은 비교할 때와 마찬가지로 컬럼 타입의 값을 받으므로 `[Priority::Urgent]`는 동작하고 `["urgent"]`는 컴파일되지 않습니다.

<a name="scopes"></a>
<!-- ### Scopes -->
### Scopes

<!-- You'll often filter by the same condition in many places, such as posts that are popular or published. A scope gives that condition a name. Write it as an associated function on the model that returns a `db::Condition`, and use it in `filter` like any other condition: -->
인기 있는 게시물이나 게시된 게시물처럼 여러 곳에서 같은 조건으로 필터링하는 경우가 많습니다. 스코프는 그 조건에 이름을 붙입니다. `db::Condition`를 반환하는 모델의 연관 함수로 작성하고, 다른 조건처럼 `filter`에서 사용하세요:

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
`#[model]`가 이미 타입이 지정된 컬럼에 해당 이름을 사용하므로 스코프는 컬럼과 같은 이름을 사용할 수 없습니다. 위와 같이 `published_at` 컬럼의 스코프 이름을 `is_published`로 지정하세요.

<!-- A scope may take arguments, such as the user whose posts you want: -->
스코프는 게시물을 조회할 대상 사용자와 같은 인수를 받을 수 있습니다:

```rust
impl Post {
    pub fn by(user: &User) -> Condition {
        Post::user_id.eq(user.id)
    }
}
```

<!-- A scope that orders or limits the query takes the query and returns it: -->
쿼리를 정렬하거나 제한하는 스코프는 쿼리를 받아 반환합니다:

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
오래된 게시물을 정리하거나 컬럼의 기존 데이터를 채우는 명령은 한 번에 메모리에 담고 싶은 양보다 많은 수만 개의 행을 처리해야 할 수 있습니다. 대신 페이지 단위로 스트리밍하세요. `chunk_by_id`는 키순으로 정렬된 모델을 페이지 단위로 읽으므로, 루프가 읽은 행을 변경하거나 삭제하는 동안에도 올바르게 동작합니다:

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
`lazy_by_id`는 동일한 페이지를 모델 하나씩 스트리밍하고, `chunk`는 쿼리 자체의 정렬 순서에 따라 페이지를 나눕니다. 이 세 가지는 쿼리의 [relationships](model-relationships.md#eager-loading)를 각 페이지에 로드합니다. `cursor`는 단일 쿼리로 한 번에 한 행씩 읽으므로 관계를 로드할 수 없습니다.

<a name="creating-models"></a>
<!-- ## Creating models -->
## Creating models

<!-- `create!` inserts a row and returns the model as the database stored it, with its key, its [timestamps](#timestamps), and its database defaults. This handler creates a post for the logged-in user: -->
`create!`는 행을 삽입하고 키, [timestamps](#timestamps), 데이터베이스 기본값을 포함하여 데이터베이스에 저장된 그대로 모델을 반환합니다. 이 핸들러는 로그인한 사용자의 게시물을 생성합니다:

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
각 필드는 같은 이름의 컬럼을 설정하며, 생략한 컬럼에는 NULL 또는 데이터베이스 기본값이 적용됩니다. `title`처럼 필드 이름만 쓰면 Rust 구조체 리터럴에서처럼 같은 이름의 변수를 사용합니다. [`#[belongs_to]` relationship](model-relationships.md#belongs-to)는 관련 모델을 받으므로, `user: &user`는 `user_id`를 사용자의 키로 설정합니다.

<!-- A field takes a value of its column's type or a reference to one, which it clones. It also takes the values you usually have on hand: a `&str` for a `String` column, a `T` for an `Option<T>` column, `laravel::now()` for a `Timestamp` column, and a plain-text password, such as a form's [`Password`](hashing.md#password-length), for a `PasswordHash` column. The create hashes the password with [`hash::make`](hashing.md) and never stores the plain text. When a value doesn't fit its column, the compiler error lists the types the column takes. -->
필드는 해당 컬럼 타입의 값이나 그 값에 대한 참조를 받으며, 참조를 받으면 값을 복제합니다. 또한 일반적으로 사용하는 값도 받습니다. `String` 컬럼에는 `&str`, `Option<T>` 컬럼에는 `T`, `Timestamp` 컬럼에는 `laravel::now()`, `PasswordHash` 컬럼에는 폼의 [`Password`](hashing.md#password-length)와 같은 평문 비밀번호를 사용할 수 있습니다. 생성 작업은 [`hash::make`](hashing.md)로 비밀번호를 해싱하며 평문을 절대 저장하지 않습니다. 값이 컬럼에 맞지 않으면 컴파일러 오류에 해당 컬럼이 받는 타입이 나열됩니다.

<a name="fill-structs"></a>
<!-- ### Fill structs -->
### Fill structs

<!-- Most creates take their values from a form, and a request can send fields that your form never showed. If a create wrote every field the request sent, a user could add `is_admin=1` and make themselves an administrator. A fill struct lists the columns a request may write. Declare it with `#[laravel::form(fills = Post)]`, which names the model and derives `Deserialize`, [`Validate`](validation.md), and `Fill`. Each field fills the column of the same name. Put `..input` at the end of `create!` to fill the columns from it: -->
대부분의 생성 작업은 폼에서 값을 가져오며, 요청은 폼에 표시되지 않은 필드도 전송할 수 있습니다. 생성 작업이 요청으로 전송된 모든 필드를 기록한다면, 사용자는 `is_admin=1`을 추가해 자신을 관리자로 만들 수 있습니다. 채우기 구조체는 요청이 기록할 수 있는 컬럼을 나열합니다. 모델을 지정하고 `Deserialize`, [`Validate`](validation.md), `Fill`를 파생하는 `#[laravel::form(fills = Post)]`로 선언하세요. 각 필드는 같은 이름의 컬럼을 채웁니다. 이 구조체의 값으로 컬럼을 채우려면 `create!` 끝에 `..input`를 넣으세요:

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
요청은 여기의 `user_id`처럼 채우기 구조체에 포함되지 않은 컬럼을 설정할 수 없으므로, 각 폼에는 해당 폼이 기록해야 하는 필드만 포함한 별도의 채우기 구조체를 지정하세요. Rust의 구조체 갱신 문법과 마찬가지로, `..input` 앞의 필드가 해당 구조체의 값을 대체합니다.

<!-- Two field attributes change which column a field fills: -->
필드가 채우는 컬럼을 변경하는 필드 속성은 두 가지입니다:

<!--
- `#[fill(column = "nickname")]` fills a column with another name.
- `#[fill(skip)]` fills no column, for a form field such as `tag_ids` that you handle yourself.
-->
- `#[fill(column = "nickname")]`은 이름이 다른 컬럼을 채웁니다.
- `#[fill(skip)]`은 어떤 컬럼도 채우지 않으며, 직접 처리하는 `tag_ids` 같은 폼 필드에 사용합니다.

<!-- To keep using `input` after the create, fill from a reference with `..&input`, which fills the columns with clones of the fields. Then you can still read a `#[fill(skip)]` field afterward. This example attaches tags through a [`#[belongs_to_many]` relationship](model-relationships.md#belongs-to-many), a `pub tags: BelongsToMany<Tag>` field on `Post`: -->
생성 후에도 `input`을 계속 사용하려면 `..&input`로 참조에서 값을 채우세요. 이렇게 하면 각 필드의 복제본으로 컬럼을 채웁니다. 그러면 이후에도 `#[fill(skip)]` 필드를 읽을 수 있습니다. 이 예제는 `Post`의 `pub tags: BelongsToMany<Tag>` 필드인 [`#[belongs_to_many]` relationship](model-relationships.md#belongs-to-many)를 통해 태그를 연결합니다:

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
`update!(post { ..&input })`과 빌더의 `fill(&input)`도 같은 방식으로 참조를 받습니다.

<!-- A `Sometimes` field fills its column only when the request sends the field, for an API or a form that sends only what changed. [Updating only the fields a request sends](#updating-only-the-fields-a-request-sends) shows how. -->
`Sometimes` 필드는 변경된 내용만 전송하는 API나 폼을 위해, 요청이 해당 필드를 전송할 때만 컬럼을 채웁니다. [Updating only the fields a request sends](#updating-only-the-fields-a-request-sends)에서 그 방법을 보여 줍니다.

<a name="required-columns"></a>
<!-- ### Required columns -->
### Required columns

<!-- A column is required unless it's an `Option`, it has `#[default]`, it's a key that the database or `create` generates, or it's a timestamp. When `create!` leaves out a required column, your application doesn't compile, and the error names what's missing: -->
컬럼은 `Option`이거나, `#[default]`이 있거나, 데이터베이스 또는 `create`가 생성하는 키이거나, 타임스탬프인 경우를 제외하면 필수입니다. `create!`에서 필수 컬럼을 빠뜨리면 애플리케이션이 컴파일되지 않으며, 오류에 누락된 항목이 표시됩니다:

```text
error[E0080]: evaluation panicked: can't create a `Post` without `user` (or `user_id`) and `title`
```

<!-- `create!` can't see a value that a fill struct, a [`creating` hook](#hooks), or a relationship such as `user.posts()` sets. In those cases, it checks the required columns when you await the create, and the create fails before it inserts the row. To skip the compile-time check yourself, end the fields with a bare `..`, as the [`first_or_create`](#finding-or-creating-models) example does. -->
`create!`는 fill 구조체, [`creating` hook](#hooks) 또는 `user.posts()` 같은 관계가 설정하는 값을 확인할 수 없습니다. 이런 경우에는 생성 작업을 await할 때 필수 열을 검사하며, 생성 작업은 행을 삽입하기 전에 실패합니다. 컴파일 타임 검사를 직접 건너뛰려면 [`first_or_create`](#finding-or-creating-models) 예제처럼 필드 목록을 단독 `..`로 끝내세요.

<a name="creating-related-models-together"></a>
<!-- ### Creating related models together -->
### Creating related models together

<!-- A field set to a related model's struct literal creates that model too. `create!` creates a `#[belongs_to]` parent before the row, and `#[has_one]`, `#[has_many]`, and `#[belongs_to_many]` models, and their [polymorphic](model-relationships.md#polymorphic-relationships) forms, after it: -->
필드에 연관 모델의 구조체 리터럴을 설정하면 해당 모델도 생성됩니다. `create!`는 행을 생성하기 전에 `#[belongs_to]` 부모를 생성하고, 행을 생성한 후에 `#[has_one]`, `#[has_many]`, `#[belongs_to_many]` 모델과 이들의 [polymorphic](model-relationships.md#polymorphic-relationships) 형태를 생성합니다:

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
한 모델의 여러 행을 생성하려면 목록으로 나열하세요. 이 목록은 모델들을 순서대로 담은 `Vec`를 반환합니다:

```rust
let posts = create!([Post { title: "One", user: &user }, Post { title: "Two", user: &user }]).await?;
```

<!-- Both forms insert every row in one transaction, so an error rolls back all of them. The created models hold the related models they wrote, so `post.user` above reads Abigail without a query. A child also holds the parent it was created with, in its `#[belongs_to]` or `#[morph_to]` field. -->
두 형태 모두 모든 행을 하나의 트랜잭션에서 삽입하므로, 오류가 발생하면 모든 행의 삽입이 롤백됩니다. 생성된 모델은 자신이 저장한 연관 모델을 보유하므로, 위의 `post.user`는 쿼리 없이 Abigail을 읽습니다. 자식도 함께 생성된 부모를 자신의 `#[belongs_to]` 또는 `#[morph_to]` 필드에 보유합니다.

<a name="building-a-create-in-steps"></a>
<!-- ### Building a create in steps -->
### Building a create in steps

<!-- When your code decides which columns to set, build the create in steps. `Post::create()` returns a builder with a setter for each column and each relationship, and `.fill(input)` is the builder's `..input`. Awaiting the builder inserts the row. This version of the `store` handler from [Fill structs](#fill-structs) publishes the post right away when the user has verified their email: -->
설정할 열을 코드에서 결정하는 경우, 생성 작업을 단계적으로 구성하세요. `Post::create()`는 각 열과 각 관계의 세터를 갖춘 빌더를 반환하며, `.fill(input)`는 빌더의 `..input`입니다. 빌더를 await하면 행이 삽입됩니다. [Fill structs](#fill-structs)에 나온 `store` 핸들러를 이렇게 작성하면 사용자가 이메일 인증을 완료했을 때 게시물을 즉시 게시합니다:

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
이메일 주소에 해당하는 사용자처럼, 이미 존재할 수도 있는 행이 필요한 경우가 있습니다. `first_or_create`는 조건을 충족하는 첫 번째 행을 반환하거나, 충족하는 행이 없으면 새로 생성합니다. 여기서 `email`, `name`, `password`는 가입 양식에서 받은 `&str` 값입니다:

```rust
use laravel::model::create;

use crate::models::User;

let user = User::first_or_create(User::email.eq(email), create!(User { name, password, .. })).await?;
```

<!-- The second argument is a create, as above, or a fill struct. A new row also takes the values of the condition's `eq` comparisons joined with `&`, so the create doesn't repeat `email`, and the bare `..` tells `create!` that the condition sets it. Other parts of the condition, such as `gt` or `|`, only find the row. -->
두 번째 인수는 위와 같은 생성 작업이거나 fill 구조체입니다. 새 행에는 조건에서 `&`로 연결된 `eq` 비교의 값도 적용되므로, 생성 작업에서 `email`를 반복하지 않습니다. 또한 단독 `..`는 조건이 해당 값을 설정한다는 것을 `create!`에 알립니다. `gt` 또는 `|` 같은 조건의 다른 부분은 행을 찾는 데만 사용됩니다.

<!-- `update_or_create` takes the same arguments. When it finds the row, it updates the row with the values instead of returning it unchanged. -->
`update_or_create`는 동일한 인수를 받습니다. 행을 찾으면 그대로 반환하는 대신 해당 값으로 행을 업데이트합니다.

<!-- Add a unique index on the condition's columns, such as `email`. Two requests may both look for the row before either inserts it. With the index, the second insert fails, and the second call uses the row the other request inserted. Without the index, you get two rows. -->
`email`처럼 조건에 사용되는 열에 고유 인덱스를 추가하세요. 두 요청 모두 행을 삽입하기 전에 해당 행을 찾을 수 있습니다. 인덱스가 있으면 두 번째 삽입이 실패하고, 두 번째 호출은 다른 요청이 삽입한 행을 사용합니다. 인덱스가 없으면 행이 두 개 생깁니다.

<a name="inserting-many-rows"></a>
<!-- ### Inserting many rows -->
### Inserting many rows

<!-- When you import a batch of rows, such as users from another system, creating them one by one is slow, and you rarely need the models back. `insert` writes many rows in one statement and returns how many it inserted. Write each row with `row!`, which takes the same fields as `create!`, or pass a [fill struct](#fill-structs): -->
다른 시스템의 사용자처럼 여러 행을 일괄적으로 가져올 때는 하나씩 생성하면 느리고, 모델을 반환받아야 하는 경우도 드뭅니다. `insert`는 하나의 구문으로 여러 행을 쓰고 삽입한 행 수를 반환합니다. `create!`와 동일한 필드를 받는 `row!`로 각 행을 작성하거나, [fill struct](#fill-structs)를 전달하세요:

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
`insert`는 `create!`와 마찬가지로 두 타임스탬프를 모두 설정하고 비밀번호를 해싱합니다. `row!`는 컴파일 시점에 필수 열을 검사하며, fill 구조체의 행은 구문이 실행되기 전에 검사됩니다.

<a name="upserts"></a>
<!-- Some of the rows may already exist. `upsert` inserts the rows in one statement, and updates the rows that already exist instead. Pass the rows, the columns that identify an existing row, and the columns to update. Pass columns of one type as an array, or columns of several types as a tuple, such as `(User::name, User::email_verified_at)`: -->
일부 행은 이미 존재할 수 있습니다. `upsert`는 하나의 구문으로 행을 삽입하며, 이미 존재하는 행은 삽입하는 대신 업데이트합니다. 행, 기존 행을 식별하는 열, 업데이트할 열을 전달하세요. 같은 타입의 열은 배열로 전달하고, 여러 타입의 열은 `(User::name, User::email_verified_at)`처럼 튜플로 전달하세요:

```rust
let rows = row!([
    User { email: "taylor@laravel.com", name: "Taylor Otwell", password: "secret" },
    User { email: "jess@laravel.com", name: "Jess", password: "secret" },
]);

let affected = User::upsert(rows, [User::email], [User::name]).await?;
```

<!-- For a user whose email exists, `upsert` updates only `name` and `updated_at` and keeps the rest of the row. The `email` column needs a unique index, as with the [query builder's `upsert`](queries.md#upserts). -->
이메일이 이미 존재하는 사용자의 경우, `upsert`는 `name`와 `updated_at`만 업데이트하고 행의 나머지 부분은 유지합니다. [query builder's `upsert`](queries.md#upserts)와 마찬가지로 `email` 열에는 고유 인덱스가 필요합니다.

<!-- `insert` and `upsert` write rows without reading them back as models, so they run no [hooks](#hooks), dispatch no [events](#events), and can't create related models. They take `row!` instead of `create!` for that reason, and a related model's struct literal in `row!` doesn't compile. Pass a parent that exists, such as `user: &user`. Here's how the writes that create rows differ: -->
`insert`와 `upsert`는 행을 쓴 뒤 모델로 다시 읽어 오지 않으므로 [hooks](#hooks)를 실행하지 않고, [events](#events)를 디스패치하지 않으며, 관련 모델을 생성할 수 없습니다. 이러한 이유로 `create!` 대신 `row!`를 받으며, `row!` 안에 있는 관련 모델의 구조체 리터럴은 컴파일되지 않습니다. `user: &user`처럼 이미 존재하는 부모를 전달하세요. 행을 생성하는 쓰기 작업의 차이는 다음과 같습니다:

<!--
| Write | Hooks and events | Statements | Returns |
| --- | --- | --- | --- |
| `create!(Post { .. })` | `creating` and `Created` | One insert, and the related models' | The `Post` |
| `create!([..])` and a query's `create_many` | `creating` and `Created` for each row | One per row, in one transaction | A `Vec<Post>` |
| `Post::insert(rows)` | None | One | How many rows it inserted |
| `Post::upsert(rows, unique_by, updates)` | None | One | How many rows it inserted or updated. MySQL counts an updated row twice |
-->
| 쓰기 작업 | 훅과 이벤트 | SQL 문 | 반환값 |
| --- | --- | --- | --- |
| `create!(Post { .. })` | `creating` 및 `Created` | 삽입 문 하나와 관련 모델의 삽입 문 | `Post` |
| `create!([..])` 및 쿼리의 `create_many` | 각 행에 대해 `creating` 및 `Created` | 하나의 트랜잭션에서 행당 하나 | `Vec<Post>` |
| `Post::insert(rows)` | 없음 | 하나 | 삽입한 행 수 |
| `Post::upsert(rows, unique_by, updates)` | 없음 | 하나 | 삽입하거나 업데이트한 행 수. MySQL은 업데이트한 행을 두 번 계산함 |

<!-- All four set the timestamps, and an `upsert` that updates a row sets its `updated_at`. -->
네 가지 모두 타임스탬프를 설정하며, 행을 업데이트하는 `upsert`는 해당 행의 `updated_at`을 설정합니다.

<a name="replicating-models"></a>
<!-- ### Replicating models -->
### Replicating models

<!-- Sometimes a new row shares most of its columns with a row you already have, such as a billing address that matches the shipping address. `replicate` copies a model's columns into a create. End `create!` with `..shipping.replicate()`, and set the columns that differ before it: -->
청구지 주소가 배송지 주소와 일치하는 경우처럼, 새 행의 열 대부분이 기존 행과 같을 때가 있습니다. `replicate`는 모델의 열을 복사해 생성에 사용합니다. `create!`의 끝에 `..shipping.replicate()`를 넣고, 그 앞에 값이 다른 열을 설정하세요:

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
다른 생성 작업과 마찬가지로 새 행에는 고유한 키와 타임스탬프가 부여되며, `..shipping.replicate()` 앞의 필드는 복사된 값을 대체합니다. 주소의 주문과 같은 관계는 여전히 원래 행에 속하므로, 새 모델에는 `shipping`에서 로드한 관계가 하나도 포함되지 않습니다. 필요할 때 새 모델에서 [Load them](model-relationships.md#loading-into-models-you-already-have). 생성 빌더는 `.fill(shipping.replicate())`로 복사본을 받습니다.

<!-- To leave columns out of the copy, list them with `except`, and the new row takes their database defaults or NULL. Pass columns of one type as an array, or columns of several types as a tuple. This handler duplicates a flight without the time it last flew or its last pilot: -->
복사본에서 열을 제외하려면 `except`에 나열하세요. 새 행에는 해당 열의 데이터베이스 기본값 또는 NULL이 적용됩니다. 타입이 같은 열은 배열로, 타입이 서로 다른 열은 튜플로 전달하세요. 이 핸들러는 마지막 비행 시각과 마지막 조종사를 제외하고 항공편을 복제합니다:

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
`update!`는 기존 모델의 열을 설정한 다음, 변경된 열을 `updated_at`와 함께 저장합니다. 이 핸들러는 [route model binding](#route-model-binding)에서 설명한 대로 라우트에서 게시물을 받아 폼의 값으로 채웁니다:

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
필드는 `create!`에서와 동일하게 작동하며, `None`은 `Option` 열의 값을 지웁니다. `#[belongs_to]` 관계는 관련 모델을 받으므로, `update!(post { user: &other })`는 `user_id`를 설정합니다. 업데이트 후 `post`에는 새 값이 들어 있습니다. 변경된 내용이 없으면 업데이트는 쿼리, 훅, 이벤트를 실행하지 않습니다.

<!-- To change many rows at once, see [Updating many rows](#updating-many-rows). -->
여러 행을 한 번에 변경하려면 [Updating many rows](#updating-many-rows)를 참조하세요.

<a name="updating-only-the-fields-a-request-sends"></a>
<!-- ### Updating only the fields a request sends -->
### Updating only the fields a request sends

<!-- An `Option` field fills NULL when the request leaves it out. That suits an HTML form, which sends every field and turns an empty text input into `null`. A JSON `PATCH` request, or an Inertia form that sends only the changed fields, leaves the other fields out, so an `Option` field would clear their columns. -->
`Option` 필드는 요청에서 생략되면 NULL로 채워집니다. 이는 모든 필드를 전송하고 빈 텍스트 입력을 `null`으로 변환하는 HTML 폼에 적합합니다. JSON `PATCH` 요청이나 변경된 필드만 전송하는 Inertia 폼은 나머지 필드를 생략하므로, `Option` 필드를 사용하면 해당 열의 값이 지워집니다.

<!-- Declare those fields as `Sometimes<T>`. A field the request leaves out is `Sometimes::Missing`, and `..input` skips it, so the column keeps its value. A field the request sends is `Sometimes::Present`. For a `Sometimes<Option<T>>` field, a `null` is `Present(None)`, which clears the column. This profile form assumes you've added a nullable `bio` column to `users` and a `pub bio: Option<String>` field to `User`: -->
해당 필드를 `Sometimes<T>`로 선언하세요. 요청에서 생략한 필드는 `Sometimes::Missing`이며, `..input`는 이를 건너뛰므로 열의 값이 유지됩니다. 요청에서 보낸 필드는 `Sometimes::Present`입니다. `Sometimes<Option<T>>` 필드에서 `null`는 `Present(None)`이며, 이는 열의 값을 지웁니다. 이 프로필 폼은 `users`에 null을 허용하는 `bio` 열을 추가하고 `User`에 `pub bio: Option<String>` 필드를 추가했다고 가정합니다:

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
`{"name": "Taylor"}`가 포함된 요청은 이름을 변경하고 자기소개를 유지합니다. `{"bio": null}`가 포함된 요청은 자기소개를 지우고 이름을 유지합니다.

<!-- Validation skips a `Sometimes` field that the request leaves out, so `required` on `name` means "not empty, if sent". [Fields a request may leave out](validation.md#fields-a-request-may-leave-out) covers the rules, and the helpers such as `present()` that tell you what the request sent. -->
유효성 검사는 요청에서 생략한 `Sometimes` 필드를 건너뛰므로, `name`의 `required`는 "전송했다면 비어 있지 않아야 함"을 의미합니다. [Fields a request may leave out](validation.md#fields-a-request-may-leave-out)에서는 규칙과 함께, 요청에서 무엇을 보냈는지 알려 주는 `present()` 등의 헬퍼를 설명합니다.

<!-- A create skips a missing `Sometimes` field too, and the column gets its database default. Declare the fields that a create needs without `Sometimes`, so validation requires them. -->
생성 작업도 누락된 `Sometimes` 필드를 건너뛰며, 해당 열에는 데이터베이스 기본값이 적용됩니다. 생성에 필요한 필드는 `Sometimes` 없이 선언하여 유효성 검사에서 필수로 요구하도록 하세요.

<a name="incrementing-a-column"></a>
<!-- ### Incrementing a column -->
### Incrementing a column

<!-- A counter such as a post's views goes up on every visit, and two visits can arrive at the same time. `+=` and `-=` add and subtract in the database, as `views = views + 1`, so two requests that increment at once don't overwrite each other. The update then applies the same change to the model: -->
게시물 조회 수와 같은 카운터는 방문할 때마다 증가하며, 두 방문이 동시에 발생할 수 있습니다. `+=`와 `-=`는 데이터베이스에서 `views = views + 1` 형태로 덧셈과 뺄셈을 수행하므로, 동시에 값을 증가시키는 두 요청이 서로의 결과를 덮어쓰지 않습니다. 그런 다음 업데이트는 동일한 변경 사항을 모델에 적용합니다:

```rust
update!(post { views += 1 }).await?;
update!(post { votes -= 1 }).await?;
```

<!-- `+=` and `-=` work on integer, float, and `Decimal` columns. `post.increment(Post::views, 1)` and `post.decrement(..)` do the same. -->
`+=`와 `-=`는 정수, 부동 소수점 및 `Decimal` 열에서 작동합니다. `post.increment(Post::views, 1)`와 `post.decrement(..)`도 동일하게 작동합니다.

<a name="building-an-update-in-steps"></a>
<!-- ### Building an update in steps -->
### Building an update in steps

<!-- As with creates, `post.update()` returns a builder with a setter for each column, along with `fill`, `increment`, and `decrement`. This version of the `update` handler from [Updating models](#updating-models) also hides a post that readers voted down: -->
생성 작업과 마찬가지로, `post.update()`는 각 열의 세터와 함께 `fill`, `increment`, `decrement`를 제공하는 빌더를 반환합니다. [Updating models](#updating-models)의 `update` 핸들러를 이렇게 작성하면 독자들이 반대표를 던진 게시물도 숨깁니다:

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
`Option` 열의 세터는 두 가지 이상의 `Option` 유형을 받으므로, `None`에는 `None::<Timestamp>`처럼 타입을 명시해야 합니다.

<a name="updating-many-rows"></a>
<!-- ### Updating many rows -->
### Updating many rows

<!-- Sometimes a change applies to every row that matches a query, such as publishing all of a user's drafts. Pass the query to `update!` in place of a model, and it updates the matching rows in one statement, without loading them: -->
사용자의 모든 초안을 게시하는 경우처럼, 쿼리와 일치하는 모든 행에 변경 사항을 적용해야 할 때가 있습니다. 모델 대신 쿼리를 `update!`에 전달하면, 행을 로드하지 않고 하나의 구문으로 일치하는 행들을 업데이트합니다:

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
업데이트는 변경된 행 수를 반환합니다. 필드는 단일 모델에서와 동일하게 작동하므로, 열 이름의 철자가 틀리거나 값의 타입이 잘못되면 컴파일에 실패하며, `views += 1`, `..input`, `user: &editor`도 모두 사용할 수 있습니다. 해당 열을 직접 설정하지 않는 한, 업데이트는 `updated_at`도 설정합니다.

<!-- The rows never become models, so a query update runs no [hooks](#hooks) and dispatches no [events](#events). When a listener needs to hear about each change, load the models and update each one. -->
행이 모델로 변환되지 않으므로, 쿼리 업데이트는 [hooks](#hooks)을 실행하지 않고 [events](#events)도 발송하지 않습니다. 리스너가 각 변경 사항을 전달받아야 한다면, 모델을 로드한 뒤 각각 업데이트하세요.

<!-- A relationship's query works too, including a `#[belongs_to_many]` relationship's. `update!(post.tags() { featured: true })` updates only the post's tags. `Post::query().update()` returns a builder with a setter per column, as `post.update()` does, and `increment` and `decrement` start one. -->
`#[belongs_to_many]` 관계를 포함하여 관계의 쿼리도 사용할 수 있습니다. `update!(post.tags() { featured: true })`은 해당 게시물의 태그만 업데이트합니다. `Post::query().update()`는 `post.update()`와 마찬가지로 열마다 세터가 있는 빌더를 반환하며, `increment`와 `decrement`도 이러한 빌더를 생성합니다.

<!-- A few writes have no setter, such as changing one key of a JSON column or setting a column to a value that SQL computes. For those, pass `db::values!` to `update_values`. The filter, the model's table and connection, and `updated_at` work as they do in `update!`, but the compiler doesn't check the columns or values, so use it only when `update!` can't express the write. This one assumes `posts` has a JSON `options` column and an integer `score` column: -->
JSON 열의 키 하나를 변경하거나 열을 SQL이 계산한 값으로 설정하는 등, 일부 쓰기 작업에는 세터가 없습니다. 이런 경우에는 `db::values!`을 `update_values`에 전달하세요. 필터, 모델의 테이블과 연결, `updated_at`는 `update!`에서와 동일하게 작동하지만, 컴파일러가 열이나 값을 검사하지 않으므로 `update!`로 쓰기 작업을 표현할 수 없을 때만 사용하세요. 다음 예제는 `posts`에 JSON 타입의 `options` 열과 정수 타입의 `score` 열이 있다고 가정합니다:

```rust
use laravel::db::{col, values};

Post::query()
    .filter(Post::votes.gt(100))
    .update_values(values! { "options->theme": "dark", score: col("votes") * 2 })
    .await?;
```

<!-- A model has `update_values` too. It updates the model's row, then reloads the model as [`refresh`](#reloading-from-the-database) does, so the model holds the values the database wrote: -->
모델에도 `update_values`이 있습니다. 모델의 행을 업데이트한 다음 [`refresh`](#reloading-from-the-database)처럼 모델을 다시 로드하므로, 모델은 데이터베이스에 기록된 값을 갖게 됩니다:

```rust
post.update_values(values! { "options->theme": "dark" }).await?;
```

<a name="reloading-from-the-database"></a>
<!-- ### Reloading from the database -->
### Reloading from the database

<!-- After a query update, a listener, or another request changes a row, the model you hold still has the old values. `fresh` reads the model's row again and returns it, or `None` when the row is gone. `refresh` replaces the model with its row, and loads its [loaded relationships](model-relationships.md#eager-loading) again: -->
쿼리 업데이트, 리스너 또는 다른 요청이 행을 변경한 후에도, 보유한 모델에는 여전히 이전 값이 남아 있습니다. `fresh`는 모델의 행을 다시 읽어 반환하며, 행이 사라졌다면 `None`을 반환합니다. `refresh`는 모델을 해당 행으로 대체하고 모델의 [loaded relationships](model-relationships.md#eager-loading)을 다시 로드합니다:

```rust
let latest: Option<Post> = post.fresh().await?;

post.refresh().await?;
```

<a name="deleting-models"></a>
<!-- ## Deleting models -->
## Deleting models

<!-- `delete` deletes the model's row. It takes the model by value, so you can't use the deleted model again: -->
`delete`는 모델의 행을 삭제합니다. 모델을 값으로 받으므로, 삭제한 모델은 다시 사용할 수 없습니다:

```rust
post.delete().await?;
```

<!-- When you have only the keys, such as the IDs of the posts a user checked in a list, `destroy` deletes the models with those keys and returns how many it deleted. It loads each one first, so each model's [hooks](#hooks) and [events](#events) run, as with `delete`: -->
사용자가 목록에서 선택한 게시물의 ID처럼 키만 있는 경우, `destroy`는 해당 키를 가진 모델을 삭제하고 삭제한 개수를 반환합니다. 먼저 각 모델을 로드하므로, `delete`와 마찬가지로 각 모델의 [hooks](#hooks) 및 [events](#events)가 실행됩니다:

```rust
let deleted = Post::destroy([1, 2, 3]).await?;
```

<!-- To delete many rows without loading them, call `delete` on a query, such as `Post::query().filter(..).delete()`. It returns how many rows it deleted, and, like a [query update](#updating-many-rows), it runs no hooks and dispatches no events. A relationship's query works too. `post.tags().delete()` deletes the post's tags themselves, so to only unlink them, [`detach`](model-relationships.md#attaching-and-syncing-join-rows) them instead. -->
여러 행을 로드하지 않고 삭제하려면 `Post::query().filter(..).delete()`처럼 쿼리에서 `delete`를 호출하세요. 삭제한 행 수를 반환하며, [query update](#updating-many-rows)와 마찬가지로 훅을 실행하지 않고 이벤트도 발송하지 않습니다. 관계의 쿼리에서도 사용할 수 있습니다. `post.tags().delete()`는 게시물의 태그 자체를 삭제하므로, 연결만 해제하려면 대신 [`detach`](model-relationships.md#attaching-and-syncing-join-rows)를 사용하세요.

<!-- The query's ordering and limit pick the rows, so you may prune a table in batches. This deletes the 1,000 oldest posts: -->
쿼리의 정렬 순서와 개수 제한에 따라 행이 선택되므로, 테이블을 배치 단위로 정리할 수 있습니다. 다음은 가장 오래된 게시물 1,000개를 삭제합니다:

```rust
let deleted = Post::query().oldest(Post::created_at).limit(1000).delete().await?;
```

<!-- A [query update](#updating-many-rows) orders and limits the same way. This publishes the ten oldest drafts: -->
[query update](#updating-many-rows)도 같은 방식으로 정렬하고 개수를 제한합니다. 다음은 가장 오래된 초안 10개를 게시합니다:

```rust
let drafts = Post::query().filter(Post::published_at.is_null()).oldest(Post::created_at).limit(10);
update!(drafts { published_at: laravel::now() }).await?;
```

<a name="route-model-binding"></a>
<!-- ## Route model binding -->
## Route model binding

<!-- A route that shows or changes one model usually takes its key in the URL, such as `/posts/42`. Instead of looking up the post yourself, take it as a handler argument. Laravel finds it by the route parameter named after the model in snake case: `{post}` for `Post`, and `{blog_post}` for `BlogPost`. Define the route in a route file, and take the model in the handler: -->
모델 하나를 표시하거나 변경하는 라우트는 일반적으로 `/posts/42`처럼 URL로 모델의 키를 받습니다. 게시물을 직접 조회하는 대신 핸들러 인자로 받으세요. Laravel은 모델 이름을 스네이크 케이스로 변환한 이름의 라우트 매개변수로 모델을 찾습니다. `Post`에는 `{post}`을, `BlogPost`에는 `{blog_post}`을 사용합니다. 라우트 파일에 라우트를 정의하고 핸들러에서 모델을 받으세요:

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
매개변수에는 모델의 키 또는 `route_key`가 지정하는 필드가 들어갑니다. 해당 행이 없는 키는 404를 반환하며, `i64` 키에 대한 `/posts/hello`처럼 파싱할 수 없는 키도 마찬가지입니다.

<!-- A model is also a route parameter when you build URLs, so `url::route` and `Redirect::route` take it in place of its key: -->
URL을 생성할 때 모델도 라우트 매개변수로 사용할 수 있으므로, `url::route`와 `Redirect::route`은 키 대신 모델을 받습니다:

```rust
Ok(Redirect::route(posts::show, &post)) // "/posts/42", or "/posts/hello-world" with route_key = "slug"
```

<!-- To bind two parameters of one model type, such as `/users/{user}/friends/{friend}`, take one as `user: User` and find the other with `request.model::<User>("friend").await?`. -->
`/users/{user}/friends/{friend}`처럼 하나의 모델 타입에 해당하는 매개변수 두 개를 바인딩하려면, 하나는 `user: User`로 받고 다른 하나는 `request.model::<User>("friend").await?`로 찾으세요.

<a name="customizing-the-key"></a>
<!-- ### Customizing the key -->
### Customizing the key

<!-- Sometimes one route finds a model by another field. A blog may link to its posts by slug while the admin pages keep using the key. Name the field after a colon in the route's parameter, and the handler still takes `post: Post`: -->
때로는 특정 라우트에서 다른 필드로 모델을 찾기도 합니다. 블로그에서는 슬러그로 게시물에 링크하고 관리자 페이지에서는 계속 키를 사용할 수 있습니다. 라우트 매개변수에서 콜론 뒤에 필드 이름을 지정하면 핸들러는 여전히 `post: Post`을 받습니다:

```rust
// src/routes/web.rs
route.get("/blog/{post:slug}", blog::show);
route.get("/admin/posts/{post}", admin::posts::show);
```

<!-- The field's type parses the parameter, as the key's type does, so a field must hold text, an integer, a UUID, or a ULID. A route that names a field the model doesn't have fails with a 500 that names the field. -->
키의 타입과 마찬가지로 필드의 타입이 매개변수를 파싱하므로, 필드에는 텍스트, 정수, UUID 또는 ULID가 들어 있어야 합니다. 모델에 없는 필드를 지정한 라우트는 해당 필드 이름이 명시된 500 오류로 실패합니다.

<!-- The placeholder decides what fills it when you build the URL, so the same post links to both routes: -->
URL을 생성할 때 플레이스홀더에 채워질 값은 플레이스홀더가 결정하므로, 동일한 게시물을 두 라우트 모두에 링크할 수 있습니다:

```rust
url::route(blog::show, &post)?;         // "http://localhost/blog/hello-world"
url::route(admin::posts::show, &post)?; // "http://localhost/admin/posts/42"
```

<!-- When every route should find the model by the same field, set `route_key` on the model instead, as [Table and column names](#table-and-column-names) shows. -->
모든 라우트에서 같은 필드로 모델을 찾아야 한다면, [Table and column names](#table-and-column-names)에 나온 것처럼 대신 모델에 `route_key`을 설정하세요.

<a name="nested-models"></a>
<!-- ### Nested models -->
### Nested models

<!-- A route can nest one model under another, such as `/users/{user}/blog/{post:slug}`. When the child's parameter has a [custom key](#customizing-the-key), as `{post:slug}` does, the post binds only when it belongs to the user. A request for another user's post gets a 404, the same as for a missing one, so two users may each have a post called `hello-world`: -->
라우트는 `/users/{user}/blog/{post:slug}`처럼 한 모델을 다른 모델 아래에 중첩할 수 있습니다. `{post:slug}`처럼 자식 매개변수에 [custom key](#customizing-the-key)이 있으면, 게시물이 해당 사용자에게 속한 경우에만 바인딩됩니다. 다른 사용자의 게시물을 요청하면 게시물이 없는 경우와 동일하게 404을 받으므로, 두 사용자가 각각 `hello-world`라는 게시물을 가질 수 있습니다:

```rust
route.get("/users/{user}/blog/{post:slug}", blog::show);

pub async fn show(user: User, post: Post) -> laravel::Result<inertia::Response> {
    inertia::render("Posts/Show", props! { user, post })
}
```

<!-- A child found by its key, as in `/users/{user}/posts/{post}`, binds on its own, so the route finds any post. To scope it to the user too, call `scope_bindings` on the route: -->
`/users/{user}/posts/{post}`처럼 키로 찾는 자식은 독립적으로 바인딩되므로, 라우트는 어떤 게시물이든 찾습니다. 사용자로도 범위를 제한하려면 라우트에서 `scope_bindings`을 호출하세요:

```rust
route.get("/users/{user}/posts/{post}", posts::show).scope_bindings();
```

<!-- To scope every route of a group, call `scope_bindings` before `group`: -->
그룹의 모든 라우트에 범위를 적용하려면 `group` 전에 `scope_bindings`을 호출하세요:

```rust
route.scope_bindings().group(|route| {
    route.get("/users/{user}/posts/{post}", posts::show);
    route.get("/teams/{team}/members/{user}", members::show);
});
```

<!-- Laravel finds the post through a relationship between the two models. It looks first for the parent's [relationship](model-relationships.md) named after the child's parameter in the plural, such as `User::posts` for `{post}`. That relationship may be a `#[has_one]`, a `#[has_many]`, a `#[belongs_to_many]`, or a [through relationship](model-relationships.md#has-many-through). With `scope_bindings`, `/teams/{team}/members/{user}` binds only a member of the team, through the join table, and `/projects/{project}/deployments/{deployment}` binds only a deployment of one of the project's environments. When the parent has no relationship with that name, Laravel uses the child's `#[belongs_to]` relationship to the parent, or the only relationship between the two models. A relationship that picks [one of many](model-relationships.md#has-one-of-many) rows, such as `latest_order`, never scopes a binding. A [filtered relationship](model-relationships.md#filtered-relationships) holds some of the rows of an unfiltered one, so a team's `admins` doesn't get in the way of its `members`, and `/teams/{team}/members/{user}` still binds any member. -->
Laravel은 두 모델 사이의 관계를 통해 게시물을 찾습니다. 먼저 자식 매개변수의 복수형을 이름으로 사용하는 부모의 [relationship](model-relationships.md)을 찾습니다. 예를 들어 `{post}`의 경우 `User::posts`을 찾습니다. 이 관계는 `#[has_one]`, `#[has_many]`, `#[belongs_to_many]` 또는 [through relationship](model-relationships.md#has-many-through)일 수 있습니다. `scope_bindings`을 사용하면 `/teams/{team}/members/{user}`은 조인 테이블을 통해 해당 팀의 구성원만 바인딩하고, `/projects/{project}/deployments/{deployment}`은 해당 프로젝트의 환경 중 하나에 속한 배포만 바인딩합니다. 부모에 해당 이름의 관계가 없으면 Laravel은 자식에서 부모로 향하는 `#[belongs_to]` 관계 또는 두 모델 사이의 유일한 관계를 사용합니다. `latest_order`처럼 [one of many](model-relationships.md#has-one-of-many) 행을 선택하는 관계는 바인딩의 범위를 제한하는 데 사용되지 않습니다. [filtered relationship](model-relationships.md#filtered-relationships)에는 필터링되지 않은 관계의 행 중 일부가 포함되므로, 팀의 `admins`은 해당 팀의 `members`을 방해하지 않으며 `/teams/{team}/members/{user}`은 여전히 모든 구성원을 바인딩할 수 있습니다.

<!-- The parent is the parameter before the child, and its parameter names its model, as `{user}` names a `User`. A parameter such as `{author}` names the model of the child's relationship with that name, so this route finds the post among its author's posts when `Post` has an `author` relationship: -->
부모는 자식 앞에 오는 매개변수이며, `{user}`가 `User`을 가리키듯 부모 매개변수는 해당 모델을 가리킵니다. `{author}`와 같은 매개변수는 자식의 관계 중 같은 이름을 가진 관계의 모델을 가리키므로, `Post`에 `author` 관계가 있으면 이 라우트는 작성자의 게시물 중에서 해당 게시물을 찾습니다:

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
핸들러는 `post: Post`를 받고, `request.model::<User>("author").await?`로 작성자를 찾습니다.

<!-- When two models have more than one relationship and none is named after the parameters, the request fails with a 500 that lists them, so name one of them after the parameters. When no relationship connects the two models, the child binds without a scope. -->
두 모델 사이에 관계가 둘 이상이고 매개변수의 이름과 일치하는 관계가 없으면, 요청은 해당 관계들을 나열하는 500 오류로 실패하므로 관계 중 하나의 이름을 매개변수 이름과 일치시키세요. 두 모델을 연결하는 관계가 없으면 자식은 범위 제한 없이 바인딩됩니다.

<!-- To bind a child with a custom key on its own, call `without_scoped_bindings` on the route, or on a group before `group`. The route then finds any post with that slug: -->
사용자 지정 키로 자식을 독립적으로 바인딩하려면 라우트에서 `without_scoped_bindings`를 호출하거나, 그룹에서 `group` 전에 호출하세요. 그러면 라우트는 해당 슬러그를 가진 게시물을 범위 제한 없이 찾습니다:

```rust
route.get("/users/{user}/blog/{post:slug}", blog::show).without_scoped_bindings();
```

<!-- A route's own call wins over its group's, so one route in a `scope_bindings` group can call `without_scoped_bindings`, and the other way around. -->
라우트 자체의 호출이 그룹의 호출보다 우선하므로, `scope_bindings` 그룹에 속한 라우트 하나에서 `without_scoped_bindings`를 호출할 수 있으며, 그 반대도 가능합니다.

<a name="hooks"></a>
<!-- ## Hooks -->
## Hooks

<!-- Some rules apply to every write of a model, wherever the write comes from, such as a slug that always follows the article's title, or a locked article that nobody may change. Hooks run inside a model's own writes, before the row changes. A hook may change what's written, or return an error to stop the write, and the caller gets the error. Declare the model `#[model(hooks)]` and implement `Hooks`. Every method has a default that does nothing, so implement only the ones you need: -->
항상 기사의 제목을 따르는 슬러그나 아무도 변경할 수 없는 잠긴 기사와 같은 일부 규칙은 쓰기가 어디서 시작되든 모델의 모든 쓰기에 적용됩니다. 훅은 모델 자체의 쓰기 작업 내부에서 행이 변경되기 전에 실행됩니다. 훅은 기록할 내용을 변경하거나 오류를 반환하여 쓰기를 중단할 수 있으며, 호출자는 그 오류를 받습니다. 모델을 `#[model(hooks)]`로 선언하고 `Hooks`를 구현하세요. 모든 메서드에는 아무 작업도 하지 않는 기본 구현이 있으므로 필요한 메서드만 구현하면 됩니다:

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
| 훅 | 받는 값 | 실행 시점 |
| --- | --- | --- |
| `creating` | 삽입할 열의 `Draft` | 삽입 전 |
| `updating` | 변경 사항이 반영된 모델과 `Changes` | 업데이트 전. 업데이트 시 훅이 모델에 적용한 변경 사항도 저장됩니다 |
| `deleting` | 모델 | 삭제 전 |

<!-- The slug needs both hooks. `creating` sets it from the new row's title, and `updating` sets it again when the title changes. `creating` receives a `Draft` instead of the model, because there's no model until the row is inserted. `draft.get(column)` returns the value the insert gives a column, or `None`, and `draft.set(column, value)` changes it. -->
슬러그에는 두 훅이 모두 필요합니다. `creating`은 새 행의 제목을 바탕으로 슬러그를 설정하고, `updating`은 제목이 변경될 때 슬러그를 다시 설정합니다. 행이 삽입되기 전에는 모델이 없으므로, `creating`은 모델 대신 `Draft`를 받습니다. `draft.get(column)`는 삽입 시 컬럼에 지정되는 값 또는 `None`를 반환하고, `draft.set(column, value)`은 그 값을 변경합니다.

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- After each write of one model, Laravel dispatches an [event](events.md): `Created<Post>`, `Updated<Post>`, or `Deleted<Post>`, from `laravel::model`. Listen for them to react to a write without changing the code that makes it, such as to send a welcome email when a user signs up: -->
Laravel은 모델 하나에 대한 각 쓰기 작업 후에 `laravel::model`의 [event](events.md)인 `Created<Post>`, `Updated<Post>` 또는 `Deleted<Post>`을 디스패치합니다. 이 이벤트를 수신하면 쓰기를 수행하는 코드를 변경하지 않고도 쓰기에 반응할 수 있습니다. 예를 들어 사용자가 가입할 때 환영 이메일을 보낼 수 있습니다:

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
각 이벤트에는 `model` 필드가 있습니다. `Created`는 데이터베이스에 저장된 그대로의 행을 담고, `Deleted`는 행이 삭제된 모델을 담습니다. [transaction](database.md#transactions) 내에서는 리스너가 쓰기 작업을 감싸는 트랜잭션이 커밋될 때까지 기다리며, 롤백 후에는 실행되지 않으므로 존재하지 않는 사용자에게 이메일이 발송되는 일이 없습니다. [`#[listener(at_dispatch)]`](events.md#running-listeners-in-the-transaction)로 표시된 리스너는 대신 쓰기 작업 중에 실행되므로, 해당 리스너의 쓰기 작업도 트랜잭션과 함께 롤백됩니다.

<!-- `Updated` also has `changes`, the columns whose values changed: -->
`Updated`에는 값이 변경된 컬럼을 담는 `changes`도 있습니다:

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
`changes.new(column)`는 새 값을 반환합니다. `changes`를 순회하면 변경된 각 컬럼의 `column` 이름과 `old` 및 `new` 값을 얻을 수 있어 감사 로그에 적합합니다.

<!-- To send the email from a worker instead, mark the listener [`#[listener(queued)]`](events.md#queued-listeners). The queue stores the model's key. The worker reads the row again before the listener runs. In a queued listener, `changes` has the names of the changed columns but not their values, so call `changes.has(column)` or `changes.columns()`. A queued listener can't take `Deleted`, because its row is gone. [Jobs](queues.md#models-in-jobs) may hold models the same way. -->
대신 워커에서 이메일을 보내려면 리스너를 [`#[listener(queued)]`](events.md#queued-listeners)로 표시하세요. 큐는 모델의 키를 저장합니다. 워커는 리스너가 실행되기 전에 행을 다시 읽습니다. 큐에 등록된 리스너에서 `changes`에는 변경된 컬럼의 이름만 있고 값은 없으므로, `changes.has(column)` 또는 `changes.columns()`를 호출하세요. 큐에 등록된 리스너는 행이 이미 삭제되었기 때문에 `Deleted`를 받을 수 없습니다. [Jobs](queues.md#models-in-jobs)도 같은 방식으로 모델을 담을 수 있습니다.

<a name="muting-events"></a>
<!-- ### Muting events -->
### Muting events

<!-- To write without dispatching events, such as in a seeder that shouldn't send email, call `quietly` on a create or an update, or call `delete_quietly`: -->
이메일을 보내면 안 되는 시더에서처럼 이벤트를 디스패치하지 않고 쓰기 작업을 수행하려면, 생성 또는 업데이트 작업에 `quietly`를 호출하거나 `delete_quietly`을 호출하세요:

```rust
create!(Post { title: "Hello", user: &user }).quietly().await?;
update!(post { views += 1 }).quietly().await?;
post.delete_quietly().await?;
```

<!-- `model::without_events` mutes every model event in a block of work. Hooks still run, so a slug that `creating` sets is still written: -->
`model::without_events`는 작업 블록 내의 모든 모델 이벤트를 억제합니다. 훅은 계속 실행되므로 `creating`이 설정하는 슬러그는 여전히 기록됩니다:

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
훅과 이벤트는 단일 모델에 대한 쓰기 작업에서 실행됩니다. 쿼리 쓰기 작업, `insert` 및 `upsert`은 행을 모델로 읽지 않고 변경하므로 훅과 이벤트 모두 실행하지 않습니다:

<!--
| Write | Hooks | Event |
| --- | --- | --- |
| `create!`, `create`, lists, related models, and creates through a relationship | `creating` for each row | `Created` for each row |
| `first_or_create` and `update_or_create` | `creating` when they insert, `updating` when they update | `Created` when they insert, `Updated` when they change a row |
| `update!`, `update`, `increment`, and `decrement` | `updating` | `Updated` |
| `delete` and `destroy` | `deleting` | `Deleted` for each model |
| `insert`, `upsert`, `update_values`, and `update!`, `update`, and `delete` on a query | None | None |
-->
| 쓰기 | 훅 | 이벤트 |
| --- | --- | --- |
| `create!`, `create`, 목록, 관련 모델 및 관계를 통한 생성 | 각 행에 대해 `creating` | 각 행에 대해 `Created` |
| `first_or_create` 및 `update_or_create` | 삽입 시 `creating`, 업데이트 시 `updating` | 삽입 시 `Created`, 행 변경 시 `Updated` |
| `update!`, `update`, `increment` 및 `decrement` | `updating` | `Updated` |
| `delete` 및 `destroy` | `deleting` | 각 모델에 대해 `Deleted` |
| 쿼리에서 `insert`, `upsert`, `update_values` 및 `update!`, `update` 및 `delete` | 없음 | 없음 |

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In a test, create the rows you need with [factories](factories.md), make your request, then check the database with the [database assertions](testing.md#testing-the-database). Use [`refresh_database`](testing.md#refreshing-the-database) so each test starts from your migrations and its rows disappear when it ends: -->
테스트에서는 [factories](factories.md)로 필요한 행을 생성하고 요청을 보낸 다음, [database assertions](testing.md#testing-the-database)로 데이터베이스를 확인하세요. 각 테스트가 마이그레이션을 기반으로 시작하고 종료 시 해당 행이 사라지도록 [`refresh_database`](testing.md#refreshing-the-database)를 사용하세요:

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
자동 증가 키는 테스트가 바뀌어도 계속 증가하므로, `1` 같은 고정된 키 대신 위와 같이 생성한 행의 키를 검증하세요.
