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
アプリケーションのほぼすべてのページで、登録したユーザーやそのユーザーが書いた投稿などの行を読み書きします。モデルは、1つのテーブルを表すGoの構造体です。各フィールドが列に対応し、構造体の各値が1行に対応します。`model`パッケージは行を構造体に読み込み、構造体を行として書き戻すため、投稿のクエリは`[]Post`を返します。

<!-- Before you start, [configure your database](database.md) and create the model's table in a [migration](migrations.md). Models live in your application's `models` package, one file per model. For example, here's a `Post` model for a blog: -->
始める前に、[configure your database](database.md)を行い、[migration](migrations.md)でモデルのテーブルを作成してください。モデルはアプリケーションの`models`パッケージに配置し、モデルごとに1つのファイルを用意します。たとえば、ブログの`Post`モデルは次のようになります。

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
モデルに必要なのはフィールドだけです。基底型を埋め込んだり、メソッドを書いたりする必要はありません。`Body`と`PublishedAt`がポインターなのは、それらの列がNULLになる可能性があり、GoではNULLを`nil`として読み込むためです。`db:",default"`タグは、[database defaults](#database-defaults)セクションで説明するように、データベースにデフォルト値が設定されている列を示します。

<!-- Once the model exists, your handlers may query it. Each function in the `model` package takes a context and runs on the database that the context carries. A handler's `*web.Request` is a context, so the handler passes `r`: -->
モデルを作成すると、ハンドラーからクエリを実行できます。`model`パッケージの各関数はコンテキストを受け取り、そのコンテキストが保持するデータベース上で実行されます。ハンドラーの`*web.Request`はコンテキストなので、ハンドラーは`r`を渡します。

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
`Get`は`[]models.Post`を返します。一致する投稿がない場合、`Get`は空のスライスを返すため、JSONレスポンスは`null`ではなく`[]`になります。

<a name="declaring-models"></a>
<!-- ## Declaring models -->
## Declaring models

<!-- Each column of a model's table becomes a field whose type is one you already use in Go. A field may be any type that `database/sql` reads and writes: integers, floats, `bool`, `string`, `[]byte`, `time.Time`, a pointer to one of them for a nullable column, and [a type of your own](database.md#json-columns-and-types-of-your-own) that implements `sql.Scanner` and `driver.Valuer`. A [`db.JSON`](database.md#json-columns-and-types-of-your-own) field, such as `db.JSON[[]string]`, holds a `json` column's value as the Go type you name. A field may also be a [`crypt.Encrypted`](encryption.md#encrypting-model-columns), such as `crypt.Encrypted[string]`, for a column that the database stores encrypted. An embedded struct adds its fields as columns, so several models can share a set of columns. -->
モデルのテーブルの各列は、Goで普段使っている型のフィールドになります。フィールドには、`database/sql`が読み書きできる任意の型を使用できます。整数、浮動小数点数、`bool`、`string`、`[]byte`、`time.Time`、NULLを許容する列に対応するこれらの型へのポインター、そして`sql.Scanner`と`driver.Valuer`を実装する[a type of your own](database.md#json-columns-and-types-of-your-own)です。`db.JSON[[]string]`などの[`db.JSON`](database.md#json-columns-and-types-of-your-own)フィールドは、`json`列の値を指定したGoの型として保持します。また、データベースが暗号化して保存する列には、`crypt.Encrypted[string]`などの[`crypt.Encrypted`](encryption.md#encrypting-model-columns)をフィールドとして使用できます。埋め込まれた構造体は、そのフィールドを列として追加するため、複数のモデルで一連の列を共有できます。

<!-- A model encodes every field when you return it as JSON. Tag a field that must stay on the server `json:"-"`, such as a password hash or an encrypted token. An `Encrypted` field without the tag makes the model fail to encode, so the secret doesn't reach the browser. -->
モデルをJSONとして返すと、すべてのフィールドがエンコードされます。パスワードハッシュや暗号化されたトークンなど、サーバー上に留める必要があるフィールドには`json:"-"`タグを付けてください。このタグのない`Encrypted`フィールドがあると、モデルのエンコードが失敗するため、秘密情報がブラウザーに届くことはありません。

<a name="table-and-column-names"></a>
<!-- ### Table and column names -->
### Table and column names

<!-- Laravel names the table and the columns for you, so most models need no overrides: -->
Laravel がテーブル名とカラム名を自動的に決めるため、ほとんどのモデルでは上書きする必要がありません:

<!--
| Convention | Rule | Override |
| --- | --- | --- |
| Table | The type's name in snake case, made plural: `Post` is `posts`, `BlogPost` is `blog_posts`, and `Category` is `categories` | A `TableName` method |
| Column | The field's name in snake case: `UserID` is `user_id`, `PublishedAt` is `published_at`, and `GitHubToken` is `git_hub_token` | A `db` tag, as in `db:"is_admin"` |
| Not a column | | `db:"-"`, or a `model` tag for a [relationship](model-relationships.md) |
-->
| 規約 | ルール | オーバーライド |
| --- | --- | --- |
| テーブル | 型名をスネークケースにして複数形にしたもの：`Post` は `posts`、`BlogPost` は `blog_posts`、`Category` は `categories` | `TableName` メソッド |
| カラム | フィールド名をスネークケースにしたもの：`UserID` は `user_id`、`PublishedAt` は `published_at`、`GitHubToken` は `git_hub_token` | `db:"is_admin"` のような `db` タグ |
| カラムではない | | `db:"-"`、または [relationship](model-relationships.md) 用の `model` タグ |

<!-- A model whose table doesn't follow the convention, such as one that keeps people in `members`, has a `TableName` method: -->
人の情報を `members` に格納するモデルなど、テーブルが規約に従わないモデルには、`TableName` メソッドがあります。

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
モデルのキーは `ID` フィールドで、通常は自動インクリメント列などでデータベースが割り当てる `int64` です。ID がゼロの状態で[create a model](#creating-models)と、データベースが ID を割り当て、`Create` がそのフィールドを設定します。

<!-- The key may be a `string` instead, or a type of your own, such as a UUID type. Then set the ID before you create the model. A key type that implements `encoding.TextUnmarshaler` lets [`model.FromRoute`](#finding-a-model-from-a-route) parse it from a route parameter. -->
キーには代わりに `string` や、UUID 型などの独自の型を使用することもできます。その場合は、モデルを作成する前に ID を設定してください。キーの型が `encoding.TextUnmarshaler` を実装していると、[`model.FromRoute`](#finding-a-model-from-a-route) がルートパラメータからキーを解析できます。

<a name="timestamps"></a>
<!-- ### Timestamps -->
### Timestamps

<!-- When a model has `CreatedAt` and `UpdatedAt` fields, `model.Create` sets both, and every update sets `UpdatedAt`, so you don't need to set them yourself. The fields may be `time.Time` or `*time.Time`. If you set a timestamp before you create the model, Laravel keeps your value, so an import can keep each row's original times. -->
モデルに `CreatedAt` フィールドと `UpdatedAt` フィールドがある場合、`model.Create` が両方を設定し、更新のたびに `UpdatedAt` が設定されるため、自分で設定する必要はありません。フィールドの型には `time.Time` または `*time.Time` を使用できます。モデルを作成する前にタイムスタンプを設定すると、Laravel はその値を保持するため、インポート時に各行の元の日時を保持できます。

<a name="database-defaults"></a>
<!-- ### Database defaults -->
### Database defaults

<!-- `model.Create` writes every column, including fields you left at their zero value, so a post created without a `Body` gets NULL. When a column has a default of its own in the database, such as an order's status that starts as `'draft'`, writing the zero value would replace the default with an empty string. -->
`model.Create` は、ゼロ値のままにしたフィールドを含め、すべての列に書き込みます。そのため、`Body` を指定せずに作成された投稿には NULL が設定されます。初期値が `'draft'` の注文ステータスのように、データベース内の列に独自のデフォルト値がある場合、ゼロ値を書き込むとデフォルト値が空文字列に置き換わります。

<!-- Tag those fields `db:",default"`. When a tagged field is zero, `model.Create` leaves the column out of the insert, so the database's default applies, and the created model holds the value that the database chose: -->
それらのフィールドに `db:",default"` タグを付けてください。タグを付けたフィールドがゼロ値の場合、`model.Create` はその列を挿入対象から除外するため、データベースのデフォルト値が適用され、作成されたモデルにはデータベースが選んだ値が格納されます。

```go
type Order struct {
	ID        int64     `json:"id"`
	Status    string    `json:"status" db:",default"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}
```

<!-- When you set the field, such as `Order{Status: "paid"}`, `model.Create` writes your value. The tag may follow a column name, as in `db:"state,default"`. -->
`Order{Status: "paid"}` のようにフィールドを設定すると、`model.Create` はその値を書き込みます。`db:"state,default"` のように、タグは列名の後に指定することもできます。

<!-- `model.Create` can't tell a zero value you chose from a field you left unset, so it never writes `false` or `""` to a field tagged `db:",default"`. When you need to write the zero value, such as an inactive account when the `active` column defaults to true, make the field a pointer. A nil `Active *bool` takes the default, and a pointer to `false` writes `false`. -->
`model.Create` は、明示的に選んだゼロ値と未設定のフィールドを区別できないため、`db:",default"` タグが付いたフィールドに `false` や `""` を書き込むことはありません。`active` 列のデフォルト値が true のときに無効なアカウントを作成する場合など、ゼロ値を書き込む必要があるときは、フィールドをポインタにしてください。`Active *bool` が nil の場合はデフォルト値が適用され、`false` へのポインタの場合は `false` が書き込まれます。

<a name="json-columns"></a>
<!-- ### JSON columns -->
### JSON columns

<!-- Some columns hold structured data, such as a user's preferences. Declare a struct for the shape, and give the model a [`db.JSON`](database.md#json-columns-and-types-of-your-own) field of that struct. Back the column with `table.JSON` in your migration: -->
ユーザーの設定など、構造化されたデータを保持するカラムもあります。その構造を表す構造体を宣言し、その構造体の [`db.JSON`](database.md#json-columns-and-types-of-your-own) フィールドをモデルに追加します。マイグレーションでは、カラムを `table.JSON` で定義します:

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
`model.Create` は値全体を JSON として書き込み、モデルを読み込むと、その値が `user.Preferences.V` にデコードされます。ドキュメントの残りの部分を置き換えずに 1 つのキーを変更するには、[`model.Update`](#updating-models) 内で `->` を使ってカラムの後にキーを指定します。この更新では SQL でキーを設定してからカラムを読み戻すため、`user.Preferences.V.Theme` には `dark` が入り、`Notifications` は元の値を保持します:

```go
err := model.Update(r, &user, db.Values{"preferences->theme": "dark"})
```

<!-- A query's `Update` writes the key on every matching row, and `Where` filters by a key in the same notation: -->
クエリの `Update` は一致するすべての行のキーに書き込み、`Where` は同じ記法でキーによる絞り込みを行います:

```go
_, err := model.Query[models.User]().Update(r, db.Values{"preferences->notifications": false})

dark, err := model.Query[models.User]().Where("preferences->theme", "=", "dark").Get(r)
```

<!-- To learn more about filtering by JSON, such as `WhereJSONContains` and `WhereJSONLength`, check out the query builder's section on [JSON columns](queries.md#json-columns). -->
`WhereJSONContains` や `WhereJSONLength` など、JSON による絞り込みの詳細については、クエリビルダーの [JSON columns](queries.md#json-columns) のセクションを参照してください。

<a name="values-over-several-columns"></a>
<!-- ### Values over several columns -->
### Values over several columns

<!-- Sometimes you need to store one value in more than one column. For example, a price is an amount and a currency, and storing the two apart lets the database sum the amounts and index the currency. Declare a struct whose fields are those columns, and tag the model's field that holds it `db:",embed"`: -->
1 つの値を複数のカラムに格納する必要がある場合があります。たとえば、価格は金額と通貨で構成されており、この 2 つを分けて格納することで、データベースで金額を合計したり、通貨にインデックスを作成したりできます。それらのカラムをフィールドとして持つ構造体を宣言し、その構造体を保持するモデルのフィールドに `db:",embed"` タグを付けます:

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
各カラムにはフィールドのカラム名がプレフィックスとして付くため、`Total` は `total_amount` と `total_currency` を読み書きし、タグでカラム名を `refund` と指定した `Refunded` は `refund_amount` と `refund_currency` を読み書きします。構造体のカラムをプレフィックスなしで使うには、`struct { ID int64; Money }` のように、モデルに匿名フィールドとして埋め込みます。

<!-- You write and compare a `Money` as one value. `model.Create` writes both of its columns, and an update names the value by the field's column, such as `refund`. A `Where` on `total` compares both columns with `=`. To filter, order, or pluck by one of the columns, name that column, such as `total_amount`: -->
`Money` は 1 つの値として書き込み、比較します。`model.Create` はその両方のカラムに書き込み、更新時には `refund` などのフィールドのカラム名で値を指定します。`total` に対する `Where` は、両方のカラムを `=` で比較します。いずれかのカラムで絞り込み、並べ替え、または値の抽出を行うには、`total_amount` のようにそのカラム名を指定します:

```go
order := models.Order{Total: models.Money{Amount: 1500, Currency: "USD"}}
err := model.Create(r, &order)

err = model.Update(r, &order, db.Values{"refund": models.Money{Amount: 500, Currency: "USD"}})

paid, err := model.Query[models.Order]().Where("total", "=", order.Total).Get(r)
large, err := model.Query[models.Order]().Where("total_amount", ">", 1000).Get(r)
```

<!-- A model returned as JSON holds the value as an object, such as `"total": {"amount": 1500, "currency": "USD"}`. The `db:",embed"` tag works in [`db.Table`](queries.md) queries too, which scan rows into the same structs. -->
JSON として返されるモデルは、`"total": {"amount": 1500, "currency": "USD"}` のように値をオブジェクトとして保持します。`db:",embed"` タグは [`db.Table`](queries.md) クエリでも機能し、行を同じ構造体にスキャンします。

<a name="retrieving-models"></a>
<!-- ## Retrieving models -->
## Retrieving models

<!-- Once you've declared a model and created its table, you may retrieve its rows. Start a query with `model.Query`, whose type argument is the model. The [query builder's](queries.md) clauses that filter or order rows, such as `Where`, `WhereIn`, and `Join`, work on a model query as they do on a `db.Table` query. The query doesn't touch the database until you call one of these methods, which run the query and return its rows in different shapes: -->
モデルを宣言してそのテーブルを作成したら、行を取得できます。モデルを型引数に指定して、`model.Query` でクエリを開始します。`Where`、`WhereIn`、`Join` など、行を絞り込んだり並べ替えたりする [query builder's](queries.md) 句は、`db.Table` クエリと同様にモデルクエリでも機能します。クエリは、以下のいずれかのメソッドを呼び出すまでデータベースにアクセスしません。これらのメソッドはクエリを実行し、さまざまな形式で行を返します:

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
| メソッド | 戻り値 |
| --- | --- |
| `Get(ctx)` | `[]Post` |
| `First(ctx)` | `Post`、または一致する投稿がない場合は `*db.NotFoundError` |
| `Find(ctx, key)` | ID が `key` である `Post`、または `*db.NotFoundError` |
| `Sole(ctx)` | `Post`。一致する投稿がちょうど1件でない場合はエラー |
| `Count(ctx)` | `int` |
| `CountDistinct(ctx, column)` | `int`、カラム内の異なる値の数 |
| `Exists(ctx)` | `bool` |
| `Pluck[V](ctx, column)` | `[]V`、各投稿の1つのカラム |
| `Value[V](ctx, column)` | `V`（最初の投稿の1つのカラム）、または `*db.NotFoundError` |
| `Sum[V](ctx, column)` | `V`。列の合計値。一致する投稿がない場合は 0 |
| `Avg[V](ctx, column)`, `Min[V]`, `Max[V]` | `V`、列の平均値、最小値、または最大値 |

<!-- A `*db.NotFoundError` responds with a 404. A handler passes the error to `web.Fail` like any other error and needs no check of its own: -->
`*db.NotFoundError`は404で応答します。ハンドラーはほかのエラーと同様にこのエラーを`web.Fail`に渡すため、独自のチェックは必要ありません:

```go
post, err := model.Query[models.Post]().Where("title", "=", "Hello").First(r)
if err != nil {
	return web.Fail(err) // a 404 when no post has the title
}
```

<!-- To handle a missing row yourself, such as in code that skips a post someone deleted, check `errors.Is(err, sql.ErrNoRows)`, which matches a `*db.NotFoundError`. -->
誰かが削除した投稿をスキップするコードなどで、行が見つからない場合を自分で処理するには、`*db.NotFoundError`に一致する`errors.Is(err, sql.ErrNoRows)`をチェックします。

<!-- To read several models by their IDs in one query, such as the posts a user picked in a form, pass the IDs to `FindMany`. It returns the models it finds, in the query's order, and skips an ID with no row: -->
ユーザーがフォームで選んだ投稿など、複数のモデルをIDで1回のクエリで読み取るには、IDを`FindMany`に渡します。見つかったモデルがクエリの順序で返され、対応する行がないIDはスキップされます:

```go
posts, err := model.Query[models.Post]().OrderBy("title").FindMany(r, form.PostIDs)
```

<!-- When you already hold some models and need their IDs, such as to find the posts of a page of users, pass the models to `model.Keys`, which returns the IDs in order: -->
あるページに表示されるユーザーの投稿を検索する場合など、すでにモデルを保持していてそのIDが必要なときは、モデルを`model.Keys`に渡します。IDが順番に返されます:

```go
users, err := model.Query[models.User]().OrderBy("name").Limit(10).Get(r)
// ...
posts, err := model.Query[models.Post]().WhereIn("user_id", model.Keys(users)).Get(r)
```

<!-- `Pluck`, `Value`, and the aggregates take the type of the column's values as a type argument, because Go can't infer the type from the column's name: -->
`Pluck`、`Value`、および集計関数は、列の値の型を型引数として受け取ります。Goは列名から型を推論できないためです:

```go
titles, err := model.Query[models.Post]().OrderBy("title").Pluck[string](r, "title")
votes, err := model.Query[models.Post]().Where("user_id", "=", user.ID).Sum[int64](r, "votes")
```

<!-- When no post matches, the database returns NULL for an average, a smallest value, or a largest value. If no post may match, ask for a pointer, such as `Avg[*float64]`, which is then `nil`. -->
一致する投稿がない場合、データベースは平均値、最小値、最大値に対してNULLを返します。一致する投稿がない可能性がある場合は、`Avg[*float64]`のようにポインターを指定すると、その場合は`nil`になります。

<!-- A model query reads every column, so its rows fill the whole struct. To read only some of the columns, total rows by group, or map rows into another type, start with [`db.Table`](queries.md) instead. To filter by another model's rows, use that model's query as a [subquery](#subqueries). -->
モデルクエリはすべての列を読み取るため、その行のデータで構造体全体が埋まります。一部の列だけを読み取る場合、グループごとに行を集計する場合、または行を別の型にマッピングする場合は、代わりに[`db.Table`](queries.md)から始めます。別のモデルの行で絞り込むには、そのモデルのクエリを[subquery](#subqueries)として使用します。

<!-- Sometimes one list combines two sets of posts, such as the popular posts and the drafts. `Union` adds a second model query's rows to the first. Call `Latest` or `OrderBy` after the union, so the order applies to all of the posts together: -->
人気の投稿と下書きなど、2つの投稿の集合を1つのリストにまとめることがあります。`Union`は、2つ目のモデルクエリの行を1つ目に追加します。すべての投稿にまとめて並び順が適用されるように、結合の後で`Latest`または`OrderBy`を呼び出します:

```go
posts, err := model.Query[models.Post]().
	Where("votes", ">", 100).
	Union(model.Query[models.Post]().WhereNull("published_at")).
	Latest("id").
	Get(r)
```

<!-- A model query is a value, like a `db.Table` query. Each clause returns a new query and leaves the one you call it on unchanged, so you may keep a query in a variable and build several queries from it. -->
モデルクエリは、`db.Table` クエリと同様に値です。各句は新しいクエリを返し、呼び出し元のクエリは変更しないため、クエリを変数に保持し、そこから複数のクエリを構築できます。

<a name="subqueries"></a>
<!-- ### Subqueries -->
### Subqueries

<!-- A filter sometimes depends on another model's rows, such as the posts by users who are banned. `Select` turns a model query into a subquery that reads the columns you name, which `WhereIn`, `WhereExists`, and the other [subquery clauses](queries.md#subqueries-and-exists) of a model query or a `db.Table` query take: -->
フィルターは、利用を禁止されたユーザーの投稿など、別のモデルの行に依存することがあります。`Select` はモデルクエリを、指定したカラムを読み取るサブクエリに変換します。このサブクエリは、モデルクエリまたは `db.Table` クエリの `WhereIn`、`WhereExists`、およびその他の [subquery clauses](queries.md#subqueries-and-exists) に渡せます。

```go
banned := model.Query[models.User]().Where("banned", "=", true).Select("id")

posts, err := model.Query[models.Post]().WhereIn("user_id", banned).Get(r)
```

<!-- The subquery runs inside the outer query as part of one statement, so the users never load into your application. `Select` [checks its columns](#column-names-are-checked) against the model's fields, as every other clause does. -->
サブクエリは、1つのステートメントの一部として外側のクエリ内で実行されるため、ユーザーがアプリケーションに読み込まれることはありません。他のすべての句と同様に、`Select` はモデルのフィールドに照らして [checks its columns](#column-names-are-checked)。

<a name="column-names-are-checked"></a>
<!-- ### Column names are checked -->
### Column names are checked

<!-- A clause names its columns as strings, such as `"votes"`, so a typo would otherwise reach the database. A model query checks each column against the model's fields when you add the clause, and panics when the model has no such column: -->
句では、`"votes"` のようにカラム名を文字列で指定するため、チェックがなければタイプミスがそのままデータベースに渡されてしまいます。モデルクエリは、句を追加するときに各カラムをモデルのフィールドに照らしてチェックし、そのカラムがモデルに存在しない場合はパニックを起こします。

```text
model: Post has no column "vots": its columns are id, user_id, title, body, votes, published_at, created_at, updated_at
```

<!-- A typo is a mistake in your code, so the first test that runs the query finds it. A column name from a request would panic too, so check a sort parameter against the columns you allow before you pass it to a clause. -->
タイプミスはコード内の誤りなので、そのクエリを実行する最初のテストで見つかります。リクエストから取得したカラム名もパニックを引き起こす可能性があるため、ソートパラメーターを句に渡す前に、許可するカラムに照らしてチェックしてください。

<!-- To filter by another table, join the table and prefix its columns with the table's name. A column without a prefix belongs to the model: -->
別のテーブルで絞り込むには、そのテーブルを結合し、そのカラムにテーブル名の接頭辞を付けます。接頭辞のないカラムはモデルに属します。

```go
posts, err := model.Query[models.Post]().
	Join("users", "users.id", "=", "user_id").
	Where("users.active", "=", true).
	Get(r)
```

<!-- The check skips raw SQL, such as `WhereRaw("extract(dow from created_at) = 1")`. -->
チェックでは、`WhereRaw("extract(dow from created_at) = 1")` などの生の SQL はスキップされます。

<a name="comparing-models"></a>
<!-- ### Comparing models -->
### Comparing models

<!-- Sometimes you hold two models and need to know whether they're the same row, such as whether a comment's author also wrote the post. `model.Is` takes two pointers to models. A loaded `belongs_to` or `has_one` [relationship](model-relationships.md) field is already a pointer, so you may pass the field directly: -->
2つのモデルを保持していて、コメントの作成者が投稿も書いたかどうかなど、それらが同じ行かどうかを知りたい場合があります。`model.Is` はモデルへのポインターを2つ受け取ります。読み込み済みの `belongs_to` または `has_one` の [relationship](model-relationships.md) フィールドはすでにポインターなので、そのフィールドを直接渡せます。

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
`Is` はモデルの ID を比較し、ほかのフィールドを無視するため、メモリ内で変更したモデルも読み取った行と一致します。`Is` は、いずれかのポインターが nil の場合、またはいずれかのモデルの ID がゼロの場合に false を返します。テストで行うようにモデルの値を確認するには、代わりに `==` または `cmp.Diff` で構造体を比較してください。

<a name="ordering-results"></a>
<!-- ### Ordering results -->
### Ordering results

<!-- A list page usually shows its rows in a set order, such as the most popular posts first. `OrderBy` sorts by a column, smallest first, and `OrderByDesc` sorts largest first. Each later order sorts the rows that the earlier ones leave tied: -->
一覧ページでは通常、人気の投稿を先頭にするなど、決まった順序で行を表示します。`OrderBy` は指定した列で昇順に並べ替え、`OrderByDesc` は降順に並べ替えます。後から指定した並べ替えは、それより前の並べ替えで同順位になった行を並べ替えます。

```go
posts, err := model.Query[models.Post]().
	OrderByDesc("votes").
	OrderBy("title").
	Get(r)
```

<!-- To show the newest rows first, pass a timestamp column to `Latest`. `Oldest` sorts the other way: -->
新しい行から順に表示するには、タイムスタンプ列を `Latest` に渡します。`Oldest` は逆順に並べ替えます。

```go
posts, err := model.Query[models.Post]().Latest("created_at").Limit(10).Get(r)
```

<!-- To show a list a page at a time, with links to the other pages, [paginate](pagination.md) the query with `Paginate` in place of `Get`. -->
ほかのページへのリンクを付けて一覧を 1 ページずつ表示するには、`Get` の代わりに `Paginate` を使用してクエリを [paginate](pagination.md) します。

<a name="scopes"></a>
<!-- ### Scopes -->
### Scopes

<!-- You'll often filter by the same conditions in many places, such as posts that are popular or published. A scope gives those conditions a name. Write it as a function that takes the query and returns it, next to the model, and apply it with `Scope`: -->
人気の投稿や公開済みの投稿など、同じ条件での絞り込みを多くの場所で行うことはよくあります。スコープは、そのような条件に名前を付けるものです。クエリを受け取って返す関数としてモデルのそばに記述し、`Scope` で適用します。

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
取得したい投稿のユーザーなど、引数を受け取るスコープは、スコープを返す関数です。

```go
func By(userID int64) func(*model.Builder[Post]) *model.Builder[Post] {
	return func(q *model.Builder[Post]) *model.Builder[Post] {
		return q.Where("user_id", "=", userID)
	}
}
```

<!-- For a clause that depends on input, such as a search box, use `When`. It applies its function only when its condition is true: -->
検索ボックスなどの入力に依存する句には、`When` を使用します。条件が true の場合にのみ、その関数を適用します。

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
古い投稿を削除したり、列に値を補完したりするコードでは、一度にメモリに保持したい量を超える数万行を処理する必要があるかもしれません。その場合は、行をページ単位で読み取ります。`ChunkByID` はモデルを ID 順にページ単位で読み取り、各ページは前のページの最後の ID より後から始まるため、ループ内で読み取った行を変更したり削除したりできます。たとえば、[command](console.md) が呼び出す関数は、第 1 引数としてコンテキストを受け取り、各クエリにそのコンテキストを渡します。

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
`LazyByID` は同じページを読み取り、`for post, err := range unvoted.LazyByID(ctx, 100)` のようにモデルを1つずつ返します。`ChunkByIDDesc` と `LazyByIDDesc` は ID を大きい順にたどるため、最も新しい行が最初に返されます。

<!-- `Chunk` reads pages in the query's own order, such as the most popular posts first. Each page skips as many posts as the pages before it held. If the loop deletes posts, or changes the columns that the query filters or orders by, later pages would skip some rows, so use `ChunkByID` for that work. `Chunk`, `ChunkByID`, and `LazyByID` load the query's [relationships](model-relationships.md#eager-loading) into every page. -->
`Chunk` は、最も人気のある投稿を先頭にするなど、クエリ自体の順序でページを読み取ります。各ページでは、それより前のページに含まれていた投稿の数だけ投稿をスキップします。ループ内で投稿を削除したり、クエリが絞り込みや並べ替えに使うカラムを変更したりすると、後続のページで一部の行がスキップされるため、そのような処理には `ChunkByID` を使ってください。`Chunk`、`ChunkByID`、`LazyByID` は、クエリの [relationships](model-relationships.md#eager-loading) を各ページに読み込みます。

<!-- `Cursor` runs one query and yields each model as the database returns it, so your application holds only one model at a time. `Cursor` loads no relationships, and the query stays open until the loop ends, so keep the loop's work short. -->
`Cursor` はクエリを1回実行し、データベースから返されるたびに各モデルを返すため、アプリケーションは一度に1つのモデルだけを保持します。`Cursor` はリレーションシップを読み込まず、ループが終了するまでクエリが開いたままになるため、ループ内の処理は短くしてください。

<a name="finding-a-model-from-a-route"></a>
<!-- ## Finding a model from a route -->
## Finding a model from a route

<!-- A route that shows or changes one model usually takes its key in the URL, such as `/posts/42`. `model.FromRoute` finds the model that the route parameter refers to: -->
1つのモデルを表示または変更するルートは通常、`/posts/42` のように URL でそのキーを受け取ります。`model.FromRoute` は、ルートパラメータが参照するモデルを検索します。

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
`FromRoute` は、パラメータをモデルの `ID` フィールドの型にパースします。キーに対応する行がない場合は 404 を返し、`/posts/hello` のようにパースできないパラメータの場合も同様です。

<!-- When you already have the ID, such as a post's `UserID`, pass the ID to `model.Find`: -->
投稿の `UserID` など、すでに ID がわかっている場合は、その ID を `model.Find` に渡してください。

```go
author, err := model.Find[models.User](r, post.UserID)
```

<a name="customizing-the-key"></a>
<!-- ### Customizing the key -->
### Customizing the key

<!-- A blog may link to its posts by slug, such as `/blog/hello-world`, rather than by ID. If every route should find posts by slug, give the model a `RouteKeyName` method that names the column. `FromRoute` then finds the post whose `slug` holds the parameter: -->
ブログでは、ID ではなく `/blog/hello-world` のようなスラッグで投稿にリンクすることがあります。すべてのルートでスラッグによって投稿を検索する場合は、カラム名を返す `RouteKeyName` メソッドをモデルに定義してください。すると、`FromRoute` は `slug` にパラメータの値が格納されている投稿を検索します。

```go
// models/post.go
func (Post) RouteKeyName() string { return "slug" }
```

<!-- To link to the post, pass `model.RouteKey`, which returns the value of the column that `RouteKeyName` names, or the ID for a model without the method: -->
投稿にリンクするには、`model.RouteKey` を渡してください。これは `RouteKeyName` が指定するカラムの値を返し、そのメソッドを持たないモデルでは ID を返します。

```go
return web.RedirectRoute("posts.show", "post", model.RouteKey(&post)) // /posts/hello-world
```

<!-- Sometimes only one route finds the model by another column, such as a public blog page that finds posts by slug while the admin pages keep using the ID. Name the column after a colon in the route's path, and `model.FromRoute` finds the model by that column automatically: -->
管理ページでは引き続き ID を使い、公開ブログページではスラッグで投稿を検索する場合のように、1 つのルートだけが別のカラムでモデルを検索することがあります。ルートのパス内でコロンの後にカラム名を指定すると、`model.FromRoute` はそのカラムでモデルを自動的に検索します:

```go
// routes/web.go
route.Get("/blog/{post:slug}", posts.Show).Name("blog.show")
```

<!-- You may also pass the column directly to `model.FromRouteBy`, which parses the parameter to the type of that column's field: -->
カラムを `model.FromRouteBy` に直接渡すこともできます。この場合、パラメータはそのカラムのフィールドの型に解析されます:

```go
post, err := model.FromRouteBy[models.Post](r, "post", "slug")
```

<!-- Some routes should only find some of the posts, such as a public page that shows only published posts. A query has `FromRoute` and `FromRouteBy` methods too, so the query's clauses apply, and a draft responds with a 404: -->
公開済みの投稿だけを表示する公開ページのように、一部の投稿だけを検索すべきルートもあります。クエリにも `FromRoute` メソッドと `FromRouteBy` メソッドがあるため、クエリの条件が適用され、下書きに対しては 404 が返されます:

```go
post, err := model.Query[models.Post]().Scope(models.Published).FromRoute(r, "post")
```

<a name="nested-models"></a>
<!-- ### Nested models -->
### Nested models

<!-- In a nested route such as `/users/{user}/posts/{post}`, find the post through the user's [relationship](model-relationships.md#querying-related-models). A request for another user's post then gets a 404, as a missing post does, so your application never shows one user's post under another user's URL, and two users may each own a post with the slug `hello-world`: -->
`/users/{user}/posts/{post}` のようなネストされたルートでは、ユーザーの [relationship](model-relationships.md#querying-related-models) を通じて投稿を検索します。別のユーザーの投稿へのリクエストには、投稿が存在しない場合と同じく 404 が返されます。そのため、アプリケーションがあるユーザーの投稿を別のユーザーの URL で表示することはなく、2 人のユーザーがそれぞれスラッグ `hello-world` の投稿を所有できます:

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
`/teams/{team}/members/{user}` のような `belongs_to_many` リレーションシップを通じて呼び出すと、同じ呼び出しでそのチーム自身のメンバーだけが検索されます。

<a name="creating-models"></a>
<!-- ## Creating models -->
## Creating models

<!-- Besides reading rows, your application adds new ones, such as a post that a user wrote. `model.Create` inserts a model and sets its fields to the row that the database stored. Afterward, the model holds its new ID, its [timestamps](#timestamps), and the [database's defaults](#database-defaults): -->
アプリケーションは行を読み取るだけでなく、ユーザーが書いた投稿のように新しい行を追加することもあります。`model.Create` はモデルを挿入し、データベースに保存された行の値をそのフィールドに設定します。その後、モデルには新しい ID、[timestamps](#timestamps)、[database's defaults](#database-defaults) が格納されます:

```go
post := models.Post{Title: "My first post"}
if err := model.Create(r, &post); err != nil {
	return web.Fail(err)
}

return web.RedirectRoute("posts.show", "post", post.ID)
```

<!-- When a write breaks a unique index, such as a second user with an email address that's taken, `db.IsUniqueViolation(err)` returns true for the error. Check it when you'd rather tell the user what went wrong than fail the request. -->
すでに使用されているメールアドレスを持つ 2 人目のユーザーを追加する場合など、書き込みが一意インデックスに違反すると、`db.IsUniqueViolation(err)` はそのエラーに対して true を返します。リクエストを失敗させるよりも、何が問題だったのかをユーザーに伝えたい場合に確認してください。

<a name="taking-values-from-a-form"></a>
<!-- ### Taking values from a form -->
### Taking values from a form

<!-- Most creates take their values from a form, and a request can send fields that your form never showed. If your application wrote every field a request sent, a request could add `votes=1000` or make its user an administrator. Instead, the struct literal you write decides which columns a request may set. [Validate](validation.md) the input into a form struct of its own, then copy the fields you allow into the model: -->
作成処理の多くはフォームから値を受け取りますが、リクエストではフォームに表示されなかったフィールドも送信できます。アプリケーションがリクエストで送信されたすべてのフィールドを書き込むと、リクエストによって `votes=1000` が追加されたり、そのユーザーが管理者になったりする可能性があります。代わりに、記述する構造体リテラルによって、リクエストが設定できるカラムを決めます。入力を専用のフォーム構造体に [Validate](validation.md) し、許可するフィールドをモデルにコピーします:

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
リクエストが何を送信しても、`votes` など、ハンドラーがコピーしないカラムは設定できません。入力の検証結果をモデル構造体自体に格納しないでください。そうすると、リクエストがモデルのすべてのフィールドを設定できてしまう可能性があります。

<a name="creating-many-models"></a>
<!-- ### Creating many models -->
### Creating many models

<!-- Sometimes one action creates several rows, such as an import that adds a few posts at once. `model.CreateMany` creates each model in a slice as `model.Create` does, all in one transaction. If any insert fails, none of the rows stay, and the slice keeps the values it had before the call: -->
複数の投稿を一度に追加するインポートなど、1つのアクションで複数の行を作成することがあります。`model.CreateMany` は、`model.Create` と同様にスライス内の各モデルを作成し、すべてを1つのトランザクションで実行します。いずれかの挿入が失敗すると、行は1つも残らず、スライスは呼び出し前の値を保持します。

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
シーダーなどで数千行を扱う場合は、複数行の挿入で行を書き込む `model.InsertMany` のほうが高速です。`InsertMany` は書き込んだ行を読み戻さないため、モデルの ID はゼロのままです。また、[hooks](#hooks) は実行せず、[events](#events) もディスパッチしません。

<!-- To learn more about creating a model through a relationship, such as a comment on a post, check out the model relationships guide's section on [creating related models](model-relationships.md#creating-related-models). -->
投稿へのコメントなど、リレーションを通じてモデルを作成する方法について詳しくは、モデルのリレーションガイドの [creating related models](model-relationships.md#creating-related-models) のセクションを参照してください。

<a name="finding-or-creating-models"></a>
<!-- ### Finding or creating models -->
### Finding or creating models

<!-- Sometimes you want a row that may already exist, such as the tag a user types into a post's form. Here's a `Tag` model, whose `slug` column has a unique index: -->
ユーザーが投稿フォームに入力するタグなど、すでに存在している可能性のある行を取得したい場合があります。以下は、`slug` カラムに一意のインデックスがある `Tag` モデルです。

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
`model.FirstOrCreate` は2組の値を受け取ります。カラムの値が最初の組と一致する最初のモデルを返し、一致する行がない場合は、両方の組からモデルを作成します。このハンドラーでは、`StoreTag` フォーム構造体が、`Go Tips` などのタグ名と、`go-tips` などのスラッグを保持します。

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
スラッグで既存のタグを検索し、新しいタグにはスラッグと名前の両方を設定します。新しい行に、検索に使う値以外の値が必要ない場合は、2組目として `nil` を渡してください。

<!-- `model.UpdateOrCreate` takes the same arguments. When it finds the row, `UpdateOrCreate` writes the second set of values to the row, as [`model.Update`](#updating-models) does, instead of returning the row unchanged: -->
`model.UpdateOrCreate` は同じ引数を受け取ります。行が見つかると、`UpdateOrCreate` はその行を変更せずに返すのではなく、[`model.Update`](#updating-models) と同様に、2組目の値をその行に書き込みます。

```go
tag, _, err := model.UpdateOrCreate[models.Tag](r,
	db.Values{"slug": form.Slug},
	db.Values{"name": form.Name},
)
```

<!-- Both functions also return whether they created the model. For example, a sign-in with a social account might find the user by email, and send a welcome email only to a user it just created: -->
どちらの関数も、モデルを作成したかどうかを返します。たとえば、ソーシャルアカウントでのサインインでは、メールアドレスでユーザーを検索し、新しく作成したユーザーにだけウェルカムメールを送信できます。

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
`slug` など、行の検索に使うカラムに一意インデックスを設定してください。2つのリクエストが同時に同じタグを追加すると、インデックスによって2回目の挿入が失敗し、2回目の呼び出しは最初の呼び出しで作成されたタグを返します。インデックスがない場合は、タグが2つ作成されます。

<a name="upserts"></a>
<!-- ### Upserts -->
### Upserts

<!-- When you import a batch of rows, such as products from a supplier's feed in a nightly command, some of the products may already exist. `model.Upsert` inserts the models in one statement and updates the rows that already exist. For example, here's a `Product` model whose `sku` column has a unique index: -->
夜間に実行するコマンドで仕入先のフィードから商品を取り込む場合など、複数の行をまとめてインポートするときは、一部の商品がすでに存在していることがあります。`model.Upsert` は1つのステートメントでモデルを挿入し、すでに存在する行を更新します。たとえば、次の `Product` モデルでは、`sku` カラムに一意インデックスが設定されています。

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
インポートコマンドの関数は、商品、既存の行を識別するカラム、更新するカラムを `Upsert` に渡します。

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
`Upsert` は、新しい SKU を持つ商品を挿入します。すでに存在する SKU の場合、`Upsert` は `name`、`price`、`updated_at` を更新し、行の残りの部分は保持します。行を識別するカラムには、`sku` などに一意インデックスが必要です。更新するカラムを渡さない場合、`Upsert` は ID、`created_at`、行を識別するカラムを除くすべてのカラムを更新します。

<!-- `Upsert` writes the rows without reading them back, so the models you pass keep a zero ID. -->
`Upsert` は行を書き込んだ後に読み戻さないため、渡したモデルの ID はゼロのままです。

<a name="replicating-models"></a>
<!-- ### Replicating models -->
### Replicating models

<!-- Sometimes a new row shares most of its columns with a row you already have, such as a billing address that matches the shipping address. `model.Replicate` returns a copy of a model whose ID and timestamps are zero. Change the fields that differ, then create the copy: -->
配送先住所と一致する請求先住所など、新しい行のほとんどのカラムが既存の行と共通する場合があります。`model.Replicate` は、ID とタイムスタンプがゼロ値になったモデルのコピーを返します。異なるフィールドを変更してから、そのコピーを作成します。

```go
billing := model.Replicate(shipping)
billing.Kind = "billing"

if err := model.Create(r, &billing); err != nil {
	return web.Fail(err)
}
```

<!-- The copy gets its own ID and timestamps when you create it. The copy holds none of the relationships or counts that `shipping` loaded, because a relationship such as the address's orders belongs to the original row. -->
コピーを作成すると、独自の ID とタイムスタンプが設定されます。住所に紐づく注文などのリレーションは元の行に属するため、コピーには `shipping` が読み込んだリレーションや件数は一切含まれません。

<!-- To leave a column out of the copy, such as delivery instructions that only apply to shipping, set its field to the zero value. The new row then gets NULL, or the column's default for a field tagged `db:",default"`: -->
配送にのみ適用される配達指示などのカラムをコピーから除外するには、そのフィールドをゼロ値に設定します。新しい行には NULL が設定されますが、`db:",default"` タグが付いたフィールドにはカラムのデフォルト値が設定されます。

```go
billing := model.Replicate(shipping)
billing.Kind = "billing"
billing.Instructions = nil
```

<a name="updating-models"></a>
<!-- ## Updating models -->
## Updating models

<!-- When a user edits their post, your application only needs to write the columns they changed. `model.Update` writes the columns you name, along with `updated_at`, then sets those fields on the model to the values that the database stored. For example, this handler finds the post from the route and changes its title from an `UpdatePost` form struct, which validates the input as `StorePost` does: -->
ユーザーが自分の投稿を編集したとき、アプリケーションは変更されたカラムだけを書き込む必要があります。`model.Update` は指定したカラムを `updated_at` とともに書き込み、その後、モデルのそれらのフィールドにデータベースに保存された値を設定します。たとえば、このハンドラーはルートから投稿を取得し、`UpdatePost` フォーム構造体の値でタイトルを変更します。この構造体は `StorePost` と同様に入力を検証します。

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
モデルのほかのフィールドは、構造体に加えたものの書き込んでいない変更も含め、現在の値を保持します。行が存在しなくなっている場合、`Update` は `*db.NotFoundError` を返します。

<!-- Sometimes you need to change many rows at once, such as publishing every draft. Loading each post only to update it would run a query per post, so call `Update` on a query instead. The query's `Update` sets `updated_at` too, and returns how many rows it changed: -->
すべての下書きを公開する場合など、多数の行を一度に変更する必要があることもあります。更新するためだけに各投稿を読み込むと、投稿ごとにクエリが実行されるため、代わりにクエリで `Update` を呼び出します。クエリの `Update` は `updated_at` も設定し、変更した行数を返します。

```go
published, err := model.Query[models.Post]().
	WhereNull("published_at").
	Update(r, db.Values{"published_at": date.Now(r)})
```

<a name="saving-every-column"></a>
<!-- ### Saving every column -->
### Saving every column

<!-- When your code has changed several fields of a model, listing each column in `db.Values` would repeat every change. Instead, `model.Save` writes every column except the ID and `created_at`, sets `updated_at`, and reads the stored row back: -->
コードでモデルの複数のフィールドを変更した場合、`db.Values` に各カラムを列挙すると、すべての変更を繰り返し記述することになります。代わりに、`model.Save` は ID と `created_at` を除くすべてのカラムを書き込み、`updated_at` を設定し、保存された行を読み戻します。

```go
published := date.Now(r)
post.Title = "Release notes"
post.PublishedAt = &published

err := model.Save(r, &post)
```

<!-- `Save` only updates rows. It returns an error for a model with a zero ID, so use `model.Create` for a new model. -->
`Save` は行の更新のみを行います。ID がゼロのモデルではエラーを返すため、新しいモデルには `model.Create` を使用してください。

<a name="incrementing-a-column"></a>
<!-- ### Incrementing a column -->
### Incrementing a column

<!-- A counter such as a post's votes goes up with every reader's vote, and two votes can arrive at the same time. `model.Increment` adds to the column in the database, as `votes = votes + 1`, so two requests that increment at once don't overwrite each other. The model then holds the count the database stored: -->
投稿の投票数などのカウンターは、読者が投票するたびに増加し、2 件の投票が同時に届くこともあります。`model.Increment` は `votes = votes + 1` としてデータベース内のカラムに加算するため、同時に加算する 2 つのリクエストが互いの結果を上書きすることはありません。その後、モデルはデータベースに保存されたカウントを保持します。

```go
err := model.Increment(r, &post, "votes", 1)
err = model.Decrement(r, &post, "votes", 1)
```

<!-- `Increment` and `Decrement` write `updated_at` too, and run [hooks](#hooks) and [events](#events) as `model.Update` does. To change every matching row, call `Increment` or `Decrement` on a query, which returns how many rows changed: -->
`Increment` と `Decrement` は `updated_at` も書き込み、`model.Update` と同様に [hooks](#hooks) と [events](#events) を実行します。一致するすべての行を変更するには、クエリで `Increment` または `Decrement` を呼び出します。変更された行数が返されます。

```go
changed, err := model.Query[models.Post]().Where("user_id", "=", user.ID).Increment(r, "votes", 1)
```

<!-- `Increment` and `Decrement` add whole numbers. For another change that SQL computes, such as raising a rating by 10%, set the column with `db.Raw`, as in `db.Values{"rating": db.Raw("rating * ?", 1.1)}`. -->
`Increment` と `Decrement` は整数を加算します。評価を 10% 引き上げるなど、SQL で計算する別の変更には、`db.Values{"rating": db.Raw("rating * ?", 1.1)}` のように `db.Raw` でカラムを設定します。

<a name="reloading-from-the-database"></a>
<!-- ### Reloading from the database -->
### Reloading from the database

<!-- When a query update or another request changes a row, the model you hold still has the old values. `model.Refresh` reads the model's row again and replaces the struct's fields with the stored values. It also reloads each relationship the model holds, so a post that holds its comments holds the comments the database has now: -->
クエリによる更新や別のリクエストによって行が変更されても、手元のモデルには古い値が残っています。`model.Refresh` はモデルの行を再度読み込み、構造体のフィールドを保存されている値で置き換えます。また、モデルが保持する各リレーションシップも再読み込みするため、コメントを保持している投稿は、データベースに現在あるコメントを保持するようになります:

```go
if err := model.Refresh(r, &post); err != nil {
	return web.Fail(err)
}
```

<!-- If you'd rather keep the model you hold and read the stored row beside it, such as to compare the two, use `model.Fresh`, which returns a new model without relationships. When the row is gone, both functions return a `*db.NotFoundError`: -->
2 つを比較する場合など、手元のモデルを保持したまま、保存されている行を別途読み込みたい場合は、`model.Fresh` を使用します。これはリレーションシップを持たない新しいモデルを返します。行がなくなっている場合、どちらの関数も `*db.NotFoundError` を返します:

```go
stored, err := model.Fresh(r, &post)
```

<a name="deleting-models"></a>
<!-- ## Deleting models -->
## Deleting models

<!-- When a user deletes a post they wrote, pass the post to `model.Delete`, which deletes the post's row. When the row is already gone, such as when two requests delete the same post, `Delete` returns a `*db.NotFoundError`: -->
ユーザーが自分の書いた投稿を削除するときは、その投稿を `model.Delete` に渡すと、投稿の行が削除されます。2 つのリクエストが同じ投稿を削除する場合など、行がすでになくなっていると、`Delete` は `*db.NotFoundError` を返します:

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
一括操作でユーザーがチェックを入れた投稿など、削除する投稿の ID がわかっている場合もあります。その ID を `model.Destroy` に渡します。これは 1 つのトランザクション内で各投稿を読み込み、`model.Delete` と同じように削除するため、各投稿で [`Deleting` hook](#hooks) が実行され、[`Deleted` event](#events) がディスパッチされます。削除した投稿数を返し、対応する行がない ID はスキップします:

```go
deleted, err := model.Destroy[models.Post](r, form.PostIDs...)
```

<!-- To delete many rows without loading them, such as every draft, call `Delete` on a query. The query's `Delete` returns how many rows it deleted: -->
すべての下書きなど、多数の行を読み込まずに削除するには、クエリで `Delete` を呼び出します。クエリの `Delete` は、削除した行数を返します:

```go
deleted, err := model.Query[models.Post]().WhereNull("published_at").Delete(r)
```

<a name="models-in-transactions"></a>
<!-- ## Models in transactions -->
## Models in transactions

<!-- Some actions write several rows that must all stay or all go, such as a reader's vote and the post's count of votes. Every function in the `model` package runs on the database that its context carries. Inside [`db.Transaction`](database.md#transactions), the function's context carries the transaction, so pass that context to the writes that belong to the transaction. For example, this handler records a reader's vote with a `Vote` model that has `ID`, `PostID`, and `CreatedAt` fields, then adds the vote to the post's count. If either write fails, neither write stays: -->
読者の投票と投稿の得票数など、一部の操作では、すべてを残すか、すべてを取り消す必要がある複数の行を書き込みます。`model` パッケージのすべての関数は、そのコンテキストが保持するデータベース上で実行されます。[`db.Transaction`](database.md#transactions) の内部では、関数のコンテキストがトランザクションを保持するため、そのトランザクションに属する書き込みにそのコンテキストを渡します。たとえば、このハンドラーは、`ID`、`PostID`、`CreatedAt` フィールドを持つ `Vote` モデルで読者の投票を記録してから、投稿の得票数にその票を加算します。どちらかの書き込みが失敗すると、どちらの書き込みも残りません:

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
`ctx` の代わりに `r` を受け取る書き込みは、トランザクションの外で実行され、トランザクションとともにロールバックされません。独自の関数も、`ctx` を渡すとトランザクションに参加します。

<a name="serializing-models"></a>
<!-- ## Serializing models -->
## Serializing models

<!-- You may return a model from a handler with `web.JSON`, or pass it to an [Inertia](inertia.md) page, and every field encodes under its `json` tag. A [relationship](model-relationships.md#relationships-in-json) encodes only when you load it, as long as its tag has `omitzero`. -->
ハンドラから `web.JSON` でモデルを返すことも、[Inertia](inertia.md) ページに渡すこともでき、各フィールドはその `json` タグに従ってエンコードされます。[relationship](model-relationships.md#relationships-in-json) は、タグに `omitzero` が含まれていれば、ロードした場合にのみエンコードされます。

<!-- To keep a column on the server, such as a password hash, a remember token, or an internal note, tag its field `json:"-"`. A [`crypt.Encrypted`](encryption.md#encrypting-model-columns) field without that tag makes the model fail to encode, so an encrypted secret can't reach the browser by accident: -->
パスワードハッシュ、リメンバートークン、内部メモなどのカラムをサーバー側に保持するには、そのフィールドに `json:"-"` タグを付けます。このタグがない [`crypt.Encrypted`](encryption.md#encrypting-model-columns) フィールドがあると、モデルのエンコードが失敗するため、暗号化された秘密情報が誤ってブラウザに渡ることはありません。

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
標準の `json` タグオプションは、他の Go 構造体と同じように機能します。たとえば、空の値を省略する `omitzero` や、`json:"createdAt"` のようなキャメルケースの名前を使用できます。

<!-- When a page needs a different shape than the model, such as a public profile that shows only a user's name, declare a struct for the response and copy the fields into it: -->
ユーザーの名前だけを表示する公開プロフィールなど、ページがモデルとは異なる形のデータを必要とする場合は、レスポンス用の構造体を宣言し、そこにフィールドをコピーします。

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
記事のタイトルに常に合わせるスラッグや、誰も変更できないロックされた記事など、書き込み元にかかわらず、モデルへのすべての書き込みに適用されるルールがあります。フックはモデルのポインタ型のメソッドで、モデルへの各書き込みの処理内で、行が変更される前に実行されます。フックは、書き込みで保存される値を変更できます。また、エラーを返して書き込みを中止することもでき、その場合、呼び出し元はそのエラーを受け取ります。必要なフックだけを実装してください。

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
| フック | 受け取るもの | 実行タイミング |
| --- | --- | --- |
| `Creating(ctx)` | 挿入される直前のモデル | 挿入前。挿入時には、フックがモデルに加えた変更が書き込まれます |
| `Updating(ctx, values)` | 更新前のモデルと、これから書き込まれるカラム | 更新前。更新では、フックが`values`に追加または変更したエントリが書き込まれる |
| `Deleting(ctx)` | モデル | 削除前 |

<!-- The slug needs both hooks. `Creating` sets the slug on the new model, and `Updating` sets the slug again when the title changes. While `Updating` runs, the model still holds its old fields, and `model.Update` writes only the columns it names. So the hook reads the new title from `values`, not from `a.Title`. For `model.Save`, `values` holds every column. -->
スラッグには両方のフックが必要です。`Creating` は新しいモデルにスラッグを設定し、`Updating` はタイトルが変更されたときにスラッグを再設定します。`Updating` の実行中、モデルはまだ古いフィールドを保持しており、`model.Update` は指定されたカラムだけを書き込みます。そのため、フックは新しいタイトルを `a.Title` ではなく `values` から読み取ります。`model.Save` の場合、`values` にはすべてのカラムが含まれます。

<!-- When a handler passes a hook's error to `web.Fail`, Laravel responds with a `500`, as it does for any other error. To respond to a locked article with a `409` instead, check `errors.Is(err, models.ErrLocked)` and return `web.Abort(http.StatusConflict)`. You may also give the error a [status of its own](errors.md#errors-with-their-own-status) with a `StatusCode` method. -->
ハンドラーがフックのエラーを `web.Fail` に渡すと、Laravel は他のエラーと同様に `500` を返します。ロックされた記事に対して代わりに `409` を返すには、`errors.Is(err, models.ErrLocked)` を確認して `web.Abort(http.StatusConflict)` を返します。`StatusCode` メソッドでエラーに [status of its own](errors.md#errors-with-their-own-status) を持たせることもできます。

<!-- The hook and the write run in one transaction, and the hook's `ctx` carries that transaction. Run the hook's own queries with `ctx`, such as an insert into an audit table, so those queries roll back when the write fails. -->
フックと書き込みは同じトランザクション内で実行され、フックの `ctx` がそのトランザクションを引き継ぎます。監査テーブルへの挿入など、フック自体のクエリは `ctx` を使って実行してください。そうすることで、書き込みが失敗したときにそれらのクエリもロールバックされます。

<!-- Query writes, `model.Upsert`, and `model.InsertMany` change rows without reading them as models, so they skip hooks, as the [table of writes](#which-writes-run-hooks) shows. -->
クエリによる書き込み、`model.Upsert`、`model.InsertMany` は、行をモデルとして読み込まずに変更するため、[table of writes](#which-writes-run-hooks) に示すとおり、フックをスキップします。

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- Hooks run inside a write. Sometimes you want to react to a write without changing the code that makes it, such as sending a welcome email when a user signs up. After each write of one model, Laravel dispatches a `model.Created`, `model.Updated`, or `model.Deleted` [event](events.md) with the write's context. Each event's type argument is the model, so a listener for new users takes a `model.Created[models.User]`: -->
フックは書き込みの内部で実行されます。ユーザー登録時にウェルカムメールを送信する場合など、書き込みを行うコードを変更せずに、書き込みに反応したいことがあります。Laravel は、1 つのモデルへの書き込みが行われるたびに、その書き込みのコンテキストとともに `model.Created`、`model.Updated`、または `model.Deleted` の [event](events.md) をディスパッチします。各イベントの型引数はモデルなので、新規ユーザー用のリスナーは `model.Created[models.User]` を受け取ります。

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
次に、`listeners.All` にリスナーを登録します。

```go
// listeners/listeners.go
var All = []laravel.Listener{
	laravel.Listen(SendWelcomeEmail),
}
```

<!-- Each event has a `Model` field. In `Created` and `Updated`, `Model` holds the row as the database stored it, and in `Deleted`, `Model` holds the model whose row is gone. When the write runs inside a [transaction](#models-in-transactions), the listener waits until the transaction commits and doesn't run after a rollback, so the email never goes out for a user who doesn't exist. A listener registered with [`laravel.ListenAtDispatch`](events.md#running-listeners-in-the-transaction) runs during the write instead, so its own writes roll back with the transaction. -->
各イベントには `Model` フィールドがあります。`Created` と `Updated` では、`Model` はデータベースに保存された状態の行を保持し、`Deleted` では、`Model` は行が削除されたモデルを保持します。書き込みが [transaction](#models-in-transactions) 内で実行される場合、リスナーはトランザクションがコミットされるまで待機し、ロールバック後には実行されないため、存在しないユーザーにメールが送信されることはありません。[`laravel.ListenAtDispatch`](events.md#running-listeners-in-the-transaction) で登録されたリスナーは、代わりに書き込み中に実行されるため、そのリスナー自身の書き込みもトランザクションとともにロールバックされます。

<!-- Sometimes a listener only cares about one column, such as telling a user's previous email address that the address changed. `Updated` has a `Changes` field that lists each column the write changed. Each `model.Change` holds the column's name in `Column` and the column's values before and after the write in `Old` and `New`. To find one column's change, call `Changed`: -->
ユーザーの以前のメールアドレスにアドレスの変更を通知する場合など、リスナーが 1 つのカラムだけを対象とすることがあります。`Updated` には、書き込みによって変更された各カラムを列挙する `Changes` フィールドがあります。各 `model.Change` は、カラム名を `Column` に、書き込み前後のカラムの値をそれぞれ `Old` と `New` に保持します。特定のカラムの変更を取得するには、`Changed` を呼び出します。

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
ウェルカムメールを送信すべきでない[seeder](seeding.md)など、イベントをディスパッチせずにモデルを書き込む必要がある場合があります。書き込み処理に`event.Muted`から取得したコンテキストを渡してください。フックは引き続き実行されるため、`Creating`が設定するスラッグも書き込まれます:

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
次に、[seeding guide](seeding.md)の説明に従って、`seeders.All`にシーダーを`{Name: "users", Run: users}`として記載します。

<a name="which-writes-run-hooks"></a>
<!-- ### Which writes run hooks and events -->
### Which writes run hooks and events

<!-- Hooks and events run for the writes of one model. Query writes, `model.Upsert`, and `model.InsertMany` change rows without loading them, so they run neither. This table lists each write and the hook and event it runs: -->
フックとイベントは、単一のモデルの書き込み時に実行されます。クエリによる書き込み、`model.Upsert`、`model.InsertMany`は行を読み込まずに変更するため、どちらも実行しません。次の表に、各書き込み処理と、それによって実行されるフックおよびイベントを示します:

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
| 書き込み | フック | イベント |
| --- | --- | --- |
| `model.Create`、`model.CreateMany`、`model.CreateRelated`、および`model.CreateManyRelated` | `Creating` | `Created` |
| `model.FirstOrCreate` | 挿入する場合は `Creating` | 挿入する場合は `Created` |
| `model.UpdateOrCreate` | 挿入する場合は `Creating`、行が見つかった場合は `Updating` | `Created` または `Updated` |
| `model.Update` と `model.Save` | `Updating` | `Updated` |
| `model.Delete` と `model.Destroy` | `Deleting` | 各モデルに対して `Deleted` |
| クエリに対する `model.Upsert`、`model.InsertMany`、および `Update` と `Delete` | なし | なし |

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In your tests, create rows with [factories](factories.md), send a request, and check the database with `AssertModelExists` and `AssertModelMissing`. Your application's `tests.New` [refreshes the database](testing.md#refreshing-the-database), so each test starts with empty tables: -->
テストでは、[factories](factories.md) で行を作成し、リクエストを送信して、`AssertModelExists` と `AssertModelMissing` でデータベースを確認します。アプリケーションの `tests.New` [refreshes the database](testing.md#refreshing-the-database) ので、各テストはテーブルが空の状態で始まります:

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
各テストの ID は、そのテストが作成する行によって決まるため、`1` のような数値ではなく、`post.ID` のようにファクトリが返したモデルの ID と比較してください。データベースのアサーションについて詳しくは、テストガイドの [database assertions](testing.md#database-assertions) に関するセクションを参照してください。
