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
Laravelには、通常のGo構造体でデータベースを操作するためのオブジェクトリレーショナルマッパー（ORM）が組み込まれています。各テーブルに対応するモデルを使い、定型的なSQLを書かずにレコードの取得、挿入、更新、削除ができます。

<!-- A model is a Go struct that represents a row in a database table. Embed `model.Model` so Laravel tracks which connection returned the row and which [relationships](model-relationships.md#reading-loaded-relationships) you've loaded. You define the columns yourself, including the primary key and timestamps. -->
モデルは、データベーステーブルの行を表す Go の構造体です。`model.Model` を埋め込むと、Laravel は行を返した接続と、読み込んだ [relationships](model-relationships.md#reading-loaded-relationships) を追跡します。主キーとタイムスタンプを含むカラムは、自分で定義します。

<!-- Before getting started, [configure your database](database.md#configuration) and create the model's table with a [migration](migrations.md). Models live in your application's `models` package, one file per model, alongside the included `User` model: -->
始める前に [configure your database](database.md#configuration) に従ってデータベースを設定し、[migration](migrations.md) でモデルのテーブルを作成してください。モデルはアプリケーションの `models` パッケージに、標準の `User` モデルとともに、1モデル1ファイルで配置します。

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
null許容のカラムにはポインタ（`*string`、`*time.Time`）を使い、Goは `NULL` を `nil` として読み取ります。`db:",default"` タグは [database default](#database-defaults) を持つカラムを示し、レコード作成時に省略してデータベースが割り当てた値を受け取れるようにします。`User` フィールドはデータベースのカラムではなく、投稿者への [relationship](model-relationships.md#belongs-to) を定義します。

<!-- You can query a model directly from a route handler. Every `model` function takes a `context.Context` carrying your application's database connection, and `*web.Request` implements `context.Context`: -->
ルートハンドラからモデルを直接クエリできます。すべての `model` 関数は、アプリケーションのデータベース接続を持つ `context.Context` を受け取り、`*web.Request` は `context.Context` を実装しています。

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
`Get` は `[]models.Post` を返します。一致する行がない場合は `nil` ではなく空のスライスを返すため、JSONレスポンスは `null` ではなく `[]` にシリアライズされます。

<a name="declaring-models"></a>
<!-- ## Declaring models -->
## Declaring models

<!-- Declare an `ID` field and a field for each additional [column](#defining-fields). Each field's Go type determines how Laravel reads and writes the column. The embedded `model.Model` adds no database columns or JSON fields. -->
`ID` フィールドと、追加する [column](#defining-fields) ごとにフィールドを宣言します。各フィールドの Go の型によって、Laravel がカラムを読み書きする方法が決まります。埋め込まれた `model.Model` は、データベースカラムや JSON フィールドを追加しません。

<!-- You may also query and save a struct without `model.Model`. In that case, Laravel can only tell a relationship was loaded when its field is non-nil, and `model.Is` compares primary keys alone. -->
`model.Model` を使わずに構造体をクエリして保存することもできます。その場合、Laravel はリレーションのフィールドが nil でない場合にのみ、そのリレーションが読み込まれたことを判別でき、`model.Is` は主キーのみを比較します。

<!-- Models serialize to JSON using standard `json` struct tags. To control which fields appear in JSON and Inertia responses, check out [Serializing models](#serializing-models). -->
モデルは標準の `json` 構造体タグでJSONにシリアライズされます。JSONやInertiaレスポンスに含めるフィールドを制御するには、[Serializing models](#serializing-models) を参照してください。

<a name="table-and-column-names"></a>
<!-- ### Table and column names -->
### Table and column names

<!-- Laravel infers table and column names by convention, so most models require no overrides: -->
Laravelは規約からテーブル名とカラム名を推論するため、ほとんどのモデルで上書きは不要です。

<!--
| Convention | Rule | Override |
| --- | --- | --- |
| Table | The struct's name in snake case, made plural: `BlogPost` is `blog_posts`, and `Category` is `categories` | Implement `TableName() string` |
| Column | The field's name in snake case: `UserID` is `user_id`, `PublishedAt` is `published_at`, and `GitHubToken` is `git_hub_token` | `db:"is_admin"` tag on the field |
| Non-column field | Ignored by the ORM | `db:"-"`, or a `model` tag for a [relationship](model-relationships.md) |
-->
| 規約 | ルール | オーバーライド |
| --- | --- | --- |
| テーブル | 構造体名をスネークケースにして複数形にしたもの：`BlogPost` は `blog_posts`、`Category` は `categories` | `TableName() string` を実装する |
| カラム | フィールド名をスネークケースにしたもの：`UserID` は `user_id`、`PublishedAt` は `published_at`、`GitHubToken` は `git_hub_token` | フィールドの `db:"is_admin"` タグ |
| カラムに対応しないフィールド | ORM によって無視される | `db:"-"`、または [relationship](model-relationships.md) 用の `model` タグ |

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
Laravel は、`ID` フィールドの型と `db` タグから、新しい主キーの生成方法を決定します。ほとんどのテーブルでは、データベースによって割り当てられる自動インクリメントの `int64` キーを使用します:

<!--
| Key field | New keys |
| --- | --- |
| `int64`, `int32`, and other integer types | Assigned by the database (for example, the auto-incrementing column created by `table.ID()`) |
| `uuid.UUID` | `Create`, `FirstOrCreate`, `InsertMany`, and `Upsert` generate a time-ordered version 7 UUID when zero (tag `db:",default"` to let the database assign one instead) |
| `string` tagged `db:",uuid"` | Generates a version 7 UUID string when empty |
| `string` tagged `db:",ulid"` | Generates a 26-character ULID string when empty |
| Plain `string` or custom type | Must be provided explicitly when creating the model |
-->
| キーフィールド | 新しいキー |
| --- | --- |
| `int64`、`int32`、およびその他の整数型 | データベースによって割り当てられる（たとえば、`table.ID()` によって作成される自動インクリメント列） |
| `uuid.UUID` | `Create`、`FirstOrCreate`、`InsertMany`、`Upsert`は、ゼロ値の場合に時系列順のバージョン7 UUIDを生成します（代わりにデータベースに割り当てさせるには、タグ`db:",default"`を指定します） |
| `db:",uuid"` タグが付いた `string` | 空の場合、バージョン 7 の UUID 文字列を生成 |
| `db:",ulid"` タグが付いた `string` | 空の場合、26 文字の ULID 文字列を生成 |
| 通常の `string` またはカスタム型 | モデルの作成時に明示的に指定する必要があります |

<!-- If you set a `uuid.UUID`, `db:",uuid"`, or `db:",ulid"` key yourself before creating the model, Laravel preserves your value. A custom key type that implements `encoding.TextUnmarshaler` (like `uuid.UUID`) lets [`model.FromRoute`](#finding-a-model-from-a-route) parse it from route parameters. -->
モデルを作成する前に `uuid.UUID`、`db:",uuid"`、または `db:",ulid"` のキーを自分で設定した場合、Laravel はその値を保持します。`encoding.TextUnmarshaler` を実装するカスタムキー型（`uuid.UUID` など）を使用すると、[`model.FromRoute`](#finding-a-model-from-a-route) がルートパラメータからそのキーを解析できます。

<a name="defining-fields"></a>
<!-- ### Defining fields -->
### Defining fields

<!-- Use pointers (`*T`) for nullable columns, and tag columns that have a database default value with `db:",default"` so you can omit them when creating records. -->
null を許容するカラムにはポインタ（`*T`）を使用し、データベースのデフォルト値を持つカラムには `db:",default"` タグを付けることで、レコードの作成時にそのカラムを省略できます。

<!-- For example, an `Invoice` model might combine numbers, exact decimals, calendar dates, IP addresses, and timestamps: -->
たとえば、`Invoice` モデルには数値、正確な十進数、暦日、IPアドレス、タイムスタンプを組み合わせられます。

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
Laravelは次のフィールド型を標準でサポートします（null許容カラムには、いずれもポインタ `*T` として使用できます）。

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
| Goの型 | インポート | カラムの種類 |
| --- | --- | --- |
| `int64`、`int32`、およびその他の整数型 | 組み込み | 符号付き整数と符号なし整数 |
| `float32`, `float64` | 組み込み | 浮動小数点数 |
| `numeric.Decimal` | `go.laravel.com/numeric` | 正確な [decimals](database.md#dates-times-and-decimals)（金額、レート） |
| `bool` | 組み込み | 真偽値 |
| `string`、またはカスタム文字列型 | 組み込み | テキスト / `VARCHAR`、および [enum columns](#enum-columns) |
| `[]byte` | 組み込み | バイナリ / `BLOB` / `BYTEA` |
| `time.Time` | `time` | タイムスタンプ (`TIMESTAMPTZ` / `TIMESTAMP`) |
| `date.Date` | `go.laravel.com/date` | 暦日 |
| `uuid.UUID` | `uuid` | [UUIDs](database.md#enums-uuids-and-ip-addresses) |
| `netip.Addr` | `net/netip` | [IP addresses](database.md#enums-uuids-and-ip-addresses) |
| `db.JSON[T]` | `go.laravel.com/db` | [JSON columns](#json-columns) |
| `db.Vector` | `go.laravel.com/db` | ベクトル埋め込み（`pgvector` / MariaDB） |
| `crypt.Encrypted[T]` | `go.laravel.com/crypt` | [Encrypted columns](encryption.md#encrypting-model-columns) |

<!-- Custom types that implement `driver.Valuer` and `sql.Scanner` also work directly as model fields. When several models share columns such as `CreatedAt` and `UpdatedAt`, you may group them into an embedded struct; its fields map to columns as if declared directly on the model. -->
`driver.Valuer` と `sql.Scanner` を実装するカスタム型も、モデルフィールドとして直接使えます。複数のモデルで `CreatedAt` や `UpdatedAt` などのカラムを共有する場合は、埋め込み構造体にまとめられます。そのフィールドは、モデルに直接宣言した場合と同様にカラムへ対応付けられます。

<a name="database-defaults"></a>
<!-- ### Database defaults -->
### Database defaults

<!-- By default, `model.Create` writes every column, including fields left at their zero value. When a column has a database default (like a `status` column defaulting to `'draft'`), writing Go's zero value would overwrite the default with `""`. -->
デフォルトでは、`model.Create` はゼロ値のままのフィールドも含め、すべてのカラムに書き込みます。カラムにデータベースのデフォルト値がある場合（`status` カラムのデフォルト値が `'draft'` である場合など）、Go のゼロ値を書き込むと、デフォルト値が `""` で上書きされます。

<!-- Tag those fields with `db:",default"`. When a tagged field holds its zero value, `model.Create` omits the column from the `INSERT` so the database default applies, then reads the stored value back into the struct: -->
これらのフィールドに `db:",default"` タグを付けます。タグ付きのフィールドがゼロ値の場合、`model.Create` は `INSERT` からそのカラムを省略してデータベースのデフォルト値が適用されるようにし、その後、保存された値を構造体に読み戻します。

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
フィールドを明示的に設定すると（`Order{Status: "paid"}`）、代わりに指定した値が書き込まれます。`db:"state,default"` のように、`default` をカスタムのカラム名と組み合わせることもできます。

<!-- Because Go cannot distinguish an explicit zero value from an omitted field, use a pointer when you need to write a zero value to a defaulted column (for example, `Active *bool` when `active` defaults to `true`): `nil` uses the database default, while a pointer to `false` writes `false`. -->
Go は明示的なゼロ値と省略されたフィールドを区別できないため、デフォルト値が設定されたカラムにゼロ値を書き込む必要がある場合は、ポインタを使用します（たとえば、`active` のデフォルト値が `true` の場合は `Active *bool`）。`nil` はデータベースのデフォルト値を使用し、`false` へのポインタは `false` を書き込みます。

<a name="timestamps"></a>
<!-- ### Timestamps -->
### Timestamps

<!-- If your model defines `CreatedAt` and `UpdatedAt` fields (as `time.Time` or `*time.Time` to match [`table.Timestamps()`](schema.md#column-types)), Laravel populates both automatically on `model.Create` and refreshes `UpdatedAt` on every update. If you explicitly set a timestamp before creating a model, Laravel preserves your value, which is useful when importing historical records. -->
モデルに [`table.Timestamps()`](schema.md#column-types) に対応する `time.Time` または `*time.Time` 型の `CreatedAt` と `UpdatedAt` フィールドがあると、Laravelは `model.Create` 時に両方を自動設定し、更新のたびに `UpdatedAt` を更新します。作成前にタイムスタンプを明示的に設定した場合はその値を保持するため、過去のレコードのインポートに便利です。

<!-- Model query methods (`Update`, `Increment`, and `Decrement`) also maintain `updated_at`. Raw [`db.Table`](queries.md) queries do not set timestamps automatically, so supply them explicitly when needed. -->
モデルのクエリメソッド（`Update`、`Increment`、`Decrement`）も `updated_at` を管理します。通常の [`db.Table`](queries.md) クエリはタイムスタンプを自動設定しないため、必要に応じて明示的に指定してください。

<a name="enum-columns"></a>
<!-- ### Enum columns -->
### Enum columns

<!-- To store an enum in a text column, define a string type with constants for each variant. Named string types read and write directly as text without extra methods: -->
列挙型をテキストカラムへ保存するには、各バリアントの定数を持つ文字列型を定義してください。名前付き文字列型は、追加のメソッドなしでテキストとして直接読み書きできます。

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
列挙型のフィールドは、`WhereEq("plan", models.Pro)` や `db.Values{"plan": models.Pro}` などのクエリや書き込みでそのまま使用できます。追加のフィールドを持つ構造化された値を保存するには、代わりに [JSON column](#json-columns) を使用します。

<a name="json-columns"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- When a column stores structured JSON data, such as user preferences or integration settings, define a struct for the shape and wrap it in [`db.JSON[T]`](database.md#json-columns-and-types-of-your-own). Back the column with `table.JSON` or `table.JSONB` in your migration: -->
ユーザー設定や連携設定など、構造化されたJSONデータをカラムに保存する場合は、その形に合う構造体を定義し、[`db.JSON[T]`](database.md#json-columns-and-types-of-your-own) で包んでください。マイグレーションでは `table.JSON` または `table.JSONB` でカラムを作成します。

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
`model.Create` は値を JSON としてシリアライズし、モデルを読み取ると、その値が `user.Preferences.V` にデコードされます。`model.Update`、`model.Query[T]().Update`、`model.FirstOrCreate`、`model.UpdateOrCreate` では、ラップされた値（またはその値へのポインタ、もしくは `validation.Sometimes` フィールド）を `db.NewJSON` でラップせずに、`db.Values` に直接渡せます。JSON ドキュメント全体を置き換えずに、ネストされた単一のキーをその場で更新するには、[`model.Update`](#updating-models) で矢印表記（`column->key`）を使用します。`model.Update` を呼び出すと、SQL で変更を書き込み、構造体のカラムを再読み込みします。一方、クエリで `Update` を呼び出すと、一致するすべての行を単一のステートメントで更新します。

```go
err := model.Update(r, &user, db.Values{"preferences->theme": "dark"})

_, err = model.Query[models.User]().
	WhereEq("id", user.ID).
	Update(r, db.Values{"preferences->notifications": false})
```

<!-- You can also filter models by JSON keys using the same arrow notation: -->
同じ矢印記法で、JSONキーによってモデルを絞り込むこともできます。

```go
darkModeUsers, err := model.Query[models.User]().
	WhereEq("preferences->theme", "dark").
	Get(r)
```

<!-- To learn more about JSON path expressions, `WhereJSONContains`, and `WhereJSONLength`, check out the [query builder's JSON columns section](queries.md#json-columns). -->
JSONパス式、`WhereJSONContains`、`WhereJSONLength` の詳細は、[query builder's JSON columns section](queries.md#json-columns) を参照してください。

<a name="values-over-several-columns"></a>
<!-- ### Values over several columns -->
### Values over several columns

<!-- When a value spans multiple columns (like a price with an amount and currency that you want to sum and index separately), define a struct holding those columns and tag the model field with `db:",embed"`: -->
値が複数のカラムにまたがる場合（金額と通貨を持つ価格で、それぞれを個別に集計したりインデックスを作成したりしたい場合など）は、それらのカラムを保持する構造体を定義し、モデルのフィールドに `db:",embed"` タグを付けます。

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
Laravelはデフォルトで、埋め込まれた各カラムにモデルフィールドのカラム名を接頭辞として付けます。そのため `Total` は `total_amount` と `total_currency`、`db:"refund,embed"` タグ付きの `Refunded` は `refund_amount` と `refund_currency` に対応します。接頭辞なしで構造体のカラム名を使うには、匿名で埋め込んでください（`struct { ID int64; Money }`）。

<!-- Passing a `Money` value populates all of its underlying columns across `model.Create`, `model.Update`, and `WhereEq`, while individual sub-columns can be filtered, ordered, or plucked directly by name: -->
`Money` 値を渡すと、`model.Create`、`model.Update`、`WhereEq` で対応する全カラムが設定されます。個別のサブカラムは名前を指定して直接絞り込み、並べ替え、値の取得ができます。

```go
order := models.Order{Total: models.Money{Amount: 1500, Currency: "USD"}}
err := model.Create(r, &order)

err = model.Update(r, &order, db.Values{"refund": models.Money{Amount: 500, Currency: "USD"}})

matching, err := model.Query[models.Order]().WhereEq("total", order.Total).Get(r)
large, err := model.Query[models.Order]().WhereGt("total_amount", 1000).Get(r)
```

<!-- JSON serialization represents embedded fields as nested objects (`"total": {"amount": 1500, "currency": "USD"}`). The `db:",embed"` tag works with [`db.Table`](queries.md) queries as well. -->
JSON シリアライズでは、埋め込みフィールドはネストされたオブジェクト（`"total": {"amount": 1500, "currency": "USD"}`）として表現されます。`db:",embed"` タグは [`db.Table`](queries.md) クエリでも使用できます。

<a name="retrieving-models"></a>
<!-- ## Retrieving models -->
## Retrieving models

<!-- Once you have declared a model and migrated its table, you can retrieve all records from the table using `model.Query` and `Get`: -->
モデルを宣言してテーブルをマイグレーションしたら、`model.Query` と `Get` でテーブルの全レコードを取得できます。

```go
posts, err := model.Query[models.Post]().Get(r)
```

<!-- For filtering, ordering, limits, or [pagination](pagination.md), chain [query builder](queries.md) clauses before calling `Get`: -->
絞り込み、並べ替え、件数制限、[pagination](pagination.md) を使うには、`Get` を呼び出す前に [query builder](queries.md) の句をチェーンしてください。

```go
posts, err := model.Query[models.Post]().
	WhereNotNull("published_at").
	Latest("published_at").
	Limit(10).
	Get(r)
```

<!-- To retrieve a single model by its primary key, call `model.Find`. If no row matches, `Find` returns a `*db.NotFoundError`, which `web.Fail` turns into a `404` response automatically: -->
主キーで1つのモデルを取得するには、`model.Find` を呼び出してください。一致する行がない場合、`Find` は `*db.NotFoundError` を返し、`web.Fail` が自動で `404` レスポンスへ変換します。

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
モデルのキーをルートパラメータから取得する場合、通常は代わりに [`model.FromRoute`](#finding-a-model-from-a-route) を使用します。これは、パラメータを解析できない場合（`/posts/hello` など）にも `404` を返します。行が見つからない場合を自分で処理するには、`db.IsNotFound(err)` を確認します。これは `*db.NotFoundError` と `sql.ErrNoRows` の両方に一致します。

<!-- To retrieve several models by their IDs in a single query, pass the IDs to `FindMany`. It returns the matching models in the query's order and skips any ID with no row: -->
複数のモデルを ID に基づいて単一のクエリで取得するには、ID を `FindMany` に渡します。一致するモデルがクエリの並び順で返され、対応する行がない ID はスキップされます。

```go
posts, err := model.Query[models.Post]().OrderBy("title").FindMany(r, form.PostIDs)
```

<!-- To retrieve the first model matching a query, call `First` (returning `*db.NotFoundError` when no row matches). When a query must match exactly one row, call `Sole` instead, which also returns `*db.MultipleRowsError` if more than one row matches: -->
クエリに一致する最初のモデルを取得するには `First` を呼び出します。一致する行がなければ `*db.NotFoundError` を返します。正確に1行だけに一致する必要がある場合は、代わりに `Sole` を使ってください。複数行に一致した場合には `*db.MultipleRowsError` も返します。

```go
post, err := model.Query[models.Post]().
	WhereGt("votes", 100).
	Latest("published_at").
	First(r)

post, err = model.Query[models.Post]().WhereEq("slug", slug).Sole(r)
```

<!-- To extract the primary keys from a slice of models, pass the slice to `model.Keys`: -->
モデルのスライスから主キーを取り出すには、スライスを `model.Keys` に渡してください。

```go
users, err := model.Query[models.User]().OrderBy("name").Limit(10).Get(r)
if err != nil {
	return web.Fail(err)
}

posts, err := model.Query[models.Post]().WhereIn("user_id", model.Keys(users)).Get(r)
```

<!-- To retrieve a single column without loading full models, call `Pluck` for a slice of values or `Value` for the first matching row's value: -->
モデル全体を読み込まず1カラムだけを取得するには、値のスライスを返す `Pluck`、または最初に一致した行の値を返す `Value` を呼び出してください。

```go
titles, err := model.Query[models.Post]().OrderBy("title").Pluck[string](r, "title")

title, err := model.Query[models.Post]().WhereEq("id", 1).Value[string](r, "title")
```

<!--
> [!NOTE]
> Model queries select every column to populate the struct. To include computed values from related rows (for example, each post's comment count), use [`WithCount` and the other relationship aggregates](model-relationships.md#counting-related-models). To select a subset of columns into a custom struct, use [`db.Table`](queries.md#retrieving-rows) instead.
-->
> [!NOTE]
> モデルクエリは、構造体に値を設定するためにすべてのカラムを選択します。関連する行から計算した値（たとえば、各投稿のコメント数）を含めるには、[`WithCount` and the other relationship aggregates](model-relationships.md#counting-related-models) を使用します。一部のカラムを選択してカスタム構造体に格納するには、代わりに [`db.Table`](queries.md#retrieving-rows) を使用します。

<a name="filtering-models"></a>
<!-- ### Filtering models -->
### Filtering models

<!-- Use the operator helpers (`WhereEq`, `WhereNe`, `WhereLt`, `WhereLe`, `WhereGt`, `WhereGe`) or `Where` with an explicit operator to narrow results. Each clause you chain combines with `AND`: -->
演算子ヘルパ（`WhereEq`、`WhereNe`、`WhereLt`、`WhereLe`、`WhereGt`、`WhereGe`）、または演算子を明示した `Where` で結果を絞り込んでください。チェーンした各句は `AND` で結合されます。

```go
posts, err := model.Query[models.Post]().
	WhereEq("user_id", user.ID).
	WhereGe("votes", 10).
	WhereNotNull("published_at").
	Get(r)
```

<!-- Model queries support the same conditions as the query builder: -->
モデルクエリはクエリビルダと同じ条件をサポートします。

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
| メソッド | カラムが次の条件を満たすモデルに一致 |
| --- | --- |
| `WhereEq`、`WhereNe`、`WhereLt`、`WhereLe`、`WhereGt`、`WhereGe` | `=`、`<>`、`<`、`<=`、`>`、または`>=`を使って`value`と比較します |
| `Where(column, operator, value)` | `=`、`<>`、`<`、`<=`、`>`、`>=`、`like`、または`not like`を使って`value`と比較します |
| `WhereIn(column, values)`、`WhereNotIn` | スライスまたは[subquery](#comparing-with-subqueries)に含まれます（または含まれません）。空のスライスは、`WhereIn`ではどの行にも一致せず、`WhereNotIn`ではすべての行に一致します |
| `WhereBetween(column, low, high)` | 2つの値の間にあります |
| `WhereNull(column)`、`WhereNotNull` | `NULL`です（または、それではありません） |
| `WhereLike(column, pattern, caseSensitive)` | `like`パターンに一致します（`OrWhereLike`、`WhereNotLike`、`OrWhereNotLike`も利用できます） |
| `WhereColumn(first, operator, second)` | 同じ行の別のカラムと比較します |
| `WherePast(column)`、`WhereFuture` | 現在時刻より前です（または後です） |
| `WhereToday(column)`、`WhereBeforeToday`、`WhereAfterToday` | UTCで今日、今日より前、または今日より後です |

<!-- Use `OrWhere` (and `OrWhereEq`, `OrWhereGt`, and so on) to join conditions with `OR`, and `WhereGroup` to wrap grouped conditions in parentheses: -->
条件を `OR` で結合するには `OrWhere`（および `OrWhereEq`、`OrWhereGt` など）を使い、条件を括弧でまとめるには `WhereGroup` を使ってください。

```go
posts, err := model.Query[models.Post]().
	WhereNotNull("published_at").
	WhereGroup(func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereGt("votes", 100).OrWhereEq("user_id", user.ID)
	}).
	Get(r)
```

<!-- Laravel validates every column name against the model's schema when you build the query and panics immediately on a typo: -->
Laravelはクエリの作成時にすべてのカラム名をモデルのスキーマと照合し、誤字があれば即座にパニックを起こします。

```text
model: Post has no column "vots": its columns are id, user_id, title, body, votes, published_at, created_at, updated_at
```

<!-- Because an unknown column panics, always validate user-supplied column names (such as sort parameters) against an allow-list before passing them to a query clause. -->
不明なカラムはパニックを起こすため、ソートパラメータなどユーザー提供のカラム名は、クエリ句に渡す前に必ず許可リストと照合して検証してください。

<!-- To filter by a joined table, prefix its columns with the table name. Unprefixed columns refer to the model's table: -->
結合したテーブルで絞り込むには、カラムにテーブル名の接頭辞を付けてください。接頭辞のないカラムはモデルのテーブルを参照します。

```go
posts, err := model.Query[models.Post]().
	Join("users", "users.id", "=", "user_id").
	WhereEq("users.active", true).
	Get(r)
```

<!-- For database-specific expressions that aren't covered by query methods, use `WhereRaw` (which skips column validation): -->
クエリメソッドで扱えないデータベース固有の式には、カラム検証をスキップする `WhereRaw` を使ってください。

```go
posts, err := model.Query[models.Post]().
	WhereGt("votes", 100).
	WhereRaw("extract(dow from created_at) = ?", 1).
	Get(r)
```

<!-- Model queries are immutable values: each clause returns a new builder without modifying the original, so you can store a base query in a variable and derive multiple queries from it. -->
モデルクエリは不変の値です。各句は元のビルダを変更せず新しいビルダを返すため、基本クエリを変数に保存し、そこから複数のクエリを派生させられます。

<a name="aggregates"></a>
<!-- ### Aggregates -->
### Aggregates

<!-- Model queries expose the same aggregate methods as [`db.Table` queries](queries.md#aggregates): `Count`, `CountDistinct`, `Exists`, `Sum`, `Avg`, `Min`, and `Max`. `Sum`, `Avg`, `Min`, and `Max` take their result type as a type argument: -->
モデルクエリは [`db.Table` queries](queries.md#aggregates) と同じ集計メソッド、`Count`、`CountDistinct`、`Exists`、`Sum`、`Avg`、`Min`、`Max` を提供します。`Sum`、`Avg`、`Min`、`Max` は結果の型を型引数として受け取ります。

```go
published, err := model.Query[models.Post]().WhereNotNull("published_at").Count(r)

hasDrafts, err := model.Query[models.Post]().WhereNull("published_at").Exists(r)

totalVotes, err := model.Query[models.Post]().Sum[int64](r, "votes")
averageVotes, err := model.Query[models.Post]().Avg[*float64](r, "votes")
topVotes, err := model.Query[models.Post]().Max[*int64](r, "votes")
```

<!-- `Sum` returns `0` when no rows match. Because SQL returns `NULL` for `Avg`, `Min`, and `Max` on an empty set, request a pointer type (`*float64` or `*int64`) when the query may match zero rows. -->
`Sum` は、一致する行がない場合に `0` を返します。空の集合に対して、SQL は `Avg`、`Min`、`Max` の結果として `NULL` を返すため、クエリに一致する行がゼロになる可能性がある場合は、ポインター型（`*float64` または `*int64`）を指定してください。

<a name="comparing-with-subqueries"></a>
<!-- ### Comparing with subqueries -->
### Comparing with subqueries

<!-- When a filter depends on values from another table or an aggregate across rows, call `Select` on a model query (or a `db.Table` query) and pass it directly to `WhereIn` or `Where` so the database evaluates it as a subquery in a single statement: -->
絞り込みが別テーブルの値や複数行の集計に依存する場合は、モデルクエリ（または `db.Table` クエリ）で `Select` を呼び、`WhereIn` または `Where` に直接渡してください。データベースが1つの文の中でサブクエリとして評価します。

```go
banned := model.Query[models.User]().WhereEq("banned", true).Select("id")

posts, err := model.Query[models.Post]().WhereIn("user_id", banned).Get(r)

average := db.Table("posts").SelectRaw("avg(votes)")

popular, err := model.Query[models.Post]().WhereGt("votes", average).Get(r)
```

<!-- `Select` validates its column names against the model's fields just like every other clause. -->
`Select` もほかの句と同様に、カラム名をモデルのフィールドと照合して検証します。

<a name="paginating-results"></a>
<!-- ### Paginating results -->
### Paginating results

<!-- For long lists of models, replace `Get` with `Paginate` to return one page of records along with pagination metadata. `r.Page` reads the current page number from the request: -->
モデルの一覧が長い場合は、`Get` を `Paginate` に置き換え、1ページ分のレコードとページネーションのメタデータを返してください。`r.Page` はリクエストから現在のページ番号を読み取ります。

```go
posts, err := model.Query[models.Post]().
	WhereNotNull("published_at").
	Latest("published_at").
	Paginate(r, r.Page(15))
```

<!-- You may also use `SimplePaginate` for previous and next links without a total row count, or `CursorPaginate` for large datasets. To learn more about rendering pagination links and customizing URLs, check out the [pagination guide](pagination.md). -->
全体の行数を数えず前後のリンクを使う場合は `SimplePaginate`、大規模なデータセットには `CursorPaginate` も使えます。リンクのレンダリングやURLのカスタマイズは [pagination guide](pagination.md) を参照してください。

<a name="scopes"></a>
<!-- ### Scopes -->
### Scopes

<!-- Scopes let you encapsulate reusable query constraints as plain functions alongside your model and apply them with `Scope`: -->
スコープは再利用するクエリ条件をモデルの隣の通常の関数にまとめ、`Scope` で適用できるようにします。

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
パラメータ付きのスコープでは、スコープ関数を返してください。

```go
func By(userID int64) func(*model.Builder[Post]) *model.Builder[Post] {
	return func(q *model.Builder[Post]) *model.Builder[Post] {
		return q.WhereEq("user_id", userID)
	}
}
```

<!-- Use [`WhereContainsIf`](queries.md#conditional-clauses) to search titles only when the visitor enters a search term. Laravel treats `%` and `_` as ordinary characters. To apply several clauses together, use `When`: -->
訪問者が検索語を入力した場合にのみタイトルを検索するには、[`WhereContainsIf`](queries.md#conditional-clauses) を使用します。Laravel は `%` と `_` を通常の文字として扱います。複数の句をまとめて適用するには、`When` を使用します。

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
[console command](console.md) やバックグラウンドジョブで数千行を処理する際は、テーブル全体をメモリに保持せず、分割してレコードを取得してください。`ChunkByID` は主キー順のページでテーブルを走査するため、反復中に安全に行を更新・削除できます。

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
`LazyByID` は内部で同じページを取得しながら、モデルを1つずつ返します（`for post, err := range unvoted.LazyByID(ctx, 100)`）。`ChunkByIDDesc` と `LazyByIDDesc` は主キーの降順で走査します。

<!-- `Chunk` pages using the query's own `OrderBy` and `OFFSET`, which is useful for read-only passes in a custom order; avoid it when mutating or deleting rows that affect the query's filter or order. `Chunk`, `ChunkByID`, and `LazyByID` all support [eager loading](model-relationships.md#eager-loading). -->
`Chunk` はクエリ自身の `OrderBy` と `OFFSET` でページ分割するため、任意の順序で読み取り専用の走査をする際に便利です。クエリの条件や順序に影響する行の更新・削除には使わないでください。`Chunk`、`ChunkByID`、`LazyByID` はすべて [eager loading](model-relationships.md#eager-loading) をサポートします。

<!-- `Cursor` executes a single query and streams one model at a time without buffering pages. It does not eager-load relationships and holds the database cursor open until iteration finishes, so keep work inside the loop brief. -->
`Cursor` は1つのクエリを実行し、ページをバッファせずモデルを1つずつストリーミングします。リレーションをEagerロードせず、反復終了までデータベースカーソルを開いたままにするため、ループ内の処理は短くしてください。

<a name="ordering-results"></a>
<!-- ### Ordering results -->
### Ordering results

<!-- Use `OrderBy` for ascending order and `OrderByDesc` for descending order. Chained calls break ties in order: -->
昇順には `OrderBy`、降順には `OrderByDesc` を使ってください。同値の場合は、チェーンした順に次の並べ替え条件が適用されます。

```go
posts, err := model.Query[models.Post]().
	OrderByDesc("votes").
	OrderBy("title").
	Get(r)
```

<!-- `Latest()` and `Oldest()` sort by `created_at`, newest or oldest first. To sort by another column, pass its name, as in `Latest("published_at")`: -->
`Latest()` と `Oldest()` は、`created_at` でそれぞれ新しい順、古い順に並べ替えます。別のカラムで並べ替えるには、`Latest("published_at")` のようにカラム名を渡します。

```go
posts, err := model.Query[models.Post]().Latest().Limit(10).Get(r)
```

<!-- To order models by a value from another table (for example, sorting users by their most recent login), pass a scalar [`db.Table`](queries.md) subquery to `OrderBySub` or `OrderBySubDesc`: -->
別のテーブルの値でモデルを並べ替えるには（たとえば、ユーザーを直近のログイン日時で並べ替える場合）、スカラーの [`db.Table`](queries.md) サブクエリを `OrderBySub` または `OrderBySubDesc` に渡します。

```go
lastLogin := db.Table("logins").
	SelectRaw("max(created_at)").
	WhereColumn("logins.user_id", "=", "users.id")

users, err := model.Query[models.User]().OrderBySubDesc(lastLogin).Get(r)
```

<!-- To sort by a relationship count, check out [ordering by a relationship count](model-relationships.md#filtering-by-the-number-of-related-models). -->
リレーションの件数で並べ替えるには、[ordering by a relationship count](model-relationships.md#filtering-by-the-number-of-related-models) を参照してください。

<!-- To sort rows in a custom domain order rather than alphabetically or numerically (like urgent support tickets before high-priority tickets), use `InOrderOf`. Rows whose value isn't in the list appear last: -->
行をアルファベット順や数値順ではなく、ドメイン固有の順序（緊急のサポートチケットを高優先度のチケットより先にするなど）で並べ替えるには、`InOrderOf` を使用します。値がリストに含まれていない行は最後に表示されます。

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
緊急のチケット、次に高優先度のチケット、最後に低・中優先度のチケットをまとめて返します。各グループ内では古い順に並びます。

<a name="comparing-models"></a>
<!-- ### Comparing models -->
### Comparing models

<!-- To check whether two model instances represent the same database row (for example, verifying whether a comment's author also wrote the post), pass pointers to `model.Is`: -->
2つのモデルインスタンスがデータベースの同じ行を表しているかどうかを確認するには（たとえば、コメントの投稿者が記事の投稿者でもあるかを確認する場合）、`model.Is` にポインターを渡します。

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
`model.Is` は、主キーとレコードを返したデータベース接続を比較します。たとえば、アーカイブデータベースのユーザーとメインデータベースのユーザーは、どちらも ID が `1` である可能性があります。Laravel はこれらを別のユーザーとして扱います。トランザクションとその親接続は同じ接続として扱われます。

<!-- Changing a field such as `Name` doesn't affect the comparison. `model.Is` returns `false` if either pointer is `nil`, either ID is zero, or only one model has a recorded connection. The connection you pass through the context still determines where subsequent queries run. -->
`Name`のようなフィールドを変更しても、比較には影響しません。いずれかのポインタが`nil`であるか、いずれかのIDがゼロであるか、一方のモデルにのみ接続が記録されている場合、`model.Is`は`false`を返します。コンテキストを通じて渡す接続によって、後続のクエリの実行先が決まることに変わりはありません。

<a name="finding-a-model-from-a-route"></a>
<!-- ## Finding a model from a route -->
## Finding a model from a route

<!-- `model.FromRoute` uses the snake-case name of the model type as the route parameter. For example, `BlogPost` reads `{blog_post}`. Here's how to load a `Post` from `/posts/{post}`: -->
`model.FromRoute`は、モデル型の名前をスネークケースにしたものをルートパラメータとして使用します。たとえば、`BlogPost`は`{blog_post}`を読み取ります。以下は、`/posts/{post}`から`Post`を読み込む方法です。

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
パラメータの名前が異なる場合は、`/articles/{article}`に対して`model.FromRoute[models.Post](r, "article")`とするように、名前を明示的に渡します。

<!-- `FromRoute` parses the parameter into the type of the model's `ID` field and returns `*db.NotFoundError` (a `404` response) when parsing fails or no row matches. When you already have a typed key (like `post.UserID`), call `model.Find` directly: -->
`FromRoute` はパラメーターをモデルの `ID` フィールドの型に解析し、解析に失敗した場合や一致する行がない場合には `*db.NotFoundError`（`404` レスポンス）を返します。すでに型付きのキー（`post.UserID` など）がある場合は、`model.Find` を直接呼び出します。

```go
author, err := model.Find[models.User](r, post.UserID)
```

<a name="customizing-the-key"></a>
<!-- ### Customizing the key -->
### Customizing the key

<!-- If every route for a model should resolve by a column other than `id` (like `slug`), implement `RouteKeyName() string` on the model: -->
モデルのすべてのルートで、`id` 以外のカラム（`slug` など）によってモデルを解決する必要がある場合は、モデルに `RouteKeyName() string` を実装します。

```go
// models/post.go
func (Post) RouteKeyName() string { return "slug" }
```

<!-- URL generation respects `RouteKeyName` automatically when you pass the model: -->
モデルを渡すと、URL生成は `RouteKeyName` を自動で反映します。

```go
return web.RedirectRoute("posts.show", &post) // /posts/hello-world
```

<!-- To bind by another column on a single route while keeping `id` elsewhere, name the column after a colon in the route path: -->
ほかのルートでは `id` を使い、特定のルートだけ別カラムでバインドするには、ルートパスのコロンの後にカラム名を指定してください。

```go
// routes/web.go
route.Get("/blog/{post:slug}", posts.Show).Name("blog.show")
```

<!-- You can also specify the column explicitly with `model.FromRouteBy`, or scope the lookup through a model query (returning `404` for records that don't match the query): -->
`model.FromRouteBy` でカラムを明示したり、モデルクエリで検索範囲を限定したりできます。クエリに一致しないレコードには `404` を返します。

```go
post, err := model.FromRouteBy[models.Post](r, "post", "slug")

post, err = model.Query[models.Post]().Scope(models.Published).FromRoute(r)
```

<a name="nested-models"></a>
<!-- ### Nested models -->
### Nested models

<!-- For nested routes such as `/users/{user}/posts/{post}`, resolve the child through the parent's [relationship](model-relationships.md#querying-related-models). A request for another user's post returns `404`, and two users can each own a post with the same slug: -->
`/users/{user}/posts/{post}` のような入れ子のルートでは、親の [relationship](model-relationships.md#querying-related-models) を通じて子を取得してください。別ユーザーの投稿へのリクエストは `404` となり、2人のユーザーがそれぞれ同じスラッグの投稿を所有できます。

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
`User`から`Post`へのリレーションが複数ある場合は、リレーション名を`Related`に渡します。ルートパラメータの名前を明示的に指定することもできます。たとえば、`model.Related[models.Post](&user, "published_posts").FromRoute(r, "article")`はユーザーの公開済み投稿の中から`{article}`を検索します。

<!-- This works across `belongs_to_many` relationships too (for example, `/teams/{team}/members/{user}`), matching only members of that team. -->
これは `belongs_to_many` リレーション（たとえば `/teams/{team}/members/{user}`）でも機能し、そのチームのメンバーだけにマッチします。

<a name="creating-models"></a>
<!-- ## Creating models -->
## Creating models

<!-- `model.Create` inserts a row and populates the struct with its generated primary key, [timestamps](#timestamps), and [database defaults](#database-defaults): -->
`model.Create` は行を挿入し、生成された主キー、[timestamps](#timestamps)、[database defaults](#database-defaults) を構造体に設定します。

```go
post := models.Post{Title: "My first post", UserID: user.ID}
if err := model.Create(r, &post); err != nil {
	return web.Fail(err)
}

return web.RedirectRoute("posts.show", &post)
```

<!-- When an insert violates a unique constraint (like a duplicate email address), `db.IsUniqueViolation(err)` returns `true` so you can return a friendly validation error instead of failing the request. -->
挿入が一意制約に違反した場合（メールアドレスの重複など）、`db.IsUniqueViolation(err)` は `true` を返すため、リクエストを失敗させる代わりに、わかりやすいバリデーションエラーを返せます。

<a name="taking-values-from-a-form"></a>
<!-- ### Taking values from a form -->
### Taking values from a form

<!-- When creating models from request input, a client can submit fields your form never rendered. Validate the request into a dedicated form struct and copy only the allowed fields into the model: -->
リクエスト入力からモデルを作成する際、クライアントはフォームに表示されていないフィールドも送信できます。専用のフォーム構造体へリクエストをバリデーションし、許可したフィールドだけをモデルにコピーしてください。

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
リクエスト入力をモデル構造体へ直接バリデーションしないでください。そうすると、クライアントが `votes` や `is_admin` などの機密性の高いカラムを設定できてしまいます。

<a name="creating-many-models"></a>
<!-- ### Creating many models -->
### Creating many models

<!-- To insert several models in a single transaction, pass a slice to `model.CreateMany`. Each record runs its [hooks](#hooks), dispatches its [events](#events), and receives its generated key; if any insert fails, the transaction rolls back and the slice stays unchanged: -->
1つのトランザクションで複数のモデルを挿入するには、スライスを `model.CreateMany` に渡してください。各レコードは [hooks](#hooks) を実行し、[events](#events) をディスパッチして、生成されたキーを受け取ります。いずれかの挿入が失敗すると、トランザクションはロールバックし、スライスは変更されません。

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
大量インポートや数千行を挿入するシーダでは、`model.InsertMany` を使ってください。生成されたキーを読み戻さず複数行の `INSERT` 文を実行し、[hooks](#hooks) と [events](#events) をスキップします。

<!-- To create models through a relationship, check out [creating related models](model-relationships.md#creating-related-models). -->
リレーションを通じてモデルを作成するには、[creating related models](model-relationships.md#creating-related-models) を参照してください。

<a name="finding-or-creating-models"></a>
<!-- ### Finding or creating models -->
### Finding or creating models

<!-- To retrieve a record matching a set of attributes or create it if no matching row exists, call `model.FirstOrCreate`. Pass the lookup attributes first and any additional attributes for new rows second (or `nil` if none are needed): -->
属性の組に一致するレコードを取得し、なければ作成するには、`model.FirstOrCreate` を呼び出してください。最初に検索用の属性、次に新しい行の追加属性を渡します。追加属性が不要なら `nil` を渡します。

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
`model.UpdateOrCreate` は同じ引数を受け取り、一致する行があると2つ目の属性の組で既存行を更新します。

```go
tag, _, err := model.UpdateOrCreate[models.Tag](r,
	db.Values{"slug": form.Slug},
	db.Values{"name": form.Name},
)
```

<!-- Both functions return a `bool` indicating whether a new row was created: -->
両関数とも、新しい行が作成されたかを示す `bool` を返します。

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
同時リクエストによって重複する行が挿入されないように、検索カラム（`slug`または`email`）に一意インデックスを追加します。別のリクエストが先に行を挿入した場合、Laravelはその行を読み取ります。MariaDBでは、この読み取りによってデータベースがトランザクションをロールバックすることがあります。[`db.TransactionWithAttempts`](database.md#handling-deadlocks)を使用してトランザクション全体を再試行します。

<a name="upserts"></a>
<!-- ### Upserts -->
### Upserts

<!-- To insert new rows and update existing ones in a single SQL statement (for example, syncing a product feed), call `model.Upsert` with the models, the unique identifying columns, and the columns to update on conflict: -->
単一の SQL 文で新しい行を挿入し、既存の行を更新するには（商品フィードの同期など）、モデル、一意に識別するためのカラム、競合時に更新するカラムを指定して `model.Upsert` を呼び出します。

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
識別カラムには一意インデックスが必要です。競合時に `Upsert` は指定カラムと `updated_at` を更新します。更新カラムを指定しない場合は、`id` と `created_at` を除くすべての非識別カラムを更新します。`InsertMany` と同様に、`Upsert` は生成されたIDを設定せず、フックやイベントも実行しません。

<a name="replicating-models"></a>
<!-- ### Replicating models -->
### Replicating models

<!-- To copy an existing model into a new row (like creating a billing address from a shipping address), call `model.Replicate`. It returns a copy with zeroed ID, timestamps, and relationships that you can modify and insert with `model.Create`: -->
既存のモデルを新しい行にコピーするには（配送先住所から請求先住所を作成する場合など）、`model.Replicate` を呼び出します。ID、タイムスタンプ、リレーションがゼロ値にリセットされたコピーが返されるので、変更して `model.Create` で挿入できます。

```go
billing := model.Replicate(shipping)
billing.Kind = "billing"
billing.Instructions = nil

if err := model.Create(r, &billing); err != nil {
	return web.Fail(err)
}
```

<!-- Any field you reset to its zero value (`Instructions = nil`) stores `NULL` or the column's database default when created. -->
ゼロ値（`Instructions = nil`）にリセットしたフィールドには、作成時に `NULL` またはそのカラムのデータベースのデフォルト値が格納されます。

<a name="updating-models"></a>
<!-- ## Updating models -->
## Updating models

<!-- `model.Update` writes only the columns you specify along with `updated_at`, then reloads the updated fields onto the struct: -->
`model.Update` は指定されたカラムと `updated_at` だけを書き込み、更新したフィールドを構造体へ読み戻します。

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
`values`が空の場合（またはすべての[`validation.Sometimes`](#updating-only-the-fields-a-request-sends)エントリが存在しない場合）、`model.Update`はクエリ、[`Updating` hook](#hooks)、[`Updated` event](#events)をスキップします。行がすでに存在しない場合、`Update`は`*db.NotFoundError`を返します。

<!-- To update many rows in a single statement, check out [Updating many rows](#updating-many-rows). -->
1つの文で複数行を更新するには、[Updating many rows](#updating-many-rows) を参照してください。

<a name="updating-only-the-fields-a-request-sends"></a>
<!-- ### Updating only the fields a request sends -->
### Updating only the fields a request sends

<!-- For `PATCH` requests or partial forms where clients only send the fields they modified, wrap optional fields in [`validation.Sometimes`](validation.md#fields-a-request-may-leave-out) and pass them directly inside `db.Values`. Laravel unwraps each present field and omits any field the request left out: -->
クライアントが変更したフィールドだけを送る `PATCH` リクエストや部分的なフォームでは、省略可能なフィールドを [`validation.Sometimes`](validation.md#fields-a-request-may-leave-out) で包み、`db.Values` 内に直接渡してください。Laravelは存在する各フィールドの値を取り出し、リクエストにないフィールドを省略します。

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
このフォームでは、`{"name": "Taylor"}` は `bio` を変えずに `name` を更新し、`{"bio": null}` は `name` を変えずに `bio` をクリアします。`db.Values` に `Sometimes` の値を直接渡す方法は、`model.Update`、`model.Query[T]().Update`、`model.UpdateJoinRow`、`model.AttachWith`、`model.SyncWith` で使えます。

<a name="saving-every-column"></a>
<!-- ### Saving every column -->
### Saving every column

<!-- When you have already mutated several fields on a model struct, `model.Save` writes every column except `id` and `created_at`, refreshes `updated_at`, and reloads the stored row: -->
モデル構造体の複数フィールドをすでに変更した場合、`model.Save` は `id` と `created_at` 以外の全カラムを書き込み、`updated_at` を更新して、保存された行を再取得します。

```go
published := date.Now(r)
post.Title = "Release notes"
post.PublishedAt = &published

err := model.Save(r, &post)
```

<!-- `Save` only updates existing rows and returns an error if the model has a zero ID; use `model.Create` for new records. -->
`Save` は既存行だけを更新し、モデルのIDがゼロ値ならエラーを返します。新しいレコードには `model.Create` を使ってください。

<a name="incrementing-a-column"></a>
<!-- ### Incrementing a column -->
### Incrementing a column

<!-- To atomically adjust a numeric counter (like a post's vote count) without lost updates under concurrency, use `model.Increment` or `model.Decrement`. Both run in SQL (`votes = votes + 1`), refresh `updated_at`, run [hooks](#hooks) and [events](#events), and update the struct with the stored value: -->
同時実行時に更新が失われることなく、数値カウンター（投稿の投票数など）をアトミックに調整するには、`model.Increment` または `model.Decrement` を使用します。どちらも SQL（`votes = votes + 1`）で実行され、`updated_at` をリフレッシュし、[hooks](#hooks) と [events](#events) を実行して、保存された値で構造体を更新します。

```go
err := model.Increment(r, &post, "votes", 1)
err = model.Decrement(r, &post, "votes", 1)
```

<!-- For other SQL expressions, pass `db.Raw` to `model.Update`: `db.Values{"rating": db.Raw("rating * ?", 1.1)}`. -->
その他の SQL 式については、`db.Raw` を `model.Update` に渡します: `db.Values{"rating": db.Raw("rating * ?", 1.1)}`。

<a name="updating-many-rows"></a>
<!-- ### Updating many rows -->
### Updating many rows

<!-- To update every row matching a query in a single `UPDATE` statement without loading models into memory, call `Update` on a model query. It refreshes `updated_at` automatically (unless you set it explicitly) and returns the number of affected rows: -->
モデルをメモリに読み込まず、一致する全行を1つの `UPDATE` 文で更新するには、モデルクエリの `Update` を呼び出してください。明示的に指定しない限り `updated_at` を自動更新し、影響を受けた行数を返します。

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
クエリは `Increment` と `Decrement` もサポートします。

```go
changed, err := model.Query[models.Post]().WhereNotNull("published_at").Increment(r, "votes", 1)
```

<!-- Query updates validate column names against the model's schema and support [JSON paths](#json-columns) and `db.Raw` expressions. Because they modify rows directly in SQL without hydrating models, they do not run [hooks](#hooks) or dispatch [events](#events). Query updates cannot include joins, `OrderBy`, or `Limit`. -->
クエリ更新はカラム名をモデルのスキーマと照合し、[JSON paths](#json-columns) と `db.Raw` 式をサポートします。モデルの実体を作らずSQLで行を直接変更するため、[hooks](#hooks) の実行や [events](#events) のディスパッチは行いません。クエリ更新には結合、`OrderBy`、`Limit` を含められません。

<a name="reloading-from-the-database"></a>
<!-- ### Reloading from the database -->
### Reloading from the database

<!-- To reload a model and any loaded relationships from the database in place, call `model.Refresh`: -->
モデルと読み込み済みのリレーションをデータベースから再取得し、現在のインスタンスへ反映するには、`model.Refresh` を呼び出してください。

```go
if err := model.Refresh(r, &post); err != nil {
	return web.Fail(err)
}
```

<!-- To fetch a fresh copy from the database without mutating your existing struct (and without reloading relationships), call `model.Fresh`. Both return `*db.NotFoundError` if the row was deleted: -->
既存の構造体を変更せず、リレーションも再取得せずに、データベースから新しいコピーを取得するには、`model.Fresh` を呼び出してください。どちらも行が削除されていれば `*db.NotFoundError` を返します。

```go
stored, err := model.Fresh(r, &post)
```

<a name="deleting-models"></a>
<!-- ## Deleting models -->
## Deleting models

<!-- To delete a model instance, pass it to `model.Delete`. If the row has already been deleted, `Delete` returns `*db.NotFoundError`: -->
モデルインスタンスを削除するには、`model.Delete` に渡してください。行が削除済みの場合、`Delete` は `*db.NotFoundError` を返します。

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
各モデルの [`Deleting` hook](#hooks) と [`Deleted` event](#events) を実行しながら主キーで複数モデルを削除するには、`model.Destroy` を呼び出してください。1つのトランザクションで一致する行を取得・削除し、削除数を返します。存在しないIDはスキップします。

```go
deleted, err := model.Destroy[models.Post](r, form.PostIDs...)
```

<!-- To delete matching rows directly in SQL without loading models, call `Delete` on a model query. Like [query updates](#updating-many-rows), query deletes skip hooks and events: -->
モデルを読み込まず、SQLで一致する行を直接削除するには、モデルクエリの `Delete` を呼び出してください。[query updates](#updating-many-rows) と同様に、クエリによる削除はフックとイベントをスキップします。

```go
deleted, err := model.Query[models.Post]().WhereNull("published_at").Delete(r)
```

<a name="models-in-transactions"></a>
<!-- ## Models in transactions -->
## Models in transactions

<!-- Every function in the `model` package executes against the database connection carried by its `context.Context`. Inside [`db.Transaction`](database.md#transactions), pass the callback's `ctx` to each model call so all writes commit or roll back together: -->
`model` パッケージの全関数は、`context.Context` が持つデータベース接続で実行します。[`db.Transaction`](database.md#transactions) 内では、全書き込みがまとめてコミットまたはロールバックされるよう、各モデル呼び出しにコールバックの `ctx` を渡してください。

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
`ctx` の代わりに `r` を渡した呼び出しはトランザクション外で実行され、エラー時にもロールバックされません。

<a name="serializing-models"></a>
<!-- ## Serializing models -->
## Serializing models

<!-- Models serialize directly to JSON when returned from `web.JSON` or passed as [Inertia](inertia.md) props using standard `json` struct tags. -->
モデルを `web.JSON` から返すか [Inertia](inertia.md) のpropsに渡すと、標準の `json` 構造体タグを使ってJSONに直接シリアライズされます。

<!-- To hide sensitive columns such as password hashes, remember tokens, or internal notes from JSON responses, tag them with `json:"-"`. A [`crypt.Encrypted`](encryption.md#encrypting-model-columns) field without `json:"-"` fails to marshal so encrypted secrets cannot leak to the browser by accident: -->
パスワードハッシュ、ログイン保持トークン、内部メモなどの機密カラムをJSONレスポンスから隠すには、`json:"-"` タグを付けてください。[`crypt.Encrypted`](encryption.md#encrypting-model-columns) フィールドに `json:"-"` がない場合はマーシャルに失敗するため、暗号化された秘密情報が誤ってブラウザへ漏れることはありません。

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
標準の `json` タグオプションは通常どおり機能し、`omitzero`（未読み込みの [relationships](model-relationships.md#serializing-relationships) とゼロ値を省略）や、`json:"createdAt"` のようなカスタムフィールド名も使用できます。

<!-- When an endpoint needs a different JSON shape than your model, define a dedicated response struct and return it with `web.JSON`: -->
エンドポイントでモデルとは異なる JSON 構造が必要な場合は、専用のレスポンス構造体を定義し、`web.JSON` で返します:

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
記事のスラッグをタイトルと同期する、ロック済みの記事の編集を防ぐなど、一部の不変条件は呼び出し元にかかわらずすべてのモデル書き込みに適用するべきです。モデルフックは、単一モデルの書き込み処理内で行の変更前に実行されるポインタレシーバのメソッドです。保存予定の値を変更したり、エラーを返して書き込みを中止したりできます。必要なフックだけを実装してください。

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
| フック | 受け取るもの | 実行タイミング |
| --- | --- | --- |
| `Creating(ctx)` | 挿入される直前のモデル | 挿入前。フックが行った変更はすべて挿入時に書き込まれます |
| `Updating(ctx, values)` | 現在のモデルと書き込み対象の `db.Values` | 更新前。更新時に `values` に加えられた変更が書き込まれます |
| `Deleting(ctx)` | モデル | 削除前 |

<!-- During `Updating`, the model still holds its previous values while `values` contains the incoming changes (or every column for `model.Save`), so read updated fields from `values`. -->
`Updating` 中、モデルは以前の値を保持し、`values` には新しい変更内容（`model.Save` では全カラム）が入っています。そのため、更新するフィールドは `values` から読み取ってください。

<!-- Hooks run inside the same transaction as the write, and `ctx` carries that transaction so any database queries made inside a hook roll back if the write fails. To map a hook error like `ErrLocked` to a specific HTTP status, either check `errors.Is(err, models.ErrLocked)` in your handler or give the error a [`StatusCode() int`](errors.md#errors-with-their-own-status) method. -->
フックは書き込みと同じトランザクション内で実行され、`ctx` がそのトランザクションを持つため、書き込みに失敗するとフック内のデータベースクエリもロールバックされます。`ErrLocked` などのフックエラーを特定のHTTPステータスへ対応付けるには、ハンドラで `errors.Is(err, models.ErrLocked)` を確認するか、エラーに [`StatusCode() int`](errors.md#errors-with-their-own-status) メソッドを追加してください。

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- After each single-model write, Laravel dispatches a `model.Created[M]`, `model.Updated[M]`, or `model.Deleted[M]` [event](events.md). Register a listener to react to model writes without coupling side effects to your handlers (for example, sending a welcome email whenever a new user signs up): -->
単一モデルへの書き込みが行われるたびに、Laravel は `model.Created[M]`、`model.Updated[M]`、または `model.Deleted[M]` の [event](events.md) をディスパッチします。ハンドラーに副作用を結び付けずにモデルへの書き込みに反応するには、リスナーを登録します（たとえば、新しいユーザーが登録するたびにウェルカムメールを送信する場合など）:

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
`listeners.All` にリスナを登録してください。

```go
// listeners/listeners.go
var All = []laravel.Listener{
	laravel.Listen(SendWelcomeEmail),
}
```

<!-- Every model event exposes the affected record on `e.Model`. Inside a [transaction](#models-in-transactions), listeners wait until the transaction commits and are skipped if it rolls back, preventing emails from going out for failed sign-ups. To run a listener synchronously inside the transaction instead, register it with [`laravel.ListenAtDispatch`](events.md#running-listeners-in-the-transaction). -->
すべてのモデルイベントは対象レコードを `e.Model` で公開します。[transaction](#models-in-transactions) 内ではリスナはコミットを待ち、ロールバック時には実行しないため、登録失敗時のメール送信を防ぎます。代わりにトランザクション内で同期実行するには、[`laravel.ListenAtDispatch`](events.md#running-listeners-in-the-transaction) でリスナを登録してください。

<!-- `model.Updated` events also include `e.Changes` and `e.Changed(column)` to inspect which columns changed along with their `Old` and `New` values: -->
`model.Updated` イベントには、変更されたカラムとその `Old`、`New` の値を確認するための `e.Changes` と `e.Changed(column)` も含まれます。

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
モデルイベントをディスパッチせずに書き込みを行うには（たとえば、ウェルカムメールを送信すべきでない [seeder](seeding.md) 内など）、`event.Muted(ctx)` を渡します。モデルフックは引き続き実行されるため、スラッグなどの派生フィールドにも引き続き値が設定されます:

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
フックとイベントは、モデルインスタンスを操作する書き込みでのみ実行されます。一括クエリ書き込み、`model.Upsert`、`model.InsertMany` はモデルの実体を作らずSQLで行を直接変更するため、両方をスキップします。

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
| 書き込み | フック | イベント |
| --- | --- | --- |
| `model.Create`、`model.CreateMany`、`model.CreateRelated`、および`model.CreateManyRelated` | `Creating` | `Created` |
| `model.FirstOrCreate` | 挿入時に `Creating` | 挿入時に `Created` |
| `model.UpdateOrCreate` | 挿入時は `Creating`、更新時は `Updating` | 挿入時は `Created`、更新時は `Updated` |
| `model.Update`、`model.Save`、`model.Increment`、および`model.Decrement` | `Updating` | `Updated` |
| `model.Delete` と `model.Destroy` | `Deleting` | 各モデルに対して `Deleted` |
| クエリに対する `model.Upsert`、`model.InsertMany`、および `Update` / `Delete` | なし | なし |

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In your tests, seed records with [factories](factories.md), exercise your routes, and verify database state with [database assertions](testing.md#database-assertions). Your application's `tests.New` helper [refreshes the database](testing.md#refreshing-the-database) automatically so every test starts with a clean schema: -->
テストでは [factories](factories.md) でレコードを作成し、ルートを実行して、[database assertions](testing.md#database-assertions) でデータベースの状態を検証してください。アプリケーションの `tests.New` ヘルパは自動で [refreshes the database](testing.md#refreshing-the-database) を行うため、各テストはクリーンなスキーマから開始します。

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
自動インクリメントのシーケンスはテストをまたいで増加し続けるため、`1`のようなハードコードされた数値ではなく、ファクトリが返す ID（`post.ID`）を使ってアサーションを行ってください。データベースのアサーション、テスト用データベースのリフレッシュとシーディング、モデルイベントのテストについて詳しくは、テストガイドの[database assertions](testing.md#database-assertions)のセクションを参照してください。
