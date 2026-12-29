<!-- # Database: Models -->
# Database: Models

- [Introduction](#introduction)
- [Declaring models](#declaring-models)
    - [Table and column names](#table-and-column-names)
    - [Primary keys](#primary-keys)
    - [Defining fields](#defining-fields)
    - [Database defaults](#database-defaults)
    - [Timestamps](#timestamps)
    - [Enum columns](#enum-columns)
    - [JSON columns](#json-columns)
    - [Values over several columns](#values-over-several-columns)
- [Retrieving models](#retrieving-models)
    - [Filtering models](#filtering-models)
    - [Aggregates](#aggregates)
    - [Comparing with subqueries](#comparing-with-subqueries)
    - [Paginating results](#paginating-results)
    - [Scopes](#scopes)
    - [Chunking and streaming](#chunking-and-streaming)
    - [Ordering results](#ordering-results)
    - [Comparing models](#comparing-models)
- [Finding a model from a route](#finding-a-model-from-a-route)
    - [Customizing the key](#customizing-the-key)
    - [Nested models](#nested-models)
- [Creating models](#creating-models)
    - [Taking values from a form](#taking-values-from-a-form)
    - [Creating many models](#creating-many-models)
    - [Finding or creating models](#finding-or-creating-models)
    - [Upserts](#upserts)
    - [Replicating models](#replicating-models)
- [Updating models](#updating-models)
    - [Updating only the fields a request sends](#updating-only-the-fields-a-request-sends)
    - [Saving every column](#saving-every-column)
    - [Incrementing a column](#incrementing-a-column)
    - [Updating many rows](#updating-many-rows)
    - [Reloading from the database](#reloading-from-the-database)
- [Deleting models](#deleting-models)
- [Models in transactions](#models-in-transactions)
- [Serializing models](#serializing-models)
- [Hooks](#hooks)
- [Events](#events)
    - [Muting events](#muting-events)
    - [Which writes run hooks and events](#which-writes-run-hooks-and-events)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel includes a built-in object-relational mapper (ORM) for working with your database using plain Go structs. Each database table has a corresponding model that lets you query, insert, update, and delete records cleanly without writing boilerplate SQL. -->
Laravel에는 일반 Go 구조체로 데이터베이스를 다룰 수 있는 객체 관계 매퍼(ORM)가 내장되어 있습니다. 각 데이터베이스 테이블에는 대응하는 모델이 있어 반복적인 SQL을 작성하지 않고도 레코드를 조회, 삽입, 수정, 삭제할 수 있습니다.

<!-- A model is a Go struct that represents a row in a database table. Embed `model.Model` so Laravel tracks which connection returned the row and which [relationships](model-relationships.md#reading-loaded-relationships) you've loaded. You define the columns yourself, including the primary key and timestamps. -->
모델은 데이터베이스 테이블의 행을 나타내는 Go 구조체입니다. Laravel이 행을 반환한 연결과 로드한 [relationships](model-relationships.md#reading-loaded-relationships)을 추적할 수 있도록 `model.Model`을 임베딩합니다. 기본 키와 타임스탬프를 포함한 컬럼은 직접 정의합니다.

<!-- Before getting started, [configure your database](database.md#configuration) and create the model's table with a [migration](migrations.md). Models live in your application's `models` package, one file per model, alongside the included `User` model: -->
시작하기 전에 [configure your database](database.md#configuration)에 따라 데이터베이스를 설정하고 [migration](migrations.md)으로 모델의 테이블을 만드세요. 모델은 애플리케이션의 `models` 패키지에 모델별 파일로 두며, 기본으로 포함된 `User` 모델과 함께 배치합니다.

```go
// models/post.go
package models

import (
	"time"

	"go.laravel.com/model"
)

type Post struct {
	model.Model

	ID          int64      `json:"id"`
	UserID      int64      `json:"user_id"`
	Title       string     `json:"title"`
	Body        *string    `json:"body"`
	Votes       int64      `json:"votes" db:",default"`
	PublishedAt *time.Time `json:"published_at"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`

	User *User `json:"user,omitzero" model:"belongs_to"`
}
```

<!-- Nullable columns use pointers (`*string`, `*time.Time`), which Go reads as `nil` for `NULL`. The `db:",default"` tag marks a column with a [database default](#database-defaults), allowing you to omit it when creating a record and receive the database-assigned value back. The `User` field is not a database column; it defines a [relationship](model-relationships.md#belongs-to) to the user who authored the post. -->
null을 허용하는 컬럼은 포인터(`*string`, `*time.Time`)를 사용하며 Go는 `NULL`을 `nil`로 읽습니다. `db:",default"` 태그는 [database default](#database-defaults)가 있는 컬럼을 표시하여 레코드 생성 시 생략하고 데이터베이스가 할당한 값을 돌려받을 수 있게 합니다. `User` 필드는 데이터베이스 컬럼이 아니라 게시글 작성자에 대한 [relationship](model-relationships.md#belongs-to)을 정의합니다.

<!-- You can query a model directly from a route handler. Every `model` function takes a `context.Context` carrying your application's database connection, and `*web.Request` implements `context.Context`: -->
라우트 핸들러에서 모델을 직접 조회할 수 있습니다. 모든 `model` 함수는 애플리케이션의 데이터베이스 연결을 담은 `context.Context`를 받으며, `*web.Request`는 `context.Context`를 구현합니다.

```go
package posts

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	posts, err := model.Query[models.Post]().
		WhereGt("votes", 100).
		WhereNotNull("published_at").
		Latest("published_at").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Index", inertia.Props{"posts": posts})
}
```

<!-- `Get` returns a `[]models.Post`. When no rows match, it returns an empty slice rather than `nil`, so JSON responses serialize as `[]` instead of `null`. -->
`Get`은 `[]models.Post`를 반환합니다. 일치하는 행이 없으면 `nil`이 아닌 빈 슬라이스를 반환하므로 JSON 응답은 `null` 대신 `[]`로 직렬화됩니다.

<a name="declaring-models"></a>
<!-- ## Declaring models -->
## Declaring models

<!-- Declare an `ID` field and a field for each additional [column](#defining-fields). Each field's Go type determines how Laravel reads and writes the column. The embedded `model.Model` adds no database columns or JSON fields. -->
`ID` 필드와 추가 [column](#defining-fields)마다 필드를 하나씩 선언합니다. 각 필드의 Go 타입에 따라 Laravel이 해당 컬럼을 읽고 쓰는 방식이 결정됩니다. 임베딩된 `model.Model`는 데이터베이스 컬럼이나 JSON 필드를 추가하지 않습니다.

<!-- You may also query and save a struct without `model.Model`. In that case, Laravel can only tell a relationship was loaded when its field is non-nil, and `model.Is` compares primary keys alone. -->
`model.Model` 없이도 구조체를 쿼리하고 저장할 수 있습니다. 이 경우 Laravel은 해당 필드가 nil이 아닐 때만 연관관계가 로드되었는지 알 수 있으며, `model.Is`은 기본 키만 비교합니다.

<!-- Models serialize to JSON using standard `json` struct tags. To control which fields appear in JSON and Inertia responses, check out [Serializing models](#serializing-models). -->
모델은 표준 `json` 구조체 태그를 사용하여 JSON으로 직렬화합니다. JSON과 Inertia 응답에 표시할 필드를 제어하려면 [Serializing models](#serializing-models)를 확인하세요.

<a name="table-and-column-names"></a>
<!-- ### Table and column names -->
### Table and column names

<!-- Laravel infers table and column names by convention, so most models require no overrides: -->
Laravel은 관례로 테이블과 컬럼 이름을 추론하므로 대부분의 모델에서는 재정의가 필요하지 않습니다.

<!--
| Convention | Rule | Override |
| --- | --- | --- |
| Table | The struct's name in snake case, made plural: `BlogPost` is `blog_posts`, and `Category` is `categories` | Implement `TableName() string` |
| Column | The field's name in snake case: `UserID` is `user_id`, `PublishedAt` is `published_at`, and `GitHubToken` is `git_hub_token` | `db:"is_admin"` tag on the field |
| Non-column field | Ignored by the ORM | `db:"-"`, or a `model` tag for a [relationship](model-relationships.md) |
-->
| 규약 | 규칙 | 재정의 |
| --- | --- | --- |
| 테이블 | 구조체 이름을 스네이크 케이스로 변환한 뒤 복수형으로 만듭니다: `BlogPost`는 `blog_posts`, `Category`는 `categories` | `TableName() string` 구현 |
| 열 | 필드 이름을 스네이크 케이스로 변환: `UserID`는 `user_id`, `PublishedAt`는 `published_at`, `GitHubToken`는 `git_hub_token` | 필드의 `db:"is_admin"` 태그 |
| 컬럼이 아닌 필드 | ORM에서 무시됨 | `db:"-"` 또는 [relationship](model-relationships.md)용 `model` 태그 |

```go
type Person struct {
	model.Model

	ID    int64  `json:"id"`
	Admin bool   `json:"admin" db:"is_admin"`
	Notes string `json:"-" db:"-"`
}

func (Person) TableName() string {
	return "members"
}
```

<a name="primary-keys"></a>
<!-- ### Primary keys -->
### Primary keys

<!-- Laravel determines how new primary keys are generated from the `ID` field's type and `db` tag. Most tables use an auto-incrementing `int64` key assigned by the database: -->
Laravel은 `ID` 필드의 타입과 `db` 태그를 바탕으로 새 기본 키를 생성하는 방식을 결정합니다. 대부분의 테이블은 데이터베이스에서 할당하는 자동 증가 `int64` 키를 사용합니다:

<!--
| Key field | New keys |
| --- | --- |
| `int64`, `int32`, and other integer types | Assigned by the database (for example, the auto-incrementing column created by `table.ID()`) |
| `uuid.UUID` | `Create`, `FirstOrCreate`, `InsertMany`, and `Upsert` generate a time-ordered version 7 UUID when zero (tag `db:",default"` to let the database assign one instead) |
| `string` tagged `db:",uuid"` | Generates a version 7 UUID string when empty |
| `string` tagged `db:",ulid"` | Generates a 26-character ULID string when empty |
| Plain `string` or custom type | Must be provided explicitly when creating the model |
-->
| 키 필드 | 새 키 |
| --- | --- |
| `int64`, `int32` 및 기타 정수 타입 | 데이터베이스에서 할당(예: `table.ID()`로 생성된 자동 증가 컬럼) |
| `uuid.UUID` | `Create`, `FirstOrCreate`, `InsertMany` 및 `Upsert`는 값이 0일 때 시간순으로 정렬되는 버전 7 UUID를 생성합니다(대신 데이터베이스에서 할당하도록 하려면 `db:",default"` 태그 지정) |
| `db:",uuid"` 태그가 지정된 `string` | 비어 있으면 버전 7 UUID 문자열을 생성 |
| `db:",ulid"` 태그가 지정된 `string` | 비어 있으면 26자 ULID 문자열을 생성합니다 |
| 일반 `string` 또는 사용자 정의 타입 | 모델을 생성할 때 명시적으로 제공해야 함 |

<!-- If you set a `uuid.UUID`, `db:",uuid"`, or `db:",ulid"` key yourself before creating the model, Laravel preserves your value. A custom key type that implements `encoding.TextUnmarshaler` (like `uuid.UUID`) lets [`model.FromRoute`](#finding-a-model-from-a-route) parse it from route parameters. -->
모델을 생성하기 전에 `uuid.UUID`, `db:",uuid"` 또는 `db:",ulid"` 키를 직접 설정하면 Laravel은 해당 값을 유지합니다. `encoding.TextUnmarshaler`을 구현하는 사용자 정의 키 타입(예: `uuid.UUID`)을 사용하면 [`model.FromRoute`](#finding-a-model-from-a-route)이 라우트 매개변수에서 해당 키를 파싱할 수 있습니다.

<a name="defining-fields"></a>
<!-- ### Defining fields -->
### Defining fields

<!-- Use pointers (`*T`) for nullable columns, and tag columns that have a database default value with `db:",default"` so you can omit them when creating records. -->
nullable 컬럼에는 포인터(`*T`)를 사용하고, 데이터베이스 기본값이 있는 컬럼에는 `db:",default"` 태그를 지정하여 레코드를 생성할 때 생략할 수 있도록 합니다.

<!-- For example, an `Invoice` model might combine numbers, exact decimals, calendar dates, IP addresses, and timestamps: -->
예를 들어 `Invoice` 모델은 숫자, 정확한 십진수, 달력 날짜, IP 주소, 타임스탬프를 함께 사용할 수 있습니다.

```go
// models/invoice.go
package models

import (
	"net/netip"
	"time"
	"uuid"

	"go.laravel.com/date"
	"go.laravel.com/model"
	"go.laravel.com/numeric"
)

type Invoice struct {
	model.Model

	ID         uuid.UUID       `json:"id"`
	Number     string          `json:"number"`
	Subtotal   numeric.Decimal `json:"subtotal"`
	Paid       bool            `json:"paid" db:",default"`
	DueOn      *date.Date      `json:"due_on"`
	BilledFrom *netip.Addr     `json:"billed_from"`
	CreatedAt  time.Time       `json:"created_at"`
	UpdatedAt  time.Time       `json:"updated_at"`
}
```

<!-- Laravel supports the following field types out of the box (any of them may be a pointer `*T` for nullable columns): -->
Laravel은 다음 필드 타입을 기본 지원합니다(null을 허용하는 컬럼에는 어느 타입이든 포인터 `*T`로 사용할 수 있습니다).

<!--
| Go type | Import | Column kind |
| --- | --- | --- |
| `int64`, `int32`, and other integer types | Built-in | Signed and unsigned integers |
| `float32`, `float64` | Built-in | Floating-point numbers |
| `numeric.Decimal` | `go.laravel.com/numeric` | Exact [decimals](database.md#dates-times-and-decimals) (money, rates) |
| `bool` | Built-in | Booleans |
| `string`, or a custom string type | Built-in | Text / `VARCHAR`, and [enum columns](#enum-columns) |
| `[]byte` | Built-in | Binary / `BLOB` / `BYTEA` |
| `time.Time` | `time` | Timestamps (`TIMESTAMPTZ` / `TIMESTAMP`) |
| `date.Date` | `go.laravel.com/date` | Calendar dates |
| `uuid.UUID` | `uuid` | [UUIDs](database.md#enums-uuids-and-ip-addresses) |
| `netip.Addr` | `net/netip` | [IP addresses](database.md#enums-uuids-and-ip-addresses) |
| `db.JSON[T]` | `go.laravel.com/db` | [JSON columns](#json-columns) |
| `db.Vector` | `go.laravel.com/db` | Vector embeddings (`pgvector` / MariaDB) |
| `crypt.Encrypted[T]` | `go.laravel.com/crypt` | [Encrypted columns](encryption.md#encrypting-model-columns) |
-->
| Go 타입 | 임포트 | 컬럼 종류 |
| --- | --- | --- |
| `int64`, `int32` 및 기타 정수 타입 | 내장 | 부호 있는 정수 및 부호 없는 정수 |
| `float32`, `float64` | 내장 | 부동소수점 숫자 |
| `numeric.Decimal` | `go.laravel.com/numeric` | 정확한 [decimals](database.md#dates-times-and-decimals) (금액, 요율) |
| `bool` | 내장 | 불리언 |
| `string` 또는 사용자 정의 문자열 타입 | 내장 | 텍스트 / `VARCHAR` 및 [enum columns](#enum-columns) |
| `[]byte` | 내장 | 바이너리 / `BLOB` / `BYTEA` |
| `time.Time` | `time` | 타임스탬프(`TIMESTAMPTZ` / `TIMESTAMP`) |
| `date.Date` | `go.laravel.com/date` | 달력 날짜 |
| `uuid.UUID` | `uuid` | [UUIDs](database.md#enums-uuids-and-ip-addresses) |
| `netip.Addr` | `net/netip` | [IP addresses](database.md#enums-uuids-and-ip-addresses) |
| `db.JSON[T]` | `go.laravel.com/db` | [JSON columns](#json-columns) |
| `db.Vector` | `go.laravel.com/db` | 벡터 임베딩 (`pgvector` / MariaDB) |
| `crypt.Encrypted[T]` | `go.laravel.com/crypt` | [Encrypted columns](encryption.md#encrypting-model-columns) |

<!-- Custom types that implement `driver.Valuer` and `sql.Scanner` also work directly as model fields. When several models share columns such as `CreatedAt` and `UpdatedAt`, you may group them into an embedded struct; its fields map to columns as if declared directly on the model. -->
`driver.Valuer`와 `sql.Scanner`를 구현한 사용자 정의 타입도 모델 필드로 바로 사용할 수 있습니다. 여러 모델이 `CreatedAt`, `UpdatedAt` 같은 컬럼을 공유하면 임베디드 구조체로 묶을 수 있습니다. 그 필드들은 모델에 직접 선언한 것처럼 컬럼에 매핑됩니다.

<a name="database-defaults"></a>
<!-- ### Database defaults -->
### Database defaults

<!-- By default, `model.Create` writes every column, including fields left at their zero value. When a column has a database default (like a `status` column defaulting to `'draft'`), writing Go's zero value would overwrite the default with `""`. -->
기본적으로 `model.Create`는 제로 값으로 남아 있는 필드를 포함해 모든 열에 값을 씁니다. 열에 데이터베이스 기본값이 있는 경우(예: 기본값이 `'draft'`인 `status` 열), Go의 제로 값을 쓰면 기본값을 `""`로 덮어쓰게 됩니다.

<!-- Tag those fields with `db:",default"`. When a tagged field holds its zero value, `model.Create` omits the column from the `INSERT` so the database default applies, then reads the stored value back into the struct: -->
해당 필드에 `db:",default"` 태그를 지정하세요. 태그가 지정된 필드가 제로 값을 가지면 `model.Create`는 `INSERT`에서 해당 열을 생략하여 데이터베이스 기본값이 적용되도록 한 다음, 저장된 값을 다시 읽어 구조체에 넣습니다:

```go
type Order struct {
	model.Model

	ID        int64     `json:"id"`
	Status    string    `json:"status" db:",default"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}
```

<!-- Setting the field explicitly (`Order{Status: "paid"}`) writes your value instead. You may combine `default` with a custom column name, as in `db:"state,default"`. -->
필드를 명시적으로 설정하면(`Order{Status: "paid"}`) 지정한 값이 대신 기록됩니다. `db:"state,default"`처럼 `default`를 사용자 지정 열 이름과 함께 사용할 수 있습니다.

<!-- Because Go cannot distinguish an explicit zero value from an omitted field, use a pointer when you need to write a zero value to a defaulted column (for example, `Active *bool` when `active` defaults to `true`): `nil` uses the database default, while a pointer to `false` writes `false`. -->
Go는 명시적인 제로 값과 생략된 필드를 구분할 수 없으므로, 기본값이 설정된 열에 제로 값을 써야 할 때는 포인터를 사용하세요(예: `active`의 기본값이 `true`인 경우 `Active *bool` 사용). `nil`은 데이터베이스 기본값을 사용하고, `false`를 가리키는 포인터는 `false`를 씁니다.

<a name="timestamps"></a>
<!-- ### Timestamps -->
### Timestamps

<!-- If your model defines `CreatedAt` and `UpdatedAt` fields (as `time.Time` or `*time.Time` to match [`table.Timestamps()`](schema.md#column-types)), Laravel populates both automatically on `model.Create` and refreshes `UpdatedAt` on every update. If you explicitly set a timestamp before creating a model, Laravel preserves your value, which is useful when importing historical records. -->
모델이 [`table.Timestamps()`](schema.md#column-types)에 맞는 `time.Time` 또는 `*time.Time` 타입의 `CreatedAt`, `UpdatedAt` 필드를 정의하면 Laravel은 `model.Create`에서 두 값을 자동으로 채우고 업데이트마다 `UpdatedAt`을 갱신합니다. 모델 생성 전에 타임스탬프를 명시적으로 설정하면 그 값을 유지하므로 과거 레코드를 가져올 때 유용합니다.

<!-- Model query methods (`Update`, `Increment`, and `Decrement`) also maintain `updated_at`. Raw [`db.Table`](queries.md) queries do not set timestamps automatically, so supply them explicitly when needed. -->
모델 쿼리 메서드(`Update`, `Increment`, `Decrement`)도 `updated_at`을 관리합니다. 일반 [`db.Table`](queries.md) 쿼리는 타임스탬프를 자동으로 설정하지 않으므로 필요하면 명시적으로 제공하세요.

<a name="enum-columns"></a>
<!-- ### Enum columns -->
### Enum columns

<!-- To store an enum in a text column, define a string type with constants for each variant. Named string types read and write directly as text without extra methods: -->
텍스트 컬럼에 열거형을 저장하려면 각 변형의 상수를 가진 문자열 타입을 정의하세요. 이름 있는 문자열 타입은 추가 메서드 없이 텍스트로 직접 읽고 씁니다.

```go
// models/customer.go
package models

import "go.laravel.com/model"

type Plan string

const (
	Free Plan = "free"
	Pro  Plan = "pro"
)

type Customer struct {
	model.Model

	ID    int64  `json:"id"`
	Email string `json:"email"`
	Plan  Plan   `json:"plan"`
}
```

<!-- Enum fields work directly with queries and writes, like `WhereEq("plan", models.Pro)` and `db.Values{"plan": models.Pro}`. To store a structured value that carries additional fields, use a [JSON column](#json-columns) instead. -->
열거형 필드는 `WhereEq("plan", models.Pro)` 및 `db.Values{"plan": models.Pro}`와 같은 쿼리 및 쓰기 작업에서 바로 사용할 수 있습니다. 추가 필드가 포함된 구조화된 값을 저장하려면 대신 [JSON column](#json-columns)를 사용하세요.

<a name="json-columns"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- When a column stores structured JSON data, such as user preferences or integration settings, define a struct for the shape and wrap it in [`db.JSON[T]`](database.md#json-columns-and-types-of-your-own). Back the column with `table.JSON` or `table.JSONB` in your migration: -->
사용자 설정이나 연동 설정 같은 구조화된 JSON 데이터를 컬럼에 저장한다면 데이터 형태에 맞는 구조체를 정의하고 [`db.JSON[T]`](database.md#json-columns-and-types-of-your-own)로 감싸세요. 마이그레이션에서는 `table.JSON` 또는 `table.JSONB`로 해당 컬럼을 만드세요.

```go
// models/user.go
type Preferences struct {
	Theme         string `json:"theme"`
	Notifications bool   `json:"notifications"`
}

type User struct {
	model.Model

	ID          int64                `json:"id"`
	Email       string               `json:"email"`
	Preferences db.JSON[Preferences] `json:"preferences"`
}
```

<!-- `model.Create` serializes the value as JSON, and reading the model decodes it into `user.Preferences.V`. In `model.Update`, `model.Query[T]().Update`, `model.FirstOrCreate`, and `model.UpdateOrCreate`, you can pass the wrapped value (or a pointer to one, or a `validation.Sometimes` field) directly in `db.Values` without wrapping it in `db.NewJSON`. To update a single nested key in place without replacing the entire JSON document, use arrow notation (`column->key`) in [`model.Update`](#updating-models). Calling `model.Update` writes the change in SQL and reloads the column on the struct, while calling `Update` on a query updates all matching rows in a single statement: -->
`model.Create`은 값을 JSON으로 직렬화하며, 모델을 읽을 때는 해당 값을 `user.Preferences.V`로 디코딩합니다. `model.Update`, `model.Query[T]().Update`, `model.FirstOrCreate`, `model.UpdateOrCreate`에서는 래핑된 값이나 그 값에 대한 포인터 또는 `validation.Sometimes` 필드를 `db.NewJSON`로 감싸지 않고 `db.Values`에 직접 전달할 수 있습니다. 전체 JSON 문서를 교체하지 않고 중첩된 키 하나를 제자리에서 업데이트하려면 [`model.Update`](#updating-models)에서 화살표 표기법(`column->key`)을 사용합니다. `model.Update`을 호출하면 SQL로 변경 사항을 기록하고 구조체의 컬럼을 다시 로드하는 반면, 쿼리에서 `Update`을 호출하면 일치하는 모든 행을 단일 명령문으로 업데이트합니다:

```go
err := model.Update(r, &user, db.Values{"preferences->theme": "dark"})

_, err = model.Query[models.User]().
	WhereEq("id", user.ID).
	Update(r, db.Values{"preferences->notifications": false})
```

<!-- You can also filter models by JSON keys using the same arrow notation: -->
같은 화살표 표기법으로 JSON 키에 따라 모델을 필터링할 수도 있습니다.

```go
darkModeUsers, err := model.Query[models.User]().
	WhereEq("preferences->theme", "dark").
	Get(r)
```

<!-- To learn more about JSON path expressions, `WhereJSONContains`, and `WhereJSONLength`, check out the [query builder's JSON columns section](queries.md#json-columns). -->
JSON 경로 표현식, `WhereJSONContains`, `WhereJSONLength`에 대한 자세한 내용은 [query builder's JSON columns section](queries.md#json-columns)을 확인하세요.

<a name="values-over-several-columns"></a>
<!-- ### Values over several columns -->
### Values over several columns

<!-- When a value spans multiple columns (like a price with an amount and currency that you want to sum and index separately), define a struct holding those columns and tag the model field with `db:",embed"`: -->
하나의 값이 여러 열에 걸쳐 있는 경우(예: 금액과 통화를 별도로 합산하고 인덱싱하려는 가격), 해당 열을 담는 구조체를 정의하고 모델 필드에 `db:",embed"` 태그를 지정하세요:

```go
// models/order.go
type Money struct {
	Amount   int64  `json:"amount"`
	Currency string `json:"currency"`
}

type Order struct {
	model.Model

	ID       int64 `json:"id"`
	Total    Money `json:"total" db:",embed"`
	Refunded Money `json:"refunded" db:"refund,embed"`
}
```

<!-- By default, Laravel prefixes each embedded column with the model field's column name, so `Total` maps to `total_amount` and `total_currency`, and `Refunded` (tagged `db:"refund,embed"`) maps to `refund_amount` and `refund_currency`. To use the embedded struct's column names without a prefix, embed it anonymously (`struct { ID int64; Money }`). -->
Laravel은 기본적으로 각 임베디드 컬럼에 모델 필드의 컬럼 이름을 접두사로 붙입니다. 따라서 `Total`은 `total_amount`와 `total_currency`에, `db:"refund,embed"` 태그가 있는 `Refunded`는 `refund_amount`와 `refund_currency`에 매핑됩니다. 접두사 없이 임베디드 구조체의 컬럼 이름을 사용하려면 익명으로 임베드하세요(`struct { ID int64; Money }`).

<!-- Passing a `Money` value populates all of its underlying columns across `model.Create`, `model.Update`, and `WhereEq`, while individual sub-columns can be filtered, ordered, or plucked directly by name: -->
`Money` 값을 전달하면 `model.Create`, `model.Update`, `WhereEq`에서 그 값에 속한 모든 컬럼이 채워집니다. 개별 하위 컬럼은 이름으로 직접 필터링, 정렬하거나 값을 추출할 수 있습니다.

```go
order := models.Order{Total: models.Money{Amount: 1500, Currency: "USD"}}
err := model.Create(r, &order)

err = model.Update(r, &order, db.Values{"refund": models.Money{Amount: 500, Currency: "USD"}})

matching, err := model.Query[models.Order]().WhereEq("total", order.Total).Get(r)
large, err := model.Query[models.Order]().WhereGt("total_amount", 1000).Get(r)
```

<!-- JSON serialization represents embedded fields as nested objects (`"total": {"amount": 1500, "currency": "USD"}`). The `db:",embed"` tag works with [`db.Table`](queries.md) queries as well. -->
JSON 직렬화는 임베디드 필드를 중첩된 객체로 표현합니다(`"total": {"amount": 1500, "currency": "USD"}`). `db:",embed"` 태그는 [`db.Table`](queries.md) 쿼리에서도 작동합니다.

<a name="retrieving-models"></a>
<!-- ## Retrieving models -->
## Retrieving models

<!-- Once you have declared a model and migrated its table, you can retrieve all records from the table using `model.Query` and `Get`: -->
모델을 선언하고 테이블 마이그레이션을 실행했다면 `model.Query`와 `Get`으로 테이블의 모든 레코드를 가져올 수 있습니다.

```go
posts, err := model.Query[models.Post]().Get(r)
```

<!-- For filtering, ordering, limits, or [pagination](pagination.md), chain [query builder](queries.md) clauses before calling `Get`: -->
필터링, 정렬, 개수 제한 또는 [pagination](pagination.md)을 적용하려면 `Get`을 호출하기 전에 [query builder](queries.md) 절을 연결하세요.

```go
posts, err := model.Query[models.Post]().
	WhereNotNull("published_at").
	Latest("published_at").
	Limit(10).
	Get(r)
```

<!-- To retrieve a single model by its primary key, call `model.Find`. If no row matches, `Find` returns a `*db.NotFoundError`, which `web.Fail` turns into a `404` response automatically: -->
기본 키로 모델 하나를 가져오려면 `model.Find`를 호출하세요. 일치하는 행이 없으면 `Find`는 `*db.NotFoundError`를 반환하며 `web.Fail`이 자동으로 `404` 응답으로 변환합니다.

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.Find[models.Post](r, r.PathValue("post"))
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

<!-- When a model's key comes from a route parameter, you will usually use [`model.FromRoute`](#finding-a-model-from-a-route) instead, which also returns a `404` when a parameter fails to parse (like `/posts/hello`). To handle a missing row yourself, check `db.IsNotFound(err)`, which matches both `*db.NotFoundError` and `sql.ErrNoRows`. -->
모델의 키를 라우트 매개변수에서 가져오는 경우, 일반적으로 대신 [`model.FromRoute`](#finding-a-model-from-a-route)를 사용합니다. 이는 매개변수를 파싱하지 못한 경우(예: `/posts/hello`)에도 `404`를 반환합니다. 행이 없는 경우를 직접 처리하려면 `db.IsNotFound(err)`를 확인하세요. 이는 `*db.NotFoundError`와 `sql.ErrNoRows` 모두에 일치합니다.

<!-- To retrieve several models by their IDs in a single query, pass the IDs to `FindMany`. It returns the matching models in the query's order and skips any ID with no row: -->
단일 쿼리로 여러 모델을 ID로 조회하려면 `FindMany`에 ID를 전달하세요. 일치하는 모델을 쿼리의 정렬 순서대로 반환하며, 해당하는 행이 없는 ID는 건너뜁니다:

```go
posts, err := model.Query[models.Post]().OrderBy("title").FindMany(r, form.PostIDs)
```

<!-- To retrieve the first model matching a query, call `First` (returning `*db.NotFoundError` when no row matches). When a query must match exactly one row, call `Sole` instead, which also returns `*db.MultipleRowsError` if more than one row matches: -->
쿼리에 일치하는 첫 모델을 가져오려면 `First`를 호출하세요. 일치하는 행이 없으면 `*db.NotFoundError`를 반환합니다. 쿼리가 정확히 한 행과 일치해야 한다면 `Sole`을 사용하세요. 여러 행이 일치하면 `*db.MultipleRowsError`도 반환합니다.

```go
post, err := model.Query[models.Post]().
	WhereGt("votes", 100).
	Latest("published_at").
	First(r)

post, err = model.Query[models.Post]().WhereEq("slug", slug).Sole(r)
```

<!-- To extract the primary keys from a slice of models, pass the slice to `model.Keys`: -->
모델 슬라이스에서 기본 키를 추출하려면 슬라이스를 `model.Keys`에 전달하세요.

```go
users, err := model.Query[models.User]().OrderBy("name").Limit(10).Get(r)
if err != nil {
	return web.Fail(err)
}

posts, err := model.Query[models.Post]().WhereIn("user_id", model.Keys(users)).Get(r)
```

<!-- To retrieve a single column without loading full models, call `Pluck` for a slice of values or `Value` for the first matching row's value: -->
모델 전체를 불러오지 않고 컬럼 하나를 가져오려면 값 슬라이스를 반환하는 `Pluck`이나 첫 번째 일치 행의 값을 반환하는 `Value`를 호출하세요.

```go
titles, err := model.Query[models.Post]().OrderBy("title").Pluck[string](r, "title")

title, err := model.Query[models.Post]().WhereEq("id", 1).Value[string](r, "title")
```

<!--
> [!NOTE]
> Model queries select every column to populate the struct. To include computed values from related rows (for example, each post's comment count), use [`WithCount` and the other relationship aggregates](model-relationships.md#counting-related-models). To select a subset of columns into a custom struct, use [`db.Table`](queries.md#retrieving-rows) instead.
-->
> [!NOTE]
> 모델 쿼리는 구조체를 채우기 위해 모든 열을 선택합니다. 관련 행에서 계산한 값(예: 각 게시물의 댓글 수)을 포함하려면 [`WithCount` and the other relationship aggregates](model-relationships.md#counting-related-models)을 사용하세요. 일부 열을 선택하여 사용자 정의 구조체에 담으려면 대신 [`db.Table`](queries.md#retrieving-rows)을 사용하세요.

<a name="filtering-models"></a>
<!-- ### Filtering models -->
### Filtering models

<!-- Use the operator helpers (`WhereEq`, `WhereNe`, `WhereLt`, `WhereLe`, `WhereGt`, `WhereGe`) or `Where` with an explicit operator to narrow results. Each clause you chain combines with `AND`: -->
연산자 헬퍼(`WhereEq`, `WhereNe`, `WhereLt`, `WhereLe`, `WhereGt`, `WhereGe`)나 연산자를 명시한 `Where`로 결과를 좁히세요. 연결한 각 절은 `AND`로 결합됩니다.

```go
posts, err := model.Query[models.Post]().
	WhereEq("user_id", user.ID).
	WhereGe("votes", 10).
	WhereNotNull("published_at").
	Get(r)
```

<!-- Model queries support the same conditions as the query builder: -->
모델 쿼리는 쿼리 빌더와 같은 조건을 지원합니다.

<!--
| Method | Matches models where the column |
| --- | --- |
| `WhereEq`, `WhereNe`, `WhereLt`, `WhereLe`, `WhereGt`, `WhereGe` | Compares with `value` using `=`, `<>`, `<`, `<=`, `>`, or `>=` |
| `Where(column, operator, value)` | Compares with `value` using `=`, `<>`, `<`, `<=`, `>`, `>=`, `like`, or `not like` |
| `WhereIn(column, values)`, `WhereNotIn` | Is (or isn't) in a slice or [subquery](#comparing-with-subqueries). An empty slice matches no rows in `WhereIn` and every row in `WhereNotIn` |
| `WhereBetween(column, low, high)` | Falls between two values |
| `WhereNull(column)`, `WhereNotNull` | Is (or isn't) `NULL` |
| `WhereLike(column, pattern, caseSensitive)` | Matches a `like` pattern (`OrWhereLike`, `WhereNotLike`, and `OrWhereNotLike` are also available) |
| `WhereColumn(first, operator, second)` | Compares with another column on the same row |
| `WherePast(column)`, `WhereFuture` | Is before (or after) the current time |
| `WhereToday(column)`, `WhereBeforeToday`, `WhereAfterToday` | Falls on, before, or after today in UTC |
-->
| 메서드 | 다음 조건을 만족하는 컬럼이 있는 모델과 일치 |
| --- | --- |
| `WhereEq`, `WhereNe`, `WhereLt`, `WhereLe`, `WhereGt`, `WhereGe` | `=`, `<>`, `<`, `<=`, `>` 또는 `>=`를 사용하여 `value`와 비교 |
| `Where(column, operator, value)` | `=`, `<>`, `<`, `<=`, `>`, `>=`, `like` 또는 `not like`를 사용하여 `value`와 비교 |
| `WhereIn(column, values)`, `WhereNotIn` | 슬라이스 또는 [subquery](#comparing-with-subqueries)에 포함됨(또는 포함되지 않음). 빈 슬라이스는 `WhereIn`에서 어떤 행과도 일치하지 않고 `WhereNotIn`에서는 모든 행과 일치 |
| `WhereBetween(column, low, high)` | 두 값 사이에 있음 |
| `WhereNull(column)`, `WhereNotNull` | `NULL`임(또는 그렇지 않음) |
| `WhereLike(column, pattern, caseSensitive)` | `like` 패턴과 일치(`OrWhereLike`, `WhereNotLike`, `OrWhereNotLike`도 사용 가능) |
| `WhereColumn(first, operator, second)` | 같은 행의 다른 컬럼과 비교 |
| `WherePast(column)`, `WhereFuture` | 현재 시간보다 이전(또는 이후)임 |
| `WhereToday(column)`, `WhereBeforeToday`, `WhereAfterToday` | UTC 기준 오늘이거나 오늘보다 이전 또는 이후임 |

<!-- Use `OrWhere` (and `OrWhereEq`, `OrWhereGt`, and so on) to join conditions with `OR`, and `WhereGroup` to wrap grouped conditions in parentheses: -->
조건을 `OR`로 연결하려면 `OrWhere`와 `OrWhereEq`, `OrWhereGt` 등을 사용하고, 조건 그룹을 괄호로 감싸려면 `WhereGroup`을 사용하세요.

```go
posts, err := model.Query[models.Post]().
	WhereNotNull("published_at").
	WhereGroup(func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereGt("votes", 100).OrWhereEq("user_id", user.ID)
	}).
	Get(r)
```

<!-- Laravel validates every column name against the model's schema when you build the query and panics immediately on a typo: -->
Laravel은 쿼리를 만들 때 모든 컬럼 이름을 모델 스키마와 대조해 검증하며, 오타가 있으면 즉시 패닉이 발생합니다.

```text
model: Post has no column "vots": its columns are id, user_id, title, body, votes, published_at, created_at, updated_at
```

<!-- Because an unknown column panics, always validate user-supplied column names (such as sort parameters) against an allow-list before passing them to a query clause. -->
알 수 없는 컬럼은 패닉을 일으키므로 정렬 파라미터처럼 사용자가 제공한 컬럼 이름은 쿼리 절에 전달하기 전에 항상 허용 목록과 대조해 검증하세요.

<!-- To filter by a joined table, prefix its columns with the table name. Unprefixed columns refer to the model's table: -->
조인한 테이블로 필터링하려면 해당 컬럼에 테이블 이름을 접두사로 붙이세요. 접두사 없는 컬럼은 모델의 테이블을 참조합니다.

```go
posts, err := model.Query[models.Post]().
	Join("users", "users.id", "=", "user_id").
	WhereEq("users.active", true).
	Get(r)
```

<!-- For database-specific expressions that aren't covered by query methods, use `WhereRaw` (which skips column validation): -->
쿼리 메서드로 표현할 수 없는 데이터베이스별 표현식에는 컬럼 유효성 검증을 건너뛰는 `WhereRaw`를 사용하세요.

```go
posts, err := model.Query[models.Post]().
	WhereGt("votes", 100).
	WhereRaw("extract(dow from created_at) = ?", 1).
	Get(r)
```

<!-- Model queries are immutable values: each clause returns a new builder without modifying the original, so you can store a base query in a variable and derive multiple queries from it. -->
모델 쿼리는 불변 값입니다. 각 절은 원본을 수정하지 않고 새 빌더를 반환하므로 기본 쿼리를 변수에 저장한 뒤 여러 쿼리를 파생할 수 있습니다.

<a name="aggregates"></a>
<!-- ### Aggregates -->
### Aggregates

<!-- Model queries expose the same aggregate methods as [`db.Table` queries](queries.md#aggregates): `Count`, `CountDistinct`, `Exists`, `Sum`, `Avg`, `Min`, and `Max`. `Sum`, `Avg`, `Min`, and `Max` take their result type as a type argument: -->
모델 쿼리는 [`db.Table` queries](queries.md#aggregates)와 같은 집계 메서드인 `Count`, `CountDistinct`, `Exists`, `Sum`, `Avg`, `Min`, `Max`를 제공합니다. `Sum`, `Avg`, `Min`, `Max`는 결과 타입을 타입 인수로 받습니다.

```go
published, err := model.Query[models.Post]().WhereNotNull("published_at").Count(r)

hasDrafts, err := model.Query[models.Post]().WhereNull("published_at").Exists(r)

totalVotes, err := model.Query[models.Post]().Sum[int64](r, "votes")
averageVotes, err := model.Query[models.Post]().Avg[*float64](r, "votes")
topVotes, err := model.Query[models.Post]().Max[*int64](r, "votes")
```

<!-- `Sum` returns `0` when no rows match. Because SQL returns `NULL` for `Avg`, `Min`, and `Max` on an empty set, request a pointer type (`*float64` or `*int64`) when the query may match zero rows. -->
`Sum`는 일치하는 행이 없으면 `0`을 반환합니다. SQL은 빈 집합에 대한 `Avg`, `Min`, `Max`의 결과로 `NULL`을 반환하므로, 쿼리에 일치하는 행이 없을 수 있다면 포인터 타입(`*float64` 또는 `*int64`)을 요청하세요.

<a name="comparing-with-subqueries"></a>
<!-- ### Comparing with subqueries -->
### Comparing with subqueries

<!-- When a filter depends on values from another table or an aggregate across rows, call `Select` on a model query (or a `db.Table` query) and pass it directly to `WhereIn` or `Where` so the database evaluates it as a subquery in a single statement: -->
필터가 다른 테이블의 값이나 여러 행의 집계에 의존한다면 모델 쿼리 또는 `db.Table` 쿼리에서 `Select`를 호출하고 `WhereIn`이나 `Where`에 직접 전달하세요. 데이터베이스가 단일 문장 안의 서브쿼리로 평가합니다.

```go
banned := model.Query[models.User]().WhereEq("banned", true).Select("id")

posts, err := model.Query[models.Post]().WhereIn("user_id", banned).Get(r)

average := db.Table("posts").SelectRaw("avg(votes)")

popular, err := model.Query[models.Post]().WhereGt("votes", average).Get(r)
```

<!-- `Select` validates its column names against the model's fields just like every other clause. -->
`Select`도 다른 절과 마찬가지로 컬럼 이름을 모델 필드와 대조해 검증합니다.

<a name="paginating-results"></a>
<!-- ### Paginating results -->
### Paginating results

<!-- For long lists of models, replace `Get` with `Paginate` to return one page of records along with pagination metadata. `r.Page` reads the current page number from the request: -->
모델 목록이 길다면 `Get` 대신 `Paginate`를 사용하여 한 페이지의 레코드와 페이지네이션 메타데이터를 반환하세요. `r.Page`는 요청에서 현재 페이지 번호를 읽습니다.

```go
posts, err := model.Query[models.Post]().
	WhereNotNull("published_at").
	Latest("published_at").
	Paginate(r, r.Page(15))
```

<!-- You may also use `SimplePaginate` for previous and next links without a total row count, or `CursorPaginate` for large datasets. To learn more about rendering pagination links and customizing URLs, check out the [pagination guide](pagination.md). -->
전체 행 개수 없이 이전·다음 링크를 제공하려면 `SimplePaginate`를, 큰 데이터셋에는 `CursorPaginate`를 사용할 수도 있습니다. 페이지네이션 링크 렌더링과 URL 사용자 정의는 [pagination guide](pagination.md)를 확인하세요.

<a name="scopes"></a>
<!-- ### Scopes -->
### Scopes

<!-- Scopes let you encapsulate reusable query constraints as plain functions alongside your model and apply them with `Scope`: -->
스코프는 재사용할 쿼리 제약 조건을 모델 옆의 일반 함수로 캡슐화하고 `Scope`로 적용할 수 있게 합니다.

```go
// models/post.go
func Popular(q *model.Builder[Post]) *model.Builder[Post] {
	return q.WhereGt("votes", 100)
}

func Published(q *model.Builder[Post]) *model.Builder[Post] {
	return q.WhereNotNull("published_at")
}
```

```go
posts, err := model.Query[models.Post]().
	Scope(models.Popular).
	Scope(models.Published).
	Latest("published_at").
	Get(r)
```

<!-- For parameterized scopes, return a scope function: -->
파라미터가 있는 스코프에는 스코프 함수를 반환하세요.

```go
func By(userID int64) func(*model.Builder[Post]) *model.Builder[Post] {
	return func(q *model.Builder[Post]) *model.Builder[Post] {
		return q.WhereEq("user_id", userID)
	}
}
```

<!-- Use [`WhereContainsIf`](queries.md#conditional-clauses) to search titles only when the visitor enters a search term. Laravel treats `%` and `_` as ordinary characters. To apply several clauses together, use `When`: -->
방문자가 검색어를 입력한 경우에만 제목을 검색하려면 [`WhereContainsIf`](queries.md#conditional-clauses)을 사용합니다. Laravel은 `%`과 `_`를 일반 문자로 취급합니다. 여러 절을 함께 적용하려면 `When`을 사용합니다:

```go
posts, err := model.Query[models.Post]().
	WhereContainsIf(search != "", "title", search).
	When(publishedOnly, func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereNotNull("published_at").Latest("published_at")
	}).
	Get(r)
```

<a name="chunking-and-streaming"></a>
<!-- ### Chunking and streaming -->
### Chunking and streaming

<!-- When processing thousands of rows in a [console command](console.md) or background job, load records in batches rather than holding the entire table in memory. `ChunkByID` walks the table in pages ordered by primary key, so you can safely update or delete rows while iterating: -->
[console command](console.md)나 백그라운드 잡에서 수천 개의 행을 처리할 때는 테이블 전체를 메모리에 두지 말고 레코드를 나누어 불러오세요. `ChunkByID`는 기본 키순 페이지로 테이블을 순회하므로 반복 중에 안전하게 행을 수정하거나 삭제할 수 있습니다.

```go
func DeleteUnvotedPosts(ctx context.Context) error {
	unvoted := model.Query[models.Post]().WhereEq("votes", 0)

	for posts, err := range unvoted.ChunkByID(ctx, 100) {
		if err != nil {
			return err
		}
		for _, post := range posts {
			if err := model.Delete(ctx, &post); err != nil {
				return err
			}
		}
	}

	return nil
}
```

<!-- `LazyByID` fetches the same pages behind the scenes while yielding one model at a time (`for post, err := range unvoted.LazyByID(ctx, 100)`). `ChunkByIDDesc` and `LazyByIDDesc` walk primary keys in descending order. -->
`LazyByID`는 내부적으로 같은 페이지를 가져오면서 모델을 하나씩 제공합니다(`for post, err := range unvoted.LazyByID(ctx, 100)`). `ChunkByIDDesc`와 `LazyByIDDesc`는 기본 키를 내림차순으로 순회합니다.

<!-- `Chunk` pages using the query's own `OrderBy` and `OFFSET`, which is useful for read-only passes in a custom order; avoid it when mutating or deleting rows that affect the query's filter or order. `Chunk`, `ChunkByID`, and `LazyByID` all support [eager loading](model-relationships.md#eager-loading). -->
`Chunk`는 쿼리 자체의 `OrderBy`와 `OFFSET`으로 페이지를 나누므로 사용자 정의 순서로 읽기 전용 순회를 할 때 유용합니다. 쿼리의 필터나 순서에 영향을 주는 행을 수정하거나 삭제할 때는 피하세요. `Chunk`, `ChunkByID`, `LazyByID`는 모두 [eager loading](model-relationships.md#eager-loading)을 지원합니다.

<!-- `Cursor` executes a single query and streams one model at a time without buffering pages. It does not eager-load relationships and holds the database cursor open until iteration finishes, so keep work inside the loop brief. -->
`Cursor`는 단일 쿼리를 실행하고 페이지를 버퍼링하지 않으면서 모델을 하나씩 스트리밍합니다. 연관관계를 즉시 로딩하지 않으며 반복이 끝날 때까지 데이터베이스 커서를 열어 두므로 루프 안의 작업은 짧게 유지하세요.

<a name="ordering-results"></a>
<!-- ### Ordering results -->
### Ordering results

<!-- Use `OrderBy` for ascending order and `OrderByDesc` for descending order. Chained calls break ties in order: -->
오름차순에는 `OrderBy`, 내림차순에는 `OrderByDesc`를 사용하세요. 값을 비교해 같으면 연결한 호출 순서대로 다음 정렬 기준을 적용합니다.

```go
posts, err := model.Query[models.Post]().
	OrderByDesc("votes").
	OrderBy("title").
	Get(r)
```

<!-- `Latest()` and `Oldest()` sort by `created_at`, newest or oldest first. To sort by another column, pass its name, as in `Latest("published_at")`: -->
`Latest()`과 `Oldest()`은 `created_at`를 기준으로 각각 최신순 또는 오래된순으로 정렬합니다. 다른 컬럼을 기준으로 정렬하려면 `Latest("published_at")`처럼 컬럼 이름을 전달합니다:

```go
posts, err := model.Query[models.Post]().Latest().Limit(10).Get(r)
```

<!-- To order models by a value from another table (for example, sorting users by their most recent login), pass a scalar [`db.Table`](queries.md) subquery to `OrderBySub` or `OrderBySubDesc`: -->
다른 테이블의 값을 기준으로 모델을 정렬하려면(예: 가장 최근 로그인 시간을 기준으로 사용자 정렬), 스칼라 [`db.Table`](queries.md) 서브쿼리를 `OrderBySub` 또는 `OrderBySubDesc`에 전달하세요:

```go
lastLogin := db.Table("logins").
	SelectRaw("max(created_at)").
	WhereColumn("logins.user_id", "=", "users.id")

users, err := model.Query[models.User]().OrderBySubDesc(lastLogin).Get(r)
```

<!-- To sort by a relationship count, check out [ordering by a relationship count](model-relationships.md#filtering-by-the-number-of-related-models). -->
관계 개수를 기준으로 정렬하려면 [ordering by a relationship count](model-relationships.md#filtering-by-the-number-of-related-models)을 참고하세요.

<!-- To sort rows in a custom domain order rather than alphabetically or numerically (like urgent support tickets before high-priority tickets), use `InOrderOf`. Rows whose value isn't in the list appear last: -->
행을 알파벳순이나 숫자순 대신 도메인에 맞는 사용자 지정 순서로 정렬하려면(예: 긴급 지원 티켓을 우선순위가 높은 티켓보다 먼저 배치), `InOrderOf`을 사용하세요. 값이 목록에 없는 행은 마지막에 표시됩니다:

```go
// models/ticket.go
package models

import (
	"time"

	"go.laravel.com/model"
)

type Priority string

const (
	Low    Priority = "low"
	Medium Priority = "medium"
	High   Priority = "high"
	Urgent Priority = "urgent"
)

type Ticket struct {
	model.Model

	ID        int64     `json:"id"`
	Priority  Priority  `json:"priority"`
	CreatedAt time.Time `json:"created_at"`
}
```

```go
tickets, err := model.Query[models.Ticket]().
	InOrderOf("priority", models.Urgent, models.High).
	OrderBy("created_at").
	Get(r)
```

<!-- This returns urgent tickets first, then high-priority tickets, and then low and medium tickets together, ordered oldest first within each group. -->
긴급 티켓을 먼저, 그다음 높은 우선순위 티켓을 반환하고, 낮음과 중간 티켓은 함께 마지막에 반환합니다. 각 그룹 안에서는 오래된 티켓이 먼저 정렬됩니다.

<a name="comparing-models"></a>
<!-- ### Comparing models -->
### Comparing models

<!-- To check whether two model instances represent the same database row (for example, verifying whether a comment's author also wrote the post), pass pointers to `model.Is`: -->
두 모델 인스턴스가 동일한 데이터베이스 행을 나타내는지 확인하려면(예: 댓글 작성자가 게시글도 작성했는지 확인), `model.Is`에 포인터를 전달하세요:

```go
post, err := model.Query[models.Post]().With("user", "comments.user").Find(r, r.PathValue("post"))
if err != nil {
	return web.Fail(err)
}

for _, comment := range post.Comments {
	fromAuthor := model.Is(comment.User, post.User)
	// ...
}
```

<!-- `model.Is` compares the primary keys and the database connections that returned the records. For example, a user from your archive database and a user from your main database may both have an ID of `1`. Laravel treats them as different users. A transaction and its parent connection count as the same connection. -->
`model.Is`은 기본 키와 레코드를 반환한 데이터베이스 연결을 비교합니다. 예를 들어 아카이브 데이터베이스의 사용자와 주 데이터베이스의 사용자가 모두 `1`이라는 ID를 가질 수 있습니다. Laravel은 이들을 서로 다른 사용자로 취급합니다. 트랜잭션과 그 부모 연결은 동일한 연결로 간주합니다.

<!-- Changing a field such as `Name` doesn't affect the comparison. `model.Is` returns `false` if either pointer is `nil`, either ID is zero, or only one model has a recorded connection. The connection you pass through the context still determines where subsequent queries run. -->
`Name`과 같은 필드를 변경해도 비교에는 영향을 주지 않습니다. 포인터 중 하나가 `nil`이거나, ID 중 하나가 0이거나, 한 모델에만 연결이 기록된 경우 `model.Is`은 `false`를 반환합니다. 컨텍스트를 통해 전달한 연결은 이후 쿼리가 실행되는 위치를 계속 결정합니다.

<a name="finding-a-model-from-a-route"></a>
<!-- ## Finding a model from a route -->
## Finding a model from a route

<!-- `model.FromRoute` uses the snake-case name of the model type as the route parameter. For example, `BlogPost` reads `{blog_post}`. Here's how to load a `Post` from `/posts/{post}`: -->
`model.FromRoute`은 모델 타입의 스네이크 케이스 이름을 라우트 파라미터로 사용합니다. 예를 들어 `BlogPost`은 `{blog_post}`를 읽습니다. 다음은 `/posts/{post}`에서 `Post`을 불러오는 방법입니다.

```go
// routes/web.go
route.Get("/posts/{post}", posts.Show).Name("posts.show")
```

```go
func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{"post": post})
}
```

<!-- If the parameter has another name, pass it explicitly, as in `model.FromRoute[models.Post](r, "article")` for `/articles/{article}`. -->
파라미터의 이름이 다르면 `/articles/{article}`에 대해 `model.FromRoute[models.Post](r, "article")`과 같이 명시적으로 전달합니다.

<!-- `FromRoute` parses the parameter into the type of the model's `ID` field and returns `*db.NotFoundError` (a `404` response) when parsing fails or no row matches. When you already have a typed key (like `post.UserID`), call `model.Find` directly: -->
`FromRoute`는 매개변수를 모델의 `ID` 필드 타입으로 파싱하고, 파싱에 실패하거나 일치하는 행이 없으면 `*db.NotFoundError`(`404` 응답)를 반환합니다. 이미 타입이 지정된 키(예: `post.UserID`)가 있다면 `model.Find`를 직접 호출하세요:

```go
author, err := model.Find[models.User](r, post.UserID)
```

<a name="customizing-the-key"></a>
<!-- ### Customizing the key -->
### Customizing the key

<!-- If every route for a model should resolve by a column other than `id` (like `slug`), implement `RouteKeyName() string` on the model: -->
모델의 모든 라우트에서 `id` 이외의 컬럼(예: `slug`)을 기준으로 모델을 찾아야 한다면, 모델에 `RouteKeyName() string`를 구현하세요:

```go
// models/post.go
func (Post) RouteKeyName() string { return "slug" }
```

<!-- URL generation respects `RouteKeyName` automatically when you pass the model: -->
모델을 전달하면 URL 생성에서 `RouteKeyName`을 자동으로 반영합니다.

```go
return web.RedirectRoute("posts.show", &post) // /posts/hello-world
```

<!-- To bind by another column on a single route while keeping `id` elsewhere, name the column after a colon in the route path: -->
다른 라우트에서는 `id`를 유지하면서 한 라우트만 다른 컬럼으로 바인딩하려면 라우트 경로에서 콜론 뒤에 컬럼 이름을 지정하세요.

```go
// routes/web.go
route.Get("/blog/{post:slug}", posts.Show).Name("blog.show")
```

<!-- You can also specify the column explicitly with `model.FromRouteBy`, or scope the lookup through a model query (returning `404` for records that don't match the query): -->
`model.FromRouteBy`로 컬럼을 명시하거나 모델 쿼리로 조회 범위를 제한할 수도 있습니다. 쿼리에 일치하지 않는 레코드는 `404`를 반환합니다.

```go
post, err := model.FromRouteBy[models.Post](r, "post", "slug")

post, err = model.Query[models.Post]().Scope(models.Published).FromRoute(r)
```

<a name="nested-models"></a>
<!-- ### Nested models -->
### Nested models

<!-- For nested routes such as `/users/{user}/posts/{post}`, resolve the child through the parent's [relationship](model-relationships.md#querying-related-models). A request for another user's post returns `404`, and two users can each own a post with the same slug: -->
`/users/{user}/posts/{post}` 같은 중첩 라우트에서는 부모의 [relationship](model-relationships.md#querying-related-models)을 통해 자식을 찾으세요. 다른 사용자의 게시글 요청은 `404`를 반환하며, 두 사용자가 같은 슬러그의 게시글을 각각 소유할 수 있습니다.

```go
func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r)
	if err != nil {
		return web.Fail(err)
	}

	post, err := model.Related[models.Post](&user).FromRoute(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{"user": user, "post": post})
}
```

<!-- If `User` has more than one relationship to `Post`, pass the relationship name to `Related`. You may also name the route parameter explicitly. For example, `model.Related[models.Post](&user, "published_posts").FromRoute(r, "article")` looks up `{article}` among the user's published posts. -->
`User`에 `Post`에 대한 연관관계가 둘 이상 있으면 연관관계 이름을 `Related`에 전달합니다. 라우트 파라미터의 이름도 명시적으로 지정할 수 있습니다. 예를 들어 `model.Related[models.Post](&user, "published_posts").FromRoute(r, "article")`은 사용자가 게시한 게시물 중에서 `{article}`를 조회합니다.

<!-- This works across `belongs_to_many` relationships too (for example, `/teams/{team}/members/{user}`), matching only members of that team. -->
이는 `belongs_to_many` 관계에서도 작동하며(예: `/teams/{team}/members/{user}`), 해당 팀의 구성원만 일치하는 대상으로 찾습니다.

<a name="creating-models"></a>
<!-- ## Creating models -->
## Creating models

<!-- `model.Create` inserts a row and populates the struct with its generated primary key, [timestamps](#timestamps), and [database defaults](#database-defaults): -->
`model.Create`는 행을 삽입하고 생성된 기본 키, [timestamps](#timestamps), [database defaults](#database-defaults)를 구조체에 채웁니다.

```go
post := models.Post{Title: "My first post", UserID: user.ID}
if err := model.Create(r, &post); err != nil {
	return web.Fail(err)
}

return web.RedirectRoute("posts.show", &post)
```

<!-- When an insert violates a unique constraint (like a duplicate email address), `db.IsUniqueViolation(err)` returns `true` so you can return a friendly validation error instead of failing the request. -->
삽입이 고유 제약 조건을 위반하면(예: 중복된 이메일 주소), `db.IsUniqueViolation(err)`는 `true`를 반환하므로 요청을 실패 처리하는 대신 이해하기 쉬운 유효성 검사 오류를 반환할 수 있습니다.

<a name="taking-values-from-a-form"></a>
<!-- ### Taking values from a form -->
### Taking values from a form

<!-- When creating models from request input, a client can submit fields your form never rendered. Validate the request into a dedicated form struct and copy only the allowed fields into the model: -->
요청 입력으로 모델을 만들 때 클라이언트는 폼에 표시한 적 없는 필드도 제출할 수 있습니다. 전용 폼 구조체로 요청의 유효성을 검증하고 허용한 필드만 모델에 복사하세요.

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type StorePost struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

func (f *StorePost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Body, rule.Required),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StorePost]()
	if err != nil {
		return web.Fail(err)
	}

	post := models.Post{Title: form.Title, Body: &form.Body}
	if err := model.Create(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", &post)
}
```

<!-- Never validate request input directly into a model struct, as that would allow clients to populate sensitive columns such as `votes` or `is_admin`. -->
요청 입력을 모델 구조체에 직접 유효성 검증하여 넣지 마세요. 그러면 클라이언트가 `votes`나 `is_admin` 같은 민감한 컬럼을 채울 수 있습니다.

<a name="creating-many-models"></a>
<!-- ### Creating many models -->
### Creating many models

<!-- To insert several models in a single transaction, pass a slice to `model.CreateMany`. Each record runs its [hooks](#hooks), dispatches its [events](#events), and receives its generated key; if any insert fails, the transaction rolls back and the slice stays unchanged: -->
단일 트랜잭션에서 여러 모델을 삽입하려면 슬라이스를 `model.CreateMany`에 전달하세요. 각 레코드는 [hooks](#hooks)를 실행하고 [events](#events)를 디스패치하며 생성된 키를 받습니다. 어느 삽입이든 실패하면 트랜잭션이 롤백되고 슬라이스는 변경되지 않습니다.

```go
posts := []models.Post{
	{Title: "Release notes", UserID: user.ID},
	{Title: "Upgrade guide", UserID: user.ID},
}
if err := model.CreateMany(r, posts); err != nil {
	return web.Fail(err)
}

// posts[0].ID and posts[1].ID hold the new IDs...
```

<!-- For bulk imports or seeders inserting thousands of rows, use `model.InsertMany` instead. It executes multi-row `INSERT` statements without reading generated keys back, and skips [hooks](#hooks) and [events](#events). -->
대량 가져오기나 수천 행을 삽입하는 시더에는 `model.InsertMany`를 사용하세요. 생성된 키를 다시 읽지 않고 여러 행의 `INSERT` 문을 실행하며 [hooks](#hooks)와 [events](#events)를 건너뜁니다.

<!-- To create models through a relationship, check out [creating related models](model-relationships.md#creating-related-models). -->
연관관계를 통해 모델을 생성하려면 [creating related models](model-relationships.md#creating-related-models)를 확인하세요.

<a name="finding-or-creating-models"></a>
<!-- ### Finding or creating models -->
### Finding or creating models

<!-- To retrieve a record matching a set of attributes or create it if no matching row exists, call `model.FirstOrCreate`. Pass the lookup attributes first and any additional attributes for new rows second (or `nil` if none are needed): -->
속성 집합에 일치하는 레코드를 가져오거나 일치하는 행이 없으면 생성하려면 `model.FirstOrCreate`를 호출하세요. 조회 속성을 먼저 전달하고 새 행에 추가할 속성을 두 번째로 전달하세요. 추가 속성이 필요 없으면 `nil`을 전달합니다.

```go
// models/tag.go
type Tag struct {
	model.Model

	ID        int64     `json:"id"`
	Slug      string    `json:"slug"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}
```

```go
tag, _, err := model.FirstOrCreate[models.Tag](r,
	db.Values{"slug": form.Slug},
	db.Values{"name": form.Name},
)
```

<!-- `model.UpdateOrCreate` takes the same arguments, updating the existing row with the second set of attributes when a match is found: -->
`model.UpdateOrCreate`는 같은 인수를 받으며, 일치하는 행이 있으면 두 번째 속성 집합으로 기존 행을 갱신합니다.

```go
tag, _, err := model.UpdateOrCreate[models.Tag](r,
	db.Values{"slug": form.Slug},
	db.Values{"name": form.Name},
)
```

<!-- Both functions return a `bool` indicating whether a new row was created: -->
두 함수 모두 새 행이 생성되었는지 나타내는 `bool`을 반환합니다.

```go
user, created, err := model.FirstOrCreate[models.User](r,
	db.Values{"email": profile.Email},
	db.Values{"name": profile.Name},
)
if err != nil {
	return web.Fail(err)
}

if created {
	// Queue the welcome email to user.Email...
}
```

<!-- Add a unique index on the lookup columns (`slug` or `email`) so concurrent requests can't insert duplicate rows. If another request inserts the row first, Laravel reads that row. On MariaDB, this read can cause the database to roll back the transaction. Use [`db.TransactionWithAttempts`](database.md#handling-deadlocks) to retry the whole transaction. -->
동시 요청으로 인해 중복 행이 삽입되지 않도록 조회 컬럼(`slug` 또는 `email`)에 고유 인덱스를 추가합니다. 다른 요청이 해당 행을 먼저 삽입하면 Laravel은 그 행을 읽습니다. MariaDB에서는 이 읽기 작업으로 인해 데이터베이스가 트랜잭션을 롤백할 수 있습니다. 전체 트랜잭션을 재시도하려면 [`db.TransactionWithAttempts`](database.md#handling-deadlocks)를 사용합니다.

<a name="upserts"></a>
<!-- ### Upserts -->
### Upserts

<!-- To insert new rows and update existing ones in a single SQL statement (for example, syncing a product feed), call `model.Upsert` with the models, the unique identifying columns, and the columns to update on conflict: -->
단일 SQL 문으로 새 행을 삽입하고 기존 행을 업데이트하려면(예: 제품 피드 동기화), 모델, 고유 식별 열, 충돌 시 업데이트할 열을 지정하여 `model.Upsert`를 호출하세요:

```go
func ImportProducts(ctx context.Context) error {
	products := []models.Product{
		{SKU: "TSHIRT-M", Name: "T-shirt, medium", Price: 2500},
		{SKU: "TSHIRT-L", Name: "T-shirt, large", Price: 2500},
	}

	_, err := model.Upsert(ctx, products, []string{"sku"}, "name", "price")

	return err
}
```

<!-- The identifying columns must have a unique index. On conflict, `Upsert` updates the listed columns alongside `updated_at` (or every non-identifying column except `id` and `created_at` when no update columns are passed). Like `InsertMany`, `Upsert` does not populate generated IDs or run hooks and events. -->
식별 컬럼에는 고유 인덱스가 있어야 합니다. 충돌하면 `Upsert`는 `updated_at`과 함께 나열한 컬럼을 갱신합니다. 갱신할 컬럼을 전달하지 않으면 `id`, `created_at`을 제외한 모든 비식별 컬럼을 갱신합니다. `InsertMany`처럼 `Upsert`는 생성된 ID를 채우지 않고 훅과 이벤트를 실행하지 않습니다.

<a name="replicating-models"></a>
<!-- ### Replicating models -->
### Replicating models

<!-- To copy an existing model into a new row (like creating a billing address from a shipping address), call `model.Replicate`. It returns a copy with zeroed ID, timestamps, and relationships that you can modify and insert with `model.Create`: -->
기존 모델을 새 행으로 복사하려면(예: 배송 주소로 청구 주소 생성), `model.Replicate`를 호출하세요. ID, 타임스탬프, 관계가 제로 값으로 초기화된 복사본을 반환하며, 이 복사본을 수정한 뒤 `model.Create`로 삽입할 수 있습니다:

```go
billing := model.Replicate(shipping)
billing.Kind = "billing"
billing.Instructions = nil

if err := model.Create(r, &billing); err != nil {
	return web.Fail(err)
}
```

<!-- Any field you reset to its zero value (`Instructions = nil`) stores `NULL` or the column's database default when created. -->
제로 값(`Instructions = nil`)으로 재설정한 필드는 생성 시 `NULL` 또는 해당 열의 데이터베이스 기본값을 저장합니다.

<a name="updating-models"></a>
<!-- ## Updating models -->
## Updating models

<!-- `model.Update` writes only the columns you specify along with `updated_at`, then reloads the updated fields onto the struct: -->
`model.Update`는 지정한 컬럼과 `updated_at`만 쓴 다음 갱신한 필드를 구조체에 다시 불러옵니다.

```go
package posts

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Update(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdatePost]()
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &post, db.Values{"title": form.Title}); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", &post)
}
```

<!-- If `values` is empty (or every [`validation.Sometimes`](#updating-only-the-fields-a-request-sends) entry is absent), `model.Update` skips the query, [`Updating` hook](#hooks), and [`Updated` event](#events). If the row no longer exists, `Update` returns `*db.NotFoundError`. -->
`values`가 비어 있거나 모든 [`validation.Sometimes`](#updating-only-the-fields-a-request-sends) 항목이 없는 경우, `model.Update`는 쿼리, [`Updating` hook](#hooks), [`Updated` event](#events)를 건너뜁니다. 행이 더 이상 존재하지 않으면 `Update`는 `*db.NotFoundError`를 반환합니다.

<!-- To update many rows in a single statement, check out [Updating many rows](#updating-many-rows). -->
단일 문장으로 여러 행을 갱신하려면 [Updating many rows](#updating-many-rows)를 확인하세요.

<a name="updating-only-the-fields-a-request-sends"></a>
<!-- ### Updating only the fields a request sends -->
### Updating only the fields a request sends

<!-- For `PATCH` requests or partial forms where clients only send the fields they modified, wrap optional fields in [`validation.Sometimes`](validation.md#fields-a-request-may-leave-out) and pass them directly inside `db.Values`. Laravel unwraps each present field and omits any field the request left out: -->
클라이언트가 수정한 필드만 보내는 `PATCH` 요청이나 부분 폼에서는 선택적 필드를 [`validation.Sometimes`](validation.md#fields-a-request-may-leave-out)로 감싸고 `db.Values` 안에 직접 전달하세요. Laravel은 존재하는 필드의 값을 꺼내고 요청에서 빠진 필드는 생략합니다.

```go
package profile

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type EditProfile struct {
	Name validation.Sometimes[string]  `json:"name"`
	Bio  validation.Sometimes[*string] `json:"bio"`
}

func (f *EditProfile) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Bio, rule.Max(1000)),
	)
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[EditProfile]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{
		"name": form.Name,
		"bio":  form.Bio,
	}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- With this form, `{"name": "Taylor"}` updates `name` without touching `bio`, while `{"bio": null}` clears `bio` without touching `name`. Passing `Sometimes` values directly in `db.Values` works across `model.Update`, `model.Query[T]().Update`, `model.UpdateJoinRow`, `model.AttachWith`, and `model.SyncWith`. -->
이 폼에서 `{"name": "Taylor"}`는 `bio`를 건드리지 않고 `name`을 갱신하며, `{"bio": null}`은 `name`을 건드리지 않고 `bio`를 비웁니다. `db.Values`에 `Sometimes` 값을 직접 전달하는 방식은 `model.Update`, `model.Query[T]().Update`, `model.UpdateJoinRow`, `model.AttachWith`, `model.SyncWith`에서 모두 작동합니다.

<a name="saving-every-column"></a>
<!-- ### Saving every column -->
### Saving every column

<!-- When you have already mutated several fields on a model struct, `model.Save` writes every column except `id` and `created_at`, refreshes `updated_at`, and reloads the stored row: -->
모델 구조체의 여러 필드를 이미 수정했다면 `model.Save`가 `id`, `created_at`을 제외한 모든 컬럼을 쓰고 `updated_at`을 갱신한 뒤 저장된 행을 다시 불러옵니다.

```go
published := date.Now(r)
post.Title = "Release notes"
post.PublishedAt = &published

err := model.Save(r, &post)
```

<!-- `Save` only updates existing rows and returns an error if the model has a zero ID; use `model.Create` for new records. -->
`Save`는 기존 행만 갱신하며 모델 ID가 제로 값이면 오류를 반환합니다. 새 레코드에는 `model.Create`를 사용하세요.

<a name="incrementing-a-column"></a>
<!-- ### Incrementing a column -->
### Incrementing a column

<!-- To atomically adjust a numeric counter (like a post's vote count) without lost updates under concurrency, use `model.Increment` or `model.Decrement`. Both run in SQL (`votes = votes + 1`), refresh `updated_at`, run [hooks](#hooks) and [events](#events), and update the struct with the stored value: -->
동시 실행 시 업데이트 손실 없이 숫자 카운터(예: 게시물의 투표 수)를 원자적으로 조정하려면 `model.Increment` 또는 `model.Decrement`를 사용하세요. 둘 다 SQL에서 실행되고(`votes = votes + 1`), `updated_at`를 갱신하고, [hooks](#hooks)와 [events](#events)를 실행하며, 저장된 값으로 구조체를 업데이트합니다:

```go
err := model.Increment(r, &post, "votes", 1)
err = model.Decrement(r, &post, "votes", 1)
```

<!-- For other SQL expressions, pass `db.Raw` to `model.Update`: `db.Values{"rating": db.Raw("rating * ?", 1.1)}`. -->
다른 SQL 표현식의 경우 `model.Update`에 `db.Raw`를 전달하세요: `db.Values{"rating": db.Raw("rating * ?", 1.1)}`.

<a name="updating-many-rows"></a>
<!-- ### Updating many rows -->
### Updating many rows

<!-- To update every row matching a query in a single `UPDATE` statement without loading models into memory, call `Update` on a model query. It refreshes `updated_at` automatically (unless you set it explicitly) and returns the number of affected rows: -->
모델을 메모리에 불러오지 않고 일치하는 모든 행을 단일 `UPDATE` 문으로 갱신하려면 모델 쿼리에서 `Update`를 호출하세요. `updated_at`을 명시적으로 지정하지 않으면 자동으로 갱신하며 영향받은 행 수를 반환합니다.

```go
package posts

import (
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func PublishDrafts(r *web.Request) *web.Response {
	user := r.User[models.User]()

	_, err := model.Query[models.Post]().
		WhereEq("user_id", user.ID).
		WhereNull("published_at").
		Update(r, db.Values{"published_at": date.Now(r)})
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- Queries also support `Increment` and `Decrement`: -->
쿼리는 `Increment`와 `Decrement`도 지원합니다.

```go
changed, err := model.Query[models.Post]().WhereNotNull("published_at").Increment(r, "votes", 1)
```

<!-- Query updates validate column names against the model's schema and support [JSON paths](#json-columns) and `db.Raw` expressions. Because they modify rows directly in SQL without hydrating models, they do not run [hooks](#hooks) or dispatch [events](#events). Query updates cannot include joins, `OrderBy`, or `Limit`. -->
쿼리 업데이트는 컬럼 이름을 모델 스키마와 대조해 검증하고 [JSON paths](#json-columns)와 `db.Raw` 표현식을 지원합니다. 모델을 객체로 채우지 않고 SQL에서 행을 직접 수정하므로 [hooks](#hooks)를 실행하거나 [events](#events)를 디스패치하지 않습니다. 쿼리 업데이트에는 조인, `OrderBy`, `Limit`을 포함할 수 없습니다.

<a name="reloading-from-the-database"></a>
<!-- ### Reloading from the database -->
### Reloading from the database

<!-- To reload a model and any loaded relationships from the database in place, call `model.Refresh`: -->
모델과 이미 불러온 연관관계를 데이터베이스에서 다시 읽어 현재 인스턴스에 반영하려면 `model.Refresh`를 호출하세요.

```go
if err := model.Refresh(r, &post); err != nil {
	return web.Fail(err)
}
```

<!-- To fetch a fresh copy from the database without mutating your existing struct (and without reloading relationships), call `model.Fresh`. Both return `*db.NotFoundError` if the row was deleted: -->
기존 구조체를 수정하지 않고 연관관계도 다시 불러오지 않으면서 데이터베이스에서 최신 복사본을 가져오려면 `model.Fresh`를 호출하세요. 두 함수 모두 행이 삭제되었다면 `*db.NotFoundError`를 반환합니다.

```go
stored, err := model.Fresh(r, &post)
```

<a name="deleting-models"></a>
<!-- ## Deleting models -->
## Deleting models

<!-- To delete a model instance, pass it to `model.Delete`. If the row has already been deleted, `Delete` returns `*db.NotFoundError`: -->
모델 인스턴스를 삭제하려면 `model.Delete`에 전달하세요. 이미 삭제된 행이라면 `Delete`는 `*db.NotFoundError`를 반환합니다.

```go
func Destroy(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.index")
}
```

<!-- To delete several models by their primary keys while still running each model's [`Deleting` hook](#hooks) and [`Deleted` event](#events), call `model.Destroy`. It loads and deletes the matching rows in one transaction, returning the count deleted and skipping missing IDs: -->
각 모델의 [`Deleting` hook](#hooks)과 [`Deleted` event](#events)를 실행하면서 기본 키로 여러 모델을 삭제하려면 `model.Destroy`를 호출하세요. 단일 트랜잭션에서 일치하는 행을 불러와 삭제하고 삭제 개수를 반환하며, 존재하지 않는 ID는 건너뜁니다.

```go
deleted, err := model.Destroy[models.Post](r, form.PostIDs...)
```

<!-- To delete matching rows directly in SQL without loading models, call `Delete` on a model query. Like [query updates](#updating-many-rows), query deletes skip hooks and events: -->
모델을 불러오지 않고 SQL에서 일치하는 행을 직접 삭제하려면 모델 쿼리에서 `Delete`를 호출하세요. [query updates](#updating-many-rows)처럼 쿼리 삭제는 훅과 이벤트를 건너뜁니다.

```go
deleted, err := model.Query[models.Post]().WhereNull("published_at").Delete(r)
```

<a name="models-in-transactions"></a>
<!-- ## Models in transactions -->
## Models in transactions

<!-- Every function in the `model` package executes against the database connection carried by its `context.Context`. Inside [`db.Transaction`](database.md#transactions), pass the callback's `ctx` to each model call so all writes commit or roll back together: -->
`model` 패키지의 모든 함수는 `context.Context`가 담고 있는 데이터베이스 연결에서 실행됩니다. [`db.Transaction`](database.md#transactions) 안에서는 모든 쓰기가 함께 커밋되거나 롤백되도록 각 모델 호출에 콜백의 `ctx`를 전달하세요.

```go
func Vote(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		vote := models.Vote{PostID: post.ID}
		if err := model.Create(ctx, &vote); err != nil {
			return err
		}

		return model.Increment(ctx, &post, "votes", 1)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

<!-- Any call that passes `r` instead of `ctx` runs outside the transaction and will not roll back on error. -->
`ctx` 대신 `r`을 전달한 호출은 모두 트랜잭션 밖에서 실행되며 오류가 발생해도 롤백되지 않습니다.

<a name="serializing-models"></a>
<!-- ## Serializing models -->
## Serializing models

<!-- Models serialize directly to JSON when returned from `web.JSON` or passed as [Inertia](inertia.md) props using standard `json` struct tags. -->
모델을 `web.JSON`에서 반환하거나 [Inertia](inertia.md) props로 전달하면 표준 `json` 구조체 태그를 사용해 바로 JSON으로 직렬화합니다.

<!-- To hide sensitive columns such as password hashes, remember tokens, or internal notes from JSON responses, tag them with `json:"-"`. A [`crypt.Encrypted`](encryption.md#encrypting-model-columns) field without `json:"-"` fails to marshal so encrypted secrets cannot leak to the browser by accident: -->
비밀번호 해시, 로그인 유지 토큰, 내부 메모 같은 민감한 컬럼을 JSON 응답에서 숨기려면 `json:"-"` 태그를 지정하세요. [`crypt.Encrypted`](encryption.md#encrypting-model-columns) 필드에 `json:"-"`가 없으면 마샬링에 실패하므로 암호화된 비밀 정보가 실수로 브라우저에 유출되지 않습니다.

```go
// models/user.go
type User struct {
	model.Model

	ID            int64     `json:"id"`
	Name          string    `json:"name"`
	Email         string    `json:"email"`
	Password      string    `json:"-"`
	RememberToken *string   `json:"-"`
	InternalNotes *string   `json:"-"`
	CreatedAt     time.Time `json:"created_at"`
}
```

<!-- Standard `json` tag options work as usual, including `omitzero` (which omits unloaded [relationships](model-relationships.md#serializing-relationships) and zero values) and custom field names like `json:"createdAt"`. -->
로드되지 않은 [relationships](model-relationships.md#serializing-relationships) 및 제로 값을 생략하는 `omitzero`과 `json:"createdAt"` 같은 사용자 지정 필드 이름을 포함하여, 표준 `json` 태그 옵션은 평소처럼 작동합니다.

<!-- When an endpoint needs a different JSON shape than your model, define a dedicated response struct and return it with `web.JSON`: -->
엔드포인트에 모델과 다른 JSON 구조가 필요한 경우, 전용 응답 구조체를 정의하고 `web.JSON`로 반환하세요:

```go
type PublicProfile struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
}

func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(PublicProfile{ID: user.ID, Name: user.Name})
}
```

<a name="hooks"></a>
<!-- ## Hooks -->
## Hooks

<!-- Some invariants should apply to every write of a model regardless of where it originates, such as keeping an article's slug in sync with its title or preventing edits to locked articles. Model hooks are pointer-receiver methods that run inside each single-model write before the row changes, allowing you to mutate pending values or return an error to abort the write. Implement only the hooks you need: -->
게시글의 슬러그를 제목과 동기화하거나 잠긴 게시글의 수정을 막는 규칙처럼, 일부 불변 조건은 호출 위치에 관계없이 모델의 모든 쓰기에 적용되어야 합니다. 모델 훅은 단일 모델 쓰기 내부에서 행이 바뀌기 전에 실행하는 포인터 리시버 메서드입니다. 이를 통해 저장할 값을 수정하거나 오류를 반환하여 쓰기를 중단할 수 있습니다. 필요한 훅만 구현하세요.

```go
// models/article.go
package models

import (
	"context"
	"errors"
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

var ErrLocked = errors.New("the article is locked")

type Article struct {
	model.Model

	ID        int64     `json:"id"`
	Title     string    `json:"title"`
	Slug      string    `json:"slug"`
	Locked    bool      `json:"locked"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (a *Article) Creating(ctx context.Context) error {
	a.Slug = slug(a.Title)

	return nil
}

func (a *Article) Updating(ctx context.Context, values db.Values) error {
	if a.Locked {
		return ErrLocked
	}
	if title, ok := values["title"].(string); ok {
		values["slug"] = slug(title)
	}

	return nil
}

func (a *Article) Deleting(ctx context.Context) error {
	if a.Locked {
		return ErrLocked
	}

	return nil
}

func slug(title string) string {
	return strings.ToLower(strings.Join(strings.Fields(title), "-"))
}
```

<!--
| Hook | Receives | Runs |
| --- | --- | --- |
| `Creating(ctx)` | The model about to be inserted | Before an insert; the insert writes any changes the hook makes |
| `Updating(ctx, values)` | The current model and the `db.Values` being written | Before an update; the update writes any changes made to `values` |
| `Deleting(ctx)` | The model | Before a delete |
-->
| 훅 | 전달받는 값 | 실행 시점 |
| --- | --- | --- |
| `Creating(ctx)` | 삽입될 모델 | 삽입 전; 삽입 시 훅이 변경한 내용이 모두 기록됨 |
| `Updating(ctx, values)` | 현재 모델과 기록할 `db.Values` | 업데이트 전; 업데이트 시 `values`에 적용된 모든 변경 사항을 기록함 |
| `Deleting(ctx)` | 모델 | 삭제 전 |

<!-- During `Updating`, the model still holds its previous values while `values` contains the incoming changes (or every column for `model.Save`), so read updated fields from `values`. -->
`Updating` 중에 모델은 여전히 이전 값을 보관하고 `values`에는 입력된 변경 사항이 들어 있습니다. `model.Save`에서는 모든 컬럼이 들어 있습니다. 따라서 갱신할 필드는 `values`에서 읽으세요.

<!-- Hooks run inside the same transaction as the write, and `ctx` carries that transaction so any database queries made inside a hook roll back if the write fails. To map a hook error like `ErrLocked` to a specific HTTP status, either check `errors.Is(err, models.ErrLocked)` in your handler or give the error a [`StatusCode() int`](errors.md#errors-with-their-own-status) method. -->
훅은 쓰기와 같은 트랜잭션 안에서 실행되며 `ctx`가 그 트랜잭션을 전달하므로, 쓰기가 실패하면 훅 안의 데이터베이스 쿼리도 롤백됩니다. `ErrLocked` 같은 훅 오류를 특정 HTTP 상태에 매핑하려면 핸들러에서 `errors.Is(err, models.ErrLocked)`를 확인하거나 오류에 [`StatusCode() int`](errors.md#errors-with-their-own-status) 메서드를 추가하세요.

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- After each single-model write, Laravel dispatches a `model.Created[M]`, `model.Updated[M]`, or `model.Deleted[M]` [event](events.md). Register a listener to react to model writes without coupling side effects to your handlers (for example, sending a welcome email whenever a new user signs up): -->
단일 모델 쓰기 작업이 수행될 때마다 Laravel은 `model.Created[M]`, `model.Updated[M]` 또는 `model.Deleted[M]` [event](events.md)을 디스패치합니다. 핸들러에 부수 효과를 결합하지 않고 모델 쓰기에 반응하려면 리스너를 등록하세요(예: 새 사용자가 가입할 때마다 환영 이메일 보내기):

```go
// listeners/send_welcome_email.go
package listeners

import (
	"context"

	"go.laravel.com/model"

	"app/models"
)

func SendWelcomeEmail(ctx context.Context, e model.Created[models.User]) error {
	// Send the welcome email to e.Model.Email...

	return nil
}
```

<!-- Register the listener in `listeners.All`: -->
`listeners.All`에 리스너를 등록하세요.

```go
// listeners/listeners.go
var All = []laravel.Listener{
	laravel.Listen(SendWelcomeEmail),
}
```

<!-- Every model event exposes the affected record on `e.Model`. Inside a [transaction](#models-in-transactions), listeners wait until the transaction commits and are skipped if it rolls back, preventing emails from going out for failed sign-ups. To run a listener synchronously inside the transaction instead, register it with [`laravel.ListenAtDispatch`](events.md#running-listeners-in-the-transaction). -->
모든 모델 이벤트는 영향받은 레코드를 `e.Model`로 제공합니다. [transaction](#models-in-transactions) 안에서 리스너는 커밋까지 기다리고 롤백되면 건너뛰므로 가입이 실패했는데 이메일을 보내는 일을 막습니다. 트랜잭션 안에서 리스너를 동기적으로 실행하려면 [`laravel.ListenAtDispatch`](events.md#running-listeners-in-the-transaction)로 등록하세요.

<!-- `model.Updated` events also include `e.Changes` and `e.Changed(column)` to inspect which columns changed along with their `Old` and `New` values: -->
`model.Updated` 이벤트에는 어떤 컬럼이 변경되었는지 `Old`, `New` 값과 함께 확인하는 `e.Changes`와 `e.Changed(column)`도 있습니다.

```go
func NotifyPreviousEmail(ctx context.Context, e model.Updated[models.User]) error {
	change, ok := e.Changed("email")
	if !ok {
		return nil
	}

	// Notify change.Old.(string) that the account now uses e.Model.Email...

	return nil
}
```

<a name="muting-events"></a>
<!-- ### Muting events -->
### Muting events

<!-- To perform writes without dispatching model events (for example, inside a [seeder](seeding.md) that shouldn't send welcome emails), pass `event.Muted(ctx)`. Model hooks still run, so derived fields like slugs are still populated: -->
모델 이벤트를 디스패치하지 않고 쓰기 작업을 수행하려면(예: 환영 이메일을 보내지 않아야 하는 [seeder](seeding.md) 내부에서) `event.Muted(ctx)`을 전달하세요. 모델 훅은 계속 실행되므로 슬러그와 같은 파생 필드도 계속 채워집니다:

```go
// database/seeders/users.go
package seeders

import (
	"context"

	"go.laravel.com/event"
	"go.laravel.com/model"

	"app/models"
)

func users(ctx context.Context) error {
	users := []models.User{
		{Name: "Taylor", Email: "taylor@laravel.com"},
		{Name: "Abigail", Email: "abigail@laravel.com"},
	}

	return model.CreateMany(event.Muted(ctx), users)
}
```

<a name="which-writes-run-hooks-and-events"></a>
<!-- ### Which writes run hooks and events -->
### Which writes run hooks and events

<!-- Hooks and events run only for writes that operate on model instances. Bulk query writes, `model.Upsert`, and `model.InsertMany` modify rows directly in SQL without hydrating models, so they skip both: -->
훅과 이벤트는 모델 인스턴스를 대상으로 하는 쓰기에서만 실행됩니다. 대량 쿼리 쓰기, `model.Upsert`, `model.InsertMany`는 모델 객체를 채우지 않고 SQL에서 행을 직접 수정하므로 둘 다 건너뜁니다.

<!--
| Write | Hook | Event |
| --- | --- | --- |
| `model.Create`, `model.CreateMany`, `model.CreateRelated`, and `model.CreateManyRelated` | `Creating` | `Created` |
| `model.FirstOrCreate` | `Creating` on insert | `Created` on insert |
| `model.UpdateOrCreate` | `Creating` on insert, `Updating` on update | `Created` on insert, `Updated` on update |
| `model.Update`, `model.Save`, `model.Increment`, and `model.Decrement` | `Updating` | `Updated` |
| `model.Delete` and `model.Destroy` | `Deleting` | `Deleted` for each model |
| `model.Upsert`, `model.InsertMany`, and `Update` / `Delete` on a query | None | None |
-->
| 쓰기 | 훅 | 이벤트 |
| --- | --- | --- |
| `model.Create`, `model.CreateMany`, `model.CreateRelated` 및 `model.CreateManyRelated` | `Creating` | `Created` |
| `model.FirstOrCreate` | 삽입 시 `Creating` | 삽입 시 `Created` |
| `model.UpdateOrCreate` | 삽입 시 `Creating`, 업데이트 시 `Updating` | 삽입 시 `Created`, 업데이트 시 `Updated` |
| `model.Update`, `model.Save`, `model.Increment` 및 `model.Decrement` | `Updating` | `Updated` |
| `model.Delete` 및 `model.Destroy` | `Deleting` | 각 모델에 대해 `Deleted` |
| 쿼리에서 `model.Upsert`, `model.InsertMany` 및 `Update` / `Delete` | 없음 | 없음 |

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In your tests, seed records with [factories](factories.md), exercise your routes, and verify database state with [database assertions](testing.md#database-assertions). Your application's `tests.New` helper [refreshes the database](testing.md#refreshing-the-database) automatically so every test starts with a clean schema: -->
테스트에서는 [factories](factories.md)로 레코드를 시딩하고 라우트를 실행한 뒤 [database assertions](testing.md#database-assertions)로 데이터베이스 상태를 확인하세요. 애플리케이션의 `tests.New` 헬퍼는 자동으로 [refreshes the database](testing.md#refreshing-the-database)를 수행하므로 모든 테스트가 깨끗한 스키마에서 시작합니다.

```go
// tests/feature/posts_test.go
func TestUsersCanDeleteTheirPosts(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	post := client.Create(factories.Post.For(user))

	client.ActingAs(&user).Delete(fmt.Sprintf("/posts/%d", post.ID)).AssertRedirect("/posts")

	client.AssertModelMissing(&post)
}
```

<!-- Because auto-increment sequences continue incrementing across tests, assert against the IDs returned by your factories (`post.ID`) rather than hard-coded numbers like `1`. To learn more about database assertions, refreshing and seeding test databases, and testing model events, check out the testing guide's section on [database assertions](testing.md#database-assertions). -->
자동 증가 시퀀스는 테스트 간에도 계속 증가하므로, `1` 같은 하드 코딩된 숫자 대신 팩토리가 반환한 ID(`post.ID`)를 기준으로 검증하세요. 데이터베이스 검증, 테스트 데이터베이스 초기화 및 시딩, 모델 이벤트 테스트에 대해 자세히 알아보려면 테스트 가이드의 [database assertions](testing.md#database-assertions) 섹션을 확인하세요.
