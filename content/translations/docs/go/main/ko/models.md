<!-- # Database: models -->
# Database: models

<!--
- [Introduction](#introduction)
- [Declaring models](#declaring-models)
    - [Table and column names](#table-and-column-names)
    - [Primary keys](#primary-keys)
    - [Timestamps](#timestamps)
    - [Database defaults](#database-defaults)
    - [JSON columns](#json-columns)
    - [Values over several columns](#values-over-several-columns)
- [Retrieving models](#retrieving-models)
    - [Subqueries](#subqueries)
    - [Column names are checked](#column-names-are-checked)
    - [Comparing models](#comparing-models)
    - [Ordering results](#ordering-results)
    - [Scopes](#scopes)
    - [Chunking and streaming](#chunking-and-streaming)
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
    - [Saving every column](#saving-every-column)
    - [Incrementing a column](#incrementing-a-column)
    - [Reloading from the database](#reloading-from-the-database)
- [Deleting models](#deleting-models)
- [Models in transactions](#models-in-transactions)
- [Serializing models](#serializing-models)
- [Hooks](#hooks)
- [Events](#events)
    - [Muting events](#muting-events)
    - [Which writes run hooks and events](#which-writes-run-hooks)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Declaring models](#declaring-models)
    - [Table and column names](#table-and-column-names)
    - [Primary keys](#primary-keys)
    - [Timestamps](#timestamps)
    - [Database defaults](#database-defaults)
    - [JSON columns](#json-columns)
    - [Values over several columns](#values-over-several-columns)
- [Retrieving models](#retrieving-models)
    - [Subqueries](#subqueries)
    - [Column names are checked](#column-names-are-checked)
    - [Comparing models](#comparing-models)
    - [Ordering results](#ordering-results)
    - [Scopes](#scopes)
    - [Chunking and streaming](#chunking-and-streaming)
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
    - [Saving every column](#saving-every-column)
    - [Incrementing a column](#incrementing-a-column)
    - [Reloading from the database](#reloading-from-the-database)
- [Deleting models](#deleting-models)
- [Models in transactions](#models-in-transactions)
- [Serializing models](#serializing-models)
- [Hooks](#hooks)
- [Events](#events)
    - [Muting events](#muting-events)
    - [Which writes run hooks and events](#which-writes-run-hooks)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Nearly every page of your application reads or writes rows, such as the users who sign up and the posts they write. A model is a Go struct that represents one table. Each field is a column, and each value of the struct is one row. The `model` package reads rows into your structs and writes your structs back, so a query for posts returns a `[]Post`. -->
애플리케이션의 거의 모든 페이지는 가입한 사용자나 사용자가 작성한 게시물과 같은 행을 읽거나 씁니다. 모델은 하나의 테이블을 나타내는 Go 구조체입니다. 각 필드는 열이고, 구조체의 각 값은 하나의 행입니다. `model` 패키지는 행을 구조체로 읽어 들이고 구조체를 다시 기록하므로, 게시물을 조회하면 `[]Post`를 반환합니다.

<!-- Before you start, [configure your database](database.md) and create the model's table in a [migration](migrations.md). Models live in your application's `models` package, one file per model. For example, here's a `Post` model for a blog: -->
시작하기 전에 [configure your database](database.md)하고 [migration](migrations.md)에서 모델의 테이블을 생성하세요. 모델은 애플리케이션의 `models` 패키지에 모델당 하나의 파일로 저장됩니다. 예를 들어, 다음은 블로그용 `Post` 모델입니다:

```go
// models/post.go
package models

import "time"

type Post struct {
	ID          int64      `json:"id"`
	UserID      int64      `json:"user_id"`
	Title       string     `json:"title"`
	Body        *string    `json:"body"`
	Votes       int64      `json:"votes" db:",default"`
	PublishedAt *time.Time `json:"published_at"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`
}
```

<!-- A model needs nothing besides its fields. You don't embed a base type or write any methods. `Body` and `PublishedAt` are pointers because their columns may be NULL, which Go reads as `nil`. The `db:",default"` tag marks a column that has a default in the database, as the [database defaults](#database-defaults) section explains. -->
모델에는 필드 외에 아무것도 필요하지 않습니다. 기본 타입을 임베딩하거나 메서드를 작성할 필요가 없습니다. `Body`와 `PublishedAt`는 해당 열이 NULL일 수 있기 때문에 포인터이며, Go는 이를 `nil`로 읽습니다. `db:",default"` 태그는 [database defaults](#database-defaults) 섹션에서 설명하는 것처럼 데이터베이스에 기본값이 있는 열을 표시합니다.

<!-- Once the model exists, your handlers may query it. Each function in the `model` package takes a context and runs on the database that the context carries. A handler's `*web.Request` is a context, so the handler passes `r`: -->
모델이 만들어지면 핸들러에서 이를 조회할 수 있습니다. `model` 패키지의 각 함수는 컨텍스트를 받아 해당 컨텍스트에 담긴 데이터베이스에서 실행됩니다. 핸들러의 `*web.Request`는 컨텍스트이므로 핸들러는 `r`를 전달합니다:

```go
package posts

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	posts, err := model.Query[models.Post]().
		Where("votes", ">", 100).
		WhereNotNull("published_at").
		Latest("published_at").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(posts)
}
```

<!-- `Get` returns a `[]models.Post`. When no post matches, `Get` returns an empty slice, so the JSON response is `[]` rather than `null`. -->
`Get`는 `[]models.Post`를 반환합니다. 조건에 맞는 게시물이 없으면 `Get`는 빈 슬라이스를 반환하므로, JSON 응답은 `null`가 아닌 `[]`입니다.

<a name="declaring-models"></a>
<!-- ## Declaring models -->
## Declaring models

<!-- Each column of a model's table becomes a field whose type is one you already use in Go. A field may be any type that `database/sql` reads and writes: integers, floats, `bool`, `string`, `[]byte`, `time.Time`, a pointer to one of them for a nullable column, and [a type of your own](database.md#json-columns-and-types-of-your-own) that implements `sql.Scanner` and `driver.Valuer`. A [`db.JSON`](database.md#json-columns-and-types-of-your-own) field, such as `db.JSON[[]string]`, holds a `json` column's value as the Go type you name. A field may also be a [`crypt.Encrypted`](encryption.md#encrypting-model-columns), such as `crypt.Encrypted[string]`, for a column that the database stores encrypted. An embedded struct adds its fields as columns, so several models can share a set of columns. -->
모델 테이블의 각 열은 Go에서 이미 사용하는 타입의 필드가 됩니다. 필드는 `database/sql`가 읽고 쓰는 모든 타입이 될 수 있습니다. 정수, 부동 소수점 수, `bool`, `string`, `[]byte`, `time.Time`, NULL을 허용하는 열을 위한 이들 타입 중 하나의 포인터, 그리고 `sql.Scanner`와 `driver.Valuer`를 구현하는 [a type of your own](database.md#json-columns-and-types-of-your-own)가 여기에 해당합니다. `db.JSON[[]string]`와 같은 [`db.JSON`](database.md#json-columns-and-types-of-your-own) 필드는 `json` 열의 값을 지정한 Go 타입으로 담습니다. 데이터베이스에서 암호화하여 저장하는 열에는 `crypt.Encrypted[string]`와 같은 [`crypt.Encrypted`](encryption.md#encrypting-model-columns)를 필드로 사용할 수도 있습니다. 임베딩된 구조체는 자신의 필드를 열로 추가하므로 여러 모델이 일련의 열을 공유할 수 있습니다.

<!-- A model encodes every field when you return it as JSON. Tag a field that must stay on the server `json:"-"`, such as a password hash or an encrypted token. An `Encrypted` field without the tag makes the model fail to encode, so the secret doesn't reach the browser. -->
모델을 JSON으로 반환하면 모든 필드가 인코딩됩니다. 비밀번호 해시나 암호화된 토큰처럼 서버에만 남아 있어야 하는 필드에는 `json:"-"` 태그를 지정하세요. 이 태그가 없는 `Encrypted` 필드는 모델의 인코딩을 실패하게 하므로 비밀 정보가 브라우저에 전달되지 않습니다.

<a name="table-and-column-names"></a>
<!-- ### Table and column names -->
### Table and column names

<!-- Laravel names the table and the columns for you, so most models need no overrides: -->
Laravel이 테이블과 열의 이름을 자동으로 지정하므로 대부분의 모델에서는 이를 재정의할 필요가 없습니다:

<!--
| Convention | Rule | Override |
| --- | --- | --- |
| Table | The type's name in snake case, made plural: `Post` is `posts`, `BlogPost` is `blog_posts`, and `Category` is `categories` | A `TableName` method |
| Column | The field's name in snake case: `UserID` is `user_id`, `PublishedAt` is `published_at`, and `GitHubToken` is `git_hub_token` | A `db` tag, as in `db:"is_admin"` |
| Not a column | | `db:"-"`, or a `model` tag for a [relationship](model-relationships.md) |
-->
| 명명 규칙 | 규칙 | 재정의 |
| --- | --- | --- |
| 테이블 | 타입 이름을 스네이크 케이스로 변환한 뒤 복수형으로 만듦: `Post`는 `posts`, `BlogPost`는 `blog_posts`, `Category`는 `categories` | `TableName` 메서드 |
| 열 | 필드 이름을 스네이크 케이스로 변환: `UserID`는 `user_id`, `PublishedAt`는 `published_at`, `GitHubToken`는 `git_hub_token` | `db:"is_admin"`과 같은 `db` 태그 |
| 열이 아님 | | `db:"-"` 또는 [relationship](model-relationships.md)용 `model` 태그 |

<!-- A model whose table doesn't follow the convention, such as one that keeps people in `members`, has a `TableName` method: -->
사람 정보를 `members`에 저장하는 모델처럼 테이블이 규칙을 따르지 않는 모델에는 `TableName` 메서드가 있습니다:

```go
type Person struct {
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

<!-- A model's key is its `ID` field, which is usually an `int64` that the database assigns, such as from an auto-incrementing column. When you [create a model](#creating-models) with a zero ID, the database assigns one and `Create` sets the field. -->
모델의 키는 `ID` 필드이며, 일반적으로 자동 증가 컬럼 등을 통해 데이터베이스가 할당하는 `int64`입니다. ID가 0인 상태로 [create a model](#creating-models)하면 데이터베이스가 ID를 할당하고 `Create`가 해당 필드를 설정합니다.

<!-- The key may be a `string` instead, or a type of your own, such as a UUID type. Then set the ID before you create the model. A key type that implements `encoding.TextUnmarshaler` lets [`model.FromRoute`](#finding-a-model-from-a-route) parse it from a route parameter. -->
키는 대신 `string`이거나 UUID 타입처럼 직접 정의한 타입일 수도 있습니다. 이 경우 모델을 생성하기 전에 ID를 설정하세요. 키 타입이 `encoding.TextUnmarshaler`를 구현하면 [`model.FromRoute`](#finding-a-model-from-a-route)가 라우트 매개변수에서 키를 파싱할 수 있습니다.

<a name="timestamps"></a>
<!-- ### Timestamps -->
### Timestamps

<!-- When a model has `CreatedAt` and `UpdatedAt` fields, `model.Create` sets both, and every update sets `UpdatedAt`, so you don't need to set them yourself. The fields may be `time.Time` or `*time.Time`. If you set a timestamp before you create the model, Laravel keeps your value, so an import can keep each row's original times. -->
모델에 `CreatedAt` 및 `UpdatedAt` 필드가 있으면 `model.Create`가 두 필드를 모두 설정하고, 업데이트할 때마다 `UpdatedAt`가 설정되므로 직접 설정할 필요가 없습니다. 이 필드들은 `time.Time` 또는 `*time.Time` 타입일 수 있습니다. 모델을 생성하기 전에 타임스탬프를 설정하면 Laravel이 해당 값을 유지하므로 가져오기 시 각 행의 원래 시간을 유지할 수 있습니다.

<a name="database-defaults"></a>
<!-- ### Database defaults -->
### Database defaults

<!-- `model.Create` writes every column, including fields you left at their zero value, so a post created without a `Body` gets NULL. When a column has a default of its own in the database, such as an order's status that starts as `'draft'`, writing the zero value would replace the default with an empty string. -->
`model.Create`는 제로 값으로 남겨 둔 필드를 포함하여 모든 컬럼을 기록하므로, `Body` 없이 생성한 게시물에는 NULL이 저장됩니다. `'draft'`로 시작하는 주문 상태처럼 컬럼에 데이터베이스 자체의 기본값이 있는 경우, 제로 값을 기록하면 기본값이 빈 문자열로 대체됩니다.

<!-- Tag those fields `db:",default"`. When a tagged field is zero, `model.Create` leaves the column out of the insert, so the database's default applies, and the created model holds the value that the database chose: -->
해당 필드에 `db:",default"` 태그를 지정하세요. 태그가 지정된 필드가 제로 값이면 `model.Create`가 삽입 시 해당 컬럼을 제외하므로 데이터베이스의 기본값이 적용되며, 생성된 모델에는 데이터베이스가 선택한 값이 저장됩니다:

```go
type Order struct {
	ID        int64     `json:"id"`
	Status    string    `json:"status" db:",default"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}
```

<!-- When you set the field, such as `Order{Status: "paid"}`, `model.Create` writes your value. The tag may follow a column name, as in `db:"state,default"`. -->
`Order{Status: "paid"}`처럼 필드를 설정하면 `model.Create`가 지정한 값을 기록합니다. `db:"state,default"`처럼 컬럼 이름 뒤에 태그를 붙일 수도 있습니다.

<!-- `model.Create` can't tell a zero value you chose from a field you left unset, so it never writes `false` or `""` to a field tagged `db:",default"`. When you need to write the zero value, such as an inactive account when the `active` column defaults to true, make the field a pointer. A nil `Active *bool` takes the default, and a pointer to `false` writes `false`. -->
`model.Create`는 직접 선택한 제로 값과 설정하지 않은 필드를 구분할 수 없으므로, `db:",default"` 태그가 지정된 필드에 `false` 또는 `""`를 기록하지 않습니다. `active` 컬럼의 기본값이 true일 때 비활성 계정을 저장하는 경우처럼 제로 값을 기록해야 한다면 필드를 포인터로 만드세요. nil인 `Active *bool`에는 기본값이 적용되고, `false`를 가리키는 포인터는 `false`를 기록합니다.

<a name="json-columns"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- Some columns hold structured data, such as a user's preferences. Declare a struct for the shape, and give the model a [`db.JSON`](database.md#json-columns-and-types-of-your-own) field of that struct. Back the column with `table.JSON` in your migration: -->
일부 열에는 사용자의 환경 설정과 같은 구조화된 데이터가 저장됩니다. 데이터 형태를 나타내는 구조체를 선언하고, 모델에 해당 구조체의 [`db.JSON`](database.md#json-columns-and-types-of-your-own) 필드를 추가하세요. 마이그레이션에서는 `table.JSON`로 해당 열을 정의하세요:

```go
// models/user.go
type Preferences struct {
	Theme         string `json:"theme"`
	Notifications bool   `json:"notifications"`
}

type User struct {
	ID          int64                `json:"id"`
	Name        string               `json:"name"`
	Preferences db.JSON[Preferences] `json:"preferences"`
}
```

<!-- `model.Create` writes the whole value as JSON, and reading the model decodes it into `user.Preferences.V`. To change one key without replacing the rest of the document, name the key after the column with `->` in [`model.Update`](#updating-models). The update sets the key in SQL, then reads the column back, so `user.Preferences.V.Theme` holds `dark` and `Notifications` keeps its value: -->
`model.Create`는 전체 값을 JSON으로 쓰고, 모델을 읽을 때는 이를 `user.Preferences.V`로 디코딩합니다. 문서의 나머지 부분을 바꾸지 않고 키 하나를 변경하려면 [`model.Update`](#updating-models)에서 `->`를 사용하여 열 이름 뒤에 키를 지정하세요. 업데이트는 SQL에서 키를 설정한 다음 열을 다시 읽으므로, `user.Preferences.V.Theme`에는 `dark`가 저장되고 `Notifications`는 기존 값을 유지합니다:

```go
err := model.Update(r, &user, db.Values{"preferences->theme": "dark"})
```

<!-- A query's `Update` writes the key on every matching row, and `Where` filters by a key in the same notation: -->
쿼리의 `Update`는 일치하는 모든 행에 해당 키를 쓰고, `Where`는 같은 표기법으로 키를 기준으로 필터링합니다:

```go
_, err := model.Query[models.User]().Update(r, db.Values{"preferences->notifications": false})

dark, err := model.Query[models.User]().Where("preferences->theme", "=", "dark").Get(r)
```

<!-- To learn more about filtering by JSON, such as `WhereJSONContains` and `WhereJSONLength`, check out the query builder's section on [JSON columns](queries.md#json-columns). -->
`WhereJSONContains` 및 `WhereJSONLength` 등 JSON을 기준으로 필터링하는 방법을 자세히 알아보려면 쿼리 빌더의 [JSON columns](queries.md#json-columns) 섹션을 확인하세요.

<a name="values-over-several-columns"></a>
<!-- ### Values over several columns -->
### Values over several columns

<!-- Sometimes you need to store one value in more than one column. For example, a price is an amount and a currency, and storing the two apart lets the database sum the amounts and index the currency. Declare a struct whose fields are those columns, and tag the model's field that holds it `db:",embed"`: -->
때로는 하나의 값을 여러 열에 저장해야 합니다. 예를 들어 가격은 금액과 통화로 구성되며, 둘을 따로 저장하면 데이터베이스에서 금액을 합산하고 통화에 인덱스를 생성할 수 있습니다. 해당 열들을 필드로 갖는 구조체를 선언하고, 이를 담는 모델 필드에 `db:",embed"` 태그를 지정하세요:

```go
// models/order.go
type Money struct {
	Amount   int64  `json:"amount"`
	Currency string `json:"currency"`
}

type Order struct {
	ID       int64 `json:"id"`
	Total    Money `json:"total" db:",embed"`
	Refunded Money `json:"refunded" db:"refund,embed"`
}
```

<!-- The columns take the field's column as a prefix, so `Total` reads and writes `total_amount` and `total_currency`, and `Refunded`, whose tag names the column `refund`, reads and writes `refund_amount` and `refund_currency`. To use the struct's columns without a prefix, embed it in the model as an anonymous field, as in `struct { ID int64; Money }`. -->
열 이름에는 해당 필드의 열 이름이 접두사로 붙으므로, `Total`는 `total_amount`와 `total_currency`를 읽고 쓰며, 태그에서 열 이름을 `refund`로 지정한 `Refunded`는 `refund_amount`와 `refund_currency`를 읽고 씁니다. 구조체의 열을 접두사 없이 사용하려면 `struct { ID int64; Money }`처럼 모델에 익명 필드로 임베드하세요.

<!-- You write and compare a `Money` as one value. `model.Create` writes both of its columns, and an update names the value by the field's column, such as `refund`. A `Where` on `total` compares both columns with `=`. To filter, order, or pluck by one of the columns, name that column, such as `total_amount`: -->
`Money`를 하나의 값으로 쓰고 비교합니다. `model.Create`는 두 열을 모두 쓰며, 업데이트에서는 `refund`와 같은 해당 필드의 열 이름으로 값을 지정합니다. `total`에 대한 `Where`는 `=`로 두 열을 모두 비교합니다. 열 하나를 기준으로 필터링하거나 정렬하거나 값을 추출하려면 `total_amount`처럼 해당 열 이름을 지정하세요:

```go
order := models.Order{Total: models.Money{Amount: 1500, Currency: "USD"}}
err := model.Create(r, &order)

err = model.Update(r, &order, db.Values{"refund": models.Money{Amount: 500, Currency: "USD"}})

paid, err := model.Query[models.Order]().Where("total", "=", order.Total).Get(r)
large, err := model.Query[models.Order]().Where("total_amount", ">", 1000).Get(r)
```

<!-- A model returned as JSON holds the value as an object, such as `"total": {"amount": 1500, "currency": "USD"}`. The `db:",embed"` tag works in [`db.Table`](queries.md) queries too, which scan rows into the same structs. -->
JSON으로 반환되는 모델은 `"total": {"amount": 1500, "currency": "USD"}`처럼 값을 객체로 담습니다. `db:",embed"` 태그는 행을 동일한 구조체로 스캔하는 [`db.Table`](queries.md) 쿼리에서도 작동합니다.

<a name="retrieving-models"></a>
<!-- ## Retrieving models -->
## Retrieving models

<!-- Once you've declared a model and created its table, you may retrieve its rows. Start a query with `model.Query`, whose type argument is the model. The [query builder's](queries.md) clauses that filter or order rows, such as `Where`, `WhereIn`, and `Join`, work on a model query as they do on a `db.Table` query. The query doesn't touch the database until you call one of these methods, which run the query and return its rows in different shapes: -->
모델을 선언하고 해당 테이블을 생성한 후에는 테이블의 행을 조회할 수 있습니다. `model.Query`로 쿼리를 시작하며, 타입 인수로 모델을 지정합니다. `Where`, `WhereIn`, `Join`처럼 행을 필터링하거나 정렬하는 [query builder's](queries.md) 절은 `db.Table` 쿼리에서와 마찬가지로 모델 쿼리에서도 작동합니다. 다음 메서드 중 하나를 호출하기 전까지는 쿼리가 데이터베이스에 접근하지 않습니다. 이 메서드들은 쿼리를 실행하고 행을 서로 다른 형태로 반환합니다:

<!--
| Method | Returns |
| --- | --- |
| `Get(ctx)` | `[]Post` |
| `First(ctx)` | `Post`, or a `*db.NotFoundError` when no post matches |
| `Find(ctx, key)` | `Post` whose ID is `key`, or a `*db.NotFoundError` |
| `Sole(ctx)` | `Post`, or an error unless exactly one post matches |
| `Count(ctx)` | `int` |
| `CountDistinct(ctx, column)` | `int`, the number of different values in the column |
| `Exists(ctx)` | `bool` |
| `Pluck[V](ctx, column)` | `[]V`, one column of each post |
| `Value[V](ctx, column)` | `V`, one column of the first post, or a `*db.NotFoundError` |
| `Sum[V](ctx, column)` | `V`, the column's total, which is 0 when no post matches |
| `Avg[V](ctx, column)`, `Min[V]`, `Max[V]` | `V`, the column's average, smallest, or largest value |
-->
| 메서드 | 반환값 |
| --- | --- |
| `Get(ctx)` | `[]Post` |
| `First(ctx)` | `Post`, 또는 일치하는 게시물이 없으면 `*db.NotFoundError` |
| `Find(ctx, key)` | ID가 `key`인 `Post` 또는 `*db.NotFoundError` |
| `Sole(ctx)` | `Post`, 또는 일치하는 게시물이 정확히 하나가 아니면 오류 |
| `Count(ctx)` | `int` |
| `CountDistinct(ctx, column)` | `int`, 열에 있는 서로 다른 값의 개수 |
| `Exists(ctx)` | `bool` |
| `Pluck[V](ctx, column)` | `[]V`, 각 게시물의 열 하나 |
| `Value[V](ctx, column)` | `V`, 첫 번째 게시물의 열 하나 또는 `*db.NotFoundError` |
| `Sum[V](ctx, column)` | 열의 합계인 `V`. 일치하는 게시물이 없으면 0 |
| `Avg[V](ctx, column)`, `Min[V]`, `Max[V]` | `V`, 열의 평균값, 최솟값 또는 최댓값 |

<!-- A `*db.NotFoundError` responds with a 404. A handler passes the error to `web.Fail` like any other error and needs no check of its own: -->
`*db.NotFoundError`는 404로 응답합니다. 핸들러는 다른 오류와 마찬가지로 이 오류를 `web.Fail`에 전달하며, 별도로 확인할 필요가 없습니다:

```go
post, err := model.Query[models.Post]().Where("title", "=", "Hello").First(r)
if err != nil {
	return web.Fail(err) // a 404 when no post has the title
}
```

<!-- To handle a missing row yourself, such as in code that skips a post someone deleted, check `errors.Is(err, sql.ErrNoRows)`, which matches a `*db.NotFoundError`. -->
누군가 삭제한 게시물을 건너뛰는 코드처럼 누락된 행을 직접 처리하려면, `*db.NotFoundError`와 일치하는 `errors.Is(err, sql.ErrNoRows)`를 확인하세요.

<!-- To read several models by their IDs in one query, such as the posts a user picked in a form, pass the IDs to `FindMany`. It returns the models it finds, in the query's order, and skips an ID with no row: -->
사용자가 폼에서 선택한 게시물처럼 여러 모델을 ID로 한 번의 쿼리에서 읽으려면, ID를 `FindMany`에 전달하세요. 찾은 모델을 쿼리의 순서대로 반환하며, 해당하는 행이 없는 ID는 건너뜁니다:

```go
posts, err := model.Query[models.Post]().OrderBy("title").FindMany(r, form.PostIDs)
```

<!-- When you already hold some models and need their IDs, such as to find the posts of a page of users, pass the models to `model.Keys`, which returns the IDs in order: -->
한 페이지에 있는 사용자들의 게시물을 찾는 경우처럼 이미 가지고 있는 모델의 ID가 필요하다면, 모델을 `model.Keys`에 전달하세요. ID를 순서대로 반환합니다:

```go
users, err := model.Query[models.User]().OrderBy("name").Limit(10).Get(r)
// ...
posts, err := model.Query[models.Post]().WhereIn("user_id", model.Keys(users)).Get(r)
```

<!-- `Pluck`, `Value`, and the aggregates take the type of the column's values as a type argument, because Go can't infer the type from the column's name: -->
Go는 열 이름으로 타입을 추론할 수 없으므로, `Pluck`, `Value` 및 집계 함수는 열 값의 타입을 타입 인수로 받습니다:

```go
titles, err := model.Query[models.Post]().OrderBy("title").Pluck[string](r, "title")
votes, err := model.Query[models.Post]().Where("user_id", "=", user.ID).Sum[int64](r, "votes")
```

<!-- When no post matches, the database returns NULL for an average, a smallest value, or a largest value. If no post may match, ask for a pointer, such as `Avg[*float64]`, which is then `nil`. -->
일치하는 게시물이 없으면 데이터베이스는 평균, 최솟값 또는 최댓값으로 NULL을 반환합니다. 일치하는 게시물이 없을 수도 있다면 `Avg[*float64]`와 같이 포인터를 요청하세요. 이 경우 값은 `nil`가 됩니다.

<!-- A model query reads every column, so its rows fill the whole struct. To read only some of the columns, total rows by group, or map rows into another type, start with [`db.Table`](queries.md) instead. To filter by another model's rows, use that model's query as a [subquery](#subqueries). -->
모델 쿼리는 모든 열을 읽으므로, 반환된 행은 구조체 전체를 채웁니다. 일부 열만 읽거나, 그룹별로 행을 집계하거나, 행을 다른 타입으로 매핑하려면 대신 [`db.Table`](queries.md)로 시작하세요. 다른 모델의 행을 기준으로 필터링하려면 해당 모델의 쿼리를 [subquery](#subqueries)로 사용하세요.

<!-- Sometimes one list combines two sets of posts, such as the popular posts and the drafts. `Union` adds a second model query's rows to the first. Call `Latest` or `OrderBy` after the union, so the order applies to all of the posts together: -->
인기 게시물과 초안처럼 두 게시물 집합을 하나의 목록으로 합치는 경우가 있습니다. `Union`는 두 번째 모델 쿼리의 행을 첫 번째 모델 쿼리에 추가합니다. 모든 게시물에 정렬 순서가 함께 적용되도록 합집합 연산 후에 `Latest` 또는 `OrderBy`를 호출하세요:

```go
posts, err := model.Query[models.Post]().
	Where("votes", ">", 100).
	Union(model.Query[models.Post]().WhereNull("published_at")).
	Latest("id").
	Get(r)
```

<!-- A model query is a value, like a `db.Table` query. Each clause returns a new query and leaves the one you call it on unchanged, so you may keep a query in a variable and build several queries from it. -->
모델 쿼리는 `db.Table` 쿼리처럼 값입니다. 각 절은 새 쿼리를 반환하고 해당 절을 호출한 쿼리는 변경하지 않으므로, 쿼리를 변수에 저장하고 이를 바탕으로 여러 쿼리를 만들 수 있습니다.

<a name="subqueries"></a>
<!-- ### Subqueries -->
### Subqueries

<!-- A filter sometimes depends on another model's rows, such as the posts by users who are banned. `Select` turns a model query into a subquery that reads the columns you name, which `WhereIn`, `WhereExists`, and the other [subquery clauses](queries.md#subqueries-and-exists) of a model query or a `db.Table` query take: -->
차단된 사용자가 작성한 게시물처럼, 필터가 다른 모델의 행에 의존하는 경우가 있습니다. `Select`는 모델 쿼리를 지정한 열을 읽는 서브쿼리로 변환하며, 모델 쿼리나 `db.Table` 쿼리의 `WhereIn`, `WhereExists` 및 기타 [subquery clauses](queries.md#subqueries-and-exists)에서 이 서브쿼리를 받습니다:

```go
banned := model.Query[models.User]().Where("banned", "=", true).Select("id")

posts, err := model.Query[models.Post]().WhereIn("user_id", banned).Get(r)
```

<!-- The subquery runs inside the outer query as part of one statement, so the users never load into your application. `Select` [checks its columns](#column-names-are-checked) against the model's fields, as every other clause does. -->
서브쿼리는 하나의 구문에 포함되어 외부 쿼리 안에서 실행되므로, 사용자는 애플리케이션에 로드되지 않습니다. `Select`는 다른 모든 절과 마찬가지로 모델의 필드와 대조하여 [checks its columns](#column-names-are-checked).

<a name="column-names-are-checked"></a>
<!-- ### Column names are checked -->
### Column names are checked

<!-- A clause names its columns as strings, such as `"votes"`, so a typo would otherwise reach the database. A model query checks each column against the model's fields when you add the clause, and panics when the model has no such column: -->
절에서는 `"votes"`처럼 열 이름을 문자열로 지정하므로, 별도의 검사가 없다면 오타가 데이터베이스까지 전달됩니다. 모델 쿼리는 절을 추가할 때 각 열을 모델의 필드와 대조하여 확인하며, 모델에 해당 열이 없으면 패닉을 발생시킵니다:

```text
model: Post has no column "vots": its columns are id, user_id, title, body, votes, published_at, created_at, updated_at
```

<!-- A typo is a mistake in your code, so the first test that runs the query finds it. A column name from a request would panic too, so check a sort parameter against the columns you allow before you pass it to a clause. -->
오타는 코드의 실수이므로, 해당 쿼리를 실행하는 첫 번째 테스트에서 발견됩니다. 요청에서 가져온 열 이름도 패닉을 일으킬 수 있으므로, 정렬 매개변수를 절에 전달하기 전에 허용한 열과 대조하여 확인하세요.

<!-- To filter by another table, join the table and prefix its columns with the table's name. A column without a prefix belongs to the model: -->
다른 테이블을 기준으로 필터링하려면 해당 테이블을 조인하고 그 테이블의 열에 테이블 이름을 접두사로 붙이세요. 접두사가 없는 열은 모델에 속합니다:

```go
posts, err := model.Query[models.Post]().
	Join("users", "users.id", "=", "user_id").
	Where("users.active", "=", true).
	Get(r)
```

<!-- The check skips raw SQL, such as `WhereRaw("extract(dow from created_at) = 1")`. -->
검사에서는 `WhereRaw("extract(dow from created_at) = 1")`와 같은 원시 SQL을 건너뜁니다.

<a name="comparing-models"></a>
<!-- ### Comparing models -->
### Comparing models

<!-- Sometimes you hold two models and need to know whether they're the same row, such as whether a comment's author also wrote the post. `model.Is` takes two pointers to models. A loaded `belongs_to` or `has_one` [relationship](model-relationships.md) field is already a pointer, so you may pass the field directly: -->
댓글 작성자가 게시물도 작성했는지 확인하는 경우처럼, 두 모델을 가지고 있을 때 이들이 같은 행인지 알아야 하는 경우가 있습니다. `model.Is`는 모델을 가리키는 포인터 두 개를 받습니다. 로드된 `belongs_to` 또는 `has_one` [relationship](model-relationships.md) 필드는 이미 포인터이므로, 필드를 직접 전달할 수 있습니다:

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

<!-- `Is` compares the models' IDs and ignores their other fields, so a model you changed in memory still matches the row you read. `Is` returns false when either pointer is nil or either model has a zero ID. To check a model's values, as a test does, compare the structs with `==` or `cmp.Diff` instead. -->
`Is`는 모델의 ID를 비교하고 다른 필드는 무시하므로, 메모리에서 변경한 모델도 읽어 온 행과 여전히 일치합니다. `Is`는 어느 한쪽 포인터가 nil이거나 어느 한쪽 모델의 ID가 0이면 false를 반환합니다. 테스트에서처럼 모델의 값을 확인하려면 대신 `==` 또는 `cmp.Diff`로 구조체를 비교하세요.

<a name="ordering-results"></a>
<!-- ### Ordering results -->
### Ordering results

<!-- A list page usually shows its rows in a set order, such as the most popular posts first. `OrderBy` sorts by a column, smallest first, and `OrderByDesc` sorts largest first. Each later order sorts the rows that the earlier ones leave tied: -->
목록 페이지는 보통 가장 인기 있는 게시물을 먼저 보여 주는 식으로 정해진 순서에 따라 행을 표시합니다. `OrderBy`는 열을 기준으로 작은 값부터 정렬하고, `OrderByDesc`는 큰 값부터 정렬합니다. 뒤에 오는 정렬 조건은 앞선 정렬 조건에서 동률인 행을 정렬합니다:

```go
posts, err := model.Query[models.Post]().
	OrderByDesc("votes").
	OrderBy("title").
	Get(r)
```

<!-- To show the newest rows first, pass a timestamp column to `Latest`. `Oldest` sorts the other way: -->
최신 행을 먼저 표시하려면 `Latest`에 타임스탬프 열을 전달하세요. `Oldest`는 반대 방향으로 정렬합니다:

```go
posts, err := model.Query[models.Post]().Latest("created_at").Limit(10).Get(r)
```

<!-- To show a list a page at a time, with links to the other pages, [paginate](pagination.md) the query with `Paginate` in place of `Get`. -->
다른 페이지로 이동하는 링크와 함께 목록을 한 페이지씩 표시하려면, `Get` 대신 `Paginate`를 사용하여 쿼리를 [paginate](pagination.md)하세요.

<a name="scopes"></a>
<!-- ### Scopes -->
### Scopes

<!-- You'll often filter by the same conditions in many places, such as posts that are popular or published. A scope gives those conditions a name. Write it as a function that takes the query and returns it, next to the model, and apply it with `Scope`: -->
인기가 있거나 게시된 게시물처럼 여러 곳에서 같은 조건으로 필터링하는 경우가 많습니다. 스코프는 이러한 조건에 이름을 붙입니다. 모델 옆에 쿼리를 받아 반환하는 함수로 작성하고, `Scope`로 적용하세요:

```go
// models/post.go
func Popular(q *model.Builder[Post]) *model.Builder[Post] {
	return q.Where("votes", ">", 100)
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

<!-- A scope that takes arguments, such as the user whose posts you want, is a function that returns a scope: -->
게시물을 조회하려는 사용자와 같은 인수를 받는 스코프는 스코프를 반환하는 함수입니다:

```go
func By(userID int64) func(*model.Builder[Post]) *model.Builder[Post] {
	return func(q *model.Builder[Post]) *model.Builder[Post] {
		return q.Where("user_id", "=", userID)
	}
}
```

<!-- For a clause that depends on input, such as a search box, use `When`. It applies its function only when its condition is true: -->
검색창처럼 입력에 따라 달라지는 절에는 `When`를 사용하세요. 조건이 참일 때만 해당 함수를 적용합니다:

```go
search := r.Query("search")

posts, err := model.Query[models.Post]().
	When(search != "", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.Where("title", "like", "%"+search+"%")
	}).
	Get(r)
```

<a name="chunking-and-streaming"></a>
<!-- ### Chunking and streaming -->
### Chunking and streaming

<!-- Code that cleans up old posts or backfills a column may need to work through tens of thousands of rows, more than you want to hold in memory at once. Instead, read the rows in pages. `ChunkByID` reads the models in pages ordered by their ID, and each page starts after the last ID of the page before, so the loop may change or delete the rows it reads. For example, a function that a [command](console.md) calls takes the context as its first argument and passes the context to each query: -->
오래된 게시물을 정리하거나 열의 기존 데이터를 채우는 코드는 한 번에 메모리에 담아 두기에는 많은 수만 개의 행을 처리해야 할 수 있습니다. 대신 행을 페이지 단위로 읽으세요. `ChunkByID`는 모델을 ID순으로 정렬된 페이지 단위로 읽으며, 각 페이지는 이전 페이지의 마지막 ID 다음부터 시작하므로 루프에서 읽은 행을 변경하거나 삭제할 수 있습니다. 예를 들어, [command](console.md)가 호출하는 함수는 컨텍스트를 첫 번째 인수로 받아 각 쿼리에 전달합니다:

```go
func DeleteUnvotedPosts(ctx context.Context) error {
	unvoted := model.Query[models.Post]().Where("votes", "=", 0)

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

<!-- `LazyByID` reads the same pages and yields one model at a time, as in `for post, err := range unvoted.LazyByID(ctx, 100)`. `ChunkByIDDesc` and `LazyByIDDesc` walk the IDs from highest to lowest, so the newest rows come first. -->
`LazyByID`는 동일한 페이지를 읽고 `for post, err := range unvoted.LazyByID(ctx, 100)`처럼 한 번에 모델 하나를 반환합니다. `ChunkByIDDesc`와 `LazyByIDDesc`는 ID를 큰 값부터 작은 값 순으로 순회하므로 가장 최근 행이 먼저 나옵니다.

<!-- `Chunk` reads pages in the query's own order, such as the most popular posts first. Each page skips as many posts as the pages before it held. If the loop deletes posts, or changes the columns that the query filters or orders by, later pages would skip some rows, so use `ChunkByID` for that work. `Chunk`, `ChunkByID`, and `LazyByID` load the query's [relationships](model-relationships.md#eager-loading) into every page. -->
`Chunk`는 가장 인기 있는 게시물부터 읽는 것처럼 쿼리 자체의 순서에 따라 페이지를 읽습니다. 각 페이지는 앞선 페이지들에 포함된 게시물 수만큼 게시물을 건너뜁니다. 루프에서 게시물을 삭제하거나 쿼리가 필터링 또는 정렬에 사용하는 열을 변경하면 이후 페이지에서 일부 행을 건너뛰게 되므로, 이런 작업에는 `ChunkByID`를 사용하세요. `Chunk`, `ChunkByID`, `LazyByID`는 쿼리의 [relationships](model-relationships.md#eager-loading)를 모든 페이지에 로드합니다.

<!-- `Cursor` runs one query and yields each model as the database returns it, so your application holds only one model at a time. `Cursor` loads no relationships, and the query stays open until the loop ends, so keep the loop's work short. -->
`Cursor`는 쿼리 하나를 실행하고 데이터베이스가 각 모델을 반환할 때마다 해당 모델을 반환하므로, 애플리케이션은 한 번에 모델 하나만 보유합니다. `Cursor`는 관계를 로드하지 않으며 루프가 끝날 때까지 쿼리가 열린 상태로 유지되므로, 루프 내 작업은 짧게 유지하세요.

<a name="finding-a-model-from-a-route"></a>
<!-- ## Finding a model from a route -->
## Finding a model from a route

<!-- A route that shows or changes one model usually takes its key in the URL, such as `/posts/42`. `model.FromRoute` finds the model that the route parameter refers to: -->
모델 하나를 표시하거나 변경하는 라우트는 보통 `/posts/42`처럼 URL로 해당 모델의 키를 받습니다. `model.FromRoute`는 라우트 매개변수가 가리키는 모델을 찾습니다:

```go
// routes/web.go
route.Get("/posts/{post}", posts.Show).Name("posts.show")
```

```go
func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

<!-- `FromRoute` parses the parameter to the type of the model's `ID` field. A key with no row responds with a 404, and so does a parameter that doesn't parse, such as `/posts/hello`. -->
`FromRoute`는 매개변수를 모델의 `ID` 필드 타입으로 파싱합니다. 키에 해당하는 행이 없으면 404로 응답하며, `/posts/hello`처럼 파싱할 수 없는 매개변수도 마찬가지입니다.

<!-- When you already have the ID, such as a post's `UserID`, pass the ID to `model.Find`: -->
게시물의 `UserID`처럼 ID를 이미 가지고 있다면 해당 ID를 `model.Find`에 전달하세요:

```go
author, err := model.Find[models.User](r, post.UserID)
```

<a name="customizing-the-key"></a>
<!-- ### Customizing the key -->
### Customizing the key

<!-- A blog may link to its posts by slug, such as `/blog/hello-world`, rather than by ID. If every route should find posts by slug, give the model a `RouteKeyName` method that names the column. `FromRoute` then finds the post whose `slug` holds the parameter: -->
블로그는 ID 대신 `/blog/hello-world`처럼 슬러그로 게시물에 링크할 수 있습니다. 모든 라우트에서 슬러그로 게시물을 찾아야 한다면, 열 이름을 지정하는 `RouteKeyName` 메서드를 모델에 추가하세요. 그러면 `FromRoute`는 `slug`에 해당 매개변수 값이 들어 있는 게시물을 찾습니다:

```go
// models/post.go
func (Post) RouteKeyName() string { return "slug" }
```

<!-- To link to the post, pass `model.RouteKey`, which returns the value of the column that `RouteKeyName` names, or the ID for a model without the method: -->
게시물에 링크하려면 `model.RouteKey`를 전달하세요. 이는 `RouteKeyName`가 지정하는 열의 값을 반환하며, 해당 메서드가 없는 모델의 경우 ID를 반환합니다:

```go
return web.RedirectRoute("posts.show", "post", model.RouteKey(&post)) // /posts/hello-world
```

<!-- Sometimes only one route finds the model by another column, such as a public blog page that finds posts by slug while the admin pages keep using the ID. Name the column after a colon in the route's path, and `model.FromRoute` finds the model by that column automatically: -->
관리자 페이지에서는 계속 ID를 사용하는 반면 공개 블로그 페이지에서는 슬러그로 게시물을 찾는 경우처럼, 하나의 라우트에서만 다른 열로 모델을 찾을 때가 있습니다. 라우트 경로에서 콜론 뒤에 열 이름을 지정하면 `model.FromRoute`이 해당 열로 모델을 자동으로 찾습니다:

```go
// routes/web.go
route.Get("/blog/{post:slug}", posts.Show).Name("blog.show")
```

<!-- You may also pass the column directly to `model.FromRouteBy`, which parses the parameter to the type of that column's field: -->
`model.FromRouteBy`에 열을 직접 전달할 수도 있으며, 이 경우 매개변수를 해당 열의 필드 타입으로 파싱합니다:

```go
post, err := model.FromRouteBy[models.Post](r, "post", "slug")
```

<!-- Some routes should only find some of the posts, such as a public page that shows only published posts. A query has `FromRoute` and `FromRouteBy` methods too, so the query's clauses apply, and a draft responds with a 404: -->
게시된 게시물만 보여 주는 공개 페이지처럼, 일부 라우트에서는 특정 게시물만 찾아야 합니다. 쿼리에도 `FromRoute` 및 `FromRouteBy` 메서드가 있으므로 쿼리의 조건이 적용되며, 초안에 대해서는 404 응답을 반환합니다:

```go
post, err := model.Query[models.Post]().Scope(models.Published).FromRoute(r, "post")
```

<a name="nested-models"></a>
<!-- ### Nested models -->
### Nested models

<!-- In a nested route such as `/users/{user}/posts/{post}`, find the post through the user's [relationship](model-relationships.md#querying-related-models). A request for another user's post then gets a 404, as a missing post does, so your application never shows one user's post under another user's URL, and two users may each own a post with the slug `hello-world`: -->
`/users/{user}/posts/{post}`과 같은 중첩 라우트에서는 사용자의 [relationship](model-relationships.md#querying-related-models)을 통해 게시물을 찾으세요. 그러면 다른 사용자의 게시물을 요청할 때도 존재하지 않는 게시물을 요청할 때처럼 404 응답을 받습니다. 따라서 애플리케이션이 한 사용자의 게시물을 다른 사용자의 URL 아래에 표시하는 일은 없으며, 두 사용자가 각각 슬러그가 `hello-world`인 게시물을 소유할 수 있습니다:

```go
func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	post, err := model.Related[models.Post](&user, "posts").FromRoute(r, "post")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

<!-- Through a `belongs_to_many` relationship, such as `/teams/{team}/members/{user}`, the same call finds only the team's own members. -->
`/teams/{team}/members/{user}`과 같은 `belongs_to_many` 관계를 통해 동일한 호출로 해당 팀에 속한 구성원만 찾습니다.

<a name="creating-models"></a>
<!-- ## Creating models -->
## Creating models

<!-- Besides reading rows, your application adds new ones, such as a post that a user wrote. `model.Create` inserts a model and sets its fields to the row that the database stored. Afterward, the model holds its new ID, its [timestamps](#timestamps), and the [database's defaults](#database-defaults): -->
애플리케이션은 행을 읽는 것 외에도 사용자가 작성한 게시물과 같은 새 행을 추가합니다. `model.Create`은 모델을 삽입하고 데이터베이스에 저장된 행의 값으로 모델의 필드를 설정합니다. 이후 모델에는 새 ID, [timestamps](#timestamps) 및 [database's defaults](#database-defaults)이 들어 있습니다:

```go
post := models.Post{Title: "My first post"}
if err := model.Create(r, &post); err != nil {
	return web.Fail(err)
}

return web.RedirectRoute("posts.show", "post", post.ID)
```

<!-- When a write breaks a unique index, such as a second user with an email address that's taken, `db.IsUniqueViolation(err)` returns true for the error. Check it when you'd rather tell the user what went wrong than fail the request. -->
이미 사용 중인 이메일 주소로 두 번째 사용자를 추가하는 경우처럼 쓰기 작업이 고유 인덱스를 위반하면, `db.IsUniqueViolation(err)`은 해당 오류에 대해 true를 반환합니다. 요청을 실패로 처리하기보다 사용자에게 무엇이 잘못되었는지 알려 주고 싶을 때 이를 확인하세요.

<a name="taking-values-from-a-form"></a>
<!-- ### Taking values from a form -->
### Taking values from a form

<!-- Most creates take their values from a form, and a request can send fields that your form never showed. If your application wrote every field a request sent, a request could add `votes=1000` or make its user an administrator. Instead, the struct literal you write decides which columns a request may set. [Validate](validation.md) the input into a form struct of its own, then copy the fields you allow into the model: -->
대부분의 생성 작업은 폼에서 값을 가져오며, 요청은 폼에 표시된 적 없는 필드도 전송할 수 있습니다. 애플리케이션이 요청으로 전송된 모든 필드를 기록한다면, 요청이 `votes=1000`을 추가하거나 해당 사용자를 관리자로 만들 수 있습니다. 대신 직접 작성하는 구조체 리터럴이 요청에서 설정할 수 있는 열을 결정합니다. 입력을 별도의 폼 구조체로 [Validate](validation.md)한 다음, 허용하는 필드를 모델에 복사하세요:

```go
package posts

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type StorePost struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

func (StorePost) Rules() validation.Rules {
	return validation.Rules{
		"title": {rule.Required, rule.Max(255)},
		"body":  {rule.Required},
	}
}

func Store(r *web.Request) *web.Response {
	var form StorePost
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	post := models.Post{Title: form.Title, Body: &form.Body}
	if err := model.Create(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", "post", post.ID)
}
```

<!-- Whatever the request sends, it can't set a column that the handler doesn't copy, such as `votes`. Don't validate input into the model struct itself, because then the request may set every field of the model. -->
요청에서 무엇을 보내든, `votes`처럼 핸들러가 복사하지 않는 열은 설정할 수 없습니다. 입력을 모델 구조체 자체에 검증하여 넣지 마세요. 그렇게 하면 요청에서 모델의 모든 필드를 설정할 수 있기 때문입니다.

<a name="creating-many-models"></a>
<!-- ### Creating many models -->
### Creating many models

<!-- Sometimes one action creates several rows, such as an import that adds a few posts at once. `model.CreateMany` creates each model in a slice as `model.Create` does, all in one transaction. If any insert fails, none of the rows stay, and the slice keeps the values it had before the call: -->
한 번에 게시물 몇 개를 추가하는 가져오기 작업처럼, 하나의 작업이 여러 행을 생성하는 경우가 있습니다. `model.CreateMany`는 `model.Create`와 같은 방식으로 슬라이스의 각 모델을 생성하며, 이 모든 작업을 하나의 트랜잭션에서 수행합니다. 삽입이 하나라도 실패하면 어떤 행도 남지 않으며, 슬라이스는 호출 전의 값을 유지합니다:

```go
posts := []models.Post{
	{Title: "Release notes", UserID: user.ID},
	{Title: "Upgrade guide", UserID: user.ID},
}
if err := model.CreateMany(r, posts); err != nil {
	return web.Fail(err)
}

// posts[0].ID and posts[1].ID hold the new IDs.
```

<!-- For thousands of rows, such as in a seeder, `model.InsertMany` is faster, because it writes the rows with multi-row inserts. `InsertMany` doesn't read the rows back, so the models keep a zero ID. It also runs no [hooks](#hooks) and dispatches no [events](#events). -->
시더에서처럼 수천 개의 행을 다룰 때는 `model.InsertMany`가 더 빠릅니다. 다중 행 삽입으로 행을 쓰기 때문입니다. `InsertMany`는 행을 다시 읽지 않으므로 모델의 ID는 0으로 유지됩니다. 또한 [hooks](#hooks)를 실행하지 않고 [events](#events)도 발송하지 않습니다.

<!-- To learn more about creating a model through a relationship, such as a comment on a post, check out the model relationships guide's section on [creating related models](model-relationships.md#creating-related-models). -->
게시물의 댓글처럼 관계를 통해 모델을 생성하는 방법을 더 알아보려면 모델 관계 가이드의 [creating related models](model-relationships.md#creating-related-models) 섹션을 확인하세요.

<a name="finding-or-creating-models"></a>
<!-- ### Finding or creating models -->
### Finding or creating models

<!-- Sometimes you want a row that may already exist, such as the tag a user types into a post's form. Here's a `Tag` model, whose `slug` column has a unique index: -->
사용자가 게시물 폼에 입력하는 태그처럼, 이미 존재할 수도 있는 행이 필요한 경우가 있습니다. 다음은 `slug` 열에 고유 인덱스가 있는 `Tag` 모델입니다:

```go
// models/tag.go
type Tag struct {
	ID        int64     `json:"id"`
	Slug      string    `json:"slug"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}
```

<!-- `model.FirstOrCreate` takes two sets of values. It returns the first model whose columns equal the first set, and when no row matches, it creates a model from both sets. In this handler, a `StoreTag` form struct holds the tag's name, such as `Go Tips`, and its slug, such as `go-tips`: -->
`model.FirstOrCreate`는 두 값 집합을 받습니다. 열의 값이 첫 번째 집합과 일치하는 첫 번째 모델을 반환하며, 일치하는 행이 없으면 두 집합으로 모델을 생성합니다. 이 핸들러에서는 `StoreTag` 폼 구조체에 `Go Tips`와 같은 태그 이름과 `go-tips`와 같은 슬러그를 저장합니다:

```go
package tags

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Store(r *web.Request) *web.Response {
	var form StoreTag
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	tag, _, err := model.FirstOrCreate[models.Tag](r,
		db.Values{"slug": form.Slug},
		db.Values{"name": form.Name},
	)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(tag)
}
```

<!-- The slug finds an existing tag, and a new tag gets both the slug and the name. When a new row needs no values beyond the ones that find it, pass `nil` as the second set. -->
슬러그로 기존 태그를 찾으며, 새 태그에는 슬러그와 이름이 모두 설정됩니다. 새 행에 해당 행을 찾는 데 사용하는 값 외에 다른 값이 필요하지 않으면 두 번째 집합으로 `nil`를 전달하세요.

<!-- `model.UpdateOrCreate` takes the same arguments. When it finds the row, `UpdateOrCreate` writes the second set of values to the row, as [`model.Update`](#updating-models) does, instead of returning the row unchanged: -->
`model.UpdateOrCreate`는 동일한 인수를 받습니다. 행을 찾으면 `UpdateOrCreate`는 행을 그대로 반환하는 대신, [`model.Update`](#updating-models)처럼 두 번째 값 집합을 해당 행에 씁니다:

```go
tag, _, err := model.UpdateOrCreate[models.Tag](r,
	db.Values{"slug": form.Slug},
	db.Values{"name": form.Name},
)
```

<!-- Both functions also return whether they created the model. For example, a sign-in with a social account might find the user by email, and send a welcome email only to a user it just created: -->
두 함수 모두 모델을 생성했는지 여부도 반환합니다. 예를 들어 소셜 계정으로 로그인할 때 이메일로 사용자를 찾고, 방금 생성한 사용자에게만 환영 이메일을 보낼 수 있습니다:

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

<!-- Give the columns that find the row a unique index, such as on `slug`. When two requests add the same tag at once, the index makes the second insert fail, and the second call returns the tag that the first call created. Without the index, you get two tags. -->
행을 찾는 데 사용하는 컬럼에 고유 인덱스를 지정하세요. 예를 들면 `slug`에 지정할 수 있습니다. 두 요청이 동시에 같은 태그를 추가하면 인덱스 때문에 두 번째 삽입이 실패하고, 두 번째 호출은 첫 번째 호출이 생성한 태그를 반환합니다. 인덱스가 없으면 태그가 두 개 생깁니다.

<a name="upserts"></a>
<!-- ### Upserts -->
### Upserts

<!-- When you import a batch of rows, such as products from a supplier's feed in a nightly command, some of the products may already exist. `model.Upsert` inserts the models in one statement and updates the rows that already exist. For example, here's a `Product` model whose `sku` column has a unique index: -->
매일 밤 실행하는 명령에서 공급업체의 피드로부터 제품을 가져오는 것처럼 여러 행을 일괄 가져올 때는 일부 제품이 이미 존재할 수 있습니다. `model.Upsert`는 하나의 구문으로 모델을 삽입하고 이미 존재하는 행을 업데이트합니다. 예를 들어 다음은 `sku` 컬럼에 고유 인덱스가 있는 `Product` 모델입니다:

```go
// models/product.go
type Product struct {
	ID        int64     `json:"id"`
	SKU       string    `json:"sku"`
	Name      string    `json:"name"`
	Price     int64     `json:"price"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}
```

<!-- An import command's function passes `Upsert` the products, the columns that identify an existing row, and the columns to update: -->
가져오기 명령의 함수는 `Upsert`에 제품, 기존 행을 식별하는 컬럼, 업데이트할 컬럼을 전달합니다:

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

<!-- `Upsert` inserts a product with a new SKU. For a SKU that exists, `Upsert` updates `name`, `price`, and `updated_at`, and keeps the rest of the row. The identifying columns need a unique index, such as on `sku`. When you pass no update columns, `Upsert` updates every column except the ID, `created_at`, and the identifying columns. -->
`Upsert`는 새 SKU를 가진 제품을 삽입합니다. 이미 존재하는 SKU의 경우 `Upsert`는 `name`, `price`, `updated_at`를 업데이트하고 행의 나머지 부분은 유지합니다. 행을 식별하는 컬럼에는 고유 인덱스가 필요합니다. 예를 들면 `sku`에 지정할 수 있습니다. 업데이트할 컬럼을 전달하지 않으면 `Upsert`는 ID, `created_at`, 행을 식별하는 컬럼을 제외한 모든 컬럼을 업데이트합니다.

<!-- `Upsert` writes the rows without reading them back, so the models you pass keep a zero ID. -->
`Upsert`는 행을 쓴 뒤 다시 읽어 오지 않으므로 전달한 모델의 ID는 0으로 유지됩니다.

<a name="replicating-models"></a>
<!-- ### Replicating models -->
### Replicating models

<!-- Sometimes a new row shares most of its columns with a row you already have, such as a billing address that matches the shipping address. `model.Replicate` returns a copy of a model whose ID and timestamps are zero. Change the fields that differ, then create the copy: -->
배송 주소와 일치하는 청구 주소처럼 새 행의 컬럼 대부분이 기존 행과 같을 때가 있습니다. `model.Replicate`는 ID와 타임스탬프가 제로 값인 모델 복사본을 반환합니다. 다른 필드를 변경한 다음 복사본을 생성하세요:

```go
billing := model.Replicate(shipping)
billing.Kind = "billing"

if err := model.Create(r, &billing); err != nil {
	return web.Fail(err)
}
```

<!-- The copy gets its own ID and timestamps when you create it. The copy holds none of the relationships or counts that `shipping` loaded, because a relationship such as the address's orders belongs to the original row. -->
복사본을 생성하면 자체 ID와 타임스탬프가 지정됩니다. 주소에 연결된 주문과 같은 관계는 원래 행에 속하므로, 복사본에는 `shipping`가 로드한 관계나 개수가 포함되지 않습니다.

<!-- To leave a column out of the copy, such as delivery instructions that only apply to shipping, set its field to the zero value. The new row then gets NULL, or the column's default for a field tagged `db:",default"`: -->
배송에만 적용되는 배송 지침처럼 복사본에서 제외할 컬럼이 있다면 해당 필드를 제로 값으로 설정하세요. 그러면 새 행에는 NULL이 들어가거나, `db:",default"` 태그가 지정된 필드라면 해당 컬럼의 기본값이 들어갑니다:

```go
billing := model.Replicate(shipping)
billing.Kind = "billing"
billing.Instructions = nil
```

<a name="updating-models"></a>
<!-- ## Updating models -->
## Updating models

<!-- When a user edits their post, your application only needs to write the columns they changed. `model.Update` writes the columns you name, along with `updated_at`, then sets those fields on the model to the values that the database stored. For example, this handler finds the post from the route and changes its title from an `UpdatePost` form struct, which validates the input as `StorePost` does: -->
사용자가 자신의 게시물을 수정할 때 애플리케이션은 변경된 컬럼만 기록하면 됩니다. `model.Update`는 지정한 컬럼을 `updated_at`와 함께 기록한 다음, 모델의 해당 필드를 데이터베이스에 저장된 값으로 설정합니다. 예를 들어 다음 핸들러는 라우트에서 게시물을 찾아 `UpdatePost` 폼 구조체의 값으로 제목을 변경합니다. 이 구조체는 `StorePost`와 같은 방식으로 입력을 검증합니다:

```go
package posts

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Update(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	var form UpdatePost
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &post, db.Values{"title": form.Title}); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", "post", post.ID)
}
```

<!-- The model's other fields keep their current values, including changes you made to the struct and didn't write. When the row is gone, `Update` returns a `*db.NotFoundError`. -->
모델의 다른 필드는 구조체에서 변경했지만 기록하지 않은 값까지 포함하여 현재 값을 유지합니다. 행이 사라진 경우 `Update`는 `*db.NotFoundError`를 반환합니다.

<!-- Sometimes you need to change many rows at once, such as publishing every draft. Loading each post only to update it would run a query per post, so call `Update` on a query instead. The query's `Update` sets `updated_at` too, and returns how many rows it changed: -->
모든 초안을 게시하는 경우처럼 여러 행을 한 번에 변경해야 할 때가 있습니다. 업데이트만 하려고 각 게시물을 불러오면 게시물마다 쿼리가 실행되므로, 대신 쿼리에서 `Update`를 호출하세요. 쿼리의 `Update`는 `updated_at`도 설정하고 변경한 행 수를 반환합니다:

```go
published, err := model.Query[models.Post]().
	WhereNull("published_at").
	Update(r, db.Values{"published_at": date.Now(r)})
```

<a name="saving-every-column"></a>
<!-- ### Saving every column -->
### Saving every column

<!-- When your code has changed several fields of a model, listing each column in `db.Values` would repeat every change. Instead, `model.Save` writes every column except the ID and `created_at`, sets `updated_at`, and reads the stored row back: -->
코드에서 모델의 여러 필드를 변경했다면 `db.Values`에 각 컬럼을 나열하는 것은 모든 변경 사항을 반복해서 적는 셈입니다. 대신 `model.Save`는 ID와 `created_at`를 제외한 모든 컬럼을 기록하고, `updated_at`를 설정한 다음 저장된 행을 다시 읽어옵니다:

```go
published := date.Now(r)
post.Title = "Release notes"
post.PublishedAt = &published

err := model.Save(r, &post)
```

<!-- `Save` only updates rows. It returns an error for a model with a zero ID, so use `model.Create` for a new model. -->
`Save`는 행을 업데이트하기만 합니다. ID가 0인 모델에는 오류를 반환하므로 새 모델에는 `model.Create`를 사용하세요.

<a name="incrementing-a-column"></a>
<!-- ### Incrementing a column -->
### Incrementing a column

<!-- A counter such as a post's votes goes up with every reader's vote, and two votes can arrive at the same time. `model.Increment` adds to the column in the database, as `votes = votes + 1`, so two requests that increment at once don't overwrite each other. The model then holds the count the database stored: -->
게시물의 투표 수 같은 카운터는 독자가 투표할 때마다 증가하며, 두 표가 동시에 들어올 수도 있습니다. `model.Increment`는 `votes = votes + 1`와 같이 데이터베이스에서 컬럼의 값을 증가시키므로, 동시에 값을 증가시키는 두 요청이 서로의 결과를 덮어쓰지 않습니다. 그러면 모델은 데이터베이스에 저장된 카운트 값을 갖게 됩니다:

```go
err := model.Increment(r, &post, "votes", 1)
err = model.Decrement(r, &post, "votes", 1)
```

<!-- `Increment` and `Decrement` write `updated_at` too, and run [hooks](#hooks) and [events](#events) as `model.Update` does. To change every matching row, call `Increment` or `Decrement` on a query, which returns how many rows changed: -->
`Increment`와 `Decrement`는 `updated_at`도 기록하며, `model.Update`와 같은 방식으로 [hooks](#hooks)와 [events](#events)를 실행합니다. 조건에 일치하는 모든 행을 변경하려면 쿼리에서 `Increment` 또는 `Decrement`를 호출하세요. 이 호출은 변경된 행 수를 반환합니다:

```go
changed, err := model.Query[models.Post]().Where("user_id", "=", user.ID).Increment(r, "votes", 1)
```

<!-- `Increment` and `Decrement` add whole numbers. For another change that SQL computes, such as raising a rating by 10%, set the column with `db.Raw`, as in `db.Values{"rating": db.Raw("rating * ?", 1.1)}`. -->
`Increment`와 `Decrement`는 정수를 더합니다. 평점을 10% 올리는 것처럼 SQL이 계산하는 다른 변경을 수행하려면 `db.Values{"rating": db.Raw("rating * ?", 1.1)}`처럼 `db.Raw`로 컬럼을 설정하세요.

<a name="reloading-from-the-database"></a>
<!-- ### Reloading from the database -->
### Reloading from the database

<!-- When a query update or another request changes a row, the model you hold still has the old values. `model.Refresh` reads the model's row again and replaces the struct's fields with the stored values. It also reloads each relationship the model holds, so a post that holds its comments holds the comments the database has now: -->
쿼리 업데이트나 다른 요청으로 행이 변경되어도 현재 가지고 있는 모델에는 이전 값이 그대로 남아 있습니다. `model.Refresh`는 모델의 행을 다시 읽고 구조체의 필드를 저장된 값으로 바꿉니다. 모델이 가지고 있는 각 관계도 다시 로드하므로, 댓글을 가지고 있는 게시물에는 현재 데이터베이스에 있는 댓글이 담깁니다:

```go
if err := model.Refresh(r, &post); err != nil {
	return web.Fail(err)
}
```

<!-- If you'd rather keep the model you hold and read the stored row beside it, such as to compare the two, use `model.Fresh`, which returns a new model without relationships. When the row is gone, both functions return a `*db.NotFoundError`: -->
두 모델을 비교하는 경우처럼 현재 가지고 있는 모델을 유지하면서 저장된 행을 별도로 읽으려면 `model.Fresh`를 사용하세요. 이 함수는 관계가 없는 새 모델을 반환합니다. 행이 사라진 경우 두 함수 모두 `*db.NotFoundError`를 반환합니다:

```go
stored, err := model.Fresh(r, &post)
```

<a name="deleting-models"></a>
<!-- ## Deleting models -->
## Deleting models

<!-- When a user deletes a post they wrote, pass the post to `model.Delete`, which deletes the post's row. When the row is already gone, such as when two requests delete the same post, `Delete` returns a `*db.NotFoundError`: -->
사용자가 자신이 작성한 게시물을 삭제할 때는 게시물을 `model.Delete`에 전달하세요. 이 함수는 게시물의 행을 삭제합니다. 두 요청이 같은 게시물을 삭제하는 경우처럼 행이 이미 사라졌다면 `Delete`는 `*db.NotFoundError`를 반환합니다:

```go
func Destroy(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.index")
}
```

<!-- Sometimes you know the IDs of the posts to delete, such as the posts a user checks in a bulk action. Pass the IDs to `model.Destroy`. It reads each post and deletes it as `model.Delete` does, in one transaction, so each post runs its [`Deleting` hook](#hooks) and dispatches its [`Deleted` event](#events). It returns how many posts it deleted, and skips an ID with no row: -->
사용자가 일괄 작업에서 선택한 게시물처럼 삭제할 게시물의 ID를 알고 있는 경우도 있습니다. ID를 `model.Destroy`에 전달하세요. 이 함수는 하나의 트랜잭션에서 각 게시물을 읽고 `model.Delete`와 같은 방식으로 삭제하므로, 각 게시물은 자신의 [`Deleting` hook](#hooks)를 실행하고 [`Deleted` event](#events)를 디스패치합니다. 삭제한 게시물 수를 반환하며, 해당하는 행이 없는 ID는 건너뜁니다:

```go
deleted, err := model.Destroy[models.Post](r, form.PostIDs...)
```

<!-- To delete many rows without loading them, such as every draft, call `Delete` on a query. The query's `Delete` returns how many rows it deleted: -->
모든 초안처럼 많은 행을 로드하지 않고 삭제하려면 쿼리에서 `Delete`를 호출하세요. 쿼리의 `Delete`는 삭제한 행 수를 반환합니다:

```go
deleted, err := model.Query[models.Post]().WhereNull("published_at").Delete(r)
```

<a name="models-in-transactions"></a>
<!-- ## Models in transactions -->
## Models in transactions

<!-- Some actions write several rows that must all stay or all go, such as a reader's vote and the post's count of votes. Every function in the `model` package runs on the database that its context carries. Inside [`db.Transaction`](database.md#transactions), the function's context carries the transaction, so pass that context to the writes that belong to the transaction. For example, this handler records a reader's vote with a `Vote` model that has `ID`, `PostID`, and `CreatedAt` fields, then adds the vote to the post's count. If either write fails, neither write stays: -->
독자의 투표와 게시물의 투표 수처럼, 어떤 작업은 여러 행을 기록하며 이 행들은 모두 유지되거나 모두 취소되어야 합니다. `model` 패키지의 모든 함수는 해당 컨텍스트에 담긴 데이터베이스에서 실행됩니다. [`db.Transaction`](database.md#transactions) 내부에서는 함수의 컨텍스트에 트랜잭션이 담겨 있으므로, 트랜잭션에 속하는 쓰기 작업에 해당 컨텍스트를 전달하세요. 예를 들어 이 핸들러는 `ID`, `PostID`, `CreatedAt` 필드를 가진 `Vote` 모델로 독자의 투표를 기록한 다음 게시물의 투표 수에 해당 투표를 더합니다. 두 쓰기 작업 중 하나라도 실패하면 어느 쓰기 작업의 결과도 남지 않습니다:

```go
func Vote(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		vote := models.Vote{PostID: post.ID}
		if err := model.Create(ctx, &vote); err != nil {
			return err
		}

		return model.Update(ctx, &post, db.Values{"votes": db.Raw("votes + ?", 1)})
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

<!-- A write that receives `r` instead of `ctx` runs outside the transaction and doesn't roll back with the transaction. Your own functions join the transaction too, when you pass them `ctx`. -->
`ctx` 대신 `r`를 받는 쓰기 작업은 트랜잭션 외부에서 실행되며 트랜잭션과 함께 롤백되지 않습니다. 직접 작성한 함수도 `ctx`를 전달받으면 트랜잭션에 참여합니다.

<a name="serializing-models"></a>
<!-- ## Serializing models -->
## Serializing models

<!-- You may return a model from a handler with `web.JSON`, or pass it to an [Inertia](inertia.md) page, and every field encodes under its `json` tag. A [relationship](model-relationships.md#relationships-in-json) encodes only when you load it, as long as its tag has `omitzero`. -->
핸들러에서 `web.JSON`으로 모델을 반환하거나 [Inertia](inertia.md) 페이지에 전달할 수 있으며, 모든 필드는 해당 `json` 태그에 지정된 이름으로 인코딩됩니다. [relationship](model-relationships.md#relationships-in-json)는 태그에 `omitzero`가 있으면 로드한 경우에만 인코딩됩니다.

<!-- To keep a column on the server, such as a password hash, a remember token, or an internal note, tag its field `json:"-"`. A [`crypt.Encrypted`](encryption.md#encrypting-model-columns) field without that tag makes the model fail to encode, so an encrypted secret can't reach the browser by accident: -->
비밀번호 해시, 로그인 유지 토큰, 내부 메모와 같은 컬럼을 서버에만 유지하려면 해당 필드에 `json:"-"` 태그를 지정하세요. 이 태그가 없는 [`crypt.Encrypted`](encryption.md#encrypting-model-columns) 필드가 있으면 모델 인코딩이 실패하므로 암호화된 비밀 정보가 실수로 브라우저에 전달될 수 없습니다:

```go
// models/user.go
type User struct {
	ID            int64     `json:"id"`
	Name          string    `json:"name"`
	Email         string    `json:"email"`
	Password      string    `json:"-"`
	RememberToken *string   `json:"-"`
	InternalNotes *string   `json:"-"`
	CreatedAt     time.Time `json:"created_at"`
}
```

<!-- The standard `json` tag options work as they do on any Go struct, such as `omitzero` to leave out an empty value, or a name in camel case such as `json:"createdAt"`. -->
표준 `json` 태그 옵션은 다른 Go 구조체에서와 동일하게 작동합니다. 예를 들어 `omitzero`로 빈 값을 제외하거나, `json:"createdAt"`처럼 카멜 케이스 이름을 사용할 수 있습니다.

<!-- When a page needs a different shape than the model, such as a public profile that shows only a user's name, declare a struct for the response and copy the fields into it: -->
사용자의 이름만 표시하는 공개 프로필처럼 페이지에 모델과 다른 형태가 필요한 경우, 응답용 구조체를 선언하고 필드를 복사하세요:

```go
type PublicProfile struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
}

func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(PublicProfile{ID: user.ID, Name: user.Name})
}
```

<a name="hooks"></a>
<!-- ## Hooks -->
## Hooks

<!-- Some rules apply to every write of a model, wherever the write comes from, such as a slug that always follows an article's title, or a locked article that nobody may change. A hook is a method on the model's pointer type that runs inside each write of the model, before the row changes. A hook may change the values that the write stores. It may also return an error to stop the write, and the caller then gets that error. Implement only the hooks you need: -->
항상 게시글 제목을 따르는 슬러그나 누구도 변경할 수 없는 잠긴 게시글처럼, 쓰기가 어디에서 시작되든 모델의 모든 쓰기에 적용되는 규칙이 있습니다. 훅은 모델의 포인터 타입에 정의된 메서드로, 모델을 쓸 때마다 해당 쓰기 작업 내부에서 행이 변경되기 전에 실행됩니다. 훅은 쓰기 작업이 저장할 값을 변경할 수 있습니다. 또한 오류를 반환하여 쓰기를 중단할 수 있으며, 이 경우 호출자는 해당 오류를 받습니다. 필요한 훅만 구현하세요:

```go
// models/article.go
package models

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/laravel/go-framework/db"
)

var ErrLocked = errors.New("the article is locked")

type Article struct {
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
| `Creating(ctx)` | The model about to be inserted | Before an insert. The insert writes the changes the hook makes to the model |
| `Updating(ctx, values)` | The model as it was, and the columns about to be written | Before an update. The update writes the entries the hook adds to `values` or changes |
| `Deleting(ctx)` | The model | Before the delete |
-->
| 훅 | 전달받는 값 | 실행 시점 |
| --- | --- | --- |
| `Creating(ctx)` | 삽입될 모델 | 삽입 전. 삽입 시 훅이 모델에 적용한 변경 사항을 기록함 |
| `Updating(ctx, values)` | 기존 상태의 모델과 곧 기록할 열 | 업데이트 전. 업데이트는 훅이 `values`에 추가하거나 변경한 항목을 기록함 |
| `Deleting(ctx)` | 모델 | 삭제 전 |

<!-- The slug needs both hooks. `Creating` sets the slug on the new model, and `Updating` sets the slug again when the title changes. While `Updating` runs, the model still holds its old fields, and `model.Update` writes only the columns it names. So the hook reads the new title from `values`, not from `a.Title`. For `model.Save`, `values` holds every column. -->
슬러그에는 두 훅이 모두 필요합니다. `Creating`는 새 모델에 슬러그를 설정하고, `Updating`는 제목이 변경되면 슬러그를 다시 설정합니다. `Updating`가 실행되는 동안 모델은 여전히 이전 필드 값을 가지고 있으며, `model.Update`는 지정한 열만 씁니다. 따라서 훅은 `a.Title`가 아니라 `values`에서 새 제목을 읽습니다. `model.Save`의 경우 `values`에 모든 열이 들어 있습니다.

<!-- When a handler passes a hook's error to `web.Fail`, Laravel responds with a `500`, as it does for any other error. To respond to a locked article with a `409` instead, check `errors.Is(err, models.ErrLocked)` and return `web.Abort(http.StatusConflict)`. You may also give the error a [status of its own](errors.md#errors-with-their-own-status) with a `StatusCode` method. -->
핸들러가 훅의 오류를 `web.Fail`에 전달하면 Laravel은 다른 오류와 마찬가지로 `500`로 응답합니다. 잠긴 게시글에 대해 대신 `409`로 응답하려면 `errors.Is(err, models.ErrLocked)`를 확인하고 `web.Abort(http.StatusConflict)`를 반환하세요. `StatusCode` 메서드로 오류에 [status of its own](errors.md#errors-with-their-own-status)를 부여할 수도 있습니다.

<!-- The hook and the write run in one transaction, and the hook's `ctx` carries that transaction. Run the hook's own queries with `ctx`, such as an insert into an audit table, so those queries roll back when the write fails. -->
훅과 쓰기 작업은 하나의 트랜잭션에서 실행되며, 훅의 `ctx`는 해당 트랜잭션을 전달합니다. 감사 테이블에 삽입하는 것처럼 훅 자체에서 수행하는 쿼리는 `ctx`를 사용하여 실행하세요. 그러면 쓰기 작업이 실패할 때 해당 쿼리도 롤백됩니다.

<!-- Query writes, `model.Upsert`, and `model.InsertMany` change rows without reading them as models, so they skip hooks, as the [table of writes](#which-writes-run-hooks) shows. -->
쿼리 쓰기 작업, `model.Upsert`, `model.InsertMany`는 행을 모델로 읽지 않고 변경하므로, [table of writes](#which-writes-run-hooks)에 나와 있듯이 훅을 건너뜁니다.

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- Hooks run inside a write. Sometimes you want to react to a write without changing the code that makes it, such as sending a welcome email when a user signs up. After each write of one model, Laravel dispatches a `model.Created`, `model.Updated`, or `model.Deleted` [event](events.md) with the write's context. Each event's type argument is the model, so a listener for new users takes a `model.Created[models.User]`: -->
훅은 쓰기 작업 내부에서 실행됩니다. 사용자가 가입할 때 환영 이메일을 보내는 경우처럼, 쓰기 작업을 수행하는 코드를 변경하지 않고 해당 작업에 반응하고 싶을 때가 있습니다. Laravel은 단일 모델에 대한 각 쓰기 작업 후에 해당 작업의 컨텍스트와 함께 `model.Created`, `model.Updated` 또는 `model.Deleted` [event](events.md)를 디스패치합니다. 각 이벤트의 타입 인자는 모델이므로 새 사용자를 위한 리스너는 `model.Created[models.User]`를 받습니다:

```go
// listeners/send_welcome_email.go
package listeners

import (
	"context"

	"github.com/laravel/go-framework/model"

	"app/models"
)

func SendWelcomeEmail(ctx context.Context, e model.Created[models.User]) error {
	// Send the welcome email to e.Model.Email...

	return nil
}
```

<!-- Then register the listener in `listeners.All`: -->
그런 다음 `listeners.All`에 리스너를 등록하세요:

```go
// listeners/listeners.go
var All = []laravel.Listener{
	laravel.Listen(SendWelcomeEmail),
}
```

<!-- Each event has a `Model` field. In `Created` and `Updated`, `Model` holds the row as the database stored it, and in `Deleted`, `Model` holds the model whose row is gone. When the write runs inside a [transaction](#models-in-transactions), the listener waits until the transaction commits and doesn't run after a rollback, so the email never goes out for a user who doesn't exist. A listener registered with [`laravel.ListenAtDispatch`](events.md#running-listeners-in-the-transaction) runs during the write instead, so its own writes roll back with the transaction. -->
각 이벤트에는 `Model` 필드가 있습니다. `Created`와 `Updated`에서 `Model`는 데이터베이스에 저장된 그대로의 행을 담고 있으며, `Deleted`에서 `Model`는 행이 삭제된 모델을 담고 있습니다. 쓰기 작업이 [transaction](#models-in-transactions) 내부에서 실행되면 리스너는 트랜잭션이 커밋될 때까지 기다리고 롤백 후에는 실행되지 않으므로, 존재하지 않는 사용자에게 이메일이 전송되는 일은 없습니다. [`laravel.ListenAtDispatch`](events.md#running-listeners-in-the-transaction)로 등록한 리스너는 대신 쓰기 작업 중에 실행되므로, 리스너 자체의 쓰기 작업도 트랜잭션과 함께 롤백됩니다.

<!-- Sometimes a listener only cares about one column, such as telling a user's previous email address that the address changed. `Updated` has a `Changes` field that lists each column the write changed. Each `model.Change` holds the column's name in `Column` and the column's values before and after the write in `Old` and `New`. To find one column's change, call `Changed`: -->
사용자의 이전 이메일 주소로 주소가 변경되었음을 알리는 경우처럼, 리스너가 하나의 열에만 관심을 갖는 경우도 있습니다. `Updated`에는 쓰기 작업으로 변경된 각 열을 나열하는 `Changes` 필드가 있습니다. 각 `model.Change`는 `Column`에 열 이름을, `Old`와 `New`에 각각 쓰기 작업 전후의 열 값을 담고 있습니다. 특정 열의 변경 사항을 찾으려면 `Changed`를 호출하세요:

```go
func NotifyPreviousEmail(ctx context.Context, e model.Updated[models.User]) error {
	change, ok := e.Changed("email")
	if !ok {
		return nil
	}

	// Tell change.Old.(string), the previous address, that the account
	// now uses e.Model.Email...

	return nil
}
```

<a name="muting-events"></a>
<!-- ### Muting events -->
### Muting events

<!-- Sometimes you need to write models without dispatching events, such as in a [seeder](seeding.md) that shouldn't send welcome emails. Pass the writes a context from `event.Muted`. Hooks still run, so a slug that `Creating` sets is still written: -->
환영 이메일을 보내면 안 되는 [seeder](seeding.md)에서처럼 이벤트를 디스패치하지 않고 모델을 기록해야 할 때가 있습니다. 쓰기 작업에 `event.Muted`의 컨텍스트를 전달하세요. 훅은 계속 실행되므로 `Creating`에서 설정하는 슬러그는 그대로 기록됩니다:

```go
// database/seeders/users.go
package seeders

import (
	"context"

	"github.com/laravel/go-framework/event"
	"github.com/laravel/go-framework/model"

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

<!-- Then list the seeder in `seeders.All` as `{Name: "users", Run: users}`, as the [seeding guide](seeding.md) describes. -->
그런 다음 [seeding guide](seeding.md)의 설명에 따라 `seeders.All`에 시더를 `{Name: "users", Run: users}`로 등록하세요.

<a name="which-writes-run-hooks"></a>
<!-- ### Which writes run hooks and events -->
### Which writes run hooks and events

<!-- Hooks and events run for the writes of one model. Query writes, `model.Upsert`, and `model.InsertMany` change rows without loading them, so they run neither. This table lists each write and the hook and event it runs: -->
훅과 이벤트는 단일 모델의 쓰기 작업에서 실행됩니다. 쿼리 쓰기 작업, `model.Upsert`, `model.InsertMany`는 행을 로드하지 않고 변경하므로 훅과 이벤트 모두 실행하지 않습니다. 다음 표에는 각 쓰기 작업과 해당 작업이 실행하는 훅 및 이벤트가 나와 있습니다:

<!--
| Write | Hook | Event |
| --- | --- | --- |
| `model.Create`, `model.CreateMany`, `model.CreateRelated`, and `model.CreateManyRelated` | `Creating` | `Created` |
| `model.FirstOrCreate` | `Creating` when it inserts | `Created` when it inserts |
| `model.UpdateOrCreate` | `Creating` when it inserts, or `Updating` when it finds the row | `Created` or `Updated` |
| `model.Update` and `model.Save` | `Updating` | `Updated` |
| `model.Delete` and `model.Destroy` | `Deleting` | `Deleted` for each model |
| `model.Upsert`, `model.InsertMany`, and `Update` and `Delete` on a query | None | None |
-->
| 쓰기 | 훅 | 이벤트 |
| --- | --- | --- |
| `model.Create`, `model.CreateMany`, `model.CreateRelated` 및 `model.CreateManyRelated` | `Creating` | `Created` |
| `model.FirstOrCreate` | 삽입 시 `Creating` | 삽입 시 `Created` |
| `model.UpdateOrCreate` | 삽입할 때는 `Creating`, 행을 찾을 때는 `Updating` | `Created` 또는 `Updated` |
| `model.Update` 및 `model.Save` | `Updating` | `Updated` |
| `model.Delete` 및 `model.Destroy` | `Deleting` | 각 모델에 대해 `Deleted` |
| 쿼리에서 `model.Upsert`, `model.InsertMany` 및 `Update`와 `Delete` | 없음 | 없음 |

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In your tests, create rows with [factories](factories.md), send a request, and check the database with `AssertModelExists` and `AssertModelMissing`. Your application's `tests.New` [refreshes the database](testing.md#refreshing-the-database), so each test starts with empty tables: -->
테스트에서는 [factories](factories.md)로 행을 생성하고, 요청을 보낸 다음, `AssertModelExists` 및 `AssertModelMissing`로 데이터베이스를 확인하세요. 애플리케이션의 `tests.New` [refreshes the database](testing.md#refreshing-the-database)이므로 각 테스트는 빈 테이블로 시작합니다:

```go
// tests/feature/posts_test.go
func TestUsersCanDeleteTheirPosts(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	post := client.Create(factories.Post.For("user", user))

	client.ActingAs(&user).Delete(fmt.Sprintf("/posts/%d", post.ID)).AssertRedirect("/posts")

	client.AssertModelMissing(&post)
}
```

<!-- Each test's IDs depend on the rows it creates, so compare with the IDs of the models a factory returned, such as `post.ID`, rather than with a number such as `1`. To learn more about database assertions, check out the testing guide's section on [database assertions](testing.md#database-assertions). -->
각 테스트의 ID는 해당 테스트에서 생성하는 행에 따라 달라지므로, `1` 같은 숫자 대신 `post.ID`처럼 팩토리가 반환한 모델의 ID와 비교하세요. 데이터베이스 어설션에 대해 자세히 알아보려면 테스트 가이드의 [database assertions](testing.md#database-assertions) 섹션을 확인하세요.
