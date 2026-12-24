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
Laravel은 타입이 있는 Rust 구조체로 데이터베이스를 다룰 수 있는 객체 관계 매퍼(ORM)를 기본 제공합니다. 각 데이터베이스 테이블에는 대응하는 모델이 있으며, 이 모델로 레코드를 조회, 삽입, 수정, 삭제하면서 컴파일 시점에 컬럼 이름, 연관관계, 타입을 검사할 수 있습니다.

<!-- A model is a Rust struct annotated with `#[model]`, where each field maps to a column and each instance represents a row. Models build on the same [query builder](queries.md) used for raw tables, and use the `create!` and `update!` macros to write changes safely. -->
모델은 `#[model]`이 지정된 Rust 구조체입니다. 각 필드는 컬럼에 매핑되고 각 인스턴스는 행을 나타냅니다. 모델은 일반 테이블에 사용하는 것과 동일한 [query builder](queries.md)를 기반으로 하며, `create!`와 `update!` 매크로로 변경 사항을 안전하게 기록합니다.

<!-- Before getting started, [configure a database connection](database.md#configuration) and create the model's table with a [migration](migrations.md). Models live in `src/models/`, one file per model, alongside the included `User` model: -->
시작하기 전에 데이터베이스 연결을 설정하고([configure a database connection](database.md#configuration)), [migration](migrations.md)으로 모델의 테이블을 만드세요. 모델은 기본 제공되는 `User` 모델과 함께 `src/models/`에 모델별 파일 하나씩 저장합니다.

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
`#[default]`는 데이터베이스 기본값이 있는 열(예: `votes` 및 `views`)을 표시하며, 이를 통해 `create!`에서 해당 필드를 생략하고 데이터베이스가 할당한 값을 반환받을 수 있습니다. `user` 필드는 데이터베이스 열이 아니라 게시물을 작성한 사용자와의 [relationship](model-relationships.md#belongs-to)를 정의합니다.

<!-- You can query a model directly from a route handler: -->
라우트 핸들러에서 직접 모델을 쿼리할 수 있습니다:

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
`Post::votes`와 `Post::published_at`은 [typed columns](#filtering-with-typed-columns)입니다. 각 컬럼에 Rust 타입 정보가 있으므로 `Post::votes`를 문자열과 비교하면 런타임이 아닌 컴파일 시점에 실패합니다.

<a name="declaring-models"></a>
<!-- ## Declaring models -->
## Declaring models

<!-- Apply `#[model]` to a struct with named [fields](#defining-fields). Each field's Rust type determines how its column is read and written, and nullable columns are wrapped in `Option<T>`. -->
이름이 있는 [fields](#defining-fields)를 가진 구조체에 `#[model]`을 적용하세요. 각 필드의 Rust 타입이 컬럼을 읽고 쓰는 방법을 결정하며, nullable 컬럼은 `Option<T>`로 감쌉니다.

<!-- The `#[model]` macro derives `Clone`, `Debug`, and `Serialize` automatically, so you do not need to derive them yourself. To control which fields appear in JSON and Inertia responses, check out [Serializing models](#serializing-models). -->
`#[model]` 매크로는 `Clone`, `Debug`, `Serialize`를 자동으로 derive하므로 직접 derive할 필요가 없습니다. JSON과 Inertia 응답에 포함되는 필드를 제어하려면 [Serializing models](#serializing-models)를 참고하세요.

<a name="table-and-column-names"></a>
<!-- ### Table and column names -->
### Table and column names

<!-- Laravel infers table, primary key, and column names by convention, so most models require no overrides: -->
Laravel은 규칙에 따라 테이블, 기본 키, 컬럼 이름을 추론하므로 대부분의 모델은 재정의가 필요하지 않습니다.

<!--
| Convention | Rule | Override |
| --- | --- | --- |
| Connection | The default connection | `#[model(connection = "directory")]` |
| Table | The struct's name in snake case, made plural: `BlogPost` is `blog_posts`, and `Category` is `categories` | `#[model(table = "people")]` |
| Key | The `id` field | `#[key]` on another field |
| Column | The field's name | `#[column("is_admin")]` on the field |
| Route key | The key | `#[model(route_key = "slug")]` |
-->
| 규약 | 규칙 | 재정의 |
| --- | --- | --- |
| 연결 | 기본 연결 | `#[model(connection = "directory")]` |
| 테이블 | 구조체 이름을 스네이크 케이스로 변환한 뒤 복수형으로 만듦: `BlogPost`는 `blog_posts`, `Category`는 `categories` | `#[model(table = "people")]` |
| 키 | `id` 필드 | 다른 필드에 `#[key]` 지정 |
| 열 | 필드 이름 | 필드에 `#[column("is_admin")]` 지정 |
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

<!-- `#[model]` generates associated functions and methods such as `query`, `find`, `create`, `update`, and `delete`, so a struct field cannot reuse those names. If a table has a column named `query`, name the Rust field something else and annotate it with `#[column("query")]`. -->
`#[model]`은 `query`, `find`, `create`, `update`, `delete` 같은 연관 함수와 메서드를 생성하므로 구조체 필드는 이 이름을 재사용할 수 없습니다. 테이블에 `query`라는 컬럼이 있다면 Rust 필드에 다른 이름을 지정하고 `#[column("query")]`를 붙이세요.

<a name="primary-keys"></a>
<!-- ### Primary keys -->
### Primary keys

<!-- Laravel determines how new primary keys are generated from the key field's type. Most tables use an auto-incrementing `i64` key assigned by the database: -->
Laravel은 키 필드의 타입에 따라 새 기본 키를 생성하는 방식을 결정합니다. 대부분의 테이블은 데이터베이스에서 할당하는 자동 증가 `i64` 키를 사용합니다:

<!--
| Key type | New keys |
| --- | --- |
| `i64`, `i32`, and the other integer types | Assigned by the database, like the auto-incrementing column created by `table.id()` |
| `Uuid` | `create` generates a time-ordered version 7 UUID |
| `Ulid` | `create` generates a ULID |
| `String` | Must be provided explicitly when creating the model |
-->
| 키 타입 | 새 키 |
| --- | --- |
| `i64`, `i32` 및 기타 정수 타입 | `table.id()`로 생성된 자동 증가 열처럼 데이터베이스에서 할당 |
| `Uuid` | `create`이(가) 시간순으로 정렬되는 버전 7 UUID를 생성함 |
| `Ulid` | `create`가 ULID를 생성함 |
| `String` | 모델을 생성할 때 명시적으로 제공해야 함 |

<a name="defining-fields"></a>
<!-- ### Defining fields -->
### Defining fields

<!-- Each field on a model struct corresponds to a column in its database table. Wrap nullable columns in `Option<T>`, and annotate columns that have a database default value with `#[default]` so you can omit them when creating records. -->
모델 구조체의 각 필드는 데이터베이스 테이블의 컬럼에 대응합니다. nullable 컬럼은 `Option<T>`로 감싸고, 데이터베이스 기본값이 있는 컬럼에는 `#[default]`를 지정하여 레코드 생성 시 생략할 수 있게 하세요.

<!-- For example, an `Invoice` model might combine numbers, exact decimals, calendar dates, IP addresses, and timestamps: -->
예를 들어 `Invoice` 모델은 숫자, 정확한 십진수, 달력 날짜, IP 주소, 타임스탬프를 함께 사용할 수 있습니다.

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
Laravel은 다음 필드 타입을 기본 지원합니다. nullable 컬럼에는 어떤 타입이든 `Option<T>`로 감쌀 수 있습니다.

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
| Rust 타입 | 가져오기 | 열 종류 |
| --- | --- | --- |
| `i8`, `i16`, `i32`, `i64` | 프렐루드 | 부호 있는 정수 |
| `u8`, `u16`, `u32`, `u64`, `usize` | 프렐루드 | 부호 없는 정수 |
| `f32`, `f64` | 프렐루드 | 부동소수점 숫자 |
| `Decimal` | `laravel::numeric::Decimal` | 정확한 [decimals](database.md#decimals) (금액, 비율) |
| `bool` | 프렐루드 | 불리언 |
| `String` | 프렐루드 | 텍스트 / `VARCHAR` |
| `Vec<u8>` | 프렐루드 | 바이너리 / `BLOB` / `BYTEA` |
| `Timestamp` | `laravel::time::Timestamp` | 타임스탬프 (`TIMESTAMPTZ` / `TIMESTAMP`) |
| `civil::Date`, `civil::Time`, `civil::DateTime` | `laravel::time::civil` | 달력 날짜, 시간 및 날짜와 시간 |
| `Uuid`, `Ulid` | `laravel::str` | UUID 및 ULID |
| `IpAddr`, `Ipv4Addr`, `Ipv6Addr` | `std::net` | IP 주소 |
| `Json<T>`, `serde_json::Value`, `#[derive(db::Json)]` | `laravel::db` | [JSON columns](#json-columns) |
| `#[derive(Enum)]` | 프렐루드 | [Enum columns](#enum-columns) |
| `Vector` | `laravel::db::Vector` | 벡터 임베딩 (`pgvector` / MariaDB) |
| `Encrypted<T>` | `laravel::crypt::Encrypted` | [Encrypted columns](encryption.md#encrypting-model-columns) |
| `PasswordHash` | `laravel::hash::PasswordHash` | 해시된 비밀번호 |
| `RememberToken` | `laravel::auth::RememberToken` | 인증 상태 기억 토큰 |

<a name="timestamps"></a>
<!-- ### Timestamps -->
### Timestamps

<!-- If your model defines `created_at` and `updated_at` fields (as `Timestamp` or `Option<Timestamp>` to match [`table.timestamps()`](schema.md#column-types)), Laravel populates both automatically on `create!` and refreshes `updated_at` on every update. If you explicitly pass a timestamp during a create or update, Laravel preserves your value, which is useful when importing historical records. Laravel truncates model timestamps to the connection's [time precision](database.md#time-precision) so they match what the database stores. -->
모델에 `created_at`과 `updated_at` 필드를 정의하면([`table.timestamps()`](schema.md#column-types)에 맞춰 `Timestamp` 또는 `Option<Timestamp>`로), Laravel은 `create!`에서 두 값을 자동으로 채우고 업데이트할 때마다 `updated_at`을 갱신합니다. 생성하거나 업데이트할 때 타임스탬프를 명시적으로 전달하면 Laravel은 해당 값을 보존하므로 과거 레코드를 가져올 때 유용합니다. Laravel은 모델의 타임스탬프를 연결의 [time precision](database.md#time-precision)에 맞춰 잘라내어 데이터베이스에 저장되는 값과 일치시킵니다.

<!-- Model query methods (`update`, `increment`, and `decrement`) also maintain `updated_at`. Bulk `insert` calls and raw [`db::table`](queries.md) queries do not set timestamps automatically, so supply them explicitly when needed. -->
모델 쿼리 메서드(`update`, `increment`, `decrement`)도 `updated_at`을 관리합니다. 대량 `insert` 호출과 원시 [`db::table`](queries.md) 쿼리는 타임스탬프를 자동으로 설정하지 않으므로 필요할 때 명시적으로 제공하세요.

<a name="enum-columns"></a>
<!-- ### Enum columns -->
### Enum columns

<!-- To store a Rust enum in a text column, derive `Enum` alongside `Clone`, `Debug`, `Serialize`, and `Deserialize`. Laravel stores each variant using its Serde name (`"pro"` with `#[serde(rename_all = "snake_case")]`): -->
Rust 열거형을 텍스트 컬럼에 저장하려면 `Clone`, `Debug`, `Serialize`, `Deserialize`와 함께 `Enum`를 derive하세요. Laravel은 각 배리언트를 Serde 이름으로 저장합니다(`#[serde(rename_all = "snake_case")]`를 사용한 `"pro"`):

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
열거형 컬럼은 `Customer::plan.eq(Plan::Pro)` 및 `update!(customer { plan: Plan::Pro })` 같은 타입 지정 쿼리와 쓰기 작업에서 사용할 수 있습니다. 배리언트가 데이터를 포함하는 열거형을 저장하려면 [`db::Json`](#json-columns)를 derive하고 대신 JSON 컬럼에 저장하세요.

<a name="json-columns"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- When a column stores structured JSON data, such as user preferences or integration settings, define a Rust struct for the shape and derive `db::Json` alongside `Clone`, `Debug`, `Serialize`, and `Deserialize`. Back the column with `table.json(..)` or `table.jsonb(..)` in your migration: -->
사용자 환경 설정이나 연동 설정 같은 구조화된 JSON 데이터를 컬럼에 저장할 때는 데이터 형태에 맞는 Rust 구조체를 정의하고 `Clone`, `Debug`, `Serialize`, `Deserialize`와 함께 `db::Json`을 derive하세요. 마이그레이션에서는 `table.json(..)` 또는 `table.jsonb(..)`로 컬럼을 만드세요.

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
전용 구조체가 필요하지 않다면 필드에 `Json<Vec<T>>`, `Json<HashMap<K, V>>` 또는 `serde_json::Value`를 사용할 수도 있습니다. `create!`, `update!` 및 fill 구조체에서 `Json<T>` 컬럼에 일반 `T` 또는 `&T`를 전달할 수 있으므로, `each(..)`로 유효성을 검증한 폼의 `tags: Vec<String>`로 `tags: Json<Vec<String>>` 컬럼을 채울 수 있습니다.

<!-- To fill a JSON column from a form, mark its struct `#[laravel::input]` instead of deriving `Deserialize`. Each field can then have its own [validation rules](validation.md#nested-objects): -->
폼의 데이터로 JSON 컬럼을 채우려면 해당 구조체에 `Deserialize`를 derive하는 대신 `#[laravel::input]`를 지정하세요. 그러면 각 필드에 개별적으로 [validation rules](validation.md#nested-objects)를 지정할 수 있습니다:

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
`db::Json` 필드가 있는 모델을 생성할 때는 변수를 전달하거나 `create!` 안에서 인라인 구조체 리터럴을 괄호로 감싸서 중첩된 [related model](#creating-related-models-together)로 파싱되지 않도록 하세요:

```rust
use laravel::model::create;

let preferences = Preferences {
    theme: "light".into(),
    notifications: true,
};

let mut user = create!(User { email: "taylor@laravel.com", preferences }).await?;
```

<!-- To replace the whole JSON value, pass the updated struct to `update!`: -->
JSON 값 전체를 교체하려면 변경한 구조체를 `update!`에 전달하세요.

```rust
use laravel::model::update;

let mut preferences = user.preferences.clone();
preferences.theme = "dark".into();

update!(user { preferences }).await?;
```

<!-- To update a single nested key in place without replacing the entire JSON document, call `update_values` with `db::values!` and arrow notation (`column->key`). Calling `update_values` on a model writes the change in SQL and reloads the model in place, while calling it on a query updates all matching rows in a single statement: -->
JSON 문서 전체를 교체하지 않고 중첩 키 하나를 그 자리에서 업데이트하려면 `db::values!`와 화살표 표기(`column->key`)를 사용해 `update_values`를 호출하세요. 모델에서 `update_values`를 호출하면 SQL로 변경 사항을 기록하고 해당 모델을 제자리에서 다시 불러옵니다. 쿼리에서 호출하면 일치하는 모든 행을 하나의 명령문으로 업데이트합니다.

```rust
use laravel::db::values;

user.update_values(values! { "preferences->theme": "dark" }).await?;

User::query()
    .filter(User::id.eq(user.id))
    .update_values(values! { "preferences->notifications": false })
    .await?;
```

<!-- You can also filter models by JSON keys directly on the typed column with `path`, separating nested keys with `->` and indexing arrays with `[n]`, or check JSON array membership and length with `json_contains` and `json_length`: -->
타입이 있는 컬럼에서 `path`로 JSON 키를 지정하여 모델을 직접 필터링할 수도 있습니다. 중첩 키는 `->`로 구분하고 배열은 `[n]`으로 인덱싱합니다. `json_contains`와 `json_length`로 JSON 배열에 값이 포함되어 있는지와 길이를 확인할 수도 있습니다.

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
JSON 경로 표현식, `json_contains`, `json_length`의 자세한 내용은 [query builder's JSON columns section](queries.md#json-columns)을 참고하세요.

<a name="values-over-several-columns"></a>
<!-- ### Values over several columns -->
### Values over several columns

<!-- When a value spans multiple columns (like a price with an amount and currency that you want to sum and index separately), derive `db::Embed` on a struct holding those columns and mark the model field `#[embed]`: -->
하나의 값이 여러 컬럼에 걸쳐 있는 경우(예: 금액과 통화로 구성되어 각각 따로 합산하고 인덱스를 생성하려는 가격), 해당 컬럼들을 담는 구조체에 `db::Embed`를 derive하고 모델 필드에 `#[embed]`를 지정하세요:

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
Laravel은 기본적으로 각 임베디드 컬럼에 모델의 필드 이름을 접두사로 붙입니다. 따라서 `total`은 `total_amount`와 `total_currency`에, `refunded`는 `refunded_amount`와 `refunded_currency`에 매핑됩니다. 접두사 없이 임베디드 구조체의 필드 이름을 사용하려면 `#[embed(prefix = "")]`를 지정하세요. 임베디드 구조체는 `db::Embed`와 함께 `Clone`, `Debug`, `Serialize`, `Deserialize`를 derive해야 하며, 각 필드는 유효한 컬럼 타입이어야 합니다.

<!-- Passing a single `Money` value populates all of its underlying columns across `create!`, `update!`, [fill structs](#fill-structs), and query updates. Wrap a struct literal in parentheses inside `create!` so it is not parsed as a nested related model: -->
`Money` 값 하나를 전달하면 `create!`, `update!`, [fill structs](#fill-structs), 쿼리 업데이트에서 해당 값을 구성하는 모든 컬럼을 채웁니다. `create!` 안에서 구조체 리터럴을 괄호로 감싸 중첩된 관련 모델로 해석되지 않게 하세요.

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
`Order::total`은 임베디드 필드마다 타입이 있는 컬럼을 제공하므로 개별 하위 컬럼을 필터링하거나 pluck할 수 있고, `eq`와 `ne`로 임베디드 값 전체를 한 번에 비교할 수도 있습니다.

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
업데이트는 실제로 변경된 하위 컬럼만 기록하며, JSON 직렬화는 해당 필드를 중첩 객체(`"total": { "amount": 1500, "currency": "USD" }`)로 표현합니다.

<a name="retrieving-models"></a>
<!-- ## Retrieving models -->
## Retrieving models

<!-- Once you have declared a model and migrated its table, you can retrieve all records from the table using `all`: -->
모델을 선언하고 테이블 마이그레이션을 실행한 뒤에는 `all`로 테이블의 모든 레코드를 조회할 수 있습니다.

```rust
use crate::models::Post;

let posts = Post::all().await?;
```

<!-- For filtering, ordering, limits, or [pagination](pagination.md), begin a query with `Post::query()`, which wraps the [query builder](queries.md) for the model's table, and finish it with `get`: -->
필터링, 정렬, 개수 제한, [pagination](pagination.md)을 적용하려면 모델 테이블의 [query builder](queries.md)를 감싸는 `Post::query()`로 쿼리를 시작하고 `get`으로 마무리하세요.

```rust
let posts = Post::query()
    .filter(Post::published_at.is_not_null())
    .order_by(Post::published_at.desc())
    .limit(10)
    .get()
    .await?;
```

<!-- To retrieve a single model by its primary key, call `find`, which returns `Option<Post>`: -->
기본 키로 모델 하나를 조회하려면 `Option<Post>`를 반환하는 `find`를 호출하세요.

```rust
let post: Option<Post> = Post::find(1).await?;
```

<!-- If you'd rather fail with a `404` response when no matching row exists, use `find_or_fail`. It returns a `ModelNotFound` error that Laravel automatically converts into a `404` response (rendering ``No query results for model `Post` with the key `1`.`` for JSON clients or a 404 error page for browsers): -->
일치하는 행이 없을 때 `404` 응답으로 실패하게 하려면 `find_or_fail`을 사용하세요. 이 메서드는 `ModelNotFound` 오류를 반환하며, Laravel은 이를 자동으로 `404` 응답으로 변환합니다. JSON 클라이언트에는 ``No query results for model `Post` with the key `1`.``를, 브라우저에는 404 오류 페이지를 렌더링합니다.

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
이처럼 모델 ID가 라우트 파라미터에서 직접 오는 경우에는 일반적으로 [route model binding](#route-model-binding)이 모델을 불러오고 필요하면 `404`를 자동으로 반환하도록 맡깁니다.

<!-- To retrieve multiple models by their primary keys in a single query, pass a list of keys to `find_many`: -->
한 번의 쿼리로 여러 모델을 기본 키로 조회하려면 키 목록을 `find_many`에 전달하세요.

```rust
let posts = Post::find_many([1, 2, 3]).await?;
```

<!-- To retrieve the first model matching a condition, use `first_where`, or chain `first` or `first_or_fail` onto a query. Like `find_or_fail`, `first_or_fail` responds with a `404` when no row matches: -->
조건에 맞는 첫 모델을 조회하려면 `first_where`를 사용하거나 쿼리에 `first` 또는 `first_or_fail`을 연결하세요. `find_or_fail`처럼 `first_or_fail`도 일치하는 행이 없으면 `404`로 응답합니다.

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
이미 모델 컬렉션이 있고 기본 키가 필요하다면 슬라이스나 `Vec`에서 `keys()`를 호출하여 순서대로 추출하세요.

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
모델 전체를 하이드레이션하지 않고 컬럼 하나의 값만 조회하려면 타입이 있는 컬럼을 `pluck`(`Vec<T>` 반환) 또는 `value`(`Option<T>` 반환)에 전달하세요. 두 메서드 모두 컬럼의 정확한 Rust 타입을 자동으로 추론합니다.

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
> 모델을 하이드레이션하려면 모든 컬럼이 필요하므로 모델 쿼리는 항상 모든 컬럼을 선택하며 `select` 또는 `add_select`를 제공하지 않습니다. 각 게시물의 댓글 수처럼 관련 레코드에서 계산한 값을 포함하려면 [`with_count` and other relationship aggregates](model-relationships.md#counting-related-rows)를 사용하세요. 일부 컬럼만 선택하여 사용자 정의 구조체에 담으려면 대신 [`db::table`](queries.md#retrieving-rows)를 사용하세요.

<a name="filtering-with-typed-columns"></a>
<!-- ### Filtering with typed columns -->
### Filtering with typed columns

<!-- `#[model]` generates a typed column constant for every field on your struct (for example, `Post::title` and `Post::votes`). Each column provides type-checked comparison methods like `eq`, `ne`, `lt`, `gt`, `is_in`, and `is_null`, so comparing a column against the wrong type fails at compile time: -->
`#[model]`는 구조체의 모든 필드에 대해 타입이 지정된 컬럼 상수를 생성합니다(예: `Post::title` 및 `Post::votes`). 각 컬럼은 `eq`, `ne`, `lt`, `gt`, `is_in`, `is_null`과 같이 타입 검사를 수행하는 비교 메서드를 제공하므로, 컬럼을 잘못된 타입의 값과 비교하면 컴파일 시점에 실패합니다:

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
각 비교는 소유한 값, 참조, 같은 타입의 다른 컬럼을 받습니다. `String` 컬럼은 `&str`도 받고 `Option<T>` 컬럼은 `T`도 받습니다. 조건은 `&`, `|`, `!`로 조합하세요.

```rust
let posts = Post::query()
    .filter(Post::title.starts_with("Laravel") & Post::votes.ge(10))
    .filter(Post::updated_at.gt(Post::created_at))
    .order_by(Post::votes.desc())
    .get()
    .await?;
```

<!-- Here are all of the comparison and ordering methods available on typed columns: -->
타입이 지정된 컬럼에서 사용할 수 있는 모든 비교 및 정렬 메서드는 다음과 같습니다:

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
| 메서드 | 컬럼 | SQL |
| --- | --- | --- |
| `eq`, `ne`, `lt`, `le`, `gt`, `ge` | 모든 컬럼 | `=`, `<>`, `<`, `<=`, `>`, `>=` |
| `is_distinct_from(value)` | 모든 컬럼 | PostgreSQL의 `is distinct from`와 같은 null 안전 `<>` |
| `is_in(values)`, `is_not_in(values)` | 모든 컬럼 | `in (...)`, `not in (...)`. 빈 `is_in`는 어떤 행과도 일치하지 않고, 빈 `is_not_in`는 모든 행과 일치하며, [subquery](#comparing-with-subqueries)는 반환하는 행과 일치합니다 |
| `between(low, high)` | 모든 컬럼 | `between ... and ...` |
| `is_null()`, `is_not_null()` | `Option<T>` 컬럼 | `is null`, `is not null` |
| `like(pattern)` | `String` 및 `Option<String>` 컬럼 | `like`. 여기서 `%`와 `_`는 와일드카드입니다 |
| `like_case_sensitive(pattern)` | `String` 및 `Option<String>` 컬럼 | 모든 데이터베이스에서 대소문자를 구분하는 `like` |
| `starts_with`, `ends_with`, `contains` | `String` 및 `Option<String>` 컬럼 | `like`. 텍스트의 `%`와 `_`는 각각 자신과만 일치합니다 |
| `is_past()`, `is_future()` | `Timestamp` 및 `Option<Timestamp>` 컬럼 | [current time](queries.md#dates)을 `<` 또는 `>` |
| `is_today()`, `is_before_today()`, `is_after_today()` | `Timestamp` 및 `Option<Timestamp>` 컬럼 | 컬럼의 날짜와 UTC 기준 오늘 날짜를 `=`, `<` 또는 `>`로 비교 |
| `asc()`, `desc()` | 모든 컬럼 | 정렬 |

<!-- You may also pass typed columns anywhere the query builder expects a column, including `order_by`, `pluck`, and `group_by([Post::user_id])`. -->
`order_by`, `pluck`, `group_by([Post::user_id])` 등 쿼리 빌더가 컬럼을 받는 모든 위치에 타입이 있는 컬럼을 전달할 수도 있습니다.

<!-- When you need a SQL condition that typed columns do not model, combine them with `db::raw!`: -->
타입이 있는 컬럼으로 표현할 수 없는 SQL 조건이 필요하면 `db::raw!`와 조합하세요.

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
모델 쿼리는 `count`, `exists`, `sum`, `avg`, `min`, `max` 등 [`db::table`](queries.md#aggregates)과 같은 집계 메서드를 지원합니다.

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
비교할 값이 다른 테이블에 있거나 여러 행을 집계해야 얻을 수 있는 경우가 있습니다. 예를 들어 추천 게시물에 댓글을 단 사람이 작성한 게시물이나 사이트 평균보다 많은 표를 받은 게시물을 나열할 수 있습니다. 이러한 값을 먼저 불러오는 대신 모델 쿼리에서 `select_column`을 호출하여 컬럼 하나 또는 집계 표현식 하나로 좁히고, 이를 `is_in`이나 비교 메서드에 전달하세요. 그러면 데이터베이스가 서브쿼리로 실행합니다.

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
어떤 타입이 있는 컬럼이든, 컬럼 집계(`count`, `count_distinct`, `sum`, `avg`, `min`, `max`) 또는 컬럼 하나를 선택하는 `db::table` 쿼리든 전달할 수 있습니다.

<a name="paginating-results"></a>
<!-- ### Paginating results -->
### Paginating results

<!-- When displaying a long list of models, call `paginate` on a model query to return a single page of records along with page links and totals: -->
긴 모델 목록을 표시할 때는 모델 쿼리에서 `paginate`를 호출하여 페이지 링크와 전체 개수를 포함한 한 페이지의 레코드를 반환받으세요.

```rust
let posts = Post::query()
    .filter(Post::published_at.is_not_null())
    .order_by(Post::published_at.desc())
    .paginate(15)
    .await?;
```

<!-- You may also call `simple_paginate` for previous/next pagination without a total count query, or `cursor_paginate` for cursor-based pagination on large datasets. To learn more about rendering pagination links, infinite scroll, and customizing page URLs, check out the [pagination guide](pagination.md). -->
전체 개수를 세는 쿼리 없이 이전/다음 페이지를 제공하려면 `simple_paginate`를, 대규모 데이터셋에서 커서 기반 페이지네이션을 사용하려면 `cursor_paginate`를 호출할 수도 있습니다. 페이지네이션 링크 렌더링, 무한 스크롤, 페이지 URL 사용자 정의에 관한 자세한 내용은 [pagination guide](pagination.md)를 참고하세요.

<a name="scopes"></a>
<!-- ### Scopes -->
### Scopes

<!-- If you find yourself reusing the same filter across queries, like popular or published posts, you can define a scope as an associated function on your model returning `db::Condition`, then pass it to `filter`: -->
인기 게시물이나 게시된 게시물처럼 여러 쿼리에서 같은 필터를 재사용한다면, 모델에 `db::Condition`을 반환하는 연관 함수로 스코프를 정의한 다음 `filter`에 전달할 수 있습니다:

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
`#[model]`은 모든 필드에 대해 타입이 지정된 컬럼 상수를 정의하므로, 스코프에는 컬럼 필드와 다른 이름을 지정하세요(`published_at` 대신 `is_published`).

<!-- Scopes may also accept parameters, such as filtering posts by a specific author: -->
스코프는 특정 작성자의 게시물을 필터링하는 경우처럼 매개변수를 받을 수도 있습니다:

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
재사용할 스코프가 필터 외에 정렬, 개수 제한, 즉시 로딩을 적용해야 한다면 `Builder<Self>`를 받아 반환하고, `scope`로 쿼리에 연결하세요.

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
콘솔 명령어나 백그라운드 잡이 수만 개의 모델을 처리해야 할 때는 한꺼번에 메모리에 불러오는 것이 실용적이지 않습니다. `chunk_by_id`로 모델을 페이지 단위로 스트리밍하세요. 기본 키로 페이지를 나누므로 루프에서 행을 업데이트하거나 삭제해도 안전합니다.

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
`lazy_by_id`는 같은 페이지 단위 결과를 모델 하나씩 반환하고, `chunk`는 쿼리의 `order_by` 절로 페이지를 나눕니다. 기본 키를 큰 값부터 작은 값까지 순회하려면 `chunk_by_id_desc` 또는 `lazy_by_id_desc`를 사용하세요. 이 청크 메서드들은 모두 각 페이지에서 `with`로 요청한 [relationships](model-relationships.md#eager-loading)를 즉시 로딩합니다. 반면 `cursor`는 하나의 쿼리로 개별 행을 스트리밍하므로 연관관계를 즉시 로딩할 수 없습니다.

<a name="ordering-results"></a>
<!-- ### Ordering results -->
### Ordering results

<!-- To sort model queries, pass a typed column to `order_by` (ascending by default, or call `.desc()` for descending order). Chaining multiple `order_by` calls adds tie-breakers in order: -->
모델 쿼리를 정렬하려면 `order_by`에 타입이 있는 컬럼을 전달하세요. 기본은 오름차순이며 내림차순은 `.desc()`를 호출합니다. 여러 `order_by` 호출을 연결하면 앞선 조건이 같은 경우에 사용할 정렬 기준이 순서대로 추가됩니다.

```rust
let posts = Post::query()
    .order_by(Post::votes.desc())
    .order_by(Post::title)
    .get()
    .await?;
```

<!-- For sorting by a timestamp column, `latest` orders newest first and `oldest` orders oldest first: -->
타임스탬프 컬럼으로 정렬할 때 `latest`는 최신순, `oldest`는 오래된 순으로 정렬합니다.

```rust
let posts = Post::query().latest(Post::created_at).limit(10).get().await?;
```

<!-- Sometimes you need to sort rows in a custom domain order rather than alphabetically or numerically. For example, a support queue should display urgent tickets before high-priority tickets, even though `"urgent"` sorts after `"high"` alphabetically: -->
행을 알파벳순이나 숫자순이 아니라 도메인 고유의 순서로 정렬해야 할 때가 있습니다. 예를 들어 지원 큐에서는 `"urgent"`가 알파벳순으로 `"high"` 뒤에 오더라도 긴급 티켓을 우선순위가 높은 티켓보다 먼저 표시해야 합니다.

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
`in_order_of`를 사용하면 목록에서 컬럼 값이 차지하는 위치에 따라 행을 정렬합니다. 목록에 없는 값을 가진 행은 마지막에 표시됩니다.

```rust
use crate::models::{Priority, Ticket};

let tickets = Ticket::query()
    .in_order_of(Ticket::priority, [Priority::Urgent, Priority::High])
    .order_by(Ticket::created_at)
    .get()
    .await?;
```

<!-- This query returns urgent tickets first, followed by high-priority tickets, and then low and medium tickets together (ordered oldest first within each group). Because `in_order_of` is type-checked against the column, `[Priority::Urgent]` compiles while `["urgent"]` does not. -->
이 쿼리는 긴급 티켓, 우선순위가 높은 티켓, 우선순위가 낮거나 중간인 티켓을 함께 묶은 순서로 반환하며, 각 그룹 안에서는 오래된 순으로 정렬합니다. `in_order_of`는 컬럼에 대해 타입 검사를 수행하므로 `[Priority::Urgent]`는 컴파일되지만 `["urgent"]`는 컴파일되지 않습니다.

<a name="comparing-models"></a>
<!-- ### Comparing models -->
### Comparing models

<!-- To check whether two model instances represent the same database record (for example, whether a comment's author also wrote the post), call `is` or `is_not`. Loaded `#[belongs_to]` and `#[has_one]` relationships support both methods directly: -->
두 모델 인스턴스가 같은 데이터베이스 레코드를 나타내는지 확인하려면(예를 들어 댓글 작성자가 게시물도 작성했는지 확인하려면), `is` 또는 `is_not`을 호출하세요. 로드된 `#[belongs_to]` 및 `#[has_one]` 관계는 두 메서드를 모두 직접 지원합니다:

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
`is`는 모델의 기본 키와 데이터베이스 연결만 비교합니다. 따라서 `archive` 연결에서 불러온 사용자는 기본 연결에서 같은 키를 가진 사용자와 같다고 간주하지 않습니다. 다른 컬럼이 업데이트된 모델은 원래 레코드와 여전히 일치합니다. 테스트 등에서 모든 필드의 값을 비교하려면 `PartialEq`를 derive하고 `==`를 사용하세요. `#[belongs_to]` 연관관계가 로딩되지 않았다면 외래 키를 직접 비교하세요(`post.user_id == user.id`).

<a name="route-model-binding"></a>
<!-- ## Route model binding -->
## Route model binding

<!-- Routes that inspect or modify a model typically include its key in the URL, like `/posts/42`. Instead of querying the post manually, declare it as a handler parameter. Laravel resolves the model from the route parameter matching the struct name in snake case: `{post}` for `Post`, or `{blog_post}` for `BlogPost`: -->
모델을 조회하거나 수정하는 라우트는 일반적으로 `/posts/42`처럼 URL에 모델의 키를 포함합니다. 게시물을 수동으로 쿼리하는 대신 핸들러 매개변수로 선언하세요. Laravel은 구조체 이름의 스네이크 케이스 표기와 일치하는 라우트 매개변수에서 모델을 찾아옵니다. `Post`에는 `{post}`, `BlogPost`에는 `{blog_post}`을 사용합니다:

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
Laravel은 매개변수를 모델의 기본 키 또는 설정된 `route_key`과 대조합니다. 레코드가 없거나 값을 파싱할 수 없으면(예: `i64` 키에 대한 `/posts/hello`) 자동으로 `404` 응답을 반환합니다.

<!-- You may also pass a model directly to `route!` and `redirect!` in place of its raw key: -->
키의 원시 값 대신 모델을 `route!` 및 `redirect!`에 직접 전달할 수도 있습니다:

```rust
// "/posts/42", or "/posts/hello-world" with route_key = "slug"
Ok(redirect!(posts::show, &post))
```

<!-- When a route binds two parameters of the same model type, like `/users/{user}/friends/{friend}`, extract one as `user: User` and resolve the other with `request.model::<User>("friend").await?`. -->
라우트가 `/users/{user}/friends/{friend}`처럼 같은 모델 타입의 매개변수 두 개를 바인딩하는 경우, 하나는 `user: User`로 추출하고 다른 하나는 `request.model::<User>("friend").await?`로 찾아오세요.

<a name="customizing-the-key"></a>
<!-- ### Customizing the key -->
### Customizing the key

<!-- Sometimes a single route should resolve a model by a different column. For example, a public blog route might look up posts by `slug` while admin routes continue using the primary key. Specify the column name after a colon in the route parameter while still extracting `post: Post` in the handler: -->
특정 라우트만 다른 컬럼으로 모델을 찾아야 하는 경우가 있습니다. 예를 들어 공개 블로그 라우트는 `slug`로 게시물을 찾고 관리자 라우트는 기본 키를 계속 사용할 수 있습니다. 핸들러에서는 그대로 `post: Post`를 추출하면서, 라우트 파라미터의 콜론 뒤에 컬럼 이름을 지정하세요.

```rust
// src/routes/web.rs
route.get("/blog/{post:slug}", blog::show);
route.get("/admin/posts/{post}", admin::posts::show);
```

<!-- Laravel parses the route segment using that column's Rust type, which must be text, an integer, a UUID, or a ULID. Naming a field that does not exist on the model fails with a `500` error naming the unknown field. -->
Laravel은 해당 컬럼의 Rust 타입으로 라우트 세그먼트를 파싱합니다. 타입은 텍스트, 정수, UUID, ULID 중 하나여야 합니다. 모델에 없는 필드를 지정하면 알 수 없는 필드 이름을 포함한 `500` 오류로 실패합니다.

<!-- URL generation respects each route's parameter syntax automatically, so passing the same `Post` generates the right URL for both routes: -->
URL 생성은 각 라우트의 파라미터 구문을 자동으로 따르므로, 같은 `Post`를 전달해도 두 라우트에 맞는 URL을 생성합니다.

```rust
route!(blog::show, &post)?;         // "http://localhost/blog/hello-world"
route!(admin::posts::show, &post)?; // "http://localhost/admin/posts/42"
```

<!-- If every route should bind a model by the same column, set `route_key` on `#[model]` instead as shown in [Table and column names](#table-and-column-names). -->
모든 라우트에서 같은 컬럼으로 모델을 바인딩해야 한다면 [Table and column names](#table-and-column-names)에서 설명한 대로 `#[model]`에 `route_key`를 설정하세요.

<a name="nested-models"></a>
<!-- ### Nested models -->
### Nested models

<!-- A route can nest one model under another, like `/users/{user}/blog/{post:slug}`. When the child parameter uses a [custom key](#customizing-the-key) like `{post:slug}`, Laravel scopes the post to that user automatically. A request for another user's post returns `404`, allowing two users to each own a post with the slug `hello-world`: -->
라우트는 `/users/{user}/blog/{post:slug}`처럼 한 모델 아래에 다른 모델을 중첩할 수 있습니다. 자식 매개변수가 `{post:slug}` 같은 [custom key](#customizing-the-key)을 사용하면 Laravel은 자동으로 게시물의 범위를 해당 사용자로 제한합니다. 다른 사용자의 게시물을 요청하면 `404`을 반환하므로, 두 사용자가 각각 슬러그가 `hello-world`인 게시물을 소유할 수 있습니다:

```rust
route.get("/users/{user}/blog/{post:slug}", blog::show);

pub async fn show(user: User, post: Post) -> Page {
    inertia::render("Posts/Show", props! { user, post })
}
```

<!-- When the child parameter binds by primary key (`/users/{user}/posts/{post}`), Laravel binds it independently by default. To require that the child belong to the parent, call `scope_bindings` on the route or nested [`resource!`](routing.md#nested-resources): -->
자식 매개변수가 기본 키(`/users/{user}/posts/{post}`)로 바인딩되면 Laravel은 기본적으로 이를 독립적으로 바인딩합니다. 자식이 반드시 부모에 속하도록 하려면 라우트나 중첩된 [`resource!`](routing.md#nested-resources)에서 `scope_bindings`을 호출하세요:

```rust
route.get("/users/{user}/posts/{post}", posts::show).scope_bindings();

resource!(users::posts).scope_bindings();
```

<!-- To enable scoped bindings for an entire group of routes, call `scope_bindings` before `group`: -->
라우트 그룹 전체에 범위가 제한된 바인딩을 적용하려면 `group` 전에 `scope_bindings`를 호출하세요.

```rust
route.scope_bindings().group(|route| {
    route.get("/users/{user}/posts/{post}", posts::show);
    route.get("/teams/{team}/members/{user}", members::show);
});
```

<!-- Laravel resolves the scoped child through a [relationship](model-relationships.md) connecting the two models. First, it looks for a relationship on the parent matching the pluralized child parameter name (`User::posts` for `{post}`), supporting `#[has_one]`, `#[has_many]`, `#[belongs_to_many]`, and [through relationships](model-relationships.md#has-many-through). With `scope_bindings`, `/teams/{team}/members/{user}` matches only members of that team, and `/projects/{project}/deployments/{deployment}` matches only deployments belonging to that project's environments. If the parent has no matching relationship name, Laravel falls back to the child's `#[belongs_to]` relationship pointing to the parent, or to the sole relationship between the two models. [Has-one-of-many](model-relationships.md#has-one-of-many) relationships like `latest_order` are never used to scope bindings, and [filtered relationships](model-relationships.md#filtered-relationships) like `admins` never shadow an unfiltered relationship like `members`. -->
Laravel은 두 모델을 연결하는 [relationship](model-relationships.md)을 통해 범위가 제한된 자식을 찾습니다. 먼저 부모에서 자식 매개변수 이름의 복수형과 일치하는 관계(`{post}`의 경우 `User::posts`)를 찾으며, `#[has_one]`, `#[has_many]`, `#[belongs_to_many]`, [through relationships](model-relationships.md#has-many-through)을 지원합니다. `scope_bindings`을 사용하면 `/teams/{team}/members/{user}`은 해당 팀의 구성원만 일치시키고, `/projects/{project}/deployments/{deployment}`는 해당 프로젝트의 환경에 속한 배포만 일치시킵니다. 부모에 이름이 일치하는 관계가 없으면 Laravel은 자식에서 부모를 가리키는 `#[belongs_to]` 관계 또는 두 모델 사이의 유일한 관계를 대신 사용합니다. `latest_order` 같은 [Has-one-of-many](model-relationships.md#has-one-of-many) 관계는 바인딩 범위를 제한하는 데 절대 사용되지 않으며, `admins` 같은 [filtered relationships](model-relationships.md#filtered-relationships)은 `members` 같은 필터링되지 않은 관계를 절대 가리지 않습니다.

<!-- The parent parameter is the parameter immediately preceding the child, named after its model (`{user}` for `User`). You may also name the parent parameter after a `#[belongs_to]` relationship on the child, such as `{author}` when `Post` declares an `author` relationship: -->
부모 매개변수는 자식 바로 앞에 있는 매개변수이며, 해당 모델의 이름을 따서 지정합니다(`User`의 경우 `{user}`). 자식의 `#[belongs_to]` 관계 이름을 부모 매개변수 이름으로 사용할 수도 있습니다. 예를 들어 `Post`가 `author` 관계를 선언한 경우 `{author}`을 사용할 수 있습니다:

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
이 핸들러에서 `post: Post`을 추출하고 `request.model::<User>("author").await?`로 작성자를 조회합니다. 부모 파라미터 이름이 부모 모델의 파라미터 이름이나 자식의 `#[belongs_to]` 연관관계와 모두 일치하지 않으면 Laravel은 두 모델을 매칭할 수 없으므로 스코프를 적용하지 않고 자식을 바인딩합니다.

<!-- If two bound models share multiple relationships and none matches the parameter names, Laravel responds with a `500` error listing the ambiguous relationships. If the handler binds both models and no relationship exists between them, Laravel also responds with a `500` error instead of binding a record the parent does not own. When the preceding parameter is a plain parameter rather than a bound model, such as `/locales/{locale}/posts/{post}`, the child binds without scoping. -->
바인딩된 두 모델이 여러 연관관계를 공유하고 그중 어느 것도 파라미터 이름과 일치하지 않으면 Laravel은 모호한 연관관계를 나열하는 `500` 오류를 응답합니다. 핸들러가 두 모델을 모두 바인딩하고 두 모델 사이에 연관관계가 없는 경우에도 Laravel은 부모가 소유하지 않은 레코드를 바인딩하는 대신 `500` 오류를 응답합니다. `/locales/{locale}/posts/{post}`처럼 앞에 오는 파라미터가 바인딩된 모델이 아닌 일반 파라미터인 경우에는 자식이 스코프 없이 바인딩됩니다.

<!-- To disable automatic scoping on a route with a custom key, call `without_scoped_bindings` on the route or group: -->
사용자 정의 키를 사용하는 라우트에서 자동 범위 제한을 비활성화하려면 라우트나 그룹에서 `without_scoped_bindings`를 호출하세요.

```rust
route.get("/users/{user}/blog/{post:slug}", blog::show).without_scoped_bindings();
```

<!-- A route-level call overrides its group's setting, so an individual route inside a `scope_bindings` group can opt out with `without_scoped_bindings` and vice versa. -->
라우트 수준의 호출은 그룹 설정을 재정의합니다. 따라서 `scope_bindings` 그룹 안의 개별 라우트는 `without_scoped_bindings`로 범위 제한을 해제할 수 있으며, 반대 설정도 가능합니다.

<a name="creating-models"></a>
<!-- ## Creating models -->
## Creating models

<!-- `create!` inserts a row and returns the stored model populated with its generated key, [timestamps](#timestamps), and database defaults. This handler creates a post for the logged-in user: -->
`create!`는 행을 삽입하고 생성된 키, [timestamps](#timestamps), 데이터베이스 기본값이 채워진 저장 모델을 반환합니다. 다음 핸들러는 로그인한 사용자의 게시물을 만듭니다.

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
각 필드는 같은 이름의 컬럼을 설정하며, 생략된 컬럼에는 `NULL` 또는 데이터베이스 기본값이 들어갑니다. 필드 축약 구문은 표준 Rust 구조체 리터럴과 동일하게 작동합니다. [`#[belongs_to]` relationship](model-relationships.md#belongs-to)은 관련 모델을 받으므로 `user: &user`가 `user_id`를 채웁니다.

<!-- Each field accepts a value of its column's type or a reference to clone from, along with common conversions: `&str` for `String`, `T` for `Option<T>`, `laravel::now()` for `Timestamp`, and a plain-text password or [`Password`](hashing.md#password-fields) for `PasswordHash`, which Laravel hashes with [`hash::make`](hashing.md) before storing. If a value does not match the column, the compiler error lists the accepted types. -->
각 필드는 컬럼 타입의 값이나 복제할 참조를 받으며, 일반적인 변환도 지원합니다. `String`에는 `&str`, `Option<T>`에는 `T`, `Timestamp`에는 `laravel::now()`를 사용할 수 있습니다. `PasswordHash`에는 평문 비밀번호나 [`Password`](hashing.md#password-fields)를 전달할 수 있고 Laravel이 저장 전에 [`hash::make`](hashing.md)로 해싱합니다. 값이 컬럼에 맞지 않으면 컴파일 오류에 허용되는 타입이 나열됩니다.

<a name="fill-structs"></a>
<!-- ### Fill structs -->
### Fill structs

<!-- When creating models from request input, a client can submit fields your form never rendered. Allowing arbitrary fields to populate a model would let an attacker send `is_admin=1` and escalate their privileges. -->
요청 입력으로 모델을 생성할 때 클라이언트는 폼에서 렌더링한 적 없는 필드를 제출할 수 있습니다. 임의의 필드로 모델을 채우도록 허용하면 공격자가 `is_admin=1`을 보내 권한을 상승시킬 수 있습니다.

<!-- A fill struct explicitly lists the columns a request is allowed to write. Annotate it with `#[laravel::input(fills = Post)]` to target the model and derive `Deserialize`, [`Validate`](validation.md), and `Fill`, then spread `..input` at the end of `create!`: -->
fill 구조체는 요청이 쓸 수 있는 컬럼을 명시적으로 나열합니다. `#[laravel::input(fills = Post)]`를 지정하여 대상 모델을 설정하고 `Deserialize`, [`Validate`](validation.md), `Fill`을 derive한 다음, `create!` 끝에서 `..input`을 펼치세요.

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
fill 구조체는 선언된 필드만 쓰므로 클라이언트는 `user_id` 같은 컬럼을 조작할 수 없습니다. 각 폼에 대해 해당 폼이 변경할 수 있는 필드만 포함한 전용 fill 구조체를 정의하세요. `..input` 앞에 명시한 필드는 Rust 구조체 업데이트 구문과 동일하게 `input`의 값을 덮어씁니다.

<!-- Two field attributes customize how a field maps to the model: -->
두 가지 필드 속성으로 필드가 모델에 매핑되는 방식을 지정할 수 있습니다.

<!--
- `#[fill(column = "nickname")]` maps the form field to a differently named column on the model.
- `#[fill(skip)]` excludes the field from the model write, which is useful for extra inputs like `tag_ids` that you handle separately.
-->
- `#[fill(column = "nickname")]`은 폼 필드를 모델에서 이름이 다른 열에 매핑합니다.
- `#[fill(skip)]`은 모델에 쓰는 작업에서 해당 필드를 제외하며, 별도로 처리하는 `tag_ids` 같은 추가 입력에 유용합니다.

<!-- If you need to keep using `input` after creating the model, for example to read a `#[fill(skip)]` field, borrow it with `..&input` instead. For example, this handler creates a post and then attaches tags through a [`#[belongs_to_many]` relationship](model-relationships.md#belongs-to-many): -->
모델을 생성한 후에도 `input`을 계속 사용해야 한다면, 예를 들어 `#[fill(skip)]` 필드를 읽어야 한다면, 대신 `..&input`로 빌리세요. 예를 들어 다음 핸들러는 게시물을 생성한 뒤 [`#[belongs_to_many]` relationship](model-relationships.md#belongs-to-many)을 통해 태그를 연결합니다:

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
`update!(post { ..&input })`과 빌더의 `fill(&input)`도 빌린 참조를 받습니다.

<!-- When building partial-update endpoints that only submit changed fields, wrap optional form fields in `Sometimes<T>`. To learn more, check out [Updating only the fields a request sends](#updating-only-the-fields-a-request-sends). -->
변경된 필드만 제출하는 부분 업데이트 엔드포인트를 만들 때는 선택적인 폼 필드를 `Sometimes<T>`로 감싸세요. 자세한 내용은 [Updating only the fields a request sends](#updating-only-the-fields-a-request-sends)를 참고하세요.

<!-- To learn more about `#[laravel::input]` structs, validation rules, authorization, and custom error messages, check out the [validation guide](validation.md#validation-quickstart). -->
`#[laravel::input]` 구조체, 유효성 검증 규칙, 인가, 사용자 정의 오류 메시지의 자세한 내용은 [validation guide](validation.md#validation-quickstart)를 참고하세요.

<a name="fill-structs-outside-a-request"></a>
<!-- #### Fill structs outside a request -->
#### Fill structs outside a request

<!-- When a fill struct doesn't come from an HTTP request (for example, a domain struct used by a console command or background job), derive `Fill` directly with `#[fills(Post)]`, and add `Validate` if you also want to check its fields with [`validate`](validation.md#validating-outside-a-request): -->
fill 구조체가 HTTP 요청에서 비롯되지 않은 경우(예: 콘솔 명령이나 백그라운드 작업에서 사용하는 도메인 구조체), `#[fills(Post)]`과 함께 `Fill`을 직접 파생시키고, [`validate`](validation.md#validating-outside-a-request)으로 필드도 검사하려면 `Validate`를 추가하세요:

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
nullable이 아닌 컬럼은 `#[default]`가 지정됐거나, 생성되는 기본 키이거나, 관리되는 타임스탬프인 경우를 제외하고 모두 필수입니다. `create!`에서 필수 컬럼을 생략하면 누락된 필드 목록을 포함한 메시지와 함께 컴파일에 실패합니다.

```text
error[E0080]: evaluation panicked: can't create a `Post` without `user` (or `user_id`) and `title`
```

<!-- When a required column is supplied dynamically by a fill struct, a [`creating` hook](#hooks), or a relationship builder like `user.posts()`, Laravel defers the check until runtime and returns an error before executing the insert if anything is missing. You may also opt out of the compile-time check explicitly by ending the fields with `..`, as shown in [`first_or_create`](#finding-or-creating-models). -->
필수 열이 fill 구조체, [`creating` hook](#hooks) 또는 `user.posts()` 같은 관계 빌더를 통해 동적으로 제공되면 Laravel은 검사를 런타임까지 미루고, 누락된 항목이 있으면 삽입을 실행하기 전에 오류를 반환합니다. [`first_or_create`](#finding-or-creating-models)에 나와 있듯이 필드 끝에 `..`를 넣어 컴파일 타임 검사를 명시적으로 비활성화할 수도 있습니다.

<a name="creating-related-models-together"></a>
<!-- ### Creating related models together -->
### Creating related models together

<!-- Passing a struct literal for a relationship field inside `create!` inserts that related record automatically. Laravel inserts `#[belongs_to]` parents before the main row, and inserts `#[has_one]`, `#[has_many]`, `#[belongs_to_many]`, and their [polymorphic](model-relationships.md#polymorphic-relationships) counterparts afterward: -->
`create!` 안에서 연관관계 필드에 구조체 리터럴을 전달하면 관련 레코드가 자동으로 삽입됩니다. Laravel은 주요 행보다 먼저 `#[belongs_to]` 부모를 삽입하고, 그 뒤에 `#[has_one]`, `#[has_many]`, `#[belongs_to_many]` 및 이와 대응하는 [polymorphic](model-relationships.md#polymorphic-relationships) 연관관계를 삽입합니다.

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
같은 타입의 모델 여러 개를 한 번에 삽입하려면 대괄호 목록을 `create!`에 전달하세요. 생성된 모델을 순서대로 담은 `Vec`를 반환합니다.

```rust
let posts = create!([
    Post { title: "One", user: &user },
    Post { title: "Two", user: &user },
])
.await?;
```

<!-- Both forms wrap all inserts in a single transaction so any failure rolls everything back. The returned models already have their newly created relationships hydrated in memory, so reading `post.user` above requires no extra query, and child models created alongside a parent already hold that parent in their `#[belongs_to]` or `#[morph_to]` field. -->
두 형식 모두 모든 삽입을 단일 트랜잭션으로 묶으므로 하나라도 실패하면 전체를 롤백합니다. 반환된 모델에는 새로 만든 연관관계가 이미 메모리에 하이드레이션되어 있으므로 위의 `post.user`를 읽는 데 추가 쿼리가 필요하지 않습니다. 부모와 함께 생성된 자식 모델도 `#[belongs_to]` 또는 `#[morph_to]` 필드에 해당 부모를 이미 보유합니다.

<a name="building-a-create-in-steps"></a>
<!-- ### Building a create in steps -->
### Building a create in steps

<!-- When the columns to set depend on runtime conditions, use the builder returned by `Post::create()` instead of `create!`. It exposes a setter for every column and relationship, plus `.fill(input)` as the builder equivalent of `..input`. This version of the `store` handler publishes the post immediately if the author's email is verified: -->
설정할 컬럼이 런타임 조건에 따라 달라지면 `create!` 대신 `Post::create()`가 반환하는 빌더를 사용하세요. 이 빌더는 모든 컬럼과 연관관계의 setter를 제공하며, `..input`에 해당하는 `.fill(input)`도 제공합니다. 다음 `store` 핸들러는 작성자의 이메일이 인증되었다면 게시물을 즉시 공개합니다.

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
조건에 맞는 기존 레코드를 조회하거나, 일치하는 레코드가 없으면 삽입하고 싶을 때가 있습니다(예: 이메일로 사용자 조회). `first_or_create`에 조건과 `create!` 표현식 또는 fill 구조체를 전달하세요:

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
새 행을 삽입할 때 Laravel은 조회 조건에서 `&`로 결합한 `eq` 값을 자동으로 복사하므로 `create!` 안에서 `email`을 반복할 필요가 없습니다. 끝의 `..`는 조건이 해당 값을 제공한다는 것을 `create!`에 알립니다. `gt`나 `|`처럼 동등 조건이 아닌 절은 조회에만 사용합니다.

<!-- `update_or_create` accepts the same arguments, but updates the matching row with the provided values if it already exists instead of returning it unchanged: -->
`update_or_create`는 같은 인수를 받지만 일치하는 행이 이미 있으면 그대로 반환하지 않고 제공된 값으로 업데이트합니다.

```rust
let user = User::update_or_create(
    User::email.eq("taylor@laravel.com"),
    create!(User { name: "Taylor Otwell", password: "secret", .. }),
)
.await?;
```

<!-- When you need to know whether the record was newly created or already existed (for example, to send a welcome email only on creation), chain `.found_or_created()` before awaiting. It returns `FoundOrCreated::Created(model)` or `FoundOrCreated::Found(model)`: -->
생성한 경우에만 환영 이메일을 보내는 것처럼 레코드가 새로 생성되었는지 이미 존재했는지 알아야 한다면, await하기 전에 `.found_or_created()`를 연결하세요. `FoundOrCreated::Created(model)` 또는 `FoundOrCreated::Found(model)`을 반환합니다.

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
조회와 삽입 사이에 다른 동시 요청이 행을 삽입하면, 삽입에 실패한 요청은 `Found`로 처리되어 환영 이메일이 한 번만 전송됩니다.

<!-- Add a unique index on the lookup columns (`email`, for example) so concurrent requests cannot insert duplicate rows. With a unique index in place, Laravel catches the constraint violation from the losing insert and fetches the winning row automatically. -->
동시 요청이 중복 행을 삽입할 수 없도록 조회에 사용하는 열(예: `email`)에 고유 인덱스를 추가하세요. 고유 인덱스가 있으면 Laravel은 삽입에 실패한 요청의 제약 조건 위반을 포착하고 성공적으로 삽입된 행을 자동으로 가져옵니다.

<a name="inserting-many-rows"></a>
<!-- ### Inserting many rows -->
### Inserting many rows

<!-- When importing a large batch of records, inserting them one by one with `create!` is slow and you rarely need every hydrated model back. Use `insert` with the `row!` macro (or a list of [fill structs](#fill-structs)) to write all rows in a single SQL statement and return the number of inserted rows: -->
대량의 레코드를 가져올 때 `create!`로 하나씩 삽입하면 느리고, 하이드레이션한 모든 모델이 필요한 경우도 드뭅니다. `row!` 매크로 또는 [fill structs](#fill-structs) 목록과 함께 `insert`를 사용하면 하나의 SQL 문으로 모든 행을 쓰고 삽입한 행 수를 반환합니다.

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
동적인 레코드 목록(예: CSV에서 파싱한 행)을 삽입할 때는 대신 단일 행 `row!(User { .. })`를 사용하여 각 항목을 매핑하세요:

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
`insert`도 타임스탬프 설정과 `PasswordHash` 컬럼 해싱을 자동으로 처리합니다. `row!`는 컴파일 시점에 필수 컬럼을 검사하고, fill 구조체는 명령문 실행 전에 검증합니다.

<a name="upserts"></a>
<!-- When some incoming rows may already exist, use `upsert` to insert new rows and update existing ones in a single statement. Pass the rows, the unique columns that identify existing records, and the columns to update on conflict: -->
입력할 행 중 일부가 이미 존재할 수 있다면 `upsert`로 새 행 삽입과 기존 행 업데이트를 하나의 명령문으로 처리하세요. 행, 기존 레코드를 식별할 고유 컬럼, 충돌 시 업데이트할 컬럼을 전달합니다.

```rust
let rows = row!([
    User { email: "taylor@laravel.com", name: "Taylor Otwell", password: "secret" },
    User { email: "jess@laravel.com", name: "Jess", password: "secret" },
]);

let affected = User::upsert(rows, [User::email], [User::name]).await?;
```

<!-- Because typed columns carry their Rust type, Rust arrays only accept columns of the same type. When matching on or updating columns with different types (for example, a `String` and an `Option<Timestamp>`), pass a tuple instead: -->
타입이 지정된 열은 자신의 Rust 타입을 포함하므로, Rust 배열에는 같은 타입의 열만 넣을 수 있습니다. 서로 다른 타입의 열(예: `String`와 `Option<Timestamp>`)을 기준으로 일치 여부를 확인하거나 업데이트할 때는 대신 튜플을 전달하세요:

```rust
// Same column types (`i64` and `i64`): pass an array...
Post::upsert(posts, [Post::id], [Post::votes, Post::views]).await?;

// Mixed column types (`String` and `Option<Timestamp>`): pass a tuple...
User::upsert(users, [User::email], (User::name, User::email_verified_at)).await?;
```

<!-- When a user with a matching email already exists, `upsert` updates only `name` and `updated_at` while leaving all other columns untouched. PostgreSQL and SQLite require a unique index on the identifying columns. MySQL and MariaDB detect conflicts using every primary or unique index on the table, as with the [query builder's `upsert`](queries.md#upserts). -->
이메일이 일치하는 사용자가 이미 있으면, `upsert`는 `name`와 `updated_at`만 업데이트하고 나머지 모든 열은 그대로 둡니다. PostgreSQL과 SQLite에서는 식별에 사용하는 열에 고유 인덱스가 필요합니다. MySQL과 MariaDB는 [query builder's `upsert`](queries.md#upserts)와 마찬가지로 테이블의 모든 기본 키 인덱스 또는 고유 인덱스를 사용하여 충돌을 감지합니다.

<!-- Because `insert` and `upsert` write rows without hydrating models, they do not run [hooks](#hooks), dispatch [events](#events), or create nested related models (pass an existing parent like `user: &user` instead). -->
`insert`와 `upsert`는 모델을 하이드레이션하지 않고 행을 기록하므로, [hooks](#hooks)을 실행하거나 [events](#events)를 디스패치하거나 중첩된 관련 모델을 생성하지 않습니다(대신 `user: &user`처럼 기존 부모를 전달하세요).

<a name="replicating-models"></a>
<!-- ### Replicating models -->
### Replicating models

<!-- When you want to create a new record that shares most of its attributes with an existing model (like duplicating a shipping address as a billing address), spread `..shipping.replicate()` at the end of `create!` and override only the fields that differ: -->
기존 모델과 대부분의 속성을 공유하는 새 레코드를 만들고 싶다면(예: 배송 주소를 복제하여 청구 주소로 사용), `create!` 끝에서 `..shipping.replicate()`를 펼치고 다른 필드만 재정의하세요:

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
새 행에는 새 기본 키와 타임스탬프가 할당되고, `..shipping.replicate()` 앞에 둔 필드가 복사된 컬럼을 덮어씁니다. 주문 같은 관련 행은 원래 행에 계속 연결되므로 `shipping`에서 로딩한 연관관계는 복사하지 않습니다. 필요하면 새 모델에서 이를 불러오세요([load them](model-relationships.md#loading-into-models-you-already-have)). 생성 빌더도 `.fill(shipping.replicate())`로 복사 값을 받습니다.

<!-- To exclude specific columns from the copy so they fall back to their database defaults or `NULL`, chain `.except(...)` with an array (for columns of one type) or a tuple (for mixed types). For example, this handler duplicates a flight without copying its last flight time or pilot: -->
특정 컬럼을 복사에서 제외하여 데이터베이스 기본값이나 `NULL`을 사용하게 하려면 `.except(...)`에 배열(같은 타입의 컬럼) 또는 튜플(다른 타입이 섞인 컬럼)을 전달해 연결하세요. 예를 들어 다음 핸들러는 마지막 비행 시각과 조종사를 복사하지 않고 항공편을 복제합니다.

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
`update!`는 기존 모델을 수정하고 변경된 컬럼과 `updated_at`만 기록합니다. 예를 들어 다음 핸들러는 [route model binding](#route-model-binding)으로 게시물을 찾고 검증된 폼으로 업데이트합니다.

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
필드 할당은 `create!`와 동일한 규칙을 따릅니다. `None`을 전달하면 `Option` 열이 비워지고, `#[belongs_to]` 필드에 관련 모델을 전달하면(`user: &other`) `user_id`가 업데이트됩니다. await 이후에는 메모리의 `post`에 업데이트된 값이 반영됩니다. 실제로 변경된 필드 값이 없으면 Laravel은 쿼리, 훅, 이벤트를 모두 건너뜁니다.

<!-- To update multiple records in a single query, check out [Updating many rows](#updating-many-rows). -->
단일 쿼리로 여러 레코드를 업데이트하려면 [Updating many rows](#updating-many-rows)을 참고하세요.

<a name="updating-only-the-fields-a-request-sends"></a>
<!-- ### Updating only the fields a request sends -->
### Updating only the fields a request sends

<!-- An `Option` field writes `NULL` when omitted from the request. This matches HTML forms, which submit every field and send empty text inputs as `null`. A JSON `PATCH` request or an Inertia form sending only changed fields omits untouched fields, so an `Option` field would clear those columns. -->
`Option` 필드는 요청에서 생략되면 `NULL`을 씁니다. 이는 모든 필드를 제출하고 빈 텍스트 입력을 `null`로 보내는 HTML 폼에 맞는 동작입니다. JSON `PATCH` 요청이나 변경된 필드만 보내는 Inertia 폼은 건드리지 않은 필드를 생략하므로, `Option` 필드를 사용하면 해당 컬럼이 비워집니다.

<!-- To distinguish omitted fields from explicit `null` values, declare those fields as `Sometimes<T>`. Omitted fields decode as `Sometimes::Missing` and are skipped by `..input`, preserving their existing column values, while submitted fields decode as `Sometimes::Present`. For a `Sometimes<Option<T>>` field, an explicit `null` decodes as `Present(None)` and clears the column. For example, assuming `users` has a nullable `bio` column: -->
생략된 필드와 명시적인 `null` 값을 구분하려면 필드를 `Sometimes<T>`로 선언하세요. 생략된 필드는 `Sometimes::Missing`으로 디코딩되어 `..input`이 건너뛰므로 기존 컬럼 값을 보존합니다. 제출된 필드는 `Sometimes::Present`로 디코딩됩니다. `Sometimes<Option<T>>` 필드에서 명시적인 `null`은 `Present(None)`으로 디코딩되어 컬럼을 비웁니다. 예를 들어 `users`에 nullable `bio` 컬럼이 있다고 가정하겠습니다.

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
이 폼에서 `{"name": "Taylor"}`을 보내면 `bio`를 건드리지 않고 `name`을 업데이트하고, `{"bio": null}`을 보내면 `name`를 건드리지 않고 `bio`를 비웁니다.

<!-- Validation skips any `Sometimes` field omitted from the request, so `required` on `name` means the value cannot be empty when it is present. To learn more about validation rules and helper methods like `present()`, check out [Fields a request may leave out](validation.md#fields-a-request-may-leave-out). -->
유효성 검사는 요청에서 생략된 모든 `Sometimes` 필드를 건너뜁니다. 따라서 `name`의 `required`은 값이 전달된 경우 비어 있을 수 없다는 의미입니다. 유효성 검사 규칙과 `present()` 같은 헬퍼 메서드에 대해 자세히 알아보려면 [Fields a request may leave out](validation.md#fields-a-request-may-leave-out)을 참고하세요.

<!-- `create!` also skips missing `Sometimes` fields so their columns receive database defaults. Omit `Sometimes` on fields that a creation form must always supply. -->
`create!`도 누락된 `Sometimes` 필드를 건너뛰므로 해당 열에는 데이터베이스 기본값이 적용됩니다. 생성 폼에서 항상 제공해야 하는 필드에는 `Sometimes`을 사용하지 마세요.

<a name="incrementing-a-column"></a>
<!-- ### Incrementing a column -->
### Incrementing a column

<!-- Counters like a post's view count are frequently updated by concurrent requests. Using `+=` or `-=` inside `update!` emits an atomic database update (`views = views + 1`) so concurrent increments never overwrite each other, and updates the in-memory model afterward: -->
게시물 조회 수 같은 카운터는 동시 요청으로 자주 업데이트됩니다. `update!` 안에서 `+=` 또는 `-=`을 사용하면 원자적 데이터베이스 업데이트(`views = views + 1`)가 실행되므로 동시에 수행되는 증가 연산이 서로 덮어쓰는 일이 없으며, 이후 메모리의 모델도 업데이트됩니다:

```rust
update!(post { views += 1 }).await?;
update!(post { votes -= 1 }).await?;
```

<!-- `+=` and `-=` work on integer, floating-point, and `Decimal` columns. You may also call `post.increment(Post::views, 1)` or `post.decrement(Post::votes, 1)` directly. -->
`+=`와 `-=`는 정수, 부동소수점, `Decimal` 컬럼에서 작동합니다. `post.increment(Post::views, 1)`이나 `post.decrement(Post::votes, 1)`을 직접 호출할 수도 있습니다.

<a name="building-an-update-in-steps"></a>
<!-- ### Building an update in steps -->
### Building an update in steps

<!-- Just as `Post::create()` builds an insert dynamically, `post.update()` returns a builder exposing a setter for every column along with `fill`, `increment`, and `decrement`. For example, this code updates a post from a form and clears `published_at` when saving it as a draft: -->
`Post::create()`가 삽입을 동적으로 구성하는 것처럼, `post.update()`는 모든 컬럼의 setter와 `fill`, `increment`, `decrement`를 제공하는 빌더를 반환합니다. 예를 들어 다음 코드는 폼으로 게시물을 업데이트하고 초안으로 저장할 때 `published_at`을 비웁니다.

```rust
use laravel::time::Timestamp;

let mut update = post.update().fill(&input);

if input.draft {
    update = update.published_at(None::<Timestamp>);
}

update.await?;
```

<!-- Because an `Option` column's setter accepts multiple optional types, annotate `None` with its inner type (`None::<Timestamp>`). -->
`Option` 열의 세터는 여러 선택적 타입을 허용하므로 `None`에 내부 타입을 명시하세요(`None::<Timestamp>`).

<a name="updating-many-rows"></a>
<!-- ### Updating many rows -->
### Updating many rows

<!-- When you need to apply the same change to every record matching a query (for example, publishing all of a user's drafts), pass the query to `update!` instead of a single model to execute one bulk `UPDATE` statement without loading rows into memory: -->
쿼리와 일치하는 모든 레코드에 동일한 변경을 적용해야 하는 경우(예: 사용자의 모든 초안 게시), 단일 모델 대신 쿼리를 `update!`에 전달하면 행을 메모리에 로드하지 않고 하나의 일괄 `UPDATE` 문을 실행할 수 있습니다:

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
`update!`는 영향을 받은 행 수를 반환합니다. 필드는 단일 모델 업데이트와 동일하게 작동하므로 컬럼 철자가 틀리거나 타입이 맞지 않으면 컴파일에 실패하며, `views += 1`, `..input`, `user: &editor` 모두 사용할 수 있습니다. `updated_at`을 명시적으로 설정하지 않으면 Laravel이 자동으로 업데이트합니다.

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
대량 쿼리 업데이트는 모델 인스턴스를 만들지 않으므로 [hooks](#hooks)를 실행하거나 [events](#events)를 디스패치하지 않습니다. 리스너가 변경된 레코드마다 이벤트를 받아야 한다면 모델을 불러와 개별적으로 업데이트하세요.

<!-- You may also pass a relationship query to `update!`, including `#[belongs_to_many]` relationships, or build a bulk update dynamically with `update()`, `increment`, and `decrement`: -->
`#[belongs_to_many]` 연관관계를 포함한 연관관계 쿼리를 `update!`에 전달하거나, `update()`, `increment`, `decrement`로 대량 업데이트를 동적으로 구성할 수도 있습니다.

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
단일 JSON 경로 업데이트나 SQL에서 다른 컬럼으로 컬럼 값을 계산하는 경우처럼 타입이 있는 setter로 표현할 수 없는 쓰기에는 `db::values!`와 함께 `update_values`를 호출하세요. 쿼리의 필터, 테이블, 연결, `updated_at` 타임스탬프는 그대로 적용되지만 컬럼 이름과 값 타입은 컴파일 시점에 검사하지 않습니다.

```rust
use laravel::db::{col, values};

Post::query()
    .filter(Post::votes.gt(100))
    .update_values(values! { "options->theme": "dark", score: col("votes") * 2 })
    .await?;
```

<!-- Models also provide `update_values`, which updates the row and reloads it like [`refresh`](#reloading-from-the-database) so the model reflects database-written columns: -->
모델도 `update_values`를 제공합니다. 이 메서드는 행을 업데이트하고 [`refresh`](#reloading-from-the-database)처럼 다시 불러와 데이터베이스에 기록된 컬럼을 모델에 반영합니다.

```rust
post.update_values(values! { "options->theme": "dark" }).await?;
```

<a name="reloading-from-the-database"></a>
<!-- ### Reloading from the database -->
### Reloading from the database

<!-- If another request, listener, or bulk query updates a record after you loaded it, use `fresh` to fetch a brand-new `Option<Post>` from the database (returning `None` if the row was deleted), or `refresh` to reload the existing model and any [loaded relationships](model-relationships.md#eager-loading) in place: -->
레코드를 불러온 뒤 다른 요청, 리스너, 대량 쿼리가 이를 업데이트했다면 `fresh`로 데이터베이스에서 새로운 `Option<Post>`를 가져오세요. 행이 삭제됐으면 `None`을 반환합니다. 또는 `refresh`로 기존 모델과 [loaded relationships](model-relationships.md#eager-loading)를 제자리에서 다시 불러올 수 있습니다.

```rust
let latest: Option<Post> = post.fresh().await?;

post.refresh().await?;
```

<a name="deleting-models"></a>
<!-- ## Deleting models -->
## Deleting models

<!-- Call `delete` on a model to remove its row from the database. Because `delete` consumes the model by value, Rust prevents you from accidentally using the deleted model afterward: -->
모델에서 `delete`를 호출하면 데이터베이스의 해당 행을 삭제합니다. `delete`는 모델을 값으로 소비하므로, Rust가 삭제한 모델을 이후에 실수로 사용하는 것을 방지합니다.

```rust
post.delete().await?;
```

<!-- If you already know the primary keys of the records to delete (like IDs selected in a bulk action), pass them to `destroy`. It loads each model before deleting it so [hooks](#hooks) and [events](#events) still run, and returns the number of deleted records: -->
삭제할 레코드의 기본 키를 이미 알고 있다면(예: 일괄 작업에서 선택한 ID), `destroy`에 전달하세요. 각 모델을 삭제하기 전에 로드하므로 [hooks](#hooks) 및 [events](#events)가 여전히 실행되며, 삭제된 레코드 수를 반환합니다:

```rust
let deleted = Post::destroy([1, 2, 3]).await?;
```

<!-- To delete matching rows directly in SQL without loading them, call `delete` on a query. It returns the number of deleted rows and, like [bulk updates](#updating-many-rows), skips hooks and events: -->
행을 불러오지 않고 SQL에서 일치하는 행을 직접 삭제하려면 쿼리에서 `delete`를 호출하세요. 삭제한 행 수를 반환하고 [bulk updates](#updating-many-rows)처럼 훅과 이벤트를 건너뜁니다.

```rust
let deleted = Post::query()
    .filter(Post::votes.eq(0))
    .delete()
    .await?;
```

<!-- Note that calling `post.tags().delete()` on a `#[belongs_to_many]` relationship deletes the `Tag` rows themselves; to only unlink tags from the post, call [`detach`](model-relationships.md#attaching-and-syncing-join-rows) instead. -->
`#[belongs_to_many]` 연관관계에서 `post.tags().delete()`를 호출하면 `Tag` 행 자체가 삭제된다는 점에 주의하세요. 게시물과 태그의 연결만 끊으려면 [`detach`](model-relationships.md#attaching-and-syncing-join-rows)를 호출하세요.

<!-- Model query deletes also support `order_by` and `limit`, making it easy to prune old rows in bounded batches. For example, this query deletes the 1,000 oldest posts: -->
모델 쿼리 삭제도 `order_by`와 `limit`를 지원하므로 오래된 행을 제한된 크기의 배치로 쉽게 정리할 수 있습니다. 예를 들어 다음 쿼리는 가장 오래된 게시물 1,000개를 삭제합니다.

```rust
let deleted = Post::query().oldest(Post::created_at).limit(1000).delete().await?;
```

<!-- [Bulk updates](#updating-many-rows) support `order_by` and `limit` as well. For example, this query publishes the ten oldest drafts: -->
[Bulk updates](#updating-many-rows)도 `order_by`와 `limit`를 지원합니다. 예를 들어 다음 쿼리는 가장 오래된 초안 10개를 공개합니다.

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
`#[model]`는 자동으로 `Serialize`를 파생하므로 JSON 엔드포인트에서 모델을 직접 반환하거나(`Json(post)`), Inertia 페이지(`props! { post }`) 및 뷰(`data! { post }`)에 전달할 수 있습니다. 기본적으로 구조체의 모든 컬럼이 직렬화된 출력에 포함됩니다.

<!-- To hide a column from serialized responses, like an internal note or billing identifier, annotate it with `#[serde(skip)]` (or `#[serde(skip_serializing)]` if the model also derives `Deserialize`): -->
내부 메모나 청구 식별자 같은 컬럼을 직렬화된 응답에서 숨기려면 해당 컬럼에 `#[serde(skip)]`를 지정하세요(모델이 `Deserialize`도 파생한다면 `#[serde(skip_serializing)]`를 지정할 수도 있습니다):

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
민감한 값의 래퍼 타입인 `PasswordHash`, `RememberToken`, `Encrypted<T>`는 의도적으로 `Serialize`를 구현하지 않습니다. `#[serde(skip)]`를 지정하지 않으면 `#[model]`이 컴파일 시점에 거부하여 비밀 정보가 실수로 프런트엔드에 유출되지 않게 합니다.

<!-- A few fields are skipped automatically without any attribute: -->
일부 필드는 별도의 속성 없이 자동으로 제외됩니다:

<!--
- **Unloaded relationships:** `BelongsTo`, `HasOne`, `HasMany`, and other relationship fields are omitted from JSON unless you eager-load them with `with` (and relationship aggregates like `posts_count` appear only when requested with `with_count`).
- **Framework metadata:** Internal fields added by `#[model]`, such as the database connection the record was loaded from, are always skipped.
-->
- **로드되지 않은 관계:** `BelongsTo`, `HasOne`, `HasMany` 및 기타 관계 필드는 `with`로 즉시 로딩하지 않는 한 JSON에서 제외됩니다(또한 `posts_count` 같은 관계 집계는 `with_count`로 요청한 경우에만 표시됩니다).
- **프레임워크 메타데이터:** 레코드를 로드한 데이터베이스 연결 등 `#[model]`가 추가하는 내부 필드는 항상 제외됩니다.

<!-- Standard Serde attributes also work on models: use `#[serde(rename = "...")]` on a column, `#[serde(rename_all = "camelCase")]` on the struct (which renames columns, loaded relationships, and relationship aggregates), or `#[serde(skip_serializing_if = "Option::is_none")]` to omit `None` values. Derive `Deserialize` on a model only when you need to deserialize it back from JSON, for example when storing it in the [cache](cache.md). -->
표준 Serde 속성도 모델에 사용할 수 있습니다. 컬럼에는 `#[serde(rename = "...")]`를, 구조체에는 `#[serde(rename_all = "camelCase")]`를 사용하거나(컬럼, 로드된 관계 및 관계 집계의 이름을 변경합니다), `None` 값을 생략하려면 `#[serde(skip_serializing_if = "Option::is_none")]`를 사용하세요. 예를 들어 [cache](cache.md)에 저장할 때처럼 JSON에서 다시 역직렬화해야 하는 경우에만 모델에 `Deserialize`를 파생하세요.

<!-- When an endpoint needs a different JSON shape than your model (for example, exposing extra fields only to administrators or including computed properties), define a dedicated response struct deriving `Serialize` and return it with `Json`: -->
엔드포인트에서 모델과 다른 JSON 구조가 필요한 경우(예: 관리자에게만 추가 필드를 노출하거나 계산된 속성을 포함하는 경우), `Serialize`를 파생하는 전용 응답 구조체를 정의하고 `Json`로 반환하세요:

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
일부 불변 조건은 모델 쓰기가 어디서 시작되든 모든 쓰기에 적용되어야 합니다. 예를 들어 게시글의 슬러그를 제목과 동기화하거나 잠긴 게시글의 수정을 방지하는 것입니다. 모델 훅은 모델 쓰기가 실행되기 전에 실행되며, 쓰기 대기 중인 값을 변경하거나 오류를 반환하여 작업을 중단할 수 있습니다. 모델에 `#[model(hooks)]`를 지정하고 `Hooks`를 구현하세요. 모든 메서드에는 아무 작업도 하지 않는 기본 구현이 있으므로 필요한 훅만 구현하면 됩니다:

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
| `creating` | 삽입할 컬럼의 `Draft` | 삽입 전 |
| `updating` | 변경 사항이 반영된 모델과 `Changes` | 업데이트 전. 업데이트 시 훅이 모델에 적용한 변경 사항도 기록됩니다 |
| `deleting` | 모델 | 삭제 전 |

<!-- Because no model instance exists before an insert, `creating` receives a `Draft` instead of `&mut Self`. Call `draft.get(column)` to inspect a pending column value (returning `Option`) and `draft.set(column, value)` to modify it. Implementing both `creating` and `updating` keeps `slug` in sync when a record is inserted and whenever its title changes. -->
삽입 전에는 모델 인스턴스가 없으므로 `creating`은 `&mut Self` 대신 `Draft`를 받습니다. `draft.get(column)`으로 대기 중인 컬럼 값을 확인하고(`Option` 반환), `draft.set(column, value)`로 변경하세요. `creating`과 `updating`을 모두 구현하면 레코드 삽입 시와 제목이 바뀔 때마다 `slug`가 동기화됩니다.

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- After each single-model write, Laravel dispatches a `Created<M>`, `Updated<M>`, or `Deleted<M>` [event](events.md) from `laravel::model`. Register a listener to react to model writes without coupling side effects to your handlers, such as sending a welcome email whenever a new user signs up: -->
단일 모델의 각 쓰기 이후 Laravel은 `laravel::model`의 `Created<M>`, `Updated<M>`, `Deleted<M>` [event](events.md)를 디스패치합니다. 새 사용자가 가입할 때 환영 이메일을 보내는 것처럼, 부수 효과를 핸들러에 결합하지 않고 모델 쓰기에 반응하려면 리스너를 등록하세요.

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
모든 모델 이벤트는 영향을 받은 레코드를 `event.model`로 제공합니다. [transaction](database.md#transactions) 안에서 모델 이벤트 리스너는 커밋까지 기다리고 롤백되면 실행하지 않으므로 가입 실패 시 이메일이 전송되지 않습니다. 리스너의 데이터베이스 쓰기도 함께 롤백되도록 트랜잭션 안에서 동기적으로 실행하려면 [`#[listener(at_dispatch)]`](events.md#running-listeners-in-the-transaction)를 지정하세요.

<!-- `Updated` events also include `event.changes`, detailing which columns changed during the update: -->
`Updated` 이벤트에는 업데이트 중 어떤 컬럼이 바뀌었는지 보여주는 `event.changes`도 포함됩니다.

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
`changes.new(column)`으로 업데이트된 값을 확인하거나, `changes`를 순회하여 변경된 각 컬럼의 이름과 이전 값, 새 값을 함께 받을 수 있습니다. 감사 로그를 기록할 때 유용합니다.

<!-- To handle an event asynchronously on a queue worker, mark the listener [`#[listener(queued)]`](events.md#queued-listeners). Laravel serializes only the model's key and reloads the record when the job runs. In a queued listener, `changes` tracks changed column names without their values, so inspect it with `changes.has(column)` or `changes.columns()`. Queued listeners cannot subscribe to `Deleted` because the record no longer exists in the database. [Queued jobs](queues.md#models-in-jobs) serialize and reload models using the same key-based lookup. -->
큐 워커에서 이벤트를 비동기로 처리하려면 리스너에 [`#[listener(queued)]`](events.md#queued-listeners)를 지정하세요. Laravel은 모델의 키만 직렬화하고 잡 실행 시 레코드를 다시 불러옵니다. 큐 리스너의 `changes`는 값 없이 변경된 컬럼 이름만 추적하므로 `changes.has(column)`이나 `changes.columns()`로 확인하세요. `Deleted`는 레코드가 데이터베이스에 더 이상 없으므로 큐 리스너가 구독할 수 없습니다. [Queued jobs](queues.md#models-in-jobs)도 같은 키 기반 조회로 모델을 직렬화하고 다시 불러옵니다.

<a name="muting-events"></a>
<!-- ### Muting events -->
### Muting events

<!-- To perform a write without dispatching model events (for example, inside a seeder that shouldn't send emails), chain `quietly()` on a create or update, or call `delete_quietly()`: -->
이메일을 보내면 안 되는 시더 안에서와 같이 모델 이벤트를 디스패치하지 않고 쓰려면 생성 또는 업데이트에 `quietly()`를 연결하거나 `delete_quietly()`를 호출하세요.

```rust
create!(Post { title: "Hello", user: &user }).quietly().await?;
update!(post { views += 1 }).quietly().await?;
post.delete_quietly().await?;
```

<!-- To mute model events across multiple operations, wrap the async block in `model::without_events`. Model hooks still execute inside the block, so derived fields like slugs are still populated: -->
여러 작업에서 모델 이벤트를 비활성화하려면 async 블록을 `model::without_events`로 감싸세요. 블록 안에서도 모델 훅은 계속 실행되므로 슬러그 같은 파생 필드도 계속 채워집니다:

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
훅과 이벤트는 모델 인스턴스를 대상으로 하는 쓰기에만 실행됩니다. 대량 쿼리 쓰기, `insert`, `upsert`는 모델을 하이드레이션하지 않고 SQL로 행을 직접 변경하므로 둘 다 건너뜁니다.

<!--
| Write | Hooks | Event |
| --- | --- | --- |
| `create!`, `create`, lists, related models, and creates through a relationship | `creating` for each row | `Created` for each row |
| `first_or_create` and `update_or_create` | `creating` on insert, `updating` on update | `Created` on insert, `Updated` on update |
| `update!`, `update`, `increment`, and `decrement` | `updating` | `Updated` |
| `delete` and `destroy` | `deleting` | `Deleted` for each model |
| `insert`, `upsert`, `update_values`, and `update!`, `update`, and `delete` on a query | None | None |
-->
| 쓰기 | 훅 | 이벤트 |
| --- | --- | --- |
| `create!`, `create`, 목록, 관련 모델 및 관계를 통한 생성 | 각 행에 대해 `creating` | 각 행에 대해 `Created` |
| `first_or_create` 및 `update_or_create` | 삽입 시 `creating`, 업데이트 시 `updating` | 삽입 시 `Created`, 업데이트 시 `Updated` |
| `update!`, `update`, `increment` 및 `decrement` | `updating` | `Updated` |
| `delete` 및 `destroy` | `deleting` | 각 모델에 대해 `Deleted` |
| 쿼리에서 `insert`, `upsert`, `update_values` 및 `update!`, `update` 및 `delete` | 없음 | 없음 |

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In your tests, seed records with [factories](factories.md), exercise your routes, and verify database state with the [database assertions](testing.md#database-assertions). Enable [`refresh_database`](testing.md#refreshing-the-database) so every test runs against a clean migrated schema: -->
테스트에서는 [factories](factories.md)로 레코드를 시딩하고, 라우트를 실행한 뒤 [database assertions](testing.md#database-assertions)로 데이터베이스 상태를 확인하세요. 모든 테스트가 마이그레이션된 깨끗한 스키마에서 실행되도록 [`refresh_database`](testing.md#refreshing-the-database)를 활성화하세요.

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
자동 증가 시퀀스는 테스트 사이에도 계속 증가하므로, `1`처럼 하드코딩한 ID 대신 생성한 모델이 반환한 키를 기준으로 검증하세요.

<!-- To learn more about database assertions, refreshing and seeding test databases, and testing model events, check out the [testing guide's database testing section](testing.md#testing-the-database). -->
데이터베이스 검증, 테스트 데이터베이스 초기화와 시딩, 모델 이벤트 테스트에 관한 자세한 내용은 [testing guide's database testing section](testing.md#testing-the-database)을 참고하세요.
